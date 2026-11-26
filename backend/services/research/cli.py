"""Command-Line Interface for the Financialist Company Research Pipeline.

Usage:
    python -m backend.services.research.cli --ticker RELIANCE --format both
    python -m backend.services.research.cli --ticker TCS --format markdown
    python -m backend.services.research.cli --ticker "VRL Logistics" --output-dir ./reports
    python -m backend.services.research.cli --ticker 539118 --offline
"""

from __future__ import annotations

import argparse
import io
import logging
import os
import sys
from pathlib import Path

# Proactively configure stdout/stderr to utf-8 on Windows to handle currency symbols safely
if sys.stdout.encoding != "utf-8":
    try:
        sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
    except Exception:
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

if sys.stderr.encoding != "utf-8":
    try:
        sys.stderr.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
    except Exception:
        sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

from backend.services.research.pipeline import CompanyResearchPipeline, ResearchConfig
from backend.services.research.resolver import SymbolResolutionError


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Production Company Research Pipeline for Indian Equities (NSE/BSE)"
    )
    parser.add_argument(
        "--ticker",
        "-t",
        required=True,
        help="Equity ticker, company name, or BSE 6-digit scrip code (e.g. RELIANCE, TCS, VRLLOG, 500325, 539118)",
    )
    parser.add_argument(
        "--format",
        "-f",
        choices=["json", "markdown", "both"],
        default="both",
        help="Output serialization format (default: both)",
    )
    parser.add_argument(
        "--output-dir",
        "-o",
        type=str,
        default=None,
        help="Directory path to save research report artifacts",
    )
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Enforce deterministic offline execution using audited local baselines",
    )
    parser.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Enable verbose debug logging",
    )

    args = parser.parse_args()

    # Configure logging
    log_level = logging.DEBUG if args.verbose else logging.INFO
    logging.basicConfig(
        level=log_level,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )

    pipeline = CompanyResearchPipeline(
        config=ResearchConfig(
            timeout_seconds=12,
            offline_mode=args.offline,
            max_news_items=5,
        )
    )

    try:
        report = pipeline.research(args.ticker, offline=args.offline)

        json_output = report.to_json(indent=2)
        markdown_output = report.to_markdown()

        # If output directory specified, save to disk
        if args.output_dir:
            out_path = Path(args.output_dir)
            out_path.mkdir(parents=True, exist_ok=True)
            sym = report.profile.symbol

            if args.format in ("json", "both"):
                json_file = out_path / f"{sym}_research_report.json"
                json_file.write_text(json_output, encoding="utf-8")
                print(f"[SUCCESS] JSON report saved: {json_file}")

            if args.format in ("markdown", "both"):
                md_file = out_path / f"{sym}_research_report.md"
                md_file.write_text(markdown_output, encoding="utf-8")
                print(f"[SUCCESS] Markdown report saved: {md_file}")

        # Print to stdout based on requested format
        if args.format == "json":
            print(json_output)
        elif args.format == "markdown":
            print(markdown_output)
        elif args.format == "both":
            # For 'both', print markdown report to stdout with header
            print(markdown_output)
            if not args.output_dir:
                print("\n<!-- Structured JSON Metadata Block -->")
                print(f"<!-- Symbol: {report.profile.symbol} | CMP: {report.market_data.current_price} | PE: {report.fundamentals.pe_ratio} -->")

        return 0

    except SymbolResolutionError as s_err:
        print(f"[ERROR] Symbol resolution failed: {s_err}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"[FATAL] Research pipeline execution error: {exc}", file=sys.stderr)
        if args.verbose:
            import traceback
            traceback.print_exc()
        return 2


if __name__ == "__main__":
    sys.exit(main())
