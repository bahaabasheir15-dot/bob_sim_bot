# Track D — NEW INDEPENDENT ENGINES (goal: make the bot much stronger, ideally double the profit per unit of risk)
Runs 3 times a day (10:23, 14:37, 21:49 Cairo). Tuning the current engines is exhausted (deep round 2026-12-01:
58 settings, nothing). Big gains came only from new engines that earn at OTHER times / in OTHER regimes
(X1 = +60%, night N1). So this track builds and tests one NEW engine (or a new version of one) per run.
Baseline = v46.1 (V461 in research/PROTOCOL.md, "CURRENT BASELINE"). Older entries below were judged against v45.75.
Status: TODO / IN PROGRESS (time) / ACCEPTED / REJECTED (reason).

How to judge an engine (on top of the PROTOCOL rules):
- First test the engine ALONE (fixed 0.01): it must be positive in at least 3 of 4 years, PF >= 1.15, >= 60 trades.
- Then ADD it to v46.1: every year better at fixed lot; account runs $5,000 and $2,000: max DD not higher by more
  than 0.5 pt and worst month not worse by more than 0.5 pt. Also report monthly correlation with v46.1 and the
  return / max DD ratio (the real "stronger" measure).
- 3 of 5 nearby settings must pass. Never accept a risk increase as an improvement.
- Write the engine as a NEW sim parameter, default OFF (sim/hiwin_sim.py) so v46.1 is reproduced exactly when off.
- Already rejected, do not repeat: silver (log 41), Monday gap fill, NY breakout, previous-day breakout, fading London,
  liquidity sweep, FVG / order block / CHoCH / MA21 retest / RSI / Ichimoku / S&R rejection (log 79-85), fast M1 scalping
  (log 78), counter-trade rescue H (log 77), trend T1 H1 (off since v45.5), X2 second Beaver set.

1. ACCEPTED (candidate v45.76, NOT tested in MT5; guards tested and useless, plain AF kept; $5k DD +3pt explained by the 5.0 max-lot cap on 24 Mar 2026, with max lot 50 DD 19.8 -> 19.2%) — Asian-range fade AF (sim param `use_afade`, track B 2026-12-03: every year better, $2k better, but $5k DD
   16.4 -> 19.4% in March 2026) ONLY when no scalp basket is open and no scalp basket was stopped today; also try AF
   with its own daily loss cap (stop AF for the day after one loss). Goal: keep its 2023 gain (+60%) without the DD.
2. REJECTED (2026-12-04: only 65 trades in 4 years, win 52%, engine +206 per 0.01 mostly 2026; added to v45.75 2024 1,155 (DD 84 -> 124) and 2025 3,673 lower; check at 14:00 -> engine -9) — Pre-New-York continuation: if gold moved >= 0.5 daily ATR from the 10:00 open by 15:00 server, trade in that
   direction at 15:30 (stop 0.6 x that move, target 1R, close 19:00). Check every year.
3. REJECTED (2026-12-04: engine ~0 (NR7 +23 per 0.01 in 4 years, 150 trades, win 46%; NR4 -297; NR10 +170); 2023 lower in ALL 7 settings (180-281 vs 343), DD 390 -> 444-523) — Daily NR7 / inside-day compression breakout: after the narrowest range of 7 days, stop orders at that day's
   high/low for the next day, stop = the range, target 2 x range, close at day end. Small risk (0.25%).
4. ACCEPTED earlier (engine MT, now in v46.0, log 91; marked 2026-12-04) — Month-turn flow: long at the close of the last trading day of the month, exit after 1 / 2 / 3 days, stop 1%.
   Accept only if positive in every year and adds without raising DD.
5. REJECTED (2026-12-04, vs V461: engine negative in all 7 settings (-101 to -331 per 0.01, win 35-49%); NFP-only -134; total 14,718-14,948 vs 15,049) — US data-release drift: on NFP / CPI days (heuristic dates), after the first 15 minutes from 15:30 server,
   trade in the direction of that 15-minute candle, stop = its range, target 2R, close 19:00.
