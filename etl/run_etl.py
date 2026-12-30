"""
Hong Kong Economy Pulse — Main Hybrid Cloud/Local ETL Pipeline.
Usage:
  python3 etl/run_etl.py --mode local
  python3 etl/run_etl.py --mode cloud
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from etl.config import (
    COUNTRY_NAME,
    CURRENCY_CODE,
    EQUITY_BASKETS,
    INDUSTRIES,
    LOCAL_CONNECTORS,
    MAINLAND_CONTROL_POINTS,
    MIN_YEAR,
)
from etl.fetchers import (
    build_equal_weight_index,
    extract_csd_series,
    extract_hkma_series,
    fetch_binance_monthly,
    fetch_bis_sdmx_series,
    fetch_csd_table,
    fetch_dbnomics_monthly,
    fetch_hkex_batch_quotes,
    fetch_hkma_monetary_base_monthly,
    fetch_hkma_records,
    fetch_hotel_occupancy_csv,
    fetch_immd_weekend_cross_border,
    fetch_kraken_btc_monthly,
    fetch_rvd_csv,
    fetch_sina_futures_monthly,
    fetch_tencent_index_monthly,
    fetch_us_treasury_yields,
    fetch_yahoo_monthly,
    read_local_drop_csv,
    safe_float,
)

DASHBOARD_PATH = ROOT / "public" / "data" / "dashboard.json"
STATUS_PATH = ROOT / "public" / "data" / "etl_status.json"
LOCAL_DROP_DIR = ROOT / "data" / "local_drop"


def load_dotenv() -> None:
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def period_to_approx_date(period: str) -> dt.date | None:
    try:
        if len(period) == 7 and period[4] == "-" and period[5:].isdigit():
            return dt.date(int(period[:4]), int(period[5:7]), 28)
        if len(period) == 7 and "-Q" in period:
            yr = int(period[:4])
            q = int(period[6])
            return dt.date(yr, q * 3, 28)
        if len(period) == 4 and period.isdigit():
            return dt.date(int(period), 12, 31)
    except Exception:
        return None
    return None


def compute_freshness(
    latest_date: str | None,
    frequency: str,
    is_structural: bool = False,
) -> str:
    if not latest_date:
        return "missing"
    if is_structural:
        return "structural"
    d = period_to_approx_date(latest_date)
    if not d:
        return "aging"
    age_days = (dt.date.today() - d).days
    if frequency == "monthly":
        if age_days <= 95:
            return "fresh"
        if age_days <= 210:
            return "aging"
        return "stale"
    if frequency == "quarterly":
        if age_days <= 190:
            return "fresh"
        if age_days <= 370:
            return "aging"
        return "stale"
    # annual
    return "fresh" if age_days <= 450 else "aging"


def prev_yoy_key(period: str, frequency: str) -> str | None:
    if frequency == "monthly" and len(period) == 7:
        return f"{int(period[:4]) - 1}{period[4:]}"
    if frequency == "quarterly" and len(period) == 7:
        return f"{int(period[:4]) - 1}{period[4:]}"
    if frequency == "annual" and len(period) == 4:
        return str(int(period) - 1)
    return None


def enrich_observations(
    raw_points: list[tuple[str, float]],
    frequency: str,
    is_rate: bool,
) -> list[dict[str, Any]]:
    dedup = sorted({d: float(v) for d, v in raw_points if v is not None}.items(), key=lambda x: x[0])
    val_map = dict(dedup)
    enriched: list[dict[str, Any]] = []
    for idx, (d, v) in enumerate(dedup):
        yoy_val: float | None = None
        yk = prev_yoy_key(d, frequency)
        if yk and yk in val_map:
            base = val_map[yk]
            if is_rate:
                yoy_val = round(v - base, 2)
            elif abs(base) > 1e-9:
                yoy_val = round(((v - base) / abs(base)) * 100.0, 2)

        pop_val: float | None = None
        if idx > 0:
            prev_v = dedup[idx - 1][1]
            if is_rate:
                pop_val = round(v - prev_v, 2)
            elif abs(prev_v) > 1e-9:
                pop_val = round(((v - prev_v) / abs(prev_v)) * 100.0, 2)

        enriched.append({
            "date": d,
            "value": round(v, 4),
            "yoy": yoy_val,
            "pop": pop_val,
        })
    return enriched


def align_extra_series(
    primary_dates: list[str],
    extra_points: list[tuple[str, float]],
) -> list[dict[str, Any]]:
    mp = dict(extra_points)
    return [{"date": d, "value": round(mp[d], 4) if d in mp else None} for d in primary_dates]


def sum_series_dicts(series_list: list[list[tuple[str, float]]]) -> list[tuple[str, float]]:
    if not series_list:
        return []
    maps = [dict(s) for s in series_list]
    common_dates = sorted(set.intersection(*(set(m.keys()) for m in maps)))
    return [(d, round(sum(m[d] for m in maps), 4)) for d in common_dates]


def merge_monthly_series(
    base_pts: list[tuple[str, float]],
    override_pts: list[tuple[str, float]],
) -> list[tuple[str, float]]:
    merged = dict(base_pts)
    for d, v in override_pts:
        merged[d] = v
    return sorted(merged.items(), key=lambda x: x[0])


def rebase_index(
    pts: list[tuple[str, float]],
    base_year: str = "2019",
) -> list[tuple[str, float]]:
    if not pts:
        return []
    base_vals = [v for d, v in pts if d.startswith(base_year) and v > 0]
    if not base_vals:
        base_vals = [pts[0][1]]
    base_avg = sum(base_vals) / len(base_vals)
    if base_avg <= 0:
        return []
    return [(d, round((v / base_avg) * 100.0, 2)) for d, v in pts]


def _clean_fnb_short_name(code: str, raw_desc: str) -> str:
    """Derive a concise, 100% accurate label directly from official C&SD INDDesc."""
    txt = raw_desc.strip()
    if txt.startswith(code):
        txt = txt[len(code):].strip(" -–—:")
    replacements = {
        "Takeaway shops and meal outlets without seats": "Takeaway & Meal Outlets (No Seats)",
        "Beijing, Sichuan, Shanghai cuisine restaurants": "Beijing / Sichuan / Shanghai Cuisine",
        "Chinese restaurants serving other Chinese cuisines": "Other Chinese Cuisine Restaurants",
        "Event catering and other food service activities": "Event Catering & Food Service",
        "Hong Kong style tea cafes": "HK-Style Tea Cafés (Cha Chaan Teng)",
        "Beverage serving places n.e.c.": "Beverage Serving Places n.e.c.",
        "Other eating places with seats": "Other Eating Places (With Seats)",
        "Guangdong cuisine restaurants": "Guangdong Cuisine Restaurants",
        "Japanese cuisine restaurants": "Japanese Cuisine Restaurants",
        "Korean cuisine restaurants": "Korean Cuisine Restaurants",
        "Thai cuisine restaurants": "Thai Cuisine Restaurants",
        "Vietnamese cuisine restaurants": "Vietnamese Cuisine Restaurants",
        "Italian cuisine restaurants": "Italian Cuisine Restaurants",
        "French cuisine restaurants": "French Cuisine Restaurants",
        "Stalls at food court": "Food Court Stalls",
        "Fast food cafes": "Fast Food Cafés",
        "Bars and lounges": "Bars & Lounges",
        "Herb tea shops": "Herb Tea Shops",
        "Coffee shops": "Coffee Shops",
        "Restaurants n.e.c.": "Restaurants n.e.c.",
    }
    return replacements.get(txt, txt)


def sum_215_by_prefixes(
    rows_215: list[dict[str, Any]],
    prefixes: list[str],
    min_year: int = MIN_YEAR,
) -> list[tuple[str, float]]:
    by_yr: dict[str, float] = {}
    for r in rows_215:
        if r.get("freq") != "Y" or r.get("sv") != "EST":
            continue
        ind = str(r.get("IND", ""))
        if not ind.startswith("ind_"):
            continue
        code = ind[4:]
        if len(code) != 6 or not code.isdigit():
            continue
        if not any(code.startswith(p) for p in prefixes):
            continue
        yr = str(r.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < min_year:
            continue
        v = safe_float(r.get("figure"))
        if v is not None:
            by_yr[yr] = by_yr.get(yr, 0.0) + v
    return sorted((y, round(v)) for y, v in by_yr.items())


def build_fnb_establishments_data(
    rows_215: list[dict[str, Any]],
    min_year: int = MIN_YEAR,
) -> dict[str, Any] | None:
    """Build full 20-sub-class F&B establishments dataset from C&SD Table 215-16010 (HSIC 56*)."""
    by_code: dict[str, dict[str, Any]] = {}
    all_years: set[str] = set()
    for r in rows_215:
        if r.get("freq") != "Y" or r.get("sv") != "EST":
            continue
        ind = str(r.get("IND", ""))
        if not ind.startswith("ind_56"):
            continue
        code = ind[4:]
        if len(code) != 6 or not code.isdigit():
            continue
        yr = str(r.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < min_year:
            continue
        v = safe_float(r.get("figure"))
        if v is None:
            continue
        desc = str(r.get("INDDesc") or code).strip()
        entry = by_code.setdefault(code, {"code": code, "name": desc, "byYear": {}})
        entry["byYear"][yr] = int(round(v))
        all_years.add(yr)

    years = sorted(all_years)
    if not years or not by_code:
        return None
    latest_yr = years[-1]
    prev_yr = str(int(latest_yr) - 1)

    total_by_year = {
        yr: sum(item["byYear"].get(yr, 0) for item in by_code.values())
        for yr in years
    }
    sub_classes = []
    for code, item in by_code.items():
        latest_val = item["byYear"].get(latest_yr, 0)
        prev_val = item["byYear"].get(prev_yr)
        val_2019 = item["byYear"].get("2019")
        yoy_pct = round(((latest_val - prev_val) / prev_val) * 100.0, 1) if prev_val and prev_val > 0 else None
        vs_2019 = round(((latest_val - val_2019) / val_2019) * 100.0, 1) if val_2019 and val_2019 > 0 else None
        raw_name = item["name"]
        clean_short = _clean_fnb_short_name(code, raw_name)
        sub_classes.append({
            "code": code,
            "name": raw_name,
            "shortName": clean_short,
            "latest": latest_val,
            "yoyPct": yoy_pct,
            "vs2019Pct": vs_2019,
            "byYear": item["byYear"],
        })

    sub_classes.sort(key=lambda x: x["latest"], reverse=True)
    return {
        "sourceName": "C&SD Employment & Vacancies Survey — F&B Sub-Classes (Table 215-16010)",
        "origin": "C&SD API",
        "years": years,
        "latestYear": latest_yr,
        "totalLatest": total_by_year.get(latest_yr, 0),
        "totalByYear": total_by_year,
        "subClasses": sub_classes,
    }


def build_population_fdh_data(
    rows_110: list[dict[str, Any]],
    rows_110_xfdh: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Derive implied Foreign Domestic Helper population by sex = Table 110-01001 minus Table 110-01001A."""
    def parse_midyear_totals(rows: list[dict[str, Any]], expected_sv: str) -> dict[str, dict[str, float]]:
        out: dict[str, dict[str, float]] = {}
        for r in rows:
            p = str(r.get("period", ""))
            if len(p) != 6 or not p.endswith("06"):
                continue
            yr = p[:4]
            if not yr.isdigit() or int(yr) < 2000:
                continue
            if str(r.get("AGE", "")).strip() != "":
                continue
            sex = str(r.get("SEX", "")).strip()
            if sex not in ("", "M", "F"):
                continue
            sv_desc = str(r.get("svDesc", ""))
            if r.get("sv") != expected_sv or "%" in sv_desc or "share" in sv_desc.lower() or "change" in sv_desc.lower():
                continue
            val = safe_float(r.get("figure"))
            if val is None:
                continue
            out.setdefault(yr, {})[sex or "T"] = val
        return out

    all_map = parse_midyear_totals(rows_110, "POP")
    xfdh_map = parse_midyear_totals(rows_110_xfdh, "POP_XFDH")
    common_years = sorted(set(all_map.keys()) & set(xfdh_map.keys()))
    if not common_years:
        return None

    rows_out: list[dict[str, Any]] = []
    for yr in common_years:
        a = all_map[yr]
        x = xfdh_map[yr]
        if any(k not in a for k in ("M", "F")) or any(k not in x for k in ("M", "F")):
            continue
        t_a = a.get("T", a["M"] + a["F"])
        t_x = x.get("T", x["M"] + x["F"])
        mult_a = 1000.0 if t_a < 100_000 else 1.0
        mult_x = 1000.0 if t_x < 100_000 else 1.0

        m_a, f_a, tot_a = a["M"] * mult_a, a["F"] * mult_a, t_a * mult_a
        m_x, f_x, tot_x = x["M"] * mult_x, x["F"] * mult_x, t_x * mult_x
        if tot_a <= 0:
            continue

        fdh_f_k = max(0.0, round((f_a - f_x) / 1000.0, 1))
        fdh_m_k = max(0.0, round((m_a - m_x) / 1000.0, 1))
        fdh_tot_k = max(0.0, round((tot_a - tot_x) / 1000.0, 1))
        rows_out.append({
            "year": yr,
            "totalM": round(tot_a / 1_000_000.0, 3),
            "localMaleM": round(m_x / 1_000_000.0, 3),
            "localFemaleM": round(f_x / 1_000_000.0, 3),
            "fdhFemaleK": fdh_f_k,
            "fdhMaleK": fdh_m_k,
            "fdhTotalK": fdh_tot_k,
            "fdhSharePct": round(((tot_a - tot_x) / tot_a) * 100.0, 2),
        })

    if not rows_out:
        return None
    return {
        "sourceName": "C&SD Population Estimates (Table 110-01001 minus Table 110-01001A, Mid-Year)",
        "origin": "C&SD API",
        "rows": rows_out,
    }


