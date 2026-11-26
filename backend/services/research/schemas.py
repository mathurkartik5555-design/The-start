"""Pydantic data schemas for CompanyResearchReport and sub-models.

Defines the structured contract for Indian equity research reports.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ReportMetadata(BaseModel):
    query: str = Field(..., description="Original user search query")
    resolved_ticker: str = Field(..., description="Canonical ticker symbol (e.g. RELIANCE.NS)")
    bse_scrip_code: Optional[str] = Field(None, description="BSE 6-digit scrip code if available")
    bse_scrip_id: Optional[str] = Field(None, description="BSE scrip ID / symbol if available")
    exchange: str = Field("NSE", description="Primary exchange: NSE, BSE, or NSE/BSE")
    generated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO 8601 UTC timestamp of report generation",
    )
    version: str = Field("1.0.0", description="Schema and pipeline version")


class CompanyProfile(BaseModel):
    company_name: str = Field(..., description="Official registered company name")
    symbol: str = Field(..., description="Bare ticker symbol without exchange suffix")
    nse_ticker: Optional[str] = Field(None, description="Yahoo Finance NSE ticker (e.g. RELIANCE.NS)")
    bse_ticker: Optional[str] = Field(None, description="Yahoo Finance BSE ticker (e.g. ARUNAHTEL.BO)")
    bse_scrip_code: Optional[str] = Field(None, description="BSE 6-digit scrip code")
    bse_scrip_id: Optional[str] = Field(None, description="BSE scrip ID")
    exchange: str = Field("NSE", description="Listing exchange(s): NSE, BSE, or NSE/BSE")
    sector: str = Field(..., description="Macro sector (e.g. Energy, Information Technology, Logistics)")
    industry: str = Field(..., description="Specific industry line")
    market_cap_category: Literal["Large Cap", "Mid Cap", "Small Cap", "Micro Cap", "N/A"] = Field(
        "N/A", description="Market cap classification"
    )
    description: str = Field(..., description="Comprehensive business anatomy and core activities")
    isin: Optional[str] = Field(None, description="International Securities Identification Number")
    website: Optional[str] = Field(None, description="Official investor relations or corporate website")


class MarketData(BaseModel):
    current_price: Optional[float] = Field(None, description="Current market price (CMP) in INR")
    previous_close: Optional[float] = Field(None, description="Previous session closing price in INR")
    change_amount: Optional[float] = Field(None, description="Absolute price change from previous close")
    change_percent: Optional[float] = Field(None, description="Percentage change from previous close")
    day_high: Optional[float] = Field(None, description="Intraday high price in INR")
    day_low: Optional[float] = Field(None, description="Intraday low price in INR")
    fifty_two_week_high: Optional[float] = Field(None, description="52-week peak price in INR")
    fifty_two_week_low: Optional[float] = Field(None, description="52-week trough price in INR")
    volume: Optional[int] = Field(None, description="Trading volume in shares")
    return_1m_percent: Optional[float] = Field(None, description="1-Month price return %")
    return_1y_percent: Optional[float] = Field(None, description="1-Year price return %")
    currency: str = Field("INR", description="Currency of price quotes")
    ohlcv: List[Dict[str, Any]] = Field(default_factory=list, description="Historical daily OHLCV bars")


class TechnicalIndicators(BaseModel):
    sma_20: Optional[float] = Field(None, description="20-day Simple Moving Average")
    sma_50: Optional[float] = Field(None, description="50-day Simple Moving Average")
    sma_200: Optional[float] = Field(None, description="200-day Simple Moving Average")
    rsi_14: Optional[float] = Field(None, description="14-period Relative Strength Index")
    distance_from_52w_high_percent: Optional[float] = Field(
        None, description="Percentage distance from 52-week high"
    )
    distance_from_52w_low_percent: Optional[float] = Field(
        None, description="Percentage distance from 52-week low"
    )
    momentum_trend: Optional[str] = Field(
        None, description="Qualitative momentum state (e.g. Bullish, Bearish, Neutral)"
    )


class Fundamentals(BaseModel):
    market_cap_cr: Optional[float] = Field(None, description="Market capitalization in INR Crores")
    pe_ratio: Optional[float] = Field(None, description="Price to Earnings ratio (TTM)")
    pb_ratio: Optional[float] = Field(None, description="Price to Book Value ratio")
    book_value_rs: Optional[float] = Field(None, description="Book value per share in INR")
    dividend_yield_percent: Optional[float] = Field(None, description="Annual dividend yield %")
    roce_percent: Optional[float] = Field(None, description="Return on Capital Employed %")
    roe_percent: Optional[float] = Field(None, description="Return on Equity %")
    face_value_rs: Optional[float] = Field(None, description="Face value per share in INR")
    eps_rs: Optional[float] = Field(None, description="Earnings per share (TTM) in INR")
    debt_to_equity: Optional[float] = Field(None, description="Debt to Equity ratio")
    borrowings_cr: Optional[float] = Field(None, description="Total debt / borrowings in INR Crores")
    net_worth_cr: Optional[float] = Field(None, description="Total net worth in INR Crores")


class AnnualStatementItem(BaseModel):
    year: str = Field(..., description="Fiscal year (e.g. Mar 2024, Mar 2025, TTM)")
    sales_cr: Optional[float] = Field(None, description="Revenue / Sales in INR Crores")
    opm_percent: Optional[float] = Field(None, description="Operating profit margin %")
    net_profit_cr: Optional[float] = Field(None, description="Net profit (PAT) in INR Crores")
    eps: Optional[float] = Field(None, description="Earnings per share in INR")


class FinancialStatements(BaseModel):
    revenue_latest_cr: Optional[float] = Field(None, description="Latest annual or TTM sales in INR Crores")
    revenue_growth_yoy_percent: Optional[float] = Field(
        None, description="YoY revenue growth rate %"
    )
    opm_percent: Optional[float] = Field(None, description="Latest operating profit margin %")
    pat_latest_cr: Optional[float] = Field(None, description="Latest annual or TTM net profit in INR Crores")
    pat_growth_yoy_percent: Optional[float] = Field(None, description="YoY net profit growth rate %")
    cfo_latest_cr: Optional[float] = Field(
        None, description="Cash flow from operations in INR Crores"
    )
    capex_latest_cr: Optional[float] = Field(None, description="Capital expenditures in INR Crores")
    free_cash_flow_cr: Optional[float] = Field(
        None, description="Free cash flow (CFO - Capex) in INR Crores"
    )
    annual_series: List[AnnualStatementItem] = Field(
        default_factory=list, description="Historical multi-year annual statement figures"
    )


class PeerComparison(BaseModel):
    peer_name: str = Field(..., description="Competitor / Peer company name")
    cmp: Optional[float] = Field(None, description="Current market price of peer in INR")
    pe: Optional[float] = Field(None, description="P/E multiple of peer")
    market_cap_cr: Optional[float] = Field(None, description="Market cap of peer in INR Crores")
    roce_percent: Optional[float] = Field(None, description="ROCE % of peer")


class ValuationAssessment(BaseModel):
    verdict: Literal["Undervalued", "Fairly Valued", "Premium / Stretched", "Distressed", "Insufficient Data"] = Field(
        ..., description="Deterministic valuation categorization"
    )
    summary: str = Field(..., description="Detailed valuation narrative and rationale")
    ev_cr: Optional[float] = Field(None, description="Enterprise value in INR Crores")
    ev_ebitda: Optional[float] = Field(None, description="EV / EBITDA multiple")
    interest_coverage: Optional[float] = Field(None, description="Interest coverage ratio (EBIT/Interest)")
    analyst_target_mean: Optional[float] = Field(None, description="Consensus analyst mean target price in INR")
    analyst_count: Optional[int] = Field(None, description="Number of covering analysts")
    peers: List[PeerComparison] = Field(
        default_factory=list, description="Industry peer benchmarking table"
    )


class ShareholdingPattern(BaseModel):
    promoter_percent: Optional[float] = Field(None, description="Promoter holding %")
    fii_percent: Optional[float] = Field(None, description="Foreign Institutional Investors %")
    dii_percent: Optional[float] = Field(None, description="Domestic Institutional Investors %")
    public_percent: Optional[float] = Field(None, description="Public / Retail holding %")
    pledged_percent: Optional[float] = Field(None, description="Promoter pledged shares %")


class CorporateAction(BaseModel):
    action_type: str = Field(..., description="Type of action (Dividend, Buyback, Split, Board Meeting)")
    date: Optional[str] = Field(None, description="Announcement or effective date")
    description: str = Field(..., description="Details of the corporate action")


class FilingsAndActions(BaseModel):
    shareholding: ShareholdingPattern = Field(
        default_factory=ShareholdingPattern, description="Shareholding distribution breakdown"
    )
    recent_actions: List[CorporateAction] = Field(
        default_factory=list, description="Recent corporate filings and capital actions"
    )
    data_status: str = Field("live", description="Data availability status: live, partial, unavailable, or offline")


class NewsItem(BaseModel):
    title: str = Field(..., description="Headline of the news article")
    source: str = Field(..., description="Publishing media source")
    published_at: str = Field(..., description="Publication date or relative time")
    url: str = Field(..., description="Direct URL link to article")
    sentiment_tag: Literal["Bullish", "Bearish", "Neutral"] = Field(
        "Neutral", description="Automated sentiment tagging"
    )


class ExecutiveSynthesis(BaseModel):
    investment_thesis: str = Field(..., description="Institutional thesis summary")
    strengths: List[str] = Field(
        default_factory=list, description="Core business moats, competitive advantages"
    )
    key_risks: List[str] = Field(
        default_factory=list, description="Primary downside catalysts and structural risks"
    )
    outlook: str = Field(..., description="Forward 12-24 month strategic outlook")


class CompanyResearchReport(BaseModel):
    metadata: ReportMetadata
    profile: CompanyProfile
    market_data: MarketData
    technicals: Optional[TechnicalIndicators] = None
    fundamentals: Fundamentals
    financial_statements: FinancialStatements
    valuation_assessment: ValuationAssessment
    filings_and_actions: FilingsAndActions
    news_and_catalysts: List[NewsItem] = Field(default_factory=list)
    executive_synthesis: ExecutiveSynthesis

    def to_json(self, indent: int = 2) -> str:
        """Serializes the report to structured JSON format."""
        return self.model_dump_json(indent=indent)

    def to_markdown(self) -> str:
        """Renders the report to an institutional Markdown document."""
        from backend.services.research.markdown_renderer import render_markdown_report

        return render_markdown_report(self)
