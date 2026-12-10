# Track C — higher win rate WITHOUT lower profit
Status: TODO / IN PROGRESS (time) / ACCEPTED / REJECTED (reason). Measure BOTH: trade win % and basket win %
(scalp original + its R leg = one basket). Known: smaller targets alone raise win % but cut profit (log 74).
Current: trade 74.6%, basket 80.9%; L1 59%, X1 69%, N1 81%, scalper 82%.

1. REJECTED (2026-11-27: win 77.5% but net 11,469 < 12,063) — London partial target: close half at 0.5 range, move stop to entry, rest to 1 range.
2. REJECTED (2026-11-28: win 74.6% -> 73.9%, net 12,063 -> 10,423-11,066 in all 4 settings; $5k 1.23M) — X1 partial: close half at +1.0% (and +0.7%), rest to 3% with break-even.
3. REJECTED (2026-11-29: total win flat 74.6%, net 12,063 -> 11,345-11,653; night net 1,151 -> 433-741; $5k 0.97M) — Night engine fixed target +0.3% / +0.4% (exit early when reached, else normal exit).
4. REJECTED (2026-11-30: win 74.6->81.9%, basket 81.1->85.2% but net 12,063 -> 11,205-11,681 in all 4 settings; $5k 1.24M) — Scalper split: half at 0.3 ATR, half at 0.5 ATR.
5. REJECTED (2026-12-01: win flat 74.6%, L1 win 59.4->59.3%; 2024 lower in all 4 settings) — London: skip breakouts whose 5-min breakout candle closed in the lower/upper third (weak close) — win % and net.
6. REJECTED (2026-12-01: run 1.0/1.5/2.0 daily ATR -> 11,407/12,254/12,390, win flat) — X1: skip breakouts when price already ran > 1.5 daily ATR today (late breakouts fail more).
7. REJECTED (2026-12-01: body 0.3/0.5/0.7 -> win 70.0 -> 66.9-68.3%, net lower) — Scalper S6: require the fade candle body > 50% of its range.
8. REJECTED (2026-12-02: zero effect - scalper already trades only 07-21 server; identical trades for 10/15/30/60 min windows) — Scalper: skip entries in the 15 min before the daily rollover spread spike (23:45-00:15 server) - win % and net.
9. REJECTED (near miss) — Recovery-leg target slightly above average (group target avg + 0.1 ATR) - basket win % and net. → `recover_tp_atr` 0.1: 354/1,134/3,767/7,220 = 12,474 (+0.3%), basket win 81.1% -> 96.3%, but trade win 70.0% -> 69.8% (R leg win 88.7 -> 86.5%); protocol needs trade AND basket win up. Neighbours 0.15/0.2 pass years, 0.05/0.3 fail.
10. REJECTED (2026-12-04: X1 win stays 69.2% at every lock (BE exits were already small winners); net falls 12,435 -> 12,320 / 11,930 / 11,357 / 10,863 for 0.03 / 0.04 / 0.05 / 0.08%, 2025 -2 to -34%) — X1 break-even lock 0.02% -> 0.04-0.08% of price (`sw_be_lock_pct`): break-even exits become real small winners after spread/commission.
11. REJECTED (2026-12-05, vs V461: trade win 66.5% -> 67.9-70.7% and L1 win 47% -> 53-66%, but net lower in ALL 5 settings 14,128-14,836 vs 15,049, 2026 -3 to -8%) — London L1 break-even: after +0.5 range in profit move the stop to entry + 0.05 range (`ldn_be_at`, `ldn_be_lock`), check against the v45.75 half-hold.
12. REJECTED (2026-12-06, vs V462: trade win 66.5% -> 66.9-68.7%, AF win 67.5% -> 70-81%, total 15,241-15,294 vs 15,197, but 2023 (607-690 vs 691) and 2025 (4,545-4,624 vs 4,654) lower in all 5 settings) — AF target 0.5 -> 0.3 range on the v46.0 base (AF win 67.5% -> ~78% in the track D run; check every year).
13. REJECTED (2026-12-07, vs V462: S5 in the sim = 122 trades, win 89%, +256; without it trade win 66.5 -> 66.1%, basket 82.7 -> 82.1%, every year lower (684/1,513/4,523/8,169 = 14,889), DD 378 -> 399) — Drop scalper setup S5 (net negative in the v45.7 MT5 tester, -1,049): trade win % and basket win % should rise if its win rate is below average; deep sweep on v45.75 found no every-year gain, re-check on V462.
14. REJECTED (2026-12-08, vs V462, near miss: 2024 lower in all 9 settings; 0.75-1.25R lower total (14,907-15,149); 1.5/1.75/2R +0.4..+1.4% total (15,294-15,404) with 2023/2025/2026 better but 2024 1,533-1,563 vs 1,588 and 2024 DD 142 vs 141; trade win 66.5 -> 66.6-66.9%) — P1 (pullback engine TP) break-even: after +1R move the stop to entry + 0.1R (3R target unchanged) - more P1 wins without cutting the big ones?
15. REJECTED (2026-12-09, vs V462: gold opens 01:00 so the 'drift' = price at 01:05 vs yesterday's close; need above close (margins -0.1/-0.05/0/+0.05/+0.1%) -> total 14,624-15,129 vs 15,197 in all 5, 2023/2025/2026 lower, DD 378 -> 414-439; trade win 66.0-66.6% vs 66.5% (N1 win up to 83% but fewer winners)) — Night N1: take the trade only when the 00:00-01:05 drift is already in the buy direction (price above the day's first tick) - higher night win %?

Added 2026-12-10 (queue empty):
16. IN PROGRESS (2026-12-10 02:15 UTC, baseline V462) — London L1: no new breakout entry after 12/13/14/15/16 server (default last entry 19; late breakouts have less time to reach the target before the 21:00 close). Existing sim param `ldn_last_entry`.
17. TODO — Month-turn MT: skip when the month is already up > 5% (exhausted buying) - MT win % and net.
18. TODO — X1: no new X1 on Friday after 16:00 server (weekend gap against fresh breakouts) - X1 win % and net.
19. TODO — AF: fade only when the Asian range middle is within 0.3 D1-ATR of yesterday's close (balanced night = range holds).
