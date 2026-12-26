// ============================================================================
// AETHERCRAFT — Console-Grade WebGL2 Rendering Engine
// Shadow Maps, HDR Post-FX, Bloom, God Rays, Clouds, Viewmodel, Particles & Wildlife
// ============================================================================

import { B, BLOCKS, ITEMS, CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL } from './constants.js';
import {
  SHADOW_VERT, SHADOW_FRAG, WORLD_VERT, WORLD_FRAG,
  SKY_VERT, SKY_FRAG, CLOUD_VERT, CLOUD_FRAG,
  SOLID_VERT, SOLID_FRAG, VIEWMODEL_VERT, VIEWMODEL_FRAG,
  BRIGHT_FRAG, BLUR_FRAG, COMPOSITE_FRAG,
} from './shaders.js';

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

    // Viewmodel textured cube buffer (updated dynamically when held block changes)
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
    const wa = uploadBuf(ch.waterVao, ch.waterVbo, meshData.waterData);
    ch.waterVao = wa.vao; ch.waterVbo = wa.vbo; ch.waterCount = wa.count;
    this._shadowDirty = true;
  }

  freeChunk(ch) {
    const gl = this.gl;
    if (ch.opaqueVao) gl.deleteVertexArray(ch.opaqueVao);
    if (ch.opaqueVbo) gl.deleteBuffer(ch.opaqueVbo);
    if (ch.waterVao) gl.deleteVertexArray(ch.waterVao);
    if (ch.waterVbo) gl.deleteBuffer(ch.waterVbo);
    ch.opaqueVao = ch.opaqueVbo = ch.waterVao = ch.waterVbo = null;
    ch.opaqueCount = ch.waterCount = 0;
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
      [B.GRASS]: [0.42, 0.72, 0.28], [B.DIRT]: [0.50, 0.35, 0.22], [B.STONE]: [0.55, 0.57, 0.60],
      [B.SAND]: [0.88, 0.80, 0.58], [B.OAK_LOG]: [0.48, 0.34, 0.20], [B.OAK_PLANKS]: [0.68, 0.50, 0.30],
      [B.SAKURA_LEAVES]: [0.96, 0.64, 0.78], [B.AUTUMN_LEAVES]: [0.88, 0.44, 0.16],
      [B.SNOW_BLOCK]: [0.94, 0.97, 1.0], [B.AMETHYST_BLOCK]: [0.76, 0.42, 0.98],
      [B.GOLD_BLOCK]: [0.98, 0.80, 0.24], [B.DIAMOND_ORE]: [0.35, 0.92, 0.95], [B.TNT]: [0.86, 0.22, 0.18],
      [B.LAPIS_ORE]: [0.22, 0.48, 0.95], [B.REDSTONE_ORE]: [0.95, 0.22, 0.20], [B.EMERALD_ORE]: [0.20, 0.88, 0.42],
      [B.SLIME_BLOCK]: [0.48, 0.90, 0.38], [B.PUMPKIN]: [0.90, 0.50, 0.12], [B.MELON]: [0.55, 0.80, 0.28],
      [B.NETHERRACK]: [0.58, 0.22, 0.20], [B.END_STONE]: [0.88, 0.86, 0.62], [B.PURPUR]: [0.70, 0.48, 0.74],
    };
    return map[id] || [0.62, 0.62, 0.66];
  }

  _makeMob(kind, x, y, z, extra = {}) {
    const specs = {
      deer:     { name: 'Forest Deer',       hp: 10, hostile: false, radius: 0.68, height: 1.45, color: [0.64, 0.44, 0.26] },
      sheep:    { name: 'Highland Sheep',    hp: 8,  hostile: false, radius: 0.65, height: 1.10, color: [0.92, 0.90, 0.86] },
      cow:      { name: 'Meadow Cow',        hp: 10, hostile: false, radius: 0.72, height: 1.28, color: [0.36, 0.25, 0.18] },
      pig:      { name: 'Wild Pig',          hp: 8,  hostile: false, radius: 0.62, height: 0.92, color: [0.95, 0.64, 0.66] },
      bird:     { name: 'Sky Gull',          hp: 4,  hostile: false, radius: 0.52, height: 0.55, color: [0.92, 0.94, 0.98] },
      fish:     { name: 'Tropical Reef Fish',hp: 4,  hostile: false, radius: 0.48, height: 0.48, color: [0.98, 0.44, 0.14] },
      zombie:   { name: 'Cave Zombie',       hp: 18, hostile: true,  radius: 0.58, height: 1.85, color: [0.34, 0.60, 0.32] },
      spider:   { name: 'Cave Spider',       hp: 12, hostile: true,  radius: 0.82, height: 0.82, color: [0.18, 0.17, 0.22] },
      skeleton: { name: 'Mine Skeleton',     hp: 16, hostile: true,  radius: 0.56, height: 1.85, color: [0.88, 0.88, 0.84] },
    };
    const sp = specs[kind] || specs.sheep;
    const initYaw = extra.yaw ?? (Math.random() * Math.PI * 2);
    return {
      kind,
      name: sp.name,
      hp: sp.hp,
      maxHp: sp.hp,
      hostile: sp.hostile,
      radius: sp.radius,
      height: sp.height,
      x, y, z,
      visualY: y,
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
      fleeTimer: 0,
      attackCooldown: 0,
      color: sp.color,
      ...extra,
    };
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

    // Ambient atmospheric particles (Sakura petals, Alpine snow, Dusk Fireflies)
    if (!isSubmerged && !isUnderground && this.particles.length < 140 && Math.random() < dt * 18) {
      const px = playerPos[0] + (Math.random() - 0.5) * 28;
      const pz = playerPos[2] + (Math.random() - 0.5) * 28;
      const bio = world.getBiomeAt(Math.floor(px), Math.floor(pz));
      if (bio.id === 3) { // Sakura drifting petals
        this.particles.push({
          x: px, y: playerPos[1] + 7 + Math.random() * 8, z: pz,
          vx: 0.7 + Math.random() * 0.6, vy: -0.65 - Math.random() * 0.4, vz: 0.3 + Math.random() * 0.5,
          size: 0.08, color: [1.0, 0.74, 0.86], emissive: 0.12, gravity: 0.0, life: 4.5, maxLife: 4.5,
        });
      } else if (bio.id === 1) { // Alpine snowflakes
        this.particles.push({
          x: px, y: playerPos[1] + 9 + Math.random() * 8, z: pz,
          vx: (Math.random() - 0.5) * 0.8, vy: -1.4 - Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.8,
          size: 0.07, color: [0.95, 0.98, 1.0], emissive: 0.1, gravity: 0.0, life: 4.5, maxLife: 4.5,
        });
      } else if (dayFactor < 0.42) { // Nocturnal glowing fireflies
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

    // Maintain living voxel wildlife & hostile cave/mineshaft/night mobs!
    if (this.entities.length < 26 && Math.random() < dt * 5.0) {
      const ang = Math.random() * Math.PI * 2;
      const dist = isSubmerged ? (5 + Math.random() * 14) : isUnderground ? (7 + Math.random() * 14) : (8 + Math.random() * 24);
      const ex = playerPos[0] + Math.cos(ang) * dist;
      const ez = playerPos[2] + Math.sin(ang) * dist;

      if (isUnderground) {
        // Spawn hostile Cave Zombies, Cave Spiders & Mine Skeletons in open mineshaft/cave floors!
        const bx = Math.floor(ex), bz = Math.floor(ez);
        for (let dy = -3; dy <= 3; dy++) {
          const sy = Math.floor(playerPos[1] - 1.5) + dy;
          if (sy < 3 || sy > 28) continue;
          const bFloor = world.getBlock(bx, sy - 1, bz);
          const bFeet = world.getBlock(bx, sy, bz);
          const bHead = world.getBlock(bx, sy + 1, bz);
          if (BLOCKS[bFloor]?.solid && !BLOCKS[bFeet]?.solid && !BLOCKS[bHead]?.solid && bFeet !== B.WATER && bFeet !== B.LAVA) {
            const hKind = Math.random() < 0.42 ? 'zombie' : (Math.random() < 0.55 ? 'spider' : 'skeleton');
            this.entities.push(this._makeMob(hKind, bx + 0.5, sy, bz + 0.5));
            break;
          }
        }
      } else {
        const col = world.sampler.sampleColumn(Math.floor(ex), Math.floor(ez));
        if (col.height <= SEA_LEVEL - 2) {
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
        } else if (!isSubmerged && dayFactor < 0.36 && Math.random() < 0.52 && col.height > SEA_LEVEL + 1) {
          // Hostile nocturnal mobs outdoors at night!
          const hKind = Math.random() < 0.45 ? 'zombie' : (Math.random() < 0.55 ? 'skeleton' : 'spider');
          this.entities.push(this._makeMob(hKind, ex, col.height + 1.0, ez));
        } else if (!isSubmerged && Math.random() < 0.22) {
          this.entities.push(this._makeMob('bird', ex, Math.max(SEA_LEVEL + 15, col.height + 13 + Math.random() * 10), ez, {
            speed: 4.5 + Math.random() * 2.0,
            turn: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.25),
            color: Math.random() > 0.5 ? [0.92, 0.94, 0.98] : [0.35, 0.58, 0.85],
          }));
        } else if (!isSubmerged && col.height > SEA_LEVEL + 1 && col.biomeId !== 6) {
          const r = Math.random();
          const kind = r < 0.28 ? 'deer' : r < 0.56 ? 'sheep' : r < 0.80 ? 'cow' : 'pig';
          this.entities.push(this._makeMob(kind, ex, col.height + 1.0, ez));
        }
      }
    }

    // Smooth physics-driven entity AI, steering, inertia, step-hopping & melee combat
    const mdt = Math.min(dt, 0.05);
    const wrapAngle = (a) => {
      let d = (a + Math.PI) % (Math.PI * 2);
      if (d < 0) d += Math.PI * 2;
      return d - Math.PI;
    };
    const lerpAngle = (cur, target, alpha) => cur + wrapAngle(target - cur) * Math.min(1, Math.max(0, alpha));
    const isSolid = (bx, by, bz) => Boolean(BLOCKS[world.getBlock(bx, by, bz)]?.solid);
    const isHazard = (b) => b === B.WATER || b === B.LAVA;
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

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      const distPlayer = Math.hypot(e.x - playerPos[0], e.z - playerPos[2]);
      if (distPlayer > 82 || e.hp <= 0) {
        this.entities.splice(i, 1);
        continue;
      }
      if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - mdt);
      if (e.fleeTimer > 0) e.fleeTimer = Math.max(0, e.fleeTimer - mdt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - mdt);
      if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - mdt);
      if (e.jumpCooldown > 0) e.jumpCooldown = Math.max(0, e.jumpCooldown - mdt);
      if (e.steerCooldown > 0) e.steerCooldown = Math.max(0, e.steerCooldown - mdt);
      if (e.visualY === undefined) e.visualY = e.y;
      if (e.targetYaw === undefined) e.targetYaw = e.yaw;
      if (e.moveVx === undefined) { e.moveVx = 0; e.moveVz = 0; e.speedSmooth = 0; }

      const knockDamp = Math.exp(-5.4 * mdt);

      if (e.kind === 'fish') {
        // Silky underwater steering with look-ahead avoidance and smooth glide inertia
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
        // Smooth thermal soaring with gentle curving paths & altitude glide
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
        // Ground wildlife & hostile mobs: smooth steering, inertia, wall sliding, step-hop & gravity
        let desiredSpeed = 1.55;
        const playerFeetY = player ? player.y : (playerPos[1] - 1.62);
        const dyP = Math.abs(playerFeetY - e.y);
        let turnSpeed = 4.6;

        if (e.hostile && distPlayer < 16 && dyP < 5) {
          e.targetYaw = Math.atan2(playerPos[0] - e.x, playerPos[2] - e.z);
          const stopDist = e.kind === 'spider' ? 1.15 : 1.05;
          const meleeReach = e.kind === 'spider' ? 1.42 : 1.32;
          e.moving = distPlayer > stopDist;
          desiredSpeed = e.kind === 'spider' ? 3.15 : 2.35;
          turnSpeed = 9.5;
          // Authentic Minecraft melee hit check: must be adjacent, same elevation band, AND clear solid line-of-sight!
          if (player && !player.creative && distPlayer < meleeReach && dyP < 1.15 && e.attackCooldown <= 0) {
            const mobChestY = e.y + Math.min(1.15, (e.height || 1.2) * 0.62);
            const playerTorsoY = playerFeetY + 0.92;
            const dx3 = playerPos[0] - e.x;
            const dy3 = playerTorsoY - mobChestY;
            const dz3 = playerPos[2] - e.z;
            const dist3d = Math.hypot(dx3, dy3, dz3);
            if (dist3d < 1.55) {
              const invD = 1 / Math.max(0.001, dist3d);
              const clearDist = player.raycastSolidDist(e.x, mobChestY, e.z, dx3 * invD, dy3 * invD, dz3 * invD, dist3d);
              if (clearDist + 0.18 >= dist3d) {
                e.attackCooldown = 1.25;
                e.attackAnim = 0.28;
                player.takeDamage(e.kind === 'zombie' ? 3 : 2);
              }
            }
          }
        } else if (e.fleeTimer > 0) {
          e.targetYaw = Math.atan2(e.x - playerPos[0], e.z - playerPos[2]);
          e.moving = true;
          desiredSpeed = 3.75;
          turnSpeed = 9.0;
        } else {
          e.walkTimer -= mdt;
          if (e.walkTimer <= 0) {
            e.moving = !e.moving;
            e.walkTimer = e.moving ? (2.4 + Math.random() * 4.2) : (1.6 + Math.random() * 3.0);
            if (e.moving) {
              e.targetYaw = e.yaw + (Math.random() - 0.5) * 2.4;
              e.turnDir = Math.random() < 0.5 ? 1 : -1;
            }
          } else if (e.moving) {
            // Subtle organic meandering drift while grazing/strolling
            e.targetYaw += Math.sin(e.phase * 0.21 + (e.maxHp || 8)) * 0.28 * mdt;
          }
        }

        // Smooth shortest-arc angular turn (zero abrupt yaw snapping!)
        e.yaw = lerpAngle(e.yaw, e.targetYaw, 1 - Math.exp(-turnSpeed * mdt));

        // Gentle look-ahead hazard & obstacle steering before bumping into walls/water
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
            speedScale = 0.25;
          } else if (BLOCKS[bAhead]?.solid && !BLOCKS[bAbove]?.solid && e.onGround && e.jumpCooldown <= 0) {
            // Smooth parabolic hop up a 1-block ledge instead of instant teleport!
            e.vy = 6.95;
            e.onGround = false;
            e.jumpCooldown = 0.42;
          }
        }

        // Smooth horizontal acceleration & deceleration (slow gently during sharp turns)
        const angleErr = Math.abs(wrapAngle(e.targetYaw - e.yaw));
        const turnSlow = Math.max(0.22, Math.cos(Math.min(angleErr, Math.PI * 0.5)));
        const targetVx = e.moving ? fwdX * desiredSpeed * speedScale * turnSlow : 0;
        const targetVz = e.moving ? fwdZ * desiredSpeed * speedScale * turnSlow : 0;
        const accelAlpha = 1 - Math.exp(-(e.onGround ? 8.5 : 3.5) * mdt);
        e.moveVx += (targetVx - e.moveVx) * accelAlpha;
        e.moveVz += (targetVz - e.moveVz) * accelAlpha;

        // Per-axis solid collision with smooth wall-sliding & ledge step-hop assist
        const totalVx = e.moveVx + e.vx;
        const totalVz = e.moveVz + e.vz;

        const nx = e.x + totalVx * mdt;
        if (!isBodyBlocked(nx, e.y, e.z, physR, e.height)) {
          e.x = nx;
        } else {
          if (e.onGround && e.jumpCooldown <= 0 && !isBodyBlocked(nx, e.y + 1.02, e.z, physR, e.height)) {
            e.vy = 6.95;
            e.onGround = false;
            e.jumpCooldown = 0.42;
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
            e.jumpCooldown = 0.42;
          } else {
            e.moveVz *= 0.25;
            e.vz *= 0.25;
            if (e.steerCooldown <= 0) {
              e.targetYaw = e.yaw + (e.turnDir || 1) * 1.45;
              e.steerCooldown = 0.45;
            }
          }
        }

        // Smooth knockback exponential decay
        e.vx *= knockDamp;
        e.vz *= knockDamp;

        // Buoyancy if knocked into water + continuous smooth gravity & solid ground landing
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
          if (hitCeil) {
            e.vy = 0;
          } else {
            e.y = Math.max(2, ny);
          }
          e.onGround = false;
        }

        // Gentle un-stick if spawned slightly intersecting a terrain block
        if (isSolid(Math.floor(e.x), Math.floor(e.y + 0.05), Math.floor(e.z)) && !isSolid(Math.floor(e.x), Math.floor(e.y + 1.05), Math.floor(e.z))) {
          e.y += mdt * 8.0;
        }

        // Ultra-fluid visual elevation interpolation & speed-proportional gait phase
        if (Math.abs(e.y - e.visualY) > 2.5) e.visualY = e.y;
        else e.visualY += (e.y - e.visualY) * (1 - Math.exp(-18.0 * mdt));

        const actualSp = Math.hypot(e.moveVx, e.moveVz);
        e.speedSmooth += (actualSp - e.speedSmooth) * (1 - Math.exp(-10.0 * mdt));
        e.phase += mdt * (0.9 + e.speedSmooth * 3.8);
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

    const { pos, yaw, pitch, fov, time, timeOfDay, underwater, heldItem, swingProg, walkBob, targetHit, breakProgress, thirdPerson, hideHand } = state;
    const biomeInfo = world.getBiomeAt(Math.floor(pos[0]), Math.floor(pos[2]));
    this.updateAtmosphere(timeOfDay, biomeInfo.fogTint);
    const sky = this.skyState;

    // Camera matrices (reusing pre-allocated Float32Array(16) buffers for zero GC!)
    const forward = [
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw),
    ];
    let camPos = [pos[0], pos[1], pos[2]];
    let lookTarget = [pos[0] + forward[0], pos[1] + forward[1], pos[2] + forward[2]];

    if (thirdPerson) {
      const dist = 5.2;
      camPos = [pos[0] - forward[0] * dist, pos[1] - forward[1] * dist + 1.1, pos[2] - forward[2] * dist];
      lookTarget = [pos[0], pos[1] + 0.3, pos[2]];
    }

    const aspect = this.width / this.height;
    const proj = M4.perspective(this._mProj, (fov * Math.PI) / 180, aspect, 0.1, 360.0);
    const view = M4.lookAt(this._mView, camPos, lookTarget, [0, 1, 0]);
    const viewProj = M4.multiply(this._mViewProj, proj, view);
    const invViewProj = M4.invert(this._mInvVP, viewProj);
    this.lastInvViewProj = invViewProj;
    this.lastCamPos = camPos;
    const frustum = extractFrustum(viewProj);

    // Collect visible chunks & sort front-to-back for Early-Z fragment rejection!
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
      if (d < shadowDist && ch.opaqueCount > 0) shadowChunks.push(ch);
      if (boxInFrustum(frustum, cx0, 0, cz0, cx0 + CHUNK_SIZE, CHUNK_HEIGHT, cz0 + CHUNK_SIZE)) {
        ch._sortDist = d;
        visibleChunks.push(ch);
      }
    }
    visibleChunks.sort((a, b) => a._sortDist - b._sortDist);

    // Smart dirty-checked directional shadow map (redraws ONLY when chunks change, player moves >0.55m, or sun shifts!)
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

    // Bind PBR textures globally on units 0, 1, 2
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.normalTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pbrTex);

    // ==================== PASS 1: SHADOW MAP ====================
    if (needShadowRedraw) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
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
        gl.bindVertexArray(ch.opaqueVao);
        gl.drawArrays(gl.TRIANGLES, 0, ch.opaqueCount);
      }
      gl.bindVertexArray(null);
    }

    // ==================== PASS 2: HDR SCENE RENDER ====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, this.width, this.height);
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

    // 2B. Opaque PBR Voxel Chunks
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const fogEnd = Math.max(52, (this.settings.renderDistance - 0.25) * CHUNK_SIZE);
    const fogStart = fogEnd * 0.62;

    // Check if held item emits real-time dynamic hand light!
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

    for (const ch of visibleChunks) {
      if (ch.opaqueCount === 0) continue;
      gl.bindVertexArray(ch.opaqueVao);
      gl.drawArrays(gl.TRIANGLES, 0, ch.opaqueCount);
    }

    // 2C. Living Ambient Wildlife, Third-Person Avatar & 3D Particles
    this._renderDynamicObjects(viewProj, sky, pos, yaw, thirdPerson, time, camPos, fogStart, fogEnd);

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

    // 2E. Animated Reflective Water & Crystal Glass Pass
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.useProgram(this.progWorld.program);
    gl.uniform1i(wu.uIsWaterPass, 1);
    for (const ch of visibleChunks) {
      if (ch.waterCount === 0) continue;
      gl.bindVertexArray(ch.waterVao);
      gl.drawArrays(gl.TRIANGLES, 0, ch.waterCount);
    }
    gl.depthMask(true);

    // 2F. Targeted Block Selection Outline + Mining Crack Overlay
    if (targetHit && !hideHand) {
      this._renderTargetOutline(viewProj, targetHit, breakProgress);
    }

    // 2G. First-Person 3D Held Block / Sculpted Tool Viewmodel
    if (!thirdPerson && !hideHand) {
      this._renderViewmodel(aspect, heldItem, swingProg, walkBob, sky, time);
    }

    gl.disable(gl.BLEND);

    // ==================== PASS 3: BLOOM & VOLUMETRIC GOD RAYS ====================
    // Project sun direction onto screen space for radial sun shafts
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

      // Extract bright emissives + radial sun shafts into bloomFboA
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

      // Horizontal + Vertical separable blur passes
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
    gl.uniform1f(this.progComposite.u.uSharpness, this.settings.sharpness ?? 0.52);

    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  _renderDynamicObjects(viewProj, sky, playerPos, playerYaw, thirdPerson, time, camPos, fogStart, fogEnd) {
    const gl = this.gl;
    const verts = { buf: this._dynBuf, len: 0 };
    const emVerts = { buf: this._emBuf, len: 0 };

    // Static unit-cube face table (allocated once per class, zero per-frame GC!)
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
      const need = arr.len + 324; // 6 faces * 6 verts * 9 floats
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

    // Particles
    for (const p of this.particles) {
      const target = p.emissive > 0.4 ? emVerts : verts;
      const sc = p.size * Math.min(1, p.life / (p.maxLife * 0.35));
      pushBox(target, p.x, p.y, p.z, sc, sc, sc, p.life * 4, p.color);
    }

    // Living Wildlife & Hostile Mob Entities (detailed voxel anatomy, expressive eyes, smooth gait & hit-flash!)
    for (const e of this.entities) {
      const hurt = e.hurtTimer > 0;
      const tint = (c) => hurt ? [1.0, 0.24, 0.20] : c;
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      const rx = Math.cos(e.yaw), rz = -Math.sin(e.yaw);
      const ey = e.visualY ?? e.y;
      const strideAmt = Math.min(1.0, (e.speedSmooth ?? 0) / 1.45);
      const breath = Math.sin(time * 2.5 + e.x * 0.7 + e.z * 0.5) * 0.012;
      const walkBob = Math.abs(Math.sin(e.phase)) * 0.042 * strideAmt + breath;
      const lunge = (e.attackAnim || 0) > 0 ? Math.sin((e.attackAnim / 0.28) * Math.PI) * 0.22 : 0;

      // Local-space helper: +right (X), +up (Y), +fwd (Z) aligned cleanly with mob yaw
      const part = (arr, right, up, fwd, sx, sy, sz, col, yawOff = 0) => {
        pushBox(arr, e.x + rx * right + fx * fwd, ey + up, e.z + rz * right + fz * fwd, sx, sy, sz, e.yaw + yawOff, col);
      };
      const whiteEye = tint([0.97, 0.97, 0.98]);
      const darkPupil = tint([0.06, 0.06, 0.08]);

      if (e.kind === 'fish') {
        const wag = Math.sin(e.phase * 2.4) * (0.16 + 0.20 * strideAmt);
        const body = tint(e.color);
        const acc = tint(e.accent || [0.98, 0.96, 0.94]);
        // Tapered tropical body + vertical stripe + dorsal/pectoral/forked tail fins + side eyes!
        part(verts, 0, 0, 0.02, 0.14, 0.22, 0.38, body);
        part(verts, 0, 0, 0.22, 0.11, 0.16, 0.10, body); // Snout
        part(verts, 0, 0, 0.02, 0.152, 0.225, 0.10, acc); // Tropical stripe
        part(verts, 0, 0.13, -0.02, 0.035, 0.10, 0.24, acc); // Dorsal fin
        part(verts, 0, -0.12, -0.02, 0.035, 0.07, 0.16, acc); // Ventral fin
        part(verts, 0.09, -0.03, 0.06, 0.07, 0.08, 0.10, acc, 0.25); // Right pectoral
        part(verts, -0.09, -0.03, 0.06, 0.07, 0.08, 0.10, acc, -0.25); // Left pectoral
        part(verts, 0, 0, -0.26, 0.045, 0.22, 0.18, acc, wag); // Wagging tail fin
        // Crisp eyes on both sides of head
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
        // Body, head, golden beak, eyes, fanned tail & 2-segment wings with dark wingtips
        part(verts, 0, lift, 0, 0.28, 0.20, 0.52, white);
        part(verts, 0, lift + 0.06, -0.02, 0.26, 0.10, 0.36, slate); // Mantle back
        part(verts, 0, lift + 0.07, 0.30, 0.20, 0.18, 0.22, white); // Head
        part(verts, 0, lift + 0.04, 0.47, 0.08, 0.06, 0.16, beak); // Beak
        part(verts, 0.102, lift + 0.10, 0.34, 0.02, 0.045, 0.045, darkPupil); // Right eye
        part(verts, -0.102, lift + 0.10, 0.34, 0.02, 0.045, 0.045, darkPupil); // Left eye
        part(verts, 0, lift + 0.02, -0.34, 0.26, 0.05, 0.20, white); // Tail fan
        part(verts, 0.34, lift + flap * 0.65, 0.02, 0.42, 0.068, 0.26, white); // Inner wings
        part(verts, -0.34, lift + flap * 0.65, 0.02, 0.42, 0.068, 0.26, white);
        part(verts, 0.65, lift + flap * 0.92, -0.02, 0.30, 0.056, 0.20, tip); // Connected wingtips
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
        // Head + hair cap + furrowed brow + deep-set glowing eyes + nose + snarling mouth
        part(verts, 0, hy, lunge * 0.3, 0.46, 0.46, 0.46, skin);
        part(verts, 0, hy + 0.20, lunge * 0.3 - 0.02, 0.48, 0.10, 0.48, hair);
        part(verts, 0, hy + 0.09, lunge * 0.3 + 0.235, 0.38, 0.05, 0.03, skinDark); // Brow ridge
        part(verts, 0.11, hy + 0.03, lunge * 0.3 + 0.234, 0.105, 0.068, 0.025, darkPupil); // Eye sockets
        part(verts, -0.11, hy + 0.03, lunge * 0.3 + 0.234, 0.105, 0.068, 0.025, darkPupil);
        part(emVerts, 0.11, hy + 0.03, lunge * 0.3 + 0.244, 0.044, 0.042, 0.018, hurt ? [1.0, 0.3, 0.2] : [0.68, 0.96, 0.38]); // Glowing pupils
        part(emVerts, -0.11, hy + 0.03, lunge * 0.3 + 0.244, 0.044, 0.042, 0.018, hurt ? [1.0, 0.3, 0.2] : [0.68, 0.96, 0.38]);
        part(verts, 0, hy - 0.035, lunge * 0.3 + 0.236, 0.075, 0.055, 0.025, skinDark); // Nose
        part(verts, 0, hy - 0.11, lunge * 0.3 + 0.236, 0.19, 0.055, 0.025, tint([0.14, 0.22, 0.13])); // Mouth
        // Tunic torso + dark belt + sleeves + outstretched lunge arms + hands
        part(verts, 0, 1.00 + walkBob, 0, 0.50, 0.66, 0.28, shirt);
        part(verts, 0, 0.72 + walkBob, 0, 0.52, 0.09, 0.30, belt);
        part(verts, 0.34, 1.22 + walkBob + armSway, 0.12 + lunge * 0.5, 0.20, 0.20, 0.26, shirt); // Sleeves
        part(verts, -0.34, 1.22 + walkBob - armSway, 0.12 + lunge * 0.5, 0.20, 0.20, 0.26, shirt);
        part(verts, 0.34, 1.20 + walkBob + armSway, 0.42 + lunge, 0.17, 0.17, 0.44, skin); // Forearms
        part(verts, -0.34, 1.20 + walkBob - armSway, 0.42 + lunge, 0.17, 0.17, 0.44, skin);
        part(verts, 0.34, 1.20 + walkBob + armSway, 0.65 + lunge, 0.16, 0.16, 0.10, skinDark); // Hands
        part(verts, -0.34, 1.20 + walkBob - armSway, 0.65 + lunge, 0.16, 0.16, 0.10, skinDark);
        // Legs + boots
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
        // Sculpted skull + deep black eye sockets + faint soul glint + nasal cavity + teeth jaw
        part(verts, 0, hy, lunge * 0.25, 0.44, 0.44, 0.44, bone);
        part(verts, 0.105, hy + 0.025, lunge * 0.25 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(verts, -0.105, hy + 0.025, lunge * 0.25 + 0.224, 0.11, 0.09, 0.03, darkPupil);
        part(emVerts, 0.105, hy + 0.025, lunge * 0.25 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : [0.70, 0.88, 1.0]);
        part(emVerts, -0.105, hy + 0.025, lunge * 0.25 + 0.234, 0.032, 0.032, 0.016, hurt ? [1.0, 0.3, 0.2] : [0.70, 0.88, 1.0]);
        part(verts, 0, hy - 0.045, lunge * 0.25 + 0.224, 0.065, 0.055, 0.03, tint([0.16, 0.16, 0.18])); // Nasal cavity
        part(verts, 0, hy - 0.13, lunge * 0.25 + 0.224, 0.24, 0.048, 0.03, tint([0.14, 0.14, 0.15])); // Grinning jaw
        // Anatomical spine, 3 distinct rib bars, shoulder collar & pelvis
        part(verts, 0, 1.02 + walkBob, -0.02, 0.11, 0.66, 0.11, boneShade); // Spine
        part(verts, 0, 1.24 + walkBob, 0.01, 0.44, 0.075, 0.20, bone); // Rib 1 / Collar
        part(verts, 0, 1.10 + walkBob, 0.02, 0.40, 0.065, 0.21, bone); // Rib 2
        part(verts, 0, 0.96 + walkBob, 0.02, 0.36, 0.065, 0.19, bone); // Rib 3
        part(verts, 0, 0.72 + walkBob, 0, 0.38, 0.10, 0.20, boneShade); // Pelvis
        // Bony arms + sculpted wooden bow held forward
        part(verts, 0.29, 1.18 + walkBob + armSway, 0.28 + lunge, 0.105, 0.105, 0.56, bone);
        part(verts, -0.29, 1.18 + walkBob - armSway, 0.26 + lunge, 0.105, 0.105, 0.54, bone);
        part(verts, 0.30, 1.20 + walkBob + armSway, 0.62 + lunge, 0.045, 0.42, 0.05, bowWood); // Bow grip
        part(verts, 0.30, 1.44 + walkBob + armSway, 0.55 + lunge, 0.04, 0.16, 0.05, bowWood); // Upper bow limb
        part(verts, 0.30, 0.96 + walkBob + armSway, 0.55 + lunge, 0.04, 0.16, 0.05, bowWood); // Lower bow limb
        part(verts, 0.30, 1.20 + walkBob + armSway, 0.50 + lunge, 0.016, 0.58, 0.016, whiteEye); // Bowstring
        // Femur legs + feet
        part(verts, 0.12, 0.35 + liftA, swing, 0.11, 0.66, 0.11, bone);
        part(verts, -0.12, 0.35 + liftB, -swing, 0.11, 0.66, 0.11, bone);
        part(verts, 0.12, 0.04 + liftA, swing + 0.04, 0.12, 0.07, 0.18, boneShade);
        part(verts, -0.12, 0.04 + liftB, -swing + 0.04, 0.12, 0.07, 0.18, boneShade);
      } else if (e.kind === 'spider') {
        const bodyCol = tint([0.19, 0.18, 0.23]);
        const bandCol = tint([0.11, 0.10, 0.14]);
        const legCol = tint([0.14, 0.13, 0.17]);
        const by = walkBob * 0.6;
        // 3-part arachnid anatomy: head, narrow waist, banded abdomen + dark mandibles + 8 glowing crimson eyes!
        part(verts, 0, 0.44 + by, 0.36 + lunge, 0.42, 0.36, 0.38, bodyCol); // Head
        part(verts, 0, 0.42 + by, 0.04 + lunge * 0.5, 0.32, 0.28, 0.28, bandCol); // Thorax waist
        part(verts, 0, 0.50 + by, -0.44, 0.64, 0.48, 0.68, bodyCol); // Abdomen
        part(verts, 0, 0.52 + by, -0.44, 0.66, 0.14, 0.20, bandCol); // Abdomen stripe
        part(verts, 0.09, 0.31 + by, 0.57 + lunge, 0.055, 0.11, 0.08, bandCol); // Fangs
        part(verts, -0.09, 0.31 + by, 0.57 + lunge, 0.055, 0.11, 0.08, bandCol);
        // 8 Glowing deep-crimson eyes (2 large main + 2 outer + 4 lower micro-eyes)
        const eyeRed = [0.88, 0.015, 0.015];
        part(emVerts, 0.075, 0.49 + by, 0.56 + lunge, 0.075, 0.075, 0.04, eyeRed);
        part(emVerts, -0.075, 0.49 + by, 0.56 + lunge, 0.075, 0.075, 0.04, eyeRed);
        part(emVerts, 0.165, 0.48 + by, 0.55 + lunge, 0.055, 0.055, 0.04, eyeRed);
        part(emVerts, -0.165, 0.48 + by, 0.55 + lunge, 0.055, 0.055, 0.04, eyeRed);
        part(emVerts, 0.052, 0.40 + by, 0.56 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, -0.052, 0.40 + by, 0.56 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, 0.132, 0.40 + by, 0.555 + lunge, 0.042, 0.042, 0.035, eyeRed);
        part(emVerts, -0.132, 0.40 + by, 0.555 + lunge, 0.042, 0.042, 0.035, eyeRed);
        // 8 Two-segment articulated arched legs (4 per side)
        const legZ = [0.24, 0.06, -0.14, -0.34];
        for (let li = 0; li < 4; li++) {
          const ph = e.phase * 1.6 + li * 1.45;
          const skR = Math.sin(ph) * 0.075 * strideAmt;
          const skL = -skR;
          const sfR = Math.cos(ph) * 0.06 * strideAmt;
          const z0 = legZ[li];
          // Right femur + tibia
          part(verts, 0.40, 0.46 + skR * 0.5, z0 + sfR, 0.38, 0.09, 0.09, legCol);
          part(verts, 0.64, 0.24 + skR, z0 + sfR * 1.2, 0.095, 0.44, 0.095, bandCol);
          // Left femur + tibia
          part(verts, -0.40, 0.46 + skL * 0.5, z0 - sfR, 0.38, 0.09, 0.09, legCol);
          part(verts, -0.64, 0.24 + skL, z0 - sfR * 1.2, 0.095, 0.44, 0.095, bandCol);
        }
      } else if (e.kind === 'sheep') {
        const legSwing = Math.sin(e.phase) * 0.15 * strideAmt;
        const liftA = Math.max(0, Math.sin(e.phase)) * 0.045 * strideAmt;
        const liftB = Math.max(0, -Math.sin(e.phase)) * 0.045 * strideAmt;
        const wool = tint([0.94, 0.92, 0.87]);
        const woolAlt = tint([0.85, 0.82, 0.77]);
        const face = tint([0.30, 0.26, 0.24]);
        const muzzle = tint([0.82, 0.67, 0.62]);
        const hoof = tint([0.16, 0.14, 0.14]);
        const by = 0.72 + walkBob;
        const hy = 0.92 + walkBob * 1.15;
        // Fluffy thick wool body + crest + neck ruff + wool tail
        part(verts, 0, by, 0, 0.68, 0.56, 1.02, wool);
        part(verts, 0, by + 0.28, 0.02, 0.54, 0.11, 0.82, woolAlt);
        part(verts, 0, by + 0.12, 0.44, 0.46, 0.40, 0.22, wool);
        part(verts, 0, by + 0.10, -0.54, 0.18, 0.18, 0.16, woolAlt);
        // Face + woolly forehead crown + ears + pink nose/muzzle + crisp white-and-black eyes!
        part(verts, 0, hy, 0.64, 0.34, 0.34, 0.40, face);
        part(verts, 0, hy + 0.16, 0.58, 0.36, 0.10, 0.32, wool); // Forehead tuft
        part(verts, 0.22, hy + 0.03, 0.56, 0.13, 0.075, 0.14, face); // Ears
        part(verts, -0.22, hy + 0.03, 0.56, 0.13, 0.075, 0.14, face);
        part(verts, 0, hy - 0.08, 0.84, 0.22, 0.14, 0.07, muzzle); // Muzzle
        part(verts, 0.048, hy - 0.055, 0.88, 0.035, 0.03, 0.02, darkPupil); // Nostrils
        part(verts, -0.048, hy - 0.055, 0.88, 0.035, 0.03, 0.02, darkPupil);
        part(verts, 0.105, hy + 0.045, 0.845, 0.095, 0.072, 0.03, whiteEye); // Eyes
        part(verts, -0.105, hy + 0.045, 0.845, 0.095, 0.072, 0.03, whiteEye);
        part(verts, 0.095, hy + 0.042, 0.858, 0.05, 0.054, 0.025, darkPupil); // Pupils
        part(verts, -0.095, hy + 0.042, 0.858, 0.05, 0.054, 0.025, darkPupil);
        // 4 Legs: woolly thighs + dark shins + hooves
        const legs = [[0.19, 0.28 + legSwing, liftA], [-0.19, 0.28 - legSwing, liftB], [0.19, -0.28 - legSwing, liftB], [-0.19, -0.28 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.42 + lf, lz, 0.17, 0.16, 0.17, woolAlt);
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
        // Muscular body + spotted patches + udder + swishing tail
        part(verts, 0, by, 0, 0.68, 0.56, 1.10, hide);
        part(verts, 0.06, by + 0.06, 0.10, 0.70, 0.28, 0.40, patch);
        part(verts, -0.08, by + 0.02, -0.28, 0.70, 0.24, 0.30, patch);
        part(verts, 0, by - 0.30, -0.22, 0.26, 0.10, 0.26, udder);
        part(verts, 0, by - 0.06, -0.60, 0.07, 0.36, 0.07, hide, Math.sin(time * 3.0 + e.x) * 0.22);
        part(verts, 0, by - 0.24, -0.61, 0.10, 0.12, 0.10, hoof);
        // Sculpted cow head + cream forehead blaze + curved ivory horns + ears + pale muzzle + nostrils + eyes!
        part(verts, 0, hy, 0.68, 0.40, 0.38, 0.38, hide);
        part(verts, 0, hy + 0.08, 0.874, 0.11, 0.14, 0.025, patch); // Forehead blaze
        part(verts, 0, hy - 0.09, 0.91, 0.32, 0.18, 0.13, muzzle); // Broad muzzle
        part(verts, 0.085, hy - 0.06, 0.98, 0.048, 0.045, 0.025, darkPupil); // Nostrils
        part(verts, -0.085, hy - 0.06, 0.98, 0.048, 0.045, 0.025, darkPupil);
        part(verts, 0, hy - 0.145, 0.975, 0.17, 0.026, 0.02, tint([0.32, 0.22, 0.22])); // Mouth line
        part(verts, 0.14, hy + 0.035, 0.875, 0.095, 0.072, 0.03, whiteEye); // Eyes
        part(verts, -0.14, hy + 0.035, 0.875, 0.095, 0.072, 0.03, whiteEye);
        part(verts, 0.155, hy + 0.032, 0.888, 0.052, 0.054, 0.025, darkPupil); // Pupils
        part(verts, -0.155, hy + 0.032, 0.888, 0.052, 0.054, 0.025, darkPupil);
        part(verts, 0.22, hy + 0.18, 0.68, 0.065, 0.11, 0.065, horn); // Horns
        part(verts, -0.22, hy + 0.18, 0.68, 0.065, 0.11, 0.065, horn);
        part(verts, 0.24, hy + 0.26, 0.71, 0.05, 0.09, 0.05, horn);
        part(verts, -0.24, hy + 0.26, 0.71, 0.05, 0.09, 0.05, horn);
        part(verts, 0.25, hy + 0.06, 0.62, 0.12, 0.07, 0.10, hide); // Ears
        part(verts, -0.25, hy + 0.06, 0.62, 0.12, 0.07, 0.10, hide);
        // 4 Legs + dark hooves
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
        // Body + curly tail
        part(verts, 0, by, 0, 0.58, 0.46, 0.90, pink);
        part(verts, 0, by + 0.06, -0.49, 0.10, 0.10, 0.10, pinkDeep);
        // Head + protruding snout + 2 nostrils + floppy ears + classic wide-set pig eyes!
        part(verts, 0, hy, 0.54, 0.40, 0.38, 0.38, pink);
        part(verts, 0, hy - 0.07, 0.78, 0.22, 0.15, 0.12, pinkDeep); // Snout
        part(verts, 0.056, hy - 0.065, 0.845, 0.042, 0.052, 0.025, nostrilCol); // Nostrils
        part(verts, -0.056, hy - 0.065, 0.845, 0.042, 0.052, 0.025, nostrilCol);
        part(verts, 0.135, hy + 0.045, 0.735, 0.095, 0.07, 0.03, whiteEye); // Eyes
        part(verts, -0.135, hy + 0.045, 0.735, 0.095, 0.07, 0.03, whiteEye);
        part(verts, 0.158, hy + 0.045, 0.748, 0.048, 0.054, 0.025, darkPupil); // Pupils
        part(verts, -0.158, hy + 0.045, 0.748, 0.048, 0.054, 0.025, darkPupil);
        part(verts, 0.22, hy + 0.13, 0.54, 0.10, 0.10, 0.12, pinkDeep); // Ears
        part(verts, -0.22, hy + 0.13, 0.54, 0.10, 0.10, 0.12, pinkDeep);
        // 4 Short sturdy legs + hooves
        const legs = [[0.17, 0.28 + legSwing, liftA], [-0.17, 0.28 - legSwing, liftB], [0.17, -0.28 - legSwing, liftB], [-0.17, -0.28 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.20 + lf, lz, 0.15, 0.28, 0.15, pink);
          part(verts, lx, 0.04 + lf, lz, 0.155, 0.08, 0.155, hoof);
        }
      } else {
        // Forest Deer (slender chestnut body, cream belly & spots, upright neck, muzzle, expressive eyes, ears & branching antlers!)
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
        // Graceful body + cream belly + subtle fawn spots + white tail
        part(verts, 0, by, 0, 0.46, 0.44, 0.98, coat);
        part(verts, 0, by - 0.19, 0, 0.38, 0.12, 0.82, cream);
        part(verts, 0.235, by + 0.08, -0.10, 0.025, 0.08, 0.10, cream); // Fawn spots
        part(verts, -0.235, by + 0.08, -0.10, 0.025, 0.08, 0.10, cream);
        part(verts, 0.235, by + 0.04, -0.28, 0.025, 0.07, 0.08, cream);
        part(verts, -0.235, by + 0.04, -0.28, 0.025, 0.07, 0.08, cream);
        part(verts, 0, by + 0.08, -0.53, 0.13, 0.18, 0.12, cream); // White tail
        // Upright slender neck + cream throat
        part(verts, 0, by + 0.26, 0.40, 0.22, 0.38, 0.24, coat);
        part(verts, 0, by + 0.24, 0.51, 0.14, 0.28, 0.05, cream);
        // Sculpted deer head + tapered snout + black nose + expressive eyes (visible front & side!) + ears + branching antlers
        part(verts, 0, hy, 0.52, 0.28, 0.26, 0.34, coat);
        part(verts, 0, hy - 0.05, 0.74, 0.18, 0.15, 0.18, coatDark); // Snout
        part(verts, 0, hy - 0.03, 0.835, 0.10, 0.07, 0.045, darkPupil); // Black nose
        // Expressive eyes on front-corners of head with white sparkle highlight
        part(verts, 0.12, hy + 0.035, 0.675, 0.072, 0.068, 0.068, darkPupil);
        part(verts, -0.12, hy + 0.035, 0.675, 0.072, 0.068, 0.068, darkPupil);
        part(verts, 0.142, hy + 0.05, 0.692, 0.035, 0.032, 0.035, whiteEye); // Eye sparkle
        part(verts, -0.142, hy + 0.05, 0.692, 0.035, 0.032, 0.035, whiteEye);
        // Alert ears with cream inner ear
        part(verts, 0.18, hy + 0.14, 0.44, 0.10, 0.14, 0.07, coatDark);
        part(verts, -0.18, hy + 0.14, 0.44, 0.10, 0.14, 0.07, coatDark);
        part(verts, 0.18, hy + 0.13, 0.47, 0.06, 0.09, 0.03, cream);
        part(verts, -0.18, hy + 0.13, 0.47, 0.06, 0.09, 0.03, cream);
        // Branching 2-tier antlers
        part(verts, 0.10, hy + 0.20, 0.50, 0.045, 0.16, 0.045, antler);
        part(verts, -0.10, hy + 0.20, 0.50, 0.045, 0.16, 0.045, antler);
        part(verts, 0.19, hy + 0.30, 0.51, 0.18, 0.045, 0.045, antler);
        part(verts, -0.19, hy + 0.30, 0.51, 0.18, 0.045, 0.045, antler);
        part(verts, 0.27, hy + 0.39, 0.52, 0.04, 0.16, 0.04, antler);
        part(verts, -0.27, hy + 0.39, 0.52, 0.04, 0.16, 0.04, antler);
        part(verts, 0.16, hy + 0.38, 0.56, 0.038, 0.13, 0.038, antler);
        part(verts, -0.16, hy + 0.38, 0.56, 0.038, 0.13, 0.038, antler);
        // 4 Slender legs + hooves
        const legs = [[0.15, 0.32 + legSwing, liftA], [-0.15, 0.32 - legSwing, liftB], [0.15, -0.32 - legSwing, liftB], [-0.15, -0.32 + legSwing, liftA]];
        for (const [lx, lz, lf] of legs) {
          part(verts, lx, 0.32 + lf, lz, 0.11, 0.50, 0.11, coatDark);
          part(verts, lx, 0.045 + lf, lz, 0.12, 0.09, 0.12, hoof);
        }
      }
    }

    // Detailed third-person explorer avatar (with hair, eyes, sleeves, belt & legs!)
    if (thirdPerson) {
      const fy = playerPos[1] - 1.62;
      const pfx = Math.sin(playerYaw), pfz = Math.cos(playerYaw);
      const prx = Math.cos(playerYaw), prz = -Math.sin(playerYaw);
      const pPart = (right, up, fwd, sx, sy, sz, col) => {
        pushBox(verts, playerPos[0] + prx * right + pfx * fwd, fy + up, playerPos[2] + prz * right + pfz * fwd, sx, sy, sz, playerYaw, col);
      };
      pPart(0, 1.56, 0, 0.46, 0.46, 0.46, [0.88, 0.72, 0.58]); // Head
      pPart(0, 1.76, -0.02, 0.48, 0.11, 0.48, [0.24, 0.16, 0.10]); // Hair
      pPart(0.105, 1.58, 0.234, 0.095, 0.065, 0.025, [0.97, 0.97, 0.98]); // Eyes
      pPart(-0.105, 1.58, 0.234, 0.095, 0.065, 0.025, [0.97, 0.97, 0.98]);
      pPart(0.095, 1.58, 0.244, 0.048, 0.052, 0.02, [0.16, 0.36, 0.62]); // Blue pupils
      pPart(-0.095, 1.58, 0.244, 0.048, 0.052, 0.02, [0.16, 0.36, 0.62]);
      pPart(0, 1.02, 0, 0.50, 0.66, 0.28, [0.16, 0.48, 0.60]); // Tunic
      pPart(0, 0.72, 0, 0.52, 0.08, 0.30, [0.26, 0.18, 0.12]); // Belt
      pPart(0.34, 1.04, 0, 0.18, 0.60, 0.20, [0.16, 0.48, 0.60]); // Arms
      pPart(-0.34, 1.04, 0, 0.18, 0.60, 0.20, [0.16, 0.48, 0.60]);
      pPart(0.13, 0.36, 0, 0.20, 0.66, 0.22, [0.24, 0.26, 0.36]); // Legs
      pPart(-0.13, 0.36, 0, 0.20, 0.66, 0.22, [0.24, 0.26, 0.36]);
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

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.wireVao);
    gl.drawArrays(gl.LINES, 0, 24);

    // Mining fracture pulse overlay
    if (breakProgress > 0.02) {
      const mCrack = M4.scale(M4.create(), model, 1.008, 1.008, 1.008);
      gl.uniformMatrix4fv(su.uModel, false, mCrack);
      gl.uniform3fv(su.uAmbient, [0.08, 0.06, 0.05]);
      gl.uniform1f(su.uEmissive, 0.0);
      gl.uniform1f(su.uAlpha, Math.min(0.62, breakProgress * 0.65));
      gl.bindVertexArray(this.cubeVao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }
    gl.bindVertexArray(null);
  }

  _renderViewmodel(aspect, heldItem, swingProg, walkBob, sky, time) {
    const gl = this.gl;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    const vmProj = M4.perspective(M4.create(), (56 * Math.PI) / 180, aspect, 0.05, 10.0);
    const bobX = Math.cos(walkBob) * 0.028;
    const bobY = Math.abs(Math.sin(walkBob)) * 0.032;
    const sw = Math.sin(swingProg * Math.PI);

    const def = heldItem ? (BLOCKS[heldItem.id] || ITEMS[heldItem.id]) : null;
    const amb = 0.35 + 0.45 * sky.dayFactor;

    if (def && def.isBlock) {
      // Render crisp 3D textured held block!
      if (this._vmCachedBlock !== def.id) {
        this._vmCachedBlock = def.id;
        const verts = [];
        const addFace = (pts, n, layer) => {
          const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
          for (const k of [0, 1, 2, 0, 2, 3]) {
            verts.push(...pts[k], ...n, uvs[k][0], uvs[k][1], layer);
          }
        };
        const s = 0.26;
        addFace([[-s, s, -s], [-s, s, s], [s, s, s], [s, s, -s]], [0, 1, 0], def.texTop);
        addFace([[-s, -s, s], [-s, -s, -s], [s, -s, -s], [s, -s, s]], [0, -1, 0], def.texBottom);
        addFace([[s, s, s], [s, -s, s], [s, -s, -s], [s, s, -s]], [1, 0, 0], def.texSide);
        addFace([[-s, s, -s], [-s, -s, -s], [-s, -s, s], [-s, s, s]], [-1, 0, 0], def.texSide);
        addFace([[-s, s, s], [-s, -s, s], [s, -s, s], [s, s, s]], [0, 0, 1], def.texFront ?? def.texSide);
        addFace([[s, s, -s], [s, -s, -s], [-s, -s, -s], [-s, s, -s]], [0, 0, -1], def.texSide);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vmVbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
      }

      let model = M4.identity(M4.create());
      model = M4.translate(model, model, 0.56 + bobX - sw * 0.24, -0.46 - bobY + sw * 0.12, -1.05 - sw * 0.22);
      model = M4.rotateY(model, model, -0.58 - sw * 0.45);
      model = M4.rotateX(model, model, 0.22 + sw * 0.72);
      if (def.id === B.TORCH || def.id === B.LANTERN) {
        model = M4.scale(model, model, 0.35, 1.15, 0.35);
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
      gl.bindVertexArray(this.vmVao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.bindVertexArray(null);
      return;
    }

    // Render sculpted 3D Tool, Ore Sonar Detector, Quarry Charge, or Hand!
    const hexToRgb = (hex) => {
      const n = parseInt((hex || '#d8dee9').slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };

    const parts = [];
    if (def && def.special === 'scanner') {
      // Sculpted handheld Ore Sonar Detector with vivid cyan radar display & glowing ruby antenna!
      parts.push({ pos: [0, 0.0, 0], scale: [0.22, 0.30, 0.10], col: [0.14, 0.20, 0.28] });
      parts.push({ pos: [0, 0.03, 0.05], scale: [0.16, 0.16, 0.025], col: [0.05, 0.78, 0.92], em: 0.55 });
      parts.push({ pos: [0, 0.03, 0.065], scale: [0.04, 0.04, 0.015], col: [0.95, 0.82, 0.22], em: 0.65 });
      parts.push({ pos: [0.09, 0.22, 0], scale: [0.03, 0.18, 0.03], col: [0.68, 0.74, 0.80] });
      parts.push({ pos: [0.09, 0.32, 0], scale: [0.055, 0.055, 0.055], col: [0.96, 0.16, 0.14], em: 0.45 });
    } else if (def && def.special === 'excavator') {
      // Bundled Quarry Mining Charge with glowing spark fuse!
      parts.push({ pos: [-0.07, 0.0, 0], scale: [0.08, 0.32, 0.08], col: [0.82, 0.20, 0.18] });
      parts.push({ pos: [0.0, 0.02, 0], scale: [0.08, 0.34, 0.08], col: [0.88, 0.24, 0.20] });
      parts.push({ pos: [0.07, 0.0, 0], scale: [0.08, 0.32, 0.08], col: [0.82, 0.20, 0.18] });
      parts.push({ pos: [0.0, 0.06, 0], scale: [0.25, 0.05, 0.11], col: [0.20, 0.24, 0.28] });
      parts.push({ pos: [0.0, -0.06, 0], scale: [0.25, 0.05, 0.11], col: [0.20, 0.24, 0.28] });
      parts.push({ pos: [0.03, 0.22, 0], scale: [0.055, 0.055, 0.055], col: [1.0, 0.72, 0.16], em: 1.8 });
    } else if (def && def.toolType) {
      const headCol = hexToRgb(def.color).map((v) => v * 0.74);
      const accentCol = hexToRgb(def.accent).map((v) => v * 0.68);
      const woodCol = [0.44, 0.27, 0.14];
      const gripCol = [0.28, 0.17, 0.09];
      // Handle + dark leather grip wrap + collar
      parts.push({ pos: [0, -0.02, 0], scale: [0.058, 0.56, 0.058], col: woodCol });
      parts.push({ pos: [0, -0.18, 0], scale: [0.068, 0.14, 0.068], col: gripCol });
      parts.push({ pos: [0, 0.20, 0], scale: [0.09, 0.065, 0.09], col: accentCol });
      if (def.toolType === 'pickaxe') {
        parts.push({ pos: [0, 0.25, 0], scale: [0.42, 0.075, 0.072], col: headCol });
        parts.push({ pos: [-0.20, 0.185, 0], scale: [0.075, 0.13, 0.064], col: accentCol });
        parts.push({ pos: [0.20, 0.185, 0], scale: [0.075, 0.13, 0.064], col: accentCol });
      } else if (def.toolType === 'axe') {
        parts.push({ pos: [0.10, 0.19, 0], scale: [0.22, 0.22, 0.065], col: headCol });
        parts.push({ pos: [0.20, 0.19, 0], scale: [0.04, 0.24, 0.045], col: accentCol });
      } else if (def.toolType === 'shovel') {
        parts.push({ pos: [0, 0.34, 0], scale: [0.17, 0.22, 0.052], col: headCol });
      } else if (def.toolType === 'sword') {
        parts.push({ pos: [0, 0.02, 0], scale: [0.24, 0.055, 0.075], col: accentCol });
        parts.push({ pos: [0, 0.35, 0], scale: [0.085, 0.60, 0.036], col: headCol });
      }
    } else {
      // Bare explorer forearm + tunic cuff + fist
      parts.push({ pos: [0.02, -0.18, 0.04], scale: [0.16, 0.22, 0.16], col: [0.22, 0.44, 0.56] }); // Sleeve cuff
      parts.push({ pos: [0.02, 0.04, 0.02], scale: [0.135, 0.28, 0.135], col: [0.76, 0.58, 0.45] }); // Forearm & hand
    }

    let base = M4.identity(M4.create());
    base = M4.translate(base, base, 0.56 + bobX - sw * 0.28, -0.44 - bobY + sw * 0.14, -0.98 - sw * 0.25);
    base = M4.rotateY(base, base, -0.42 - sw * 0.35);
    base = M4.rotateZ(base, base, 0.24 + sw * 0.45);
    base = M4.rotateX(base, base, -0.25 - sw * 0.85);

    gl.useProgram(this.progSolid.program);
    const su = this.progSolid.u;
    gl.uniformMatrix4fv(su.uViewProj, false, vmProj);
    gl.uniform3fv(su.uSunDir, [0.45, 0.72, 0.52]);
    gl.uniform3fv(su.uCamPos, [0, 0, 0]);
    gl.uniform1f(su.uFogStart, 9000.0);
    gl.uniform1f(su.uFogEnd, 9999.0);
    gl.uniform1f(su.uRimPower, def && def.toolType ? 0.14 : 0.05);
    gl.uniform1f(su.uAlpha, 1.0);
    gl.bindVertexArray(this.cubeVao);

    const vmSunScale = Math.min(0.82, sky.sunIntensity * 0.54);
    const vmAmbScale = 0.25 + 0.28 * sky.dayFactor;
    for (const part of parts) {
      let m = M4.translate(M4.create(), base, ...part.pos);
      m = M4.scale(m, m, ...part.scale);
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
    gl.bindVertexArray(null);
  }
}
