// ============================================================================
// AETHERCRAFT — 13 Villager Professions, Individualized Seeded Trading,
// 5-Tier Leveling, Job Sites, Stock/Restock & Reputation/Gossip Hit Penalties
// ============================================================================

import {
  B, ITEM, ENCHANTS, ENCHANT_LIST, BED_COLORS,
  getDef, getEffectiveMaxDurability, rollWeightedEnchantBook, canApplyEnchant,
} from './constants.js';
import { mulberry32 } from './noise.js';

export const VILLAGER_TIERS = [
  { level: 1, name: 'Novice',     minXp: 0 },
  { level: 2, name: 'Apprentice', minXp: 10 },
  { level: 3, name: 'Journeyman', minXp: 70 },
  { level: 4, name: 'Expert',     minXp: 150 },
  { level: 5, name: 'Master',     minXp: 250 },
];

export function getVillagerTierInfo(xp = 0) {
  let tier = VILLAGER_TIERS[0];
  for (const t of VILLAGER_TIERS) {
    if (xp >= t.minXp) tier = t;
  }
  const next = VILLAGER_TIERS[tier.level] || null;
  return { ...tier, nextXp: next ? next.minXp : tier.minXp };
}

export const VILLAGER_PROFESSIONS = {
  librarian: {
    id: 'librarian', name: 'Librarian', jobSite: B.LECTERN, houseKind: 'library',
    coat: [0.68, 0.14, 0.18], trim: [0.92, 0.76, 0.24], apron: [0.90, 0.86, 0.78], hat: 'book_hat', glasses: true,
    chestTheme: 'librarian',
  },
  armorer: {
    id: 'armorer', name: 'Armorer', jobSite: B.BLAST_FURNACE, houseKind: 'armorer_forge',
    coat: [0.24, 0.27, 0.32], trim: [0.58, 0.64, 0.72], apron: [0.16, 0.17, 0.20], hat: 'iron_visor', glasses: false,
    chestTheme: 'armorer',
  },
  weaponsmith: {
    id: 'weaponsmith', name: 'Weaponsmith', jobSite: B.GRINDSTONE, houseKind: 'blacksmith',
    coat: [0.22, 0.21, 0.24], trim: [0.46, 0.32, 0.20], apron: [0.28, 0.19, 0.14], hat: 'eyepatch', glasses: false,
    chestTheme: 'blacksmith',
  },
  toolsmith: {
    id: 'toolsmith', name: 'Toolsmith', jobSite: B.SMITHING_TABLE, houseKind: 'tool_workshop',
    coat: [0.36, 0.33, 0.31], trim: [0.56, 0.58, 0.62], apron: [0.24, 0.20, 0.18], hat: 'smith_cap', glasses: false,
    chestTheme: 'toolsmith',
  },
  cleric: {
    id: 'cleric', name: 'Cleric', jobSite: B.BREWING_STAND, houseKind: 'temple_tower',
    coat: [0.44, 0.16, 0.58], trim: [0.95, 0.80, 0.26], apron: [0.56, 0.24, 0.70], hat: 'cleric_hood', glasses: false,
    chestTheme: 'cleric',
  },
  farmer: {
    id: 'farmer', name: 'Farmer', jobSite: B.COMPOSTER, houseKind: 'farmer_cottage',
    coat: [0.50, 0.34, 0.20], trim: [0.36, 0.54, 0.24], apron: [0.42, 0.32, 0.20], hat: 'straw_hat', glasses: false,
    chestTheme: 'farmer',
  },
  fletcher: {
    id: 'fletcher', name: 'Fletcher', jobSite: B.FLETCHING_TABLE, houseKind: 'archery_shop',
    coat: [0.64, 0.54, 0.36], trim: [0.24, 0.48, 0.26], apron: [0.48, 0.36, 0.22], hat: 'feathered_cap', glasses: false,
    chestTheme: 'fletcher',
  },
  butcher: {
    id: 'butcher', name: 'Butcher', jobSite: B.SMOKER, houseKind: 'butcher_shop',
    coat: [0.30, 0.22, 0.20], trim: [0.82, 0.18, 0.18], apron: [0.94, 0.94, 0.96], hat: 'red_headband', glasses: false,
    chestTheme: 'butcher',
  },
  fisherman: {
    id: 'fisherman', name: 'Fisherman', jobSite: B.BARREL, houseKind: 'fisherman_dock',
    coat: [0.32, 0.44, 0.52], trim: [0.74, 0.62, 0.40], apron: [0.46, 0.38, 0.28], hat: 'angler_hat', glasses: false,
    chestTheme: 'fisherman',
  },
  cartographer: {
    id: 'cartographer', name: 'Cartographer', jobSite: B.CARTOGRAPHY_TABLE, houseKind: 'drafting_house',
    coat: [0.22, 0.32, 0.48], trim: [0.92, 0.76, 0.30], apron: [0.86, 0.80, 0.66], hat: 'monocle', glasses: false,
    chestTheme: 'cartographer',
  },
  leatherworker: {
    id: 'leatherworker', name: 'Leatherworker', jobSite: B.CAULDRON, houseKind: 'tannery',
    coat: [0.44, 0.28, 0.18], trim: [0.64, 0.34, 0.20], apron: [0.58, 0.26, 0.16], hat: 'leather_band', glasses: false,
    chestTheme: 'leatherworker',
  },
  mason: {
    id: 'mason', name: 'Mason', jobSite: B.STONECUTTER, houseKind: 'mason_house',
    coat: [0.42, 0.46, 0.54], trim: [0.76, 0.78, 0.82], apron: [0.58, 0.58, 0.60], hat: 'mason_visor', glasses: false,
    chestTheme: 'mason',
  },
  shepherd: {
    id: 'shepherd', name: 'Shepherd', jobSite: B.LOOM, houseKind: 'shepherd_cottage',
    coat: [0.54, 0.44, 0.34], trim: [0.94, 0.90, 0.82], apron: [0.88, 0.84, 0.76], hat: 'woven_cap', glasses: false,
    chestTheme: 'shepherd',
  },
  unemployed: {
    id: 'unemployed', name: 'Unemployed', jobSite: null, houseKind: 'small_house',
    coat: [0.52, 0.36, 0.24], trim: [0.42, 0.28, 0.18], apron: null, hat: 'none', glasses: false,
    chestTheme: 'residential',
  },
  nitwit: {
    id: 'nitwit', name: 'Nitwit', jobSite: null, houseKind: 'small_house',
    coat: [0.22, 0.54, 0.24], trim: [0.16, 0.42, 0.18], apron: null, hat: 'none', glasses: false,
    chestTheme: 'residential',
  },
};

