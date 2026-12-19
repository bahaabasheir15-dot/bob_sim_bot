// THE GIFT TEMPLATE: every gift made from the template is one entry here, nothing else to write.
// gift3d.js builds the 3D model from it (specModel), registers it in the engine as gift_<id>, and adds its show
// to GIFT_CATALOG; econ.js adds it to the gift list (shop, rooms, majlis, combo cards, thumbnails).
//
// Fields (all colours are hex numbers):
//   name       the name shown in the app (Arabic; add the English/Italian in the translations)
//   primary    main body colour (cut crystal)
//   secondary  metal colour (bones, beak, crest, rings: polished metal)
//   glow       the colour of the light, the aura, the wing tips and the fire core
//   particle   the colour sparks and flames fade from
//   duration   how long the show lasts, in seconds
//   scale      size of the model on the stage (1 = normal)
//   fire       flames rise from the wings, tail and body
//   wings      two crystal wings that beat
//   horns      two curved metal horns on the head
//   spikes     a row of crystal spikes along the back
//   body       'bird' (head, beak, crest, plume tail), 'beast' (heavier head, no plumes),
//              'dragon' (horned head with a jaw, bat wings with a crystal membrane, belly plates, claws, spiked tail),
//              'gem' (a giant brilliant in a metal girdle set with small stones),
//              'crown' (metal band, eight points with stones, crystal cap, orb and cross)
//   wing       colour of a dragon's wing membrane (default: glow)
//   breath     the dragon/bird breathes a cone of flame toward the camera, in two bursts
//   blaze      the gift is born from an explosion of flame
//   face       always faces the camera (with a slow sway) instead of turning
//   approach   halfway through the show it flies up close to the camera, then goes back
//   rays       how many long light rays turn behind the gift (0 = none)
//   fountain   how many sparks of the secondary colour are thrown up and fall back (0 = none)
//   trail      colour of the light ribbons (default: glow)
//   trails     how many light ribbons spiral up around the gift (0 = none)
//   sparkle    how many sparkles turn around it in a slow cloud (0 = none)
//   petals     how many soft glowing petals float around it (0 = none)
//   rings      how many extra glow rings turn around it (0 = none; the stage already has two orbits)
//   pulse      a pulsing light in the gift's colour (default true)
//   model      optional: path of a real 3D model (.glb / .gltf, with its own animations), e.g. 'gifts/phoenix.glb'
//              in public/; while it loads, or if it fails, the built body is shown
//   thumb      optional: a picture for the gift list (rendered from the model), e.g. 'gifts/dragon.png'
//   modelSize, modelRot [x,y,z], anim (clip name), animSpeed, mouth ([x,y,z] or 'auto'), breathDir: how the model is placed
//   mouthM, headM  the mouth and the back of the head in the model's own units (breath direction from them)
//   idle       a model with no animation hovers, sways and leans in when it breathes fire
//   clean      no stage rings, base or rising sparks around the gift
//   rig        dragon motion for a model with no skeleton: wings, tail, neck, legs (see modelfx.js);  ice: frosted blue ice skin
//   sound      a sound file ('gifts/phoenix.ogg') or sounds made on the phone, with a start time in seconds:
//              roar, fire, whoosh, boom, chime, sparkle, fanfare   e.g. 'boom+roar@0.3+fire@1.8'
//   tier       'common' | 'epic' | 'mythic' (how strong the stage effects are)
//   price      { c: coins } or { g: gems }
//   charm      charm the receiver gets
// the dark dragon model's rig, found from its vertices (head to +x, wings along z from |z| 0.15, shoulders at y 0.12,
// tail from x 0.06 back, neck pivot at x 0.3, feet below y -0.2); the motion itself is in modelfx.js
const DRAGON_RIG = { z0: 0.11, z1: 0.22, y0: -0.2, y1: -0.12, py: 0.12, pz: 0.11, ez: 0.28, tx: 0.06, hx: 0.3, hy: 0.02, x0: 0.29, x1: 0.38, ly: -0.2 };
export const GIFT_SPECS = {
  // the ice dragon (our own version of the dark dragon model): frosted blue skin, beating wings, a breath of frost
  phoenix: {
    name: 'التنين الثلجي',
    primary: 0x2a5d9a, secondary: 0xdff6ff, glow: 0x5fd0ff, particle: 0xf2fdff, wing: 0x8fe3ff,
    duration: 6.5, scale: 1.05,
    fire: false, wings: true, horns: true, spikes: true, breath: true, blaze: true, face: true, approach: true, idle: true, clean: true,
    trail: 0x9fe8ff, trails: 0, sparkle: 260, petals: 0, rings: 0, pulse: true,
    sound: 'gifts/dragon-impact.mp3@0.1+boom@0.1+whoosh@1.9+chime@2.1+gifts/dragon-roar.mp3@2.9+whoosh@4.25+sparkle@4.4',
    model: 'gifts/dragon.glb', thumb: 'gifts/icedragon.png', modelSize: 3.1, modelRot: [0, -1.05, 0], ice: true,
    mouthM: [0.47, 0.05, 0], headM: [0.36, 0.1, 0],
    rig: { ...DRAGON_RIG, speed: 0.82, tailAmp: 1.25 }, // slower, wider beats and a longer tail sweep than the dark dragon
    body: 'dragon', tier: 'mythic', price: { g: 99 }, charm: 1500,
  },
  // the dark dragon: a real model ("Dark Evil Dragon with Ripped Leather Wings" by Pigcraft, CC BY 4.0, credit in settings).
  // It is born from an explosion of flame, faces you, flies close and breathes fire twice. No rings or ribbons around it.
  // the fire dragon is now the owner's own video (cut out of its black background, plays with its own sound: vidgift.js)
  dragon: {
    name: 'التنين الناري',
    primary: 0x3a1410, secondary: 0xff9a3c, glow: 0xff5a1a, particle: 0xffd27a, wing: 0xff5a1f,
    duration: 6.5, scale: 1.05,
    fire: false, wings: true, horns: true, spikes: true, breath: true, blaze: true, face: true, approach: true, idle: true, clean: true,
    trail: 0xffa040, trails: 0, sparkle: 140, petals: 0, rings: 0, pulse: true,
    video: 'gifts/firedragon.mp4', thumb: 'gifts/firedragon.webp', modelSize: 3.1, modelRot: [0, -1.05, 0],
    mouthM: [0.47, 0.05, 0], headM: [0.36, 0.1, 0],
    rig: DRAGON_RIG,
    body: 'dragon', tier: 'mythic', price: { g: 149 }, charm: 2200,
  },
  // the lion: "Black-Maned Male Lion - Rigged & Animated" by Animal Animator (CC BY 4.0, credit in settings): it roars on the stage
  lion: {
    name: 'الأسد الذهبي',
    primary: 0xb8741a, secondary: 0xffd36a, glow: 0xffb02e, particle: 0xfff0a8,
    duration: 6.5, scale: 1, face: true, approach: true,
    sound: 'gifts/dragon-impact.mp3@0.1+gifts/dragon-roar.mp3@1.6',
    model: 'gifts/lion.glb', thumb: 'gifts/lion.png', anim: 'Roar', animSpeed: 0.9, modelSize: 5.2, modelRot: [0, -0.7, 0], pulse: false, envI: 0.7,
    body: 'none', tier: 'mythic', price: { g: 89 }, charm: 1300,
  },
  // a luxury off-road car (model from the gift bot): turns on a ring of light with its engine sound
  suv: {
    name: 'سيارة الدفع الرباعي',
    primary: 0x1c2333, secondary: 0xc9d4e6, glow: 0x6fc3ff, particle: 0xdff4ff,
    duration: 6, scale: 1,
    fire: false, wings: false, horns: false, spikes: false, rays: 0, fountain: 0, approach: true,
    trail: 0x7fd0ff, trails: 4, sparkle: 160, petals: 0, rings: 2,
    sound: 'gifts/suv-impact.mp3@0.1+gifts/suv-engine.mp3@0.7+whoosh@3.6',
    model: 'gifts/suv.glb', thumb: 'gifts/suv.png', modelSize: 3.0, modelRot: [0.18, 0, 0],
    body: 'none', tier: 'epic', price: { g: 69 }, charm: 900,
  },
  // the gifts below are real 3D models the owner chose (Sketchfab, CC BY 4.0, credits in settings)
  firebird: { // "Real-time Bones Demo: Phoenix Bird" by Sketchfab, with its own flight animation
    name: 'طائر العنقاء', primary: 0xff7a2a, secondary: 0xffd36a, glow: 0xff9a3c, particle: 0xffe0a0,
    duration: 6, scale: 1, face: true, approach: true, sound: 'whoosh@0.2+chime@1.2+whoosh@3.6',
    model: 'gifts/firebird.glb', thumb: 'gifts/firebird.png', anim: 'fly', animSpeed: 1, modelSize: 4.2, modelRot: [0, 0.6, 0], pulse: false, envI: 0.8,
    body: 'none', tier: 'mythic', price: { g: 49 }, charm: 700,
  },
  bear: { // "bear anim" by blam
    name: 'الدب البني', primary: 0x6b4a2a, secondary: 0xd9b07a, glow: 0xffc07a, particle: 0xfff0d0,
    duration: 5.5, scale: 1, face: true, approach: true, sound: 'gifts/dragon-impact.mp3@0.1+roar@1.3',
    model: 'gifts/bear.glb', thumb: 'gifts/bear.png', anim: 'roar', animSpeed: 1, modelSize: 4.2, modelRot: [0, -0.6, 0], pulse: false, envI: 0.7,
    body: 'none', tier: 'epic', price: { c: 300 }, charm: 30,
  },
  mascot: { // "Cute Dragon Mascot" by Ilse Schulz
    name: 'التنين الصغير', primary: 0x2fb59a, secondary: 0xf4e3c0, glow: 0x7ff0d0, particle: 0xe8fff8,
    duration: 5, scale: 1, face: true, approach: true, idle: true, sound: 'chime@0.2+sparkle@0.6',
    model: 'gifts/mascot.glb', thumb: 'gifts/mascot.png', modelSize: 3.4, modelRot: [0, 2.74, 0], pulse: false, envI: 0.5, emis: 0,
    body: 'none', tier: 'common', price: { c: 100 }, charm: 10,
  },
  earth: { // "Earth 8K" by ADITYA 3D: the earth turns, clouds drift and the moon goes round
    name: 'كوكب الأرض', primary: 0x1d4f8f, secondary: 0xffffff, glow: 0x6fb8ff, particle: 0xdff0ff,
    duration: 6, scale: 1, approach: true, sound: 'whoosh@0.2+chime@1.0',
    model: 'gifts/earth.glb', thumb: 'gifts/earth.png', anim: 'Animation', animSpeed: 1, modelSize: 6.4, modelRot: [0.3, 0, 0], pulse: false,
    body: 'none', tier: 'epic', price: { g: 15 }, charm: 180,
  },
  f117: { // "F-117 with GBU-27 LGB" by Jeyhun1985
    name: 'طائرة الشبح', primary: 0x1a1c22, secondary: 0x9aa4b2, glow: 0x8fb0ff, particle: 0xe0e8ff,
    duration: 5.5, scale: 1, approach: true, idle: true, sound: 'gifts/suv-impact.mp3@0.1+whoosh@0.3+whoosh@3.2',
    model: 'gifts/f117.glb', thumb: 'gifts/f117.png', modelSize: 4.6, modelRot: [0.5, -0.8, 0],
    body: 'none', tier: 'epic', price: { g: 60 }, charm: 800,
  },
  f16: { // "F-16CM PoBIT with GBU-64 JDAM-ER" by Jeyhun1985
    name: 'الطائرة المقاتلة', primary: 0x5a6270, secondary: 0xc9d4e6, glow: 0x8fc8ff, particle: 0xe0f0ff,
    duration: 5.5, scale: 1, approach: true, idle: true, sound: 'gifts/suv-impact.mp3@0.1+whoosh@0.3+boom@2.6+whoosh@3.4',
    model: 'gifts/f16.glb', thumb: 'gifts/f16.png', modelSize: 4.6, modelRot: [0.5, -0.8, 0],
    body: 'none', tier: 'mythic', price: { g: 80 }, charm: 1100,
  },
};

