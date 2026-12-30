// ============================================================================
// AETHERCRAFT — Authentic Minecraft-Inspired Landmarks, Non-Repetitive
// Procedural Villages (7-Building Pool) & Seed-Based Branching Mineshafts
// ============================================================================

import { B, ITEM, ENCHANT_LIST, SEA_LEVEL, CHUNK_SIZE, CHUNK_HEIGHT } from './constants.js';
import { hashCoords, mulberry32 } from './noise.js';
import { BIOME } from './biomes.js';

export const STRUCT_TYPE = {
  VILLAGE: 'Frontier Village',
  DESERT_VILLAGE: 'Oasis Sandstone Village',
  WITCH_HUT: 'Swamp Witch Hut',
  SURFACE_MINE: 'Deep Ore Quarry Mine',
  MINESHAFT: 'Abandoned Mineshaft',
  MINESHAFT_LIBRARY: 'Mineshaft Library',
  PYRAMID: 'Desert Pyramid',
  DESERT_WELL: 'Desert Well',
  PILLAGER_OUTPOST: 'Pillager Outpost',
  JUNGLE_TEMPLE: 'Jungle Temple',
  IGLOO: 'Snowy Igloo',
  BADLANDS_MINE: 'Badlands Surface Mineshaft',
  WOODLAND_MANSION: 'Woodland Mansion',
  TRAIL_RUINS: 'Trail Ruins',
  PAGODA: 'Cherry Hilltop Shrine',
  OCEAN_MONUMENT: 'Ocean Monument',
  SHIPWRECK: 'Sunken Shipwreck',
  SUNKEN_RUIN: 'Ocean Ruins',
  RUINED_PORTAL: 'Ruined Portal',
  DUNGEON: 'Monster Dungeon',
  CABIN: 'Woodland Outpost',
  WATCHTOWER: 'Ancient Watchtower',
  WAYSTONE: 'Aether Waystone Ruins',
  BRIDGE: 'Alpine Stone Arch',
  CRYSTAL_VAULT: 'Crystal Cavern Vault',
};

// Metadata for Exploration Atlas markers, compass discovery & Dev teleport
export const STRUCT_META = {
  [STRUCT_TYPE.VILLAGE]:          { color: '#4ade80', category: 'village',  subtitle: 'Living Procedural Village — Trade with Villagers & Harvest Crops!' },
  [STRUCT_TYPE.DESERT_VILLAGE]:   { color: '#4ade80', category: 'village',  subtitle: 'Sandstone Oasis Village — Trade with Villagers & Restock!' },
  [STRUCT_TYPE.WITCH_HUT]:        { color: '#c084fc', category: 'landmark', subtitle: 'Elevated Swamp Witch Hut — Cauldron, Workbench & Alchemy Cache!' },
  [STRUCT_TYPE.MINESHAFT]:        { color: '#38bdf8', category: 'mine',     subtitle: 'Branching Mineshaft — Multi-Level Tunnels & Exclusive Enchanted Book Library!' },
  [STRUCT_TYPE.SURFACE_MINE]:     { color: '#38bdf8', category: 'mine',     subtitle: 'Deep Ore Quarry & Branching Mineshaft — Rich Veins & Hidden Library!' },
  [STRUCT_TYPE.BADLANDS_MINE]:    { color: '#f59e0b', category: 'mine',     subtitle: 'Badlands Surface Mineshaft — Dark-Wood Rails, Gold Veins & Terracotta Spires!' },
  [STRUCT_TYPE.PYRAMID]:          { color: '#fbbf24', category: 'landmark', subtitle: 'Desert Pyramid — Beware the Pressure-Plate TNT Trap Guarding 4 Treasure Chests!' },
  [STRUCT_TYPE.DESERT_WELL]:      { color: '#fde047', category: 'landmark', subtitle: 'Ancient Desert Well — Cool Spring Water & Buried Relic Cache!' },
  [STRUCT_TYPE.PILLAGER_OUTPOST]: { color: '#ef4444', category: 'landmark', subtitle: 'Pillager Outpost — Watchtower, Tents, Cage & Raid Loot!' },
  [STRUCT_TYPE.JUNGLE_TEMPLE]:    { color: '#22c55e', category: 'landmark', subtitle: 'Jungle Temple — Solve the Hidden Lever Puzzle to Unlock the Vault!' },
  [STRUCT_TYPE.IGLOO]:            { color: '#e0f2fe', category: 'landmark', subtitle: 'Snowy Alpine Igloo — Check Under the Red Carpet for a Secret Basement Lab!' },
  [STRUCT_TYPE.WOODLAND_MANSION]: { color: '#a855f7', category: 'landmark', subtitle: 'Woodland Mansion — Multi-Room Manor with Grand Hall, Library & Rare Loot!' },
  [STRUCT_TYPE.TRAIL_RUINS]:      { color: '#fb923c', category: 'landmark', subtitle: 'Partially Buried Trail Ruins — Excavate Ancient Terracotta & Treasure!' },
  [STRUCT_TYPE.PAGODA]:           { color: '#f472b6', category: 'landmark', subtitle: 'Cherry Hilltop Shrine — Blossom Petals, Bee Nests & Sacred Offerings!' },
  [STRUCT_TYPE.OCEAN_MONUMENT]:   { color: '#2dd4bf', category: 'ocean',    subtitle: 'Underwater Ocean Monument — Prismarine Halls, Sponges & Gold Core!' },
  [STRUCT_TYPE.SHIPWRECK]:        { color: '#d97706', category: 'ocean',    subtitle: 'Sunken Shipwreck — Explore the Hull & Captain Cabin for Buried Chests!' },
  [STRUCT_TYPE.SUNKEN_RUIN]:      { color: '#06b6d4', category: 'ocean',    subtitle: 'Weathered Ocean Ruins — Submerged Relics & Prismarine Stonework!' },
  [STRUCT_TYPE.RUINED_PORTAL]:    { color: '#f97316', category: 'landmark', subtitle: 'Ruined Obsidian Portal — Netherrack, Gold Block & Ancient Chest!' },
  [STRUCT_TYPE.DUNGEON]:          { color: '#94a3b8', category: 'dungeon',  subtitle: 'Underground Monster Dungeon — Mossy Spawner Chamber & 2 Loot Chests!' },
  [STRUCT_TYPE.CABIN]:            { color: '#facc15', category: 'landmark', subtitle: 'Woodland Outpost Cabin — Hearth, Bookshelves & Supplies!' },
  [STRUCT_TYPE.WATCHTOWER]:       { color: '#facc15', category: 'landmark', subtitle: 'Ancient Stone Watchtower — High Lookout & Armory Chest!' },
  [STRUCT_TYPE.WAYSTONE]:         { color: '#c4b5fd', category: 'landmark', subtitle: 'Aether Waystone Ruins — Glowing Crystal Monolith!' },
  [STRUCT_TYPE.BRIDGE]:           { color: '#cbd5e1', category: 'landmark', subtitle: 'Alpine Stone Arch — Scenic Mountain Crossing!' },
  [STRUCT_TYPE.CRYSTAL_VAULT]:    { color: '#e879f9', category: 'dungeon',  subtitle: 'Underground Crystal Vault — Amethyst Pillars & Diamond Cache!' },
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

  addItem(B.TORCH, 6 + ((rand() * 10) | 0));
  addItem(ITEM.APPLE, 2 + ((rand() * 4) | 0));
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
  } else if (type === STRUCT_TYPE.WITCH_HUT) {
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
  } else if (type === STRUCT_TYPE.MINESHAFT || type === STRUCT_TYPE.SURFACE_MINE || type === STRUCT_TYPE.BADLANDS_MINE) {
    addItem(ITEM.ORE_SCANNER, 1);
    addItem(ITEM.EXCAVATOR_CHARGE, 4 + ((rand() * 4) | 0));
    addItem(ITEM.XP_BOTTLE, 2 + ((rand() * 4) | 0));
    addItem(ITEM.MELON_SEEDS, 2 + ((rand() * 3) | 0));
    addItem(ITEM.FLINT, 3 + ((rand() * 4) | 0));
    addItem(ITEM.ARROW, 6 + ((rand() * 10) | 0));
    addItem(pick([ITEM.IRON_PICKAXE, ITEM.GOLD_PICKAXE, ITEM.STONE_PICKAXE]), 1);
    addItem(pick([ITEM.IRON_HELMET, ITEM.IRON_LEGGINGS, ITEM.IRON_SWORD]), 1);
    addItem(B.RAIL, 16 + ((rand() * 16) | 0));
    addItem(ITEM.REDSTONE, 8 + ((rand() * 8) | 0));
    addItem(ITEM.LAPIS, 8 + ((rand() * 8) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 3) | 0));
    addItem(type === STRUCT_TYPE.BADLANDS_MINE ? ITEM.GOLD_INGOT : ITEM.IRON_INGOT, 8 + ((rand() * 8) | 0));
    addItem(ITEM.STEAK, 4 + ((rand() * 4) | 0));
    if (rand() > 0.42) addItem(ITEM.DIAMOND, 1 + ((rand() * 3) | 0));
    if (rand() < 0.32) addItem(ITEM.SADDLE, 1);
  } else if (type === STRUCT_TYPE.PYRAMID) {
    addItem(ITEM.GOLD_INGOT, 8 + ((rand() * 8) | 0));
    addItem(pick([ITEM.GOLD_HELMET, ITEM.GOLD_CHESTPLATE, ITEM.GOLD_BOOTS]), 1);
    addItem(ITEM.DIAMOND, 2 + ((rand() * 3) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 4) | 0));
    addItem(ITEM.BONE, 4 + ((rand() * 6) | 0));
    addItem(ITEM.GUNPOWDER, 4 + ((rand() * 6) | 0));
    if (rand() < 0.35) addItem(ITEM.SADDLE, 1);
  } else if (type === STRUCT_TYPE.DESERT_WELL) {
    addItem(ITEM.EMERALD, 2 + ((rand() * 3) | 0));
    addItem(ITEM.GOLD_INGOT, 4 + ((rand() * 5) | 0));
    addItem(ITEM.GLASS_BOTTLE, 4);
    addItem(ITEM.POTION_SPEED, 1);
  } else if (type === STRUCT_TYPE.PILLAGER_OUTPOST) {
    addItem(ITEM.CROSSBOW, 1);
    addItem(ITEM.ARROW, 12 + ((rand() * 14) | 0));
    addItem(ITEM.IRON_INGOT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.IRON_AXE, 1);
    addItem(ITEM.XP_BOTTLE, 2 + ((rand() * 3) | 0));
    addItem(B.SPRUCE_PLANKS, 16);
    addItem(ITEM.STEAK, 4 + ((rand() * 4) | 0));
  } else if (type === STRUCT_TYPE.JUNGLE_TEMPLE) {
    addItem(ITEM.EMERALD, 4 + ((rand() * 5) | 0));
    addItem(ITEM.DIAMOND, 2 + ((rand() * 3) | 0));
    addItem(ITEM.GOLD_INGOT, 6 + ((rand() * 8) | 0));
    addItem(ITEM.BONE, 4 + ((rand() * 5) | 0));
    addItem(B.BAMBOO, 8);
    addItem(pick([ITEM.IRON_SWORD, ITEM.BOW, ITEM.DIAMOND_BOOTS]), 1);
  } else if (type === STRUCT_TYPE.IGLOO) {
    addItem(ITEM.GOLDEN_CARROT, 3 + ((rand() * 3) | 0));
    addItem(ITEM.POTION_HEAL, 1);
    addItem(ITEM.POTION_REGEN, 1);
    addItem(ITEM.GOLD_INGOT, 5 + ((rand() * 5) | 0));
    addItem(ITEM.COAL, 8 + ((rand() * 6) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 3) | 0));
  } else if (type === STRUCT_TYPE.WOODLAND_MANSION) {
    addItem(ITEM.DIAMOND_CHESTPLATE, 1);
    addItem(pick([ITEM.DIAMOND_AXE, ITEM.DIAMOND_SWORD, ITEM.EMERALD_HELMET]), 1);
    addItem(ITEM.EMERALD, 5 + ((rand() * 6) | 0));
    addItem(ITEM.GOLD_INGOT, 8 + ((rand() * 6) | 0));
    addItem(ITEM.XP_BOTTLE, 4 + ((rand() * 4) | 0));
    addItem(ITEM.BOOK, 6);
    addItem(ITEM.STEAK, 6);
  } else if (type === STRUCT_TYPE.TRAIL_RUINS) {
    addItem(ITEM.EMERALD, 3 + ((rand() * 4) | 0));
    addItem(ITEM.GOLD_INGOT, 4 + ((rand() * 5) | 0));
    addItem(ITEM.AMETHYST_SHARD, 6 + ((rand() * 6) | 0));
    addItem(ITEM.LAPIS, 6 + ((rand() * 6) | 0));
    addItem(B.BRICKS, 16);
    addItem(B.TERRACOTTA, 16);
    addItem(ITEM.XP_BOTTLE, 2);
  } else if (type === STRUCT_TYPE.PAGODA) {
    addItem(ITEM.AMETHYST_SHARD, 8 + ((rand() * 6) | 0));
    addItem(B.LANTERN, 6);
    addItem(B.CHERRY_PLANKS, 24);
    addItem(B.PINK_PETALS, 16);
    addItem(ITEM.IRON_AXE, 1);
    addItem(ITEM.DIAMOND, 2);
    addItem(ITEM.RICE_BOWL, 4);
  } else if (type === STRUCT_TYPE.OCEAN_MONUMENT) {
    addItem(B.SEA_LANTERN, 8);
    addItem(B.PRISMARINE, 32);
    addItem(B.SPONGE, 8);
    addItem(ITEM.DIAMOND, 4 + ((rand() * 4) | 0));
    addItem(ITEM.GOLD_INGOT, 12 + ((rand() * 8) | 0));
    addItem(ITEM.POTION_WATER_BREATH, 2);
  } else if (type === STRUCT_TYPE.SHIPWRECK) {
    addItem(ITEM.GOLD_INGOT, 6 + ((rand() * 8) | 0));
    addItem(ITEM.IRON_INGOT, 8 + ((rand() * 8) | 0));
    addItem(ITEM.LAPIS, 6 + ((rand() * 8) | 0));
    addItem(ITEM.EMERALD, 2 + ((rand() * 4) | 0));
    addItem(ITEM.DIAMOND, 1 + ((rand() * 2) | 0));
    addItem(ITEM.BOAT, 1);
    addItem(ITEM.POTION_WATER_BREATH, 1);
  } else if (type === STRUCT_TYPE.SUNKEN_RUIN) {
    addItem(B.SEA_LANTERN, 6);
    addItem(B.PRISMARINE, 24);
    addItem(B.SPONGE, 4);
    addItem(ITEM.DIAMOND, 2 + ((rand() * 2) | 0));
    addItem(ITEM.GOLD_INGOT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.POTION_WATER_BREATH, 1);
  } else if (type === STRUCT_TYPE.RUINED_PORTAL) {
    addItem(B.OBSIDIAN, 4 + ((rand() * 4) | 0));
    addItem(ITEM.FLINT_AND_STEEL, 1);
    addItem(ITEM.GOLD_INGOT, 6 + ((rand() * 6) | 0));
    addItem(pick([ITEM.GOLD_SWORD, ITEM.GOLD_PICKAXE, ITEM.GOLD_CHESTPLATE, ITEM.GOLD_HELMET]), 1);
    addItem(ITEM.MAGMA_EMBER, 4);
    addItem(ITEM.GOLDEN_CARROT, 3);
  } else if (type === STRUCT_TYPE.DUNGEON) {
    addItem(ITEM.IRON_INGOT, 6 + ((rand() * 6) | 0));
    addItem(ITEM.GOLD_INGOT, 4 + ((rand() * 4) | 0));
    addItem(ITEM.REDSTONE, 6 + ((rand() * 6) | 0));
    addItem(ITEM.GUNPOWDER, 4 + ((rand() * 6) | 0));
    addItem(ITEM.STRING, 4 + ((rand() * 6) | 0));
    addItem(ITEM.BONE, 4 + ((rand() * 6) | 0));
    addItem(ITEM.SADDLE, rand() < 0.45 ? 1 : 0);
    if (rand() < 0.45) addItem(ITEM.DIAMOND, 1 + ((rand() * 2) | 0));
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

  // Strip any accidental 0-count stacks
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] && slots[i].count <= 0) slots[i] = null;
  }
  return slots;
}

