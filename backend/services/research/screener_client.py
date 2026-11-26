"""Shared single-fetch Screener.in client and TTL-cached context extractor.

Fetches Screener company HTML once per research run, handles standalone vs consolidated
staleness (missing data-warehouse-id, '(S)' markers, or stale historical P&L years),
and extracts exchange identifiers, metadata, and the parsed lxml document.
"""

from __future__ import annotations

import logging
import re
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from urllib.parse import unquote

import lxml.html
import requests

logger = logging.getLogger(__name__)

TTL_SECONDS = 180.0

_SCREENER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

_EXCLUDED_WEBSITE_DOMAINS = (
    "bseindia.com",
    "nseindia.com",
    "screener.in",
    "icra.in",
    "crisil.com",
    "careratings.com",
    "wikipedia.org",
)


@dataclass(frozen=True)
class ScreenerContext:
    slug: str
    canonical_url: str
    company_id: Optional[str]
    warehouse_id: Optional[str]
    company_name: Optional[str]
    bse_scrip_code: Optional[str]
    bse_scrip_id: Optional[str]
    nse_symbol: Optional[str]
    website: Optional[str]
    sector: Optional[str]
    industry: Optional[str]
    description: Optional[str]
    doc: lxml.html.HtmlElement
    fetched_at: float


_SCREENER_CACHE: Dict[Tuple[str, str], ScreenerContext] = {}
_SCREENER_LOCK = threading.Lock()


def clear_screener_cache() -> None:
    """Clears the in-memory Screener context cache (useful for testing)."""
    with _SCREENER_LOCK:
        _SCREENER_CACHE.clear()


def _extract_pl_year_info(doc: lxml.html.HtmlElement) -> Tuple[Optional[int], bool]:
    """Returns (latest_fiscal_year, has_standalone_marker_s) from #profit-loss headers."""
    pl_rows = doc.xpath('//section[@id="profit-loss"]//table[contains(@class, "data-table")]//tr')
    if not pl_rows:
        return None, False

    th_cells = pl_rows[0].xpath("./th|./td")
    headers = [c.text_content().strip() for c in th_cells[1:]]
    has_s_marker = any("(S)" in h for h in headers)
    years: List[int] = []
    for h in headers:
        if h.upper().startswith("TTM"):
            continue
        m = re.search(r"\b(19\d{2}|20\d{2})\b", h)
        if m:
            years.append(int(m.group(1)))
    latest_year = max(years) if years else None
    return latest_year, has_s_marker


def _has_top_ratios(doc: lxml.html.HtmlElement) -> bool:
    top_ratio_lis = doc.xpath(
        '//ul[contains(@id, "top-ratios")]//li | //div[contains(@class, "company-ratios")]//li'
    )
    return len(top_ratio_lis) > 0


