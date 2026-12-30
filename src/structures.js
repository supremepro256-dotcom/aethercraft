// ============================================================================
// AETHERCRAFT — Ravines, Multi-Tier Branching Mineshafts (4-Block Clearance),
// Complete Biome Landmarks, Aligned Doorways & Villager-Only Safe House Zones
// ============================================================================

import { B, ITEM, ENCHANT_LIST, SEA_LEVEL, CHUNK_SIZE, CHUNK_HEIGHT, isSolidBlock, getDef, getEffectiveMaxDurability } from './constants.js';
import { hashCoords, mulberry32 } from './noise.js';
import { BIOME } from './biomes.js';

export const STRUCT_TYPE = {
  VILLAGE: 'Frontier Village',
  DESERT_VILLAGE: 'Oasis Sandstone Village',
  WITCH_HUT: 'Swamp Witch Hut',
  SURFACE_MINE: 'Deep Ore Quarry Mine',
  MINESHAFT: 'Abandoned Mineshaft',
  MINESHAFT_LIBRARY: 'Mineshaft Library',
  RAVINE: 'Canyon Ravine',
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
  [STRUCT_TYPE.MINESHAFT]:        { color: '#38bdf8', category: 'mine',     subtitle: 'Branching Mineshaft — 4-Block Arches, Ravine Bridges & Enchanted Book Library!' },
  [STRUCT_TYPE.SURFACE_MINE]:     { color: '#38bdf8', category: 'mine',     subtitle: 'Ravine-Exposed Mineshaft Complex — Rich Veins & Hidden Library!' },
  [STRUCT_TYPE.RAVINE]:           { color: '#0ea5e9', category: 'mine',     subtitle: 'Geological Canyon Ravine — Exposed Ores, Waterfalls & Mineshaft Bridges!' },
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

const REGION_CHUNKS = 5;        // 1 structure opportunity per 5x5 chunk region (80x80 blocks)
const RAVINE_REGION_CHUNKS = 6; // 1 geological ravine opportunity per 6x6 chunk region (96x96 blocks)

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
  const addItem = (id, count) => {
    if (count <= 0) return;
    const stack = { id, count };
    const maxD = getEffectiveMaxDurability(getDef(id));
    if (maxD > 0) stack.durability = maxD;
    addStack(stack);
  };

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
      log: B.ACACIA_LOG, roof: B.SANDSTONE_BRICKS, roofAccent: B.TERRACOTTA, stair: B.STONE_BRICK_STAIRS, flatRoof: true,
    };
  }
  if (biomeId === BIOME.SAVANNA) {
    return {
      road: B.PATH_BLOCK, found: B.TERRACOTTA, wallLow: B.TERRACOTTA,
      wallHi: B.ACACIA_PLANKS, corner: B.ACACIA_LOG, floor: B.ACACIA_PLANKS, planks: B.ACACIA_PLANKS,
      log: B.ACACIA_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.TERRACOTTA, stair: B.OAK_STAIRS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.SAKURA) {
    return {
      road: B.PATH_BLOCK, found: B.STONE_BRICKS, wallLow: B.STONE_BRICKS,
      wallHi: B.CHERRY_PLANKS, corner: B.SAKURA_LOG, floor: B.CHERRY_PLANKS, planks: B.CHERRY_PLANKS,
      log: B.SAKURA_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.CHERRY_PLANKS, stair: B.STONE_BRICK_STAIRS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.ALPINE) {
    return {
      road: B.COBBLESTONE, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
      wallHi: B.SPRUCE_PLANKS, corner: B.SPRUCE_LOG, floor: B.SPRUCE_PLANKS, planks: B.SPRUCE_PLANKS,
      log: B.SPRUCE_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.SNOW_BLOCK, stair: B.COBBLE_STAIRS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.AUTUMN) {
    return {
      road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
      wallHi: B.BIRCH_PLANKS, corner: B.BIRCH_LOG, floor: B.BIRCH_PLANKS, planks: B.BIRCH_PLANKS,
      log: B.BIRCH_LOG, roof: B.RED_BRICK_ROOF, roofAccent: B.ROOF_SHINGLES, stair: B.OAK_STAIRS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.LAGOON) {
    return {
      road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.MOSS_STONE,
      wallHi: B.JUNGLE_PLANKS, corner: B.JUNGLE_LOG, floor: B.JUNGLE_PLANKS, planks: B.JUNGLE_PLANKS,
      log: B.JUNGLE_LOG, roof: B.JUNGLE_PLANKS, roofAccent: B.OAK_PLANKS, stair: B.OAK_STAIRS, flatRoof: false,
    };
  }
  if (biomeId === BIOME.SWAMP) {
    return {
      road: B.COBBLESTONE, found: B.MOSS_STONE, wallLow: B.MOSS_STONE,
      wallHi: B.WITCHWOOD_PLANKS, corner: B.SWAMP_LOG, floor: B.WITCHWOOD_PLANKS, planks: B.WITCHWOOD_PLANKS,
      log: B.SWAMP_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.WITCHWOOD_PLANKS, stair: B.COBBLE_STAIRS, flatRoof: false,
    };
  }
  // Emerald Highlands default
  return {
    road: B.PATH_BLOCK, found: B.COBBLESTONE, wallLow: B.COBBLESTONE,
    wallHi: B.TIMBER_FRAME, corner: B.OAK_LOG, floor: B.OAK_PLANKS, planks: B.OAK_PLANKS,
    log: B.OAK_LOG, roof: B.ROOF_SHINGLES, roofAccent: B.RED_BRICK_ROOF, stair: B.COBBLE_STAIRS, flatRoof: false,
  };
}

function doorFaceVec(face) {
  if (face === 's') return { dx: 0, dz: 1, torch: B.TORCH_N };
  if (face === 'n') return { dx: 0, dz: -1, torch: B.TORCH_S };
  if (face === 'e') return { dx: 1, dz: 0, torch: B.TORCH_W };
  return { dx: -1, dz: 0, torch: B.TORCH_E };
}

export class StructureManager {
  constructor(seed, sampler) {
    this.seed = seed;
    this.sampler = sampler;
    this.regionCache = new Map();
    this.ravineCache = new Map();
  }

  _sampleGroundY(wx, wz) {
    return Math.max(SEA_LEVEL + 1, this.sampler.sampleColumn(wx, wz).height);
  }

  // Unified entrance-aligned floor height: floorY >= entrance ground so players NEVER dig 1 block down at doors!
  computeAlignedFloorY(cx, cz, doorX, doorZ, dirX, dirZ) {
    const centerY = this._sampleGroundY(cx, cz);
    const doorY = this._sampleGroundY(doorX, doorZ);
    const p1Y = this._sampleGroundY(doorX + dirX, doorZ + dirZ);
    const p2Y = this._sampleGroundY(doorX + dirX * 2, doorZ + dirZ * 2);
    const px = -dirZ, pz = dirX;
    const plY = this._sampleGroundY(doorX + dirX + px, doorZ + dirZ + pz);
    const prY = this._sampleGroundY(doorX + dirX - px, doorZ + dirZ - pz);
    const entranceMax = Math.max(doorY, p1Y, Math.min(p2Y, doorY + 2), Math.min(plY, doorY + 1), Math.min(prY, doorY + 1));
    return Math.max(centerY, entranceMax);
  }

  // Check whether world column (wx, wz) is inside any surface structure's protected footprint reserve
  isInsideSurfaceReserve(wx, wz, nearbyStructs = null, extraPad = 0) {
    const list = nearbyStructs || this.getNearbyStructures(wx, wz, 2);
    for (let i = 0; i < list.length; i++) {
      const st = list[i];
      if (!st || !st.clearRadius || st.clearRadius <= 0) continue;
      const r = st.clearRadius + extraPad;
      if (Math.abs(wx - st.x) <= r && Math.abs(wz - st.z) <= r) return true;
    }
    return false;
  }

  // =========================================================================
  // GEOLOGICAL RAVINES / CANYONS (Surface-Breaching, Underground & Underwater)
  // =========================================================================
  getRegionRavine(rx, rz) {
    const key = `${rx},${rz}`;
    if (this.ravineCache.has(key)) return this.ravineCache.get(key);

    // Guaranteed Starter Surface Ravines intersecting the starter Mineshafts!
    if (rx === -1 && rz === -1) {
      const rav = this._buildRavineSpec(rx, rz, -20, -24, 0.08, 86, 4.6, 'surface', 8, null);
      this.ravineCache.set(key, rav);
      return rav;
    }
    if (rx === 1 && rz === 0) {
      const rav = this._buildRavineSpec(rx, rz, 100, 38, -0.06, 94, 4.8, 'surface', 8, null);
      this.ravineCache.set(key, rav);
      return rav;
    }

    const roll = hashCoords(this.seed, rx, rz, 9203);
    if (roll > 0.54) {
      this.ravineCache.set(key, null);
      return null;
    }

    const span = RAVINE_REGION_CHUNKS * CHUNK_SIZE;
    const ox = 18 + Math.floor(hashCoords(this.seed, rx, rz, 9209) * (span - 36));
    const oz = 18 + Math.floor(hashCoords(this.seed, rx, rz, 9221) * (span - 36));
    const wx = rx * span + ox;
    const wz = rz * span + oz;
    // Keep spawn meadow calm and intact
    if (Math.hypot(wx, wz) < 34) {
      this.ravineCache.set(key, null);
      return null;
    }

    const col = this.sampler.sampleColumn(wx, wz);
    const kindRoll = hashCoords(this.seed, rx, rz, 9227);
    const angle = hashCoords(this.seed, rx, rz, 9239) * Math.PI;
    const len = 58 + Math.floor(hashCoords(this.seed, rx, rz, 9241) * 46); // 58..103 blocks
    const maxHalfW = 3.0 + hashCoords(this.seed, rx, rz, 9257) * 2.8;      // total width 6..11.6 (< 15)

    let kind = 'surface';
    let yBot = 7;
    let yTopFixed = null;
    if (col.height <= SEA_LEVEL - 3) {
      kind = 'underwater';
      yBot = Math.max(5, col.height - (12 + Math.floor(kindRoll * 10)));
    } else if (kindRoll < 0.60) {
      kind = 'surface';
      const depth = 20 + Math.floor(hashCoords(this.seed, rx, rz, 9277) * 14); // 20..33 deep (above bedrock!)
      yBot = Math.max(5, col.height - depth);
    } else {
      kind = 'underground';
      yBot = 6 + Math.floor(hashCoords(this.seed, rx, rz, 9281) * 4);
      yTopFixed = Math.min(col.height - 5, yBot + 15 + Math.floor(hashCoords(this.seed, rx, rz, 9283) * 8));
      if (yTopFixed <= yBot + 7) {
        kind = 'surface';
        yTopFixed = null;
      }
    }

    const rav = this._buildRavineSpec(rx, rz, wx, wz, angle, len, maxHalfW, kind, yBot, yTopFixed);
    this.ravineCache.set(key, rav);
    return rav;
  }

  _buildRavineSpec(rx, rz, cx, cz, angle, len, maxHalfW, kind, yBot, yTopFixed) {
    const rand = mulberry32((this.seed ^ Math.imul(rx, 54121) ^ Math.imul(rz, 91813) ^ 0x3a9f) >>> 0);
    const cosA = Math.cos(angle), sinA = Math.sin(angle);
    const px = -sinA, pz = cosA;
    const curveAmp = 4.5 + rand() * 5.5;
    const curveFreq = (Math.PI * (1.2 + rand() * 1.1)) / len;
    const curvePhase = 0; // s = 0 passes dead-center through (cx, cz)!
    const halfLen = len * 0.5;

    const spine = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const step = 2;
    for (let s = -halfLen; s <= halfLen; s += step) {
      const u = (s + halfLen) / len; // 0..1
      const taper = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.62);
      const sway = Math.sin(s * curveFreq + curvePhase) * curveAmp * taper;
      const sx = cx + cosA * s + px * sway;
      const sz = cz + sinA * s + pz * sway;
      const hw = Math.max(1.2, maxHalfW * taper);
      const localBot = Math.max(5, Math.round(yBot + (1 - taper) * 5));
      spine.push({ x: sx, z: sz, hw, bot: localBot, u });
      if (sx - hw - 3 < minX) minX = sx - hw - 3;
      if (sx + hw + 3 > maxX) maxX = sx + hw + 3;
      if (sz - hw - 3 < minZ) minZ = sz - hw - 3;
      if (sz + hw + 3 > maxZ) maxZ = sz + hw + 3;
    }

    // Pick 1 waterfall & 1 lava fall anchor along canyon ledges
    const waterIdx = Math.floor(spine.length * (0.28 + rand() * 0.2));
    const lavaIdx = Math.floor(spine.length * (0.62 + rand() * 0.2));
    const waterFall = spine[waterIdx] ? { x: Math.round(spine[waterIdx].x), z: Math.round(spine[waterIdx].z), side: rand() > 0.5 ? 1 : -1 } : null;
    const lavaFall = spine[lavaIdx] ? { x: Math.round(spine[lavaIdx].x), z: Math.round(spine[lavaIdx].z), side: rand() > 0.5 ? 1 : -1 } : null;

    const centerCol = this.sampler.sampleColumn(cx, cz);
    return {
      rx, rz,
      x: cx,
      y: Math.max(SEA_LEVEL + 1, centerCol.height),
      z: cz,
      type: STRUCT_TYPE.RAVINE,
      kind, // 'surface' | 'underground' | 'underwater'
      len, maxHalfW, yBot, yTopFixed,
      minX: Math.floor(minX), maxX: Math.ceil(maxX),
      minZ: Math.floor(minZ), maxZ: Math.ceil(maxZ),
      spine, px, pz,
      waterFall, lavaFall,
      hasLavaFloor: kind !== 'underwater' && yBot <= 6 && rand() < 0.25,
    };
  }

  getNearbyRavines(wx, wz, regionRadius = 2) {
    const span = RAVINE_REGION_CHUNKS * CHUNK_SIZE;
    const crx = Math.floor(wx / span);
    const crz = Math.floor(wz / span);
    const out = [];
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const r = this.getRegionRavine(crx + dx, crz + dz);
        if (r) out.push(r);
      }
    }
    return out;
  }

  getNearestRavine(wx, wz, kindFilter = null, regionRadius = 14) {
    const span = RAVINE_REGION_CHUNKS * CHUNK_SIZE;
    const crx = Math.floor(wx / span);
    const crz = Math.floor(wz / span);
    let best = null;
    let bestD2 = Infinity;
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const r = this.getRegionRavine(crx + dx, crz + dz);
        if (!r) continue;
        if (kindFilter && r.kind !== kindFilter) continue;
        const d2 = (r.x - wx) ** 2 + (r.z - wz) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = r;
        }
      }
    }
    return best;
  }

  isPointInSurfaceRavine(wx, wz) {
    const ravs = this.getNearbyRavines(wx, wz, 1);
    for (let i = 0; i < ravs.length; i++) {
      const r = ravs[i];
      if (r.kind !== 'surface') continue;
      if (wx < r.minX || wx > r.maxX || wz < r.minZ || wz > r.maxZ) continue;
      const spine = r.spine;
      for (let k = 0; k < spine.length; k++) {
        const sp = spine[k];
        const dx = wx - sp.x, dz = wz - sp.z;
        const rr = sp.hw + 2.2;
        if (dx * dx + dz * dz <= rr * rr) return true;
      }
    }
    return false;
  }

  // Carve geological ravines into chunkBlocks BEFORE trees & structures (so mineshafts build supported bridges across them!)
  carveRavinesInChunk(cx, cz, chunkBlocks, nearbyStructs = null) {
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE - 1;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE - 1;
    const ravs = this.getNearbyRavines(minX + 8, minZ + 8, 1);
    if (ravs.length === 0) return;

    const structs = nearbyStructs || this.getNearbyStructures(minX + 8, minZ + 8, 2);
    const oreList = [B.COAL_ORE, B.IRON_ORE, B.IRON_ORE, B.GOLD_ORE, B.REDSTONE_ORE, B.LAPIS_ORE, B.DIAMOND_ORE, B.EMERALD_ORE];

    for (let ri = 0; ri < ravs.length; ri++) {
      const r = ravs[ri];
      if (r.maxX < minX || r.minX > maxX || r.maxZ < minZ || r.minZ > maxZ) continue;
      const spine = r.spine;

      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = minZ + lz;
        if (wz < r.minZ || wz > r.maxZ) continue;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = minX + lx;
          if (wx < r.minX || wx > r.maxX) continue;
          // NEVER slice Villages or Surface Landmarks with a ravine!
          if (this.isInsideSurfaceReserve(wx, wz, structs, 4)) continue;

          // Closest spine point
          let bestDist2 = Infinity;
          let bestSp = null;
          for (let k = 0; k < spine.length; k++) {
            const sp = spine[k];
            const dx = wx - sp.x, dz = wz - sp.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestDist2) {
              bestDist2 = d2;
              bestSp = sp;
            }
          }
          if (!bestSp) continue;
          const dist = Math.sqrt(bestDist2);
          if (dist > bestSp.hw + 2.4) continue;

          const col = this.sampler.sampleColumn(wx, wz);
          const surfY = col.height;
          const yBot = bestSp.bot;
          const yTop = r.kind === 'surface'
            ? surfY
            : (r.kind === 'underwater' ? Math.min(surfY, SEA_LEVEL - 2) : Math.min(surfY - 4, r.yTopFixed || 27));
          if (yTop <= yBot + 4) continue;

          const heightSpan = Math.max(1, yTop - yBot);
          const isWaterCol = r.waterFall && Math.abs(wx - Math.round(r.waterFall.x + r.px * r.waterFall.side * (bestSp.hw + 0.3))) <= 0 &&
            Math.abs(wz - Math.round(r.waterFall.z + r.pz * r.waterFall.side * (bestSp.hw + 0.3))) <= 0;
          const isLavaCol = r.lavaFall && Math.abs(wx - Math.round(r.lavaFall.x + r.px * r.lavaFall.side * (bestSp.hw + 0.3))) <= 0 &&
            Math.abs(wz - Math.round(r.lavaFall.z + r.pz * r.lavaFall.side * (bestSp.hw + 0.3))) <= 0;

          let carvedSurface = false;
          for (let y = yBot; y <= yTop; y++) {
            const vFrac = (y - yBot) / heightSpan; // 0 bottom .. 1 top
            // Terraced horizontal rock ledges (authentic Minecraft ravine ribs!) + slight upper-rim pinch for natural overhangs
            const rib = 1.0 + 0.16 * Math.sin(y * 1.18 + (wx + wz) * 0.08);
            const vShape = r.kind === 'underground'
              ? Math.sin(vFrac * Math.PI)
              : (0.62 + 0.38 * Math.sin(Math.min(1, vFrac * 1.06) * Math.PI * 0.78));
            const effW = bestSp.hw * vShape * rib;
            const idx = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;

            if (dist <= effW) {
              if (r.kind === 'underwater') {
                chunkBlocks[idx] = (y === yBot && hashCoords(this.seed, wx, wz, 9311) > 0.65) ? B.MAGMA : B.WATER;
              } else if (r.hasLavaFloor && y <= yBot + 1 && y <= 6) {
                chunkBlocks[idx] = B.LAVA;
              } else if (y <= SEA_LEVEL && surfY <= SEA_LEVEL) {
                chunkBlocks[idx] = B.WATER;
              } else {
                chunkBlocks[idx] = B.AIR;
                if (y === surfY) carvedSurface = true;
              }
            } else if (dist <= effW + 1.35) {
              // Exposed ravine wall: enrich with ores & occasional waterfalls / lava falls!
              if (r.kind === 'surface' && isWaterCol && y <= Math.min(yTop - 3, SEA_LEVEL + 6) && y >= yBot + 1) {
                chunkBlocks[idx] = B.WATER;
              } else if (r.kind !== 'underwater' && isLavaCol && y <= Math.min(yTop - 5, 19) && y >= yBot + 1) {
                chunkBlocks[idx] = B.LAVA;
              } else if (chunkBlocks[idx] === B.STONE || chunkBlocks[idx] === B.ANDESITE || chunkBlocks[idx] === B.GRANITE || chunkBlocks[idx] === B.DIORITE) {
                const oh = hashCoords(this.seed, wx + y * 5, wz - y * 3, 9341);
                if (oh > 0.885) {
                  let ore = B.COAL_ORE;
                  if (y < 14 && oh > 0.968) ore = B.DIAMOND_ORE;
                  else if (y < 24 && oh > 0.955) ore = B.EMERALD_ORE;
                  else if (y < 28 && oh > 0.935) ore = B.GOLD_ORE;
                  else if (y < 32 && oh > 0.915) ore = (y & 1) ? B.REDSTONE_ORE : B.LAPIS_ORE;
                  else if (oh > 0.895) ore = B.IRON_ORE;
                  else ore = oreList[((oh * 73) | 0) % oreList.length];
                  chunkBlocks[idx] = ore;
                }
              }
            }
          }
          // Clear any surface flora above a surface-breaching ravine cut
          if (carvedSurface) {
            for (let y = surfY + 1; y <= Math.min(CHUNK_HEIGHT - 2, surfY + 6); y++) {
              chunkBlocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = B.AIR;
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // NON-REPETITIVE PROCEDURAL VILLAGES (Zero Overlap, Entrance-Aligned Floors)
  // =========================================================================
  _planVillageLayout(st) {
    if (st.villageLayout) return st.villageLayout;
    const rand = mulberry32((this.seed ^ Math.imul(st.rx, 49157) ^ Math.imul(st.rz, 98317) ^ 0x55a1) >>> 0);
    const isStarter = st.rx === 0 && st.rz === 0;
    const targetCount = isStarter ? 8 : (3 + ((rand() * 8) | 0)); // 3..10 inclusive!

    // Strictly non-overlapping plots cleanly flanking the crossroads (minimum 2-3 blocks between roof overhangs & roads!)
    const candidatePlots = [
      { ox: 0,   oz: 0,   doorFace: 's', kindHint: 'central_well', halfW: 2, halfD: 2 },
      { ox: -10, oz: -9,  doorFace: 's', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: 10,  oz: -9,  doorFace: 's', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: -10, oz: 9,   doorFace: 'n', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: 10,  oz: 9,   doorFace: 'n', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: -10, oz: -20, doorFace: 'e', kindHint: 'farm_plot',    halfW: 4, halfD: 3 },
      { ox: 10,  oz: -20, doorFace: 'w', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: -10, oz: 20,  doorFace: 'e', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: 10,  oz: 20,  doorFace: 'w', kindHint: null,           halfW: 4, halfD: 3 },
      { ox: -22, oz: -9,  doorFace: 's', kindHint: null,           halfW: 3, halfD: 3 },
      { ox: 22,  oz: 9,   doorFace: 'n', kindHint: null,           halfW: 3, halfD: 3 },
    ];

    const buildingPool = [
      'small_house',
      'two_story_house',
      'blacksmith',
      'farm_plot',
      'watchtower',
      'animal_pen',
      'small_house',
    ];

    const outer = candidatePlots.slice(1);
    for (let i = outer.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      const tmp = outer[i]; outer[i] = outer[j]; outer[j] = tmp;
    }

    const buildings = [];
    buildings.push({
      ...candidatePlots[0],
      kind: 'central_well',
      cropIdx: 0,
      floorY: st.y,
      wallH: 4,
    });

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
      let wallH = 4;
      if (kind === 'watchtower') { halfW = 2; halfD = 2; wallH = 10; }
      else if (kind === 'two_story_house') { halfW = 4; halfD = 3; wallH = 8; }
      else if (kind === 'animal_pen') { halfW = 4; halfD = 3; wallH = 3; }
      else if (kind === 'farm_plot') { halfW = 4; halfD = 3; wallH = 2; }
      else if (kind === 'small_house') { halfW = 3; halfD = 3; wallH = 4; }
      else if (kind === 'blacksmith') { halfW = 4; halfD = 3; wallH = 4; }

      const hx = st.x + plot.ox;
      const hz = st.z + plot.oz;
      const fv = doorFaceVec(plot.doorFace);
      const doorX = hx + fv.dx * halfW;
      const doorZ = hz + fv.dz * halfD;
      const floorY = (kind === 'farm_plot' || kind === 'animal_pen')
        ? this._sampleGroundY(hx, hz)
        : this.computeAlignedFloorY(hx, hz, doorX, doorZ, fv.dx, fv.dz);

      buildings.push({
        ox: plot.ox,
        oz: plot.oz,
        hx,
        hz,
        doorX,
        doorZ,
        doorFace: plot.doorFace,
        kind,
        halfW,
        halfD,
        wallH,
        floorY,
        cropIdx: (rand() * 4) | 0,
      });
    }

    const maxRoad = targetCount >= 7 ? 25 : (targetCount >= 5 ? 21 : 15);
    const layout = { buildings, roadHalfLen: maxRoad };
    st.villageLayout = layout;
    return layout;
  }

  // =========================================================================
  // DETERMINISTIC SAFE HOUSE ZONES (Villagers-Only Houses — Blocks Hostiles!)
  // =========================================================================
  getSafeHouseZonesForStructure(st) {
    if (!st) return [];
    if (st._safeZones) return st._safeZones;
    const zones = [];

    if (st.type === STRUCT_TYPE.VILLAGE || st.type === STRUCT_TYPE.DESERT_VILLAGE) {
      const layout = this._planVillageLayout(st);
      for (const bld of layout.buildings) {
        if (bld.kind === 'small_house' || bld.kind === 'two_story_house' || bld.kind === 'blacksmith' || bld.kind === 'watchtower') {
          const roofExtra = bld.kind === 'watchtower' ? 3 : (bld.halfD + 4);
          zones.push({
            minX: bld.hx - bld.halfW - 1,
            minY: bld.floorY,
            minZ: bld.hz - bld.halfD - 1,
            maxX: bld.hx + bld.halfW + 1,
            maxY: bld.floorY + bld.wallH + roofExtra,
            maxZ: bld.hz + bld.halfD + 1,
            type: bld.kind,
            structType: st.type,
            hx: bld.hx,
            hy: bld.floorY,
            hz: bld.hz,
            halfW: bld.halfW,
            halfD: bld.halfD,
            doorFace: bld.doorFace,
          });
        }
      }
    } else if (st.type === STRUCT_TYPE.IGLOO) {
      const sy = st.alignedY ?? st.y;
      zones.push({
        minX: st.x - 4, minY: sy, minZ: st.z - 4,
        maxX: st.x + 4, maxY: sy + 6, maxZ: st.z + 5,
        type: 'igloo', structType: st.type, hx: st.x, hy: sy, hz: st.z,
      });
      if (st.hasBasement) {
        const labY = Math.max(6, sy - 11);
        zones.push({
          minX: st.x - 3, minY: labY - 1, minZ: st.z - 3,
          maxX: st.x + 3, maxY: labY + 5, maxZ: st.z + 3,
          type: 'igloo_basement', structType: st.type, hx: st.x, hy: labY, hz: st.z,
        });
      }
    } else if (st.type === STRUCT_TYPE.PAGODA) {
      const sy = st.alignedY ?? st.y;
      zones.push({
        minX: st.x - 6, minY: sy, minZ: st.z - 6,
        maxX: st.x + 6, maxY: sy + 18, maxZ: st.z + 6,
        type: 'cherry_shrine', structType: st.type, hx: st.x, hy: sy, hz: st.z,
      });
    }
    // Intentionally excluded: WITCH_HUT, PILLAGER_OUTPOST, DUNGEON, MINESHAFT, OCEAN_MONUMENT, PYRAMID, JUNGLE_TEMPLE, WOODLAND_MANSION

    st._safeZones = zones;
    return zones;
  }

  isInSafeHouseZone(wx, wy, wz, margin = 1) {
    const structs = this.getNearbyStructures(wx, wz, 2);
    for (let i = 0; i < structs.length; i++) {
      const zones = this.getSafeHouseZonesForStructure(structs[i]);
      for (let j = 0; j < zones.length; j++) {
        const z = zones[j];
        if (
          wx >= z.minX - margin && wx <= z.maxX + margin &&
          wz >= z.minZ - margin && wz <= z.maxZ + margin &&
          wy >= z.minY - 1 && wy <= z.maxY + 1
        ) {
          return true;
        }
      }
    }
    return false;
  }

  getVillageSpawnAnchors(st) {
    if (!st || (st.type !== STRUCT_TYPE.VILLAGE && st.type !== STRUCT_TYPE.DESERT_VILLAGE)) {
      return { houses: [], pens: [] };
    }
    const layout = this._planVillageLayout(st);
    const houses = [];
    const pens = [];
    for (const bld of layout.buildings) {
      if (bld.kind === 'small_house' || bld.kind === 'two_story_house' || bld.kind === 'blacksmith') {
        const role = bld.kind === 'blacksmith' ? 'Blacksmith' : (bld.kind === 'two_story_house' ? 'Alchemist' : 'Farmer');
        houses.push({
          x: bld.hx + 0.5,
          y: bld.floorY + 1.0,
          z: bld.hz + 0.5,
          role,
          name: `Village ${role}`,
          kind: bld.kind,
        });
      } else if (bld.kind === 'animal_pen') {
        pens.push({
          x: bld.hx + 0.5,
          y: bld.floorY + 1.0,
          z: bld.hz + 0.5,
          halfW: bld.halfW - 1,
          halfD: bld.halfD - 1,
        });
      }
    }
    return { houses, pens };
  }

  // =========================================================================
  // SEED-BASED MULTI-TIER BRANCHING MINESHAFTS (Small 40% / Medium 35% / Large 25%)
  // 4-Block Carved Corridors, 5x5 Dual-Floor Crossings, 10x10 Vaulted Dirt Parlors,
  // Diagonal Ramps, Zero Artificial Surface Staircases, Natural Ravine/Cave Bridges!
  // =========================================================================
  _planMineshaftLayout(st) {
    if (st.mineLayout) return st.mineLayout;
    const rand = mulberry32((this.seed ^ Math.imul(st.rx, 73856093) ^ Math.imul(st.rz, 19349663) ^ 0x7e21) >>> 0);
    const size = st.mineSize || 'medium';
    const isLarge = size === 'large';
    const isSmall = size === 'small';
    const maxReach = isLarge ? 56 : (isSmall ? 28 : 41);

    // Keep upper and lower levels safely above bedrock (y >= 8) and below surface
    const upperY = isLarge ? 18 : (isSmall ? 17 : 18);
    const lowerY = Math.max(9, upperY - 7); // 11 or 10 (dual-floor crossing needs 9 blocks total: lower y..y+3, deck y+4, upper y+5..y+8!)

    const parlors = [];    // { x, z, y, halfSize, ceilingH, exits: [{dx, dz}] }
    const segments = [];   // { x0, z0, dx, dz, len, y, brokenRails, caveInAt, webSeed }
    const ramps = [];      // { x0, z0, dx, dz, len, y0, dy } (diagonal staircases, 4-block vertical clearance!)
    const crossings = [];  // { x, z, yBot, dualFloor: true } (5x5 dual-floor crossings, >=4 blocks per floor!)
    const rooms = [];      // { x, z, y, dx, dz, kind: 'library'|'treasure'|'spawner'|'oreVault' }

    const cardinals = [
      { dx: 1, dz: 0 },
      { dx: -1, dz: 0 },
      { dx: 0, dz: 1 },
      { dx: 0, dz: -1 },
    ];

    const shuffleDirs = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = (rand() * (i + 1)) | 0;
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    };

    // 3D AABB reservation list so NO library, crossing, ramp, or 2nd hub EVER overwrites an existing corridor or room!
    const claimed = [];
    const overlaps = (x0, x1, y0, y1, z0, z1) => {
      for (let i = 0; i < claimed.length; i++) {
        const c = claimed[i];
        if (x0 <= c[1] && x1 >= c[0] && y0 <= c[3] && y1 >= c[2] && z0 <= c[5] && z1 >= c[4]) return true;
      }
      return false;
    };
    const claimBox = (x0, x1, y0, y1, z0, z1) => claimed.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1), Math.min(z0, z1), Math.max(z0, z1)]);

    const addHubNetwork = (hx, hz, hubY, hubIdx, forceSouthBridge = false) => {
      const halfSize = isSmall ? 4 : 5; // Small: 8x8..9x9, Medium/Large: full 10x10 dirt parlor!
      const ceilingH = isSmall ? 5 : 6; // Vaulted 5..6 blocks high!
      claimBox(hx - halfSize, hx + halfSize - 1, hubY - 1, hubY + ceilingH, hz - halfSize, hz + halfSize - 1);

      let dirs = shuffleDirs(cardinals);
      if (forceSouthBridge) {
        // Put +Z first so starter mineshafts bridge cleanly across their intersecting Surface Ravines!
        dirs = [{ dx: 0, dz: 1 }, ...dirs.filter((d) => !(d.dx === 0 && d.dz === 1))];
      }
      const exitCount = isSmall
        ? (1 + (rand() > 0.42 ? 1 : 0))       // 1..2 exits
        : isLarge
          ? (hubIdx === 0 ? 3 : 2)             // 3 exits on primary hub + 2 exits on secondary hub!
          : (2 + (rand() > 0.35 ? 1 : 0));    // 2..3 exits

      const activeDirs = [];
      let libraryPlaced = rooms.some((r) => r.kind === 'library');
      let spawnerPlaced = rooms.some((r) => r.kind === 'spawner');

      for (let ai = 0; ai < dirs.length && activeDirs.length < exitCount; ai++) {
        const d = dirs[ai];
        const len = isSmall
          ? (8 + ((rand() * 5) | 0))   // 8..12
          : (12 + ((rand() * 6) | 0)); // 12..17
        const startOff = halfSize;
        const sx0 = hx + d.dx * startOff;
        const sz0 = hz + d.dz * startOff;
        const ex = sx0 + d.dx * len;
        const ez = sz0 + d.dz * len;
        const px = -d.dz, pz = d.dx;

        // Check primary corridor doesn't collide with an already-claimed room/hub
        const cMinX = Math.min(sx0, ex) - Math.abs(px) * 1;
        const cMaxX = Math.max(sx0, ex) + Math.abs(px) * 1;
        const cMinZ = Math.min(sz0, ez) - Math.abs(pz) * 1;
        const cMaxZ = Math.max(sz0, ez) + Math.abs(pz) * 1;
        if (Math.abs(ex - st.x) > maxReach || Math.abs(ez - st.z) > maxReach) continue;
        if (overlaps(cMinX, cMaxX, hubY - 1, hubY + 4, cMinZ, cMaxZ)) continue;

        activeDirs.push(d);
        claimBox(cMinX, cMaxX, hubY - 1, hubY + 4, cMinZ, cMaxZ);

        const caveInAt = (!isSmall && activeDirs.length > 1 && rand() < 0.34) ? (4 + ((rand() * Math.max(2, len - 6)) | 0)) : -1;
        segments.push({
          x0: sx0, z0: sz0, dx: d.dx, dz: d.dz, len, y: hubY,
          brokenRails: rand() > 0.25,
          caveInAt,
          webSeed: (rand() * 1000) | 0,
        });

        // First non-bridge branch on Medium/Large (or last branch on Small) ends cleanly in the Exclusive Mineshaft Library!
        const wantLibraryHere = !libraryPlaced && (
          (forceSouthBridge && activeDirs.length === 2) ||
          (!forceSouthBridge && activeDirs.length === 1) ||
          activeDirs.length === exitCount
        );
        if (wantLibraryHere) {
          const lx = ex + d.dx * 5;
          const lz = ez + d.dz * 5;
          if (!overlaps(lx - 4, lx + 4, hubY - 1, hubY + 5, lz - 4, lz + 4)) {
            claimBox(lx - 4, lx + 4, hubY - 1, hubY + 5, lz - 4, lz + 4);
            rooms.push({ x: lx, z: lz, y: hubY, dx: d.dx, dz: d.dz, kind: 'library' });
            libraryPlaced = true;
            continue; // ALWAYS continue so no crossing or ramp overlaps the Library!
          }
        }

        if (isSmall) {
          const tx = ex + d.dx * 3, tz = ez + d.dz * 3;
          if (!overlaps(tx - 2, tx + 2, hubY - 1, hubY + 4, tz - 2, tz + 2)) {
            claimBox(tx - 2, tx + 2, hubY - 1, hubY + 4, tz - 2, tz + 2);
            rooms.push({ x: tx, z: tz, y: hubY, dx: d.dx, dz: d.dz, kind: 'treasure' });
          }
          continue;
        }

        // Medium / Large: 5x5 Dual-Floor Crossing at end of arm (centered cleanly beyond segment end!)
        const jx = ex + d.dx * 3;
        const jz = ez + d.dz * 3;
        const crossYBot = Math.max(8, hubY - 5);
        if (overlaps(jx - 2, jx + 2, crossYBot - 1, hubY + 4, jz - 2, jz + 2)) continue;
        claimBox(jx - 2, jx + 2, crossYBot - 1, hubY + 4, jz - 2, jz + 2);
        crossings.push({ x: jx, z: jz, yBot: crossYBot, yTop: hubY, dualFloor: true });

        const sideBranches = [{ dx: px, dz: pz }, { dx: -px, dz: -pz }];
        if (isLarge || rand() < 0.45) sideBranches.push({ dx: d.dx, dz: d.dz });

        for (let bi = 0; bi < sideBranches.length; bi++) {
          const bd = sideBranches[bi];
          const bpx = -bd.dz, bpz = bd.dx;
          const bLen = isLarge ? (9 + ((rand() * 6) | 0)) : (7 + ((rand() * 5) | 0));
          const bx0 = jx + bd.dx * 3;
          const bz0 = jz + bd.dz * 3;

          if (bi === 0) {
            // Branch 0: Diagonal Sloped Tunnel Ramp descending from upper hubY down to crossYBot!
            const rampSteps = hubY - crossYBot; // 5 blocks down
            const rxEnd = bx0 + bd.dx * rampSteps;
            const rzEnd = bz0 + bd.dz * rampSteps;
            const rMinX = Math.min(bx0, rxEnd) - Math.abs(bpx);
            const rMaxX = Math.max(bx0, rxEnd) + Math.abs(bpx);
            const rMinZ = Math.min(bz0, rzEnd) - Math.abs(bpz);
            const rMaxZ = Math.max(bz0, rzEnd) + Math.abs(bpz);
            if (Math.abs(rxEnd - st.x) > maxReach || Math.abs(rzEnd - st.z) > maxReach) continue;
            if (overlaps(rMinX, rMaxX, crossYBot - 1, hubY + 4, rMinZ, rMaxZ)) continue;

            claimBox(rMinX, rMaxX, crossYBot - 1, hubY + 4, rMinZ, rMaxZ);
            ramps.push({ x0: bx0, z0: bz0, dx: bd.dx, dz: bd.dz, len: rampSteps, y0: hubY, dy: -1 });

            const lowerLen = 7 + ((rand() * 5) | 0);
            const lsx = rxEnd + bd.dx, lsz = rzEnd + bd.dz;
            const lex = lsx + bd.dx * lowerLen, lez = lsz + bd.dz * lowerLen;
            const lMinX = Math.min(lsx, lex) - Math.abs(bpx), lMaxX = Math.max(lsx, lex) + Math.abs(bpx);
            const lMinZ = Math.min(lsz, lez) - Math.abs(bpz), lMaxZ = Math.max(lsz, lez) + Math.abs(bpz);
            if (Math.abs(lex - st.x) <= maxReach && Math.abs(lez - st.z) <= maxReach &&
                !overlaps(lMinX, lMaxX, crossYBot - 1, crossYBot + 4, lMinZ, lMaxZ)) {
              claimBox(lMinX, lMaxX, crossYBot - 1, crossYBot + 4, lMinZ, lMaxZ);
              segments.push({
                x0: lsx, z0: lsz, dx: bd.dx, dz: bd.dz,
                len: lowerLen, y: crossYBot,
                brokenRails: true, caveInAt: rand() < 0.28 ? 4 : -1, webSeed: (rand() * 1000) | 0,
              });
              const rmx = lex + bd.dx * 3, rmz = lez + bd.dz * 3;
              if (!overlaps(rmx - 2, rmx + 2, crossYBot - 1, crossYBot + 4, rmz - 2, rmz + 2)) {
                claimBox(rmx - 2, rmx + 2, crossYBot - 1, crossYBot + 4, rmz - 2, rmz + 2);
                const rKind = (!spawnerPlaced && (isLarge || rand() < 0.65)) ? 'spawner' : 'oreVault';
                if (rKind === 'spawner') spawnerPlaced = true;
                rooms.push({ x: rmx, z: rmz, y: crossYBot, dx: bd.dx, dz: bd.dz, kind: rKind });
              }
            }
          } else {
            const bxEnd = bx0 + bd.dx * bLen;
            const bzEnd = bz0 + bd.dz * bLen;
            const bMinX = Math.min(bx0, bxEnd) - Math.abs(bpx), bMaxX = Math.max(bx0, bxEnd) + Math.abs(bpx);
            const bMinZ = Math.min(bz0, bzEnd) - Math.abs(bpz), bMaxZ = Math.max(bz0, bzEnd) + Math.abs(bpz);
            if (Math.abs(bxEnd - st.x) > maxReach || Math.abs(bzEnd - st.z) > maxReach) continue;
            if (overlaps(bMinX, bMaxX, hubY - 1, hubY + 4, bMinZ, bMaxZ)) continue;

            claimBox(bMinX, bMaxX, hubY - 1, hubY + 4, bMinZ, bMaxZ);
            segments.push({
              x0: bx0, z0: bz0, dx: bd.dx, dz: bd.dz, len: bLen, y: hubY,
              brokenRails: true, caveInAt: rand() < 0.25 ? (3 + ((rand() * Math.max(2, bLen - 4)) | 0)) : -1,
              webSeed: (rand() * 1000) | 0,
            });
            const rmx = bxEnd + bd.dx * 3, rmz = bzEnd + bd.dz * 3;
            if (!overlaps(rmx - 2, rmx + 2, hubY - 1, hubY + 4, rmz - 2, rmz + 2)) {
              claimBox(rmx - 2, rmx + 2, hubY - 1, hubY + 4, rmz - 2, rmz + 2);
              const rKind = (!spawnerPlaced && isLarge && bi === 1) ? 'spawner' : (bi === 1 ? 'treasure' : 'oreVault');
              if (rKind === 'spawner') spawnerPlaced = true;
              rooms.push({ x: rmx, z: rmz, y: hubY, dx: bd.dx, dz: bd.dz, kind: rKind });
            }
          }
        }
      }

      parlors.push({ x: hx, z: hz, y: hubY, halfSize, ceilingH, exits: activeDirs });
    };

    const forceBridge = (st.rx === -1 && st.rz === -1) || (st.rx === 1 && st.rz === 0);
    addHubNetwork(st.x, st.z, upperY, 0, forceBridge);

    // LARGE MINESHAFT COMPLEX (~25%): Spawn a second overlapping mineshaft hub cleanly offset without colliding!
    if (isLarge) {
      const hub2Y = Math.max(10, lowerY + 1); // y = 12 (cleanly separated vertically below upperY = 18!)
      const candidates = [
        [26, -24], [-26, -24], [26, 24], [-26, 24], [30, 0], [-30, 0],
      ];
      for (const [ox, oz] of candidates) {
        const h2x = st.x + ox, h2z = st.z + oz;
        if (!overlaps(h2x - 5, h2x + 4, hub2Y - 1, hub2Y + 6, h2z - 5, h2z + 4)) {
          addHubNetwork(h2x, h2z, hub2Y, 1, false);
          break;
        }
      }
    }

    const layout = { size, upperY, lowerY, parlors, segments, ramps, crossings, rooms, junctions: crossings, shafts: ramps };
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
        type: STRUCT_TYPE.VILLAGE, biomeId: col.biomeId, radius: 34, clearRadius: 34,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === 0 && rz === -1) {
      const wx = 26, wz = -28;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.PILLAGER_OUTPOST, biomeId: col.biomeId, radius: 20, clearRadius: 20,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === -1 && rz === 0) {
      const wx = -30, wz = 18;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: Math.max(SEA_LEVEL + 2, col.height), z: wz,
        type: STRUCT_TYPE.RUINED_PORTAL, biomeId: col.biomeId, radius: 12, clearRadius: 12,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === -1 && rz === -1) {
      // Starter Medium Mineshaft intersected directly by the guaranteed Surface Ravine at (-20, -24)!
      const wx = -18, wz = -36;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: 18, z: wz,
        type: STRUCT_TYPE.MINESHAFT, biomeId: col.biomeId,
        mineSize: 'medium', radius: 46, clearRadius: 0,
      };
      this.regionCache.set(key, st);
      return st;
    }
    if (rx === 1 && rz === 0) {
      // Starter Large Complex Mineshaft (2 overlapping hubs) intersected directly by the Surface Ravine at (100, 38)!
      const wx = 100, wz = 24;
      const col = this.sampler.sampleColumn(wx, wz);
      const st = {
        rx, rz, x: wx, y: 18, z: wz,
        type: STRUCT_TYPE.SURFACE_MINE, biomeId: col.biomeId,
        mineSize: 'large', radius: 62, clearRadius: 0,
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

    const assignMineTier = () => {
      const sRoll = mulberry32((this.seed ^ Math.imul(rx, 83492791) ^ Math.imul(rz, 19349663) ^ 0x4b91) >>> 0)();
      if (sRoll < 0.40) return { mineSize: 'small', radius: 34, clearRadius: 0, y: 17 };
      if (sRoll < 0.75) return { mineSize: 'medium', radius: 46, clearRadius: 0, y: 18 };
      return { mineSize: 'large', radius: 62, clearRadius: 0, y: 18 };
    };

    // Underground Monster Dungeons & Overworld Ruined Portals can spawn in ANY biome!
    if (pickVal > 0.91 && col.height > SEA_LEVEL + 2) {
      type = STRUCT_TYPE.DUNGEON;
      y = 11 + Math.floor(hashCoords(this.seed, rx, rz, 409) * 11);
      radius = 8;
      clearRadius = 0;
    } else if (pickVal > 0.84 && col.height >= SEA_LEVEL + 1) {
      type = STRUCT_TYPE.RUINED_PORTAL;
      y = col.height;
      radius = 12;
      clearRadius = 12;
    } else if (col.height <= SEA_LEVEL - 2) {
      if (col.height <= SEA_LEVEL - 4 && pickVal < 0.34) {
        type = STRUCT_TYPE.OCEAN_MONUMENT;
        y = Math.max(10, col.height);
        radius = 18;
        clearRadius = 18;
      } else if (pickVal < 0.72) {
        type = STRUCT_TYPE.SHIPWRECK;
        y = Math.max(11, col.height);
        radius = 15;
        clearRadius = 15;
        extra = {
          tilted: hashCoords(this.seed, rx, rz, 521) > 0.48,
          chestCount: 1 + ((hashCoords(this.seed, rx, rz, 523) * 3) | 0),
        };
      } else {
        type = STRUCT_TYPE.SUNKEN_RUIN;
        y = Math.max(11, col.height);
        radius = 12;
        clearRadius = 12;
      }
    } else if (col.biomeId === BIOME.DESERT) {
      if (pickVal < 0.34) { type = STRUCT_TYPE.PYRAMID; radius = 18; clearRadius = 18; }
      else if (pickVal < 0.56) { type = STRUCT_TYPE.DESERT_WELL; radius = 8; clearRadius = 8; }
      else if (pickVal < 0.78) { type = STRUCT_TYPE.DESERT_VILLAGE; radius = 34; clearRadius = 34; }
      else { type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize }; }
    } else if (col.biomeId === BIOME.HIGHLANDS) {
      if (pickVal < 0.28) { type = STRUCT_TYPE.PILLAGER_OUTPOST; radius = 20; clearRadius = 20; }
      else if (pickVal < 0.56) { type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34; }
      else if (pickVal < 0.70) { type = STRUCT_TYPE.TRAIL_RUINS; radius = 14; clearRadius = 14; }
      else { type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize }; }
    } else if (col.biomeId === BIOME.LAGOON) {
      if (col.height <= SEA_LEVEL + 2 && pickVal < 0.32) {
        type = STRUCT_TYPE.SHIPWRECK; radius = 15; clearRadius = 15;
        extra = { tilted: hashCoords(this.seed, rx, rz, 521) > 0.45, chestCount: 1 + ((hashCoords(this.seed, rx, rz, 523) * 3) | 0) };
      } else if (pickVal < 0.66) {
        type = STRUCT_TYPE.JUNGLE_TEMPLE; radius = 16; clearRadius = 16;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34;
      } else {
        type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize };
      }
    } else if (col.biomeId === BIOME.SWAMP) {
      if (pickVal < 0.62) {
        type = STRUCT_TYPE.WITCH_HUT;
        y = Math.max(SEA_LEVEL + 1, col.height);
        radius = 14; clearRadius = 14;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize };
      } else {
        type = STRUCT_TYPE.VILLAGE; y = Math.max(SEA_LEVEL + 2, col.height); radius = 34; clearRadius = 34;
      }
    } else if (col.biomeId === BIOME.ALPINE) {
      if (pickVal < 0.48) {
        type = STRUCT_TYPE.IGLOO; radius = 12; clearRadius = 12;
        extra = { hasBasement: hashCoords(this.seed, rx, rz, 541) < 0.50 };
      } else if (pickVal < 0.68) {
        type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34;
      } else if (pickVal < 0.80) {
        type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize };
      } else {
        type = STRUCT_TYPE.BRIDGE; radius = 14; clearRadius = 14;
      }
    } else if (col.biomeId === BIOME.SAVANNA) {
      if (pickVal < 0.48) {
        type = STRUCT_TYPE.BADLANDS_MINE; radius = 28; clearRadius = 26;
      } else if (pickVal < 0.76) {
        type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34;
      } else {
        type = STRUCT_TYPE.PILLAGER_OUTPOST; radius = 20; clearRadius = 20;
      }
    } else if (col.biomeId === BIOME.AUTUMN) {
      if (pickVal < 0.34) { type = STRUCT_TYPE.WOODLAND_MANSION; radius = 20; clearRadius = 20; }
      else if (pickVal < 0.60) { type = STRUCT_TYPE.TRAIL_RUINS; radius = 14; clearRadius = 14; }
      else if (pickVal < 0.78) { type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34; }
      else { type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize }; }
    } else if (col.biomeId === BIOME.SAKURA) {
      if (pickVal < 0.44) { type = STRUCT_TYPE.PAGODA; radius = 15; clearRadius = 15; }
      else if (pickVal < 0.72) { type = STRUCT_TYPE.VILLAGE; radius = 34; clearRadius = 34; }
      else { type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize }; }
    } else if (col.biomeId === BIOME.VOLCANIC) {
      if (pickVal < 0.46) { type = STRUCT_TYPE.RUINED_PORTAL; radius = 12; clearRadius = 12; }
      else if (pickVal < 0.76) { type = STRUCT_TYPE.MINESHAFT; const m = assignMineTier(); y = m.y; radius = m.radius; clearRadius = m.clearRadius; extra = { mineSize: m.mineSize }; }
      else { type = STRUCT_TYPE.WAYSTONE; radius = 12; clearRadius = 12; }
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

  getNearestStructureOfTypes(wx, wz, typeList, regionRadius = 16, predicate = null) {
    const crx = Math.floor(wx / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(wz / (REGION_CHUNKS * CHUNK_SIZE));
    let best = null;
    let bestD2 = Infinity;
    for (let dz = -regionRadius; dz <= regionRadius; dz++) {
      for (let dx = -regionRadius; dx <= regionRadius; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st || (typeList && typeList.length > 0 && !typeList.includes(st.type))) continue;
        if (predicate && !predicate(st)) continue;
        const d2 = (st.x - wx) ** 2 + (st.z - wz) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = st;
        }
      }
    }
    return best;
  }

  // Stamp EVERY overlapping structure deterministically into chunk (cx, cz) — ZERO chunk-boundary slicing!
  stampChunk(cx, cz, chunkBlocks, chunkMetaOrCb, maybeCb) {
    let chunkMeta = null;
    let onChestPlaced = null;
    if (typeof chunkMetaOrCb === 'function') {
      onChestPlaced = chunkMetaOrCb;
    } else {
      chunkMeta = chunkMetaOrCb || null;
      onChestPlaced = maybeCb || null;
    }

    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE - 1;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE - 1;

    const crx = Math.floor(minX / (REGION_CHUNKS * CHUNK_SIZE));
    const crz = Math.floor(minZ / (REGION_CHUNKS * CHUNK_SIZE));

    const getB = (wx, wy, wz) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 0 || wy >= CHUNK_HEIGHT) return -1;
      return chunkBlocks[(wy * CHUNK_SIZE + (wz - minZ)) * CHUNK_SIZE + (wx - minX)];
    };

    const setB = (wx, wy, wz, id, meta = 0) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 1 || wy >= CHUNK_HEIGHT - 1) return;
      const idx = (wy * CHUNK_SIZE + (wz - minZ)) * CHUNK_SIZE + (wx - minX);
      chunkBlocks[idx] = id;
      if (chunkMeta) chunkMeta[idx] = meta & 255;
    };

    // Deep auto-filled solid foundations downward (up to 28 blocks) so buildings NEVER float on hillsides!
    const fillFoundation = (wx, topY, wz, blockId) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ) return;
      const lx = wx - minX;
      const lz = wz - minZ;
      for (let y = topY - 1; y >= Math.max(2, topY - 28); y--) {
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
        if (chunkMeta) chunkMeta[idx] = 0;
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

    // Strict cleanup helper: cobwebs ONLY attach adjacent to solid blocks (ZERO floating cobwebs!)
    const placeCobwebSafe = (wx, wy, wz) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 2 || wy >= CHUNK_HEIGHT - 2) return;
      if (getB(wx, wy, wz) !== B.AIR) return;
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (let i = 0; i < 6; i++) {
        const nb = getB(wx + dirs[i][0], wy + dirs[i][1], wz + dirs[i][2]);
        if (nb > 0 && isSolidBlock(nb)) {
          setB(wx, wy, wz, B.COBWEB);
          return;
        }
      }
    };

    // Unified Doorway Helper: aligns entrance threshold, clears interior 2x2x3 entry vestibule,
    // builds leveled exterior landing pad + auto-steps if raised, and places door LAST!
    const carveAndAlignDoorway = (doorX, floorY, doorZ, dirX, dirZ, opts = {}) => {
      const doorW = opts.doorWidth ?? 1;
      const doorH = opts.doorHeight ?? 2;
      const placeDoor = opts.placeDoor !== false;
      const padBlock = opts.padBlock ?? B.COBBLESTONE;
      const stairBlock = opts.stairBlock ?? B.COBBLE_STAIRS;
      const foundBlock = opts.foundBlock ?? B.COBBLESTONE;
      const porchTorches = opts.porchTorches !== false;
      const interiorDepth = opts.interiorDepth ?? 2;
      const floorBlock = opts.floorBlock ?? padBlock;

      const px = -dirZ, pz = dirX; // lateral axis along the wall
      const wStart = -Math.floor((doorW - 1) / 2);
      const wEnd = wStart + doorW - 1;
      const padHalfW = Math.max(1, Math.ceil(doorW / 2));

      // Stair orientation pointing UP into the doorway (-dirX, -dirZ): 0=-Z, 1=+X, 2=+Z, 3=-X
      const stairMeta = dirZ === 1 ? 0 : (dirZ === -1 ? 2 : (dirX === 1 ? 3 : 1));
      const porchTorchB = dirZ === 1 ? B.TORCH_N : (dirZ === -1 ? B.TORCH_S : (dirX === 1 ? B.TORCH_W : B.TORCH_E));

      // 1. Clear doorway column + ensure solid threshold floor & foundation
      for (let w = wStart; w <= wEnd; w++) {
        const dx = doorX + px * w, dz = doorZ + pz * w;
        fillFoundation(dx, floorY, dz, foundBlock);
        setB(dx, floorY, dz, floorBlock);
        for (let y = 1; y <= Math.max(2, doorH); y++) {
          setB(dx, floorY + y, dz, B.AIR);
        }
      }

      // 2. Clear interior vestibule (2x2x3 directly behind doorway so furniture never blocks entry!)
      const intHalfW = opts.intHalfW ?? Math.min(1, padHalfW);
      for (let d = 1; d <= interiorDepth; d++) {
        for (let w = -intHalfW; w <= intHalfW; w++) {
          const ix = doorX - dirX * d + px * w;
          const iz = doorZ - dirZ * d + pz * w;
          fillFoundation(ix, floorY, iz, foundBlock);
          setB(ix, floorY, iz, floorBlock);
          for (let y = 1; y <= 3; y++) {
            const cur = getB(ix, floorY + y, iz);
            // Preserve crimson carpet inside igloo/mansion, clear everything solid/blocking
            if (cur !== B.CARPET_RED) setB(ix, floorY + y, iz, B.AIR);
          }
        }
      }

      // 3. Exterior Leveled Landing Pad (width >= 3, depth 2..3 outward) + Clear Air overhead!
      for (let d = 1; d <= 2; d++) {
        for (let w = -padHalfW; w <= padHalfW; w++) {
          const ex = doorX + dirX * d + px * w;
          const ez = doorZ + dirZ * d + pz * w;
          fillFoundation(ex, floorY, ez, foundBlock);
          setB(ex, floorY, ez, padBlock);
          for (let y = 1; y <= 5; y++) setB(ex, floorY + y, ez, B.AIR);
        }
      }

      // 4. Auto-Steps (if floorY > exterior ground) OR Smooth Approach Apron (if ground rises outside!)
      const extGroundY = this._sampleGroundY(doorX + dirX * 3, doorZ + dirZ * 3);
      if (floorY > extGroundY) {
        const drop = Math.min(5, floorY - extGroundY);
        for (let s = 1; s <= drop; s++) {
          const syStep = floorY - s;
          const d = 2 + s;
          for (let w = -padHalfW; w <= padHalfW; w++) {
            const sxStep = doorX + dirX * d + px * w;
            const szStep = doorZ + dirZ * d + pz * w;
            fillFoundation(sxStep, syStep, szStep, foundBlock);
            setB(sxStep, syStep, szStep, stairBlock, stairMeta);
            for (let y = syStep + 1; y <= floorY + 5; y++) setB(sxStep, y, szStep, B.AIR);
          }
        }
        // Clear landing directly at bottom of stairs
        const footD = 2 + drop + 1;
        for (let w = -padHalfW; w <= padHalfW; w++) {
          const fx = doorX + dirX * footD + px * w;
          const fz = doorZ + dirZ * footD + pz * w;
          const fy = this._sampleGroundY(fx, fz);
          for (let y = Math.min(fy, floorY - drop) + 1; y <= floorY + 4; y++) setB(fx, y, fz, B.AIR);
        }
      } else {
        // Level d=3 and smoothly terrace d=4..5 if hillside climbs upward outside the porch
        const climb = Math.min(3, extGroundY - floorY);
        for (let d = 3; d <= 3 + climb + 1; d++) {
          const targetY = floorY + Math.min(climb, Math.max(0, d - 3));
          for (let w = -padHalfW; w <= padHalfW; w++) {
            const ax = doorX + dirX * d + px * w;
            const az = doorZ + dirZ * d + pz * w;
            fillFoundation(ax, targetY, az, foundBlock);
            if (d === 3) setB(ax, targetY, az, padBlock);
            for (let y = targetY + 1; y <= targetY + 5; y++) setB(ax, y, az, B.AIR);
          }
        }
      }

      // 5. Place 2-block Door LAST + Flanking Porch Torches!
      if (placeDoor) {
        for (let w = wStart; w <= wEnd; w++) {
          placeDoor2(doorX + px * w, floorY + 1, doorZ + pz * w);
        }
      }
      if (porchTorches) {
        setB(doorX + dirX + px * (wStart - 1), floorY + 2, doorZ + dirZ + pz * (wStart - 1), porchTorchB);
        setB(doorX + dirX + px * (wEnd + 1), floorY + 2, doorZ + dirZ + pz * (wEnd + 1), porchTorchB);
      }
    };

    // Check 3x3 neighboring structure regions (covers +/-80..160 blocks > max structure radius 62)
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const st = this.getRegionStructure(crx + dx, crz + dz);
        if (!st) continue;
        if (st.x + st.radius < minX || st.x - st.radius > maxX || st.z + st.radius < minZ || st.z - st.radius > maxZ) {
          continue;
        }
        this._buildStructure(st, setB, getB, fillFoundation, placeChest, placeDoor2, placeCobwebSafe, carveAndAlignDoorway);
      }
    }
  }

  _buildStructure(st, setB, getB, fillFoundation, placeChest, placeDoor2, placeCobwebSafe, carveAndAlignDoorway) {
    const { x: sx, z: sz, type } = st;
    const sampleY = (wx, wz) => this._sampleGroundY(wx, wz);

    // =========================================================================
    // 1. NON-REPETITIVE PROCEDURAL VILLAGES (Zero Overlap, Entrance-Aligned Floors,
    //    Complete Sealed Walls/Roofs, Bright Lit Interiors, Auto-Steps!)
    // =========================================================================
    if (type === STRUCT_TYPE.VILLAGE || type === STRUCT_TYPE.DESERT_VILLAGE) {
      const desert = type === STRUCT_TYPE.DESERT_VILLAGE;
      const pal = getVillagePalette(st.biomeId, desert);
      const layout = this._planVillageLayout(st);
      const roadLen = layout.roadHalfLen;
      const sy = st.y;

      // 1A. Crossroads streets FIRST (buildings sit cleanly flanking roads!)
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

      // Street lamp posts at clean non-overlapping intersections
      for (const [lx, lz] of [[sx + 4, sz + 4], [sx - 4, sz - 4], [sx + 16, sz + 3], [sx - 16, sz - 3], [sx + 3, sz - 15], [sx - 3, sz + 15]]) {
        const ly = sampleY(lx, lz);
        fillFoundation(lx, ly, lz, pal.found);
        setB(lx, ly, lz, pal.wallLow);
        for (let cy = 1; cy <= 6; cy++) setB(lx, ly + cy, lz, B.AIR);
        setB(lx, ly + 1, lz, B.OAK_FENCE);
        setB(lx, ly + 2, lz, B.OAK_FENCE);
        setB(lx, ly + 3, lz, pal.corner);
        setB(lx, ly + 3, lz + 1, B.TORCH_N);
        setB(lx, ly + 3, lz - 1, B.TORCH_S);
        setB(lx + 1, ly + 3, lz, B.TORCH_W);
        setB(lx - 1, ly + 3, lz, B.TORCH_E);
      }

      const buildBoxHouse = (bld, role) => {
        const { hx, hz, halfW, halfD, wallH, doorFace, floorY: hy, doorX, doorZ } = bld;
        const fv = doorFaceVec(doorFace);
        const roofPeak = pal.flatRoof ? (wallH + 3) : (wallH + halfD + 3);

        // STEP 1 & 2: Clear ENTIRE footprint + roof overhang air, auto-fill solid foundation downward
        for (let dx = -halfW - 1; dx <= halfW + 1; dx++) {
          for (let dz = -halfD - 1; dz <= halfD + 1; dz++) {
            fillFoundation(hx + dx, hy, hz + dz, pal.found);
            const inside = Math.abs(dx) <= halfW && Math.abs(dz) <= halfD;
            setB(hx + dx, hy, hz + dz, inside ? pal.floor : pal.wallLow);
            for (let y = 1; y <= roofPeak + 2; y++) setB(hx + dx, hy + y, hz + dz, B.AIR);
          }
        }

        // STEP 3: Complete 4 closed walls, sealed corners & glass windows
        const isDoorCol = (dx, dz) => (hx + dx === doorX && hz + dz === doorZ);
        for (let y = 1; y <= wallH; y++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            for (let dz = -halfD; dz <= halfD; dz++) {
              const onWall = Math.abs(dx) === halfW || Math.abs(dz) === halfD;
              const corner = Math.abs(dx) === halfW && Math.abs(dz) === halfD;
              if (!onWall) continue;
              if (isDoorCol(dx, dz) && (y === 1 || y === 2)) continue;
              const isWinY = y === 2 || (wallH >= 7 && y === 6);
              if (!corner && isWinY && (Math.abs(dx) === 2 || (Math.abs(dx) === halfW && dz === 0) || (Math.abs(dz) === halfD && dx === 0))) {
                setB(hx + dx, hy + y, hz + dz, B.GLASS);
              } else if (corner) {
                setB(hx + dx, hy + y, hz + dz, pal.corner);
              } else {
                setB(hx + dx, hy + y, hz + dz, (y === 1 || y === 5) ? pal.wallLow : pal.wallHi);
              }
            }
          }
        }

        // Complete intact roof (with sealed gable ends & overhang!)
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
              if (Math.abs(dx) === halfW && r > 0 && r < roofLayers) {
                for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) {
                  setB(hx + dx, hy + wallH + r, hz + dz, pal.planks);
                }
              }
            }
          }
        }

        // Tailored Furnished & Brightly Lit Interiors (abundant torches + high lanterns so hostiles stay out!)
        // Place corner furniture strictly away from doorway vestibule!
        const backZ = doorFace === 's' ? (-halfD + 1) : (doorFace === 'n' ? (halfD - 1) : (-halfD + 1));
        const farX = doorFace === 'e' ? (-halfW + 1) : (halfW - 1);
        const nearX = -farX;

        if (role === 'blacksmith') {
          setB(hx + nearX, hy + 1, hz + backZ, B.FURNACE_LIT);
          setB(hx + nearX + (nearX < 0 ? 1 : -1), hy + 1, hz + backZ, B.FURNACE_LIT);
          setB(hx + farX, hy + 1, hz + backZ, B.LAVA);
          setB(hx + farX, hy + 2, hz + backZ, B.IRON_BARS);
          setB(hx + farX + (farX > 0 ? -1 : 1), hy + 1, hz + backZ, B.COBBLESTONE);
          placeChest(hx + nearX, hy + 1, hz - backZ, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else if (role === 'two_story_house') {
          // Ground floor ceiling = hy + 4 (leaving 3 full walkable blocks hy+1..hy+3!)
          for (let dx = -halfW + 1; dx <= halfW - 1; dx++) {
            for (let dz = -halfD + 1; dz <= halfD - 1; dz++) {
              if (dx === nearX && dz === backZ) continue;
              setB(hx + dx, hy + 4, hz + dz, pal.planks);
            }
          }
          for (let ly = 1; ly <= 5; ly++) setB(hx + nearX, hy + ly, hz + backZ, B.LADDER);
          setB(hx + farX, hy + 1, hz + backZ, B.CRAFTING_TABLE);
          setB(hx + farX + (farX > 0 ? -1 : 1), hy + 1, hz + backZ, B.FURNACE_LIT);
          // Upstairs bedroom + scholar shelves
          setB(hx + farX, hy + 5, hz + backZ, B.BOOKSHELF);
          setB(hx + farX + (farX > 0 ? -1 : 1), hy + 5, hz + backZ, B.BOOKSHELF);
          setB(hx + nearX, hy + 5, hz - backZ, B.BED_HEAD);
          setB(hx + nearX + (nearX < 0 ? 1 : -1), hy + 5, hz - backZ, B.BED_FOOT);
          placeChest(hx + farX, hy + 5, hz - backZ, type);
          // Bright upper torches + high ceiling lantern (never low head-bonk lanterns!)
          setB(hx - halfW + 1, hy + 6, hz, B.TORCH_W);
          setB(hx + halfW - 1, hy + 6, hz, B.TORCH_E);
          setB(hx, hy + wallH, hz, B.LANTERN);
        } else {
          setB(hx + nearX, hy + 1, hz + backZ, B.CRAFTING_TABLE);
          setB(hx + farX, hy + 1, hz + backZ, B.FURNACE_LIT);
          if (doorFace === 's' || doorFace === 'n') {
            // Hug outer side wall farX along Z so bed stays 100% outside the central doorway vestibule!
            const bedZ2 = -backZ > 0 ? (-backZ - 1) : (-backZ + 1);
            setB(hx + farX, hy + 1, hz - backZ, B.BED_HEAD);
            setB(hx + farX, hy + 1, hz + bedZ2, B.BED_FOOT);
          } else {
            // Hug outer wall -backZ along X when door faces East/West
            setB(hx + farX, hy + 1, hz - backZ, B.BED_HEAD);
            setB(hx + farX + (farX > 0 ? -1 : 1), hy + 1, hz - backZ, B.BED_FOOT);
          }
          placeChest(hx + nearX, hy + 1, hz - backZ, type);
          setB(hx, hy + wallH, hz, B.LANTERN);
        }

        // Bright ground-floor interior wall torches on side walls (y = hy + 3, well above head height!)
        setB(hx - halfW + 1, hy + 3, hz, B.TORCH_W);
        setB(hx + halfW - 1, hy + 3, hz, B.TORCH_E);
        setB(hx, hy + 3, hz - halfD + 1, B.TORCH_N);
        setB(hx, hy + 3, hz + halfD - 1, B.TORCH_S);

        // STEP 4: Unified Doorway Alignment, Landing Pad, Auto-Steps & Door LAST!
        carveAndAlignDoorway(doorX, hy, doorZ, fv.dx, fv.dz, {
          doorWidth: 1,
          doorHeight: 2,
          placeDoor: true,
          padBlock: pal.road,
          floorBlock: pal.floor,
          stairBlock: pal.stair,
          foundBlock: pal.found,
          porchTorches: true,
          interiorDepth: 2,
          intHalfW: 1,
        });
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
          for (let dx = -3; dx <= 3; dx++) {
            for (let dz = -3; dz <= 3; dz++) {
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
        } else if (bld.kind === 'small_house' || bld.kind === 'two_story_house' || bld.kind === 'blacksmith') {
          buildBoxHouse(bld, bld.kind);
        } else if (bld.kind === 'watchtower') {
          const ty = bld.floorY;
          const H = bld.wallH;
          const fv = doorFaceVec(bld.doorFace);
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              fillFoundation(bx + dx, ty, bz + dz, pal.found);
              setB(bx + dx, ty, bz + dz, pal.wallLow);
              for (let y = 1; y <= H + 4; y++) setB(bx + dx, ty + y, bz + dz, B.AIR);
            }
          }
          for (let y = 1; y <= H; y++) {
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
                const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
                if (!edge) continue;
                if (bx + dx === bld.doorX && bz + dz === bld.doorZ && (y === 1 || y === 2)) continue;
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
          setB(bx + 1, ty + 3, bz, B.TORCH_E);
          setB(bx + 1, ty + 7, bz, B.TORCH_E);
          placeChest(bx + 1, ty + H, bz + 1, type);
          setB(bx, ty + H + 1, bz, B.LANTERN);

          carveAndAlignDoorway(bld.doorX, ty, bld.doorZ, fv.dx, fv.dz, {
            doorWidth: 1, doorHeight: 2, placeDoor: true,
            padBlock: pal.road, floorBlock: pal.wallLow, stairBlock: pal.stair, foundBlock: pal.found,
            porchTorches: true, interiorDepth: 1, intHalfW: 0,
          });
        } else if (bld.kind === 'animal_pen') {
          const py = bld.floorY;
          for (let dx = -bld.halfW; dx <= bld.halfW; dx++) {
            for (let dz = -bld.halfD; dz <= bld.halfD; dz++) {
              const border = Math.abs(dx) === bld.halfW || Math.abs(dz) === bld.halfD;
              fillFoundation(bx + dx, py, bz + dz, pal.found);
              setB(bx + dx, py, bz + dz, border ? pal.wallLow : B.GRASS);
              for (let y = 1; y <= 6; y++) setB(bx + dx, py + y, bz + dz, B.AIR);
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
          setB(bx - 2, py, bz, B.WATER);
          setB(bx - 2, py - 1, bz, pal.found);
          setB(bx + 2, py + 1, bz - 1, B.HAY_BALE);
          setB(bx + 2, py + 1, bz, B.HAY_BALE);
          setB(bx + 2, py + 2, bz, B.HAY_BALE);
        } else if (bld.kind === 'farm_plot') {
          const fy = bld.floorY;
          const [cropA, cropB, isRice] = cropPairs[bld.cropIdx % cropPairs.length];
          for (let dx = -bld.halfW; dx <= bld.halfW; dx++) {
            for (let dz = -bld.halfD; dz <= bld.halfD; dz++) {
              const border = Math.abs(dx) === bld.halfW || Math.abs(dz) === bld.halfD;
              fillFoundation(bx + dx, fy, bz + dz, pal.found);
              for (let cy = 1; cy <= 5; cy++) setB(bx + dx, fy + cy, bz + dz, B.AIR);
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
                  setB(bx + dx, fy, bz + dz, B.FARMLAND, 1);
                  const stage = 3 + (((Math.abs(bx + dx) * 7 + Math.abs(bz + dz) * 13 + bld.cropIdx) | 0) % 5);
                  setB(bx + dx, fy + 1, bz + dz, B.CROP_RICE, stage);
                }
              } else {
                if (dx === 0) {
                  setB(bx + dx, fy, bz + dz, B.WATER);
                  setB(bx + dx, fy - 1, bz + dz, B.DIRT);
                } else {
                  setB(bx + dx, fy, bz + dz, B.FARMLAND, 1);
                  const stage = 3 + (((Math.abs(bx + dx) * 11 + Math.abs(bz + dz) * 17 + bld.cropIdx) | 0) % 5);
                  setB(bx + dx, fy + 1, bz + dz, dx < 0 ? cropA : cropB, stage);
                }
              }
            }
          }
        }
      }
      return;
    }

    // =========================================================================
    // 2. DESERT PYRAMID (Full Slope Air Clearing, Entrance-Aligned Floor,
    //    Twin Towers, 4 Chests, Center Stone Pressure Plate over 3x3 TNT Trap!)
    // =========================================================================
    if (type === STRUCT_TYPE.PYRAMID) {
      const baseR = 9;
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + baseR, 0, 1);
      st.alignedY = sy;

      // Clear full exterior volume above dunes so sand NEVER clips or buries the pyramid!
      for (let dx = -baseR - 1; dx <= baseR + 1; dx++) {
        for (let dz = -baseR - 1; dz <= baseR + 2; dz++) {
          for (let y = 1; y <= baseR + 4; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let step = 0; step <= baseR; step++) {
        const r = baseR - step;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const onEdge = Math.abs(dx) === r || Math.abs(dz) === r;
            if (step === 0) {
              fillFoundation(sx + dx, sy, sz + dz, B.SANDSTONE);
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
      // Interior archway corridor into central chamber
      for (let dz = 4; dz <= 9; dz++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx - 1, sy + y, sz + dz, B.AIR);
          setB(sx, sy + y, sz + dz, B.AIR);
          setB(sx + 1, sy + y, sz + dz, B.AIR);
        }
      }
      for (const [px, pz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) setB(sx + px, sy, sz + pz, B.TERRACOTTA);
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        for (let y = 1; y <= 4; y++) setB(sx + px, sy + y, sz + pz, B.CARVED_STONE);
        setB(sx + px, sy + 5, sz + pz, B.GLOWSTONE);
      }

      // HIDDEN UNDERGROUND TREASURE CHAMBER (-9 blocks below pyramid floor!)
      const pitFloor = Math.max(5, sy - 9);
      for (let y = pitFloor + 3; y < sy; y++) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const wall = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            setB(sx + dx, y, sz + dz, wall ? B.SANDSTONE_BRICKS : B.AIR);
          }
        }
      }
      for (let y = pitFloor - 2; y <= pitFloor + 3; y++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            const wall = Math.abs(dx) === 3 || Math.abs(dz) === 3;
            if (y === pitFloor - 2) setB(sx + dx, y, sz + dz, B.SANDSTONE_BRICKS);
            else if (y === pitFloor - 1) setB(sx + dx, y, sz + dz, (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) ? B.TNT : B.SANDSTONE);
            else if (y === pitFloor) setB(sx + dx, y, sz + dz, B.SANDSTONE_BRICKS);
            else if (wall) setB(sx + dx, y, sz + dz, y === pitFloor + 2 ? B.TERRACOTTA : B.SANDSTONE_BRICKS);
            else setB(sx + dx, y, sz + dz, B.AIR);
          }
        }
      }
      setB(sx, pitFloor + 1, sz, B.PRESSURE_PLATE);
      placeChest(sx - 2, pitFloor + 1, sz, type);
      placeChest(sx + 2, pitFloor + 1, sz, type);
      placeChest(sx, pitFloor + 1, sz - 2, type);
      placeChest(sx, pitFloor + 1, sz + 2, type);

      // Unified aligned entrance pad + auto-steps LAST!
      carveAndAlignDoorway(sx, sy, sz + baseR, 0, 1, {
        doorWidth: 3, doorHeight: 3, placeDoor: false,
        padBlock: B.SANDSTONE_BRICKS, floorBlock: B.SANDSTONE_BRICKS,
        stairBlock: B.STONE_BRICK_STAIRS, foundBlock: B.SANDSTONE,
        porchTorches: true, interiorDepth: 2, intHalfW: 1,
      });
      return;
    }

    // =========================================================================
    // 3. DESERT WELL
    // =========================================================================
    if (type === STRUCT_TYPE.DESERT_WELL) {
      const sy = st.y;
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let y = 1; y <= 7; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.SANDSTONE);
          const isBasin = (dx === 0 && Math.abs(dz) <= 1) || (dz === 0 && Math.abs(dx) <= 1);
          setB(sx + dx, sy, sz + dz, isBasin ? B.WATER : B.SANDSTONE);
          setB(sx + dx, sy - 1, sz + dz, B.SANDSTONE);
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
      placeChest(sx, sy - 2, sz, type);
      return;
    }

    // =========================================================================
    // 4. PILLAGER OUTPOST (Aligned Tower Doorway, Complete Battlements, 2 Tents, Cage, Scarecrow)
    // =========================================================================
    if (type === STRUCT_TYPE.PILLAGER_OUTPOST) {
      const H = 13;
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + 3, 0, 1);
      st.alignedY = sy;

      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, Math.abs(dx) <= 3 && Math.abs(dz) <= 3 ? B.SPRUCE_PLANKS : B.COBBLESTONE);
          for (let y = 1; y <= H + 6; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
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
            for (let y = 1; y <= 5; y++) setB(tx + dx, ty + y, tz + dz, B.AIR);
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
          for (let y = 1; y <= 5; y++) {
            const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            if (y === 4) setB(cx + dx, cy + y, cz + dz, B.SPRUCE_PLANKS);
            else if (y <= 3 && corner) setB(cx + dx, cy + y, cz + dz, B.SPRUCE_LOG);
            else if (y <= 3 && edge) setB(cx + dx, cy + y, cz + dz, B.IRON_BARS);
            else setB(cx + dx, cy + y, cz + dz, B.AIR);
          }
        }
      }

      // Hay & Pumpkin Target Scarecrow (Northeast)
      const scx = sx + 8, scz = sz - 7, scy = sampleY(scx, scz);
      fillFoundation(scx, scy, scz, B.DIRT);
      for (let y = 1; y <= 5; y++) setB(scx, scy + y, scz, B.AIR);
      setB(scx, scy + 1, scz, B.OAK_FENCE);
      setB(scx, scy + 2, scz, B.HAY_BALE);
      setB(scx - 1, scy + 2, scz, B.OAK_FENCE);
      setB(scx + 1, scy + 2, scz, B.OAK_FENCE);
      setB(scx, scy + 3, scz, B.JACK_O_LANTERN);

      // Unified aligned doorway + landing pad + steps LAST!
      carveAndAlignDoorway(sx, sy, sz + 3, 0, 1, {
        doorWidth: 1, doorHeight: 2, placeDoor: true,
        padBlock: B.COBBLESTONE, floorBlock: B.SPRUCE_PLANKS,
        stairBlock: B.COBBLE_STAIRS, foundBlock: B.COBBLESTONE,
        porchTorches: true, interiorDepth: 2, intHalfW: 1,
      });
      return;
    }

    // =========================================================================
    // 5. JUNGLE TEMPLE (Aligned Entrance, Unobstructed Archway, 3-Lever Vault!)
    // =========================================================================
    if (type === STRUCT_TYPE.JUNGLE_TEMPLE) {
      const W = 6, D = 7;
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + D, 0, 1);
      st.alignedY = sy;

      // Clear full volume above temple so jungle hills/vines NEVER clip roof or doorway
      for (let dx = -W - 1; dx <= W + 1; dx++) {
        for (let dz = -D - 1; dz <= D + 2; dz++) {
          for (let y = 1; y <= 12; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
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
      // Drape vines across temple exterior (NEVER across front doorway dx = -2..2 on +Z!)
      for (let dx = -W; dx <= W; dx += 3) {
        for (let y = 1; y <= 4; y++) {
          if (Math.abs(dx) > 2) setB(sx + dx, sy + y, sz + D + 1, B.VINE);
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
      setB(sx + 3, sy + 1, sz + 2, B.COBWEB);
      setB(sx + 3, sy + 1, sz, B.PRESSURE_PLATE);
      setB(sx + 3, sy - 1, sz, B.TNT);
      setB(sx + 3, sy + 2, sz - 2, B.COBWEB);
      placeChest(sx + 4, sy + 1, sz - 5, type);

      for (let dz = -1; dz <= 1; dz++) {
        setB(sx - 5, sy + 2, sz + dz * 2, B.CARVED_STONE);
        setB(sx - 4, sy + 2, sz + dz * 2, B.LEVER);
      }
      for (let dx = -5; dx <= -1; dx++) {
        for (let y = 1; y <= 4; y++) {
          const isSecretDoor = dx === -3 && (y === 1 || y === 2);
          setB(sx + dx, sy + y, sz - 3, isSecretDoor ? B.CARVED_STONE : B.MOSSY_BRICKS);
        }
      }
      setB(sx - 3, sy + 1, sz - 5, B.GOLD_BLOCK);
      placeChest(sx - 2, sy + 1, sz - 5, type);
      setB(sx - 3, sy + 4, sz - 5, B.LANTERN);
      setB(sx, sy + 4, sz + 4, B.LANTERN);

      carveAndAlignDoorway(sx, sy, sz + D, 0, 1, {
        doorWidth: 3, doorHeight: 3, placeDoor: false,
        padBlock: B.MOSSY_BRICKS, floorBlock: B.MOSS_STONE,
        stairBlock: B.COBBLE_STAIRS, foundBlock: B.MOSS_STONE,
        porchTorches: true, interiorDepth: 2, intHalfW: 1,
      });
      return;
    }

    // =========================================================================
    // 6. SWAMP WITCH HUT (Elevated Stilt Hut, Clear Stairs, Complete Roof!)
    // =========================================================================
    if (type === STRUCT_TYPE.WITCH_HUT) {
      const sy = st.y;
      const floorY = sy + 2;
      // Clear entire hut + front stair corridor first
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 10; dz++) {
          for (let y = 1; y <= 11; y++) setB(sx + dx, floorY + y, sz + dz, B.AIR);
        }
      }
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [-3, 5], [3, 5]]) {
        for (let y = sy - 5; y <= floorY; y++) setB(sx + px, y, sz + pz, B.SWAMP_LOG);
        fillFoundation(sx + px, sy - 5, sz + pz, B.SWAMP_LOG);
      }
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 5; dz++) {
          setB(sx + dx, floorY, sz + dz, B.WITCHWOOD_PLANKS);
        }
      }
      // Clean walk-up front stairs descending smoothly from porch to swamp ground
      for (let step = 1; step <= 3; step++) {
        const syS = floorY - step;
        for (const ox of [-1, 0]) {
          fillFoundation(sx + ox, syS, sz + 5 + step, B.SWAMP_LOG);
          setB(sx + ox, syS, sz + 5 + step, B.OAK_STAIRS, 0); // faces -Z (UP into hut!)
          for (let y = syS + 1; y <= floorY + 5; y++) setB(sx + ox, y, sz + 5 + step, B.AIR);
        }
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
      for (let r = 0; r <= 4; r++) {
        const zOff = 4 - r;
        for (let dx = -4; dx <= 4; dx++) {
          setB(sx + dx, floorY + 4 + r, sz - zOff, B.ROOF_SHINGLES);
          setB(sx + dx, floorY + 4 + r, sz + zOff, B.ROOF_SHINGLES);
          if (Math.abs(dx) === 3 && r > 0 && r < 4) {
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
      setB(sx, floorY + 3, sz - 2, B.TORCH_N);
      // Place door + porch torches cleanly LAST
      setB(sx, floorY + 1, sz + 3, B.DOOR_CLOSED);
      setB(sx, floorY + 2, sz + 3, B.DOOR_TOP_CLOSED);
      setB(sx - 1, floorY + 2, sz + 4, B.TORCH_N);
      setB(sx + 1, floorY + 2, sz + 4, B.TORCH_N);
      return;
    }

    // =========================================================================
    // 7. SNOWY ALPINE IGLOO (Aligned Entry, Sealed Snow Dome, 50% Secret Lab!)
    // =========================================================================
    if (type === STRUCT_TYPE.IGLOO) {
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + 4, 0, 1);
      st.alignedY = sy;

      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 6; dz++) {
          for (let y = 1; y <= 7; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 4; dz++) {
          if (dz <= 3 && dx * dx + dz * dz > 13) continue;
          if (dz === 4 && Math.abs(dx) > 1) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.SNOW_BLOCK);
          setB(sx + dx, sy, sz + dz, B.SNOW_BLOCK);
        }
      }
      // Completely sealed Snow Dome + Ice Windows
      for (let y = 1; y <= 4; y++) {
        const maxR2 = y <= 2 ? 13 : (y === 3 ? 10 : 5);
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
      // Entrance snow vestibule (+Z)
      for (let y = 1; y <= 2; y++) {
        setB(sx - 1, sy + y, sz + 4, B.SNOW_BLOCK);
        setB(sx + 1, sy + y, sz + 4, B.SNOW_BLOCK);
      }
      setB(sx - 1, sy + 3, sz + 4, B.SNOW_BLOCK);
      setB(sx, sy + 3, sz + 4, B.SNOW_BLOCK);
      setB(sx + 1, sy + 3, sz + 4, B.SNOW_BLOCK);

      // Cozy Bright Igloo Interior
      setB(sx - 2, sy + 1, sz - 1, B.BED_HEAD);
      setB(sx - 2, sy + 1, sz, B.BED_FOOT);
      setB(sx + 2, sy + 1, sz - 1, B.FURNACE_LIT);
      setB(sx + 2, sy + 1, sz, B.CRAFTING_TABLE);
      setB(sx, sy + 2, sz - 2, B.TORCH_N);
      for (let dz = -1; dz <= 2; dz++) setB(sx, sy + 1, sz + dz, B.CARPET_RED);

      if (st.hasBasement) {
        const labY = Math.max(6, sy - 11);
        setB(sx, sy, sz, B.TRAPDOOR);
        for (let y = labY + 3; y < sy; y++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx === 0 && dz === 0) setB(sx, y, sz, B.LADDER);
              else setB(sx + dx, y, sz + dz, ((dx + dz + y) % 4 === 0) ? B.MOSSY_BRICKS : B.STONE_BRICKS);
            }
          }
        }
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

      // Align exterior snow landing pad & auto-steps LAST (zero digging through snowdrifts!)
      carveAndAlignDoorway(sx, sy, sz + 4, 0, 1, {
        doorWidth: 1, doorHeight: 2, placeDoor: false,
        padBlock: B.SNOW_BLOCK, floorBlock: B.SNOW_BLOCK,
        stairBlock: B.COBBLE_STAIRS, foundBlock: B.SNOW_BLOCK,
        porchTorches: false, interiorDepth: 1, intHalfW: 0,
      });
      return;
    }

    // =========================================================================
    // 8. BADLANDS SURFACE MINESHAFT (Dark-Wood Exposed Surface Corridors with
    //    4-Block High Arches, Intact Surface Rails, High-Altitude Gold Ore & Spires!)
    // =========================================================================
    if (type === STRUCT_TYPE.BADLANDS_MINE) {
      const sy = st.y;
      // Dramatic Layered Terracotta Spires flanking the open-air mine!
      for (const [ox, oz, spireH, rad] of [[-14, -12, 16, 4], [15, -10, 14, 3], [-12, 13, 12, 3], [13, 13, 17, 4]]) {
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

      // Main East-West dark-wood surface mineshaft rail line (4-block arch clearance, NO low lanterns!)
      for (let d = -18; d <= 18; d++) {
        const wx = sx + d;
        for (let w = -1; w <= 1; w++) {
          const wz = sz + w;
          fillFoundation(wx, sy, wz, B.SPRUCE_LOG);
          setB(wx, sy, wz, B.SPRUCE_PLANKS);
          for (let y = 1; y <= 5; y++) setB(wx, sy + y, wz, B.AIR);
        }
        // Intact surface rails across the open mesa
        setB(wx, sy + 1, sz, B.RAIL);
        // Dark-wood 4-block-high support arches every 4 blocks (pillars y+1..y+3, crossbeam y+4, wall torch y+3!)
        if (Math.abs(d) % 4 === 2) {
          for (let y = 1; y <= 3; y++) {
            setB(wx, sy + y, sz - 2, B.OAK_FENCE);
            setB(wx, sy + y, sz + 2, B.OAK_FENCE);
          }
          fillFoundation(wx, sy, sz - 2, B.SPRUCE_LOG);
          fillFoundation(wx, sy, sz + 2, B.SPRUCE_LOG);
          setB(wx, sy, sz - 2, B.SPRUCE_LOG);
          setB(wx, sy, sz + 2, B.SPRUCE_LOG);
          for (let w = -2; w <= 2; w++) setB(wx, sy + 4, sz + w, B.SPRUCE_PLANKS);
          if (Math.abs(d) % 8 === 2) setB(wx, sy + 3, sz - 1, B.TORCH_N);
        }
        // High-altitude exposed Gold Ore seams flanking the mesa cut!
        if (Math.abs(d) % 2 === 0) {
          setB(wx, sy + 1, sz - 3, (Math.abs(d) % 4 === 0) ? B.GOLD_ORE : B.TERRACOTTA);
          setB(wx, sy + 2, sz + 3, (Math.abs(d) % 6 === 0) ? B.GOLD_ORE : B.TERRACOTTA);
        }
      }

      // North & South surface rail spurs into rich mesa Gold Ore outcrops!
      for (let dz = -14; dz <= 12; dz++) {
        if (Math.abs(dz) <= 1) continue;
        const wz = sz + dz;
        for (let dx = -1; dx <= 1; dx++) {
          fillFoundation(sx + dx, sy, wz, B.SPRUCE_LOG);
          setB(sx + dx, sy, wz, B.SPRUCE_PLANKS);
          for (let y = 1; y <= 5; y++) setB(sx + dx, sy + y, wz, B.AIR);
        }
        setB(sx, sy + 1, wz, B.RAIL);
        if (Math.abs(dz) % 4 === 2) {
          for (let y = 1; y <= 3; y++) {
            setB(sx - 2, sy + y, wz, B.OAK_FENCE);
            setB(sx + 2, sy + y, wz, B.OAK_FENCE);
          }
          for (let w = -2; w <= 2; w++) setB(sx + w, sy + 4, wz, B.SPRUCE_PLANKS);
          if (Math.abs(dz) % 8 === 2) setB(sx + 1, sy + 3, wz, B.TORCH_E);
        }
      }

      // Rich surface Gold Ore wall face at North spur end + supply chests + attached cobwebs
      for (let dx = -2; dx <= 2; dx++) {
        for (let y = 1; y <= 3; y++) {
          setB(sx + dx, sy + y, sz - 15, ((dx + y) & 1) === 0 ? B.GOLD_ORE : B.TERRACOTTA);
        }
      }
      setB(sx - 2, sy + 1, sz - 1, B.CRAFTING_TABLE);
      setB(sx - 2, sy + 1, sz + 1, B.FURNACE_LIT);
      placeChest(sx + 2, sy + 1, sz - 1, type);
      placeChest(sx - 1, sy + 1, sz - 13, type);
      placeChest(sx + 1, sy + 1, sz + 11, type);
      placeCobwebSafe(sx + 1, sy + 3, sz - 6);
      placeCobwebSafe(sx - 1, sy + 3, sz + 6);
      return;
    }

    // =========================================================================
    // 9. COMPACT WOODLAND MANSION (Full Roof Clearing, Sealed Double Doors, Steps!)
    // =========================================================================
    if (type === STRUCT_TYPE.WOODLAND_MANSION) {
      const W = 9, D = 7, H = 9;
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + D, 0, 1);
      st.alignedY = sy;

      // Clear full footprint up to roof ridge peak (H + D + 3 = 19) so hills/trees NEVER slice the roof!
      for (let dx = -W - 1; dx <= W + 1; dx++) {
        for (let dz = -D - 1; dz <= D + 2; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.COBBLESTONE);
          setB(sx + dx, sy, sz + dz, (Math.abs(dx) <= W && Math.abs(dz) <= D) ? B.SPRUCE_PLANKS : B.COBBLESTONE);
          for (let y = 1; y <= H + D + 4; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      // Exterior 2-story walls
      for (let y = 1; y <= H; y++) {
        for (let dx = -W; dx <= W; dx++) {
          for (let dz = -D; dz <= D; dz++) {
            const onWall = Math.abs(dx) === W || Math.abs(dz) === D;
            const pillar = (Math.abs(dx) === W || dx === 0 || Math.abs(dx) === 4) && (Math.abs(dz) === D || dz === 0);
            if (!onWall) continue;
            if (dz === D && (dx === -1 || dx === 0) && y <= 2) continue; // Clean contiguous double doors!
            const isWin = (y === 2 || y === 3 || y === 6 || y === 7) && !pillar && (Math.abs(dx) % 4 === 2 || Math.abs(dz) === 3);
            if (isWin) setB(sx + dx, sy + y, sz + dz, B.GLASS);
            else if (pillar || (dz === D && (dx === -2 || dx === 1))) setB(sx + dx, sy + y, sz + dz, B.SPRUCE_LOG);
            else setB(sx + dx, sy + y, sz + dz, (y === 1 || y === 5) ? B.COBBLESTONE : B.WITCHWOOD_PLANKS);
          }
        }
      }
      // Second floor deck
      for (let dx = -W + 1; dx <= W - 1; dx++) {
        for (let dz = -D + 1; dz <= D - 1; dz++) {
          if (Math.abs(dx) <= 2 && dz >= -2 && dz <= 4) continue;
          setB(sx + dx, sy + 5, sz + dz, B.BIRCH_PLANKS);
        }
      }
      for (let dz = -D + 1; dz <= D - 1; dz++) {
        if (Math.abs(dz) <= 1) continue;
        for (let y = 1; y <= 4; y++) {
          setB(sx - 4, sy + y, sz + dz, B.SPRUCE_PLANKS);
          setB(sx + 4, sy + y, sz + dz, B.SPRUCE_PLANKS);
        }
      }
      for (let dz = -D + 2; dz <= D - 1; dz++) setB(sx, sy + 1, sz + dz, B.CARPET_RED);
      for (let step = 0; step < 5; step++) {
        setB(sx - 1, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
        setB(sx, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
        setB(sx + 1, sy + 1 + step, sz - 2 - step, B.OAK_PLANKS);
      }
      for (let dz = -D + 1; dz <= D - 1; dz++) {
        for (let y = 1; y <= 3; y++) setB(sx - W + 1, sy + y, sz + dz, B.BOOKSHELF);
      }
      placeChest(sx - W + 2, sy + 1, sz, type);
      setB(sx + W - 1, sy + 1, sz - 2, B.GOLD_BLOCK);
      setB(sx + W - 1, sy + 1, sz + 2, B.CRAFTING_TABLE);
      setB(sx + W - 1, sy + 1, sz, B.FURNACE_LIT);
      placeChest(sx + W - 2, sy + 1, sz - 4, type);
      setB(sx + W - 2, sy + 6, sz - 2, B.BED_HEAD);
      setB(sx + W - 2, sy + 6, sz - 1, B.BED_FOOT);
      placeChest(sx - W + 2, sy + 6, sz - 4, type);

      // Steep Dark Pitched Manor Roof
      for (let r = 0; r <= D + 1; r++) {
        const zOff = D + 1 - r;
        for (let dx = -W - 1; dx <= W + 1; dx++) {
          setB(sx + dx, sy + H + r, sz - zOff, B.ROOF_SHINGLES);
          setB(sx + dx, sy + H + r, sz + zOff, B.ROOF_SHINGLES);
          if (Math.abs(dx) === W && r > 0 && r <= D) {
            for (let dz = -(zOff - 1); dz <= zOff - 1; dz++) setB(sx + dx, sy + H + r, sz + dz, B.SPRUCE_PLANKS);
          }
        }
      }
      setB(sx, sy + H - 1, sz + 1, B.LANTERN);
      setB(sx - 6, sy + 4, sz, B.LANTERN);
      setB(sx + 6, sy + 4, sz, B.LANTERN);

      // Unified contiguous double-door portico + aligned front stairs LAST!
      carveAndAlignDoorway(sx, sy, sz + D, 0, 1, {
        doorWidth: 2, doorHeight: 2, placeDoor: true,
        padBlock: B.COBBLESTONE, floorBlock: B.SPRUCE_PLANKS,
        stairBlock: B.COBBLE_STAIRS, foundBlock: B.COBBLESTONE,
        porchTorches: true, interiorDepth: 2, intHalfW: 1,
      });
      return;
    }

    // =========================================================================
    // 10. TRAIL RUINS
    // =========================================================================
    if (type === STRUCT_TYPE.TRAIL_RUINS) {
      const sy = st.y;
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          for (let y = 1; y <= 7; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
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
      const by = Math.max(6, sy - 5);
      for (let dx = -7; dx <= 7; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          setB(sx + dx, by, sz + dz, ((dx + dz) & 1) === 0 ? B.STONE_BRICKS : B.TERRACOTTA);
          const wall = Math.abs(dx) === 7 || Math.abs(dz) === 4;
          for (let y = 1; y <= 3; y++) {
            if (wall) {
              setB(sx + dx, by + y, sz + dz, (dx + dz + y) % 3 === 0 ? B.BRICKS : B.TERRACOTTA);
            } else {
              setB(sx + dx, by + y, sz + dz, (y === 1 && ((dx * 3 + dz) & 3) === 0) ? B.GRAVEL : B.AIR);
            }
          }
        }
      }
      setB(sx, by + 1, sz, B.CARVED_STONE);
      setB(sx, by + 3, sz, B.LANTERN);
      placeChest(sx - 5, by + 1, sz - 2, type);
      placeChest(sx + 5, by + 1, sz + 2, type);
      return;
    }

    // =========================================================================
    // 11. CHERRY HILLTOP SHRINE / PAGODA (Full Spire Clearing + Front Steps!)
    // =========================================================================
    if (type === STRUCT_TYPE.PAGODA) {
      const sy = this.computeAlignedFloorY(sx, sz, sx, sz + 6, 0, 1);
      st.alignedY = sy;

      for (let dx = -7; dx <= 7; dx++) {
        for (let dz = -7; dz <= 7; dz++) {
          for (let y = 1; y <= 20; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -6; dz <= 6; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.STONE_BRICKS);
          const inDeck = Math.abs(dx) <= 4 && Math.abs(dz) <= 4;
          setB(sx + dx, sy, sz + dz, inDeck ? B.CHERRY_PLANKS : B.MARBLE);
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
      setB(sx - 4, sy + 3, sz - 3, B.BEE_NEST);
      setB(sx + 4, sy + 3, sz + 3, B.BEE_NEST);
      setB(sx, sy + 1, sz, B.AMETHYST_BLOCK);
      setB(sx, sy + 2, sz, B.LANTERN);
      placeChest(sx + 2, sy + 1, sz, type);

      carveAndAlignDoorway(sx, sy, sz + 6, 0, 1, {
        doorWidth: 3, doorHeight: 3, placeDoor: false,
        padBlock: B.MARBLE, floorBlock: B.MARBLE,
        stairBlock: B.STONE_BRICK_STAIRS, foundBlock: B.STONE_BRICKS,
        porchTorches: false, interiorDepth: 1, intHalfW: 1,
      });
      return;
    }

    // =========================================================================
    // 12. UNDERWATER OCEAN MONUMENT
    // =========================================================================
    if (type === STRUCT_TYPE.OCEAN_MONUMENT) {
      const sy = st.y;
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
      for (let dz = 7; dz <= baseR + 2; dz++) {
        for (let y = 1; y <= 3; y++) {
          for (let dx = -1; dx <= 1; dx++) setB(sx + dx, sy + y, sz + dz, B.WATER);
        }
      }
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
    // 13. SHIPWRECK
    // =========================================================================
    if (type === STRUCT_TYPE.SHIPWRECK) {
      const sy = st.y;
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
          if (dz <= -3 && Math.abs(dx) <= halfW) setB(sx + dx, by + 4, sz + dz, hullPlanks);
        }
      }
      for (let k = 1; k <= 3; k++) setB(sx, sy + 2 + k, sz + 7 + k, trimLog);
      for (let y = 1; y <= 9; y++) {
        const mx = tilted ? Math.round(y * 0.35) : 0;
        setB(sx + mx, sy + y, sz + 1, trimLog);
        if (y === 6) {
          for (let wx = -2; wx <= 2; wx++) setB(sx + mx + wx, sy + y, sz + 1, B.WOOL_WHITE);
        }
      }
      placeChest(sx, sy + 1, sz - 5, type);
      if (chestCount >= 2) placeChest(sx - 1, sy + 1, sz + 2, type);
      if (chestCount >= 3) placeChest(sx + 1, sy + 1, sz - 1, type);
      return;
    }

    // =========================================================================
    // 14. OCEAN RUINS
    // =========================================================================
    if (type === STRUCT_TYPE.SUNKEN_RUIN) {
      const sy = st.y;
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          fillFoundation(sx + dx, sy, sz + dz, B.STONE_BRICKS);
          setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? B.MOSSY_BRICKS : B.PRISMARINE);
          for (let y = 1; y <= 6; y++) setB(sx + dx, sy + y, sz + dz, sy + y <= SEA_LEVEL ? B.WATER : B.AIR);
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
    // 15. RUINED PORTAL
    // =========================================================================
    if (type === STRUCT_TYPE.RUINED_PORTAL) {
      const sy = st.y;
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (dx * dx + dz * dz > 24) continue;
          fillFoundation(sx + dx, sy, sz + dz, B.NETHERRACK);
          const h = hashCoords(this.seed, sx + dx, sz + dz, 881);
          setB(sx + dx, sy, sz + dz, h > 0.78 ? B.MAGMA : (h > 0.30 ? B.NETHERRACK : B.STONE_BRICKS));
          for (let y = 1; y <= 9; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
        }
      }
      for (let dx = -2; dx <= 2; dx++) setB(sx + dx, sy + 1, sz, B.OBSIDIAN);
      for (let y = 2; y <= 6; y++) setB(sx - 2, sy + y, sz, B.OBSIDIAN);
      for (let y = 2; y <= 4; y++) setB(sx + 2, sy + y, sz, B.OBSIDIAN);
      setB(sx - 1, sy + 6, sz, B.OBSIDIAN);
      setB(sx, sy + 6, sz, B.OBSIDIAN);
      setB(sx - 1, sy + 7, sz, B.GOLD_BLOCK);
      setB(sx + 2, sy + 1, sz + 2, B.NETHER_BRICK);
      placeChest(sx + 2, sy + 1, sz - 2, type);
      return;
    }

    // =========================================================================
    // 16. UNDERGROUND MONSTER DUNGEON
    // =========================================================================
    if (type === STRUCT_TYPE.DUNGEON) {
      const sy = st.y;
      const rxH = ((Math.abs(st.rx + st.rz) & 1) === 0) ? 3 : 2;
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
      placeCobwebSafe(sx - rxH + 1, sy + 2, sz - rzH + 1);
      placeCobwebSafe(sx + rxH - 1, sy + 2, sz + rzH - 1);
      placeChest(sx - rxH + 1, sy, sz, type);
      placeChest(sx, sy, sz - rzH + 1, type);
      return;
    }

    // =========================================================================
    // 17. AUTHENTIC MINECRAFT-INSPIRED BRANCHING MINESHAFTS & COMPLEXES
    //     - ZERO artificial surface staircase/gantry (entered via Ravines & Noise Caves!)
    //     - 3x4 Carved Corridors (y+0..y+3 air, crossbeam y+3, side wall torches y+2!)
    //     - 10x10 Vaulted Dirt Parlors (5-6 blocks high, 1-4 exits)
    //     - 5x5 Dual-Floor Crossings (>= 4 blocks clearance each floor!)
    //     - Diagonal Tunnel Ramps (>= 4 blocks vertical air above every step!)
    //     - Ravine/Cave Bridges with vertical Log Pillars DOWN + hanging Chains/Fences UP!
    //     - Strict cleanup: ZERO floating cobwebs, skip unsupported open-air pieces!
    // =========================================================================
    if (type === STRUCT_TYPE.MINESHAFT || type === STRUCT_TYPE.SURFACE_MINE) {
      const layout = this._planMineshaftLayout(st);
      const orePalette = [
        B.COAL_ORE, B.IRON_ORE, B.IRON_ORE, B.LAPIS_ORE, B.REDSTONE_ORE,
        B.GOLD_ORE, B.EMERALD_ORE, B.DIAMOND_ORE, B.AMETHYST_ORE,
      ];

      // Collect cobweb candidates and ONLY stamp them AFTER all corridors/ramps/crossings/rooms finish carving!
      const pendingWebs = [];
      const queueWeb = (wx, wy, wz) => pendingWebs.push([wx, wy, wz]);

      // Helper: inspect solid support distance downward & ceiling distance upward in chunkBlocks
      const scanSupportDown = (wx, startY, wz, maxD = 20) => {
        for (let d = 1; d <= maxD; d++) {
          const y = startY - d;
          if (y < 1) return -1;
          const b = getB(wx, y, wz);
          if (b === -1) return 1; // outside current chunk -> let neighboring chunk decide its own columns
          if (isSolidBlock(b)) return d;
        }
        return -1;
      };
      const scanCeilingUp = (wx, startY, wz, maxD = 20) => {
        for (let d = 1; d <= maxD; d++) {
          const y = startY + d;
          if (y >= CHUNK_HEIGHT - 2) return -1;
          const b = getB(wx, y, wz);
          if (b === -1) return -1;
          if (isSolidBlock(b)) return d;
        }
        return -1;
      };

      // 1. 10x10 (or 8x8 Small) Vaulted Dirt Parlors (5-6 blocks high, 1-4 open 3x4 exits!)
      for (const par of layout.parlors) {
        const hs = par.halfSize;
        const maxH = par.ceilingH; // 5 or 6
        for (let dx = -hs; dx <= hs - 1; dx++) {
          for (let dz = -hs; dz <= hs - 1; dz++) {
            const wx = par.x + dx, wz = par.z + dz;
            const onWall = dx === -hs || dx === hs - 1 || dz === -hs || dz === hs - 1;
            const edgeDist = Math.min(dx + hs, hs - 1 - dx, dz + hs, hs - 1 - dz);
            const archH = Math.min(maxH, 4 + Math.min(2, edgeDist));

            // Authentic packed dirt floor (with 2-block rock backing, never filling lower corridors!)
            if (getB(wx, par.y - 2, wz) === B.AIR) setB(wx, par.y - 2, wz, B.STONE);
            setB(wx, par.y - 1, wz, B.DIRT);

            // Check if this wall column belongs to one of the active 3x4 exits
            let isExit = false;
            if (onWall) {
              for (const ex of par.exits) {
                if ((ex.dx === 1 && dx === hs - 1 && Math.abs(dz) <= 1) ||
                    (ex.dx === -1 && dx === -hs && Math.abs(dz) <= 1) ||
                    (ex.dz === 1 && dz === hs - 1 && Math.abs(dx) <= 1) ||
                    (ex.dz === -1 && dz === -hs && Math.abs(dx) <= 1)) {
                  isExit = true;
                  break;
                }
              }
            }

            for (let y = 0; y < archH; y++) {
              if (onWall && !isExit) {
                // Leave natural rock walls intact (only seal voids if not an intersecting cave/ravine!)
                if (getB(wx, par.y + y, wz) === B.WATER || getB(wx, par.y + y, wz) === B.LAVA) {
                  setB(wx, par.y + y, wz, B.STONE);
                }
              } else if (isExit && y <= 3) {
                setB(wx, par.y + y, wz, B.AIR);
              } else if (!onWall) {
                setB(wx, par.y + y, wz, B.AIR);
              }
            }
          }
        }
        // Parlor illumination: wall torches at y+2 + high vaulted lantern at y+4 (4.0 clear blocks underneath!)
        setB(par.x - hs + 1, par.y + 2, par.z, B.TORCH_W);
        setB(par.x + hs - 2, par.y + 2, par.z, B.TORCH_E);
        setB(par.x, par.y + 2, par.z - hs + 1, B.TORCH_N);
        setB(par.x, par.y + 2, par.z + hs - 2, B.TORCH_S);
        if (par.ceilingH >= 5) setB(par.x, par.y + 4, par.z, B.LANTERN);
        placeChest(par.x - hs + 2, par.y, par.z - hs + 2, type);
      }

      // 2. Carve ALL 3x4 Branching Corridors (y+0..y+3 carved air, crossbeam at y+3,
      //    wall torches at y+2, automatic Ravine/Cave plank bridges with Log Pillars + Hanging Chains!)
      for (const seg of layout.segments) {
        const px = -seg.dz, pz = seg.dx;
        const torchWallPos = seg.dx !== 0 ? B.TORCH_S : B.TORCH_E;
        const torchWallNeg = seg.dx !== 0 ? B.TORCH_N : B.TORCH_W;

        for (let step = 0; step <= seg.len; step++) {
          const cx = seg.x0 + seg.dx * step;
          const cz = seg.z0 + seg.dz * step;
          const colCenter = this.sampler.sampleColumn(cx, cz);
          // Safety: never breach out above open sky on flat ground (only bridge inside ravines/underground!)
          if (seg.y + 3 >= colCenter.height + 1 && !this.isPointInSurfaceRavine(cx, cz)) continue;

          // Detect whether this step is bridging over a ravine / large cave void
          const centerBelow = getB(cx, seg.y - 1, cz);
          const centerBelow2 = getB(cx, seg.y - 2, cz);
          const isOverVoid = (centerBelow === B.AIR || centerBelow === B.WATER || centerBelow === B.LAVA) ||
                             (centerBelow2 === B.AIR || centerBelow2 === B.WATER || centerBelow2 === B.LAVA);
          const floorDistL = scanSupportDown(cx - px, seg.y - 1, cz - pz, 20);
          const floorDistR = scanSupportDown(cx + px, seg.y - 1, cz + pz, 20);
          const ceilDistL = scanCeilingUp(cx - px, seg.y + 3, cz - pz, 20);
          const ceilDistR = scanCeilingUp(cx + px, seg.y + 3, cz + pz, 20);

          // Strict cleanup: skip corridor sections floating completely free in empty air with neither floor nor ceiling support!
          if (isOverVoid && floorDistL < 0 && floorDistR < 0 && ceilDistL < 0 && ceilDistR < 0) continue;

          for (let side = -2; side <= 2; side++) {
            const tx = cx + px * side;
            const tz = cz + pz * side;
            if (Math.abs(side) === 2) {
              // Expose rich ores ONLY on existing solid rock walls (never seal open ravines/caves!)
              for (let y = seg.y; y <= seg.y + 3; y++) {
                const cur = getB(tx, y, tz);
                if (cur === B.STONE || cur === B.ANDESITE || cur === B.GRANITE || cur === B.DIORITE) {
                  const h = hashCoords(this.seed, tx + y * 7, tz - y * 3, 911 + seg.webSeed);
                  if (h > 0.80) setB(tx, y, tz, orePalette[((h * 97) | 0) % orePalette.length]);
                }
              }
            } else {
              // Plank bridge floor when crossing ravine/cave OR wooden track floor in stone
              const curFloor = getB(tx, seg.y - 1, tz);
              if (isOverVoid || curFloor === B.AIR || curFloor === B.WATER || curFloor === B.LAVA) {
                setB(tx, seg.y - 1, tz, B.OAK_PLANKS);
              } else {
                setB(tx, seg.y - 1, tz, (side === 0 || step % 2 === 0) ? B.OAK_PLANKS : curFloor);
              }
              // MINIMUM 4-BLOCK CARVED VERTICAL AIR (y+0, y+1, y+2, y+3)!
              setB(tx, seg.y, tz, B.AIR);
              setB(tx, seg.y + 1, tz, B.AIR);
              setB(tx, seg.y + 2, tz, B.AIR);
              setB(tx, seg.y + 3, tz, B.AIR);
            }
          }

          // Rails (authentic broken stretches)
          const railSkip = seg.brokenRails && ((step + seg.webSeed) % 5 === 3);
          if (!railSkip && step < seg.len) setB(cx, seg.y, cz, B.RAIL);

          // Support Arches every 4 blocks: Fence pillars (y+0..y+2) + Solid Plank Crossbeam at y+3!
          // Leaves 3.0 FULL UNOBSTRUCTED BLOCKS directly beneath every beam!
          if (step % 4 === 2 && step < seg.len) {
            setB(cx - px, seg.y, cz - pz, B.OAK_FENCE);
            setB(cx - px, seg.y + 1, cz - pz, B.OAK_FENCE);
            setB(cx - px, seg.y + 2, cz - pz, B.OAK_FENCE);
            setB(cx + px, seg.y, cz + pz, B.OAK_FENCE);
            setB(cx + px, seg.y + 1, cz + pz, B.OAK_FENCE);
            setB(cx + px, seg.y + 2, cz + pz, B.OAK_FENCE);
            setB(cx - px, seg.y + 3, cz - pz, B.OAK_PLANKS);
            setB(cx, seg.y + 3, cz, B.OAK_PLANKS);
            setB(cx + px, seg.y + 3, cz + pz, B.OAK_PLANKS);

            // Side-mounted wall torch cleanly at y+2 (NEVER eye-height hanging lantern in center!)
            if (step % 8 === 2) {
              const tSide = ((step + seg.webSeed) & 1) ? 1 : -1;
              const tx = cx + px * tSide, tz = cz + pz * tSide;
              // Mount torch on arch pillar face at y+2 (adjacent side block in tunnel if air, or on side wall at step+1)
              setB(tx - seg.dx, seg.y + 2, tz - seg.dz, tSide > 0 ? torchWallPos : torchWallNeg);
            }

            // RAVINE / CAVE BRIDGE SUPPORTS:
            // 1) Vertical OAK_LOG pillars extending straight DOWN from bridge edges to solid canyon floor!
            for (const sSign of [-1, 1]) {
              const bx = cx + px * sSign, bz = cz + pz * sSign;
              const fd = scanSupportDown(bx, seg.y - 1, bz, 20);
              if (fd > 1) {
                for (let d = 1; d < fd; d++) setB(bx, seg.y - 1 - d, bz, B.OAK_LOG);
              }
              // 2) Hanging B.CHAIN + B.OAK_FENCE going straight UP from crossbeam to overhanging ceiling!
              const cd = scanCeilingUp(bx, seg.y + 3, bz, 20);
              if (cd > 1) {
                setB(bx, seg.y + 4, bz, B.OAK_FENCE);
                for (let d = 2; d < cd; d++) setB(bx, seg.y + 3 + d, bz, B.CHAIN);
              }
            }
          } else if (step % 8 === 6 && step < seg.len) {
            // Side wall torch at y+2 if side wall is solid
            if (isSolidBlock(getB(cx + px * 2, seg.y + 2, cz + pz * 2))) {
              setB(cx + px, seg.y + 2, cz + pz, torchWallPos);
            }
          }

          // Strict Cobweb Cleanup: queue for post-carve placement so forward steps never un-attach them!
          if (step % 3 === 1 && step >= 2) {
            const sideSign = ((step + seg.webSeed) & 1) ? 1 : -1;
            queueWeb(cx + px * sideSign, seg.y + 3, cz + pz * sideSign);
          }

          // Rare Abandoned Rock Cave-In Rubble (Medium/Large only; never blocks bridge)
          if (step === seg.caveInAt && !isOverVoid) {
            setB(cx + px, seg.y, cz + pz, B.GRAVEL);
            setB(cx + px, seg.y + 1, cz + pz, B.GRAVEL);
            setB(cx, seg.y, cz, B.COBBLESTONE);
            queueWeb(cx - px, seg.y + 3, cz - pz);
          }
        }
      }

      // 3. Diagonal Sloped Tunnel Staircases (>= 4 Blocks Vertical Air Directly Above EVERY Step!)
      for (const ramp of layout.ramps) {
        const px = -ramp.dz, pz = ramp.dx;
        const torchB = ramp.dx !== 0 ? B.TORCH_S : B.TORCH_E;
        for (let s = 0; s <= ramp.len; s++) {
          const cx = ramp.x0 + ramp.dx * s;
          const cz = ramp.z0 + ramp.dz * s;
          const stepY = Math.max(6, ramp.y0 + ramp.dy * s);
          for (let side = -1; side <= 1; side++) {
            const tx = cx + px * side;
            const tz = cz + pz * side;
            if (getB(tx, stepY - 2, tz) === B.AIR) setB(tx, stepY - 2, tz, B.STONE);
            setB(tx, stepY - 1, tz, side === 0 ? B.OAK_PLANKS : B.COBBLESTONE);
            // 4 FULL vertical blocks of air above every sloped step (stepY .. stepY + 3)!
            setB(tx, stepY, tz, B.AIR);
            setB(tx, stepY + 1, tz, B.AIR);
            setB(tx, stepY + 2, tz, B.AIR);
            setB(tx, stepY + 3, tz, B.AIR);
          }
          if (s === Math.floor(ramp.len / 2)) {
            if (isSolidBlock(getB(cx + px * 2, stepY + 2, cz + pz * 2))) {
              setB(cx + px, stepY + 2, cz + pz, torchB);
            }
          }
        }
      }

      // 4. 5x5 Dual-Floor Crossings (>= 4 Blocks Floor-to-Ceiling Clearance on BOTH Levels!)
      for (const jc of layout.crossings) {
        const yBot = jc.yBot;     // lower walkable floor yBot..yBot+3 (4 air blocks!)
        const yDeck = yBot + 4;   // solid plank mid-deck
        const yTop = yBot + 5;    // upper walkable floor yTop..yTop+3 (4 air blocks!)
        const yCeil = yBot + 9;   // upper ceiling
        const surfAt = this.sampler.sampleColumn(jc.x, jc.z).height;
        const doUpper = yCeil < surfAt - 1;

        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const wx = jc.x + dx, wz = jc.z + dz;
            const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            if (getB(wx, yBot - 2, wz) === B.AIR) setB(wx, yBot - 2, wz, B.STONE);
            setB(wx, yBot - 1, wz, B.OAK_PLANKS);
            for (let y = yBot; y <= yBot + 3; y++) {
              setB(wx, y, wz, corner ? B.OAK_LOG : B.AIR);
            }
            if (doUpper) {
              setB(wx, yDeck, wz, corner ? B.OAK_LOG : B.OAK_PLANKS);
              for (let y = yTop; y <= yTop + 3; y++) {
                setB(wx, y, wz, corner ? B.OAK_LOG : B.AIR);
              }
              setB(wx, yCeil, wz, (Math.abs(dx) === 2 || Math.abs(dz) === 2) ? B.OAK_LOG : B.OAK_PLANKS);
            } else {
              setB(wx, yDeck, wz, (Math.abs(dx) === 2 || Math.abs(dz) === 2) ? B.OAK_LOG : B.OAK_PLANKS);
            }
          }
        }
        // Wall torches at y+2 on both decks (3+ clear blocks, zero low head-height lanterns!)
        setB(jc.x - 1, yBot + 2, jc.z - 2, B.TORCH_N);
        setB(jc.x + 1, yBot + 2, jc.z + 2, B.TORCH_S);
        if (doUpper) {
          setB(jc.x - 1, yTop + 2, jc.z - 2, B.TORCH_N);
          setB(jc.x + 1, yTop + 2, jc.z + 2, B.TORCH_S);
          setB(jc.x, yTop + 3, jc.z, B.LANTERN); // 3.0 full clear blocks beneath!
        }
        queueWeb(jc.x - 1, yBot + 3, jc.z - 1);
      }

      // 5. Terminal Chambers (Guaranteed Exclusive Mineshaft Library, Cave Spider Spawner, Treasure, Ore Vault!)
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
                if (isDoor && y <= ry + 3) setB(bx, y, bz, B.AIR); // Full 4-block doorway!
                else if (shell) setB(bx, y, bz, (Math.abs(ox) === 4 && Math.abs(oz) === 4) ? B.OAK_LOG : B.STONE_BRICKS);
                else setB(bx, y, bz, B.AIR);
              }
            }
          }
          for (let d = -3; d <= 3; d++) {
            for (let y = ry; y <= ry + 3; y++) {
              if (Math.abs(d) >= 2 || rm.dz === 0) {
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
          setB(ex, ry + 4, ez, B.LANTERN); // High vaulted lantern (4.0 clear blocks underneath!)
          for (const [cxw, czw] of [[-3, -2], [3, -2], [-3, 2], [3, 2], [0, -3], [0, 3]]) {
            queueWeb(ex + cxw, ry + 4, ez + czw);
          }
          placeChest(ex, ry, ez, STRUCT_TYPE.MINESHAFT_LIBRARY);
          placeChest(ex - 1, ry + 3, ez - 2, STRUCT_TYPE.MINESHAFT_LIBRARY);
        } else if (rm.kind === 'spawner') {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              const wall = Math.abs(ox) === 2 || Math.abs(oz) === 2;
              setB(ex + ox, ry - 1, ez + oz, ((ox + oz) & 1) === 0 ? B.MOSS_STONE : B.COBBLESTONE);
              setB(ex + ox, ry + 4, ez + oz, B.MOSS_STONE);
              for (let y = ry; y <= ry + 3; y++) {
                const isDoor = (ox === -rm.dx * 2 && Math.abs(oz) <= 1) || (oz === -rm.dz * 2 && Math.abs(ox) <= 1);
                setB(ex + ox, y, ez + oz, (wall && !isDoor) ? B.MOSS_STONE : B.AIR);
              }
            }
          }
          setB(ex, ry, ez, B.SPAWNER);
          queueWeb(ex - 1, ry + 3, ez - 1);
          queueWeb(ex + 1, ry + 3, ez + 1);
          queueWeb(ex - 1, ry, ez + 1);
          placeChest(ex + rm.dx, ry, ez + rm.dz, type);
          setB(ex, ry + 3, ez, B.LANTERN);
        } else if (rm.kind === 'oreVault') {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              setB(ex + ox, ry - 1, ez + oz, B.COBBLESTONE);
              for (let y = ry; y <= ry + 3; y++) setB(ex + ox, y, ez + oz, B.AIR);
            }
          }
          setB(ex + rm.dx * 2, ry, ez + rm.dz * 2, B.DIAMOND_ORE);
          setB(ex + rm.dx * 2, ry + 1, ez + rm.dz * 2, B.EMERALD_ORE);
          setB(ex - rm.dz, ry, ez + rm.dx, B.GOLD_ORE);
          setB(ex + rm.dz, ry, ez - rm.dx, B.REDSTONE_ORE);
          placeChest(ex, ry, ez, type);
          setB(ex, ry + 3, ez, B.LANTERN);
        } else {
          for (let ox = -2; ox <= 2; ox++) {
            for (let oz = -2; oz <= 2; oz++) {
              setB(ex + ox, ry - 1, ez + oz, B.OAK_PLANKS);
              for (let y = ry; y <= ry + 3; y++) setB(ex + ox, y, ez + oz, B.AIR);
            }
          }
          placeChest(ex, ry, ez, type);
          setB(ex - 1, ry, ez - 1, B.CRAFTING_TABLE);
          setB(ex + 1, ry, ez + 1, B.FURNACE);
          setB(ex, ry + 3, ez, B.LANTERN);
        }
      }

      // 6. Post-carve strict cobweb pass: guarantees ZERO floating cobwebs after all tunnels/rooms finish carving!
      for (let i = 0; i < pendingWebs.length; i++) {
        placeCobwebSafe(pendingWebs[i][0], pendingWebs[i][1], pendingWebs[i][2]);
      }
      return;
    }

    // Legacy fallback landmarks (WAYSTONE, BRIDGE)
    if (type === STRUCT_TYPE.WAYSTONE) {
      const sy = st.y;
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (dx * dx + dz * dz <= 26) {
            fillFoundation(sx + dx, sy, sz + dz, B.MOSSY_BRICKS);
            setB(sx + dx, sy, sz + dz, ((dx + dz) & 1) === 0 ? B.STONE_BRICKS : B.MOSSY_BRICKS);
            for (let y = 1; y <= 8; y++) setB(sx + dx, sy + y, sz + dz, B.AIR);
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
      const sy = st.y;
      for (let dx = -7; dx <= 7; dx++) {
        const archY = Math.round(Math.cos((dx / 7) * (Math.PI / 2)) * 3);
        for (let dz = -2; dz <= 2; dz++) {
          const edge = Math.abs(dz) === 2;
          setB(sx + dx, sy + archY, sz + dz, B.STONE_BRICKS);
          for (let y = 1; y <= 5; y++) setB(sx + dx, sy + archY + y, sz + dz, B.AIR);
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
