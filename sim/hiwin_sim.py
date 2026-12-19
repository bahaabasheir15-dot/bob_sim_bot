"""Event simulator of XAU_HiWin_EA_DUAL_LEAN_v40 (v39 = set atr_hard_min_pct=0, b_atr_min_pct=0) on Dukascopy M1 bid/ask data.

It reproduces the EA's OnTick order of operations. Inside each M1 candle the
price visits 4 points: open, then low/high (low first on a rising candle,
high first on a falling one), then close. Stops, targets and limit orders
fill at their own price when crossed, or at the gap price.

This is an approximation of MT5 "every tick based on real ticks": it is
calibrated against the v39 tester report before any result is trusted.
"""
import datetime as dt
import math
from dataclasses import dataclass, field

import numpy as np

from . import indicators as ind
from .data import resample

DEFAULTS = dict(
    tp_atr=0.5, sl_atr=5.0, time_stop_bars=48, be_after_bars=0, be_scope='orig', max_spread_atr=0.10,
    start_hour=7, end_hour=21, limit_atr=0.3, limit_wait_bars=3,
    holidays=('2026.12.24', '2026.12.25', '2026.12.26', '2026.12.31', '2027.01.01'),
    use_s1=True, use_s5=True, use_s2=False, use_s3=False, use_s4=False, s2_rsi=35.0, s3_rsi=45.0, ichi_shift=26, bb_period=20, bb_dev=2.0, extreme_bars=12,
    use_s7=False, s7_n=6, s7_comp=1.6, s7_body=1.1, use_s8=False, s8_burst=2.0, use_s9=False, s9_k=2.0, s9_mode='conf', s9_vol=1.5, s9_trend=True, s789_free=True,
    use_s13=False, s13_n=72, s13_k=8, s13_trend=0,
    use_s10=False, s10_k=2.0, use_s11=False, s11_n=20, s11_z=2.0, use_s12=False, s12_n=36, s12_rmin=2.0, s12_rmax=5.0, mr_trend=0,
    use_s6m=False, s6m_bars=4, s6m_vel=2.5, s6_volx=0.0, s6_dayext=False,
    s6_nonew=False, s6_maxbars=0, s6_ema=False,
    scalp_from=0, scalp_to=24, scalp_block=(), scalp_block_min=(), news_block=(), news_cpi=True,
    use_s6=False, s6_vel=2.2, s6_bars=3, s6_mid=True, s6_tp_atr=0.0, s6_sl_atr=0.0, s6_free=True, s6_with_trend=0,
    use_b1=True, b_lookback=20, b_spike_min=1.8, b_atr_min=5.0, b_sl_atr=1.5, b_tp_atr=6.0,
    b_trail_start=1.5, b_trail_atr=1.5, b_max_pos=2, b_lot_mult=1.0, b_cooldown=12,
    adx_min=12.0, range_bars=12, range_min_atr=2.0,
    atr_min_fixed=6.3, atr_lookback=576, atr_pctile=20.0, atr_hard_min=5.5, atr_hard_min_pct=0.12, b_atr_min_pct=0.11, spike_mult=1.5,
    lot_per_1000=0.01, fixed_lot=0.0, max_lot=5.0, max_margin_pct=30.0, max_loss_at_min_lot=5.0,
    recover_at_atr=2.0, recover_tp_atr=0.75, recover_lot_mult=1.0, group_stop_atr=0.0,
    max_positions=2, friday_filter=True, friday_stop_hour=20,
    sw_calm_atr_pct=0.0, sw_fail_exit=False, sw_fail_pct=0.0, sw_confirm=False, sw_confirm_h=8.0, sc_calm_month_mult=1.0, sc_calm_q=0.33, sw_calm_mult=0.5, sc_calm_atr_pct=0.0, sc_calm_tags=('S1',), sw_fri_cut_h=0, sc_half_bars=0, sc_half_frac=0.5, sw_opp_mult=1.0, stk_mult=1.0, stk_tags=('X1', 'TP', 'AF', 'L1', 'N1', 'MT'), max_open_risk_pct=20.0, daily_loss_pct=10.0, emergency_float_pct=25.0,
    recover_spike_guard=True, recover_hours_only=True,
    rec_runner=False, rr_sl_atr=0.0, rr_tp_atr=0.0, rr_hold_bars=0, rec_leg_cut_atr=0.0, rec_confirm=False, rec_confirm_body=0.0, rr_trail_atr=0.0, rr_trail_start=1.0, rr_trail_keep_tp=False,
    rec_max_legs=1, rec_sr='', rec_sr_tol=0.3, rec_sr_n=24, rec_sr_reject=False, rec_sr_round=10.0,
    commission_per_lot_side=3.0, spread_mult=1.0, leverage=100.0, contract=100.0,
    use_ldn=False, ldn_start=3, ldn_end=9, ldn_close=21, ldn_tp=1.0, ldn_lot_mult=0.5, ldn_against_mult=1.0, ldn_risk_pct=0.0, ldn_be_at=0.0, ldn_sl_mult=1.0, ldn_last_entry=19, ldn_min_rng_atr=0.0, ldn_max_rng_atr=99.0, ldn_min_rng_d1=0.0, ldn_max_rng_d1=99.0, ldn_buffer_atr=0.0, ldn_stop_entry=False, ldn_stop_on_ask=False, ldn_fill_at_level=False, ldn_be_lock=0.05, ldn_sar=False, ldn_max_minlot_risk=0.0, ldn_max_rng_med=0.0, ldn_tight_at=0.0, ldn_tight_sl=1.0, ldn_med_n=20,
    dd_throttle_pct=0.0, dd_throttle_mult=0.5, month_stop_pct=0.0, withdraw_pct=0.0,
    use_trend=False, tr_n=55, tr_sl_atr=3.0, tr_trail_atr=4.0, tr_risk_pct=0.5, tr_max_minlot_risk=0.0, tr_safe_hours=False,
    use_night=False, night_entry_min=65, night_exit_min=240, night_skip_monday=True, night_lot_mult=1.0, night_sl_pct=1.0, night_min_prev_pct=0.0, night_quiet_mult=0.0, night_after_loss_mult=1.0, ldn_skip_from=99, ldn_skip_to=99,
    use_swing=False, sw_n=120, sw_sl_pct=0.45, sw_tp_pct=3.0, sw_be_pct=0.15, sw_be_lock_pct=0.02, sw_buf=0.2,
    sw_risk_pct=0.5, sw_max_minlot_risk=2.0, sw_stack=1, sw_both=True,
    ldn_rec_at=0.0, ldn_rec_tp=0.0, ldn_rec_mult=1.0,
    lock_trigger_pct=0.0, lock_keep=0.65, lock_all=False,
    max_same_dir=0, harvest=False, harvest_min_pct=0.0, harvest_need_leg=True, harvest_adv_atr=0.0,
    rev_on_sl=False, rev_tp_pct=3.0, rev_risk_pct=0.5,
    block_leg_dir=0, block_adv_atr=0.0,
    brain_n=0, brain_low=0.5, brain_high=1.0, brain_min_fill=0.5, sc_pause_h=0.0,
    night_hold_h=0.0, night_hold_lock_pct=0.0, ldn_hold_h=0.0, ldn_hold_lock=0.0,
    sw_min_width_pct=0.0, sw_max_width_pct=99.0,
    sw_rearm_k=0, sw_rearm_mult=0.5,
    ec_fast=0, ec_slow=50, ec_low=0.5,
    use_gap=False, gap_min_pct=0.3, gap_sl_mult=1.0, gap_tp_frac=1.0, gap_max_h=12.0, gap_risk_pct=0.25, gap_break_h=36.0, gap_daily=False,
    s6_body=0.0, sc_dir_after_sl=False, sc_fri_close_h=0, sw_max_run_d1=0.0, night_entry_neg_min=0,
    ldn_min_close_pos=0.0, ldn_weak_skip_day=False,
    ldn_half_h=0.0, ldn_half_frac=0.5,
    sc_block_leg=0, limit_atr_after_sl=0.0, sc_vs_x1=0, s6_asia=(0, 0), s6_asia_mult=0.5, day_keep_pct=0.0, day_keep_mult=0.5,
    use_nyb=False, nyb_from=930, nyb_to=1020, nyb_last=1200, nyb_close=1260, nyb_sl=1.75, nyb_tp=1.0, nyb_risk_pct=0.25, nyb_max_minlot_risk=2.0, nyb_need_no_l1=True,
    use_lnf=False, lnf_min_d1=1.0, lnf_entry_min=1260, lnf_close_min=1380, lnf_tp=0.2, lnf_sl=0.5, lnf_risk_pct=0.25, lnf_max_minlot_risk=2.0,
    use_dch=False, dc_n=20, dc_atr_k=3.0, dc_risk_pct=0.25, dc_max_minlot_risk=2.0, dc_both=True, dc_no_x1=False,
    use_wkr=False, wk_end_h=16, wk_sl=0.5, wk_tp=1.0, wk_close_h=20, wk_last_wd=3, wk_risk_pct=0.25, wk_max_minlot_risk=2.0, wk_buf=0.0, wk_one=False,
    use_bigrev=False, br_min=2.0, br_entry_h=10, br_close_h=21, br_sl=1.0, br_tp=1.0, br_risk_pct=0.25, br_max_minlot_risk=2.0, br_with=False,
    use_usd=False, usd_start_min=930, usd_len_min=15, usd_rr=2.0, usd_sl_mult=1.0, usd_close_h=19, usd_cpi=True, usd_risk_pct=0.25, usd_max_minlot_risk=2.0, usd_min_rng=0.0,
    use_hi=False, hi_mult=2.5, hi_frac=0.2, hi_tp=1.5, hi_hold_h=6.0, hi_risk_pct=0.15, hi_max_minlot_risk=0.5, hi_sl_frac=0.5, hi_fade=False,
    use_sq=False, sq_n=100, sq_bb=20, sq_valid_h=8.0, sq_rr=2.0, sq_hold_h=24.0, sq_risk_pct=0.15, sq_max_minlot_risk=0.5, sq_rng=20,
    use_ev=False, ev_entry_min=1260, ev_exit_min=1425, ev_min_pct=0.7, ev_sl_pct=0.5, ev_risk_pct=0.25, ev_max_minlot_risk=0.5, ev_dir=0, ev_fade=False, ev_skip_fri=True,
    use_hp=False, hp_sw=10, hp_rr=2.0, hp_hold_h=120.0, hp_risk_pct=0.15, hp_max_minlot_risk=0.5, hp_sells=True, hp_ema=50,
    use_tk=False, tk_entry_min=120, tk_exit_min=360, tk_min_d1=0.3, tk_sl=1.0, tk_tp=0.0, tk_risk_pct=0.25, tk_max_minlot_risk=0.5, tk_sells_only=True, tk_fade=False,
    use_rt=False, rt_run=0.5, rt_band=0.05, rt_days=5.0, rt_sl_pct=0.45, rt_tp_pct=2.0, rt_risk_pct=0.15, rt_max_minlot_risk=0.5, rt_be_pct=0.0,
    use_dp=False, dp_ema=20, dp_trend=100, dp_sw=5, dp_rr=3.0, dp_hold_h=360.0, dp_risk_pct=0.15, dp_max_minlot_risk=0.5, dp_sells=True,
    use_mp=False, mp_ema=50, mp_sw=10, mp_rr=3.0, mp_hold_h=24.0, mp_risk_pct=0.1, mp_max_minlot_risk=0.5, mp_tf=30, mp_max_atr_pct=0.0,
    use_p2=False, p2_ema=50, p2_sw=10, p2_rr=3.0, p2_hold_h=72.0, p2_risk_pct=0.1, p2_max_minlot_risk=0.5, p2_no_same=True,
    use_ws=False, ws_sl=0.3, ws_tp=0.5, ws_hold_h=120.0, ws_risk_pct=0.15, ws_max_minlot_risk=0.5, ws_buf=0.0, ws_need_trend=True,
    use_fb=False, fb_n=120, fb_sl_pct=0.1, fb_tp=0.5, fb_hold_h=72.0, fb_risk_pct=0.1, fb_max_minlot_risk=0.5, fb_rr=0.0,
    use_t3=False, t3_n=3, t3_trend=200, t3_exit_ema=5, t3_days=5, t3_sl_atr=2.0, t3_risk_pct=0.15, t3_max_minlot_risk=0.5, t3_sells=True,
    use_r2=False, r2_n=2, r2_lo=10.0, r2_hi=70.0, r2_days=3.0, r2_sl_atr=1.5, r2_risk_pct=0.1, r2_max_minlot_risk=0.5, r2_sells=True,
    use_y5=False, y5_lvl=0.5, y5_from=3, y5_close=21, y5_sl_buf=0.0, y5_tp=1.0, y5_risk_pct=0.15, y5_max_minlot_risk=0.5, y5_sells=True,
    use_am=False, am_start=1, am_end=7, am_from=7, am_close=16, am_tp=0.5, am_sl_buf=0.0, am_risk_pct=0.15, am_max_minlot_risk=0.5, am_lvl=0.5,
    use_vb=False, vb_k=0.5, vb_sl=1.0, vb_tp=0.0, vb_close=21, vb_from=2, vb_risk_pct=0.15, vb_max_minlot_risk=0.5, vb_trend=False,
    use_rn=False, rn_step=25.0, rn_fresh_h=24, rn_from=3, rn_last=18, rn_close=21, rn_sl_atr=0.25, rn_tp_atr=0.15, rn_risk_pct=0.15, rn_max_minlot_risk=0.2,
    use_a2=False, a2_start=12, a2_end=15, a2_last=18, a2_max_d1=0.3, a2_buf=0.1, a2_sl=1.0, a2_tp=0.5, a2_risk_pct=0.15, a2_max_minlot_risk=0.5,
    use_a4=False, a4_start=9, a4_end=12, a4_last=15, a4_max_d1=0.3, a4_buf=0.1, a4_sl=1.0, a4_tp=0.5, a4_risk_pct=0.15, a4_max_minlot_risk=0.2,
    use_mf=False, mf_max_d1=0.8, mf_buf=0.1, mf_sl=1.0, mf_tp=0.5, mf_risk_pct=0.15, mf_max_minlot_risk=0.2, mf_last_wd=2,
    use_n2=False, n2_entry_min=245, n2_exit_min=420, n2_min_prev_pct=1.0, n2_sl_pct=0.5, n2_risk_pct=0.25, n2_max_minlot_risk=0.5, n2_skip_monday=True, n2_any=False,
    use_wt=False, wt_entry_min=1290, wt_exit_min=240, wt_sl_pct=1.0, wt_risk_pct=0.15, wt_max_minlot_risk=0.5, wt_up_week=False,
    use_qb=False, qb_max_day=0.6, qb_k=2.0, qb_sl=0.5, qb_close=18, qb_from=3, qb_last=17, qb_risk_pct=0.15, qb_max_minlot_risk=0.2,
    use_ib=False, ib_valid=2, ib_buf=0.05, ib_rr=2.0, ib_hold_h=24.0, ib_risk_pct=0.15, ib_max_minlot_risk=0.5, ib_min_mother_pct=0.0, ib_both=False,
    use_nr7=False, nr_n=7, nr_sl=1.0, nr_tp=2.0, nr_close_h=23, nr_both=False, nr_buf=0.0, nr_risk_pct=0.25, nr_max_minlot_risk=2.0, nr_first_h=1,
    use_pny=False, pny_open_h=10, pny_check_h=15, pny_entry_min=930, pny_close_h=19, pny_min_d1=0.5, pny_sl_frac=0.6, pny_rr=1.0, pny_risk_pct=0.25, pny_max_minlot_risk=2.0,
    use_x3=False, x3_n=120, x3_buf=0.2, x3_sl_pct=0.45, x3_tp_pct=3.0, x3_be_pct=0.3, x3_be_lock_pct=0.02, x3_risk_pct=0.25, x3_max_minlot_risk=2.0, x3_no_x1=False, sw_stale_h4=0, sw_stale_loss=0.0, sw_td_n=0, sw_td_profit=True,
    use_afade=False, af_start=1, af_end=7, af_last=16, af_close=20, af_max_d1=0.5, af_min_d1=0.1, af_sl=1.0, af_tp=0.5, af_risk_pct=0.25, af_buf=0.0, af_need_flat=False, af_skip_sc_sl=False, af_loss_stop=False, af_half_h=0.0, af_bal_d1=0.0, af_re_h=0.0, af_re_mult=0.5, af_half_frac=0.5,
    sc_day_max_sl=0, sc_part_atr=0.0, sc_part_frac=0.5,
    night_tp_pct=0.0,
    wk_keep_pct=0.0, wk_keep_mult=0.5,
    sw_part_pct=0.0, sw_part_frac=0.5,
    sw_struct_n=0, sw_struct_min=0.3, sw_struct_max=0.7, sw_struct_buf=0.2,
    use_sw2=False, sw2_n=96, sw2_sl_pct=0.45, sw2_tp_pct=0.5, sw2_be_pct=0.15, sw2_risk_pct=0.25,
    rh_sc_at=0.0, rh_sc_mult=1.0, rh_sc_sl=2.0, rh_sc_tp=0.0,
    rh_l1_at=0.0, rh_l1_mult=1.0, rh_l1_sl=0.5, rh_l1_tp=0.0,
    rh_x1_at=0.0, rh_x1_mult=1.0, rh_x1_sl=0.2, rh_x1_tp=0.0,
    rh_n1_at=0.0, rh_n1_mult=1.0, rh_n1_sl=0.2, rh_n1_tp=0.0,
    rh_keep=False, rh_keep_lock=0.1, rh_trend=False, rh_adx=0.0,
    rb_mult=1.0, rb_fams=('L1', 'X1'),
    tf_min=5,
    pr_cap_pct=0.0,
    use_tpull=False, tp_rr=3.0, tp_sw=10, tp_ema=20, tp_risk_pct=0.25, tp_hold_h=48.0, tp_max_minlot_risk=0.0, tp_loss_hold_h=0.0, tp_loss_tp_r=0.0, tp_strong=0, tp_be_r=0.0, tp_be_lock_r=0.1,
    hm_on=False, hm_n=30, hm_min=120, hm_z_off=-3.0, hm_z_on=-1.5, hm_mult=0.5,
    use_mturn=False, mt_entry_min=1350, mt_hold_h=24.0, mt_sl_pct=1.0, mt_lot_mult=1.0, mt_loss_hold_h=0.0, mt_max_month_pct=0.0, mt_min_month_pct=-99.0, night_big_prev_pct=0.0, night_big_mult=0.5, night_need_drift=False, night_drift_min_pct=0.0,
    deposit=5000.0,
)


@dataclass
class Pos:
    id: int
    tag: str
    buy: bool
    lots: float
    op: float
    sl: float
    tp: float
    t_open: int
    atr_e: float          # ATR at entry (scalper: |op-sl|/sl_atr ; B1: its own)
    parent: int = 0       # recovery legs: id of the original
    mae: float = 0.0
    mfe: float = 0.0
    nlots: float = 0.0    # lots used to normalise stats (split X1 halves report the full lot)


@dataclass
class Pend:
    id: int
    tag: str
    buy: bool
    lots: float
    px: float
    sl: float
    tp: float
    t_setup: int


@dataclass
class Trade:
    id: int
    tag: str
    buy: bool
    lots: float
    op: float
    cp: float
    t_open: int
    t_close: int
    net: float
    exit: str
    atr_e: float
    parent: int
    mae: float
    mfe: float


