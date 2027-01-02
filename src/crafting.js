// ============================================================================
// AETHERCRAFT — Crafting, Smelting, Armor Equipment, Potion Brewing & Trading
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, getDef, isFuel, isShieldItem,
  ALL_PLANKS, ALL_LOGS, MAX_ARMOR_POINTS, BALANCE_CONFIG, getEffectiveMaxDurability,
  getEnchantLevel, canApplyEnchantToItem, formatEnchantLabel,
  SMELT_RECIPES, getSmeltRecipe, getSmeltStationType,
} from './constants.js';

export const ARMOR_SLOT_NAMES = ['helmet', 'chestplate', 'leggings', 'boots'];

// Universal Ingredient Tags (accepts ANY wood plank, ANY wood log, or Coal/Charcoal)
export const TAG_ANY_PLANKS = 'tag:any_planks';
export const TAG_ANY_LOG = 'tag:any_log';
export const TAG_COAL_OR_CHARCOAL = 'tag:coal_or_charcoal';

export const ITEM_TAGS = {
  [TAG_ANY_PLANKS]: ALL_PLANKS,
  [TAG_ANY_LOG]: ALL_LOGS,
  [TAG_COAL_OR_CHARCOAL]: [ITEM.COAL, ITEM.CHARCOAL],
};

export const TAG_LABELS = {
  [TAG_ANY_PLANKS]: 'Any Planks',
  [TAG_ANY_LOG]: 'Any Log',
  [TAG_COAL_OR_CHARCOAL]: 'Coal or Charcoal',
};

export function isIngredientTag(idOrTag) {
  return typeof idOrTag === 'string' && Object.prototype.hasOwnProperty.call(ITEM_TAGS, idOrTag);
}

export function ingredientMatches(actualId, reqIdOrTag) {
  if (reqIdOrTag == null) return actualId == null;
  if (actualId == null) return false;
  if (isIngredientTag(reqIdOrTag)) return ITEM_TAGS[reqIdOrTag].includes(actualId);
  return actualId === reqIdOrTag;
}

export function getIngredientLabel(idOrTag) {
  if (isIngredientTag(idOrTag)) return TAG_LABELS[idOrTag] || idOrTag;
  return getDef(idOrTag)?.name || String(idOrTag);
}

// Backwards-compatible Smelting map view derived from unified SMELT_RECIPES in constants.js
export const SMELTING_RECIPES = {};
for (const [inId, rec] of Object.entries(SMELT_RECIPES)) {
  SMELTING_RECIPES[inId] = { id: rec.out, count: rec.count, xp: rec.xp, category: rec.category, fillsBucket: Boolean(rec.fillsBucket) };
}

