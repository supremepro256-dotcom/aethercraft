// ============================================================================
// AETHERCRAFT — 7 Distinct Biomes, Climate Blending & Terrain Heightfield
// ============================================================================

import { B, SEA_LEVEL } from './constants.js';
import { Noise } from './noise.js';

export const BIOME = {
  HIGHLANDS: 0,
  ALPINE: 1,
  DESERT: 2,
  SAKURA: 3,
  AUTUMN: 4,
  LAGOON: 5,
  VOLCANIC: 6,
};

export const BIOME_INFO = [
  {
    id: BIOME.HIGHLANDS,
    name: 'Emerald Highlands',
    subtitle: 'Rolling Meadows & Oak Valleys',
    grassColor: [0.46, 0.74, 0.30],
    foliageColor: [0.36, 0.68, 0.25],
    waterColor: [0.10, 0.48, 0.68],
    fogTint: [0.95, 0.98, 1.0],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.012,
    treeKind: 'oak',
  },
  {
    id: BIOME.ALPINE,
    name: 'Alpine Snowpeaks',
    subtitle: 'Glacial Ridges & Whispering Pines',
    grassColor: [0.38, 0.56, 0.44],
    foliageColor: [0.24, 0.48, 0.36],
    waterColor: [0.09, 0.35, 0.58],
    fogTint: [0.90, 0.95, 1.05],
    topBlock: B.SNOW_GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.016,
    treeKind: 'spruce',
  },
  {
    id: BIOME.DESERT,
    name: 'Sunbaked Dunes',
    subtitle: 'Golden Sands & Red Mesa Plateaus',
    grassColor: [0.76, 0.68, 0.34],
    foliageColor: [0.58, 0.62, 0.26],
    waterColor: [0.14, 0.62, 0.66],
    fogTint: [1.08, 0.99, 0.86],
    topBlock: B.SAND,
    subBlock: B.SANDSTONE,
    treeDensity: 0.004,
    treeKind: 'cactus',
  },
  {
    id: BIOME.SAKURA,
    name: 'Sakura Blossom Grove',
    subtitle: 'Petals in the Mountain Breeze',
    grassColor: [0.52, 0.78, 0.42],
    foliageColor: [0.95, 0.68, 0.78],
    waterColor: [0.14, 0.56, 0.72],
    fogTint: [1.04, 0.96, 1.0],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.017,
    treeKind: 'sakura',
  },
  {
    id: BIOME.AUTUMN,
    name: 'Amber Autumn Woods',
    subtitle: 'Crimson Canopies & Glowing Hollows',
    grassColor: [0.68, 0.64, 0.28],
    foliageColor: [0.85, 0.46, 0.18],
    waterColor: [0.12, 0.44, 0.58],
    fogTint: [1.06, 0.95, 0.86],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.018,
    treeKind: 'autumn',
  },
  {
    id: BIOME.LAGOON,
    name: 'Coral Archipelago',
    subtitle: 'Turquoise Reefs & Jungle Isles',
    grassColor: [0.34, 0.80, 0.36],
    foliageColor: [0.24, 0.74, 0.30],
    waterColor: [0.06, 0.72, 0.76],
    fogTint: [0.92, 1.02, 1.04],
    topBlock: B.GRASS,
    subBlock: B.SAND,
    treeDensity: 0.015,
    treeKind: 'jungle',
  },
  {
    id: BIOME.VOLCANIC,
    name: 'Obsidian Caldera',
    subtitle: 'Basalt Spires & Magma Fissures',
    grassColor: [0.42, 0.38, 0.34],
    foliageColor: [0.36, 0.34, 0.30],
    waterColor: [0.20, 0.28, 0.36],
    fogTint: [1.05, 0.88, 0.80],
    topBlock: B.BASALT,
    subBlock: B.BASALT,
    treeDensity: 0.0,
    treeKind: 'none',
  },
];

export class TerrainSampler {
  constructor(seed) {
    this.seed = seed;
    this.nCont = new Noise(seed ^ 0x1a2b3c4d);
    this.nErosion = new Noise(seed ^ 0x5e6f7a8b);
    this.nRidge = new Noise(seed ^ 0x2c3d4e5f);
    this.nTemp = new Noise(seed ^ 0x6b7c8d9e);
    this.nHumid = new Noise(seed ^ 0x4f3e2d1c);
    this.nDetail = new Noise(seed ^ 0x77aa55cc);
    this.nCave = new Noise(seed ^ 0x13579bdf);
    this.nOre = new Noise(seed ^ 0x2468ace0);
  }

