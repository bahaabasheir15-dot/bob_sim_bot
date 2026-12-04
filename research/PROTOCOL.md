# Research team protocol (read before every run)

Three scheduled research tracks run every night, each in a fresh cloud session. Each run tests ONE idea from
its own queue, records the result honestly, and stops. The user reads only Egyptian Arabic: everything written
FOR THE USER must be in Egyptian Arabic (file names / settings / code stay in English in backticks).

| Track | Queue file | Goal |
|---|---|---|
| A | `research/TRACK_A_loss_to_profit.md` | turn losing trades / baskets / days into profit (rescue, exits, re-entries) |
| B | `research/TRACK_B_keep_profit.md`    | keep what was won: lower max DD and worst month, fix calm years (2023) |
| C | `research/TRACK_C_winrate.md`        | raise the win rate (trade level AND basket level) WITHOUT lowering net profit |
| D | `research/TRACK_D_new_engines.md`    | NEW independent engines to make the bot much stronger (3 runs a day) |

## Setup (every run)
1. Repository `bahaabasheir15-dot/bob_sim_bot`. `git fetch origin claude/bot-analysis-optimization-82i7f1` and merge
   it into your branch first, so you start from the latest results of all tracks.
2. Read `CLAUDE.md`, this file, your track's queue file, the end of `research/RESULTS_AR.md`, and the rejected
   list in `CLAUDE.md` + `analysis/v38_deep_analysis_AR.md` (sections 28-77). NEVER re-test a rejected idea
   without a clearly new mechanism.
3. Data: `data/xauusd_plus_m1_2023_2026.npz` (load with `sim.data.load_npz`). Simulator: `sim/hiwin_sim.py`.

## CURRENT BASELINE (2026-12-04): v46.1 (confirmed in MT5 tester from $2,000; the user's real account starts at $2,000)
Every idea is compared to V461. Older baselines below are history only.
The scheduled task prompts may still say "v45.7 baseline" or "v45.75": the user approved on 2026-12-04 that V461
replaces them. Use V461.
```
V460 = dict(use_b1=False, atr_hard_min_pct=0.14, recover_tp_atr=0.0, use_ldn=True, use_s4=True, use_trend=False,
 tr_risk_pct=0.25, ldn_sl_mult=1.75, sl_atr=7.0, tr_max_minlot_risk=1.0, use_night=True, night_sl_pct=0.5,
 night_min_prev_pct=1.0, s6_bars=4, s6_vel=2.5, use_s6=True, use_swing=True, sw_risk_pct=0.5, night_hold_h=12,
 sw_be_pct=0.3, night_lot_mult=1.5, ldn_half_h=10, ldn_half_frac=0.5, use_afade=True, af_close=16, af_buf=0.1,
 use_mturn=True)
V461 = dict(V460, use_tpull=True, tp_risk_pct=0.15, tp_max_minlot_risk=0.5)
```
- Fixed 0.01 (`sim.research`): V461 2023 +682 / 2024 +1,562 / 2025 +4,633 / 2026 +8,172 = 15,049, max DD 391
  (V460: 593 / 1,328 / 4,153 / 7,335 = 13,408, DD 256).
- $2,000 (main target): V461 -> 1,287,891, max DD 14.4%, worst month -4.5%, years +751 / +3,014 / +32,252 / +1,249,874.
- $5,000: V461 -> 1,960,997, max DD 13.6% (V460 1,849,882, DD 12.2%).
- MT5 tester $2,000: v46.1 774,669 (rel DD 19.56%), v46.0 737,008. Tester ~= 0.6-0.66 x simulator at $2,000.
- $5,000 DD note: the 24-26 Mar 2026 lot-cap day (max lot 5.0) dominates $5k max DD for any idea that grows the
  account earlier. Report $5k at max lot 5 AND at max lot 50; judge the DD rule on the $2,000 run first.
- New EA candidates: copy `ea/XAU_HiWin_EA_v46_1.mq5` (next numbers v46.2, v46.3, ...).
- Candidates built on older baselines (v45.76 AF = already in v46.0; v45.77 recovery runner) must be re-tested on V461.

## Baseline update (2026-12-01): v45.75 is now the best version (confirmed in MT5 tester from $2,000)
Compare new ideas to V4575 = V457 + `ldn_half_h=10` (London half-hold, `ldn_half_frac=0.5` default).
- Fixed 0.01: 2023 +343 / 2024 +1,156 / 2025 +3,707 / 2026 +7,229 = 12,435, max DD 390 (year DD 390/84/296/315).
- $5,000 -> 1,614,048, max DD 16.4%, worst month -7.5%, years +802 / +5,792 / +55,577 / +1,546,878.
- $2,000 -> 910,948, max DD 18.4%, worst month -10.3%.
- Deep sweep 2026-12-01 (`research/sweeps/`): 58 single-parameter changes around V4575 -> none improves every year; new gains must come from NEW engines.

