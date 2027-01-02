// ============================================================================
// AETHERCRAFT — Console-Grade WebGL2 Rendering Engine
// Shadow Maps, HDR Post-FX, Bloom, God Rays, Clouds, Viewmodel, Particles & Wildlife
// ============================================================================

import {
  B, BLOCKS, ITEM, ITEMS, TEX, RENDER, CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL,
  BALANCE_CONFIG, getDef, isShieldItem, isBedBlock, isBedItem, getBedColorByItemId,
  BED_COLORS, isTorchBlock, isDoorBlock, isAnvilBlock, isItemEnchanted, getEnchantGlintColor,
  getDifficultyConfig,
} from './constants.js';
import { BIOME } from './biomes.js';
import { STRUCT_TYPE } from './structures.js';
import {
  VILLAGER_PROFESSIONS, PROFESSION_IDS, JOB_SITE_TO_PROFESSION,
  generateVillagerOffers, createVillagerRep, getOfferListSignature,
} from './villagers.js';
import {
  SHADOW_VERT, SHADOW_FRAG, WORLD_VERT, WORLD_FRAG,
  SKY_VERT, SKY_FRAG, CLOUD_VERT, CLOUD_FRAG,
  SOLID_VERT, SOLID_FRAG, GLOW_VERT, GLOW_FRAG,
  VIEWMODEL_VERT, VIEWMODEL_FRAG,
  CRACK_VERT, CRACK_FRAG,
  BRIGHT_FRAG, BLUR_FRAG, COMPOSITE_FRAG,
} from './shaders.js';

// Shared symmetric viewmodel specification used identically by BOTH Right Hand (side=+1) and Left Hand (side=-1).
// Left-hand mirrors ONLY X offset (offset[0] * side) and Y/Z rotation (rotation[1] * side, rotation[2] * side).
export function getViewmodelSpec(itemId) {
  const def = itemId != null ? getDef(itemId) : null;
  if (!def) {
    return {
      category: 'FLAT_ITEM',
      meshType: 'hand',
      scale: [1, 1, 1],
      offset: [0.56, -0.44, -0.98],
      rotation: [-0.25, -0.42, 0.24],
    };
  }
  if (isBedBlock(itemId) || isBedItem(itemId)) {
    return {
      category: 'BED',
      meshType: 'bed',
      scale: [1, 1, 1],
      offset: [0.54, -0.46, -1.04],
      rotation: [0.24, -0.56, 0.08],
    };
  }
  if (itemId === B.ANVIL || itemId === B.ANVIL_CHIPPED || itemId === B.ANVIL_DAMAGED) {
    return {
      category: 'BLOCK',
      meshType: 'anvil',
      scale: [1, 1, 1],
      offset: [0.56, -0.46, -1.05],
      rotation: [0.22, -0.58, 0.0],
    };
  }
  if (isTorchBlock(itemId) || itemId === B.LANTERN || itemId === B.REDSTONE_TORCH || itemId === B.REDSTONE_TORCH_OFF) {
    return {
      category: 'TORCH',
      meshType: itemId === B.LANTERN ? 'lantern' : (itemId === B.REDSTONE_TORCH || itemId === B.REDSTONE_TORCH_OFF ? 'redstone_torch' : 'torch'),
      scale: [1, 1, 1],
      offset: [0.54, -0.42, -0.98],
      rotation: [0.16, -0.46, 0.14],
    };
  }
  if (isShieldItem(itemId)) {
    return {
      category: 'SHIELD',
      meshType: 'shield',
      scale: [1, 1, 1],
      offset: [0.56, -0.38, -0.94],
      rotation: [0.0, -0.52, 0.08],
      blockOffset: [0.26, -0.19, -0.78],
      blockRotation: [0.0, -0.22, 0.05],
    };
  }
  if (def.isBlock) {
    return {
      category: 'BLOCK',
      meshType: 'block',
      scale: [1, 1, 1],
      offset: [0.56, -0.46, -1.05],
      rotation: [0.22, -0.58, 0.0],
    };
  }
  if (def.toolType === 'bow') {
    return {
      category: 'TOOL',
      meshType: 'bow',
      scale: [1, 1, 1],
      offset: [0.46, -0.35, -0.90],
      rotation: [-0.08, -0.28, 0.10],
      drawOffset: [0.28, -0.20, -0.76],
      drawRotation: [-0.02, -0.10, 0.04],
    };
  }
  if (def.toolType === 'crossbow') {
    return {
      category: 'TOOL',
      meshType: 'crossbow',
      scale: [1, 1, 1],
      offset: [0.38, -0.36, -0.82],
      rotation: [0.0, -0.12, 0.0],
      drawOffset: [0.28, -0.26, -0.74],
      drawRotation: [0.04, -0.05, 0.0],
    };
  }
  if (itemId === ITEM.TRIDENT || def.toolType === 'trident') {
    return {
      category: 'TOOL',
      meshType: 'trident',
      scale: [1, 1, 1],
      offset: [0.54, -0.38, -0.96],
      rotation: [-0.14, -0.36, 0.16],
      drawOffset: [0.64, -0.06, -0.68],
      drawRotation: [0.88, -0.18, 0.10],
    };
  }
  if (itemId === ITEM.FISHING_ROD || def.toolType === 'fishing_rod') {
    return {
      category: 'TOOL',
      meshType: 'fishing_rod',
      scale: [1, 1, 1],
      offset: [0.54, -0.40, -0.96],
      rotation: [-0.18, -0.36, 0.18],
    };
  }
  if (itemId === ITEM.TOTEM_OF_UNDYING || def.special === 'totem') {
    return {
      category: 'FLAT_ITEM',
      meshType: 'totem',
      scale: [1, 1, 1],
      offset: [0.52, -0.40, -0.94],
      rotation: [-0.10, -0.38, 0.12],
    };
  }
  if (
    def.toolType ||
    def.special === 'scanner' || def.special === 'excavator' || def.special === 'flint_steel' ||
    def.special === 'bucket' || def.special === 'water_bucket' || def.special === 'lava_bucket' ||
    def.special === 'milk_bucket' || def.special === 'shears' ||
    def.special === 'saddle' || def.special === 'boat' || def.special === 'boat_chest'
  ) {
    return {
      category: 'TOOL',
      meshType: def.toolType || def.special,
      scale: [1, 1, 1],
      offset: [0.56, -0.44, -0.98],
      rotation: [-0.25, -0.42, 0.24],
    };
  }
  return {
    category: 'FLAT_ITEM',
    meshType: (def.special === 'xp_bottle' || def.special === 'honey_bottle' || def.potionEffect) ? 'potion'
      : (itemId === ITEM.ENCHANTED_BOOK ? 'book' : 'flat'),
    scale: [1, 1, 1],
    offset: [0.56, -0.44, -0.98],
    rotation: [-0.20, -0.44, 0.20],
  };
}

// ---- Minimal Fast Mat4 Library (column-major Float32Array) ----
export const M4 = {
  create: () => new Float32Array(16),
  identity(out) {
    out.fill(0);
    out[0] = out[5] = out[10] = out[15] = 1;
    return out;
  },
  multiply(out, a, b) {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let row = 0; row < 4; row++) {
        r[c * 4 + row] =
          a[0 * 4 + row] * b[c * 4 + 0] +
          a[1 * 4 + row] * b[c * 4 + 1] +
          a[2 * 4 + row] * b[c * 4 + 2] +
          a[3 * 4 + row] * b[c * 4 + 3];
      }
    }
    out.set(r);
    return out;
  },
  perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy * 0.5);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  },
  ortho(out, l, r, b, t, n, f) {
    out.fill(0);
    out[0] = 2 / (r - l);
    out[5] = 2 / (t - b);
    out[10] = -2 / (f - n);
    out[12] = -(r + l) / (r - l);
    out[13] = -(t + b) / (t - b);
    out[14] = -(f + n) / (f - n);
    out[15] = 1;
    return out;
  },
  lookAt(out, eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  },
  invert(out, m) {
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return out;
    det = 1.0 / det;
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  },
  translate(out, m, x, y, z) {
    const t = M4.identity(M4.create());
    t[12] = x; t[13] = y; t[14] = z;
    return M4.multiply(out, m, t);
  },
  scale(out, m, x, y, z) {
    const s = M4.identity(M4.create());
    s[0] = x; s[5] = y; s[10] = z;
    return M4.multiply(out, m, s);
  },
  rotateY(out, m, rad) {
    const r = M4.identity(M4.create());
    const c = Math.cos(rad), s = Math.sin(rad);
    r[0] = c; r[2] = -s; r[8] = s; r[10] = c;
    return M4.multiply(out, m, r);
  },
  rotateX(out, m, rad) {
    const r = M4.identity(M4.create());
    const c = Math.cos(rad), s = Math.sin(rad);
    r[5] = c; r[6] = s; r[9] = -s; r[10] = c;
    return M4.multiply(out, m, r);
  },
  rotateZ(out, m, rad) {
    const r = M4.identity(M4.create());
    const c = Math.cos(rad), s = Math.sin(rad);
    r[0] = c; r[1] = s; r[4] = -s; r[5] = c;
    return M4.multiply(out, m, r);
  },
};

// Extract 6 view frustum planes from ViewProj matrix for chunk culling
function extractFrustum(vp) {
  const planes = [];
  const row = (i) => [vp[i], vp[4 + i], vp[8 + i], vp[12 + i]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  const add = (a, b, s) => {
    const p = [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2], a[3] + s * b[3]];
    const inv = 1 / (Math.hypot(p[0], p[1], p[2]) || 1);
    planes.push([p[0] * inv, p[1] * inv, p[2] * inv, p[3] * inv]);
  };
  add(r3, r0, 1); add(r3, r0, -1);
  add(r3, r1, 1); add(r3, r1, -1);
  add(r3, r2, 1); add(r3, r2, -1);
  return planes;
}

function boxInFrustum(planes, minX, minY, minZ, maxX, maxY, maxZ) {
  for (let i = 0; i < 6; i++) {
    const p = planes[i];
    const px = p[0] >= 0 ? maxX : minX;
    const py = p[1] >= 0 ? maxY : minY;
    const pz = p[2] >= 0 ? maxZ : minZ;
    if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) return false;
  }
  return true;
}

// Helper to build a unit cube vertex array for solid colored objects (pos3, norm3, col3)
function buildColoredCubeVerts(col = [1, 1, 1]) {
  const verts = [];
  const faces = [
    { n: [0, 1, 0], pts: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]] },
    { n: [0, -1, 0], pts: [[-0.5, -0.5, 0.5], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5]] },
    { n: [1, 0, 0], pts: [[0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5]] },
    { n: [-1, 0, 0], pts: [[-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5]] },
    { n: [0, 0, 1], pts: [[-0.5, 0.5, 0.5], [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5]] },
    { n: [0, 0, -1], pts: [[0.5, 0.5, -0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5]] },
  ];
  for (const f of faces) {
    const idx = [0, 1, 2, 0, 2, 3];
    for (const k of idx) {
      verts.push(...f.pts[k], ...f.n, ...col);
    }
  }
  return new Float32Array(verts);
}

// Helper for 3D selection wireframe cube edges
function buildWireCubeVerts() {
  const s = 0.504;
  const c = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
    [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const out = [];
  for (const [a, b] of edges) {
    out.push(...c[a], 0, 1, 0, 1, 1, 1);
    out.push(...c[b], 0, 1, 0, 1, 1, 1);
  }
  return new Float32Array(out);
}

// Helper for 10-stage progressive block cracking textured unit cube (pos3, uv2)
function buildTexturedUnitCubeVerts() {
  const s = 0.5;
  const verts = [];
  const faces = [
    [[-s, s, -s], [-s, s, s], [s, s, s], [s, s, -s]],
    [[-s, -s, s], [-s, -s, -s], [s, -s, -s], [s, -s, s]],
    [[s, s, s], [s, -s, s], [s, -s, -s], [s, s, -s]],
    [[-s, s, -s], [-s, -s, -s], [-s, -s, s], [-s, s, s]],
    [[-s, s, s], [-s, -s, s], [s, -s, s], [s, s, s]],
    [[s, s, -s], [s, -s, -s], [-s, -s, -s], [-s, s, -s]],
  ];
  const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
  const idx = [0, 1, 2, 0, 2, 3];
  for (const pts of faces) {
    for (const k of idx) {
      verts.push(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1]);
    }
  }
  return new Float32Array(verts);
}

function parseColorToRgb(str) {
  if (!str) return [0.75, 0.52, 0.99];
  if (str.startsWith('rgb')) {
    const m = str.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [parseInt(m[1], 10) / 255, parseInt(m[2], 10) / 255, parseInt(m[3], 10) / 255];
  }
  const hex = str.replace('#', '');
  if (hex.length === 6) {
    const n = parseInt(hex, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  return [0.75, 0.52, 0.99];
}

export class Renderer {
  constructor(canvas, atlas, opts = {}) {
    this.canvas = canvas;
    this.atlas = atlas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is required to run Aethercraft.');
    this.gl = gl;

    // Detect hardware GPU vs CPU software rasterizer for ideal out-of-the-box frame pacing
    let gpuName = '';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    this.isSoftwareGPU = /swiftshader|llvmpipe|softpipe|mesa offscreen|basic render/i.test(gpuName);
    this.isMobile = (typeof window !== 'undefined') && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.gpuName = gpuName || 'GPU';

    // Optional HDR half-float render target support (use fast RGBA8 on CPU software rasterizers)
    this.extFloat = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    this.useHDR = Boolean(this.extFloat) && !this.isSoftwareGPU;

    // Graphics settings (Ultra-Shaders quality on hardware GPUs, fast responsive path on software rasterizers)
    this.settings = {
      quality: 'ultra',
      shadows: true,
      shadowSize: this.isSoftwareGPU ? 768 : (this.isMobile ? 1280 : 2048),
      bloom: true,
      godRays: !this.isMobile,
      renderDistance: this.isSoftwareGPU ? 4 : (this.isMobile ? 6 : 7),
      fov: this.isMobile ? 76 : 72,
      pixelRatio: this.isSoftwareGPU ? 0.72 : Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.65 : 1.75),
      sharpness: 0.52,
    };

    // Pre-allocated scratch matrices & dynamic mesh buffers (zero per-frame GC stalls!)
    this._mProj = M4.create();
    this._mView = M4.create();
    this._mViewProj = M4.create();
    this._mInvVP = M4.create();
    this._mLightView = M4.create();
    this._mLightProj = M4.create();
    this._mIdent = M4.identity(M4.create());
    this._dynBuf = new Float32Array(96000);
    this._emBuf = new Float32Array(24000);

    this._shadowDirty = true;
    this._lastShadowPos = [1e9, 1e9, 1e9];
    this._lastShadowSunY = 1e9;
    this._cachedLightVP = M4.identity(M4.create());
    this.lastInvViewProj = M4.identity(M4.create());
    this.lastCamPos = [0, 42, 0];
    this._frameCounter = 0;
    this._lastHandLight = { power: 0, rLight: 0, lLight: 0, pos: [0, 0, 0] };

    this.albedoTex = null;
    this.normalTex = null;
    this.pbrTex = null;
    this.sceneFbo = null;
    this.width = 1;
    this.height = 1;
    this.initialized = false;

    // Dynamic VFX & Living World
    this.particles = [];
    this.entities = [];
    this.evokerFangs = [];
    this.damageFlash = 0;

    // Lighting state updated each frame
    this.skyState = {
      sunDir: [0.5, 0.75, 0.4],
      sunColor: [1.0, 0.96, 0.88],
      skyZenith: [0.18, 0.48, 0.88],
      skyHorizon: [0.68, 0.84, 0.98],
      groundColor: [0.24, 0.26, 0.22],
      sunIntensity: 1.45,
      dayFactor: 1.0,
    };

    if (!opts.lazy) {
      this._initSync();
    }
  }

  _initSync() {
    if (this.initialized) return;
    const tex = this.atlas.uploadToGL(this.gl);
    this.albedoTex = tex.albedoTex;
    this.normalTex = tex.normalTex;
    this.pbrTex = tex.pbrTex;

    this.progShadow = this._makeProgram(SHADOW_VERT, SHADOW_FRAG);
    this.progWorld = this._makeProgram(WORLD_VERT, WORLD_FRAG);
    this.progSky = this._makeProgram(SKY_VERT, SKY_FRAG);
    this.progCloud = this._makeProgram(CLOUD_VERT, CLOUD_FRAG);
    this.progSolid = this._makeProgram(SOLID_VERT, SOLID_FRAG);
    this.progGlow = this._makeProgram(GLOW_VERT, GLOW_FRAG);
    this.progViewmodel = this._makeProgram(VIEWMODEL_VERT, VIEWMODEL_FRAG);
    this.progCrack = this._makeProgram(CRACK_VERT, CRACK_FRAG);
    this.progBright = this._makeProgram(SKY_VERT, BRIGHT_FRAG);
    this.progBlur = this._makeProgram(SKY_VERT, BLUR_FRAG);
    this.progComposite = this._makeProgram(SKY_VERT, COMPOSITE_FRAG);

    this._initScreenQuad();
    this._initClouds();
    this._initPrimitives();
    this._initShadowFBO(this.settings.shadowSize);
    this.resize();
    this.initialized = true;
  }

  async initShadersAsync(onProgress = null, yieldFn = null) {
    const doYield = yieldFn || (() => new Promise((r) => setTimeout(r, 0)));
    const specs = [
      ['progShadow', SHADOW_VERT, SHADOW_FRAG, 'Shadow pass shader'],
      ['progWorld', WORLD_VERT, WORLD_FRAG, 'PBR world shader'],
      ['progSky', SKY_VERT, SKY_FRAG, 'Atmospheric sky shader'],
      ['progCloud', CLOUD_VERT, CLOUD_FRAG, 'Volumetric cloud shader'],
      ['progSolid', SOLID_VERT, SOLID_FRAG, 'Entity & mob shader'],
      ['progGlow', GLOW_VERT, GLOW_FRAG, 'Emissive glow shader'],
      ['progViewmodel', VIEWMODEL_VERT, VIEWMODEL_FRAG, '3D viewmodel shader'],
      ['progCrack', CRACK_VERT, CRACK_FRAG, 'Block fracture shader'],
      ['progBright', SKY_VERT, BRIGHT_FRAG, 'HDR bloom threshold'],
      ['progBlur', SKY_VERT, BLUR_FRAG, 'Bloom blur pipeline'],
      ['progComposite', SKY_VERT, COMPOSITE_FRAG, 'Post-FX composite shader'],
    ];
    for (let i = 0; i < specs.length; i++) {
      const [prop, vs, fs, label] = specs[i];
      this[prop] = this._makeProgram(vs, fs);
      const done = i + 1;
      if (done % 2 === 0 || done === specs.length) {
        if (onProgress) onProgress(done, specs.length, label);
        await doYield();
      }
    }
  }

  async uploadTexturesAndBuffersAsync(onProgress = null, yieldFn = null) {
    if (this.initialized) {
      if (onProgress) onProgress(1, 1, 'GPU ready');
      return;
    }
    const doYield = yieldFn || (() => new Promise((r) => setTimeout(r, 0)));
    const tex = await this.atlas.uploadToGLAsync(this.gl, (done, total, label) => {
      if (onProgress) onProgress(done, total + 2, `Uploading ${label}...`);
    }, doYield);
    this.albedoTex = tex.albedoTex;
    this.normalTex = tex.normalTex;
    this.pbrTex = tex.pbrTex;

    this._initScreenQuad();
    this._initClouds();
    this._initPrimitives();
    if (onProgress) onProgress(4, 5, 'Building 3D primitives & cloud geometry...');
    await doYield();

    this._initShadowFBO(this.settings.shadowSize);
    this.resize();
    this.initialized = true;
    if (onProgress) onProgress(5, 5, 'Finalizing shadow & post-FX buffers...');
    await doYield();
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      console.error('Shader compile failed:', log, src);
      throw new Error(`Shader error: ${log}`);
    }
    return s;
  }

  _makeProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const p = gl.createProgram();
    const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const uniforms = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      uniforms[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { program: p, u: uniforms };
  }

  _initScreenQuad() {
    const gl = this.gl;
    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  // Generate 3D volumetric-look extruded voxel cloud field!
  _initClouds() {
    const gl = this.gl;
    const verts = [];
    const pushFace = (pts, n) => {
      for (const k of [0, 1, 2, 0, 2, 3]) verts.push(...pts[k], ...n);
    };
    const pushSlab = (x, y, z, w, h, d) => {
      const x1 = x + w, y1 = y + h, z1 = z + d;
      pushFace([[x, y1, z], [x, y1, z1], [x1, y1, z1], [x1, y1, z]], [0, 1, 0]);
      pushFace([[x, y, z1], [x, y, z], [x1, y, z], [x1, y, z1]], [0, -1, 0]);
      pushFace([[x1, y1, z1], [x1, y, z1], [x1, y, z], [x1, y1, z]], [1, 0, 0]);
      pushFace([[x, y1, z], [x, y, z], [x, y, z1], [x, y1, z1]], [-1, 0, 0]);
      pushFace([[x, y1, z1], [x, y, z1], [x1, y, z1], [x1, y1, z1]], [0, 0, 1]);
      pushFace([[x1, y1, z], [x1, y, z], [x, y, z], [x, y1, z]], [0, 0, -1]);
    };

    // Deterministic artistic multi-layer cumulus cloud clusters
    let s = 4201;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 65; i++) {
      const cx = (rnd() - 0.5) * 440;
      const cz = (rnd() - 0.5) * 440;
      const cy = 83 + rnd() * 6;
      const mainW = 14 + rnd() * 24;
      const mainD = 12 + rnd() * 20;
      pushSlab(cx, cy, cz, mainW, 3.2, mainD);
      // Puff top layer
      pushSlab(cx + mainW * 0.18, cy + 3.1, cz + mainD * 0.18, mainW * 0.62, 2.2, mainD * 0.62);
      if (rnd() > 0.4) {
        pushSlab(cx - mainW * 0.3, cy - 0.4, cz + mainD * 0.25, mainW * 0.55, 2.4, mainD * 0.55);
      }
    }

    this.cloudCount = verts.length / 6;
    this.cloudVao = gl.createVertexArray();
    gl.bindVertexArray(this.cloudVao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
  }

  _initPrimitives() {
    const gl = this.gl;
    // Unit cube for solid colored entities / particles / tools
    this.cubeVao = gl.createVertexArray();
    gl.bindVertexArray(this.cubeVao);
    this.cubeVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVbo);
    gl.bufferData(gl.ARRAY_BUFFER, buildColoredCubeVerts([1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);

    // Dynamic batch buffer for particles & entities (fast single draw!)
    this.dynVao = gl.createVertexArray();
    gl.bindVertexArray(this.dynVao);
    this.dynVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);

    // Wireframe block selector
    this.wireVao = gl.createVertexArray();
    gl.bindVertexArray(this.wireVao);
    const wvbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, wvbo);
    gl.bufferData(gl.ARRAY_BUFFER, buildWireCubeVerts(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);

    // Viewmodel textured cube buffers (separate Right/Left hand caches so both hands render textured blocks identically!)
    this.vmVao = gl.createVertexArray();
    gl.bindVertexArray(this.vmVao);
    this.vmVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vmVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);
    this._vmCachedBlock = -1;

    this.vmVaoL = gl.createVertexArray();
    gl.bindVertexArray(this.vmVaoL);
    this.vmVboL = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vmVboL);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);
    this._vmCachedBlockL = -1;
    this.getViewmodelSpec = getViewmodelSpec;
    this._lastViewmodelDebug = { right: null, left: null };

    // Dedicated textured miniature 3D dropped-block VAO/VBO (pos3 + norm3 + uvLayer3)
    this.dropVao = gl.createVertexArray();
    gl.bindVertexArray(this.dropVao);
    this.dropVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dropVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.bindVertexArray(null);
    this._dropMeshCache = new Map();
    this._texColorCache = new Map();

    // 10-stage progressive mining crack cube VAO (pos3 + uv2)
    this.crackVao = gl.createVertexArray();
    gl.bindVertexArray(this.crackVao);
    const cvbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cvbo);
    gl.bufferData(gl.ARRAY_BUFFER, buildTexturedUnitCubeVerts(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
  }

  _initShadowFBO(size) {
    const gl = this.gl;
    if (this.shadowFbo) {
      gl.deleteFramebuffer(this.shadowFbo);
      gl.deleteTexture(this.shadowTex);
    }
    this.shadowSize = size;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _initPostFBOs(w, h) {
    const gl = this.gl;
    const del = (fbo, tex, rbo) => {
      if (fbo) gl.deleteFramebuffer(fbo);
      if (tex) gl.deleteTexture(tex);
      if (rbo) gl.deleteRenderbuffer(rbo);
    };
    del(this.sceneFbo, this.sceneTex, this.sceneDepthRbo);
    del(this.bloomFboA, this.bloomTexA, null);
    del(this.bloomFboB, this.bloomTexB, null);

    const internalFmt = this.useHDR ? gl.RGBA16F : gl.RGBA8;
    const type = this.useHDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    const makeColorTex = (tw, th) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, tw, th, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    // Full-res HDR scene target
    this.sceneTex = makeColorTex(w, h);
    this.sceneDepthRbo = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneDepthRbo);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);

    this.sceneFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sceneDepthRbo);

    // Fallback cleanly if half-float framebuffer isn't complete on an unusual GPU driver
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && this.useHDR) {
      this.useHDR = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this._initPostFBOs(w, h);
      return;
    }

    // Quarter-res ping-pong Bloom & Sun Shafts FBOs (4x faster & wider cinematic halo!)
    this.bloomW = Math.max(2, w >> 2);
    this.bloomH = Math.max(2, h >> 2);

    this.bloomTexA = makeColorTex(this.bloomW, this.bloomH);
    this.bloomFboA = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexA, 0);

    this.bloomTexB = makeColorTex(this.bloomW, this.bloomH);
    this.bloomFboB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexB, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  applyQualityPreset(preset) {
    this.settings.quality = preset;
    const sw = this.isSoftwareGPU;
    const dpr = window.devicePixelRatio || 1;
    if (preset === 'ultra') {
      this.settings.shadows = true;
      this.settings.shadowSize = sw ? 768 : (this.isMobile ? 1280 : 2048);
      this.settings.bloom = true;
      this.settings.godRays = !this.isMobile;
      this.settings.pixelRatio = sw ? 0.72 : Math.min(dpr, this.isMobile ? 1.65 : 1.75);
      this.settings.sharpness = 0.52;
    } else if (preset === 'high') {
      this.settings.shadows = true;
      this.settings.shadowSize = sw ? 512 : 1280;
      this.settings.bloom = true;
      this.settings.godRays = false;
      this.settings.pixelRatio = sw ? 0.65 : Math.min(dpr, 1.35);
      this.settings.sharpness = 0.45;
    } else {
      this.settings.shadows = false;
      this.settings.shadowSize = 512;
      this.settings.bloom = false;
      this.settings.godRays = false;
      this.settings.pixelRatio = sw ? 0.6 : Math.min(dpr, 1.0);
      this.settings.sharpness = 0.35;
    }
    this._shadowDirty = true;
    this._initShadowFBO(this.settings.shadowSize);
    this.resize();
  }

  resize() {
    const dpr = this.settings.pixelRatio;
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    let w = Math.max(2, Math.round(cw * dpr));
    let h = Math.max(2, Math.round(ch * dpr));
    // Crisp QHD 1440p budget on PC GPUs, 1080p budget on mobile, fast budget on software rasterizer
    const maxPixels = this.isSoftwareGPU ? 640000 : (this.isMobile ? 2100000 : 3686400);
    if (w * h > maxPixels) {
      const scale = Math.sqrt(maxPixels / (w * h));
      w = Math.max(2, Math.round(w * scale));
      h = Math.max(2, Math.round(h * scale));
    }
    if (w !== this.width || h !== this.height || !this.sceneFbo) {
      this.width = w;
      this.height = h;
      this.canvas.width = w;
      this.canvas.height = h;
      this._initPostFBOs(w, h);
    }
  }

  // Upload chunk mesh buffers to WebGL2 VAO/VBO
  uploadChunkMesh(ch, meshData) {
    const gl = this.gl;
    const uploadBuf = (vao, vbo, data) => {
      if (data.length === 0) return { vao, vbo, count: 0 };
      if (!vao) vao = gl.createVertexArray();
      if (!vbo) vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const stride = 16 * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 36);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, stride, 52);
      gl.bindVertexArray(null);
      return { vao, vbo, count: data.length / 16 };
    };

    const op = uploadBuf(ch.opaqueVao, ch.opaqueVbo, meshData.opaqueData);
    ch.opaqueVao = op.vao; ch.opaqueVbo = op.vbo; ch.opaqueCount = op.count;
    const cu = uploadBuf(ch.cutoutVao, ch.cutoutVbo, meshData.cutoutData || new Float32Array(0));
    ch.cutoutVao = cu.vao; ch.cutoutVbo = cu.vbo; ch.cutoutCount = cu.count;
    const wa = uploadBuf(ch.waterVao, ch.waterVbo, meshData.waterData);
    ch.waterVao = wa.vao; ch.waterVbo = wa.vbo; ch.waterCount = wa.count;
    this._shadowDirty = true;
  }

  freeChunk(ch) {
    const gl = this.gl;
    if (ch.opaqueVao) gl.deleteVertexArray(ch.opaqueVao);
    if (ch.opaqueVbo) gl.deleteBuffer(ch.opaqueVbo);
    if (ch.cutoutVao) gl.deleteVertexArray(ch.cutoutVao);
    if (ch.cutoutVbo) gl.deleteBuffer(ch.cutoutVbo);
    if (ch.waterVao) gl.deleteVertexArray(ch.waterVao);
    if (ch.waterVbo) gl.deleteBuffer(ch.waterVbo);
    ch.opaqueVao = ch.opaqueVbo = ch.cutoutVao = ch.cutoutVbo = ch.waterVao = ch.waterVbo = null;
    ch.opaqueCount = ch.cutoutCount = ch.waterCount = 0;
  }

  // ---- Dynamic Particle System ----
  spawnBlockParticles(wx, wy, wz, blockId, count = 14) {
    const def = BLOCKS[blockId];
    const col = this._blockApproxColor(blockId);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + 0.15 + Math.random() * 0.7,
        y: wy + 0.15 + Math.random() * 0.7,
        z: wz + 0.15 + Math.random() * 0.7,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.8 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 4.5,
        size: 0.08 + Math.random() * 0.09,
        color: col,
        emissive: def && def.light > 8 ? 1.0 : 0.0,
        gravity: 13.0,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
      });
    }
  }

  spawnExplosionParticles(wx, wy, wz) {
    for (let i = 0; i < 65; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.25) * Math.PI;
      const sp = 4 + Math.random() * 11;
      const hot = Math.random() > 0.35;
      this.particles.push({
        x: wx + 0.5, y: wy + 0.5, z: wz + 0.5,
        vx: Math.cos(a) * Math.cos(el) * sp,
        vy: Math.sin(el) * sp + 4.5,
        vz: Math.sin(a) * Math.cos(el) * sp,
        size: hot ? 0.22 + Math.random() * 0.25 : 0.32 + Math.random() * 0.3,
        color: hot ? [1.0, 0.55 + Math.random() * 0.4, 0.12] : [0.28, 0.28, 0.32],
        emissive: hot ? 2.2 : 0.0,
        gravity: hot ? 4.5 : -1.5,
        life: 0.6 + Math.random() * 0.9,
        maxLife: 1.5,
      });
    }
  }

  spawnHitParticles(wx, wy, wz, color = [0.98, 0.3, 0.25], count = 10) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 0.45,
        y: wy + (Math.random() - 0.5) * 0.45,
        z: wz + (Math.random() - 0.5) * 0.45,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 1.5 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 5.2,
        size: 0.09 + Math.random() * 0.08,
        color,
        emissive: 0.9,
        gravity: 9.5,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
      });
    }
  }

  spawnSonarTrail(fromPos, toPos, color = [0.22, 0.96, 1.0]) {
    const dx = toPos[0] - fromPos[0];
    const dy = toPos[1] - fromPos[1];
    const dz = toPos[2] - fromPos[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const dist = Math.min(len, 1.0 + i * 0.65);
      this.particles.push({
        x: fromPos[0] + ux * dist + (Math.random() - 0.5) * 0.14,
        y: fromPos[1] - 0.15 + uy * dist + (Math.random() - 0.5) * 0.14,
        z: fromPos[2] + uz * dist + (Math.random() - 0.5) * 0.14,
        vx: ux * 2.2,
        vy: uy * 2.2,
        vz: uz * 2.2,
        size: 0.11 + (i === steps ? 0.07 : 0),
        color,
        emissive: 2.4,
        gravity: 0.0,
        life: 1.6 + i * 0.06,
        maxLife: 2.2,
      });
    }
  }

  _blockApproxColor(id) {
    if (isBedItem(id)) {
      const bc = getBedColorByItemId(id);
      if (bc?.rgb) return bc.rgb;
    }
    const map = {
      [B.GRASS]: [0.42, 0.72, 0.28], [B.DIRT]: [0.50, 0.35, 0.22], [B.FARMLAND]: [0.34, 0.21, 0.12],
      [B.STONE]: [0.55, 0.57, 0.60], [B.SMOOTH_STONE]: [0.64, 0.66, 0.69], [B.SAND]: [0.88, 0.80, 0.58],
      [B.SANDSTONE]: [0.87, 0.81, 0.61], [B.CUT_SANDSTONE]: [0.88, 0.82, 0.63], [B.CHISELED_SANDSTONE]: [0.86, 0.79, 0.58],
      [B.ORANGE_TERRACOTTA]: [0.66, 0.34, 0.16], [B.BLUE_TERRACOTTA]: [0.28, 0.24, 0.38],
      [B.OAK_LOG]: [0.48, 0.34, 0.20], [B.DARK_OAK_LOG]: [0.28, 0.19, 0.12], [B.DARK_OAK_PLANKS]: [0.32, 0.21, 0.12],
      [B.OAK_PLANKS]: [0.68, 0.50, 0.30], [B.SPRUCE_PLANKS]: [0.42, 0.29, 0.18], [B.BIRCH_PLANKS]: [0.84, 0.78, 0.56],
      [B.CHERRY_PLANKS]: [0.90, 0.66, 0.72], [B.JUNGLE_PLANKS]: [0.68, 0.47, 0.36], [B.WITCHWOOD_PLANKS]: [0.38, 0.32, 0.42],
      [B.ACACIA_PLANKS]: [0.74, 0.39, 0.20], [B.OAK_STAIRS]: [0.68, 0.50, 0.30], [B.COBBLE_STAIRS]: [0.52, 0.54, 0.56],
      [B.STONE_BRICK_STAIRS]: [0.58, 0.60, 0.63], [B.SAKURA_LEAVES]: [0.96, 0.64, 0.78], [B.CHERRY_SAPLING]: [0.98, 0.68, 0.82],
      [B.AUTUMN_LEAVES]: [0.88, 0.44, 0.16], [B.SNOW_BLOCK]: [0.94, 0.97, 1.0], [B.AMETHYST_BLOCK]: [0.76, 0.42, 0.98],
      [B.GOLD_BLOCK]: [0.98, 0.80, 0.24], [B.DIAMOND_ORE]: [0.35, 0.92, 0.95], [B.TNT]: [0.86, 0.22, 0.18],
      [B.LAPIS_ORE]: [0.22, 0.48, 0.95], [B.REDSTONE_ORE]: [0.95, 0.22, 0.20], [B.EMERALD_ORE]: [0.20, 0.88, 0.42],
      [B.SLIME_BLOCK]: [0.48, 0.90, 0.38], [B.PUMPKIN]: [0.90, 0.50, 0.12], [B.MELON]: [0.55, 0.80, 0.28],
      [B.MELON_STEM]: [0.44, 0.72, 0.24], [B.WOOL_PINK]: [0.96, 0.62, 0.76], [B.BED_FOOT]: [0.82, 0.20, 0.22],
      [B.BED_HEAD]: [0.82, 0.20, 0.22], [B.FIRE]: [1.0, 0.56, 0.12], [B.ENCHANT_TABLE]: [0.16, 0.12, 0.26],
      [B.ANVIL]: [0.34, 0.36, 0.40], [B.ANVIL_CHIPPED]: [0.32, 0.34, 0.38], [B.ANVIL_DAMAGED]: [0.28, 0.30, 0.34],
      [B.BLAST_FURNACE]: [0.38, 0.40, 0.44], [B.BLAST_FURNACE_LIT]: [0.92, 0.48, 0.14],
      [B.SMOKER]: [0.46, 0.36, 0.24], [B.SMOKER_LIT]: [0.90, 0.46, 0.14],
      [B.PRISMARINE]: [0.34, 0.62, 0.58], [B.PRISMARINE_BRICKS]: [0.32, 0.66, 0.60], [B.DARK_PRISMARINE]: [0.18, 0.36, 0.32],
      [B.SEA_LANTERN]: [0.76, 0.94, 0.92], [B.SPONGE]: [0.84, 0.78, 0.26], [B.WET_SPONGE]: [0.62, 0.58, 0.22],
      [B.FROSTED_ICE]: [0.66, 0.86, 0.98], [B.REDSTONE_WIRE]: [0.86, 0.12, 0.12], [B.REDSTONE_TORCH]: [0.94, 0.18, 0.14],
      [B.REDSTONE_LAMP]: [0.44, 0.32, 0.20], [B.REDSTONE_LAMP_LIT]: [0.98, 0.82, 0.42],
      [B.PISTON]: [0.58, 0.52, 0.40], [B.STICKY_PISTON]: [0.48, 0.74, 0.34],
      [B.NETHERRACK]: [0.58, 0.22, 0.20], [B.END_STONE]: [0.88, 0.86, 0.62], [B.PURPUR]: [0.70, 0.48, 0.74],
      [B.PRESSURE_PLATE]: [0.60, 0.62, 0.65], [B.WOODEN_PRESSURE_PLATE]: [0.66, 0.48, 0.28],
      [B.LEVER]: [0.52, 0.46, 0.38], [B.TRAPDOOR]: [0.58, 0.42, 0.24],
      [B.CARPET_RED]: [0.78, 0.18, 0.20], [B.BEE_NEST]: [0.86, 0.66, 0.24], [B.PINK_PETALS]: [0.98, 0.72, 0.84],
    };
    if (map[id]) return map[id];
    if (this._texColorCache?.has(id)) return this._texColorCache.get(id);
    const def = BLOCKS[id];
    const layer = def ? (def.texFront ?? def.texSide ?? def.texTop) : null;
    if (layer != null && this.atlas?.albedoLayers) {
      const stride = 16 * 16 * 4;
      const base = layer * stride;
      let r = 0, g = 0, b = 0, cnt = 0;
      for (let i = 0; i < 256; i++) {
        const a = this.atlas.albedoLayers[base + i * 4 + 3];
        if (a > 100) {
          r += this.atlas.albedoLayers[base + i * 4];
          g += this.atlas.albedoLayers[base + i * 4 + 1];
          b += this.atlas.albedoLayers[base + i * 4 + 2];
          cnt++;
        }
      }
      if (cnt > 0) {
        const tint = (def.tintGrass || def.tintFoliage) ? [0.48, 0.76, 0.34] : [1, 1, 1];
        const col = [(r / (cnt * 255)) * tint[0], (g / (cnt * 255)) * tint[1], (b / (cnt * 255)) * tint[2]];
        this._texColorCache?.set(id, col);
        return col;
      }
    }
    return [0.62, 0.62, 0.66];
  }

  _rollNaturalZombieKind() {
    // Authentic Minecraft zombie spawn proportions: ~5% Baby Zombie, ~5% Zombie Villager, ~90% Adult Zombie
    const r = Math.random();
    if (r < 0.05) return 'baby_zombie';
    if (r < 0.10) return 'zombie_villager';
    return 'zombie';
  }

  _makeMob(kind, x, y, z, extra = {}) {
    const specs = {
      deer:            { name: 'Forest Deer',        hp: 10, hostile: false, radius: 0.68, height: 1.45, color: [0.64, 0.44, 0.26] },
      horse:           { name: 'Wild Horse',         hp: 22, hostile: false, radius: 0.78, height: 1.68, color: [0.58, 0.36, 0.20] },
      sheep:           { name: 'Highland Sheep',     hp: 8,  hostile: false, radius: 0.65, height: 1.10, color: [0.92, 0.90, 0.86] },
      cow:             { name: 'Meadow Cow',         hp: 10, hostile: false, radius: 0.72, height: 1.28, color: [0.36, 0.25, 0.18] },
      pig:             { name: 'Wild Pig',           hp: 8,  hostile: false, radius: 0.62, height: 0.92, color: [0.95, 0.64, 0.66] },
      bird:            { name: 'Sky Gull',           hp: 4,  hostile: false, radius: 0.52, height: 0.55, color: [0.92, 0.94, 0.98] },
      fish:            { name: 'Tropical Reef Fish', hp: 4,  hostile: false, radius: 0.48, height: 0.48, color: [0.98, 0.44, 0.14] },
      villager:        { name: 'Villager',           hp: 20, hostile: false, radius: 0.54, height: 1.92, color: [0.58, 0.40, 0.24] },
      witch:           { name: 'Swamp Witch',        hp: 24, hostile: true,  radius: 0.56, height: 1.98, color: [0.34, 0.18, 0.48] },
      zombie:          { name: 'Zombie',             hp: 20, hostile: true,  radius: 0.58, height: 1.85, color: [0.34, 0.60, 0.32] },
      zombie_villager: { name: 'Zombie Villager',    hp: 20, hostile: true,  radius: 0.54, height: 1.90, color: [0.34, 0.56, 0.30] },
      baby_zombie:     { name: 'Baby Zombie',        hp: 20, hostile: true,  radius: 0.25, height: 0.92, color: [0.38, 0.64, 0.34] },
      drowned:         { name: 'Drowned',            hp: 20, hostile: true,  radius: 0.54, height: 1.85, color: [0.22, 0.66, 0.58] },
      spider:          { name: 'Spider',             hp: 16, hostile: true,  radius: 0.82, height: 0.82, color: [0.18, 0.17, 0.22] },
      cave_spider:     { name: 'Cave Spider',        hp: 12, hostile: true,  radius: 0.35, height: 0.50, color: [0.08, 0.24, 0.28] },
      skeleton:        { name: 'Skeleton Archer',    hp: 20, hostile: true,  radius: 0.56, height: 1.85, color: [0.88, 0.88, 0.84] },
      creeper:         { name: 'Creeper',            hp: 20, hostile: true,  radius: 0.54, height: 1.72, color: [0.24, 0.72, 0.22] },
      raider:          { name: 'Outpost Raider',     hp: 24, hostile: true,  radius: 0.54, height: 1.92, color: [0.34, 0.24, 0.28] },
      vindicator:      { name: 'Vindicator',         hp: 24, hostile: true,  radius: 0.54, height: 1.92, color: [0.32, 0.38, 0.48] },
      evoker:          { name: 'Evoker',             hp: 24, hostile: true,  radius: 0.54, height: 1.92, color: [0.16, 0.15, 0.19] },
      vex:             { name: 'Vex',                hp: 14, hostile: true,  radius: 0.22, height: 0.80, color: [0.64, 0.74, 0.86] },
      guardian:        { name: 'Guardian',           hp: 30, hostile: true,  radius: 0.58, height: 0.95, color: [0.34, 0.62, 0.56] },
      elder_guardian:  { name: 'Elder Guardian',     hp: 80, hostile: true,  radius: 1.15, height: 1.95, color: [0.84, 0.82, 0.78] },
      boat:            { name: extra.hasChest ? 'Boat with Chest' : 'Wooden Boat', hp: 12, hostile: false, radius: 0.76, height: 0.62, color: [0.64, 0.44, 0.24] },
      bee:             { name: 'Bee', hp: 10, hostile: Boolean(extra.angry), radius: 0.36, height: 0.56, color: [0.96, 0.78, 0.18] },
    };
    const sp = specs[kind] || specs.sheep;
    const initYaw = extra.yaw ?? (Math.random() * Math.PI * 2);
    const beeDefaults = kind === 'bee' ? {
      angry: Boolean(extra.angry),
      angryTimer: extra.angry ? (extra.angryTimer ?? 45.0) : 0,
      hasStung: false,
      stungDeathTimer: 0,
      wingPhase: Math.random() * 6.28,
      buzzTimer: 0.4 + Math.random() * 2.2,
      pollenTimer: 1.0 + Math.random() * 3.0,
      homeX: extra.homeX ?? x,
      homeZ: extra.homeZ ?? z,
    } : {};
    const boatDefaults = kind === 'boat' ? {
      hasChest: Boolean(extra.hasChest),
      chestKey: extra.chestKey || null,
      oarPhaseL: 0,
      oarPhaseR: 0,
      wobbleTimer: 0,
      passenger: null,
      vx: 0,
      vz: 0,
    } : {};
    const sheepDefaults = kind === 'sheep' ? (() => {
      const woolColor = extra.woolColor || (Math.random() < 0.14 ? 'pink' : 'white');
      return {
        woolColor,
        name: extra.name || (woolColor === 'pink' ? 'Pink Sheep' : sp.name),
        sheared: false,
        regrowTimer: 0,
        grazeTimer: 0,
        grazeCooldown: 4 + Math.random() * 7,
      };
    })() : {};
    const horseDefaults = kind === 'horse' ? (() => {
      const coats = [
        { coat: [0.58, 0.34, 0.18], mane: [0.20, 0.11, 0.06], spots: null },       // Chestnut
        { coat: [0.78, 0.62, 0.36], mane: [0.92, 0.88, 0.78], spots: null },       // Palomino
        { coat: [0.76, 0.76, 0.79], mane: [0.36, 0.37, 0.42], spots: [0.92, 0.92, 0.94] }, // Dapple Gray
        { coat: [0.22, 0.20, 0.22], mane: [0.09, 0.08, 0.10], spots: null },       // Midnight Black
        { coat: [0.50, 0.29, 0.16], mane: [0.22, 0.12, 0.07], spots: [0.94, 0.92, 0.88] }, // Pinto
      ];
      const pick = coats[(Math.random() * coats.length) | 0];
      const saddled = Boolean(extra.saddled);
      return {
        coat: extra.coat || pick.coat,
        mane: extra.mane || pick.mane,
        spots: extra.spots !== undefined ? extra.spots : pick.spots,
        saddled,
        rider: null,
        name: extra.name || (saddled ? 'Saddled Horse' : sp.name),
      };
    })() : {};
    const villagerDefaults = kind === 'villager' ? (() => {
      const profId = extra.profession || extra.professionId || 'farmer';
      const profDef = VILLAGER_PROFESSIONS[profId] || VILLAGER_PROFESSIONS.farmer;
      const vSeed = extra.villagerSeed ?? (((Math.floor(x) * 73856093) ^ (Math.floor(z) * 19349663) ^ ((Math.random() * 1e9) | 0)) >>> 0);
      const offers = extra.offers || generateVillagerOffers(vSeed, profId, extra._existingOfferSigs || null);
      return {
        profession: profId,
        role: profDef.name,
        name: extra.name || `Village ${profDef.name}`,
        villagerSeed: vSeed,
        offers,
        rep: extra.rep || createVillagerRep(),
        tier: extra.tier ?? 0,
        xp: extra.xp ?? 0,
        locked: Boolean(extra.locked),
        restocksToday: 0,
        lastRestockDay: 0,
        refuseTimer: 0,
        angryTimer: 0,
      };
    })() : {};
    const drownedDefaults = kind === 'drowned' ? {
      hasTrident: extra.hasTrident !== undefined ? Boolean(extra.hasTrident) : (Math.random() < 0.14),
    } : {};
    const evokerDefaults = kind === 'evoker' ? {
      spellCooldown: 2.2,
      spellCycle: 0,
      castTimer: 0,
      castKind: null,
    } : {};
    const vexDefaults = kind === 'vex' ? {
      charging: false,
      chargeTimer: 0,
      decayTimer: 35 + Math.random() * 55,
      decayTick: 0,
      ownerEvoker: extra.ownerEvoker || null,
    } : {};
    const guardianDefaults = (kind === 'guardian' || kind === 'elder_guardian') ? {
      spikesOut: true,
      spikeTimer: 2.0,
      laserTimer: 0,
      laserProg: 0,
      laserTarget: null,
      curseTimer: kind === 'elder_guardian' ? 4.0 : 0,
      bossId: extra.bossId || null,
      nonRespawning: kind === 'elder_guardian',
    } : {};
    const zombieDefaults = (kind === 'zombie' || kind === 'zombie_villager' || kind === 'baby_zombie') ? {
      submergeTimer: 0,
      doorBreakTimer: 0,
      helmet: Boolean(extra.helmet),
    } : {};
    const creeperDefaults = kind === 'creeper' ? { fuseTimer: 0 } : {};
    return {
      kind,
      name: extra.name || sp.name,
      hp: sp.hp,
      maxHp: sp.hp,
      hostile: sp.hostile,
      radius: sp.radius,
      height: sp.height,
      x, y, z,
      visualY: y,
      renderX: x,
      renderY: y,
      renderZ: z,
      renderYaw: initYaw,
      vx: 0, vy: 0, vz: 0,
      moveVx: 0, moveVz: 0,
      speedSmooth: 0,
      onGround: true,
      yaw: initYaw,
      targetYaw: initYaw,
      turnDir: Math.random() < 0.5 ? 1 : -1,
      steerCooldown: 0,
      jumpCooldown: 0,
      phase: Math.random() * 6.28,
      walkTimer: 2 + Math.random() * 4,
      moving: true,
      hurtTimer: 0,
      cactusCooldown: 0,
      campfireCooldown: 0,
      fleeTimer: 0,
      attackCooldown: 0,
      attackAnim: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      slowTimer: 0,
      color: sp.color,
      ...boatDefaults,
      ...beeDefaults,
      ...sheepDefaults,
      ...horseDefaults,
      ...villagerDefaults,
      ...drownedDefaults,
      ...evokerDefaults,
      ...vexDefaults,
      ...guardianDefaults,
      ...zombieDefaults,
      ...creeperDefaults,
      ...extra,
    };
  }

  // Strict hostile spawn validator: blocks ALL hostile spawns inside safeHouseZones (village houses,
  // doorways, floors, beds, roofs, igloos) and well-lit rooms while keeping intentional landmarks active!
  canSpawnHostileAt(world, x, y, z, opts = {}) {
    if (!world) return false;
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);
    if (by < 2 || by >= CHUNK_HEIGHT - 2) return false;

    if (!opts.allowSafeZone && world.structures?.isInSafeHouseZone(x, y, z, 1)) {
      return false;
    }

    if (!opts.aquatic) {
      const bFloor = world.getBlock(bx, by - 1, bz);
      const bFeet = world.getBlock(bx, by, bz);
      const bHead = world.getBlock(bx, by + 1, bz);
      if (!BLOCKS[bFloor]?.solid) return false;
      if (bFloor === B.BED_HEAD || bFloor === B.BED_FOOT || bFloor === B.ROOF_SHINGLES || bFloor === B.RED_BRICK_ROOF || bFloor === B.CACTUS) {
        return false;
      }
      if (BLOCKS[bFeet]?.solid || BLOCKS[bHead]?.solid) return false;
      if (bFeet === B.WATER || bFeet === B.LAVA || bFeet === B.CACTUS || bHead === B.WATER || bHead === B.LAVA) {
        return false;
      }
    }

    if (!opts.allowLit) {
      const blkLight = world.getLightPacked(bx, by, bz) & 15;
      if (blkLight >= 8) return false;
    }
    return true;
  }

  updateParticlesAndWildlife(dt, playerPos, world, dayFactor, player = null) {
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);

    const isSubmerged = playerPos[1] < SEA_LEVEL + 0.1 && world.getBlock(Math.floor(playerPos[0]), Math.floor(playerPos[1]), Math.floor(playerPos[2])) === B.WATER;
    const isUnderground = !isSubmerged && playerPos[1] < 29;

    // Ambient underwater bubbles & sunlit plankton motes when diving!
    if (isSubmerged && this.particles.length < 160 && Math.random() < dt * 28) {
      const px = playerPos[0] + (Math.random() - 0.5) * 18;
      const py = playerPos[1] + (Math.random() - 0.65) * 8;
      const pz = playerPos[2] + (Math.random() - 0.5) * 18;
      if (py < SEA_LEVEL - 0.3) {
        const isBubble = Math.random() < 0.55;
        this.particles.push({
          x: px, y: py, z: pz,
          vx: (Math.random() - 0.5) * 0.35,
          vy: isBubble ? (1.1 + Math.random() * 1.1) : (Math.random() - 0.5) * 0.18,
          vz: (Math.random() - 0.5) * 0.35,
          size: isBubble ? (0.065 + Math.random() * 0.055) : 0.045,
          color: isBubble ? [0.76, 0.96, 1.0] : [0.58, 0.92, 0.88],
          emissive: isBubble ? 0.95 : 0.45,
          gravity: 0.0,
          underwaterOnly: true,
          life: isBubble ? 2.4 : 4.0,
          maxLife: isBubble ? 2.4 : 4.0,
        });
      }
    }

    // Ambient atmospheric particles (Cherry petals, Alpine snow, Witchwood mystic spores, Desert sand motes, Fireflies)
    if (!isSubmerged && !isUnderground && this.particles.length < 150 && Math.random() < dt * 22) {
      const px = playerPos[0] + (Math.random() - 0.5) * 28;
      const pz = playerPos[2] + (Math.random() - 0.5) * 28;
      const bio = world.getBiomeAt(Math.floor(px), Math.floor(pz));
      // Also emit drifting pink petals directly from nearby Cherry Blossom trees anywhere in the world!
      const probeY = Math.floor(playerPos[1]) + 3 + ((Math.random() * 5) | 0);
      const nearCherry = bio.id === BIOME.SAKURA || world.getBlock(Math.floor(px), probeY, Math.floor(pz)) === B.SAKURA_LEAVES;
      if (nearCherry) {
        this.particles.push({
          x: px, y: bio.id === BIOME.SAKURA ? (playerPos[1] + 7 + Math.random() * 8) : (probeY + 0.3), z: pz,
          vx: 0.65 + Math.random() * 0.55, vy: -0.62 - Math.random() * 0.38, vz: 0.28 + Math.random() * 0.48,
          size: 0.085, color: [1.0, 0.72, 0.86], emissive: 0.15, gravity: 0.0, life: 4.5, maxLife: 4.5,
        });
      } else if (bio.id === BIOME.ALPINE) {
        this.particles.push({
          x: px, y: playerPos[1] + 9 + Math.random() * 8, z: pz,
          vx: (Math.random() - 0.5) * 0.8, vy: -1.4 - Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.8,
          size: 0.07, color: [0.95, 0.98, 1.0], emissive: 0.1, gravity: 0.0, life: 4.5, maxLife: 4.5,
        });
      } else if (bio.id === BIOME.SWAMP) {
        const arcane = Math.random() < 0.45;
        this.particles.push({
          x: px, y: playerPos[1] + (Math.random() - 0.25) * 5.5, z: pz,
          vx: (Math.random() - 0.5) * 0.7, vy: 0.12 + (Math.random() - 0.4) * 0.4, vz: (Math.random() - 0.5) * 0.7,
          size: 0.085, color: arcane ? [0.76, 0.36, 1.0] : [0.46, 0.98, 0.52], emissive: 2.3, gravity: 0.0, life: 3.8, maxLife: 3.8,
        });
      } else if (bio.id === BIOME.DESERT) {
        this.particles.push({
          x: px, y: playerPos[1] + (Math.random() - 0.35) * 4.5, z: pz,
          vx: 1.8 + Math.random() * 1.1, vy: (Math.random() - 0.4) * 0.25, vz: 0.5 + Math.random() * 0.4,
          size: 0.055, color: [0.96, 0.85, 0.60], emissive: 0.08, gravity: 0.0, life: 3.0, maxLife: 3.0,
        });
      } else if (dayFactor < 0.42) {
        this.particles.push({
          x: px, y: playerPos[1] + (Math.random() - 0.3) * 6, z: pz,
          vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.9,
          size: 0.09, color: [0.95, 0.92, 0.36], emissive: 2.6, gravity: 0.0, life: 3.5, maxLife: 3.5,
        });
      }
    }

    // Rain / Thunderstorm precipitation streaks
    const weatherInt = world?.weather?.intensity || 0;
    if (!isSubmerged && !isUnderground && weatherInt > 0.12 && this.particles.length < 220) {
      const dropBudget = Math.min(8, Math.ceil(dt * 95 * weatherInt));
      for (let ri = 0; ri < dropBudget; ri++) {
        const px = playerPos[0] + (Math.random() - 0.5) * 24;
        const pz = playerPos[2] + (Math.random() - 0.5) * 24;
        const py = playerPos[1] + 8 + Math.random() * 7;
        const col = world.sampler.sampleColumn(Math.floor(px), Math.floor(pz));
        if (col.biomeId === BIOME.DESERT) continue;
        this.particles.push({
          x: px, y: py, z: pz,
          vx: -0.6, vy: -14.5, vz: -0.35,
          size: 0.042,
          color: world.weather.state === 'thunder' ? [0.64, 0.78, 0.96] : [0.68, 0.84, 1.0],
          emissive: 0.15,
          gravity: 0.0,
          rainDrop: true,
          life: 1.05,
          maxLife: 1.05,
        });
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0 || (p.underwaterOnly && p.y >= SEA_LEVEL - 0.15)) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.rainDrop && world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) !== B.AIR) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.gravity > 0 && world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) !== B.AIR) {
        p.vy *= -0.25;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
    }

    // Update Evoker Fangs spell entities (warm-up -> snap damage -> recede)
    const diffCfg = getDifficultyConfig(world?.difficulty || 'normal');
    for (let fi = this.evokerFangs.length - 1; fi >= 0; fi--) {
      const fg = this.evokerFangs[fi];
      fg.delay -= dt;
      if (fg.delay > 0) continue;
      fg.age += dt;
      if (!fg.hitPlayer && fg.age >= 0.24 && fg.age <= 0.48 && player && !player.creative) {
        const dx = player.x - fg.x;
        const dz = player.z - fg.z;
        const dy = Math.abs(player.y - fg.y);
        if (Math.hypot(dx, dz) < 0.85 && dy < 1.35) {
          fg.hitPlayer = true;
          const dmg = Math.round(6 * (diffCfg.hostileDamageMult || 1.0) * 10) / 10;
          player.takeDamage(dmg, 'magic', { x: fg.x, y: fg.y + 0.5, z: fg.z }, dmg, fg.owner || null);
          this.spawnHitParticles(fg.x, fg.y + 0.55, fg.z, [0.76, 0.52, 1.0], 8);
        }
      }
      if (fg.age >= 0.85) {
        this.evokerFangs.splice(fi, 1);
      }
    }

    // Guaranteed Village NPC Population (All 13 Professions with individualized offers!), Woodland Mansion Garrison, Ocean Monument Bosses, Mineshaft Cave Spiders!
    if (Math.random() < dt * 3.5) {
      const nearbyStructs = world.structures.getNearbyStructures(playerPos[0], playerPos[2], 1);
      for (const st of nearbyStructs) {
        const dSt = Math.hypot(st.x - playerPos[0], st.z - playerPos[2]);
        if (dSt > 68) continue;

        if (!isSubmerged && !isUnderground && (st.type === STRUCT_TYPE.VILLAGE || st.type === STRUCT_TYPE.DESERT_VILLAGE)) {
          const { houses, pens } = world.structures.getVillageSpawnAnchors(st);
          const existingVillagers = [];
          const existingSigs = new Set();
          const spawnedHouseKeys = new Set();
          for (const e of this.entities) {
            if (e.kind === 'villager' && Math.hypot(e.x - st.x, e.z - st.z) < 48) {
              existingVillagers.push(e);
              if (e.offers) existingSigs.add(getOfferListSignature(e.offers));
              if (e.spawnId) spawnedHouseKeys.add(e.spawnId);
            }
          }
          const maxVillagers = Math.max(5, Math.min(14, houses.length + 1));
          if (existingVillagers.length < maxVillagers) {
            // Spawn one profession-matched villager per village house/workshop!
            let spawned = false;
            for (let hi = 0; hi < houses.length; hi++) {
              const h = houses[hi];
              const hKey = `${h.villageKey}:h${hi}`;
              if (spawnedHouseKeys.has(hKey)) continue;
              let vy = h.y;
              for (let ty = Math.floor(h.y) + 2; ty >= Math.floor(h.y) - 2; ty--) {
                if (BLOCKS[world.getBlock(Math.floor(h.x), ty - 1, Math.floor(h.z))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(h.x), ty, Math.floor(h.z))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(h.x), ty + 1, Math.floor(h.z))]?.solid) {
                  vy = ty;
                  break;
                }
              }
              const profId = h.professionId || h.role || PROFESSION_IDS[hi % PROFESSION_IDS.length];
              const profDef = VILLAGER_PROFESSIONS[profId] || VILLAGER_PROFESSIONS.farmer;
              const mob = this._makeMob('villager', h.x, vy, h.z, {
                profession: profId,
                role: profDef.name,
                name: `Village ${profDef.name}`,
                villagerSeed: h.villagerSeed,
                homeX: h.homeX ?? h.x,
                homeZ: h.homeZ ?? h.z,
                villageKey: h.villageKey,
                spawnId: hKey,
                _existingOfferSigs: existingSigs,
              });
              if (mob.offers) existingSigs.add(getOfferListSignature(mob.offers));
              this.entities.push(mob);
              spawned = true;
              break;
            }
            if (!spawned && existingVillagers.length < houses.length + 1) {
              // Extra village resident (Unemployed or Nitwit!)
              const isNitwit = Math.random() < 0.35;
              const profId = isNitwit ? 'nitwit' : 'unemployed';
              const profDef = VILLAGER_PROFESSIONS[profId];
              const ang = (existingVillagers.length * 1.35 + Math.random() * 0.7) % (Math.PI * 2);
              const rad = 4.5 + Math.random() * 10.5;
              const vx = Math.floor(st.x + Math.cos(ang) * rad) + 0.5;
              const vz = Math.floor(st.z + Math.sin(ang) * rad) + 0.5;
              let vy = Math.max(SEA_LEVEL + 2, world.sampler.sampleColumn(Math.floor(vx), Math.floor(vz)).height + 1);
              for (let ty = vy + 6; ty >= Math.max(SEA_LEVEL, vy - 5); ty--) {
                if (BLOCKS[world.getBlock(Math.floor(vx), ty - 1, Math.floor(vz))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(vx), ty, Math.floor(vz))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(vx), ty + 1, Math.floor(vz))]?.solid) {
                  vy = ty;
                  break;
                }
              }
              this.entities.push(this._makeMob('villager', vx, vy, vz, {
                profession: profId,
                role: profDef.name,
                name: profDef.name,
                homeX: st.x,
                homeZ: st.z,
                _existingOfferSigs: existingSigs,
              }));
            }
          }
          // Spawn passive farm livestock inside Village Animal Pens!
          for (const pen of pens) {
            let pAnimals = 0;
            for (const e of this.entities) {
              if ((e.kind === 'sheep' || e.kind === 'cow' || e.kind === 'pig') && Math.hypot(e.x - pen.x, e.z - pen.z) < 5.5) pAnimals++;
            }
            if (pAnimals < 2) {
              const aKind = pAnimals === 0 ? 'sheep' : (Math.random() < 0.5 ? 'cow' : 'pig');
              this.entities.push(this._makeMob(aKind, pen.x + (pAnimals ? 0.8 : -0.8), pen.y, pen.z, { homeX: pen.x, homeZ: pen.z }));
            }
          }
        } else if (st.type === STRUCT_TYPE.WOODLAND_MANSION && dSt < 54) {
          // Authentic Woodland Mansion Garrison (~12 Vindicators : 3 Evokers, non-respawning by spawnId!)
          const anchors = world.structures.getMansionSpawnAnchors(st);
          for (const a of anchors) {
            if (world.killedBossIds?.has(a.id)) continue;
            if (this.entities.some((e) => e.spawnId === a.id)) continue;
            const mob = this._makeMob(a.type, a.x + 0.5, a.y + 0.05, a.z + 0.5, {
              spawnId: a.id,
              homeX: st.x,
              homeZ: st.z,
            });
            this.entities.push(mob);
            break; // Stagger 1 per tick for silky frame rate
          }
        } else if (st.type === STRUCT_TYPE.OCEAN_MONUMENT && dSt < 58) {
          // Authentic Ocean Monument: EXACTLY 3 non-respawning Elder Guardians (Top + Left + Right Wings) + 6 Guardians!
          const mon = world.structures.getMonumentSpawnAnchors(st);
          for (const eld of mon.elders) {
            if (world.killedBossIds?.has(eld.bossId)) continue;
            if (this.entities.some((e) => e.bossId === eld.bossId)) continue;
            this.entities.push(this._makeMob('elder_guardian', eld.x, eld.y, eld.z, {
              bossId: eld.bossId,
              homeX: eld.x,
              homeY: eld.y,
              homeZ: eld.z,
              monumentBounds: mon.bounds,
            }));
          }
          let gCount = 0;
          for (const e of this.entities) {
            if (e.kind === 'guardian' && Math.hypot(e.x - st.x, e.z - st.z) < 34) gCount++;
          }
          if (gCount < mon.guardians.length) {
            const ga = mon.guardians[gCount];
            this.entities.push(this._makeMob('guardian', ga.x, ga.y, ga.z, {
              homeX: st.x,
              homeY: ga.y,
              homeZ: st.z,
              monumentBounds: mon.bounds,
            }));
          }
        } else if (st.type === STRUCT_TYPE.MINESHAFT && isUnderground && dSt < 44) {
          // Mineshaft Cave Spiders (compact 0.7x0.5 poison spiders inside underground mineshafts!)
          let csCount = 0;
          for (const e of this.entities) {
            if (e.kind === 'cave_spider' && Math.hypot(e.x - st.x, e.z - st.z) < 36) csCount++;
          }
          if (csCount < 4) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 6 + Math.random() * 14;
            const bx = Math.floor(playerPos[0] + Math.cos(ang) * dist);
            const bz = Math.floor(playerPos[2] + Math.sin(ang) * dist);
            for (let dy = -2; dy <= 2; dy++) {
              const sy = Math.floor(playerPos[1] - 1.5) + dy;
              if (sy < 4 || sy > 28) continue;
              if (this.canSpawnHostileAt(world, bx + 0.5, sy, bz + 0.5, { allowLit: true })) {
                this.entities.push(this._makeMob('cave_spider', bx + 0.5, sy, bz + 0.5));
                break;
              }
            }
          }
        } else if (!isSubmerged && !isUnderground && st.type === STRUCT_TYPE.WITCH_HUT) {
          let wCount = 0;
          for (const e of this.entities) {
            if (e.kind === 'witch' && Math.hypot(e.x - st.x, e.z - st.z) < 26) wCount++;
          }
          if (wCount < 1) {
            this.entities.push(this._makeMob('witch', st.x + 0.5, st.y + 3.1, st.z + 4.5, {
              homeX: st.x,
              homeZ: st.z,
            }));
          }
        } else if (!isSubmerged && !isUnderground && st.type === STRUCT_TYPE.PILLAGER_OUTPOST) {
          let pCount = 0;
          for (const e of this.entities) {
            if (e.kind === 'raider' && Math.hypot(e.x - st.x, e.z - st.z) < 28) pCount++;
          }
          if (pCount < 3) {
            // Safe courtyard perimeter offsets outside tower walls (-3..3), East/West tents (+/-9, +4) & NW cage (-8, -7)
            const spots = [
              [6, -4],
              [-6, 6],
              [1, 7],
              [5, 6],
              [-5, -1],
            ];
            const [ox, oz] = spots[pCount % spots.length];
            const bx = Math.floor(st.x + ox);
            const bz = Math.floor(st.z + oz);
            const baseEst = Math.max(SEA_LEVEL + 1, world.sampler.sampleColumn(bx, bz).height);
            let safeY = null;
            for (let sy = baseEst + 4; sy >= Math.max(SEA_LEVEL + 1, baseEst - 4); sy--) {
              const bFloor = world.getBlock(bx, sy - 1, bz);
              const bFeet = world.getBlock(bx, sy, bz);
              const bHead = world.getBlock(bx, sy + 1, bz);
              const floorSolid = bFloor !== B.AIR && BLOCKS[bFloor]?.solid && bFloor !== B.CAMPFIRE && bFloor !== B.CACTUS;
              const clearFeet = bFeet === B.AIR || (!BLOCKS[bFeet]?.solid && bFeet !== B.FIRE && bFeet !== B.LAVA && bFeet !== B.WATER && bFeet !== B.CAMPFIRE);
              const clearHead = bHead === B.AIR || (!BLOCKS[bHead]?.solid && bHead !== B.FIRE && bHead !== B.LAVA);
              if (floorSolid && clearFeet && clearHead) {
                safeY = sy;
                break;
              }
            }
            if (safeY !== null) {
              this.entities.push(this._makeMob('raider', bx + 0.5, safeY, bz + 0.5, { name: 'Outpost Raider', homeX: st.x, homeZ: st.z }));
            }
          }
        } else if (st.type === STRUCT_TYPE.DUNGEON && dSt < 28) {
          let dCount = 0;
          for (const e of this.entities) {
            if (e.hostile && Math.hypot(e.x - st.x, e.z - st.z) < 10) dCount++;
          }
          if (dCount < 2 && this.canSpawnHostileAt(world, st.x + 1.5, st.y, st.z + 1.5, { allowLit: true })) {
            const dKind = dCount === 0 ? this._rollNaturalZombieKind() : 'skeleton';
            this.entities.push(this._makeMob(dKind, st.x + 1.5, st.y, st.z + 1.5, { homeX: st.x, homeZ: st.z }));
          }
        }
      }
    }

    // Maintain living voxel wildlife, Pink Sheep, Drowned, Swamp Witches, Creepers, Skeleton Archers & cave mobs!
    const hardGearOdds = diffCfg.mobGearChance ?? 0.06;
    if (this.entities.length < 44 && Math.random() < dt * 5.0) {
      const ang = Math.random() * Math.PI * 2;
      const dist = isSubmerged ? (6 + Math.random() * 16) : isUnderground ? (7 + Math.random() * 14) : (9 + Math.random() * 24);
      const ex = playerPos[0] + Math.cos(ang) * dist;
      const ez = playerPos[2] + Math.sin(ang) * dist;

      if (isUnderground) {
        const bx = Math.floor(ex), bz = Math.floor(ez);
        for (let dy = -3; dy <= 3; dy++) {
          const sy = Math.floor(playerPos[1] - 1.5) + dy;
          if (sy < 3 || sy > 28) continue;
          if (this.canSpawnHostileAt(world, bx + 0.5, sy, bz + 0.5)) {
            const hr = Math.random();
            const hKind = hr < 0.30 ? this._rollNaturalZombieKind() : hr < 0.54 ? 'creeper' : hr < 0.78 ? 'skeleton' : 'spider';
            const helmet = (hKind === 'zombie' || hKind === 'zombie_villager' || hKind === 'baby_zombie' || hKind === 'skeleton') && Math.random() < hardGearOdds;
            this.entities.push(this._makeMob(hKind, bx + 0.5, sy, bz + 0.5, { helmet }));
            break;
          }
        }
      } else {
        const bx = Math.floor(ex), bz = Math.floor(ez);
        const col = world.sampler.sampleColumn(bx, bz);
        if (col.height <= SEA_LEVEL - 2 && col.biomeId !== BIOME.SWAMP) {
          // Ocean / Deep Ocean / River: Tropical Fish + Natural Drowned (14% carry 3D Trident!)
          const spawnDrowned = (col.height <= SEA_LEVEL - 3) && (dayFactor < 0.55 || isSubmerged) && Math.random() < 0.24;
          if (spawnDrowned) {
            const drY = Math.min(SEA_LEVEL - 2.0, col.height + 1.2);
            if (world.getBlock(bx, Math.floor(drY), bz) === B.WATER) {
              this.entities.push(this._makeMob('drowned', bx + 0.5, drY, bz + 0.5));
            }
          } else {
            const fishPalettes = [
              [[0.98, 0.44, 0.14], [0.98, 0.96, 0.94]],
              [[0.16, 0.56, 0.96], [0.98, 0.84, 0.18]],
              [[0.98, 0.82, 0.20], [0.22, 0.24, 0.28]],
              [[0.22, 0.88, 0.78], [0.92, 0.36, 0.62]],
            ];
            const pal = fishPalettes[(Math.random() * fishPalettes.length) | 0];
            const fishY = col.height + 1.1 + Math.random() * Math.max(0.5, (SEA_LEVEL - col.height - 1.8));
            this.entities.push(this._makeMob('fish', ex, Math.min(SEA_LEVEL - 0.65, fishY), ez, {
              speed: 1.6 + Math.random() * 1.3,
              turn: (Math.random() - 0.5) * 0.9,
              color: pal[0],
              accent: pal[1],
            }));
          }
        } else if (!isSubmerged && col.biomeId === BIOME.SWAMP && col.height >= SEA_LEVEL && Math.random() < 0.38) {
          if (this.canSpawnHostileAt(world, bx + 0.5, col.height + 1, bz + 0.5, { allowLit: true })) {
            this.entities.push(this._makeMob('witch', bx + 0.5, col.height + 1.0, bz + 0.5));
          }
        } else if (!isSubmerged && dayFactor < 0.36 && Math.random() < 0.55 && col.height > SEA_LEVEL + 1) {
          const spawnY = col.height + 1;
          if (this.canSpawnHostileAt(world, bx + 0.5, spawnY, bz + 0.5)) {
            const hr = Math.random();
            const hKind = hr < 0.32 ? this._rollNaturalZombieKind() : hr < 0.56 ? 'creeper' : hr < 0.80 ? 'skeleton' : 'spider';
            const helmet = (hKind === 'zombie' || hKind === 'zombie_villager' || hKind === 'baby_zombie' || hKind === 'skeleton') && Math.random() < hardGearOdds;
            this.entities.push(this._makeMob(hKind, bx + 0.5, spawnY, bz + 0.5, { helmet }));
          }
        } else if (!isSubmerged && Math.random() < 0.20) {
          this.entities.push(this._makeMob('bird', ex, Math.max(SEA_LEVEL + 15, col.height + 13 + Math.random() * 10), ez, {
            speed: 4.5 + Math.random() * 2.0,
            turn: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.25),
            color: Math.random() > 0.5 ? [0.92, 0.94, 0.98] : [0.35, 0.58, 0.85],
          }));
        } else if (!isSubmerged && col.height > SEA_LEVEL + 1 && col.biomeId !== BIOME.VOLCANIC && col.biomeId !== BIOME.DESERT) {
          if (!world.structures?.isInSafeHouseZone(bx + 0.5, col.height + 1, bz + 0.5, 1)) {
            const r = Math.random();
            if (r < 0.12 && this.entities.filter((m) => m.kind === 'bee').length < 5) {
              this.entities.push(this._makeMob('bee', bx + 0.5, col.height + 2.2, bz + 0.5));
            } else {
              const kind = r < 0.24 ? 'horse' : r < 0.42 ? 'deer' : r < 0.68 ? 'sheep' : r < 0.85 ? 'cow' : 'pig';
              this.entities.push(this._makeMob(kind, bx + 0.5, col.height + 1.0, bz + 0.5));
            }
          }
        }
      }
    }

    // Ultra-smooth sub-stepped mob AI, steering, inertia, crowd separation, step-hopping & combat!
    const totalMdt = Math.min(dt, 0.05);
    const subSteps = totalMdt > 0.022 ? 2 : 1;
    const mdt = totalMdt / subSteps;
    const diffMult = diffCfg.hostileDamageMult || 1.0;

    const wrapAngle = (a) => {
      let d = (a + Math.PI) % (Math.PI * 2);
      if (d < 0) d += Math.PI * 2;
      return d - Math.PI;
    };
    const lerpAngle = (cur, target, alpha) => cur + wrapAngle(target - cur) * Math.min(1, Math.max(0, alpha));
    const isSolid = (bx, by, bz) => Boolean(BLOCKS[world.getBlock(bx, by, bz)]?.solid);
    const isHazard = (b) => b === B.WATER || b === B.LAVA || b === B.CACTUS;
    const isBodyBlocked = (wx, wy, wz, rad, h) => {
      const pMinX = wx - rad, pMaxX = wx + rad;
      const pMinY = wy + 0.04, pMaxY = wy + Math.max(0.38, h - 0.06);
      const pMinZ = wz - rad, pMaxZ = wz + rad;
      const minX = Math.floor(pMinX), maxX = Math.floor(pMaxX);
      const minY = Math.floor(pMinY), maxY = Math.floor(pMaxY);
      const minZ = Math.floor(pMinZ), maxZ = Math.floor(pMaxZ);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            const bid = world.getBlock(bx, by, bz);
            if (!BLOCKS[bid]?.solid) continue;
            if (bid === B.BAMBOO) {
              if (pMaxX > bx + 0.35 && pMinX < bx + 0.65 && pMaxZ > bz + 0.35 && pMinZ < bz + 0.65) return true;
              continue;
            }
            if (bid === B.CAMPFIRE) {
              if (pMinY < by + 0.4375 && pMaxY > by) return true;
              continue;
            }
            if (isBedBlock(bid)) {
              if (pMinY < by + 0.5625 && pMaxY > by) return true;
              continue;
            }
            if (bid === B.LANTERN) {
              if (pMaxX > bx + 0.28 && pMinX < bx + 0.72 && pMaxY > by + 0.05 && pMinY < by + 0.96 && pMaxZ > bz + 0.28 && pMinZ < bz + 0.72) return true;
              continue;
            }
            return true;
          }
        }
      }
      return false;
    };

    const isOpenSkyAbove = (wx, wy, wz) => {
      const bx = Math.floor(wx), bz = Math.floor(wz);
      const startY = Math.floor(wy + 1.5);
      for (let sy = startY; sy < CHUNK_HEIGHT - 1; sy++) {
        const b = world.getBlock(bx, sy, bz);
        if (b !== B.AIR && BLOCKS[b]?.opaque) return false;
      }
      return true;
    };

    for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
      for (let i = this.entities.length - 1; i >= 0; i--) {
        const e = this.entities[i];
        const distPlayer = Math.hypot(e.x - playerPos[0], e.z - playerPos[2]);
        const despawnDist = (e.saddled || e.kind === 'boat') ? 260 : ((e.nonRespawning || e.bossId || e.spawnId) ? 140 : 88);
        if ((!e.rider && !e.inBoat && distPlayer > despawnDist) || e.hp <= 0) {
          if (e.kind === 'boat' && e.passenger) {
            e.passenger.inBoat = null;
            e.passenger = null;
          }
          this.entities.splice(i, 1);
          continue;
        }
        if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - mdt);
        if (e.wobbleTimer > 0) e.wobbleTimer = Math.max(0, e.wobbleTimer - mdt);
        if (e.cactusCooldown > 0) e.cactusCooldown = Math.max(0, e.cactusCooldown - mdt);
        if (e.campfireCooldown > 0) e.campfireCooldown = Math.max(0, e.campfireCooldown - mdt);
        if (e.refuseTimer > 0) e.refuseTimer = Math.max(0, e.refuseTimer - mdt);
        if (e.angryTimer > 0) {
          e.angryTimer = Math.max(0, e.angryTimer - mdt);
          if (Math.random() < mdt * 7) {
            this.spawnHitParticles(e.x, e.y + (e.height || 1.9) * 0.95, e.z, [0.95, 0.22, 0.16], 1);
          }
        }
        if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - mdt);

        // Passenger mob seated inside a Wooden Boat's rear seat
        if (e.inBoat) {
          const b = e.inBoat;
          if (!b || b.hp <= 0 || this.entities.indexOf(b) < 0) {
            e.inBoat = null;
          } else {
            const bfx = Math.sin(b.yaw), bfz = Math.cos(b.yaw);
            e.x = b.x - bfx * 0.42;
            e.y = b.y + 0.14;
            e.z = b.z - bfz * 0.42;
            e.yaw = b.yaw;
            e.renderX = e.x;
            e.renderY = e.y;
            e.renderZ = e.z;
            e.renderYaw = e.yaw;
            e.visualY = e.y;
            e.speedSmooth = 0;
            continue;
          }
        }

        // Physical 3D Wooden Boat entity (buoyancy, water current drift, optional 2nd rider mob)
        if (e.kind === 'boat') {
          if (e.passenger && (e.passenger.hp <= 0 || this.entities.indexOf(e.passenger) < 0)) {
            e.passenger = null;
          }
          // Seat 1 nearby non-boss land mob/villager into rear seat of standard (non-chest) boat!
          if (!e.hasChest && !e.passenger && stepIdx === 0) {
            for (const cand of this.entities) {
              if (cand === e || cand.kind === 'boat' || cand.kind === 'horse' || cand.kind === 'bird' || cand.kind === 'fish' || cand.kind === 'elder_guardian' || cand.kind === 'guardian' || cand.kind === 'vex' || cand.inBoat || cand.rider || cand.hp <= 0) continue;
              if (Math.hypot(cand.x - e.x, cand.z - e.z) < 0.92 && Math.abs(cand.y - e.y) < 1.2) {
                e.passenger = cand;
                cand.inBoat = e;
                break;
              }
            }
          }
          if (e.rider) {
            e.renderX = e.x;
            e.renderY = e.y;
            e.renderZ = e.z;
            e.renderYaw = e.yaw;
            e.visualY = e.y;
            continue;
          }
          // Unmounted boat buoyancy, water-current drift, friction & ground settling
          const bx = Math.floor(e.x), bz = Math.floor(e.z);
          const bAt = world.getBlock(bx, Math.floor(e.y), bz);
          const bBelow = world.getBlock(bx, Math.floor(e.y - 0.12), bz);
          const onWater = bAt === B.WATER || bBelow === B.WATER;
          if (onWater) {
            let waterTop = Math.floor(e.y);
            if (bAt !== B.WATER) waterTop = Math.floor(e.y - 0.12);
            while (waterTop < CHUNK_HEIGHT - 2 && world.getBlock(bx, waterTop + 1, bz) === B.WATER) waterTop++;
            const targetY = waterTop + 0.84;
            e.y += (targetY - e.y) * Math.min(1, mdt * 12);
            e.vy = 0;
            // Gentle drift with flowing water currents
            if (typeof world.getWaterFlowVector === 'function') {
              const fv = world.getWaterFlowVector(bx, waterTop, bz);
              if (fv && (fv.x || fv.z)) {
                e.vx = (e.vx || 0) + (fv.x || 0) * 1.4 * mdt;
                e.vz = (e.vz || 0) + (fv.z || 0) * 1.4 * mdt;
              }
            }
            const damp = Math.exp(-3.2 * mdt);
            e.vx = (e.vx || 0) * damp;
            e.vz = (e.vz || 0) * damp;
          } else {
            e.vy = Math.max(-18, (e.vy || 0) - 22 * mdt);
            const ny = e.y + e.vy * mdt;
            const under = world.getBlock(bx, Math.floor(ny - 0.02), bz);
            if (BLOCKS[under]?.solid) {
              e.y = Math.floor(ny - 0.02) + 1.0;
              e.vy = 0;
              const isIce = under === B.ICE || under === B.FROSTED_ICE;
              const damp = Math.exp(-(isIce ? 0.5 : 8.0) * mdt);
              e.vx = (e.vx || 0) * damp;
              e.vz = (e.vz || 0) * damp;
            } else {
              e.y = ny;
            }
          }
          const nx = e.x + (e.vx || 0) * mdt;
          const nz = e.z + (e.vz || 0) * mdt;
          if (!BLOCKS[world.getBlock(Math.floor(nx), Math.floor(e.y + 0.25), Math.floor(e.z))]?.solid) e.x = nx;
          else e.vx = 0;
          if (!BLOCKS[world.getBlock(Math.floor(e.x), Math.floor(e.y + 0.25), Math.floor(nz))]?.solid) e.z = nz;
          else e.vz = 0;
          e.renderX = e.x;
          e.renderY = e.y;
          e.renderZ = e.z;
          e.renderYaw = e.yaw;
          e.visualY = e.y;
          continue;
        }

        // Flying 3D Bee AI: calm flower pollination vs angry red-eyed swarm pursuit, sting + Poison + stinger loss!
        if (e.kind === 'bee') {
          if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - mdt);
          if (e.angryTimer > 0) e.angryTimer = Math.max(0, e.angryTimer - mdt);
          e.wingPhase = (e.wingPhase || 0) + mdt * (e.angry ? 54.0 : 34.0);
          e.buzzTimer = (e.buzzTimer || 1.2) - mdt;

          // After stinging, bee loses stinger, calms down, and dies peacefully after 45–60s!
          if (e.hasStung) {
            e.angry = false;
            e.hostile = false;
            e.stungDeathTimer = (e.stungDeathTimer || 50) - mdt;
            if (e.stungDeathTimer <= 0) {
              this.spawnHitParticles(e.x, e.y + 0.3, e.z, [0.96, 0.84, 0.32], 8);
              e.hp = 0;
              this.entities.splice(i, 1);
              continue;
            }
          }

          if (e.angry && !e.hasStung) {
            e.hostile = true;
            if (e.angryTimer <= 0 && distPlayer > 24) {
              e.angry = false;
              e.hostile = false;
            } else {
              // True 3D flying pursuit directly toward player — climbs effortlessly over walls & 2-block pillars!
              const tx = playerPos[0], ty = playerPos[1] - 0.38, tz = playerPos[2];
              const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z;
              const d3 = Math.hypot(dx, dy, dz) || 0.001;
              const chaseSpd = 6.2;
              const ux = dx / d3, uy = dy / d3, uz = dz / d3;
              const aheadBlocked = isSolid(Math.floor(e.x + ux * 0.65), Math.floor(e.y + 0.2), Math.floor(e.z + uz * 0.65));
              const goalVx = ux * chaseSpd;
              const goalVz = uz * chaseSpd;
              const goalVy = aheadBlocked ? 5.6 : (uy * chaseSpd + Math.sin(e.wingPhase * 0.15 + e.phase) * 0.55);
              e.vx = (e.vx || 0) + (goalVx - (e.vx || 0)) * Math.min(1, mdt * 8.0);
              e.vy = (e.vy || 0) + (goalVy - (e.vy || 0)) * Math.min(1, mdt * 8.0);
              e.vz = (e.vz || 0) + (goalVz - (e.vz || 0)) * Math.min(1, mdt * 8.0);
              e.yaw = lerpAngle(e.yaw, Math.atan2(dx, dz), mdt * 12);

              if (e.buzzTimer <= 0 && distPlayer < 18) {
                e.buzzTimer = 0.55 + Math.random() * 0.45;
                player?.audio?.playBeeBuzz?.(true);
              }

              // Sting attack: 2 DMG Normal / 3 DMG Hard + Poison (10s Normal / 18s Hard) + stinger loss!
              if (d3 < 1.38 && e.attackCooldown <= 0 && player && !player.creative) {
                const isHard = player.difficulty === 'hard';
                const stingDmg = Math.max(1, Math.round(2 * diffMult)); // 2 Normal, 3 Hard
                const poisonSec = isHard ? 18.0 : 10.0;
                player.takeDamage(stingDmg, 'mob', { x: e.x, y: e.y + 0.3, z: e.z }, e);
                player.applyStatusEffect?.('poison', poisonSec);
                player.audio?.playBeeSting?.();
                this.spawnHitParticles(e.x, e.y + 0.3, e.z, [1.0, 0.35, 0.16], 10);
                e.hasStung = true;
                e.angry = false;
                e.hostile = false;
                e.angryTimer = 0;
                e.stungDeathTimer = 45 + Math.random() * 15;
                e.attackCooldown = 2.0;
                e.vx = -ux * 3.0;
                e.vy = 2.4;
                e.vz = -uz * 3.0;
              }
            }
          }

          if (!e.angry) {
            // Peaceful hovering & flower pollination
            e.hostile = false;
            e.walkTimer = (e.walkTimer || 2.0) - mdt;
            if (e.walkTimer <= 0) {
              e.walkTimer = 1.6 + Math.random() * 2.4;
              const ang = Math.random() * Math.PI * 2;
              e.targetYaw = ang;
            }
            e.yaw = lerpAngle(e.yaw, e.targetYaw ?? e.yaw, mdt * 3.5);
            const col = world.sampler.sampleColumn(Math.floor(e.x), Math.floor(e.z));
            const desiredY = Math.max(SEA_LEVEL + 1.4, col.height + 2.1) + Math.sin(e.wingPhase * 0.08 + e.phase) * 0.45;
            e.vx = (e.vx || 0) + (Math.sin(e.yaw) * 1.9 - (e.vx || 0)) * Math.min(1, mdt * 4);
            e.vz = (e.vz || 0) + (Math.cos(e.yaw) * 1.9 - (e.vz || 0)) * Math.min(1, mdt * 4);
            e.vy = (e.vy || 0) + ((desiredY - e.y) * 2.4 - (e.vy || 0)) * Math.min(1, mdt * 4);
            e.pollenTimer = (e.pollenTimer || 2.0) - mdt;
            if (e.pollenTimer <= 0 && distPlayer < 22) {
              e.pollenTimer = 1.4 + Math.random() * 2.2;
              this.spawnHitParticles(e.x, e.y + 0.1, e.z, [0.98, 0.90, 0.34], 2);
            }
            if (e.buzzTimer <= 0 && distPlayer < 9) {
              e.buzzTimer = 2.0 + Math.random() * 2.5;
              player?.audio?.playBeeBuzz?.(false);
            }
          }

          // 3D flying motion with solid-block avoidance
          const bnx = e.x + (e.vx || 0) * mdt;
          const bny = e.y + (e.vy || 0) * mdt;
          const bnz = e.z + (e.vz || 0) * mdt;
          if (!isSolid(Math.floor(bnx), Math.floor(e.y + 0.2), Math.floor(e.z))) e.x = bnx;
          else e.vx = -(e.vx || 0) * 0.3;
          if (!isSolid(Math.floor(e.x), Math.floor(e.y + 0.2), Math.floor(bnz))) e.z = bnz;
          else e.vz = -(e.vz || 0) * 0.3;
          if (!isSolid(Math.floor(e.x), Math.floor(bny + 0.1), Math.floor(e.z)) && bny > 2 && bny < CHUNK_HEIGHT - 2) {
            e.y = bny;
          } else {
            e.vy = Math.max(0.8, -(e.vy || 0) * 0.3);
          }
          e.renderX = e.x;
          e.renderY = e.y;
          e.renderZ = e.z;
          e.renderYaw = e.yaw;
          e.visualY = e.y;
          e.speedSmooth = Math.hypot(e.vx || 0, e.vz || 0);
          continue;
        }

        if (e.rider) continue;
        if (e.fleeTimer > 0) e.fleeTimer = Math.max(0, e.fleeTimer - mdt);
        if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - mdt);
        if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - mdt);
        if (e.jumpCooldown > 0) e.jumpCooldown = Math.max(0, e.jumpCooldown - mdt);
        if (e.steerCooldown > 0) e.steerCooldown = Math.max(0, e.steerCooldown - mdt);
        if (e.visualY === undefined) e.visualY = e.y;
        if (e.renderX === undefined) { e.renderX = e.x; e.renderY = e.y; e.renderZ = e.z; e.renderYaw = e.yaw; }
        if (e.targetYaw === undefined) e.targetYaw = e.yaw;
        if (e.moveVx === undefined) { e.moveVx = 0; e.moveVz = 0; e.speedSmooth = 0; }
        e.moveYaw = null;

        const mobInWater = world.getBlock(Math.floor(e.x), Math.floor(e.y + 0.35), Math.floor(e.z)) === B.WATER;

        // Sunlight burn on dry land for unhelmeted undead (Zombie, Zombie Villager, Baby Zombie, Drowned, Skeleton)
        if (
          dayFactor > 0.65 && weatherInt < 0.25 && !mobInWater && !e.helmet &&
          (e.kind === 'zombie' || e.kind === 'zombie_villager' || e.kind === 'baby_zombie' || e.kind === 'drowned' || e.kind === 'skeleton')
        ) {
          if (Math.random() < mdt * 2.5 && isOpenSkyAbove(e.x, e.y, e.z)) {
            e.burnTimer = Math.max(e.burnTimer || 0, 2.6);
          }
        }

        // Fire Aspect / Flame / Sunlight Burn DoT (spawns cooked meat drops on fire death!)
        if ((e.burnTimer || 0) > 0) {
          if (mobInWater) {
            e.burnTimer = 0;
          } else {
            e.burnTimer = Math.max(0, e.burnTimer - mdt);
            e.burnTickTimer = (e.burnTickTimer || 0.9) - mdt;
            if (Math.random() < mdt * 8) {
              this.spawnHitParticles(e.x, e.y + (e.height || 1.0) * 0.6, e.z, [1.0, 0.50, 0.10], 1);
            }
            if (e.burnTickTimer <= 0) {
              e.burnTickTimer = 0.95;
              if (player?._damageMob) {
                player._damageMob(e, 1, false, 0, 0, 0, { fireSeconds: 0.5, environmental: true });
              } else {
                e.hp = Math.max(0, e.hp - 1);
                e.hurtTimer = 0.28;
              }
              if (e.hp <= 0) {
                const deadIdx = this.entities.indexOf(e);
                if (deadIdx >= 0) this.entities.splice(deadIdx, 1);
                continue;
              }
            }
          }
        }

        const knockDamp = Math.exp(-5.4 * mdt);
        const playerFeetY = player ? player.y : (playerPos[1] - 1.62);
        const dyP = Math.abs(playerFeetY - e.y);
        const playerHidden = Boolean(player?.isInvisible && distPlayer > 1.5);

        if (e.kind === 'fish') {
          if (Math.random() < mdt * 0.65) e.turn = (Math.random() - 0.5) * 1.15;
          e.targetYaw += (e.turn || 0) * mdt;
          const lookDist = 0.95;
          const lx = e.x + Math.sin(e.yaw) * lookDist;
          const lz = e.z + Math.cos(e.yaw) * lookDist;
          if (world.getBlock(Math.floor(lx), Math.floor(e.y), Math.floor(lz)) !== B.WATER && e.steerCooldown <= 0) {
            e.targetYaw = e.yaw + (e.turnDir || 1) * (1.4 + Math.random() * 0.9);
            e.steerCooldown = 0.55;
          }
          e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-4.8 * mdt));
          const sp = e.fleeTimer > 0 ? (e.speed || 2.0) * 2.1 : (e.speed || 2.0);
          const alpha = 1 - Math.exp(-5.0 * mdt);
          e.moveVx += (Math.sin(e.yaw) * sp - e.moveVx) * alpha;
          e.moveVz += (Math.cos(e.yaw) * sp - e.moveVz) * alpha;
          const nx = e.x + (e.moveVx + e.vx) * mdt;
          const nz = e.z + (e.moveVz + e.vz) * mdt;
          const ny = Math.min(SEA_LEVEL - 0.65, e.y + (Math.sin(e.phase * 0.42) * 0.24 + e.vy) * mdt);
          if (world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)) === B.WATER) {
            e.x = nx; e.y = ny; e.z = nz;
          } else {
            e.moveVx *= 0.35;
            e.moveVz *= 0.35;
            e.targetYaw += (e.turnDir || 1) * 1.8 * mdt * 4;
          }
          e.vx *= knockDamp; e.vz *= knockDamp; e.vy *= Math.exp(-4.2 * mdt);
          const actualSp = Math.hypot(e.moveVx, e.moveVz);
          e.speedSmooth += (actualSp - e.speedSmooth) * (1 - Math.exp(-8.0 * mdt));
          e.phase += mdt * (2.6 + e.speedSmooth * 3.2);
          e.visualY += (e.y - e.visualY) * (1 - Math.exp(-14.0 * mdt));
        } else if (e.kind === 'bird') {
          if (Math.random() < mdt * 0.35) e.turn = (Math.random() - 0.5) * 0.65;
          e.targetYaw += (e.turn || 0.25) * mdt;
          e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-3.2 * mdt));
          const sp = e.fleeTimer > 0 ? (e.speed || 5.0) * 1.45 : (e.speed || 5.0);
          const alpha = 1 - Math.exp(-4.0 * mdt);
          e.moveVx += (Math.sin(e.yaw) * sp - e.moveVx) * alpha;
          e.moveVz += (Math.cos(e.yaw) * sp - e.moveVz) * alpha;
          e.x += (e.moveVx + e.vx) * mdt;
          e.z += (e.moveVz + e.vz) * mdt;
          e.y += (Math.sin(e.phase * 0.38) * 0.42 + e.vy) * mdt;
          e.vx *= knockDamp; e.vz *= knockDamp; e.vy *= Math.exp(-4.0 * mdt);
          e.speedSmooth += (sp - e.speedSmooth) * alpha;
          e.phase += mdt * 5.2;
          e.visualY += (e.y - e.visualY) * (1 - Math.exp(-12.0 * mdt));
        } else if (e.kind === 'vex') {
          // Ghostly Vex: flies freely in 3D, PHASES THROUGH SOLID WALLS, glows bright red when swoop-charging, expires after 35-90s!
          e.decayTimer = (e.decayTimer ?? 50) - mdt;
          if (e.decayTimer <= 0) {
            e.decayTick = (e.decayTick || 2.0) - mdt;
            if (e.decayTick <= 0) {
              e.decayTick = 2.0;
              e.hp -= 1;
              e.hurtTimer = 0.22;
              if (e.hp <= 0) {
                this.entities.splice(i, 1);
                continue;
              }
            }
          }
          const aggro = !playerHidden && distPlayer < 22;
          e.chargeTimer = (e.chargeTimer ?? 1.8) - mdt;
          if (aggro && e.chargeTimer <= 0) {
            e.charging = !e.charging;
            e.chargeTimer = e.charging ? 2.1 : (1.5 + Math.random() * 1.6);
          } else if (!aggro) {
            e.charging = false;
          }
          const targetX = aggro ? playerPos[0] : (e.ownerEvoker?.x ?? e.x);
          const targetY = aggro ? (playerFeetY + (e.charging ? 0.95 : 2.15)) : ((e.ownerEvoker?.y ?? e.y) + 2.2);
          const targetZ = aggro ? playerPos[2] : (e.ownerEvoker?.z ?? e.z);
          const dx = targetX - e.x, dy = targetY - e.y, dz = targetZ - e.z;
          const d3 = Math.hypot(dx, dy, dz) || 1;
          e.targetYaw = Math.atan2(dx, dz);
          e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-10.0 * mdt));
          const flySp = e.charging ? 4.8 : 2.2;
          const alpha = 1 - Math.exp(-6.5 * mdt);
          if (e.charging) {
            e.moveVx += ((dx / d3) * flySp - e.moveVx) * alpha;
            e.vy += ((dy / d3) * flySp - e.vy) * alpha;
            e.moveVz += ((dz / d3) * flySp - e.moveVz) * alpha;
          } else {
            const orbitAng = e.phase * 0.7;
            const ox = targetX + Math.cos(orbitAng) * 3.0 - e.x;
            const oz = targetZ + Math.sin(orbitAng) * 3.0 - e.z;
            const od = Math.hypot(ox, oz) || 1;
            e.moveVx += ((ox / od) * flySp - e.moveVx) * alpha;
            e.moveVz += ((oz / od) * flySp - e.moveVz) * alpha;
            e.vy += ((targetY - e.y) * 1.8 - e.vy) * alpha;
          }
          // Intentional wall phasing: Vex ignores solid block collision!
          e.x += (e.moveVx + e.vx) * mdt;
          e.y = Math.max(2, e.y + e.vy * mdt);
          e.z += (e.moveVz + e.vz) * mdt;
          e.vx *= knockDamp; e.vz *= knockDamp;
          if (player && !player.creative && !playerHidden && d3 < 1.35 && e.attackCooldown <= 0) {
            e.attackCooldown = 1.15;
            e.attackAnim = 0.28;
            const dmg = Math.round(9 * diffMult * 10) / 10;
            player.takeDamage(dmg, 'melee', { x: e.x, y: e.y + 0.4, z: e.z }, dmg, e);
            e.charging = false;
            e.chargeTimer = 1.6;
          }
          e.speedSmooth = Math.hypot(e.moveVx, e.moveVz);
          e.phase += mdt * 8.5;
          e.visualY += (e.y - e.visualY) * (1 - Math.exp(-16.0 * mdt));
        } else if (e.kind === 'guardian' || e.kind === 'elder_guardian') {
          // Ocean Monument Guardian & Elder Guardian: 3D swimming, retractable spikes, LoS-blockable charging laser & Elder Mining Fatigue III curse!
          const isElder = e.kind === 'elder_guardian';
          e.spikeTimer = (e.spikeTimer ?? 2.2) - mdt;
          if (e.spikeTimer <= 0) {
            e.spikesOut = !e.spikesOut;
            e.spikeTimer = e.spikesOut ? 3.2 : 1.4;
          }
          // Elder Guardian Mining Fatigue III Curse: checks every 60s (fast 4s initial trigger on first approach!) within 50m
          if (isElder && player && !player.creative) {
            e.curseTimer = (e.curseTimer ?? 5.0) - mdt;
            if (e.curseTimer <= 0) {
              if (distPlayer <= 50 && !player.hasEffect('mining_fatigue')) {
                player.applyStatusEffect('mining_fatigue', 300, { elderCurse: true });
                e.curseTimer = 60.0;
              } else {
                e.curseTimer = 5.0;
              }
            }
          }
          const eyeY = e.y + (isElder ? 0.95 : 0.48);
          const pTorsoY = playerFeetY + 1.0;
          const dx3 = playerPos[0] - e.x, dy3 = pTorsoY - eyeY, dz3 = playerPos[2] - e.z;
          const d3 = Math.hypot(dx3, dy3, dz3);
          const laserRange = isElder ? 20.0 : 15.0;
          const laserChargeDur = isElder ? 3.0 : 4.0;
          let hasLoS = false;
          if (player && !player.creative && !playerHidden && d3 < laserRange && d3 > 0.5) {
            const invD = 1 / d3;
            const clearD = player.raycastSolidDist(e.x, eyeY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, d3);
            if (clearD + 0.35 >= d3) hasLoS = true;
          }
          if (hasLoS) {
            e.spikesOut = true;
            e.targetYaw = Math.atan2(dx3, dz3);
            e.laserTarget = [playerPos[0], pTorsoY, playerPos[2]];
            e.laserTimer = (e.laserTimer || 0) + mdt;
            e.laserProg = Math.min(1, e.laserTimer / laserChargeDur);
            if (Math.random() < mdt * 5.0) {
              player.audio?.playGuardianLaser?.(e.laserProg);
            }
            if (e.laserTimer >= laserChargeDur) {
              e.laserTimer = 0;
              e.laserProg = 0;
              const baseDmg = isElder ? 12 : 6;
              const totalDmg = Math.round(baseDmg * diffMult * 10) / 10;
              // Split physical + magic pierce matching authentic Guardian beam
              player.takeDamage(totalDmg * 0.55, 'projectile', { x: e.x, y: eyeY, z: e.z }, totalDmg, e);
              player.takeDamage(totalDmg * 0.45, 'magic', { x: e.x, y: eyeY, z: e.z }, totalDmg, e);
              this.spawnHitParticles(playerPos[0], pTorsoY, playerPos[2], [0.45, 1.0, 0.58], 12);
            }
          } else {
            // Breaking line of sight behind a Prismarine pillar immediately cancels the beam charge!
            e.laserTimer = 0;
            e.laserProg = 0;
            e.laserTarget = null;
          }
          // 3D Underwater swimming movement (stays near Monument bounds/homeY)
          e.walkTimer -= mdt;
          if (e.walkTimer <= 0) {
            e.walkTimer = 2.0 + Math.random() * 2.5;
            if (!hasLoS) {
              const hx = (e.homeX ?? e.x) - e.x;
              const hz = (e.homeZ ?? e.z) - e.z;
              if (Math.hypot(hx, hz) > (isElder ? 12 : 20)) e.targetYaw = Math.atan2(hx, hz);
              else e.targetYaw = e.yaw + (Math.random() - 0.5) * 2.2;
            }
          }
          e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-5.0 * mdt));
          const swimSp = hasLoS ? (d3 < 5.5 ? -1.4 : (isElder ? 0.55 : 1.15)) : (isElder ? 1.05 : 1.85);
          const alpha = 1 - Math.exp(-4.5 * mdt);
          e.moveVx += (Math.sin(e.yaw) * swimSp - e.moveVx) * alpha;
          e.moveVz += (Math.cos(e.yaw) * swimSp - e.moveVz) * alpha;
          const wantY = hasLoS ? Math.min(SEA_LEVEL - 2.2, Math.max(6, playerFeetY + 0.4)) : (e.homeY ?? e.y);
          const swimVy = Math.max(-2.2, Math.min(2.2, (wantY - e.y) * 1.2 + Math.sin(e.phase * 0.5) * 0.35));
          const physR = isElder ? 0.85 : 0.45;
          const nx = e.x + (e.moveVx + e.vx) * mdt;
          const nz = e.z + (e.moveVz + e.vz) * mdt;
          const ny = Math.min(SEA_LEVEL - (isElder ? 2.1 : 1.2), Math.max(4, e.y + (mobInWater ? swimVy : -9.0) * mdt));
          if (!isBodyBlocked(nx, e.y, e.z, physR, e.height)) e.x = nx;
          if (!isBodyBlocked(e.x, e.y, nz, physR, e.height)) e.z = nz;
          if (!isBodyBlocked(e.x, ny, e.z, physR, e.height)) e.y = ny;
          e.vx *= knockDamp; e.vz *= knockDamp; e.vy *= knockDamp;
          e.speedSmooth = Math.hypot(e.moveVx, e.moveVz);
          e.phase += mdt * (3.0 + e.speedSmooth * 2.5);
          e.visualY += (e.y - e.visualY) * (1 - Math.exp(-12.0 * mdt));
        } else {
          // Ground wildlife, Sheep, 13-Profession Villagers, Witches, Creepers, Skeletons, Drowned, Illagers & Hostiles
          const isZombieFamily = e.kind === 'zombie' || e.kind === 'zombie_villager' || e.kind === 'baby_zombie';
          let desiredSpeed = e.kind === 'villager' ? 1.45 : 1.55;
          let turnSpeed = 4.8;

          // Regular Zombie submerged underwater for 30s converts into Drowned!
          if (e.kind === 'zombie') {
            if (mobInWater) {
              e.submergeTimer = (e.submergeTimer || 0) + mdt;
              if (e.submergeTimer >= 30.0) {
                const drowned = this._makeMob('drowned', e.x, e.y, e.z, { yaw: e.yaw });
                this.entities[i] = drowned;
                this.spawnHitParticles(e.x, e.y + 1.0, e.z, [0.22, 0.86, 0.80], 12);
                continue;
              }
            } else {
              e.submergeTimer = Math.max(0, (e.submergeTimer || 0) - mdt * 2);
            }
          }

          // Unemployed Villager checks nearby job-site block to claim profession (and refresh if job site changes before locked!)
          if (e.kind === 'villager' && e.profession === 'unemployed' && !e.locked && Math.random() < mdt * 0.45) {
            const vx0 = Math.floor(e.x), vy0 = Math.floor(e.y), vz0 = Math.floor(e.z);
            let claimed = null;
            for (let dy = -1; dy <= 1 && !claimed; dy++) {
              for (let dz = -4; dz <= 4 && !claimed; dz++) {
                for (let dx = -4; dx <= 4 && !claimed; dx++) {
                  const bid = world.getBlock(vx0 + dx, vy0 + dy, vz0 + dz);
                  if (JOB_SITE_TO_PROFESSION[bid]) claimed = JOB_SITE_TO_PROFESSION[bid];
                }
              }
            }
            if (claimed && VILLAGER_PROFESSIONS[claimed]) {
              const sigs = new Set();
              for (const o of this.entities) {
                if (o.kind === 'villager' && o !== e && o.offers && Math.hypot(o.x - e.x, o.z - e.z) < 48) {
                  sigs.add(getOfferListSignature(o.offers));
                }
              }
              const pDef = VILLAGER_PROFESSIONS[claimed];
              e.profession = claimed;
              e.role = pDef.name;
              e.name = `Village ${pDef.name}`;
              e.villagerSeed = ((e.villagerSeed || 1) + 1013904223) >>> 0;
              e.offers = generateVillagerOffers(e.villagerSeed, claimed, sigs);
              this.spawnHitParticles(e.x, e.y + 1.4, e.z, [0.35, 0.96, 0.46], 10);
            }
          }

          // Sheep wool natural fast regrowth + autonomous grass eating!
          if (e.kind === 'sheep') {
            if (e.sheared) {
              e.regrowTimer = (e.regrowTimer || 22) - mdt;
              if (e.regrowTimer <= 0) {
                e.sheared = false;
                e.regrowTimer = 0;
                const wCol = e.woolColor === 'pink' ? [0.98, 0.65, 0.78] : [0.95, 0.94, 0.90];
                this.spawnHitParticles(e.x, e.y + 0.8, e.z, wCol, 6);
              }
            }
            if (e.grazeTimer > 0) {
              e.grazeTimer = Math.max(0, e.grazeTimer - mdt);
              if (Math.random() < mdt * 4.5) {
                this.spawnHitParticles(e.x + Math.sin(e.yaw) * 0.55, e.y + 0.12, e.z + Math.cos(e.yaw) * 0.55, [0.42, 0.76, 0.28], 2);
              }
              if (e.grazeTimer <= 0) {
                const gx = Math.floor(e.x), gy = Math.floor(e.y - 0.15), gz = Math.floor(e.z);
                if (world.getBlock(gx, gy, gz) === B.GRASS) {
                  world.setBlock(gx, gy, gz, B.DIRT, true);
                  this.spawnBlockParticles(gx, gy, gz, B.GRASS, 7);
                }
                if (e.sheared) {
                  e.sheared = false;
                  e.regrowTimer = 0;
                  const wCol = e.woolColor === 'pink' ? [0.98, 0.65, 0.78] : [0.95, 0.94, 0.90];
                  this.spawnHitParticles(e.x, e.y + 0.8, e.z, wCol, 8);
                }
                e.grazeCooldown = e.sheared ? (4 + Math.random() * 4) : (9 + Math.random() * 9);
              }
            } else {
              e.grazeCooldown = (e.grazeCooldown ?? 6) - mdt * (e.sheared ? 2.2 : 1.0);
              if (e.grazeCooldown <= 0 && e.fleeTimer <= 0 && e.onGround) {
                const gx = Math.floor(e.x), gy = Math.floor(e.y - 0.15), gz = Math.floor(e.z);
                if (world.getBlock(gx, gy, gz) === B.GRASS) {
                  e.grazeTimer = 1.6;
                  e.moving = false;
                } else {
                  e.grazeCooldown = 2.0;
                }
              }
            }
          }

          if (e.kind === 'creeper' && !playerHidden && distPlayer < 16 && dyP < 5) {
            e.targetYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            turnSpeed = 9.0;
            if (distPlayer < 3.1 && dyP < 2.3 && !player?.creative) {
              e.fuseTimer = (e.fuseTimer || 0) + mdt;
              e.moving = distPlayer > 1.8;
              desiredSpeed = 1.15;
              if (Math.random() < mdt * 12) {
                this.spawnHitParticles(e.x, e.y + 1.15, e.z, [0.92, 0.96, 0.90], 2);
              }
              if (e.fuseTimer >= 1.5) {
                if (player?.explodeAt) {
                  player.explodeAt(e.x, e.y + 0.5, e.z, 3.2, 14, 'explosion');
                }
                e.hp = 0;
                this.entities.splice(i, 1);
                continue;
              }
            } else {
              if (e.fuseTimer > 0) {
                e.fuseTimer = distPlayer > 6.2 ? 0 : Math.max(0, e.fuseTimer - mdt * 1.4);
              }
              e.moving = distPlayer > 1.4;
              desiredSpeed = 2.25;
            }
          } else if ((e.kind === 'skeleton' || e.kind === 'raider') && !playerHidden && distPlayer < 18 && dyP < 7) {
            const isRaider = e.kind === 'raider';
            const aimYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            e.targetYaw = aimYaw;
            turnSpeed = 7.8;

            const strafeDir = (e.turnDir || 1);
            if (distPlayer > 12.5) {
              e.moveYaw = aimYaw;
              e.moving = true;
              desiredSpeed = isRaider ? 2.35 : 2.15;
            } else if (distPlayer < 5.2) {
              e.moveYaw = aimYaw + Math.PI + strafeDir * 0.35;
              e.moving = true;
              desiredSpeed = 1.65;
            } else {
              e.strafeSwitchTimer = (e.strafeSwitchTimer || 2.8) - mdt;
              if (e.strafeSwitchTimer <= 0) {
                e.turnDir = -strafeDir;
                e.strafeSwitchTimer = 2.2 + Math.random() * 2.4;
              }
              e.moveYaw = aimYaw + (e.turnDir || 1) * (Math.PI * 0.5);
              e.moving = (e.bowDrawProg || 0) < 0.72;
              desiredSpeed = 1.15;
            }

            const mobEyeY = e.y + 1.42;
            const playerTorsoY = playerFeetY + 1.05;
            const dx3 = playerPos[0] - e.x;
            const dy3 = playerTorsoY - mobEyeY;
            const dz3 = playerPos[2] - e.z;
            const dist3d = Math.hypot(dx3, dy3, dz3);
            const horizD = Math.max(0.25, Math.hypot(dx3, dz3));
            const targetPitch = Math.atan2(dy3, horizD);
            e.aimPitch = (e.aimPitch || 0) + (targetPitch - (e.aimPitch || 0)) * Math.min(1, mdt * 8.0);

            const yawErr = Math.abs(wrapAngle(aimYaw - e.yaw));
            const maxAimCone = (18 * Math.PI) / 180;
            let canAim = false;
            if (player && !player.creative && distPlayer <= 16.5 && dist3d > 0.5 && yawErr <= maxAimCone && e.attackCooldown <= 0) {
              const invD = 1 / dist3d;
              const clearDist = player.raycastSolidDist(e.x, mobEyeY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, dist3d);
              if (clearDist + 0.4 >= dist3d) canAim = true;
            }

            const drawDuration = isRaider ? 1.15 : 0.85;
            if (canAim) {
              e.bowDrawTimer = (e.bowDrawTimer || 0) + mdt;
              e.bowDrawProg = Math.min(1.0, e.bowDrawTimer / drawDuration);
              if (e.bowDrawTimer >= drawDuration) {
                e.bowDrawTimer = 0;
                e.bowDrawProg = 0;
                e.attackCooldown = isRaider ? 1.65 : 1.45;
                e.attackAnim = 0.28;
                const spd = isRaider ? 26.0 : 23.0;
                const grav = isRaider ? 11.0 : 14.0;
                const flightT = Math.max(0.08, horizD / spd);
                const dirX = Math.sin(e.yaw);
                const dirZ = Math.cos(e.yaw);
                const spawnX = e.x + dirX * 0.52 + dirZ * 0.24;
                const spawnY = e.y + 1.32;
                const spawnZ = e.z + dirZ * 0.52 - dirX * 0.24;
                const aimDx = playerPos[0] - spawnX;
                const aimDy = playerTorsoY - spawnY;
                const aimDz = playerPos[2] - spawnZ;
                const aimHD = Math.max(0.25, Math.hypot(aimDx, aimDz));
                const vx = (aimDx / aimHD) * spd;
                const vz = (aimDz / aimHD) * spd;
                const vy = Math.max(-14, Math.min(16, (aimDy + 0.5 * grav * flightT * flightT) / flightT));
                world.projectiles.push({
                  kind: 'arrow',
                  owner: isRaider ? 'raider' : 'skeleton',
                  attacker: e,
                  x: spawnX,
                  y: spawnY,
                  z: spawnZ,
                  vx: vx + (Math.random() - 0.5) * 0.75,
                  vy: vy + (Math.random() - 0.5) * 0.35,
                  vz: vz + (Math.random() - 0.5) * 0.75,
                  gravity: grav,
                  damage: 5,
                  piercingLeft: 0,
                  retrievable: false,
                  age: 0,
                });
              }
            } else {
              e.bowDrawTimer = Math.max(0, (e.bowDrawTimer || 0) - mdt * 2.5);
              e.bowDrawProg = Math.min(1.0, e.bowDrawTimer / drawDuration);
            }
          } else if (e.kind === 'evoker' && !playerHidden && distPlayer < 20 && dyP < 8) {
            // Woodland Mansion Evoker: alternates telegraphed Evoker Fangs (line or close defensive ring) & summoning 2-3 Vexes!
            const aimYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            e.targetYaw = aimYaw;
            turnSpeed = 8.5;
            if (distPlayer < 5.5) {
              e.moveYaw = aimYaw + Math.PI;
              e.moving = true;
              desiredSpeed = 1.85;
            } else if (distPlayer > 12.5) {
              e.moveYaw = aimYaw;
              e.moving = true;
              desiredSpeed = 2.05;
            } else {
              e.moving = false;
              desiredSpeed = 0;
            }
            if (e.castTimer > 0) {
              e.castTimer = Math.max(0, e.castTimer - mdt);
              if (Math.random() < mdt * 12) {
                const sc = e.castKind === 'vex' ? [0.88, 0.94, 1.0] : [0.76, 0.42, 0.98];
                this.spawnHitParticles(e.x, e.y + 1.5, e.z, sc, 2);
              }
            }
            e.spellCooldown = (e.spellCooldown ?? 2.5) - mdt;
            if (player && !player.creative && e.spellCooldown <= 0 && distPlayer < 17) {
              const livingVexes = this.entities.filter((m) => m.kind === 'vex' && m.ownerEvoker === e && m.hp > 0).length;
              const doVex = (e.spellCycle % 2 === 1) && livingVexes < 4;
              e.spellCycle = (e.spellCycle || 0) + 1;
              e.spellCooldown = 4.6;
              e.castTimer = 1.1;
              e.attackAnim = 0.45;
              player.audio?.playEvokerCast?.();
              if (doVex) {
                e.castKind = 'vex';
                const count = Math.min(4 - livingVexes, 2 + ((Math.random() * 2) | 0));
                for (let vi = 0; vi < count; vi++) {
                  const ang = (vi / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
                  this.entities.push(this._makeMob('vex', e.x + Math.cos(ang) * 1.4, e.y + 1.6, e.z + Math.sin(ang) * 1.4, {
                    ownerEvoker: e,
                  }));
                }
                this.spawnHitParticles(e.x, e.y + 1.6, e.z, [0.86, 0.94, 1.0], 14);
              } else {
                e.castKind = 'fangs';
                if (distPlayer < 3.4) {
                  // Close-range defensive ring of 6 snapping fangs around Evoker!
                  for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    this.evokerFangs.push({
                      x: e.x + Math.cos(a) * 1.75,
                      y: e.y,
                      z: e.z + Math.sin(a) * 1.75,
                      delay: 0.08 + k * 0.04,
                      age: 0,
                      hitPlayer: false,
                      owner: e,
                    });
                  }
                } else {
                  // Mid-range straight line of 8 snapping fangs racing toward player!
                  const fx = (playerPos[0] - e.x) / Math.max(0.1, distPlayer);
                  const fz = (playerPos[2] - e.z) / Math.max(0.1, distPlayer);
                  for (let k = 1; k <= 8; k++) {
                    this.evokerFangs.push({
                      x: e.x + fx * (k * 1.45),
                      y: playerFeetY,
                      z: e.z + fz * (k * 1.45),
                      delay: k * 0.075,
                      age: 0,
                      hitPlayer: false,
                      owner: e,
                    });
                  }
                }
                this.spawnHitParticles(e.x, e.y + 1.5, e.z, [0.76, 0.42, 0.98], 14);
              }
            }
          } else if (e.kind === 'drowned' && !playerHidden && distPlayer < 18 && dyP < 8) {
            // Drowned: swims smoothly toward player; Trident-wielders throw 3D Tridents at mid-range!
            const aimYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            e.targetYaw = aimYaw;
            turnSpeed = 8.0;
            if (e.hasTrident && distPlayer > 3.2 && distPlayer < 15.5) {
              e.moving = distPlayer > 9.5;
              desiredSpeed = mobInWater ? 2.4 : 1.9;
              if (player && !player.creative && e.attackCooldown <= 0) {
                const eyeY = e.y + 1.4;
                const pTorsoY = playerFeetY + 1.0;
                const dx3 = playerPos[0] - e.x, dy3 = pTorsoY - eyeY, dz3 = playerPos[2] - e.z;
                const d3 = Math.hypot(dx3, dy3, dz3);
                const clearD = player.raycastSolidDist(e.x, eyeY, e.z, dx3 / d3, dy3 / d3, dz3 / d3, d3);
                if (clearD + 0.4 >= d3) {
                  e.attackCooldown = 2.1;
                  e.attackAnim = 0.32;
                  const spd = 21.0;
                  const grav = 12.0;
                  const hd = Math.max(0.25, Math.hypot(dx3, dz3));
                  const ft = Math.max(0.08, hd / spd);
                  world.projectiles.push({
                    kind: 'trident',
                    owner: 'drowned',
                    attacker: e,
                    x: e.x + Math.sin(e.yaw) * 0.5,
                    y: eyeY,
                    z: e.z + Math.cos(e.yaw) * 0.5,
                    vx: (dx3 / hd) * spd,
                    vy: Math.max(-12, Math.min(14, (dy3 + 0.5 * grav * ft * ft) / ft)),
                    vz: (dz3 / hd) * spd,
                    gravity: grav,
                    damage: 8,
                    age: 0,
                  });
                }
              }
            } else {
              e.moving = distPlayer > 1.05;
              desiredSpeed = mobInWater ? 2.65 : 2.15;
              if (player && !player.creative && distPlayer < 1.45 && dyP < 1.4 && e.attackCooldown <= 0) {
                e.attackCooldown = 1.25;
                e.attackAnim = 0.28;
                const dmg = Math.round(4 * diffMult * 10) / 10;
                player.takeDamage(dmg, 'melee', { x: e.x, y: e.y + 1.0, z: e.z }, dmg, e);
              }
            }
          } else if (e.hostile && !playerHidden && distPlayer < 16 && dyP < 5) {
            e.targetYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            const isWitch = e.kind === 'witch';
            const isVind = e.kind === 'vindicator';
            const isCaveSp = e.kind === 'cave_spider';
            const isBabyZ = e.kind === 'baby_zombie';
            if (isVind) e.charging = true;
            const stopDist = isWitch ? 4.2 : (isCaveSp ? 0.92 : (e.kind === 'spider' ? 1.15 : 1.02));
            const attackRange = isWitch ? 5.8 : (isVind ? 1.62 : (isCaveSp ? 1.28 : (e.kind === 'spider' ? 1.42 : 1.35)));
            e.moving = distPlayer > stopDist;
            desiredSpeed = isBabyZ ? 3.40 : (isVind ? 3.25 : (isCaveSp ? 3.25 : (e.kind === 'spider' ? 3.15 : (isWitch ? 1.95 : 2.35))));
            turnSpeed = 9.0;

            if (player && !player.creative && distPlayer < attackRange && dyP < (isWitch ? 2.6 : 1.35) && e.attackCooldown <= 0) {
              const mobChestY = e.y + Math.min(1.25, (e.height || 1.2) * 0.65);
              const playerTorsoY = playerFeetY + 0.92;
              const dx3 = playerPos[0] - e.x;
              const dy3 = playerTorsoY - mobChestY;
              const dz3 = playerPos[2] - e.z;
              const dist3d = Math.hypot(dx3, dy3, dz3);
              if (dist3d < (isWitch ? 6.2 : 1.80)) {
                const invD = 1 / Math.max(0.001, dist3d);
                const clearDist = player.raycastSolidDist(e.x, mobChestY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, dist3d);
                if (clearDist + 0.22 >= dist3d) {
                  e.attackCooldown = isWitch ? 2.1 : (isVind ? 1.15 : 1.25);
                  e.attackAnim = 0.28;
                  const atkPos = { x: e.x, y: mobChestY, z: e.z };
                  if (isWitch) {
                    const dmg = Math.round(4 * diffMult * 10) / 10;
                    this.spawnHitParticles(playerPos[0], playerTorsoY, playerPos[2], [0.76, 0.26, 0.98], 14);
                    player.takeDamage(dmg, 'magic', atkPos, dmg, e);
                  } else if (isVind) {
                    const dmg = Math.round(13 * diffMult * 10) / 10;
                    player.takeDamage(dmg, 'vindicator_axe', atkPos, dmg, e);
                  } else if (isCaveSp) {
                    const dmg = Math.round(2 * diffMult * 10) / 10;
                    player.takeDamage(dmg, 'melee', atkPos, dmg, e);
                    player.applyStatusEffect('poison', diffCfg.caveSpiderPoisonSec || 7);
                  } else {
                    const baseD = isZombieFamily ? 4 : 3;
                    const dmg = Math.round(baseD * diffMult * 10) / 10;
                    player.takeDamage(dmg, 'melee', atkPos, dmg, e);
                  }
                }
              }
            }
          } else if (isZombieFamily && distPlayer >= 8) {
            // Zombies hunt nearby Villagers -> on kill, 50% Normal / 100% Hard infection into Zombie Villager!
            let prey = null, preyD = 10.5;
            for (const o of this.entities) {
              if (o.kind === 'villager' && o.hp > 0) {
                const d = Math.hypot(o.x - e.x, o.z - e.z);
                if (d < preyD && Math.abs(o.y - e.y) < 3.5) { preyD = d; prey = o; }
              }
            }
            if (prey) {
              e.targetYaw = Math.atan2(prey.x - e.x, prey.z - e.z);
              e.moving = preyD > 1.0;
              desiredSpeed = e.kind === 'baby_zombie' ? 3.3 : 2.25;
              turnSpeed = 8.5;
              if (preyD < 1.35 && e.attackCooldown <= 0) {
                e.attackCooldown = 1.25;
                e.attackAnim = 0.28;
                prey.hp -= Math.round(4 * diffMult);
                prey.hurtTimer = 0.35;
                prey.fleeTimer = 2.0;
                this.spawnHitParticles(prey.x, prey.y + 1.1, prey.z, [0.95, 0.24, 0.20], 6);
                if (prey.hp <= 0) {
                  const infectChance = diffCfg.villagerInfectionChance ?? 0.5;
                  if (Math.random() < infectChance) {
                    const zvKind = (e.kind === 'baby_zombie' && Math.random() < 0.05) ? 'baby_zombie' : 'zombie_villager';
                    this.entities.push(this._makeMob(zvKind, prey.x, prey.y, prey.z, {
                      yaw: prey.yaw,
                      profession: prey.profession,
                    }));
                    this.spawnHitParticles(prey.x, prey.y + 1.2, prey.z, [0.32, 0.85, 0.28], 12);
                  }
                }
              }
            } else {
              e.walkTimer -= mdt;
              if (e.walkTimer <= 0) {
                e.moving = !e.moving;
                e.walkTimer = e.moving ? (2.4 + Math.random() * 4.2) : (1.6 + Math.random() * 3.0);
                if (e.moving) e.targetYaw = e.yaw + (Math.random() - 0.5) * 2.4;
              }
            }
          } else if (e.kind === 'sheep' && e.grazeTimer > 0) {
            e.moving = false;
            desiredSpeed = 0;
          } else if (e.fleeTimer > 0) {
            e.targetYaw = Math.atan2(e.x - playerPos[0], e.z - playerPos[2]);
            e.moving = true;
            desiredSpeed = e.kind === 'villager' ? 2.85 : 3.65;
            turnSpeed = 8.5;
          } else if (e.kind === 'villager') {
            if (distPlayer < 4.0 && !playerHidden) {
              e.moving = false;
              e.targetYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
              turnSpeed = 5.5;
            } else {
              e.walkTimer -= mdt;
              if (e.homeX != null && Math.hypot(e.x - e.homeX, e.z - e.homeZ) > 22) {
                e.targetYaw = Math.atan2(e.homeX - e.x, e.homeZ - e.z);
                e.moving = true;
                e.walkTimer = 2.5;
              } else if (e.walkTimer <= 0) {
                e.moving = !e.moving;
                e.walkTimer = e.moving ? (3.0 + Math.random() * 4.5) : (2.0 + Math.random() * 3.0);
                if (e.moving) {
                  e.targetYaw = e.yaw + (Math.random() - 0.5) * 2.1;
                  e.turnDir = Math.random() < 0.5 ? 1 : -1;
                }
              }
            }
          } else {
            if (e.kind === 'vindicator') e.charging = false;
            if ((e.kind === 'skeleton' || e.kind === 'raider') && e.bowDrawTimer > 0) {
              e.bowDrawTimer = Math.max(0, e.bowDrawTimer - mdt * 3.0);
              e.bowDrawProg = e.bowDrawTimer / (e.kind === 'raider' ? 1.15 : 0.85);
            }
            if (e.kind === 'creeper' && e.fuseTimer > 0) {
              e.fuseTimer = Math.max(0, e.fuseTimer - mdt * 1.5);
            }
            e.walkTimer -= mdt;
            if (e.walkTimer <= 0) {
              e.moving = !e.moving;
              e.walkTimer = e.moving ? (2.4 + Math.random() * 4.2) : (1.6 + Math.random() * 3.0);
              if (e.moving) {
                e.targetYaw = e.yaw + (Math.random() - 0.5) * 2.4;
                e.turnDir = Math.random() < 0.5 ? 1 : -1;
              }
            } else if (e.moving) {
              e.targetYaw += Math.sin(e.phase * 0.21 + (e.maxHp || 8)) * 0.25 * mdt;
            }
          }

          e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-turnSpeed * mdt));

          const physR = e.kind === 'baby_zombie' ? 0.22
            : (e.kind === 'cave_spider' ? 0.24 : Math.min(0.30, (e.radius || 0.6) * 0.44));

          // Sticky Cobweb Slowdown (Spiders & Cave Spiders remain immune!)
          let inCobweb = false;
          if (e.kind !== 'spider' && e.kind !== 'cave_spider') {
            const cwMinX = Math.floor(e.x - physR), cwMaxX = Math.floor(e.x + physR);
            const cwMinY = Math.floor(e.y + 0.05), cwMaxY = Math.floor(e.y + Math.max(0.4, (e.height || 1.1) - 0.1));
            const cwMinZ = Math.floor(e.z - physR), cwMaxZ = Math.floor(e.z + physR);
            for (let cy = cwMinY; cy <= cwMaxY && !inCobweb; cy++) {
              for (let cz = cwMinZ; cz <= cwMaxZ && !inCobweb; cz++) {
                for (let cx = cwMinX; cx <= cwMaxX && !inCobweb; cx++) {
                  if (world.getBlock(cx, cy, cz) === B.COBWEB) inCobweb = true;
                }
              }
            }
          }

          const moveHeading = e.moveYaw != null ? e.moveYaw : e.yaw;
          const fwdX = Math.sin(moveHeading);
          const fwdZ = Math.cos(moveHeading);
          let speedScale = inCobweb ? 0.25 : 1.0;
          if ((e.slowTimer || 0) > 0) speedScale *= 0.40; // Bane of Arthropods Slowness IV!

          if (e.moving) {
            const probeDist = 0.72 + physR;
            const px = Math.floor(e.x + fwdX * probeDist);
            const pz = Math.floor(e.z + fwdZ * probeDist);
            const py = Math.floor(e.y + 0.05);
            const bAhead = world.getBlock(px, py, pz);
            const bAbove = world.getBlock(px, py + 1, pz);
            const bHead = world.getBlock(px, py + 2, pz);
            const bBelow = world.getBlock(px, py - 1, pz);
            const bBelow2 = world.getBlock(px, py - 2, pz);

            // Hard Difficulty ONLY: aggroed Zombies crack & break down closed wooden doors! (Normal = knock only)
            if (isZombieFamily && (bAhead === B.DOOR_CLOSED || bAhead === B.DOOR_TOP_CLOSED)) {
              if (diffCfg.zombieBreakDoors) {
                e.doorBreakTimer = (e.doorBreakTimer || 0) + mdt;
                if (Math.random() < mdt * 5.0) {
                  this.spawnBlockParticles(px, py, pz, B.OAK_PLANKS, 3);
                  player?.audio?.playHit?.(1);
                }
                if (e.doorBreakTimer >= 2.4) {
                  e.doorBreakTimer = 0;
                  const baseY = bAhead === B.DOOR_TOP_CLOSED ? py - 1 : py;
                  world.setBlock(px, baseY, pz, B.AIR, true);
                  world.setBlock(px, baseY + 1, pz, B.AIR, true);
                  world.spawnDroppedItem(px + 0.5, baseY + 0.5, pz + 0.5, { id: B.DOOR_CLOSED, count: 1 });
                  this.spawnBlockParticles(px, baseY, pz, B.OAK_PLANKS, 14);
                  player?.audio?.playBreak?.(1);
                }
              } else {
                // Normal difficulty: knock on door only, never break it!
                e.doorBreakTimer = 0;
                if (Math.random() < mdt * 1.4) {
                  this.spawnBlockParticles(px, py, pz, B.OAK_PLANKS, 1);
                }
              }
            } else if (e.doorBreakTimer > 0) {
              e.doorBreakTimer = Math.max(0, e.doorBreakTimer - mdt * 2);
            }

            const tallWall = Boolean(BLOCKS[bAhead]?.solid && bAhead !== B.CAMPFIRE && !isBedBlock(bAhead) && (BLOCKS[bAbove]?.solid || (e.height > 1.25 && BLOCKS[bHead]?.solid)));
            const hazardAhead = (e.kind !== 'drowned' && bAhead === B.WATER) || bAhead === B.LAVA || bAhead === B.CACTUS || (e.kind !== 'drowned' && bBelow === B.WATER) || bBelow === B.LAVA || bBelow === B.CACTUS;
            const steepDrop = !e.hostile && e.fleeTimer <= 0 && !BLOCKS[bBelow]?.solid && !BLOCKS[bBelow2]?.solid;

            if (hazardAhead || tallWall || steepDrop) {
              if (e.steerCooldown <= 0 && e.moveYaw == null) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * (1.35 + Math.random() * 0.85);
                e.steerCooldown = 0.55;
              }
              speedScale *= 0.22;
            } else if (BLOCKS[bAhead]?.solid && bAhead !== B.CAMPFIRE && !isBedBlock(bAhead) && !BLOCKS[bAbove]?.solid && e.onGround && e.jumpCooldown <= 0) {
              e.vy = inCobweb ? 2.2 : 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            }
          }

          // Gentle mob-to-mob crowd separation
          let sepX = 0, sepZ = 0;
          for (let j = 0; j < this.entities.length; j++) {
            if (j === i) continue;
            const o = this.entities[j];
            if (o.kind === 'bird' || o.kind === 'fish' || o.kind === 'vex') continue;
            const sdx = e.x - o.x;
            const sdz = e.z - o.z;
            const d2 = sdx * sdx + sdz * sdz;
            const minSep = (e.radius || 0.55) + (o.radius || 0.55);
            if (d2 > 0.001 && d2 < minSep * minSep) {
              const d = Math.sqrt(d2);
              const push = (minSep - d) * 1.6;
              sepX += (sdx / d) * push;
              sepZ += (sdz / d) * push;
            }
          }

          const angleErr = e.moveYaw != null ? 0 : Math.abs(wrapAngle(e.targetYaw - e.yaw));
          const turnSlow = Math.max(0.22, Math.cos(Math.min(angleErr, Math.PI * 0.5)));
          const targetVx = (e.moving ? fwdX * desiredSpeed * speedScale * turnSlow : 0) + sepX * (inCobweb ? 0.3 : 1.0);
          const targetVz = (e.moving ? fwdZ * desiredSpeed * speedScale * turnSlow : 0) + sepZ * (inCobweb ? 0.3 : 1.0);
          const accelAlpha = 1 - Math.exp(-(inCobweb ? 14.0 : (e.onGround ? 8.2 : 3.5)) * mdt);
          e.moveVx += (targetVx - e.moveVx) * accelAlpha;
          e.moveVz += (targetVz - e.moveVz) * accelAlpha;

          const totalVx = e.moveVx + e.vx * (inCobweb ? 0.35 : 1.0);
          const totalVz = e.moveVz + e.vz * (inCobweb ? 0.35 : 1.0);

          const nx = e.x + totalVx * mdt;
          if (!isBodyBlocked(nx, e.y, e.z, physR, e.height)) {
            e.x = nx;
          } else if (e.onGround && !isBodyBlocked(nx, Math.floor(e.y + 0.05) + 0.57, e.z, physR, e.height)) {
            const bStep = world.getBlock(Math.floor(nx + Math.sign(totalVx) * physR), Math.floor(e.y + 0.05), Math.floor(e.z));
            if (bStep === B.CAMPFIRE || isBedBlock(bStep)) {
              e.x = nx;
              e.y = Math.floor(e.y + 0.05) + (bStep === B.CAMPFIRE ? 0.445 : 0.568);
            }
          } else {
            if (e.onGround && e.jumpCooldown <= 0 && !isBodyBlocked(nx, e.y + 1.02, e.z, physR, e.height)) {
              e.vy = inCobweb ? 2.2 : 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            } else {
              e.moveVx *= 0.25;
              e.vx *= 0.25;
              if (e.steerCooldown <= 0 && e.moveYaw == null) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * 1.45;
                e.steerCooldown = 0.45;
              }
            }
          }

          const nz = e.z + totalVz * mdt;
          if (!isBodyBlocked(e.x, e.y, nz, physR, e.height)) {
            e.z = nz;
          } else if (e.onGround && !isBodyBlocked(e.x, Math.floor(e.y + 0.05) + 0.57, nz, physR, e.height)) {
            const bStep = world.getBlock(Math.floor(e.x), Math.floor(e.y + 0.05), Math.floor(nz + Math.sign(totalVz) * physR));
            if (bStep === B.CAMPFIRE || isBedBlock(bStep)) {
              e.z = nz;
              e.y = Math.floor(e.y + 0.05) + (bStep === B.CAMPFIRE ? 0.445 : 0.568);
            }
          } else {
            if (e.onGround && e.jumpCooldown <= 0 && !isBodyBlocked(e.x, e.y + 1.02, nz, physR, e.height)) {
              e.vy = inCobweb ? 2.2 : 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            } else {
              e.moveVz *= 0.25;
              e.vz *= 0.25;
              if (e.steerCooldown <= 0 && e.moveYaw == null) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * 1.45;
                e.steerCooldown = 0.45;
              }
            }
          }

          e.vx *= knockDamp;
          e.vz *= knockDamp;

          if (inCobweb) {
            e.vy = Math.max(-1.05, e.vy - 5.5 * mdt);
          } else if (mobInWater) {
            if (e.kind === 'drowned') {
              // Drowned swim smoothly toward target depth!
              const wantDy = !playerHidden && distPlayer < 18 ? (playerFeetY - e.y) : 0;
              e.vy = Math.max(-2.2, Math.min(2.4, wantDy * 1.4));
            } else {
              e.vy = Math.min(2.6, e.vy + 14.5 * mdt);
              e.moveVx *= 0.92;
              e.moveVz *= 0.92;
            }
          } else {
            e.vy = Math.max(-24.0, e.vy - 19.5 * mdt);
          }

          const wasMobGround = e.onGround;
          const prevMobVy = e.vy;
          const ny = e.y + e.vy * mdt;
          const xs = [Math.floor(e.x - physR), Math.floor(e.x + physR)];
          const zs = [Math.floor(e.z - physR), Math.floor(e.z + physR)];
          if (e.vy <= 0) {
            const fy = Math.floor(ny);
            let bestTop = -1;
            let hitFarmlandPos = null;
            for (let ix = 0; ix < 2; ix++) {
              for (let iz = 0; iz < 2; iz++) {
                const bx = xs[ix], bz = zs[iz];
                const bid = world.getBlock(bx, fy, bz);
                if (!BLOCKS[bid]?.solid) continue;
                if (bid === B.BAMBOO && !(e.x + physR > bx + 0.35 && e.x - physR < bx + 0.65 && e.z + physR > bz + 0.35 && e.z - physR < bz + 0.65)) continue;
                const surfTop = bid === B.CAMPFIRE ? (fy + 0.4385) : (isBedBlock(bid) ? (fy + 0.563) : (fy + 1.0));
                if (ny <= surfTop && surfTop > bestTop) {
                  bestTop = surfTop;
                  if (bid === B.FARMLAND) hitFarmlandPos = [bx, fy, bz];
                }
              }
            }
            if (bestTop > -1) {
              e.y = bestTop;
              e.vy = 0;
              e.onGround = true;
              if (!wasMobGround && hitFarmlandPos && prevMobVy < -4.2 && world.recordFarmlandTrample) {
                world.recordFarmlandTrample(hitFarmlandPos[0], hitFarmlandPos[1], hitFarmlandPos[2], Math.abs(prevMobVy) > 7.5 ? 2 : 1, this);
              }
            } else {
              e.y = Math.max(2, ny);
              e.onGround = false;
            }
          } else {
            const cy = Math.floor(ny + e.height);
            let hitCeil = false;
            for (let ix = 0; ix < 2 && !hitCeil; ix++) {
              for (let iz = 0; iz < 2 && !hitCeil; iz++) {
                if (isSolid(xs[ix], cy, zs[iz])) hitCeil = true;
              }
            }
            if (hitCeil) e.vy = 0;
            else e.y = Math.max(2, ny);
            e.onGround = false;
          }

          if (isBodyBlocked(e.x, e.y, e.z, physR * 0.7, 0.45) && !isBodyBlocked(e.x, e.y + 1.0, e.z, physR * 0.7, 0.45)) {
            e.y += mdt * 8.0;
          }

          // Lit Campfire, Fire & Lava Burn Damage for Mobs (ignites burnTimer & routes through _damageMob for cooked drops!)
          if (e.campfireCooldown <= 0) {
            const cfMinX = Math.floor(e.x - physR), cfMaxX = Math.floor(e.x + physR);
            const cfMinZ = Math.floor(e.z - physR), cfMaxZ = Math.floor(e.z + physR);
            const cfY0 = Math.floor(e.y - 0.12), cfY1 = Math.floor(e.y + 0.35);
            let onLitCampfire = false;
            let inFire = false;
            let inLava = false;
            for (let cy = cfY0; cy <= cfY1 && !inLava; cy++) {
              for (let cz = cfMinZ; cz <= cfMaxZ && !inLava; cz++) {
                for (let cx = cfMinX; cx <= cfMaxX && !inLava; cx++) {
                  const bid = world.getBlock(cx, cy, cz);
                  if (bid === B.LAVA) {
                    inLava = true;
                  } else if (bid === B.FIRE) {
                    inFire = true;
                  } else if (bid === B.CAMPFIRE && world.getMeta(cx, cy, cz) === 0 && e.y <= cy + 0.58) {
                    onLitCampfire = true;
                  }
                }
              }
            }
            if (inLava || inFire || onLitCampfire) {
              const baseBurnDmg = inLava ? 4.0 : (inFire ? 1.5 : 1.0);
              const fDmg = Math.max(0.5, baseBurnDmg * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0));
              const fireSec = inLava ? 4.0 : (inFire ? 3.0 : 2.0);
              e.burnTimer = Math.max(e.burnTimer || 0, fireSec);
              e.campfireCooldown = inLava ? 0.55 : 0.5;
              if (!e.hostile) e.fleeTimer = 2.0;
              this.spawnHitParticles(e.x, e.y + 0.45, e.z, [1.0, 0.52, 0.14], 6);
              if (player?._damageMob) {
                player._damageMob(e, fDmg, false, 0, 0, 0, { fireSeconds: fireSec, environmental: true });
                if (e.hp <= 0) continue;
              } else {
                e.hp = Math.max(0, e.hp - fDmg);
                e.hurtTimer = 0.34;
                if (e.hp <= 0) {
                  this.entities.splice(i, 1);
                  continue;
                }
              }
            }
          }

          // Cactus Contact Damage for Mobs
          if (e.cactusCooldown <= 0) {
            const cRad = physR + 0.14;
            const cMinX = Math.floor(e.x - cRad), cMaxX = Math.floor(e.x + cRad);
            const cMinY = Math.floor(e.y - 0.08), cMaxY = Math.floor(e.y + e.height);
            const cMinZ = Math.floor(e.z - cRad), cMaxZ = Math.floor(e.z + cRad);
            let hitCactus = null;
            for (let cy = cMinY; cy <= cMaxY && !hitCactus; cy++) {
              for (let cz = cMinZ; cz <= cMaxZ && !hitCactus; cz++) {
                for (let cx = cMinX; cx <= cMaxX && !hitCactus; cx++) {
                  if (world.getBlock(cx, cy, cz) === B.CACTUS) {
                    hitCactus = { x: cx + 0.5, y: cy + 0.5, z: cz + 0.5 };
                  }
                }
              }
            }
            if (hitCactus) {
              const cDmg = Math.max(0.5, (BALANCE_CONFIG.cactusDamage || 2.0) * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0));
              e.hp = Math.max(0, e.hp - cDmg);
              e.cactusCooldown = BALANCE_CONFIG.cactusCooldown || 0.6;
              e.hurtTimer = 0.34;
              const kdx = e.x - hitCactus.x;
              const kdz = e.z - hitCactus.z;
              const klen = Math.hypot(kdx, kdz) || 1;
              e.vx = (kdx / klen) * 5.2;
              e.vz = (kdz / klen) * 5.2;
              e.vy = Math.max(e.vy, 3.2);
              if (!e.hostile) e.fleeTimer = 2.5;
              this.spawnHitParticles(e.x, e.y + (e.height || 1.0) * 0.5, e.z, [0.96, 0.24, 0.20], 8);
              if (e.hp <= 0) {
                this.entities.splice(i, 1);
                continue;
              }
            }
          }

          if (Math.abs(e.y - e.visualY) > 2.5) e.visualY = e.y;
          else e.visualY += (e.y - e.visualY) * (1 - Math.exp(-15.0 * mdt));

          const actualSp = Math.hypot(e.moveVx, e.moveVz);
          e.speedSmooth += (actualSp - e.speedSmooth) * (1 - Math.exp(-9.0 * mdt));
          e.phase += mdt * (0.85 + e.speedSmooth * (e.kind === 'baby_zombie' ? 5.2 : 3.6));
        }

        // Critically-damped render interpolation eliminates ANY micro-stutter or snap!
        const smoothXZ = 1 - Math.exp(-16.0 * mdt);
        const smoothY = 1 - Math.exp(-14.0 * mdt);
        if (Math.hypot(e.x - e.renderX, e.z - e.renderZ) > 3.5) {
          e.renderX = e.x; e.renderY = e.visualY; e.renderZ = e.z; e.renderYaw = e.yaw;
        } else {
          e.renderX += (e.x - e.renderX) * smoothXZ;
          e.renderZ += (e.z - e.renderZ) * smoothXZ;
          e.renderY += (e.visualY - e.renderY) * smoothY;
          e.renderYaw = lerpAngle(e.renderYaw, e.yaw, smoothXZ);
        }
      }
    }
  }

  // Update dynamic sky colors & sun/moon lighting from normalized timeOfDay [0..1] (0.25 = sunrise, 0.5 = noon, 0.75 = sunset)
  updateAtmosphere(timeOfDay, biomeFogTint, weather = null) {
    const angle = (timeOfDay - 0.25) * Math.PI * 2; // 0 = sunrise east, PI/2 = noon zenith, PI = sunset west
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunZ = 0.34;
    const len = Math.hypot(sunX, sunY, sunZ);
    const sDir = [sunX / len, sunY / len, sunZ / len];

    // Smooth day/night blend
    const dayFactor = Math.max(0, Math.min(1, (sunY + 0.16) / 0.42));
    const sunset = Math.max(0, 1.0 - Math.abs(sunY - 0.06) / 0.24);
    const stormAmt = Math.max(0, Math.min(1, weather?.intensity || 0));
    const isThunder = weather?.state === 'thunder';

    // Use moon as active directional caster at night!
    const isNight = sunY < -0.05;
    const activeDir = isNight ? [-sDir[0], -sDir[1], -sDir[2]] : sDir;

    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

    const nightZenith = [0.022, 0.040, 0.095];
    const dayZenith = [0.22, 0.52, 0.96];
    const nightHoriz = [0.055, 0.085, 0.16];
    const dayHoriz = [0.68, 0.85, 1.00];
    const sunsetHoriz = [1.05, 0.54, 0.28];

    let zenith = lerp3(nightZenith, dayZenith, dayFactor);
    let horiz = lerp3(nightHoriz, dayHoriz, dayFactor);
    horiz = lerp3(horiz, sunsetHoriz, sunset * 0.68 * (1 - stormAmt * 0.7));
    if (biomeFogTint) {
      horiz = [horiz[0] * biomeFogTint[0], horiz[1] * biomeFogTint[1], horiz[2] * biomeFogTint[2]];
    }
    if (stormAmt > 0.01) {
      const stormDark = isThunder ? 0.62 : 0.42;
      zenith = lerp3(zenith, [0.14, 0.18, 0.25], stormAmt * stormDark);
      horiz = lerp3(horiz, [0.28, 0.34, 0.42], stormAmt * stormDark);
    }

    let sunColor = isNight ? [0.42, 0.56, 0.82] : lerp3([1.28, 0.62, 0.28], [1.06, 1.00, 0.92], Math.min(1, Math.max(0, sunY * 2.2)));
    const baseSunIntensity = isNight ? 0.32 * Math.min(1, -sunY * 3.0) : (0.58 + 0.92 * Math.min(1, Math.max(0, sunY * 2.0)));
    const sunIntensity = baseSunIntensity * (1.0 - stormAmt * (isThunder ? 0.55 : 0.35));
    const groundColor = lerp3([0.04, 0.05, 0.08], [0.30, 0.32, 0.26], dayFactor);

    this.skyState = {
      sunDir: sDir,
      lightDir: activeDir,
      sunColor,
      skyZenith: zenith,
      skyHorizon: horiz,
      groundColor,
      sunIntensity,
      dayFactor,
    };
  }

  // Unproject a screen click/tap point (clientX, clientY) into a world-space 3D ray
  screenPointToRay(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0 || !this.lastInvViewProj) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    const m = this.lastInvViewProj;
    const wx = m[0] * nx + m[4] * ny + m[8] + m[12];
    const wy = m[1] * nx + m[5] * ny + m[9] + m[13];
    const wz = m[2] * nx + m[6] * ny + m[10] + m[14];
    const ww = m[3] * nx + m[7] * ny + m[11] + m[15];
    if (Math.abs(ww) < 1e-6) return null;
    const dx = wx / ww - this.lastCamPos[0];
    const dy = wy / ww - this.lastCamPos[1];
    const dz = wz / ww - this.lastCamPos[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    return { origin: this.lastCamPos, dir: [dx / len, dy / len, dz / len] };
  }

  // ---- Main Frame Render Pipeline ----
  render(world, camera, state) {
    const gl = this.gl;
    this.resize();

    const {
      pos, yaw, pitch, fov, time, timeOfDay, underwater, respirationLvl = 0, heldItem,
      offhandItem = null, shieldBlocking = false,
      crossbowLoaded = false, crossbowDrawing = false, crossbowCharge = 0, crossbowHand = null,
      bowDrawing = false, bowCharge = 0, bowHand = null,
      tridentDrawing = false, tridentCharge = 0, tridentHand = null, riptideTimer = 0,
      eating = null, shearsSnipTimer = 0, fishingBobber = null, primedTnt = null,
      weather = null, lightningBolts = null,
      swingProg, walkBob, targetHit, breakProgress, thirdPerson, cameraMode, hideHand,
      armor = null, nightVision = 0, isInvisible = false, moveSpeed = 0,
      crouchOffset = 0, crouching = false, ridingHorse = null, cameraRoll = 0,
    } = state;
    const camMode = cameraMode != null ? cameraMode : (thirdPerson ? 1 : 0);
    const isThirdPerson = camMode !== 0;
    const biomeInfo = world.getBiomeAt(Math.floor(pos[0]), Math.floor(pos[2]));
    const activeWeather = weather || world?.weather || null;
    this.updateAtmosphere(timeOfDay, biomeInfo.fogTint, activeWeather);
    const sky = this.skyState;

    const forward = [
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw),
    ];
    let camPos = [pos[0], pos[1], pos[2]];
    let lookTarget = [pos[0] + forward[0], pos[1] + forward[1], pos[2] + forward[2]];

    if (isThirdPerson) {
      // Authentic Minecraft 3rd-person camera: Mode 1 = Back over-shoulder, Mode 2 = Front facing character!
      const anchor = [pos[0], pos[1] + 0.14, pos[2]];
      const desiredDist = camMode === 2 ? 3.85 : 4.35;
      const dirSign = camMode === 2 ? 1.0 : -1.0;
      const bdx = forward[0] * dirSign;
      const bdy = (camMode === 2 ? -forward[1] * 0.45 : -forward[1] * 0.85) + 0.18;
      const bdz = forward[2] * dirSign;
      const blen = Math.hypot(bdx, bdy, bdz) || 1;
      const ux = bdx / blen, uy = bdy / blen, uz = bdz / blen;
      let safeDist = desiredDist;
      for (let d = 0.45; d <= desiredDist; d += 0.22) {
        const sx = Math.floor(anchor[0] + ux * d);
        const sy = Math.floor(anchor[1] + uy * d);
        const sz = Math.floor(anchor[2] + uz * d);
        if (BLOCKS[world.getBlock(sx, sy, sz)]?.solid) {
          safeDist = Math.max(1.1, d - 0.35);
          break;
        }
      }
      camPos = [anchor[0] + ux * safeDist, anchor[1] + uy * safeDist, anchor[2] + uz * safeDist];
      lookTarget = camMode === 2
        ? [pos[0], pos[1] - 0.32, pos[2]]
        : [pos[0] + forward[0] * 14, pos[1] + forward[1] * 14, pos[2] + forward[2] * 14];
    }

    const aspect = this.width / this.height;
    const proj = M4.perspective(this._mProj, (fov * Math.PI) / 180, aspect, 0.1, 360.0);
    let camUp = [0, 1, 0];
    if (Math.abs(cameraRoll) > 0.001) {
      const rx = -forward[2], rz = forward[0];
      const rlen = Math.hypot(rx, rz) || 1;
      const cr = Math.cos(cameraRoll), sr = Math.sin(cameraRoll);
      camUp = [(rx / rlen) * sr, cr, (rz / rlen) * sr];
    }
    const view = M4.lookAt(this._mView, camPos, lookTarget, camUp);
    const viewProj = M4.multiply(this._mViewProj, proj, view);
    const invViewProj = M4.invert(this._mInvVP, viewProj);
    this.lastInvViewProj = invViewProj;
    this.lastCamPos = camPos;
    const frustum = extractFrustum(viewProj);

    const visibleChunks = [];
    const shadowChunks = [];
    const maxDist = (this.settings.renderDistance + 1.2) * CHUNK_SIZE;
    const shadowDist = this.isSoftwareGPU ? 42 : 64;
    for (const ch of world.chunks.values()) {
      if (!ch.generated) continue;
      const cx0 = ch.cx * CHUNK_SIZE;
      const cz0 = ch.cz * CHUNK_SIZE;
      const dx = (cx0 + 8) - camPos[0];
      const dz = (cz0 + 8) - camPos[2];
      const d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      if (d < shadowDist && (ch.opaqueCount > 0 || ch.cutoutCount > 0)) shadowChunks.push(ch);
      if (boxInFrustum(frustum, cx0, 0, cz0, cx0 + CHUNK_SIZE, CHUNK_HEIGHT, cz0 + CHUNK_SIZE)) {
        ch._sortDist = d;
        visibleChunks.push(ch);
      }
    }
    visibleChunks.sort((a, b) => a._sortDist - b._sortDist);

    this._frameCounter++;
    const shadowRange = this.isSoftwareGPU ? 40 : 54;
    const lightDir = sky.lightDir;
    const movedShadow = Math.hypot(pos[0] - this._lastShadowPos[0], pos[1] - this._lastShadowPos[1], pos[2] - this._lastShadowPos[2]) > (this.isSoftwareGPU ? 0.75 : 0.55);
    const sunChanged = Math.abs(lightDir[1] - this._lastShadowSunY) > 0.008;
    const needShadowRedraw = this.settings.shadows && (this._shadowDirty || movedShadow || sunChanged);

    if (needShadowRedraw) {
      const snap = (shadowRange * 2) / this.shadowSize;
      const scx = Math.floor(pos[0] / snap) * snap;
      const scy = Math.floor(pos[1] / snap) * snap;
      const scz = Math.floor(pos[2] / snap) * snap;
      const lightEye = [scx + lightDir[0] * 75, scy + lightDir[1] * 75, scz + lightDir[2] * 75];
      const lightView = M4.lookAt(this._mLightView, lightEye, [scx, scy, scz], [0, 1, 0]);
      const lightProj = M4.ortho(this._mLightProj, -shadowRange, shadowRange, -shadowRange, shadowRange, 5.0, 190.0);
      M4.multiply(this._cachedLightVP, lightProj, lightView);
      this._lastShadowPos[0] = pos[0];
      this._lastShadowPos[1] = pos[1];
      this._lastShadowPos[2] = pos[2];
      this._lastShadowSunY = lightDir[1];
      this._shadowDirty = false;
    }
    const lightVP = this._cachedLightVP;

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.normalTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pbrTex);

    // ==================== PASS 1: SHADOW MAP ====================
    if (needShadowRedraw) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      gl.useProgram(this.progShadow.program);
      gl.uniformMatrix4fv(this.progShadow.u.uLightVP, false, lightVP);
      gl.uniform1f(this.progShadow.u.uTime, time);
      gl.uniform1i(this.progShadow.u.uAlbedoTex, 0);

      for (const ch of shadowChunks) {
        if (ch.opaqueCount === 0) continue;
        gl.bindVertexArray(ch.opaqueVao);
        gl.drawArrays(gl.TRIANGLES, 0, ch.opaqueCount);
      }
      // Double-sided alpha-tested foliage shadows (leaves, trees, grass)
      gl.disable(gl.CULL_FACE);
      for (const ch of shadowChunks) {
        if (ch.cutoutCount === 0) continue;
        gl.bindVertexArray(ch.cutoutVao);
        gl.drawArrays(gl.TRIANGLES, 0, ch.cutoutCount);
      }
      gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(null);
    }

    // ==================== PASS 2: HDR SCENE RENDER ====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clearColor(sky.skyHorizon[0], sky.skyHorizon[1], sky.skyHorizon[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 2A. Atmospheric Sky Dome
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.progSky.program);
    gl.uniformMatrix4fv(this.progSky.u.uInvViewProj, false, invViewProj);
    gl.uniform3fv(this.progSky.u.uSunDir, sky.sunDir);
    gl.uniform3fv(this.progSky.u.uSunColor, sky.sunColor);
    gl.uniform3fv(this.progSky.u.uSkyZenith, sky.skyZenith);
    gl.uniform3fv(this.progSky.u.uSkyHorizon, sky.skyHorizon);
    gl.uniform1f(this.progSky.u.uDayFactor, sky.dayFactor);
    gl.uniform1f(this.progSky.u.uTime, time);
    gl.uniform1f(this.progSky.u.uUnderwater, underwater ? 1.0 : 0.0);
    if (this.progSky.u.uStorm) gl.uniform1f(this.progSky.u.uStorm, activeWeather?.intensity || 0.0);
    if (this.progSky.u.uLightningFlash) gl.uniform1f(this.progSky.u.uLightningFlash, Math.min(1.0, (activeWeather?.flashTimer || 0) * 2.6));
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 2B. Opaque PBR Voxel Chunks (depthWrite=true, no blending)
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const fogEnd = Math.max(52, (this.settings.renderDistance - 0.25) * CHUNK_SIZE);
    const fogStart = fogEnd * 0.62;

    const rLightDef = heldItem ? BLOCKS[heldItem.id] : null;
    const lLightDef = offhandItem ? BLOCKS[offhandItem.id] : null;
    const rLight = (rLightDef && rLightDef.light >= 8) ? rLightDef.light : 0;
    const lLight = (lLightDef && lLightDef.light >= 8) ? lLightDef.light : 0;
    const bestLight = Math.max(rLight, lLight);
    const dualLightBoost = (rLight >= 8 && lLight >= 8) ? 1.12 : 1.0;
    const handLightPower = bestLight >= 8 ? (bestLight / 15) * 1.35 * dualLightBoost : 0.0;
    const rightX = -forward[2];
    const rightZ = forward[0];
    const rLen = Math.hypot(rightX, rightZ) || 1;
    const handSideBias = (rLight >= 8 && lLight < 8) ? 0.22 : (lLight >= 8 && rLight < 8) ? -0.22 : 0.0;
    const handLightPos = [
      pos[0] + forward[0] * 0.65 + (rightX / rLen) * handSideBias,
      pos[1] - 0.12,
      pos[2] + forward[2] * 0.65 + (rightZ / rLen) * handSideBias,
    ];
    this._lastHandLight = { power: handLightPower, rLight, lLight, pos: handLightPos };

    gl.useProgram(this.progWorld.program);
    const wu = this.progWorld.u;
    gl.uniformMatrix4fv(wu.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(wu.uLightVP, false, lightVP);
    gl.uniform1i(wu.uAlbedoTex, 0);
    gl.uniform1i(wu.uNormalTex, 1);
    gl.uniform1i(wu.uPbrTex, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(wu.uShadowMap, 3);
    gl.uniform3fv(wu.uCamPos, camPos);
    gl.uniform3fv(wu.uSunDir, lightDir);
    gl.uniform3fv(wu.uSunColor, sky.sunColor);
    gl.uniform3fv(wu.uSkyZenith, sky.skyZenith);
    gl.uniform3fv(wu.uSkyHorizon, sky.skyHorizon);
    gl.uniform3fv(wu.uGroundColor, sky.groundColor);
    gl.uniform1f(wu.uSunIntensity, sky.sunIntensity);
    gl.uniform1f(wu.uDayFactor, sky.dayFactor);
    gl.uniform1f(wu.uFogStart, fogStart);
    gl.uniform1f(wu.uFogEnd, fogEnd);
    gl.uniform1f(wu.uTime, time);
    gl.uniform1f(wu.uShadowsEnabled, this.settings.shadows ? 1.0 : 0.0);
    gl.uniform1f(wu.uShadowTexelSize, 1.0 / this.shadowSize);
    gl.uniform1f(wu.uShadowHigh, (!this.isSoftwareGPU && this.settings.quality !== 'performance') ? 1.0 : 0.0);
    gl.uniform3fv(wu.uHandLightPos, handLightPos);
    gl.uniform1f(wu.uHandLightPower, handLightPower);
    gl.uniform1i(wu.uIsWaterPass, 0);
    gl.uniform1f(wu.uUnderwater, underwater ? 1.0 : 0.0);
    if (wu.uRespiration) gl.uniform1f(wu.uRespiration, respirationLvl || 0.0);
    if (wu.uNightVision) gl.uniform1f(wu.uNightVision, nightVision);

    for (const ch of visibleChunks) {
      if (ch.opaqueCount === 0) continue;
      gl.bindVertexArray(ch.opaqueVao);
      gl.drawArrays(gl.TRIANGLES, 0, ch.opaqueCount);
    }

    // 2B-Cutout. Alpha-Tested Trees & Foliage (alphaTest=0.5 discard, depthWrite=true, double-sided -> zero sorting cutouts!)
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    for (const ch of visibleChunks) {
      if (ch.cutoutCount === 0) continue;
      gl.bindVertexArray(ch.cutoutVao);
      gl.drawArrays(gl.TRIANGLES, 0, ch.cutoutCount);
    }
    gl.enable(gl.CULL_FACE);

    const extraFx = {
      primedTnt,
      fishingBobber,
      lightningBolts: lightningBolts || world?.lightningBolts || null,
      crossbowDrawing,
      crossbowHand,
      tridentDrawing,
      tridentCharge,
      tridentHand,
      riptideTimer,
      eating,
      shearsSnipTimer,
    };

    // 2C. Living Wildlife, Villagers, Illagers, Guardians, Drowned, Boats, Projectiles, Bobber, TNT, Lightning, XP Orbs, 3D Avatar & Particles
    this._renderDynamicObjects(
      viewProj, sky, pos, yaw, pitch, isThirdPerson, time, camPos, fogStart, fogEnd,
      world, heldItem, armor, walkBob, swingProg, moveSpeed, nightVision, isInvisible,
      offhandItem, shieldBlocking, crossbowLoaded, crouchOffset, crouching, ridingHorse,
      bowDrawing, bowCharge, bowHand, extraFx
    );

    // 2C-2. Real Textured 3D Dropped Blocks & Sculpted 3D Dropped Items (ZERO blank white cubes!)
    if (world?.droppedItems?.length) {
      this._renderDroppedItems(world, this._mProj, this._mView, viewProj, sky, time, camPos, fogStart, fogEnd);
    }

    // 2D. 3D Volumetric-Look Drifting Clouds
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);
    gl.useProgram(this.progCloud.program);
    const cu = this.progCloud.u;
    gl.uniformMatrix4fv(cu.uViewProj, false, viewProj);
    const driftX = (time * 1.4) % 440;
    const cloudSnapX = Math.floor((camPos[0] - driftX) / 440) * 440 + driftX;
    const cloudSnapZ = Math.floor(camPos[2] / 440) * 440;
    gl.uniform3fv(cu.uOffset, [cloudSnapX, 0, cloudSnapZ]);
    gl.uniform3fv(cu.uCamPos, camPos);
    gl.uniform3fv(cu.uSunDir, sky.sunDir);
    gl.uniform3fv(cu.uSunColor, sky.sunColor);
    gl.uniform3fv(cu.uSkyZenith, sky.skyZenith);
    gl.uniform3fv(cu.uSkyHorizon, sky.skyHorizon);
    gl.uniform1f(cu.uDayFactor, sky.dayFactor);
    gl.bindVertexArray(this.cloudVao);
    gl.drawArrays(gl.TRIANGLES, 0, this.cloudCount);

    // 2E. Animated Reflective Water & Crystal Glass Transparent Pass (back-to-front, depthWrite=false)
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.useProgram(this.progWorld.program);
    gl.uniform1i(wu.uIsWaterPass, 1);
    for (let i = visibleChunks.length - 1; i >= 0; i--) {
      const ch = visibleChunks[i];
      if (ch.waterCount === 0) continue;
      gl.bindVertexArray(ch.waterVao);
      gl.drawArrays(gl.TRIANGLES, 0, ch.waterCount);
    }
    gl.depthMask(true);

    // 2F. Targeted Block Selection Outline + Progressive 10-Stage Mining Crack Overlay
    if (targetHit && !hideHand) {
      this._renderTargetOutline(viewProj, targetHit, breakProgress);
    }

    // 2G. First-Person 3D Held Block / Sculpted Tool Viewmodel + Off-Hand (100% L/R Parity!)
    if (!isThirdPerson && !hideHand) {
      this._renderViewmodel(
        aspect, heldItem, swingProg, walkBob, sky, time,
        offhandItem, shieldBlocking, crossbowLoaded, crossbowCharge, crouchOffset,
        bowDrawing, bowCharge, bowHand, extraFx
      );
    }

    gl.disable(gl.BLEND);

    // ==================== PASS 3: BLOOM & VOLUMETRIC GOD RAYS ====================
    const sunWorld = [camPos[0] + sky.sunDir[0] * 200, camPos[1] + sky.sunDir[1] * 200, camPos[2] + sky.sunDir[2] * 200];
    const sw = viewProj[3] * sunWorld[0] + viewProj[7] * sunWorld[1] + viewProj[11] * sunWorld[2] + viewProj[15];
    let sunScreenX = 0.5, sunScreenY = 0.5, sunOnScreen = 0.0;
    if (sw > 0.1 && sky.sunDir[1] > -0.04) {
      const sx = (viewProj[0] * sunWorld[0] + viewProj[4] * sunWorld[1] + viewProj[8] * sunWorld[2] + viewProj[12]) / sw;
      const sy = (viewProj[1] * sunWorld[0] + viewProj[5] * sunWorld[1] + viewProj[9] * sunWorld[2] + viewProj[13]) / sw;
      sunScreenX = sx * 0.5 + 0.5;
      sunScreenY = sy * 0.5 + 0.5;
      const dotFwd = forward[0] * sky.sunDir[0] + forward[1] * sky.sunDir[1] + forward[2] * sky.sunDir[2];
      sunOnScreen = Math.max(0, Math.min(1, (dotFwd - 0.15) * 1.6)) * Math.min(1, (sky.sunDir[1] + 0.04) * 5.0);
    }

    if (this.settings.bloom) {
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.quadVao);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.viewport(0, 0, this.bloomW, this.bloomH);
      gl.useProgram(this.progBright.program);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.uniform1i(this.progBright.u.uSceneTex, 0);
      gl.uniform2f(this.progBright.u.uSunScreenPos, sunScreenX, sunScreenY);
      gl.uniform1f(this.progBright.u.uSunOnScreen, sunOnScreen);
      gl.uniform3fv(this.progBright.u.uSunColor, sky.sunColor);
      gl.uniform1f(this.progBright.u.uGodRays, this.settings.godRays ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.useProgram(this.progBlur.program);
      const blurIters = this.isSoftwareGPU ? 1 : 2;
      for (let pass = 0; pass < blurIters; pass++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
        gl.uniform1i(this.progBlur.u.uTex, 0);
        gl.uniform2f(this.progBlur.u.uTexelStep, (1.0 + pass * 0.8) / this.bloomW, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);
        gl.uniform1i(this.progBlur.u.uTex, 0);
        gl.uniform2f(this.progBlur.u.uTexelStep, 0.0, (1.0 + pass * 0.8) / this.bloomH);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    }

    // ==================== PASS 4: CAS SHARPENING + ACES FILMIC COMPOSITE ====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.progComposite.program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.uniform1i(this.progComposite.u.uSceneTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
    gl.uniform1i(this.progComposite.u.uBloomTex, 1);
    gl.uniform1f(this.progComposite.u.uBloomStrength, this.settings.bloom ? 0.28 : 0.0);
    gl.uniform1f(this.progComposite.u.uExposure, 1.12);
    gl.uniform1f(this.progComposite.u.uUnderwater, underwater ? 1.0 : 0.0);
    gl.uniform1f(this.progComposite.u.uDamageFlash, this.damageFlash);
    gl.uniform1f(this.progComposite.u.uTime, time);
    gl.uniform2f(this.progComposite.u.uTexelSize, 1.0 / this.width, 1.0 / this.height);
    gl.uniform1f(this.progComposite.u.uSharpness, this.settings.sharpness ?? 0.58);

    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  _renderDynamicObjects(
    viewProj, sky, playerPos, playerYaw, playerPitch, thirdPerson, time, camPos, fogStart, fogEnd,
    world = null, heldItem = null, armor = null, walkBob = 0, swingProg = 0, moveSpeed = 0, nightVision = 0, isInvisible = false,
    offhandItem = null, shieldBlocking = false, crossbowLoaded = false, crouchOffset = 0, crouching = false, ridingHorse = null,
    bowDrawing = false, bowCharge = 0, bowHand = null, extraFx = {}
  ) {
    const gl = this.gl;
    const verts = { buf: this._dynBuf, len: 0 };
    const emVerts = { buf: this._emBuf, len: 0 };

    if (!Renderer._CUBE_FACES) {
      Renderer._CUBE_FACES = [
        [0, 1, 0,  -0.5, 0.5, -0.5,  -0.5, 0.5, 0.5,   0.5, 0.5, 0.5,   0.5, 0.5, -0.5],
        [0, -1, 0, -0.5, -0.5, 0.5,  -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5],
        [1, 0, 0,   0.5, 0.5, 0.5,    0.5, -0.5, 0.5,  0.5, -0.5, -0.5, 0.5, 0.5, -0.5],
        [-1, 0, 0, -0.5, 0.5, -0.5,  -0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5],
        [0, 0, 1,  -0.5, 0.5, 0.5,   -0.5, -0.5, 0.5,  0.5, -0.5, 0.5,  0.5, 0.5, 0.5],
        [0, 0, -1,  0.5, 0.5, -0.5,   0.5, -0.5, -0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5],
      ];
      Renderer._QUAD_IDX = [0, 1, 2, 0, 2, 3];
    }
    const FACES = Renderer._CUBE_FACES;
    const QIDX = Renderer._QUAD_IDX;

    const pushBox = (arr, cx, cy, cz, sx, sy, sz, yaw, col) => {
      const need = arr.len + 324;
      if (need > arr.buf.length) {
        const next = new Float32Array(Math.max(arr.buf.length * 2, need));
        next.set(arr.buf.subarray(0, arr.len));
        arr.buf = next;
      }
      const b = arr.buf;
      let o = arr.len;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const r = col[0], g = col[1], bl = col[2];
      for (let fi = 0; fi < 6; fi++) {
        const f = FACES[fi];
        const rnx = f[0] * c + f[2] * s;
        const rny = f[1];
        const rnz = -f[0] * s + f[2] * c;
        for (let qi = 0; qi < 6; qi++) {
          const base = 3 + QIDX[qi] * 3;
          const px = f[base] * sx;
          const py = f[base + 1] * sy;
          const pz = f[base + 2] * sz;
          b[o++] = cx + px * c + pz * s;
          b[o++] = cy + py;
          b[o++] = cz - px * s + pz * c;
          b[o++] = rnx;
          b[o++] = rny;
          b[o++] = rnz;
          b[o++] = r;
          b[o++] = g;
          b[o++] = bl;
        }
      }
      arr.len = o;
    };

    const hexToRgb = (hex) => {
      const n = parseInt((hex || '#d8dee9').slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };

    // Particles
    for (const p of this.particles) {
      const target = p.emissive > 0.4 ? emVerts : verts;
      const sc = p.size * Math.min(1, p.life / (p.maxLife * 0.35));
      pushBox(target, p.x, p.y, p.z, sc, sc, sc, p.life * 4, p.color);
    }

    // Glowing Bobbing 3D XP Orbs!
    if (world?.xpOrbs?.length) {
      for (let oi = 0; oi < world.xpOrbs.length; oi++) {
        const o = world.xpOrbs[oi];
        const pulse = 0.5 + 0.5 * Math.sin(time * 6.5 + oi * 1.7);
        const bob = Math.sin(time * 4.2 + oi) * 0.08;
        const sz = 0.11 + Math.min(0.08, (o.value || 1) * 0.015);
        pushBox(emVerts, o.x, o.y + bob, o.z, sz, sz, sz, time * 2.8 + oi, [0.45 + pulse * 0.48, 0.98, 0.18 + pulse * 0.22]);
      }
    }

    // Flying 3D Projectiles (Arrows, Tridents & Thrown Bottles o' Enchanting!)
    if (world?.projectiles?.length) {
      for (let pi = 0; pi < world.projectiles.length; pi++) {
        const pr = world.projectiles[pi];
        if (pr.kind === 'arrow') {
          const ayaw = Math.atan2(pr.vx || 0, pr.vz || 1);
          const afx = Math.sin(ayaw), afz = Math.cos(ayaw);
          pushBox(verts, pr.x, pr.y, pr.z, 0.045, 0.045, 0.62, ayaw, [0.56, 0.38, 0.20]);
          const tipCol = pr.flame ? [1.0, 0.56, 0.14] : (pr.piercingLeft > 0 ? [0.42, 0.96, 1.0] : (pr.isCrit ? [1.0, 0.92, 0.48] : [0.35, 0.38, 0.44]));
          pushBox((pr.flame || pr.piercingLeft > 0 || pr.isCrit) ? emVerts : verts, pr.x + afx * 0.34, pr.y, pr.z + afz * 0.34, 0.075, 0.075, 0.12, ayaw, tipCol);
          pushBox(verts, pr.x - afx * 0.30, pr.y, pr.z - afz * 0.30, 0.12, 0.12, 0.14, ayaw, (pr.owner === 'skeleton' || pr.owner === 'raider') ? [0.85, 0.24, 0.22] : [0.96, 0.96, 0.98]);
          if (pr.isCrit || pr.flame) {
            const trailCol = pr.flame ? [1.0, 0.48, 0.12] : [1.0, 0.94, 0.62];
            pushBox(emVerts, pr.x - afx * 0.46, pr.y, pr.z - afz * 0.46, 0.065, 0.065, 0.065, time * 14 + pi, trailCol);
            pushBox(emVerts, pr.x - afx * 0.72, pr.y, pr.z - afz * 0.72, 0.045, 0.045, 0.045, -time * 12 + pi, [1.0, 0.78, 0.25]);
          }
        } else if (pr.kind === 'trident') {
          const tyaw = Math.atan2(pr.vx || 0, pr.vz || 1);
          const tfx = Math.sin(tyaw), tfz = Math.cos(tyaw);
          const trx = Math.cos(tyaw), trz = -Math.sin(tyaw);
          const teal = [0.22, 0.76, 0.70];
          const prong = [0.58, 0.98, 0.94];
          const arrT = pr.returning ? emVerts : verts;
          pushBox(verts, pr.x, pr.y, pr.z, 0.065, 0.065, 1.18, tyaw, teal); // Main spear shaft
          pushBox(verts, pr.x + tfx * 0.46, pr.y, pr.z + tfz * 0.46, 0.34, 0.075, 0.085, tyaw, [0.16, 0.56, 0.52]); // Crossbar
          pushBox(arrT, pr.x + tfx * 0.68, pr.y, pr.z + tfz * 0.68, 0.055, 0.055, 0.38, tyaw, prong); // Center tine
          pushBox(arrT, pr.x + tfx * 0.62 + trx * 0.14, pr.y, pr.z + tfz * 0.62 + trz * 0.14, 0.048, 0.048, 0.28, tyaw, prong); // Right tine
          pushBox(arrT, pr.x + tfx * 0.62 - trx * 0.14, pr.y, pr.z + tfz * 0.62 - trz * 0.14, 0.048, 0.048, 0.28, tyaw, prong); // Left tine
          if (pr.returning) {
            pushBox(emVerts, pr.x - tfx * 0.52, pr.y, pr.z - tfz * 0.52, 0.09, 0.09, 0.09, time * 12, [0.52, 0.96, 1.0]);
          }
        } else if (pr.kind === 'xp_bottle') {
          pushBox(emVerts, pr.x, pr.y, pr.z, 0.17, 0.22, 0.17, time * 6.0 + pi, [0.68, 0.98, 0.34]);
          pushBox(verts, pr.x, pr.y + 0.12, pr.z, 0.09, 0.07, 0.09, time * 6.0 + pi, [0.76, 0.90, 0.98]);
        }
      }
    }

    // 3D Primed Hopping Flashing TNT!
    if (extraFx.primedTnt?.length) {
      for (const t of extraFx.primedTnt) {
        const flashWhite = Math.sin(t.fuse * 26.0) > 0;
        const swell = t.fuse < 0.35 ? (1.0 + (0.35 - t.fuse) * 0.75) : 1.0;
        const arr = flashWhite ? emVerts : verts;
        const mainC = flashWhite ? [1.0, 1.0, 1.0] : [0.86, 0.20, 0.16];
        const bandC = flashWhite ? [0.95, 0.95, 0.95] : [0.94, 0.92, 0.88];
        pushBox(arr, t.x + 0.5, t.y + 0.5 * swell, t.z + 0.5, 0.96 * swell, 0.96 * swell, 0.96 * swell, 0, mainC);
        pushBox(arr, t.x + 0.5, t.y + 0.5 * swell, t.z + 0.5, 0.98 * swell, 0.32 * swell, 0.98 * swell, 0, bandC);
      }
    }

    // 3D Fishing Bobber & Live Curved Fishing Line!
    if (extraFx.fishingBobber) {
      const fb = extraFx.fishingBobber;
      const dipY = fb.state === 'bite' ? -0.18 : (fb.state === 'floating' ? Math.sin(time * 4.5) * 0.045 : 0);
      const bx = fb.x, by = fb.y + dipY, bz = fb.z;
      pushBox(verts, bx, by + 0.05, bz, 0.14, 0.11, 0.14, 0, [0.92, 0.18, 0.16]); // Red top float
      pushBox(verts, bx, by - 0.05, bz, 0.14, 0.10, 0.14, 0, [0.96, 0.96, 0.98]); // White bottom float
      pushBox(verts, bx, by - 0.16, bz, 0.03, 0.12, 0.03, 0, [0.55, 0.60, 0.68]); // Hook shank
      // Live curved 3D fishing line from player's rod tip to bobber!
      const pfx = Math.sin(playerYaw), pfz = Math.cos(playerYaw);
      const prx = Math.cos(playerYaw), prz = -Math.sin(playerYaw);
      const sx = playerPos[0] + pfx * 0.62 + prx * 0.34;
      const sy = playerPos[1] - 0.12;
      const sz = playerPos[2] + pfz * 0.62 + prz * 0.34;
      const segs = 18;
      const sag = Math.min(1.4, Math.hypot(bx - sx, bz - sz) * 0.11);
      for (let si = 0; si < segs; si++) {
        const t0 = si / segs;
        const t1 = (si + 1) / segs;
        const tm = (t0 + t1) * 0.5;
        const mx = sx + (bx - sx) * tm;
        const my = sy + (by + 0.08 - sy) * tm - Math.sin(tm * Math.PI) * sag;
        const mz = sz + (bz - sz) * tm;
        const dx = (bx - sx) / segs;
        const dy = (by + 0.08 - sy) / segs - (Math.sin(t1 * Math.PI) - Math.sin(t0 * Math.PI)) * sag;
        const dz = (bz - sz) / segs;
        const segLen = Math.hypot(dx, dz) + 0.02;
        const lyaw = Math.atan2(dx, dz);
        pushBox(verts, mx, my, mz, 0.015, Math.min(0.032, Math.max(0.015, Math.abs(dy) * 0.45)), Math.max(0.016, segLen), lyaw, [0.80, 0.84, 0.90]);
      }
    }

    // 3D Evoker Fangs snapping jaws!
    if (this.evokerFangs?.length) {
      for (const fg of this.evokerFangs) {
        if (fg.delay > 0) {
          // Subtle purple ground warning glyph while charging
          pushBox(emVerts, fg.x, fg.y + 0.04, fg.z, 0.34, 0.03, 0.34, time * 5, [0.72, 0.38, 1.0]);
          continue;
        }
        const p = fg.age / 0.85;
        const rise = p < 0.35 ? (p / 0.35) : (p < 0.55 ? 1.0 : Math.max(0, 1.0 - (p - 0.55) / 0.45));
        const snap = p >= 0.25 && p <= 0.45 ? Math.sin(((p - 0.25) / 0.20) * Math.PI) : 0;
        const spread = 0.24 * (1.0 - snap * 0.85);
        const h = 0.72 * rise;
        if (h > 0.04) {
          pushBox(verts, fg.x, fg.y + h * 0.22, fg.z, 0.54, h * 0.44, 0.54, 0, [0.22, 0.20, 0.28]);
          pushBox(verts, fg.x - spread, fg.y + h * 0.65, fg.z, 0.14, h * 0.68, 0.48, 0, [0.34, 0.32, 0.42]);
          pushBox(verts, fg.x + spread, fg.y + h * 0.65, fg.z, 0.14, h * 0.68, 0.48, 0, [0.34, 0.32, 0.42]);
          pushBox(emVerts, fg.x - spread * 0.7, fg.y + h * 0.92, fg.z, 0.08, 0.16 * rise, 0.36, 0, [0.92, 0.92, 0.96]);
          pushBox(emVerts, fg.x + spread * 0.7, fg.y + h * 0.92, fg.z, 0.08, 0.16 * rise, 0.36, 0, [0.92, 0.92, 0.96]);
        }
      }
    }

    // 3D Channeling / Thunderstorm Lightning Bolts!
    if (extraFx.lightningBolts?.length) {
      for (const lb of extraFx.lightningBolts) {
        const segs = 12;
        let lx = lb.x, lz = lb.z;
        for (let si = 0; si < segs; si++) {
          const y0 = lb.y + si * 3.8;
          const jx = Math.sin(lb.seed + si * 7.3) * 0.85;
          const jz = Math.cos(lb.seed * 1.7 + si * 5.1) * 0.85;
          pushBox(emVerts, lx + jx * 0.5, y0 + 1.9, lz + jz * 0.5, 0.28, 3.9, 0.28, 0, [0.85, 0.95, 1.0]);
          pushBox(emVerts, lx + jx * 0.5, y0 + 1.9, lz + jz * 0.5, 0.52, 3.9, 0.52, 0.78, [0.46, 0.74, 1.0]);
          lx += jx * 0.45;
          lz += jz * 0.45;
        }
      }
    }

    // Floating Spinning Arcane Tome above nearby Enchanting Tables!
    if (world) {
      if (!this._enchantScanAt || time - this._enchantScanAt > 0.45) {
        this._enchantScanAt = time;
        this._nearbyEnchantTables = [];
        const px0 = Math.floor(playerPos[0]), py0 = Math.floor(playerPos[1]), pz0 = Math.floor(playerPos[2]);
        for (let dy = -4; dy <= 4; dy++) {
          for (let dz = -8; dz <= 8; dz++) {
            for (let dx = -8; dx <= 8; dx++) {
              if (world.getBlock(px0 + dx, py0 + dy, pz0 + dz) === B.ENCHANT_TABLE) {
                this._nearbyEnchantTables.push([px0 + dx + 0.5, py0 + dy, pz0 + dz + 0.5]);
              }
            }
          }
        }
      }
      if (this._nearbyEnchantTables?.length) {
        for (const [tx, ty, tz] of this._nearbyEnchantTables) {
          const by = ty + 1.18 + Math.sin(time * 2.6 + tx) * 0.09;
          const byaw = Math.atan2(playerPos[0] - tx, playerPos[2] - tz);
          pushBox(verts, tx, by, tz, 0.38, 0.06, 0.28, byaw, [0.56, 0.10, 0.16]);
          pushBox(verts, tx, by + 0.04, tz, 0.34, 0.05, 0.24, byaw, [0.96, 0.93, 0.84]);
          pushBox(emVerts, tx, by + 0.08, tz, 0.18, 0.025, 0.14, byaw, [0.76, 0.48, 1.0]);
        }
      }
    }

    // Soft Death Recovery Beacon (Real per-face textured 3D blocks & sculpted 3D items are drawn in _renderDroppedItems right after!)
    if (world?.droppedItems?.length && world.deathPoint) {
      const dp = world.deathPoint;
      const pulse = 0.07 + 0.03 * Math.sin(time * 4.0);
      pushBox(emVerts, dp.x + 0.5, dp.y + 8.0, dp.z + 0.5, pulse, 16.0, pulse, time * 0.8, [1.0, 0.36, 0.28]);
    }

    // Living Wildlife, 13-Profession Villagers, Illagers, Guardians, Drowned & Hostile Mobs!
    for (const e of this.entities) {
      const hurt = e.hurtTimer > 0;
      const tint = (c) => hurt ? [1.0, 0.24, 0.20] : c;
      const ex = e.renderX ?? e.x;
      const ey = e.renderY ?? e.visualY ?? e.y;
      const ez = e.renderZ ?? e.z;
      const eyaw = e.renderYaw ?? e.yaw;
      const fx = Math.sin(eyaw), fz = Math.cos(eyaw);
      const rx = Math.cos(eyaw), rz = -Math.sin(eyaw);
      const strideAmt = Math.min(1.0, (e.speedSmooth ?? 0) / 1.45);
      const breath = Math.sin(time * 2.5 + ex * 0.7 + ez * 0.5) * 0.012;
      const walkBob = Math.abs(Math.sin(e.phase)) * 0.042 * strideAmt + breath;
      const lunge = (e.attackAnim || 0) > 0 ? Math.sin((e.attackAnim / 0.28) * Math.PI) * 0.22 : 0;

      const part = (arr, right, up, fwd, sx, sy, sz, col, yawOff = 0) => {
        pushBox(arr, ex + rx * right + fx * fwd, ey + up, ez + rz * right + fz * fwd, sx, sy, sz, eyaw + yawOff, col);
      };
      const whiteEye = tint([0.97, 0.97, 0.98]);
      const darkPupil = tint([0.06, 0.06, 0.08]);

      // Burning flame visual around any ignited mob (Fire Aspect / Flame / Sunlight!)
      if ((e.burnTimer || 0) > 0) {
        const fl = 0.08 * Math.sin(time * 18 + ex);
        part(emVerts, 0.22, 0.75 + fl, 0.22, 0.14, 0.42, 0.14, [1.0, 0.52, 0.10], time * 3);
        part(emVerts, -0.22, 0.90 - fl, -0.20, 0.14, 0.36, 0.14, [1.0, 0.76, 0.18], -time * 3);
      }

      if (e.kind === 'villager') {
        // ALL 13 DISTINCT 3D VILLAGER PROFESSION OUTFITS (+ Unemployed + Nitwit w/ refusal head-shake!)
        const swing = Math.sin(e.phase) * 0.16 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.04 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.04 * strideAmt;
        const prof = e.profession || 'farmer';
        const profDef = VILLAGER_PROFESSIONS[prof] || VILLAGER_PROFESSIONS.farmer;
        const headShake = (e.refuseTimer || 0) > 0 ? Math.sin(e.refuseTimer * 26.0) * 0.48 : 0;
        const skin = tint([0.78, 0.56, 0.42]);
        const skinShade = tint([0.66, 0.44, 0.31]);
        const brow = tint([0.24, 0.16, 0.10]);
        const eyeGreen = tint([0.16, 0.72, 0.34]);
        const toRgb = (v, fb) => (Array.isArray(v) ? v : (typeof v === 'string' ? hexToRgb(v) : fb));
        const robeCol = tint(toRgb(profDef.coat || profDef.robe, [0.52, 0.36, 0.24]));
        const apronCol = tint(toRgb(profDef.apron || profDef.accent, [0.42, 0.32, 0.22]));
        const trimCol = tint(toRgb(profDef.trim, [0.90, 0.75, 0.25]));
        const boot = tint([0.22, 0.17, 0.14]);
        const hy = 1.62 + walkBob;

        const hPart = (arr, right, up, fwd, sx, sy, sz, col) => {
          const hyaw = eyaw + headShake;
          const hfx = Math.sin(hyaw), hfz = Math.cos(hyaw);
          const hrx = Math.cos(hyaw), hrz = -Math.sin(hyaw);
          pushBox(arr, ex + hrx * right + hfx * fwd, ey + up, ez + hrz * right + hfz * fwd, sx, sy, sz, hyaw, col);
        };

        // Tall Villager Head + Unibrow + Emerald Eyes + Iconic Long Nose!
        hPart(verts, 0, hy, 0, 0.44, 0.54, 0.44, skin);
        hPart(verts, 0, hy + 0.06, 0.225, 0.36, 0.055, 0.025, brow);
        hPart(verts, 0.105, hy - 0.005, 0.224, 0.10, 0.065, 0.024, whiteEye);
        hPart(verts, -0.105, hy - 0.005, 0.224, 0.10, 0.065, 0.024, whiteEye);
        hPart(verts, 0.095, hy - 0.005, 0.236, 0.052, 0.052, 0.020, eyeGreen);
        hPart(verts, -0.095, hy - 0.005, 0.236, 0.052, 0.052, 0.020, eyeGreen);
        hPart(verts, 0, hy - 0.12, 0.27, 0.115, 0.22, 0.13, skinShade);

        // Profession-Specific 3D Hats, Visors, Spectacles, Monocles, Headbands, Quivers & Satchels!
        if (prof === 'librarian') {
          // Flat crimson/gold book-shaped scholar hat + round gold spectacles!
          hPart(verts, 0, hy + 0.28, 0, 0.52, 0.09, 0.54, tint([0.74, 0.16, 0.20]));
          hPart(verts, 0, hy + 0.23, 0, 0.46, 0.05, 0.48, tint([0.96, 0.92, 0.80])); // Book pages
          hPart(verts, 0, hy + 0.33, 0, 0.54, 0.03, 0.56, trimCol); // Gold binding
          hPart(verts, 0.105, hy - 0.005, 0.245, 0.12, 0.09, 0.02, trimCol); // Gold spectacles
          hPart(verts, -0.105, hy - 0.005, 0.245, 0.12, 0.09, 0.02, trimCol);
          hPart(verts, 0, hy + 0.005, 0.245, 0.09, 0.022, 0.02, trimCol);
        } else if (prof === 'armorer') {
          // Forged-iron visor helmet + welding goggles pushed on brow!
          hPart(verts, 0, hy + 0.23, 0, 0.49, 0.15, 0.49, tint([0.36, 0.40, 0.46]));
          hPart(verts, 0, hy + 0.11, 0.235, 0.42, 0.08, 0.06, tint([0.22, 0.25, 0.30])); // Visor bar
          hPart(verts, 0.11, hy + 0.11, 0.265, 0.11, 0.08, 0.03, tint([0.52, 0.84, 0.92])); // Goggle lenses
          hPart(verts, -0.11, hy + 0.11, 0.265, 0.11, 0.08, 0.03, tint([0.52, 0.84, 0.92]));
        } else if (prof === 'weaponsmith') {
          // Black eyepatch + dark headband + leather tool belt!
          hPart(verts, 0, hy + 0.14, 0, 0.47, 0.07, 0.47, tint([0.16, 0.16, 0.20]));
          hPart(verts, -0.105, hy - 0.005, 0.248, 0.125, 0.095, 0.025, tint([0.10, 0.10, 0.13])); // Eyepatch
          part(verts, 0, 0.72 + walkBob, 0, 0.54, 0.09, 0.34, tint([0.36, 0.22, 0.12])); // Tool belt
          part(verts, 0.27, 0.68 + walkBob, 0.05, 0.07, 0.18, 0.10, tint([0.66, 0.70, 0.76])); // Belt hammer
        } else if (prof === 'toolsmith') {
          // Riveted heavy smith apron with prominent hip pockets!
          part(verts, 0.14, 0.74 + walkBob, 0.185, 0.12, 0.14, 0.05, tint([0.24, 0.20, 0.18]));
          part(verts, -0.14, 0.74 + walkBob, 0.185, 0.12, 0.14, 0.05, tint([0.24, 0.20, 0.18]));
          part(verts, 0, 0.88 + walkBob, 0.178, 0.38, 0.05, 0.04, trimCol);
        } else if (prof === 'cleric') {
          // Deep purple hood rim + ornate golden cross/band motif!
          hPart(verts, 0, hy + 0.24, 0, 0.49, 0.12, 0.49, robeCol);
          hPart(verts, 0, hy + 0.18, 0, 0.50, 0.045, 0.50, trimCol);
          part(verts, 0, 0.96 + walkBob, 0.168, 0.08, 0.38, 0.04, trimCol); // Vertical gold cross bar
          part(verts, 0, 1.04 + walkBob, 0.168, 0.28, 0.08, 0.04, trimCol); // Horizontal gold cross bar
        } else if (prof === 'farmer') {
          // Wide golden straw hat with red hatband!
          hPart(verts, 0, hy + 0.22, 0, 0.76, 0.06, 0.76, tint([0.88, 0.75, 0.38]));
          hPart(verts, 0, hy + 0.31, 0, 0.48, 0.14, 0.48, tint([0.84, 0.70, 0.32]));
          hPart(verts, 0, hy + 0.26, 0, 0.50, 0.05, 0.50, tint([0.76, 0.22, 0.18]));
        } else if (prof === 'fletcher') {
          // Forest-green hunter cap with bright feather + wooden quiver on back!
          hPart(verts, 0, hy + 0.25, 0, 0.50, 0.14, 0.50, tint([0.20, 0.46, 0.24]));
          hPart(verts, 0.26, hy + 0.35, -0.02, 0.05, 0.22, 0.08, tint([0.96, 0.94, 0.88])); // Cap feather
          part(verts, -0.06, 1.06 + walkBob, -0.20, 0.16, 0.42, 0.14, tint([0.48, 0.30, 0.15]), 0.24); // Back quiver
          part(verts, -0.06, 1.30 + walkBob, -0.20, 0.12, 0.10, 0.10, tint([0.94, 0.94, 0.96])); // Arrow fletchings
        } else if (prof === 'butcher') {
          // Bright crimson butcher headband + crisp white apron!
          hPart(verts, 0, hy + 0.15, 0, 0.47, 0.08, 0.47, tint([0.84, 0.16, 0.16]));
          part(verts, 0, 0.84 + walkBob, 0.162, 0.38, 0.66, 0.045, tint([0.96, 0.96, 0.96]));
        } else if (prof === 'fisherman') {
          // Wide rustic angler hat + woven side satchel!
          hPart(verts, 0, hy + 0.21, 0, 0.70, 0.055, 0.70, tint([0.62, 0.54, 0.38]));
          hPart(verts, 0, hy + 0.29, 0, 0.46, 0.13, 0.46, tint([0.52, 0.44, 0.30]));
          part(verts, 0.28, 0.78 + walkBob, 0.02, 0.12, 0.22, 0.22, tint([0.58, 0.42, 0.24])); // Satchel
        } else if (prof === 'cartographer') {
          // Golden brass monocle over right eye + diagonal explorer map sash!
          hPart(verts, 0.105, hy - 0.005, 0.248, 0.125, 0.115, 0.024, tint([0.94, 0.78, 0.24]));
          hPart(verts, 0.105, hy - 0.005, 0.260, 0.075, 0.075, 0.015, tint([0.62, 0.88, 0.98])); // Glass lens
          part(verts, 0, 0.96 + walkBob, 0.162, 0.44, 0.09, 0.045, tint([0.90, 0.84, 0.64]), 0.6); // Map sash
          part(verts, -0.26, 0.80 + walkBob, 0.04, 0.09, 0.26, 0.09, tint([0.94, 0.90, 0.76])); // Rolled scroll
        } else if (prof === 'leatherworker') {
          // Stained reddish-brown leather apron + rugged dark leather gloves!
          part(verts, 0, 0.86 + walkBob, 0.165, 0.38, 0.64, 0.05, tint([0.52, 0.22, 0.14]));
          part(verts, 0.28, 0.96 + walkBob, 0.25, 0.16, 0.20, 0.21, tint([0.28, 0.14, 0.09]));
          part(verts, -0.28, 0.96 + walkBob, 0.25, 0.16, 0.20, 0.21, tint([0.28, 0.14, 0.09]));
        } else if (prof === 'mason') {
          // Stone-dusted pale apron + hip chisel pouch!
          part(verts, 0, 0.86 + walkBob, 0.162, 0.36, 0.60, 0.045, tint([0.74, 0.76, 0.80]));
          part(verts, -0.27, 0.76 + walkBob, 0.06, 0.10, 0.18, 0.14, tint([0.40, 0.34, 0.28]));
        } else if (prof === 'shepherd') {
          // Colorful woven cap + fluffy cream wool-trimmed vest!
          hPart(verts, 0, hy + 0.24, 0, 0.49, 0.13, 0.49, tint([0.78, 0.32, 0.26]));
          hPart(verts, 0, hy + 0.20, 0, 0.51, 0.05, 0.51, tint([0.96, 0.94, 0.88]));
          part(verts, 0, 1.04 + walkBob, 0, 0.53, 0.44, 0.33, tint([0.94, 0.91, 0.84])); // Cream wool vest
        }

        // Long Villager Robe + Apron + Classic Crossed Sleeves
        part(verts, 0, 0.94 + walkBob, 0, 0.50, 0.80, 0.30, robeCol);
        if (prof !== 'unemployed' && prof !== 'nitwit' && prof !== 'butcher' && prof !== 'leatherworker' && prof !== 'mason' && prof !== 'shepherd') {
          part(verts, 0, 0.86 + walkBob, 0.155, 0.34, 0.62, 0.04, apronCol);
        }
        part(verts, 0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robeCol);
        part(verts, -0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robeCol);
        part(verts, 0, 0.96 + walkBob, 0.24, 0.62, 0.19, 0.19, robeCol);
        // Legs + boots
        part(verts, 0.13, 0.30 + liftA, swing, 0.19, 0.46, 0.20, tint([0.28, 0.22, 0.18]));
        part(verts, -0.13, 0.30 + liftB, -swing, 0.19, 0.46, 0.20, tint([0.28, 0.22, 0.18]));
        part(verts, 0.13, 0.06 + liftA, swing + 0.02, 0.20, 0.12, 0.23, boot);
        part(verts, -0.13, 0.06 + liftB, -swing + 0.02, 0.20, 0.12, 0.23, boot);
      } else if (e.kind === 'witch') {
        // Authentic Minecraft Swamp Witch (Tall crooked pointed black hat, pale face, warty nose, glowing purple eyes & potion flask!)
        const swing = Math.sin(e.phase) * 0.16 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.045 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.045 * strideAmt;
        const skin = tint([0.74, 0.66, 0.58]);
        const skinDark = tint([0.58, 0.50, 0.44]);
        const hatBlk = tint([0.11, 0.10, 0.14]);
        const cloak = tint([0.24, 0.14, 0.36]);
        const cloakTrim = tint([0.14, 0.46, 0.28]);
        const hy = 1.62 + walkBob;

        // Head + Glowing Violet Eyes + Protruding Nose with Wart!
        part(verts, 0, hy, 0, 0.44, 0.52, 0.44, skin);
        part(verts, 0, hy + 0.06, 0.225, 0.36, 0.05, 0.024, hatBlk);
        part(verts, 0.105, hy, 0.224, 0.10, 0.065, 0.024, whiteEye);
        part(verts, -0.105, hy, 0.224, 0.10, 0.065, 0.024, whiteEye);
        part(emVerts, 0.095, hy, 0.238, 0.05, 0.05, 0.02, hurt ? [1.0, 0.3, 0.2] : [0.76, 0.34, 1.0]);
        part(emVerts, -0.095, hy, 0.238, 0.05, 0.05, 0.02, hurt ? [1.0, 0.3, 0.2] : [0.76, 0.34, 1.0]);
        part(verts, 0, hy - 0.11, 0.27, 0.115, 0.22, 0.13, skinDark); // Nose
        part(verts, 0.04, hy - 0.14, 0.335, 0.045, 0.045, 0.04, tint([0.36, 0.52, 0.26])); // Witch wart!

        // Iconic 3-Tier Pointed Witch Hat with Emerald Band & Gold Buckle!
        part(verts, 0, hy + 0.25, 0, 0.74, 0.06, 0.74, hatBlk); // Wide brim
        part(verts, 0, hy + 0.34, -0.02, 0.46, 0.16, 0.46, hatBlk);
        part(verts, 0, hy + 0.32, -0.01, 0.48, 0.06, 0.48, cloakTrim); // Emerald band
        part(verts, 0, hy + 0.32, 0.235, 0.10, 0.08, 0.03, tint([0.96, 0.78, 0.22])); // Gold buckle
        part(verts, 0, hy + 0.52, -0.06, 0.30, 0.22, 0.30, hatBlk); // Mid spire
        part(verts, 0, hy + 0.70, -0.12, 0.14, 0.18, 0.14, hatBlk); // Crooked tip!

        // Dark Arcane Cloak + Potion Belt + Casting Arm holding Glowing Purple Flask!
        part(verts, 0, 0.94 + walkBob, 0, 0.50, 0.82, 0.30, cloak);
        part(verts, 0, 0.74 + walkBob, 0, 0.53, 0.08, 0.33, cloakTrim);
        part(verts, -0.32, 1.04 + walkBob, 0.06, 0.18, 0.52, 0.20, cloak);
        part(verts, 0.32, 1.12 + walkBob, 0.22 + lunge, 0.18, 0.18, 0.44, cloak); // Casting arm
        part(emVerts, 0.32, 1.14 + walkBob, 0.48 + lunge, 0.14, 0.18, 0.14, [0.82, 0.30, 1.0]); // Glowing Potion Flask!
        // Legs + boots
        part(verts, 0.13, 0.28 + liftA, swing, 0.19, 0.48, 0.20, tint([0.16, 0.12, 0.22]));
        part(verts, -0.13, 0.28 + liftB, -swing, 0.19, 0.48, 0.20, tint([0.16, 0.12, 0.22]));
      } else if (e.kind === 'fish') {
        const wag = Math.sin(e.phase * 2.4) * (0.16 + 0.20 * strideAmt);
        const body = tint(e.color);
        const acc = tint(e.accent || [0.98, 0.96, 0.94]);
        part(verts, 0, 0, 0.02, 0.14, 0.22, 0.38, body);
        part(verts, 0, 0, 0.22, 0.11, 0.16, 0.10, body);
        part(verts, 0, 0, 0.02, 0.152, 0.225, 0.10, acc);
        part(verts, 0, 0.13, -0.02, 0.035, 0.10, 0.24, acc);
        part(verts, 0, -0.12, -0.02, 0.035, 0.07, 0.16, acc);
        part(verts, 0.09, -0.03, 0.06, 0.07, 0.08, 0.10, acc, 0.25);
        part(verts, -0.09, -0.03, 0.06, 0.07, 0.08, 0.10, acc, -0.25);
        part(verts, 0, 0, -0.26, 0.045, 0.22, 0.18, acc, wag);
        part(verts, 0.068, 0.035, 0.16, 0.025, 0.062, 0.062, whiteEye);
        part(verts, -0.068, 0.035, 0.16, 0.025, 0.062, 0.062, whiteEye);
        part(verts, 0.078, 0.035, 0.168, 0.018, 0.036, 0.036, darkPupil);
        part(verts, -0.078, 0.035, 0.168, 0.018, 0.036, 0.036, darkPupil);
      } else if (e.kind === 'bird') {
        const flap = Math.sin(e.phase * 2.0) * 0.22;
        const lift = -flap * 0.15;
        const white = tint(e.color);
        const slate = tint([0.42, 0.48, 0.56]);
        const tip = tint([0.16, 0.18, 0.22]);
        const beak = tint([0.96, 0.72, 0.18]);
        part(verts, 0, lift, 0, 0.28, 0.20, 0.52, white);
        part(verts, 0, lift + 0.06, -0.02, 0.26, 0.10, 0.36, slate);
        part(verts, 0, lift + 0.07, 0.30, 0.20, 0.18, 0.22, white);
        part(verts, 0, lift + 0.04, 0.47, 0.08, 0.06, 0.16, beak);
        part(verts, 0.102, lift + 0.10, 0.34, 0.02, 0.045, 0.045, darkPupil);
        part(verts, -0.102, lift + 0.10, 0.34, 0.02, 0.045, 0.045, darkPupil);
        part(verts, 0, lift + 0.02, -0.34, 0.26, 0.05, 0.20, white);
        part(verts, 0.34, lift + flap * 0.65, 0.02, 0.42, 0.068, 0.26, white);
        part(verts, -0.34, lift + flap * 0.65, 0.02, 0.42, 0.068, 0.26, white);
        part(verts, 0.65, lift + flap * 0.92, -0.02, 0.30, 0.056, 0.20, tip);
        part(verts, -0.65, lift + flap * 0.92, -0.02, 0.30, 0.056, 0.20, tip);
      } else if (e.kind === 'zombie' || e.kind === 'zombie_villager' || e.kind === 'baby_zombie' || e.kind === 'drowned') {
        const isBaby = e.kind === 'baby_zombie';
        const isZV = e.kind === 'zombie_villager';
        const isDrowned = e.kind === 'drowned';
        const sc = isBaby ? 0.50 : 1.0;
        const hSc = isBaby ? 0.72 : 1.0; // Authentic Baby Zombie oversized head ratio!
        const swing = Math.sin(e.phase) * 0.19 * strideAmt * sc;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt * sc;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt * sc;
        const armSway = Math.cos(e.phase) * 0.04 * strideAmt * sc;
        const skin = isDrowned ? tint([0.24, 0.62, 0.54]) : tint([0.35, 0.59, 0.31]);
        const skinDark = isDrowned ? tint([0.14, 0.42, 0.38]) : tint([0.23, 0.43, 0.21]);
        const hair = isDrowned ? tint([0.12, 0.34, 0.30]) : tint([0.16, 0.29, 0.15]);
        const shirt = isDrowned ? tint([0.26, 0.38, 0.36]) : (isZV ? tint([0.46, 0.32, 0.20]) : tint([0.15, 0.50, 0.56]));
        const belt = tint([0.22, 0.18, 0.16]);
        const pants = isDrowned ? tint([0.18, 0.28, 0.30]) : tint([0.22, 0.23, 0.44]);
        const boot = tint([0.16, 0.15, 0.18]);
        const hy = (isBaby ? 0.74 : 1.57) + walkBob * sc;

        // Head (Villager tall head+nose for Zombie Villager; glowing cyan accents for Drowned!)
        part(verts, 0, hy, lunge * 0.3 * sc, 0.46 * hSc, (isZV ? 0.54 : 0.46) * hSc, 0.46 * hSc, skin);
        part(verts, 0, hy + 0.20 * hSc, lunge * 0.3 * sc - 0.02, 0.48 * hSc, 0.10 * hSc, 0.48 * hSc, hair);
        if (e.helmet) {
          part(verts, 0, hy + 0.16 * hSc, lunge * 0.3 * sc, 0.52 * hSc, 0.26 * hSc, 0.52 * hSc, tint([0.74, 0.78, 0.84]));
        }
        part(verts, 0, hy + 0.09 * hSc, lunge * 0.3 * sc + 0.235 * hSc, 0.38 * hSc, 0.05 * hSc, 0.03 * hSc, skinDark);
        part(verts, 0.11 * hSc, hy + 0.03 * hSc, lunge * 0.3 * sc + 0.234 * hSc, 0.105 * hSc, 0.068 * hSc, 0.025, darkPupil);
        part(verts, -0.11 * hSc, hy + 0.03 * hSc, lunge * 0.3 * sc + 0.234 * hSc, 0.105 * hSc, 0.068 * hSc, 0.025, darkPupil);
        const eyeGlow = hurt ? [1.0, 0.3, 0.2] : (isDrowned ? [0.22, 0.96, 0.94] : (isZV ? [0.94, 0.22, 0.18] : [0.68, 0.96, 0.38]));
        part(emVerts, 0.11 * hSc, hy + 0.03 * hSc, lunge * 0.3 * sc + 0.244 * hSc, 0.044 * hSc, 0.042 * hSc, 0.018, eyeGlow);
        part(emVerts, -0.11 * hSc, hy + 0.03 * hSc, lunge * 0.3 * sc + 0.244 * hSc, 0.044 * hSc, 0.042 * hSc, 0.018, eyeGlow);
        if (isZV) {
          part(verts, 0, hy - 0.12 * hSc, lunge * 0.3 * sc + 0.27 * hSc, 0.115 * hSc, 0.22 * hSc, 0.13 * hSc, skinDark); // Zombie Villager nose!
        } else {
          part(verts, 0, hy - 0.035 * hSc, lunge * 0.3 * sc + 0.236 * hSc, 0.075 * hSc, 0.055 * hSc, 0.025, skinDark);
          part(verts, 0, hy - 0.11 * hSc, lunge * 0.3 * sc + 0.236 * hSc, 0.19 * hSc, 0.055 * hSc, 0.025, tint([0.14, 0.22, 0.13]));
        }
        // Torso + Drowned glowing barnacle/seaweed streaks or Zombie Villager tattered coat
        part(verts, 0, 1.00 * sc + walkBob * sc, 0, 0.50 * sc, 0.66 * sc, 0.28 * sc, shirt);
        if (isDrowned) {
          part(emVerts, 0.12, 1.06 + walkBob, 0.145, 0.09, 0.18, 0.02, [0.28, 0.92, 0.88]);
          part(verts, -0.10, 0.90 + walkBob, 0.145, 0.14, 0.34, 0.03, tint([0.14, 0.38, 0.24])); // Trailing seaweed
        }
        part(verts, 0, 0.72 * sc + walkBob * sc, 0, 0.52 * sc, 0.09 * sc, 0.30 * sc, belt);
        // Outstretched Zombie arms (+ 3D Trident for Trident-wielding Drowned!)
        part(verts, 0.34 * sc, 1.22 * sc + walkBob * sc + armSway, 0.12 * sc + lunge * 0.5, 0.20 * sc, 0.20 * sc, 0.26 * sc, shirt);
        part(verts, -0.34 * sc, 1.22 * sc + walkBob * sc - armSway, 0.12 * sc + lunge * 0.5, 0.20 * sc, 0.20 * sc, 0.26 * sc, shirt);
        part(verts, 0.34 * sc, 1.20 * sc + walkBob * sc + armSway, 0.42 * sc + lunge, 0.17 * sc, 0.17 * sc, 0.44 * sc, skin);
        part(verts, -0.34 * sc, 1.20 * sc + walkBob * sc - armSway, 0.42 * sc + lunge, 0.17 * sc, 0.17 * sc, 0.44 * sc, skin);
        part(verts, 0.34 * sc, 1.20 * sc + walkBob * sc + armSway, 0.65 * sc + lunge, 0.16 * sc, 0.16 * sc, 0.10 * sc, skinDark);
        part(verts, -0.34 * sc, 1.20 * sc + walkBob * sc - armSway, 0.65 * sc + lunge, 0.16 * sc, 0.16 * sc, 0.10 * sc, skinDark);
        if (isDrowned && e.hasTrident) {
          part(verts, 0.38, 1.38 + walkBob, 0.62 + lunge, 0.055, 0.055, 1.15, tint([0.22, 0.78, 0.72]));
          part(verts, 0.38, 1.38 + walkBob, 1.08 + lunge, 0.28, 0.065, 0.075, tint([0.16, 0.58, 0.52]));
          part(emVerts, 0.38, 1.38 + walkBob, 1.26 + lunge, 0.045, 0.045, 0.32, [0.56, 0.98, 0.94]);
          part(emVerts, 0.50, 1.38 + walkBob, 1.22 + lunge, 0.040, 0.040, 0.24, [0.56, 0.98, 0.94]);
          part(emVerts, 0.26, 1.38 + walkBob, 1.22 + lunge, 0.040, 0.040, 0.24, [0.56, 0.98, 0.94]);
        }
        // Legs + boots
        part(verts, 0.13 * sc, 0.38 * sc + liftA, swing, 0.20 * sc, 0.56 * sc, 0.22 * sc, pants);
        part(verts, -0.13 * sc, 0.38 * sc + liftB, -swing, 0.20 * sc, 0.56 * sc, 0.22 * sc, pants);
        part(verts, 0.13 * sc, 0.08 * sc + liftA, swing + 0.02 * sc, 0.21 * sc, 0.16 * sc, 0.25 * sc, boot);
        part(verts, -0.13 * sc, 0.08 * sc + liftB, -swing + 0.02 * sc, 0.21 * sc, 0.16 * sc, 0.25 * sc, boot);
      } else if (e.kind === 'vindicator' || e.kind === 'evoker' || e.kind === 'raider') {
        // Living Illagers: Pale gray skin, angry brow, Villager nose;
        // - Vindicator (slate tunic + raised 3D Iron Axe)
        // - Evoker (black & gold robe + spell glow)
        // - Outpost Raider / Pillager (crimson-maroon jacket, dark leather harness + aimed 3D Heavy Crossbow!)
        const isEvoker = e.kind === 'evoker';
        const isRaider = e.kind === 'raider';
        const swing = Math.sin(e.phase) * 0.18 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt;
        const skin = tint([0.58, 0.61, 0.60]);
        const skinDark = tint([0.45, 0.48, 0.47]);
        const brow = tint([0.16, 0.16, 0.18]);
        const robe = isEvoker ? tint([0.12, 0.11, 0.15]) : (isRaider ? tint([0.42, 0.16, 0.18]) : tint([0.26, 0.32, 0.42]));
        const trim = isEvoker ? tint([0.94, 0.76, 0.20]) : (isRaider ? tint([0.22, 0.24, 0.29]) : tint([0.18, 0.22, 0.28]));
        const hy = 1.62 + walkBob;

        // Pale Illager Head + Angry Furrowed Eyebrow + Iconic Nose
        part(verts, 0, hy, 0, 0.44, 0.54, 0.44, skin);
        part(verts, 0, hy + 0.07, 0.226, 0.38, 0.065, 0.03, brow);
        part(verts, 0.105, hy, 0.224, 0.10, 0.062, 0.024, whiteEye);
        part(verts, -0.105, hy, 0.224, 0.10, 0.062, 0.024, whiteEye);
        const irisCol = isEvoker ? tint([0.18, 0.74, 0.36]) : (isRaider ? tint([0.24, 0.46, 0.32]) : tint([0.20, 0.48, 0.78]));
        part(verts, 0.095, hy, 0.236, 0.05, 0.05, 0.02, irisCol);
        part(verts, -0.095, hy, 0.236, 0.05, 0.05, 0.02, irisCol);
        part(verts, 0, hy - 0.12, 0.27, 0.115, 0.22, 0.13, skinDark);

        // Coat / Robe (+ ornate gold trim for Evoker / tactical leather harness for Raider)
        part(verts, 0, 0.94 + walkBob, 0, 0.52, 0.84, 0.32, robe);
        if (isEvoker) {
          part(verts, 0, 1.32 + walkBob, 0.165, 0.46, 0.06, 0.03, trim);
          part(verts, 0, 0.56 + walkBob, 0.165, 0.52, 0.07, 0.03, trim);
          part(verts, 0.20, 0.94 + walkBob, 0.165, 0.055, 0.78, 0.03, trim);
          part(verts, -0.20, 0.94 + walkBob, 0.165, 0.055, 0.78, 0.03, trim);
        } else if (isRaider) {
          part(verts, 0, 1.24 + walkBob, 0.168, 0.50, 0.18, 0.035, trim); // Dark shoulder pauldrons/collar
          part(verts, 0, 0.90 + walkBob, 0.168, 0.22, 0.58, 0.03, tint([0.30, 0.22, 0.16])); // Leather chest tunic
          part(verts, 0, 0.74 + walkBob, 0, 0.54, 0.09, 0.34, tint([0.24, 0.16, 0.10])); // Utility belt
          part(verts, 0, 0.74 + walkBob, 0.175, 0.11, 0.09, 0.03, tint([0.82, 0.72, 0.34])); // Brass buckle
        } else {
          part(verts, 0, 0.82 + walkBob, 0.165, 0.32, 0.56, 0.03, tint([0.16, 0.38, 0.46]));
          part(verts, 0, 0.74 + walkBob, 0, 0.54, 0.08, 0.34, tint([0.26, 0.18, 0.12]));
        }

        if (isEvoker && (e.castTimer || 0) > 0) {
          // Evoker raises both arms overhead with glowing spell energy!
          const sc = e.castKind === 'vex' ? [0.88, 0.96, 1.0] : [0.76, 0.36, 1.0];
          part(verts, 0.36, 1.48 + walkBob, 0.10, 0.18, 0.54, 0.18, robe);
          part(verts, -0.36, 1.48 + walkBob, 0.10, 0.18, 0.54, 0.18, robe);
          part(emVerts, 0.36, 1.78 + walkBob, 0.14, 0.16, 0.16, 0.16, sc);
          part(emVerts, -0.36, 1.78 + walkBob, 0.14, 0.16, 0.16, 0.16, sc);
        } else if (isRaider) {
          // Outpost Raider holds a sculpted 3D Heavy Crossbow aimed forward with two arms!
          const drawP = e.bowDrawProg || 0;
          const aimY = 1.20 + walkBob + Math.sin(e.aimPitch || 0) * 0.14;
          part(verts, 0.28, aimY, 0.26, 0.16, 0.16, 0.50, robe);
          part(verts, -0.22, aimY - 0.02, 0.34, 0.16, 0.16, 0.50, robe);
          // Crossbow stock & iron prod limbs
          part(verts, 0.04, aimY + 0.02, 0.56, 0.10, 0.10, 0.54, tint([0.46, 0.28, 0.14]));
          part(verts, 0.04, aimY + 0.04, 0.78, 0.62, 0.06, 0.08, tint([0.36, 0.40, 0.46]));
          // Drawn bowstring + nocked crimson-fletched bolt
          const strZ = 0.72 - drawP * 0.22;
          part(verts, 0.04, aimY + 0.04, strZ, 0.56, 0.025, 0.025, tint([0.86, 0.86, 0.90]));
          if (drawP > 0.15) {
            part(verts, 0.04, aimY + 0.075, strZ + 0.16, 0.04, 0.04, 0.44, tint([0.56, 0.38, 0.20]));
            part(emVerts, 0.04, aimY + 0.075, strZ + 0.38, 0.06, 0.06, 0.08, drawP > 0.8 ? [1.0, 0.45, 0.32] : [0.76, 0.82, 0.88]);
          }
        } else if (!isEvoker && e.charging) {
          // Vindicator unfolds arms & brandishes 3D Iron Axe overhead when charging!
          const axeLift = 0.24 - lunge * 0.7;
          part(verts, -0.34, 1.02 + walkBob, 0.08, 0.18, 0.52, 0.18, robe);
          part(verts, 0.34, 1.32 + walkBob + axeLift, 0.22 + lunge, 0.18, 0.18, 0.52, robe);
          // 3D Iron Axe in Vindicator's right hand!
          part(verts, 0.36, 1.54 + walkBob + axeLift, 0.46 + lunge, 0.055, 0.62, 0.055, tint([0.48, 0.30, 0.14]));
          part(verts, 0.36, 1.76 + walkBob + axeLift, 0.56 + lunge, 0.05, 0.26, 0.24, tint([0.82, 0.86, 0.92]));
          part(verts, 0.36, 1.76 + walkBob + axeLift, 0.68 + lunge, 0.03, 0.30, 0.05, tint([0.96, 0.98, 1.00]));
        } else {
          // Iconic Illager crossed arms at rest
          part(verts, 0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robe);
          part(verts, -0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robe);
          part(verts, 0, 0.96 + walkBob, 0.24, 0.62, 0.19, 0.19, robe);
        }
        part(verts, 0.13, 0.28 + liftA, swing, 0.19, 0.48, 0.20, tint([0.18, 0.18, 0.22]));
        part(verts, -0.13, 0.28 + liftB, -swing, 0.19, 0.48, 0.20, tint([0.18, 0.18, 0.22]));
      } else if (e.kind === 'vex') {
        // Tiny hovering ghostly Vex imp: translucent pale blue-gray, fluttering wings, mini 3D Iron Sword, glows BRIGHT ANGRY RED when charging!
        const chg = Boolean(e.charging);
        const bodyArr = chg ? emVerts : verts;
        const bodyC = chg ? [0.96, 0.22, 0.18] : tint([0.62, 0.72, 0.84]);
        const wingC = chg ? [1.0, 0.56, 0.44] : [0.80, 0.90, 0.98];
        const flap = Math.sin(time * 24.0 + ex) * 0.22;
        const hov = Math.sin(time * 5.0 + ex) * 0.08;
        part(bodyArr, 0, 0.62 + hov, 0, 0.28, 0.28, 0.28, bodyC); // Head
        part(emVerts, 0.07, 0.64 + hov, 0.145, 0.05, 0.04, 0.02, chg ? [1.0, 0.94, 0.35] : [0.82, 0.94, 1.0]);
        part(emVerts, -0.07, 0.64 + hov, 0.145, 0.05, 0.04, 0.02, chg ? [1.0, 0.94, 0.35] : [0.82, 0.94, 1.0]);
        part(bodyArr, 0, 0.30 + hov, 0, 0.26, 0.38, 0.16, bodyC); // Tapered ghostly torso
        // Fluttering ghostly wings!
        part(emVerts, 0.26, 0.42 + hov + flap * 0.4, -0.10, 0.36, 0.22, 0.03, wingC, 0.35 + flap);
        part(emVerts, -0.26, 0.42 + hov + flap * 0.4, -0.10, 0.36, 0.22, 0.03, wingC, -(0.35 + flap));
        // Miniature 3D Iron Sword!
        part(verts, 0.20, 0.36 + hov, 0.20, 0.04, 0.04, 0.42, tint([0.82, 0.88, 0.95]));
        part(verts, 0.20, 0.36 + hov, 0.06, 0.12, 0.04, 0.04, tint([0.46, 0.32, 0.18]));
      } else if (e.kind === 'guardian' || e.kind === 'elder_guardian') {
        // Authentic Ocean Monument Guardian & Elder Guardian: spiked sea beast, swaying tail fin, tracking cyclops eye, retractable spikes & charging laser beam!
        const isElder = e.kind === 'elder_guardian';
        const gSc = isElder ? 1.85 : 1.0;
        const bodyC = isElder ? tint([0.84, 0.82, 0.78]) : tint([0.32, 0.62, 0.56]);
        const trimC = isElder ? tint([0.46, 0.42, 0.58]) : tint([0.20, 0.44, 0.42]);
        const spikeC = isElder ? tint([0.52, 0.42, 0.68]) : tint([0.94, 0.52, 0.16]);
        const cy = 0.55 * gSc + Math.sin(time * 2.8 + ex) * 0.08;
        const wag1 = Math.sin(e.phase * 1.4) * 0.18;
        const wag2 = Math.sin(e.phase * 1.4 - 0.8) * 0.28;

        // Cubic main body + armor bands
        part(verts, 0, cy, 0, 0.86 * gSc, 0.86 * gSc, 0.86 * gSc, bodyC);
        part(verts, 0, cy, 0, 0.90 * gSc, 0.24 * gSc, 0.90 * gSc, trimC);
        // Single iconic tracking Cyclops Eye!
        part(verts, 0, cy + 0.04 * gSc, 0.44 * gSc, 0.38 * gSc, 0.30 * gSc, 0.04, whiteEye);
        const eyeCol = (e.laserProg || 0) > 0.02
          ? (e.laserProg < 0.45 ? [0.76, 0.24, 0.98] : (e.laserProg < 0.78 ? [1.0, 0.92, 0.24] : [0.24, 1.0, 0.46]))
          : (isElder ? [0.64, 0.18, 0.42] : [0.88, 0.22, 0.16]);
        part(emVerts, 0, cy + 0.04 * gSc, 0.465 * gSc, 0.16 * gSc, 0.18 * gSc, 0.03, eyeCol);
        // 12 Retractable Spikes around body (extend outward when e.spikesOut!)
        const spExt = e.spikesOut ? (0.56 * gSc) : (0.38 * gSc);
        const spLen = e.spikesOut ? (0.28 * gSc) : (0.10 * gSc);
        const spDirs = [
          [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
          [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
          [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
        ];
        for (const [sx, sy, sz] of spDirs) {
          part(verts, sx * spExt * 0.72, cy + sy * spExt * 0.72, sz * spExt * 0.72, spLen * (sx ? 1 : 0.42), spLen * (sy ? 1 : 0.42), spLen * (sz ? 1 : 0.42), spikeC);
        }
        // Swaying 3-segment articulated tail + caudal fin!
        part(verts, wag1 * 0.4 * gSc, cy, -0.62 * gSc, 0.34 * gSc, 0.34 * gSc, 0.42 * gSc, trimC, wag1);
        part(verts, wag2 * 0.65 * gSc, cy, -0.98 * gSc, 0.22 * gSc, 0.22 * gSc, 0.36 * gSc, bodyC, wag2);
        part(verts, wag2 * 0.95 * gSc, cy, -1.28 * gSc, 0.08 * gSc, 0.48 * gSc, 0.28 * gSc, spikeC, wag2);

        // Glowing Charging Laser Beam (purple -> yellow -> bright green over 3s / 4s, canceled behind Prismarine pillars!)
        if ((e.laserProg || 0) > 0.02 && e.laserTarget) {
          const lp = e.laserProg;
          const beamCol = lp < 0.45 ? [0.76, 0.24, 1.0] : (lp < 0.78 ? [1.0, 0.92, 0.22] : [0.24, 1.0, 0.46]);
          const bx0 = ex + fx * 0.48 * gSc, by0 = ey + cy + 0.04 * gSc, bz0 = ez + fz * 0.48 * gSc;
          const [bx1, by1, bz1] = e.laserTarget;
          const bdx = bx1 - bx0, bdy = by1 - by0, bdz = bz1 - bz0;
          const bDist = Math.hypot(bdx, bdy, bdz);
          const steps = Math.min(24, Math.max(6, Math.ceil(bDist * 1.4)));
          const thick = (0.045 + lp * 0.075) * (isElder ? 1.35 : 1.0);
          for (let bs = 0; bs < steps; bs++) {
            const t = (bs + 0.5) / steps;
            pushBox(emVerts, bx0 + bdx * t, by0 + bdy * t, bz0 + bdz * t, thick, thick, (bDist / steps) + 0.06, Math.atan2(bdx, bdz), beamCol);
          }
        }
      } else if (e.kind === 'skeleton') {
        const swing = Math.sin(e.phase) * 0.19 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt;
        const armSway = Math.cos(e.phase) * 0.035 * strideAmt;
        const draw = Math.max(0, Math.min(1, e.bowDrawProg || 0));
        const recoil = e.attackAnim > 0 ? Math.sin((e.attackAnim / 0.28) * Math.PI) * 0.10 : 0;
        const pitchLift = Math.max(-0.18, Math.min(0.22, (e.aimPitch || 0) * 0.30)) * (draw > 0.05 ? 1.0 : 0.35);
        const raiseY = draw * 0.14 + pitchLift;
        const bone = tint([0.90, 0.89, 0.83]);
        const boneShade = tint([0.74, 0.73, 0.68]);
        const bowWood = tint([0.52, 0.34, 0.16]);
        const hy = 1.57 + walkBob;
        part(verts, 0, hy, lunge * 0.18 - recoil * 0.2, 0.44, 0.44, 0.44, bone);
        if (e.helmet) {
          part(verts, 0, hy + 0.16, lunge * 0.18 - recoil * 0.2, 0.50, 0.24, 0.50, tint([0.74, 0.78, 0.84]));
        }
        part(verts, 0.105, hy + 0.025, lunge * 0.18 - recoil * 0.2 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(verts, -0.105, hy + 0.025, lunge * 0.18 - recoil * 0.2 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(emVerts, 0.105, hy + 0.025, lunge * 0.18 - recoil * 0.2 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : (draw > 0.65 ? [1.0, 0.88, 0.45] : [0.70, 0.88, 1.0]));
        part(emVerts, -0.105, hy + 0.025, lunge * 0.18 - recoil * 0.2 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : (draw > 0.65 ? [1.0, 0.88, 0.45] : [0.70, 0.88, 1.0]));
        part(verts, 0, hy - 0.045, lunge * 0.18 - recoil * 0.2 + 0.224, 0.065, 0.055, 0.03, tint([0.16, 0.16, 0.18]));
        part(verts, 0, hy - 0.13, lunge * 0.18 - recoil * 0.2 + 0.224, 0.24, 0.048, 0.03, tint([0.14, 0.14, 0.15]));
        part(verts, 0, 1.02 + walkBob, -0.02, 0.11, 0.66, 0.11, boneShade);
        part(verts, 0, 1.24 + walkBob, 0.01, 0.44, 0.075, 0.20, bone);
        part(verts, 0, 1.10 + walkBob, 0.02, 0.40, 0.065, 0.21, bone);
        part(verts, 0, 0.96 + walkBob, 0.02, 0.36, 0.065, 0.19, bone);
        part(verts, 0, 0.72 + walkBob, 0, 0.38, 0.10, 0.20, boneShade);
        const bowY = 1.20 + walkBob + armSway * (1 - draw * 0.7) + raiseY;
        const bowZ = 0.62 + draw * 0.10 - recoil;
        part(verts, 0.26 - draw * 0.04, bowY - 0.02, 0.30 + draw * 0.08 - recoil, 0.105, 0.105, 0.56, bone);
        part(verts, -0.26 + draw * 0.34, bowY - 0.02, 0.28 - draw * 0.16 - recoil * 0.5, 0.105, 0.105, 0.52, bone);
        part(verts, 0.26 - draw * 0.04, bowY, bowZ, 0.045, 0.42, 0.05, bowWood);
        part(verts, 0.26 - draw * 0.04, bowY + 0.24 - draw * 0.03, bowZ - 0.07 - draw * 0.04, 0.04, 0.16, 0.05, bowWood);
        part(verts, 0.26 - draw * 0.04, bowY - 0.24 + draw * 0.03, bowZ - 0.07 - draw * 0.04, 0.04, 0.16, 0.05, bowWood);
        part(verts, 0.26 - draw * 0.04, bowY, bowZ - 0.12 - draw * 0.14, 0.016, 0.56 - draw * 0.06, 0.016, whiteEye);
        if (draw > 0.08) {
          const arrowZ = bowZ - 0.02 - draw * 0.16;
          part(verts, 0.24 - draw * 0.04, bowY, arrowZ + 0.14, 0.022, 0.022, 0.44, tint([0.62, 0.44, 0.22]));
          part(verts, 0.24 - draw * 0.04, bowY, arrowZ + 0.36, 0.042, 0.032, 0.06, tint([0.82, 0.86, 0.92]));
        }
        part(verts, 0.12, 0.35 + liftA, swing, 0.11, 0.66, 0.11, bone);
        part(verts, -0.12, 0.35 + liftB, -swing, 0.11, 0.66, 0.11, bone);
        part(verts, 0.12, 0.04 + liftA, swing + 0.04, 0.12, 0.07, 0.18, boneShade);
        part(verts, -0.12, 0.04 + liftB, -swing + 0.04, 0.12, 0.07, 0.18, boneShade);
      } else if (e.kind === 'spider' || e.kind === 'cave_spider') {
        const isCave = e.kind === 'cave_spider';
        const sSc = isCave ? 0.62 : 1.0; // Compact 0.7x0.5 Cave Spider fits through 1-block gaps!
        const bodyCol = isCave ? tint([0.07, 0.24, 0.28]) : tint([0.19, 0.18, 0.23]);
        const bandCol = isCave ? tint([0.04, 0.15, 0.19]) : tint([0.11, 0.10, 0.14]);
        const legCol = isCave ? tint([0.06, 0.20, 0.24]) : tint([0.14, 0.13, 0.17]);
        const by = walkBob * 0.6 * sSc;
        part(verts, 0, 0.44 * sSc + by, 0.36 * sSc + lunge * sSc, 0.42 * sSc, 0.36 * sSc, 0.38 * sSc, bodyCol);
        part(verts, 0, 0.42 * sSc + by, 0.04 * sSc + lunge * 0.5 * sSc, 0.32 * sSc, 0.28 * sSc, 0.28 * sSc, bandCol);
        part(verts, 0, 0.50 * sSc + by, -0.44 * sSc, 0.64 * sSc, 0.48 * sSc, 0.68 * sSc, bodyCol);
        part(verts, 0, 0.52 * sSc + by, -0.44 * sSc, 0.66 * sSc, 0.14 * sSc, 0.20 * sSc, bandCol);
        part(verts, 0.09 * sSc, 0.31 * sSc + by, 0.57 * sSc + lunge * sSc, 0.055 * sSc, 0.11 * sSc, 0.08 * sSc, bandCol);
        part(verts, -0.09 * sSc, 0.31 * sSc + by, 0.57 * sSc + lunge * sSc, 0.055 * sSc, 0.11 * sSc, 0.08 * sSc, bandCol);
        const eyeRed = isCave ? [1.0, 0.08, 0.06] : [0.88, 0.015, 0.015];
        part(emVerts, 0.075 * sSc, 0.49 * sSc + by, 0.56 * sSc + lunge * sSc, 0.075 * sSc, 0.075 * sSc, 0.04 * sSc, eyeRed);
        part(emVerts, -0.075 * sSc, 0.49 * sSc + by, 0.56 * sSc + lunge * sSc, 0.075 * sSc, 0.075 * sSc, 0.04 * sSc, eyeRed);
        part(emVerts, 0.165 * sSc, 0.48 * sSc + by, 0.55 * sSc + lunge * sSc, 0.055 * sSc, 0.055 * sSc, 0.04 * sSc, eyeRed);
        part(emVerts, -0.165 * sSc, 0.48 * sSc + by, 0.55 * sSc + lunge * sSc, 0.055 * sSc, 0.055 * sSc, 0.04 * sSc, eyeRed);
        part(emVerts, 0.052 * sSc, 0.40 * sSc + by, 0.56 * sSc + lunge * sSc, 0.042 * sSc, 0.042 * sSc, 0.035 * sSc, eyeRed);
        part(emVerts, -0.052 * sSc, 0.40 * sSc + by, 0.56 * sSc + lunge * sSc, 0.042 * sSc, 0.042 * sSc, 0.035 * sSc, eyeRed);
        part(emVerts, 0.132 * sSc, 0.40 * sSc + by, 0.555 * sSc + lunge * sSc, 0.042 * sSc, 0.042 * sSc, 0.035 * sSc, eyeRed);
        part(emVerts, -0.132 * sSc, 0.40 * sSc + by, 0.555 * sSc + lunge * sSc, 0.042 * sSc, 0.042 * sSc, 0.035 * sSc, eyeRed);
        const legZ = [0.24, 0.06, -0.14, -0.34];
        for (let li = 0; li < 4; li++) {
          const ph = e.phase * 1.6 + li * 1.45;
          const skR = Math.sin(ph) * 0.075 * strideAmt * sSc;
          const skL = -skR;
          const sfR = Math.cos(ph) * 0.06 * strideAmt * sSc;
          const z0 = legZ[li] * sSc;
          part(verts, 0.40 * sSc, 0.46 * sSc + skR * 0.5, z0 + sfR, 0.38 * sSc, 0.09 * sSc, 0.09 * sSc, legCol);
          part(verts, 0.64 * sSc, 0.24 * sSc + skR, z0 + sfR * 1.2, 0.095 * sSc, 0.44 * sSc, 0.095 * sSc, bandCol);
          part(verts, -0.40 * sSc, 0.46 * sSc + skL * 0.5, z0 - sfR, 0.38 * sSc, 0.09 * sSc, 0.09 * sSc, legCol);
          part(verts, -0.64 * sSc, 0.24 * sSc + skL, z0 - sfR * 1.2, 0.095 * sSc, 0.44 * sSc, 0.095 * sSc, bandCol);
        }
      } else if (e.kind === 'creeper') {
        // Iconic Minecraft Creeper: mottled green skin, sad blocky pixel face, 4 short legs, swells & flashes bright white on fuse!
        const fuseFrac = Math.max(0, Math.min(1, (e.fuseTimer || 0) / 1.5));
        const flashWhite = fuseFrac > 0.02 && Math.sin(e.fuseTimer * 28.0) > 0;
        const swellXZ = 1.0 + fuseFrac * 0.36;
        const swellY = 1.0 - fuseFrac * 0.08 + Math.sin(fuseFrac * Math.PI) * 0.14;
        const cTint = (c) => flashWhite ? [1.0, 1.0, 1.0] : tint(c);
        const cGreen = cTint([0.26, 0.72, 0.22]);
        const cLight = cTint([0.46, 0.86, 0.36]);
        const cDark = cTint([0.14, 0.48, 0.14]);
        const faceBlk = flashWhite ? [0.22, 0.22, 0.24] : [0.05, 0.06, 0.05];
        const legSwing = Math.sin(e.phase * 1.15) * 0.14 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase * 1.15)) * 0.04 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase * 1.15)) * 0.04 * strideAmt;
        const hy = (1.46 + walkBob) * swellY;
        const targetArr = flashWhite ? emVerts : verts;

        // Tall mottled green torso + pixel camouflage patches
        part(targetArr, 0, 0.88 * swellY + walkBob, 0, 0.46 * swellXZ, 0.74 * swellY, 0.28 * swellXZ, cGreen);
        part(targetArr, 0.10 * swellXZ, 1.02 * swellY + walkBob, 0.145 * swellXZ, 0.16 * swellXZ, 0.18 * swellY, 0.02, cLight);
        part(targetArr, -0.11 * swellXZ, 0.78 * swellY + walkBob, 0.145 * swellXZ, 0.18 * swellXZ, 0.16 * swellY, 0.02, cDark);
        part(targetArr, 0.06 * swellXZ, 0.84 * swellY + walkBob, -0.145 * swellXZ, 0.20 * swellXZ, 0.22 * swellY, 0.02, cDark);

        // Cube Head + Iconic Creeper Sad Face (two square eyes + vertical bridge + downturned frowning mouth!)
        part(targetArr, 0, hy, 0, 0.48 * swellXZ, 0.48 * swellY, 0.48 * swellXZ, cGreen);
        part(targetArr, -0.12 * swellXZ, hy + 0.16 * swellY, 0.245 * swellXZ, 0.16 * swellXZ, 0.10 * swellY, 0.02, cLight);
        part(targetArr, 0.14 * swellXZ, hy + 0.14 * swellY, -0.245 * swellXZ, 0.16 * swellXZ, 0.14 * swellY, 0.02, cDark);
        const fzFace = 0.252 * swellXZ;
        part(verts, 0.115 * swellXZ, hy + 0.055 * swellY, fzFace, 0.115 * swellXZ, 0.115 * swellY, 0.028, faceBlk); // Right eye
        part(verts, -0.115 * swellXZ, hy + 0.055 * swellY, fzFace, 0.115 * swellXZ, 0.115 * swellY, 0.028, faceBlk); // Left eye
        part(verts, 0, hy - 0.035 * swellY, fzFace, 0.12 * swellXZ, 0.14 * swellY, 0.028, faceBlk); // Nose/mouth bridge
        part(verts, 0, hy - 0.095 * swellY, fzFace, 0.23 * swellXZ, 0.08 * swellY, 0.028, faceBlk); // Upper frown
        part(verts, 0.085 * swellXZ, hy - 0.155 * swellY, fzFace, 0.075 * swellXZ, 0.09 * swellY, 0.028, faceBlk); // Frown corners
        part(verts, -0.085 * swellXZ, hy - 0.155 * swellY, fzFace, 0.075 * swellXZ, 0.09 * swellY, 0.028, faceBlk);

        // Four signature stubby Creeper feet (front pair + rear pair!)
        const cLegs = [
          [0.14 * swellXZ, 0.22 * swellXZ + legSwing, liftA],
          [-0.14 * swellXZ, 0.22 * swellXZ - legSwing, liftB],
          [0.14 * swellXZ, -0.22 * swellXZ - legSwing, liftB],
          [-0.14 * swellXZ, -0.22 * swellXZ + legSwing, liftA],
        ];
        for (const [lx, lz, lf] of cLegs) {
          part(targetArr, lx, 0.24 * swellY + lf, lz, 0.21 * swellXZ, 0.44 * swellY, 0.21 * swellXZ, cGreen);
          part(targetArr, lx, 0.06 + lf, lz, 0.22 * swellXZ, 0.10, 0.22 * swellXZ, cDark);
        }
      } else if (e.kind === 'sheep') {
        const legSwing = Math.sin(e.phase) * 0.15 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.045 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.045 * strideAmt;
        const isPink = e.woolColor === 'pink';
        const wool = tint(isPink ? [0.97, 0.62, 0.78] : [0.94, 0.92, 0.87]);
        const woolAlt = tint(isPink ? [0.87, 0.48, 0.67] : [0.85, 0.82, 0.77]);
        const shornSkin = tint([0.86, 0.74, 0.64]);
        const face = tint([0.30, 0.26, 0.24]);
        const muzzle = tint([0.82, 0.67, 0.62]);
        const hoof = tint([0.16, 0.14, 0.14]);
        const by = 0.72 + walkBob;
        const grazing = (e.grazeTimer || 0) > 0;
        const nibble = grazing ? Math.sin(time * 16.0) * 0.045 : 0;
        const hy = grazing ? (0.34 + nibble) : (0.92 + walkBob * 1.15);
        const hFwd = grazing ? 0.72 : 0.64;

        // Fluffy full wool coat vs visibly sheared slim body (shows pink/white tufts even when shorn!)
        if (e.sheared) {
          part(verts, 0, by, 0, 0.50, 0.42, 0.88, shornSkin);
          part(verts, 0, by + 0.10, -0.46, 0.12, 0.12, 0.12, woolAlt);
        } else {
          part(verts, 0, by, 0, 0.68, 0.56, 1.02, wool);
          part(verts, 0, by + 0.28, 0.02, 0.54, 0.11, 0.82, woolAlt);
          part(verts, 0, by + 0.12, 0.44, 0.46, 0.40, 0.22, wool);
          part(verts, 0, by + 0.10, -0.54, 0.18, 0.18, 0.16, woolAlt);
        }
        part(verts, 0, hy, hFwd, 0.34, 0.34, 0.40, face);
        part(verts, 0, hy + 0.16, hFwd - 0.06, 0.36, 0.10, 0.32, e.sheared ? woolAlt : wool);
        part(verts, 0.22, hy + 0.03, hFwd - 0.08, 0.13, 0.075, 0.14, face);
        part(verts, -0.22, hy + 0.03, hFwd - 0.08, 0.13, 0.075, 0.14, face);
        part(verts, 0, hy - 0.08, hFwd + 0.20, 0.22, 0.14, 0.07, muzzle);
        part(verts, 0.048, hy - 0.055, hFwd + 0.24, 0.035, 0.03, 0.02, darkPupil);
        part(verts, -0.048, hy - 0.055, hFwd + 0.24, 0.035, 0.03, 0.02, darkPupil);
        part(verts, 0.105, hy + 0.045, hFwd + 0.205, 0.095, 0.072, 0.03, whiteEye);
        part(verts, -0.105, hy + 0.045, hFwd + 0.205, 0.095, 0.072, 0.03, whiteEye);
        part(verts, 0.095, hy + 0.042, hFwd + 0.218, 0.05, 0.054, 0.025, darkPupil);
        part(verts, -0.095, hy + 0.042, hFwd + 0.218, 0.05, 0.054, 0.025, darkPupil);
        const legs = [[0.19, 0.28 + legSwing, liftA], [-0.19, 0.28 - legSwing, liftB], [0.19, -0.28 - legSwing, liftB], [-0.19, -0.28 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.42 + lf, lz, e.sheared ? 0.14 : 0.17, 0.16, e.sheared ? 0.14 : 0.17, e.sheared ? shornSkin : woolAlt);
          part(verts, lx, 0.21 + lf, lz, 0.13, 0.28, 0.13, face);
          part(verts, lx, 0.045 + lf, lz, 0.14, 0.09, 0.14, hoof);
        }
      } else if (e.kind === 'cow') {
        const legSwing = Math.sin(e.phase) * 0.16 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.045 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.045 * strideAmt;
        const hide = tint([0.36, 0.24, 0.16]);
        const patch = tint([0.93, 0.91, 0.87]);
        const muzzle = tint([0.78, 0.70, 0.66]);
        const horn = tint([0.88, 0.85, 0.78]);
        const udder = tint([0.92, 0.66, 0.70]);
        const hoof = tint([0.15, 0.13, 0.12]);
        const by = 0.76 + walkBob;
        const hy = 0.98 + walkBob * 1.15;
        part(verts, 0, by, 0, 0.68, 0.56, 1.10, hide);
        part(verts, 0.06, by + 0.06, 0.10, 0.70, 0.28, 0.40, patch);
        part(verts, -0.08, by + 0.02, -0.28, 0.70, 0.24, 0.30, patch);
        part(verts, 0, by - 0.30, -0.22, 0.26, 0.10, 0.26, udder);
        part(verts, 0, by - 0.06, -0.60, 0.07, 0.36, 0.07, hide, Math.sin(time * 3.0 + ex) * 0.22);
        part(verts, 0, by - 0.24, -0.61, 0.10, 0.12, 0.10, hoof);
        part(verts, 0, hy, 0.68, 0.40, 0.38, 0.38, hide);
        part(verts, 0, hy + 0.08, 0.874, 0.11, 0.14, 0.025, patch);
        part(verts, 0, hy - 0.09, 0.91, 0.32, 0.18, 0.13, muzzle);
        part(verts, 0.085, hy - 0.06, 0.98, 0.048, 0.045, 0.025, darkPupil);
        part(verts, -0.085, hy - 0.06, 0.98, 0.048, 0.045, 0.025, darkPupil);
        part(verts, 0, hy - 0.145, 0.975, 0.17, 0.026, 0.02, tint([0.32, 0.22, 0.22]));
        part(verts, 0.14, hy + 0.035, 0.875, 0.095, 0.072, 0.03, whiteEye);
        part(verts, -0.14, hy + 0.035, 0.875, 0.095, 0.072, 0.03, whiteEye);
        part(verts, 0.155, hy + 0.032, 0.888, 0.052, 0.054, 0.025, darkPupil);
        part(verts, -0.155, hy + 0.032, 0.888, 0.052, 0.054, 0.025, darkPupil);
        part(verts, 0.22, hy + 0.18, 0.68, 0.065, 0.11, 0.065, horn);
        part(verts, -0.22, hy + 0.18, 0.68, 0.065, 0.11, 0.065, horn);
        part(verts, 0.24, hy + 0.26, 0.71, 0.05, 0.09, 0.05, horn);
        part(verts, -0.24, hy + 0.26, 0.71, 0.05, 0.09, 0.05, horn);
        part(verts, 0.25, hy + 0.06, 0.62, 0.12, 0.07, 0.10, hide);
        part(verts, -0.25, hy + 0.06, 0.62, 0.12, 0.07, 0.10, hide);
        const legs = [[0.20, 0.34 + legSwing, liftA], [-0.20, 0.34 - legSwing, liftB], [0.20, -0.34 - legSwing, liftB], [-0.20, -0.34 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.28 + lf, lz, 0.15, 0.42, 0.15, hide);
          part(verts, lx, 0.05 + lf, lz, 0.16, 0.10, 0.16, hoof);
        }
      } else if (e.kind === 'pig') {
        const legSwing = Math.sin(e.phase) * 0.14 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.04 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.04 * strideAmt;
        const pink = tint([0.95, 0.64, 0.66]);
        const pinkDeep = tint([0.88, 0.52, 0.56]);
        const nostrilCol = tint([0.40, 0.16, 0.18]);
        const hoof = tint([0.52, 0.30, 0.32]);
        const by = 0.56 + walkBob;
        const hy = 0.70 + walkBob * 1.15;
        part(verts, 0, by, 0, 0.58, 0.46, 0.90, pink);
        part(verts, 0, by + 0.06, -0.49, 0.10, 0.10, 0.10, pinkDeep);
        part(verts, 0, hy, 0.54, 0.40, 0.38, 0.38, pink);
        part(verts, 0, hy - 0.07, 0.78, 0.22, 0.15, 0.12, pinkDeep);
        part(verts, 0.056, hy - 0.065, 0.845, 0.042, 0.052, 0.025, nostrilCol);
        part(verts, -0.056, hy - 0.065, 0.845, 0.042, 0.052, 0.025, nostrilCol);
        part(verts, 0.135, hy + 0.045, 0.735, 0.095, 0.07, 0.03, whiteEye);
        part(verts, -0.135, hy + 0.045, 0.735, 0.095, 0.07, 0.03, whiteEye);
        part(verts, 0.158, hy + 0.045, 0.748, 0.048, 0.054, 0.025, darkPupil);
        part(verts, -0.158, hy + 0.045, 0.748, 0.048, 0.054, 0.025, darkPupil);
        part(verts, 0.22, hy + 0.13, 0.54, 0.10, 0.10, 0.12, pinkDeep);
        part(verts, -0.22, hy + 0.13, 0.54, 0.10, 0.10, 0.12, pinkDeep);
        const legs = [[0.17, 0.28 + legSwing, liftA], [-0.17, 0.28 - legSwing, liftB], [0.17, -0.28 - legSwing, liftB], [-0.17, -0.28 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.20 + lf, lz, 0.15, 0.28, 0.15, pink);
          part(verts, lx, 0.04 + lf, lz, 0.155, 0.08, 0.155, hoof);
        }
      } else if (e.kind === 'horse') {
        const gallopAmp = e.rider ? 0.30 : 0.20;
        const legSwing = Math.sin(e.phase) * gallopAmp * Math.max(strideAmt, e.rider && e.moving ? 1.0 : 0);
        const liftA = Math.max(0, Math.sin(e.phase)) * (e.rider ? 0.10 : 0.06) * Math.max(strideAmt, e.rider && e.moving ? 1.0 : 0);
        const liftB = Math.max(0, -Math.sin(e.phase)) * (e.rider ? 0.10 : 0.06) * Math.max(strideAmt, e.rider && e.moving ? 1.0 : 0);
        const coat = tint(e.coat || [0.58, 0.34, 0.18]);
        const coatDark = tint((e.coat || [0.58, 0.34, 0.18]).map((c) => c * 0.78));
        const mane = tint(e.mane || [0.20, 0.11, 0.06]);
        const hoof = tint([0.14, 0.13, 0.13]);
        const by = 0.96 + walkBob * 1.1;
        const ny = 1.42 + walkBob * 1.25;
        const hy = 1.72 + walkBob * 1.3;

        // Muscular Horse Barrel Body + Rump + Chest
        part(verts, 0, by, 0, 0.66, 0.60, 1.38, coat);
        part(verts, 0, by + 0.02, 0.62, 0.60, 0.52, 0.22, coatDark);
        if (e.spots) {
          const sp = tint(e.spots);
          part(verts, 0.34, by + 0.06, -0.18, 0.03, 0.26, 0.36, sp);
          part(verts, -0.34, by - 0.04, 0.20, 0.03, 0.28, 0.34, sp);
          part(verts, 0, by + 0.31, -0.26, 0.38, 0.03, 0.32, sp);
        }
        // Flowing Tail at Rump (swishes smoothly!)
        const tailSway = Math.sin(time * 2.6 + e.phase) * 0.08;
        part(verts, tailSway * 0.5, by + 0.14, -0.76, 0.14, 0.24, 0.16, mane);
        part(verts, tailSway, by - 0.14, -0.82, 0.16, 0.44, 0.15, mane);

        // Tall Arched Neck + Mane Crest
        part(verts, 0, ny, 0.68, 0.34, 0.66, 0.38, coat);
        part(verts, 0, ny + 0.05, 0.48, 0.12, 0.62, 0.12, mane);

        // Sculpted Horse Head + Elongated Snout + Expressive Eyes + Twin Pointed Ears
        part(verts, 0, hy, 0.86, 0.36, 0.34, 0.46, coat);
        part(verts, 0, hy - 0.06, 1.18, 0.28, 0.24, 0.32, coatDark);
        part(verts, 0.075, hy - 0.04, 1.35, 0.04, 0.045, 0.02, hoof);
        part(verts, -0.075, hy - 0.04, 1.35, 0.04, 0.045, 0.02, hoof);
        part(verts, 0.185, hy + 0.04, 0.94, 0.028, 0.085, 0.10, whiteEye);
        part(verts, -0.185, hy + 0.04, 0.94, 0.028, 0.085, 0.10, whiteEye);
        part(verts, 0.194, hy + 0.04, 0.96, 0.02, 0.062, 0.058, darkPupil);
        part(verts, -0.194, hy + 0.04, 0.96, 0.02, 0.062, 0.058, darkPupil);
        part(verts, 0.13, hy + 0.25, 0.76, 0.09, 0.20, 0.10, coatDark);
        part(verts, -0.13, hy + 0.25, 0.76, 0.09, 0.20, 0.10, coatDark);
        part(verts, 0, hy + 0.17, 0.72, 0.12, 0.14, 0.26, mane);

        // 4 Long Articulated Horse Legs + Dark Hooves
        const legs = [
          [0.22, 0.50 + legSwing, liftA],
          [-0.22, 0.50 - legSwing, liftB],
          [0.22, -0.50 - legSwing, liftB],
          [-0.22, -0.50 + legSwing, liftA],
        ];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.44 + lf, lz, 0.18, 0.56, 0.18, coat);
          part(verts, lx, 0.09 + lf, lz, 0.19, 0.18, 0.19, hoof);
        }

        // VISUALLY UNMISTAKABLE EQUIPPED LEATHER SADDLE, GIRTH STRAP, GOLD TRIM, IRON STIRRUPS, BRIDLE & REINS!
        if (e.saddled) {
          const leather = tint([0.52, 0.24, 0.09]);
          const leatherDark = tint([0.32, 0.14, 0.05]);
          const blanket = tint([0.74, 0.18, 0.16]);
          const goldTrim = tint([0.92, 0.74, 0.24]);
          const ironMetal = tint([0.78, 0.83, 0.88]);
          // Red & gold saddle blanket pad over back
          part(verts, 0, by + 0.305, -0.02, 0.72, 0.06, 0.78, blanket);
          // Contoured Leather Saddle Seat + Raised Pommel (front) & Cantle (rear backrest)
          part(verts, 0, by + 0.355, -0.02, 0.62, 0.08, 0.62, leather);
          part(verts, 0, by + 0.425, 0.24, 0.54, 0.10, 0.14, leatherDark); // Pommel
          part(verts, 0, by + 0.44, -0.28, 0.58, 0.13, 0.15, leatherDark); // Cantle
          part(verts, 0, by + 0.49, -0.28, 0.50, 0.035, 0.05, goldTrim);    // Gold cantle trim
          // Saddle Side Flaps + Belly Girth Strap + Gold Buckles
          part(verts, 0.355, by + 0.08, -0.02, 0.05, 0.42, 0.54, leather);
          part(verts, -0.355, by + 0.08, -0.02, 0.05, 0.42, 0.54, leather);
          part(verts, 0, by - 0.31, 0.02, 0.70, 0.05, 0.16, leatherDark);  // Under-belly girth
          part(verts, 0.365, by - 0.08, 0.02, 0.06, 0.34, 0.12, leatherDark);
          part(verts, -0.365, by - 0.08, 0.02, 0.06, 0.34, 0.12, leatherDark);
          part(verts, 0.38, by + 0.04, 0.02, 0.04, 0.10, 0.10, goldTrim);
          part(verts, -0.38, by + 0.04, 0.02, 0.04, 0.10, 0.10, goldTrim);
          // Hanging Iron Stirrups on Both Sides
          part(verts, 0.38, by - 0.22, -0.08, 0.035, 0.26, 0.045, leatherDark);
          part(verts, -0.38, by - 0.22, -0.08, 0.035, 0.26, 0.045, leatherDark);
          part(verts, 0.39, by - 0.36, -0.08, 0.07, 0.11, 0.12, ironMetal);
          part(verts, -0.39, by - 0.36, -0.08, 0.07, 0.11, 0.12, ironMetal);
          // Leather Headstall Bridle + Silver Bit Rings + Reins stretching back to Saddle!
          part(verts, 0, hy - 0.06, 1.12, 0.32, 0.28, 0.07, leatherDark);
          part(verts, 0, hy + 0.04, 0.80, 0.40, 0.07, 0.07, leatherDark);
          part(verts, 0.17, hy - 0.08, 1.12, 0.05, 0.08, 0.08, ironMetal);
          part(verts, -0.17, hy - 0.08, 1.12, 0.05, 0.08, 0.08, ironMetal);
          part(verts, 0.24, (hy + by + 0.36) * 0.5, 0.62, 0.035, 0.035, 0.92, leatherDark);
          part(verts, -0.24, (hy + by + 0.36) * 0.5, 0.62, 0.035, 0.035, 0.92, leatherDark);
        }
      } else if (e.kind === 'boat') {
        // Sculpted 3D Wooden Boat with planked hull, prow/stern gunwales, benches, optional Chest & dual animated oars!
        const bob = Math.sin(time * 2.4 + ex * 0.5 + ez * 0.5) * 0.024;
        const wob = (e.wobbleTimer || 0) > 0 ? Math.sin(e.wobbleTimer * 44) * 0.12 : 0;
        const plankLight = tint([0.74, 0.54, 0.30]);
        const plankMid = tint([0.62, 0.43, 0.22]);
        const plankDark = tint([0.46, 0.30, 0.14]);
        const trimWood = tint([0.36, 0.23, 0.10]);
        const ironLock = tint([0.32, 0.35, 0.40]);
        const goldLatch = tint([0.92, 0.76, 0.24]);
        const bPart = (right, up, fwd, sx, sy, sz, col, yawOff = 0) => {
          part(verts, right, up + bob, fwd, sx, sy, sz, col, yawOff + wob);
        };
        // Planked flat bottom hull + subtle keel strips
        bPart(0, 0.05, 0, 1.12, 0.10, 1.56, plankMid);
        bPart(0, 0.105, 0, 0.94, 0.03, 1.40, plankDark);
        // Port & Starboard sloped side walls + upper gunwale rail
        bPart(-0.58, 0.26, 0, 0.11, 0.40, 1.58, plankMid);
        bPart(0.58, 0.26, 0, 0.11, 0.40, 1.58, plankMid);
        bPart(-0.60, 0.48, 0, 0.14, 0.06, 1.62, trimWood);
        bPart(0.60, 0.48, 0, 0.14, 0.06, 1.62, trimWood);
        // Stern (back) & tapered Prow (front) boards
        bPart(0, 0.26, -0.78, 1.16, 0.40, 0.12, plankDark);
        bPart(0, 0.48, -0.79, 1.22, 0.06, 0.14, trimWood);
        bPart(0, 0.26, 0.78, 1.04, 0.40, 0.14, plankDark);
        bPart(0, 0.30, 0.90, 0.68, 0.34, 0.14, plankMid);
        bPart(0, 0.48, 0.84, 0.92, 0.06, 0.16, trimWood);
        // Interior rowing thwarts / wooden benches (front & rear)
        bPart(0, 0.24, 0.18, 1.06, 0.06, 0.26, plankLight);
        bPart(0, 0.24, -0.40, 1.06, 0.06, 0.26, plankLight);
        // Iron oarlocks on port & starboard gunwales
        bPart(-0.62, 0.52, 0.06, 0.07, 0.07, 0.08, ironLock);
        bPart(0.62, 0.52, 0.06, 0.07, 0.07, 0.08, ironLock);
        // Dual Sculpted 3D Wooden Oars (seamlessly anchored at iron oarlocks & sweeping smoothly as player rows!)
        const oarSwL = Math.sin(e.oarPhaseL || 0);
        const oarSwR = Math.sin(e.oarPhaseR || 0);
        const oarDipL = Math.cos(e.oarPhaseL || 0) * 0.08;
        const oarDipR = Math.cos(e.oarPhaseR || 0) * 0.08;
        const drawOar = (side, sw, dip) => {
          // Oarlock pivot on port (-1) or starboard (+1) gunwale
          const pivR = side * 0.60, pivF = 0.06, pivU = 0.50;
          const ang = side * (-0.38 - sw * 0.42);
          // In pushBox local frame: yawOff = ang rotates local +X (right) to (cos(ang), -sin(ang)) in (right, fwd)!
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const placeAlong = (dist, uOff, sx, sy, sz, col) => {
            const rr = pivR + side * dist * ca;
            const ff = pivF - side * dist * sa;
            bPart(rr, pivU + uOff, ff, sx, sy, sz, col, ang);
          };
          // Inner handle grip, main shaft, and seamless broad paddle blade connected directly at shaft end!
          placeAlong(-0.14, 0.02, 0.28, 0.055, 0.055, trimWood);
          placeAlong(0.32, -0.05 - dip * 0.4, 0.72, 0.06, 0.06, plankLight);
          placeAlong(0.76, -0.11 - dip, 0.36, 0.045, 0.19, plankDark);
        };
        drawOar(-1, oarSwL, oarDipL);
        drawOar(1, oarSwR, oarDipR);
        // Optional 3D Storage Chest mounted in rear seat (Boat with Chest!)
        if (e.hasChest) {
          const chWood = tint([0.68, 0.46, 0.18]);
          const chTrim = tint([0.38, 0.24, 0.09]);
          bPart(0, 0.46, -0.42, 0.66, 0.52, 0.54, chWood);
          bPart(0, 0.58, -0.42, 0.68, 0.05, 0.56, chTrim);
          bPart(0, 0.54, -0.14, 0.12, 0.14, 0.06, goldLatch);
        }
      } else if (e.kind === 'bee') {
        // Chunky Voxel 3D Bee (~0.7 x 0.6 x 0.7): rich honey-gold & dark espresso stripes, wrap-around corner eyes (cyan calm vs glowing crimson angry + brows), top antennae, fluttering rimmed wings, 6 legs, stinger!
        const isAngry = Boolean(e.angry && !e.hasStung);
        const hover = Math.sin(time * (isAngry ? 16 : 7) + e.phase) * 0.045;
        const by = 0.28 + hover;
        const tiltF = isAngry ? -0.04 : 0.0; // Aggressive forward pitch when swarming!
        const gold = tint([0.84, 0.56, 0.04]);
        const goldHi = tint([0.92, 0.66, 0.08]);
        const stripe = tint([0.14, 0.08, 0.03]);
        const darkLeg = tint([0.09, 0.06, 0.04]);
        const wingCol = tint([0.92, 0.96, 1.00]);
        const wingTrim = tint([0.54, 0.62, 0.70]);
        // Chunky striped voxel body (rich honey-gold front + 2 bold espresso bands + rounded rear)
        part(verts, 0, by + tiltF, 0.20, 0.44, 0.40, 0.22, goldHi);
        part(verts, 0, by, 0.03, 0.455, 0.415, 0.13, stripe);
        part(verts, 0, by - tiltF * 0.4, -0.10, 0.44, 0.40, 0.13, gold);
        part(verts, 0, by - tiltF * 0.8, -0.23, 0.455, 0.415, 0.13, stripe);
        part(verts, 0, by - tiltF, -0.34, 0.40, 0.36, 0.11, gold);
        // Authentic Minecraft Bee corner eyes (vertical rectangles wrapping outer head edges!)
        if (isAngry) {
          // Dark socket border + intense glowing crimson-red eyes + furrowed angry brows
          part(verts, 0.185, by + 0.02 + tiltF, 0.295, 0.11, 0.15, 0.06, darkLeg);
          part(verts, -0.185, by + 0.02 + tiltF, 0.295, 0.11, 0.15, 0.06, darkLeg);
          part(verts, 0.185, by + 0.015 + tiltF, 0.312, 0.085, 0.115, 0.04, tint([0.90, 0.05, 0.03]));
          part(verts, -0.185, by + 0.015 + tiltF, 0.312, 0.085, 0.115, 0.04, tint([0.90, 0.05, 0.03]));
          part(emVerts, 0.185, by + 0.015 + tiltF, 0.324, 0.065, 0.085, 0.025, [1.0, 0.08, 0.04]);
          part(emVerts, -0.185, by + 0.015 + tiltF, 0.324, 0.065, 0.085, 0.025, [1.0, 0.08, 0.04]);
          // Angry slanted brow ridges
          part(verts, 0.155, by + 0.105 + tiltF, 0.316, 0.13, 0.04, 0.03, stripe);
          part(verts, -0.155, by + 0.105 + tiltF, 0.316, 0.13, 0.04, 0.03, stripe);
        } else {
          // Dark vertical corner eyes with bright cyan-blue glint on upper-outer pixel
          part(verts, 0.185, by + 0.02, 0.295, 0.10, 0.145, 0.06, darkPupil);
          part(verts, -0.185, by + 0.02, 0.295, 0.10, 0.145, 0.06, darkPupil);
          part(verts, 0.195, by + 0.055, 0.318, 0.065, 0.065, 0.03, tint([0.10, 0.84, 0.98]));
          part(verts, -0.195, by + 0.055, 0.318, 0.065, 0.065, 0.03, tint([0.10, 0.84, 0.98]));
        }
        // Two crisp dark antennae mounted on TOP edge of forehead (projecting forward & slightly up)
        part(verts, 0.11, by + 0.215 + tiltF, 0.34, 0.035, 0.035, 0.14, darkLeg);
        part(verts, -0.11, by + 0.215 + tiltF, 0.34, 0.035, 0.035, 0.14, darkLeg);
        part(verts, 0.11, by + 0.235 + tiltF, 0.41, 0.035, 0.045, 0.04, darkLeg);
        part(verts, -0.11, by + 0.235 + tiltF, 0.41, 0.035, 0.045, 0.04, darkLeg);
        // Rear stinger nub (disappears once bee has stung!)
        if (!e.hasStung) {
          part(verts, 0, by - 0.02 - tiltF, -0.43, 0.055, 0.055, 0.12, darkLeg);
        }
        // 6 small legs tucked underneath body
        for (const lz of [0.10, -0.05, -0.20]) {
          part(verts, 0.13, by - 0.235, lz, 0.045, 0.10, 0.045, darkLeg);
          part(verts, -0.13, by - 0.235, lz, 0.045, 0.10, 0.045, darkLeg);
        }
        // Two fast-fluttering translucent-look pale wings with crisp slate trim on top!
        const flap = Math.sin(e.wingPhase || time * 38) * 0.14;
        part(verts, 0.35, by + 0.245 + flap, -0.02, 0.36, 0.024, 0.28, wingTrim, 0.12);
        part(verts, -0.35, by + 0.245 + flap, -0.02, 0.36, 0.024, 0.28, wingTrim, -0.12);
        part(verts, 0.35, by + 0.252 + flap, -0.02, 0.31, 0.026, 0.23, wingCol, 0.12);
        part(verts, -0.35, by + 0.252 + flap, -0.02, 0.31, 0.026, 0.23, wingCol, -0.12);
      } else {
        const legSwing = Math.sin(e.phase) * 0.18 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt;
        const coat = tint([0.62, 0.40, 0.23]);
        const coatDark = tint([0.48, 0.30, 0.17]);
        const cream = tint([0.90, 0.84, 0.74]);
        const antler = tint([0.84, 0.78, 0.66]);
        const hoof = tint([0.16, 0.14, 0.13]);
        const by = 0.80 + walkBob;
        const hy = 1.26 + walkBob * 1.15;
        part(verts, 0, by, 0, 0.46, 0.44, 0.98, coat);
        part(verts, 0, by - 0.19, 0, 0.38, 0.12, 0.82, cream);
        part(verts, 0.235, by + 0.08, -0.10, 0.025, 0.08, 0.10, cream);
        part(verts, -0.235, by + 0.08, -0.10, 0.025, 0.08, 0.10, cream);
        part(verts, 0.235, by + 0.04, -0.28, 0.025, 0.07, 0.08, cream);
        part(verts, -0.235, by + 0.04, -0.28, 0.025, 0.07, 0.08, cream);
        part(verts, 0, by + 0.08, -0.53, 0.13, 0.18, 0.12, cream);
        part(verts, 0, by + 0.26, 0.40, 0.22, 0.38, 0.24, coat);
        part(verts, 0, by + 0.24, 0.51, 0.14, 0.28, 0.05, cream);
        part(verts, 0, hy, 0.52, 0.28, 0.26, 0.34, coat);
        part(verts, 0, hy - 0.05, 0.74, 0.18, 0.15, 0.18, coatDark);
        part(verts, 0, hy - 0.03, 0.835, 0.10, 0.07, 0.045, darkPupil);
        part(verts, 0.12, hy + 0.035, 0.675, 0.072, 0.068, 0.068, darkPupil);
        part(verts, -0.12, hy + 0.035, 0.675, 0.072, 0.068, 0.068, darkPupil);
        part(verts, 0.142, hy + 0.05, 0.692, 0.035, 0.032, 0.035, whiteEye);
        part(verts, -0.142, hy + 0.05, 0.692, 0.035, 0.032, 0.035, whiteEye);
        part(verts, 0.18, hy + 0.14, 0.44, 0.10, 0.14, 0.07, coatDark);
        part(verts, -0.18, hy + 0.14, 0.44, 0.10, 0.14, 0.07, coatDark);
        part(verts, 0.18, hy + 0.13, 0.47, 0.06, 0.09, 0.03, cream);
        part(verts, -0.18, hy + 0.13, 0.47, 0.06, 0.09, 0.03, cream);
        part(verts, 0.10, hy + 0.20, 0.50, 0.045, 0.16, 0.045, antler);
        part(verts, -0.10, hy + 0.20, 0.50, 0.045, 0.16, 0.045, antler);
        part(verts, 0.19, hy + 0.30, 0.51, 0.18, 0.045, 0.045, antler);
        part(verts, -0.19, hy + 0.30, 0.51, 0.18, 0.045, 0.045, antler);
        part(verts, 0.27, hy + 0.39, 0.52, 0.04, 0.16, 0.04, antler);
        part(verts, -0.27, hy + 0.39, 0.52, 0.04, 0.16, 0.04, antler);
        part(verts, 0.16, hy + 0.38, 0.56, 0.038, 0.13, 0.038, antler);
        part(verts, -0.16, hy + 0.38, 0.56, 0.038, 0.13, 0.038, antler);
        const legs = [[0.15, 0.32 + legSwing, liftA], [-0.15, 0.32 - legSwing, liftB], [0.15, -0.32 - legSwing, liftB], [-0.15, -0.32 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.32 + lf, lz, 0.11, 0.50, 0.11, coatDark);
          part(verts, lx, 0.045 + lf, lz, 0.12, 0.09, 0.12, hoof);
        }
      }
    }

    // Authentic Minecraft Third-Person Character Model (Back & Front modes!)
    // Articulated walking limbs, true crouch/sneak shrink & lean, saddled horse/boat riding pose, 3D Armor & Held Items!
    if (thirdPerson) {
      const isRiding = Boolean(ridingHorse);
      const isBoat = ridingHorse?.kind === 'boat';
      const crouchFrac = isRiding ? 0 : Math.min(1, crouchOffset / 0.35);
      // Keep boots firmly planted on the ground while crouching (compensating for lowered eye height)!
      const fy = isBoat
        ? (playerPos[1] - 1.28)
        : (isRiding ? (playerPos[1] - 1.62 - 0.42) : (playerPos[1] - (1.62 - crouchOffset)));
      const pfx = Math.sin(playerYaw), pfz = Math.cos(playerYaw);
      const prx = Math.cos(playerYaw), prz = -Math.sin(playerYaw);
      const stride = isRiding ? 0 : Math.min(1.0, moveSpeed / 4.2);
      const limbSwing = Math.sin(walkBob) * 0.22 * stride;
      const legLiftL = Math.max(0, Math.sin(walkBob)) * 0.055 * stride;
      const legLiftR = Math.max(0, -Math.sin(walkBob)) * 0.055 * stride;
      const gallopBob = isRiding ? Math.abs(Math.sin(ridingHorse.phase || 0)) * 0.045 * (ridingHorse.moving ? 1 : 0) : 0;
      const bodyBob = isRiding ? gallopBob : (Math.abs(Math.sin(walkBob)) * 0.038 * stride);
      const punch = Math.sin(swingProg * Math.PI);

      // Vertical & forward posture offsets for crouching vs riding a saddled horse!
      const yShift = isRiding ? 0.62 : (-crouchFrac * 0.34);
      const leanFwd = isRiding ? 0.02 : (crouchFrac * 0.14);
      const legSpread = isRiding ? 0.39 : 0.125;
      const legY = isRiding ? (0.98 + gallopBob) : (0.42 - crouchFrac * 0.10);
      const legH = isRiding ? 0.42 : (0.50 - crouchFrac * 0.12);
      const legFwd = isRiding ? 0.02 : (-crouchFrac * 0.07);
      const bootY = isRiding ? (0.66 + gallopBob) : 0.10;
      const bootFwd = isRiding ? -0.05 : 0.015;

      const pPart = (arr, right, up, fwd, sx, sy, sz, col, yawOff = 0) => {
        pushBox(arr, playerPos[0] + prx * right + pfx * fwd, fy + up, playerPos[2] + prz * right + pfz * fwd, sx, sy, sz, playerYaw + yawOff, col);
      };

      const armorTierColor = (piece) => {
        if (!piece) return null;
        const def = ITEMS[piece.id];
        if (!def) return null;
        return {
          main: hexToRgb(def.color),
          trim: hexToRgb(def.accent),
          glint: isItemEnchanted(piece) ? parseColorToRgb(getEnchantGlintColor(piece.id)) : null,
        };
      };
      const helmCol = armorTierColor(armor?.helmet);
      const chestCol = armorTierColor(armor?.chestplate);
      const legsCol = armorTierColor(armor?.leggings);
      const bootsCol = armorTierColor(armor?.boots);
      const hy = 1.56 + bodyBob + yShift;

      if (!isInvisible) {
        const skin = [0.87, 0.70, 0.56];
        const hair = [0.24, 0.16, 0.10];
        const hairHi = [0.32, 0.22, 0.14];
        const shirt = [0.12, 0.54, 0.62];
        const shirtShade = [0.09, 0.44, 0.52];
        const pants = [0.22, 0.24, 0.48];
        const boots = [0.26, 0.24, 0.25];

        // Head + Full Wrapped Back/Side Minecraft Hair + Expressive Face
        pPart(verts, 0, hy, leanFwd * 1.15, 0.46, 0.46, 0.46, skin);
        pPart(verts, 0, hy + 0.185, leanFwd * 1.15 - 0.01, 0.48, 0.12, 0.48, hair);
        pPart(verts, 0, hy + 0.02, leanFwd * 1.15 - 0.22, 0.475, 0.34, 0.06, hair);
        pPart(verts, 0, hy - 0.10, leanFwd * 1.15 - 0.222, 0.36, 0.11, 0.055, hairHi);
        pPart(verts, 0.225, hy + 0.06, leanFwd * 1.15 - 0.04, 0.045, 0.22, 0.36, hair);
        pPart(verts, -0.225, hy + 0.06, leanFwd * 1.15 - 0.04, 0.045, 0.22, 0.36, hair);
        pPart(verts, 0.105, hy + 0.02, leanFwd * 1.15 + 0.234, 0.095, 0.065, 0.024, [0.97, 0.97, 0.98]);
        pPart(verts, -0.105, hy + 0.02, leanFwd * 1.15 + 0.234, 0.095, 0.065, 0.024, [0.97, 0.97, 0.98]);
        pPart(verts, 0.095, hy + 0.02, leanFwd * 1.15 + 0.244, 0.048, 0.052, 0.02, [0.16, 0.38, 0.68]);
        pPart(verts, -0.095, hy + 0.02, leanFwd * 1.15 + 0.244, 0.048, 0.052, 0.02, [0.16, 0.38, 0.68]);
        pPart(verts, 0, hy - 0.11, leanFwd * 1.15 + 0.234, 0.14, 0.042, 0.02, [0.58, 0.36, 0.28]);

        // Classic Minecraft Steve Torso + Collar + Belt + Brass Buckle (leans forward when crouching!)
        pPart(verts, 0, 1.01 + bodyBob + yShift, leanFwd * 0.75, 0.48, 0.64 - crouchFrac * 0.08, 0.26 + crouchFrac * 0.04, shirt);
        pPart(verts, 0, 1.31 + bodyBob + yShift, leanFwd - 0.01, 0.32, 0.06, 0.27, shirtShade);
        pPart(verts, 0, 0.72 + bodyBob + yShift, leanFwd * 0.25, 0.50, 0.08, 0.28, [0.24, 0.17, 0.12]);
        pPart(verts, 0, 0.72 + bodyBob + yShift, leanFwd * 0.25 + 0.145, 0.12, 0.075, 0.02, [0.92, 0.76, 0.26]);

        // Left Arm (reaches forward to hold reins when riding, or raises Shield when blocking!)
        const reinFwd = isRiding ? 0.24 : 0;
        const lArmFwd = shieldBlocking ? (0.26 + leanFwd) : (-limbSwing * 1.15 + leanFwd + reinFwd);
        const lArmUp = (shieldBlocking ? 0.14 : (isRiding ? 0.06 : 0)) + yShift;
        pPart(verts, -0.34, 1.18 + bodyBob + lArmUp * 0.4 + yShift * 0.6, shieldBlocking ? (0.12 + leanFwd) : (-limbSwing * 0.7 + leanFwd + reinFwd * 0.5), 0.20, 0.26, 0.21, shirt);
        pPart(verts, -0.34, 0.88 + bodyBob + lArmUp, lArmFwd, 0.185, 0.36, 0.19, skin);

        // Right Arm
        const rArmFwd = limbSwing * 1.05 + punch * 0.38 + leanFwd + reinFwd;
        const rArmUp = punch * 0.18 + (isRiding ? 0.06 : 0) + yShift;
        pPart(verts, 0.34, 1.18 + bodyBob + rArmUp * 0.3 + yShift * 0.7, rArmFwd * 0.6, 0.20, 0.26, 0.21, shirt);
        pPart(verts, 0.34, 0.88 + bodyBob + rArmUp, rArmFwd, 0.185, 0.36, 0.19, skin);

        // Articulated Legs + Sturdy Boots (bent when crouching, straddling saddle when riding!)
        pPart(verts, -legSpread, legY + legLiftL, limbSwing + legFwd, 0.21, legH, 0.22, pants);
        pPart(verts, legSpread, legY + legLiftR, -limbSwing + legFwd, 0.21, legH, 0.22, pants);
        pPart(verts, -legSpread, bootY + legLiftL, limbSwing + bootFwd, 0.215, 0.18, 0.24, boots);
        pPart(verts, legSpread, bootY + legLiftR, -limbSwing + bootFwd, 0.215, 0.18, 0.24, boots);
      } else {
        pPart(emVerts, Math.sin(time * 3) * 0.28, 1.2 + yShift + Math.cos(time * 2.5) * 0.2, Math.cos(time * 3) * 0.28, 0.07, 0.07, 0.07, [0.78, 0.88, 1.0]);
      }

      // 3D Equipped Armor Plates (+ Flowing Glint Highlights for Enchanted Armor!)
      const gWave = Math.sin(time * 3.8) * 0.14;
      if (helmCol) {
        pPart(verts, 0, hy + 0.21, leanFwd * 1.15, 0.53, 0.13, 0.53, helmCol.main);
        pPart(verts, 0, hy + 0.04, leanFwd * 1.15 - 0.255, 0.53, 0.38, 0.06, helmCol.main);
        pPart(verts, 0.255, hy + 0.05, leanFwd * 1.15, 0.06, 0.36, 0.53, helmCol.trim);
        pPart(verts, -0.255, hy + 0.05, leanFwd * 1.15, 0.06, 0.36, 0.53, helmCol.trim);
        pPart(verts, 0, hy + 0.12, leanFwd * 1.15 + 0.255, 0.53, 0.14, 0.06, helmCol.trim);
        if (helmCol.glint) pPart(emVerts, gWave * 0.5, hy + 0.24, leanFwd * 1.15, 0.56, 0.035, 0.56, helmCol.glint);
      }
      if (chestCol) {
        const rArmFwd = limbSwing * 1.05 + punch * 0.38 + leanFwd;
        pPart(verts, 0, 1.03 + bodyBob + yShift, leanFwd * 0.75, 0.55, 0.64 - crouchFrac * 0.08, 0.33, chestCol.main);
        pPart(verts, 0, 1.03 + bodyBob + yShift, leanFwd * 0.75 - 0.165, 0.44, 0.48 - crouchFrac * 0.06, 0.03, chestCol.trim);
        pPart(verts, -0.35, 1.21 + bodyBob + yShift, -limbSwing * 0.65 + leanFwd, 0.25, 0.26, 0.26, chestCol.trim);
        pPart(verts, 0.35, 1.21 + bodyBob + yShift + punch * 0.08, rArmFwd * 0.6, 0.25, 0.26, 0.26, chestCol.trim);
        if (chestCol.glint) pPart(emVerts, 0, 1.03 + bodyBob + yShift + gWave, leanFwd * 0.75, 0.58, 0.06, 0.36, chestCol.glint);
      }
      if (legsCol) {
        pPart(verts, 0, 0.70 + bodyBob + yShift, leanFwd * 0.25, 0.53, 0.14, 0.31, legsCol.trim);
        pPart(verts, -legSpread, legY + 0.03 + legLiftL, limbSwing + legFwd, 0.25, legH - 0.04, 0.26, legsCol.main);
        pPart(verts, legSpread, legY + 0.03 + legLiftR, -limbSwing + legFwd, 0.25, legH - 0.04, 0.26, legsCol.main);
        if (legsCol.glint) pPart(emVerts, 0, 0.70 + bodyBob + yShift, leanFwd * 0.25, 0.56, 0.035, 0.34, legsCol.glint);
      }
      if (bootsCol) {
        pPart(verts, -legSpread, bootY + 0.01 + legLiftL, limbSwing + bootFwd, 0.255, 0.22, 0.28, bootsCol.main);
        pPart(verts, legSpread, bootY + 0.01 + legLiftR, -limbSwing + bootFwd, 0.255, 0.22, 0.28, bootsCol.main);
        if (bootsCol.glint) {
          pPart(emVerts, -legSpread, bootY + 0.08 + legLiftL, limbSwing + bootFwd, 0.275, 0.03, 0.30, bootsCol.glint);
          pPart(emVerts, legSpread, bootY + 0.08 + legLiftR, -limbSwing + bootFwd, 0.275, 0.03, 0.30, bootsCol.glint);
        }
      }

      // Unified 3D Avatar Hand Renderer: 100% identical detail & lighting in BOTH Right Hand (+1) and Left Hand (-1)!
      const renderAvatarHand = (side, item) => {
        if (!item) return;
        const s = side < 0 ? -1 : 1;
        const hDef = getDef(item.id);
        if (!hDef) return;
        const glint = (isItemEnchanted(item) || item.id === ITEM.ENCHANTED_BOOK)
          ? parseColorToRgb(getEnchantGlintColor(item.id)) : null;
        const hx = 0.37 * s;
        const hyH = 0.78 + bodyBob + (s > 0 ? punch * 0.22 : 0) + yShift;
        const hzH = 0.22 + limbSwing * 1.1 * s + (s > 0 ? punch * 0.46 : 0) + leanFwd;

        if (isShieldItem(item.id)) {
          const bodyCol = hexToRgb(hDef.color);
          const rimCol = hexToRgb(hDef.accent);
          const bossCol = rimCol.map((v) => Math.min(1, v * 1.12));
          const sx = (shieldBlocking ? 0.18 : 0.45) * s;
          const sy = (shieldBlocking ? (1.06 + bodyBob) : (0.90 + bodyBob)) + yShift;
          const sz = (shieldBlocking ? 0.34 : (0.06 + limbSwing * 0.9 * s)) + leanFwd;
          const syaw = (shieldBlocking ? -0.18 : 1.18) * s;
          pPart(verts, sx, sy, sz, 0.44, 0.68, 0.06, bodyCol, syaw);
          pPart(verts, sx, sy, sz, 0.48, 0.72, 0.04, rimCol, syaw);
          pPart(verts, sx, sy, sz + (shieldBlocking ? 0.04 : 0), 0.16, 0.18, 0.075, bossCol, syaw);
          if (glint) pPart(emVerts, sx, sy + gWave, sz, 0.50, 0.06, 0.08, glint, syaw);
        } else if (hDef.id === B.LANTERN) {
          pPart(verts, hx, hyH + 0.06, lzSafe(hzH, 0.10), 0.18, 0.04, 0.18, [0.22, 0.25, 0.30]);
          pPart(verts, hx, hyH + 0.24, lzSafe(hzH, 0.10), 0.16, 0.04, 0.16, [0.22, 0.25, 0.30]);
          pPart(emVerts, hx, hyH + 0.15, lzSafe(hzH, 0.10), 0.12, 0.15, 0.12, [1.0, 0.72, 0.20]);
          pPart(verts, hx, hyH + 0.29, lzSafe(hzH, 0.10), 0.08, 0.06, 0.03, [0.32, 0.36, 0.42]);
        } else if (isTorchBlock(hDef.id)) {
          pPart(verts, hx, hyH + 0.12, hzH + 0.06, 0.07, 0.36, 0.07, [0.55, 0.36, 0.18]);
          pPart(verts, hx, hyH + 0.28, hzH + 0.06, 0.08, 0.05, 0.08, [0.22, 0.15, 0.10]);
          pPart(emVerts, hx, hyH + 0.34, hzH + 0.06, 0.10, 0.11, 0.10, [1.0, 0.62, 0.14]);
          pPart(emVerts, hx, hyH + 0.36, hzH + 0.06, 0.055, 0.065, 0.055, [1.0, 0.95, 0.70]);
        } else if (isBedBlock(hDef.id)) {
          pPart(verts, hx, hyH + 0.05, hzH + 0.08, 0.18, 0.08, 0.32, [0.56, 0.38, 0.20], 0.35 * s);
          pPart(verts, hx, hyH + 0.11, hzH + 0.12, 0.18, 0.06, 0.21, [0.82, 0.16, 0.18], 0.35 * s);
          pPart(verts, hx, hyH + 0.11, hzH - 0.03, 0.18, 0.07, 0.10, [0.96, 0.95, 0.93], 0.35 * s);
        } else if (hDef.isBlock) {
          const bc = this._blockApproxColor(item.id);
          pPart(verts, hx, hyH + 0.05, hzH + 0.08, 0.22, 0.22, 0.22, bc, 0.4 * s);
        } else if (hDef.toolType === 'bow') {
          const activeDraw = bowDrawing && ((s > 0 && bowHand === 'main') || (s < 0 && bowHand === 'offhand')) ? bowCharge : 0;
          const pull = activeDraw * 0.14;
          pPart(verts, hx, hyH + 0.16, hzH + 0.18, 0.045, 0.42, 0.055, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH + 0.39, hzH + 0.12 - pull * 0.3, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH - 0.07, hzH + 0.12 - pull * 0.3, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH + 0.16, hzH + 0.06 - pull, 0.016, 0.60, 0.016, [0.92, 0.90, 0.86]);
          pPart(verts, hx, hyH + 0.16, hzH + 0.16 - pull, 0.025, 0.025, 0.42, [0.64, 0.44, 0.24]);
          if (activeDraw >= 0.95) pPart(emVerts, hx, hyH + 0.16, hzH + 0.36 - pull, 0.05, 0.05, 0.08, [1.0, 0.92, 0.48]);
          if (glint) pPart(emVerts, hx, hyH + 0.16 + gWave, hzH + 0.18, 0.065, 0.16, 0.075, glint);
        } else if (hDef.toolType === 'crossbow') {
          pPart(verts, hx, hyH + 0.14, hzH + 0.22, 0.07, 0.08, 0.44, [0.50, 0.32, 0.16]);
          pPart(verts, hx, hyH + 0.16, hzH + 0.38, 0.44, 0.055, 0.065, [0.68, 0.74, 0.80]);
          if (crossbowLoaded) pPart(emVerts, hx, hyH + 0.19, hzH + 0.32, 0.04, 0.04, 0.38, [0.55, 0.96, 1.0]);
          if (glint) pPart(emVerts, hx, hyH + 0.16, hzH + 0.38, 0.46, 0.075, 0.085, glint);
        } else if (hDef.toolType === 'shears') {
          pPart(verts, hx, hyH + 0.14, hzH + 0.16, 0.16, 0.06, 0.26, [0.80, 0.84, 0.88]);
          pPart(verts, hx, hyH + 0.10, hzH + 0.06, 0.18, 0.07, 0.12, [0.46, 0.48, 0.52]);
        } else if (hDef.special === 'flint_steel') {
          pPart(verts, hx, hyH + 0.12, hzH + 0.12, 0.14, 0.14, 0.08, [0.74, 0.78, 0.82]);
          pPart(emVerts, hx, hyH + 0.18, hzH + 0.16, 0.06, 0.06, 0.06, [1.0, 0.62, 0.18]);
        } else if (hDef.special === 'xp_bottle' || hDef.potionEffect) {
          pPart(emVerts, hx, hyH + 0.08, hzH + 0.08, 0.15, 0.19, 0.15, hexToRgb(hDef.color));
          pPart(verts, hx, hyH + 0.20, hzH + 0.08, 0.08, 0.07, 0.08, [0.82, 0.90, 0.96]);
        } else if (item.id === ITEM.ENCHANTED_BOOK) {
          pPart(verts, hx, hyH + 0.10, hzH + 0.12, 0.20, 0.24, 0.08, [0.54, 0.22, 0.82]);
          pPart(emVerts, hx, hyH + 0.10, hzH + 0.12, 0.22, 0.08, 0.10, [0.95, 0.78, 1.0]);
        } else if (hDef.toolType) {
          const tc = hexToRgb(hDef.color);
          const ac = hexToRgb(hDef.accent || hDef.color);
          pPart(verts, hx, hyH + 0.10, hzH + 0.12, 0.052, 0.36, 0.052, [0.46, 0.28, 0.14]);
          if (hDef.toolType === 'pickaxe') {
            pPart(verts, hx, hyH + 0.32, hzH + 0.12, 0.07, 0.08, 0.36, tc);
            pPart(verts, hx, hyH + 0.26, hzH + 0.28, 0.06, 0.10, 0.06, ac);
            pPart(verts, hx, hyH + 0.26, hzH - 0.04, 0.06, 0.10, 0.06, ac);
          } else if (hDef.toolType === 'sword') {
            pPart(verts, hx, hyH - 0.04, hzH + 0.12, 0.075, 0.075, 0.075, ac);
            pPart(verts, hx, hyH + 0.16, hzH + 0.13, 0.07, 0.055, 0.24, ac);
            pPart(verts, hx, hyH + 0.42, hzH + 0.14, 0.042, 0.46, 0.095, tc);
            pPart(verts, hx, hyH + 0.67, hzH + 0.14, 0.032, 0.10, 0.06, tc);
          } else if (hDef.toolType === 'hoe') {
            pPart(verts, hx, hyH + 0.32, hzH + 0.22, 0.055, 0.075, 0.24, tc);
          } else {
            pPart(verts, hx, hyH + 0.30, hzH + 0.15, 0.065, 0.18, 0.18, tc);
          }
          if (glint) pPart(emVerts, hx, hyH + 0.34 + gWave * 0.5, hzH + 0.14, 0.085, 0.14, 0.14, glint);
        } else {
          const ic = hDef.color ? hexToRgb(hDef.color) : [0.85, 0.82, 0.72];
          const ac = hDef.accent ? hexToRgb(hDef.accent) : [0.55, 0.52, 0.48];
          pPart(verts, hx, hyH + 0.08, hzH + 0.12, 0.16, 0.16, 0.08, ic, 0.3 * s);
          pPart(verts, hx, hyH + 0.02, hzH + 0.14, 0.10, 0.08, 0.06, ac, 0.3 * s);
          if (glint) pPart(emVerts, hx, hyH + 0.08, hzH + 0.12, 0.18, 0.05, 0.10, glint, 0.3 * s);
        }
      };
      const lzSafe = (base, off) => base + off;
      renderAvatarHand(-1, offhandItem);
      renderAvatarHand(+1, heldItem);
    }

    this._dynBuf = verts.buf;
    this._emBuf = emVerts.buf;
    if (verts.len === 0 && emVerts.len === 0) return;

    gl.useProgram(this.progSolid.program);
    const su = this.progSolid.u;
    gl.uniformMatrix4fv(su.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(su.uModel, false, this._mIdent);
    gl.uniform3fv(su.uSunDir, sky.lightDir);
    gl.uniform3fv(su.uSunColor, [sky.sunColor[0] * sky.sunIntensity, sky.sunColor[1] * sky.sunIntensity, sky.sunColor[2] * sky.sunIntensity]);
    const amb = 0.28 + 0.42 * sky.dayFactor;
    gl.uniform3fv(su.uAmbient, [amb, amb * 1.03, amb * 1.10]);
    gl.uniform3fv(su.uSkyHorizon, sky.skyHorizon);
    gl.uniform3fv(su.uCamPos, camPos || playerPos);
    gl.uniform1f(su.uFogStart, fogStart ?? 40.0);
    gl.uniform1f(su.uFogEnd, fogEnd ?? 110.0);
    gl.uniform1f(su.uAlpha, 1.0);
    if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, [1.0, 1.0, 1.0]);
    if (su.uMatParams) gl.uniform4fv(su.uMatParams, [0.0, 0.85, 0.0, 0.0]);
    if (su.uNightVision) gl.uniform1f(su.uNightVision, nightVision);
    if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, 0.0);
    if (su.uGlintColor) gl.uniform3fv(su.uGlintColor, [0.75, 0.52, 0.99]);
    if (su.uTime) gl.uniform1f(su.uTime, time);
    gl.bindVertexArray(this.dynVao);

    if (verts.len > 0) {
      gl.uniform1f(su.uRimPower, 0.26);
      gl.uniform1f(su.uEmissive, 0.0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts.buf.subarray(0, verts.len), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, verts.len / 9);
    }
    if (emVerts.len > 0) {
      gl.uniform1f(su.uRimPower, 0.0);
      gl.uniform1f(su.uEmissive, 1.85);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.bufferData(gl.ARRAY_BUFFER, emVerts.buf.subarray(0, emVerts.len), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, emVerts.len / 9);
    }
    gl.bindVertexArray(null);
  }

  _renderTargetOutline(viewProj, hit, breakProgress) {
    const gl = this.gl;
    const bh = hit.boxHeight || (isBedBlock(hit.id) ? 0.5625 : (hit.id === B.CAMPFIRE ? 0.4375 : 1.0));
    let model = M4.translate(M4.create(), M4.identity(M4.create()), hit.x + 0.5, hit.y + bh * 0.5, hit.z + 0.5);
    if (bh !== 1.0) model = M4.scale(model, model, 1.0, bh, 1.0);

    gl.useProgram(this.progSolid.program);
    const su = this.progSolid.u;
    gl.uniformMatrix4fv(su.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(su.uModel, false, model);
    gl.uniform3fv(su.uSunDir, [0, 1, 0]);
    gl.uniform3fv(su.uSunColor, [0, 0, 0]);
    gl.uniform3fv(su.uAmbient, [0.95, 0.92, 0.85]);
    gl.uniform3fv(su.uSkyHorizon, [1, 1, 1]);
    gl.uniform3fv(su.uCamPos, [0, 0, 0]);
    gl.uniform1f(su.uFogStart, 9000.0);
    gl.uniform1f(su.uFogEnd, 9999.0);
    gl.uniform1f(su.uRimPower, 0.0);
    gl.uniform1f(su.uEmissive, 0.25);
    gl.uniform1f(su.uAlpha, 0.72);
    if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, [1.0, 1.0, 1.0]);
    if (su.uMatParams) gl.uniform4fv(su.uMatParams, [0.0, 0.85, 0.0, 0.0]);
    if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, 0.0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.wireVao);
    gl.drawArrays(gl.LINES, 0, 24);

    // Authentic 10-Stage Progressive Minecraft Block-Cracking Fracture Overlay!
    if (breakProgress > 0.01) {
      const stage = Math.min(9, Math.max(0, Math.floor(breakProgress * 10)));
      const mCrack = M4.scale(M4.create(), model, 1.006, 1.006, 1.006);
      gl.useProgram(this.progCrack.program);
      const cu = this.progCrack.u;
      gl.uniformMatrix4fv(cu.uViewProj, false, viewProj);
      gl.uniformMatrix4fv(cu.uModel, false, mCrack);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
      gl.uniform1i(cu.uAlbedoTex, 0);
      gl.uniform1f(cu.uLayer, TEX.CRACK_0 + stage);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.crackVao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  computeViewmodelTransform(itemId, side = 1, state = {}) {
    const spec = getViewmodelSpec(itemId);
    const s = side < 0 ? -1 : 1;
    const sw = s > 0 ? Math.sin((state.swingProg || 0) * Math.PI) : 0;
    const walkBob = state.walkBob || 0;
    const crouchOffset = state.crouchOffset || 0;
    const time = state.time || 0;
    const bobX = Math.cos(walkBob) * 0.028;
    const bobY = Math.abs(Math.sin(walkBob)) * 0.032 + crouchOffset * 0.14;
    const blocking = Boolean(state.shieldBlocking && spec.category === 'SHIELD');
    const bowActive = Boolean(
      spec.meshType === 'bow' &&
      state.bowDrawing &&
      ((s > 0 && state.bowHand === 'main') || (s < 0 && state.bowHand === 'offhand'))
    );
    const bowChg = bowActive ? Math.max(0, Math.min(1, state.bowCharge || 0)) : 0;
    const xbowActive = Boolean(
      spec.meshType === 'crossbow' &&
      state.crossbowDrawing &&
      ((s > 0 && state.crossbowHand === 'main') || (s < 0 && state.crossbowHand === 'offhand'))
    );
    const xbowChg = xbowActive ? Math.max(0, Math.min(1, state.crossbowCharge || 0)) : 0;
    const triActive = Boolean(
      spec.meshType === 'trident' &&
      state.tridentDrawing &&
      ((s > 0 && state.tridentHand === 'main') || (s < 0 && state.tridentHand === 'offhand'))
    );
    const triChg = triActive ? Math.max(0, Math.min(1, state.tridentCharge || 0)) : 0;
    const eatState = state.eating;
    const eatActive = Boolean(
      eatState &&
      ((s > 0 && eatState.hand === 'main') || (s < 0 && eatState.hand === 'offhand'))
    );

    let off = blocking && spec.blockOffset ? spec.blockOffset : spec.offset;
    let rot = blocking && spec.blockRotation ? spec.blockRotation : spec.rotation;
    let bobScale = blocking ? 0.38 : 1.0;

    if (bowActive && spec.drawOffset && spec.drawRotation) {
      const ease = Math.min(1, bowChg * 1.18);
      off = [
        spec.offset[0] + (spec.drawOffset[0] - spec.offset[0]) * ease,
        spec.offset[1] + (spec.drawOffset[1] - spec.offset[1]) * ease,
        spec.offset[2] + (spec.drawOffset[2] - spec.offset[2]) * ease,
      ];
      rot = [
        spec.rotation[0] + (spec.drawRotation[0] - spec.rotation[0]) * ease,
        spec.rotation[1] + (spec.drawRotation[1] - spec.rotation[1]) * ease,
        spec.rotation[2] + (spec.drawRotation[2] - spec.rotation[2]) * ease,
      ];
      bobScale = 0.25;
    } else if (xbowActive && spec.drawOffset && spec.drawRotation) {
      const ease = Math.min(1, xbowChg * 1.15);
      off = [
        spec.offset[0] + (spec.drawOffset[0] - spec.offset[0]) * ease,
        spec.offset[1] + (spec.drawOffset[1] - spec.offset[1]) * ease,
        spec.offset[2] + (spec.drawOffset[2] - spec.offset[2]) * ease,
      ];
      rot = [
        spec.rotation[0] + (spec.drawRotation[0] - spec.rotation[0]) * ease,
        spec.rotation[1] + (spec.drawRotation[1] - spec.rotation[1]) * ease,
        spec.rotation[2] + (spec.drawRotation[2] - spec.rotation[2]) * ease,
      ];
      bobScale = 0.25;
    } else if (triActive && spec.drawOffset && spec.drawRotation) {
      const ease = Math.min(1, triChg * 1.25);
      off = [
        spec.offset[0] + (spec.drawOffset[0] - spec.offset[0]) * ease,
        spec.offset[1] + (spec.drawOffset[1] - spec.offset[1]) * ease,
        spec.offset[2] + (spec.drawOffset[2] - spec.offset[2]) * ease,
      ];
      rot = [
        spec.rotation[0] + (spec.drawRotation[0] - spec.rotation[0]) * ease,
        spec.rotation[1] + (spec.drawRotation[1] - spec.rotation[1]) * ease,
        spec.rotation[2] + (spec.drawRotation[2] - spec.rotation[2]) * ease,
      ];
      bobScale = 0.22;
    }

    // Subtle full-draw tension micro-tremor when bow/crossbow/trident is fully charged
    const tremorAmt = (bowActive && bowChg >= 0.92) ? 0.0045 * ((bowChg - 0.92) / 0.08 + 0.35)
      : ((xbowActive && xbowChg >= 0.92) || (triActive && triChg >= 0.92)) ? 0.0035 : 0;
    const tremorX = tremorAmt ? Math.sin(time * 56.0) * tremorAmt : 0;
    const tremorY = tremorAmt ? Math.cos(time * 64.0) * tremorAmt * 0.85 : 0;

    let tx, ty, tz, rx, ry, rz;
    if (eatActive) {
      // Rhythmic Hold-to-Eat / Drink viewmodel motion toward center mouth (R/L hand parity!)
      const eatT = eatState.timer || 0;
      const munchY = Math.sin(eatT * 26.0) * 0.048;
      const munchX = Math.cos(eatT * 13.0) * 0.018;
      tx = (0.18 + munchX) * s;
      ty = -0.22 + munchY;
      tz = -0.66;
      rx = -0.18 + munchY * 2.2;
      ry = (-0.52 + munchX * 1.4) * s;
      rz = (0.34 + munchY * 1.5) * s;
    } else if (spec.category === 'BLOCK' || spec.category === 'BED') {
      tx = (off[0] + bobX * bobScale - sw * 0.24) * s;
      ty = off[1] - bobY * bobScale + sw * 0.12;
      tz = off[2] - sw * 0.22;
      ry = (rot[1] - sw * 0.45) * s;
      rz = rot[2] * s;
      rx = rot[0] + sw * 0.72;
    } else if (spec.meshType === 'bow') {
      tx = (off[0] + bobX * bobScale + tremorX) * s;
      ty = off[1] - bobY * bobScale + tremorY + (bowActive ? 0 : sw * 0.08);
      tz = off[2] - (bowActive ? bowChg * 0.04 : sw * 0.12);
      ry = rot[1] * s;
      rz = rot[2] * s;
      rx = rot[0] + (bowActive ? bowChg * 0.05 : 0);
    } else if (spec.meshType === 'crossbow') {
      tx = (off[0] + bobX * bobScale + tremorX) * s;
      ty = off[1] - bobY * bobScale + tremorY + (xbowActive ? 0 : sw * 0.08);
      tz = off[2] - (xbowActive ? xbowChg * 0.03 : sw * 0.14);
      ry = rot[1] * s;
      rz = rot[2] * s;
      rx = rot[0] + (xbowActive ? xbowChg * 0.04 : 0);
    } else if (spec.meshType === 'trident') {
      const riptideSpin = (state.riptideTimer || 0) > 0 ? time * 24.0 : 0;
      tx = (off[0] + bobX * bobScale + tremorX - (triActive ? 0 : sw * 0.24)) * s;
      ty = off[1] - bobY * bobScale + tremorY + (triActive ? 0 : sw * 0.12);
      tz = off[2] - (triActive ? 0 : sw * 0.22);
      ry = (rot[1] - (triActive ? 0 : sw * 0.28)) * s;
      rz = (rot[2] + riptideSpin) * s;
      rx = rot[0] - (triActive ? 0 : sw * 0.65);
    } else if (spec.category === 'SHIELD') {
      tx = (off[0] + bobX * bobScale) * s;
      ty = off[1] - bobY * bobScale;
      tz = off[2];
      ry = rot[1] * s;
      rz = rot[2] * s;
      rx = rot[0];
    } else {
      tx = (off[0] + bobX * bobScale - sw * 0.28) * s;
      ty = off[1] - bobY * bobScale + sw * 0.14;
      tz = off[2] - sw * 0.25;
      ry = (rot[1] - sw * 0.35) * s;
      rz = (rot[2] + sw * 0.45) * s;
      rx = rot[0] - sw * 0.85;
    }

    // Strictly positive scale guarantees preserved face winding & non-inverted normals on BOTH hands!
    const sx = Math.abs(spec.scale[0]);
    const sy = Math.abs(spec.scale[1]);
    const sz = Math.abs(spec.scale[2]);
    let model = M4.identity(M4.create());
    model = M4.translate(model, model, tx, ty, tz);
    model = M4.rotateY(model, model, ry);
    model = M4.rotateZ(model, model, rz);
    model = M4.rotateX(model, model, rx);
    model = M4.scale(model, model, sx, sy, sz);

    const matrixDet =
      model[0] * (model[5] * model[10] - model[6] * model[9]) -
      model[4] * (model[1] * model[10] - model[2] * model[9]) +
      model[8] * (model[1] * model[6] - model[2] * model[5]);

    return {
      spec,
      side: s,
      model,
      matrixDet,
      translation: [tx, ty, tz],
      rotation: [rx, ry, rz],
      scale: [sx, sy, sz],
    };
  }

  _buildViewmodelParts(item, spec, state = {}) {
    const def = item ? getDef(item.id) : null;
    const hexToRgb = (hex) => {
      const n = parseInt((hex || '#d8dee9').slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };
    const time = state.time || 0;
    const parts = [];
    const glows = [];
    const mt = spec.meshType;

    // Material presets: [metallic, roughness, grainType(1=wood,2=stone,3=metal,4=crystal,5=fabric), bevelStrength]
    const MAT_WOOD = [0.05, 0.78, 1, 1.0];
    const MAT_STONE = [0.16, 0.74, 2, 1.0];
    const MAT_IRON = [0.80, 0.28, 3, 1.0];
    const MAT_DARK_IRON = [0.42, 0.48, 3, 0.85];
    const MAT_GOLD = [0.92, 0.16, 3, 1.0];
    const MAT_CRYSTAL = [0.64, 0.14, 4, 1.0];
    const MAT_FABRIC = [0.04, 0.86, 5, 1.0];
    const MAT_GLASS = [0.35, 0.12, 4, 0.85];
    const MAT_EMISSIVE = [0.0, 0.5, 0, 0.0];

    const getTierStyle = (d) => {
      const nm = (d?.name || '').toLowerCase();
      if (nm.includes('emerald')) {
        return {
          blade: [0.14, 0.86, 0.44], edge: [0.54, 1.00, 0.72], spine: [0.06, 0.50, 0.24],
          guard: [0.15, 0.24, 0.20], trim: [0.96, 0.80, 0.28], grip: [0.13, 0.19, 0.16],
          band: [0.94, 0.76, 0.24], gem: [0.34, 1.00, 0.58],
          mat: [0.68, 0.12, 4, 1.0], guardMat: [0.86, 0.20, 3, 1.0], em: 0.12, gemEm: 0.35,
        };
      }
      if (nm.includes('diamond')) {
        return {
          blade: [0.24, 0.88, 0.94], edge: [0.70, 0.99, 1.00], spine: [0.09, 0.56, 0.70],
          guard: [0.16, 0.40, 0.54], trim: [0.54, 0.96, 0.98], grip: [0.17, 0.15, 0.24],
          band: [0.38, 0.86, 0.94], gem: [0.58, 0.98, 1.00],
          mat: [0.62, 0.14, 4, 1.0], guardMat: [0.76, 0.24, 3, 1.0], em: 0.09, gemEm: 0.28,
        };
      }
      if (nm.includes('gold')) {
        return {
          blade: [0.98, 0.80, 0.22], edge: [1.00, 0.94, 0.58], spine: [0.74, 0.52, 0.10],
          guard: [0.92, 0.72, 0.16], trim: [1.00, 0.92, 0.46], grip: [0.46, 0.11, 0.15],
          band: [0.98, 0.80, 0.26], gem: [0.94, 0.20, 0.24],
          mat: MAT_GOLD, guardMat: MAT_GOLD, em: 0.04, gemEm: 0.18,
        };
      }
      if (nm.includes('iron')) {
        return {
          blade: [0.80, 0.85, 0.91], edge: [0.96, 0.98, 1.00], spine: [0.52, 0.58, 0.66],
          guard: [0.46, 0.52, 0.60], trim: [0.86, 0.90, 0.96], grip: [0.28, 0.18, 0.12],
          band: [0.64, 0.69, 0.76], gem: [0.78, 0.84, 0.92],
          mat: MAT_IRON, guardMat: [0.76, 0.32, 3, 1.0], em: 0.0, gemEm: 0.0,
        };
      }
      if (nm.includes('stone')) {
        return {
          blade: [0.56, 0.59, 0.63], edge: [0.74, 0.77, 0.81], spine: [0.38, 0.41, 0.46],
          guard: [0.34, 0.37, 0.42], trim: [0.54, 0.57, 0.62], grip: [0.27, 0.18, 0.10],
          band: [0.44, 0.46, 0.50], gem: [0.62, 0.66, 0.70],
          mat: MAT_STONE, guardMat: MAT_DARK_IRON, em: 0.0, gemEm: 0.0,
        };
      }
      // Wood default
      return {
        blade: [0.68, 0.48, 0.26], edge: [0.80, 0.60, 0.36], spine: [0.46, 0.30, 0.15],
        guard: [0.40, 0.26, 0.13], trim: [0.58, 0.42, 0.22], grip: [0.28, 0.17, 0.09],
        band: [0.48, 0.34, 0.18], gem: [0.64, 0.48, 0.24],
        mat: MAT_WOOD, guardMat: [0.14, 0.72, 1, 1.0], em: 0.0, gemEm: 0.0,
      };
    };

    if (mt === 'bed') {
      // Sculpted 3D Colored Bed (SINGLE BED_COLORS source of truth: solid wool blanket, folded white sheet strictly beside pillow, clean oak legs & rails!)
      const bedCol = getBedColorByItemId(item?.id);
      const blanketRgb = bedCol?.rgb || [0.84, 0.16, 0.18];
      parts.push({ pos: [0, -0.06, 0], scale: [0.34, 0.09, 0.56], col: [0.56, 0.38, 0.20], mat: MAT_WOOD });
      parts.push({ pos: [-0.155, -0.02, 0], scale: [0.032, 0.065, 0.56], col: [0.48, 0.31, 0.15], mat: MAT_WOOD });
      parts.push({ pos: [0.155, -0.02, 0], scale: [0.032, 0.065, 0.56], col: [0.48, 0.31, 0.15], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.05, -0.27], scale: [0.36, 0.20, 0.042], col: [0.46, 0.30, 0.14], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.15, -0.27], scale: [0.38, 0.032, 0.052], col: [0.58, 0.40, 0.20], mat: MAT_WOOD });
      parts.push({ pos: [0, -0.01, 0.27], scale: [0.35, 0.12, 0.038], col: [0.46, 0.30, 0.14], mat: MAT_WOOD });
      parts.push({ pos: [-0.14, -0.14, -0.24], scale: [0.052, 0.09, 0.052], col: [0.42, 0.27, 0.13], mat: MAT_WOOD });
      parts.push({ pos: [0.14, -0.14, -0.24], scale: [0.052, 0.09, 0.052], col: [0.42, 0.27, 0.13], mat: MAT_WOOD });
      parts.push({ pos: [-0.14, -0.14, 0.24], scale: [0.052, 0.09, 0.052], col: [0.42, 0.27, 0.13], mat: MAT_WOOD });
      parts.push({ pos: [0.14, -0.14, 0.24], scale: [0.052, 0.09, 0.052], col: [0.42, 0.27, 0.13], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.025, 0.07], scale: [0.33, 0.095, 0.38], col: blanketRgb, mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.038, -0.105], scale: [0.34, 0.098, 0.048], col: [0.95, 0.94, 0.92], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.052, -0.19], scale: [0.29, 0.092, 0.14], col: [0.98, 0.97, 0.96], mat: MAT_FABRIC });
    } else if (mt === 'anvil') {
      // Sculpted Stepped Forged-Iron 3D Anvil (Intact / Chipped / Damaged)
      const wear = item?.id === B.ANVIL_DAMAGED ? 0.80 : (item?.id === B.ANVIL_CHIPPED ? 0.90 : 1.0);
      const baseC = [0.26 * wear, 0.28 * wear, 0.32 * wear];
      const topC = [0.38 * wear, 0.41 * wear, 0.46 * wear];
      parts.push({ pos: [0, -0.14, 0], scale: [0.30, 0.08, 0.38], col: baseC, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, -0.07, 0], scale: [0.22, 0.06, 0.28], col: baseC, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.00, 0], scale: [0.13, 0.10, 0.22], col: baseC, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.12, 0], scale: [0.28, 0.14, 0.46], col: topC, mat: MAT_IRON });
      parts.push({ pos: [0, 0.19, 0], scale: [0.26, 0.025, 0.44], col: [0.46 * wear, 0.49 * wear, 0.55 * wear], mat: MAT_IRON });
    } else if (mt === 'redstone_torch') {
      parts.push({ pos: [0, -0.05, 0], scale: [0.075, 0.38, 0.075], col: [0.48, 0.30, 0.14], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.17, 0], scale: [0.095, 0.095, 0.095], col: [1.0, 0.16, 0.12], em: 1.35, mat: MAT_EMISSIVE });
      glows.push({ pos: [0, 0.18, 0], size: 0.28, core: [1.0, 0.48, 0.38], outer: [0.92, 0.10, 0.08], intensity: 0.52 });
    } else if (mt === 'torch') {
      // Detailed 3D Torch: grained wood shaft, grip cap, dark iron collar, charred coal head, vivid layered flame & rising ember sparks!
      const flick1 = Math.sin(time * 13.0) * 0.014;
      const flick2 = Math.cos(time * 18.5) * 0.010;
      const swayX = Math.sin(time * 9.5) * 0.008;
      parts.push({ pos: [0, -0.05, 0], scale: [0.082, 0.42, 0.082], col: [0.48, 0.30, 0.14], mat: MAT_WOOD });
      parts.push({ pos: [0, -0.25, 0], scale: [0.092, 0.045, 0.092], col: [0.32, 0.19, 0.09], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.155, 0], scale: [0.096, 0.032, 0.096], col: [0.14, 0.15, 0.19], mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.19, 0], scale: [0.092, 0.055, 0.092], col: [0.12, 0.09, 0.07], mat: MAT_STONE });
      // Vivid layered animated flickering fire (deep orange outer -> golden mid -> bright core)
      parts.push({ pos: [swayX * 0.7, 0.255 + flick1 * 0.5, 0], scale: [0.112 + flick2, 0.132 + flick1 * 1.4, 0.112 + flick2], col: [1.0, 0.34, 0.03], em: 0.78, mat: MAT_EMISSIVE });
      parts.push({ pos: [swayX, 0.275 + flick2 * 0.6, 0], scale: [0.078, 0.112 + flick1, 0.078], col: [1.0, 0.68, 0.08], em: 1.05, mat: MAT_EMISSIVE });
      parts.push({ pos: [swayX * 0.4, 0.258, 0], scale: [0.046, 0.068, 0.046], col: [1.0, 0.94, 0.56], em: 1.38, mat: MAT_EMISSIVE });
      // 3 rising animated tiny embers & warm smoke wisps
      for (let ei = 0; ei < 3; ei++) {
        const ph = (time * 1.25 + ei * 0.333) % 1.0;
        const ex = Math.sin(time * 5.2 + ei * 2.4) * (0.025 + ph * 0.035);
        const ez = Math.cos(time * 4.7 + ei * 1.9) * (0.020 + ph * 0.025);
        const ey = 0.33 + ph * 0.24;
        const sz = (1.0 - ph * 0.65) * (ei === 2 ? 0.024 : 0.019);
        if (ei === 2) {
          parts.push({ pos: [ex, ey, ez], scale: [sz, sz, sz], col: [0.30, 0.26, 0.24], em: 0.0, mat: MAT_EMISSIVE });
        } else {
          parts.push({ pos: [ex, ey, ez], scale: [sz, sz, sz], col: [1.0, 0.58 - ph * 0.24, 0.08], em: 1.15 * (1.0 - ph * 0.5), mat: MAT_EMISSIVE });
        }
      }
      glows.push({
        pos: [0, 0.27, 0.0],
        size: 0.38,
        core: [1.0, 0.80, 0.26],
        outer: [1.0, 0.34, 0.02],
        intensity: 0.64,
      });
    } else if (mt === 'lantern') {
      // Detailed 3D Forged-Iron Lantern: crisp dark wrought-iron ring, hood, 4 corner bars, heavy base, fiery amber glass core & flickering inner ember!
      const flick = Math.sin(time * 11.5) * 0.012 + Math.cos(time * 19.0) * 0.006;
      const iron = [0.08, 0.09, 0.12];
      const ironHi = [0.16, 0.18, 0.23];
      // Base plate & foot rim
      parts.push({ pos: [0, -0.105, 0], scale: [0.24, 0.036, 0.24], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, -0.078, 0], scale: [0.21, 0.028, 0.21], col: ironHi, mat: MAT_DARK_IRON });
      // Upper cap & stepped chimney crown
      parts.push({ pos: [0, 0.145, 0], scale: [0.22, 0.036, 0.22], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.178, 0], scale: [0.15, 0.036, 0.15], col: ironHi, mat: MAT_DARK_IRON });
      // Open forged-iron top hanging ring (3 parts!)
      parts.push({ pos: [-0.044, 0.228, 0], scale: [0.024, 0.075, 0.026], col: ironHi, mat: MAT_DARK_IRON });
      parts.push({ pos: [0.044, 0.228, 0], scale: [0.024, 0.075, 0.026], col: ironHi, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.262, 0], scale: [0.11, 0.024, 0.026], col: ironHi, mat: MAT_DARK_IRON });
      // 4 vertical wrought-iron corner cage bars + mid-cage trim bands
      const cOff = 0.088;
      parts.push({ pos: [-cOff, 0.034, -cOff], scale: [0.026, 0.20, 0.026], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [cOff, 0.034, -cOff], scale: [0.026, 0.20, 0.026], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [-cOff, 0.034, cOff], scale: [0.026, 0.20, 0.026], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [cOff, 0.034, cOff], scale: [0.026, 0.20, 0.026], col: iron, mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.034, 0], scale: [0.195, 0.020, 0.195], col: [0.13, 0.15, 0.19], mat: MAT_DARK_IRON });
      // Warm fiery amber-orange glowing glass chamber core (rich lantern warmth, never washed-out white!)
      parts.push({ pos: [0, 0.034, 0], scale: [0.155, 0.185, 0.155], col: [1.0, 0.44, 0.05], em: 0.72 + flick * 4.0, mat: MAT_EMISSIVE });
      // Inner molten flickering ember core
      parts.push({ pos: [0, 0.028 + flick * 0.4, 0], scale: [0.085 + flick, 0.105 + flick * 1.4, 0.085 + flick], col: [1.0, 0.84, 0.26], em: 1.25, mat: MAT_EMISSIVE });
      // Subtle ember spark rising inside chamber
      parts.push({ pos: [Math.sin(time * 8.0) * 0.025, 0.085 + ((time * 0.7) % 0.04), 0.02], scale: [0.022, 0.022, 0.022], col: [1.0, 0.72, 0.18], em: 1.15, mat: MAT_EMISSIVE });
      glows.push({
        pos: [0, 0.036, 0.0],
        size: 0.44,
        core: [1.0, 0.78, 0.24],
        outer: [1.0, 0.34, 0.02],
        intensity: 0.66,
      });
    } else if (mt === 'shield' && def) {
      // Sculpted Multi-Part Shield: 3 grained wooden plank slats, riveted tier metal rim frame, raised boss, crest gem & rear grip strap
      const bodyCol = hexToRgb(def.color);
      const plankDark = bodyCol.map((v) => v * 0.86);
      const rimCol = hexToRgb(def.accent);
      const bossCol = rimCol.map((v) => Math.min(1, v * 1.15));
      const tierMat = def.shieldTier >= 3 ? MAT_CRYSTAL : (def.shieldTier >= 2 ? MAT_IRON : MAT_WOOD);
      // 3 layered vertical wooden planks
      parts.push({ pos: [-0.125, 0, 0], scale: [0.125, 0.58, 0.052], col: plankDark, mat: MAT_WOOD });
      parts.push({ pos: [0, 0, 0.004], scale: [0.14, 0.58, 0.054], col: bodyCol, mat: MAT_WOOD });
      parts.push({ pos: [0.125, 0, 0], scale: [0.125, 0.58, 0.052], col: plankDark, mat: MAT_WOOD });
      // Metallic riveted perimeter border (top, bottom, left, right)
      parts.push({ pos: [0, 0.31, 0.004], scale: [0.46, 0.052, 0.068], col: rimCol, mat: tierMat });
      parts.push({ pos: [0, -0.31, 0.004], scale: [0.46, 0.052, 0.068], col: rimCol, mat: tierMat });
      parts.push({ pos: [-0.208, 0, 0.004], scale: [0.052, 0.62, 0.068], col: rimCol, mat: tierMat });
      parts.push({ pos: [0.208, 0, 0.004], scale: [0.052, 0.62, 0.068], col: rimCol, mat: tierMat });
      // 4 corner rivets
      for (const [rx, ry] of [[-0.18, 0.27], [0.18, 0.27], [-0.18, -0.27], [0.18, -0.27]]) {
        parts.push({ pos: [rx, ry, 0.036], scale: [0.034, 0.034, 0.024], col: bossCol, mat: MAT_IRON });
      }
      // Raised central metallic boss + inner crest
      parts.push({ pos: [0, 0.02, 0.036], scale: [0.17, 0.20, 0.038], col: rimCol, mat: tierMat });
      parts.push({ pos: [0, 0.02, 0.055], scale: [0.10, 0.12, 0.026], col: bossCol, mat: tierMat, em: def.shieldTier >= 3 ? 0.14 : 0.0 });
      // Rear wooden/leather grip handle strap
      parts.push({ pos: [0, -0.02, -0.055], scale: [0.065, 0.20, 0.065], col: [0.34, 0.21, 0.11], mat: MAT_FABRIC });
    } else if (mt === 'bow') {
      // Animated High-Detail 3D Bow: curved flexing wooden limbs, leather riser grip, bone tips, V-pulled bowstring & nocked 3D arrow!
      const draw = state.bowDrawing ? Math.max(0, Math.min(1, state.bowCharge || 0)) : 0;
      const wood = [0.56, 0.35, 0.16];
      const woodDark = [0.40, 0.24, 0.10];
      const bone = [0.88, 0.85, 0.78];
      const flexZ = draw * 0.075;
      const flexY = draw * 0.035;

      // Central riser & leather wrap grip + collars
      parts.push({ pos: [0, 0.02, -0.09], scale: [0.052, 0.20, 0.058], col: [0.30, 0.18, 0.10], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.13, -0.085], scale: [0.058, 0.042, 0.062], col: woodDark, mat: MAT_WOOD });
      parts.push({ pos: [0, -0.09, -0.085], scale: [0.058, 0.042, 0.062], col: woodDark, mat: MAT_WOOD });

      // Upper & lower curved wooden limbs flexing cleanly backward as draw increases!
      parts.push({ pos: [0, 0.22 - flexY * 0.25, -0.05 + flexZ * 0.35], scale: [0.048, 0.18, 0.048], col: wood, rotX: 0.38 + draw * 0.18, mat: MAT_WOOD });
      parts.push({ pos: [0, 0.34 - flexY, 0.015 + flexZ], scale: [0.042, 0.15, 0.042], col: woodDark, rotX: 0.72 + draw * 0.28, mat: MAT_WOOD });
      parts.push({ pos: [0, -0.18 + flexY * 0.25, -0.05 + flexZ * 0.35], scale: [0.048, 0.18, 0.048], col: wood, rotX: -(0.38 + draw * 0.18), mat: MAT_WOOD });
      parts.push({ pos: [0, -0.30 + flexY, 0.015 + flexZ], scale: [0.042, 0.15, 0.042], col: woodDark, rotX: -(0.72 + draw * 0.28), mat: MAT_WOOD });

      // Bone recurve limb tips (exact string anchor points!)
      const tipUpY = 0.40 - flexY * 1.15;
      const tipUpZ = 0.065 + flexZ * 1.25;
      const tipDnY = -0.36 + flexY * 1.15;
      const tipDnZ = 0.065 + flexZ * 1.25;
      parts.push({ pos: [0, tipUpY, tipUpZ], scale: [0.046, 0.042, 0.046], col: bone, mat: MAT_STONE });
      parts.push({ pos: [0, tipDnY, tipDnZ], scale: [0.046, 0.042, 0.046], col: bone, mat: MAT_STONE });

      // Dynamic 2-segment V-shaped taut bowstring connecting both tips to pulled nock point!
      const nockY = 0.02;
      const nockZ = 0.070 + draw * 0.24;
      const buildStringSeg = (y0, z0, y1, z1) => {
        const dy = y1 - y0;
        const dz = z1 - z0;
        const len = Math.hypot(dy, dz);
        const angX = Math.atan2(dz, dy);
        parts.push({
          pos: [0, (y0 + y1) * 0.5, (z0 + z1) * 0.5],
          scale: [0.013, len, 0.013],
          col: draw >= 0.95 ? [1.0, 0.96, 0.84] : [0.92, 0.90, 0.86],
          rotX: angX,
          mat: MAT_FABRIC,
        });
      };
      buildStringSeg(nockY, nockZ, tipUpY, tipUpZ);
      buildStringSeg(tipDnY, tipDnZ, nockY, nockZ);

      // Visibly nocked 3D Arrow (wooden shaft, barbed steel tip, crisp white fletching, crit gleam at >= 0.95 charge!)
      const arrowCenterZ = nockZ - 0.23;
      const isCritReady = draw >= 0.95;
      parts.push({ pos: [0.026, nockY + 0.01, arrowCenterZ], scale: [0.022, 0.022, 0.48], col: [0.64, 0.45, 0.24], mat: MAT_WOOD });
      // Barbed arrowhead (2-part sculpted tip!)
      parts.push({
        pos: [0.026, nockY + 0.01, arrowCenterZ - 0.26],
        scale: [0.056, 0.028, 0.088],
        col: isCritReady ? [1.0, 0.92, 0.46] : [0.68, 0.73, 0.80],
        em: isCritReady ? 1.35 : 0.0,
        mat: isCritReady ? MAT_EMISSIVE : MAT_IRON,
      });
      parts.push({
        pos: [0.026, nockY + 0.01, arrowCenterZ - 0.305],
        scale: [0.030, 0.022, 0.045],
        col: isCritReady ? [1.0, 0.98, 0.78] : [0.86, 0.90, 0.96],
        em: isCritReady ? 1.85 : 0.0,
        mat: isCritReady ? MAT_EMISSIVE : MAT_IRON,
      });
      // Crossed feather fletching at the nock
      parts.push({ pos: [0.026, nockY + 0.01, nockZ - 0.02], scale: [0.082, 0.014, 0.095], col: [0.96, 0.96, 0.98], mat: MAT_FABRIC });
      parts.push({ pos: [0.026, nockY + 0.01, nockZ - 0.02], scale: [0.014, 0.082, 0.095], col: [0.90, 0.92, 0.96], mat: MAT_FABRIC });
      if (isCritReady) {
        glows.push({
          pos: [0.026, nockY + 0.01, arrowCenterZ - 0.28],
          size: 0.14,
          core: [1.0, 0.98, 0.78],
          outer: [1.0, 0.74, 0.18],
          intensity: 0.72,
        });
      }
    } else if (mt === 'crossbow') {
      // Smooth Hold-to-Charge Heavy Crossbow: flexing limbs, taut pulled string & sliding 3D bolt locked onto rail!
      const wood = [0.54, 0.34, 0.16];
      const woodDark = [0.36, 0.22, 0.10];
      const steel = [0.70, 0.76, 0.82];
      const loaded = Boolean(state.crossbowLoaded);
      const charge = loaded ? 1.0 : Math.max(0, Math.min(1, state.crossbowCharge || 0));
      const limbFlex = charge * 0.085;
      parts.push({ pos: [0, 0.0, 0.0], scale: [0.078, 0.076, 0.56], col: wood, mat: MAT_WOOD });
      parts.push({ pos: [0, -0.04, 0.22], scale: [0.068, 0.12, 0.14], col: woodDark, mat: MAT_WOOD });
      parts.push({ pos: [0, 0.042, -0.06], scale: [0.042, 0.018, 0.36], col: [0.30, 0.34, 0.40], mat: MAT_DARK_IRON });
      // Center steel mount + left/right flexing bow limbs!
      parts.push({ pos: [0, 0.02, -0.23], scale: [0.16, 0.052, 0.072], col: steel, mat: MAT_IRON });
      parts.push({ pos: [-0.15, 0.02, -0.21 + limbFlex * 0.5], scale: [0.22, 0.044, 0.054], col: steel, rotY: -(0.18 + charge * 0.26), mat: MAT_IRON });
      parts.push({ pos: [0.15, 0.02, -0.21 + limbFlex * 0.5], scale: [0.22, 0.044, 0.054], col: steel, rotY: (0.18 + charge * 0.26), mat: MAT_IRON });
      const tipX = 0.25 - charge * 0.025;
      const tipZ = -0.17 + limbFlex;
      parts.push({ pos: [-tipX, 0.02, tipZ], scale: [0.046, 0.048, 0.12], col: woodDark, rotY: 0.28 + charge * 0.22, mat: MAT_WOOD });
      parts.push({ pos: [tipX, 0.02, tipZ], scale: [0.046, 0.048, 0.12], col: woodDark, rotY: -(0.28 + charge * 0.22), mat: MAT_WOOD });
      parts.push({ pos: [0, -0.065, 0.05], scale: [0.032, 0.065, 0.055], col: steel, mat: MAT_DARK_IRON });
      const pullZ = -0.16 + charge * 0.26;
      // 2-segment angled crossbow string anchored strictly to flexing limb tips!
      const midL = [-tipX * 0.5, 0.03, (tipZ + pullZ) * 0.5];
      const halfSpan = Math.hypot(tipX, pullZ - tipZ);
      const sAng = Math.atan2(pullZ - tipZ, tipX);
      parts.push({ pos: midL, scale: [halfSpan, 0.015, 0.015], col: loaded ? [1.0, 0.96, 0.84] : [0.92, 0.90, 0.86], rotY: sAng, mat: MAT_FABRIC });
      parts.push({ pos: [-midL[0], midL[1], midL[2]], scale: [halfSpan, 0.015, 0.015], col: loaded ? [1.0, 0.96, 0.84] : [0.92, 0.90, 0.86], rotY: -sAng, mat: MAT_FABRIC });
      if (loaded || charge > 0.12) {
        const bZ = -0.12 + (1 - charge) * 0.16;
        parts.push({ pos: [0, 0.06, bZ], scale: [0.032, 0.032, 0.46], col: [0.64, 0.44, 0.24], mat: MAT_WOOD });
        parts.push({ pos: [0, 0.06, bZ - 0.24], scale: [0.06, 0.045, 0.09], col: loaded ? [0.42, 0.94, 1.0] : [0.78, 0.84, 0.92], em: loaded ? 1.1 : 0.12, mat: loaded ? MAT_EMISSIVE : MAT_IRON });
        parts.push({ pos: [0, 0.06, bZ + 0.20], scale: [0.085, 0.02, 0.08], col: [0.94, 0.96, 1.0], mat: MAT_FABRIC });
      }
    } else if (mt === 'trident') {
      // Sculpted 3D Sea-Teal Forged Trident: wrapped grip, tapered shaft, winged guard & 3 shimmering beveled tines!
      const shaft = [0.20, 0.68, 0.62];
      const darkTeal = [0.12, 0.44, 0.42];
      const tine = [0.56, 0.96, 0.92];
      const grip = [0.18, 0.15, 0.13];
      parts.push({ pos: [0, -0.02, 0], scale: [0.046, 0.62, 0.046], col: shaft, mat: MAT_CRYSTAL });
      parts.push({ pos: [0, -0.14, 0], scale: [0.058, 0.18, 0.058], col: grip, mat: MAT_FABRIC });
      parts.push({ pos: [0, -0.34, 0], scale: [0.064, 0.055, 0.064], col: darkTeal, mat: MAT_IRON });
      // Winged Trident crossbar guard
      parts.push({ pos: [0, 0.29, 0], scale: [0.26, 0.052, 0.060], col: darkTeal, mat: MAT_IRON });
      parts.push({ pos: [0, 0.27, 0], scale: [0.08, 0.08, 0.072], col: [0.36, 0.86, 0.82], mat: MAT_CRYSTAL, em: 0.18 });
      // Center tall barbed tine + left & right outer tines
      parts.push({ pos: [0, 0.49, 0], scale: [0.044, 0.34, 0.036], col: tine, mat: MAT_CRYSTAL, em: 0.22 });
      parts.push({ pos: [0, 0.68, 0], scale: [0.028, 0.07, 0.026], col: [0.82, 1.0, 0.98], mat: MAT_CRYSTAL, em: 0.35 });
      parts.push({ pos: [-0.115, 0.44, 0], scale: [0.038, 0.24, 0.032], col: tine, rotZ: 0.05, mat: MAT_CRYSTAL, em: 0.18 });
      parts.push({ pos: [0.115, 0.44, 0], scale: [0.038, 0.24, 0.032], col: tine, rotZ: -0.05, mat: MAT_CRYSTAL, em: 0.18 });
      parts.push({ pos: [-0.125, 0.58, 0], scale: [0.024, 0.06, 0.024], col: [0.82, 1.0, 0.98], mat: MAT_CRYSTAL, em: 0.30 });
      parts.push({ pos: [0.125, 0.58, 0], scale: [0.024, 0.06, 0.024], col: [0.82, 1.0, 0.98], mat: MAT_CRYSTAL, em: 0.30 });
    } else if (mt === 'fishing_rod') {
      // Sculpted Curved Wooden Fishing Rod + leather grip, brass reel & hanging silk line + silver hook!
      const rodWood = [0.56, 0.36, 0.18];
      const rodDark = [0.38, 0.24, 0.12];
      parts.push({ pos: [0, -0.14, 0], scale: [0.056, 0.20, 0.056], col: [0.28, 0.17, 0.10], mat: MAT_FABRIC });
      parts.push({ pos: [0, -0.03, 0.035], scale: [0.062, 0.055, 0.048], col: [0.82, 0.68, 0.28], mat: MAT_GOLD }); // Brass reel
      parts.push({ pos: [0, 0.10, -0.03], scale: [0.042, 0.32, 0.042], col: rodWood, rotX: -0.18, mat: MAT_WOOD });
      parts.push({ pos: [0, 0.34, -0.12], scale: [0.032, 0.26, 0.032], col: rodDark, rotX: -0.45, mat: MAT_WOOD });
      parts.push({ pos: [0, 0.50, -0.25], scale: [0.022, 0.18, 0.022], col: rodWood, rotX: -0.78, mat: MAT_WOOD });
      // Dangling silk line & silver hook when not cast
      parts.push({ pos: [0, 0.34, -0.32], scale: [0.010, 0.32, 0.010], col: [0.92, 0.94, 0.96], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.17, -0.32], scale: [0.036, 0.042, 0.018], col: [0.80, 0.84, 0.90], mat: MAT_IRON });
      parts.push({ pos: [0, 0.23, -0.32], scale: [0.046, 0.046, 0.046], col: [0.90, 0.20, 0.16], mat: MAT_FABRIC }); // Mini bobber
    } else if (mt === 'totem') {
      // Sculpted Golden Winged Totem of Undying with Glowing Green Emerald Eyes (100% R/L Hand Parity!)
      const gold = [0.96, 0.78, 0.22];
      const goldHi = [1.0, 0.92, 0.50];
      const goldShade = [0.74, 0.54, 0.12];
      const emEye = [0.18, 0.94, 0.42];
      parts.push({ pos: [0, 0.12, 0], scale: [0.17, 0.16, 0.11], col: gold, mat: MAT_GOLD, em: 0.10 }); // Idol head
      parts.push({ pos: [0, 0.20, 0], scale: [0.14, 0.045, 0.10], col: goldHi, mat: MAT_GOLD, em: 0.15 }); // Crown
      parts.push({ pos: [-0.042, 0.13, 0.058], scale: [0.042, 0.042, 0.018], col: emEye, em: 1.25, mat: MAT_EMISSIVE }); // Left emerald eye
      parts.push({ pos: [0.042, 0.13, 0.058], scale: [0.042, 0.042, 0.018], col: emEye, em: 1.25, mat: MAT_EMISSIVE }); // Right emerald eye
      parts.push({ pos: [0, 0.085, 0.062], scale: [0.044, 0.068, 0.036], col: goldShade, mat: MAT_GOLD }); // Idol nose
      parts.push({ pos: [0, -0.04, 0], scale: [0.16, 0.20, 0.09], col: gold, mat: MAT_GOLD, em: 0.08 }); // Torso
      parts.push({ pos: [0, -0.04, 0.052], scale: [0.08, 0.09, 0.02], col: emEye, em: 0.95, mat: MAT_EMISSIVE }); // Chest emerald
      parts.push({ pos: [0, -0.17, 0], scale: [0.11, 0.08, 0.08], col: goldShade, mat: MAT_GOLD }); // Base
      // Outstretched golden angel wings!
      parts.push({ pos: [-0.15, 0.02, -0.01], scale: [0.14, 0.10, 0.042], col: goldHi, rotZ: 0.24, mat: MAT_GOLD, em: 0.12 });
      parts.push({ pos: [0.15, 0.02, -0.01], scale: [0.14, 0.10, 0.042], col: goldHi, rotZ: -0.24, mat: MAT_GOLD, em: 0.12 });
      parts.push({ pos: [-0.21, 0.06, -0.01], scale: [0.08, 0.06, 0.035], col: gold, rotZ: 0.36, mat: MAT_GOLD });
      parts.push({ pos: [0.21, 0.06, -0.01], scale: [0.08, 0.06, 0.035], col: gold, rotZ: -0.36, mat: MAT_GOLD });
      glows.push({ pos: [0, 0.04, 0.04], size: 0.26, core: [1.0, 0.94, 0.56], outer: [0.24, 0.92, 0.44], intensity: 0.38 });
    } else if (mt === 'sword' && def) {
      // HIGHEST PRIORITY: Sculpted 17-Part 3D Sword with Weighted Pommel Gem, Banded Leather Grip, Flared Stepped Crossguard,
      // Tapered Double-Beveled Blade with Central Fuller/Spine Ridge & Sharp Voxel-Stepped Tip!
      const ts = getTierStyle(def);
      // 1. Weighted stepped pommel + gem stud
      parts.push({ pos: [0, -0.275, 0], scale: [0.088, 0.056, 0.072], col: ts.guard, mat: ts.guardMat });
      parts.push({ pos: [0, -0.312, 0], scale: [0.062, 0.032, 0.054], col: ts.trim, mat: ts.guardMat });
      parts.push({ pos: [0, -0.275, 0], scale: [0.042, 0.036, 0.084], col: ts.gem, mat: ts.mat, em: ts.gemEm });
      // 2. Leather-wrapped grip + 3 metallic grip bands
      parts.push({ pos: [0, -0.14, 0], scale: [0.052, 0.22, 0.046], col: ts.grip, mat: MAT_FABRIC });
      parts.push({ pos: [0, -0.205, 0], scale: [0.060, 0.024, 0.054], col: ts.band, mat: ts.guardMat });
      parts.push({ pos: [0, -0.140, 0], scale: [0.060, 0.024, 0.054], col: ts.band, mat: ts.guardMat });
      parts.push({ pos: [0, -0.075, 0], scale: [0.060, 0.024, 0.054], col: ts.band, mat: ts.guardMat });
      // 3. Flared stepped crossguard + metallic wing tips + upper chappe collar
      parts.push({ pos: [0, -0.012, 0], scale: [0.14, 0.062, 0.082], col: ts.guard, mat: ts.guardMat });
      parts.push({ pos: [-0.105, 0.004, 0], scale: [0.10, 0.048, 0.064], col: ts.guard, rotZ: -0.22, mat: ts.guardMat });
      parts.push({ pos: [0.105, 0.004, 0], scale: [0.10, 0.048, 0.064], col: ts.guard, rotZ: 0.22, mat: ts.guardMat });
      parts.push({ pos: [-0.155, 0.026, 0], scale: [0.046, 0.042, 0.068], col: ts.trim, mat: ts.guardMat });
      parts.push({ pos: [0.155, 0.026, 0], scale: [0.046, 0.042, 0.068], col: ts.trim, mat: ts.guardMat });
      parts.push({ pos: [0, -0.012, 0], scale: [0.056, 0.044, 0.092], col: ts.gem, mat: ts.mat, em: ts.gemEm });
      // 4. Sculpted double-beveled tapered blade + honed outer edges + raised central fuller/spine ridge + sharp stepped tip
      parts.push({ pos: [0, 0.175, 0], scale: [0.092, 0.31, 0.036], col: ts.blade, mat: ts.mat, em: ts.em });
      parts.push({ pos: [-0.048, 0.24, 0], scale: [0.018, 0.42, 0.018], col: ts.edge, mat: ts.mat, em: ts.em * 1.15 });
      parts.push({ pos: [0.048, 0.24, 0], scale: [0.018, 0.42, 0.018], col: ts.edge, mat: ts.mat, em: ts.em * 1.15 });
      parts.push({ pos: [0, 0.255, 0], scale: [0.030, 0.46, 0.050], col: ts.spine, mat: ts.mat });
      parts.push({ pos: [0, 0.42, 0], scale: [0.078, 0.20, 0.032], col: ts.blade, mat: ts.mat, em: ts.em });
      parts.push({ pos: [0, 0.545, 0], scale: [0.056, 0.082, 0.024], col: ts.edge, mat: ts.mat, em: ts.em * 1.15 });
      parts.push({ pos: [0, 0.605, 0], scale: [0.030, 0.058, 0.018], col: ts.edge, mat: ts.mat, em: ts.em * 1.25 });
    } else if (def && (mt === 'pickaxe' || mt === 'axe' || mt === 'shovel' || mt === 'hoe')) {
      // Sculpted High-Detail Tools: grained shaft, wrapped leather grip, metallic butt cap, forged collar & contoured tier heads!
      const ts = getTierStyle(def);
      const woodCol = [0.48, 0.30, 0.15];
      parts.push({ pos: [0, -0.02, 0], scale: [0.054, 0.56, 0.054], col: woodCol, mat: MAT_WOOD });
      parts.push({ pos: [0, -0.20, 0], scale: [0.066, 0.14, 0.066], col: ts.grip, mat: MAT_FABRIC });
      parts.push({ pos: [0, -0.295, 0], scale: [0.068, 0.042, 0.068], col: ts.guard, mat: ts.guardMat });
      parts.push({ pos: [0, 0.205, 0], scale: [0.086, 0.062, 0.086], col: ts.guard, mat: ts.guardMat });
      if (mt === 'pickaxe') {
        parts.push({ pos: [0, 0.265, 0], scale: [0.16, 0.082, 0.082], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [-0.14, 0.252, 0], scale: [0.15, 0.066, 0.062], col: ts.blade, rotZ: 0.24, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.14, 0.252, 0], scale: [0.15, 0.066, 0.062], col: ts.blade, rotZ: -0.24, mat: ts.mat, em: ts.em });
        parts.push({ pos: [-0.235, 0.195, 0], scale: [0.095, 0.048, 0.044], col: ts.edge, rotZ: 0.68, mat: ts.mat, em: ts.em * 1.15 });
        parts.push({ pos: [0.235, 0.195, 0], scale: [0.095, 0.048, 0.044], col: ts.edge, rotZ: -0.68, mat: ts.mat, em: ts.em * 1.15 });
        parts.push({ pos: [0, 0.30, 0], scale: [0.072, 0.042, 0.068], col: ts.trim, mat: ts.guardMat });
      } else if (mt === 'axe') {
        parts.push({ pos: [-0.04, 0.22, 0], scale: [0.085, 0.11, 0.082], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [0.085, 0.205, 0], scale: [0.16, 0.17, 0.066], col: ts.blade, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.14, 0.295, 0], scale: [0.12, 0.055, 0.046], col: ts.blade, rotZ: 0.18, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.14, 0.115, 0], scale: [0.12, 0.055, 0.046], col: ts.blade, rotZ: -0.18, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.185, 0.205, 0], scale: [0.036, 0.24, 0.028], col: ts.edge, mat: ts.mat, em: ts.em * 1.2 });
        parts.push({ pos: [0.195, 0.205, 0], scale: [0.018, 0.21, 0.016], col: ts.edge, mat: ts.mat, em: ts.em * 1.3 });
      } else if (mt === 'shovel') {
        parts.push({ pos: [0, 0.275, 0], scale: [0.18, 0.055, 0.056], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [0, 0.36, 0], scale: [0.155, 0.17, 0.034], col: ts.blade, mat: ts.mat, em: ts.em });
        parts.push({ pos: [-0.075, 0.355, 0.014], scale: [0.028, 0.165, 0.034], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [0.075, 0.355, 0.014], scale: [0.028, 0.165, 0.034], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [0, 0.455, 0], scale: [0.12, 0.048, 0.024], col: ts.edge, mat: ts.mat, em: ts.em * 1.2 });
      } else if (mt === 'hoe') {
        parts.push({ pos: [0.09, 0.255, 0], scale: [0.22, 0.064, 0.064], col: ts.spine, mat: ts.mat });
        parts.push({ pos: [0.19, 0.235, 0], scale: [0.11, 0.058, 0.052], col: ts.blade, rotZ: -0.35, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.235, 0.165, 0], scale: [0.052, 0.12, 0.046], col: ts.blade, mat: ts.mat, em: ts.em });
        parts.push({ pos: [0.235, 0.10, 0], scale: [0.036, 0.042, 0.032], col: ts.edge, mat: ts.mat, em: ts.em * 1.2 });
      }
    } else if (mt === 'scanner') {
      const sweep = Math.sin(time * 3.8) * 0.048;
      parts.push({ pos: [0, 0.0, 0], scale: [0.23, 0.31, 0.10], col: [0.14, 0.20, 0.28], mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.035, 0.042], scale: [0.19, 0.19, 0.026], col: [0.08, 0.11, 0.16], mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.035, 0.054], scale: [0.158, 0.158, 0.018], col: [0.06, 0.80, 0.94], em: 0.72, mat: MAT_EMISSIVE });
      parts.push({ pos: [sweep, 0.035 + Math.cos(time * 3.8) * 0.042, 0.066], scale: [0.034, 0.034, 0.012], col: [1.0, 0.86, 0.24], em: 1.35, mat: MAT_EMISSIVE });
      parts.push({ pos: [0, -0.105, 0.048], scale: [0.15, 0.032, 0.022], col: [0.36, 0.42, 0.50], mat: MAT_IRON });
      parts.push({ pos: [0.095, 0.22, 0], scale: [0.026, 0.19, 0.026], col: [0.74, 0.80, 0.86], mat: MAT_IRON });
      parts.push({ pos: [0.095, 0.325, 0], scale: [0.052, 0.052, 0.052], col: [1.0, 0.18, 0.16], em: 0.9 + 0.5 * Math.sin(time * 6.0), mat: MAT_EMISSIVE });
    } else if (mt === 'excavator') {
      parts.push({ pos: [-0.072, 0.0, 0], scale: [0.076, 0.32, 0.076], col: [0.84, 0.20, 0.18], mat: MAT_FABRIC });
      parts.push({ pos: [0.0, 0.02, 0], scale: [0.078, 0.34, 0.078], col: [0.90, 0.24, 0.20], mat: MAT_FABRIC });
      parts.push({ pos: [0.072, 0.0, 0], scale: [0.076, 0.32, 0.076], col: [0.84, 0.20, 0.18], mat: MAT_FABRIC });
      parts.push({ pos: [0.0, 0.07, 0], scale: [0.25, 0.048, 0.105], col: [0.20, 0.24, 0.30], mat: MAT_DARK_IRON });
      parts.push({ pos: [0.0, -0.07, 0], scale: [0.25, 0.048, 0.105], col: [0.20, 0.24, 0.30], mat: MAT_DARK_IRON });
      parts.push({ pos: [0.015, 0.20, 0], scale: [0.022, 0.08, 0.022], col: [0.76, 0.72, 0.62], mat: MAT_FABRIC });
      parts.push({ pos: [0.025, 0.255, 0], scale: [0.052, 0.052, 0.052], col: [1.0, 0.68, 0.14], em: 1.8, mat: MAT_EMISSIVE });
    } else if (mt === 'flint_steel') {
      const spark = 0.85 + 0.35 * Math.sin(time * 17.0);
      parts.push({ pos: [-0.08, 0.08, 0], scale: [0.048, 0.26, 0.052], col: [0.78, 0.82, 0.88], mat: MAT_IRON });
      parts.push({ pos: [0.015, 0.20, 0], scale: [0.20, 0.048, 0.052], col: [0.84, 0.88, 0.94], mat: MAT_IRON });
      parts.push({ pos: [0.015, -0.04, 0], scale: [0.20, 0.048, 0.052], col: [0.68, 0.72, 0.78], mat: MAT_IRON });
      parts.push({ pos: [0.10, 0.175, 0], scale: [0.048, 0.068, 0.052], col: [0.76, 0.80, 0.86], mat: MAT_IRON });
      parts.push({ pos: [0.10, 0.075, 0.025], scale: [0.13, 0.15, 0.078], col: [0.22, 0.24, 0.28], rotZ: -0.25, mat: MAT_STONE });
      parts.push({ pos: [0.08, 0.03, 0.045], scale: [0.09, 0.09, 0.056], col: [0.32, 0.35, 0.40], rotZ: 0.18, mat: MAT_STONE });
      parts.push({ pos: [0.045, 0.12, 0.068], scale: [0.038 * spark, 0.038 * spark, 0.038 * spark], col: [1.0, 0.64, 0.14], em: 1.75, mat: MAT_EMISSIVE });
    } else if (mt === 'bucket' || mt === 'water_bucket' || mt === 'lava_bucket' || mt === 'milk_bucket') {
      parts.push({ pos: [0, -0.06, 0], scale: [0.24, 0.24, 0.24], col: [0.74, 0.79, 0.86], mat: MAT_IRON });
      parts.push({ pos: [0, 0.07, 0], scale: [0.28, 0.055, 0.28], col: [0.86, 0.90, 0.95], mat: MAT_IRON });
      parts.push({ pos: [0, -0.18, 0], scale: [0.20, 0.042, 0.20], col: [0.56, 0.61, 0.68], mat: MAT_DARK_IRON });
      parts.push({ pos: [-0.145, 0.07, 0], scale: [0.03, 0.045, 0.045], col: [0.50, 0.55, 0.62], mat: MAT_DARK_IRON });
      parts.push({ pos: [0.145, 0.07, 0], scale: [0.03, 0.045, 0.045], col: [0.50, 0.55, 0.62], mat: MAT_DARK_IRON });
      parts.push({ pos: [0, 0.17, 0], scale: [0.26, 0.022, 0.022], col: [0.78, 0.82, 0.88], mat: MAT_IRON });
      if (mt === 'water_bucket') {
        parts.push({ pos: [0, 0.095, 0], scale: [0.23, 0.036, 0.23], col: [0.14, 0.68, 0.98], em: 0.35, mat: MAT_GLASS });
      } else if (mt === 'lava_bucket') {
        parts.push({ pos: [0, 0.095, 0], scale: [0.23, 0.042, 0.23], col: [1.0, 0.44, 0.06], em: 1.55, mat: MAT_EMISSIVE });
        glows.push({ pos: [0, 0.12, 0.02], size: 0.24, core: [1.0, 0.82, 0.35], outer: [1.0, 0.35, 0.04], intensity: 0.55 });
      } else if (mt === 'milk_bucket') {
        parts.push({ pos: [0, 0.096, 0], scale: [0.23, 0.038, 0.23], col: [0.97, 0.97, 0.95], em: 0.10, mat: MAT_FABRIC });
      } else {
        parts.push({ pos: [0, 0.085, 0], scale: [0.22, 0.03, 0.22], col: [0.22, 0.26, 0.32], mat: MAT_DARK_IRON });
      }
    } else if (mt === 'saddle') {
      parts.push({ pos: [0, 0.0, 0], scale: [0.28, 0.10, 0.32], col: [0.56, 0.27, 0.12], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.08, -0.12], scale: [0.26, 0.09, 0.09], col: [0.40, 0.18, 0.08], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.07, 0.12], scale: [0.24, 0.08, 0.08], col: [0.40, 0.18, 0.08], mat: MAT_FABRIC });
      parts.push({ pos: [0, -0.06, 0], scale: [0.31, 0.045, 0.08], col: [0.88, 0.72, 0.26], mat: MAT_GOLD });
      parts.push({ pos: [-0.15, -0.11, 0], scale: [0.032, 0.12, 0.048], col: [0.64, 0.68, 0.74], mat: MAT_IRON });
      parts.push({ pos: [0.15, -0.11, 0], scale: [0.032, 0.12, 0.048], col: [0.64, 0.68, 0.74], mat: MAT_IRON });
    } else if (mt === 'boat' || mt === 'boat_chest') {
      parts.push({ pos: [0, -0.06, 0], scale: [0.28, 0.07, 0.44], col: [0.62, 0.42, 0.22], mat: MAT_WOOD });
      parts.push({ pos: [-0.14, 0.02, 0], scale: [0.05, 0.12, 0.44], col: [0.52, 0.34, 0.17], mat: MAT_WOOD });
      parts.push({ pos: [0.14, 0.02, 0], scale: [0.05, 0.12, 0.44], col: [0.52, 0.34, 0.17], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.02, -0.20], scale: [0.26, 0.12, 0.06], col: [0.48, 0.31, 0.15], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.02, 0.20], scale: [0.26, 0.12, 0.06], col: [0.48, 0.31, 0.15], mat: MAT_WOOD });
      parts.push({ pos: [0, 0.01, 0.06], scale: [0.24, 0.03, 0.08], col: [0.58, 0.38, 0.20], mat: MAT_WOOD });
      // Mini oars resting along sides
      parts.push({ pos: [-0.18, 0.08, 0.02], scale: [0.03, 0.03, 0.32], col: [0.74, 0.54, 0.30], mat: MAT_WOOD });
      parts.push({ pos: [0.18, 0.08, 0.02], scale: [0.03, 0.03, 0.32], col: [0.74, 0.54, 0.30], mat: MAT_WOOD });
      if (mt === 'boat_chest') {
        parts.push({ pos: [0, 0.08, -0.09], scale: [0.18, 0.15, 0.15], col: [0.68, 0.46, 0.18], mat: MAT_WOOD });
        parts.push({ pos: [0, 0.10, -0.01], scale: [0.04, 0.04, 0.02], col: [0.92, 0.76, 0.24], mat: MAT_GOLD });
      }
    } else if (mt === 'potion' && def) {
      // Sculpted Glass Bottle with Rich Glowing Colored Potion Liquid Core, Glass Neck, Lip Ring & Cork Stopper!
      const liq = hexToRgb(def.color);
      const hi = liq.map((v) => Math.min(1, v * 1.25 + 0.12));
      parts.push({ pos: [0, -0.11, 0], scale: [0.19, 0.032, 0.19], col: [0.76, 0.88, 0.96], mat: MAT_GLASS });
      parts.push({ pos: [0, -0.005, 0], scale: [0.215, 0.19, 0.215], col: liq, em: def.special === 'xp_bottle' ? 0.85 : 0.72, mat: MAT_GLASS });
      parts.push({ pos: [0, 0.088, 0], scale: [0.195, 0.025, 0.195], col: hi, em: 0.95, mat: MAT_EMISSIVE });
      parts.push({ pos: [0, 0.125, 0], scale: [0.15, 0.042, 0.15], col: [0.80, 0.90, 0.98], mat: MAT_GLASS });
      parts.push({ pos: [0, 0.178, 0], scale: [0.092, 0.092, 0.092], col: [0.82, 0.92, 0.98], mat: MAT_GLASS });
      parts.push({ pos: [0, 0.222, 0], scale: [0.115, 0.026, 0.115], col: [0.86, 0.94, 1.00], mat: MAT_GLASS });
      parts.push({ pos: [0, 0.256, 0], scale: [0.072, 0.056, 0.072], col: [0.58, 0.38, 0.20], mat: MAT_WOOD });
      glows.push({ pos: [0, 0.02, 0.03], size: 0.22, core: hi, outer: liq, intensity: 0.42 });
    } else if (mt === 'book') {
      parts.push({ pos: [0, 0.04, 0], scale: [0.28, 0.34, 0.085], col: [0.48, 0.20, 0.76], mat: MAT_FABRIC });
      parts.push({ pos: [0.022, 0.04, 0], scale: [0.25, 0.30, 0.064], col: [0.95, 0.91, 0.80], mat: MAT_FABRIC });
      parts.push({ pos: [-0.128, 0.04, 0], scale: [0.038, 0.345, 0.092], col: [0.36, 0.14, 0.58], mat: MAT_FABRIC });
      parts.push({ pos: [0, 0.04, 0.046], scale: [0.29, 0.056, 0.022], col: [0.96, 0.78, 0.24], em: 0.42, mat: MAT_GOLD });
      parts.push({ pos: [0, 0.04, 0.056], scale: [0.062, 0.078, 0.018], col: [0.76, 0.48, 1.0], em: 0.85, mat: MAT_CRYSTAL });
    } else if (mt === 'shears') {
      // COMPLETELY REDESIGNED Forged-Steel Medieval Wool/Hedge Shears (ZERO red plastic rings, ZERO z-fighting, animated brass-rivet snip!)
      const snipPhase = (state.shearsSnipTimer || 0) > 0 ? Math.sin((state.shearsSnipTimer / 0.24) * Math.PI) : 0;
      const openAng = 0.22 - snipPhase * 0.20; // Opens & snaps crisply shut around central brass rivet!
      const steelBright = [0.74, 0.79, 0.86];
      const steelMid = [0.60, 0.66, 0.74];
      const ironSpine = [0.24, 0.27, 0.32];
      const forgedDark = [0.20, 0.22, 0.27];
      const leatherGrip = [0.36, 0.21, 0.12];
      const leatherStitch = [0.21, 0.12, 0.07];
      const brass = [0.84, 0.64, 0.20];
      const pivY = 0.095;

      const addShearHalf = (dir, zOff) => {
        const a = dir * openAng;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rotPt = (lx, ly) => [lx * ca - ly * sa, pivY + lx * sa + ly * ca, zOff];
        // Broad curved forged-steel blade + dark forged-iron outer spine + bright honed inner cutting bevel!
        parts.push({ pos: rotPt(dir * 0.014, 0.105), scale: [0.058, 0.185, 0.018], col: dir > 0 ? steelBright : steelMid, rotZ: a - dir * 0.08, mat: MAT_IRON });
        parts.push({ pos: rotPt(dir * 0.038, 0.098), scale: [0.022, 0.190, 0.022], col: ironSpine, rotZ: a - dir * 0.08, mat: MAT_DARK_IRON });
        parts.push({ pos: rotPt(-dir * 0.012, 0.112), scale: [0.013, 0.175, 0.012], col: [0.95, 0.98, 1.00], rotZ: a - dir * 0.08, mat: MAT_IRON });
        // Gracefully inward-curved shearing blade tip (tapers inward toward cutting axis, never splayed outward!)
        parts.push({ pos: rotPt(dir * 0.008, 0.210), scale: [0.038, 0.075, 0.016], col: steelBright, rotZ: a - dir * 0.28, mat: MAT_IRON });
        // Stout curved forged-iron tang + warm stitched dark-leather grip wraps fully framed in viewport (ZERO red plastic loops!)
        parts.push({ pos: rotPt(-dir * 0.034, -0.072), scale: [0.038, 0.115, 0.026], col: forgedDark, rotZ: a + dir * 0.22, mat: MAT_DARK_IRON });
        parts.push({ pos: rotPt(-dir * 0.058, -0.145), scale: [0.048, 0.120, 0.034], col: leatherGrip, rotZ: a + dir * 0.10, mat: MAT_FABRIC });
        parts.push({ pos: rotPt(-dir * 0.059, -0.120), scale: [0.052, 0.018, 0.038], col: leatherStitch, rotZ: a + dir * 0.10, mat: MAT_FABRIC });
        parts.push({ pos: rotPt(-dir * 0.060, -0.168), scale: [0.052, 0.018, 0.038], col: leatherStitch, rotZ: a + dir * 0.10, mat: MAT_FABRIC });
        parts.push({ pos: rotPt(-dir * 0.056, -0.205), scale: [0.044, 0.026, 0.032], col: forgedDark, rotZ: a + dir * 0.10, mat: MAT_DARK_IRON });
      };
      // Strictly separated Z offsets (+0.015 vs -0.015) guarantee ZERO z-fighting between blades!
      addShearHalf(+1, +0.015);
      addShearHalf(-1, -0.015);
      // Prominent forged brass/bronze central pivot rivet & washer collar
      parts.push({ pos: [0, pivY, 0], scale: [0.054, 0.054, 0.058], col: brass, mat: MAT_GOLD });
      parts.push({ pos: [0, pivY, 0], scale: [0.028, 0.028, 0.068], col: [0.58, 0.42, 0.14], mat: MAT_GOLD });
    } else if (mt === 'flat' && def) {
      // Sculpted 3D Layered Voxel Models for Food, Ingots, Gems, Armor, Arrows & Utility (ZERO flat planes or plain cubes!)
      const ic = def.color ? hexToRgb(def.color) : [0.82, 0.80, 0.72];
      const ac = def.accent ? hexToRgb(def.accent) : [0.55, 0.52, 0.48];
      const icon = def.icon || '';
      if (icon === 'apple' || icon === 'golden_apple' || icon === 'enchanted_golden_apple') {
        const isGold = icon !== 'apple';
        const isEnch = icon === 'enchanted_golden_apple';
        const appleMat = isGold ? MAT_GOLD : MAT_FABRIC;
        const em = isEnch ? 0.24 : (isGold ? 0.08 : 0.0);
        parts.push({ pos: [0, 0.0, 0], scale: [0.22, 0.20, 0.22], col: ic, mat: appleMat, em });
        parts.push({ pos: [0, 0.0, 0], scale: [0.245, 0.14, 0.18], col: ic, mat: appleMat, em });
        parts.push({ pos: [0, 0.13, 0], scale: [0.032, 0.08, 0.032], col: [0.44, 0.26, 0.12], mat: MAT_WOOD });
        parts.push({ pos: [0.06, 0.145, 0.02], scale: [0.09, 0.035, 0.05], col: isGold ? [0.96, 0.84, 0.30] : ac, rotZ: -0.25, mat: appleMat, em: isEnch ? 0.2 : 0 });
      } else if (icon === 'bread') {
        parts.push({ pos: [0, -0.02, 0], scale: [0.28, 0.14, 0.18], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0, 0.04, 0], scale: [0.24, 0.08, 0.15], col: [0.90, 0.68, 0.34], mat: MAT_FABRIC });
        parts.push({ pos: [-0.06, 0.08, 0], scale: [0.032, 0.02, 0.14], col: ac, rotY: 0.3, mat: MAT_FABRIC });
        parts.push({ pos: [0.05, 0.08, 0], scale: [0.032, 0.02, 0.14], col: ac, rotY: 0.3, mat: MAT_FABRIC });
      } else if (icon === 'meat') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.26, 0.18, 0.085], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0.04, 0.03, 0.015], scale: [0.16, 0.10, 0.078], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [-0.08, -0.03, 0.01], scale: [0.08, 0.07, 0.082], col: [0.94, 0.90, 0.84], mat: MAT_STONE });
      } else if (icon === 'porkchop') {
        // Curved sculpted 3D Porkchop cut: bold meat core, slim pale fat rim along top edge & small ivory bone tab
        parts.push({ pos: [0.01, -0.005, 0], scale: [0.26, 0.16, 0.072], col: ic, rotZ: -0.18, mat: MAT_FABRIC });
        parts.push({ pos: [0.02, 0.075, 0.0], scale: [0.22, 0.036, 0.074], col: ac, rotZ: -0.18, mat: MAT_FABRIC });
        parts.push({ pos: [0.04, 0.005, 0.018], scale: [0.10, 0.036, 0.052], col: ac, rotZ: -0.18, mat: MAT_FABRIC });
        parts.push({ pos: [-0.115, -0.05, 0.0], scale: [0.072, 0.044, 0.060], col: [0.96, 0.93, 0.87], rotZ: -0.18, mat: MAT_STONE });
      } else if (icon === 'cookie') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.24, 0.22, 0.052], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0, 0.0, 0], scale: [0.26, 0.15, 0.048], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [-0.05, 0.04, 0.028], scale: [0.04, 0.04, 0.018], col: ac, mat: MAT_STONE });
        parts.push({ pos: [0.05, 0.02, 0.028], scale: [0.04, 0.04, 0.018], col: ac, mat: MAT_STONE });
        parts.push({ pos: [-0.02, -0.05, 0.028], scale: [0.04, 0.04, 0.018], col: ac, mat: MAT_STONE });
      } else if (icon === 'kelp') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.21, 0.25, 0.055], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [-0.04, 0.01, 0.02], scale: [0.055, 0.21, 0.042], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [0.045, -0.01, 0.02], scale: [0.05, 0.19, 0.042], col: ac, mat: MAT_FABRIC });
      } else if (icon === 'rotten_flesh') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.25, 0.17, 0.072], col: ic, rotZ: 0.12, mat: MAT_FABRIC });
        parts.push({ pos: [-0.05, 0.03, 0.018], scale: [0.09, 0.065, 0.065], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [0.06, -0.03, 0.018], scale: [0.08, 0.055, 0.065], col: ac, mat: MAT_FABRIC });
      } else if (icon === 'carrot') {
        parts.push({ pos: [0, 0.04, 0], scale: [0.11, 0.14, 0.11], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0, -0.06, 0], scale: [0.08, 0.12, 0.08], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0, -0.15, 0], scale: [0.045, 0.09, 0.045], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [-0.03, 0.15, 0], scale: [0.06, 0.10, 0.05], col: ac, rotZ: 0.32, mat: MAT_FABRIC });
        parts.push({ pos: [0.03, 0.15, 0], scale: [0.06, 0.10, 0.05], col: ac, rotZ: -0.32, mat: MAT_FABRIC });
      } else if (icon === 'melon') {
        parts.push({ pos: [0, -0.08, 0], scale: [0.28, 0.045, 0.075], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [0, -0.04, 0], scale: [0.25, 0.032, 0.072], col: [0.92, 0.95, 0.86], mat: MAT_FABRIC });
        parts.push({ pos: [0, 0.03, 0], scale: [0.22, 0.12, 0.068], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0, 0.11, 0], scale: [0.12, 0.065, 0.064], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [-0.04, 0.03, 0.038], scale: [0.025, 0.032, 0.015], col: [0.16, 0.14, 0.12], mat: MAT_STONE });
        parts.push({ pos: [0.05, 0.05, 0.038], scale: [0.025, 0.032, 0.015], col: [0.16, 0.14, 0.12], mat: MAT_STONE });
      } else if (icon === 'fish') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.24, 0.13, 0.075], col: ic, mat: MAT_CRYSTAL });
        parts.push({ pos: [-0.15, 0.0, 0], scale: [0.09, 0.16, 0.045], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [0.02, 0.09, 0], scale: [0.10, 0.055, 0.038], col: ac, mat: MAT_FABRIC });
        parts.push({ pos: [0.08, 0.02, 0.042], scale: [0.032, 0.032, 0.015], col: [0.10, 0.12, 0.16], mat: MAT_STONE });
      } else if (icon === 'bowl') {
        parts.push({ pos: [0, -0.05, 0], scale: [0.24, 0.08, 0.24], col: [0.54, 0.34, 0.16], mat: MAT_WOOD });
        parts.push({ pos: [0, 0.01, 0], scale: [0.28, 0.06, 0.28], col: [0.62, 0.40, 0.20], mat: MAT_WOOD });
        parts.push({ pos: [0, 0.042, 0], scale: [0.23, 0.032, 0.23], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0.04, 0.062, 0.02], scale: [0.06, 0.022, 0.06], col: ac, mat: MAT_FABRIC });
      } else if (icon === 'ingot') {
        parts.push({ pos: [0, -0.02, 0], scale: [0.28, 0.085, 0.15], col: ic, mat: MAT_IRON });
        parts.push({ pos: [0, 0.035, 0], scale: [0.23, 0.048, 0.115], col: ic.map((v) => Math.min(1, v * 1.12)), mat: MAT_GOLD });
        parts.push({ pos: [0, -0.062, 0], scale: [0.29, 0.022, 0.16], col: ac, mat: MAT_DARK_IRON });
      } else if (icon === 'diamond' || icon === 'gem' || icon === 'crystal') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.19, 0.22, 0.13], col: ic, mat: MAT_CRYSTAL, em: 0.14 });
        parts.push({ pos: [0, 0.0, 0], scale: [0.24, 0.14, 0.10], col: ic, mat: MAT_CRYSTAL, em: 0.12 });
        parts.push({ pos: [0, 0.12, 0], scale: [0.12, 0.07, 0.08], col: ic.map((v) => Math.min(1, v * 1.2)), mat: MAT_CRYSTAL, em: 0.18 });
        parts.push({ pos: [0, -0.12, 0], scale: [0.10, 0.07, 0.08], col: ac, mat: MAT_CRYSTAL });
      } else if (icon === 'arrow') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.026, 0.48, 0.026], col: [0.64, 0.44, 0.22], mat: MAT_WOOD });
        parts.push({ pos: [0, 0.26, 0], scale: [0.072, 0.095, 0.036], col: [0.76, 0.80, 0.86], mat: MAT_IRON });
        parts.push({ pos: [0, -0.21, 0], scale: [0.10, 0.10, 0.024], col: [0.96, 0.96, 0.98], mat: MAT_FABRIC });
      } else if (icon === 'wheat' || icon === 'rice') {
        parts.push({ pos: [-0.06, 0.02, 0], scale: [0.042, 0.34, 0.042], col: ic, rotZ: 0.16, mat: MAT_FABRIC });
        parts.push({ pos: [0.0, 0.04, 0.01], scale: [0.048, 0.38, 0.048], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0.06, 0.02, 0], scale: [0.042, 0.34, 0.042], col: ic, rotZ: -0.16, mat: MAT_FABRIC });
        parts.push({ pos: [0, -0.05, 0], scale: [0.16, 0.048, 0.078], col: ac, mat: MAT_WOOD });
      } else if (icon === 'potato' || icon === 'beetroot') {
        parts.push({ pos: [0, -0.01, 0], scale: [0.22, 0.17, 0.16], col: ic, mat: MAT_FABRIC });
        parts.push({ pos: [0.02, 0.01, 0], scale: [0.17, 0.20, 0.14], col: ic, mat: MAT_FABRIC });
        if (icon === 'beetroot') {
          parts.push({ pos: [-0.03, 0.14, 0], scale: [0.05, 0.10, 0.04], col: ac, rotZ: 0.28, mat: MAT_FABRIC });
          parts.push({ pos: [0.03, 0.14, 0], scale: [0.05, 0.10, 0.04], col: ac, rotZ: -0.28, mat: MAT_FABRIC });
        }
      } else if (icon === 'stick' || icon === 'bone') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.055, 0.44, 0.055], col: ic, rotZ: -0.25, mat: icon === 'bone' ? MAT_STONE : MAT_WOOD });
        if (icon === 'bone') {
          parts.push({ pos: [0.06, 0.21, 0], scale: [0.12, 0.058, 0.068], col: ic, rotZ: -0.25, mat: MAT_STONE });
          parts.push({ pos: [-0.06, -0.21, 0], scale: [0.12, 0.058, 0.068], col: ic, rotZ: -0.25, mat: MAT_STONE });
        }
      } else if (icon === 'bottle') {
        parts.push({ pos: [0, -0.03, 0], scale: [0.19, 0.19, 0.19], col: [0.76, 0.90, 0.98], mat: MAT_GLASS });
        parts.push({ pos: [0, 0.10, 0], scale: [0.09, 0.11, 0.09], col: [0.84, 0.94, 1.0], mat: MAT_GLASS });
        parts.push({ pos: [0, 0.17, 0], scale: [0.11, 0.03, 0.11], col: [0.88, 0.96, 1.0], mat: MAT_GLASS });
      } else if (icon === 'coal' || icon === 'flint') {
        parts.push({ pos: [0, 0.0, 0], scale: [0.20, 0.18, 0.14], col: ic, mat: MAT_STONE });
        parts.push({ pos: [0.05, 0.04, 0.02], scale: [0.13, 0.14, 0.12], col: ac, rotZ: -0.25, mat: MAT_STONE });
        parts.push({ pos: [-0.05, -0.04, 0.01], scale: [0.14, 0.11, 0.11], col: ic, rotZ: 0.20, mat: MAT_STONE });
      } else if (def.armorSlot) {
        const aMat = (def.armorTier === 'diamond' || def.armorTier === 'emerald') ? MAT_CRYSTAL
          : (def.armorTier === 'gold' ? MAT_GOLD : (def.armorTier === 'iron' ? MAT_IRON : MAT_FABRIC));
        if (def.armorSlot === 'helmet') {
          parts.push({ pos: [0, 0.06, 0], scale: [0.24, 0.18, 0.22], col: ic, mat: aMat });
          parts.push({ pos: [-0.09, -0.05, 0], scale: [0.065, 0.12, 0.20], col: ac, mat: aMat });
          parts.push({ pos: [0.09, -0.05, 0], scale: [0.065, 0.12, 0.20], col: ac, mat: aMat });
          parts.push({ pos: [0, 0.15, 0], scale: [0.06, 0.05, 0.23], col: ac, mat: aMat });
        } else if (def.armorSlot === 'chestplate') {
          parts.push({ pos: [0, 0.0, 0], scale: [0.24, 0.30, 0.14], col: ic, mat: aMat });
          parts.push({ pos: [-0.15, 0.07, 0], scale: [0.10, 0.14, 0.13], col: ac, mat: aMat });
          parts.push({ pos: [0.15, 0.07, 0], scale: [0.10, 0.14, 0.13], col: ac, mat: aMat });
          parts.push({ pos: [0, 0.02, 0.075], scale: [0.14, 0.12, 0.028], col: ac, mat: aMat });
        } else if (def.armorSlot === 'leggings') {
          parts.push({ pos: [0, 0.11, 0], scale: [0.24, 0.09, 0.14], col: ac, mat: aMat });
          parts.push({ pos: [-0.065, -0.05, 0], scale: [0.095, 0.26, 0.13], col: ic, mat: aMat });
          parts.push({ pos: [0.065, -0.05, 0], scale: [0.095, 0.26, 0.13], col: ic, mat: aMat });
        } else {
          parts.push({ pos: [-0.08, -0.03, 0], scale: [0.11, 0.16, 0.16], col: ic, mat: aMat });
          parts.push({ pos: [0.08, -0.03, 0], scale: [0.11, 0.16, 0.16], col: ic, mat: aMat });
          parts.push({ pos: [-0.08, -0.10, 0.02], scale: [0.12, 0.045, 0.19], col: ac, mat: aMat });
          parts.push({ pos: [0.08, -0.10, 0.02], scale: [0.12, 0.045, 0.19], col: ac, mat: aMat });
        }
      } else {
        // Multi-layered sculpted 3D item crest (never a flat plane!)
        parts.push({ pos: [0, 0.02, 0], scale: [0.21, 0.21, 0.088], col: ic, mat: MAT_STONE });
        parts.push({ pos: [0, 0.02, 0], scale: [0.25, 0.13, 0.068], col: ic, mat: MAT_STONE });
        parts.push({ pos: [0, -0.06, 0.018], scale: [0.13, 0.10, 0.072], col: ac, mat: MAT_WOOD });
        parts.push({ pos: [0, 0.05, 0.048], scale: [0.09, 0.09, 0.028], col: ic.map((v) => Math.min(1, v * 1.15)), mat: MAT_CRYSTAL });
      }
    } else {
      // Bare sculpted player arm when empty right hand
      parts.push({ pos: [0.02, -0.18, 0.04], scale: [0.16, 0.22, 0.16], col: [0.22, 0.44, 0.56], mat: MAT_FABRIC });
      parts.push({ pos: [0.02, -0.08, 0.03], scale: [0.168, 0.045, 0.168], col: [0.16, 0.34, 0.46], mat: MAT_FABRIC });
      parts.push({ pos: [0.02, 0.05, 0.02], scale: [0.135, 0.28, 0.135], col: [0.76, 0.58, 0.45], mat: [0.0, 0.85, 0, 0.65] });
    }
    return { parts, glows };
  }

  _getDropBlockMesh(def) {
    if (!def || !def.isBlock) return null;
    if (this._dropMeshCache?.has(def.id)) return this._dropMeshCache.get(def.id);

    const verts = [];
    const addBox = (cx, cy, cz, hx, hy, hz, tTop, tBot, tSide, tFront) => {
      const addFace = (pts, n, layer) => {
        const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          verts.push(pts[k][0], pts[k][1], pts[k][2], n[0], n[1], n[2], uvs[k][0], uvs[k][1], layer);
        }
      };
      const x0 = cx - hx, x1 = cx + hx;
      const y0 = cy - hy, y1 = cy + hy;
      const z0 = cz - hz, z1 = cz + hz;
      addFace([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], tTop);
      addFace([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [0, -1, 0], tBot);
      addFace([[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]], [1, 0, 0], tSide);
      addFace([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], tSide);
      addFace([[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]], [0, 0, 1], tFront);
      addFace([[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]], [0, 0, -1], tSide);
    };

    const tTop = def.texTop ?? def.texSide ?? 0;
    const tBot = def.texBottom ?? def.texTop ?? def.texSide ?? 0;
    const tSide = def.texSide ?? def.texTop ?? 0;
    const tFront = def.texFront ?? tSide;
    const r = def.render;

    if (r === RENDER.FENCE) {
      // Miniature textured 3D Fence: 2 vertical posts + 2 horizontal bars (never a white cube!)
      addBox(-0.11, 0.0, 0.0, 0.045, 0.16, 0.045, tTop, tBot, tSide, tSide);
      addBox(0.11, 0.0, 0.0, 0.045, 0.16, 0.045, tTop, tBot, tSide, tSide);
      addBox(0.0, 0.075, 0.0, 0.17, 0.032, 0.028, tTop, tBot, tSide, tSide);
      addBox(0.0, -0.055, 0.0, 0.17, 0.032, 0.028, tTop, tBot, tSide, tSide);
    } else if (r === RENDER.STAIR) {
      // Miniature textured stepped 3D Staircase
      addBox(0.0, -0.075, 0.0, 0.15, 0.075, 0.15, tTop, tBot, tSide, tSide);
      addBox(0.0, 0.075, -0.075, 0.15, 0.075, 0.075, tTop, tBot, tSide, tSide);
    } else if (r === RENDER.DOOR) {
      // Miniature 2-panel textured Timber Door
      addBox(0.0, 0.095, 0.0, 0.11, 0.095, 0.026, tSide, tSide, tSide, TEX.DOOR_TOP ?? tFront);
      addBox(0.0, -0.095, 0.0, 0.11, 0.095, 0.026, tSide, tSide, tSide, TEX.DOOR ?? tSide);
    } else if (r === RENDER.PAD || r === RENDER.RAIL || r === RENDER.REPEATER) {
      addBox(0.0, -0.06, 0.0, 0.16, 0.032, 0.16, tTop, tBot, tSide, tFront);
    } else if (r === RENDER.BUTTON) {
      addBox(0.0, 0.0, 0.0, 0.11, 0.06, 0.08, tTop, tBot, tSide, tFront);
    } else if (r === RENDER.ENCHANT_TABLE) {
      addBox(0.0, -0.03, 0.0, 0.15, 0.115, 0.15, tTop, tBot, tSide, tFront);
    } else if (r === RENDER.CROSS || r === RENDER.LADDER || r === RENDER.CHAIN || r === RENDER.REDSTONE_WIRE) {
      // Double-sided textured upright voxel card (zero blank cube, alpha cutout preserved!)
      const h = 0.16;
      addBox(0.0, 0.0, 0.0, h, h, 0.016, tSide, tSide, tSide, tSide);
    } else {
      // Crisp per-face textured 3D miniature block (exact top, bottom, sides, front from albedoTex!)
      const h = 0.148;
      addBox(0.0, 0.0, 0.0, h, h, h, tTop, tBot, tSide, tFront);
    }

    const data = new Float32Array(verts);
    const entry = { data, count: verts.length / 9 };
    this._dropMeshCache?.set(def.id, entry);
    return entry;
  }

  _renderDroppedItems(world, proj, view, viewProj, sky, time, camPos, fogStart, fogEnd) {
    const drops = world?.droppedItems;
    if (!drops || !drops.length) return;
    const gl = this.gl;

    const texturedDrops = [];
    const sculptedDrops = [];

    for (let di = 0; di < drops.length; di++) {
      const d = drops[di];
      if (!d?.item) continue;
      // Cull distant drops cleanly
      const distSq = (d.x - camPos[0]) ** 2 + (d.y - camPos[1]) ** 2 + (d.z - camPos[2]) ** 2;
      if (distSq > 72 * 72) continue;

      const def = getDef(d.item.id);
      if (!def) continue;
      const spec = getViewmodelSpec(d.item.id);
      const useTexturedBlock = Boolean(
        def.isBlock &&
        spec.meshType === 'block' &&
        !isBedBlock(d.item.id) &&
        !isAnvilBlock(d.item.id) &&
        !isTorchBlock(d.item.id) &&
        d.item.id !== B.LANTERN &&
        d.item.id !== B.REDSTONE_TORCH &&
        d.item.id !== B.REDSTONE_TORCH_OFF
      );
      if (useTexturedBlock) texturedDrops.push({ d, def, di });
      else sculptedDrops.push({ d, def, spec, di });
    }

    const amb = 0.38 + 0.44 * sky.dayFactor;

    // Pass A: Real Per-Face Textured 3D Dropped Blocks (Birch Log, Oak Fence, Planks, Ores, Cobble, etc.)
    if (texturedDrops.length > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pbrTex);

      gl.useProgram(this.progViewmodel.program);
      const vu = this.progViewmodel.u;
      gl.uniformMatrix4fv(vu.uProj, false, proj);
      gl.uniform1i(vu.uAlbedoTex, 0);
      gl.uniform1i(vu.uPbrTex, 2);
      // Transform world sun direction into camera view space so shading matches terrain sunlight!
      const lx = view[0] * sky.sunDir[0] + view[4] * sky.sunDir[1] + view[8] * sky.sunDir[2];
      const ly = view[1] * sky.sunDir[0] + view[5] * sky.sunDir[1] + view[9] * sky.sunDir[2];
      const lz = view[2] * sky.sunDir[0] + view[6] * sky.sunDir[1] + view[10] * sky.sunDir[2];
      if (vu.uLightDir) gl.uniform3fv(vu.uLightDir, [lx, ly, lz]);
      gl.uniform3fv(vu.uSunColor, [sky.sunColor[0] * sky.sunIntensity, sky.sunColor[1] * sky.sunIntensity, sky.sunColor[2] * sky.sunIntensity]);
      gl.uniform3fv(vu.uAmbient, [amb, amb, amb * 1.05]);

      gl.bindVertexArray(this.dropVao);
      let lastUploadedId = -1;
      for (let i = 0; i < texturedDrops.length; i++) {
        const { d, def, di } = texturedDrops[i];
        const mesh = this._getDropBlockMesh(def);
        if (!mesh || mesh.count <= 0) continue;
        if (lastUploadedId !== def.id) {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.dropVbo);
          gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
          lastUploadedId = def.id;
        }
        const bob = Math.sin(time * 3.4 + di * 1.1) * 0.08;
        const spin = time * 1.9 + di * 0.7;
        let wm = M4.identity(M4.create());
        wm = M4.translate(wm, wm, d.x, d.y + 0.25 + bob, d.z);
        wm = M4.rotateY(wm, wm, spin);
        const mv = M4.multiply(M4.create(), view, wm);
        gl.uniformMatrix4fv(vu.uModel, false, mv);
        gl.uniform3fv(vu.uTint, (def.tintGrass || def.tintFoliage) ? [0.48, 0.76, 0.34] : [1.0, 1.0, 1.0]);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      }
      gl.bindVertexArray(null);
      gl.enable(gl.CULL_FACE);
    }

    // Pass B: Sculpted Multi-Part 3D Dropped Items (Swords, Tools, Ingots, Coal, Food, Iron Shears, Boat, Totem, Beds, Anvil, Torches!)
    if (sculptedDrops.length > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.useProgram(this.progSolid.program);
      const su = this.progSolid.u;
      gl.uniformMatrix4fv(su.uViewProj, false, viewProj);
      gl.uniform3fv(su.uSunDir, sky.sunDir);
      const sScale = Math.min(0.85, 0.34 + sky.sunIntensity * 0.38);
      gl.uniform3fv(su.uSunColor, [sky.sunColor[0] * sScale, sky.sunColor[1] * sScale, sky.sunColor[2] * sScale]);
      gl.uniform3fv(su.uAmbient, [amb * 0.72, amb * 0.72, amb * 0.76]);
      gl.uniform3fv(su.uSkyHorizon, sky.skyHorizon);
      gl.uniform3fv(su.uCamPos, camPos);
      gl.uniform1f(su.uFogStart, fogStart);
      gl.uniform1f(su.uFogEnd, fogEnd);
      gl.uniform1f(su.uRimPower, 0.14);
      gl.uniform1f(su.uAlpha, 1.0);
      if (su.uNightVision) gl.uniform1f(su.uNightVision, 0.0);
      if (su.uTime) gl.uniform1f(su.uTime, time);
      gl.bindVertexArray(this.cubeVao);

      for (let i = 0; i < sculptedDrops.length; i++) {
        const { d, def, spec, di } = sculptedDrops[i];
        const built = this._buildViewmodelParts(d.item, spec, { time, crossbowLoaded: Boolean(d.item.charged) });
        if (!built?.parts?.length) continue;

        const bob = Math.sin(time * 3.4 + di * 1.1) * 0.08;
        const spin = time * 1.9 + di * 0.7;
        const isEnch = isItemEnchanted(d.item) || d.item.id === ITEM.ENCHANTED_BOOK;
        const glintRgb = isEnch ? parseColorToRgb(getEnchantGlintColor(d.item.id)) : [0.75, 0.52, 0.99];
        if (su.uGlintColor) gl.uniform3fv(su.uGlintColor, glintRgb);
        if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, isEnch ? 0.85 : 0.0);

        const dropScale = (spec.meshType === 'bed' || spec.meshType === 'anvil' || spec.meshType === 'boat') ? 0.62
          : (spec.category === 'TOOL' || spec.category === 'SHIELD') ? 0.52 : 0.78;
        let baseMat = M4.identity(M4.create());
        baseMat = M4.translate(baseMat, baseMat, d.x, d.y + 0.27 + bob, d.z);
        baseMat = M4.rotateY(baseMat, baseMat, spin);
        baseMat = M4.scale(baseMat, baseMat, dropScale, dropScale, dropScale);

        for (let pi = 0; pi < built.parts.length; pi++) {
          const part = built.parts[pi];
          let m = M4.translate(M4.create(), baseMat, part.pos[0], part.pos[1], part.pos[2]);
          if (part.rotZ) m = M4.rotateZ(m, m, part.rotZ);
          if (part.rotY) m = M4.rotateY(m, m, part.rotY);
          if (part.rotX) m = M4.rotateX(m, m, part.rotX);
          m = M4.scale(m, m, Math.abs(part.scale[0]), Math.abs(part.scale[1]), Math.abs(part.scale[2]));
          gl.uniformMatrix4fv(su.uModel, false, m);
          gl.uniform1f(su.uEmissive, part.em || 0.0);
          if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, part.col);
          if (su.uMatParams) gl.uniform4fv(su.uMatParams, part.mat || [0.15, 0.65, 0, 0.85]);
          gl.drawArrays(gl.TRIANGLES, 0, 36);
        }
      }

      if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, 0.0);
      if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, [1.0, 1.0, 1.0]);
      if (su.uMatParams) gl.uniform4fv(su.uMatParams, [0.0, 0.85, 0.0, 0.0]);
      gl.bindVertexArray(null);
    }
  }

  _renderViewmodel(
    aspect, heldItem, swingProg, walkBob, sky, time,
    offhandItem = null, shieldBlocking = false, crossbowLoaded = false, crossbowCharge = 0, crouchOffset = 0,
    bowDrawing = false, bowCharge = 0, bowHand = null, extraFx = {}
  ) {
    const gl = this.gl;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    const vmProj = M4.perspective(M4.create(), (56 * Math.PI) / 180, aspect, 0.05, 10.0);
    const amb = 0.36 + 0.40 * sky.dayFactor;
    const vmSunScale = Math.min(0.72, 0.28 + sky.sunIntensity * 0.36);
    const vmAmbScale = 0.24 + 0.24 * sky.dayFactor;

    const drawParts = (parts, baseMat, side, rimPow, glintRgb, glintStr) => {
      const s = side < 0 ? -1 : 1;
      gl.useProgram(this.progSolid.program);
      const su = this.progSolid.u;
      gl.uniformMatrix4fv(su.uViewProj, false, vmProj);
      // Mirror light X identically with hand side so L-HAND & R-HAND receive 100% identical specular & bevel shading!
      gl.uniform3fv(su.uSunDir, [0.40 * s, 0.76, 0.52]);
      gl.uniform3fv(su.uSunColor, [sky.sunColor[0] * vmSunScale, sky.sunColor[1] * vmSunScale, sky.sunColor[2] * vmSunScale]);
      gl.uniform3fv(su.uAmbient, [vmAmbScale, vmAmbScale, vmAmbScale * 1.05]);
      gl.uniform3fv(su.uSkyHorizon, sky.skyHorizon);
      gl.uniform3fv(su.uCamPos, [0, 0, 0]);
      gl.uniform1f(su.uFogStart, 9000.0);
      gl.uniform1f(su.uFogEnd, 9999.0);
      gl.uniform1f(su.uRimPower, rimPow);
      gl.uniform1f(su.uAlpha, 1.0);
      if (su.uNightVision) gl.uniform1f(su.uNightVision, 0.0);
      if (su.uGlintColor) gl.uniform3fv(su.uGlintColor, glintRgb || [0.75, 0.52, 0.99]);
      if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, glintStr || 0.0);
      if (su.uTime) gl.uniform1f(su.uTime, time);
      gl.bindVertexArray(this.cubeVao);

      for (const part of parts) {
        let m = M4.translate(M4.create(), baseMat, part.pos[0] * s, part.pos[1], part.pos[2]);
        if (part.rotZ) m = M4.rotateZ(m, m, part.rotZ * s);
        if (part.rotY) m = M4.rotateY(m, m, part.rotY * s);
        if (part.rotX) m = M4.rotateX(m, m, part.rotX);
        m = M4.scale(m, m, Math.abs(part.scale[0]), Math.abs(part.scale[1]), Math.abs(part.scale[2]));
        gl.uniformMatrix4fv(su.uModel, false, m);
        gl.uniform1f(su.uEmissive, part.em || 0.0);
        if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, part.col);
        if (su.uMatParams) gl.uniform4fv(su.uMatParams, part.mat || [0.15, 0.65, 0, 0.85]);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
      }
      if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, 0.0);
      if (su.uBaseColor) gl.uniform3fv(su.uBaseColor, [1.0, 1.0, 1.0]);
      if (su.uMatParams) gl.uniform4fv(su.uMatParams, [0.0, 0.85, 0.0, 0.0]);
      gl.bindVertexArray(null);
    };

    const drawGlowHalos = (glows, baseMat, side) => {
      if (!glows || glows.length === 0) return;
      const s = side < 0 ? -1 : 1;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // AdditiveBlending warm glow aura!
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.progGlow.program);
      const gu = this.progGlow.u;
      gl.uniformMatrix4fv(gu.uProj, false, vmProj);
      gl.uniform1f(gu.uTime, time);
      gl.bindVertexArray(this.quadVao);

      for (const g of glows) {
        const lx = g.pos[0] * s;
        const ly = g.pos[1];
        const lz = g.pos[2];
        // Transform local glow center through baseMat into camera view space
        const vx = baseMat[0] * lx + baseMat[4] * ly + baseMat[8] * lz + baseMat[12];
        const vy = baseMat[1] * lx + baseMat[5] * ly + baseMat[9] * lz + baseMat[13];
        const vz = baseMat[2] * lx + baseMat[6] * ly + baseMat[10] * lz + baseMat[14];
        gl.uniform3fv(gu.uCenterView, [vx, vy, vz]);
        gl.uniform1f(gu.uSize, g.size);
        gl.uniform3fv(gu.uColorCore, g.core);
        gl.uniform3fv(gu.uColorOuter, g.outer);
        gl.uniform1f(gu.uIntensity, g.intensity);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      gl.bindVertexArray(null);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    };

    const drawTexturedBlock = (def, side, model) => {
      const s = side < 0 ? -1 : 1;
      const isLeft = s < 0;
      const cacheKey = isLeft ? '_vmCachedBlockL' : '_vmCachedBlock';
      const vbo = isLeft ? this.vmVboL : this.vmVbo;
      const vao = isLeft ? this.vmVaoL : this.vmVao;
      if (this[cacheKey] !== def.id) {
        this[cacheKey] = def.id;
        const verts = [];
        const addFace = (pts, n, layer) => {
          const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
          for (const k of [0, 1, 2, 0, 2, 3]) {
            verts.push(...pts[k], ...n, uvs[k][0], uvs[k][1], layer);
          }
        };
        const half = 0.26;
        addFace([[-half, half, -half], [-half, half, half], [half, half, half], [half, half, -half]], [0, 1, 0], def.texTop);
        addFace([[-half, -half, half], [-half, -half, -half], [half, -half, -half], [half, -half, half]], [0, -1, 0], def.texBottom);
        addFace([[half, half, half], [half, -half, half], [half, -half, -half], [half, half, -half]], [1, 0, 0], def.texSide);
        addFace([[-half, half, -half], [-half, -half, -half], [-half, -half, half], [-half, half, half]], [-1, 0, 0], def.texSide);
        addFace([[-half, half, half], [-half, -half, half], [half, -half, half], [half, half, half]], [0, 0, 1], def.texFront ?? def.texSide);
        addFace([[half, half, -half], [half, -half, -half], [-half, -half, -half], [-half, half, -half]], [0, 0, -1], def.texSide);

        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
      }

      // Explicitly rebind PBR atlas textures on every draw so hand swaps never read stale texture units!
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pbrTex);

      gl.useProgram(this.progViewmodel.program);
      const vu = this.progViewmodel.u;
      gl.uniformMatrix4fv(vu.uProj, false, vmProj);
      gl.uniformMatrix4fv(vu.uModel, false, model);
      gl.uniform1i(vu.uAlbedoTex, 0);
      gl.uniform1i(vu.uPbrTex, 2);
      if (vu.uLightDir) gl.uniform3fv(vu.uLightDir, [0.42 * s, 0.78, 0.48]);
      gl.uniform3fv(vu.uSunColor, [sky.sunColor[0] * sky.sunIntensity, sky.sunColor[1] * sky.sunIntensity, sky.sunColor[2] * sky.sunIntensity]);
      gl.uniform3fv(vu.uAmbient, [amb, amb, amb * 1.06]);
      gl.uniform3fv(vu.uTint, def.tintGrass || def.tintFoliage ? [0.48, 0.76, 0.34] : [1, 1, 1]);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.bindVertexArray(null);
    };

    const renderHand = (side, item) => {
      const s = side < 0 ? -1 : 1;
      const handName = s > 0 ? 'main' : 'offhand';
      const itemId = item ? item.id : null;
      const def = itemId != null ? getDef(itemId) : null;
      const isBowHand = Boolean(bowDrawing && bowHand === handName);
      const isXbowHand = Boolean(extraFx.crossbowDrawing && extraFx.crossbowHand === handName);
      const isTriHand = Boolean(extraFx.tridentDrawing && extraFx.tridentHand === handName);
      const itemXbowLoaded = def?.toolType === 'crossbow' ? Boolean(item?.charged || (crossbowLoaded && s > 0)) : false;
      const xform = this.computeViewmodelTransform(itemId, s, {
        swingProg, walkBob, crouchOffset, shieldBlocking, time,
        bowDrawing: isBowHand, bowCharge: isBowHand ? bowCharge : 0, bowHand,
        crossbowDrawing: isXbowHand, crossbowCharge: isXbowHand ? crossbowCharge : 0, crossbowHand: extraFx.crossbowHand,
        tridentDrawing: isTriHand, tridentCharge: isTriHand ? (extraFx.tridentCharge || 0) : 0, tridentHand: extraFx.tridentHand,
        riptideTimer: extraFx.riptideTimer || 0,
        eating: extraFx.eating || null,
      });
      const { spec, model } = xform;

      if (spec.meshType === 'block' && def && def.isBlock) {
        drawTexturedBlock(def, s, model);
        return {
          ...xform,
          itemId,
          partCount: 1,
          emissiveCount: 0,
          glowCount: 0,
          isTexturedBlock: true,
          blockHalfExtent: 0.26,
          partSignature: `block:${def.id}:${def.texTop}:${def.texSide}:${def.texFront ?? def.texSide}`,
        };
      }

      const built = this._buildViewmodelParts(item, spec, {
        time,
        crossbowLoaded: itemXbowLoaded,
        crossbowCharge: isXbowHand ? crossbowCharge : 0,
        bowDrawing: isBowHand,
        bowCharge: isBowHand ? bowCharge : 0,
        shearsSnipTimer: extraFx.shearsSnipTimer || 0,
      });
      const { parts, glows } = built;
      const isEnch = Boolean(item && (isItemEnchanted(item) || item.id === ITEM.ENCHANTED_BOOK));
      const glintRgb = isEnch ? parseColorToRgb(getEnchantGlintColor(item.id)) : null;
      const rimPow = spec.category === 'TOOL' || spec.category === 'SHIELD' ? 0.16 : 0.06;
      // Draw soft radial glow aura BEHIND the solid 3D item parts so wrought iron & charcoal stay razor-sharp while warm light radiates around them!
      drawGlowHalos(glows, model, s);
      drawParts(parts, model, s, rimPow, glintRgb, isEnch ? 0.85 : 0.0);

      const emissiveCount = parts.reduce((acc, pt) => acc + ((pt.em || 0) > 0.01 ? 1 : 0), 0);
      // Symmetry-invariant geometry/material signature for verifying 100% L/R parity
      const partSignature = parts.map((pt) =>
        `${pt.scale.map((v) => v.toFixed(3)).join(',')}|${pt.col.map((v) => v.toFixed(2)).join(',')}|${(pt.em || 0).toFixed(2)}|${(pt.mat || []).join(',')}`
      ).join(';');

      return {
        ...xform,
        itemId,
        partCount: parts.length,
        emissiveCount,
        glowCount: glows.length,
        isTexturedBlock: false,
        partSignature,
        parts,
        glows,
      };
    };

    // 1. Right Hand (+1): always rendered (shows bare arm if empty)
    this._lastViewmodelDebug.right = renderHand(+1, heldItem);

    // 2. Left Hand (-1): rendered through the exact same high-detail pipeline when holding any off-hand item
    this._lastViewmodelDebug.left = offhandItem ? renderHand(-1, offhandItem) : null;
  }
}
