"""Adversarial Challenge Test Suite for Milestone 1 Iteration 2.

Empirically tests:
1. Punctuation and abbreviation normalization across target queries:
   - 'VRL Logistics Ltd.'
   - 'Reliance Industries Ltd.'
   - 'Tata Consultancy Services Ltd.'
   - 'VRL Logistics.'
   - 'VRLLOG.'
   and edge cases (multiple trailing dots, commas, whitespace, mixed case).
2. Malicious input rejection:
   - SQL Injection
   - Command / Shell Injection
   - Path Traversal
   - Cross-Site Scripting (XSS)
   - Format String Attacks
   - Null Byte Injection
   - Control characters
3. Degenerate and boundary inputs:
   - Empty / whitespace-only
   - Punctuation-only
   - Invalid numeric BSE scrip codes
   - Giant payload strings (50k characters)
   - Non-existent tickers
4. End-to-end pipeline execution with punctuated queries.
"""

from __future__ import annotations

import subprocess
import sys
import pytest

from backend.services.research.resolver import (
    resolve_equity,
    _clean_query,
    SymbolResolutionError,
    ResolvedEquity,
    KNOWN_EQUITIES,
)
from backend.services.research.pipeline import CompanyResearchPipeline, ResearchConfig
from backend.services.research.schemas import CompanyResearchReport


class TestPunctuationAndAbbreviationResolution:
    """Rigorous empirical validation of punctuation and abbreviation handling."""

    @pytest.mark.parametrize(
        "query,expected_symbol,expected_company_name",
        [
            ("VRL Logistics Ltd.", "VRLLOG", "VRL Logistics Ltd"),
            ("Reliance Industries Ltd.", "RELIANCE", "Reliance Industries Ltd"),
            ("Tata Consultancy Services Ltd.", "TCS", "Tata Consultancy Services Ltd"),
            ("VRL Logistics.", "VRLLOG", "VRL Logistics Ltd"),
            ("VRLLOG.", "VRLLOG", "VRL Logistics Ltd"),
            # Additional canonical variations
            ("TCS.", "TCS", "Tata Consultancy Services Ltd"),
            ("RELIANCE.", "RELIANCE", "Reliance Industries Ltd"),
            ("INFOSYS LTD.", "INFY", "Infosys Ltd"),
            ("ITC LTD.", "ITC", "ITC Limited"),
            ("VRL Logistics Limited.", "VRLLOG", "VRL Logistics Ltd"),
            ("Reliance Industries Limited.", "RELIANCE", "Reliance Industries Ltd"),
            ("Tata Consultancy Services Limited.", "TCS", "Tata Consultancy Services Ltd"),
            # Multiple trailing dots & punctuation
            ("VRL Logistics Ltd...", "VRLLOG", "VRL Logistics Ltd"),
            ("Reliance Industries Ltd....", "RELIANCE", "Reliance Industries Ltd"),
            ("VRLLOG...", "VRLLOG", "VRL Logistics Ltd"),
            ("VRL Logistics Ltd,", "VRLLOG", "VRL Logistics Ltd"),
            ("VRL Logistics Ltd.,", "VRLLOG", "VRL Logistics Ltd"),
            ("VRL Logistics Ltd..,,.", "VRLLOG", "VRL Logistics Ltd"),
            # Whitespace and casing
            ("  vrl logistics ltd.  ", "VRLLOG", "VRL Logistics Ltd"),
            ("\treliance industries ltd.\n", "RELIANCE", "Reliance Industries Ltd"),
            ("   TATA CONSULTANCY SERVICES LTD.   ", "TCS", "Tata Consultancy Services Ltd"),
            ("   vrllog.   ", "VRLLOG", "VRL Logistics Ltd"),
        ],
    )
    def test_offline_resolution_of_punctuated_queries(
        self, query: str, expected_symbol: str, expected_company_name: str
    ) -> None:
        """Verifies that punctuated queries resolve correctly in offline mode."""
        resolved = resolve_equity(query, offline=True)
        assert isinstance(resolved, ResolvedEquity)
        assert resolved.symbol == expected_symbol
        assert resolved.company_name == expected_company_name
        assert resolved.nse_ticker == f"{expected_symbol}.NS"

    @pytest.mark.parametrize(
        "query,expected_symbol",
        [
            ("VRL Logistics Ltd.", "VRLLOG"),
            ("Reliance Industries Ltd.", "RELIANCE"),
            ("Tata Consultancy Services Ltd.", "TCS"),
            ("VRL Logistics.", "VRLLOG"),
            ("VRLLOG.", "VRLLOG"),
        ],
    )
    def test_online_resolution_path_of_punctuated_queries(
        self, query: str, expected_symbol: str
    ) -> None:
        """Verifies that online resolution path also handles punctuated queries."""
        resolved = resolve_equity(query, offline=False)
        assert resolved.symbol == expected_symbol