def build_workforce_excl_fdh_data(
    rows_110_xfdh: list[dict[str, Any]],
    rows_210_xfdh: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Compare Working Population (Labour Force Excl. FDH, Table 210-06201A) vs. Whole & Working-Age Pop Excl. FDH (Table 110-01001A)."""
    working_ages = {
        "15-19", "20-24", "25-29", "30-34", "35-39",
        "40-44", "45-49", "50-54", "55-59", "60-64",
    }
    pop_tot: dict[str, float] = {}
    pop_wa_tot: dict[str, dict[str, float]] = {}
    pop_wa_mf: dict[str, dict[str, float]] = {}

    for r in rows_110_xfdh:
        p = str(r.get("period", ""))
        if len(p) != 6 or not p.endswith("06"):
            continue
        yr = p[:4]
        if not yr.isdigit() or int(yr) < 2000:
            continue
        sv_desc = str(r.get("svDesc", ""))
        if r.get("sv") != "POP_XFDH" or "%" in sv_desc or "share" in sv_desc.lower() or "change" in sv_desc.lower():
            continue
        val = safe_float(r.get("figure"))
        if val is None:
            continue
        age = str(r.get("AGE", "")).strip()
        sex = str(r.get("SEX", "")).strip()
        if age == "" and sex == "":
            pop_tot[yr] = val
        elif age in working_ages:
            if sex == "":
                pop_wa_tot.setdefault(yr, {})[age] = val
            elif sex in ("M", "F"):
                pop_wa_mf.setdefault(yr, {})[f"{age}_{sex}"] = val

    lf_xfdh: dict[str, float] = {}
    lfpr_xfdh: dict[str, float] = {}
    for r in rows_210_xfdh:
        if r.get("freq") != "Y":
            continue
        yr = str(r.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < 2000:
            continue
        if str(r.get("AGE", "")).strip() != "" or str(r.get("SEX", "")).strip() != "":
            continue
        sv = r.get("sv")
        val = safe_float(r.get("figure"))
        if val is None:
            continue
        if sv == "LF_XFDH":
            lf_xfdh[yr] = val
        elif sv == "LFPR_XFDH":
            lfpr_xfdh[yr] = val

    common_years = sorted(set(pop_tot.keys()) & set(lf_xfdh.keys()))
    if not common_years:
        return None

    rows_out: list[dict[str, Any]] = []
    for yr in common_years:
        pt = pop_tot[yr]
        pt_div = 1_000_000.0 if pt > 100_000 else 1_000.0
        pt_m = round(pt / pt_div, 3)

        lf = lf_xfdh[yr]
        lf_div = 1_000_000.0 if lf > 100_000 else 1_000.0
        lf_m = round(lf / lf_div, 3)

        if len(pop_wa_tot.get(yr, {})) >= 8:
            wa_raw = sum(pop_wa_tot[yr].values())
        else:
            wa_raw = sum(pop_wa_mf.get(yr, {}).values())
        wa_m = round(wa_raw / pt_div, 3) if wa_raw > 0 else round(pt_m * 0.65, 3)

        if pt_m <= 0:
            continue
        rows_out.append({
            "year": yr,
            "totalPopExclFdhM": pt_m,
            "workingAgeExclFdhM": wa_m,
            "labourForceExclFdhM": lf_m,
            "workforceShareOfPopPct": round((lf_m / pt_m) * 100.0, 1),
            "lfprExclFdhPct": round(lfpr_xfdh[yr], 1) if yr in lfpr_xfdh else None,
        })

    if not rows_out:
        return None
    return {
        "sourceName": "C&SD General Household Survey & Population Estimates Excl. FDH (Tables 210-06201A & 110-01001A)",
        "origin": "C&SD API",
        "rows": rows_out,
    }


def build_unemployment_age_sex_data(
    rows_6401: list[dict[str, Any]],
    rows_6103: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Build monthly Unemployment by Age Group & Sex analytics directly from C&SD
    Tables 210-06401 (5-year age brackets, Rate % & Unemployed Persons '000) and
    210-06103 (exact official 10-year career cohorts 30-39, 40-49, 50-59).
    """
    if not rows_6401:
        return None

    # Index Table 210-06401 M3M rows: (period_ym, age_code, sex_code, sv) -> float
    grid_6401: dict[tuple[str, str, str, str], float] = {}
    periods_6401: set[str] = set()
    for r in rows_6401:
        if r.get("freq") != "M3M":
            continue
        p = str(r.get("period") or "").strip()
        if len(p) != 6 or not p.isdigit():
            continue
        yr = int(p[:4])
        if yr < MIN_YEAR:
            continue
        ym = f"{p[:4]}-{p[4:]}"
        sv = str(r.get("sv") or "").strip()
        if sv not in ("UR", "UE"):
            continue
        val = safe_float(r.get("figure"))
        if val is None:
            continue
        age = str(r.get("AGE") or "").strip()
        sex = str(r.get("SEX") or "").strip()
        grid_6401[(ym, age, sex, sv)] = val
        periods_6401.add(ym)

    if not periods_6401:
        return None

    sorted_periods = sorted(periods_6401)
    latest_period = sorted_periods[-1]

    # Index Table 210-06103 M3M UR rows across All (""), Male ("M"), Female ("F") for exact official 30-39, 40-49, 50-59 cohorts
    grid_6103: dict[tuple[str, str, str], float] = {}
    for r in rows_6103 or []:
        if r.get("freq") != "M3M" or str(r.get("sv") or "").strip() != "UR":
            continue
        sex = str(r.get("SEX") or "").strip()
        if sex not in ("", "M", "F"):
            continue
        p = str(r.get("period") or "").strip()
        if len(p) != 6 or not p.isdigit() or int(p[:4]) < MIN_YEAR:
            continue
        ym = f"{p[:4]}-{p[4:]}"
        age = str(r.get("AGE") or "").strip()
        if age not in ("30-39", "40-49", "50-59"):
            continue
        val = safe_float(r.get("figure"))
        if val is not None:
            grid_6103[(ym, age, sex)] = val

    # 1. Latest Snapshot across all 11 official 5-year brackets
    bracket_specs = [
        ("15-19", "15–19"),
        ("20-24", "20–24"),
        ("25-29", "25–29"),
        ("30-34", "30–34"),
        ("35-39", "35–39"),
        ("40-44", "40–44"),
        ("45-49", "45–49"),
        ("50-54", "50–54"),
        ("55-59", "55–59"),
        ("60-64", "60–64"),
        ("65_and_over", "65+"),
    ]
    snapshot: list[dict[str, Any]] = []
    for code, label in bracket_specs:
        rt = grid_6401.get((latest_period, code, "", "UR"))
        rm = grid_6401.get((latest_period, code, "M", "UR"))
        rf = grid_6401.get((latest_period, code, "F", "UR"))
        pt = grid_6401.get((latest_period, code, "", "UE"))
        pm = grid_6401.get((latest_period, code, "M", "UE"))
        pf = grid_6401.get((latest_period, code, "F", "UE"))
        if rt is None and pt is None:
            continue
        snapshot.append({
            "ageGroup": label,
            "rateTotal": round(rt, 1) if rt is not None else None,
            "rateMale": round(rm, 1) if rm is not None else None,
            "rateFemale": round(rf, 1) if rf is not None else None,
            "personsTotalK": round(pt, 1) if pt is not None else None,
            "personsMaleK": round(pm, 1) if pm is not None else None,
            "personsFemaleK": round(pf, 1) if pf is not None else None,
        })

    if not snapshot:
        return None

    # Official 15-24 Youth summary for KPI tile
    youth_summary = {
        "rateTotal": round(grid_6401[(latest_period, "15-24", "", "UR")], 1)
        if (latest_period, "15-24", "", "UR") in grid_6401
        else None,
        "rateMale": round(grid_6401[(latest_period, "15-24", "M", "UR")], 1)
        if (latest_period, "15-24", "M", "UR") in grid_6401
        else None,
        "rateFemale": round(grid_6401[(latest_period, "15-24", "F", "UR")], 1)
        if (latest_period, "15-24", "F", "UR") in grid_6401
        else None,
        "personsTotalK": round(grid_6401[(latest_period, "15-24", "", "UE")], 1)
        if (latest_period, "15-24", "", "UE") in grid_6401
        else None,
    }

    # 2. Monthly Sex Trend (Total, Male, Female — Rate % & Persons '000)
    sex_trend: list[dict[str, Any]] = []
    for ym in sorted_periods:
        rt = grid_6401.get((ym, "", "", "UR"))
        rm = grid_6401.get((ym, "", "M", "UR"))
        rf = grid_6401.get((ym, "", "F", "UR"))
        if rt is None:
            continue
        pt = grid_6401.get((ym, "", "", "UE"))
        pm = grid_6401.get((ym, "", "M", "UE"))
        pf = grid_6401.get((ym, "", "F", "UE"))
        sex_trend.append({
            "date": ym,
            "rateTotal": round(rt, 1),
            "rateMale": round(rm, 1) if rm is not None else None,
            "rateFemale": round(rf, 1) if rf is not None else None,
            "personsTotalK": round(pt, 1) if pt is not None else None,
            "personsMaleK": round(pm, 1) if pm is not None else None,
            "personsFemaleK": round(pf, 1) if pf is not None else None,
        })

    # 3. Monthly Age Group Trend (6 official career cohorts — direct official rates by All / Male / Female)
    def _build_age_trend(sex_code: str) -> list[dict[str, Any]]:
        rows_out: list[dict[str, Any]] = []
        for ym in sorted_periods:
            a15_24 = grid_6401.get((ym, "15-24", sex_code, "UR"))
            a25_29 = grid_6401.get((ym, "25-29", sex_code, "UR"))
            a30_39 = grid_6103.get((ym, "30-39", sex_code))
            a40_49 = grid_6103.get((ym, "40-49", sex_code))
            a50_59 = grid_6103.get((ym, "50-59", sex_code))
            a60p = grid_6401.get((ym, "60_and_over", sex_code, "UR"))
            if a15_24 is None and a25_29 is None:
                continue
            rows_out.append({
                "date": ym,
                "age15_24": round(a15_24, 1) if a15_24 is not None else None,
                "age25_29": round(a25_29, 1) if a25_29 is not None else None,
                "age30_39": round(a30_39, 1) if a30_39 is not None else None,
                "age40_49": round(a40_49, 1) if a40_49 is not None else None,
                "age50_59": round(a50_59, 1) if a50_59 is not None else None,
                "age60Plus": round(a60p, 1) if a60p is not None else None,
            })
        return rows_out

    age_trend = _build_age_trend("")
    age_trend_male = _build_age_trend("M")
    age_trend_female = _build_age_trend("F")

    return {
        "sourceName": "C&SD General Household Survey (Tables 210-06401 & 210-06103)",
        "origin": "C&SD API",
        "latestPeriod": latest_period,
        "youthSummary": youth_summary,
        "snapshot": snapshot,
        "sexTrend": sex_trend,
        "ageTrend": age_trend,
        "ageTrendMale": age_trend_male,
        "ageTrendFemale": age_trend_female,
    }


def _extract_aehs_pct(
    rows_23015: list[dict[str, Any]],
    ind_code: str,
    pct_token: str,
    min_year: int = MIN_YEAR,
) -> list[tuple[str, float]]:
    out: dict[str, float] = {}
    for r in rows_23015:
        if r.get("freq") != "Y" or r.get("sv") != "MW":
            continue
        if str(r.get("IND", "")) != ind_code:
            continue
        if str(r.get("EMP_NATURE", "")) != "":
            continue
        if pct_token not in str(r.get("svDesc", "")):
            continue
        yr = str(r.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < min_year:
            continue
        v = safe_float(r.get("figure"))
        if v is not None:
            out[yr] = round(v)
    return sorted(out.items(), key=lambda x: x[0])


def build_wage_analytics(csd_data: dict[str, list[dict[str, Any]]]) -> dict[str, Any] | None:
    """Build multi-perspective Wages, Salaries & Household Income analytics (Excl. & Incl. FDH)."""
    q_map = {"03": "Q1", "06": "Q2", "09": "Q3", "12": "Q4"}

    def parse_hh(rows: list[dict[str, Any]], sv: str) -> list[dict[str, Any]]:
        by_q: dict[str, dict[str, float]] = {}
        for r in rows:
            if r.get("freq") != "Q" or r.get("sv") != sv:
                continue
            p = str(r.get("period", ""))
            if len(p) != 6 or p[4:6] not in q_map or int(p[:4]) < MIN_YEAR:
                continue
            v = safe_float(r.get("figure"))
            if v is None:
                continue
            q = f"{p[:4]}-{q_map[p[4:6]]}"
            sz = str(r.get("HHSIZE", "")).strip()
            by_q.setdefault(q, {})[sz] = round(v)
        out = []
        for q in sorted(by_q.keys()):
            rec = by_q[q]
            if "" not in rec:
                continue
            out.append({
                "date": q,
                "all": rec[""],
                "size1": rec.get("1"),
                "size2": rec.get("2"),
                "size3": rec.get("3"),
                "size4": rec.get("4"),
                "size5Plus": rec.get("5_and_over", rec.get("5")),
            })
        return out

    def parse_gender_and_age(rows: list[dict[str, Any]], sv: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        gender_m: dict[str, dict[str, float]] = {}
        age_m: dict[str, dict[str, dict[str, float]]] = {}
        age_y: dict[str, dict[str, float]] = {}
        age_order = [
            ("15-24", "15–24"),
            ("25-34", "25–34"),
            ("35-44", "35–44"),
            ("45-54", "45–54"),
            ("55-59", "55–59"),
            ("60_and_over", "60+"),
        ]
        age_label = dict(age_order)

        for r in rows:
            if r.get("sv") != sv:
                continue
            freq = r.get("freq")
            p = str(r.get("period", "")).strip()
            v = safe_float(r.get("figure"))
            if v is None:
                continue
            age = str(r.get("AGE", "")).strip()
            sex = str(r.get("SEX", "")).strip()
            if freq == "M3M" and len(p) == 6 and p.isdigit() and int(p[:4]) >= MIN_YEAR:
                ym = f"{p[:4]}-{p[4:6]}"
                if age == "" and sex in ("", "M", "F"):
                    gender_m.setdefault(ym, {})[sex or "T"] = round(v)
                elif age in age_label and sex in ("", "M", "F"):
                    age_m.setdefault(ym, {}).setdefault(age, {})[sex or "T"] = round(v)
            elif freq == "Y" and len(p) == 4 and p.isdigit() and int(p) >= MIN_YEAR:
                if age in age_label and sex == "":
                    age_y.setdefault(age_label[age], {})[p] = round(v)

        g_rows = []
        for ym in sorted(gender_m.keys()):
            rec = gender_m[ym]
            if "T" in rec and "M" in rec and "F" in rec and rec["M"] > 0:
                gap = round(((rec["M"] - rec["F"]) / rec["M"]) * 100.0, 1)
                g_rows.append({
                    "date": ym,
                    "total": rec["T"],
                    "male": rec["M"],
                    "female": rec["F"],
                    "gapPct": gap,
                })

        valid_age_months = sorted(
            ym for ym, amap in age_m.items() if len(amap) >= 5
        )
        latest_age_p = valid_age_months[-1] if valid_age_months else ""
        groups = []
        if latest_age_p:
            amap = age_m[latest_age_p]
            for raw_k, lbl in age_order:
                rec = amap.get(raw_k, {})
                if "T" in rec and "M" in rec and "F" in rec:
                    groups.append({
                        "ageGroup": lbl,
                        "total": rec["T"],
                        "male": rec["M"],
                        "female": rec["F"],
                    })
        trend_years = sorted({yr for m in age_y.values() for yr in m.keys()})
        return g_rows, {
            "latestPeriod": latest_age_p,
            "groups": groups,
            "trendYears": trend_years,
            "byAgeYear": age_y,
        }

    def parse_occ(rows: list[dict[str, Any]], sv: str) -> dict[str, Any]:
        occ_m: dict[str, dict[str, dict[str, float]]] = {}
        occ_y: dict[str, dict[str, float]] = {}
        desc_map: dict[str, str] = {}
        for r in rows:
            if r.get("sv") != sv:
                continue
            code = str(r.get("MOCC", "")).strip()
            if not code or code == "9":  # skip Total ("") and tiny "Other occupations"
                continue
            desc = str(r.get("MOCCDesc") or code).strip()
            desc_map[code] = desc
            v = safe_float(r.get("figure"))
            if v is None:
                continue
            sex = str(r.get("SEX", "")).strip()
            freq = r.get("freq")
            p = str(r.get("period", "")).strip()
            if freq == "M3M" and len(p) == 6 and p.isdigit() and int(p[:4]) >= 2016:
                ym = f"{p[:4]}-{p[4:6]}"
                if sex in ("", "M", "F"):
                    occ_m.setdefault(ym, {}).setdefault(code, {})[sex or "T"] = round(v)
            elif freq == "Y" and len(p) == 4 and p.isdigit() and int(p) >= 2016 and sex == "":
                occ_y.setdefault(desc, {})[p] = round(v)

        valid_months = sorted(ym for ym, omap in occ_m.items() if len(omap) >= 6)
        latest_p = valid_months[-1] if valid_months else ""
        prev_yr_p = f"{int(latest_p[:4]) - 1}{latest_p[4:]}" if latest_p else ""
        occs = []
        if latest_p:
            for code, rec in occ_m[latest_p].items():
                if "T" not in rec:
                    continue
                prev_t = occ_m.get(prev_yr_p, {}).get(code, {}).get("T")
                yoy = round(((rec["T"] - prev_t) / prev_t) * 100.0, 1) if prev_t and prev_t > 0 else None
                occs.append({
                    "code": code,
                    "name": desc_map.get(code, code),
                    "total": rec["T"],
                    "male": rec.get("M"),
                    "female": rec.get("F"),
                    "yoyPct": yoy,
                })
        occs.sort(key=lambda x: x["total"], reverse=True)
        trend_years = sorted({yr for m in occ_y.values() for yr in m.keys()})
        return {
            "latestPeriod": latest_p,
            "occupations": occs,
            "trendYears": trend_years,
            "byOccYear": occ_y,
        }

    def parse_ind_mmee(rows: list[dict[str, Any]], sv: str) -> dict[str, Any]:
        # Keep clean non-overlapping leaf industries from 210-06316/A
        keep_codes = {"1", "2", "3", "4.1", "4.2", "5", "6.1", "6.2", "7"}
        short_map = {
            "1": "Manufacturing",
            "2": "Construction",
            "3": "Import/Export & Wholesale",
            "4.1": "Retail",
            "4.2": "Accommodation & Food Services",
            "5": "Transport, Storage & Info/Comms",
            "6.1": "Financing & Insurance",
            "6.2": "Real Estate & Prof. Services",
            "7": "Public Admin, Social & Personal",
        }
        ind_m: dict[str, dict[str, dict[str, float]]] = {}
        for r in rows:
            if r.get("sv") != sv or r.get("freq") != "M3M":
                continue
            code = str(r.get("MIND", "")).strip()
            if code not in keep_codes:
                continue
            p = str(r.get("period", "")).strip()
            if len(p) != 6 or not p.isdigit() or int(p[:4]) < MIN_YEAR:
                continue
            v = safe_float(r.get("figure"))
            if v is None:
                continue
            sex = str(r.get("SEX", "")).strip()
            if sex in ("", "M", "F"):
                ind_m.setdefault(f"{p[:4]}-{p[4:6]}", {}).setdefault(code, {})[sex or "T"] = round(v)

        valid_months = sorted(ym for ym, imap in ind_m.items() if len(imap) >= 7)
        latest_p = valid_months[-1] if valid_months else ""
        prev_yr_p = f"{int(latest_p[:4]) - 1}{latest_p[4:]}" if latest_p else ""
        items = []
        if latest_p:
            for code, rec in ind_m[latest_p].items():
                if "T" not in rec:
                    continue
                prev_t = ind_m.get(prev_yr_p, {}).get(code, {}).get("T")
                yoy = round(((rec["T"] - prev_t) / prev_t) * 100.0, 1) if prev_t and prev_t > 0 else None
                items.append({
                    "code": code,
                    "name": short_map.get(code, code),
                    "total": rec["T"],
                    "male": rec.get("M"),
                    "female": rec.get("F"),
                    "yoyPct": yoy,
                })
        items.sort(key=lambda x: x["total"], reverse=True)
        return {"latestPeriod": latest_p, "items": items}

    # Build AEHS P25 / Median / P75 spread across 16 major HK industries (Table 220-23015)
    aehs_industries = [
        ("ind_AEHS_12", "Financing & Insurance"),
        ("ind_AEHS_18", "Education & Public Admin (ex-Gov)"),
        ("ind_AEHS_2", "Electricity, Gas & Waste"),
        ("ind_AEHS_11", "Information & Communications"),
        ("ind_AEHS_15", "Professional, Scientific & Tech"),
        ("ind_AEHS_3", "Construction"),
        ("ind_AEHS_13", "Real Estate Activities"),
        ("ind_AEHS_4", "Import & Export Trade"),
        ("ind_AEHS_8", "Transport, Storage & Courier"),
        ("ind_AEHS_19", "Health & Beauty Services"),
        ("ind_AEHS_1", "Manufacturing"),
        ("ind_AEHS_Ver2_10", "Accommodation (Hotels)"),
        ("ind_AEHS_5", "Wholesale"),
        ("ind_AEHS_17", "Travel Agencies & Reservations"),
        ("ind_AEHS_6", "Retail Trade"),
        ("ind_AEHS_Ver2_9", "Food & Beverage Services"),
    ]
    rows_23015 = csd_data.get("220-23015", [])
    spread_items = []
    latest_aehs_yr = ""
    for code, name in aehs_industries:
        p25_pts = dict(_extract_aehs_pct(rows_23015, code, "25<sup>th</sup>"))
        p50_pts = dict(_extract_aehs_pct(rows_23015, code, "50<sup>th</sup>"))
        p75_pts = dict(_extract_aehs_pct(rows_23015, code, "75<sup>th</sup>"))
        common_yrs = sorted(set(p25_pts.keys()) & set(p50_pts.keys()) & set(p75_pts.keys()))
        if not common_yrs:
            continue
        yr = common_yrs[-1]
        latest_aehs_yr = max(latest_aehs_yr, yr)
        prev_yr = str(int(yr) - 1)
        prev_med = p50_pts.get(prev_yr)
        yoy = round(((p50_pts[yr] - prev_med) / prev_med) * 100.0, 1) if prev_med and prev_med > 0 else None
        spread_items.append({
            "code": code,
            "name": name,
            "latestYear": yr,
            "p25": p25_pts[yr],
            "median": p50_pts[yr],
            "p75": p75_pts[yr],
            "yoyPct": yoy,
        })
    spread_items.sort(key=lambda x: x["median"], reverse=True)

    hh_excl = parse_hh(csd_data.get("130-06606A", []), "MED_DH_INC_XFDH")
    hh_incl = parse_hh(csd_data.get("130-06606", []), "MED_DH_INC")
    g_excl, age_excl = parse_gender_and_age(csd_data.get("210-06314A", []), "MDNMEEEM_XFDH")
    g_incl, age_incl = parse_gender_and_age(csd_data.get("210-06314", []), "MDNMEEEM")
    occ_excl = parse_occ(csd_data.get("210-06317A", []), "MDNMEEEM_XFDH")
    occ_incl = parse_occ(csd_data.get("210-06317", []), "MDNMEEEM")
    ind_excl = parse_ind_mmee(csd_data.get("210-06316A", []), "MDNMEEEM_XFDH")
    ind_incl = parse_ind_mmee(csd_data.get("210-06316", []), "MDNMEEEM")

    if not hh_excl and not g_excl and not spread_items:
        return None
    return {
        "householdIncome": {"exclFdh": hh_excl, "inclFdh": hh_incl},
        "genderTrend": {"exclFdh": g_excl, "inclFdh": g_incl},
        "ageEarnings": {"exclFdh": age_excl, "inclFdh": age_incl},
        "occupationEarnings": {"exclFdh": occ_excl, "inclFdh": occ_incl},
        "industryMmee": {"exclFdh": ind_excl, "inclFdh": ind_incl},
        "industrySpread": {"latestYear": latest_aehs_yr or "2025", "items": spread_items},
    }


def make_series(
    *,
    sid: str,
    industry: str,
    title: str,
    subtitle: str,
    unit: str,
    frequency: str,
    chart_type: str,
    is_rate: bool,
    polarity: str,
    weight: float,
    source_name: str,
    source_code: str,
    origin: str,
    raw_points: list[tuple[str, float]],
    prev_series_map: dict[str, dict[str, Any]],
    is_structural: bool = False,
    constituents: list[dict[str, Any]] | None = None,
    extra_specs: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    # History-preservation merge guard: never overwrite multi-year history with a stub
    prev = prev_series_map.get(sid)
    merged_points = raw_points
    if prev and prev.get("observations"):
        prev_pts = {o["date"]: o["value"] for o in prev["observations"] if o.get("value") is not None}
        if len(raw_points) == 0:
            merged_points = sorted(prev_pts.items(), key=lambda x: x[0])
        elif len(raw_points) < max(3, int(len(prev_pts) * 0.5)):
            # Merge new prints onto preserved history
            for d, v in raw_points:
                prev_pts[d] = v
            merged_points = sorted(prev_pts.items(), key=lambda x: x[0])

    obs = enrich_observations(merged_points, frequency, is_rate)
    latest = obs[-1] if obs else None
    latest_date = latest["date"] if latest else None

    item: dict[str, Any] = {
        "id": sid,
        "industry": industry,
        "title": title,
        "subtitle": subtitle,
        "unit": unit,
        "frequency": frequency,
        "chartType": chart_type,
        "isRate": is_rate,
        "polarity": polarity,
        "weight": weight,
        "sourceName": source_name,
        "sourceCode": source_code,
        "origin": origin,
        "freshness": compute_freshness(latest_date, frequency, is_structural=is_structural),
        "latestDate": latest_date,
        "latestValue": latest["value"] if latest else None,
        "latestYoy": latest["yoy"] if latest else None,
        "latestPop": latest["pop"] if latest else None,
        "observations": obs,
    }
    if constituents:
        item["constituents"] = constituents
    elif prev and prev.get("constituents"):
        item["constituents"] = prev["constituents"]
    if extra_specs and obs:
        p_dates = [o["date"] for o in obs]
        extras_out = []
        for ex in extra_specs:
            pts = ex.get("points") or []
            if pts:
                extras_out.append({
                    "name": ex["name"],
                    "color": ex["color"],
                    "chartType": ex.get("chartType", "line"),
                    "dashed": bool(ex.get("dashed", False)),
                    "observations": align_extra_series(p_dates, pts),
                })
        if extras_out:
            item["extraSeries"] = extras_out
        elif prev and prev.get("extraSeries"):
            item["extraSeries"] = prev["extraSeries"]
    elif prev and prev.get("extraSeries"):
        item["extraSeries"] = prev["extraSeries"]
    return item


def _parse_pyramid_snapshots(
    rows: list[dict[str, Any]],
    expected_sv: str,
    selected_years: list[str] | None = None,
) -> tuple[list[str], dict[str, Any]]:
    ordered_ages = [
        "0-4", "5-9", "10-14", "15-19", "20-24", "25-29", "30-34", "35-39",
        "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"
    ]
    youth_ages = {"0-4", "5-9", "10-14"}
    senior_ages = {"65-69", "70-74", "75-79", "80-84", "85+"}

    by_yr_age: dict[str, dict[str, dict[str, float]]] = {}
    for row in rows:
        p = str(row.get("period", ""))
        if len(p) != 6 or not p.endswith("06"):
            continue
        yr = p[:4]
        sex = row.get("SEX")
        age = str(row.get("AGE", "")).strip()
        if age == "85_and_over":
            age = "85+"
        if sex not in ("M", "F") or age not in ordered_ages:
            continue
        sv_desc = str(row.get("svDesc", ""))
        if row.get("sv") != expected_sv or "%" in sv_desc or "share" in sv_desc.lower() or "change" in sv_desc.lower():
            continue
        val = safe_float(row.get("figure"))
        if val is None:
            continue
        by_yr_age.setdefault(yr, {}).setdefault(age, {})[sex] = val

    available_years = sorted(
        y for y, amap in by_yr_age.items() if len(amap) >= 16 and int(y) >= 2000
    )
    if not available_years:
        return [], {}

    if selected_years is None:
        milestones = ["2000", "2005", "2010", "2015", "2020", "2024", "2025", available_years[-1]]
        years_to_use = sorted({y for y in milestones if y in available_years})
        if len(years_to_use) < 2:
            years_to_use = available_years[-6:]
    else:
        years_to_use = [y for y in selected_years if y in available_years]
    if not years_to_use:
        return [], {}

    sample_tot = sum(
        v.get("M", 0) + v.get("F", 0) for v in by_yr_age[years_to_use[-1]].values()
    )
    divisor = 1_000_000.0 if sample_tot > 1_000_000 else 1_000.0

    by_year_out: dict[str, Any] = {}
    for yr in years_to_use:
        amap = by_yr_age[yr]
        male_tot_m = sum(amap.get(a, {}).get("M", 0.0) for a in ordered_ages) / divisor
        female_tot_m = sum(amap.get(a, {}).get("F", 0.0) for a in ordered_ages) / divisor
        total_m = male_tot_m + female_tot_m
        if total_m <= 0:
            continue

        youth_m = sum(
            (amap.get(a, {}).get("M", 0.0) + amap.get(a, {}).get("F", 0.0)) for a in youth_ages
        ) / divisor
        senior_m = sum(
            (amap.get(a, {}).get("M", 0.0) + amap.get(a, {}).get("F", 0.0)) for a in senior_ages
        ) / divisor
        working_m = total_m - youth_m - senior_m

        brackets = []
        for a in ordered_ages:
            m_m = round(amap.get(a, {}).get("M", 0.0) / divisor, 4)
            f_m = round(amap.get(a, {}).get("F", 0.0) / divisor, 4)
            brackets.append({
                "ageGroup": a,
                "maleM": m_m,
                "femaleM": f_m,
                "malePct": round((m_m / total_m) * 100.0, 2),
                "femalePct": round((f_m / total_m) * 100.0, 2),
            })

        by_year_out[yr] = {
            "totalM": round(total_m, 3),
            "maleTotalM": round(male_tot_m, 3),
            "femaleTotalM": round(female_tot_m, 3),
            "maleSharePct": round((male_tot_m / total_m) * 100.0, 1),
            "femaleSharePct": round((female_tot_m / total_m) * 100.0, 1),
            "youthPct": round((youth_m / total_m) * 100.0, 1),
            "workingAgePct": round((working_m / total_m) * 100.0, 1),
            "seniorPct": round((senior_m / total_m) * 100.0, 1),
            "brackets": brackets,
        }

    final_years = [y for y in years_to_use if y in by_year_out]
    return final_years, by_year_out


def build_population_pyramid(
    rows_110: list[dict[str, Any]],
    rows_110_xfdh: list[dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    """Build 5-year age/sex Population Pyramid from C&SD Table 110-01001 (Incl. FDH) and 110-01001A (Excl. FDH)."""
    final_years, by_year_out = _parse_pyramid_snapshots(rows_110, "POP")
    if not final_years:
        return None

    result: dict[str, Any] = {
        "sourceName": "C&SD Population Estimates (Table 110-01001, Mid-Year, Incl. FDH)",
        "origin": "C&SD API",
        "years": final_years,
        "latestYear": final_years[-1],
        "byYear": by_year_out,
    }
    if rows_110_xfdh:
        _, by_year_xfdh = _parse_pyramid_snapshots(rows_110_xfdh, "POP_XFDH", selected_years=final_years)
        if by_year_xfdh:
            result["byYearExclFdh"] = by_year_xfdh
            result["exclFdhSourceName"] = "C&SD Population Estimates (Table 110-01001A, Mid-Year, Excl. FDH)"
    return result


def build_population_projection(
    rows_110: list[dict[str, Any]],
    rows_150: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Build annual Mid-Year Actual (2000-Latest, Table 110-01001) + Official Projected (Table 150-11001) Population by Sex."""
    def parse_totals(rows: list[dict[str, Any]], expected_sv: str, min_yr: int) -> dict[str, dict[str, float]]:
        out: dict[str, dict[str, float]] = {}
        for r in rows:
            p = str(r.get("period", ""))
            if len(p) != 6 or not p.endswith("06"):
                continue
            yr = p[:4]
            if not yr.isdigit() or int(yr) < min_yr:
                continue
            if str(r.get("AGE", "")).strip() != "":
                continue
            sex = str(r.get("SEX", "")).strip()
            if sex not in ("", "M", "F"):
                continue
            sv_desc = str(r.get("svDesc", ""))
            if r.get("sv") != expected_sv or "%" in sv_desc or "share" in sv_desc.lower() or "change" in sv_desc.lower():
                continue
            val = safe_float(r.get("figure"))
            if val is None:
                continue
            out.setdefault(yr, {})[sex or "T"] = val
        return out

    actual_map = parse_totals(rows_110, "POP", 2000)
    proj_map = parse_totals(rows_150, "POPRJ", 2020)
    if not actual_map:
        return None

    last_actual_yr = max(actual_map.keys())
    rows_out: list[dict[str, Any]] = []

    def append_row(yr: str, rec: dict[str, float], is_proj: bool) -> None:
        m = rec.get("M")
        f = rec.get("F")
        t = rec.get("T")
        if m is None or f is None:
            return
        if t is None:
            t = m + f
        div = 1_000_000.0 if t > 1_000_000 else 1_000.0
        m_m = round(m / div, 3)
        f_m = round(f / div, 3)
        t_m = round(t / div, 3)
        rows_out.append({
            "year": yr,
            "projected": is_proj,
            "totalM": t_m,
            "maleM": m_m,
            "femaleM": f_m,
            "femaleSharePct": round((f_m / t_m) * 100.0, 1) if t_m > 0 else 50.0,
        })

    for yr in sorted(actual_map.keys()):
        append_row(yr, actual_map[yr], False)
    for yr in sorted(proj_map.keys()):
        if yr > last_actual_yr:
            append_row(yr, proj_map[yr], True)

    if not rows_out:
        return None

    proj_years = [r["year"] for r in rows_out if r["projected"]]
    return {
        "sourceName": "C&SD Population Estimates & Projections (Tables 110-01001 & 150-11001, Mid-Year)",
        "origin": "C&SD API",
        "lastActualYear": last_actual_yr,
        "lastProjectedYear": proj_years[-1] if proj_years else last_actual_yr,
        "rows": rows_out,
    }


def build_vital_stats(
    rows_115: list[dict[str, Any]],
    rows_div: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Build Vital Statistics (Births & Deaths by Sex; Marriages vs. Divorces) from C&SD 115-01011 & 115-92001."""
    births: dict[str, dict[str, float]] = {}
    deaths: dict[str, dict[str, float]] = {}
    marriages: dict[str, float] = {}
    divorces: dict[str, float] = {}

    for row in rows_115:
        if row.get("freq") != "Y":
            continue
        yr = str(row.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < 2010:
            continue
        sv = row.get("sv")
        sv_desc = str(row.get("svDesc", ""))
        sex = row.get("SEX", "")
        val = safe_float(row.get("figure"))
        if val is None or "Year-on-year" in sv_desc:
            continue
        mult = 1000.0 if "000" in sv_desc else 1.0
        if sv == "BIRTH" and sex in ("M", "F", ""):
            births.setdefault(yr, {})[sex or "T"] = round(val * mult)
        elif sv == "DEATH" and sex in ("M", "F", ""):
            deaths.setdefault(yr, {})[sex or "T"] = round(val * mult)
        elif sv == "MARRIAGE" and sex == "":
            marriages[yr] = round(val * mult)

    for row in rows_div:
        if row.get("freq") != "Y":
            continue
        yr = str(row.get("period", "")).strip()
        if not yr.isdigit() or int(yr) < 2010:
            continue
        val = safe_float(row.get("figure"))
        if val is not None and row.get("sv") == "DIV_STAT":
            divorces[yr] = round(val)

    bd_rows = []
    for yr in sorted(set(births.keys()) & set(deaths.keys())):
        b_m = births[yr].get("M")
        b_f = births[yr].get("F")
        b_t = births[yr].get("T") or ((b_m or 0) + (b_f or 0))
        d_m = deaths[yr].get("M")
        d_f = deaths[yr].get("F")
        d_t = deaths[yr].get("T") or ((d_m or 0) + (d_f or 0))
        if not b_t or not d_t:
            continue
        if b_m is None or b_f is None:
            b_m = round(b_t * 0.517)
            b_f = b_t - b_m
        if d_m is None or d_f is None:
            d_m = round(d_t * 0.555)
            d_f = d_t - d_m
        bd_rows.append({
            "year": yr,
            "birthsMale": int(b_m),
            "birthsFemale": int(b_f),
            "birthsTotal": int(b_t),
            "deathsMale": int(d_m),
            "deathsFemale": int(d_f),
            "deathsTotal": int(d_t),
            "naturalBalance": int(b_t - d_t),
            "birthSexRatio": round((b_m / b_f) * 100.0, 1) if b_f > 0 else 100.0,
            "deathMaleSharePct": round((d_m / d_t) * 100.0, 1) if d_t > 0 else 50.0,
        })

    md_rows = []
    for yr in sorted(set(marriages.keys()) & set(divorces.keys())):
        m = marriages[yr]
        dv = divorces[yr]
        if m > 0:
            md_rows.append({
                "year": yr,
                "marriages": int(m),
                "divorces": int(dv),
                "divorceToMarriagePct": round((dv / m) * 100.0, 1),
            })

    if not bd_rows and not md_rows:
        return None
    return {
        "sourceName": "C&SD Vital Events & Divorce Statistics (Tables 115-01011, 115-92001)",
        "origin": "C&SD API",
        "birthsDeaths": bd_rows,
        "marriagesDivorces": md_rows,
    }


def compute_industry_scorecard(
    ind: dict[str, Any],
    sector_series: list[dict[str, Any]],
) -> dict[str, Any]:
    current_year = dt.date.today().year
    weighted_sum = 0.0
    total_w = 0.0
    contributors: list[tuple[float, str, float, bool]] = []

    for s in sector_series:
        w = float(s.get("weight", 0.0))
        pol = s.get("polarity", "neutral")
        if w <= 0 or pol == "neutral":
            continue
        actual_obs = [
            o for o in s.get("observations", [])
            if o.get("date") and int(o["date"][:4]) <= current_year and o.get("yoy") is not None
        ]
        if not actual_obs:
            continue
        latest_yoy = float(actual_obs[-1]["yoy"])
        signed = latest_yoy if pol == "higher_better" else -latest_yoy
        clamped = max(-25.0, min(25.0, signed))
        weighted_sum += clamped * w
        total_w += w
        contributors.append((clamped * w, s["title"], latest_yoy, bool(s.get("isRate"))))

    score = round(weighted_sum / total_w, 1) if total_w > 0 else 0.0
    if score >= 2.0:
        status = "Expanding"
    elif score <= -2.0:
        status = "Contracting"
    else:
        status = "Stable"

    # Primary KPI: highest-weight populated series
    populated = [s for s in sector_series if s.get("observations")]
    populated.sort(key=lambda s: (float(s.get("weight", 0.0)), len(s["observations"])), reverse=True)
    primary = populated[0] if populated else None

    primary_kpi = None
    sparkline: list[dict[str, Any]] = []
    if primary:
        latest = primary["observations"][-1]
        primary_kpi = {
            "seriesId": primary["id"],
            "label": primary["title"],
            "value": latest["value"],
            "unit": primary["unit"],
            "date": latest["date"],
            "yoy": latest["yoy"],
            "pop": latest["pop"],
            "isRate": bool(primary["isRate"]),
        }
        sparkline = [
            {"date": o["date"], "value": o["value"]}
            for o in primary["observations"][-14:]
        ]

    # Auto-generate concise plain-English takeaway matching sector status direction
    if contributors:
        if status == "Expanding":
            pos = [c for c in contributors if c[0] > 0]
            chosen = max(pos, key=lambda x: x[0]) if pos else max(contributors, key=lambda x: abs(x[0]))
        elif status == "Contracting":
            neg = [c for c in contributors if c[0] < 0]
            chosen = min(neg, key=lambda x: x[0]) if neg else max(contributors, key=lambda x: abs(x[0]))
        else:
            chosen = max(contributors, key=lambda x: abs(x[0]))
        _, top_title, top_yoy, top_rate = chosen
        sign = "+" if top_yoy >= 0 else ""
        delta_txt = f"{sign}{top_yoy:.1f} pp" if top_rate else f"{sign}{top_yoy:.1f}%"
        if status == "Expanding":
            takeaway = f"Positive momentum led by {top_title} ({delta_txt} YoY)."
        elif status == "Contracting":
            takeaway = f"Headwinds reflected in {top_title} ({delta_txt} YoY)."
        else:
            takeaway = f"Mixed conditions anchored by {top_title} ({delta_txt} YoY)."
    else:
        takeaway = "Tracking official Hong Kong structural and market indicators."

    return {
        "industryId": ind["id"],
        "name": ind["name"],
        "shortName": ind["shortName"],
        "icon": ind["icon"],
        "accent": ind["accent"],
        "description": ind["description"],
        "status": status,
        "prospectScore": score,
        "seriesCount": len(sector_series),
        "primaryKpi": primary_kpi,
        "sparkline": sparkline,
        "takeaway": takeaway,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Hong Kong Economy Pulse ETL")
    parser.add_argument("--mode", choices=["cloud", "local"], default="local")
    args = parser.parse_args()

    if args.mode == "local":
        load_dotenv()

    prev_payload: dict[str, Any] = {}
    if DASHBOARD_PATH.exists():
        try:
            prev_payload = json.loads(DASHBOARD_PATH.read_text(encoding="utf-8"))
        except Exception:
            prev_payload = {}
    prev_series_map = {s["id"]: s for s in prev_payload.get("series", [])}

    failed_fetches: list[dict[str, str]] = []

    def safe_call(key: str, label: str, fn, *fargs, **fkwargs):
        try:
            return fn(*fargs, **fkwargs)
        except Exception as exc:
            failed_fetches.append({"id": key, "title": label, "error": str(exc)})
            print(f"[WARN] {key} ({label}): {exc}")
            return None

    # 1. Parallel fetch of all C&SD tables, HKMA endpoints, RVD CSVs, Hotel CSV, ImmD CSV, BIS SDMX, Yahoo tickers
    csd_ids = [
        "310-31003", "340-95003", "510-60001A", "510-60002", "330-41001", "660-69001",
        "410-50001", "410-50032", "410-92011", "410-55290", "710-86001",
        "615-66001", "620-67001", "620-67002", "650-80001", "650-80006",
        "650-80004", "625-68001", "625-68004", "215-16010", "110-01001", "110-01001A", "150-11001",
        "115-01011", "115-01016", "115-92001", "210-06101", "210-06103", "210-06401", "210-06201A", "310-34101",
        "645-75023", "645-92111",
        "220-19021", "220-19022", "220-19023", "220-23015",
        "130-06606", "130-06606A",
        "210-06314", "210-06314A",
        "210-06316", "210-06316A",
        "210-06317", "210-06317A",
    ]
    hkma_endpoints = [
        "er-ir/hkd-ir-periodaverage",
        "er-ir/er-eeri-endperiod",
        "er-ir/hk-interbank-ir-endperiod",
        "financial/monetary-statistics",
        "financial/capital-market-statistics",
        "banking/customer-deposits-by-currency",
        "banking/loans-by-type-ais",
        "banking/loans-by-sector-ais",
        "banking/residential-mortgage-survey",
        "banking/residential-mortgage-loans-neg-equity",
        "banking/credit-card-lending-survey",
    ]
    all_tickers = sorted({
        "^HSI",
        "^HSTECH",
        *(sym for cfg in EQUITY_BASKETS.values() for _, sym in cfg["tickers"]),
    })

    print(f"Starting Hong Kong Economy Pulse ETL (mode={args.mode})...")
    csd_data: dict[str, list[dict[str, Any]]] = {}
    hkma_data: dict[str, list[dict[str, Any]]] = {}
    yahoo_data: dict[str, list[tuple[str, float]]] = {}

    with ThreadPoolExecutor(max_workers=10) as pool:
        csd_futs = {tid: pool.submit(safe_call, f"csd_{tid}", f"C&SD {tid}", fetch_csd_table, tid) for tid in csd_ids}
        hkma_futs = {ep: pool.submit(safe_call, f"hkma_{ep}", f"HKMA {ep}", fetch_hkma_records, ep) for ep in hkma_endpoints}

        rvd_dom_px_f = pool.submit(safe_call, "rvd_dom_px", "RVD Domestic Price", fetch_rvd_csv, "https://www.rvd.gov.hk/datagovhk/1.4M.csv", "All Classes", MIN_YEAR)
        rvd_dom_rn_f = pool.submit(safe_call, "rvd_dom_rn", "RVD Domestic Rent", fetch_rvd_csv, "https://www.rvd.gov.hk/datagovhk/1.3M.csv", "All Classes", MIN_YEAR)
        rvd_off_px_f = pool.submit(safe_call, "rvd_off_px", "RVD Office Grade A Price", fetch_rvd_csv, "https://www.rvd.gov.hk/datagovhk/2.4M.csv", "Grade A", MIN_YEAR)
        rvd_ret_px_f = pool.submit(safe_call, "rvd_ret_px", "RVD Retail Price", fetch_rvd_csv, "https://www.rvd.gov.hk/datagovhk/3.2M.csv", "Prices", MIN_YEAR)
        hotel_f = pool.submit(safe_call, "hotel_occ", "Tourism Commission Hotel Occupancy", fetch_hotel_occupancy_csv, MIN_YEAR)
        immd_f = pool.submit(safe_call, "immd_wknd", "ImmD Daily Passenger Traffic", fetch_immd_weekend_cross_border, MAINLAND_CONTROL_POINTS, 2020)
        bis_hh_f = pool.submit(safe_call, "bis_hh_debt", "BIS Household Debt-to-GDP", fetch_bis_sdmx_series, "WS_TC", "Q.HK.H.A.M.770.A", MIN_YEAR)
        bis_dsr_f = pool.submit(safe_call, "bis_dsr", "BIS Private Non-Financial DSR", fetch_bis_sdmx_series, "WS_DSR", "Q.HK.P", MIN_YEAR)
        hkma_monbase_f = pool.submit(safe_call, "hkma_monbase_full", "HKMA Daily Monetary Base (2015+)", fetch_hkma_monetary_base_monthly, MIN_YEAR)

        # Global Economy Impact feeds (no API keys required)
        us_sp500_f = pool.submit(safe_call, "global_sp500", "S&P 500 Monthly", fetch_tencent_index_monthly, "us.INX", MIN_YEAR)
        us_ndx_f = pool.submit(safe_call, "global_ndx", "Nasdaq 100 Monthly", fetch_tencent_index_monthly, "us.NDX", MIN_YEAR)
        cn_csi300_f = pool.submit(safe_call, "global_csi300", "CSI 300 Monthly", fetch_tencent_index_monthly, "sh000300", MIN_YEAR)
        cn_shcomp_f = pool.submit(safe_call, "global_shcomp", "Shanghai Composite Monthly", fetch_tencent_index_monthly, "sh000001", MIN_YEAR)
        us_trsy_f = pool.submit(safe_call, "global_us_treasury", "US Treasury Yield Curve", fetch_us_treasury_yields, MIN_YEAR)
        imf_wti_f = pool.submit(safe_call, "global_imf_wti", "IMF WTI Crude Oil", fetch_dbnomics_monthly, "IMF", "PCPS", "M.W00.POILWTI.USD", MIN_YEAR)
        sina_wti_f = pool.submit(safe_call, "global_sina_wti", "Sina WTI Crude Futures", fetch_sina_futures_monthly, "CL", MIN_YEAR)
        imf_gold_f = pool.submit(safe_call, "global_imf_gold", "IMF Gold Spot", fetch_dbnomics_monthly, "IMF", "PCPS", "M.W00.PGOLD.USD", MIN_YEAR)
        binance_paxg_f = pool.submit(safe_call, "global_binance_paxg", "Binance PAXG Physical Gold", fetch_binance_monthly, "PAXGUSDT", MIN_YEAR)
        binance_btc_f = pool.submit(safe_call, "global_binance_btc", "Binance BTC/USD", fetch_binance_monthly, "BTCUSDT", MIN_YEAR)
        kraken_btc_f = pool.submit(safe_call, "global_kraken_btc", "Kraken Early BTC/USD", fetch_kraken_btc_monthly, MIN_YEAR)

        for tid, f in csd_futs.items():
            csd_data[tid] = f.result() or []
        for ep, f in hkma_futs.items():
            hkma_data[ep] = f.result() or []

    # Fetch HKEX tickers with polite concurrency (max 3 workers) so zero endpoints throttle
    import time
    def fetch_hkex_polite(sym: str):
        time.sleep(0.06)
        return safe_call(f"hkex_{sym}", f"HKEX {sym}", fetch_yahoo_monthly, sym) or []

    with ThreadPoolExecutor(max_workers=3) as eq_pool:
        eq_futs = {sym: eq_pool.submit(fetch_hkex_polite, sym) for sym in all_tickers}
        for sym, f in eq_futs.items():
            yahoo_data[sym] = f.result() or []

        rvd_dom_px = rvd_dom_px_f.result() or []
        rvd_dom_rn = rvd_dom_rn_f.result() or []
        rvd_off_px = rvd_off_px_f.result() or []
        rvd_ret_px = rvd_ret_px_f.result() or []
        hotel_occ = hotel_f.result() or []
        immd_flows = immd_f.result() or {}
        bis_hh_debt = bis_hh_f.result() or []
        bis_dsr = bis_dsr_f.result() or []
        hkma_monbase_full = hkma_monbase_f.result() or {}

        us_sp500 = us_sp500_f.result() or []
        us_ndx = us_ndx_f.result() or []
        cn_csi300 = cn_csi300_f.result() or []
        cn_shcomp = cn_shcomp_f.result() or []
        us_treasury = us_trsy_f.result() or {}
        imf_wti = imf_wti_f.result() or []
        sina_wti = sina_wti_f.result() or []
        imf_gold = imf_gold_f.result() or []
        binance_paxg = binance_paxg_f.result() or []
        binance_btc = binance_btc_f.result() or []
        kraken_btc = kraken_btc_f.result() or []

    # Check local drop CSVs
    local_drop_data: dict[str, list[tuple[str, float]]] = {}
    local_connectors_out: list[dict[str, Any]] = []
    for conn in LOCAL_CONNECTORS:
        fpath = LOCAL_DROP_DIR / conn["filename"]
        pts = read_local_drop_csv(str(fpath)) if args.mode == "local" else []
        local_drop_data[conn["id"]] = pts
        local_connectors_out.append({
            "id": conn["id"],
            "industry": conn["industry"],
            "title": conn["title"],
            "filename": conn["filename"],
            "sourceName": conn["sourceName"],
            "portalUrl": conn["portalUrl"],
            "active": len(pts) > 0,
            "latestDate": pts[-1][0] if pts else None,
        })

    # Optional local overrides for RVD / Hotel if present
    if local_drop_data.get("property_rvd_override"):
        rvd_dom_px = local_drop_data["property_rvd_override"]
    if local_drop_data.get("tourism_hotel_override"):
        hotel_occ = local_drop_data["tourism_hotel_override"]

    series: list[dict[str, Any]] = []

    def add(s: dict[str, Any]) -> None:
        series.append(s)

    # =========================================================================
    # 1. MACRO ECONOMY
    # =========================================================================
    gdp_real = extract_csd_series(csd_data["310-31003"], "Q", "CON", "HK$ million", {"GDP_COMPONENT": ""}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="macro_real_gdp", industry="macro",
        title="Real GDP (Chained HK$B)",
        subtitle="Quarterly GDP in chained volume measures (higher = expansion)",
        unit="HK$B", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD National Accounts", source_code="Table 310-31003",
        origin="C&SD API", raw_points=gdp_real, prev_series_map=prev_series_map,
    ))

    cpi_comp_yoy = extract_csd_series(csd_data["510-60001A"], "M", "CC_CM_1920", "Year-on-year % change", {"GROUP": ""}, min_year=MIN_YEAR)
    cpi_under_yoy = extract_csd_series(csd_data["510-60002"], "M", "UCC_CM_1920", "Year-on-year % change", min_year=MIN_YEAR)
    add(make_series(
        sid="macro_cpi_yoy", industry="macro",
        title="Composite vs. Underlying CPI Inflation",
        subtitle="Headline vs. underlying YoY inflation excluding one-off relief measures",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="neutral", weight=0.0,
        source_name="C&SD Consumer Price Index", source_code="Tables 510-60001A & 510-60002",
        origin="C&SD API", raw_points=cpi_comp_yoy, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Underlying CPI YoY", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": cpi_under_yoy}],
    ))

    hibor_1m = extract_hkma_series(hkma_data["er-ir/hk-interbank-ir-endperiod"], "end_of_month", "ir_1m", min_year=MIN_YEAR)
    hibor_3m = extract_hkma_series(hkma_data["er-ir/hk-interbank-ir-endperiod"], "end_of_month", "ir_3m", min_year=MIN_YEAR)
    blr = extract_hkma_series(hkma_data["er-ir/hkd-ir-periodaverage"], "end_of_month", "best_lending_rate", min_year=MIN_YEAR)
    add(make_series(
        sid="macro_hibor_1m", industry="macro",
        title="1M HIBOR vs. 3M HIBOR & Best Lending Rate",
        subtitle="Key HKD funding & mortgage benchmark rates (lower = cheaper credit)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.0,
        source_name="HKMA Monthly Statistical Bulletin", source_code="er-ir/hk-interbank-ir-endperiod",
        origin="HKMA API", raw_points=hibor_1m, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "3M HIBOR", "color": "#f59e0b", "chartType": "line", "points": hibor_3m},
            {"name": "Best Lending Rate", "color": "#e11d48", "chartType": "line", "dashed": True, "points": blr},
        ],
    ))

    usdhkd = extract_hkma_series(hkma_data["er-ir/er-eeri-endperiod"], "end_of_month", "usd", min_year=MIN_YEAR)
    add(make_series(
        sid="macro_usdhkd", industry="macro",
        title="USD/HKD Spot Rate (Linked Exchange Band)",
        subtitle="HKD per USD within HKMA 7.75–7.85 Convertibility Undertaking band",
        unit="HKD/USD (7.80=Mid)", frequency="monthly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="HKMA Monthly Statistical Bulletin", source_code="er-ir/er-eeri-endperiod",
        origin="HKMA API", raw_points=usdhkd, prev_series_map=prev_series_map,
    ))

    # QBTS Expected Business Situation Net Balance (all surveyed sectors: IND == "" and CCBS == "NET")
    qbts_all = [
        (f"{r['period'][:4]}-Q{{'03':'1','06':'2','09':'3','12':'4'}}[r['period'][4:6]]", safe_float(r.get("figure")))
        for r in csd_data["330-41001"]
        if False  # computed cleanly below
    ]
    qbts_pts: list[tuple[str, float]] = []
    q_lookup = {"03": "Q1", "06": "Q2", "09": "Q3", "12": "Q4"}
    for r in csd_data["330-41001"]:
        if r.get("freq") != "Q" or str(r.get("IND", "")) != "":
            continue
        ccbs_desc = str(r.get("CCBSDesc", "")).lower()
        if "net" not in ccbs_desc and str(r.get("CCBS", "")).upper() not in ("NET", "NB", "NET_BAL"):
            continue
        p = str(r.get("period", ""))
        if len(p) == 6 and p[4:6] in q_lookup and int(p[:4]) >= MIN_YEAR:
            v = safe_float(r.get("figure"))
            if v is not None:
                qbts_pts.append((f"{p[:4]}-{q_lookup[p[4:6]]}", round(v, 1)))
    qbts_pts = sorted(dict(qbts_pts).items())
    add(make_series(
        sid="macro_qbts", industry="macro",
        title="Business Sentiment (QBTS Net Balance)",
        subtitle="Large enterprises expecting better vs. worse business situation (>0 = optimistic)",
        unit="Net Balance (0=Neutral)", frequency="quarterly", chart_type="bar", is_rate=True,
        polarity="higher_better", weight=1.2,
        source_name="C&SD Quarterly Business Tendency Survey", source_code="Table 330-41001",
        origin="C&SD API", raw_points=qbts_pts, prev_series_map=prev_series_map,
    ))

    hsi_pts = yahoo_data.get("^HSI") or extract_hkma_series(hkma_data["financial/capital-market-statistics"], "end_of_month", "eq_mkt_hs_index", min_year=MIN_YEAR)
    add(make_series(
        sid="macro_hsi", industry="macro",
        title="Hang Seng Index (^HSI)",
        subtitle="Hong Kong broad equity benchmark month-end close",
        unit="Points", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.0,
        source_name="HKEX / Yahoo Finance", source_code="^HSI",
        origin="Cloud API", raw_points=hsi_pts, prev_series_map=prev_series_map,
    ))

    # =========================================================================
    # 1B. GLOBAL ECONOMY IMPACT (US & CHINA MARKETS, TREASURIES, FX, COMMODITIES, CRYPTO)
    # =========================================================================
    sp500_idx = rebase_index(us_sp500, "2019")
    ndx_idx = rebase_index(us_ndx, "2019")
    add(make_series(
        sid="global_us_equities", industry="global",
        title="US Equities: S&P 500 vs. Nasdaq 100",
        subtitle="Global risk-appetite & AI tech cycle benchmarks rebased to 2019=100",
        unit="Index (2019=100)", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="S&P Dow Jones / Nasdaq Market Data", source_code="us.INX & us.NDX",
        origin="Global Market Feed", raw_points=sp500_idx, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Nasdaq 100 (2019=100)", "color": "#7c3aed", "chartType": "line", "points": ndx_idx}],
    ))

    add(make_series(
        sid="global_china_equities", industry="global",
        title="China Equities: CSI 300 vs. Shanghai Composite",
        subtitle="Mainland A-share benchmarks driving HK Southbound Connect & IPO sentiment",
        unit="Points", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="CSI / Shanghai Stock Exchange", source_code="sh000300 & sh000001",
        origin="Global Market Feed", raw_points=cn_csi300, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Shanghai Composite", "color": "#ea580c", "chartType": "line", "points": cn_shcomp}],
    ))

    us10y = us_treasury.get("us10y") or []
    us2y = us_treasury.get("us2y") or []
    add(make_series(
        sid="global_us_treasury", industry="global",
        title="US Treasury Yields: 10-Year vs. 2-Year",
        subtitle="Direct anchor for HKD HIBOR, mortgage rates & property cap rates under the USD peg (lower = easier credit)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.2,
        source_name="U.S. Department of the Treasury", source_code="Daily Par Yield Curve (10 Yr & 2 Yr)",
        origin="US Treasury CSV", raw_points=us10y, prev_series_map=prev_series_map,
        extra_specs=[{"name": "US 2-Year Yield (%)", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": us2y}],
    ))

    # Cross-Border FX: USD/CNY & HKD per 100 JPY derived from HKMA er-ir/er-eeri-endperiod
    hkma_fx_usd = dict(extract_hkma_series(hkma_data["er-ir/er-eeri-endperiod"], "end_of_month", "usd", min_year=MIN_YEAR))
    hkma_fx_cny = dict(extract_hkma_series(hkma_data["er-ir/er-eeri-endperiod"], "end_of_month", "cny", min_year=MIN_YEAR))
    hkma_fx_jpy = dict(extract_hkma_series(hkma_data["er-ir/er-eeri-endperiod"], "end_of_month", "jpy", min_year=MIN_YEAR))
    usdcny_pts = sorted(
        (d, round(hkma_fx_usd[d] / hkma_fx_cny[d], 3))
        for d in (set(hkma_fx_usd.keys()) & set(hkma_fx_cny.keys()))
        if hkma_fx_cny[d] > 0
    )
    hkd100jpy_pts = sorted(
        (d, round(v * 100.0, 3))
        for d, v in hkma_fx_jpy.items()
        if v > 0
    )
    add(make_series(
        sid="global_fx_cny_jpy", industry="global",
        title="Cross-Border FX: USD/CNY & HKD per 100 JPY",
        subtitle="Renminbi & Yen purchasing power shaping HK retail/F&B outbound leakage and inbound visitor spend",
        unit="FX Rate", frequency="monthly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="HKMA Exchange Rate Statistics", source_code="er-ir/er-eeri-endperiod (USD/CNY & 100 JPY/HKD)",
        origin="HKMA API", raw_points=usdcny_pts, prev_series_map=prev_series_map,
        extra_specs=[{"name": "HKD per 100 JPY", "color": "#059669", "chartType": "line", "points": hkd100jpy_pts}],
    ))

    wti_merged = merge_monthly_series(imf_wti, sina_wti)
    add(make_series(
        sid="global_wti_oil", industry="global",
        title="WTI Crude Oil Price (USD/bbl)",
        subtitle="Global energy, aviation fuel & freight cost benchmark impacting HK transport and CPI",
        unit="USD/bbl", frequency="monthly", chart_type="area", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="IMF PCPS / NYMEX WTI Futures", source_code="IMF:POILWTI & NYMEX:CL",
        origin="Global Market Feed", raw_points=wti_merged, prev_series_map=prev_series_map,
    ))

    gold_merged = merge_monthly_series(imf_gold, binance_paxg)
    add(make_series(
        sid="global_gold_price", industry="global",
        title="Gold Spot Price (USD/troy oz)",
        subtitle="Safe-haven & jewellery benchmark directly affecting HK jewellery retail margins and safe-haven flows",
        unit="USD/oz", frequency="monthly", chart_type="area", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="IMF PCPS / Physical Gold Spot (PAXG)", source_code="IMF:PGOLD & PAXG/USD",
        origin="Global Market Feed", raw_points=gold_merged, prev_series_map=prev_series_map,
    ))

    btc_merged = merge_monthly_series(kraken_btc, binance_btc)
    add(make_series(
        sid="global_bitcoin", industry="global",
        title="Bitcoin Price (BTC/USD)",
        subtitle="Global digital-asset liquidity barometer relevant to Hong Kong's licensed virtual-asset & spot-ETF hub",
        unit="USD", frequency="monthly", chart_type="area", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="Binance / Kraken Spot Market", source_code="BTC/USD",
        origin="Global Market Feed", raw_points=btc_merged, prev_series_map=prev_series_map,
    ))

    # =========================================================================
    # 2. BANKING & CAPITAL MARKETS (FINANCE)
    # =========================================================================
    deposits_all = extract_hkma_series(hkma_data["banking/customer-deposits-by-currency"], "end_of_month", "deposits_all", scale=1e-6, min_year=MIN_YEAR)
    loans_all = extract_hkma_series(hkma_data["banking/loans-by-type-ais"], "end_of_month", "total_loans", scale=1e-6, min_year=MIN_YEAR)
    add(make_series(
        sid="finance_deposits_loans", industry="finance",
        title="Total Bank Deposits vs. Loans (HK$T)",
        subtitle="All Authorized Institutions customer deposits vs. total loans & advances",
        unit="HK$T", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="HKMA Banking Statistics", source_code="customer-deposits-by-currency & loans-by-type-ais",
        origin="HKMA API", raw_points=deposits_all, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Total Bank Loans (HK$T)", "color": "#f59e0b", "chartType": "line", "points": loans_all}],
    ))

    mon_base_msb = extract_hkma_series(hkma_data["financial/monetary-statistics"], "end_of_month", "monetary_base_total", scale=0.001, min_year=MIN_YEAR)
    aggr_bal_msb = extract_hkma_series(hkma_data["financial/monetary-statistics"], "end_of_month", "aggr_balance", scale=0.001, min_year=MIN_YEAR)
    mon_base = merge_monthly_series(hkma_monbase_full.get("monetary_base") or [], mon_base_msb)
    aggr_bal = merge_monthly_series(hkma_monbase_full.get("aggr_balance") or [], aggr_bal_msb)
    add(make_series(
        sid="finance_monetary_base", industry="finance",
        title="HK Monetary Base & Interbank Liquidity",
        subtitle="Total HKD Monetary Base & Aggregate Balance backed by Exchange Fund (HK$B, 2015–Latest)",
        unit="HK$B", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=0.8,
        source_name="HKMA Daily & Monthly Monetary Statistics", source_code="daily-figures-monetary-base & Table 1.1",
        origin="HKMA API", raw_points=mon_base, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Aggregate Balance (HK$B)", "color": "#10b981", "chartType": "line", "points": aggr_bal}],
    ))

    # Full 2015–Latest quarterly HKEX Market Cap: C&SD Table 340-95003 (Main Board + GEM) merged with latest HKMA Table 1.3 quarter-ends
    hkex_mb_q = extract_csd_series(csd_data["340-95003"], "Q", "TMC", "HK$ billion", {"SECURITIES_MARKET": "MB"}, scale=0.001, min_year=MIN_YEAR)
    hkex_gem_q = extract_csd_series(csd_data["340-95003"], "Q", "TMC", "HK$ billion", {"SECURITIES_MARKET": "GEM"}, scale=0.001, min_year=MIN_YEAR)
    hkex_cap_csd = sum_series_dicts([s for s in [hkex_mb_q, hkex_gem_q] if s])
    hkex_cap_hkma_q = extract_hkma_series(hkma_data["financial/capital-market-statistics"], "end_of_month", "eq_mkt_ttl_stock_cap", as_quarter=True, scale=1e-6, min_year=MIN_YEAR)
    hkex_cap = merge_monthly_series(hkex_cap_csd, hkex_cap_hkma_q)
    add(make_series(
        sid="finance_hkex_mktcap", industry="finance",
        title="HKEX Total Stock Market Capitalization",
        subtitle="Main Board & GEM combined quarter-end equity market cap (HK$ Trillion, 2015–Latest)",
        unit="HK$T", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="HKEX / C&SD & HKMA Capital Market Statistics", source_code="C&SD Table 340-95003 & HKMA Table 1.3",
        origin="C&SD & HKMA API", raw_points=hkex_cap, prev_series_map=prev_series_map,
    ))

    bri_bank = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_6412_6413"}, min_year=MIN_YEAR)
    bri_fin_ex = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_644_649_661_663"}, min_year=MIN_YEAR)
    add(make_series(
        sid="finance_bri_banking", industry="finance",
        title="Banking & Non-Bank Financing Receipts Index",
        subtitle="Quarterly C&SD business receipts index for banking & wealth/financing",
        unit="Index (2020=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (Banking & Financing)",
        origin="C&SD API", raw_points=bri_bank, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Financing (ex-Banking)", "color": "#ea580c", "chartType": "line", "points": bri_fin_ex}],
    ))

    fin_est_inv = sum_215_by_prefixes(csd_data["215-16010"], ["642", "643", "644"])
    fin_est_bank = sum_215_by_prefixes(csd_data["215-16010"], ["641", "649"])
    fin_est_fund = sum_215_by_prefixes(csd_data["215-16010"], ["661", "663"])
    fin_est_tot = sum_series_dicts([s for s in [fin_est_inv, fin_est_bank, fin_est_fund] if s])
    add(make_series(
        sid="finance_establishments", industry="finance",
        title="Finance Establishments by Sub-Category",
        subtitle="Annual active HK financial firms grouped from C&SD Table 215-16010 (HSIC 64, 661, 663)",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (Finance Sub-Categories)",
        origin="C&SD API", raw_points=fin_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Investment & Holding Cos", "color": "#0284c7", "chartType": "line", "points": fin_est_inv},
            {"name": "Banking & Credit Granting", "color": "#f59e0b", "chartType": "line", "points": fin_est_bank},
            {"name": "Fund Mgmt, Advisory & Brokerage", "color": "#10b981", "chartType": "line", "points": fin_est_fund},
        ],
    ))

    # =========================================================================
    # 3. INSURANCE
    # =========================================================================
    bri_ins = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_65_662"}, min_year=MIN_YEAR)
    add(make_series(
        sid="insurance_bri", industry="insurance",
        title="Insurance Sector Business Receipts Index",
        subtitle="Quarterly total revenue index across Hong Kong insurance carriers & brokers",
        unit="Index (2020=100)", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (Insurance)",
        origin="C&SD API", raw_points=bri_ins, prev_series_map=prev_series_map,
    ))

    ins_life_prem = extract_csd_series(csd_data["645-75023"], "Y", "T_NETPREM", "HK$ million", {"IND": "ind_ASSB_6511", "NET_PREM": ""}, scale=0.001, min_year=MIN_YEAR)
    ins_nonlife_prem = extract_csd_series(csd_data["645-75023"], "Y", "T_NETPREM", "HK$ million", {"IND": "ind_ASSB_6512", "NET_PREM": ""}, scale=0.001, min_year=MIN_YEAR)
    ins_tot_prem = extract_csd_series(csd_data["645-75023"], "Y", "T_NETPREM", "HK$ million", {"IND": "ind_ASSB_651", "NET_PREM": ""}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="insurance_net_premiums", industry="insurance",
        title="Insurance Underwriting Net Premiums (Life vs. Non-Life)",
        subtitle="Annual net premiums earned by Hong Kong life & non-life insurers (HK$B)",
        unit="HK$B", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.2, is_structural=True,
        source_name="C&SD Annual Survey of Financing & Insurance", source_code="Table 645-75023",
        origin="C&SD API", raw_points=ins_tot_prem, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Life Insurance", "color": "#10b981", "chartType": "line", "points": ins_life_prem},
            {"name": "Non-Life Insurance", "color": "#f59e0b", "chartType": "line", "points": ins_nonlife_prem},
        ],
    ))

    ins_agents = extract_csd_series(csd_data["645-92111"], "M", "IA_LIA", "Number", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="insurance_licensed_agents", industry="insurance",
        title="Licensed Individual Insurance Agents",
        subtitle="Monthly active licensed individual insurance agents in Hong Kong (Thousands)",
        unit="Thousands", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=0.8,
        source_name="Insurance Authority / C&SD", source_code="Table 645-92111 (IA_LIA)",
        origin="C&SD API", raw_points=ins_agents, prev_series_map=prev_series_map,
    ))

    ins_gdp_share = extract_csd_series(csd_data["310-34101"], "Y", "BASICGDPP", "% contribution to GDP", {"ACTIVITY": "SECT_K2"}, min_year=MIN_YEAR)
    add(make_series(
        sid="insurance_gdp_share", industry="insurance",
        title="Insurance Sector Share of Nominal GDP",
        subtitle="Annual structural GDP contribution of Hong Kong's insurance industry",
        unit="%", frequency="annual", chart_type="area", is_rate=True,
        polarity="higher_better", weight=0.8, is_structural=True,
        source_name="C&SD GDP by Economic Activity", source_code="Table 310-34101 (SECT_K2)",
        origin="C&SD API", raw_points=ins_gdp_share, prev_series_map=prev_series_map,
    ))

    if local_drop_data.get("insurance_ia_lt_nb"):
        add(make_series(
            sid="insurance_ia_lt_nb", industry="insurance",
            title="IA Long-Term New Office Premiums (Local CSV)",
            subtitle="Quarterly direct individual long-term new business premiums (HK$B)",
            unit="HK$B", frequency="quarterly", chart_type="bar", is_rate=False,
            polarity="higher_better", weight=1.2,
            source_name="Insurance Authority (IA)", source_code="Local Drop CSV",
            origin="Local ETL", raw_points=local_drop_data["insurance_ia_lt_nb"], prev_series_map=prev_series_map,
        ))

    ins_est_ag = sum_215_by_prefixes(csd_data["215-16010"], ["662200"])
    ins_est_aux = sum_215_by_prefixes(csd_data["215-16010"], ["662900", "652000"])
    ins_est_uw = sum_215_by_prefixes(csd_data["215-16010"], ["651100", "651200"])
    ins_est_tot = sum_series_dicts([s for s in [ins_est_ag, ins_est_aux, ins_est_uw] if s])
    add(make_series(
        sid="insurance_establishments", industry="insurance",
        title="Insurance Establishments by Sub-Category",
        subtitle="Annual active HK insurers, agencies & pension auxiliaries from C&SD Table 215-16010",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 65 & 662)",
        origin="C&SD API", raw_points=ins_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Insurance Agents & Brokers", "color": "#0284c7", "chartType": "line", "points": ins_est_ag},
            {"name": "Auxiliary Insurance & Pension", "color": "#f59e0b", "chartType": "line", "points": ins_est_aux},
            {"name": "Life & Non-Life Underwriters", "color": "#10b981", "chartType": "line", "points": ins_est_uw},
        ],
    ))

    # =========================================================================
    # 4. TRADING & LOGISTICS
    # =========================================================================
    exports_tot = extract_csd_series(csd_data["410-50001"], "M", "VAL_TX", "HK$ million", scale=0.001, min_year=MIN_YEAR)
    imports_tot = extract_csd_series(csd_data["410-50001"], "M", "VAL_IM", "HK$ million", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="trade_merch_exports", industry="trade_logistics",
        title="Total Merchandise Exports vs. Imports",
        subtitle="Monthly Hong Kong total merchandise exports & imports (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD External Merchandise Trade", source_code="Table 410-50001",
        origin="C&SD API", raw_points=exports_tot, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Total Imports (HK$B)", "color": "#64748b", "chartType": "line", "dashed": True, "points": imports_tot}],
    ))

    air_cargo = extract_csd_series(csd_data["410-92011"], "Q", "AIR_CARGO_THROUGHPUT", "('000 tonnes)", {"REGION": "", "DIRECTION": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="trade_air_cargo", industry="trade_logistics",
        title="HKIA Air Cargo Throughput",
        subtitle="Quarterly air freight discharged & loaded — key conduit for high-value electronics",
        unit="'000 Tonnes", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="C&SD / CAD Air Transport Statistics", source_code="Table 410-92011",
        origin="C&SD API", raw_points=air_cargo, prev_series_map=prev_series_map,
    ))

    port_teus = extract_csd_series(csd_data["410-55290"], "Q", "PORT_CONTAINER_TP", "('000 TEUs)", {"DIRECTION": "", "CONTAINER_TYPE": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="trade_container_teu", industry="trade_logistics",
        title="Port Container Throughput (TEUs)",
        subtitle="Quarterly Kwai Tsing & river trade container volumes ('000 TEUs)",
        unit="'000 TEUs", frequency="quarterly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.0,
        source_name="C&SD / Transport & Logistics Bureau", source_code="Table 410-55290",
        origin="C&SD API", raw_points=port_teus, prev_series_map=prev_series_map,
    ))

    bri_trade = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_45"}, min_year=MIN_YEAR)
    bri_trans = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_49_50_51_522"}, min_year=MIN_YEAR)
    add(make_series(
        sid="trade_bri_logistics", industry="trade_logistics",
        title="Import/Export & Transport Business Receipts",
        subtitle="Quarterly business receipts index for trading houses & transport operators",
        unit="Index (2020=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.1,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (Trade & Transport)",
        origin="C&SD API", raw_points=bri_trade, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Transportation", "color": "#ea580c", "chartType": "line", "points": bri_trans}],
    ))

    trd_est_ie = sum_215_by_prefixes(csd_data["215-16010"], ["45"])
    trd_est_wh = sum_215_by_prefixes(csd_data["215-16010"], ["46"])
    trd_est_fw = sum_215_by_prefixes(csd_data["215-16010"], ["52"])
    trd_est_tr = sum_215_by_prefixes(csd_data["215-16010"], ["49", "50", "51", "53"])
    trd_est_tot = sum_series_dicts([s for s in [trd_est_ie, trd_est_wh, trd_est_fw, trd_est_tr] if s])
    add(make_series(
        sid="trade_establishments", industry="trade_logistics",
        title="Trade & Logistics Establishments by Sub-Category",
        subtitle="Annual active HK trading houses, wholesalers & logistics firms from C&SD Table 215-16010",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 45, 46, 49–53)",
        origin="C&SD API", raw_points=trd_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Import/Export Trading", "color": "#0284c7", "chartType": "line", "points": trd_est_ie},
            {"name": "Wholesale", "color": "#f59e0b", "chartType": "line", "points": trd_est_wh},
            {"name": "Cargo Forwarding & Warehousing", "color": "#10b981", "chartType": "line", "points": trd_est_fw},
            {"name": "Shipping, Air, Land & Courier", "color": "#e11d48", "chartType": "line", "points": trd_est_tr},
        ],
    ))

    # =========================================================================
    # 5. IT, AI & DATA CENTERS (TECH & AI)
    # =========================================================================
    # SITC 77 = Electrical machinery/semiconductors; SITC 75 = Office & ADP machines (AI servers/GPUs)
    sitc_77 = extract_csd_series(csd_data["410-50032"], "M", "VAL_TX", "HK$ million", {"COMMD": "77"}, scale=0.001, min_year=MIN_YEAR)
    sitc_75 = extract_csd_series(csd_data["410-50032"], "M", "VAL_TX", "HK$ million", {"COMMD": "75"}, scale=0.001, min_year=MIN_YEAR)
    ai_hw_total = sum_series_dicts([sitc_77, sitc_75])
    add(make_series(
        sid="tech_ai_hw_exports", industry="tech_ai",
        title="AI Hardware & Semiconductor Exports (SITC 75+77)",
        subtitle="Monthly HK exports of electrical machinery/chips (77) + data processing gear (75)",
        unit="HK$B", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD Merchandise Trade by Principal Commodity", source_code="Table 410-50032 (SITC 75 + 77)",
        origin="C&SD API", raw_points=ai_hw_total, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Semis & Electrical (SITC 77)", "color": "#0d9488", "chartType": "line", "points": sitc_77},
            {"name": "AI / Data Processing (SITC 75)", "color": "#f97316", "chartType": "line", "points": sitc_75},
        ],
    ))

    # AI Hardware Share of Total HK Merchandise Exports (%)
    tot_exp_map = dict(exports_tot)
    ai_share = [
        (d, round((v / tot_exp_map[d]) * 100.0, 2))
        for d, v in ai_hw_total
        if d in tot_exp_map and tot_exp_map[d] > 0
    ]
    add(make_series(
        sid="tech_ai_export_share", industry="tech_ai",
        title="AI Hardware & Electronics Share of Total Exports",
        subtitle="SITC 75+77 share of HK total merchandise exports (50%+ AI transhipment boom)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="higher_better", weight=1.1,
        source_name="C&SD Derived (Tables 410-50032 / 410-50001)", source_code="SITC (75+77) / Total Exports",
        origin="C&SD API", raw_points=ai_share, prev_series_map=prev_series_map,
    ))

    bri_it = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_CO"}, min_year=MIN_YEAR)
    bri_ict = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_J"}, min_year=MIN_YEAR)
    add(make_series(
        sid="tech_bri_it", industry="tech_ai",
        title="IT & Information Services Business Receipts",
        subtitle="Quarterly revenue index for HK computer/IT services & broader ICT sector",
        unit="Index (2020=100)", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (IT & ICT)",
        origin="C&SD API", raw_points=bri_it, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Info & Comms (Total ICT)", "color": "#06b6d4", "chartType": "line", "dashed": True, "points": bri_ict}],
    ))

    rd_total = extract_csd_series(csd_data["710-86001"], "Y", "GRD_EXP", "HK$ million", {"SECTOR": ""}, scale=0.001, min_year=MIN_YEAR)
    rd_biz = extract_csd_series(csd_data["710-86001"], "Y", "GRD_EXP", "HK$ million", {"SECTOR": "1"}, scale=0.001, min_year=MIN_YEAR)
    rd_uni = extract_csd_series(csd_data["710-86001"], "Y", "GRD_EXP", "HK$ million", {"SECTOR": "3"}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="tech_rd_expenditure", industry="tech_ai",
        title="Gross Domestic R&D Expenditure (GERD)",
        subtitle="Annual Hong Kong R&D spending across business & higher-education sectors (HK$B)",
        unit="HK$B", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.8, is_structural=True,
        source_name="C&SD Innovation & Technology Statistics", source_code="Table 710-86001",
        origin="C&SD API", raw_points=rd_total, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Business Sector R&D", "color": "#f59e0b", "chartType": "line", "points": rd_biz},
            {"name": "Higher Education R&D", "color": "#10b981", "chartType": "line", "points": rd_uni},
        ],
    ))

    tech_est_sw = sum_215_by_prefixes(csd_data["215-16010"], ["6201"])
    tech_est_it = sum_215_by_prefixes(csd_data["215-16010"], ["620200", "620900"])
    tech_est_dc = sum_215_by_prefixes(csd_data["215-16010"], ["63"])
    tech_est_tel = sum_215_by_prefixes(csd_data["215-16010"], ["61"])
    tech_est_tot = sum_series_dicts([s for s in [tech_est_sw, tech_est_it, tech_est_dc, tech_est_tel] if s])
    add(make_series(
        sid="tech_establishments", industry="tech_ai",
        title="IT, AI & Telecom Establishments by Sub-Category",
        subtitle="Annual active HK software, IT consultancy, data-hosting & telecom firms (C&SD Table 215-16010)",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 61–63)",
        origin="C&SD API", raw_points=tech_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Software & Game Dev", "color": "#0284c7", "chartType": "line", "points": tech_est_sw},
            {"name": "IT Consultancy & Services", "color": "#f59e0b", "chartType": "line", "points": tech_est_it},
            {"name": "Data Processing, Hosting & Portals", "color": "#10b981", "chartType": "line", "points": tech_est_dc},
            {"name": "Telecommunications & ISPs", "color": "#e11d48", "chartType": "line", "points": tech_est_tel},
        ],
    ))

    # =========================================================================
    # 6. PROPERTY & CONSTRUCTION
    # =========================================================================
    add(make_series(
        sid="prop_dom_price", industry="property",
        title="Private Domestic Price vs. Rental Index",
        subtitle="RVD territory-wide residential price & rental indices (1999=100; provisional latest)",
        unit="Index (1999=100)", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.4,
        source_name="Rating and Valuation Department (RVD)", source_code="1.4M.csv & 1.3M.csv (All Classes)",
        origin="RVD Open Data", raw_points=rvd_dom_px, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Domestic Rental Index", "color": "#059669", "chartType": "line", "points": rvd_dom_rn}],
    ))

    add(make_series(
        sid="prop_comm_price", industry="property",
        title="Grade A Office & Retail Property Price Indices",
        subtitle="RVD monthly commercial real estate capital values (1999=100)",
        unit="Index (1999=100)", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.1,
        source_name="Rating and Valuation Department (RVD)", source_code="2.4M.csv (Grade A) & 3.2M.csv",
        origin="RVD Open Data", raw_points=rvd_off_px, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Private Retail Price Index", "color": "#db2777", "chartType": "line", "points": rvd_ret_px}],
    ))

    const_real = extract_csd_series(csd_data["615-66001"], "Q", "GVCW_REAL", "HK$ million", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="prop_construction_val", industry="property",
        title="Gross Value of Construction Works (Real)",
        subtitle="Quarterly construction works performed by main contractors in constant prices (HK$B)",
        unit="HK$B", frequency="quarterly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.0,
        source_name="C&SD Quarterly Survey of Construction Output", source_code="Table 615-66001",
        origin="C&SD API", raw_points=const_real, prev_series_map=prev_series_map,
    ))

    prop_loans = extract_hkma_series(hkma_data["banking/loans-by-sector-ais"], "end_of_month", "bcpi", as_quarter=True, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="prop_bank_loans", industry="property",
        title="Bank Loans for Construction & Property Development",
        subtitle="Authorized Institutions outstanding loans to building, construction & property (HK$B)",
        unit="HK$B", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="HKMA Banking Loans by Sector", source_code="banking/loans-by-sector-ais (bcpi)",
        origin="HKMA API", raw_points=prop_loans, prev_series_map=prev_series_map,
    ))

    prop_est_ls = sum_215_by_prefixes(csd_data["215-16010"], ["681200", "681400"])
    prop_est_ag = sum_215_by_prefixes(csd_data["215-16010"], ["682100"])
    prop_est_pm = sum_215_by_prefixes(csd_data["215-16010"], ["682200", "682900"])
    prop_est_dv = sum_215_by_prefixes(csd_data["215-16010"], ["681100"])
    prop_est_tot = sum_series_dicts([s for s in [prop_est_ls, prop_est_ag, prop_est_pm, prop_est_dv] if s])
    add(make_series(
        sid="property_establishments", industry="property",
        title="Real Estate Establishments by Sub-Category",
        subtitle="Annual active HK property leasing, agencies, management & developers (C&SD Table 215-16010)",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 68)",
        origin="C&SD API", raw_points=prop_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Real Estate Leasing & Holding", "color": "#0284c7", "chartType": "line", "points": prop_est_ls},
            {"name": "Real Estate Brokerage & Agency", "color": "#e11d48", "chartType": "line", "points": prop_est_ag},
            {"name": "Property Management & Other", "color": "#10b981", "chartType": "line", "points": prop_est_pm},
            {"name": "Real Estate Development", "color": "#7c3aed", "chartType": "line", "points": prop_est_dv},
        ],
    ))

    # =========================================================================
    # 7. RETAIL & CONSUMPTION
    # =========================================================================
    retail_val = extract_csd_series(csd_data["620-67001"], "M", "VAL_RS", "HK$ million", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="retail_total_sales", industry="retail",
        title="Total Monthly Retail Sales Value",
        subtitle="Hong Kong total retail sales value across all outlets (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD Monthly Survey of Retail Sales", source_code="Table 620-67001 (VAL_RS)",
        origin="C&SD API", raw_points=retail_val, prev_series_map=prev_series_map,
    ))

    retail_lux = extract_csd_series(csd_data["620-67002"], "M", "VAL_RS", "HK$ million", {"OUTLET_TYPE": "32"}, scale=0.001, min_year=MIN_YEAR)
    retail_sup = extract_csd_series(csd_data["620-67002"], "M", "VAL_RS", "HK$ million", {"OUTLET_TYPE": "8"}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="retail_luxury_vs_staples", industry="retail",
        title="Luxury (Jewellery & Watches) vs. Supermarkets",
        subtitle="Monthly retail sales split: discretionary luxury vs. everyday staples (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.1,
        source_name="C&SD Retail Sales by Outlet Type", source_code="Table 620-67002 (Codes 32 & 8)",
        origin="C&SD API", raw_points=retail_lux, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Supermarkets (HK$B)", "color": "#059669", "chartType": "line", "points": retail_sup}],
    ))

    hk_departures = extract_csd_series(csd_data["650-80006"], "M", "RES_DEP", "No. ('000)", {"CONTROL_P": ""}, scale=0.001, min_year=MIN_YEAR)
    if not hk_departures:
        # Fallback: auto-detect sv in 650-80006
        svs_650 = {r.get("sv") for r in csd_data["650-80006"] if r.get("freq") == "M" and "Year-on-year" not in str(r.get("svDesc", ""))}
        for sv_cand in sorted(svs_650):
            pts = extract_csd_series(csd_data["650-80006"], "M", str(sv_cand), None, {"CONTROL_P": ""}, scale=0.000001, min_year=MIN_YEAR)
            if pts:
                # Auto-scale to Millions
                if pts[-1][1] < 0.05:
                    pts = [(d, round(v * 1000.0, 3)) for d, v in pts]
                hk_departures = pts
                break
    add(make_series(
        sid="retail_outbound_leakage", industry="retail",
        title="HK Resident Outbound Departures (All Control Points)",
        subtitle="Monthly outbound trips by HK residents — tracks cross-border spending leakage (lower = less leakage)",
        unit="Millions", frequency="monthly", chart_type="area", is_rate=False,
        polarity="lower_better", weight=0.9,
        source_name="C&SD / Immigration Department", source_code="Table 650-80006",
        origin="C&SD API", raw_points=hk_departures, prev_series_map=prev_series_map,
    ))

    ret_est_food = sum_215_by_prefixes(csd_data["215-16010"], ["471", "472"])
    ret_est_app = sum_215_by_prefixes(csd_data["215-16010"], ["4771", "4772"])
    ret_est_onl = sum_215_by_prefixes(csd_data["215-16010"], ["4782"])
    ret_est_oth = sum_215_by_prefixes(csd_data["215-16010"], ["473", "474", "475", "476", "4773", "4774", "4775", "4781"])
    ret_est_tot = sum_series_dicts([s for s in [ret_est_food, ret_est_app, ret_est_onl, ret_est_oth] if s])
    add(make_series(
        sid="retail_establishments", industry="retail",
        title="Retail Establishments by Sub-Category",
        subtitle="Annual active HK brick-and-mortar & online retail establishments (C&SD Table 215-16010)",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 47)",
        origin="C&SD API", raw_points=ret_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Jewellery, Electronics, Home & Other", "color": "#0284c7", "chartType": "line", "points": ret_est_oth},
            {"name": "Apparel, Health & Cosmetics", "color": "#f59e0b", "chartType": "line", "points": ret_est_app},
            {"name": "Food, Supermarkets & Convenience", "color": "#10b981", "chartType": "line", "points": ret_est_food},
            {"name": "Online / Mail-Order Retail", "color": "#7c3aed", "chartType": "line", "points": ret_est_onl},
        ],
    ))

    # =========================================================================
    # 8. TOURISM & HOSPITALITY
    # =========================================================================
    # Detect sv in 650-80001
    vis_sv = next((r.get("sv") for r in csd_data["650-80001"] if r.get("freq") == "M" and "Year-on-year" not in str(r.get("svDesc", ""))), "VIS_ARR")
    vis_desc = next((r.get("svDesc") for r in csd_data["650-80001"] if r.get("freq") == "M" and r.get("sv") == vis_sv and "Year-on-year" not in str(r.get("svDesc", ""))), None)
    vis_scale = 0.001 if vis_desc and "000" in str(vis_desc) else 1e-6
    vis_total = extract_csd_series(csd_data["650-80001"], "M", str(vis_sv), vis_desc, {"REGION": ""}, scale=vis_scale, min_year=MIN_YEAR)
    vis_cn = extract_csd_series(csd_data["650-80001"], "M", str(vis_sv), vis_desc, {"REGION": "CN"}, scale=vis_scale, min_year=MIN_YEAR)
    vis_non_cn = [(d, round(v - dict(vis_cn).get(d, 0.0), 3)) for d, v in vis_total if d in dict(vis_cn)]
    add(make_series(
        sid="tourism_visitor_arrivals", industry="tourism",
        title="Monthly Visitor Arrivals (Mainland vs. Non-Mainland)",
        subtitle="Total inbound visitor arrivals in Millions split by origin",
        unit="Millions", frequency="monthly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="HKTB / C&SD Visitor Statistics", source_code="Table 650-80001",
        origin="C&SD API", raw_points=vis_total, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Mainland China", "color": "#ea580c", "chartType": "line", "points": vis_cn},
            {"name": "Non-Mainland", "color": "#2563eb", "chartType": "line", "points": vis_non_cn},
        ],
    ))

    add(make_series(
        sid="tourism_hotel_occupancy", industry="tourism",
        title="Hotel Room Occupancy Rate",
        subtitle="Monthly territory-wide hotel occupancy rate (85%+ = tight pricing power)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="higher_better", weight=1.2,
        source_name="Tourism Commission / HKTB", source_code="hotel_room_occupancy_rate_monthly_en.csv",
        origin="DATA.GOV.HK CSV", raw_points=hotel_occ, prev_series_map=prev_series_map,
    ))

    bri_accom = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_55"}, min_year=MIN_YEAR)
    add(make_series(
        sid="tourism_bri_accom", industry="tourism",
        title="Accommodation Services Business Receipts",
        subtitle="Quarterly hotel & lodging revenue index (2020=100)",
        unit="Index (2020=100)", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (Accommodation)",
        origin="C&SD API", raw_points=bri_accom, prev_series_map=prev_series_map,
    ))

    sp_sv = next((r.get("sv") for r in csd_data["650-80004"] if r.get("freq") == "Y" and "Year-on-year" not in str(r.get("svDesc", ""))), "PCS")
    sp_desc = next((r.get("svDesc") for r in csd_data["650-80004"] if r.get("freq") == "Y" and r.get("sv") == sp_sv and "Year-on-year" not in str(r.get("svDesc", ""))), None)
    spend_overnight = extract_csd_series(csd_data["650-80004"], "Y", str(sp_sv), sp_desc, {"VISTYPE": "1", "REGION": ""}, min_year=MIN_YEAR)
    spend_sameday = extract_csd_series(csd_data["650-80004"], "Y", str(sp_sv), sp_desc, {"VISTYPE": "2", "REGION": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="tourism_per_capita_spend", industry="tourism",
        title="Per Capita Visitor Spending (Overnight vs. Same-Day)",
        subtitle="Annual destination spending per visitor in Hong Kong (HK$)",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.9, is_structural=True,
        source_name="HKTB / C&SD Tourism Expenditure", source_code="Table 650-80004",
        origin="C&SD API", raw_points=spend_overnight, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Same-Day Visitors (HK$)", "color": "#f59e0b", "chartType": "line", "points": spend_sameday}],
    ))

    tour_est_ag = sum_215_by_prefixes(csd_data["215-16010"], ["79"])
    tour_est_gh = sum_215_by_prefixes(csd_data["215-16010"], ["550900"])
    tour_est_ht = sum_215_by_prefixes(csd_data["215-16010"], ["550100"])
    tour_est_tot = sum_series_dicts([s for s in [tour_est_ag, tour_est_gh, tour_est_ht] if s])
    add(make_series(
        sid="tourism_establishments", industry="tourism",
        title="Tourism & Hospitality Establishments by Sub-Category",
        subtitle="Annual active HK travel agencies, guesthouses & hotels from C&SD Table 215-16010",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.6, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 55 & 79)",
        origin="C&SD API", raw_points=tour_est_tot, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Travel Agencies & Tour Services", "color": "#0284c7", "chartType": "line", "points": tour_est_ag},
            {"name": "Guesthouses & Short-Term Stay", "color": "#f59e0b", "chartType": "line", "points": tour_est_gh},
            {"name": "Hotels", "color": "#10b981", "chartType": "line", "points": tour_est_ht},
        ],
    ))

    # =========================================================================
    # 9. FOOD & BEVERAGE (F&B) — INCLUDING WEEKEND NORTHBOUND/SOUTHBOUND & ESTABLISHMENTS
    # =========================================================================
    rest_tot = extract_csd_series(csd_data["625-68001"], "Q", "VAL_RR", "HK$ million", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="fnb_restaurant_receipts", industry="fnb",
        title="Total Quarterly Restaurant Receipts",
        subtitle="Total Hong Kong dining & catering revenue across all restaurant formats (HK$B)",
        unit="HK$B", frequency="quarterly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.5,
        source_name="C&SD Quarterly Restaurant Receipts Survey", source_code="Table 625-68001 (VAL_RR)",
        origin="C&SD API", raw_points=rest_tot, prev_series_map=prev_series_map,
    ))

    # Monthly restaurant receipts by type (625-68004: 1=Chinese, 2=Non-Chinese, 3=Fast food, 4=Bars)
    rest_cn = extract_csd_series(csd_data["625-68004"], "M", "VAL_RR", "HK$ million", {"REST_GRP": "1"}, scale=0.001, min_year=MIN_YEAR)
    rest_noncn = extract_csd_series(csd_data["625-68004"], "M", "VAL_RR", "HK$ million", {"REST_GRP": "2"}, scale=0.001, min_year=MIN_YEAR)
    rest_ff = extract_csd_series(csd_data["625-68004"], "M", "VAL_RR", "HK$ million", {"REST_GRP": "3"}, scale=0.001, min_year=MIN_YEAR)
    rest_bars = extract_csd_series(csd_data["625-68004"], "M", "VAL_RR", "HK$ million", {"REST_GRP": "4"}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="fnb_receipts_by_format", industry="fnb",
        title="Monthly Restaurant Receipts by Dining Format",
        subtitle="Chinese, Non-Chinese, Fast Food & Bars monthly revenue comparison (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.1,
        source_name="C&SD Restaurant Receipts by Type", source_code="Table 625-68004",
        origin="C&SD API", raw_points=rest_cn, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Non-Chinese Restaurants", "color": "#0284c7", "chartType": "line", "points": rest_noncn},
            {"name": "Fast Food Shops", "color": "#10b981", "chartType": "line", "points": rest_ff},
            {"name": "Bars", "color": "#8b5cf6", "chartType": "line", "points": rest_bars},
        ],
    ))

    # USER-REQUESTED #1: Weekend Cross-Border Flow (Northbound HK Residents vs. Southbound Mainland Visitors + Net Flow)
    wknd_net = immd_flows.get("net_flow") or []
    wknd_nb = immd_flows.get("northbound") or []
    wknd_sb = immd_flows.get("southbound") or []
    add(make_series(
        sid="fnb_weekend_cross_border", industry="fnb",
        title="Weekend Cross-Border Flow: Southbound vs. Northbound",
        subtitle="Sat–Sun daily avg Net Flow (Southbound Mainland − Northbound HK) in '000/day (negative = dining leakage)",
        unit="'000 / Day (0=Balanced)", frequency="monthly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="Immigration Department Daily Passenger Traffic", source_code="statistics_on_daily_passenger_traffic.csv",
        origin="ImmD Open CSV", raw_points=wknd_net, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Northbound HK Residents (Sat-Sun Avg)", "color": "#e11d48", "chartType": "line", "points": wknd_nb},
            {"name": "Southbound Mainland Visitors (Sat-Sun Avg)", "color": "#059669", "chartType": "line", "points": wknd_sb},
        ],
    ))

    # Note: F&B Establishments across all 20 official HSIC 56 sub-classes is built via
    # build_fnb_establishments_data() and rendered as the dedicated interactive FnbEstablishmentsCard.

    bri_food = extract_csd_series(csd_data["660-69001"], "Q", "BRI", "Index", {"IND": "ind_QBRI_56"}, min_year=MIN_YEAR)
    add(make_series(
        sid="fnb_bri_food", industry="fnb",
        title="Food Services Business Receipts Index",
        subtitle="Quarterly C&SD revenue index for food & beverage operators (2020=100)",
        unit="Index (2020=100)", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.1,
        source_name="C&SD Business Receipts Indices", source_code="Table 660-69001 (Food Services)",
        origin="C&SD API", raw_points=bri_food, prev_series_map=prev_series_map,
    ))

    # =========================================================================
    # 10. PERSONAL DEBT
    # =========================================================================
    add(make_series(
        sid="debt_hh_to_gdp", industry="personal_debt",
        title="Household Debt-to-GDP Ratio",
        subtitle="Total credit to Hong Kong households as % of nominal GDP (lower = less leverage)",
        unit="%", frequency="quarterly", chart_type="area", is_rate=True,
        polarity="lower_better", weight=1.4,
        source_name="Bank for International Settlements (BIS)", source_code="WS_TC: Q.HK.H.A.M.770.A",
        origin="BIS SDMX API", raw_points=bis_hh_debt, prev_series_map=prev_series_map,
    ))

    add(make_series(
        sid="debt_dsr", industry="personal_debt",
        title="Private Non-Financial Debt Service Ratio (DSR)",
        subtitle="Principal & interest payments as % of income (lower = less stress)",
        unit="%", frequency="quarterly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.2,
        source_name="Bank for International Settlements (BIS)", source_code="WS_DSR: Q.HK.P",
        origin="BIS SDMX API", raw_points=bis_dsr, prev_series_map=prev_series_map,
    ))

    neg_eq_cases = extract_hkma_series(hkma_data["banking/residential-mortgage-loans-neg-equity"], "end_of_quarter", "outstanding_loans", min_year=MIN_YEAR)
    add(make_series(
        sid="debt_neg_equity", industry="personal_debt",
        title="Residential Mortgages in Negative Equity (Cases)",
        subtitle="Quarterly number of HK residential mortgages where loan exceeds property value (lower = less stress)",
        unit="Cases", frequency="quarterly", chart_type="bar", is_rate=False,
        polarity="lower_better", weight=1.4,
        source_name="HKMA Negative Equity Survey", source_code="residential-mortgage-loans-neg-equity",
        origin="HKMA API", raw_points=neg_eq_cases, prev_series_map=prev_series_map,
    ))

    mtg_drawn = extract_hkma_series(hkma_data["banking/residential-mortgage-survey"], "end_of_month", "new_loans_drawn_amt", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="debt_mortgage_drawn", industry="personal_debt",
        title="New Residential Mortgages Drawn Down",
        subtitle="Monthly new residential mortgage loan drawdowns (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=0.9,
        source_name="HKMA Residential Mortgage Survey", source_code="banking/residential-mortgage-survey",
        origin="HKMA API", raw_points=mtg_drawn, prev_series_map=prev_series_map,
    ))

    mtg_delinq = extract_hkma_series(hkma_data["banking/residential-mortgage-survey"], "end_of_month", "delinquency_ratio", min_year=MIN_YEAR)
    add(make_series(
        sid="debt_mortgage_delinq", industry="personal_debt",
        title="Residential Mortgage Delinquency Ratio (>3M)",
        subtitle="Share of residential mortgages overdue >3 months (lower = stronger credit quality)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.1,
        source_name="HKMA Residential Mortgage Survey", source_code="residential-mortgage-survey (delinquency_ratio)",
        origin="HKMA API", raw_points=mtg_delinq, prev_series_map=prev_series_map,
    ))

    # Credit card charge-off ratio (annualized % = quarterly charge-off * 4 / avg receivables * 100) & delinquency ratio
    cc_chargeoff_ratio: list[tuple[str, float]] = []
    cc_delinq_ratio: list[tuple[str, float]] = []
    for rec in hkma_data["banking/credit-card-lending-survey"]:
        q = str(rec.get("end_of_quarter") or "").strip()
        if not q or int(q[:4]) < MIN_YEAR:
            continue
        avg_rec = safe_float(rec.get("during_avg_total_receivables"))
        co = safe_float(rec.get("during_chargeoff_amt"))
        dlq = safe_float(rec.get("endperiod_delinquent_amt"))
        if avg_rec and avg_rec > 0:
            if co is not None:
                cc_chargeoff_ratio.append((q, round((co * 4.0 / avg_rec) * 100.0, 2)))
            if dlq is not None:
                cc_delinq_ratio.append((q, round((dlq / avg_rec) * 100.0, 2)))
    cc_chargeoff_ratio.sort()
    cc_delinq_ratio.sort()
    add(make_series(
        sid="debt_cc_stress", industry="personal_debt",
        title="Credit Card Annualized Charge-Off & Delinquency Ratio",
        subtitle="Annualized charge-off rate vs. >90-day delinquency ratio (lower = healthier consumers)",
        unit="%", frequency="quarterly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.2,
        source_name="HKMA Credit Card Lending Survey", source_code="banking/credit-card-lending-survey",
        origin="HKMA API", raw_points=cc_chargeoff_ratio, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Delinquency Ratio (>90D %)", "color": "#f59e0b", "chartType": "line", "points": cc_delinq_ratio}],
    ))

    # =========================================================================
    # 11. POPULATION & LABOUR
    # =========================================================================
    unemp = extract_csd_series(csd_data["210-06101"], "M3M", "SAUR", "(%)", {"SEX": ""}, min_year=MIN_YEAR)
    underemp = extract_csd_series(csd_data["210-06101"], "M3M", "UDR", "(%)", {"SEX": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="pop_unemployment", industry="population_labor",
        title="Seasonally Adjusted Unemployment & Underemployment Rate",
        subtitle="3-month moving average headline unemployment vs. underemployment (lower = tighter labor)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="lower_better", weight=1.5,
        source_name="C&SD General Household Survey", source_code="Table 210-06101 (SAUR & UDR)",
        origin="C&SD API", raw_points=unemp, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Underemployment Rate (%)", "color": "#f59e0b", "chartType": "line", "points": underemp}],
    ))

    lf_total = extract_csd_series(csd_data["210-06101"], "M3M", "LF", "No. ('000)", {"SEX": ""}, scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="pop_labour_force", industry="population_labor",
        title="Total Labour Force",
        subtitle="Hong Kong economically active population in Millions (3-month moving average)",
        unit="Millions", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="C&SD General Household Survey", source_code="Table 210-06101 (LF)",
        origin="C&SD API", raw_points=lf_total, prev_series_map=prev_series_map,
    ))

    lfpr = extract_csd_series(csd_data["210-06101"], "M3M", "LFPR", "(%)", {"SEX": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="pop_lfpr", industry="population_labor",
        title="Labour Force Participation Rate",
        subtitle="Share of population aged 15+ participating in the labour force (%)",
        unit="%", frequency="monthly", chart_type="line", is_rate=True,
        polarity="higher_better", weight=1.0,
        source_name="C&SD General Household Survey", source_code="Table 210-06101 (LFPR)",
        origin="C&SD API", raw_points=lfpr, prev_series_map=prev_series_map,
    ))

    # Total Fertility Rate (TFR excluding FDH, per 1,000 women -> births per woman) from C&SD Table 115-01011
    tfr_raw = extract_csd_series(csd_data["115-01011"], "Y", "TFR_XFDH", "Rate", {"SEX": ""}, min_year=2010)
    tfr_pts = [(d, round(v / 1000.0, 2) if v > 15 else round(v, 2)) for d, v in tfr_raw]
    add(make_series(
        sid="pop_tfr", industry="population_labor",
        title="Total Fertility Rate (TFR)",
        subtitle="Live births per woman excluding FDH (2.10 = long-term replacement level)",
        unit="Births/Woman (2.1=Replacement)", frequency="annual", chart_type="line", is_rate=False,
        polarity="higher_better", weight=0.9, is_structural=True,
        source_name="C&SD Vital Statistics", source_code="Table 115-01011 (TFR_XFDH)",
        origin="C&SD API", raw_points=tfr_pts, prev_series_map=prev_series_map,
    ))

    # =========================================================================
    # 11B. WAGES, SALARIES & HOUSEHOLD INCOME (CORE SCORED PURCHASING-POWER SERIES)
    # =========================================================================
    payroll_real_all = extract_csd_series(csd_data["220-19022"], "Q", "RIPCP", "Index", {"IND": ""}, min_year=MIN_YEAR)
    payroll_nom_all = extract_csd_series(csd_data["220-19021"], "Q", "NIPCP", "Index", {"IND": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="wages_payroll_real_vs_nominal", industry="wages_income",
        title="Real vs. Nominal Payroll per Person Engaged",
        subtitle="CPI-adjusted employee purchasing power (Real) vs. corporate wage bill (Nominal, Q1 1999=100; Excl. FDH)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="higher_better", weight=1.4,
        source_name="C&SD Labour Earnings Survey", source_code="Tables 220-19022 (Real) & 220-19021 (Nominal)",
        origin="C&SD API", raw_points=payroll_real_all, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Nominal Payroll Cost Index", "color": "#ea580c", "chartType": "line", "dashed": True, "points": payroll_nom_all}],
    ))

    hh_inc_xfdh = extract_csd_series(csd_data["130-06606A"], "Q", "MED_DH_INC_XFDH", "HK$", {"HHSIZE": ""}, min_year=MIN_YEAR)
    hh_inc_all = extract_csd_series(csd_data["130-06606"], "Q", "MED_DH_INC", "HK$", {"HHSIZE": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="wages_median_hh_income", industry="wages_income",
        title="Median Monthly Household Income (Excl. vs. Incl. FDH)",
        subtitle="Quarterly Hong Kong domestic household purchasing power supporting local retail & F&B spending (HK$)",
        unit="HK$", frequency="quarterly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="C&SD General Household Survey", source_code="Tables 130-06606A & 130-06606",
        origin="C&SD API", raw_points=hh_inc_xfdh, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Incl. FDH (HK$)", "color": "#0284c7", "chartType": "line", "dashed": True, "points": hh_inc_all}],
    ))

    mmee_xfdh = extract_csd_series(csd_data["210-06314A"], "M3M", "MDNMEEEM_XFDH", "HK$", {"AGE": "", "SEX": ""}, min_year=MIN_YEAR)
    mmee_all = extract_csd_series(csd_data["210-06314"], "M3M", "MDNMEEEM", "HK$", {"AGE": "", "SEX": ""}, min_year=MIN_YEAR)
    add(make_series(
        sid="wages_median_earnings", industry="wages_income",
        title="Median Monthly Employment Earnings (Excl. vs. Incl. FDH)",
        subtitle="3-month moving average employee monthly earnings across all HK workers (HK$)",
        unit="HK$", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.2,
        source_name="C&SD General Household Survey", source_code="Tables 210-06314A & 210-06314",
        origin="C&SD API", raw_points=mmee_xfdh, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Incl. FDH (HK$)", "color": "#7c3aed", "chartType": "line", "dashed": True, "points": mmee_all}],
    ))

    # =========================================================================
    # 11C. PER-INDUSTRY PAYROLL COST INDEX (220-19023) & EMPLOYEE WAGE HK$ (220-23015)
    # Kept neutral (weight 0.0) so industry scores reflect demand while surfacing exact wage-cost pressure
    # =========================================================================
    def _payroll_div(code: str) -> list[tuple[str, float]]:
        return extract_csd_series(csd_data["220-19023"], "Q", "NIPCP", "Index", {"IND": code}, min_year=MIN_YEAR)

    def _aehs_triple(code: str) -> tuple[list[tuple[str, float]], list[tuple[str, float]], list[tuple[str, float]]]:
        r = csd_data["220-23015"]
        return (
            _extract_aehs_pct(r, code, "50<sup>th</sup>"),
            _extract_aehs_pct(r, code, "75<sup>th</sup>"),
            _extract_aehs_pct(r, code, "25<sup>th</sup>"),
        )

    pay_all_div = _payroll_div("")

    # 1. Finance
    pay_fin64 = _payroll_div("ind_WAGE_payroll_64")
    pay_fin66 = _payroll_div("ind_WAGE_payroll_66")
    add(make_series(
        sid="finance_payroll_cost", industry="finance",
        title="Finance Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in banking/intermediation & auxiliary finance (business labour cost)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 64 & 66)",
        origin="C&SD API", raw_points=pay_fin64, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Auxiliary Finance & Brokerage", "color": "#f59e0b", "chartType": "line", "points": pay_fin66},
            {"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div},
        ],
    ))
    fin_w50, fin_w75, fin_w25 = _aehs_triple("ind_AEHS_12")
    add(make_series(
        sid="finance_employee_wage", industry="finance",
        title="Finance & Insurance Employee Monthly Wage (HK$)",
        subtitle="Annual Median, 75th & 25th percentile monthly employee salary (C&SD AEHS, Excl. FDH)",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Financing & Insurance)",
        origin="C&SD API", raw_points=fin_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "75th Percentile (Senior/Upper)", "color": "#10b981", "chartType": "line", "points": fin_w75},
            {"name": "25th Percentile (Entry/Lower)", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": fin_w25},
        ],
    ))

    # 2. Insurance
    pay_ins65 = _payroll_div("ind_WAGE_payroll_65")
    add(make_series(
        sid="insurance_payroll_cost", industry="insurance",
        title="Insurance Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in HK insurance carriers vs. all-industry average (labour cost)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 65)",
        origin="C&SD API", raw_points=pay_ins65, prev_series_map=prev_series_map,
        extra_specs=[{"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div}],
    ))
    add(make_series(
        sid="insurance_employee_wage", industry="insurance",
        title="Insurance & Finance Employee Monthly Wage (HK$)",
        subtitle="Annual Median, 75th & 25th percentile monthly salary in Financing & Insurance (C&SD AEHS)",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Financing & Insurance)",
        origin="C&SD API", raw_points=fin_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "75th Percentile (Upper)", "color": "#10b981", "chartType": "line", "points": fin_w75},
            {"name": "25th Percentile (Lower)", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": fin_w25},
        ],
    ))

    # 3. Trade & Logistics
    pay_trd45 = _payroll_div("ind_WAGE_payroll_45")
    pay_air51 = _payroll_div("ind_WAGE_payroll_51")
    pay_wh52 = _payroll_div("ind_WAGE_payroll_52")
    add(make_series(
        sid="trade_payroll_cost", industry="trade_logistics",
        title="Trade & Logistics Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged across Import/Export, Air Transport & Warehousing",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 45, 51, 52)",
        origin="C&SD API", raw_points=pay_trd45, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Air Transport", "color": "#e11d48", "chartType": "line", "points": pay_air51},
            {"name": "Warehousing & Support", "color": "#10b981", "chartType": "line", "points": pay_wh52},
        ],
    ))
    trd_w50, trd_w75, trd_w25 = _aehs_triple("ind_AEHS_4")
    log_w50, _, _ = _aehs_triple("ind_AEHS_8")
    add(make_series(
        sid="trade_employee_wage", industry="trade_logistics",
        title="Trade & Logistics Employee Monthly Wage (HK$)",
        subtitle="Annual Median, P75 & P25 salary for Import/Export Trade vs. Transport & Storage Median",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Import/Export & Transport)",
        origin="C&SD API", raw_points=trd_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Import/Export P75", "color": "#10b981", "chartType": "line", "points": trd_w75},
            {"name": "Transport & Storage Median", "color": "#ea580c", "chartType": "line", "points": log_w50},
            {"name": "Import/Export P25", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": trd_w25},
        ],
    ))

    # 4. Tech & AI
    pay_it62 = _payroll_div("ind_WAGE_payroll_62_63")
    pay_tel61 = _payroll_div("ind_WAGE_payroll_61")
    add(make_series(
        sid="tech_payroll_cost", industry="tech_ai",
        title="IT & Telecom Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in IT/information services & telecom (tech talent cost)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 62–63 & 61)",
        origin="C&SD API", raw_points=pay_it62, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Telecommunications", "color": "#06b6d4", "chartType": "line", "points": pay_tel61},
            {"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div},
        ],
    ))
    tech_w50, tech_w75, tech_w25 = _aehs_triple("ind_AEHS_11")
    add(make_series(
        sid="tech_employee_wage", industry="tech_ai",
        title="IT & Communications Employee Monthly Wage (HK$)",
        subtitle="Annual Median, 75th & 25th percentile monthly salary in Info & Comms (C&SD AEHS)",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Information & Comms)",
        origin="C&SD API", raw_points=tech_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "75th Percentile (Senior)", "color": "#10b981", "chartType": "line", "points": tech_w75},
            {"name": "25th Percentile (Entry)", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": tech_w25},
        ],
    ))

    # 5. Property
    pay_propL = _payroll_div("ind_WAGE_payroll_L")
    add(make_series(
        sid="property_payroll_cost", industry="property",
        title="Real Estate Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in real estate activities vs. all-industry average",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (Section L)",
        origin="C&SD API", raw_points=pay_propL, prev_series_map=prev_series_map,
        extra_specs=[{"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div}],
    ))
    prop_w50, prop_w75, prop_w25 = _aehs_triple("ind_AEHS_13")
    cons_w50, _, _ = _aehs_triple("ind_AEHS_3")
    add(make_series(
        sid="property_employee_wage", industry="property",
        title="Real Estate & Construction Employee Monthly Wage (HK$)",
        subtitle="Annual Median, P75 & P25 salary in Real Estate vs. Construction Median (C&SD AEHS)",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Real Estate & Construction)",
        origin="C&SD API", raw_points=prop_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Real Estate P75", "color": "#10b981", "chartType": "line", "points": prop_w75},
            {"name": "Construction Median", "color": "#0284c7", "chartType": "line", "points": cons_w50},
            {"name": "Real Estate P25", "color": "#e11d48", "chartType": "line", "dashed": True, "points": prop_w25},
        ],
    ))

    # 6. Retail
    pay_ret = _payroll_div("ind_WAGE_payroll_G47")
    add(make_series(
        sid="retail_payroll_cost", industry="retail",
        title="Retail Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in HK retail trade vs. all-industry average (store wage cost)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 47)",
        origin="C&SD API", raw_points=pay_ret, prev_series_map=prev_series_map,
        extra_specs=[{"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div}],
    ))
    ret_w50, ret_w75, ret_w25 = _aehs_triple("ind_AEHS_6")
    sup_w50, _, _ = _aehs_triple("ind_AEHS_6.1")
    add(make_series(
        sid="retail_employee_wage", industry="retail",
        title="Retail Trade Employee Monthly Wage (HK$)",
        subtitle="Annual Median, P75 & P25 salary across Retail Trade vs. Supermarkets & Convenience Stores",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Retail & Supermarkets)",
        origin="C&SD API", raw_points=ret_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Retail P75", "color": "#10b981", "chartType": "line", "points": ret_w75},
            {"name": "Supermarkets Median", "color": "#0284c7", "chartType": "line", "points": sup_w50},
            {"name": "Retail P25", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": ret_w25},
        ],
    ))

    # 7. Tourism
    pay_hot55 = _payroll_div("ind_WAGE_payroll_55")
    pay_trv79 = _payroll_div("ind_WAGE_payroll_79")
    add(make_series(
        sid="tourism_payroll_cost", industry="tourism",
        title="Hotels & Travel Agencies Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in accommodation & travel agencies (hospitality wage pressure)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 55 & 79)",
        origin="C&SD API", raw_points=pay_hot55, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Travel Agencies & Reservations", "color": "#f59e0b", "chartType": "line", "points": pay_trv79},
            {"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div},
        ],
    ))
    hot_w50, hot_w75, hot_w25 = _aehs_triple("ind_AEHS_Ver2_10")
    trv_w50, _, _ = _aehs_triple("ind_AEHS_17")
    add(make_series(
        sid="tourism_employee_wage", industry="tourism",
        title="Hotels & Travel Employee Monthly Wage (HK$)",
        subtitle="Annual Median, P75 & P25 salary in Accommodation (Hotels) vs. Travel Agencies Median",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (Accommodation & Travel)",
        origin="C&SD API", raw_points=hot_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Hotels P75", "color": "#0284c7", "chartType": "line", "points": hot_w75},
            {"name": "Travel Agencies Median", "color": "#ea580c", "chartType": "line", "points": trv_w50},
            {"name": "Hotels P25", "color": "#f59e0b", "chartType": "line", "dashed": True, "points": hot_w25},
        ],
    ))

    # 8. Food & Beverage (F&B)
    pay_fnb56 = _payroll_div("ind_WAGE_payroll_56")
    add(make_series(
        sid="fnb_payroll_cost", industry="fnb",
        title="Food & Beverage Quarterly Payroll Cost Index",
        subtitle="Nominal payroll per person engaged in HK restaurants & bars vs. all-industry average (labour cost)",
        unit="Index (1999-Q1=100)", frequency="quarterly", chart_type="line", is_rate=False,
        polarity="neutral", weight=0.0,
        source_name="C&SD Labour Earnings Survey", source_code="Table 220-19023 (HSIC 56)",
        origin="C&SD API", raw_points=pay_fnb56, prev_series_map=prev_series_map,
        extra_specs=[{"name": "HK All-Industry Avg", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": pay_all_div}],
    ))
    fnb_w50, _, _ = _aehs_triple("ind_AEHS_Ver2_9")
    fnb_cct50, _, _ = _aehs_triple("ind_AEHS_9.1")
    fnb_cn50, _, _ = _aehs_triple("ind_AEHS_9.2")
    fnb_ff50, _, _ = _aehs_triple("ind_AEHS_9.4")
    add(make_series(
        sid="fnb_employee_wage", industry="fnb",
        title="F&B Employee Monthly Wage by Dining Format (HK$)",
        subtitle="Annual Median monthly employee wage across F&B overall, Cha Chaan Teng, Chinese & Fast Food",
        unit="HK$", frequency="annual", chart_type="bar", is_rate=False,
        polarity="neutral", weight=0.0, is_structural=True,
        source_name="C&SD Annual Earnings & Hours Survey", source_code="Table 220-23015 (F&B Formats)",
        origin="C&SD API", raw_points=fnb_w50, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "HK-Style Tea Cafés (Cha Chaan Teng)", "color": "#0284c7", "chartType": "line", "points": fnb_cct50},
            {"name": "Chinese Restaurants", "color": "#e11d48", "chartType": "line", "points": fnb_cn50},
            {"name": "Fast Food Cafés", "color": "#10b981", "chartType": "line", "points": fnb_ff50},
        ],
    ))

    # =========================================================================
    # 12. EQUAL-WEIGHTED HKEX SECTOR BASKETS (ALL 8 APPROVED INDUSTRIES)
    # =========================================================================
    batch_quotes = safe_call("hkex_batch_quotes", "HKEX Batch Quotes", fetch_hkex_batch_quotes, all_tickers) or {}

    for basket_id, bcfg in EQUITY_BASKETS.items():
        t_series = {sym: yahoo_data.get(sym, []) for _, sym in bcfg["tickers"]}
        idx_pts = build_equal_weight_index(t_series, base_year="2019")

        bench_name, bench_sym = bcfg["benchmark"]
        bench_raw = yahoo_data.get(bench_sym, [])
        bench_idx = build_equal_weight_index({bench_sym: bench_raw}, base_year="2019") if bench_raw else []

        prev_const_map = {
            c["symbol"]: c for c in prev_series_map.get(basket_id, {}).get("constituents", [])
        }
        constituents = []
        for label, sym in bcfg["tickers"]:
            pts = yahoo_data.get(sym, [])
            if pts:
                last_d, last_px = pts[-1]
                yk = prev_yoy_key(last_d, "monthly")
                pmap = dict(pts)
                yoy_pct = round(((last_px - pmap[yk]) / pmap[yk]) * 100.0, 1) if (yk and yk in pmap and pmap[yk] > 0) else None
                constituents.append({
                    "ticker": label,
                    "symbol": sym,
                    "latestPrice": round(last_px, 2),
                    "latestDate": last_d,
                    "yoyPct": yoy_pct,
                })
            elif sym in prev_const_map:
                constituents.append(prev_const_map[sym])
            elif sym in batch_quotes:
                px, ym = batch_quotes[sym]
                constituents.append({
                    "ticker": label,
                    "symbol": sym,
                    "latestPrice": px,
                    "latestDate": ym,
                    "yoyPct": None,
                })

        add(make_series(
            sid=basket_id,
            industry=bcfg["industry"],
            title=bcfg["title"],
            subtitle=bcfg["subtitle"],
            unit="Index (2019=100)",
            frequency="monthly",
            chart_type="line",
            is_rate=False,
            polarity="higher_better",
            weight=bcfg["weight"],
            source_name="HKEX Market Data",
            source_code=", ".join(sym for _, sym in bcfg["tickers"]),
            origin="Cloud API",
            raw_points=idx_pts,
            prev_series_map=prev_series_map,
            constituents=constituents,
            extra_specs=[{"name": f"{bench_name} (2019=100)", "color": "#94a3b8", "chartType": "line", "dashed": True, "points": bench_idx}] if bench_idx else None,
        ))

    # Build structured demographic, port-traffic & F&B sub-class payloads
    pop_pyramid = build_population_pyramid(csd_data["110-01001"], csd_data.get("110-01001A")) or prev_payload.get("populationPyramid")
    pop_projection = build_population_projection(csd_data["110-01001"], csd_data.get("150-11001", [])) or prev_payload.get("populationProjection")
    pop_fdh = build_population_fdh_data(csd_data["110-01001"], csd_data.get("110-01001A", [])) or prev_payload.get("populationFdh")
    workforce_excl_fdh = build_workforce_excl_fdh_data(csd_data.get("110-01001A", []), csd_data.get("210-06201A", [])) or prev_payload.get("workforceExclFdh")
    unemployment_age_sex = build_unemployment_age_sex_data(csd_data.get("210-06401", []), csd_data.get("210-06103", [])) or prev_payload.get("unemploymentAgeSex")
    fnb_establishments = build_fnb_establishments_data(csd_data.get("215-16010", [])) or prev_payload.get("fnbEstablishments")
    tourism_ports_rows = immd_flows.get("tourism_ports") or []
    tourism_ports = (
        {
            "sourceName": "Immigration Department Daily Passenger Traffic by Control Point",
            "origin": "ImmD Open CSV",
            "rows": tourism_ports_rows,
        }
        if tourism_ports_rows
        else prev_payload.get("tourismPorts")
    )
    vital_stats = build_vital_stats(csd_data["115-01011"], csd_data["115-92001"]) or prev_payload.get("vitalStats")
    wage_analytics = build_wage_analytics(csd_data) or prev_payload.get("wageAnalytics")

    # Compute sector scorecards
    scorecards = [
        compute_industry_scorecard(ind, [s for s in series if s["industry"] == ind["id"]])
        for ind in INDUSTRIES
    ]
    exp_cnt = sum(1 for sc in scorecards if sc["status"] == "Expanding")
    stb_cnt = sum(1 for sc in scorecards if sc["status"] == "Stable")
    con_cnt = sum(1 for sc in scorecards if sc["status"] == "Contracting")
    overall_score = round(sum(sc["prospectScore"] for sc in scorecards) / len(scorecards), 1) if scorecards else 0.0
    overall_status = "Expanding" if overall_score >= 2.0 else ("Contracting" if overall_score <= -2.0 else "Stable")

    # Diff against previous payload for newDataUpdates
    new_updates = []
    rich_updates = []
    for s in series:
        prev_d = prev_series_map.get(s["id"], {}).get("latestDate")
        curr_d = s.get("latestDate")
        if curr_d and curr_d != prev_d:
            new_updates.append({
                "id": s["id"],
                "title": s["title"],
                "previousDate": prev_d,
                "latestDate": curr_d,
            })
            rich_updates.append({
                "id": s["id"],
                "title": s["title"],
                "industry": s["industry"],
                "previousDate": prev_d,
                "latestDate": curr_d,
                "latestValue": s.get("latestValue"),
                "unit": s.get("unit", ""),
                "latestYoy": s.get("latestYoy"),
                "isRate": bool(s.get("isRate", False)),
                "origin": s.get("origin", ""),
            })

    generated_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Maintain persistent rolling history of the last 50 refreshes with new data
    prev_update_log: list[dict[str, Any]] = list(prev_payload.get("updateLog") or [])
    if rich_updates:
        new_log_entry = {
            "generatedAt": generated_at,
            "etlMode": args.mode,
            "overallStatus": overall_status,
            "overallScore": overall_score,
            "updatesCount": len(rich_updates),
            "updates": rich_updates,
        }
        update_log = [new_log_entry, *prev_update_log][:50]
    else:
        update_log = prev_update_log[:50]

    stale_series = [
        {"id": s["id"], "title": s["title"], "latestDate": s["latestDate"], "freshness": s["freshness"]}
        for s in series
        if s["freshness"] in ("stale", "missing")
    ]
    attention_reasons = [
        f"{st['title']} is {st['freshness']} (latest: {st['latestDate'] or 'none'})"
        for st in stale_series
    ]
    if failed_fetches:
        attention_reasons.append(f"{len(failed_fetches)} upstream endpoint fetch error(s) encountered")

    dashboard_payload: dict[str, Any] = {
        "meta": {
            "countryName": COUNTRY_NAME,
            "currencyCode": CURRENCY_CODE,
            "generatedAt": generated_at,
            "etlMode": args.mode,
            "overallStatus": overall_status,
            "overallScore": overall_score,
            "statusCounts": {
                "expanding": exp_cnt,
                "stable": stb_cnt,
                "contracting": con_cnt,
            },
            "totalIndustries": len(INDUSTRIES),
            "totalSeries": len(series),
            "newDataUpdates": new_updates,
            "needsLocalAttention": len(stale_series) > 0,
            "localAttentionReasons": attention_reasons,
        },
        "industries": INDUSTRIES,
        "scorecards": scorecards,
        "series": series,
        "localConnectors": local_connectors_out,
        "updateLog": update_log,
    }
    if pop_pyramid:
        dashboard_payload["populationPyramid"] = pop_pyramid
    if pop_projection:
        dashboard_payload["populationProjection"] = pop_projection
    if pop_fdh:
        dashboard_payload["populationFdh"] = pop_fdh
    if workforce_excl_fdh:
        dashboard_payload["workforceExclFdh"] = workforce_excl_fdh
    if unemployment_age_sex:
        dashboard_payload["unemploymentAgeSex"] = unemployment_age_sex
    if tourism_ports:
        dashboard_payload["tourismPorts"] = tourism_ports
    if fnb_establishments:
        dashboard_payload["fnbEstablishments"] = fnb_establishments
    if vital_stats:
        dashboard_payload["vitalStats"] = vital_stats
    if wage_analytics:
        dashboard_payload["wageAnalytics"] = wage_analytics

    status_payload = {
        "generatedAt": generated_at,
        "etlMode": args.mode,
        "totalSeries": len(series),
        "newDataUpdates": new_updates,
        "failedCloudFetches": failed_fetches,
        "staleSeries": stale_series,
        "needsLocalAttention": len(stale_series) > 0,
        "localAttentionReasons": attention_reasons,
    }

    DASHBOARD_PATH.parent.mkdir(parents=True, exist_ok=True)
    DASHBOARD_PATH.write_text(json.dumps(dashboard_payload, indent=2), encoding="utf-8")
    STATUS_PATH.write_text(json.dumps(status_payload, indent=2), encoding="utf-8")

    print(f"Done! Wrote {len(series)} series across {len(INDUSTRIES)} tabs to {DASHBOARD_PATH}")
    print(f"Overall: {overall_status} ({overall_score:+.1f}) | Expanding={exp_cnt}, Stable={stb_cnt}, Contracting={con_cnt}")
    empty = [s["id"] for s in series if not s["observations"]]
    if empty:
        print(f"[WARNING] Empty series: {empty}")
    if stale_series:
        print(f"[INFO] Stale/missing series: {[x['id'] for x in stale_series]}")
    if pop_pyramid:
        print(f"Population Pyramid years: {pop_pyramid['years']}")
    if vital_stats:
        print(f"Vital Stats: {len(vital_stats['birthsDeaths'])} birth/death yrs, {len(vital_stats['marriagesDivorces'])} marriage/divorce yrs")


if __name__ == "__main__":
    main()
