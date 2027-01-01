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
    treeDensity: 0.013,
    treeKind: 'oak',
    baseHeight: SEA_LEVEL + 5.2,
    heightAmplitude: 13.0,
    roughness: 3.8,
    mountainGain: 14.5,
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
    baseHeight: SEA_LEVEL + 8.8,
    heightAmplitude: 16.5,
    roughness: 4.8,
    mountainGain: 24.0,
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
    treeDensity: 0.0048,
    treeKind: 'cactus',
    baseHeight: SEA_LEVEL + 4.4,
    heightAmplitude: 9.5,
    roughness: 2.3,
    mountainGain: 8.5,
  },
  {
    id: BIOME.SAKURA,
    name: 'Sakura Blossom Grove',
    subtitle: 'Expansive Cherry Hills, Pink Petals & Bee Shrines',
    grassColor: [0.52, 0.78, 0.42],
    foliageColor: [0.95, 0.68, 0.78],
    waterColor: [0.14, 0.56, 0.72],
    sandColor: [1.00, 0.97, 0.96],
    fogTint: [1.04, 0.96, 1.0],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.0185,
    treeKind: 'sakura',
    baseHeight: SEA_LEVEL + 5.6,
    heightAmplitude: 12.5,
    roughness: 3.6,
    mountainGain: 14.5,
  },
  {
    id: BIOME.AUTUMN,
    name: 'Amber Autumn Woods',
    subtitle: 'Crimson Canopies, Birch Groves & Woodland Manors',
    grassColor: [0.68, 0.64, 0.28],
    foliageColor: [0.85, 0.46, 0.18],
    waterColor: [0.12, 0.44, 0.58],
    sandColor: [1.00, 0.96, 0.90],
    fogTint: [1.06, 0.95, 0.86],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.0185,
    treeKind: 'autumn',
    baseHeight: SEA_LEVEL + 5.4,
    heightAmplitude: 14.0,
    roughness: 4.2,
    mountainGain: 16.0,
  },
  {
    id: BIOME.LAGOON,
    name: 'Coral Archipelago',
    subtitle: 'Turquoise Reefs, Ocean Monuments & Jungle Isles',
    grassColor: [0.34, 0.80, 0.36],
    foliageColor: [0.24, 0.74, 0.30],
    waterColor: [0.06, 0.72, 0.76],
    sandColor: [1.00, 0.99, 0.96],
    fogTint: [0.92, 1.02, 1.04],
    topBlock: B.GRASS,
    subBlock: B.SAND,
    treeDensity: 0.0165,
    treeKind: 'jungle',
    baseHeight: SEA_LEVEL - 3.2,
    heightAmplitude: 13.5,
    roughness: 3.6,
    mountainGain: 11.5,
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
    baseHeight: SEA_LEVEL + 7.2,
    heightAmplitude: 15.5,
    roughness: 5.0,
    mountainGain: 20.0,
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
    treeDensity: 0.015,
    treeKind: 'swamp',
    baseHeight: SEA_LEVEL + 0.7,
    heightAmplitude: 2.2,
    roughness: 1.4,
    mountainGain: 1.6,
  },
  {
    id: BIOME.SAVANNA,
    name: 'Red Mesa & Savanna',
    subtitle: 'Acacia Steppe, Gold Mines & Layered Sandstone Spires',
    grassColor: [0.72, 0.65, 0.26],
    foliageColor: [0.52, 0.63, 0.23],
    waterColor: [0.12, 0.56, 0.64],
    sandColor: [1.02, 0.97, 0.90],
    fogTint: [1.07, 0.97, 0.85],
    topBlock: B.GRASS,
    subBlock: B.DIRT,
    treeDensity: 0.010,
    treeKind: 'acacia',
    baseHeight: SEA_LEVEL + 6.4,
    heightAmplitude: 11.5,
    roughness: 3.2,
    mountainGain: 13.5,
  },
];

// 10-block Gaussian radial kernel (17 taps) for smooth biome-border height, amplitude & roughness blending (zero elevation cliffs!)
const BLEND_KERNEL = [
  [0, 0, 1.00],
  [5, 0, 0.74], [-5, 0, 0.74], [0, 5, 0.74], [0, -5, 0.74],
  [4, 4, 0.62], [-4, 4, 0.62], [4, -4, 0.62], [-4, -4, 0.62],
  [10, 0, 0.35], [-10, 0, 0.35], [0, 10, 0.35], [0, -10, 0.35],
  [7, 7, 0.38], [-7, 7, 0.38], [7, -7, 0.38], [-7, -7, 0.38],
];
const BLEND_WEIGHT_SUM = BLEND_KERNEL.reduce((s, k) => s + k[2], 0);
const CACHE_SIZE = 32768;
const CACHE_MASK = CACHE_SIZE - 1;