// Biome-matched architectural palettes for procedural Villages (using all 7 wood plank types!)
function getVillagePalette(biomeId, isDesert) {
  if (isDesert || biomeId === BIOME.DESERT) {
    return {
      road: B.SANDSTONE_BRICKS, found: B.SANDSTONE, wallLow: B.SANDSTONE_BRICKS,
      wallHi: B.SANDSTONE, corner: B.TERRACOTTA, floor: B.SANDSTONE, planks: B.ACACIA_PLANKS,
      log: B.ACACIA_LOG, roof: B.SANDSTONE_BRICKS, roofAccent: B.TERRACOTTA, flatRoof: true,
    };
  }
  if (biomeId === BIOME.SAVANNA) {
    return {
      road: B.PATH_BLOCK, found: B.TERRACOTTA, wallLow: B.TERRACOTTA,
      wallHi: B.ACACIA_PLANKS, corner: B.ACACIA_LOG, floor: B.ACACIA_PLANKS, planks: B.ACACIA_PLANKS,
      log: B.ACACIA_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.TERRACOTTA, flatRoof: false,
    };
  }
  if (biomeId === BIOME.SAKURA) {
    return {
      road: B.PATH_BLOCK, found: B.STONE_BRICKS, wallLow: B.STONE_BRICKS,
      wallHi: B.CHERRY_PLANKS, corner: B.SAKURA_LOG, floor: B.CHERRY_PLANKS, planks: B.CHERRY_PLANKS,
      log: B.SAKURA_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.CHERRY_PLANKS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.ALPINE) {
    return {
      road: B.COBBLESTONE, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
      wallHi: B.SPRUCE_PLANKS, corner: B.SPRUCE_LOG, floor: B.SPRUCE_PLANKS, planks: B.SPRUCE_PLANKS,
      log: B.SPRUCE_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.SNOW_BLOCK, flatRoof: false,
    };
  }
  if (biomeId === BIOME.AUTUMN) {
    return {
      road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
      wallHi: B.BIRCH_PLANKS, corner: B.BIRCH_LOG, floor: B.BIRCH_PLANKS, planks: B.BIRCH_PLANKS,
      log: B.BIRCH_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.ROOF_SHINGLES, flatRoof: false,
    };
  }
  if (biomeId === BIOME.LAGOON) {
    return {
      road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.MOSS_STONE,
      wallHi: B.JUNGLE_PLANKS, corner: B.JUNGLE_LOG, floor: B.JUNGLE_PLANKS, planks: B.JUNGLE_PLANKS,
      log: B.JUNGLE_LOG, roof: B.JUNGLE_PLANKS, roofAccent: B.OAK_PLANKS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.SWAMP) {
    return {
      road: B.COBBLESTONE, found: B.MOSS_STONE, wallLow: B.MOSS_STONE,
      wallHi: B.WITCHWOOD_PLANKS, corner: B.SWAMP_LOG, floor: B.WITCHWOOD_PLANKS, planks: B.WITCHWOOD_PLANKS,
      log: B.SWAMP_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.WITCHWOOD_PLANKS, flatRoof: false,
    };
  }
  // Emerald Highlands default
  return {
    road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
    wallHi: B.TIMBER_FRAME, corner: B.OAK_LOG, floor: B.OAK_PLANKS, planks: B.OAK_PLANKS,
    log: B.OAK_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.RED_BRICK_ROOF, flatRoof: false,
  };
}

export class StructureManager {
  constructor(seed, sampler) {
    this.seed = seed;
    this.sampler = sampler;
    this.regionCache = new Map();
  }

  // Plan a non-repetitive procedural village (3-10 randomized buildings from 7-building pool, doors facing roads!)
  _planVillageLayout(st) {
    if (st.villageLayout) return st.villageLayout;
    const rand = mulberry32((this.seed ^ Math.imul(st.rx, 49157) ^ Math.imul(st.rz, 98317) ^ 0x55a1) >>> 0);
    // Starter Frontier Village at (0,0) gets 7-8 rich buildings; procedural villages vary from 3 to 10 buildings!
    const isStarter = st.rx === 0 && st.rz === 0;
    const targetCount = isStarter ? 8 : (3 + ((rand() * 8) | 0)); // 3..10 inclusive!

    // Candidate plots flanking N/S/E/W village streets with explicit doorFace pointing straight at the street!
    const candidatePlots = [
      { ox: 0,   oz: 0,   doorFace: 's', kindHint: 'central_well',   halfW: 2, halfD: 2 },
      { ox: -10, oz: -10, doorFace: 's', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: 10,  oz: -10, doorFace: 's', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: -10, oz: 10,  doorFace: 'n', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: 10,  oz: 10,  doorFace: 'n', kindHint: null,             halfW: 3, halfD: 3 },
      { ox: 0,   oz: -16, doorFace: 's', kindHint: 'farm_plot',      halfW: 4, halfD: 3 },
      { ox: 17,  oz: 0,   doorFace: 'w', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: -17, oz: 0,   doorFace: 'e', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: 0,   oz: 17,  doorFace: 'n', kindHint: null,             halfW: 4, halfD: 3 },
      { ox: 20,  oz: -12, doorFace: 's', kindHint: null,             halfW: 3, halfD: 3 },
      { ox: -20, oz: 12,  doorFace: 'n', kindHint: null,             halfW: 3, halfD: 3 },
    ];

    // 7-Building Pool: small_house, two_story_house, blacksmith, farm_plot, central_well, watchtower, animal_pen
    const buildingPool = [
      'small_house',
      'two_story_house',
      'blacksmith',
      'farm_plot',
      'watchtower',
      'animal_pen',
      'small_house',
    ];

    // Shuffle outer plots deterministically (keep central_well at index 0)
    const outer = candidatePlots.slice(1);
    for (let i = outer.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      const tmp = outer[i]; outer[i] = outer[j]; outer[j] = tmp;
    }

    const buildings = [];
    // Always include Central Well as building #1
    buildings.push({ ...candidatePlots[0], kind: 'central_well', cropIdx: 0 });

    // Starter village includes all 7 building types across its 8 buildings!
    const starterKinds = ['blacksmith', 'two_story_house', 'small_house', 'farm_plot', 'watchtower', 'animal_pen', 'farm_plot'];
    let hasBlacksmith = false;
    let hasFarm = false;

    for (let i = 0; i < outer.length && buildings.length < targetCount; i++) {
      const plot = outer[i];
      let kind;
      if (isStarter && i < starterKinds.length) {
        kind = starterKinds[i];
      } else if (plot.kindHint && !hasFarm && rand() < 0.7) {
        kind = plot.kindHint;
      } else {
        kind = buildingPool[(rand() * buildingPool.length) | 0];
        if (kind === 'blacksmith' && hasBlacksmith) kind = 'two_story_house';
      }
      if (kind === 'blacksmith') hasBlacksmith = true;
      if (kind === 'farm_plot') hasFarm = true;

      let halfW = plot.halfW;
      let halfD = plot.halfD;
      if (kind === 'watchtower') { halfW = 2; halfD = 2; }
      else if (kind === 'two_story_house') { halfW = 4; halfD = 3; }
      else if (kind === 'animal_pen') { halfW = 4; halfD = 3; }
      else if (kind === 'small_house') { halfW = 3; halfD = 3; }

      buildings.push({
        ox: plot.ox,
        oz: plot.oz,
        doorFace: plot.doorFace,
        kind,
        halfW,
        halfD,
        cropIdx: (rand() * 4) | 0,
      });
    }

    const maxRoad = targetCount >= 8 ? 24 : (targetCount >= 5 ? 20 : 15);
    const layout = { buildings, roadHalfLen: maxRoad };
    st.villageLayout = layout;
    return layout;
  }

  // Plan a seed-based branching Mineshaft network (varied corridors, T-junctions, 4-way crossings, multi-level shafts, cave-ins, library!)
  _planMineshaftLayout(st) {
    if (st.mineLayout) return st.mineLayout;
    const rand = mulberry32((this.seed ^ Math.imul(st.rx, 73856093) ^ Math.imul(st.rz, 19349663) ^ 0x7e21) >>> 0);
    const upperY = st.type === STRUCT_TYPE.SURFACE_MINE ? 16 : 20;
    const lowerY = Math.max(8, upperY - 7);
    const segments = []; // { x0, z0, dx, dz, len, y, brokenRails, caveInAt, webSeed }
    const junctions = []; // { x, z, y, kind: 'cross'|'tee'|'shaft' }
    const rooms = []; // { x, z, y, dx, dz, kind: 'library'|'treasure'|'spawner'|'oreVault' }
    const shafts = []; // { x, z, yTop, yBot }

    const cardinals = [
      { dx: 1, dz: 0 },
      { dx: -1, dz: 0 },
      { dx: 0, dz: 1 },
      { dx: 0, dz: -1 },
    ];

    // Pick 3 or 4 primary arms from central hub with varied lengths (9..17)
    const armOrder = cardinals.slice();
    for (let i = armOrder.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      const t = armOrder[i]; armOrder[i] = armOrder[j]; armOrder[j] = t;
    }
    const armCount = 3 + ((rand() > 0.35) ? 1 : 0);

    let libraryPlaced = false;
    let shaftPlaced = false;

    for (let ai = 0; ai < armCount; ai++) {
      const d = armOrder[ai];
      const len = 9 + ((rand() * 8) | 0); // 9..16
      const caveInAt = (ai > 0 && rand() < 0.35) ? (5 + ((rand() * Math.max(2, len - 6)) | 0)) : -1;
      segments.push({
        x0: st.x + d.dx * 4,
        z0: st.z + d.dz * 4,
        dx: d.dx,
        dz: d.dz,
        len,
        y: upperY,
        brokenRails: rand() > 0.3,
        caveInAt,
        webSeed: (rand() * 1000) | 0,
      });

      const ex = st.x + d.dx * (4 + len);
      const ez = st.z + d.dz * (4 + len);

      if (!libraryPlaced && ai === 0) {
        // Guarantee an authentic cobwebbed Mineshaft Library with ALL 13 exclusive Enchanted Books!
        rooms.push({ x: ex, z: ez, y: upperY, dx: d.dx, dz: d.dz, kind: 'library' });
        libraryPlaced = true;
        continue;
      }

      // Create T-junction or 4-way crossing at the end of branch!
      const isFourWay = rand() < 0.45;
      junctions.push({ x: ex, z: ez, y: upperY, kind: isFourWay ? 'cross' : 'tee' });

      const px = -d.dz, pz = d.dx; // perpendicular
      const sideBranches = [
        { dx: px, dz: pz },
        { dx: -px, dz: -pz },
      ];
      if (isFourWay) sideBranches.push({ dx: d.dx, dz: d.dz });

      for (let bi = 0; bi < sideBranches.length; bi++) {
        const bd = sideBranches[bi];
        const bLen = 6 + ((rand() * 7) | 0); // 6..12
        const bxEnd = ex + bd.dx * (2 + bLen);
        const bzEnd = ez + bd.dz * (2 + bLen);
        // Stay safely inside structure radius 36
        if (Math.abs(bxEnd - st.x) > 33 || Math.abs(bzEnd - st.z) > 33) continue;

        const subCaveIn = rand() < 0.32 ? (3 + ((rand() * Math.max(2, bLen - 4)) | 0)) : -1;
        segments.push({
          x0: ex + bd.dx * 2,
          z0: ez + bd.dz * 2,
          dx: bd.dx,
          dz: bd.dz,
          len: bLen,
          y: upperY,
          brokenRails: true,
          caveInAt: subCaveIn,
          webSeed: (rand() * 1000) | 0,
        });

        if (!shaftPlaced && bi === 0) {
          // Multi-level vertical shaft dropping to lower mine level + lower branches!
          shaftPlaced = true;
          shafts.push({ x: bxEnd, z: bzEnd, yTop: upperY, yBot: lowerY });
          const lowerLen = 8 + ((rand() * 6) | 0);
          const ldx = -d.dx, ldz = -d.dz;
          segments.push({
            x0: bxEnd + ldx * 2,
            z0: bzEnd + ldz * 2,
            dx: ldx,
            dz: ldz,
            len: lowerLen,
            y: lowerY,
            brokenRails: true,
            caveInAt: rand() < 0.3 ? 5 : -1,
            webSeed: (rand() * 1000) | 0,
          });
          rooms.push({
            x: bxEnd + ldx * (2 + lowerLen),
            z: bzEnd + ldz * (2 + lowerLen),
            y: lowerY,
            dx: ldx,
            dz: ldz,
            kind: 'oreVault',
          });
        } else if (bi === 1) {
          rooms.push({
            x: bxEnd,
            z: bzEnd,
            y: upperY,
            dx: bd.dx,
            dz: bd.dz,
            kind: rand() < 0.5 ? 'spawner' : 'treasure',
          });
        }
      }
    }

    const layout = { upperY, lowerY, segments, junctions, rooms, shafts };
    st.mineLayout = layout;
    return layout;
  }

  // Deterministic structure info for a 5x5 chunk region (80x80 blocks)
  getRegionStructure(rx, rz) {
    const key = `${rx},${rz}`;
    if (this.regionCache.has(key)) return this.regionCache.get(key);

    // Curated starter landmarks around Spawn:
    if (rx === 0 && rz === 0) {
      const wx = 38, wz = 38;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.VILLAGE, biomeId: col.biomeId, radius: 30, clearRadius: 30,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === 0 && rz === -1) {
      const wx = 26, wz = -28;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.PILLAGER_OUTPOST, biomeId: col.biomeId, radius: 16, clearRadius: 17,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === -1 && rz === 0) {
      const wx = -30, wz = 18;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.RUINED_PORTAL, biomeId: col.biomeId, radius: 10, clearRadius: 11,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === -1 && rz === -1) {
      const wx = -18, wz = -36;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.MINESHAFT, biomeId: col.biomeId, radius: 38, clearRadius: 10,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === 1 && rz === 0) {
      const wx = 100, wz = 24;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.SURFACE_MINE, biomeId: col.biomeId, radius: 38, clearRadius: 10,
      };
      this.regionCache.set(key, st);
      return st;
    }

    const rChance = hashCoords(this.seed, rx, rz, 777);
    if (rChance > 0.90) {
      this.regionCache.set(key, null);
      return null;
    }

    const ox = Math.floor(hashCoords(this.seed, rx, rz, 101) * (REGION_CHUNKS * CHUNK_SIZE - 44)) + 22;
    const oz = Math.floor(hashCoords(this.seed, rx, rz, 202) * (REGION_CHUNKS * CHUNK_SIZE - 44)) + 22;
    const wx = rx * REGION_CHUNKS * CHUNK_SIZE + ox;
    const wz = rz * REGION_CHUNKS * CHUNK_SIZE + oz;
    const col = this.sampler.sampleColumn(wx, wz);
    const pickVal = hashCoords(this.seed, rx, rz, 303);

    let type = STRUCT_TYPE.RUINED_PORTAL;
    let y = col.height;
    let radius = 14;
    let clearRadius = 14;
    let extra = {};

    // Underground Monster Dungeons & Overworld Ruined Portals can spawn in ANY biome!
    if (pickVal > 0.91 && col.height > SEA_LEVEL + 2) {
      type = STRUCT_TYPE.DUNGEON;
      y = 11 + Math.floor(hashCoords(this.seed, rx, rz, 409) * 11);
      radius = 8;
      clearRadius = 0; // underground — don't clear surface trees!
    } else if (pickVal > 0.84 && col.height >= SEA_LEVEL + 1) {
      type = STRUCT_TYPE.RUINED_PORTAL;
      y = col.height;
      radius = 10;
      clearRadius = 11;
    } else if (col.height <= SEA_LEVEL - 2) {
      // Ocean & Underwater Landmarks: Ocean Monument, Shipwreck (upright/tilted), Ocean Ruins
      if (col.height <= SEA_LEVEL - 4 && pickVal < 0.34) {
        type = STRUCT_TYPE.OCEAN_MONUMENT;
        y = Math.max(10, col.height);
        radius = 16;
        clearRadius = 16;
      } else if (pickVal < 0.72) {
        type = STRUCT_TYPE.SHIPWRECK;
        y = Math.max(11, col.height);
        radius = 12;
        clearRadius = 12;
        extra = {
          tilted: hashCoords(this.seed, rx, rz, 521) > 0.48,
          chestCount: 1 + ((hashCoords(this.seed, rx, rz, 523) * 3) | 0), // 1..3 chests
        };
      } else {
        type = STRUCT_TYPE.SUNKEN_RUIN;
        y = Math.max(11, col.height);
        radius = 11;
        clearRadius = 11;
      }
    } else if (col.biomeId === BIOME.DESERT) {
      // Sunbaked Dunes: Desert Pyramid, Desert Well, Oasis Village, Branching Mineshaft
      if (pickVal < 0.34) { type = STRUCT_TYPE.PYRAMID; radius = 14; clearRadius = 15; }
      else if (pickVal < 0.56) { type = STRUCT_TYPE.DESERT_WELL; radius = 6; clearRadius = 7; }
      else if (pickVal < 0.78) { type = STRUCT_TYPE.DESERT_VILLAGE; radius = 30; clearRadius = 30; }
      else { type = STRUCT_TYPE.MINESHAFT; radius = 38; clearRadius = 10; }
    } else if (col.biomeId === BIOME.HIGHLANDS) {
      // Emerald Highlands (Plains): Pillager Outpost, Procedural Village, Trail Ruins, Branching Mineshaft
      if (pickVal < 0.28) { type = STRUCT_TYPE.PILLAGER_OUTPOST; radius = 16; clearRadius = 17; }
      else if (pickVal < 0.56) { type = STRUCT_TYPE.VILLAGE; radius = 30; clearRadius = 30; }
      else if (pickVal < 0.70) { type = STRUCT_TYPE.TRAIL_RUINS; radius = 12; clearRadius = 12; }
      else { type = STRUCT_TYPE.MINESHAFT; radius = 38; clearRadius = 10; }
    } else if (col.biomeId === BIOME.LAGOON) {
      // Jungle & Coral Isles: Jungle Temple, Shipwreck (beach), Village, Mineshaft
      if (col.height <= SEA_LEVEL + 2 && pickVal < 0.32) {
        type = STRUCT_TYPE.SHIPWRECK;
        radius = 12;
        clearRadius = 12;
        extra = { tilted: hashCoords(this.seed, rx, rz, 521) > 0.45, chestCount: 1 + ((hashCoords(this.seed, rx, rz, 523) * 3) | 0) };
      } else if (pickVal < 0.66) {
        type = STRUCT_TYPE.JUNGLE_TEMPLE;
        radius = 12;
        clearRadius = 13;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.VILLAGE;
        radius = 30;
        clearRadius = 30;
      } else {
        type = STRUCT_TYPE.MINESHAFT;
        radius = 38;
        clearRadius = 10;
      }
    } else if (col.biomeId === BIOME.SWAMP) {
      // Witchwood Mire: Elevated Swamp Witch Hut, Mineshaft, Waystone
      if (pickVal < 0.62) {
        type = STRUCT_TYPE.WITCH_HUT;
        y = Math.max(SEA_LEVEL + 1, col.height);
        radius = 10;
        clearRadius = 11;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.MINESHAFT;
        y = Math.max(SEA_LEVEL + 2, col.height);
        radius = 38;
        clearRadius = 10;
      } else {
        type = STRUCT_TYPE.VILLAGE;
        y = Math.max(SEA_LEVEL + 2, col.height);
        radius = 30;
        clearRadius = 30;
      }
    } else if (col.biomeId === BIOME.ALPINE) {
      // Snowy / Alpine: Igloo (50% hidden trapdoor basement lab!), Village, Surface Mine, Stone Arch
      if (pickVal < 0.48) {
        type = STRUCT_TYPE.IGLOO;
        radius = 9;
        clearRadius = 10;
        extra = { hasBasement: hashCoords(this.seed, rx, rz, 541) < 0.50 };
      } else if (pickVal < 0.68) {
        type = STRUCT_TYPE.VILLAGE;
        radius = 30;
        clearRadius = 30;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.SURFACE_MINE;
        radius = 38;
        clearRadius = 10;
      } else {
        type = STRUCT_TYPE.BRIDGE;
        radius = 12;
        clearRadius = 12;
      }
    } else if (col.biomeId === BIOME.SAVANNA) {
      // Red Mesa & Savanna (Badlands): Badlands Surface Mineshaft (dark-wood rails + Gold + terracotta spires!), Village, Watchtower
      if (pickVal < 0.48) {
        type = STRUCT_TYPE.BADLANDS_MINE;
        radius = 22;
        clearRadius = 22;
      } else if (pickVal < 0.76) {
        type = STRUCT_TYPE.VILLAGE;
        radius = 30;
        clearRadius = 30;
      } else {
        type = STRUCT_TYPE.PILLAGER_OUTPOST;
        radius = 16;
        clearRadius = 17;
      }
    } else if (col.biomeId === BIOME.AUTUMN) {
      // Forest / Birch / Autumn Woods: Compact Woodland Mansion, Trail Ruins, Village, Cabin
      if (pickVal < 0.34) {
        type = STRUCT_TYPE.WOODLAND_MANSION;
        radius = 16;
        clearRadius = 18;
      } else if (pickVal < 0.60) {
        type = STRUCT_TYPE.TRAIL_RUINS;
        radius = 12;
        clearRadius = 12;
      } else if (pickVal < 0.78) {
        type = STRUCT_TYPE.VILLAGE;
        radius = 30;
        clearRadius = 30;
      } else {
        type = STRUCT_TYPE.MINESHAFT;
        radius = 38;
        clearRadius = 10;
      }
    } else if (col.biomeId === BIOME.SAKURA) {
      // Sakura Grove: Cherry Hilltop Shrine (bee nests + pink petals), Sakura Village, Trail Ruins, Mineshaft
      if (pickVal < 0.44) {
        type = STRUCT_TYPE.PAGODA;
        radius = 12;
        clearRadius = 13;
      } else if (pickVal < 0.72) {
        type = STRUCT_TYPE.VILLAGE;
        radius = 30;
        clearRadius = 30;
      } else {
        type = STRUCT_TYPE.MINESHAFT;
        radius = 38;
        clearRadius = 10;
      }
    } else if (col.biomeId === BIOME.VOLCANIC) {
      if (pickVal < 0.46) { type = STRUCT_TYPE.RUINED_PORTAL; radius = 10; clearRadius = 11; }
      else if (pickVal < 0.76) { type = STRUCT_TYPE.SURFACE_MINE; radius = 38; clearRadius = 10; }
      else { type = STRUCT_TYPE.WAYSTONE; radius = 10; clearRadius = 10; }
    }

    const st = { rx, rz, x: wx, y, z: wz, type, biomeId: col.biomeId, radius, clearRadius, ...extra };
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

  getNearestStructureOfTypes(wx, wz, typeList, regionRadius = 16) {
    const crx = Math.floor(wx / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(wz / (REGION_CHUNKS * CHUNK_SIZE));
    let best = null;
    let bestD2 = Infinity;
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st || (typeList && typeList.length > 0 && !typeList.includes(st.type))) continue;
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

    // Deep auto-filled solid foundations downward (up to 26 blocks) so buildings NEVER float on hillsides!
    const fillFoundation = (wx, topY, wz, blockId) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ) return;
      const lx = wx - minX;
      const lz = wz - minZ;
      for (let y = topY - 1; y >= Math.max(2, topY - 26); y--) {
        const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
        const cur = chunkBlocks[idx];
        if (
          cur !== B.AIR && cur !== B.WATER && cur !== B.TALL_GRASS && cur !== B.LILY_PAD &&
          cur !== B.OAK_LEAVES && cur !== B.SPRUCE_LEAVES && cur !== B.BIRCH_LEAVES &&
          cur !== B.SAKURA_LEAVES && cur !== B.AUTUMN_LEAVES && cur !== B.JUNGLE_LEAVES &&
          cur !== B.SWAMP_LEAVES && cur !== B.ACACIA_LEAVES && cur !== B.VINE &&
          cur !== B.DEAD_BUSH && cur !== B.FLOWER_RED && cur !== B.FLOWER_YELLOW &&
          cur !== B.FLOWER_BLUE && cur !== B.PINK_PETALS && cur !== B.SUGARCANE &&
          cur !== B.BAMBOO && cur !== B.MUSHROOM_GLOW && cur !== B.RED_MUSHROOM && cur !== B.SWAMP_WART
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
    const sampleY = (wx, wz) => Math.max(SEA_LEVEL + 1, this.sampler.sampleColumn(wx, wz).height);

    // =========================================================================
    // 1. NON-REPETITIVE PROCEDURAL VILLAGES (3-10 buildings, 7-building pool,
    //    doors facing paths, biome palettes, deep auto-filled solid foundations!)
    // =========================================================================
    if (type === STRUCT_TYPE.VILLAGE || type === STRUCT_TYPE.DESERT_VILLAGE) {
      const desert = type === STRUCT_TYPE.DESERT_VILLAGE;
      const pal = getVillagePalette(st.biomeId, desert);
      const layout = this._planVillageLayout(st);
      const roadLen = layout.roadHalfLen;

      // Crossroads streets hugging terrain with solid foundation fill
      for (let d = -roadLen; d <= roadLen; d++) {
        for (let w = -1; w <= 1; w++) {
          const rx = sx + d, rz = sz + w;
          const ry = Math.abs(d) <= 4 ? sy : sampleY(rx, rz);
          fillFoundation(rx, ry, rz, pal.found);
          setB(rx, ry, rz, pal.road);
          for (let cy = 1; cy <= 10; cy++) setB(rx, ry + cy, rz, B.AIR);

          const nx = sx + w, nz = sz + d;
          const ny = Math.abs(d) <= 4 ? sy : sampleY(nx, nz);
          fillFoundation(nx, ny, nz, pal.found);
          setB(nx, ny, nz, pal.road);
          for (let cy = 1; cy <= 10; cy++) setB(nx, ny + cy, nz, B.AIR);
        }
      }

      // Street lanterns
      for (const [lx, lz] of [[sx + 5, sz + 3], [sx - 5, sz - 3], [sx + 3, sz - 10], [sx - 3, sz + 10]]) {
        const ly = sampleY(lx, lz);
        fillFoundation(lx, ly, lz, pal.found);
        setB(lx, ly, lz, pal.wallLow);
        setB(lx, ly + 1, lz, B.OAK_FENCE);
        setB(lx, ly + 2, lz, B.OAK_FENCE);
        setB(lx, ly + 3, lz, pal.corner);
        setB(lx, ly + 3, lz + 1, B.TORCH_N);
        setB(lx, ly + 3, lz - 1, B.TORCH_S);
        setB(lx + 1, ly + 3, lz, B.TORCH_W);
        setB(lx - 1, ly + 3, lz, B.TORCH_E);
      }

      const buildBoxHouse = (hx, hz, halfW, halfD, wallH, doorFace, role) => {
        const hy = sampleY(hx, hz);
        // Solid foundation plinth + floor + clear interior
        for (let dx = -halfW - 1; dx <= halfW + 1; dx++) {
          for (let dz = -halfD - 1; dz <= halfD + 1; dz++) {
            fillFoundation(hx + dx, hy, hz + dz, pal.found);
            const inside = Math.abs(dx) <= halfW && Math.abs(dz) <= halfD;
            setB(hx + dx, hy, hz + dz, inside ? pal.floor : pal.wallLow);
            for (let y = 1; y <= wallH + 7; y++) setB(hx + dx, hy + y, hz + dz, B.AIR);
          }
        }

        const isDoorCol = (dx, dz) => {
          if (doorFace === 's') return dz === halfD && dx === 0;
          if (doorFace === 'n') return dz === -halfD && dx === 0;
          if (doorFace === 'e') return dx === halfW && dz === 0;
          return dx === -halfW && dz === 0;
        };

        for (let y = 1; y <= wallH; y++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfD; dz <= halfD; dz++) {
              const onWall = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
              const corner = Math.abs(dx) === halfW && Math.abs(dz) === halfD;
              if (!onWall) continue;
              if (isDoorCol(dx, dz) && (y === 1 || y === 2)) continue;
              const isWinY = y === 2 || (wallH >= 7 && y === 6);
              if (!corner && isWinY && (Math.abs(dx) === 2 || dz === 0 || dx === 0)) {
                setB(hx + dx, hy + y, hz + dz, B.GLASS);
              } else if (corner) {
                setB(hx + dx, hy + y, hz + dz, pal.corner);
              } else {
                setB(hx + dx, hy + y, hz + dz, (y === 1 || y === 5) ? pal.wallLow : pal.wallHi);
              }
            }
          }
        }

        // Place 2-block door facing the road + porch torches + road stepping stone!
        if (doorFace === 's') {
          placeDoor2(hx, hy + 1, hz + halfD);
          setB(hx - 1, hy + 2, hz + halfD + 1, B.TORCH_N);
          setB(hx + 1, hy + 2, hz + halfD + 1, B.TORCH_N);
          setB(hx, hy, hz + halfD + 1, pal.road);
        } else if (doorFace === 'n') {
          placeDoor2(hx, hy + 1, hz - halfD);
          setB(hx - 1, hy + 2, hz - halfD - 1, B.TORCH_S);
          setB(hx + 1, hy + 2, hz - halfD - 1, B.TORCH_S);
          setB(hx, hy, hz - halfD - 1, pal.road);
        } else if (doorFace === 'e') {
          placeDoor2(hx + halfW, hy + 1, hz);
          setB(hx + halfW + 1, hy + 2, hz - 1, B.TORCH_W);
          setB(hx + halfW + 1, hy + 2, hz + 1, B.TORCH_W);
          setB(hx + halfW + 1, hy, hz, pal.road);
        } else {
          placeDoor2(hx - halfW, hy + 1, hz);
          setB(hx - halfW - 1, hy + 2, hz - 1, B.TORCH_E);
          setB(hx - halfW - 1, hy + 2, hz + 1, B.TORCH_E);
          setB(hx - halfW - 1, hy, hz, pal.road);
        }

        // Roof
        if (pal.flatRoof) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfD; dz <= halfD; dz++) {
              setB(hx + dx, hy + wallH + 1, hz + dz, pal.roof);
              const edge = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
              if (edge && ((dx + dz) & 1) === 0) setB(hx + dx, hy + wallH + 2, hz + dz, pal.roofAccent);
            }
          }
        } else {
          const roofLayers = halfD + 1;
          const rMat = role === 'two_story_house' ? pal.roofAccent : pal.roof;
          for (let r = 0; r <= roofLayers; r++) {
            const zOff = halfD + 1 - r;
            for (let dx = -halfW - 1; dx <= halfW + 1; dx++) {
              setB(hx + dx, hy + wallH + r, hz - zOff, rMat);
              setB(hx + dx, hy + wallH + r, hz + zOff, rMat);
              if (Math.abs(dx) === halfW && r < roofLayers) {
                for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) {
                  setB(hx + dx, hy + wallH + r, hz + dz, pal.planks);
                }
              }
            }
          }
        }

        // Tailored interiors
        if (role === 'blacksmith') {
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.FURNACE_LIT);
          setB(hx - halfW + 2, hy + 1, hz - halfD + 1, B.FURNACE_LIT);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.LAVA);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 2, B.IRON_BARS);
          setB(hx + halfW - 2, hy + 1, hz - halfD + 1, B.COBBLESTONE);
          setB(hx + halfW - 1, hy + 2, hz - halfD + 1, B.IRON_BARS);
          placeChest(hx - halfW + 1, hy + 1, hz + halfD - 1, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else if (role === 'two_story_house') {
          // Second-story wooden floor + ladder + upstairs bedroom & library!
          for (let dx = -halfW + 1; dx <= halfW - 1; dx++) {
            for (let dz = -halfD + 1; dz <= halfD - 1; dz++) {
              if (dx === -halfW + 1 && dz === -halfD + 1) continue;
              setB(hx + dx, hy + 4, hz + dz, pal.planks);
            }
          }
          for (let ly = 1; ly <= 5; ly++) setB(hx - halfW + 1, hy + ly, hz - halfD + 1, B.LADDER);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.CRAFTING_TABLE);
          setB(hx + halfW - 2, hy + 1, hz - halfD + 1, B.FURNACE);
          setB(hx + halfW - 1, hy + 5, hz - halfD + 1, B.BOOKSHELF);
          setB(hx + halfW - 2, hy + 5, hz - halfD + 1, B.BOOKSHELF);
          setB(hx - halfW + 1, hy + 5, hz + halfD - 2, B.BED_HEAD);
          setB(hx - halfW + 1, hy + 5, hz + halfD - 1, B.BED_FOOT);
          placeChest(hx + halfW - 1, hy + 5, hz + halfD - 1, type);
          setB(hx, hy + 3, hz, B.LANTERN);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else {
          // Small House
          setB(hx - halfW + 1, hy + 1, hz - halfD + 1, B.CRAFTING_TABLE);
          setB(hx + halfW - 1, hy + 1, hz - halfD + 1, B.FURNACE);
          setB(hx + halfW - 1, hy + 1, hz + halfD - 2, B.BED_HEAD);
          setB(hx + halfW - 1, hy + 1, hz + halfD - 1, B.BED_FOOT);
          placeChest(hx - halfW + 1, hy + 1, hz + halfD - 1, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        }
      };

      const cropPairs = [
        [B.CROP_WHEAT, B.CROP_CARROT, false],
        [B.CROP_POTATO, B.CROP_BEETROOT, false],
        [B.CROP_RICE, B.CROP_RICE, true],
        [B.CROP_CARROT, B.CROP_WHEAT, false],
      ];

      for (const bld of layout.buildings) {
        const bx = sx + bld.ox;
        const bz = sz + bld.oz;
        if (bld.kind === 'central_well') {
          for (let dx = -4; dx <= 4; dx++) {
            for (let dz = -4; dz <= 4; dz++) {
              fillFoundation(sx + dx, sy, sz + dz, pal.found);
              setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? pal.wallLow : pal.road);
              for (let y = 1; y <= 10; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
            }
          }
          for (let dx = -2; dx <= 1; dx++) {
            for (let dz = -2; dz <= 1; dz++) {
              const inner = (dx === -1 || dx === 0) && (dz === -1 || dz === 0);
              if (inner) {
                for (let wy = -4; wy <= 0; wy++) setB(sx + dx, sy + wy, sz + dz, B.WATER);
              } else {
                setB(sx + dx, sy + 1, sz + dz, pal.wallLow);
              }
            }
          }
          for (const [px, pz] of [[-2, -2], [1, -2], [-2, 1], [1, 1]]) {
            setB(sx + px, sy + 2, sz + pz, B.OAK_FENCE);
            setB(sx + px, sy + 3, sz + pz, B.OAK_FENCE);
          }
          for (let dx = -2; dx <= 1; dx++) {
            for (let dz = -2; dz <= 1; dz++) setB(sx + dx, sy + 4, sz + dz, pal.roof);
          }
          setB(sx, sy + 3, sz, B.LANTERN);
        } else if (bld.kind === 'small_house') {
          buildBoxHouse(bx, bz, bld.halfW, bld.halfD, 4, bld.doorFace, 'small_house');
        } else if (bld.kind === 'two_story_house') {
          buildBoxHouse(bx, bz, bld.halfW, bld.halfD, 7, bld.doorFace, 'two_story_house');
        } else if (bld.kind === 'blacksmith') {
          buildBoxHouse(bx, bz, bld.halfW, bld.halfD, 4, bld.doorFace, 'blacksmith');
        } else if (bld.kind === 'watchtower') {
          const ty = sampleY(bx, bz);
          const H = 10;
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              fillFoundation(bx + dx, ty, bz + dz, pal.found);
              setB(bx + dx, ty, bz + dz, pal.wallLow);
              for (let y = 1; y <= H + 3; y++) setB(bx + dx, ty + y, bz + dz, B.AIR);
            }
          }
          for (let y = 1; y <= H; y++) {
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
                const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
                if (!edge) continue;
                const doorHere = (bld.doorFace === 's' && dz === 2 && dx === 0) ||
                  (bld.doorFace === 'n' && dz === -2 && dx === 0) ||
                  (bld.doorFace === 'e' && dx === 2 && dz === 0) ||
                  (bld.doorFace === 'w' && dx === -2 && dz === 0);
                if (doorHere && (y === 1 || y === 2)) {
                  setB(bx + dx, ty + y, bz + dz, y === 1 ? B.DOOR_CLOSED : B.DOOR_TOP_CLOSED);
                  continue;
                }
                if (y === H && !corner && ((dx + dz) & 1) === 0) continue;
                setB(bx + dx, ty + y, bz + dz, corner ? pal.corner : (y <= 5 ? pal.wallLow : pal.planks));
              }
            }
            if (y < H) setB(bx - 1, ty + y, bz - 1, B.LADDER);
          }
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx === -1 && dz === -1) continue;
              setB(bx + dx, ty + H - 1, bz + dz, pal.planks);
            }
          }
          placeChest(bx + 1, ty + H, bz + 1, type);
          setB(bx, ty + H, bz, B.LANTERN);
        } else if (bld.kind === 'animal_pen') {
          const py = sampleY(bx, bz);
          for (let dx = -bld.halfW; dx <= bld.halfW; dx++) {
            for (let dz = -bld.halfD; dz <= bld.halfD; dz++) {
              const border = Math.abs(dx) === bld.halfW || Math.abs(dz) === bld.halfD;
              fillFoundation(bx + dx, py, bz + dz, pal.found);
              setB(bx + dx, py, bz + dz, border ? pal.wallLow : B.GRASS);
              for (let y = 1; y <= 5; y++) setB(bx + dx, py + y, bz + dz, B.AIR);
              if (border) {
                const gate = (bld.doorFace === 's' && dz === bld.halfD && dx === 0) ||
                  (bld.doorFace === 'n' && dz === -bld.halfD && dx === 0) ||
                  (bld.doorFace === 'e' && dx === bld.halfW && dz === 0) ||
                  (bld.doorFace === 'w' && dx === -bld.halfW && dz === 0);
                if (!gate) setB(bx + dx, py + 1, bz + dz, B.OAK_FENCE);
                if (Math.abs(dx) === bld.halfW && Math.abs(dz) === bld.halfD) setB(bx + dx, py + 2, bz + dz, B.TORCH);
              }
            }
          }
          // Water trough + Hay bales inside Animal Pen!
          setB(bx - 2, py, bz, B.WATER);
          setB(bx - 2, py - 1, bz, pal.found);
          setB(bx + 2, py + 1, bz - 1, B.HAY_BALE);
          setB(bx + 2, py + 1, bz, B.HAY_BALE);
          setB(bx + 2, py + 2, bz, B.HAY_BALE);
        } else if (bld.kind === 'farm_plot') {
          const fy = sampleY(bx, bz);
          const [cropA, cropB, isRice] = cropPairs[bld.cropIdx % cropPairs.length];
          for (let dx = -bld.halfW; dx <= bld.halfW; dx++) {
            for (let dz = -bld.halfD; dz <= bld.halfD; dz++) {
              const border = Math.abs(dx) === bld.halfW || Math.abs(dz) === bld.halfD;
              fillFoundation(bx + dx, fy, bz + dz, pal.found);
              for (let cy = 1; cy <= 4; cy++) setB(bx + dx, fy + cy, bz + dz, B.AIR);
              if (border) {
                setB(bx + dx, fy, bz + dz, pal.log);
                if (Math.abs(dx) === bld.halfW && Math.abs(dz) === bld.halfD) {
                  setB(bx + dx, fy + 1, bz + dz, B.OAK_FENCE);
                  setB(bx + dx, fy + 2, bz + dz, B.TORCH);
                }
              } else if (isRice) {
                if (dz === 0 || Math.abs(dx) === 2) {
                  setB(bx + dx, fy, bz + dz, B.WATER);
                  setB(bx + dx, fy - 1, bz + dz, B.MUD);
                } else {
                  setB(bx + dx, fy, bz + dz, B.MUD);
                  setB(bx + dx, fy + 1, bz + dz, B.CROP_RICE);
                }
              } else {
                if (dx === 0) {
                  setB(bx + dx, fy, bz + dz, B.WATER);
                  setB(bx + dx, fy - 1, bz + dz, B.DIRT);
                } else {
                  setB(bx + dx, fy, bz + dz, B.FARMLAND);
                  setB(bx + dx, fy + 1, bz + dz, dx < 0 ? cropA : cropB);
                }
              }
            }
          }
        }
      }
      return;
    }

    // =========================================================================
    // 2. DESERT PYRAMID (Twin entry towers, hidden underground treasure chamber,
    //    4 corner chests, center STONE PRESSURE PLATE over 3x3 TNT trap!)
    // =========================================================================
    if (type === STRUCT_TYPE.PYRAMID) {
      const baseR = 9;
      for (let step = 0; step <= baseR; step++) {
        const r = baseR - step;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const onEdge = Math.abs(dx) === r || Math.abs(dz) === r;
            if (step === 0) fillFoundation(sx + dx, sy, sz + dz, B.SANDSTONE);
            if (step === 0) {
              setB(sx + dx, sy, sz + dz, (dx === 0 && dz === 0) ? B.CARVED_STONE : B.SANDSTONE_BRICKS);
            } else if (onEdge || step === baseR) {
              const mat = step === baseR ? B.GOLD_BLOCK : (step % 2 === 0 ? B.SANDSTONE_BRICKS : B.SANDSTONE);
              setB(sx + dx, sy + step, sz + dz, mat);
            } else {
              setB(sx + dx, sy + step, sz + dz, B.AIR);
            }
          }
        }
      }
      // Iconic twin front entrance towers flanking +Z doorway
      for (const side of [-1, 1]) {
        const tx = sx + side * 6;
        const tz = sz + 8;
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            fillFoundation(tx + dx, sy, tz + dz, B.SANDSTONE);
            for (let y = 0; y <= 8; y++) {
              const shell = Math.abs(dx) === 2 || Math.abs(dz) === 2 || y === 0 || y === 8;
              if (shell) {
                const band = y === 4 || y === 6 ? B.TERRACOTTA : B.SANDSTONE_BRICKS;
                setB(tx + dx, sy + y, tz + dz, band);
              } else {
                setB(tx + dx, sy + y, tz + dz, B.AIR);
              }
            }
          }
        }
      }
      // Entrance archway
      for (let dz = 4; dz <= 10; dz++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx, sy + y, sz + dz, B.AIR);
          setB(sx - 1, sy + y, sz + dz, B.AIR);
          setB(sx + 1, sy + y, sz + dz, B.AIR);
        }
      }
      setB(sx - 2, sy + 2, sz + 9, B.TORCH_N);
      setB(sx + 2, sy + 2, sz + 9, B.TORCH_N);
      // Decorative terracotta cross on floor pointing to hidden shaft below center!
      for (const [px, pz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) setB(sx + px, sy, sz + pz, B.TERRACOTTA);
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        for (let y = 1; y <= 4; y++) setB(sx + px, sy + y, sz + pz, B.CARVED_STONE);
        setB(sx + px, sy + 5, sz + pz, B.GLOWSTONE);
      }

      // HIDDEN UNDERGROUND TREASURE CHAMBER (-9 blocks below pyramid floor!)
      const pitFloor = Math.max(5, sy - 9);
      // Vertical 3x3 secret drop shaft directly under center carved stone
      for (let y = pitFloor + 3; y < sy; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const wall = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            setB(sx + dx, y, sz + dz, wall ? B.SANDSTONE_BRICKS : B.AIR);
          }
        }
      }
      // 7x7 Treasure Room with 4 corner chests & center Stone Pressure Plate over 3x3 TNT trap!
      for (let y = pitFloor - 2; y <= pitFloor + 3; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const wall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            if (y === pitFloor - 2) {
              setB(sx + dx, y, sz + dz, B.SANDSTONE_BRICKS);
            } else if (y === pitFloor - 1) {
              // 3x3 TNT charge directly beneath center floor!
              setB(sx + dx, y, sz + dz, (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) ? B.TNT : B.SANDSTONE);
            } else if (y === pitFloor) {
              setB(sx + dx, y, sz + dz, B.SANDSTONE_BRICKS);
            } else if (wall) {
              setB(sx + dx, y, sz + dz, y === pitFloor + 2 ? B.TERRACOTTA : B.SANDSTONE_BRICKS);
            } else {
              setB(sx + dx, y, sz + dz, B.AIR);
            }
          }
        }
      }
      // Center Stone Pressure Plate directly over TNT!
      setB(sx, pitFloor + 1, sz, B.PRESSURE_PLATE);
      // 4 Authentic Pyramid Treasure Chests in the 4 cardinal alcoves!
      placeChest(sx - 2, pitFloor + 1, sz, type);
      placeChest(sx + 2, pitFloor + 1, sz, type);
      placeChest(sx, pitFloor + 1, sz - 2, type);
      placeChest(sx, pitFloor + 1, sz + 2, type);
      return;
    }

    // =========================================================================
    // 3. DESERT WELL (Sandstone pillars, stepped canopy, cross basin & buried chest)
    // =========================================================================
    if (type === STRUCT_TYPE.DESERT_WELL) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.SANDSTONE);
          const isBasin = (dx === 0 && Math.abs(dz) <= 1) || (dz === 0 && Math.abs(dx) <= 1);
          setB(sx + dx, sy, sz + dz, isBasin ? B.WATER : B.SANDSTONE);
          setB(sx + dx, sy - 1, sz + dz, B.SANDSTONE);
          for (let y = 1; y <= 5; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
          const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2;
          if (rim && !(dx === 0 || dz === 0)) setB(sx + dx, sy + 1, sz + dz, B.SANDSTONE_BRICKS);
        }
      }
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        for (let y = 1; y <= 3; y++) setB(sx + px, sy + y, sz + pz, B.SANDSTONE_BRICKS);
      }
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) setB(sx + dx, sy + 4, sz + dz, B.SANDSTONE);
      }
      setB(sx, sy + 5, sz, B.CARVED_STONE);
      // Hidden relic chest buried directly beneath the well floor!
      placeChest(sx, sy - 2, sz, type);
      return;
    }

    // =========================================================================
    // 4. PILLAGER OUTPOST (Dark-spruce & cobble watchtower, top chest, 2 tents,
    //    hay/pumpkin scarecrow & iron-bar cage!)
    // =========================================================================
    if (type === STRUCT_TYPE.PILLAGER_OUTPOST) {
      const H = 13;
      // Watchtower core (7x7 base)
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, Math.abs(dx) <= 3 && Math.abs(dz) <= 3 ? B.SPRUCE_PLANKS : B.COBBLESTONE);
          for (let y = 1; y <= H + 5; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let y = 1; y <= H; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            if (edge) {
              if (dz === 3 && dx === 0 && (y === 1 || y === 2)) continue;
              if (!corner && (dx === 0 || dz === 0) && (y === 5 || y === 9)) continue;
              setB(sx + dx, sy + y, sz + dz, corner ? B.SPRUCE_LOG : (y <= 4 ? B.COBBLESTONE : B.SPRUCE_PLANKS));
            } else if (y === 4 || y === 8 || y === 12) {
              if (dx === -2 && dz === -2) setB(sx + dx, sy + y, sz + dz, B.LADDER);
              else setB(sx + dx, sy + y, sz + dz, B.SPRUCE_PLANKS);
            }
          }
        }
        setB(sx - 2, sy + y, sz - 2, B.LADDER);
      }
      placeDoor2(sx, sy + 1, sz + 3);
      // Overhanging dark battlements & ominous banners
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          if (!edge) continue;
          setB(sx + dx, sy + 12, sz + dz, B.SPRUCE_PLANKS);
          if ((dx + dz) % 2 === 0) setB(sx + dx, sy + 13, sz + dz, B.ROOF_SHINGLES);
        }
      }
      setB(sx, sy + 10, sz + 4, B.WOOL_BLACK);
      setB(sx, sy + 11, sz + 4, B.WOOL_WHITE);
      setB(sx, sy + 10, sz - 4, B.WOOL_BLACK);
      setB(sx, sy + 11, sz - 4, B.WOOL_WHITE);
      placeChest(sx + 1, sy + 13, sz - 1, type);
      setB(sx, sy + 13, sz + 1, B.CAMPFIRE);
      setB(sx - 4, sy + 14, sz - 4, B.LANTERN);
      setB(sx + 4, sy + 14, sz + 4, B.LANTERN);

      // 2 Striped Pillager Tents (East & West)
      for (const side of [-1, 1]) {
        const tx = sx + side * 9, tz = sz + 4;
        const ty = sampleY(tx, tz);
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            fillFoundation(tx + dx, ty, tz + dz, B.DIRT);
            setB(tx + dx, ty, tz + dz, B.SPRUCE_PLANKS);
            for (let y = 1; y <= 4; y++) setB(tx + dx, ty + y, tz + dz, B.AIR);
          }
        }
        for (let dz = -2; dz <= 2; dz++) {
          setB(tx - 2, ty + 1, tz + dz, (dz & 1) ? B.WOOL_WHITE : B.WOOL_RED);
          setB(tx + 2, ty + 1, tz + dz, (dz & 1) ? B.WOOL_WHITE : B.WOOL_RED);
          setB(tx - 1, ty + 2, tz + dz, (dz & 1) ? B.WOOL_WHITE : B.WOOL_RED);
          setB(tx + 1, ty + 2, tz + dz, (dz & 1) ? B.WOOL_WHITE : B.WOOL_RED);
          setB(tx, ty + 3, tz + dz, B.WOOL_WHITE);
        }
        setB(tx, ty + 1, tz - 1, side < 0 ? B.CRAFTING_TABLE : B.PUMPKIN);
      }

      // Iron-Bar Prisoner Cage (Northwest)
      const cx = sx - 8, cz = sz - 7, cy = sampleY(cx, cz);
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          fillFoundation(cx + dx, cy, cz + dz, B.COBBLESTONE);
          setB(cx + dx, cy, cz + dz, B.SPRUCE_PLANKS);
          for (let y = 1; y <= 4; y++) {
            const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            if (y === 4) setB(cx + dx, cy + y, cz + dz, B.SPRUCE_PLANKS);
            else if (corner) setB(cx + dx, cy + y, cz + dz, B.SPRUCE_LOG);
            else if (edge) setB(cx + dx, cy + y, cz + dz, B.IRON_BARS);
            else setB(cx + dx, cy + y, cz + dz, B.AIR);
          }
        }
      }

      // Hay & Pumpkin Target Scarecrow (Northeast)
      const scx = sx + 8, scz = sz - 7, scy = sampleY(scx, scz);
      fillFoundation(scx, scy, scz, B.DIRT);
      setB(scx, scy + 1, scz, B.OAK_FENCE);
      setB(scx, scy + 2, scz, B.HAY_BALE);
      setB(scx - 1, scy + 2, scz, B.OAK_FENCE);
      setB(scx + 1, scy + 2, scz, B.OAK_FENCE);
      setB(scx, scy + 3, scz, B.JACK_O_LANTERN);
      return;
    }

    // =========================================================================
    // 5. JUNGLE TEMPLE (Mossy ruin, cobweb/pressure-plate hazard corridor,
    //    3-lever secret puzzle wall opening to hidden 2-chest vault!)
    // =========================================================================
    if (type === STRUCT_TYPE.JUNGLE_TEMPLE) {
      const W = 6, D = 7;
      // Stepped mossy temple shell
      for (let dx = -W; dx <= W; dx++) {
        for (let dz = -D; dz <= D; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.MOSS_STONE);
          setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? B.MOSS_STONE : B.COBBLESTONE);
          for (let y = 1; y <= 9; y++) {
            const wall = Math.abs(dx) === W || Math.abs(dz) === D;
            if (y <= 5) {
              if (wall && !(dz === D && Math.abs(dx) <= 1 && y <= 3)) {
                setB(sx + dx, sy + y, sz + dz, ((dx + dz + y) % 3 === 0) ? B.MOSS_STONE : B.MOSSY_BRICKS);
              } else {
                setB(sx + dx, sy + y, sz + dz, B.AIR);
              }
            } else {
              const inset = y - 5;
              if (Math.abs(dx) <= W - inset && Math.abs(dz) <= D - inset) {
                const rim = Math.abs(dx) === W - inset || Math.abs(dz) === D - inset || y === 9;
                setB(sx + dx, sy + y, sz + dz, rim ? B.MOSSY_BRICKS : B.AIR);
              } else {
                setB(sx + dx, sy + y, sz + dz, B.AIR);
              }
            }
          }
        }
      }
      // Drape vines across temple exterior
      for (let dx = -W; dx <= W; dx += 3) {
        for (let y = 1; y <= 4; y++) {
          setB(sx + dx, sy + y, sz + D + 1, B.VINE);
          setB(sx + dx, sy + y, sz - D - 1, B.VINE);
        }
      }
      // Interior dividing wall forming Hazard Corridor (East) & Lever Puzzle Gallery (West)
      for (let dz = -D + 1; dz <= D - 3; dz++) {
        for (let y = 1; y <= 4; y++) {
          if (dz === D - 3 && y <= 2) continue;
          setB(sx, sy + y, sz + dz, B.MOSSY_BRICKS);
        }
      }
      // Hazard Corridor (East side: cobwebs + pressure-plate TNT trap!)
      setB(sx + 3, sy + 1, sz + 2, B.COBWEB);
      setB(sx + 3, sy + 1, sz, B.PRESSURE_PLATE);
      setB(sx + 3, sy - 1, sz, B.TNT);
      setB(sx + 3, sy + 2, sz - 2, B.COBWEB);
      placeChest(sx + 4, sy + 1, sz - 5, type); // Chest #1 at end of hazard corridor

      // Hidden Lever-Puzzle Room (West side: 3 Stone Levers on chiseled blocks + Carved Stone secret vault door!)
      for (let dz = -1; dz <= 1; dz++) {
        setB(sx - 5, sy + 2, sz + dz * 2, B.CARVED_STONE);
        setB(sx - 4, sy + 2, sz + dz * 2, B.LEVER);
      }
      // Secret vault wall at z = -3 (players toggle >= 2 levers to open B.CARVED_STONE secret door!)
      for (let dx = -5; dx <= -1; dx++) {
        for (let y = 1; y <= 4; y++) {
          const isSecretDoor = dx === -3 && (y === 1 || y === 2);
          setB(sx + dx, sy + y, sz - 3, isSecretDoor ? B.CARVED_STONE : B.MOSSY_BRICKS);
        }
      }
      // Secret Vault Treasure Chest #2 + Gold Block!
      setB(sx - 3, sy + 1, sz - 5, B.GOLD_BLOCK);
      placeChest(sx - 2, sy + 1, sz - 5, type);
      setB(sx - 3, sy + 3, sz - 5, B.LANTERN);
      setB(sx, sy + 4, sz + 4, B.LANTERN);
      return;
    }

    // =========================================================================
    // 6. SWAMP WITCH HUT (Elevated stilt hut over water, Witchwood Planks,
    //    Cauldron, Brewing Stand, Workbench, Chest!)
    // =========================================================================
    if (type === STRUCT_TYPE.WITCH_HUT) {
      const floorY = sy + 2;
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [-3, 5], [3, 5]]) {
        for (let y = sy - 5; y <= floorY; y++) setB(sx + px, y, sz + pz, B.SWAMP_LOG);
        fillFoundation(sx + px, sy - 5, sz + pz, B.SWAMP_LOG);
      }
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 5; dz++) {
          setB(sx + dx, floorY, sz + dz, B.WITCHWOOD_PLANKS);
          for (let y = 1; y <= 7; y++) setB(sx + dx, floorY + y, sz + dz, B.AIR);
        }
      }
      for (let step = 1; step <= 3; step++) {
        setB(sx, floorY - step, sz + 5 + step, B.WITCHWOOD_PLANKS);
        setB(sx - 1, floorY - step, sz + 5 + step, B.WITCHWOOD_PLANKS);
        fillFoundation(sx, floorY - step, sz + 5 + step, B.SWAMP_LOG);
        fillFoundation(sx - 1, floorY - step, sz + 5 + step, B.SWAMP_LOG);
      }
      for (let dx = -3; dx <= 3; dx++) {
        if (dx !== 0 && dx !== -1) setB(sx + dx, floorY + 1, sz + 5, B.OAK_FENCE);
      }
      setB(sx - 3, floorY + 1, sz + 4, B.OAK_FENCE);
      setB(sx + 3, floorY + 1, sz + 4, B.OAK_FENCE);

      for (let y = 1; y <= 4; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const onWall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
            if (!onWall) continue;
            if (dz === 3 && dx === 0 && (y === 1 || y === 2)) continue;
            if (!corner && y === 2 && (dx === 0 || dz === 0)) setB(sx + dx, floorY + y, sz + dz, B.GLASS);
            else if (corner) setB(sx + dx, floorY + y, sz + dz, B.SWAMP_LOG);
            else setB(sx + dx, floorY + y, sz + dz, y === 1 ? B.SWAMP_LOG : B.WITCHWOOD_PLANKS);
          }
        }
      }
      placeDoor2(sx, floorY + 1, sz + 3);
      setB(sx - 2, floorY + 2, sz + 4, B.TORCH_N);
      setB(sx + 2, floorY + 2, sz + 4, B.TORCH_N);
      setB(sx, floorY + 3, sz - 2, B.TORCH_N);

      for (let r = 0; r <= 4; r++) {
        const zOff = 4 - r;
        for (let dx = -4; dx <= 4; dx++) {
          setB(sx + dx, floorY + 4 + r, sz - zOff, B.ROOF_SHINGLES);
          setB(sx + dx, floorY + 4 + r, sz + zOff, B.ROOF_SHINGLES);
          if (Math.abs(dx) === 3 && r < 4) {
            for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) setB(sx + dx, floorY + 4 + r, sz + dz, B.SWAMP_LOG);
          }
        }
      }
      setB(sx - 2, floorY + 1, sz - 2, B.CAULDRON);
      setB(sx - 1, floorY + 1, sz - 2, B.BREWING_STAND);
      setB(sx + 2, floorY + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx + 2, floorY + 1, sz - 1, B.BOOKSHELF);
      setB(sx + 2, floorY + 2, sz - 1, B.BOOKSHELF);
      placeChest(sx - 2, floorY + 1, sz + 1, type);
      setB(sx, floorY + 4, sz, B.LANTERN);
      setB(sx + 2, floorY + 1, sz + 4, B.SWAMP_WART);
      setB(sx - 2, floorY + 1, sz + 4, B.RED_MUSHROOM);
      return;
    }

    // =========================================================================
    // 7. SNOWY ALPINE IGLOO (Bed, Furnace, Workbench + 50% hidden trapdoor
    //    under Red Carpet leading to secret underground Basement Lab!)
    // =========================================================================
    if (type === STRUCT_TYPE.IGLOO) {
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 4; dz++) {
          if (dz <= 3 && dx * dx + dz * dz > 13) continue;
          if (dz === 4 && Math.abs(dx) > 1) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.SNOW_BLOCK);
          setB(sx + dx, sy, sz + dz, B.SNOW_BLOCK);
          for (let y = 1; y <= 5; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      // Snow dome walls + ice windows
      for (let y = 1; y <= 4; y++) {
        const maxR2 = y <= 2 ? 12 : (y === 3 ? 9 : 4);
        const minR2 = y === 4 ? 0 : (y === 3 ? 4 : 6);
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const d2 = dx * dx + dz * dz;
            if (d2 <= maxR2 && d2 >= minR2) {
              if (dz === 3 && dx === 0 && y <= 2) continue;
              const isWin = y === 2 && dz === 0 && Math.abs(dx) === 3;
              setB(sx + dx, sy + y, sz + dz, isWin ? B.ICE : B.SNOW_BLOCK);
            }
          }
        }
      }
      // Entrance tunnel (+Z)
      for (let y = 1; y <= 2; y++) {
        setB(sx - 1, sy + y, sz + 4, B.SNOW_BLOCK);
        setB(sx + 1, sy + y, sz + 4, B.SNOW_BLOCK);
      }
      setB(sx - 1, sy + 3, sz + 4, B.SNOW_BLOCK);
      setB(sx, sy + 3, sz + 4, B.SNOW_BLOCK);
      setB(sx + 1, sy + 3, sz + 4, B.SNOW_BLOCK);

      // Cozy Igloo Interior
      setB(sx - 2, sy + 1, sz - 1, B.BED_HEAD);
      setB(sx - 2, sy + 1, sz, B.BED_FOOT);
      setB(sx + 2, sy + 1, sz - 1, B.FURNACE_LIT);
      setB(sx + 2, sy + 1, sz, B.CRAFTING_TABLE);
      setB(sx, sy + 1, sz - 2, B.TORCH);
      // Red carpet across center floor
      for (let dz = -1; dz <= 2; dz++) setB(sx, sy + 1, sz + dz, B.CARPET_RED);

      // 50% Chance of Secret Basement Laboratory under the carpet!
      if (st.hasBasement) {
        const labY = Math.max(6, sy - 11);
        setB(sx, sy, sz, B.TRAPDOOR); // Hidden directly under center Red Carpet!
        for (let y = labY + 3; y < sy; y++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx === 0 && dz === 0) setB(sx, y, sz, B.LADDER);
              else setB(sx + dx, y, sz + dz, ((dx + dz + y) % 4 === 0) ? B.MOSSY_BRICKS : B.STONE_BRICKS);
            }
          }
        }
        // Basement Lab Chamber (7x7)
        for (let y = labY - 1; y <= labY + 4; y++) {
          for (let dx = -3; dx <= 3; dx++) {
            for (let dz = -3; dz <= 3; dz++) {
              const shell = y === labY - 1 || y === labY + 4 || Math.abs(dx) === 3 || Math.abs(dz) === 3;
              if (shell && !(y === labY + 4 && dx === 0 && dz === 0)) {
                setB(sx + dx, y, sz + dz, ((dx + dz + y) % 5 === 0) ? B.MOSSY_BRICKS : B.STONE_BRICKS);
              } else if (dx === 0 && dz === 0) {
                setB(sx, y, sz, B.LADDER);
              } else {
                setB(sx + dx, y, sz + dz, B.AIR);
              }
            }
          }
        }
        setB(sx - 2, labY, sz - 2, B.BREWING_STAND);
        setB(sx - 1, labY, sz - 2, B.CAULDRON);
        placeChest(sx + 2, labY, sz - 2, type);
        setB(sx, labY + 3, sz - 2, B.LANTERN);
        // Iron-bar alchemy observation cell on +Z side
        for (let dx = -2; dx <= 2; dx++) {
          if (dx !== 0) {
            setB(sx + dx, labY, sz + 1, B.IRON_BARS);
            setB(sx + dx, labY + 1, sz + 1, B.IRON_BARS);
          }
        }
        setB(sx + 2, labY, sz + 2, B.BOOKSHELF);
        setB(sx - 2, labY, sz + 2, B.CRAFTING_TABLE);
      } else {
        placeChest(sx + 1, sy + 1, sz - 2, type);
      }
      return;
    }

    // =========================================================================
    // 8. BADLANDS SURFACE MINESHAFT (Dark-wood surface rails, rich Gold Ore
    //    veins, timber trestle bridge + dramatic layered Terracotta Spires!)
    // =========================================================================
    if (type === STRUCT_TYPE.BADLANDS_MINE) {
      // Dramatic Layered Terracotta Spires flanking the mine!
      for (const [ox, oz, spireH, rad] of [[-12, -10, 15, 4], [13, -8, 13, 3], [-10, 12, 11, 3], [11, 11, 16, 4]]) {
        const spx = sx + ox, spz = sz + oz, spy = sampleY(spx, spz);
        for (let y = 0; y <= spireH; y++) {
          const r = Math.max(1, rad - Math.floor(y / 5));
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (dx * dx + dz * dz <= r * r + 1) {
                if (y === 0) fillFoundation(spx + dx, spy, spz + dz, B.TERRACOTTA);
                const band = y % 4 === 0 ? B.RED_SAND : (y % 4 === 2 ? B.SANDSTONE : B.TERRACOTTA);
                setB(spx + dx, spy + y, spz + dz, band);
              }
            }
          }
        }
      }
      // Surface dark-wood rail gantry & open-air gold mining track (East-West & North-South T-track!)
      for (let d = -14; d <= 14; d++) {
        for (let w = -1; w <= 1; w++) {
          const wx = sx + d, wz = sz + w;
          fillFoundation(wx, sy, wz, B.SPRUCE_LOG);
          setB(wx, sy, wz, B.SPRUCE_PLANKS);
          for (let y = 1; y <= 4; y++) setB(wx, sy + y, wz, B.AIR);
        }
        if (Math.abs(d) % 3 !== 2) setB(sx + d, sy + 1, sz, B.RAIL);
        if (Math.abs(d) % 5 === 0) {
          for (let y = 1; y <= 3; y++) {
            setB(sx + d, sy + y, sz - 2, B.SPRUCE_LOG);
            setB(sx + d, sy + y, sz + 2, B.SPRUCE_LOG);
          }
          for (let w = -2; w <= 2; w++) setB(sx + d, sy + 4, sz + w, B.SPRUCE_PLANKS);
          setB(sx + d, sy + 3, sz, B.LANTERN);
        }
        // Rich surface Gold Ore veins embedded along track cuts!
        if (Math.abs(d) % 2 === 0) {
          setB(sx + d, sy, sz - 2, (Math.abs(d) % 4 === 0) ? B.GOLD_ORE : B.TERRACOTTA);
          setB(sx + d, sy + 1, sz + 2, (Math.abs(d) % 6 === 0) ? B.GOLD_ORE : B.TERRACOTTA);
        }
      }
      // Side ore spur heading North into gold deposit + cobwebs + supply chests!
      for (let dz = -10; dz <= -2; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          fillFoundation(sx + dx, sy, sz + dz, B.SPRUCE_LOG);
          setB(sx + dx, sy, sz + dz, B.SPRUCE_PLANKS);
          for (let y = 1; y <= 3; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
        setB(sx, sy + 1, sz + dz, B.RAIL);
      }
      for (let dx = -2; dx <= 2; dx++) {
        setB(sx + dx, sy + 1, sz - 11, B.GOLD_ORE);
        setB(sx + dx, sy + 2, sz - 11, B.GOLD_ORE);
      }
      setB(sx - 2, sy + 1, sz - 1, B.CRAFTING_TABLE);
      setB(sx - 2, sy + 1, sz + 1, B.FURNACE_LIT);
      placeChest(sx + 2, sy + 1, sz - 1, type);
      placeChest(sx - 1, sy + 1, sz - 9, type);
      setB(sx + 1, sy + 2, sz - 6, B.COBWEB);
      return;
    }

    // =========================================================================
    // 9. COMPACT WOODLAND MANSION (2-story dark-timber & cobble manor with
    //    carpeted Grand Hall, Library, Staircase & Rare Loot!)
    // =========================================================================
    if (type === STRUCT_TYPE.WOODLAND_MANSION) {
      const W = 9, D = 7, H = 9;
      for (let dx = -W - 1; dx <= W + 1; dx++) {
        for (let dz = -D - 1; dz <= D + 1; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, (Math.abs(dx) <= W && Math.abs(dz) <= D) ? B.SPRUCE_PLANKS : B.COBBLESTONE);
          for (let y = 1; y <= H + 6; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      // Exterior 2-story walls
      for (let y = 1; y <= H; y++) {
        for (let dx = -W; dx <= W; dx++) {
          for (let dz = -D; dz <= D; dz++) {
            const onWall = Math.abs(dx) === W || Math.abs(dz) === D;
            const pillar = (Math.abs(dx) === W || dx === 0 || Math.abs(dx) === 4) && (Math.abs(dz) === D || dz === 0);
            if (!onWall) continue;
            if (dz === D && Math.abs(dx) <= 1 && y <= 3) continue; // Grand front entrance
            const isWin = (y === 2 || y === 3 || y === 6 || y === 7) && !pillar && (Math.abs(dx) % 4 === 2 || Math.abs(dz) === 3);
            if (isWin) setB(sx + dx, sy + y, sz + dz, B.GLASS);
            else if (pillar) setB(sx + dx, sy + y, sz + dz, B.SPRUCE_LOG);
            else setB(sx + dx, sy + y, sz + dz, (y === 1 || y === 5) ? B.COBBLESTONE : B.WITCHWOOD_PLANKS);
          }
        }
      }
      // Front double doors + grand portico
      placeDoor2(sx - 1, sy + 1, sz + D);
      placeDoor2(sx + 1, sy + 1, sz + D);
      setB(sx - 2, sy + 3, sz + D + 1, B.LANTERN);
      setB(sx + 2, sy + 3, sz + D + 1, B.LANTERN);

      // Second floor deck (leave central hall atrium open)
      for (let dx = -W + 1; dx <= W - 1; dx++) {
        for (let dz = -D + 1; dz <= D - 1; dz++) {
          if (Math.abs(dx) <= 2 && dz >= -2 && dz <= 4) continue; // double-height grand hall!
          setB(sx + dx, sy + 5, sz + dz, B.BIRCH_PLANKS);
        }
      }
      // Interior dividing walls (West Library, East Dining/Armory)
      for (let dz = -D + 1; dz <= D - 1; dz++) {
        if (Math.abs(dz) <= 1) continue;
        for (let y = 1; y <= 4; y++) {
          setB(sx - 4, sy + y, sz + dz, B.SPRUCE_PLANKS);
          setB(sx + 4, sy + y, sz + dz, B.SPRUCE_PLANKS);
        }
      }
      // Red Carpet Grand Hall runner + Staircase to 2nd Floor!
      for (let dz = -D + 2; dz <= D - 1; dz++) {
        setB(sx, sy + 1, sz + dz, B.CARPET_RED);
      }
      for (let step = 0; step < 5; step++) {
        setB(sx - 1, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
        setB(sx, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
        setB(sx + 1, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
      }
      // West Wing: Double-Height Scholar Library
      for (let dz = -D + 1; dz <= D - 1; dz++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx - W + 1, sy + y, sz + dz, B.BOOKSHELF);
        }
      }
      placeChest(sx - W + 2, sy + 1, sz, type);
      // East Wing: Trophy & Vault Room + 2nd Floor Master Suite
      setB(sx + W - 1, sy + 1, sz - 2, B.GOLD_BLOCK);
      setB(sx + W - 1, sy + 1, sz + 2, B.CRAFTING_TABLE);
      setB(sx + W - 1, sy + 1, sz, B.FURNACE_LIT);
      placeChest(sx + W - 2, sy + 1, sz - 4, type);
      setB(sx + W - 2, sy + 6, sz - 2, B.BED_HEAD);
      setB(sx + W - 2, sy + 6, sz - 1, B.BED_FOOT);
      placeChest(sx - W + 2, sy + 6, sz - 4, type);

      // Steep Dark Pitched Manor Roof + Chandeliers
      for (let r = 0; r <= D + 1; r++) {
        const zOff = D + 1 - r;
        for (let dx = -W - 1; dx <= W + 1; dx++) {
          setB(sx + dx, sy + H + r, sz - zOff, B.ROOF_SHINGLES);
          setB(sx + dx, sy + H + r, sz + zOff, B.ROOF_SHINGLES);
          if (Math.abs(dx) === W && r <= D) {
            for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) setB(sx + dx, sy + H + r, sz + dz, B.SPRUCE_PLANKS);
          }
        }
      }
      setB(sx, sy + H - 1, sz + 1, B.LANTERN);
      setB(sx - 6, sy + 4, sz, B.LANTERN);
      setB(sx + 6, sy + 4, sz, B.LANTERN);
      return;
    }

    // =========================================================================
    // 10. TRAIL RUINS (Partially buried terracotta/brick/gravel ruins with
    //     protruding spire & buried treasure chests!)
    // =========================================================================
    if (type === STRUCT_TYPE.TRAIL_RUINS) {
      // Protruding weathered terracotta & brick spire above ground
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.TERRACOTTA);
          for (let y = 0; y <= 5; y++) {
            const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            if (edge && (y <= 3 || ((dx + dz) & 1) === 0)) {
              setB(sx + dx, sy + y, sz + dz, y % 2 === 0 ? B.TERRACOTTA : B.BRICKS);
            } else if (y === 0) {
              setB(sx + dx, sy, sz + dz, B.GRAVEL);
            }
          }
        }
      }
      // Partially buried subterranean ancient street & chambers (y = sy - 5 .. sy - 1)
      const by = Math.max(6, sy - 5);
      for (let dx = -7; dx <= 7; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          setB(sx + dx, by, sz + dz, ((dx + dz) & 1) === 0 ? B.STONE_BRICKS : B.TERRACOTTA);
          const wall = Math.abs(dx) === 7 || Math.abs(dz) === 4;
          for (let y = 1; y <= 3; y++) {
            if (wall) {
              setB(sx + dx, by + y, sz + dz, (dx + dz + y) % 3 === 0 ? B.BRICKS : B.TERRACOTTA);
            } else {
              // Half filled with archeology gravel & mud!
              setB(sx + dx, by + y, sz + dz, (y === 1 && ((dx * 3 + dz) & 3) === 0) ? B.GRAVEL : B.AIR);
            }
          }
        }
      }
      setB(sx, by + 1, sz, B.CARVED_STONE);
      setB(sx, by + 2, sz, B.LANTERN);
      placeChest(sx - 5, by + 1, sz - 2, type);
      placeChest(sx + 5, by + 1, sz + 2, type);
      return;
    }

    // =========================================================================
    // 11. CHERRY HILLTOP SHRINE / OUTPOST (Cherry Planks, Sakura Logs, Red Roof,
    //     Bee Nests & carpets of Pink Petals!)
    // =========================================================================
    if (type === STRUCT_TYPE.PAGODA) {
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -6; dz <= 6; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.STONE_BRICKS);
          const inDeck = Math.abs(dx) <= 4 && Math.abs(dz) <= 4;
          setB(sx + dx, sy, sz + dz, inDeck ? B.CHERRY_PLANKS : B.MARBLE);
          for (let y = 1; y <= 14; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
          if (!inDeck && ((dx + dz) & 1) === 0) setB(sx + dx, sy + 1, sz + dz, B.PINK_PETALS);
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
      for (let y = 14; y <= 16; y++) setB(sx, sy + y, sz, B.GOLD_BLOCK);
      setB(sx, sy + 17, sz, B.GLOWSTONE);
      // Hanging Bee Nests beneath the Cherry Shrine eaves!
      setB(sx - 4, sy + 3, sz - 3, B.BEE_NEST);
      setB(sx + 4, sy + 3, sz + 3, B.BEE_NEST);
      setB(sx, sy + 1, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 2, sz, B.LANTERN);
      placeChest(sx + 2, sy + 1, sz, type);
      return;
    }

    // =========================================================================
    // 12. UNDERWATER OCEAN MONUMENT (Stepped Prismarine & Sea Lantern Pyramid,
    //     Colonnade, Sponge Room & Gold Block Treasure Core!)
    // =========================================================================
    if (type === STRUCT_TYPE.OCEAN_MONUMENT) {
      const baseR = 11;
      for (let step = 0; step <= 8; step++) {
        const r = baseR - step;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const onEdge = Math.abs(dx) === r || Math.abs(dz) === r;
            if (step === 0) {
              fillFoundation(sx + dx, sy, sz + dz, B.PRISMARINE);
              setB(sx + dx, sy, sz + dz, B.PRISMARINE);
            } else if (onEdge || step === 8) {
              const isLight = (Math.abs(dx) === r && Math.abs(dz) === r) || (step === 8 && dx === 0 && dz === 0);
              setB(sx + dx, sy + step, sz + dz, isLight ? B.SEA_LANTERN : B.PRISMARINE);
            } else {
              setB(sx + dx, sy + step, sz + dz, B.WATER);
            }
          }
        }
      }
      // Entrance archway (+Z)
      for (let dz = 7; dz <= baseR + 1; dz++) {
        for (let y = 1; y <= 3; y++) {
          for (let dx = -1; dx <= 1; dx++) setB(sx + dx, sy + y, sz + dz, B.WATER);
        }
      }
      // Central Gold-Block Treasure Core + Sponge Vault + 2 Chests!
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          setB(sx + dx, sy + 1, sz + dz, B.GOLD_BLOCK);
          setB(sx + dx, sy + 2, sz + dz, (dx === 0 && dz === 0) ? B.SEA_LANTERN : B.PRISMARINE);
        }
      }
      for (let dx = -5; dx <= -3; dx++) setB(sx + dx, sy + 1, sz - 4, B.SPONGE);
      placeChest(sx + 4, sy + 1, sz - 4, type);
      placeChest(sx - 4, sy + 1, sz + 4, type);
      return;
    }

    // =========================================================================
    // 13. SHIPWRECK (Upright or Tilted hull, mast, bowsprit, cabin, 1-3 chests!)
    // =========================================================================
    if (type === STRUCT_TYPE.SHIPWRECK) {
      const tilted = Boolean(st.tilted);
      const hullPlanks = st.biomeId === BIOME.ALPINE ? B.SPRUCE_PLANKS : (st.biomeId === BIOME.LAGOON ? B.JUNGLE_PLANKS : B.OAK_PLANKS);
      const trimLog = st.biomeId === BIOME.ALPINE ? B.SPRUCE_LOG : B.OAK_LOG;
      const chestCount = st.chestCount || 2;

      for (let dz = -7; dz <= 7; dz++) {
        const halfW = Math.abs(dz) >= 6 ? 1 : (Math.abs(dz) >= 4 ? 2 : 3);
        for (let dx = -halfW; dx <= halfW; dx++) {
          const tiltY = tilted ? Math.round((dx + halfW) * 0.45) : 0;
          const by = sy + tiltY;
          fillFoundation(sx + dx, by, sz + dz, hullPlanks);
          setB(sx + dx, by, sz + dz, hullPlanks);
          const sideWall = Math.abs(dx) === halfW || Math.abs(dz) === 7;
          for (let y = 1; y <= 3; y++) {
            if (sideWall && (y <= 2 || dz <= -3)) {
              setB(sx + dx, by + y, sz + dz, y === 2 ? trimLog : hullPlanks);
            } else {
              setB(sx + dx, by + y, sz + dz, by + y <= SEA_LEVEL ? B.WATER : B.AIR);
            }
          }
          // Captain's stern cabin roof (z = -7..-3)
          if (dz <= -3 && Math.abs(dx) <= halfW) {
            setB(sx + dx, by + 4, sz + dz, hullPlanks);
          }
        }
      }
      // Bowsprit (+Z) & Central Mast
      for (let k = 1; k <= 3; k++) setB(sx, sy + 2 + k, sz + 7 + k, trimLog);
      for (let y = 1; y <= 9; y++) {
        const mx = tilted ? Math.round(y * 0.35) : 0;
        setB(sx + mx, sy + y, sz + 1, trimLog);
        if (y === 6) {
          for (let wx = -2; wx <= 2; wx++) setB(sx + mx + wx, sy + y, sz + 1, B.WOOL_WHITE);
        }
      }
      // 1-3 Shipwreck Treasure Chests (Captain's Cabin, Hold, Bow)
      placeChest(sx, sy + 1, sz - 5, type);
      if (chestCount >= 2) placeChest(sx - 1, sy + 1, sz + 2, type);
      if (chestCount >= 3) placeChest(sx + 1, sy + 1, sz - 1, type);
      return;
    }

    // =========================================================================
    // 14. OCEAN RUINS (Weathered stone-brick/prismarine/magma ruin cluster)
    // =========================================================================
    if (type === STRUCT_TYPE.SUNKEN_RUIN) {
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.STONE_BRICKS);
          setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? B.MOSSY_BRICKS : B.PRISMARINE);
        }
      }
      for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, -4]]) {
        const h = 3 + ((Math.abs(px + pz)) % 3);
        for (let y = 1; y <= h; y++) setB(sx + px, sy + y, sz + pz, y === h ? B.SEA_LANTERN : B.MOSSY_BRICKS);
      }
      setB(sx - 2, sy + 1, sz, B.MAGMA);
      setB(sx + 2, sy + 1, sz, B.GOLD_BLOCK);
      placeChest(sx, sy + 1, sz, type);
      return;
    }

    // =========================================================================
    // 15. RUINED PORTAL (Broken Obsidian frame, Netherrack/Magma patch,
    //     Gold Block & Loot Chest!)
    // =========================================================================
    if (type === STRUCT_TYPE.RUINED_PORTAL) {
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (dx * dx + dz * dz > 24) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.NETHERRACK);
          const h = hashCoords(this.seed, sx + dx, sz + dz, 881);
          setB(sx + dx, sy, sz + dz, h > 0.78 ? B.MAGMA : (h > 0.30 ? B.NETHERRACK : B.STONE_BRICKS));
          for (let y = 1; y <= 8; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      // Broken Obsidian Portal Arch (4 wide x 5 tall with missing top-right pieces!)
      for (let dx = -2; dx <= 2; dx++) setB(sx + dx, sy + 1, sz, B.OBSIDIAN);
      for (let y = 2; y <= 6; y++) setB(sx - 2, sy + y, sz, B.OBSIDIAN);
      for (let y = 2; y <= 4; y++) setB(sx + 2, sy + y, sz, B.OBSIDIAN);
      setB(sx - 1, sy + 6, sz, B.OBSIDIAN);
      setB(sx, sy + 6, sz, B.OBSIDIAN);
      // Iconic Gold Block & Chest beside the Ruined Portal!
      setB(sx - 1, sy + 7, sz, B.GOLD_BLOCK);
      setB(sx + 2, sy + 1, sz + 2, B.NETHER_BRICK);
      placeChest(sx + 2, sy + 1, sz - 2, type);
      return;
    }

    // =========================================================================
    // 16. UNDERGROUND MONSTER DUNGEON (5x5 to 7x7 Mossy Chamber, Central Spawner
    //     & 2 Loot Chests!)
    // =========================================================================
    if (type === STRUCT_TYPE.DUNGEON) {
      const rxH = ((Math.abs(st.rx + st.rz) & 1) === 0) ? 3 : 2; // 5x5 or 7x7!
      const rzH = ((Math.abs(st.rx * 3 + st.rz) & 1) === 0) ? 3 : 2;
      for (let y = -1; y <= 4; y++) {
        for (let dx = -rxH; dx <= rxH; dx++) {
          for (let dz = -rzH; dz <= rzH; dz++) {
            const shell = y === -1 || y === 4 || Math.abs(dx) === rxH || Math.abs(dz) === rzH;
            if (shell) {
              const moss = hashCoords(this.seed, sx + dx + y, sz + dz, 843) > 0.42;
              setB(sx + dx, sy + y, sz + dz, moss ? B.MOSS_STONE : B.COBBLESTONE);
            } else {
              setB(sx + dx, sy + y, sz + dz, B.AIR);
            }
          }
        }
      }
      setB(sx, sy, sz, B.SPAWNER);
      setB(sx - rxH + 1, sy + 2, sz - rzH + 1, B.COBWEB);
      setB(sx + rxH - 1, sy + 2, sz + rzH - 1, B.COBWEB);
      placeChest(sx - rxH + 1, sy, sz, type);
      placeChest(sx, sy, sz - rzH + 1, type);
      return;
    }

    // =========================================================================
    // 17. BRANCHING MINESHAFTS (Seed-based varied corridors, T-junctions,
    //     4-way crossings, multi-level vertical shafts, cave-ins, broken rails,
    //     cobwebs, ore vaults & guaranteed Exclusive Enchanted Book Library!)
    // =========================================================================
    if (type === STRUCT_TYPE.MINESHAFT || type === STRUCT_TYPE.SURFACE_MINE) {
      const layout = this._planMineshaftLayout(st);
      const baseY = layout.upperY;
      const orePalette = [
        B.COAL_ORE, B.IRON_ORE, B.IRON_ORE, B.LAPIS_ORE, B.REDSTONE_ORE,
        B.GOLD_ORE, B.EMERALD_ORE, B.DIAMOND_ORE, B.AMETHYST_ORE,
      ];

      // 1. Surface Minehead Gantry + Supply Station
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
          if (Math.abs(dx) === 3 || Math.abs(dz) === 3) setB(sx + dx, sy + 6, sz + dz, B.ROOF_SHINGLES);
          else setB(sx + dx, sy + 6, sz + dz, B.OAK_PLANKS);
        }
      }
      setB(sx - 2, sy + 1, sz - 2, B.CRAFTING_TABLE);
      setB(sx - 1, sy + 1, sz - 2, B.FURNACE_LIT);
      placeChest(sx + 2, sy + 1, sz - 2, type);
      setB(sx - 3, sy + 3, sz + 4, B.TORCH_N);
      setB(sx + 3, sy + 3, sz + 4, B.TORCH_N);
      setB(sx, sy + 5, sz, B.LANTERN);

      // 2. Main Vertical Timber-Lined Ladder Shaft from Surface to Upper Hub
      for (let y = baseY; y <= sy; y++) {
        for (let dx = -1; dx <= 2; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const isShaft = (dx === 0 || dx === 1) && dz === 0;
            if (isShaft) setB(sx + dx, y, sz + dz, B.AIR);
            else if (y > baseY + 3 && y < sy) {
              const corner = (dx === -1 || dx === 2) && (dz === -1 || dz === 1);
              setB(sx + dx, y, sz + dz, corner ? B.OAK_LOG : B.COBBLESTONE);
            }
          }
        }
        setB(sx, y, sz - 1, B.OAK_LOG);
        setB(sx, y, sz, B.LADDER);
        if ((y - baseY) % 5 === 2 && y < sy - 1) setB(sx + 1, y, sz, B.TORCH_E);
      }

      // 3. Central Underground Mining Hub
      for (let y = baseY - 1; y <= baseY + 4; y++) {
        for (let dx = -4; dx <= 4; dx++) {
          for (let dz = -4; dz <= 4; dz++) {
            const onWall = Math.abs(dx) === 4 || Math.abs(dz) === 4;
            if (y === baseY - 1) setB(sx + dx, y, sz + dz, (Math.abs(dx) <= 2 && Math.abs(dz) <= 2) ? B.OAK_PLANKS : B.COBBLESTONE);
            else if (y === baseY + 4) {
              if ((dx === 0 || dx === 1) && dz === 0) continue;
              setB(sx + dx, y, sz + dz, (dx === 0 || dz === 0) ? B.OAK_LOG : B.STONE);
            } else if (onWall) {
              const inDoor = (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) && y >= baseY && y <= baseY + 2;
              if (inDoor) setB(sx + dx, y, sz + dz, B.AIR);
              else setB(sx + dx, y, sz + dz, (Math.abs(dx) === 4 && Math.abs(dz) === 4) ? B.OAK_LOG : B.STONE);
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
      setB(sx + 3, baseY + 3, sz + 3, B.LANTERN);

      // 4. Carve All Seed-Generated Branching Corridor Segments (Broken Rails, Timber Supports, Cave-ins, Cobwebs!)
      for (const seg of layout.segments) {
        const px = -seg.dz, pz = seg.dx;
        const torchB = seg.dx !== 0 ? B.TORCH_S : B.TORCH_E;
        for (let step = 0; step <= seg.len; step++) {
          const cx = seg.x0 + seg.dx * step;
          const cz = seg.z0 + seg.dz * step;
          for (let side = -2; side <= 2; side++) {
            const tx = cx + px * side;
            const tz = cz + pz * side;
            if (Math.abs(side) === 2) {
              for (let y = seg.y; y <= seg.y + 2; y++) {
                const h = hashCoords(this.seed, tx + y * 7, tz - y * 3, 911 + seg.webSeed);
                if (h > 0.77) setB(tx, y, tz, orePalette[((h * 97) | 0) % orePalette.length]);
              }
            } else {
              setB(tx, seg.y - 1, tz, (side === 0 || step % 2 === 0) ? B.OAK_PLANKS : B.COBBLESTONE);
              setB(tx, seg.y, tz, B.AIR);
              setB(tx, seg.y + 1, tz, B.AIR);
              setB(tx, seg.y + 2, tz, B.AIR);
            }
          }
          // Broken rails (skip occasional ties for authentic abandoned feel!)
          const railSkip = seg.brokenRails && ((step + seg.webSeed) % 5 === 3);
          if (!railSkip && step < seg.len) setB(cx, seg.y, cz, B.RAIL);

          // Timber arch frames & lanterns
          if (step % 4 === 2 && step < seg.len) {
            setB(cx - px, seg.y, cz - pz, B.OAK_FENCE);
            setB(cx - px, seg.y + 1, cz - pz, B.OAK_FENCE);
            setB(cx + px, seg.y, cz + pz, B.OAK_FENCE);
            setB(cx + px, seg.y + 1, cz + pz, B.OAK_FENCE);
            setB(cx - px, seg.y + 2, cz - pz, B.OAK_PLANKS);
            setB(cx, seg.y + 2, cz, B.OAK_PLANKS);
            setB(cx + px, seg.y + 2, cz + pz, B.OAK_PLANKS);
            if (step % 8 === 2) setB(cx, seg.y + 1, cz, B.LANTERN);
          } else if (step % 8 === 6 && step < seg.len) {
            setB(cx + px, seg.y + 1, cz + pz, torchB);
          }

          // Cobwebs in ceiling corners
          if (step % 3 === 1 && step >= 2) {
            const sideSign = ((step + seg.webSeed) & 1) ? 1 : -1;
            setB(cx + px * sideSign, seg.y + 2, cz + pz * sideSign, B.COBWEB);
          }

          // Natural cave-in rubble pile (gravel + cobble partially choking corridor!)
          if (step === seg.caveInAt) {
            setB(cx + px, seg.y, cz + pz, B.GRAVEL);
            setB(cx + px, seg.y + 1, cz + pz, B.GRAVEL);
            setB(cx, seg.y, cz, B.COBBLESTONE);
            setB(cx - px, seg.y + 2, cz - pz, B.COBWEB);
          }
        }
      }

      // 5. Enlarged Timber-Framed T-Junctions & 4-Way Crossings
      for (const jc of layout.junctions) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            setB(jc.x + dx, jc.y - 1, jc.z + dz, B.OAK_PLANKS);
            setB(jc.x + dx, jc.y + 3, jc.z + dz, (Math.abs(dx) === 2 || Math.abs(dz) === 2) ? B.OAK_LOG : B.OAK_PLANKS);
            for (let y = jc.y; y <= jc.y + 2; y++) {
              const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
              setB(jc.x + dx, y, jc.z + dz, corner ? B.OAK_LOG : B.AIR);
            }
          }
        }
        setB(jc.x, jc.y + 2, jc.z, B.LANTERN);
        setB(jc.x - 1, jc.y + 2, jc.z - 1, B.COBWEB);
      }

      // 6. Multi-Level Vertical Ladder Shafts Connecting Upper & Lower Levels!
      for (const sh of layout.shafts) {
        for (let y = sh.yBot - 1; y <= sh.yTop + 3; y++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (y === sh.yBot - 1) setB(sh.x + dx, y, sh.z + dz, B.OAK_PLANKS);
              else if (dx === 0 && dz === 0) setB(sh.x, y, sh.z, B.LADDER);
              else if (dx === 0 && dz === -1) setB(sh.x, y, sh.z - 1, B.OAK_LOG);
              else if (Math.abs(dx) === 1 && Math.abs(dz) === 1) setB(sh.x + dx, y, sh.z + dz, B.OAK_LOG);
              else setB(sh.x + dx, y, sh.z + dz, B.AIR);
            }
          }
        }
        setB(sh.x + 1, sh.yBot + 2, sh.z, B.LANTERN);
      }

      // 7. Terminal Chambers (Guaranteed Exclusive Mineshaft Library, Treasure Vaults, Ore Vaults, Spawners!)
      for (const rm of layout.rooms) {
        const ex = rm.x, ez = rm.z, ry = rm.y;
        if (rm.kind === 'library') {
          // AUTHENTIC COBWEBBED MINESHAFT LIBRARY (EXCLUSIVE SOURCE OF ALL 13 ENCHANTED BOOKS!)
          for (let ox = -4; ox <= 4; ox++) {
            for (let oz = -4; oz <= 4; oz++) {
              const bx = ex + ox, bz = ez + oz;
              const shell = Math.abs(ox) === 4 || Math.abs(oz) === 4;
              const isDoor = (ox === -rm.dx * 4 && Math.abs(oz) <= 1) || (oz === -rm.dz * 4 && Math.abs(ox) <= 1);
              setB(bx, ry - 1, bz, shell ? B.STONE_BRICKS : B.OAK_PLANKS);
              setB(bx, ry + 5, bz, (ox === 0 || oz === 0) ? B.OAK_LOG : B.STONE_BRICKS);
              for (let y = ry; y <= ry + 4; y++) {
                if (isDoor && y <= ry + 2) setB(bx, y, bz, B.AIR);
                else if (shell) setB(bx, y, bz, (Math.abs(ox) === 4 && Math.abs(oz) === 4) ? B.OAK_LOG : B.STONE_BRICKS);
                else setB(bx, y, bz, B.AIR);
              }
            }
          }
          // Floor-to-ceiling Bookshelves along inner perimeter + upper gallery + cobwebs!
          for (let d = -3; d <= 3; d++) {
            for (let y = ry; y <= ry + 3; y++) {
              if (Math.abs(d) >= 2 || (rm.dz === 0)) {
                setB(ex + d, y, ez - 3, B.BOOKSHELF);
                setB(ex + d, y, ez + 3, B.BOOKSHELF);
              }
            }
          }
          for (let y = ry; y <= ry + 2; y++) {
            setB(ex - 1, y, ez - 1, B.BOOKSHELF);
            setB(ex + 1, y, ez + 1, B.BOOKSHELF);
          }
          for (let ox = -2; ox <= 2; ox++) {
            setB(ex + ox, ry + 2, ez - 2, B.OAK_PLANKS);
            setB(ex + ox, ry + 3, ez - 2, B.OAK_FENCE);
          }
          for (let y = ry; y <= ry + 2; y++) setB(ex + 2, y, ez - 2, B.LADDER);
          setB(ex, ry + 4, ez, B.OAK_FENCE);
          setB(ex, ry + 3, ez, B.LANTERN);
          for (const [cxw, czw] of [[-3, -2], [3, -2], [-3, 2], [3, 2], [0, -3], [0, 3]]) {
            setB(ex + cxw, ry + 4, ez + czw, B.COBWEB);
          }
          // TWO Exclusive Mineshaft Library Treasure Chests!
          placeChest(ex, ry, ez, STRUCT_TYPE.MINESHAFT_LIBRARY);
          placeChest(ex - 1, ry + 3, ez - 2, STRUCT_TYPE.MINESHAFT_LIBRARY);
        } else if (rm.kind === 'spawner') {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              const wall = Math.abs(ox) === 2 || Math.abs(oz) === 2;
              setB(ex + ox, ry - 1, ez + oz, ((ox + oz) & 1) === 0 ? B.MOSS_STONE : B.COBBLESTONE);
              for (let y = ry; y <= ry + 3; y++) {
                const isDoor = (ox === -rm.dx * 2 && oz === 0) || (oz === -rm.dz * 2 && ox === 0);
                setB(ex + ox, y, ez + oz, (wall && !isDoor) ? B.MOSS_STONE : B.AIR);
              }
            }
          }
          setB(ex, ry, ez, B.SPAWNER);
          setB(ex - 1, ry + 2, ez - 1, B.COBWEB);
          setB(ex + 1, ry + 2, ez + 1, B.COBWEB);
          placeChest(ex + rm.dx, ry, ez + rm.dz, type);
          setB(ex, ry + 3, ez, B.LANTERN);
        } else if (rm.kind === 'oreVault') {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              setB(ex + ox, ry - 1, ez + oz, B.COBBLESTONE);
              for (let y = ry; y <= ry + 2; y++) setB(ex + ox, y, ez + oz, B.AIR);
            }
          }
          setB(ex + rm.dx * 2, ry, ez + rm.dz * 2, B.DIAMOND_ORE);
          setB(ex + rm.dx * 2, ry + 1, ez + rm.dz * 2, B.EMERALD_ORE);
          setB(ex - rm.dz, ry, ez + rm.dx, B.GOLD_ORE);
          setB(ex + rm.dz, ry, ez - rm.dx, B.REDSTONE_ORE);
          placeChest(ex, ry, ez, type);
          setB(ex, ry + 2, ez, B.LANTERN);
        } else {
          // Rare Treasure Supply Room
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              setB(ex + ox, ry - 1, ez + oz, B.OAK_PLANKS);
              for (let y = ry; y <= ry + 2; y++) setB(ex + ox, y, ez + oz, B.AIR);
            }
          }
          placeChest(ex, ry, ez, type);
          setB(ex - 1, ry, ez - 1, B.CRAFTING_TABLE);
          setB(ex + 1, ry, ez + 1, B.FURNACE);
          setB(ex, ry + 2, ez, B.LANTERN);
        }
      }
      return;
    }

    // Legacy fallback landmarks (WATCHTOWER, CABIN, WAYSTONE, BRIDGE, CRYSTAL_VAULT)
    if (type === STRUCT_TYPE.WAYSTONE) {
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (dx * dx + dz * dz <= 26) {
            fillFoundation(sx + dx, sy, sz + dz, B.MOSSY_BRICKS);
            setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? B.STONE_BRICKS : B.MOSSY_BRICKS);
          }
        }
      }
      for (const [ax, az] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) {
        for (let y = 1; y <= 5; y++) setB(sx + ax, sy + y, sz + az, y === 3 ? B.CARVED_STONE : B.MOSSY_BRICKS);
        setB(sx + ax, sy + 6, sz + az, B.LANTERN);
      }
      setB(sx, sy + 1, sz, B.CARVED_STONE);
      setB(sx, sy + 2, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 3, sz, B.SEA_LANTERN);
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
            if (dx === 0 || Math.abs(dx) === 6) setB(sx + dx, sy + archY + 2, sz + dz, B.LANTERN);
          }
        }
        if (Math.abs(dx) >= 5) {
          for (let dz = -2; dz <= 2; dz++) fillFoundation(sx + dx, sy + archY, sz + dz, B.COBBLESTONE);
        }
      }
      placeChest(sx, sy + 4, sz, type);
      return;
    }
  }
}
