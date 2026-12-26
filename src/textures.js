// ============================================================================
// AETHERCRAFT — Procedural HD PBR Texture Array (Albedo, Normal, Material)
//               + Isometric 3D Block & Tool Icon Generator
// ============================================================================

import { B, BLOCKS, ITEMS, TEX, NUM_TEXTURES, RENDER } from './constants.js';

export const TEX_SIZE = 32;

// Deterministic hash for texture synthesis
function thash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Tileable value noise in [0, 1] with integer period
function tileNoise(x, y, period, seed) {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = px - x0;
  const fy = py - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = thash(x0, y0, seed);
  const b = thash(x1, y0, seed);
  const c = thash(x0, y1, seed);
  const d = thash(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTile(x, y, basePeriod, seed, octaves = 3) {
  let val = 0, amp = 0.5, norm = 0, p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    val += amp * tileNoise((x / TEX_SIZE) * p, (y / TEX_SIZE) * p, p, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return val / norm;
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mixColor(c1, c2, t) {
  return [
    c1[0] + (c2[0] - c1[0]) * t,
    c1[1] + (c2[1] - c1[1]) * t,
    c1[2] + (c2[2] - c1[2]) * t,
  ];
}

// Compute Sobel tangent-space normal map from 32x32 height buffer (wrapped seamlessly)
function heightToNormal(heightBuf, strength = 2.6) {
  const out = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
  const at = (x, y) => heightBuf[((y + TEX_SIZE) & 31) * TEX_SIZE + ((x + TEX_SIZE) & 31)];
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l = at(x - 1, y), r = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * TEX_SIZE + x) * 4;
      out[idx] = clamp(Math.round((nx * 0.5 + 0.5) * 255));
      out[idx + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255));
      out[idx + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255));
      out[idx + 3] = 255;
    }
  }
  return out;
}

