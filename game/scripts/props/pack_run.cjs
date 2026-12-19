const { chromium } = require('playwright'); const fs = require('fs');
const P = Math.PI;
const C = '5f767269-Cars/Models/', Q = 'bba39383-Realistic_Car_Pack_-_Nov_2018/Realistic Car Pack - Nov 2018/FBX/', W = 'e94f1b9c-LP_WeaponsPack_UNITY/LP_WeaponsPack (UNITY)/Models/';
const SPECS = [
  ...[1, 2, 3, 4, 5].map((i) => ({ key: 'car' + i, url: C + `Car_0${i}.glb`, rot: [['y', P / 2]], len: [4.2, 4.9, 4.7, 4.7, 4.9][i - 1], ground: true, wheels: '^Tire', tex: 512 })),
  { key: 'cop', url: Q + 'Cop.fbx', rot: [['x', -P / 2], ['y', -P / 2]], len: 4.6, ground: true, wheels: 'Wheel' },
  { key: 'taxi', url: Q + 'Taxi.fbx', rot: [['x', -P / 2], ['y', -P / 2]], len: 4.6, ground: true, wheels: 'Wheel' },
  { key: 'pistol', url: W + 'Wep_Pistol.fbx', rot: [['y', -P / 2]], len: 0.22, tex: 128 },
  { key: 'smg', url: W + 'Wep_UZI.fbx', rot: [['y', -P / 2]], len: 0.36, tex: 128 },
  { key: 'shotgun', url: W + 'Wep_Shotgun.fbx', rot: [['y', -P / 2]], len: 0.95, tex: 128 },
  { key: 'rifle', url: W + 'Wep_AK47.fbx', rot: [['y', -P / 2]], len: 0.88, tex: 128 },
  { key: 'dog', url: '8a39706a-Dog1.1/Dog/DogGlb.glb', rot: [['y', P / 2]], len: 0.95, ground: true, anims: ['_Walk', '_Run', '_Idle', '_Sit_Loop', '_Bark'], map: '8a39706a-Dog1.1/Dog/BlackDog.png', tex: 256 },
  { key: 'ammo', url: 'adc3d51d-PSXAmmoBoxes/PSXAmmoBoxes/Large Ammo Box/large_ammo_box_240.fbx', rot: [], len: 0.5, ground: true, tex: 128 },
  { key: 'medkit', url: '350f0bdd-DEMO_HealingItems_3Dexter/DEMO/Mesh/FBX (Unity, UE, etc)/DEMO_MedKit.fbx', rot: [], len: 0.45, ground: true, tex: 256 },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PE', e.message));
  await p.goto('http://127.0.0.1:8770/pk.html');
  await p.evaluate((l) => window.setTex(l), fs.readFileSync('tex.txt', 'utf8').trim().split('\n'));
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  const out = fs.existsSync('props.json') ? JSON.parse(fs.readFileSync('props.json')) : {};
  for (const sp of SPECS) {
    if (only && !only.includes(sp.key)) continue;
    const r = await p.evaluate((sp) => { if (sp.wheels) sp.wheels = new RegExp(sp.wheels, 'i'); return window.pack(sp); }, sp);
    out[sp.key] = { b64: r.b64, size: r.size }; console.log(sp.key, Math.round(r.b64.length / 1024) + 'KB', r.size.map((v) => v.toFixed(2)).join(' x '));
  }
  fs.writeFileSync('props.json', JSON.stringify(out));
  const groups = [['car1', 'car2', 'car3', 'car4', 'car5', 'cop', 'taxi'], ['pistol', 'smg', 'shotgun', 'rifle'], ['dog', 'ammo', 'medkit']];
  for (const [gi, g] of groups.entries()) for (const cam of (gi === 0 ? ['side', 'front'] : ['side'])) {
    const items = g.filter((k) => out[k]).map((k) => ({ b64: out[k].b64, size: out[k].size, view: gi === 1 ? 4 : 1 }));
    const d = await p.evaluate(([it, cam]) => window.preview(it, cam), [items, cam]);
    fs.writeFileSync(`pv${gi}_${cam}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
})();
