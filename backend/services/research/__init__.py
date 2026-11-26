"""Financialist Company Research Pipeline Package.

Provides production-grade market scraping, equity analytics, audited statement parsing,
and executive synthesis for Indian listed equities on NSE and BSE.
"""

from backend.services.research.pipeline import CompanyResearchPipeline, ResearchConfig
from backend.services.research.resolver import ResolvedEquity, SymbolResolutionError, resolve_equity
from backend.services.research.schemas import (
    CompanyProfile,
    CompanyResearchReport,
    FilingsAndActions,
    FinancialStatements,
    Fundamentals,
    MarketData,
    NewsItem,
    ReportMetadata,
    TechnicalIndicators,
    ValuationAssessment,
)

__all__ = [
    "CompanyResearchPipeline",
    "ResearchConfig",
    "ResolvedEquity",
    "SymbolResolutionError",
    "resolve_equity",
    "CompanyResearchReport",
    "ReportMetadata",
    "CompanyProfile",
    "MarketData",
    "TechnicalIndicators",
    "Fundamentals",
    "FinancialStatements",
    "ValuationAssessment",
    "FilingsAndActions",
    "NewsItem",
]
