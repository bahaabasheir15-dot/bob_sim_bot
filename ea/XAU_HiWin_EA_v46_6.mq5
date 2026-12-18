//+------------------------------------------------------------------+
//|  v46.6 (CANDIDATE 2026-12-18, research track B idea 23, NOT tested in MT5)
//|  = v46.2 + ENGINE A2 (from v46.5) + ENGINE HP (from v46.4), same code and inputs.
//|  Simulator 2023-2026 (V462 = v46.2):
//|    fixed 0.01:  v46.2 691/1,588/4,654/8,264 = 15,197 DD 378
//|                 +A2   859/1,862/4,616/8,594 = 15,930 DD 339
//|                 +HP   695/1,762/5,284/8,420 = 16,161 DD 499
//|                 +both 863/2,035/5,246/8,750 = 16,894 DD 477
//|    $2,000: v46.2 1,359,560 DD 14.2% | +A2 1,421,486 DD 13.5% | +HP 1,398,907 DD 14.2%
//|            +both 1,534,890, every year better than each alone, DD 13.5%, worst month -4.4%
//|    $5,000: v46.2 2,050,923 DD 13.2% | +A2 2,258,875 DD 10.9% | +HP 2,135,829 DD 13.2%
//|            +both 2,349,099, every year better than each alone, DD 11.0%, worst month -5.2%
//|  Switch either engine off: InpUseA2Fade = false (= v46.4), InpUseHPull = false (= v46.5).
//|  Small accounts: as v46.21, set InpSwMaxMinLot = 0.6.
//+------------------------------------------------------------------+
//|  v46.5 (CANDIDATE 2026-12-14, research track D idea 40, NOT tested in MT5)
//|  = v46.2 + ENGINE A2 (tag A2): AF's rules in a second quiet window.
//|  Range = highest / lowest price 12:00-15:00 (Vantage time). If the range is
//|  <= 0.3 x yesterday's D1 ATR(14), from 15:00 to 18:00 the first touch of
//|  top + 0.1 range sells, bottom - 0.1 range buys (once per side per day, one
//|  A2 trade at a time). Stop = 1 range, target = 0.5 range, forced close 18:00.
//|  Risk 0.15% of equity; skipped when 0.01 lot would risk > 0.2% (no forced
//|  min-lot trades: with 0.5% the $2k May 2023 month fell to -7%).
//|  Simulator 2023-2026 vs v46.2 (V462), fixed 0.01 lot:
//|    v46.2       691 / 1,588 / 4,654 / 8,264 = 15,197  DD 378
//|    v46.2 + A2  859 / 1,862 / 4,616 / 8,594 = 15,930  DD 339
//|    (2025 -0.8% with a lower 2025 DD; target 0.3 range: every year better)
//|    A2 alone: +168 / +273 / -38 / +330, PF 1.28, 910 trades, win 72.6%.
//|    Neighbours range 0.2/0.4, close 16:00, target 0.3, no buffer: 5 of 6 pass.
//|  $2,000: 1,359,560 -> 1,421,486, every year better, max DD 14.2% -> 13.5%,
//|          worst month -4.4% = -4.4%.
//|  $5,000: 2,050,923 -> 2,258,875, every year better, DD 13.2% -> 10.9%,
//|          worst month -5.1% -> -5.2%; max lot 50: DD 18.0% -> 16.9%.
//|  Switch it off with InpUseA2Fade = false (= v46.2 exactly).
//|  Separate candidate from v46.4 (engine HP); both wait for the MT5 tester.
//+------------------------------------------------------------------+
//|  XAU HiWin  v45                                      magic 20263255
//|  = v44.2 + ENGINE N (the night drift).
//|
//|  Academic work finds gold's return comes mostly overnight and its
//|  daytime return is flat or negative (Journal of Economics and
//|  Finance, "Overnight versus day returns in gold"). On Vantage M1
//|  2024-2026 the first server hours of the day were the strongest:
//|     mean return of hour 01: +1.3 / +3.4 / +3.9 bp (2024/2025/2026)
//|  Buy 01:05, sell 04:00 (Vantage time), Mondays skipped, real spread
//|  and commission, 0.01 lot:   2024 +113  2025 +407  2026 +719
//|  PF 1.38 on days when gold had FALLEN over the last 20 days, and
//|  PF 1.64 over Feb-Nov 2026 while gold fell from 5,400 to 3,600, so
//|  it is not just the bull market. 8 of 9 entry/exit times tried were
//|  profitable in every year.
//|
//|  $5,000 account, 2024-2026 (simulator), engine N at 0.25 x the lot,
//|  catastrophe stop 0.5% of price:
//|                     v44.2        v45
//|     final        102,823    121,285
//|     max DD         10.3%       9.8%
//|     losing months   7/35       5/35
//|     worst month    -3.5%      -6.2%   (October 2026)
//|  v45.1: the night trade is taken only after a day that moved at
//|  least 1% (up or down). Every threshold 0.5-1.5% beat "every night"
//|  in every year (fixed lot: DD 170 -> 100, PF 1.36 -> 2.28).
//|  $5,000 account: final 129,222, max DD 9.6%, worst month -3.3%.
//|  v45.2: night lot 0.25 -> 1.0 x the normal lot. 2023-2026, $5,000:
//|     final 122,327 -> 249,773   max DD 15.8% -> 15.3%
//|     worst month -4.1% -> -3.8%   2023 -328 -> -229
//|     worst single night -0.6% -> -2.6% of the account
//|  (1.5x and 2x earn more, but one bad night costs 3.9% / 5.2%;
//|   at 3x the drawdown jumps to 18.9%.)
//|  Switch the engine off with InpUseNight = false.
//|  v45.3: scalper setup S6 - velocity exhaustion (idea from the user).
//|  The last 4 closed M5 candles ran >= 2.5 ATR (Close[1]-Close[5]) and
//|  candle 1 closed back past its own middle -> fade the run with the
//|  normal scalper order (limit, TP 0.5 ATR, SL 7 ATR, one recovery leg
//|  at 2 ATR, group closes at its average). S6 ignores the ADX, spike,
//|  ATR-floor and dead-market filters (a fast run IS a spike).
//|  Simulator 2023-2026, $5,000: final 249,773 -> 374,143,
//|  years -229/+1,844/+11,450/+231,708 -> -157/+2,777/+13,118/+353,405,
//|  max DD 15.3% -> 16.4%, worst month -3.8% -> -4.6%.
//|  Every year better also at 2.2/2.8 ATR and with 3 candles at 2.2/2.4.
//|  Switch it off with InpUseS6 = false (= v45.2 exactly).
//|  v45.4: ENGINE X (tag X1) - long-channel breakout, idea taken from the
//|  Gold Beaver EA (MQL5 market 177869) and rebuilt from its tester report.
//|  At every new H4 candle: level up = highest high of the last 120 H4
//|  candles (about 20 trading days) + 0.20, level down = lowest low - 0.20.
//|  The first tick through a level opens a market trade (one per side per
//|  H4 candle). Stop 0.45% of price, target 3% of price, at +0.15% the stop
//|  moves to entry +0.02%. Risk 0.25% of equity per trade.
//|  Simulator 2023-2026, $5,000: final 374,143 -> 606,365, every year
//|  better (2023 -157 -> +149), max DD 16.4% -> 17.2%, worst month -4.6% ->
//|  -5.2%. Engine X alone (0.5% risk): positive every year, DD 7%.
//|  Every channel 96-144 H4 and target 2-4% also better in every year.
//|  NOT for accounts under ~$2,000 (min lot = several times the risk).
//|  Switch it off with InpUseSwing = false (= v45.3 exactly).
//|  v45.5: engine T OFF and engine X risk 0.25% -> 0.5%. T1 lost 87 cents
//|  for every $1 it won (tester v45.4: +4,069 net of 510,731); X1 loses
//|  41 cents. Simulator 2023-2026, $5,000: final 606,365 -> 820,502,
//|  every year better (+149/+3,459/+20,704/+577,052 ->
//|  +468/+3,915/+28,911/+782,207), max DD 17.2% -> 16.0%, worst month
//|  -5.2% -> -6.6%. X1 risk 0.4% / 0.6% and channel 96 / 144 also better
//|  in every year. Back to v45.4: InpUseTrend = true, InpSwRiskPct = 0.25.
//|  v45.6: a night trade that is LOSING at the exit time (04:00) is not
//|  closed: it waits until price is back at its entry (or 12 hours more),
//|  its stop stays where it was. After a night loss, price was back at the
//|  entry within 4 hours 69% of the time and within a day 87%.
//|  Simulator 2023-2026: night losers 89 -> 45 (fixed lot net 1,051 ->
//|  1,166). $5,000 account: final 820,502 -> 916,007, every year better
//|  (+511 / +4,162 / +33,986 / +872,348), max DD 16.0% -> 15.0%, worst
//|  month -6.6% -> -6.5%. 8, 10, 14 and 16 hours also better in every year.
//|  Back to v45.5: InpNightHoldH = 0.
//|  v45.7: engine X break-even at +0.30% instead of +0.15% (fewer winners
//|  stopped at entry before they ran), and the night lot 1.0 -> 1.5 (the
//|  night trade loses half as often since v45.6).
//|  Simulator 2023-2026, $5,000: final 916,007 -> 1,450,935, every year
//|  better (+761 / +5,364 / +55,573 / +1,384,237), max DD 15.0% -> 16.6%,
//|  worst month -6.5% -> -7.3%, losing months 9 -> 9.
//|  Break-even 0.25 / 0.35 and night lot 1.25 / 1.75 also better every year.
//|  Lower-risk choice: InpSwRiskPct = 0.4 (DD 16.1%, final 1,298,323).
//|  Back to v45.6: InpSwBEpct = 0.15, InpNightLotMult = 1.0.
//|  v46.2 (CANDIDATE, research track A 2026-12-04, NOT tested in MT5) = v46.1 +
//|  RECOVERY-LEG RUNNER. A rescued scalp group (original + leg R) still
//|  closes the ORIGINAL at the group average; the leg is no longer closed
//|  there: its stop moves to the average (group already ~0) and its target
//|  is the original's entry. The normal time stop still applies to it.
//|  Simulator 2023-2026, 0.01 lot: v46.1 682/1,562/4,633/8,172 = 15,049
//|  DD 391 -> 691/1,588/4,654/8,264 = 15,197 DD 378 (every year better);
//|  4 of 5 neighbours pass (stop 0.25/0.5 ATR behind avg, target -0.5/-1 ATR).
//|  $2,000: 1,287,891 -> 1,359,560, DD 14.4% -> 14.2%, worst month -4.5 -> -4.4%,
//|  years 770 / 3,106 / 33,517 / 1,320,166 (every year better).
//|  $5,000: 1,960,997 -> 2,050,923, DD 13.6% -> 13.2%; max lot 50: DD 18.0 = 18.0%.
//|  Switch it off with InpRecRunner = false (= v46.1 exactly).
//|  v46.1 (CANDIDATE 2026-12-04, NOT tested in MT5) = v46.0 + ENGINE TP (tag P1):
//|  trend pullback (TIOmarkets article, rule 1). H4 EMA50 > EMA200 and H4 close
//|  > EMA50 (sell = mirror); the H1 candle that just closed touched H1 EMA20 and
//|  closed back above it as a bullish candle -> BUY; stop under the lowest low of
//|  the last 10 H1 candles (0.5-4 H1 ATR); target 3 x risk; closed after 48 h;
//|  risk 0.15% of equity; skipped when 0.01 lot would risk > 0.5% (small acc.).
//|  Alone (0.01, sim): +127 / +261 / +335 / +764, all 7 neighbours positive every year.
//|  Sim $2,000: 1,124,575 -> 1,287,891, every year better, max DD 15.0 -> 14.4%,
//|              worst month -5.8 -> -4.5%.
//|  Sim $5,000: 1,849,882 -> 1,960,997, every year better, BUT max DD 12.2 -> 13.6%
//|              (fails the 0.5-point rule at $5k). Off: InpUseTPull = false = v46.0.
//|  v46.0 (FINAL CANDIDATE 2026-12-03, NOT tested in MT5) = v45.75 + AF + MT:
//|  ENGINE MT (tag MT) - month turn. On the last trading day of the month
//|  (the next weekday is in a new month), BUY at 22:30 (Vantage time),
//|  hold 24 hours, stop 1% below entry, no target. Lot = normal sizing
//|  rule x InpMTLotMult (1.0). Switch off: InpUseMonthTurn = false.
//|  Simulator 2023-2026, fixed 0.01 lot:
//|    v45.75          343 / 1,156 / 3,707 / 7,229 = 12,435  DD 390
//|    v45.75+AF       549 / 1,205 / 4,069 / 7,320 = 13,143  DD 288
//|    v45.75+AF+MT    593 / 1,328 / 4,153 / 7,335 = 13,408  DD 256
//|  $5,000: 1,614,048 -> 1,849,882, max DD 16.4% -> 12.2%,
//|          worst month -7.5% -> -4.9%, losing months 8 -> 7.
//|  $2,000: 910,948 -> 1,124,575, max DD 18.4% -> 15.0%,
//|          worst month -10.3% -> -5.8%. Every year better in all three.
//|  v45.76 (CANDIDATE, research track D 2026-12-03, NOT tested in MT5):
//|  ENGINE AF (tag AF) - fade the Asian range on quiet days.
//|  Range = highest / lowest price 01:00-07:00 (Vantage time). If the range
//|  is 0.1-0.5 of yesterday's D1 ATR(14), from 07:00 to 16:00 the first
//|  touch of top + 0.1 range sells, bottom - 0.1 range buys (once per side
//|  per day, one AF trade at a time). Stop = 1 range, target = 0.5 range,
//|  forced close at 16:00 (before New York). Risk 0.25% of equity.
//|  Simulator 2023-2026, 0.01 lot: v45.75 343/1,156/3,707/7,229 = 12,435
//|  DD 390 -> 549/1,205/4,069/7,320 = 13,143 DD 288 (every year better).
//|  AF alone: +207/+49/+362/+91, PF 1.23, 882 trades, monthly corr -0.06.
//|  $2,000: 910,948 -> 931,539, DD 18.4% -> 16.3%, worst month -10.3 -> -6.8%.
//|  $5,000: worst month -7.5% -> -5.6% BUT max DD 16.4% -> 19.4% (one day,
//|  24 Mar 2026, account > $500k at the 5.0 max lot: a scalp group lost
//|  without a rescue leg). With max lot 50 both: DD 19.8% -> 19.2%.
//|  Switch it off with InpUseAFade = false (= v45.75 exactly).
//|  v45.75 (CANDIDATE, research track A 2026-11-30, NOT tested in MT5):
//|  a London (L1) trade that is LOSING at InpLdnCloseHour (21:00) closes
//|  only half (InpLdnHalfFrac); the other half gets its target moved to
//|  the entry price and waits up to InpLdnHalfHoldH = 10 hours for price
//|  to come back (stop unchanged), then it is closed. A position too small
//|  to split keeps all of it with the target at entry.
//|  Simulator 2023-2026, fixed 0.01: 323/1,120/3,750/6,871 = 12,063 ->
//|  343/1,156/3,707/7,229 = 12,435 (2025 -1.1% with lower DD that year).
//|  8 and 12 hours also pass. $5,000: final 1,475,653 -> 1,614,048,
//|  years +802 / +5,792 / +55,577 / +1,546,878, max DD 16.6% -> 16.4%,
//|  worst month -7.3% -> -7.5%. $2,000: 813,154 -> 910,948, DD 18.9% ->
//|  18.4%, worst month -9.9% -> -10.3%. Back to v45.7: InpLdnHalfHoldH = 0.
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  v44                                      magic 20263254
//|  = v43 with wider stops on the scalper and on engine L.
//|
//|  Where v43 lost its money (tester, 2024-2026): London stops -51,945,
//|  and 16 rescued scalp groups that hit the stop -49,314.
//|  Both stops were too close: price touched them and then went on to
//|  the target. Calibrated simulator, fixed 0.01 lot, every setting
//|  better than v43 in 2024, 2025 AND 2026:
//|     London stop 1.25 / 1.5 / 1.75 / 2.0 range widths (v43: 1.0)
//|     scalper stop 6 / 7 / 8 ATR                       (v43: 5.0)
//|  Chosen: London 1.75, scalper 7 (the middle of what works).
//|
//|  $5,000 account, 2024-2026 (simulator):
//|                       v43          v44
//|     gross loss    177,529      145,366
//|     profit factor    1.52         1.69
//|     max DD          13.0%        10.3%
//|     final          96,935      105,028
//|     2024 / 2025   +1,309 / +6,088   +1,566 / +7,209
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  v43                                      magic 20263253
//|  = v42 + scalper setup S4 + ENGINE T (H1 trend follower).
//|  Both were checked on Vantage M1 2024-2026 with the calibrated
//|  simulator, with several settings each, before going in.
//|
//|  1. InpUseS4 false -> true (M15 EMA50/200 trend + RSI<35 pullback)
//|     improves every year at RSI 30, 35 and 40. Fixed 0.01 lot:
//|        RF 18.6 -> 21.5, max DD unchanged.
//|
//|  2. ENGINE T - H1 Donchian trend follower (tag "T1", own budget)
//|     close of the last H1 candle above the highest high (below the
//|     lowest low) of the InpTrendN candles before it -> enter. Stop
//|     InpTrendSLatr x H1 ATR, then trailed InpTrendTrailATR x H1 ATR
//|     behind the best price, once per hour. No target, no clock.
//|     Size: InpTrendRiskPct of equity lost if the stop is hit.
//|     Profitable in 2024, 2025 and 2026 with all 12 settings tried,
//|     longs AND shorts. At 0.25% risk it adds money without adding
//|     drawdown.
//|
//|  $5,000 account, 2024-2026 (simulator):
//|                     v42          v43
//|     final        50,934       96,935
//|     max DD        13.0%        13.0%
//|     2024           +912       +1,309
//|     2025         +3,989       +6,088
//|     median month  +2.0%        +3.5%
//|     worst month   -3.3%        -4.1%
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  v42                                      magic 20263252
//|  = v41 + ENGINE L (London breakout) + recovery group target 0.
//|
//|  Found with a simulator calibrated on Vantage M1 data 2024-2026:
//|  609 of 612 v41 tester trades reproduced, 606 with the same result,
//|  yearly profit within 5% of the tester.
//|
//|  1. InpRecoverTPATR 0.75 -> 0.0
//|     a rescued group now closes at its average entry instead of
//|     0.75 ATR beyond it. Fixed 0.01 lot, 2024-2026:
//|        net 1,798 -> 1,559   max DD 190 -> 126   RF 9.5 -> 12.4
//|     Lower drawdown in 2025 (135 -> 80) and 2026 (190 -> 126).
//|
//|  2. ENGINE L - London breakout (tag "L1", its own budget, 1 per day)
//|     Range = high/low of the M5 candles from InpLdnRangeStart to
//|     InpLdnRangeEnd server time (the Asian session). After that, the
//|     first M5 close outside the range is traded at market. Stop = one
//|     range width, target = InpLdnTPmult range widths, and whatever is
//|     still open at InpLdnCloseHour is closed. Fixed 0.01 lot:
//|                 2024        2025        2026
//|        net      +289        +394      +1,678    PF 1.26/1.20/1.67
//|     17 of 17 setting combinations were profitable in every year.
//|     Its shorts made more than its longs, so it is not just gold's
//|     bull market. Monthly correlation with the scalper: 0.35.
//|     Scalper + L at HALF lot (InpLdnLotMult 0.5), fixed 0.01:
//|        net 1,559 -> 2,740   DD 126 -> 144   RF 12.4 -> 19.0
//|        2024 +60 -> +205   2025 +367 -> +564   2026 +1,132 -> +1,971
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  v41                                      magic 20263251
//|  = v40 with two changes, both checked on 2024, 2025 AND 2026.
//|
//|  v40 on 2024.01.01-2026.11.19 (Vantage, $5,000), per 0.01 lot:
//|                      2024        2025        2026
//|     scalper         +122        +335      +1,203   <- wins every year
//|     B1 breakout      -17        -127        +354   <- wins in 2026 only
//|
//|  1. InpAtrHardMinPct 0.12 -> 0.14
//|     scalper, ATR below 0.13% of price: 2024 +30, 2025 -90, 2026 +3
//|     scalper only, floor 0.12 -> 0.14:
//|          2024  +121 -> +94   (PF 4.9 -> 43, max DD 20 -> 2)
//|          2025  +335 -> +405  (PF 1.41 -> 2.23)
//|          2026 +1203 -> +1208 (PF 1.73 -> 2.46, max DD 204 -> 167)
//|     The 0.14 level was first seen on the 2026 v38 log; 2024 and 2025
//|     were never used to pick it and they agree.
//|
//|  2. InpUseBreakout true -> false
//|     B1 lost money in 2024 (PF 0.94) and 2025 (PF 0.74). Its edge is
//|     2026's violent gold, not a rule that keeps working. Over the
//|     three years it adds +12% net but +20% drawdown.
//|     Switch it back on to compare; it is unchanged.
//|
//|  Whole 3 years, per 0.01: v40 net 1,870 DD 239 RF 7.8 PF 1.49
//|                           v41 net 1,706 DD 167 RF 10.2 PF 2.47 (est.)
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  DUAL-LEAN  v40                           magic 20263250
//|  = v39 with the two volatility floors measured in % OF PRICE
//|    instead of in dollars.
//|
//|  v39 on 2024.01.01-2026.11.19 (Vantage, $5,000):
//|        2024 : scalper 1 trade all year, B1 25 trades,  net    -39
//|        2025 : scalper 153 trades (83 of them Oct-Dec), net +1,886
//|        2026 : scalper 547 trades,                      net +24,070
//|  The bot did not lose in 2024 - it switched itself off. Gold was
//|  $2,000-2,700, so an M5 ATR of $5.5 (and B1's $5.0) almost never
//|  happened. Both floors were set on 2026 prices ($3,900-5,400).
//|  A dollar floor quietly becomes a much higher bar when the price is
//|  lower, so the EA only "works" at the price level it was built on.
//|
//|  v40: InpAtrHardMinPct  = 0.12  (= $5.5 at the 2026 median $4,590)
//|       InpBreakAtrMinPct = 0.11  (= $5.0 at the same price)
//|  On 2026 this should trade almost exactly like v39. On 2024-2025 it
//|  will trade a lot more, and NOTHING in it was tuned on those years,
//|  so that run is the first real out-of-sample test of the strategy.
//|  Set both to 0 to get v39 back exactly.
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  DUAL-LEAN  v39                           magic 20263249
//|  = v38 + ONE measured change + two optional tools to measure next.
//|
//|  ============ WHAT THE v38 TRADE LOG SAYS (908 trades) ===========
//|  Every original scalp that never went 2 ATR against us WON:
//|        552 trades, 100% wins, +31,660
//|  Every scalp that went 2 ATR against us got a recovery leg. As
//|  GROUPS (original + leg together) those 135 trades made -18,661:
//|        87 groups reached the group target   +13,189
//|        34 groups hit the stop               -28,144
//|        14 groups hit the 4h time stop        -3,706
//|  The leg itself is NOT the loser (the legs alone made +4,952); the
//|  loss is the original trade that went wrong. That is why switching
//|  the legs off lost money three times.
//|
//|  ============ CHANGE 1 (on): ATR hard floor 5.0 -> 5.5 ===========
//|  Scalper groups by ATR at the signal, per 0.01 lot:
//|        ATR 5.0-5.5 : 146 trades  -52   PF 0.90  13 bad groups
//|        ATR >= 5.5  : 539 trades +1374  PF 1.96  35 bad groups
//|  The 5.0-5.5 band lost in BOTH halves of the year (Jan-May PF 0.92,
//|  Jun-Nov PF 0.91), so it is not one bad month. Fixed-lot proxy for
//|  the whole EA (scalper + B1): net +1,693 -> +1,738, max DD 246 ->
//|  177 (-28%), recovery factor 6.9 -> 9.8, active days 187 -> 171.
//|
//|  ============ CHANGE 2 (OFF): group stop after a recovery leg =====
//|  InpGroupStopATR > 0 moves the stop of the whole group to
//|  (leg price -/+ that many ATR) when the leg opens, if tighter than
//|  the original 5 ATR stop. Rescue success fell from 70% (Jan-May)
//|  to 53% (Jun-Nov); this is the lever for that, but it can only be
//|  judged on price paths. Test 1.5 / 2.0 / 2.5 in the tester.
//|
//|  ============ CHANGE 3 (on): per-trade CSV log ==================
//|  InpLogCsv writes Common\Files\HiWin_v39_trades*.csv (one file per
//|  tester run, stamped with the PC time): every closed
//|  position with its ATR at entry, max adverse / favorable excursion
//|  (in ATR) and the time of the worst point. With that file the group
//|  stop above can be tuned WITHOUT guessing.
//|
//|  Also fixed: the chart panel read atr[1] before data was loaded
//|  ("array out of range" stops the EA when algo trading is off at
//|  start-up).
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|  XAU HiWin  DUAL-LEAN  v38                           magic 20263248
//|  = v28 with the two levers that each worked, applied together:
//|        InpUseS3              true -> false   (v36)
//|        InpUseBase            true -> false   (v36)
//|        InpMaxPositions       5    -> 2       (v37)
//|        InpMaxTotalPositions  5    -> 0       (v37)
//|
//|  RUN v37 FIRST. This build is only meaningful once the position
//|  cap has been measured on its own.
//|
//|  ============ WHERE WE ARE, Vantage @ $5,000 ====================
//|                      v28        v36         v9
//|      net          +16,061    +10,089    +16,374
//|      profit f.       1.22       1.30       1.93
//|      max DD        29.92%     21.62%     16.76%
//|      recovery f.     1.97       2.85       4.74
//|      Sharpe          6.71       8.25      18.30
//|      equity line     0.89       0.95       0.99
//|      trades         1,599      1,025        507
//|      ACTIVE DAYS      196        186         99
//|      lots / year      229        103         74
//|
//|  v36 cleared both of its stated tests: profit factor above 1.22
//|  and recovery factor above 1.97. It also cut the drawdown by more
//|  than eight points and kept 186 of 196 trading days, so the daily
//|  income is intact. The money it lost is the RSI rule's own +2,837
//|  plus the compounding that rode on it.
//|
//|  The whole project turns out to be ONE curve: the fewer trades it
//|  takes, the better each one is and the less it hurts when wrong.
//|      1,599 trades -> PF 1.22 -> DD 30%
//|      1,025 trades -> PF 1.30 -> DD 22%
//|        507 trades -> PF 1.93 -> DD 17%
//|
//|  ============ WHY THE CAP STILL HAS SOMETHING TO GIVE ===========
//|  Inside v36 the same pattern is still there. Engine A, grouped by
//|  how many engine-A positions were already open:
//|          0 others : 471 trades  +10,251   PF 2.0
//|          1 other  : 237 trades     +863   PF 1.0
//|          2 others : 115 trades   -1,920   PF 1.0
//|          3 others :  76 trades   -1,254   PF 1.0
//|          4 others :  38 trades     -800   PF 1.0
//|      0-1 others : 708 trades  +11,114
//|      2+  others : 232 trades   -4,128
//|
//|  ============ HOW TO JUDGE IT ===================================
//|  Vantage XAUUSD+, M5, 2026.01.01-2026.11.18, $5,000, 1:100,
//|  every tick based on real ticks. Beat v36:
//|      v36 : +10,089, PF 1.30, maxDD 21.62%, RF 2.85, 1,025 trades
//|  PF and RF both higher, and the trade count must stay near 1,000.
//|
//|  ============ AND THEN THE TEST THAT MATTERS MOST ===============
//|  Everything above was found on ONE broker's data. Whatever wins
//|  here has to be run again on IFCMarkets before it is believed.
//|  v28 @ IFC $5,000 : +20,163, PF 1.30, maxDD 25.73%, RF 3.14
//|  If the winner's profit factor and drawdown improve on THAT data
//|  too, it is a real finding. If they do not, it was fitted to
//|  Vantage 2026 and v28 stands.
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//|                                              XAU_HiWin_EA_v2.mq5 |
//|  High win-rate gold scalper (M5).                                |
//|  Built from a data search on 17 months of XAUUSD M5 history      |
//|  (train on the first 60%, tested on the last 40%).               |
//|                                                                  |
//|  Entry (checked once per new M5 candle, on the closed candle):   |
//|   - M15 trend: EMA20 vs EMA50 strict trend (same as XAU Max)     |
//|   - BUY  in an up-trend   when RSI(14) < 45 (pullback)           |
//|   - SELL in a down-trend  when RSI(14) > 55 (pullback)           |
//|   - spread must be small relative to ATR (spread/ATR < 0.07)     |
//|   - server hours 8..20 only                                      |
//|  Exit: small take profit (0.5 x ATR), wide stop (5 x ATR),       |
//|        time stop after 48 candles.                               |
//|  => ~90% of trades win, but a loss is about 6 wins big.          |
//|  v2 (loss reduction, tested on the same 17 months of M5 data):   |
//|   - time-decay stop (OFF by default): after N candles the stop   |
//|     tightens to 1.5 ATR; it reduced profit too much in testing   |
//|   - skip weak trends (M5 ADX < 15)                               |
//|   - skip volatility spikes (ATR > 1.5 x its 50-candle average)   |
//|  Test on DEMO first. Needs M5 (the EA reads M5/M15 itself).      |
//+------------------------------------------------------------------+
#property copyright "XAU HiWin"
#property version   "46.6"
#property description "XAU HiWin v45: v44.2 + night drift engine. magic 20263255."

