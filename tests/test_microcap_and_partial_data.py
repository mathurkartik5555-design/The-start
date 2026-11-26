"""Tests for M2 Live Research & Scraping Pipeline:
1. Online-mode guarantee (no static OFFLINE_* / SECTOR_PEER_DEFAULTS fallbacks on network failure).
2. Yahoo v8/finance/chart previousClose=None daily change fix (no chartPreviousClose bug) & .BO rule.
3. BSE API fallback (getScripHeaderData, HighLow, StockReachGraph flag=12M) with short UA.
4. Yahoo quoteSummary crumb retry and empty {} -> None handling.
5. Single-fetch ScreenerContext, stale consolidated rejection, and warehouse-id peers AJAX.
6. Bank/NBFC table parsing (Revenue, Financing Margin %, Borrowing, no Promoters row).
7. Micro-cap partial-data resilience: 0.0 preserved vs None -> N/A, Micro Cap / N/A categories, zero TypeError.
8. Live smoke tests on arbitrary small-cap/micro-cap NSE/BSE equities (CUPID, 512361, 500016).
"""

from __future__ import annotations

import json
from typing import Any, Dict, List
from unittest.mock import MagicMock, patch

import pytest

from backend.services.research.filings import extract_filings
from backend.services.research.financials import extract_financials
from backend.services.research.market_data import (
    YahooCrumbManager,
    extract_market_data,
    extract_yahoo_profile_and_estimates,
)
from backend.services.research.news import extract_news
from backend.services.research.pipeline import CompanyResearchPipeline, ResearchConfig
from backend.services.research.resolver import clear_catalog_cache, resolve_equity
from backend.services.research.schemas import (
    CompanyProfile,
    CompanyResearchReport,
    FilingsAndActions,
    FinancialStatements,
    Fundamentals,
    MarketData,
    ReportMetadata,
)
from backend.services.research.screener_client import (
    clear_screener_cache,
    fetch_screener_context,
)
from backend.services.research.synthesis import synthesize_research
from backend.services.research.valuation import evaluate_valuation


def _mock_response(
    status_code: int = 200,
    json_data: Any = None,
    content: bytes = b"",
    text: str = "",
) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    resp.content = content if content else text.encode("utf-8")
    resp.text = text if text else content.decode("utf-8", errors="replace")
    resp.json.return_value = json_data
    return resp