export const PROFESSION_IDS = [
  'librarian', 'armorer', 'weaponsmith', 'toolsmith', 'cleric', 'farmer', 'fletcher',
  'butcher', 'fisherman', 'cartographer', 'leatherworker', 'mason', 'shepherd',
];

export const JOB_SITE_TO_PROFESSION = {};
for (const pid of PROFESSION_IDS) {
  const js = VILLAGER_PROFESSIONS[pid].jobSite;
  if (js) JOB_SITE_TO_PROFESSION[js] = pid;
}

function rollEnchantedGear(rand, itemId, minPower = 1, maxEnch = 2) {
  const stack = { id: itemId, count: 1 };
  const maxD = getEffectiveMaxDurability(itemId);
  if (maxD > 0) stack.durability = maxD;
  const enchants = {};
  const count = 1 + (rand() < 0.42 && maxEnch > 1 ? 1 : 0);
  const legal = ENCHANT_LIST.filter((e) => !e.treasureOnly && canApplyEnchant(stack, e.id, {}, 'anvil').ok);
  for (let i = 0; i < count && legal.length > 0; i++) {
    const valid = legal.filter((e) => !enchants[e.id] && canApplyEnchant(stack, e.id, enchants, 'anvil').ok);
    if (valid.length === 0) break;
    const e = valid[(rand() * valid.length) | 0];
    const hi = Math.min(e.maxLevel, Math.max(1, minPower + ((rand() * 2) | 0)));
    const lvl = Math.max(1, Math.min(e.maxLevel, 1 + ((rand() * hi) | 0)));
    enchants[e.id] = lvl;
  }
  if (Object.keys(enchants).length > 0) stack.enchants = enchants;
  return stack;
}

function mkOffer(tier, giveId, giveQty, getId, getQty, maxUses, xpReward, extra = null) {
  const getStack = extra && extra.getStack ? extra.getStack : { id: getId, count: getQty };
  if (!getStack.durability) {
    const maxD = getEffectiveMaxDurability(getStack.id);
    if (maxD > 0) getStack.durability = maxD;
  }
  return {
    tier,
    giveId,
    basePrice: giveQty,
    give2Id: extra?.give2Id ?? null,
    give2Qty: extra?.give2Qty ?? 0,
    getId: getStack.id,
    getQty: getStack.count || getQty,
    getStack,
    uses: 0,
    maxUses,
    demand: 0,
    xp: xpReward,
    priceMultiplier: extra?.priceMultiplier ?? (maxUses <= 3 ? 0.2 : 0.05),
  };
}