#include <Trade\Trade.mqh>

enum ENUM_HW_MODE
{
   HW_AUTO   = 0,  // Auto trade
   HW_NOTIFY = 1   // Signals only (no orders)
};

//=== Mode & safety ==================================================
/*
   XAU HiWin v9.0 = v3.0 plus the three things worth taking from "The Gold Space",
   a commercial EA tested on the same symbol, period, broker and $1000 deposit.

   What that EA did, for the record (fixed 0.01 lot, no compounding):
     net +1005, PF 2.63, max drawdown 4.69%, recovery factor 18.65,
     largest single loss -17.88, 645 trades, no losing month in 11.
   Its design is the opposite of ours: pending stop orders, a FIXED $2.50 stop,
   a trailing exit, and trades that last under a minute. Its average win (3.72)
   is bigger than its average loss (2.94); ours is the other way round.

   What is copied here, and why only these three:

   1. WIDER HOURS (they trade 0-21, we traded 8-20)
        hours 8-20  PF 2.99  net 1708   <- v3.0
        hours 7-21  PF 3.19  net 1882   <- taken
        hours 6-21  PF 2.92  net 1853
        hours 0-23  PF 1.63  net 1471   <- their full window hurts our style

   2. PENDING LIMIT ENTRY instead of a market order. We trade pullbacks, so
      waiting for a better price pays. Simulated with same-bar fills excluded:
        market entry            PF 1.72  net  962
        limit 0.3 ATR, 6 bars   PF 2.25  net 1084   <- taken
      If the limit is not filled within InpLimitWaitBars candles it is deleted.

   3. HOLIDAY FILTER - thin liquidity days, cheap insurance.

   NOT copied: their tight fixed stop and trailing exit. We tested that shape five
   times on this strategy (v2, v2.7, v4.0, v5.0, Manus settings) and it cost
   between 24% and 86% of the profit every time. A tight stop works with their
   one-minute breakout entries, not with a pullback that needs hours to resolve.

   Set InpUseLimitEntry=false and hours back to 8/20 to get exactly v3.0.
*/

input group "Mode and Safety"
input ENUM_HW_MODE InpMode      = HW_AUTO;    // Mode
input bool   InpAllowLive       = false;      // Allow auto trading on a REAL account
input long   InpMagic           = 20263255;   // Magic number (v45 - its own)
input int    InpSlippage        = 30;         // Slippage tolerance (points)
input bool   InpPush            = true;       // Push notifications to phone
input bool   InpPopup           = true;       // Popup alerts
input int    InpHeartbeatMin    = 60;         // "I am alive" message every N minutes (0=off)
input int    InpHourShift       = 0;          // v42.2: hours this broker's clock is AHEAD of Vantage (IFCMarkets = -1). All hour settings stay in Vantage time

//=== Strategy (values from the data search) =========================
input group "Strategy"
input int    InpTrendFast       = 20;         // M15 trend EMA fast
input int    InpTrendSlow       = 50;         // M15 trend EMA slow
input int    InpRsiPeriod       = 14;         // RSI period (M5)
input double InpRsiBuyBelow     = 45.0;       // Buy in up-trend when RSI below
input double InpRsiSellAbove    = 55.0;       // Sell in down-trend when RSI above
input int    InpAtrPeriod       = 14;         // ATR period (M5)
input double InpTPatr           = 0.5;        // Take profit = ATR x   (0.3 = ~94% wins, 0.8 = ~84%)
input double InpSLatr           = 7.0;        // Stop loss   = ATR x (v44: 5 -> 7, less money lost in 2024, 2025 and 2026)
input int    InpTimeStopBars    = 48;         // Close the trade after N M5 candles
input double InpMaxSpreadATR    = 0.10;       // Skip if spread / ATR is above this
input int    InpStartHour       = 7;          // First server hour to trade (v9.0: was 8)
input int    InpEndHour         = 21;         // Last server hour to trade (v9.0: was 20)
input bool   InpUseLimitEntry  = true;       // v9.0: enter with a pending limit at a better price instead of at market
input double InpLimitATR       = 0.3;        // ...this many ATR better than the signal close
input int    InpLimitWaitBars  = 3;          // ...delete the pending order if it is not filled within N candles
input string InpHolidayDates   = "2026.12.24,2026.12.25,2026.12.26,2026.12.31,2027.01.01";  // v9.0: no trading on these days
//=== v11.0: five entry setups instead of one ========================
//--- Measured on 17 months, fixed lot, max 2 open, same exits (train 60% / test 40%):
//---   S1 M15 trend + Bollinger touch   592 trades  PF 3.32   +2016   test PF 3.62
//---   S2 H1 trend + RSI<35 deep        438 trades  PF 2.95   +1373   test PF 2.31
//---   S3 M15 trend + RSI<40            520 trades  PF 2.07   +1317   test PF 3.43
//---   S4 M15 50/200 trend + RSI<35     544 trades  PF 2.28   +1512   test PF 2.17
//---   S5 M15 trend + 12-bar low + cloud 552 trades PF 3.06   +1894   test PF 2.13
//--- All five together roughly double the money of the best single one, but the
//--- drawdown grows about four times. They are not five independent edges:
//--- S1 and S5 overlap 40%, S2 and S4 overlap 76%.
input group "Entry setups (v11.0)"
input bool   InpUseS1          = true;       // S1: M15 trend + Bollinger touch + ADX  (best out-of-sample)
input bool   InpUseS2          = false;      // S2: H1 trend + deep RSI pullback
input bool   InpUseS3          = false;       // S3: M15 trend + RSI 40/60
input bool   InpUseS4          = true;       // S4: M15 50/200 trend + deep RSI (v43: ON - better in 2024, 2025 and 2026)
input bool   InpUseS5          = true;       // S5: M15 trend + 12-bar extreme + Ichimoku cloud
input bool   InpUseBase        = false;       // S0: the original v3.0 RSI 45/55 pullback
input int    InpBBPeriod       = 20;         // S1: Bollinger period (M5)
input double InpBBDev          = 2.0;        // S1: Bollinger deviations
input double InpS2Rsi          = 35.0;       // S2/S4: deep RSI level (buy below, sell above 100-this)
input double InpS3Rsi          = 45.0;       // S3: RSI level
input int    InpExtremeBars    = 12;         // S5: look-back candles for the extreme
input bool   InpUseS6          = true;       // S6 (v45.3): fade a fast run - velocity exhaustion
input int    InpS6Bars         = 4;          // S6: candles in the run (Close[1] - Close[1+this])
input double InpS6Vel          = 2.5;        // S6: run size in ATR(14) M5
input bool   InpS6NeedMid      = true;       // S6: candle 1 must close back past its middle

//=== ENGINE B - the breakout rider (v28) ===========================
//--- The scalper (engine A) lives on small moves and REFUSES a volatility
//--- spike, because a spike is where its 0.5 ATR target gets run over. On
//--- 2026-11-19 gold fell 75 dollars in two hours and engine A sat it out,
//--- correctly by its own rules and uselessly by any other measure.
//--- Engine B is the opposite bet on the same chart: it waits for exactly
//--- the expansion engine A rejects, enters in the direction of the break,
//--- risks little and rides. Its trades are tagged B1 and it has its own
//--- position budget, so the two engines never crowd each other out.
input group "Engine B: breakout rider"
input bool   InpUseBreakout     = false;      // v28: run the breakout engine (v41: OFF - lost in 2024 and 2025)
input int    InpBreakLookback   = 20;         // the high/low of this many M5 candles must be broken
input double InpBreakSpikeMin   = 1.8;        // ATR must be at least this many x its own 50-candle average
input double InpBreakAtrMin     = 5.0;        // and never below this in absolute terms (only used when InpBreakAtrMinPct = 0)
input double InpBreakAtrMinPct  = 0.11;       // v40: ...or below this % of the price (0.11% = $5.0 at $4,590). 0 = use the dollar value
input double InpBreakSLatr      = 1.5;        // stop, in ATR
input double InpBreakTPatr      = 6.0;        // hard target, in ATR (the trail usually gets there first)
input double InpBreakTrailStart = 1.5;        // start trailing once the trade is this many ATR in profit
input double InpBreakTrailATR   = 1.5;        // trail this far behind price, in ATR
input int    InpBreakMaxPos     = 2;          // its own budget, separate from the scalper's
input double InpBreakLotMult    = 1.0;        // lot weight relative to the normal sizing rule
input int    InpBreakCooldown   = 12;         // no second breakout entry for this many M5 candles

