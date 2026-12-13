// The words room screen: lobby, the two seats, the letter board, chat, reactions, voice and music.
import { p2pOn, NET, W, ROOM, QUICK, EMOJI, TUNES, ROUND_S, TARGET, CHALLENGES, wHost, wJoin, wBot, wLeave, wSend, wChallenge, wAgain, wMe, wOn, wChat, wReact, wMic, wSpeaker, wVolume, wTune, wSong, wMusicOff, wTalking } from './words.js';

const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const MIC_OFF = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/></svg>';
const SPK = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
const SPK_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';

export function initWordsUI({ $, click, Snd, G, getName, openMenu, show, quiet }) {
  let unread = 0, lastLetter = '', lastSc = [0, 0], toastT = 0;
  const panels = ['wrChat', 'wrMusic', 'wrEmo'];
  const open = (id) => { for (const p of panels) $(p).classList.toggle('hidden', p !== id || !$(p).classList.contains('hidden')); if (id === 'wrChat' && !$('wrChat').classList.contains('hidden')) { unread = 0; badge(); $('wrLog').scrollTop = 1e6; } };
  const closeAll = () => { for (const p of panels) $(p).classList.add('hidden'); };
  const badge = () => { $('wrUnread').textContent = unread > 9 ? '9+' : unread; $('wrUnread').classList.toggle('hidden', !unread); };
  const toast = (t) => { const e = $('wrToast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2600); };
  const seat = (who) => $(who === wMe() ? 'wrMe' : 'wrThem');
  const bubble = (who, text, big) => {
    const b = seat(who).querySelector('.wr-bub'); b.textContent = text; b.classList.toggle('big', !!big); b.classList.add('show');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), big ? 2200 : 3800);
  };
  const chip = (text, cls) => { const s = document.createElement('span'); s.textContent = text; s.className = cls; const f = $('wdFeed'); f.prepend(s); while (f.children.length > 10) f.lastChild.remove(); };
  const confetti = () => {
    const c = $('wrConf'); c.textContent = '';
    const cols = ['#ffc83d', '#3de0c0', '#ff8a5c', '#bfb6ff', '#ff4d8a'];
    for (let i = 0; i < 70; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = cols[i % 5]; e.style.animationDuration = 1.8 + Math.random() * 1.8 + 's'; e.style.animationDelay = Math.random() * 0.6 + 's'; c.appendChild(e); }
  };

  W.ui = {
    status: (t) => { $('wdSt').textContent = t; },
    toast,
    react: (who, e) => { bubble(who === 0 ? wMe() : 1 - wMe(), e, true); if (who !== 0) Snd.click(); },
    chat: (who, x) => {
      const d = document.createElement('div');
      if (who < 0) { d.className = 's'; d.textContent = x; } else {
        d.className = who === 0 ? 'm' : 't'; const n = document.createElement('b'); n.textContent = who === 0 ? 'انت' : W.them; d.append(n, x);
        bubble(who === 0 ? wMe() : 1 - wMe(), x);
        if (who === 1 && $('wrChat').classList.contains('hidden')) { unread++; badge(); Snd.coin(); }
      }
      $('wrLog').appendChild(d); while ($('wrLog').children.length > 80) $('wrLog').firstChild.remove(); $('wrLog').scrollTop = 1e6;
    },
    event: (ev, mine) => {
      if (ev.k === 'win') { chip(ev.w, mine ? 'm' : 't'); bubble(ev.who, ev.w); if (mine) Snd.cash(); else Snd.alert(); }
      if (ev.k === 'none') { chip('محدش لحق «' + ev.letter + '»', 's'); Snd.click(); }
      if (ev.k === 'void') { const sp = [...$('wdFeed').children].find((x) => x.textContent === ev.w); if (sp) sp.className = 'x'; toast((mine ? 'اعترضت على' : W.them + ' اعترض على') + ' «' + ev.w + '» — النقطة اتلغت'); }
      if (ev.k === 'over') { if (mine) { confetti(); Snd.cash(); } else Snd.bust(); }
    },
    render,
    late: (t) => { toast(t); $('wdErr').textContent = t; Snd.alert(); },
    net: () => {
      const e = $('wrNet'); if (W.bot || !wOn()) { e.style.display = 'none'; return; } e.style.display = '';
      const stale = NET.last && Date.now() - NET.last > 4000, r = Math.round(NET.rtt);
      e.className = 'wr-net ' + (stale || r > 600 ? 'b' : r > 250 ? 'm' : 'g'); e.querySelector('b').textContent = stale ? 'النت ضعيف' : (r ? r + 'ms' : '') + (p2pOn() ? '' : ' · وسيط');
    },
  };

  function render() {
    const inRoom = W.st !== 'idle' || wOn();
    $('wrLobby').classList.toggle('hidden', inRoom); $('wrRoom').classList.toggle('hidden', !inRoom);
    if (!inRoom) { closeAll(); $('wrOver').classList.add('hidden'); return; }
    const m = wMe(), o = 1 - m, waiting = !wOn();
    $('wrCode').textContent = W.bot ? 'تمرين' : 'أوضة ' + W.code + (waiting ? '  ⧉' : '');
    for (const [id, who, name] of [['wrMe', m, W.name || 'انت'], ['wrThem', o, waiting ? 'مستني صاحبك…' : W.them]]) {
      const S = $(id), sc = W.sc[who] || 0;
      S.querySelector('.wr-av b').textContent = waiting && who === o ? '?' : (name.trim()[0] || '?');
      S.querySelector('.wr-name').textContent = name; S.classList.toggle('empty', waiting && who === o);
      const scE = S.querySelector('.wr-score'); if (scE.textContent !== String(sc)) { scE.textContent = sc; if (sc > lastSc[who]) { scE.classList.remove('bump'); void scE.offsetWidth; scE.classList.add('bump'); } }
      lastSc[who] = sc;
      S.querySelector('.wr-pips').innerHTML = Array.from({ length: TARGET }, (_, i) => '<i class="' + (i < sc ? 'on' : '') + '"></i>').join('');
      const micOn = who === m ? ROOM.mic : W.themMic, em = S.querySelector('.wr-av em');
      em.innerHTML = micOn ? MIC : MIC_OFF; em.className = micOn ? '' : 'off'; em.style.display = W.bot ? 'none' : '';
    }
    const L = $('wdLet'), shown = W.st === 'round' ? W.letter : W.st === 'over' ? (W.winner === m ? '🏆' : '✖') : waiting ? '…' : '؟';
    if (L.textContent !== shown) { L.textContent = shown; L.classList.remove('flip'); void L.offsetWidth; L.classList.add('flip'); if (W.st === 'round' && shown !== lastLetter) { Snd.coin(); $('wdErr').textContent = ''; } lastLetter = shown; }
    L.classList.toggle('dim', W.st !== 'round');
    $('wdRound').textContent = waiting ? 'دوس على الكود فوق تنسخه، ابعته لصاحبك وارجع هنا على طول' : W.st === 'over' ? 'خلص الماتش' : W.n ? 'جولة ' + W.n + ' · أول واحد يوصل ' + TARGET : 'استعد…';
    const canCh = W.last && W.last.who === o && W.ch[m] > 0 && W.last.n >= W.n - (W.st === 'round' ? 1 : 0);
    $('wdCh').classList.toggle('hidden', !canCh); $('wdCh').textContent = 'اعترض على «' + (W.last ? W.last.w : '') + '»: مش كلمة (' + W.ch[m] + ')';
    const sent = W.st === 'round' && W.sent === W.n, inp = $('wdIn'); inp.disabled = W.st !== 'round' || sent;
    inp.placeholder = sent ? 'بعتّ كلمتك.. بنشوف مين أسرع' : W.st === 'round' ? 'اكتب كلمة بحرف ' + W.letter + '…' : waiting ? 'مستني صاحبك…' : 'استنى الحرف الجاي…';
    W.ui.net();
    $('wrMic').innerHTML = ROOM.mic ? MIC : MIC_OFF; $('wrMic').className = 'wr-ic ' + (ROOM.mic ? 'on' : 'off');
    $('wrSpk').innerHTML = ROOM.spk ? SPK : SPK_OFF; $('wrSpk').className = 'wr-ic' + (ROOM.spk ? '' : ' off');
    const mu = ROOM.music; $('wrNow').textContent = mu ? mu.name + (mu.by ? ' — من ' + W.them : '') : ''; $('wrNow').classList.toggle('play', !!mu);
    $('wrMusicB').classList.toggle('on', !!mu);
    for (const b of $('wrTunes').children) b.classList.toggle('on', !!mu && mu.k === 'tune' && mu.id === b.dataset.id);
    // the end of a match
    const over = W.st === 'over';
    if (over && $('wrOver').classList.contains('hidden')) {
      const win = W.winner === m; $('wrCup').textContent = win ? '🏆' : '💪'; $('wrOvT').textContent = win ? 'كسبت الماتش!' : W.them + ' كسب المرة دي';
      $('wrOvS').textContent = 'انت ' + W.sc[m] + '  —  ' + W.sc[o] + ' ' + W.them; $('wrOver').classList.remove('hidden');
    }
    if (!over) $('wrOver').classList.add('hidden');
  }

  // timer ring + who is talking
  setInterval(() => {
    if (G.state !== 'words') return;
    const left = W.st === 'round' ? Math.max(0, W.endsAt - Date.now()) / (ROUND_S * 1000) : 0, r = $('wrRing');
    r.style.strokeDashoffset = (339.3 * (1 - left)).toFixed(1); r.style.stroke = left < 0.25 ? '#ff4d5e' : left < 0.5 ? '#ffc83d' : '#3de0c0';
    if (!W.bot && wOn()) { const t = wTalking(), m = wMe(); seat(m).classList.toggle('talk', t.me); seat(1 - m).classList.toggle('talk', t.them); }
  }, 100);

  // lobby
  const enter = () => { G.state = 'words'; quiet(); show('words'); $('wdSt').textContent = ''; render(); };
  click('mWords', enter);
  click('wdHost', () => wHost(getName()));
  click('wdJoin', () => { const c = $('wdCode').value.replace(/\D/g, ''); if (c.length !== 4) { $('wdSt').textContent = 'اكتب الكود 4 أرقام'; return; } wJoin(getName(), c); });
  click('wdBot', () => { $('wdFeed').textContent = ''; $('wrLog').textContent = ''; wBot(getName()); });
  click('wdBack', () => { wLeave(); openMenu(); });
  click('wrExit', () => { wLeave(); $('wdFeed').textContent = ''; $('wrLog').textContent = ''; unread = 0; badge(); render(); });
  // playing
  const send = () => { const bad = wSend($('wdIn').value); $('wdErr').textContent = bad; if (bad) { const i = $('wdIn'); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); } else $('wdIn').value = ''; };
  click('wdSend', send);
  $('wdIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') send(); });
  click('wdCh', () => wChallenge());
  click('wdAgain', () => { $('wdFeed').textContent = ''; wAgain(); });
  click('wrOvChat', () => open('wrChat'));
  click('wrCode', () => {
    if (W.bot || !W.code) return;
    const done = () => toast('اتنسخ الكود ' + W.code + ' — ابعته وارجع للعبة');
    try { navigator.clipboard.writeText(W.code).then(done, () => toast('الكود: ' + W.code)); } catch (e) { toast('الكود: ' + W.code); }
  });
  // chat and reactions
  $('wrQuick').innerHTML = QUICK.map((q) => '<button>' + q + '</button>').join('');
  $('wrQuick').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { Snd.click(); wChat(e.target.textContent); } });
  const chatSend = () => { wChat($('wrChatIn').value); $('wrChatIn').value = ''; };
  click('wrChatSend', chatSend);
  $('wrChatIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') chatSend(); });
  click('wrChatB', () => open('wrChat'));
  $('wrEmo').innerHTML = EMOJI.map((q) => '<button>' + q + '</button>').join('');
  $('wrEmo').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { Snd.click(); wReact(e.target.textContent); closeAll(); } });
  click('wrEmoB', () => open('wrEmo'));
  for (const b of document.querySelectorAll('#words [data-close]')) b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden'));
  // voice
  click('wrMic', () => wMic(!ROOM.mic));
  click('wrSpk', () => wSpeaker(!ROOM.spk));
  // music
  $('wrTunes').innerHTML = TUNES.map((t) => '<button data-id="' + t.id + '"><i>▶</i>' + t.name + '</button>').join('');
  $('wrTunes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (ROOM.music && ROOM.music.id === b.dataset.id) wMusicOff(); else wTune(b.dataset.id); });
  click('wrMusicB', () => open('wrMusic'));
  click('wrPick', () => $('wrFile').click());
  $('wrFile').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) wSong(f); e.target.value = ''; });
  $('wrVol').addEventListener('input', (e) => wVolume(e.target.value / 100));
  click('wrStop', () => wMusicOff());
  badge();
  window.__words = { W, ROOM }; // for tests
}
