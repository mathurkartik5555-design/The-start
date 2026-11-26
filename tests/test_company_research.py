"""Pytest test suite for Company Research Pipeline.

Validates:
1. Symbol resolution across bare tickers, BSE scrip codes, company names, suffixed tickers.
2. Technical indicator data quality rules (strict handling of missing data, no 0 replacement).
3. Valuation rubric classification (Undervalued, Fairly Valued, Premium, Distressed).
4. Schema validation and JSON / Markdown serialization.
5. End-to-end research pipeline execution on sample Indian equities: RELIANCE, TCS, VRLLOG.
"""

from __future__ import annotations

import math
import pytest

from backend.services.research import (
    CompanyResearchPipeline,
    CompanyResearchReport,
    ResearchConfig,
    ResolvedEquity,
    SymbolResolutionError,
    resolve_equity,
)
from backend.services.research.financials import extract_financials
from backend.services.research.schemas import (
    CompanyProfile,
    FinancialStatements,
    Fundamentals,
    MarketData,
    ValuationAssessment,
)
from backend.services.research.technicals import calculate_technicals
from backend.services.research.valuation import evaluate_valuation


class TestSymbolResolution:
    """Tests symbol lookup across bare tickers, BSE codes, names, and suffixed tickers."""

    def test_resolve_bare_tickers(self) -> None:
        r_rel = resolve_equity("RELIANCE")
        assert r_rel.symbol == "RELIANCE"
        assert "Reliance" in r_rel.company_name
        assert r_rel.nse_ticker == "RELIANCE.NS"

        r_tcs = resolve_equity("TCS")
        assert r_tcs.symbol == "TCS"
        assert "Tata Consultancy" in r_tcs.company_name
        assert r_tcs.nse_ticker == "TCS.NS"

        r_vrl = resolve_equity("VRLLOG")
        assert r_vrl.symbol == "VRLLOG"
        assert "VRL Logistics" in r_vrl.company_name
        assert r_vrl.nse_ticker == "VRLLOG.NS"

    def test_resolve_bse_scrip_codes(self) -> None:
        # Reliance BSE scrip code 500325
        r_500325 = resolve_equity("500325")
        assert r_500325.symbol == "RELIANCE"
        assert r_500325.bse_scrip_code == "500325"

        # TCS BSE scrip code 532540
        r_532540 = resolve_equity("532540")
        assert r_532540.symbol == "TCS"
        assert r_532540.bse_scrip_code == "532540"

        # VRL Logistics BSE scrip code 539118
        r_539118 = resolve_equity("539118")
        assert r_539118.symbol == "VRLLOG"
        assert r_539118.bse_scrip_code == "539118"

    def test_resolve_company_names(self) -> None:
        r1 = resolve_equity("Reliance Industries")
        assert r1.symbol == "RELIANCE"

        r2 = resolve_equity("Tata Consultancy Services")
        assert r2.symbol == "TCS"

        r3 = resolve_equity("VRL Logistics")
        assert r3.symbol == "VRLLOG"

    def test_resolve_suffixed_tickers(self) -> None:
        assert resolve_equity("RELIANCE.NS").symbol == "RELIANCE"
        assert resolve_equity("TCS.BO").symbol == "TCS"
        assert resolve_equity("VRLLOG.NS").symbol == "VRLLOG"

    def test_resolve_whitespace_and_case(self) -> None:
        assert resolve_equity("  vrllog  ").symbol == "VRLLOG"
        assert resolve_equity("  ReLiAnCe.Ns ").symbol == "RELIANCE"

    def test_resolve_trailing_punctuation_and_abbreviations(self) -> None:
        """Confirms trailing periods, commas, and Ltd. abbreviations are normalized."""
        assert resolve_equity("VRL Logistics Ltd.").symbol == "VRLLOG"
        assert resolve_equity("Reliance Industries Ltd.").symbol == "RELIANCE"
        assert resolve_equity("Tata Consultancy Services Ltd.").symbol == "TCS"
        assert resolve_equity("VRL Logistics.").symbol == "VRLLOG"
        assert resolve_equity("VRLLOG.").symbol == "VRLLOG"

    def test_resolve_invalid_symbol_raises_error(self) -> None:
        with pytest.raises(SymbolResolutionError):
            resolve_equity("INVALID_NON_EXISTENT_SYMBOL_99999", timeout=3)