//=== ENGINE L - London breakout (v42) ================================
input group "Engine L: London breakout (v42)"
input bool   InpUseLondon       = true;       // run the London breakout engine
input int    InpLdnRangeStart   = 3;          // range from this server hour...
input int    InpLdnRangeEnd     = 9;          // ...up to (not including) this server hour
input int    InpLdnCloseHour    = 21;         // close whatever is still open at this server hour
input double InpLdnHalfHoldH    = 10.0;       // v45.75: losing at the close hour -> close half, the rest waits up to this many hours for entry (0 = off)
input double InpLdnHalfFrac     = 0.5;        // v45.75: part closed at the close hour
input double InpLdnTPmult       = 1.0;        // target = this many range widths
input double InpLdnSLmult       = 1.75;       // v44: stop = this many range widths (v43: 1.0)
input double InpLdnLotMult      = 0.5;        // lot = normal sizing rule x this

//=== ENGINE T - H1 trend follower (v43) ==============================
input group "Engine AF: Asian-range fade (v45.76)"
input bool   InpUseAFade        = true;       // v45.76: fade the 01-07 range on quiet days
input bool   InpUseMonthTurn    = true;       // v46.0: engine MT - buy the last trading day of the month
input bool   InpUseTPull        = true;       // v46.1: engine TP - H4 trend + H1 EMA20 pullback
input double InpTPRiskPct       = 0.15;       // v46.1: risk per TP trade, % of equity
input double InpTPRR            = 3.0;        // v46.1: target = this x risk
input int    InpTPSwing         = 10;         // v46.1: stop under the lowest low of this many closed H1 candles
input double InpTPHoldH         = 48.0;       // v46.1: hours before a TP trade is closed
input double InpTPMaxMinLot     = 0.5;        // v46.1: skip if 0.01 lot would risk more than this % of equity
input bool   InpUseHPull        = true;       // v46.4: engine HP - D1 trend + H4 EMA50 pullback
input double InpHPRiskPct       = 0.15;       // v46.4: risk per HP trade, % of equity
input double InpHPRR            = 3.0;        // v46.4: target = this x risk
input int    InpHPSwing         = 10;         // v46.4: stop beyond the extreme of this many closed H4 candles
input double InpHPHoldH         = 120.0;      // v46.4: hours before an HP trade is closed
input double InpHPMaxMinLot     = 0.5;        // v46.4: skip if 0.01 lot would risk more than this % of equity
input int    InpMTEntryMin      = 1350;       // v46.0: entry minute of day, Vantage time (1350 = 22:30)
input double InpMTHoldH         = 24.0;       // v46.0: hours held
input double InpMTSLpct         = 1.0;        // v46.0: stop, % below entry
input double InpMTLotMult       = 1.0;        // v46.0: lot = normal sizing rule x this
input int    InpAfStartH        = 1;          // AF: range from this hour (Vantage time)...
input int    InpAfEndH          = 7;          // AF: ...up to (not including) this hour
input int    InpAfLastH         = 16;         // AF: no new AF trade from this hour
input int    InpAfCloseH        = 16;         // AF: close any AF trade at this hour
input double InpAfMaxD1         = 0.5;        // AF: trade only if range <= this x yesterday's D1 ATR(14)
input double InpAfMinD1         = 0.1;        // AF: ...and >= this x D1 ATR
input double InpAfBuf           = 0.1;        // AF: enter this many ranges beyond the top / bottom
input double InpAfSL            = 1.0;        // AF: stop = this many ranges
input double InpAfTP            = 0.5;        // AF: target = this many ranges
input double InpAfRiskPct       = 0.25;       // AF: risk per trade, % of equity
input bool   InpUseA2Fade       = true;       // v46.5: engine A2 - fade the 12-15 range on quiet afternoons
input int    InpA2StartH        = 12;         // A2: range from this hour (Vantage time)...
input int    InpA2EndH          = 15;         // A2: ...up to (not including) this hour
input int    InpA2LastH         = 18;         // A2: no new A2 trade from this hour, and close any A2 then
input double InpA2MaxD1         = 0.3;        // A2: trade only if range <= this x yesterday's D1 ATR(14)
input double InpA2Buf           = 0.1;        // A2: enter this many ranges beyond the top / bottom
input double InpA2SL            = 1.0;        // A2: stop = this many ranges
input double InpA2TP            = 0.5;        // A2: target = this many ranges
input double InpA2RiskPct       = 0.15;       // A2: risk per trade, % of equity
input double InpA2MaxMinLot     = 0.2;        // A2: skip if 0.01 lot would risk more than this % of equity

input group "Engine T: H1 trend follower (v43)"
input bool   InpUseTrend        = false;      // v45.5: OFF - its risk moved to engine X (T1 lost 87 cents per $1 won)
input int    InpTrendN          = 55;         // break of the highest high / lowest low of this many H1 candles
input double InpTrendSLatr      = 3.0;        // first stop, in H1 ATR(14)
input double InpTrendTrailATR   = 4.0;        // trailing distance behind the best price, in H1 ATR, moved once per hour
input double InpTrendRiskPct    = 0.25;       // % of equity lost if the first stop is hit
input double InpTrendMaxMinLot  = 1.0;        // v44.2: skip the trade if even the smallest lot would lose more than this % of equity

//=== ENGINE N - night drift (v45) ====================================
input group "Engine N: night drift (v45)"
input bool   InpUseSwing        = true;       // v45.4 ENGINE X: stop-entry at the 120-H4-candle high / low
input int    InpSwN             = 120;        // X: H4 candles in the channel (120 = about 20 trading days)
input double InpSwSLpct         = 0.45;       // X: stop loss, % of price
input double InpSwTPpct         = 3.0;        // X: target, % of price
input double InpSwBEpct         = 0.30;       // X: move the stop to break-even at this profit, % of price (v45.7: 0.15 -> 0.30; 0 = off)
input double InpSwBELockPct     = 0.02;       // X: ...locking this much profit, % of price
input double InpSwBuffer        = 0.20;       // X: $ above the high / below the low
input double InpSwRiskPct       = 0.5;        // X: risk per trade, % of equity (v45.5: 0.25 -> 0.5)
input double InpSwMaxMinLot     = 2.0;        // X: skip if even the min lot would risk more than this % of equity
input bool   InpUseNight        = true;       // buy gold in the first hours of the server day
input int    InpNightEntryMin   = 65;         // enter at this minute of the day, Vantage time (65 = 01:05)
input double InpNightHoldH      = 12.0;       // v45.6: losing at the exit time -> wait up to this many hours for price to come back to entry (0 = off)
input int    InpNightExitMin    = 240;        // close at this minute of the day (240 = 04:00)
input bool   InpNightSkipMonday = true;       // no trade on Monday (week-open gap and spreads)
input double InpNightLotMult    = 1.5;        // lot = normal sizing rule x this (v45.2: 1.0, v45.7: 1.5 - night losers halved by InpNightHoldH)
input double InpNightSLpct      = 0.5;        // catastrophe stop, % of price
input double InpNightMaxMinLot  = 2.0;        // skip if even the smallest lot would lose more than this % of equity at the stop
input double InpNightMaxSpreadPct = 0.02;     // skip if the spread is wider than this % of price
input double InpNightMinPrevPct = 1.0;        // v45.1: trade only after a day that moved at least this % (up OR down). 0 = every night
input double InpNightQuietMult  = 0.0;        // v45.1: lot multiplier after a quieter day (0 = no trade)

input string InpBlockHours      = "";         // server hours with no new entries (empty = none; the 12,15,16,20 idea was noise in the larger simulation)

//=== v2: loss reduction =============================================
input group "Loss reduction (v2)"
input int    InpDecayBars       = 0;          // After this many M5 candles the stop is tightened (0 = OFF; in your Strategy Tester run, 12 cut the profit too much)
input double InpDecayATR        = 1.5;        // ...to this many ATR from the entry (closed at once if already beyond)
input int    InpAdxPeriod       = 14;         // ADX period (M5)
input double InpAdxMin          = 12.0;       // Skip entries when M5 ADX is below this (0 = off)
input int    InpRangeBars       = 12;         // v2.3: look-back candles for the range filter (0 = off)
input double InpRangeMinATR     = 2.0;       // v2.3: skip when (range of last candles / ATR) is below this = dead market
input double InpAtrMin          = 6.3;        // v2.3: fixed volatility floor, ONLY used when InpAtrMinMode = 0
//--- v10.0: the fixed 6.3 floor was fitted on Jan-Mar 2026, when the median ATR at entry was 8.6-9.3.
//--- By October 2026 the median had fallen to 6.6 and the EA took 3 trades in seven weeks.
//--- Mode 1 compares ATR with its OWN recent history instead of with a number, so the floor
//--- follows the market instead of staying where last spring left it.
input int    InpAtrMinMode      = 1;          // 0 = fixed InpAtrMin ; 1 = adaptive percentile (v10.0)
input int    InpAtrLookback     = 576;        // adaptive: candles used for the ATR history (576 M5 = 2 trading days)
input double InpAtrPctile       = 20.0;       // adaptive: ATR must be above this percentile of that history
input double InpAtrHardMin      = 5.5;        // adaptive: never trade below this ATR (dollars; only used when InpAtrHardMinPct = 0)
input double InpAtrHardMinPct   = 0.14;       // never trade below this ATR as % of price (v41: 0.12 -> 0.14, better in 2024, 2025 and 2026). 0 = use the dollar value
input double InpSpikeMult       = 1.5;        // Skip entries when ATR is above this x its 50-candle average (0 = off)

//=== Risk ===========================================================
input group "Risk"
input double InpRiskPct         = 0.0;        // Risk per trade (% of equity, to the stop)
input double InpFixedLot        = 0.0;        // Fixed lot (0 = use risk %)
input double InpLotPer1000     = 0.01;        // v2.6: lot per 1000 of equity, grows with the account (0 = off). WARNING: 0.05 wiped the test account in Feb 2026
input group "Recovery add (v2.8)"
input double InpRecoverAtATR    = 2.0;        // If a trade moves this many ATR AGAINST you, add ONE more same-direction trade (0 = off)
input double InpRecoverTPATR    = 0.0;        // Both trades then close together at (average entry + this many ATR) (v42: 0.75 -> 0, drawdown -34%)
input double InpRecoverLotMult  = 1.0;        // Lot of the recovery trade = original lot x this
input bool   InpRecRunner       = true;       // v46.2: at the group average close only the original; the leg runs on (stop = average, target = original entry)
input double InpRecRunSLatr     = 0.0;        // v46.2: runner stop this many entry-ATRs behind the average
input double InpRecRunTPatr     = 0.0;        // v46.2: runner target = original entry + this many entry-ATRs (trade direction)
input double InpMaxLot          = 5.0;        // Max lot
input double InpMaxMarginPct    = 30.0;       // Max margin per trade (% of free margin)
input double InpMaxLossAtMinLot = 5.0;        // Skip if min-lot loss exceeds this % of equity
input int    InpMaxPositions    = 2;          // Max open positions together (tester: 3rd stacked trade lost money)
input bool   InpFridayFilter    = true;       // No new trades late on Friday
input int    InpFridayStopHour  = 20;         // Friday stop hour (server time)

input group "Break-even lock (v2.7 - OFF by default)"
input double InpBeTriggerATR     = 0.0;       // Once price moves this many ATR in profit, pull the stop up (0 = OFF; 0.3 cut profit 24% in the tester)
input double InpBeLockATR        = 0.1;       // ...to entry + this many ATR. Only used when the trigger is above 0

input group "Account protection (v2.9)"
input double InpMaxOpenRiskPct   = 20.0;      // Hard cap: total loss if EVERYTHING open hits its stop, as % of equity (0 = off)
input double InpDailyLossPct     = 10.0;      // Stop trading for the rest of the day after losing this % of the day's starting balance (0 = off)
input double InpEmergencyFloatPct= 25.0;      // Panic button: close every position if floating loss exceeds this % of equity (0 = off)
input int    InpMaxTotalPositions = 0;        // v13: hard cap on OPEN POSITIONS INCLUDING recovery legs (0 = off)
input int    InpMaxRecoveryLegs  = 1;         // Max recovery adds per original trade (1 is tested; 2 raises both profit and tail risk)
input bool   InpRecoverSpikeGuard= true;      // Never add a recovery leg during a volatility spike (ATR > InpSpikeMult x average)
input bool   InpRecoverHoursOnly = true;      // Never add a recovery leg outside trading hours / after the Friday stop
input double InpGroupStopATR     = 0.0;       // v39: when a recovery leg opens, stop the whole group this many ATR beyond the leg price (0 = OFF, keep the original 5 ATR stop)

input group "Diagnostics (v39)"
input bool   InpLogCsv           = true;      // Write every closed position to Common\Files\HiWin_v45_trades_<time>.csv (ATR, MAE, MFE), one file per tester run

//=== globals ========================================================
CTrade   trade;
int      hAtrD1 = INVALID_HANDLE;                 // v45.76: engine AF
int      hAtrH1 = INVALID_HANDLE;                 // v43: engine T
datetime gTrendBar = 0;                          // v43
int      hRsi = INVALID_HANDLE, hAtr = INVALID_HANDLE, hTrF = INVALID_HANDLE, hTrS = INVALID_HANDLE, hAdx = INVALID_HANDLE;
double   rsi[], atr[], trF[], trS[], adx[];
int      hBB = INVALID_HANDLE, hT2F = INVALID_HANDLE, hT2S = INVALID_HANDLE,
         hH1F = INVALID_HANDLE, hH1S = INVALID_HANDLE, hIch = INVALID_HANDLE;   // v11.0
double   bbU[], bbL[], t2F[], t2S[], h1F[], h1S[], spA[], spB[];                // v11.0
double   atrL[];                                  // v10.0: ATR history for the adaptive floor
double   gAtrFloor = 0;                           // v10.0: the floor actually used on this candle
string   BlockReport();                           // v10.0: forward declaration
int      CountAllPositions();                     // v13: forward declaration
//--- v10.0 diagnostics: which filter is actually stopping the EA. Printed when the EA is removed
//--- and shown live on the chart panel, so a silent EA can be explained instead of guessed at.
long     gSignals = 0, gEntries = 0;
long     gBreakEntries = 0, gBreakTrails = 0;        // v28
datetime gLastBreak = 0;                             // v28
long     gBlkHours = 0, gBlkMaxPos = 0, gBlkAdx = 0, gBlkSpike = 0, gBlkAtr = 0, gBlkRange = 0, gBlkSpread = 0;
datetime lastBar = 0, lastBeat = 0;
ENUM_HW_MODE gMode = HW_AUTO;
string   gStatus = "Starting";
datetime gDay = 0;
double   gDayStart = 0;
bool     gDayLocked = false;

//+------------------------------------------------------------------+
void Alarm(string msg)
{
   Print("HiWin: ", msg);
   if(InpPopup) Alert("HiWin: ", msg);
   if(InpPush)  SendNotification("HiWin " + msg);
}
//+------------------------------------------------------------------+
int OnInit()
{
   gMode = InpMode;
   if(AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_REAL &&
      !InpAllowLive && gMode == HW_AUTO)
   {
      gMode = HW_NOTIFY;
      Print("HiWin: REAL account and InpAllowLive=false -> signals only, no orders.");
   }

   hRsi = iRSI(_Symbol, PERIOD_M5, InpRsiPeriod, PRICE_CLOSE);
   hAtr = iATR(_Symbol, PERIOD_M5, InpAtrPeriod);
   hTrF = iMA(_Symbol, PERIOD_M15, InpTrendFast, 0, MODE_EMA, PRICE_CLOSE);
   hTrS = iMA(_Symbol, PERIOD_M15, InpTrendSlow, 0, MODE_EMA, PRICE_CLOSE);
   hAdx = iADX(_Symbol, PERIOD_M5, InpAdxPeriod);
   if(InpUseTrend) hAtrH1 = iATR(_Symbol, PERIOD_H1, 14);   // v43
   if(InpUseS1) hBB  = iBands(_Symbol, PERIOD_M5, InpBBPeriod, 0, InpBBDev, PRICE_CLOSE);
   if(InpUseS4) { hT2F = iMA(_Symbol, PERIOD_M15, 50,  0, MODE_EMA, PRICE_CLOSE);
                  hT2S = iMA(_Symbol, PERIOD_M15, 200, 0, MODE_EMA, PRICE_CLOSE); }
   if(InpUseS2) { hH1F = iMA(_Symbol, PERIOD_H1, 20, 0, MODE_EMA, PRICE_CLOSE);
                  hH1S = iMA(_Symbol, PERIOD_H1, 50, 0, MODE_EMA, PRICE_CLOSE); }
   if(InpUseS5) hIch = iIchimoku(_Symbol, PERIOD_M5, 9, 26, 52);
   ArraySetAsSeries(bbU,true); ArraySetAsSeries(bbL,true);
   ArraySetAsSeries(t2F,true); ArraySetAsSeries(t2S,true);
   ArraySetAsSeries(h1F,true); ArraySetAsSeries(h1S,true);
   ArraySetAsSeries(spA,true); ArraySetAsSeries(spB,true);
   if(hRsi == INVALID_HANDLE || hAtr == INVALID_HANDLE || hTrF == INVALID_HANDLE || hTrS == INVALID_HANDLE || hAdx == INVALID_HANDLE)
   {
      Print("HiWin: failed to create indicator handles");
      return INIT_FAILED;
   }
   ArraySetAsSeries(rsi, true);
   ArraySetAsSeries(atr, true);
   ArraySetAsSeries(trF, true);
   ArraySetAsSeries(trS, true);
   ArraySetAsSeries(adx, true);
   ArraySetAsSeries(atrL, true);

   trade.SetExpertMagicNumber(InpMagic);
   trade.SetDeviationInPoints(InpSlippage);
   trade.SetTypeFillingBySymbol(_Symbol);

   if(Period() != PERIOD_M5)
      Print("HiWin: attach to an M5 chart (new-candle timing is taken from the chart).");

   CsvStart();   // v39
   Alarm(StringFormat("STARTED on %s | mode %s", _Symbol, gMode == HW_AUTO ? "AUTO" : "SIGNALS ONLY"));
   return INIT_SUCCEEDED;
}
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   Print("HiWin v45 filter report | ", BlockReport());
   if(hRsi != INVALID_HANDLE) IndicatorRelease(hRsi);
   if(hAtrD1 != INVALID_HANDLE) IndicatorRelease(hAtrD1);   // v45.76
   if(hAtr != INVALID_HANDLE) IndicatorRelease(hAtr);
   if(hTrF != INVALID_HANDLE) IndicatorRelease(hTrF);
   if(hTrS != INVALID_HANDLE) IndicatorRelease(hTrS);
   if(hAdx != INVALID_HANDLE) IndicatorRelease(hAdx);
   if(hAtrH1 != INVALID_HANDLE) IndicatorRelease(hAtrH1);
   Comment("");
   Alarm("STOPPED (reason " + IntegerToString(reason) + ")");
}
//+------------------------------------------------------------------+
bool HourBlocked(int h)
{
   string parts[];
   int n = StringSplit(InpBlockHours, ',', parts);
   for(int i = 0; i < n; i++)
   {
      StringTrimLeft(parts[i]); StringTrimRight(parts[i]);
      if(parts[i] != "" && (int)StringToInteger(parts[i]) == h) return true;
   }
   return false;
}

