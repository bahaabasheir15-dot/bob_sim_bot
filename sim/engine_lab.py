#!/usr/bin/env python3
"""Engine lab: stand-alone screen of many candidate gold engines (internet review, 2026-12-03).
Every engine: fixed 0.01 lot (1 oz), entry at the next M1 open after the signal minute, stop/target in price,
time stop, commission 0.06 $ per round trip (sim.fast_scalp.run). Server time = Vantage (UTC+2/+3).
    python3 -m sim.engine_lab data/xauusd_plus_m1_2023_2026.npz
"""
import datetime as dt
import sys
import numpy as np
from . import indicators as ind
from .data import load_npz, resample
from .fast_scalp import run

G = dict(entry_gap=4 * 86400, close_gap=10 ** 9)


def _days(m):
    t = m['t']; d = t // 86400
    starts = np.r_[0, np.flatnonzero(np.diff(d)) + 1]
    return d, starts


def at_min(m, day_starts, d_idx, minute):
    """index of the first M1 bar at or after server minute-of-day `minute` within day d_idx (or -1)."""
    t = m['t']; s = day_starts[d_idx]; e = day_starts[d_idx + 1] if d_idx + 1 < len(day_starts) else len(t)
    mod = (t[s:e] % 86400) // 60
    k = np.searchsorted(mod, minute)
    return s + k if k < e - s else -1


class Lab:
    def __init__(self, m):
        self.m = m
        self.d, self.ds = _days(m)
        D = resample(m, 1440); self.D = D
        self.da = ind.atr(D['h'], D['l'], D['c'], 14)
        self.n = len(m['t'])

    def blank(self):
        return np.zeros(self.n, np.int8), np.zeros(self.n), np.zeros(self.n)

    def put(self, S, i, d, tp, sl):
        if i is None or i < 0 or i >= self.n - 1 or not (tp > 0 and sl > 0):
            return
        S[0][i] = d; S[1][i] = tp; S[2][i] = sl

    def day_iter(self):
        for k in range(15, len(self.ds)):
            yield k

    def weekday(self, k):
        return dt.datetime.utcfromtimestamp(int(self.m['t'][self.ds[k]])).weekday()

    # --- helper: previous completed day's stats
    def prevday(self, k):
        j = np.searchsorted(self.D['t'], self.m['t'][self.ds[k]], side='right') - 2
        return j


