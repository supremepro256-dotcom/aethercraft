// ============================================================================
// AETHERCRAFT — Core Block, Item, Tool & World Constants
// ============================================================================

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 96;
export const SEA_LEVEL = 32;

// Block IDs
export const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  SAND: 5,
  SANDSTONE: 6,
  WATER: 7,
  OAK_LOG: 8,
  OAK_LEAVES: 9,
  OAK_PLANKS: 10,
  SNOW_GRASS: 11,
  SNOW_BLOCK: 12,
  ICE: 13,
  SPRUCE_LOG: 14,
  SPRUCE_LEAVES: 15,
  BIRCH_LOG: 16,
  BIRCH_LEAVES: 17,
  SAKURA_LOG: 18,
  SAKURA_LEAVES: 19,
  AUTUMN_LEAVES: 20,
  JUNGLE_LOG: 21,
  JUNGLE_LEAVES: 22,
  BEDROCK: 23,
  GRAVEL: 24,
  CLAY: 25,
  TERRACOTTA: 26,
  RED_SAND: 27,
  BASALT: 28,
  OBSIDIAN: 29,
  LAVA: 30,
  MAGMA: 31,
  COAL_ORE: 32,
  IRON_ORE: 33,
  GOLD_ORE: 34,
  DIAMOND_ORE: 35,
  AMETHYST_ORE: 36,
  STONE_BRICKS: 37,
  MOSSY_BRICKS: 38,
  CARVED_STONE: 39,
  BRICKS: 40,
  GLASS: 41,
  CRAFTING_TABLE: 42,
  FURNACE: 43,
  FURNACE_LIT: 44,
  CHEST: 45,
  TORCH: 46,
  LANTERN: 47,
  GLOWSTONE: 48,
  SEA_LANTERN: 49,
  AMETHYST_BLOCK: 50,
  GOLD_BLOCK: 51,
  IRON_BLOCK: 52,
  DIAMOND_BLOCK: 53,
  PRISMARINE: 54,
  BOOKSHELF: 55,
  TNT: 56,
  DOOR_CLOSED: 57,
  DOOR_OPEN: 58,
  LADDER: 59,
  CAMPFIRE: 60,
  CACTUS: 61,
  TALL_GRASS: 62,
  FLOWER_RED: 63,
  FLOWER_YELLOW: 64,
  FLOWER_BLUE: 65,
  MUSHROOM_GLOW: 66,
  SAPLING: 67,
  ROOF_SHINGLES: 68,
  TIMBER_FRAME: 69,
  MARBLE: 70,
  COPPER_BLOCK: 71,
  CORAL_BLOCK: 72,
  BAMBOO: 73,
  RED_BRICK_ROOF: 74,
  SANDSTONE_BRICKS: 75,
};

// Non-block Item IDs (start at 128)
export const ITEM = {
  STICK: 128,
  COAL: 129,
  RAW_IRON: 130,
  IRON_INGOT: 131,
  RAW_GOLD: 132,
  GOLD_INGOT: 133,
  DIAMOND: 134,
  AMETHYST_SHARD: 135,
  APPLE: 136,
  BREAD: 137,
  GUNPOWDER: 138,
  WOOD_PICKAXE: 140,
  WOOD_AXE: 141,
  WOOD_SHOVEL: 142,
  WOOD_SWORD: 143,
  STONE_PICKAXE: 144,
  STONE_AXE: 145,
  STONE_SHOVEL: 146,
  STONE_SWORD: 147,
  IRON_PICKAXE: 148,
  IRON_AXE: 149,
  IRON_SHOVEL: 150,
  IRON_SWORD: 151,
  GOLD_PICKAXE: 152,
  GOLD_AXE: 153,
  GOLD_SHOVEL: 154,
  GOLD_SWORD: 155,
  DIAMOND_PICKAXE: 156,
  DIAMOND_AXE: 157,
  DIAMOND_SHOVEL: 158,
  DIAMOND_SWORD: 159,
};