function pickUniqueSubset(rand, pool, count) {
  const copy = pool.slice();
  const out = [];
  while (out.length < count && copy.length > 0) {
    const idx = (rand() * copy.length) | 0;
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function randRange(rand, min, max) {
  return min + ((rand() * (max - min + 1)) | 0);
}

// Compute a canonical signature for a villager's offers so no two villagers of the same profession
// inside the same village end up with identical trade lists!
export function getOfferListSignature(offers) {
  if (!offers || !offers.length) return '';
  return offers.map((o) => {
    const eKey = o.getStack?.enchants ? Object.entries(o.getStack.enchants).sort().map(([k, v]) => `${k}:${v}`).join('+') : '';
    return `${o.tier}:${o.giveId}x${o.basePrice}->${o.getId}x${o.getQty}:${eKey}`;
  }).join('|');
}

function buildSingleVillagerOffers(rand, professionId) {
  if (professionId === 'unemployed' || professionId === 'nitwit') return [];

  const rollBookOffer = (tier) => {
    const book = rollWeightedEnchantBook(rand, true);
    const [enchId, lvl] = Object.entries(book.enchants)[0];
    const eDef = ENCHANTS[enchId];
    let price = 5 + lvl * randRange(rand, 3, 6) + (tier >= 3 ? randRange(rand, 2, 6) : 0);
    if (eDef && eDef.treasureOnly) price *= 2;
    price = Math.max(5, Math.min(64, price));
    return mkOffer(tier, ITEM.EMERALD, price, ITEM.ENCHANTED_BOOK, 1, 3, tier * 4 + 2, {
      give2Id: ITEM.BOOK, give2Qty: 1, getStack: book, priceMultiplier: 0.2,
    });
  };

  const woolIds = [B.WOOL_WHITE, B.WOOL_RED, B.WOOL_BLUE, B.WOOL_YELLOW, B.WOOL_GREEN, B.WOOL_BLACK, B.WOOL_PINK];
  const bedItemIds = BED_COLORS.map((c) => c.itemId);

  // Curated supplementary everyday village goods helper (appends 1–2 randomized useful trades without duplicating give/get pairs)
  const addSupplements = (offers, tier, pool, count) => {
    const picked = pickUniqueSubset(rand, pool, count);
    const seen = new Set(offers.map((o) => `${o.tier}:${o.giveId}->${o.getId}`));
    for (const o of picked) {
      const k = `${tier}:${o.giveId}->${o.getId}`;
      if (!seen.has(k)) {
        seen.add(k);
        offers.push(o);
      }
    }
    return offers;
  };

  switch (professionId) {
    case 'librarian': {
      const t1 = [
        mkOffer(1, ITEM.PAPER, randRange(rand, 18, 24), ITEM.EMERALD, 1, 16, 2),
        rollBookOffer(1),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 6, 9), B.BOOKSHELF, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.LANTERN, randRange(rand, 1, 2), 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.GLASS, randRange(rand, 4, 6), 12, 2),
      ];
      const t2 = [
        mkOffer(2, ITEM.BOOK, randRange(rand, 3, 5), ITEM.EMERALD, 1, 12, 10),
        rollBookOffer(2),
        mkOffer(2, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 10, 16), 16, 5),
      ];
      const t3 = [
        rollBookOffer(3),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.COMPASS, 1, 12, 10),
      ];
      const t4 = [
        rollBookOffer(4),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 3, 5), B.BOOKSHELF, 2, 12, 15),
      ];
      const t5 = [
        rollBookOffer(5),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 12, 18), ITEM.XP_BOTTLE, randRange(rand, 2, 4), 6, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'armorer': {
      const armorNovice = pickUniqueSubset(rand, [
        mkOffer(1, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.IRON_HELMET, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.IRON_BOOTS, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 6, 9), ITEM.IRON_CHESTPLATE, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 5, 8), ITEM.IRON_LEGGINGS, 1, 12, 2),
      ], 2);
      const t1 = [
        mkOffer(1, ITEM.COAL, randRange(rand, 13, 17), ITEM.EMERALD, 1, 16, 2),
        ...armorNovice,
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.SHIELD, 1, 12, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BREAD, randRange(rand, 4, 6), 16, 2),
        mkOffer(1, ITEM.EMERALD, 2, ITEM.IRON_INGOT, randRange(rand, 2, 3), 12, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.IRON_INGOT, randRange(rand, 3, 5), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.IRON_SHIELD, 1, 12, 5),
        mkOffer(2, ITEM.EMERALD, 1, B.LANTERN, 2, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.LAVA_BUCKET, 1, ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 9, 13), ITEM.IRON_CHESTPLATE, 1, 3, 10, { getStack: rollEnchantedGear(rand, ITEM.IRON_CHESTPLATE, 2, 2) }),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 14, 21), ITEM.DIAMOND_LEGGINGS, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_LEGGINGS, 2, 2) }),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 11, 17), ITEM.DIAMOND_BOOTS, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_BOOTS, 2, 2) }),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 18, 26), ITEM.DIAMOND_CHESTPLATE, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_CHESTPLATE, 3, 2) }),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 13, 19), ITEM.DIAMOND_HELMET, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_HELMET, 3, 2) }),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'weaponsmith': {
      const t1 = [
        mkOffer(1, ITEM.COAL, randRange(rand, 13, 17), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.IRON_AXE, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.IRON_SWORD, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.ARROW, randRange(rand, 10, 14), 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.STEAK, randRange(rand, 3, 5), 16, 2),
        mkOffer(1, ITEM.CHARCOAL, randRange(rand, 14, 18), ITEM.EMERALD, 1, 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.IRON_INGOT, randRange(rand, 3, 5), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 7, 11), ITEM.IRON_SWORD, 1, 3, 5, { getStack: rollEnchantedGear(rand, ITEM.IRON_SWORD, 2, 2) }),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.SHIELD, 1, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.FLINT, randRange(rand, 18, 24), ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 8, 12), ITEM.IRON_AXE, 1, 3, 10, { getStack: rollEnchantedGear(rand, ITEM.IRON_AXE, 2, 2) }),
      ];
      const t4 = [
        mkOffer(4, ITEM.DIAMOND, 1, ITEM.EMERALD, 1, 12, 30),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 12, 19), ITEM.DIAMOND_AXE, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_AXE, 3, 2) }),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 15, 24), ITEM.DIAMOND_SWORD, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_SWORD, 3, 2) }),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 6, 9), B.ANVIL, 1, 3, 25),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'toolsmith': {
      const stoneTools = pickUniqueSubset(rand, [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_HOE], 2);
      const ironTools = pickUniqueSubset(rand, [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_HOE], 2);
      const t1 = [
        mkOffer(1, ITEM.COAL, randRange(rand, 13, 17), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, stoneTools[0], 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, stoneTools[1], 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 3), ITEM.BUCKET, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 3), ITEM.FLINT_STEEL, 1, 12, 2),
        mkOffer(1, B.COBBLESTONE, randRange(rand, 24, 32), ITEM.EMERALD, 1, 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.IRON_INGOT, randRange(rand, 3, 5), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 4, 6), ironTools[0], 1, 12, 5),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 4, 6), ironTools[1], 1, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.FLINT, randRange(rand, 22, 28), ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 7, 11), ITEM.IRON_PICKAXE, 1, 3, 10, { getStack: rollEnchantedGear(rand, ITEM.IRON_PICKAXE, 2, 2) }),
      ];
      const t4 = [
        mkOffer(4, ITEM.DIAMOND, 1, ITEM.EMERALD, 1, 12, 30),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 11, 17), ITEM.DIAMOND_SHOVEL, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_SHOVEL, 2, 2) }),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 16, 25), ITEM.DIAMOND_PICKAXE, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_PICKAXE, 3, 2) }),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 10, 15), ITEM.DIAMOND_HOE, 1, 3, 25, { getStack: rollEnchantedGear(rand, ITEM.DIAMOND_HOE, 2, 2) }),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'cleric': {
      const t1 = [
        mkOffer(1, ITEM.ROTTEN_FLESH, randRange(rand, 24, 32), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.REDSTONE, randRange(rand, 3, 5), 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.LAPIS, randRange(rand, 2, 4), 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.GLASS_BOTTLE, randRange(rand, 4, 6), 12, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
        mkOffer(1, ITEM.EMERALD, 2, B.LANTERN, 2, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BREAD, randRange(rand, 4, 6), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.GOLD_INGOT, randRange(rand, 3, 4), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 2, 4), B.GLOWSTONE, 1, 12, 5),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 3, 4), ITEM.XP_BOTTLE, 1, 12, 8),
      ];
      const t3 = [
        mkOffer(3, ITEM.SPIDER_EYE, randRange(rand, 6, 10), ITEM.EMERALD, 1, 12, 15),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.POTION_HEAL, 1, 6, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.SWAMP_WART_ITEM, randRange(rand, 14, 20), ITEM.EMERALD, 1, 12, 20),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.POTION_REGEN, 1, 6, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 3, 4), ITEM.XP_BOTTLE, 2, 12, 30),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 5, 7), ITEM.POTION_NIGHT_VISION, 1, 6, 25),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'farmer': {
      const cropsNovice = pickUniqueSubset(rand, [
        mkOffer(1, ITEM.WHEAT, randRange(rand, 16, 20), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.POTATO, randRange(rand, 20, 24), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.CARROT, randRange(rand, 18, 22), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.BEETROOT, randRange(rand, 14, 18), ITEM.EMERALD, 1, 16, 2),
      ], 2);
      const t1 = [
        ...cropsNovice,
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BREAD, randRange(rand, 5, 7), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.APPLE, randRange(rand, 4, 6), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BAKED_POTATO, randRange(rand, 4, 6), 16, 2),
      ];
      const t2 = [
        mkOffer(2, B.PUMPKIN, randRange(rand, 5, 7), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, 1, ITEM.COOKIE, randRange(rand, 10, 14), 16, 5),
        mkOffer(2, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 10, 14), 16, 5),
      ];
      const t3 = [
        mkOffer(3, B.MELON, randRange(rand, 4, 5), ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 2, 3), ITEM.BEETROOT_SOUP, 2, 12, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 2, 4), ITEM.RICE_BOWL, 2, 12, 15),
        mkOffer(4, ITEM.EMERALD, 2, ITEM.MILK_BUCKET, 1, 8, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 3, 4), ITEM.GOLDEN_CARROT, 3, 12, 30),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.GLISTERING_MELON, 1, 12, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'fletcher': {
      const t1 = [
        mkOffer(1, ITEM.STICK, randRange(rand, 26, 32), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.ARROW, randRange(rand, 14, 18), 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 4), ITEM.BOW, 1, 12, 2),
        mkOffer(1, ITEM.FLINT, randRange(rand, 18, 24), ITEM.EMERALD, 1, 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.OAK_PLANKS, randRange(rand, 12, 18), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 10, 16), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.FEATHER, randRange(rand, 6, 10), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.STRING, randRange(rand, 12, 16), ITEM.EMERALD, 1, 16, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.CROSSBOW, 1, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.FEATHER, randRange(rand, 18, 24), ITEM.EMERALD, 1, 16, 20),
        mkOffer(3, ITEM.EMERALD, 2, ITEM.ARROW, 32, 12, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 9, 15), ITEM.BOW, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.BOW, 2, 2) }),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.LEATHER, 6, 12, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 11, 18), ITEM.CROSSBOW, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.CROSSBOW, 2, 2) }),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'butcher': {
      const rawMeatBuys = pickUniqueSubset(rand, [
        mkOffer(1, ITEM.RAW_MEAT, randRange(rand, 7, 11), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.RAW_PORKCHOP, randRange(rand, 6, 10), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.RAW_MUTTON, randRange(rand, 8, 12), ITEM.EMERALD, 1, 16, 2),
      ], 2);
      const cookedMeatSells = pickUniqueSubset(rand, [
        mkOffer(1, ITEM.EMERALD, 1, ITEM.STEAK, randRange(rand, 4, 6), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.COOKED_PORKCHOP, randRange(rand, 4, 6), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.COOKED_MUTTON, randRange(rand, 5, 7), 16, 2),
      ], 2);
      const t1 = [
        ...rawMeatBuys,
        ...cookedMeatSells,
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.COAL, randRange(rand, 13, 17), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.CHARCOAL, randRange(rand, 6, 10), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.LEATHER, randRange(rand, 3, 5), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.EMERALD, 1, rand() < 0.5 ? ITEM.COOKED_PORKCHOP : ITEM.BREAD, randRange(rand, 5, 7), 16, 5),
        mkOffer(2, ITEM.EMERALD, 2, B.SMOKER, 1, 6, 10),
      ];
      const t3 = [
        mkOffer(3, ITEM.DRIED_KELP, randRange(rand, 12, 18), ITEM.EMERALD, 1, 12, 15),
        mkOffer(3, ITEM.EMERALD, 1, ITEM.BAKED_POTATO, randRange(rand, 6, 9), 16, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, 2, ITEM.MILK_BUCKET, 1, 8, 15),
        mkOffer(4, ITEM.EMERALD, 2, rand() < 0.5 ? ITEM.COOKED_PORKCHOP : ITEM.STEAK, 12, 12, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 6, 9), ITEM.GOLDEN_APPLE, 1, 6, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'fisherman': {
      const t1 = [
        mkOffer(1, ITEM.STRING, randRange(rand, 16, 20), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.COAL, randRange(rand, 10, 14), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.COOKED_FISH, randRange(rand, 5, 7), 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 3), B.CAMPFIRE, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 3), ITEM.FISHING_ROD, 1, 12, 2),
      ];
      const t2 = [
        mkOffer(2, ITEM.RAW_FISH, randRange(rand, 10, 14), ITEM.EMERALD, 1, 16, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 2, 4), ITEM.BOAT, 1, 12, 5),
        mkOffer(2, ITEM.EMERALD, 1, B.LANTERN, 2, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.EMERALD, randRange(rand, 7, 12), ITEM.FISHING_ROD, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.FISHING_ROD, 2, 2) }),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 3, 5), ITEM.WATER_BUCKET, 1, 12, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 4, 6), ITEM.BOAT_CHEST, 1, 6, 15),
        mkOffer(4, ITEM.EMERALD, 2, B.OAK_PLANKS, 24, 16, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.BOAT, 1, ITEM.EMERALD, 1, 12, 30),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 12, 19), ITEM.FISHING_ROD, 1, 3, 30, { getStack: rollEnchantedGear(rand, ITEM.FISHING_ROD, 3, 2) }),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'cartographer': {
      const t1 = [
        mkOffer(1, ITEM.PAPER, randRange(rand, 20, 26), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 4, 7), ITEM.COMPASS, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.GLASS, randRange(rand, 6, 10), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.LANTERN, 2, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BREAD, randRange(rand, 4, 6), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, B.GLASS, randRange(rand, 10, 14), ITEM.EMERALD, 1, 16, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 9, 13), ITEM.ORE_SCANNER, 1, 3, 10),
      ];
      const t3 = [
        mkOffer(3, ITEM.COMPASS, 1, ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 2, 4), B.LANTERN, 4, 12, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 3, 5), woolIds[(rand() * woolIds.length) | 0], 4, 12, 15),
        mkOffer(4, ITEM.EMERALD, randRange(rand, 5, 8), B.CARTOGRAPHY_TABLE, 1, 6, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 5, 8), ITEM.BOAT, 1, 6, 30),
        mkOffer(5, ITEM.EMERALD, randRange(rand, 9, 14), ITEM.SADDLE, 1, 3, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'leatherworker': {
      const lPieces = pickUniqueSubset(rand, [ITEM.LEATHER_HELMET, ITEM.LEATHER_CHESTPLATE, ITEM.LEATHER_LEGGINGS, ITEM.LEATHER_BOOTS], 4);
      const t1 = [
        mkOffer(1, ITEM.LEATHER, randRange(rand, 5, 7), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 5), lPieces[0], 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 5), lPieces[1], 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.STRING, randRange(rand, 6, 10), 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 2, ITEM.BUCKET, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.APPLE, randRange(rand, 4, 6), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.FLINT, randRange(rand, 22, 28), ITEM.EMERALD, 1, 12, 10),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 3, 6), lPieces[2], 1, 12, 5),
        mkOffer(2, ITEM.EMERALD, randRange(rand, 3, 6), lPieces[3], 1, 12, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.STRING, randRange(rand, 14, 20), ITEM.EMERALD, 1, 12, 20),
        mkOffer(3, ITEM.EMERALD, randRange(rand, 5, 8), ITEM.LEATHER_CHESTPLATE, 1, 3, 10, { getStack: rollEnchantedGear(rand, ITEM.LEATHER_CHESTPLATE, 2, 2) }),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 5, 8), ITEM.LEATHER_BOOTS, 1, 3, 15, { getStack: rollEnchantedGear(rand, ITEM.LEATHER_BOOTS, 2, 2) }),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 6, 10), ITEM.SADDLE, 1, 6, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'mason': {
      const stoneSell = [B.GRANITE, B.DIORITE, B.ANDESITE];
      const t1 = [
        mkOffer(1, ITEM.CLAY_BALL, randRange(rand, 8, 11), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.BRICKS, randRange(rand, 8, 12), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.STONE_BRICKS, randRange(rand, 10, 14), 16, 2),
        mkOffer(1, B.COBBLESTONE, randRange(rand, 24, 32), ITEM.EMERALD, 1, 16, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 12, 16), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.GLASS, randRange(rand, 6, 8), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, B.STONE, randRange(rand, 18, 22), ITEM.EMERALD, 1, 16, 10),
        mkOffer(2, ITEM.EMERALD, 1, B.SMOOTH_STONE, randRange(rand, 8, 12), 16, 5),
      ];
      const t3 = [
        mkOffer(3, stoneSell[(rand() * stoneSell.length) | 0], randRange(rand, 14, 18), ITEM.EMERALD, 1, 16, 20),
        mkOffer(3, ITEM.EMERALD, 1, B.TERRACOTTA, randRange(rand, 8, 12), 16, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, 1, B.ORANGE_TERRACOTTA, randRange(rand, 6, 10), 12, 15),
        mkOffer(4, ITEM.EMERALD, 1, B.BLUE_TERRACOTTA, randRange(rand, 6, 10), 12, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, 1, B.QUARTZ_BLOCK, randRange(rand, 3, 5), 12, 30),
        mkOffer(5, ITEM.EMERALD, 1, B.MARBLE, randRange(rand, 4, 6), 12, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    case 'shepherd': {
      const wPick = pickUniqueSubset(rand, woolIds, 5);
      const bPick = pickUniqueSubset(rand, bedItemIds, 3);
      const t1 = [
        mkOffer(1, wPick[0], randRange(rand, 14, 18), ITEM.EMERALD, 1, 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 2, 3), ITEM.SHEARS, 1, 12, 2),
        mkOffer(1, ITEM.EMERALD, 1, wPick[1], randRange(rand, 3, 5), 16, 2),
        mkOffer(1, ITEM.EMERALD, randRange(rand, 3, 4), bPick[0], 1, 12, 2),
      ];
      addSupplements(t1, 1, [
        mkOffer(1, ITEM.EMERALD, 1, ITEM.BREAD, randRange(rand, 4, 6), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, B.TORCH, randRange(rand, 10, 14), 16, 2),
        mkOffer(1, ITEM.EMERALD, 1, ITEM.STRING, randRange(rand, 5, 8), 16, 2),
      ], 1);
      const t2 = [
        mkOffer(2, ITEM.EMERALD, 1, wPick[2], randRange(rand, 3, 5), 16, 5),
        mkOffer(2, ITEM.EMERALD, 1, B.CARPET_RED, randRange(rand, 4, 6), 16, 5),
      ];
      const t3 = [
        mkOffer(3, ITEM.EMERALD, randRange(rand, 3, 4), bPick[1], 1, 12, 10),
        mkOffer(3, ITEM.EMERALD, 1, B.CARPET_WHITE, randRange(rand, 4, 6), 16, 10),
      ];
      const t4 = [
        mkOffer(4, ITEM.EMERALD, randRange(rand, 3, 4), bPick[2], 1, 12, 15),
        mkOffer(4, ITEM.EMERALD, 1, wPick[3], randRange(rand, 4, 6), 16, 15),
      ];
      const t5 = [
        mkOffer(5, ITEM.EMERALD, randRange(rand, 2, 3), wPick[4], randRange(rand, 5, 8), 16, 30),
      ];
      return [...t1, ...t2, ...t3, ...t4, ...t5];
    }
    default:
      return [];
  }
}