MICROCAP_SCREENER_HTML = """
<html><body>
<div id="top">
  <h1>Microcap Test Breweries Ltd</h1>
  <a href="https://www.bseindia.com/stock-share-price/microcap-test/MICROTEST/599999/">BSE: 599999</a>
  <a href="http://www.microtest.example.com">Website</a>
</div>
<div id="company-info" data-company-id="746" data-warehouse-id="142617706"></div>
<ul id="top-ratios">
  <li><span class="name">Market Cap</span><span class="value">₹ <span class="number">202</span> Cr.</span></li>
  <li><span class="name">Current Price</span><span class="value">₹ <span class="number">22.1</span></span></li>
  <li><span class="name">High / Low</span><span class="value">₹ <span class="number">30.0</span> / <span class="number">15.0</span></span></li>
  <li><span class="name">Stock P/E</span><span class="value"><span class="number"></span></span></li>
  <li><span class="name">Book Value</span><span class="value">₹ <span class="number"></span></span></li>
  <li><span class="name">Dividend Yield</span><span class="value"><span class="number">0.00</span> %</span></li>
  <li><span class="name">ROCE</span><span class="value"><span class="number"></span> %</span></li>
  <li><span class="name">ROE</span><span class="value"><span class="number">-0.53</span> %</span></li>
  <li><span class="name">Face Value</span><span class="value">₹ <span class="number">10.0</span></span></li>
</ul>
<div class="about"><p>Microcap Test Breweries operates a small distillery in India.[1]</p></div>
<section id="peers">
  <p class="sub">
    <a href="/market/IN04/">Fast Moving Consumer Goods</a> &gt;
    <a href="/market/IN04/IN040102001/">Breweries &amp; Distilleries</a>
  </p>
</section>
<section id="profit-loss">
  <table class="data-table">
    <tr><th></th><th>Mar 2024</th><th>Mar 2025</th><th>TTM</th></tr>
    <tr><td>Sales +</td><td>0.58</td><td>0.00</td><td>0.00</td></tr>
    <tr><td>OPM %</td><td>-137.93%</td><td></td><td></td></tr>
    <tr><td>Net Profit +</td><td>-0.50</td><td>-3.67</td><td>-4.18</td></tr>
    <tr><td>EPS in Rs</td><td>-5.21</td><td>-0.40</td><td>-0.55</td></tr>
  </table>
</section>
<section id="balance-sheet">
  <table class="data-table">
    <tr><th></th><th>Mar 2024</th><th>Mar 2025</th></tr>
    <tr><td>Equity Capital</td><td>0.96</td><td>0.96</td></tr>
    <tr><td>Reserves</td><td>-2.00</td><td>-2.66</td></tr>
    <tr><td>Borrowings +</td><td>0.00</td><td>0.00</td></tr>
  </table>
</section>
<section id="cash-flow">
  <table class="data-table">
    <tr><th></th><th>Mar 2024</th><th>Mar 2025</th></tr>
    <tr><td>Cash from Operating Activity +</td><td>-1.50</td><td>-1.67</td></tr>
    <tr><td>Cash from Investing Activity +</td><td>0.00</td><td>-36.25</td></tr>
    <tr><td>Free Cash Flow</td><td>-1.50</td><td>-37.92</td></tr>
  </table>
</section>
<section id="shareholding">
  <div id="quarterly-shp">
    <table class="data-table">
      <tr><th></th><th>Jun 2025</th><th>Sep 2025</th></tr>
      <tr><td>Promoters +</td><td>0.00%</td><td>0.00%</td></tr>
      <tr><td>Public +</td><td>100.00%</td><td>100.00%</td></tr>
    </table>
  </div>
</section>
<section id="documents">
  <div class="documents flex-column">
    <ul class="list-links"><li>Board approved quarterly financial results</li></ul>
  </div>
</section>
</body></html>
"""

BANK_SCREENER_HTML = """
<html><body>
<div id="top">
  <h1>Test Private Bank Ltd</h1>
  <a href="https://www.nseindia.com/get-quotes/equity?symbol=TESTBANK">NSE: TESTBANK</a>
  <a href="https://www.bseindia.com/stock-share-price/test-bank/TESTBANK/500999/">BSE: 500999</a>
</div>
<div id="company-info" data-company-id="3131" data-warehouse-id="68637021"></div>
<ul id="top-ratios">
  <li><span class="name">Market Cap</span><span class="value">₹ <span class="number">7,500</span> Cr.</span></li>
  <li><span class="name">Current Price</span><span class="value">₹ <span class="number">25.0</span></span></li>
  <li><span class="name">Stock P/E</span><span class="value"><span class="number">6.5</span></span></li>
  <li><span class="name">Book Value</span><span class="value">₹ <span class="number">30.0</span></span></li>
  <li><span class="name">ROCE</span><span class="value"><span class="number">7.18</span> %</span></li>
  <li><span class="name">ROE</span><span class="value"><span class="number">12.4</span> %</span></li>
</ul>
<section id="peers">
  <p class="sub">
    <a href="/market/IN02/">Financial Services</a> &gt;
    <a href="/market/IN02/IN020101002/">Private Sector Bank</a>
  </p>
</section>
<section id="profit-loss">
  <table class="data-table">
    <tr><th></th><th>Mar 2024</th><th>Mar 2025</th><th>TTM</th></tr>
    <tr><td>Revenue +</td><td>8,600</td><td>9,400</td><td>10,200</td></tr>
    <tr><td>Financing Margin %</td><td>1%</td><td>4%</td><td>-10%</td></tr>
    <tr><td>Net Profit +</td><td>1,070</td><td>1,300</td><td>1,420</td></tr>
    <tr><td>EPS in Rs</td><td>4.10</td><td>4.95</td><td>5.40</td></tr>
  </table>
</section>
<section id="balance-sheet">
  <table class="data-table">
    <tr><th></th><th>Mar 2024</th><th>Mar 2025</th></tr>
    <tr><td>Equity Capital</td><td>261</td><td>261</td></tr>
    <tr><td>Reserves</td><td>8,000</td><td>9,200</td></tr>
    <tr><td>Borrowing</td><td>6,100</td><td>5,800</td></tr>
  </table>
</section>
<section id="shareholding">
  <div id="quarterly-shp">
    <table class="data-table">
      <tr><th></th><th>Jun 2025</th><th>Sep 2025</th></tr>
      <tr><td>FIIs +</td><td>14.20%</td><td>15.10%</td></tr>
      <tr><td>DIIs +</td><td>12.00%</td><td>11.50%</td></tr>
      <tr><td>Public +</td><td>73.80%</td><td>73.40%</td></tr>
    </table>
  </div>
</section>
<section id="analysis">
  <div class="cons"><ul><li>Promoters have pledged 12.5% of their holding.</li></ul></div>
</section>
<section id="documents">
  <div class="documents flex-column"><ul class="list-links"></ul></div>
</section>
</body></html>
"""