// Complete Witchwood Alchemy & Potion Recipe Book (Requires gathered ingredients + Brewing Stand / Cauldron!)
export const POTION_RECIPES = [
  {
    id: ITEM.POTION_HASTE,
    name: 'Potion of Haste',
    effect: 'haste',
    duration: '3:00',
    color: '#ffd84a',
    desc: '+65% mining & tool swing speed for effortless tunneling and quarrying.',
    gatherHint: 'Gather Witch Wart in Witchwood Mire, Amethyst underground, and Glowstone Dust.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.AMETHYST_SHARD, count: 1 },
      { id: ITEM.GLOW_DUST, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_SPEED,
    name: 'Potion of Swiftness',
    effect: 'speed',
    duration: '3:00',
    color: '#5ce1ff',
    desc: '+42% sprint & travel speed across vast biomes and desert dunes.',
    gatherHint: 'Harvest Sugarcane along rivers or oases to craft Cane Sugar + Swamp Witch Wart.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.SUGAR, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_NIGHT_VISION,
    name: 'Potion of Night Vision',
    effect: 'night_vision',
    duration: '4:00',
    color: '#6b7aff',
    desc: 'Illuminates pitch-black caves, mineshafts, and midnight forests in crystal clarity.',
    gatherHint: 'Harvest Carrots from Villages and gild them with Gold Ingots to craft a Golden Carrot.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.GOLDEN_CARROT, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_INVIS,
    name: 'Potion of Invisibility',
    effect: 'invisibility',
    duration: '3:00',
    color: '#cbd5e1',
    desc: 'Turns you ghostly translucent — Zombies, Skeletons, Spiders, Creepers & Witches lose sight of you!',
    gatherHint: 'Combine a Spider Eye, Cane Sugar & Red Mushroom into a Fermented Spider Eye.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.GOLDEN_CARROT, count: 1 },
      { id: ITEM.FERMENTED_EYE, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_HEAL,
    name: 'Potion of Healing',
    effect: 'healing',
    duration: 'Instant',
    color: '#ff4757',
    desc: 'Instantly restores +10 HP during tough mob battles or cave rescues.',
    gatherHint: 'Craft a Glistening Melon from Melon Slices and Gold Ingots.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.GLISTERING_MELON, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_REGEN,
    name: 'Potion of Regeneration',
    effect: 'regeneration',
    duration: '1:00',
    color: '#f472b6',
    desc: 'Steadily regenerates health every 1.5 seconds even while fighting.',
    gatherHint: 'Craft Blazing Ember from Magma or Coal + Redstone, plus Glowstone Dust.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.MAGMA_EMBER, count: 1 },
      { id: ITEM.GLOW_DUST, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_JUMP,
    name: 'Potion of Leaping',
    effect: 'jump',
    duration: '3:00',
    color: '#4ade80',
    desc: 'Boosts jump height by +32% and cushions hard landings.',
    gatherHint: 'Gather Slime Blocks from mineshafts (or craft from Grass + Emerald) and Cane Sugar.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: B.SLIME_BLOCK, count: 1 },
      { id: ITEM.SUGAR, count: 1 },
    ],
  },
  {
    id: ITEM.POTION_WATER_BREATH,
    name: 'Potion of Water Breathing',
    effect: 'water_breathing',
    duration: '4:00',
    color: '#38bdf8',
    desc: 'Breathe effortlessly underwater to explore Coral Reefs & Ocean Monuments.',
    gatherHint: 'Catch Raw Cod with a Fishing Rod or in rivers + Witch Wart.',
    ingredients: [
      { id: ITEM.GLASS_BOTTLE, count: 1 },
      { id: ITEM.SWAMP_WART_ITEM, count: 1 },
      { id: ITEM.RAW_FISH, count: 1 },
    ],
  },
];

export function canBrewPotion(inv, recipe) {
  if (!inv || !recipe) return false;
  for (const ing of recipe.ingredients) {
    if (inv.countOf(ing.id) < ing.count) return false;
  }
  return true;
}

export function brewPotion(inv, recipe) {
  if (!canBrewPotion(inv, recipe)) return false;
  for (const ing of recipe.ingredients) inv.remove(ing.id, ing.count);
  inv.add(recipe.id, 1);
  return true;
}

// Legacy fallback array kept empty-safe; live trading uses src/villagers.js 13-profession individualized offers!
export const VILLAGER_TRADES = [];

// Complete Crafting Recipes
export const RECIPES = [
  // ---- ESSENTIALS & 8 DISTINCT WOOD PLANKS ----
  { name: 'Oak Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.OAK_LOG, count: 1 }], out: { id: B.OAK_PLANKS, count: 4 } },
  { name: 'Spruce Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SPRUCE_LOG, count: 1 }], out: { id: B.SPRUCE_PLANKS, count: 4 } },
  { name: 'Birch Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.BIRCH_LOG, count: 1 }], out: { id: B.BIRCH_PLANKS, count: 4 } },
  { name: 'Cherry Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SAKURA_LOG, count: 1 }], out: { id: B.CHERRY_PLANKS, count: 4 } },
  { name: 'Jungle Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.JUNGLE_LOG, count: 1 }], out: { id: B.JUNGLE_PLANKS, count: 4 } },
  { name: 'Witchwood Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SWAMP_LOG, count: 1 }], out: { id: B.WITCHWOOD_PLANKS, count: 4 } },
  { name: 'Acacia Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.ACACIA_LOG, count: 1 }], out: { id: B.ACACIA_PLANKS, count: 4 } },
  { name: 'Dark Oak Planks', category: 'essentials', gridSize: 2, shapeless: [{ id: B.DARK_OAK_LOG, count: 1 }], out: { id: B.DARK_OAK_PLANKS, count: 4 } },
  { name: 'Wooden Sticks', category: 'essentials', gridSize: 2, pattern: [[TAG_ANY_PLANKS], [TAG_ANY_PLANKS]], out: { id: ITEM.STICK, count: 4 } },
  { name: 'Workbench', category: 'essentials', gridSize: 2, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.CRAFTING_TABLE, count: 1 } },
  { name: 'Torch', category: 'lighting', gridSize: 2, pattern: [[TAG_COAL_OR_CHARCOAL], [ITEM.STICK]], out: { id: B.TORCH, count: 4 } },
  { name: 'Furnace', category: 'essentials', gridSize: 3, pattern: [[B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, null, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.FURNACE, count: 1 } },
  { name: 'Blast Furnace', category: 'essentials', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, B.FURNACE, ITEM.IRON_INGOT], [B.SMOOTH_STONE, B.SMOOTH_STONE, B.SMOOTH_STONE]], out: { id: B.BLAST_FURNACE, count: 1 } },
  { name: 'Smoker', category: 'essentials', gridSize: 3, pattern: [[null, TAG_ANY_LOG, null], [TAG_ANY_LOG, B.FURNACE, TAG_ANY_LOG], [null, TAG_ANY_LOG, null]], out: { id: B.SMOKER, count: 1 } },
  { name: 'Anvil', category: 'essentials', gridSize: 3, pattern: [[B.IRON_BLOCK, B.IRON_BLOCK, B.IRON_BLOCK], [null, ITEM.IRON_INGOT, null], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.ANVIL, count: 1 } },
  { name: 'Storage Chest', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, null, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.CHEST, count: 1 } },
  // Distinct Color-Matched Bed Crafting Recipes (3 Matching Wool + 3 Any Planks)
  { name: 'White Bed',  category: 'essentials', gridSize: 3, pattern: [[B.WOOL_WHITE,  B.WOOL_WHITE,  B.WOOL_WHITE],  [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_WHITE,  count: 1 } },
  { name: 'Red Bed',    category: 'essentials', gridSize: 3, pattern: [[B.WOOL_RED,    B.WOOL_RED,    B.WOOL_RED],    [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.BED_FOOT,      count: 1 } },
  { name: 'Pink Bed',   category: 'essentials', gridSize: 3, pattern: [[B.WOOL_PINK,   B.WOOL_PINK,   B.WOOL_PINK],   [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_PINK,   count: 1 } },
  { name: 'Blue Bed',   category: 'essentials', gridSize: 3, pattern: [[B.WOOL_BLUE,   B.WOOL_BLUE,   B.WOOL_BLUE],   [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_BLUE,   count: 1 } },
  { name: 'Yellow Bed', category: 'essentials', gridSize: 3, pattern: [[B.WOOL_YELLOW, B.WOOL_YELLOW, B.WOOL_YELLOW], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_YELLOW, count: 1 } },
  { name: 'Green Bed',  category: 'essentials', gridSize: 3, pattern: [[B.WOOL_GREEN,  B.WOOL_GREEN,  B.WOOL_GREEN],  [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_GREEN,  count: 1 } },
  { name: 'Black Bed',  category: 'essentials', gridSize: 3, pattern: [[B.WOOL_BLACK,  B.WOOL_BLACK,  B.WOOL_BLACK],  [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BED_BLACK,  count: 1 } },
  { name: 'Wooden Boat', category: 'tools', gridSize: 3, pattern: [[TAG_ANY_PLANKS, null, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: ITEM.BOAT, count: 1 } },
  { name: 'Boat with Chest', category: 'tools', gridSize: 2, pattern: [[B.CHEST], [ITEM.BOAT]], out: { id: ITEM.BOAT_CHEST, count: 1 } },
  { name: 'Timber Door (2-Block)', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.DOOR_CLOSED, count: 2 } },
  { name: 'Oak Trapdoor', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.TRAPDOOR, count: 2 } },
  { name: 'Oak Stairs', category: 'building', gridSize: 3, pattern: [[TAG_ANY_PLANKS, null, null], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, null], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.OAK_STAIRS, count: 4 } },
  { name: 'Cobblestone Stairs', category: 'building', gridSize: 3, pattern: [[B.COBBLESTONE, null, null], [B.COBBLESTONE, B.COBBLESTONE, null], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.COBBLE_STAIRS, count: 4 } },
  { name: 'Stone Brick Stairs', category: 'building', gridSize: 3, pattern: [[B.STONE_BRICKS, null, null], [B.STONE_BRICKS, B.STONE_BRICKS, null], [B.STONE_BRICKS, B.STONE_BRICKS, B.STONE_BRICKS]], out: { id: B.STONE_BRICK_STAIRS, count: 4 } },
  { name: 'Oak Ladder', category: 'essentials', gridSize: 3, pattern: [[ITEM.STICK, null, ITEM.STICK], [ITEM.STICK, ITEM.STICK, ITEM.STICK], [ITEM.STICK, null, ITEM.STICK]], out: { id: B.LADDER, count: 4 } },
  { name: 'Oak Fence', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, ITEM.STICK, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, ITEM.STICK, TAG_ANY_PLANKS]], out: { id: B.OAK_FENCE, count: 4 } },
  { name: 'Mineshaft Rail', category: 'essentials', gridSize: 3, pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.STICK, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT]], out: { id: B.RAIL, count: 16 } },
  { name: 'Mineshaft Rail (Plank Ties)', category: 'essentials', gridSize: 3, pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, TAG_ANY_PLANKS, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT]], out: { id: B.RAIL, count: 16 } },
  // ---- BASIC REDSTONE CIRCUIT KIT ----
  { name: 'Redstone Torch', category: 'essentials', gridSize: 2, pattern: [[ITEM.REDSTONE], [ITEM.STICK]], out: { id: B.REDSTONE_TORCH, count: 1 } },
  { name: 'Lever', category: 'essentials', gridSize: 2, pattern: [[ITEM.STICK], [B.COBBLESTONE]], out: { id: B.LEVER, count: 1 } },
  { name: 'Stone Button', category: 'essentials', gridSize: 2, shapeless: [{ id: B.STONE, count: 1 }], out: { id: B.STONE_BUTTON, count: 1 } },
  { name: 'Oak Button', category: 'essentials', gridSize: 2, shapeless: [{ id: TAG_ANY_PLANKS, count: 1 }], out: { id: B.WOODEN_BUTTON, count: 1 } },
  { name: 'Stone Pressure Plate', category: 'essentials', gridSize: 2, pattern: [[B.STONE, B.STONE]], out: { id: B.PRESSURE_PLATE, count: 1 } },
  { name: 'Wooden Pressure Plate', category: 'essentials', gridSize: 2, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.WOODEN_PRESSURE_PLATE, count: 1 } },
  { name: 'Redstone Repeater', category: 'essentials', gridSize: 3, pattern: [[B.REDSTONE_TORCH, ITEM.REDSTONE, B.REDSTONE_TORCH], [B.STONE, B.STONE, B.STONE]], out: { id: B.REDSTONE_REPEATER, count: 1 } },
  { name: 'Piston', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [B.COBBLESTONE, ITEM.IRON_INGOT, B.COBBLESTONE], [B.COBBLESTONE, ITEM.REDSTONE, B.COBBLESTONE]], out: { id: B.PISTON, count: 1 } },
  { name: 'Sticky Piston', category: 'essentials', gridSize: 2, pattern: [[ITEM.SLIMEBALL], [B.PISTON]], out: { id: B.STICKY_PISTON, count: 1 } },
  { name: 'Sticky Piston (Slime Block)', category: 'essentials', gridSize: 2, pattern: [[B.SLIME_BLOCK], [B.PISTON]], out: { id: B.STICKY_PISTON, count: 1 } },
  { name: 'Slimeball (from Slime Block)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.SLIME_BLOCK, count: 1 }], out: { id: ITEM.SLIMEBALL, count: 4 } },
  { name: 'Red Carpet', category: 'building', gridSize: 2, pattern: [[B.WOOL_RED, B.WOOL_RED]], out: { id: B.CARPET_RED, count: 3 } },
  { name: 'White Carpet', category: 'building', gridSize: 2, pattern: [[B.WOOL_WHITE, B.WOOL_WHITE]], out: { id: B.CARPET_WHITE, count: 3 } },
  { name: 'Iron Bars', category: 'building', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.IRON_BARS, count: 16 } },
  { name: 'Cured Leather (Woven)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: ITEM.STRING, count: 2 }], out: { id: ITEM.LEATHER, count: 2 } },
  { name: 'Paper', category: 'essentials', gridSize: 3, pattern: [[B.SUGARCANE, B.SUGARCANE, B.SUGARCANE]], out: { id: ITEM.PAPER, count: 3 } },
  { name: 'Leather Book', category: 'essentials', gridSize: 2, shapeless: [{ id: ITEM.LEATHER, count: 1 }, { id: ITEM.PAPER, count: 3 }], out: { id: ITEM.BOOK, count: 1 } },
  { name: 'Leather Book (Cane)', category: 'essentials', gridSize: 2, shapeless: [{ id: ITEM.LEATHER, count: 1 }, { id: B.SUGARCANE, count: 3 }], out: { id: ITEM.BOOK, count: 1 } },
  { name: 'Compass', category: 'tools', gridSize: 3, pattern: [[null, ITEM.IRON_INGOT, null], [ITEM.IRON_INGOT, ITEM.REDSTONE, ITEM.IRON_INGOT], [null, ITEM.IRON_INGOT, null]], out: { id: ITEM.COMPASS, count: 1 } },
  { name: 'Flint (from Gravel)', category: 'essentials', gridSize: 2, shapeless: [{ id: B.GRAVEL, count: 2 }], out: { id: ITEM.FLINT, count: 1 } },

  // ---- UTILITY, RANGED WEAPONS, FISHING ROD & OFF-HAND SHIELD ----
  { name: 'Flint and Steel', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.IRON_INGOT, count: 1 }, { id: ITEM.FLINT, count: 1 }], out: { id: ITEM.FLINT_AND_STEEL, count: 1 } },
  { name: 'Iron Shears', category: 'tools', gridSize: 2, pattern: [[null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, null]], out: { id: ITEM.SHEARS, count: 1 } },
  { name: 'Fishing Rod', category: 'tools', gridSize: 3, pattern: [[null, null, ITEM.STICK], [null, ITEM.STICK, ITEM.STRING], [ITEM.STICK, null, ITEM.STRING]], out: { id: ITEM.FISHING_ROD, count: 1 } },
  { name: 'Recurve Bow', category: 'tools', gridSize: 3, pattern: [[null, ITEM.STICK, ITEM.STRING], [ITEM.STICK, null, ITEM.STRING], [null, ITEM.STICK, ITEM.STRING]], out: { id: ITEM.BOW, count: 1 } },
  { name: 'Heavy Crossbow', category: 'tools', gridSize: 3, pattern: [[ITEM.STICK, ITEM.IRON_INGOT, ITEM.STICK], [ITEM.STRING, ITEM.STICK, ITEM.STRING], [null, ITEM.STICK, null]], out: { id: ITEM.CROSSBOW, count: 1 } },
  { name: 'Arrows (Feathered)', category: 'tools', gridSize: 3, pattern: [[ITEM.FLINT], [ITEM.STICK], [ITEM.FEATHER]], out: { id: ITEM.ARROW, count: 4 } },
  { name: 'Arrows (Strung)', category: 'tools', gridSize: 3, pattern: [[ITEM.FLINT], [ITEM.STICK], [ITEM.STRING]], out: { id: ITEM.ARROW, count: 4 } },
  { name: 'Wood Shield', category: 'armor', gridSize: 3, pattern: [[TAG_ANY_PLANKS, ITEM.STICK, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [null, TAG_ANY_PLANKS, null]], out: { id: ITEM.WOOD_SHIELD, count: 1 } },
  { name: 'Iron Shield', category: 'armor', gridSize: 3, pattern: [[TAG_ANY_PLANKS, ITEM.IRON_INGOT, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [null, TAG_ANY_PLANKS, null]], out: { id: ITEM.SHIELD, count: 1 } },
  { name: 'Diamond Shield', category: 'armor', gridSize: 3, pattern: [[TAG_ANY_PLANKS, ITEM.DIAMOND, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, ITEM.DIAMOND, TAG_ANY_PLANKS], [null, TAG_ANY_PLANKS, null]], out: { id: ITEM.DIAMOND_SHIELD, count: 1 } },
  { name: 'Emerald Shield', category: 'armor', gridSize: 3, pattern: [[TAG_ANY_PLANKS, ITEM.EMERALD, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, ITEM.EMERALD, TAG_ANY_PLANKS], [null, TAG_ANY_PLANKS, null]], out: { id: ITEM.EMERALD_SHIELD, count: 1 } },
  { name: 'Iron Bucket', category: 'tools', gridSize: 3, pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [null, ITEM.IRON_INGOT, null]], out: { id: ITEM.BUCKET, count: 1 } },

  // ---- VILLAGER JOB SITE WORKSTATIONS ----
  { name: 'Lectern', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [null, B.BOOKSHELF, null], [null, TAG_ANY_PLANKS, null]], out: { id: B.LECTERN, count: 1 } },
  { name: 'Grindstone', category: 'essentials', gridSize: 3, pattern: [[ITEM.STICK, B.STONE, ITEM.STICK], [TAG_ANY_PLANKS, null, TAG_ANY_PLANKS]], out: { id: B.GRINDSTONE, count: 1 } },
  { name: 'Smithing Table', category: 'essentials', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT], [TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.SMITHING_TABLE, count: 1 } },
  { name: 'Composter', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, null, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, null, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.COMPOSTER, count: 1 } },
  { name: 'Fletching Table', category: 'essentials', gridSize: 3, pattern: [[ITEM.FLINT, ITEM.FLINT], [TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.FLETCHING_TABLE, count: 1 } },
  { name: 'Oak Slab', category: 'blocks', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.OAK_SLAB, count: 6 } },
  { name: 'Barrel', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, B.OAK_SLAB, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, null, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, B.OAK_SLAB, TAG_ANY_PLANKS]], out: { id: B.BARREL, count: 1 } },
  { name: 'Beehive', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [ITEM.HONEYCOMB, ITEM.HONEYCOMB, ITEM.HONEYCOMB], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.BEEHIVE, count: 1 } },
  { name: 'Cartography Table', category: 'essentials', gridSize: 3, pattern: [[ITEM.PAPER, ITEM.PAPER], [TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.CARTOGRAPHY_TABLE, count: 1 } },
  { name: 'Stonecutter', category: 'essentials', gridSize: 3, pattern: [[null, ITEM.IRON_INGOT, null], [B.STONE, B.STONE, B.STONE]], out: { id: B.STONECUTTER, count: 1 } },
  { name: 'Loom', category: 'essentials', gridSize: 2, pattern: [[ITEM.STRING, ITEM.STRING], [TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.LOOM, count: 1 } },

  // ---- ALCHEMY & POTION INGREDIENTS ----
  { name: 'Brewing Stand', category: 'alchemy', gridSize: 3, pattern: [[null, ITEM.MAGMA_EMBER, null], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.BREWING_STAND, count: 1 } },
  { name: 'Brewing Stand (Gold)', category: 'alchemy', gridSize: 3, pattern: [[null, ITEM.GOLD_INGOT, null], [B.COBBLESTONE, ITEM.AMETHYST_SHARD, B.COBBLESTONE]], out: { id: B.BREWING_STAND, count: 1 } },
  { name: 'Cauldron', category: 'alchemy', gridSize: 3, pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.CAULDRON, count: 1 } },
  { name: 'Water Vial', category: 'alchemy', gridSize: 3, pattern: [[B.GLASS, null, B.GLASS], [null, B.GLASS, null]], out: { id: ITEM.GLASS_BOTTLE, count: 3 } },
  { name: 'Cane Sugar', category: 'alchemy', gridSize: 2, shapeless: [{ id: B.SUGARCANE, count: 1 }], out: { id: ITEM.SUGAR, count: 2 } },
  { name: 'Golden Carrot', category: 'alchemy', gridSize: 2, shapeless: [{ id: ITEM.CARROT, count: 1 }, { id: ITEM.GOLD_INGOT, count: 2 }], out: { id: ITEM.GOLDEN_CARROT, count: 1 } },
  { name: 'Golden Apple', category: 'food', gridSize: 3, pattern: [[ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, ITEM.APPLE, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT]], out: { id: ITEM.GOLDEN_APPLE, count: 1 } },
  { name: 'Fermented Spider Eye', category: 'alchemy', gridSize: 2, shapeless: [{ id: ITEM.SPIDER_EYE, count: 1 }, { id: ITEM.SUGAR, count: 1 }, { id: B.RED_MUSHROOM, count: 1 }], out: { id: ITEM.FERMENTED_EYE, count: 1 } },
  { name: 'Glistening Melon', category: 'alchemy', gridSize: 2, shapeless: [{ id: ITEM.MELON_SLICE, count: 1 }, { id: ITEM.GOLD_INGOT, count: 2 }], out: { id: ITEM.GLISTERING_MELON, count: 1 } },
  { name: 'Glowstone Dust', category: 'alchemy', gridSize: 2, shapeless: [{ id: B.GLOWSTONE, count: 1 }], out: { id: ITEM.GLOW_DUST, count: 4 } },
  { name: 'Glowstone Dust (Alchemic)', category: 'alchemy', gridSize: 2, shapeless: [{ id: ITEM.REDSTONE, count: 1 }, { id: ITEM.GOLD_INGOT, count: 1 }], out: { id: ITEM.GLOW_DUST, count: 3 } },
  { name: 'Blazing Ember (Magma)', category: 'alchemy', gridSize: 2, shapeless: [{ id: B.MAGMA, count: 1 }], out: { id: ITEM.MAGMA_EMBER, count: 2 } },
  { name: 'Blazing Ember (Coal)', category: 'alchemy', gridSize: 2, shapeless: [{ id: ITEM.COAL, count: 2 }, { id: ITEM.REDSTONE, count: 1 }], out: { id: ITEM.MAGMA_EMBER, count: 2 } },

  // ---- VILLAGE FARMING & CULINARY ----
  { name: 'Melon Seeds', category: 'food', gridSize: 2, shapeless: [{ id: ITEM.MELON_SLICE, count: 1 }], out: { id: ITEM.MELON_SEEDS, count: 2 } },
  { name: 'Artisan Bread (Wheat)', category: 'food', gridSize: 3, pattern: [[ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT]], out: { id: ITEM.BREAD, count: 2 } },
  { name: 'Cookie', category: 'food', gridSize: 3, pattern: [[ITEM.WHEAT, ITEM.SUGAR, ITEM.WHEAT]], out: { id: ITEM.COOKIE, count: 8 } },
  { name: 'Steamed Rice Bowl', category: 'food', gridSize: 2, shapeless: [{ id: ITEM.RICE, count: 3 }, { id: TAG_ANY_PLANKS, count: 1 }], out: { id: ITEM.RICE_BOWL, count: 1 } },
  { name: 'Beetroot Stew', category: 'food', gridSize: 2, shapeless: [{ id: ITEM.BEETROOT, count: 3 }, { id: TAG_ANY_PLANKS, count: 1 }], out: { id: ITEM.BEETROOT_SOUP, count: 1 } },
  { name: 'Hay Bale (Wheat)', category: 'building', gridSize: 2, pattern: [[ITEM.WHEAT, ITEM.WHEAT], [ITEM.WHEAT, ITEM.WHEAT]], out: { id: B.HAY_BALE, count: 1 } },

  // ---- ARMOR SETS (5 Tiers: Leather, Gold, Iron, Diamond, and Superior Emerald!) ----
  ...buildArmorRecipes('Leather', ITEM.LEATHER, [ITEM.LEATHER_HELMET, ITEM.LEATHER_CHESTPLATE, ITEM.LEATHER_LEGGINGS, ITEM.LEATHER_BOOTS]),
  ...buildArmorRecipes('Gold', ITEM.GOLD_INGOT, [ITEM.GOLD_HELMET, ITEM.GOLD_CHESTPLATE, ITEM.GOLD_LEGGINGS, ITEM.GOLD_BOOTS]),
  ...buildArmorRecipes('Iron', ITEM.IRON_INGOT, [ITEM.IRON_HELMET, ITEM.IRON_CHESTPLATE, ITEM.IRON_LEGGINGS, ITEM.IRON_BOOTS]),
  ...buildArmorRecipes('Diamond', ITEM.DIAMOND, [ITEM.DIAMOND_HELMET, ITEM.DIAMOND_CHESTPLATE, ITEM.DIAMOND_LEGGINGS, ITEM.DIAMOND_BOOTS]),
  ...buildArmorRecipes('Emerald', ITEM.EMERALD, [ITEM.EMERALD_HELMET, ITEM.EMERALD_CHESTPLATE, ITEM.EMERALD_LEGGINGS, ITEM.EMERALD_BOOTS]),

  // ---- ORE-FINDING & EXCAVATION TOOLS ----
  { name: 'Ore Sonar Detector', category: 'tools', gridSize: 3, pattern: [[null, ITEM.IRON_INGOT, null], [ITEM.IRON_INGOT, ITEM.REDSTONE, ITEM.IRON_INGOT], [null, ITEM.COAL, null]], out: { id: ITEM.ORE_SCANNER, count: 1 } },
  { name: 'Ore Sonar Detector (Gold)', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.IRON_INGOT, count: 2 }, { id: ITEM.GOLD_INGOT, count: 1 }, { id: ITEM.COAL, count: 1 }], out: { id: ITEM.ORE_SCANNER, count: 1 } },
  { name: 'Quarry Mining Charge', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.COAL, count: 2 }, { id: B.SAND, count: 2 }], out: { id: ITEM.EXCAVATOR_CHARGE, count: 3 } },
  { name: 'Quarry Charge (Gunpowder)', category: 'tools', gridSize: 2, shapeless: [{ id: ITEM.GUNPOWDER, count: 1 }, { id: B.SAND, count: 1 }, { id: ITEM.REDSTONE, count: 1 }], out: { id: ITEM.EXCAVATOR_CHARGE, count: 4 } },

  // ---- TOOLS & GEAR (All 6 Tiers incl. Hoes & Superior Emerald Tier!) ----
  ...buildToolRecipes('Wood', TAG_ANY_PLANKS, [ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SWORD, ITEM.WOOD_HOE]),
  ...buildToolRecipes('Stone', B.COBBLESTONE, [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_SWORD, ITEM.STONE_HOE]),
  ...buildToolRecipes('Gold', ITEM.GOLD_INGOT, [ITEM.GOLD_PICKAXE, ITEM.GOLD_AXE, ITEM.GOLD_SHOVEL, ITEM.GOLD_SWORD, ITEM.GOLD_HOE]),
  ...buildToolRecipes('Iron', ITEM.IRON_INGOT, [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_SWORD, ITEM.IRON_HOE]),
  ...buildToolRecipes('Diamond', ITEM.DIAMOND, [ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SWORD, ITEM.DIAMOND_HOE]),
  ...buildToolRecipes('Emerald', ITEM.EMERALD, [ITEM.EMERALD_PICKAXE, ITEM.EMERALD_AXE, ITEM.EMERALD_SHOVEL, ITEM.EMERALD_SWORD, ITEM.EMERALD_HOE]),

  // ---- LIGHTING & ATMOSPHERE ----
  { name: 'Iron Lantern', category: 'lighting', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, B.TORCH, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.LANTERN, count: 2 } },
  { name: 'Campfire', category: 'lighting', gridSize: 3, pattern: [[null, ITEM.STICK, null], [ITEM.STICK, TAG_COAL_OR_CHARCOAL, ITEM.STICK], [TAG_ANY_LOG, TAG_ANY_LOG, TAG_ANY_LOG]], out: { id: B.CAMPFIRE, count: 1 } },
  { name: 'Solar Glowstone', category: 'lighting', gridSize: 2, pattern: [[B.TORCH, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, B.TORCH]], out: { id: B.GLOWSTONE, count: 2 } },
  { name: 'Redstone Lamp', category: 'lighting', gridSize: 3, pattern: [[null, ITEM.REDSTONE, null], [ITEM.REDSTONE, B.GLOWSTONE, ITEM.REDSTONE], [null, ITEM.REDSTONE, null]], out: { id: B.REDSTONE_LAMP, count: 1 } },
  { name: "Jack o'Lantern", category: 'lighting', gridSize: 2, pattern: [[B.PUMPKIN], [B.TORCH]], out: { id: B.JACK_O_LANTERN, count: 1 } },
  { name: 'Aether Crystal Block', category: 'lighting', gridSize: 2, pattern: [[ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD], [ITEM.AMETHYST_SHARD, ITEM.AMETHYST_SHARD]], out: { id: B.AMETHYST_BLOCK, count: 1 } },
  { name: 'Sea Lantern', category: 'lighting', gridSize: 3, pattern: [[ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_CRYSTALS], [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_CRYSTALS, ITEM.PRISMARINE_SHARD]], out: { id: B.SEA_LANTERN, count: 1 } },
  { name: 'Beacon', category: 'lighting', gridSize: 3, pattern: [[B.GLASS, B.GLASS, B.GLASS], [B.GLASS, ITEM.DIAMOND, B.GLASS], [B.OBSIDIAN, B.OBSIDIAN, B.OBSIDIAN]], out: { id: B.BEACON, count: 1 } },

  // ---- PRISMARINE & OCEAN MONUMENT BLOCKS ----
  { name: 'Prismarine', category: 'building', gridSize: 2, pattern: [[ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD]], out: { id: B.PRISMARINE, count: 1 } },
  { name: 'Prismarine Bricks', category: 'building', gridSize: 3, pattern: [[ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD]], out: { id: B.PRISMARINE_BRICKS, count: 1 } },
  { name: 'Dark Prismarine', category: 'building', gridSize: 3, pattern: [[ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_SHARD, TAG_COAL_OR_CHARCOAL, ITEM.PRISMARINE_SHARD], [ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD, ITEM.PRISMARINE_SHARD]], out: { id: B.DARK_PRISMARINE, count: 1 } },

  // ---- CLASSIC MINECRAFT UTILITY & SPECIAL BLOCKS ----
  { name: 'Enchanting Table', category: 'essentials', gridSize: 3, pattern: [[null, ITEM.BOOK, null], [ITEM.DIAMOND, B.OBSIDIAN, ITEM.DIAMOND], [B.OBSIDIAN, B.OBSIDIAN, B.OBSIDIAN]], out: { id: B.ENCHANT_TABLE, count: 1 } },
  { name: 'Enchanting Table (Scholar)', category: 'essentials', gridSize: 3, pattern: [[null, B.BOOKSHELF, null], [ITEM.DIAMOND, B.OBSIDIAN, ITEM.DIAMOND], [B.OBSIDIAN, B.OBSIDIAN, B.OBSIDIAN]], out: { id: B.ENCHANT_TABLE, count: 1 } },
  { name: 'Jukebox', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, ITEM.DIAMOND, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.JUKEBOX, count: 1 } },
  { name: 'Note Block', category: 'essentials', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, ITEM.REDSTONE, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.NOTE_BLOCK, count: 1 } },
  { name: 'Bouncy Slime Block', category: 'essentials', gridSize: 2, shapeless: [{ id: B.TALL_GRASS, count: 2 }, { id: ITEM.EMERALD, count: 1 }], out: { id: B.SLIME_BLOCK, count: 2 } },
  { name: 'Absorbent Sponge', category: 'essentials', gridSize: 2, shapeless: [{ id: B.WOOL_YELLOW, count: 1 }, { id: B.SAND, count: 2 }], out: { id: B.SPONGE, count: 2 } },
  { name: 'Hay Bale', category: 'building', gridSize: 2, pattern: [[B.TALL_GRASS, B.TALL_GRASS], [B.TALL_GRASS, B.TALL_GRASS]], out: { id: B.HAY_BALE, count: 2 } },
  { name: 'White Wool (String)', category: 'building', gridSize: 2, pattern: [[ITEM.STRING, ITEM.STRING], [ITEM.STRING, ITEM.STRING]], out: { id: B.WOOL_WHITE, count: 1 } },
  { name: 'Pink Wool (Cherry)', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.SAKURA_LEAVES, count: 1 }], out: { id: B.WOOL_PINK, count: 1 } },
  { name: 'Red Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.FLOWER_RED, count: 1 }], out: { id: B.WOOL_RED, count: 1 } },
  { name: 'Yellow Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.FLOWER_YELLOW, count: 1 }], out: { id: B.WOOL_YELLOW, count: 1 } },
  { name: 'Blue Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: ITEM.LAPIS, count: 1 }], out: { id: B.WOOL_BLUE, count: 1 } },
  { name: 'Green Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: B.CACTUS, count: 1 }], out: { id: B.WOOL_GREEN, count: 1 } },
  { name: 'Black Wool', category: 'building', gridSize: 2, shapeless: [{ id: B.WOOL_WHITE, count: 1 }, { id: TAG_COAL_OR_CHARCOAL, count: 1 }], out: { id: B.WOOL_BLACK, count: 1 } },

  // ---- ARCHITECTURAL & MINERAL BUILDING BLOCKS ----
  { name: 'Stone Bricks', category: 'building', gridSize: 2, pattern: [[B.STONE, B.STONE], [B.STONE, B.STONE]], out: { id: B.STONE_BRICKS, count: 4 } },
  { name: 'Stone Bricks (from Cobble)', category: 'building', gridSize: 2, pattern: [[B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE]], out: { id: B.STONE_BRICKS, count: 4 } },
  { name: 'Moss Stone', category: 'building', gridSize: 2, shapeless: [{ id: B.COBBLESTONE, count: 1 }, { id: B.TALL_GRASS, count: 1 }], out: { id: B.MOSS_STONE, count: 2 } },
  { name: 'Carved Runestone', category: 'building', gridSize: 2, pattern: [[B.STONE_BRICKS, ITEM.AMETHYST_SHARD], [B.STONE_BRICKS, B.STONE_BRICKS]], out: { id: B.CARVED_STONE, count: 4 } },
  { name: 'Mossy Stone Bricks', category: 'building', gridSize: 2, shapeless: [{ id: B.STONE_BRICKS, count: 1 }, { id: B.TALL_GRASS, count: 1 }], out: { id: B.MOSSY_BRICKS, count: 2 } },
  { name: 'Timber Frame Wall', category: 'building', gridSize: 2, pattern: [[TAG_ANY_LOG, TAG_ANY_PLANKS], [TAG_ANY_PLANKS, TAG_ANY_LOG]], out: { id: B.TIMBER_FRAME, count: 4 } },
  { name: 'Slate Roof Shingles', category: 'building', gridSize: 2, pattern: [[B.COBBLESTONE, B.BASALT], [B.BASALT, B.COBBLESTONE]], out: { id: B.ROOF_SHINGLES, count: 4 } },
  { name: 'Pagoda Red Tiles', category: 'building', gridSize: 2, pattern: [[B.TERRACOTTA, B.TERRACOTTA], [B.TERRACOTTA, B.TERRACOTTA]], out: { id: B.RED_BRICK_ROOF, count: 4 } },
  { name: 'Bricks (from Brick)', category: 'building', gridSize: 2, pattern: [[ITEM.BRICK, ITEM.BRICK], [ITEM.BRICK, ITEM.BRICK]], out: { id: B.BRICKS, count: 1 } },
  { name: 'Clay Block (from Clay Balls)', category: 'building', gridSize: 2, pattern: [[ITEM.CLAY_BALL, ITEM.CLAY_BALL], [ITEM.CLAY_BALL, ITEM.CLAY_BALL]], out: { id: B.CLAY, count: 1 } },
  { name: 'Kiln Bricks', category: 'building', gridSize: 2, pattern: [[B.CLAY, B.CLAY], [B.CLAY, B.CLAY]], out: { id: B.BRICKS, count: 4 } },
  { name: 'Sandstone', category: 'building', gridSize: 2, pattern: [[B.SAND, B.SAND], [B.SAND, B.SAND]], out: { id: B.SANDSTONE, count: 2 } },
  { name: 'Cut Sandstone', category: 'building', gridSize: 2, pattern: [[B.SANDSTONE, B.SANDSTONE], [B.SANDSTONE, B.SANDSTONE]], out: { id: B.CUT_SANDSTONE, count: 4 } },
  { name: 'Chiseled Sandstone', category: 'building', gridSize: 2, pattern: [[B.CUT_SANDSTONE], [B.CUT_SANDSTONE]], out: { id: B.CHISELED_SANDSTONE, count: 2 } },
  { name: 'Sandstone Bricks', category: 'building', gridSize: 2, pattern: [[B.SANDSTONE, B.SANDSTONE], [B.SANDSTONE, B.SANDSTONE]], out: { id: B.SANDSTONE_BRICKS, count: 4 } },
  { name: 'Polished Marble', category: 'building', gridSize: 2, pattern: [[B.STONE, B.SAND], [B.SAND, B.STONE]], out: { id: B.MARBLE, count: 4 } },
  { name: 'Quartz Block', category: 'building', gridSize: 2, pattern: [[B.DIORITE, B.DIORITE], [B.DIORITE, B.DIORITE]], out: { id: B.QUARTZ_BLOCK, count: 4 } },
  { name: 'Bone Block', category: 'building', gridSize: 2, pattern: [[ITEM.BONE, ITEM.BONE], [ITEM.BONE, ITEM.BONE]], out: { id: B.BONE_BLOCK, count: 2 } },
  { name: 'Packed Ice', category: 'building', gridSize: 2, pattern: [[B.ICE, B.ICE], [B.ICE, B.ICE]], out: { id: B.PACKED_ICE, count: 2 } },
  { name: 'Scholar Bookshelf', category: 'building', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [ITEM.BOOK, ITEM.BOOK, ITEM.BOOK], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.BOOKSHELF, count: 2 } },
  { name: 'Scholar Bookshelf (Wood)', category: 'building', gridSize: 3, pattern: [[TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS], [TAG_ANY_LOG, TAG_ANY_LOG, TAG_ANY_LOG], [TAG_ANY_PLANKS, TAG_ANY_PLANKS, TAG_ANY_PLANKS]], out: { id: B.BOOKSHELF, count: 2 } },
  { name: 'Block of Coal', category: 'building', gridSize: 3, pattern: [[ITEM.COAL, ITEM.COAL, ITEM.COAL], [ITEM.COAL, ITEM.COAL, ITEM.COAL], [ITEM.COAL, ITEM.COAL, ITEM.COAL]], out: { id: B.COAL_BLOCK, count: 1 } },
  { name: 'Lapis Lazuli Block', category: 'building', gridSize: 3, pattern: [[ITEM.LAPIS, ITEM.LAPIS, ITEM.LAPIS], [ITEM.LAPIS, ITEM.LAPIS, ITEM.LAPIS], [ITEM.LAPIS, ITEM.LAPIS, ITEM.LAPIS]], out: { id: B.LAPIS_BLOCK, count: 1 } },
  { name: 'Redstone Block', category: 'building', gridSize: 3, pattern: [[ITEM.REDSTONE, ITEM.REDSTONE, ITEM.REDSTONE], [ITEM.REDSTONE, ITEM.REDSTONE, ITEM.REDSTONE], [ITEM.REDSTONE, ITEM.REDSTONE, ITEM.REDSTONE]], out: { id: B.REDSTONE_BLOCK, count: 1 } },
  { name: 'Emerald Block', category: 'building', gridSize: 3, pattern: [[ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD], [ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD], [ITEM.EMERALD, ITEM.EMERALD, ITEM.EMERALD]], out: { id: B.EMERALD_BLOCK, count: 1 } },
  { name: 'Iron Block', category: 'building', gridSize: 3, pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT]], out: { id: B.IRON_BLOCK, count: 1 } },
  { name: 'Iron Ingots (from Iron Block)', category: 'building', gridSize: 2, shapeless: [{ id: B.IRON_BLOCK, count: 1 }], out: { id: ITEM.IRON_INGOT, count: 9 } },
  { name: 'Iron Ingot (from Nuggets)', category: 'building', gridSize: 3, pattern: [[ITEM.IRON_NUGGET, ITEM.IRON_NUGGET, ITEM.IRON_NUGGET], [ITEM.IRON_NUGGET, ITEM.IRON_NUGGET, ITEM.IRON_NUGGET], [ITEM.IRON_NUGGET, ITEM.IRON_NUGGET, ITEM.IRON_NUGGET]], out: { id: ITEM.IRON_INGOT, count: 1 } },
  { name: 'Gold Block', category: 'building', gridSize: 3, pattern: [[ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT], [ITEM.GOLD_INGOT, ITEM.GOLD_INGOT, ITEM.GOLD_INGOT]], out: { id: B.GOLD_BLOCK, count: 1 } },
  { name: 'Gold Ingots (from Gold Block)', category: 'building', gridSize: 2, shapeless: [{ id: B.GOLD_BLOCK, count: 1 }], out: { id: ITEM.GOLD_INGOT, count: 9 } },
  { name: 'Gold Ingot (from Nuggets)', category: 'building', gridSize: 3, pattern: [[ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET], [ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET], [ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET, ITEM.GOLD_NUGGET]], out: { id: ITEM.GOLD_INGOT, count: 1 } },
  { name: 'Diamond Block', category: 'building', gridSize: 3, pattern: [[ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND], [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND], [ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND]], out: { id: B.DIAMOND_BLOCK, count: 1 } },
  { name: 'TNT', category: 'essentials', gridSize: 3, pattern: [[ITEM.GUNPOWDER, B.SAND, ITEM.GUNPOWDER], [B.SAND, ITEM.GUNPOWDER, B.SAND], [ITEM.GUNPOWDER, B.SAND, ITEM.GUNPOWDER]], out: { id: B.TNT, count: 1 } },
  { name: 'Artisan Bread (Foraged)', category: 'food', gridSize: 2, shapeless: [{ id: B.TALL_GRASS, count: 3 }], out: { id: ITEM.BREAD, count: 1 } },
];

