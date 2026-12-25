// ============================================================================
// AETHERCRAFT — Handcrafted Procedural Structures & Exploration Landmarks
// ============================================================================

import { B, ITEM, SEA_LEVEL, CHUNK_SIZE, CHUNK_HEIGHT } from './constants.js';
import { hashCoords, mulberry32 } from './noise.js';
import { BIOME } from './biomes.js';

export const STRUCT_TYPE = {
  CABIN: 'Woodland Outpost',
  WATCHTOWER: 'Ancient Watchtower',
  PYRAMID: 'Sun Temple Pyramid',
  PAGODA: 'Sakura Shrine Pagoda',
  WAYSTONE: 'Aether Waystone Ruins',
  BRIDGE: 'Alpine Stone Arch',
  SUNKEN_RUIN: 'Sunken Prismarine Sanctum',
  CRYSTAL_VAULT: 'Crystal Cavern Vault',
};

const REGION_CHUNKS = 5; // 1 structure opportunity per 5x5 chunk region (80x80 blocks)

// Generate curated exploration loot for structure chests
export function generateLootForStructure(seed, wx, wy, wz, type) {
  const rand = mulberry32((seed ^ (wx * 73856093) ^ (wy * 19349663) ^ (wz * 83492791)) >>> 0);
  const slots = new Array(27).fill(null);

  const pick = (arr) => arr[(rand() * arr.length) | 0];
  const addItem = (id, count) => {
    for (let tries = 0; tries < 27; tries++) {
      const idx = (rand() * 27) | 0;
      if (!slots[idx]) {
        slots[idx] = { id, count };
        return;
      }
    }
  };

  // Guaranteed exciting rewards tailored to structure theme
  addItem(B.TORCH, 8 + ((rand() * 12) | 0));
  addItem(ITEM.APPLE, 3 + ((rand() * 5) | 0));
  addItem(ITEM.BREAD, 2 + ((rand() * 4) | 0));

  if (type === STRUCT_TYPE.CABIN) {
    addItem(ITEM.STONE_PICKAXE, 1);
    addItem(ITEM.STONE_AXE, 1);
    addItem(B.OAK_PLANKS, 24);
    addItem(ITEM.COAL, 12);
    addItem(B.LANTERN, 4);
  } else if (type === STRUCT_TYPE.WATCHTOWER) {
    addItem(ITEM.IRON_SWORD, 1);
    addItem(ITEM.IRON_PICKAXE, 1);
    addItem(ITEM.IRON_INGOT, 6 + ((rand() * 6) | 0));
    addItem(B.TNT, 3);
    addItem(B.LANTERN, 4);
  } else if (type === STRUCT_TYPE.PYRAMID) {
    addItem(ITEM.GOLD_INGOT, 8 + ((rand() * 8) | 0));
    addItem(ITEM.DIAMOND, 2 + ((rand() * 3) | 0));
    addItem(ITEM.GOLD_PICKAXE, 1);
    addItem(B.TNT, 4);
    addItem(B.GLOWSTONE, 6);
  } else if (type === STRUCT_TYPE.PAGODA) {
    addItem(ITEM.AMETHYST_SHARD, 8 + ((rand() * 6) | 0));
    addItem(B.LANTERN, 6);
    addItem(B.SAKURA_LEAVES, 24);
    addItem(ITEM.IRON_AXE, 1);
    addItem(ITEM.DIAMOND, 2);
  } else if (type === STRUCT_TYPE.SUNKEN_RUIN) {
    addItem(B.SEA_LANTERN, 6);
    addItem(B.PRISMARINE, 24);
    addItem(ITEM.DIAMOND, 3);
    addItem(ITEM.GOLD_INGOT, 8);
  } else if (type === STRUCT_TYPE.CRYSTAL_VAULT) {
    addItem(ITEM.DIAMOND_PICKAXE, 1);
    addItem(ITEM.DIAMOND, 4 + ((rand() * 4) | 0));
    addItem(ITEM.AMETHYST_SHARD, 12);
    addItem(B.GLOWSTONE, 8);
  } else {
    addItem(pick([ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SWORD]), 1);
    addItem(ITEM.IRON_INGOT, 5 + ((rand() * 5) | 0));
    addItem(ITEM.AMETHYST_SHARD, 4 + ((rand() * 4) | 0));
  }

  return slots;
}

