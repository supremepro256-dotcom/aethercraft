// ============================================================================
// AETHERCRAFT — Handcrafted Villages, Farms, Witch Huts, Mines & Landmarks
// ============================================================================

import { B, ITEM, ENCHANT_LIST, SEA_LEVEL, CHUNK_SIZE, CHUNK_HEIGHT } from './constants.js';
import { hashCoords, mulberry32 } from './noise.js';
import { BIOME } from './biomes.js';

export const STRUCT_TYPE = {
  VILLAGE: 'Frontier Village',
  DESERT_VILLAGE: 'Oasis Sandstone Village',
  WITCH_HUT: 'Witchwood Apothecary Hut',
  SURFACE_MINE: 'Deep Ore Quarry Mine',
  CABIN: 'Woodland Outpost',
  WATCHTOWER: 'Ancient Watchtower',
  MINESHAFT: 'Abandoned Mineshaft',
  MINESHAFT_LIBRARY: 'Mineshaft Library',
  PYRAMID: 'Sun Temple Pyramid',
  PAGODA: 'Sakura Shrine Pagoda',
  WAYSTONE: 'Aether Waystone Ruins',
  BRIDGE: 'Alpine Stone Arch',
  SUNKEN_RUIN: 'Sunken Prismarine Sanctum',
  CRYSTAL_VAULT: 'Crystal Cavern Vault',
};

const REGION_CHUNKS = 5; // 1 structure opportunity per 5x5 chunk region (80x80 blocks)