string GVK(string k) { return "HW29_" + _Symbol + "_" + (string)InpMagic + "_" + k; }

//--- v42.2: broker time -> Vantage server time, so every hour setting means the same
//--- moment of the trading day on any broker (set InpHourShift once, nothing else)
datetime VT(datetime t) { return (datetime)((long)t - (long)InpHourShift * 3600); }

//+------------------------------------------------------------------+
//| v39: the ATR a scalp was opened with. Until v38 it was always     |
//| recomputed as |open - SL| / InpSLatr, which is only true while    |
//| the stop has never moved. The group stop moves it, so the value   |
//| is remembered (terminal global variable) the first time it is     |
//| read, while the stop is still the original one.                   |
//+------------------------------------------------------------------+
double EntryATR(ulong tk, double op, double sl)
{
   string k = GVK("A" + (string)tk);
   if(GlobalVariableCheck(k)) return GlobalVariableGet(k);
   if(sl <= 0 || InpSLatr <= 0) return 0;
   double a = MathAbs(op - sl) / InpSLatr;
   GlobalVariableSet(k, a);
   return a;
}

//+------------------------------------------------------------------+
//| v39: per-position excursion tracker for the CSV log.              |
//+------------------------------------------------------------------+
struct TrkRec
{
   ulong    tk;
   string   tag;
   bool     buy;
   datetime topen;
   double   op;
   double   atr;
   double   mae;     // worst adverse move, price units
   double   mfe;     // best favourable move, price units
   datetime tmae;
};
TrkRec   gTrk[];
string   gCsvName = "HiWin_v45_trades.csv";
string   CsvName() { return gCsvName; }
bool     CsvOn()   { return InpLogCsv && !MQLInfoInteger(MQL_OPTIMIZATION); }

int TrkFind(ulong tk)
{
   for(int i = ArraySize(gTrk) - 1; i >= 0; i--) if(gTrk[i].tk == tk) return i;
   return -1;
}

void TrackPositions()
{
   if(!CsvOn()) return;
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   if(bid <= 0 || ask <= 0) return;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      int j = TrkFind(tk);
      if(j < 0)
      {
         j = ArraySize(gTrk);
         ArrayResize(gTrk, j + 1);
         gTrk[j].tk    = tk;
         gTrk[j].tag   = PositionGetString(POSITION_COMMENT);
         gTrk[j].buy   = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
         gTrk[j].topen = (datetime)PositionGetInteger(POSITION_TIME);
         gTrk[j].op    = PositionGetDouble(POSITION_PRICE_OPEN);
         gTrk[j].mae   = 0;
         gTrk[j].mfe   = 0;
         gTrk[j].tmae  = gTrk[j].topen;
         double sl = PositionGetDouble(POSITION_SL);
         string t0 = StringSubstr(gTrk[j].tag, 0, 1);
         if(t0 == "B")      gTrk[j].atr = (sl > 0 && InpBreakSLatr > 0) ? MathAbs(gTrk[j].op - sl) / InpBreakSLatr : 0;
         else if(t0 == "L") gTrk[j].atr = (sl > 0) ? MathAbs(gTrk[j].op - sl) : 0;   // v42: unit = one range width
         else if(t0 == "N") gTrk[j].atr = (sl > 0) ? MathAbs(gTrk[j].op - sl) : 0;   // v45: unit = the catastrophe stop
         else if(t0 == "M") gTrk[j].atr = (sl > 0) ? MathAbs(gTrk[j].op - sl) : 0;   // v46.0: same for MT
         else if(t0 == "P") gTrk[j].atr = (sl > 0) ? MathAbs(gTrk[j].op - sl) : 0;   // v46.1: same for TP
         else if(t0 == "T") gTrk[j].atr = (sl > 0 && InpTrendSLatr > 0) ? MathAbs(gTrk[j].op - sl) / InpTrendSLatr : 0;   // v43
         else if(t0 == "R") gTrk[j].atr = GlobalVariableCheck(GVK("A" + StringSubstr(gTrk[j].tag, 1)))
                                          ? GlobalVariableGet(GVK("A" + StringSubstr(gTrk[j].tag, 1))) : 0;
         else               gTrk[j].atr = EntryATR(tk, gTrk[j].op, sl);
      }
      double adv = gTrk[j].buy ? gTrk[j].op - bid : ask - gTrk[j].op;
      double fav = gTrk[j].buy ? bid - gTrk[j].op : gTrk[j].op - ask;
      if(adv > gTrk[j].mae) { gTrk[j].mae = adv; gTrk[j].tmae = TimeCurrent(); }
      if(fav > gTrk[j].mfe)   gTrk[j].mfe = fav;
   }
}

void CsvStart()
{
   if(!CsvOn()) return;
   //--- every tester run gets its own file, stamped with the PC clock, so a second
   //--- test can never overwrite the first one. Live trading keeps one growing file.
   if(MQLInfoInteger(MQL_TESTER))
   {
      string stamp = TimeToString(TimeLocal(), TIME_DATE | TIME_SECONDS);
      StringReplace(stamp, ".", ""); StringReplace(stamp, ":", ""); StringReplace(stamp, " ", "_");
      gCsvName = "HiWin_v45_trades_" + stamp + ".csv";
   }
   else   //--- v42.2: one file per account, so two terminals on one PC never share a file
      gCsvName = "HiWin_v45_trades_" + (string)AccountInfoInteger(ACCOUNT_LOGIN) + ".csv";
   bool fresh = MQLInfoInteger(MQL_TESTER) || !FileIsExist(CsvName(), FILE_COMMON);
   if(!fresh) return;
   int h = FileOpen(CsvName(), FILE_WRITE | FILE_CSV | FILE_ANSI | FILE_COMMON, ',');
   if(h == INVALID_HANDLE) { Print("HiWin: cannot create ", CsvName(), " err ", GetLastError()); return; }
   Print("HiWin: trade log -> Common\\Files\\", CsvName());
   FileWrite(h, "pos_id", "tag", "side", "open_time", "open_price", "lots", "atr_entry",
             "close_time", "close_price", "net_pl", "exit", "mae_atr", "mfe_atr", "min_to_mae", "min_held");
   FileClose(h);
}

void CsvClosed(ulong deal)
{
   ulong pid = (ulong)HistoryDealGetInteger(deal, DEAL_POSITION_ID);
   GlobalVariableDel(GVK("A" + (string)pid));
   int j = TrkFind(pid);
   if(!CsvOn() || j < 0) return;

   long   rs = HistoryDealGetInteger(deal, DEAL_REASON);
   string ex = (rs == DEAL_REASON_TP) ? "tp" : (rs == DEAL_REASON_SL) ? "sl" :
               (rs == DEAL_REASON_SO) ? "stopout" : "ea";
   double pl = HistoryDealGetDouble(deal, DEAL_PROFIT) + HistoryDealGetDouble(deal, DEAL_SWAP)
             + 2.0 * HistoryDealGetDouble(deal, DEAL_COMMISSION);   // entry commission is charged the same
   datetime tc = (datetime)HistoryDealGetInteger(deal, DEAL_TIME);
   double a = gTrk[j].atr;

   int h = FileOpen(CsvName(), FILE_READ | FILE_WRITE | FILE_CSV | FILE_ANSI | FILE_COMMON, ',');
   if(h != INVALID_HANDLE)
   {
      FileSeek(h, 0, SEEK_END);
      FileWrite(h, (string)pid, gTrk[j].tag, gTrk[j].buy ? "buy" : "sell",
                TimeToString(gTrk[j].topen, TIME_DATE | TIME_SECONDS), DoubleToString(gTrk[j].op, _Digits),
                DoubleToString(HistoryDealGetDouble(deal, DEAL_VOLUME), 2), DoubleToString(a, 3),
                TimeToString(tc, TIME_DATE | TIME_SECONDS), DoubleToString(HistoryDealGetDouble(deal, DEAL_PRICE), _Digits),
                DoubleToString(pl, 2), ex,
                DoubleToString(a > 0 ? gTrk[j].mae / a : 0, 3), DoubleToString(a > 0 ? gTrk[j].mfe / a : 0, 3),
                DoubleToString((gTrk[j].tmae - gTrk[j].topen) / 60.0, 1), DoubleToString((tc - gTrk[j].topen) / 60.0, 1));
      FileClose(h);
   }
   int last = ArraySize(gTrk) - 1;
   if(j != last) gTrk[j] = gTrk[last];
   ArrayResize(gTrk, last);
}

//--- total money at risk if every open position hits its stop, as % of equity
double OpenRiskPct()
{
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   if(eq <= 0) return 0;
   double risk = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      double op = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl = PositionGetDouble(POSITION_SL);
      double vl = PositionGetDouble(POSITION_VOLUME);
      if(sl <= 0) continue;
      double p = 0;
      ENUM_ORDER_TYPE ot = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
      if(OrderCalcProfit(ot, _Symbol, vl, op, sl, p) && p < 0) risk += -p;
   }
   return risk / eq * 100.0;
}

double FloatingPL()
{
   double pl = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      pl += PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
   }
   return pl;
}

void CloseEverything(string why)
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      trade.PositionClose(tk);
   }
   Alarm("EMERGENCY CLOSE: " + why);
}

//--- day tracking + daily loss lock (reset cleanly every new day; ignored when the limit is off)
//--- v44.1: closed P/L of this EA (magic + symbol) since the start of the given Vantage-time day
bool   gDayPLDirty = true;
double gDayPL = 0;
double OwnClosedPL(datetime vtDay)
{
   datetime from = (datetime)((long)vtDay + (long)InpHourShift * 3600);   // back to broker time
   if(!HistorySelect(from, TimeCurrent() + 60)) return 0;
   double pl = 0;
   for(int i = HistoryDealsTotal() - 1; i >= 0; i--)
   {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      if(HistoryDealGetString(d, DEAL_SYMBOL) != _Symbol) continue;
      if(HistoryDealGetInteger(d, DEAL_MAGIC) != InpMagic) continue;
      pl += HistoryDealGetDouble(d, DEAL_PROFIT) + HistoryDealGetDouble(d, DEAL_SWAP) + HistoryDealGetDouble(d, DEAL_COMMISSION);
   }
   return pl;
}

void UpdateDay()
{
   MqlDateTime dt;
   TimeToStruct(VT(TimeCurrent()), dt);
   dt.hour = 0; dt.min = 0; dt.sec = 0;
   datetime today = StructToTime(dt);
   if(today != gDay)
   {
      gDay = today;
      gDayPLDirty = true;
      gDayStart = AccountInfoDouble(ACCOUNT_BALANCE);
      gDayLocked = false;
      GlobalVariableSet(GVK("DayStart"), gDayStart);
      GlobalVariableSet(GVK("Day"), (double)today);
      GlobalVariableSet(GVK("Locked"), 0);
      return;
   }
   if(gDayStart <= 0)
   {
      if(GlobalVariableCheck(GVK("DayStart"))) gDayStart = GlobalVariableGet(GVK("DayStart"));
      if(gDayStart <= 0) gDayStart = AccountInfoDouble(ACCOUNT_BALANCE);
      gDayLocked = (InpDailyLossPct > 0) && (GlobalVariableGet(GVK("Locked")) > 0.5);
   }
   if(InpDailyLossPct <= 0) { gDayLocked = false; return; }
   //--- v44.1: today's loss of THIS EA only (its own magic), not the whole account's balance,
   //--- so another EA on the same account can never switch this one off for the day
   if(gDayPLDirty) { gDayPL = OwnClosedPL(gDay); gDayPLDirty = false; }
   double dd = -gDayPL;
   if(!gDayLocked && dd >= gDayStart * InpDailyLossPct / 100.0)
   {
      gDayLocked = true;
      GlobalVariableSet(GVK("Locked"), 1);
      Alarm("DAILY LOSS LIMIT reached (-" + DoubleToString(dd, 2) + "). No new trades today.");
   }
}

//--- true during an unusual volatility spike (same measure the entry filter uses)
bool SpikeNow()
{
   if(InpSpikeMult <= 0) return false;
   if(ArraySize(atr) < 52) return false;
   double sum = 0;
   for(int q = 2; q <= 51; q++) sum += atr[q];
   return (atr[1] > InpSpikeMult * sum / 50.0);
}

bool InTradingWindow()
{
   MqlDateTime now;
   TimeToStruct(VT(TimeCurrent()), now);
   if(InpFridayFilter && now.day_of_week == 5 && now.hour >= InpFridayStopHour) return false;
   if(now.hour < InpStartHour || now.hour > InpEndHour) return false;
   return true;
}

//--- v9.0: holiday list
bool IsHoliday()
{
   if(InpHolidayDates == "") return false;
   MqlDateTime dt; TimeToStruct(VT(TimeCurrent()), dt);
   string today = StringFormat("%04d.%02d.%02d", dt.year, dt.mon, dt.day);
   string parts[];
   int k = StringSplit(InpHolidayDates, ',', parts);
   for(int i = 0; i < k; i++)
   {
      StringTrimLeft(parts[i]); StringTrimRight(parts[i]);
      if(parts[i] == today) return true;
   }
   return false;
}

//--- v9.0: our pending limit orders
int CountPendings()
{
   int c = 0;
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong tk = OrderGetTicket(i);
      if(tk == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != _Symbol) continue;
      if(OrderGetInteger(ORDER_MAGIC) != InpMagic) continue;
      c++;
   }
   return c;
}

//--- delete pendings that waited too long, or that no longer make sense
void ManagePendings()
{
   if(!InpUseLimitEntry) return;
   ulong kill[]; int nk = 0;
   bool shut = gDayLocked || IsHoliday() || !InTradingWindow();
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong tk = OrderGetTicket(i);
      if(tk == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != _Symbol) continue;
      if(OrderGetInteger(ORDER_MAGIC) != InpMagic) continue;
      long setup = OrderGetInteger(ORDER_TIME_SETUP);
      bool old = (TimeCurrent() - setup) >= (long)MathMax(1, InpLimitWaitBars) * 300;
      if(old || shut) { ArrayResize(kill, nk + 1); kill[nk++] = tk; }
   }
   for(int i = 0; i < nk; i++) trade.OrderDelete(kill[i]);
}

int CountPositions()
{
   int n = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string cmA = PositionGetString(POSITION_COMMENT);
      if(StringSubstr(cmA, 0, 1) == "R") continue;   // recovery legs do not count
      if(StringSubstr(cmA, 0, 1) == "B") continue;   // v28: engine B has its own budget
      if(StringSubstr(cmA, 0, 1) == "L") continue;   // v42: engine L has its own budget
      if(StringSubstr(cmA, 0, 1) == "T") continue;   // v43: engine T has its own budget
      if(StringSubstr(cmA, 0, 1) == "N") continue;   // v45: engine N has its own budget
      if(StringSubstr(cmA, 0, 1) == "X") continue;   // v45.4: engine X has its own budget
      if(StringSubstr(cmA, 0, 1) == "A") continue;   // v45.76: engine AF has its own budget
      if(StringSubstr(cmA, 0, 1) == "M") continue;   // v46.0: engine MT has its own budget
      if(StringSubstr(cmA, 0, 1) == "P") continue;   // v46.1: engine TP has its own budget
      if(StringSubstr(cmA, 0, 1) == "H") continue;   // v46.4: engine HP has its own budget
      n++;
   }
   return n;
}
//+------------------------------------------------------------------+
// time stop: close trades older than N M5 candles
//--- v2.8 recovery add: a pullback trade that fails (price keeps going against it) gets ONE more entry
//    at a better price; both close at (average entry + InpRecoverTPATR x ATR) or at the same original stop.
int RecoveryCount(ulong origTicket)
{
   string tag = "R" + (string)origTicket;
   int c = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(PositionGetString(POSITION_COMMENT) == tag) c++;
   }
   return c;
}