PEERS_AJAX_FRAGMENT = """
<table>
  <tbody>
    <tr>
      <th>S.No.</th>
      <th>Company</th>
      <th>CMP Rs.</th>
      <th>P/E</th>
      <th>Mar Cap Rs.Cr.</th>
      <th>ROCE %</th>
      <th>NP Qtr Rs.Cr.</th>
    </tr>
    <tr>
      <td>1.</td>
      <td><a href="/company/599999/consolidated/">Microcap Test Breweries</a></td>
      <td>22.10</td>
      <td></td>
      <td>202.00</td>
      <td>-0.50</td>
      <td>-1.05</td>
    </tr>
    <tr>
      <td>2.</td>
      <td><a href="/company/UNITDSPR/">United Spirits</a></td>
      <td>1400.00</td>
      <td>65.2</td>
      <td>101800.00</td>
      <td>26.39</td>
      <td>410.0</td>
    </tr>
    <tr>
      <td>3.</td>
      <td><a href="/company/RADICO/">Radico Khaitan</a></td>
      <td>2100.00</td>
      <td>82.1</td>
      <td>28100.00</td>
      <td>18.75</td>
      <td>95.0</td>
    </tr>
  </tbody>
</table>
"""


class TestOnlineModeGuarantee:
    """Confirms online mode NEVER falls back to static OFFLINE_* or SECTOR_PEER_DEFAULTS."""

    def test_online_failures_return_none_and_empty_not_static_baselines(self) -> None:
        clear_screener_cache()
        with patch("requests.get", side_effect=ConnectionError("Network down")):
            md, bars = extract_market_data(
                symbol="RELIANCE",
                nse_ticker="RELIANCE.NS",
                bse_ticker="RELIANCE.BO",
                bse_scrip_code="500325",
                offline=False,
            )
            assert md.current_price is None
            assert md.previous_close is None
            assert md.change_percent is None
            assert md.ohlcv == []
            assert bars == []

            fund, stmts = extract_financials("TCS", "TCS", offline=False)
            assert fund.market_cap_cr is None
            assert fund.pe_ratio is None
            assert fund.borrowings_cr is None
            assert stmts.revenue_latest_cr is None
            assert stmts.pat_latest_cr is None
            assert stmts.opm_percent is None
            assert stmts.annual_series == []

            val = evaluate_valuation("RELIANCE", "RELIANCE", fund, stmts, offline=False)
            assert val.verdict == "Insufficient Data"
            assert val.peers == []
            assert val.ev_cr is None

            fil = extract_filings("RELIANCE", "RELIANCE", offline=False)
            assert fil.data_status == "unavailable"
            assert fil.shareholding.promoter_percent is None
            assert fil.shareholding.pledged_percent is None
            assert fil.recent_actions == []

            news = extract_news("RELIANCE", "Reliance Industries Ltd", offline=False)
            assert news == []