function buildToolRecipes(tierName, matId, [pick, axe, shovel, sword, hoe]) {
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
    {
      name: `${tierName} Hoe`, category: 'tools', gridSize: 3,
      pattern: [[matId, matId], [null, ITEM.STICK], [null, ITEM.STICK]],
      out: { id: hoe, count: 1 },
    },
  ];
}

function buildArmorRecipes(tierName, matId, [helm, chest, legs, boots]) {
  return [
    {
      name: `${tierName} Helmet`, category: 'armor', gridSize: 3,
      pattern: [[matId, matId, matId], [matId, null, matId]],
      out: { id: helm, count: 1 },
    },
    {
      name: `${tierName} Chestplate`, category: 'armor', gridSize: 3,
      pattern: [[matId, null, matId], [matId, matId, matId], [matId, matId, matId]],
      out: { id: chest, count: 1 },
    },
    {
      name: `${tierName} Leggings`, category: 'armor', gridSize: 3,
      pattern: [[matId, matId, matId], [matId, null, matId], [matId, null, matId]],
      out: { id: legs, count: 1 },
    },
    {
      name: `${tierName} Boots`, category: 'armor', gridSize: 3,
      pattern: [[matId, null, matId], [matId, null, matId]],
      out: { id: boots, count: 1 },
    },
  ];
}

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
      if (!ingredientMatches(trimmed[r][c], pat[r][c])) normalOk = false;
      if (!ingredientMatches(trimmed[r][c], pat[r][cols - 1 - c])) mirrorOk = false;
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
      for (const req of rec.shapeless) needTotal += req.count;
      if (needTotal !== totalItems) continue;
      // Exact IDs first, then tag requirements (supports mixed planks/logs in shapeless grids!)
      const rem = new Map(counts);
      let ok = true;
      for (const req of rec.shapeless) {
        if (isIngredientTag(req.id)) continue;
        const have = rem.get(req.id) || 0;
        if (have < req.count) { ok = false; break; }
        rem.set(req.id, have - req.count);
      }
      if (ok) {
        for (const req of rec.shapeless) {
          if (!isIngredientTag(req.id)) continue;
          let need = req.count;
          for (const [itemId, qty] of rem.entries()) {
            if (qty > 0 && ingredientMatches(itemId, req.id)) {
              const take = Math.min(need, qty);
              rem.set(itemId, qty - take);
              need -= take;
              if (need === 0) break;
            }
          }
          if (need > 0) { ok = false; break; }
        }
      }
      if (ok) return rec;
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

