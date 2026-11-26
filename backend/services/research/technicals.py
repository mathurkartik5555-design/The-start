"""Technical Indicator Calculations for Indian Equities.

Implements SMA 20, 50, 200, 14-period RSI, 52-week boundaries, and momentum state.
Adheres strictly to claude-trading-skills data quality rules:
- Invalid or missing values (None, non-numeric, NaN, <= 0) are strictly treated as missing data,
  NEVER replaced with 0, avoiding corruption of rolling averages and momentum indicators.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional
from backend.services.research.schemas import TechnicalIndicators


def calculate_technicals(
    current_price: Optional[float],
    fifty_two_week_high: Optional[float],
    fifty_two_week_low: Optional[float],
    bars: List[Dict[str, Any]],
) -> TechnicalIndicators:
    """Calculates quantitative technical metrics from validated historical price bars.

    Args:
        current_price: Latest market price (CMP)
        fifty_two_week_high: 52-week highest traded price
        fifty_two_week_low: 52-week lowest traded price
        bars: List of daily bar dicts with 'close' keys

    Returns:
        TechnicalIndicators instance
    """
    # 1. Strict validation per claude-trading-skills
    valid_closes: List[float] = []
    for bar in bars:
        if not isinstance(bar, dict):
            continue
        c = bar.get("close")
        if c is None or not isinstance(c, (int, float)):
            continue
        if math.isnan(c) or math.isinf(c) or c <= 0:
            continue
        valid_closes.append(float(c))

    # Append current price to closes series if positive
    if current_price is not None and current_price > 0 and (not valid_closes or abs(valid_closes[-1] - current_price) > 1e-4):
        valid_closes.append(float(current_price))

    n = len(valid_closes)

    # 2. Rolling Simple Moving Averages (SMA)
    sma_20: Optional[float] = None
    sma_50: Optional[float] = None
    sma_200: Optional[float] = None

    if n >= 20:
        sma_20 = round(sum(valid_closes[-20:]) / 20.0, 2)
    if n >= 50:
        sma_50 = round(sum(valid_closes[-50:]) / 50.0, 2)
    if n >= 200:
        sma_200 = round(sum(valid_closes[-200:]) / 200.0, 2)

    # 3. 14-Period RSI Calculation (Wilder's Smoothing)
    rsi_14: Optional[float] = None
    if n >= 15:
        gains: List[float] = []
        losses: List[float] = []
        for i in range(1, n):
            delta = valid_closes[i] - valid_closes[i - 1]
            if delta > 0:
                gains.append(delta)
                losses.append(0.0)
            else:
                gains.append(0.0)
                losses.append(abs(delta))

        # Initial 14-period simple average
        avg_gain = sum(gains[:14]) / 14.0
        avg_loss = sum(losses[:14]) / 14.0

        # Wilder's smoothing for subsequent periods
        for i in range(14, len(gains)):
            avg_gain = (avg_gain * 13.0 + gains[i]) / 14.0
            avg_loss = (avg_loss * 13.0 + losses[i]) / 14.0

        if avg_gain == 0.0 and avg_loss == 0.0:
            rsi_14 = 50.0
        elif avg_loss == 0.0:
            rsi_14 = 100.0
        else:
            rs = avg_gain / avg_loss
            rsi_14 = round(100.0 - (100.0 / (1.0 + rs)), 2)

    # 4. 52-Week Range Distance Percentages
    dist_high: Optional[float] = None
    dist_low: Optional[float] = None

    if current_price is not None and fifty_two_week_high is not None and fifty_two_week_high > 0:
        dist_high = round(((current_price - fifty_two_week_high) / fifty_two_week_high) * 100.0, 2)

    if current_price is not None and fifty_two_week_low is not None and fifty_two_week_low > 0:
        dist_low = round(((current_price - fifty_two_week_low) / fifty_two_week_low) * 100.0, 2)

    # 5. Momentum Classification
    momentum = "Neutral"
    if current_price is not None:
        if sma_50 is not None and sma_200 is not None:
            if current_price > sma_50 and sma_50 > sma_200:
                momentum = "Strong Bullish"
            elif current_price > sma_50:
                momentum = "Bullish"
            elif current_price < sma_50 and sma_50 < sma_200:
                momentum = "Strong Bearish"
            elif current_price < sma_50:
                momentum = "Bearish"
        elif sma_50 is not None:
            if current_price > sma_50:
                momentum = "Bullish"
            elif current_price < sma_50:
                momentum = "Bearish"

    return TechnicalIndicators(
        sma_20=sma_20,
        sma_50=sma_50,
        sma_200=sma_200,
        rsi_14=rsi_14,
        distance_from_52w_high_percent=dist_high,
        distance_from_52w_low_percent=dist_low,
        momentum_trend=momentum,
    )