class TestMaliciousAndAdversarialInputRejection:
    """Stress-testing security and robustness against malicious payloads."""

    @pytest.mark.parametrize(
        "malicious_query",
        [
            # SQL Injection
            "' OR '1'='1",
            "RELIANCE'; DROP TABLE users; --",
            "1; DROP TABLE stocks; --",
            "' UNION SELECT username, password FROM users --",
            "\" OR \"\"=\"",
            # Shell / Command Injection
            "RELIANCE && dir",
            "TCS; whoami",
            "VRLLOG | calc.exe",
            "$(whoami)",
            "`whoami`",
            "RELIANCE > test.txt",
            "RELIANCE & ping 127.0.0.1",
            # Path Traversal
            "../../../../etc/passwd",
            "..\\..\\..\\windows\\system32\\calc.exe",
            "/etc/shadow",
            "C:\\boot.ini",
            # XSS / HTML Injection
            "<script>alert(1)</script>",
            "<img src=x onerror=alert('xss')>",
            "\"><svg onload=alert(1)>",
            "<b>RELIANCE</b>",
            # Format String Attacks
            "%s%s%s%s%x%n",
            "{0.__class__.__bases__}",
            "{__import__('os').system('dir')}",
            # Control Characters & Null Bytes
            "RELIANCE\x00.NS",
            "\x00",
            "\x01\x02\x03\x04",
            "\r\n\r\n",
            # Invalid boundary / degenerate queries
            "",
            "   ",
            "\t\n\r",
            ".",
            "...",
            ".,.",
            ",",
            ",,,",
            "::",
            ":::",
            "-.-",
            ".NS",
            ".BO",
            "NSE:",
            "BSE:",
            # Invalid numeric codes
            "12345",  # 5 digits (BSE scrip codes are strictly 6 digits)
            "1234567",  # 7 digits
            "-500325",
            # Non-existent stock symbols
            "NON_EXISTENT_COMPANY_XYZ_99999",
            "RANDOM_TICKER_123456",
            "ZZZZZZZZZZ",
        ],
    )
    def test_offline_rejects_malicious_and_invalid_inputs(self, malicious_query: str) -> None:
        """Confirms that malicious/invalid inputs are safely rejected in offline mode."""
        with pytest.raises(SymbolResolutionError):
            resolve_equity(malicious_query, offline=True)

    @pytest.mark.parametrize(
        "malicious_query",
        [
            "' OR '1'='1",
            "<script>alert(1)</script>",
            "RELIANCE && dir",
            "../../../../etc/passwd",
            "",
            "   ",
            ".",
            "...",
            "NON_EXISTENT_COMPANY_XYZ_99999",
        ],
    )
    def test_online_rejects_malicious_and_invalid_inputs(self, malicious_query: str) -> None:
        """Confirms that online search APIs also safely reject malicious/invalid queries."""
        with pytest.raises(SymbolResolutionError):
            resolve_equity(malicious_query, timeout=3, offline=False)

    def test_giant_payload_rejection(self) -> None:
        """Confirms that excessively long payloads do not cause ReDoS, memory exhaustion, or hangs."""
        giant_query = "A" * 50000
        with pytest.raises(SymbolResolutionError):
            resolve_equity(giant_query, offline=True)


