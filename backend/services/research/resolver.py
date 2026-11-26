"""Equity Resolver for Indian listed companies on NSE and BSE.

Handles company names, bare tickers, suffixed tickers (.NS/.BO), and BSE 6-digit scrip codes.
Uses a TTL-cached live universal NSE + BSE master catalog (merging NSE EQUITY_L.csv and
BSE ListofScripData) with Screener.in and Yahoo Finance search fallback.
Offline static mappings are strictly gated behind offline=True.
"""

from __future__ import annotations

import csv
import io
import json
import logging
import os
import re
import tempfile
import threading
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from pydantic import BaseModel, Field

from backend.services.research.screener_client import fetch_screener_context

logger = logging.getLogger(__name__)

_CATALOG_TTL_SECONDS = 6 * 3600  # 6 hours
_CATALOG_DISK_PATH = Path(tempfile.gettempdir()) / "financialist_equity_catalog_v1.json"

_SHORT_UA_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept": "application/json, text/plain, */*",
}

_BSE_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Referer": "https://www.bseindia.com/",
    "Origin": "https://www.bseindia.com",
    "Accept": "application/json, text/plain, */*",
}

_SCREENER_SEARCH_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


class SymbolResolutionError(Exception):
    """Raised when an equity query cannot be resolved to a valid symbol."""


class ResolvedEquity(BaseModel):
    query: str
    symbol: str = Field(..., description="Canonical bare uppercase ticker symbol")
    company_name: str = Field(..., description="Canonical registered company name")
    nse_ticker: Optional[str] = Field(None, description="Yahoo Finance NSE ticker (e.g. RELIANCE.NS)")
    bse_ticker: Optional[str] = Field(None, description="Yahoo Finance BSE ticker (e.g. ARUNAHTEL.BO)")
    bse_scrip_code: Optional[str] = Field(None, description="BSE 6-digit scrip code (e.g. 500325)")
    bse_scrip_id: Optional[str] = Field(None, description="BSE scrip ID used for Yahoo .BO suffix")
    screener_slug: str = Field(..., description="Screener.in URL company slug")
    screener_url: Optional[str] = Field(None, description="Canonical Screener.in relative URL path")
    primary_exchange: str = Field("NSE", description="Primary trading venue (NSE, BSE, or NSE/BSE)")
    sector: str = Field("General", description="Macro industry sector")
    industry: str = Field("General", description="Sub-industry classification")
    description: str = Field("", description="Summary description of company operations")
    isin: Optional[str] = Field(None, description="ISIN security code")


@dataclass
class _CatalogEntry:
    symbol: str
    company_name: str
    nse_symbol: Optional[str]
    bse_scrip_code: Optional[str]
    bse_scrip_id: Optional[str]
    isin: Optional[str]
    exchange: str
    industry: Optional[str] = None
    market_cap_cr: Optional[float] = None


_CATALOG_LOCK = threading.Lock()
_CATALOG_MEMORY: Optional[Tuple[float, List[_CatalogEntry]]] = None