  sampleColumn(wx, wz) {
    // Keep spawn region (within ~50 blocks of 0,0) scenic: Emerald Highlands / Sakura valley overlooking water & mountains!
    const distOrigin = Math.hypot(wx, wz);
    const spawnBlend = Math.min(1, Math.max(0, (distOrigin - 28) / 64));

    const tempRaw = this.nTemp.fbm2D(wx * 0.0028, wz * 0.0028, 3);
    const humidRaw = this.nHumid.fbm2D(wx * 0.0028 + 31.4, wz * 0.0028 - 17.2, 3);
    const contRaw = this.nCont.fbm2D(wx * 0.0034, wz * 0.0034, 4);
    const ridgeRaw = this.nRidge.ridged2D(wx * 0.0052, wz * 0.0052, 4);
    const detail = this.nDetail.fbm2D(wx * 0.018, wz * 0.018, 3);
    const riverNoise = Math.abs(this.nErosion.fbm2D(wx * 0.0042 + 9.1, wz * 0.0042 - 4.7, 3));

    // Blend spawn climate & ridge gently toward scenic Highlands clearing near origin, with dramatic peaks rising nearby
    const temp = tempRaw * spawnBlend + 0.10 * (1 - spawnBlend);
    const humid = humidRaw * spawnBlend + 0.14 * (1 - spawnBlend);
    const cont = contRaw * spawnBlend + 0.22 * (1 - spawnBlend);
    const ridge = ridgeRaw * Math.min(1, Math.max(0, (distOrigin - 18) / 48)) + 0.32 * (1 - Math.min(1, Math.max(0, (distOrigin - 18) / 48)));

    // Choose biome from climate + continentalness
    let biomeId = BIOME.HIGHLANDS;
    if (cont < -0.22) {
      biomeId = BIOME.LAGOON;
    } else if (temp > 0.34 && humid < -0.22 && ridge > 0.56) {
      biomeId = BIOME.VOLCANIC;
    } else if (temp > 0.24 && humid < 0.04) {
      biomeId = BIOME.DESERT;
    } else if (temp < -0.22 || (ridge > 0.66 && cont > 0.18)) {
      biomeId = BIOME.ALPINE;
    } else if (humid > 0.26 && temp > -0.08 && temp < 0.26) {
      biomeId = BIOME.SAKURA;
    } else if (temp < 0.02 && humid > 0.02) {
      biomeId = BIOME.AUTUMN;
    } else if (temp > 0.16 && humid > 0.18) {
      biomeId = BIOME.LAGOON;
    }

    // Compute sculptural elevation with dramatic mountain peaks, terraced mesas, and winding rivers
    let h = SEA_LEVEL + 4 + cont * 20 + detail * 6;

    // Mountain amplification
    const mtnFactor = Math.max(0, ridge - 0.38) * 1.65;
    if (biomeId === BIOME.ALPINE) {
      h += mtnFactor * 36 + 6;
    } else if (biomeId === BIOME.VOLCANIC) {
      h += mtnFactor * 28 + 4;
    } else if (biomeId === BIOME.DESERT) {
      // Dunes + terraced red mesa plateaus
      const mesa = Math.max(0, ridge - 0.55);
      const terrace = mesa > 0 ? Math.floor(mesa * 24 / 4) * 4 : 0;
      h += detail * 4 + terrace;
    } else if (biomeId === BIOME.LAGOON) {
      h = SEA_LEVEL - 4 + cont * 16 + detail * 5 + mtnFactor * 14;
    } else {
      h += mtnFactor * 22;
    }

    // Winding rivers carved gently through lowlands
    if (riverNoise < 0.055 && h > SEA_LEVEL - 2 && h < SEA_LEVEL + 22) {
      const rT = 1.0 - riverNoise / 0.055;
      const smooth = rT * rT * (3 - 2 * rT);
      h = h * (1 - smooth) + (SEA_LEVEL - 4) * smooth;
    }

    // Gently level a small scenic clearing right at (0, 0) for spawn safety
    if (distOrigin < 14) {
      const s = 1 - distOrigin / 14;
      const targetH = Math.max(SEA_LEVEL + 5, Math.min(SEA_LEVEL + 11, h));
      h = h * (1 - s * 0.65) + targetH * (s * 0.65);
    }

    const height = Math.max(8, Math.min(86, Math.round(h)));

    // Smooth blended grass & foliage colors across climate
    const info = BIOME_INFO[biomeId];
    return {
      biomeId,
      info,
      height,
      temp,
      humid,
      ridge,
      isMesa: biomeId === BIOME.DESERT && ridge > 0.58,
      isRiver: riverNoise < 0.048,
    };
  }

  // Search spiral around (wx, wz) to locate the nearest coordinates of a requested biome
  findBiomeNear(targetBiomeId, startX, startZ, maxRadius = 1200) {
    const step = 28;
    for (let r = step; r <= maxRadius; r += step) {
      const samples = Math.max(12, Math.floor((2 * Math.PI * r) / step));
      for (let i = 0; i < samples; i++) {
        const ang = (i / samples) * Math.PI * 2;
        const x = Math.round(startX + Math.cos(ang) * r);
        const z = Math.round(startZ + Math.sin(ang) * r);
        const col = this.sampleColumn(x, z);
        if (col.biomeId === targetBiomeId && col.height >= SEA_LEVEL + 1) {
          return { x, y: col.height + 2, z, height: col.height };
        }
      }
    }
    return null;
  }
}
