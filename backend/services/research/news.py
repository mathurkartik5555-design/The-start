"""Live News and Catalyst Extractor for Indian Equities.

Fetches real-time financial headlines from Google News RSS feeds using multi-query
India-scoped queries (without mandatory NSE restrictions), returning [] if unavailable.
Offline baseline data is strictly gated behind offline=True.
"""

from __future__ import annotations

import logging
import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List

import requests

from backend.services.research.schemas import NewsItem

logger = logging.getLogger(__name__)

BULLISH_KEYWORDS = {
    "jump", "surge", "gain", "profit rises", "record high", "bullish", "buyback",
    "growth", "outperform", "dividend", "order win", "expands", "upgraded", "rally",
    "soar", "doubles", "positive", "strong", "beats", "high", "boost",
}

BEARISH_KEYWORDS = {
    "fall", "drop", "plunge", "decline", "loss", "slump", "bearish", "downgrade",
    "probe", "penalty", "default", "weak", "cut", "selloff", "crash", "negative",
    "warns", "misses", "investigation", "fraud", "debt",
}

# Strictly offline-only fixture baseline for --offline deterministic tests
OFFLINE_NEWS_BASELINE: Dict[str, List[Dict[str, Any]]] = {
    "RELIANCE": [
        {
            "title": "Reliance Industries Q2 Profit Rises On Strong Jio & Retail Growth",
            "source": "Moneycontrol",
            "published_at": "Recent",
            "url": "https://www.moneycontrol.com/news/business/reliance-q2-results",
            "sentiment_tag": "Bullish",
        },
        {
            "title": "Reliance Jio and Retail drive steady growth amid O2C margin volatility",
            "source": "The Economic Times",
            "published_at": "Recent",
            "url": "https://economictimes.indiatimes.com/markets/stocks/news/reliance-review",
            "sentiment_tag": "Neutral",
        },
        {
            "title": "Reliance bonus shares trading begins; analysts maintain buy rating",
            "source": "LiveMint",
            "published_at": "Recent",
            "url": "https://www.livemint.com/market/mark-to-market/reliance-bonus",
            "sentiment_tag": "Bullish",
        },
    ],
    "TCS": [
        {
            "title": "TCS secures multi-million dollar transformation deal with European bank",
            "source": "Business Standard",
            "published_at": "Recent",
            "url": "https://www.business-standard.com/companies/news/tcs-deal-win",
            "sentiment_tag": "Bullish",
        },
        {
            "title": "TCS reports steady Q2 numbers, declares second interim dividend of Rs 10",
            "source": "CNBC-TV18",
            "published_at": "Recent",
            "url": "https://www.cnbctv18.com/market/tcs-q2-results-dividend",
            "sentiment_tag": "Bullish",
        },
        {
            "title": "Indian IT sector faces client budget scrutiny amid macro headwinds",
            "source": "Reuters",
            "published_at": "Recent",
            "url": "https://www.reuters.com/technology/it-sector-update",
            "sentiment_tag": "Neutral",
        },
    ],
    "VRLLOG": [
        {
            "title": "VRL Logistics shares jump to 52-week high as quarterly profit more than doubles",
            "source": "Moneycontrol",
            "published_at": "Recent",
            "url": "https://www.moneycontrol.com/news/business/vrl-logistics-shares-jump",
            "sentiment_tag": "Bullish",
        },
        {
            "title": "VRL Logistics completes Rs 280 crore share buyback programme",
            "source": "The Economic Times",
            "published_at": "Recent",
            "url": "https://economictimes.indiatimes.com/markets/vrl-logistics-buyback",
            "sentiment_tag": "Bullish",
        },
        {
            "title": "Logistics players face diesel cost inflation and fleet capex requirements",
            "source": "Financial Express",
            "published_at": "Recent",
            "url": "https://www.financialexpress.com/market/logistics-outlook",
            "sentiment_tag": "Neutral",
        },
    ],
}


def tag_sentiment(title: str) -> str:
    """Classifies headline sentiment using financial keyword lexicons."""
    lower = title.lower()
    for kw in BULLISH_KEYWORDS:
        if kw in lower:
            return "Bullish"
    for kw in BEARISH_KEYWORDS:
        if kw in lower:
            return "Bearish"
    return "Neutral"


def _clean_short_name(company_name: str) -> str:
    cleaned = re.sub(
        r"\b(limited|ltd\.?|inc\.?|corp\.?|corporation)\s*$",
        "",
        company_name or "",
        flags=re.IGNORECASE,
    )
    return re.sub(r"\s+", " ", cleaned).strip(" ,.")


def extract_news(
    symbol: str,
    company_name: str,
    max_items: int = 5,
    timeout: int = 10,
    offline: bool = False,
) -> List[NewsItem]:
    """Fetches live market news articles for an Indian company from Google News RSS.

    Args:
        symbol: Bare uppercase symbol
        company_name: Official registered name
        max_items: Maximum articles to retrieve
        timeout: Network timeout in seconds
        offline: When True, uses local offline fixture data

    Returns:
        List of NewsItem instances (empty list [] in online mode if none found)
    """
    if offline:
        return _build_offline_news(symbol)[:max_items]

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        )
    }

    short_name = _clean_short_name(company_name) or symbol
    queries: List[str] = [f'"{short_name}" stock India']
    if symbol and short_name.upper() != symbol.upper():
        queries.append(f'"{short_name}" "{symbol}"')
    queries.append(f"{short_name} share price")

    for query in queries:
        url = (
            "https://news.google.com/rss/search"
            f"?q={requests.utils.quote(query)}&hl=en-IN&gl=IN&ceid=IN:en"
        )
        try:
            resp = requests.get(url, headers=headers, timeout=timeout)
            if resp.status_code != 200 or not resp.content:
                continue

            root = ET.fromstring(resp.content)
            items = root.findall(".//item")
            news_list: List[NewsItem] = []

            for item in items[:max_items]:
                title_el = item.find("title")
                link_el = item.find("link")
                pub_el = item.find("pubDate")
                source_el = item.find("source")

                raw_title = (title_el.text or "") if title_el is not None else ""
                link = (link_el.text or "") if link_el is not None else ""
                pub_date = (pub_el.text or "") if pub_el is not None else ""
                source_name = (source_el.text or "") if source_el is not None else "Financial Media"

                title = re.sub(r" - [^-]+$", "", raw_title).strip() or raw_title.strip()
                if not title or not link:
                    continue

                sentiment = tag_sentiment(title)
                news_list.append(
                    NewsItem(
                        title=title,
                        source=source_name or "Financial Press",
                        published_at=pub_date[:16] if pub_date else "Recent",
                        url=link,
                        sentiment_tag=sentiment,  # type: ignore[arg-type]
                    )
                )

            if news_list:
                return news_list

        except Exception as exc:
            logger.warning("Error fetching news for %s (query=%s): %s", symbol, query, exc)

    return []


def _build_offline_news(symbol: str) -> List[NewsItem]:
    """Builds offline baseline news articles strictly for offline mode."""
    items = OFFLINE_NEWS_BASELINE.get(
        symbol.upper(),
        [
            {
                "title": f"{symbol} reports quarterly performance and strategic roadmap updates",
                "source": "Market Wire",
                "published_at": "Recent",
                "url": "https://www.moneycontrol.com",
                "sentiment_tag": "Neutral",
            },
            {
                "title": f"Institutional investors increase holding in {symbol} following earnings meet",
                "source": "The Economic Times",
                "published_at": "Recent",
                "url": "https://economictimes.indiatimes.com",
                "sentiment_tag": "Bullish",
            },
        ],
    )
    return [NewsItem(**item) for item in items]