# Strictly offline-only fixtures for deterministic unit tests (--offline)
KNOWN_EQUITIES: Dict[str, Dict[str, Any]] = {
    "RELIANCE": {
        "symbol": "RELIANCE",
        "company_name": "Reliance Industries Ltd",
        "nse_ticker": "RELIANCE.NS",
        "bse_ticker": "RELIANCE.BO",
        "bse_scrip_code": "500325",
        "bse_scrip_id": "RELIANCE",
        "screener_slug": "RELIANCE",
        "screener_url": "/company/RELIANCE/consolidated/",
        "primary_exchange": "NSE",
        "sector": "Energy & Conglomerate",
        "industry": "Oil-to-Chemicals, Jio & Retail",
        "description": (
            "Reliance Industries Limited is India's largest private sector enterprise with diversified "
            "market leadership spanning hydrocarbon exploration and refining, petrochemicals, "
            "telecommunications (Jio Infocomm), and retail (Reliance Retail)."
        ),
        "isin": "INE002A01018",
    },
    "TCS": {
        "symbol": "TCS",
        "company_name": "Tata Consultancy Services Ltd",
        "nse_ticker": "TCS.NS",
        "bse_ticker": "TCS.BO",
        "bse_scrip_code": "532540",
        "bse_scrip_id": "TCS",
        "screener_slug": "TCS",
        "screener_url": "/company/TCS/consolidated/",
        "primary_exchange": "NSE",
        "sector": "Information Technology",
        "industry": "IT Services & Consulting",
        "description": (
            "Tata Consultancy Services Limited is the flagship IT services arm of the Tata Group "
            "and a global leader in IT services, digital transformation, consulting, and business "
            "solutions, operating across 55 countries."
        ),
        "isin": "INE467B01029",
    },
    "VRLLOG": {
        "symbol": "VRLLOG",
        "company_name": "VRL Logistics Ltd",
        "nse_ticker": "VRLLOG.NS",
        "bse_ticker": "VRLLOG.BO",
        "bse_scrip_code": "539118",
        "bse_scrip_id": "VRLLOG",
        "screener_slug": "VRLLOG",
        "screener_url": "/company/VRLLOG/",
        "primary_exchange": "NSE",
        "sector": "Logistics & Transportation",
        "industry": "Goods Transport & Parcel Delivery",
        "description": (
            "VRL Logistics Limited is one of the premier logistics and parcel delivery enterprises "
            "in India, operating an extensive hub-and-spoke surface transport network with an owned "
            "fleet of commercial vehicles and cold chain operations."
        ),
        "isin": "INE366I01010",
    },
    "INFY": {
        "symbol": "INFY",
        "company_name": "Infosys Ltd",
        "nse_ticker": "INFY.NS",
        "bse_ticker": "INFY.BO",
        "bse_scrip_code": "500209",
        "bse_scrip_id": "INFY",
        "screener_slug": "INFY",
        "screener_url": "/company/INFY/consolidated/",
        "primary_exchange": "NSE",
        "sector": "Information Technology",
        "industry": "IT Services & Consulting",
        "description": (
            "Infosys is a global leader in next-generation digital services and consulting, "
            "enabling clients across 56 countries to navigate their digital transformation."
        ),
        "isin": "INE009A01021",
    },
    "HDFCBANK": {
        "symbol": "HDFCBANK",
        "company_name": "HDFC Bank Ltd",
        "nse_ticker": "HDFCBANK.NS",
        "bse_ticker": "HDFCBANK.BO",
        "bse_scrip_code": "500180",
        "bse_scrip_id": "HDFCBANK",
        "screener_slug": "HDFCBANK",
        "screener_url": "/company/HDFCBANK/consolidated/",
        "primary_exchange": "NSE",
        "sector": "Banking & Financials",
        "industry": "Private Sector Bank",
        "description": (
            "HDFC Bank is India's largest private sector bank by assets and market capitalization, "
            "providing a comprehensive suite of banking and financial services."
        ),
        "isin": "INE040A01034",
    },
    "ITC": {
        "symbol": "ITC",
        "company_name": "ITC Limited",
        "nse_ticker": "ITC.NS",
        "bse_ticker": "ITC.BO",
        "bse_scrip_code": "500875",
        "bse_scrip_id": "ITC",
        "screener_slug": "ITC",
        "screener_url": "/company/ITC/consolidated/",
        "primary_exchange": "NSE",
        "sector": "FMCG",
        "industry": "Cigarettes, FMCG & Agri",
        "description": (
            "ITC Limited is one of India's foremost private sector multi-business conglomerates "
            "with leading market positions in FMCG, Hotels, Paperboards & Packaging, Agri Business, "
            "and Information Technology."
        ),
        "isin": "INE154A01025",
    },
}