// ---- Player Inventory (9 Hotbar + 27 Backpack = 36 slots + 4 Armor Slots + Dedicated Off-Hand Slot) ----
export class Inventory {
  constructor(creative = false) {
    this.slots = new Array(36).fill(null); // 0..8 = hotbar, 9..35 = backpack
    this.armor = { helmet: null, chestplate: null, leggings: null, boots: null };
    this.offhand = null; // Dedicated off-hand slot (Shield, Torches, etc.)
    this.selected = 0;
    if (creative) this._seedCreativeKit();
  }

  _seedCreativeKit() {
    this.slots[0] = this._makeItem(ITEM.EMERALD_PICKAXE, 1);
    this.slots[1] = this._makeItem(ITEM.EMERALD_SWORD, 1);
    this.slots[2] = this._makeItem(ITEM.BOW, 1);
    this.slots[3] = this._makeItem(ITEM.FLINT_AND_STEEL, 1);
    this.slots[4] = this._makeItem(ITEM.SHEARS, 1);
    this.slots[5] = this._makeItem(B.OAK_STAIRS, 64);
    this.slots[6] = this._makeItem(B.ENCHANT_TABLE, 4);
    this.slots[7] = this._makeItem(B.TORCH, 64);
    this.slots[8] = this._makeItem(ITEM.ARROW, 64);
    // Creative mode starts with unequipped armor & shield in backpack so HUD armor bar hides cleanly until worn!
    this.slots[9] = this._makeItem(ITEM.EMERALD_HELMET, 1);
    this.slots[10] = this._makeItem(ITEM.EMERALD_CHESTPLATE, 1);
    this.slots[11] = this._makeItem(ITEM.EMERALD_LEGGINGS, 1);
    this.slots[12] = this._makeItem(ITEM.EMERALD_BOOTS, 1);
    this.slots[13] = this._makeItem(ITEM.SHIELD, 1);
    this.slots[14] = this._makeItem(ITEM.EMERALD_HOE, 1);
    this.slots[15] = this._makeItem(ITEM.CROSSBOW, 1);
    this.slots[16] = this._makeItem(ITEM.XP_BOTTLE, 32);
    this.slots[17] = this._makeItem(B.BED_FOOT, 2);
  }

