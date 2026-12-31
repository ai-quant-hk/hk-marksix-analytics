#!/usr/bin/env python3
"""Generate data.js for the public HK Mark Six Analytics site from the ledgers.

Sources of truth: the four-set ledger, the seven-number ledger, and the
verified draw-history files (49-era and early eras) in the local workspace.
Dual framework v4: 新機框架 uses fifth-generation-machine era data
(from 2026-05-05); 歷年框架 uses the 49-number era to the latest draw.
Public payload carries no cost/paper-money fields （唔顯示成本）: cost
keys and paper-money summary sentences are stripped at build time;
the ledgers retain the historical record.
"""
import json
import re
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

HKT = timezone(timedelta(hours=8))
HERE = Path(__file__).resolve().parent
HOME = Path.home()
LEDGER = HOME / "workspace/goals/goal/hidden_files/ledger.json"
LEDGER7 = HOME / "workspace/goals/goal-2/hidden_files/ledger7.json"
DRAWS_VERIFIED = HOME / "workspace/marksix/draw_results_verified.json"
DRAWS_EARLY = HOME / "workspace/marksix/draw_results_1976_2002.json"
GEN5_FROM = "2026-05-05"


def load_draws():
    """Merge the same sources engine.load_all() uses, so the public site
    follows the review cron's refresh of draw_results_verified.json.
    Returns (dated_rows, total_draws) where total includes pre-1993
    records that have no date."""
    seen = {}
    early = json.loads(DRAWS_EARLY.read_text(encoding="utf-8")).get("records", [])
    for r in early:
        seen[r["draw_no"]] = {"issue": str(r["draw_no"]),
                              "date": str(r.get("draw_date") or "")[:10],
                              "mains": [int(x) for x in r["main_numbers"]],
                              "extra": int(r["special_number"])}
    verified = json.loads(DRAWS_VERIFIED.read_text(encoding="utf-8")).get("draws", [])
    for r in verified:
        seen[r["draw_no"]] = {"issue": str(r["draw_no"]),
                              "date": str(r.get("date") or "")[:10],
                              "mains": [int(x) for x in r["main_numbers"]],
                              "extra": int(r["special_number"])}
    dated = sorted((d for d in seen.values() if d["date"]),
                   key=lambda x: (x["date"], x["issue"]))
    return dated, len(seen), list(seen.values())


def stats(rows):
    n = len(rows)
    freq = {i: 0 for i in range(1, 50)}
    last_seen = {i: None for i in range(1, 50)}
    last50 = {i: 0 for i in range(1, 50)}
    last30 = {i: 0 for i in range(1, 50)}
    special = {i: 0 for i in range(1, 50)}
    for idx, r in enumerate(rows):
        special[r["extra"]] += 1
        for m in r["mains"]:
            freq[m] += 1
            last_seen[m] = idx
            if idx >= n - 50:
                last50[m] += 1
            if idx >= n - 30:
                last30[m] += 1
    omission = {i: (n - 1 - last_seen[i]) if last_seen[i] is not None else n for i in freq}
    expected = n * 6 / 49
    chi2 = sum((freq[i] - expected) ** 2 / expected for i in freq) if n else 0
    return {
        "draws": n,
        "expected_per_number": round(expected, 2),
        "chi_square_df48": round(chi2, 1),
        "freq": [{"n": i, "count": freq[i], "omission": omission[i], "last50": last50[i],
                  "last30": last30[i], "special": special[i]}
                 for i in range(1, 50)],
        "special_top": sorted(special.items(), key=lambda kv: -kv[1])[:8],
        "hottest": sorted(freq.items(), key=lambda kv: -kv[1])[:8],
        "coldest": sorted(freq.items(), key=lambda kv: kv[1])[:8],
        "longest_omission": sorted(omission.items(), key=lambda kv: -kv[1])[:8],
    }