class TestTechnicalsDataQuality:
    """Tests technical indicators adhering to claude-trading-skills data quality rules."""

    def test_missing_data_not_replaced_with_zero(self) -> None:
        """Confirms that NaN, None, and negative bars are dropped, not replaced with 0.0."""
        bars_with_invalids = [
            {"close": 100.0 + i} for i in range(50)
        ] + [
            {"close": None},
            {"close": float("nan")},
            {"close": float("inf")},
            {"close": -10.0},
            {"close": 0.0},
        ]

        ti = calculate_technicals(
            current_price=150.0,
            fifty_two_week_high=160.0,
            fifty_two_week_low=90.0,
            bars=bars_with_invalids,
        )

        assert ti.sma_20 is not None
        # If 0 was inserted, sma_20 would be significantly dragged down
        assert ti.sma_20 > 120.0
        assert ti.rsi_14 is not None
        assert 0.0 <= ti.rsi_14 <= 100.0
        assert ti.distance_from_52w_high_percent is not None
        assert ti.distance_from_52w_high_percent < 0.0  # (150 - 160) / 160 * 100 = -6.25%

    def test_momentum_trend_classification(self) -> None:
        bullish_bars = [{"close": 50.0 + i * 2.0} for i in range(250)]
        ti_bull = calculate_technicals(current_price=600.0, fifty_two_week_high=610.0, fifty_two_week_low=50.0, bars=bullish_bars)
        assert ti_bull.momentum_trend in ("Bullish", "Strong Bullish")

    def test_flat_price_series_rsi_returns_neutral_fifty(self) -> None:
        """Confirms completely flat price series returns neutral RSI 50.0 instead of 100.0."""
        flat_bars = [{"close": 100.0} for _ in range(50)]
        ti = calculate_technicals(
            current_price=100.0,
            fifty_two_week_high=100.0,
            fifty_two_week_low=100.0,
            bars=flat_bars,
        )
        assert ti.rsi_14 == 50.0
        assert ti.momentum_trend == "Neutral"

    def test_defensive_none_inputs_handled_safely(self) -> None:
        """Confirms passing None for prices/bounds does not raise TypeError."""
        ti = calculate_technicals(
            current_price=None,
            fifty_two_week_high=None,
            fifty_two_week_low=None,
            bars=[],
        )
        assert ti.rsi_14 is None
        assert ti.distance_from_52w_high_percent is None
        assert ti.distance_from_52w_low_percent is None
        assert ti.momentum_trend == "Neutral"


class TestValuationRubric:
    """Tests the deterministic valuation assessment rubric across multiple states."""

    def test_undervalued_classification(self) -> None:
        fund = Fundamentals(
            market_cap_cr=5000.0,
            pe_ratio=15.0,
            pb_ratio=2.5,
            roce_percent=22.0,
            roe_percent=20.0,
            debt_to_equity=0.4,
        )
        stmt = FinancialStatements(
            revenue_latest_cr=3000.0,
            pat_latest_cr=350.0,
        )
        val = evaluate_valuation("TEST", "TEST", fund, stmt, offline=True)
        assert val.verdict == "Undervalued"
        assert val.ev_cr == 5000.0

    def test_distressed_classification(self) -> None:
        fund = Fundamentals(
            market_cap_cr=1000.0,
            pe_ratio=None,
            pb_ratio=1.0,
            debt_to_equity=3.2,
        )
        stmt = FinancialStatements(
            revenue_latest_cr=800.0,
            pat_latest_cr=-50.0,
        )
        val = evaluate_valuation("TEST", "TEST", fund, stmt, offline=True)
        assert val.verdict == "Distressed"

    def test_premium_classification(self) -> None:
        fund = Fundamentals(
            market_cap_cr=50000.0,
            pe_ratio=55.0,
            pb_ratio=9.5,
            debt_to_equity=0.1,
        )
        stmt = FinancialStatements(
            revenue_latest_cr=10000.0,
            pat_latest_cr=900.0,
        )
        val = evaluate_valuation("TEST", "TEST", fund, stmt, offline=True)
        assert val.verdict == "Premium / Stretched"