// Balanced medium-scale biome wavelengths (~200-340 blocks across, ~3-5 distinct well-spaced regions per biome across 2048m map)
const CLIMATE_FREQ = 0.00148;
const SAKURA_FREQ = 0.00118;
const VOLCANIC_FREQ = 0.00172;
const DESERT_FREQ = 0.00176;
const MACRO_CONT_FREQ = 0.00126;
const MACRO_RIDGE_FREQ = 0.00245;
const MACRO_EROSION_FREQ = 0.00215;

export class TerrainSampler {
  constructor(seed) {
    this.seed = seed;
    // Macro terrain elevation noises (fully separated from climate noise)
    this.nCont = new Noise(seed ^ 0x1a2b3c4d);
    this.nErosion = new Noise(seed ^ 0x5e6f7a8b);
    this.nRidge = new Noise(seed ^ 0x2c3d4e5f);
    // Balanced climate noises with independent Desert, Volcanic & Sakura regional fields
    this.nTemp = new Noise(seed ^ 0x6b7c8d9e);
    this.nHumid = new Noise(seed ^ 0x4f3e2d1c);
    this.nSakura = new Noise(seed ^ 0x3b8e9a41);
    this.nVolcanic = new Noise(seed ^ 0x51a7c3d9);
    this.nDesert = new Noise(seed ^ 0x29e4b713);
    // Secondary DetailNoise layer (breaks biome repetition: groves, glades, boulders, ponds, wildflowers)
    this.nDetail = new Noise(seed ^ 0x77aa55cc);
    this.nBiomeVar = new Noise(seed ^ 0x5c91e237);
    this.nCave = new Noise(seed ^ 0x13579bdf);
    this.nOre = new Noise(seed ^ 0x2468ace0);

    // Zero-GC direct-mapped coarse biome cache (2-block resolution) for blazing fast 10-block radial blending
    this._bCacheKeys = new Int32Array(CACHE_SIZE);
    this._bCacheVals = new Uint8Array(CACHE_SIZE);
    this._bCacheValid = new Uint8Array(CACHE_SIZE);
  }

  _classifyClimate(wx, wz) {
    const distOrigin = Math.hypot(wx, wz);
    const spawnBlend = Math.min(1, Math.max(0, (distOrigin - 48) / 88));

    // Gentle low-frequency domain warp for natural curving coastlines & biome borders without giant central blobs
    const warpX = this.nDetail.fbm2D(wx * 0.0012 + 13.7, wz * 0.0012 - 21.3, 2) * 80;
    const warpZ = this.nBiomeVar.fbm2D(wx * 0.0012 - 29.1, wz * 0.0012 + 17.9, 2) * 80;
    const sx = wx + warpX;
    const sz = wz + warpZ;

    const tempRaw = this.nTemp.fbm2D(sx * CLIMATE_FREQ, sz * CLIMATE_FREQ, 3);
    const humidRaw = this.nHumid.fbm2D(sx * CLIMATE_FREQ + 31.4, sz * CLIMATE_FREQ - 17.2, 3);
    const contRaw = this.nCont.fbm2D(wx * MACRO_CONT_FREQ, wz * MACRO_CONT_FREQ, 4);
    const sakuraRaw = this.nSakura.fbm2D(sx * SAKURA_FREQ - 19.4, sz * SAKURA_FREQ + 23.8, 3);
    const volcanicRaw = this.nVolcanic.fbm2D(sx * VOLCANIC_FREQ + 47.2, sz * VOLCANIC_FREQ - 38.6, 3);
    const desertRaw = this.nDesert.fbm2D(sx * DESERT_FREQ - 52.8, sz * DESERT_FREQ + 19.1, 3);
    const ridgeRaw = this.nRidge.ridged2D(wx * MACRO_RIDGE_FREQ, wz * MACRO_RIDGE_FREQ, 3);

    const temp = tempRaw * spawnBlend + 0.04 * (1 - spawnBlend);
    const humid = humidRaw * spawnBlend + 0.04 * (1 - spawnBlend);
    const cont = contRaw * spawnBlend + 0.26 * (1 - spawnBlend);
    const sakuraField = sakuraRaw * spawnBlend - 0.16 * (1 - spawnBlend);
    const volcanicField = volcanicRaw * spawnBlend - 0.22 * (1 - spawnBlend);
    const desertField = desertRaw * spawnBlend - 0.22 * (1 - spawnBlend);
    const ridgeBlend = Math.min(1, Math.max(0, (distOrigin - 28) / 64));
    const ridge = ridgeRaw * ridgeBlend + 0.28 * (1 - ridgeBlend);

    // Balanced partition across all 9 biomes:
    // - Deep Ocean / Lagoon basins cleanly open for Ocean Monuments
    // - Desert & Volcanic each scatter independently into ~3-5 medium-sized well-spaced regions (zero central super-blob!)
    let biomeId = BIOME.HIGHLANDS;
    if (cont < -0.16) {
      biomeId = BIOME.LAGOON;
    } else if (volcanicField > 0.20 && cont > -0.04 && desertField < 0.18) {
      biomeId = BIOME.VOLCANIC;
    } else if (desertField > 0.19 && humid < 0.20 && cont > -0.08) {
      biomeId = BIOME.DESERT;
    } else if (temp > 0.15 && humid < 0.06) {
      biomeId = BIOME.SAVANNA;
    } else if (humid > 0.15 && temp >= -0.14 && temp <= 0.14 && cont < 0.22) {
      biomeId = BIOME.SWAMP;
    } else if (temp < -0.17 || (ridge > 0.75 && cont > 0.24)) {
      biomeId = BIOME.ALPINE;
    } else if (
      (sakuraField > 0.15 && temp > -0.16 && temp < 0.24) ||
      (humid > 0.19 && temp > -0.04 && temp < 0.22)
    ) {
      biomeId = BIOME.SAKURA;
    } else if (temp < 0.04 && humid > -0.06) {
      biomeId = BIOME.AUTUMN;
    } else if (temp > 0.16 && humid >= 0.10) {
      biomeId = BIOME.LAGOON;
    }

    return { biomeId, temp, humid, cont, ridge, sakuraField, distOrigin };
  }

