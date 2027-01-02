// ============================================================================
// AETHERCRAFT — Core Block, Item, Tool & World Constants
// Expanded with Classic Minecraft Blocks, Ores, Mineshaft Props & Combat Gear
// ============================================================================

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 96;
export const SEA_LEVEL = 32;

// Block IDs (0..127 stored in Uint8Array chunks)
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
  // Classic Minecraft ID List Additions (minecraft-ids.grahamedgecombe.com)
  LAPIS_ORE: 76,         // ID 21
  LAPIS_BLOCK: 77,       // ID 22
  REDSTONE_ORE: 78,      // ID 73
  REDSTONE_BLOCK: 79,    // ID 152
  EMERALD_ORE: 80,       // ID 129
  EMERALD_BLOCK: 81,     // ID 133
  COAL_BLOCK: 82,        // ID 173
  QUARTZ_BLOCK: 83,      // ID 155
  GRANITE: 84,           // ID 1:1
  DIORITE: 85,           // ID 1:3
  ANDESITE: 86,          // ID 1:5
  MOSS_STONE: 87,        // ID 48
  RAIL: 88,              // ID 66
  COBWEB: 89,            // ID 30
  OAK_FENCE: 90,         // ID 85
  IRON_BARS: 91,         // ID 101
  SPAWNER: 92,           // ID 52
  SLIME_BLOCK: 93,       // ID 165 (bouncy!)
  REDSTONE_LAMP: 94,     // ID 123
  REDSTONE_LAMP_LIT: 95, // ID 124
  PUMPKIN: 96,           // ID 86
  JACK_O_LANTERN: 97,    // ID 91
  MELON: 98,             // ID 103
  HAY_BALE: 99,          // ID 170
  SPONGE: 100,           // ID 19 (absorbs water!)
  JUKEBOX: 101,          // ID 84 (plays melody!)
  NOTE_BLOCK: 102,       // ID 25 (plays musical note!)
  ENCHANT_TABLE: 103,    // ID 116
  BEACON: 104,           // ID 138
  NETHERRACK: 105,       // ID 87
  SOUL_SAND: 106,        // ID 88
  NETHER_BRICK: 107,     // ID 112
  END_STONE: 108,        // ID 121
  PURPUR: 109,           // ID 201
  WOOL_WHITE: 110,       // ID 35
  WOOL_RED: 111,         // ID 35:14
  WOOL_BLUE: 112,        // ID 35:11
  WOOL_YELLOW: 113,      // ID 35:4
  WOOL_GREEN: 114,       // ID 35:13
  WOOL_BLACK: 115,       // ID 35:15
  BONE_BLOCK: 116,       // ID 216
  PACKED_ICE: 117,       // ID 174
  // Directional Wall-Mounted Torches (118..121) & 2-Block-High Door Upper Halves (122..123)
  TORCH_N: 118,          // attached to -Z wall (tilts +Z)
  TORCH_S: 119,          // attached to +Z wall (tilts -Z)
  TORCH_E: 120,          // attached to +X wall (tilts -X)
  TORCH_W: 121,          // attached to -X wall (tilts +X)
  DOOR_TOP_CLOSED: 122,  // upper half of 2-block door (closed)
  DOOR_TOP_OPEN: 123,    // upper half of 2-block door (open)
  // Farming, Village Crops, Witch Swamp & Realistic Desert Flora (124..127, 180..195)
  FARMLAND: 124,
  CROP_WHEAT: 125,
  CROP_CARROT: 126,
  CROP_POTATO: 127,
  CROP_BEETROOT: 180,
  CROP_RICE: 181,
  SUGARCANE: 182,
  DEAD_BUSH: 183,
  LILY_PAD: 184,
  SWAMP_WART: 185,
  RED_MUSHROOM: 186,
  BREWING_STAND: 187,
  CAULDRON: 188,
  SWAMP_LOG: 189,
  SWAMP_LEAVES: 190,
  VINE: 191,
  ACACIA_LOG: 192,
  ACACIA_LEAVES: 193,
  MUD: 194,
  PATH_BLOCK: 195,
  // Stairs, Fire, Pink Wool, Bed, Melon Stem & Cherry Sapling (196..204)
  OAK_STAIRS: 196,
  COBBLE_STAIRS: 197,
  STONE_BRICK_STAIRS: 198,
  FIRE: 199,
  WOOL_PINK: 200,
  BED_FOOT: 201,
  BED_HEAD: 202,
  MELON_STEM: 203,
  CHERRY_SAPLING: 204,
  // 6 Additional Wood Plank Species (205..210) + Authentic Landmark & Trap Blocks (211..216)
  SPRUCE_PLANKS: 205,
  BIRCH_PLANKS: 206,
  CHERRY_PLANKS: 207,
  JUNGLE_PLANKS: 208,
  WITCHWOOD_PLANKS: 209,
  ACACIA_PLANKS: 210,
  PRESSURE_PLATE: 211,
  LEVER: 212,
  TRAPDOOR: 213,
  CARPET_RED: 214,
  BEE_NEST: 215,
  PINK_PETALS: 216,
  CHAIN: 217,
  // New Overhaul Blocks (free Uint8Array slots: 171..179 and 218..255, strictly disjoint from ITEM 128..170)
  CARPET_WHITE: 171,
  OAK_SLAB: 172,
  BEEHIVE: 173,
  ANVIL: 218,
  ANVIL_CHIPPED: 219,
  ANVIL_DAMAGED: 220,
  BLAST_FURNACE: 221,
  BLAST_FURNACE_LIT: 222,
  SMOKER: 223,
  SMOKER_LIT: 224,
  SMOOTH_STONE: 225,
  WET_SPONGE: 226,
  PRISMARINE_BRICKS: 227,
  DARK_PRISMARINE: 228,
  FROSTED_ICE: 229,
  REDSTONE_WIRE: 230,
  REDSTONE_TORCH: 231,
  REDSTONE_TORCH_OFF: 232,
  STONE_BUTTON: 233,
  WOODEN_BUTTON: 234,
  WOODEN_PRESSURE_PLATE: 235,
  REDSTONE_REPEATER: 236,
  REDSTONE_REPEATER_ON: 237,
  PISTON: 238,
  STICKY_PISTON: 239,
  PISTON_HEAD: 240,
  CUT_SANDSTONE: 241,
  CHISELED_SANDSTONE: 242,
  ORANGE_TERRACOTTA: 243,
  BLUE_TERRACOTTA: 244,
  LECTERN: 245,
  GRINDSTONE: 246,
  SMITHING_TABLE: 247,
  COMPOSTER: 248,
  FLETCHING_TABLE: 249,
  BARREL: 250,
  CARTOGRAPHY_TABLE: 251,
  STONECUTTER: 252,
  LOOM: 253,
  DARK_OAK_LOG: 254,
  DARK_OAK_PLANKS: 255,
};

export const WORLD_HALF_SIZE = 1024; // 2048x2048m core atlas/world extent with seamless chunk streaming
export const MAX_ARMOR_POINTS = 50;  // Proportional 5-tier scale: Leather 10, Gold 20, Iron 30, Diamond 40, Emerald 50

// Non-block Item IDs (128..170 original, 260..390 expanded — disjoint from Uint8Array block IDs)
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
  // Classic Mining, Mob Loot & Ore-Finding Items
  REDSTONE: 160,
  LAPIS: 161,
  EMERALD: 162,
  STRING: 163,
  BONE: 164,
  RAW_MEAT: 165,
  STEAK: 166,
  MELON_SLICE: 167,
  RAW_FISH: 168,
  ORE_SCANNER: 169,      // Sonar pings nearby ore veins!
  EXCAVATOR_CHARGE: 170, // Carves 3x3x3 mining chamber & collects ores!
  // Village Harvest Crops, Foods & Crafting Materials (260..272)
  WHEAT: 260,
  CARROT: 261,
  POTATO: 262,
  BAKED_POTATO: 263,
  BEETROOT: 264,
  RICE: 265,
  RICE_BOWL: 266,
  BEETROOT_SOUP: 267,
  GOLDEN_CARROT: 268,
  SUGAR: 269,
  LEATHER: 270,
  // Witch Biome & Alchemy Brewing Ingredients (275..282)
  GLASS_BOTTLE: 275,
  SPIDER_EYE: 276,
  FERMENTED_EYE: 277,
  SWAMP_WART_ITEM: 278,
  GLOW_DUST: 279,
  MAGMA_EMBER: 280,
  GLISTERING_MELON: 281,
  // Brewed Potions (290..297)
  POTION_HASTE: 290,
  POTION_SPEED: 291,
  POTION_INVIS: 292,
  POTION_NIGHT_VISION: 293,
  POTION_HEAL: 294,
  POTION_REGEN: 295,
  POTION_JUMP: 296,
  POTION_WATER_BREATH: 297,
  // Full 4-Tier Armor Sets (300..315)
  LEATHER_HELMET: 300,
  LEATHER_CHESTPLATE: 301,
  LEATHER_LEGGINGS: 302,
  LEATHER_BOOTS: 303,
  IRON_HELMET: 304,
  IRON_CHESTPLATE: 305,
  IRON_LEGGINGS: 306,
  IRON_BOOTS: 307,
  GOLD_HELMET: 308,
  GOLD_CHESTPLATE: 309,
  GOLD_LEGGINGS: 310,
  GOLD_BOOTS: 311,
  DIAMOND_HELMET: 312,
  DIAMOND_CHESTPLATE: 313,
  DIAMOND_LEGGINGS: 314,
  DIAMOND_BOOTS: 315,
  // Combat, Utility, Enchanting, Hoes & Emerald Tier Gear (320..353)
  FLINT: 320,
  FLINT_AND_STEEL: 321,
  SHEARS: 322,
  BOW: 323,
  CROSSBOW: 324,
  ARROW: 325,
  SHIELD: 326,
  FEATHER: 327,
  BOOK: 328,
  XP_BOTTLE: 329,
  MELON_SEEDS: 330,
  ENCHANTED_BOOK: 331,
  WOOD_HOE: 332,
  STONE_HOE: 333,
  IRON_HOE: 334,
  GOLD_HOE: 335,
  DIAMOND_HOE: 336,
  EMERALD_HOE: 337,
  EMERALD_PICKAXE: 338,
  EMERALD_AXE: 339,
  EMERALD_SHOVEL: 340,
  EMERALD_SWORD: 341,
  EMERALD_HELMET: 342,
  EMERALD_CHESTPLATE: 343,
  EMERALD_LEGGINGS: 344,
  EMERALD_BOOTS: 345,
  WOOD_SHIELD: 346,
  DIAMOND_SHIELD: 347,
  EMERALD_SHIELD: 348,
  BUCKET: 349,
  WATER_BUCKET: 350,
  LAVA_BUCKET: 351,
  SADDLE: 352,
  BOAT: 353,
  // New Endgame, Smelting, Fishing, Aquatic & Colored Bed Items (354..381)
  CHARCOAL: 354,
  MILK_BUCKET: 355,
  TRIDENT: 356,
  FISHING_ROD: 357,
  TOTEM_OF_UNDYING: 358,
  PRISMARINE_SHARD: 359,
  PRISMARINE_CRYSTALS: 360,
  ROTTEN_FLESH: 361,
  SLIMEBALL: 362,
  BRICK: 363,
  CLAY_BALL: 364,
  PAPER: 365,
  COMPASS: 366,
  COOKED_FISH: 367,
  GOLDEN_APPLE: 368,
  ENCHANTED_GOLDEN_APPLE: 369,
  BED_WHITE: 370,
  BED_PINK: 371,
  BED_BLUE: 372,
  BED_YELLOW: 373,
  BED_GREEN: 374,
  BED_BLACK: 375,
  COOKIE: 376,
  RAW_MUTTON: 377,
  COOKED_MUTTON: 378,
  IRON_NUGGET: 379,
  GOLD_NUGGET: 380,
  DRIED_KELP: 381,
  BOAT_CHEST: 382,
  HONEYCOMB: 383,
  HONEY_BOTTLE: 384,
  RAW_PORKCHOP: 385,
  COOKED_PORKCHOP: 386,
};

// Hunger & Saturation Configuration (Option A drain rates, 20% sprint lockout, discrete 1-pt / 5% steps)
export const HUNGER_CONFIG = {
  maxHunger: 20,
  maxSaturation: 8.0,
  sprintLockThreshold: 4.0,     // 20% (2 segments): sprint locked & low-hunger pulse at <= 4
  notchEmphasisThreshold: 6.0,  // Emphasize the 20% sprint-lock divider tick when hunger <= 6
  regenMinHunger: 18,           // Natural HP regen at hunger >= 18
  stepSize: 1.0,                // Discrete 1-point (5%) visible hunger step
  drainSprint: 14 / 60,         // ~0.2333/s -> 1 pt per ~4.29s, 20->4 in ~68.6s
  drainWalk: 14 / 180,          // ~0.0778/s (strictly 1/3 sprint) -> 1 pt per ~12.86s, 20->4 in ~205.7s, 4->0 in ~51.4s, 20->0 in ~257.1s
  drainSwim: 0.10,              // 0.10/s swimming exertion
  drainJump: 0.05,              // Jump exertion cost on top of movement
  drainIdle: 0.0,               // Standing still / rowing boat / riding horse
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
  // Classic Minecraft Textures (85..132)
  LAPIS_ORE: 85,
  LAPIS_BLOCK: 86,
  REDSTONE_ORE: 87,
  REDSTONE_BLOCK: 88,
  EMERALD_ORE: 89,
  EMERALD_BLOCK: 90,
  COAL_BLOCK: 91,
  QUARTZ_BLOCK: 92,
  GRANITE: 93,
  DIORITE: 94,
  ANDESITE: 95,
  MOSS_STONE: 96,
  RAIL: 97,
  COBWEB: 98,
  IRON_BARS: 99,
  SPAWNER: 100,
  SLIME_BLOCK: 101,
  REDSTONE_LAMP_OFF: 102,
  REDSTONE_LAMP_ON: 103,
  PUMPKIN_SIDE: 104,
  PUMPKIN_TOP: 105,
  PUMPKIN_FACE: 106,
  JACK_O_LANTERN: 107,
  MELON_SIDE: 108,
  MELON_TOP: 109,
  HAY_SIDE: 110,
  HAY_TOP: 111,
  SPONGE: 112,
  JUKEBOX_TOP: 113,
  JUKEBOX_SIDE: 114,
  NOTE_BLOCK: 115,
  ENCHANT_TOP: 116,
  ENCHANT_SIDE: 117,
  BEACON: 118,
  NETHERRACK: 119,
  SOUL_SAND: 120,
  NETHER_BRICK: 121,
  END_STONE: 122,
  PURPUR: 123,
  WOOL_WHITE: 124,
  WOOL_RED: 125,
  WOOL_BLUE: 126,
  WOOL_YELLOW: 127,
  WOOL_GREEN: 128,
  WOOL_BLACK: 129,
  BONE_SIDE: 130,
  BONE_TOP: 131,
  PACKED_ICE: 132,
  // Village, Crops, Witch Swamp & 2-Block Door Textures (133..155)
  DOOR_TOP: 133,
  FARMLAND_TOP: 134,
  CROP_WHEAT: 135,
  CROP_CARROT: 136,
  CROP_POTATO: 137,
  CROP_BEETROOT: 138,
  CROP_RICE: 139,
  SUGARCANE: 140,
  DEAD_BUSH: 141,
  LILY_PAD: 142,
  SWAMP_WART: 143,
  RED_MUSHROOM: 144,
  BREWING_STAND: 145,
  CAULDRON_SIDE: 146,
  CAULDRON_TOP: 147,
  SWAMP_LOG_SIDE: 148,
  SWAMP_LEAVES: 149,
  VINE: 150,
  ACACIA_LOG_SIDE: 151,
  ACACIA_LEAVES: 152,
  MUD: 153,
  PATH_TOP: 154,
  PATH_SIDE: 155,
  // New Blocks & 10-Stage Progressive Block Cracking Textures (156..172)
  WOOL_PINK: 156,
  FIRE: 157,
  BED_TOP_FOOT: 158,
  BED_TOP_HEAD: 159,
  BED_SIDE: 160,
  MELON_STEM: 161,
  CHERRY_SAPLING: 162,
  CRACK_0: 163,
  CRACK_1: 164,
  CRACK_2: 165,
  CRACK_3: 166,
  CRACK_4: 167,
  CRACK_5: 168,
  CRACK_6: 169,
  CRACK_7: 170,
  CRACK_8: 171,
  CRACK_9: 172,
  // 6 Distinct Wood Planks + Landmark/Trap Textures (173..184)
  SPRUCE_PLANKS: 173,
  BIRCH_PLANKS: 174,
  CHERRY_PLANKS: 175,
  JUNGLE_PLANKS: 176,
  WITCHWOOD_PLANKS: 177,
  ACACIA_PLANKS: 178,
  PRESSURE_PLATE: 179,
  LEVER: 180,
  TRAPDOOR: 181,
  CARPET_RED: 182,
  BEE_NEST: 183,
  PINK_PETALS: 184,
  // New Overhaul Texture Layers (185..239 -> NUM_TEXTURES = 240, safely <= 256 WebGL2 minimum!)
  ANVIL_TOP: 185,
  ANVIL_SIDE: 186,
  ANVIL_CHIPPED_TOP: 187,
  ANVIL_DAMAGED_TOP: 188,
  BLAST_FURNACE_FRONT: 189,
  BLAST_FURNACE_LIT: 190,
  BLAST_FURNACE_SIDE: 191,
  BLAST_FURNACE_TOP: 192,
  SMOKER_FRONT: 193,
  SMOKER_LIT: 194,
  SMOKER_SIDE: 195,
  SMOKER_TOP: 196,
  SMOOTH_STONE: 197,
  WET_SPONGE: 198,
  PRISMARINE_BRICKS: 199,
  DARK_PRISMARINE: 200,
  FROSTED_ICE: 201,
  REDSTONE_WIRE_DOT: 202,
  REDSTONE_WIRE_LINE: 203,
  REDSTONE_TORCH: 204,
  REDSTONE_TORCH_OFF: 205,
  REDSTONE_REPEATER: 206,
  REDSTONE_REPEATER_ON: 207,
  PISTON_TOP: 208,
  PISTON_TOP_STICKY: 209,
  PISTON_SIDE: 210,
  PISTON_BOTTOM: 211,
  CUT_SANDSTONE: 212,
  CHISELED_SANDSTONE: 213,
  ORANGE_TERRACOTTA: 214,
  BLUE_TERRACOTTA: 215,
  LECTERN_TOP: 216,
  LECTERN_SIDE: 217,
  GRINDSTONE_SIDE: 218,
  SMITHING_TOP: 219,
  SMITHING_SIDE: 220,
  COMPOSTER_TOP: 221,
  COMPOSTER_SIDE: 222,
  FLETCHING_TOP: 223,
  FLETCHING_SIDE: 224,
  BARREL_TOP: 225,
  BARREL_SIDE: 226,
  CARTOGRAPHY_TOP: 227,
  CARTOGRAPHY_SIDE: 228,
  STONECUTTER_TOP: 229,
  STONECUTTER_SIDE: 230,
  LOOM_TOP: 231,
  LOOM_FRONT: 232,
  LOOM_SIDE: 233,
  DARK_OAK_LOG_SIDE: 234,
  DARK_OAK_LOG_TOP: 235,
  DARK_OAK_PLANKS: 236,
  BED_BLANKET_NEUTRAL: 237,
  BED_PILLOW: 238,
  BED_OAK_WOOD: 239,
  BEEHIVE_FRONT: 240,
  BEEHIVE_SIDE: 241,
  BEEHIVE_TOP: 242,
  BARREL_TOP_OPEN: 243,
};