// ---------------------------------------------------------------- video gifts (the owner's own Gemini videos, vidgift.js)
// Each file in gifts/v is a 10 s clip cut out of its black background (colour | mask side by side) with its own sound.
// zoom: how much wider than the screen a landscape clip is drawn (the sides fall off screen, the gift itself stays big).
const VIDEO_OF = {
  lion: ['lion', 1.55], phoenix: ['icedragon', 1.2], f117: ['stealth', 1.35], f16: ['fighter', 1.35],
  suv: ['suv', 1.3], bear: ['bear', 1.6], firebird: ['phoenix', 1.15],
};
for (const [id, [f, zoom]] of Object.entries(VIDEO_OF)) {
  const sp = GIFT_SPECS[id]; if (!sp) continue;
  Object.assign(sp, { video: `gifts/v/${f}.mp4`, thumb: `gifts/v/${f}.webp`, vzoom: zoom }); delete sp.model; delete sp.sound;
}
// new video gifts
const vgift = (name, f, price, charm, zoom, glow) => ({ name, video: `gifts/v/${f}.mp4`, thumb: `gifts/v/${f}.webp`, vzoom: zoom, glow, primary: glow, secondary: 0xffffff, particle: 0xffffff, body: 'none', tier: 'mythic', duration: 10, price, charm });
Object.assign(GIFT_SPECS, {
  falcon: vgift('الصقر الملكي', 'falcon', { g: 60 }, 820, 1.2, 0xffc860),
  pegasus: vgift('الحصان العربي المجنح', 'pegasus', { g: 90 }, 1250, 1.2, 0xffd890),
  vpalace: vgift('القصر الذهبي الطائر', 'palace', { g: 120 }, 1700, 1.4, 0xffc040),
  tiger: vgift('النمر الأبيض', 'tiger', { g: 70 }, 960, 1.5, 0x7fd8ff),
  rosestorm: vgift('عاصفة الورد', 'rosestorm', { c: 300 }, 30, 1.2, 0xff5a7a),
  pharaoh: vgift('قناع الفرعون الذهبي', 'pharaoh', { g: 1000 }, 13000, 1.3, 0xffc860),
});