  sampleBiomeIdFast(wx, wz) {
    const qx = wx >> 1;
    const qz = wz >> 1;
    const key = ((qx & 0xFFFF) << 16) | (qz & 0xFFFF);
    const slot = ((Math.imul(qx, 73856093) ^ Math.imul(qz, 19349663)) >>> 0) & CACHE_MASK;
    if (this._bCacheValid[slot] && this._bCacheKeys[slot] === key) {
      return this._bCacheVals[slot];
    }
    const id = this._classifyClimate(qx << 1, qz << 1).biomeId;
    this._bCacheKeys[slot] = key;
    this._bCacheVals[slot] = id;
    this._bCacheValid[slot] = 1;
    return id;
  }

  // Ultra-fast biome + coarse ocean & wide river sample for 2048x2048 Exploration Atlas
  sampleAtlasPoint(wx, wz) {
    const biomeId = this.sampleBiomeIdFast(wx, wz);
    const cont = this.nCont.fbm2D(wx * MACRO_CONT_FREQ, wz * MACRO_CONT_FREQ, 2);
    const riverNoise = Math.abs(this.nErosion.fbm2D(wx * MACRO_EROSION_FREQ + 9.1, wz * MACRO_EROSION_FREQ - 4.7, 2));
    const isRiver = biomeId !== BIOME.SWAMP && biomeId !== BIOME.LAGOON && riverNoise < 0.022;
    const isDeepOcean = biomeId === BIOME.LAGOON && cont < -0.19;
    const isOcean = (biomeId === BIOME.LAGOON && cont < -0.14) || isRiver;
    return { biomeId, info: BIOME_INFO[biomeId], isOcean, isDeepOcean, isRiver };
  }

