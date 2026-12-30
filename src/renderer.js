// ============================================================================
// AETHERCRAFT — Console-Grade WebGL2 Rendering Engine
// Shadow Maps, HDR Post-FX, Bloom, God Rays, Clouds, Viewmodel, Particles & Wildlife
// ============================================================================

import {
  B, BLOCKS, ITEM, ITEMS, TEX, CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL,
  BALANCE_CONFIG, getDef, isShieldItem, isBedBlock, isTorchBlock,
  isItemEnchanted, getEnchantGlintColor,
} from './constants.js';
import { BIOME } from './biomes.js';
import { STRUCT_TYPE } from './structures.js';
import {
  SHADOW_VERT, SHADOW_FRAG, WORLD_VERT, WORLD_FRAG,
  SKY_VERT, SKY_FRAG, CLOUD_VERT, CLOUD_FRAG,
  SOLID_VERT, SOLID_FRAG, VIEWMODEL_VERT, VIEWMODEL_FRAG,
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
  if (isBedBlock(itemId)) {
    return {
      category: 'BED',
      meshType: 'bed',
      scale: [1, 1, 1],
      offset: [0.54, -0.46, -1.04],
      rotation: [0.24, -0.56, 0.08],
    };
  }
  if (isTorchBlock(itemId) || itemId === B.LANTERN) {
    return {
      category: 'TORCH',
      meshType: itemId === B.LANTERN ? 'lantern' : 'torch',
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
  if (def.toolType === 'crossbow') {
    return {
      category: 'TOOL',
      meshType: 'crossbow',
      scale: [1, 1, 1],
      offset: [0.38, -0.36, -0.82],
      rotation: [0.0, -0.12, 0.0],
    };
  }
  if (
    def.toolType ||
    def.special === 'scanner' || def.special === 'excavator' || def.special === 'flint_steel' ||
    def.special === 'bucket' || def.special === 'water_bucket' || def.special === 'lava_bucket' ||
    def.special === 'saddle' || def.special === 'boat'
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
    meshType: (def.special === 'xp_bottle' || def.potionEffect) ? 'potion'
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
  constructor(canvas, atlas) {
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

    // Upload PBR texture arrays
    const tex = atlas.uploadToGL(gl);
    this.albedoTex = tex.albedoTex;
    this.normalTex = tex.normalTex;
    this.pbrTex = tex.pbrTex;

    // Compile shader programs
    this.progShadow = this._makeProgram(SHADOW_VERT, SHADOW_FRAG);
    this.progWorld = this._makeProgram(WORLD_VERT, WORLD_FRAG);
    this.progSky = this._makeProgram(SKY_VERT, SKY_FRAG);
    this.progCloud = this._makeProgram(CLOUD_VERT, CLOUD_FRAG);
    this.progSolid = this._makeProgram(SOLID_VERT, SOLID_FRAG);
    this.progViewmodel = this._makeProgram(VIEWMODEL_VERT, VIEWMODEL_FRAG);
    this.progCrack = this._makeProgram(CRACK_VERT, CRACK_FRAG);
    this.progBright = this._makeProgram(SKY_VERT, BRIGHT_FRAG);
    this.progBlur = this._makeProgram(SKY_VERT, BLUR_FRAG);
    this.progComposite = this._makeProgram(SKY_VERT, COMPOSITE_FRAG);

    // Geometry buffers
    this._initScreenQuad();
    this._initClouds();
    this._initPrimitives();
    this._initShadowFBO(this.settings.shadowSize);
    this.sceneFbo = null;
    this.width = 1;
    this.height = 1;

    // Dynamic VFX & Living World
    this.particles = [];
    this.entities = [];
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

    this.resize();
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
    const map = {
      [B.GRASS]: [0.42, 0.72, 0.28], [B.DIRT]: [0.50, 0.35, 0.22], [B.FARMLAND]: [0.34, 0.21, 0.12],
      [B.STONE]: [0.55, 0.57, 0.60], [B.SAND]: [0.88, 0.80, 0.58], [B.OAK_LOG]: [0.48, 0.34, 0.20],
      [B.OAK_PLANKS]: [0.68, 0.50, 0.30], [B.SPRUCE_PLANKS]: [0.42, 0.29, 0.18], [B.BIRCH_PLANKS]: [0.84, 0.78, 0.56],
      [B.CHERRY_PLANKS]: [0.90, 0.66, 0.72], [B.JUNGLE_PLANKS]: [0.68, 0.47, 0.36], [B.WITCHWOOD_PLANKS]: [0.38, 0.32, 0.42],
      [B.ACACIA_PLANKS]: [0.74, 0.39, 0.20], [B.OAK_STAIRS]: [0.68, 0.50, 0.30], [B.COBBLE_STAIRS]: [0.52, 0.54, 0.56],
      [B.STONE_BRICK_STAIRS]: [0.58, 0.60, 0.63], [B.SAKURA_LEAVES]: [0.96, 0.64, 0.78], [B.CHERRY_SAPLING]: [0.98, 0.68, 0.82],
      [B.AUTUMN_LEAVES]: [0.88, 0.44, 0.16], [B.SNOW_BLOCK]: [0.94, 0.97, 1.0], [B.AMETHYST_BLOCK]: [0.76, 0.42, 0.98],
      [B.GOLD_BLOCK]: [0.98, 0.80, 0.24], [B.DIAMOND_ORE]: [0.35, 0.92, 0.95], [B.TNT]: [0.86, 0.22, 0.18],
      [B.LAPIS_ORE]: [0.22, 0.48, 0.95], [B.REDSTONE_ORE]: [0.95, 0.22, 0.20], [B.EMERALD_ORE]: [0.20, 0.88, 0.42],
      [B.SLIME_BLOCK]: [0.48, 0.90, 0.38], [B.PUMPKIN]: [0.90, 0.50, 0.12], [B.MELON]: [0.55, 0.80, 0.28],
      [B.MELON_STEM]: [0.44, 0.72, 0.24], [B.WOOL_PINK]: [0.96, 0.62, 0.76], [B.BED_FOOT]: [0.82, 0.20, 0.22],
      [B.BED_HEAD]: [0.92, 0.88, 0.86], [B.FIRE]: [1.0, 0.56, 0.12], [B.ENCHANT_TABLE]: [0.16, 0.12, 0.26],
      [B.NETHERRACK]: [0.58, 0.22, 0.20], [B.END_STONE]: [0.88, 0.86, 0.62], [B.PURPUR]: [0.70, 0.48, 0.74],
      [B.PRESSURE_PLATE]: [0.60, 0.62, 0.65], [B.LEVER]: [0.52, 0.46, 0.38], [B.TRAPDOOR]: [0.58, 0.42, 0.24],
      [B.CARPET_RED]: [0.78, 0.18, 0.20], [B.BEE_NEST]: [0.86, 0.66, 0.24], [B.PINK_PETALS]: [0.98, 0.72, 0.84],
    };
    return map[id] || [0.62, 0.62, 0.66];
  }

  _makeMob(kind, x, y, z, extra = {}) {
    const specs = {
      deer:     { name: 'Forest Deer',        hp: 10, hostile: false, radius: 0.68, height: 1.45, color: [0.64, 0.44, 0.26] },
      horse:    { name: 'Wild Horse',         hp: 22, hostile: false, radius: 0.78, height: 1.68, color: [0.58, 0.36, 0.20] },
      sheep:    { name: 'Highland Sheep',     hp: 8,  hostile: false, radius: 0.65, height: 1.10, color: [0.92, 0.90, 0.86] },
      cow:      { name: 'Meadow Cow',         hp: 10, hostile: false, radius: 0.72, height: 1.28, color: [0.36, 0.25, 0.18] },
      pig:      { name: 'Wild Pig',           hp: 8,  hostile: false, radius: 0.62, height: 0.92, color: [0.95, 0.64, 0.66] },
      bird:     { name: 'Sky Gull',           hp: 4,  hostile: false, radius: 0.52, height: 0.55, color: [0.92, 0.94, 0.98] },
      fish:     { name: 'Tropical Reef Fish', hp: 4,  hostile: false, radius: 0.48, height: 0.48, color: [0.98, 0.44, 0.14] },
      villager: { name: 'Village Farmer',     hp: 20, hostile: false, radius: 0.54, height: 1.92, color: [0.58, 0.40, 0.24] },
      witch:    { name: 'Swamp Witch',        hp: 24, hostile: true,  radius: 0.56, height: 1.98, color: [0.34, 0.18, 0.48] },
      zombie:   { name: 'Cave Zombie',        hp: 20, hostile: true,  radius: 0.58, height: 1.85, color: [0.34, 0.60, 0.32] },
      spider:   { name: 'Cave Spider',        hp: 14, hostile: true,  radius: 0.82, height: 0.82, color: [0.18, 0.17, 0.22] },
      skeleton: { name: 'Skeleton Archer',    hp: 18, hostile: true,  radius: 0.56, height: 1.85, color: [0.88, 0.88, 0.84] },
      creeper:  { name: 'Creeper',            hp: 20, hostile: true,  radius: 0.54, height: 1.72, color: [0.24, 0.72, 0.22] },
    };
    const sp = specs[kind] || specs.sheep;
    const initYaw = extra.yaw ?? (Math.random() * Math.PI * 2);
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
      fleeTimer: 0,
      attackCooldown: 0,
      color: sp.color,
      ...sheepDefaults,
      ...horseDefaults,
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
      if (p.gravity > 0 && world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) !== B.AIR) {
        p.vy *= -0.25;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
    }

    // Guaranteed Village NPC Population (Villagers INSIDE houses, livestock in pens) & Intentional Landmark Hostiles!
    if (Math.random() < dt * 3.5) {
      const nearbyStructs = world.structures.getNearbyStructures(playerPos[0], playerPos[2], 1);
      for (const st of nearbyStructs) {
        const dSt = Math.hypot(st.x - playerPos[0], st.z - playerPos[2]);
        if (dSt > 58) continue;

        if (!isSubmerged && !isUnderground && (st.type === STRUCT_TYPE.VILLAGE || st.type === STRUCT_TYPE.DESERT_VILLAGE)) {
          const { houses, pens } = world.structures.getVillageSpawnAnchors(st);
          let vCount = 0;
          for (const e of this.entities) {
            if (e.kind === 'villager' && Math.hypot(e.x - st.x, e.z - st.z) < 38) vCount++;
          }
          const maxVillagers = Math.max(4, Math.min(7, houses.length + 1));
          if (vCount < maxVillagers) {
            if (houses.length > 0 && vCount < houses.length) {
              // Spawn a Villager directly inside each village house!
              const h = houses[vCount];
              let vy = h.y;
              for (let ty = Math.floor(h.y) + 2; ty >= Math.floor(h.y) - 1; ty--) {
                if (BLOCKS[world.getBlock(Math.floor(h.x), ty - 1, Math.floor(h.z))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(h.x), ty, Math.floor(h.z))]?.solid &&
                    !BLOCKS[world.getBlock(Math.floor(h.x), ty + 1, Math.floor(h.z))]?.solid) {
                  vy = ty;
                  break;
                }
              }
              this.entities.push(this._makeMob('villager', h.x, vy, h.z, {
                role: h.role,
                name: h.name,
                homeX: h.x,
                homeZ: h.z,
              }));
            } else {
              const roles = [
                { role: 'Farmer', name: 'Village Farmer' },
                { role: 'Blacksmith', name: 'Village Blacksmith' },
                { role: 'Alchemist', name: 'Village Alchemist' },
              ];
              const pickRole = roles[vCount % roles.length];
              const ang = (vCount * 1.35 + Math.random() * 0.7) % (Math.PI * 2);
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
                role: pickRole.role,
                name: pickRole.name,
                homeX: st.x,
                homeZ: st.z,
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
            if ((e.kind === 'skeleton' || e.kind === 'zombie') && Math.hypot(e.x - st.x, e.z - st.z) < 24) pCount++;
          }
          if (pCount < 2) {
            const ang = pCount * 2.4 + 0.6;
            const px = Math.floor(st.x + Math.cos(ang) * 7) + 0.5;
            const pz = Math.floor(st.z + Math.sin(ang) * 7) + 0.5;
            const py = Math.max(SEA_LEVEL + 2, world.sampler.sampleColumn(Math.floor(px), Math.floor(pz)).height + 1);
            this.entities.push(this._makeMob('skeleton', px, py, pz, { name: 'Outpost Raider', homeX: st.x, homeZ: st.z }));
          }
        } else if (st.type === STRUCT_TYPE.DUNGEON && dSt < 28) {
          // Intentional Monster Dungeon Spawner mobs
          let dCount = 0;
          for (const e of this.entities) {
            if (e.hostile && Math.hypot(e.x - st.x, e.z - st.z) < 10) dCount++;
          }
          if (dCount < 2 && this.canSpawnHostileAt(world, st.x + 1.5, st.y, st.z + 1.5, { allowLit: true })) {
            const dKind = dCount === 0 ? 'zombie' : 'skeleton';
            this.entities.push(this._makeMob(dKind, st.x + 1.5, st.y, st.z + 1.5, { homeX: st.x, homeZ: st.z }));
          }
        } else if (st.type === STRUCT_TYPE.OCEAN_MONUMENT && dSt < 32) {
          // Intentional Ocean Monument Guardians
          let gCount = 0;
          for (const e of this.entities) {
            if (e.hostile && e.name === 'Ocean Guardian' && Math.hypot(e.x - st.x, e.z - st.z) < 20) gCount++;
          }
          if (gCount < 2) {
            this.entities.push(this._makeMob('skeleton', st.x + (gCount ? -3 : 3) + 0.5, st.y + 1.5, st.z + 3.5, {
              name: 'Ocean Guardian',
              homeX: st.x,
              homeZ: st.z,
            }));
          }
        }
      }
    }

    // Maintain living voxel wildlife, Pink Sheep, Swamp Witches, Creepers, Skeleton Archers & cave mobs!
    if (this.entities.length < 32 && Math.random() < dt * 5.0) {
      const ang = Math.random() * Math.PI * 2;
      const dist = isSubmerged ? (5 + Math.random() * 14) : isUnderground ? (7 + Math.random() * 14) : (9 + Math.random() * 24);
      const ex = playerPos[0] + Math.cos(ang) * dist;
      const ez = playerPos[2] + Math.sin(ang) * dist;

      if (isUnderground) {
        const bx = Math.floor(ex), bz = Math.floor(ez);
        for (let dy = -3; dy <= 3; dy++) {
          const sy = Math.floor(playerPos[1] - 1.5) + dy;
          if (sy < 3 || sy > 28) continue;
          if (this.canSpawnHostileAt(world, bx + 0.5, sy, bz + 0.5)) {
            const hr = Math.random();
            const hKind = hr < 0.27 ? 'zombie' : hr < 0.52 ? 'creeper' : hr < 0.77 ? 'skeleton' : 'spider';
            this.entities.push(this._makeMob(hKind, bx + 0.5, sy, bz + 0.5));
            break;
          }
        }
      } else {
        const bx = Math.floor(ex), bz = Math.floor(ez);
        const col = world.sampler.sampleColumn(bx, bz);
        if (col.height <= SEA_LEVEL - 2 && col.biomeId !== BIOME.SWAMP) {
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
        } else if (!isSubmerged && col.biomeId === BIOME.SWAMP && col.height >= SEA_LEVEL && Math.random() < 0.38) {
          // Swamp Witches roam Witchwood Mire (still strictly blocked inside village houses!)
          if (this.canSpawnHostileAt(world, bx + 0.5, col.height + 1, bz + 0.5, { allowLit: true })) {
            this.entities.push(this._makeMob('witch', bx + 0.5, col.height + 1.0, bz + 0.5));
          }
        } else if (!isSubmerged && dayFactor < 0.36 && Math.random() < 0.55 && col.height > SEA_LEVEL + 1) {
          // Night surface hostiles: STRICTLY blocked inside safeHouseZones (village houses, doors, beds, roofs, igloos) & lit spaces!
          const spawnY = col.height + 1;
          if (this.canSpawnHostileAt(world, bx + 0.5, spawnY, bz + 0.5)) {
            const hr = Math.random();
            const hKind = hr < 0.28 ? 'zombie' : hr < 0.55 ? 'creeper' : hr < 0.82 ? 'skeleton' : 'spider';
            this.entities.push(this._makeMob(hKind, bx + 0.5, spawnY, bz + 0.5));
          }
        } else if (!isSubmerged && Math.random() < 0.20) {
          this.entities.push(this._makeMob('bird', ex, Math.max(SEA_LEVEL + 15, col.height + 13 + Math.random() * 10), ez, {
            speed: 4.5 + Math.random() * 2.0,
            turn: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.25),
            color: Math.random() > 0.5 ? [0.92, 0.94, 0.98] : [0.35, 0.58, 0.85],
          }));
        } else if (!isSubmerged && col.height > SEA_LEVEL + 1 && col.biomeId !== BIOME.VOLCANIC && col.biomeId !== BIOME.DESERT) {
          // Never spawn random wildlife inside village houses
          if (!world.structures?.isInSafeHouseZone(bx + 0.5, col.height + 1, bz + 0.5, 1)) {
            const r = Math.random();
            const kind = r < 0.20 ? 'horse' : r < 0.38 ? 'deer' : r < 0.66 ? 'sheep' : r < 0.84 ? 'cow' : 'pig';
            this.entities.push(this._makeMob(kind, bx + 0.5, col.height + 1.0, bz + 0.5));
          }
        }
      }
    }

    // Ultra-smooth sub-stepped mob AI, steering, inertia, crowd separation, step-hopping & combat!
    const totalMdt = Math.min(dt, 0.05);
    const subSteps = totalMdt > 0.022 ? 2 : 1;
    const mdt = totalMdt / subSteps;

    const wrapAngle = (a) => {
      let d = (a + Math.PI) % (Math.PI * 2);
      if (d < 0) d += Math.PI * 2;
      return d - Math.PI;
    };
    const lerpAngle = (cur, target, alpha) => cur + wrapAngle(target - cur) * Math.min(1, Math.max(0, alpha));
    const isSolid = (bx, by, bz) => Boolean(BLOCKS[world.getBlock(bx, by, bz)]?.solid);
    const isHazard = (b) => b === B.WATER || b === B.LAVA || b === B.CACTUS;
    const isBodyBlocked = (wx, wy, wz, rad, h) => {
      const y0 = Math.floor(wy + 0.12);
      const y1 = Math.floor(wy + Math.min(h - 0.14, 1.05));
      const xs = [Math.floor(wx - rad), Math.floor(wx + rad)];
      const zs = [Math.floor(wz - rad), Math.floor(wz + rad)];
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          if (isSolid(xs[ix], y0, zs[iz])) return true;
          if (y1 !== y0 && isSolid(xs[ix], y1, zs[iz])) return true;
        }
      }
      return false;
    };

    for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
      for (let i = this.entities.length - 1; i >= 0; i--) {
        const e = this.entities[i];
        const distPlayer = Math.hypot(e.x - playerPos[0], e.z - playerPos[2]);
        const despawnDist = e.saddled ? 260 : 84;
        if ((!e.rider && distPlayer > despawnDist) || e.hp <= 0) {
          this.entities.splice(i, 1);
          continue;
        }
        if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - mdt);
        if (e.cactusCooldown > 0) e.cactusCooldown = Math.max(0, e.cactusCooldown - mdt);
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

        const knockDamp = Math.exp(-5.4 * mdt);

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
        } else {
          // Ground wildlife, Sheep Grazing/Wool Regrowth, Villagers, Witches, Creepers, Skeleton Archers & Hostiles
          let desiredSpeed = e.kind === 'villager' ? 1.45 : 1.55;
          const playerFeetY = player ? player.y : (playerPos[1] - 1.62);
          const dyP = Math.abs(playerFeetY - e.y);
          let turnSpeed = 4.8;
          const playerHidden = Boolean(player?.isInvisible && distPlayer > 1.5);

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
            // Iconic Minecraft Creeper: silently stalks player, swells & hisses for 1.5s when close, then explodes!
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
          } else if (e.kind === 'skeleton' && !playerHidden && distPlayer < 18 && dyP < 7) {
            // Authentic Minecraft Skeleton Archer: keeps ranged distance & shoots 3D arrows with its Bow!
            const aimYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            turnSpeed = 9.5;
            if (distPlayer > 12.5) {
              e.targetYaw = aimYaw;
              e.moving = true;
              desiredSpeed = 2.15;
            } else if (distPlayer < 5.5) {
              // Back off / kite away instead of charging into melee!
              e.targetYaw = aimYaw + Math.PI;
              e.moving = true;
              desiredSpeed = 1.95;
            } else {
              // Hold ranged firing position facing the player
              e.targetYaw = aimYaw;
              e.moving = false;
              desiredSpeed = 0;
            }

            if (player && !player.creative && distPlayer <= 16.5 && e.attackCooldown <= 0) {
              const mobEyeY = e.y + 1.42;
              const playerTorsoY = playerFeetY + 1.05;
              const dx3 = playerPos[0] - e.x;
              const dy3 = playerTorsoY - mobEyeY;
              const dz3 = playerPos[2] - e.z;
              const dist3d = Math.hypot(dx3, dy3, dz3);
              if (dist3d > 0.5) {
                const invD = 1 / dist3d;
                const clearDist = player.raycastSolidDist(e.x, mobEyeY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, dist3d);
                if (clearDist + 0.4 >= dist3d) {
                  e.targetYaw = aimYaw;
                  e.attackCooldown = 2.05;
                  e.attackAnim = 0.32;
                  const spd = 23.0;
                  const flightT = dist3d / spd;
                  const aimVy = dy3 * invD * spd + 0.5 * 14.0 * flightT * 0.72;
                  world.projectiles.push({
                    kind: 'arrow',
                    owner: 'skeleton',
                    x: e.x + Math.sin(aimYaw) * 0.45,
                    y: mobEyeY,
                    z: e.z + Math.cos(aimYaw) * 0.45,
                    vx: dx3 * invD * spd + (Math.random() - 0.5) * 0.9,
                    vy: aimVy + (Math.random() - 0.5) * 0.45,
                    vz: dz3 * invD * spd + (Math.random() - 0.5) * 0.9,
                    damage: 5,
                    piercingLeft: 0,
                    retrievable: false,
                    age: 0,
                  });
                }
              }
            }
          } else if (e.hostile && !playerHidden && distPlayer < 16 && dyP < 5) {
            e.targetYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
            const isWitch = e.kind === 'witch';
            const stopDist = isWitch ? 4.2 : (e.kind === 'spider' ? 1.15 : 1.05);
            const attackRange = isWitch ? 5.8 : (e.kind === 'spider' ? 1.42 : 1.32);
            e.moving = distPlayer > stopDist;
            desiredSpeed = e.kind === 'spider' ? 3.15 : (isWitch ? 1.95 : 2.35);
            turnSpeed = 9.0;

            if (player && !player.creative && distPlayer < attackRange && dyP < (isWitch ? 2.6 : 1.15) && e.attackCooldown <= 0) {
              const mobChestY = e.y + Math.min(1.25, (e.height || 1.2) * 0.65);
              const playerTorsoY = playerFeetY + 0.92;
              const dx3 = playerPos[0] - e.x;
              const dy3 = playerTorsoY - mobChestY;
              const dz3 = playerPos[2] - e.z;
              const dist3d = Math.hypot(dx3, dy3, dz3);
              if (dist3d < (isWitch ? 6.2 : 1.55)) {
                const invD = 1 / Math.max(0.001, dist3d);
                const clearDist = player.raycastSolidDist(e.x, mobChestY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, dist3d);
                if (clearDist + 0.18 >= dist3d) {
                  e.attackCooldown = isWitch ? 2.1 : 1.25;
                  e.attackAnim = 0.28;
                  const atkPos = { x: e.x, y: mobChestY, z: e.z };
                  if (isWitch) {
                    this.spawnHitParticles(playerPos[0], playerTorsoY, playerPos[2], [0.76, 0.26, 0.98], 14);
                    player.takeDamage(4, 'magic', atkPos);
                  } else {
                    player.takeDamage(e.kind === 'zombie' ? 4 : 3, 'melee', atkPos);
                  }
                }
              }
            }
          } else if (e.kind === 'sheep' && e.grazeTimer > 0) {
            e.moving = false;
            desiredSpeed = 0;
          } else if (e.fleeTimer > 0 && e.kind !== 'villager') {
            e.targetYaw = Math.atan2(e.x - playerPos[0], e.z - playerPos[2]);
            e.moving = true;
            desiredSpeed = 3.65;
            turnSpeed = 8.5;
          } else if (e.kind === 'villager') {
            // Calm village stroll: pause and look politely at player when nearby, stay near home village!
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

          const physR = Math.min(0.30, (e.radius || 0.6) * 0.44);
          const fwdX = Math.sin(e.yaw);
          const fwdZ = Math.cos(e.yaw);
          let speedScale = 1.0;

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

            const tallWall = Boolean(BLOCKS[bAhead]?.solid && (BLOCKS[bAbove]?.solid || (e.height > 1.25 && BLOCKS[bHead]?.solid)));
            const hazardAhead = isHazard(bAhead) || isHazard(bBelow);
            const steepDrop = !e.hostile && e.fleeTimer <= 0 && !BLOCKS[bBelow]?.solid && !BLOCKS[bBelow2]?.solid;

            if (hazardAhead || tallWall || steepDrop) {
              if (e.steerCooldown <= 0) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * (1.35 + Math.random() * 0.85);
                e.steerCooldown = 0.55;
              }
              speedScale = 0.22;
            } else if (BLOCKS[bAhead]?.solid && !BLOCKS[bAbove]?.solid && e.onGround && e.jumpCooldown <= 0) {
              e.vy = 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            }
          }

          // Gentle mob-to-mob crowd separation so entities glide past each other without jittering!
          let sepX = 0, sepZ = 0;
          for (let j = 0; j < this.entities.length; j++) {
            if (j === i) continue;
            const o = this.entities[j];
            if (o.kind === 'bird' || o.kind === 'fish') continue;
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

          const angleErr = Math.abs(wrapAngle(e.targetYaw - e.yaw));
          const turnSlow = Math.max(0.22, Math.cos(Math.min(angleErr, Math.PI * 0.5)));
          const targetVx = (e.moving ? fwdX * desiredSpeed * speedScale * turnSlow : 0) + sepX;
          const targetVz = (e.moving ? fwdZ * desiredSpeed * speedScale * turnSlow : 0) + sepZ;
          const accelAlpha = 1 - Math.exp(-(e.onGround ? 8.2 : 3.5) * mdt);
          e.moveVx += (targetVx - e.moveVx) * accelAlpha;
          e.moveVz += (targetVz - e.moveVz) * accelAlpha;

          const totalVx = e.moveVx + e.vx;
          const totalVz = e.moveVz + e.vz;

          const nx = e.x + totalVx * mdt;
          if (!isBodyBlocked(nx, e.y, e.z, physR, e.height)) {
            e.x = nx;
          } else {
            if (e.onGround && e.jumpCooldown <= 0 && !isBodyBlocked(nx, e.y + 1.02, e.z, physR, e.height)) {
              e.vy = 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            } else {
              e.moveVx *= 0.25;
              e.vx *= 0.25;
              if (e.steerCooldown <= 0) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * 1.45;
                e.steerCooldown = 0.45;
              }
            }
          }

          const nz = e.z + totalVz * mdt;
          if (!isBodyBlocked(e.x, e.y, nz, physR, e.height)) {
            e.z = nz;
          } else {
            if (e.onGround && e.jumpCooldown <= 0 && !isBodyBlocked(e.x, e.y + 1.02, nz, physR, e.height)) {
              e.vy = 6.95;
              e.onGround = false;
              e.jumpCooldown = 0.45;
            } else {
              e.moveVz *= 0.25;
              e.vz *= 0.25;
              if (e.steerCooldown <= 0) {
                e.targetYaw = e.yaw + (e.turnDir || 1) * 1.45;
                e.steerCooldown = 0.45;
              }
            }
          }

          e.vx *= knockDamp;
          e.vz *= knockDamp;

          const inWater = world.getBlock(Math.floor(e.x), Math.floor(e.y + 0.35), Math.floor(e.z)) === B.WATER;
          if (inWater) {
            e.vy = Math.min(2.6, e.vy + 14.5 * mdt);
            e.moveVx *= 0.92;
            e.moveVz *= 0.92;
          } else {
            e.vy = Math.max(-24.0, e.vy - 19.5 * mdt);
          }

          const ny = e.y + e.vy * mdt;
          const xs = [Math.floor(e.x - physR), Math.floor(e.x + physR)];
          const zs = [Math.floor(e.z - physR), Math.floor(e.z + physR)];
          if (e.vy <= 0) {
            const fy = Math.floor(ny);
            let hitFloor = false;
            for (let ix = 0; ix < 2 && !hitFloor; ix++) {
              for (let iz = 0; iz < 2 && !hitFloor; iz++) {
                if (isSolid(xs[ix], fy, zs[iz])) hitFloor = true;
              }
            }
            if (hitFloor) {
              e.y = fy + 1.0;
              e.vy = 0;
              e.onGround = true;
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

          if (isSolid(Math.floor(e.x), Math.floor(e.y + 0.05), Math.floor(e.z)) && !isSolid(Math.floor(e.x), Math.floor(e.y + 1.05), Math.floor(e.z))) {
            e.y += mdt * 8.0;
          }

          // Reliable Cactus Contact Damage for Mobs (expanded contact box so horizontal pushback never skips it!)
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
          e.phase += mdt * (0.85 + e.speedSmooth * 3.6);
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
  updateAtmosphere(timeOfDay, biomeFogTint) {
    const angle = (timeOfDay - 0.25) * Math.PI * 2; // 0 = sunrise east, PI/2 = noon zenith, PI = sunset west
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunZ = 0.34;
    const len = Math.hypot(sunX, sunY, sunZ);
    const sDir = [sunX / len, sunY / len, sunZ / len];

    // Smooth day/night blend
    const dayFactor = Math.max(0, Math.min(1, (sunY + 0.16) / 0.42));
    const sunset = Math.max(0, 1.0 - Math.abs(sunY - 0.06) / 0.24);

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
    horiz = lerp3(horiz, sunsetHoriz, sunset * 0.68);
    if (biomeFogTint) {
      horiz = [horiz[0] * biomeFogTint[0], horiz[1] * biomeFogTint[1], horiz[2] * biomeFogTint[2]];
    }

    let sunColor = isNight ? [0.42, 0.56, 0.82] : lerp3([1.28, 0.62, 0.28], [1.06, 1.00, 0.92], Math.min(1, Math.max(0, sunY * 2.2)));
    const sunIntensity = isNight ? 0.32 * Math.min(1, -sunY * 3.0) : (0.58 + 0.92 * Math.min(1, Math.max(0, sunY * 2.0)));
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
      pos, yaw, pitch, fov, time, timeOfDay, underwater, heldItem,
      offhandItem = null, shieldBlocking = false, crossbowLoaded = false, crossbowCharge = 0,
      swingProg, walkBob, targetHit, breakProgress, thirdPerson, cameraMode, hideHand,
      armor = null, nightVision = 0, isInvisible = false, moveSpeed = 0,
      crouchOffset = 0, crouching = false, ridingHorse = null,
    } = state;
    const camMode = cameraMode != null ? cameraMode : (thirdPerson ? 1 : 0);
    const isThirdPerson = camMode !== 0;
    const biomeInfo = world.getBiomeAt(Math.floor(pos[0]), Math.floor(pos[2]));
    this.updateAtmosphere(timeOfDay, biomeInfo.fogTint);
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
    const view = M4.lookAt(this._mView, camPos, lookTarget, [0, 1, 0]);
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

    const heldDef = heldItem ? BLOCKS[heldItem.id] : null;
    const handLightPower = (heldDef && heldDef.light >= 8) ? (heldDef.light / 15) * 1.15 : 0.0;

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
    gl.uniform3fv(wu.uHandLightPos, [pos[0] + forward[0] * 0.6, pos[1] - 0.15, pos[2] + forward[2] * 0.6]);
    gl.uniform1f(wu.uHandLightPower, handLightPower);
    gl.uniform1i(wu.uIsWaterPass, 0);
    gl.uniform1f(wu.uUnderwater, underwater ? 1.0 : 0.0);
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

    // 2C. Living Wildlife, Horses, Creepers, Villagers, Witches, Projectiles, XP Orbs, 3D Avatar & Particles
    this._renderDynamicObjects(
      viewProj, sky, pos, yaw, pitch, isThirdPerson, time, camPos, fogStart, fogEnd,
      world, heldItem, armor, walkBob, swingProg, moveSpeed, nightVision, isInvisible,
      offhandItem, shieldBlocking, crossbowLoaded, crouchOffset, crouching, ridingHorse
    );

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

    // 2G. First-Person 3D Held Block / Sculpted Tool Viewmodel + Off-Hand Shield!
    if (!isThirdPerson && !hideHand) {
      this._renderViewmodel(aspect, heldItem, swingProg, walkBob, sky, time, offhandItem, shieldBlocking, crossbowLoaded, crossbowCharge, crouchOffset);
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
    offhandItem = null, shieldBlocking = false, crossbowLoaded = false, crouchOffset = 0, crouching = false, ridingHorse = null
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

    // Flying 3D Projectiles (Bow/Crossbow/Skeleton Arrows & Thrown Bottles o' Enchanting!)
    if (world?.projectiles?.length) {
      for (let pi = 0; pi < world.projectiles.length; pi++) {
        const pr = world.projectiles[pi];
        if (pr.kind === 'arrow') {
          const ayaw = Math.atan2(pr.vx || 0, pr.vz || 1);
          const afx = Math.sin(ayaw), afz = Math.cos(ayaw);
          pushBox(verts, pr.x, pr.y, pr.z, 0.045, 0.045, 0.62, ayaw, [0.56, 0.38, 0.20]); // Wooden shaft
          const tipCol = pr.piercingLeft > 0 ? [0.42, 0.96, 1.0] : [0.35, 0.38, 0.44];
          pushBox(pr.piercingLeft > 0 ? emVerts : verts, pr.x + afx * 0.34, pr.y, pr.z + afz * 0.34, 0.075, 0.075, 0.12, ayaw, tipCol); // Arrowhead
          pushBox(verts, pr.x - afx * 0.30, pr.y, pr.z - afz * 0.30, 0.12, 0.12, 0.14, ayaw, pr.owner === 'skeleton' ? [0.85, 0.24, 0.22] : [0.96, 0.96, 0.98]); // Feather fletching
        } else if (pr.kind === 'xp_bottle') {
          pushBox(emVerts, pr.x, pr.y, pr.z, 0.17, 0.22, 0.17, time * 6.0 + pi, [0.68, 0.98, 0.34]);
          pushBox(verts, pr.x, pr.y + 0.12, pr.z, 0.09, 0.07, 0.09, time * 6.0 + pi, [0.76, 0.90, 0.98]);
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
          pushBox(verts, tx, by, tz, 0.38, 0.06, 0.28, byaw, [0.56, 0.10, 0.16]); // Crimson arcane book cover
          pushBox(verts, tx, by + 0.04, tz, 0.34, 0.05, 0.24, byaw, [0.96, 0.93, 0.84]); // Open parchment pages
          pushBox(emVerts, tx, by + 0.08, tz, 0.18, 0.025, 0.14, byaw, [0.76, 0.48, 1.0]); // Glowing arcane glyphs!
        }
      }
    }

    // Physical 3D Collectable Dropped Items (Death Loot & Drops!) + Soft Death Beacon
    if (world?.droppedItems?.length) {
      for (let di = 0; di < world.droppedItems.length; di++) {
        const d = world.droppedItems[di];
        if (!d?.item) continue;
        const def = getDef(d.item.id);
        const col = def?.isBlock ? this._blockApproxColor(d.item.id) : hexToRgb(def?.color || '#ffd954');
        const bob = Math.sin(time * 3.4 + di * 1.1) * 0.085;
        const spin = time * 1.9 + di * 0.7;
        const isEnch = isItemEnchanted(d.item) || d.item.id === ITEM.ENCHANTED_BOOK;
        const isRare = Boolean(isEnch || (def && (def.armorSlot || def.potionEffect || def.toolType || def.light >= 8)));
        pushBox(verts, d.x, d.y + 0.24 + bob, d.z, 0.26, 0.26, 0.26, spin, col);
        const gCol = isEnch ? parseColorToRgb(getEnchantGlintColor(d.item.id)) : (isRare ? [1.0, 0.88, 0.42] : [0.85, 0.92, 1.0]);
        pushBox(emVerts, d.x, d.y + 0.24 + bob, d.z, isRare ? 0.16 : 0.09, isRare ? 0.16 : 0.09, isRare ? 0.16 : 0.09, -spin, gCol);
      }
      if (world.deathPoint) {
        const dp = world.deathPoint;
        const pulse = 0.07 + 0.03 * Math.sin(time * 4.0);
        pushBox(emVerts, dp.x + 0.5, dp.y + 8.0, dp.z + 0.5, pulse, 16.0, pulse, time * 0.8, [1.0, 0.36, 0.28]);
      }
    }

    // Living Wildlife, Villagers, Witches & Hostile Mob Entities (rendered with ultra-smooth renderX/Y/Z/Yaw!)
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

      if (e.kind === 'villager') {
        // Authentic Minecraft Villager NPC (Tall head, unibrow, emerald eyes, iconic long nose, crossed sleeves & profession robe!)
        const swing = Math.sin(e.phase) * 0.16 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.04 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.04 * strideAmt;
        const skin = tint([0.78, 0.56, 0.42]);
        const skinShade = tint([0.66, 0.44, 0.31]);
        const brow = tint([0.24, 0.16, 0.10]);
        const eyeGreen = tint([0.16, 0.72, 0.34]);
        const robeCol = e.role === 'Blacksmith' ? tint([0.24, 0.26, 0.30])
          : e.role === 'Alchemist' ? tint([0.48, 0.22, 0.62])
          : tint([0.56, 0.38, 0.22]);
        const apronCol = e.role === 'Blacksmith' ? tint([0.15, 0.16, 0.19])
          : e.role === 'Alchemist' ? tint([0.85, 0.72, 0.24])
          : tint([0.74, 0.58, 0.34]);
        const boot = tint([0.22, 0.17, 0.14]);
        const hy = 1.62 + walkBob;

        // Tall Villager Head + Unibrow + Emerald Eyes + Iconic Protruding Nose!
        part(verts, 0, hy, 0, 0.44, 0.54, 0.44, skin);
        part(verts, 0, hy + 0.06, 0.225, 0.36, 0.055, 0.025, brow); // Unibrow
        part(verts, 0.105, hy - 0.005, 0.224, 0.10, 0.065, 0.024, whiteEye); // Eyes
        part(verts, -0.105, hy - 0.005, 0.224, 0.10, 0.065, 0.024, whiteEye);
        part(verts, 0.095, hy - 0.005, 0.236, 0.052, 0.052, 0.020, eyeGreen); // Emerald pupils
        part(verts, -0.095, hy - 0.005, 0.236, 0.052, 0.052, 0.020, eyeGreen);
        part(verts, 0, hy - 0.12, 0.27, 0.115, 0.22, 0.13, skinShade); // Classic Villager Nose!
        // Profession Hat (Farmer wide golden straw hat / Alchemist hood rim)
        if (e.role === 'Farmer') {
          part(verts, 0, hy + 0.22, 0, 0.72, 0.06, 0.72, tint([0.88, 0.75, 0.38]));
          part(verts, 0, hy + 0.31, 0, 0.48, 0.14, 0.48, tint([0.84, 0.70, 0.32]));
          part(verts, 0, hy + 0.26, 0, 0.50, 0.05, 0.50, tint([0.72, 0.24, 0.18])); // Red hatband
        } else if (e.role === 'Alchemist') {
          part(verts, 0, hy + 0.24, 0, 0.50, 0.12, 0.50, robeCol);
          part(verts, 0, hy + 0.20, 0, 0.52, 0.04, 0.52, apronCol);
        }
        // Long Villager Robe + Apron/Sash + Classic Crossed Arms in front of chest!
        part(verts, 0, 0.94 + walkBob, 0, 0.50, 0.80, 0.30, robeCol);
        part(verts, 0, 0.86 + walkBob, 0.155, 0.34, 0.62, 0.04, apronCol);
        part(verts, 0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robeCol); // Upper arms
        part(verts, -0.32, 1.12 + walkBob, 0.08, 0.18, 0.36, 0.20, robeCol);
        part(verts, 0, 0.96 + walkBob, 0.24, 0.62, 0.19, 0.19, robeCol); // Iconic crossed forearms!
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
      } else if (e.kind === 'zombie') {
        const swing = Math.sin(e.phase) * 0.19 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt;
        const armSway = Math.cos(e.phase) * 0.04 * strideAmt;
        const skin = tint([0.35, 0.59, 0.31]);
        const skinDark = tint([0.23, 0.43, 0.21]);
        const hair = tint([0.16, 0.29, 0.15]);
        const shirt = tint([0.15, 0.50, 0.56]);
        const belt = tint([0.22, 0.18, 0.16]);
        const pants = tint([0.22, 0.23, 0.44]);
        const boot = tint([0.16, 0.15, 0.18]);
        const hy = 1.57 + walkBob;
        part(verts, 0, hy, lunge * 0.3, 0.46, 0.46, 0.46, skin);
        part(verts, 0, hy + 0.20, lunge * 0.3 - 0.02, 0.48, 0.10, 0.48, hair);
        part(verts, 0, hy + 0.09, lunge * 0.3 + 0.235, 0.38, 0.05, 0.03, skinDark);
        part(verts, 0.11, hy + 0.03, lunge * 0.3 + 0.234, 0.105, 0.068, 0.025, darkPupil);
        part(verts, -0.11, hy + 0.03, lunge * 0.3 + 0.234, 0.105, 0.068, 0.025, darkPupil);
        part(emVerts, 0.11, hy + 0.03, lunge * 0.3 + 0.244, 0.044, 0.042, 0.018, hurt ? [1.0, 0.3, 0.2] : [0.68, 0.96, 0.38]);
        part(emVerts, -0.11, hy + 0.03, lunge * 0.3 + 0.244, 0.044, 0.042, 0.018, hurt ? [1.0, 0.3, 0.2] : [0.68, 0.96, 0.38]);
        part(verts, 0, hy - 0.035, lunge * 0.3 + 0.236, 0.075, 0.055, 0.025, skinDark);
        part(verts, 0, hy - 0.11, lunge * 0.3 + 0.236, 0.19, 0.055, 0.025, tint([0.14, 0.22, 0.13]));
        part(verts, 0, 1.00 + walkBob, 0, 0.50, 0.66, 0.28, shirt);
        part(verts, 0, 0.72 + walkBob, 0, 0.52, 0.09, 0.30, belt);
        part(verts, 0.34, 1.22 + walkBob + armSway, 0.12 + lunge * 0.5, 0.20, 0.20, 0.26, shirt);
        part(verts, -0.34, 1.22 + walkBob - armSway, 0.12 + lunge * 0.5, 0.20, 0.20, 0.26, shirt);
        part(verts, 0.34, 1.20 + walkBob + armSway, 0.42 + lunge, 0.17, 0.17, 0.44, skin);
        part(verts, -0.34, 1.20 + walkBob - armSway, 0.42 + lunge, 0.17, 0.17, 0.44, skin);
        part(verts, 0.34, 1.20 + walkBob + armSway, 0.65 + lunge, 0.16, 0.16, 0.10, skinDark);
        part(verts, -0.34, 1.20 + walkBob - armSway, 0.65 + lunge, 0.16, 0.16, 0.10, skinDark);
        part(verts, 0.13, 0.38 + liftA, swing, 0.20, 0.56, 0.22, pants);
        part(verts, -0.13, 0.38 + liftB, -swing, 0.20, 0.56, 0.22, pants);
        part(verts, 0.13, 0.08 + liftA, swing + 0.02, 0.21, 0.16, 0.25, boot);
        part(verts, -0.13, 0.08 + liftB, -swing + 0.02, 0.21, 0.16, 0.25, boot);
      } else if (e.kind === 'skeleton') {
        const swing = Math.sin(e.phase) * 0.19 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.05 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.05 * strideAmt;
        const armSway = Math.cos(e.phase) * 0.035 * strideAmt;
        const bone = tint([0.90, 0.89, 0.83]);
        const boneShade = tint([0.74, 0.73, 0.68]);
        const bowWood = tint([0.52, 0.34, 0.16]);
        const hy = 1.57 + walkBob;
        part(verts, 0, hy, lunge * 0.25, 0.44, 0.44, 0.44, bone);
        part(verts, 0.105, hy + 0.025, lunge * 0.25 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(verts, -0.105, hy + 0.025, lunge * 0.25 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(emVerts, 0.105, hy + 0.025, lunge * 0.25 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : [0.70, 0.88, 1.0]);
        part(emVerts, -0.105, hy + 0.025, lunge * 0.25 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : [0.70, 0.88, 1.0]);
        part(verts, 0, hy - 0.045, lunge * 0.25 + 0.224, 0.065, 0.055, 0.03, tint([0.16, 0.16, 0.18]));
        part(verts, 0, hy - 0.13, lunge * 0.25 + 0.224, 0.24, 0.048, 0.03, tint([0.14, 0.14, 0.15]));
        part(verts, 0, 1.02 + walkBob, -0.02, 0.11, 0.66, 0.11, boneShade);
        part(verts, 0, 1.24 + walkBob, 0.01, 0.44, 0.075, 0.20, bone);
        part(verts, 0, 1.10 + walkBob, 0.02, 0.40, 0.065, 0.21, bone);
        part(verts, 0, 0.96 + walkBob, 0.02, 0.36, 0.065, 0.19, bone);
        part(verts, 0, 0.72 + walkBob, 0, 0.38, 0.10, 0.20, boneShade);
        part(verts, 0.29, 1.18 + walkBob + armSway, 0.28 + lunge, 0.105, 0.105, 0.56, bone);
        part(verts, -0.29, 1.18 + walkBob - armSway, 0.26 + lunge, 0.105, 0.105, 0.54, bone);
        part(verts, 0.30, 1.20 + walkBob + armSway, 0.62 + lunge, 0.045, 0.42, 0.05, bowWood);
        part(verts, 0.30, 1.44 + walkBob + armSway, 0.55 + lunge, 0.04, 0.16, 0.05, bowWood);
        part(verts, 0.30, 0.96 + walkBob + armSway, 0.55 + lunge, 0.04, 0.16, 0.05, bowWood);
        part(verts, 0.30, 1.20 + walkBob + armSway, 0.50 + lunge, 0.016, 0.58, 0.016, whiteEye);
        part(verts, 0.12, 0.35 + liftA, swing, 0.11, 0.66, 0.11, bone);
        part(verts, -0.12, 0.35 + liftB, -swing, 0.11, 0.66, 0.11, bone);
        part(verts, 0.12, 0.04 + liftA, swing + 0.04, 0.12, 0.07, 0.18, boneShade);
        part(verts, -0.12, 0.04 + liftB, -swing + 0.04, 0.12, 0.07, 0.18, boneShade);
      } else if (e.kind === 'spider') {
        const bodyCol = tint([0.19, 0.18, 0.23]);
        const bandCol = tint([0.11, 0.10, 0.14]);
        const legCol = tint([0.14, 0.13, 0.17]);
        const by = walkBob * 0.6;
        part(verts, 0, 0.44 + by, 0.36 + lunge, 0.42, 0.36, 0.38, bodyCol);
        part(verts, 0, 0.42 + by, 0.04 + lunge * 0.5, 0.32, 0.28, 0.28, bandCol);
        part(verts, 0, 0.50 + by, -0.44, 0.64, 0.48, 0.68, bodyCol);
        part(verts, 0, 0.52 + by, -0.44, 0.66, 0.14, 0.20, bandCol);
        part(verts, 0.09, 0.31 + by, 0.57 + lunge, 0.055, 0.11, 0.08, bandCol);
        part(verts, -0.09, 0.31 + by, 0.57 + lunge, 0.055, 0.11, 0.08, bandCol);
        const eyeRed = [0.88, 0.015, 0.015];
        part(emVerts, 0.075, 0.49 + by, 0.56 + lunge, 0.075, 0.075, 0.04, eyeRed);
        part(emVerts, -0.075, 0.49 + by, 0.56 + lunge, 0.075, 0.075, 0.04, eyeRed);
        part(emVerts, 0.165, 0.48 + by, 0.55 + lunge, 0.055, 0.055, 0.04, eyeRed);
        part(emVerts, -0.165, 0.48 + by, 0.55 + lunge, 0.055, 0.055, 0.04, eyeRed);
        part(emVerts, 0.052, 0.40 + by, 0.56 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, -0.052, 0.40 + by, 0.56 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, 0.132, 0.40 + by, 0.555 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, -0.132, 0.40 + by, 0.555 + lunge, 0.042, 0.042, 0.035, eyeRed);
        const legZ = [0.24, 0.06, -0.14, -0.34];
        for (let li = 0; li < 4; li++) {
          const ph = e.phase * 1.6 + li * 1.45;
          const skR = Math.sin(ph) * 0.075 * strideAmt;
          const skL = -skR;
          const sfR = Math.cos(ph) * 0.06 * strideAmt;
          const z0 = legZ[li];
          part(verts, 0.40, 0.46 + skR * 0.5, z0 + sfR, 0.38, 0.09, 0.09, legCol);
          part(verts, 0.64, 0.24 + skR, z0 + sfR * 1.2, 0.095, 0.44, 0.095, bandCol);
          part(verts, -0.40, 0.46 + skL * 0.5, z0 - sfR, 0.38, 0.09, 0.09, legCol);
          part(verts, -0.64, 0.24 + skL, z0 - sfR * 1.2, 0.095, 0.44, 0.095, bandCol);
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
    // Articulated walking limbs, true crouch/sneak shrink & lean, saddled horse riding pose, 3D Armor & Held Items!
    if (thirdPerson) {
      const isRiding = Boolean(ridingHorse);
      const crouchFrac = isRiding ? 0 : Math.min(1, crouchOffset / 0.35);
      // Keep boots firmly planted on the ground while crouching (compensating for lowered eye height)!
      const fy = isRiding ? (playerPos[1] - 1.62 - 0.42) : (playerPos[1] - (1.62 - crouchOffset));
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

      // 3D Dedicated Left-Hand (Off-Hand) Item: Shield raises across chest when blocking, or ANY item renders in Left Hand independently of Right Hand!
      if (offhandItem) {
        if (isShieldItem(offhandItem.id)) {
          const sDef = ITEMS[offhandItem.id];
          const bodyCol = hexToRgb(sDef.color);
          const rimCol = hexToRgb(sDef.accent);
          const bossCol = rimCol.map((v) => Math.min(1, v * 1.12));
          const sx = shieldBlocking ? -0.18 : -0.45;
          const sy = (shieldBlocking ? (1.06 + bodyBob) : (0.90 + bodyBob)) + yShift;
          const sz = (shieldBlocking ? 0.34 : (0.06 - limbSwing * 0.9)) + leanFwd;
          const syaw = shieldBlocking ? 0.18 : -1.18;
          pPart(verts, sx, sy, sz, 0.44, 0.68, 0.06, bodyCol, syaw);
          pPart(verts, sx, sy, sz, 0.48, 0.72, 0.04, rimCol, syaw);
          pPart(verts, sx, sy, sz + (shieldBlocking ? 0.04 : 0), 0.16, 0.18, 0.075, bossCol, syaw);
          if (isItemEnchanted(offhandItem)) {
            pPart(emVerts, sx, sy + gWave, sz, 0.50, 0.06, 0.08, parseColorToRgb(getEnchantGlintColor(offhandItem.id)), syaw);
          }
        } else {
          const oDef = getDef(offhandItem.id);
          const lx = -0.37;
          const lyH = 0.78 + bodyBob + yShift;
          const lzH = 0.22 - limbSwing * 1.1 + leanFwd;
          const offGlint = (isItemEnchanted(offhandItem) || offhandItem.id === ITEM.ENCHANTED_BOOK)
            ? parseColorToRgb(getEnchantGlintColor(offhandItem.id)) : null;

          if (oDef?.isBlock) {
            const bc = this._blockApproxColor(offhandItem.id);
            if (isTorchBlock(oDef.id)) {
              pPart(verts, lx, lyH + 0.12, lzH + 0.06, 0.07, 0.36, 0.07, [0.55, 0.36, 0.18]);
              pPart(emVerts, lx, lyH + 0.32, lzH + 0.06, 0.11, 0.11, 0.11, [1.0, 0.78, 0.24]);
            } else if (isBedBlock(oDef.id)) {
              pPart(verts, lx, lyH + 0.05, lzH + 0.08, 0.18, 0.08, 0.32, [0.56, 0.38, 0.20], -0.35);
              pPart(verts, lx, lyH + 0.11, lzH + 0.12, 0.18, 0.06, 0.21, [0.82, 0.16, 0.18], -0.35);
              pPart(verts, lx, lyH + 0.11, lzH - 0.03, 0.18, 0.07, 0.10, [0.96, 0.95, 0.93], -0.35);
            } else {
              pPart(verts, lx, lyH + 0.05, lzH + 0.08, 0.22, 0.22, 0.22, bc, -0.4);
            }
          } else if (oDef?.toolType === 'bow') {
            pPart(verts, lx, lyH + 0.16, lzH + 0.18, 0.045, 0.44, 0.055, [0.56, 0.36, 0.16]);
            pPart(verts, lx, lyH + 0.40, lzH + 0.12, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
            pPart(verts, lx, lyH - 0.08, lzH + 0.12, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
            pPart(verts, lx, lyH + 0.16, lzH + 0.06, 0.016, 0.62, 0.016, [0.92, 0.90, 0.86]);
            if (offGlint) pPart(emVerts, lx, lyH + 0.16 + gWave, lzH + 0.18, 0.065, 0.16, 0.075, offGlint);
          } else if (oDef?.toolType === 'crossbow') {
            pPart(verts, lx, lyH + 0.14, lzH + 0.22, 0.07, 0.08, 0.44, [0.50, 0.32, 0.16]);
            pPart(verts, lx, lyH + 0.16, lzH + 0.38, 0.44, 0.055, 0.065, [0.68, 0.74, 0.80]);
            if (offGlint) pPart(emVerts, lx, lyH + 0.16, lzH + 0.38, 0.46, 0.075, 0.085, offGlint);
          } else if (oDef?.toolType === 'shears') {
            pPart(verts, lx, lyH + 0.14, lzH + 0.16, 0.16, 0.06, 0.26, [0.80, 0.84, 0.88]);
            pPart(verts, lx, lyH + 0.10, lzH + 0.06, 0.18, 0.07, 0.12, [0.46, 0.48, 0.52]);
          } else if (oDef?.special === 'flint_steel') {
            pPart(verts, lx, lyH + 0.12, lzH + 0.12, 0.14, 0.14, 0.08, [0.74, 0.78, 0.82]);
            pPart(emVerts, lx, lyH + 0.18, lzH + 0.16, 0.06, 0.06, 0.06, [1.0, 0.62, 0.18]);
          } else if (oDef?.special === 'xp_bottle' || oDef?.potionEffect) {
            pPart(emVerts, lx, lyH + 0.08, lzH + 0.08, 0.15, 0.19, 0.15, hexToRgb(oDef.color));
          } else if (offhandItem.id === ITEM.ENCHANTED_BOOK) {
            pPart(verts, lx, lyH + 0.10, lzH + 0.12, 0.20, 0.24, 0.08, [0.54, 0.22, 0.82]);
            pPart(emVerts, lx, lyH + 0.10, lzH + 0.12, 0.22, 0.08, 0.10, [0.95, 0.78, 1.0]);
          } else if (oDef?.toolType) {
            const tc = hexToRgb(oDef.color);
            pPart(verts, lx, lyH + 0.12, lzH + 0.12, 0.055, 0.42, 0.055, [0.48, 0.30, 0.14]);
            if (oDef.toolType === 'pickaxe') {
              pPart(verts, lx, lyH + 0.32, lzH + 0.12, 0.07, 0.08, 0.34, tc);
            } else if (oDef.toolType === 'sword') {
              pPart(verts, lx, lyH + 0.38, lzH + 0.16, 0.045, 0.50, 0.09, tc);
            } else if (oDef.toolType === 'hoe') {
              pPart(verts, lx, lyH + 0.32, lzH + 0.22, 0.055, 0.075, 0.24, tc);
            } else {
              pPart(verts, lx, lyH + 0.30, lzH + 0.15, 0.065, 0.18, 0.18, tc);
            }
            if (offGlint) {
              pPart(emVerts, lx, lyH + 0.34 + gWave * 0.5, lzH + 0.14, 0.085, 0.14, 0.14, offGlint);
            }
          } else if (oDef) {
            // Generic item (food, ingot, gem, arrow, seeds, etc.) held cleanly in Left Hand
            const ic = oDef.color ? hexToRgb(oDef.color) : [0.85, 0.82, 0.72];
            pPart(verts, lx, lyH + 0.08, lzH + 0.12, 0.16, 0.16, 0.08, ic, -0.3);
            if (offGlint) pPart(emVerts, lx, lyH + 0.08, lzH + 0.12, 0.18, 0.05, 0.10, offGlint, -0.3);
          }
        }
      }

      // 3D Held Tool / Weapon / Block / Potion visible in the character's right hand!
      if (heldItem) {
        const hDef = getDef(heldItem.id);
        const hx = 0.37;
        const hyH = 0.78 + bodyBob + punch * 0.22 + yShift;
        const hzH = 0.22 + limbSwing * 1.1 + punch * 0.46 + leanFwd;
        const heldGlint = (isItemEnchanted(heldItem) || heldItem.id === ITEM.ENCHANTED_BOOK)
          ? parseColorToRgb(getEnchantGlintColor(heldItem.id)) : null;

        if (hDef?.isBlock) {
          const bc = this._blockApproxColor(heldItem.id);
          if (isTorchBlock(hDef.id)) {
            pPart(verts, hx, hyH + 0.12, hzH + 0.06, 0.07, 0.36, 0.07, [0.55, 0.36, 0.18]);
            pPart(emVerts, hx, hyH + 0.32, hzH + 0.06, 0.11, 0.11, 0.11, [1.0, 0.78, 0.24]);
          } else if (isBedBlock(hDef.id)) {
            pPart(verts, hx, hyH + 0.05, hzH + 0.08, 0.18, 0.08, 0.32, [0.56, 0.38, 0.20], 0.35);
            pPart(verts, hx, hyH + 0.11, hzH + 0.12, 0.18, 0.06, 0.21, [0.82, 0.16, 0.18], 0.35);
            pPart(verts, hx, hyH + 0.11, hzH - 0.03, 0.18, 0.07, 0.10, [0.96, 0.95, 0.93], 0.35);
          } else {
            pPart(verts, hx, hyH + 0.05, hzH + 0.08, 0.22, 0.22, 0.22, bc, 0.4);
          }
        } else if (hDef?.toolType === 'bow') {
          pPart(verts, hx, hyH + 0.16, hzH + 0.18, 0.045, 0.44, 0.055, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH + 0.40, hzH + 0.12, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH - 0.08, hzH + 0.12, 0.04, 0.16, 0.05, [0.56, 0.36, 0.16]);
          pPart(verts, hx, hyH + 0.16, hzH + 0.06, 0.016, 0.62, 0.016, [0.92, 0.90, 0.86]);
          if (heldGlint) pPart(emVerts, hx, hyH + 0.16 + gWave, hzH + 0.18, 0.065, 0.16, 0.075, heldGlint);
        } else if (hDef?.toolType === 'crossbow') {
          pPart(verts, hx, hyH + 0.14, hzH + 0.22, 0.07, 0.08, 0.44, [0.50, 0.32, 0.16]);
          pPart(verts, hx, hyH + 0.16, hzH + 0.38, 0.44, 0.055, 0.065, [0.68, 0.74, 0.80]);
          if (crossbowLoaded) pPart(emVerts, hx, hyH + 0.19, hzH + 0.32, 0.04, 0.04, 0.38, [0.55, 0.96, 1.0]);
          if (heldGlint) pPart(emVerts, hx, hyH + 0.16, hzH + 0.38, 0.46, 0.075, 0.085, heldGlint);
        } else if (hDef?.toolType === 'shield') {
          pPart(verts, hx + 0.06, hyH + 0.12, hzH + 0.12, 0.42, 0.62, 0.06, [0.56, 0.38, 0.20]);
          pPart(verts, hx + 0.06, hyH + 0.12, hzH + 0.15, 0.15, 0.16, 0.05, [0.78, 0.84, 0.90]);
        } else if (hDef?.toolType === 'shears') {
          pPart(verts, hx, hyH + 0.14, hzH + 0.16, 0.16, 0.06, 0.26, [0.80, 0.84, 0.88]);
          pPart(verts, hx, hyH + 0.10, hzH + 0.06, 0.18, 0.07, 0.12, [0.46, 0.48, 0.52]);
        } else if (hDef?.special === 'flint_steel') {
          pPart(verts, hx, hyH + 0.12, hzH + 0.12, 0.14, 0.14, 0.08, [0.74, 0.78, 0.82]);
          pPart(emVerts, hx, hyH + 0.18, hzH + 0.16, 0.06, 0.06, 0.06, [1.0, 0.62, 0.18]);
        } else if (hDef?.special === 'xp_bottle' || hDef?.potionEffect) {
          pPart(emVerts, hx, hyH + 0.08, hzH + 0.08, 0.15, 0.19, 0.15, hexToRgb(hDef.color));
        } else if (heldItem.id === ITEM.ENCHANTED_BOOK) {
          pPart(verts, hx, hyH + 0.10, hzH + 0.12, 0.20, 0.24, 0.08, [0.54, 0.22, 0.82]);
          pPart(emVerts, hx, hyH + 0.10, hzH + 0.12, 0.22, 0.08, 0.10, [0.95, 0.78, 1.0]);
        } else if (hDef?.toolType) {
          const tc = hexToRgb(hDef.color);
          pPart(verts, hx, hyH + 0.12, hzH + 0.12, 0.055, 0.42, 0.055, [0.48, 0.30, 0.14]);
          if (hDef.toolType === 'pickaxe') {
            pPart(verts, hx, hyH + 0.32, hzH + 0.12, 0.07, 0.08, 0.34, tc);
          } else if (hDef.toolType === 'sword') {
            pPart(verts, hx, hyH + 0.38, hzH + 0.16, 0.045, 0.50, 0.09, tc);
          } else if (hDef.toolType === 'hoe') {
            pPart(verts, hx, hyH + 0.32, hzH + 0.22, 0.055, 0.075, 0.24, tc);
          } else {
            pPart(verts, hx, hyH + 0.30, hzH + 0.15, 0.065, 0.18, 0.18, tc);
          }
          if (heldGlint) {
            pPart(emVerts, hx, hyH + 0.34 + gWave * 0.5, hzH + 0.14, 0.085, 0.14, 0.14, heldGlint);
          }
        }
      }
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
    const model = M4.translate(M4.create(), M4.identity(M4.create()), hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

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
    const bobX = Math.cos(walkBob) * 0.028;
    const bobY = Math.abs(Math.sin(walkBob)) * 0.032 + crouchOffset * 0.14;
    const blocking = Boolean(state.shieldBlocking && spec.category === 'SHIELD');
    const off = blocking && spec.blockOffset ? spec.blockOffset : spec.offset;
    const rot = blocking && spec.blockRotation ? spec.blockRotation : spec.rotation;
    const bobScale = blocking ? 0.38 : 1.0;

    let tx, ty, tz, rx, ry, rz;
    if (spec.category === 'BLOCK' || spec.category === 'BED') {
      tx = (off[0] + bobX * bobScale - sw * 0.24) * s;
      ty = off[1] - bobY * bobScale + sw * 0.12;
      tz = off[2] - sw * 0.22;
      ry = (rot[1] - sw * 0.45) * s;
      rz = rot[2] * s;
      rx = rot[0] + sw * 0.72;
    } else if (spec.meshType === 'crossbow') {
      tx = (off[0] + bobX * bobScale) * s;
      ty = off[1] - bobY * bobScale + sw * 0.08;
      tz = off[2] - sw * 0.14;
      ry = rot[1] * s;
      rz = rot[2] * s;
      rx = rot[0];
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

    let model = M4.identity(M4.create());
    model = M4.translate(model, model, tx, ty, tz);
    model = M4.rotateY(model, model, ry);
    model = M4.rotateZ(model, model, rz);
    model = M4.rotateX(model, model, rx);
    model = M4.scale(model, model, spec.scale[0], spec.scale[1], spec.scale[2]);

    return {
      spec,
      side: s,
      model,
      translation: [tx, ty, tz],
      rotation: [rx, ry, rz],
      scale: [...spec.scale],
    };
  }

  _buildViewmodelParts(item, spec, state = {}) {
    const def = item ? getDef(item.id) : null;
    const hexToRgb = (hex) => {
      const n = parseInt((hex || '#d8dee9').slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };
    const parts = [];
    const mt = spec.meshType;

    if (mt === 'bed') {
      // Sculpted 3D Cozy Red Bed (wood frame, 4 legs, crimson quilt, crisp white pillow)
      parts.push({ pos: [0, -0.06, 0], scale: [0.34, 0.11, 0.56], col: [0.56, 0.38, 0.20] });
      parts.push({ pos: [-0.14, -0.14, -0.24], scale: [0.055, 0.09, 0.055], col: [0.46, 0.30, 0.15] });
      parts.push({ pos: [0.14, -0.14, -0.24], scale: [0.055, 0.09, 0.055], col: [0.46, 0.30, 0.15] });
      parts.push({ pos: [-0.14, -0.14, 0.24], scale: [0.055, 0.09, 0.055], col: [0.46, 0.30, 0.15] });
      parts.push({ pos: [0.14, -0.14, 0.24], scale: [0.055, 0.09, 0.055], col: [0.46, 0.30, 0.15] });
      parts.push({ pos: [0, 0.025, 0.08], scale: [0.34, 0.095, 0.39], col: [0.82, 0.16, 0.18] });
      parts.push({ pos: [0, 0.03, -0.105], scale: [0.345, 0.098, 0.035], col: [0.94, 0.90, 0.86] });
      parts.push({ pos: [0, 0.035, -0.19], scale: [0.33, 0.105, 0.17], col: [0.96, 0.95, 0.93] });
    } else if (mt === 'torch') {
      parts.push({ pos: [0, -0.04, 0], scale: [0.085, 0.44, 0.085], col: [0.52, 0.34, 0.16] });
      parts.push({ pos: [0, 0.18, 0], scale: [0.095, 0.055, 0.095], col: [0.24, 0.16, 0.10] });
      parts.push({ pos: [0, 0.24, 0], scale: [0.115, 0.115, 0.115], col: [1.0, 0.72, 0.18], em: 1.55 });
      parts.push({ pos: [0, 0.26, 0], scale: [0.065, 0.075, 0.065], col: [1.0, 0.96, 0.78], em: 2.0 });
    } else if (mt === 'lantern') {
      parts.push({ pos: [0, -0.08, 0], scale: [0.22, 0.05, 0.22], col: [0.24, 0.27, 0.32] });
      parts.push({ pos: [0, 0.14, 0], scale: [0.20, 0.05, 0.20], col: [0.24, 0.27, 0.32] });
      parts.push({ pos: [0, 0.03, 0], scale: [0.16, 0.18, 0.16], col: [1.0, 0.76, 0.24], em: 1.6 });
      parts.push({ pos: [0, 0.20, 0], scale: [0.09, 0.08, 0.04], col: [0.34, 0.38, 0.44] });
    } else if (mt === 'shield' && def) {
      const bodyCol = hexToRgb(def.color);
      const rimCol = hexToRgb(def.accent);
      const bossCol = rimCol.map((v) => Math.min(1, v * 1.12));
      parts.push({ pos: [0, 0, 0], scale: [0.42, 0.62, 0.055], col: bodyCol });
      parts.push({ pos: [0, 0, -0.008], scale: [0.46, 0.66, 0.04], col: rimCol });
      parts.push({ pos: [0, 0.02, 0.03], scale: [0.16, 0.18, 0.035], col: bossCol });
    } else if (mt === 'scanner') {
      parts.push({ pos: [0, 0.0, 0], scale: [0.22, 0.30, 0.10], col: [0.14, 0.20, 0.28] });
      parts.push({ pos: [0, 0.03, 0.05], scale: [0.16, 0.16, 0.025], col: [0.05, 0.78, 0.92], em: 0.55 });
      parts.push({ pos: [0, 0.03, 0.065], scale: [0.04, 0.04, 0.015], col: [0.95, 0.82, 0.22], em: 0.65 });
      parts.push({ pos: [0.09, 0.22, 0], scale: [0.03, 0.18, 0.03], col: [0.68, 0.74, 0.80] });
      parts.push({ pos: [0.09, 0.32, 0], scale: [0.055, 0.055, 0.055], col: [0.96, 0.16, 0.14], em: 0.45 });
    } else if (mt === 'excavator') {
      parts.push({ pos: [-0.07, 0.0, 0], scale: [0.08, 0.32, 0.08], col: [0.82, 0.20, 0.18] });
      parts.push({ pos: [0.0, 0.02, 0], scale: [0.08, 0.34, 0.08], col: [0.88, 0.24, 0.20] });
      parts.push({ pos: [0.07, 0.0, 0], scale: [0.08, 0.32, 0.08], col: [0.82, 0.20, 0.18] });
      parts.push({ pos: [0.0, 0.06, 0], scale: [0.25, 0.05, 0.11], col: [0.20, 0.24, 0.28] });
      parts.push({ pos: [0.0, -0.06, 0], scale: [0.25, 0.05, 0.11], col: [0.20, 0.24, 0.28] });
      parts.push({ pos: [0.03, 0.22, 0], scale: [0.055, 0.055, 0.055], col: [1.0, 0.72, 0.16], em: 1.8 });
    } else if (mt === 'flint_steel') {
      parts.push({ pos: [-0.07, 0.08, 0], scale: [0.055, 0.26, 0.055], col: [0.76, 0.80, 0.85] });
      parts.push({ pos: [0.02, 0.20, 0], scale: [0.20, 0.055, 0.055], col: [0.76, 0.80, 0.85] });
      parts.push({ pos: [0.02, -0.04, 0], scale: [0.20, 0.055, 0.055], col: [0.64, 0.68, 0.74] });
      parts.push({ pos: [0.10, 0.08, 0.02], scale: [0.13, 0.16, 0.08], col: [0.20, 0.22, 0.26], rotZ: -0.25 });
      parts.push({ pos: [0.05, 0.12, 0.06], scale: [0.045, 0.045, 0.045], col: [1.0, 0.66, 0.18], em: 1.4 });
    } else if (mt === 'bucket' || mt === 'water_bucket' || mt === 'lava_bucket') {
      parts.push({ pos: [0, -0.06, 0], scale: [0.24, 0.24, 0.24], col: [0.74, 0.79, 0.85] });
      parts.push({ pos: [0, 0.07, 0], scale: [0.28, 0.06, 0.28], col: [0.84, 0.88, 0.93] });
      parts.push({ pos: [0, -0.18, 0], scale: [0.20, 0.04, 0.20], col: [0.56, 0.61, 0.68] });
      if (mt === 'water_bucket') parts.push({ pos: [0, 0.09, 0], scale: [0.23, 0.04, 0.23], col: [0.16, 0.68, 0.96], em: 0.22 });
      else if (mt === 'lava_bucket') parts.push({ pos: [0, 0.09, 0], scale: [0.23, 0.045, 0.23], col: [1.0, 0.48, 0.08], em: 1.45 });
      else parts.push({ pos: [0, 0.085, 0], scale: [0.22, 0.03, 0.22], col: [0.26, 0.30, 0.36] });
    } else if (mt === 'saddle') {
      parts.push({ pos: [0, 0.0, 0], scale: [0.28, 0.10, 0.32], col: [0.54, 0.26, 0.11] });
      parts.push({ pos: [0, 0.08, -0.12], scale: [0.26, 0.09, 0.09], col: [0.38, 0.17, 0.07] });
      parts.push({ pos: [0, 0.07, 0.12], scale: [0.24, 0.08, 0.08], col: [0.38, 0.17, 0.07] });
      parts.push({ pos: [0, -0.06, 0], scale: [0.31, 0.05, 0.08], col: [0.88, 0.72, 0.26] });
    } else if (mt === 'boat') {
      parts.push({ pos: [0, -0.06, 0], scale: [0.28, 0.07, 0.44], col: [0.62, 0.42, 0.22] });
      parts.push({ pos: [-0.14, 0.02, 0], scale: [0.05, 0.12, 0.44], col: [0.52, 0.34, 0.17] });
      parts.push({ pos: [0.14, 0.02, 0], scale: [0.05, 0.12, 0.44], col: [0.52, 0.34, 0.17] });
      parts.push({ pos: [0, 0.02, -0.20], scale: [0.26, 0.12, 0.06], col: [0.48, 0.31, 0.15] });
      parts.push({ pos: [0, 0.02, 0.20], scale: [0.26, 0.12, 0.06], col: [0.48, 0.31, 0.15] });
    } else if (mt === 'potion' && def) {
      parts.push({ pos: [0, 0.0, 0], scale: [0.20, 0.24, 0.20], col: hexToRgb(def.color), em: def.special === 'xp_bottle' ? 0.78 : 0.65 });
      parts.push({ pos: [0, 0.16, 0], scale: [0.10, 0.10, 0.10], col: [0.82, 0.90, 0.96] });
      parts.push({ pos: [0, 0.23, 0], scale: [0.08, 0.06, 0.08], col: [0.58, 0.38, 0.22] });
    } else if (mt === 'book') {
      parts.push({ pos: [0, 0.04, 0], scale: [0.28, 0.34, 0.08], col: [0.52, 0.22, 0.78] });
      parts.push({ pos: [0.02, 0.04, 0], scale: [0.25, 0.30, 0.06], col: [0.94, 0.90, 0.78] });
      parts.push({ pos: [0, 0.04, 0.045], scale: [0.29, 0.06, 0.02], col: [0.96, 0.78, 0.24], em: 0.35 });
    } else if (mt === 'shears') {
      parts.push({ pos: [-0.07, -0.06, 0], scale: [0.08, 0.18, 0.05], col: [0.45, 0.48, 0.54], rotZ: 0.28 });
      parts.push({ pos: [0.07, -0.06, 0], scale: [0.08, 0.18, 0.05], col: [0.45, 0.48, 0.54], rotZ: -0.28 });
      parts.push({ pos: [-0.04, 0.15, 0.015], scale: [0.065, 0.32, 0.032], col: [0.82, 0.86, 0.92], rotZ: -0.18 });
      parts.push({ pos: [0.04, 0.15, -0.015], scale: [0.065, 0.32, 0.032], col: [0.76, 0.80, 0.86], rotZ: 0.18 });
    } else if (mt === 'bow') {
      const wood = [0.54, 0.34, 0.16];
      parts.push({ pos: [0, 0.04, -0.08], scale: [0.055, 0.36, 0.055], col: wood });
      parts.push({ pos: [0, 0.28, -0.01], scale: [0.05, 0.22, 0.05], col: wood, rotX: 0.55 });
      parts.push({ pos: [0, -0.20, -0.01], scale: [0.05, 0.22, 0.05], col: wood, rotX: -0.55 });
      parts.push({ pos: [0, 0.04, 0.07], scale: [0.016, 0.64, 0.016], col: [0.92, 0.90, 0.86] });
      parts.push({ pos: [0.03, 0.05, -0.08], scale: [0.025, 0.025, 0.48], col: [0.66, 0.48, 0.26] });
      parts.push({ pos: [0.03, 0.05, -0.32], scale: [0.05, 0.05, 0.08], col: [0.42, 0.46, 0.52] });
    } else if (mt === 'crossbow') {
      const wood = [0.52, 0.33, 0.16];
      const steel = [0.66, 0.72, 0.78];
      const loaded = Boolean(state.crossbowLoaded);
      const charge = state.crossbowCharge || 0;
      parts.push({ pos: [0, 0.0, 0.0], scale: [0.08, 0.08, 0.54], col: wood });
      parts.push({ pos: [0, 0.02, -0.22], scale: [0.48, 0.05, 0.065], col: steel });
      parts.push({ pos: [-0.24, 0.02, -0.17], scale: [0.05, 0.05, 0.14], col: wood });
      parts.push({ pos: [0.24, 0.02, -0.17], scale: [0.05, 0.05, 0.14], col: wood });
      const pullZ = loaded ? 0.08 : (-0.18 + charge * 0.26);
      parts.push({ pos: [0, 0.03, pullZ], scale: [0.44, 0.016, 0.016], col: [0.92, 0.90, 0.86] });
      if (loaded || charge > 0.2) {
        parts.push({ pos: [0, 0.06, -0.10 + (1 - (loaded ? 1 : charge)) * 0.12], scale: [0.035, 0.035, 0.46], col: [0.64, 0.44, 0.24] });
        parts.push({ pos: [0, 0.06, -0.34], scale: [0.06, 0.06, 0.09], col: [0.42, 0.94, 1.0], em: loaded ? 0.9 : 0.1 });
      }
    } else if (def && def.toolType) {
      const headCol = hexToRgb(def.color).map((v) => v * 0.78);
      const accentCol = hexToRgb(def.accent).map((v) => v * 0.72);
      const woodCol = [0.44, 0.27, 0.14];
      const gripCol = [0.28, 0.17, 0.09];
      parts.push({ pos: [0, -0.02, 0], scale: [0.058, 0.56, 0.058], col: woodCol });
      parts.push({ pos: [0, -0.18, 0], scale: [0.068, 0.14, 0.068], col: gripCol });
      parts.push({ pos: [0, 0.20, 0], scale: [0.09, 0.065, 0.09], col: accentCol });
      if (mt === 'pickaxe') {
        parts.push({ pos: [0, 0.25, 0], scale: [0.42, 0.075, 0.072], col: headCol });
        parts.push({ pos: [-0.20, 0.185, 0], scale: [0.075, 0.13, 0.064], col: accentCol });
        parts.push({ pos: [0.20, 0.185, 0], scale: [0.075, 0.13, 0.064], col: accentCol });
      } else if (mt === 'axe') {
        parts.push({ pos: [0.10, 0.19, 0], scale: [0.22, 0.22, 0.065], col: headCol });
        parts.push({ pos: [0.20, 0.19, 0], scale: [0.04, 0.24, 0.045], col: accentCol });
      } else if (mt === 'shovel') {
        parts.push({ pos: [0, 0.34, 0], scale: [0.17, 0.22, 0.052], col: headCol });
      } else if (mt === 'hoe') {
        parts.push({ pos: [0.12, 0.25, 0], scale: [0.28, 0.07, 0.062], col: headCol });
        parts.push({ pos: [0.23, 0.19, 0], scale: [0.065, 0.13, 0.056], col: accentCol });
      } else if (mt === 'sword') {
        parts.push({ pos: [0, 0.02, 0], scale: [0.24, 0.055, 0.075], col: accentCol });
        parts.push({ pos: [0, 0.35, 0], scale: [0.085, 0.60, 0.036], col: headCol });
      }
    } else if (mt === 'flat' && def) {
      const ic = def.color ? hexToRgb(def.color) : [0.82, 0.80, 0.72];
      const ac = def.accent ? hexToRgb(def.accent) : [0.55, 0.52, 0.48];
      parts.push({ pos: [0, 0.02, 0], scale: [0.22, 0.22, 0.08], col: ic });
      parts.push({ pos: [0, -0.08, 0.01], scale: [0.12, 0.10, 0.06], col: ac });
    } else {
      // Bare arm when empty right hand
      parts.push({ pos: [0.02, -0.18, 0.04], scale: [0.16, 0.22, 0.16], col: [0.22, 0.44, 0.56] });
      parts.push({ pos: [0.02, 0.04, 0.02], scale: [0.135, 0.28, 0.135], col: [0.76, 0.58, 0.45] });
    }
    return parts;
  }

  _renderViewmodel(aspect, heldItem, swingProg, walkBob, sky, time, offhandItem = null, shieldBlocking = false, crossbowLoaded = false, crossbowCharge = 0, crouchOffset = 0) {
    const gl = this.gl;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    const vmProj = M4.perspective(M4.create(), (56 * Math.PI) / 180, aspect, 0.05, 10.0);
    const amb = 0.35 + 0.45 * sky.dayFactor;
    const vmSunScale = Math.min(0.82, sky.sunIntensity * 0.54);
    const vmAmbScale = 0.25 + 0.28 * sky.dayFactor;

    const drawParts = (parts, baseMat, side, rimPow, glintRgb, glintStr) => {
      gl.useProgram(this.progSolid.program);
      const su = this.progSolid.u;
      gl.uniformMatrix4fv(su.uViewProj, false, vmProj);
      gl.uniform3fv(su.uSunDir, [0.45, 0.72, 0.52]);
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

      const s = side < 0 ? -1 : 1;
      for (const part of parts) {
        let m = M4.translate(M4.create(), baseMat, part.pos[0] * s, part.pos[1], part.pos[2]);
        if (part.rotZ) m = M4.rotateZ(m, m, part.rotZ * s);
        if (part.rotY) m = M4.rotateY(m, m, part.rotY * s);
        if (part.rotX) m = M4.rotateX(m, m, part.rotX);
        m = M4.scale(m, m, part.scale[0], part.scale[1], part.scale[2]);
        gl.uniformMatrix4fv(su.uModel, false, m);
        gl.uniform1f(su.uEmissive, part.em || 0.0);
        gl.uniform3fv(su.uSkyHorizon, [
          sky.skyHorizon[0] * part.col[0],
          sky.skyHorizon[1] * part.col[1],
          sky.skyHorizon[2] * part.col[2],
        ]);
        gl.uniform3fv(su.uSunColor, [
          sky.sunColor[0] * vmSunScale * part.col[0],
          sky.sunColor[1] * vmSunScale * part.col[1],
          sky.sunColor[2] * vmSunScale * part.col[2],
        ]);
        gl.uniform3fv(su.uAmbient, [vmAmbScale * part.col[0], vmAmbScale * part.col[1], vmAmbScale * part.col[2]]);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
      }
      if (su.uGlintStrength) gl.uniform1f(su.uGlintStrength, 0.0);
      gl.bindVertexArray(null);
    };

    const drawTexturedBlock = (def, side, model) => {
      const isLeft = side < 0;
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

      gl.useProgram(this.progViewmodel.program);
      const vu = this.progViewmodel.u;
      gl.uniformMatrix4fv(vu.uProj, false, vmProj);
      gl.uniformMatrix4fv(vu.uModel, false, model);
      gl.uniform1i(vu.uAlbedoTex, 0);
      gl.uniform1i(vu.uPbrTex, 2);
      gl.uniform3fv(vu.uSunColor, [sky.sunColor[0] * sky.sunIntensity, sky.sunColor[1] * sky.sunIntensity, sky.sunColor[2] * sky.sunIntensity]);
      gl.uniform3fv(vu.uAmbient, [amb, amb, amb * 1.06]);
      gl.uniform3fv(vu.uTint, def.tintGrass || def.tintFoliage ? [0.48, 0.76, 0.34] : [1, 1, 1]);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.bindVertexArray(null);
    };

    const renderHand = (side, item) => {
      const itemId = item ? item.id : null;
      const def = itemId != null ? getDef(itemId) : null;
      const xform = this.computeViewmodelTransform(itemId, side, {
        swingProg, walkBob, crouchOffset, shieldBlocking,
      });
      const { spec, model } = xform;

      if (spec.meshType === 'block' && def && def.isBlock) {
        drawTexturedBlock(def, side, model);
        return { ...xform, partCount: 1, blockHalfExtent: 0.26 };
      }
      const parts = this._buildViewmodelParts(item, spec, {
        crossbowLoaded: side > 0 ? crossbowLoaded : false,
        crossbowCharge: side > 0 ? crossbowCharge : 0,
      });
      const isEnch = Boolean(item && (isItemEnchanted(item) || item.id === ITEM.ENCHANTED_BOOK));
      const glintRgb = isEnch ? parseColorToRgb(getEnchantGlintColor(item.id)) : null;
      const rimPow = spec.category === 'TOOL' || spec.category === 'SHIELD' ? 0.16 : 0.08;
      drawParts(parts, model, side, rimPow, glintRgb, isEnch ? 0.85 : 0.0);
      return { ...xform, partCount: parts.length, parts };
    };

    // 1. Right Hand (+1): always rendered (shows bare arm if empty)
    this._lastViewmodelDebug.right = renderHand(+1, heldItem);

    // 2. Left Hand (-1): rendered identically when holding any off-hand item
    this._lastViewmodelDebug.left = offhandItem ? renderHand(-1, offhandItem) : null;
  }
}
