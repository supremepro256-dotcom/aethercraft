// ============================================================================
// AETHERCRAFT — Crafting System (2x2 & 3x3 Shaped/Shapeless), Smelting & Inventory
// ============================================================================

import { B, ITEM, BLOCKS, ITEMS, getDef, isFuel } from './constants.js';

// Smelting Recipes for the Furnace: inputId -> { id, count }
export const SMELTING_RECIPES = {
  [ITEM.RAW_IRON]: { id: ITEM.IRON_INGOT, count: 1 },
  [ITEM.RAW_GOLD]: { id: ITEM.GOLD_INGOT, count: 1 },
  [B.IRON_ORE]: { id: ITEM.IRON_INGOT, count: 1 },
  [B.GOLD_ORE]: { id: ITEM.GOLD_INGOT, count: 1 },
  [B.LAPIS_ORE]: { id: ITEM.LAPIS, count: 4 },
  [B.REDSTONE_ORE]: { id: ITEM.REDSTONE, count: 4 },
  [B.EMERALD_ORE]: { id: ITEM.EMERALD, count: 1 },
  [ITEM.RAW_MEAT]: { id: ITEM.STEAK, count: 1 },
  [ITEM.RAW_FISH]: { id: ITEM.STEAK, count: 1 },
  [B.SAND]: { id: B.GLASS, count: 1 },
  [B.RED_SAND]: { id: B.GLASS, count: 1 },
  [B.COBBLESTONE]: { id: B.STONE, count: 1 },
  [B.CLAY]: { id: B.TERRACOTTA, count: 1 },
  [B.NETHERRACK]: { id: B.NETHER_BRICK, count: 1 },
  [B.OAK_LOG]: { id: ITEM.COAL, count: 1 },
  [B.SPRUCE_LOG]: { id: ITEM.COAL, count: 1 },
  [B.BIRCH_LOG]: { id: ITEM.COAL, count: 1 },
  [B.SAKURA_LOG]: { id: ITEM.COAL, count: 1 },
  [B.JUNGLE_LOG]: { id: ITEM.COAL, count: 1 },
};

