"""Build the research-board data file from research/results.jsonl (used by the daily summary task)."""
import json, sys, datetime as dt
src = sys.argv[1] if len(sys.argv) > 1 else 'research/results.jsonl'
out = sys.argv[2] if len(sys.argv) > 2 else 'research/board.json'
rows = [json.loads(l) for l in open(src, encoding='utf-8') if l.strip()]
keys = ['date', 'track', 'idea', 'decision', 'y2023', 'y2024', 'y2025', 'y2026', 'total', 'dd', 'win_pct',
        'acc5k_final', 'acc5k_dd', 'acc2k_final', 'acc2k_dd', 'note']
def norm(r):
    # some runs wrote a nested schema: result / fixed_lot{year} / acct_5000 / acct_2000
    if 'decision' not in r and 'result' in r:
        f = r.get('fixed_lot') or {}
        a5 = r.get('acct_5000') or {}
        a2 = r.get('acct_2000') or {}
        r = dict(date=r.get('date'), track=r.get('track'), idea=r.get('idea'), decision=r.get('result'),
                 y2023=f.get('2023'), y2024=f.get('2024'), y2025=f.get('2025'), y2026=f.get('2026'),
                 total=f.get('all'), dd=f.get('dd'), win_pct=(r.get('trade_win') or [None, None])[-1],
                 acc5k_final=a5.get('final'), acc5k_dd=a5.get('dd'), acc2k_final=a2.get('final'),
                 acc2k_dd=a2.get('dd'), note=r.get('reason'))
    return r
rows = [{k: norm(r).get(k) for k in keys} for r in rows]
meta = [{'label': 'Source', 'value': 'research/results.jsonl on branch claude/bot-analysis-optimization-82i7f1'},
        {'label': 'Built', 'value': dt.datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')},
        {'label': 'Units', 'value': 'y2023..total, dd: simulator, fixed lot per 0.01 ($); acc*: full account runs'}]
json.dump({'rows': rows, 'meta': meta}, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
print(len(rows), 'rows ->', out)
