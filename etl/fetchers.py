"""
Stdlib-only HTTP & CSV fetchers for Hong Kong official open data APIs:
  - C&SD Open Data JSON API (censtatd.gov.hk)
  - HKMA Open API (api.hkma.gov.hk)
  - RVD Open CSVs (rvd.gov.hk/datagovhk)
  - Tourism Commission / HKTB Hotel Occupancy CSV (tourism.gov.hk/datagovhk)
  - Immigration Department Daily Passenger Traffic CSV (immd.gov.hk/opendata)
  - BIS SDMX CSV API (stats.bis.org)
  - Yahoo Finance Chart API (HKEX .HK tickers & Hang Seng benchmarks)
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import os
import ssl
import urllib.parse
import urllib.request
from typing import Any

try:
    import certifi  # type: ignore
    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except Exception:
    SSL_CTX = ssl.create_default_context()

TIMEOUT = int(os.environ.get("HK_ETL_TIMEOUT", "35"))
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept": "application/json,text/csv,*/*",
}


def safe_float(val: Any) -> float | None:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        if val != val:  # NaN check
            return None
        return float(val)
    s = str(val).strip().replace(",", "")
    if not s or s in {"-", "--", "N.A.", "N/A", "n.a.", "@", "*", "...", "null", "None"}:
        return None
    try:
        v = float(s)
        return None if v != v else v
    except ValueError:
        return None


def http_get_text(url: str, timeout: int = TIMEOUT) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=timeout) as resp:
        return resp.read().decode("utf-8-sig", errors="replace")


def http_get_json(url: str, timeout: int = TIMEOUT) -> Any:
    return json.loads(http_get_text(url, timeout=timeout))


def csd_period_to_canonical(period: str, freq: str) -> str | None:
    p = str(period).strip()
    if freq in ("M", "M3M") and len(p) == 6 and p.isdigit():
        return f"{p[:4]}-{p[4:6]}"
    if freq == "Q" and len(p) == 6 and p.isdigit():
        q_map = {"03": "Q1", "06": "Q2", "09": "Q3", "12": "Q4"}
        q = q_map.get(p[4:6])
        return f"{p[:4]}-{q}" if q else None
    if freq == "Y" and len(p) == 4 and p.isdigit():
        return p
    return None


def fetch_csd_table(table_id: str) -> list[dict[str, Any]]:
    url = f"https://www.censtatd.gov.hk/api/get.php?id={urllib.parse.quote(table_id)}&lang=en&full_series=1"
    payload = http_get_json(url, timeout=max(TIMEOUT, 45))
    return payload.get("dataSet", [])


def extract_csd_series(
    rows: list[dict[str, Any]],
    freq: str,
    sv: str,
    sv_desc: str | None = None,
    filters: dict[str, str] | None = None,
    scale: float = 1.0,
    min_year: int = 2015,
) -> list[tuple[str, float]]:
    out: dict[str, float] = {}
    for row in rows:
        if row.get("freq") != freq:
            continue
        if row.get("sv") != sv:
            continue
        if sv_desc is not None and row.get("svDesc") != sv_desc:
            continue
        if filters:
            matched = True
            for k, v in filters.items():
                if str(row.get(k, "")) != str(v):
                    matched = False
                    break
            if not matched:
                continue
        canon = csd_period_to_canonical(str(row.get("period", "")), freq)
        if not canon or int(canon[:4]) < min_year:
            continue
        val = safe_float(row.get("figure"))
        if val is None:
            continue
        out[canon] = round(val * scale, 4)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_hkma_records(endpoint_path: str, pagesize: int = 220) -> list[dict[str, Any]]:
    sep = "&" if "?" in endpoint_path else "?"
    url = (
        f"https://api.hkma.gov.hk/public/market-data-and-statistics/"
        f"monthly-statistical-bulletin/{endpoint_path}{sep}offset=0&pagesize={pagesize}"
    )
    payload = http_get_json(url)
    return payload.get("result", {}).get("records", [])


def fetch_hkma_monetary_base_monthly(min_year: int = 2015) -> dict[str, list[tuple[str, float]]]:
    """
    Fetch full-history HKD Monetary Base & Aggregate Balance (2002-Latest) from
    HKMA Daily Monetary Statistics API, aggregated to month-end values in HK$B.
    Matches HKMA Monthly Statistical Bulletin Table 1.1 exactly while extending history to 2015+.
    """
    url = (
        "https://api.hkma.gov.hk/public/market-data-and-statistics/"
        "daily-monetary-statistics/daily-figures-monetary-base?offset=0&pagesize=3800"
    )
    payload = http_get_json(url, timeout=30)
    records = payload.get("result", {}).get("records", [])
    # Sort ascending by end_of_date so the last trading day of each month overwrites earlier days
    records_sorted = sorted(
        (r for r in records if r.get("end_of_date")),
        key=lambda r: str(r.get("end_of_date")),
    )
    mb_map: dict[str, float] = {}
    ab_map: dict[str, float] = {}
    for rec in records_sorted:
        d_str = str(rec.get("end_of_date") or "").strip()
        if len(d_str) < 7 or not d_str[:4].isdigit() or int(d_str[:4]) < min_year:
            continue
        ym = d_str[:7]
        mb = safe_float(rec.get("mb_bf_disc_win_total"))
        ab = safe_float(rec.get("aggr_balance_bf_disc_win"))
        if mb is not None:
            mb_map[ym] = round(mb * 0.001, 4)
        if ab is not None:
            ab_map[ym] = round(ab * 0.001, 4)
    return {
        "monetary_base": sorted(mb_map.items(), key=lambda x: x[0]),
        "aggr_balance": sorted(ab_map.items(), key=lambda x: x[0]),
    }


def extract_hkma_series(
    records: list[dict[str, Any]],
    date_field: str,
    value_field: str,
    as_quarter: bool = False,
    scale: float = 1.0,
    min_year: int = 2015,
) -> list[tuple[str, float]]:
    out: dict[str, float] = {}
    q_map = {"03": "Q1", "06": "Q2", "09": "Q3", "12": "Q4"}
    for rec in records:
        raw_date = str(rec.get(date_field) or "").strip()
        if not raw_date or raw_date.endswith("-00"):
            continue
        if as_quarter and "-Q" not in raw_date and len(raw_date) >= 7:
            yr, mo = raw_date[:4], raw_date[5:7]
            if mo not in q_map:
                continue
            canon = f"{yr}-{q_map[mo]}"
        else:
            canon = raw_date[:7]
        if len(canon) < 4 or not canon[:4].isdigit() or int(canon[:4]) < min_year:
            continue
        val = safe_float(rec.get(value_field))
        if val is None:
            continue
        out[canon] = round(val * scale, 4)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_rvd_csv(url: str, column_name: str, min_year: int = 2015) -> list[tuple[str, float]]:
    text = http_get_text(url)
    lines = [ln for ln in text.splitlines() if ln.strip()]
    header_idx = 0
    for idx, ln in enumerate(lines[:5]):
        if ln.startswith("Month,") or ",All Classes" in ln or ",Grade A" in ln or ",Prices" in ln:
            header_idx = idx
            break
    reader = csv.DictReader(lines[header_idx:])
    out: dict[str, float] = {}
    for row in reader:
        raw_m = (row.get("Month") or "").strip()
        if len(raw_m) == 7 and raw_m[2] == "-":
            mm, yyyy = raw_m[:2], raw_m[3:7]
            if yyyy.isdigit() and mm.isdigit() and int(yyyy) >= min_year:
                val = safe_float(row.get(column_name))
                if val is not None:
                    out[f"{yyyy}-{mm}"] = round(val, 2)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_hotel_occupancy_csv(min_year: int = 2015) -> list[tuple[str, float]]:
    url = "https://www.tourism.gov.hk/datagovhk/hotelroomoccupancy/hotel_room_occupancy_rate_monthly_en.csv"
    text = http_get_text(url)
    reader = csv.reader(io.StringIO(text))
    header = next(reader, None)
    if not header:
        return []
    out: dict[str, float] = {}
    for row in reader:
        if len(row) < 2:
            continue
        ym = row[0].strip()
        if len(ym) == 6 and ym.isdigit() and int(ym[:4]) >= min_year:
            val = safe_float(row[1])
            if val is not None:
                out[f"{ym[:4]}-{ym[4:6]}"] = round(val, 1)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_immd_weekend_cross_border(
    mainland_cps: set[str],
    min_year: int = 2020,
) -> dict[str, Any]:
    """
    Download Immigration Department Daily Passenger Traffic CSV once and aggregate:
      1) Weekend (Sat-Sun) Cross-Border Flows (Thousands/day) for F&B tab:
         northbound, southbound, net_flow, weekday_nb
      2) Monthly Inbound Visitor Arrivals (Mainland + Other Visitors) by Port & Mode (Thousands)
         for Tourism & Hospitality tab:
         tourism_ports: list of monthly dicts
    """
    url = "https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/statistics_on_daily_passenger_traffic.csv"
    text = http_get_text(url, timeout=max(TIMEOUT, 60))
    reader = csv.DictReader(io.StringIO(text))

    daily_nb: dict[dt.date, float] = {}
    daily_sb: dict[dt.date, float] = {}

    # Monthly inbound visitor arrivals by control-point group (raw persons -> Thousands)
    seaport_cps = {"Macau Ferry Terminal", "China Ferry Terminal", "Kai Tak Cruise Terminal", "Harbour Control", "Tuen Mun Ferry Terminal"}
    sz_hzmb_cps = {"Shenzhen Bay", "Hong Kong-Zhuhai-Macao Bridge"}
    port_monthly: dict[str, dict[str, float]] = {}

    for row in reader:
        cp = (row.get("Control Point") or "").strip()
        date_str = (row.get("Date") or "").strip()
        try:
            d = dt.datetime.strptime(date_str, "%d-%m-%Y").date()
        except ValueError:
            continue
        if d.year < min_year:
            continue
        direction = (row.get("Arrival / Departure") or "").strip()

        if cp in mainland_cps:
            if direction == "Departure":
                hk_res = safe_float(row.get("Hong Kong Residents")) or 0.0
                daily_nb[d] = daily_nb.get(d, 0.0) + hk_res
            elif direction == "Arrival":
                ml_vis = safe_float(row.get("Mainland Visitors")) or 0.0
                daily_sb[d] = daily_sb.get(d, 0.0) + ml_vis

        if direction == "Arrival":
            vis = (safe_float(row.get("Mainland Visitors")) or 0.0) + (safe_float(row.get("Other Visitors")) or 0.0)
            ym = d.strftime("%Y-%m")
            bucket = port_monthly.setdefault(ym, {
                "airport": 0.0,
                "loWu": 0.0,
                "lokMaChauSpur": 0.0,
                "westKowloonHsr": 0.0,
                "shenzhenBayHzmb": 0.0,
                "seaportsCruise": 0.0,
                "otherLand": 0.0,
            })
            if cp == "Airport":
                bucket["airport"] += vis
            elif cp == "Lo Wu":
                bucket["loWu"] += vis
            elif cp == "Lok Ma Chau Spur Line":
                bucket["lokMaChauSpur"] += vis
            elif cp == "Express Rail Link West Kowloon":
                bucket["westKowloonHsr"] += vis
            elif cp in sz_hzmb_cps:
                bucket["shenzhenBayHzmb"] += vis
            elif cp in seaport_cps:
                bucket["seaportsCruise"] += vis
            else:
                bucket["otherLand"] += vis

    # Group into YYYY-MM weekend averages (Sat=5, Sun=6)
    all_dates = sorted(set(daily_nb.keys()) | set(daily_sb.keys()))
    wknd_nb_m: dict[str, list[float]] = {}
    wknd_sb_m: dict[str, list[float]] = {}
    wkdy_nb_m: dict[str, list[float]] = {}

    for d in all_dates:
        ym = d.strftime("%Y-%m")
        nb = daily_nb.get(d, 0.0)
        sb = daily_sb.get(d, 0.0)
        if d.weekday() in (5, 6):
            wknd_nb_m.setdefault(ym, []).append(nb)
            wknd_sb_m.setdefault(ym, []).append(sb)
        else:
            wkdy_nb_m.setdefault(ym, []).append(nb)

    northbound: list[tuple[str, float]] = []
    southbound: list[tuple[str, float]] = []
    net_flow: list[tuple[str, float]] = []
    weekday_nb: list[tuple[str, float]] = []

    for ym in sorted(wknd_nb_m.keys()):
        nb_vals = wknd_nb_m.get(ym, [])
        sb_vals = wknd_sb_m.get(ym, [])
        if not nb_vals:
            continue
        nb_avg_k = round(sum(nb_vals) / len(nb_vals) / 1000.0, 2)
        sb_avg_k = round(sum(sb_vals) / len(sb_vals) / 1000.0, 2) if sb_vals else 0.0
        net_k = round(sb_avg_k - nb_avg_k, 2)
        northbound.append((ym, nb_avg_k))
        southbound.append((ym, sb_avg_k))
        net_flow.append((ym, net_k))
        wd_vals = wkdy_nb_m.get(ym, [])
        if wd_vals:
            weekday_nb.append((ym, round(sum(wd_vals) / len(wd_vals) / 1000.0, 2)))

    tourism_ports_rows: list[dict[str, Any]] = []
    for ym in sorted(port_monthly.keys()):
        b = port_monthly[ym]
        air = round(b["airport"] / 1000.0, 2)
        lw = round(b["loWu"] / 1000.0, 2)
        lmc = round(b["lokMaChauSpur"] / 1000.0, 2)
        hsr = round(b["westKowloonHsr"] / 1000.0, 2)
        szh = round(b["shenzhenBayHzmb"] / 1000.0, 2)
        sea = round(b["seaportsCruise"] / 1000.0, 2)
        oth = round(b["otherLand"] / 1000.0, 2)
        land = round(lw + lmc + hsr + szh + oth, 2)
        tot = round(air + land + sea, 2)
        tourism_ports_rows.append({
            "date": ym,
            "airport": air,
            "loWu": lw,
            "lokMaChauSpur": lmc,
            "westKowloonHsr": hsr,
            "shenzhenBayHzmb": szh,
            "seaportsCruise": sea,
            "otherLand": oth,
            "airMode": air,
            "landMode": land,
            "seaMode": sea,
            "total": tot,
        })

    return {
        "northbound": northbound,
        "southbound": southbound,
        "net_flow": net_flow,
        "weekday_nb": weekday_nb,
        "tourism_ports": tourism_ports_rows,
    }


def fetch_bis_sdmx_series(dataflow: str, key: str, min_year: int = 2015) -> list[tuple[str, float]]:
    url = f"https://stats.bis.org/api/v1/data/{dataflow}/{key}?format=csv"
    text = http_get_text(url)
    reader = csv.DictReader(io.StringIO(text))
    out: dict[str, float] = {}
    for row in reader:
        tp = (row.get("TIME_PERIOD") or "").strip()
        if not tp or len(tp) < 4 or not tp[:4].isdigit() or int(tp[:4]) < min_year:
            continue
        val = safe_float(row.get("OBS_VALUE"))
        if val is not None:
            out[tp] = round(val, 2)
    return sorted(out.items(), key=lambda x: x[0])


def _symbol_to_tencent_hk(symbol: str) -> str | None:
    if symbol == "^HSI":
        return "hkHSI"
    if symbol == "^HSTECH":
        return "hkHSTECH"
    if symbol.endswith(".HK"):
        code = symbol[:-3].zfill(5)
        return f"hk{code}"
    return None


def fetch_yahoo_monthly(symbol: str, range_str: str = "12y") -> list[tuple[str, float]]:
    """
    Fetch HKEX monthly close prices (2015-Latest).
    Uses Tencent Finance HKEX public kline endpoint as fast, rate-limit-free primary
    with Yahoo Finance Chart API as automatic fallback.
    """
    tc_sym = _symbol_to_tencent_hk(symbol)
    if tc_sym:
        try:
            end_str = dt.date.today().strftime("%Y-%m-%d")
            url = (
                f"https://web.ifzq.gtimg.cn/appstock/app/fqkline/get"
                f"?param={tc_sym},month,2015-01-01,{end_str},240,qfq"
            )
            payload = http_get_json(url, timeout=20)
            inner = (payload.get("data") or {}).get(tc_sym) or {}
            rows = inner.get("qfqmonth") or inner.get("month") or []
            out: dict[str, float] = {}
            for row in rows:
                if len(row) < 3:
                    continue
                d_str = str(row[0]).strip()
                px = safe_float(row[2])  # [date, open, close, high, low, vol]
                if len(d_str) >= 7 and px is not None and px > 0 and int(d_str[:4]) >= 2015:
                    out[d_str[:7]] = round(px, 3)
            if out:
                return sorted(out.items(), key=lambda x: x[0])
        except Exception:
            pass

    # Fallback: Yahoo Finance Chart API
    encoded = urllib.parse.quote(symbol, safe="")
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{encoded}?range={range_str}&interval=1mo"
    payload = http_get_json(url, timeout=20)
    results = payload.get("chart", {}).get("result") or []
    if not results:
        return []
    r0 = results[0]
    timestamps = r0.get("timestamp") or []
    quote = (r0.get("indicators", {}).get("quote") or [{}])[0]
    adj = (r0.get("indicators", {}).get("adjclose") or [{}])[0].get("adjclose")
    closes = adj if adj else quote.get("close") or []

    out_yf: dict[str, float] = {}
    for ts, px in zip(timestamps, closes):
        v = safe_float(px)
        if v is None or v <= 0:
            continue
        d = dt.datetime.fromtimestamp(int(ts), tz=dt.timezone.utc)
        ym = d.strftime("%Y-%m")
        if d.year >= 2015:
            out_yf[ym] = round(v, 3)
    return sorted(out_yf.items(), key=lambda x: x[0])


def fetch_hkex_batch_quotes(symbols: list[str]) -> dict[str, tuple[float, str]]:
    """Fetch latest HKEX spot close for up to 50 tickers in a single batch HTTP request."""
    code_map: dict[str, str] = {}
    for sym in symbols:
        tc = _symbol_to_tencent_hk(sym)
        if tc and tc.startswith("hk") and tc[2:].isdigit():
            code_map[tc] = sym
    if not code_map:
        return {}
    url = "https://qt.gtimg.cn/q=" + ",".join(sorted(code_map.keys()))
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=15) as resp:
        raw = resp.read().decode("gbk", errors="replace")
    today_ym = dt.date.today().strftime("%Y-%m")
    out: dict[str, tuple[float, str]] = {}
    for line in raw.splitlines():
        if '="' not in line:
            continue
        key_part, body = line.split('="', 1)
        tc = key_part.replace("v_", "").strip()
        sym = code_map.get(tc)
        if not sym:
            continue
        parts = body.split("~")
        if len(parts) > 4:
            px = safe_float(parts[3])
            if px and px > 0:
                out[sym] = (round(px, 2), today_ym)
    return out


def build_equal_weight_index(
    ticker_series: dict[str, list[tuple[str, float]]],
    base_year: str = "2019",
) -> list[tuple[str, float]]:
    """
    Chain-linked equal-weighted monthly return index rebased to base_year average = 100.
    Handles post-2019 IPOs (e.g., FWD 1828.HK listed Jul 2025) seamlessly without
    distorting historical levels or fabricating pre-IPO prices.
    """
    maps = {sym: dict(pts) for sym, pts in ticker_series.items() if pts}
    all_dates = sorted({d for m in maps.values() for d in m.keys()})
    if len(all_dates) < 2:
        return []

    raw_idx: dict[str, float] = {all_dates[0]: 100.0}
    for i in range(1, len(all_dates)):
        prev_d, curr_d = all_dates[i - 1], all_dates[i]
        rets = []
        for m in maps.values():
            if prev_d in m and curr_d in m and m[prev_d] > 0:
                rets.append((m[curr_d] / m[prev_d]) - 1.0)
        avg_ret = sum(rets) / len(rets) if rets else 0.0
        raw_idx[curr_d] = raw_idx[prev_d] * (1.0 + avg_ret)

    base_vals = [v for d, v in raw_idx.items() if d.startswith(base_year)]
    if not base_vals:
        base_vals = [raw_idx[all_dates[0]]]
    base_avg = sum(base_vals) / len(base_vals)
    if base_avg <= 0:
        return []

    return [(d, round((v / base_avg) * 100.0, 2)) for d, v in sorted(raw_idx.items())]


def fetch_tencent_index_monthly(tc_sym: str, min_year: int = 2015) -> list[tuple[str, float]]:
    """Fetch monthly close for global/China indices (e.g., us.INX, us.NDX, sh000300, sh000001)."""
    end_str = dt.date.today().strftime("%Y-%m-%d")
    url = f"https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={tc_sym},month,{min_year}-01-01,{end_str},200,qfq"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=20) as resp:
        payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    inner = (payload.get("data") or {}).get(tc_sym) or {}
    rows = inner.get("qfqmonth") or inner.get("month") or []
    out: dict[str, float] = {}
    prev_px: float | None = None
    for row in rows:
        if len(row) < 3:
            continue
        d_str = str(row[0]).strip()
        px = safe_float(row[2])
        if len(d_str) >= 7 and px is not None and px > 0 and int(d_str[:4]) >= min_year:
            # Guard against corrupt placeholder ticks (e.g., >80% single-month plunge to near-zero)
            if prev_px is not None and (px < prev_px * 0.2 or px > prev_px * 5.0):
                continue
            out[d_str[:7]] = round(px, 2)
            prev_px = px
    return sorted(out.items(), key=lambda x: x[0])


def fetch_dbnomics_monthly(
    provider: str,
    dataset: str,
    series_code: str,
    min_year: int = 2015,
) -> list[tuple[str, float]]:
    url = f"https://api.db.nomics.world/v22/series/{provider}/{dataset}/{series_code}?observations=1"
    payload = http_get_json(url, timeout=25)
    docs = payload.get("series", {}).get("docs") or []
    if not docs:
        return []
    periods = docs[0].get("period") or []
    values = docs[0].get("value") or []
    out: dict[str, float] = {}
    for p, v in zip(periods, values):
        ps = str(p).strip()
        fv = safe_float(v)
        if len(ps) >= 7 and ps[:4].isdigit() and int(ps[:4]) >= min_year and fv is not None:
            out[ps[:7]] = round(fv, 2)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_sina_futures_monthly(symbol: str = "CL", min_year: int = 2015) -> list[tuple[str, float]]:
    """Fetch global futures daily kline from Sina Finance (e.g., WTI Crude 'CL') aggregated to month-end close."""
    url = f"https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var/GlobalFuturesService.getGlobalFuturesDailyKLine?symbol={urllib.parse.quote(symbol)}"
    txt = http_get_text(url, timeout=25)
    start = txt.find("[")
    end = txt.rfind("]")
    if start < 0 or end < 0:
        return []
    rows = json.loads(txt[start : end + 1])
    out: dict[str, float] = {}
    for r in rows:
        d_str = str(r.get("date") or "").strip()
        px = safe_float(r.get("close"))
        if len(d_str) >= 7 and d_str[:4].isdigit() and int(d_str[:4]) >= min_year and px is not None and px > 0:
            out[d_str[:7]] = round(px, 2)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_binance_monthly(symbol: str, min_year: int = 2015) -> list[tuple[str, float]]:
    """Fetch monthly close prices from Binance public klines (e.g., BTCUSDT, PAXGUSDT)."""
    url = f"https://api.binance.com/api/v3/klines?symbol={urllib.parse.quote(symbol)}&interval=1M&limit=200"
    rows = http_get_json(url, timeout=20)
    out: dict[str, float] = {}
    for r in rows:
        if len(r) < 5:
            continue
        ts_ms = int(r[0])
        d = dt.datetime.fromtimestamp(ts_ms / 1000.0, tz=dt.timezone.utc)
        px = safe_float(r[4])
        if d.year >= min_year and px is not None and px > 0:
            out[d.strftime("%Y-%m")] = round(px, 2)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_kraken_btc_monthly(min_year: int = 2015) -> list[tuple[str, float]]:
    """Fetch early Bitcoin monthly closes (2015-2017) from Kraken public OHLC to complement Binance."""
    url = "https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=21600"
    payload = http_get_json(url, timeout=20)
    rows = (payload.get("result") or {}).get("XXBTZUSD") or []
    out: dict[str, float] = {}
    for r in rows:
        if len(r) < 5:
            continue
        d = dt.datetime.fromtimestamp(int(r[0]), tz=dt.timezone.utc)
        px = safe_float(r[4])
        if d.year >= min_year and px is not None and px > 0:
            out[d.strftime("%Y-%m")] = round(px, 2)
    return sorted(out.items(), key=lambda x: x[0])


def fetch_us_treasury_yields(min_year: int = 2015) -> dict[str, list[tuple[str, float]]]:
    """Fetch official US Treasury Par Yield Curve daily CSVs (10 Yr & 2 Yr) aggregated to month-end."""
    from concurrent.futures import ThreadPoolExecutor

    curr_yr = dt.date.today().year
    years = list(range(min_year, curr_yr + 1))

    def fetch_yr(yr: int) -> list[tuple[dt.date, float | None, float | None]]:
        url = (
            f"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
            f"daily-treasury-rates.csv/{yr}/all?type=daily_treasury_yield_curve"
            f"&field_tdr_date_value={yr}&page&_format=csv"
        )
        try:
            text = http_get_text(url, timeout=20)
        except Exception:
            return []
        reader = csv.DictReader(io.StringIO(text))
        pts = []
        for row in reader:
            raw_d = (row.get("Date") or "").strip()
            try:
                d = dt.datetime.strptime(raw_d, "%m/%d/%Y").date()
            except ValueError:
                continue
            y10 = safe_float(row.get("10 Yr"))
            y2 = safe_float(row.get("2 Yr"))
            pts.append((d, y10, y2))
        return pts

    all_pts: list[tuple[dt.date, float | None, float | None]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        for res in pool.map(fetch_yr, years):
            all_pts.extend(res)

    all_pts.sort(key=lambda x: x[0])
    m10: dict[str, float] = {}
    m2: dict[str, float] = {}
    for d, y10, y2 in all_pts:
        ym = d.strftime("%Y-%m")
        if y10 is not None:
            m10[ym] = round(y10, 2)
        if y2 is not None:
            m2[ym] = round(y2, 2)
    return {
        "us10y": sorted(m10.items(), key=lambda x: x[0]),
        "us2y": sorted(m2.items(), key=lambda x: x[0]),
    }


def read_local_drop_csv(filepath: str) -> list[tuple[str, float]]:
    if not os.path.exists(filepath):
        return []
    out: dict[str, float] = {}
    with open(filepath, "r", encoding="utf-8-sig") as fp:
        reader = csv.DictReader(fp)
        for row in reader:
            d = (row.get("date") or "").strip()
            v = safe_float(row.get("value"))
            if d and not d.startswith("#") and v is not None:
                out[d] = round(v, 4)
    return sorted(out.items(), key=lambda x: x[0])
