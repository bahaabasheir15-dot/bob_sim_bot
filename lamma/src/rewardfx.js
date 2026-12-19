// Reward chest: whenever the player gets coins or gems, a chest pops up, shakes, opens with a flash,
// coins / gems fly out of it and the amount counts up under it. Tap to close; several rewards wait in a queue.
import { t } from './i18n.js';

const q = []; let busy = false;
const fmt = (n) => String(Math.floor(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function rewardFx(c, g, title) {
  c = Math.max(0, Math.floor(+c || 0)); g = Math.max(0, Math.floor(+g || 0));
  if (!c && !g) return;
  q.push({ c, g, title: title || '' }); if (q.length > 4) q.shift();
  if (!busy) next();
}

function next() {
  const r = q.shift(); if (!r) { busy = false; return; } busy = true;
  const gem = r.g && !r.c, chest = gem ? 'ui/ic/pk_g3.webp' : 'ui/ic/pk_c3.webp';
  const parts = []; const n = 22;
  for (let i = 0; i < n; i++) {
    const isGem = r.g && r.c ? i % 3 === 0 : gem;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, d = 90 + Math.random() * 120;
    parts.push(`<i class="rwp" style="--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px;--fy:${(140 + Math.random() * 120).toFixed(0)}px;--r:${((Math.random() - 0.5) * 720).toFixed(0)}deg;--dl:${(0.55 + Math.random() * 0.25).toFixed(2)}s;--s:${(0.7 + Math.random() * 0.6).toFixed(2)};background-image:url(ui/px/${isGem ? 'diamond' : 'coin'}.webp)"></i>`);
  }
  const amt = (v, k) => v ? `<span class="rwa"><img src="ui/px/${k}.webp" alt=""><b data-to="${v}">0</b></span>` : '';
  const el = document.createElement('div'); el.className = 'rwfx';
  el.innerHTML = `<div class="rw-in">${r.title ? `<h3>${r.title}</h3>` : ''}<div class="rw-stage"><b class="rw-rays"></b><b class="rw-flash"></b><img class="rw-chest" src="${chest}" alt="">${parts.join('')}</div>
    <div class="rw-amt">${amt(r.c, 'coin')}${amt(r.g, 'diamond')}</div><small>${t('اضغط للمتابعة')}</small></div>`;
  document.body.appendChild(el);
  // count up after the chest opens
  setTimeout(() => {
    el.classList.add('open');
    el.querySelectorAll('[data-to]').forEach((b) => {
      const to = +b.dataset.to, t0 = performance.now(), dur = 900;
      const step = (now) => { const k = Math.min(1, (now - t0) / dur); b.textContent = '+' + fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && b.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }, 650);
  let gone = false;
  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); next(); }, 300); };
  el.addEventListener('click', close);
  setTimeout(close, 3200);
}