export const NUM_TEXTURES = 244;

// Render types
export const RENDER = {
  SOLID: 0,
  CUTOUT: 1,        // leaves, spawner, iron bars
  WATER: 2,         // translucent flowing water mesh
  CROSS: 3,         // X-shaped flora, crops & cobwebs
  TORCH: 4,         // upright or surface-angled wall torch
  LANTERN: 5,       // hanging/standing lantern mesh
  DOOR: 6,          // 2-block-tall panel door
  LADDER: 7,        // wall-mounted climbable mesh
  CAMPFIRE: 8,      // crossed logs + glowing embers
  GLASS: 9,         // translucent glass / ice / slime
  RAIL: 10,         // flat floor railway track
  FENCE: 11,        // wooden post & horizontal rails
  BREWING: 12,      // 3D alchemy brewing stand
  CAULDRON: 13,     // witch's bubbling potion cauldron
  PAD: 14,          // flat floating lily pad / carpet / pressure plate
  STAIR: 15,        // directional 3D stepped staircase (meta 0..3)
  BED: 16,          // 2-block-long low-profile bed with pillow, quilt & oak legs
  FIRE: 17,         // flickering multi-plane fire block
  ENCHANT_TABLE: 18,// obsidian altar + crimson cloth + floating book
  CHAIN: 19,        // hanging iron bridge chain
  ANVIL: 20,        // sculpted stepped 3D iron anvil (3 wear states)
  REDSTONE_WIRE: 21,// auto-connecting flat redstone dust wire
  BUTTON: 22,       // compact pressable stone/wooden button
  REPEATER: 23,     // directional 4-delay redstone repeater
  PISTON_HEAD: 24,  // extended piston pusher head + arm
  LEVER: 25,        // stone base + angled toggling lever handle
  LECTERN: 26,      // librarian lectern podium + reading desk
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
    tool: opts.tool ?? 'pickaxe',
    minTier: opts.minTier ?? 0,
    light: opts.light ?? 0,
    drop: opts.drop ?? id,
    dropCount: opts.dropCount ?? 1,
    mat: opts.mat ?? MAT.STONE,
    tintGrass: opts.tintGrass ?? false,
    tintFoliage: opts.tintFoliage ?? false,
    wind: opts.wind ?? false,
    climbable: opts.climbable ?? false,
    interactive: opts.interactive ?? false,
    bouncy: opts.bouncy ?? false,
    slow: opts.slow ?? false,
    wallSide: opts.wallSide ?? null,
    doorTop: opts.doorTop ?? false,
    texTop: opts.texTop ?? texAll,
    texBottom: opts.texBottom ?? opts.texTop ?? texAll,
    texSide: opts.texSide ?? texAll,
    texFront: opts.texFront ?? opts.texSide ?? texAll,
    category: opts.category ?? 'blocks',
    stackSize: opts.stackSize ?? 64,
    bedColorIdx: opts.bedColorIdx ?? null,
    directional: opts.directional ?? false,
  };
}