export class StructureManager {
  constructor(seed, sampler) {
    this.seed = seed;
    this.sampler = sampler;
    this.regionCache = new Map();
  }

  // Deterministic structure info for a 5x5 chunk region
  getRegionStructure(rx, rz) {
    const key = `${rx},${rz}`;
    if (this.regionCache.has(key)) return this.regionCache.get(key);

    // Special curated landmark in region (0, 0) near spawn so players immediately see a striking explorer's outpost & watchtower!
    if (rx === 0 && rz === 0) {
      const wx = 26;
      const wz = -22;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz,
        x: wx,
        y: Math.max(SEA_LEVEL + 2, col.height),
        z: wz,
        type: STRUCT_TYPE.WATCHTOWER,
        radius: 10,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === -1 && rz === 0) {
      const wx = -28;
      const wz = 18;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz,
        x: wx,
        y: Math.max(SEA_LEVEL + 2, col.height),
        z: wz,
        type: STRUCT_TYPE.CABIN,
        radius: 10,
      };
      this.regionCache.set(key, st);
      return st;
    }

    const rChance = hashCoords(this.seed, rx, rz, 777);
    if (rChance > 0.78) {
      this.regionCache.set(key, null);
      return null;
    }

    const ox = Math.floor(hashCoords(this.seed, rx, rz, 101) * (REGION_CHUNKS * CHUNK_SIZE - 26)) + 13;
    const oz = Math.floor(hashCoords(this.seed, rx, rz, 202) * (REGION_CHUNKS * CHUNK_SIZE - 26)) + 13;
    const wx = rx * REGION_CHUNKS * CHUNK_SIZE + ox;
    const wz = rz * REGION_CHUNKS * CHUNK_SIZE + oz;
    const col = this.sampler.sampleColumn(wx, wz);

    let type = STRUCT_TYPE.WAYSTONE;
    let y = col.height;

    if (col.height <= SEA_LEVEL - 3) {
      type = STRUCT_TYPE.SUNKEN_RUIN;
      y = Math.max(12, col.height);
    } else if (col.biomeId === BIOME.DESERT) {
      type = STRUCT_TYPE.PYRAMID;
    } else if (col.biomeId === BIOME.SAKURA) {
      type = STRUCT_TYPE.PAGODA;
    } else if (col.biomeId === BIOME.ALPINE) {
      type = rChance < 0.36 ? STRUCT_TYPE.WATCHTOWER : STRUCT_TYPE.BRIDGE;
    } else if (col.biomeId === BIOME.VOLCANIC) {
      type = STRUCT_TYPE.WAYSTONE;
    } else {
      const pickVal = hashCoords(this.seed, rx, rz, 303);
      if (pickVal < 0.30) type = STRUCT_TYPE.WATCHTOWER;
      else if (pickVal < 0.60) type = STRUCT_TYPE.CABIN;
      else if (pickVal < 0.84) type = STRUCT_TYPE.WAYSTONE;
      else {
        type = STRUCT_TYPE.CRYSTAL_VAULT;
        y = 14 + Math.floor(hashCoords(this.seed, rx, rz, 404) * 10);
      }
    }