// Generate curated exploration loot for structure chests
// STRICT RULE: All 13 types of Enchanted Books drop EXCLUSIVELY in STRUCT_TYPE.MINESHAFT_LIBRARY chests!
export function generateLootForStructure(seed, wx, wy, wz, type) {
  const rand = mulberry32((seed ^ (wx * 73856093) ^ (wy * 19349663) ^ (wz * 83492791)) >>> 0);
  const slots = new Array(27).fill(null);

  const pick = (arr) => arr[(rand() * arr.length) | 0];
  const addStack = (stack) => {
    for (let tries = 0; tries < 27; tries++) {
      const idx = (rand() * 27) | 0;
      if (!slots[idx]) {
        slots[idx] = stack;
        return;
      }
    }
    for (let i = 0; i < 27; i++) {
      if (!slots[i]) { slots[i] = stack; return; }
    }
  };
  const addItem = (id, count) => addStack({ id, count });

  if (type === STRUCT_TYPE.MINESHAFT_LIBRARY) {
    // EXCLUSIVE SOURCE OF ALL 13 ENCHANTMENT BOOKS!
    // Spawn 3 distinct random Enchanted Books drawn across all 13 ENCHANT_LIST types
    const pool = ENCHANT_LIST.slice();
    const bookCount = 3;
    for (let b = 0; b < bookCount && pool.length > 0; b++) {
      const pickIdx = (rand() * pool.length) | 0;
      const ench = pool.splice(pickIdx, 1)[0];
      const lvl = ench.maxLevel === 1 ? 1 : (1 + ((rand() * ench.maxLevel) | 0));
      addStack({
        id: ITEM.ENCHANTED_BOOK,
        count: 1,
        enchants: { [ench.id]: lvl },
      });
    }
    addItem(ITEM.XP_BOTTLE, 3 + ((rand() * 4) | 0));
    addItem(ITEM.BOOK, 3 + ((rand() * 4) | 0));
    addItem(ITEM.LAPIS, 6 + ((rand() * 8) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 3) | 0));
    addItem(B.TORCH, 8 + ((rand() * 8) | 0));
    addItem(ITEM.BREAD, 2 + ((rand() * 3) | 0));
    if (rand() > 0.45) addItem(ITEM.DIAMOND, 1 + ((rand() * 2) | 0));
    return slots;
  }

  addItem(B.TORCH, 8 + ((rand() * 12) | 0));
  addItem(ITEM.APPLE, 3 + ((rand() * 5) | 0));
  addItem(ITEM.BREAD, 2 + ((rand() * 4) | 0));

  if (type === STRUCT_TYPE.VILLAGE || type === STRUCT_TYPE.DESERT_VILLAGE) {
    addItem(ITEM.CARROT, 4 + ((rand() * 6) | 0));
    addItem(ITEM.POTATO, 4 + ((rand() * 6) | 0));
    addItem(ITEM.BEETROOT, 3 + ((rand() * 5) | 0));
    addItem(ITEM.RICE, 4 + ((rand() * 6) | 0));
    addItem(ITEM.WHEAT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.MELON_SEEDS, 2 + ((rand() * 3) | 0));
    addItem(ITEM.EMERALD, 3 + ((rand() * 5) | 0));
    addItem(pick([ITEM.IRON_HELMET, ITEM.IRON_CHESTPLATE, ITEM.LEATHER_CHESTPLATE, ITEM.IRON_BOOTS]), 1);
    addItem(pick([ITEM.IRON_PICKAXE, ITEM.IRON_SWORD, ITEM.STONE_AXE, ITEM.IRON_HOE]), 1);
    addItem(ITEM.IRON_INGOT, 4 + ((rand() * 5) | 0));
    addItem(ITEM.GLASS_BOTTLE, 3);
    addItem(B.DOOR_CLOSED, 2);
  } else if (type === STRUCT_TYPE.WITCH_HUT) {
    // Rich alchemy cache so explorers can immediately experiment & brew potions!
    addItem(ITEM.GLASS_BOTTLE, 6 + ((rand() * 4) | 0));
    addItem(ITEM.SWAMP_WART_ITEM, 5 + ((rand() * 5) | 0));
    addItem(ITEM.GLOW_DUST, 4 + ((rand() * 5) | 0));
    addItem(ITEM.SPIDER_EYE, 3 + ((rand() * 3) | 0));
    addItem(ITEM.SUGAR, 4 + ((rand() * 4) | 0));
    addItem(ITEM.GOLDEN_CARROT, 2 + ((rand() * 3) | 0));
    addItem(ITEM.MAGMA_EMBER, 2 + ((rand() * 2) | 0));
    addItem(ITEM.GLISTERING_MELON, 2);
    addItem(pick([ITEM.POTION_NIGHT_VISION, ITEM.POTION_HASTE]), 1);
    addItem(pick([ITEM.POTION_SPEED, ITEM.POTION_INVIS]), 1);
    addItem(ITEM.POTION_HEAL, 1);
    addItem(ITEM.AMETHYST_SHARD, 4);
  } else if (type === STRUCT_TYPE.MINESHAFT || type === STRUCT_TYPE.SURFACE_MINE) {
    addItem(ITEM.ORE_SCANNER, 1);
    addItem(ITEM.EXCAVATOR_CHARGE, 4 + ((rand() * 4) | 0));
    addItem(ITEM.XP_BOTTLE, 2 + ((rand() * 4) | 0));
    addItem(ITEM.MELON_SEEDS, 2 + ((rand() * 3) | 0));
    addItem(ITEM.FLINT, 3 + ((rand() * 4) | 0));
    addItem(ITEM.ARROW, 6 + ((rand() * 10) | 0));
    addItem(pick([ITEM.IRON_PICKAXE, ITEM.STONE_PICKAXE]), 1);
    addItem(pick([ITEM.IRON_HELMET, ITEM.IRON_LEGGINGS, ITEM.IRON_SWORD]), 1);
    addItem(B.RAIL, 16 + ((rand() * 16) | 0));
    addItem(ITEM.REDSTONE, 8 + ((rand() * 8) | 0));
    addItem(ITEM.LAPIS, 8 + ((rand() * 8) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 3) | 0));
    addItem(ITEM.IRON_INGOT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.STEAK, 4 + ((rand() * 4) | 0));
    if (rand() > 0.42) addItem(ITEM.DIAMOND, 1 + ((rand() * 3) | 0));
    // Rare Saddle exclusive to certain Mineshaft treasure chests (required to ride Horses!)
    if (rand() < 0.30) addItem(ITEM.SADDLE, 1);
  } else if (type === STRUCT_TYPE.CABIN) {
    addItem(ITEM.STONE_PICKAXE, 1);
    addItem(ITEM.STONE_AXE, 1);
    addItem(ITEM.LEATHER_CHESTPLATE, 1);
    addItem(ITEM.ORE_SCANNER, 1);
    addItem(B.OAK_PLANKS, 24);
    addItem(ITEM.COAL, 12);
    addItem(B.LANTERN, 4);
  } else if (type === STRUCT_TYPE.WATCHTOWER) {
    addItem(ITEM.IRON_SWORD, 1);
    addItem(ITEM.IRON_PICKAXE, 1);
    addItem(ITEM.IRON_CHESTPLATE, 1);
    addItem(ITEM.IRON_INGOT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.ARROW, 10 + ((rand() * 8) | 0));
    addItem(ITEM.EXCAVATOR_CHARGE, 3);
    addItem(B.TNT, 3);
    addItem(B.LANTERN, 4);
  } else if (type === STRUCT_TYPE.PYRAMID) {
    addItem(ITEM.GOLD_INGOT, 8 + ((rand() * 8) | 0));
    addItem(ITEM.GOLD_HELMET, 1);
    addItem(ITEM.DIAMOND, 2 + ((rand() * 3) | 0));
    addItem(ITEM.EMERALD, 3 + ((rand() * 3) | 0));
    addItem(ITEM.GOLD_PICKAXE, 1);
    addItem(B.TNT, 4);
    addItem(B.GLOWSTONE, 6);
  } else if (type === STRUCT_TYPE.PAGODA) {
    addItem(ITEM.AMETHYST_SHARD, 8 + ((rand() * 6) | 0));
    addItem(B.LANTERN, 6);
    addItem(B.SAKURA_LEAVES, 24);
    addItem(ITEM.IRON_AXE, 1);
    addItem(ITEM.DIAMOND, 2);
    addItem(ITEM.RICE_BOWL, 3);
  } else if (type === STRUCT_TYPE.SUNKEN_RUIN) {
    addItem(B.SEA_LANTERN, 6);
    addItem(B.PRISMARINE, 24);
    addItem(B.SPONGE, 4);
    addItem(ITEM.DIAMOND, 3);
    addItem(ITEM.GOLD_INGOT, 8);
    addItem(ITEM.POTION_WATER_BREATH, 1);
  } else if (type === STRUCT_TYPE.CRYSTAL_VAULT) {
    addItem(ITEM.DIAMOND_PICKAXE, 1);
    addItem(ITEM.DIAMOND_HELMET, 1);
    addItem(ITEM.ORE_SCANNER, 1);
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

    // Curated starter landmarks around Spawn:
    // 1. Living Frontier Village right southeast of spawn (36, 36) with crops, houses, 2-block doors & villagers!
    if (rx === 0 && rz === 0) {
      const wx = 36;
      const wz = 36;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz,
        x: wx,
        y: Math.max(SEA_LEVEL + 2, col.height),
        z: wz,
        type: STRUCT_TYPE.VILLAGE,
        radius: 26,
      };
      this.regionCache.set(key, st);
      return st;
    }
    // 2. Ancient Watchtower northeast of spawn
    if (rx === 0 && rz === -1) {
      const wx = 26;
      const wz = -26;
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
    // 3. Woodland Outpost Cabin west of spawn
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
    // 4. Abandoned Mineshaft right northwest of spawn
    if (rx === -1 && rz === -1) {
      const wx = -14;
      const wz = -34;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz,
        x: wx,
        y: Math.max(SEA_LEVEL + 2, col.height),
        z: wz,
        type: STRUCT_TYPE.MINESHAFT,
        radius: 24,
      };
      this.regionCache.set(key, st);
      return st;
    }
    // 5. Extra Deep Ore Quarry Mine east of the Frontier Village!
    if (rx === 1 && rz === 0) {
      const wx = 96;
      const wz = 24;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz,
        x: wx,
        y: Math.max(SEA_LEVEL + 2, col.height),
        z: wz,
        type: STRUCT_TYPE.SURFACE_MINE,
        radius: 24,
      };
      this.regionCache.set(key, st);
      return st;
    }

    const rChance = hashCoords(this.seed, rx, rz, 777);
    if (rChance > 0.88) {
      this.regionCache.set(key, null);
      return null;
    }

    const ox = Math.floor(hashCoords(this.seed, rx, rz, 101) * (REGION_CHUNKS * CHUNK_SIZE - 48)) + 24;
    const oz = Math.floor(hashCoords(this.seed, rx, rz, 202) * (REGION_CHUNKS * CHUNK_SIZE - 48)) + 24;
    const wx = rx * REGION_CHUNKS * CHUNK_SIZE + ox;
    const wz = rz * REGION_CHUNKS * CHUNK_SIZE + oz;
    const col = this.sampler.sampleColumn(wx, wz);

    let type = STRUCT_TYPE.WAYSTONE;
    let y = col.height;
    let radius = 12;

    if (col.biomeId === BIOME.SWAMP) {
      if (rChance < 0.56) {
        type = STRUCT_TYPE.WITCH_HUT;
        y = Math.max(SEA_LEVEL + 2, col.height + 1);
        radius = 10;
      } else if (rChance < 0.78) {
        type = STRUCT_TYPE.MINESHAFT;
        y = Math.max(SEA_LEVEL + 2, col.height);
        radius = 24;
      } else {
        type = STRUCT_TYPE.WAYSTONE;
        y = Math.max(SEA_LEVEL + 1, col.height);
      }
    } else if (col.height <= SEA_LEVEL - 3) {
      type = STRUCT_TYPE.SUNKEN_RUIN;
      y = Math.max(12, col.height);
    } else if (col.biomeId === BIOME.DESERT) {
      if (rChance < 0.34) { type = STRUCT_TYPE.DESERT_VILLAGE; radius = 26; }
      else if (rChance < 0.64) { type = STRUCT_TYPE.PYRAMID; radius = 12; }
      else { type = STRUCT_TYPE.MINESHAFT; radius = 24; }
    } else if (col.biomeId === BIOME.SAVANNA) {
      if (rChance < 0.38) { type = STRUCT_TYPE.VILLAGE; radius = 26; }
      else if (rChance < 0.72) { type = STRUCT_TYPE.SURFACE_MINE; radius = 24; }
      else { type = STRUCT_TYPE.WATCHTOWER; radius = 10; }
    } else if (col.biomeId === BIOME.SAKURA) {
      if (rChance < 0.30) { type = STRUCT_TYPE.VILLAGE; radius = 26; }
      else if (rChance < 0.58) { type = STRUCT_TYPE.PAGODA; radius = 12; }
      else { type = STRUCT_TYPE.MINESHAFT; radius = 24; }
    } else if (col.biomeId === BIOME.ALPINE) {
      if (rChance < 0.44) { type = STRUCT_TYPE.SURFACE_MINE; radius = 24; }
      else if (rChance < 0.68) { type = STRUCT_TYPE.WATCHTOWER; radius = 10; }
      else { type = STRUCT_TYPE.BRIDGE; radius = 12; }
    } else if (col.biomeId === BIOME.VOLCANIC) {
      type = rChance < 0.52 ? STRUCT_TYPE.SURFACE_MINE : STRUCT_TYPE.WAYSTONE;
      if (type === STRUCT_TYPE.SURFACE_MINE) radius = 24;
    } else {
      const pickVal = hashCoords(this.seed, rx, rz, 303);
      if (pickVal < 0.30) { type = STRUCT_TYPE.VILLAGE; radius = 26; }
      else if (pickVal < 0.52) { type = STRUCT_TYPE.MINESHAFT; radius = 24; }
      else if (pickVal < 0.66) { type = STRUCT_TYPE.SURFACE_MINE; radius = 24; }
      else if (pickVal < 0.78) { type = STRUCT_TYPE.WATCHTOWER; radius = 10; }
      else if (pickVal < 0.90) { type = STRUCT_TYPE.CABIN; radius = 10; }
      else {
        type = STRUCT_TYPE.CRYSTAL_VAULT;
        y = 14 + Math.floor(hashCoords(this.seed, rx, rz, 404) * 10);
      }
    }

    const st = { rx, rz, x: wx, y, z: wz, type, radius };
    this.regionCache.set(key, st);
    return st;
  }

  getNearbyStructures(wx, wz, regionRadius = 4) {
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

  getNearestStructureOfTypes(wx, wz, typeList, regionRadius = 12) {
    const crx = Math.floor(wx / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(wz / (REGION_CHUNKS * CHUNK_SIZE));
    let best = null;
    let bestD2 = Infinity;
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st || !typeList.includes(st.type)) continue;
        const d2 = (st.x - wx) ** 2 + (st.z - wz) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = st;
        }
      }
    }
    return best;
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
      for (let y = topY - 1; y >= Math.max(2, topY - 14); y--) {
        const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
        const cur = chunkBlocks[idx];
        if (
          cur !== B.AIR && cur !== B.WATER && cur !== B.TALL_GRASS && cur !== B.LILY_PAD &&
          cur !== B.OAK_LEAVES && cur !== B.SPRUCE_LEAVES && cur !== B.SAKURA_LEAVES &&
          cur !== B.SWAMP_LEAVES && cur !== B.ACACIA_LEAVES && cur !== B.VINE && cur !== B.DEAD_BUSH
        ) {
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

    // Place a synchronized 2-block-tall wooden door cleanly
    const placeDoor2 = (wx, wy, wz) => {
      setB(wx, wy, wz, B.DOOR_CLOSED);
      setB(wx, wy + 1, wz, B.DOOR_TOP_CLOSED);
    };

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st) continue;
        if (st.x + st.radius < minX || st.x - st.radius > maxX || st.z + st.radius < minZ || st.z - st.radius > maxZ) {
          continue;
        }
        this._buildStructure(st, setB, fillFoundation, placeChest, placeDoor2);
      }
    }
  }

  _buildStructure(st, setB, fillFoundation, placeChest, placeDoor2) {
    const { x: sx, y: sy, z: sz, type } = st;

    // =========================================================================
    // REALISTIC FRONTIER VILLAGE & OASIS SANDSTONE VILLAGE
    // Central Well, Paved Crossroads, 4 Distinct Buildings with 2-Block Doors &
    // Surface-Mounted Wall Torches, Blacksmith Forge, Apothecary, & 5 Crop Farms!
    // =========================================================================
    if (type === STRUCT_TYPE.VILLAGE || type === STRUCT_TYPE.DESERT_VILLAGE) {
      const desert = type === STRUCT_TYPE.DESERT_VILLAGE;
      const roadMat = desert ? B.SANDSTONE_BRICKS : B.PATH_BLOCK;
      const foundMat = desert ? B.SANDSTONE : B.COBBLESTONE;
      const wallLow = desert ? B.SANDSTONE_BRICKS : B.COBBLESTONE;
      const wallHi = desert ? B.SANDSTONE : B.TIMBER_FRAME;
      const cornerMat = desert ? B.TERRACOTTA : B.OAK_LOG;
      const floorMat = desert ? B.SANDSTONE : B.OAK_PLANKS;
      const roofMat = desert ? B.SANDSTONE_BRICKS : B.ROOF_SHINGLES;
      const roofAccent = desert ? B.TERRACOTTA : B.RED_BRICK_ROOF;

      const sampleY = (wx, wz) => Math.max(SEA_LEVEL + 1, this.sampler.sampleColumn(wx, wz).height);

      // 1. Crossroads Village Streets (North-South & East-West terrain-hugging pathways)
      for (let d = -21; d <= 21; d++) {
        for (let w = -1; w <= 1; w++) {
          // East-West avenue
          const rx = sx + d, rz = sz + w;
          const ry = Math.abs(d) <= 4 ? sy : sampleY(rx, rz);
          fillFoundation(rx, ry, rz, foundMat);
          setB(rx, ry, rz, roadMat);
          for (let cy = 1; cy <= 12; cy++) setB(rx, ry + cy, rz, B.AIR);

          // North-South avenue
          const nx = sx + w, nz = sz + d;
          const ny = Math.abs(d) <= 4 ? sy : sampleY(nx, nz);
          fillFoundation(nx, ny, nz, foundMat);
          setB(nx, ny, nz, roadMat);
          for (let cy = 1; cy <= 12; cy++) setB(nx, ny + cy, nz, B.AIR);
        }
      }

      // 2. Central Town Plaza & Stone Village Well (sx ± 4, sz ± 4)
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, foundMat);
          setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? (desert ? B.SANDSTONE_BRICKS : B.COBBLESTONE) : roadMat);
          for (let y = 1; y <= 12; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      // 2x2 Deep Crystal Well Basin with Stone Curb, Corner Posts & Roofed Lantern
      for (let dx = -2; dx <= 1; dx++) {
        for (let dz = -2; dz <= 1; dz++) {
          const inner = (dx === -1 || dx === 0) && (dz === -1 || dz === 0);
          if (inner) {
            for (let wy = -4; wy <= 0; wy++) setB(sx + dx, sy + wy, sz + dz, B.WATER);
          } else {
            setB(sx + dx, sy + 1, sz + dz, desert ? B.SANDSTONE_BRICKS : B.STONE_BRICKS);
          }
        }
      }
      for (const [px, pz] of [[-2, -2], [1, -2], [-2, 1], [1, 1]]) {
        setB(sx + px, sy + 2, sz + pz, B.OAK_FENCE);
        setB(sx + px, sy + 3, sz + pz, B.OAK_FENCE);
      }
      for (let dx = -2; dx <= 1; dx++) {
        for (let dz = -2; dz <= 1; dz++) {
          setB(sx + dx, sy + 4, sz + dz, roofMat);
        }
      }
      setB(sx, sy + 3, sz, B.LANTERN);

      // Village Street Lamp Posts with Surface-Aligned Wall Torches on all 4 cardinal sides!
      for (const [lx, lz] of [[sx + 5, sz + 3], [sx - 5, sz - 3], [sx + 3, sz - 10], [sx - 3, sz + 10]]) {
        const ly = sampleY(lx, lz);
        fillFoundation(lx, ly, lz, foundMat);
        setB(lx, ly, lz, wallLow);
        setB(lx, ly + 1, lz, B.OAK_FENCE);
        setB(lx, ly + 2, lz, B.OAK_FENCE);
        setB(lx, ly + 3, lz, cornerMat);
        setB(lx, ly + 3, lz + 1, B.TORCH_N);
        setB(lx, ly + 3, lz - 1, B.TORCH_S);
        setB(lx + 1, ly + 3, lz, B.TORCH_W);
        setB(lx - 1, ly + 3, lz, B.TORCH_E);
      }

      // Helper to build a realistic leveled village house with 2-block door & wall torches
      const buildHouse = (hx, hz, halfW, halfD, wallH, role) => {
        const hy = sampleY(hx, hz);
        // Foundation plinth + floor + clear interior airspace
        for (let dx = -halfW - 1; dx <= halfW + 1; dx++) {
          for (let dz = -halfD - 1; dz <= halfD + 1; dz++) {
            fillFoundation(hx + dx, hy, hz + dz, foundMat);
            const inside = Math.abs(dx) <= halfW && Math.abs(dz) <= halfD;
            setB(hx + dx, hy, hz + dz, inside ? floorMat : wallLow);
            for (let y = 1; y <= wallH + 6; y++) setB(hx + dx, hy + y, hz + dz, B.AIR);
          }
        }
        // Walls, glass windows & 2-block-tall front door on +Z wall!
        for (let y = 1; y <= wallH; y++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfD; dz <= halfD; dz++) {
              const onWall = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
              const corner = Math.abs(dx) === halfW && Math.abs(dz) === halfD;
              if (!onWall) continue;
              if (dz === halfD && dx === 0 && (y === 1 || y === 2)) continue; // reserved for 2-block door
              if (!corner && y === 2 && (Math.abs(dx) === 2 || dz === 0)) {
                setB(hx + dx, hy + y, hz + dz, B.GLASS);
              } else if (corner) {
                setB(hx + dx, hy + y, hz + dz, cornerMat);
              } else {
                setB(hx + dx, hy + y, hz + dz, y === 1 ? wallLow : wallHi);
              }
            }
          }
        }
        // True 2-block-tall Oak Door + exterior wall-mounted porch torches!
        placeDoor2(hx, hy + 1, hz + halfD);
        setB(hx - 1, hy + 2, hz + halfD + 1, B.TORCH_N);
        setB(hx + 1, hy + 2, hz + halfD + 1, B.TORCH_N);
        // Interior wall-mounted torch on rear wall (-Z wall -> TORCH_N)
        setB(hx, hy + 3, hz - halfD + 1, B.TORCH_N);

        // Roof (pitched shingle roof for Frontier Village, crenellated terracotta terrace for Desert)
        if (desert) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfD; dz <= halfD; dz++) {
              setB(hx + dx, hy + wallH + 1, hz + dz, roofMat);
              const edge = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
              if (edge && ((dx + dz) & 1) === 0) {
                setB(hx + dx, hy + wallH + 2, hz + dz, roofAccent);
              }
            }
          }
        } else {
          const roofLayers = halfD + 1;
          for (let r = 0; r <= roofLayers; r++) {
            const zOff = halfD + 1 - r;
            for (let dx = -halfW - 1; dx <= halfW + 1; dx++) {
              setB(hx + dx, hy + wallH + r, hz - zOff, role === 'apothecary' ? roofAccent : roofMat);
              setB(hx + dx, hy + wallH + r, hz + zOff, role === 'apothecary' ? roofAccent : roofMat);
              if (Math.abs(dx) === halfW && r < roofLayers) {
                for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) {
                  setB(hx + dx, hy + wallH + r, hz + dz, B.OAK_PLANKS);
                }
              }
            }
          }
        }

        // Tailored authentic village interiors!
        if (role === 'elder') {
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.BOOKSHELF);
          setB(hx - halfW + 2, hy + 1, hz - halfD + 1, B.BOOKSHELF);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.CRAFTING_TABLE);
          setB(hx - halfW + 1, hy + 1, hz + halfD - 2, B.BED_HEAD);
          setB(hx - halfW + 1, hy + 1, hz + halfD - 1, B.BED_FOOT);
          placeChest(hx + halfW - 1, hy + 1, hz + halfD - 1, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else if (role === 'blacksmith') {
          // Glowing lava forge + dual lit furnaces + iron bars + blacksmith armor chest!
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.FURNACE_LIT);
          setB(hx - halfW + 2, hy + 1, hz - halfD + 1, B.FURNACE_LIT);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.LAVA);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 2, B.IRON_BARS);
          setB(hx + halfW - 2, hy + 1, hz - halfD + 1, B.COBBLESTONE);
          setB(hx + halfW - 1, hy + 2, hz - halfD + 1, B.IRON_BARS);
          placeChest(hx - halfW + 1, hy + 1, hz + halfD - 1, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else if (role === 'apothecary') {
          // Village Apothecary with Brewing Stand, Cauldron, Bookshelves & Pantry Chest!
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.BREWING_STAND);
          setB(hx - halfW + 2, hy + 1, hz - halfD + 1, B.CAULDRON);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.BOOKSHELF);
          placeChest(hx + halfW - 1, hy + 1, hz + halfD - 1, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else {
          // Farmer's Homestead with exterior hay bales + crafting table + cozy bed
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.CRAFTING_TABLE);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.FURNACE);
          setB(hx + halfW - 1, hy + 1, hz + halfD - 2, B.BED_HEAD);
          setB(hx + halfW - 1, hy + 1, hz + halfD - 1, B.BED_FOOT);
          placeChest(hx - halfW + 1, hy + 1, hz + halfD - 1, type);
          setB(hx + halfW + 2, hy + 1, hz - 1, B.HAY_BALE);
          setB(hx + halfW + 2, hy + 1, hz, B.HAY_BALE);
          setB(hx + halfW + 2, hy + 2, hz, B.HAY_BALE);
        }
      };

      // Build 4 rich village houses flanking the central plaza
      buildHouse(sx - 12, sz - 11, 4, 3, 4, 'elder');
      buildHouse(sx + 12, sz - 11, 4, 3, 4, 'blacksmith');
      buildHouse(sx - 12, sz + 11, 4, 3, 4, 'apothecary');
      buildHouse(sx + 12, sz + 11, 3, 3, 4, 'farmer');

      // 3. Irrigated Realistic Crop Farms (Wheat, Carrots, Potatoes, Beetroot & Terraced Rice Paddy!)
      const buildFarmPlot = (fx, fz, halfW, halfD, cropA, cropB, isRicePaddy = false) => {
        const fy = sampleY(fx, fz);
        for (let dx = -halfW; dx <= halfW; dx++) {
          for (let dz = -halfD; dz <= halfD; dz++) {
            const wx = fx + dx, wz = fz + dz;
            const border = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
            fillFoundation(wx, fy, wz, foundMat);
            for (let cy = 1; cy <= 4; cy++) setB(wx, fy + cy, wz, B.AIR);
            if (border) {
              setB(wx, fy, wz, desert ? B.SANDSTONE : B.OAK_LOG);
              // Corner posts & upright ground torches illuminating the farm at dusk
              if (Math.abs(dx) === halfW && Math.abs(dz) === halfD) {
                setB(wx, fy + 1, wz, B.OAK_FENCE);
                setB(wx, fy + 2, wz, B.TORCH);
              }
            } else if (isRicePaddy) {
              // Authentic flooded Rice Paddy: alternating water channels & mud ridges planted with Rice & Sugarcane!
              if (dz === 0 || Math.abs(dx) === 2) {
                setB(wx, fy, wz, B.WATER);
                setB(wx, fy - 1, wz, B.MUD);
              } else {
                setB(wx, fy, wz, B.MUD);
                setB(wx, fy + 1, wz, Math.abs(dx) === halfW - 1 && Math.abs(dz) === halfD - 1 ? B.SUGARCANE : B.CROP_RICE);
              }
            } else {
              // Classic timber-framed irrigated Farmland with central crystal water trench!
              if (dx === 0) {
                setB(wx, fy, wz, B.WATER);
                setB(wx, fy - 1, wz, B.DIRT);
              } else {
                setB(wx, fy, wz, B.FARMLAND);
                setB(wx, fy + 1, wz, dx < 0 ? cropA : cropB);
              }
            }
          }
        }
      };

      // North Farm: Golden Wheat & Carrots
      buildFarmPlot(sx, sz - 15, 4, 3, B.CROP_WHEAT, B.CROP_CARROT, false);
      // East Farm: Potatoes & Beetroot
      buildFarmPlot(sx + 15, sz, 4, 3, B.CROP_POTATO, B.CROP_BEETROOT, false);
      // West Farm: Flooded Terraced Rice Paddy!
      buildFarmPlot(sx - 15, sz, 4, 3, B.CROP_RICE, B.CROP_RICE, true);
      // South Garden: Mixed Carrots & Beetroot beside the village gate
      buildFarmPlot(sx, sz + 16, 4, 2, B.CROP_CARROT, B.CROP_BEETROOT, false);
      return;
    }

    // =========================================================================
    // WITCHWOOD APOTHECARY HUT (Authentic Stilted Swamp Witch Hut!)
    // Brewing Stand, Bubbling Cauldron, Witch Wart Planter, 2-Block Door & Loot
    // =========================================================================
    if (type === STRUCT_TYPE.WITCH_HUT) {
      const floorY = sy + 2;
      // 4 Swamp Cypress stilts reaching firmly into bog bed
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [-3, 5], [3, 5]]) {
        for (let y = sy - 4; y <= floorY; y++) setB(sx + px, y, sz + pz, B.SWAMP_LOG);
        fillFoundation(sx + px, sy - 4, sz + pz, B.SWAMP_LOG);
      }
      // Wooden deck + hut floor + front porch (z = -3..5)
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 5; dz++) {
          setB(sx + dx, floorY, sz + dz, B.OAK_PLANKS);
          for (let y = 1; y <= 7; y++) setB(sx + dx, floorY + y, sz + dz, B.AIR);
        }
      }
      // Entry ramp stairs descending from porch (+Z)
      for (let step = 1; step <= 3; step++) {
        setB(sx, floorY - step, sz + 5 + step, B.OAK_PLANKS);
        setB(sx - 1, floorY - step, sz + 5 + step, B.OAK_PLANKS);
        fillFoundation(sx, floorY - step, sz + 5 + step, B.SWAMP_LOG);
        fillFoundation(sx - 1, floorY - step, sz + 5 + step, B.SWAMP_LOG);
      }
      // Porch railing
      for (let dx = -3; dx <= 3; dx++) {
        if (dx !== 0 && dx !== -1) setB(sx + dx, floorY + 1, sz + 5, B.OAK_FENCE);
      }
      setB(sx - 3, floorY + 1, sz + 4, B.OAK_FENCE);
      setB(sx + 3, floorY + 1, sz + 4, B.OAK_FENCE);

      // Dark Swamp Timber Walls (x = -3..3, z = -3..3) + 2-Block Door + Windows
      for (let y = 1; y <= 4; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const onWall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            if (!onWall) continue;
            if (dz === 3 && dx === 0 && (y === 1 || y === 2)) continue;
            if (!corner && y === 2 && (dx === 0 || dz === 0)) {
              setB(sx + dx, floorY + y, sz + dz, B.GLASS);
            } else if (corner) {
              setB(sx + dx, floorY + y, sz + dz, B.SWAMP_LOG);
            } else {
              setB(sx + dx, floorY + y, sz + dz, y === 1 ? B.SWAMP_LOG : B.OAK_PLANKS);
            }
          }
        }
      }
      // 2-Block Door + Surface-Mounted Wall Torches
      placeDoor2(sx, floorY + 1, sz + 3);
      setB(sx - 2, floorY + 2, sz + 4, B.TORCH_N);
      setB(sx + 2, floorY + 2, sz + 4, B.TORCH_N);
      setB(sx, floorY + 3, sz - 2, B.TORCH_N);

      // Overhanging Pitched Slate Shingle Witch Roof
      for (let r = 0; r <= 4; r++) {
        const zOff = 4 - r;
        for (let dx = -4; dx <= 4; dx++) {
          setB(sx + dx, floorY + 4 + r, sz - zOff, B.ROOF_SHINGLES);
          setB(sx + dx, floorY + 4 + r, sz + zOff, B.ROOF_SHINGLES);
          if (Math.abs(dx) === 3 && r < 4) {
            for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) {
              setB(sx + dx, floorY + 4 + r, sz + dz, B.SWAMP_LOG);
            }
          }
        }
      }

      // Authentic Witch Alchemy Interior!
      setB(sx - 2, floorY + 1, sz - 2, B.CAULDRON);
      setB(sx - 1, floorY + 1, sz - 2, B.BREWING_STAND);
      setB(sx + 2, floorY + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx + 2, floorY + 1, sz - 1, B.BOOKSHELF);
      setB(sx + 2, floorY + 2, sz - 1, B.BOOKSHELF);
      placeChest(sx - 2, floorY + 1, sz + 1, type);
      setB(sx, floorY + 4, sz, B.LANTERN);
      // Porch Witch Wart & Red Mushroom Planter Boxes
      setB(sx + 2, floorY + 1, sz + 4, B.SWAMP_WART);
      setB(sx - 2, floorY + 1, sz + 4, B.RED_MUSHROOM);
      return;
    }

    if (type === STRUCT_TYPE.WATCHTOWER) {
      const H = 15;
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (Math.abs(dx) === 4 && Math.abs(dz) === 4) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, B.STONE_BRICKS);
        }
      }
      for (let y = 1; y <= H; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const onEdge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            if (onEdge) {
              if (dz === 3 && dx === 0 && (y === 1 || y === 2)) {
                setB(sx + dx, sy + y, sz + dz, y === 1 ? B.DOOR_CLOSED : B.DOOR_TOP_CLOSED);
                continue;
              }
              if (!corner && (dx === 0 || dz === 0) && (y === 5 || y === 6 || y === 10 || y === 11)) {
                setB(sx + dx, sy + y, sz + dz, B.GLASS);
                continue;
              }
              const mat = corner ? B.CARVED_STONE : ((dx + dz + y) % 5 === 0 ? B.MOSSY_BRICKS : B.STONE_BRICKS);
              setB(sx + dx, sy + y, sz + dz, mat);
            } else {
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
        if (y >= 1 && y <= H) {
          setB(sx - 2, sy + y, sz - 2, B.LADDER);
        }
      }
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
      setB(sx - 4, sy + H + 2, sz - 4, B.LANTERN);
      setB(sx + 4, sy + H + 2, sz - 4, B.LANTERN);
      setB(sx - 4, sy + H + 2, sz + 4, B.LANTERN);
      setB(sx + 4, sy + H + 2, sz + 4, B.LANTERN);
      setB(sx, sy + 1, sz, B.CRAFTING_TABLE);
      setB(sx + 2, sy + 1, sz - 2, B.FURNACE_LIT);
      // Surface-mounted wall torches attached cleanly to interior walls!
      setB(sx, sy + 3, sz - 2, B.TORCH_N);
      setB(sx, sy + 7, sz + 2, B.TORCH_S);
      setB(sx, sy + 12, sz - 2, B.TORCH_N);
      placeChest(sx + 1, sy + H, sz + 1, type);
      setB(sx, sy + H, sz - 1, B.CAMPFIRE);
      return;
    }

    if (type === STRUCT_TYPE.CABIN) {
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
              setB(sx + dx, sy + y, sz + dz, y === 1 ? B.DOOR_CLOSED : B.DOOR_TOP_CLOSED);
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
      for (let y = 1; y <= 10; y++) setB(sx - 3, sy + y, sz - 2, B.COBBLESTONE);
      setB(sx - 2, sy + 1, sz - 2, B.FURNACE_LIT);
      setB(sx - 1, sy + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx + 2, sy + 1, sz - 2, B.BOOKSHELF);
      setB(sx + 3, sy + 1, sz - 2, B.BOOKSHELF);
      placeChest(sx + 3, sy + 1, sz + 1, type);
      setB(sx, sy + 3, sz, B.LANTERN);
      setB(sx - 1, sy + 2, sz + 4, B.TORCH_N);
      setB(sx + 1, sy + 2, sz + 4, B.TORCH_N);
      setB(sx + 2, sy + 1, sz + 5, B.CAMPFIRE);
      return;
    }

    if (type === STRUCT_TYPE.PYRAMID) {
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
      for (let dz = 4; dz <= 9; dz++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx, sy + y, sz + dz, B.AIR);
          setB(sx - 1, sy + y, sz + dz, B.AIR);
          setB(sx + 1, sy + y, sz + dz, B.AIR);
        }
      }
      // Surface-mounted entrance wall torches attached to sandstone flanking blocks!
      setB(sx - 2, sy + 2, sz + 8, B.TORCH_N);
      setB(sx + 2, sy + 2, sz + 8, B.TORCH_N);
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
        for (let dx = -roofW; dx <= roofW; dx++) {
          for (let dz = -roofW; dz <= roofW; dz++) {
            const corner = Math.abs(dx) === roofW && Math.abs(dz) === roofW;
            setB(sx + dx, baseY + height + (corner ? 1 : 0), sz + dz, B.RED_BRICK_ROOF);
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
      for (let y = 14; y <= 17; y++) setB(sx, sy + y, sz, B.GOLD_BLOCK);
      setB(sx, sy + 18, sz, B.GLOWSTONE);
      setB(sx, sy + 1, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 2, sz, B.LANTERN);
      placeChest(sx + 2, sy + 1, sz, type);
      return;
    }

    if (type === STRUCT_TYPE.WAYSTONE) {
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (dx * dx + dz * dz <= 26) {
            fillFoundation(sx + dx, sy, sz + dz, B.MOSSY_BRICKS);
            setB(sx + dx, sy, sz + dz, (dx + dz) % 2 === 0 ? B.STONE_BRICKS : B.MOSSY_BRICKS);
          }
        }
      }
      for (const [ax, az] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) {
        for (let y = 1; y <= 5; y++) {
          setB(sx + ax, sy + y, sz + az, y === 3 ? B.CARVED_STONE : B.MOSSY_BRICKS);
        }
        setB(sx + ax, sy + 6, sz + az, B.LANTERN);
      }
      setB(sx, sy + 1, sz, B.CARVED_STONE);
      setB(sx, sy + 2, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 3, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 4, sz, B.SEA_LANTERN);
      setB(sx, sy + 5, sz, B.AMETHYST_BLOCK);
      placeChest(sx + 2, sy + 1, sz + 2, type);
      return;
    }

    if (type === STRUCT_TYPE.BRIDGE) {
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
      return;
    }

    if (type === STRUCT_TYPE.MINESHAFT || type === STRUCT_TYPE.SURFACE_MINE) {
      const baseY = type === STRUCT_TYPE.SURFACE_MINE ? 14 : 18;
      // 1. Visible Surface Minehead Gantry + Supply Station + Vertical Ladder Shaft
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          setB(sx + dx, sy, sz + dz, edge ? B.STONE_BRICKS : B.COBBLESTONE);
          for (let y = 1; y <= 6; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        for (let y = 1; y <= 5; y++) setB(sx + px, sy + y, sz + pz, B.OAK_LOG);
      }
      for (let dx = -3; dx <= 3; dx++) {
        setB(sx + dx, sy + 5, sz - 3, B.OAK_PLANKS);
        setB(sx + dx, sy + 5, sz + 3, B.OAK_PLANKS);
        for (let dz = -3; dz <= 3; dz++) {
          if (Math.abs(dx) === 3 || Math.abs(dz) === 3) {
            setB(sx + dx, sy + 6, sz + dz, B.ROOF_SHINGLES);
          } else if (Math.abs(dx) <= 2 && Math.abs(dz) <= 2) {
            setB(sx + dx, sy + 6, sz + dz, B.OAK_PLANKS);
          }
        }
      }
      for (let dx = -3; dx <= 3; dx++) {
        if (dx !== 0) setB(sx + dx, sy + 1, sz + 3, B.OAK_FENCE);
        setB(sx + dx, sy + 1, sz - 3, B.OAK_FENCE);
      }
      setB(sx - 2, sy + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx - 1, sy + 1, sz - 2, B.FURNACE_LIT);
      placeChest(sx + 2, sy + 1, sz - 2, type);
      setB(sx - 3, sy + 3, sz + 4, B.TORCH_N);
      setB(sx + 3, sy + 3, sz + 4, B.TORCH_N);
      setB(sx, sy + 5, sz, B.LANTERN);
      for (let dz = 1; dz <= 4; dz++) setB(sx + 1, sy + 1, sz + dz, B.RAIL);

      // 2. Vertical 2x1 Timber-Lined Ladder Shaft descending straight from surface (sy) to deep hub
      for (let y = baseY; y <= sy; y++) {
        for (let dx = -1; dx <= 2; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const isShaft = (dx === 0 || dx === 1) && dz === 0;
            if (isShaft) {
              setB(sx + dx, y, sz + dz, B.AIR);
            } else if (y > baseY + 3 && y < sy) {
              const corner = (dx === -1 || dx === 2) && (dz === -1 || dz === 1);
              setB(sx + dx, y, sz + dz, corner ? B.OAK_LOG : B.COBBLESTONE);
            }
          }
        }
        setB(sx, y, sz - 1, B.OAK_LOG);
        setB(sx, y, sz, B.LADDER);
        // Wall-mounted torch attached to +X shaft timber wall (TORCH_E) — never floats!
        if ((y - baseY) % 5 === 2 && y < sy - 1) {
          setB(sx + 1, y, sz, B.TORCH_E);
        }
      }

      // 3. Underground Central Mining Hub
      for (let y = baseY - 1; y <= baseY + 4; y++) {
        for (let dx = -4; dx <= 4; dx++) {
          for (let dz = -4; dz <= 4; dz++) {
            const onWall = Math.abs(dx) === 4 || Math.abs(dz) === 4;
            if (y === baseY - 1) {
              setB(sx + dx, y, sz + dz, (Math.abs(dx) <= 2 && Math.abs(dz) <= 2) ? B.OAK_PLANKS : B.COBBLESTONE);
            } else if (y === baseY + 4) {
              if ((dx === 0 || dx === 1) && dz === 0) continue;
              setB(sx + dx, y, sz + dz, (dx === 0 || dz === 0) ? B.OAK_LOG : B.STONE);
            } else if (onWall) {
              const inDoor = (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) && y >= baseY && y <= baseY + 2;
              if (inDoor) {
                setB(sx + dx, y, sz + dz, B.AIR);
              } else {
                const corner = Math.abs(dx) === 4 && Math.abs(dz) === 4;
                setB(sx + dx, y, sz + dz, corner ? B.OAK_LOG : B.STONE);
              }
            } else {
              if (dx === 0 && dz === -1) setB(sx + dx, y, sz + dz, B.OAK_LOG);
              else if (dx === 0 && dz === 0) setB(sx + dx, y, sz + dz, B.LADDER);
              else setB(sx + dx, y, sz + dz, B.AIR);
            }
          }
        }
      }
      setB(sx - 3, baseY, sz - 3, B.CRAFTING_TABLE);
      setB(sx - 2, baseY, sz - 3, B.FURNACE_LIT);
      placeChest(sx + 3, baseY, sz - 3, type);
      setB(sx - 3, baseY + 3, sz - 3, B.LANTERN);
      setB(sx + 3, baseY + 3, sz - 3, B.LANTERN);
      setB(sx - 3, baseY + 3, sz + 3, B.LANTERN);
      setB(sx + 3, baseY + 3, sz + 3, B.LANTERN);
      setB(sx + 3, baseY, sz + 3, B.REDSTONE_LAMP_LIT);

      // 4. Four Branching Mineshaft Tunnels with Exposed Ore Veins, Arches & Wall-Mounted Torches!
      const orePalette = [
        B.COAL_ORE, B.IRON_ORE, B.IRON_ORE, B.LAPIS_ORE, B.REDSTONE_ORE,
        B.GOLD_ORE, B.EMERALD_ORE, B.DIAMOND_ORE, B.AMETHYST_ORE,
      ];
      const dirs = [
        { dx: 1, dz: 0, px: 0, pz: 1, len: 19, endKind: 'oreVault', sideWallTorch: B.TORCH_S },
        { dx: -1, dz: 0, px: 0, pz: 1, len: 15, endKind: 'library', sideWallTorch: B.TORCH_S },
        { dx: 0, dz: 1, px: 1, pz: 0, len: 18, endKind: 'quarry', sideWallTorch: B.TORCH_E },
        { dx: 0, dz: -1, px: 1, pz: 0, len: 19, endKind: 'spawner', sideWallTorch: B.TORCH_E },
      ];

      for (let di = 0; di < dirs.length; di++) {
        const dir = dirs[di];
        for (let step = 4; step <= dir.len; step++) {
          const cx = sx + dir.dx * step;
          const cz = sz + dir.dz * step;

          for (let side = -2; side <= 2; side++) {
            const tx = cx + dir.px * side;
            const tz = cz + dir.pz * side;
            const isWall = Math.abs(side) === 2;
            if (isWall) {
              for (let y = baseY; y <= baseY + 2; y++) {
                const h = hashCoords(this.seed, tx + y * 7, tz - y * 3, 911 + di);
                if (h > 0.76) {
                  const oreId = orePalette[((h * 97) | 0) % orePalette.length];
                  setB(tx, y, tz, oreId);
                }
              }
            } else {
              setB(tx, baseY - 1, tz, Math.abs(side) === 0 || step % 2 === 0 ? B.OAK_PLANKS : B.COBBLESTONE);
              setB(tx, baseY, tz, B.AIR);
              setB(tx, baseY + 1, tz, B.AIR);
              setB(tx, baseY + 2, tz, B.AIR);
              const ceilH = hashCoords(this.seed, tx, tz, 937 + di);
              if (ceilH > 0.85) {
                setB(tx, baseY + 3, tz, orePalette[((ceilH * 83) | 0) % orePalette.length]);
              }
            }
          }

          if (step <= dir.len - 2) {
            setB(cx, baseY, cz, B.RAIL);
          }

          if (step % 4 === 2 && step < dir.len - 1) {
            setB(cx - dir.px, baseY, cz - dir.pz, B.OAK_FENCE);
            setB(cx - dir.px, baseY + 1, cz - dir.pz, B.OAK_FENCE);
            setB(cx + dir.px, baseY, cz + dir.pz, B.OAK_FENCE);
            setB(cx + dir.px, baseY + 1, cz + dir.pz, B.OAK_FENCE);
            setB(cx - dir.px, baseY + 2, cz - dir.pz, B.OAK_PLANKS);
            setB(cx, baseY + 2, cz, B.OAK_PLANKS);
            setB(cx + dir.px, baseY + 2, cz + dir.pz, B.OAK_PLANKS);
            if (step % 8 === 2) {
              setB(cx, baseY + 1, cz, B.LANTERN);
            }
          } else if (step % 8 === 6 && step < dir.len - 1) {
            // Surface-mounted wall torch anchored directly into tunnel rock wall!
            setB(cx + dir.px, baseY + 1, cz + dir.pz, dir.sideWallTorch);
          }

          if (step % 4 === 0 && step >= 8 && step < dir.len - 1) {
            const sideSign = ((step >> 2) & 1) ? 1 : -1;
            setB(cx + dir.px * sideSign, baseY + 2, cz + dir.pz * sideSign, B.COBWEB);
          }
        }

        const ex = sx + dir.dx * dir.len;
        const ez = sz + dir.dz * dir.len;
        if (dir.endKind === 'library') {
          // =====================================================================
          // AUTHENTIC MINESHAFT LIBRARY (Cobwebs, Double-Tier Bookshelves &
          // Exclusive Treasure Chests holding all 13 Enchantment Books!)
          // =====================================================================
          // Room spans ox = -7..0 (from ex-7 to ex), oz = -4..4, y = baseY..baseY+5
          for (let ox = -7; ox <= 0; ox++) {
            for (let oz = -4; oz <= 4; oz++) {
              const bx = ex + ox, bz = ez + oz;
              const isShellX = ox === -7 || ox === 0;
              const isShellZ = Math.abs(oz) === 4;
              const isDoor = ox === 0 && Math.abs(oz) <= 1;
              // Oak plank floor + stone-brick foundation rim
              setB(bx, baseY - 1, bz, (isShellX || isShellZ) ? B.STONE_BRICKS : B.OAK_PLANKS);
              // Vaulted stone-brick ceiling with oak beams
              setB(bx, baseY + 5, bz, (ox === -4 || oz === 0) ? B.OAK_LOG : B.STONE_BRICKS);
              for (let y = baseY; y <= baseY + 4; y++) {
                if (isDoor && y <= baseY + 2) {
                  setB(bx, y, bz, B.AIR);
                } else if (isShellX || isShellZ) {
                  const corner = isShellX && isShellZ;
                  setB(bx, y, bz, corner ? B.OAK_LOG : ((ox + oz + y) % 5 === 0 ? B.MOSSY_BRICKS : B.STONE_BRICKS));
                } else {
                  setB(bx, y, bz, B.AIR);
                }
              }
            }
          }
          // Floor-to-ceiling Bookshelves lining North, South, and West walls + freestanding reading aisles!
          for (let ox = -6; ox <= -1; ox++) {
            for (let y = baseY; y <= baseY + 3; y++) {
              if (y === baseY + 2 && ox === -3) continue; // subtle gap for wall lantern/cobweb
              setB(ex + ox, y, ez - 3, B.BOOKSHELF);
              setB(ex + ox, y, ez + 3, B.BOOKSHELF);
            }
          }
          for (let oz = -3; oz <= 3; oz++) {
            if (Math.abs(oz) <= 1) {
              setB(ex - 6, baseY, ez + oz, B.BOOKSHELF);
              setB(ex - 6, baseY + 1, ez + oz, B.BOOKSHELF);
              setB(ex - 6, baseY + 2, ez + oz, B.BOOKSHELF);
              setB(ex - 6, baseY + 3, ez + oz, B.BOOKSHELF);
            }
          }
          // Central freestanding bookshelf columns
          for (let y = baseY; y <= baseY + 2; y++) {
            setB(ex - 3, y, ez - 1, B.BOOKSHELF);
            setB(ex - 3, y, ez + 1, B.BOOKSHELF);
          }
          // Upper wooden mezzanine gallery (y = baseY + 3) + oak fence railing + climbable ladder!
          for (let ox = -5; ox <= -1; ox++) {
            setB(ex + ox, baseY + 2, ez - 2, B.OAK_PLANKS);
            setB(ex + ox, baseY + 2, ez + 2, B.OAK_PLANKS);
            if (ox !== -1) {
              setB(ex + ox, baseY + 3, ez - 2, B.OAK_FENCE);
              setB(ex + ox, baseY + 3, ez + 2, B.OAK_FENCE);
            }
          }
          for (let y = baseY; y <= baseY + 2; y++) {
            setB(ex - 1, y, ez - 2, B.LADDER);
          }
          // Hanging iron chandelier lanterns + oak beams + wall-mounted torches
          setB(ex - 4, baseY + 4, ez, B.OAK_FENCE);
          setB(ex - 4, baseY + 3, ez, B.LANTERN);
          setB(ex - 2, baseY + 4, ez, B.LANTERN);
          setB(ex - 5, baseY + 2, ez - 2, B.TORCH_N);
          setB(ex - 5, baseY + 2, ez + 2, B.TORCH_S);
          // Atmospheric ancient Cobwebs draped across ceiling corners, rafters & bookshelves!
          setB(ex - 6, baseY + 4, ez - 3, B.COBWEB);
          setB(ex - 6, baseY + 4, ez + 3, B.COBWEB);
          setB(ex - 1, baseY + 4, ez - 3, B.COBWEB);
          setB(ex - 1, baseY + 4, ez + 3, B.COBWEB);
          setB(ex - 5, baseY + 4, ez - 2, B.COBWEB);
          setB(ex - 5, baseY + 4, ez + 2, B.COBWEB);
          setB(ex - 3, baseY + 3, ez - 1, B.COBWEB);
          setB(ex - 3, baseY + 3, ez + 1, B.COBWEB);
          setB(ex - 5, baseY + 1, ez - 2, B.COBWEB);
          setB(ex - 2, baseY + 4, ez - 2, B.COBWEB);
          setB(ex - 2, baseY + 4, ez + 2, B.COBWEB);
          setB(ex - 4, baseY + 4, ez + 3, B.COBWEB);
          // TWO Exclusive Mineshaft Library Treasure Chests (the ONLY source of all 13 Enchanted Books!)
          placeChest(ex - 5, baseY, ez, STRUCT_TYPE.MINESHAFT_LIBRARY);
          placeChest(ex - 4, baseY + 3, ez + 2, STRUCT_TYPE.MINESHAFT_LIBRARY);
        } else if (dir.endKind === 'spawner') {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              const bx = ex + ox, bz = ez + oz;
              const wall = Math.abs(ox) === 2 || Math.abs(oz) === 2;
              setB(bx, baseY - 1, bz, (ox + oz) % 2 === 0 ? B.MOSS_STONE : B.COBBLESTONE);
              for (let y = baseY; y <= baseY + 3; y++) {
                if (wall && !(ox === 0 && oz === 2 && y <= baseY + 2)) {
                  const isOre = y === baseY + 1 && Math.abs(ox) === 1 && oz === -2;
                  setB(bx, y, bz, isOre ? B.DIAMOND_ORE : ((ox + oz + y) % 3 === 0 ? B.MOSS_STONE : B.STONE_BRICKS));
                } else {
                  setB(bx, y, bz, B.AIR);
                }
              }
            }
          }
          setB(ex, baseY, ez, B.SPAWNER);
          setB(ex - 1, baseY + 2, ez - 1, B.COBWEB);
          setB(ex + 1, baseY + 2, ez - 1, B.COBWEB);
          setB(ex - 1, baseY, ez + 2, B.IRON_BARS);
          setB(ex + 1, baseY, ez + 2, B.IRON_BARS);
          placeChest(ex, baseY, ez - 1, type);
          setB(ex, baseY + 3, ez, B.LANTERN);
        } else if (dir.endKind === 'oreVault') {
          const bx = ex + dir.dx;
          const bz = ez + dir.dz;
          setB(bx, baseY, bz, B.DIAMOND_ORE);
          setB(bx, baseY + 1, bz, B.EMERALD_ORE);
          setB(bx + dir.px, baseY, bz + dir.pz, B.REDSTONE_ORE);
          setB(bx - dir.px, baseY, bz - dir.pz, B.LAPIS_ORE);
          setB(bx + dir.px, baseY + 1, bz + dir.pz, B.GOLD_ORE);
          setB(bx - dir.px, baseY + 1, bz - dir.pz, B.IRON_ORE);
          placeChest(ex - dir.dx, baseY, ez - dir.dz, type);
          setB(ex, baseY + 2, ez, B.LANTERN);
        } else if (dir.endKind === 'quarry') {
          setB(ex, baseY - 1, ez, B.SLIME_BLOCK);
          setB(ex + dir.px, baseY - 1, ez + dir.pz, B.SLIME_BLOCK);
          setB(ex - dir.px, baseY - 1, ez - dir.pz, B.SLIME_BLOCK);
          setB(ex, baseY + 2, ez, B.REDSTONE_LAMP_LIT);
          setB(ex + dir.dx, baseY, ez + dir.dz, B.AMETHYST_ORE);
          setB(ex + dir.dx, baseY + 1, ez + dir.dz, B.EMERALD_ORE);
          setB(ex + dir.px, baseY, ez + dir.pz, B.REDSTONE_ORE);
        }
      }
      return;
    }
  }
}
