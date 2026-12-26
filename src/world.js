// ============================================================================
// AETHERCRAFT — Chunked World, Caves, Ores, Trees, Voxel Lighting & AO Mesher
// ============================================================================

import {
  B, BLOCKS, RENDER, CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL,
  isOpaqueBlock, getBlockLight,
} from './constants.js';
import { hashCoords } from './noise.js';
import { BIOME, BIOME_INFO, TerrainSampler } from './biomes.js';
import { StructureManager, generateLootForStructure } from './structures.js';

export function chunkKey(cx, cz) {
  return (cx + 32768) * 65536 + (cz + 32768);
}

// Fast block index inside chunk
function bIdx(lx, y, lz) {
  return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.key = chunkKey(cx, cz);
    this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.light = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE); // high nibble = sky(0..15), low = block(0..15)
    this.biomeMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.heightMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.dirtyMesh = true;
    this.dirtyLight = true;
    this.generated = false;

    // GPU mesh handles (set by renderer)
    this.opaqueVao = null;
    this.opaqueVbo = null;
    this.opaqueCount = 0;
    this.waterVao = null;
    this.waterVbo = null;
    this.waterCount = 0;
  }
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.sampler = new TerrainSampler(seed);
    this.structures = new StructureManager(seed, this.sampler);
    this.chunks = new Map();
    this.modifications = new Map(); // "wx,wy,wz" -> blockId (persisted player edits)
    this.chests = new Map();        // "wx,wy,wz" -> Array(27)
    this.furnaces = new Map();      // "wx,wy,wz" -> { input, fuel, output, burnTime, burnMax, progress }
    this.saplings = new Map();      // "wx,wy,wz" -> growTimer
    this.discoveredStructures = new Set();
    this.droppedItems = [];         // physical 3D collectable item drops (death drops & loot)
    this.deathPoint = null;         // last player death coordinates { x, y, z }
    this.onChunkModified = null;
  }

  getChunk(cx, cz) {
    return this.chunks.get(chunkKey(cx, cz)) || null;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return B.AIR;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return B.AIR;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return ch.blocks[bIdx(lx, wy, lz)];
  }

  getLightPacked(wx, wy, wz) {
    if (wy < 0) return 0;
    if (wy >= CHUNK_HEIGHT) return 0xf0; // full skylight above world
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return 0xf0;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return ch.light[bIdx(lx, wy, lz)];
  }

  getBiomeAt(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (ch && ch.generated) {
      const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      return BIOME_INFO[ch.biomeMap[lz * CHUNK_SIZE + lx]];
    }
    return this.sampler.sampleColumn(wx, wz).info;
  }

  setBlock(wx, wy, wz, id, recordMod = true) {
    if (wy <= 0 || wy >= CHUNK_HEIGHT - 1) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return false;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const old = ch.blocks[bIdx(lx, wy, lz)];
    if (old === id) return false;
    ch.blocks[bIdx(lx, wy, lz)] = id;
    if (recordMod) {
      this.modifications.set(`${wx},${wy},${wz}`, id);
    }

    const posKey = `${wx},${wy},${wz}`;
    if (id === B.CHEST && !this.chests.has(posKey)) {
      this.chests.set(posKey, new Array(27).fill(null));
    } else if (old === B.CHEST && id !== B.CHEST) {
      this.chests.delete(posKey);
    }
    if ((id === B.FURNACE || id === B.FURNACE_LIT) && !this.furnaces.has(posKey)) {
      this.furnaces.set(posKey, { input: null, fuel: null, output: null, burnTime: 0, burnMax: 1, progress: 0 });
    } else if ((old === B.FURNACE || old === B.FURNACE_LIT) && id !== B.FURNACE && id !== B.FURNACE_LIT) {
      this.furnaces.delete(posKey);
    }
    if (id === B.SAPLING) {
      this.saplings.set(posKey, 18 + Math.random() * 14);
    } else if (old === B.SAPLING) {
      this.saplings.delete(posKey);
    }

    // Mark this chunk and adjacent boundary chunks dirty for light + mesh rebuild
    this._markDirtyAround(cx, cz, lx, lz, old !== id && (getBlockLight(old) > 0 || getBlockLight(id) > 0 || isOpaqueBlock(old) !== isOpaqueBlock(id)));
    return true;
  }

  _markDirtyAround(cx, cz, lx, lz, lightChanged) {
    const touch = (nx, nz, doLight) => {
      const c = this.chunks.get(chunkKey(nx, nz));
      if (!c) return;
      c.dirtyMesh = true;
      if (doLight) c.dirtyLight = true;
    };
    touch(cx, cz, lightChanged);
    if (lx <= 1 || lightChanged) touch(cx - 1, cz, lightChanged);
    if (lx >= CHUNK_SIZE - 2 || lightChanged) touch(cx + 1, cz, lightChanged);
    if (lz <= 1 || lightChanged) touch(cx, cz - 1, lightChanged);
    if (lz >= CHUNK_SIZE - 2 || lightChanged) touch(cx, cz + 1, lightChanged);
  }

  // Generate complete chunk terrain, caves, ores, flora, trees, structures & player edits
  generateChunk(cx, cz) {
    let ch = this.chunks.get(chunkKey(cx, cz));
    if (ch && ch.generated) return ch;
    ch = new Chunk(cx, cz);
    const blocks = ch.blocks;
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;
    const nCave = this.sampler.nCave;
    const nOre = this.sampler.nOre;

    // 1. Base terrain column + 3D caves + mineral veins
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = baseZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const col = this.sampler.sampleColumn(wx, wz);
        const surfY = col.height;
        ch.biomeMap[lz * CHUNK_SIZE + lx] = col.biomeId;
        ch.heightMap[lz * CHUNK_SIZE + lx] = surfY;

        blocks[bIdx(lx, 0, lz)] = B.BEDROCK;

        for (let y = 1; y <= surfY; y++) {
          let blk = B.STONE;

          // Surface strata by biome, desert oases, swamp bogs & elevation
          if (y === surfY) {
            if (col.biomeId === BIOME.SWAMP) {
              if (surfY < SEA_LEVEL) {
                blk = hashCoords(this.seed, wx, wz, 73) > 0.55 ? B.CLAY : B.MUD;
              } else if (surfY <= SEA_LEVEL + 1 && hashCoords(this.seed, wx, wz, 79) > 0.52) {
                blk = B.MUD;
              } else {
                blk = B.GRASS;
              }
            } else if (col.biomeId === BIOME.DESERT && col.isOasisRim) {
              blk = B.GRASS;
            } else if (surfY < SEA_LEVEL - 1) {
              blk = col.biomeId === BIOME.LAGOON && hashCoords(this.seed, wx, wz, 55) > 0.88 ? B.CORAL_BLOCK : B.SAND;
            } else if (surfY <= SEA_LEVEL + 1 && col.biomeId !== BIOME.VOLCANIC && col.biomeId !== BIOME.ALPINE) {
              blk = B.SAND;
            } else if (col.biomeId === BIOME.ALPINE && surfY > 56) {
              blk = B.SNOW_BLOCK;
            } else if (col.biomeId === BIOME.ALPINE && surfY > 44) {
              blk = B.SNOW_GRASS;
            } else if (col.isMesa) {
              blk = (y % 4 === 0) ? B.RED_SAND : (y % 4 === 2 ? B.SANDSTONE : B.TERRACOTTA);
            } else if (col.biomeId === BIOME.VOLCANIC) {
              blk = hashCoords(this.seed, wx, wz, 91) > 0.86 ? B.MAGMA : B.BASALT;
            } else {
              blk = col.info.topBlock;
            }
          } else if (y >= surfY - 4) {
            if (col.isMesa) {
              blk = (y % 4 === 0) ? B.RED_SAND : (y % 4 === 2 ? B.SANDSTONE : B.TERRACOTTA);
            } else if (col.biomeId === BIOME.DESERT && col.isOasisRim) {
              blk = y >= surfY - 1 ? B.DIRT : B.SANDSTONE;
            } else if (col.biomeId === BIOME.DESERT) {
              // Authentic layered desert dunes: deep golden sand atop stratified sandstone bedrock
              blk = y >= surfY - 2 ? B.SAND : B.SANDSTONE;
            } else if (col.biomeId === BIOME.SWAMP) {
              blk = y >= surfY - 2 ? B.MUD : B.CLAY;
            } else if (col.biomeId === BIOME.VOLCANIC) {
              blk = B.BASALT;
            } else if (surfY <= SEA_LEVEL + 1) {
              blk = y === surfY - 1 ? B.SAND : B.CLAY;
            } else {
              blk = col.info.subBlock;
            }
          } else {
            // Deep stone strata + rich multi-tier classic ore veins + rock pockets
            if (y <= 5 && hashCoords(this.seed, wx + y * 3, wz, 19) > 0.88) {
              blk = B.OBSIDIAN;
            } else {
              const oreV = nOre.noise3D(wx * 0.14, y * 0.14, wz * 0.14);
              if (y < 16 && oreV > 0.60) blk = B.DIAMOND_ORE;
              else if (y < 26 && oreV < -0.57) blk = B.AMETHYST_ORE;
              else {
                const oreV2 = y < 38 ? nOre.noise3D(wx * 0.16 + 47.3, y * 0.16 - 21.7, wz * 0.16 + 13.9) : 0;
                if (y < 30 && oreV2 > (col.biomeId === BIOME.ALPINE || col.biomeId === BIOME.HIGHLANDS ? 0.54 : 0.61)) blk = B.EMERALD_ORE;
                else if (y < 28 && oreV2 < -0.51) blk = B.REDSTONE_ORE;
                else if (y < 38 && oreV > 0.54 && oreV2 > 0.12) blk = B.LAPIS_ORE;
                else if (y < 30 && oreV > 0.53) blk = B.GOLD_ORE;
                else if (y < 50 && oreV > 0.45) blk = B.IRON_ORE;
                else if (y < 64 && oreV < -0.44) blk = B.COAL_ORE;
                else if (col.biomeId === BIOME.VOLCANIC && y > 18) blk = B.BASALT;
                else if (y < 36 && oreV2 > 0.34 && oreV2 < 0.43) blk = B.GRAVEL;
                else if (y < 52) {
                  const rockV = nOre.noise3D(wx * 0.055 - 31.2, y * 0.075 + 11.4, wz * 0.055 + 64.1);
                  if (y < 48 && rockV > 0.54) blk = B.GRANITE;
                  else if (y < 44 && rockV < -0.54) blk = B.DIORITE;
                  else if (rockV > 0.28 && rockV < 0.37) blk = B.ANDESITE;
                }
              }
            }
          }

          // 3D Winding Cave Carver (avoid carving directly under water or right at spawn)
          if (y >= 4 && y < surfY - 2 && !(Math.abs(wx) < 12 && Math.abs(wz) < 12 && y > surfY - 8)) {
            const c1 = nCave.noise3D(wx * 0.048, y * 0.068, wz * 0.048);
            const c2 = nCave.noise3D(wx * 0.052 + 73.1, y * 0.072 - 19.4, wz * 0.052 + 41.7);
            if (c1 * c1 + c2 * c2 < 0.030) {
              blk = y <= 7 ? B.LAVA : B.AIR;
            }
          }

          blocks[bIdx(lx, y, lz)] = blk;
        }

        // Fill ocean / rivers / swamp bogs / desert oases with water up to SEA_LEVEL
        for (let y = surfY + 1; y <= SEA_LEVEL; y++) {
          blocks[bIdx(lx, y, lz)] = (col.biomeId === BIOME.ALPINE && y === SEA_LEVEL) ? B.ICE : B.WATER;
        }
        // Floating Lily Pads on Witchwood Mire bog water!
        if (col.biomeId === BIOME.SWAMP && surfY < SEA_LEVEL && SEA_LEVEL + 1 < CHUNK_HEIGHT - 1) {
          const padHash = hashCoords(this.seed, wx, wz, 587);
          if (padHash > 0.87) {
            blocks[bIdx(lx, SEA_LEVEL + 1, lz)] = B.LILY_PAD;
          }
        }
        if (surfY <= SEA_LEVEL - 2 && col.biomeId !== BIOME.ALPINE && col.biomeId !== BIOME.SWAMP) {
          const seaHash = hashCoords(this.seed, wx, wz, 519);
          const waterDepth = SEA_LEVEL - surfY;
          if (col.biomeId === BIOME.LAGOON && seaHash > 0.93 && waterDepth >= 3) {
            const chH = Math.min(waterDepth - 1, 1 + ((seaHash * 100) | 0) % 3);
            for (let k = 1; k <= chH; k++) {
              blocks[bIdx(lx, surfY + k, lz)] = (k === chH && seaHash > 0.985) ? B.SEA_LANTERN : B.CORAL_BLOCK;
            }
          } else if (seaHash > 0.74 && seaHash <= 0.86) {
            blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
          } else if (seaHash > 0.86 && seaHash <= 0.92 && waterDepth >= 3) {
            const kh = Math.min(waterDepth - 1, 2 + ((seaHash * 100) | 0) % 4);
            for (let k = 1; k <= kh; k++) {
              blocks[bIdx(lx, surfY + k, lz)] = B.BAMBOO;
            }
          }
        }

        // Surface flora (biome-authentic crops, reeds, desert bushes, witch wart, mushrooms, flowers)
        if (surfY >= SEA_LEVEL && surfY < CHUNK_HEIGHT - 4) {
          const top = blocks[bIdx(lx, surfY, lz)];
          const fHash = hashCoords(this.seed, wx, wz, 411);
          if (col.biomeId === BIOME.SWAMP && (top === B.GRASS || top === B.MUD)) {
            if (surfY <= SEA_LEVEL + 1 && fHash > 0.89 && fHash <= 0.94) {
              const sh = 2 + ((fHash * 100) | 0) % 2;
              for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
            } else if (fHash > 0.968) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.SWAMP_WART;
            } else if (fHash > 0.942) {
              blocks[bIdx(lx, surfY + 1, lz)] = fHash > 0.956 ? B.RED_MUSHROOM : B.MUSHROOM_GLOW;
            } else if (fHash > 0.78 && fHash <= 0.88) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            }
          } else if (col.biomeId === BIOME.DESERT && col.isOasisRim && top === B.GRASS) {
            if (surfY <= SEA_LEVEL + 2 && fHash > 0.74) {
              const sh = 2 + ((fHash * 100) | 0) % 2;
              for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
            } else if (fHash > 0.45) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            }
          } else if (col.biomeId === BIOME.DESERT && top === B.SAND && surfY > SEA_LEVEL + 1) {
            if (fHash > 0.966) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.DEAD_BUSH;
            }
          } else if (top === B.GRASS && surfY > SEA_LEVEL + 1) {
            if (col.biomeId === BIOME.SAKURA && fHash > 0.93) {
              const bh = 3 + ((fHash * 100) | 0) % 4;
              for (let k = 1; k <= bh && surfY + k < CHUNK_HEIGHT - 2; k++) {
                blocks[bIdx(lx, surfY + k, lz)] = B.BAMBOO;
              }
            } else if (fHash > 0.996) {
              blocks[bIdx(lx, surfY + 1, lz)] = col.biomeId === BIOME.LAGOON ? B.MELON : B.PUMPKIN;
            } else if (fHash > 0.80 && fHash <= 0.92) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            } else if (fHash > 0.955) {
              const fl = col.biomeId === BIOME.AUTUMN ? B.MUSHROOM_GLOW
                : fHash > 0.985 ? B.FLOWER_BLUE
                : fHash > 0.97 ? B.FLOWER_RED : B.FLOWER_YELLOW;
              blocks[bIdx(lx, surfY + 1, lz)] = fl;
            }
          } else if (top === B.SAND && surfY === SEA_LEVEL + 1 && fHash > 0.955 && col.biomeId !== BIOME.DESERT) {
            // Wild coastal sugarcane along rivers & beaches
            const sh = 2 + ((fHash * 100) | 0) % 2;
            for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
          } else if (top === B.BASALT && fHash > 0.985) {
            blocks[bIdx(lx, surfY + 1, lz)] = B.MUSHROOM_GLOW;
          }
        }
      }
    }

    // 2. Cross-chunk Trees (sample tree anchors in a 1-chunk margin around this chunk so canopies never get sliced!)
    this._stampTrees(cx, cz, blocks);

    // 3. Cross-chunk Handcrafted Structures (Villages, Witch Huts, Mineshafts, Pyramids, etc.)
    this.structures.stampChunk(cx, cz, blocks, (wx, wy, wz, stType) => {
      const k = `${wx},${wy},${wz}`;
      if (!this.chests.has(k)) {
        this.chests.set(k, generateLootForStructure(this.seed, wx, wy, wz, stType));
      }
    });

    // 4. Re-apply any saved player block modifications inside this chunk
    if (this.modifications.size > 0) {
      for (const [k, bid] of this.modifications) {
        const parts = k.split(',');
        const wx = parts[0] | 0, wy = parts[1] | 0, wz = parts[2] | 0;
        if (wx >= baseX && wx < baseX + CHUNK_SIZE && wz >= baseZ && wz < baseZ + CHUNK_SIZE && wy >= 0 && wy < CHUNK_HEIGHT) {
          blocks[bIdx(wx - baseX, wy, wz - baseZ)] = bid;
        }
      }
    }

    ch.generated = true;
    ch.dirtyLight = true;
    ch.dirtyMesh = true;
    this.chunks.set(ch.key, ch);

    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nb = this.chunks.get(chunkKey(cx + dx, cz + dz));
      if (nb) nb.dirtyMesh = true;
    }
    return ch;
  }

  _stampTrees(cx, cz, blocks) {
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE - 1;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE - 1;

    const setT = (wx, wy, wz, id, overwrite = false) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 1 || wy >= CHUNK_HEIGHT - 1) return;
      const idx = bIdx(wx - minX, wy, wz - minZ);
      const cur = blocks[idx];
      if (overwrite || cur === B.AIR || cur === B.TALL_GRASS || cur === B.FLOWER_RED || cur === B.FLOWER_YELLOW || cur === B.FLOWER_BLUE || cur === B.DEAD_BUSH) {
        blocks[idx] = id;
      }
    };

    const nearbyStructs = this.structures.getNearbyStructures(minX + 8, minZ + 8, 1);

    const cell = 5;
    const cMinX = Math.floor((minX - 6) / cell);
    const cMaxX = Math.floor((maxX + 6) / cell);
    const cMinZ = Math.floor((minZ - 6) / cell);
    const cMaxZ = Math.floor((maxZ + 6) / cell);

    for (let gz = cMinZ; gz <= cMaxZ; gz++) {
      for (let gx = cMinX; gx <= cMaxX; gx++) {
        const jx = Math.floor(hashCoords(this.seed, gx, gz, 601) * cell);
        const jz = Math.floor(hashCoords(this.seed, gx, gz, 607) * cell);
        const tx = gx * cell + jx;
        const tz = gz * cell + jz;

        // Keep spawn clearing open for unobstructed first view
        if (tx * tx + tz * tz < 90) continue;

        // Keep Villages, Witch Huts & surface landmarks cleanly cleared of intersecting wild trees
        let blockedByStruct = false;
        for (let si = 0; si < nearbyStructs.length; si++) {
          const st = nearbyStructs[si];
          const clearR = (st.type === 'Frontier Village' || st.type === 'Oasis Sandstone Village') ? 25 : 9;
          const sdx = tx - st.x, sdz = tz - st.z;
          if (sdx * sdx + sdz * sdz < clearR * clearR) {
            blockedByStruct = true;
            break;
          }
        }
        if (blockedByStruct) continue;

        const col = this.sampler.sampleColumn(tx, tz);
        if (col.height > 76) continue;
        // Allow swamp cypresses to root right at bog waterline; other trees above sea level
        const minH = col.biomeId === BIOME.SWAMP ? SEA_LEVEL - 1 : SEA_LEVEL + 1;
        if (col.height < minH) continue;

        const prob = hashCoords(this.seed, gx, gz, 613);
        const isOasisPalm = col.biomeId === BIOME.DESERT && col.isOasisRim;
        const density = isOasisPalm ? 0.42 : col.info.treeDensity * (cell * cell);
        if (prob > density) continue;

        const baseY = col.height + 1;
        const varH = Math.floor(hashCoords(this.seed, gx, gz, 619) * 3);
        const kind = isOasisPalm ? 'palm' : col.info.treeKind;

        if (kind === 'palm') {
          // Graceful curving Desert Oasis Date Palm!
          const h = 5 + varH;
          const leanX = hashCoords(this.seed, gx, gz, 623) > 0.5 ? 1 : -1;
          for (let y = 0; y < h; y++) {
            const ox = y >= 2 ? leanX * (y >= h - 1 ? 2 : 1) : 0;
            setT(tx + ox, baseY + y, tz, B.JUNGLE_LOG, true);
          }
          const topX = tx + leanX * 2;
          const topY = baseY + h;
          setT(topX, topY, tz, B.JUNGLE_LEAVES);
          for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
            setT(topX + fx, topY, tz + fz, B.JUNGLE_LEAVES);
            setT(topX + fx * 2, topY, tz + fz * 2, B.JUNGLE_LEAVES);
            setT(topX + fx * 2, topY - 1, tz + fz * 2, B.JUNGLE_LEAVES);
            if (Math.abs(fx) + Math.abs(fz) === 1) {
              setT(topX + fx * 3, topY - 1, tz + fz * 3, B.JUNGLE_LEAVES);
            }
          }
        } else if (kind === 'cactus') {
          if (col.isMesa) continue;
          // Realistic Saguaro Desert Cactus with occasional classic side arm!
          const ch = 3 + varH;
          for (let y = 0; y < ch; y++) setT(tx, baseY + y, tz, B.CACTUS, true);
          if (ch >= 4 && hashCoords(this.seed, gx, gz, 629) > 0.48) {
            const armDir = hashCoords(this.seed, gx, gz, 633) > 0.5 ? 1 : -1;
            setT(tx + armDir, baseY + 2, tz, B.CACTUS, true);
            setT(tx + armDir, baseY + 3, tz, B.CACTUS, true);
          }
        } else if (kind === 'swamp') {
          // Wide-canopied Witchwood Swamp Cypress draped in hanging mossy Vines!
          const h = 4 + varH;
          for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.SWAMP_LOG, true);
          for (let dy = -1; dy <= 1; dy++) {
            const rad = dy === 1 ? 2 : 3;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (Math.abs(dx) === rad && Math.abs(dz) === rad) continue;
                setT(tx + dx, baseY + h + dy - 1, tz + dz, B.SWAMP_LEAVES);
                // Drape hanging swamp vines down from canopy outer perimeter!
                if (dy === -1 && (Math.abs(dx) === rad || Math.abs(dz) === rad)) {
                  const vh = hashCoords(this.seed, tx + dx, tz + dz, 677);
                  if (vh > 0.58) {
                    const vLen = 1 + ((vh * 10) | 0) % 3;
                    for (let vy = 1; vy <= vLen; vy++) {
                      setT(tx + dx, baseY + h + dy - 1 - vy, tz + dz, B.VINE);
                    }
                  }
                }
              }
            }
          }
        } else if (kind === 'acacia') {
          if (col.isMesa) continue;
          // Authentic diagonal-trunk flat-topped Savanna Acacia Tree!
          const h = 5 + varH;
          const leanX = hashCoords(this.seed, gx, gz, 651) > 0.5 ? 1 : -1;
          for (let y = 0; y < h; y++) {
            const ox = y >= 2 ? leanX * Math.min(2, y - 1) : 0;
            setT(tx + ox, baseY + y, tz, B.ACACIA_LOG, true);
          }
          const cxT = tx + leanX * 2;
          for (let dy = 0; dy <= 1; dy++) {
            const rad = dy === 0 ? 3 : 2;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx * dx + dz * dz <= rad * rad + 1) {
                  setT(cxT + dx, baseY + h + dy - 1, tz + dz, B.ACACIA_LEAVES);
                }
              }
            }
          }
        } else if (kind === 'spruce') {
          const h = 6 + varH * 2;
          for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.SPRUCE_LOG, true);
          for (let y = 2; y <= h + 1; y++) {
            const rad = y === h + 1 ? 0 : y >= h - 1 ? 1 : (y % 2 === 0 ? 2 : 1);
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad > 1) continue;
                setT(tx + dx, baseY + y, tz + dz, B.SPRUCE_LEAVES);
              }
            }
          }
        } else if (kind === 'sakura') {
          const h = 5 + varH;
          const leanX = hashCoords(this.seed, gx, gz, 631) > 0.5 ? 1 : -1;
          for (let y = 0; y < h; y++) {
            setT(tx + (y >= h - 2 ? leanX : 0), baseY + y, tz, B.SAKURA_LOG, true);
          }
          const cxT = tx + leanX;
          for (let dy = -1; dy <= 2; dy++) {
            const rad = dy === 2 ? 1 : dy === -1 ? 2 : 3;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx * dx + dz * dz <= rad * rad + 1) {
                  setT(cxT + dx, baseY + h + dy - 1, tz + dz, B.SAKURA_LEAVES);
                }
              }
            }
          }
        } else if (kind === 'jungle') {
          const h = 7 + varH * 2;
          for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.JUNGLE_LOG, true);
          for (let dy = -1; dy <= 1; dy++) {
            const rad = dy === 1 ? 2 : 3;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (dx * dx + dz * dz <= rad * rad + 1) {
                  setT(tx + dx, baseY + h + dy, tz + dz, B.JUNGLE_LEAVES);
                }
              }
            }
          }
        } else if (kind === 'oak' || kind === 'autumn') {
          const isBirch = hashCoords(this.seed, gx, gz, 641) > 0.65;
          const logB = isBirch ? B.BIRCH_LOG : B.OAK_LOG;
          const leafB = kind === 'autumn' ? B.AUTUMN_LEAVES : (isBirch ? B.BIRCH_LEAVES : B.OAK_LEAVES);
          const h = 4 + varH;
          for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, logB, true);
          for (let dy = -1; dy <= 2; dy++) {
            const rad = dy === 2 ? 1 : 2;
            for (let dx = -rad; dx <= rad; dx++) {
              for (let dz = -rad; dz <= rad; dz++) {
                if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy >= 1 || hashCoords(this.seed, tx + dx, tz + dz, dy + 9) > 0.5)) continue;
                setT(tx + dx, baseY + h + dy - 1, tz + dz, leafB);
              }
            }
          }
        }
      }
    }
  }

  // Grow a planted sapling into a full oak/sakura/swamp tree
  growSapling(wx, wy, wz) {
    const bio = this.getBiomeAt(wx, wz);
    const isSakura = bio.id === BIOME.SAKURA;
    const isSwamp = bio.id === BIOME.SWAMP;
    const logB = isSakura ? B.SAKURA_LOG : (isSwamp ? B.SWAMP_LOG : B.OAK_LOG);
    const leafB = isSakura ? B.SAKURA_LEAVES : (isSwamp ? B.SWAMP_LEAVES : B.OAK_LEAVES);
    const h = 5;
    for (let y = 0; y < h; y++) this.setBlock(wx, wy + y, wz, logB);
    for (let dy = -1; dy <= 2; dy++) {
      const rad = dy === 2 ? 1 : 2;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && dy > 0) continue;
          if (this.getBlock(wx + dx, wy + h + dy - 1, wz + dz) === B.AIR) {
            this.setBlock(wx + dx, wy + h + dy - 1, wz + dz, leafB);
          }
        }
      }
    }
  }

  // Fast BFS Skylight + Warm Block-Light Propagation for a Chunk
  computeChunkLight(ch) {
    const blocks = ch.blocks;
    const light = ch.light;
    light.fill(0);

    const skyQueue = [];
    const blkQueue = [];

    let maxSolidY = 1;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        let sky = 15;
        let hitSomething = false;
        for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
          const idx = bIdx(lx, y, lz);
          const id = blocks[idx];
          if (id !== B.AIR && !hitSomething) {
            hitSomething = true;
            if (y > maxSolidY) maxSolidY = y;
          }
          const def = BLOCKS[id];
          if (def && def.opaque) {
            sky = 0;
          } else if (id === B.WATER || id === B.ICE) {
            sky = Math.max(0, sky - 2);
          } else if (def && def.render === RENDER.CUTOUT) {
            sky = Math.max(0, sky - 1);
          }

          const emit = def ? def.light : 0;
          light[idx] = (sky << 4) | emit;
          if (emit > 1) blkQueue.push(idx);
        }
      }
    }
    const skyCeiling = Math.min(CHUNK_HEIGHT - 2, maxSolidY + 1);
    for (let y = 1; y <= skyCeiling; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const idx = bIdx(lx, y, lz);
          const s = light[idx] >> 4;
          if (s <= 1) continue;
          if (
            (lx > 0 && (light[idx - 1] >> 4) < s - 1) ||
            (lx < 15 && (light[idx + 1] >> 4) < s - 1) ||
            (lz > 0 && (light[idx - 16] >> 4) < s - 1) ||
            (lz < 15 && (light[idx + 16] >> 4) < s - 1) ||
            (light[idx - 256] >> 4) < s - 1
          ) {
            skyQueue.push(idx);
          }
        }
      }
    }

    const baseX = ch.cx * CHUNK_SIZE;
    const baseZ = ch.cz * CHUNK_SIZE;
    const pullNeighborEdge = (lx, lz, nwx, nwz) => {
      const nb = this.chunks.get(chunkKey(Math.floor(nwx / CHUNK_SIZE), Math.floor(nwz / CHUNK_SIZE)));
      if (!nb || !nb.generated) return;
      const nlx = ((nwx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const nlz = ((nwz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      for (let y = 1; y < CHUNK_HEIGHT - 1; y++) {
        const id = blocks[bIdx(lx, y, lz)];
        if (isOpaqueBlock(id)) continue;
        const nVal = nb.light[bIdx(nlx, y, nlz)];
        const nSky = (nVal >> 4) - 1;
        const nBlk = (nVal & 15) - 1;
        const idx = bIdx(lx, y, lz);
        let curSky = light[idx] >> 4;
        let curBlk = light[idx] & 15;
        let pushed = false;
        if (nSky > curSky) { curSky = nSky; skyQueue.push(idx); pushed = true; }
        if (nBlk > curBlk) { curBlk = nBlk; blkQueue.push(idx); pushed = true; }
        if (pushed) light[idx] = (curSky << 4) | curBlk;
      }
    };
    for (let i = 0; i < CHUNK_SIZE; i++) {
      pullNeighborEdge(0, i, baseX - 1, baseZ + i);
      pullNeighborEdge(CHUNK_SIZE - 1, i, baseX + CHUNK_SIZE, baseZ + i);
      pullNeighborEdge(i, 0, baseX + i, baseZ - 1);
      pullNeighborEdge(i, CHUNK_SIZE - 1, baseX + i, baseZ + CHUNK_SIZE);
    }

    let head = 0;
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];
    while (head < skyQueue.length) {
      const idx = skyQueue[head++];
      const val = light[idx] >> 4;
      if (val <= 1) continue;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;
      const nextSky = val - 1;

      for (let d = 0; d < 6; d++) {
        const nx = lx + dirs[d][0];
        const ny = y + dirs[d][1];
        const nz = lz + dirs[d][2];
        if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
        const nIdx = bIdx(nx, ny, nz);
        if (isOpaqueBlock(blocks[nIdx])) continue;
        const cur = light[nIdx] >> 4;
        if (nextSky > cur) {
          light[nIdx] = (nextSky << 4) | (light[nIdx] & 15);
          if (nextSky > 1) skyQueue.push(nIdx);
        }
      }
    }

    head = 0;
    while (head < blkQueue.length) {
      const idx = blkQueue[head++];
      const val = light[idx] & 15;
      if (val <= 1) continue;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;
      const nextBlk = val - 1;

      for (let d = 0; d < 6; d++) {
        const nx = lx + dirs[d][0];
        const ny = y + dirs[d][1];
        const nz = lz + dirs[d][2];
        if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
        const nIdx = bIdx(nx, ny, nz);
        if (isOpaqueBlock(blocks[nIdx])) continue;
        const cur = light[nIdx] & 15;
        if (nextBlk > cur) {
          light[nIdx] = (light[nIdx] & 0xf0) | nextBlk;
          if (nextBlk > 1) blkQueue.push(nIdx);
        }
      }
    }

    ch.dirtyLight = false;
  }

  // Build GPU Vertex Buffers for a Chunk (Zero-GC Typed-Array Mesher + Smooth 4-Neighbor AO)
  // Vertex stride: 16 floats: pos(3), normal(3), uvLayer(3), aoSkyBlkFlags(4), tint(3)
  buildChunkMeshData(ch) {
    if (ch.dirtyLight) this.computeChunkLight(ch);

    if (!this._opqBuf) {
      this._opqBuf = new Float32Array(131072);
      this._watBuf = new Float32Array(32768);
    }
    const opaque = { buf: this._opqBuf, len: 0 };
    const water = { buf: this._watBuf, len: 0 };
    const ensureBuf = (w, extra) => {
      if (w.len + extra > w.buf.length) {
        const next = new Float32Array(Math.max(w.buf.length * 2, w.len + extra));
        next.set(w.buf.subarray(0, w.len));
        w.buf = next;
      }
    };

    const baseX = ch.cx * CHUNK_SIZE;
    const baseZ = ch.cz * CHUNK_SIZE;
    const blocks = ch.blocks;

    const nbNegX = this.chunks.get(chunkKey(ch.cx - 1, ch.cz));
    const nbPosX = this.chunks.get(chunkKey(ch.cx + 1, ch.cz));
    const nbNegZ = this.chunks.get(chunkKey(ch.cx, ch.cz - 1));
    const nbPosZ = this.chunks.get(chunkKey(ch.cx, ch.cz + 1));

    const getB = (wx, wy, wz) => {
      if (wy < 0 || wy >= CHUNK_HEIGHT) return B.AIR;
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return blocks[bIdx(lx, wy, lz)];
      if (lx === -1 && lz >= 0 && lz < 16) return nbNegX ? nbNegX.blocks[bIdx(15, wy, lz)] : B.STONE;
      if (lx === 16 && lz >= 0 && lz < 16) return nbPosX ? nbPosX.blocks[bIdx(0, wy, lz)] : B.STONE;
      if (lz === -1 && lx >= 0 && lx < 16) return nbNegZ ? nbNegZ.blocks[bIdx(lx, wy, 15)] : B.STONE;
      if (lz === 16 && lx >= 0 && lx < 16) return nbPosZ ? nbPosZ.blocks[bIdx(lx, wy, 0)] : B.STONE;
      return this.getBlock(wx, wy, wz);
    };

    const getL = (wx, wy, wz) => {
      if (wy < 0) return 0;
      if (wy >= CHUNK_HEIGHT) return 0xf0;
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return ch.light[bIdx(lx, wy, lz)];
      if (lx === -1 && lz >= 0 && lz < 16) return nbNegX ? nbNegX.light[bIdx(15, wy, lz)] : 0xf0;
      if (lx === 16 && lz >= 0 && lz < 16) return nbPosX ? nbPosX.light[bIdx(0, wy, lz)] : 0xf0;
      if (lz === -1 && lx >= 0 && lx < 16) return nbNegZ ? nbNegZ.light[bIdx(lx, wy, 15)] : 0xf0;
      if (lz === 16 && lx >= 0 && lx < 16) return nbPosZ ? nbPosZ.light[bIdx(lx, wy, 0)] : 0xf0;
      return this.getLightPacked(wx, wy, wz);
    };

    const isOccluding = (wx, wy, wz) => {
      const id = getB(wx, wy, wz);
      const d = BLOCKS[id];
      return d ? d.opaque : false;
    };

    const pushQuad = (arr, p0, p1, p2, p3, n, uvs, layer, aos, skies, blks, flags, tint) => {
      ensureBuf(arr, 96);
      const b = arr.buf;
      let o = arr.len;
      const nx = n[0], ny = n[1], nz = n[2];
      const tr = tint[0], tg = tint[1], tb = tint[2];
      const emit = (p, uv, ao, sky, blk) => {
        b[o++] = p[0]; b[o++] = p[1]; b[o++] = p[2];
        b[o++] = nx;   b[o++] = ny;   b[o++] = nz;
        b[o++] = uv[0]; b[o++] = uv[1]; b[o++] = layer;
        b[o++] = ao;   b[o++] = sky;  b[o++] = blk; b[o++] = flags;
        b[o++] = tr;   b[o++] = tg;   b[o++] = tb;
      };
      if (aos[0] + aos[2] > aos[1] + aos[3]) {
        emit(p0, uvs[0], aos[0], skies[0], blks[0]);
        emit(p1, uvs[1], aos[1], skies[1], blks[1]);
        emit(p2, uvs[2], aos[2], skies[2], blks[2]);
        emit(p0, uvs[0], aos[0], skies[0], blks[0]);
        emit(p2, uvs[2], aos[2], skies[2], blks[2]);
        emit(p3, uvs[3], aos[3], skies[3], blks[3]);
      } else {
        emit(p1, uvs[1], aos[1], skies[1], blks[1]);
        emit(p2, uvs[2], aos[2], skies[2], blks[2]);
        emit(p3, uvs[3], aos[3], skies[3], blks[3]);
        emit(p1, uvs[1], aos[1], skies[1], blks[1]);
        emit(p3, uvs[3], aos[3], skies[3], blks[3]);
        emit(p0, uvs[0], aos[0], skies[0], blks[0]);
      }
      arr.len = o;
    };

    const pushBox = (arr, x0, y0, z0, x1, y1, z1, layer, sky, blk, flags, tint) => {
      const faces = [
        { n: [0, 1, 0], pts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
        { n: [0, -1, 0], pts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
        { n: [1, 0, 0], pts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
        { n: [-1, 0, 0], pts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
        { n: [0, 0, 1], pts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
        { n: [0, 0, -1], pts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
      ];
      const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
      const ones = [1, 1, 1, 1];
      const sk = [sky, sky, sky, sky];
      const bl = [blk, blk, blk, blk];
      for (const f of faces) {
        pushQuad(arr, f.pts[0], f.pts[1], f.pts[2], f.pts[3], f.n, uvs, layer, ones, sk, bl, flags, tint);
      }
    };

    // Tilted prism helper for authentic surface-mounted Wall Torches (anchored firmly into wall face!)
    const pushTiltedTorch = (arr, bx, by, bz, tiltX, tiltZ, layer, sky, blk, flags, tint) => {
      const r = 0.085;
      const h = 0.62;
      const b0 = [bx - r, by, bz - r];
      const b1 = [bx - r, by, bz + r];
      const b2 = [bx + r, by, bz + r];
      const b3 = [bx + r, by, bz - r];
      const t0 = [bx + tiltX - r, by + h, bz + tiltZ - r];
      const t1 = [bx + tiltX - r, by + h, bz + tiltZ + r];
      const t2 = [bx + tiltX + r, by + h, bz + tiltZ + r];
      const t3 = [bx + tiltX + r, by + h, bz + tiltZ - r];
      const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
      const ones = [1, 1, 1, 1];
      const sk = [sky, sky, sky, sky];
      const bl = [blk, blk, blk, blk];
      pushQuad(arr, t0, t1, t2, t3, [0, 1, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, b1, b0, b3, b2, [0, -1, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t2, b2, b3, t3, [1, 0, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t0, b0, b1, t1, [-1, 0, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t1, b1, b2, t2, [0, 0, 1], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t3, b3, b0, t0, [0, 0, -1], uvs, layer, ones, sk, bl, flags, tint);
    };

    const FACES = [
      { // +Y Top
        dir: [0, 1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
        corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, -1], [-1, 1], [1, 1], [1, -1]],
        faceKey: 'top',
      },
      { // -Y Bottom
        dir: [0, -1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
        corners: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, 1], [-1, -1], [1, -1], [1, 1]],
        faceKey: 'bottom',
      },
      { // +X East
        dir: [1, 0, 0], uAxis: [0, 1, 0], vAxis: [0, 0, 1],
        corners: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, 1], [-1, 1], [-1, -1], [1, -1]],
        faceKey: 'side',
      },
      { // -X West
        dir: [-1, 0, 0], uAxis: [0, 1, 0], vAxis: [0, 0, 1],
        corners: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, -1], [-1, -1], [-1, 1], [1, 1]],
        faceKey: 'side',
      },
      { // +Z South (Front)
        dir: [0, 0, 1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
        corners: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, 1], [-1, -1], [1, -1], [1, 1]],
        faceKey: 'front',
      },
      { // -Z North
        dir: [0, 0, -1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
        corners: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, 1], [1, -1], [-1, -1], [-1, 1]],
        faceKey: 'side',
      },
    ];

    const aoLevels = [0.42, 0.64, 0.82, 1.0];
    const white = [1, 1, 1];
    const aos = [1, 1, 1, 1];
    const skies = [1, 1, 1, 1];
    const blks = [0, 0, 0, 0];
    const pts = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const id = blocks[bIdx(lx, y, lz)];
          if (id === B.AIR) continue;
          const def = BLOCKS[id];
          if (!def) continue;

          const wx = baseX + lx;
          const bInfo = BIOME_INFO[ch.biomeMap[lz * CHUNK_SIZE + lx]];
          const tint = def.tintGrass ? bInfo.grassColor : (def.tintFoliage ? bInfo.foliageColor : white);

          // Special non-cube block meshes
          if (def.render === RENDER.CROSS) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const fl = def.wind ? 1.0 : 0.0;
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.92, 0.78, 0.78, 0.92];
            const sk = [sky, sky, sky, sky];
            const bl = [blk, blk, blk, blk];
            const a = [wx + 0.12, y + 1.0, wz + 0.12], b = [wx + 0.12, y, wz + 0.12];
            const c = [wx + 0.88, y, wz + 0.88], d = [wx + 0.88, y + 1.0, wz + 0.88];
            const e = [wx + 0.88, y + 1.0, wz + 0.12], f = [wx + 0.88, y, wz + 0.12];
            const g = [wx + 0.12, y, wz + 0.88], h = [wx + 0.12, y + 1.0, wz + 0.88];
            pushQuad(opaque, a, b, c, d, [0.7, 0.4, -0.7], uvs, def.texSide, ones, sk, bl, fl, tint);
            pushQuad(opaque, d, c, b, a, [-0.7, 0.4, 0.7], uvs, def.texSide, ones, sk, bl, fl, tint);
            pushQuad(opaque, e, f, g, h, [-0.7, 0.4, -0.7], uvs, def.texSide, ones, sk, bl, fl, tint);
            pushQuad(opaque, h, g, f, e, [0.7, 0.4, 0.7], uvs, def.texSide, ones, sk, bl, fl, tint);
            continue;
          }

          if (def.render === RENDER.PAD) {
            // Flat floating Swamp Lily Pad right atop water surface
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.96, 0.96, 0.96, 0.96], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            const py = y - 0.08;
            const p0 = [wx + 0.06, py, wz + 0.06], p1 = [wx + 0.06, py, wz + 0.94];
            const p2 = [wx + 0.94, py, wz + 0.94], p3 = [wx + 0.94, py, wz + 0.06];
            pushQuad(opaque, p0, p1, p2, p3, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 0, tint);
            pushQuad(opaque, p3, p2, p1, p0, [0, -1, 0], uvs, def.texSide, ones, sk, bl, 0, tint);
            continue;
          }

          if (def.render === RENDER.TORCH) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            if (def.wallSide === 'n') {
              // Mounted on -Z wall, tilting outward toward +Z
              pushTiltedTorch(opaque, wx + 0.5, y + 0.20, wz + 0.08, 0, 0.28, def.texSide, sky, 1.0, 2.0, white);
            } else if (def.wallSide === 's') {
              // Mounted on +Z wall, tilting outward toward -Z
              pushTiltedTorch(opaque, wx + 0.5, y + 0.20, wz + 0.92, 0, -0.28, def.texSide, sky, 1.0, 2.0, white);
            } else if (def.wallSide === 'w') {
              // Mounted on -X wall, tilting outward toward +X
              pushTiltedTorch(opaque, wx + 0.08, y + 0.20, wz + 0.5, 0.28, 0, def.texSide, sky, 1.0, 2.0, white);
            } else if (def.wallSide === 'e') {
              // Mounted on +X wall, tilting outward toward -X
              pushTiltedTorch(opaque, wx + 0.92, y + 0.20, wz + 0.5, -0.28, 0, def.texSide, sky, 1.0, 2.0, white);
            } else {
              // Upright floor torch centered cleanly on ground
              pushBox(opaque, wx + 0.41, y, wz + 0.41, wx + 0.59, y + 0.68, wz + 0.59, def.texSide, sky, 1.0, 2.0, white);
            }
            continue;
          }

          if (def.render === RENDER.LANTERN) {
            const lp = getL(wx, y, wz);
            pushBox(opaque, wx + 0.28, y + 0.05, wz + 0.28, wx + 0.72, y + 0.68, wz + 0.72, def.texSide, (lp >> 4) / 15, 1.0, 2.0, white);
            pushBox(opaque, wx + 0.42, y + 0.68, wz + 0.42, wx + 0.58, y + 0.96, wz + 0.58, def.texSide, (lp >> 4) / 15, 1.0, 0.0, white);
            continue;
          }

          if (def.render === RENDER.BREWING) {
            // 3D Alchemy Brewing Stand: stone base + glowing golden blaze rod + 3 potion phials
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = Math.max(0.75, (lp & 15) / 15);
            pushBox(opaque, wx + 0.10, y, wz + 0.10, wx + 0.90, y + 0.14, wz + 0.90, BLOCKS[B.COBBLESTONE].texSide, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.44, y + 0.14, wz + 0.44, wx + 0.56, y + 0.94, wz + 0.56, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 2.0, white);
            pushBox(opaque, wx + 0.18, y + 0.62, wz + 0.46, wx + 0.82, y + 0.70, wz + 0.54, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 0.0, white);
            pushBox(opaque, wx + 0.46, y + 0.62, wz + 0.18, wx + 0.54, y + 0.70, wz + 0.82, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 0.0, white);
            // 3 glowing brewed potion flasks
            pushBox(opaque, wx + 0.14, y + 0.14, wz + 0.40, wx + 0.34, y + 0.46, wz + 0.60, BLOCKS[B.AMETHYST_BLOCK].texSide, sky, 1.0, 2.0, [0.85, 0.45, 1.0]);
            pushBox(opaque, wx + 0.66, y + 0.14, wz + 0.40, wx + 0.86, y + 0.46, wz + 0.60, BLOCKS[B.DIAMOND_BLOCK].texSide, sky, 1.0, 2.0, [0.40, 0.95, 1.0]);
            pushBox(opaque, wx + 0.40, y + 0.14, wz + 0.68, wx + 0.60, y + 0.46, wz + 0.88, BLOCKS[B.EMERALD_BLOCK].texSide, sky, 1.0, 2.0, [0.45, 1.0, 0.55]);
            continue;
          }

          if (def.render === RENDER.CAULDRON) {
            // 3D Witch's Cast-Iron Cauldron filled with bubbling mystic emerald potion!
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = Math.max(0.65, (lp & 15) / 15);
            const wallTex = def.texSide;
            // Base & 4 iron walls
            pushBox(opaque, wx + 0.08, y, wz + 0.08, wx + 0.92, y + 0.22, wz + 0.92, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.06, wx + 0.94, y + 0.96, wz + 0.20, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.80, wx + 0.94, y + 0.96, wz + 0.94, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.20, wx + 0.20, y + 0.96, wz + 0.80, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.80, y + 0.20, wz + 0.20, wx + 0.94, y + 0.96, wz + 0.80, wallTex, sky, blk, 0.0, white);
            // Glowing emerald alchemy brew inside cauldron!
            pushBox(opaque, wx + 0.20, y + 0.24, wz + 0.20, wx + 0.80, y + 0.82, wz + 0.80, def.texTop, sky, 1.0, 2.0, [0.55, 1.0, 0.72]);
            continue;
          }

          if (def.render === RENDER.CAMPFIRE) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            pushBox(opaque, wx + 0.08, y, wz + 0.14, wx + 0.92, y + 0.26, wz + 0.36, BLOCKS[B.OAK_LOG].texSide, sky, 1.0, 0.0, white);
            pushBox(opaque, wx + 0.08, y, wz + 0.64, wx + 0.92, y + 0.26, wz + 0.86, BLOCKS[B.OAK_LOG].texSide, sky, 1.0, 0.0, white);
            pushBox(opaque, wx + 0.16, y + 0.16, wz + 0.10, wx + 0.38, y + 0.38, wz + 0.90, BLOCKS[B.OAK_LOG].texSide, sky, 1.0, 0.0, white);
            pushBox(opaque, wx + 0.62, y + 0.16, wz + 0.10, wx + 0.84, y + 0.38, wz + 0.90, BLOCKS[B.OAK_LOG].texSide, sky, 1.0, 0.0, white);
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [1, 1, 1, 1], sk = [sky, sky, sky, sky], bl = [1, 1, 1, 1];
            const a = [wx + 0.2, y + 1.0, wz + 0.2], b = [wx + 0.2, y + 0.15, wz + 0.2];
            const c = [wx + 0.8, y + 0.15, wz + 0.8], d = [wx + 0.8, y + 1.0, wz + 0.8];
            const e = [wx + 0.8, y + 1.0, wz + 0.2], f = [wx + 0.8, y + 0.15, wz + 0.2];
            const g = [wx + 0.2, y + 0.15, wz + 0.8], h = [wx + 0.2, y + 1.0, wz + 0.8];
            pushQuad(opaque, a, b, c, d, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
            pushQuad(opaque, d, c, b, a, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
            pushQuad(opaque, e, f, g, h, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
            pushQuad(opaque, h, g, f, e, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
            continue;
          }

          if (def.render === RENDER.DOOR) {
            // 2-Block-Tall Synchronized Oak Door (Bottom + Windowed Top panels!)
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const isOpen = id === B.DOOR_OPEN || id === B.DOOR_TOP_OPEN;
            if (isOpen) {
              pushBox(opaque, wx + 0.02, y, wz + 0.02, wx + 0.18, y + 1.0, wz + 0.98, def.texSide, sky, blk, 0, white);
            } else {
              pushBox(opaque, wx + 0.02, y, wz + 0.42, wx + 0.98, y + 1.0, wz + 0.58, def.texSide, sky, blk, 0, white);
            }
            continue;
          }

          if (def.render === RENDER.LADDER) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.95, 0.95, 0.95, 0.95], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            let p0, p1, p2, p3, n;
            if (isOccluding(wx, y, wz - 1)) {
              p0 = [wx, y + 1, wz + 0.08]; p1 = [wx, y, wz + 0.08]; p2 = [wx + 1, y, wz + 0.08]; p3 = [wx + 1, y + 1, wz + 0.08]; n = [0, 0, 1];
            } else if (isOccluding(wx, y, wz + 1)) {
              p0 = [wx + 1, y + 1, wz + 0.92]; p1 = [wx + 1, y, wz + 0.92]; p2 = [wx, y, wz + 0.92]; p3 = [wx, y + 1, wz + 0.92]; n = [0, 0, -1];
            } else if (isOccluding(wx - 1, y, wz)) {
              p0 = [wx + 0.08, y + 1, wz + 1]; p1 = [wx + 0.08, y, wz + 1]; p2 = [wx + 0.08, y, wz]; p3 = [wx + 0.08, y + 1, wz]; n = [1, 0, 0];
            } else {
              p0 = [wx + 0.92, y + 1, wz]; p1 = [wx + 0.92, y, wz]; p2 = [wx + 0.92, y, wz + 1]; p3 = [wx + 0.92, y + 1, wz + 1]; n = [-1, 0, 0];
            }
            pushQuad(opaque, p0, p1, p2, p3, n, uvs, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, p3, p2, p1, p0, [-n[0], -n[1], -n[2]], uvs, def.texSide, ones, sk, bl, 0, white);
            continue;
          }

          if (def.render === RENDER.RAIL) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const ones = [0.96, 0.96, 0.96, 0.96], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            const hasX = getB(wx - 1, y, wz) === B.RAIL || getB(wx + 1, y, wz) === B.RAIL;
            const hasZ = getB(wx, y, wz - 1) === B.RAIL || getB(wx, y, wz + 1) === B.RAIL;
            const rotX = hasX && !hasZ;
            const uvs = rotX
              ? [[0, 1], [1, 1], [1, 0], [0, 0]]
              : [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ry = y + 0.045;
            const p0 = [wx, ry, wz], p1 = [wx, ry, wz + 1], p2 = [wx + 1, ry, wz + 1], p3 = [wx + 1, ry, wz];
            pushQuad(opaque, p0, p1, p2, p3, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, p3, p2, p1, p0, [0, -1, 0], uvs, def.texSide, ones, sk, bl, 0, white);
            continue;
          }

          if (def.render === RENDER.FENCE) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const tex = def.texSide;
            pushBox(opaque, wx + 0.37, y, wz + 0.37, wx + 0.63, y + 1.0, wz + 0.63, tex, sky, blk, 0, white);
            const connects = (nx, nz) => {
              const nid = getB(nx, y, nz);
              const nd = BLOCKS[nid];
              return nid === B.OAK_FENCE || (nd && nd.opaque);
            };
            if (connects(wx + 1, wz)) {
              pushBox(opaque, wx + 0.63, y + 0.70, wz + 0.44, wx + 1.0, y + 0.88, wz + 0.56, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.63, y + 0.28, wz + 0.44, wx + 1.0, y + 0.46, wz + 0.56, tex, sky, blk, 0, white);
            }
            if (connects(wx - 1, wz)) {
              pushBox(opaque, wx, y + 0.70, wz + 0.44, wx + 0.37, y + 0.88, wz + 0.56, tex, sky, blk, 0, white);
              pushBox(opaque, wx, y + 0.28, wz + 0.44, wx + 0.37, y + 0.46, wz + 0.56, tex, sky, blk, 0, white);
            }
            if (connects(wx, wz + 1)) {
              pushBox(opaque, wx + 0.44, y + 0.70, wz + 0.63, wx + 0.56, y + 0.88, wz + 1.0, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.44, y + 0.28, wz + 0.63, wx + 0.56, y + 0.46, wz + 1.0, tex, sky, blk, 0, white);
            }
            if (connects(wx, wz - 1)) {
              pushBox(opaque, wx + 0.44, y + 0.70, wz, wx + 0.56, y + 0.88, wz + 0.37, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.44, y + 0.28, wz, wx + 0.56, y + 0.46, wz + 0.37, tex, sky, blk, 0, white);
            }
            continue;
          }

          // Standard Full-Cube Block (Solid, Cutout Leaves, Water, Glass, slightly recessed Farmland & Dirt Path)
          const isWater = def.render === RENDER.WATER;
          const isGlass = def.render === RENDER.GLASS;
          const targetArr = (isWater || isGlass) ? water : opaque;
          let yTopOffset = 0.0;
          if (isWater && getB(wx, y + 1, wz) !== B.WATER) yTopOffset = -0.12;
          else if (id === B.FARMLAND || id === B.PATH_BLOCK) yTopOffset = -0.06;

          for (let fi = 0; fi < 6; fi++) {
            const F = FACES[fi];
            const nx = wx + F.dir[0];
            const ny = y + F.dir[1];
            const nz = wz + F.dir[2];
            const nbId = getB(nx, ny, nz);
            const nbDef = BLOCKS[nbId];

            if (isWater) {
              const nbWaterlogged = nbId === B.WATER || (ny <= SEA_LEVEL && nbDef && nbDef.render === RENDER.CROSS);
              if (nbWaterlogged || fi === 1) continue;
              if (nbDef && nbDef.opaque) continue;
            } else if (isGlass) {
              if (nbId === id || (nbDef && nbDef.opaque)) continue;
            } else if (def.render === RENDER.CUTOUT) {
              if (nbId === id || (nbDef && nbDef.opaque)) continue;
            } else {
              if (nbDef && nbDef.opaque) continue;
            }

            let layer = def.texSide;
            let faceTint = tint;
            if (F.faceKey === 'top') {
              layer = def.texTop;
            } else if (F.faceKey === 'bottom') {
              layer = def.texBottom;
              if (def.tintGrass) faceTint = white;
            } else if (F.faceKey === 'front') {
              layer = def.texFront ?? def.texSide;
              if (def.tintGrass) faceTint = white;
            } else {
              if (def.tintGrass) faceTint = white;
            }
            if (isWater) faceTint = bInfo.waterColor;

            const centerL = getL(nx, ny, nz);
            const cSky = centerL >> 4;
            const cBlk = centerL & 15;

            for (let ci = 0; ci < 4; ci++) {
              const c = F.corners[ci];
              const pt = pts[ci];
              pt[0] = wx + c[0];
              pt[1] = y + c[1] + (c[1] === 1 ? yTopOffset : 0);
              pt[2] = wz + c[2];

              if (isWater) {
                aos[ci] = 1.0;
                skies[ci] = cSky / 15;
                blks[ci] = cBlk / 15;
              } else {
                const su = F.sSign[ci][0];
                const sv = F.sSign[ci][1];
                const s1x = nx + F.uAxis[0] * su, s1y = ny + F.uAxis[1] * su, s1z = nz + F.uAxis[2] * su;
                const s2x = nx + F.vAxis[0] * sv, s2y = ny + F.vAxis[1] * sv, s2z = nz + F.vAxis[2] * sv;
                const cx2 = s1x + F.vAxis[0] * sv, cy2 = s1y + F.vAxis[1] * sv, cz2 = s1z + F.vAxis[2] * sv;

                const o1 = isOccluding(s1x, s1y, s1z) ? 1 : 0;
                const o2 = isOccluding(s2x, s2y, s2z) ? 1 : 0;
                const oc = isOccluding(cx2, cy2, cz2) ? 1 : 0;
                const occ = (o1 && o2) ? 0 : (3 - (o1 + o2 + oc));
                aos[ci] = aoLevels[occ];

                let skySum = cSky, blkSum = cBlk, count = 1;
                if (!o1) { const l1 = getL(s1x, s1y, s1z); skySum += (l1 >> 4); blkSum += (l1 & 15); count++; }
                if (!o2) { const l2 = getL(s2x, s2y, s2z); skySum += (l2 >> 4); blkSum += (l2 & 15); count++; }
                if (!oc && !(o1 && o2)) { const lc = getL(cx2, cy2, cz2); skySum += (lc >> 4); blkSum += (lc & 15); count++; }
                skies[ci] = (skySum / count) / 15;
                blks[ci] = (blkSum / count) / 15;
              }
            }

            let flags = 0;
            if (isWater) flags = 3.0;
            else if (isGlass) flags = 4.0;
            else if (def.wind) flags = 1.0;
            else if (def.light >= 10) flags = 2.0;

            pushQuad(targetArr, pts[0], pts[1], pts[2], pts[3], F.dir, F.uvs, layer, aos, skies, blks, flags, faceTint);
          }
        }
      }
    }

    this._opqBuf = opaque.buf;
    this._watBuf = water.buf;
    ch.dirtyMesh = false;
    return {
      opaqueData: opaque.len > 0 ? opaque.buf.slice(0, opaque.len) : new Float32Array(0),
      waterData: water.len > 0 ? water.buf.slice(0, water.len) : new Float32Array(0),
    };
  }

  // Serialize world deltas, containers, dropped items & death waypoint for saving
  serialize() {
    const mods = [];
    for (const [k, v] of this.modifications) mods.push([k, v]);
    const chests = [];
    for (const [k, v] of this.chests) chests.push([k, v]);
    const furnaces = [];
    for (const [k, v] of this.furnaces) furnaces.push([k, v]);
    const droppedItems = this.droppedItems.slice(0, 128).map((d) => ({
      x: Math.round(d.x * 100) / 100,
      y: Math.round(d.y * 100) / 100,
      z: Math.round(d.z * 100) / 100,
      item: d.item,
      age: Math.round((d.age || 0) * 10) / 10,
    }));
    return {
      seed: this.seed,
      mods,
      chests,
      furnaces,
      droppedItems,
      deathPoint: this.deathPoint,
      discovered: Array.from(this.discoveredStructures),
    };
  }

  deserialize(data) {
    if (!data) return;
    this.modifications.clear();
    if (Array.isArray(data.mods)) {
      for (const [k, v] of data.mods) this.modifications.set(k, v);
    }
    this.chests.clear();
    if (Array.isArray(data.chests)) {
      for (const [k, v] of data.chests) this.chests.set(k, v);
    }
    this.furnaces.clear();
    if (Array.isArray(data.furnaces)) {
      for (const [k, v] of data.furnaces) this.furnaces.set(k, v);
    }
    this.droppedItems = Array.isArray(data.droppedItems)
      ? data.droppedItems.map((d) => ({
          x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0,
          item: d.item, age: d.age || 0, pickupDelay: 0.2,
        }))
      : [];
    this.deathPoint = data.deathPoint || null;
    this.discoveredStructures = new Set(data.discovered || []);
  }
}