// Per-layer procedural builder: returns { albedo(RGBA), height(Float32), pbr(RGBA: rough, spec, emissive, ao) }
function makeTile(layerId) {
  const N = TEX_SIZE;
  const albedo = new Uint8Array(N * N * 4);
  const height = new Float32Array(N * N);
  const pbr = new Uint8Array(N * N * 4);

  const set = (x, y, r, g, b, a = 255, h = 0.5, rough = 0.85, spec = 0.08, emissive = 0.0, ao = 1.0) => {
    const i = (y * N + x);
    const i4 = i * 4;
    albedo[i4] = clamp(Math.round(r));
    albedo[i4 + 1] = clamp(Math.round(g));
    albedo[i4 + 2] = clamp(Math.round(b));
    albedo[i4 + 3] = clamp(Math.round(a));
    height[i] = h;
    pbr[i4] = clamp(Math.round(rough * 255));
    pbr[i4 + 1] = clamp(Math.round(spec * 255));
    pbr[i4 + 2] = clamp(Math.round(emissive * 255));
    pbr[i4 + 3] = clamp(Math.round(ao * 255));
  };

  // Helper generators
  const genStoneBase = (x, y, seed, baseCol = [128, 132, 138], contrast = 28) => {
    const n1 = fbmTile(x, y, 4, seed, 3);
    const n2 = fbmTile(x, y, 8, seed + 91, 2);
    const speck = thash(x >> 1, y >> 1, seed + 7) * 0.14;
    const v = (n1 * 0.65 + n2 * 0.35 - 0.5) * contrast + (speck - 0.07) * 24;
    return {
      r: baseCol[0] + v,
      g: baseCol[1] + v,
      b: baseCol[2] + v * 1.04,
      h: 0.45 + n1 * 0.3 + n2 * 0.15,
    };
  };

  const genOre = (oreCol, glowCol, seed, emissiveAmt = 0.0, specAmt = 0.72) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const st = genStoneBase(x, y, 101);
        const vn = fbmTile(x, y, 8, seed, 2);
        const cr = thash((x / 2) | 0, (y / 2) | 0, seed + 17);
        const inVein = vn > 0.67 && cr > 0.36;
        if (inVein) {
          const facet = (vn - 0.67) * 3.0;
          const c = mixColor(oreCol, glowCol, Math.min(1, facet * 1.1));
          set(x, y, c[0], c[1], c[2], 255, 0.8 + facet * 0.2, 0.22, specAmt, emissiveAmt * (0.65 + facet * 0.35), 1.0);
        } else {
          set(x, y, st.r, st.g, st.b, 255, st.h, 0.84, 0.10, 0.0, 0.94);
        }
      }
    }
  };

  const genLogBark = (dark, mid, light, seed, birch = false) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (birch) {
          const n = fbmTile(x, y, 4, seed, 3);
          const streak = fbmTile(x * 0.4, y * 2.5, 4, seed + 55, 2);
          const mark = streak > 0.72 && (y % 7 < 2 || y % 11 === 4);
          const col = mark ? [42, 44, 48] : mixColor(mid, light, n);
          set(x, y, col[0], col[1], col[2], 255, mark ? 0.3 : 0.6 + n * 0.2, mark ? 0.92 : 0.78, 0.08, 0, mark ? 0.72 : 1.0);
        } else {
          const ridge = Math.sin((x / N) * Math.PI * 12 + fbmTile(x, y, 4, seed, 2) * 3.5) * 0.5 + 0.5;
          const fine = fbmTile(x, y * 0.5, 8, seed + 23, 2);
          const t = ridge * 0.65 + fine * 0.35;
          const c = t < 0.42 ? mixColor(dark, mid, t / 0.42) : mixColor(mid, light, (t - 0.42) / 0.58);
          set(x, y, c[0], c[1], c[2], 255, 0.2 + t * 0.7, 0.88, 0.06, 0, 0.75 + t * 0.25);
        }
      }
    }
  };

  const genLeaves = (cDark, cMid, cBright, seed, blossom = false) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const n1 = fbmTile(x, y, 8, seed, 3);
        const n2 = tileNoise(x * 0.35, y * 0.35, 16, seed + 41);
        const hole = n1 < 0.27 && n2 < 0.42;
        if (hole) {
          set(x, y, cDark[0], cDark[1], cDark[2], 0, 0.1, 0.9, 0.04, 0, 0.6);
        } else {
          const t = Math.min(1, Math.max(0, (n1 - 0.25) * 1.45));
          let c = t < 0.5 ? mixColor(cDark, cMid, t * 2) : mixColor(cMid, cBright, (t - 0.5) * 2);
          if (blossom && thash(x >> 1, y >> 1, seed + 88) > 0.82) {
            c = [255, 228, 240];
          }
          set(x, y, c[0], c[1], c[2], 255, 0.35 + t * 0.6, 0.72, 0.12, 0, 0.7 + t * 0.3);
        }
      }
    }
  };

  const genBrickPattern = (brickCols, mortarCol, seed, mossy = false, rough = 0.82, spec = 0.12) => {
    for (let y = 0; y < N; y++) {
      const row = (y / 8) | 0;
      const offset = (row & 1) ? 8 : 0;
      const ly = y & 7;
      for (let x = 0; x < N; x++) {
        const bx = (x + offset) & 15;
        const brickIdx = (((x + offset) >> 4) + row * 7) & 3;
        const isMortar = ly === 0 || bx === 0;
        const n = fbmTile(x, y, 8, seed, 2);
        const mossN = mossy ? fbmTile(x, y, 4, seed + 77, 3) : 0;
        if (mossy && mossN > 0.62) {
          const mc = mixColor([62, 102, 48], [96, 140, 62], (mossN - 0.62) * 2.5);
          set(x, y, mc[0], mc[1], mc[2], 255, 0.68, 0.9, 0.05, 0, 0.9);
        } else if (isMortar) {
          set(x, y, mortarCol[0] + n * 10, mortarCol[1] + n * 10, mortarCol[2] + n * 10, 255, 0.18, 0.95, 0.04, 0, 0.62);
        } else {
          const bevel = (ly === 1 || bx === 1) ? 14 : (ly === 7 || bx === 15) ? -14 : 0;
          const bc = brickCols[brickIdx % brickCols.length];
          const grain = (n - 0.5) * 24;
          set(x, y, bc[0] + grain + bevel, bc[1] + grain + bevel, bc[2] + grain + bevel, 255, 0.65 + (bevel > 0 ? 0.12 : 0) + n * 0.15, rough, spec, 0, 0.96);
        }
      }
    }
  };

  const genMetalBlock = (base, light, dark, seed, rough = 0.24, spec = 0.88) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const border = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
        const innerBevel = x === 2 || y === 2;
        const outerBevel = x === N - 3 || y === N - 3;
        const sheen = Math.abs(((x + y) / (2 * N)) - 0.45);
        const n = fbmTile(x, y, 8, seed, 2);
        let c = mixColor(light, base, Math.min(1, sheen * 1.4));
        let h = 0.65 + n * 0.08;
        if (border) { c = dark; h = 0.35; }
        else if (innerBevel) { c = mixColor(c, [255, 255, 255], 0.35); h = 0.88; }
        else if (outerBevel) { c = mixColor(c, dark, 0.45); h = 0.45; }
        const rivet = ((x === 5 || x === N - 6) && (y === 5 || y === N - 6));
        if (rivet) { c = light; h = 0.95; }
        set(x, y, c[0] + (n - 0.5) * 14, c[1] + (n - 0.5) * 14, c[2] + (n - 0.5) * 14, 255, h, rough, spec, 0, border ? 0.78 : 1.0);
      }
    }
  };

  const genCrossFlower = (petalCol, centerCol, stemCol, seed, kind = 'flower') => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        set(x, y, 0, 0, 0, 0, 0.5, 0.8, 0.05, 0, 1);
      }
    }
    if (kind === 'grass') {
      const blades = [
        [4, 24, 1], [8, 28, -1], [12, 22, 1], [16, 29, 0], [20, 25, -1], [24, 27, 1], [28, 21, -1],
        [6, 17, 1], [14, 19, -1], [22, 18, 1], [26, 15, -1],
      ];
      for (const [bx, bh, lean] of blades) {
        for (let i = 0; i < bh; i++) {
          const py = N - 1 - i;
          const px = Math.round(bx + lean * (i / bh) * 3.5);
          if (px >= 0 && px < N && py >= 0 && py < N) {
            const t = i / bh;
            const bright = 148 + t * 88;
            set(px, py, bright * 0.92, bright, bright * 0.88, 255, 0.4 + t * 0.4, 0.75, 0.1, 0, 0.75 + t * 0.25);
            if (i < bh * 0.55 && px + 1 < N) {
              set(px + 1, py, bright * 0.82, bright * 0.9, bright * 0.78, 255, 0.35 + t * 0.4, 0.75, 0.1, 0, 0.7 + t * 0.25);
            }
          }
        }
      }
      return;
    }
    if (kind === 'bamboo') {
      for (let y = 0; y < N; y++) {
        const node = (y % 10 === 0);
        for (let x = 13; x <= 18; x++) {
          const shade = 1 - Math.abs(x - 15.5) * 0.16;
          const c = node ? [176, 196, 98] : [94 * shade, 158 * shade, 62 * shade];
          set(x, y, c[0], c[1], c[2], 255, node ? 0.8 : 0.65, 0.58, 0.2, 0, 0.95);
        }
        if (y === 8 || y === 18) {
          for (let lx = 19; lx < 27; lx++) {
            const ly = y - Math.floor((lx - 19) * 0.35);
            if (ly >= 0) set(lx, ly, 102, 168, 66, 255, 0.6, 0.7, 0.1, 0, 1);
          }
        }
      }
      return;
    }
    if (kind === 'mushroom') {
      // Glowing cyan-violet crystal mushroom
      for (let y = 18; y < N; y++) {
        for (let x = 14; x <= 17; x++) {
          set(x, y, 210, 218, 232, 255, 0.6, 0.65, 0.2, 0.15, 0.95);
        }
      }
      for (let y = 8; y <= 19; y++) {
        for (let x = 7; x <= 24; x++) {
          const dx = (x - 15.5) / 8.5;
          const dy = (y - 16) / 7.5;
          if (dx * dx + dy * dy <= 1.0 && y <= 18) {
            const spot = thash(x >> 1, y >> 1, seed) > 0.76;
            const c = spot ? [185, 255, 255] : mixColor([48, 175, 215], [105, 240, 255], 1 - dy * 0.5);
            set(x, y, c[0], c[1], c[2], 255, 0.8, 0.3, 0.5, spot ? 0.95 : 0.72, 1);
          }
        }
      }
      return;
    }
    if (kind === 'sapling') {
      for (let y = 16; y < N; y++) {
        for (let x = 14; x <= 17; x++) set(x, y, 118, 82, 48, 255, 0.6, 0.85, 0.05, 0, 0.9);
      }
      for (let y = 4; y <= 19; y++) {
        for (let x = 6; x <= 25; x++) {
          const d = Math.hypot((x - 15.5) / 8.5, (y - 11.5) / 7.5);
          if (d < 0.95 && thash(x, y, seed) > 0.18) {
            const c = mixColor([58, 118, 42], [116, 178, 68], 1 - d * 0.8);
            set(x, y, c[0], c[1], c[2], 255, 0.7, 0.75, 0.1, 0, 0.95);
          }
        }
      }
      return;
    }
    // Flower
    for (let y = 14; y < N; y++) {
      const sx = 15 + Math.round(Math.sin(y * 0.25) * 1.1);
      set(sx, y, stemCol[0], stemCol[1], stemCol[2], 255, 0.55, 0.78, 0.08, 0, 0.9);
      set(sx + 1, y, stemCol[0] * 0.85, stemCol[1] * 0.88, stemCol[2] * 0.85, 255, 0.55, 0.78, 0.08, 0, 0.9);
    }
    // Leaves on stem
    for (let i = 0; i < 5; i++) {
      set(12 + i, 24 - (i >> 1), stemCol[0] + 12, stemCol[1] + 20, stemCol[2] + 8, 255, 0.6, 0.75, 0.08, 0, 0.95);
      set(18 + i, 22 - (i >> 1), stemCol[0] + 12, stemCol[1] + 20, stemCol[2] + 8, 255, 0.6, 0.75, 0.08, 0, 0.95);
    }
    // Blossom head
    const cx = 15.5, cy = 10.5;
    for (let y = 3; y <= 17; y++) {
      for (let x = 8; x <= 23; x++) {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const pet = 4.6 + Math.cos(ang * 5) * 1.7;
        if (r < 2.2) {
          set(x, y, centerCol[0], centerCol[1], centerCol[2], 255, 0.85, 0.6, 0.15, 0.1, 1);
        } else if (r < pet) {
          const shade = 0.85 + (1 - r / pet) * 0.25;
          set(x, y, petalCol[0] * shade, petalCol[1] * shade, petalCol[2] * shade, 255, 0.75, 0.65, 0.12, 0.05, 1);
        }
      }
    }
  };

  switch (layerId) {
    case TEX.GRASS_TOP: {
      // Crisp lush high-detail grass pattern (tinted by biome in shader!)
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 11, 3);
          const tuft = thash(x >> 1, y >> 1, 19);
          const fine = thash(x, y, 29);
          const v = 148 + n1 * 48 + (tuft - 0.5) * 42 + (fine - 0.5) * 26;
          set(x, y, v * 0.90, v, v * 0.84, 255, 0.35 + tuft * 0.45 + fine * 0.2, 0.88, 0.06, 0, 0.78 + tuft * 0.22);
        }
      }
      break;
    }
    case TEX.GRASS_SIDE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const overhang = 5 + Math.floor(fbmTile(x, 0, 8, 31, 2) * 6);
          const n = fbmTile(x, y, 8, 43, 3);
          if (y < overhang) {
            const edge = y === overhang - 1 ? 0.8 : 1.0;
            // Slight baked lush green on grass side overhang
            set(x, y, (88 + n * 42) * edge, (148 + n * 52) * edge, (62 + n * 24) * edge, 255, 0.72 + n * 0.2, 0.86, 0.06, 0, edge);
          } else {
            const pebble = thash(x >> 1, y >> 1, 51) > 0.88;
            const c = pebble ? [132, 122, 108] : mixColor([102, 71, 46], [142, 102, 68], n);
            set(x, y, c[0], c[1], c[2], 255, pebble ? 0.68 : 0.35 + n * 0.3, 0.92, 0.04, 0, y === overhang ? 0.72 : 0.94);
          }
        }
      }
      break;
    }
    case TEX.DIRT: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 67, 3);
          const pebble = thash(x >> 1, y >> 1, 71) > 0.89;
          const c = pebble ? [134, 124, 112] : mixColor([98, 68, 44], [145, 104, 68], n);
          set(x, y, c[0], c[1], c[2], 255, pebble ? 0.7 : 0.35 + n * 0.35, 0.92, 0.04, 0, 0.85 + n * 0.15);
        }
      }
      break;
    }
    case TEX.STONE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const s = genStoneBase(x, y, 101, [132, 136, 143], 36);
          const crack = fbmTile(x, y * 1.4, 4, 113, 2);
          const isCrack = Math.abs(crack - 0.5) < 0.025;
          const k = isCrack ? 0.75 : 1.0;
          set(x, y, s.r * k, s.g * k, s.b * k, 255, isCrack ? 0.2 : s.h, 0.84, 0.12, 0, isCrack ? 0.65 : 0.96);
        }
      }
      break;
    }
    case TEX.COBBLESTONE: {
      // Rounded cellular cobblestone blocks with mortar seams
      const pts = [];
      for (let i = 0; i < 14; i++) {
        pts.push([thash(i, 1, 201) * N, thash(i, 2, 201) * N, 108 + thash(i, 3, 201) * 44]);
      }
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let d1 = 999, d2 = 999, col = 128;
          for (const [px, py, pc] of pts) {
            let dx = Math.abs(x - px); if (dx > N / 2) dx = N - dx;
            let dy = Math.abs(y - py); if (dy > N / 2) dy = N - dy;
            const d = Math.hypot(dx, dy);
            if (d < d1) { d2 = d1; d1 = d; col = pc; } else if (d < d2) { d2 = d; }
          }
          const edge = d2 - d1;
          const n = fbmTile(x, y, 8, 211, 2);
          if (edge < 1.15) {
            set(x, y, 66 + n * 16, 68 + n * 16, 72 + n * 16, 255, 0.15, 0.95, 0.04, 0, 0.58);
          } else {
            const dome = Math.min(1, (edge - 1.15) / 3.5);
            const v = col + (n - 0.5) * 26 + dome * 12;
            set(x, y, v, v * 1.01, v * 1.03, 255, 0.4 + dome * 0.48 + n * 0.1, 0.86, 0.1, 0, 0.82 + dome * 0.18);
          }
        }
      }
      break;
    }
    case TEX.SAND: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const ripple = Math.sin((y / N) * Math.PI * 6 + Math.sin((x / N) * Math.PI * 2) * 1.2) * 0.5 + 0.5;
          const grain = thash(x, y, 301) * 0.14;
          const n = fbmTile(x, y, 8, 307, 2);
          const t = ripple * 0.45 + n * 0.4 + grain;
          const c = mixColor([206, 184, 134], [242, 224, 174], Math.min(1, t));
          set(x, y, c[0], c[1], c[2], 255, 0.35 + ripple * 0.32 + grain, 0.78, 0.18, 0, 0.92 + ripple * 0.08);
        }
      }
      break;
    }
    case TEX.RED_SAND: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const ripple = Math.sin((y / N) * Math.PI * 6 + Math.cos((x / N) * Math.PI * 2)) * 0.5 + 0.5;
          const grain = thash(x, y, 313) * 0.14;
          const c = mixColor([178, 92, 52], [220, 132, 78], Math.min(1, ripple * 0.65 + grain));
          set(x, y, c[0], c[1], c[2], 255, 0.35 + ripple * 0.32, 0.8, 0.14, 0, 0.94);
        }
      }
      break;
    }
    case TEX.SANDSTONE_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 331, 3);
          const c = mixColor([204, 182, 132], [234, 215, 166], n);
          set(x, y, c[0], c[1], c[2], 255, 0.45 + n * 0.3, 0.85, 0.1, 0, 0.95);
        }
      }
      break;
    }
    case TEX.SANDSTONE_SIDE: {
      for (let y = 0; y < N; y++) {
        const band = Math.sin(y * 0.65) * 0.5 + 0.5;
        const carved = y >= 4 && y <= 10;
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 347, 2);
          const glyph = carved && ((x % 8 === 0) || (y === 4) || (y === 10));
          const c = mixColor([192, 168, 118], [232, 212, 162], band * 0.6 + n * 0.4);
          const k = glyph ? 0.78 : 1.0;
          set(x, y, c[0] * k, c[1] * k, c[2] * k, 255, glyph ? 0.25 : 0.55 + band * 0.2, 0.84, 0.1, 0, glyph ? 0.72 : 0.96);
        }
      }
      break;
    }
    case TEX.SANDSTONE_BRICKS:
      genBrickPattern([[218, 198, 148], [226, 206, 156], [208, 186, 138]], [156, 134, 96], 353, false, 0.84, 0.1);
      break;
    case TEX.WATER: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const w = Math.sin((x + y) * 0.4) * 0.5 + 0.5;
          const n = fbmTile(x, y, 4, 389, 2);
          const c = mixColor([24, 118, 168], [56, 174, 214], w * 0.5 + n * 0.5);
          set(x, y, c[0], c[1], c[2], 210, 0.4 + w * 0.3 + n * 0.2, 0.08, 0.92, 0, 1);
        }
      }
      break;
    }
    case TEX.OAK_LOG_SIDE:
      genLogBark([72, 49, 30], [108, 76, 46], [138, 102, 66], 401);
      break;
    case TEX.SPRUCE_LOG_SIDE:
      genLogBark([46, 31, 21], [72, 50, 34], [96, 68, 46], 409);
      break;
    case TEX.BIRCH_LOG_SIDE:
      genLogBark([40, 42, 44], [214, 210, 200], [244, 240, 232], 419, true);
      break;
    case TEX.SAKURA_LOG_SIDE:
      genLogBark([62, 34, 42], [96, 56, 64], [126, 78, 86], 421);
      break;
    case TEX.JUNGLE_LOG_SIDE:
      genLogBark([68, 56, 34], [102, 84, 52], [122, 108, 66], 431);
      break;
    case TEX.OAK_LOG_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = x - 15.5, dy = y - 15.5;
          const r = Math.hypot(dx, dy);
          const n = fbmTile(x, y, 8, 439, 2);
          if (r > 13.5) {
            set(x, y, 82 + n * 24, 56 + n * 18, 34 + n * 12, 255, 0.72, 0.9, 0.05, 0, 0.82);
          } else {
            const ring = Math.sin(r * 2.1 + n * 2.4) * 0.5 + 0.5;
            const c = mixColor([144, 108, 68], [198, 162, 114], ring);
            set(x, y, c[0], c[1], c[2], 255, 0.5 + ring * 0.25, 0.82, 0.08, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.OAK_LEAVES:
      genLeaves([116, 134, 108], [166, 186, 152], [218, 236, 198], 449); // Neutral bright for biome tint
      break;
    case TEX.BIRCH_LEAVES:
      genLeaves([124, 146, 112], [176, 200, 158], [228, 246, 204], 457);
      break;
    case TEX.SPRUCE_LEAVES:
      genLeaves([28, 62, 46], [48, 94, 68], [76, 128, 92], 461);
      break;
    case TEX.SAKURA_LEAVES:
      genLeaves([198, 106, 142], [238, 152, 186], [255, 206, 226], 467, true);
      break;
    case TEX.AUTUMN_LEAVES:
      genLeaves([152, 48, 26], [214, 102, 34], [248, 182, 54], 479);
      break;
    case TEX.JUNGLE_LEAVES:
      genLeaves([26, 92, 38], [52, 142, 54], [94, 188, 76], 487);
      break;
    case TEX.OAK_PLANKS: {
      for (let y = 0; y < N; y++) {
        const plank = (y >> 3);
        const ly = y & 7;
        const seamX = (plank & 1) ? 16 : 6;
        for (let x = 0; x < N; x++) {
          const isSeam = ly === 0 || x === seamX;
          const grain = Math.sin(x * 0.45 + fbmTile(x * 0.5, y * 1.5, 4, 503 + plank * 13, 2) * 5.0) * 0.5 + 0.5;
          const tint = [0, 8, -7, 4][plank & 3];
          if (isSeam) {
            set(x, y, 96, 66, 38, 255, 0.2, 0.92, 0.05, 0, 0.65);
          } else {
            const bevel = ly === 1 ? 10 : ly === 7 ? -10 : 0;
            const c = mixColor([148, 108, 64], [186, 142, 88], grain);
            set(x, y, c[0] + tint + bevel, c[1] + tint + bevel, c[2] + tint * 0.7 + bevel, 255, 0.58 + grain * 0.16, 0.76, 0.12, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.SNOW_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 521, 3);
          const sparkle = thash(x, y, 523) > 0.94 ? 1 : 0;
          const v = 228 + n * 24;
          set(x, y, v * 0.96, v * 0.99, Math.min(255, v * 1.04), 255, 0.5 + n * 0.35, sparkle ? 0.18 : 0.72, sparkle ? 0.85 : 0.2, 0, 0.97);
        }
      }
      break;
    }
    case TEX.SNOW_SIDE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const overhang = 7 + Math.floor(fbmTile(x, 0, 8, 541, 2) * 6);
          const n = fbmTile(x, y, 8, 547, 3);
          if (y < overhang) {
            set(x, y, 224 + n * 24, 234 + n * 18, 248, 255, 0.76 + n * 0.15, 0.68, 0.22, 0, y === overhang - 1 ? 0.82 : 1.0);
          } else {
            const c = mixColor([98, 72, 52], [136, 102, 74], n);
            set(x, y, c[0], c[1], c[2], 255, 0.35 + n * 0.3, 0.92, 0.05, 0, y === overhang ? 0.72 : 0.94);
          }
        }
      }
      break;
    }
    case TEX.ICE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 4, 557, 3);
          const streak = Math.abs(((x - y + 32) % 16) - 4) < 1.3;
          const c = streak ? [215, 245, 255] : mixColor([124, 198, 238], [184, 232, 252], n);
          set(x, y, c[0], c[1], c[2], 205, 0.5 + n * 0.25, 0.1, 0.85, 0, 1);
        }
      }
      break;
    }
    case TEX.BEDROCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 563, 3);
          const v = 24 + n * 58;
          set(x, y, v, v, v * 1.06, 255, n, 0.92, 0.12, 0, 0.7 + n * 0.3);
        }
      }
      break;
    }
    case TEX.GRAVEL: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const g = thash(x >> 1, y >> 1, 577);
          const n = fbmTile(x, y, 8, 587, 2);
          const v = 92 + g * 58 + (n - 0.5) * 20;
          set(x, y, v, v * 0.98, v * 0.96, 255, 0.3 + g * 0.55, 0.9, 0.08, 0, 0.8 + g * 0.2);
        }
      }
      break;
    }
    case TEX.CLAY: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 4, 593, 3);
          const c = mixColor([142, 152, 168], [176, 184, 198], n);
          set(x, y, c[0], c[1], c[2], 255, 0.45 + n * 0.2, 0.78, 0.14, 0, 0.95);
        }
      }
      break;
    }
    case TEX.TERRACOTTA: {
      for (let y = 0; y < N; y++) {
        const stripe = Math.sin(y * 0.55) * 0.5 + 0.5;
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 601, 2);
          const c = mixColor([154, 76, 52], [202, 114, 72], stripe * 0.65 + n * 0.35);
          set(x, y, c[0], c[1], c[2], 255, 0.5 + stripe * 0.18, 0.82, 0.1, 0, 0.95);
        }
      }
      break;
    }
    case TEX.BASALT_SIDE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const col = Math.sin(x * 0.85) * 0.5 + 0.5;
          const n = fbmTile(x, y * 0.5, 8, 613, 3);
          const v = 38 + col * 24 + n * 24;
          set(x, y, v, v * 1.02, v * 1.08, 255, 0.3 + col * 0.45 + n * 0.2, 0.78, 0.22, 0, 0.82 + col * 0.18);
        }
      }
      break;
    }
    case TEX.BASALT_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 617, 3);
          const v = 42 + n * 38;
          set(x, y, v, v * 1.02, v * 1.08, 255, 0.35 + n * 0.45, 0.76, 0.24, 0, 0.85 + n * 0.15);
        }
      }
      break;
    }
    case TEX.OBSIDIAN: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 631, 3);
          const glint = n > 0.7;
          const c = glint ? [72, 54, 96] : mixColor([16, 14, 24], [38, 30, 56], n);
          set(x, y, c[0], c[1], c[2], 255, 0.4 + n * 0.4, 0.22, 0.72, glint ? 0.12 : 0, 0.95);
        }
      }
      break;
    }
    case TEX.LAVA: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 4, 641, 3);
          const n2 = fbmTile(x + 7, y + 11, 8, 647, 2);
          const hot = n1 * 0.65 + n2 * 0.35;
          const c = hot > 0.62 ? mixColor([255, 165, 28], [255, 246, 168], (hot - 0.62) / 0.38)
            : hot > 0.34 ? mixColor([212, 56, 14], [255, 155, 24], (hot - 0.34) / 0.28)
            : [118, 24, 12];
          set(x, y, c[0], c[1], c[2], 255, 0.4 + hot * 0.4, 0.35, 0.2, 0.55 + hot * 0.45, 1);
        }
      }
      break;
    }
    case TEX.MAGMA: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 4, 653, 3);
          const crack = Math.abs(n - 0.52) < 0.085;
          if (crack) {
            const heat = 1 - Math.abs(n - 0.52) / 0.085;
            const c = mixColor([238, 86, 18], [255, 224, 96], heat);
            set(x, y, c[0], c[1], c[2], 255, 0.2, 0.4, 0.2, 0.75 + heat * 0.25, 1);
          } else {
            const v = 42 + n * 28;
            set(x, y, v * 1.15, v * 0.88, v * 0.82, 255, 0.65 + n * 0.25, 0.88, 0.14, 0.04, 0.88);
          }
        }
      }
      break;
    }
    case TEX.COAL_ORE: genOre([28, 30, 34], [58, 62, 70], 701, 0, 0.35); break;
    case TEX.IRON_ORE: genOre([178, 138, 108], [234, 206, 182], 709, 0, 0.68); break;
    case TEX.GOLD_ORE: genOre([218, 156, 28], [255, 232, 98], 719, 0.1, 0.88); break;
    case TEX.DIAMOND_ORE: genOre([32, 188, 212], [156, 252, 255], 727, 0.22, 0.95); break;
    case TEX.AMETHYST_ORE: genOre([134, 64, 218], [228, 156, 255], 733, 0.62, 0.92); break;
    case TEX.STONE_BRICKS:
      genBrickPattern([[132, 136, 142], [124, 128, 134], [140, 143, 148]], [78, 82, 88], 743, false);
      break;
    case TEX.MOSSY_BRICKS:
      genBrickPattern([[124, 130, 132], [116, 122, 124], [134, 138, 138]], [70, 78, 72], 751, true);
      break;
    case TEX.CARVED_STONE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const st = genStoneBase(x, y, 757, [138, 142, 148], 24);
          const dx = Math.abs(x - 15.5), dy = Math.abs(y - 15.5);
          const m = Math.max(dx, dy);
          const groove = Math.abs(m - 13) < 1 || Math.abs(m - 8) < 1 || (Math.abs(m - 3.5) < 1);
          const runeGlow = m < 2.2;
          if (runeGlow) {
            set(x, y, 98, 224, 245, 255, 0.4, 0.25, 0.6, 0.65, 1);
          } else {
            const k = groove ? 0.66 : 1.05;
            set(x, y, st.r * k, st.g * k, st.b * k, 255, groove ? 0.18 : 0.72, 0.8, 0.15, 0, groove ? 0.62 : 0.98);
          }
        }
      }
      break;
    }
    case TEX.BRICKS:
      genBrickPattern([[156, 72, 54], [144, 64, 48], [168, 82, 60]], [198, 192, 180], 769, false, 0.85, 0.08);
      break;
    case TEX.GLASS: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const frame = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
          const glint = ((x + y === 12) || (x + y === 13) || (x + y === 22)) && x > 4 && x < 26 && y > 4 && y < 26;
          if (frame) {
            set(x, y, 186, 212, 226, 235, 0.8, 0.22, 0.6, 0, 0.96);
          } else if (glint) {
            set(x, y, 232, 248, 255, 165, 0.55, 0.06, 0.96, 0.08, 1);
          } else {
            set(x, y, 180, 228, 245, 58, 0.5, 0.04, 0.94, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.CRAFTING_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x < 3 || y < 3 || x >= N - 3 || y >= N - 3;
          const grid = !border && ((x - 3) % 9 === 0 || (y - 3) % 9 === 0);
          const n = fbmTile(x, y, 8, 787, 2);
          if (border) {
            set(x, y, 118 + n * 24, 78 + n * 16, 44 + n * 10, 255, 0.72, 0.8, 0.1, 0, 0.9);
          } else if (grid) {
            set(x, y, 72, 48, 28, 255, 0.22, 0.92, 0.05, 0, 0.65);
          } else {
            set(x, y, 182 + n * 26, 138 + n * 20, 86 + n * 14, 255, 0.58 + n * 0.1, 0.76, 0.12, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.CRAFTING_SIDE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 797, 2);
          const topTrim = y < 4;
          const pillar = x < 3 || x >= N - 3;
          const toolIcon = (y >= 9 && y <= 23 && ((x >= 8 && x <= 12) || (x >= 19 && x <= 23)));
          if (topTrim || pillar) {
            set(x, y, 108 + n * 22, 72 + n * 16, 40 + n * 10, 255, 0.74, 0.82, 0.08, 0, 0.9);
          } else if (toolIcon) {
            const metal = y < 14;
            set(x, y, metal ? 186 : 112, metal ? 194 : 78, metal ? 204 : 46, 255, 0.84, metal ? 0.28 : 0.8, metal ? 0.8 : 0.1, 0, 1);
          } else {
            set(x, y, 158 + n * 26, 118 + n * 20, 72 + n * 14, 255, 0.5, 0.8, 0.1, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.FURNACE_FRONT:
    case TEX.FURNACE_LIT: {
      const lit = layerId === TEX.FURNACE_LIT;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const st = genStoneBase(x, y, 809, [118, 122, 128], 26);
          const firebox = x >= 7 && x <= 24 && y >= 15 && y <= 26;
          const topVent = x >= 8 && x <= 23 && y >= 5 && y <= 10;
          if (firebox) {
            if (lit) {
              const fy = (y - 15) / 11;
              const n = fbmTile(x * 1.5, y * 1.5, 8, 811, 2);
              const heat = Math.min(1, fy * 0.8 + n * 0.45);
              const c = mixColor([228, 72, 16], [255, 232, 118], heat);
              set(x, y, c[0], c[1], c[2], 255, 0.25, 0.4, 0.2, 0.85 + heat * 0.15, 1);
            } else {
              set(x, y, 28, 28, 32, 255, 0.15, 0.95, 0.04, 0, 0.5);
            }
          } else if (topVent) {
            set(x, y, lit ? 96 : 36, lit ? 52 : 38, lit ? 28 : 42, 255, 0.2, 0.92, 0.08, lit ? 0.25 : 0, 0.6);
          } else {
            const border = x < 3 || y < 3 || x >= N - 3 || y >= N - 3;
            const k = border ? 0.82 : 1.0;
            set(x, y, st.r * k, st.g * k, st.b * k, 255, border ? 0.72 : st.h, 0.84, 0.14, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.FURNACE_SIDE:
    case TEX.FURNACE_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const st = genStoneBase(x, y, 821, [120, 124, 130], 24);
          const seam = x < 2 || y < 2 || x >= N - 2 || y >= N - 2 || y === 16;
          const k = seam ? 0.76 : 1.0;
          set(x, y, st.r * k, st.g * k, st.b * k, 255, seam ? 0.3 : 0.65, 0.84, 0.12, 0, seam ? 0.72 : 0.96);
        }
      }
      break;
    }
    case TEX.CHEST_FRONT:
    case TEX.CHEST_SIDE:
    case TEX.CHEST_TOP: {
      const isFront = layerId === TEX.CHEST_FRONT;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 829, 2);
          const ironBand = x < 3 || y < 3 || x >= N - 3 || y >= N - 3 || (layerId !== TEX.CHEST_TOP && y >= 10 && y <= 12);
          const latch = isFront && x >= 13 && x <= 18 && y >= 9 && y <= 16;
          if (latch) {
            set(x, y, 238, 198, 84, 255, 0.95, 0.25, 0.88, 0.08, 1);
          } else if (ironBand) {
            set(x, y, 76 + n * 18, 80 + n * 18, 88 + n * 20, 255, 0.82, 0.36, 0.72, 0, 0.94);
          } else {
            const plank = (y % 6 === 0) ? 0.82 : 1.0;
            set(x, y, (148 + n * 28) * plank, (98 + n * 20) * plank, (48 + n * 12) * plank, 255, 0.56 + n * 0.14, 0.72, 0.16, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.TORCH: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (y < 9) {
            const hot = 1 - Math.abs(x - 15.5) / 16;
            const c = mixColor([255, 138, 22], [255, 250, 178], Math.min(1, hot * 0.7 + (9 - y) / 12));
            set(x, y, c[0], c[1], c[2], 255, 0.85, 0.3, 0.2, 1.0, 1);
          } else {
            const n = fbmTile(x, y, 8, 839, 2);
            set(x, y, 118 + n * 28, 78 + n * 18, 42 + n * 10, 255, 0.6, 0.86, 0.06, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.LANTERN: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const iron = y < 6 || y >= 26 || x < 5 || x >= 27 || x === 15 || x === 16;
          if (iron) {
            set(x, y, 56, 62, 70, 255, 0.82, 0.34, 0.74, 0, 0.9);
          } else {
            const d = Math.hypot(x - 15.5, y - 16) / 14;
            const c = mixColor([255, 242, 174], [255, 148, 42], Math.min(1, d));
            set(x, y, c[0], c[1], c[2], 255, 0.45, 0.2, 0.4, 1.0, 1);
          }
        }
      }
      break;
    }
    case TEX.GLOWSTONE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 853, 3);
          const n2 = thash(x >> 1, y >> 1, 857);
          const bright = n1 * 0.65 + n2 * 0.35;
          const c = mixColor([184, 122, 42], [255, 246, 182], bright);
          set(x, y, c[0], c[1], c[2], 255, 0.4 + bright * 0.5, 0.35, 0.4, 0.5 + bright * 0.5, 1);
        }
      }
      break;
    }
    case TEX.SEA_LANTERN: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) / 15.5;
          const n = fbmTile(x, y, 8, 863, 2);
          const frame = d > 0.82;
          if (frame) {
            set(x, y, 92 + n * 24, 152 + n * 24, 158 + n * 24, 255, 0.78, 0.4, 0.45, 0.25, 0.95);
          } else {
            const c = mixColor([228, 255, 255], [108, 232, 236], d * 0.8 + n * 0.2);
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.2, 0.6, 0.95, 1);
          }
        }
      }
      break;
    }
    case TEX.AMETHYST_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const facet = Math.abs(((x * 2 + y) % 16) - 8) / 8;
          const n = fbmTile(x, y, 8, 877, 2);
          const c = mixColor([112, 54, 194], [226, 158, 255], facet * 0.6 + n * 0.4);
          set(x, y, c[0], c[1], c[2], 255, 0.35 + facet * 0.55, 0.16, 0.92, 0.45 + facet * 0.35, 1);
        }
      }
      break;
    }
    case TEX.GOLD_BLOCK: genMetalBlock([236, 184, 42], [255, 238, 124], [156, 104, 18], 881, 0.18, 0.96); break;
    case TEX.IRON_BLOCK: genMetalBlock([202, 210, 220], [244, 248, 255], [116, 124, 134], 883, 0.22, 0.92); break;
    case TEX.DIAMOND_BLOCK: genMetalBlock([64, 226, 232], [186, 255, 255], [24, 136, 158], 887, 0.12, 0.98); break;
    case TEX.COPPER_BLOCK: genMetalBlock([196, 114, 72], [236, 158, 108], [114, 64, 44], 907, 0.26, 0.88); break;
    case TEX.PRISMARINE:
      genBrickPattern([[76, 152, 146], [62, 132, 134], [92, 168, 156]], [42, 86, 92], 911, false, 0.48, 0.45);
      break;
    case TEX.BOOKSHELF: {
      for (let y = 0; y < N; y++) {
        const shelf = y < 3 || y >= 29 || (y >= 14 && y <= 17);
        const row = y < 14 ? 0 : 1;
        for (let x = 0; x < N; x++) {
          if (shelf || x < 2 || x >= 30) {
            const n = fbmTile(x, y, 8, 919, 2);
            set(x, y, 146 + n * 24, 104 + n * 18, 60 + n * 12, 255, 0.8, 0.76, 0.12, 0, 0.94);
          } else {
            const bookId = (x / 4) | 0;
            const bx = x & 3;
            const palette = [[164, 44, 44], [48, 108, 154], [62, 132, 74], [174, 128, 48], [118, 62, 136], [148, 78, 44]];
            const bc = palette[(bookId * 3 + row * 5) % palette.length];
            const spine = bx === 0 ? 0.72 : 1.0;
            const goldBand = (y === 6 || y === 21) && bx > 0;
            const c = goldBand ? [226, 192, 92] : [bc[0] * spine, bc[1] * spine, bc[2] * spine];
            set(x, y, c[0], c[1], c[2], 255, bx === 0 ? 0.45 : 0.68, goldBand ? 0.3 : 0.8, goldBand ? 0.8 : 0.1, 0, bx === 0 ? 0.74 : 0.96);
          }
        }
      }
      break;
    }
    case TEX.TNT_SIDE: {
      for (let y = 0; y < N; y++) {
        const band = y >= 11 && y <= 20;
        for (let x = 0; x < N; x++) {
          const stick = x % 4 === 0;
          if (band) {
            const stripe = (y === 11 || y === 20);
            const letter = !stripe && ((x >= 6 && x <= 11 && (y === 13 || x === 8 || x === 9)) ||
              (x >= 14 && x <= 18 && (x === 14 || x === 18 || x - 14 === Math.floor((y - 13) * 0.7))) ||
              (x >= 21 && x <= 26 && (y === 13 || x === 23 || x === 24)));
            const c = stripe ? [44, 42, 46] : letter ? [24, 24, 28] : [238, 234, 224];
            set(x, y, c[0], c[1], c[2], 255, 0.72, 0.76, 0.1, 0, 0.96);
          } else {
            const k = stick ? 0.72 : 1.0;
            set(x, y, 206 * k, 46 * k, 38 * k, 255, stick ? 0.42 : 0.68, 0.75, 0.12, 0, stick ? 0.75 : 0.96);
          }
        }
      }
      break;
    }
    case TEX.TNT_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const r = Math.hypot((x % 8) - 3.5, (y % 8) - 3.5);
          const fuse = Math.hypot(x - 15.5, y - 15.5) < 3.5;
          if (fuse) {
            set(x, y, 42, 42, 46, 255, 0.9, 0.85, 0.1, 0, 0.9);
          } else if (r < 3.1) {
            set(x, y, 204, 52, 44, 255, 0.72, 0.76, 0.1, 0, 0.95);
          } else {
            set(x, y, 66, 36, 32, 255, 0.25, 0.9, 0.05, 0, 0.68);
          }
        }
      }
      break;
    }
    case TEX.DOOR: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const frame = x < 4 || x >= 28 || y < 3 || y >= 29 || (y >= 14 && y <= 17);
          const windowPane = y >= 5 && y <= 12 && x >= 7 && x <= 24;
          const handle = x >= 23 && x <= 26 && y >= 18 && y <= 21;
          const n = fbmTile(x, y, 8, 929, 2);
          if (handle) {
            set(x, y, 232, 192, 84, 255, 0.95, 0.24, 0.9, 0, 1);
          } else if (windowPane) {
            const muntin = x === 15 || x === 16 || y === 8 || y === 9;
            if (muntin) set(x, y, 108, 72, 42, 255, 0.7, 0.82, 0.1, 0, 0.92);
            else set(x, y, 185, 225, 240, 105, 0.4, 0.08, 0.9, 0, 1);
          } else if (frame) {
            set(x, y, 114 + n * 22, 74 + n * 16, 42 + n * 10, 255, 0.78, 0.8, 0.1, 0, 0.92);
          } else {
            set(x, y, 152 + n * 24, 106 + n * 18, 62 + n * 12, 255, 0.56, 0.78, 0.12, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.LADDER: {
      for (let y = 0; y < N; y++) {
        const rung = (y % 8 >= 2 && y % 8 <= 4);
        for (let x = 0; x < N; x++) {
          const rail = (x >= 4 && x <= 7) || (x >= 24 && x <= 27);
          if (rail || (rung && x >= 4 && x <= 27)) {
            const n = fbmTile(x, y, 8, 937, 2);
            set(x, y, 156 + n * 24, 112 + n * 18, 64 + n * 12, 255, rail ? 0.75 : 0.65, 0.82, 0.08, 0, 0.95);
          } else {
            set(x, y, 0, 0, 0, 0, 0.1, 0.9, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.CAMPFIRE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (y < 14) {
            const d = Math.hypot((x - 15.5) / 10, (y - 13) / 12);
            if (d < 1.0) {
              const c = mixColor([255, 246, 168], [255, 96, 18], d);
              set(x, y, c[0], c[1], c[2], 255, 0.8, 0.3, 0.2, 1.0, 1);
            } else {
              set(x, y, 0, 0, 0, 0, 0, 0.9, 0, 0, 1);
            }
          } else {
            const n = fbmTile(x, y, 8, 941, 2);
            const ember = y < 19 && n > 0.55;
            if (ember) set(x, y, 255, 112, 24, 255, 0.6, 0.4, 0.2, 0.9, 1);
            else set(x, y, 86 + n * 24, 56 + n * 16, 34 + n * 10, 255, 0.7, 0.88, 0.06, 0, 0.88);
          }
        }
      }
      break;
    }
    case TEX.CACTUS_SIDE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const rib = Math.sin((x / N) * Math.PI * 8) * 0.5 + 0.5;
          const spine = (x % 8 === 2) && (y % 6 === 2);
          const c = spine ? [232, 224, 188] : mixColor([42, 108, 48], [86, 158, 72], rib);
          set(x, y, c[0], c[1], c[2], 255, spine ? 0.95 : 0.4 + rib * 0.4, 0.8, 0.08, 0, 0.82 + rib * 0.18);
        }
      }
      break;
    }
    case TEX.CACTUS_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const r = Math.hypot(x - 15.5, y - 15.5) / 16;
          const c = mixColor([118, 178, 86], [46, 112, 52], Math.min(1, r));
          set(x, y, c[0], c[1], c[2], 255, 0.65 - r * 0.25, 0.8, 0.08, 0, 0.95);
        }
      }
      break;
    }
    case TEX.TALL_GRASS: genCrossFlower([0, 0, 0], [0, 0, 0], [0, 0, 0], 947, 'grass'); break;
    case TEX.FLOWER_RED: genCrossFlower([232, 48, 56], [46, 34, 32], [72, 146, 56], 953, 'flower'); break;
    case TEX.FLOWER_YELLOW: genCrossFlower([252, 212, 54], [218, 134, 24], [76, 150, 58], 967, 'flower'); break;
    case TEX.FLOWER_BLUE: genCrossFlower([78, 176, 252], [232, 248, 255], [64, 142, 68], 971, 'flower'); break;
    case TEX.MUSHROOM_GLOW: genCrossFlower([0, 0, 0], [0, 0, 0], [0, 0, 0], 977, 'mushroom'); break;
    case TEX.SAPLING: genCrossFlower([0, 0, 0], [0, 0, 0], [0, 0, 0], 983, 'sapling'); break;
    case TEX.BAMBOO: genCrossFlower([0, 0, 0], [0, 0, 0], [0, 0, 0], 991, 'bamboo'); break;
    case TEX.ROOF_SHINGLES:
      genBrickPattern([[68, 76, 92], [58, 66, 82], [76, 84, 102]], [36, 40, 50], 997, false, 0.68, 0.26);
      break;
    case TEX.RED_BRICK_ROOF:
      genBrickPattern([[148, 44, 42], [134, 38, 36], [164, 54, 48]], [72, 26, 26], 1009, false, 0.56, 0.34);
      break;
    case TEX.TIMBER_FRAME: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const beam = x < 4 || x >= 28 || y < 4 || y >= 28 || Math.abs(x - y) < 3;
          const n = fbmTile(x, y, 8, 1013, 2);
          if (beam) {
            set(x, y, 88 + n * 20, 58 + n * 14, 34 + n * 10, 255, 0.8, 0.82, 0.1, 0, 0.9);
          } else {
            set(x, y, 224 + n * 18, 214 + n * 16, 192 + n * 14, 255, 0.48, 0.86, 0.08, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.MARBLE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 4, 1019, 3);
          const vein = Math.abs(Math.sin((x + y * 0.7) * 0.22 + n * 5.0));
          const isVein = vein < 0.12;
          const c = isVein ? [178, 182, 192] : mixColor([228, 228, 232], [248, 248, 252], n);
          set(x, y, c[0], c[1], c[2], 255, 0.6 + n * 0.12, 0.22, 0.68, 0, 0.98);
        }
      }
      break;
    }
    case TEX.CORAL_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1021, 3);
          const pore = thash(x >> 1, y >> 1, 1031) < 0.2;
          const c = pore ? [126, 42, 74] : mixColor([226, 86, 128], [255, 146, 118], n);
          set(x, y, c[0], c[1], c[2], 255, pore ? 0.2 : 0.65 + n * 0.25, 0.78, 0.15, 0.12, pore ? 0.65 : 0.98);
        }
      }
      break;
    }

    // ---- CLASSIC MINECRAFT BLOCK TEXTURES (85..132) ----
    case TEX.LAPIS_ORE:
      genOre([24, 62, 178], [72, 134, 255], 1101, 0.08, 0.72);
      break;
    case TEX.LAPIS_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 4, 1107, 3);
          const n2 = fbmTile(x, y, 8, 1117, 2);
          const goldFleck = thash(x >> 1, y >> 1, 1123) > 0.92;
          const border = x === 0 || y === 0 || x === N - 1 || y === N - 1;
          let c = goldFleck ? [220, 195, 110] : mixColor([20, 52, 152], [68, 124, 232], n1 * 0.6 + n2 * 0.4);
          if (border) c = mixColor(c, [12, 26, 86], 0.42);
          set(x, y, c[0], c[1], c[2], 255, border ? 0.35 : 0.6 + n1 * 0.2, 0.36, 0.62, 0, border ? 0.8 : 1.0);
        }
      }
      break;
    }
    case TEX.REDSTONE_ORE:
      genOre([175, 22, 22], [255, 68, 52], 1129, 0.62, 0.68);
      break;
    case TEX.REDSTONE_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
          const n = fbmTile(x, y, 8, 1139, 3);
          const facet = ((x ^ y) & 4) ? 0.14 : -0.06;
          const c = border
            ? [125, 14, 14]
            : mixColor([182, 18, 18], [255, 76, 56], Math.min(1, Math.max(0, n + facet)));
          set(x, y, c[0], c[1], c[2], 255, border ? 0.4 : 0.72 + n * 0.2, 0.26, 0.75, border ? 0.2 : 0.55, 1.0);
        }
      }
      break;
    }
    case TEX.EMERALD_ORE:
      genOre([18, 148, 66], [88, 255, 138], 1151, 0.32, 0.86);
      break;
    case TEX.EMERALD_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = Math.abs(x - 15.5);
          const dy = Math.abs(y - 15.5);
          const frame = Math.max(dx, dy);
          const ring = Math.abs(frame - 10) < 1.8 || Math.abs(frame - 5) < 1.5;
          const border = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
          const n = fbmTile(x, y, 8, 1163, 2);
          let c = mixColor([22, 178, 76], [96, 252, 148], 1 - frame / 18 + n * 0.2);
          if (border) c = [14, 96, 42];
          else if (ring) c = [148, 255, 184];
          set(x, y, c[0], c[1], c[2], 255, border ? 0.35 : ring ? 0.9 : 0.65, 0.18, 0.92, ring ? 0.15 : 0.05, border ? 0.78 : 1.0);
        }
      }
      break;
    }
    case TEX.COAL_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 1171, 3);
          const chunk = thash(x >> 2, y >> 2, 1181);
          const v = 22 + n1 * 28 + chunk * 16;
          set(x, y, v, v + 2, v + 5, 255, 0.3 + n1 * 0.45, 0.86, 0.24, 0, 0.72 + n1 * 0.25);
        }
      }
      break;
    }
    case TEX.QUARTZ_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x === 0 || y === 0 || x === N - 1 || y === N - 1;
          const n = fbmTile(x, y, 4, 1187, 2);
          const c = border ? [208, 200, 188] : mixColor([234, 228, 218], [248, 245, 240], n);
          set(x, y, c[0], c[1], c[2], 255, border ? 0.42 : 0.72 + n * 0.08, 0.3, 0.56, 0, border ? 0.86 : 1.0);
        }
      }
      break;
    }
    case TEX.GRANITE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 1193, 3);
          const fleck = thash(x, y, 1201);
          let c = mixColor([136, 88, 72], [182, 124, 102], n1);
          if (fleck > 0.82) c = [212, 198, 188];
          else if (fleck < 0.14) c = [84, 52, 44];
          set(x, y, c[0], c[1], c[2], 255, 0.42 + n1 * 0.36, 0.76, 0.18, 0, 0.94);
        }
      }
      break;
    }
    case TEX.DIORITE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 1213, 3);
          const fleck = thash(x, y, 1217);
          let c = mixColor([178, 180, 184], [228, 230, 234], n1);
          if (fleck < 0.22) c = [92, 95, 102];
          else if (fleck > 0.85) c = [245, 246, 248];
          set(x, y, c[0], c[1], c[2], 255, 0.45 + n1 * 0.35, 0.74, 0.2, 0, 0.95);
        }
      }
      break;
    }
    case TEX.ANDESITE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const st = genStoneBase(x, y, 1223, [136, 140, 144], 38);
          const speck = thash(x, y, 1229) > 0.82 ? 18 : 0;
          set(x, y, st.r + speck, st.g + speck, st.b + speck, 255, st.h, 0.82, 0.14, 0, 0.93);
        }
      }
      break;
    }
    case TEX.MOSS_STONE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const st = genStoneBase(x, y, 1231, [118, 122, 126], 42);
          const mortar = (x % 8 === 0 && ((y >> 3) & 1) === 0) || (y % 8 === 0);
          const moss = fbmTile(x, y, 4, 1237, 3);
          if (moss > 0.54) {
            const mc = mixColor([54, 104, 42], [102, 152, 58], (moss - 0.54) * 2.1);
            set(x, y, mc[0], mc[1], mc[2], 255, 0.65, 0.88, 0.06, 0, 0.9);
          } else {
            const shade = mortar ? 0.62 : 1.0;
            set(x, y, st.r * shade, st.g * shade, st.b * shade, 255, mortar ? 0.22 : st.h, 0.88, 0.08, 0, mortar ? 0.68 : 0.94);
          }
        }
      }
      break;
    }
    case TEX.RAIL: {
      // Alpha-cutout steel rails + wooden crossties
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const isRail = (x >= 4 && x <= 7) || (x >= 24 && x <= 27);
          const isTie = (y % 8 >= 2 && y % 8 <= 5) && x >= 2 && x <= 29;
          if (isRail) {
            const shine = (x === 5 || x === 25) ? 235 : (x === 6 || x === 26) ? 185 : 112;
            set(x, y, shine, shine + 4, shine + 10, 255, 0.9, 0.28, 0.85, 0, 1.0);
          } else if (isTie) {
            const g = fbmTile(x, y, 8, 1249, 2);
            const c = mixColor([98, 66, 36], [142, 98, 56], g);
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.86, 0.08, 0, 0.9);
          } else {
            set(x, y, 0, 0, 0, 0, 0.1, 0.9, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.COBWEB: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const cx = x - 15.5, cy = y - 15.5;
          const dist = Math.hypot(cx, cy);
          const ang = Math.atan2(cy, cx);
          const spoke = Math.abs(Math.sin(ang * 4)) < 0.11;
          const ring = Math.abs((dist % 5.5) - 2.75) < 0.65 && dist > 2.2 && dist < 16.5;
          const diag = Math.abs(Math.abs(cx) - Math.abs(cy)) < 1.1;
          if (spoke || ring || diag) {
            const n = thash(x, y, 1259);
            const v = 224 + n * 28;
            set(x, y, v, v, v + 4, 232, 0.65, 0.88, 0.08, 0, 0.96);
          } else {
            set(x, y, 0, 0, 0, 0, 0.2, 0.9, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.IRON_BARS: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const vBar = (x >= 3 && x <= 5) || (x >= 14 && x <= 17) || (x >= 26 && x <= 28);
          const hBar = (y >= 4 && y <= 6) || (y >= 25 && y <= 27);
          if (vBar || hBar) {
            const hi = (x === 4 || x === 15 || x === 27 || y === 5 || y === 26);
            const v = hi ? 158 : 78;
            set(x, y, v, v + 4, v + 10, 255, hi ? 0.85 : 0.6, 0.36, 0.78, 0, 0.92);
          } else {
            set(x, y, 0, 0, 0, 0, 0.1, 0.9, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.SPAWNER: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x < 3 || y < 3 || x >= N - 3 || y >= N - 3;
          const grid = ((x % 7 <= 1) || (y % 7 <= 1));
          const cx = x - 15.5, cy = y - 15.5;
          const dist = Math.hypot(cx, cy);
          if (border || grid) {
            const hi = x === 1 || y === 1 || (x % 7 === 0) || (y % 7 === 0);
            const c = hi ? [68, 92, 112] : [30, 40, 52];
            set(x, y, c[0], c[1], c[2], 255, 0.82, 0.42, 0.68, 0, 0.85);
          } else if (dist < 6.5) {
            const glow = 1 - dist / 6.5;
            const c = mixColor([225, 86, 18], [255, 224, 96], glow);
            set(x, y, c[0], c[1], c[2], 245, 0.5, 0.3, 0.2, 0.85 * glow, 1.0);
          } else {
            set(x, y, 0, 0, 0, 0, 0.1, 0.9, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.SLIME_BLOCK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const inner = x >= 6 && x < 26 && y >= 6 && y < 26;
          const n = fbmTile(x, y, 8, 1277, 2);
          const eye = (y >= 11 && y <= 13 && ((x >= 10 && x <= 12) || (x >= 19 && x <= 21)));
          const c = eye ? [42, 92, 34] : inner ? mixColor([98, 212, 76], [148, 245, 118], n) : mixColor([118, 225, 92], [166, 248, 142], n);
          set(x, y, c[0], c[1], c[2], inner ? 215 : 158, inner ? 0.72 : 0.48, 0.18, 0.65, 0.08, 1.0);
        }
      }
      break;
    }
    case TEX.REDSTONE_LAMP_OFF:
    case TEX.REDSTONE_LAMP_ON: {
      const lit = layerId === TEX.REDSTONE_LAMP_ON;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const frame = x < 3 || y < 3 || x >= N - 3 || y >= N - 3 || Math.abs(x - 15.5) < 1.5 || Math.abs(y - 15.5) < 1.5;
          const n = fbmTile(x, y, 8, 1283, 2);
          if (frame) {
            const c = lit ? [124, 72, 34] : [72, 46, 32];
            set(x, y, c[0], c[1], c[2], 255, 0.8, 0.62, 0.35, 0, 0.82);
          } else if (lit) {
            const d = Math.hypot((x - 15.5) / 14, (y - 15.5) / 14);
            const c = mixColor([255, 242, 178], [248, 168, 62], Math.min(1, d * 0.8 + n * 0.2));
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.25, 0.4, 0.96, 1.0);
          } else {
            const c = mixColor([112, 74, 48], [148, 102, 66], n);
            set(x, y, c[0], c[1], c[2], 255, 0.5, 0.52, 0.3, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.PUMPKIN_SIDE:
    case TEX.PUMPKIN_FACE:
    case TEX.JACK_O_LANTERN: {
      const hasFace = layerId !== TEX.PUMPKIN_SIDE;
      const lit = layerId === TEX.JACK_O_LANTERN;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const rib = Math.sin((x / N) * Math.PI * 8) * 0.5 + 0.5;
          const n = fbmTile(x, y, 8, 1289, 2);
          let carved = false;
          if (hasFace) {
            const leftEye = x >= 6 && x <= 11 && y >= 8 && y <= 13 && (y >= 10 || Math.abs(x - 8.5) < 1.8);
            const rightEye = x >= 20 && x <= 25 && y >= 8 && y <= 13 && (y >= 10 || Math.abs(x - 22.5) < 1.8);
            const nose = x >= 14 && x <= 17 && y >= 14 && y <= 17;
            const mouth = y >= 20 && y <= 25 && x >= 6 && x <= 25 &&
              !((y === 20 || y === 21) && ((x >= 10 && x <= 12) || (x >= 19 && x <= 21))) &&
              !((y === 24 || y === 25) && (x >= 14 && x <= 17));
            carved = leftEye || rightEye || nose || mouth;
          }
          if (carved) {
            if (lit) {
              set(x, y, 255, 224, 92, 255, 0.2, 0.3, 0.2, 1.0, 1.0);
            } else {
              set(x, y, 42, 22, 8, 255, 0.15, 0.92, 0.04, 0, 0.55);
            }
          } else {
            const c = mixColor([186, 86, 18], [238, 134, 28], rib * 0.65 + n * 0.35);
            set(x, y, c[0], c[1], c[2], 255, 0.4 + rib * 0.4, 0.72, 0.15, 0, 0.84 + rib * 0.16);
          }
        }
      }
      break;
    }
    case TEX.PUMPKIN_TOP: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = x - 15.5, dy = y - 15.5;
          const dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const rib = Math.sin(ang * 8) * 0.5 + 0.5;
          if (dist < 4.2) {
            set(x, y, 92, 118, 48, 255, 0.9, 0.85, 0.06, 0, 0.9);
          } else {
            const c = mixColor([178, 84, 18], [232, 128, 26], rib);
            set(x, y, c[0], c[1], c[2], 255, 0.4 + rib * 0.35, 0.74, 0.14, 0, 0.88);
          }
        }
      }
      break;
    }
    case TEX.MELON_SIDE:
    case TEX.MELON_TOP: {
      const isTop = layerId === TEX.MELON_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1297, 2);
          const stripe = isTop
            ? Math.sin(Math.atan2(y - 15.5, x - 15.5) * 8) * 0.5 + 0.5
            : Math.sin((x / N) * Math.PI * 8 + n * 2.2) * 0.5 + 0.5;
          const c = stripe > 0.58 ? mixColor([48, 108, 28], [68, 134, 38], n) : mixColor([118, 178, 52], [156, 204, 72], n);
          set(x, y, c[0], c[1], c[2], 255, 0.48 + stripe * 0.25, 0.64, 0.22, 0, 0.94);
        }
      }
      break;
    }
    case TEX.HAY_SIDE:
    case TEX.HAY_TOP: {
      const isTop = layerId === TEX.HAY_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const band = !isTop && ((y >= 7 && y <= 9) || (y >= 22 && y <= 24));
          const n = fbmTile(isTop ? x : x * 2, isTop ? y : y * 0.5, 8, 1301, 2);
          if (band) {
            set(x, y, 168 + n * 24, 42 + n * 12, 34 + n * 10, 255, 0.82, 0.78, 0.1, 0, 0.88);
          } else {
            const c = mixColor([178, 146, 48], [228, 198, 78], n);
            set(x, y, c[0], c[1], c[2], 255, 0.42 + n * 0.35, 0.86, 0.08, 0, 0.9);
          }
        }
      }
      break;
    }
    case TEX.SPONGE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1307, 3);
          const pore = fbmTile(x, y, 8, 1319, 2) < 0.34;
          const c = pore ? [146, 128, 34] : mixColor([204, 192, 58], [238, 224, 92], n);
          set(x, y, c[0], c[1], c[2], 255, pore ? 0.15 : 0.72, 0.92, 0.04, 0, pore ? 0.65 : 0.98);
        }
      }
      break;
    }
    case TEX.JUKEBOX_TOP:
    case TEX.JUKEBOX_SIDE:
    case TEX.NOTE_BLOCK: {
      const isJukeTop = layerId === TEX.JUKEBOX_TOP;
      const isNote = layerId === TEX.NOTE_BLOCK;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const frame = x < 3 || y < 3 || x >= N - 3 || y >= N - 3;
          const slot = isJukeTop && y >= 14 && y <= 17 && x >= 8 && x <= 23;
          const diamond = !isNote && !isJukeTop && Math.abs(x - 15.5) + Math.abs(y - 15.5) < 4.5;
          const n = fbmTile(x, y, 8, 1327, 2);
          if (slot) {
            set(x, y, 18, 16, 20, 255, 0.1, 0.9, 0.1, 0, 0.5);
          } else if (diamond) {
            set(x, y, 92, 240, 232, 255, 0.85, 0.2, 0.9, 0.25, 1.0);
          } else {
            const base = isNote ? [118, 72, 48] : [108, 62, 40];
            const hi = frame ? 0.72 : 1.0;
            const c = mixColor(base, [154, 96, 62], n);
            set(x, y, c[0] * hi, c[1] * hi, c[2] * hi, 255, frame ? 0.78 : 0.52, 0.76, 0.16, 0, frame ? 0.82 : 0.96);
          }
        }
      }
      break;
    }
    case TEX.ENCHANT_TOP:
    case TEX.ENCHANT_SIDE: {
      const isTop = layerId === TEX.ENCHANT_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1361, 3);
          if (isTop) {
            const cloth = x >= 4 && x < 28 && y >= 4 && y < 28;
            const diamondCorner = (x < 6 || x >= 26) && (y < 6 || y >= 26);
            if (diamondCorner) {
              set(x, y, 88, 242, 236, 255, 0.88, 0.2, 0.9, 0.35, 1.0);
            } else if (cloth) {
              const rune = ((x + y) % 7 === 0) && x > 8 && x < 24 && y > 8 && y < 24;
              const c = rune ? [252, 212, 92] : mixColor([142, 22, 34], [186, 36, 48], n);
              set(x, y, c[0], c[1], c[2], 255, 0.75, 0.65, 0.2, rune ? 0.45 : 0, 0.98);
            } else {
              set(x, y, 24 + n * 24, 18 + n * 18, 38 + n * 30, 255, 0.5, 0.42, 0.55, 0, 0.9);
            }
          } else {
            const clothTrim = y < 8;
            const diamond = y >= 5 && y <= 10 && (x < 5 || x >= 27);
            if (diamond) {
              set(x, y, 88, 242, 236, 255, 0.85, 0.2, 0.9, 0.35, 1.0);
            } else if (clothTrim) {
              set(x, y, 168 + n * 24, 28 + n * 10, 42 + n * 10, 255, 0.76, 0.68, 0.18, 0, 0.95);
            } else {
              set(x, y, 22 + n * 22, 16 + n * 18, 36 + n * 32, 255, 0.48 + n * 0.2, 0.38, 0.55, 0, 0.88);
            }
          }
        }
      }
      break;
    }
    case TEX.BEACON: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
          const base = y >= 25 && x >= 4 && x < 28;
          const d = Math.hypot(x - 15.5, y - 14.5);
          if (border) {
            set(x, y, 168, 232, 240, 255, 0.8, 0.2, 0.85, 0.15, 0.95);
          } else if (base) {
            set(x, y, 36, 28, 52, 255, 0.7, 0.35, 0.6, 0, 0.9);
          } else if (d < 8.5) {
            const glow = 1 - d / 8.5;
            const c = mixColor([68, 224, 236], [238, 255, 255], glow);
            set(x, y, c[0], c[1], c[2], 255, 0.9, 0.12, 0.95, 0.98, 1.0);
          } else {
            set(x, y, 118, 212, 224, 255, 0.5, 0.2, 0.75, 0.28, 0.98);
          }
        }
      }
      break;
    }
    case TEX.NETHERRACK: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 1367, 3);
          const n2 = fbmTile(x, y, 16, 1373, 2);
          const c = mixColor([88, 30, 30], [148, 58, 54], n1 * 0.65 + n2 * 0.35);
          set(x, y, c[0], c[1], c[2], 255, 0.32 + n1 * 0.48, 0.9, 0.08, 0, 0.85);
        }
      }
      break;
    }
    case TEX.SOUL_SAND: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1381, 3);
          const face = ((x % 16 >= 4 && x % 16 <= 6) || (x % 16 >= 10 && x % 16 <= 12)) && (y % 16 >= 5 && y % 16 <= 8);
          const mouth = (x % 16 >= 6 && x % 16 <= 10) && (y % 16 >= 10 && y % 16 <= 13);
          const c = (face || mouth) ? [46, 34, 26] : mixColor([72, 54, 42], [104, 80, 64], n);
          set(x, y, c[0], c[1], c[2], 255, (face || mouth) ? 0.2 : 0.55 + n * 0.2, 0.94, 0.05, 0, (face || mouth) ? 0.62 : 0.92);
        }
      }
      break;
    }
    case TEX.NETHER_BRICK:
      genBrickPattern([[54, 24, 30], [46, 20, 26], [64, 30, 36]], [26, 12, 16], 1399, false, 0.78, 0.16);
      break;
    case TEX.END_STONE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n1 = fbmTile(x, y, 8, 1409, 3);
          const pit = fbmTile(x, y, 8, 1423, 2) < 0.33;
          const c = pit ? [184, 180, 128] : mixColor([218, 218, 158], [242, 244, 192], n1);
          set(x, y, c[0], c[1], c[2], 255, pit ? 0.28 : 0.65 + n1 * 0.2, 0.84, 0.1, 0, pit ? 0.8 : 0.98);
        }
      }
      break;
    }
    case TEX.PURPUR: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const tileEdge = (x % 16 === 0) || (y % 16 === 0);
          const n = fbmTile(x, y, 8, 1427, 2);
          const c = tileEdge ? [118, 78, 124] : mixColor([154, 108, 158], [186, 138, 192], n);
          set(x, y, c[0], c[1], c[2], 255, tileEdge ? 0.3 : 0.68 + n * 0.12, 0.58, 0.24, 0, tileEdge ? 0.76 : 0.98);
        }
      }
      break;
    }
    case TEX.WOOL_WHITE:
    case TEX.WOOL_RED:
    case TEX.WOOL_BLUE:
    case TEX.WOOL_YELLOW:
    case TEX.WOOL_GREEN:
    case TEX.WOOL_BLACK: {
      const woolPal = {
        [TEX.WOOL_WHITE]: [[216, 218, 222], [245, 246, 248]],
        [TEX.WOOL_RED]: [[158, 32, 32], [204, 52, 48]],
        [TEX.WOOL_BLUE]: [[34, 62, 162], [62, 98, 208]],
        [TEX.WOOL_YELLOW]: [[212, 174, 34], [248, 216, 68]],
        [TEX.WOOL_GREEN]: [[48, 118, 42], [78, 158, 64]],
        [TEX.WOOL_BLACK]: [[24, 26, 30], [46, 48, 56]],
      }[layerId];
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const weave = (((x >> 1) + (y >> 1)) & 1) ? 0.14 : -0.06;
          const n = fbmTile(x, y, 8, 1433 + layerId, 3);
          const c = mixColor(woolPal[0], woolPal[1], Math.min(1, Math.max(0, n + weave)));
          set(x, y, c[0], c[1], c[2], 255, 0.5 + n * 0.25, 0.95, 0.03, 0, 0.94);
        }
      }
      break;
    }
    case TEX.BONE_SIDE:
    case TEX.BONE_TOP: {
      const isTop = layerId === TEX.BONE_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 8, 1451, 2);
          if (isTop) {
            const d = Math.hypot(x - 15.5, y - 15.5);
            const ring = Math.abs(d - 10) < 1.5 || Math.abs(d - 5) < 1.5;
            const c = ring ? [184, 178, 158] : mixColor([220, 216, 198], [242, 238, 224], n);
            set(x, y, c[0], c[1], c[2], 255, ring ? 0.38 : 0.65, 0.72, 0.16, 0, ring ? 0.8 : 0.98);
          } else {
            const groove = (x % 8 === 0);
            const c = groove ? [186, 180, 162] : mixColor([222, 218, 200], [244, 240, 226], n);
            set(x, y, c[0], c[1], c[2], 255, groove ? 0.35 : 0.7, 0.7, 0.18, 0, groove ? 0.8 : 0.98);
          }
        }
      }
      break;
    }
    case TEX.PACKED_ICE: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = fbmTile(x, y, 4, 1459, 3);
          const streak = Math.abs(((x + y) % 16) - 8) < 1.4;
          const c = streak ? [196, 228, 252] : mixColor([126, 174, 224], [166, 206, 244], n);
          set(x, y, c[0], c[1], c[2], 255, 0.62 + n * 0.12, 0.14, 0.82, 0, 0.98);
        }
      }
      break;
    }
    default: {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          set(x, y, 180, 180, 180, 255, 0.5, 0.8, 0.1, 0, 1);
        }
      }
    }
  }

  return { albedo, normal: heightToNormal(height, 2.8), pbr };
}