//+------------------------------------------------------------------+
//| v46.2 recovery-leg runner: the original of leg `leg` is gone.    |
//| If it closed at its target (the group average), keep the leg with |
//| its stop at the average. Returns true if the leg stays open.      |
//+------------------------------------------------------------------+
bool RecRunner(ulong leg, ulong orig)
{
   if(!PositionSelectByTicket(leg)) return false;
   bool   buy = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
   double lop = PositionGetDouble(POSITION_PRICE_OPEN);
   double lsl = PositionGetDouble(POSITION_SL);
   double ltp = PositionGetDouble(POSITION_TP);
   double lv  = PositionGetDouble(POSITION_VOLUME);
   if(lsl > 0 && (buy ? lsl >= lop : lsl <= lop)) return true;   // already a runner (stop in profit)
   if(!HistorySelectByPosition(orig)) return false;
   double oop = 0, ov = 0; bool byTP = false;
   for(int i = HistoryDealsTotal() - 1; i >= 0; i--)
   {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      long e = HistoryDealGetInteger(d, DEAL_ENTRY);
      if(e == DEAL_ENTRY_IN) { oop = HistoryDealGetDouble(d, DEAL_PRICE); ov = HistoryDealGetDouble(d, DEAL_VOLUME); }
      else if(e == DEAL_ENTRY_OUT && HistoryDealGetInteger(d, DEAL_REASON) == DEAL_REASON_TP) byTP = true;
   }
   if(!byTP || ov <= 0 || oop <= 0) return false;
   double avg  = (oop * ov + lop * lv) / (ov + lv);
   double atrE = EntryATR(leg, lop, lsl);
   double nsl  = NormalizeDouble(buy ? avg - InpRecRunSLatr * atrE : avg + InpRecRunSLatr * atrE, _Digits);
   double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID), ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   if(buy  && bid - nsl <= stopsLvl + _Point) return false;   // price already back past the average: close as before
   if(!buy && nsl - ask <= stopsLvl + _Point) return false;
   if(!trade.PositionModify(leg, nsl, ltp)) return false;
   Alarm("RECOVERY RUNNER " + (buy ? "BUY " : "SELL ") + DoubleToString(lv, 2) + " | stop " + DoubleToString(nsl, _Digits) + " | target " + DoubleToString(ltp, _Digits));
   return true;
}
//+------------------------------------------------------------------+
void ManageRecovery()
{
   if(InpRecoverAtATR <= 0 || InpSLatr <= 0) return;

   //--- 1) close recovery legs whose original trade is gone
   ulong closeList[];
   int nc = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string cm = PositionGetString(POSITION_COMMENT);
      if(StringSubstr(cm, 0, 1) != "R") continue;
      ulong ot = (ulong)StringToInteger(StringSubstr(cm, 1));
      if(!PositionSelectByTicket(ot))
      {
         if(InpRecRunner && RecRunner(tk, ot)) continue;   // v46.2: the leg runs on
         ArrayResize(closeList, nc + 1); closeList[nc++] = tk;
      }
   }
   for(int k = 0; k < nc; k++) trade.PositionClose(closeList[k]);

   //--- 2) guards: a recovery add is the one place where a runaway move can really hurt
   if(gDayLocked)                                { gStatus = "Daily limit: no recovery adds"; return; }
   if(InpRecoverHoursOnly && !InTradingWindow()) { gStatus = "Outside window: no recovery adds"; return; }
   if(InpRecoverSpikeGuard && SpikeNow())        { gStatus = "Volatility spike: no recovery adds"; return; }

   //--- 3) open a recovery leg for original trades that moved far enough against us
   ulong origs[];
   int no = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string cmO = PositionGetString(POSITION_COMMENT);
      if(StringSubstr(cmO, 0, 1) == "R") continue;  // v11.0: originals carry S0..S5
      if(StringSubstr(cmO, 0, 1) == "B") continue;  // v28: a breakout trade is never rescued
      if(StringSubstr(cmO, 0, 1) == "L") continue;  // v42: nor a London trade
      if(StringSubstr(cmO, 0, 1) == "T") continue;  // v43: nor a trend trade
      if(StringSubstr(cmO, 0, 1) == "N") continue;  // v45: nor a night trade
      if(StringSubstr(cmO, 0, 1) == "X") continue;  // v45.4: nor an engine X trade
      if(StringSubstr(cmO, 0, 1) == "A") continue;  // v45.76: nor an AF trade
      if(StringSubstr(cmO, 0, 1) == "M") continue;  // v46.0: nor an MT trade
      if(StringSubstr(cmO, 0, 1) == "P") continue;  // v46.1: nor a TP trade
      if(StringSubstr(cmO, 0, 1) == "H") continue;  // v46.4: nor an HP trade
      ArrayResize(origs, no + 1); origs[no++] = tk;
   }
   for(int k = 0; k < no; k++)
   {
      ulong tk = origs[k];
      if(!PositionSelectByTicket(tk)) continue;
      if(RecoveryCount(tk) >= MathMax(1, InpMaxRecoveryLegs)) continue;
      if(!PositionSelectByTicket(tk)) continue;

      long   type = PositionGetInteger(POSITION_TYPE);
      double op   = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl   = PositionGetDouble(POSITION_SL);
      double vol  = PositionGetDouble(POSITION_VOLUME);
      if(sl <= 0) continue;
      bool   isBuy = (type == POSITION_TYPE_BUY);
      if(isBuy ? (sl >= op) : (sl <= op)) continue;   // stop already locked in profit: no recovery needed
      double atrE = EntryATR(tk, op, sl);   // v39: remembered, the stop may have moved
      if(atrE <= 0) continue;
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      bool   buy = isBuy;
      double adverse = buy ? (op - bid) : (ask - op);
      if(adverse < InpRecoverAtATR * atrE) continue;

      double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
      double minL = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
      double maxL = MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot);
      double lot  = MathFloor(vol * InpRecoverLotMult / step) * step;
      lot = MathMax(minL, MathMin(lot, maxL));

      double px = buy ? ask : bid;
      double m = 0;
      if(OrderCalcMargin(buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, _Symbol, lot, px, m) &&
         m > AccountInfoDouble(ACCOUNT_MARGIN_FREE) * InpMaxMarginPct / 100.0) continue;

      //--- weighted average over the WHOLE group (original + every recovery leg it already has)
      string tag = "R" + (string)tk;
      double gVol = vol, gCost = op * vol;
      for(int q = PositionsTotal() - 1; q >= 0; q--)
      {
         ulong qt = PositionGetTicket(q);
         if(qt == 0) continue;
         if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
         if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
         if(PositionGetString(POSITION_COMMENT) != tag) continue;
         double qv = PositionGetDouble(POSITION_VOLUME);
         gVol  += qv;
         gCost += PositionGetDouble(POSITION_PRICE_OPEN) * qv;
      }
      double avg = (gCost + px * lot) / (gVol + lot);
      double tp  = NormalizeDouble(buy ? avg + InpRecoverTPATR * atrE : avg - InpRecoverTPATR * atrE, _Digits);
      double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
      if(buy  && tp - bid <= stopsLvl) continue;
      if(!buy && ask - tp <= stopsLvl) continue;

      //--- v39: optional group stop - the whole group dies InpGroupStopATR beyond the leg,
      //--- instead of at the original 5 ATR stop. Only ever tightens.
      double gsl = sl;
      if(InpGroupStopATR > 0)
      {
         double c = NormalizeDouble(buy ? px - InpGroupStopATR * atrE : px + InpGroupStopATR * atrE, _Digits);
         bool tighter = buy ? (c > sl) : (c < sl);
         bool legal   = buy ? (bid - c > stopsLvl + _Point) : (c - ask > stopsLvl + _Point);
         if(tighter && legal) gsl = c;
      }

      //--- portfolio risk cap: what would be at stake if EVERYTHING stopped out
      if(InpMaxOpenRiskPct > 0)
      {
         double addRisk = 0;
         if(OrderCalcProfit(buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, _Symbol, lot, px, gsl, addRisk) && addRisk < 0)
         {
            double eq = AccountInfoDouble(ACCOUNT_EQUITY);
            if(eq > 0 && OpenRiskPct() + (-addRisk / eq * 100.0) > InpMaxOpenRiskPct)
            { gStatus = "Risk cap: recovery add skipped"; continue; }
         }
      }

      //--- v13: the cap that the v9.0 report asked for. In that run the EA
      //--- reached 3 and 4 open positions through recovery legs, and the
      //--- trades opened with 2 already running were the ONLY losing group
      //--- (31 trades, PF 0.70, net -108) while every other group made money.
      if(InpMaxTotalPositions > 0 && CountAllPositions() >= InpMaxTotalPositions)
      { gStatus = "Position cap reached: no recovery add"; continue; }

      double ltp = tp;   // v46.2: a runner leg aims at the original's entry; the original still closes at the average
      if(InpRecRunner) ltp = NormalizeDouble(buy ? op + InpRecRunTPatr * atrE : op - InpRecRunTPatr * atrE, _Digits);
      bool ok = buy ? trade.Buy(lot, _Symbol, 0.0, gsl, ltp, tag) : trade.Sell(lot, _Symbol, 0.0, gsl, ltp, tag);
      if(ok)
      {
         //--- every position of this group now closes at the same target
         if(PositionSelectByTicket(tk)) trade.PositionModify(tk, gsl, tp);
         for(int q = PositionsTotal() - 1; q >= 0; q--)
         {
            ulong qt = PositionGetTicket(q);
            if(qt == 0) continue;
            if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
            if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
            if(PositionGetString(POSITION_COMMENT) != tag) continue;
            double qtp = InpRecRunner ? PositionGetDouble(POSITION_TP) : tp;   // v46.2: runner legs keep their own target
            if(MathAbs(PositionGetDouble(POSITION_TP) - qtp) > _Point ||
               MathAbs(PositionGetDouble(POSITION_SL) - gsl) > _Point) trade.PositionModify(qt, gsl, qtp);
         }
         Alarm("RECOVERY ADD " + (buy ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
               " | group target " + DoubleToString(tp, _Digits) + " | group stop " + DoubleToString(gsl, _Digits));
      }
   }
}

void ManageTimeStop()
{
   if(InpTimeStopBars <= 0 && InpDecayBars <= 0 && InpBeTriggerATR <= 0) return;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "B") continue;   // v28: engine B trails, it has no clock
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "L") continue;   // v42: engine L closes at InpLdnCloseHour
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "T") continue;   // v43: engine T trails, it has no clock
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "N") continue;   // v45: engine N closes at InpNightExitMin
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "X") continue;   // v45.4: engine X has stop/target/BE only
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "A") continue;   // v45.76: engine AF closes at InpAfCloseH
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "M") continue;   // v46.0: engine MT closes after InpMTHoldH
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "P") continue;   // v46.1: engine TP closes after InpMTHoldH
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "H") continue;   // v46.4: engine HP closes after InpHPHoldH
      datetime ot = (datetime)PositionGetInteger(POSITION_TIME);

      //--- v2.7 break-even lock (OFF unless InpBeTriggerATR > 0).
      //    A locked trade can never reach -InpRecoverAtATR, so it never gets a recovery leg.
      if(InpBeTriggerATR > 0 && InpSLatr > 0)
      {
         double bop = PositionGetDouble(POSITION_PRICE_OPEN);
         double bsl = PositionGetDouble(POSITION_SL);
         double btp = PositionGetDouble(POSITION_TP);
         bool   bbuy = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
         if(bsl > 0 && ((bbuy && bsl < bop) || (!bbuy && bsl > bop)))
         {
            double atrB  = EntryATR(tk, bop, bsl);   // v39
            double stopsB = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
            if(bbuy)
            {
               double bid2 = SymbolInfoDouble(_Symbol, SYMBOL_BID);
               double nsl  = NormalizeDouble(bop + InpBeLockATR * atrB, _Digits);
               if(bid2 - bop >= InpBeTriggerATR * atrB && bid2 - nsl > stopsB + _Point)
                  trade.PositionModify(tk, nsl, btp);
            }
            else
            {
               double ask2 = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
               double nsl  = NormalizeDouble(bop - InpBeLockATR * atrB, _Digits);
               if(bop - ask2 >= InpBeTriggerATR * atrB && nsl - ask2 > stopsB + _Point)
                  trade.PositionModify(tk, nsl, btp);
            }
         }
      }

      //--- time-decay stop: after N candles tighten the wide stop (close at once if already beyond it)
      if(InpDecayBars > 0 && (TimeCurrent() - ot) >= (long)InpDecayBars * 300)
      {
         double op = PositionGetDouble(POSITION_PRICE_OPEN);
         double sl0 = PositionGetDouble(POSITION_SL);
         double tp0 = PositionGetDouble(POSITION_TP);
         if(sl0 > 0 && InpSLatr > 0)
         {
            double dist   = MathAbs(op - sl0);
            double target = InpDecayATR * EntryATR(tk, op, sl0);   // v39
            if(dist > target * 1.01)
            {
               double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
               if(PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY)
               {
                  double newSL = NormalizeDouble(op - target, _Digits);
                  if(SymbolInfoDouble(_Symbol, SYMBOL_BID) - newSL <= stopsLvl + _Point) { trade.PositionClose(tk); continue; }
                  trade.PositionModify(tk, newSL, tp0);
               }
               else
               {
                  double newSL = NormalizeDouble(op + target, _Digits);
                  if(newSL - SymbolInfoDouble(_Symbol, SYMBOL_ASK) <= stopsLvl + _Point) { trade.PositionClose(tk); continue; }
                  trade.PositionModify(tk, newSL, tp0);
               }
            }
         }
      }

      if(InpTimeStopBars > 0 && TimeCurrent() - ot >= (long)InpTimeStopBars * 300)
         trade.PositionClose(tk);
   }
}
//+------------------------------------------------------------------+
bool LoadData()
{
   if(CopyBuffer(hRsi, 0, 0, 3, rsi) < 3) return false;
   if(CopyBuffer(hAtr, 0, 0, 52, atr) < 52) return false;
   if(CopyBuffer(hAdx, 0, 0, 3, adx) < 3) return false;
   if(CopyBuffer(hTrF, 0, 0, 6, trF) < 6) return false;
   if(CopyBuffer(hTrS, 0, 0, 6, trS) < 6) return false;
   if(InpUseS1 && hBB  != INVALID_HANDLE)
   { if(CopyBuffer(hBB, 1,0,3,bbU)<3 || CopyBuffer(hBB, 2,0,3,bbL)<3) return false; }
   if(InpUseS4 && hT2F != INVALID_HANDLE)
   { if(CopyBuffer(hT2F,0,0,6,t2F)<6 || CopyBuffer(hT2S,0,0,6,t2S)<6) return false; }
   if(InpUseS2 && hH1F != INVALID_HANDLE)
   { if(CopyBuffer(hH1F,0,0,6,h1F)<6 || CopyBuffer(hH1S,0,0,6,h1S)<6) return false; }
   if(InpUseS5 && hIch != INVALID_HANDLE)
   { if(CopyBuffer(hIch,2,0,3,spA)<3 || CopyBuffer(hIch,3,0,3,spB)<3) return false; }
   return (atr[1] > 0);
}
//+------------------------------------------------------------------+
// same strict trend as XAU Max (M15, last closed candle)
int TrendDir()
{
   double c = iClose(_Symbol, PERIOD_M15, 1);
   if(trF[1] > trS[1] && trS[1] > trS[4] && c > trS[1]) return 1;
   if(trF[1] < trS[1] && trS[1] < trS[4] && c < trS[1]) return -1;
   return 0;
}
//+------------------------------------------------------------------+
double LossPerLot(int dir, double entry, double slDist)
{
   double sl = (dir == 1) ? entry - slDist : entry + slDist;
   double p = 0;
   ENUM_ORDER_TYPE ot = (dir == 1) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(!OrderCalcProfit(ot, _Symbol, 1.0, entry, sl, p) || p >= 0) return 0;
   return -p;
}
//+------------------------------------------------------------------+
double CalcLot(int dir, double entry, double slDist)
{
   double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double step   = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(step <= 0) step = 0.01;
   int dg = (int)MathMax(0.0, MathRound(-MathLog10(step)));

   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   double lpl = LossPerLot(dir, entry, slDist);
   if(lpl <= 0) return 0;

   double lot;
   if(InpFixedLot > 0)         lot = InpFixedLot;
   else if(InpLotPer1000 > 0)  lot = equity / 1000.0 * InpLotPer1000;
   else                        lot = (equity * InpRiskPct / 100.0) / lpl;
   lot = MathFloor(lot / step) * step;
   if(lot < minLot)
   {
      if(lpl * minLot > equity * InpMaxLossAtMinLot / 100.0) return 0;   // too risky for this account
      lot = minLot;
   }
   lot = MathMin(lot, MathMin(maxLot, InpMaxLot));

   double free = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
   double m = 0;
   ENUM_ORDER_TYPE ot = (dir == 1) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(OrderCalcMargin(ot, _Symbol, lot, entry, m) && m > 0)
   {
      double cap = free * InpMaxMarginPct / 100.0;
      if(m > cap)
      {
         lot = MathFloor(lot * (cap / m) / step) * step;
         if(lot < minLot) return 0;
      }
   }
   return NormalizeDouble(lot, dg);
}
//+------------------------------------------------------------------+
//| v13: every position this EA holds, recovery legs included.        |
//| CountPositions() deliberately ignores legs, because the entry      |
//| logic treats a group as one trade. The risk does not: four legs    |
//| in the same direction die to one move. This is the number that     |
//| the hard cap is applied to.                                        |
//+------------------------------------------------------------------+
int CountAllPositions()
{
   int c = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "B") continue;   // v28
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "L") continue;   // v42
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "T") continue;   // v43
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "N") continue;   // v45
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "X") continue;   // v45.4
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "A") continue;   // v45.76
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "M") continue;   // v46.0
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "P") continue;   // v46.1
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "H") continue;   // v46.4
      c++;
   }
   return c;
}
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//| v42 ENGINE L - London breakout                                    |
//+------------------------------------------------------------------+
datetime gLdnDay = 0;   // server day on which engine L already fired

int CountLondon()
{
   int c = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "L") c++;
   }
   return c;
}

//--- high / low of today's M5 candles whose server hour is in [start, end)
bool LondonRange(double &hi, double &lo)
{
   datetime b1 = VT(iTime(_Symbol, PERIOD_M5, 1));
   datetime day0 = (datetime)((long)b1 - (long)b1 % 86400);
   hi = -DBL_MAX; lo = DBL_MAX;
   for(int sh = 1; sh < 400; sh++)
   {
      datetime t0 = iTime(_Symbol, PERIOD_M5, sh);
      if(t0 == 0) break;
      datetime t = VT(t0);
      if(t < day0) break;
      int h = (int)(((long)t % 86400) / 3600);
      if(h < InpLdnRangeStart || h >= InpLdnRangeEnd) continue;
      hi = MathMax(hi, iHigh(_Symbol, PERIOD_M5, sh));
      lo = MathMin(lo, iLow(_Symbol, PERIOD_M5, sh));
   }
   return (hi > lo && lo < DBL_MAX);
}

//--- once per new M5 candle: the first close outside today's range is traded at market
void CheckLondon()
{
   if(!InpUseLondon || gMode != HW_AUTO) return;
   datetime b1 = VT(iTime(_Symbol, PERIOD_M5, 1));
   datetime day0 = (datetime)((long)b1 - (long)b1 % 86400);
   if(gLdnDay == day0) return;                                  // one trade a day
   int h = (int)(((long)b1 % 86400) / 3600);
   if(h < InpLdnRangeEnd || h >= InpLdnCloseHour - 2) return;
   double hi, lo;
   if(!LondonRange(hi, lo)) return;
   double c1 = iClose(_Symbol, PERIOD_M5, 1);
   int dir = (c1 > hi) ? 1 : (c1 < lo) ? -1 : 0;
   if(dir == 0) return;
   gLdnDay = day0;
   if(CountLondon() > 0) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double entry = (dir == 1) ? ask : bid;
   double rng   = MathMax(hi - lo, 0.5);
   double sl = NormalizeDouble(entry - dir * InpLdnSLmult * rng, _Digits);
   double tp = NormalizeDouble(entry + dir * InpLdnTPmult * rng, _Digits);
   double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
   if(rng <= stopsLvl + _Point) return;

   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double lot = CalcLot(dir, entry, InpLdnSLmult * rng) * MathMax(0.0, InpLdnLotMult);
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(lot, SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN));
   lot = MathMin(lot, SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX));

   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "L1")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "L1");
   if(ok) Alarm("L1 London breakout " + ((dir == 1) ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | range " + DoubleToString(lo, _Digits) + " - " + DoubleToString(hi, _Digits));
   else   gStatus = "L1 order rejected: " + (string)trade.ResultRetcode();
}

//--- every tick: close engine L positions at the end of its day
void ManageLondon()
{
   if(!InpUseLondon) return;
   MqlDateTime now; TimeToStruct(VT(TimeCurrent()), now);
   long today = (long)VT(TimeCurrent()) / 86400;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "L") continue;
      //--- v42.1: also close on the first tick of a later day - on holidays the market
      //--- shuts before InpLdnCloseHour and the trade used to stay open overnight
      long vopen  = (long)VT((datetime)PositionGetInteger(POSITION_TIME));
      bool oldDay = vopen / 86400 < today;
      if(now.hour >= InpLdnCloseHour || oldDay)
      {
         if(InpLdnHalfHoldH > 0)
         {   // v45.75: a losing London trade closes part now, the rest waits for its entry price
            long   due  = vopen - vopen % 86400 + (long)InpLdnCloseHour * 3600;
            bool   buy  = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;
            double op   = PositionGetDouble(POSITION_PRICE_OPEN);
            double pnl  = buy ? SymbolInfoDouble(_Symbol, SYMBOL_BID) - op : op - SymbolInfoDouble(_Symbol, SYMBOL_ASK);
            if(pnl < 0 && (long)VT(TimeCurrent()) < due + (long)(InpLdnHalfHoldH * 3600))
            {
               double tp0 = PositionGetDouble(POSITION_TP);
               if(MathAbs(tp0 - op) > _Point)               // not done yet (target at entry = already split)
               {
                  double vol  = PositionGetDouble(POSITION_VOLUME);
                  double sl0  = PositionGetDouble(POSITION_SL);
                  double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
                  double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
                  double part = MathFloor(vol * InpLdnHalfFrac / step + 1e-9) * step;
                  if(part >= vmin && vol - part >= vmin - 1e-9) trade.PositionClosePartial(tk, part);
                  if(PositionSelectByTicket(tk)) trade.PositionModify(tk, sl0, NormalizeDouble(op, _Digits));
               }
               continue;
            }
         }
         trade.PositionClose(tk);
      }
   }
}
//+------------------------------------------------------------------+
//| v43 ENGINE T - H1 Donchian trend follower                         |
//+------------------------------------------------------------------+

