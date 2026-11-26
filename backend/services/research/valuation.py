"""Valuation Assessment and Peer Benchmarking for Indian Equities.

Computes Enterprise Value (EV), EV/EBITDA, extracts live industry peers from Screener's
/api/company/{warehouse_id}/peers/ AJAX endpoint using header-name column mapping,
and applies a null-safe institutional valuation rubric.
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional

import lxml.html
import requests

from backend.services.research.schemas import (
    FinancialStatements,
    Fundamentals,
    PeerComparison,
    ValuationAssessment,
)
from backend.services.research.screener_client import (
    ScreenerContext,
    fetch_screener_context,
)

logger = logging.getLogger(__name__)

_PEERS_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
    "X-Requested-With": "XMLHttpRequest",
    "Accept": "text/html,application/xhtml+xml,*/*",
}


def _clean_num(text: str) -> Optional[float]:
    if not text:
        return None
    cleaned = re.sub(r"[₹,\s%+]", "", text)
    if cleaned.lower() in ("", "-", "--", "na", "n/a"):
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _fmt(val: Optional[float], suffix: str = "") -> str:
    return f"{val}{suffix}" if val is not None else "N/A"


def _normalize_peer_name(name: str) -> str:
    s = re.sub(r"[.,()'\"\-]+", " ", name.upper())
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\b(LIMITED|LTD)\b$", "", s).strip()
    return s


def _is_subject_company(
    peer_name: str,
    peer_href: str,
    symbol: str,
    screener_slug: str,
    company_name: Optional[str],
) -> bool:
    if peer_href:
        m = re.search(r"/company/([^/]+)/", peer_href, re.IGNORECASE)
        if m:
            href_slug = m.group(1).strip().upper()
            if href_slug in {screener_slug.strip().upper(), symbol.strip().upper()}:
                return True

    norm_peer = _normalize_peer_name(peer_name)
    if not norm_peer:
        return False
    if norm_peer == symbol.strip().upper():
        return True

    if company_name:
        norm_subj = _normalize_peer_name(company_name)
        if norm_subj and (norm_peer == norm_subj or norm_subj.startswith(norm_peer + " ")):
            return True

    return False


def _parse_peers_table(
    table_el: lxml.html.HtmlElement,
    symbol: str,
    screener_slug: str,
    subj_name: Optional[str],
) -> List[PeerComparison]:
    """Parses a Screener peers HTML table using header-name column mapping."""
    header_rows = table_el.xpath(".//tr[./th]")
    header_ths: List[Any] = []
    for hrow in header_rows:
        ths = hrow.xpath("./th")
        texts = [re.sub(r"\s+", " ", th.text_content()).strip().lower() for th in ths]
        if any(t == "company" or t == "name" or t.startswith("company") for t in texts):
            header_ths = ths
            break
    if not header_ths and header_rows:
        header_ths = max((r.xpath("./th") for r in header_rows), key=len)

    col_map: Dict[str, int] = {}
    for idx, th in enumerate(header_ths):
        key = re.sub(r"\s+", " ", th.text_content().strip().lower())
        col_map[key] = idx

    def _find_col(*matchers: str, default: Optional[int] = None) -> Optional[int]:
        for m_str in matchers:
            for k, idx in col_map.items():
                if k == m_str or k.startswith(m_str):
                    return idx
        for m_str in matchers:
            for k, idx in col_map.items():
                if m_str in k:
                    return idx
        return default

    name_idx = _find_col("company", "name", default=1)
    cmp_idx = _find_col("cmp", default=2 if not col_map else None)
    pe_idx = _find_col("p/e", "pe", default=3 if not col_map else None)
    mcap_idx = _find_col("mar cap", "market cap", default=4 if not col_map else None)
    roce_idx = _find_col("roce", "roe", default=None)

    data_rows = table_el.xpath(".//tbody/tr[./td and not(./th)] | ./tr[./td and not(./th)]")
    parsed_peers: List[PeerComparison] = []

    for row in data_rows:
        cells = row.xpath("./td")
        if not cells or len(cells) < 3 or name_idx is None or name_idx >= len(cells):
            continue
        name_cell = cells[name_idx]
        p_name = re.sub(r"\s+", " ", name_cell.text_content()).strip()
        if not p_name:
            continue

        hrefs = name_cell.xpath(".//a/@href")
        p_href = hrefs[0] if hrefs else ""
        if _is_subject_company(p_name, p_href, symbol, screener_slug, subj_name):
            continue

        def _cell_num(c_idx: Optional[int]) -> Optional[float]:
            if c_idx is None or c_idx >= len(cells):
                return None
            return _clean_num(cells[c_idx].text_content())

        parsed_peers.append(
            PeerComparison(
                peer_name=p_name,
                cmp=_cell_num(cmp_idx),
                pe=_cell_num(pe_idx),
                market_cap_cr=_cell_num(mcap_idx),
                roce_percent=_cell_num(roce_idx),
            )
        )
        if len(parsed_peers) >= 5:
            break

    return parsed_peers


def evaluate_valuation(
    symbol: str,
    screener_slug: str,
    fundamentals: Fundamentals,
    statements: FinancialStatements,
    company_name: Optional[str] = None,
    screener_ctx: Optional[ScreenerContext] = None,
    analyst_target_mean: Optional[float] = None,
    analyst_count: Optional[int] = None,
    timeout: int = 10,
    offline: bool = False,
) -> ValuationAssessment:
    """Evaluates company valuation multiples, live peers, and applies an institutional rubric.

    Args:
        symbol: Bare uppercase symbol
        screener_slug: Screener.in company slug
        fundamentals: Fundamentals data model
        statements: FinancialStatements data model
        company_name: Optional canonical company name for excluding subject from peers
        screener_ctx: Optional shared ScreenerContext containing warehouse_id
        analyst_target_mean: Optional consensus analyst target price from Yahoo quoteSummary
        analyst_count: Optional count of covering analysts
        timeout: Network timeout in seconds
        offline: When True, skips live peers AJAX requests

    Returns:
        ValuationAssessment instance
    """
    # 1. Compute Enterprise Value & Multiples (null-safe, preserving 0.0)
    market_cap = fundamentals.market_cap_cr
    borrowings = fundamentals.borrowings_cr
    ev: Optional[float] = (
        round(market_cap + (borrowings if borrowings is not None else 0.0), 2)
        if market_cap is not None
        else None
    )

    ebitda: Optional[float] = None
    if statements.revenue_latest_cr is not None and statements.opm_percent is not None:
        ebitda = round((statements.revenue_latest_cr * statements.opm_percent) / 100.0, 2)

    ev_ebitda: Optional[float] = (
        round(ev / ebitda, 2) if (ev is not None and ebitda is not None and ebitda > 0) else None
    )

    # 2. Extract Live Peers (SSR #peers-table-placeholder first, then /api/company/{warehouse_id}/peers/ AJAX fallback)
    peers: List[PeerComparison] = []
    if not offline:
        try:
            ctx = screener_ctx or fetch_screener_context(screener_slug, timeout=timeout)
            subj_name = company_name or (ctx.company_name if ctx else None)

            if ctx is not None:
                ssr_tables = ctx.doc.xpath(
                    '//div[@id="peers-table-placeholder"]//table | //section[@id="peers"]//table'
                )
                for tbl in ssr_tables:
                    peers = _parse_peers_table(tbl, symbol, screener_slug, subj_name)
                    if peers:
                        break

            warehouse_id = ctx.warehouse_id if ctx else None
            if not peers and warehouse_id:
                peers_url = f"https://www.screener.in/api/company/{warehouse_id}/peers/"
                headers = dict(_PEERS_HEADERS)
                headers["Referer"] = f"https://www.screener.in{ctx.canonical_url}" if ctx else "https://www.screener.in/"
                resp = requests.get(peers_url, headers=headers, timeout=timeout)
                if resp.status_code == 200 and resp.content:
                    pdoc = lxml.html.fromstring(resp.content)
                    ajax_tables = pdoc.xpath("//table")
                    if ajax_tables:
                        peers = _parse_peers_table(ajax_tables[0], symbol, screener_slug, subj_name)
        except Exception as exc:
            logger.debug("Could not scrape live peers for %s: %s", symbol, exc)

    # 3. Null-safe Institutional Valuation Rubric
    pe = fundamentals.pe_ratio
    pb = fundamentals.pb_ratio
    roce = fundamentals.roce_percent
    de = fundamentals.debt_to_equity
    pat = statements.pat_latest_cr

    summary_parts: List[str] = []

    if pe is None and pb is None and roce is None and de is None and pat is None:
        verdict = "Insufficient Data"
        summary_parts.append(
            "Insufficient valuation and profitability data is currently available from live filings "
            "to determine a deterministic valuation verdict."
        )
    elif (de is not None and de > 2.5) or (pat is not None and pat < 0):
        verdict = "Distressed"
        summary_parts.append(
            f"High leverage (Debt/Equity: {_fmt(de, 'x')}) or negative bottom-line earnings "
            f"indicate elevated financial stress."
        )
    elif (pe is not None and 0 < pe < 20.0) and (roce is not None and roce > 15.0) and (de is None or de < 1.0):
        verdict = "Undervalued"
        summary_parts.append(
            f"Trading at an attractive valuation multiple of {_fmt(pe, 'x')} P/E with strong capital returns "
            f"(ROCE: {_fmt(roce, '%')}) and manageable leverage (D/E: {_fmt(de, 'x')})."
        )
    elif (pe is not None and pe > 40.0) or (pb is not None and pb > 8.0):
        verdict = "Premium / Stretched"
        summary_parts.append(
            f"Commanding a rich valuation multiple (P/E: {_fmt(pe, 'x')}, P/B: {_fmt(pb, 'x')}) "
            f"which prices in high growth expectations and leaves minimal margin of safety."
        )
    else:
        verdict = "Fairly Valued"
        summary_parts.append(
            f"Trading at {_fmt(pe, 'x')} P/E and {_fmt(pb, 'x')} P/B, broadly in line with sectoral "
            f"historical norms and peer multiples."
        )

    if ev is not None and ev_ebitda is not None:
        summary_parts.append(f"Enterprise Value stands at ₹{ev:,.0f} Cr, implying an EV/EBITDA of {ev_ebitda}x.")

    if analyst_target_mean is not None:
        cnt_str = f" across {analyst_count} covering analysts" if analyst_count is not None else ""
        summary_parts.append(f"Consensus analyst target price stands at ₹{analyst_target_mean:,.2f}{cnt_str}.")

    return ValuationAssessment(
        verdict=verdict,  # type: ignore[arg-type]
        summary=" ".join(summary_parts),
        ev_cr=ev,
        ev_ebitda=ev_ebitda,
        interest_coverage=None,
        analyst_target_mean=analyst_target_mean,
        analyst_count=analyst_count,
        peers=peers,
    )