  _makeItem(id, count = 1, enchants = null) {
    const def = getDef(id);
    if (!def) return null;
    const item = { id, count };
    const maxD = getEffectiveMaxDurability(def);
    if (maxD > 0) item.durability = maxD;
    if (enchants && Object.keys(enchants).length > 0) item.enchants = { ...enchants };
    return item;
  }

  getHeld() {
    return this.slots[this.selected];
  }

  getOffhand() {
    return this.offhand;
  }

  getActiveShield() {
    if (this.offhand && isShieldItem(this.offhand.id)) {
      return { stack: this.offhand, def: ITEMS[this.offhand.id], hand: 'offhand' };
    }
    const held = this.slots[this.selected];
    if (held && isShieldItem(held.id)) {
      return { stack: held, def: ITEMS[held.id], hand: 'main' };
    }
    return null;
  }

  hasShieldEquipped() {
    return Boolean(this.getActiveShield());
  }

  equipOffhandFromSlot(slotIdx) {
    const item = this.slots[slotIdx];
    if (!item) return false;
    this._ensureDurability(item);
    const prev = this.offhand;
    this.offhand = item;
    this.slots[slotIdx] = prev || null;
    return true;
  }

  unequipOffhand() {
    if (!this.offhand) return false;
    for (let i = 0; i < 36; i++) {
      if (!this.slots[i]) {
        this.slots[i] = this.offhand;
        this.offhand = null;
        return true;
      }
    }
    return false;
  }