def _parse_screener_doc(
    slug: str,
    canonical_url: str,
    content: bytes,
    fetched_at: float,
) -> Optional[ScreenerContext]:
    try:
        doc = lxml.html.fromstring(content)
    except Exception as exc:
        logger.debug("Failed parsing Screener HTML for %s: %s", canonical_url, exc)
        return None

    if not _has_top_ratios(doc):
        return None

    # 1. Company & warehouse IDs
    company_id: Optional[str] = None
    warehouse_id: Optional[str] = None
    info_nodes = doc.xpath('//div[@id="company-info"]')
    if info_nodes:
        cid = (info_nodes[0].get("data-company-id") or "").strip()
        wid = (info_nodes[0].get("data-warehouse-id") or "").strip()
        company_id = cid or None
        warehouse_id = wid or None

    # 2. Company Name from #top h1 (desktop/mobile duplicate h1s -> take first non-empty)
    company_name: Optional[str] = None
    for h1 in doc.xpath('//div[@id="top"]//h1'):
        txt = re.sub(r"\s+", " ", h1.text_content()).strip()
        if txt:
            company_name = txt
            break

    # 3. Exchange links & website inside #top (fallback to .company-info)
    bse_scrip_code: Optional[str] = None
    bse_scrip_id: Optional[str] = None
    nse_symbol: Optional[str] = None
    website: Optional[str] = None

    top_links = doc.xpath('//div[@id="top"]//a | //div[contains(@class, "company-info")]//a')
    for a in top_links:
        href = (a.get("href") or "").strip()
        link_text = re.sub(r"\s+", " ", a.text_content()).strip()
        if not href:
            continue

        # BSE link: https://www.bseindia.com/stock-share-price/<slug>/<scrip_id>/<scrip_code>/
        if "bseindia.com" in href.lower():
            m_bse = re.search(
                r"bseindia\.com/stock-share-price/[^/]+/([^/]+)/(\d{6})/?",
                href,
                re.IGNORECASE,
            )
            if m_bse:
                bse_scrip_id = m_bse.group(1).strip().upper()
                bse_scrip_code = m_bse.group(2).strip()
            else:
                m_code = re.search(r"\b(\d{6})\b", link_text) or re.search(r"/(\d{6})/?$", href)
                if m_code and not bse_scrip_code:
                    bse_scrip_code = m_code.group(1)
            continue

        # NSE link: https://www.nseindia.com/get-quotes/equity?symbol=CUPID
        if "nseindia.com" in href.lower():
            m_nse = re.search(r"[?&]symbol=([^&#]+)", href, re.IGNORECASE)
            if m_nse:
                nse_symbol = unquote(m_nse.group(1)).strip().upper()
            else:
                m_txt = re.search(r"NSE:\s*([A-Z0-9&._-]+)", link_text, re.IGNORECASE)
                if m_txt:
                    nse_symbol = m_txt.group(1).strip().upper()
            continue

        # Website link
        if website is None and href.lower().startswith(("http://", "https://")):
            if re.fullmatch(r"\[\d+\]", link_text):
                continue
            href_lower = href.lower()
            if not any(dom in href_lower for dom in _EXCLUDED_WEBSITE_DOMAINS):
                website = href

    # 4. Sector / Industry breadcrumbs from #peers p.sub a[href*="/market/"]
    sector: Optional[str] = None
    industry: Optional[str] = None
    market_links = doc.xpath(
        '//section[@id="peers"]//p[contains(@class, "sub")]//a[contains(@href, "/market/")]'
    )
    if market_links:
        sector_txt = re.sub(r"\s+", " ", market_links[0].text_content()).strip()
        industry_txt = re.sub(r"\s+", " ", market_links[-1].text_content()).strip()
        sector = sector_txt or None
        industry = industry_txt or None

    # 5. Business description from div.about p
    desc_paras = []
    for p in doc.xpath('//div[contains(@class, "about")]//p'):
        p_txt = re.sub(r"\[\d+\]", "", p.text_content())
        p_txt = re.sub(r"\s+", " ", p_txt).strip()
        if p_txt:
            desc_paras.append(p_txt)
    description = " ".join(desc_paras) if desc_paras else None

    return ScreenerContext(
        slug=slug.upper(),
        canonical_url=canonical_url,
        company_id=company_id,
        warehouse_id=warehouse_id,
        company_name=company_name,
        bse_scrip_code=bse_scrip_code,
        bse_scrip_id=bse_scrip_id,
        nse_symbol=nse_symbol,
        website=website,
        sector=sector,
        industry=industry,
        description=description,
        doc=doc,
        fetched_at=fetched_at,
    )


def _fetch_candidate(slug: str, relative_url: str, timeout: int) -> Optional[ScreenerContext]:
    url = f"https://www.screener.in{relative_url}"
    try:
        resp = requests.get(url, headers=_SCREENER_HEADERS, timeout=timeout)
        if resp.status_code != 200:
            return None
        return _parse_screener_doc(
            slug=slug,
            canonical_url=relative_url,
            content=resp.content,
            fetched_at=time.monotonic(),
        )
    except Exception as exc:
        logger.debug("Error fetching Screener page %s: %s", url, exc)
        return None


