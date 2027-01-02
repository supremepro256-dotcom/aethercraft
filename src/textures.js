// ============================================================================
// AETHERCRAFT — Procedural HD PBR Texture Array (Albedo, Normal, Material)
//               + Isometric 3D Block & Tool Icon Generator
// ============================================================================

import { B, BLOCKS, ITEMS, TEX, NUM_TEXTURES, RENDER, isTorchBlock, isAnvilBlock, getBedColorByItemId } from './constants.js';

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

// Compute subtle tangent-space normal map from height buffer (wrapped seamlessly)
function heightToNormal(heightBuf, strength = 1.15, size = TEX_SIZE) {
  const out = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const at = (x, y) => heightBuf[((y + size) & mask) * size + ((x + size) & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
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
      const idx = (y * size + x) * 4;
      out[idx] = clamp(Math.round((nx * 0.5 + 0.5) * 255));
      out[idx + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255));
      out[idx + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255));
      out[idx + 3] = 255;
    }
  }
  return out;
}

// Per-layer procedural builder: authentic 16x16 Minecraft pixel-art textures!
function makeTile(layerId) {
  const N = TEX_SIZE; // 32 internal canvas -> quantized crisply to 16x16 Minecraft texels!
  const albedo = new Uint8Array(N * N * 4);
  const height = new Float32Array(N * N);
  const pbr = new Uint8Array(N * N * 4);

  const set = (x, y, r, g, b, a = 255, h = 0.5, rough = 0.90, spec = 0.04, emissive = 0.0, ao = 1.0) => {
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

  // Authentic 16x16 Minecraft pixel writer (fills exact 2x2 macro-pixel cell)
  const set16 = (gx, gy, r, g, b, a = 255, h = 0.5, rough = 0.92, spec = 0.03, emissive = 0.0, ao = 1.0) => {
    const x0 = gx << 1, y0 = gy << 1;
    set(x0, y0, r, g, b, a, h, rough, spec, emissive, ao);
    set(x0 + 1, y0, r, g, b, a, h, rough, spec, emissive, ao);
    set(x0, y0 + 1, r, g, b, a, h, rough, spec, emissive, ao);
    set(x0 + 1, y0 + 1, r, g, b, a, h, rough, spec, emissive, ao);
  };

  // Authentic Minecraft 16x16 layered stone pixel palette (horizontal rock streaks)
  const genStonePixel16 = (gx, gy, seed = 101, baseCol = [125, 125, 125]) => {
    const band = thash(gx >> 1, gy, seed + 13);
    const streak = thash((gx + ((gy & 1) * 3)) >> 2, gy, seed + 41);
    const fine = thash(gx, gy, seed + 7);
    const v = band * 0.45 + streak * 0.35 + fine * 0.20;
    // Quantize cleanly into 5 classic Minecraft stone shades
    const delta = v < 0.16 ? -24 : v < 0.38 ? -12 : v < 0.68 ? 0 : v < 0.87 ? 12 : 22;
    return {
      r: baseCol[0] + delta,
      g: baseCol[1] + delta,
      b: baseCol[2] + delta,
      h: 0.45 + (delta + 24) * 0.008,
    };
  };

  // Legacy 32x32 helper mapped cleanly onto 16x16 pixels for workbench/furnace/carved stone
  const genStoneBase = (x, y, seed, baseCol = [126, 126, 128]) => genStonePixel16(x >> 1, y >> 1, seed, baseCol);

  // Authentic 16x16 Minecraft Ore Block (classic chunky 2-4px ore clusters embedded in stone!)
  const genOre = (oreCol, glowCol, seed, emissiveAmt = 0.0, specAmt = 0.58) => {
    // 6 deterministic chunky ore pocket centers on the 16x16 grid
    const pockets = [];
    for (let i = 0; i < 6; i++) {
      pockets.push([
        1 + Math.floor(thash(i, 1, seed) * 14),
        1 + Math.floor(thash(i, 2, seed) * 14),
      ]);
    }
    const isOre = (gx, gy) => {
      for (let i = 0; i < pockets.length; i++) {
        const dx = gx - pockets[i][0];
        const dy = gy - pockets[i][1];
        if (dx === 0 && dy === 0) return 2; // bright gem/ore core pixel
        if (Math.abs(dx) + Math.abs(dy) === 1 && thash(gx, gy, seed + i * 17) > 0.38) return 1;
        if (dx === 1 && dy === 1 && thash(gx, gy, seed + 99) > 0.58) return 1;
      }
      return 0;
    };
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        const o = isOre(gx, gy);
        if (o > 0) {
          const bright = o === 2 || thash(gx, gy, seed + 73) > 0.62;
          const c = bright ? glowCol : oreCol;
          set16(gx, gy, c[0], c[1], c[2], 255, bright ? 0.72 : 0.62, 0.32, specAmt, emissiveAmt * (bright ? 1.0 : 0.65), 1.0);
        } else {
          const st = genStonePixel16(gx, gy, 101);
          const nearOre = isOre((gx + 1) & 15, gy) || isOre((gx + 15) & 15, gy) || isOre(gx, (gy + 1) & 15) || isOre(gx, (gy + 15) & 15);
          const rim = nearOre ? 0.86 : 1.0;
          set16(gx, gy, st.r * rim, st.g * rim, st.b * rim, 255, st.h, 0.90, 0.04, 0.0, nearOre ? 0.88 : 0.96);
        }
      }
    }
  };

  // Authentic 16x16 Minecraft Log Bark (chunky vertical bark ridges & classic Birch horizontal dashes!)
  const genLogBark = (dark, mid, light, seed, birch = false) => {
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        if (birch) {
          const baseH = thash(gx, gy, seed);
          const streak = thash(gx >> 2, gy, seed + 55);
          const isKnot = (streak > 0.82 && (gy % 3 !== 1)) || (thash(gx >> 1, gy, seed + 91) > 0.90);
          if (isKnot) {
            const deep = thash(gx, gy, seed + 123) > 0.45;
            const c = deep ? [38, 38, 40] : [76, 74, 70];
            set16(gx, gy, c[0], c[1], c[2], 255, 0.35, 0.94, 0.02, 0, 0.82);
          } else {
            const c = baseH < 0.25 ? [214, 210, 200] : baseH < 0.72 ? [232, 229, 220] : [244, 242, 236];
            set16(gx, gy, c[0], c[1], c[2], 255, 0.58, 0.88, 0.03, 0, 0.98);
          }
        } else {
          // Iconic chunky vertical pixelated bark grooves
          const colBase = ((gx + ((gy >> 2) & 1)) % 4);
          const h = thash(gx, gy >> 1, seed);
          const fine = thash(gx, gy, seed + 31);
          const t = (colBase === 0 || (colBase === 2 && h < 0.42)) ? 0.0
            : (colBase === 1 && fine > 0.45) || fine > 0.76 ? 1.0 : 0.5;
          const c = t < 0.25 ? dark : t > 0.75 ? light : mid;
          const jitter = (fine - 0.5) * 14;
          set16(gx, gy, c[0] + jitter, c[1] + jitter, c[2] + jitter, 255, 0.35 + t * 0.35, 0.92, 0.02, 0, 0.82 + t * 0.18);
        }
      }
    }
  };

  // Authentic 16x16 Minecraft Leaves (crunchy pixel leaf clusters with crisp 1-pixel gaps!)
  const genLeaves = (cDark, cMid, cBright, seed, blossom = false) => {
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        const h1 = thash(gx, gy, seed);
        const h2 = thash((gx + 1) >> 1, (gy + 1) >> 1, seed + 41);
        // Classic Minecraft airy foliage cutouts (~20% crisp square holes)
        const hole = (h1 < 0.22 && h2 < 0.75) || (h1 < 0.14);
        if (hole) {
          set16(gx, gy, cDark[0], cDark[1], cDark[2], 0, 0.2, 0.92, 0.02, 0, 0.7);
        } else {
          const v = h1 * 0.65 + h2 * 0.35;
          let c = v < 0.44 ? cDark : v < 0.76 ? cMid : cBright;
          if (blossom && h1 > 0.82) c = [255, 228, 240];
          const j = (thash(gx, gy, seed + 77) - 0.5) * 14;
          set16(gx, gy, c[0] + j, c[1] + j, c[2] + j, 255, 0.42 + v * 0.3, 0.90, 0.02, 0, 0.80 + v * 0.20);
        }
      }
    }
  };

  // Authentic 16x16 Minecraft Bricks / Stone Bricks (crisp 1-pixel mortar + textured brick faces!)
  const genBrickPattern = (brickCols, mortarCol, seed, mossy = false, rough = 0.88, spec = 0.05) => {
    for (let gy = 0; gy < 16; gy++) {
      const row = gy >> 2; // 4 rows of 4px tall bricks
      const offset = (row & 1) ? 4 : 0;
      const ly = gy & 3;
      for (let gx = 0; gx < 16; gx++) {
        const bx = (gx + offset) & 7;
        const brickIdx = (((gx + offset) >> 3) + row * 3) & 3;
        const isMortar = ly === 3 || bx === 7;
        const h = thash(gx, gy, seed);
        const mossH = mossy ? thash(gx >> 1, gy >> 1, seed + 77) * 0.6 + h * 0.4 : 0;
        if (mossy && mossH > 0.66) {
          const mc = mossH > 0.80 ? [102, 146, 62] : [68, 108, 48];
          set16(gx, gy, mc[0], mc[1], mc[2], 255, 0.58, 0.94, 0.02, 0, 0.92);
        } else if (isMortar) {
          const j = (h - 0.5) * 10;
          set16(gx, gy, mortarCol[0] + j, mortarCol[1] + j, mortarCol[2] + j, 255, 0.25, 0.95, 0.02, 0, 0.72);
        } else {
          const bevel = (ly === 0 || bx === 0) ? 10 : (ly === 2 || bx === 6) ? -8 : 0;
          const bc = brickCols[brickIdx % brickCols.length];
          const grain = (h - 0.5) * 20;
          set16(gx, gy, bc[0] + grain + bevel, bc[1] + grain + bevel, bc[2] + grain + bevel, 255, 0.58 + (bevel > 0 ? 0.08 : 0), rough, spec, 0, 0.96);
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
      // Iconic blocky 16x16 Minecraft tall grass tuft!
      const blades = [
        [1, 8, 0], [3, 12, 1], [5, 10, -1], [7, 14, 0], [9, 11, 1], [11, 13, -1], [13, 9, 0], [14, 7, -1],
      ];
      for (const [bx, bh, lean] of blades) {
        for (let i = 0; i < bh; i++) {
          const gy = 15 - i;
          const gx = Math.max(0, Math.min(15, bx + Math.round(lean * (i / bh) * 1.4)));
          const t = i / bh;
          const v = 132 + Math.floor(t * 86);
          set16(gx, gy, v * 0.90, v, v * 0.84, 255, 0.5, 0.94, 0.02, 0, 0.82 + t * 0.18);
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
      // Authentic 16x16 Minecraft speckled grass top (greyscale-neutral for vibrant biome tint!)
      const shades = [138, 152, 166, 178, 192, 206, 126, 218];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 19);
          const clump = thash(gx >> 1, gy >> 1, 11);
          const idx = Math.min(shades.length - 1, Math.floor((h * 0.72 + clump * 0.28) * shades.length));
          const v = shades[idx];
          set16(gx, gy, v * 0.94, v, v * 0.90, 255, 0.44 + h * 0.16, 0.94, 0.02, 0, 0.88 + h * 0.12);
        }
      }
      break;
    }
    case TEX.GRASS_SIDE: {
      // Iconic Minecraft 16x16 hanging pixelated grass fringe over coarse dirt!
      const fringe = [3, 4, 3, 2, 4, 5, 3, 2, 3, 4, 5, 3, 2, 4, 3, 4];
      const dirtPal = [[134, 96, 67], [118, 82, 54], [148, 108, 74], [98, 67, 44], [126, 89, 60]];
      const grassPal = [[102, 166, 60], [122, 186, 74], [86, 146, 50], [136, 196, 84]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const over = fringe[gx];
          const h = thash(gx, gy, 43);
          if (gy < over) {
            const c = grassPal[Math.floor(h * grassPal.length) % grassPal.length];
            const lip = gy === over - 1 ? 0.86 : 1.0;
            set16(gx, gy, c[0] * lip, c[1] * lip, c[2] * lip, 255, 0.62, 0.93, 0.02, 0, lip);
          } else {
            const pebble = thash(gx, gy, 51) > 0.91;
            const c = pebble ? [138, 134, 128] : dirtPal[Math.floor(h * dirtPal.length) % dirtPal.length];
            const shad = gy === over ? 0.82 : 1.0;
            set16(gx, gy, c[0] * shad, c[1] * shad, c[2] * shad, 255, pebble ? 0.58 : 0.45, 0.95, 0.02, 0, shad);
          }
        }
      }
      break;
    }
    case TEX.DIRT: {
      // Iconic coarse 16x16 Minecraft Dirt with earthy brown pixel clods & grey stone flecks
      const dirtPal = [[134, 96, 67], [118, 82, 54], [148, 108, 74], [98, 67, 44], [126, 89, 60], [108, 74, 49]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 67);
          const pebble = thash(gx, gy, 71) > 0.90;
          const c = pebble ? [140, 136, 130] : dirtPal[Math.floor(h * dirtPal.length) % dirtPal.length];
          set16(gx, gy, c[0], c[1], c[2], 255, pebble ? 0.60 : 0.44 + h * 0.14, 0.95, 0.02, 0, 0.90 + h * 0.10);
        }
      }
      break;
    }
    case TEX.STONE: {
      // Authentic 16x16 Minecraft horizontal-streaked grey stone
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const s = genStonePixel16(gx, gy, 101, [126, 126, 126]);
          set16(gx, gy, s.r, s.g, s.b, 255, s.h, 0.90, 0.04, 0, 0.95);
        }
      }
      break;
    }
    case TEX.COBBLESTONE: {
      // Iconic 16x16 Minecraft chunky cobblestone with crisp 1px dark mortar & bright highlights!
      const pts = [
        [2, 2, 136], [7, 2, 118], [13, 2, 130],
        [1, 6, 114], [6, 6, 142], [11, 6, 122], [15, 6, 132],
        [3, 10, 138], [9, 10, 116], [14, 10, 128],
        [1, 14, 124], [6, 14, 112], [11, 14, 140], [15, 14, 120],
      ];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          let d1 = 999, d2 = 999, col = 124, bestX = 0, bestY = 0;
          for (const [px, py, pc] of pts) {
            let dx = gx - px; if (dx > 8) dx -= 16; if (dx < -8) dx += 16;
            let dy = gy - py; if (dy > 8) dy -= 16; if (dy < -8) dy += 16;
            const d = Math.abs(dx) * 0.85 + Math.abs(dy) * 1.05;
            if (d < d1) { d2 = d1; d1 = d; col = pc; bestX = dx; bestY = dy; } else if (d < d2) { d2 = d; }
          }
          const edge = d2 - d1;
          const h = thash(gx, gy, 211);
          if (edge < 0.72) {
            const mv = 66 + Math.floor(h * 18);
            set16(gx, gy, mv, mv, mv, 255, 0.22, 0.95, 0.02, 0, 0.68);
          } else {
            const hi = (bestY <= -0.5 || bestX <= -0.5) ? 16 : (bestY >= 1.0 ? -12 : 0);
            const v = col + hi + Math.floor((h - 0.5) * 18);
            set16(gx, gy, v, v, v, 255, 0.56 + (hi > 0 ? 0.10 : 0), 0.92, 0.03, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.SAND: {
      // Authentic coarse, chunky 16x16 pixelated Minecraft Sand (bold grainy contrast that never washes out in noon sun!)
      const sandPal = [
        [152, 132, 86],  // bold dark coarse pebble grain
        [176, 156, 108], // warm ochre shadow grain
        [198, 181, 130], // classic Minecraft sand midtone
        [214, 199, 148], // warm light sand grain
        [228, 216, 166], // bright pale quartz grain
        [238, 229, 184], // crisp sunlit quartz speck
      ];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h1 = thash(gx, gy, 301);
          const h2 = thash((gx + (gy & 1)) >> 1, gy, 307);
          const v = h1 * 0.78 + h2 * 0.22;
          let idx;
          if (v < 0.16) idx = 0;
          else if (v < 0.36) idx = 1;
          else if (v < 0.60) idx = 2;
          else if (v < 0.80) idx = 3;
          else if (v < 0.93) idx = 4;
          else idx = 5;
          const c = sandPal[idx];
          set16(gx, gy, c[0], c[1], c[2], 255, 0.44 + idx * 0.035, 0.96, 0.02, 0, 0.90 + idx * 0.02);
        }
      }
      break;
    }
    case TEX.RED_SAND: {
      // Authentic coarse 16x16 pixelated Minecraft Red Sand
      const redPal = [
        [136, 60, 16],
        [162, 78, 22],
        [184, 96, 30],
        [202, 110, 38],
        [218, 128, 52],
        [232, 146, 68],
      ];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h1 = thash(gx, gy, 313);
          const h2 = thash((gx + (gy & 1)) >> 1, gy, 317);
          const v = h1 * 0.78 + h2 * 0.22;
          const idx = v < 0.16 ? 0 : v < 0.36 ? 1 : v < 0.60 ? 2 : v < 0.80 ? 3 : v < 0.93 ? 4 : 5;
          const c = redPal[idx];
          set16(gx, gy, c[0], c[1], c[2], 255, 0.44 + idx * 0.035, 0.96, 0.02, 0, 0.90 + idx * 0.02);
        }
      }
      break;
    }
    case TEX.SANDSTONE_TOP: {
      const ssPal = [[206, 191, 142], [220, 207, 160], [232, 221, 178], [194, 178, 129]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const border = gx === 0 || gy === 0 || gx === 15 || gy === 15;
          const h = thash(gx, gy, 331);
          const c = border ? [196, 180, 132] : ssPal[Math.floor(h * ssPal.length) % ssPal.length];
          set16(gx, gy, c[0], c[1], c[2], 255, border ? 0.56 : 0.48 + h * 0.08, 0.92, 0.03, 0, 0.96);
        }
      }
      break;
    }
    case TEX.SANDSTONE_SIDE: {
      // Iconic Minecraft Sandstone side: smooth upper cap + dark recess line + coarse speckled strata
      const sandPal = [[194, 178, 129], [212, 198, 150], [224, 212, 166], [236, 226, 184]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 347);
          if (gy < 3) {
            const c = gy === 0 ? [232, 222, 178] : [220, 208, 162];
            set16(gx, gy, c[0] + (h - 0.5) * 10, c[1] + (h - 0.5) * 10, c[2] + (h - 0.5) * 8, 255, 0.62, 0.90, 0.03, 0, 0.98);
          } else if (gy === 3) {
            const c = (gx % 4 === 0) ? [172, 155, 108] : [188, 172, 124];
            set16(gx, gy, c[0], c[1], c[2], 255, 0.34, 0.94, 0.02, 0, 0.82);
          } else {
            const band = (gy === 8 || gy === 12) ? -10 : 0;
            const c = sandPal[Math.floor(h * sandPal.length) % sandPal.length];
            set16(gx, gy, c[0] + band, c[1] + band, c[2] + band, 255, 0.48 + h * 0.1, 0.94, 0.02, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.SANDSTONE_BRICKS:
      genBrickPattern([[218, 204, 156], [228, 214, 166], [208, 192, 144]], [162, 146, 104], 353, false, 0.90, 0.04);
      break;
    case TEX.WATER: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 389);
          const c = mixColor([36, 108, 198], [68, 148, 232], h * 0.6 + ((gx + gy) & 1) * 0.25);
          set16(gx, gy, c[0], c[1], c[2], 205, 0.45 + h * 0.15, 0.08, 0.92, 0, 1);
        }
      }
      break;
    }
    case TEX.OAK_LOG_SIDE:
      genLogBark([76, 54, 32], [108, 80, 48], [134, 102, 64], 401);
      break;
    case TEX.SPRUCE_LOG_SIDE:
      genLogBark([46, 31, 20], [68, 48, 32], [90, 64, 42], 409);
      break;
    case TEX.BIRCH_LOG_SIDE:
      genLogBark([40, 42, 44], [218, 214, 204], [244, 242, 236], 419, true);
      break;
    case TEX.SAKURA_LOG_SIDE:
      genLogBark([62, 34, 42], [96, 56, 64], [126, 78, 86], 421);
      break;
    case TEX.JUNGLE_LOG_SIDE:
      genLogBark([68, 56, 34], [100, 82, 50], [124, 106, 64], 431);
      break;
    case TEX.OAK_LOG_TOP: {
      // Iconic 16x16 Minecraft Log End: 1px dark bark border + concentric blocky growth rings
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const d = Math.max(Math.abs(gx - 7.5), Math.abs(gy - 7.5));
          const h = thash(gx, gy, 439);
          if (d > 6.6) {
            const c = h > 0.5 ? [98, 72, 42] : [76, 54, 32];
            set16(gx, gy, c[0], c[1], c[2], 255, 0.62, 0.92, 0.02, 0, 0.86);
          } else {
            const ring = (Math.floor(d) & 1) === 0;
            const c = ring ? [184, 152, 102] : [156, 122, 78];
            const j = (h - 0.5) * 14;
            set16(gx, gy, c[0] + j, c[1] + j, c[2] + j, 255, 0.52, 0.88, 0.03, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.OAK_LEAVES:
      genLeaves([118, 134, 110], [168, 186, 154], [218, 234, 200], 449); // Neutral bright for biome tint
      break;
    case TEX.BIRCH_LEAVES:
      genLeaves([124, 146, 112], [176, 198, 158], [226, 244, 204], 457);
      break;
    case TEX.SPRUCE_LEAVES:
      genLeaves([32, 66, 48], [52, 96, 68], [76, 128, 92], 461);
      break;
    case TEX.SAKURA_LEAVES:
      genLeaves([198, 106, 142], [238, 152, 186], [255, 206, 226], 467, true);
      break;
    case TEX.AUTUMN_LEAVES:
      genLeaves([152, 48, 26], [214, 102, 34], [248, 182, 54], 479);
      break;
    case TEX.JUNGLE_LEAVES:
      genLeaves([28, 94, 40], [54, 144, 56], [94, 188, 76], 487);
      break;
    case TEX.OAK_PLANKS: {
      // Iconic 16x16 Minecraft Oak Planks: 4 exact 4px boards + crisp dark seams + staggered joints!
      const joints = [3, 11, 7, 14];
      const plankTints = [0, 6, -6, 3];
      for (let gy = 0; gy < 16; gy++) {
        const board = gy >> 2;
        const ly = gy & 3;
        const jx = joints[board];
        const pt = plankTints[board];
        for (let gx = 0; gx < 16; gx++) {
          const isSeam = ly === 3 || gx === jx;
          const h = thash(gx, gy, 503);
          const streak = thash(gx >> 1, gy, 509);
          if (isSeam) {
            set16(gx, gy, 104 + (h - 0.5) * 10, 76 + (h - 0.5) * 8, 44 + (h - 0.5) * 6, 255, 0.28, 0.94, 0.02, 0, 0.74);
          } else {
            const bevel = ly === 0 ? 12 : ly === 2 ? -8 : 0;
            const c = streak < 0.35 ? [146, 114, 66] : streak < 0.75 ? [164, 132, 78] : [182, 146, 90];
            const j = (h - 0.5) * 12;
            set16(gx, gy, c[0] + pt + bevel + j, c[1] + pt + bevel + j, c[2] + pt * 0.7 + bevel + j, 255, 0.56, 0.86, 0.04, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.SNOW_TOP: {
      const snowPal = [[234, 244, 248], [244, 250, 254], [224, 238, 244], [250, 254, 255]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 521);
          const c = snowPal[Math.floor(h * snowPal.length) % snowPal.length];
          set16(gx, gy, c[0], c[1], c[2], 255, 0.54 + h * 0.08, 0.88, 0.06, 0, 0.98);
        }
      }
      break;
    }
    case TEX.SNOW_SIDE: {
      const fringe = [4, 5, 4, 3, 5, 6, 4, 3, 4, 5, 6, 4, 3, 5, 4, 5];
      const dirtPal = [[134, 96, 67], [118, 82, 54], [148, 108, 74], [98, 67, 44]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const over = fringe[gx];
          const h = thash(gx, gy, 547);
          if (gy < over) {
            const c = gy === over - 1 ? [216, 232, 242] : (h > 0.5 ? [244, 250, 255] : [232, 244, 250]);
            set16(gx, gy, c[0], c[1], c[2], 255, 0.64, 0.88, 0.06, 0, 0.98);
          } else {
            const c = dirtPal[Math.floor(h * dirtPal.length) % dirtPal.length];
            const sh = gy === over ? 0.82 : 1.0;
            set16(gx, gy, c[0] * sh, c[1] * sh, c[2] * sh, 255, 0.45, 0.95, 0.02, 0, sh);
          }
        }
      }
      break;
    }
    case TEX.ICE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 557);
          const streak = ((gx + gy) % 8 === 2) && gx > 1 && gx < 14;
          const c = streak ? [210, 242, 255] : (h > 0.5 ? [144, 202, 246] : [126, 188, 238]);
          set16(gx, gy, c[0], c[1], c[2], 205, 0.52, 0.14, 0.80, 0, 1);
        }
      }
      break;
    }
    case TEX.BEDROCK: {
      // Iconic ultra-high-contrast 16x16 Minecraft Bedrock mosaic
      const brPal = [22, 36, 54, 78, 108, 134, 42, 28];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 563);
          const c = brPal[Math.floor(h * brPal.length) % brPal.length];
          set16(gx, gy, c, c, c + 2, 255, 0.35 + h * 0.4, 0.95, 0.04, 0, 0.78 + h * 0.22);
        }
      }
      break;
    }
    case TEX.GRAVEL: {
      // Iconic crunchy 16x16 Minecraft Gravel pebbles
      const grPal = [[88, 85, 84], [112, 109, 106], [134, 130, 126], [156, 152, 148], [174, 170, 164], [128, 118, 110]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 577);
          const c = grPal[Math.floor(h * grPal.length) % grPal.length];
          set16(gx, gy, c[0], c[1], c[2], 255, 0.4 + h * 0.28, 0.95, 0.02, 0, 0.86 + h * 0.14);
        }
      }
      break;
    }
    case TEX.CLAY: {
      const clPal = [[150, 158, 172], [160, 168, 182], [170, 178, 192], [142, 150, 164]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 593);
          const c = clPal[Math.floor(h * clPal.length) % clPal.length];
          set16(gx, gy, c[0], c[1], c[2], 255, 0.50, 0.90, 0.04, 0, 0.96);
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
    case TEX.DOOR_TOP: {
      // Authentic Minecraft Oak Door Upper Half: timber frame + 4-pane window grid + iron handle
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const border = x < 4 || x >= N - 4 || y < 4 || y >= N - 4;
          const mullion = (Math.abs(x - 15.5) < 2.1 || Math.abs(y - 13.5) < 2.1) && y < 24;
          const lowerBar = y >= 24;
          const inWindow = !border && !lowerBar && !mullion;
          if (inWindow) {
            // See-through airy window opening (with subtle corner frame glints)
            set(x, y, 180, 215, 232, 0, 0.3, 0.2, 0.4, 0, 1);
          } else {
            const grain = Math.sin(x * 0.8 + y * 0.15) * 0.15 + fbmTile(x, y, 8, 1501, 2) * 0.35;
            const c = mixColor([118, 78, 42], [164, 114, 64], grain + 0.35);
            const handle = x >= 24 && x <= 27 && y >= 26 && y <= 30;
            if (handle) set(x, y, 54, 58, 66, 255, 0.85, 0.32, 0.72, 0, 1);
            else set(x, y, c[0], c[1], c[2], 255, border ? 0.72 : 0.56, 0.84, 0.08, 0, border ? 0.96 : 0.86);
          }
        }
      }
      break;
    }
    case TEX.FARMLAND_TOP: {
      // Unmistakable dark, moist tilled soil with crisp deep plow furrows (contrasts clearly against untilled earth!)
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const row = y % 8;
          const deepTrench = row < 3;
          const ridgeHighlight = row === 4 || row === 5;
          const n = fbmTile(x, y, 8, 1511, 2);
          const c = deepTrench
            ? mixColor([34, 20, 11], [48, 28, 16], n)
            : ridgeHighlight
              ? mixColor([78, 48, 26], [96, 60, 34], n)
              : mixColor([58, 35, 19], [74, 46, 25], n);
          set(x, y, c[0], c[1], c[2], 255, deepTrench ? 0.18 : 0.78, 0.84, 0.08, 0, deepTrench ? 0.65 : 0.98);
        }
      }
      break;
    }
    case TEX.CROP_WHEAT: {
      // Golden ripe wheat stalks with heavy grain heads
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const stemX = [4, 9, 14, 19, 24, 28];
          let hit = 0;
          for (let i = 0; i < stemX.length; i++) {
            const sx = stemX[i] + Math.round(Math.sin(y * 0.16 + i) * 1.4);
            const hTop = 4 + (i % 3) * 3;
            if (y >= hTop && Math.abs(x - sx) <= (y < hTop + 9 ? 1.6 : 1.0)) {
              hit = y < hTop + 10 ? 2 : 1;
              break;
            }
          }
          if (hit === 2) {
            const c = mixColor([218, 178, 56], [248, 220, 102], thash(x, y, 1521));
            set(x, y, c[0], c[1], c[2], 255, 0.7, 0.85, 0.06, 0, 1);
          } else if (hit === 1) {
            const c = mixColor([118, 134, 46], [178, 158, 58], y / N);
            set(x, y, c[0], c[1], c[2], 255, 0.5, 0.88, 0.04, 0, 0.95);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.CROP_CARROT: {
      // Bright feathery green carrot tops + emerging orange carrot roots at base
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let drawn = false;
          for (const cx of [7, 16, 25]) {
            // Orange carrot root peeking out at bottom
            if (y >= 24 && Math.abs(x - cx) <= 2.4 - (y - 24) * 0.18) {
              const c = mixColor([228, 106, 24], [250, 148, 42], thash(x, y, 1531));
              set(x, y, c[0], c[1], c[2], 255, 0.7, 0.82, 0.08, 0, 1);
              drawn = true; break;
            }
            // Leafy feathery fronds
            if (y >= 10 && y < 25) {
              const spread = (25 - y) * 0.42;
              const dx = Math.abs(x - cx);
              if (dx <= spread && ((x + y) % 3 !== 0 || dx < 1.5)) {
                const c = mixColor([48, 138, 38], [92, 186, 56], thash(x, y, 1537));
                set(x, y, c[0], c[1], c[2], 255, 0.6, 0.88, 0.04, 0, 1);
                drawn = true; break;
              }
            }
          }
          if (!drawn) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
        }
      }
      break;
    }
    case TEX.CROP_POTATO: {
      // Bushy green potato plants with tiny golden potatoes at base & pale blossoms
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let drawn = false;
          for (const cx of [8, 18, 25]) {
            if (y >= 24 && Math.hypot(x - cx, y - 27.5) <= 3.1) {
              const c = mixColor([188, 144, 72], [224, 182, 104], thash(x, y, 1543));
              set(x, y, c[0], c[1], c[2], 255, 0.68, 0.86, 0.05, 0, 1);
              drawn = true; break;
            }
            if (y >= 11 && y <= 25 && Math.hypot((x - cx) * 0.85, y - 18) < 5.6 && thash(x, y, 1549) > 0.24) {
              const isFlower = y < 15 && thash(x, y, 1553) > 0.86;
              const c = isFlower ? [246, 240, 194] : mixColor([44, 128, 36], [84, 168, 52], thash(x, y, 1559));
              set(x, y, c[0], c[1], c[2], 255, 0.6, 0.88, 0.04, 0, 1);
              drawn = true; break;
            }
          }
          if (!drawn) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
        }
      }
      break;
    }
    case TEX.CROP_BEETROOT: {
      // Lush dark green leaves with ruby-crimson beetroot bulbs at soil line
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let drawn = false;
          for (const cx of [7, 16, 25]) {
            if (y >= 22 && Math.hypot(x - cx, y - 26.5) <= 3.6) {
              const c = mixColor([154, 24, 52], [208, 48, 78], thash(x, y, 1567));
              set(x, y, c[0], c[1], c[2], 255, 0.72, 0.80, 0.10, 0, 1);
              drawn = true; break;
            }
            if (y >= 10 && y < 23 && Math.abs(x - cx) <= 4.5 && ((x - cx) * (x - cx) + (y - 16) * (y - 16) < 34)) {
              const isVein = Math.abs(x - cx) < 1.2;
              const c = isVein ? [168, 48, 66] : mixColor([42, 130, 44], [76, 174, 62], thash(x, y, 1571));
              set(x, y, c[0], c[1], c[2], 255, 0.6, 0.88, 0.04, 0, 1);
              drawn = true; break;
            }
          }
          if (!drawn) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
        }
      }
      break;
    }
    case TEX.CROP_RICE: {
      // Lush terraced rice paddy stalks with graceful drooping cream-gold panicles
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let hit = 0;
          for (let i = 0; i < 6; i++) {
            const bx = 4 + i * 5;
            const bend = y < 14 ? Math.round((14 - y) * 0.32 * (i % 2 === 0 ? 1 : -1)) : 0;
            const sx = bx + bend;
            if (y >= 3 && Math.abs(x - sx) <= (y < 12 ? 1.5 : 1.0)) {
              hit = y < 12 ? 2 : 1;
              break;
            }
          }
          if (hit === 2) {
            const c = mixColor([228, 222, 156], [248, 244, 198], thash(x, y, 1583));
            set(x, y, c[0], c[1], c[2], 255, 0.72, 0.84, 0.06, 0, 1);
          } else if (hit === 1) {
            const c = mixColor([64, 152, 52], [116, 192, 68], 1 - y / N);
            set(x, y, c[0], c[1], c[2], 255, 0.56, 0.88, 0.04, 0, 0.96);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.SUGARCANE: {
      // Segmented bright emerald sugarcane reeds
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let drawn = false;
          for (const sx of [6, 14, 21, 27]) {
            if (Math.abs(x - sx) <= 1.7) {
              const node = (y % 8 === 0);
              const c = node ? [174, 224, 118] : mixColor([98, 174, 58], [134, 206, 78], thash(x, y, 1597));
              set(x, y, c[0], c[1], c[2], 255, node ? 0.75 : 0.6, 0.82, 0.06, 0, 1);
              drawn = true; break;
            }
          }
          if (!drawn) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
        }
      }
      break;
    }
    case TEX.DEAD_BUSH: {
      // Dry branching desert scrub twigs
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = x - 16;
          const trunk = y >= 22 && Math.abs(dx) <= 1.6;
          const b1 = y >= 10 && y < 24 && Math.abs(dx + (24 - y) * 0.7) <= 1.3;
          const b2 = y >= 8 && y < 23 && Math.abs(dx - (23 - y) * 0.65) <= 1.3;
          const b3 = y >= 6 && y < 18 && Math.abs(dx + (18 - y) * 0.25) <= 1.2;
          const b4 = y >= 12 && y < 20 && Math.abs(dx - 5 + (20 - y) * 0.4) <= 1.1;
          if (trunk || b1 || b2 || b3 || b4) {
            const c = mixColor([118, 80, 44], [156, 112, 62], thash(x, y, 1601));
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.94, 0.03, 0, 1);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.LILY_PAD: {
      // Round notched emerald floating lily pad with tiny lotus blossom
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = x - 15.5, dy = y - 15.5;
          const dist = Math.hypot(dx, dy);
          const notch = dx > 2 && Math.abs(dy) < dx * 0.42;
          if (dist < 13.5 && !notch) {
            const lotus = Math.hypot(dx + 3, dy + 2) < 3.2;
            const vein = Math.abs(Math.sin(Math.atan2(dy, dx) * 5)) < 0.14;
            const c = lotus ? [246, 152, 198] : (vein ? [68, 154, 62] : mixColor([36, 108, 42], [58, 140, 56], thash(x, y, 1607)));
            set(x, y, c[0], c[1], c[2], 255, lotus ? 0.8 : 0.55, 0.78, 0.12, 0, 1);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.SWAMP_WART: {
      // Mystical glowing crimson-violet Witch Wart clusters
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          let hit = 0;
          for (const [cx, cy, r] of [[8, 15, 4.2], [16, 11, 4.8], [24, 16, 4.0], [12, 22, 2.0], [20, 22, 2.0]]) {
            if (Math.hypot(x - cx, y - cy) <= r) { hit = 2; break; }
            if (y >= cy && y <= 31 && Math.abs(x - cx) <= 1.5) { hit = 1; break; }
          }
          if (hit === 2) {
            const c = mixColor([162, 26, 78], [232, 68, 134], thash(x, y, 1613));
            set(x, y, c[0], c[1], c[2], 255, 0.75, 0.55, 0.25, 0.48, 1);
          } else if (hit === 1) {
            set(x, y, 96, 28, 54, 255, 0.5, 0.84, 0.08, 0.12, 0.95);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.RED_MUSHROOM: {
      // Classic spotted red toadstool mushroom
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const dx = x - 15.5;
          const cap = y >= 10 && y <= 21 && (dx * dx) / 76 + ((y - 20) * (y - 20)) / 92 <= 1.0;
          const stem = y >= 20 && y <= 31 && Math.abs(dx) <= 3.2;
          if (cap) {
            const spot = Math.hypot(dx + 4, y - 15) < 2.2 || Math.hypot(dx - 4.5, y - 16) < 2.0 || Math.hypot(dx, y - 12.5) < 1.9;
            const c = spot ? [246, 240, 232] : mixColor([188, 32, 32], [226, 52, 46], thash(x, y, 1621));
            set(x, y, c[0], c[1], c[2], 255, 0.74, 0.76, 0.12, 0, 1);
          } else if (stem) {
            const c = mixColor([208, 198, 178], [234, 226, 210], thash(x, y, 1627));
            set(x, y, c[0], c[1], c[2], 255, 0.58, 0.86, 0.06, 0, 0.96);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.BREWING_STAND: {
      // Stone plinth + golden blaze alchemy rod + glowing teal/magenta potion flasks
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const base = y >= 27 && x >= 4 && x <= 27;
          const rod = x >= 14 && x <= 17 && y >= 5 && y <= 27;
          const arm = y >= 11 && y <= 14 && x >= 6 && x <= 25;
          const flaskL = Math.hypot(x - 8, y - 22) <= 4.0;
          const flaskR = Math.hypot(x - 23, y - 22) <= 4.0;
          if (flaskL) {
            set(x, y, 86, 228, 248, 255, 0.8, 0.18, 0.72, 0.65, 1);
          } else if (flaskR) {
            set(x, y, 224, 88, 242, 255, 0.8, 0.18, 0.72, 0.65, 1);
          } else if (rod || arm) {
            const c = mixColor([228, 168, 36], [255, 218, 82], thash(x, y, 1637));
            set(x, y, c[0], c[1], c[2], 255, 0.85, 0.25, 0.82, 0.35, 1);
          } else if (base) {
            const c = mixColor([82, 86, 94], [116, 120, 128], thash(x, y, 1641));
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.85, 0.14, 0, 0.95);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.CAULDRON_SIDE:
    case TEX.CAULDRON_TOP: {
      const isTop = layerId === TEX.CAULDRON_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (isTop) {
            const rim = x < 4 || x >= N - 4 || y < 4 || y >= N - 4;
            if (rim) {
              set(x, y, 52, 56, 66, 255, 0.7, 0.42, 0.65, 0, 0.96);
            } else {
              const swirl = Math.sin((x - 16) * 0.45 + (y - 16) * 0.35) * 0.5 + 0.5;
              const c = mixColor([36, 198, 122], [116, 248, 172], swirl);
              set(x, y, c[0], c[1], c[2], 255, 0.45, 0.18, 0.75, 0.78, 1);
            }
          } else {
            const band = y < 5 || (y >= 14 && y <= 17);
            const n = thash(x, y, 1657);
            const c = band ? mixColor([64, 68, 78], [86, 92, 104], n) : mixColor([38, 42, 50], [56, 60, 70], n);
            set(x, y, c[0], c[1], c[2], 255, band ? 0.72 : 0.52, 0.44, 0.62, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.SWAMP_LOG_SIDE: {
      // Dark gnarled mossy swamp cypress bark
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const ridge = Math.sin(x * 0.85 + Math.sin(y * 0.25) * 1.2) * 0.5 + 0.5;
          const moss = fbmTile(x, y, 6, 1663, 2) > 0.64;
          const c = moss ? mixColor([46, 88, 44], [74, 124, 58], ridge) : mixColor([54, 44, 34], [86, 70, 52], ridge);
          set(x, y, c[0], c[1], c[2], 255, 0.4 + ridge * 0.35, 0.94, 0.04, 0, 0.92);
        }
      }
      break;
    }
    case TEX.SWAMP_LEAVES: {
      // Deep moody emerald-olive witchwood canopy
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = thash(x >> 1, y >> 1, 1667);
          const hole = n < 0.14;
          if (hole) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          else {
            const c = mixColor([38, 82, 46], [72, 124, 68], thash(x, y, 1669));
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.90, 0.04, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.VINE: {
      // Draping mossy swamp hanging vines
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const strand = Math.abs(x - 6 - Math.sin(y * 0.3) * 2) < 1.8 || Math.abs(x - 16 + Math.cos(y * 0.25) * 2.2) < 2.0 || Math.abs(x - 26 - Math.sin(y * 0.35) * 1.8) < 1.7;
          const leaf = strand || (thash(x >> 1, y >> 1, 1673) > 0.72 && (x > 2 && x < 30));
          if (leaf) {
            const c = mixColor([36, 94, 42], [68, 138, 56], thash(x, y, 1679));
            set(x, y, c[0], c[1], c[2], 255, 0.5, 0.90, 0.04, 0, 0.95);
          } else {
            set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          }
        }
      }
      break;
    }
    case TEX.ACACIA_LOG_SIDE: {
      // Weathered silver-grey desert acacia bark
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const streak = Math.sin(x * 0.9 + (y >> 2) * 0.4) * 0.5 + 0.5;
          const c = mixColor([86, 80, 74], [122, 114, 104], streak * 0.65 + thash(x, y, 1693) * 0.35);
          set(x, y, c[0], c[1], c[2], 255, 0.45 + streak * 0.3, 0.92, 0.05, 0, 0.94);
        }
      }
      break;
    }
    case TEX.ACACIA_LEAVES: {
      // Sun-warmed olive-emerald desert oasis / acacia leaves
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = thash(x >> 1, y >> 1, 1697);
          if (n < 0.18) set(x, y, 0, 0, 0, 0, 0, 1, 0, 0, 1);
          else {
            const c = mixColor([78, 128, 44], [128, 174, 62], thash(x, y, 1699));
            set(x, y, c[0], c[1], c[2], 255, 0.55, 0.90, 0.04, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.MUD: {
      // Rich moist swamp peat mud
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = thash(x >> 1, y >> 1, 1709);
          const c = mixColor([48, 44, 46], [72, 66, 68], n);
          set(x, y, c[0], c[1], c[2], 255, 0.45 + n * 0.25, 0.84, 0.10, 0, 0.92);
        }
      }
      break;
    }
    case TEX.PATH_TOP:
    case TEX.PATH_SIDE: {
      const isTop = layerId === TEX.PATH_TOP;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const n = thash(x >> 1, y >> 1, 1721);
          if (isTop || y < 6) {
            const c = mixColor([154, 128, 72], [192, 164, 98], n);
            set(x, y, c[0], c[1], c[2], 255, 0.5 + n * 0.2, 0.92, 0.04, 0, 0.95);
          } else {
            const c = mixColor([104, 72, 46], [134, 96, 64], n);
            set(x, y, c[0], c[1], c[2], 255, 0.48 + n * 0.2, 0.94, 0.03, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.WOOL_PINK: {
      // Soft woven authentic pink sheep wool
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const weave = ((gx + gy) & 1) ? 0.14 : -0.06;
          const n = thash(gx, gy, 1741) * 0.72 + weave;
          const c = mixColor([218, 114, 158], [250, 176, 208], Math.max(0, Math.min(1, n)));
          set(x, y, c[0], c[1], c[2], 255, 0.55 + n * 0.18, 0.94, 0.02, 0, 0.95);
        }
      }
      break;
    }
    case TEX.FIRE: {
      // Roaring pixel-art Minecraft flames with bright white/gold core & orange/red tips
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const t = gy / 15; // 0 = top, 1 = bottom
          const wave = Math.sin(gx * 0.95) * 0.16 + Math.cos(gx * 1.9 + 0.7) * 0.12;
          const edge = Math.abs(gx - 7.5) / 7.5;
          const flameVal = t * 1.18 - edge * 0.36 + wave + (thash(gx, gy, 1759) - 0.5) * 0.24;
          if (flameVal > 0.34) {
            let col;
            if (flameVal > 0.98) col = [255, 250, 210];
            else if (flameVal > 0.76) col = [255, 206, 58];
            else if (flameVal > 0.54) col = [252, 118, 22];
            else col = [212, 46, 14];
            set(x, y, col[0], col[1], col[2], 255, 0.9, 0.2, 0.0, 1.0, 1.0);
          }
        }
      }
      break;
    }
    case TEX.BED_TOP_FOOT: {
      // Classic crimson quilted blanket
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const n = thash(gx, gy, 1777);
          const border = gx === 0 || gx === 15 || gy === 15;
          const stitch = (gx === 1 || gx === 14 || gy === 14);
          let c = mixColor([172, 28, 32], [212, 46, 48], n);
          if (stitch) c = mixColor([228, 198, 194], [244, 224, 218], n);
          else if (border) c = [124, 20, 24];
          set(x, y, c[0], c[1], c[2], 255, 0.55 + n * 0.15, 0.90, 0.02, 0, 0.94);
        }
      }
      break;
    }
    case TEX.BED_TOP_HEAD: {
      // Cozy white linen pillow on head half + folded crimson sheet below
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const n = thash(gx, gy, 1789);
          if (gy < 9) {
            const pEdge = gx <= 1 || gx >= 14 || gy <= 1 || gy === 8;
            const c = pEdge
              ? mixColor([188, 194, 206], [208, 214, 224], n)
              : mixColor([236, 238, 244], [252, 252, 255], n);
            set(x, y, c[0], c[1], c[2], 255, 0.65 + n * 0.12, 0.88, 0.02, 0, 0.96);
          } else if (gy === 9 || gy === 10) {
            const c = mixColor([218, 220, 228], [238, 240, 246], n);
            set(x, y, c[0], c[1], c[2], 255, 0.6, 0.9, 0.02, 0, 0.95);
          } else {
            const c = mixColor([172, 28, 32], [210, 44, 48], n);
            set(x, y, c[0], c[1], c[2], 255, 0.55 + n * 0.15, 0.90, 0.02, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.BED_SIDE: {
      // Red wool mattress overhang + oak bedframe + timber legs
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const n = thash(gx, gy, 1801);
          if (gy < 6) {
            const c = mixColor([170, 28, 32], [204, 44, 46], n);
            set(x, y, c[0], c[1], c[2], 255, 0.56, 0.9, 0.02, 0, 0.94);
          } else if (gy < 11) {
            const c = mixColor([142, 102, 60], [176, 130, 78], n);
            set(x, y, c[0], c[1], c[2], 255, 0.52, 0.85, 0.03, 0, 0.92);
          } else if (gx < 3 || gx >= 13) {
            const c = mixColor([110, 74, 42], [138, 96, 56], n);
            set(x, y, c[0], c[1], c[2], 255, 0.48, 0.88, 0.03, 0, 0.88);
          }
        }
      }
      break;
    }
    case TEX.MELON_STEM: {
      // Lush green curling watermelon vine with small tendrils and golden blossom
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const n = thash(gx, gy, 1823);
          const stemX = Math.round(7.5 + Math.sin(gy * 0.55) * 2.2);
          const isMain = gy >= 3 && Math.abs(gx - stemX) <= 0;
          const isLeafL = (gy >= 7 && gy <= 10 && gx >= stemX - 4 && gx <= stemX - 1 && (gx + gy) % 2 === 0);
          const isLeafR = (gy >= 5 && gy <= 8 && gx >= stemX + 1 && gx <= stemX + 4 && (gx + gy) % 2 === 1);
          const isFlower = (gy >= 2 && gy <= 4 && Math.abs(gx - stemX) <= 1);
          if (isFlower) {
            const c = mixColor([240, 206, 58], [255, 238, 120], n);
            set(x, y, c[0], c[1], c[2], 255, 0.65, 0.72, 0.04, 0.08, 0.96);
          } else if (isMain || isLeafL || isLeafR) {
            const c = mixColor([64, 146, 44], [116, 196, 62], n);
            set(x, y, c[0], c[1], c[2], 255, 0.52, 0.82, 0.02, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.CHERRY_SAPLING: {
      // Delicate dark cherry sapling with vivid pink sakura flower canopy
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const gx = x >> 1, gy = y >> 1;
          const n = thash(gx, gy, 1847);
          const trunk = gy >= 9 && gy <= 15 && (gx === 7 || (gx === 8 && gy >= 12));
          const dx = gx - 7.5, dy = gy - 5.2;
          const dist = Math.hypot(dx * 0.95, dy * 1.15);
          if (dist < 4.6 + (n - 0.5) * 1.4 && gy <= 10) {
            const bright = thash(gx, gy, 1861);
            const c = bright > 0.72
              ? [255, 224, 238]
              : mixColor([236, 134, 178], [252, 184, 214], n);
            set(x, y, c[0], c[1], c[2], 255, 0.65, 0.82, 0.02, 0.04, 0.96);
          } else if (trunk) {
            const c = mixColor([68, 36, 44], [94, 52, 62], n);
            set(x, y, c[0], c[1], c[2], 255, 0.5, 0.88, 0.03, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.CRACK_0:
    case TEX.CRACK_1:
    case TEX.CRACK_2:
    case TEX.CRACK_3:
    case TEX.CRACK_4:
    case TEX.CRACK_5:
    case TEX.CRACK_6:
    case TEX.CRACK_7:
    case TEX.CRACK_8:
    case TEX.CRACK_9: {
      // Authentic 10-stage progressive Minecraft block mining crack overlay (transparent outside fractures)
      const stage = layerId - TEX.CRACK_0; // 0..9
      const grid = new Uint8Array(16 * 16);
      const plot = (px, py, val = 2) => {
        if (px >= 0 && px < 16 && py >= 0 && py < 16) {
          if (val > grid[py * 16 + px]) grid[py * 16 + px] = val;
        }
      };
      const drawCrack = (x0, y0, dx, dy, len, seed) => {
        let cx = x0, cy = y0;
        for (let i = 0; i < len; i++) {
          plot(Math.round(cx), Math.round(cy), 2);
          if (stage >= 6 && i > 1) plot(Math.round(cx) + (i & 1), Math.round(cy), 1);
          const jitter = thash(i, seed, 1901) - 0.5;
          cx += dx + jitter * 0.72;
          cy += dy + (thash(seed, i, 1913) - 0.5) * 0.72;
        }
      };
      // Core impact fissure present from stage 0, branching outwards with each stage
      const reach = 2 + Math.floor(stage * 0.92);
      const rays = [
        [7.5, 7.5, 0.85, 0.42, 0],
        [7.5, 7.5, -0.78, -0.52, 1],
        [7.5, 7.5, 0.45, -0.82, 2],
        [7.5, 7.5, -0.55, 0.78, 3],
        [7.5, 7.5, 0.92, -0.18, 4],
        [7.5, 7.5, -0.90, 0.22, 5],
        [7.5, 7.5, -0.12, -0.94, 6],
        [7.5, 7.5, 0.16, 0.94, 7],
      ];
      const activeRays = Math.min(rays.length, 2 + stage);
      for (let r = 0; r < activeRays; r++) {
        const [sx, sy, dx, dy, seed] = rays[r];
        drawCrack(sx, sy, dx, dy, Math.max(2, reach - (r > 3 ? 1 : 0)), seed * 17 + 3);
      }
      // Secondary fork cracks appear from stage 3 onward
      if (stage >= 3) {
        const subCount = Math.min(8, (stage - 2) * 2);
        for (let s = 0; s < subCount; s++) {
          const sx = 2 + Math.floor(thash(s, 3, 1931) * 12);
          const sy = 2 + Math.floor(thash(s, 7, 1949) * 12);
          const ang = thash(s, 11, 1973) * Math.PI * 2;
          drawCrack(sx, sy, Math.cos(ang) * 0.85, Math.sin(ang) * 0.85, 2 + Math.floor(stage * 0.55), 100 + s * 13);
        }
      }
      // Heavy crumbling center shards on stages 7..9
      if (stage >= 7) {
        for (let gy = 5; gy <= 10; gy++) {
          for (let gx = 5; gx <= 10; gx++) {
            if (thash(gx, gy, 1987) > (0.78 - (stage - 7) * 0.14)) plot(gx, gy, 2);
          }
        }
      }
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const v = grid[(y >> 1) * 16 + (x >> 1)];
          if (v === 2) {
            set(x, y, 10, 12, 16, 222, 0.1, 0.95, 0.0, 0, 0.5);
          } else if (v === 1) {
            set(x, y, 24, 28, 34, 170, 0.25, 0.95, 0.0, 0, 0.7);
          }
        }
      }
      break;
    }
    case TEX.SPRUCE_PLANKS:
    case TEX.BIRCH_PLANKS:
    case TEX.CHERRY_PLANKS:
    case TEX.JUNGLE_PLANKS:
    case TEX.WITCHWOOD_PLANKS:
    case TEX.ACACIA_PLANKS: {
      // Distinct 16x16 Minecraft-style wood plank textures for each species!
      const plankSpecs = {
        [TEX.SPRUCE_PLANKS]:    { seam: [56, 38, 22],   pal: [[90, 62, 36], [108, 76, 44], [124, 88, 52]],      joints: [5, 13, 2, 10], seed: 2101 },
        [TEX.BIRCH_PLANKS]:     { seam: [148, 136, 94], pal: [[196, 182, 128], [214, 200, 144], [230, 216, 162]], joints: [7, 14, 4, 11], seed: 2113 },
        [TEX.CHERRY_PLANKS]:    { seam: [164, 108, 122],pal: [[212, 148, 162], [228, 168, 180], [244, 190, 202]], joints: [4, 10, 14, 6], seed: 2129 },
        [TEX.JUNGLE_PLANKS]:    { seam: [108, 70, 52],  pal: [[156, 106, 80], [174, 122, 92], [192, 138, 106]],  joints: [2, 9, 13, 5],  seed: 2141 },
        [TEX.WITCHWOOD_PLANKS]: { seam: [48, 40, 56],   pal: [[82, 70, 92], [98, 84, 108], [116, 100, 128]],     joints: [6, 12, 3, 14], seed: 2153 },
        [TEX.ACACIA_PLANKS]:    { seam: [112, 54, 26],  pal: [[166, 86, 44], [188, 100, 52], [208, 116, 62]],    joints: [8, 3, 12, 5],  seed: 2161 },
      };
      const sp = plankSpecs[layerId];
      const plankTints = [0, 7, -6, 4];
      for (let gy = 0; gy < 16; gy++) {
        const board = gy >> 2;
        const ly = gy & 3;
        const jx = sp.joints[board];
        const pt = plankTints[board];
        for (let gx = 0; gx < 16; gx++) {
          const isSeam = ly === 3 || gx === jx;
          const h = thash(gx, gy, sp.seed);
          const streak = thash(gx >> 1, gy, sp.seed + 7);
          if (isSeam) {
            set16(gx, gy, sp.seam[0] + (h - 0.5) * 10, sp.seam[1] + (h - 0.5) * 8, sp.seam[2] + (h - 0.5) * 8, 255, 0.28, 0.94, 0.02, 0, 0.74);
          } else {
            const bevel = ly === 0 ? 12 : ly === 2 ? -8 : 0;
            const c = streak < 0.35 ? sp.pal[0] : streak < 0.75 ? sp.pal[1] : sp.pal[2];
            const j = (h - 0.5) * 11;
            set16(gx, gy, c[0] + pt + bevel + j, c[1] + pt + bevel + j, c[2] + pt * 0.8 + bevel + j, 255, 0.56, 0.86, 0.04, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.PRESSURE_PLATE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const border = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const inner = gx === 1 || gx === 14 || gy === 1 || gy === 14;
          const h = thash(gx, gy, 2203);
          const base = border ? 94 : inner ? 156 : 132 + (h - 0.5) * 16;
          set16(gx, gy, base, base + 2, base + 5, 255, border ? 0.35 : 0.6, 0.84, 0.08, 0, 0.95);
        }
      }
      break;
    }
    case TEX.LEVER: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 2213);
          if (gy >= 11 && gx >= 4 && gx <= 11) {
            const s = 108 + (h - 0.5) * 28;
            set16(gx, gy, s, s, s + 4, 255, 0.55, 0.9, 0.05, 0, 0.92);
          } else if (gy >= 3 && gy <= 11 && Math.abs((gx - 7.5) - (11 - gy) * 0.32) < 1.15) {
            const isTip = gy <= 4;
            set16(gx, gy, isTip ? 196 : 138, isTip ? 54 : 96, isTip ? 46 : 54, 255, 0.65, 0.8, 0.06, isTip ? 0.25 : 0, 1);
          }
        }
      }
      break;
    }
    case TEX.TRAPDOOR: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const frame = gx < 3 || gx > 12 || gy < 3 || gy > 12;
          const bar = gx === 7 || gx === 8 || gy === 7 || gy === 8;
          const hinge = gy >= 1 && gy <= 2 && (gx === 4 || gx === 5 || gx === 10 || gx === 11);
          const h = thash(gx, gy, 2221);
          if (hinge) {
            set16(gx, gy, 72, 76, 84, 255, 0.72, 0.45, 0.6, 0, 0.98);
          } else if (frame || bar) {
            const j = (h - 0.5) * 18;
            set16(gx, gy, 148 + j, 108 + j * 0.8, 62 + j * 0.6, 255, 0.6, 0.86, 0.04, 0, 0.95);
          } else {
            // Slatted viewing holes with subtle dark backing
            set16(gx, gy, 56, 38, 22, 225, 0.2, 0.95, 0.0, 0, 0.6);
          }
        }
      }
      break;
    }
    case TEX.CARPET_RED: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const trim = gx === 1 || gx === 14 || gy === 1 || gy === 14;
          const h = thash(gx, gy, 2237);
          const weave = ((gx + gy) & 1) ? 8 : -8;
          if (trim) set16(gx, gy, 214 + weave, 174 + weave, 72, 255, 0.52, 0.92, 0.02, 0, 0.96);
          else set16(gx, gy, 172 + weave + (h - 0.5) * 14, 34 + (h - 0.5) * 8, 38 + (h - 0.5) * 8, 255, 0.48, 0.95, 0.02, 0, 0.94);
        }
      }
      break;
    }
    case TEX.BEE_NEST: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const h = thash(gx, gy, 2243);
          const slot = gy >= 6 && gy <= 8 && gx >= 5 && gx <= 10;
          const band = gy === 3 || gy === 11;
          const honey = gy === 9 && (gx === 6 || gx === 9 || gx === 8);
          if (slot) set16(gx, gy, 42, 28, 14, 255, 0.15, 0.95, 0.0, 0, 0.55);
          else if (honey) set16(gx, gy, 244, 184, 38, 255, 0.72, 0.35, 0.25, 0.15, 1.0);
          else if (band) set16(gx, gy, 152 + (h - 0.5) * 14, 108 + (h - 0.5) * 10, 42, 255, 0.42, 0.88, 0.04, 0, 0.85);
          else set16(gx, gy, 214 + (h - 0.5) * 20, 168 + (h - 0.5) * 16, 72 + (h - 0.5) * 12, 255, 0.56, 0.84, 0.05, 0, 0.95);
        }
      }
      break;
    }
    case TEX.PINK_PETALS: {
      // Scattered cherry blossom petal clusters on alpha-tested ground pad!
      const centers = [[3, 4], [11, 3], [7, 10], [12, 12], [4, 13]];
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          for (const [cx, cy] of centers) {
            const d = Math.abs(gx - cx) + Math.abs(gy - cy);
            if (d === 0) {
              set16(gx, gy, 252, 224, 122, 255, 0.7, 0.7, 0.05, 0.08, 1);
            } else if (d <= 2) {
              const h = thash(gx, gy, 2251);
              set16(gx, gy, 248, 164 + h * 36, 198 + h * 26, 255, 0.65, 0.75, 0.04, 0.05, 1);
            }
          }
        }
      }
      break;
    }
    case TEX.ANVIL_TOP:
    case TEX.ANVIL_CHIPPED_TOP:
    case TEX.ANVIL_DAMAGED_TOP:
    case TEX.ANVIL_SIDE: {
      const wear = layerId === TEX.ANVIL_DAMAGED_TOP ? 2 : (layerId === TEX.ANVIL_CHIPPED_TOP ? 1 : 0);
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2301 + layerId);
          const edge = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const innerRim = gx === 1 || gx === 14 || gy === 1 || gy === 14;
          let r = 68 + n * 16, g = 72 + n * 16, b = 78 + n * 18;
          if (layerId !== TEX.ANVIL_SIDE) {
            if (edge) { r = 46; g = 49; b = 55; }
            else if (innerRim) { r = 92 + n * 14; g = 96 + n * 14; b = 104 + n * 14; }
            else { r = 74 + n * 14; g = 78 + n * 14; b = 85 + n * 14; }
            // Crisp dark crack lines on Chipped / Damaged Anvil tops
            const chip1 = wear >= 1 && ((gx === 5 && gy >= 2 && gy <= 6) || (gx === 6 && gy >= 5 && gy <= 8) || (gx === 11 && gy >= 9 && gy <= 13));
            const chip2 = wear >= 2 && ((gy === 7 && gx >= 3 && gx <= 12) || (gx === 9 && gy >= 3 && gy <= 12) || (gx === 4 && gy >= 9 && gy <= 13));
            if (chip1 || chip2) { r = 24; g = 26; b = 30; }
          } else {
            if (edge) { r = 42; g = 45; b = 50; }
            else if (gy === 5 || gy === 11) { r = 52; g = 56; b = 62; }
            else { r = 62 + n * 14; g = 66 + n * 14; b = 72 + n * 14; }
          }
          set16(gx, gy, r, g, b, 255, edge ? 0.45 : 0.72 + n * 0.1, 0.36, 0.78, 0, edge ? 0.78 : 0.96);
        }
      }
      break;
    }
    case TEX.BLAST_FURNACE_FRONT:
    case TEX.BLAST_FURNACE_LIT: {
      const lit = layerId === TEX.BLAST_FURNACE_LIT;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2311);
          // Lower smooth-stone base (gy >= 12)
          if (gy >= 12) {
            const border = gy === 12 || gy === 15 || gx === 0 || gx === 15;
            const v = border ? 122 : (152 + n * 16);
            set16(gx, gy, v, v + 2, v + 5, 255, border ? 0.48 : 0.68, 0.78, 0.12, 0, border ? 0.8 : 0.96);
          } else if (gy >= 6 && gy <= 10 && gx >= 3 && gx <= 12) {
            // Slatted forged-iron furnace vents (cold dark when unlit, bright amber-orange when lit!)
            const slat = (gy === 7 || gy === 9);
            if (slat) {
              set16(gx, gy, 44 + n * 8, 48 + n * 8, 54 + n * 8, 255, 0.62, 0.42, 0.74, 0, 0.88);
            } else if (lit) {
              const hot = 1 - Math.abs(gx - 7.5) / 6;
              const c = mixColor([238, 92, 18], [255, 232, 110], Math.min(1, hot * 0.75 + n * 0.35));
              set16(gx, gy, c[0], c[1], c[2], 255, 0.3, 0.35, 0.15, 0.92, 1);
            } else {
              set16(gx, gy, 20, 22, 26, 255, 0.15, 0.95, 0.05, 0, 0.45);
            }
          } else {
            // Dark riveted forged-iron upper cowl/hood
            const rivet = (gy === 2 && (gx === 2 || gx === 13)) || (gy === 11 && (gx === 2 || gx === 13));
            const frame = gx === 0 || gx === 15 || gy === 0 || gy === 5 || gy === 11;
            let r = 64 + n * 12, g = 68 + n * 12, b = 76 + n * 14;
            if (rivet) { r = 112; g = 118; b = 128; }
            else if (frame) { r = 44; g = 47; b = 54; }
            set16(gx, gy, r, g, b, 255, rivet ? 0.9 : (frame ? 0.45 : 0.7), 0.4, 0.72, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.BLAST_FURNACE_SIDE:
    case TEX.BLAST_FURNACE_TOP: {
      const isTop = layerId === TEX.BLAST_FURNACE_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2319 + layerId);
          if (!isTop && gy >= 11) {
            const seam = gy === 11 || gy === 15 || gx === 0 || gx === 15;
            const v = seam ? 120 : (152 + n * 14);
            set16(gx, gy, v, v + 2, v + 5, 255, seam ? 0.46 : 0.68, 0.78, 0.12, 0, 0.94);
          } else {
            const border = gx === 0 || gx === 15 || gy === 0 || gy === 15 || (isTop && (gx === 4 || gx === 11 || gy === 4 || gy === 11));
            const rivet = isTop && ((gx === 2 || gx === 13) && (gy === 2 || gy === 13));
            let r = 66 + n * 14, g = 70 + n * 14, b = 78 + n * 16;
            if (rivet) { r = 114; g = 120; b = 130; }
            else if (border) { r = 46; g = 49; b = 56; }
            set16(gx, gy, r, g, b, 255, rivet ? 0.88 : (border ? 0.48 : 0.72), 0.4, 0.72, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.SMOKER_FRONT:
    case TEX.SMOKER_LIT: {
      const lit = layerId === TEX.SMOKER_LIT;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2333);
          // Outer dark oak timber frame
          const timber = gx <= 2 || gx >= 13 || gy <= 2 || gy >= 14;
          const arch = gy >= 7 && gy <= 12 && gx >= 5 && gx <= 10 && !(gy === 7 && (gx === 5 || gx === 10));
          if (timber) {
            const plank = ((gx <= 2 || gx >= 13) ? (gy % 4 === 0) : (gx % 4 === 0)) ? 0.84 : 1.0;
            set16(gx, gy, (86 + n * 18) * plank, (58 + n * 14) * plank, (34 + n * 8) * plank, 255, 0.72, 0.84, 0.06, 0, 0.94);
          } else if (arch) {
            if (lit) {
              const fy = (gy - 7) / 5;
              const c = mixColor([228, 78, 16], [255, 224, 96], Math.min(1, fy * 0.75 + n * 0.35));
              set16(gx, gy, c[0], c[1], c[2], 255, 0.25, 0.38, 0.12, 0.92, 1);
            } else {
              set16(gx, gy, 22, 20, 22, 255, 0.15, 0.95, 0.04, 0, 0.45);
            }
          } else {
            // Cut stone surround
            const v = 112 + n * 24;
            set16(gx, gy, v, v + 2, v + 4, 255, 0.62, 0.86, 0.1, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.SMOKER_SIDE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2341);
          const timber = gx <= 2 || gx >= 13 || gy <= 2 || gy >= 13;
          if (timber) {
            const grain = (gy % 4 === 0) ? 0.84 : 1.0;
            set16(gx, gy, (86 + n * 18) * grain, (58 + n * 14) * grain, (34 + n * 8) * grain, 255, 0.72, 0.84, 0.06, 0, 0.94);
          } else {
            const seam = (gy === 8) ? 0.82 : 1.0;
            const v = (116 + n * 22) * seam;
            set16(gx, gy, v, v + 2, v + 5, 255, 0.6, 0.86, 0.1, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.SMOKER_TOP: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2347);
          const dx = gx - 7.5, dy = gy - 7.5;
          const dist = Math.hypot(dx, dy);
          if (dist < 3.4) {
            // Dark soot chimney vent hole
            set16(gx, gy, 24 + n * 8, 24 + n * 8, 28 + n * 8, 255, 0.12, 0.96, 0.06, 0, 0.45);
          } else if (dist < 5.1) {
            // Iron chimney collar ring
            set16(gx, gy, 62 + n * 14, 65 + n * 14, 72 + n * 14, 255, 0.82, 0.42, 0.72, 0, 0.92);
          } else if (gx <= 1 || gx >= 14 || gy <= 1 || gy >= 14) {
            set16(gx, gy, 84 + n * 16, 56 + n * 12, 32 + n * 8, 255, 0.7, 0.84, 0.06, 0, 0.94);
          } else {
            const v = 120 + n * 20;
            set16(gx, gy, v, v + 2, v + 5, 255, 0.6, 0.84, 0.12, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.SMOOTH_STONE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2357);
          const rim = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const inner = gx === 1 || gx === 14 || gy === 1 || gy === 14;
          let v = 158 + n * 14;
          if (rim) v = 124 + n * 8;
          else if (inner) v = 172 + n * 10;
          set16(gx, gy, v, v + 2, v + 5, 255, rim ? 0.45 : (inner ? 0.76 : 0.66), 0.74, 0.10, 0, rim ? 0.82 : 0.96);
        }
      }
      break;
    }
    case TEX.WET_SPONGE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2371);
          const pore = ((gx * 5 + gy * 7) % 11 === 0) || ((gx * 3 + gy * 13) % 17 === 0);
          if (pore) {
            set16(gx, gy, 74 + n * 14, 92 + n * 16, 44 + n * 10, 255, 0.2, 0.65, 0.08, 0, 0.6);
          } else {
            set16(gx, gy, 138 + n * 24, 154 + n * 22, 62 + n * 16, 255, 0.64, 0.56, 0.06, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.PRISMARINE_BRICKS: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2381);
          const row = gy >> 2;
          const offX = (row & 1) ? 4 : 0;
          const mortar = (gy % 4 === 0) || ((gx + offX) % 8 === 0);
          if (mortar) {
            set16(gx, gy, 44 + n * 12, 102 + n * 16, 98 + n * 16, 255, 0.34, 0.78, 0.08, 0, 0.72);
          } else {
            set16(gx, gy, 84 + n * 26, 174 + n * 26, 160 + n * 24, 255, 0.72, 0.52, 0.14, 0, 0.96);
          }
        }
      }
      break;
    }
    case TEX.DARK_PRISMARINE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2389);
          const grid = (gx % 4 === 0) || (gy % 4 === 0);
          const diag = ((gx + gy) % 4 === 2);
          if (grid) {
            set16(gx, gy, 22 + n * 10, 56 + n * 14, 54 + n * 14, 255, 0.36, 0.7, 0.14, 0, 0.74);
          } else if (diag) {
            set16(gx, gy, 44 + n * 14, 96 + n * 18, 88 + n * 18, 255, 0.74, 0.5, 0.18, 0, 0.96);
          } else {
            set16(gx, gy, 32 + n * 12, 74 + n * 16, 70 + n * 16, 255, 0.62, 0.58, 0.16, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.FROSTED_ICE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2399);
          const crack = (gx === gy && gx >= 3 && gx <= 12) || (gx + gy === 15 && gx >= 4 && gx <= 11) || (gy === 8 && gx >= 6 && gx <= 13);
          if (crack) {
            set16(gx, gy, 226, 244, 255, 220, 0.85, 0.18, 0.08, 0.08, 1);
          } else {
            set16(gx, gy, 146 + n * 24, 206 + n * 20, 244 + n * 10, 198, 0.52, 0.16, 0.06, 0.04, 0.96);
          }
        }
      }
      break;
    }
    case TEX.REDSTONE_WIRE_DOT:
    case TEX.REDSTONE_WIRE_LINE: {
      const isLine = layerId === TEX.REDSTONE_WIRE_LINE;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2411);
          const inShape = isLine
            ? (gx >= 6 && gx <= 9)
            : (Math.hypot(gx - 7.5, gy - 7.5) <= 3.6);
          if (inShape) {
            // Neutral bright dust so vertex color drives exact signal 0..15 crimson -> bright glowing red!
            const v = 215 + n * 40;
            set16(gx, gy, v, v, v, 255, 0.7, 0.65, 0.1, 0.25, 1);
          }
        }
      }
      break;
    }
    case TEX.REDSTONE_TORCH:
    case TEX.REDSTONE_TORCH_OFF: {
      const lit = layerId === TEX.REDSTONE_TORCH;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2423);
          if (gy >= 3 && gy <= 6 && gx >= 6 && gx <= 9) {
            if (lit) {
              const core = (gy >= 4 && gy <= 5 && gx >= 7 && gx <= 8);
              set16(gx, gy, core ? 255 : 235, core ? 175 : 36, core ? 110 : 28, 255, 0.9, 0.25, 0.1, 1.0, 1);
            } else {
              set16(gx, gy, 88 + n * 16, 20, 20, 255, 0.7, 0.75, 0.08, 0, 0.82);
            }
          } else if (gy >= 7 && gx >= 7 && gx <= 8) {
            set16(gx, gy, 126 + n * 24, 86 + n * 18, 48 + n * 10, 255, 0.6, 0.85, 0.05, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.REDSTONE_REPEATER:
    case TEX.REDSTONE_REPEATER_ON: {
      const lit = layerId === TEX.REDSTONE_REPEATER_ON;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2437);
          const rim = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const channel = (gx === 7 || gx === 8) && gy >= 2 && gy <= 13;
          const arrow = (gy === 4 && (gx === 6 || gx === 9)) || (gy === 5 && (gx === 5 || gx === 10));
          if (channel || arrow) {
            if (lit) set16(gx, gy, 255, 48, 38, 255, 0.85, 0.3, 0.1, 0.95, 1);
            else set16(gx, gy, 98, 22, 22, 255, 0.45, 0.8, 0.08, 0, 0.82);
          } else {
            const v = rim ? 114 : (148 + n * 14);
            set16(gx, gy, v, v + 2, v + 4, 255, rim ? 0.46 : 0.66, 0.78, 0.1, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.PISTON_TOP:
    case TEX.PISTON_TOP_STICKY: {
      const sticky = layerId === TEX.PISTON_TOP_STICKY;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2441);
          const rim = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const slime = sticky && gx >= 3 && gx <= 12 && gy >= 3 && gy <= 12 && ((gx + gy) % 3 !== 0 || (gx >= 5 && gx <= 10 && gy >= 5 && gy <= 10));
          if (slime) {
            set16(gx, gy, 108 + n * 30, 198 + n * 32, 74 + n * 24, 255, 0.85, 0.36, 0.05, 0.05, 1);
          } else if (rim) {
            set16(gx, gy, 118 + n * 14, 86 + n * 12, 48 + n * 8, 255, 0.6, 0.84, 0.06, 0, 0.86);
          } else {
            const plank = (gy % 4 === 0) ? 0.86 : 1.0;
            set16(gx, gy, (176 + n * 22) * plank, (136 + n * 18) * plank, (82 + n * 12) * plank, 255, 0.68, 0.78, 0.06, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.PISTON_SIDE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2459);
          if (gy <= 3) {
            // Wooden pusher rim at top
            const grain = (gx % 4 === 0) ? 0.88 : 1.0;
            set16(gx, gy, (174 + n * 20) * grain, (134 + n * 16) * grain, (80 + n * 10) * grain, 255, 0.78, 0.78, 0.06, 0, 0.96);
          } else if (gy === 4 || gy === 5) {
            // Forged iron clamp collar
            set16(gx, gy, 88 + n * 18, 92 + n * 18, 100 + n * 18, 255, 0.84, 0.4, 0.74, 0, 0.92);
          } else {
            // Cobblestone base housing
            const v = 104 + n * 34;
            set16(gx, gy, v, v + 2, v + 4, 255, 0.56 + n * 0.2, 0.88, 0.08, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.PISTON_BOTTOM: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2467);
          const v = 98 + n * 36;
          set16(gx, gy, v, v + 2, v + 4, 255, 0.55 + n * 0.2, 0.88, 0.08, 0, 0.92);
        }
      }
      break;
    }
    case TEX.CUT_SANDSTONE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2473);
          const band = gy <= 2 || gy === 15;
          const v = band ? 0.92 : 1.0;
          set16(gx, gy, (226 + n * 14) * v, (206 + n * 14) * v, (152 + n * 14) * v, 255, band ? 0.58 : 0.7, 0.82, 0.04, 0, 0.95);
        }
      }
      break;
    }
    case TEX.CHISELED_SANDSTONE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2477);
          const border = gy <= 1 || gy >= 14 || gx === 0 || gx === 15;
          // Carved desert hieroglyph / creeper face relief in center
          const eye = gy >= 5 && gy <= 6 && ((gx >= 5 && gx <= 6) || (gx >= 9 && gx <= 10));
          const mouth = (gy >= 7 && gy <= 9 && gx >= 7 && gx <= 8) || (gy >= 8 && gy <= 11 && (gx === 6 || gx === 9));
          const k = (eye || mouth) ? 0.72 : (border ? 0.88 : 1.0);
          set16(gx, gy, (224 + n * 14) * k, (202 + n * 14) * k, (148 + n * 14) * k, 255, (eye || mouth) ? 0.32 : 0.7, 0.84, 0.04, 0, 0.94);
        }
      }
      break;
    }
    case TEX.ORANGE_TERRACOTTA: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2503);
          const strata = Math.sin(gy * 0.65) * 6;
          set16(gx, gy, 186 + n * 16 + strata, 92 + n * 12 + strata * 0.5, 42 + n * 8, 255, 0.62, 0.82, 0.05, 0, 0.94);
        }
      }
      break;
    }
    case TEX.BLUE_TERRACOTTA: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2521);
          const strata = Math.sin(gy * 0.65) * 5;
          set16(gx, gy, 62 + n * 12, 76 + n * 14 + strata * 0.4, 128 + n * 16 + strata, 255, 0.62, 0.82, 0.06, 0, 0.94);
        }
      }
      break;
    }
    case TEX.LECTERN_TOP:
    case TEX.LECTERN_SIDE: {
      const isTop = layerId === TEX.LECTERN_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2531 + layerId);
          const book = isTop && gx >= 3 && gx <= 12 && gy >= 3 && gy <= 12;
          if (book) {
            const spine = gx === 7 || gx === 8;
            set16(gx, gy, spine ? 132 : 242, spine ? 44 : 234, spine ? 38 : 210, 255, 0.84, 0.8, 0.04, 0, 0.98);
          } else {
            const grain = (gy % 4 === 0) ? 0.86 : 1.0;
            set16(gx, gy, (164 + n * 22) * grain, (124 + n * 18) * grain, (72 + n * 12) * grain, 255, 0.64, 0.82, 0.05, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.GRINDSTONE_SIDE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2539);
          const wheel = gx >= 3 && gx <= 12 && gy >= 2 && gy <= 11;
          const leg = (gx === 2 || gx === 13) && gy >= 7;
          if (wheel) {
            const v = 136 + n * 22;
            set16(gx, gy, v, v + 2, v + 4, 255, 0.74, 0.84, 0.1, 0, 0.94);
          } else if (leg) {
            set16(gx, gy, 128 + n * 16, 88 + n * 12, 48 + n * 8, 255, 0.68, 0.82, 0.06, 0, 0.92);
          } else {
            set16(gx, gy, 142 + n * 16, 102 + n * 14, 58 + n * 10, 255, 0.56, 0.84, 0.06, 0, 0.9);
          }
        }
      }
      break;
    }
    case TEX.SMITHING_TOP:
    case TEX.SMITHING_SIDE: {
      const isTop = layerId === TEX.SMITHING_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2549 + layerId);
          if (isTop || gy <= 3) {
            const border = gx === 0 || gx === 15 || gy === 0 || gy === 15;
            const v = border ? 42 : (64 + n * 16);
            set16(gx, gy, v, v + 4, v + 10, 255, 0.76, 0.36, 0.76, 0, 0.94);
          } else {
            const plank = (gy % 4 === 0) ? 0.85 : 1.0;
            set16(gx, gy, (78 + n * 16) * plank, (46 + n * 12) * plank, (36 + n * 8) * plank, 255, 0.6, 0.84, 0.06, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.COMPOSTER_TOP:
    case TEX.COMPOSTER_SIDE: {
      const isTop = layerId === TEX.COMPOSTER_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2557 + layerId);
          if (isTop && gx >= 2 && gx <= 13 && gy >= 2 && gy <= 13) {
            set16(gx, gy, 76 + n * 24, 96 + n * 32, 42 + n * 16, 255, 0.35, 0.92, 0.02, 0, 0.82);
          } else {
            const hoop = !isTop && (gy === 4 || gy === 11);
            const slat = (gx % 3 === 0) ? 0.85 : 1.0;
            if (hoop) set16(gx, gy, 88, 62, 34, 255, 0.78, 0.84, 0.08, 0, 0.9);
            else set16(gx, gy, (148 + n * 20) * slat, (106 + n * 16) * slat, (58 + n * 10) * slat, 255, 0.66, 0.84, 0.05, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.FLETCHING_TOP:
    case TEX.FLETCHING_SIDE: {
      const isTop = layerId === TEX.FLETCHING_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2579 + layerId);
          const target = !isTop && gx >= 5 && gx <= 10 && gy >= 5 && gy <= 10;
          if (target) {
            const d = Math.hypot(gx - 7.5, gy - 7.5);
            const bull = d < 1.6;
            set16(gx, gy, bull ? 210 : 238, bull ? 44 : 234, bull ? 40 : 220, 255, 0.78, 0.75, 0.04, 0, 0.96);
          } else {
            const rim = gx === 0 || gx === 15 || gy === 0 || gy === 15;
            const k = rim ? 0.86 : 1.0;
            set16(gx, gy, (206 + n * 18) * k, (186 + n * 16) * k, (132 + n * 14) * k, 255, 0.66, 0.8, 0.05, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.BARREL_TOP:
    case TEX.BARREL_TOP_OPEN:
    case TEX.BARREL_SIDE: {
      const isTop = layerId === TEX.BARREL_TOP || layerId === TEX.BARREL_TOP_OPEN;
      const isOpen = layerId === TEX.BARREL_TOP_OPEN;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2591 + layerId);
          const hoop = !isTop && (gy === 3 || gy === 12);
          const lidHole = !isOpen && isTop && gx >= 4 && gx <= 5 && gy >= 4 && gy <= 5;
          const openInterior = isOpen && gx >= 2 && gx <= 13 && gy >= 2 && gy <= 13;
          if (hoop) {
            set16(gx, gy, 74 + n * 12, 78 + n * 12, 86 + n * 12, 255, 0.82, 0.44, 0.72, 0, 0.9);
          } else if (openInterior) {
            const depthShade = (gx === 2 || gx === 13 || gy === 2 || gy === 13) ? 0.75 : 0.48;
            set16(gx, gy, (62 + n * 10) * depthShade, (42 + n * 8) * depthShade, (24 + n * 5) * depthShade, 255, 0.2, 0.95, 0.02, 0, 0.55);
          } else if (lidHole) {
            set16(gx, gy, 42, 32, 22, 255, 0.25, 0.92, 0.04, 0, 0.6);
          } else {
            const stave = (isTop ? (gy % 4 === 0) : (gx % 3 === 0)) ? 0.84 : 1.0;
            set16(gx, gy, (134 + n * 22) * stave, (94 + n * 16) * stave, (54 + n * 10) * stave, 255, 0.66, 0.84, 0.05, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.BEEHIVE_FRONT:
    case TEX.BEEHIVE_SIDE:
    case TEX.BEEHIVE_TOP: {
      const isFront = layerId === TEX.BEEHIVE_FRONT;
      const isTop = layerId === TEX.BEEHIVE_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2683 + layerId);
          const groove = !isTop && (gy === 0 || gy === 5 || gy === 10 || gy === 15);
          const slit = isFront && ((gy === 3 || gy === 8 || gy === 13) && gx >= 2 && gx <= 13);
          const honeyDrip = isFront && (gy === 9 && (gx === 4 || gx === 10 || gx === 11));
          if (honeyDrip) {
            set16(gx, gy, 242, 178, 36, 255, 0.78, 0.36, 0.05, 0, 0.95);
          } else if (slit) {
            set16(gx, gy, 34 + n * 8, 24 + n * 6, 14 + n * 4, 255, 0.18, 0.94, 0.02, 0, 0.55);
          } else {
            const band = groove ? 0.74 : ((isTop && gy % 4 === 0) ? 0.86 : 1.0);
            set16(gx, gy, (186 + n * 20) * band, (148 + n * 16) * band, (88 + n * 12) * band, 255, 0.70, 0.82, 0.04, 0, 0.95);
          }
        }
      }
      break;
    }
    case TEX.CARTOGRAPHY_TOP:
    case TEX.CARTOGRAPHY_SIDE: {
      const isTop = layerId === TEX.CARTOGRAPHY_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2609 + layerId);
          const mapArea = isTop && gx >= 2 && gx <= 13 && gy >= 2 && gy <= 13;
          if (mapArea) {
            const sea = (gx + gy) % 5 === 0 || (gx >= 8 && gy <= 7);
            const green = gx <= 6 && gy >= 6;
            if (sea) set16(gx, gy, 74, 134, 186, 255, 0.74, 0.78, 0.04, 0, 0.96);
            else if (green) set16(gx, gy, 106, 158, 78, 255, 0.74, 0.8, 0.04, 0, 0.96);
            else set16(gx, gy, 226 + n * 14, 212 + n * 14, 168 + n * 12, 255, 0.74, 0.8, 0.04, 0, 0.96);
          } else {
            const plank = (gy % 4 === 0) ? 0.86 : 1.0;
            set16(gx, gy, (84 + n * 16) * plank, (56 + n * 12) * plank, (34 + n * 8) * plank, 255, 0.62, 0.84, 0.06, 0, 0.92);
          }
        }
      }
      break;
    }
    case TEX.STONECUTTER_TOP:
    case TEX.STONECUTTER_SIDE: {
      const isTop = layerId === TEX.STONECUTTER_TOP;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2617 + layerId);
          const sawSlot = isTop && gy === 8 && gx >= 3 && gx <= 12;
          const sawBlade = !isTop && gy <= 4 && gx >= 4 && gx <= 11 && ((gx + gy) % 2 === 0 || gy >= 2);
          if (sawSlot) {
            set16(gx, gy, 28, 30, 34, 255, 0.2, 0.9, 0.2, 0, 0.55);
          } else if (sawBlade) {
            set16(gx, gy, 198 + n * 24, 206 + n * 24, 218 + n * 20, 255, 0.86, 0.28, 0.85, 0, 0.98);
          } else {
            const v = 134 + n * 22;
            set16(gx, gy, v, v + 2, v + 4, 255, 0.64, 0.82, 0.1, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.LOOM_TOP:
    case TEX.LOOM_FRONT:
    case TEX.LOOM_SIDE: {
      const isFront = layerId === TEX.LOOM_FRONT;
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2633 + layerId);
          const threads = isFront && gx >= 3 && gx <= 12 && gy >= 2 && gy <= 11;
          if (threads) {
            const stripe = (gx % 2 === 0);
            set16(gx, gy, stripe ? 236 : 196, stripe ? 228 : 176, stripe ? 210 : 148, 255, 0.72, 0.84, 0.04, 0, 0.96);
          } else {
            const grain = (gy % 4 === 0) ? 0.86 : 1.0;
            set16(gx, gy, (152 + n * 20) * grain, (112 + n * 16) * grain, (68 + n * 10) * grain, 255, 0.64, 0.82, 0.05, 0, 0.94);
          }
        }
      }
      break;
    }
    case TEX.DARK_OAK_LOG_SIDE: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2647);
          const ridge = (gx % 3 === 0) ? 0.82 : 1.0;
          set16(gx, gy, (64 + n * 16) * ridge, (44 + n * 12) * ridge, (26 + n * 8) * ridge, 255, 0.56 + n * 0.2, 0.9, 0.03, 0, 0.92);
        }
      }
      break;
    }
    case TEX.DARK_OAK_LOG_TOP: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2657);
          const bark = gx <= 1 || gx >= 14 || gy <= 1 || gy >= 14;
          const ring = Math.round(Math.hypot(gx - 7.5, gy - 7.5)) % 2 === 0;
          if (bark) set16(gx, gy, 56 + n * 12, 38 + n * 10, 22 + n * 6, 255, 0.62, 0.9, 0.03, 0, 0.9);
          else set16(gx, gy, ring ? 98 : 82, ring ? 68 : 56, ring ? 40 : 32, 255, 0.66, 0.84, 0.04, 0, 0.94);
        }
      }
      break;
    }
    case TEX.DARK_OAK_PLANKS: {
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2663);
          const seamH = gy % 4 === 0;
          const seamV = ((gy >> 2) % 2 === 0) ? (gx === 0 || gx === 8) : (gx === 4 || gx === 12);
          const k = (seamH || seamV) ? 0.78 : 1.0;
          set16(gx, gy, (78 + n * 16) * k, (52 + n * 12) * k, (30 + n * 8) * k, 255, seamH ? 0.44 : 0.66, 0.84, 0.04, 0, 0.94);
        }
      }
      break;
    }
    case TEX.BED_BLANKET_NEUTRAL: {
      // Clean solid neutral-white wool blanket (zero glitchy white U-stripe; tinted cleanly per bed color!)
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2671);
          const weave = ((gx + gy) & 1) ? 0.97 : 1.0;
          const v = (232 + n * 22) * weave;
          set16(gx, gy, v, v, v, 255, 0.6 + n * 0.1, 0.92, 0.02, 0, 0.96);
        }
      }
      break;
    }
    case TEX.BED_PILLOW: {
      // Crisp white linen pillow with gentle puffy border shading
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2677);
          const edge = gx === 0 || gx === 15 || gy === 0 || gy === 15;
          const v = edge ? (206 + n * 12) : (240 + n * 14);
          set16(gx, gy, v, v + 1, Math.min(255, v + 4), 255, edge ? 0.56 : 0.74, 0.88, 0.02, 0, 0.96);
        }
      }
      break;
    }
    case TEX.BED_OAK_WOOD: {
      // Clean solid vertical oak timber frame & legs (NO brick-wall planks seams!)
      for (let gy = 0; gy < 16; gy++) {
        for (let gx = 0; gx < 16; gx++) {
          const n = thash(gx, gy, 2683);
          const grain = (gx % 3 === 0) ? 0.91 : 1.0;
          set16(gx, gy, (158 + n * 18) * grain, (114 + n * 14) * grain, (64 + n * 10) * grain, 255, 0.64, 0.82, 0.05, 0, 0.94);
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

  // Crisp 16x16 Authentic Minecraft Texel Pack (preserves thin opaque pixels on sprites!)
  const M = 16;
  const albedo16 = new Uint8Array(M * M * 4);
  const pbr16 = new Uint8Array(M * M * 4);
  const height16 = new Float32Array(M * M);
  for (let gy = 0; gy < M; gy++) {
    for (let gx = 0; gx < M; gx++) {
      // Pick representative subpixel inside each 2x2 cell (prefer opaque pixel so thin stems/ladders/rails stay sharp)
      let pick = (gy * 2) * N + (gx * 2);
      const c0 = pick, c1 = pick + 1, c2 = pick + N, c3 = pick + N + 1;
      if (albedo[c0 * 4 + 3] < 128) {
        if (albedo[c1 * 4 + 3] >= 128) pick = c1;
        else if (albedo[c2 * 4 + 3] >= 128) pick = c2;
        else if (albedo[c3 * 4 + 3] >= 128) pick = c3;
      }
      const dst = gy * M + gx;
      const d4 = dst * 4, s4 = pick * 4;
      albedo16[d4] = albedo[s4];
      albedo16[d4 + 1] = albedo[s4 + 1];
      albedo16[d4 + 2] = albedo[s4 + 2];
      albedo16[d4 + 3] = albedo[s4 + 3];
      pbr16[d4] = pbr[s4];
      pbr16[d4 + 1] = pbr[s4 + 1];
      pbr16[d4 + 2] = pbr[s4 + 2];
      pbr16[d4 + 3] = pbr[s4 + 3];
      height16[dst] = height[pick];
    }
  }

  return { albedo: albedo16, normal: heightToNormal(height16, 1.15, M), pbr: pbr16 };
}

const MC_TEX_SIZE = 16;

export class TextureAtlas {
  constructor(opts = {}) {
    this.albedoLayers = new Uint8Array(MC_TEX_SIZE * MC_TEX_SIZE * 4 * NUM_TEXTURES);
    this.normalLayers = new Uint8Array(MC_TEX_SIZE * MC_TEX_SIZE * 4 * NUM_TEXTURES);
    this.pbrLayers = new Uint8Array(MC_TEX_SIZE * MC_TEX_SIZE * 4 * NUM_TEXTURES);
    this.tileCanvases = new Array(NUM_TEXTURES);
    this.iconCache = new Map();
    this.generated = false;
    if (!opts.lazy) {
      this._generateAll();
    }
  }

  _generateTile(id, stride) {
    const tile = makeTile(id);
    this.albedoLayers.set(tile.albedo, id * stride);
    this.normalLayers.set(tile.normal, id * stride);
    this.pbrLayers.set(tile.pbr, id * stride);

    // Keep crisp 16x16 offscreen canvas copy for authentic pixelated isometric UI icons
    const c = document.createElement('canvas');
    c.width = MC_TEX_SIZE;
    c.height = MC_TEX_SIZE;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(MC_TEX_SIZE, MC_TEX_SIZE);
    img.data.set(tile.albedo);
    ctx.putImageData(img, 0, 0);
    this.tileCanvases[id] = c;
  }

  _generateAll() {
    if (this.generated) return;
    const stride = MC_TEX_SIZE * MC_TEX_SIZE * 4;
    for (let id = 0; id < NUM_TEXTURES; id++) {
      this._generateTile(id, stride);
    }
    this.generated = true;
  }

  async generateAllAsync(onProgress = null, yieldFn = null, batchSize = 14) {
    if (this.generated) {
      if (onProgress) onProgress(NUM_TEXTURES, NUM_TEXTURES);
      return;
    }
    const stride = MC_TEX_SIZE * MC_TEX_SIZE * 4;
    const doYield = yieldFn || (() => new Promise((r) => setTimeout(r, 0)));
    for (let id = 0; id < NUM_TEXTURES; id++) {
      this._generateTile(id, stride);
      const done = id + 1;
      if (done % batchSize === 0 || done === NUM_TEXTURES) {
        if (onProgress) onProgress(done, NUM_TEXTURES);
        await doYield();
      }
    }
    this.generated = true;
  }

  _createArrayTex(gl, data, srgb = false, nearestMip = true) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8,
      MC_TEX_SIZE,
      MC_TEX_SIZE,
      NUM_TEXTURES,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    // Strict Minecraft GL_NEAREST filtering (no anisotropic bilinear override that smears 16x16 pixel edges!)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 3);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, nearestMip ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  }

  uploadToGL(gl) {
    return {
      albedoTex: this._createArrayTex(gl, this.albedoLayers, true, true),
      normalTex: this._createArrayTex(gl, this.normalLayers, false, false),
      pbrTex: this._createArrayTex(gl, this.pbrLayers, false, true),
    };
  }

  async uploadToGLAsync(gl, onProgress = null, yieldFn = null) {
    const doYield = yieldFn || (() => new Promise((r) => setTimeout(r, 0)));
    const albedoTex = this._createArrayTex(gl, this.albedoLayers, true, true);
    if (onProgress) onProgress(1, 3, 'Albedo texture array');
    await doYield();
    const normalTex = this._createArrayTex(gl, this.normalLayers, false, false);
    if (onProgress) onProgress(2, 3, 'Normal map array');
    await doYield();
    const pbrTex = this._createArrayTex(gl, this.pbrLayers, false, true);
    if (onProgress) onProgress(3, 3, 'PBR material array');
    await doYield();
    return { albedoTex, normalTex, pbrTex };
  }

  _drawBedIcon(ctx, bedColor) {
    const col = bedColor || { hex: '#c8262b', lightHex: '#e5393e', darkHex: '#8c171b' };
    // Clean solid vertical oak legs (NO brick-wall planks!)
    ctx.fillStyle = '#6f4824';
    ctx.fillRect(6, 30, 5, 10);
    ctx.fillRect(37, 24, 5, 10);
    ctx.fillStyle = '#9c6a38';
    ctx.fillRect(7, 30, 2, 9);
    ctx.fillRect(38, 24, 2, 9);
    // Clean solid oak wood side rail
    ctx.fillStyle = '#b07b42';
    ctx.beginPath();
    ctx.moveTo(6, 27); ctx.lineTo(42, 21); ctx.lineTo(42, 29); ctx.lineTo(6, 35); ctx.closePath();
    ctx.fill();
    // Solid matching-color wool blanket covering foot & middle
    ctx.fillStyle = col.hex;
    ctx.beginPath();
    ctx.moveTo(6, 21); ctx.lineTo(28, 17); ctx.lineTo(34, 21); ctx.lineTo(12, 26); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.lightHex;
    ctx.beginPath();
    ctx.moveTo(6, 21); ctx.lineTo(28, 17); ctx.lineTo(28, 24); ctx.lineTo(6, 28); ctx.closePath();
    ctx.fill();
    // Crisp folded white sheet band strictly along the seam beside the pillow
    ctx.fillStyle = '#eef2f6';
    ctx.beginPath();
    ctx.moveTo(26, 17); ctx.lineTo(30, 16); ctx.lineTo(35, 20); ctx.lineTo(31, 21); ctx.closePath();
    ctx.fill();
    // White linen pillow at head end
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(29, 15); ctx.lineTo(41, 13); ctx.lineTo(43, 19); ctx.lineTo(31, 21); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Generate crisp 48x48 isometric 3D block icon or handcrafted tool/item icon
  getIconDataURL(id, opts = null) {
    const cacheKey = opts && opts.charged ? `${id}:charged` : id;
    if (this.iconCache.has(cacheKey)) return this.iconCache.get(cacheKey);
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const b = BLOCKS[id];
    const it = ITEMS[id];

    if (b) {
      if (b.id === B.REDSTONE_TORCH || b.id === B.REDSTONE_TORCH_OFF) {
        ctx.fillStyle = '#6b4523';
        ctx.fillRect(20, 18, 8, 24);
        ctx.fillStyle = '#9c6a38';
        ctx.fillRect(21, 19, 4, 22);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath(); ctx.arc(24, 14, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath(); ctx.arc(24, 13, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd0b0';
        ctx.beginPath(); ctx.arc(23, 12, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (isTorchBlock(b.id)) {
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
      } else if (isAnvilBlock(b.id)) {
        // Crisp stepped 3D forged-iron Anvil icon (Intact / Chipped / Damaged)
        ctx.fillStyle = '#2d3138';
        ctx.fillRect(8, 34, 32, 8);   // wide base foot
        ctx.fillRect(14, 28, 20, 6);  // lower step
        ctx.fillRect(18, 21, 12, 8);  // narrow waist
        ctx.fillRect(6, 10, 36, 11);  // broad forged face
        ctx.fillStyle = '#5c6370';
        ctx.fillRect(8, 11, 32, 4);   // specular top plane
        ctx.fillStyle = '#474d58';
        ctx.fillRect(10, 35, 28, 3);
        ctx.fillStyle = '#7c8594';
        ctx.fillRect(9, 11, 28, 2);
        if (b.id === B.ANVIL_CHIPPED || b.id === B.ANVIL_DAMAGED) {
          ctx.strokeStyle = '#181a1f'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(16, 11); ctx.lineTo(19, 17); ctx.lineTo(17, 20); ctx.stroke();
        }
        if (b.id === B.ANVIL_DAMAGED) {
          ctx.strokeStyle = '#181a1f'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(30, 11); ctx.lineTo(27, 16); ctx.lineTo(31, 20); ctx.stroke();
        }
      } else if (b.render === RENDER.LEVER) {
        // Stone base + angled wooden lever handle
        ctx.fillStyle = '#6d737d';
        ctx.fillRect(14, 32, 20, 9);
        ctx.fillStyle = '#9aa1ad';
        ctx.fillRect(16, 33, 16, 4);
        ctx.strokeStyle = '#6e4722'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(24, 34); ctx.lineTo(34, 13); ctx.stroke();
        ctx.strokeStyle = '#b4804a'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(24, 34); ctx.lineTo(34, 13); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(34, 13, 3.5, 0, Math.PI * 2); ctx.fill();
      } else if (b.render === RENDER.BUTTON) {
        const isStone = b.id === B.STONE_BUTTON;
        ctx.fillStyle = isStone ? '#5c626c' : '#734b26';
        ctx.fillRect(12, 20, 24, 13);
        ctx.fillStyle = isStone ? '#9ea5b0' : '#be8a52';
        ctx.fillRect(14, 18, 20, 9);
      } else if (b.render === RENDER.REPEATER) {
        ctx.fillStyle = '#7c828c';
        ctx.fillRect(7, 29, 34, 10);
        ctx.fillStyle = '#aeb5bf';
        ctx.fillRect(9, 27, 30, 6);
        ctx.fillStyle = '#c81e1e';
        ctx.fillRect(14, 29, 20, 3);
        ctx.fillStyle = '#7a4e26';
        ctx.fillRect(14, 17, 4, 12); ctx.fillRect(30, 17, 4, 12);
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath(); ctx.arc(16, 16, 3.8, 0, Math.PI * 2); ctx.arc(32, 16, 3.8, 0, Math.PI * 2); ctx.fill();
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
      } else if (b.render === RENDER.BREWING) {
        // 3D Alchemy Brewing Stand icon with golden rod & glowing potion phials
        ctx.fillStyle = '#5c626b';
        ctx.fillRect(10, 35, 28, 7);
        ctx.fillStyle = '#808894';
        ctx.fillRect(12, 36, 24, 3);
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(22, 10, 4, 26);
        ctx.fillStyle = '#ffe378';
        ctx.fillRect(23, 10, 2, 25);
        ctx.strokeStyle = '#d99326'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(24, 16); ctx.lineTo(13, 21);
        ctx.moveTo(24, 16); ctx.lineTo(35, 21);
        ctx.stroke();
        ctx.fillStyle = '#c084fc';
        ctx.beginPath(); ctx.arc(13, 28, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(35, 28, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.arc(24, 30, 4, 0, Math.PI * 2); ctx.fill();
      } else if (b.render === RENDER.CAULDRON) {
        // Cast-iron Cauldron with water fill
        ctx.fillStyle = '#2d323a';
        ctx.fillRect(10, 15, 28, 22);
        ctx.fillRect(12, 37, 6, 5);
        ctx.fillRect(30, 37, 6, 5);
        ctx.fillStyle = '#444b57';
        ctx.fillRect(8, 13, 32, 5);
        ctx.fillStyle = '#2889c8';
        ctx.fillRect(13, 14, 22, 4);
      } else if (b.render === RENDER.DOOR) {
        // Full 2-block-tall wooden oak door icon (upper windowed panel + lower panel)
        ctx.drawImage(this.tileCanvases[TEX.DOOR_TOP], 13, 4, 22, 20);
        ctx.drawImage(this.tileCanvases[TEX.DOOR], 13, 24, 22, 20);
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(13, 4, 22, 40);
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
      } else if (b.render === RENDER.STAIR) {
        // Stepped 3D isometric staircase icon
        const tile = this.tileCanvases[b.texSide];
        ctx.save();
        ctx.save();
        ctx.translate(24, 15);
        ctx.transform(0.86, 0.45, -0.86, 0.45, 0, 0);
        ctx.drawImage(tile, 0, 0, 20, 20);
        ctx.restore();
        ctx.save();
        ctx.translate(6.8, 24);
        ctx.transform(0.86, 0.45, 0, 0.52, 0, 0);
        ctx.filter = 'brightness(0.84)';
        ctx.drawImage(tile, 0, 8, 16, 8, 0, 0, 20, 20);
        ctx.restore();
        ctx.save();
        ctx.translate(24, 33);
        ctx.transform(0.86, -0.45, 0, 0.52, 0, 0);
        ctx.filter = 'brightness(0.66)';
        ctx.drawImage(tile, 0, 8, 16, 8, 0, 0, 20, 20);
        ctx.restore();
        ctx.save();
        ctx.translate(24, 6);
        ctx.transform(0.86, 0.45, -0.86, 0.45, 0, 0);
        ctx.drawImage(tile, 0, 0, 16, 8, 0, 0, 20, 10);
        ctx.restore();
        ctx.save();
        ctx.translate(15.4, 19.5);
        ctx.transform(0.86, 0.45, 0, 0.5, 0, 0);
        ctx.filter = 'brightness(0.82)';
        ctx.drawImage(tile, 0, 0, 16, 8, 0, 0, 20, 20);
        ctx.restore();
        ctx.save();
        ctx.translate(32.6, 19.5);
        ctx.transform(0.86, -0.45, 0, 0.5, 0, 0);
        ctx.filter = 'brightness(0.62)';
        ctx.drawImage(tile, 0, 0, 8, 8, 0, 0, 10, 20);
        ctx.restore();
        ctx.restore();
      } else if (b.render === RENDER.BED) {
        this._drawBedIcon(ctx, getBedColorByItemId(b.id));
      } else if (b.render === RENDER.ENCHANT_TABLE) {
        // Obsidian pedestal + crimson arcane cloth + hovering mystic book
        ctx.fillStyle = '#1b1429';
        ctx.fillRect(7, 24, 34, 17);
        ctx.fillStyle = '#2d2045';
        ctx.fillRect(9, 25, 30, 5);
        ctx.fillStyle = '#b81d2c';
        ctx.fillRect(9, 21, 30, 6);
        ctx.fillStyle = '#4de8f5';
        ctx.fillRect(10, 22, 4, 4); ctx.fillRect(34, 22, 4, 4);
        ctx.save();
        ctx.translate(24, 13);
        ctx.rotate(-0.18);
        ctx.fillStyle = '#8b3a2b';
        ctx.fillRect(-9, -4, 18, 8);
        ctx.fillStyle = '#fdf4dc';
        ctx.fillRect(-7, -3, 14, 5);
        ctx.fillStyle = '#c084fc';
        ctx.beginPath(); ctx.arc(0, -1, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (b.render === RENDER.FIRE) {
        ctx.drawImage(this.tileCanvases[TEX.FIRE], 5, 5, 38, 38);
      } else if (b.render === RENDER.CROSS || b.render === RENDER.LADDER || b.render === RENDER.CAMPFIRE || b.render === RENDER.RAIL || b.render === RENDER.PAD || b.render === RENDER.REDSTONE_WIRE || b.id === B.IRON_BARS) {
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
      this._drawItemIcon(ctx, it, opts);
    }

    const url = c.toDataURL();
    this.iconCache.set(cacheKey, url);
    return url;
  }

  _drawItemIcon(ctx, it, opts = null) {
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
        ctx.fillStyle = '#ffffff';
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
      case 'porkchop': {
        // Distinct curved Porkchop cut with pale fat rim, rich marbling, and small ivory bone tab
        ctx.fillStyle = '#5c2c24';
        ctx.beginPath();
        ctx.ellipse(23, 25, 16, 11.5, -0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.ellipse(23, 24.5, 14.2, 9.8, -0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(24, 25.5, 11.5, 7.6, -0.38, 0, Math.PI * 2);
        ctx.fill();
        // Creamy marbling streaks & crisp bone end on upper-left
        ctx.fillStyle = it.accent;
        ctx.fillRect(19, 21, 5, 2.2);
        ctx.fillRect(25, 25, 6, 2.2);
        ctx.fillStyle = '#faf3e6';
        ctx.beginPath();
        ctx.roundRect(10, 27, 7, 5, 2);
        ctx.fill();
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
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(29, 12); ctx.lineTo(34, 5); ctx.stroke();
        ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(34, 5, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#07222b';
        ctx.beginPath(); ctx.arc(24, 24, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = it.color; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(24, 24, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(24, 24); ctx.lineTo(29, 19); ctx.stroke();
        ctx.fillStyle = '#9fffff'; ctx.beginPath(); ctx.arc(27, 21, 1.8, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'charge': {
        // Quarry Mining Blasting Charge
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
      case 'wheat': {
        ctx.strokeStyle = it.accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(12, 38); ctx.lineTo(34, 10); ctx.moveTo(17, 39); ctx.lineTo(38, 15); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(14, 35); ctx.lineTo(34, 10); ctx.moveTo(19, 36); ctx.lineTo(38, 15); ctx.stroke();
        ctx.fillStyle = '#c2410c';
        ctx.fillRect(14, 28, 10, 4);
        break;
      }
      case 'carrot': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.moveTo(32, 14); ctx.lineTo(39, 7); ctx.lineTo(35, 16); ctx.lineTo(42, 13); ctx.lineTo(34, 19); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.lineTo(28, 12); ctx.lineTo(36, 20); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(26, 26); ctx.moveTo(17, 29); ctx.lineTo(21, 32); ctx.stroke();
        break;
      }
      case 'potato': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.ellipse(24, 25, 14, 10, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.ellipse(23, 23, 12, 8.5, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(70,42,16,0.45)';
        ctx.beginPath(); ctx.arc(19, 24, 1.5, 0, Math.PI * 2); ctx.arc(28, 21, 1.3, 0, Math.PI * 2); ctx.arc(25, 28, 1.2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'beetroot': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.ellipse(24, 12, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(24, 26, 11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(18, 33); ctx.lineTo(24, 42); ctx.lineTo(30, 33); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e86882';
        ctx.beginPath(); ctx.arc(20, 23, 3, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'rice': {
        ctx.strokeStyle = it.accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(16, 39); ctx.quadraticCurveTo(18, 22, 32, 12); ctx.moveTo(24, 39); ctx.quadraticCurveTo(28, 24, 37, 18); ctx.stroke();
        ctx.fillStyle = it.color;
        for (const [rx, ry] of [[25, 16], [30, 13], [34, 16], [28, 21], [33, 21], [36, 25], [22, 21]]) {
          ctx.beginPath(); ctx.ellipse(rx, ry, 3.2, 1.8, -0.5, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'bowl': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(24, 26, 15, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.ellipse(24, 25, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.ellipse(20, 23, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case 'leather': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(13, 12); ctx.lineTo(35, 10); ctx.lineTo(38, 24); ctx.lineTo(34, 38); ctx.lineTo(14, 37); ctx.lineTo(10, 24);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(15, 14); ctx.lineTo(33, 13); ctx.lineTo(35, 24); ctx.lineTo(31, 35); ctx.lineTo(16, 34); ctx.lineTo(13, 24);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'bottle': {
        ctx.fillStyle = '#9c6838';
        ctx.fillRect(20, 7, 8, 5);
        ctx.strokeStyle = it.accent; ctx.lineWidth = 2.6;
        ctx.fillStyle = 'rgba(111,216,245,0.45)';
        ctx.beginPath();
        ctx.moveTo(20, 12); ctx.lineTo(28, 12); ctx.lineTo(28, 18); ctx.lineTo(36, 26); ctx.lineTo(36, 37); ctx.lineTo(12, 37); ctx.lineTo(12, 26); ctx.lineTo(20, 18);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = it.color;
        ctx.fillRect(14, 27, 20, 8);
        break;
      }
      case 'eye': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(24, 24, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(24, 24, 9.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.arc(24, 24, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(21, 21, 2.2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'wart': {
        ctx.fillStyle = it.accent;
        ctx.fillRect(13, 27, 22, 11);
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(17, 23, 7, 0, Math.PI * 2); ctx.arc(25, 19, 8.5, 0, Math.PI * 2); ctx.arc(32, 24, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath(); ctx.arc(23, 17, 2.5, 0, Math.PI * 2); ctx.arc(31, 22, 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ember': {
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.moveTo(24, 6); ctx.quadraticCurveTo(38, 18, 34, 34); ctx.quadraticCurveTo(24, 42, 14, 34); ctx.quadraticCurveTo(10, 18, 24, 6); ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.moveTo(24, 14); ctx.quadraticCurveTo(32, 24, 29, 34); ctx.quadraticCurveTo(24, 38, 19, 34); ctx.quadraticCurveTo(16, 24, 24, 14); ctx.fill();
        break;
      }
      case 'potion': {
        // Glowing corked arcane potion flask!
        ctx.fillStyle = '#9c6838';
        ctx.fillRect(20, 6, 8, 5);
        ctx.fillStyle = 'rgba(226,242,255,0.32)';
        ctx.strokeStyle = '#e2f2ff'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(20, 11); ctx.lineTo(28, 11); ctx.lineTo(28, 17);
        ctx.quadraticCurveTo(38, 23, 37, 33);
        ctx.quadraticCurveTo(36, 41, 24, 41);
        ctx.quadraticCurveTo(12, 41, 11, 33);
        ctx.quadraticCurveTo(10, 23, 20, 17);
        ctx.closePath();
        ctx.fill();
        // Potion liquid
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(24, 30, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.arc(24, 33, 8.5, 0.1, Math.PI - 0.1);
        ctx.fill();
        // Glass rim + glint
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.ellipse(18, 26, 2.2, 4.5, -0.35, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'helmet': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.roundRect(10, 12, 28, 24, [10, 10, 3, 3]); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.roundRect(12, 14, 24, 20, [8, 8, 2, 2]); ctx.fill();
        ctx.fillStyle = '#181c24';
        ctx.fillRect(15, 24, 18, 10);
        ctx.fillStyle = it.accent;
        ctx.fillRect(22, 14, 4, 14);
        break;
      }
      case 'chestplate': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(8, 12); ctx.lineTo(18, 10); ctx.lineTo(24, 16); ctx.lineTo(30, 10); ctx.lineTo(40, 12);
        ctx.lineTo(40, 24); ctx.lineTo(34, 24); ctx.lineTo(34, 39); ctx.lineTo(14, 39); ctx.lineTo(14, 24); ctx.lineTo(8, 24);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(10, 14); ctx.lineTo(18, 12); ctx.lineTo(24, 18); ctx.lineTo(30, 12); ctx.lineTo(38, 14);
        ctx.lineTo(38, 22); ctx.lineTo(32, 22); ctx.lineTo(32, 37); ctx.lineTo(16, 37); ctx.lineTo(16, 22); ctx.lineTo(10, 22);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'leggings': {
        ctx.fillStyle = it.accent;
        ctx.fillRect(12, 10, 24, 9);
        ctx.fillRect(12, 19, 10, 20);
        ctx.fillRect(26, 19, 10, 20);
        ctx.fillStyle = it.color;
        ctx.fillRect(14, 12, 20, 6);
        ctx.fillRect(14, 18, 7, 19);
        ctx.fillRect(27, 18, 7, 19);
        break;
      }
      case 'boots': {
        ctx.fillStyle = it.accent;
        ctx.fillRect(9, 17, 12, 20); ctx.fillRect(7, 29, 14, 8);
        ctx.fillRect(27, 17, 12, 20); ctx.fillRect(27, 29, 14, 8);
        ctx.fillStyle = it.color;
        ctx.fillRect(11, 19, 8, 16); ctx.fillRect(9, 31, 10, 4);
        ctx.fillRect(29, 19, 8, 16); ctx.fillRect(29, 31, 10, 4);
        break;
      }
      case 'hoe': {
        handle();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(22, 11);
        ctx.lineTo(38, 12);
        ctx.lineTo(39, 19);
        ctx.lineTo(29, 18);
        ctx.lineTo(27, 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(24, 12);
        ctx.lineTo(36, 13);
        ctx.lineTo(36, 17);
        ctx.lineTo(28, 16);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'flint': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(26, 9); ctx.lineTo(36, 22); ctx.lineTo(31, 37); ctx.lineTo(14, 34); ctx.lineTo(13, 18);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(25, 12); ctx.lineTo(33, 22); ctx.lineTo(28, 33); ctx.lineTo(17, 30); ctx.lineTo(16, 20);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8b95a5';
        ctx.beginPath(); ctx.moveTo(24, 13); ctx.lineTo(29, 20); ctx.lineTo(21, 22); ctx.closePath(); ctx.fill();
        break;
      }
      case 'flint_steel': {
        // Curved iron striker C-arc + dark flint shard + glowing spark!
        ctx.strokeStyle = '#6c7785'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(21, 24, 11, Math.PI * 0.55, Math.PI * 1.65); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.arc(21, 24, 11, Math.PI * 0.55, Math.PI * 1.65); ctx.stroke();
        ctx.fillStyle = '#333842';
        ctx.beginPath(); ctx.moveTo(31, 20); ctx.lineTo(39, 28); ctx.lineTo(33, 38); ctx.lineTo(24, 33); ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(28, 17, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath(); ctx.arc(28, 17, 2.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'shears': {
        // Redesigned Heavy Forged Iron Shears (curved brushed-steel blades, dark spines, brass pivot rivet, leather-wrapped forged tangs — NO red loops!)
        ctx.imageSmoothingEnabled = false;
        // Back curved steel blade (pointing top-left to mid-right)
        ctx.fillStyle = '#4c5664';
        ctx.beginPath();
        ctx.moveTo(22, 24); ctx.quadraticCurveTo(28, 12, 39, 9);
        ctx.quadraticCurveTo(37, 19, 27, 27);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#b9c6d6';
        ctx.beginPath();
        ctx.moveTo(23, 24); ctx.quadraticCurveTo(28, 14, 37, 11);
        ctx.quadraticCurveTo(35, 18, 27, 25);
        ctx.closePath(); ctx.fill();
        // Front overlapping curved brushed-steel blade (pointing top-left)
        ctx.fillStyle = '#535e6e';
        ctx.beginPath();
        ctx.moveTo(26, 25); ctx.quadraticCurveTo(20, 12, 10, 10);
        ctx.quadraticCurveTo(11, 20, 21, 28);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#dde7f2';
        ctx.beginPath();
        ctx.moveTo(25, 25); ctx.quadraticCurveTo(20, 14, 12, 12);
        ctx.quadraticCurveTo(13, 19, 21, 26);
        ctx.closePath(); ctx.fill();
        // Bright silver beveled cutting edge highlights
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(25, 24); ctx.quadraticCurveTo(20, 15, 12.5, 12.5);
        ctx.moveTo(24, 24); ctx.quadraticCurveTo(29, 15, 36.5, 11.5);
        ctx.stroke();
        // Stout curved forged-iron tangs + dark leather-wrapped grips
        ctx.strokeStyle = '#47515e'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(23, 26); ctx.quadraticCurveTo(14, 30, 12, 39);
        ctx.moveTo(25, 26); ctx.quadraticCurveTo(34, 30, 36, 39);
        ctx.stroke();
        ctx.strokeStyle = '#6d472b'; ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(19, 29); ctx.quadraticCurveTo(14, 33, 12.5, 38.5);
        ctx.moveTo(29, 29); ctx.quadraticCurveTo(34, 33, 35.5, 38.5);
        ctx.stroke();
        // Stitched leather grip bands
        ctx.strokeStyle = '#3f2614'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(14, 33); ctx.lineTo(18, 34);
        ctx.moveTo(12, 36); ctx.lineTo(16, 37);
        ctx.moveTo(30, 34); ctx.lineTo(34, 33);
        ctx.moveTo(32, 37); ctx.lineTo(36, 36);
        ctx.stroke();
        // Prominent brass/bronze central pivot rivet
        ctx.fillStyle = '#8f6218';
        ctx.beginPath(); ctx.arc(24, 25, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e5b842';
        ctx.beginPath(); ctx.arc(24, 25, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(23.2, 24.2, 1.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'bucket':
      case 'water_bucket':
      case 'lava_bucket':
      case 'milk_bucket': {
        // Tapered forged iron bucket body + specular rim + liquid contents (Water / Lava / Milk)
        ctx.fillStyle = '#5c6675';
        ctx.beginPath();
        ctx.moveTo(10, 14); ctx.lineTo(38, 14); ctx.lineTo(33, 39); ctx.lineTo(15, 39);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#cfd8e3';
        ctx.beginPath();
        ctx.moveTo(12, 16); ctx.lineTo(36, 16); ctx.lineTo(31.5, 37); ctx.lineTo(16.5, 37);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#edf3f8';
        ctx.beginPath();
        ctx.moveTo(15, 17); ctx.lineTo(20, 17); ctx.lineTo(19, 36); ctx.lineTo(17, 36);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8b96a6';
        ctx.beginPath(); ctx.ellipse(24, 15, 14, 4.8, 0, 0, Math.PI * 2); ctx.fill();
        if (it.icon === 'water_bucket') {
          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath(); ctx.ellipse(24, 15, 11.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath(); ctx.ellipse(22, 14.5, 6.2, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        } else if (it.icon === 'lava_bucket') {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath(); ctx.ellipse(24, 15, 11.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.ellipse(23, 14.8, 6.5, 1.9, 0, 0, Math.PI * 2); ctx.fill();
        } else if (it.icon === 'milk_bucket') {
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.ellipse(24, 15, 11.4, 3.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(22, 14.4, 6.5, 2.0, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#47515e';
          ctx.beginPath(); ctx.ellipse(24, 15, 11, 3.4, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#9aa6b5'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(24, 14, 12, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        break;
      }
      case 'saddle': {
        ctx.fillStyle = '#5a2e14';
        ctx.beginPath();
        ctx.moveTo(9, 25); ctx.quadraticCurveTo(14, 12, 24, 16);
        ctx.quadraticCurveTo(34, 11, 39, 24);
        ctx.lineTo(36, 33); ctx.lineTo(12, 33);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(11, 24); ctx.quadraticCurveTo(15, 14, 24, 18);
        ctx.quadraticCurveTo(33, 13, 37, 23);
        ctx.lineTo(34, 30); ctx.lineTo(14, 30);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3b1c0b';
        ctx.fillRect(21, 22, 6, 15);
        ctx.fillStyle = it.accent;
        ctx.fillRect(20, 27, 8, 5);
        ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 2.6;
        ctx.strokeRect(12, 33, 6, 7);
        ctx.strokeRect(30, 33, 6, 7);
        break;
      }
      case 'bow': {
        ctx.strokeStyle = it.accent; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(11, 35); ctx.lineTo(35, 11); ctx.stroke();
        ctx.strokeStyle = '#5c3818'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(11, 35); ctx.quadraticCurveTo(38, 38, 35, 11); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(11, 35); ctx.quadraticCurveTo(38, 38, 35, 11); ctx.stroke();
        break;
      }
      case 'crossbow': {
        const isLoaded = Boolean(opts && opts.charged);
        // Stock rail
        ctx.strokeStyle = '#5c3818'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(11, 37); ctx.lineTo(35, 13); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(11, 37); ctx.lineTo(35, 13); ctx.stroke();
        // Steel prod limbs (pulled tighter when loaded!)
        ctx.strokeStyle = '#586474'; ctx.lineWidth = 5.5;
        ctx.beginPath();
        if (isLoaded) { ctx.moveTo(10, 17); ctx.quadraticCurveTo(30, 16, 31, 38); }
        else { ctx.moveTo(14, 12); ctx.quadraticCurveTo(32, 16, 36, 34); }
        ctx.stroke();
        ctx.strokeStyle = it.accent; ctx.lineWidth = 3;
        ctx.beginPath();
        if (isLoaded) { ctx.moveTo(10, 17); ctx.quadraticCurveTo(30, 16, 31, 38); }
        else { ctx.moveTo(14, 12); ctx.quadraticCurveTo(32, 16, 36, 34); }
        ctx.stroke();
        // String (straight when unloaded, deeply cocked to trigger latch when loaded!)
        ctx.strokeStyle = isLoaded ? '#fef08a' : '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath();
        if (isLoaded) { ctx.moveTo(10, 17); ctx.lineTo(17, 31); ctx.lineTo(31, 38); }
        else { ctx.moveTo(14, 12); ctx.lineTo(36, 34); }
        ctx.stroke();
        // Nocked steel bolt when loaded!
        if (isLoaded) {
          ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(18, 30); ctx.lineTo(37, 11); ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.moveTo(41, 7); ctx.lineTo(32, 10); ctx.lineTo(38, 16); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'trident': {
        // Sea-teal sculpted three-pronged Trident with dark grip wrap & bright cyan-silver tines!
        ctx.strokeStyle = '#185450'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.lineTo(31, 17); ctx.stroke();
        ctx.strokeStyle = '#47c9b8'; ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.lineTo(31, 17); ctx.stroke();
        // Dark leather grip wrap
        ctx.strokeStyle = '#243440'; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(20, 28); ctx.stroke();
        // Crossbar guard
        ctx.strokeStyle = '#2c8a80'; ctx.lineWidth = 4.8;
        ctx.beginPath(); ctx.moveTo(23, 13); ctx.lineTo(35, 25); ctx.stroke();
        // Three gleaming prongs
        ctx.strokeStyle = '#a8f5e8'; ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(30, 18); ctx.lineTo(40, 8);   // center prong
        ctx.moveTo(24, 14); ctx.lineTo(33, 5);   // upper prong
        ctx.moveTo(34, 24); ctx.lineTo(43, 15);  // lower prong
        ctx.stroke();
        break;
      }
      case 'fishing_rod': {
        // Curved wooden fishing pole + hanging line + red/white bobber & silver hook
        ctx.strokeStyle = '#5c3818'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.quadraticCurveTo(22, 22, 35, 10); ctx.stroke();
        ctx.strokeStyle = '#a87442'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.quadraticCurveTo(22, 22, 35, 10); ctx.stroke();
        // Hanging line
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(35, 10); ctx.lineTo(35, 34); ctx.stroke();
        // Red & white bobber
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(35, 28, 3.8, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(35, 28, 3.8, 0, Math.PI); ctx.fill();
        // Silver J-hook
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(33, 35, 3, 0, Math.PI); ctx.stroke();
        break;
      }
      case 'totem': {
        // Golden winged Totem of Undying idol with glowing green emerald eyes!
        ctx.fillStyle = '#a66d10';
        ctx.fillRect(15, 7, 18, 15);    // head border
        ctx.fillRect(8, 21, 32, 9);     // outstretched golden wings/arms
        ctx.fillRect(16, 22, 16, 19);   // torso & base
        ctx.fillStyle = '#f7c93b';
        ctx.fillRect(17, 9, 14, 12);
        ctx.fillRect(10, 22, 28, 6);
        ctx.fillRect(18, 22, 12, 17);
        ctx.fillStyle = '#fff099';
        ctx.fillRect(19, 10, 10, 4);
        ctx.fillRect(12, 23, 6, 3); ctx.fillRect(30, 23, 6, 3);
        // Glowing emerald eyes
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(18, 14, 4, 4); ctx.fillRect(26, 14, 4, 4);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(19, 15, 2, 2); ctx.fillRect(27, 15, 2, 2);
        // Chest jewel
        ctx.fillStyle = '#b45309';
        ctx.fillRect(21, 27, 6, 6);
        break;
      }
      case 'charcoal': {
        // Matte dark brownish-charcoal lump (distinct from shiny black Coal!)
        ctx.fillStyle = '#2d241e';
        ctx.beginPath();
        ctx.moveTo(15, 14); ctx.lineTo(31, 11); ctx.lineTo(37, 23); ctx.lineTo(32, 36); ctx.lineTo(15, 35); ctx.lineTo(10, 24);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4f4137';
        ctx.beginPath();
        ctx.moveTo(16, 16); ctx.lineTo(29, 14); ctx.lineTo(33, 23); ctx.lineTo(28, 32); ctx.lineTo(17, 31); ctx.lineTo(14, 23);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#746050';
        ctx.fillRect(18, 17, 8, 4);
        ctx.fillRect(16, 24, 11, 3);
        break;
      }
      case 'bed': {
        this._drawBedIcon(ctx, getBedColorByItemId(it.id));
        break;
      }
      case 'prismarine_shard': {
        ctx.fillStyle = '#2c756c';
        ctx.beginPath(); ctx.moveTo(24, 7); ctx.lineTo(37, 19); ctx.lineTo(31, 39); ctx.lineTo(14, 34); ctx.lineTo(12, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#53b8a6';
        ctx.beginPath(); ctx.moveTo(24, 10); ctx.lineTo(33, 20); ctx.lineTo(28, 35); ctx.lineTo(16, 31); ctx.lineTo(16, 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#9be8da';
        ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(29, 20); ctx.lineTo(21, 24); ctx.closePath(); ctx.fill();
        break;
      }
      case 'prismarine_crystals': {
        for (const [cx, cy, r] of [[18, 28, 7], [29, 20, 8], [26, 33, 6]]) {
          ctx.fillStyle = '#4ecdc4';
          ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.8, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.8, cy); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#d8fff8';
          ctx.beginPath(); ctx.arc(cx - 1, cy - 1, r * 0.4, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'rotten_flesh': {
        ctx.fillStyle = '#4b3f22';
        ctx.beginPath(); ctx.roundRect(10, 14, 28, 20, 6); ctx.fill();
        ctx.fillStyle = '#736034';
        ctx.beginPath(); ctx.roundRect(12, 16, 24, 16, 4); ctx.fill();
        ctx.fillStyle = '#507834';
        ctx.fillRect(15, 19, 8, 6); ctx.fillRect(26, 24, 7, 5);
        break;
      }
      case 'slimeball': {
        ctx.fillStyle = '#3da330';
        ctx.beginPath(); ctx.arc(24, 25, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#72eb60';
        ctx.beginPath(); ctx.arc(23, 24, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c8ffc0';
        ctx.beginPath(); ctx.arc(19, 19, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'clay_ball': {
        ctx.fillStyle = '#6d788a';
        ctx.beginPath(); ctx.arc(24, 25, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9ca8ba';
        ctx.beginPath(); ctx.arc(23, 23, 9.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c7d1e0';
        ctx.beginPath(); ctx.arc(20, 19, 3, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'paper': {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.moveTo(12, 14); ctx.lineTo(34, 10); ctx.lineTo(37, 35); ctx.lineTo(14, 39); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8f6f0';
        ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(32, 13); ctx.lineTo(34, 33); ctx.lineTo(16, 36); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(18, 20, 12, 2); ctx.fillRect(18, 25, 10, 2); ctx.fillRect(18, 30, 8, 2);
        break;
      }
      case 'compass': {
        ctx.fillStyle = '#5c6675';
        ctx.beginPath(); ctx.arc(24, 24, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfd8e3';
        ctx.beginPath(); ctx.arc(24, 24, 12.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(24, 24, 9.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(24, 15); ctx.lineTo(27, 24); ctx.lineTo(21, 24); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(24, 33); ctx.lineTo(27, 24); ctx.lineTo(21, 24); ctx.closePath(); ctx.fill();
        break;
      }
      case 'golden_apple':
      case 'enchanted_golden_apple': {
        const isEnch = it.icon === 'enchanted_golden_apple';
        ctx.fillStyle = isEnch ? '#a855f7' : '#b45309';
        ctx.beginPath(); ctx.arc(24, 27, 13.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd942';
        ctx.beginPath(); ctx.arc(24, 27, 11.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isEnch ? '#f0abfc' : '#fff3b0';
        ctx.beginPath(); ctx.arc(20, 22, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(22, 10, 4, 6);
        break;
      }
      case 'cookie': {
        ctx.fillStyle = '#9c6428';
        ctx.beginPath(); ctx.arc(24, 25, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d49a54';
        ctx.beginPath(); ctx.arc(24, 24, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a2511';
        for (const [cx, cy] of [[19, 20], [28, 19], [23, 27], [18, 29], [29, 28]]) {
          ctx.fillRect(cx, cy, 3, 3);
        }
        break;
      }
      case 'kelp': {
        ctx.fillStyle = '#243d22';
        ctx.fillRect(14, 12, 20, 26);
        ctx.fillStyle = '#3d6338';
        ctx.fillRect(16, 14, 16, 22);
        ctx.fillStyle = '#56854d';
        ctx.fillRect(19, 16, 4, 18); ctx.fillRect(26, 17, 3, 16);
        break;
      }
      case 'nugget': {
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.roundRect(16, 16, 16, 16, 4); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.roundRect(18, 18, 12, 12, 3); ctx.fill();
        break;
      }
      case 'arrow': {
        ctx.strokeStyle = '#754e28'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(11, 37); ctx.lineTo(35, 13); ctx.stroke();
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.moveTo(39, 9); ctx.lineTo(29, 12); ctx.lineTo(36, 19); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(10, 32); ctx.lineTo(14, 34);
        ctx.moveTo(14, 38); ctx.lineTo(16, 34);
        ctx.moveTo(7, 35); ctx.lineTo(11, 37);
        ctx.stroke();
        break;
      }
      case 'shield': {
        ctx.fillStyle = '#6b7785';
        ctx.beginPath();
        ctx.moveTo(11, 8); ctx.lineTo(37, 8); ctx.lineTo(37, 29); ctx.lineTo(24, 41); ctx.lineTo(11, 29);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(13, 10); ctx.lineTo(35, 10); ctx.lineTo(35, 28); ctx.lineTo(24, 38); ctx.lineTo(13, 28);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(16, 13); ctx.lineTo(32, 13); ctx.lineTo(32, 27); ctx.lineTo(24, 34); ctx.lineTo(16, 27);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#7a5229'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(21, 13); ctx.lineTo(21, 31); ctx.moveTo(27, 13); ctx.lineTo(27, 31); ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(24, 22, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'feather': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(37, 9); ctx.quadraticCurveTo(36, 26, 19, 32); ctx.quadraticCurveTo(19, 15, 37, 9);
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(36, 10); ctx.quadraticCurveTo(33, 24, 21, 29); ctx.quadraticCurveTo(22, 17, 36, 10);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(10, 38); ctx.lineTo(35, 11); ctx.stroke();
        break;
      }
      case 'book':
      case 'enchanted_book': {
        const isEnch = it.icon === 'enchanted_book';
        ctx.fillStyle = isEnch ? '#4c1d95' : '#5e321a';
        ctx.beginPath(); ctx.roundRect(11, 9, 26, 30, 4); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.roundRect(14, 11, 22, 26, 3); ctx.fill();
        ctx.fillStyle = '#f8f1dc';
        ctx.fillRect(32, 13, 3, 22);
        if (isEnch) {
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(14, 21, 21, 5);
          ctx.fillStyle = '#e879f9';
          ctx.beginPath(); ctx.arc(24, 23.5, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(23, 22.5, 1.6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = it.accent;
          ctx.fillRect(18, 15, 11, 3);
          ctx.fillRect(18, 21, 8, 2);
        }
        break;
      }
      case 'xp_bottle': {
        ctx.fillStyle = '#9c6838';
        ctx.fillRect(20, 6, 8, 5);
        ctx.strokeStyle = '#e2f2ff'; ctx.lineWidth = 2.2;
        ctx.fillStyle = 'rgba(132,255,59,0.22)';
        ctx.beginPath();
        ctx.moveTo(20, 11); ctx.lineTo(28, 11); ctx.lineTo(28, 17);
        ctx.quadraticCurveTo(38, 23, 37, 33);
        ctx.quadraticCurveTo(36, 41, 24, 41);
        ctx.quadraticCurveTo(12, 41, 11, 33);
        ctx.quadraticCurveTo(10, 23, 20, 17);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(24, 30, 10.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = it.accent;
        ctx.beginPath(); ctx.arc(22, 27, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(19, 25, 2.2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'seeds': {
        for (const [sx, sy, rot] of [[17, 29, -0.4], [25, 22, 0.25], [31, 31, -0.15], [21, 17, 0.5]]) {
          ctx.save();
          ctx.translate(sx, sy); ctx.rotate(rot);
          ctx.fillStyle = it.color;
          ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 5.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = it.accent;
          ctx.beginPath(); ctx.ellipse(-0.8, -1, 1.3, 2.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'boat':
      case 'boat_chest': {
        ctx.fillStyle = it.accent;
        ctx.beginPath();
        ctx.moveTo(7, 25);
        ctx.lineTo(41, 25);
        ctx.lineTo(35, 37);
        ctx.lineTo(13, 37);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.moveTo(10, 23);
        ctx.lineTo(38, 23);
        ctx.lineTo(33, 33);
        ctx.lineTo(15, 33);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5c3c1e';
        ctx.fillRect(15, 26, 18, 4);
        if (it.icon === 'boat_chest') {
          ctx.fillStyle = '#7c4c1f';
          ctx.fillRect(16, 11, 16, 14);
          ctx.fillStyle = '#b47738';
          ctx.fillRect(18, 13, 12, 10);
          ctx.fillStyle = '#2d231a';
          ctx.fillRect(16, 17, 16, 2);
          ctx.fillStyle = '#f5d259';
          ctx.fillRect(22, 16, 4, 4);
        } else {
          ctx.strokeStyle = '#e0b878';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(15, 23); ctx.lineTo(29, 11);
          ctx.moveTo(33, 23); ctx.lineTo(19, 11);
          ctx.stroke();
        }
        break;
      }
      case 'honeycomb': {
        ctx.fillStyle = '#c97a12';
        ctx.fillRect(10, 12, 28, 24);
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(12, 10, 24, 28);
        ctx.fillStyle = '#ffd966';
        for (const [hx, hy] of [[15, 14], [24, 14], [19, 21], [28, 21], [15, 28], [24, 28]]) {
          ctx.fillRect(hx, hy, 6, 5);
        }
        ctx.fillStyle = '#a85f0a';
        for (const [hx, hy] of [[17, 16], [26, 16], [21, 23], [17, 30], [26, 30]]) {
          ctx.fillRect(hx, hy, 2, 2);
        }
        break;
      }
      case 'honey_bottle': {
        ctx.fillStyle = '#b9d9eb';
        ctx.fillRect(19, 7, 10, 6);
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(20, 5, 8, 4);
        ctx.fillStyle = '#c8e6f5';
        ctx.fillRect(13, 13, 22, 26);
        ctx.fillStyle = '#e89014';
        ctx.fillRect(15, 17, 18, 20);
        ctx.fillStyle = '#ffd452';
        ctx.fillRect(16, 18, 16, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(16, 20, 3, 12);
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
