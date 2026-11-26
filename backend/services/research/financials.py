"""Audited Financial Statements and Fundamentals Scraper for Indian Equities.

Scrapes multi-year P&L, Balance Sheet, Cash Flow, and top ratios from Screener.in
via the shared single-fetch ScreenerContext. Handles standard corporates, banks/NBFCs
(Revenue, Financing Margin %, Borrowing), negative margins/reserves, and missing micro-cap fields.
Offline baseline data is strictly gated behind offline=True.
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional, Tuple

from backend.services.research.schemas import (
    AnnualStatementItem,
    FinancialStatements,
    Fundamentals,
)
from backend.services.research.screener_client import (
    ScreenerContext,
    fetch_screener_context,
)

logger = logging.getLogger(__name__)


# Strictly offline-only fixture baseline for --offline deterministic tests
OFFLINE_FINANCIALS_BASELINE: Dict[str, Dict[str, Any]] = {
    "RELIANCE": {
        "market_cap_cr": 1828245.0,
        "pe_ratio": 22.3,
        "pb_ratio": 1.95,
        "book_value_rs": 697.92,
        "dividend_yield_percent": 0.38,
        "roce_percent": 10.2,
        "roe_percent": 8.76,
        "face_value_rs": 10.0,
        "eps_rs": 60.58,
        "debt_to_equity": 0.44,
        "borrowings_cr": 348000.0,
        "net_worth_cr": 791000.0,
        "revenue_latest_cr": 1199033.0,
        "revenue_growth_yoy_percent": 12.4,
        "opm_percent": 17.5,
        "pat_latest_cr": 81800.0,
        "pat_growth_yoy_percent": 9.8,
        "cfo_latest_cr": 142000.0,
        "capex_latest_cr": 130000.0,
        "free_cash_flow_cr": 12000.0,
        "annual_series": [
            {"year": "Mar 2022", "sales_cr": 792756.0, "opm_percent": 14.0, "net_profit_cr": 67845.0, "eps": 50.1},
            {"year": "Mar 2023", "sales_cr": 976524.0, "opm_percent": 16.0, "net_profit_cr": 74088.0, "eps": 54.8},
            {"year": "Mar 2024", "sales_cr": 1000122.0, "opm_percent": 17.0, "net_profit_cr": 79020.0, "eps": 58.4},
            {"year": "Mar 2025", "sales_cr": 1066000.0, "opm_percent": 17.0, "net_profit_cr": 81500.0, "eps": 60.2},
            {"year": "TTM", "sales_cr": 1199033.0, "opm_percent": 17.5, "net_profit_cr": 81800.0, "eps": 60.58},
        ],
    },
    "TCS": {
        "market_cap_cr": 890050.0,
        "pe_ratio": 16.3,
        "pb_ratio": 9.2,
        "book_value_rs": 268.0,
        "dividend_yield_percent": 2.8,
        "roce_percent": 58.5,
        "roe_percent": 48.0,
        "face_value_rs": 1.0,
        "eps_rs": 150.9,
        "debt_to_equity": 0.05,
        "borrowings_cr": 4500.0,
        "net_worth_cr": 96700.0,
        "revenue_latest_cr": 283248.0,
        "revenue_growth_yoy_percent": 6.8,
        "opm_percent": 26.2,
        "pat_latest_cr": 46000.0,
        "pat_growth_yoy_percent": 7.4,
        "cfo_latest_cr": 48000.0,
        "capex_latest_cr": 3500.0,
        "free_cash_flow_cr": 44500.0,
        "annual_series": [
            {"year": "Mar 2022", "sales_cr": 191754.0, "opm_percent": 28.0, "net_profit_cr": 38327.0, "eps": 103.6},
            {"year": "Mar 2023", "sales_cr": 225458.0, "opm_percent": 26.0, "net_profit_cr": 42147.0, "eps": 115.2},
            {"year": "Mar 2024", "sales_cr": 240893.0, "opm_percent": 26.0, "net_profit_cr": 45908.0, "eps": 126.9},
            {"year": "Mar 2025", "sales_cr": 265000.0, "opm_percent": 26.0, "net_profit_cr": 46200.0, "eps": 140.5},
            {"year": "TTM", "sales_cr": 283248.0, "opm_percent": 26.2, "net_profit_cr": 46000.0, "eps": 150.9},
        ],
    },
    "VRLLOG": {
        "market_cap_cr": 5593.0,
        "pe_ratio": 17.5,
        "pb_ratio": 4.45,
        "book_value_rs": 75.7,
        "dividend_yield_percent": 1.49,
        "roce_percent": 18.2,
        "roe_percent": 16.5,
        "face_value_rs": 10.0,
        "eps_rs": 19.24,
        "debt_to_equity": 0.85,
        "borrowings_cr": 1120.0,
        "net_worth_cr": 1318.0,
        "revenue_latest_cr": 3521.0,
        "revenue_growth_yoy_percent": 11.0,
        "opm_percent": 21.4,
        "pat_latest_cr": 319.0,
        "pat_growth_yoy_percent": 14.5,
        "cfo_latest_cr": 540.0,
        "capex_latest_cr": 280.0,
        "free_cash_flow_cr": 260.0,
        "annual_series": [
            {"year": "Mar 2022", "sales_cr": 2394.0, "opm_percent": 17.0, "net_profit_cr": 160.0, "eps": 18.1},
            {"year": "Mar 2023", "sales_cr": 2649.0, "opm_percent": 16.0, "net_profit_cr": 192.0, "eps": 21.8},
            {"year": "Mar 2024", "sales_cr": 2884.0, "opm_percent": 18.0, "net_profit_cr": 215.0, "eps": 24.4},
            {"year": "Mar 2025", "sales_cr": 3161.0, "opm_percent": 18.0, "net_profit_cr": 250.0, "eps": 28.3},
            {"year": "TTM", "sales_cr": 3521.0, "opm_percent": 21.4, "net_profit_cr": 319.0, "eps": 19.24},
        ],
    },
}


def _clean_number(text: str) -> Optional[float]:
    """Converts a raw scraped cell string to a float, returning None if invalid or blank."""
    if not text:
        return None
    cleaned = re.sub(r"[₹,\s%+]", "", text)
    if cleaned.lower() in ("", "-", "--", "na", "n/a"):
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _lookup_ratio(ratios: Dict[str, float], *patterns: str) -> Optional[float]:
    """Finds a ratio value by matching key patterns."""
    for pattern in patterns:
        p = pattern.lower()
        for k, v in ratios.items():
            if p in k:
                return v
    return None


def _parse_table_rows(doc: Any, section_id: str) -> Tuple[List[str], Dict[str, List[Optional[float]]]]:
    rows = doc.xpath(f'//section[@id="{section_id}"]//table[contains(@class, "data-table")]//tr')
    headers: List[str] = []
    data: Dict[str, List[Optional[float]]] = {}
    if not rows:
        return headers, data

    th_cells = rows[0].xpath("./th|./td")
    headers = [c.text_content().strip() for c in th_cells[1:]]

    for row in rows[1:]:
        cells = row.xpath("./th|./td")
        if len(cells) < 2:
            continue
        row_name = (
            cells[0]
            .text_content()
            .strip()
            .lower()
            .replace("\xa0+", "")
            .replace("+", "")
            .strip()
        )
        row_name = re.sub(r"\s+", " ", row_name)
        row_vals = [_clean_number(c.text_content().strip()) for c in cells[1:]]
        data[row_name] = row_vals

    return headers, data


def extract_financials(
    symbol: str,
    screener_slug: str,
    screener_ctx: Optional[ScreenerContext] = None,
    timeout: int = 10,
    offline: bool = False,
) -> Tuple[Fundamentals, FinancialStatements]:
    """Scrapes audited financial statements and ratios for an Indian listed company.

    Args:
        symbol: Bare uppercase ticker symbol
        screener_slug: Screener.in URL slug (e.g. RELIANCE, CUPID, ARUNASUGAR)
        screener_ctx: Optional pre-fetched ScreenerContext from single-fetch cache
        timeout: Network timeout in seconds
        offline: When True, uses local offline fixture data

    Returns:
        Tuple of (Fundamentals, FinancialStatements)
    """
    if offline:
        return _build_offline_financials(symbol)

    ctx = screener_ctx or fetch_screener_context(screener_slug, timeout=timeout)
    if ctx is None:
        logger.info("No ScreenerContext available for %s; returning unavailable financials", symbol)
        return Fundamentals(), FinancialStatements()

    doc = ctx.doc

    # 1. Parse Top Ratios
    ratios_dict: Dict[str, float] = {}
    top_ratio_lis = doc.xpath(
        '//ul[contains(@id, "top-ratios")]//li | //div[contains(@class, "company-ratios")]//li'
    )
    for li in top_ratio_lis:
        name_spans = li.xpath('.//span[contains(@class, "name")]')
        num_spans = li.xpath('.//span[contains(@class, "number")]')
        if name_spans and num_spans:
            k = re.sub(r"\s+", " ", name_spans[0].text_content().strip().lower())
            nums = [s.text_content().strip() for s in num_spans]
            v = _clean_number(nums[0]) if nums else None
            if v is not None:
                ratios_dict[k] = v

    # 2. Parse Profit & Loss, Balance Sheet, Cash Flow tables
    headers_years, pl_data = _parse_table_rows(doc, "profit-loss")
    _, bs_data = _parse_table_rows(doc, "balance-sheet")
    _, cf_data = _parse_table_rows(doc, "cash-flow")

    # Standard + Bank/NBFC key aliases
    sales_series = pl_data.get("sales") if "sales" in pl_data else (pl_data.get("revenue") or [])
    opm_series = (
        pl_data.get("opm %")
        or pl_data.get("opm")
        or pl_data.get("financing margin %")
        or []
    )
    pat_series = pl_data.get("net profit") or []
    eps_series = pl_data.get("eps in rs") or []

    latest_sales: Optional[float] = sales_series[-1] if sales_series else None
    prev_sales: Optional[float] = sales_series[-2] if len(sales_series) >= 2 else None
    sales_growth_yoy: Optional[float] = (
        round(((latest_sales - prev_sales) / abs(prev_sales)) * 100.0, 2)
        if (latest_sales is not None and prev_sales is not None and prev_sales > 0)
        else None
    )

    latest_pat: Optional[float] = pat_series[-1] if pat_series else None
    prev_pat: Optional[float] = pat_series[-2] if len(pat_series) >= 2 else None
    pat_growth_yoy: Optional[float] = (
        round(((latest_pat - prev_pat) / abs(prev_pat)) * 100.0, 2)
        if (latest_pat is not None and prev_pat is not None and prev_pat != 0)
        else None
    )

    latest_opm: Optional[float] = opm_series[-1] if opm_series else None

    # Balance Sheet metrics (handles both 'Borrowings' and Bank 'Borrowing')
    borrowings_series = (
        bs_data.get("borrowings") if "borrowings" in bs_data else (bs_data.get("borrowing") or [])
    )
    latest_borrowings: Optional[float] = borrowings_series[-1] if borrowings_series else None

    equity_series = bs_data.get("equity capital") or []
    reserves_series = bs_data.get("reserves") or []
    eq: Optional[float] = equity_series[-1] if equity_series else None
    res: Optional[float] = reserves_series[-1] if reserves_series else None

    if eq is not None and res is not None:
        net_worth: Optional[float] = round(eq + res, 2)
    elif eq is not None:
        net_worth = eq
    elif res is not None:
        net_worth = res
    else:
        net_worth = None

    debt_to_equity: Optional[float] = (
        round(latest_borrowings / net_worth, 2)
        if (latest_borrowings is not None and net_worth is not None and net_worth > 0)
        else None
    )

    # Cash Flow metrics (prefer Screener's explicit Free Cash Flow row when present)
    cfo_series = cf_data.get("cash from operating activity") or []
    cfo_latest: Optional[float] = cfo_series[-1] if cfo_series else None

    investing_series = cf_data.get("cash from investing activity") or []
    inv_latest: Optional[float] = investing_series[-1] if investing_series else None
    capex_latest: Optional[float] = (
        abs(inv_latest) if (inv_latest is not None and inv_latest < 0) else None
    )

    fcf_series = cf_data.get("free cash flow") or []
    fcf_latest: Optional[float] = fcf_series[-1] if fcf_series else None
    if fcf_latest is None and cfo_latest is not None and capex_latest is not None:
        fcf_latest = round(cfo_latest - capex_latest, 2)

    # Annual statement series
    annual_items: List[AnnualStatementItem] = []
    for i, year in enumerate(headers_years):
        annual_items.append(
            AnnualStatementItem(
                year=year,
                sales_cr=sales_series[i] if i < len(sales_series) else None,
                opm_percent=opm_series[i] if i < len(opm_series) else None,
                net_profit_cr=pat_series[i] if i < len(pat_series) else None,
                eps=eps_series[i] if i < len(eps_series) else None,
            )
        )

    # Top ratios (strictly preserving None when missing and 0.0 when explicitly zero)
    market_cap = _lookup_ratio(ratios_dict, "market cap")
    pe = _lookup_ratio(ratios_dict, "stock p/e", "p/e")
    book_value = _lookup_ratio(ratios_dict, "book value")
    curr_price = _lookup_ratio(ratios_dict, "current price")
    pb: Optional[float] = (
        round(curr_price / book_value, 2)
        if (curr_price is not None and book_value is not None and book_value > 0)
        else None
    )

    fundamentals = Fundamentals(
        market_cap_cr=market_cap,
        pe_ratio=pe,
        pb_ratio=pb,
        book_value_rs=book_value,
        dividend_yield_percent=_lookup_ratio(ratios_dict, "dividend yield"),
        roce_percent=_lookup_ratio(ratios_dict, "roce"),
        roe_percent=_lookup_ratio(ratios_dict, "roe"),
        face_value_rs=_lookup_ratio(ratios_dict, "face value"),
        eps_rs=eps_series[-1] if eps_series else None,
        debt_to_equity=debt_to_equity,
        borrowings_cr=latest_borrowings,
        net_worth_cr=net_worth,
    )

    statements = FinancialStatements(
        revenue_latest_cr=latest_sales,
        revenue_growth_yoy_percent=sales_growth_yoy,
        opm_percent=latest_opm,
        pat_latest_cr=latest_pat,
        pat_growth_yoy_percent=pat_growth_yoy,
        cfo_latest_cr=cfo_latest,
        capex_latest_cr=capex_latest,
        free_cash_flow_cr=fcf_latest,
        annual_series=annual_items,
    )
    return fundamentals, statements


def _build_offline_financials(symbol: str) -> Tuple[Fundamentals, FinancialStatements]:
    """Constructs audited baseline financial data strictly for offline test execution."""
    data = OFFLINE_FINANCIALS_BASELINE.get(
        symbol.upper(),
        {
            "market_cap_cr": 10000.0,
            "pe_ratio": 20.0,
            "pb_ratio": 3.0,
            "book_value_rs": 100.0,
            "dividend_yield_percent": 1.0,
            "roce_percent": 15.0,
            "roe_percent": 12.0,
            "face_value_rs": 10.0,
            "eps_rs": 25.0,
            "debt_to_equity": 0.5,
            "borrowings_cr": 2000.0,
            "net_worth_cr": 4000.0,
            "revenue_latest_cr": 5000.0,
            "revenue_growth_yoy_percent": 10.0,
            "opm_percent": 18.0,
            "pat_latest_cr": 500.0,
            "pat_growth_yoy_percent": 12.0,
            "cfo_latest_cr": 600.0,
            "capex_latest_cr": 300.0,
            "free_cash_flow_cr": 300.0,
            "annual_series": [
                {"year": "Mar 2023", "sales_cr": 4000.0, "opm_percent": 16.0, "net_profit_cr": 400.0, "eps": 20.0},
                {"year": "Mar 2024", "sales_cr": 4500.0, "opm_percent": 17.0, "net_profit_cr": 450.0, "eps": 22.5},
                {"year": "TTM", "sales_cr": 5000.0, "opm_percent": 18.0, "net_profit_cr": 500.0, "eps": 25.0},
            ],
        },
    )

    fundamentals = Fundamentals(
        market_cap_cr=data["market_cap_cr"],
        pe_ratio=data["pe_ratio"],
        pb_ratio=data["pb_ratio"],
        book_value_rs=data["book_value_rs"],
        dividend_yield_percent=data["dividend_yield_percent"],
        roce_percent=data["roce_percent"],
        roe_percent=data["roe_percent"],
        face_value_rs=data["face_value_rs"],
        eps_rs=data["eps_rs"],
        debt_to_equity=data["debt_to_equity"],
        borrowings_cr=data["borrowings_cr"],
        net_worth_cr=data["net_worth_cr"],
    )

    annual_items = [AnnualStatementItem(**item) for item in data.get("annual_series", [])]

    statements = FinancialStatements(
        revenue_latest_cr=data["revenue_latest_cr"],
        revenue_growth_yoy_percent=data["revenue_growth_yoy_percent"],
        opm_percent=data["opm_percent"],
        pat_latest_cr=data["pat_latest_cr"],
        pat_growth_yoy_percent=data["pat_growth_yoy_percent"],
        cfo_latest_cr=data["cfo_latest_cr"],
        capex_latest_cr=data["capex_latest_cr"],
        free_cash_flow_cr=data["free_cash_flow_cr"],
        annual_series=annual_items,
    )
    return fundamentals, statements