def _is_consolidated_stale(ctx: ScreenerContext) -> bool:
    if not ctx.warehouse_id:
        return True
    latest_year, has_s_marker = _extract_pl_year_info(ctx.doc)
    if has_s_marker:
        return True
    current_year = datetime.now(timezone.utc).year
    if latest_year is not None and latest_year < (current_year - 2):
        return True
    return False


def _pick_better_context(
    cons_ctx: Optional[ScreenerContext],
    std_ctx: Optional[ScreenerContext],
) -> Optional[ScreenerContext]:
    if cons_ctx is None:
        return std_ctx
    if std_ctx is None:
        return cons_ctx

    cons_year, cons_s = _extract_pl_year_info(cons_ctx.doc)
    std_year, std_s = _extract_pl_year_info(std_ctx.doc)

    # Prefer candidate with warehouse_id when the other lacks it
    if not cons_ctx.warehouse_id and std_ctx.warehouse_id:
        return std_ctx
    # Prefer non-(S) over (S)-marked consolidated
    if cons_s and not std_s:
        return std_ctx
    # Prefer strictly newer P&L fiscal year
    if std_year is not None and (cons_year is None or std_year > cons_year):
        return std_ctx

    return cons_ctx


def fetch_screener_context(
    screener_slug: str,
    canonical_url: Optional[str] = None,
    timeout: int = 12,
    use_cache: bool = True,
) -> Optional[ScreenerContext]:
    """Fetches and caches a single ScreenerContext for the given company slug.

    Args:
        screener_slug: Screener company URL slug (e.g. CUPID, ARUNASUGAR, 512361)
        canonical_url: Optional relative URL from Screener search API (e.g. /company/CUPID/)
        timeout: HTTP timeout in seconds
        use_cache: Whether to read/write the 180s thread-safe TTL cache

    Returns:
        ScreenerContext if fetched and valid, else None.
    """
    slug_clean = screener_slug.strip().upper()
    if not slug_clean:
        return None

    norm_canonical: Optional[str] = None
    if canonical_url:
        norm_canonical = canonical_url.strip()
        if norm_canonical.startswith("https://www.screener.in"):
            norm_canonical = norm_canonical[len("https://www.screener.in") :]
        if not norm_canonical.startswith("/"):
            norm_canonical = f"/{norm_canonical}"

    cache_key = (slug_clean, norm_canonical or "")
    now = time.monotonic()

    if use_cache:
        with _SCREENER_LOCK:
            cached = _SCREENER_CACHE.get(cache_key)
            if cached is not None and (now - cached.fetched_at) < TTL_SECONDS:
                return cached

    chosen: Optional[ScreenerContext] = None

    if norm_canonical:
        chosen = _fetch_candidate(slug_clean, norm_canonical, timeout=timeout)
        if chosen is not None and norm_canonical.rstrip("/").endswith("/consolidated"):
            if _is_consolidated_stale(chosen):
                std_url = f"/company/{slug_clean}/"
                std_ctx = _fetch_candidate(slug_clean, std_url, timeout=timeout)
                chosen = _pick_better_context(chosen, std_ctx)
        elif chosen is None:
            # Canonical URL failed; probe standalone then consolidated
            alt_url = f"/company/{slug_clean}/"
            chosen = _fetch_candidate(slug_clean, alt_url, timeout=timeout)
            if chosen is None:
                chosen = _fetch_candidate(slug_clean, f"/company/{slug_clean}/consolidated/", timeout=timeout)
    else:
        cons_ctx = _fetch_candidate(slug_clean, f"/company/{slug_clean}/consolidated/", timeout=timeout)
        if cons_ctx is None or _is_consolidated_stale(cons_ctx):
            std_ctx = _fetch_candidate(slug_clean, f"/company/{slug_clean}/", timeout=timeout)
            chosen = _pick_better_context(cons_ctx, std_ctx)
        else:
            chosen = cons_ctx

    if chosen is not None and use_cache:
        with _SCREENER_LOCK:
            _SCREENER_CACHE[cache_key] = chosen

    return chosen