export class TextureAtlas {
  constructor() {
    this.albedoLayers = new Uint8Array(TEX_SIZE * TEX_SIZE * 4 * NUM_TEXTURES);
    this.normalLayers = new Uint8Array(TEX_SIZE * TEX_SIZE * 4 * NUM_TEXTURES);
    this.pbrLayers = new Uint8Array(TEX_SIZE * TEX_SIZE * 4 * NUM_TEXTURES);
    this.tileCanvases = new Array(NUM_TEXTURES);
    this.iconCache = new Map();
    this._generateAll();
  }

  _generateAll() {
    const stride = TEX_SIZE * TEX_SIZE * 4;
    for (let id = 0; id < NUM_TEXTURES; id++) {
      const tile = makeTile(id);
      this.albedoLayers.set(tile.albedo, id * stride);
      this.normalLayers.set(tile.normal, id * stride);
      this.pbrLayers.set(tile.pbr, id * stride);

      // Keep offscreen canvas copy for fast 3D isometric UI icons
      const c = document.createElement('canvas');
      c.width = TEX_SIZE;
      c.height = TEX_SIZE;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(TEX_SIZE, TEX_SIZE);
      img.data.set(tile.albedo);
      ctx.putImageData(img, 0, 0);
      this.tileCanvases[id] = c;
    }
  }

