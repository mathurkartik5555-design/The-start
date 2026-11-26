"""Filings and Corporate Actions Extractor for Indian Equities.

Scrapes latest quarterly shareholding pattern (Promoter, FII, DII, Public, Pledged %)
and recent corporate announcements / actions from the shared ScreenerContext.
Offline baseline data is strictly gated behind offline=True.
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional

from backend.services.research.schemas import (
    CorporateAction,
    FilingsAndActions,
    ShareholdingPattern,
)
from backend.services.research.screener_client import (
    ScreenerContext,
    fetch_screener_context,
)

logger = logging.getLogger(__name__)

# Strictly offline-only fixture baseline for --offline deterministic tests
OFFLINE_FILINGS_BASELINE: Dict[str, Dict[str, Any]] = {
    "RELIANCE": {
        "shareholding": {
            "promoter_percent": 50.30,
            "fii_percent": 21.60,
            "dii_percent": 16.90,
            "public_percent": 11.20,
            "pledged_percent": 0.0,
        },
        "actions": [
            {"action_type": "Dividend", "date": "Aug 2025", "description": "Final Dividend of ₹10.00 per equity share approved"},
            {"action_type": "Bonus Issue", "date": "Sep 2024", "description": "Bonus Issue of 1:1 equity shares issued"},
            {"action_type": "Board Meeting", "date": "Oct 2025", "description": "Considered and approved Q2 financial results"},
        ],
    },
    "TCS": {
        "shareholding": {
            "promoter_percent": 71.77,
            "fii_percent": 12.35,
            "dii_percent": 10.82,
            "public_percent": 5.06,
            "pledged_percent": 0.0,
        },
        "actions": [
            {"action_type": "Dividend", "date": "Oct 2025", "description": "Second Interim Dividend of ₹10.00 per share"},
            {"action_type": "Dividend", "date": "Jul 2025", "description": "First Interim Dividend of ₹10.00 per share"},
            {"action_type": "Board Meeting", "date": "Oct 2025", "description": "Audited standalone and consolidated Q2 financial results"},
        ],
    },
    "VRLLOG": {
        "shareholding": {
            "promoter_percent": 69.60,
            "fii_percent": 3.25,
            "dii_percent": 18.45,
            "public_percent": 8.70,
            "pledged_percent": 0.0,
        },
        "actions": [
            {"action_type": "Buyback", "date": "Aug 2025", "description": "Buyback of 87.5 Lakh shares at ₹320.00 per share (₹280 Cr aggregate)"},
            {"action_type": "Dividend", "date": "Feb 2025", "description": "Interim Dividend of ₹5.00 per equity share"},
            {"action_type": "Board Meeting", "date": "Nov 2025", "description": "Board considered and approved Q2 quarterly financial results"},
        ],
    },
}


def _clean_pct(text: str) -> Optional[float]:
    if not text:
        return None
    cleaned = re.sub(r"[,\s%+]", "", text)
    if cleaned.lower() in ("", "-", "--", "na", "n/a"):
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _categorize_action(text: str, default_type: str = "Corporate Announcement") -> str:
    lower = text.lower()
    if "dividend" in lower:
        return "Dividend"
    if "buyback" in lower:
        return "Buyback"
    if "split" in lower:
        return "Stock Split"
    if "bonus" in lower:
        return "Bonus Issue"
    if "result" in lower or "meeting" in lower:
        return "Board Meeting"
    return default_type


def extract_filings(
    symbol: str,
    screener_slug: str,
    screener_ctx: Optional[ScreenerContext] = None,
    timeout: int = 10,
    offline: bool = False,
) -> FilingsAndActions:
    """Scrapes quarterly shareholding pattern and corporate filings from Screener.in.

    Args:
        symbol: Bare uppercase symbol
        screener_slug: Screener.in URL slug
        screener_ctx: Optional shared ScreenerContext
        timeout: Network timeout in seconds
        offline: When True, uses local offline fixture data

    Returns:
        FilingsAndActions instance
    """
    if offline:
        return _build_offline_filings(symbol)

    ctx = screener_ctx or fetch_screener_context(screener_slug, timeout=timeout)
    if ctx is None:
        logger.info("No ScreenerContext available for %s filings; returning unavailable", symbol)
        return FilingsAndActions(
            shareholding=ShareholdingPattern(),
            recent_actions=[],
            data_status="unavailable",
        )

    doc = ctx.doc

    # 1. Parse Quarterly Shareholding Table ONLY (avoid yearly-shp overwriting quarterly)
    sh_rows = doc.xpath(
        '//section[@id="shareholding"]//div[@id="quarterly-shp"]//table[contains(@class, "data-table")]//tr'
    )
    if not sh_rows:
        sh_rows = doc.xpath(
            '//section[@id="shareholding"]//table[contains(@class, "data-table")][1]//tr'
        )

    sh_dict: Dict[str, float] = {}
    for row in sh_rows:
        cells = row.xpath("./th|./td")
        if len(cells) >= 2:
            k = (
                cells[0]
                .text_content()
                .strip()
                .lower()
                .replace("\xa0+", "")
                .replace("+", "")
                .strip()
            )
            k = re.sub(r"\s+", " ", k)
            if k == "no. of shareholders":
                continue
            val = _clean_pct(cells[-1].text_content())
            if val is not None:
                sh_dict[k] = val

    promoter = sh_dict.get("promoters")
    fii = sh_dict.get("fiis")
    dii = sh_dict.get("diis")
    public = sh_dict.get("public")

    # 2. Extract Promoter Pledged % ONLY when explicitly reported in #analysis cons
    pledged: Optional[float] = None
    cons_items = doc.xpath('//section[@id="analysis"]//div[contains(@class, "cons")]//li')
    for li in cons_items:
        li_text = re.sub(r"\s+", " ", li.text_content()).strip()
        m_pledge = re.search(
            r"Promoters have pledged\s+([\d.]+)%\s+of their holding",
            li_text,
            re.IGNORECASE,
        )
        if m_pledge:
            try:
                pledged = float(m_pledge.group(1))
            except ValueError:
                pledged = None
            break

    # 3. Parse Announcements cleanly from #documents
    actions: List[CorporateAction] = []
    announcement_links = doc.xpath(
        '//section[@id="documents"]//div[contains(@class, "documents") '
        'and not(contains(@class, "annual-reports")) '
        'and not(contains(@class, "credit-ratings")) '
        'and not(contains(@class, "concalls"))]//ul[contains(@class, "list-links")]//li'
    )
    for li in announcement_links[:5]:
        text = re.sub(r"\s+", " ", li.text_content()).strip()
        if text:
            actions.append(
                CorporateAction(
                    action_type=_categorize_action(text),
                    date=None,
                    description=text[:160],
                )
            )

    # Supplement with Annual Reports / Credit Ratings if fewer than 5 announcements exist
    if len(actions) < 5:
        for cls_name, action_label in (
            ("annual-reports", "Annual Report"),
            ("credit-ratings", "Credit Rating"),
        ):
            extra_links = doc.xpath(
                f'//section[@id="documents"]//div[contains(@class, "{cls_name}")]//ul[contains(@class, "list-links")]//li'
            )
            for li in extra_links:
                if len(actions) >= 5:
                    break
                text = re.sub(r"\s+", " ", li.text_content()).strip()
                if text:
                    actions.append(
                        CorporateAction(
                            action_type=action_label,
                            date=None,
                            description=text[:160],
                        )
                    )

    has_sh = any(v is not None for v in (promoter, fii, dii, public, pledged))
    has_actions = len(actions) > 0
    if has_sh and has_actions:
        data_status = "live"
    elif has_sh or has_actions:
        data_status = "partial"
    else:
        data_status = "unavailable"

    return FilingsAndActions(
        shareholding=ShareholdingPattern(
            promoter_percent=promoter,
            fii_percent=fii,
            dii_percent=dii,
            public_percent=public,
            pledged_percent=pledged,
        ),
        recent_actions=actions,
        data_status=data_status,
    )


def _build_offline_filings(symbol: str) -> FilingsAndActions:
    """Builds offline baseline filings and shareholding data strictly for offline mode."""
    base = OFFLINE_FILINGS_BASELINE.get(
        symbol.upper(),
        {
            "shareholding": {
                "promoter_percent": 55.0,
                "fii_percent": 15.0,
                "dii_percent": 15.0,
                "public_percent": 15.0,
                "pledged_percent": 0.0,
            },
            "actions": [
                {"action_type": "Board Meeting", "date": "Recent", "description": "Considered and approved quarterly financial results"},
                {"action_type": "Dividend", "date": "Recent", "description": "Board recommended annual dividend to shareholders"},
            ],
        },
    )

    return FilingsAndActions(
        shareholding=ShareholdingPattern(**base["shareholding"]),
        recent_actions=[CorporateAction(**a) for a in base["actions"]],
        data_status="offline",
    )