6. REJECTED (2026-12-05, vs V461: 2 ATR = only 24 trades in 4 years (+343) and 2025 4,512 vs 4,633; 1.5 ATR 60 trades but 2024/2025 lower; 1.2 ATR +117; entry 14:00 -77; trading WITH the move -261) — Big-day reversal: after a day that moved >= 2 daily ATRs, fade at the next day's 10:00 with stop 1 ATR,
   target 1 ATR, close 21:00 (the opposite of the night engine's continuation; check that it does not cancel N1).
7. REJECTED (2026-12-05, vs V461, PROMISING: stop 1 range = 920/1,604/5,026/8,344 = 15,895 every year better but year DDs higher; neighbours stop 0.75/1.25, tp 0.75, buf 0.1, Monday-to-12h fail, only one/week, tp 1.5, Tue-Wed pass; $2k 1,342,735 DD 14.4 -> 12.2% but worst month -4.5 -> -6.8%; $5k 2,002,822 DD 13.6 -> 10.9%; see idea 19) — Weekly range: Monday's H4 high/low (00:00-16:00 server) broken Tuesday-Thursday -> trade the break once per
   side, stop = half the range, target = range, close Friday 20:00.
8. ACCEPTED (2026-12-05, vs V461: X3 192 H1 + no same-direction X1/X3, risk 0.15%; fixed 15,049 -> 15,957 every year better but DD 391 -> 492; neighbours 240/tp2/sl0.6 pass, 144 fails; $2k 1,326,213 DD 14.4 -> 12.2% worst -4.5 -> -4.1%; $5k 2,008,233 DD 13.6 -> 12.8%; $5k max lot 50 DD 18.0 -> 23.6%; candidate ea/XAU_HiWin_EA_v46_3.mq5 NOT compiled/tested) — Second X1 channel as a separate engine on a FASTER channel (48 H4 bars) with half risk and NO overlap with
   X1 in the same direction (X2 = second Beaver set with a 0.5% TP was rejected; this one keeps the 3% TP).
9. REJECTED (2026-12-06, vs V462: only 15-40 trades in 4 years (below 60), DD 378 -> 520-762; 2023 lower with 55-day / 2-ATR / 4-ATR; with no same-direction X1 the engine is -140 (= its gain is X1's trends); 10-day test held one trade for years) — Daily Donchian 20/55 trend engine (enter on a D1 close beyond the 20-day channel, chandelier exit 3 ATR,
   0.25% risk); compare with X1 so it is not the same trades.
10. SKIPPED (1 and 8 passed) — If none of 1-9 pass: write 5 new engine ideas from gold-specific behaviour seen in the trade logs
    (times of day where v46.1 does NOT trade, regimes where it loses) and test them.

Added 2026-12-03 from an internet review (papers on gold intraday timing; Quantpedia; strategy catalogues):
11. REJECTED (log 90 screen: NY version only 2026 positive (-8/-27/-17/+660), London -8) — Intraday momentum (Gao-Han-Li-Zhou 2018; Chinese gold futures study): the return from the previous day's
    close to the first 30 min after 15:30 server (NY open) predicts the last 30-60 min before 23:00; trade the last
    hour in that direction. Also test the London open (10:00) version.
12. REJECTED (log 90 screen: AM->PM short -228; PM->AM long +799 but 2026 -708, DD 1,796) — London fix timing (Baur; "Fixing the fix"): gold tended to fall between the London AM fix (12:30 server)
    and PM fix (17:00 server) and rise from PM fix to next AM fix. Test a short 12:30->17:00 and a long 17:00->next
    12:30 (night engine N1 already covers 01:05-04:00; make sure it does not double it).
13. REJECTED (log 90 screen: no weekday steady every year) — Weekday effect per engine and as a stand-alone (Tokyo/London/NY weekday paper): accept only if the same
    weekday is weak/strong in all 4 years.
14. REJECTED (log 90 screen: only 34 trades; log 91 rejected (a year lower)) — Holiday drift (Quantpedia Thanksgiving/Christmas): long gold the day before US holidays, exit next day.
15. REJECTED (log 90/91: FOMC long -101, candle version 2025 lower in all 9 settings) — FOMC-day drift: long/short gold from 2 h before to 2 h after FOMC statements (heuristic dates or a list).
16. REJECTED (log 90 screen: pivots R1/S1 -897) — Daily pivot points (classic P/R1/S1): fade the first touch of R1/S1 in the London/NY session with a stop
    beyond R2/S2; compare with the scalper (no overlap).
17. REJECTED (log 90 screen: Keltner M5 pullback -681) — Keltner/volatility-channel pullback on M5 (public "pullback window" XAUUSD strategy, PF ~1.6 self-reported).
18. REJECTED (2026-12-06, vs V462: TD setup count on H4 as X1 exit cuts the big winners: X1 net 5,289 -> 2,361-5,091, total 12,368-14,999 vs 15,197 for counts 8/9/11/13; 2023 and 2025 lower in all) — TD Sequential 9/13 exhaustion as an EXIT for X1 / London (not entry).

Record exactly as PROTOCOL.md says (track letter D, heading `## [د] <date> — <idea>`), one line in results.jsonl
with the flat schema (date, track, idea, decision, y2023..y2026, total, dd, win_pct, acc5k_final, acc5k_dd,
acc2k_final, acc2k_dd, note).
19. REJECTED (2026-12-06, vs V462: cause of the bad month = Feb 2023 min-lot risk at $2k; with a min-lot cap 0.75% + one trade/week the center passes ($2k 1,437,306 DD 12.2% worst -4.7%, every year better; $5k 2,207,320 DD 10.8%) but only 1 of 5 neighbours passes (stop 0.75/1.25 range, cap 0.5/1.0 fail on worst month or 2024; tp 1.5 passes) = fragile) — Follow-up of 7 (Monday range breakout WR, sim `use_wkr`): find why the $2k worst month gets worse (-6.8% vs -4.5%) and test WR at 0.15% risk and with one trade per week (`wk_one`) + Tue-Wed only (`wk_last_wd=2`); accept only if worst month <= baseline + 0.5 pt and 3 of 5 neighbours pass.

20b. DONE -> v46.3 stays REJECTED (2026-12-08, vs V462: $5k X3 never min-lot forced (caps 0.3/0.5/1.0/2.0 all 2,195,678 DD 12.4%); $2k caps 0.5-2.0 identical (1,404,130 DD 12.2%) but cap 0.3 = 1,386,196 DD 14.2% (= V462 14.2%), 2023 770 = V462: the $2k DD gain came from min-lot X3 trades at 2-3x the planned 0.15% risk = a risk increase for small accounts) — X3 min-lot check: at today's gold (~3,574) a 0.01 X3 lot risks ~0.8% of $2,000 vs the planned 0.15% (5x), and ~0.4% in Jan 2023. Re-test v46.3 on V462 with `x3_max_minlot_risk` 0.3 / 0.5 / 1.0 (default 2.0 lets min-lot forcing through) at $2,000 and $5,000; report how much of the $2k gain came from min-lot forcing. If the gain only survives with forced min lots, mark v46.3 as a risk increase (not an improvement) for small accounts.

Added 2026-12-07 (queue empty; ideas from hours where v46.2 does NOT trade):
20. REJECTED (2026-12-07, vs V462: total lower in all 5 windows (14,679-15,065 vs 15,197), 2024/2025 lower, DD up to 542; win % up (66.5 -> 67-68%) but Asian fades lose big without rescue legs) — Asian-hours S6: the S6 velocity-exhaustion fade (4 M5 candles >= 2.5 ATR, close back past the middle) also from 02:00 to 07:00 server, at 0.5x lot (the scalper is off then; only N1 and the AF range run).
21. REJECTED (2026-12-07, vs V462: engine negative in 6 of 7 settings (-144 to -304 per 0.01, win 39-45%); entry 20:00 +103 but 2023/2025 lower; big days keep running into the close) — Late-NY fade 21:00-23:00 server (no engine trades then): fade a >= 1 D1-ATR day move in the last 2 hours with a small target (0.2 ATR) and a time exit at 23:00.
22. REJECTED (2026-12-07, vs V462: engine negative in all 6 settings (-46 to -268 per 0.01 when L1 did not trade, 53-110 trades; every day -1,432 over 894 trades, win 46%)) — London breakout second session: a NY-range (15:30-17:00) breakout 17:00-20:00 with the L1 rules (stop 1.75 range, target 1 range, close 21:00), only on days L1 did not trade.
   UPDATE 2026-12-07 (main session): MT5 tester $5,000 of v46.3 = +0.7% only vs v46.2, 2025 lower, X3 itself negative 2023/2024 per 0.01 (log 106) -> v46.3 REJECTED. Item 20 is now LOW priority (only worth it if a min-lot guard makes X3 positive every year on its own).

Added 2026-12-08 (queue would be empty after 20b):
23. REJECTED (2026-12-08, vs V462: engine alone PF 1.13 (< 1.15), 573 trades, win 42%, +17/+116/+514/+193 per 0.01; added: center every year better (16,001 vs 15,197) but DD 378 -> 514 and 0 of 8 neighbours pass (valid 1/3, rr 1.5/3, buf 0/0.15, hold 12 h each lose 2023 or 2026 or 2024); engine 2026 swings -282..+1,727 = noise) — H4 inside-bar breakout: an H4 candle fully inside the previous one (mother bar); stop order at the mother high/low +-0.1 ATR, stop = other side of the mother bar, target 2R, valid 2 H4 candles, risk 0.15%. Different from daily NR7 (rejected): intraday, mother-bar stop.
24. REJECTED (2026-12-08, vs V462: engine PF 0.86-0.99 in all 7 continuation settings (mult 2/2.5/3, tp 1/1.5/2, hold 4/6/12 h; 268-935 trades), 2026 negative in all; total 14,781-15,189 vs 15,197; fade version PF 1.04 but 2023/2024 negative (-153/-101) - gold H1 impulses neither continue nor reverse reliably) — H1 impulse continuation: an H1 candle >= 2.5 H1-ATR that closes in its outer 20% -> enter next H1 open in its direction, stop at the candle middle, target 1.5x the stop, close after 6 h (S6 fades M5 runs; this follows H1 impulses - check they do not cancel).
25. REJECTED (2026-12-09, vs V462: engine PF 0.75-0.91 in all 8 settings (n 60/100/150, rr 1.5/2/3, valid 4/8/12 h, range 10/20 bars; 145-330 trades), 2024 and 2026 negative in all; total 14,718-15,019 vs 15,197, DD up to 463 - gold H1 squeezes break both ways) — H1 volatility squeeze: Bollinger(20,2) width at its lowest of 100 H1 bars -> stop orders at the 20-bar high/low, stop = squeeze middle, target 2R, cancel after 8 h, risk 0.15%.

Added 2026-12-10 (queue empty):
26. REJECTED (2026-12-10, vs V462, near miss: engine alone PF 1.20, 340 trades, -28/+43/+59/+208 per 0.01; added 15,479 (+1.9%) with 2024-2026 better, neighbours 0.5%/1.0% also +2%, but 2023 lower in ALL momentum settings (647-670 vs 691, -3..-6%); buys only 2026 lower, sells only 2024/2025 lower, fade PF 0.99, entry 20:00 / stop 1% PF 1.04-1.05. Gain mostly 2026) — Evening drift (EV): after a day that is >= +0.7% from its open at 21:00 server, trade the same way from 21:00 to 23:45 (before the daily break, no swap), stop 0.5% (like N1 = the night continuation, but in the 21:00-24:00 gap where no engine trades). Test both directions and the 0.5/1.0% thresholds.
27. ACCEPTED (2026-12-10, vs V462, at 3R: fixed 15,197 -> 16,161 every year better (695/1,762/5,284/8,420), DD 378 -> 499; engine alone +4/+174/+630/+192 PF 1.52 122 trades; 5/7 neighbours (2.5R ~equal, 3.5R, 4R, 72 h, sw 6/15) pass; $2k 1,359,560 -> 1,398,907 every year better DD 14.2 = 14.2% worst -4.4 = -4.4%; min-lot cap 0.2: 1,380,218 still every year better; $5k 2,050,923 -> 2,135,829 DD 13.2 = 13.2%, max lot 50 DD 18.0 -> 16.9%; candidate ea/XAU_HiWin_EA_v46_4.mq5, NOT tested in MT5. At 2R the center failed 2023 by 2%) — H4 EMA50 pullback in a D1 trend (D1 close > D1 EMA50 > EMA200): buy the first H4 touch of the H4 EMA50 that closes back above it, stop under the 10-bar H4 low, 2R, 5 days, risk 0.15% (P1 is the same on H1/EMA20 - check overlap).
28. REJECTED (2026-12-10, vs V462: momentum version negative (PF 0.23-0.62, only 6-33 trades). FADE of the 01:00-02:00 move looked good at 0.3 D1 ATR (722/1,673/4,694/8,483 = 15,573 every year better) and 0.25 (15,661) but only 37/53 trades (< 60); with enough trades (0.15/0.2 ATR, 78-120 trades) 2025 is negative in all 7 settings (-117..-220) and 2025 total below V462 -> small-sample luck) — Tokyo-open momentum: the direction of the 01:00-02:00 server move (>= 0.3 D1 ATR) continued until 06:00, stop = that hour's range; sells only, or both if N1 is not open (N1 buys 01:05-04:00).

Added 2026-12-11 (queue empty; trend-pullback family worked: P1, HP):
29. REJECTED (2026-12-11, vs V462, near miss: engine alone PF 1.33, 182 trades, +33/+17/+201/+460; added fixed 15,907 every year better (tp 3% 16,558, stop 0.7% 16,312, run 0.8% 15,834 also every year) but DD 378 -> 562; $2k 1,410,447 every year better but WORST MONTH -4.4 -> -7.7% (tp3 -7.6%), DD 14.2 -> 14.5%; stop 0.7% keeps -4.4% but 2023 = 770 (not better); $5k 2,136,850 DD 13.2 -> 13.9% (> +0.5 pt), worst -5.1 -> -5.6%. Retest trades cluster in the same bad month as X1 losses) — X1 level retest (RT): after an X1 breakout ran >= 0.5% beyond its level, the first return to the level (+-0.05%) within 5 days enters the breakout direction; stop 0.45%, target 2%, risk 0.15%. Not X1 re-arm (rejected = second break); this buys the pullback.
30. REJECTED (2026-12-11, vs V462: weekly trend = D1 EMA100 (~W1 EMA20). Fixed lot looked strong: 754/1,689/5,182/8,935 = 16,560 every year better, engine +62/+101/+528/+708 PF 1.70 68 trades, 5/7 neighbours; BUT account runs fail: $2k 1,377,438 (+1.3%) with 2023 757 vs 770, 2024 3,041 vs 3,106, DD 14.2 -> 14.8%; $5k 2,071,297 2023 1,369 vs 1,512, DD 13.2 -> 14.4%; rr4/trend50 same. The 5-day stop is wide, so 0.01 lot overweights the engine vs its real 0.15% risk size) — D1 EMA20 pullback in a weekly trend (W1 close > W1 EMA20): D1 candle touches D1 EMA20 and closes back; stop under the 5-day low, 3R, 15 days, risk 0.15%.
31. IN PROGRESS (2026-12-11 19:30 UTC, baseline V462) — M30 EMA50 pullback with H4 trend (H4 EMA50 > EMA200): M30 candle touches M30 EMA50 and closes back; stop under the 10-bar M30 low, 3R, 24 h, risk 0.1% (more trades than P1/HP; check overlap with the scalper).