  uploadToGL(gl) {
    const extAniso = gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    const maxAniso = extAniso ? Math.min(16, gl.getParameter(extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;

    const createArrayTex = (data, srgb = false, nearestMag = true) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8,
        TEX_SIZE,
        TEX_SIZE,
        NUM_TEXTURES,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data
      );
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, nearestMag ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (extAniso && maxAniso > 1) {
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      }
      return tex;
    };

    return {
      albedoTex: createArrayTex(this.albedoLayers, true, true),
      normalTex: createArrayTex(this.normalLayers, false, false),
      pbrTex: createArrayTex(this.pbrLayers, false, true),
    };
  }

  // Generate crisp 48x48 isometric 3D block icon or handcrafted tool/item icon
  getIconDataURL(id) {
    if (this.iconCache.has(id)) return this.iconCache.get(id);
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const b = BLOCKS[id];
    const it = ITEMS[id];

    if (b) {
      if (b.id === B.TORCH) {
        // Crisp glowing handheld torch icon
        ctx.fillStyle = '#6b4523';
        ctx.fillRect(20, 17, 8, 25);
        ctx.fillStyle = '#9c6a38';
        ctx.fillRect(21, 18, 4, 23);
        ctx.fillStyle = '#ff8c24';
        ctx.beginPath(); ctx.arc(24, 14, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe875';
        ctx.beginPath(); ctx.arc(24, 13, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(24, 12, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (b.id === B.LANTERN) {
        // Sculpted iron lantern with warm glowing core
        ctx.strokeStyle = '#606a78'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(24, 10, 5, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#3b424d';
        ctx.fillRect(15, 13, 18, 5);
        ctx.fillRect(14, 34, 20, 6);
        ctx.fillStyle = '#ff9d2e';
        ctx.fillRect(17, 18, 14, 16);
        ctx.fillStyle = '#fff099';
        ctx.fillRect(20, 20, 8, 12);
        ctx.strokeStyle = '#3b424d'; ctx.lineWidth = 2.5;
        ctx.strokeRect(16, 18, 16, 16);
      } else if (b.render === RENDER.FENCE) {
        // Classic wooden fence icon (2 vertical posts + 2 horizontal bars)
        ctx.fillStyle = '#7d542c';
        ctx.fillRect(10, 10, 8, 30);
        ctx.fillRect(30, 10, 8, 30);
        ctx.fillRect(6, 16, 36, 5);
        ctx.fillRect(6, 28, 36, 5);
        ctx.fillStyle = '#b4804a';
        ctx.fillRect(11, 11, 5, 28);
        ctx.fillRect(31, 11, 5, 28);
        ctx.fillRect(7, 17, 34, 3);
        ctx.fillRect(7, 29, 34, 3);
      } else if (b.render === RENDER.CROSS || b.render === RENDER.LADDER || b.render === RENDER.CAMPFIRE || b.render === RENDER.DOOR || b.render === RENDER.RAIL || b.id === B.IRON_BARS) {
        ctx.save();
        if (b.tintGrass) ctx.filter = 'sepia(1) saturate(2.5) hue-rotate(55deg) brightness(0.95)';
        ctx.drawImage(this.tileCanvases[b.texSide], 6, 6, 36, 36);
        ctx.restore();
      } else {
        // Draw isometric 3D cube with proper top, left, and right faces + lighting!
        const topCanvas = this.tileCanvases[b.texTop];
        const leftCanvas = this.tileCanvases[b.texFront ?? b.texSide];
        const rightCanvas = this.tileCanvases[b.texSide];

        // Top face
        ctx.save();
        ctx.translate(24, 6);
        ctx.transform(0.86, 0.45, -0.86, 0.45, 0, 0);
        if (b.tintGrass || b.tintFoliage) {
          ctx.filter = 'sepia(0.85) saturate(2.2) hue-rotate(52deg) brightness(0.92)';
        }
        ctx.drawImage(topCanvas, 0, 0, 20, 20);
        ctx.restore();

        // Left face (front)
        ctx.save();
        ctx.translate(6.8, 15);
        ctx.transform(0.86, 0.45, 0, 1.0, 0, 0);
        ctx.filter = b.tintFoliage ? 'sepia(0.85) saturate(2.0) hue-rotate(52deg) brightness(0.75)' : 'brightness(0.84)';
        ctx.drawImage(leftCanvas, 0, 0, 20, 21);
        ctx.restore();

        // Right face
        ctx.save();
        ctx.translate(24, 24);
        ctx.transform(0.86, -0.45, 0, 1.0, 0, 0);
        ctx.filter = b.tintFoliage ? 'sepia(0.85) saturate(2.0) hue-rotate(52deg) brightness(0.62)' : 'brightness(0.66)';
        ctx.drawImage(rightCanvas, 0, 0, 20, 21);
        ctx.restore();

        // Subtle crisp highlight rim
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(24, 6);
        ctx.lineTo(41, 15);
        ctx.lineTo(24, 24);
        ctx.lineTo(7, 15);
        ctx.closePath();
        ctx.stroke();
      }
    } else if (it) {
      this._drawItemIcon(ctx, it);
    }

    const url = c.toDataURL();
    this.iconCache.set(id, url);
    return url;
  }

  _drawItemIcon(ctx, it) {
    ctx.imageSmoothingEnabled = true;
    const handle = () => {
      ctx.strokeStyle = '#6f4824';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(11, 37);
      ctx.lineTo(31, 17);
      ctx.stroke();
      ctx.strokeStyle = '#a87642';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(11, 37);
      ctx.lineTo(31, 17);
      ctx.stroke();
    };

    switch (it.icon) {
      case 'pickaxe': {
        handle();
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(24, 24, 15, -Math.PI * 0.72, -Math.PI * 0.04);
        ctx.stroke();
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(24, 24, 15, -Math.PI * 0.72, -Math.PI * 0.04);
        ctx.stroke();
        break;
      }
      case 'axe': {
        handle();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(22, 10);
        ctx.quadraticCurveTo(38, 8, 39, 25);
        ctx.lineTo(27, 23);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(24, 11);
        ctx.quadraticCurveTo(36, 11, 37, 23);
        ctx.lineTo(28, 21);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'shovel': {
        handle();
        ctx.save();
        ctx.translate(33, 15);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.roundRect(-7, -9, 14, 16, [7, 7, 3, 3]);
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.roundRect(-5, -7, 10, 12, [5, 5, 2, 2]);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'sword': {
        // Guard + pommel + shimmering blade
        ctx.strokeStyle = '#6f4824';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(10, 38);
        ctx.lineTo(18, 30);
        ctx.stroke();
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(14, 24);
        ctx.lineTo(24, 34);
        ctx.stroke();
        ctx.strokeStyle = it.accent;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(20, 28);
        ctx.lineTo(38, 10);
        ctx.stroke();
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(20, 28);
        ctx.lineTo(38, 10);
        ctx.stroke();
        break;
      }
      case 'stick': {
        handle();
        break;
      }
      case 'coal': {
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(14, 16); ctx.lineTo(28, 11); ctx.lineTo(38, 21); ctx.lineTo(33, 35); ctx.lineTo(16, 36); ctx.lineTo(10, 26);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(17, 18); ctx.lineTo(27, 15); ctx.lineTo(31, 22); ctx.lineTo(20, 24);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'ore': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(24, 25, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(21, 22, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(30, 27, 6, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ingot': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(10, 29); ctx.lineTo(18, 16); ctx.lineTo(38, 19); ctx.lineTo(30, 33);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(12, 26); ctx.lineTo(19, 16); ctx.lineTo(36, 18); ctx.lineTo(29, 28);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'diamond': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(24, 8); ctx.lineTo(39, 22); ctx.lineTo(24, 40); ctx.lineTo(9, 22);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(24, 11); ctx.lineTo(34, 22); ctx.lineTo(24, 34); ctx.lineTo(14, 22);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(24, 13); ctx.lineTo(29, 21); ctx.lineTo(24, 23); ctx.lineTo(19, 21);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'crystal': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(26, 7); ctx.lineTo(35, 22); ctx.lineTo(23, 40); ctx.lineTo(13, 25);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(26, 10); ctx.lineTo(31, 22); ctx.lineTo(23, 35); ctx.lineTo(17, 24);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'gem': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.ellipse(24, 25, 13, 10, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(22, 23, 9, 6.5, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a6c8ff';
        ctx.beginPath(); ctx.arc(19, 20, 2.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'powder': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.arc(24, 29, 12, Math.PI, 0); ctx.lineTo(38, 33); ctx.lineTo(10, 33); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(24, 27, 9, Math.PI, 0); ctx.lineTo(35, 31); ctx.lineTo(13, 31); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff9c9c';
        ctx.beginPath(); ctx.arc(21, 22, 2, 0, Math.PI * 2); ctx.arc(28, 25, 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'string': {
        ctx.strokeStyle = it.accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(10, 36); ctx.bezierCurveTo(16, 12, 32, 34, 38, 12); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(10, 36); ctx.bezierCurveTo(16, 12, 32, 34, 38, 12); ctx.stroke();
        break;
      }
      case 'bone': {
        ctx.strokeStyle = it.accent; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(34, 14); ctx.stroke();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(12, 32, 4.5, 0, Math.PI * 2); ctx.arc(16, 36, 4.5, 0, Math.PI * 2);
        ctx.arc(32, 12, 4.5, 0, Math.PI * 2); ctx.arc(36, 16, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = it.color; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(34, 14); ctx.stroke();
        break;
      }
      case 'meat': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.ellipse(24, 25, 15, 11, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.ellipse(24, 25, 12.5, 8.5, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3e8';
        ctx.beginPath(); ctx.ellipse(19, 22, 3.2, 2.2, -0.3, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'melon': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(24, 28, 16, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(24, 28, 12.5, Math.PI * 1.07, Math.PI * 1.93); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#221a1a';
        ctx.beginPath(); ctx.arc(19, 23, 1.4, 0, Math.PI * 2); ctx.arc(24, 20, 1.4, 0, Math.PI * 2); ctx.arc(29, 23, 1.4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'fish': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.moveTo(14, 24); ctx.lineTo(6, 16); ctx.lineTo(8, 24); ctx.lineTo(6, 32); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.ellipse(25, 24, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(32, 22, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111820'; ctx.beginPath(); ctx.arc(32.5, 22, 1.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'scanner': {
        // Handheld glowing cyan Ore Sonar Detector
        ctx.fillStyle = '#263242';
        ctx.beginPath(); ctx.roundRect(12, 12, 24, 28, 6); ctx.fill();
        ctx.strokeStyle = it.accent; ctx.lineWidth = 2.5;
        ctx.strokeRect(13, 13, 22, 26);
        // Antenna
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(29, 12); ctx.lineTo(34, 5); ctx.stroke();
        ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(34, 5, 2.5, 0, Math.PI * 2); ctx.fill();
        // Radar dish screen
        ctx.fillStyle = '#07222b';
        ctx.beginPath(); ctx.arc(24, 24, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = it.color; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(24, 24, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(24, 24); ctx.lineTo(29, 19); ctx.stroke();
        ctx.fillStyle = '#9fffff'; ctx.beginPath(); ctx.arc(27, 21, 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'charge': {
        // Quarry Mining Blasting Charge (3 sticks of dynamite + brass detonator)
        ctx.fillStyle = it.accent;
        ctx.fillRect(11, 16, 8, 22); ctx.fillRect(20, 14, 8, 24); ctx.fillRect(29, 16, 8, 22);
        ctx.fillStyle = '#333b48';
        ctx.fillRect(10, 21, 28, 4); ctx.fillRect(10, 30, 28, 4);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(24, 14); ctx.quadraticCurveTo(26, 7, 33, 9); ctx.stroke();
        ctx.fillStyle = it.color; ctx.beginPath(); ctx.arc(34, 9, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5b8'; ctx.beginPath(); ctx.arc(34, 9, 1.6, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'apple': {
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(20, 26, 10, 0, Math.PI * 2);
        ctx.arc(28, 26, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff8a80';
        ctx.beginPath(); ctx.arc(17, 22, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6f4824'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(24, 17); ctx.lineTo(26, 10); ctx.stroke();
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.ellipse(31, 13, 6, 3, -0.4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'bread': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.ellipse(24, 27, 16, 10, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.ellipse(24, 24, 15, 8, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f5d296'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(16, 21); ctx.lineTo(20, 25); ctx.moveTo(23, 19); ctx.lineTo(27, 23); ctx.moveTo(30, 18); ctx.lineTo(33, 22); ctx.stroke();
        break;
      }
      default: {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(24, 24, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(22, 22, 8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