export const BLOCKS = {};
const registerBlocks = [
  defBlock(B.AIR, 'Air', { solid: false, opaque: false, hardness: 0 }),
  defBlock(B.GRASS, 'Grass Block', { texTop: TEX.GRASS_TOP, texSide: TEX.GRASS_SIDE, texBottom: TEX.DIRT, hardness: 0.6, tool: 'shovel', drop: B.DIRT, mat: MAT.GRASS, tintGrass: true, category: 'nature' }),
  defBlock(B.DIRT, 'Dirt', { tex: TEX.DIRT, hardness: 0.5, tool: 'shovel', mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.STONE, 'Stone', { tex: TEX.STONE, hardness: 1.5, tool: 'pickaxe', minTier: 1, drop: B.COBBLESTONE, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.COBBLESTONE, 'Cobblestone', { tex: TEX.COBBLESTONE, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.SAND, 'Sand', { tex: TEX.SAND, hardness: 0.5, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.SANDSTONE, 'Sandstone', { texTop: TEX.SANDSTONE_TOP, texSide: TEX.SANDSTONE_SIDE, texBottom: TEX.SANDSTONE_TOP, hardness: 0.8, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.WATER, 'Water', { tex: TEX.WATER, solid: false, opaque: false, render: RENDER.WATER, hardness: 99, mat: MAT.WATER, category: 'nature' }),
  defBlock(B.OAK_LOG, 'Oak Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.OAK_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.OAK_LEAVES, 'Oak Leaves', { tex: TEX.OAK_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, tintFoliage: true, wind: true, category: 'nature' }),
  defBlock(B.OAK_PLANKS, 'Oak Planks', { tex: TEX.OAK_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.SNOW_GRASS, 'Frosted Grass', { texTop: TEX.SNOW_TOP, texSide: TEX.SNOW_SIDE, texBottom: TEX.DIRT, hardness: 0.6, tool: 'shovel', drop: B.DIRT, mat: MAT.SNOW, category: 'nature' }),
  defBlock(B.SNOW_BLOCK, 'Snow Block', { tex: TEX.SNOW_TOP, hardness: 0.2, tool: 'shovel', mat: MAT.SNOW, category: 'nature' }),
  defBlock(B.ICE, 'Glacial Ice', { tex: TEX.ICE, opaque: false, render: RENDER.GLASS, hardness: 0.5, tool: 'pickaxe', mat: MAT.GLASS, category: 'nature' }),
  defBlock(B.SPRUCE_LOG, 'Spruce Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.SPRUCE_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.SPRUCE_LEAVES, 'Spruce Needles', { tex: TEX.SPRUCE_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.BIRCH_LOG, 'Birch Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.BIRCH_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.BIRCH_LEAVES, 'Birch Leaves', { tex: TEX.BIRCH_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, tintFoliage: true, wind: true, category: 'nature' }),
  defBlock(B.SAKURA_LOG, 'Cherry Blossom Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.SAKURA_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.SAKURA_LEAVES, 'Cherry Blossom Leaves', { tex: TEX.SAKURA_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.AUTUMN_LEAVES, 'Autumn Leaves', { tex: TEX.AUTUMN_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.JUNGLE_LOG, 'Jungle Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.JUNGLE_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.JUNGLE_LEAVES, 'Jungle Canopy', { tex: TEX.JUNGLE_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.BEDROCK, 'Bedrock', { tex: TEX.BEDROCK, hardness: 9999, tool: 'pickaxe', mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.GRAVEL, 'Gravel', { tex: TEX.GRAVEL, hardness: 0.6, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.CLAY, 'Clay', { tex: TEX.CLAY, hardness: 0.6, tool: 'shovel', drop: ITEM.CLAY_BALL, dropCount: 4, mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.TERRACOTTA, 'Terracotta', { tex: TEX.TERRACOTTA, hardness: 1.25, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.RED_SAND, 'Red Mesa Sand', { tex: TEX.RED_SAND, hardness: 0.5, tool: 'shovel', mat: MAT.SAND, category: 'nature' }),
  defBlock(B.BASALT, 'Volcanic Basalt', { texTop: TEX.BASALT_TOP, texSide: TEX.BASALT_SIDE, texBottom: TEX.BASALT_TOP, hardness: 1.25, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.OBSIDIAN, 'Obsidian', { tex: TEX.OBSIDIAN, hardness: 50.0, tool: 'pickaxe', minTier: 4, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.LAVA, 'Molten Lava', { tex: TEX.LAVA, solid: false, opaque: false, light: 15, hardness: 99, mat: MAT.WATER, category: 'nature' }),
  defBlock(B.MAGMA, 'Magma Block', { tex: TEX.MAGMA, light: 9, hardness: 0.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'nature' }),
  defBlock(B.COAL_ORE, 'Coal Ore', { tex: TEX.COAL_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 1, drop: ITEM.COAL, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.IRON_ORE, 'Iron Ore', { tex: TEX.IRON_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 2, drop: ITEM.RAW_IRON, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.GOLD_ORE, 'Gold Ore', { tex: TEX.GOLD_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 3, drop: ITEM.RAW_GOLD, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.DIAMOND_ORE, 'Diamond Ore', { tex: TEX.DIAMOND_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 3, drop: ITEM.DIAMOND, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.AMETHYST_ORE, 'Amethyst Ore', { tex: TEX.AMETHYST_ORE, light: 7, hardness: 3.0, tool: 'pickaxe', minTier: 2, drop: ITEM.AMETHYST_SHARD, dropCount: 2, mat: MAT.GLASS, category: 'ores' }),
  defBlock(B.STONE_BRICKS, 'Stone Bricks', { tex: TEX.STONE_BRICKS, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.MOSSY_BRICKS, 'Mossy Stone Bricks', { tex: TEX.MOSSY_BRICKS, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.CARVED_STONE, 'Chiseled Stone', { tex: TEX.CARVED_STONE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.BRICKS, 'Bricks', { tex: TEX.BRICKS, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.GLASS, 'Glass', { tex: TEX.GLASS, opaque: false, render: RENDER.GLASS, hardness: 0.3, tool: 'any', mat: MAT.GLASS, category: 'blocks' }),
  defBlock(B.CRAFTING_TABLE, 'Crafting Table', { texTop: TEX.CRAFTING_TOP, texSide: TEX.CRAFTING_SIDE, texBottom: TEX.OAK_PLANKS, hardness: 2.5, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.FURNACE, 'Furnace', { texTop: TEX.FURNACE_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.FURNACE_SIDE, texFront: TEX.FURNACE_FRONT, hardness: 3.5, tool: 'pickaxe', minTier: 1, light: 0, directional: true, mat: MAT.STONE, interactive: true, category: 'utility' }),
  defBlock(B.FURNACE_LIT, 'Furnace (Lit)', { texTop: TEX.FURNACE_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.FURNACE_SIDE, texFront: TEX.FURNACE_LIT, hardness: 3.5, tool: 'pickaxe', minTier: 1, drop: B.FURNACE, light: 13, directional: true, mat: MAT.STONE, interactive: true, category: 'utility' }),
  defBlock(B.CHEST, 'Chest', { texTop: TEX.CHEST_TOP, texBottom: TEX.CHEST_TOP, texSide: TEX.CHEST_SIDE, texFront: TEX.CHEST_FRONT, hardness: 2.5, tool: 'axe', directional: true, mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.TORCH, 'Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.0, tool: 'any', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.LANTERN, 'Iron Lantern', { tex: TEX.LANTERN, solid: true, opaque: false, render: RENDER.LANTERN, light: 15, hardness: 3.5, tool: 'pickaxe', minTier: 1, mat: MAT.METAL, category: 'lighting' }),
  defBlock(B.GLOWSTONE, 'Glowstone', { tex: TEX.GLOWSTONE, light: 15, hardness: 0.3, tool: 'any', mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.SEA_LANTERN, 'Sea Lantern', { tex: TEX.SEA_LANTERN, light: 15, hardness: 0.3, tool: 'any', drop: ITEM.PRISMARINE_CRYSTALS, dropCount: 2, mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.AMETHYST_BLOCK, 'Aether Crystal', { tex: TEX.AMETHYST_BLOCK, light: 12, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.GOLD_BLOCK, 'Gold Block', { tex: TEX.GOLD_BLOCK, hardness: 3.0, tool: 'pickaxe', minTier: 3, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.IRON_BLOCK, 'Iron Block', { tex: TEX.IRON_BLOCK, hardness: 5.0, tool: 'pickaxe', minTier: 2, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.DIAMOND_BLOCK, 'Diamond Block', { tex: TEX.DIAMOND_BLOCK, hardness: 5.0, tool: 'pickaxe', minTier: 3, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.PRISMARINE, 'Prismarine', { tex: TEX.PRISMARINE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.BOOKSHELF, 'Bookshelf', { texTop: TEX.OAK_PLANKS, texBottom: TEX.OAK_PLANKS, texSide: TEX.BOOKSHELF, hardness: 1.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.TNT, 'TNT', { texTop: TEX.TNT_TOP, texBottom: TEX.TNT_TOP, texSide: TEX.TNT_SIDE, hardness: 0.0, tool: 'any', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.DOOR_CLOSED, 'Oak Door', { tex: TEX.DOOR, solid: true, opaque: false, render: RENDER.DOOR, hardness: 3.0, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.DOOR_OPEN, 'Oak Door (Open)', { tex: TEX.DOOR, solid: false, opaque: false, render: RENDER.DOOR, hardness: 3.0, tool: 'axe', drop: B.DOOR_CLOSED, mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.LADDER, 'Ladder', { tex: TEX.LADDER, solid: false, opaque: false, render: RENDER.LADDER, climbable: true, hardness: 0.4, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.CAMPFIRE, 'Campfire', { tex: TEX.CAMPFIRE, solid: true, opaque: false, render: RENDER.CAMPFIRE, light: 14, hardness: 2.0, tool: 'axe', drop: ITEM.CHARCOAL, dropCount: 2, mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.CACTUS, 'Cactus', { texTop: TEX.CACTUS_TOP, texBottom: TEX.CACTUS_TOP, texSide: TEX.CACTUS_SIDE, hardness: 0.4, tool: 'any', mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.TALL_GRASS, 'Tall Grass', { tex: TEX.TALL_GRASS, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, tintGrass: true, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_RED, 'Poppy', { tex: TEX.FLOWER_RED, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_YELLOW, 'Dandelion', { tex: TEX.FLOWER_YELLOW, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.FLOWER_BLUE, 'Blue Orchid', { tex: TEX.FLOWER_BLUE, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.MUSHROOM_GLOW, 'Glow Mushroom', { tex: TEX.MUSHROOM_GLOW, solid: false, opaque: false, render: RENDER.CROSS, light: 10, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'lighting' }),
  defBlock(B.SAPLING, 'Oak Sapling', { tex: TEX.SAPLING, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, wind: true, category: 'nature' }),
  defBlock(B.ROOF_SHINGLES, 'Slate Shingles', { tex: TEX.ROOF_SHINGLES, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.TIMBER_FRAME, 'Timber Frame', { tex: TEX.TIMBER_FRAME, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.MARBLE, 'Polished Marble', { tex: TEX.MARBLE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.COPPER_BLOCK, 'Copper Block', { tex: TEX.COPPER_BLOCK, hardness: 3.0, tool: 'pickaxe', minTier: 2, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.CORAL_BLOCK, 'Coral Block', { tex: TEX.CORAL_BLOCK, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'nature' }),
  defBlock(B.BAMBOO, 'Bamboo / Kelp', { tex: TEX.BAMBOO, solid: true, opaque: false, render: RENDER.CROSS, hardness: 1.0, tool: 'axe', mat: MAT.WOOD, wind: true, category: 'nature' }),
  defBlock(B.RED_BRICK_ROOF, 'Pagoda Tiles', { tex: TEX.RED_BRICK_ROOF, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.SANDSTONE_BRICKS, 'Sandstone Bricks', { tex: TEX.SANDSTONE_BRICKS, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),

  // ---- CLASSIC MINECRAFT BLOCKS FROM minecraft-ids.grahamedgecombe.com ----
  defBlock(B.LAPIS_ORE, 'Lapis Lazuli Ore', { tex: TEX.LAPIS_ORE, hardness: 3.0, tool: 'pickaxe', minTier: 2, drop: ITEM.LAPIS, dropCount: 4, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.LAPIS_BLOCK, 'Lapis Lazuli Block', { tex: TEX.LAPIS_BLOCK, hardness: 3.0, tool: 'pickaxe', minTier: 2, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.REDSTONE_ORE, 'Redstone Ore', { tex: TEX.REDSTONE_ORE, light: 7, hardness: 3.0, tool: 'pickaxe', minTier: 3, drop: ITEM.REDSTONE, dropCount: 4, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.REDSTONE_BLOCK, 'Redstone Block', { tex: TEX.REDSTONE_BLOCK, light: 8, hardness: 5.0, tool: 'pickaxe', minTier: 1, mat: MAT.METAL, category: 'lighting' }),
  defBlock(B.EMERALD_ORE, 'Emerald Ore', { tex: TEX.EMERALD_ORE, light: 5, hardness: 3.0, tool: 'pickaxe', minTier: 3, drop: ITEM.EMERALD, dropCount: 1, mat: MAT.STONE, category: 'ores' }),
  defBlock(B.EMERALD_BLOCK, 'Emerald Block', { tex: TEX.EMERALD_BLOCK, hardness: 5.0, tool: 'pickaxe', minTier: 3, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.COAL_BLOCK, 'Block of Coal', { tex: TEX.COAL_BLOCK, hardness: 5.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.QUARTZ_BLOCK, 'Quartz Block', { tex: TEX.QUARTZ_BLOCK, hardness: 0.8, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.GRANITE, 'Granite', { tex: TEX.GRANITE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.DIORITE, 'Diorite', { tex: TEX.DIORITE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.ANDESITE, 'Andesite', { tex: TEX.ANDESITE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.MOSS_STONE, 'Moss Stone', { tex: TEX.MOSS_STONE, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.RAIL, 'Rail', { tex: TEX.RAIL, solid: false, opaque: false, render: RENDER.RAIL, hardness: 0.7, tool: 'pickaxe', mat: MAT.METAL, category: 'utility' }),
  defBlock(B.COBWEB, 'Cobweb', { tex: TEX.COBWEB, solid: false, opaque: false, render: RENDER.CROSS, slow: true, hardness: 4.0, tool: 'sword', drop: ITEM.STRING, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.OAK_FENCE, 'Oak Fence', { tex: TEX.OAK_PLANKS, solid: true, opaque: false, render: RENDER.FENCE, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.IRON_BARS, 'Iron Bars', { tex: TEX.IRON_BARS, solid: true, opaque: false, render: RENDER.CUTOUT, hardness: 5.0, tool: 'pickaxe', minTier: 1, mat: MAT.METAL, category: 'blocks' }),
  defBlock(B.SPAWNER, 'Monster Spawner', { tex: TEX.SPAWNER, solid: true, opaque: false, render: RENDER.CUTOUT, light: 9, hardness: 5.0, tool: 'pickaxe', minTier: 1, drop: ITEM.EMERALD, dropCount: 2, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.SLIME_BLOCK, 'Slime Block', { tex: TEX.SLIME_BLOCK, opaque: false, render: RENDER.GLASS, bouncy: true, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, category: 'utility' }),
  defBlock(B.REDSTONE_LAMP, 'Redstone Lamp', { tex: TEX.REDSTONE_LAMP_OFF, light: 0, hardness: 0.3, tool: 'any', mat: MAT.GLASS, interactive: false, category: 'lighting' }),
  defBlock(B.REDSTONE_LAMP_LIT, 'Redstone Lamp (Lit)', { tex: TEX.REDSTONE_LAMP_ON, light: 15, hardness: 0.3, tool: 'any', drop: B.REDSTONE_LAMP, mat: MAT.GLASS, interactive: false, category: 'lighting' }),
  defBlock(B.PUMPKIN, 'Pumpkin', { texTop: TEX.PUMPKIN_TOP, texBottom: TEX.PUMPKIN_TOP, texSide: TEX.PUMPKIN_SIDE, texFront: TEX.PUMPKIN_FACE, hardness: 1.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.JACK_O_LANTERN, "Jack o'Lantern", { texTop: TEX.PUMPKIN_TOP, texBottom: TEX.PUMPKIN_TOP, texSide: TEX.PUMPKIN_SIDE, texFront: TEX.JACK_O_LANTERN, light: 15, hardness: 1.0, tool: 'axe', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.MELON, 'Melon Block', { texTop: TEX.MELON_TOP, texBottom: TEX.MELON_TOP, texSide: TEX.MELON_SIDE, hardness: 1.0, tool: 'axe', drop: ITEM.MELON_SLICE, dropCount: 4, mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.HAY_BALE, 'Hay Bale', { texTop: TEX.HAY_TOP, texBottom: TEX.HAY_TOP, texSide: TEX.HAY_SIDE, hardness: 0.5, tool: 'any', mat: MAT.GRASS, category: 'blocks' }),
  defBlock(B.SPONGE, 'Sponge', { tex: TEX.SPONGE, hardness: 0.6, tool: 'any', mat: MAT.GRASS, interactive: false, category: 'utility' }),
  defBlock(B.JUKEBOX, 'Jukebox', { texTop: TEX.JUKEBOX_TOP, texBottom: TEX.JUKEBOX_SIDE, texSide: TEX.JUKEBOX_SIDE, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.NOTE_BLOCK, 'Note Block', { tex: TEX.NOTE_BLOCK, hardness: 0.8, tool: 'axe', mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.ENCHANT_TABLE, 'Enchanting Table', { texTop: TEX.ENCHANT_TOP, texBottom: TEX.OBSIDIAN, texSide: TEX.ENCHANT_SIDE, opaque: false, render: RENDER.ENCHANT_TABLE, light: 9, hardness: 5.0, tool: 'pickaxe', minTier: 1, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.BEACON, 'Beacon', { tex: TEX.BEACON, light: 15, hardness: 3.0, tool: 'any', mat: MAT.GLASS, category: 'lighting' }),
  defBlock(B.NETHERRACK, 'Netherrack', { tex: TEX.NETHERRACK, hardness: 0.4, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.SOUL_SAND, 'Soul Sand', { tex: TEX.SOUL_SAND, slow: true, hardness: 0.5, tool: 'shovel', mat: MAT.SAND, category: 'blocks' }),
  defBlock(B.NETHER_BRICK, 'Nether Brick', { tex: TEX.NETHER_BRICK, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.END_STONE, 'End Stone', { tex: TEX.END_STONE, hardness: 3.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.PURPUR, 'Purpur Block', { tex: TEX.PURPUR, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.WOOL_WHITE, 'White Wool', { tex: TEX.WOOL_WHITE, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.WOOL_RED, 'Red Wool', { tex: TEX.WOOL_RED, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.WOOL_BLUE, 'Blue Wool', { tex: TEX.WOOL_BLUE, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.WOOL_YELLOW, 'Yellow Wool', { tex: TEX.WOOL_YELLOW, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.WOOL_GREEN, 'Green Wool', { tex: TEX.WOOL_GREEN, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.WOOL_BLACK, 'Black Wool', { tex: TEX.WOOL_BLACK, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.BONE_BLOCK, 'Bone Block', { texTop: TEX.BONE_TOP, texBottom: TEX.BONE_TOP, texSide: TEX.BONE_SIDE, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.PACKED_ICE, 'Packed Ice', { tex: TEX.PACKED_ICE, hardness: 0.5, tool: 'pickaxe', mat: MAT.GLASS, category: 'blocks' }),
  // Directional Wall-Mounted Torches (all drop B.TORCH when broken)
  defBlock(B.TORCH_N, 'Wall Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.0, tool: 'any', drop: B.TORCH, wallSide: 'n', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.TORCH_S, 'Wall Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.0, tool: 'any', drop: B.TORCH, wallSide: 's', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.TORCH_E, 'Wall Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.0, tool: 'any', drop: B.TORCH, wallSide: 'e', mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.TORCH_W, 'Wall Torch', { tex: TEX.TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 14, hardness: 0.0, tool: 'any', drop: B.TORCH, wallSide: 'w', mat: MAT.WOOD, category: 'lighting' }),
  // 2-Block-High Oak Door Upper Halves (windowed upper panel)
  defBlock(B.DOOR_TOP_CLOSED, 'Oak Door', { tex: TEX.DOOR_TOP, solid: true, opaque: false, render: RENDER.DOOR, hardness: 3.0, tool: 'axe', drop: B.DOOR_CLOSED, doorTop: true, mat: MAT.WOOD, interactive: true, category: 'utility' }),
  defBlock(B.DOOR_TOP_OPEN, 'Oak Door (Open)', { tex: TEX.DOOR_TOP, solid: false, opaque: false, render: RENDER.DOOR, hardness: 3.0, tool: 'axe', drop: B.DOOR_CLOSED, doorTop: true, mat: MAT.WOOD, interactive: true, category: 'utility' }),
  // Village Farming, Crops, Desert Flora & Witch Swamp Blocks
  defBlock(B.FARMLAND, 'Farmland', { texTop: TEX.FARMLAND_TOP, texSide: TEX.DIRT, texBottom: TEX.DIRT, hardness: 0.6, tool: 'shovel', drop: B.DIRT, mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.CROP_WHEAT, 'Wheat Crop', { tex: TEX.CROP_WHEAT, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.WHEAT, dropCount: 2, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CROP_CARROT, 'Carrot Crop', { tex: TEX.CROP_CARROT, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.CARROT, dropCount: 3, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CROP_POTATO, 'Potato Crop', { tex: TEX.CROP_POTATO, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.POTATO, dropCount: 3, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CROP_BEETROOT, 'Beetroot Crop', { tex: TEX.CROP_BEETROOT, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.BEETROOT, dropCount: 2, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CROP_RICE, 'Rice Paddy Crop', { tex: TEX.CROP_RICE, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.RICE, dropCount: 3, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.SUGARCANE, 'Sugar Cane', { tex: TEX.SUGARCANE, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.DEAD_BUSH, 'Desert Scrub', { tex: TEX.DEAD_BUSH, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.STICK, dropCount: 2, mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.LILY_PAD, 'Swamp Lily Pad', { tex: TEX.LILY_PAD, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.SWAMP_WART, 'Witch Wart', { tex: TEX.SWAMP_WART, solid: false, opaque: false, render: RENDER.CROSS, light: 6, hardness: 0.05, tool: 'any', drop: ITEM.SWAMP_WART_ITEM, dropCount: 2, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.RED_MUSHROOM, 'Red Toadstool', { tex: TEX.RED_MUSHROOM, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.BREWING_STAND, 'Brewing Stand', { tex: TEX.BREWING_STAND, solid: true, opaque: false, render: RENDER.BREWING, light: 8, hardness: 0.5, tool: 'pickaxe', interactive: true, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.CAULDRON, 'Cauldron', { texTop: TEX.CAULDRON_TOP, texSide: TEX.CAULDRON_SIDE, texBottom: TEX.CAULDRON_SIDE, solid: true, opaque: false, render: RENDER.CAULDRON, light: 0, hardness: 2.0, tool: 'pickaxe', minTier: 1, interactive: true, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.SWAMP_LOG, 'Cypress Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.SWAMP_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.SWAMP_LEAVES, 'Swamp Canopy', { tex: TEX.SWAMP_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.VINE, 'Hanging Vines', { tex: TEX.VINE, solid: false, opaque: false, render: RENDER.CROSS, climbable: true, hardness: 0.2, tool: 'shears', wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.ACACIA_LOG, 'Desert Acacia Log', { texTop: TEX.OAK_LOG_TOP, texSide: TEX.ACACIA_LOG_SIDE, texBottom: TEX.OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.ACACIA_LEAVES, 'Oasis Palm Leaves', { tex: TEX.ACACIA_LEAVES, opaque: false, render: RENDER.CUTOUT, hardness: 0.2, tool: 'shears', wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.MUD, 'Swamp Peat Mud', { tex: TEX.MUD, hardness: 0.5, tool: 'shovel', mat: MAT.GRASS, category: 'nature' }),
  defBlock(B.PATH_BLOCK, 'Village Dirt Path', { texTop: TEX.PATH_TOP, texSide: TEX.PATH_SIDE, texBottom: TEX.DIRT, hardness: 0.65, tool: 'shovel', drop: B.DIRT, mat: MAT.GRASS, category: 'blocks' }),
  // Directional Stairs (facing stored cleanly in chunk.meta 0..3!), Fire, Pink Wool, Bed, Melon Stem & Cherry Sapling
  defBlock(B.OAK_STAIRS, 'Oak Stairs', { tex: TEX.OAK_PLANKS, solid: true, opaque: false, render: RENDER.STAIR, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.COBBLE_STAIRS, 'Cobblestone Stairs', { tex: TEX.COBBLESTONE, solid: true, opaque: false, render: RENDER.STAIR, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.STONE_BRICK_STAIRS, 'Stone Brick Stairs', { tex: TEX.STONE_BRICKS, solid: true, opaque: false, render: RENDER.STAIR, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.FIRE, 'Fire', { tex: TEX.FIRE, solid: false, opaque: false, render: RENDER.FIRE, light: 15, hardness: 0.0, tool: 'any', drop: B.AIR, mat: MAT.WOOD, category: 'lighting' }),
  defBlock(B.WOOL_PINK, 'Pink Wool', { tex: TEX.WOOL_PINK, hardness: 0.8, tool: 'shears', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.BED_FOOT, 'Red Bed', { texTop: TEX.BED_BLANKET_NEUTRAL, texSide: TEX.BED_OAK_WOOD, texBottom: TEX.BED_OAK_WOOD, solid: true, opaque: false, render: RENDER.BED, hardness: 0.2, tool: 'any', interactive: true, mat: MAT.WOOD, category: 'utility', stackSize: 1, bedColorIdx: 0 }),
  defBlock(B.BED_HEAD, 'Red Bed', { texTop: TEX.BED_PILLOW, texSide: TEX.BED_OAK_WOOD, texBottom: TEX.BED_OAK_WOOD, solid: true, opaque: false, render: RENDER.BED, hardness: 0.2, tool: 'any', drop: B.BED_FOOT, interactive: true, mat: MAT.WOOD, category: 'utility', stackSize: 1, bedColorIdx: 0 }),
  defBlock(B.MELON_STEM, 'Melon Vine', { tex: TEX.MELON_STEM, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', drop: ITEM.MELON_SEEDS, dropCount: 1, wind: true, mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CHERRY_SAPLING, 'Cherry Blossom Sapling', { tex: TEX.CHERRY_SAPLING, solid: false, opaque: false, render: RENDER.CROSS, hardness: 0.05, tool: 'any', wind: true, mat: MAT.LEAVES, category: 'nature' }),
  // 6 Distinct Wood Planks (plus Oak & Dark Oak = 8 total!)
  defBlock(B.SPRUCE_PLANKS, 'Spruce Planks', { tex: TEX.SPRUCE_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.BIRCH_PLANKS, 'Birch Planks', { tex: TEX.BIRCH_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.CHERRY_PLANKS, 'Cherry Planks', { tex: TEX.CHERRY_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.JUNGLE_PLANKS, 'Jungle Planks', { tex: TEX.JUNGLE_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.WITCHWOOD_PLANKS, 'Witchwood Planks', { tex: TEX.WITCHWOOD_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.ACACIA_PLANKS, 'Acacia Planks', { tex: TEX.ACACIA_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  // Landmark & Interactive Trap / Decoration Blocks
  defBlock(B.PRESSURE_PLATE, 'Stone Pressure Plate', { tex: TEX.PRESSURE_PLATE, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.5, tool: 'pickaxe', mat: MAT.STONE, category: 'utility' }),
  defBlock(B.LEVER, 'Lever', { tex: TEX.LEVER, solid: false, opaque: false, render: RENDER.LEVER, hardness: 0.5, tool: 'any', interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.TRAPDOOR, 'Oak Trapdoor', { tex: TEX.TRAPDOOR, solid: true, opaque: false, render: RENDER.SOLID, hardness: 1.5, tool: 'axe', interactive: true, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.CARPET_RED, 'Red Carpet', { tex: TEX.CARPET_RED, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.1, tool: 'any', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.CARPET_WHITE, 'White Carpet', { tex: TEX.WOOL_WHITE, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.1, tool: 'any', mat: MAT.LEAVES, category: 'blocks' }),
  defBlock(B.BEE_NEST, 'Bee Nest', { texTop: TEX.OAK_PLANKS, texBottom: TEX.OAK_PLANKS, texSide: TEX.BEE_NEST, hardness: 0.3, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.PINK_PETALS, 'Cherry Pink Petals', { tex: TEX.PINK_PETALS, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.0, tool: 'any', mat: MAT.LEAVES, category: 'nature' }),
  defBlock(B.CHAIN, 'Iron Chain', { tex: TEX.IRON_BARS, solid: false, opaque: false, render: RENDER.CHAIN, hardness: 3.5, tool: 'pickaxe', minTier: 1, mat: MAT.METAL, category: 'blocks' }),
  // ---- NEW OVERHAUL BLOCKS: Anvil, Smelting Stations, Redstone, Pyramid, Ocean Monument, Villager Job Sites, Dark Oak ----
  defBlock(B.ANVIL, 'Anvil', { texTop: TEX.ANVIL_TOP, texBottom: TEX.ANVIL_SIDE, texSide: TEX.ANVIL_SIDE, solid: true, opaque: false, render: RENDER.ANVIL, hardness: 5.0, tool: 'pickaxe', minTier: 1, directional: true, interactive: true, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.ANVIL_CHIPPED, 'Chipped Anvil', { texTop: TEX.ANVIL_CHIPPED_TOP, texBottom: TEX.ANVIL_SIDE, texSide: TEX.ANVIL_SIDE, solid: true, opaque: false, render: RENDER.ANVIL, hardness: 5.0, tool: 'pickaxe', minTier: 1, directional: true, interactive: true, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.ANVIL_DAMAGED, 'Damaged Anvil', { texTop: TEX.ANVIL_DAMAGED_TOP, texBottom: TEX.ANVIL_SIDE, texSide: TEX.ANVIL_SIDE, solid: true, opaque: false, render: RENDER.ANVIL, hardness: 5.0, tool: 'pickaxe', minTier: 1, directional: true, interactive: true, mat: MAT.METAL, category: 'utility' }),
  defBlock(B.BLAST_FURNACE, 'Blast Furnace', { texTop: TEX.BLAST_FURNACE_TOP, texBottom: TEX.SMOOTH_STONE, texSide: TEX.BLAST_FURNACE_SIDE, texFront: TEX.BLAST_FURNACE_FRONT, hardness: 3.5, tool: 'pickaxe', minTier: 1, light: 0, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.BLAST_FURNACE_LIT, 'Blast Furnace (Lit)', { texTop: TEX.BLAST_FURNACE_TOP, texBottom: TEX.SMOOTH_STONE, texSide: TEX.BLAST_FURNACE_SIDE, texFront: TEX.BLAST_FURNACE_LIT, hardness: 3.5, tool: 'pickaxe', minTier: 1, drop: B.BLAST_FURNACE, light: 13, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.SMOKER, 'Smoker', { texTop: TEX.SMOKER_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.SMOKER_SIDE, texFront: TEX.SMOKER_FRONT, hardness: 3.5, tool: 'pickaxe', minTier: 1, light: 0, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.SMOKER_LIT, 'Smoker (Lit)', { texTop: TEX.SMOKER_TOP, texBottom: TEX.FURNACE_TOP, texSide: TEX.SMOKER_SIDE, texFront: TEX.SMOKER_LIT, hardness: 3.5, tool: 'pickaxe', minTier: 1, drop: B.SMOKER, light: 13, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.SMOOTH_STONE, 'Smooth Stone', { tex: TEX.SMOOTH_STONE, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.WET_SPONGE, 'Wet Sponge', { tex: TEX.WET_SPONGE, hardness: 0.6, tool: 'any', mat: MAT.GRASS, category: 'utility' }),
  defBlock(B.PRISMARINE_BRICKS, 'Prismarine Bricks', { tex: TEX.PRISMARINE_BRICKS, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.DARK_PRISMARINE, 'Dark Prismarine', { tex: TEX.DARK_PRISMARINE, hardness: 1.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.FROSTED_ICE, 'Frosted Ice', { tex: TEX.FROSTED_ICE, opaque: false, render: RENDER.GLASS, hardness: 0.5, tool: 'pickaxe', drop: B.AIR, mat: MAT.GLASS, category: 'nature' }),
  defBlock(B.REDSTONE_WIRE, 'Redstone Wire', { tex: TEX.REDSTONE_WIRE_DOT, solid: false, opaque: false, render: RENDER.REDSTONE_WIRE, hardness: 0.0, tool: 'any', drop: ITEM.REDSTONE, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.REDSTONE_TORCH, 'Redstone Torch', { tex: TEX.REDSTONE_TORCH, solid: false, opaque: false, render: RENDER.TORCH, light: 7, hardness: 0.0, tool: 'any', drop: B.REDSTONE_TORCH, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.REDSTONE_TORCH_OFF, 'Redstone Torch (Off)', { tex: TEX.REDSTONE_TORCH_OFF, solid: false, opaque: false, render: RENDER.TORCH, light: 0, hardness: 0.0, tool: 'any', drop: B.REDSTONE_TORCH, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.STONE_BUTTON, 'Stone Button', { tex: TEX.STONE, solid: false, opaque: false, render: RENDER.BUTTON, hardness: 0.5, tool: 'pickaxe', interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.WOODEN_BUTTON, 'Oak Button', { tex: TEX.OAK_PLANKS, solid: false, opaque: false, render: RENDER.BUTTON, hardness: 0.5, tool: 'axe', interactive: true, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.WOODEN_PRESSURE_PLATE, 'Wooden Pressure Plate', { tex: TEX.OAK_PLANKS, solid: false, opaque: false, render: RENDER.PAD, hardness: 0.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.REDSTONE_REPEATER, 'Redstone Repeater', { texTop: TEX.REDSTONE_REPEATER, texSide: TEX.SMOOTH_STONE, texBottom: TEX.SMOOTH_STONE, solid: false, opaque: false, render: RENDER.REPEATER, hardness: 0.0, tool: 'any', drop: B.REDSTONE_REPEATER, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.REDSTONE_REPEATER_ON, 'Redstone Repeater (On)', { texTop: TEX.REDSTONE_REPEATER_ON, texSide: TEX.SMOOTH_STONE, texBottom: TEX.SMOOTH_STONE, solid: false, opaque: false, render: RENDER.REPEATER, light: 7, hardness: 0.0, tool: 'any', drop: B.REDSTONE_REPEATER, directional: true, interactive: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.PISTON, 'Piston', { texTop: TEX.PISTON_TOP, texBottom: TEX.PISTON_BOTTOM, texSide: TEX.PISTON_SIDE, texFront: TEX.PISTON_TOP, hardness: 1.5, tool: 'pickaxe', directional: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.STICKY_PISTON, 'Sticky Piston', { texTop: TEX.PISTON_TOP_STICKY, texBottom: TEX.PISTON_BOTTOM, texSide: TEX.PISTON_SIDE, texFront: TEX.PISTON_TOP_STICKY, hardness: 1.5, tool: 'pickaxe', directional: true, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.PISTON_HEAD, 'Piston Head', { texTop: TEX.PISTON_TOP, texBottom: TEX.PISTON_TOP, texSide: TEX.OAK_PLANKS, solid: true, opaque: false, render: RENDER.PISTON_HEAD, hardness: 1.5, tool: 'pickaxe', drop: B.AIR, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.CUT_SANDSTONE, 'Cut Sandstone', { texTop: TEX.SANDSTONE_TOP, texBottom: TEX.SANDSTONE_TOP, texSide: TEX.CUT_SANDSTONE, hardness: 0.8, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.CHISELED_SANDSTONE, 'Chiseled Sandstone', { texTop: TEX.SANDSTONE_TOP, texBottom: TEX.SANDSTONE_TOP, texSide: TEX.CHISELED_SANDSTONE, hardness: 0.8, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.ORANGE_TERRACOTTA, 'Orange Terracotta', { tex: TEX.ORANGE_TERRACOTTA, hardness: 1.25, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.BLUE_TERRACOTTA, 'Blue Terracotta', { tex: TEX.BLUE_TERRACOTTA, hardness: 1.25, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'blocks' }),
  defBlock(B.LECTERN, 'Lectern', { texTop: TEX.LECTERN_TOP, texBottom: TEX.OAK_PLANKS, texSide: TEX.LECTERN_SIDE, solid: true, opaque: false, render: RENDER.LECTERN, hardness: 2.5, tool: 'axe', directional: true, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.GRINDSTONE, 'Grindstone', { texTop: TEX.GRINDSTONE_SIDE, texBottom: TEX.OAK_PLANKS, texSide: TEX.GRINDSTONE_SIDE, hardness: 2.0, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.SMITHING_TABLE, 'Smithing Table', { texTop: TEX.SMITHING_TOP, texBottom: TEX.DARK_OAK_PLANKS, texSide: TEX.SMITHING_SIDE, hardness: 2.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.COMPOSTER, 'Composter', { texTop: TEX.COMPOSTER_TOP, texBottom: TEX.OAK_PLANKS, texSide: TEX.COMPOSTER_SIDE, hardness: 0.6, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.FLETCHING_TABLE, 'Fletching Table', { texTop: TEX.FLETCHING_TOP, texBottom: TEX.BIRCH_PLANKS, texSide: TEX.FLETCHING_SIDE, hardness: 2.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.BARREL, 'Barrel', { texTop: TEX.BARREL_TOP, texBottom: TEX.BARREL_TOP, texSide: TEX.BARREL_SIDE, hardness: 2.5, tool: 'axe', directional: true, interactive: true, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.CARTOGRAPHY_TABLE, 'Cartography Table', { texTop: TEX.CARTOGRAPHY_TOP, texBottom: TEX.DARK_OAK_PLANKS, texSide: TEX.CARTOGRAPHY_SIDE, hardness: 2.5, tool: 'axe', mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.STONECUTTER, 'Stonecutter', { texTop: TEX.STONECUTTER_TOP, texBottom: TEX.SMOOTH_STONE, texSide: TEX.STONECUTTER_SIDE, hardness: 3.5, tool: 'pickaxe', minTier: 1, mat: MAT.STONE, category: 'utility' }),
  defBlock(B.LOOM, 'Loom', { texTop: TEX.LOOM_TOP, texBottom: TEX.OAK_PLANKS, texSide: TEX.LOOM_SIDE, texFront: TEX.LOOM_FRONT, hardness: 2.5, tool: 'axe', directional: true, mat: MAT.WOOD, category: 'utility' }),
  defBlock(B.DARK_OAK_LOG, 'Dark Oak Log', { texTop: TEX.DARK_OAK_LOG_TOP, texSide: TEX.DARK_OAK_LOG_SIDE, texBottom: TEX.DARK_OAK_LOG_TOP, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'nature' }),
  defBlock(B.DARK_OAK_PLANKS, 'Dark Oak Planks', { tex: TEX.DARK_OAK_PLANKS, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.OAK_SLAB, 'Oak Slab', { tex: TEX.OAK_PLANKS, solid: true, opaque: false, render: RENDER.PAD, hardness: 2.0, tool: 'axe', mat: MAT.WOOD, category: 'blocks' }),
  defBlock(B.BEEHIVE, 'Beehive', { texTop: TEX.BEEHIVE_TOP, texBottom: TEX.BEEHIVE_TOP, texSide: TEX.BEEHIVE_SIDE, texFront: TEX.BEEHIVE_FRONT, hardness: 0.6, tool: 'axe', directional: true, mat: MAT.WOOD, category: 'utility' }),
];

for (const b of registerBlocks) {
  BLOCKS[b.id] = b;
}

// Item / Tool / Armor / Potion Definitions
export const ITEMS = {};
function defItem(id, name, opts = {}) {
  ITEMS[id] = {
    id,
    name,
    isBlock: false,
    stackSize: opts.toolType || opts.armorSlot || opts.special === 'scanner' ? 1 : (opts.potionEffect ? 8 : (opts.stackSize ?? 64)),
    toolType: opts.toolType ?? null,
    armorSlot: opts.armorSlot ?? null, // 'helmet' | 'chestplate' | 'leggings' | 'boots'
    armor: opts.armor ?? 0,
    armorTier: opts.armorTier ?? null,
    special: opts.special ?? null,     // 'scanner' | 'excavator' | 'totem' | 'milk_bucket' | ...
    tier: opts.tier ?? 0,
    speed: opts.speed ?? 1.0,
    damage: opts.damage ?? 2,
    maxDurability: opts.durability ?? 0,
    shieldTier: opts.shieldTier ?? 0,
    shieldPower: opts.shieldPower ?? 0,
    baseBlock: opts.baseBlock ?? 0,
    food: opts.food ?? 0,
    saturation: opts.saturation ?? (opts.food ? opts.food * 0.6 : 0),
    eatTime: opts.eatTime ?? 1.6,
    alwaysEdible: opts.alwaysEdible ?? false,
    heal: opts.heal ?? 0,
    fuel: opts.fuel ?? 0,
    plantBlock: opts.plantBlock ?? null,
    placeBlock: opts.placeBlock ?? null,
    bedColorIdx: opts.bedColorIdx ?? null,
    potionEffect: opts.potionEffect ?? null,
    potionDuration: opts.potionDuration ?? 0,
    potionDesc: opts.potionDesc ?? '',
    icon: opts.icon ?? 'gem',
    color: opts.color ?? '#d8dee9',
    accent: opts.accent ?? '#8b5e3c',
    category: opts.category ?? 'materials',
  };
}

defItem(ITEM.STICK, 'Wooden Stick', { icon: 'stick', color: '#a87948', fuel: 0.5 });
defItem(ITEM.COAL, 'Coal', { icon: 'coal', color: '#2b2d34', accent: '#4d5260', fuel: 8 });
defItem(ITEM.CHARCOAL, 'Charcoal', { icon: 'charcoal', color: '#3b332d', accent: '#62564c', fuel: 8 });
defItem(ITEM.RAW_IRON, 'Raw Iron', { icon: 'ore', color: '#c9a68b', accent: '#8e6c54' });
defItem(ITEM.IRON_INGOT, 'Iron Ingot', { icon: 'ingot', color: '#dfe6ee', accent: '#97a3b0' });
defItem(ITEM.RAW_GOLD, 'Raw Gold', { icon: 'ore', color: '#f4c542', accent: '#b87d1a' });
defItem(ITEM.GOLD_INGOT, 'Gold Ingot', { icon: 'ingot', color: '#ffd95a', accent: '#c78c18' });
defItem(ITEM.IRON_NUGGET, 'Iron Nugget', { icon: 'nugget', color: '#cfd8e3', accent: '#7f8b99' });
defItem(ITEM.GOLD_NUGGET, 'Gold Nugget', { icon: 'nugget', color: '#ffd84d', accent: '#b87c16' });
defItem(ITEM.DIAMOND, 'Diamond', { icon: 'diamond', color: '#5ff5f0', accent: '#1eb7cc' });
defItem(ITEM.AMETHYST_SHARD, 'Amethyst Shard', { icon: 'crystal', color: '#d784ff', accent: '#8c44d8' });
defItem(ITEM.REDSTONE, 'Redstone Dust', { icon: 'powder', color: '#f03434', accent: '#991414', placeBlock: B.REDSTONE_WIRE });
defItem(ITEM.LAPIS, 'Lapis Lazuli', { icon: 'gem', color: '#2a5be0', accent: '#16358c' });
defItem(ITEM.EMERALD, 'Emerald', { icon: 'diamond', color: '#39e66f', accent: '#128a3d' });
defItem(ITEM.STRING, 'Cobweb String', { icon: 'string', color: '#e6ebf0', accent: '#aeb8c2' });
defItem(ITEM.BONE, 'Bone', { icon: 'bone', color: '#f2efe6', accent: '#beb8a8' });
defItem(ITEM.APPLE, 'Apple', { icon: 'apple', color: '#df3f3a', accent: '#56a83a', food: 4, saturation: 2.5, heal: 2, category: 'food' });
defItem(ITEM.BREAD, 'Bread', { icon: 'bread', color: '#d99a4e', accent: '#996024', food: 5, saturation: 3.0, heal: 3, category: 'food' });
defItem(ITEM.RAW_MEAT, 'Raw Beef', { icon: 'meat', color: '#d45252', accent: '#f5b8b8', food: 3, saturation: 1.5, heal: 1, category: 'food' });
defItem(ITEM.STEAK, 'Cooked Steak', { icon: 'meat', color: '#8f4722', accent: '#c97642', food: 8, saturation: 6.0, heal: 6, category: 'food' });
defItem(ITEM.RAW_PORKCHOP, 'Raw Porkchop', { icon: 'porkchop', color: '#f28c92', accent: '#ffd8dc', food: 3, saturation: 1.5, heal: 1, category: 'food' });
defItem(ITEM.COOKED_PORKCHOP, 'Cooked Porkchop', { icon: 'porkchop', color: '#c47240', accent: '#f2c18d', food: 8, saturation: 6.0, heal: 6, category: 'food' });
defItem(ITEM.RAW_MUTTON, 'Raw Mutton', { icon: 'meat', color: '#e06b6b', accent: '#f8d0d0', food: 2, saturation: 1.2, heal: 1, category: 'food' });
defItem(ITEM.COOKED_MUTTON, 'Cooked Mutton', { icon: 'meat', color: '#9c542d', accent: '#d68952', food: 6, saturation: 4.5, heal: 4, category: 'food' });
defItem(ITEM.MELON_SLICE, 'Melon Slice', { icon: 'melon', color: '#eb4b55', accent: '#4ba843', food: 2, saturation: 1.0, heal: 1, category: 'food' });
defItem(ITEM.RAW_FISH, 'Raw Cod', { icon: 'fish', color: '#58b7d9', accent: '#c7a47c', food: 2, saturation: 1.0, heal: 1, category: 'food' });
defItem(ITEM.COOKED_FISH, 'Cooked Cod', { icon: 'fish', color: '#c4894d', accent: '#f2c98a', food: 5, saturation: 3.5, heal: 4, category: 'food' });
defItem(ITEM.COOKIE, 'Cookie', { icon: 'cookie', color: '#c88c4b', accent: '#4e2c14', food: 2, saturation: 1.0, heal: 1, category: 'food' });
defItem(ITEM.DRIED_KELP, 'Dried Kelp', { icon: 'kelp', color: '#2e4a2b', accent: '#507846', food: 1, saturation: 0.8, eatTime: 0.8, heal: 0, category: 'food' });
defItem(ITEM.ROTTEN_FLESH, 'Rotten Flesh', { icon: 'rotten_flesh', color: '#6b5e36', accent: '#4b6b2f', food: 4, saturation: 0.5, heal: 0, category: 'food' });
defItem(ITEM.GOLDEN_APPLE, 'Golden Apple', { icon: 'golden_apple', color: '#ffd942', accent: '#f59e0b', food: 4, saturation: 7.0, alwaysEdible: true, heal: 4, category: 'food' });
defItem(ITEM.ENCHANTED_GOLDEN_APPLE, 'Enchanted Golden Apple', { icon: 'enchanted_golden_apple', color: '#ffe566', accent: '#c084fc', food: 4, saturation: 8.0, alwaysEdible: true, heal: 8, category: 'food' });
defItem(ITEM.HONEYCOMB, 'Honeycomb', { icon: 'honeycomb', color: '#f5b82e', accent: '#c97a12', category: 'materials' });
defItem(ITEM.HONEY_BOTTLE, 'Honey Bottle', { icon: 'honey_bottle', special: 'honey_bottle', stackSize: 16, color: '#f5a623', accent: '#ffd966', food: 6, saturation: 2.0, alwaysEdible: true, heal: 2, category: 'food' });
defItem(ITEM.GUNPOWDER, 'Gunpowder', { icon: 'powder', color: '#6b7078', accent: '#3d4147' });
defItem(ITEM.SLIMEBALL, 'Slimeball', { icon: 'slimeball', color: '#6be05a', accent: '#3da330' });
defItem(ITEM.CLAY_BALL, 'Clay Ball', { icon: 'clay_ball', color: '#9ca8ba', accent: '#6d788a' });
defItem(ITEM.BRICK, 'Brick', { icon: 'ingot', color: '#a84d3b', accent: '#753024' });
defItem(ITEM.PAPER, 'Paper', { icon: 'paper', color: '#f4f2ea', accent: '#cbd5e1' });
defItem(ITEM.COMPASS, 'Compass', { icon: 'compass', color: '#cfd8e3', accent: '#ef4444', category: 'tools' });
defItem(ITEM.PRISMARINE_SHARD, 'Prismarine Shard', { icon: 'prismarine_shard', color: '#53b8a6', accent: '#2c756c' });
defItem(ITEM.PRISMARINE_CRYSTALS, 'Prismarine Crystals', { icon: 'prismarine_crystals', color: '#a8f5e8', accent: '#4ecdc4' });
defItem(ITEM.ORE_SCANNER, 'Ore Sonar Detector', { icon: 'scanner', special: 'scanner', color: '#4de8f5', accent: '#e8b85c', durability: 40, category: 'tools' });
defItem(ITEM.EXCAVATOR_CHARGE, 'Quarry Mining Charge', { icon: 'charge', special: 'excavator', color: '#ff8a2b', accent: '#d6362b', stackSize: 16, category: 'tools' });

// Village Crops, Foods & Crafting Materials
defItem(ITEM.WHEAT, 'Golden Wheat', { icon: 'wheat', color: '#ebd064', accent: '#a88428', plantBlock: B.CROP_WHEAT, category: 'food' });
defItem(ITEM.CARROT, 'Carrot', { icon: 'carrot', color: '#f57c24', accent: '#46a83a', food: 3, saturation: 2.5, heal: 2, plantBlock: B.CROP_CARROT, category: 'food' });
defItem(ITEM.POTATO, 'Potato', { icon: 'potato', color: '#d9b468', accent: '#8c6932', food: 1, saturation: 0.8, heal: 1, plantBlock: B.CROP_POTATO, category: 'food' });
defItem(ITEM.BAKED_POTATO, 'Baked Potato', { icon: 'potato', color: '#c48636', accent: '#f5d98a', food: 5, saturation: 3.5, heal: 4, category: 'food' });
defItem(ITEM.BEETROOT, 'Beetroot', { icon: 'beetroot', color: '#b82542', accent: '#4c9e38', food: 1, saturation: 1.0, heal: 1, plantBlock: B.CROP_BEETROOT, category: 'food' });
defItem(ITEM.RICE, 'Harvest Rice', { icon: 'rice', color: '#f5f2e6', accent: '#8cb852', food: 2, saturation: 1.0, heal: 1, plantBlock: B.CROP_RICE, category: 'food' });
defItem(ITEM.RICE_BOWL, 'Steamed Rice Bowl', { icon: 'bowl', color: '#f7f5ee', accent: '#945b2c', food: 7, saturation: 4.5, heal: 5, category: 'food' });
defItem(ITEM.BEETROOT_SOUP, 'Beetroot Stew', { icon: 'bowl', color: '#c92e4b', accent: '#8a5228', food: 6, saturation: 4.0, heal: 5, category: 'food' });
defItem(ITEM.GOLDEN_CARROT, 'Golden Carrot', { icon: 'carrot', color: '#ffd942', accent: '#c98817', food: 6, saturation: 7.0, heal: 5, category: 'alchemy' });
defItem(ITEM.SUGAR, 'Cane Sugar', { icon: 'powder', color: '#f5f7fa', accent: '#c8d2de', category: 'alchemy' });
defItem(ITEM.LEATHER, 'Cured Leather', { icon: 'leather', color: '#a86438', accent: '#6e3d1e', category: 'materials' });

// Witch Biome & Alchemy Brewing Ingredients
defItem(ITEM.GLASS_BOTTLE, 'Water Vial', { icon: 'bottle', color: '#6fd8f5', accent: '#cceef8', category: 'alchemy' });
defItem(ITEM.SPIDER_EYE, 'Spider Eye', { icon: 'eye', color: '#8f1d32', accent: '#46b84a', category: 'alchemy' });
defItem(ITEM.FERMENTED_EYE, 'Fermented Spider Eye', { icon: 'eye', color: '#5c2142', accent: '#a8346b', category: 'alchemy' });
defItem(ITEM.SWAMP_WART_ITEM, 'Witch Wart', { icon: 'wart', color: '#c42b62', accent: '#6b143b', category: 'alchemy' });
defItem(ITEM.GLOW_DUST, 'Glowstone Dust', { icon: 'powder', color: '#ffe56b', accent: '#d99824', category: 'alchemy' });
defItem(ITEM.MAGMA_EMBER, 'Blazing Ember', { icon: 'ember', color: '#ff7b24', accent: '#ffe169', category: 'alchemy' });
defItem(ITEM.GLISTERING_MELON, 'Glistening Melon', { icon: 'melon', color: '#ff5268', accent: '#ffd644', category: 'alchemy' });

// Brewed Potions (All drinkable via RMB / USE with real gameplay + visual effects!)
defItem(ITEM.POTION_HASTE, 'Potion of Haste', {
  icon: 'potion', color: '#ffd84a', accent: '#f59e0b', category: 'potions',
  potionEffect: 'haste', potionDuration: 180, potionDesc: '+65% Mining & Swing Speed (3:00)',
});
defItem(ITEM.POTION_SPEED, 'Potion of Swiftness', {
  icon: 'potion', color: '#5ce1ff', accent: '#2563eb', category: 'potions',
  potionEffect: 'speed', potionDuration: 180, potionDesc: '+42% Sprint & Move Speed (3:00)',
});
defItem(ITEM.POTION_INVIS, 'Potion of Invisibility', {
  icon: 'potion', color: '#cbd5e1', accent: '#94a3b8', category: 'potions',
  potionEffect: 'invisibility', potionDuration: 180, potionDesc: 'Ghostly Stealth — Mobs Ignore You (3:00)',
});
defItem(ITEM.POTION_NIGHT_VISION, 'Potion of Night Vision', {
  icon: 'potion', color: '#6b7aff', accent: '#22d3ee', category: 'potions',
  potionEffect: 'night_vision', potionDuration: 240, potionDesc: 'Crystal-Bright Cave & Night Vision (4:00)',
});
defItem(ITEM.POTION_HEAL, 'Potion of Healing', {
  icon: 'potion', color: '#ff4757', accent: '#ff8a95', category: 'potions',
  potionEffect: 'healing', potionDuration: 1, potionDesc: 'Instantly Restores +10 HP',
});
defItem(ITEM.POTION_REGEN, 'Potion of Regeneration', {
  icon: 'potion', color: '#f472b6', accent: '#db2777', category: 'potions',
  potionEffect: 'regeneration', potionDuration: 60, potionDesc: 'Continuous Health Regeneration (1:00)',
});
defItem(ITEM.POTION_JUMP, 'Potion of Leaping', {
  icon: 'potion', color: '#4ade80', accent: '#16a34a', category: 'potions',
  potionEffect: 'jump', potionDuration: 180, potionDesc: 'High Leap & Reduced Fall Damage (3:00)',
});
defItem(ITEM.POTION_WATER_BREATH, 'Potion of Water Breathing', {
  icon: 'potion', color: '#38bdf8', accent: '#0284c7', category: 'potions',
  potionEffect: 'water_breathing', potionDuration: 240, potionDesc: 'Infinite Underwater Oxygen (4:00)',
});

// ============================================================================
// CENTRAL MUTABLE BALANCE CONFIG (Tunable live via isolated Dev tab & exportable!)
// ============================================================================
export const DEFAULT_BALANCE_CONFIG = {
  durabilityMultiplier: 1.0,
  weaponDamageMultiplier: 1.0,
  armorMitigationScale: 1.0,
  armorDefDRPerPoint: 0.015,  // 1.5% base DR per defense point (30 DEF Emerald = 45% DR; 50 DEF future cap = 75% DR)
  maxArmorDR: 0.75,           // Max base DR from 50/50 future endgame armor (before Protection)
  maxTotalDR: 0.85,           // Hard DR cap with Protection enchantments (never invincible!)
  protectionPerLevel: 0.0125, // +1.25% additive DR per Protection EPF (+20% at Prot IV x4 = EPF 16)
  armorMaxPoints: MAX_ARMOR_POINTS,
  cactusDamage: 2.0,
  cactusCooldown: 0.6,
  hazardDamageMultiplier: 1.0,
  bowFullDrawTime: 0.9,       // Full bow charge duration in seconds
  bowMinDrawTime: 0.15,       // Quick clicks below 0.15s cancel cleanly without firing
  bowDrawMoveSpeedMult: 0.55, // Movement slowdown multiplier while actively drawing a bow
  bowCritBonus: 0.25,         // +25% critical hit bonus at full draw (>= 0.95 charge)
  godMode: false,
  infiniteDurability: false,
  showFloatingDamage: false,
  // Authentic MC piece defense hierarchy (Chest > Legs > Helm >= Boots) & 11:16:15:13 durability ratio
  // Emerald capped at 30/50 DEF leaving 31-50 DEF for future endgame tiers
  armorTiers: {
    leather: { totalDef: 10, slots: [2, 4, 3, 1],  toughnessPerPiece: 0.00, dur: [22, 32, 30, 26] },
    gold:    { totalDef: 15, slots: [3, 6, 4, 2],  toughnessPerPiece: 0.25, dur: [28, 40, 38, 32] },
    iron:    { totalDef: 20, slots: [3, 8, 6, 3],  toughnessPerPiece: 0.50, dur: [44, 64, 60, 52] },
    diamond: { totalDef: 25, slots: [4, 10, 7, 4], toughnessPerPiece: 1.00, dur: [72, 104, 98, 84] },
    emerald: { totalDef: 30, slots: [5, 12, 8, 5], toughnessPerPiece: 1.50, dur: [110, 160, 150, 130] },
  },
  // Tighter progression (Pick 1.2x > Sword 1.1x > Axe 1.0x > Shovel 0.9x > Hoe 0.8x) [Pick, Axe, Shovel, Sword, Hoe]
  toolTiers: {
    wood:    { speed: 2.5, dur: [12, 10, 9, 11, 8],       dmg: [2.5, 3.5, 2.0, 4.0, 1.5] },
    stone:   { speed: 3.8, dur: [24, 20, 18, 22, 16],     dmg: [3.0, 4.5, 2.5, 5.0, 2.0] },
    gold:    { speed: 9.5, dur: [10, 8, 7, 9, 6],         dmg: [2.5, 4.0, 2.0, 4.5, 1.5] },
    iron:    { speed: 5.2, dur: [36, 30, 27, 33, 24],     dmg: [3.5, 5.5, 3.0, 6.0, 2.0] },
    diamond: { speed: 6.8, dur: [60, 50, 45, 55, 40],     dmg: [4.5, 6.5, 3.5, 7.0, 2.5] },
    emerald: { speed: 8.2, dur: [120, 100, 90, 110, 80],  dmg: [5.0, 7.5, 4.0, 8.0, 3.0] },
  },
  shieldTiers: {
    wood:    { dur: 25,  power: 5,  baseBlock: 0.70 },
    iron:    { dur: 50,  power: 7,  baseBlock: 0.80 },
    diamond: { dur: 80,  power: 9,  baseBlock: 0.88 },
    emerald: { dur: 130, power: 11, baseBlock: 0.95 },
  },
  utilityTiers: {
    bow:           { dur: 45, dmg: 6.0 },
    crossbow:      { dur: 65, dmg: 7.5 },
    shears:        { dur: 35 },
    flintAndSteel: { dur: 20 },
    oreScanner:    { dur: 40 },
    trident:       { dur: 250, dmg: 9.0 },
    fishingRod:    { dur: 64 },
  },
};

export const BALANCE_CONFIG = JSON.parse(JSON.stringify(DEFAULT_BALANCE_CONFIG));

export function resetBalanceConfig() {
  const fresh = JSON.parse(JSON.stringify(DEFAULT_BALANCE_CONFIG));
  Object.assign(BALANCE_CONFIG, fresh);
}

export function getEffectiveMaxDurability(defOrId) {
  const def = typeof defOrId === 'object' ? defOrId : ITEMS[defOrId];
  if (!def || !def.maxDurability) return 0;
  return Math.max(1, Math.round(def.maxDurability * Math.max(0.1, BALANCE_CONFIG.durabilityMultiplier || 1.0)));
}

export function getItemEffectiveDamage(defOrId) {
  const def = typeof defOrId === 'object' ? defOrId : ITEMS[defOrId];
  const base = def?.damage ?? 2;
  return Math.round(base * Math.max(0.1, BALANCE_CONFIG.weaponDamageMultiplier || 1.0) * 10) / 10;
}

// Update Ore Scanner durability to match balanced progression
ITEMS[ITEM.ORE_SCANNER].maxDurability = DEFAULT_BALANCE_CONFIG.utilityTiers.oreScanner.dur;

// Combat, Utility, Ranged Weapons, Shield & Enchanting Items
defItem(ITEM.FLINT, 'Flint', { icon: 'flint', color: '#4c525e', accent: '#232730', category: 'materials' });
defItem(ITEM.FLINT_AND_STEEL, 'Flint and Steel', {
  toolType: 'flint_steel', special: 'flint_steel', durability: DEFAULT_BALANCE_CONFIG.utilityTiers.flintAndSteel.dur,
  icon: 'flint_steel', color: '#dfe6ee', accent: '#ff8a2b', category: 'tools',
});
defItem(ITEM.SHEARS, 'Iron Shears', {
  toolType: 'shears', tier: 3, speed: 6.0, durability: DEFAULT_BALANCE_CONFIG.utilityTiers.shears.dur,
  icon: 'shears', color: '#d8e2ec', accent: '#6d472b', category: 'tools',
});
defItem(ITEM.BOW, 'Recurve Bow', {
  toolType: 'bow', durability: DEFAULT_BALANCE_CONFIG.utilityTiers.bow.dur, damage: DEFAULT_BALANCE_CONFIG.utilityTiers.bow.dmg,
  icon: 'bow', color: '#9c6838', accent: '#eef2f6', fuel: 1.5, category: 'tools',
});
defItem(ITEM.CROSSBOW, 'Heavy Crossbow', {
  toolType: 'crossbow', durability: DEFAULT_BALANCE_CONFIG.utilityTiers.crossbow.dur, damage: DEFAULT_BALANCE_CONFIG.utilityTiers.crossbow.dmg,
  icon: 'crossbow', color: '#8a582e', accent: '#cfd8e3', fuel: 1.5, category: 'tools',
});
defItem(ITEM.TRIDENT, 'Trident', {
  toolType: 'trident', special: 'trident', durability: DEFAULT_BALANCE_CONFIG.utilityTiers.trident.dur, damage: DEFAULT_BALANCE_CONFIG.utilityTiers.trident.dmg,
  icon: 'trident', color: '#47c9b8', accent: '#1e6e68', category: 'tools',
});
defItem(ITEM.FISHING_ROD, 'Fishing Rod', {
  toolType: 'fishing_rod', special: 'fishing_rod', durability: DEFAULT_BALANCE_CONFIG.utilityTiers.fishingRod.dur,
  icon: 'fishing_rod', color: '#9c6838', accent: '#e2e8f0', fuel: 1.5, category: 'tools',
});
defItem(ITEM.TOTEM_OF_UNDYING, 'Totem of Undying', {
  special: 'totem', stackSize: 1, icon: 'totem', color: '#ffd942', accent: '#22c55e', category: 'tools',
});
defItem(ITEM.ARROW, 'Arrow', { icon: 'arrow', color: '#c48d52', accent: '#e4ebf2', category: 'tools' });
defItem(ITEM.WOOD_SHIELD, 'Wood Shield', {
  toolType: 'shield', special: 'shield', durability: DEFAULT_BALANCE_CONFIG.shieldTiers.wood.dur, shieldTier: 1,
  shieldPower: DEFAULT_BALANCE_CONFIG.shieldTiers.wood.power, baseBlock: DEFAULT_BALANCE_CONFIG.shieldTiers.wood.baseBlock,
  icon: 'shield', color: '#a37140', accent: '#6b4522', category: 'armor',
});
defItem(ITEM.SHIELD, 'Iron Shield', {
  toolType: 'shield', special: 'shield', durability: DEFAULT_BALANCE_CONFIG.shieldTiers.iron.dur, shieldTier: 2,
  shieldPower: DEFAULT_BALANCE_CONFIG.shieldTiers.iron.power, baseBlock: DEFAULT_BALANCE_CONFIG.shieldTiers.iron.baseBlock,
  icon: 'shield', color: '#b5844e', accent: '#cfd8e6', category: 'armor',
});
defItem(ITEM.DIAMOND_SHIELD, 'Diamond Shield', {
  toolType: 'shield', special: 'shield', durability: DEFAULT_BALANCE_CONFIG.shieldTiers.diamond.dur, shieldTier: 3,
  shieldPower: DEFAULT_BALANCE_CONFIG.shieldTiers.diamond.power, baseBlock: DEFAULT_BALANCE_CONFIG.shieldTiers.diamond.baseBlock,
  icon: 'shield', color: '#2b5166', accent: '#4af0ec', category: 'armor',
});
defItem(ITEM.EMERALD_SHIELD, 'Emerald Shield', {
  toolType: 'shield', special: 'shield', durability: DEFAULT_BALANCE_CONFIG.shieldTiers.emerald.dur, shieldTier: 4,
  shieldPower: DEFAULT_BALANCE_CONFIG.shieldTiers.emerald.power, baseBlock: DEFAULT_BALANCE_CONFIG.shieldTiers.emerald.baseBlock,
  icon: 'shield', color: '#1b4f32', accent: '#22e068', category: 'armor',
});
export function isShieldItem(id) {
  return Boolean(ITEMS[id] && ITEMS[id].toolType === 'shield');
}
defItem(ITEM.FEATHER, 'Feather', { icon: 'feather', color: '#f4f7fa', accent: '#b8c4d4', category: 'materials' });
defItem(ITEM.BOOK, 'Leather Book', { icon: 'book', color: '#9c5a32', accent: '#f2e8d0', category: 'materials' });
defItem(ITEM.XP_BOTTLE, "Bottle o' Enchanting", {
  icon: 'xp_bottle', special: 'xp_bottle', color: '#84ff3b', accent: '#e8ff6b', stackSize: 64, category: 'alchemy',
});
defItem(ITEM.MELON_SEEDS, 'Melon Seeds', {
  icon: 'seeds', color: '#4e3b24', accent: '#75a843', plantBlock: B.MELON_STEM, category: 'food',
});
defItem(ITEM.ENCHANTED_BOOK, 'Enchanted Book', {
  icon: 'enchanted_book', stackSize: 1, color: '#a855f7', accent: '#ffd859', category: 'alchemy',
});
defItem(ITEM.BUCKET, 'Iron Bucket', {
  icon: 'bucket', special: 'bucket', stackSize: 16, color: '#d5dde7', accent: '#7c8898', category: 'tools',
});
defItem(ITEM.WATER_BUCKET, 'Water Bucket', {
  icon: 'water_bucket', special: 'water_bucket', stackSize: 1, color: '#38bdf8', accent: '#d5dde7', category: 'tools',
});
defItem(ITEM.LAVA_BUCKET, 'Lava Bucket', {
  icon: 'lava_bucket', special: 'lava_bucket', stackSize: 1, fuel: 100, color: '#ff6a1a', accent: '#d5dde7', category: 'tools',
});
defItem(ITEM.MILK_BUCKET, 'Milk Bucket', {
  icon: 'milk_bucket', special: 'milk_bucket', stackSize: 1, alwaysEdible: true, eatTime: 1.6, color: '#f8fafc', accent: '#d5dde7', category: 'food',
});
defItem(ITEM.SADDLE, 'Leather Saddle', {
  icon: 'saddle', special: 'saddle', stackSize: 1, color: '#8f4f24', accent: '#e0b85c', category: 'tools',
});
defItem(ITEM.BOAT, 'Wooden Boat', {
  icon: 'boat', special: 'boat', stackSize: 1, color: '#b5844e', accent: '#7a5229', category: 'tools',
});
defItem(ITEM.BOAT_CHEST, 'Boat with Chest', {
  icon: 'boat_chest', special: 'boat_chest', stackSize: 1, color: '#b5844e', accent: '#c9933b', category: 'tools',
});
// Unified Colored Bed Items (Red Bed is B.BED_FOOT = colorIdx 0; White/Pink/Blue/Yellow/Green/Black are 1..6)
defItem(ITEM.BED_WHITE,  'White Bed',  { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 1, stackSize: 1, color: '#e8ecf2', accent: '#f8fafc', category: 'utility' });
defItem(ITEM.BED_PINK,   'Pink Bed',   { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 2, stackSize: 1, color: '#e879a8', accent: '#f4a2c4', category: 'utility' });
defItem(ITEM.BED_BLUE,   'Blue Bed',   { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 3, stackSize: 1, color: '#2b5cc8', accent: '#4678e5', category: 'utility' });
defItem(ITEM.BED_YELLOW, 'Yellow Bed', { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 4, stackSize: 1, color: '#e5b822', accent: '#f7d44c', category: 'utility' });
defItem(ITEM.BED_GREEN,  'Green Bed',  { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 5, stackSize: 1, color: '#3b8c32', accent: '#52ad47', category: 'utility' });
defItem(ITEM.BED_BLACK,  'Black Bed',  { icon: 'bed', placeBlock: B.BED_FOOT, bedColorIdx: 6, stackSize: 1, color: '#2b2e38', accent: '#424754', category: 'utility' });

// Rebalanced 6-Tier Tools & Weapons (Pickaxe, Axe, Shovel, Sword, Hoe)
const toolTiers = [
  { prefix: 'Wood', key: 'wood', ids: [ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SWORD, ITEM.WOOD_HOE], tier: 1, color: '#b5844e', accent: '#7a5229' },
  { prefix: 'Stone', key: 'stone', ids: [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_SWORD, ITEM.STONE_HOE], tier: 2, color: '#9aa0a8', accent: '#62676f' },
  { prefix: 'Gold', key: 'gold', ids: [ITEM.GOLD_PICKAXE, ITEM.GOLD_AXE, ITEM.GOLD_SHOVEL, ITEM.GOLD_SWORD, ITEM.GOLD_HOE], tier: 1, color: '#ffd954', accent: '#c98817' },
  { prefix: 'Iron', key: 'iron', ids: [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_SWORD, ITEM.IRON_HOE], tier: 3, color: '#e4ebf2', accent: '#8d99a6' },
  { prefix: 'Diamond', key: 'diamond', ids: [ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SWORD, ITEM.DIAMOND_HOE], tier: 4, color: '#5ff5f0', accent: '#1ba3b8' },
  { prefix: 'Emerald', key: 'emerald', ids: [ITEM.EMERALD_PICKAXE, ITEM.EMERALD_AXE, ITEM.EMERALD_SHOVEL, ITEM.EMERALD_SWORD, ITEM.EMERALD_HOE], tier: 5, color: '#39f279', accent: '#0f9442' },
];
const toolKinds = ['pickaxe', 'axe', 'shovel', 'sword', 'hoe'];
const toolLabels = ['Pickaxe', 'Axe', 'Shovel', 'Sword', 'Hoe'];

for (const t of toolTiers) {
  const cfg = DEFAULT_BALANCE_CONFIG.toolTiers[t.key];
  for (let i = 0; i < 5; i++) {
    defItem(t.ids[i], `${t.prefix} ${toolLabels[i]}`, {
      toolType: toolKinds[i],
      tier: t.tier,
      speed: cfg.speed,
      damage: cfg.dmg[i],
      durability: cfg.dur[i],
      icon: toolKinds[i],
      color: t.color,
      accent: t.accent,
      category: 'tools',
    });
  }
}

// Proportional 5-Tier Armor Sets on 0..50 Scale (10/15/20/25/30 DEF leaving 31-50 for future tiers; MC 11:16:15:13 durability ratio!)
const armorTiers = [
  { prefix: 'Leather', tierKey: 'leather', ids: [ITEM.LEATHER_HELMET, ITEM.LEATHER_CHESTPLATE, ITEM.LEATHER_LEGGINGS, ITEM.LEATHER_BOOTS], color: '#a86438', accent: '#6b3b1c' },
  { prefix: 'Gold', tierKey: 'gold', ids: [ITEM.GOLD_HELMET, ITEM.GOLD_CHESTPLATE, ITEM.GOLD_LEGGINGS, ITEM.GOLD_BOOTS], color: '#ffd954', accent: '#c98817' },
  { prefix: 'Iron', tierKey: 'iron', ids: [ITEM.IRON_HELMET, ITEM.IRON_CHESTPLATE, ITEM.IRON_LEGGINGS, ITEM.IRON_BOOTS], color: '#e2e8f0', accent: '#8e9aa8' },
  { prefix: 'Diamond', tierKey: 'diamond', ids: [ITEM.DIAMOND_HELMET, ITEM.DIAMOND_CHESTPLATE, ITEM.DIAMOND_LEGGINGS, ITEM.DIAMOND_BOOTS], color: '#5ff5f0', accent: '#1ba3b8' },
  { prefix: 'Emerald', tierKey: 'emerald', ids: [ITEM.EMERALD_HELMET, ITEM.EMERALD_CHESTPLATE, ITEM.EMERALD_LEGGINGS, ITEM.EMERALD_BOOTS], color: '#18c958', accent: '#096e2f' },
];
const armorSlots = ['helmet', 'chestplate', 'leggings', 'boots'];
const armorLabels = ['Helmet', 'Chestplate', 'Leggings', 'Boots'];

for (const at of armorTiers) {
  const cfg = DEFAULT_BALANCE_CONFIG.armorTiers[at.tierKey];
  for (let i = 0; i < 4; i++) {
    defItem(at.ids[i], `${at.prefix} ${armorLabels[i]}`, {
      armorSlot: armorSlots[i],
      armor: cfg.slots[i],
      armorTier: at.tierKey,
      durability: cfg.dur[i],
      icon: armorSlots[i],
      color: at.color,
      accent: at.accent,
      category: 'armor',
    });
  }
}

// ============================================================================
// COMPLETE 35-ENCHANTMENT REGISTRY (13 Existing IDs Preserved + 22 New Added)
// 7 Mutual Exclusion Groups Enforced Across Table, Anvil, Loot, Trades & Fishing
// ============================================================================
const ALL_DURABLE_ANVIL = [
  'pickaxe', 'axe', 'shovel', 'hoe', 'sword', 'bow', 'crossbow',
  'shield', 'trident', 'fishing_rod', 'shears', 'flint_steel',
  'helmet', 'chestplate', 'leggings', 'boots',
];
const ALL_DURABLE_TABLE = [
  'pickaxe', 'axe', 'shovel', 'hoe', 'sword', 'bow', 'crossbow',
  'trident', 'fishing_rod',
  'helmet', 'chestplate', 'leggings', 'boots',
];
const EQUIP_KIND_LABELS = {
  pickaxe: 'Pickaxes', axe: 'Axes', shovel: 'Shovels', hoe: 'Hoes',
  sword: 'Swords', bow: 'Bows', crossbow: 'Crossbows', shield: 'Shields',
  trident: 'Tridents', fishing_rod: 'Fishing Rods', shears: 'Iron Shears',
  flint_steel: 'Flint and Steel', helmet: 'Helmets', chestplate: 'Chestplates',
  leggings: 'Leggings', boots: 'Boots',
};

export const ENCHANTS = {
  // ---- 13 EXISTING ENCHANTMENTS (IDs & hooks preserved in place) ----
  unbreaking: {
    id: 'unbreaking', name: 'Unbreaking', maxLevel: 3, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ALL_DURABLE_TABLE,
    appliesTo: ALL_DURABLE_ANVIL,
    conflicts: [],
    desc: 'Chance to avoid losing durability (100/(L+1)% items, 60+40/(L+1)% armor).',
  },
  mending: {
    id: 'mending', name: 'Mending', maxLevel: 1, baseCost: 4, weight: 2, treasureOnly: true,
    tableItems: [],
    appliesTo: ALL_DURABLE_ANVIL,
    conflicts: ['infinity'],
    desc: 'Treasure: 1 XP collected repairs 2 durability while held or worn (conflicts with Infinity).',
  },
  efficiency: {
    id: 'efficiency', name: 'Efficiency', maxLevel: 5, baseCost: 1, weight: 10, treasureOnly: false,
    tableItems: ['pickaxe', 'axe', 'shovel', 'hoe'],
    appliesTo: ['pickaxe', 'axe', 'shovel', 'hoe', 'shears'],
    conflicts: [],
    desc: 'Adds +(L²+1) mining speed on matching tools and Iron Shears (Anvil).',
  },
  fortune: {
    id: 'fortune', name: 'Fortune', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['pickaxe', 'axe', 'shovel', 'hoe'],
    appliesTo: ['pickaxe', 'axe', 'shovel', 'hoe'],
    conflicts: ['silk_touch'],
    desc: 'Increases ore and crop harvest drops (conflicts with Silk Touch).',
  },
  silk_touch: {
    id: 'silk_touch', name: 'Silk Touch', maxLevel: 1, baseCost: 8, weight: 1, treasureOnly: false,
    tableItems: ['pickaxe', 'axe', 'shovel', 'hoe'],
    appliesTo: ['pickaxe', 'axe', 'shovel', 'hoe'],
    conflicts: ['fortune'],
    desc: 'Drops mined blocks intact: Stone, Glass, Ores, Grass, Ice, Sea Lantern, Campfire (conflicts with Fortune).',
  },
  sharpness: {
    id: 'sharpness', name: 'Sharpness', maxLevel: 5, baseCost: 1, weight: 10, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword', 'axe'],
    conflicts: ['smite', 'bane_of_arthropods'],
    desc: 'Increases melee damage by +(0.5×L + 0.5) against all foes.',
  },
  looting: {
    id: 'looting', name: 'Looting', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword'],
    conflicts: [],
    desc: '+L max common mob drops and +1%×L rare drop odds (incl. Drowned Tridents).',
  },
  protection: {
    id: 'protection', name: 'Protection', maxLevel: 4, baseCost: 1, weight: 10, treasureOnly: false,
    tableItems: ['helmet', 'chestplate', 'leggings', 'boots'],
    appliesTo: ['helmet', 'chestplate', 'leggings', 'boots'],
    conflicts: ['fire_protection', 'blast_protection', 'projectile_protection'],
    desc: 'EPF +1/L damage reduction against all sources (conflicts with specialized Protections).',
  },
  feather_falling: {
    id: 'feather_falling', name: 'Feather Falling', maxLevel: 4, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['boots'],
    appliesTo: ['boots'],
    conflicts: [],
    desc: 'EPF +3/L fall damage reduction on Boots (stacks alongside Protection).',
  },
  power: {
    id: 'power', name: 'Power', maxLevel: 5, baseCost: 1, weight: 10, treasureOnly: false,
    tableItems: ['bow'],
    appliesTo: ['bow'],
    conflicts: [],
    desc: 'Increases Bow arrow damage by +(25%×(L+1)).',
  },
  quick_charge: {
    id: 'quick_charge', name: 'Quick Charge', maxLevel: 3, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['crossbow'],
    appliesTo: ['crossbow'],
    conflicts: [],
    desc: 'Reduces Crossbow charge time by 0.25s per level (1.25s -> 0.50s).',
  },
  multishot: {
    id: 'multishot', name: 'Multishot', maxLevel: 1, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['crossbow'],
    appliesTo: ['crossbow'],
    conflicts: ['piercing'],
    desc: 'Fires 3 bolts in a spread using 1 arrow (conflicts with Piercing).',
  },
  piercing: {
    id: 'piercing', name: 'Piercing', maxLevel: 4, baseCost: 1, weight: 10, treasureOnly: false,
    tableItems: ['crossbow'],
    appliesTo: ['crossbow'],
    conflicts: ['multishot'],
    desc: 'Bolts pierce L+1 targets, bypass shields, and are retrievable (conflicts with Multishot).',
  },

  // ---- 22 NEW ENCHANTMENTS ----
  smite: {
    id: 'smite', name: 'Smite', maxLevel: 5, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword', 'axe'],
    conflicts: ['sharpness', 'bane_of_arthropods'],
    desc: 'Deals +(2.5×L) bonus damage to undead (Zombies, Drowned, Skeletons, Zombie Villagers).',
  },
  bane_of_arthropods: {
    id: 'bane_of_arthropods', name: 'Bane of Arthropods', maxLevel: 5, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword', 'axe'],
    conflicts: ['sharpness', 'smite'],
    desc: 'Deals +(2.5×L) bonus damage to Spiders & Cave Spiders and inflicts Slowness IV.',
  },
  fire_aspect: {
    id: 'fire_aspect', name: 'Fire Aspect', maxLevel: 2, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword'],
    conflicts: [],
    desc: 'Ignites struck enemies for 4×L seconds (drops cooked meat on burn death).',
  },
  knockback: {
    id: 'knockback', name: 'Knockback', maxLevel: 2, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword'],
    conflicts: [],
    desc: 'Increases melee knockback (+3 / +6 blocks).',
  },
  sweeping_edge: {
    id: 'sweeping_edge', name: 'Sweeping Edge', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['sword'],
    appliesTo: ['sword'],
    conflicts: [],
    desc: 'Nearby sweep cleave deals 50% / 67% / 75% of main hit damage.',
  },
  fire_protection: {
    id: 'fire_protection', name: 'Fire Protection', maxLevel: 4, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['helmet', 'chestplate', 'leggings', 'boots'],
    appliesTo: ['helmet', 'chestplate', 'leggings', 'boots'],
    conflicts: ['protection', 'blast_protection', 'projectile_protection'],
    desc: 'EPF +2/L vs fire & lava and -15%×L burn time.',
  },
  blast_protection: {
    id: 'blast_protection', name: 'Blast Protection', maxLevel: 4, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['helmet', 'chestplate', 'leggings', 'boots'],
    appliesTo: ['helmet', 'chestplate', 'leggings', 'boots'],
    conflicts: ['protection', 'fire_protection', 'projectile_protection'],
    desc: 'EPF +2/L vs explosions and -15%×L blast knockback.',
  },
  projectile_protection: {
    id: 'projectile_protection', name: 'Projectile Protection', maxLevel: 4, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['helmet', 'chestplate', 'leggings', 'boots'],
    appliesTo: ['helmet', 'chestplate', 'leggings', 'boots'],
    conflicts: ['protection', 'fire_protection', 'blast_protection'],
    desc: 'EPF +2/L vs arrows, tridents, and projectiles.',
  },
  thorns: {
    id: 'thorns', name: 'Thorns', maxLevel: 3, baseCost: 8, weight: 1, treasureOnly: false,
    tableItems: ['chestplate'],
    appliesTo: ['helmet', 'chestplate', 'leggings', 'boots'],
    conflicts: [],
    desc: '15%×L chance on hit to reflect 1–4 damage back to the attacker.',
  },
  frost_walker: {
    id: 'frost_walker', name: 'Frost Walker', maxLevel: 2, baseCost: 4, weight: 2, treasureOnly: true,
    tableItems: [],
    appliesTo: ['boots'],
    conflicts: ['depth_strider'],
    desc: 'Treasure: Freezes water within radius 2+L into decaying Frosted Ice & negates Campfire/Magma burn.',
  },
  depth_strider: {
    id: 'depth_strider', name: 'Depth Strider', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['boots'],
    appliesTo: ['boots'],
    conflicts: ['frost_walker'],
    desc: 'Increases underwater movement speed up to full land speed (conflicts with Frost Walker).',
  },
  respiration: {
    id: 'respiration', name: 'Respiration', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['helmet'],
    appliesTo: ['helmet'],
    conflicts: [],
    desc: 'Adds +15s×L underwater oxygen, slower drown ticks, and clearer underwater visibility.',
  },
  aqua_affinity: {
    id: 'aqua_affinity', name: 'Aqua Affinity', maxLevel: 1, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['helmet'],
    appliesTo: ['helmet'],
    conflicts: [],
    desc: 'Removes the underwater block mining speed penalty.',
  },
  punch: {
    id: 'punch', name: 'Punch', maxLevel: 2, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['bow'],
    appliesTo: ['bow'],
    conflicts: [],
    desc: 'Increases Bow arrow knockback (~3×L blocks).',
  },
  flame: {
    id: 'flame', name: 'Flame', maxLevel: 1, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['bow'],
    appliesTo: ['bow'],
    conflicts: [],
    desc: 'Arrows ignite targets for 5s and light TNT & Campfires.',
  },
  infinity: {
    id: 'infinity', name: 'Infinity', maxLevel: 1, baseCost: 8, weight: 1, treasureOnly: false,
    tableItems: ['bow'],
    appliesTo: ['bow'],
    conflicts: ['mending'],
    desc: 'Firing consumes no arrows while >=1 arrow is in inventory (conflicts with Mending).',
  },
  impaling: {
    id: 'impaling', name: 'Impaling', maxLevel: 5, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['trident'],
    appliesTo: ['trident'],
    conflicts: [],
    desc: 'Deals +(2.5×L) bonus Trident melee & thrown damage to aquatic mobs or targets in water/rain.',
  },
  loyalty: {
    id: 'loyalty', name: 'Loyalty', maxLevel: 3, baseCost: 2, weight: 5, treasureOnly: false,
    tableItems: ['trident'],
    appliesTo: ['trident'],
    conflicts: ['riptide'],
    desc: 'Thrown Trident smoothly flies back to the player after impact (compatible with Channeling).',
  },
  riptide: {
    id: 'riptide', name: 'Riptide', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['trident'],
    appliesTo: ['trident'],
    conflicts: ['loyalty', 'channeling'],
    desc: 'In water or rain, propels player in a spinning lunge (~9/15/21 blocks; conflicts with Loyalty & Channeling).',
  },
  channeling: {
    id: 'channeling', name: 'Channeling', maxLevel: 1, baseCost: 8, weight: 1, treasureOnly: false,
    tableItems: ['trident'],
    appliesTo: ['trident'],
    conflicts: ['riptide'],
    desc: 'During a thunderstorm, thrown Trident summons a lightning bolt on hit (compatible with Loyalty).',
  },
  luck_of_the_sea: {
    id: 'luck_of_the_sea', name: 'Luck of the Sea', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['fishing_rod'],
    appliesTo: ['fishing_rod'],
    conflicts: [],
    desc: 'Increases Treasure catch chance (+2%×L) and reduces Junk chance (-2%×L).',
  },
  lure: {
    id: 'lure', name: 'Lure', maxLevel: 3, baseCost: 4, weight: 2, treasureOnly: false,
    tableItems: ['fishing_rod'],
    appliesTo: ['fishing_rod'],
    conflicts: [],
    desc: 'Reduces fishing bite wait time by 5s per level.',
  },
};

export const ENCHANT_LIST = Object.values(ENCHANTS);
export const MAX_XP_LEVEL = 100;

// Authentic Minecraft XP curve capped at Level 100:
// 0..15: 2L+7 | 16..30: 5L-38 (Lv 30 = 1,395) | 31..100: 9L-158 (Lv 50 = 5,345, Lv 100 = 30,970)
export function xpForNextLevel(level) {
  const lv = Math.max(0, Math.min(MAX_XP_LEVEL - 1, level | 0));
  if (lv < 16) return 2 * lv + 7;
  if (lv < 31) return 5 * lv - 38;
  return 9 * lv - 158;
}

export function cumulativeXpForLevel(level) {
  const lv = Math.max(0, Math.min(MAX_XP_LEVEL, level | 0));
  if (lv <= 16) return lv * lv + 6 * lv;
  if (lv <= 31) return Math.round(2.5 * lv * lv - 40.5 * lv + 360);
  return Math.round(4.5 * lv * lv - 162.5 * lv + 2220);
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
export function formatEnchantLabel(enchId, lvl) {
  const e = ENCHANTS[enchId];
  if (!e) return enchId;
  return e.maxLevel === 1 ? e.name : `${e.name} ${ROMAN[lvl] || lvl}`;
}

export function getItemEnchants(stack) {
  return (stack && stack.enchants && typeof stack.enchants === 'object') ? stack.enchants : null;
}

export function getEnchantLevel(stack, enchId) {
  return (stack && stack.enchants && stack.enchants[enchId]) ? stack.enchants[enchId] : 0;
}

export function isItemEnchanted(stack) {
  return Boolean(stack && stack.enchants && Object.keys(stack.enchants).length > 0);
}

export function getItemEquipKind(itemId) {
  const def = ITEMS[itemId];
  if (!def) return null;
  return def.toolType || def.armorSlot || null;
}

export function areEnchantsCompatible(a, b) {
  if (!a || !b || !ENCHANTS[a] || !ENCHANTS[b]) return false;
  if (a === b) return true;
  if (ENCHANTS[a].conflicts.includes(b)) return false;
  if (ENCHANTS[b].conflicts.includes(a)) return false;
  return true;
}

// Unified strict enchantment compatibility validator (Table, Anvil, Loot, Trades, Fishing, Dev tools)
export function canApplyEnchant(item, id, existing = null, source = 'anvil') {
  const ench = ENCHANTS[id];
  if (!ench) return { ok: false, reason: 'Invalid enchantment' };
  const itemId = typeof item === 'object' && item ? item.id : item;
  const cur = existing || (typeof item === 'object' && item && item.enchants) || {};

  // Enchanted Books can hold any compatible combination of enchantments via Anvil
  if (itemId === ITEM.ENCHANTED_BOOK) {
    if (source === 'table') return { ok: false, reason: 'Enchanted Books cannot be enchanted on a Table' };
    for (const exId of Object.keys(cur)) {
      if (exId !== id && !areEnchantsCompatible(exId, id)) {
        return { ok: false, reason: `Cannot combine: ${ench.name} conflicts with ${ENCHANTS[exId].name}` };
      }
    }
    return { ok: true };
  }

  const kind = getItemEquipKind(itemId);
  const legalList = source === 'table' ? ench.tableItems : ench.appliesTo;
  if (source === 'table' && ench.treasureOnly) {
    return { ok: false, reason: `${ench.name} is a Treasure enchantment (Anvil/loot only)` };
  }
  if (!kind || !legalList.includes(kind)) {
    const allowedText = ench.appliesTo.length === 1
      ? `${EQUIP_KIND_LABELS[ench.appliesTo[0]] || ench.appliesTo[0]} only`
      : ench.appliesTo.slice(0, 3).map((k) => EQUIP_KIND_LABELS[k] || k).join('/');
    return { ok: false, reason: `Invalid item: ${ench.name} is for ${allowedText}` };
  }
  for (const exId of Object.keys(cur)) {
    if (exId !== id && !areEnchantsCompatible(exId, id)) {
      return { ok: false, reason: `Cannot combine: ${ench.name} conflicts with ${ENCHANTS[exId].name}` };
    }
  }
  return { ok: true };
}

export function canApplyEnchantToItem(itemStack, enchId, addLevel = 1) {
  if (!itemStack || !ENCHANTS[enchId]) return { ok: false, reason: 'Invalid enchantment' };
  const check = canApplyEnchant(itemStack, enchId, itemStack.enchants || {}, 'anvil');
  if (!check.ok) return check;
  const ench = ENCHANTS[enchId];
  const cur = itemStack.enchants || {};
  const existing = cur[enchId] || 0;
  if (existing >= ench.maxLevel) {
    return { ok: false, reason: `${ench.name} is already at Max Level (${ench.maxLevel})` };
  }
  let nextLvl = addLevel;
  if (existing > 0) {
    nextLvl = existing === addLevel ? Math.min(ench.maxLevel, existing + 1) : Math.min(ench.maxLevel, Math.max(existing, addLevel));
  }
  if (nextLvl <= existing) {
    return { ok: false, reason: `Needs equal or higher level book to upgrade ${ench.name}` };
  }
  const xpCost = Math.max(1, ench.baseCost + (nextLvl - 1) * 2 + Object.keys(cur).length * 2);
  return { ok: true, nextLvl, xpCost };
}

// Weighted random Enchanted Book roll across all 35 enchantments (high-tier III-V and Treasure books rarer)
export function rollWeightedEnchantBook(rand, allowTreasure = true) {
  const pool = allowTreasure ? ENCHANT_LIST : ENCHANT_LIST.filter((e) => !e.treasureOnly);
  let totalW = 0;
  for (const e of pool) totalW += (e.weight || 2);
  let r = rand() * totalW;
  let chosen = pool[0];
  for (const e of pool) {
    r -= (e.weight || 2);
    if (r <= 0) { chosen = e; break; }
  }
  let lvl = 1;
  if (chosen.maxLevel > 1) {
    // Skewed towards lower/mid levels so IV-V are genuinely rarer treasures
    const p = rand();
    if (chosen.maxLevel === 2) lvl = p < 0.72 ? 1 : 2;
    else if (chosen.maxLevel === 3) lvl = p < 0.50 ? 1 : (p < 0.85 ? 2 : 3);
    else if (chosen.maxLevel === 4) lvl = p < 0.36 ? 1 : (p < 0.70 ? 2 : (p < 0.90 ? 3 : 4));
    else lvl = p < 0.30 ? 1 : (p < 0.60 ? 2 : (p < 0.82 ? 3 : (p < 0.94 ? 4 : 5)));
  }
  return {
    id: ITEM.ENCHANTED_BOOK,
    count: 1,
    enchants: { [chosen.id]: lvl },
  };
}

// Authentic 3-slot Enchanting Table offer generator (Slot 1: 1 lapis/1 lvl, Slot 2: 2/2, Slot 3: 3/3)
export function generateEnchantTableOffers(itemStack, bookshelfCount = 0, tableSeed = 1) {
  if (!itemStack) return null;
  if (isItemEnchanted(itemStack)) return null;
  const kind = getItemEquipKind(itemStack.id);
  if (!kind) return null;

  // Eligible non-treasure enchants for this item on the Enchanting Table
  const eligible = ENCHANT_LIST.filter((e) => !e.treasureOnly && e.tableItems.includes(kind));
  if (eligible.length === 0) return null;

  const shelves = Math.max(0, Math.min(15, bookshelfCount | 0));
  // Deterministic PRNG seeded by tableSeed + itemId + shelves
  let s = ((tableSeed ^ Math.imul(itemStack.id, 2654435761) ^ Math.imul(shelves + 1, 2246822519)) >>> 0) || 1;
  const nextRand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Authentic Minecraft base required levels scaled smoothly with 0..15 bookshelves (max Lv 30 at 15 shelves)
  const base = 1 + Math.floor(nextRand() * 8) + (shelves >> 1) + Math.floor(nextRand() * (shelves + 1));
  const req1 = Math.max(1, Math.min(30, Math.floor(Math.max(base / 3, 1))));
  const req2 = Math.max(2, Math.min(30, Math.floor((base * 2) / 3) + 1));
  const req3 = Math.max(3, Math.min(30, Math.max(base, shelves * 2)));
  const reqLevels = [req1, Math.max(req1 + 1, req2), Math.max(req2 + 1, Math.min(30, req3))];
  if (shelves >= 15) reqLevels[2] = 30;

  const pickEnchant = (power, usedEnchants) => {
    const valid = eligible.filter((e) => {
      for (const uid of Object.keys(usedEnchants)) {
        if (uid === e.id || !areEnchantsCompatible(uid, e.id)) return false;
      }
      return true;
    });
    if (valid.length === 0) return null;
    let tw = 0;
    for (const e of valid) tw += (e.weight || 2);
    let r = nextRand() * tw;
    let chosen = valid[0];
    for (const e of valid) {
      r -= (e.weight || 2);
      if (r <= 0) { chosen = e; break; }
    }
    // Scale enchantment level with power (1..30)
    const frac = Math.min(1, Math.max(0, (power - 1) / 29));
    let lvl = 1;
    if (chosen.maxLevel > 1) {
      const scaled = 1 + Math.floor(frac * (chosen.maxLevel - 0.15) + nextRand() * 0.55);
      lvl = Math.max(1, Math.min(chosen.maxLevel, scaled));
    }
    return { id: chosen.id, level: lvl };
  };

  return [0, 1, 2].map((slotIdx) => {
    const reqLvl = reqLevels[slotIdx];
    const lapisCost = slotIdx + 1;
    const levelCost = slotIdx + 1;
    const enchants = {};
    const first = pickEnchant(reqLvl, enchants);
    if (first) enchants[first.id] = first.level;

    // Higher slots can roll bonus compatible enchantments (up to 3 total at Lv 30)
    let bonusChance = (reqLvl + 1) / 50;
    let guard = 0;
    while (nextRand() < bonusChance && guard < 2) {
      const extra = pickEnchant(Math.max(1, reqLvl - 4), enchants);
      if (!extra) break;
      enchants[extra.id] = extra.level;
      bonusChance *= 0.45;
      guard++;
    }
    const clueId = first ? first.id : Object.keys(enchants)[0];
    const clueLvl = enchants[clueId] || 1;
    return {
      slot: slotIdx + 1,
      reqLevel: reqLvl,
      lapisCost,
      levelCost,
      clueId,
      clueLevel: clueLvl,
      clueLabel: formatEnchantLabel(clueId, clueLvl),
      enchants,
    };
  });
}

// ============================================================================
// BRAND-NEW ANVIL SYSTEM (Prior Work Penalty 2^n-1, Cap 39, Repair/Combine/Rename)
// ============================================================================
export function getPriorWorkPenalty(priorWorkCount = 0) {
  const n = Math.max(0, priorWorkCount | 0);
  if (n === 0) return 0;
  return (1 << Math.min(10, n)) - 1; // 0, 1, 3, 7, 15, 31, 63...
}

export function getRepairMaterialForItem(itemId) {
  const def = ITEMS[itemId];
  if (!def) return null;
  if (def.armorTier === 'leather') return [ITEM.LEATHER];
  if (def.armorTier === 'iron' || itemId === ITEM.IRON_PICKAXE || itemId === ITEM.IRON_AXE || itemId === ITEM.IRON_SHOVEL || itemId === ITEM.IRON_SWORD || itemId === ITEM.IRON_HOE || itemId === ITEM.SHIELD || itemId === ITEM.SHEARS || itemId === ITEM.FLINT_AND_STEEL) return [ITEM.IRON_INGOT];
  if (def.armorTier === 'gold' || itemId === ITEM.GOLD_PICKAXE || itemId === ITEM.GOLD_AXE || itemId === ITEM.GOLD_SHOVEL || itemId === ITEM.GOLD_SWORD || itemId === ITEM.GOLD_HOE) return [ITEM.GOLD_INGOT];
  if (def.armorTier === 'diamond' || itemId === ITEM.DIAMOND_PICKAXE || itemId === ITEM.DIAMOND_AXE || itemId === ITEM.DIAMOND_SHOVEL || itemId === ITEM.DIAMOND_SWORD || itemId === ITEM.DIAMOND_HOE || itemId === ITEM.DIAMOND_SHIELD) return [ITEM.DIAMOND];
  if (def.armorTier === 'emerald' || itemId === ITEM.EMERALD_PICKAXE || itemId === ITEM.EMERALD_AXE || itemId === ITEM.EMERALD_SHOVEL || itemId === ITEM.EMERALD_SWORD || itemId === ITEM.EMERALD_HOE || itemId === ITEM.EMERALD_SHIELD) return [ITEM.EMERALD];
  if (itemId === ITEM.STONE_PICKAXE || itemId === ITEM.STONE_AXE || itemId === ITEM.STONE_SHOVEL || itemId === ITEM.STONE_SWORD || itemId === ITEM.STONE_HOE) return [B.COBBLESTONE];
  if (itemId === ITEM.WOOD_PICKAXE || itemId === ITEM.WOOD_AXE || itemId === ITEM.WOOD_SHOVEL || itemId === ITEM.WOOD_SWORD || itemId === ITEM.WOOD_HOE || itemId === ITEM.WOOD_SHIELD) return ALL_PLANKS;
  return null;
}

export function computeAnvilOperation(target, sacrifice, renameStr = '', isCreative = false) {
  if (!target) return { ok: false, reason: 'Place a target item in Slot 1.' };
  const targetDef = getDef(target.id);
  if (!targetDef) return { ok: false, reason: 'Invalid target item.' };

  const cleanRename = (renameStr || '').trim().slice(0, 32);
  const currentName = target.customName || formatItemDisplayName(target);
  const isRenaming = Boolean(cleanRename && cleanRename !== currentName && cleanRename !== targetDef.name);

  // Clone target into output
  const result = {
    ...target,
    count: target.count,
    enchants: target.enchants ? { ...target.enchants } : undefined,
    priorWorkCount: target.priorWorkCount || 0,
  };
  if (isRenaming) result.customName = cleanRename;

  // Case 1: Rename ONLY (no sacrifice) -> costs 1 level, skips 39-level cap, does NOT increase priorWorkCount!
  if (!sacrifice) {
    if (!isRenaming) return { ok: false, reason: 'Add a sacrifice item/book or type a new name.' };
    return {
      ok: true,
      result,
      cost: 1,
      tooExpensive: false,
      renamedOnly: true,
      consumedSacrificeCount: 0,
      reason: null,
    };
  }

  const maxDur = getEffectiveMaxDurability(target.id);
  const pwpTarget = getPriorWorkPenalty(target.priorWorkCount || 0);
  const pwpSac = getPriorWorkPenalty(sacrifice.priorWorkCount || 0);
  let opCost = 0;
  let didModify = false;
  let consumedSacrificeCount = 1;
  let rejectionReason = null;

  // Case 2: Material Repair (+25% durability per material unit)
  const repairMats = getRepairMaterialForItem(target.id);
  if (repairMats && repairMats.includes(sacrifice.id)) {
    if (maxDur <= 0) return { ok: false, reason: 'This item cannot be repaired.' };
    const curDur = target.durability ?? maxDur;
    if (curDur >= maxDur) return { ok: false, reason: 'Item is already at full durability.' };
    const healPerUnit = Math.max(1, Math.ceil(maxDur * 0.25));
    let units = 0;
    let newDur = curDur;
    while (units < sacrifice.count && newDur < maxDur) {
      newDur = Math.min(maxDur, newDur + healPerUnit);
      units++;
    }
    result.durability = newDur;
    consumedSacrificeCount = units;
    opCost += units;
    didModify = true;
  } else if (sacrifice.id === ITEM.ENCHANTED_BOOK || sacrifice.id === target.id) {
    // Case 3: Combining Enchanted Book OR merging two identical items (incl. Trident+Trident or Book+Book)
    if (sacrifice.id === target.id && target.id !== ITEM.ENCHANTED_BOOK && maxDur > 0) {
      const curDur = target.durability ?? maxDur;
      const sacDur = sacrifice.durability ?? maxDur;
      if (curDur < maxDur) {
        const bonus = Math.floor(maxDur * 0.12);
        result.durability = Math.min(maxDur, curDur + sacDur + bonus);
        opCost += 2;
        didModify = true;
      }
    }

    const sacEnchants = sacrifice.enchants || {};
    const sacEntries = Object.entries(sacEnchants);
    if (sacEntries.length > 0) {
      if (!result.enchants) result.enchants = {};
      let appliedAny = false;
      let firstError = null;
      for (const [enchId, sacLvl] of sacEntries) {
        const ench = ENCHANTS[enchId];
        if (!ench) continue;
        const check = canApplyEnchant(result, enchId, result.enchants, 'anvil');
        if (!check.ok) {
          if (!firstError) firstError = check.reason;
          continue;
        }
        const curLvl = result.enchants[enchId] || 0;
        let nextLvl = sacLvl;
        if (curLvl > 0) {
          nextLvl = (curLvl === sacLvl) ? Math.min(ench.maxLevel, curLvl + 1) : Math.max(curLvl, sacLvl);
        }
        if (nextLvl > curLvl) {
          result.enchants[enchId] = nextLvl;
          const mult = sacrifice.id === ITEM.ENCHANTED_BOOK ? Math.max(1, Math.ceil((ench.baseCost || 2) / 2)) : (ench.baseCost || 2);
          opCost += nextLvl * mult;
          appliedAny = true;
          didModify = true;
        } else if (!firstError) {
          firstError = `${ench.name} is already at level ${curLvl} (max ${ench.maxLevel})`;
        }
      }
      if (!appliedAny && !didModify) {
        rejectionReason = firstError || 'Cannot combine these enchantments.';
      }
    } else if (!didModify) {
      rejectionReason = sacrifice.id === ITEM.ENCHANTED_BOOK
        ? 'This Enchanted Book has no enchantments.'
        : 'Items are already at full durability with no enchantments to merge.';
    }
  } else {
    return { ok: false, reason: 'Incompatible sacrifice: use an Enchanted Book, matching gear, or matching repair material.' };
  }

  if (!didModify && !isRenaming) {
    return { ok: false, reason: rejectionReason || 'No valid Anvil operation.' };
  }

  if (isRenaming) opCost += 1;
  const totalCost = Math.max(1, pwpTarget + pwpSac + opCost);
  const tooExpensive = !isCreative && totalCost > 39;

  // Increment priorWorkCount on real Anvil modification (not rename-only)
  result.priorWorkCount = Math.max(target.priorWorkCount || 0, sacrifice.priorWorkCount || 0) + 1;
  if (result.enchants && Object.keys(result.enchants).length === 0) delete result.enchants;

  return {
    ok: !tooExpensive,
    result,
    cost: totalCost,
    tooExpensive,
    renamedOnly: false,
    consumedSacrificeCount,
    reason: tooExpensive ? 'Too Expensive! (Exceeds 39 level Survival limit)' : null,
  };
}

export function formatItemDisplayName(stack) {
  if (!stack) return '';
  if (stack.customName) return stack.customName;
  const def = getDef(stack.id);
  if (!def) return '';
  if (stack.id === ITEM.ENCHANTED_BOOK && stack.enchants) {
    const parts = Object.entries(stack.enchants).map(([k, v]) => formatEnchantLabel(k, v));
    if (parts.length) return `Enchanted Book (${parts.join(', ')})`;
  }
  return def.name;
}

// Compute complementary shimmering glint color for enchanted items based on the item's own palette!
export function getEnchantGlintColor(itemId) {
  const def = ITEMS[itemId];
  if (!def || !def.color) return '#c084fc';
  const hex = def.color.replace('#', '');
  if (hex.length !== 6) return '#c084fc';
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const nr = Math.min(255, Math.round((r * 0.55 + 0.58) * 235));
  const ng = Math.min(255, Math.round((g * 0.55 + 0.36) * 235));
  const nb = Math.min(255, Math.round((b * 0.45 + 0.72) * 245));
  return `rgb(${nr},${ng},${nb})`;
}

// ============================================================================
// SINGLE SOURCE OF TRUTH FOR ALL BED COLORS (Name, Item, Wool, Hex, RGB, Particles)
// ============================================================================
export const BED_COLORS = [
  { idx: 0, key: 'red',    name: 'Red Bed',    itemId: B.BED_FOOT,      woolId: B.WOOL_RED,    hex: '#c8262b', lightHex: '#e5393e', darkHex: '#8c171b', rgb: [0.80, 0.17, 0.19] },
  { idx: 1, key: 'white',  name: 'White Bed',  itemId: ITEM.BED_WHITE,  woolId: B.WOOL_WHITE,  hex: '#e8ecf2', lightHex: '#f8fafc', darkHex: '#b8c0cc', rgb: [0.92, 0.94, 0.96] },
  { idx: 2, key: 'pink',   name: 'Pink Bed',   itemId: ITEM.BED_PINK,   woolId: B.WOOL_PINK,   hex: '#e879a8', lightHex: '#f4a2c4', darkHex: '#b44878', rgb: [0.92, 0.50, 0.68] },
  { idx: 3, key: 'blue',   name: 'Blue Bed',   itemId: ITEM.BED_BLUE,   woolId: B.WOOL_BLUE,   hex: '#2b5cc8', lightHex: '#4678e5', darkHex: '#1b3a86', rgb: [0.20, 0.40, 0.82] },
  { idx: 4, key: 'yellow', name: 'Yellow Bed', itemId: ITEM.BED_YELLOW, woolId: B.WOOL_YELLOW, hex: '#e5b822', lightHex: '#f7d44c', darkHex: '#a88012', rgb: [0.92, 0.74, 0.18] },
  { idx: 5, key: 'green',  name: 'Green Bed',  itemId: ITEM.BED_GREEN,  woolId: B.WOOL_GREEN,  hex: '#3b8c32', lightHex: '#52ad47', darkHex: '#255c20', rgb: [0.26, 0.58, 0.22] },
  { idx: 6, key: 'black',  name: 'Black Bed',  itemId: ITEM.BED_BLACK,  woolId: B.WOOL_BLACK,  hex: '#2b2e38', lightHex: '#424754', darkHex: '#171920', rgb: [0.20, 0.22, 0.26] },
];

export function getBedColorByIdx(idx) {
  return BED_COLORS[idx] || BED_COLORS[0];
}
export function getBedColorByMeta(meta) {
  return BED_COLORS[(meta >> 2) & 0x0F] || BED_COLORS[0];
}
export function getBedColorByItemId(id) {
  return BED_COLORS.find((c) => c.itemId === id) || null;
}
export function isBedItem(id) {
  return id === B.BED_FOOT || (id >= ITEM.BED_WHITE && id <= ITEM.BED_BLACK);
}
export function packBedMeta(facing, colorIdx = 0) {
  return ((colorIdx & 0x0F) << 2) | (facing & 0x03);
}

// ============================================================================
// STRICT 2-OPTION DIFFICULTY MODE (Normal / Hard ONLY — Always Defaults to Normal)
// ============================================================================
export const DIFFICULTY = {
  NORMAL: 'normal',
  HARD: 'hard',
};

export const DIFFICULTY_INFO = {
  normal: {
    id: 'normal',
    label: 'Normal',
    damageMult: 1.0,
    hostileDamageMult: 1.0,
    starvationMinHp: 1,         // Stops at 1 HP (0.5 heart)
    zombieBreaksDoors: false,
    zombieBreakDoors: false,
    caveSpiderPoisonSec: 7.0,
    villagerConvertChance: 0.50,
    villagerInfectionChance: 0.50,
    mobGearBonus: 0.0,
    mobGearChance: 0.06,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    damageMult: 1.5,
    hostileDamageMult: 1.5,
    starvationMinHp: 0,         // Lethal starvation down to 0 HP!
    zombieBreaksDoors: true,
    zombieBreakDoors: true,
    caveSpiderPoisonSec: 15.0,
    villagerConvertChance: 1.00,
    villagerInfectionChance: 1.00,
    mobGearBonus: 0.22,
    mobGearChance: 0.28,
  },
};

export function getDifficultyConfig(diff) {
  return diff === DIFFICULTY.HARD ? DIFFICULTY_INFO.hard : DIFFICULTY_INFO.normal;
}

// ============================================================================
// FULL SMELTING RECIPES (Furnace / Blast Furnace 2x Ores / Smoker 2x Food)
// ============================================================================
export const SMELT_RECIPES = {
  // Ores & Raw Metals (Furnace + Blast Furnace)
  [ITEM.RAW_IRON]:     { out: ITEM.IRON_INGOT,    count: 1, xp: 0.7,  category: 'ore' },
  [B.IRON_ORE]:        { out: ITEM.IRON_INGOT,    count: 1, xp: 0.7,  category: 'ore' },
  [ITEM.RAW_GOLD]:     { out: ITEM.GOLD_INGOT,    count: 1, xp: 1.0,  category: 'ore' },
  [B.GOLD_ORE]:        { out: ITEM.GOLD_INGOT,    count: 1, xp: 1.0,  category: 'ore' },
  [B.COAL_ORE]:        { out: ITEM.COAL,          count: 1, xp: 0.1,  category: 'ore' },
  [B.DIAMOND_ORE]:     { out: ITEM.DIAMOND,       count: 1, xp: 1.0,  category: 'ore' },
  [B.EMERALD_ORE]:     { out: ITEM.EMERALD,       count: 1, xp: 1.0,  category: 'ore' },
  [B.LAPIS_ORE]:       { out: ITEM.LAPIS,         count: 1, xp: 0.2,  category: 'ore' },
  [B.REDSTONE_ORE]:    { out: ITEM.REDSTONE,      count: 1, xp: 0.7,  category: 'ore' },
  // Iron & Gold Gear Recycling (Furnace + Blast Furnace -> 1 matching nugget)
  [ITEM.IRON_PICKAXE]:    { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_AXE]:        { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_SHOVEL]:     { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_SWORD]:      { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_HOE]:        { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_HELMET]:     { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_CHESTPLATE]: { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_LEGGINGS]:   { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.IRON_BOOTS]:      { out: ITEM.IRON_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_PICKAXE]:    { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_AXE]:        { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_SHOVEL]:     { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_SWORD]:      { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_HOE]:        { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_HELMET]:     { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_CHESTPLATE]: { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_LEGGINGS]:   { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  [ITEM.GOLD_BOOTS]:      { out: ITEM.GOLD_NUGGET, count: 1, xp: 0.1, category: 'ore' },
  // Food (Furnace + Smoker)
  [ITEM.RAW_MEAT]:     { out: ITEM.STEAK,           count: 1, xp: 0.35, category: 'food' },
  [ITEM.RAW_PORKCHOP]: { out: ITEM.COOKED_PORKCHOP, count: 1, xp: 0.35, category: 'food' },
  [ITEM.RAW_MUTTON]:   { out: ITEM.COOKED_MUTTON,   count: 1, xp: 0.35, category: 'food' },
  [ITEM.RAW_FISH]:     { out: ITEM.COOKED_FISH,     count: 1, xp: 0.35, category: 'food' },
  [ITEM.POTATO]:       { out: ITEM.BAKED_POTATO,  count: 1, xp: 0.35, category: 'food' },
  [B.BAMBOO]:          { out: ITEM.DRIED_KELP,    count: 1, xp: 0.1,  category: 'food' },
  // Blocks, Charcoal & Wet Sponge (Furnace ONLY)
  [B.COBBLESTONE]:     { out: B.STONE,            count: 1, xp: 0.1,  category: 'general' },
  [B.STONE]:           { out: B.SMOOTH_STONE,     count: 1, xp: 0.1,  category: 'general' },
  [B.SAND]:            { out: B.GLASS,            count: 1, xp: 0.1,  category: 'general' },
  [B.RED_SAND]:        { out: B.GLASS,            count: 1, xp: 0.1,  category: 'general' },
  [ITEM.CLAY_BALL]:    { out: ITEM.BRICK,         count: 1, xp: 0.3,  category: 'general' },
  [B.CLAY]:            { out: B.TERRACOTTA,       count: 1, xp: 0.35, category: 'general' },
  [B.WET_SPONGE]:      { out: B.SPONGE,           count: 1, xp: 0.15, category: 'general', fillsBucket: true },
  [B.OAK_LOG]:         { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.SPRUCE_LOG]:      { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.BIRCH_LOG]:       { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.SAKURA_LOG]:      { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.JUNGLE_LOG]:      { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.SWAMP_LOG]:       { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.ACACIA_LOG]:      { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
  [B.DARK_OAK_LOG]:    { out: ITEM.CHARCOAL,      count: 1, xp: 0.15, category: 'general' },
};

export function getSmeltRecipe(inputId, station = 'furnace') {
  const r = SMELT_RECIPES[inputId];
  if (!r) return null;
  if (station === 'blast_furnace' && r.category !== 'ore') return null;
  if (station === 'smoker' && r.category !== 'food') return null;
  return r;
}

export function getSmeltStationType(blockId) {
  if (blockId === B.BLAST_FURNACE || blockId === B.BLAST_FURNACE_LIT) return 'blast_furnace';
  if (blockId === B.SMOKER || blockId === B.SMOKER_LIT) return 'smoker';
  if (blockId === B.FURNACE || blockId === B.FURNACE_LIT) return 'furnace';
  return null;
}

export function isSmeltingStationBlock(id) {
  return id === B.FURNACE || id === B.FURNACE_LIT ||
    id === B.BLAST_FURNACE || id === B.BLAST_FURNACE_LIT ||
    id === B.SMOKER || id === B.SMOKER_LIT;
}

export function isAnvilBlock(id) {
  return id === B.ANVIL || id === B.ANVIL_CHIPPED || id === B.ANVIL_DAMAGED;
}

export function isTorchBlock(id) {
  return id === B.TORCH || id === B.TORCH_N || id === B.TORCH_S || id === B.TORCH_E || id === B.TORCH_W ||
    id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF;
}

export function isDoorBlock(id) {
  return id === B.DOOR_CLOSED || id === B.DOOR_OPEN || id === B.DOOR_TOP_CLOSED || id === B.DOOR_TOP_OPEN;
}

export function isStairBlock(id) {
  return id === B.OAK_STAIRS || id === B.COBBLE_STAIRS || id === B.STONE_BRICK_STAIRS;
}

export function isBedBlock(id) {
  return id === B.BED_FOOT || id === B.BED_HEAD;
}

export function isLeafBlock(id) {
  return id === B.OAK_LEAVES || id === B.SPRUCE_LEAVES || id === B.BIRCH_LEAVES ||
    id === B.SAKURA_LEAVES || id === B.AUTUMN_LEAVES || id === B.JUNGLE_LEAVES ||
    id === B.SWAMP_LEAVES || id === B.ACACIA_LEAVES;
}

export const ALL_PLANKS = [
  B.OAK_PLANKS,
  B.SPRUCE_PLANKS,
  B.BIRCH_PLANKS,
  B.CHERRY_PLANKS,
  B.JUNGLE_PLANKS,
  B.WITCHWOOD_PLANKS,
  B.ACACIA_PLANKS,
  B.DARK_OAK_PLANKS,
];

export const ALL_LOGS = [
  B.OAK_LOG,
  B.SPRUCE_LOG,
  B.BIRCH_LOG,
  B.SAKURA_LOG,
  B.JUNGLE_LOG,
  B.SWAMP_LOG,
  B.ACACIA_LOG,
  B.DARK_OAK_LOG,
];

export function isPlankBlock(id) {
  return ALL_PLANKS.includes(id);
}

export function isLogBlock(id) {
  return ALL_LOGS.includes(id);
}

export function isFlammableBlock(id) {
  return isLeafBlock(id) || isLogBlock(id) || isPlankBlock(id) ||
    id === B.OAK_STAIRS || id === B.OAK_FENCE || id === B.TIMBER_FRAME ||
    id === B.TRAPDOOR || id === B.BEE_NEST || id === B.CARPET_RED || id === B.CARPET_WHITE ||
    id === B.BOOKSHELF || id === B.HAY_BALE || id === B.VINE || id === B.TALL_GRASS ||
    id === B.WOOL_WHITE || id === B.WOOL_RED || id === B.WOOL_BLUE || id === B.WOOL_YELLOW ||
    id === B.WOOL_GREEN || id === B.WOOL_BLACK || id === B.WOOL_PINK || id === B.TNT ||
    id === B.LECTERN || id === B.COMPOSTER || id === B.FLETCHING_TABLE || id === B.BARREL ||
    id === B.CARTOGRAPHY_TABLE || id === B.LOOM;
}

export function isOreBlock(id) {
  return id === B.COAL_ORE || id === B.IRON_ORE || id === B.GOLD_ORE || id === B.DIAMOND_ORE ||
    id === B.EMERALD_ORE || id === B.LAPIS_ORE || id === B.REDSTONE_ORE || id === B.AMETHYST_ORE;
}

export function isCropBlock(id) {
  return id === B.CROP_WHEAT || id === B.CROP_CARROT || id === B.CROP_POTATO ||
    id === B.CROP_BEETROOT || id === B.CROP_RICE || id === B.MELON;
}

export function isRedstoneBlock(id) {
  return id === B.REDSTONE_WIRE || id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF ||
    id === B.REDSTONE_BLOCK || id === B.LEVER || id === B.STONE_BUTTON || id === B.WOODEN_BUTTON ||
    id === B.PRESSURE_PLATE || id === B.WOODEN_PRESSURE_PLATE ||
    id === B.REDSTONE_REPEATER || id === B.REDSTONE_REPEATER_ON ||
    id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_LIT ||
    id === B.PISTON || id === B.STICKY_PISTON || id === B.PISTON_HEAD;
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

// Authentic Full Fuel Table (items smelted per unit on Furnace; Blast Furnace / Smoker burn 2x faster for same item count!)
export function isFuel(id) {
  if (id === ITEM.LAVA_BUCKET) return 100;
  if (id === B.COAL_BLOCK) return 80;
  if (id === ITEM.COAL || id === ITEM.CHARCOAL) return 8;
  if (id === ITEM.BOAT || id === ITEM.BOAT_CHEST) return 6;
  if (isLogBlock(id) || isPlankBlock(id) || id === B.OAK_STAIRS || id === B.CRAFTING_TABLE ||
      id === B.BOOKSHELF || id === B.OAK_FENCE || id === B.TRAPDOOR || id === B.CHEST ||
      id === B.BARREL || id === B.LECTERN || id === B.COMPOSTER || id === B.FLETCHING_TABLE ||
      id === B.CARTOGRAPHY_TABLE || id === B.LOOM || id === B.SMITHING_TABLE || id === B.BEEHIVE ||
      id === ITEM.BOW || id === ITEM.CROSSBOW || id === ITEM.FISHING_ROD) return 1.5;
  if (id === ITEM.WOOD_PICKAXE || id === ITEM.WOOD_AXE || id === ITEM.WOOD_SHOVEL ||
      id === ITEM.WOOD_SWORD || id === ITEM.WOOD_HOE) return 1.0;
  if (id === B.OAK_SLAB) return 0.75;
  if (id === ITEM.STICK || id === B.SAPLING || id === B.CHERRY_SAPLING || id === B.DEAD_BUSH) return 0.5;
  if (id === B.BAMBOO) return 0.25;
  return 0;
}