ALIAS_MAP: Dict[str, str] = {
    "500325": "RELIANCE",
    "532540": "TCS",
    "539118": "VRLLOG",
    "500209": "INFY",
    "500180": "HDFCBANK",
    "500875": "ITC",
    "RELIANCE INDUSTRIES": "RELIANCE",
    "RELIANCE INDUSTRIES LTD": "RELIANCE",
    "RELIANCE INDUSTRIES LIMITED": "RELIANCE",
    "TATA CONSULTANCY SERVICES": "TCS",
    "TATA CONSULTANCY SERVICES LTD": "TCS",
    "TATA CONSULTANCY SERVICES LIMITED": "TCS",
    "VRL LOGISTICS": "VRLLOG",
    "VRL LOGISTICS LTD": "VRLLOG",
    "VRL LOGISTICS LIMITED": "VRLLOG",
    "VRL": "VRLLOG",
    "INFOSYS": "INFY",
    "INFOSYS LTD": "INFY",
    "HDFC BANK": "HDFCBANK",
    "ITC LTD": "ITC",
    "ITC LIMITED": "ITC",
}


_FORBIDDEN_PATTERN = re.compile(r"['\";<>\\|`${}\[\]%!=]|&&|\|\||/|--")


def _clean_query(raw_query: str) -> str:
    """Validates, sanitizes, and standardizes the user search query string.

    Rejects malicious payloads (SQLi, XSS, shell injection, path traversal, format strings,
    control characters, oversized inputs) and degenerate queries by returning ''.
    """
    if not raw_query or not isinstance(raw_query, str):
        return ""
    if len(raw_query) > 120:
        return ""
    if "\x00" in raw_query:
        return ""
    if any((ord(c) < 32 and c not in ("\t", "\n", "\r")) or ord(c) == 127 for c in raw_query):
        return ""

    stripped = raw_query.strip()
    if not stripped:
        return ""
    if any(ord(c) < 32 or ord(c) == 127 for c in stripped):
        return ""
    if _FORBIDDEN_PATTERN.search(stripped) or stripped.startswith(".."):
        return ""

    query = stripped.upper()
    # Strip exchange prefixes/suffixes like .NS, .BO, NSE:, BSE:
    query = re.sub(r"^(NSE|BSE):", "", query).strip()
    query = re.sub(r"\.(NS|BO)$", "", query).strip()
    query = re.sub(r"[.,\s]+$", "", query).strip()
    query = re.sub(r"\bLTD\b\.?", "LTD", query)
    query = re.sub(r"[.,\s]+$", "", query).strip()

    if not query:
        return ""
    if not re.search(r"[A-Z0-9]", query):
        return ""
    if re.fullmatch(r"-\d+", query):
        return ""
    if query.isdigit() and len(query) != 6:
        return ""
    # Reject leading punctuation like "-.-"
    if re.fullmatch(r"[^A-Z0-9]+", query):
        return ""

    return query


def _normalize_company_name(name: str) -> str:
    """Normalizes a company name for matching across NSE, BSE, and Screener."""
    s = name.upper()
    s = re.sub(r"[.,()'\"\-]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\b(LIMITED|LTD)\b$", "", s).strip()
    return s


