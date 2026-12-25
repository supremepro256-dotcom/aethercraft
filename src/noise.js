// ============================================================================
// AETHERCRAFT — Deterministic Seeded Noise & PRNG (2D/3D Simplex-like + fBM)
// ============================================================================

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashCoords(seed, x, z, salt = 0) {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function stringToSeed(str) {
  if (typeof str === 'number') return str | 0;
  const s = String(str || 'AETHER-2026');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

// Fast seeded 2D & 3D Gradient / Perlin Noise
export class Noise {
  constructor(seed = 1337) {
    this.seed = seed | 0;
    const rand = mulberry32(this.seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    this.perm = new Uint8Array(512);
    this.perm12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
      this.perm12[i] = this.perm[i] % 12;
    }
  }

  static GRAD3 = [
    [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
    [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
    [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
  ];

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const perm = this.perm;
    const perm12 = this.perm12;
    const G = Noise.GRAD3;

    const aa = perm12[perm[X] + Y];
    const ab = perm12[perm[X] + Y + 1];
    const ba = perm12[perm[X + 1] + Y];
    const bb = perm12[perm[X + 1] + Y + 1];

    const gAA = G[aa][0] * xf + G[aa][1] * yf;
    const gBA = G[ba][0] * (xf - 1) + G[ba][1] * yf;
    const gAB = G[ab][0] * xf + G[ab][1] * (yf - 1);
    const gBB = G[bb][0] * (xf - 1) + G[bb][1] * (yf - 1);

    const x1 = gAA + u * (gBA - gAA);
    const x2 = gAB + u * (gBB - gAB);
    return x1 + v * (x2 - x1);
  }

  noise3D(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const zf = z - Math.floor(z);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);

    const perm = this.perm;
    const perm12 = this.perm12;
    const G = Noise.GRAD3;

    const A = perm[X] + Y;
    const AA = perm[A] + Z;
    const AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y;
    const BA = perm[B] + Z;
    const BB = perm[B + 1] + Z;

    const dot = (idx, dx, dy, dz) => {
      const g = G[perm12[idx]];
      return g[0] * dx + g[1] * dy + g[2] * dz;
    };

    const x1 = dot(AA, xf, yf, zf) + u * (dot(BA, xf - 1, yf, zf) - dot(AA, xf, yf, zf));
    const x2 = dot(AB, xf, yf - 1, zf) + u * (dot(BB, xf - 1, yf - 1, zf) - dot(AB, xf, yf - 1, zf));
    const y1 = x1 + v * (x2 - x1);

    const x3 = dot(AA + 1, xf, yf, zf - 1) + u * (dot(BA + 1, xf - 1, yf, zf - 1) - dot(AA + 1, xf, yf, zf - 1));
    const x4 = dot(AB + 1, xf, yf - 1, zf - 1) + u * (dot(BB + 1, xf - 1, yf - 1, zf - 1) - dot(AB + 1, xf, yf - 1, zf - 1));
    const y2 = x3 + v * (x4 - x3);

    return y1 + w * (y2 - y1);
  }

  fbm2D(x, y, octaves = 4, lacunarity = 2.0, gain = 0.5) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * this.noise2D(x * freq, y * freq);
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return sum / norm;
  }

  ridged2D(x, y, octaves = 4) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1.0 - Math.abs(this.noise2D(x * freq, y * freq));
      sum += amp * n * n;
      norm += amp;
      freq *= 2.1;
      amp *= 0.48;
    }
    return sum / norm;
  }
}
