// ============================================================================
// AETHERCRAFT — 9 Distinct Biomes, Realistic Dunes & Oases, Witchwood Mire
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
  SWAMP: 7,
  SAVANNA: 8,
};

export const BIOME_INFO = [
  {
    id: BIOME.HIGHLANDS,
    name: 'Emerald Highlands',
    subtitle: 'Rolling Meadows, Villages & Oak Valleys',
    grassColor: [0.46, 0.74, 0.30],
    foliageColor: [0.36, 0.68, 0.25],
    waterColor: [0.10, 0.48, 0.68],
    sandColor: [0.99, 0.98, 0.95],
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
    sandColor: [0.94, 0.96, 0.98],
    fogTint: [0.90, 0.95, 1.05],
    topBlock: B.SNOW_GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.016,
    treeKind: 'spruce',
  },
  {
    id: BIOME.DESERT,
    name: 'Sunbaked Dunes',
    subtitle: 'Wind-Sculpted Erg Dunes, Oases & Sun Temples',
    grassColor: [0.42, 0.74, 0.32],
    foliageColor: [0.32, 0.68, 0.26],
    waterColor: [0.08, 0.64, 0.68],
    sandColor: [1.02, 0.98, 0.92],
    fogTint: [1.08, 0.98, 0.85],
    topBlock: B.SAND,
    subBlock: B.SANDSTONE,
    treeDensity: 0.0045,
    treeKind: 'cactus',
  },
  {
    id: BIOME.SAKURA,
    name: 'Sakura Blossom Grove',
    subtitle: 'Petals in the Mountain Breeze',
    grassColor: [0.52, 0.78, 0.42],
    foliageColor: [0.95, 0.68, 0.78],
    waterColor: [0.14, 0.56, 0.72],
    sandColor: [1.00, 0.97, 0.96],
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
    sandColor: [1.00, 0.96, 0.90],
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
    sandColor: [1.00, 0.99, 0.96],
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
    sandColor: [0.88, 0.86, 0.85],
    fogTint: [1.05, 0.88, 0.80],
    topBlock: B.BASALT,
    subBlock: B.BASALT,
    treeDensity: 0.0,
    treeKind: 'none',
  },
  {
    id: BIOME.SWAMP,
    name: 'Witchwood Mire',
    subtitle: 'Arcane Bogs, Hanging Vines & Witch Huts',
    grassColor: [0.30, 0.49, 0.28],
    foliageColor: [0.22, 0.44, 0.25],
    waterColor: [0.12, 0.38, 0.30],
    sandColor: [0.93, 0.94, 0.89],
    fogTint: [0.86, 0.95, 0.92],
    topBlock: B.GRASS,
    subBlock: B.MUD,
    treeDensity: 0.014,
    treeKind: 'swamp',
  },
  {
    id: BIOME.SAVANNA,
    name: 'Red Mesa & Savanna',
    subtitle: 'Acacia Steppe & Layered Sandstone Canyons',
    grassColor: [0.72, 0.65, 0.26],
    foliageColor: [0.52, 0.63, 0.23],
    waterColor: [0.12, 0.56, 0.64],
    sandColor: [1.02, 0.97, 0.90],
    fogTint: [1.07, 0.97, 0.85],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.009,
    treeKind: 'acacia',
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
    // Keep spawn region (within ~60 blocks of 0,0) scenic: Emerald Highlands meadows for Spawn + Frontier Village!
    const distOrigin = Math.hypot(wx, wz);
    const spawnBlend = Math.min(1, Math.max(0, (distOrigin - 34) / 72));

    // Expanded continental climate scale for vast sweeping worlds with rich 9-biome variety
    const tempRaw = this.nTemp.fbm2D(wx * 0.0022, wz * 0.0022, 3);
    const humidRaw = this.nHumid.fbm2D(wx * 0.0022 + 31.4, wz * 0.0022 - 17.2, 3);
    const contRaw = this.nCont.fbm2D(wx * 0.0028, wz * 0.0028, 4);
    const ridgeRaw = this.nRidge.ridged2D(wx * 0.0046, wz * 0.0046, 4);
    const detail = this.nDetail.fbm2D(wx * 0.018, wz * 0.018, 3);
    const riverNoise = Math.abs(this.nErosion.fbm2D(wx * 0.0038 + 9.1, wz * 0.0038 - 4.7, 3));

    // Blend spawn climate & ridge gently toward scenic Highlands valley near origin
    const temp = tempRaw * spawnBlend + 0.08 * (1 - spawnBlend);
    const humid = humidRaw * spawnBlend + 0.06 * (1 - spawnBlend);
    const cont = contRaw * spawnBlend + 0.24 * (1 - spawnBlend);
    const ridgeBlend = Math.min(1, Math.max(0, (distOrigin - 24) / 56));
    const ridge = ridgeRaw * ridgeBlend + 0.30 * (1 - ridgeBlend);

    // Choose among 9 distinct biomes from climate + continentalness + elevation
    let biomeId = BIOME.HIGHLANDS;
    if (cont < -0.24) {
      biomeId = BIOME.LAGOON;
    } else if (temp > 0.30 && humid < -0.20 && ridge > 0.54) {
      biomeId = BIOME.VOLCANIC;
    } else if (temp > 0.17 && humid < -0.05) {
      biomeId = BIOME.DESERT;
    } else if (temp > 0.13 && humid >= -0.05 && humid < 0.12) {
      biomeId = BIOME.SAVANNA;
    } else if (humid > 0.15 && temp >= -0.15 && temp <= 0.17 && cont < 0.22) {
      biomeId = BIOME.SWAMP;
    } else if (temp < -0.20 || (ridge > 0.67 && cont > 0.18)) {
      biomeId = BIOME.ALPINE;
    } else if (humid > 0.21 && temp > -0.06 && temp < 0.26) {
      biomeId = BIOME.SAKURA;
    } else if (temp < 0.03 && humid > -0.02) {
      biomeId = BIOME.AUTUMN;
    } else if (temp > 0.16 && humid >= 0.12) {
      biomeId = BIOME.LAGOON;
    }

    // Compute sculptural elevation with wind-sculpted desert dunes, oases, boggy swamps, mesas & peaks
    let h = SEA_LEVEL + 4 + cont * 20 + detail * 6;
    let isOasis = false;
    let isOasisRim = false;
    let isMesa = false;

    const mtnFactor = Math.max(0, ridge - 0.38) * 1.65;
    if (biomeId === BIOME.ALPINE) {
      h += mtnFactor * 38 + 6;
    } else if (biomeId === BIOME.VOLCANIC) {
      h += mtnFactor * 28 + 4;
    } else if (biomeId === BIOME.SWAMP) {
      // Authentic flat misty marshlands with shallow meandering bog pools & mossy hummocks
      const bogRipple = this.nDetail.fbm2D(wx * 0.032 + 17.3, wz * 0.032 - 9.1, 2);
      h = SEA_LEVEL + 0.6 + cont * 4.5 + bogRipple * 3.4;
      if (bogRipple < -0.16) h = SEA_LEVEL - 2.2 + bogRipple * 1.5;
    } else if (biomeId === BIOME.DESERT) {
      // Realistic wind-sculpted Sahara-style crescent sand dunes + sandstone buttes + lush spring Oases!
      const warp = this.nDetail.fbm2D(wx * 0.011 + 5.2, wz * 0.011 - 8.7, 2);
      const dunePhase = wx * 0.052 + wz * 0.026 + warp * 4.2;
      const duneSine = 0.5 + 0.5 * Math.sin(dunePhase);
      const duneCrest = Math.pow(duneSine, 1.45) * 7.2;
      const crossRipple = Math.sin(wx * 0.14 - wz * 0.09 + warp * 2.1) * 0.85;
      const butte = Math.max(0, ridge - 0.60);
      const terrace = butte > 0 ? Math.floor((butte * 26) / 4) * 4 : 0;
      isMesa = butte > 0.03;

      h = SEA_LEVEL + 3.5 + cont * 11 + duneCrest + crossRipple + detail * 2.2 + terrace;

      // Natural Desert Oasis Basins (smooth depressed spring pool + lush grassy rim!)
      if (!isMesa) {
        const oasisField = this.nErosion.fbm2D(wx * 0.014 - 41.2, wz * 0.014 + 27.6, 2);
        if (oasisField > 0.44) {
          const t = Math.min(1, (oasisField - 0.44) / 0.18);
          const smooth = t * t * (3 - 2 * t);
          h = h * (1 - smooth) + (SEA_LEVEL - 3.2) * smooth;
          isOasis = h <= SEA_LEVEL;
          isOasisRim = h > SEA_LEVEL && h <= SEA_LEVEL + 3.2;
        }
      }
    } else if (biomeId === BIOME.SAVANNA) {
      // Rolling acacia steppe + dramatic layered red sandstone canyon mesas
      const mesa = Math.max(0, ridge - 0.48);
      const terrace = mesa > 0 ? Math.floor((mesa * 28) / 4) * 4 : 0;
      isMesa = mesa > 0.04;
      h = SEA_LEVEL + 5 + cont * 14 + detail * 3.8 + terrace;
    } else if (biomeId === BIOME.LAGOON) {
      h = SEA_LEVEL - 4 + cont * 16 + detail * 5 + mtnFactor * 14;
    } else {
      h += mtnFactor * 22;
    }

    // Winding rivers carved gently through lowlands (skip right through desert dunes except near riverbeds)
    if (biomeId !== BIOME.SWAMP && riverNoise < 0.055 && h > SEA_LEVEL - 2 && h < SEA_LEVEL + 22) {
      const rT = 1.0 - riverNoise / 0.055;
      const smooth = rT * rT * (3 - 2 * rT);
      h = h * (1 - smooth) + (SEA_LEVEL - 4) * smooth;
    }

    // Gently level a scenic clearing around Spawn (0, 0) & adjacent Frontier Village plaza (34, 42)
    if (distOrigin < 16) {
      const s = 1 - distOrigin / 16;
      const targetH = Math.max(SEA_LEVEL + 5, Math.min(SEA_LEVEL + 10, h));
      h = h * (1 - s * 0.72) + targetH * (s * 0.72);
    }

    const height = Math.max(8, Math.min(86, Math.round(h)));
    const info = BIOME_INFO[biomeId];
    return {
      biomeId,
      info,
      height,
      temp,
      humid,
      ridge,
      isMesa,
      isOasis,
      isOasisRim,
      isRiver: riverNoise < 0.048,
    };
  }

  // Search spiral around (wx, wz) across an expanded world to locate any biome
  findBiomeNear(targetBiomeId, startX, startZ, maxRadius = 3600) {
    const step = 32;
    for (let r = step; r <= maxRadius; r += step) {
      const samples = Math.max(12, Math.floor((2 * Math.PI * r) / step));
      for (let i = 0; i < samples; i++) {
        const ang = (i / samples) * Math.PI * 2;
        const x = Math.round(startX + Math.cos(ang) * r);
        const z = Math.round(startZ + Math.sin(ang) * r);
        const col = this.sampleColumn(x, z);
        if (col.biomeId === targetBiomeId && col.height >= SEA_LEVEL - 1) {
          return { x, y: Math.max(SEA_LEVEL + 2, col.height + 2), z, height: col.height };
        }
      }
    }
    return null;
  }
}