def engines(L):
    m = L.m; c = m['bc']; o = m['bo']; h = m['bh']; l = m['bl']; t = m['t']
    E = {}

    def tod(k, minute):
        return at_min(m, L.ds, k, minute)

    # 1) intraday momentum (Gao et al.): previous close -> first 30 min of NY (16:30-17:00 server) predicts the last
    #    hour before 23:00; also a London version (prev close -> 10:30 predicts 17:00-18:00)
    for name, sig_min, ent_min, ex_min in (('E01 intraday-mom NY 17:00 -> 22:00-23:00', 17 * 60, 22 * 60, 23 * 60),
                                           ('E01b intraday-mom NY -> 22:30-23:00', 17 * 60, 22 * 60 + 30, 23 * 60),
                                           ('E01c intraday-mom London 10:30 -> 17:00-18:00', 10 * 60 + 30, 17 * 60, 18 * 60)):
        S = L.blank()
        for k in L.day_iter():
            p0 = L.ds[k] - 1                      # previous day's last bar
            i1 = tod(k, sig_min); ie = tod(k, ent_min)
            if i1 < 0 or ie < 0 or ie <= i1:
                continue
            r = c[i1] / c[p0] - 1
            if abs(r) < 1e-4:
                continue
            j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
            if not a > 0:
                continue
            L.put(S, ie - 1, 1 if r > 0 else -1, 5 * a, 0.6 * a)
        E[name] = (S, ex_min - ent_min)
    # 2) London fix: short AM fix (12:30) -> PM fix (17:00); long PM fix -> next AM fix
    S = L.blank(); S2 = L.blank()
    for k in L.day_iter():
        j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
        if not a > 0:
            continue
        i = tod(k, 12 * 60 + 30); L.put(S, i - 1, -1, 5 * a, 1.0 * a)
        i = tod(k, 17 * 60); L.put(S2, i - 1, 1, 5 * a, 1.0 * a)
    E['E02 fix: SHORT 12:30->17:00'] = (S, 270)
    E['E02b fix: LONG 17:00->next 12:30'] = (S2, 19 * 60 + 30)
    # 3) weekday: long 10:00->22:00 on each weekday (screen which day is strong every year)
    for wd, nm in enumerate(('Mon', 'Tue', 'Wed', 'Thu', 'Fri')):
        S = L.blank()
        for k in L.day_iter():
            if L.weekday(k) != wd:
                continue
            j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
            if a > 0:
                L.put(S, tod(k, 10 * 60) - 1, 1, 5 * a, 1.0 * a)
        E[f'E03 weekday LONG 10-22 {nm}'] = (S, 12 * 60)
    # 4) US holiday: long the session before US market holidays (close 22:30 -> next day 22:30)
    hol = {'2023-01-16', '2023-02-20', '2023-04-07', '2023-05-29', '2023-06-19', '2023-07-04', '2023-09-04', '2023-11-23', '2023-12-25',
           '2024-01-01', '2024-01-15', '2024-02-19', '2024-03-29', '2024-05-27', '2024-06-19', '2024-07-04', '2024-09-02', '2024-11-28', '2024-12-25',
           '2025-01-01', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
           '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25'}
    S = L.blank()
    days = [dt.datetime.utcfromtimestamp(int(t[L.ds[k]])).date() for k in range(len(L.ds))]
    for k in range(15, len(L.ds) - 1):
        nxt = days[k] + dt.timedelta(days=1)
        while nxt.weekday() >= 5:
            nxt += dt.timedelta(days=1)
        if nxt.isoformat() in hol:
            j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
            if a > 0:
                L.put(S, tod(k, 22 * 60 + 30) - 1, 1, 5 * a, 1.5 * a)
    E['E04 pre-US-holiday LONG 22:30 -> +24h'] = (S, 24 * 60)
    # 5) FOMC: statement 14:00 ET = 21:00 server. long 19:00 -> 23:00 and follow the 21:00-21:15 candle to 23:00
    fomc = ['2023-02-01', '2023-03-22', '2023-05-03', '2023-06-14', '2023-07-26', '2023-09-20', '2023-11-01', '2023-12-13',
            '2024-01-31', '2024-03-20', '2024-05-01', '2024-06-12', '2024-07-31', '2024-09-18', '2024-11-07', '2024-12-18',
            '2025-01-29', '2025-03-19', '2025-05-07', '2025-06-18', '2025-07-30', '2025-09-17', '2025-10-29', '2025-12-10',
            '2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28']
    idx = {d.isoformat(): k for k, d in enumerate(days)}
    S = L.blank(); S2 = L.blank()
    for f in fomc:
        k = idx.get(f)
        if k is None or k < 15:
            continue
        j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
        if not a > 0:
            continue
        L.put(S, tod(k, 19 * 60) - 1, 1, 5 * a, 1.0 * a)
        i0 = tod(k, 21 * 60); i1 = tod(k, 21 * 60 + 15)
        if i0 > 0 and i1 > i0:
            mv = c[i1 - 1] - o[i0]; rng = h[i0:i1].max() - l[i0:i1].min()
            if abs(mv) > 0 and rng > 0:
                L.put(S2, i1 - 1, 1 if mv > 0 else -1, 2 * rng, rng)
    E['E05 FOMC LONG 19:00-23:00'] = (S, 240)
    E['E05b FOMC follow 15-min candle'] = (S2, 105)
    # 6) daily pivots: fade the first touch of R1/S1 between 10:00 and 20:00, stop beyond R2/S2, target P
    S = L.blank()
    for k in L.day_iter():
        j = L.prevday(k)
        if j < 1:
            continue
        H, Lo, C = L.D['h'][j], L.D['l'][j], L.D['c'][j]
        P = (H + Lo + C) / 3; R1 = 2 * P - Lo; S1 = 2 * P - H; R2 = P + (H - Lo); S2_ = P - (H - Lo)
        i0 = tod(k, 10 * 60); i1 = tod(k, 20 * 60)
        if i0 < 0 or i1 < 0 or not (S1 < c[i0 - 1] < R1):
            continue
        for i in range(i0, i1):
            if l[i] <= S1:
                L.put(S, i, 1, max(P - S1, 0.1), max(S1 - S2_, 0.1) * 0.6); break
            if h[i] >= R1:
                L.put(S, i, -1, max(R1 - P, 0.1), max(R2 - R1, 0.1) * 0.6); break
    E['E06 pivot R1/S1 fade -> P'] = (S, 10 * 60)
    # 7) Keltner pullback M5: close beyond EMA20 +- 2 ATR (expansion), then within 12 bars a pullback to EMA20 and a
    #    close back in trend direction -> enter; stop 1.5 ATR, target 2 ATR
    b = resample(m, 5); e20 = ind.ema(b['c'], 20); a5 = ind.atr(b['h'], b['l'], b['c'], 14)
    S = L.blank(); last = {1: -99, -1: -99}
    hr = (b['t'] % 86400) // 3600
    for k in range(30, len(b['c'])):
        if not a5[k] > 0:
            continue
        if b['c'][k] > e20[k] + 2 * a5[k]:
            last[1] = k
        if b['c'][k] < e20[k] - 2 * a5[k]:
            last[-1] = k
        if not (9 <= hr[k] <= 20):
            continue
        for d in (1, -1):
            if 0 < k - last[d] <= 12:
                touch = (b['l'][k] <= e20[k]) if d == 1 else (b['h'][k] >= e20[k])
                back = (b['c'][k] > e20[k] and b['c'][k] > b['o'][k]) if d == 1 else (b['c'][k] < e20[k] and b['c'][k] < b['o'][k])
                if touch and back:
                    L.put(S, b['last'][k], d, 2 * a5[k], 1.5 * a5[k]); last[d] = -99
    E['E07 Keltner pullback M5'] = (S, 4 * 60)
    # 9) pre-NY continuation
    S = L.blank()
    for k in L.day_iter():
        j = L.prevday(k); a = L.da[j] if j >= 0 else np.nan
        i0 = tod(k, 10 * 60); i1 = tod(k, 15 * 60); ie = tod(k, 15 * 60 + 30)
        if not a > 0 or min(i0, i1, ie) < 0:
            continue
        mv = c[i1] - o[i0]
        if abs(mv) >= 0.5 * a:
            L.put(S, ie - 1, 1 if mv > 0 else -1, 0.6 * abs(mv), 0.6 * abs(mv))
    E['E09 pre-NY continuation 15:30-19:00'] = (S, 210)
    # 10) NR7 breakout next day
    S = L.blank()
    Dh, Dl = L.D['h'], L.D['l']
    for k in L.day_iter():
        j = L.prevday(k)
        if j < 8:
            continue
        rng = Dh[j - 6:j + 1] - Dl[j - 6:j + 1]
        if rng[-1] > rng.min() + 1e-9:
            continue
        hi, lo, R = Dh[j], Dl[j], Dh[j] - Dl[j]
        i0 = tod(k, 3 * 60); i1 = tod(k, 21 * 60)
        if i0 < 0 or i1 < 0:
            continue
        for i in range(i0, i1):
            if h[i] > hi:
                L.put(S, i, 1, 2 * R, R); break
            if l[i] < lo:
                L.put(S, i, -1, 2 * R, R); break
    E['E10 NR7 breakout'] = (S, 18 * 60)
    # 11) month turn: long at 22:30 on the last trading day of the month, exit after 1/2/3 days, stop 1%
    for nd in (1, 2, 3):
        S = L.blank()
        for k in range(15, len(L.ds) - 1):
            if days[k + 1].month != days[k].month:
                i = tod(k, 22 * 60 + 30)
                if i > 0:
                    L.put(S, i - 1, 1, c[i] * 0.05, c[i] * 0.01)
        E[f'E11 month-turn LONG {nd}d'] = (S, nd * 24 * 60)
    # 12) data release drift on NFP (first Friday) : follow 15:30-15:45 candle, stop its range, 2R, close 19:00
    S = L.blank()
    for k in L.day_iter():
        dd = days[k]
        if dd.weekday() != 4 or dd.day > 7:
            continue
        i0 = tod(k, 15 * 60 + 30); i1 = tod(k, 15 * 60 + 45)
        if i0 < 0 or i1 <= i0:
            continue
        mv = c[i1 - 1] - o[i0]; rng = h[i0:i1].max() - l[i0:i1].min()
        if abs(mv) > 0 and rng > 0:
            L.put(S, i1 - 1, 1 if mv > 0 else -1, 2 * rng, rng)
    E['E12 NFP follow 15-min'] = (S, 195)
    # 13) big-day reversal
    S = L.blank()
    for k in L.day_iter():
        j = L.prevday(k)
        if j < 2:
            continue
        a = L.da[j - 1]; mv = L.D['c'][j] - L.D['o'][j]
        if a > 0 and abs(mv) >= 2 * a:
            L.put(S, tod(k, 10 * 60) - 1, -1 if mv > 0 else 1, a, a)
    E['E13 big-day reversal'] = (S, 11 * 60)
    # 14) Monday range break Tue-Thu
    S = L.blank()
    k = 15
    while k < len(L.ds):
        if L.weekday(k) == 0:
            i0 = L.ds[k]; i1 = tod(k, 16 * 60)
            if i1 > i0:
                hi, lo = h[i0:i1].max(), l[i0:i1].min(); R = hi - lo
                endk = min(k + 4, len(L.ds) - 1)
                done = set()
                for i in range(i1, L.ds[endk]):
                    if 1 not in done and h[i] > hi:
                        L.put(S, i, 1, R, R / 2); done.add(1)
                    elif -1 not in done and l[i] < lo:
                        L.put(S, i, -1, R, R / 2); done.add(-1)
                    if len(done) == 2:
                        break
        k += 1
    E['E14 Monday range break'] = (S, 4 * 24 * 60)
    # 16) daily Donchian 20 trend, stop 3 ATR, target 6 ATR
    S = L.blank()
    Dc = L.D['c']
    for k in L.day_iter():
        j = L.prevday(k)
        if j < 22 or not L.da[j] > 0:
            continue
        a = L.da[j]
        if Dc[j] > Dh[j - 20:j].max():
            L.put(S, L.ds[k], 1, 6 * a, 3 * a)
        elif Dc[j] < Dl[j - 20:j].min():
            L.put(S, L.ds[k], -1, 6 * a, 3 * a)
    E['E16 D1 Donchian20 trend'] = (S, 30 * 24 * 60)
    return E


