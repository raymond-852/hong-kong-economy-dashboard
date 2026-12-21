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
    fetch_bis_sdmx_series,
    fetch_csd_table,
    fetch_hkex_batch_quotes,
    fetch_hkma_records,
    fetch_hotel_occupancy_csv,
    fetch_immd_weekend_cross_border,
    fetch_rvd_csv,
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
        "310-31003", "510-60001A", "510-60002", "330-41001", "660-69001",
        "410-50001", "410-50032", "410-92011", "410-55290", "710-86001",
        "615-66001", "620-67001", "620-67002", "650-80001", "650-80006",
        "650-80004", "625-68001", "625-68004", "215-16010", "110-01001", "110-01001A", "150-11001",
        "115-01011", "115-01016", "115-92001", "210-06101", "310-34101",
        "645-75023", "645-92111",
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

    mon_base = extract_hkma_series(hkma_data["financial/monetary-statistics"], "end_of_month", "monetary_base_total", scale=0.001, min_year=MIN_YEAR)
    aggr_bal = extract_hkma_series(hkma_data["financial/monetary-statistics"], "end_of_month", "aggr_balance", scale=0.001, min_year=MIN_YEAR)
    add(make_series(
        sid="finance_monetary_base", industry="finance",
        title="HK Monetary Base & Interbank Liquidity",
        subtitle="Total HKD Monetary Base backed by Exchange Fund (HK$B)",
        unit="HK$B", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=0.8,
        source_name="HKMA Monetary Statistics", source_code="financial/monetary-statistics",
        origin="HKMA API", raw_points=mon_base, prev_series_map=prev_series_map,
        extra_specs=[{"name": "Aggregate Balance (HK$B)", "color": "#10b981", "chartType": "line", "points": aggr_bal}],
    ))

    hkex_cap = extract_hkma_series(hkma_data["financial/capital-market-statistics"], "end_of_month", "eq_mkt_ttl_stock_cap", scale=1e-6, min_year=MIN_YEAR)
    add(make_series(
        sid="finance_hkex_mktcap", industry="finance",
        title="HKEX Total Stock Market Capitalization",
        subtitle="Main Board & GEM combined equity market cap (HK$ Trillion)",
        unit="HK$T", frequency="monthly", chart_type="area", is_rate=False,
        polarity="higher_better", weight=1.3,
        source_name="HKMA / HKEX Capital Market Statistics", source_code="financial/capital-market-statistics",
        origin="HKMA API", raw_points=hkex_cap, prev_series_map=prev_series_map,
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

    # USER-REQUESTED #2: Restaurant Establishments by Type from C&SD Table 215-16010
    est_cn_codes = ["ind_561109", "ind_561110", "ind_561111"]
    est_noncn_codes = ["ind_561103", "ind_561104", "ind_561105", "ind_561106", "ind_561107", "ind_561108", "ind_561199"]
    est_ff_codes = ["ind_561200", "ind_561902"]
    est_bars_codes = ["ind_563100"]

    def sum_215_codes(codes: list[str]) -> list[tuple[str, float]]:
        by_yr: dict[str, float] = {}
        for r in csd_data["215-16010"]:
            if r.get("freq") != "Y" or r.get("sv") != "EST":
                continue
            if r.get("IND") not in codes:
                continue
            yr = str(r.get("period", "")).strip()
            if not yr.isdigit() or int(yr) < MIN_YEAR:
                continue
            v = safe_float(r.get("figure"))
            if v is not None:
                by_yr[yr] = by_yr.get(yr, 0.0) + v
        return sorted((y, round(v)) for y, v in by_yr.items())

    est_cn = sum_215_codes(est_cn_codes)
    est_noncn = sum_215_codes(est_noncn_codes)
    est_ff = sum_215_codes(est_ff_codes)
    est_bars = sum_215_codes(est_bars_codes)
    est_total = sum_series_dicts([s for s in [est_cn, est_noncn, est_ff, est_bars] if s])
    add(make_series(
        sid="fnb_establishments_by_type", industry="fnb",
        title="Restaurant & Bar Establishments by Type",
        subtitle="Annual active F&B establishments from C&SD Table 215-16010 (openings vs. closures)",
        unit="Establishments", frequency="annual", chart_type="bar", is_rate=False,
        polarity="higher_better", weight=1.0, is_structural=True,
        source_name="C&SD Employment & Vacancies Survey", source_code="Table 215-16010 (HSIC 561–563)",
        origin="C&SD API", raw_points=est_total, prev_series_map=prev_series_map,
        extra_specs=[
            {"name": "Non-Chinese Restaurants", "color": "#0284c7", "chartType": "line", "points": est_noncn},
            {"name": "Chinese Restaurants", "color": "#e11d48", "chartType": "line", "points": est_cn},
            {"name": "Fast Food & Food Courts", "color": "#10b981", "chartType": "line", "points": est_ff},
            {"name": "Bars & Lounges", "color": "#8b5cf6", "chartType": "line", "points": est_bars},
        ],
    ))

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

    # Build Population Pyramid, Population Trend + Projection by Sex & Vital Stats
    pop_pyramid = build_population_pyramid(csd_data["110-01001"], csd_data.get("110-01001A")) or prev_payload.get("populationPyramid")
    pop_projection = build_population_projection(csd_data["110-01001"], csd_data.get("150-11001", [])) or prev_payload.get("populationProjection")
    vital_stats = build_vital_stats(csd_data["115-01011"], csd_data["115-92001"]) or prev_payload.get("vitalStats")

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

    generated_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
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
    }
    if pop_pyramid:
        dashboard_payload["populationPyramid"] = pop_pyramid
    if pop_projection:
        dashboard_payload["populationProjection"] = pop_projection
    if vital_stats:
        dashboard_payload["vitalStats"] = vital_stats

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