// Generate an individualized trade list for a villager, re-rolling if identical to an existing
// villager of the same profession in the same village!
export function generateVillagerOffers(seed, professionId, existingSignatures = null) {
  if (professionId === 'unemployed' || professionId === 'nitwit') return [];
  for (let attempt = 0; attempt < 12; attempt++) {
    const rand = mulberry32(((seed >>> 0) ^ Math.imul(attempt + 1, 2654435761)) >>> 0);
    const offers = buildSingleVillagerOffers(rand, professionId);
    const sig = getOfferListSignature(offers);
    if (!existingSignatures || !existingSignatures.has(sig)) {
      if (existingSignatures) existingSignatures.add(sig);
      return offers;
    }
  }
  const rand = mulberry32(((seed >>> 0) ^ 0x9e3779b9) >>> 0);
  return buildSingleVillagerOffers(rand, professionId);
}

// ============================================================================
// PER-VILLAGER REPUTATION, GOSSIP & PRICE PENALTY ENGINE
// ============================================================================
export function createVillagerRep() {
  return {
    minorNeg: 0, // +25 on direct hit, +8 gossip spread within 16m
    majorNeg: 0, // +45 on nearby villager kill within 16m
    minorPos: 0, // +4 per fair trade (small discount up to 25)
    restocksToday: 0,
    lastRestockDay: -1,
  };
}