def _parse_float(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return float(str(val).replace(",", "").strip())
    except ValueError:
        return None


def _fetch_live_master_catalog(timeout: int = 12) -> List[_CatalogEntry]:
    """Fetches and merges official NSE EQUITY_L.csv and BSE ListofScripData."""
    by_isin: Dict[str, _CatalogEntry] = {}
    no_isin_entries: List[_CatalogEntry] = []

    # 1. Fetch NSE EQUITY_L.csv
    try:
        nse_url = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"
        resp = requests.get(nse_url, headers=_SHORT_UA_HEADERS, timeout=timeout)
        if resp.status_code == 200 and resp.content:
            try:
                text = resp.content.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = resp.content.decode("latin-1", errors="replace")
            reader = csv.DictReader(io.StringIO(text))
            for raw_row in reader:
                row = {k.strip(): (v or "").strip() for k, v in raw_row.items() if k}
                sym = row.get("SYMBOL", "").upper()
                name = row.get("NAME OF COMPANY", "")
                isin = row.get("ISIN NUMBER", "").upper() or None
                if not sym or not name:
                    continue
                entry = _CatalogEntry(
                    symbol=sym,
                    company_name=name,
                    nse_symbol=sym,
                    bse_scrip_code=None,
                    bse_scrip_id=None,
                    isin=isin,
                    exchange="NSE",
                )
                if isin:
                    by_isin[isin] = entry
                else:
                    no_isin_entries.append(entry)
    except Exception as exc:
        logger.warning("Failed fetching NSE EQUITY_L.csv: %s", exc)

    # 2. Fetch BSE ListofScripData (MUST use short UA to avoid Akamai 403)
    try:
        bse_url = (
            "https://api.bseindia.com/BseIndiaAPI/api/ListofScripData/w"
            "?Group=&Scripcode=&industry=&segment=Equity&status=Active"
        )
        resp = requests.get(bse_url, headers=_BSE_HEADERS, timeout=timeout)
        if resp.status_code == 200:
            items = resp.json()
            if isinstance(items, list):
                by_nse_sym = {e.nse_symbol: e for e in by_isin.values() if e.nse_symbol}
                for item in items:
                    if not isinstance(item, dict):
                        continue
                    scrip_cd = str(item.get("SCRIP_CD") or "").strip()
                    scrip_id = str(item.get("scrip_id") or "").strip().upper() or None
                    bse_name = str(item.get("Scrip_Name") or "").strip()
                    isin = str(item.get("ISIN_NUMBER") or "").strip().upper() or None
                    industry = str(item.get("INDUSTRY") or "").strip() or None
                    mktcap = _parse_float(item.get("Mktcap"))
                    if not scrip_cd or not bse_name:
                        continue

                    existing = by_isin.get(isin) if isin else None
                    if existing is None and scrip_id and scrip_id in by_nse_sym:
                        existing = by_nse_sym[scrip_id]

                    if existing is not None:
                        existing.bse_scrip_code = scrip_cd
                        existing.bse_scrip_id = scrip_id
                        existing.exchange = "NSE/BSE"
                        # Prefer BSE Scrip_Name when present (e.g. "... Ltd")
                        existing.company_name = bse_name or existing.company_name
                        if industry and not existing.industry:
                            existing.industry = industry
                        if mktcap is not None:
                            existing.market_cap_cr = mktcap
                    else:
                        canonical_sym = scrip_id or scrip_cd
                        entry = _CatalogEntry(
                            symbol=canonical_sym,
                            company_name=bse_name,
                            nse_symbol=None,
                            bse_scrip_code=scrip_cd,
                            bse_scrip_id=scrip_id,
                            isin=isin,
                            exchange="BSE",
                            industry=industry,
                            market_cap_cr=mktcap,
                        )
                        if isin:
                            by_isin[isin] = entry
                        else:
                            no_isin_entries.append(entry)
    except Exception as exc:
        logger.warning("Failed fetching BSE ListofScripData: %s", exc)

    return list(by_isin.values()) + no_isin_entries


def _load_disk_catalog() -> Optional[Tuple[float, List[_CatalogEntry]]]:
    try:
        if not _CATALOG_DISK_PATH.exists():
            return None
        raw = json.loads(_CATALOG_DISK_PATH.read_text(encoding="utf-8"))
        saved_at = float(raw.get("saved_at", 0.0))
        if (time.time() - saved_at) >= _CATALOG_TTL_SECONDS:
            return None
        entries = [_CatalogEntry(**item) for item in raw.get("entries", [])]
        if entries:
            return time.monotonic(), entries
    except Exception:
        return None
    return None


def _save_disk_catalog(entries: List[_CatalogEntry]) -> None:
    if not entries:
        return
    try:
        payload = {
            "saved_at": time.time(),
            "entries": [asdict(e) for e in entries],
        }
        tmp_path = _CATALOG_DISK_PATH.with_suffix(f".tmp.{os.getpid()}")
        tmp_path.write_text(json.dumps(payload), encoding="utf-8")
        tmp_path.replace(_CATALOG_DISK_PATH)
    except Exception as exc:
        logger.debug("Catalog disk cache write skipped: %s", exc)


def clear_catalog_cache() -> None:
    """Clears in-memory catalog cache (useful for isolated unit tests)."""
    global _CATALOG_MEMORY
    with _CATALOG_LOCK:
        _CATALOG_MEMORY = None


def _get_equity_catalog(timeout: int = 12) -> List[_CatalogEntry]:
    """Returns TTL-cached NSE+BSE master equity catalog."""
    global _CATALOG_MEMORY
    now_mono = time.monotonic()

    with _CATALOG_LOCK:
        if _CATALOG_MEMORY is not None:
            fetched_mono, entries = _CATALOG_MEMORY
            if (now_mono - fetched_mono) < _CATALOG_TTL_SECONDS and entries:
                return entries

        disk = _load_disk_catalog()
        if disk is not None:
            _CATALOG_MEMORY = disk
            return disk[1]

    entries = _fetch_live_master_catalog(timeout=timeout)
    if entries:
        with _CATALOG_LOCK:
            _CATALOG_MEMORY = (time.monotonic(), entries)
        _save_disk_catalog(entries)
    return entries


def _match_catalog(cleaned: str, catalog: List[_CatalogEntry]) -> Optional[_CatalogEntry]:
    """Matches a cleaned query against the merged NSE+BSE catalog."""
    if not catalog:
        return None

    # 1. Exact 6-digit BSE scrip code
    if cleaned.isdigit() and len(cleaned) == 6:
        for e in catalog:
            if e.bse_scrip_code == cleaned:
                return e
        return None

    # 2. Exact NSE symbol or BSE scrip_id
    for e in catalog:
        if e.nse_symbol == cleaned or e.bse_scrip_id == cleaned:
            return e

    # 3. Exact normalized company name
    q_norm = _normalize_company_name(cleaned)
    if not q_norm:
        return None

    for e in catalog:
        if _normalize_company_name(e.company_name) == q_norm:
            return e

    # 4. Ranked prefix / whole-token match on company name
    q_tokens = q_norm.split()
    if len(q_norm) < 3 or not q_tokens:
        return None

    candidates: List[Tuple[Tuple[int, int, float, float], _CatalogEntry]] = []
    for e in catalog:
        c_norm = _normalize_company_name(e.company_name)
        c_tokens = c_norm.split()
        if not c_tokens:
            continue

        # Require every query token to match as a prefix of a distinct candidate token (in order or subset)
        all_matched = True
        exact_word_hits = 0
        for qt in q_tokens:
            if any(ct == qt for ct in c_tokens):
                exact_word_hits += 1
            elif any(ct.startswith(qt) and len(qt) >= 3 for ct in c_tokens):
                pass
            else:
                all_matched = False
                break

        if not all_matched:
            continue

        starts_with_q = 1 if c_norm.startswith(q_norm) else 0
        coverage = len(q_tokens) / len(c_tokens)
        mcap = e.market_cap_cr or 0.0
        score = (starts_with_q, exact_word_hits, coverage, mcap)
        candidates.append((score, e))

    if candidates:
        candidates.sort(key=lambda pair: pair[0], reverse=True)
        return candidates[0][1]

    return None


def _search_screener_api(
    query_str: str,
    expected_symbol: Optional[str] = None,
    expected_bse_code: Optional[str] = None,
    expected_name: Optional[str] = None,
    timeout: int = 8,
) -> Optional[Tuple[str, str, str]]:
    """Queries Screener.in search API and returns (slug, company_name, relative_url)."""
    try:
        url = f"https://www.screener.in/api/company/search/?q={requests.utils.quote(query_str)}"
        resp = requests.get(url, headers=_SCREENER_SEARCH_HEADERS, timeout=timeout)
        if resp.status_code != 200:
            return None
        results = resp.json()
        if not results or not isinstance(results, list):
            return None

        best: Optional[Tuple[Tuple[int, int], str, str, str]] = None
        exp_norm = _normalize_company_name(expected_name) if expected_name else _normalize_company_name(query_str)

        for idx, item in enumerate(results):
            if not isinstance(item, dict):
                continue
            cname = str(item.get("name") or "").strip()
            curl = str(item.get("url") or "").strip()
            m = re.search(r"/company/([^/]+)/", curl)
            if not m:
                continue
            slug = m.group(1).upper()

            score = 0
            if expected_symbol and slug == expected_symbol.upper():
                score += 100
            if expected_bse_code and slug == expected_bse_code:
                score += 90
            if not expected_symbol and slug == query_str.upper():
                score += 80
            if exp_norm and _normalize_company_name(cname) == exp_norm:
                score += 60
            elif exp_norm and exp_norm in _normalize_company_name(cname):
                score += 20

            rank_key = (score, -idx)
            if best is None or rank_key > best[0]:
                best = (rank_key, slug, cname, curl)

        if best is not None:
            return best[1], best[2], best[3]
    except Exception as exc:
        logger.debug("Screener search API failed for '%s': %s", query_str, exc)
    return None


def resolve_equity(query: str, timeout: int = 10, offline: bool = False) -> ResolvedEquity:
    """Resolves an equity query (name, ticker, BSE code) to a ResolvedEquity object.

    Args:
        query: Query string (e.g. 'CUPID', 'TCS.NS', 'VRL Logistics', '500016')
        timeout: HTTP request timeout in seconds
        offline: When True, uses local offline fixture dictionary only

    Returns:
        ResolvedEquity instance

    Raises:
        SymbolResolutionError: If equity cannot be identified or fails input validation
    """
    cleaned = _clean_query(query)
    if not cleaned:
        raise SymbolResolutionError(f"Empty or invalid query: '{query}'")

    # Offline mode: strictly isolated fixture path
    if offline:
        if cleaned in KNOWN_EQUITIES:
            return ResolvedEquity(query=query, **KNOWN_EQUITIES[cleaned].copy())
        if cleaned in ALIAS_MAP:
            canonical_sym = ALIAS_MAP[cleaned]
            return ResolvedEquity(query=query, **KNOWN_EQUITIES[canonical_sym].copy())
        raise SymbolResolutionError(
            f"Symbol '{query}' not found in local offline database (offline mode enabled)"
        )

    # Online Mode: 1. Universal live NSE + BSE master catalog
    catalog = _get_equity_catalog(timeout=timeout)
    entry = _match_catalog(cleaned, catalog)

    if entry is not None:
        nse_sym = entry.nse_symbol
        bse_code = entry.bse_scrip_code
        bse_id = entry.bse_scrip_id

        # Find canonical Screener slug & URL via Screener search API
        search_q = bse_code or nse_sym or entry.company_name
        screener_match = _search_screener_api(
            search_q,
            expected_symbol=nse_sym or bse_id,
            expected_bse_code=bse_code,
            expected_name=entry.company_name,
            timeout=min(timeout, 8),
        )
        if screener_match is None and entry.company_name != search_q:
            screener_match = _search_screener_api(
                entry.company_name,
                expected_symbol=nse_sym or bse_id,
                expected_bse_code=bse_code,
                expected_name=entry.company_name,
                timeout=min(timeout, 8),
            )

        screener_slug = screener_match[0] if screener_match else (nse_sym or bse_code or bse_id or entry.symbol)
        screener_url = screener_match[2] if screener_match else None

        # Ensure Yahoo .BO always uses <bse_scrip_id>.BO, never numeric <bse_scrip_code>.BO
        nse_ticker = f"{nse_sym}.NS" if nse_sym else None
        bse_ticker = f"{bse_id}.BO" if bse_id else None

        return ResolvedEquity(
            query=query,
            symbol=entry.symbol,
            company_name=entry.company_name,
            nse_ticker=nse_ticker,
            bse_ticker=bse_ticker,
            bse_scrip_code=bse_code,
            bse_scrip_id=bse_id,
            screener_slug=screener_slug,
            screener_url=screener_url,
            primary_exchange=entry.exchange,
            sector="General",
            industry=entry.industry or "General",
            description="",
            isin=entry.isin,
        )

    # 2. Direct Screener search fallback (handles aliases / companies missed by catalog)
    screener_match = _search_screener_api(cleaned, timeout=timeout)
    if screener_match is not None:
        slug, s_name, s_url = screener_match
        ctx = fetch_screener_context(slug, canonical_url=s_url, timeout=timeout)

        nse_sym = ctx.nse_symbol if ctx else None
        bse_code = ctx.bse_scrip_code if ctx else (cleaned if cleaned.isdigit() and len(cleaned) == 6 else None)
        bse_id = ctx.bse_scrip_id if ctx else None
        comp_name = (ctx.company_name if ctx and ctx.company_name else s_name) or slug

        # Cross-enrich from catalog if available
        matched_cat: Optional[_CatalogEntry] = None
        if catalog:
            for e in catalog:
                if (nse_sym and e.nse_symbol == nse_sym) or (bse_code and e.bse_scrip_code == bse_code):
                    matched_cat = e
                    break
        if matched_cat is not None:
            nse_sym = nse_sym or matched_cat.nse_symbol
            bse_code = bse_code or matched_cat.bse_scrip_code
            bse_id = bse_id or matched_cat.bse_scrip_id

        symbol = nse_sym or bse_id or (slug if not slug.isdigit() else bse_code) or slug
        nse_ticker = f"{nse_sym}.NS" if nse_sym else None
        bse_ticker = f"{bse_id}.BO" if bse_id else None
        if nse_ticker and bse_code:
            exchange = "NSE/BSE"
        elif bse_code or bse_ticker:
            exchange = "BSE"
        else:
            exchange = "NSE"

        return ResolvedEquity(
            query=query,
            symbol=symbol,
            company_name=comp_name,
            nse_ticker=nse_ticker,
            bse_ticker=bse_ticker,
            bse_scrip_code=bse_code,
            bse_scrip_id=bse_id,
            screener_slug=slug,
            screener_url=s_url,
            primary_exchange=exchange,
            sector=(ctx.sector if ctx and ctx.sector else "General"),
            industry=(ctx.industry if ctx and ctx.industry else "General"),
            description=(ctx.description if ctx and ctx.description else ""),
            isin=matched_cat.isin if matched_cat else None,
        )

    # 3. Fallback search via Yahoo Finance search API
    try:
        yahoo_url = (
            "https://query1.finance.yahoo.com/v1/finance/search"
            f"?q={requests.utils.quote(cleaned)}&quotesCount=5"
        )
        resp = requests.get(yahoo_url, headers=_SCREENER_SEARCH_HEADERS, timeout=timeout)
        if resp.status_code == 200:
            data = resp.json()
            quotes = data.get("quotes", [])
            q_norm = _normalize_company_name(cleaned)
            q_tokens = set(q_norm.split())
            for q_item in quotes:
                sym = str(q_item.get("symbol") or "").upper()
                if not (sym.endswith(".NS") or sym.endswith(".BO")):
                    continue
                bare_sym = sym.rsplit(".", 1)[0]
                name = q_item.get("longname") or q_item.get("shortname") or bare_sym

                # Guard against spurious fuzzy Yahoo hits on nonsense queries
                name_norm = _normalize_company_name(name)
                if bare_sym != cleaned and not (q_tokens and q_tokens.issubset(set(name_norm.split()))):
                    if q_norm not in name_norm:
                        continue

                is_ns = sym.endswith(".NS")
                bse_id = None if is_ns else bare_sym
                return ResolvedEquity(
                    query=query,
                    symbol=bare_sym,
                    company_name=name,
                    nse_ticker=sym if is_ns else None,
                    bse_ticker=sym if not is_ns else None,
                    bse_scrip_code=None,
                    bse_scrip_id=bse_id,
                    screener_slug=bare_sym,
                    screener_url=None,
                    primary_exchange="NSE" if is_ns else "BSE",
                    sector=q_item.get("sector") or "General",
                    industry=q_item.get("industry") or "General",
                    description="",
                )
    except Exception as exc:
        logger.warning("Yahoo Finance search API request failed for '%s': %s", cleaned, exc)

    raise SymbolResolutionError(
        f"Unable to resolve symbol or company name for '{query}' across NSE/BSE registries"
    )
