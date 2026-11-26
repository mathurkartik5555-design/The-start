"""Executive Synthesis Engine for Institutional Company Research.

Produces an institutional investment thesis, competitive moat catalog, risk matrix,
and forward outlook using a null-safe deterministic financial rule engine
(with optional Gemini grounding). Never substitutes missing None values with 0 or 15.
"""

from __future__ import annotations

import json
import logging
import os
from typing import List, Optional

from backend.services.research.schemas import (
    CompanyProfile,
    ExecutiveSynthesis,
    FilingsAndActions,
    FinancialStatements,
    Fundamentals,
    MarketData,
    TechnicalIndicators,
    ValuationAssessment,
)

logger = logging.getLogger(__name__)


def _fmt_cr(v: Optional[float]) -> str:
    return f"₹{v:,.0f} Cr" if v is not None else "N/A"


def _fmt_price(v: Optional[float]) -> str:
    return f"₹{v:,.2f}" if v is not None else "N/A"


def _fmt_num(v: Optional[float], spec: str = ".2f", suffix: str = "") -> str:
    return f"{v:{spec}}{suffix}" if v is not None else "N/A"


def synthesize_research(
    profile: CompanyProfile,
    market_data: MarketData,
    technicals: Optional[TechnicalIndicators],
    fundamentals: Fundamentals,
    statements: FinancialStatements,
    valuation: ValuationAssessment,
    filings: FilingsAndActions,
    offline: bool = False,
) -> ExecutiveSynthesis:
    """Synthesizes structured equity data into an institutional executive research thesis."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if api_key and not offline:
        try:
            return _synthesize_with_gemini(
                api_key=api_key,
                profile=profile,
                market_data=market_data,
                fundamentals=fundamentals,
                statements=statements,
                valuation=valuation,
            )
        except Exception as exc:
            logger.info("Gemini grounding fallback to deterministic rubric: %s", exc)

    return _synthesize_deterministic(
        profile=profile,
        market_data=market_data,
        technicals=technicals,
        fundamentals=fundamentals,
        statements=statements,
        valuation=valuation,
        filings=filings,
    )


def _synthesize_deterministic(
    profile: CompanyProfile,
    market_data: MarketData,
    technicals: Optional[TechnicalIndicators],
    fundamentals: Fundamentals,
    statements: FinancialStatements,
    valuation: ValuationAssessment,
    filings: FilingsAndActions,
) -> ExecutiveSynthesis:
    """Null-safe deterministic institutional rule-based synthesis engine."""
    cmp = market_data.current_price
    mcap = fundamentals.market_cap_cr
    pe = fundamentals.pe_ratio
    roce = fundamentals.roce_percent
    roe = fundamentals.roe_percent
    de = fundamentals.debt_to_equity
    rev = statements.revenue_latest_cr
    rev_growth = statements.revenue_growth_yoy_percent
    opm = statements.opm_percent
    pat = statements.pat_latest_cr
    pat_growth = statements.pat_growth_yoy_percent
    fcf = statements.free_cash_flow_cr
    verdict = valuation.verdict

    # 1. Construct Investment Thesis
    cap_desc = (
        f"an established {profile.market_cap_category.lower()} enterprise"
        if profile.market_cap_category != "N/A"
        else "an Indian listed enterprise"
    )
    mcap_clause = (
        f" with a current market capitalization of {_fmt_cr(mcap)}."
        if mcap is not None
        else " (market capitalization unavailable)."
    )
    thesis_parts: List[str] = [
        f"{profile.company_name} ({profile.symbol}) is {cap_desc} "
        f"in the {profile.sector} sector ({profile.industry}){mcap_clause}",
    ]

    # Earnings & Growth commentary
    opm_str = _fmt_num(opm, ".1f", "%")
    rev_str = _fmt_cr(rev)
    pat_str = _fmt_cr(pat)

    if rev_growth is not None and rev_growth > 0:
        pat_growth_clause = (
            f" ({'+' if pat_growth > 0 else ''}{pat_growth:.1f}% YoY)"
            if pat_growth is not None
            else ""
        )
        thesis_parts.append(
            f"The business demonstrates top-line momentum, generating {rev_str} in latest annual revenues "
            f"(+{rev_growth:.1f}% YoY) with an operating profit margin (OPM) of {opm_str} and net earnings of "
            f"{pat_str}{pat_growth_clause}."
        )
    elif rev is not None or pat is not None or opm is not None:
        thesis_parts.append(
            f"The company reported latest annual sales of {rev_str} with an operating margin of {opm_str} "
            f"and net profit of {pat_str}."
        )
    else:
        thesis_parts.append("Latest audited top-line and bottom-line statement figures are currently unavailable.")

    # Balance Sheet & Capital Return commentary
    if roce is not None and roce > 15.0:
        thesis_parts.append(
            f"Capital efficiency is a notable strength, reflected in a Return on Capital Employed (ROCE) of {roce:.1f}% "
            f"and Return on Equity (ROE) of {_fmt_num(roe, '.1f', '%')}, supported by balance sheet management "
            f"(Debt-to-Equity: {_fmt_num(de, '.2f', 'x')})."
        )
    elif de is not None and de > 1.5:
        thesis_parts.append(
            f"The capital structure reflects elevated leverage with Debt-to-Equity at {de:.2f}x (total borrowings: "
            f"{_fmt_cr(fundamentals.borrowings_cr)}), requiring close monitoring of debt service coverage."
        )
    elif de is not None:
        thesis_parts.append(
            f"The balance sheet maintains a gearing ratio of {de:.2f}x D/E "
            f"(borrowings: {_fmt_cr(fundamentals.borrowings_cr)})."
        )
    else:
        thesis_parts.append("Balance sheet leverage metrics are currently unavailable.")

    # Valuation posture
    thesis_parts.append(
        f"At the current price of {_fmt_price(cmp)}, the stock is evaluated as **{verdict}** "
        f"(P/E: {_fmt_num(pe, '.1f', 'x')}, EV/EBITDA: {_fmt_num(valuation.ev_ebitda, '.1f', 'x')}). {valuation.summary}"
    )

    investment_thesis = " ".join(thesis_parts)

    # 2. Key Strengths
    strengths: List[str] = []
    if roce is not None and roce >= 15.0:
        strengths.append(
            f"Robust Capital Allocation: Demonstrated ROCE of {roce:.1f}% indicates superior capital efficiency compared to sectoral peers."
        )
    if opm is not None and opm >= 18.0:
        strengths.append(
            f"Strong Operating Leverage: Operating margins of {opm:.1f}% provide a protective cushion against input cost shocks."
        )
    if de is not None and de <= 0.5:
        strengths.append(
            f"Prudent Balance Sheet: Minimal gearing with Debt/Equity of {de:.2f}x affords financial flexibility for organic expansion."
        )
    if fcf is not None and fcf > 0:
        strengths.append(
            f"Positive Free Cash Flow Generation: Generated {_fmt_cr(fcf)} in positive FCF, supporting ongoing reinvestment and shareholder payouts."
        )
    if filings.shareholding.promoter_percent is not None and filings.shareholding.promoter_percent > 50.0:
        strengths.append(
            f"High Promoter Alignment: Substantial promoter ownership of {filings.shareholding.promoter_percent:.1f}% aligns management incentives with public equity holders."
        )
    if not strengths:
        strengths.append(f"Listed operating presence within {profile.industry} ({profile.sector}).")
        strengths.append("Public market disclosure visibility across Indian equity exchanges.")

    # 3. Key Risks
    risks: List[str] = []
    if de is not None and de > 1.0:
        risks.append(
            f"Leverage & Interest Burden: Debt-to-equity of {de:.2f}x subjects profitability to benchmark rate shifts and working capital tightening."
        )
    if rev_growth is not None and rev_growth < 5.0:
        risks.append(
            f"Growth Deceleration: Moderate top-line expansion ({rev_growth:.1f}% YoY) highlights potential demand saturation in core markets."
        )
    if pe is not None and pe > 35.0:
        risks.append(
            f"Valuation Multiple Risk: Rich valuation multiple ({pe:.1f}x P/E) leaves minimal room for execution slips or earnings misses."
        )
    if pat is not None and pat < 0:
        risks.append(
            f"Profitability Headwinds: Latest net loss of {_fmt_cr(pat)} weighs on internal accruals and balance sheet resilience."
        )
    risks.append(
        "Macroeconomic & Regulatory Shifts: Vulnerable to broader macroeconomic headwinds, tax/regulatory changes, and domestic demand cycles."
    )
    risks.append(
        "Liquidity & Cost Volatility: Exposure to input cost inflation, operating overhead, and market liquidity fluctuations."
    )

    # 4. Strategic Outlook
    trend_desc = technicals.momentum_trend if technicals and technicals.momentum_trend else "Neutral"
    margin_phrase = (
        f"sustaining operating margins near {opm:.1f}%"
        if opm is not None
        else "improving operating margin visibility"
    )
    outlook = (
        f"Over the next 12 to 24 months, {profile.company_name}'s trajectory will depend on execution consistency and demand recovery. "
        f"Technical indicators currently reflect a '{trend_desc}' price trend. Core execution priorities will hinge on "
        f"{margin_phrase}, optimizing working capital turnover, and prudently allocating capital toward high-return opportunities. "
        f"Investors should monitor quarterly earnings disclosures, order-book/volume momentum, and balance sheet liquidity."
    )

    return ExecutiveSynthesis(
        investment_thesis=investment_thesis,
        strengths=strengths[:5],
        key_risks=risks[:5],
        outlook=outlook,
    )


def _synthesize_with_gemini(
    api_key: str,
    profile: CompanyProfile,
    market_data: MarketData,
    fundamentals: Fundamentals,
    statements: FinancialStatements,
    valuation: ValuationAssessment,
) -> ExecutiveSynthesis:
    """Enriches qualitative synthesis using Google Gemini when configured."""
    from google import genai

    client = genai.Client(api_key=api_key)
    prompt = f"""