export function getVillagerRepScore(rep) {
  if (!rep) return 0;
  return (rep.minorPos || 0) - (rep.minorNeg || 0) - (rep.majorNeg || 0) * 2;
}

// Compute adjusted input price for an offer clamped strictly to [1, 64]
export function getAdjustedTradePrice(offer, villager) {
  const base = offer.basePrice;
  const rep = villager?.rep;
  const demandAdj = Math.max(0, Math.floor((offer.demand || 0) * (offer.priceMultiplier || 0.05) * base));
  let repAdj = 0;
  if (rep) {
    const penalty = (rep.minorNeg || 0) + (rep.majorNeg || 0) * 2;
    const discount = (rep.minorPos || 0);
    if (penalty > discount) {
      const netPen = penalty - discount;
      // Direct hit immediately raises prices visibly; killing nearby villager spikes sharply
      repAdj = Math.max(1, Math.round(netPen * (offer.priceMultiplier || 0.12) * Math.max(1, base * 0.25)));
    } else if (discount > penalty) {
      const netDisc = discount - penalty;
      repAdj = -Math.floor(netDisc * 0.12 * Math.max(1, base * 0.15));
    }
  }
  const adjusted = Math.max(1, Math.min(64, base + demandAdj + repAdj));
  return {
    base,
    adjusted,
    isInflated: adjusted > base,
    isDiscounted: adjusted < base,
    isHostile: rep ? ((rep.minorNeg || 0) + (rep.majorNeg || 0) * 2) >= 20 : false,
  };
}

