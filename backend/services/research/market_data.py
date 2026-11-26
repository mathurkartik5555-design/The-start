"""Market Data Extractor for Indian Equities.

Extracts real-time quotes, intraday extremes, 52-week boundaries, daily OHLCV bars,
and analyst consensus estimates via Yahoo Finance (v8 chart + v10 quoteSummary with crumb)
with direct BSE India API fallback (getScripHeaderData, HighLow, StockReachGraph flag=12M).
Offline baseline data is strictly gated behind offline=True.
"""

from __future__ import annotations

import json
import logging
import re
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import requests

from backend.services.research.schemas import MarketData

logger = logging.getLogger(__name__)

_YAHOO_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
}

# Short UA required by api.bseindia.com (Chrome/... triggers Akamai 403)
_BSE_API_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Referer": "https://www.bseindia.com/",
    "Origin": "https://www.bseindia.com",
    "Accept": "application/json, text/plain, */*",
}

# Strictly offline-only baseline quotes for --offline deterministic tests
OFFLINE_MARKET_BASELINE: Dict[str, Dict[str, Any]] = {
    "RELIANCE": {
        "current_price": 1351.0,
        "previous_close": 1377.5,
        "day_high": 1390.0,
        "day_low": 1346.9,
        "fifty_two_week_high": 1611.8,
        "fifty_two_week_low": 1152.2,
        "volume": 15388955,
        "return_1m_percent": 4.1,
        "return_1y_percent": 11.2,
    },
    "TCS": {
        "current_price": 2460.0,
        "previous_close": 2475.0,
        "day_high": 2490.0,
        "day_low": 2450.0,
        "fifty_two_week_high": 3580.0,
        "fifty_two_week_low": 2350.0,
        "volume": 2410000,
        "return_1m_percent": -1.8,
        "return_1y_percent": 5.4,
    },
    "VRLLOG": {
        "current_price": 336.55,
        "previous_close": 332.10,
        "day_high": 344.0,
        "day_low": 330.0,
        "fifty_two_week_high": 420.0,
        "fifty_two_week_low": 220.0,
        "volume": 680000,
        "return_1m_percent": 6.8,
        "return_1y_percent": 18.5,
    },
}