You are a senior institutional equity research analyst. Write an executive research synthesis for:
Company: {profile.company_name} ({profile.symbol})
Sector: {profile.sector} | Industry: {profile.industry} | Cap: {profile.market_cap_category}
CMP: {_fmt_price(market_data.current_price)} | Market Cap: {_fmt_cr(fundamentals.market_cap_cr)}
P/E: {_fmt_num(fundamentals.pe_ratio, '.2f', 'x')} | P/B: {_fmt_num(fundamentals.pb_ratio, '.2f', 'x')} | ROCE: {_fmt_num(fundamentals.roce_percent, '.2f', '%')} | D/E: {_fmt_num(fundamentals.debt_to_equity, '.2f', 'x')}
Revenue: {_fmt_cr(statements.revenue_latest_cr)} (YoY: {_fmt_num(statements.revenue_growth_yoy_percent, '.1f', '%')})
OPM: {_fmt_num(statements.opm_percent, '.1f', '%')} | PAT: {_fmt_cr(statements.pat_latest_cr)} (YoY: {_fmt_num(statements.pat_growth_yoy_percent, '.1f', '%')})
Valuation Verdict: {valuation.verdict}

Provide strictly grounded commentary (treat 'N/A' fields as unavailable, never invent numbers):
1. An authoritative investment thesis (2-3 paragraphs).
2. Exactly 4 core competitive strengths / moats.
3. Exactly 4 primary downside risks.
4. A 12-month forward outlook.

Format your response strictly as valid JSON with keys:
{{"investment_thesis": "...", "strengths": ["...", "..."], "key_risks": ["...", "..."], "outlook": "..."}}
"""
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
        config={"response_mime_type": "application/json"},
    )
    data = json.loads(response.text)
    return ExecutiveSynthesis(
        investment_thesis=data["investment_thesis"],
        strengths=data["strengths"],
        key_risks=data["key_risks"],
        outlook=data["outlook"],
    )