## Old baseline = v45.7 (the best version; every idea is compared to it)
```
V457 = dict(use_b1=False, atr_hard_min_pct=0.14, recover_tp_atr=0.0, use_ldn=True, use_s4=True, use_trend=False,
 tr_risk_pct=0.25, ldn_sl_mult=1.75, sl_atr=7.0, tr_max_minlot_risk=1.0, use_night=True, night_sl_pct=0.5,
 night_min_prev_pct=1.0, s6_bars=4, s6_vel=2.5, use_s6=True, use_swing=True, sw_risk_pct=0.5, night_hold_h=12,
 sw_be_pct=0.3, night_lot_mult=1.5)
```
- Fixed lot 0.01 (normalise every trade to 0.01: `net / lots * 0.01`): 2023 +323 / 2024 +1,120 / 2025 +3,750 /
  2026 +6,871 = 12,063, max DD 395. Trade win rate 74.6%; scalp-basket win rate 80.9%.
  `sim.research` does this: `python3 -m sim.research data/xauusd_plus_m1_2023_2026.npz "V457" "[variants]"`.
- Account `python3 -m sim.account_run data/xauusd_plus_m1_2023_2026.npz "[('name', dict(V457, deposit=5000.0))]"`:
  $5,000 -> final 1,475,653, max DD 16.6%, worst month -7.3%, years +761 / +5,364 / +55,573 / +1,408,955.
  $2,000 -> final 813,154, max DD 18.9%, worst month -9.9%, years +393 / +1,765 / +19,514 / +789,482.
- Note: lot-size multipliers cannot be tested at fixed 0.01 (rounding) -> use account runs for sizing ideas.
- Runs take minutes: run variants in background processes (one `account_run` variant per process, max 4).

## Pick the idea
- Take the FIRST `TODO` idea in your track file, set it to `IN PROGRESS (<UTC time>)`, commit + push at once.
- `IN PROGRESS` older than 6 hours counts as `TODO`.
- If no `TODO` is left: write 3-5 NEW ideas for your track's goal (not rejected before), add them, test the first.

## Test it (honestly)
1. Add the idea to `sim/hiwin_sim.py` as a NEW parameter, default OFF, and check the baseline numbers above
   are reproduced exactly with it off.
2. Fixed-lot test of the idea at 3+ nearby settings (or account runs for sizing ideas).
3. Account runs at $5,000 AND $2,000 for the middle setting.
4. ACCEPT only if ALL are true:
   - net higher in EACH year 2023, 2024, 2025, 2026 (or equal within 2% with lower DD that year);
   - at least 2 of 3 nearby settings also pass (no isolated lucky value);
   - account runs: max DD not higher by more than 0.5 point, worst month not worse by more than 0.5 point;
   - Track C only: the win rate rises AND total net is not lower;
   - it makes sense as market behaviour.
   Otherwise REJECT. Most ideas are rejected; that is normal and honest.

## Record (every run, accepted or not)
- Track file: status `ACCEPTED` / `REJECTED (<one-line reason>)`.
- `research/RESULTS_AR.md`: append `## [<track letter>] <date> — <idea>` in Egyptian Arabic: the idea in simple words,
  numbers per year (fixed lot) + account runs, the decision and why. Short.
- `research/results.jsonl`: append ONE json line (ALWAYS this flat schema):
  `{"date":"YYYY-MM-DD","track":"A","idea":"<short Arabic title>","decision":"ACCEPTED|REJECTED",
    "y2023":..,"y2024":..,"y2025":..,"y2026":..,"total":..,"dd":..,"win_pct":..,
    "acc5k_final":..,"acc5k_dd":..,"acc2k_final":..,"acc2k_dd":..,"note":"<one Arabic line>"}`
  (fixed-lot numbers per 0.01; use null for anything not measured).
- If ACCEPTED: create the next EA candidate in `ea/` (copy `ea/XAU_HiWin_EA_v46_1.mq5`, or the newest accepted
  candidate, implement the change exactly as in the simulator, new version number, SAME magic 20263255, header
  comment with the evidence). Add one line to `CLAUDE.md` "Current state": NEW CANDIDATE, NOT tested in MT5,
  NOT deployed.
- Commit, then push to `claude/bot-analysis-optimization-82i7f1` (fetch + merge and push again if rejected; if
  pushing there is not allowed, push your own branch and say so in the result line).
- `git checkout -- sim/__pycache__` before committing.

## Hard rules
- Never touch the user's live accounts, never say something was deployed, never tell the user to deploy a
  candidate before an MT5 tester run confirms it.
- Never accept an idea that works only in some years; never tune on one year.
- Never raise risk (lot, risk %) and call it an improvement; a bigger lot is the user's decision.
- One idea per run. Stop after recording it.