class TestMarketDataFixesAndBseFallback:
    """Tests Yahoo previousClose fix, numeric .BO skip, BSE fallback, and quoteSummary crumb."""

    def test_previous_close_never_uses_chart_previous_close(self) -> None:
        chart_payload = {
            "chart": {
                "result": [
                    {
                        "meta": {
                            "regularMarketPrice": 362.15,
                            "previousClose": None,
                            "chartPreviousClose": 67.406,
                            "fulldayChange": -3.5,
                            "regularMarketChangePercent": -0.957,
                            "regularMarketDayHigh": 370.0,
                            "regularMarketDayLow": 360.0,
                            "fiftyTwoWeekHigh": 393.0,
                            "fiftyTwoWeekLow": 60.6,
                            "regularMarketVolume": 125000,
                            "currency": "INR",
                        },
                        "timestamp": [1700000000 + i * 86400 for i in range(25)],
                        "indicators": {
                            "quote": [
                                {
                                    "open": [350.0] * 25,
                                    "high": [370.0] * 25,
                                    "low": [345.0] * 25,
                                    "close": [340.0 + i for i in range(22)] + [365.95, 365.65, 362.15],
                                    "volume": [100000] * 25,
                                }
                            ]
                        },
                    }
                ]
            }
        }
        with patch("requests.get", return_value=_mock_response(200, json_data=chart_payload)):
            md, bars = extract_market_data("CUPID", nse_ticker="CUPID.NS", offline=False)
            assert md.current_price == 362.15
            assert md.previous_close == 365.65
            assert md.change_amount == -3.5
            assert md.change_percent == -0.96
            assert len(bars) == 25
            assert len(md.ohlcv) == 25

    def test_previous_close_falls_back_to_second_last_close_when_fullday_missing(self) -> None:
        chart_payload = {
            "chart": {
                "result": [
                    {
                        "meta": {
                            "regularMarketPrice": 102.0,
                            "chartPreviousClose": 20.0,
                        },
                        "timestamp": [1700000000, 1700086400, 1700172800],
                        "indicators": {
                            "quote": [{"close": [98.0, 100.0, 102.0]}]
                        },
                    }
                ]
            }
        }
        with patch("requests.get", return_value=_mock_response(200, json_data=chart_payload)):
            md, _ = extract_market_data("TEST", nse_ticker="TEST.NS", offline=False)
            assert md.previous_close == 100.0
            assert md.change_amount == 2.0
            assert md.change_percent == 2.0

    def test_bse_api_fallback_uses_flag_12m_and_short_ua(self) -> None:
        captured_calls: List[Dict[str, Any]] = []

        def fake_get(url: str, headers: Dict[str, str] | None = None, timeout: int = 10) -> MagicMock:
            captured_calls.append({"url": url, "headers": headers or {}})
            if "query1.finance.yahoo.com" in url:
                return _mock_response(404, json_data={})
            if "getScripHeaderData" in url:
                return _mock_response(
                    200,
                    json_data={
                        "Header": {"LTP": "8.32", "PrevClose": "7.96", "High": "8.49", "Low": "7.45"},
                        "CurrRate": {"LTP": "8.32", "Chg": "+0.36", "PcChg": "+4.52"},
                    },
                )
            if "HighLow" in url:
                return _mock_response(
                    200,
                    json_data={"Fifty2WkHigh_adj": "9.30", "Fifty2WkLow_adj": "6.16"},
                )
            if "StockReachGraph" in url:
                assert "flag=12M" in url
                graph_rows = [
                    {"dttm": "Mon Nov 24 2025 00:00:00", "vale1": "8.00", "vole": "5000"},
                    {"dttm": "Tue Nov 25 2025 00:00:00", "vale1": "7.96", "vole": "9000"},
                    {"dttm": "Wed Nov 26 2025 00:00:00", "vale1": "8.32", "vole": "29093"},
                ]
                return _mock_response(200, json_data={"Data": json.dumps(graph_rows)})
            return _mock_response(404)

        with patch("requests.get", side_effect=fake_get):
            md, bars = extract_market_data(
                symbol="ARUNAHTEL",
                nse_ticker=None,
                bse_ticker="500016.BO",  # invalid numeric .BO must be skipped
                bse_scrip_code="500016",
                offline=False,
            )

        assert md.current_price == 8.32
        assert md.previous_close == 7.96
        assert md.change_amount == 0.36
        assert md.change_percent == 4.52
        assert md.fifty_two_week_high == 9.30
        assert md.fifty_two_week_low == 6.16
        assert md.volume == 29093
        assert len(bars) == 3
        assert not any("500016.BO" in c["url"] for c in captured_calls)
        bse_calls = [c for c in captured_calls if "api.bseindia.com" in c["url"]]
        assert len(bse_calls) == 3
        for call in bse_calls:
            assert "Chrome/" not in call["headers"].get("User-Agent", "")

    def test_quote_summary_crumb_retry_and_empty_analyst_dicts(self) -> None:
        mgr = YahooCrumbManager()
        mgr.crumb = "stale_crumb"

        call_count = 0

        def fake_session_get(url: str, timeout: int = 8) -> MagicMock:
            nonlocal call_count
            call_count += 1
            if "fc.yahoo.com" in url:
                return _mock_response(200)
            if "getcrumb" in url:
                return _mock_response(200, text="fresh_crumb")
            if "stale_crumb" in url:
                return _mock_response(401)
            return _mock_response(
                200,
                json_data={
                    "quoteSummary": {
                        "result": [
                            {
                                "assetProfile": {
                                    "sector": "Consumer Cyclical",
                                    "industry": "Lodging",
                                    "website": "https://arunahotels.example.com",
                                },
                                "financialData": {
                                    "targetMeanPrice": {},
                                    "numberOfAnalystOpinions": {},
                                },
                            }
                        ]
                    }
                },
            )

        with patch("backend.services.research.market_data._crumb_manager", mgr):
            with patch.object(mgr.session, "get", side_effect=fake_session_get):
                meta = extract_yahoo_profile_and_estimates(["ARUNAHTEL.BO"])

        assert meta["sector"] == "Consumer Cyclical"
        assert meta["industry"] == "Lodging"
        assert meta["analyst_target_mean"] is None
        assert meta["analyst_count"] is None
        assert mgr.crumb == "fresh_crumb"


