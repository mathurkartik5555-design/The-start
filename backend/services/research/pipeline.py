"""Unified Company Research Pipeline for Indian Listed Equities.

Orchestrates universal NSE/BSE symbol resolution, single-fetch Screener.in context,
real-time market data extraction (Yahoo + BSE fallback), technical indicators,
audited financial statements, peer benchmarking & analyst consensus, regulatory filings,
news catalysts, and executive synthesis into a validated CompanyResearchReport.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field

from backend.services.research.filings import extract_filings
from backend.services.research.financials import extract_financials
from backend.services.research.market_data import (
    extract_market_data,
    extract_yahoo_profile_and_estimates,
)
from backend.services.research.news import extract_news
from backend.services.research.resolver import resolve_equity
from backend.services.research.schemas import (
    CompanyProfile,
    CompanyResearchReport,
    ReportMetadata,
)
from backend.services.research.screener_client import fetch_screener_context
from backend.services.research.synthesis import synthesize_research
from backend.services.research.technicals import calculate_technicals
from backend.services.research.valuation import evaluate_valuation

logger = logging.getLogger(__name__)


class ResearchConfig(BaseModel):
    """Configuration settings for the company research pipeline."""

    timeout_seconds: int = Field(12, description="HTTP request timeout in seconds")
    offline_mode: bool = Field(False, description="Enforce offline deterministic execution")
    max_news_items: int = Field(5, description="Maximum news catalysts to retrieve")


def _classify_market_cap(mcap_cr: Optional[float]) -> str:
    if mcap_cr is None:
        return "N/A"
    if mcap_cr < 500.0:
        return "Micro Cap"
    if mcap_cr < 5000.0:
        return "Small Cap"
    if mcap_cr < 20000.0:
        return "Mid Cap"
    return "Large Cap"


class CompanyResearchPipeline:
    """Production research pipeline coordinating all data scraping and analytical stages."""

    def __init__(self, config: Optional[ResearchConfig] = None) -> None:
        self.config = config or ResearchConfig()

    def research(self, query: str, offline: Optional[bool] = None) -> CompanyResearchReport:
        """Executes the automated research workflow for a given Indian equity query.

        Args:
            query: Name, bare ticker, suffixed ticker (.NS/.BO), or BSE scrip code
            offline: Override pipeline config offline setting

        Returns:
            Validated CompanyResearchReport instance
        """
        is_offline = self.config.offline_mode if offline is None else offline

        logger.info("Initiating research pipeline for query='%s' (offline=%s)", query, is_offline)

        # Stage 0: Symbol Lookup & Universal NSE/BSE Resolution
        equity = resolve_equity(query, timeout=self.config.timeout_seconds, offline=is_offline)
        logger.info("Resolved query '%s' -> %s (%s)", query, equity.symbol, equity.company_name)

        # Stage 0.5: Single-fetch Screener.in HTML Context (shared across Stages 3-5 & enrichment)
        screener_ctx = (
            None
            if is_offline
            else fetch_screener_context(
                screener_slug=equity.screener_slug,
                canonical_url=equity.screener_url,
                timeout=self.config.timeout_seconds,
            )
        )

        nse_ticker = equity.nse_ticker or (
            f"{screener_ctx.nse_symbol}.NS" if screener_ctx and screener_ctx.nse_symbol else None
        )
        bse_scrip_code = equity.bse_scrip_code or (
            screener_ctx.bse_scrip_code if screener_ctx else None
        )
        bse_scrip_id = equity.bse_scrip_id or (
            screener_ctx.bse_scrip_id if screener_ctx else None
        )
        bse_ticker = equity.bse_ticker or (
            f"{bse_scrip_id}.BO" if bse_scrip_id else None
        )
        company_name = (
            screener_ctx.company_name
            if screener_ctx and screener_ctx.company_name
            else equity.company_name
        ) or equity.symbol

        # Stage 1: Market Data, OHLCV & Yahoo quoteSummary (profile + analyst coverage)
        market_data, bars = extract_market_data(
            symbol=equity.symbol,
            nse_ticker=nse_ticker,
            bse_ticker=bse_ticker,
            bse_scrip_code=bse_scrip_code,
            timeout=self.config.timeout_seconds,
            offline=is_offline,
        )

        yahoo_meta: Dict[str, Any] = (
            {}
            if is_offline
            else extract_yahoo_profile_and_estimates(
                tickers=[nse_ticker, bse_ticker],
                timeout=min(self.config.timeout_seconds, 8),
            )
        )

        # Stage 2: Technical Indicators
        technicals = calculate_technicals(
            current_price=market_data.current_price,
            fifty_two_week_high=market_data.fifty_two_week_high,
            fifty_two_week_low=market_data.fifty_two_week_low,
            bars=bars,
        )

        # Stage 3: Audited Financial Statements & Fundamentals (uses cached ScreenerContext)
        fundamentals, statements = extract_financials(
            symbol=equity.symbol,
            screener_slug=equity.screener_slug,
            screener_ctx=screener_ctx,
            timeout=self.config.timeout_seconds,
            offline=is_offline,
        )

        # Stage 4: Valuation, Live Peers AJAX & Analyst Consensus
        valuation = evaluate_valuation(
            symbol=equity.symbol,
            screener_slug=equity.screener_slug,
            fundamentals=fundamentals,
            statements=statements,
            company_name=company_name,
            screener_ctx=screener_ctx,
            analyst_target_mean=yahoo_meta.get("analyst_target_mean"),
            analyst_count=yahoo_meta.get("analyst_count"),
            timeout=self.config.timeout_seconds,
            offline=is_offline,
        )

        # Stage 5: Shareholding Filings & Corporate Actions (uses cached ScreenerContext)
        filings = extract_filings(
            symbol=equity.symbol,
            screener_slug=equity.screener_slug,
            screener_ctx=screener_ctx,
            timeout=self.config.timeout_seconds,
            offline=is_offline,
        )

        # Stage 6: Live News & Sentiment Catalysts
        news_items = extract_news(
            symbol=equity.symbol,
            company_name=company_name,
            max_items=self.config.max_news_items,
            timeout=self.config.timeout_seconds,
            offline=is_offline,
        )

        # Stage 7: Company Profile & Market Cap Category
        mcap_cat = _classify_market_cap(fundamentals.market_cap_cr)

        sector = (
            equity.sector
            if equity.sector not in ("", "General", "N/A")
            else (
                (screener_ctx.sector if screener_ctx else None)
                or yahoo_meta.get("sector")
                or "N/A"
            )
        )
        industry = (
            equity.industry
            if equity.industry not in ("", "General", "N/A")
            else (
                (screener_ctx.industry if screener_ctx else None)
                or yahoo_meta.get("industry")
                or "N/A"
            )
        )
        description = (
            (screener_ctx.description if screener_ctx and screener_ctx.description else None)
            or (equity.description if equity.description else None)
            or f"{company_name} is an Indian listed company."
        )
        website = (
            (screener_ctx.website if screener_ctx and screener_ctx.website else None)
            or yahoo_meta.get("website")
        )

        if nse_ticker and (bse_scrip_code or bse_ticker):
            exchange = "NSE/BSE"
        elif bse_scrip_code or bse_ticker:
            exchange = "BSE"
        else:
            exchange = equity.primary_exchange

        profile = CompanyProfile(
            company_name=company_name,
            symbol=equity.symbol,
            nse_ticker=nse_ticker,
            bse_ticker=bse_ticker,
            bse_scrip_code=bse_scrip_code,
            bse_scrip_id=bse_scrip_id,
            exchange=exchange,
            sector=sector,
            industry=industry,
            market_cap_category=mcap_cat,  # type: ignore[arg-type]
            description=description,
            isin=equity.isin,
            website=website,
        )

        # Stage 8: Executive Synthesis
        synthesis = synthesize_research(
            profile=profile,
            market_data=market_data,
            technicals=technicals,
            fundamentals=fundamentals,
            statements=statements,
            valuation=valuation,
            filings=filings,
            offline=is_offline,
        )

        resolved_ticker = nse_ticker or bse_ticker or equity.symbol
        metadata = ReportMetadata(
            query=query,
            resolved_ticker=resolved_ticker,
            bse_scrip_code=bse_scrip_code,
            bse_scrip_id=bse_scrip_id,
            exchange=exchange,
            version="1.0.0",
        )

        report = CompanyResearchReport(
            metadata=metadata,
            profile=profile,
            market_data=market_data,
            technicals=technicals,
            fundamentals=fundamentals,
            financial_statements=statements,
            valuation_assessment=valuation,
            filings_and_actions=filings,
            news_and_catalysts=news_items,
            executive_synthesis=synthesis,
        )

        logger.info("Research report completed successfully for %s", equity.symbol)
        return report