export function applyVillagerHitPenalty(victim, allMobs) {
  if (!victim || victim.kind !== 'villager') return;
  if (!victim.rep) victim.rep = createVillagerRep();
  victim.rep.minorNeg = Math.min(100, victim.rep.minorNeg + 25);
  victim.fleeTimer = 5.5;
  victim.angryTimer = 6.0;
  // Spread smaller minorNeg gossip to other villagers within 16 blocks
  if (allMobs) {
    for (const m of allMobs) {
      if (m === victim || m.kind !== 'villager' || m.hp <= 0) continue;
      if (Math.hypot(m.x - victim.x, m.z - victim.z) <= 16) {
        if (!m.rep) m.rep = createVillagerRep();
        m.rep.minorNeg = Math.min(100, m.rep.minorNeg + 10);
        m.angryTimer = Math.max(m.angryTimer || 0, 3.5);
      }
    }
  }
}

export function applyVillagerKillPenalty(victim, allMobs) {
  if (!victim || victim.kind !== 'villager' || !allMobs) return;
  for (const m of allMobs) {
    if (m === victim || m.kind !== 'villager' || m.hp <= 0) continue;
    if (Math.hypot(m.x - victim.x, m.z - victim.z) <= 16) {
      if (!m.rep) m.rep = createVillagerRep();
      m.rep.majorNeg = Math.min(100, m.rep.majorNeg + 45);
      m.angryTimer = Math.max(m.angryTimer || 0, 8.0);
      m.fleeTimer = Math.max(m.fleeTimer || 0, 6.0);
    }
  }
}