// Texture Layer IDs in TEXTURE_2D_ARRAY
export const TEX = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  SAND: 5,
  SANDSTONE_TOP: 6,
  SANDSTONE_SIDE: 7,
  WATER: 8,
  OAK_LOG_SIDE: 9,
  OAK_LOG_TOP: 10,
  OAK_LEAVES: 11,
  OAK_PLANKS: 12,
  SNOW_TOP: 13,
  SNOW_SIDE: 14,
  ICE: 15,
  SPRUCE_LOG_SIDE: 16,
  SPRUCE_LEAVES: 17,
  BIRCH_LOG_SIDE: 18,
  BIRCH_LEAVES: 19,
  SAKURA_LOG_SIDE: 20,
  SAKURA_LEAVES: 21,
  AUTUMN_LEAVES: 22,
  JUNGLE_LOG_SIDE: 23,
  JUNGLE_LEAVES: 24,
  BEDROCK: 25,
  GRAVEL: 26,
  CLAY: 27,
  TERRACOTTA: 28,
  RED_SAND: 29,
  BASALT_SIDE: 30,
  BASALT_TOP: 31,
  OBSIDIAN: 32,
  LAVA: 33,
  MAGMA: 34,
  COAL_ORE: 35,
  IRON_ORE: 36,
  GOLD_ORE: 37,
  DIAMOND_ORE: 38,
  AMETHYST_ORE: 39,
  STONE_BRICKS: 40,
  MOSSY_BRICKS: 41,
  CARVED_STONE: 42,
  BRICKS: 43,
  GLASS: 44,
  CRAFTING_TOP: 45,
  CRAFTING_SIDE: 46,
  FURNACE_FRONT: 47,
  FURNACE_LIT: 48,
  FURNACE_SIDE: 49,
  FURNACE_TOP: 50,
  CHEST_FRONT: 51,
  CHEST_SIDE: 52,
  CHEST_TOP: 53,
  TORCH: 54,
  LANTERN: 55,
  GLOWSTONE: 56,
  SEA_LANTERN: 57,
  AMETHYST_BLOCK: 58,
  GOLD_BLOCK: 59,
  IRON_BLOCK: 60,
  DIAMOND_BLOCK: 61,
  PRISMARINE: 62,
  BOOKSHELF: 63,
  TNT_SIDE: 64,
  TNT_TOP: 65,
  DOOR: 66,
  LADDER: 67,
  CAMPFIRE: 68,
  CACTUS_SIDE: 69,
  CACTUS_TOP: 70,
  TALL_GRASS: 71,
  FLOWER_RED: 72,
  FLOWER_YELLOW: 73,
  FLOWER_BLUE: 74,
  MUSHROOM_GLOW: 75,
  SAPLING: 76,
  ROOF_SHINGLES: 77,
  TIMBER_FRAME: 78,
  MARBLE: 79,
  COPPER_BLOCK: 80,
  CORAL_BLOCK: 81,
  BAMBOO: 82,
  RED_BRICK_ROOF: 83,
  SANDSTONE_BRICKS: 84,
};

export const NUM_TEXTURES = 85;

// Render types
export const RENDER = {
  SOLID: 0,
  CUTOUT: 1,      // leaves, glass (alpha cutout)
  WATER: 2,       // translucent water mesh
  CROSS: 3,       // X-shaped flora (grass, flowers, sapling, mushroom, bamboo)
  TORCH: 4,       // thin glowing post
  LANTERN: 5,     // hanging/standing lantern mesh
  DOOR: 6,        // thin panel door
  LADDER: 7,      // wall-mounted / thin climbable mesh
  CAMPFIRE: 8,    // crossed logs + glowing embers
  GLASS: 9,       // translucent tinted/crisp glass
};

// Material sound groups
export const MAT = {
  GRASS: 'grass',
  STONE: 'stone',
  WOOD: 'wood',
  SAND: 'sand',
  SNOW: 'snow',
  GLASS: 'glass',
  METAL: 'metal',
  WATER: 'water',
  LEAVES: 'leaves',
};

// Helper to create block definitions cleanly
function defBlock(id, name, opts = {}) {
  const texAll = opts.tex ?? TEX.STONE;
  return {
    id,
    name,
    isBlock: true,
    solid: opts.solid ?? true,
    opaque: opts.opaque ?? true,
    render: opts.render ?? RENDER.SOLID,
    hardness: opts.hardness ?? 1.2,
    tool: opts.tool ?? 'pickaxe', // pickaxe | axe | shovel | sword | any
    minTier: opts.minTier ?? 0,
    light: opts.light ?? 0,       // 0..15 block light emission
    drop: opts.drop ?? id,
    dropCount: opts.dropCount ?? 1,
    mat: opts.mat ?? MAT.STONE,
    tintGrass: opts.tintGrass ?? false,
    tintFoliage: opts.tintFoliage ?? false,
    wind: opts.wind ?? false,
    climbable: opts.climbable ?? false,
    interactive: opts.interactive ?? false,
    texTop: opts.texTop ?? texAll,
    texBottom: opts.texBottom ?? opts.texTop ?? texAll,
    texSide: opts.texSide ?? texAll,
    texFront: opts.texFront ?? opts.texSide ?? texAll,
    category: opts.category ?? 'blocks',
    stackSize: 64,
  };
}