def stats(tr):
    if not tr:
        return None
    yrs = np.array([dt.datetime.utcfromtimestamp(x[0]).year for x in tr]); v = np.array([x[3] for x in tr])
    eq = np.cumsum(v); dd = (np.maximum.accumulate(eq) - eq).max()
    gw = v[v > 0].sum(); gl = -v[v < 0].sum()
    ys = [v[yrs == y].sum() for y in (2023, 2024, 2025, 2026)]
    return dict(n=len(v), win=(v > 0).mean() * 100, ys=ys, tot=v.sum(), dd=dd, pf=gw / gl if gl else 99)


def main(path):
    m = load_npz(path); L = Lab(m)
    E = engines(L)
    for name, ((sig, tp, sl), hold) in E.items():
        sig = np.where((tp > 0.05) & (sl > 0.05), sig, 0)
        s = stats(run(m, sig, tp, sl, hold, **G))
        if not s:
            print(f'{name:44s} no trades', flush=True); continue
        ok = sum(y > 0 for y in s['ys']) >= 3 and s['pf'] >= 1.15 and s['n'] >= 60
        print(f"{name:44s} n{s['n']:5d} win{s['win']:5.1f}% PF{s['pf']:5.2f} | " + ' '.join(f'{y:7.0f}' for y in s['ys'])
              + f" | {s['tot']:7.0f} DD {s['dd']:5.0f} {'<< PASS screen' if ok else ''}", flush=True)


if __name__ == '__main__':
    main(sys.argv[1])