  sampleColumn(wx, wz) {
    const center = this._classifyClimate(wx, wz);
    const { biomeId, temp, humid, cont, distOrigin } = center;

    // Macro elevation signals (independent from climate noise so biomes never cause sudden cliffs)
    const ridgeBlend = Math.min(1, Math.max(0, (distOrigin - 28) / 64));
    const ridgeRaw = this.nRidge.ridged2D(wx * MACRO_RIDGE_FREQ, wz * MACRO_RIDGE_FREQ, 4);
    const ridge = ridgeRaw * ridgeBlend + 0.28 * (1 - ridgeBlend);
    const micro = this.nDetail.fbm2D(wx * 0.015, wz * 0.015, 3);
    const detailNoise = this.nBiomeVar.fbm2D(wx * 0.022 + 53.1, wz * 0.022 - 41.7, 3);
    const riverNoise = Math.abs(this.nErosion.fbm2D(wx * MACRO_EROSION_FREQ + 9.1, wz * MACRO_EROSION_FREQ - 4.7, 3));

    // Weighted 10-block radial kernel blending baseHeight, heightAmplitude, roughness, mountainGain & biome feature weights
    let baseH = 0;
    let ampH = 0;
    let roughH = 0;
    let mtnGain = 0;
    let wDesert = 0;
    let wSwamp = 0;
    let wSavanna = 0;
    let wLagoon = 0;

    for (let i = 0; i < BLEND_KERNEL.length; i++) {
      const k = BLEND_KERNEL[i];
      const bid = i === 0 ? biomeId : this.sampleBiomeIdFast(wx + k[0], wz + k[1]);
      const bi = BIOME_INFO[bid];
      const w = k[2];
      baseH += bi.baseHeight * w;
      ampH += bi.heightAmplitude * w;
      roughH += bi.roughness * w;
      mtnGain += bi.mountainGain * w;
      if (bid === BIOME.DESERT) wDesert += w;
      else if (bid === BIOME.SWAMP) wSwamp += w;
      else if (bid === BIOME.SAVANNA) wSavanna += w;
      else if (bid === BIOME.LAGOON) wLagoon += w;
    }
    const invW = 1 / BLEND_WEIGHT_SUM;
    baseH *= invW;
    ampH *= invW;
    roughH *= invW;
    mtnGain *= invW;
    wDesert *= invW;
    wSwamp *= invW;
    wSavanna *= invW;
    wLagoon *= invW;

    const mtnFactor = Math.max(0, ridge - 0.42) * 1.45;
    let h = baseH + cont * ampH + micro * roughH + mtnFactor * mtnGain;

    // Carve authentic Deep Ocean basins (y = 9..13, ~19-23 blocks deep below SEA_LEVEL=32) for submerged Ocean Monuments!
    if (wLagoon > 0.25 && cont < -0.17) {
      const deepT = Math.min(1, (-0.17 - cont) / 0.14);
      const deepSmooth = deepT * deepT * (3 - 2 * deepT) * Math.min(1, (wLagoon - 0.25) / 0.45);
      const seabedY = 9.0 + (micro * 0.5 + 0.5) * 3.0;
      h = h * (1 - deepSmooth) + seabedY * deepSmooth;
    }

    let isOasis = false;
    let isOasisRim = false;
    let isMesa = false;
    let isPond = false;

    // Authentic low-lying Witchwood Mire: gently near SEA_LEVEL..SEA_LEVEL+2 with shallow marsh pools (SEA_LEVEL-1..-2)
    // and smooth Gaussian border transitions (zero sinkhole walls!)
    if (wSwamp > 0.01) {
      const bogRipple = this.nDetail.fbm2D(wx * 0.032 + 17.3, wz * 0.032 - 9.1, 2);
      const targetSwampH = bogRipple < -0.08
        ? (SEA_LEVEL - 1.35 + Math.max(-0.85, (bogRipple + 0.08) * 2.1))
        : (SEA_LEVEL + 0.45 + Math.min(1.75, (bogRipple + 0.08) * 2.5));
      const swSmooth = wSwamp * wSwamp * (3 - 2 * wSwamp);
      h = h * (1 - swSmooth * 0.84) + targetSwampH * (swSmooth * 0.84);
    }

    // Smoothly weighted Desert crescent dunes, sandstone buttes & spring Oases
    if (wDesert > 0.01) {
      const warp = this.nDetail.fbm2D(wx * 0.011 + 5.2, wz * 0.011 - 8.7, 2);
      const dunePhase = wx * 0.048 + wz * 0.024 + warp * 3.8;
      const duneSine = 0.5 + 0.5 * Math.sin(dunePhase);
      const duneCrest = Math.pow(duneSine, 1.45) * 5.6;
      const crossRipple = Math.sin(wx * 0.13 - wz * 0.08 + warp * 2.0) * 0.65;
      const butte = Math.max(0, ridge - 0.64);
      const terrace = butte > 0 ? Math.min(11, butte * 20) : 0;
      if (wDesert > 0.5 && butte > 0.04) isMesa = true;
      h += (duneCrest + crossRipple + terrace) * wDesert;

      if (!isMesa && wDesert > 0.45) {
        const oasisField = this.nErosion.fbm2D(wx * 0.013 - 41.2, wz * 0.013 + 27.6, 2);
        if (oasisField > 0.43) {
          const t = Math.min(1, (oasisField - 0.43) / 0.19);
          const smooth = t * t * (3 - 2 * t) * Math.min(1, (wDesert - 0.45) / 0.35);
          h = h * (1 - smooth) + (SEA_LEVEL - 2.8) * smooth;
          isOasis = h <= SEA_LEVEL;
          isOasisRim = h > SEA_LEVEL && h <= SEA_LEVEL + 3.2;
        }
      }
    }

    // Smoothly weighted Savanna & Red Mesa layered canyon plateaus (walkable modest terraces)
    if (wSavanna > 0.01) {
      const mesa = Math.max(0, ridge - 0.52);
      const stepRaw = mesa * 22;
      const stepInt = Math.floor(stepRaw / 4);
      const stepFrac = (stepRaw / 4) - stepInt;
      const smoothStep = (stepInt + stepFrac * stepFrac * (3 - 2 * stepFrac)) * 4;
      if (wSavanna > 0.45 && mesa > 0.05) isMesa = true;
      h += Math.min(12, smoothStep) * wSavanna;
    }

    // Secondary DetailNoise natural ponds inside Highlands / Sakura / Autumn / Savanna (breaks biome repetition!)
    if (
      distOrigin > 28 && !isMesa && riverNoise >= 0.032 &&
      (biomeId === BIOME.HIGHLANDS || biomeId === BIOME.SAKURA || biomeId === BIOME.AUTUMN || biomeId === BIOME.SAVANNA) &&
      h > SEA_LEVEL + 1.5 && h < SEA_LEVEL + 13
    ) {
      const pondField = this.nBiomeVar.fbm2D(wx * 0.026 - 77.3, wz * 0.026 + 61.9, 2);
      if (pondField > 0.44) {
        const pt = Math.min(1, (pondField - 0.44) / 0.18);
        const ps = pt * pt * (3 - 2 * pt);
        h = h * (1 - ps) + (SEA_LEVEL - 2.3) * ps;
        isPond = h <= SEA_LEVEL;
      }
    }

    // Broad, scenic, boat-navigable rivers (~10-16 blocks wide with gently sloped banks & natural riverbed depth)
    const riverOuter = 0.026;
    const riverCore = 0.0115;
    if (wSwamp < 0.65 && biomeId !== BIOME.LAGOON && riverNoise < riverOuter && h > SEA_LEVEL - 2 && h < SEA_LEVEL + 24) {
      let rT;
      if (riverNoise <= riverCore) {
        rT = 1.0;
      } else {
        rT = 1.0 - (riverNoise - riverCore) / (riverOuter - riverCore);
      }
      const smooth = rT * rT * (3 - 2 * rT) * (1 - wSwamp * 0.72);
      const bedDepth = riverNoise <= riverCore ? (SEA_LEVEL - 3.6 + (riverNoise / riverCore) * 0.9) : (SEA_LEVEL - 2.6);
      h = h * (1 - smooth) + bedDepth * smooth;
    }

    // Gently level a scenic clearing around Spawn (0, 0)
    if (distOrigin < 18) {
      const s = 1 - distOrigin / 18;
      const targetH = Math.max(SEA_LEVEL + 5, Math.min(SEA_LEVEL + 9, h));
      h = h * (1 - s * 0.72) + targetH * (s * 0.72);
    }

    const height = Math.max(8, Math.min(82, Math.round(h)));
    const info = BIOME_INFO[biomeId];
    return {
      biomeId,
      info,
      height,
      rawHeight: h,
      temp,
      humid,
      ridge,
      detailNoise,
      isMesa,
      isOasis,
      isOasisRim,
      isPond,
      isRiver: wSwamp < 0.65 && biomeId !== BIOME.LAGOON && riverNoise < 0.022 && h <= SEA_LEVEL + 1,
    };
  }

  // Search spiral around (wx, wz) across an expanded 2048m+ world to locate any biome
  findBiomeNear(targetBiomeId, startX, startZ, maxRadius = 4800) {
    const step = 32;
    for (let r = step; r <= maxRadius; r += step) {
      const samples = Math.max(14, Math.floor((2 * Math.PI * r) / step));
      for (let i = 0; i < samples; i++) {
        const ang = (i / samples) * Math.PI * 2;
        const x = Math.round(startX + Math.cos(ang) * r);
        const z = Math.round(startZ + Math.sin(ang) * r);
        if (this.sampleBiomeIdFast(x, z) !== targetBiomeId) continue;
        const col = this.sampleColumn(x, z);
        if (col.biomeId === targetBiomeId && col.height >= SEA_LEVEL - 1) {
          return { x, y: Math.max(SEA_LEVEL + 2, col.height + 2), z, height: col.height };
        }
      }
    }
    return null;
  }
}