    const st = { rx, rz, x: wx, y, z: wz, type, radius: 12 };
    this.regionCache.set(key, st);
    return st;
  }

  getNearbyStructures(wx, wz, regionRadius = 3) {
    const crx = Math.floor(wx / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(wz / (REGION_CHUNKS * CHUNK_SIZE));
    const list = [];
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (st) list.push(st);
      }
    }
    return list;
  }

  // Stamp any structures overlapping chunk (cx, cz) into chunk.blocks
  stampChunk(cx, cz, chunkBlocks, onChestPlaced) {
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE - 1;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE - 1;

    const crx = Math.floor(minX / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(minZ / (REGION_CHUNKS * CHUNK_SIZE));

    const setB = (wx, wy, wz, id) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 1 || wy >= CHUNK_HEIGHT - 1) return;
      const lx = wx - minX;
      const lz = wz - minZ;
      chunkBlocks[(wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = id;
    };

    const fillFoundation = (wx, topY, wz, blockId) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ) return;
      const lx = wx - minX;
      const lz = wz - minZ;
      for (let y = topY - 1; y >= Math.max(2, topY - 12); y--) {
        const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
        const cur = chunkBlocks[idx];
        if (cur !== B.AIR && cur !== B.WATER && cur !== B.TALL_GRASS && cur !== B.OAK_LEAVES && cur !== B.SPRUCE_LEAVES && cur !== B.SAKURA_LEAVES) {
          break;
        }
        chunkBlocks[idx] = blockId;
      }
    };

    const placeChest = (wx, wy, wz, stType) => {
      setB(wx, wy, wz, B.CHEST);
      if (wx >= minX && wx <= maxX && wz >= minZ && wz <= maxZ && onChestPlaced) {
        onChestPlaced(wx, wy, wz, stType);
      }
    };

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st) continue;
        if (st.x + st.radius < minX || st.x - st.radius > maxX || st.z + st.radius < minZ || st.z - st.radius > maxZ) {
          continue;
        }
        this._buildStructure(st, setB, fillFoundation, placeChest);
      }
    }
  }

  _buildStructure(st, setB, fillFoundation, placeChest) {
    const { x: sx, y: sy, z: sz, type } = st;

    if (type === STRUCT_TYPE.WATCHTOWER) {
      const H = 15;
      // Stone plinth & foundation
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (Math.abs(dx) === 4 && Math.abs(dz) === 4) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, B.STONE_BRICKS);
        }
      }
      // Tower shaft
      for (let y = 1; y <= H; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const onEdge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            if (onEdge) {
              // Doorway on south face
              if (dz === 3 && dx === 0 && (y === 1 || y === 2)) {
                setB(sx + dx, sy + y, sz + dz, y === 1 ? B.DOOR_CLOSED : B.AIR);
                continue;
              }
              // Slit windows on mid levels
              if (!corner && (dx === 0 || dz === 0) && (y === 5 || y === 6 || y === 10 || y === 11)) {
                setB(sx + dx, sy + y, sz + dz, B.GLASS);
                continue;
              }
              const mat = corner ? B.CARVED_STONE : ((dx + dz + y) % 5 === 0 ? B.MOSSY_BRICKS : B.STONE_BRICKS);
              setB(sx + dx, sy + y, sz + dz, mat);
            } else {
              // Interior floors at y=5, y=10, y=14
              if (y === 5 || y === 10 || y === 14) {
                if (dx === -2 && dz === -2) {
                  setB(sx + dx, sy + y, sz + dz, B.LADDER);
                } else {
                  setB(sx + dx, sy + y, sz + dz, B.OAK_PLANKS);
                }
              } else {
                setB(sx + dx, sy + y, sz + dz, B.AIR);
              }
            }
          }
        }
        // Climbable interior ladder column
        if (y >= 1 && y <= H) {
          setB(sx - 2, sy + y, sz - 2, B.LADDER);
        }
      }
      // Battlement parapet overhang + corner lanterns
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          if (!edge) continue;
          setB(sx + dx, sy + H, sz + dz, B.STONE_BRICKS);
          if ((Math.abs(dx) + Math.abs(dz)) % 2 === 0) {
            setB(sx + dx, sy + H + 1, sz + dz, B.CARVED_STONE);
          }
        }
      }
      // Glowing beacon lanterns & roof treasure chest!
      setB(sx - 4, sy + H + 2, sz - 4, B.LANTERN);
      setB(sx + 4, sy + H + 2, sz - 4, B.LANTERN);
      setB(sx - 4, sy + H + 2, sz + 4, B.LANTERN);
      setB(sx + 4, sy + H + 2, sz + 4, B.LANTERN);
      setB(sx, sy + 1, sz, B.CRAFTING_TABLE);
      setB(sx + 2, sy + 1, sz - 2, B.FURNACE_LIT);
      setB(sx, sy + 3, sz - 2, B.TORCH);
      setB(sx, sy + 7, sz + 2, B.TORCH);
      setB(sx, sy + 12, sz - 2, B.TORCH);
      placeChest(sx + 1, sy + H, sz + 1, type);
      setB(sx, sy + H, sz - 1, B.CAMPFIRE);
      return;
    }

    if (type === STRUCT_TYPE.CABIN) {
      // Cozy timber-framed Explorer's Cabin with slate shingle pitched roof & chimney
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, Math.abs(dx) <= 4 && Math.abs(dz) <= 3 ? B.OAK_PLANKS : B.STONE_BRICKS);
        }
      }
      for (let y = 1; y <= 4; y++) {
        for (let dx = -4; dx <= 4; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const onWall = Math.abs(dx) === 4 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 4 && Math.abs(dz) === 3;
            if (!onWall) {
              setB(sx + dx, sy + y, sz + dz, B.AIR);
              continue;
            }
            if (dz === 3 && dx === 0 && (y === 1 || y === 2)) {
              setB(sx + dx, sy + y, sz + dz, y === 1 ? B.DOOR_CLOSED : B.AIR);
            } else if (!corner && y === 2 && (Math.abs(dx) === 2 || dz === 0)) {
              setB(sx + dx, sy + y, sz + dz, B.GLASS);
            } else if (corner) {
              setB(sx + dx, sy + y, sz + dz, B.OAK_LOG);
            } else {
              setB(sx + dx, sy + y, sz + dz, y === 1 ? B.COBBLESTONE : B.TIMBER_FRAME);
            }
          }
        }
      }
      // Pitched slate shingle roof
      for (let r = 0; r <= 4; r++) {
        for (let dx = -5; dx <= 5; dx++) {
          setB(sx + dx, sy + 4 + r, sz - (4 - r), B.ROOF_SHINGLES);
          setB(sx + dx, sy + 4 + r, sz + (4 - r), B.ROOF_SHINGLES);
          if (Math.abs(dx) === 4 && r < 4) {
            for (let dz = -(3 - r); dz <= (3 - r); dz++) {
              setB(sx + dx, sy + 4 + r, sz + dz, B.OAK_PLANKS);
            }
          }
        }
      }
      // Stone chimney
      for (let y = 1; y <= 10; y++) setB(sx - 3, sy + y, sz - 2, B.COBBLESTONE);
      // Furnishings
      setB(sx - 2, sy + 1, sz - 2, B.FURNACE_LIT);
      setB(sx - 1, sy + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx + 2, sy + 1, sz - 2, B.BOOKSHELF);
      setB(sx + 3, sy + 1, sz - 2, B.BOOKSHELF);
      placeChest(sx + 3, sy + 1, sz + 1, type);
      setB(sx, sy + 3, sz, B.LANTERN);
      setB(sx - 1, sy + 2, sz + 4, B.LANTERN);
      setB(sx + 1, sy + 2, sz + 4, B.LANTERN);
      // Exterior cozy campfire
      setB(sx + 2, sy + 1, sz + 5, B.CAMPFIRE);
      return;
    }

    if (type === STRUCT_TYPE.PYRAMID) {
      // Stepped sandstone pyramid with recessed glowing vault & gold treasure
      const baseR = 8;
      for (let step = 0; step <= baseR; step++) {
        const r = baseR - step;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const onEdge = Math.abs(dx) === r || Math.abs(dz) === r;
            if (step === 0) fillFoundation(sx + dx, sy, sz + dz, B.SANDSTONE);
            if (step === 0) {
              setB(sx + dx, sy, sz + dz, B.SANDSTONE_BRICKS);
            } else if (onEdge || step === baseR) {
              const mat = step === baseR ? B.GOLD_BLOCK : (step % 2 === 0 ? B.SANDSTONE_BRICKS : B.SANDSTONE);
              setB(sx + dx, sy + step, sz + dz, mat);
            } else {
              setB(sx + dx, sy + step, sz + dz, B.AIR);
            }
          }
        }
      }
      // Grand doorway on +Z side
      for (let dz = 4; dz <= 9; dz++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx, sy + y, sz + dz, B.AIR);
          setB(sx - 1, sy + y, sz + dz, B.AIR);
          setB(sx + 1, sy + y, sz + dz, B.AIR);
        }
      }
      setB(sx - 2, sy + 3, sz + 8, B.TORCH);
      setB(sx + 2, sy + 3, sz + 8, B.TORCH);
      // Inner sanctuary pillars + glowing gold altar
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        for (let y = 1; y <= 4; y++) setB(sx + px, sy + y, sz + pz, B.CARVED_STONE);
        setB(sx + px, sy + 5, sz + pz, B.GLOWSTONE);
      }
      setB(sx, sy + 1, sz, B.GOLD_BLOCK);
      placeChest(sx, sy + 2, sz, type);
      setB(sx - 1, sy + 1, sz, B.GOLD_BLOCK);
      setB(sx + 1, sy + 1, sz, B.GOLD_BLOCK);
      return;
    }

    if (type === STRUCT_TYPE.PAGODA) {
      // Multi-tier Sakura Pagoda Shrine
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.STONE_BRICKS);
          setB(sx + dx, sy, sz + dz, B.MARBLE);
        }
      }
      const makeTier = (baseY, halfW, height, roofW) => {
        for (let y = 1; y <= height; y++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfW; dz <= halfW; dz++) {
              const corner = Math.abs(dx) === halfW && Math.abs(dz) === halfW;
              if (corner) setB(sx + dx, baseY + y, sz + dz, B.SAKURA_LOG);
              else setB(sx + dx, baseY + y, sz + dz, B.AIR);
            }
          }
        }
        // Flared red pagoda eaves
        for (let dx = -roofW; dx <= roofW; dx++) {
          for (let dz = -roofW; dz <= roofW; dz++) {
            const onOuter = Math.abs(dx) === roofW || Math.abs(dz) === roofW;
            const corner = Math.abs(dx) === roofW && Math.abs(dz) === roofW;
            setB(sx + dx, baseY + height + (corner ? 1 : 0), sz + dz, B.RED_BRICK_ROOF);
            if (onOuter && !corner && Math.abs(dx) === 0 || Math.abs(dz) === 0) {
              // subtle lantern hang
            }
          }
        }
        setB(sx - roofW, baseY + height - 1, sz - roofW, B.LANTERN);
        setB(sx + roofW, baseY + height - 1, sz - roofW, B.LANTERN);
        setB(sx - roofW, baseY + height - 1, sz + roofW, B.LANTERN);
        setB(sx + roofW, baseY + height - 1, sz + roofW, B.LANTERN);
      };
      makeTier(sy, 4, 4, 6);
      makeTier(sy + 5, 3, 4, 5);
      makeTier(sy + 10, 2, 3, 3);
      // Golden finial spire
      for (let y = 14; y <= 17; y++) setB(sx, sy + y, sz, B.GOLD_BLOCK);
      setB(sx, sy + 18, sz, B.GLOWSTONE);
      // Shrine interior crystal altar + loot chest
      setB(sx, sy + 1, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 2, sz, B.LANTERN);
      placeChest(sx + 2, sy + 1, sz, type);
      return;
    }

    if (type === STRUCT_TYPE.WAYSTONE) {
      // Overgrown Ancient Stone Archways & Aether Crystal Obelisk
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (dx * dx + dz * dz <= 26) {
            fillFoundation(sx + dx, sy, sz + dz, B.MOSSY_BRICKS);
            setB(sx + dx, sy, sz + dz, (dx + dz) % 2 === 0 ? B.STONE_BRICKS : B.MOSSY_BRICKS);
          }
        }
      }
      // 4 rune arches
      for (const [ax, az] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) {
        for (let y = 1; y <= 5; y++) {
          setB(sx + ax, sy + y, sz + az, y === 3 ? B.CARVED_STONE : B.MOSSY_BRICKS);
        }
        setB(sx + ax, sy + 6, sz + az, B.LANTERN);
      }
      // Central floating/glowing aether obelisk
      setB(sx, sy + 1, sz, B.CARVED_STONE);
      setB(sx, sy + 2, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 3, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 4, sz, B.SEA_LANTERN);
      setB(sx, sy + 5, sz, B.AMETHYST_BLOCK);
      placeChest(sx + 2, sy + 1, sz + 2, type);
      return;
    }

    if (type === STRUCT_TYPE.BRIDGE) {
      // Sculpted Alpine Stone Archway with lanterns
      for (let dx = -7; dx <= 7; dx++) {
        const archY = Math.round(Math.cos((dx / 7) * (Math.PI / 2)) * 3);
        for (let dz = -2; dz <= 2; dz++) {
          const edge = Math.abs(dz) === 2;
          setB(sx + dx, sy + archY, sz + dz, B.STONE_BRICKS);
          if (edge) {
            setB(sx + dx, sy + archY + 1, sz + dz, dx % 3 === 0 ? B.CARVED_STONE : B.MOSSY_BRICKS);
            if (dx === 0 || Math.abs(dx) === 6) {
              setB(sx + dx, sy + archY + 2, sz + dz, B.LANTERN);
            }
          }
        }
        if (Math.abs(dx) >= 5) {
          for (let dz = -2; dz <= 2; dz++) fillFoundation(sx + dx, sy + archY, sz + dz, B.COBBLESTONE);
        }
      }
      placeChest(sx, sy + 4, sz, type);
      return;
    }

    if (type === STRUCT_TYPE.SUNKEN_RUIN) {
      // Underwater Glowing Prismarine Sanctuary
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.PRISMARINE);
          setB(sx + dx, sy, sz + dz, B.PRISMARINE);
        }
      }
      for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, -4], [0, 4]]) {
        for (let y = 1; y <= 6; y++) {
          setB(sx + px, sy + y, sz + pz, y === 6 ? B.SEA_LANTERN : B.PRISMARINE);
        }
      }
      setB(sx, sy + 1, sz, B.SEA_LANTERN);
      setB(sx - 1, sy + 1, sz, B.GOLD_BLOCK);
      setB(sx + 1, sy + 1, sz, B.GOLD_BLOCK);
      placeChest(sx, sy + 2, sz, type);
      return;
    }

    if (type === STRUCT_TYPE.CRYSTAL_VAULT) {
      // Subterranean Amethyst & Diamond Dungeon Chamber
      for (let y = -1; y <= 6; y++) {
        for (let dx = -5; dx <= 5; dx++) {
          for (let dz = -5; dz <= 5; dz++) {
            const shell = y === -1 || y === 6 || Math.abs(dx) === 5 || Math.abs(dz) === 5;
            if (shell) {
              const mat = ((dx + dz + y) % 7 === 0) ? B.AMETHYST_ORE : B.STONE_BRICKS;
              setB(sx + dx, sy + y, sz + dz, mat);
            } else {
              setB(sx + dx, sy + y, sz + dz, B.AIR);
            }
          }
        }
      }
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        for (let y = 0; y <= 4; y++) setB(sx + px, sy + y, sz + pz, B.AMETHYST_BLOCK);
        setB(sx + px, sy + 5, sz + pz, B.GLOWSTONE);
      }
      setB(sx, sy, sz, B.DIAMOND_ORE);
      placeChest(sx, sy + 1, sz, type);
    }
  }
}