class TestScreenerContextPeersBanksAndPartialData:
    """Tests single-fetch ScreenerContext, stale consolidated rejection, banks, and micro-cap N/A."""

    def test_stale_consolidated_rejected_for_standalone(self) -> None:
        clear_screener_cache()
        stale_cons = """
        <html><body>
        <div id="company-info" data-company-id="220"></div>
        <ul id="top-ratios"><li><span class="name">Market Cap</span><span class="value"><span class="number">19.5</span></span></li></ul>
        <section id="profit-loss"><table class="data-table">
          <tr><th></th><th>Mar 2019</th><th>Mar 2020</th><th>Mar 2021</th><th>TTM</th></tr>
          <tr><td>Sales +</td><td>1.0</td><td>1.0</td><td>1.0</td><td>1.0</td></tr>
        </table></section>
        </body></html>
        """
        fresh_std = """
        <html><body>
        <div id="company-info" data-company-id="220" data-warehouse-id="2041"></div>
        <div id="top"><h1>Apple India Test Ltd</h1></div>
        <ul id="top-ratios"><li><span class="name">Market Cap</span><span class="value"><span class="number">19.5</span></span></li></ul>
        <section id="profit-loss"><table class="data-table">
          <tr><th></th><th>Mar 2024</th><th>Mar 2025</th><th>Mar 2026</th><th>TTM</th></tr>
          <tr><td>Sales +</td><td>2.0</td><td>3.0</td><td>4.0</td><td>4.5</td></tr>
        </table></section>
        </body></html>
        """

        def fake_get(url: str, headers: Any = None, timeout: int = 12) -> MagicMock:
            if url.endswith("/consolidated/"):
                return _mock_response(200, text=stale_cons)
            return _mock_response(200, text=fresh_std)

        with patch("requests.get", side_effect=fake_get):
            ctx = fetch_screener_context("APPLEIND", use_cache=False)

        assert ctx is not None
        assert ctx.canonical_url == "/company/APPLEIND/"
        assert ctx.warehouse_id == "2041"

    def test_single_fetch_and_warehouse_id_peers_header_mapping(self) -> None:
        clear_screener_cache()
        requested_urls: List[str] = []

        def fake_get(url: str, headers: Any = None, timeout: int = 12) -> MagicMock:
            requested_urls.append(url)
            if "/company/599999/consolidated/" in url:
                return _mock_response(200, text=MICROCAP_SCREENER_HTML)
            if "/api/company/142617706/peers/" in url:
                return _mock_response(200, text=PEERS_AJAX_FRAGMENT)
            if "news.google.com" in url:
                return _mock_response(200, text="<rss><channel></channel></rss>")
            return _mock_response(404, json_data={})

        with patch("requests.get", side_effect=fake_get):
            ctx = fetch_screener_context("599999", canonical_url="/company/599999/consolidated/", use_cache=True)
            assert ctx is not None
            fund, stmts = extract_financials("MICROTEST", "599999", screener_ctx=ctx)
            val = evaluate_valuation(
                "MICROTEST",
                "599999",
                fund,
                stmts,
                company_name="Microcap Test Breweries Ltd",
                screener_ctx=ctx,
            )
            fil = extract_filings("MICROTEST", "599999", screener_ctx=ctx)

        html_fetches = [u for u in requested_urls if "/company/599999/consolidated/" in u]
        assert len(html_fetches) == 1
        assert any("/api/company/142617706/peers/" in u for u in requested_urls)
        assert not any("/api/company/746/peers/" in u for u in requested_urls)

        # Subject company excluded; shifted ROCE % column parsed (26.39, 18.75), not NP Qtr!
        assert len(val.peers) == 2
        assert val.peers[0].peer_name == "United Spirits"
        assert val.peers[0].roce_percent == 26.39
        assert val.peers[1].peer_name == "Radico Khaitan"
        assert val.peers[1].roce_percent == 18.75

        # Micro-cap 0.0 vs None preservation
        assert fund.market_cap_cr == 202.0
        assert fund.pe_ratio is None
        assert fund.roce_percent is None
        assert fund.dividend_yield_percent == 0.0
        assert fund.net_worth_cr == -1.70
        assert stmts.revenue_latest_cr == 0.0
        assert stmts.opm_percent is None
        assert stmts.pat_latest_cr == -4.18
        assert stmts.free_cash_flow_cr == -37.92
        assert val.verdict == "Distressed"
        assert fil.shareholding.promoter_percent == 0.0
        assert fil.shareholding.pledged_percent is None
        assert fil.data_status == "live"

        # Markdown & synthesis rendering preserve 0.00% / ₹0 Cr and render N/A for None
        profile = CompanyProfile(
            company_name="Microcap Test Breweries Ltd",
            symbol="MICROTEST",
            bse_scrip_code="599999",
            bse_scrip_id="MICROTEST",
            exchange="BSE",
            sector=ctx.sector or "N/A",
            industry=ctx.industry or "N/A",
            market_cap_category="Micro Cap",
            description=ctx.description or "",
        )
        md_data = MarketData(current_price=22.1)
        syn = synthesize_research(profile, md_data, None, fund, stmts, val, fil, offline=True)
        report = CompanyResearchReport(
            metadata=ReportMetadata(query="599999", resolved_ticker="MICROTEST.BO", bse_scrip_code="599999", bse_scrip_id="MICROTEST", exchange="BSE"),
            profile=profile,
            market_data=md_data,
            technicals=None,
            fundamentals=fund,
            financial_statements=stmts,
            valuation_assessment=val,
            filings_and_actions=fil,
            news_and_catalysts=[],
            executive_synthesis=syn,
        )
        md_text = report.to_markdown()
        assert "0.00%" in md_text
        assert "₹0 Cr" in md_text
        assert "| **Stock P/E Ratio** | N/Ax |" not in md_text
        assert "| **Stock P/E Ratio** | N/A |" in md_text
        assert "| **Promoter Pledged Shares** | N/A |" in md_text
        assert "55.0%" not in md_text

    def test_bank_nbfc_parsing_without_promoters_row(self) -> None:
        clear_screener_cache()
        with patch("requests.get", return_value=_mock_response(200, text=BANK_SCREENER_HTML)):
            ctx = fetch_screener_context("TESTBANK", canonical_url="/company/TESTBANK/consolidated/", use_cache=False)
        assert ctx is not None
        fund, stmts = extract_financials("TESTBANK", "TESTBANK", screener_ctx=ctx)
        fil = extract_filings("TESTBANK", "TESTBANK", screener_ctx=ctx)

        assert stmts.revenue_latest_cr == 10200.0
        assert stmts.opm_percent == -10.0
        assert fund.borrowings_cr == 5800.0
        assert fil.shareholding.promoter_percent is None
        assert fil.shareholding.fii_percent == 15.10
        assert fil.shareholding.dii_percent == 11.50
        assert fil.shareholding.public_percent == 73.40
        assert fil.shareholding.pledged_percent == 12.5
        assert fil.data_status == "partial"

    def test_ssr_peers_table_with_key_insights_superheader(self) -> None:
        clear_screener_cache()
        bank_with_ssr_peers = BANK_SCREENER_HTML.replace(
            '<section id="peers">',
            """<section id="peers">
            <div id="peers-table-placeholder">
              <table><tbody>
                <tr><th colspan="3">KEY INSIGHTS</th><td></td><td></td></tr>
                <tr>
                  <th></th>
                  <th>Company</th>
                  <th>CASA Ratio %</th>
                  <th>CMP Rs. Current Price</th>
                  <th>P/E Price to Earning</th>
                  <th>Mar Cap Rs.Cr. Market Capitalization</th>
                  <th>ROCE % Return on capital employed</th>
                </tr>
                <tr>
                  <td></td>
                  <td><a href="/company/TESTBANK/">Test Private Bank</a></td>
                  <td>32.00</td>
                  <td>25.00</td>
                  <td>6.50</td>
                  <td>7500.00</td>
                  <td>7.18</td>
                </tr>
                <tr>
                  <td></td>
                  <td><a href="/company/FEDERALBNK/">Federal Bank</a></td>
                  <td>32.94</td>
                  <td>195.50</td>
                  <td>11.20</td>
                  <td>48000.00</td>
                  <td>7.45</td>
                </tr>
              </tbody></table>
            </div>""",
        )
        with patch("requests.get", return_value=_mock_response(200, text=bank_with_ssr_peers)):
            ctx = fetch_screener_context("TESTBANK", canonical_url="/company/TESTBANK/", use_cache=False)
        assert ctx is not None
        fund, stmts = extract_financials("TESTBANK", "TESTBANK", screener_ctx=ctx)
        val = evaluate_valuation("TESTBANK", "TESTBANK", fund, stmts, company_name="Test Private Bank Ltd", screener_ctx=ctx)
        assert len(val.peers) == 1
        assert val.peers[0].peer_name == "Federal Bank"
        assert val.peers[0].cmp == 195.50
        assert val.peers[0].pe == 11.20
        assert val.peers[0].market_cap_cr == 48000.00
        assert val.peers[0].roce_percent == 7.45

    def test_all_none_partial_data_resilience(self) -> None:
        profile = CompanyProfile(
            company_name="Empty Microcap Ltd",
            symbol="EMPTY",
            exchange="BSE",
            sector="N/A",
            industry="N/A",
            market_cap_category="N/A",
            description="Minimal test company.",
        )
        md_data = MarketData()
        fund = Fundamentals()
        stmts = FinancialStatements()
        fil = FilingsAndActions(data_status="unavailable")
        val = evaluate_valuation("EMPTY", "EMPTY", fund, stmts, offline=True)
        assert val.verdict == "Insufficient Data"

        syn = synthesize_research(profile, md_data, None, fund, stmts, val, fil, offline=True)
        report = CompanyResearchReport(
            metadata=ReportMetadata(query="EMPTY", resolved_ticker="EMPTY", exchange="BSE"),
            profile=profile,
            market_data=md_data,
            technicals=None,
            fundamentals=fund,
            financial_statements=stmts,
            valuation_assessment=val,
            filings_and_actions=fil,
            news_and_catalysts=[],
            executive_synthesis=syn,
        )
        md_text = report.to_markdown()
        assert "| **Current Market Price (CMP)** | N/A |" in md_text
        assert "| **Market Capitalization** | N/A |" in md_text
        assert "Insufficient Data" in md_text