//--- the price a trend trade has reached at its best since it opened (M5 highs / lows)
double TrendBest(bool buy, datetime opened)
{
   int sh = iBarShift(_Symbol, PERIOD_M5, opened, false);
   if(sh < 0) return 0;
   int idx = buy ? iHighest(_Symbol, PERIOD_M5, MODE_HIGH, sh + 1, 0)
                 : iLowest (_Symbol, PERIOD_M5, MODE_LOW,  sh + 1, 0);
   if(idx < 0) return 0;
   return buy ? iHigh(_Symbol, PERIOD_M5, idx) : iLow(_Symbol, PERIOD_M5, idx);
}

//--- once per new H1 candle: trail the open trend trade, then look for a new break
void CheckTrend()
{
   if(!InpUseTrend || gMode != HW_AUTO || hAtrH1 == INVALID_HANDLE) return;
   datetime h0 = iTime(_Symbol, PERIOD_H1, 0);
   if(h0 == 0 || h0 == gTrendBar) return;
   double a[];
   ArraySetAsSeries(a, true);
   if(CopyBuffer(hAtrH1, 0, 0, 2, a) < 2 || a[1] <= 0) return;
   gTrendBar = h0;
   double atrH = a[1];
   double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;

   bool open = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "T") continue;
      open = true;
      bool   buy = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
      double sl  = PositionGetDouble(POSITION_SL);
      double best = TrendBest(buy, (datetime)PositionGetInteger(POSITION_TIME));
      if(best <= 0) continue;
      double ns = NormalizeDouble(buy ? best - InpTrendTrailATR * atrH : best + InpTrendTrailATR * atrH, _Digits);
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID), ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      bool better = buy ? (ns > sl + _Point) : (sl <= 0 || ns < sl - _Point);
      bool legal  = buy ? (bid - ns > stopsLvl + _Point) : (ns - ask > stopsLvl + _Point);
      if(better && legal) trade.PositionModify(tk, ns, 0.0);
   }
   if(open || gDayLocked) return;

   int n = MathMax(5, InpTrendN);
   int hi = iHighest(_Symbol, PERIOD_H1, MODE_HIGH, n, 2);
   int lo = iLowest (_Symbol, PERIOD_H1, MODE_LOW,  n, 2);
   if(hi < 0 || lo < 0) return;
   double c1 = iClose(_Symbol, PERIOD_H1, 1);
   int dir = (c1 > iHigh(_Symbol, PERIOD_H1, hi)) ? 1 : (c1 < iLow(_Symbol, PERIOD_H1, lo)) ? -1 : 0;
   if(dir == 0) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double entry = (dir == 1) ? ask : bid;
   double slDist = InpTrendSLatr * atrH;
   if(slDist <= stopsLvl + _Point) return;
   double lpl = LossPerLot(dir, entry, slDist);
   if(lpl <= 0) return;
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double eqT = AccountInfoDouble(ACCOUNT_EQUITY);
   double lot = eqT * InpTrendRiskPct / 100.0 / lpl;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   //--- v44.2: on a small account the minimum lot can mean many times the intended risk
   if(lot < vmin && InpTrendMaxMinLot > 0 && lpl * vmin > eqT * InpTrendMaxMinLot / 100.0)
   { gStatus = "T1 skipped: min lot would risk too much"; return; }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(lot, SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN));
   lot = MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot));
   double sl = NormalizeDouble(entry - dir * slDist, _Digits);
   bool ok = (dir == 1) ? trade.Buy(lot, _Symbol, 0.0, sl, 0.0, "T1") : trade.Sell(lot, _Symbol, 0.0, sl, 0.0, "T1");
   if(ok) Alarm("T1 trend " + ((dir == 1) ? "BUY " : "SELL ") + DoubleToString(lot, 2) + " | stop " + DoubleToString(sl, _Digits));
   else   gStatus = "T1 order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v45 ENGINE N - night drift                                        |
//+------------------------------------------------------------------+
//+------------------------------------------------------------------+
//| v45.4 ENGINE X: levels re-armed at every new H4 candle; the first  |
//| tick through a level opens a market trade; break-even at +BE%.     |
//+------------------------------------------------------------------+
datetime gSwBar = 0;
double   gSwHi = 0, gSwLo = 0;
bool     gSwArmUp = false, gSwArmDn = false;

void ManageSwing()
{
   if(!InpUseSwing || gMode != HW_AUTO || InpSwN < 2) return;
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;

   //--- break-even for open X1 trades (every tick)
   if(InpSwBEpct > 0)
      for(int i = PositionsTotal() - 1; i >= 0; i--)
      {
         ulong tk = PositionGetTicket(i);
         if(tk == 0) continue;
         if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
         if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
         if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "X") continue;
         bool   buy = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
         double op  = PositionGetDouble(POSITION_PRICE_OPEN);
         double sl  = PositionGetDouble(POSITION_SL);
         double tp  = PositionGetDouble(POSITION_TP);
         double fav = buy ? bid - op : op - ask;
         if(fav < op * InpSwBEpct / 100.0) continue;
         double ns = NormalizeDouble(buy ? op + op * InpSwBELockPct / 100.0 : op - op * InpSwBELockPct / 100.0, _Digits);
         if(buy  && ns > sl + _Point && bid - ns > stopsLvl) trade.PositionModify(tk, ns, tp);
         if(!buy && (sl == 0 || ns < sl - _Point) && ns - ask > stopsLvl) trade.PositionModify(tk, ns, tp);
      }

   //--- new H4 candle: new levels, both sides armed again
   datetime b4 = iTime(_Symbol, PERIOD_H4, 0);
   if(b4 == 0) return;
   if(b4 != gSwBar)
   {
      int hi = iHighest(_Symbol, PERIOD_H4, MODE_HIGH, InpSwN, 1);
      int lo = iLowest (_Symbol, PERIOD_H4, MODE_LOW,  InpSwN, 1);
      if(hi < 0 || lo < 0) return;              // history not loaded yet - try again next tick
      gSwBar = b4;
      gSwHi = iHigh(_Symbol, PERIOD_H4, hi) + InpSwBuffer;
      gSwLo = iLow (_Symbol, PERIOD_H4, lo) - InpSwBuffer;
      gSwArmUp = true; gSwArmDn = true;
   }
   int dir = 0;
   if(gSwArmUp && ask >= gSwHi)      { dir =  1; gSwArmUp = false; }
   else if(gSwArmDn && bid <= gSwLo) { dir = -1; gSwArmDn = false; }
   if(dir == 0 || gDayLocked) return;

   double entry = (dir == 1) ? ask : bid;
   double slDist = entry * InpSwSLpct / 100.0;
   if(slDist <= stopsLvl + _Point) return;
   double lpl = LossPerLot(dir, entry, slDist);
   if(lpl <= 0) return;
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot = eq * InpSwRiskPct / 100.0 / lpl;
   if(lot < vmin && InpSwMaxMinLot > 0 && lpl * vmin > eq * InpSwMaxMinLot / 100.0)
   { gStatus = "X1 skipped: min lot would risk too much"; return; }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(lot, vmin);
   lot = MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot));
   double sl = NormalizeDouble(entry - dir * slDist, _Digits);
   double tp = NormalizeDouble(entry + dir * entry * InpSwTPpct / 100.0, _Digits);
   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "X1")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "X1");
   if(ok) Alarm("X1 channel breakout " + ((dir == 1) ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | level " + DoubleToString(dir == 1 ? gSwHi : gSwLo, _Digits));
   else   gStatus = "X1 order rejected: " + (string)trade.ResultRetcode();
}
long gNightDay = -1;

void ManageNight()
{
   if(!InpUseNight || gMode != HW_AUTO) return;
   datetime v = VT(TimeCurrent());
   long day = (long)v / 86400;
   int  mod = (int)(((long)v % 86400) / 60);

   //--- exit: at the exit minute, or on any later day (holiday closes)
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "N") continue;
      long vopen = (long)VT((datetime)PositionGetInteger(POSITION_TIME));
      long oday = vopen / 86400;
      if(mod >= InpNightExitMin || oday != day)
      {
         if(InpNightHoldH > 0)
         {   // v45.6: a losing night trade waits for price to come back to its entry
            long   due = vopen - vopen % 86400 + (long)InpNightExitMin * 60;
            double nb  = SymbolInfoDouble(_Symbol, SYMBOL_BID);
            if(nb < PositionGetDouble(POSITION_PRICE_OPEN) && (long)v < due + (long)(InpNightHoldH * 3600)) continue;
         }
         trade.PositionClose(tk);
      }
   }

   //--- entry: once a day inside a 10-minute window
   if(gNightDay == day || mod < InpNightEntryMin || mod >= InpNightEntryMin + 10) return;
   gNightDay = day;
   MqlDateTime w; TimeToStruct(v, w);
   if(InpNightSkipMonday && w.day_of_week == 1) return;
   if(gDayLocked || IsHoliday()) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0 || bid <= 0) return;
   if(InpNightMaxSpreadPct > 0 && (ask - bid) > ask * InpNightMaxSpreadPct / 100.0)
   { gStatus = "N1 skipped: spread too wide"; return; }
   double slDist = ask * InpNightSLpct / 100.0;
   double lpl = LossPerLot(1, ask, slDist);
   if(lpl <= 0) return;
   double eq   = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   //--- v45.1 the night filter: the drift is strong after a big day (either way), weak after a quiet one.
   //--- Yesterday's move |close/open - 1|, 2024 / 2025 / 2026 profit factor of the night trade:
   //---    moved more than 1%: 3.06 down, 2.15 up / 3.65, 2.20 / 3.29, 2.74
   //---    moved less than 1%: 0.92 - 1.35, and 0.38 in 2026
   double mult = MathMax(0.0, InpNightLotMult);
   if(InpNightMinPrevPct > 0)
   {
      double o1 = iOpen(_Symbol, PERIOD_D1, 1), c1 = iClose(_Symbol, PERIOD_D1, 1);
      double prev = (o1 > 0) ? MathAbs(c1 / o1 - 1.0) * 100.0 : 0.0;
      if(prev < InpNightMinPrevPct)
      {
         if(InpNightQuietMult <= 0) { gStatus = "N1 skipped: quiet day before (" + DoubleToString(prev, 2) + "%)"; return; }
         mult *= InpNightQuietMult;
      }
   }
   double lot  = CalcLot(1, ask, slDist) * mult;
   lot = MathFloor(lot / step + 1e-9) * step;
   if(lot < vmin)
   {
      if(InpNightMaxMinLot > 0 && lpl * vmin > eq * InpNightMaxMinLot / 100.0)
      { gStatus = "N1 skipped: min lot would risk too much"; return; }
      lot = vmin;
   }
   lot = MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot));
   double sl = NormalizeDouble(ask - slDist, _Digits);
   if(trade.Buy(lot, _Symbol, 0.0, sl, 0.0, "N1"))
      Alarm("N1 night BUY " + DoubleToString(lot, 2) + " | stop " + DoubleToString(sl, _Digits));
   else gStatus = "N1 order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v46.1 ENGINE TP: H4 trend + H1 EMA20 pullback                      |
//+------------------------------------------------------------------+
int      hTpE50 = INVALID_HANDLE, hTpE200 = INVALID_HANDLE, hTpE20 = INVALID_HANDLE, hTpAtr = INVALID_HANDLE;
datetime gTpBar = 0;

void ManageTPull()
{
   if(!InpUseTPull || gMode != HW_AUTO) return;
   if(hTpE50 == INVALID_HANDLE)
   {
      hTpE50  = iMA(_Symbol, PERIOD_H4, 50,  0, MODE_EMA, PRICE_CLOSE);
      hTpE200 = iMA(_Symbol, PERIOD_H4, 200, 0, MODE_EMA, PRICE_CLOSE);
      hTpE20  = iMA(_Symbol, PERIOD_H1, 20,  0, MODE_EMA, PRICE_CLOSE);
      hTpAtr  = iATR(_Symbol, PERIOD_H1, 14);
      if(hTpE50 == INVALID_HANDLE || hTpE200 == INVALID_HANDLE || hTpE20 == INVALID_HANDLE || hTpAtr == INVALID_HANDLE) return;
   }
   //--- time exit
   bool open = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "P") continue;
      if(TimeCurrent() - (datetime)PositionGetInteger(POSITION_TIME) >= (long)(InpTPHoldH * 3600)) trade.PositionClose(tk);
      else open = true;
   }
   //--- once per new H1 candle
   datetime h0 = iTime(_Symbol, PERIOD_H1, 0);
   if(h0 == 0 || h0 == gTpBar) return;
   double e50[], e200[], e20[], at[];
   ArraySetAsSeries(e50, true); ArraySetAsSeries(e200, true); ArraySetAsSeries(e20, true); ArraySetAsSeries(at, true);
   if(CopyBuffer(hTpE50, 0, 1, 1, e50) < 1 || CopyBuffer(hTpE200, 0, 1, 1, e200) < 1 ||
      CopyBuffer(hTpE20, 0, 1, 1, e20) < 1 || CopyBuffer(hTpAtr, 0, 1, 1, at) < 1) return;
   gTpBar = h0;
   if(open || gDayLocked || at[0] <= 0) return;
   double c4 = iClose(_Symbol, PERIOD_H4, 1);
   double c = iClose(_Symbol, PERIOD_H1, 1), o = iOpen(_Symbol, PERIOD_H1, 1);
   double h = iHigh(_Symbol, PERIOD_H1, 1),  l = iLow(_Symbol, PERIOD_H1, 1);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   int sw = MathMax(2, InpTPSwing);
   int dir = 0; double r = 0;
   if(c4 > e50[0] && e50[0] > e200[0] && l <= e20[0] && e20[0] < c && c > o)
   { dir = 1;  r = ask - iLow(_Symbol, PERIOD_H1, iLowest(_Symbol, PERIOD_H1, MODE_LOW, sw, 1)); }
   else if(c4 < e50[0] && e50[0] < e200[0] && h >= e20[0] && e20[0] > c && c < o)
   { dir = -1; r = iHigh(_Symbol, PERIOD_H1, iHighest(_Symbol, PERIOD_H1, MODE_HIGH, sw, 1)) - bid; }
   if(dir == 0 || r <= 0.5 * at[0] || r >= 4.0 * at[0]) return;
   double entry = (dir == 1) ? ask : bid;
   double lpl = LossPerLot(dir, entry, r);
   if(lpl <= 0) return;
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot = eq * InpTPRiskPct / 100.0 / lpl;
   if(lot < vmin && InpTPMaxMinLot > 0 && lpl * vmin > eq * InpTPMaxMinLot / 100.0)
   { gStatus = "P1 skipped: min lot would risk too much"; return; }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(vmin, MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot)));
   double sl = NormalizeDouble(entry - dir * r, _Digits);
   double tp = NormalizeDouble(entry + dir * InpTPRR * r, _Digits);
   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "P1")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "P1");
   if(ok) Alarm("P1 trend pullback " + (dir == 1 ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | stop " + DoubleToString(sl, _Digits) + " | target " + DoubleToString(tp, _Digits));
   else gStatus = "P1 order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v46.4 ENGINE HP: D1 trend + H4 EMA50 pullback                      |
//+------------------------------------------------------------------+
int      hHpD50 = INVALID_HANDLE, hHpD200 = INVALID_HANDLE, hHpE50 = INVALID_HANDLE;
datetime gHpBar = 0;

void ManageHPull()
{
   if(!InpUseHPull || gMode != HW_AUTO) return;
   if(hHpD50 == INVALID_HANDLE)
   {
      hHpD50  = iMA(_Symbol, PERIOD_D1, 50,  0, MODE_EMA, PRICE_CLOSE);
      hHpD200 = iMA(_Symbol, PERIOD_D1, 200, 0, MODE_EMA, PRICE_CLOSE);
      hHpE50  = iMA(_Symbol, PERIOD_H4, 50,  0, MODE_EMA, PRICE_CLOSE);
      if(hHpD50 == INVALID_HANDLE || hHpD200 == INVALID_HANDLE || hHpE50 == INVALID_HANDLE) return;
   }
   //--- time exit
   bool open = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "H") continue;
      if(TimeCurrent() - (datetime)PositionGetInteger(POSITION_TIME) >= (long)(InpHPHoldH * 3600)) trade.PositionClose(tk);
      else open = true;
   }
   //--- once per new H4 candle
   datetime h0 = iTime(_Symbol, PERIOD_H4, 0);
   if(h0 == 0 || h0 == gHpBar) return;
   double d50[], d200[], e50[];
   ArraySetAsSeries(d50, true); ArraySetAsSeries(d200, true); ArraySetAsSeries(e50, true);
   if(CopyBuffer(hHpD50, 0, 1, 1, d50) < 1 || CopyBuffer(hHpD200, 0, 1, 1, d200) < 1 ||
      CopyBuffer(hHpE50, 0, 1, 1, e50) < 1) return;
   gHpBar = h0;
   if(open || gDayLocked) return;
   double dc = iClose(_Symbol, PERIOD_D1, 1);
   double c = iClose(_Symbol, PERIOD_H4, 1);
   double h = iHigh(_Symbol, PERIOD_H4, 1), l = iLow(_Symbol, PERIOD_H4, 1);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   int sw = MathMax(2, InpHPSwing);
   int dir = 0; double sl = 0;
   if(dc > d50[0] && d50[0] > d200[0] && l <= e50[0] && e50[0] < c)
   { dir = 1;  sl = iLow(_Symbol, PERIOD_H4, iLowest(_Symbol, PERIOD_H4, MODE_LOW, sw, 1)); }
   else if(dc < d50[0] && d50[0] < d200[0] && h >= e50[0] && e50[0] > c)
   { dir = -1; sl = iHigh(_Symbol, PERIOD_H4, iHighest(_Symbol, PERIOD_H4, MODE_HIGH, sw, 1)); }
   if(dir == 0) return;
   double entry = (dir == 1) ? ask : bid;
   double r = (entry - sl) * dir;
   if(r <= 0) return;
   double lpl = LossPerLot(dir, entry, r);
   if(lpl <= 0) return;
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot = eq * InpHPRiskPct / 100.0 / lpl;
   if(lot < vmin && InpHPMaxMinLot > 0 && lpl * vmin > eq * InpHPMaxMinLot / 100.0)
   { gStatus = "HP skipped: min lot would risk too much"; return; }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(vmin, MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot)));
   double slN = NormalizeDouble(sl, _Digits);
   double tp  = NormalizeDouble(entry + dir * InpHPRR * r, _Digits);
   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, slN, tp, "HP")
                        : trade.Sell(lot, _Symbol, 0.0, slN, tp, "HP");
   if(ok) Alarm("HP H4 pullback " + (dir == 1 ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | stop " + DoubleToString(slN, _Digits) + " | target " + DoubleToString(tp, _Digits));
   else gStatus = "HP order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v46.0 ENGINE MT: buy the last trading day of the month            |
//+------------------------------------------------------------------+
long gMtDay = -1;

void ManageMonthTurn()
{
   if(!InpUseMonthTurn || gMode != HW_AUTO) return;
   datetime v = VT(TimeCurrent());
   long day = (long)v / 86400;
   int  mod = (int)(((long)v % 86400) / 60);

   //--- exit: after InpMTHoldH hours (the stop is on the server)
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "M") continue;
      long vopen = (long)VT((datetime)PositionGetInteger(POSITION_TIME));
      if((long)v - vopen >= (long)(InpMTHoldH * 3600)) trade.PositionClose(tk);
   }

   //--- entry: once, inside a 10-minute window, on the last weekday of the month
   if(gMtDay == day || mod < InpMTEntryMin || mod >= InpMTEntryMin + 10) return;
   gMtDay = day;
   MqlDateTime d0; TimeToStruct(v, d0);
   datetime nx = (datetime)(day * 86400 + 86400);
   MqlDateTime d1; TimeToStruct(nx, d1);
   while(d1.day_of_week == 0 || d1.day_of_week == 6) { nx += 86400; TimeToStruct(nx, d1); }
   if(d1.mon == d0.mon) return;                       // not the last trading day of the month
   if(gDayLocked) return;
   for(int i = PositionsTotal() - 1; i >= 0; i--)     // one MT trade at a time
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "M") return;
   }
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0 || bid <= 0) return;
   double slDist = ask * InpMTSLpct / 100.0;
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot  = CalcLot(1, ask, slDist) * MathMax(0.0, InpMTLotMult);
   lot = MathFloor(lot / step + 1e-9) * step;
   if(lot < vmin) lot = vmin;
   lot = MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot));
   double sl = NormalizeDouble(ask - slDist, _Digits);
   if(trade.Buy(lot, _Symbol, 0.0, sl, 0.0, "MT"))
      Alarm("MT month-turn BUY " + DoubleToString(lot, 2) + " | stop " + DoubleToString(sl, _Digits));
   else gStatus = "MT order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v45.76 ENGINE AF: fade the Asian range on quiet days              |