  swapMainAndOffhand() {
    const tmp = this.slots[this.selected];
    this.slots[this.selected] = this.offhand;
    this.offhand = tmp || null;
    return true;
  }

  countOf(idOrTag) {
    let total = 0;
    for (const s of this.slots) {
      if (s && ingredientMatches(s.id, idOrTag)) total += s.count;
    }
    if (this.offhand && ingredientMatches(this.offhand.id, idOrTag)) total += this.offhand.count;
    return total;
  }

  // Raw armor points across all 4 worn slots (Leather=10, Gold=20, Iron=30, Diamond=40, Emerald=50)
  getRawArmorPoints() {
    let pts = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      const piece = this.armor[key];
      if (piece) pts += ITEMS[piece.id]?.armor || 0;
    }
    return pts;
  }

  // Proportional Armor Defense Points (0..50) — equal +10 tier jumps, returns 0 when no armor is worn!
  getArmorPoints() {
    return Math.min(BALANCE_CONFIG.armorMaxPoints || MAX_ARMOR_POINTS, this.getRawArmorPoints());
  }

  // Armor toughness bonus per tier (Leather 0, Gold 1, Iron 2, Diamond 4, Emerald 6 for full set)
  getArmorToughness() {
    let t = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      const piece = this.armor[key];
      if (!piece) continue;
      const tier = ITEMS[piece.id]?.armorTier;
      const cfg = tier ? BALANCE_CONFIG.armorTiers?.[tier] : null;
      if (cfg && typeof cfg.toughnessPerPiece === 'number') {
        t += cfg.toughnessPerPiece;
      } else if (tier === 'emerald') t += 1.5;
      else if (tier === 'diamond') t += 1.0;
      else if (tier === 'iron') t += 0.5;
      else if (tier === 'gold') t += 0.25;
    }
    return t;
  }

  // Total Protection enchantment EPF across all 4 worn armor pieces (0..20, specialized EPF capped at 20!)
  getProtectionEPF(damageType = 'generic') {
    let total = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      const piece = this.armor[key];
      if (!piece) continue;
      total += getEnchantLevel(piece, 'protection');
      if (damageType === 'fire' || damageType === 'lava') {
        total += getEnchantLevel(piece, 'fire_protection') * 2;
      } else if (damageType === 'blast' || damageType === 'explosion') {
        total += getEnchantLevel(piece, 'blast_protection') * 2;
      } else if (damageType === 'projectile') {
        total += getEnchantLevel(piece, 'projectile_protection') * 2;
      } else if (damageType === 'fall') {
        total += getEnchantLevel(piece, 'feather_falling') * 3;
      }
    }
    return Math.min(20, total);
  }

  getMaxArmorEnchantLevel(enchId) {
    let best = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      const lv = getEnchantLevel(this.armor[key], enchId);
      if (lv > best) best = lv;
    }
    return best;
  }

  getTotalArmorEnchantLevel(enchId) {
    let sum = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      sum += getEnchantLevel(this.armor[key], enchId);
    }
    return sum;
  }

  // Check if player holds a Totem of Undying in either active hotbar slot OR off-hand (L-Hand)
  getActiveTotem() {
    if (this.offhand && this.offhand.id === ITEM.TOTEM_OF_UNDYING) {
      return { stack: this.offhand, hand: 'offhand' };
    }
    const held = this.slots[this.selected];
    if (held && held.id === ITEM.TOTEM_OF_UNDYING) {
      return { stack: held, hand: 'main' };
    }
    return null;
  }

  consumeActiveTotem() {
    const t = this.getActiveTotem();
    if (!t) return false;
    if (t.hand === 'offhand') {
      this.offhand.count--;
      if (this.offhand.count <= 0) this.offhand = null;
    } else {
      this.slots[this.selected].count--;
      if (this.slots[this.selected].count <= 0) this.slots[this.selected] = null;
    }
    return true;
  }

  // Feather Falling level (0..4) on worn Boots
  getFeatherFallingLevel() {
    return getEnchantLevel(this.armor.boots, 'feather_falling');
  }

  getArmorDurabilityRatio() {
    let sumCur = 0, sumMax = 0;
    for (const key of ARMOR_SLOT_NAMES) {
      const piece = this.armor[key];
      if (!piece) continue;
      const def = ITEMS[piece.id];
      const maxD = getEffectiveMaxDurability(def) || 1;
      sumCur += Math.max(0, Math.min(maxD, piece.durability ?? maxD));
      sumMax += maxD;
    }
    return sumMax > 0 ? sumCur / sumMax : 0;
  }

  _ensureDurability(stack) {
    if (!stack) return stack;
    const maxD = getEffectiveMaxDurability(getDef(stack.id));
    if (maxD > 0 && stack.durability == null) {
      stack.durability = maxD;
    }
    return stack;
  }

  equipArmorFromSlot(slotIdx) {
    const item = this.slots[slotIdx];
    if (!item) return false;
    const def = ITEMS[item.id];
    if (!def || !def.armorSlot) return false;
    this._ensureDurability(item);
    const prev = this.armor[def.armorSlot];
    this.armor[def.armorSlot] = item;
    this.slots[slotIdx] = prev || null;
    return true;
  }

  unequipArmor(slotName) {
    const piece = this.armor[slotName];
    if (!piece) return false;
    for (let i = 0; i < 36; i++) {
      if (!this.slots[i]) {
        this.slots[i] = piece;
        this.armor[slotName] = null;
        return true;
      }
    }
    return false;
  }

  // Apply durability wear respecting Unbreaking (1..3) and Dev Infinite Durability toggle! Returns true if item broke.
  damageItemStack(stack, amount = 1, isArmor = false) {
    if (BALANCE_CONFIG.infiniteDurability) return false;
    if (!stack || amount <= 0) return false;
    const maxD = getEffectiveMaxDurability(getDef(stack.id));
    if (maxD <= 0) return false;
    if (stack.durability == null) stack.durability = maxD;
    const unb = getEnchantLevel(stack, 'unbreaking');
    let actualLoss = 0;
    for (let i = 0; i < amount; i++) {
      if (unb <= 0) {
        actualLoss++;
      } else {
        const loseChance = isArmor ? (0.6 + 0.4 / (unb + 1)) : (1 / (unb + 1));
        if (Math.random() < loseChance) actualLoss++;
      }
    }
    if (actualLoss <= 0) return false;
    stack.durability = Math.max(0, stack.durability - actualLoss);
    return stack.durability <= 0;
  }

  damageArmor(amount = 1) {
    const broken = [];
    for (const key of ARMOR_SLOT_NAMES) {
      const piece = this.armor[key];
      if (!piece) continue;
      if (getEffectiveMaxDurability(getDef(piece.id)) <= 0) continue;
      if (this.damageItemStack(piece, amount, true)) {
        broken.push(ITEMS[piece.id]?.name || key);
        this.armor[key] = null;
      }
    }
    return broken;
  }

  damageOffhand(amount = 1) {
    if (!this.offhand) return false;
    if (getEffectiveMaxDurability(getDef(this.offhand.id)) <= 0) return false;
    if (this.damageItemStack(this.offhand, amount, false)) {
      this.offhand = null;
      return true;
    }
    return false;
  }

  // Authentic Minecraft Mending: XP orbs automatically repair damaged held, offhand, or worn gear with Mending (+2 dur per XP)!
  repairWithMending(xpAmount) {
    if (xpAmount <= 0) return 0;
    const candidates = [];
    const check = (st) => {
      if (!st || st.durability == null) return;
      if (getEnchantLevel(st, 'mending') <= 0) return;
      const maxD = getEffectiveMaxDurability(ITEMS[st.id]) || 0;
      if (maxD > 0 && st.durability < maxD) candidates.push({ st, maxD });
    };
    check(this.slots[this.selected]);
    check(this.offhand);
    for (const key of ARMOR_SLOT_NAMES) check(this.armor[key]);
    if (candidates.length === 0) return xpAmount;

    let remXP = xpAmount;
    while (remXP > 0 && candidates.length > 0) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const missing = pick.maxD - pick.st.durability;
      if (missing <= 0) {
        candidates.splice(candidates.indexOf(pick), 1);
        continue;
      }
      const neededXP = Math.ceil(missing / 2);
      const useXP = Math.min(remXP, neededXP);
      pick.st.durability = Math.min(pick.maxD, pick.st.durability + useXP * 2);
      remXP -= useXP;
      if (pick.st.durability >= pick.maxD) {
        candidates.splice(candidates.indexOf(pick), 1);
      }
    }
    return remXP;
  }

  getStackAt(loc) {
    if (!loc) return null;
    if (loc.area === 'slot') return this.slots[loc.idx] || null;
    if (loc.area === 'armor') return this.armor[loc.key] || null;
    if (loc.area === 'offhand') return this.offhand || null;
    return null;
  }

  setStackAt(loc, stack) {
    if (!loc) return;
    if (loc.area === 'slot') this.slots[loc.idx] = stack || null;
    else if (loc.area === 'armor') this.armor[loc.key] = stack || null;
    else if (loc.area === 'offhand') this.offhand = stack || null;
  }

  enchantItemWithBook(targetLoc, bookSlotIdx, player) {
    const itemStack = this.getStackAt(targetLoc);
    const bookStack = this.slots[bookSlotIdx];
    if (!itemStack || !bookStack || bookStack.id !== ITEM.ENCHANTED_BOOK || !bookStack.enchants) {
      return { ok: false, reason: 'Select an equipment item and an Enchanted Book' };
    }
    const entries = Object.entries(bookStack.enchants);
    if (entries.length === 0) return { ok: false, reason: 'Book has no enchantment' };
    const [enchId, addLvl] = entries[0];
    const check = canApplyEnchantToItem(itemStack, enchId, addLvl);
    if (!check.ok) return check;
    if (player && !player.creative && (player.xpLevel || 0) < check.xpCost) {
      return { ok: false, reason: `Requires Level ${check.xpCost} XP (you are Level ${player.xpLevel || 0})` };
    }
    if (player && !player.creative) {
      player.xpLevel = Math.max(0, (player.xpLevel || 0) - check.xpCost);
    }
    if (!itemStack.enchants) itemStack.enchants = {};
    itemStack.enchants[enchId] = check.nextLvl;
    bookStack.count--;
    if (bookStack.count <= 0) this.slots[bookSlotIdx] = null;
    return {
      ok: true,
      enchId,
      level: check.nextLvl,
      xpCost: check.xpCost,
      label: formatEnchantLabel(enchId, check.nextLvl),
    };
  }

  // Extract every item from backpack, hotbar, offhand & worn armor (used on Survival death!)
  extractAllItems() {
    const dropped = [];
    for (let i = 0; i < 36; i++) {
      if (this.slots[i]) {
        dropped.push(this.slots[i]);
        this.slots[i] = null;
      }
    }
    for (const key of ARMOR_SLOT_NAMES) {
      if (this.armor[key]) {
        dropped.push(this.armor[key]);
        this.armor[key] = null;
      }
    }
    if (this.offhand) {
      dropped.push(this.offhand);
      this.offhand = null;
    }
    return dropped;
  }

  // Check if inventory can accept at least 1 unit of stack (without mutating inventory!)
  canFitAny(stack) {
    if (!stack || !stack.id || stack.count <= 0) return false;
    const def = getDef(stack.id);
    if (!def) return false;
    const maxS = def.stackSize || 64;
    const maxD = getEffectiveMaxDurability(def);
    const isPlainStackable = maxS > 1 && maxD <= 0 && stack.durability == null && !stack.enchants && !stack.customName && !stack.charged;
    if (isPlainStackable) {
      for (let i = 0; i < 36; i++) {
        const s = this.slots[i];
        if (!s) return true;
        if (s.id === stack.id && s.count < maxS && !s.enchants && !s.customName && !s.charged) return true;
      }
      return false;
    }
    for (let i = 0; i < 36; i++) {
      if (!this.slots[i]) return true;
    }
    return false;
  }

  // Safely add stack filling partial matching stacks FIRST, then empty slots; returns { added, remaining } without losing excess!
  addStackWithRemainder(stack) {
    if (!stack || !stack.id || stack.count <= 0) return { added: 0, remaining: 0 };
    const def = getDef(stack.id);
    if (!def) return { added: 0, remaining: stack.count };
    const maxS = def.stackSize || 64;
    const maxD = getEffectiveMaxDurability(def);
    const isPlainStackable = maxS > 1 && maxD <= 0 && stack.durability == null && !stack.enchants && !stack.customName && !stack.charged;

    let rem = stack.count;
    if (isPlainStackable) {
      // Pass 1: fill existing partial stacks first
      for (let i = 0; i < 36 && rem > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === stack.id && s.count < maxS && !s.enchants && !s.customName && !s.charged) {
          const take = Math.min(rem, maxS - s.count);
          s.count += take;
          rem -= take;
        }
      }
      // Pass 2: place remainder into empty slots
      for (let i = 0; i < 36 && rem > 0; i++) {
        if (!this.slots[i]) {
          const take = Math.min(rem, maxS);
          this.slots[i] = this._makeItem(stack.id, take);
          rem -= take;
        }
      }
      return { added: stack.count - rem, remaining: rem };
    }

    // Non-stackable / metadata-bearing stack (tools, enchanted books, renamed items, loaded crossbows)
    for (let i = 0; i < 36; i++) {
      if (!this.slots[i]) {
        const copy = stack.enchants
          ? { ...stack, count: 1, enchants: { ...stack.enchants } }
          : { ...stack, count: 1 };
        if (maxD > 0 && copy.durability == null) copy.durability = maxD;
        this.slots[i] = copy;
        rem--;
        if (rem <= 0) break;
      }
    }
    return { added: stack.count - rem, remaining: rem };
  }

  // Add an existing item stack (preserving exact durability, enchantments, customName & charged flag!)
  addStack(stack) {
    const res = this.addStackWithRemainder(stack);
    return res.added > 0;
  }

  add(id, count = 1, enchants = null) {
    const def = getDef(id);
    if (!def || count <= 0) return false;
    const maxS = def.stackSize || 64;
    let rem = count;

    if (maxS > 1 && !enchants) {
      for (let i = 0; i < 36 && rem > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < maxS && !s.enchants && !s.customName) {
          const take = Math.min(rem, maxS - s.count);
          s.count += take;
          rem -= take;
        }
      }
    }
    for (let i = 0; i < 36 && rem > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(rem, maxS);
        this.slots[i] = this._makeItem(id, take, enchants);
        rem -= take;
      }
    }
    return rem < count;
  }

  remove(idOrTag, count = 1) {
    let rem = count;
    for (let i = 35; i >= 0 && rem > 0; i--) {
      const s = this.slots[i];
      if (s && ingredientMatches(s.id, idOrTag)) {
        const take = Math.min(rem, s.count);
        s.count -= take;
        rem -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
    if (rem > 0 && this.offhand && ingredientMatches(this.offhand.id, idOrTag)) {
      const take = Math.min(rem, this.offhand.count);
      this.offhand.count -= take;
      rem -= take;
      if (this.offhand.count <= 0) this.offhand = null;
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
    if (!s) return false;
    if (getEffectiveMaxDurability(getDef(s.id)) <= 0) return false;
    if (this.damageItemStack(s, amount, false)) {
      this.slots[this.selected] = null;
      return true;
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
    return {
      selected: this.selected,
      slots: this.slots,
      armor: { ...this.armor },
      offhand: this.offhand || null,
    };
  }

  deserialize(data) {
    if (!data || !Array.isArray(data.slots)) return;
    const norm = (it) => {
      if (!it) return null;
      const def = getDef(it.id);
      const maxD = getEffectiveMaxDurability(def);
      if (maxD > 0) {
        if (it.durability == null || it.durability > maxD) {
          it.durability = maxD;
        }
      }
      return it;
    };
    this.selected = data.selected | 0;
    this.slots = data.slots.slice(0, 36).map(norm);
    while (this.slots.length < 36) this.slots.push(null);
    this.armor = {
      helmet: norm(data.armor?.helmet || null),
      chestplate: norm(data.armor?.chestplate || null),
      leggings: norm(data.armor?.leggings || null),
      boots: norm(data.armor?.boots || null),
    };
    this.offhand = norm(data.offhand || null);
  }
}

// Tick all active smelting stations (Furnace 10s/item, Blast Furnace 5s/item ores, Smoker 5s/item food)
export function tickFurnaces(world, dt) {
  for (const [posKey, f] of world.furnaces) {
    const [wx, wy, wz] = posKey.split(',').map(Number);
    const curB = world.getBlock(wx, wy, wz);
    const station = getSmeltStationType(curB) || f.station || 'furnace';
    f.station = station;
    const cookDuration = (station === 'blast_furnace' || station === 'smoker') ? 5.0 : 10.0;

    const smeltRec = f.input ? getSmeltRecipe(f.input.id, station) : null;
    const canOutput = Boolean(
      smeltRec &&
      (!f.output || (f.output.id === smeltRec.out && f.output.count + smeltRec.count <= 64))
    );

    if (f.burnTime > 0) {
      f.burnTime = Math.max(0, f.burnTime - dt);
    }

    // Consume fuel ONLY when burnTime <= 0 AND there is a legal smeltable item for this station!
    if (f.burnTime <= 0 && canOutput && f.fuel && f.fuel.count > 0) {
      const fuelVal = isFuel(f.fuel.id);
      if (fuelVal > 0) {
        const wasLavaBucket = f.fuel.id === ITEM.LAVA_BUCKET;
        f.burnTime = fuelVal * cookDuration;
        f.burnMax = f.burnTime;
        f.fuel.count--;
        if (wasLavaBucket) {
          // Lava Bucket returns an empty Iron Bucket cleanly in the fuel slot!
          f.fuel = { id: ITEM.BUCKET, count: 1 };
        } else if (f.fuel.count <= 0) {
          f.fuel = null;
        }
      }
    }

    const active = f.burnTime > 0 && canOutput;
    if (active) {
      f.progress += dt / cookDuration;
      if (f.progress >= 1.0) {
        f.progress = 0;
        const wasWetSponge = Boolean(smeltRec.fillsBucket);
        f.input.count--;
        if (f.input.count <= 0) f.input = null;
        if (!f.output) f.output = { id: smeltRec.out, count: smeltRec.count };
        else f.output.count += smeltRec.count;
        f.storedXp = (f.storedXp || 0) + (smeltRec.xp || 0.1);
        // Drying Wet Sponge fills an empty Iron Bucket sitting in the fuel slot with Water!
        if (wasWetSponge && f.fuel && f.fuel.id === ITEM.BUCKET && f.fuel.count === 1) {
          f.fuel = { id: ITEM.WATER_BUCKET, count: 1 };
        }
      }
    } else {
      f.progress = Math.max(0, f.progress - dt * 0.5);
    }

    // Strict Unlit <-> Lit block state transitions (preserving directional meta & updating chunk lighting!)
    const unlitId = station === 'blast_furnace' ? B.BLAST_FURNACE : (station === 'smoker' ? B.SMOKER : B.FURNACE);
    const litId = station === 'blast_furnace' ? B.BLAST_FURNACE_LIT : (station === 'smoker' ? B.SMOKER_LIT : B.FURNACE_LIT);
    if (f.burnTime > 0 && curB === unlitId) {
      const m = world.getMeta(wx, wy, wz);
      world.setBlock(wx, wy, wz, litId, true);
      world.setMeta(wx, wy, wz, m);
    } else if (f.burnTime <= 0 && curB === litId) {
      const m = world.getMeta(wx, wy, wz);
      world.setBlock(wx, wy, wz, unlitId, true);
      world.setMeta(wx, wy, wz, m);
    }
  }
}

