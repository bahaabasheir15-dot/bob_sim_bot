// node tools/cards/render.cjs <port> <outdir> id:rarity ...   (serve lamma/ on <port> first; bundle render.js to tools/cards/r.js)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const [port, out, ...jobs] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const j of jobs) { const [id, r, bg] = j.split(':'); const p = await b.newPage(); p.on('pageerror', (e) => console.log(id, 'ERR', e.message));
    await p.goto(`http://127.0.0.1:${port}/tools/cards/render.html?id=${id}&r=${r}${bg ? '&bg=' + bg : ''}`); 
    try { await p.waitForFunction(() => window.__png || window.__err, null, { timeout: 240000 }); } catch (e) { console.log(id, 'timeout'); await p.close(); continue; }
    const d = await p.evaluate(() => window.__png || ''); if (!d) console.log(id, await p.evaluate(() => window.__err)); else { fs.writeFileSync(`${out}/${id}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log(id, 'ok'); }
    await p.close(); }
  await b.close(); })();
