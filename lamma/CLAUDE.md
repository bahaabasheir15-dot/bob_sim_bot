# Lamma — visual design rule (read before any visual work)

**`src/LuxuryDesignEngine.js` is the main reference for every 3D object and luxury visual in the app.**
The user asked for it to be the base of the project; do not bypass it.

- **Themes:** colours, metal/clearcoat values and bloom strength come from `LUXURY_THEMES` (`royal_gold_purple`, `celestial_sapphire`, `imperial_emerald`). To change the look of everything, change it there.
- **Scene setup:** any three.js scene uses `initLuxuryScene(renderer, scene, theme)` (ACES tone mapping, soft shadows, environment reflections, key and rim light).
- **Materials:** use `createMetalMaterial`, `createGemMaterial` and `createOrnamentTexture`. Small local tweaks are fine, for example gold colour, a little emissive or flat facets (see `gold()` and `gem()` in `src/gift3d.js`). Don't build a parallel material system.
- **Shapes:** every 3D shape is a builder in `ASSET_BUILDERS`, created with `buildLuxuryAsset(name, theme)`. New shapes are added there, or with `registerAsset(name, builder)` from another module. The gifts are registered as `gift_<id>` from `src/gift3d.js`.
- **Bloom:** `UnrealBloomPass`, strength from the theme (0.45 for royal gold/purple).
- **Changes to the engine file itself (kept small):**
  - `registerAsset()` was added.
  - `buildLuxuryAsset()` keeps a builder's own `userData`, such as the animation `tick`.
- **Style:** no cartoon drawings anywhere. Everything is materials, light and particles.
- **Who uses it:**
  - The 3D gift stage is `src/gift3d.js` (`GiftStageController`, `playGift3D`, `giftThumbs3D`).
  - Room backgrounds are GPU shaders in `src/shaders.js`. They are not three.js yet. When they move to three.js, they must use the engine's themes.
