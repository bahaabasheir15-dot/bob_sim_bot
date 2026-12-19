// LuxuryDesignEngine — the main reference for Lamma's visual identity (3D gifts, materials, themes).
// Every 3D object in the app is built through ASSET_BUILDERS / buildLuxuryAsset and uses the materials and
// themes defined here. To add a new shape: add a builder to ASSET_BUILDERS (or register one with registerAsset).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * الإعدادات المركزية للهوية البصرية — أي تعديل هنا ينعكس على كامل التصميم
 */
export const LUXURY_THEMES = {
  royal_gold_purple: {
    id: 'royal_gold_purple',
    primaryHex: '#7c3aed',
    secondaryHex: '#2e1065',
    accentHex: '#fbbf24',
    glowColor: 0xfbbf24,
    auraColor: 0xa855f7,
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.75,
    bloomStrength: 0.45,
  },
  celestial_sapphire: {
    id: 'celestial_sapphire',
    primaryHex: '#0284c7',
    secondaryHex: '#0f172a',
    accentHex: '#38bdf8',
    glowColor: 0x38bdf8,
    auraColor: 0x6366f1,
    metalness: 0.85,
    roughness: 0.14,
    clearcoat: 0.85,
    bloomStrength: 0.5,
  },
  imperial_emerald: {
    id: 'imperial_emerald',
    primaryHex: '#059669',
    secondaryHex: '#064e3b',
    accentHex: '#fde047',
    glowColor: 0x34d399,
    auraColor: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.7,
    bloomStrength: 0.4,
  },
};

/**
 * تهيئة الإضاءة والبيئة الفاخرة للمشهد
 */
export function initLuxuryScene(renderer, scene, theme = LUXURY_THEMES.royal_gold_purple) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.9;
  pmrem.dispose();

  const ambient = new THREE.AmbientLight(0xffffff, 0.35);
  const keyLight = new THREE.DirectionalLight(theme.glowColor, 2.2);
  keyLight.position.set(4, 7, 5);
  keyLight.castShadow = true;

  const rimLight = new THREE.PointLight(theme.auraColor, 5, 14);
  rimLight.position.set(-3, 2, -2);

  scene.add(ambient, keyLight, rimLight);
  return { ambient, keyLight, rimLight };
}

/**
 * مولّد خامات إجرائية للنقوش والزخارف واللمعان
 */
export function createOrnamentTexture(theme, pattern = 'diamonds') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, theme.primaryHex);
  grad.addColorStop(1, theme.secondaryHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.25;

  if (pattern === 'diamonds') {
    const step = 64;
    for (let i = -512; i < 1024; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(i + 512, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }
  } else {
    // خطوط حلقية ملكية
    for (let r = 40; r < 340; r += 45) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * خامة معدنية فاخرة قابلة للتخصيص من الثيم
 */
export function createMetalMaterial(theme, colorOverride = null) {
  return new THREE.MeshPhysicalMaterial({
    color: colorOverride ? new THREE.Color(colorOverride) : new THREE.Color(theme.accentHex),
    metalness: theme.metalness,
    roughness: theme.roughness,
    clearcoat: theme.clearcoat,
    clearcoatRoughness: 0.12,
  });
}

/**
 * خامة جوهرة / كريستال متوهجة
 */
export function createGemMaterial(hexColor, emissiveHex = hexColor) {
  return new THREE.MeshPhysicalMaterial({
    color: hexColor,
    emissive: emissiveHex,
    emissiveIntensity: 0.5,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    transmission: 0.45,
    thickness: 0.9,
    ior: 1.7,
  });
}

/**
 * سجل الأشكال (Registry) — لإضافة أي شكل جديد بسهولة عبر طلب من Claude
 */
export const ASSET_BUILDERS = {
  crown: (theme) => {
    const group = new THREE.Group();
    const metal = createMetalMaterial(theme);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.76, 0.42, 32), metal);
    base.castShadow = true;
    group.add(base);

    const gemColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 6), metal);
      spike.position.set(Math.cos(angle) * 0.76, 0.48, Math.sin(angle) * 0.76);
      spike.rotation.z = -Math.cos(angle) * 0.16;
      spike.rotation.x = Math.sin(angle) * 0.16;
      spike.castShadow = true;

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        createGemMaterial(gemColors[i % gemColors.length])
      );
      gem.position.set(Math.cos(angle) * 0.87, 0.05, Math.sin(angle) * 0.87);
      group.add(spike, gem);
    }
    return group;
  },

  giftBox: (theme) => {
    const group = new THREE.Group();
    const tex = createOrnamentTexture(theme, 'diamonds');
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.2,
      metalness: 0.25,
      clearcoat: 0.65,
    });
    const ribbonMat = createMetalMaterial(theme);

    const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.95, 1.4, 5, 0.07), bodyMat);
    base.position.y = 0.475;
    base.castShadow = true;

    const lid = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.28, 1.5, 5, 0.06), bodyMat);
    lid.position.y = 1.09;
    lid.castShadow = true;

    const rib1 = new THREE.Mesh(new RoundedBoxGeometry(0.22, 1.26, 1.54, 3, 0.02), ribbonMat);
    rib1.position.y = 0.62;

    const rib2 = new THREE.Mesh(new RoundedBoxGeometry(1.54, 1.26, 0.22, 3, 0.02), ribbonMat);
    rib2.position.y = 0.62;

    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.22, 0.06, 64, 12, 2, 3), ribbonMat);
    bow.position.y = 1.38;

    group.add(base, lid, rib1, rib2, bow);
    return group;
  },

  portalArch: (theme) => {
    const group = new THREE.Group();
    const metal = createMetalMaterial(theme);

    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 20, 64, Math.PI), metal);
    arch.position.y = -0.2;

    const innerGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.38, 48),
      new THREE.MeshBasicMaterial({
        color: theme.auraColor,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    innerGlow.position.set(0, -0.2, -0.04);

    group.add(arch, innerGlow);
    return group;
  },
};

/** add a shape to the registry from another module (gifts, stage pieces...) */
export function registerAsset(name, builder) { ASSET_BUILDERS[name] = builder; }

/**
 * دالة موحدة لإنشاء أي عنصر مسجل بالاسم والثيم
 */
export function buildLuxuryAsset(assetName, theme = LUXURY_THEMES.royal_gold_purple) {
  const builder = ASSET_BUILDERS[assetName];
  if (!builder) {
    throw new Error(`العنصر "${assetName}" غير مسجل في ASSET_BUILDERS`);
  }
  const mesh = builder(theme);
  // keep anything a builder stored (e.g. an animation tick) and add the asset name and theme
  mesh.userData = { ...mesh.userData, assetName, themeId: theme.id };
  return mesh;
}
