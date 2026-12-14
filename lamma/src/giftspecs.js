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
//   body       'bird' (head, beak, crest, plume tail) or 'beast' (heavier head, no plumes)
//   tier       'common' | 'epic' | 'mythic' (how strong the stage effects are)
//   price      { c: coins } or { g: gems }
//   charm      charm the receiver gets
export const GIFT_SPECS = {
  phoenix: {
    name: 'طائر العنقاء',
    primary: 0x8b35ff,
    secondary: 0xffd23f,
    glow: 0xff4bd8,
    particle: 0xffb3f5,
    duration: 6,
    scale: 1.1,
    fire: true,
    wings: true,
    horns: false,
    spikes: false,
    body: 'bird', tier: 'mythic', price: { g: 99 }, charm: 1500,
  },
};