//+------------------------------------------------------------------+
long     gAfDay = -1;
double   gAfHi = 0, gAfLo = 0;
bool     gAfDone[2] = {false, false};   // [0] = buy taken today, [1] = sell taken today

void ManageAFade()
{
   if(!InpUseAFade || gMode != HW_AUTO) return;
   datetime v = VT(TimeCurrent());
   long day = (long)v / 86400;
   int  h   = (int)(((long)v % 86400) / 3600);

   //--- exit: at the close hour, or on any later day
   bool open = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 2) != "AF") continue;
      long oday = (long)VT((datetime)PositionGetInteger(POSITION_TIME)) / 86400;
      if(h >= InpAfCloseH || oday != day) { trade.PositionClose(tk); continue; }
      open = true;
   }

   if(h < InpAfEndH || h >= InpAfLastH) return;
   MqlDateTime w; TimeToStruct(v, w);
   if(w.day_of_week == 0 || w.day_of_week == 6) return;
   if(gDayLocked || IsHoliday()) return;

   //--- the range, read once a day from M1 candles (server time = Vantage time + InpHourShift)
   if(gAfDay != day)
   {
      gAfDay = day; gAfDone[0] = false; gAfDone[1] = false; gAfHi = 0; gAfLo = 0;
      datetime t0 = (datetime)(day * 86400 + (long)InpAfStartH * 3600 + (long)InpHourShift * 3600);
      datetime t1 = (datetime)(day * 86400 + (long)InpAfEndH * 3600 + (long)InpHourShift * 3600 - 60);
      double hh[], ll[];
      int nh = CopyHigh(_Symbol, PERIOD_M1, t0, t1, hh);
      int nl = CopyLow (_Symbol, PERIOD_M1, t0, t1, ll);
      if(nh > 0 && nl > 0) { gAfHi = hh[ArrayMaximum(hh)]; gAfLo = ll[ArrayMinimum(ll)]; }
   }
   if(!(gAfHi > gAfLo) || open) return;

   double rng = gAfHi - gAfLo;
   if(hAtrD1 == INVALID_HANDLE) hAtrD1 = iATR(_Symbol, PERIOD_D1, 14);
   double da[];
   if(CopyBuffer(hAtrD1, 0, 1, 1, da) != 1 || da[0] <= 0) return;
   double r = rng / da[0];
   if(r > InpAfMaxD1 || r < InpAfMinD1) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0 || bid <= 0) return;
   double buf = InpAfBuf * rng;
   int dir = (bid >= gAfHi + buf) ? -1 : (bid <= gAfLo - buf) ? 1 : 0;
   if(dir == 0 || gAfDone[dir == 1 ? 0 : 1]) return;
   gAfDone[dir == 1 ? 0 : 1] = true;

   double entry  = (dir == 1) ? ask : bid;
   double slDist = rng * InpAfSL;
   double lpl = LossPerLot(dir, entry, slDist);
   if(lpl <= 0) return;
   double eq   = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot  = eq * InpAfRiskPct / 100.0 / lpl;
   if(lot < vmin)
   {
      if(lpl * vmin > eq * 2.0 * InpAfRiskPct / 100.0) { gStatus = "AF skipped: min lot would risk too much"; return; }
      lot = vmin;
   }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(vmin, MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot)));
   double sl = NormalizeDouble(entry - dir * slDist, _Digits);
   double tp = NormalizeDouble(entry + dir * MathMax(rng * InpAfTP, 0.1), _Digits);
   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "AF")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "AF");
   if(ok) Alarm("AF Asian fade " + (dir == 1 ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | range " + DoubleToString(rng, 2) + " | stop " + DoubleToString(sl, _Digits) + " | target " + DoubleToString(tp, _Digits));
   else gStatus = "AF order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| v46.5 ENGINE A2: fade the 12-15 range on quiet afternoons          |
//+------------------------------------------------------------------+
long     gA2Day = -1;
double   gA2Hi = 0, gA2Lo = 0;
bool     gA2Done[2] = {false, false};

void ManageA2Fade()
{
   if(!InpUseA2Fade || gMode != HW_AUTO) return;
   datetime v = VT(TimeCurrent());
   long day = (long)v / 86400;
   int  h   = (int)(((long)v % 86400) / 3600);

   bool open = false;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 2) != "A2") continue;
      long oday = (long)VT((datetime)PositionGetInteger(POSITION_TIME)) / 86400;
      if(h >= InpA2LastH || oday != day) { trade.PositionClose(tk); continue; }
      open = true;
   }

   if(h < InpA2EndH || h >= InpA2LastH) return;
   MqlDateTime w; TimeToStruct(v, w);
   if(w.day_of_week == 0 || w.day_of_week == 6) return;
   if(gDayLocked || IsHoliday()) return;

   if(gA2Day != day)
   {
      gA2Day = day; gA2Done[0] = false; gA2Done[1] = false; gA2Hi = 0; gA2Lo = 0;
      datetime t0 = (datetime)(day * 86400 + (long)InpA2StartH * 3600 + (long)InpHourShift * 3600);
      datetime t1 = (datetime)(day * 86400 + (long)InpA2EndH * 3600 + (long)InpHourShift * 3600 - 60);
      double hh[], ll[];
      int nh = CopyHigh(_Symbol, PERIOD_M1, t0, t1, hh);
      int nl = CopyLow (_Symbol, PERIOD_M1, t0, t1, ll);
      if(nh > 0 && nl > 0) { gA2Hi = hh[ArrayMaximum(hh)]; gA2Lo = ll[ArrayMinimum(ll)]; }
   }
   if(!(gA2Hi > gA2Lo) || open) return;

   double rng = gA2Hi - gA2Lo;
   if(hAtrD1 == INVALID_HANDLE) hAtrD1 = iATR(_Symbol, PERIOD_D1, 14);
   double da[];
   if(CopyBuffer(hAtrD1, 0, 1, 1, da) != 1 || da[0] <= 0) return;
   if(rng / da[0] > InpA2MaxD1) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK), bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0 || bid <= 0) return;
   double buf = InpA2Buf * rng;
   int dir = (bid >= gA2Hi + buf) ? -1 : (bid <= gA2Lo - buf) ? 1 : 0;
   if(dir == 0 || gA2Done[dir == 1 ? 0 : 1]) return;
   gA2Done[dir == 1 ? 0 : 1] = true;

   double entry  = (dir == 1) ? ask : bid;
   double slDist = rng * InpA2SL;
   double lpl = LossPerLot(dir, entry, slDist);
   if(lpl <= 0) return;
   double eq   = AccountInfoDouble(ACCOUNT_EQUITY);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double lot  = eq * InpA2RiskPct / 100.0 / lpl;
   if(lot < vmin && lpl * vmin > eq * InpA2MaxMinLot / 100.0)
   { gStatus = "A2 skipped: min lot would risk too much"; return; }
   lot = MathFloor(lot / step + 1e-9) * step;
   lot = MathMax(vmin, MathMin(lot, MathMin(SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX), InpMaxLot)));
   double sl = NormalizeDouble(entry - dir * slDist, _Digits);
   double tp = NormalizeDouble(entry + dir * MathMax(rng * InpA2TP, 0.1), _Digits);
   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "A2")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "A2");
   if(ok) Alarm("A2 afternoon fade " + (dir == 1 ? "BUY " : "SELL ") + DoubleToString(lot, 2) +
                " | range " + DoubleToString(rng, 2) + " | stop " + DoubleToString(sl, _Digits) + " | target " + DoubleToString(tp, _Digits));
   else gStatus = "A2 order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