export function decayVillagerReputation(villager, gameDaysDelta) {
  if (!villager || !villager.rep || gameDaysDelta <= 0) return;
  const r = villager.rep;
  if (r.minorNeg > 0) r.minorNeg = Math.max(0, r.minorNeg - gameDaysDelta * 12);
  if (r.majorNeg > 0) r.majorNeg = Math.max(0, r.majorNeg - gameDaysDelta * 6);
  if (r.minorPos > 0) r.minorPos = Math.max(0, r.minorPos - gameDaysDelta * 2);
}

export function restockVillagerOffers(villager, currentDay) {
  if (!villager || !villager.offers || !villager.offers.length) return false;
  if (!villager.rep) villager.rep = createVillagerRep();
  if (villager.rep.lastRestockDay !== currentDay) {
    villager.rep.lastRestockDay = currentDay;
    villager.rep.restocksToday = 0;
  }
  if (villager.rep.restocksToday >= 2) return false;
  let anyRestocked = false;
  for (const o of villager.offers) {
    if (o.uses > 0) {
      if (o.uses >= o.maxUses) o.demand = Math.min(16, (o.demand || 0) + 2);
      else o.demand = Math.max(0, (o.demand || 0) - 1);
      o.uses = 0;
      anyRestocked = true;
    }
  }
  if (anyRestocked) villager.rep.restocksToday++;
  return anyRestocked;
}