def chi2_pvalue(chi2, df):
    """Upper-tail p-value via regularized incomplete gamma (series/CF)."""
    import math
    a = df / 2.0
    x = chi2 / 2.0
    if x < a + 1:
        # series for P(a,x)
        term = 1.0 / a
        total = term
        n = 1
        while n < 500:
            term *= x / (a + n)
            total += term
            if abs(term) < abs(total) * 1e-12:
                break
            n += 1
        p_lower = total * math.exp(-x + a * math.log(x) - math.lgamma(a))
        return max(0.0, min(1.0, 1 - p_lower))
    # continued fraction for Q(a,x)
    tiny = 1e-300
    b = x + 1 - a
    c = 1 / tiny
    d = 1 / b
    h = d
    for i in range(1, 500):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        if abs(d) < tiny:
            d = tiny
        c = b + an / c
        if abs(c) < tiny:
            c = tiny
        d = 1 / d
        delta = d * c
        h *= delta
        if abs(delta - 1) < 1e-12:
            break
    return max(0.0, min(1.0, math.exp(-x + a * math.log(x) - math.lgamma(a)) * h))


def structure(rows):
    n = len(rows)
    odd_dist = [0] * 7
    big_dist = [0] * 7
    sums = []
    consec = 0
    zones = [0.0] * 5
    all_le31 = 0
    for r in rows:
        ms = sorted(r["mains"])
        odd_dist[sum(1 for m in ms if m % 2)] += 1
        big_dist[sum(1 for m in ms if m >= 25)] += 1
        sums.append(sum(ms))
        if any(ms[i + 1] - ms[i] == 1 for i in range(5)):
            consec += 1
        for m in ms:
            zones[min((m - 1) // 10, 4)] += 1
        if ms[-1] <= 31:
            all_le31 += 1
    buckets = []
    for lo in range(21, 271, 30):
        buckets.append({"range": f"{lo}-{lo + 29}",
                        "count": sum(1 for x in sums if lo <= x <= lo + 29)})
    return {
        "draws": n,
        "odd_dist": odd_dist,
        "big_dist": big_dist,
        "sum_mean": round(sum(sums) / n, 1) if n else 0,
        "sum_min": min(sums) if sums else 0,
        "sum_max": max(sums) if sums else 0,
        "sum_buckets": buckets,
        "consec_rate": round(consec / n * 100, 1) if n else 0,
        "zone_avg": [round(z / n, 2) for z in zones] if n else zones,
        "all_le31": all_le31,
    }


def hot_backtest(rows, lookback):
    n = len(rows)
    if n <= lookback:
        return {"lookback": lookback, "draws": 0, "avg_hits": 0}
    hits = 0
    for t in range(lookback, n):
        freq = {}
        for r in rows[t - lookback:t]:
            for m in r["mains"]:
                freq[m] = freq.get(m, 0) + 1
        top6 = sorted(range(1, 50), key=lambda x: (-freq.get(x, 0), x))[:6]
        hits += len(set(top6) & set(rows[t]["mains"]))
    return {"lookback": lookback, "draws": n - lookback,
            "avg_hits": round(hits / (n - lookback), 3)}


def era_history(all_records):
    """Era pool counts + era-adjusted chi-square over the full history."""
    import sys
    sys.path.insert(0, str(HOME / "workspace/marksix"))
    import engine as ms_engine
    pools = {}
    observed = {i: 0 for i in range(1, 50)}
    expected = {i: 0.0 for i in range(1, 50)}
    for r in all_records:
        pool = ms_engine.pool_size(r["issue"], r["date"] or None)
        pools[pool] = pools.get(pool, 0) + 1
        for m in r["mains"]:
            observed[m] += 1
        for i in range(1, pool + 1):
            expected[i] += 6 / pool
    chi2 = sum((observed[i] - expected[i]) ** 2 / expected[i]
               for i in range(1, 50) if expected[i] > 0)
    return {
        "pools": [{"pool": p, "draws": pools[p]} for p in sorted(pools)],
        "chi_square_df48": round(chi2, 1),
        "p_value": round(chi2_pvalue(chi2, 48), 3),
    }


def seven_detail(pending7_numbers, kind='new'):
    """Per-number angle table for the pending seven, from engine7 itself."""
    import sys
    sys.path.insert(0, str(HOME / "workspace/marksix"))
    import engine as ms_engine
    import engine7
    rows = ms_engine.gen5_rows(ms_engine.load_all()) if kind=='new' else [r for r in ms_engine.load_all() if r['era49']]
    ang = engine7.angles(rows)
    raw = ang["raw"]
    table = []
    for x in pending7_numbers:
        table.append({
            "n": x,
            "freq": raw["freq"].get(x, 0),
            "last50": raw["recent50"].get(x, 0),
            "omission": raw["omission"].get(x, 0),
            "special": raw["special"].get(x, 0),
            "score": round(engine7.base_score(x, ang), 3),
        })
    from math import comb
    probs = []
    for k in range(7):
        probs.append({"k": k, "p": round(comb(7, k) * comb(42, 6 - k) / comb(49, 6) * 100, 2)})
    nums = list(pending7_numbers or [])
    set_score = round(engine7.total_score(nums, ang), 4) if len(nums) == 7 else None
    best_swap = None
    if len(nums) == 7:
        for out_n in nums:
            for in_n in range(1, 50):
                if in_n in nums:
                    continue
                cand = sorted([x for x in nums if x != out_n] + [in_n])
                if not engine7.constraints_ok(cand):
                    continue
                s = engine7.total_score(cand, ang)
                if best_swap is None or s > best_swap["score"]:
                    best_swap = {"score": round(s, 4), "out": out_n, "in": in_n}
    # Mark Six prize tiers: 7th prize = 3 mains, 6th = 3 mains + special.
    # 2 mains + special is NOT a prize, so any-prize = P(>=3 mains contained).
    p_prize = sum(comb(7, k) * comb(42, 6 - k) for k in range(3, 7)) / comb(49, 6)
    return {
        "weights": engine7.WEIGHTS,
        "table": table,
        "probs": probs,
        "expected": 0.857,
        "set_score": set_score,
        "best_swap": best_swap,
        "prize_prob_pct": round(p_prize * 100, 2),
        "no_prize_two_pct": round((1 - p_prize) ** 2 * 100, 1),
        "expected_wait": round(1 / p_prize, 1),
    }


def coverage_seven_detail(pending7_numbers):
    """歷年七字複式 detail: coverage-optimised variable method.
    Regenerates from engine_v4 and fails loudly if ledger disagrees."""
    import sys
    sys.path.insert(0, str(HOME / "workspace/marksix"))
    import engine as ms_engine
    import engine_v4
    rows = [r for r in ms_engine.load_all() if r['era49']]
    seven, detail = engine_v4.hist_coverage_seven(rows)
    if list(seven) != list(pending7_numbers or []):
        raise SystemExit(f"coverage_seven_detail: engine {seven} != ledger {pending7_numbers}")
    table = []
    for x in seven:
        d = detail["per_number"][str(x)]
        table.append({"n": x, "freq": d["freq"], "omission": d["omission"],
                      "low_freq_score": d["low_freq_score"],
                      "omission_score": d["omission_score"],
                      "data_score": d["data_score"]})
    from math import comb
    p_prize = sum(comb(7, k) * comb(42, 6 - k) for k in range(3, 7)) / comb(49, 6)
    return {**detail, "table": table, "numbers": seven,
            "prize_prob_pct": round(p_prize * 100, 2),
            "expected": 0.857}


def format_sets_detail(sets, detail, ms_engine):
    """Format engine detail into the public/ledger sets_detail structure.

    This is the single formatting path for both the pending picks and a
    reviewed draw's retained explanation, so checks and rounded framework
    scores cannot drift between the two surfaces.
    """
    meta = detail["_meta"]
    rec_avg = meta["recent_overall_avg"]
    out = {}
    for k, s in sets.items():
        d = detail[k]
        stc = d["structure"]
        if "中位組" in k:
            checks = [
                f"奇數 {stc['odd']}（需 3）",
                f"和值 {stc['sum']}（需 125–175）",
                f"分區 {stc['zones']} 區（需 ≥4 區）",
                f"連號對 {stc['consecutive_pairs']}（需 ≤1）",
                f"31 以上號碼 {stc['over31']} 個（需 ≥2）",
                f"中位距離總和 {d['median_distance_sum']:.2f}（越細越接近中位）",
            ]
        elif "遺漏組" in k:
            checks = [
                f"平均遺漏 {d['avg_omission']:.2f}（需 ≥9.5）",
                f"遺漏首 8 號碼 {d['omission_top8_count']} 個（需 ≥2）",
                f"奇數 {stc['odd']}（需 2–4）",
                f"和值 {stc['sum']}（需 115–185）",
                f"分區 {stc['zones']} 區（需 ≥4 區）",
            ]
        elif "低頻組" in k:
            checks = [
                f"平均歷年頻率 {d['avg_freq']:.1f}（需 ≤全體平均 {d['mean_freq']:.1f}）",
                f"最低頻 8 號碼 {d['bottom8_count']} 個（需 ≥2）",
                f"奇數 {stc['odd']}（需 2–4）",
                f"和值 {stc['sum']}（需 115–185）",
                f"分區 {stc['zones']} 區（需 ≥4 區）",
            ]
        else:
            checks = [
                f"熱門度 {d['popular_score']}（越低越避熱門）",
                f"31 以上號碼 {stc['over31']} 個（需 ≥3）",
                f"奇數 {stc['odd']}（需 2–4）",
                f"和值 {stc['sum']}（需 130–190）",
                f"最大連號 {ms_engine.max_run(s)}（需 <3，無三連）",
            ]
        out[k] = {
            "checks": checks,
            "score": round(d["score"], 4),
            "rank": d["rank"],
            "candidate_count": d["candidate_count"],
            "standalone_best": d["standalone_best"],
            "standalone_score": round(d["standalone_score"], 4),
            "cross_cost": round(d["cross_cost"], 4),
        }
    return out


def sets_detail(pending):
    """Per-set 「點解揀呢組」 detail (compliance checks + framework score),
    computed live from engine_scored on the gen5 baseline and verified
    against the ledger pending sets (2026-12-21, mirroring the SSQ tool).
    Fails the build loudly if the engine regeneration disagrees with the
    issued sets, rather than publishing unverified detail."""
    import sys
    sys.path.insert(0, str(HOME / "workspace/marksix"))
    import engine as ms_engine
    import engine_scored
    rows = ms_engine.gen5_rows(ms_engine.load_all())
    # Regenerate on the generation baseline recorded in the ledger
    # (scores._meta.rows_used), not on however many gen5 rows the data
    # file happens to hold at build time: if the mirror refresh lands a
    # newer draw before the review writes the next pending, slicing to
    # the recorded baseline keeps the detail correct for the issued
    # sets instead of failing on a baseline mismatch. A baseline longer
    # than the data file is a real data gap and still fails loudly.
    import engine_v4
    dual = engine_v4.make_dual((pending or {}).get("for_draw") or "27/001")
    sets, detail = {}, {}
    for fw in ("新機框架", "歷年框架"):
        for name, nums in dual[fw]["sets"].items():
            k = f"{fw}_{name}"; sets[k] = nums; detail[k] = dual[fw]["detail"][name]
    detail["_meta"] = {"recent_overall_avg": dual["新機框架"]["meta"]["recent_overall_avg"]}
    issued = (pending or {}).get("sets") or {}
    for k, v in sets.items():
        if list(v) != list(issued.get(k) or []):
            raise SystemExit(f"sets_detail: engine regen {k}={v} != ledger pending {issued.get(k)}")
    return format_sets_detail(sets, detail, ms_engine)


def history_with_sets_detail(history):
    """Carry each reviewed draw's retained sets_detail into data.js.

    Older v2 entries have no v3 ranking explanation and are passed through
    unchanged. If sets_detail is present it must use the same complete
    structure as the pending detail; malformed retained detail fails the
    build instead of reaching the public page as undefined values.
    """
    out = []
    required = {"checks", "score", "rank", "candidate_count",
                "standalone_best", "standalone_score", "cross_cost"}
    for entry in history or []:
        copied = dict(entry)
        detail = copied.get("sets_detail")
        if detail is not None:
            draw = copied.get("draw") or copied.get("for_draw") or "unknown"
            if not isinstance(detail, dict) or not detail:
                raise SystemExit(f"history {draw}: sets_detail must be a non-empty object")
            issued_sets = copied.get("sets") or {}
            if set(detail) != set(issued_sets):
                raise SystemExit(f"history {draw}: sets_detail keys {sorted(detail)} != issued set keys {sorted(issued_sets)}")
            for name, item in detail.items():
                if not isinstance(item, dict) or set(item) != required:
                    raise SystemExit(f"history {draw} {name}: sets_detail fields must be {sorted(required)}")
                if not isinstance(item["checks"], list) or not all(isinstance(x, str) for x in item["checks"]):
                    raise SystemExit(f"history {draw} {name}: checks must be a list of strings")
                for field in ("score", "standalone_score", "cross_cost"):
                    if not isinstance(item[field], (int, float)):
                        raise SystemExit(f"history {draw} {name}: {field} must be numeric")
                for field in ("rank", "candidate_count"):
                    if not isinstance(item[field], int) or item[field] < 1:
                        raise SystemExit(f"history {draw} {name}: {field} must be a positive integer")
                standalone = item["standalone_best"]
                if (not isinstance(standalone, list) or len(standalone) != 6
                        or len(set(standalone)) != 6
                        or not all(isinstance(x, int) and 1 <= x <= 49 for x in standalone)):
                    raise SystemExit(f"history {draw} {name}: standalone_best must contain six distinct numbers from 1 to 49")
        out.append(copied)
    return out


_COST_KEYS = {"stake_hkd", "paper_staked_hkd", "paper_returned_hkd",
              "paper_return_hkd", "total_staked_hkd", "total_returned_hkd",
              "assumed_stake_per_set_hkd", "amounts_note",
              "total_investment_hkd"}
_PAPER_MONEY_RE = re.compile(r"紙上假設投注HK\$[0-9,]+、回報HK\$[0-9,]+。")


def strip_cost(obj):
    """Remove cost/paper-money fields and summary sentences from the
    public payload （唔顯示成本）. Ledger history keeps the record; the
    public site shows picks, hits and cumulative vs theory only."""
    if isinstance(obj, dict):
        return {k: strip_cost(v) for k, v in obj.items() if k not in _COST_KEYS}
    if isinstance(obj, list):
        return [strip_cost(v) for v in obj]
    if isinstance(obj, str):
        return _PAPER_MONEY_RE.sub("", obj)
    return obj


def main():
    ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
    ledger7 = json.loads(LEDGER7.read_text(encoding="utf-8"))
    draws, total_draws, all_records = load_draws()
    gen5 = [d for d in draws if d["date"] >= GEN5_FROM]
    now = datetime.now(HKT).strftime("%Y-%m-%d %H:%M HKT")

    data = {
        "site_title": "香港六合彩量化分析系統",
        "site_subtitle": "HK Mark Six Analytics",
        "updated_at": now,
        "framework_version": "marksix v4 雙框架（新機框架＋歷年框架，27/001 起）",
        "framework_note": "改版公告：2026-12-31 起轉 v4 雙框架——新機框架（第五代攪珠機基準）同歷年框架（49號時代至最新一期）分開顯示，各出中位組、遺漏組／低頻組同一組七字複式。兩種七字揀法唔同：新機七字複式用多角度加權（種子按期數固定、可重現）；歷年七字複式用覆蓋優化會變版（結構覆蓋為主，歷年低頻同遺漏微調，每期隨數據更新）。共識號碼即四組入面出現兩次或以上嘅號碼。舊 v3 累計封存保留紀錄，新累計兩版分開計；已被取代嘅舊推介保留喺帳本紀錄（公開站唔列舊號碼，避免混淆），舊覆盤保留喺覆盤頁。",
        "announcement": "改版公告：本期起分新機框架同歷年框架兩種角度推介，版面分區顯示；新機七字複式用多角度加權（種子固定可重現），歷年七字複式用覆蓋優化（結構覆蓋為主，歷年低頻同遺漏微調），兩種揀法唔同；已被取代嘅舊推介保留喺帳本紀錄，公開站唔列舊號碼；舊覆盤保留喺覆盤頁。",
        "honesty": "六合彩每期獨立隨機開獎，頭獎機率 1/13,983,816。任何統計分析都唔可以提高中獎機率；"
                   "本系統嘅價值係紀律、結構合規同量度覆盤，唔係預測優勢，唔係投注建議。",
        "pending": ledger.get("pending"),
        "pending7": ledger7.get("pending"),
        "history": history_with_sets_detail(ledger.get("history", [])),
        "history7": ledger7.get("history", []),
        "cumulative": ledger.get("cumulative"),
        "cumulative7": ledger7.get("cumulative"),
        "backtest_baseline": ledger.get("backtest_baseline"),
        "backtest7": ledger7.get("backtest_baseline"),
        # Public display mapping: keep ledger wording but swap internal
        # field names for plain terms (2026-12-21 debug).
        "version_history": [
            {**v, "change": (v.get("change", "")
                              .replace("seed_key: ", "種子 ")
                              .replace(" pending ", " 待開獎推介 "))}
            for v in ledger.get("version_history", [])
        ],
        "gen5_stats": stats(gen5),
        "gen5_from": GEN5_FROM,
        "stats49": stats([d for d in draws if d["date"] >= "2002-07-04"]),
        "structure_gen5": structure(gen5),
        "structure49": structure([d for d in draws if d["date"] >= "2002-07-04"]),
        "randomness": {
            "gen5_chi2": round(stats(gen5)["chi_square_df48"], 1),
            "gen5_p": round(chi2_pvalue(stats(gen5)["chi_square_df48"], 48), 3),
            "hot_backtests": [hot_backtest(gen5, lb) for lb in (20, 30, 50)],
            "theory": 0.735,
        },
        "era_history": era_history(all_records),
        "history_sample": {"earliest": draws[:6], "latest": draws[-6:][::-1]},
        "seven_detail": seven_detail((ledger7.get("pending") or {}).get("numbers", [])),
        "seven_detail_hist": coverage_seven_detail((((ledger7.get("pending") or {}).get("frameworks") or {}).get("歷年框架") or {}).get("numbers", [])),
        "cumulative_v4": ledger.get("cumulative_v4"),
        "cumulative_v3_archive": ledger.get("cumulative_v3_archive"),
        "cumulative7_v4": ledger7.get("cumulative_v4"),
        "sets_detail": sets_detail(ledger.get("pending")),
        "recent20": draws[-20:][::-1],
        "latest_draws": draws[-12:][::-1],
        "total_draws": total_draws,  # full history 1976-2026, merged verified+early, deduped by draw_no
        "definitions": {
            "baseline": f"雙框架基準：新機框架只用第五代攪珠機時代數據（2026-05-05 起）；歷年框架用 49 號時代（2002 年）至最新一期。兩邊中位數基準唔同，唔好當同一把尺。",
            "sets": "每種框架出兩組：中位組（結構最接近該框架基準中位分佈）加遺漏組（新機框架，耐冇出號碼優先）或低頻組（歷年框架，長期出現次數最少號碼優先）；同框架兩組重疊 ≤1。四組全部組合逐一評分揀最高，確定性評分、冇隨機抽籤。共識號碼即四組入面出現兩次或以上嘅號碼（同一框架入面重複出現都計）；七字共識即兩組七字都有嘅號碼。",
            "seven": "兩種七字複式揀法唔同。新機七字複式：六個角度加權評分（長期頻率、近期熱度、遺漏值、配對共現、特別號碼頻率、避熱門），喺結構約束（奇偶 3:4 或 4:3、五區全覆蓋、和值 140–210 等）之內揀最高分 7 個號碼；局部搜尋種子按期數固定、可重現，唔係每開一次隨機抽。歷年七字複式：覆蓋優化會變版——先揀分佈最平均、覆蓋最闊嘅結構（區間平衡、餘數覆蓋、間距平均、配對距離唔重複），再喺接近最優嘅組合入面偏向歷年出得少、耐冇出嘅號碼；開獎數據慢慢變，組合同時慢慢跟住變，幾期跳去另一組近最優結構屬正常。兩組都係 7 注複式，任何 7 個號碼中獎機率相同，揀法只係組織覆蓋，唔提高機率。",
            "review": "每期開獎後覆盤：逐組命中、累計命中對理論值（連標準誤同 z）、各組結構合規檢查、變體回測、數據完整性；變體改善要過多重測試修正門檻（試得越多變體，門檻越高，唔好將噪音當優化）；方向變更要證據達門檻加用戶批准，唔自行改版。",
        },
    }
    data = strip_cost(data)
    # Standing regression gate (2026-12-21): fast tests must pass against
    # the exact payload before data.js is written; fail loudly otherwise.
    sys.path.insert(0, str(Path.home() / "workspace/quant_tests"))
    import run_tests as _qt
    _ok, _failures = _qt.gate("marksix", data)
    if not _ok:
        raise SystemExit("quant_tests gate FAILED (marksix): " + "; ".join(_failures))
    out = HERE / "data.js"
    out.write_text("window.SITE_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n",
                   encoding="utf-8")
    print(f"data.js written at {now}; gen5 draws={len(gen5)}; pending={data['pending']['for_draw'] if data['pending'] else None}")


if __name__ == "__main__":
    main()