class YahooCrumbManager:
    """Thread-safe session cookie and crumb authentication manager for Yahoo Finance."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
                ),
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            }
        )
        self.crumb: Optional[str] = None

    def get_crumb(self, timeout: int = 5, force_refresh: bool = False) -> Optional[str]:
        with self._lock:
            if self.crumb and not force_refresh:
                return self.crumb
        return self.refresh_crumb(timeout=timeout)

    def refresh_crumb(self, timeout: int = 5) -> Optional[str]:
        """Performs the 2-step authentication handshake to acquire a valid crumb."""
        with self._lock:
            try:
                self.session.get("https://fc.yahoo.com", timeout=timeout)
                resp = self.session.get(
                    "https://query1.finance.yahoo.com/v1/test/getcrumb", timeout=timeout
                )
                if resp.status_code == 200 and resp.text.strip():
                    self.crumb = resp.text.strip()
                    return self.crumb
            except Exception as exc:
                logger.debug("Crumb acquisition non-critical exception: %s", exc)
            return None


_crumb_manager = YahooCrumbManager()


def _opt_float(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    if isinstance(val, dict):
        val = val.get("raw")
        if val is None:
            return None
    try:
        cleaned = str(val).replace(",", "").replace("+", "").strip()
        if not cleaned or cleaned in ("-", "--", "NA", "N/A"):
            return None
        num = float(cleaned)
        if num != num:  # NaN check
            return None
        return num
    except (ValueError, TypeError):
        return None


def _opt_int(val: Any) -> Optional[int]:
    f = _opt_float(val)
    if f is None:
        return None
    try:
        return int(f)
    except (ValueError, TypeError, OverflowError):
        return None


def _is_valid_yahoo_ticker(ticker: Optional[str]) -> bool:
    if not ticker:
        return False
    # Numeric .BO tickers like 500016.BO always 404 on Yahoo Finance
    if re.fullmatch(r"\d+\.BO", ticker.strip().upper()):
        return False
    return True


def extract_yahoo_profile_and_estimates(
    tickers: List[Optional[str]],
    timeout: int = 8,
) -> Dict[str, Any]:
    """Fetches assetProfile and financialData analyst estimates from Yahoo quoteSummary.

    Returns dict with keys: sector, industry, website, analyst_target_mean, analyst_count.
    Missing values are strictly None.
    """
    out: Dict[str, Any] = {
        "sector": None,
        "industry": None,
        "website": None,
        "analyst_target_mean": None,
        "analyst_count": None,
    }
    valid_tickers = [t for t in tickers if _is_valid_yahoo_ticker(t)]
    if not valid_tickers:
        return out

    crumb = _crumb_manager.get_crumb(timeout=min(timeout, 5))
    if not crumb:
        return out

    for ticker in valid_tickers:
        for attempt in range(2):
            try:
                url = (
                    f"https://query1.finance.yahoo.com/v10/finance/quoteSummary/{ticker}"
                    f"?modules=assetProfile,financialData,defaultKeyStatistics,earningsTrend"
                    f"&crumb={requests.utils.quote(crumb)}"
                )
                resp = _crumb_manager.session.get(url, timeout=timeout)
                if resp.status_code in (401, 403) and attempt == 0:
                    crumb = _crumb_manager.refresh_crumb(timeout=min(timeout, 5)) or ""
                    if not crumb:
                        break
                    continue
                if resp.status_code != 200:
                    break

                payload = resp.json()
                results = payload.get("quoteSummary", {}).get("result", [])
                if not results:
                    break
                res = results[0] or {}
                asset_profile = res.get("assetProfile") or {}
                fin_data = res.get("financialData") or {}

                out["sector"] = asset_profile.get("sector") or out["sector"]
                out["industry"] = asset_profile.get("industry") or out["industry"]
                out["website"] = asset_profile.get("website") or out["website"]

                target_mean = _opt_float(fin_data.get("targetMeanPrice"))
                analyst_cnt = _opt_int(fin_data.get("numberOfAnalystOpinions"))
                if target_mean is not None:
                    out["analyst_target_mean"] = round(target_mean, 2)
                if analyst_cnt is not None and analyst_cnt > 0:
                    out["analyst_count"] = analyst_cnt
                return out
            except Exception as exc:
                logger.debug("Yahoo quoteSummary failed for %s: %s", ticker, exc)
                break

    return out


def _fetch_bse_market_data(
    bse_scrip_code: str,
    timeout: int = 10,
) -> Optional[Tuple[MarketData, List[Dict[str, Any]]]]:
    """Direct BSE API fallback using getScripHeaderData, HighLow, and StockReachGraph (flag=12M)."""
    code = bse_scrip_code.strip()
    if not code or not code.isdigit():
        return None

    cmp: Optional[float] = None
    prev_close: Optional[float] = None
    day_high: Optional[float] = None
    day_low: Optional[float] = None
    change_amt: Optional[float] = None
    change_pct: Optional[float] = None

    try:
        hdr_url = (
            "https://api.bseindia.com/BseIndiaAPI/api/getScripHeaderData/w"
            f"?Debtflag=&scripcode={code}&seriesid="
        )
        hdr_resp = requests.get(hdr_url, headers=_BSE_API_HEADERS, timeout=timeout)
        if hdr_resp.status_code == 200:
            hdr_json = hdr_resp.json() or {}
            header = hdr_json.get("Header") or {}
            curr_rate = hdr_json.get("CurrRate") or {}
            cmp = _opt_float(header.get("LTP")) or _opt_float(curr_rate.get("LTP"))
            prev_close = _opt_float(header.get("PrevClose"))
            day_high = _opt_float(header.get("High"))
            day_low = _opt_float(header.get("Low"))
            change_amt = _opt_float(curr_rate.get("Chg"))
            change_pct = _opt_float(curr_rate.get("PcChg"))
    except Exception as exc:
        logger.debug("BSE getScripHeaderData failed for %s: %s", code, exc)

    high_52w: Optional[float] = None
    low_52w: Optional[float] = None
    try:
        hl_url = f"https://api.bseindia.com/BseIndiaAPI/api/HighLow/w?Type=EQ&flag=C&scripcode={code}"
        hl_resp = requests.get(hl_url, headers=_BSE_API_HEADERS, timeout=timeout)
        if hl_resp.status_code == 200:
            hl_json = hl_resp.json() or {}
            high_52w = _opt_float(hl_json.get("Fifty2WkHigh_adj"))
            low_52w = _opt_float(hl_json.get("Fifty2WkLow_adj"))
            if high_52w is None and hl_json.get("Fifty2WkHigh_unadj"):
                m_hi = re.match(r"([\d,.]+)", str(hl_json["Fifty2WkHigh_unadj"]))
                if m_hi:
                    high_52w = _opt_float(m_hi.group(1))
            if low_52w is None and hl_json.get("Fifty2WkLow_unadj"):
                m_lo = re.match(r"([\d,.]+)", str(hl_json["Fifty2WkLow_unadj"]))
                if m_lo:
                    low_52w = _opt_float(m_lo.group(1))
    except Exception as exc:
        logger.debug("BSE HighLow failed for %s: %s", code, exc)

    bars: List[Dict[str, Any]] = []
    valid_closes: List[float] = []
    try:
        graph_url = (
            "https://api.bseindia.com/BseIndiaAPI/api/StockReachGraph/w"
            f"?scripcode={code}&flag=12M&fromdate=&todate=&seriesid="
        )
        g_resp = requests.get(graph_url, headers=_BSE_API_HEADERS, timeout=timeout)
        if g_resp.status_code == 200:
            g_json = g_resp.json() or {}
            raw_data = g_json.get("Data")
            items = json.loads(raw_data) if isinstance(raw_data, str) else (raw_data or [])
            if isinstance(items, list):
                for item in items:
                    if not isinstance(item, dict):
                        continue
                    c = _opt_float(item.get("vale1"))
                    if c is None or c <= 0:
                        continue
                    v = _opt_int(item.get("vole")) or 0
                    dttm = str(item.get("dttm") or "").strip()
                    ts = 0
                    if dttm:
                        try:
                            dt = datetime.strptime(dttm, "%a %b %d %Y %H:%M:%S").replace(
                                tzinfo=timezone.utc
                            )
                            ts = int(dt.timestamp())
                        except ValueError:
                            ts = 0
                    bars.append(
                        {
                            "timestamp": ts,
                            "open": float(c),
                            "high": float(c),
                            "low": float(c),
                            "close": float(c),
                            "volume": v,
                        }
                    )
                    valid_closes.append(float(c))
            if cmp is None:
                cmp = _opt_float(g_json.get("CurrVal")) or (valid_closes[-1] if valid_closes else None)
            if prev_close is None:
                prev_close = _opt_float(g_json.get("PrevClose"))
    except Exception as exc:
        logger.debug("BSE StockReachGraph failed for %s: %s", code, exc)

    if cmp is None:
        return None

    if prev_close is None and len(valid_closes) >= 2:
        prev_close = valid_closes[-2]
    if change_amt is None and prev_close is not None:
        change_amt = round(cmp - prev_close, 2)
    if change_pct is None and change_amt is not None and prev_close and prev_close > 0:
        change_pct = round((change_amt / prev_close) * 100.0, 2)

    return_1m: Optional[float] = None
    return_1y: Optional[float] = None
    if len(valid_closes) >= 22 and valid_closes[-22] > 0:
        return_1m = round(((cmp - valid_closes[-22]) / valid_closes[-22]) * 100.0, 2)
    if len(valid_closes) >= 2 and valid_closes[0] > 0:
        return_1y = round(((cmp - valid_closes[0]) / valid_closes[0]) * 100.0, 2)

    vol = bars[-1]["volume"] if bars else None
    market_data = MarketData(
        current_price=cmp,
        previous_close=prev_close,
        change_amount=change_amt,
        change_percent=change_pct,
        day_high=day_high,
        day_low=day_low,
        fifty_two_week_high=high_52w,
        fifty_two_week_low=low_52w,
        volume=vol,
        return_1m_percent=return_1m,
        return_1y_percent=return_1y,
        currency="INR",
        ohlcv=bars,
    )
    return market_data, bars


def extract_market_data(
    symbol: str,
    nse_ticker: Optional[str] = None,
    bse_ticker: Optional[str] = None,
    bse_scrip_code: Optional[str] = None,
    timeout: int = 10,
    offline: bool = False,
) -> Tuple[MarketData, List[Dict[str, Any]]]:
    """Extracts market quote and historical OHLCV candles for a resolved Indian equity.

    Args:
        symbol: Bare uppercase symbol (e.g. RELIANCE, CUPID, ARUNAHTEL)
        nse_ticker: Optional Yahoo Finance NSE ticker (e.g. RELIANCE.NS)
        bse_ticker: Optional Yahoo Finance BSE ticker (e.g. ARUNAHTEL.BO)
        bse_scrip_code: Optional 6-digit BSE scrip code for direct BSE API fallback
        timeout: Network timeout in seconds
        offline: If True, uses offline baseline fixture data

    Returns:
        Tuple of (MarketData, List[Dict[str, Any]] daily_bars).
        In online mode when all live sources fail, returns (MarketData(), []).
    """
    if offline:
        return _build_offline_market_data(symbol)

    tickers_to_try = [t for t in (nse_ticker, bse_ticker) if _is_valid_yahoo_ticker(t)]

    for ticker in tickers_to_try:
        try:
            url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval=1d&range=1y"
            resp = requests.get(url, headers=_YAHOO_HEADERS, timeout=timeout)
            if resp.status_code != 200:
                continue

            payload = resp.json()
            chart = payload.get("chart", {})
            results = chart.get("result", [])
            if not results:
                continue

            result = results[0]
            meta = result.get("meta", {})
            indicators = result.get("indicators", {})
            quote = (indicators.get("quote") or [{}])[0]
            timestamps = result.get("timestamp", [])

            # Parse historical OHLCV bars first
            bars: List[Dict[str, Any]] = []
            closes = quote.get("close", [])
            opens = quote.get("open", [])
            highs = quote.get("high", [])
            lows = quote.get("low", [])
            volumes = quote.get("volume", [])

            valid_closes: List[float] = []

            for i, ts in enumerate(timestamps):
                c = closes[i] if i < len(closes) else None
                o = opens[i] if i < len(opens) else None
                h = highs[i] if i < len(highs) else None
                l = lows[i] if i < len(lows) else None
                v = volumes[i] if i < len(volumes) else None

                if c is not None and c > 0:
                    bars.append(
                        {
                            "timestamp": int(ts),
                            "open": float(o) if o is not None else float(c),
                            "high": float(h) if h is not None else float(c),
                            "low": float(l) if l is not None else float(c),
                            "close": float(c),
                            "volume": int(v) if v is not None else 0,
                        }
                    )
                    valid_closes.append(float(c))

            cmp = _opt_float(meta.get("regularMarketPrice"))
            if cmp is None and valid_closes:
                cmp = valid_closes[-1]
            if cmp is None or cmp <= 0:
                continue

            # CRITICAL: NEVER fall back to chartPreviousClose on range=1y!
            prev_close = _opt_float(meta.get("previousClose"))
            if prev_close is None:
                prev_close = _opt_float(meta.get("regularMarketPreviousClose"))

            fullday_chg = _opt_float(meta.get("fulldayChange"))
            if prev_close is None and fullday_chg is not None:
                prev_close = round(cmp - fullday_chg, 2)

            if prev_close is None and len(valid_closes) >= 2:
                if abs(valid_closes[-1] - cmp) <= max(0.05, cmp * 0.002):
                    prev_close = round(valid_closes[-2], 2)
                else:
                    prev_close = round(valid_closes[-1], 2)
            elif prev_close is None and len(valid_closes) == 1:
                prev_close = round(valid_closes[0], 2)

            if fullday_chg is not None:
                change_amt: Optional[float] = round(fullday_chg, 2)
            elif prev_close is not None:
                change_amt = round(cmp - prev_close, 2)
            else:
                change_amt = None

            raw_chg_pct = _opt_float(meta.get("regularMarketChangePercent"))
            if raw_chg_pct is None:
                raw_chg_pct = _opt_float(meta.get("fulldayChangePercent"))

            if raw_chg_pct is not None:
                change_pct: Optional[float] = round(raw_chg_pct, 2)
            elif change_amt is not None and prev_close is not None and prev_close > 0:
                change_pct = round((change_amt / prev_close) * 100.0, 2)
            else:
                change_pct = None

            day_high = _opt_float(meta.get("regularMarketDayHigh"))
            if day_high is None and bars:
                day_high = bars[-1]["high"]

            day_low = _opt_float(meta.get("regularMarketDayLow"))
            if day_low is None and bars:
                day_low = bars[-1]["low"]

            high_52w = _opt_float(meta.get("fiftyTwoWeekHigh"))
            if high_52w is None and bars:
                high_52w = max(b["high"] for b in bars)

            low_52w = _opt_float(meta.get("fiftyTwoWeekLow"))
            if low_52w is None and bars:
                low_52w = min(b["low"] for b in bars)

            volume = _opt_int(meta.get("regularMarketVolume"))
            if volume is None and bars:
                volume = bars[-1]["volume"]

            return_1m: Optional[float] = None
            return_1y: Optional[float] = None

            if len(valid_closes) >= 22 and valid_closes[-22] > 0:
                return_1m = round(((cmp - valid_closes[-22]) / valid_closes[-22]) * 100.0, 2)

            if len(valid_closes) >= 2 and valid_closes[0] > 0:
                return_1y = round(((cmp - valid_closes[0]) / valid_closes[0]) * 100.0, 2)

            market_data = MarketData(
                current_price=round(cmp, 2),
                previous_close=round(prev_close, 2) if prev_close is not None else None,
                change_amount=change_amt,
                change_percent=change_pct,
                day_high=round(day_high, 2) if day_high is not None else None,
                day_low=round(day_low, 2) if day_low is not None else None,
                fifty_two_week_high=round(high_52w, 2) if high_52w is not None else None,
                fifty_two_week_low=round(low_52w, 2) if low_52w is not None else None,
                volume=volume,
                return_1m_percent=return_1m,
                return_1y_percent=return_1y,
                currency=str(meta.get("currency") or "INR"),
                ohlcv=bars,
            )
            return market_data, bars

        except Exception as exc:
            logger.warning("Error fetching chart for %s from Yahoo Finance: %s", ticker, exc)

    # Fallback to direct BSE APIs when Yahoo fails and bse_scrip_code is available
    if bse_scrip_code:
        bse_result = _fetch_bse_market_data(bse_scrip_code, timeout=timeout)
        if bse_result is not None:
            return bse_result

    # Online mode: return empty MarketData (all fields None) instead of static baselines
    logger.info("No live market data available for %s; returning unavailable MarketData", symbol)
    return MarketData(), []


def _build_offline_market_data(symbol: str) -> Tuple[MarketData, List[Dict[str, Any]]]:
    """Constructs deterministic baseline market data strictly for offline test execution."""
    base = OFFLINE_MARKET_BASELINE.get(
        symbol.upper(),
        {
            "current_price": 500.0,
            "previous_close": 495.0,
            "day_high": 505.0,
            "day_low": 490.0,
            "fifty_two_week_high": 600.0,
            "fifty_two_week_low": 400.0,
            "volume": 1000000,
            "return_1m_percent": 2.5,
            "return_1y_percent": 12.0,
        },
    )

    cmp = base["current_price"]
    prev = base["previous_close"]
    change_amt = round(cmp - prev, 2)
    change_pct = round((change_amt / prev) * 100, 2)

    now_ts = int(time.time())
    bars: List[Dict[str, Any]] = []
    price = cmp * 0.9
    for i in range(250):
        drift = (i / 250.0) * (cmp - price)
        p = round(price + drift + ((i % 5) - 2) * 1.5, 2)
        bars.append(
            {
                "timestamp": now_ts - (250 - i) * 86400,
                "open": p - 1.0,
                "high": p + 2.0,
                "low": p - 2.0,
                "close": p,
                "volume": 500000 + (i * 1000),
            }
        )

    market_data = MarketData(
        current_price=cmp,
        previous_close=prev,
        change_amount=change_amt,
        change_percent=change_pct,
        day_high=base["day_high"],
        day_low=base["day_low"],
        fifty_two_week_high=base["fifty_two_week_high"],
        fifty_two_week_low=base["fifty_two_week_low"],
        volume=base["volume"],
        return_1m_percent=base["return_1m_percent"],
        return_1y_percent=base["return_1y_percent"],
        currency="INR",
        ohlcv=bars,
    )
    return market_data, bars