class TestFinancialsExtraction:
    """Tests audited financial statement parsing and key extraction."""

    def test_live_opm_percent_key_extraction(self) -> None:
        """Confirms 'opm %' key from Screener.in DOM tables is parsed into numeric OPM series."""
        fund, stmts = extract_financials("TCS", "TCS", offline=False)
        assert stmts.opm_percent is not None
        assert stmts.opm_percent > 20.0  # TCS actual OPM is ~26%
        assert len(stmts.annual_series) > 0
        latest_item = stmts.annual_series[-1]
        assert latest_item.opm_percent is not None
        assert latest_item.opm_percent > 20.0

    def test_offline_opm_percent_series_present(self) -> None:
        """Confirms offline baseline datasets also provide populated OPM % in annual series."""
        fund, stmts = extract_financials("TCS", "TCS", offline=True)
        assert stmts.opm_percent == 26.2
        assert all(item.opm_percent is not None for item in stmts.annual_series)


class TestSchemaValidationAndSerialization:
    """Tests CompanyResearchReport schema validation and serialization methods."""

    def test_json_and_markdown_serialization(self) -> None:
        pipeline = CompanyResearchPipeline(config=ResearchConfig(offline_mode=True))
        report = pipeline.research("VRLLOG")

        assert isinstance(report, CompanyResearchReport)
        json_str = report.to_json(indent=2)
        assert '"symbol": "VRLLOG"' in json_str
        assert '"current_price"' in json_str

        md_str = report.to_markdown()
        assert "# Equity Research Report: VRL Logistics Ltd" in md_str
        assert "## 1. Executive Summary & Investment Thesis" in md_str
        assert "## 2. Financial Performance & Statement Breakdown" in md_str


class TestEndToEndResearchPipeline:
    """End-to-end integration tests for sample equities: RELIANCE, TCS, and VRLLOG."""

    @pytest.fixture(scope="class")
    @classmethod
    def pipeline(cls) -> CompanyResearchPipeline:
        return CompanyResearchPipeline(config=ResearchConfig(timeout_seconds=15))

    def test_research_reliance(self, pipeline: CompanyResearchPipeline) -> None:
        report = pipeline.research("RELIANCE")
        assert report.profile.symbol == "RELIANCE"
        assert "Reliance" in report.profile.company_name
        assert report.market_data.current_price > 1000.0
        assert report.market_data.fifty_two_week_high >= report.market_data.fifty_two_week_low
        assert report.fundamentals.market_cap_cr > 1500000.0  # > 15 Lakh Cr
        assert report.financial_statements.revenue_latest_cr > 800000.0  # > 8 Lakh Cr
        assert len(report.news_and_catalysts) > 0
        assert report.filings_and_actions.shareholding.promoter_percent is not None
        assert report.valuation_assessment.verdict in ("Fairly Valued", "Undervalued", "Premium / Stretched")

    def test_research_tcs(self, pipeline: CompanyResearchPipeline) -> None:
        report = pipeline.research("TCS")
        assert report.profile.symbol == "TCS"
        assert "Tata Consultancy" in report.profile.company_name
        assert report.market_data.current_price > 2000.0
        assert report.fundamentals.market_cap_cr > 500000.0
        assert report.fundamentals.roce_percent is not None and report.fundamentals.roce_percent > 40.0
        assert report.fundamentals.debt_to_equity is not None and report.fundamentals.debt_to_equity < 0.2
        assert report.financial_statements.opm_percent is not None and report.financial_statements.opm_percent > 20.0
        assert len(report.news_and_catalysts) > 0

    def test_research_vrl_logistics(self, pipeline: CompanyResearchPipeline) -> None:
        report = pipeline.research("VRL Logistics")
        assert report.profile.symbol == "VRLLOG"
        assert "VRL Logistics" in report.profile.company_name
        assert report.market_data.current_price > 200.0
        assert report.financial_statements.revenue_latest_cr > 2000.0
        assert report.financial_statements.opm_percent is not None and report.financial_statements.opm_percent > 18.0
        assert len(report.news_and_catalysts) > 0
        assert len(report.valuation_assessment.peers) > 0
        assert report.metadata.bse_scrip_code == "539118"

    def test_research_bse_code_lookup(self, pipeline: CompanyResearchPipeline) -> None:
        # Looking up by BSE scrip code 539118
        report = pipeline.research("539118")
        assert report.profile.symbol == "VRLLOG"
        assert report.market_data.current_price > 0.0
