# Track B — keep the profit (lower drawdown, worst month, calm years)
Status: TODO / IN PROGRESS (time) / ACCEPTED / REJECTED (reason). Already rejected: drawdown throttle, monthly stop,
volatility-regime model, ML trade filter, profit-lock floor (cut 2025/26), allocation by inverse vol / momentum (log 77).

1. REJECTED (2026-11-27: every year lower, $5k 1.48M -> 1.10M; $2k DD 23.2%) — Volatility-target lot: scale every engine's lot by (median daily ATR% of last 60 days / today's daily ATR%), clipped 0.7-1.3.
2. REJECTED (2026-11-28: ~no effect; 2024/2025 lower in all 5 settings; $2k 813k -> 750k) — News blackout: no new scalps 15:00-17:00 server on the first Friday of each month (NFP) and on US CPI days (2nd week Wed/Thu heuristic); check every year.
3. REJECTED (2026-11-29: 6%/8% lower every year; 4% DD 16.6->13.0% but 2025/2026 -2.5..-2.8%) — Weekly profit keep: after the week is >= +X% (X = 4/6/8), next scalps that week at 0.5x lot.
4. REJECTED (2026-11-30: after 1-2 stops lower in 2023/2025/2026, after 3 never fires; $5k DD 16.8%) — Scalper daily loss stop per engine: after 2 stopped scalp baskets in one day, no more scalps that day.
5. REJECTED (2026-12-01: every width window lower (9,516-11,016 vs 12,063); narrow channels made 2023 money; $5k 1.12M) — X1 only when the 120-H4 channel width is between 3% and 12% (calm 2023 channels too narrow?) — re-check with account runs.
6. REJECTED (2026-12-01: close 19/20/21 -> 12,297/12,400/12,431, 1-2/4 years) — Friday: close all scalp baskets at 20:00 server Friday (no weekend gap risk) — check every year.
7. REJECTED (2026-12-02: every year lower; 20/50 $5k 1.27M DD 14.6% vs 1.61M 16.4% - weaker trade-off than the v45.8 brain) — Equity-curve filter per engine: trade an engine at 0.5x when its own 20-trade equity curve is below its 50-trade average.
8. IN PROGRESS (2026-12-03 00:50 UTC) — Companion engine for calm years: Asian-range fade (sell top / buy bottom of 00-07 range when daily ATR is low) at 0.25x lot - check 2023 and correlation.
9. TODO — X1 channel H1 version (sw_n on H1 bars) as a separate small engine X3 at 0.25% risk - more trades in calm years?
