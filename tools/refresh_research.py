"""Build research in staging, verify dates and coverage, then publish atomically as a Git commit.
Never edits history.json or paper_accounts.json. No synthetic daily returns.
"""
import argparse
import json
import os
from datetime import datetime
from pathlib import Path
import shutil
import subprocess
import sys
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
CACHE = Path(".cache_bonds")
STAGE = Path(".research-output")
DIST = Path("dist/bonds")
POOLS = {
    "aa_minus": "AA-,AA,AA+,AAA",
    "aa": "AA,AA+,AAA",
    "aa_plus": "AA+,AAA",
    "aaa": "AAA",
}
FILES = ["research_validation.json", *[f"research_validation_{p}.json" for p in POOLS],
         "research_experiments.json", "research_pro.json", "research_timing.json",
         "daily_navs.json", "daily_ic.json"]


def load(path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def required_date():
    import akshare as ak
    import pandas as pd
    now = datetime.now(ZoneInfo("Asia/Shanghai"))
    # AkShare renamed this endpoint in 1.20.45; support both releases.
    calendar_fn = getattr(ak, "calendar_trade_date_hist_sina", None)
    if calendar_fn is None:
        calendar_fn = ak.tool_trade_date_hist_sina
    calendar = calendar_fn()
    date_col = next((c for c in ("trade_date", "date", "交易日期") if c in calendar.columns), None)
    if date_col is None:
        raise RuntimeError(f"Unrecognized calendar columns: {list(calendar.columns)}")
    dates = sorted(pd.to_datetime(calendar[date_col], errors="coerce").dropna().dt.strftime("%Y-%m-%d").unique())
    today = now.date().isoformat()
    if not dates or dates[-1] < today:
        raise RuntimeError("Exchange trading calendar does not cover today")
    eligible = [d for d in dates if d < today or (d == today and now.hour >= 16)]
    if not eligible:
        raise RuntimeError("No confirmed trading session")
    return eligible[-1]


def nav_end(directory):
    return load(directory / "daily_navs.json")["dates"][-1]


def run(script, *args):
    subprocess.run([sys.executable, "tools/" + script, *map(str, args)], check=True)


def validate(directory, expected, previous=None):
    for name in FILES:
        if not (directory / name).is_file():
            raise RuntimeError(f"Missing {name}")
    nav = load(directory / "daily_navs.json")
    dates = nav["dates"]
    if not dates or dates[-1] != expected or dates != sorted(set(dates)):
        raise RuntimeError(f"Bad NAV calendar: expected {expected}, got {dates[-1:]}")
    for group in ("benchmarks_010", "series_010"):
        if not nav[group] or any(len(values) != len(dates) for values in nav[group].values()):
            raise RuntimeError(f"NAV series length mismatch: {group}")
    for variants in nav["cost_variants"].values():
        if any(len(values) != len(dates) for values in variants.values()):
            raise RuntimeError("Cost series length mismatch")
    for filename in ("research_experiments.json", "research_pro.json", "research_timing.json"):
        if load(directory / filename)["meta"]["nav_dates"][-1] != expected:
            raise RuntimeError(f"{filename} does not reach {expected}")
    exp = load(directory / "research_experiments.json")
    if len(exp["grid"]) != 450:
        raise RuntimeError("Incomplete strategy grid")
    ic = load(directory / "daily_ic.json")["pools"]
    if set(ic) != {"all", *POOLS}:
        raise RuntimeError("Incomplete IC pools")
    for pool, rows in ic.items():
        if not rows or rows[-1][0] not in dates[-5:]:
            raise RuntimeError(f"Stale IC sample calendar: {pool}")
        # Forward horizons must not be filled before their exits are observable.
        for row in rows:
            if row[0] in dates:
                i = dates.index(row[0])
                for h, value in zip((5, 10, 20), row[2:]):
                    if i + 1 + h >= len(dates) and value is not None:
                        raise RuntimeError(f"Premature IC at {row[0]}, horizon {h}")
    baseline = load(directory / "research_validation.json")["universe"]
    if baseline["end_date"] not in dates[-3:]:
        raise RuntimeError("Full-market factor panel is stale")
    for pool in POOLS:
        if load(directory / f"research_validation_{pool}.json")["universe"]["end_date"] not in dates[-5:]:
            raise RuntimeError(f"Stale validation pool: {pool}")
    if previous:
        old = load(previous / "research_validation.json")["universe"]
        if baseline["total_bonds"] < old["total_bonds"] * 0.95 or baseline["total_bond_days"] < old["total_bond_days"] * 0.95:
            raise RuntimeError("Historical coverage regressed by more than 5%")
        old_nav = load(previous / "daily_navs.json")
        if not set(old_nav["series_010"]).issubset(nav["series_010"]):
            raise RuntimeError("Existing strategy series lost")
        old_rows = load(previous / "daily_ic.json")["pools"]["all"]
        old_counts = [row[1] for row in old_rows[-20:]]
        new_counts = [row[1] for row in ic["all"][-3:]]
        if min(new_counts) < sorted(old_counts)[len(old_counts)//2] * 0.8:
            raise RuntimeError("Latest factor coverage materially below previous baseline")
    print(f"Validated all research files through {expected}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--publish", action="store_true")
    args = ap.parse_args()
    if args.publish:
        expected = nav_end(STAGE)
        if expected <= nav_end(DIST):
            raise RuntimeError("Refusing to overwrite equal or newer published research")
        validate(STAGE, expected, DIST)
        for name in FILES:
            shutil.copy2(STAGE / name, DIST / name)
        subprocess.run([sys.executable, "update_website.py", "--research-only"], check=True)
        return
    expected = required_date()
    if args.check:
        publish = expected > nav_end(DIST)
        print(f"Completed market session: {expected}; published: {nav_end(DIST)}; refresh: {publish}")
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"publish={str(publish).lower()}\n")
        return
    STAGE.mkdir(exist_ok=True)
    CACHE.mkdir(exist_ok=True)
    # Recover only the exact cache from the run that already passed all research
    # checks on 2026-12-10, but lost its output at the artifact upload step.
    # Never reuse that panel for a different completed market session.
    recover = False
    if os.environ.get("RECOVER_VALIDATED_CACHE") == "true" and expected == "2026-12-10":
        import pickle
        required = ["panel_audit.pkl", "panel_pro.pkl", "rating_events_all.csv",
                    "st_intervals.csv", "default_risk_events.csv"]
        if all((CACHE / name).is_file() for name in required):
            with (CACHE / "panel_audit.pkl").open("rb") as f:
                audit = pickle.load(f)
            recover = audit["cal_dates"][-1] == expected
            del audit
    if recover:
        print("Reusing validated 2026-12-10 source and valuation cache; regenerating research outputs.", flush=True)
        run("run_full_validation.py", "--cache-dir", CACHE, "--analyze-only", "--out", STAGE / "research_validation.json")
    else:
        run("fetch_all_cbs.py", "--cache-dir", CACHE, "--workers", 4)
        run("fetch_free_ratings.py", "--out", CACHE / "rating_events_all.csv", "--all-changed")
        run("fetch_risk_events.py", "--out-dir", CACHE, "--ratings-csv", CACHE / "rating_events_all.csv")
        run("run_full_validation.py", "--cache-dir", CACHE, "--out", STAGE / "research_validation.json")
    for pool, grades in POOLS.items():
        run("run_high_grade_validation.py", "--panel", CACHE / "panel_audit.pkl",
            "--ratings-csv", CACHE / "rating_events_all.csv", "--grades", grades,
            "--out", STAGE / f"research_validation_{pool}.json")
    run("run_strategy_experiments.py", "--cache-dir", CACHE, "--panel", CACHE / "panel_audit.pkl",
        "--out", STAGE / "research_experiments.json")
    if not recover:
        run("build_pro_panel.py", "--cache-dir", CACHE)
    run("run_pro_benchmarks.py", "--cache-dir", CACHE, "--out", STAGE / "research_pro.json")
    run("run_market_timing.py", "--cache-dir", CACHE, "--out", STAGE / "research_timing.json")
    run("build_daily_payload.py", "--cache-dir", CACHE, "--out-dir", STAGE)
    validate(STAGE, expected, DIST)


if __name__ == "__main__":
    main()