int CountBreakout()
{
   int c = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) == "B") c++;
   }
   return c;
}
//+------------------------------------------------------------------+
//| ENGINE B - the breakout rider                                     |
//| Three conditions, all on the last CLOSED M5 candle:               |
//|   1. the market has just woken up - ATR is at least               |
//|      InpBreakSpikeMin times its own 50-candle average             |
//|   2. ATR is above InpBreakAtrMin in absolute terms, so a "spike"   |
//|      in a dead market does not count                              |
//|   3. that candle closed beyond the high (or low) of the previous  |
//|      InpBreakLookback candles                                     |
//| Direction comes from the break itself, not from the M15 trend:    |
//| a break IS the new trend, and waiting for the M15 averages to     |
//| agree means arriving after the move.                              |
//+------------------------------------------------------------------+
int SigBreakout()
{
   if(!InpUseBreakout || InpBreakLookback < 3) return 0;
   if(ArraySize(atr) < 52) return 0;
   double sum = 0;
   for(int q = 2; q <= 51; q++) sum += atr[q];
   double avg = sum / 50.0;
   if(avg <= 0) return 0;
   if(atr[1] < InpBreakSpikeMin * avg) return 0;
   double bMin = (InpBreakAtrMinPct > 0) ? iClose(_Symbol, PERIOD_M5, 1) * InpBreakAtrMinPct / 100.0 : InpBreakAtrMin;   // v40
   if(atr[1] < bMin)                    return 0;
   int hi = iHighest(_Symbol, PERIOD_M5, MODE_HIGH, InpBreakLookback, 2);
   int lo = iLowest (_Symbol, PERIOD_M5, MODE_LOW,  InpBreakLookback, 2);
   if(hi < 0 || lo < 0) return 0;
   double c1 = iClose(_Symbol, PERIOD_M5, 1);
   if(c1 > iHigh(_Symbol, PERIOD_M5, hi)) return  1;
   if(c1 < iLow (_Symbol, PERIOD_M5, lo)) return -1;
   return 0;
}
//+------------------------------------------------------------------+
//| A breakout is chased at market - a limit order would simply never |
//| be filled on the move it is trying to catch.                      |
//+------------------------------------------------------------------+
void OpenBreakout(int dir)
{
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double a   = atr[1];
   if(a <= 0 || ask <= 0 || bid <= 0) return;

   double entry  = (dir == 1) ? ask : bid;
   double slDist = InpBreakSLatr * a;
   double tpDist = InpBreakTPatr * a;
   double sl = NormalizeDouble((dir == 1) ? entry - slDist : entry + slDist, _Digits);
   double tp = NormalizeDouble((dir == 1) ? entry + tpDist : entry - tpDist, _Digits);

   long   stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist  = stopsLvl * _Point;
   if(MathAbs(entry - sl) <= minDist + _Point)
   { gStatus = "B1: stop too close to price"; return; }

   double lot = CalcLot(dir, entry, slDist) * MathMax(0.0, InpBreakLotMult);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP); if(step <= 0) step = 0.01;
   double vmin = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double vmax = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   lot = MathFloor(lot / step) * step;
   if(lot < vmin) lot = vmin;
   if(lot > vmax) lot = vmax;
   if(lot <= 0) return;

   bool ok = (dir == 1) ? trade.Buy (lot, _Symbol, 0.0, sl, tp, "B1")
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, "B1");
   if(ok)
   {
      gBreakEntries++;
      gLastBreak = iTime(_Symbol, PERIOD_M5, 0);
      gStatus = "B1 breakout " + ((dir == 1) ? "BUY" : "SELL") + " at market";
      Alarm("HiWin B1 breakout " + ((dir == 1) ? "BUY" : "SELL"));
   }
   else gStatus = "B1 order rejected: " + (string)trade.ResultRetcode();
}
//+------------------------------------------------------------------+
//| Engine B has no take-profit discipline and no clock - it has a    |
//| trailing stop. That is the whole point: the scalper caps its win  |
//| at 0.5 ATR, this one lets the move decide where it ends.          |
//+------------------------------------------------------------------+
void ManageBreakout()
{
   if(!InpUseBreakout || InpBreakTrailATR <= 0) return;
   if(ArraySize(atr) < 2) return;
   double a = atr[1];
   if(a <= 0) return;
   long   stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist  = stopsLvl * _Point;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      if(StringSubstr(PositionGetString(POSITION_COMMENT), 0, 1) != "B") continue;

      bool   isBuy = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY);
      double op    = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl    = PositionGetDouble(POSITION_SL);
      double tp    = PositionGetDouble(POSITION_TP);
      double cur   = isBuy ? SymbolInfoDouble(_Symbol, SYMBOL_BID)
                           : SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      if(cur <= 0) continue;
      double prof = isBuy ? (cur - op) : (op - cur);
      if(prof < InpBreakTrailStart * a) continue;

      double want = NormalizeDouble(isBuy ? cur - InpBreakTrailATR * a
                                          : cur + InpBreakTrailATR * a, _Digits);
      if(isBuy  && (cur - want) <= minDist + _Point) continue;
      if(!isBuy && (want - cur) <= minDist + _Point) continue;
      if(isBuy  && sl > 0 && want <= sl + _Point) continue;
      if(!isBuy && sl > 0 && want >= sl - _Point) continue;
      if(trade.PositionModify(tk, want, tp)) gBreakTrails++;
   }
}
//+------------------------------------------------------------------+
void OpenTrade(int dir, string tag)
{
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double spread = ask - bid;
   double stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL) * _Point;
   double a = atr[1];

   if(spread > a * InpMaxSpreadATR)
   {
      gStatus = StringFormat("Skipped: spread %.2f too high vs ATR %.2f (cap %.2f)", spread, a, a * InpMaxSpreadATR);
      gBlkSpread++;
      return;
   }

   double slDist = MathMax(a * InpSLatr, stopsLvl + spread + _Point);
   double tpDist = MathMax(a * InpTPatr, stopsLvl + spread + _Point);
   double entry = (dir == 1) ? ask : bid;
   double sl = NormalizeDouble((dir == 1) ? entry - slDist : entry + slDist, _Digits);
   double tp = NormalizeDouble((dir == 1) ? entry + tpDist : entry - tpDist, _Digits);
   string side = (dir == 1) ? "BUY" : "SELL";
   string info = StringFormat("%s %s | Entry %s | SL %s | TP %s | ATR %s | RSI %s", _Symbol, side,
                              DoubleToString(entry, _Digits), DoubleToString(sl, _Digits),
                              DoubleToString(tp, _Digits), DoubleToString(a, 2),
                              DoubleToString(rsi[1], 0));

   if(gMode == HW_NOTIFY)
   {
      Alarm("SIGNAL " + info);
      gStatus = side + " signal sent";
      return;
   }

   //--- v9.0: pending limit at a better price
   if(InpUseLimitEntry && InpLimitATR > 0)
   {
      double px = NormalizeDouble((dir == 1) ? bid - InpLimitATR * a : ask + InpLimitATR * a, _Digits);
      double gap = (dir == 1) ? (bid - px) : (px - ask);
      if(gap <= stopsLvl + _Point) { gStatus = "Limit too close to price"; return; }
      double psl = NormalizeDouble((dir == 1) ? px - slDist : px + slDist, _Digits);
      double ptp = NormalizeDouble((dir == 1) ? px + tpDist : px - tpDist, _Digits);
      double plot = CalcLot(dir, px, slDist);
      if(plot <= 0) { gStatus = "Skipped: lot / risk / margin"; return; }

      if(InpMaxOpenRiskPct > 0)
      {
         double addRisk = 0;
         if(OrderCalcProfit((dir == 1) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, _Symbol, plot, px, psl, addRisk) && addRisk < 0)
         {
            double eq = AccountInfoDouble(ACCOUNT_EQUITY);
            if(eq > 0 && OpenRiskPct() + (-addRisk / eq * 100.0) > InpMaxOpenRiskPct)
            { gStatus = "Skipped: portfolio risk cap"; return; }
         }
      }

      bool okp = (dir == 1) ? trade.BuyLimit (plot, px, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, tag)
                            : trade.SellLimit(plot, px, _Symbol, psl, ptp, ORDER_TIME_GTC, 0, tag);
      if(okp)
      {
         gStatus = side + " limit placed at " + DoubleToString(px, _Digits);
         Alarm("LIMIT " + side + " " + DoubleToString(plot, 2) + " @ " + DoubleToString(px, _Digits) +
               " | SL " + DoubleToString(psl, _Digits) + " | TP " + DoubleToString(ptp, _Digits));
      }
      else
      {
         gStatus = "Limit rejected: " + IntegerToString((int)trade.ResultRetcode());
         Print("HiWin: pending failed ", trade.ResultRetcode(), " ", trade.ResultRetcodeDescription());
      }
      return;
   }

   double lot = CalcLot(dir, entry, slDist);
   if(lot <= 0) { gStatus = "Skipped: lot / risk / margin"; return; }

   if(InpMaxOpenRiskPct > 0)
   {
      double addRisk = 0;
      if(OrderCalcProfit((dir == 1) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, _Symbol, lot, entry, sl, addRisk) && addRisk < 0)
      {
         double eq = AccountInfoDouble(ACCOUNT_EQUITY);
         if(eq > 0 && OpenRiskPct() + (-addRisk / eq * 100.0) > InpMaxOpenRiskPct)
         { gStatus = "Skipped: portfolio risk cap"; return; }
      }
   }

   bool ok = (dir == 1) ? trade.Buy(lot, _Symbol, 0.0, sl, tp, tag)
                        : trade.Sell(lot, _Symbol, 0.0, sl, tp, tag);
   uint rc = trade.ResultRetcode();
   if(!ok && (rc == TRADE_RETCODE_REQUOTE || rc == TRADE_RETCODE_PRICE_CHANGED))
   {
      ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      entry = (dir == 1) ? ask : bid;
      sl = NormalizeDouble((dir == 1) ? entry - slDist : entry + slDist, _Digits);
      tp = NormalizeDouble((dir == 1) ? entry + tpDist : entry - tpDist, _Digits);
      ok = (dir == 1) ? trade.Buy(lot, _Symbol, 0.0, sl, tp, tag)
                      : trade.Sell(lot, _Symbol, 0.0, sl, tp, tag);
      rc = trade.ResultRetcode();
   }

   if(ok && (rc == TRADE_RETCODE_DONE || rc == TRADE_RETCODE_PLACED))
   {
      gStatus = side + " executed";
      Alarm("EXECUTED " + info + " | Lot " + DoubleToString(lot, 2));
   }
   else
   {
      gStatus = "Order rejected: " + IntegerToString((int)rc);
      Print("HiWin: order failed, retcode ", rc, " ", trade.ResultRetcodeDescription());
   }
}
//+------------------------------------------------------------------+
//| v11.0: the five entry setups. Each returns 1 (buy), -1 (sell), 0. |
//| The shared filters (volatility floor, dead-market range, spread,   |
//| hours, position cap) still apply to all of them afterwards.        |
//+------------------------------------------------------------------+
int TrendDir();   // v11.0: forward declaration, the setups below call it
int TrendOf(const double &f[], const double &sl[], ENUM_TIMEFRAMES tf)
{
   if(ArraySize(f) < 5 || ArraySize(sl) < 5) return 0;
   double c = iClose(_Symbol, tf, 1);
   if(f[1] > sl[1] && sl[1] > sl[4] && c > sl[1]) return  1;
   if(f[1] < sl[1] && sl[1] < sl[4] && c < sl[1]) return -1;
   return 0;
}
bool NoSpike()
{
   if(InpSpikeMult <= 0 || ArraySize(atr) < 52) return true;
   double sum = 0;
   for(int q = 2; q <= 51; q++) sum += atr[q];
   return (atr[1] <= InpSpikeMult * sum / 50.0);
}
//--- S0: the original v3.0 entry - M15 trend + RSI 45/55 pullback
int SigS0()
{
   if(!InpUseBase) return 0;
   int tr = TrendDir();
   if(tr == 0) return 0;
   if(tr ==  1 && rsi[1] < InpRsiBuyBelow)  return  1;
   if(tr == -1 && rsi[1] > InpRsiSellAbove) return -1;
   return 0;
}
//--- S1: M15 trend + the candle touches the Bollinger band + ADX + no spike
int SigS1()
{
   if(!InpUseS1 || hBB == INVALID_HANDLE) return 0;
   int tr = TrendDir();
   if(tr == 0 || !NoSpike()) return 0;
   if(InpAdxMin > 0 && adx[1] < InpAdxMin) return 0;
   double lo1 = iLow(_Symbol, PERIOD_M5, 1), hi1 = iHigh(_Symbol, PERIOD_M5, 1);
   if(tr ==  1 && lo1 <= bbL[1]) return  1;
   if(tr == -1 && hi1 >= bbU[1]) return -1;
   return 0;
}
//--- S2: H1 trend + a deep RSI pullback + no spike
int SigS2()
{
   if(!InpUseS2 || hH1F == INVALID_HANDLE) return 0;
   int tr = TrendOf(h1F, h1S, PERIOD_H1);
   if(tr == 0 || !NoSpike()) return 0;
   if(tr ==  1 && rsi[1] < InpS2Rsi)         return  1;
   if(tr == -1 && rsi[1] > 100.0 - InpS2Rsi) return -1;
   return 0;
}
//--- S3: M15 trend + RSI 40/60 + no spike
int SigS3()
{
   if(!InpUseS3) return 0;
   int tr = TrendDir();
   if(tr == 0 || !NoSpike()) return 0;
   if(tr ==  1 && rsi[1] < InpS3Rsi)         return  1;
   if(tr == -1 && rsi[1] > 100.0 - InpS3Rsi) return -1;
   return 0;
}
//--- S4: the slower M15 trend (50/200) + a deep RSI pullback + ADX
int SigS4()
{
   if(!InpUseS4 || hT2F == INVALID_HANDLE) return 0;
   int tr = TrendOf(t2F, t2S, PERIOD_M15);
   if(tr == 0) return 0;
   if(InpAdxMin > 0 && adx[1] < InpAdxMin) return 0;
   if(tr ==  1 && rsi[1] < InpS2Rsi)         return  1;
   if(tr == -1 && rsi[1] > 100.0 - InpS2Rsi) return -1;
   return 0;
}
//--- S5: M15 trend + close at a 12-bar extreme + price outside the Ichimoku cloud
int SigS5()
{
   if(!InpUseS5 || hIch == INVALID_HANDLE || InpExtremeBars < 2) return 0;
   int tr = TrendDir();
   if(tr == 0) return 0;
   double c1  = iClose(_Symbol, PERIOD_M5, 1);
   double top = MathMax(spA[1], spB[1]), bot = MathMin(spA[1], spB[1]);
   int li = iLowest (_Symbol, PERIOD_M5, MODE_LOW,  InpExtremeBars, 2);
   int hi = iHighest(_Symbol, PERIOD_M5, MODE_HIGH, InpExtremeBars, 2);
   if(li < 0 || hi < 0) return 0;
   if(tr ==  1 && c1 <= iLow (_Symbol, PERIOD_M5, li) && c1 > top) return  1;
   if(tr == -1 && c1 >= iHigh(_Symbol, PERIOD_M5, hi) && c1 < bot) return -1;
   return 0;
}
//--- S6 (v45.3): velocity exhaustion. A run of InpS6Bars candles of at least
//--- InpS6Vel ATR whose last candle closed back past its middle -> fade it.
int SigS6()
{
   if(!InpUseS6 || InpS6Bars < 1 || atr[1] <= 0) return 0;
   double c1  = iClose(_Symbol, PERIOD_M5, 1);
   double cN  = iClose(_Symbol, PERIOD_M5, 1 + InpS6Bars);
   double mid = (iHigh(_Symbol, PERIOD_M5, 1) + iLow(_Symbol, PERIOD_M5, 1)) / 2.0;
   if(c1 <= 0 || cN <= 0) return 0;
   double vel = (c1 - cN) / atr[1];
   if(vel >=  InpS6Vel && (c1 < mid || !InpS6NeedMid)) return -1;
   if(vel <= -InpS6Vel && (c1 > mid || !InpS6NeedMid)) return  1;
   return 0;
}
//+------------------------------------------------------------------+
//| v10.0: volatility floor that follows the market.                  |
//| Returns the ATR value the current candle has to beat.             |
//| Mode 0 = the old fixed number. Mode 1 = the InpAtrPctile-th       |
//| percentile of the last InpAtrLookback candles' ATR, which rises   |
//| in a busy market and falls in a quiet one.                        |
//+------------------------------------------------------------------+
double AtrFloorNow()
{
   if(InpAtrMinMode == 0) return InpAtrMin;
   int n = InpAtrLookback;
   if(n < 50) return InpAtrMin;
   if(CopyBuffer(hAtr, 0, 1, n, atrL) < n) return InpAtrMin;   // not enough history yet -> old behaviour
   double cur = atr[1];
   int below = 0;
   for(int i = 0; i < n; i++) if(atrL[i] < cur) below++;
   double rank = 100.0 * below / n;
   if(rank < InpAtrPctile) return cur + 1.0;      // below its own percentile -> fail the test
   //--- passes the percentile test; the hard floor still applies (v40: in % of price by default)
   if(InpAtrHardMinPct > 0) return iClose(_Symbol, PERIOD_M5, 1) * InpAtrHardMinPct / 100.0;
   return MathMax(InpAtrHardMin, 0.0);
}
//+------------------------------------------------------------------+
string BlockReport()
{
   return StringFormat("signals %d -> entries %d | blocked: hours %d, maxpos %d, ADX %d, spike %d, ATR %d, range %d, spread %d | B1 entries %d",
                       (int)gSignals, (int)gEntries, (int)gBlkHours, (int)gBlkMaxPos, (int)gBlkAdx,
                       (int)gBlkSpike, (int)gBlkAtr, (int)gBlkRange, (int)gBlkSpread, (int)gBreakEntries);
}
//+------------------------------------------------------------------+
void ShowPanel()
{
   string s = "XAU HiWin v45 |  A: TP " + DoubleToString(InpTPatr, 1) +
              " ATR / SL " + DoubleToString(InpSLatr, 1) + " ATR\n";
   s += "Mode: " + (gMode == HW_AUTO ? "AUTO" : "SIGNALS ONLY") + "\n";
   s += "Spread: " + IntegerToString((int)SymbolInfoInteger(_Symbol, SYMBOL_SPREAD)) + " pts\n";
   s += "Open positions: " + IntegerToString(CountAllPositions()) + " / " +
        IntegerToString(InpMaxTotalPositions) + " (originals " + IntegerToString(CountPositions()) + ")" +
        "  |  pending: " + IntegerToString(CountPendings()) + "\n";
   s += "Open risk if all stops hit: " + DoubleToString(OpenRiskPct(), 1) + "% of equity (cap " +
        DoubleToString(InpMaxOpenRiskPct, 0) + "%)\n";
   s += "Today: " + DoubleToString(AccountInfoDouble(ACCOUNT_BALANCE) - gDayStart, 2) +
        (gDayLocked ? "  [LOCKED]" : "") + "\n";
   s += "ATR now: " + DoubleToString(ArraySize(atr) > 1 ? atr[1] : 0.0, 2) + "  |  floor: " +
        (InpAtrMinMode == 0 ? DoubleToString(InpAtrMin, 2) : DoubleToString(gAtrFloor, 2) + " (adaptive)") + "\n";
   s += "Filters: " + BlockReport() + "\n";
   s += "Engine B: " + IntegerToString(CountBreakout()) + " / " + IntegerToString(InpBreakMaxPos) +
        " open, " + IntegerToString((int)gBreakEntries) + " taken, " +
        IntegerToString((int)gBreakTrails) + " trail moves\n";
   s += "Status: " + gStatus;
   Comment(s);
}
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest &request,
                        const MqlTradeResult &result)
{
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD) return;
   ulong deal = trans.deal;
   if(deal == 0 || !HistoryDealSelect(deal)) return;
   if(HistoryDealGetString(deal, DEAL_SYMBOL) != _Symbol) return;
   if(HistoryDealGetInteger(deal, DEAL_MAGIC) != InpMagic) return;
   if(HistoryDealGetInteger(deal, DEAL_ENTRY) != DEAL_ENTRY_OUT) return;
   CsvClosed(deal);   // v39
   gDayPLDirty = true;   // v44.1

   double pl = HistoryDealGetDouble(deal, DEAL_PROFIT) + HistoryDealGetDouble(deal, DEAL_SWAP)
             + HistoryDealGetDouble(deal, DEAL_COMMISSION);
   Alarm(StringFormat("CLOSED %s %s lot @ %s | P/L %s", _Symbol,
                      DoubleToString(HistoryDealGetDouble(deal, DEAL_VOLUME), 2),
                      DoubleToString(HistoryDealGetDouble(deal, DEAL_PRICE), _Digits),
                      DoubleToString(pl, 2)));
}
//+------------------------------------------------------------------+
void OnTick()
{
   if(gMode == HW_AUTO)
   {
      UpdateDay();

      //--- panic button first: nothing else matters if the account is bleeding
      if(InpEmergencyFloatPct > 0)
      {
         double eq = AccountInfoDouble(ACCOUNT_EQUITY);
         double fl = FloatingPL();
         if(eq > 0 && fl < 0 && (-fl / eq * 100.0) >= InpEmergencyFloatPct)
         {
            CloseEverything("floating loss " + DoubleToString(-fl / eq * 100.0, 1) + "% of equity");
            gDayLocked = true;
            GlobalVariableSet(GVK("Locked"), 1);
         }
      }

      TrackPositions();            // v39: MAE / MFE for the CSV log
      ManageTimeStop();
      ManageBreakout();            // v28
      ManageLondon();              // v42
      ManageNight();               // v45
      ManageSwing();               // v45.4
      ManageAFade();               // v45.76
      ManageA2Fade();              // v46.5
      ManageMonthTurn();           // v46.0
      ManageTPull();               // v46.1
      ManageHPull();               // v46.4
      ManageRecovery();
      ManagePendings();
   }

   //--- heartbeat
   if(InpHeartbeatMin > 0 && TimeCurrent() - lastBeat >= (long)InpHeartbeatMin * 60)
   {
      lastBeat = TimeCurrent();
      if(lastBeat > 0 && MQLInfoInteger(MQL_TESTER) == 0)
         Alarm("alive | open " + IntegerToString(CountPositions()) + " | " + gStatus);
   }

   //--- once per new M5 candle
   datetime barT = iTime(_Symbol, PERIOD_M5, 0);
   if(barT == lastBar) return;
   lastBar = barT;

   if(gMode == HW_AUTO &&
      (!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED)))
   { gStatus = "Algo trading is OFF"; ShowPanel(); return; }

   if(!LoadData())
   { gStatus = "Loading data..."; ShowPanel(); return; }

   CheckTrend();   // v43: engine T trades around the clock, once per new H1 candle

   //--- hour of the signal candle (the candle that just closed)
   MqlDateTime sig;
   TimeToStruct(VT(iTime(_Symbol, PERIOD_M5, 1)), sig);
   if(HourBlocked(sig.hour)) return;
   if(sig.hour < InpStartHour || sig.hour > InpEndHour)
   { gStatus = "Outside trading hours"; gBlkHours++; ShowPanel(); return; }

   MqlDateTime now;
   TimeToStruct(VT(TimeCurrent()), now);
   if(InpFridayFilter && now.day_of_week == 5 && now.hour >= InpFridayStopHour)
   { gStatus = "Friday: no new trades"; ShowPanel(); return; }

   if(gDayLocked)
   { gStatus = "Daily loss limit: locked until tomorrow"; ShowPanel(); return; }

   if(IsHoliday())
   { gStatus = "Holiday: no trading today"; ShowPanel(); return; }

   //--- v28: ENGINE B runs FIRST and on its own budget. It has to be before the
   //--- scalper's position gate, or a book full of scalps would hide every
   //--- breakout; and before the spike filter, which exists to reject exactly
   //--- the candle this engine is looking for.
   if(gMode == HW_AUTO && InpUseBreakout && CountBreakout() < InpBreakMaxPos)
   {
      bool cooled = true;
      if(InpBreakCooldown > 0 && gLastBreak > 0)
         cooled = (iTime(_Symbol, PERIOD_M5, 0) - gLastBreak) >= (long)InpBreakCooldown * 300;
      if(cooled)
      {
         int bdir = SigBreakout();
         if(bdir != 0)
         {
            double bspread = SymbolInfoDouble(_Symbol, SYMBOL_ASK) - SymbolInfoDouble(_Symbol, SYMBOL_BID);
            if(InpMaxSpreadATR <= 0 || atr[1] <= 0 || bspread <= InpMaxSpreadATR * atr[1])
               OpenBreakout(bdir);
            else gStatus = "B1 skipped: spread too wide";
         }
      }
   }

   //--- v42: ENGINE L, own budget, before the scalper's position gate
   CheckLondon();

   //--- v13: the cap is checked on EVERY position this EA holds, legs included,
   //--- so a group of one original + one leg really does fill the book.
   if(gMode == HW_AUTO &&
      (CountPositions() + CountPendings() >= InpMaxPositions ||
       (InpMaxTotalPositions > 0 && CountAllPositions() + CountPendings() >= InpMaxTotalPositions)))
   { gStatus = "Max positions open"; gBlkMaxPos++; ShowPanel(); return; }

   gStatus = "Waiting for a setup";
   int dir = 0;
   string tag = "";
   if(dir == 0) { dir = SigS1(); if(dir != 0) tag = "S1"; }
   if(dir == 0) { dir = SigS5(); if(dir != 0) tag = "S5"; }
   if(dir == 0) { dir = SigS3(); if(dir != 0) tag = "S3"; }
   if(dir == 0) { dir = SigS0(); if(dir != 0) tag = "S0"; }
   if(dir == 0) { dir = SigS2(); if(dir != 0) tag = "S2"; }
   if(dir == 0) { dir = SigS4(); if(dir != 0) tag = "S4"; }
   if(dir == 0) { dir = SigS6(); if(dir != 0) tag = "S6"; }
   if(dir != 0) gStatus = tag + " signal";
   if(dir != 0 && tag == "S6")
   {   // v45.3: the run IS a spike - skip the ADX / spike / ATR-floor / dead-market filters
      gSignals++; gEntries++; OpenTrade(dir, tag); ShowPanel(); return;
   }
   if(dir != 0) gSignals++;
   if(dir != 0 && tag != "S1" && tag != "S4" && InpAdxMin > 0 && adx[1] < InpAdxMin)
   { gStatus = "Skipped: weak trend (M5 ADX " + DoubleToString(adx[1], 1) + ")"; gBlkAdx++; dir = 0; }
   if(dir != 0 && InpSpikeMult > 0)
   {
      double sum = 0;
      for(int q = 2; q <= 51; q++) sum += atr[q];
      if(atr[1] > InpSpikeMult * sum / 50.0)
      { gStatus = "Skipped: volatility spike"; gBlkSpike++; dir = 0; }
   }
   if(dir != 0)
   {
      gAtrFloor = AtrFloorNow();
      if(gAtrFloor > 0 && atr[1] < gAtrFloor)
      {
         gStatus = "Skipped: low volatility (ATR " + DoubleToString(atr[1], 2) +
                   " < floor " + DoubleToString(gAtrFloor, 2) + ")";
         gBlkAtr++; dir = 0;
      }
   }
   if(dir != 0 && InpRangeBars > 0)
   {
      int hi = iHighest(_Symbol, PERIOD_M5, MODE_HIGH, InpRangeBars + 1, 1);
      int lo = iLowest (_Symbol, PERIOD_M5, MODE_LOW,  InpRangeBars + 1, 1);
      if(hi >= 0 && lo >= 0)
      {
         double rng = (iHigh(_Symbol, PERIOD_M5, hi) - iLow(_Symbol, PERIOD_M5, lo)) / atr[1];
         if(rng < InpRangeMinATR)
         { gStatus = "Skipped: dead market (range " + DoubleToString(rng, 2) + " ATR)"; gBlkRange++; dir = 0; }
      }
   }
   if(dir != 0) { gEntries++; OpenTrade(dir, tag); }

   ShowPanel();
}
//+------------------------------------------------------------------+