// Complete Crafting Recipes
// pattern: array of rows of item IDs (or null), OR shapeless: array of { id, count }
export const RECIPES = [
  // ---- ESSENTIALS & WOOD ----
  { name: 'Oak Planks (Oak)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.OAK_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Oak Planks (Spruce)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SPRUCE_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Oak Planks (Birch)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.BIRCH_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Oak Planks (Sakura)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SAKURA_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Oak Planks (Jungle)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.JUNGLE_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Wooden Sticks', category: 'essentials', gridSize: 2, pattern: [[B.OAK_PLANKS], [B.OAK_PLANKS]], out: { id: ITEM.STICK, count: 4 } },
  { name: 'Workbench', category: 'essentials', gridSize: 2, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.CRAFTING_TABLE, count: 1 } },
  { name: 'Torch', category: 'lighting', gridSize: 2, pattern: [[ITEM.COAL], [ITEM.STICK]], out: { id: B.TORCH, count: 4 } },
  { name: 'Smelting Furnace', category: 'essentials', gridSize: 3, pattern: [[B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, null, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.FURNACE, count: 1 } },
  { name: 'Storage Chest', category: 'essentials', gridSize: 3, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, null, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.CHEST, count: 1 } },
  { name: 'Timber Door', category: 'essentials', gridSize: 3, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.DOOR_CLOSED, count: 2 } },
  { name: 'Oak Ladder', category: 'essentials', gridSize: 3, pattern: [[ITEM.STICK, null, ITEM.STICK], [ITEM.STICK, ITEM.STICK, ITEM.STICK], [ITEM.STICK, null, ITEM.STICK]], out: { id: B.LADDER, count: 4 } },
  { name: 'Oak Fence', category: 'essentials', gridSize: 3, pattern: [[B.OAK_PLANKS, ITEM.STICK, B.OAK_PLANKS], [B.OAK_PLANKS, ITEM.STICK, B.OAK_PLANKS]], out: { id: B.OAK_FENCE, count: 4 } },
  { name: 'Mineshaft Rail', category: 'essentials', gridSize: 3, pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.STICK, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT]], out: { id: B.RAIL, count: 16 } },
  { name: 'Iron Bars', category: 'building', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.IRON_BARS, count: 16 } },

  // ---- ORE-FINDING & EXCAVATION TOOLS ----
  { name: 'Ore Sonar Detector', category: 'tools', gridSize: 3, pattern: [[null, ITEM.IRON_INGOT, null], [ITEM.IRON_INGOT, ITEM.REDSTONE, ITEM.IRON_INGOT], [null, ITEM.COAL, null]], out: { id: ITEM.ORE_SCANNER, count: 1 } },
  { name: 'Ore Sonar Detector (Gold)', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.IRON_INGOT, count: 2 }, { id: ITEM.GOLD_INGOT, count: 1 }, { id: ITEM.COAL, count: 1 }], out: { id: ITEM.ORE_SCANNER, count: 1 } },
  { name: 'Quarry Mining Charge', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.COAL, count: 2 }, { id: B.SAND, count: 2 }], out: { id: ITEM.EXCAVATOR_CHARGE, count: 3 } },
  { name: 'Quarry Charge (Gunpowder)', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.GUNPOWDER, count: 1 }, { id: B.SAND, count: 1 }, { id: ITEM.REDSTONE, count: 1 }], out: { id: ITEM.EXCAVATOR_CHARGE, count: 4 } },

  // ---- TOOLS & GEAR (All 5 Tiers!) ----
  ...buildToolRecipes('Wood', B.OAK_PLANKS, [ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SWORD]),
  ...buildToolRecipes('Stone', B.COBBLESTONE, [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_SWORD]),
  ...buildToolRecipes('Iron', ITEM.IRON_INGOT, [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_SWORD]),
  ...buildToolRecipes('Gold', ITEM.GOLD_INGOT, [ITEM.GOLD_PICKAXE, ITEM.GOLD_AXE, ITEM.GOLD_SHOVEL, ITEM.GOLD_SWORD]),
  ...buildToolRecipes('Diamond', ITEM.DIAMOND, [ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SWORD]),

  // ---- LIGHTING & ATMOSPHERE ----
  { name: 'Iron Lantern', category: 'lighting', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, B.TORCH, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.LANTERN, count: 2 } },
  { name: 'Campfire', category: 'lighting', gridSize: 3, pattern: [[null, ITEM.STICK, null], [ITEM.STICK, ITEM.COAL, ITEM.STICK], [B.OAK_LOG, B.OAK_LOG, B.OAK_LOG]], out: { id: B.CAMPFIRE, count: 1 } },
  { name: 'Solar Glowstone', category: 'lighting', gridSize: 2, pattern: [[B.TORCH, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, B.TORCH]], out: { id: B.GLOWSTONE, count: 2 } },
  { name: 'Redstone Lamp', category: 'lighting', gridSize: 3, pattern: [[null, ITEM.REDSTONE, null], [ITEM.REDSTONE, B.GLOWSTONE, ITEM.REDSTONE], [null, ITEM.REDSTONE, null]], out: { id: B.REDSTONE_LAMP, count: 2 } },
  { name: "Jack o'Lantern", category: 'lighting', gridSize: 2, pattern: [[B.PUMPKIN], [B.TORCH]], out: { id: B.JACK_O_LANTERN, count: 1 } },
  { name: 'Aether Crystal Block', category: 'lighting', gridSize: 2, pattern: [[ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD], [ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD]], out: { id: B.AMETHYST_BLOCK, count: 1 } },
  { name: 'Prismarine Lantern', category: 'lighting', gridSize: 2, pattern: [[B.GLASS, ITEM.AMETHYST_SHARD], [ITEM.AMETHYST_SHARD, B.GLASS]], out: { id: B.SEA_LANTERN, count: 2 } },
  { name: 'Beacon', category: 'lighting', gridSize: 3, pattern: [[B.GLASS, B.GLASS, B.GLASS], [B.GLASS, ITEM.DIAMOND, B.GLASS], [B.OBSIDIAN, B.OBSIDIAN, B.OBSIDIAN]], out: { id: B.BEACON, count: 1 } },

  // ---- CLASSIC MINECRAFT UTILITY & SPECIAL BLOCKS ----
  { name: 'Enchantment Table', category: 'essentials', gridSize: 3, pattern: [[null, B.BOOKSHELF, null], [ITEM.DIAMOND, B.OBSIDIAN, ITEM.DIAMOND], [B.OBSIDIAN, B.OBSIDIAN, B.OBSIDIAN]], out: { id: B.ENCHANT_TABLE, count: 1 } },
  { name: 'Jukebox', category: 'essentials', gridSize: 3, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, ITEM.DIAMOND, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.JUKEBOX, count: 1 } },
  { name: 'Note Block', category: 'essentials', gridSize: 3, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_PLANKS, ITEM.REDSTONE, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.NOTE_BLOCK, count: 1 } },
  { name: 'Bouncy Slime Block', category: 'essentials', gridSize: 2, shapeless: [{ id: B.TALL_GRASS, count: 2 }, { id: ITEM.EMERALD, count: 1 }], out: { id: B.SLIME_BLOCK, count: 2 } },
  { name: 'Absorbent Sponge', category: 'essentials', gridSize: 2, shapeless: [{ id: B.WOOL_YELLOW, count: 1 }, { id: B.SAND, count: 2 }], out: { id: B.SPONGE, count: 2 } },
  { name: 'Hay Bale', category: 'building', gridSize: 2, pattern: [[B.TALL_GRASS, B.TALL_GRASS], [B.TALL_GRASS, B.TALL_GRASS]], out: { id: B.HAY_BALE, count: 2 } },
  { name: 'White Wool (String)', category: 'building', gridSize: 2, pattern: [[ITEM.STRING, ITEM.STRING], [ITEM.STRING, ITEM.STRING]], out: { id: B.WOOL_WHITE, count: 1 } },
  { name: 'Red Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.FLOWER_RED, count: 1 }], out: { id: B.WOOL_RED, count: 1 } },
  { name: 'Yellow Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.FLOWER_YELLOW, count: 1 }], out: { id: B.WOOL_YELLOW, count: 1 } },
  { name: 'Blue Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: ITEM.LAPIS, count: 1 }], out: { id: B.WOOL_BLUE, count: 1 } },
  { name: 'Green Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.CACTUS, count: 1 }], out: { id: B.WOOL_GREEN, count: 1 } },
  { name: 'Black Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: ITEM.COAL, count: 1 }], out: { id: B.WOOL_BLACK, count: 1 } },

  // ---- ARCHITECTURAL & MINERAL BUILDING BLOCKS ----
  { name: 'Stone Bricks', category: 'building', gridSize: 2, pattern: [[B.STONE, B.STONE], [B.STONE, B.STONE]], out: { id: B.STONE_BRICKS, count: 4 } },
  { name: 'Stone Bricks (from Cobble)', category: 'building', gridSize: 2, pattern: [[B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.STONE_BRICKS, count: 4 } },
  { name: 'Moss Stone', category: 'building', gridSize: 2, shapeless: [{ id: B.COBBLESTONE, count: 1 }, { id: B.TALL_GRASS, count: 1 }], out: { id: B.MOSS_STONE, count: 2 } },
  { name: 'Carved Runestone', category: 'building', gridSize: 2, pattern: [[B.STONE_BRICKS, ITEM.AMETHYST_SHARD], [B.STONE_BRICKS, B.STONE_BRICKS]], out: { id: B.CARVED_STONE, count: 4 } },
  { name: 'Mossy Stone Bricks', category: 'building', gridSize: 2, shapeless: [{ id: B.STONE_BRICKS, count: 1 }, { id: B.TALL_GRASS, count: 1 }], out: { id: B.MOSSY_BRICKS, count: 2 } },
  { name: 'Timber Frame Wall', category: 'building', gridSize: 2, pattern: [[B.OAK_LOG, B.OAK_PLANKS], [B.OAK_PLANKS, B.OAK_LOG]], out: { id: B.TIMBER_FRAME, count: 4 } },
  { name: 'Slate Roof Shingles', category: 'building', gridSize: 2, pattern: [[B.COBBLESTONE, B.BASALT], [B.BASALT, B.COBBLESTONE]], out: { id: B.ROOF_SHINGLES, count: 4 } },
  { name: 'Pagoda Red Tiles', category: 'building', gridSize: 2, pattern: [[B.TERRACOTTA, B.TERRACOTTA], [B.TERRACOTTA, B.TERRACOTTA]], out: { id: B.RED_BRICK_ROOF, count: 4 } },
  { name: 'Kiln Bricks', category: 'building', gridSize: 2, pattern: [[B.CLAY, B.CLAY], [B.CLAY, B.CLAY]], out: { id: B.BRICKS, count: 4 } },
  { name: 'Sandstone', category: 'building', gridSize: 2, pattern: [[B.SAND, B.SAND], [B.SAND, B.SAND]], out: { id: B.SANDSTONE, count: 2 } },
  { name: 'Sandstone Bricks', category: 'building', gridSize: 2, pattern: [[B.SANDSTONE, B.SANDSTONE], [B.SANDSTONE, B.SANDSTONE]], out: { id: B.SANDSTONE_BRICKS, count: 4 } },
  { name: 'Polished Marble', category: 'building', gridSize: 2, pattern: [[B.STONE, B.SAND], [B.SAND, B.STONE]], out: { id: B.MARBLE, count: 4 } },
  { name: 'Quartz Block', category: 'building', gridSize: 2, pattern: [[B.DIORITE, B.DIORITE], [B.DIORITE, B.DIORITE]], out: { id: B.QUARTZ_BLOCK, count: 4 } },
  { name: 'Bone Block', category: 'building', gridSize: 2, pattern: [[ITEM.BONE, ITEM.BONE], [ITEM.BONE, ITEM.BONE]], out: { id: B.BONE_BLOCK, count: 2 } },
  { name: 'Packed Ice', category: 'building', gridSize: 2, pattern: [[B.ICE, B.ICE], [B.ICE, B.ICE]], out: { id: B.PACKED_ICE, count: 2 } },
  { name: 'Scholar Bookshelf', category: 'building', gridSize: 3, pattern: [[B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS], [B.OAK_LOG, B.OAK_LOG, B.OAK_LOG], [B.OAK_PLANKS, B.OAK_PLANKS, B.OAK_PLANKS]], out: { id: B.BOOKSHELF, count: 2 } },
  { name: 'Block of Coal', category: 'building', gridSize: 2, pattern: [[ITEM.COAL, ITEM.COAL], [ITEM.COAL, ITEM.COAL]], out: { id: B.COAL_BLOCK, count: 1 } },
  { name: 'Lapis Lazuli Block', category: 'building', gridSize: 2, pattern: [[ITEM.LAPIS, ITEM.LAPIS], [ITEM.LAPIS, ITEM.LAPIS]], out: { id: B.LAPIS_BLOCK, count: 1 } },
  { name: 'Redstone Block', category: 'building', gridSize: 2, pattern: [[ITEM.REDSTONE, ITEM.REDSTONE], [ITEM.REDSTONE, ITEM.REDSTONE]], out: { id: B.REDSTONE_BLOCK, count: 1 } },
  { name: 'Emerald Block', category: 'building', gridSize: 2, pattern: [[ITEM.EMERALD, ITEM.EMERALD], [ITEM.EMERALD, ITEM.EMERALD]], out: { id: B.EMERALD_BLOCK, count: 1 } },
  { name: 'Forged Iron Block', category: 'building', gridSize: 2, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.IRON_BLOCK, count: 1 } },
  { name: 'Gilded Gold Block', category: 'building', gridSize: 2, pattern: [[ITEM.GOLD_INGOT, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT]], out: { id: B.GOLD_BLOCK, count: 1 } },
  { name: 'Diamond Block', category: 'building', gridSize: 2, pattern: [[ITEM.DIAMOND, ITEM.DIAMOND], [ITEM.DIAMOND, ITEM.DIAMOND]], out: { id: B.DIAMOND_BLOCK, count: 1 } },
  { name: 'Explosive TNT', category: 'essentials', gridSize: 3, pattern: [[ITEM.COAL, B.SAND, ITEM.COAL], [B.SAND, ITEM.COAL, B.SAND], [ITEM.COAL, B.SAND, ITEM.COAL]], out: { id: B.TNT, count: 2 } },
  { name: 'Artisan Bread', category: 'essentials', gridSize: 2, shapeless: [{ id: B.TALL_GRASS, count: 3 }], out: { id: ITEM.BREAD, count: 2 } },
];

function buildToolRecipes(tierName, matId, [pick, axe, shovel, sword]) {
  return [
    {
      name: `${tierName} Pickaxe`, category: 'tools', gridSize: 3,
      pattern: [[matId, matId, matId], [null, ITEM.STICK, null], [null, ITEM.STICK, null]],
      out: { id: pick, count: 1 },
    },
    {
      name: `${tierName} Axe`, category: 'tools', gridSize: 3,
      pattern: [[matId, matId], [matId, ITEM.STICK], [null, ITEM.STICK]],
      out: { id: axe, count: 1 },
    },
    {
      name: `${tierName} Shovel`, category: 'tools', gridSize: 3,
      pattern: [[matId], [ITEM.STICK], [ITEM.STICK]],
      out: { id: shovel, count: 1 },
    },
    {
      name: `${tierName} Sword`, category: 'tools', gridSize: 3,
      pattern: [[matId], [matId], [ITEM.STICK]],
      out: { id: sword, count: 1 },
    },
  ];
}

// Normalize a crafting grid (2x2 or 3x3 array) to its tightest bounding box of item IDs
function trimGrid(grid, size) {
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < 0) return null;
  const rows = [];
  for (let r = minR; r <= maxR; r++) {
    const row = [];
    for (let c = minC; c <= maxC; c++) {
      const slot = grid[r * size + c];
      row.push(slot ? slot.id : null);
    }
    rows.push(row);
  }
  return rows;
}

function matchPattern(trimmed, pat) {
  if (trimmed.length !== pat.length || trimmed[0].length !== pat[0].length) return false;
  let normalOk = true, mirrorOk = true;
  const cols = pat[0].length;
  for (let r = 0; r < pat.length; r++) {
    for (let c = 0; c < cols; c++) {
      if (trimmed[r][c] !== pat[r][c]) normalOk = false;
      if (trimmed[r][c] !== pat[r][cols - 1 - c]) mirrorOk = false;
    }
  }
  return normalOk || mirrorOk;
}

export function matchCraftingGrid(grid, size) {
  const counts = new Map();
  let totalItems = 0;
  for (const s of grid) {
    if (s && s.count > 0) {
      counts.set(s.id, (counts.get(s.id) || 0) + 1);
      totalItems++;
    }
  }
  if (totalItems === 0) return null;
  const trimmed = trimGrid(grid, size);

  for (const rec of RECIPES) {
    if (rec.shapeless) {
      let needTotal = 0;
      let ok = true;
      for (const req of rec.shapeless) {
        needTotal += req.count;
        if ((counts.get(req.id) || 0) !== req.count) { ok = false; break; }
      }
      if (ok && needTotal === totalItems) return rec;
    } else if (rec.pattern && trimmed) {
      if (matchPattern(trimmed, rec.pattern)) return rec;
    }
  }
  return null;
}

export function getRecipeIngredients(rec) {
  const map = new Map();
  if (rec.shapeless) {
    for (const r of rec.shapeless) map.set(r.id, (map.get(r.id) || 0) + r.count);
  } else if (rec.pattern) {
    for (const row of rec.pattern) {
      for (const id of row) {
        if (id != null) map.set(id, (map.get(id) || 0) + 1);
      }
    }
  }
  return Array.from(map.entries()).map(([id, count]) => ({ id, count }));
}

// ---- Player Inventory (9 Hotbar + 27 Backpack = 36 slots) ----
export class Inventory {
  constructor(creative = false) {
    this.slots = new Array(36).fill(null); // 0..8 = hotbar, 9..35 = backpack
    this.selected = 0;
    if (creative) this._seedCreativeKit();
  }

  _seedCreativeKit() {
    this.slots[0] = this._makeItem(ITEM.DIAMOND_PICKAXE, 1);
    this.slots[1] = this._makeItem(ITEM.DIAMOND_SWORD, 1);
    this.slots[2] = this._makeItem(ITEM.ORE_SCANNER, 1);
    this.slots[3] = this._makeItem(ITEM.EXCAVATOR_CHARGE, 16);
    this.slots[4] = this._makeItem(B.OAK_PLANKS, 64);
    this.slots[5] = this._makeItem(B.RAIL, 64);
    this.slots[6] = this._makeItem(B.SLIME_BLOCK, 64);
    this.slots[7] = this._makeItem(B.REDSTONE_LAMP, 64);
    this.slots[8] = this._makeItem(B.JACK_O_LANTERN, 64);
  }

  _makeItem(id, count = 1) {
    const def = getDef(id);
    if (!def) return null;
    const item = { id, count };
    if (def.maxDurability) item.durability = def.maxDurability;
    return item;
  }

  getHeld() {
    return this.slots[this.selected];
  }

  countOf(id) {
    let total = 0;
    for (const s of this.slots) {
      if (s && s.id === id) total += s.count;
    }
    return total;
  }

  add(id, count = 1) {
    const def = getDef(id);
    if (!def || count <= 0) return false;
    const maxS = def.stackSize || 64;
    let rem = count;

    // 1. Stack onto existing slots
    if (maxS > 1) {
      for (let i = 0; i < 36 && rem > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < maxS) {
          const take = Math.min(rem, maxS - s.count);
          s.count += take;
          rem -= take;
        }
      }
    }
    // 2. Fill empty slots
    for (let i = 0; i < 36 && rem > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(rem, maxS);
        this.slots[i] = this._makeItem(id, take);
        rem -= take;
      }
    }
    return rem < count;
  }

  remove(id, count = 1) {
    let rem = count;
    for (let i = 35; i >= 0 && rem > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const take = Math.min(rem, s.count);
        s.count -= take;
        rem -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
    return rem === 0;
  }

  consumeHeld(amount = 1) {
    const s = this.slots[this.selected];
    if (!s) return false;
    s.count -= amount;
    if (s.count <= 0) this.slots[this.selected] = null;
    return true;
  }

  damageHeldTool(amount = 1) {
    const s = this.slots[this.selected];
    if (!s || s.durability == null) return false;
    s.durability -= amount;
    if (s.durability <= 0) {
      this.slots[this.selected] = null;
      return true; // broke
    }
    return false;
  }

  canCraftRecipe(rec, hasWorkbench = false) {
    if (rec.gridSize > 2 && !hasWorkbench) return false;
    const reqs = getRecipeIngredients(rec);
    for (const r of reqs) {
      if (this.countOf(r.id) < r.count) return false;
    }
    return true;
  }

  quickCraft(rec, hasWorkbench = false) {
    if (!this.canCraftRecipe(rec, hasWorkbench)) return false;
    const reqs = getRecipeIngredients(rec);
    for (const r of reqs) this.remove(r.id, r.count);
    this.add(rec.out.id, rec.out.count);
    return true;
  }

  serialize() {
    return { selected: this.selected, slots: this.slots };
  }

  deserialize(data) {
    if (!data || !Array.isArray(data.slots)) return;
    this.selected = data.selected | 0;
    this.slots = data.slots.slice(0, 36);
    while (this.slots.length < 36) this.slots.push(null);
  }
}

// Tick all active furnaces in the world (smelts ore -> ingots, sand -> glass, etc.)
export function tickFurnaces(world, dt) {
  for (const [posKey, f] of world.furnaces) {
    const smeltOut = f.input ? SMELTING_RECIPES[f.input.id] : null;
    const canOutput = smeltOut && (!f.output || (f.output.id === smeltOut.id && f.output.count + smeltOut.count <= 64));

    if (f.burnTime > 0) {
      f.burnTime = Math.max(0, f.burnTime - dt);
    }

    if (f.burnTime <= 0 && canOutput && f.fuel && f.fuel.count > 0) {
      const fuelVal = isFuel(f.fuel.id);
      if (fuelVal > 0) {
        f.burnTime = fuelVal * 5.0; // seconds per fuel unit
        f.burnMax = f.burnTime;
        f.fuel.count--;
        if (f.fuel.count <= 0) f.fuel = null;
      }
    }

    const active = f.burnTime > 0 && canOutput;
    if (active) {
      f.progress += dt / 3.5; // 3.5 seconds per smelt
      if (f.progress >= 1.0) {
        f.progress = 0;
        f.input.count--;
        if (f.input.count <= 0) f.input = null;
        if (!f.output) f.output = { id: smeltOut.id, count: smeltOut.count };
        else f.output.count += smeltOut.count;
      }
    } else {
      f.progress = Math.max(0, f.progress - dt * 0.5);
    }

    // Update block visual lit state in world!
    const [wx, wy, wz] = posKey.split(',').map(Number);
    const curB = world.getBlock(wx, wy, wz);
    if (f.burnTime > 0 && curB === B.FURNACE) {
      world.setBlock(wx, wy, wz, B.FURNACE_LIT, true);
    } else if (f.burnTime <= 0 && curB === B.FURNACE_LIT) {
      world.setBlock(wx, wy, wz, B.FURNACE, true);
    }
  }
}