class TestLiveSmallAndMicroCapSmoke:
    """Live integration tests against arbitrary small-cap and micro-cap NSE/BSE equities."""

    def test_live_smallcap_cupid(self) -> None:
        clear_catalog_cache()
        clear_screener_cache()
        pipeline = CompanyResearchPipeline(config=ResearchConfig(timeout_seconds=15))
        report = pipeline.research("CUPID")

        assert report.profile.symbol == "CUPID"
        assert report.metadata.bse_scrip_code == "530843"
        assert report.metadata.bse_scrip_id is not None
        assert report.market_data.current_price is not None and report.market_data.current_price > 0
        # Regression check: change_percent must be daily change, not +400% 1Y chartPreviousClose bug
        if report.market_data.change_percent is not None:
            assert abs(report.market_data.change_percent) < 25.0
        assert report.fundamentals.market_cap_cr is not None
        assert len(report.valuation_assessment.peers) > 0
        assert report.to_markdown()

    def test_live_bse_microcap_512361(self) -> None:
        clear_screener_cache()
        pipeline = CompanyResearchPipeline(config=ResearchConfig(timeout_seconds=15))
        report = pipeline.research("512361")

        assert report.metadata.bse_scrip_code == "512361"
        assert report.metadata.bse_scrip_id == "CUPIDALBV"
        assert report.profile.bse_ticker == "CUPIDALBV.BO"
        assert report.profile.market_cap_category == "Micro Cap"
        assert report.valuation_assessment.analyst_target_mean is None
        assert report.valuation_assessment.analyst_count is None
        assert len(report.valuation_assessment.peers) > 0
        assert report.to_markdown()

    def test_live_bse_only_microcap_500016(self) -> None:
        clear_screener_cache()
        resolved = resolve_equity("500016", timeout=15)
        assert resolved.bse_scrip_code == "500016"
        assert resolved.bse_scrip_id == "ARUNAHTEL"
        assert resolved.bse_ticker == "ARUNAHTEL.BO"
        assert resolved.nse_ticker is None
        assert resolved.screener_slug == "ARUNASUGAR"
