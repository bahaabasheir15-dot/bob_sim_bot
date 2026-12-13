// Room lab: top bar with everyone's photo, entry banner, gift combo cards, room music (YouTube link or a file).
// Stand-alone (not the game). Photos here are stand-ins drawn in code; the game will use each player's own photo (P.photo).
(() => {
  const $ = (s) => document.querySelector(s);
  const Q = new URLSearchParams(location.search);

  // ------------------------------------------------ stand-in photos (no real faces): soft studio portrait silhouettes
  const TONES = [['#ff8fb1', '#6b2d8f'], ['#7fd3ff', '#20408f'], ['#ffd27a', '#8f4a1d'], ['#9dffb8', '#1d6b55'], ['#d7a6ff', '#4a2a8f'], ['#ffb07a', '#8f2d3a'], ['#a6c8ff', '#2a3a6b'], ['#ffe08a', '#6b5a1d']];
  function standInPhoto(i) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const [a, b] = TONES[i % TONES.length];
    const bg = g.createRadialGradient(64, 40, 10, 64, 64, 90); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(20,10,40,.55)'; g.beginPath(); g.arc(64, 52, 22, 0, 7); g.fill(); g.beginPath(); g.ellipse(64, 122, 44, 38, 0, Math.PI, 0); g.fill();
    const hl = g.createLinearGradient(0, 0, 128, 128); hl.addColorStop(0, 'rgba(255,255,255,.25)'); hl.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(0, 0, 128, 128);
    return c.toDataURL('image/jpeg', 0.85);
  }
  const NAMES = ['بهاء', 'نور', 'Mido', 'سلمى', 'كريم', 'ليلى', 'يوسف', 'مريم', 'Ziad', 'هنا', 'عمر', 'Hamada'];
  const people = new Map(); let nid = 0;
  const ph = (p, cls = '') => `<i class="ph ${cls}" style="background-image:url(${p.photo})"></i>`;

  // ------------------------------------------------ top bar: everyone in the room, newest first
  function renderTop(newId) {
    const list = [...people.values()].sort((a, b) => b.at - a.at);
    $('#people').innerHTML = list.map((p) => `<i class="ph ${p.id === newId ? 'new' : ''} ${p.vip ? 'ring' : ''}" title="${p.name}" style="background-image:url(${p.photo})"></i>`).join('');
    $('#count span').textContent = list.length;
  }
  // ------------------------------------------------ seats (15): photo always visible
  const seats = Array(15).fill(null);
  const MIC = '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z"/></svg>';
  function renderSeats() {
    $('#seats').innerHTML = seats.map((id, i) => { const p = id != null && people.get(id);
      return `<div class="seat" data-i="${i}">${p ? ph(p, (p.vip ? 'ring ' : '') + (p.talk ? 'talk' : '')) : `<div class="empty">${MIC}</div>`}<span>${p ? p.name : i + 1}</span></div>`; }).join('');
  }

  // ------------------------------------------------ entry banner (queue: one at a time, 3.4 s each)
  const entryQ = []; let entryBusy = false;
  function showEntry(p) { entryQ.push(p); if (!entryBusy) nextEntry(); }
  function nextEntry() {
    const p = entryQ.shift(); if (!p) { entryBusy = false; return; } entryBusy = true;
    const el = document.createElement('div'); el.className = 'ebanner' + (p.vip ? ' vip' : '');
    el.innerHTML = `${ph(p)}<b>${p.name}</b>${p.vip ? '<span class="lv">VIP</span>' : `<span class="lv">Lv ${p.lv}</span>`}<span>دخل الغرفة</span>`;
    $('#entryLane').appendChild(el); setTimeout(() => { el.remove(); nextEntry(); }, 3400);
  }

  // ------------------------------------------------ people join / leave
  function join(o = {}) {
    const i = nid++; const p = { id: i, name: o.name || NAMES[i % NAMES.length], photo: o.photo || standInPhoto(i), vip: o.vip ?? i % 4 === 1, lv: 3 + (i * 7) % 40, at: Date.now() + i };
    people.set(i, p); renderTop(i); showEntry(p);
    const free = seats.indexOf(null); if (o.seat !== false && free >= 0 && free < 8) { seats[free] = i; renderSeats(); }
    return p;
  }

  // ------------------------------------------------ gift combo cards (same sender + gift + receiver within 3.5 s -> x2, x3 ...)
  const cards = []; const GIFTS = { rose: { n: 'وردة كريستال', img: 'rose.png' } };
  function gift(from, to, gid = 'rose', count = 1) {
    const key = `${from.id}|${to.id}|${gid}`; let c = cards.find((k) => k.key === key && !k.leaving);
    if (c) { c.n += count; c.el.querySelector('.combo').innerHTML = `<small>×</small>${c.n}`; bump(c.el.querySelector('.combo')); clearTimeout(c.t); c.t = setTimeout(() => leave(c), 3500); return; }
    if (cards.filter((k) => !k.leaving).length >= 3) leave(cards.find((k) => !k.leaving));
    const g = GIFTS[gid]; const el = document.createElement('div'); el.className = 'gcard';
    el.innerHTML = `${ph(from, from.vip ? 'ring' : '')}<div class="who"><b>${from.name}</b><small>أهدى ${ph(to)} ${to.name}</small></div><i class="gimg" style="background-image:url(${g.img})"></i><div class="combo"><small>×</small>${count}</div>`;
    $('#giftLane').appendChild(el); c = { key, el, n: count, t: setTimeout(() => leave(c), 3500) }; cards.push(c);
  }
  function bump(e) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  function leave(c) { if (!c || c.leaving) return; c.leaving = true; c.el.classList.add('out'); setTimeout(() => { c.el.remove(); cards.splice(cards.indexOf(c), 1); }, 400); }

  // ------------------------------------------------ music: YouTube link (official embedded player) or a file from the phone
  const audio = $('#audio');
  function ytId(u) { const m = String(u).match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(u) ? u : null); }
  function nowPlaying(title) { $('#np').hidden = !title; $('#npTitle').textContent = title || ''; }
  function stopAll() { audio.pause(); audio.removeAttribute('src'); $('#ytBox').innerHTML = ''; nowPlaying(''); }
  $('#ytGo').onclick = () => { const id = ytId($('#ytUrl').value.trim()); if (!id) { $('#ytUrl').style.borderColor = '#ff6a8a'; return; }
    stopAll(); $('#ytBox').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`; nowPlaying('يوتيوب • ' + id); };
  $('#file').onchange = (e) => { const f = e.target.files[0]; if (!f) return; stopAll(); audio.src = URL.createObjectURL(f); audio.play().catch(() => {}); nowPlaying(f.name.replace(/\.[^.]+$/, '')); };
  $('#npStop').onclick = stopAll;
  $('#btnMusic').onclick = () => { $('#sheet').hidden = false; };
  $('#shClose').onclick = () => { $('#sheet').hidden = true; };
  $('#btnJoin').onclick = () => join();
  $('#btnGift').onclick = () => { const a = [...people.values()]; if (a.length > 1) gift(a[1], a[0]); };

  // ------------------------------------------------ demo
  window.lab = { join, gift, people, showEntry, nowPlaying };
  const me = join({ name: 'بهاء', vip: false }); renderSeats();
  if (Q.get('demo')) {
    const at = (ms, f) => setTimeout(f, ms);
    at(400, () => join({ name: 'Hamada', vip: true }));
    at(900, () => join({ name: 'سلمى' }));
    at(1200, () => { const a = [...people.values()]; gift(a[1], me); });
    at(1700, () => { const a = [...people.values()]; gift(a[1], me); });
    at(2100, () => { const a = [...people.values()]; gift(a[2], a[1], 'rose', 5); });
    at(2300, () => { for (let k = 0; k < 6; k++) join({ seat: k < 3 }); people.get(2).talk = true; renderSeats(); });
    at(2500, () => nowPlaying('سهرة الخميس — ريمكس'));
  }
  window.labReady = true;
})();
