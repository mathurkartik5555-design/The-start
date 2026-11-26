"""Institutional Executive Research Report Markdown Renderer.

Formats a CompanyResearchReport instance into a comprehensive Markdown document.
Strictly distinguishes 0.0 (rendered as 0.00 / 0.00% / ₹0 Cr) from None (rendered as N/A).
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

if TYPE_CHECKING:
    from backend.services.research.schemas import CompanyResearchReport


def _fmt_price(v: Optional[float]) -> str:
    return f"₹{v:,.2f}" if v is not None else "N/A"


def _fmt_cr(v: Optional[float]) -> str:
    return f"₹{v:,.0f} Cr" if v is not None else "N/A"


def _fmt_num(v: Optional[float], spec: str = ".2f", suffix: str = "") -> str:
    return f"{v:{spec}}{suffix}" if v is not None else "N/A"


def _fmt_range(low: Optional[float], high: Optional[float]) -> str:
    if low is None and high is None:
        return "N/A"
    return f"{_fmt_price(low)} - {_fmt_price(high)}"


def render_markdown_report(report: CompanyResearchReport) -> str:
    """Renders a CompanyResearchReport into an institutional Markdown document."""
    meta = report.metadata
    profile = report.profile
    md = report.market_data
    tech = report.technicals
    fund = report.fundamentals
    stmt = report.financial_statements
    val = report.valuation_assessment
    fil = report.filings_and_actions
    syn = report.executive_synthesis

    lines: list[str] = []

    # Title & Header
    bse_code_str = f" / BSE: `{meta.bse_scrip_code}`" if meta.bse_scrip_code else ""
    isin_str = f" | **ISIN**: `{profile.isin}`" if profile.isin else ""
    lines.append(f"# Equity Research Report: {profile.company_name} (`{profile.symbol}`)")
    lines.append(
        f"**Exchange**: {meta.exchange} (`{meta.resolved_ticker}`{bse_code_str}){isin_str} | "
        f"**Generated**: {meta.generated_at[:19]} UTC | **Coverage**: Institutional Fundamental Analysis"
    )
    lines.append("")
    lines.append("---")
    lines.append("")

    # Section 1: Executive Summary & Snapshot Table
    lines.append("## 1. Executive Summary & Investment Thesis")
    lines.append("")
    lines.append("| Key Metric | Value | Valuation & Return Metric | Value |")
    lines.append("|---|---|---|---|")
    lines.append(
        f"| **Current Market Price (CMP)** | {_fmt_price(md.current_price)} | "
        f"**Market Capitalization** | {_fmt_cr(fund.market_cap_cr)} |"
    )
    lines.append(
        f"| **Day Range** | {_fmt_range(md.day_low, md.day_high)} | "
        f"**Stock P/E Ratio** | {_fmt_num(fund.pe_ratio, '.2f', 'x')} |"
    )
    lines.append(
        f"| **52-Week Range** | {_fmt_range(md.fifty_two_week_low, md.fifty_two_week_high)} | "
        f"**Price-to-Book (P/B)** | {_fmt_num(fund.pb_ratio, '.2f', 'x')} |"
    )
    lines.append(
        f"| **Sector / Industry** | {profile.sector} / {profile.industry} | "
        f"**ROCE / ROE** | {_fmt_num(fund.roce_percent, '.2f', '%')} / {_fmt_num(fund.roe_percent, '.2f', '%')} |"
    )
    lines.append(
        f"| **Dividend Yield** | {_fmt_num(fund.dividend_yield_percent, '.2f', '%')} | "
        f"**Debt-to-Equity (D/E)** | {_fmt_num(fund.debt_to_equity, '.2f', 'x')} |"
    )
    ret_1m = f"{md.return_1m_percent:+.1f}%" if md.return_1m_percent is not None else "N/A"
    lines.append(
        f"| **1-Month Return** | {ret_1m} | "
        f"**Valuation Verdict** | **{val.verdict}** |"
    )
    lines.append("")
    lines.append(f"**Business Description**: {profile.description}")
    lines.append("")
    lines.append(f"**Investment Thesis**:\n{syn.investment_thesis}")
    lines.append("")

    # Section 2: Financial Performance & Multi-Year Statements
    lines.append("## 2. Financial Performance & Statement Breakdown")
    lines.append("")
    rev_growth_str = (
        f" ({stmt.revenue_growth_yoy_percent:+.1f}% YoY)"
        if stmt.revenue_growth_yoy_percent is not None
        else ""
    )
    pat_growth_str = (
        f" ({stmt.pat_growth_yoy_percent:+.1f}% YoY)"
        if stmt.pat_growth_yoy_percent is not None
        else ""
    )
    lines.append(f"- **Latest Revenue**: {_fmt_cr(stmt.revenue_latest_cr)}{rev_growth_str}")
    lines.append(f"- **Operating Profit Margin (OPM)**: {_fmt_num(stmt.opm_percent, '.1f', '%')}")
    lines.append(f"- **Latest Net Profit (PAT)**: {_fmt_cr(stmt.pat_latest_cr)}{pat_growth_str}")
    lines.append("")

    if stmt.annual_series:
        lines.append("### Multi-Year Audited Annual Trend")
        lines.append("")
        lines.append("| Fiscal Period | Sales (₹ Cr) | OPM % | Net Profit (₹ Cr) | EPS (₹) |")
        lines.append("|---|---|---|---|---|")
        for item in stmt.annual_series:
            sales = f"₹{item.sales_cr:,.0f}" if item.sales_cr is not None else "N/A"
            opm = f"{item.opm_percent:.1f}%" if item.opm_percent is not None else "N/A"
            pat = f"₹{item.net_profit_cr:,.0f}" if item.net_profit_cr is not None else "N/A"
            eps = f"{item.eps:.2f}" if item.eps is not None else "N/A"
            lines.append(f"| **{item.year}** | {sales} | {opm} | {pat} | {eps} |")
        lines.append("")

    # Section 3: Balance Sheet Strength, Leverage & Cash Flows
    lines.append("## 3. Balance Sheet Strength & Cash Flows")
    lines.append("")
    lines.append(f"- **Total Borrowings / Debt**: {_fmt_cr(fund.borrowings_cr)}")
    lines.append(f"- **Total Net Worth**: {_fmt_cr(fund.net_worth_cr)}")
    lines.append(f"- **Debt-to-Equity Ratio**: {_fmt_num(fund.debt_to_equity, '.2f', 'x')}")
    if stmt.cfo_latest_cr is not None:
        lines.append(f"- **Cash Flow from Operations (CFO)**: {_fmt_cr(stmt.cfo_latest_cr)}")
    if stmt.capex_latest_cr is not None:
        lines.append(f"- **Capital Expenditures (Capex)**: {_fmt_cr(stmt.capex_latest_cr)}")
    if stmt.free_cash_flow_cr is not None:
        lines.append(f"- **Free Cash Flow (FCF)**: {_fmt_cr(stmt.free_cash_flow_cr)}")
    lines.append("")

    # Section 4: Quantitative Momentum & Technical Indicators
    if tech:
        lines.append("## 4. Quantitative Momentum & Technical Indicators")
        lines.append("")
        lines.append(f"- **Momentum Regime**: **{tech.momentum_trend or 'Neutral'}**")
        lines.append(f"- **20-Day SMA**: {_fmt_price(tech.sma_20)}")
        lines.append(f"- **50-Day SMA**: {_fmt_price(tech.sma_50)}")
        lines.append(f"- **200-Day SMA**: {_fmt_price(tech.sma_200)}")
        lines.append(f"- **14-Period RSI**: {_fmt_num(tech.rsi_14, '.1f')}")
        if tech.distance_from_52w_high_percent is not None:
            lines.append(f"- **Distance from 52-Week High**: {tech.distance_from_52w_high_percent:+.1f}%")
        if tech.distance_from_52w_low_percent is not None:
            lines.append(f"- **Distance from 52-Week Low**: {tech.distance_from_52w_low_percent:+.1f}%")
        lines.append("")

    # Section 5: Valuation Assessment & Peer Benchmarking
    lines.append("## 5. Valuation Assessment & Peer Benchmarking")
    lines.append("")
    lines.append(f"**Valuation Verdict**: **{val.verdict}**")
    lines.append(f"**Valuation Commentary**: {val.summary}")
    if val.ev_cr is not None:
        lines.append(f"- **Enterprise Value (EV)**: {_fmt_cr(val.ev_cr)}")
    if val.ev_ebitda is not None:
        lines.append(f"- **EV/EBITDA Multiple**: {val.ev_ebitda:.1f}x")
    if val.analyst_target_mean is not None:
        cnt = f" ({val.analyst_count} analysts)" if val.analyst_count is not None else ""
        lines.append(f"- **Analyst Consensus Target**: {_fmt_price(val.analyst_target_mean)}{cnt}")
    else:
        lines.append("- **Analyst Consensus Target**: N/A")
    lines.append("")

    if val.peers:
        lines.append("### Sector Peer Benchmarking")
        lines.append("")
        lines.append("| Peer Company | Current Price | P/E Ratio | Market Cap (₹ Cr) | ROCE % |")
        lines.append("|---|---|---|---|---|")
        for p in val.peers:
            cmp_str = f"₹{p.cmp:,.2f}" if p.cmp is not None else "N/A"
            pe_str = f"{p.pe:.1f}x" if p.pe is not None else "N/A"
            mcap_str = f"₹{p.market_cap_cr:,.0f}" if p.market_cap_cr is not None else "N/A"
            roce_str = f"{p.roce_percent:.1f}%" if p.roce_percent is not None else "N/A"
            lines.append(f"| **{p.peer_name}** | {cmp_str} | {pe_str} | {mcap_str} | {roce_str} |")
        lines.append("")

    # Section 6: Shareholding Pattern & Corporate Actions
    lines.append("## 6. Shareholding Pattern & Corporate Actions")
    lines.append("")
    sh = fil.shareholding
    lines.append("| Shareholder Category | Holding % |")
    lines.append("|---|---|")
    lines.append(f"| **Promoter & Promoter Group** | {_fmt_num(sh.promoter_percent, '.2f', '%')} |")
    lines.append(f"| **Foreign Institutional Investors (FII)** | {_fmt_num(sh.fii_percent, '.2f', '%')} |")
    lines.append(f"| **Domestic Institutional Investors (DII)** | {_fmt_num(sh.dii_percent, '.2f', '%')} |")
    lines.append(f"| **Public / Retail** | {_fmt_num(sh.public_percent, '.2f', '%')} |")
    lines.append(f"| **Promoter Pledged Shares** | {_fmt_num(sh.pledged_percent, '.2f', '%')} |")
    lines.append("")

    if fil.recent_actions:
        lines.append("### Recent Corporate Filings & Actions")
        lines.append("")
        for a in fil.recent_actions:
            date_part = f" *({a.date})*" if a.date else ""
            lines.append(f"- **[{a.action_type}]**{date_part}: {a.description}")
        lines.append("")

    # Section 7: Live News Catalysts & Market Pulse
    if report.news_and_catalysts:
        lines.append("## 7. Live News Catalysts & Market Pulse")
        lines.append("")
        lines.append("| Sentiment | Date | Headline | Source |")
        lines.append("|---|---|---|---|")
        for n in report.news_and_catalysts:
            badge = (
                "🟢 Bullish"
                if n.sentiment_tag == "Bullish"
                else ("🔴 Bearish" if n.sentiment_tag == "Bearish" else "⚪ Neutral")
            )
            lines.append(f"| {badge} | {n.published_at} | [{n.title}]({n.url}) | {n.source} |")
        lines.append("")

    # Section 8: Key Strengths, Risks & Forward Outlook
    lines.append("## 8. Key Strengths, Downside Risks & Forward Outlook")
    lines.append("")
    lines.append("### Core Investment Strengths")
    for s in syn.strengths:
        lines.append(f"- {s}")
    lines.append("")
    lines.append("### Primary Downside Risks")
    for r in syn.key_risks:
        lines.append(f"- {r}")
    lines.append("")
    lines.append(f"### Forward Strategic Outlook (12-24 Months)\n{syn.outlook}")
    lines.append("")
    lines.append("---")
    lines.append(
        "*Disclaimer: This automated research report is prepared for institutional evaluation "
        "and does not constitute registered investment advice.*"
    )

    return "\n".join(lines)