class TestEndToEndPipelineWithPunctuatedQueries:
    """Verifies that the entire research pipeline functions end-to-end with punctuated inputs."""

    @pytest.mark.parametrize(
        "query,expected_symbol,expected_name",
        [
            ("VRL Logistics Ltd.", "VRLLOG", "VRL Logistics Ltd"),
            ("Reliance Industries Ltd.", "RELIANCE", "Reliance Industries Ltd"),
            ("Tata Consultancy Services Ltd.", "TCS", "Tata Consultancy Services Ltd"),
            ("VRL Logistics.", "VRLLOG", "VRL Logistics Ltd"),
            ("VRLLOG.", "VRLLOG", "VRL Logistics Ltd"),
        ],
    )
    def test_pipeline_research_with_punctuated_queries(
        self, query: str, expected_symbol: str, expected_name: str
    ) -> None:
        """Tests CompanyResearchPipeline.research with punctuated user queries."""
        pipeline = CompanyResearchPipeline(config=ResearchConfig(offline_mode=True))
        report = pipeline.research(query)

        assert isinstance(report, CompanyResearchReport)
        assert report.profile.symbol == expected_symbol
        assert report.profile.company_name == expected_name
        assert report.metadata.resolved_ticker.startswith(expected_symbol)
        assert report.market_data.current_price is not None and report.market_data.current_price > 0
        assert report.financial_statements.opm_percent is not None and report.financial_statements.opm_percent > 0
        assert len(report.financial_statements.annual_series) > 0
        assert report.valuation_assessment.verdict in ["Undervalued", "Fairly Valued", "Premium / Stretched", "Distressed"]
        assert report.technicals.rsi_14 is not None
        assert report.filings_and_actions is not None

        # Verify Markdown and JSON serialization
        md = report.to_markdown()
        assert expected_symbol in md
        assert expected_name in md
        assert "Operating Profit Margin" in md or "OPM" in md

        json_str = report.to_json()
        assert expected_symbol in json_str


class TestCliWithPunctuatedAndAdversarialInputs:
    """Tests command-line interface execution against punctuated and malicious queries."""

    @pytest.mark.parametrize(
        "query",
        [
            "VRL Logistics Ltd.",
            "Reliance Industries Ltd.",
            "Tata Consultancy Services Ltd.",
            "VRL Logistics.",
            "VRLLOG.",
        ],
    )
    def test_cli_succeeds_with_punctuated_queries(self, query: str) -> None:
        """Confirms CLI exit code 0 and valid output for punctuated queries."""
        proc = subprocess.run(
            [
                sys.executable,
                "-m",
                "backend.services.research.cli",
                "--ticker",
                query,
                "--format",
                "json",
                "--offline",
            ],
            capture_output=True,
            text=True,
            timeout=30,
        )
        assert proc.returncode == 0, f"CLI failed for query '{query}': {proc.stderr}"
        assert '"symbol"' in proc.stdout

    @pytest.mark.parametrize(
        "bad_query",
        [
            "NON_EXISTENT_TICKER_9999",
            "'; DROP TABLE companies;--",
            "",
            "   ",
            "...",
        ],
    )
    def test_cli_fails_cleanly_with_invalid_queries(self, bad_query: str) -> None:
        """Confirms CLI returns non-zero exit code and clean error message for bad queries."""
        proc = subprocess.run(
            [
                sys.executable,
                "-m",
                "backend.services.research.cli",
                "--ticker",
                bad_query,
                "--offline",
            ],
            capture_output=True,
            text=True,
            timeout=30,
        )
        assert proc.returncode != 0, f"CLI unexpectedly succeeded for bad query '{bad_query}'"
        assert "Symbol resolution failed" in proc.stderr or "Empty or invalid query" in proc.stderr