class Sim:
    def __init__(self, m1, p=None):
        self.p = dict(DEFAULTS, **(p or {}))
        self.m1 = m1
        self._prep()

    # ------------------------------------------------------------------ indicators
    def _prep(self):
        P = self.p
        m1 = self.m1
        self.bs = int(P['tf_min']) * 60     # scalper timeframe in seconds (EA: M5)
        b5 = resample(m1, int(P['tf_min']))
        self.b5 = b5
        self.v5 = np.add.reduceat(m1['v'].astype(float), b5['first']) if 'v' in m1 else None
        if self.v5 is not None:     # session VWAP (server day) and its volume-weighted sd, per M5 bar
            tp_ = (b5['h'] + b5['l'] + b5['c']) / 3.0
            dkey = b5['t'] // 86400
            st = np.r_[0, np.flatnonzero(np.diff(dkey)) + 1]
            v = self.v5
            cv = np.cumsum(v); cpv = np.cumsum(v * tp_); cp2 = np.cumsum(v * tp_ ** 2)
            base = np.repeat(st, np.diff(np.r_[st, len(v)]))
            sub = lambda x: x - np.where(base > 0, x[base - 1], 0.0)
            V, PV, P2 = sub(cv), sub(cpv), sub(cp2)
            self.vwap = PV / np.maximum(V, 1e-9)
            self.vsd = np.sqrt(np.maximum(P2 / np.maximum(V, 1e-9) - self.vwap ** 2, 0.0))
            self.vbars = np.arange(len(v)) - base
        c_ = b5['c']; n_ = P['s11_n']
        self.zm = ind.sma(c_, n_)
        sd_ = np.full(len(c_), np.nan)
        sd_[n_ - 1:] = np.lib.stride_tricks.sliding_window_view(c_, n_).std(axis=1)
        self.zsd = sd_
        h, l, c = b5['h'], b5['l'], b5['c']
        self.atr = ind.atr(h, l, c, 14)
        self.adx = ind.adx(h, l, c, 14)
        self.bbu, self.bbl = ind.bands(c, P['bb_period'], P['bb_dev'])
        self.spa, self.spb = ind.ichimoku_spans(h, l)
        sh = P['ichi_shift']
        if sh:   # value plotted at bar i was computed `sh` bars earlier
            self.spa = np.concatenate((np.full(sh, np.nan), self.spa[:-sh]))
            self.spb = np.concatenate((np.full(sh, np.nan), self.spb[:-sh]))
        b15 = resample(m1, 15)
        self.b15 = b15
        self.e20 = ind.ema(b15['c'], 20)
        self.e50 = ind.ema(b15['c'], 50)
        self.atr15 = ind.atr(b15['h'], b15['l'], b15['c'], 14)
        # M5 bar index -> index of the M15 bar that contains its open time
        self.m15_of_m5 = np.searchsorted(b15['t'], b5['t'], side='right') - 1
        # rolling helpers on M5
        n = len(c)
        self.atr_avg50 = np.full(n, np.nan)       # average of atr[2..51] seen from bar0 = i -> bars i-2..i-51
        cs = np.cumsum(np.insert(np.nan_to_num(self.atr), 0, 0.0))
        for i in range(52, n):
            self.atr_avg50[i] = (cs[i - 1] - cs[i - 51]) / 50.0
        self.m5_of_m1 = np.searchsorted(b5['t'], m1['t'], side='right') - 1
        d1 = resample(m1, 1440)
        self.d1t, self.d1o, self.d1c = d1['t'], d1['o'], d1['c']
        self.d1atr = ind.atr(d1['h'], d1['l'], d1['c'], 14)
        self.d1h, self.d1l = d1['h'], d1['l']
        h4 = resample(m1, 240)
        self.h4t, self.h4h, self.h4l = h4['t'], h4['h'], h4['l']
        self.h4e50 = ind.ema(h4['c'], 50); self.h4e200 = ind.ema(h4['c'], 200); self.h4c = h4['c']
        _c = h4['c']; self.td_up = np.zeros(len(_c), int); self.td_dn = np.zeros(len(_c), int)
        for _i in range(4, len(_c)):
            self.td_up[_i] = self.td_up[_i - 1] + 1 if _c[_i] > _c[_i - 4] else 0
            self.td_dn[_i] = self.td_dn[_i - 1] + 1 if _c[_i] < _c[_i - 4] else 0
        h1 = resample(m1, 60)
        self.h1 = h1
        self.h1t = h1['t']
        self.h1e20 = ind.ema(h1['c'], 20)
        self.h1atr = ind.atr(h1['h'], h1['l'], h1['c'], 14)
        self.h1hh = ind.rolling_max(h1['h'], P['tr_n'])
        self.h1ll = ind.rolling_min(h1['l'], P['tr_n'])
        self.rsi5 = ind.rsi(c, 14)
        self.m15e200 = ind.ema(b15['c'], 200)
        self.h1e50 = ind.ema(h1['c'], 50)
        self.h1e200 = ind.ema(h1['c'], 200)

    def trend(self, k):
        """TrendDir() at new M5 bar k (bar0 = k). M15 shift 1 = bar before the one containing now."""
        j = self.m15_of_m5[k] - 1
        if j < 5:
            return 0
        f1, s1, s4, c = self.e20[j], self.e50[j], self.e50[j - 3], self.b15['c'][j]
        if f1 > s1 and s1 > s4 and c > s1:
            return 1
        if f1 < s1 and s1 < s4 and c < s1:
            return -1
        return 0

    def trend_m15_slow(self, k):
        j = self.m15_of_m5[k] - 1
        if j < 5:
            return 0
        f1, s1, s4, c = self.e50[j], self.m15e200[j], self.m15e200[j - 3], self.b15['c'][j]
        return 1 if (f1 > s1 and s1 > s4 and c > s1) else -1 if (f1 < s1 and s1 < s4 and c < s1) else 0

    def trend_h1(self, t):
        j = np.searchsorted(self.h1t, t, side='right') - 2
        if j < 5:
            return 0
        f1, s1, s4, c = self.h1e20[j], self.h1e50[j], self.h1e50[j - 3], self.h1['c'][j]
        return 1 if (f1 > s1 and s1 > s4 and c > s1) else -1 if (f1 < s1 and s1 < s4 and c < s1) else 0

    # ------------------------------------------------------------------ helpers
    def equity(self, bid, ask):
        return self.balance + sum(self.pl(x, bid, ask) for x in self.pos)

    def pl(self, x, bid, ask):
        cs = self.p['contract']
        return ((bid - x.op) if x.buy else (x.op - ask)) * x.lots * cs

    def used_margin(self, price):
        return sum(x.lots * self.p['contract'] * x.op / self.p['leverage'] for x in self.pos)

    def calc_lot(self, entry, sl_dist, bid, ask):
        P = self.p
        eq = self.equity(bid, ask)
        lpl = sl_dist * P['contract']
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        else:
            lot = eq / 1000.0 * P['lot_per_1000']
        if P['dd_throttle_pct'] > 0 and self.balance < self.peak * (1 - P['dd_throttle_pct'] / 100.0):
            lot *= P['dd_throttle_mult']          # account below its peak: trade smaller until it recovers
        lot = math.floor(lot / 0.01 + 1e-9) * 0.01
        if lot < 0.01:
            if lpl * 0.01 > eq * P['max_loss_at_min_lot'] / 100.0:
                return 0.0
            lot = 0.01
        lot = min(lot, P['max_lot'])
        free = eq - self.used_margin(entry)
        m = lot * P['contract'] * entry / P['leverage']
        cap = free * P['max_margin_pct'] / 100.0
        if m > cap:
            lot = math.floor(lot * cap / m / 0.01 + 1e-9) * 0.01
            if lot < 0.01:
                return 0.0
        return round(lot, 2)

    def open_risk_pct(self, bid, ask):
        eq = self.equity(bid, ask)
        if eq <= 0:
            return 0.0
        r = 0.0
        for x in self.pos:
            loss = (x.op - x.sl) if x.buy else (x.sl - x.op)
            if x.sl > 0 and loss > 0:
                r += loss * x.lots * self.p['contract']
        return r / eq * 100.0

    def in_window(self, t):
        d = dt.datetime.utcfromtimestamp(t)
        P = self.p
        if P['friday_filter'] and d.weekday() == 4 and d.hour >= P['friday_stop_hour']:
            return False
        return P['start_hour'] <= d.hour <= P['end_hour']

    def is_holiday(self, t):
        return dt.datetime.utcfromtimestamp(t).strftime('%Y.%m.%d') in self.p['holidays']

    def spike_now(self, k):
        P = self.p
        if P['spike_mult'] <= 0 or k < 52:
            return False
        return self.atr[k - 1] > P['spike_mult'] * self.atr_avg50[k]

    # ------------------------------------------------------------------ position ops
    def _comm(self, lots):
        return lots * self.p['commission_per_lot_side']

    @staticmethod
    def _family(tag):
        return 'SC' if tag in ('S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S0', 'R') else \
               'L1' if tag in ('L1', 'RL') else 'X1' if tag in ('X1', 'X2', 'X3') else tag

    def hm_state(self, fam):
        """Engine health monitor (z-score of the last hm_n results vs the engine's own earlier results, walk-forward).
        Degraded below hm_z_off, healthy again above hm_z_on (hysteresis). Returns True while degraded."""
        P = self.p
        h = self.hm_hist.get(fam, [])
        n = P['hm_n']
        st = self.hm_flag.get(fam, False)
        if len(h) >= P['hm_min'] + n:
            base = np.array(h[:-n]); mu = base.mean(); sd = base.std() + 1e-9
            z = (sum(h[-n:]) - n * mu) / (sd * n ** 0.5)
            if not st and z < P['hm_z_off']:
                st = True
            elif st and z > P['hm_z_on']:
                st = False
            self.hm_flag[fam] = st
        return st

    def brain_mult(self, tag):
        """Learning layer: each engine family keeps its last brain_n results (per 0.01 lot).
        Losing streak -> trade it at brain_low x size; winning -> brain_high x."""
        P = self.p
        q = self.brain.get(self._family(tag))
        if not q or len(q) < P['brain_n'] * P['brain_min_fill']:
            return 1.0
        sm = sum(q)
        return P['brain_low'] if sm < 0 else P['brain_high']

    def open_pos(self, tag, buy, lots, price, sl, tp, t, atr_e, parent=0):
        if self.p['pr_cap_pct'] > 0 and tag not in ('R', 'RL', 'H') and sl > 0:
            # portfolio risk manager: total stop-loss risk of ALL open positions + this one <= pr_cap_pct of equity
            eq = self.equity(price, price)
            new = abs(price - sl) * lots * self.p['contract']
            if eq <= 0 or self.open_risk_pct(price, price) + new / eq * 100.0 > self.p['pr_cap_pct']:
                return None
        if self.p['sc_calm_month_mult'] < 1.0 and tag in ('S1', 'S4', 'S5', 'S6'):
            if not hasattr(self, 'cm_rank'):
                ap = self.d1atr / self.d1c
                m20 = np.convolve(ap, np.ones(20) / 20.0, mode='full')[:len(ap)]
                rk = np.full(len(ap), 0.5)
                for i in range(80, len(ap)):
                    w = m20[max(20, i - 250):i + 1]     # expanding window early on (data starts Jan 2023)
                    rk[i] = (w < m20[i]).mean()
                self.cm_rank = rk
            jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
            if jd >= 0 and self.cm_rank[jd] < self.p['sc_calm_q']:
                lots = max(0.01, math.floor(lots * self.p['sc_calm_month_mult'] / 0.01 + 1e-9) * 0.01)   # track B 21
        if self.p['sw_calm_atr_pct'] > 0 and tag == 'X1':
            jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
            if jd >= 1 and self.d1atr[jd] / self.d1c[jd] * 100 < self.p['sw_calm_atr_pct']:
                lots = max(0.01, math.floor(lots * self.p['sw_calm_mult'] / 0.01 + 1e-9) * 0.01)   # track B 20
        if self.p['sc_calm_atr_pct'] > 0 and tag in self.p['sc_calm_tags']:
            jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
            if jd >= 1 and self.d1atr[jd] / self.d1c[jd] * 100 < self.p['sc_calm_atr_pct']:
                return None                      # track B 19: no new scalp on a calm day
        if self.p['sw_fri_cut_h'] > 0 and tag == 'X1' and (int(t) // 86400 + 3) % 7 == 4 and \
                (int(t) % 86400) // 3600 >= self.p['sw_fri_cut_h']:
            return None                          # track C 18: no fresh X1 late on Friday (weekend gap)
        if self.p['sw_opp_mult'] < 1.0 and tag == 'X1' and any(q.tag == 'X1' and q.buy != buy for q in self.pos):
            # track B 16: the opposite X1 is open (both channel sides broken = whipsaw) -> smaller / no trade
            if self.p['sw_opp_mult'] <= 0:
                return None
            lots = max(0.01, math.floor(lots * self.p['sw_opp_mult'] / 0.01 + 1e-9) * 0.01)
        if self.p['stk_mult'] < 1.0 and tag in self.p['stk_tags'] and \
                any(q.tag == 'R' and q.buy == buy for q in self.pos):
            # stacking guard (track B 14): a rescued scalp basket is open the same way -> smaller / no new trade
            if self.p['stk_mult'] <= 0:
                return None
            lots = max(0.01, math.floor(lots * self.p['stk_mult'] / 0.01 + 1e-9) * 0.01)
        if self.p['hm_on'] and tag not in ('R', 'RL', 'H'):
            # health monitor: the engine's last hm_n results (per 0.01) far below its own history -> smaller size
            if self.hm_state(self._family(tag)):
                lots = max(0.01, math.floor(lots * self.p['hm_mult'] / 0.01 + 1e-9) * 0.01)
        if self.p['brain_n'] > 0 and tag not in ('R', 'RL'):
            m = self.brain_mult(tag)
            if m <= 0:
                return None              # brain_low = 0: this engine is in a losing run -> skip the trade
            if m != 1.0:
                lots = max(0.01, math.floor(lots * m / 0.01 + 1e-9) * 0.01)
        if self.p['ec_fast'] > 0 and tag not in ('R', 'RL', 'H'):
            # equity-curve filter: the engine's own curve (per 0.01) below its slow average -> smaller size
            cv = getattr(self, 'ec_curve', {}).get(self._family(tag))
            if cv and len(cv) >= self.p['ec_slow']:
                fast = sum(list(cv)[-self.p['ec_fast']:]) / self.p['ec_fast']
                slow = sum(cv) / len(cv)
                if fast < slow:
                    lots = max(0.01, math.floor(lots * self.p['ec_low'] / 0.01 + 1e-9) * 0.01)
        if self.p['rb_mult'] != 1.0 and tag not in ('R', 'RL', 'H'):
            # rebound sizing: the engine's last closed trade lost -> its next trade is rb_mult x size
            fam = self._family(tag)
            if fam in self.p['rb_fams'] and self.rb_last.get(fam, 0.0) < 0:
                lots = max(0.01, math.floor(lots * self.p['rb_mult'] / 0.01 + 1e-9) * 0.01)
        self.nid += 1
        self.balance -= self._comm(lots)
        x = Pos(self.nid, tag, buy, lots, price, sl, tp, t, atr_e, parent)
        self.pos.append(x)
        return x

    def partial_close(self, x, price, t, frac=None):
        """close sc_part_frac of a scalp original at price; the rest keeps its target (stats normalised to the full lot)"""
        x.pdone = True
        full = x.lots
        lp = full * (self.p['sc_part_frac'] if frac is None else frac)
        if self.p['fixed_lot'] <= 0:
            lp = math.floor(lp / 0.01 + 1e-9) * 0.01
            if lp < 0.01 or full - lp < 0.01 - 1e-9:
                return
        cs = self.p['contract']
        g = ((price - x.op) if x.buy else (x.op - price)) * lp * cs
        self.balance += g - self._comm(lp)
        x.lots0 = full
        x.lots = full - lp
        x.nlots = full
        self.trades.append(Trade(x.id, x.tag, x.buy, full, x.op, price, x.t_open, t,
                                 g - 2 * self._comm(lp), 'part', x.atr_e, x.parent, x.mae, x.mfe))

    def close_pos(self, x, price, t, why):
        cs = self.p['contract']
        g = ((price - x.op) if x.buy else (x.op - price)) * x.lots * cs
        self.balance += g - self._comm(x.lots)
        self.pos.remove(x)
        self.peak = max(self.peak, self.balance)
        if why == 'sl' and x.tag in ('S1', 'S4', 'S5', 'S6', 'R'):
            self.sc_stop_day = int(t) // 86400
        if x.tag == 'AF' and g < 0:
            self.af_loss_day = int(t) // 86400
        if x.tag == 'AF' and why == 'sl' and not getattr(x, 'af_re', False):
            self.af_re = [int(t) // 86400, 1 if x.buy else -1, t, False]   # track A 19
        if why == 'sl' and x.tag != 'H':
            for h in self.pos:
                if h.tag == 'H' and h.parent == x.id:
                    h.psl = True
        if self.p['rb_mult'] != 1.0 and x.tag not in ('R', 'RL', 'H'):
            fam = self._family(x.tag)
            if fam == 'SC':
                self.rb_last[fam] = g + sum(t_.net for t_ in self.trades[-3:] if t_.parent == x.id)
            else:
                self.rb_last[fam] = g
        if x.tag == 'X1' and why == 'sl' and self.p['sw_rearm_k'] > 0 and hasattr(x, 'swlv') and not getattr(x, 'rearmed', False):
            self.sw_rearm = (1 if x.buy else -1, x.swlv, self.sw_k + self.p['sw_rearm_k'])
        if x.tag == 'L1' and why == 'sl':
            self.ldn_stop = (x.t_open // 86400, 1 if x.buy else -1)
        if self.p['ec_fast'] > 0 and x.tag not in ('H',):
            import collections as _c
            if not hasattr(self, 'ec_curve'):
                self.ec_curve, self.ec_eq = {}, {}
            fam = self._family(x.tag)
            self.ec_eq[fam] = self.ec_eq.get(fam, 0.0) + (g - 2 * self._comm(x.lots)) / x.lots * 0.01
            self.ec_curve.setdefault(fam, _c.deque(maxlen=self.p['ec_slow'])).append(self.ec_eq[fam])
        if self.p['hm_on']:
            self.hm_hist.setdefault(self._family(x.tag), []).append((g - 2 * self._comm(x.lots)) / x.lots * 0.01)
        if self.p['brain_n'] > 0:
            import collections as _c
            fam = self._family(x.tag)
            if fam not in self.brain:
                self.brain[fam] = _c.deque(maxlen=self.p['brain_n'])
            self.brain[fam].append((g - 2 * self._comm(x.lots)) / x.lots * 0.01)
        if self.p['rev_on_sl'] and x.tag in ('S1', 'S4', 'S5', 'S6') and why == 'sl' and not self.locked:
            # the scalp group was run over: ride the move it lost to (engine X management: BE + far target)
            P = self.p
            d = -1 if x.buy else 1
            sld = price * P['sw_sl_pct'] / 100.0
            lot = self.equity(price, price) * P['rev_risk_pct'] / 100.0 / (sld * P['contract'])
            lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
            self.open_pos('X1', d == 1, lot, price, round(price - d * sld, 2),
                          round(price + d * price * P['rev_tp_pct'] / 100.0, 2), t, sld)
        if self.p['sc_dir_after_sl'] and x.tag in ('S1', 'S4', 'S5', 'S6') and why in ('sl', 'time', 'emergency') and g < 0:
            self.sc_stop_dir = (t // 86400, -1 if x.buy else 1)
        if self.p['sc_day_max_sl'] > 0 and x.tag in ('S1', 'S4', 'S5', 'S6') and why in ('sl', 'time', 'emergency') and g < 0:
            dk = t // 86400
            self.sc_sl_day = (dk, (self.sc_sl_day[1] + 1) if getattr(self, 'sc_sl_day', (None, 0))[0] == dk else 1)
        if self.p['sc_pause_h'] > 0 and x.tag in ('S1', 'S4', 'S5', 'S6', 'R') and why in ('sl', 'time') \
                and g < 0:
            self.sc_pause_until = max(self.sc_pause_until, t + self.p['sc_pause_h'] * 3600)
        self.trades.append(Trade(x.id, x.tag, x.buy, x.nlots or x.lots, x.op, price, x.t_open, t,
                                 g - 2 * self._comm(x.lots), why, x.atr_e, x.parent, x.mae, x.mfe))

    # ------------------------------------------------------------------ main loop
    def run(self):
        P = self.p
        m1 = self.m1
        self.balance = P['deposit']
        self.pos, self.pend, self.trades = [], [], []
        self.nid = 0
        self.day = None
        self.day_start = self.balance
        self.locked = False
        self.last_break = -10**12
        self.ldn_day = None
        self.night_day = None
        self.sw_pend = []
        self.sw_k = -1
        self.sw2_pend = []
        self.brain = {}
        self.rh_done = set()
        self.tp_e = None
        self.rb_last = {}
        self.hm_hist = {}
        self.hm_flag = {}
        self.rh_on = any(P['rh_%s_at' % f] > 0 for f in ('sc', 'l1', 'x1', 'n1'))
        self.sc_pause_until = 0
        self.lock_day = None
        self.lock_peak = 0.0
        self.lock_hit = None
        self.sw2_k = -1
        self.gap_tick = False
        self.ldn_stop = None      # (day, dir) of today's stopped London trade
        self.ldn_second = None
        self.peak = self.balance
        self.month = None
        self.withdrawn = 0.0
        self.withdrawals = []
        self.month_start = self.balance
        self.k_loaded = -1
        last_k = -1
        self.eq_curve = []
        bo, bh, bl, bc = m1['bo'], m1['bh'], m1['bl'], m1['bc']
        ao, ah, al, ac = m1['ao'], m1['ah'], m1['al'], m1['ac']
        if self.p['spread_mult'] != 1.0:     # track B 24: cost stress test (ask = bid + spread x mult)
            k = self.p['spread_mult']
            ao = bo + (ao - bo) * k; ah = bh + (ah - bh) * k; al = bl + (al - bl) * k; ac = bc + (ac - bc) * k
        T = m1['t']
        for j in range(len(T)):
            k = self.m5_of_m1[j]
            if bc[j] >= bo[j]:
                path = ((bo[j], ao[j]), (bl[j], al[j]), (bh[j], ah[j]), (bc[j], ac[j]))
            else:
                path = ((bo[j], ao[j]), (bh[j], ah[j]), (bl[j], al[j]), (bc[j], ac[j]))
            t = int(T[j])
            for pi, (bid, ask) in enumerate(path):
                tt = t + pi * 15
                self.broker(bid, ask, tt, gap=(pi == 0))
                self.gap_tick = (pi == 0)
                newbar = (pi == 0 and k != last_k)
                self.on_tick(bid, ask, tt, k, newbar)
                if newbar:
                    last_k = k
            if j + 1 == len(T) or (T[j + 1] // 86400 != T[j] // 86400):
                self.eq_curve.append((t, self.balance, self.equity(bc[j], ac[j])))
        # close what is left at the last price
        for x in list(self.pos):
            self.close_pos(x, bc[-1] if x.buy else ac[-1], int(T[-1]), 'end')
        return self.trades

    # broker side: limit fills, stop and target hits
    def broker(self, bid, ask, t, gap):
        for o in list(self.pend):
            hit = (ask <= o.px) if o.buy else (bid >= o.px)
            if hit:
                fill = o.px
                self.pend.remove(o)
                self.open_pos(o.tag, o.buy, o.lots, fill, o.sl, o.tp, t,
                              abs(fill - o.sl) / self.p['sl_atr'])
        for x in list(self.pos):
            px = bid if x.buy else ask
            adv = (x.op - px) if x.buy else (px - x.op)
            fav = -adv
            x.mae = max(x.mae, adv)
            x.mfe = max(x.mfe, fav)
            if self.p['sc_part_atr'] > 0 and x.tag in ('S1', 'S4', 'S5', 'S6') and not getattr(x, 'pdone', False) \
                    and x.atr_e > 0 and fav >= self.p['sc_part_atr'] * x.atr_e:
                self.partial_close(x, x.op + (1 if x.buy else -1) * self.p['sc_part_atr'] * x.atr_e, t)
            if x.buy:
                if x.sl > 0 and bid <= x.sl:
                    self.close_pos(x, bid if gap else x.sl, t, 'sl')
                elif x.tp > 0 and bid >= x.tp:
                    self.close_pos(x, bid if gap else x.tp, t, 'tp')
            else:
                if x.sl > 0 and ask >= x.sl:
                    self.close_pos(x, ask if gap else x.sl, t, 'sl')
                elif x.tp > 0 and ask <= x.tp:
                    self.close_pos(x, ask if gap else x.tp, t, 'tp')

    def on_tick(self, bid, ask, t, k, newbar):
        P = self.p
        if P['use_gap']:
            self.manage_gap(bid, ask, t)
        # ---- UpdateDay
        mo = dt.datetime.utcfromtimestamp(t).month
        if mo != self.month:
            # monthly withdrawal: take a share of last month's profit out of the account
            if self.month is not None and P['withdraw_pct'] > 0 and not self.pos:
                prof = self.balance - self.month_start
                if prof > 0:
                    w = prof * P['withdraw_pct'] / 100.0
                    self.balance -= w
                    self.withdrawn += w
                    self.withdrawals.append((t, w))
                self.peak = self.balance
            self.month = mo
            self.month_start = self.balance
        day = t // 86400
        if day != self.day:
            self.day = day
            self.day_start = self.balance
            wk = (day + 3) // 7                     # Monday-based week
            if wk != getattr(self, 'wk', None):
                self.wk = wk
                self.wk_start = self.balance
            self.locked = False
        elif P['daily_loss_pct'] > 0 and not self.locked and \
                self.day_start - self.balance >= self.day_start * P['daily_loss_pct'] / 100.0:
            self.locked = True
        if P['use_afade']:
            self.manage_afade(bid, ask, t)
        if P['use_mturn']:
            self.manage_mturn(bid, ask, t)
        if P['use_night']:
            self.manage_night(bid, ask, t)
        if P['sc_fri_close_h'] > 0 and (t // 86400 + 3) % 7 == 4 and (t % 86400) // 3600 >= P['sc_fri_close_h']:
            for x in list(self.pos):
                if x.tag in ('S1', 'S4', 'S5', 'S6', 'R'):
                    self.close_pos(x, bid if x.buy else ask, t, 'fri')
        if P['lock_trigger_pct'] > 0:
            # profit-lock floor: once today's result reaches the trigger, never let it fall below
            # lock_keep x its best level - close the scalp baskets (or everything) and stop scalping today
            d0 = t // 86400
            if self.lock_day != d0:
                self.lock_day, self.lock_peak = d0, 0.0
            fl = sum(((bid - x.op) if x.buy else (x.op - ask)) * x.lots * P['contract'] for x in self.pos)
            today = (self.balance - self.day_start) + fl
            self.lock_peak = max(self.lock_peak, today)
            if self.lock_peak >= self.day_start * P['lock_trigger_pct'] / 100.0 and today < self.lock_peak * P['lock_keep']:
                tags = None if P['lock_all'] else ('S1', 'S4', 'S5', 'S6', 'R')
                for x in list(self.pos):
                    if tags is None or x.tag in tags:
                        self.close_pos(x, bid if x.buy else ask, t, 'lock')
                self.lock_hit = d0
                self.sc_pause_until = max(self.sc_pause_until, (d0 + 1) * 86400)
        if P['harvest'] and self.pos:
            # day basket: if today's closed profit (London, night, scalps...) already pays for the stuck
            # scalp baskets, close those baskets now and keep the rest of the day's profit
            sc = [x for x in self.pos if x.tag in ('S1', 'S4', 'S5', 'S6', 'R')]
            trig = any(x.tag == 'R' for x in sc)
            if P['harvest_adv_atr'] > 0:      # or: a scalp original already this far against us (leg blocked or not)
                trig = trig or any(((x.op - bid) if x.buy else (ask - x.op)) >= P['harvest_adv_atr'] * x.atr_e
                                   for x in sc if x.tag != 'R')
            if sc and (not P['harvest_need_leg'] or trig):
                fl = sum(((bid - x.op) if x.buy else (x.op - ask)) * x.lots * P['contract'] for x in sc)
                if fl < 0 and (self.balance - self.day_start) + fl >= self.day_start * P['harvest_min_pct'] / 100.0:
                    for x in list(sc):
                        self.close_pos(x, bid if x.buy else ask, t, 'harvest')
        if P['use_swing']:
            self.manage_swing(bid, ask, t)
        if P['use_sw2']:
            self.manage_swing(bid, ask, t, second=True)
        if P['use_x3']:
            self.manage_x3(bid, ask, t)
        if P['use_pny']:
            self.manage_pny(bid, ask, t)
        if P['use_nr7']:
            self.manage_nr7(bid, ask, t)
        if P['use_ib']:
            self.manage_ib(bid, ask, t)
        if P['use_hi']:
            self.manage_hi(bid, ask, t)
        if P['use_ev']:
            self.manage_ev(bid, ask, t)
        if P['use_hp']:
            self.manage_hp(bid, ask, t)
        if P['use_tk']:
            self.manage_tk(bid, ask, t)
        if P['use_rt']:
            self.manage_rt(bid, ask, t)
        if P['use_dp']:
            self.manage_dp(bid, ask, t)
        if P['use_mp']:
            self.manage_mp(bid, ask, t)
        if P['use_p2']:
            self.manage_p2(bid, ask, t)
        if P['use_ws']:
            self.manage_ws(bid, ask, t)
        if P['use_fb']:
            self.manage_fb(bid, ask, t)
        if P['use_t3']:
            self.manage_t3(bid, ask, t)
        if P['use_r2']:
            self.manage_r2(bid, ask, t)
        if P['use_y5']:
            self.manage_y5(bid, ask, t)
        if P['use_am']:
            self.manage_am(bid, ask, t)
        if P['use_vb']:
            self.manage_vb(bid, ask, t)
        if P['use_a2']:
            self.manage_a2(bid, ask, t)
        if P['use_a4']:
            self.manage_a4(bid, ask, t)
        if P['use_mf']:
            self.manage_mf(bid, ask, t)
        if P['use_n2']:
            self.manage_n2(bid, ask, t)
        if P['use_wt']:
            self.manage_wt(bid, ask, t)
        if P['use_qb']:
            self.manage_qb(bid, ask, t)
        if P['use_rn']:
            self.manage_rn(bid, ask, t)
        if P['use_sq']:
            self.manage_sq(bid, ask, t)
        if P['use_usd']:
            self.manage_usd(bid, ask, t)
        if P['use_bigrev']:
            self.manage_bigrev(bid, ask, t)
        if P['use_wkr']:
            self.manage_wkr(bid, ask, t)
        if P['use_dch']:
            self.manage_dch(bid, ask, t)
        if P['use_lnf']:
            self.manage_lnf(bid, ask, t)
        if P['use_nyb']:
            self.manage_nyb(bid, ask, t)
        if self.pos:
            # ---- emergency
            if P['emergency_float_pct'] > 0:
                eq = self.equity(bid, ask)
                fl = eq - self.balance
                if eq > 0 and fl < 0 and -fl / eq * 100 >= P['emergency_float_pct']:
                    for x in list(self.pos):
                        self.close_pos(x, bid if x.buy else ask, t, 'emergency')
                    self.locked = True
            # ---- break-even exit after N bars (idea from the ALLYLLA bot): an old trade that is
            # ---- back at or above its entry is closed instead of being left to run
            if P['be_after_bars'] > 0:
                has_leg = {y.parent for y in self.pos if y.tag == 'R'}
                for x in list(self.pos):
                    if x.tag not in ('S1', 'S4', 'S5') or t - x.t_open < P['be_after_bars'] * self.bs:
                        continue
                    if P['be_scope'] == 'orig' and x.id in has_leg:
                        continue
                    pnl = (bid - x.op) if x.buy else (x.op - ask)
                    if pnl >= 0:
                        self.close_pos(x, bid if x.buy else ask, t, 'be_time')
            # ---- time stop (not B1)
            for x in list(self.pos):
                if x.tag not in ('B1', 'L1', 'T1', 'N1', 'X1', 'X2', 'X3', 'RL', 'H', 'G1', 'AF', 'MT', 'TP', 'PN', 'N7', 'UD', 'BR', 'WR', 'DC', 'LF', 'NB', 'IB', 'HI', 'SQ', 'EV', 'HP', 'TK', 'RT', 'DP', 'MP', 'P2', 'WS', 'FB', 'T3', 'R2', 'Y5', 'AM', 'VB', 'A2', 'A4', 'MF', 'N2', 'WT', 'QB', 'RN') and t - x.t_open >= P['time_stop_bars'] * self.bs:
                    if P['rr_hold_bars'] > 0 and getattr(x, 'runner', False) and t - x.t_open < P['rr_hold_bars'] * self.bs:
                        continue                  # track A 17: the runner leg gets its own time limit
                    if P['sc_half_bars'] > 0 and x.tag in ('S1', 'S4', 'S5', 'S6'):
                        # track A 16: losing original without a recovery leg -> close part, rest waits for entry
                        pnl = (bid - x.op) if x.buy else (x.op - ask)
                        if getattr(x, 'shh', False):
                            if t - x.t_open < (P['time_stop_bars'] + P['sc_half_bars']) * self.bs:
                                continue
                        elif pnl < 0 and not any(y.tag == 'R' and y.parent == x.id for y in self.pos):
                            self.partial_close(x, bid if x.buy else ask, t, P['sc_half_frac'])
                            x.shh = True
                            x.tp = x.op
                            continue
                    self.close_pos(x, bid if x.buy else ask, t, 'time')
            # ---- engine L closes at its hour
            if P['use_ldn'] and P['ldn_rec_at'] > 0:
                ids = {y.id for y in self.pos}
                for x in list(self.pos):
                    if x.tag == 'RL' and x.parent not in ids:
                        self.close_pos(x, bid if x.buy else ask, t, 'orphan')
                if not self.locked:
                    for x in list(self.pos):
                        if x.tag != 'L1' or any(y.tag == 'RL' and y.parent == x.id for y in self.pos):
                            continue
                        adv = (x.op - bid) if x.buy else (ask - x.op)
                        if adv < P['ldn_rec_at'] * x.atr_e:
                            continue
                        lot = max(0.01, math.floor(x.lots * P['ldn_rec_mult'] / 0.01 + 1e-9) * 0.01)
                        px = ask if x.buy else bid
                        avg = (x.op * x.lots + px * lot) / (x.lots + lot)
                        tp = round(avg + P['ldn_rec_tp'] * x.atr_e if x.buy else avg - P['ldn_rec_tp'] * x.atr_e, 2)
                        if (x.buy and tp <= bid) or (not x.buy and tp >= ask):
                            continue
                        self.open_pos('RL', x.buy, lot, px, x.sl, tp, t, x.atr_e, parent=x.id)
                        x.tp = tp
            if P['use_ldn']:
                for x in list(self.pos):
                    if x.tag == 'L1' and ((t % 86400) // 3600 >= P['ldn_close'] or x.t_open // 86400 < t // 86400):
                        if P['ldn_half_h'] > 0:
                            # losing at the close hour: close part now, the rest waits for entry (or the deadline)
                            due = x.t_open - x.t_open % 86400 + P['ldn_close'] * 3600
                            pnl = (bid - x.op) if x.buy else (x.op - ask)
                            if pnl < 0 and t < due + P['ldn_half_h'] * 3600:
                                if not getattr(x, 'pdone', False):
                                    self.partial_close(x, bid if x.buy else ask, t, P['ldn_half_frac'])
                                    x.pdone = True
                                    x.tp = x.op
                                continue
                        if P['ldn_hold_h'] > 0:
                            due = x.t_open - x.t_open % 86400 + P['ldn_close'] * 3600
                            pnl = (bid - x.op) if x.buy else (x.op - ask)
                            if pnl < P['ldn_hold_lock'] * x.atr_e and t < due + P['ldn_hold_h'] * 3600:
                                continue
                        self.close_pos(x, bid if x.buy else ask, t, 'ldn_close')
            # ---- London stop tighten after progress (track A 21)
            if P['use_ldn'] and P['ldn_tight_at'] > 0:
                for x in self.pos:
                    if x.tag == 'L1' and x.mfe >= P['ldn_tight_at'] * x.atr_e:
                        ns = x.op - (P['ldn_tight_sl'] * x.atr_e if x.buy else -P['ldn_tight_sl'] * x.atr_e)
                        if (x.buy and ns > x.sl) or (not x.buy and ns < x.sl):
                            x.sl = round(ns, 2)
            # ---- London break-even
            if P['use_ldn'] and P['ldn_be_at'] > 0:
                for x in self.pos:
                    if x.tag == 'L1' and x.mfe >= P['ldn_be_at'] * x.atr_e:
                        lock = x.op + (P['ldn_be_lock'] * x.atr_e if x.buy else -P['ldn_be_lock'] * x.atr_e)
                        if (x.buy and lock > x.sl) or (not x.buy and lock < x.sl):
                            x.sl = round(lock, 2)
            # ---- B1 trailing (atr from the last loaded bar)
            if P['use_b1'] and self.k_loaded > 0:
                a = self.atr[self.k_loaded - 1]
                for x in self.pos:
                    if x.tag != 'B1':
                        continue
                    cur = bid if x.buy else ask
                    prof = (cur - x.op) if x.buy else (x.op - cur)
                    if prof < P['b_trail_start'] * a:
                        continue
                    want = round(cur - P['b_trail_atr'] * a if x.buy else cur + P['b_trail_atr'] * a, 2)
                    if x.buy and want > x.sl + 0.01:
                        x.sl = want
                    elif not x.buy and want < x.sl - 0.01:
                        x.sl = want
            # ---- recovery
            self.manage_recovery(bid, ask, t)
            if self.rh_on:
                self.manage_rescue(bid, ask, t)
        # ---- pendings
        if self.pend:
            hh = (int(t) % 86400) // 3600
            shut = self.locked or self.is_holiday(t) or not (self.in_window(t) or P['s6_asia'][0] <= hh < P['s6_asia'][1])
            for o in list(self.pend):
                if shut or t - o.t_setup >= max(1, P['limit_wait_bars']) * self.bs:
                    self.pend.remove(o)
        if P['use_ldn'] and P['ldn_stop_entry'] and k >= 600 and not self.locked and not self.is_holiday(t):
            self.check_london(bid, ask, t, k, tick=True)
        if newbar:
            self.new_bar(bid, ask, t, k)

    def manage_recovery(self, bid, ask, t):
        P = self.p
        if P['recover_at_atr'] <= 0:
            return
        ids = {x.id for x in self.pos}
        for x in list(self.pos):
            if x.tag == 'R' and x.parent not in ids:
                if getattr(x, 'rr_avg', None) is not None and not getattr(x, 'runner', False):
                    d = 1 if x.buy else -1
                    px_ = bid if x.buy else ask
                    if (px_ - x.rr_avg) * d >= -0.05 * x.atr_e:
                        x.runner = True
                        x.sl = round(x.rr_avg - d * P['rr_sl_atr'] * x.atr_e, 2)
                        x.tp = round(x.rr_target, 2)
                        if P['rr_trail_atr'] > 0 and not P['rr_trail_keep_tp']:
                            x.tp = 0.0               # track A 18: trailing runner, no fixed target
                        continue
                if getattr(x, 'runner', False):
                    if P['rr_trail_atr'] > 0:
                        d = 1 if x.buy else -1
                        px_ = bid if x.buy else ask
                        if (px_ - x.rr_avg) * d >= P['rr_trail_start'] * x.atr_e:
                            ns = round(px_ - d * P['rr_trail_atr'] * x.atr_e, 2)
                            if (ns - x.sl) * d > 0:
                                x.sl = ns
                    continue
                self.close_pos(x, bid if x.buy else ask, t, 'orphan')
        if P['rec_leg_cut_atr'] > 0:
            # track A 23: price far against the original -> close its recovery leg(s), keep the original
            byid = {x.id: x for x in self.pos}
            for y in list(self.pos):
                if y.tag == 'R' and y.parent in byid and not getattr(y, 'runner', False):
                    x = byid[y.parent]
                    adv = (x.op - bid) if x.buy else (ask - x.op)
                    if adv >= P['rec_leg_cut_atr'] * x.atr_e:
                        x.leg_cut = True
                        self.close_pos(y, bid if y.buy else ask, t, 'leg_cut')
        if self.locked:
            return
        if P['recover_hours_only'] and not self.in_window(t):
            return
        if P['recover_spike_guard'] and self.k_loaded > 0 and self.spike_now(self.k_loaded):
            return
        for x in list(self.pos):
            if x.tag in ('R', 'B1', 'L1', 'T1', 'N1', 'X1', 'X2', 'X3', 'RL', 'H', 'G1', 'AF', 'MT', 'TP', 'PN', 'N7', 'UD', 'BR', 'WR', 'DC', 'LF', 'NB', 'IB', 'HI', 'SQ', 'EV', 'HP', 'TK', 'RT', 'DP', 'MP', 'P2', 'WS', 'FB', 'T3', 'R2', 'Y5', 'AM', 'VB', 'A2', 'A4', 'MF', 'N2', 'WT', 'QB', 'RN'):
                continue
            legs = [y for y in self.pos if y.tag == 'R' and y.parent == x.id]
            if len(legs) >= P['rec_max_legs'] or getattr(x, 'leg_cut', False):
                continue
            if x.sl <= 0 or (x.buy and x.sl >= x.op) or (not x.buy and x.sl <= x.op):
                continue
            a = x.atr_e
            ref = legs[-1].op if legs else x.op
            adverse = (ref - bid) if x.buy else (ask - ref)
            if adverse < P['recover_at_atr'] * a:
                continue
            if P['rec_sr'] and not self.at_level(x.buy, bid, ask, t, a, ref):
                continue
            if P['rec_confirm'] and self.k_loaded > 0:
                kb = self.k_loaded - 1           # track A 22: last closed M5 candle must bounce the basket's way
                body = (self.b5['c'][kb] - self.b5['o'][kb]) * (1 if x.buy else -1)
                if body <= P['rec_confirm_body'] * a:
                    continue
            lot = max(0.01, min(math.floor(getattr(x, 'lots0', x.lots) * P['recover_lot_mult'] / 0.01 + 1e-9) * 0.01, P['max_lot']))
            px = ask if x.buy else bid
            eq = self.equity(bid, ask)
            m = lot * P['contract'] * px / P['leverage']
            if m > (eq - self.used_margin(px)) * P['max_margin_pct'] / 100.0:
                continue
            avg = (x.op * x.lots + sum(y.op * y.lots for y in legs) + px * lot) / (x.lots + sum(y.lots for y in legs) + lot)
            tp = round(avg + P['recover_tp_atr'] * a if x.buy else avg - P['recover_tp_atr'] * a, 2)
            if x.buy and tp - bid <= 0:
                continue
            if not x.buy and ask - tp <= 0:
                continue
            gsl = x.sl
            if P['group_stop_atr'] > 0:
                c = round(px - P['group_stop_atr'] * a if x.buy else px + P['group_stop_atr'] * a, 2)
                if (x.buy and c > x.sl and bid - c > 0.01) or (not x.buy and c < x.sl and c - ask > 0.01):
                    gsl = c
            if P['max_open_risk_pct'] > 0:
                add = ((px - gsl) if x.buy else (gsl - px)) * lot * P['contract']
                if add > 0 and eq > 0 and self.open_risk_pct(bid, ask) + add / eq * 100 > P['max_open_risk_pct']:
                    continue
            self.open_pos('R', x.buy, lot, px, gsl, 0.0 if P['rec_runner'] else tp, t, a, parent=x.id)
            if P['rec_runner'] and self.pos and self.pos[-1].tag == 'R' and self.pos[-1].parent == x.id:
                lg = self.pos[-1]
                lg.rr_avg = tp
                lg.rr_target = x.op + (1 if x.buy else -1) * P['rr_tp_atr'] * a
            x.tp = tp
            x.sl = gsl
            for y in legs:
                y.tp = tp

    def manage_rescue(self, bid, ask, t):
        """RESCUE layer: when a trade of an engine is rh_<fam>_at units against it, open an opposite
        trade 'H' (rides the move that hurts the parent). Units: SC = entry ATR, L1 = Asian range,
        X1/N1 = % of price. H stop = rh_sl units back (price returning = parent recovering), target =
        the parent's stop (rh_tp=0) or rh_tp units. H is closed when the parent closes, unless rh_keep
        and the parent was stopped: then H runs on with its stop at break-even + lock."""
        P = self.p
        ids = {x.id: x for x in self.pos}
        for h in [x for x in self.pos if x.tag == 'H']:
            if h.parent in ids:
                continue
            if getattr(h, 'free', False):
                continue
            px = bid if h.buy else ask
            pnl = (px - h.op) if h.buy else (h.op - px)
            if P['rh_keep'] and getattr(h, 'psl', False) and pnl > 0:
                h.free = True
                d = 1 if h.buy else -1
                ns = round(h.op + d * P['rh_keep_lock'] * h.atr_e, 2)
                if (ns - h.sl) * d > 0 and (px - ns) * d > 0:
                    h.sl = ns
                continue
            self.close_pos(h, px, t, 'rh_orphan')
        if self.locked:
            return
        for x in list(self.pos):
            tg = x.tag
            fam = 'sc' if tg in ('S1', 'S4', 'S5', 'S6') else 'l1' if tg == 'L1' else 'x1' if tg == 'X1' \
                else 'n1' if tg == 'N1' else None
            if fam is None or x.id in self.rh_done:
                continue
            at = P['rh_%s_at' % fam]
            if at <= 0:
                continue
            u = x.atr_e if fam in ('sc', 'l1') else x.op / 100.0
            adv = (x.op - bid) if x.buy else (ask - x.op)
            if adv < at * u:
                continue
            self.rh_done.add(x.id)
            lots = x.lots + sum(y.lots for y in self.pos if y.tag == 'R' and y.parent == x.id)
            lot = math.floor(lots * P['rh_%s_mult' % fam] / 0.01 + 1e-9) * 0.01
            if lot < 0.01:
                continue
            d = -1 if x.buy else 1
            if P['rh_trend'] or P['rh_adx'] > 0:
                j = np.searchsorted(self.h1t, t, side='right') - 2
                if P['rh_trend'] and d * (self.h1e50[j] - self.h1e200[j]) <= 0:
                    continue
                if P['rh_adx'] > 0 and self.k_loaded > 0 and self.adx[self.k_loaded - 1] < P['rh_adx']:
                    continue
            px = ask if d == 1 else bid
            sl = round(px - d * P['rh_%s_sl' % fam] * u, 2)
            tpu = P['rh_%s_tp' % fam]
            if tpu > 0:
                tp = round(px + d * tpu * u, 2)
            elif x.sl > 0:
                tp = x.sl
            else:
                tp = 0.0
            if tp and (tp - px) * d <= 0:
                continue
            h = self.open_pos('H', d == 1, lot, px, sl, tp, t, u, parent=x.id)
            if h is not None:
                h.fam = fam

    def at_level(self, buy, bid, ask, t, a, op):
        """Signal-based averaging: add the recovery leg only when price stands at a support (buy) /
        resistance (sell): previous day low/high ('d'), lowest/highest H1 low/high of the last
        rec_sr_n closed H1 bars ('h'), or a round number ('r'). Optional rejection candle on M5."""
        P = self.p
        px = bid if buy else ask
        tol = P['rec_sr_tol'] * a
        lv = []
        if 'd' in P['rec_sr']:
            j = np.searchsorted(self.d1t, t, side='right') - 2
            if j >= 0:
                lv.append(self.d1l[j] if buy else self.d1h[j])
        if 'h' in P['rec_sr']:
            j = np.searchsorted(self.h1t, t, side='right') - 2
            if j >= P['rec_sr_n']:
                w = slice(j - P['rec_sr_n'] + 1, j + 1)
                lv.append(self.h1['l'][w].min() if buy else self.h1['h'][w].max())
        if 'r' in P['rec_sr']:
            R = P['rec_sr_round']
            lv.append(round(px / R) * R)
        ok = any(abs(px - L) <= tol and ((L < op) if buy else (L > op)) for L in lv)
        if ok and P['rec_sr_reject'] and self.k_loaded > 0:
            k = self.k_loaded - 1
            o5, h5, l5, c5 = self.b5['o'][k], self.b5['h'][k], self.b5['l'][k], self.b5['c'][k]
            body = abs(c5 - o5)
            ok = (c5 > o5 and min(o5, c5) - l5 > body) if buy else (c5 < o5 and h5 - max(o5, c5) > body)
        return ok

    def new_bar(self, bid, ask, t, k):
        P = self.p
        if k < 600:
            return
        self.k_loaded = k
        a = self.atr[k - 1]
        if not a > 0:
            return
        if P['use_tpull'] and int(self.b5['t'][k]) % 3600 == 0:
            self.check_tpull(bid, ask, t)
        if P['use_trend'] and int(self.b5['t'][k]) % 3600 == 0:
            self.check_trend(bid, ask, t)
        sig_t = int(self.b5['t'][k - 1])
        sh = dt.datetime.utcfromtimestamp(sig_t).hour
        asia = P['s6_asia'][0] <= sh < P['s6_asia'][1]
        if (sh < P['start_hour'] or sh > P['end_hour']) and not asia:
            return
        now = dt.datetime.utcfromtimestamp(t)
        if P['friday_filter'] and now.weekday() == 4 and now.hour >= P['friday_stop_hour']:
            return
        if self.locked or self.is_holiday(t):
            return
        h5, l5, c5 = self.b5['h'], self.b5['l'], self.b5['c']
        # ---- engine B
        if P['use_b1'] and sum(1 for x in self.pos if x.tag == 'B1') < P['b_max_pos']:
            cooled = (self.b5['t'][k] - self.last_break) >= P['b_cooldown'] * self.bs
            if cooled:
                avg = self.atr_avg50[k]
                d = 0
                bmin = c5[k - 1] * P['b_atr_min_pct'] / 100 if P['b_atr_min_pct'] > 0 else P['b_atr_min']
                if avg > 0 and a >= P['b_spike_min'] * avg and a >= bmin:
                    n = P['b_lookback']
                    hh = h5[k - 1 - n:k - 1].max()
                    ll = l5[k - 1 - n:k - 1].min()
                    if c5[k - 1] > hh:
                        d = 1
                    elif c5[k - 1] < ll:
                        d = -1
                if d != 0 and (ask - bid) <= P['max_spread_atr'] * a:
                    entry = ask if d == 1 else bid
                    sld = P['b_sl_atr'] * a
                    lot = self.calc_lot(entry, sld, bid, ask) * P['b_lot_mult']
                    lot = max(0.01, math.floor(lot / 0.01 + 1e-9) * 0.01)
                    sl = round(entry - sld if d == 1 else entry + sld, 2)
                    tp = round(entry + P['b_tp_atr'] * a if d == 1 else entry - P['b_tp_atr'] * a, 2)
                    self.open_pos('B1', d == 1, lot, entry, sl, tp, t, a)
                    self.last_break = self.b5['t'][k]
        # ---- position gate
        # ---- engine L
        if P['use_ldn'] and not P['ldn_stop_entry']:
            self.check_london(bid, ask, t, k)
        orig = sum(1 for x in self.pos if x.tag not in ('R', 'B1', 'L1', 'T1', 'N1', 'X1', 'X2', 'X3', 'RL', 'H', 'G1', 'AF', 'MT', 'TP', 'PN', 'N7', 'UD', 'BR', 'WR', 'DC', 'LF', 'NB', 'IB', 'HI', 'SQ', 'EV', 'HP', 'TK', 'RT', 'DP', 'MP', 'P2', 'WS', 'FB', 'T3', 'R2', 'Y5', 'AM', 'VB', 'A2', 'A4', 'MF', 'N2', 'WT', 'QB', 'RN'))
        if orig + len(self.pend) >= P['max_positions']:
            return
        if P['sc_block_leg'] > 0 and sum(1 for x in self.pos if x.tag == 'R') >= P['sc_block_leg']:
            return                        # a rescued group is still open: no new scalp original
        if not (P['scalp_from'] <= sh < P['scalp_to']) or sh in P['scalp_block']:
            return
        if P['sc_day_max_sl'] > 0 and getattr(self, 'sc_sl_day', (None, 0))[0] == t // 86400 and self.sc_sl_day[1] >= P['sc_day_max_sl']:
            return                        # enough stopped scalp baskets today: no new scalps until tomorrow
        if t < self.sc_pause_until:      # crisis layer: scalper paused after a group closed at a loss
            return
        if P['scalp_block_min']:      # (from_min, to_min) windows of the server day, e.g. US data at 15:30
            mm = (sig_t % 86400) // 60
            if any(a0 <= mm < a1 for a0, a1 in P['scalp_block_min']):
                return
        if P['news_block']:          # (from_min, to_min) server, only on NFP (1st Friday) / CPI-heuristic days (day 8-14, Wed/Thu)
            nd = dt.datetime.utcfromtimestamp(sig_t)
            news = (nd.weekday() == 4 and nd.day <= 7) or (P['news_cpi'] and 8 <= nd.day <= 14 and nd.weekday() in (2, 3))
            mm = nd.hour * 60 + nd.minute
            if news and P['news_block'][0] <= mm < P['news_block'][1]:
                return
        if asia:
            # Asian-hours S6 only: velocity exhaustion fade at reduced lot
            nb = P['s6_bars']
            vel = (c5[k - 1] - c5[k - 1 - nb]) / a
            mid = (h5[k - 1] + l5[k - 1]) / 2.0
            d = -1 if (vel >= P['s6_vel'] and c5[k - 1] < mid) else 1 if (vel <= -P['s6_vel'] and c5[k - 1] > mid) else 0
            if d != 0:
                self._asia_open = True
                try:
                    self.open_trade(d, 'S6', bid, ask, t, a)
                finally:
                    self._asia_open = False
            return
        tr = self.trend(k)
        d, tag = 0, ''
        nospike = not self.spike_now(k)
        if P['use_s1'] and tr != 0 and nospike and not (P['adx_min'] > 0 and self.adx[k - 1] < P['adx_min']):
            if tr == 1 and l5[k - 1] <= self.bbl[k - 1]:
                d, tag = 1, 'S1'
            elif tr == -1 and h5[k - 1] >= self.bbu[k - 1]:
                d, tag = -1, 'S1'
        if d == 0 and P['use_s5'] and tr != 0:
            n = P['extreme_bars']
            top = max(self.spa[k - 1], self.spb[k - 1])
            bot = min(self.spa[k - 1], self.spb[k - 1])
            lo = l5[k - 1 - n:k - 1].min()
            hi = h5[k - 1 - n:k - 1].max()
            c1 = c5[k - 1]
            if tr == 1 and c1 <= lo and c1 > top:
                d, tag = 1, 'S5'
            elif tr == -1 and c1 >= hi and c1 < bot:
                d, tag = -1, 'S5'
        r1 = self.rsi5[k - 1]
        if d == 0 and P['use_s3'] and tr != 0 and nospike:
            if tr == 1 and r1 < P['s3_rsi']:
                d, tag = 1, 'S3'
            elif tr == -1 and r1 > 100 - P['s3_rsi']:
                d, tag = -1, 'S3'
        if d == 0 and P['use_s2'] and nospike:
            th = self.trend_h1(t)
            if th == 1 and r1 < P['s2_rsi']:
                d, tag = 1, 'S2'
            elif th == -1 and r1 > 100 - P['s2_rsi']:
                d, tag = -1, 'S2'
        if d == 0 and P['use_s4'] and not (P['adx_min'] > 0 and self.adx[k - 1] < P['adx_min']):
            ts = self.trend_m15_slow(k)
            if ts == 1 and r1 < P['s2_rsi']:
                d, tag = 1, 'S4'
            elif ts == -1 and r1 > 100 - P['s2_rsi']:
                d, tag = -1, 'S4'
        if d == 0 and (P['use_s7'] or P['use_s8'] or P['use_s9'] or P['use_s10'] or P['use_s11'] or P['use_s12'] or P['use_s13']):
            o5 = self.b5['o']
            if P['use_s7']:      # compression -> impulse breakout, with the M15 EMA50
                n = P['s7_n']
                hm, lm = h5[k - 1 - n:k - 1].max(), l5[k - 1 - n:k - 1].min()
                e = self.e50[self.m15_of_m5[k] - 1]
                if hm - lm < P['s7_comp'] * a:
                    body = c5[k - 1] - o5[k - 1]
                    if body >= P['s7_body'] * a and h5[k - 1] > hm and c5[k - 1] > e:
                        d, tag = 1, 'S7'
                    elif -body >= P['s7_body'] * a and l5[k - 1] < lm and c5[k - 1] < e:
                        d, tag = -1, 'S7'
            if d == 0 and P['use_s8']:   # burst (Close[2]-Close[5]) then a pause candle
                bu = (c5[k - 2] - c5[k - 5]) / a
                mid = (h5[k - 1] + l5[k - 1]) / 2.0
                slow = abs(c5[k - 1] - c5[k - 2]) < abs(c5[k - 2] - c5[k - 3])
                if bu >= P['s8_burst'] and h5[k - 1] <= h5[k - 2] and c5[k - 1] < mid and slow:
                    d, tag = -1, 'S8'
                elif bu <= -P['s8_burst'] and l5[k - 1] >= l5[k - 2] and c5[k - 1] > mid and slow:
                    d, tag = 1, 'S8'
            if d == 0 and P['use_s9'] and self.v5 is not None:   # price move vs tick pace
                mv = abs(c5[k - 1] - c5[k - 3])
                avg = np.abs(np.diff(c5[k - 22:k - 1])).mean() * 2
                vr = self.v5[k - 2:k].mean() / max(self.v5[k - 22:k - 2].mean(), 1e-9)
                if avg > 0 and mv >= P['s9_k'] * avg:
                    ok = vr >= P['s9_vol'] if P['s9_mode'] == 'conf' else vr <= P['s9_vol']
                    dd_ = 1 if c5[k - 1] > o5[k - 1] else -1
                    if ok and (not P['s9_trend'] or tr == dd_):
                        d, tag = dd_, 'S9'
            mid1 = (h5[k - 1] + l5[k - 1]) / 2.0
            if d == 0 and P['use_s10'] and self.v5 is not None and self.vbars[k - 1] >= 24 and self.vsd[k - 1] > 0:
                up, dn = self.vwap[k - 1] + P['s10_k'] * self.vsd[k - 1], self.vwap[k - 1] - P['s10_k'] * self.vsd[k - 1]
                if h5[k - 1] >= up and c5[k - 1] < mid1:
                    d, tag = -1, 'S10'
                elif l5[k - 1] <= dn and c5[k - 1] > mid1:
                    d, tag = 1, 'S10'
            if d == 0 and P['use_s11'] and self.zsd[k - 2] > 0 and self.zsd[k - 1] > 0:
                z2 = (c5[k - 2] - self.zm[k - 2]) / self.zsd[k - 2]
                z1 = (c5[k - 1] - self.zm[k - 1]) / self.zsd[k - 1]
                if z2 >= P['s11_z'] and z1 < P['s11_z']:
                    d, tag = -1, 'S11'
                elif z2 <= -P['s11_z'] and z1 > -P['s11_z']:
                    d, tag = 1, 'S11'
            if d == 0 and P['use_s12']:
                n = P['s12_n']
                RH, RL = h5[k - 1 - n:k - 1].max(), l5[k - 1 - n:k - 1].min()
                if P['s12_rmin'] * a <= RH - RL <= P['s12_rmax'] * a:
                    if h5[k - 1] >= RH - 0.1 * a and c5[k - 1] < RH and c5[k - 1] < mid1:
                        d, tag = -1, 'S12'
                    elif l5[k - 1] <= RL + 0.1 * a and c5[k - 1] > RL and c5[k - 1] > mid1:
                        d, tag = 1, 'S12'
            if d == 0 and P['use_s13']:    # U-shape liquidity sweep: old swing low taken out, candle closes back above it
                n, kk = P['s13_n'], P['s13_k']
                lvl_lo = l5[k - 1 - n:k - 1 - kk].min()
                lvl_hi = h5[k - 1 - n:k - 1 - kk].max()
                swept_lo = l5[k - 1 - kk:k].min() < lvl_lo
                swept_hi = h5[k - 1 - kk:k].max() > lvl_hi
                if swept_lo and c5[k - 2] <= lvl_lo and c5[k - 1] > lvl_lo:
                    d, tag = 1, 'S13'
                elif swept_hi and c5[k - 2] >= lvl_hi and c5[k - 1] < lvl_hi:
                    d, tag = -1, 'S13'
                if d != 0 and P['s13_trend'] and tr != d * P['s13_trend']:
                    d = 0
            if d != 0 and tag in ('S10', 'S11', 'S12') and P['mr_trend'] and tr != d * P['mr_trend']:
                d = 0
            if d != 0 and P['s789_free']:
                self.open_trade(d, tag, bid, ask, t, a)
                return
        if d == 0 and P['use_s6']:
            # velocity exhaustion: a fast run of s6_bars M5 candles >= s6_vel ATR, last candle closes
            # back past its own middle -> fade it
            nb = P['s6_bars']
            vel = (c5[k - 1] - c5[k - 1 - nb]) / a
            if P['s6_maxbars'] > nb:        # strongest run over nb..s6_maxbars candles
                for q in range(nb + 1, P['s6_maxbars'] + 1):
                    vq = (c5[k - 1] - c5[k - 1 - q]) / a
                    if abs(vq) > abs(vel):
                        vel = vq
            mid = (h5[k - 1] + l5[k - 1]) / 2.0
            if vel >= P['s6_vel'] and (c5[k - 1] < mid or not P['s6_mid']):
                d, tag = -1, 'S6'
            elif vel <= -P['s6_vel'] and (c5[k - 1] > mid or not P['s6_mid']):
                d, tag = 1, 'S6'
            if d != 0 and tag == 'S6' and P['s6_body'] > 0 and h5[k - 1] > l5[k - 1] and \
                    abs(c5[k - 1] - self.b5['o'][k - 1]) < P['s6_body'] * (h5[k - 1] - l5[k - 1]):
                d = 0
            if d != 0 and P['s6_with_trend'] and tr != d:
                d = 0
            if d != 0 and P['s6_nonew'] and ((d == -1 and h5[k - 1] > h5[k - 2]) or (d == 1 and l5[k - 1] < l5[k - 2])):
                d = 0
            if d != 0 and P['s6_ema']:      # and the close is back past the scalper's fast M15 EMA20
                e = self.e20[self.m15_of_m5[k] - 1]
                if (d == -1 and c5[k - 1] >= e) or (d == 1 and c5[k - 1] <= e):
                    d = 0
            if d != 0 and P['s6_volx'] > 0 and self.v5 is not None:   # volume climax: last bar's ticks vs 20-bar mean
                if self.v5[k - 1] < P['s6_volx'] * self.v5[k - 21:k - 1].mean():
                    d = 0
            if d != 0 and P['s6_dayext']:          # the run made the day's high (sell) / low (buy)
                n0 = int((self.b5['t'][k - 1] % 86400) // self.bs) + 1
                if d == -1 and h5[k - 1 - nb:k].max() < h5[k - n0:k].max() - 1e-9:
                    d = 0
                if d == 1 and l5[k - 1 - nb:k].min() > l5[k - n0:k].min() + 1e-9:
                    d = 0
            if d == 0 and P['use_s6m'] and self.b5['t'][k] % 900 == 0:   # same exhaustion read on M15 candles
                j = self.m15_of_m5[k] - 1
                c15, a15 = self.b15['c'], self.atr15[j]
                if j > P['s6m_bars'] + 20 and a15 > 0:
                    v15 = (c15[j] - c15[j - P['s6m_bars']]) / a15
                    m15 = (self.b15['h'][j] + self.b15['l'][j]) / 2.0
                    if v15 >= P['s6m_vel'] and c15[j] < m15:
                        d, tag = -1, 'S6'
                    elif v15 <= -P['s6m_vel'] and c15[j] > m15:
                        d, tag = 1, 'S6'
            if d != 0 and P['s6_free']:
                self.open_trade(d, tag, bid, ask, t, a)
                return
        if d == 0:
            return
        if tag not in ('S1', 'S4') and P['adx_min'] > 0 and self.adx[k - 1] < P['adx_min']:
            return
        if not nospike:
            return
        # adaptive ATR floor
        n = P['atr_lookback']
        hist = self.atr[k - n:k]          # bars 1..n
        rank = 100.0 * np.count_nonzero(hist < a) / n
        hard = c5[k - 1] * P['atr_hard_min_pct'] / 100 if P['atr_hard_min_pct'] > 0 else P['atr_hard_min']
        if rank < P['atr_pctile'] or a < hard:
            return
        if P['range_bars'] > 0:
            n = P['range_bars'] + 1
            rng = (h5[k - n:k].max() - l5[k - n:k].min()) / a
            if rng < P['range_min_atr']:
                return
        self.open_trade(d, tag, bid, ask, t, a)

    def manage_swing(self, bid, ask, t, second=False):
        """ENGINE X (from the Gold Beaver EA): stop orders at the high / low of the last sw_n H4 candles,
        refreshed at every H4 open; stop and target in % of price; break-even at sw_be_pct."""
        P = dict(self.p)
        tag = 'X2' if second else 'X1'
        if second:
            for q in ('n', 'sl_pct', 'tp_pct', 'be_pct', 'risk_pct'):
                P['sw_' + q] = P['sw2_' + q]
        pend = self.sw2_pend if second else self.sw_pend
        k = int(np.searchsorted(self.h4t, t, side='right') - 1)
        if k != (self.sw2_k if second else self.sw_k):
            if second:
                self.sw2_k = k
            else:
                self.sw_k = k
                if P['sw_fail_exit'] and k >= 1:
                    c4 = self.h4c[k - 1]
                    for x in list(self.pos):
                        if x.tag == 'X1' and hasattr(x, 'swlv') and ((x.sl - x.op) * (1 if x.buy else -1)) < 0:
                            dd = 1 if x.buy else -1
                            if (x.swlv - c4) * dd >= x.swlv * P['sw_fail_pct'] / 100.0 and (x.swlv - c4) * dd > 0:
                                self.close_pos(x, bid if x.buy else ask, t, 'x1_fail')   # track A 20
            n = P['sw_n']
            if k > n:
                hi = self.h4h[k - n:k].max() + P['sw_buf']
                lo = self.h4l[k - n:k].min() - P['sw_buf']
                wpct = (hi - lo) / lo * 100.0
                if not (P['sw_min_width_pct'] <= wpct < P['sw_max_width_pct']):
                    hi, lo = 1e12, -1e12        # channel too narrow / too wide: no levels this candle
                for d, lv in ((1, hi), (-1, lo)):
                    if d == -1 and not P['sw_both']:
                        continue
                    same = [o for o in pend if o[0] == d]
                    if P['sw_stack'] <= 1:
                        for o in same:
                            pend.remove(o)
                        pend.append((d, lv))
                    elif len(same) < P['sw_stack']:
                        pend.append((d, lv))
        if P['sw_confirm'] and not second:
            # track C 21: a tick through the level only arms it; enter when an H1 candle CLOSES beyond it
            conf = getattr(self, 'sw_conf', None)
            if conf is None:
                conf = self.sw_conf = []
            for o in list(pend):
                d, lv = o
                if (d == 1 and ask >= lv) or (d == -1 and bid <= lv):
                    pend.remove(o)
                    conf[:] = [c for c in conf if c[0] != d]
                    conf.append([d, lv, t])
            jh = int(np.searchsorted(self.h1t, t, side='right') - 2)
            keep = []
            for c in conf:
                d, lv, ta = c
                if t - ta > P['sw_confirm_h'] * 3600:
                    continue
                if jh >= 0 and self.h1t[jh] + 3600 > ta and (self.h1['c'][jh] - lv) * d > 0 and not self.locked:
                    keep.append(None)
                    op = ask if d == 1 else bid
                    sld = op * P['sw_sl_pct'] / 100.0
                    lpl = sld * P['contract']
                    eq = self.equity(bid, ask)
                    lot = eq * P['sw_risk_pct'] / 100.0 / lpl
                    if lot < 0.01 and lpl * 0.01 > eq * P['sw_max_minlot_risk'] / 100.0:
                        continue
                    lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
                    xo = self.open_pos(tag, d == 1, lot, op, round(op - d * sld, 2), round(op + d * op * P['sw_tp_pct'] / 100.0, 2), t, sld)
                    if xo is not None:
                        xo.swlv = lv
                    continue
                keep.append(c)
            conf[:] = [c for c in keep if c is not None]
            return
        for o in list(pend):
            d, lv = o
            if (d == 1 and ask >= lv) or (d == -1 and bid <= lv):
                pend.remove(o)
                if self.locked:
                    continue
                if P['sw_max_run_d1'] > 0 and not second:
                    jt = int(np.searchsorted(self.d1t, t, side='right') - 1)
                    if jt >= 1 and self.d1atr[jt - 1] > 0:
                        run = (bid - self.d1o[jt]) * d
                        if run > P['sw_max_run_d1'] * self.d1atr[jt - 1]:
                            continue           # today already ran far that way: late breakout, skip
                sp = ask - bid
                op = (max(ask, lv + sp) if d == 1 else min(bid, lv)) if self.gap_tick else (lv + sp if d == 1 else lv)
                sld = op * P['sw_sl_pct'] / 100.0
                if P['sw_struct_n'] > 0 and not second:
                    kk = self.sw_k; m = int(P['sw_struct_n'])
                    if kk > m:
                        ref = (self.h4l[kk - m:kk].min() - P['sw_struct_buf']) if d == 1 else (self.h4h[kk - m:kk].max() + P['sw_struct_buf'])
                        dist = (op - ref) * d
                        sld = min(max(dist, op * P['sw_struct_min'] / 100.0), op * P['sw_struct_max'] / 100.0)
                lpl = sld * P['contract']
                eq = self.equity(bid, ask)
                lot = eq * P['sw_risk_pct'] / 100.0 / lpl
                if lot < 0.01 and lpl * 0.01 > eq * P['sw_max_minlot_risk'] / 100.0:
                    continue
                lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
                if P['sw_part_pct'] > 0 and not second:
                    # partial: one part closes at +sw_part_pct %, the rest runs to the normal 3% target
                    la = math.floor(lot * P['sw_part_frac'] / 0.01 + 1e-9) * 0.01
                    if P['fixed_lot'] > 0 or la < 0.01 or lot - la < 0.01 - 1e-9:
                        la = lot * P['sw_part_frac']     # stats-only split (fixed-lot research / too small)
                    lb = lot - la
                    xa = self.open_pos(tag, d == 1, la, op, round(op - d * sld, 2), round(op + d * op * P['sw_part_pct'] / 100.0, 2), t, sld)
                    xb = self.open_pos(tag, d == 1, lb, op, round(op - d * sld, 2), round(op + d * op * P['sw_tp_pct'] / 100.0, 2), t, sld)
                    for xx, ll in ((xa, la), (xb, lb)):
                        if xx is not None:
                            xx.nlots = xx.lots * lot / ll
                else:
                    xo = self.open_pos(tag, d == 1, lot, op, round(op - d * sld, 2), round(op + d * op * P['sw_tp_pct'] / 100.0, 2), t, sld)
                    if xo is not None:
                        xo.swlv = lv
        rr = getattr(self, 'sw_rearm', None)
        if rr and not second and P['sw_rearm_k'] > 0:
            d, lv, kmax = rr
            if self.sw_k > kmax:
                self.sw_rearm = None
            elif ((d == 1 and ask >= lv) or (d == -1 and bid <= lv)) and not self.locked:
                # the stopped breakout breaks its level again: one more try at reduced risk
                self.sw_rearm = None
                op = ask if d == 1 else bid
                sld = op * P['sw_sl_pct'] / 100.0
                eq = self.equity(bid, ask)
                lot = eq * P['sw_risk_pct'] * P['sw_rearm_mult'] / 100.0 / (sld * P['contract'])
                if lot >= 0.01 or sld * P['contract'] * 0.01 <= eq * P['sw_max_minlot_risk'] / 100.0:
                    lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
                    xo = self.open_pos(tag, d == 1, lot, op, round(op - d * sld, 2), round(op + d * op * P['sw_tp_pct'] / 100.0, 2), t, sld)
                    if xo is not None:
                        xo.rearmed = True
                        xo.nlots = xo.lots / P['sw_rearm_mult']
        if P['sw_td_n'] > 0 and not second and self.sw_k >= 1:
            kk = self.sw_k - 1
            for x in list(self.pos):
                if x.tag != 'X1':
                    continue
                cnt = self.td_up[kk] if x.buy else self.td_dn[kk]
                if cnt < P['sw_td_n']:
                    continue
                px = bid if x.buy else ask
                if P['sw_td_profit'] and ((px - x.op) if x.buy else (x.op - px)) <= 0:
                    continue
                self.close_pos(x, px, t, 'x1_td')
        if P['sw_stale_h4'] > 0 and not second:
            for x in list(self.pos):
                if x.tag != 'X1' or t - x.t_open < P['sw_stale_h4'] * 14400:
                    continue
                d = 1 if x.buy else -1
                if (x.sl - x.op) * d >= 0:
                    continue                      # already at break-even
                px = bid if x.buy else ask
                if (px - x.op) * d < -x.op * P['sw_stale_loss'] / 100.0:
                    self.close_pos(x, px, t, 'x1_stale')
        if P['sw_be_pct'] > 0:
            for x in self.pos:
                if x.tag != tag:
                    continue
                d = 1 if x.buy else -1
                fav = (bid - x.op) if x.buy else (x.op - ask)
                if fav >= x.op * P['sw_be_pct'] / 100.0:
                    ns = round(x.op + d * x.op * P['sw_be_lock_pct'] / 100.0, 2)
                    if (ns - x.sl) * d > 0:
                        x.sl = ns

    def manage_nyb(self, bid, ask, t):
        """ENGINE NB: New York opening range (nyb_from..nyb_to server minutes) breakout until nyb_last,
        L1-style stop/target in range units, close at nyb_close; optionally only on days L1 did not trade."""
        P = self.p
        day = t // 86400
        mod = (t % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'NB' and (mod >= P['nyb_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'nb_time')
        st = getattr(self, 'nb_st', None)
        if st is None or st[0] != day:
            st = self.nb_st = [day, -1e18, 1e18, False]
        if P['nyb_from'] <= mod < P['nyb_to']:
            st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if st[3] or mod < P['nyb_to'] or mod >= P['nyb_last'] or not st[1] > st[2]:
            return
        if self.locked or (day + 3) % 7 >= 5:
            return
        if P['nyb_need_no_l1'] and self.ldn_day is not None and self.ldn_day // 86400 == day:
            return
        rg = st[1] - st[2]
        d = 1 if ask >= st[1] else -1 if bid <= st[2] else 0
        if d == 0:
            return
        st[3] = True
        entry = ask if d == 1 else bid
        sld = rg * P['nyb_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['nyb_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['nyb_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('NB', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * rg * P['nyb_tp'], 2), t, sld)

    def manage_lnf(self, bid, ask, t):
        """ENGINE LF: late-NY fade. At lnf_entry_min, if today moved >= lnf_min_d1 x D1 ATR from the open,
        fade it; target lnf_tp x D1 ATR, stop lnf_sl x D1 ATR, close at lnf_close_min."""
        P = self.p
        day = t // 86400
        mod = (t % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'LF' and (mod >= P['lnf_close_min'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'lf_time')
        if getattr(self, 'lf_day', -1) == day or mod < P['lnf_entry_min'] or mod >= P['lnf_entry_min'] + 10:
            return
        self.lf_day = day
        if self.locked or (day + 3) % 7 >= 5:
            return
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 2 or self.d1t[j] // 86400 != day:
            return
        a = self.d1atr[j - 1]
        mv = bid - self.d1o[j]
        if a <= 0 or abs(mv) < P['lnf_min_d1'] * a:
            return
        d = -1 if mv > 0 else 1
        entry = ask if d == 1 else bid
        sld = a * P['lnf_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['lnf_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['lnf_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('LF', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * a * P['lnf_tp'], 2), t, sld)

    def manage_dch(self, bid, ask, t):
        """ENGINE DC: daily Donchian trend. Yesterday's D1 close beyond the prior dc_n-day high/low -> enter at
        the first tick of today; chandelier stop dc_atr_k x D1 ATR from the best price, moved once a day."""
        P = self.p
        day = t // 86400
        for x in self.pos:
            if x.tag == 'DC':
                if x.buy:
                    x.dc_best = max(getattr(x, 'dc_best', x.op), bid)
                else:
                    x.dc_best = min(getattr(x, 'dc_best', x.op), ask)
        if getattr(self, 'dc_day', -1) == day:
            return
        self.dc_day = day
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        n = int(P['dc_n'])
        if j < n + 2 or self.d1t[j] // 86400 != day:
            return
        a = self.d1atr[j - 1]
        if a <= 0:
            return
        for x in self.pos:
            if x.tag == 'DC':
                d = 1 if x.buy else -1
                ns = round(x.dc_best - d * P['dc_atr_k'] * a, 2)
                if (ns - x.sl) * d > 0:
                    x.sl = ns
        if any(x.tag == 'DC' for x in self.pos) or self.locked:
            return
        c1 = self.d1c[j - 1]
        hi = self.d1h[j - 1 - n:j - 1].max(); lo = self.d1l[j - 1 - n:j - 1].min()
        d = 1 if c1 > hi else (-1 if (c1 < lo and P['dc_both']) else 0)
        if d == 0:
            return
        if P['dc_no_x1'] and any(x.tag == 'X1' and (1 if x.buy else -1) == d for x in self.pos):
            return
        entry = ask if d == 1 else bid
        sld = P['dc_atr_k'] * a
        eq = self.equity(bid, ask)
        lot = eq * P['dc_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['dc_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        xo = self.open_pos('DC', d == 1, lot, entry, round(entry - d * sld, 2), 0.0, t, sld)
        if xo is not None:
            xo.dc_best = entry

    def manage_wkr(self, bid, ask, t):
        """ENGINE WR: Monday 00:00-wk_end_h range; Tuesday-Thursday the first break of each side is traded
        (stop wk_sl x range, target wk_tp x range), everything closed Friday wk_close_h."""
        P = self.p
        day = t // 86400
        wd = (day + 3) % 7
        h = (t % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'WR' and ((wd == 4 and h >= P['wk_close_h']) or wd >= 5 or wd == 0):
                self.close_pos(x, bid if x.buy else ask, t, 'wr_time')
        wk = (day + 3) // 7
        st = getattr(self, 'wr_st', None)
        if st is None or st[0] != wk:
            st = self.wr_st = [wk, -1e18, 1e18, 0]
        if wd == 0:
            if h < P['wk_end_h']:
                st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if wd < 1 or wd > P['wk_last_wd'] or not st[1] > st[2] or self.locked:
            return
        rg = st[1] - st[2]
        buf = P['wk_buf'] * rg
        d = 1 if ask >= st[1] + buf else -1 if bid <= st[2] - buf else 0
        if d == 0:
            return
        bit = 1 if d == 1 else 2
        if st[3] & bit or (P['wk_one'] and st[3]):
            return
        st[3] |= bit
        entry = ask if d == 1 else bid
        sld = rg * P['wk_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['wk_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['wk_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('WR', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * rg * P['wk_tp'], 2), t, sld)

    def manage_bigrev(self, bid, ask, t):
        """ENGINE BR: yesterday moved (|close-open|) >= br_min x D1 ATR -> fade it at br_entry_h, stop/target in D1 ATR."""
        P = self.p
        day = t // 86400
        h = (t % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'BR' and (h >= P['br_close_h'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'br_time')
        if getattr(self, 'br_day', -1) == day or h < P['br_entry_h'] or h >= P['br_entry_h'] + 1:
            return
        self.br_day = day
        if self.locked or (day + 3) % 7 >= 5:
            return
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 2 or self.d1t[j] // 86400 != day:
            return
        a = self.d1atr[j - 2]
        mv = self.d1c[j - 1] - self.d1o[j - 1]
        if a <= 0 or abs(mv) < P['br_min'] * a:
            return
        d = -1 if mv > 0 else 1
        if P['br_with']:
            d = -d
        entry = ask if d == 1 else bid
        sld = self.d1atr[j - 1] * P['br_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['br_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['br_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('BR', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * self.d1atr[j - 1] * P['br_tp'], 2), t, sld)

    def manage_usd(self, bid, ask, t):
        """ENGINE UD: US data-release drift. On NFP (1st Friday) / CPI-heuristic days, read the first
        usd_len_min minutes from usd_start_min (server), then trade that candle's direction, stop = its range."""
        P = self.p
        day = t // 86400
        mod = (t % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'UD' and (mod >= P['usd_close_h'] * 60 or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'ud_time')
        st = getattr(self, 'ud_st', None)
        if st is None or st[0] != day:
            nd = dt.datetime.utcfromtimestamp(t)
            news = (nd.weekday() == 4 and nd.day <= 7) or (P['usd_cpi'] and 8 <= nd.day <= 14 and nd.weekday() in (2, 3))
            st = self.ud_st = [day, news, None, -1e18, 1e18, None, False]
        if not st[1] or st[6]:
            return
        s0, s1 = P['usd_start_min'], P['usd_start_min'] + P['usd_len_min']
        if s0 <= mod < s1:
            if st[2] is None:
                st[2] = bid
            st[3] = max(st[3], bid); st[4] = min(st[4], bid); st[5] = bid
            return
        if mod < s1 or st[2] is None:
            return
        st[6] = True
        if mod >= s1 + 5 or self.locked:
            return
        rg = st[3] - st[4]
        mv = st[5] - st[2]
        if rg <= 0 or mv == 0 or rg < P['usd_min_rng']:
            return
        d = 1 if mv > 0 else -1
        entry = ask if d == 1 else bid
        sld = rg * P['usd_sl_mult']
        eq = self.equity(bid, ask)
        lot = eq * P['usd_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['usd_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('UD', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * sld * P['usd_rr'], 2), t, sld)

    def manage_hi(self, bid, ask, t):
        """ENGINE HI (track D 24): H1 impulse continuation. The H1 candle that just closed has range >= hi_mult x
        H1 ATR and closes in its outer hi_frac -> enter its way at once; stop at hi_sl_frac of the candle (0.5 =
        middle), target hi_tp x stop, closed after hi_hold_h hours. hi_fade=True trades the other way (check)."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'HI' and t - x.t_open >= P['hi_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'hi_time')
        j = int(np.searchsorted(self.h1t, t, side='right') - 2)
        if j < 20 or getattr(self, 'hi_j', -1) == j:
            return
        self.hi_j = j
        if self.locked or any(x.tag == 'HI' for x in self.pos):
            return
        H = self.h1
        hi, lo, c = H['h'][j], H['l'][j], H['c'][j]
        rg = hi - lo
        a = self.h1atr[j - 1]
        if not (a > 0 and rg >= P['hi_mult'] * a):
            return
        if c >= hi - P['hi_frac'] * rg:
            d = 1
        elif c <= lo + P['hi_frac'] * rg:
            d = -1
        else:
            return
        if P['hi_fade']:
            d = -d
        entry = ask if d == 1 else bid
        sld = abs(entry - (lo + P['hi_sl_frac'] * rg if (d == 1) != P['hi_fade'] else hi - P['hi_sl_frac'] * rg)) if not P['hi_fade'] else P['hi_sl_frac'] * rg
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['hi_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['hi_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('HI', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * P['hi_tp'] * sld, 2), t, sld)

    def manage_sq(self, bid, ask, t):
        """ENGINE SQ (track D 25): H1 Bollinger(sq_bb, 2) width at its lowest of sq_n H1 bars -> for sq_valid_h hours
        the first break of the sq_rng-bar high/low enters that way; stop = the Bollinger middle at the squeeze,
        target sq_rr R, closed after sq_hold_h hours, risk sq_risk_pct. One SQ at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'SQ' and t - x.t_open >= P['sq_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'sq_time')
        if not hasattr(self, 'sq_w'):
            c = self.h1['c'].astype(float); n = P['sq_bb']
            cs = np.cumsum(np.r_[0.0, c]); cs2 = np.cumsum(np.r_[0.0, c * c])
            m = np.full(len(c), np.nan); w = np.full(len(c), np.nan)
            m[n - 1:] = (cs[n:] - cs[:-n]) / n
            var = (cs2[n:] - cs2[:-n]) / n - m[n - 1:] ** 2
            w[n - 1:] = 4 * np.sqrt(np.maximum(var, 0)) / m[n - 1:]
            self.sq_m, self.sq_w = m, w
        j = int(np.searchsorted(self.h1t, t, side='right') - 2)
        N = int(P['sq_n'])
        if j < N + P['sq_bb']:
            return
        if getattr(self, 'sq_j', -1) != j:
            self.sq_j = j
            ww = self.sq_w[j - N + 1:j + 1]
            if self.sq_w[j] <= np.nanmin(ww):
                k = int(P['sq_rng'])
                self.sq_set = [t, self.h1['h'][j - k + 1:j + 1].max(), self.h1['l'][j - k + 1:j + 1].min(), self.sq_m[j], 0]
        st = getattr(self, 'sq_set', None)
        if st is None or t - st[0] > P['sq_valid_h'] * 3600 or st[4] or self.locked or any(x.tag == 'SQ' for x in self.pos):
            return
        hi, lo, mid = st[1], st[2], st[3]
        d = 1 if ask > hi else -1 if bid < lo else 0
        if d == 0:
            return
        st[4] = 1
        entry = ask if d == 1 else bid
        sld = (entry - mid) if d == 1 else (mid - entry)
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['sq_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['sq_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('SQ', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * P['sq_rr'] * sld, 2), t, sld)

    def manage_ev(self, bid, ask, t):
        """ENGINE EV (track D 26): evening drift. At ev_entry_min (server) if today's move from the D1 open is
        >= ev_min_pct, trade that way (ev_fade: the other way; ev_dir 1/-1 = buys/sells only) until ev_exit_min,
        stop ev_sl_pct of price, risk ev_risk_pct. Friday skipped (weekend) when ev_skip_fri."""
        P = self.p
        mod = (t % 86400) // 60
        day = t // 86400
        for x in list(self.pos):
            if x.tag == 'EV' and (mod >= P['ev_exit_min'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'ev_exit')
        if getattr(self, 'ev_day', None) == day or not (P['ev_entry_min'] <= mod < P['ev_entry_min'] + 10):
            return
        self.ev_day = day
        if self.locked or (P['ev_skip_fri'] and (day + 3) % 7 == 4) or any(x.tag == 'EV' for x in self.pos):
            return
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 0 or self.d1t[j] // 86400 != day:
            return
        mv = (bid / self.d1o[j] - 1) * 100
        if abs(mv) < P['ev_min_pct']:
            return
        d = 1 if mv > 0 else -1
        if P['ev_fade']:
            d = -d
        if P['ev_dir'] and d != P['ev_dir']:
            return
        entry = ask if d == 1 else bid
        sld = entry * P['ev_sl_pct'] / 100.0
        eq = self.equity(bid, ask)
        lot = eq * P['ev_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['ev_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('EV', d == 1, lot, entry, round(entry - d * sld, 2), 0.0, t, sld)

    def manage_hp(self, bid, ask, t):
        """ENGINE HP (track D 27): D1 trend (close > EMA50 > EMA200, sells mirror) and the H4 candle that just
        closed touched the H4 EMA(hp_ema) and closed back on the trend side -> enter; stop beyond the hp_sw-bar
        H4 extreme, target hp_rr R, closed after hp_hold_h hours, risk hp_risk_pct. One HP at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'HP' and t - x.t_open >= P['hp_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'hp_time')
        if not hasattr(self, 'hp_d50'):
            self.hp_d50 = ind.ema(self.d1c, 50); self.hp_d200 = ind.ema(self.d1c, 200)
            self.hp_e = self.h4e50 if P['hp_ema'] == 50 else ind.ema(self.h4c, P['hp_ema'])
        j = int(np.searchsorted(self.h4t, t, side='right') - 2)
        if j < P['hp_sw'] + 2 or getattr(self, 'hp_j', -1) == j:
            return
        self.hp_j = j
        if self.locked or any(x.tag == 'HP' for x in self.pos):
            return
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200:
            return
        c, e5, e2 = self.d1c[jd], self.hp_d50[jd], self.hp_d200[jd]
        e = self.hp_e[j]; hc = self.h4c[j]
        d = 0
        if c > e5 > e2 and self.h4l[j] <= e < hc:
            d = 1
        elif P['hp_sells'] and c < e5 < e2 and self.h4h[j] >= e > hc:
            d = -1
        if d == 0:
            return
        k = P['hp_sw']
        entry = ask if d == 1 else bid
        sl = self.h4l[j - k + 1:j + 1].min() if d == 1 else self.h4h[j - k + 1:j + 1].max()
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['hp_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['hp_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('HP', d == 1, lot, entry, round(sl, 2), round(entry + d * P['hp_rr'] * sld, 2), t, sld)

    def manage_tk(self, bid, ask, t):
        """ENGINE TK (track D 28): Tokyo-open momentum. At tk_entry_min (server) the move since the day open
        (01:00) >= tk_min_d1 x yesterday's D1 ATR -> trade that way (tk_fade: the other way) until tk_exit_min;
        stop tk_sl x the 01:00 H1 candle range, target tk_tp x range (0 = none); sells only when tk_sells_only
        (N1 buys this window), buys only if no N1 is open."""
        P = self.p
        mod = (t % 86400) // 60
        day = t // 86400
        for x in list(self.pos):
            if x.tag == 'TK' and (mod >= P['tk_exit_min'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'tk_exit')
        if getattr(self, 'tk_day', None) == day or not (P['tk_entry_min'] <= mod < P['tk_entry_min'] + 10):
            return
        self.tk_day = day
        if self.locked or any(x.tag == 'TK' for x in self.pos):
            return
        jt = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if jt < 1 or self.d1t[jt] // 86400 != day or self.d1atr[jt - 1] <= 0:
            return
        mv = bid - self.d1o[jt]
        if abs(mv) < P['tk_min_d1'] * self.d1atr[jt - 1]:
            return
        d = 1 if mv > 0 else -1
        if P['tk_fade']:
            d = -d
        if d == 1 and (P['tk_sells_only'] or any(x.tag == 'N1' for x in self.pos)):
            return
        hj = int(np.searchsorted(self.h1t, t, side='right') - 2)
        rg = self.h1['h'][hj] - self.h1['l'][hj] if hj >= 0 else 0
        if rg <= 0:
            return
        entry = ask if d == 1 else bid
        sld = P['tk_sl'] * rg
        eq = self.equity(bid, ask)
        lot = eq * P['tk_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['tk_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        tp = round(entry + d * P['tk_tp'] * rg, 2) if P['tk_tp'] > 0 else 0.0
        self.open_pos('TK', d == 1, lot, entry, round(entry - d * sld, 2), tp, t, sld)

    def manage_rt(self, bid, ask, t):
        """ENGINE RT (track D 29): X1 level retest. After an X1 breakout ran >= rt_run % beyond its level, the
        first return to within rt_band % of the level (within rt_days) enters the breakout direction; stop
        rt_sl_pct %, target rt_tp_pct %, optional break-even at +rt_be_pct %, risk rt_risk_pct. One RT at a time."""
        P = self.p
        if not hasattr(self, 'rt_set'):
            self.rt_set = []; self.rt_seen = set()
        for x in self.pos:
            if x.tag == 'X1' and hasattr(x, 'swlv') and x.id not in self.rt_seen:
                self.rt_seen.add(x.id)
                self.rt_set.append([1 if x.buy else -1, x.swlv, t, False])
        if P['rt_be_pct'] > 0:
            for x in self.pos:
                if x.tag == 'RT' and not getattr(x, 'rt_be', False):
                    mv = (bid / x.op - 1) * 100 if x.buy else (1 - ask / x.op) * 100
                    if mv >= P['rt_be_pct']:
                        x.rt_be = True; x.sl = x.op
        self.rt_set = [z for z in self.rt_set if t - z[2] <= P['rt_days'] * 86400]
        if not self.rt_set or self.locked:
            return
        busy = any(x.tag == 'RT' for x in self.pos)
        for z in list(self.rt_set):
            d, lv = z[0], z[1]
            px = bid if d == 1 else ask
            if not z[3]:
                if (px / lv - 1) * 100 * d >= P['rt_run']:
                    z[3] = True
                continue
            if (px / lv - 1) * 100 * d > P['rt_band']:
                continue
            self.rt_set.remove(z)
            if busy:
                continue
            entry = ask if d == 1 else bid
            sld = entry * P['rt_sl_pct'] / 100.0
            eq = self.equity(bid, ask)
            lot = eq * P['rt_risk_pct'] / 100.0 / (sld * P['contract'])
            if P['fixed_lot'] > 0:
                lot = P['fixed_lot']
            elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['rt_max_minlot_risk'] / 100.0:
                continue
            lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
            self.open_pos('RT', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * entry * P['rt_tp_pct'] / 100.0, 2), t, sld)
            busy = True

    def manage_dp(self, bid, ask, t):
        """ENGINE DP (track D 30): D1 pullback in a weekly trend (D1 close > D1 EMA(dp_trend), 100 ~ W1 EMA20;
        sells mirror). The D1 candle that just closed touched D1 EMA(dp_ema) and closed back on the trend side
        -> enter; stop beyond the dp_sw-day extreme, target dp_rr R, closed after dp_hold_h h. One DP at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'DP' and t - x.t_open >= P['dp_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'dp_time')
        if not hasattr(self, 'dp_e'):
            self.dp_e = ind.ema(self.d1c, P['dp_ema']); self.dp_tr = ind.ema(self.d1c, P['dp_trend'])
        j = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if j < P['dp_trend'] or getattr(self, 'dp_j', -1) == j:
            return
        self.dp_j = j
        if self.locked or any(x.tag == 'DP' for x in self.pos):
            return
        c, e, tr = self.d1c[j], self.dp_e[j], self.dp_tr[j]
        d = 0
        if c > tr and e > tr and self.d1l[j] <= e < c:
            d = 1
        elif P['dp_sells'] and c < tr and e < tr and self.d1h[j] >= e > c:
            d = -1
        if d == 0:
            return
        k = P['dp_sw']
        entry = ask if d == 1 else bid
        sl = self.d1l[j - k + 1:j + 1].min() if d == 1 else self.d1h[j - k + 1:j + 1].max()
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['dp_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['dp_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('DP', d == 1, lot, entry, round(sl, 2), round(entry + d * P['dp_rr'] * sld, 2), t, sld)

    def manage_mp(self, bid, ask, t):
        """ENGINE MP (track D 31): H4 trend (EMA50 > EMA200 and H4 close > EMA50; sells mirror) and the M30 candle
        that just closed touched M30 EMA(mp_ema) and closed back on the trend side -> enter; stop beyond the
        mp_sw-bar M30 extreme, target mp_rr R, closed after mp_hold_h h, risk mp_risk_pct. One MP at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'MP' and t - x.t_open >= P['mp_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'mp_time')
        if not hasattr(self, 'mp_b'):
            self.mp_b = resample(self.m1, int(P['mp_tf']))
            self.mp_e = ind.ema(self.mp_b['c'], P['mp_ema'])
        B = self.mp_b
        j = int(np.searchsorted(B['t'], t, side='right') - 2)
        if j < P['mp_sw'] + 2 or getattr(self, 'mp_j', -1) == j:
            return
        self.mp_j = j
        if self.locked or any(x.tag == 'MP' for x in self.pos):
            return
        j4 = int(np.searchsorted(self.h4t, t, side='right') - 2)
        if j4 < 200:
            return
        e50, e200, c4 = self.h4e50[j4], self.h4e200[j4], self.h4c[j4]
        if P['mp_max_atr_pct'] > 0:
            jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
            if jd < 1 or self.d1atr[jd] / self.d1c[jd] * 100 >= P['mp_max_atr_pct']:
                return                          # track B 18: MP only on calm days
        e = self.mp_e[j]; c = B['c'][j]
        d = 0
        if c4 > e50 > e200 and B['l'][j] <= e < c:
            d = 1
        elif c4 < e50 < e200 and B['h'][j] >= e > c:
            d = -1
        if d == 0:
            return
        k = P['mp_sw']
        entry = ask if d == 1 else bid
        sl = B['l'][j - k + 1:j + 1].min() if d == 1 else B['h'][j - k + 1:j + 1].max()
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['mp_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['mp_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('MP', d == 1, lot, entry, round(sl, 2), round(entry + d * P['mp_rr'] * sld, 2), t, sld)

    def manage_p2(self, bid, ask, t):
        """ENGINE P2 (track D 32): D1 trend (close > EMA50 > EMA200; sells mirror) and the H1 candle that just
        closed touched H1 EMA(p2_ema) and closed back on the trend side -> enter; stop beyond the p2_sw-bar H1
        extreme, target p2_rr R, closed after p2_hold_h h, risk p2_risk_pct; skipped when a TP (P1) or HP trade
        is open the same way (p2_no_same). One P2 at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'P2' and t - x.t_open >= P['p2_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'p2_time')
        if not hasattr(self, 'p2_e'):
            self.p2_e = ind.ema(self.h1['c'], P['p2_ema'])
            self.p2_d50 = ind.ema(self.d1c, 50); self.p2_d200 = ind.ema(self.d1c, 200)
        j = int(np.searchsorted(self.h1t, t, side='right') - 2)
        if j < P['p2_sw'] + 2 or getattr(self, 'p2_j', -1) == j:
            return
        self.p2_j = j
        if self.locked or any(x.tag == 'P2' for x in self.pos):
            return
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200:
            return
        c, e5, e2 = self.d1c[jd], self.p2_d50[jd], self.p2_d200[jd]
        H = self.h1; e = self.p2_e[j]; hc = H['c'][j]
        d = 0
        if c > e5 > e2 and H['l'][j] <= e < hc:
            d = 1
        elif c < e5 < e2 and H['h'][j] >= e > hc:
            d = -1
        if d == 0:
            return
        if P['p2_no_same'] and any(x.tag in ('TP', 'HP') and x.buy == (d == 1) for x in self.pos):
            return
        k = P['p2_sw']
        entry = ask if d == 1 else bid
        sl = H['l'][j - k + 1:j + 1].min() if d == 1 else H['h'][j - k + 1:j + 1].max()
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['p2_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['p2_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('P2', d == 1, lot, entry, round(sl, 2), round(entry + d * P['p2_rr'] * sld, 2), t, sld)

    def manage_ws(self, bid, ask, t):
        """ENGINE WS (track D 33): weekly support/resistance in a D1 trend. Uptrend (last D1 close > EMA50 >
        EMA200): the first touch this week of last week's low (+ ws_buf x range) buys; downtrend mirror at last
        week's high. Stop ws_sl x last week's range beyond the level, target ws_tp of the way to the middle
        (0.5 = middle... measured as ws_tp x range from the level), closed after ws_hold_h h. One per week."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'WS' and t - x.t_open >= P['ws_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'ws_time')
        if not hasattr(self, 'ws_wk'):
            wk = {}
            for i in range(len(self.d1t)):
                w = (int(self.d1t[i]) // 86400 + 3) // 7
                h, l = wk.get(w, (-1e18, 1e18))
                wk[w] = (max(h, self.d1h[i]), min(l, self.d1l[i]))
            self.ws_wk = wk
            self.ws_d50 = ind.ema(self.d1c, 50); self.ws_d200 = ind.ema(self.d1c, 200)
            self.ws_done = set()
        day = int(t) // 86400
        w = (day + 3) // 7
        if w in self.ws_done or self.locked or any(x.tag == 'WS' for x in self.pos):
            return
        pw = self.ws_wk.get(w - 1)
        if pw is None:
            return
        hi, lo = pw; rg = hi - lo
        if rg <= 0:
            return
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200:
            return
        c, e5, e2 = self.d1c[jd], self.ws_d50[jd], self.ws_d200[jd]
        up = c > e5 > e2; dn = c < e5 < e2
        if not P['ws_need_trend']:
            up = dn = True
        d = 0
        if up and bid <= lo + P['ws_buf'] * rg:
            d = 1
        elif dn and ask >= hi - P['ws_buf'] * rg:
            d = -1
        if d == 0:
            return
        self.ws_done.add(w)
        entry = ask if d == 1 else bid
        lvl = lo if d == 1 else hi
        sl = lvl - d * P['ws_sl'] * rg
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['ws_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['ws_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('WS', d == 1, lot, entry, round(sl, 2), round(lvl + d * P['ws_tp'] * rg, 2), t, sld)

    def manage_fb(self, bid, ask, t):
        """ENGINE FB (track D 34): failed break of the X1 channel. The H4 candle that just closed poked above
        the highest high of the fb_n H4 candles before it but closed back below that level -> sell (mirror at the
        low); stop fb_sl_pct % beyond the candle's extreme; target fb_tp of the way to the channel middle
        (or fb_rr x risk if > 0); closed after fb_hold_h h, risk fb_risk_pct. One FB at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'FB' and t - x.t_open >= P['fb_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'fb_time')
        j = int(np.searchsorted(self.h4t, t, side='right') - 2)
        n = int(P['fb_n'])
        if j < n + 1 or getattr(self, 'fb_j', -1) == j:
            return
        self.fb_j = j
        if self.locked or any(x.tag == 'FB' for x in self.pos):
            return
        H, L, C = self.h4h, self.h4l, self.h4c
        up = H[j - n:j].max(); dn = L[j - n:j].min(); mid = (up + dn) / 2
        d = 0
        if H[j] > up and C[j] < up:
            d = -1; ext = H[j]
        elif L[j] < dn and C[j] > dn:
            d = 1; ext = L[j]
        if d == 0:
            return
        entry = ask if d == 1 else bid
        sl = ext * (1 - d * P['fb_sl_pct'] / 100.0)
        sld = (entry - sl) * d
        if sld <= 0:
            return
        tp = entry + d * P['fb_rr'] * sld if P['fb_rr'] > 0 else entry + P['fb_tp'] * (mid - entry)
        if (tp - entry) * d <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['fb_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['fb_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('FB', d == 1, lot, entry, round(sl, 2), round(tp, 2), t, sld)

    def manage_t3(self, bid, ask, t):
        """ENGINE T3 (track D 35): D1 close > EMA(t3_trend) and t3_n lower D1 closes in a row -> buy at the new
        day's first tick (sells mirror); exit at the first D1 close beyond EMA(t3_exit_ema) in the trade's
        favour or after t3_days days; stop t3_sl_atr x D1 ATR; risk t3_risk_pct. One T3 at a time."""
        P = self.p
        if not hasattr(self, 't3_tr'):
            self.t3_tr = ind.ema(self.d1c, P['t3_trend']); self.t3_ex = ind.ema(self.d1c, P['t3_exit_ema'])
        j = int(np.searchsorted(self.d1t, t, side='right') - 2)       # last closed D1 candle
        if j < P['t3_trend'] or getattr(self, 't3_j', -1) == j:
            return
        self.t3_j = j
        c = self.d1c
        for x in list(self.pos):
            if x.tag == 'T3':
                d = 1 if x.buy else -1
                if (c[j] - self.t3_ex[j]) * d > 0 or t - x.t_open >= P['t3_days'] * 86400:
                    self.close_pos(x, bid if x.buy else ask, t, 't3_exit')
        if self.locked or any(x.tag == 'T3' for x in self.pos):
            return
        n = int(P['t3_n'])
        dn = all(c[j - i] < c[j - i - 1] for i in range(n))
        up = all(c[j - i] > c[j - i - 1] for i in range(n))
        d = 0
        if c[j] > self.t3_tr[j] and dn:
            d = 1
        elif P['t3_sells'] and c[j] < self.t3_tr[j] and up:
            d = -1
        if d == 0 or self.d1atr[j] <= 0:
            return
        entry = ask if d == 1 else bid
        sld = P['t3_sl_atr'] * self.d1atr[j]
        eq = self.equity(bid, ask)
        lot = eq * P['t3_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['t3_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('T3', d == 1, lot, entry, round(entry - d * sld, 2), 0.0, t, sld)

    def manage_r2(self, bid, ask, t):
        """ENGINE R2 (track D 36): D1 uptrend (close > EMA50 > EMA200) and H4 RSI(r2_n) < r2_lo on the candle
        that just closed -> buy (sells mirror: downtrend and RSI > 100 - r2_lo); exit when H4 RSI > r2_hi
        (< 100 - r2_hi for sells) or after r2_days; stop r2_sl_atr x D1 ATR; risk r2_risk_pct. One R2 at a time."""
        P = self.p
        if not hasattr(self, 'r2_rsi'):
            self.r2_rsi = ind.rsi(self.h4c, int(P['r2_n']))
            self.r2_d50 = ind.ema(self.d1c, 50); self.r2_d200 = ind.ema(self.d1c, 200)
        j = int(np.searchsorted(self.h4t, t, side='right') - 2)
        if j < 3 or getattr(self, 'r2_j', -1) == j:
            return
        self.r2_j = j
        r = self.r2_rsi[j]
        for x in list(self.pos):
            if x.tag == 'R2':
                done = (r > P['r2_hi']) if x.buy else (r < 100 - P['r2_hi'])
                if done or t - x.t_open >= P['r2_days'] * 86400:
                    self.close_pos(x, bid if x.buy else ask, t, 'r2_exit')
        if self.locked or any(x.tag == 'R2' for x in self.pos) or not np.isfinite(r):
            return
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200 or self.d1atr[jd] <= 0:
            return
        c, e5, e2 = self.d1c[jd], self.r2_d50[jd], self.r2_d200[jd]
        d = 0
        if c > e5 > e2 and r < P['r2_lo']:
            d = 1
        elif P['r2_sells'] and c < e5 < e2 and r > 100 - P['r2_lo']:
            d = -1
        if d == 0:
            return
        entry = ask if d == 1 else bid
        sld = P['r2_sl_atr'] * self.d1atr[jd]
        eq = self.equity(bid, ask)
        lot = eq * P['r2_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['r2_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('R2', d == 1, lot, entry, round(entry - d * sld, 2), 0.0, t, sld)

    def manage_y5(self, bid, ask, t):
        """ENGINE Y5 (track D 37): D1 uptrend (last close > EMA50 > EMA200; sells mirror): from y5_from h the
        first touch of yesterday's low + y5_lvl x range buys; stop yesterday's low - y5_sl_buf x range; target
        yesterday's low + y5_tp x range; close at y5_close h; risk y5_risk_pct. One per day."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'Y5' and (h >= P['y5_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'y5_time')
        if getattr(self, 'y5_day', -1) == day or h < P['y5_from'] or h >= P['y5_close'] or self.locked:
            return
        if (day + 3) % 7 >= 5 or any(x.tag == 'Y5' for x in self.pos):
            return
        if not hasattr(self, 'y5_d50'):
            self.y5_d50 = ind.ema(self.d1c, 50); self.y5_d200 = ind.ema(self.d1c, 200)
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200:
            return
        c, e5, e2 = self.d1c[jd], self.y5_d50[jd], self.y5_d200[jd]
        hi, lo = self.d1h[jd], self.d1l[jd]; rg = hi - lo
        if rg <= 0:
            return
        d = 0
        if c > e5 > e2 and bid <= lo + P['y5_lvl'] * rg:
            d = 1
        elif P['y5_sells'] and c < e5 < e2 and ask >= hi - P['y5_lvl'] * rg:
            d = -1
        if d == 0:
            return
        self.y5_day = day
        entry = ask if d == 1 else bid
        sl = lo - P['y5_sl_buf'] * rg if d == 1 else hi + P['y5_sl_buf'] * rg
        tp = lo + P['y5_tp'] * rg if d == 1 else hi - P['y5_tp'] * rg
        sld = (entry - sl) * d
        if sld <= 0 or (tp - entry) * d <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['y5_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['y5_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('Y5', d == 1, lot, entry, round(sl, 2), round(tp, 2), t, sld)

    def manage_am(self, bid, ask, t):
        """ENGINE AM (track D 38): Asian range (am_start-am_end h). In a D1 uptrend (last close > EMA50 > EMA200;
        sells mirror), from am_from h the first touch of range low + am_lvl x range buys; stop beyond the range
        (+ am_sl_buf x range); target range high + am_tp x range; close at am_close h; risk am_risk_pct."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'AM' and (h >= P['am_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'am_time')
        st = getattr(self, 'am_st', None)
        if st is None or st[0] != day:
            st = self.am_st = [day, -1e18, 1e18, False]
        if P['am_start'] <= h < P['am_end']:
            st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if st[3] or h < P['am_from'] or h >= P['am_close'] or self.locked or not st[1] > st[2] or (day + 3) % 7 >= 5:
            return
        if not hasattr(self, 'am_d50'):
            self.am_d50 = ind.ema(self.d1c, 50); self.am_d200 = ind.ema(self.d1c, 200)
        jd = int(np.searchsorted(self.d1t, t, side='right') - 2)
        if jd < 200:
            return
        c, e5, e2 = self.d1c[jd], self.am_d50[jd], self.am_d200[jd]
        hi, lo = st[1], st[2]; rg = hi - lo
        d = 0
        if c > e5 > e2 and bid <= lo + P['am_lvl'] * rg:
            d = 1
        elif c < e5 < e2 and ask >= hi - P['am_lvl'] * rg:
            d = -1
        if d == 0:
            return
        st[3] = True
        entry = ask if d == 1 else bid
        sl = lo - P['am_sl_buf'] * rg if d == 1 else hi + P['am_sl_buf'] * rg
        tp = hi + P['am_tp'] * rg if d == 1 else lo - P['am_tp'] * rg
        sld = (entry - sl) * d
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['am_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['am_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('AM', d == 1, lot, entry, round(sl, 2), round(tp, 2), t, sld)

    def manage_vb(self, bid, ask, t):
        """ENGINE VB (track D 39): volatility breakout. Levels = today's D1 open +- vb_k x yesterday's range;
        from vb_from h the first level hit enters that way (one a day; vb_trend: only with the D1 trend);
        stop = vb_sl x (level - open) back through the open side (1.0 = at the open); target vb_tp x range
        (0 = none); close at vb_close h; risk vb_risk_pct."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'VB' and (h >= P['vb_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'vb_time')
        if getattr(self, 'vb_day', -1) == day or h < P['vb_from'] or h >= P['vb_close'] or self.locked or (day + 3) % 7 >= 5:
            return
        jt = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if jt < 1 or self.d1t[jt] // 86400 != day:
            return
        o = self.d1o[jt]; rg = self.d1h[jt - 1] - self.d1l[jt - 1]
        if rg <= 0:
            return
        k = P['vb_k'] * rg
        d = 1 if ask >= o + k else -1 if bid <= o - k else 0
        if d == 0:
            return
        if P['vb_trend']:
            if not hasattr(self, 'vb_d50'):
                self.vb_d50 = ind.ema(self.d1c, 50)
            if (self.d1c[jt - 1] - self.vb_d50[jt - 1]) * d <= 0:
                return
        self.vb_day = day
        entry = ask if d == 1 else bid
        sld = P['vb_sl'] * k + abs(entry - (o + d * k))
        eq = self.equity(bid, ask)
        lot = eq * P['vb_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['vb_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        tp = round(entry + d * P['vb_tp'] * rg, 2) if P['vb_tp'] > 0 else 0.0
        self.open_pos('VB', d == 1, lot, entry, round(entry - d * sld, 2), tp, t, sld)

    def manage_a2(self, bid, ask, t):
        """ENGINE A2 (track D 40): AF rules in a second quiet window. Range a2_start-a2_end h; if <= a2_max_d1 x
        yesterday's D1 ATR, fade the first touch of top/bottom +- a2_buf x range until a2_last h (once per side);
        TP a2_tp x range, SL a2_sl x range, forced close at a2_last; risk a2_risk_pct. One A2 at a time."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'A2' and (h >= P['a2_last'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'a2_time')
        st = getattr(self, 'a2_st', None)
        if st is None or st[0] != day:
            st = self.a2_st = [day, -1e18, 1e18, set()]
        if P['a2_start'] <= h < P['a2_end']:
            st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if h < P['a2_end'] or h >= P['a2_last'] or self.locked or not st[1] > st[2] or (day + 3) % 7 >= 5:
            return
        rng = st[1] - st[2]
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 1 or self.d1atr[j - 1] <= 0 or rng / self.d1atr[j - 1] > P['a2_max_d1']:
            return
        buf = P['a2_buf'] * rng
        d = -1 if bid >= st[1] + buf else 1 if bid <= st[2] - buf else 0
        if d == 0 or d in st[3] or any(x.tag == 'A2' for x in self.pos):
            return
        st[3].add(d)
        entry = ask if d == 1 else bid
        sld = rng * P['a2_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['a2_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['a2_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('A2', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * max(rng * P['a2_tp'], 0.1), 2), t, sld)

    def manage_a4(self, bid, ask, t):
        """ENGINE A4 (track D 42): AF rules in a second quiet window. Range a4_start-a4_end h; if <= a4_max_d1 x
        yesterday's D1 ATR, fade the first touch of top/bottom +- a4_buf x range until a4_last h (once per side);
        TP a4_tp x range, SL a4_sl x range, forced close at a4_last; risk a4_risk_pct. One A2 at a time."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'A4' and (h >= P['a4_last'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'a4_time')
        st = getattr(self, 'a4_st', None)
        if st is None or st[0] != day:
            st = self.a4_st = [day, -1e18, 1e18, set()]
        if P['a4_start'] <= h < P['a4_end']:
            st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if h < P['a4_end'] or h >= P['a4_last'] or self.locked or not st[1] > st[2] or (day + 3) % 7 >= 5:
            return
        rng = st[1] - st[2]
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 1 or self.d1atr[j - 1] <= 0 or rng / self.d1atr[j - 1] > P['a4_max_d1']:
            return
        buf = P['a4_buf'] * rng
        d = -1 if bid >= st[1] + buf else 1 if bid <= st[2] - buf else 0
        if d == 0 or d in st[3] or any(x.tag == 'A4' for x in self.pos):
            return
        st[3].add(d)
        entry = ask if d == 1 else bid
        sld = rng * P['a4_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['a4_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['a4_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('A4', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * max(rng * P['a4_tp'], 0.1), 2), t, sld)

    def manage_mf(self, bid, ask, t):
        """ENGINE MF (track D 45): Monday quiet-range fade. If Monday's D1 range <= mf_max_d1 x the D1 ATR before
        it, on Tue..weekday mf_last_wd fade the first touch of Monday's high/low +- mf_buf x range (once per side);
        SL mf_sl x range, TP mf_tp x range, close at the end of weekday mf_last_wd; risk mf_risk_pct."""
        P = self.p
        day = int(t) // 86400
        wd = (day + 3) % 7
        for x in list(self.pos):
            if x.tag == 'MF' and (wd > P['mf_last_wd'] or wd == 0 or day - x.t_open // 86400 > 3):
                self.close_pos(x, bid if x.buy else ask, t, 'mf_time')
        if not (1 <= wd <= P['mf_last_wd']) or self.locked:
            return
        mon = day - (wd - 0)
        st = getattr(self, 'mf_st', None)
        if st is None or st[0] != mon:
            st = self.mf_st = [mon, None, set()]
            jm = int(np.searchsorted(self.d1t, mon * 86400, side='left'))
            if jm >= 1 and jm < len(self.d1t) and self.d1t[jm] // 86400 == mon and self.d1atr[jm - 1] > 0:
                rg = self.d1h[jm] - self.d1l[jm]
                if 0 < rg <= P['mf_max_d1'] * self.d1atr[jm - 1]:
                    st[1] = (self.d1h[jm], self.d1l[jm], rg)
        if st[1] is None or any(x.tag == 'MF' for x in self.pos):
            return
        hi, lo, rg = st[1]
        buf = P['mf_buf'] * rg
        d = -1 if bid >= hi + buf else 1 if bid <= lo - buf else 0
        if d == 0 or d in st[2]:
            return
        st[2].add(d)
        entry = ask if d == 1 else bid
        sld = rg * P['mf_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['mf_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['mf_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('MF', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * P['mf_tp'] * rg, 2), t, sld)

    def manage_n2(self, bid, ask, t):
        """ENGINE N2 (track D 46): second night window. Buy at n2_entry_min, sell at n2_exit_min (server minutes),
        only after a day that moved >= n2_min_prev_pct (n2_any: every day), no Mondays, stop n2_sl_pct %."""
        P = self.p
        mod = (t % 86400) // 60
        day = t // 86400
        for x in list(self.pos):
            if x.tag == 'N2' and (mod >= P['n2_exit_min'] or x.t_open // 86400 != day):
                self.close_pos(x, bid, t, 'n2_exit')
        if getattr(self, 'n2_day', None) == day or not (P['n2_entry_min'] <= mod < P['n2_entry_min'] + 10):
            return
        self.n2_day = day
        if self.locked or (P['n2_skip_monday'] and (day + 3) % 7 == 0) or (day + 3) % 7 >= 5:
            return
        if any(x.tag == 'N2' for x in self.pos):
            return
        if not P['n2_any']:
            j = np.searchsorted(self.d1t, t, side='right') - 2
            prev = abs(self.d1c[j] / self.d1o[j] - 1) * 100 if j >= 0 else 0
            if prev < P['n2_min_prev_pct']:
                return
        sld = ask * P['n2_sl_pct'] / 100.0
        eq = self.equity(bid, ask)
        lot = eq * P['n2_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['n2_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('N2', True, lot, ask, round(ask - sld, 2), 0.0, t, sld)

    def manage_wt(self, bid, ask, t):
        """ENGINE WT (track D 47): week-turn long. Buy Friday at wt_entry_min (server minutes), sell Monday at
        wt_exit_min, stop wt_sl_pct %, risk wt_risk_pct; wt_up_week: only if the week (Mon open -> now) is up."""
        P = self.p
        day = int(t) // 86400
        wd = (day + 3) % 7
        mod = (int(t) % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'WT' and ((wd == 0 and mod >= P['wt_exit_min']) or (1 <= wd <= 3)):
                self.close_pos(x, bid, t, 'wt_exit')
        if wd != 4 or getattr(self, 'wt_day', None) == day or not (P['wt_entry_min'] <= mod < P['wt_entry_min'] + 10):
            return
        self.wt_day = day
        if self.locked or any(x.tag == 'WT' for x in self.pos):
            return
        if P['wt_up_week']:
            jm = int(np.searchsorted(self.d1t, (day - 4) * 86400, side='left'))
            if jm >= len(self.d1t) or bid <= self.d1o[jm]:
                return
        sld = ask * P['wt_sl_pct'] / 100.0
        eq = self.equity(bid, ask)
        lot = eq * P['wt_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['wt_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('WT', True, lot, ask, round(ask - sld, 2), 0.0, t, sld)

    def manage_qb(self, bid, ask, t):
        """ENGINE QB (track D 48): quiet-day H1 band fade. While today's range so far < qb_max_day x yesterday's
        D1 ATR, an H1 close outside Bollinger(20, qb_k) is faded toward the middle band; stop qb_sl x band width
        beyond the close; close at qb_close h; entries qb_from..qb_last h; risk qb_risk_pct. One QB at a time."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'QB' and (h >= P['qb_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'qb_time')
        if not hasattr(self, 'qb_m'):
            c = self.h1['c'].astype(float); n = 20
            cs = np.cumsum(np.r_[0.0, c]); cs2 = np.cumsum(np.r_[0.0, c * c])
            m = np.full(len(c), np.nan); sd = np.full(len(c), np.nan)
            m[n - 1:] = (cs[n:] - cs[:-n]) / n
            sd[n - 1:] = np.sqrt(np.maximum((cs2[n:] - cs2[:-n]) / n - m[n - 1:] ** 2, 0))
            self.qb_m, self.qb_sd = m, sd
        j = int(np.searchsorted(self.h1t, t, side='right') - 2)
        if j < 25 or getattr(self, 'qb_j', -1) == j:
            return
        self.qb_j = j
        if h < P['qb_from'] or h > P['qb_last'] or self.locked or (day + 3) % 7 >= 5 or any(x.tag == 'QB' for x in self.pos):
            return
        jt = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if jt < 1 or self.d1t[jt] // 86400 != day or self.d1atr[jt - 1] <= 0:
            return
        k0 = int(np.searchsorted(self.h1t, self.d1t[jt], side='left'))
        if k0 > j:
            return
        dr = self.h1['h'][k0:j + 1].max() - self.h1['l'][k0:j + 1].min()
        if dr >= P['qb_max_day'] * self.d1atr[jt - 1]:
            return
        m, sd = self.qb_m[j], self.qb_sd[j]
        if not (sd > 0):
            return
        c = self.h1['c'][j]
        up, lo = m + P['qb_k'] * sd, m - P['qb_k'] * sd
        d = -1 if c > up else 1 if c < lo else 0
        if d == 0:
            return
        entry = ask if d == 1 else bid
        sld = abs(entry - c) + P['qb_sl'] * (up - lo)
        tp = m
        if (tp - entry) * d <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['qb_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['qb_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('QB', d == 1, lot, entry, round(entry - d * sld, 2), round(tp, 2), t, sld)

    def manage_rn(self, bid, ask, t):
        """ENGINE RN (track D 49): round-number fade. When bid crosses a multiple of rn_step that was not touched in
        the last rn_fresh_h hours, fade it (cross up -> sell, cross down -> buy); stop rn_sl_atr x yesterday's D1 ATR,
        target rn_tp_atr x D1 ATR; entries rn_from..rn_last h; close at rn_close h; risk rn_risk_pct. One RN at a time."""
        P = self.p
        day = int(t) // 86400
        h = (int(t) % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'RN' and (h >= P['rn_close'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'rn_time')
        if not hasattr(self, 'rn_last_touch'):
            self.rn_last_touch = {}; self.rn_prev = bid
            return
        prev = self.rn_prev; self.rn_prev = bid
        if prev == bid:
            return
        st = P['rn_step']
        lo, hi = min(prev, bid), max(prev, bid)
        k0 = math.ceil(lo / st - 1e-9); k1 = math.floor(hi / st + 1e-9)
        if k1 < k0:
            return
        fresh = []
        for k in range(k0, k1 + 1):
            lt = self.rn_last_touch.get(k)
            if (lt is None or t - lt >= P['rn_fresh_h'] * 3600) and k * st != prev:
                fresh.append(k)
            self.rn_last_touch[k] = t
        if len(fresh) != 1 or k1 != k0:
            return
        if h < P['rn_from'] or h > P['rn_last'] or self.locked or (day + 3) % 7 >= 5 or any(x.tag == 'RN' for x in self.pos):
            return
        jt = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if jt < 1 or not (self.d1atr[jt - 1] > 0):
            return
        d = -1 if bid > prev else 1
        a = self.d1atr[jt - 1]
        entry = ask if d == 1 else bid
        sld = P['rn_sl_atr'] * a
        eq = self.equity(bid, ask)
        lot = eq * P['rn_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['rn_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('RN', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * P['rn_tp_atr'] * a, 2), t, sld)

    def manage_ib(self, bid, ask, t):
        """ENGINE IB (track D 23): H4 inside bar (high <= mother high and low >= mother low). For the next ib_valid
        H4 candles, the first break of the mother high/low +- ib_buf x mother range enters that way; stop = other
        side of the mother bar, target ib_rr R, closed after ib_hold_h hours, risk ib_risk_pct. One IB at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'IB' and t - x.t_open >= P['ib_hold_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'ib_time')
        j = int(np.searchsorted(self.h4t, t, side='right') - 2)
        if j < 2:
            return
        st = getattr(self, 'ib_st', None)
        if st is None or st[0] != j:
            old = st
            st = self.ib_st = [j, None, 0, 0]
            H, L = self.h4h, self.h4l
            if H[j] <= H[j - 1] and L[j] >= L[j - 1] and H[j - 1] > L[j - 1] and \
                    (H[j - 1] - L[j - 1]) / H[j - 1] * 100.0 >= P['ib_min_mother_pct']:
                st[1] = (H[j - 1], L[j - 1]); st[3] = j
            elif old is not None and old[1] is not None and j - old[3] < P['ib_valid']:
                st[1] = old[1]; st[2] = old[2]; st[3] = old[3]
        if st[1] is None or self.locked or any(x.tag == 'IB' for x in self.pos):
            return
        hi, lo = st[1]
        rg = hi - lo
        buf = P['ib_buf'] * rg
        d = 1 if ask >= hi + buf else -1 if bid <= lo - buf else 0
        if d == 0 or st[2] & (1 if d == 1 else 2) or (st[2] and not P['ib_both']):
            return
        st[2] |= (1 if d == 1 else 2)
        entry = ask if d == 1 else bid
        sl = lo if d == 1 else hi
        sld = abs(entry - sl)
        if sld <= 0:
            return
        eq = self.equity(bid, ask)
        lot = eq * P['ib_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        elif lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['ib_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('IB', d == 1, lot, entry, round(sl, 2), round(entry + d * P['ib_rr'] * sld, 2), t, sld)

    def manage_nr7(self, bid, ask, t):
        """ENGINE N7: yesterday had the narrowest daily range of the last nr_n days -> trade today's first
        break of yesterday's high / low; stop nr_sl x range, target nr_tp x range, close at nr_close_h."""
        P = self.p
        day = t // 86400
        h = (t % 86400) // 3600
        for x in list(self.pos):
            if x.tag == 'N7' and (h >= P['nr_close_h'] or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'n7_time')
        st = getattr(self, 'n7_st', None)
        if st is None or st[0] != day:
            st = self.n7_st = [day, None, 0]
            j = int(np.searchsorted(self.d1t, t, side='right') - 1)
            n = int(P['nr_n'])
            if j > n and self.d1t[j] // 86400 == day:
                rg = self.d1h[j - n:j] - self.d1l[j - n:j]
                if rg[-1] > 0 and rg[-1] <= rg.min():
                    st[1] = (self.d1h[j - 1], self.d1l[j - 1], rg[-1])
        if st[1] is None or h < P['nr_first_h'] or h >= P['nr_close_h'] or self.locked or (day + 3) % 7 >= 5:
            return
        if any(x.tag == 'N7' for x in self.pos):
            return
        hi, lo, rg = st[1]
        buf = P['nr_buf'] * rg
        d = 1 if ask >= hi + buf else -1 if bid <= lo - buf else 0
        if d == 0 or st[2] & (1 if d == 1 else 2) or (st[2] and not P['nr_both']):
            return
        st[2] |= (1 if d == 1 else 2)
        entry = ask if d == 1 else bid
        sld = rg * P['nr_sl']
        eq = self.equity(bid, ask)
        lot = eq * P['nr_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['nr_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('N7', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * rg * P['nr_tp'], 2), t, sld)

    def manage_pny(self, bid, ask, t):
        """ENGINE PN: pre-New-York continuation. Move from the pny_open_h open to pny_check_h;
        if >= pny_min_d1 x yesterday's D1 ATR, enter that way at pny_entry_min, stop pny_sl_frac x move, target pny_rr R."""
        P = self.p
        day = t // 86400
        mod = (t % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'PN' and (mod >= P['pny_close_h'] * 60 or x.t_open // 86400 != day):
                self.close_pos(x, bid if x.buy else ask, t, 'pn_time')
        st = getattr(self, 'pn_st', None)
        if st is None or st[0] != day:
            st = self.pn_st = [day, None, None, False]
        if st[1] is None and mod >= P['pny_open_h'] * 60:
            st[1] = bid
        if st[1] is not None and st[2] is None and mod >= P['pny_check_h'] * 60:
            st[2] = bid - st[1]
        if st[3] or st[2] is None or mod < P['pny_entry_min'] or mod >= P['pny_entry_min'] + 15:
            return
        st[3] = True
        if self.locked or (day + 3) % 7 >= 5:
            return
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 1 or self.d1atr[j - 1] <= 0 or abs(st[2]) < P['pny_min_d1'] * self.d1atr[j - 1]:
            return
        d = 1 if st[2] > 0 else -1
        entry = ask if d == 1 else bid
        sld = abs(st[2]) * P['pny_sl_frac']
        eq = self.equity(bid, ask)
        lot = eq * P['pny_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * P['pny_max_minlot_risk'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('PN', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * sld * P['pny_rr'], 2), t, sld)

    def manage_x3(self, bid, ask, t):
        """ENGINE X3: the X1 channel breakout on H1 candles (x3_n H1 bars), its own small risk."""
        P = self.p
        h1t = self.h1['t']
        k = int(np.searchsorted(h1t, t, side='right') - 1)
        if k != getattr(self, 'x3_k', -1):
            self.x3_k = k
            n = P['x3_n']
            self.x3_pend = []
            if k > n:
                self.x3_pend = [(1, self.h1['h'][k - n:k].max() + P['x3_buf']), (-1, self.h1['l'][k - n:k].min() - P['x3_buf'])]
        for o in list(getattr(self, 'x3_pend', [])):
            d, lv = o
            if (d == 1 and ask >= lv) or (d == -1 and bid <= lv):
                self.x3_pend.remove(o)
                if self.locked:
                    continue
                if P['x3_no_x1'] and any(x.tag in ('X1', 'X3') and (1 if x.buy else -1) == d for x in self.pos):
                    continue
                sp = ask - bid
                op = (max(ask, lv + sp) if d == 1 else min(bid, lv)) if self.gap_tick else (lv + sp if d == 1 else lv)
                sld = op * P['x3_sl_pct'] / 100.0
                lpl = sld * P['contract']
                eq = self.equity(bid, ask)
                lot = eq * P['x3_risk_pct'] / 100.0 / lpl
                if lot < 0.01 and lpl * 0.01 > eq * P['x3_max_minlot_risk'] / 100.0:
                    continue
                lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
                self.open_pos('X3', d == 1, lot, op, round(op - d * sld, 2), round(op + d * op * P['x3_tp_pct'] / 100.0, 2), t, sld)
        if P['x3_be_pct'] > 0:
            for x in self.pos:
                if x.tag != 'X3':
                    continue
                d = 1 if x.buy else -1
                fav = (bid - x.op) if x.buy else (x.op - ask)
                if fav >= x.op * P['x3_be_pct'] / 100.0:
                    ns = round(x.op + d * x.op * P['x3_be_lock_pct'] / 100.0, 2)
                    if (ns - x.sl) * d > 0:
                        x.sl = ns

    def manage_afade(self, bid, ask, t):
        """ENGINE AF: fade the Asian range (af_start..af_end server h) on quiet days:
        sell first touch of the top, buy first touch of the bottom, TP toward the middle."""
        P = self.p
        h = (t % 86400) // 3600
        day = t // 86400
        for x in list(self.pos):
            if x.tag == 'AF' and (h >= P['af_close'] or x.t_open // 86400 != day):
                if P['af_half_h'] > 0:
                    # track A 15: losing at the close hour -> close part, the rest waits for entry (or the deadline)
                    due = x.t_open - x.t_open % 86400 + P['af_close'] * 3600
                    pnl = (bid - x.op) if x.buy else (x.op - ask)
                    if pnl < 0 and t < due + P['af_half_h'] * 3600:
                        if not getattr(x, 'pdone', False):
                            self.partial_close(x, bid if x.buy else ask, t, P['af_half_frac'])
                            x.pdone = True
                            x.tp = x.op
                        continue
                self.close_pos(x, bid if x.buy else ask, t, 'af_time')
        st = getattr(self, 'af_st', None)
        if st is None or st[0] != day:
            st = self.af_st = [day, -1e18, 1e18, set()]
        if P['af_start'] <= h < P['af_end']:
            st[1] = max(st[1], bid); st[2] = min(st[2], bid)
            return
        if h < P['af_end'] or h >= P['af_last'] or self.locked or not st[1] > st[2]:
            return
        if (day + 3) % 7 >= 5:
            return
        rng = st[1] - st[2]
        j = int(np.searchsorted(self.d1t, t, side='right') - 1)
        if j < 1 or self.d1atr[j - 1] <= 0:
            return
        r = rng / self.d1atr[j - 1]
        if r > P['af_max_d1'] or r < P['af_min_d1']:
            return
        if P['af_bal_d1'] > 0 and abs((st[1] + st[2]) / 2 - self.d1c[j - 1]) > P['af_bal_d1'] * self.d1atr[j - 1]:
            return                              # track C 19: Asian range not centred on yesterday's close
        buf = P['af_buf'] * rng
        re = getattr(self, 'af_re', None)
        if P['af_re_h'] > 0 and re and re[0] == day and not re[3] and t - re[2] <= P['af_re_h'] * 3600 \
                and not any(x.tag == 'AF' for x in self.pos):
            d0 = re[1]
            back = (d0 == -1 and ask < st[1]) or (d0 == 1 and bid > st[2])
            if back:
                re[3] = True
                entry = ask if d0 == 1 else bid
                sld = rng * P['af_sl']
                tp = entry + d0 * max(rng * P['af_tp'], 0.1)
                lot = self.equity(bid, ask) * P['af_risk_pct'] * P['af_re_mult'] / 100.0 / (sld * P['contract'])
                if P['fixed_lot'] > 0:
                    lot = P['fixed_lot']
                lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
                xo = self.open_pos('AF', d0 == 1, lot, entry, round(entry - d0 * sld, 2), round(tp, 2), t, sld)
                if xo is not None:
                    xo.af_re = True
                return
        d = -1 if bid >= st[1] + buf else 1 if bid <= st[2] - buf else 0
        if d == 0 or d in st[3] or any(x.tag == 'AF' for x in self.pos):
            return
        if P['af_need_flat'] and any(x.tag in ('S1', 'S4', 'S5', 'S6', 'R') for x in self.pos):
            return
        if P['af_skip_sc_sl'] and getattr(self, 'sc_stop_day', -1) == day:
            return
        if P['af_loss_stop'] and getattr(self, 'af_loss_day', -1) == day:
            return
        st[3].add(d)
        entry = ask if d == 1 else bid
        sld = rng * P['af_sl']
        mid = (st[1] + st[2]) / 2.0
        tp = entry + d * max(rng * P['af_tp'], 0.1)
        eq = self.equity(bid, ask)
        lot = eq * P['af_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * 2 * P['af_risk_pct'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('AF', d == 1, lot, entry, round(entry - d * sld, 2), round(tp, 2), t, sld)

    def manage_gap(self, bid, ask, t):
        """ENGINE G: Monday open gap -> trade back toward Friday's last price."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'G1' and t - x.t_open >= P['gap_max_h'] * 3600:
                self.close_pos(x, bid if x.buy else ask, t, 'gap_time')
        lt = getattr(self, 'gap_last', None)
        self.gap_last = (t, bid)
        wd = (t // 86400 + 3) % 7
        if lt is None or t - lt[0] < P['gap_break_h'] * 3600 or self.locked:
            return
        if (P['gap_daily'] and not (1 <= wd <= 4)) or (not P['gap_daily'] and wd != 0):
            return                                  # track D 44: daily gaps Tue-Fri only
        prev = lt[1]
        gap = bid - prev
        if abs(gap) / prev * 100.0 < P['gap_min_pct'] or any(x.tag == 'G1' for x in self.pos):
            return
        d = -1 if gap > 0 else 1
        entry = ask if d == 1 else bid
        sld = abs(gap) * P['gap_sl_mult']
        eq = self.equity(bid, ask)
        lot = eq * P['gap_risk_pct'] / 100.0 / (sld * P['contract'])
        if P['fixed_lot'] > 0:
            lot = P['fixed_lot']
        if lot < 0.01 and sld * P['contract'] * 0.01 > eq * 2 * P['gap_risk_pct'] / 100.0:
            return
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('G1', d == 1, lot, entry, round(entry - d * sld, 2), round(entry + d * abs(gap) * P['gap_tp_frac'], 2), t, sld)

    def manage_mturn(self, bid, ask, t):
        """ENGINE MT (month turn, research 2026-12-03): long at mt_entry_min (server) on the last trading day of the
        month (next weekday is in a new month), held mt_hold_h hours, stop mt_sl_pct % below entry, no target."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'MT' and t - x.t_open >= P['mt_hold_h'] * 3600:
                if P['mt_loss_hold_h'] > 0 and not getattr(x, 'mt_held', False) and bid < x.op:
                    x.mt_held = True            # track A 14: losing at the exit -> target = entry, wait longer
                    x.tp = x.op
                    continue
                if getattr(x, 'mt_held', False) and t - x.t_open < (P['mt_hold_h'] + P['mt_loss_hold_h']) * 3600:
                    continue
                self.close_pos(x, bid, t, 'mt_exit')
        mod = (t % 86400) // 60
        day = t // 86400
        if getattr(self, 'mt_day', None) == day or not (P['mt_entry_min'] <= mod < P['mt_entry_min'] + 10):
            return
        self.mt_day = day
        d0 = dt.datetime.utcfromtimestamp(t).date()
        nxt = d0 + dt.timedelta(days=1)
        while nxt.weekday() >= 5:
            nxt += dt.timedelta(days=1)
        if nxt.month == d0.month or self.locked or any(x.tag == 'MT' for x in self.pos):
            return
        if P['mt_max_month_pct'] > 0 or P['mt_min_month_pct'] > -99:
            # track C 17: month-to-date move (first D1 open of the month -> now)
            m0 = dt.datetime(d0.year, d0.month, 1).timestamp()
            j0 = int(np.searchsorted(self.d1t, m0, side='left'))
            if j0 < len(self.d1t):
                mpct = (bid / self.d1o[j0] - 1) * 100
                if (P['mt_max_month_pct'] > 0 and mpct > P['mt_max_month_pct']) or mpct < P['mt_min_month_pct']:
                    return
        sld = ask * P['mt_sl_pct'] / 100.0
        lot = self.calc_lot(ask, sld, bid, ask) * P['mt_lot_mult']
        lot = max(0.01, math.floor(lot / 0.01 + 1e-9) * 0.01)
        self.open_pos('MT', True, lot, ask, round(ask - sld, 2), 0.0, t, sld)

    def manage_night(self, bid, ask, t):
        """ENGINE N: long gold from night_entry_min to night_exit_min (server minutes of day)."""
        P = self.p
        mod = (t % 86400) // 60
        for x in list(self.pos):
            if x.tag == 'N1' and (mod >= P['night_exit_min'] or x.t_open // 86400 != t // 86400):
                if P['night_hold_h'] > 0:
                    # losing at the exit time: keep it until it is back at entry (+lock) or the deadline
                    due = x.t_open - x.t_open % 86400 + P['night_exit_min'] * 60
                    if bid < x.op * (1 + P['night_hold_lock_pct'] / 100.0) and t < due + P['night_hold_h'] * 3600:
                        continue
                self.close_pos(x, bid, t, 'night_exit')
        day = t // 86400
        ent = P['night_entry_min']
        if P['night_entry_neg_min'] > 0 and self.night_day != day and P['night_entry_neg_min'] <= mod < P['night_entry_min'] + 10:
            if getattr(self, 'nneg_day', None) != day:
                yday = day - 1
                self.nneg_day = day
                self.nneg = sum(x.net for x in self.trades[-300:] if x.t_close // 86400 == yday) < 0
            if self.nneg:
                ent = P['night_entry_neg_min']   # yesterday the bot lost: enter the night trade earlier
        if self.night_day == day or not (ent <= mod < ent + 10):
            return
        self.night_day = day
        if self.locked or (P['night_skip_monday'] and dt.datetime.utcfromtimestamp(t).weekday() == 0):
            return
        if any(x.tag == 'N1' for x in self.pos):
            return
        sld = ask * P['night_sl_pct'] / 100.0
        mult = P['night_lot_mult']
        if P['night_min_prev_pct'] > 0:      # the tool: how big was yesterday's move?
            j = np.searchsorted(self.d1t, t, side='right') - 2
            prev = abs(self.d1c[j] / self.d1o[j] - 1) * 100 if j >= 0 else 0
            if prev < P['night_min_prev_pct']:
                if P['night_quiet_mult'] <= 0:
                    return
                mult *= P['night_quiet_mult']
        if P['night_big_prev_pct'] > 0 or P['night_need_drift']:
            j = np.searchsorted(self.d1t, t, side='right') - 2
            if j >= 0:
                if P['night_big_prev_pct'] > 0 and abs(self.d1c[j] / self.d1o[j] - 1) * 100 >= P['night_big_prev_pct']:
                    if P['night_big_mult'] <= 0:      # track B 15: after an extreme day, smaller / no night trade
                        return
                    mult *= P['night_big_mult']
                if P['night_need_drift'] and bid <= self.d1c[j] * (1 + P['night_drift_min_pct'] / 100.0):
                    return                            # track C 15: price not above yesterday's close at entry
        if P['night_after_loss_mult'] != 1.0:    # bigger night trade after a losing day of the bot
            yday = t // 86400 - 1
            pl = sum(x.net for x in self.trades if x.t_close // 86400 == yday)
            if pl < 0:
                mult *= P['night_after_loss_mult']
        lot = self.calc_lot(ask, sld, bid, ask) * mult
        lot = max(0.01, math.floor(lot / 0.01 + 1e-9) * 0.01)
        ntp = round(ask * (1 + P['night_tp_pct'] / 100.0), 2) if P['night_tp_pct'] > 0 else 0.0
        self.open_pos('N1', True, lot, ask, round(ask - sld, 2), ntp, t, sld)

    def check_tpull(self, bid, ask, t):
        """ENGINE TP (TIOmarkets article, research 2026-12-04): H4 EMA50 > EMA200 and close > EMA50 (sell = mirror);
        the H1 candle that just closed touched the H1 EMA(tp_ema) and closed back above it as a bullish candle ->
        buy; stop under the lowest low of the last tp_sw H1 candles; target tp_rr x risk; risk tp_risk_pct of equity;
        closed after tp_hold_h hours. One TP trade at a time."""
        P = self.p
        for x in list(self.pos):
            if x.tag == 'TP' and P['tp_be_r'] > 0 and not getattr(x, 'tp_be', False):
                # track C 14: after +tp_be_r x risk, stop to entry + tp_be_lock_r x risk
                r0 = abs(x.tp - x.op) / P['tp_rr']
                mv = (bid - x.op) if x.buy else (x.op - ask)
                if mv >= P['tp_be_r'] * r0:
                    x.tp_be = True
                    x.sl = round(x.op + (1 if x.buy else -1) * P['tp_be_lock_r'] * r0, 2)
            if x.tag == 'TP' and t - x.t_open >= P['tp_hold_h'] * 3600:
                px = bid if x.buy else ask
                if P['tp_loss_hold_h'] > 0 and not getattr(x, 'tp_held', False) and ((px - x.op) if x.buy else (x.op - px)) < 0:
                    x.tp_held = True
                    r = abs(x.op - x.sl)
                    x.tp = round(x.op + (1 if x.buy else -1) * P['tp_loss_tp_r'] * r, 2)
                    continue
                if getattr(x, 'tp_held', False) and t - x.t_open < (P['tp_hold_h'] + P['tp_loss_hold_h']) * 3600:
                    continue
                self.close_pos(x, px, t, 'tp_time')
        if self.locked or any(x.tag == 'TP' for x in self.pos):
            return
        j = np.searchsorted(self.h1t, t, side='right') - 2
        j4 = np.searchsorted(self.h4t, t, side='right') - 2
        if j < 30 or j4 < 210:
            return
        H = self.h1
        a = self.h1atr[j]
        if not a > 0:
            return
        if not hasattr(self, 'tp_e') or self.tp_e is None:
            self.tp_e = self.h1e20 if P['tp_ema'] == 20 else ind.ema(H['c'], P['tp_ema'])
        e = self.tp_e[j]
        c, o, h, l = H['c'][j], H['o'][j], H['h'][j], H['l'][j]
        c4, e50, e200 = self.h4c[j4], self.h4e50[j4], self.h4e200[j4]
        d = 0
        if c4 > e50 > e200 and l <= e < c and c > o:
            d = 1; r = ask - H['l'][j - P['tp_sw'] + 1:j + 1].min()
        elif c4 < e50 < e200 and h >= e > c and c < o:
            d = -1; r = H['h'][j - P['tp_sw'] + 1:j + 1].max() - bid
        if d == 0 or not (0.5 * a < r < 4 * a):
            return
        if P['tp_strong']:
            # track C 20: trigger candle must close beyond the previous candle's high (1) / close (2)
            ref = (H['h'][j - 1] if d == 1 else H['l'][j - 1]) if P['tp_strong'] == 1 else H['c'][j - 1]
            if (c - ref) * d <= 0:
                return
        entry = ask if d == 1 else bid
        lot = self.equity(bid, ask) * P['tp_risk_pct'] / 100.0 / (r * P['contract'])
        if lot < 0.01 and P['tp_max_minlot_risk'] > 0 and r * P['contract'] * 0.01 > self.equity(bid, ask) * P['tp_max_minlot_risk'] / 100.0:
            return                                   # the smallest lot would risk too much on a small account
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('TP', d == 1, lot, entry, round(entry - d * r, 2), round(entry + d * P['tp_rr'] * r, 2), t, a)

    def check_trend(self, bid, ask, t):
        P = self.p
        j = np.searchsorted(self.h1t, t, side='right') - 2      # the H1 candle that just closed
        if j < P['tr_n'] + 2 or not self.h1atr[j] > 0:
            return
        a = self.h1atr[j]
        for x in self.pos:                                       # trail on each closed hour
            if x.tag != 'T1':
                continue
            best = x.op + x.mfe if x.buy else x.op - x.mfe
            ns = round(best - P['tr_trail_atr'] * a if x.buy else best + P['tr_trail_atr'] * a, 2)
            if (x.buy and ns > x.sl) or (not x.buy and ns < x.sl):
                x.sl = ns
        if any(x.tag == 'T1' for x in self.pos) or self.locked:
            return
        if P['tr_safe_hours']:      # ALLYLLA-style filters: rollover and weekend edges
            d = dt.datetime.utcfromtimestamp(t)
            mod = d.hour * 60 + d.minute
            if mod >= 23 * 60 + 45 or mod < 30:
                return                                       # 15 min before / 30 min after rollover
            if d.weekday() == 4 and d.hour >= 21:
                return                                       # last hours before the weekend
            if d.weekday() == 0 and d.hour < 6:
                return                                       # first 6 hours after the market opens
        c = self.h1['c'][j]
        d = 1 if c > self.h1hh[j - 1] else -1 if c < self.h1ll[j - 1] else 0
        if d == 0:
            return
        entry = ask if d == 1 else bid
        sld = P['tr_sl_atr'] * a
        lot = self.equity(bid, ask) * P['tr_risk_pct'] / 100.0 / (sld * P['contract'])
        if lot < 0.01 and P['tr_max_minlot_risk'] > 0 and \
                sld * P['contract'] * 0.01 > self.equity(bid, ask) * P['tr_max_minlot_risk'] / 100.0:
            return                                   # the smallest lot would risk too much
        lot = max(0.01, min(math.floor(lot / 0.01 + 1e-9) * 0.01, P['max_lot']))
        self.open_pos('T1', d == 1, lot, entry, round(entry - d * sld, 2), 0.0, t, a)

    def check_london(self, bid, ask, t, k, tick=False):
        P = self.p
        b1 = int(t) if tick else int(self.b5['t'][k - 1])
        day0 = b1 - b1 % 86400
        if tick and self.ldn_day == day0 and not P['ldn_sar']:
            return
        if P['month_stop_pct'] > 0 and self.balance < self.month_start * (1 - P['month_stop_pct'] / 100.0):
            return
        second = False
        if self.ldn_day == day0:
            # second chance: today's trade was stopped -> trade the break of the OTHER side once
            if not (P['ldn_sar'] and self.ldn_stop and self.ldn_stop[0] == day0 // 86400
                    and self.ldn_second != day0):
                return
            second = True
        h = (b1 % 86400) // 3600
        if h < P['ldn_end'] or h >= min(P['ldn_close'] - 2, P['ldn_last_entry']):
            return
        if P['ldn_skip_from'] <= h < P['ldn_skip_to']:
            return
        box = getattr(self, 'ldn_box', None)
        if box is not None and box[0] == day0:
            hi, lo = box[1], box[2]
        else:
            hi, lo = -1e18, 1e18
            sh = k - 1
            while sh >= 0 and self.b5['t'][sh] >= day0:
                hh = (int(self.b5['t'][sh]) % 86400) // 3600
                if P['ldn_start'] <= hh < P['ldn_end']:
                    hi = max(hi, self.b5['h'][sh]); lo = min(lo, self.b5['l'][sh])
                sh -= 1
            self.ldn_box = (day0, hi, lo)
        if not hi > lo:
            return
        buf = P['ldn_buffer_atr'] * self.atr[k - 1]
        if tick:
            up = (ask >= hi + buf) if P['ldn_stop_on_ask'] else (bid > hi + buf)
            d = 1 if up else -1 if bid < lo - buf else 0
        else:
            c1 = self.b5['c'][k - 1]
            d = 1 if c1 > hi + buf else -1 if c1 < lo - buf else 0
        if d == 0:
            return
        if P['ldn_min_close_pos'] > 0 and not tick:
            h5, l5, c5 = self.b5['h'][k - 1], self.b5['l'][k - 1], self.b5['c'][k - 1]
            if h5 > l5:
                pos = (c5 - l5) / (h5 - l5) if d == 1 else (h5 - c5) / (h5 - l5)
                if pos < P['ldn_min_close_pos']:      # breakout candle closed weak (far from its extreme)
                    if P['ldn_weak_skip_day']:
                        self.ldn_day = day0
                    return
        if second:
            if d != -self.ldn_stop[1]:
                return
            self.ldn_second = day0
        self.ldn_day = day0
        if any(x.tag == 'L1' for x in self.pos):
            return
        entry = ask if d == 1 else bid
        if tick and P['ldn_fill_at_level']:          # stop order filled exactly at its level
            entry = (hi + buf + (ask - bid)) if d == 1 else (lo - buf)
        rng = max(hi - lo, 0.5)
        a5 = self.atr[k - 1]
        if a5 > 0 and not (P['ldn_min_rng_atr'] <= rng / a5 < P['ldn_max_rng_atr']):
            return
        if P['ldn_max_rng_med'] > 0:
            # track B 17: Asian range far above its recent median -> stop (1.75 ranges) too wide, skip
            hist = getattr(self, 'ldn_rhist', None)
            if hist is None:
                hist = self.ldn_rhist = []
            wide = len(hist) >= 5 and rng > P['ldn_max_rng_med'] * float(np.median(hist[-int(P['ldn_med_n']):]))
            hist.append(rng)
            if wide:
                return
        if P['ldn_min_rng_d1'] > 0 or P['ldn_max_rng_d1'] < 99:
            j = np.searchsorted(self.d1t, t, side='right') - 2           # last closed daily candle
            if j >= 0 and self.d1atr[j] > 0 and not (P['ldn_min_rng_d1'] <= rng / self.d1atr[j] < P['ldn_max_rng_d1']):
                return
        if P['ldn_risk_pct'] > 0:      # fixed % of equity lost if the stop is hit
            lot = self.equity(bid, ask) * P['ldn_risk_pct'] / 100.0 / (rng * P['contract'])
            lot = min(lot, P['max_lot'])
        else:
            lot = self.calc_lot(entry, rng, bid, ask) * P['ldn_lot_mult']
        hi1 = np.searchsorted(self.h1t, t, side='right') - 2          # last closed H1 candle
        if hi1 >= 0 and d * (self.h1e50[hi1] - self.h1e200[hi1]) < 0:
            lot *= P['ldn_against_mult']                              # breakout against the H1 trend
            if lot < 0.01 - 1e-9 and P['ldn_against_mult'] == 0:
                return
        lot = max(0.01, math.floor(lot / 0.01 + 1e-9) * 0.01)
        if P['ldn_max_minlot_risk'] > 0 and lot <= 0.01 + 1e-9:
            # small account: the min lot is bigger than the sizing rule wants -> skip if its stop costs too much
            if P['ldn_sl_mult'] * rng * P['contract'] * 0.01 > self.equity(bid, ask) * P['ldn_max_minlot_risk'] / 100.0:
                return
        self.open_pos('L1', d == 1, lot, entry, round(entry - d * P['ldn_sl_mult'] * rng, 2), round(entry + d * P['ldn_tp'] * rng, 2), t, rng)

    def open_trade(self, d, tag, bid, ask, t, a):
        P = self.p
        if P['sc_dir_after_sl']:
            st = getattr(self, 'sc_stop_dir', None)      # (day, direction of the move that stopped a basket)
            if st and st[0] == t // 86400 and d != st[1]:
                return
        if P['max_same_dir'] > 0:
            same = sum(1 for x in self.pos if x.tag in ('S1', 'S4', 'S5', 'S6') and x.buy == (d == 1))
            same += sum(1 for o in self.pend if o.buy == (d == 1))
            if same >= P['max_same_dir']:
                return
        if P['block_leg_dir']:
            # a scalp group already has a recovery leg (price ran 2 ATR against it): no new scalp that way
            legs = [x for x in self.pos if x.tag == 'R']
            if any((x.buy == (d == 1)) or P['block_leg_dir'] == 2 for x in legs):
                return
        if P['sc_vs_x1'] > 0:
            # 1: no scalp against an open X1; 2: only when that X1 is already at break-even (a real trend)
            for x in self.pos:
                if x.tag == 'X1' and x.buy != (d == 1):
                    if P['sc_vs_x1'] == 1 or ((x.sl - x.op) * (1 if x.buy else -1) >= 0):
                        return
        if P['block_adv_atr'] > 0:
            for x in self.pos:
                if x.tag in ('S1', 'S4', 'S5', 'S6') and x.buy == (d == 1):
                    adv = (x.op - bid) if x.buy else (ask - x.op)
                    if adv >= P['block_adv_atr'] * x.atr_e:
                        return
        spread = ask - bid
        if spread > a * P['max_spread_atr']:
            return
        sld = max(a * (P['s6_sl_atr'] if tag == 'S6' and P['s6_sl_atr'] > 0 else P['sl_atr']), spread + 0.01)
        tpd = max(a * (P['s6_tp_atr'] if tag == 'S6' and P['s6_tp_atr'] > 0 else P['tp_atr']), spread + 0.01)
        la = P['limit_atr']
        if P['limit_atr_after_sl'] > 0 and getattr(self, 'sc_stop_day', -1) == int(t) // 86400:
            la = P['limit_atr_after_sl']          # a scalp basket was stopped today: wait for a better price
        px = round(bid - la * a if d == 1 else ask + la * a, 2)
        sl = round(px - sld if d == 1 else px + sld, 2)
        tp = round(px + tpd if d == 1 else px - tpd, 2)
        lot = self.calc_lot(px, sld, bid, ask)
        if P['wk_keep_pct'] > 0 and lot > 0 and self.balance - self.wk_start >= self.wk_start * P['wk_keep_pct'] / 100.0:
            lot = max(0.01, math.floor(lot * P['wk_keep_mult'] / 0.01 + 1e-9) * 0.01)   # week already up X%: smaller scalps
        if getattr(self, '_asia_open', False) and lot > 0:
            lot = max(0.01, math.floor(lot * P['s6_asia_mult'] / 0.01 + 1e-9) * 0.01)
        if P['day_keep_pct'] > 0 and lot > 0 and self.balance - self.day_start >= self.day_start * P['day_keep_pct'] / 100.0:
            lot = max(0.01, math.floor(lot * P['day_keep_mult'] / 0.01 + 1e-9) * 0.01)   # day already up X%: smaller scalps
        if lot <= 0:
            return
        if P['max_open_risk_pct'] > 0:
            eq = self.equity(bid, ask)
            add = sld * lot * P['contract']
            if eq > 0 and self.open_risk_pct(bid, ask) + add / eq * 100 > P['max_open_risk_pct']:
                return
        self.nid += 1
        self.pend.append(Pend(self.nid, tag, d == 1, lot, px, sl, tp, t))


def summary(trades, deposit=5000.0, eq_curve=None):
    net = sum(x.net for x in trades)
    gw = sum(x.net for x in trades if x.net > 0)
    gl = -sum(x.net for x in trades if x.net < 0)
    bal = deposit
    pk = deposit
    dd = 0.0
    for x in sorted(trades, key=lambda x: x.t_close):
        bal += x.net
        pk = max(pk, bal)
        dd = max(dd, (pk - bal) / pk)
    return dict(n=len(trades), net=round(net), pf=round(gw / gl, 2) if gl else 99, dd_pct=round(dd * 100, 2),
                days=len({x.t_open // 86400 for x in trades}))
