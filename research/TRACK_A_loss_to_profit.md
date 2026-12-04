# Track A — turn losses into profit
Status: TODO / IN PROGRESS (time) / ACCEPTED / REJECTED (reason). Already rejected (do not repeat): counter-trade
rescue H for every engine, reverse after stop, second-chance London, London recovery leg, London/night/scalp longer
holds beyond v45.7, tighter group stop, harvest (v45.9 is a separate candidate), brain size cut (v45.8 candidate),
rebound sizing after a loss (log 77).

1. REJECTED (2026-11-27: 2024 1,050 vs 1,120; $5k DD 20.5%) — X1 re-arm: after an X1 trade is stopped, keep its level armed for a second break in the same H4 candle window (one retry).
2. REJECTED (2026-11-27: 2023 worse in all 5 settings (242-285 vs 323); $5k 1.24M vs 1.48M, $2k DD 22.5%) — X1 structure stop: stop below the last H4 swing low / above swing high (capped 0.3-0.7%) instead of a fixed 0.45%.
3. REJECTED (2026-11-28: only 2.0x passes (isolated); 1.25x/1.5x lower 2023, DD 17.5-18.5%; also raises leg risk) — Scalper recovery leg size 1.5x / 2x of the original (recover_lot_mult) with the 7 ATR group stop; group target at the average.
4. REJECTED (2026-11-29: 2.5-3.5 lower 2024/2025; 2.2-2.3 pass fixed lot but 2024 lower in all account runs and 2.25 $5k DD 20.5%) — Scalper: recovery leg at 2.5 / 3 ATR instead of 2 ATR (later leg = better average) — check 4 years.
5. ACCEPTED (2026-11-30: hold 10 h; 8/10/12 h pass; fixed 12,063 -> 12,435; $5k 1.61M DD 16.4%; candidate ea/XAU_HiWin_EA_v45_75.mq5, NOT tested in MT5) — London losing trade at 21:00: close half, keep half with stop at entry until 02:00 (not the full hold already rejected).
6. REJECTED (2026-12-01 deep round: 12,435 -> 12,285, 0/4 years better) — Scalp basket stopped -> the NEXT scalp of the same day only in the direction of the move that stopped it.
7. REJECTED (2026-12-01: impossible - gold opens 01:00 server, earlier entry just skips the night; 12,110) — Night engine: when yesterday's bot day was negative, enter 30 min earlier (01:05 -> 00:35) with the same stop.
8. REJECTED (2026-12-01: full fill loses (-293); half fill +98 but 2023 lower in all 7 settings; $5k 1.62M ~ same) — Monday gap-fill engine: if gold opens Monday >= 0.3% away from Friday's close, trade back toward the close (target = Friday close, stop = gap size), small lot.
9. REJECTED (2026-12-02: total +6% but 2023/2024 lower in all 5 settings; $5k DD 16.4->19.5%, $2k DD 18.4->26.0%) — X1 stopped-out trade: if price re-breaks the same level within 2 H4 candles, re-enter with HALF risk (re-arm at full risk was rejected).
10. ACCEPTED (2026-12-03: fixed 12,435 -> 12,584 every year better, 4/5 neighbours; $2k 969,914 DD 18.1%; $5k DD 18.2% only on the 24 Mar 2026 lot-cap day, max lot 50 DD 19.8 = 19.8%; candidate ea/XAU_HiWin_EA_v45_77.mq5, NOT tested in MT5) — Recovery-leg runner: when a rescued scalp basket gets back to its average, close the original only; the recovery leg R keeps running toward the original entry (stop near the average, so the basket is already ~0), normal time stop. Turns break-even baskets into winners.
0. IN PROGRESS (2026-12-04 23:20 UTC) — Re-test the recovery-leg runner (`rec_runner=True`, v45.77) on the NEW baseline V461 (fixed lot, $2,000, $5,000 at max lot 5 and 50). If it passes, build `ea/XAU_HiWin_EA_v46_2.mq5` from v46.1.
11. TODO — X1 stale exit: an X1 trade that has not reached its break-even trigger after N H4 candles (4/6/8) and is losing is closed at market (smaller losses than the full 0.45% stop).
12. TODO — After a stopped scalp basket, the rest of that day's scalp limit entries sit deeper (InpLimitATR 0.3 -> 0.5/0.6): better prices on the days that already lost.