export const BLOCKS = {};
const registerBlocks = [
  defBlock(B.AIR, 'Air', { solid: false, opaque: false, hardness: 0 }),
  defBlock(B.GRASS, 'Grass Block', { texTop: TEX.GRASS_TOP, texSide: TEX.GRASS_SIDE, texBottom: TEX.DIRT, hardness: 0.65, tool: 'shovel', drop: B.DIRT, mat: MAT.GRASS, tintGrass: true, category: 'nature' }),
  defBlock(B.DIRT, 'Dirt', { tex: TEX.DIRT, hardness: 0.55, tool: 'shovel', mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.STONE, 'Stone', { tex: TEX.STONE, hardness: 1.8, tool: 'pickaxe', minTier: 1, drop: B.COBBLESTONE, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.COBBLESTONE, 'Cobblestone', { tex: TEX.COBBLESTONE, hardness: 1.8, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.SAND, 'Sand', { tex: TEX.SAND, hardness: 0.5, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.SANDSTONE, 'Sandstone', { texTop: TEX.SANDSTONE_TOP, texSide: TEX.SANDSTONE_SIDE, texBottom: TEX.SANDSTONE_TOP, hardness: 1.2, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.WATER, 'Water', { tex: TEX.WATER, solid: false, opaque: false, render: RENDER.WATER, hardness: 99, mat: MAT.WATER, category: 'nature' }),
  defBlock(B.OAK_LOG, 'Oak Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.OAK_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 1.15, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.OAK_LEAVES, 'Oak Leaves', { tex: TEX.OAK_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.25, tool: 'any', mat: MAT.LEAVES, tintFoliage: true, wind: true, category: 'nature' }),
  defBlock(B.OAK_PLANKS, 'Oak Planks', { tex: TEX.OAK_PLANKS, hardness: 1.1, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.SNOW_GRASS, 'Frosted Grass', { texTop: TEX.SNOW_TOP, texSide: TEX.SNOW_SIDE, texBottom: TEX.DIRT, hardness: 0.65, tool: 'shovel', drop: B.DIRT, mat: MAT.SNOW, category: 'nature' }),
  defBlock(B.SNOW_BLOCK, 'Snow Block', { tex: TEX.SNOW_TOP, hardness: 0.45, tool: 'shovel', mat: MAT.SNOW, category: 'nature' }),
  defBlock(B.ICE, 'Glacial Ice', { tex: TEX.ICE, opaque: false, render: RENDER.GLASS, hardness: 0.8, tool: 'pickaxe', mat: MAT.GLASS, category: 'nature' }),
  defBlock(B.SPRUCE_LOG, 'Spruce Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.SPRUCE_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 1.15, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.SPRUCE_LEAVES, 'Spruce Needles', { tex: TEX.SPRUCE_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.25, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.BIRCH_LOG, 'Birch Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.BIRCH_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 1.15, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.BIRCH_LEAVES, 'Birch Leaves', { tex: TEX.BIRCH_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.25, tool: 'any', mat: MAT.LEAVES, tintFoliage: true, wind: true, category: 'nature' }),
  defBlock(B.SAKURA_LOG, 'Sakura Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.SAKURA_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 1.15, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.SAKURA_LEAVES, 'Sakura Blossoms', { tex: TEX.SAKURA_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.22, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.AUTUMN_LEAVES, 'Autumn Leaves', { tex: TEX.AUTUMN_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.25, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.JUNGLE_LOG, 'Jungle Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.JUNGLE_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 1.2, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.JUNGLE_LEAVES, 'Jungle Canopy', { tex: TEX.JUNGLE_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.25, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.BEDROCK, 'Bedrock', { tex: TEX.BEDROCK, hardness: 9999, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.GRAVEL, 'Gravel', { tex: TEX.GRAVEL, hardness: 0.65, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.CLAY, 'Clay', { tex: TEX.CLAY, hardness: 0.65, tool: 'shovel', mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.TERRACOTTA, 'Terracotta', { tex: TEX.TERRACOTTA, hardness: 1.4, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.RED_SAND, 'Red Mesa Sand', { tex: TEX.RED_SAND, hardness: 0.55, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.BASALT, 'Volcanic Basalt', { texTop: TEX.BASALT_TOP, texSide: TEX.BASALT_SIDE, texBottom: TEX.BASALT_TOP, hardness: 2.2, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.OBSIDIAN, 'Obsidian', { tex: TEX.OBSIDIAN, hardness: 6.5, tool: 'pickaxe', minTier: 2, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.LAVA, 'Molten Lava', { tex: TEX.LAVA, solid: false, opaque: true, light: 15, hardness: 99, mat: MAT.WATER, category: 'nature' }),
  defBlock(B.MAGMA, 'Magma Crust', { tex: TEX.MAGMA, light: 9, hardness: 1.6, tool: 'pickaxe', mat: MAT.STONE, category: 'nature' }),
  defBlock(B.COAL_ORE, 'Coal Ore', { tex: TEX.COAL_ORE, hardness: 2.2, tool: 'pickaxe', drop: ITEM.COAL, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.IRON_ORE, 'Iron Ore', { tex: TEX.IRON_ORE, hardness: 2.8, tool: 'pickaxe', minTier: 1, drop: ITEM.RAW_IRON, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.GOLD_ORE, 'Gold Ore', { tex: TEX.GOLD_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 2, drop: ITEM.RAW_GOLD, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.DIAMOND_ORE, 'Diamond Ore', { tex: TEX.DIAMOND_ORE, hardness: 3.8, tool: 'pickaxe', minTier: 2, drop: ITEM.DIAMOND, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.AMETHYST_ORE, 'Amethyst Crystal Ore', { tex: TEX.AMETHYST_ORE, light: 7, hardness: 2.6, tool: 'pickaxe', drop: ITEM.AMETHYST_SHARD, dropCount: 2, mat: MAT.GLASS, category: 'ores' }),
  defBlock(B.STONE_BRICKS, 'Stone Bricks', { tex: TEX.STONE_BRICKS, hardness: 1.8, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.MOSSY_BRICKS, 'Mossy Stone Bricks', { tex: TEX.MOSSY_BRICKS, hardness: 1.8, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.CARVED_STONE, 'Carved Runestone', { tex: TEX.CARVED_STONE, hardness: 2.0, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.BRICKS, 'Kiln Bricks', { tex: TEX.BRICKS, hardness: 2.0, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.GLASS, 'Crystal Glass', { tex: TEX.GLASS, opaque: false, render: RENDER.GLASS, hardness: 0.4, tool: 'any', mat: MAT.GLASS, category: 'blocks' }),
  defBlock(B.CRAFTING_TABLE, 'Workbench', { texTop: TEX.CRAFTING_TOP, texSide: TEX.CRAFTING_SIDE, texBottom: TEX.OAK_PLANKS, hardness: 1.5, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.FURNACE, 'Smelting Furnace', { texTop: TEX.FURNACE_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.FURNACE_SIDE, texFront: TEX.FURNACE_FRONT, hardness: 2.4, tool: 'pickaxe', mat: MAT.STONE, interactive: true, category: 'utility' }),
  defBlock(B.FURNACE_LIT, 'Active Furnace', { texTop: TEX.FURNACE_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.FURNACE_SIDE, texFront: TEX.FURNACE_LIT, hardness: 2.4, tool: 'pickaxe', drop: B.FURNACE, light: 13, mat: MAT.STONE, interactive: true, category: 'utility' }),
  defBlock(B.CHEST, 'Storage Chest', { texTop: TEX.CHEST_TOP, texBottom: TEX.CHEST_TOP, texSide: TEX.CHEST_SIDE, texFront: TEX.CHEST_FRONT, hardness: 1.6, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.TORCH, 'Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.1, tool: 'any', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.LANTERN, 'Iron Lantern', { tex: TEX.LANTERN, solid: false, opaque: false, render: RENDER.LANTERN, light: 15, hardness: 1.0, tool: 'pickaxe', mat: MAT.METAL, category: 'lighting' }),
  defBlock(B.GLOWSTONE, 'Solar Glowstone', { tex: TEX.GLOWSTONE, light: 15, hardness: 0.7, tool: 'any', mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.SEA_LANTERN, 'Prismarine Lantern', { tex: TEX.SEA_LANTERN, light: 15, hardness: 0.9, tool: 'any', mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.AMETHYST_BLOCK, 'Aether Crystal', { tex: TEX.AMETHYST_BLOCK, light: 12, hardness: 1.6, tool: 'pickaxe', mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.GOLD_BLOCK, 'Gilded Gold Block', { tex: TEX.GOLD_BLOCK, hardness: 2.8, tool: 'pickaxe', mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.IRON_BLOCK, 'Forged Iron Block', { tex: TEX.IRON_BLOCK, hardness: 3.2, tool: 'pickaxe', mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.DIAMOND_BLOCK, 'Faceted Diamond Block', { tex: TEX.DIAMOND_BLOCK, hardness: 4.0, tool: 'pickaxe', mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.PRISMARINE, 'Prismarine Masonry', { tex: TEX.PRISMARINE, hardness: 1.8, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.BOOKSHELF, 'Scholar Bookshelf', { texTop: TEX.OAK_PLANKS, texBottom: TEX.OAK_PLANKS, texSide: TEX.BOOKSHELF, hardness: 1.2, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.TNT, 'Explosive TNT', { texTop: TEX.TNT_TOP, texBottom: TEX.TNT_TOP, texSide: TEX.TNT_SIDE, hardness: 0.25, tool: 'any', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.DOOR_CLOSED, 'Timber Door', { tex: TEX.DOOR, solid: true, opaque: false, render: RENDER.DOOR, hardness: 1.4, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.DOOR_OPEN, 'Timber Door (Open)', { tex: TEX.DOOR, solid: false, opaque: false, render: RENDER.DOOR, hardness: 1.4, tool: 'axe', drop: B.DOOR_CLOSED, mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.LADDER, 'Oak Ladder', { tex: TEX.LADDER, solid: false, opaque: false, render: RENDER.LADDER, climbable: true, hardness: 0.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.CAMPFIRE, 'Campfire', { tex: TEX.CAMPFIRE, solid: false, opaque: false, render: RENDER.CAMPFIRE, light: 14, hardness: 0.8, tool: 'axe', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.CACTUS, 'Saguaro Cactus', { texTop: TEX.CACTUS_TOP, texBottom: TEX.CACTUS_TOP, texSide: TEX.CACTUS_SIDE, hardness: 0.45, tool: 'any', mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.TALL_GRASS, 'Wild Grass', { tex: TEX.TALL_GRASS, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, tintGrass: true, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_RED, 'Crimson Poppy', { tex: TEX.FLOWER_RED, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_YELLOW, 'Golden Dandelion', { tex: TEX.FLOWER_YELLOW, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_BLUE, 'Azure Orchid', { tex: TEX.FLOWER_BLUE, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.MUSHROOM_GLOW, 'Luminous Shroom', { tex: TEX.MUSHROOM_GLOW, solid: false, opaque: false, render: RENDER.CROSS, light: 10, hardness: 0.08, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'lighting' }),
  defBlock(B.SAPLING, 'Oak Sapling', { tex: TEX.SAPLING, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.08, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.ROOF_SHINGLES, 'Slate Shingles', { tex: TEX.ROOF_SHINGLES, hardness: 1.6, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.TIMBER_FRAME, 'Timber Frame', { tex: TEX.TIMBER_FRAME, hardness: 1.4, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.MARBLE, 'Polished Marble', { tex: TEX.MARBLE, hardness: 1.8, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.COPPER_BLOCK, 'Riveted Copper', { tex: TEX.COPPER_BLOCK, hardness: 2.2, tool: 'pickaxe', mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.CORAL_BLOCK, 'Reef Coral', { tex: TEX.CORAL_BLOCK, hardness: 0.7, tool: 'pickaxe', mat: MAT.STONE, category: 'nature' }),
  defBlock(B.BAMBOO, 'Bamboo Stalk', { tex: TEX.BAMBOO, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.35, tool: 'axe', mat: MAT.WOOD, wind: true, category: 'nature' }),
  defBlock(B.RED_BRICK_ROOF, 'Pagoda Tiles', { tex: TEX.RED_BRICK_ROOF, hardness: 1.6, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.SANDSTONE_BRICKS, 'Sandstone Bricks', { tex: TEX.SANDSTONE_BRICKS, hardness: 1.5, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
];

for (const b of registerBlocks) {
  BLOCKS[b.id] = b;
}

// Item / Tool Definitions
export const ITEMS = {};
function defItem(id, name, opts = {}) {
  ITEMS[id] = {
    id,
    name,
    isBlock: false,
    stackSize: opts.toolType ? 1 : (opts.stackSize ?? 64),
    toolType: opts.toolType ?? null, // pickaxe | axe | shovel | sword
    tier: opts.tier ?? 0,            // 0=hand, 1=wood, 2=stone, 3=iron, 4=gold, 5=diamond
    speed: opts.speed ?? 1.0,
    maxDurability: opts.durability ?? 0,
    food: opts.food ?? 0,
    heal: opts.heal ?? 0,
    fuel: opts.fuel ?? 0,
    icon: opts.icon ?? 'gem',
    color: opts.color ?? '#d8dee9',
    accent: opts.accent ?? '#8b5e3c',
    category: opts.category ?? 'materials',
  };
}

defItem(ITEM.STICK, 'Wooden Stick', { icon: 'stick', color: '#a87948', fuel: 0.5 });
defItem(ITEM.COAL, 'Coal Lump', { icon: 'coal', color: '#2b2d34', accent: '#4d5260', fuel: 8 });
defItem(ITEM.RAW_IRON, 'Raw Iron', { icon: 'ore', color: '#c9a68b', accent: '#8e6c54' });
defItem(ITEM.IRON_INGOT, 'Iron Ingot', { icon: 'ingot', color: '#dfe6ee', accent: '#97a3b0' });
defItem(ITEM.RAW_GOLD, 'Raw Gold', { icon: 'ore', color: '#f4c542', accent: '#b87d1a' });
defItem(ITEM.GOLD_INGOT, 'Gold Ingot', { icon: 'ingot', color: '#ffd95a', accent: '#c78c18' });
defItem(ITEM.DIAMOND, 'Cut Diamond', { icon: 'diamond', color: '#5ff5f0', accent: '#1eb7cc' });
defItem(ITEM.AMETHYST_SHARD, 'Aether Shard', { icon: 'crystal', color: '#d784ff', accent: '#8c44d8' });
defItem(ITEM.APPLE, 'Wild Apple', { icon: 'apple', color: '#df3f3a', accent: '#56a83a', food: 4, heal: 2, category: 'food' });
defItem(ITEM.BREAD, 'Artisan Loaf', { icon: 'bread', color: '#d99a4e', accent: '#996024', food: 6, heal: 4, category: 'food' });
defItem(ITEM.GUNPOWDER, 'Blasting Powder', { icon: 'powder', color: '#6b7078', accent: '#3d4147' });

const toolTiers = [
  { prefix: 'Wood', ids: [ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SWORD], tier: 1, speed: 2.2, dur: 70, color: '#b5844e', accent: '#7a5229' },
  { prefix: 'Stone', ids: [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_SWORD], tier: 2, speed: 4.0, dur: 150, color: '#9aa0a8', accent: '#62676f' },
  { prefix: 'Iron', ids: [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_SWORD], tier: 3, speed: 6.5, dur: 280, color: '#e4ebf2', accent: '#8d99a6' },
  { prefix: 'Gold', ids: [ITEM.GOLD_PICKAXE, ITEM.GOLD_AXE, ITEM.GOLD_SHOVEL, ITEM.GOLD_SWORD], tier: 2, speed: 9.5, dur: 90, color: '#ffd954', accent: '#c98817' },
  { prefix: 'Diamond', ids: [ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SWORD], tier: 4, speed: 10.0, dur: 1200, color: '#5ff5f0', accent: '#1ba3b8' },
];
const toolKinds = ['pickaxe', 'axe', 'shovel', 'sword'];
const toolLabels = ['Pickaxe', 'Axe', 'Shovel', 'Sword'];

for (const t of toolTiers) {
  for (let i = 0; i < 4; i++) {
    defItem(t.ids[i], `${t.prefix} ${toolLabels[i]}`, {
      toolType: toolKinds[i],
      tier: t.tier,
      speed: t.speed,
      durability: t.dur,
      icon: toolKinds[i],
      color: t.color,
      accent: t.accent,
      category: 'tools',
    });
  }
}

export function getDef(id) {
  return BLOCKS[id] || ITEMS[id] || null;
}

export function isSolidBlock(id) {
  const b = BLOCKS[id];
  return b ? b.solid : false;
}

export function isOpaqueBlock(id) {
  const b = BLOCKS[id];
  return b ? b.opaque : false;
}

export function getBlockLight(id) {
  const b = BLOCKS[id];
  return b ? b.light : 0;
}

export function isFuel(id) {
  if (id === ITEM.COAL) return 8;
  if (id === B.OAK_LOG || id === B.SPRUCE_LOG || id === B.BIRCH_LOG || id === B.SAKURA_LOG || id === B.JUNGLE_LOG) return 2;
  if (id === B.OAK_PLANKS || id === B.CRAFTING_TABLE || id === B.BOOKSHELF) return 1.5;
  if (id === ITEM.STICK) return 0.5;
  return 0;
}
