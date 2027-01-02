// ============================================================================
// AETHERCRAFT — Player Physics, Raycast, Combat, Death Drops, Armor & Potions
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, MAT, SEA_LEVEL, CHUNK_HEIGHT,
  MAX_XP_LEVEL, MAX_ARMOR_POINTS, BALANCE_CONFIG, DIFFICULTY, getDifficultyConfig,
  HUNGER_CONFIG,
  xpForNextLevel, getEnchantLevel, getItemEffectiveDamage, getEffectiveMaxDurability,
  getDef, isSolidBlock, isOpaqueBlock, isDoorBlock, isStairBlock, isBedBlock,
  isBedItem, getBedColorByItemId, getBedColorByMeta,
  isLeafBlock, isOreBlock, isCropBlock, isSmeltingStationBlock, isAnvilBlock,
  rollWeightedEnchantBook,
} from './constants.js';
import { FRONT_DIRS, BED_DIRS } from './world.js';
import { applyVillagerHitPenalty, applyVillagerKillPenalty } from './villagers.js';

const EYE_HEIGHT = 1.62;
const CROUCH_EYE_DROP = 0.35;
const PLAYER_H = 1.80;
const PLAYER_CROUCH_H = 1.48;
const PLAYER_R = 0.30;

const ORE_PRIORITY = {
  [B.DIAMOND_ORE]: { name: 'Diamond Ore', rank: 8, col: [0.35, 0.96, 1.0] },
  [B.EMERALD_ORE]: { name: 'Emerald Ore', rank: 7, col: [0.22, 0.95, 0.45] },
  [B.AMETHYST_ORE]: { name: 'Amethyst Ore', rank: 6, col: [0.84, 0.48, 1.0] },
  [B.GOLD_ORE]: { name: 'Gold Ore', rank: 5, col: [1.0, 0.84, 0.25] },
  [B.REDSTONE_ORE]: { name: 'Redstone Ore', rank: 4, col: [1.0, 0.28, 0.25] },
  [B.LAPIS_ORE]: { name: 'Lapis Ore', rank: 3, col: [0.25, 0.56, 1.0] },
  [B.IRON_ORE]: { name: 'Iron Ore', rank: 2, col: [0.85, 0.72, 0.58] },
  [B.COAL_ORE]: { name: 'Coal Ore', rank: 1, col: [0.45, 0.48, 0.54] },
};

const EFFECT_META = {
  haste: { name: 'Haste', color: '#ffd84a' },
  speed: { name: 'Swiftness', color: '#5ce1ff' },
  invisibility: { name: 'Invisibility', color: '#cbd5e1' },
  night_vision: { name: 'Night Vision', color: '#6b7aff' },
  regeneration: { name: 'Regeneration', color: '#f472b6' },
  jump: { name: 'Leaping', color: '#4ade80' },
  water_breathing: { name: 'Water Breathing', color: '#38bdf8' },
  fire_resistance: { name: 'Fire Resistance', color: '#fb923c' },
  absorption: { name: 'Absorption', color: '#facc15' },
  poison: { name: 'Poison', color: '#84cc16', negative: true },
  mining_fatigue: { name: 'Mining Fatigue III', color: '#94a3b8', negative: true },
};

const UNDEAD_KINDS = new Set(['zombie', 'zombie_villager', 'baby_zombie', 'drowned', 'skeleton']);
const ARTHROPOD_KINDS = new Set(['spider', 'cave_spider', 'bee']);
const AQUATIC_KINDS = new Set(['guardian', 'elder_guardian', 'fish', 'drowned']);

const SHEEP_WOOL_BY_COLOR = {
  white: B.WOOL_WHITE,
  pink: B.WOOL_PINK,
  red: B.WOOL_RED,
  blue: B.WOOL_BLUE,
  yellow: B.WOOL_YELLOW,
  green: B.WOOL_GREEN,
  black: B.WOOL_BLACK,
};

// Audited unified mob drop table (all 25 entity kinds, burn-cooked conversion, Looting scaling & accurate gear durability)
export function rollMobDrops(entity, { wasPlayerKill = true, lootingLvl = 0, cooked = false, rng = Math.random } = {}) {
  const effLooting = Math.max(0, lootingLvl | 0);
  const bonus = () => (effLooting > 0 ? Math.floor(rng() * (effLooting + 1)) : 0);
  const rareAdd = effLooting * 0.01;
  const drops = [];
  if (!entity || !entity.kind) return drops;

  switch (entity.kind) {
    case 'sheep': {
      if (!entity.sheared) {
        const woolId = SHEEP_WOOL_BY_COLOR[entity.woolColor] || B.WOOL_WHITE;
        drops.push({ id: woolId, count: 1 + bonus() });
      }
      drops.push({ id: cooked ? ITEM.COOKED_MUTTON : ITEM.RAW_MUTTON, count: 1 + Math.floor(rng() * 2) + bonus() });
      break;
    }
    case 'horse': {
      drops.push({ id: ITEM.LEATHER, count: 1 + Math.floor(rng() * 2) + bonus() });
      if (entity.saddled) drops.push({ id: ITEM.SADDLE, count: 1 });
      break;
    }
    case 'cow':
    case 'deer': {
      drops.push({ id: cooked ? ITEM.STEAK : ITEM.RAW_MEAT, count: 1 + Math.floor(rng() * 2) + bonus() });
      const leatherQty = Math.floor(rng() * 2) + bonus();
      if (leatherQty > 0) drops.push({ id: ITEM.LEATHER, count: leatherQty });
      break;
    }
    case 'pig': {
      // Wild Pig drops Raw Porkchop (or Cooked Porkchop when killed on fire) ONLY — never Beef!
      drops.push({ id: cooked ? ITEM.COOKED_PORKCHOP : ITEM.RAW_PORKCHOP, count: 1 + Math.floor(rng() * 3) + bonus() });
      break;
    }
    case 'fish': {
      drops.push({ id: cooked ? ITEM.COOKED_FISH : ITEM.RAW_FISH, count: 1 + bonus() });
      break;
    }
    case 'bird': {
      drops.push({ id: ITEM.FEATHER, count: 1 + Math.floor(rng() * 2) + bonus() });
      break;
    }
    case 'creeper': {
      drops.push({ id: ITEM.GUNPOWDER, count: 1 + Math.floor(rng() * 2) + bonus() });
      break;
    }
    case 'zombie':
    case 'zombie_villager':
    case 'baby_zombie': {
      drops.push({ id: ITEM.ROTTEN_FLESH, count: 1 + Math.floor(rng() * 2) + bonus() });
      if (wasPlayerKill && rng() < 0.08 + rareAdd) {
        const rarePool = [ITEM.IRON_INGOT, ITEM.CARROT, ITEM.POTATO];
        drops.push({ id: rarePool[Math.floor(rng() * rarePool.length)], count: 1 });
      }
      break;
    }
    case 'drowned': {
      const rfQty = Math.floor(rng() * 3) + bonus();
      if (rfQty > 0) drops.push({ id: ITEM.ROTTEN_FLESH, count: rfQty });
      if (wasPlayerKill && rng() < 0.11 + rareAdd) drops.push({ id: ITEM.GOLD_INGOT, count: 1 });
      // Fair Survival Trident drop from Trident-wielding Drowned (~15% + 3% per Looting level)
      if (wasPlayerKill && entity.hasTrident && rng() < 0.15 + effLooting * 0.03) {
        const maxD = getEffectiveMaxDurability(ITEM.TRIDENT) || 250;
        const randDur = Math.max(12, Math.floor(maxD * (0.18 + rng() * 0.65)));
        drops.push({ id: ITEM.TRIDENT, count: 1, durability: randDur });
      }
      break;
    }
    case 'spider':
    case 'cave_spider': {
      const strQty = Math.floor(rng() * 3) + bonus();
      if (strQty > 0) drops.push({ id: ITEM.STRING, count: strQty });
      if (wasPlayerKill && rng() < 0.34 + rareAdd) drops.push({ id: ITEM.SPIDER_EYE, count: 1 + bonus() });
      break;
    }
    case 'skeleton': {
      drops.push({ id: ITEM.BONE, count: 1 + Math.floor(rng() * 2) + bonus() });
      const arrQty = Math.floor(rng() * 3) + bonus();
      if (arrQty > 0) drops.push({ id: ITEM.ARROW, count: arrQty });
      break;
    }
    case 'raider': {
      // Outpost Raider drops: 0-2 Arrows, rare Emerald or damaged Heavy Crossbow (NEVER Skeleton Bones!)
      const arrowQty = Math.floor(rng() * 3) + bonus();
      if (arrowQty > 0) drops.push({ id: ITEM.ARROW, count: arrowQty });
      if (wasPlayerKill && rng() < 0.25 + rareAdd * 4) {
        drops.push({ id: ITEM.EMERALD, count: 1 });
      }
      if (wasPlayerKill && rng() < 0.085 + rareAdd) {
        const maxCb = getEffectiveMaxDurability(ITEM.CROSSBOW) || 65;
        const randDur = Math.max(8, Math.floor(maxCb * (0.22 + rng() * 0.52)));
        drops.push({ id: ITEM.CROSSBOW, count: 1, durability: randDur });
      }
      break;
    }
    case 'witch': {
      const potPool = [ITEM.POTION_HASTE, ITEM.POTION_SPEED, ITEM.POTION_NIGHT_VISION, ITEM.POTION_INVIS, ITEM.POTION_HEAL];
      drops.push(
        { id: ITEM.SWAMP_WART_ITEM, count: 1 + bonus() },
        { id: ITEM.GLOW_DUST, count: 1 + bonus() },
        { id: ITEM.GLASS_BOTTLE, count: 1 },
      );
      if (wasPlayerKill && rng() < 0.35 + rareAdd) {
        drops.push({ id: potPool[Math.floor(rng() * potPool.length)], count: 1 });
      }
      break;
    }
    case 'vindicator': {
      if (wasPlayerKill && rng() < 0.65 + rareAdd * 4) drops.push({ id: ITEM.EMERALD, count: 1 + bonus() });
      if (wasPlayerKill && rng() < 0.085 + rareAdd) {
        const maxAx = getEffectiveMaxDurability(ITEM.IRON_AXE) || 30;
        const axDur = Math.max(6, Math.floor(maxAx * (0.30 + rng() * 0.55)));
        drops.push({ id: ITEM.IRON_AXE, count: 1, durability: axDur });
      }
      break;
    }
    case 'evoker': {
      // GUARANTEED 100% Totem of Undying drop!
      drops.push({ id: ITEM.TOTEM_OF_UNDYING, count: 1 });
      if (wasPlayerKill && rng() < 0.65 + rareAdd * 4) drops.push({ id: ITEM.EMERALD, count: 1 + bonus() });
      break;
    }
    case 'elder_guardian': {
      // GUARANTEED 100% Wet Sponge drop!
      drops.push({ id: B.WET_SPONGE, count: 1 });
      const shards = Math.floor(rng() * 3) + bonus();
      if (shards > 0) drops.push({ id: ITEM.PRISMARINE_SHARD, count: shards });
      if (rng() < 0.40 + rareAdd * 3) drops.push({ id: ITEM.PRISMARINE_CRYSTALS, count: 1 + bonus() });
      else if (rng() < 0.5) drops.push({ id: cooked ? ITEM.COOKED_FISH : ITEM.RAW_FISH, count: 1 + bonus() });
      break;
    }
    case 'guardian': {
      const shards = Math.floor(rng() * 3) + bonus();
      if (shards > 0) drops.push({ id: ITEM.PRISMARINE_SHARD, count: shards });
      if (rng() < 0.40 + rareAdd * 3) drops.push({ id: ITEM.PRISMARINE_CRYSTALS, count: 1 + bonus() });
      if (rng() < 0.40) drops.push({ id: cooked ? ITEM.COOKED_FISH : ITEM.RAW_FISH, count: 1 + bonus() });
      break;
    }
    case 'boat': {
      drops.push({ id: entity.hasChest ? ITEM.BOAT_CHEST : ITEM.BOAT, count: 1 });
      break;
    }
    case 'vex':
    case 'bee':
    case 'villager':
    default:
      // Vex (3 XP), Bee (1-3 XP), Villager (0 XP): intentionally drop 0 items
      break;
  }
  return drops;
}

export class Player {
  constructor(world, inventory, audio, renderer) {
    this.world = world;
    this.inv = inventory;
    this.audio = audio;
    this.renderer = renderer;

    // Strict 2-option Difficulty Mode: ALWAYS defaults to Normal on fresh start / reload / new world!
    this.difficulty = DIFFICULTY.NORMAL;
    if (this.world) this.world.difficulty = DIFFICULTY.NORMAL;

    // Spawn gently on surface near (0, 0) looking southeast toward the Frontier Village!
    const col = world.sampler.sampleColumn(0, 0);
    const spawnY = Math.max(SEA_LEVEL + 2, col.height + 2);
    this.x = 0.5;
    this.y = spawnY;
    this.z = 0.5;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 0.78;   // angled straight toward the Frontier Village & sunlit valley!
    this.pitch = -0.05;

    this.onGround = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.onLadder = false;
    this.descendingStairs = false;
    this.creative = false;
    this.flying = false;
    this.sprinting = false;
    this.crouching = false;
    this.crouchOffset = 0;
    this.ridingEntity = null;
    this.sleeping = null;
    this.cameraRoll = 0;
    this._boatSplashTimer = 0;
    this._dismountCooldown = 0;
    this.cameraMode = 0; // 0 = 1st Person, 1 = 3rd Person (Back), 2 = 3rd Person (Front)
    this.thirdPerson = false;

    // Survival stats, Saturation, Starvation, Absorption & XP System (Max Level 100!)
    this.health = 20;
    this.maxHealth = 20;
    this.absorption = 0;
    this.hunger = HUNGER_CONFIG.maxHunger;
    this.maxHunger = HUNGER_CONFIG.maxHunger;
    this.saturation = 0.0;
    this.hungerDrainAcc = 0.0;
    this.exhaustion = 0.0;
    this.starveTimer = 0;
    this.hungerPulseTimer = 0;
    this.oxygen = 10;
    this.maxOxygen = 10;
    this.drownTickTimer = 0;
    this.xpLevel = 0;
    this.xpProgress = 0; // 0 .. xpForNextLevel(xpLevel)
    this.respawnPoint = null;
    this.fallStartY = spawnY;
    this.hungerTimer = 0;
    this.regenTimer = 0;
    this.fireDmgTimer = 0;
    this.burnTimer = 0;
    this.burnTickTimer = 0;
    this.poisonTickTimer = 0;
    this.campfireDmgTimer = 0;
    this.cactusCooldown = 0;
    this._plateCooldown = 0;
    this.potionRegenTimer = 0;
    this.shieldDisabledTimer = 0;

    // Active Potion / Status Effects (effectKey -> remaining seconds)
    this.effects = {};
    this.nightVisionLevel = 0;
    this.isInvisible = false;
    this.totemPopupTimer = 0;
    this.elderCurseTimer = 0;

    // Hold-to-eat / drink rhythm state (never instant on single tap!)
    this.eating = null;

    // Ranged weapons (Bow, Hold-to-Charge Crossbow, Hold-to-Throw Trident, Fishing Rod) & Shield blocking
    this.shieldBlocking = false;
    this.bowDrawing = false;
    this.bowDrawTime = 0;
    this.bowCharge = 0;
    this.bowHand = null; // 'main' | 'offhand' | null

    this.crossbowDrawing = false;
    this.crossbowDrawTime = 0;
    this.crossbowLoading = false; // legacy mirror of crossbowDrawing
    this.crossbowCharge = 0;
    this.crossbowLoaded = false;
    this.crossbowHand = null;
    this._crossbowClickStage = 0;

    this.tridentDrawing = false;
    this.tridentDrawTime = 0;
    this.tridentCharge = 0;
    this.tridentHand = null;
    this.riptideTimer = 0;
    this.riptideLvl = 0;
    this.riptideHitIds = new Set();

    this.fishingBobber = null;
    this.shearsSnipTimer = 0;

    // Mining, combat & animation state
    this.targetHit = null;
    this.targetEntity = null;
    this.lastHitEntity = null;
    this.lastHitEntityTimer = 0;
    this.hitMarkerTimer = 0;
    this.lastDamagePopup = null;
    this.attackCooldown = 0;
    this.notePitch = 0;
    this.miningPos = null;
    this.miningHint = null;
    this.breakProgress = 0;
    this.hitSoundTimer = 0;
    this.swingProg = 0;
    this.swinging = false;
    this.walkBob = 0;
    this.stepDist = 0;
    this.fovOffset = 0;
    this.placeCooldown = 0;

    // Active pressure plates & primed TNT queue + world audio/particle hooks
    this._activePlates = new Set();
    this.primedTnt = [];
    this.world.onIgniteTNT = (tx, ty, tz, fuse = 4.0) => this.primeTnt(tx, ty, tz, fuse);
    this.world.onPlaySound = (name, pitch = 1.0) => this.audio?.playSound?.(name, pitch);
    this.world.onSpawnParticles = (x, y, z, blockId, count = 10) => this.renderer?.spawnBlockParticles?.(x, y, z, blockId, count);
  }

  setDifficulty(mode) {
    const next = mode === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
    this.difficulty = next;
    if (this.world) this.world.difficulty = next;
    return next;
  }

  getDifficultyConfig() {
    return getDifficultyConfig(this.difficulty);
  }

  _drainHunger(amount) {
    if (this.creative || amount <= 0) return;
    if (this.saturation > 0) {
      const absorb = Math.min(this.saturation, amount);
      this.saturation = Math.max(0, this.saturation - absorb);
      if (this.saturation < 1e-6) this.saturation = 0;
      amount -= absorb;
    }
    if (amount > 0 && this.hunger > 0) {
      const step = HUNGER_CONFIG.stepSize || 1.0;
      this.hungerDrainAcc = (this.hungerDrainAcc || 0) + amount;
      if (this.hungerDrainAcc >= step - 1e-9) {
        const steps = Math.floor((this.hungerDrainAcc + 1e-9) / step);
        this.hungerDrainAcc = Math.max(0, this.hungerDrainAcc - steps * step);
        this.hunger = Math.max(0, this.hunger - steps * step);
        if (this.hunger <= 0) this.hungerDrainAcc = 0;
        if (this.hunger <= HUNGER_CONFIG.sprintLockThreshold + 1e-4) this.sprinting = false;
      }
      this.exhaustion = this.hungerDrainAcc;
    }
  }

  cycleCameraMode() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    this.thirdPerson = this.cameraMode !== 0;
    return this.cameraMode === 0 ? '1st Person' : (this.cameraMode === 1 ? '3rd Person (Back)' : '3rd Person (Front)');
  }

  // Authentic Minecraft reach distances (4.5m Survival / 5.0m Creative blocks; 3.2m Survival melee)
  getBlockReach() {
    return this.creative ? 5.0 : 4.5;
  }

  getMeleeReach(isTouchTap = false) {
    return this.creative ? 4.5 : (isTouchTap ? 3.5 : 3.2);
  }

  getPlayerHeight() {
    if (this.ridingEntity) return this.ridingEntity.kind === 'boat' ? 1.38 : 2.25;
    return this.crouching ? PLAYER_CROUCH_H : PLAYER_H;
  }

  getEyePos() {
    if (this.sleeping) {
      const s = this.sleeping;
      const t = Math.min(1, s.timer / 0.45);
      const ease = 1 - Math.pow(1 - t, 3);
      return [
        s.startEye[0] + (s.bedEye[0] - s.startEye[0]) * ease,
        s.startEye[1] + (s.bedEye[1] - s.startEye[1]) * ease,
        s.startEye[2] + (s.bedEye[2] - s.startEye[2]) * ease,
      ];
    }
    if (this.ridingEntity) {
      if (this.ridingEntity.kind === 'boat') {
        const b = this.ridingEntity;
        return [b.x + Math.sin(b.yaw) * 0.14, b.y + 1.08, b.z + Math.cos(b.yaw) * 0.14];
      }
      return [this.x, this.y + EYE_HEIGHT + 0.42, this.z];
    }
    return [this.x, this.y + EYE_HEIGHT - this.crouchOffset, this.z];
  }

  startSleeping(bx, by, bz, onComplete) {
    if (this.sleeping) return false;
    if (this.ridingEntity) this.dismountHorse();
    this.cancelEating();
    this.bowDrawing = false;
    this.crossbowDrawing = false;
    this.tridentDrawing = false;
    this.flying = false;
    this.sprinting = false;
    this.crouching = false;
    this.crouchOffset = 0;
    this.vx = this.vy = this.vz = 0;

    // Locate linked BED_HEAD & BED_FOOT so camera rests on the pillow looking toward the foot!
    const id = this.world.getBlock(bx, by, bz);
    const meta = this.world.getMeta(bx, by, bz);
    const facing = meta & 3;
    const [dx, dz] = BED_DIRS[facing] || [0, -1];
    let headX = bx, headZ = bz, footX = bx, footZ = bz;
    if (id === B.BED_FOOT) {
      footX = bx; footZ = bz;
      headX = bx + dx; headZ = bz + dz;
    } else {
      headX = bx; headZ = bz;
      footX = bx - dx; footZ = bz - dz;
    }

    // Look from pillow toward the foot of the bed with cozy wide-angle lying perspective!
    const lookDx = footX - headX;
    const lookDz = footZ - headZ;
    const targetYaw = Math.atan2(lookDx, lookDz) + 0.14;
    const startEye = this.getEyePos();
    const bedEye = [headX + 0.5, by + 0.72, headZ + 0.5];

    // Precompute a safe open standing tile adjacent to the bed for waking up cleanly
    let wakePos = [this.x, this.y, this.z];
    const candidates = [
      [headX - dz, headZ + dx], [headX + dz, headZ - dx],
      [footX - dz, footZ + dx], [footX + dz, footZ - dx],
      [footX - dx, footZ - dz], [headX + dx, headZ + dz],
    ];
    for (const [cx, cz] of candidates) {
      const floor = this.world.getBlock(cx, by - 1, cz);
      if (isSolidBlock(floor) && !this._collidesAt(cx + 0.5, by + 0.02, cz + 0.5, PLAYER_H)) {
        wakePos = [cx + 0.5, by + 0.02, cz + 0.5];
        break;
      }
    }

    this.sleeping = {
      bx, by, bz,
      headX, headZ, footX, footZ,
      timer: 0,
      duration: 2.75,
      startEye,
      bedEye,
      startYaw: this.yaw,
      startPitch: this.pitch,
      targetYaw,
      targetPitch: 0.14,
      wakePos,
      onComplete,
    };
    return true;
  }

  wakeUp(completed = false, onToast = null) {
    if (!this.sleeping) return false;
    const s = this.sleeping;
    this.sleeping = null;
    this.cameraRoll = 0;
    this.fovOffset = 0;
    this.x = s.wakePos[0];
    this.y = s.wakePos[1];
    this.z = s.wakePos[2];
    this.vx = this.vy = this.vz = 0;
    this.fallStartY = this.y;
    this.pitch = 0;
    this._dismountCooldown = 0.25;
    if (completed) {
      this.health = Math.min(this.maxHealth, this.health + 4);
      if (onToast) onToast('Good morning! Respawn point set.');
    } else if (onToast) {
      onToast('Left bed.');
    }
    return true;
  }

  placeBoat(hasChest = false, onToast = null) {
    if (!this.renderer) return false;
    const fHit = this.raycast(this.getBlockReach(), true);
    if (!fHit) {
      if (onToast) onToast('Aim at Water, Ice, or ground to place your Boat!');
      return false;
    }
    let sx, sy, sz;
    if (fHit.id === B.WATER) {
      let waterTop = fHit.y;
      while (waterTop < CHUNK_HEIGHT - 2 && this.world.getBlock(fHit.x, waterTop + 1, fHit.z) === B.WATER) waterTop++;
      sx = fHit.x + 0.5;
      sy = waterTop + 0.84;
      sz = fHit.z + 0.5;
    } else {
      sx = fHit.x + fHit.nx + 0.5;
      sy = fHit.y + fHit.ny + 0.04;
      sz = fHit.z + fHit.nz + 0.5;
      if (isSolidBlock(this.world.getBlock(Math.floor(sx), Math.floor(sy), Math.floor(sz)))) {
        if (onToast) onToast('Not enough space to place Boat here!');
        return false;
      }
    }

    let chestKey = null;
    if (hasChest) {
      chestKey = `boat_chest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.world.chests.set(chestKey, new Array(27).fill(null));
    }
    const boat = this.renderer._makeMob('boat', sx, sy, sz, {
      yaw: this.yaw,
      hasChest,
      chestKey,
    });
    this.renderer.entities.push(boat);
    if (!this.creative) this.inv.consumeHeld(1);
    this.triggerSwing();
    this.audio?.playPlace?.(fHit.id === B.WATER ? MAT.WATER : MAT.WOOD);
    if (fHit.id === B.WATER) {
      this.renderer.spawnHitParticles(sx, sy + 0.05, sz, [0.55, 0.84, 1.0], 10);
    }
    if (this.onInventoryChanged) this.onInventoryChanged();
    if (onToast) onToast(`Placed ${hasChest ? 'Boat with Chest' : 'Wooden Boat'}! Right-click to board.`);
    return boat;
  }

  boardBoat(boat, onToast = null) {
    if (!boat || boat.kind !== 'boat' || boat.hp <= 0 || this.ridingEntity) return false;
    this.ridingEntity = boat;
    boat.rider = this;
    this.x = boat.x;
    this.y = boat.y;
    this.z = boat.z;
    this.vx = boat.vx || 0;
    this.vz = boat.vz || 0;
    this.vy = 0;
    this.flying = false;
    this.sprinting = false;
    this.crouching = false;
    this.crouchOffset = 0;
    this.fallStartY = boat.y;
    this._dismountCooldown = 0.35;
    this.audio?.playPlace?.(MAT.WOOD);
    if (onToast) onToast(`Boarded ${boat.hasChest ? 'Boat with Chest' : 'Wooden Boat'}! W/A/S/D to row · Shift to dismount`);
    return true;
  }

  dismountHorse(onToast = null) {
    if (!this.ridingEntity) return false;
    const mount = this.ridingEntity;
    const isBoat = mount.kind === 'boat';
    mount.rider = null;
    this.ridingEntity = null;
    this._dismountCooldown = 0.35;

    if (isBoat) {
      // Smart dry-shore dismount: prefer nearest dry solid shore tile within ~2.4m before stepping beside boat!
      let placed = false;
      const bx0 = Math.floor(mount.x), by0 = Math.floor(mount.y), bz0 = Math.floor(mount.z);
      let bestDist = Infinity;
      let bestPos = null;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dz === 0) continue;
          for (let dy = -1; dy <= 1; dy++) {
            const tx = bx0 + dx, ty = by0 + dy, tz = bz0 + dz;
            const floor = this.world.getBlock(tx, ty - 1, tz);
            if (!isSolidBlock(floor)) continue;
            if (this.world.getBlock(tx, ty, tz) === B.WATER) continue;
            if (!this._collidesAt(tx + 0.5, ty + 0.04, tz + 0.5, PLAYER_H)) {
              const d = Math.hypot((tx + 0.5) - mount.x, (tz + 0.5) - mount.z);
              if (d < bestDist) {
                bestDist = d;
                bestPos = [tx + 0.5, ty + 0.04, tz + 0.5];
              }
            }
          }
        }
      }
      if (bestPos) {
        this.x = bestPos[0];
        this.y = bestPos[1];
        this.z = bestPos[2];
        placed = true;
      }
      if (!placed) {
        const sideOffsets = [
          [Math.cos(mount.yaw) * 1.15, -Math.sin(mount.yaw) * 1.15],
          [-Math.cos(mount.yaw) * 1.15, Math.sin(mount.yaw) * 1.15],
          [0, 0],
        ];
        for (const [ox, oz] of sideOffsets) {
          if (!this._collidesAt(mount.x + ox, mount.y + 0.45, mount.z + oz, PLAYER_H)) {
            this.x = mount.x + ox;
            this.y = mount.y + 0.45;
            this.z = mount.z + oz;
            break;
          }
        }
      }
    } else {
      // Try placing player slightly to the side of the horse so they don't overlap
      const sideOffsets = [
        [Math.cos(this.yaw) * 1.15, -Math.sin(this.yaw) * 1.15],
        [-Math.cos(this.yaw) * 1.15, Math.sin(this.yaw) * 1.15],
        [0, 0],
      ];
      for (const [ox, oz] of sideOffsets) {
        if (!this._collidesAt(mount.x + ox, mount.y + 0.05, mount.z + oz, PLAYER_H)) {
          this.x = mount.x + ox;
          this.y = mount.y + 0.05;
          this.z = mount.z + oz;
          break;
        }
      }
    }
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.fallStartY = this.y;
    if (onToast) onToast(isBoat ? 'Dismounted Boat' : 'Dismounted Horse');
    return true;
  }

  getForward() {
    return [
      Math.cos(this.pitch) * Math.sin(this.yaw),
      Math.sin(this.pitch),
      Math.cos(this.pitch) * Math.cos(this.yaw),
    ];
  }

  getFacingIndex() {
    // 0 = North (-Z), 1 = East (+X), 2 = South (+Z), 3 = West (-X) — matches BED_DIRS & STAIRS
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    if (Math.abs(fx) >= Math.abs(fz)) return fx > 0 ? 1 : 3;
    return fz > 0 ? 2 : 0;
  }

  getFrontFacingAwayFromPlayer() {
    // Matches FRONT_DIRS: 0 = South (+Z), 1 = West (-X), 2 = North (-Z), 3 = East (+X)
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    if (Math.abs(fx) >= Math.abs(fz)) return fx > 0 ? 3 : 1;
    return fz > 0 ? 0 : 2;
  }

  getFrontFacingTowardPlayer() {
    return (this.getFrontFacingAwayFromPlayer() + 2) & 3;
  }

  // ---- XP Leveling (Max Level 100) + Mending Repair + Physical 3D XP Orbs ----
  getXPProgressRatio() {
    if (this.xpLevel >= MAX_XP_LEVEL) return 1.0;
    const req = xpForNextLevel(this.xpLevel);
    return req > 0 ? Math.max(0, Math.min(1, this.xpProgress / req)) : 0;
  }

  addXP(amount) {
    if (amount <= 0) return;
    // Mending intercepts incoming XP to repair damaged held/offhand/worn gear first!
    let rem = this.inv.repairWithMending(amount);
    if (rem <= 0) {
      if (this.onInventoryChanged) this.onInventoryChanged();
      return;
    }
    if (this.xpLevel >= MAX_XP_LEVEL) {
      this.xpProgress = 0;
      return;
    }
    const prevLvl = this.xpLevel;
    this.xpProgress += rem;
    while (this.xpLevel < MAX_XP_LEVEL) {
      const need = xpForNextLevel(this.xpLevel);
      if (this.xpProgress >= need) {
        this.xpProgress -= need;
        this.xpLevel++;
      } else {
        break;
      }
    }
    if (this.xpLevel >= MAX_XP_LEVEL) {
      this.xpLevel = MAX_XP_LEVEL;
      this.xpProgress = 0;
    }
    if (this.xpLevel > prevLvl) {
      this.audio?.playNote?.(this.xpLevel % 12);
      if (this.onToast) {
        this.onToast(this.xpLevel >= MAX_XP_LEVEL
          ? `Reached MAX Level ${MAX_XP_LEVEL}!`
          : `Level Up! XP Level ${this.xpLevel}`);
      }
    }
  }

  spawnXPOrbs(x, y, z, totalXP) {
    if (!this.world?.xpOrbs || totalXP <= 0) return;
    let rem = Math.max(1, Math.round(totalXP));
    while (rem > 0 && this.world.xpOrbs.length < 160) {
      const val = rem > 5 ? Math.min(5, Math.ceil(rem / 2)) : rem;
      rem -= val;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.2;
      this.world.xpOrbs.push({
        x, y: y + 0.35, z,
        vx: Math.cos(ang) * spd,
        vy: 2.8 + Math.random() * 2.4,
        vz: Math.sin(ang) * spd,
        value: val,
        age: 0,
      });
    }
  }

  _tickXPOrbs(dt) {
    const orbs = this.world.xpOrbs;
    if (!orbs || orbs.length === 0) return;
    let collected = 0;
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.age += dt;
      if (o.age > 120) { orbs.splice(i, 1); continue; }
      o.vy = Math.max(-16, o.vy - 18.0 * dt);
      o.x += o.vx * dt;
      o.z += o.vz * dt;
      const ny = o.y + o.vy * dt;
      if (isSolidBlock(this.world.getBlock(Math.floor(o.x), Math.floor(ny), Math.floor(o.z))) && o.vy <= 0) {
        o.y = Math.floor(ny) + 1.05;
        o.vy = 0;
        o.vx *= Math.max(0, 1 - dt * 7);
        o.vz *= Math.max(0, 1 - dt * 7);
      } else {
        o.y = Math.max(1.2, ny);
      }
      const dx = this.x - o.x;
      const dy = (this.y + 0.9) - o.y;
      const dz = this.z - o.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 5.2 && dist > 0.01) {
        const pull = Math.min(1, dt * 10.5);
        o.x += dx * pull;
        o.y += dy * pull;
        o.z += dz * pull;
      }
      if (dist < 1.25) {
        collected += o.value;
        orbs.splice(i, 1);
      }
    }
    if (collected > 0) {
      this.addXP(collected);
      this.audio?.playPickup?.();
    }
  }

  primeTnt(bx, by, bz, fuse = 4.0) {
    if (this.world.getBlock(bx, by, bz) !== B.TNT) return false;
    this.world.setBlock(bx, by, bz, B.AIR, true);
    const ang = Math.random() * Math.PI * 2;
    this.primedTnt.push({
      x: bx, y: by, z: bz,
      vx: Math.cos(ang) * 0.65,
      vy: 3.4,
      vz: Math.sin(ang) * 0.65,
      fuse,
      maxFuse: fuse,
    });
    this.audio?.playItemSizzle?.();
    return true;
  }

  // Unified blast handler for TNT AND Creeper explosions (scales by Difficulty & Blast Protection, drops physical items!)
  explodeAt(cx, cy, cz, radius = 3.8, maxDamage = 14, source = 'explosion') {
    this.audio?.playExplosion?.();
    this.renderer?.spawnExplosionParticles?.(cx, cy, cz);
    const ri = Math.ceil(radius) + 1;
    let droppedInBlast = 0;
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dz = -ri; dz <= ri; dz++) {
        for (let dx = -ri; dx <= ri; dx++) {
          const d = Math.hypot(dx, dy, dz);
          if (d <= radius + (Math.random() - 0.5) * 0.85) {
            const bx = Math.floor(cx) + dx, by = Math.floor(cy) + dy, bz = Math.floor(cz) + dz;
            if (by <= 0 || by >= CHUNK_HEIGHT - 1) continue;
            const bid = this.world.getBlock(bx, by, bz);
            if (bid === B.AIR || bid === B.BEDROCK || bid === B.OBSIDIAN || bid === B.ENCHANT_TABLE || bid === B.SPAWNER || isAnvilBlock(bid)) continue;
            if (bid === B.TNT) {
              this.world.setBlock(bx, by, bz, B.AIR, true);
              const chainFuse = 0.5 + Math.random() * 1.0;
              this.primedTnt.push({ x: bx, y: by, z: bz, vx: (Math.random() - 0.5) * 1.2, vy: 3.6, vz: (Math.random() - 0.5) * 1.2, fuse: chainFuse, maxFuse: chainFuse });
            } else if (bid === B.CHEST || bid === B.BARREL) {
              const key = `${bx},${by},${bz}`;
              const chestSlots = this.world.chests.get(key);
              if (chestSlots) {
                for (const st of chestSlots) {
                  if (st && st.id && st.count > 0) this.world.spawnDroppedItem(bx + 0.5, by + 0.5, bz + 0.5, st);
                }
                this.world.chests.delete(key);
              }
              this.world.setBlock(bx, by, bz, B.AIR, true);
              this.world.spawnDroppedItem(bx + 0.5, by + 0.4, bz + 0.5, { id: bid, count: 1 });
            } else if (isBedBlock(bid)) {
              const res = this.world.breakLinkedBed(bx, by, bz);
              if (res) this.world.spawnDroppedItem(bx + 0.5, by + 0.4, bz + 0.5, { id: res.dropItemId, count: 1 });
            } else {
              const def = BLOCKS[bid];
              this.world.setBlock(bx, by, bz, B.AIR, true);
              if (def && def.drop && def.drop !== B.AIR && droppedInBlast < 28 && (isOreBlock(bid) || Math.random() < 0.35)) {
                this.world.spawnDroppedItem(bx + 0.5, by + 0.45, bz + 0.5, { id: def.drop, count: def.dropCount || 1 });
                droppedInBlast++;
              }
            }
          }
        }
      }
    }

    // Damage nearby mobs inside blast radius
    const ents = this.renderer?.entities || [];
    const blastRange = radius * 2.1;
    for (let ei = ents.length - 1; ei >= 0; ei--) {
      const e = ents[ei];
      if (!e || e.hp <= 0) continue;
      const distE = Math.hypot(e.x - (cx + 0.5), e.y - cy, e.z - (cz + 0.5));
      if (distE < blastRange) {
        const frac = 1 - distE / blastRange;
        this._damageMob(e, Math.max(2, Math.round(frac * maxDamage * 1.15)), false, e.x - (cx + 0.5), e.z - (cz + 0.5), 0);
      }
    }

    // Knockback & damage player (Blast Protection reduces knockback by 15%/lvl; Hard scales blast DMG 1.5x!)
    const distP = Math.hypot(this.x - (cx + 0.5), this.y - cy, this.z - (cz + 0.5));
    if (distP < blastRange) {
      const frac = 1 - distP / blastRange;
      const blastProtLvl = this.inv.getMaxArmorEnchantLevel('blast_protection');
      const kbScale = Math.max(0.25, 1.0 - 0.15 * blastProtLvl);
      this.vy += frac * 7.5 * kbScale;
      const kx = this.x - (cx + 0.5), kz = this.z - (cz + 0.5);
      const kl = Math.hypot(kx, kz) || 1;
      this.vx += (kx / kl) * frac * 9.0 * kbScale;
      this.vz += (kz / kl) * frac * 9.0 * kbScale;
      if (!this.creative) {
        const diffMult = this.getDifficultyConfig().hostileDamageMult || 1.0;
        const scaledDmg = Math.max(1, Math.round(frac * maxDamage * diffMult));
        this.takeDamage(scaledDmg, source, { x: cx + 0.5, y: cy + 0.5, z: cz + 0.5 });
      }
    }
  }

  hasEffect(key) {
    return (this.effects[key] || 0) > 0;
  }

  applyStatusEffect(key, durationSec, extra = {}) {
    if (!key || durationSec <= 0) return;
    this.effects[key] = Math.max(this.effects[key] || 0, durationSec);
    if (key === 'invisibility') this.isInvisible = true;
    if (key === 'water_breathing') this.oxygen = this.maxOxygen;
    if (key === 'absorption' && extra.amount) this.absorption = Math.max(this.absorption, extra.amount);
    if (key === 'mining_fatigue' && extra.elderCurse) {
      this.elderCurseTimer = 2.6;
      this.audio?.playElderCurse?.();
      if (this.onToast) this.onToast('Elder Guardian inflicted Mining Fatigue III (5m)! Drink a Milk Bucket to cure.');
    }
  }

  applyIgnite(seconds) {
    if (this.creative || this.hasEffect('fire_resistance')) return;
    const fpLvl = this.inv.getMaxArmorEnchantLevel('fire_protection');
    const reduced = seconds * Math.max(0.2, 1 - 0.15 * fpLvl);
    this.burnTimer = Math.max(this.burnTimer, reduced);
  }

  clearAllEffects() {
    this.effects = {};
    this.absorption = 0;
    this.isInvisible = false;
    this.elderCurseTimer = 0;
    this.poisonTickTimer = 0;
    this.potionRegenTimer = 0;
  }

  getActiveEffects() {
    const list = [];
    for (const [key, secs] of Object.entries(this.effects)) {
      if (secs > 0 && EFFECT_META[key]) {
        list.push({
          key,
          name: EFFECT_META[key].name,
          color: EFFECT_META[key].color,
          negative: Boolean(EFFECT_META[key].negative),
          remaining: secs,
        });
      }
    }
    return list;
  }

  applyPotionEffect(itemDef, onToast = null) {
    if (!itemDef || !itemDef.potionEffect) return false;
    const eff = itemDef.potionEffect;
    if (eff === 'healing') {
      this.health = Math.min(this.maxHealth, this.health + 10);
      if (this.renderer?.spawnHitParticles) {
        this.renderer.spawnHitParticles(this.x, this.y + 1.2, this.z, [1.0, 0.30, 0.42], 14);
      }
      if (onToast) onToast(`Drank ${itemDef.name} (+10 HP)!`);
      return true;
    }
    this.effects[eff] = Math.max(this.effects[eff] || 0, itemDef.potionDuration || 180);
    if (eff === 'invisibility') this.isInvisible = true;
    if (eff === 'water_breathing') this.oxygen = this.maxOxygen;
    if (this.renderer?.spawnHitParticles) {
      this.renderer.spawnHitParticles(this.x, this.y + 1.2, this.z, [0.72, 0.52, 1.0], 14);
    }
    if (onToast) onToast(`Active: ${itemDef.name} — ${itemDef.potionDesc || ''}`);
    return true;
  }

  _tickEffects(dt) {
    for (const key of Object.keys(this.effects)) {
      this.effects[key] -= dt;
      if (this.effects[key] <= 0) {
        delete this.effects[key];
        if (key === 'absorption') this.absorption = 0;
      }
    }
    if (!this.hasEffect('absorption') && this.absorption > 0) this.absorption = 0;
    if (this.totemPopupTimer > 0) this.totemPopupTimer = Math.max(0, this.totemPopupTimer - dt);
    if (this.elderCurseTimer > 0) this.elderCurseTimer = Math.max(0, this.elderCurseTimer - dt);
    if (this.shieldDisabledTimer > 0) this.shieldDisabledTimer = Math.max(0, this.shieldDisabledTimer - dt);
    if (this.hungerPulseTimer > 0) this.hungerPulseTimer = Math.max(0, this.hungerPulseTimer - dt);
    if (this.shearsSnipTimer > 0) this.shearsSnipTimer = Math.max(0, this.shearsSnipTimer - dt);

    this.isInvisible = this.hasEffect('invisibility');
    const nvTarget = this.hasEffect('night_vision') ? 1.0 : 0.0;
    this.nightVisionLevel += (nvTarget - this.nightVisionLevel) * Math.min(1, dt * 4.5);

    if (this.hasEffect('regeneration') && this.health < this.maxHealth) {
      this.potionRegenTimer += dt;
      if (this.potionRegenTimer >= 1.25) {
        this.potionRegenTimer = 0;
        this.health = Math.min(this.maxHealth, this.health + 1);
      }
    } else {
      this.potionRegenTimer = 0;
    }

    // Poison effect (Cave Spider): 1 DMG every 1.25s, strictly stops at 1 HP (0.5 heart) — never lethal!
    if (this.hasEffect('poison') && !this.creative && !BALANCE_CONFIG.godMode) {
      this.poisonTickTimer += dt;
      if (this.poisonTickTimer >= 1.25) {
        this.poisonTickTimer = 0;
        if (this.health > 1) {
          this.health = Math.max(1, Math.round((this.health - 1) * 10) / 10);
          this.renderer.damageFlash = Math.max(this.renderer.damageFlash || 0, 0.42);
          this.audio?.playHurt?.();
        }
      }
    } else {
      this.poisonTickTimer = 0;
    }

    // Burning after-tick (extinguished in water or with Fire Resistance)
    if (this.burnTimer > 0) {
      if (this.inWater || this.hasEffect('fire_resistance') || this.creative) {
        this.burnTimer = 0;
        this.burnTickTimer = 0;
      } else {
        this.burnTimer = Math.max(0, this.burnTimer - dt);
        this.burnTickTimer += dt;
        if (this.burnTickTimer >= 1.0) {
          this.burnTickTimer = 0;
          this.takeDamage(1, 'fire');
        }
      }
    }
  }

  // Exact ray vs partial-height AABB [bx, bx+1] x [by, by+topH] x [bz, bz+1] for Beds (0.5625) & Campfires (0.4375)
  _raycastBoxInVoxel(ox, oy, oz, dx, dy, dz, bx, by, bz, topH, maxDist) {
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invY = dy !== 0 ? 1 / dy : 1e9;
    const invZ = dz !== 0 ? 1 / dz : 1e9;
    const tx1 = (bx - ox) * invX, tx2 = (bx + 1 - ox) * invX;
    const ty1 = (by - oy) * invY, ty2 = (by + topH - oy) * invY;
    const tz1 = (bz - oz) * invZ, tz2 = (bz + 1 - oz) * invZ;
    const tminX = Math.min(tx1, tx2), tmaxX = Math.max(tx1, tx2);
    const tminY = Math.min(ty1, ty2), tmaxY = Math.max(ty1, ty2);
    const tminZ = Math.min(tz1, tz2), tmaxZ = Math.max(tz1, tz2);
    const tEnter = Math.max(tminX, tminY, tminZ);
    const tExit = Math.min(tmaxX, tmaxY, tmaxZ);
    if (tExit < Math.max(0, tEnter) || tEnter > maxDist) return null;
    const t = Math.max(0, tEnter);
    let nx = 0, ny = 0, nz = 0;
    if (tEnter === tminY) ny = dy > 0 ? -1 : 1;
    else if (tEnter === tminX) nx = dx > 0 ? -1 : 1;
    else nz = dz > 0 ? -1 : 1;
    return { dist: t, nx, ny, nz };
  }

  // Fast 3D Amanatides-Woo DDA Voxel Raycast (exact block + hit face normal, true low-profile Bed & Campfire bounds!)
  raycast(maxDist = this.getBlockReach(), includeFluids = false) {
    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();

    let bx = Math.floor(ox);
    let by = Math.floor(oy);
    let bz = Math.floor(oz);

    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;

    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e9;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e9;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e9;

    let tMaxX = dx !== 0 ? ((dx > 0 ? bx + 1 - ox : ox - bx) * tDeltaX) : 1e9;
    let tMaxY = dy !== 0 ? ((dy > 0 ? by + 1 - oy : oy - by) * tDeltaY) : 1e9;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? bz + 1 - oz : oz - bz) * tDeltaZ) : 1e9;

    let nx = 0, ny = 0, nz = 0;
    let dist = 0;

    while (dist <= maxDist) {
      const id = this.world.getBlock(bx, by, bz);
      if (id !== B.AIR && (includeFluids || (id !== B.WATER && id !== B.LAVA))) {
        if (isBedBlock(id) || id === B.CAMPFIRE) {
          const topH = isBedBlock(id) ? 0.5625 : 0.4375;
          const sub = this._raycastBoxInVoxel(ox, oy, oz, dx, dy, dz, bx, by, bz, topH, maxDist);
          if (sub) {
            return { x: bx, y: by, z: bz, nx: sub.nx, ny: sub.ny, nz: sub.nz, id, dist: sub.dist, boxHeight: topH };
          }
          // Ray skimmed strictly over top of the low-profile bed/campfire -> continue tracing behind it!
        } else {
          return { x: bx, y: by, z: bz, nx, ny, nz, id, dist };
        }
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          bx += stepX; dist = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
        } else {
          bz += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          by += stepY; dist = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
        } else {
          bz += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  // Solid-only occlusion raycast (used for mob LoS & 3rd-person camera pullback)
  raycastSolidDist(ox, oy, oz, dx, dy, dz, maxDist = 5.0) {
    let bx = Math.floor(ox);
    let by = Math.floor(oy);
    let bz = Math.floor(oz);
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e9;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e9;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e9;
    let tMaxX = dx !== 0 ? ((dx > 0 ? bx + 1 - ox : ox - bx) * tDeltaX) : 1e9;
    let tMaxY = dy !== 0 ? ((dy > 0 ? by + 1 - oy : oy - by) * tDeltaY) : 1e9;
    let tMaxZ = dz !== 0 ? ((dz > 0 ? bz + 1 - oz : oz - bz) * tDeltaZ) : 1e9;
    let dist = 0;

    while (dist <= maxDist) {
      const id = this.world.getBlock(bx, by, bz);
      if (id !== B.AIR && id !== B.OAK_FENCE && id !== B.IRON_BARS && id !== B.LANTERN && id !== B.BAMBOO && id !== B.CAMPFIRE && BLOCKS[id]?.solid) {
        return dist;
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) { bx += stepX; dist = tMaxX; tMaxX += tDeltaX; }
        else { bz += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; }
      } else {
        if (tMaxY < tMaxZ) { by += stepY; dist = tMaxY; tMaxY += tDeltaY; }
        else { bz += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; }
      }
    }
    return maxDist;
  }

  // True 3D Ray-AABB mob hitbox check + tight melee assist
  raycastEntity(maxDist = this.getMeleeReach(), customOrigin = null, customDir = null, useConeAssist = true) {
    const ents = this.renderer?.entities;
    if (!ents || ents.length === 0) return null;
    const [ox, oy, oz] = customOrigin || this.getEyePos();
    const [dx, dy, dz] = customDir || this.getForward();
    const wallLimit = this.raycastSolidDist(ox, oy, oz, dx, dy, dz, maxDist) + 0.10;

    let best = null;
    let bestDist = Math.min(maxDist, wallLimit);
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invY = dy !== 0 ? 1 / dy : 1e9;
    const invZ = dz !== 0 ? 1 / dz : 1e9;

    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e || e.hp <= 0 || e === this.ridingEntity) continue;
      const h = e.height || 1.1;
      const r = (e.radius || 0.62) + 0.14;
      const minX = e.x - r, maxX = e.x + r;
      const minZ = e.z - r, maxZ = e.z + r;
      const minY = (e.kind === 'fish' || e.kind === 'bird') ? (e.y - h * 0.58) : (e.y - 0.08);
      const maxY = (e.kind === 'fish' || e.kind === 'bird') ? (e.y + h * 0.58) : (e.y + h + 0.14);

      const tx1 = (minX - ox) * invX, tx2 = (maxX - ox) * invX;
      const ty1 = (minY - oy) * invY, ty2 = (maxY - oy) * invY;
      const tz1 = (minZ - oz) * invZ, tz2 = (maxZ - oz) * invZ;
      const tmin = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
      const tmax = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));
      if (tmax >= Math.max(0.05, tmin) && tmin <= bestDist) {
        const hitDist = Math.max(0.05, tmin);
        if (hitDist < bestDist) {
          best = e;
          bestDist = hitDist;
        }
      }
    }
    if (best || !useConeAssist) return best;

    let coneBest = null;
    let coneScore = 1e9;
    const coneRange = Math.min(3.0, maxDist);
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e || e.hp <= 0) continue;
      const h = e.height || 1.1;
      const cy = (e.kind === 'fish' || e.kind === 'bird') ? e.y : (e.y + h * 0.55);
      const vx = e.x - ox, vy = cy - oy, vz = e.z - oz;
      const dist = Math.hypot(vx, vy, vz);
      if (dist < 0.2 || dist > coneRange) continue;
      const ux = vx / dist, uy = vy / dist, uz = vz / dist;
      const dot = ux * dx + uy * dy + uz * dz;
      const minDot = dist < 1.9 ? 0.88 : 0.955;
      if (dot < minDot) continue;
      const solidD = this.raycastSolidDist(ox, oy, oz, ux, uy, uz, dist);
      if (solidD + 0.14 < dist) continue;
      const score = dist * (1.2 - dot);
      if (score < coneScore) {
        coneScore = score;
        coneBest = e;
      }
    }
    return coneBest;
  }

  tryHitAtScreenPoint(clientX = null, clientY = null) {
    let target = null;
    if (clientX != null && clientY != null && this.renderer?.screenPointToRay) {
      const ray = this.renderer.screenPointToRay(clientX, clientY);
      if (ray) {
        target = this.raycastEntity(this.getMeleeReach(true), ray.origin, ray.dir, true);
      }
    }
    if (!target) {
      target = this.targetEntity || this.raycastEntity(this.getMeleeReach(false), null, null, true);
    }
    if (target) {
      return this.attackEntity(target);
    }
    return false;
  }

  // Apply damage to a mob (melee, arrow, trident, sweep, blast, or environmental DoT) with physical drops, Looting, Fire Aspect & Villager reputation!
  _hasLitCampfireBelow(x, y, z) {
    for (let dy = 1; dy <= 5; dy++) {
      const cy = y - dy;
      if (cy < 1) break;
      const b = this.world.getBlock(x, cy, z);
      if (b === B.CAMPFIRE && this.world.getMeta(x, cy, z) === 0) return true;
      if (b !== B.AIR && b !== B.TALL_GRASS && b !== B.CARPET_RED && b !== B.CARPET_WHITE) {
        if (BLOCKS[b]?.opaque) return false;
      }
    }
    return false;
  }

  _angerNearbyBees(cx, cy, cz, radius = 16) {
    const ents = this.renderer?.entities || [];
    let angered = 0;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e || e.kind !== 'bee' || e.hp <= 0 || e.hasStung) continue;
      if (Math.hypot(e.x - cx, e.z - cz) <= radius) {
        e.angry = true;
        e.hostile = true;
        e.angryTimer = 45.0;
        angered++;
      }
    }
    if (angered > 0) this.audio?.playBeeBuzz?.(true);
    return angered;
  }

  _spawnAngryBeeSwarm(bx, by, bz, count = 3) {
    if (!this.renderer) return [];
    const spawned = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const ox = Math.cos(ang) * 0.55;
      const oz = Math.sin(ang) * 0.55;
      const oy = 0.25 + Math.random() * 0.5;
      const bee = this.renderer._makeMob('bee', bx + 0.5 + ox, by + oy, bz + 0.5 + oz, {
        angry: true,
        hostile: true,
        angryTimer: 45.0,
      });
      bee.vx = ox * 4.5;
      bee.vy = 2.0 + Math.random() * 1.2;
      bee.vz = oz * 4.5;
      this.renderer.entities.push(bee);
      spawned.push(bee);
    }
    this._angerNearbyBees(bx + 0.5, by + 0.5, bz + 0.5, 16);
    this.audio?.playBeeBuzz?.(true);
    this.renderer.spawnHitParticles?.(bx + 0.5, by + 0.5, bz + 0.5, [0.98, 0.80, 0.16], 18);
    return spawned;
  }

  _damageMob(entity, dmg, isCrit = false, knockX = 0, knockZ = 0, lootingLvl = 0, opts = {}) {
    if (!entity || entity.hp <= 0) return;
    const isEnv = Boolean(opts.environmental);
    const nowMs = Date.now();
    entity.hp = Math.max(0, entity.hp - dmg);
    entity.hurtTimer = 0.34;
    if (!entity.hostile && !isEnv) entity.fleeTimer = 4.5;

    if (opts.fireSeconds > 0) {
      entity.burnTimer = Math.max(entity.burnTimer || 0, opts.fireSeconds);
    }
    if (opts.slowSeconds > 0) {
      entity.slowTimer = Math.max(entity.slowTimer || 0, opts.slowSeconds);
    }

    if (!isEnv) {
      entity.lastPlayerHitAt = nowMs;
      entity.lastPlayerLootingLvl = Math.max(entity.lastPlayerLootingLvl || 0, lootingLvl || 0);
    }

    // Villager hit reputation penalty & angry feedback (only when hit by the player!)
    if (entity.kind === 'villager' && !isEnv) {
      applyVillagerHitPenalty(entity, this.renderer?.entities || []);
      this.audio?.playVillagerAngry?.();
      this.renderer?.spawnHitParticles?.(entity.x, entity.y + 1.65, entity.z, [0.95, 0.22, 0.18], 10);
    }

    // Hitting a Bee immediately angers it AND alerts all nearby Bees within 16 blocks to swarm!
    if (entity.kind === 'bee' && !isEnv) {
      this._angerNearbyBees(entity.x, entity.y, entity.z, 16);
    }

    if (!isEnv && (knockX !== 0 || knockZ !== 0)) {
      const kl = Math.hypot(knockX, knockZ) || 1;
      const kbForce = 7.4 + (opts.knockBonus || 0);
      entity.vx = (knockX / kl) * kbForce;
      entity.vz = (knockZ / kl) * kbForce;
      entity.vy = (entity.kind === 'fish' || entity.kind === 'bird' || entity.kind === 'vex' ||
        entity.kind === 'bee' || entity.kind === 'guardian' || entity.kind === 'elder_guardian') ? 1.8 : 4.8;
    }

    const hitY = entity.y + (entity.kind === 'fish' || entity.kind === 'bird' ? 0.0 : (entity.height || 1.1) * 0.55);
    const distToMob = Math.hypot(entity.x - this.x, entity.z - this.z);
    if (!isEnv || distToMob <= 18) {
      this.renderer?.spawnHitParticles?.(entity.x, hitY, entity.z, isCrit ? [1.0, 0.85, 0.22] : [0.98, 0.24, 0.20], isCrit ? 16 : (isEnv ? 6 : 11));
    }
    if (!isEnv) {
      this.audio?.playMobHurt?.(entity.hostile);
      this.hitMarkerTimer = 0.24;
      this.lastDamagePopup = { text: isCrit ? `CRIT -${dmg}` : `-${dmg}`, crit: isCrit, timer: 0.65 };
      this.lastHitEntity = entity;
      this.lastHitEntityTimer = 5.0;
    }

    if (entity.hp <= 0) {
      const wasPlayerKill = !isEnv || Boolean(entity.lastPlayerHitAt && (nowMs - entity.lastPlayerHitAt) <= 6500);
      const effLooting = wasPlayerKill ? Math.max(lootingLvl || 0, entity.lastPlayerLootingLvl || 0) : 0;

      if (this.ridingEntity === entity) this.dismountHorse();
      if (entity.kind === 'villager' && wasPlayerKill) {
        applyVillagerKillPenalty(entity, this.renderer?.entities || []);
      }
      if (entity.kind === 'elder_guardian' && entity.bossId && this.world?.killedBossIds) {
        this.world.killedBossIds.add(entity.bossId);
      }

      const idx = this.renderer?.entities?.indexOf(entity) ?? -1;
      if (idx >= 0) this.renderer.entities.splice(idx, 1);
      if (wasPlayerKill || distToMob <= 22) {
        this.renderer?.spawnHitParticles?.(entity.x, hitY, entity.z, [0.96, 0.96, 1.0], wasPlayerKill ? 18 : 10);
      }
      if (wasPlayerKill) this.audio?.playMobDefeat?.();

      const cooked = (entity.burnTimer || 0) > 0 || (opts.fireSeconds || 0) > 0;
      const drops = rollMobDrops(entity, { wasPlayerKill, lootingLvl: effLooting, cooked });

      // Only award XP orbs & kill credit toast if the player actually contributed to killing this mob!
      let xpAmt = 0;
      if (wasPlayerKill) {
        xpAmt = 2;
        if (entity.kind === 'baby_zombie') xpAmt = 12;
        else if (entity.kind === 'evoker' || entity.kind === 'guardian' || entity.kind === 'elder_guardian') xpAmt = 10;
        else if (entity.kind === 'vex') xpAmt = 3;
        else if (entity.kind === 'bee') xpAmt = 1 + Math.floor(Math.random() * 3);
        else if (entity.kind === 'witch') xpAmt = 7;
        else if (entity.kind === 'villager') xpAmt = 0;
        else if (entity.hostile) xpAmt = 5;
        if (xpAmt > 0) this.spawnXPOrbs(entity.x, hitY, entity.z, xpAmt);
      }

      // Spawn drops as physical 3D dropped item entities (for player kills or nearby deaths)
      const dropLabels = [];
      if (wasPlayerKill || distToMob <= 28) {
        for (const st of drops) {
          if (!st || !st.id || (st.count || 0) <= 0) continue;
          this.world.spawnDroppedItem(entity.x, hitY, entity.z, st, { pickupDelay: 0.42 });
          const d = getDef(st.id);
          if (d) dropLabels.push(`${st.count}× ${d.name}`);
        }
      }
      if (wasPlayerKill && this.onToast && !opts.isSweep) {
        const suffix = dropLabels.length ? ` · Dropped ${dropLabels.join(', ')}` : '';
        this.onToast(`Defeated ${entity.name}${suffix}${xpAmt > 0 ? ` (+${xpAmt} XP)` : ''}`);
      }
      if (this.targetEntity === entity) this.targetEntity = null;
      if (this.lastHitEntity === entity) {
        this.lastHitEntity = null;
        this.lastHitEntityTimer = 0;
      }
    } else if (!isEnv && isCrit && !opts.isSweep && this.onToast) {
      this.onToast(`Critical Hit! -${dmg} HP (${entity.name})`);
    }
  }

  _isEntityWetOrInRain(entity) {
    if (!entity) return false;
    if (this.world?.weather?.state && this.world.weather.state !== 'clear') return true;
    const bx = Math.floor(entity.x), by = Math.floor(entity.y + 0.15), bz = Math.floor(entity.z);
    return this.world.getBlock(bx, by, bz) === B.WATER || this.world.getBlock(bx, by + 1, bz) === B.WATER;
  }

  // Strike targeted mob with ALL melee enchantments (Sharpness, Smite, Bane of Arthropods, Impaling, Fire Aspect, Knockback, Sweeping Edge, Looting) & Guardian Thorns!
  attackEntity(entity) {
    if (!entity || entity.hp <= 0 || this.attackCooldown > 0) return false;
    this.attackCooldown = this.hasEffect('haste') ? 0.20 : 0.28;
    this.triggerSwing();

    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;
    const dmgScale = Math.max(0.1, BALANCE_CONFIG.weaponDamageMultiplier || 1.0);
    let dmg = tool ? getItemEffectiveDamage(tool) : (2 * dmgScale);

    // Physical Wooden Boat breaking: 1 hit from tool/weapon (>4 DMG) or ~3-4 bare-hand hits -> drops 1× Boat + chest contents!
    if (entity.kind === 'boat') {
      const boatDmg = this.creative ? entity.hp : (dmg >= 4 ? entity.hp : Math.max(3.5, dmg));
      entity.hp = Math.max(0, entity.hp - boatDmg);
      entity.hurtTimer = 0.22;
      entity.wobbleTimer = 0.28;
      this.audio?.playHit?.(MAT.WOOD);
      this.renderer?.spawnHitParticles?.(entity.x, entity.y + 0.35, entity.z, [0.66, 0.46, 0.24], 10);
      if (entity.hp <= 0) {
        if (this.ridingEntity === entity) this.dismountHorse();
        if (entity.passenger) {
          entity.passenger.inBoat = null;
          entity.passenger = null;
        }
        const dropId = entity.hasChest ? ITEM.BOAT_CHEST : ITEM.BOAT;
        if (!this.creative) {
          this.world.spawnDroppedItem(entity.x, entity.y + 0.38, entity.z, { id: dropId, count: 1 }, { pickupDelay: 0.35 });
        }
        if (entity.hasChest && entity.chestKey) {
          const slots = this.world.chests.get(entity.chestKey);
          if (slots) {
            for (const st of slots) {
              if (st && st.count > 0) {
                this.world.spawnDroppedItem(entity.x, entity.y + 0.45, entity.z, { ...st }, { pickupDelay: 0.38 });
              }
            }
            this.world.chests.delete(entity.chestKey);
          }
        }
        this.audio?.playBreak?.(MAT.WOOD);
        const idx = this.renderer?.entities?.indexOf(entity);
        if (idx >= 0) this.renderer.entities.splice(idx, 1);
      }
      return true;
    }

    // Weapon-specific damage enchantments
    if (tool && (tool.toolType === 'sword' || tool.toolType === 'axe')) {
      const sharpLvl = getEnchantLevel(held, 'sharpness');
      if (sharpLvl > 0) dmg += (0.5 * sharpLvl + 0.5) * dmgScale;
      const smiteLvl = getEnchantLevel(held, 'smite');
      if (smiteLvl > 0 && UNDEAD_KINDS.has(entity.kind)) dmg += (2.5 * smiteLvl) * dmgScale;
      const baneLvl = getEnchantLevel(held, 'bane_of_arthropods');
      if (baneLvl > 0 && ARTHROPOD_KINDS.has(entity.kind)) dmg += (2.5 * baneLvl) * dmgScale;
    }
    if (tool && tool.toolType === 'trident') {
      const impLvl = getEnchantLevel(held, 'impaling');
      if (impLvl > 0 && (AQUATIC_KINDS.has(entity.kind) || this._isEntityWetOrInRain(entity))) {
        dmg += (2.5 * impLvl) * dmgScale;
      }
    }

    const isCrit = !this.onGround && this.vy < -0.5 && !this.inWater && !this.flying;
    if (isCrit) dmg *= 1.5;
    dmg = Math.round(dmg * 10) / 10;

    const isSword = Boolean(tool && tool.toolType === 'sword');
    const lootingLvl = isSword ? getEnchantLevel(held, 'looting') : 0;
    const fireAspectLvl = isSword ? getEnchantLevel(held, 'fire_aspect') : 0;
    const knockLvl = isSword ? getEnchantLevel(held, 'knockback') : 0;
    const sweepLvl = isSword ? getEnchantLevel(held, 'sweeping_edge') : 0;
    const baneLvl = (tool && (tool.toolType === 'sword' || tool.toolType === 'axe')) ? getEnchantLevel(held, 'bane_of_arthropods') : 0;
    const slowSec = (baneLvl > 0 && ARTHROPOD_KINDS.has(entity.kind)) ? (1.0 + Math.random() * (0.5 * baneLvl)) : 0;

    this.audio?.playAttack?.();
    if (!this.creative) this._drainHunger(0.08);
    this._damageMob(entity, dmg, isCrit, entity.x - this.x, entity.z - this.z, lootingLvl, {
      knockBonus: knockLvl * 3.0,
      fireSeconds: fireAspectLvl > 0 ? fireAspectLvl * 4.0 : 0,
      slowSeconds: slowSec,
    });

    // Sweeping Edge (I–III): Sword sweep cleaves nearby mobs for 50% / 67% / 75% of main hit DMG!
    if (isSword && sweepLvl > 0 && !isCrit) {
      const sweepFrac = sweepLvl === 1 ? 0.50 : (sweepLvl === 2 ? 0.67 : 0.75);
      const sweepDmg = Math.max(1, Math.round(dmg * sweepFrac * 10) / 10);
      const ents = this.renderer?.entities || [];
      let swept = 0;
      for (let i = ents.length - 1; i >= 0; i--) {
        const other = ents[i];
        if (!other || other === entity || other.hp <= 0 || other === this.ridingEntity) continue;
        if (Math.hypot(other.x - entity.x, other.z - entity.z) <= 2.3 && Math.abs(other.y - entity.y) <= 1.5) {
          this._damageMob(other, sweepDmg, false, other.x - this.x, other.z - this.z, lootingLvl, {
            knockBonus: 1.5,
            fireSeconds: fireAspectLvl > 0 ? fireAspectLvl * 4.0 : 0,
            isSweep: true,
          });
          swept++;
        }
      }
      if (swept > 0) {
        this.renderer?.spawnHitParticles?.(entity.x, entity.y + 0.9, entity.z, [0.92, 0.97, 1.0], 14);
      }
    }

    // Guardian & Elder Guardian retractable spike thorns on melee hit (2 Normal / 3 Hard)
    if ((entity.kind === 'guardian' || entity.kind === 'elder_guardian') && entity.spikesOut && !this.creative) {
      const thornsDmg = Math.round(2 * (this.getDifficultyConfig().hostileDamageMult || 1.0));
      this.takeDamage(thornsDmg, 'thorns', { x: entity.x, y: entity.y + 0.6, z: entity.z });
    }

    if (!this.creative && tool && getEffectiveMaxDurability(tool) > 0) {
      this._wearTool('main', 1);
    }
    return true;
  }

  // Decrement tool/weapon/utility durability in Survival mode, playing break sound & removing cleanly at 0
  _wearTool(hand = 'main', amount = 1) {
    if (this.creative || amount <= 0) return false;
    const stack = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!stack) return false;
    const def = getDef(stack.id);
    if (getEffectiveMaxDurability(def) <= 0) return false;
    const itemName = def?.name || 'Item';
    const broke = hand === 'offhand' ? this.inv.damageOffhand(amount) : this.inv.damageHeldTool(amount);
    if (broke) {
      this.audio?.playBreak?.(MAT.METAL);
      if (this.onToast) this.onToast(`Your ${itemName} broke!`);
    }
    if (this.onInventoryChanged) this.onInventoryChanged();
    return broke;
  }

  _collidesAt(px, py, pz, height = this.getPlayerHeight()) {
    const rad = this.ridingEntity ? 0.42 : PLAYER_R;
    const pMinX = px - rad, pMaxX = px + rad;
    const pMinY = py, pMaxY = py + height - 0.02;
    const pMinZ = pz - rad, pMaxZ = pz + rad;
    const minX = Math.floor(pMinX);
    const maxX = Math.floor(pMaxX);
    const minY = Math.floor(pMinY);
    const maxY = Math.floor(pMaxY);
    const minZ = Math.floor(pMinZ);
    const maxZ = Math.floor(pMaxZ);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const bid = this.world.getBlock(x, y, z);
          if (!isSolidBlock(bid)) continue;
          if (bid === B.LANTERN) {
            if (pMaxX > x + 0.28 && pMinX < x + 0.72 &&
                pMaxY > y + 0.05 && pMinY < y + 0.96 &&
                pMaxZ > z + 0.28 && pMinZ < z + 0.72) {
              return true;
            }
            continue;
          }
          if (bid === B.BAMBOO) {
            if (pMaxX > x + 0.35 && pMinX < x + 0.65 &&
                pMaxY > y && pMinY < y + 1.0 &&
                pMaxZ > z + 0.35 && pMinZ < z + 0.65) {
              return true;
            }
            continue;
          }
          // Authentic Minecraft low-profile solid Bed collision (9/16 = 0.5625 height, full X/Z footprint)
          if (isBedBlock(bid)) {
            if (pMaxX > x && pMinX < x + 1.0 &&
                pMaxY > y && pMinY < y + 0.5625 &&
                pMaxZ > z && pMinZ < z + 1.0) {
              return true;
            }
            continue;
          }
          // Authentic Minecraft low-profile solid Campfire collision (7/16 = 0.4375 height, full X/Z footprint)
          if (bid === B.CAMPFIRE) {
            if (pMaxX > x && pMinX < x + 1.0 &&
                pMaxY > y && pMinY < y + 0.4375 &&
                pMaxZ > z && pMinZ < z + 1.0) {
              return true;
            }
            continue;
          }
          return true;
        }
      }
    }
    return false;
  }

  // Check if player AABB overlaps any Cobweb block (corridors, libraries & anywhere)
  _isInCobweb(px, py, pz, height = this.getPlayerHeight()) {
    const rad = this.ridingEntity ? 0.42 : PLAYER_R;
    const minX = Math.floor(px - rad), maxX = Math.floor(px + rad);
    const minY = Math.floor(py + 0.02), maxY = Math.floor(py + height - 0.05);
    const minZ = Math.floor(pz - rad), maxZ = Math.floor(pz + rad);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.getBlock(x, y, z) === B.COBWEB) return true;
        }
      }
    }
    return false;
  }

  // Detect standing on or occupying a lit Campfire (meta === 0) on buildings, towers, landmarks, or placed blocks
  _findLitCampfireContact(px, py, pz) {
    const rad = this.ridingEntity ? 0.42 : PLAYER_R;
    const minX = Math.floor(px - rad), maxX = Math.floor(px + rad);
    const minY = Math.floor(py - 0.14), maxY = Math.floor(py + 0.45);
    const minZ = Math.floor(pz - rad), maxZ = Math.floor(pz + rad);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.getBlock(x, y, z) === B.CAMPFIRE && this.world.getMeta(x, y, z) === 0) {
            if (py <= y + 0.62 && py + this.getPlayerHeight() >= y) {
              return { x, y, z };
            }
          }
        }
      }
    }
    return null;
  }

  // Expanded AABB cactus detector so horizontal collision pushback never suppresses contact damage!
  _findCactusContact(px, py, pz, margin = 0.14, height = this.getPlayerHeight()) {
    const rad = (this.ridingEntity ? 0.42 : PLAYER_R) + margin;
    const minX = Math.floor(px - rad);
    const maxX = Math.floor(px + rad);
    const minY = Math.floor(py - 0.08);
    const maxY = Math.floor(py + height + 0.02);
    const minZ = Math.floor(pz - rad);
    const maxZ = Math.floor(pz + rad);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.getBlock(x, y, z) === B.CACTUS) {
            return { x, y, z };
          }
        }
      }
    }
    return null;
  }

  triggerSwing() {
    this.swinging = true;
    this.swingProg = 0.01;
  }

  teleportTo(wx, wy, wz) {
    if (this.ridingEntity) this.dismountHorse();
    this.x = wx + 0.5;
    this.y = wy;
    this.z = wz + 0.5;
    this.vx = this.vy = this.vz = 0;
    this.fallStartY = wy;
  }

  // Player-tossed item ('Q' key or inventory drag-out): longer ~1.65s pickup delay so it doesn't snap straight back!
  dropHeldItem(dropAll = false) {
    const held = this.inv.getHeld();
    if (!held || !held.id || held.count <= 0) return false;
    const qty = dropAll ? held.count : 1;
    const dropStack = {
      ...held,
      count: qty,
      enchants: held.enchants ? { ...held.enchants } : undefined,
    };
    held.count -= qty;
    if (held.count <= 0) this.inv.slots[this.inv.selected] = null;

    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();
    const spd = 6.2;
    this.world.spawnDroppedItem(ox + dx * 0.55, oy - 0.18, oz + dz * 0.55, dropStack, {
      vx: dx * spd + this.vx * 0.25,
      vy: Math.max(1.2, dy * spd + 2.1),
      vz: dz * spd + this.vz * 0.25,
      pickupDelay: 1.65,
      noMerge: true,
    });
    this.triggerSwing();
    if (this.onInventoryChanged) this.onInventoryChanged();
    return true;
  }

  // Physical 3D Dropped Item physics: close-range automatic magnetic pickup, far-range ground wait, water flow/buoyancy, lava/fire/cactus destruction (Campfire SAFE!), 300s despawn!
  _tickDroppedItems(dt) {
    const list = this.world.droppedItems;
    if (!list || list.length === 0) return;

    let pickedCount = 0;
    let lastPickedName = '';
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if (!d || !d.item || !d.item.id || (d.item.count || 0) <= 0) {
        list.splice(i, 1);
        continue;
      }
      d.age = (d.age || 0) + dt;
      if (d.age >= (d.maxAge ?? 300)) {
        list.splice(i, 1);
        continue;
      }
      if (d.pickupDelay > 0) d.pickupDelay = Math.max(0, d.pickupDelay - dt);

      // Hazard Destruction: LAVA, FIRE & CACTUS destroy drops cleanly with sizzle/smoke (Lit CAMPFIRE stays SAFE!)
      const bAt = this.world.getBlock(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z));
      const bLow = this.world.getBlock(Math.floor(d.x), Math.floor(d.y - 0.12), Math.floor(d.z));
      let destroyed = (bAt === B.LAVA || bLow === B.LAVA || bAt === B.FIRE || bLow === B.FIRE || bAt === B.CACTUS || bLow === B.CACTUS);
      if (!destroyed) {
        // Also check horizontal cactus brushing
        const cx = Math.floor(d.x), cy = Math.floor(d.y + 0.1), cz = Math.floor(d.z);
        if (this.world.getBlock(cx + 1, cy, cz) === B.CACTUS && (d.x - cx) > 0.88) destroyed = true;
        else if (this.world.getBlock(cx - 1, cy, cz) === B.CACTUS && (d.x - cx) < 0.12) destroyed = true;
        else if (this.world.getBlock(cx, cy, cz + 1) === B.CACTUS && (d.z - cz) > 0.88) destroyed = true;
        else if (this.world.getBlock(cx, cy, cz - 1) === B.CACTUS && (d.z - cz) < 0.12) destroyed = true;
      }
      if (destroyed) {
        this.audio?.playItemSizzle?.();
        this.renderer?.spawnHitParticles?.(d.x, d.y + 0.18, d.z, (bAt === B.CACTUS || bLow === B.CACTUS) ? [0.45, 0.72, 0.35] : [1.0, 0.52, 0.16], 10);
        list.splice(i, 1);
        continue;
      }

      // Close-range automatic pickup check (<= 1.85 XZ, <= 1.55 Y) vs far-range ground wait!
      const dx = this.x - d.x;
      const dy = (this.y + 0.85) - d.y;
      const dz = this.z - d.z;
      const distXZ = Math.hypot(dx, dz);
      const inCloseRange = distXZ <= 1.85 && Math.abs(dy) <= 1.55;
      const canPickup = (d.pickupDelay || 0) <= 0 && inCloseRange && this.inv.canFitAny(d.item);

      if (canPickup) {
        d.pulling = true;
        const dist3 = Math.hypot(dx, dy, dz);
        const pull = Math.min(1, dt * 13.5);
        d.x += dx * pull;
        d.y += dy * pull;
        d.z += dz * pull;
        if (dist3 < 0.78) {
          const res = this.inv.addStackWithRemainder(d.item);
          if (res.added > 0) {
            pickedCount += res.added;
            lastPickedName = getDef(d.item.id)?.name || 'Item';
          }
          if (res.remaining <= 0) {
            list.splice(i, 1);
          } else {
            // Inventory full for remaining units — leave remainder safely on ground!
            d.item.count = res.remaining;
            d.pulling = false;
          }
        }
        continue;
      }

      d.pulling = false;

      // Flowing Water Physics & Buoyancy vs normal gravity + solid landing
      if (bAt === B.WATER) {
        const flow = this.world.getWaterFlowVector(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z));
        d.vx = (d.vx || 0) * Math.max(0, 1 - dt * 3.5) + flow.x * 2.85 * dt * 4.0;
        d.vz = (d.vz || 0) * Math.max(0, 1 - dt * 3.5) + flow.z * 2.85 * dt * 4.0;
        const spdH = Math.hypot(d.vx, d.vz);
        if (spdH > 3.2) { d.vx = (d.vx / spdH) * 3.2; d.vz = (d.vz / spdH) * 3.2; }
        // Gentle buoyancy toward top of water block
        const aboveIsWater = this.world.getBlock(Math.floor(d.x), Math.floor(d.y) + 1, Math.floor(d.z)) === B.WATER;
        const targetY = aboveIsWater ? (d.y + 1.2) : (Math.floor(d.y) + 0.78);
        d.vy = Math.max(-2.5, Math.min(2.6, (targetY - d.y) * 5.0));
      } else {
        d.vy = Math.max(-18, (d.vy || 0) - 22.0 * dt);
      }

      const nx = d.x + (d.vx || 0) * dt;
      const nz = d.z + (d.vz || 0) * dt;
      if (!isSolidBlock(this.world.getBlock(Math.floor(nx), Math.floor(d.y + 0.1), Math.floor(d.z)))) d.x = nx;
      else d.vx = -(d.vx || 0) * 0.25;
      if (!isSolidBlock(this.world.getBlock(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(nz)))) d.z = nz;
      else d.vz = -(d.vz || 0) * 0.25;

      const ny = d.y + d.vy * dt;
      const under = this.world.getBlock(Math.floor(d.x), Math.floor(ny), Math.floor(d.z));
      if (isSolidBlock(under) && d.vy <= 0) {
        const landOff = under === B.CAMPFIRE ? 0.48 : (isBedBlock(under) ? 0.60 : 1.02);
        if (ny <= Math.floor(ny) + landOff) {
          d.y = Math.floor(ny) + landOff;
          d.vy = Math.abs(d.vy) > 4.2 ? -d.vy * 0.22 : 0;
          d.vx *= Math.max(0, 1 - dt * 8);
          d.vz *= Math.max(0, 1 - dt * 8);
        } else {
          d.y = Math.max(1.5, ny);
        }
      } else {
        d.y = Math.max(1.5, ny);
      }
    }

    // Gentle periodic stack merging for resting identical drops
    if (list.length > 1) {
      for (let i = list.length - 1; i >= 1; i--) {
        const a = list[i];
        if (!a || a.pulling || !a.item) continue;
        const aDef = getDef(a.item.id);
        const maxS = aDef?.stackSize || 64;
        if (maxS <= 1 || a.item.count >= maxS || a.item.enchants || a.item.dur != null || a.item.customName || a.item.charged) continue;
        for (let j = i - 1; j >= 0; j--) {
          const b = list[j];
          if (!b || b.pulling || !b.item || b.item.id !== a.item.id) continue;
          if (b.item.count >= maxS || b.item.enchants || b.item.dur != null || b.item.customName || b.item.charged) continue;
          if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 < 0.85 * 0.85) {
            const take = Math.min(maxS - b.item.count, a.item.count);
            b.item.count += take;
            a.item.count -= take;
            if (a.item.count <= 0) {
              list.splice(i, 1);
              break;
            }
          }
        }
      }
    }

    if (pickedCount > 0) {
      this.audio?.playPickup?.();
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (list.length === 0) this.world.deathPoint = null;
    }
  }

  // ---- Interactive Priority + Hold-to-Eat/Drink (No Instant Single-Tap Consumption!) ----
  hasInteractiveTarget() {
    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;
    const ent = this.raycastEntity(4.2, null, null, true);
    if (ent) {
      if (ent.kind === 'villager') return true;
      if (ent.kind === 'sheep' && heldDef?.toolType === 'shears') return true;
      if (ent.kind === 'cow' && heldDef?.special === 'bucket') return true;
      if (ent.kind === 'horse' && ent !== this.ridingEntity) return true;
      if (ent.kind === 'boat' && ent !== this.ridingEntity) return true;
    }
    const hit = this.targetHit;
    if (hit && !this.crouching) {
      const id = hit.id;
      if (id === B.CRAFTING_TABLE || id === B.ENCHANT_TABLE || isAnvilBlock(id) ||
          isSmeltingStationBlock(id) || id === B.CHEST || id === B.BARREL || id === B.BREWING_STAND ||
          id === B.CAULDRON || isBedBlock(id) || isDoorBlock(id) ||
          id === B.LEVER || id === B.STONE_BUTTON || id === B.WOODEN_BUTTON ||
          id === B.REDSTONE_REPEATER || id === B.REDSTONE_REPEATER_ON ||
          id === B.NOTE_BLOCK || id === B.JUKEBOX || id === B.TRAPDOOR || id === B.TNT ||
          ((id === B.BEE_NEST || id === B.BEEHIVE) && (heldDef?.toolType === 'shears' || held?.id === ITEM.GLASS_BOTTLE))) {
        return true;
      }
    }
    return false;
  }

  _canConsumeStack(stack) {
    if (!stack || !stack.id) return false;
    const def = getDef(stack.id);
    if (!def) return false;
    if (def.special === 'milk_bucket' || def.potionEffect || def.alwaysEdible) return true;
    if (stack.id === ITEM.GOLDEN_APPLE || stack.id === ITEM.ENCHANTED_GOLDEN_APPLE) return true;
    if ((def.food || 0) > 0) {
      return this.creative || this.hunger < this.maxHunger;
    }
    return false;
  }

  shouldStartEating() {
    if (this.hasInteractiveTarget()) return null;
    const held = this.inv.getHeld();
    if (this._canConsumeStack(held)) return 'main';
    if (this._canConsumeStack(this.inv.offhand)) {
      const hd = held ? getDef(held.id) : null;
      const mainBlocks = Boolean(hd && (hd.isBlock || hd.plantBlock || hd.toolType === 'bow' ||
        hd.toolType === 'crossbow' || hd.toolType === 'trident' || hd.toolType === 'fishing_rod' ||
        hd.special === 'shield' || hd.special === 'bucket' || hd.special === 'water_bucket' || hd.special === 'lava_bucket'));
      if (!mainBlocks) return 'offhand';
    }
    return null;
  }

  startEating(hand = 'main') {
    const stack = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!this._canConsumeStack(stack)) return false;
    const def = getDef(stack.id);
    const isDrink = Boolean(def.potionEffect || def.special === 'milk_bucket' || def.special === 'honey_bottle');
    const duration = def.eatTime || (stack.id === ITEM.DRIED_KELP ? 0.8 : 1.6);
    this.eating = {
      hand,
      slot: this.inv.selected,
      itemId: stack.id,
      timer: 0,
      duration,
      tickTimer: 0.22,
      isDrink,
      def,
    };
    return true;
  }

  cancelEating() {
    this.eating = null;
  }

  _tickEating(dt, uiOpen) {
    if (!this.eating) return;
    const e = this.eating;
    const curStack = e.hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (uiOpen || !curStack || curStack.id !== e.itemId || (e.hand === 'main' && this.inv.selected !== e.slot)) {
      this.eating = null;
      return;
    }

    e.timer += dt;
    e.tickTimer -= dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = 0.25;
      if (e.isDrink) {
        this.audio?.playDrinkSip?.();
      } else {
        this.audio?.playEatCrunch?.();
        const [ex, ey, ez] = this.getEyePos();
        const [fx, fy, fz] = this.getForward();
        const col = e.itemId === ITEM.APPLE || e.itemId === ITEM.RAW_MEAT || e.itemId === ITEM.RAW_PORKCHOP || e.itemId === ITEM.RAW_MUTTON ? [0.88, 0.30, 0.28]
          : (e.itemId === ITEM.GOLDEN_APPLE || e.itemId === ITEM.ENCHANTED_GOLDEN_APPLE || e.itemId === ITEM.GOLDEN_CARROT ? [1.0, 0.86, 0.22]
          : (e.itemId === ITEM.DRIED_KELP ? [0.22, 0.42, 0.24] : [0.78, 0.56, 0.32]));
        this.renderer?.spawnHitParticles?.(ex + fx * 0.45, ey - 0.18 + fy * 0.35, ez + fz * 0.45, col, 3);
      }
    }

    if (e.timer >= e.duration) {
      const def = e.def;
      const hand = e.hand;
      this.eating = null;

      if (def.special === 'milk_bucket') {
        this.clearAllEffects();
        if (!this.creative) {
          if (hand === 'offhand') this.inv.offhand = { id: ITEM.BUCKET, count: 1 };
          else this.inv.slots[this.inv.selected] = { id: ITEM.BUCKET, count: 1 };
        }
        this.audio?.playDrinkSip?.();
        this.renderer?.spawnHitParticles?.(this.x, this.y + 1.25, this.z, [0.96, 0.98, 1.0], 14);
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (this.onToast) this.onToast('Drank Milk Bucket — cleared all status effects!');
        return;
      }

      if (def.potionEffect) {
        if (this.applyPotionEffect(def, this.onToast)) {
          if (!this.creative) {
            if (hand === 'offhand') {
              this.inv.offhand.count -= 1;
              if (this.inv.offhand.count <= 0) this.inv.offhand = null;
            } else {
              this.inv.consumeHeld(1);
            }
            this.inv.add(ITEM.GLASS_BOTTLE, 1);
          }
          this.audio?.playEat?.();
          if (this.onInventoryChanged) this.onInventoryChanged();
        }
        return;
      }

      // Standard, Golden & Honey Bottle foods/drinks
      const foodGain = def.food || 2;
      const satGain = def.saturation != null ? def.saturation : Math.min(2.0, foodGain * 0.4);
      this.hunger = Math.min(this.maxHunger, Math.floor(this.hunger + 1e-6) + foodGain);
      this.saturation = Math.min(HUNGER_CONFIG.maxSaturation, Math.min(this.hunger, this.saturation + satGain));
      this.hungerDrainAcc = 0;
      this.exhaustion = 0;
      this.hungerPulseTimer = 0.65;

      if (e.itemId === ITEM.HONEY_BOTTLE) {
        if (this.effects.poison) delete this.effects.poison;
        if (!this.creative) {
          if (hand === 'offhand') {
            this.inv.offhand.count -= 1;
            if (this.inv.offhand.count <= 0) this.inv.offhand = null;
          } else {
            this.inv.consumeHeld(1);
          }
          const rem = this.inv.addStackWithRemainder({ id: ITEM.GLASS_BOTTLE, count: 1 });
          if (rem.remaining > 0) this.world.spawnDroppedItem(this.x, this.y + 0.5, this.z, { id: ITEM.GLASS_BOTTLE, count: 1 });
        }
        this.audio?.playDrinkSip?.();
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (this.onToast) this.onToast('Drank Honey Bottle! (+6 Hunger & Poison cured)');
        return;
      }

      if (e.itemId === ITEM.GOLDEN_APPLE) {
        this.applyStatusEffect('regeneration', 5);
        this.applyStatusEffect('absorption', 120, { amount: 4 });
        if (this.onToast) this.onToast('Ate Golden Apple! (+Regeneration & Absorption)');
      } else if (e.itemId === ITEM.ENCHANTED_GOLDEN_APPLE) {
        this.applyStatusEffect('regeneration', 20);
        this.applyStatusEffect('absorption', 120, { amount: 16 });
        this.applyStatusEffect('fire_resistance', 300);
        if (this.onToast) this.onToast('Ate Enchanted Golden Apple!');
      } else if (e.itemId === ITEM.ROTTEN_FLESH && Math.random() < 0.8) {
        this._drainHunger(0.9);
      }

      if (!this.creative) {
        if (hand === 'offhand') {
          this.inv.offhand.count -= 1;
          if (this.inv.offhand.count <= 0) this.inv.offhand = null;
        } else {
          this.inv.consumeHeld(1);
        }
      }
      this.audio?.playEat?.();
      if (this.onInventoryChanged) this.onInventoryChanged();
    }
  }

  // ---- Hold-to-Draw Bow (Both Hands + Power / Punch / Flame / Infinity) ----
  getActiveBowHand() {
    if (this.inv.getHeld()?.id === ITEM.BOW) return 'main';
    if (this.inv.offhand?.id === ITEM.BOW) return 'offhand';
    return null;
  }

  shouldStartBowDraw() {
    if (this.hasInteractiveTarget()) return null;
    const held = this.inv.getHeld();
    if (held?.id === ITEM.BOW) return 'main';
    if (this.inv.offhand?.id === ITEM.BOW) {
      if (!held) return 'offhand';
      const hd = getDef(held.id);
      const mainHasRmbAction = Boolean(
        hd && (
          hd.isBlock || hd.food || hd.potionEffect || hd.plantBlock ||
          hd.special === 'shield' || hd.special === 'scanner' || hd.special === 'excavator' ||
          hd.special === 'flint_steel' || hd.special === 'xp_bottle' || hd.special === 'milk_bucket' ||
          hd.special === 'bucket' || hd.special === 'water_bucket' || hd.special === 'lava_bucket' ||
          hd.special === 'boat' || hd.special === 'saddle' ||
          hd.toolType === 'crossbow' || hd.toolType === 'trident' || hd.toolType === 'fishing_rod' ||
          hd.toolType === 'shears' || hd.toolType === 'hoe'
        )
      );
      if (!mainHasRmbAction) return 'offhand';
    }
    return null;
  }

  startBowDraw(onToast = null, preferredHand = null) {
    const hand = preferredHand || this.getActiveBowHand();
    if (!hand) return false;
    const bowItem = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!bowItem || bowItem.id !== ITEM.BOW) return false;
    if (!this.creative && this.inv.countOf(ITEM.ARROW) <= 0) {
      if (onToast) onToast('Out of Arrows! Craft Arrows from Flint, Stick & Feather/String');
      return false;
    }
    if (!this.bowDrawing) {
      this.bowDrawing = true;
      this.bowDrawTime = 0;
      this.bowCharge = 0;
      this.bowHand = hand;
      this.audio?.playBowDraw?.();
    }
    return true;
  }

  cancelBowDraw() {
    if (!this.bowDrawing && this.bowCharge === 0 && !this.bowHand) return;
    this.bowDrawing = false;
    this.bowDrawTime = 0;
    this.bowCharge = 0;
    this.bowHand = null;
  }

  releaseBowDraw(onToast = null) {
    if (!this.bowDrawing) return false;
    const drawTime = this.bowDrawTime;
    const charge = this.bowCharge;
    const hand = this.bowHand;
    this.cancelBowDraw();
    const minDraw = BALANCE_CONFIG.bowMinDrawTime ?? 0.15;
    if (drawTime < minDraw) return false;
    return this.fireBow(charge, onToast, hand);
  }

  fireBow(chargeFrac = 1.0, onToast = null, hand = null) {
    const activeHand = hand || this.getActiveBowHand();
    if (!activeHand) return false;
    const bowItem = activeHand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!bowItem || bowItem.id !== ITEM.BOW) return false;
    const hasInfinity = getEnchantLevel(bowItem, 'infinity') > 0;
    if (!this.creative && this.inv.countOf(ITEM.ARROW) <= 0) {
      if (onToast) onToast('Out of Arrows! Craft Arrows from Flint, Stick & Feather/String');
      return false;
    }
    if (!this.creative && !hasInfinity) this.inv.remove(ITEM.ARROW, 1);

    const powerLvl = getEnchantLevel(bowItem, 'power');
    const punchLvl = getEnchantLevel(bowItem, 'punch');
    const hasFlame = getEnchantLevel(bowItem, 'flame') > 0;
    const charge = Math.max(0.15, Math.min(1.0, chargeFrac));
    const power = (charge * (charge + 2.0)) / 3.0;
    const isCrit = charge >= 0.95;
    const baseBowDmg = getItemEffectiveDamage(ITEM.BOW);
    const critMult = isCrit ? (1.0 + (BALANCE_CONFIG.bowCritBonus ?? 0.25)) : (0.20 + 0.80 * power);
    let dmg = baseBowDmg * critMult;
    if (powerLvl > 0) dmg *= (1 + 0.25 * (powerLvl + 1));
    dmg = Math.round(dmg * 10) / 10;

    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();
    const spd = 8.5 + power * 31.5;
    const gravity = 18.5 - power * 8.0;
    const lift = 0.6 + power * 1.15;
    this.world.projectiles.push({
      kind: 'arrow',
      owner: 'player',
      x: ox + dx * 0.55,
      y: oy + dy * 0.55 - 0.08,
      z: oz + dz * 0.55,
      vx: dx * spd,
      vy: dy * spd + lift,
      vz: dz * spd,
      gravity,
      charge,
      power,
      isCrit,
      damage: dmg,
      punchLvl,
      flame: hasFlame,
      piercingLeft: 0,
      retrievable: !hasInfinity && !this.creative,
      hitIds: new Set(),
      age: 0,
    });

    this.triggerSwing();
    this.audio?.playBowRelease?.(charge, isCrit);
    if (!this.creative) {
      this._wearTool(activeHand === 'offhand' ? 'offhand' : 'main', 1);
    }
    return true;
  }

  // ---- Hold-to-Charge Heavy Crossbow (Both Hands, Quick Charge I–III, Persisted stack.charged, Multishot & Piercing) ----
  getActiveCrossbowHand() {
    if (this.inv.getHeld()?.id === ITEM.CROSSBOW) return 'main';
    if (this.inv.offhand?.id === ITEM.CROSSBOW) return 'offhand';
    return null;
  }

  shouldStartCrossbowAction() {
    if (this.hasInteractiveTarget()) return null;
    const held = this.inv.getHeld();
    if (held?.id === ITEM.CROSSBOW) return 'main';
    if (this.inv.offhand?.id === ITEM.CROSSBOW) {
      if (!held) return 'offhand';
      const hd = getDef(held.id);
      const mainBlocks = Boolean(hd && (hd.isBlock || hd.food || hd.potionEffect || hd.plantBlock ||
        hd.special === 'shield' || hd.special === 'milk_bucket' || hd.toolType === 'bow' ||
        hd.toolType === 'trident' || hd.toolType === 'fishing_rod' || hd.toolType === 'shears' || hd.toolType === 'hoe'));
      if (!mainBlocks) return 'offhand';
    }
    return null;
  }

  startCrossbowAction(onToast = null, preferredHand = null) {
    const hand = preferredHand || this.getActiveCrossbowHand();
    if (!hand) return false;
    const cbItem = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!cbItem || cbItem.id !== ITEM.CROSSBOW) return false;

    // Already locked & loaded -> FIRE immediately!
    if (cbItem.charged) {
      return this.fireCrossbow(hand, onToast);
    }

    // Begin smooth hold-to-charge winding!
    if (!this.creative && this.inv.countOf(ITEM.ARROW) <= 0) {
      if (onToast) onToast('Out of Arrows for Heavy Crossbow!');
      return false;
    }
    this.crossbowDrawing = true;
    this.crossbowLoading = true;
    this.crossbowDrawTime = 0;
    this.crossbowCharge = 0;
    this.crossbowHand = hand;
    this._crossbowClickStage = 0;
    this.audio?.playCrossbowCharge?.();
    return true;
  }

  cancelCrossbowDraw() {
    if (!this.crossbowDrawing && !this.crossbowLoading && this.crossbowCharge === 0) return;
    this.crossbowDrawing = false;
    this.crossbowLoading = false;
    this.crossbowDrawTime = 0;
    this.crossbowCharge = 0;
    this.crossbowHand = null;
    this._crossbowClickStage = 0;
  }

  releaseCrossbowDraw() {
    // If released BEFORE reaching 100%, cleanly cancel without firing or consuming an arrow!
    if (this.crossbowDrawing) {
      this.cancelCrossbowDraw();
    }
  }

  fireCrossbow(hand = 'main', onToast = null) {
    const cbItem = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!cbItem || cbItem.id !== ITEM.CROSSBOW || !cbItem.charged) return false;

    cbItem.charged = false;
    this.crossbowLoaded = false;
    this.crossbowCharge = 0;
    this.crossbowDrawing = false;
    this.crossbowLoading = false;

    const hasMultishot = getEnchantLevel(cbItem, 'multishot') > 0;
    const piercingLvl = getEnchantLevel(cbItem, 'piercing');
    const [ox, oy, oz] = this.getEyePos();
    const angles = hasMultishot ? [-0.175, 0, 0.175] : [0];
    const spd = 42.0; // Flatter, faster high-velocity bolt!
    const cbDmg = getItemEffectiveDamage(ITEM.CROSSBOW);

    for (let ai = 0; ai < angles.length; ai++) {
      const yawA = this.yaw + angles[ai];
      const dx = Math.cos(this.pitch) * Math.sin(yawA);
      const dy = Math.sin(this.pitch);
      const dz = Math.cos(this.pitch) * Math.cos(yawA);
      const isCenter = ai === (hasMultishot ? 1 : 0);
      this.world.projectiles.push({
        kind: 'arrow',
        owner: 'player',
        isBolt: true,
        x: ox + dx * 0.55,
        y: oy + dy * 0.55 - 0.08,
        z: oz + dz * 0.55,
        vx: dx * spd,
        vy: dy * spd + 0.65,
        vz: dz * spd,
        gravity: 9.2,
        damage: cbDmg,
        isCrit: true,
        piercingLeft: piercingLvl > 0 ? (piercingLvl + 1) : 0,
        ignoresShield: piercingLvl > 0,
        retrievable: piercingLvl > 0 && (!hasMultishot || isCenter),
        hitIds: new Set(),
        age: 0,
      });
    }

    // Brief recoil kickback
    this.pitch = Math.min(1.52, this.pitch + 0.035);
    this.triggerSwing();
    this.audio?.playCrossbowFire?.();
    if (!this.creative) {
      this._wearTool(hand === 'offhand' ? 'offhand' : 'main', hasMultishot ? 3 : 1);
    }
    if (this.onInventoryChanged) this.onInventoryChanged();
    if (onToast && hasMultishot) onToast('Multishot! Fired 3 bolts using 1 arrow!');
    return true;
  }

  // Legacy wrapper for any direct call
  fireOrLoadCrossbow(onToast = null) {
    return this.startCrossbowAction(onToast, 'main');
  }

  // ---- Hold-to-Throw Trident (Impaling, Loyalty Return, Riptide Water/Rain Vortex Dash, Channeling Lightning) ----
  shouldStartTridentDraw() {
    if (this.hasInteractiveTarget()) return null;
    if (this.inv.getHeld()?.id === ITEM.TRIDENT) return 'main';
    if (this.inv.offhand?.id === ITEM.TRIDENT) {
      const held = this.inv.getHeld();
      const hd = held ? getDef(held.id) : null;
      if (!hd || (!hd.isBlock && !hd.food && !hd.potionEffect && !hd.plantBlock && hd.toolType !== 'bow' && hd.toolType !== 'crossbow')) {
        return 'offhand';
      }
    }
    return null;
  }

  startTridentDraw(hand = 'main') {
    const stack = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!stack || stack.id !== ITEM.TRIDENT) return false;
    this.tridentDrawing = true;
    this.tridentDrawTime = 0;
    this.tridentCharge = 0;
    this.tridentHand = hand;
    return true;
  }

  cancelTridentDraw() {
    this.tridentDrawing = false;
    this.tridentDrawTime = 0;
    this.tridentCharge = 0;
    this.tridentHand = null;
  }

  releaseTridentDraw(onToast = null) {
    if (!this.tridentDrawing) return false;
    const charge = this.tridentCharge;
    const hand = this.tridentHand;
    this.cancelTridentDraw();
    if (charge < 0.45) return false;

    const stack = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!stack || stack.id !== ITEM.TRIDENT) return false;

    const riptideLvl = getEnchantLevel(stack, 'riptide');
    const loyaltyLvl = getEnchantLevel(stack, 'loyalty');
    const impalingLvl = getEnchantLevel(stack, 'impaling');
    const channelingLvl = getEnchantLevel(stack, 'channeling');

    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();

    // Riptide I–III: propels player forward in water/rain in spinning cyan vortex (prevents normal throwing!)
    if (riptideLvl > 0) {
      const isWet = this.inWater || (this.world?.weather?.state && this.world.weather.state !== 'clear');
      if (!isWet) {
        if (onToast) onToast('Riptide can only launch while in Water or Rain!');
        return false;
      }
      const dashSpeed = 14.5 + riptideLvl * 5.2;
      this.vx = dx * dashSpeed;
      this.vy = Math.max(4.5, dy * dashSpeed + 3.2);
      this.vz = dz * dashSpeed;
      this.onGround = false;
      this.riptideTimer = 0.50 + riptideLvl * 0.14;
      this.riptideLvl = riptideLvl;
      this.riptideHitIds.clear();
      this.audio?.playRiptideDash?.();
      this.renderer?.spawnHitParticles?.(this.x, this.y + 1.0, this.z, [0.22, 0.90, 0.96], 22);
      if (!this.creative) this._wearTool(hand === 'offhand' ? 'offhand' : 'main', 1);
      if (onToast) onToast(`Riptide ${riptideLvl}!`);
      return true;
    }

    // Standard Throw: preserve exact stack (enchants, customName, dur) for Loyalty return or ground pickup!
    const thrownStack = {
      ...stack,
      count: 1,
      enchants: stack.enchants ? { ...stack.enchants } : undefined,
    };
    if (!this.creative) {
      const maxD = getEffectiveMaxDurability(ITEMS[ITEM.TRIDENT]);
      const unb = getEnchantLevel(thrownStack, 'unbreaking');
      if (Math.random() < 1 / (unb + 1)) {
        thrownStack.dur = Math.max(1, (thrownStack.dur ?? maxD) - 1);
      }
      if (hand === 'offhand') this.inv.offhand = null;
      else this.inv.slots[this.inv.selected] = null;
      if (this.onInventoryChanged) this.onInventoryChanged();
    }

    const spd = 30.0;
    this.world.projectiles.push({
      kind: 'trident',
      owner: 'player',
      x: ox + dx * 0.65,
      y: oy + dy * 0.65 - 0.08,
      z: oz + dz * 0.65,
      vx: dx * spd,
      vy: dy * spd + 1.3,
      vz: dz * spd,
      gravity: 12.5,
      damage: 8,
      impalingLvl,
      loyaltyLvl,
      channelingLvl,
      tridentStack: thrownStack,
      returnHand: hand,
      embedded: false,
      returning: false,
      hitIds: new Set(),
      age: 0,
    });
    this.triggerSwing();
    this.audio?.playTridentThrow?.();
    return true;
  }

  // ---- Working Fishing Rod (Cast, Live 3D Bobber + Line, Bubble Trail, Bite Window, Luck of the Sea & Lure) ----
  useFishingRod(hand = 'main', onToast = null) {
    const stack = hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!stack || stack.id !== ITEM.FISHING_ROD) return false;

    // If bobber is already out -> REEL IN!
    if (this.fishingBobber) {
      const b = this.fishingBobber;
      this.fishingBobber = null;
      this.triggerSwing();

      if (b.state === 'bite') {
        const catchStack = this._rollFishingLoot(b.luckLvl || 0);
        const dx = this.x - b.x;
        const dy = (this.y + 1.1) - b.y;
        const dz = this.z - b.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        this.world.spawnDroppedItem(b.x, b.y + 0.35, b.z, catchStack, {
          vx: (dx / dist) * Math.min(9.5, dist * 1.15),
          vy: 4.8 + Math.min(3.0, dist * 0.25),
          vz: (dz / dist) * Math.min(9.5, dist * 1.15),
          pickupDelay: 0.28,
        });
        const xpGain = 1 + Math.floor(Math.random() * 6); // 1-6 XP orbs!
        this.spawnXPOrbs(this.x, this.y + 0.5, this.z, xpGain);
        this.audio?.playFishingReel?.();
        this.renderer?.spawnHitParticles?.(b.x, b.y + 0.25, b.z, [0.45, 0.85, 1.0], 14);
        if (!this.creative) this._wearTool(hand === 'offhand' ? 'offhand' : 'main', 1);
        const cDef = getDef(catchStack.id);
        if (onToast) onToast(`Caught ${cDef?.name || 'Item'}! (+${xpGain} XP)`);
      } else {
        this.audio?.playFishingCast?.();
      }
      return true;
    }

    // Cast a fresh bobber forward!
    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();
    const lureLvl = getEnchantLevel(stack, 'lure');
    const luckLvl = getEnchantLevel(stack, 'luck_of_the_sea');
    const baseWait = 5.0 + Math.random() * 15.0; // Authentic 5-20s wait
    const waitTimer = Math.max(1.5, baseWait - lureLvl * 5.0);

    this.fishingBobber = {
      x: ox + dx * 0.65,
      y: oy + dy * 0.45 - 0.1,
      z: oz + dz * 0.65,
      vx: dx * 15.5,
      vy: dy * 15.5 + 3.4,
      vz: dz * 15.5,
      state: 'cast',
      waitTimer,
      approachTimer: 0,
      biteTimer: 0,
      hand,
      rodSlot: this.inv.selected,
      lureLvl,
      luckLvl,
      bubbleAngle: Math.random() * Math.PI * 2,
      bubbleDist: 2.2,
      age: 0,
    };
    this.triggerSwing();
    this.audio?.playFishingCast?.();
    return true;
  }

  _rollFishingLoot(luckLvl = 0) {
    // Base: 85% Fish, 10% Junk (-2%/L), 5% Treasure (+2%/L up to ~11%)
    const treasureChance = Math.min(0.15, 0.05 + luckLvl * 0.02);
    const junkChance = Math.max(0.02, 0.10 - luckLvl * 0.02);
    const r = Math.random();
    if (r < treasureChance) {
      const pick = Math.random();
      if (pick < 0.34) return rollWeightedEnchantBook(Math.random);
      if (pick < 0.48) {
        const bow = { id: ITEM.BOW, count: 1, dur: 120 + Math.floor(Math.random() * 200), enchants: { power: 1 + Math.floor(Math.random() * 3) } };
        return bow;
      }
      if (pick < 0.60) {
        return { id: ITEM.FISHING_ROD, count: 1, dur: 24 + Math.floor(Math.random() * 35), enchants: Math.random() < 0.5 ? { lure: 1 + Math.floor(Math.random() * 2) } : { luck_of_the_sea: 1 + Math.floor(Math.random() * 2) } };
      }
      if (pick < 0.72) return { id: ITEM.SADDLE, count: 1 };
      if (pick < 0.84) return { id: ITEM.LAPIS, count: 2 + Math.floor(Math.random() * 3) };
      if (pick < 0.93) return { id: ITEM.GOLD_INGOT, count: 1 };
      return { id: ITEM.EMERALD, count: 1 };
    }
    if (r < treasureChance + junkChance) {
      const junk = [
        { id: ITEM.LEATHER, count: 1 },
        { id: ITEM.STRING, count: 1 },
        { id: ITEM.STICK, count: 1 },
        { id: ITEM.BONE, count: 1 },
        { id: ITEM.GLASS_BOTTLE, count: 1 },
        { id: ITEM.LEATHER_BOOTS, count: 1, dur: 10 + Math.floor(Math.random() * 25) },
      ];
      return junk[(Math.random() * junk.length) | 0];
    }
    return { id: ITEM.RAW_FISH, count: 1 };
  }

  _tickFishingBobber(dt) {
    const b = this.fishingBobber;
    if (!b) return;
    b.age += dt;
    // Cancel cleanly if rod unequipped or too far (> 32 blocks)
    const activeStack = b.hand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!activeStack || activeStack.id !== ITEM.FISHING_ROD ||
        (b.hand === 'main' && this.inv.selected !== b.rodSlot) ||
        Math.hypot(b.x - this.x, b.y - this.y, b.z - this.z) > 32) {
      this.fishingBobber = null;
      return;
    }

    const blk = this.world.getBlock(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
    if (b.state === 'cast') {
      b.vy -= 18.0 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const curB = this.world.getBlock(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      if (curB === B.WATER) {
        b.state = 'floating';
        b.vx = 0; b.vy = 0; b.vz = 0;
        b.y = Math.floor(b.y) + 0.88;
        this.audio?.playFishingSplash?.();
        this.renderer?.spawnHitParticles?.(b.x, b.y + 0.1, b.z, [0.55, 0.88, 1.0], 8);
      } else if (isSolidBlock(curB)) {
        b.vx = 0; b.vy = 0; b.vz = 0;
      }
      return;
    }

    if (blk !== B.WATER && this.world.getBlock(Math.floor(b.x), Math.floor(b.y - 0.3), Math.floor(b.z)) !== B.WATER) {
      b.state = 'cast';
      return;
    }

    const surfY = Math.floor(b.y) + 0.88;
    if (b.state === 'floating') {
      b.y = surfY + Math.sin(b.age * 3.4) * 0.04;
      b.waitTimer -= dt;
      if (b.waitTimer <= 0) {
        b.state = 'approach';
        b.approachTimer = 1.15;
        b.bubbleAngle = Math.random() * Math.PI * 2;
        b.bubbleDist = 2.1;
      }
    } else if (b.state === 'approach') {
      b.y = surfY + Math.sin(b.age * 5.0) * 0.05;
      b.approachTimer -= dt;
      b.bubbleDist = Math.max(0.05, (b.approachTimer / 1.15) * 2.1);
      if (Math.random() < dt * 18) {
        const bx = b.x + Math.cos(b.bubbleAngle) * b.bubbleDist;
        const bz = b.z + Math.sin(b.bubbleAngle) * b.bubbleDist;
        this.renderer?.spawnHitParticles?.(bx, surfY + 0.05, bz, [0.75, 0.94, 1.0], 2);
      }
      if (b.approachTimer <= 0) {
        b.state = 'bite';
        b.biteTimer = 1.35;
        this.audio?.playFishingSplash?.();
        this.renderer?.spawnHitParticles?.(b.x, surfY + 0.12, b.z, [0.72, 0.95, 1.0], 14);
      }
    } else if (b.state === 'bite') {
      b.y = surfY - 0.28 + Math.sin(b.age * 24) * 0.05;
      b.biteTimer -= dt;
      if (b.biteTimer <= 0) {
        // Missed bite — return smoothly to floating for next fish!
        b.state = 'floating';
        const baseWait = 4.5 + Math.random() * 14.0;
        b.waitTimer = Math.max(1.5, baseWait - (b.lureLvl || 0) * 5.0);
      }
    }
  }

  cancelActiveHoldActions() {
    this.cancelBowDraw();
    this.cancelCrossbowDraw();
    this.cancelTridentDraw();
    this.cancelEating();
    this.fishingBobber = null;
  }

  // Contextual on-screen prompt helper for Iron Shears (Sheep & Leaves), Cow Milking, Fishing Bite, etc.
  getInteractionPrompt() {
    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

    if (this.fishingBobber && this.fishingBobber.state === 'bite') {
      return { text: '[RMB] Reel In Catch!', kind: 'fishing', accent: '#38bdf8' };
    }

    const ent = this.raycastEntity(4.5, null, null, true)
      || (this.targetEntity && Math.hypot(this.targetEntity.x - this.x, this.targetEntity.z - this.z) <= 4.5 ? this.targetEntity : null);
    if (ent && ent.kind === 'sheep' && heldDef?.toolType === 'shears') {
      if (ent.sheared) {
        return { text: 'Wool Regrowing...', kind: 'shears_wait', iconId: ITEM.SHEARS, woolColor: ent.woolColor || 'white' };
      }
      return { text: '[RMB] Shear Sheep', kind: 'shears_sheep', iconId: ITEM.SHEARS, woolColor: ent.woolColor || 'white' };
    }
    if (ent && ent.kind === 'cow' && heldDef?.special === 'bucket') {
      return { text: '[RMB] Milk Cow', kind: 'milk', iconId: ITEM.MILK_BUCKET };
    }
    if (ent && ent.kind === 'villager') {
      const profTitle = ent.professionName || ent.name || 'Villager';
      return { text: `[RMB] Trade · ${profTitle}`, kind: 'villager' };
    }

    const hit = this.targetHit;
    if (hit && isLeafBlock(hit.id)) {
      if (heldDef?.toolType === 'shears') {
        return { text: '[LMB] Harvest Leaves', kind: 'shears_leaves', iconId: ITEM.SHEARS };
      }
      return { text: 'Shears for Leaves', kind: 'hint_subtle' };
    }
    return null;
  }

  throwXPBottle(onToast = null) {
    const held = this.inv.getHeld();
    if (!held || held.id !== ITEM.XP_BOTTLE) return false;
    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();
    const spd = 14.5;
    this.world.projectiles.push({
      kind: 'xp_bottle',
      owner: 'player',
      x: ox + dx * 0.5,
      y: oy + dy * 0.5 - 0.1,
      z: oz + dz * 0.5,
      vx: dx * spd,
      vy: dy * spd + 3.2,
      vz: dz * spd,
      age: 0,
    });
    if (!this.creative) this.inv.consumeHeld(1);
    this.triggerSwing();
    this.audio?.playAttack?.();
    if (this.onInventoryChanged) this.onInventoryChanged();
    return true;
  }

  _hasOpenSkyAt(wx, wy, wz) {
    const bx = Math.floor(wx), bz = Math.floor(wz);
    for (let y = Math.floor(wy) + 2; y < CHUNK_HEIGHT - 1; y++) {
      if (isOpaqueBlock(this.world.getBlock(bx, y, bz))) return false;
    }
    return true;
  }

  _tickProjectiles(dt) {
    const projs = this.world.projectiles;
    if (!projs || projs.length === 0) return;
    const ents = this.renderer?.entities || [];

    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      p.age += dt;

      // Loyalty returning Trident flies smoothly right back into player's inventory/hand!
      if (p.kind === 'trident' && p.returning) {
        const dx = this.x - p.x;
        const dy = (this.y + 1.05) - p.y;
        const dz = this.z - p.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const retSpd = 16.0 + (p.loyaltyLvl || 1) * 7.5;
        p.vx = (dx / dist) * retSpd;
        p.vy = (dy / dist) * retSpd;
        p.vz = (dz / dist) * retSpd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (Math.random() < dt * 25) {
          this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [0.35, 0.92, 0.95], 1);
        }
        if (dist < 1.25 || p.age > 8.0) {
          if (!this.creative && p.tridentStack) {
            if (p.returnHand === 'offhand' && !this.inv.offhand) {
              this.inv.offhand = p.tridentStack;
            } else if (!this.inv.slots[this.inv.selected]) {
              this.inv.slots[this.inv.selected] = p.tridentStack;
            } else {
              const res = this.inv.addStackWithRemainder(p.tridentStack);
              if (res.remaining > 0) this.world.spawnDroppedItem(this.x, this.y + 0.5, this.z, p.tridentStack);
            }
            if (this.onInventoryChanged) this.onInventoryChanged();
          }
          this.audio?.playTridentReturn?.();
          projs.splice(i, 1);
        }
        continue;
      }

      // Embedded player Trident waiting to be retrieved (non-Loyalty)
      if (p.kind === 'trident' && p.embedded) {
        if (p.age > 120) { projs.splice(i, 1); continue; }
        const dist = Math.hypot(this.x - p.x, (this.y + 0.9) - p.y, this.z - p.z);
        if (dist < 1.65 && p.age > 0.35) {
          if (!this.creative && p.tridentStack) {
            const res = this.inv.addStackWithRemainder(p.tridentStack);
            if (res.remaining > 0) continue;
            if (this.onInventoryChanged) this.onInventoryChanged();
          }
          this.audio?.playPickup?.();
          projs.splice(i, 1);
        }
        continue;
      }

      if (p.age > 7.5) {
        if (p.kind === 'trident' && p.owner === 'player' && p.loyaltyLvl > 0) {
          p.returning = true;
          p.age = 0;
          continue;
        }
        projs.splice(i, 1);
        continue;
      }

      const inWaterNow = this.world.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) === B.WATER;
      const grav = p.gravity ?? (p.kind === 'xp_bottle' ? 20.0 : 14.0);
      p.vy -= (inWaterNow && p.kind === 'trident' ? grav * 0.45 : grav) * dt;
      if (inWaterNow && p.kind === 'arrow') {
        const drag = Math.max(0.2, 1 - dt * 3.5);
        p.vx *= drag; p.vy *= drag; p.vz *= drag;
      }

      // Golden crit trail / Flame trail / Trident aquatic shimmer
      if (p.kind === 'arrow' && p.flame && Math.random() < Math.min(1, dt * 45)) {
        this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [1.0, 0.52, 0.14], 1);
      } else if (p.kind === 'arrow' && p.isCrit && Math.random() < Math.min(1, dt * 40)) {
        this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [1.0, 0.92, 0.46], 1);
      } else if (p.kind === 'trident' && Math.random() < Math.min(1, dt * 36)) {
        this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [0.28, 0.88, 0.90], 1);
      }

      const steps = 3;
      const sdt = dt / steps;
      let removed = false;
      for (let s = 0; s < steps && !removed; s++) {
        p.x += p.vx * sdt;
        p.y += p.vy * sdt;
        p.z += p.vz * sdt;

        const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
        const blk = this.world.getBlock(bx, by, bz);

        // Wooden Pressure Plate reacts to arrows!
        if (blk === B.WOODEN_PRESSURE_PLATE && p.kind === 'arrow') {
          this.world.setPressurePlateActive(bx, by, bz, true);
          this._activePlates.add(`${bx},${by},${bz}`);
        }

        if (isSolidBlock(blk)) {
          if (p.kind === 'xp_bottle') {
            // AUTHENTIC FLAT 3–11 XP (avg 7), NEVER +1 full level!
            const xpVal = 3 + Math.floor(Math.random() * 9);
            this.spawnXPOrbs(p.x - p.vx * sdt, p.y - p.vy * sdt + 0.15, p.z - p.vz * sdt, xpVal);
            this.renderer?.spawnHitParticles?.(p.x, p.y + 0.2, p.z, [0.55, 1.0, 0.35], 16);
            this.audio?.playBreak?.(MAT.GLASS);
            projs.splice(i, 1);
            removed = true;
            break;
          } else if (p.kind === 'trident') {
            this.audio?.playTridentHit?.();
            this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [0.35, 0.88, 0.92], 10);
            if (p.owner === 'player') {
              if (p.loyaltyLvl > 0) {
                p.returning = true;
                p.age = 0;
              } else {
                p.embedded = true;
                p.x -= p.vx * sdt * 0.6;
                p.y -= p.vy * sdt * 0.6;
                p.z -= p.vz * sdt * 0.6;
                p.vx = 0; p.vy = 0; p.vz = 0;
                p.age = 0;
              }
              removed = true;
              break;
            } else {
              projs.splice(i, 1);
              removed = true;
              break;
            }
          } else {
            // Arrow hit solid block (Flame ignites TNT & unlit Campfire!)
            if (p.flame) {
              if (blk === B.TNT) this.primeTnt(bx, by, bz, 4.0);
              else if (blk === B.CAMPFIRE && this.world.getMeta(bx, by, bz) !== 0) {
                this.world.setMeta(bx, by, bz, 0, true);
              }
            }
            this.audio?.playHit?.(BLOCKS[blk]?.mat || MAT.WOOD);
            this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, p.isCrit ? [1.0, 0.90, 0.48] : [0.85, 0.82, 0.72], p.isCrit ? 8 : 4);
            if (p.retrievable) {
              this.world.spawnDroppedItem(p.x - p.vx * sdt, p.y - p.vy * sdt + 0.15, p.z - p.vz * sdt, { id: ITEM.ARROW, count: 1 }, { pickupDelay: 0.25, spread: 0.3 });
            }
            projs.splice(i, 1);
            removed = true;
            break;
          }
        }

        if ((p.kind === 'arrow' || p.kind === 'trident') && p.owner === 'player') {
          for (let ei = ents.length - 1; ei >= 0; ei--) {
            const e = ents[ei];
            if (!e || e.hp <= 0 || p.hitIds.has(e)) continue;
            const h = e.height || 1.2;
            const r = (e.radius || 0.55) + 0.25;
            const ey = (e.kind === 'fish' || e.kind === 'bird') ? e.y : (e.y + h * 0.5);
            if (Math.abs(p.x - e.x) < r && Math.abs(p.z - e.z) < r && Math.abs(p.y - ey) < h * 0.68) {
              p.hitIds.add(e);
              let hitDmg = p.damage || 8;
              if (p.kind === 'trident' && p.impalingLvl > 0 && (AQUATIC_KINDS.has(e.kind) || this._isEntityWetOrInRain(e))) {
                hitDmg += 2.5 * p.impalingLvl;
              }
              this._damageMob(e, Math.round(hitDmg * 10) / 10, Boolean(p.isCrit || hitDmg >= 11), p.vx, p.vz, 0, {
                knockBonus: (p.punchLvl || 0) * 3.0,
                fireSeconds: p.flame ? 5.0 : 0,
              });

              if (p.kind === 'trident') {
                this.audio?.playTridentHit?.();
                // Channeling: during Thunderstorm under open sky, summon a real crackling Lightning Bolt!
                if (p.channelingLvl > 0 && this.world?.weather?.state === 'thunder' && this._hasOpenSkyAt(e.x, e.y, e.z)) {
                  this.world.spawnLightningBolt(e.x, e.y, e.z);
                  if (e.hp > 0) this._damageMob(e, 5, true, 0, 0, 0, { fireSeconds: 3.0 });
                  if (this.onToast) this.onToast('Channeling summoned a Lightning Bolt!');
                }
                if (p.loyaltyLvl > 0) {
                  p.returning = true;
                  p.age = 0;
                } else {
                  p.vx *= -0.15;
                  p.vy = 2.0;
                  p.vz *= -0.15;
                  // Drop retrievable Trident item cleanly if non-Loyalty hits mob
                  if (!this.creative && p.tridentStack) {
                    this.world.spawnDroppedItem(e.x, ey, e.z, p.tridentStack, { pickupDelay: 0.35 });
                  }
                  projs.splice(i, 1);
                }
                removed = true;
                break;
              }

              if (p.piercingLeft > 0) {
                p.piercingLeft--;
                if (p.piercingLeft <= 0) {
                  if (p.retrievable) {
                    this.world.spawnDroppedItem(e.x, ey, e.z, { id: ITEM.ARROW, count: 1 }, { pickupDelay: 0.25, spread: 0.3 });
                  }
                  projs.splice(i, 1);
                  removed = true;
                  break;
                }
              } else {
                projs.splice(i, 1);
                removed = true;
                break;
              }
            }
          }
        } else if ((p.kind === 'arrow' || p.kind === 'trident') && (p.owner === 'skeleton' || p.owner === 'raider' || p.owner === 'drowned')) {
          const dx = p.x - this.x;
          const dz = p.z - this.z;
          if (Math.hypot(dx, dz) < 0.58 && p.y >= this.y - 0.05 && p.y <= this.y + PLAYER_H + 0.1) {
            const diffMult = this.getDifficultyConfig().hostileDamageMult || 1.0;
            const rawD = Math.round((p.damage || (p.kind === 'trident' ? 8 : 4)) * diffMult * 10) / 10;
            this.takeDamage(rawD, 'projectile', { x: p.x - p.vx * 0.2, y: p.y, z: p.z - p.vz * 0.2 }, rawD, p.attacker || null);
            projs.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
    }
  }

  update(dt, input, uiOpen) {
    const clampedDt = Math.min(dt, 0.05);
    if (this.placeCooldown > 0) this.placeCooldown -= clampedDt;
    if (this.attackCooldown > 0) this.attackCooldown -= clampedDt;
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - clampedDt);
    if (this.lastDamagePopup) {
      this.lastDamagePopup.timer -= clampedDt;
      if (this.lastDamagePopup.timer <= 0) this.lastDamagePopup = null;
    }
    if (this.lastHitEntityTimer > 0) {
      this.lastHitEntityTimer -= clampedDt;
      if (this.lastHitEntityTimer <= 0) this.lastHitEntity = null;
    }

    // Tick active status effects, dropped items, XP orbs, projectiles, TNT, eating & fishing bobber
    this._tickEffects(clampedDt);
    this._tickDroppedItems(clampedDt);
    this._tickXPOrbs(clampedDt);
    this._tickProjectiles(clampedDt);
    this._tickTnt(clampedDt);
    this._tickEating(clampedDt, uiOpen);
    this._tickFishingBobber(clampedDt);

    // Tick Hold-to-Draw Bow charge
    const heldNow = this.inv.getHeld();
    if (this.bowDrawing) {
      const stillHoldingBow = this.bowHand === 'offhand'
        ? this.inv.offhand?.id === ITEM.BOW
        : heldNow?.id === ITEM.BOW;
      const hasAmmo = this.creative || this.inv.countOf(ITEM.ARROW) > 0;
      if (uiOpen || !stillHoldingBow || !hasAmmo) {
        this.cancelBowDraw();
      } else {
        const fullDrawTime = Math.max(0.2, BALANCE_CONFIG.bowFullDrawTime ?? 0.9);
        this.bowDrawTime += clampedDt;
        this.bowCharge = Math.min(1.0, this.bowDrawTime / fullDrawTime);
      }
    }

    // Tick Hold-to-Charge Heavy Crossbow (matches Bow feel, Quick Charge I–III, persists stack.charged across slot/hand swaps!)
    if (this.crossbowDrawing) {
      const cbStack = this.crossbowHand === 'offhand' ? this.inv.offhand : heldNow;
      const stillHoldingCb = Boolean(cbStack && cbStack.id === ITEM.CROSSBOW && !cbStack.charged);
      const hasAmmo = this.creative || this.inv.countOf(ITEM.ARROW) > 0;
      if (uiOpen || !stillHoldingCb || !hasAmmo) {
        this.cancelCrossbowDraw();
      } else {
        const qc = getEnchantLevel(cbStack, 'quick_charge');
        const reloadTime = Math.max(0.35, 1.25 - qc * 0.25);
        this.crossbowDrawTime += clampedDt;
        this.crossbowCharge = Math.min(1.0, this.crossbowDrawTime / reloadTime);
        if (this._crossbowClickStage === 0 && this.crossbowCharge >= 0.40) {
          this._crossbowClickStage = 1;
          this.audio?.playCrossbowCharge?.();
        } else if (this._crossbowClickStage === 1 && this.crossbowCharge >= 0.78) {
          this._crossbowClickStage = 2;
          this.audio?.playCrossbowCharge?.();
        }
        if (this.crossbowCharge >= 1.0) {
          this.crossbowDrawing = false;
          this.crossbowLoading = false;
          this.crossbowCharge = 1.0;
          if (this.creative || this.inv.remove(ITEM.ARROW, 1)) {
            cbStack.charged = true;
            this.crossbowLoaded = true;
            this.audio?.playCrossbowLock?.();
            if (this.onInventoryChanged) this.onInventoryChanged();
          } else {
            this.cancelCrossbowDraw();
          }
        }
      }
    } else {
      // Reflect persisted loaded state on whichever hand currently holds a Crossbow!
      const mainCb = heldNow?.id === ITEM.CROSSBOW ? heldNow : null;
      const offCb = this.inv.offhand?.id === ITEM.CROSSBOW ? this.inv.offhand : null;
      this.crossbowLoaded = Boolean((mainCb && mainCb.charged) || (offCb && offCb.charged));
      this.crossbowCharge = this.crossbowLoaded ? 1.0 : 0;
    }

    // Tick Hold-to-Throw Trident (~0.55s charge)
    if (this.tridentDrawing) {
      const trStack = this.tridentHand === 'offhand' ? this.inv.offhand : heldNow;
      if (uiOpen || !trStack || trStack.id !== ITEM.TRIDENT) {
        this.cancelTridentDraw();
      } else {
        this.tridentDrawTime += clampedDt;
        this.tridentCharge = Math.min(1.0, this.tridentDrawTime / 0.55);
      }
    }

    // Tick Riptide spinning water-vortex lunge & mob collision damage
    if (this.riptideTimer > 0) {
      this.riptideTimer = Math.max(0, this.riptideTimer - clampedDt);
      if (Math.random() < clampedDt * 45) {
        this.renderer?.spawnHitParticles?.(this.x, this.y + 0.9, this.z, [0.24, 0.90, 0.96], 2);
      }
      const ents = this.renderer?.entities || [];
      const trHeld = heldNow?.id === ITEM.TRIDENT ? heldNow : (this.inv.offhand?.id === ITEM.TRIDENT ? this.inv.offhand : null);
      const impLvl = getEnchantLevel(trHeld, 'impaling');
      for (let i = ents.length - 1; i >= 0; i--) {
        const e = ents[i];
        if (!e || e.hp <= 0 || this.riptideHitIds.has(e) || e === this.ridingEntity) continue;
        if (Math.hypot(e.x - this.x, e.z - this.z) < (e.radius || 0.6) + 0.95 && Math.abs((e.y + 0.6) - (this.y + 0.9)) < 1.35) {
          this.riptideHitIds.add(e);
          let rDmg = 8;
          if (impLvl > 0 && (AQUATIC_KINDS.has(e.kind) || this._isEntityWetOrInRain(e))) rDmg += 2.5 * impLvl;
          this._damageMob(e, rDmg, true, this.vx, this.vz, 0);
        }
      }
    }

    // Tick saplings growth (Oak & Cherry Blossom saplings!)
    for (const [k, entry] of this.world.saplings) {
      const rem = (typeof entry === 'number' ? entry : entry.timer) - clampedDt;
      const isCherry = typeof entry === 'object' && entry.cherry;
      if (rem <= 0) {
        this.world.saplings.delete(k);
        const [sx, sy, sz] = k.split(',').map(Number);
        const curB = this.world.getBlock(sx, sy, sz);
        if (curB === B.SAPLING || curB === B.CHERRY_SAPLING) {
          this.world.growSapling(sx, sy, sz, isCherry || curB === B.CHERRY_SAPLING);
        }
      } else {
        this.world.saplings.set(k, typeof entry === 'number' ? rem : { timer: rem, cherry: isCherry });
      }
    }

    // Swing animation (boosted by Haste potion, slowed slightly by Mining Fatigue!)
    if (this.swinging) {
      const swingSpeed = this.hasEffect('mining_fatigue') ? 2.1 : (this.hasEffect('haste') ? 7.2 : 5.2);
      this.swingProg += clampedDt * swingSpeed;
      if (this.swingProg >= 1.0) {
        this.swingProg = 0;
        this.swinging = false;
      }
    }

    if (this._dismountCooldown > 0) this._dismountCooldown = Math.max(0, this._dismountCooldown - clampedDt);
    if (this.ridingEntity) {
      const alive = this.ridingEntity.hp > 0 && (!this.renderer?.entities || this.renderer.entities.includes(this.ridingEntity));
      if (!alive) {
        this.ridingEntity.rider = null;
        this.ridingEntity = null;
      }
    }

    // Environment checks
    const fy = Math.floor(this.y + 0.1);
    const hy = Math.floor(this.getEyePos()[1]);
    const feetBlock = this.world.getBlock(Math.floor(this.x), fy, Math.floor(this.z));
    const headBlock = this.world.getBlock(Math.floor(this.x), hy, Math.floor(this.z));
    const underBlock = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.12), Math.floor(this.z));
    const isWet = (id, y) => id === B.WATER || (y <= SEA_LEVEL && (id === B.TALL_GRASS || id === B.BAMBOO));
    this.inWater = isWet(feetBlock, fy) || isWet(headBlock, hy);
    this.headUnderwater = isWet(headBlock, hy);
    this.onLadder = BLOCKS[feetBlock]?.climbable || BLOCKS[headBlock]?.climbable;
    const inCobweb = this._isInCobweb(this.x, this.y, this.z);
    const onSoulSand = underBlock === B.SOUL_SAND;

    if (!uiOpen) {
      const keyLookSpeed = 2.1 * clampedDt;
      if (input.keys.ArrowLeft) this.yaw += keyLookSpeed;
      if (input.keys.ArrowRight) this.yaw -= keyLookSpeed;
      if (input.keys.ArrowUp) this.pitch = Math.min(1.52, this.pitch + keyLookSpeed * 0.85);
      if (input.keys.ArrowDown) this.pitch = Math.max(-1.52, this.pitch - keyLookSpeed * 0.85);
    }

    let moveF = 0, moveR = 0;
    if (!uiOpen) {
      if (input.keys.KeyW) moveF += 1;
      if (input.keys.KeyS) moveF -= 1;
      if (input.keys.KeyD) moveR += 1;
      if (input.keys.KeyA) moveR -= 1;
      if (input.joyY) moveF += input.joyY;
      if (input.joyX) moveR += input.joyX;
    }

    const wantJump = !uiOpen && (input.keys.Space || input.touchJump);
    const holdShift = Boolean(input.keys.ShiftLeft || input.keys.ShiftRight || input.shiftHeld);
    const wantCrouchRaw = !uiOpen && Boolean(holdShift || input.keys.KeyC || input.touchCrouch);

    // Authentic Bed Sleeping Sequence: lowered pillow perspective, wide-angle FOV (+12°), cozy roll & smooth fade-to-dawn!
    if (this.sleeping) {
      const s = this.sleeping;
      s.timer += clampedDt;
      const tEase = Math.min(1, s.timer / 0.50);
      const smooth = 1 - Math.pow(1 - tEase, 3);
      // Shortest-angle yaw interpolation toward foot of bed
      let dyaw = ((s.targetYaw - s.startYaw + Math.PI) % (Math.PI * 2));
      if (dyaw < 0) dyaw += Math.PI * 2;
      dyaw -= Math.PI;
      this.yaw = s.startYaw + dyaw * smooth;
      this.pitch = s.startPitch + (s.targetPitch - s.startPitch) * smooth;
      this.cameraRoll += (0.11 - this.cameraRoll) * Math.min(1, clampedDt * 8);
      this.fovOffset += (12.0 - this.fovOffset) * Math.min(1, clampedDt * 6);
      this.vx = this.vy = this.vz = 0;
      this.breakProgress = 0;
      this.targetHit = null;
      this.targetEntity = null;
      if (wantCrouchRaw && s.timer > 0.25) {
        this.wakeUp(false, this.onToast);
        return;
      }
      if (s.timer >= s.duration) {
        if (s.onComplete) s.onComplete();
        this.wakeUp(true, this.onToast);
      }
      return;
    }
    if (Math.abs(this.cameraRoll) > 0.001) {
      this.cameraRoll *= Math.exp(-12 * clampedDt);
      if (Math.abs(this.cameraRoll) < 0.001) this.cameraRoll = 0;
    }

    if (this.ridingEntity && wantCrouchRaw && this._dismountCooldown <= 0) {
      this.dismountHorse(this.onToast);
    }

    const mounted = Boolean(this.ridingEntity);
    const inBoat = Boolean(this.ridingEntity && this.ridingEntity.kind === 'boat');
    let wantCrouch = !mounted && wantCrouchRaw;
    if (!mounted && !wantCrouch && this.crouching && !this.flying && this._collidesAt(this.x, this.y, this.z, PLAYER_H)) {
      wantCrouch = true;
    }
    this.crouching = wantCrouch;

    const targetCrouchDrop = (this.crouching && !this.flying && !mounted) ? CROUCH_EYE_DROP : 0;
    this.crouchOffset += (targetCrouchDrop - this.crouchOffset) * Math.min(1, clampedDt * 15);
    if (Math.abs(this.crouchOffset - targetCrouchDrop) < 0.002) this.crouchOffset = targetCrouchDrop;

    const activeShield = this.shieldDisabledTimer <= 0 ? this.inv.getActiveShield() : null;
    const wantBlock = !uiOpen && Boolean(activeShield) && !this.eating && (wantCrouch || Boolean(input.blocking));
    this.shieldBlocking = wantBlock;

    // Sprint gate: disabled at hunger <= 4 (20% / 2 segments), eating, drawing, blocking, crouching, or cobwebs!
    const busyDrawing = Boolean(this.bowDrawing || this.crossbowDrawing || this.tridentDrawing || this.eating);
    const canSprintHunger = this.creative || this.hunger > HUNGER_CONFIG.sprintLockThreshold + 1e-4;
    const wantSprint = !uiOpen && !mounted && (Boolean(input.sprintActive) || Boolean(input.keys.ControlLeft) || (input.joyY > 0.86)) &&
      moveF > 0.25 && !wantCrouch && !wantBlock && !busyDrawing && !inCobweb && canSprintHunger;
    this.sprinting = wantSprint;
    if (!wantSprint && input.sprintActive && (moveF <= 0.1 || wantCrouch || wantBlock || busyDrawing || inCobweb || mounted || !canSprintHunger)) {
      input.sprintActive = false;
    }

    const speedPotionBoost = this.hasEffect('speed') ? 1.42 : 1.0;
    const bowZoomFov = this.bowDrawing ? (-9.0 * Math.pow(Math.max(0, Math.min(1, this.bowCharge)), 0.85))
      : (this.crossbowDrawing ? (-4.5 * this.crossbowCharge) : 0.0);
    const boatSpeedMag = inBoat ? Math.hypot(this.vx, this.vz) : 0;
    const targetFovOff = (inBoat ? Math.min(10.0, boatSpeedMag * 0.65)
      : (mounted && (Math.abs(moveF) > 0.1 || Math.abs(moveR) > 0.1) ? 8.0
      : (this.riptideTimer > 0 ? 11.0 : (this.sprinting ? 7.5 : (this.flying ? 4.0 : (this.crouching ? -2.0 : 0.0))))))
      + (this.hasEffect('speed') ? 5.5 : 0.0) + bowZoomFov;
    this.fovOffset += (targetFovOff - this.fovOffset) * Math.min(1, clampedDt * 10);

    let attemptedCactusHit = null;
    if (inBoat) {
      // Authentic Minecraft Wooden Boat Rowing Physics:
      // Keyboard W/S rows forward/backward, A/D steers boat yaw independently of free mouse look!
      // Water = 8.0 b/s buoyant + current drift + wake particles; Ice/Frosted Ice = ~40 b/s; Land = ~2.0 b/s!
      const boat = this.ridingEntity;
      const turnRate = 2.35;
      if (Math.abs(moveR) > 0.05) {
        boat.yaw -= moveR * turnRate * clampedDt;
      }
      // Animate dual 3D oars smoothly matching real rowing strokes!
      const rowRate = 7.5 * clampedDt;
      if (moveF > 0.1) {
        boat.oarPhaseL = (boat.oarPhaseL || 0) + rowRate;
        boat.oarPhaseR = (boat.oarPhaseR || 0) + rowRate;
      } else if (moveF < -0.1) {
        boat.oarPhaseL = (boat.oarPhaseL || 0) - rowRate * 0.75;
        boat.oarPhaseR = (boat.oarPhaseR || 0) - rowRate * 0.75;
      } else if (moveR < -0.1) {
        boat.oarPhaseR = (boat.oarPhaseR || 0) + rowRate; // Turning left strokes right oar
      } else if (moveR > 0.1) {
        boat.oarPhaseL = (boat.oarPhaseL || 0) + rowRate; // Turning right strokes left oar
      }

      const bfx = Math.sin(boat.yaw);
      const bfz = Math.cos(boat.yaw);
      const bx = Math.floor(boat.x);
      const bz = Math.floor(boat.z);
      const bAt = this.world.getBlock(bx, Math.floor(boat.y), bz);
      const bBelow = this.world.getBlock(bx, Math.floor(boat.y - 0.14), bz);
      const onWater = bAt === B.WATER || bBelow === B.WATER;
      const onIce = !onWater && (bBelow === B.ICE || bBelow === B.FROSTED_ICE);

      let maxSpd = onWater ? 8.0 : (onIce ? 40.0 : 2.0);
      let accel = onWater ? 4.8 : (onIce ? 1.85 : 6.0);
      let drag = onWater ? 2.4 : (onIce ? 0.42 : 7.5);
      const thrust = moveF > 0.05 ? moveF : (moveF < -0.05 ? moveF * 0.45 : 0);

      if (Math.abs(thrust) > 0.01) {
        const targetVx = bfx * thrust * maxSpd;
        const targetVz = bfz * thrust * maxSpd;
        const a = Math.min(1, accel * clampedDt);
        this.vx += (targetVx - this.vx) * a;
        this.vz += (targetVz - this.vz) * a;
      } else {
        const damp = Math.exp(-drag * clampedDt);
        this.vx *= damp;
        this.vz *= damp;
      }

      if (onWater) {
        let waterTop = Math.floor(boat.y);
        if (bAt !== B.WATER) waterTop = Math.floor(boat.y - 0.14);
        while (waterTop < CHUNK_HEIGHT - 2 && this.world.getBlock(bx, waterTop + 1, bz) === B.WATER) waterTop++;
        const targetY = waterTop + 0.84;
        boat.y += (targetY - boat.y) * Math.min(1, clampedDt * 14);
        this.vy = 0;
        this.onGround = false;
        // Flowing water current push
        if (typeof this.world.getWaterFlowVector === 'function') {
          const fv = this.world.getWaterFlowVector(bx, waterTop, bz);
          if (fv && (fv.x || fv.z)) {
            this.vx += (fv.x || 0) * 1.4 * clampedDt;
            this.vz += (fv.z || 0) * 1.4 * clampedDt;
          }
        }
        // Wake foam spray & subtle rowing splash audio
        const bSpd = Math.hypot(this.vx, this.vz);
        if (bSpd > 0.8) {
          this._boatSplashTimer -= clampedDt;
          if (this._boatSplashTimer <= 0) {
            this._boatSplashTimer = Math.max(0.18, 0.46 - bSpd * 0.03);
            this.audio?.playStep?.(MAT.WATER);
          }
          if (Math.random() < clampedDt * 16) {
            const brx = Math.cos(boat.yaw), brz = -Math.sin(boat.yaw);
            const side = Math.random() < 0.5 ? -0.72 : 0.72;
            this.renderer?.spawnHitParticles?.(
              boat.x + brx * side - bfx * 0.55,
              boat.y + 0.10,
              boat.z + brz * side - bfz * 0.55,
              [0.72, 0.90, 1.0],
              2
            );
          }
        }
      } else {
        // Gravity + smooth ground/ice landing with ZERO fall damage inside a boat!
        this.vy = Math.max(-24, this.vy - 24 * clampedDt);
        const nextY = boat.y + this.vy * clampedDt;
        const underNext = this.world.getBlock(bx, Math.floor(nextY - 0.02), bz);
        if (isSolidBlock(underNext)) {
          boat.y = Math.floor(nextY - 0.02) + 1.0;
          this.vy = 0;
          this.onGround = true;
        } else {
          boat.y = nextY;
          this.onGround = false;
        }
      }

      // Horizontal boat collision with solid shore/walls (radius ~0.62)
      const boatCanEnter = (tx, ty, tz) => {
        const checkY = Math.floor(ty + 0.28);
        for (const ox of [-0.55, 0.55]) {
          for (const oz of [-0.55, 0.55]) {
            const bId = this.world.getBlock(Math.floor(tx + ox), checkY, Math.floor(tz + oz));
            if (isSolidBlock(bId)) return false;
          }
        }
        return true;
      };
      const nbx = boat.x + this.vx * clampedDt;
      if (boatCanEnter(nbx, boat.y, boat.z)) boat.x = nbx;
      else this.vx = 0;
      const nbz = boat.z + this.vz * clampedDt;
      if (boatCanEnter(boat.x, boat.y, nbz)) boat.z = nbz;
      else this.vz = 0;

      // Break lily pads on boat contact (authentic Minecraft!)
      const lpX = Math.floor(boat.x + bfx * 0.75);
      const lpY = Math.floor(boat.y + 0.20);
      const lpZ = Math.floor(boat.z + bfz * 0.75);
      if (B.LILY_PAD && this.world.getBlock(lpX, lpY, lpZ) === B.LILY_PAD) {
        this.world.setBlock(lpX, lpY, lpZ, B.AIR, true);
        this.world.spawnDroppedItem(lpX + 0.5, lpY + 0.25, lpZ + 0.5, { id: B.LILY_PAD, count: 1 }, { pickupDelay: 0.35 });
      }

      // Sync player & boat state (ZERO fall damage!)
      boat.vx = this.vx;
      boat.vz = this.vz;
      boat.renderX = boat.x;
      boat.renderY = boat.y;
      boat.renderZ = boat.z;
      boat.renderYaw = boat.yaw;
      boat.visualY = boat.y;
      this.x = boat.x;
      this.y = boat.y;
      this.z = boat.z;
      this.fallStartY = this.y;
      this.inWater = false;
      this.headUnderwater = false;
    } else {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    let wishX = moveF * sinY - moveR * cosY;
    let wishZ = moveF * cosY + moveR * sinY;
    const wishLen = Math.hypot(wishX, wishZ);
    const mag = Math.min(1.0, wishLen);
    if (wishLen > 0) { wishX = (wishX / wishLen) * mag; wishZ = (wishZ / wishLen) * mag; }

    // Detect realistic slower movement when descending stairs!
    this.descendingStairs = false;
    const stairAtUnder = isStairBlock(underBlock);
    const stairAtFeet = isStairBlock(feetBlock);
    if (!this.flying && !mounted && (stairAtUnder || stairAtFeet) && wishLen > 0.05) {
      const syBlock = stairAtFeet ? fy : Math.floor(this.y - 0.12);
      const sm = this.world.getMeta(Math.floor(this.x), syBlock, Math.floor(this.z)) & 3;
      const upX = sm === 1 ? 1 : (sm === 3 ? -1 : 0);
      const upZ = sm === 2 ? 1 : (sm === 0 ? -1 : 0);
      const dotUp = wishX * upX + wishZ * upZ;
      const aheadX = Math.floor(this.x + wishX * 0.75);
      const aheadZ = Math.floor(this.z + wishZ * 0.75);
      const aheadLower = !isSolidBlock(this.world.getBlock(aheadX, syBlock, aheadZ));
      if (dotUp < -0.25 || aheadLower) {
        this.descendingStairs = true;
      }
    }

    // Depth Strider I–III on Boots scales underwater swim speed toward full land speed!
    const depthStriderLvl = this.inv.getMaxArmorEnchantLevel('depth_strider');
    const waterSpeedMult = depthStriderLvl > 0 ? Math.min(1.0, 0.62 + (0.38 * depthStriderLvl / 3)) : 0.62;
    const baseSpeed = (mounted ? 10.8 : (this.flying ? 12.0 : (this.sprinting ? 7.6 : (this.crouching ? 2.4 : 4.9)))) * speedPotionBoost;
    let speed = this.inWater && !this.flying ? baseSpeed * waterSpeedMult : baseSpeed;
    if (!this.flying && inCobweb) speed *= 0.25;
    else if (!this.flying && onSoulSand) speed *= 0.66;
    if (!this.flying && this.descendingStairs) speed *= 0.56;
    if (!this.flying && this.shieldBlocking) speed *= 0.68;
    if (!this.flying && this.eating) speed *= 0.50;
    else if (!this.flying && (this.bowDrawing || this.crossbowDrawing || this.tridentDrawing)) speed *= (BALANCE_CONFIG.bowDrawMoveSpeedMult ?? 0.55);

    if (this.riptideTimer <= 0) {
      const accel = inCobweb && !this.flying ? 22.0 : (this.onGround || this.flying ? 16.0 : 6.0);
      this.vx += (wishX * speed - this.vx) * Math.min(1, accel * clampedDt);
      this.vz += (wishZ * speed - this.vz) * Math.min(1, accel * clampedDt);
    }

    if (this.flying && !mounted) {
      let wy = 0;
      if (wantJump) wy += 1;
      if (!uiOpen && wantCrouchRaw) wy -= 1;
      this.vy += (wy * 9.5 - this.vy) * Math.min(1, 12 * clampedDt);
      this.fallStartY = this.y;
    } else if (this.onLadder && !mounted) {
      this.vy = (wantJump || moveF > 0.35) ? 4.5 : (!uiOpen && wantCrouchRaw ? -3.5 : -0.6);
      this.fallStartY = this.y;
    } else if (inCobweb) {
      this.vy = wantJump ? 1.45 : Math.max(-0.95, this.vy - 4.2 * clampedDt);
      this.fallStartY = this.y;
    } else if (this.inWater && this.riptideTimer <= 0) {
      this.vy -= 8.0 * clampedDt;
      if (wantJump) this.vy = Math.min(4.6, this.vy + 22.0 * clampedDt);
      this.vy = Math.max(-4.5, Math.min(4.8, this.vy));
      this.fallStartY = this.y;
    } else {
      this.vy -= 25.0 * clampedDt;
      if (this.vy < -36) this.vy = -36;
      if (wantJump && this.onGround) {
        this.vy = mounted ? 11.4 : (this.hasEffect('jump') ? 11.6 : 8.9);
        this.onGround = false;
        if (!this.creative && !mounted) this._drainHunger(HUNGER_CONFIG.drainJump);
      }
    }

    const safeEdgeLock = this.crouching && this.onGround && !this.flying && !this.inWater && !mounted;
    const hasSupportAt = (tx, tz) => {
      const checkY = Math.floor(this.y - 0.14);
      const edgeR = PLAYER_R * 0.92;
      const xs = [Math.floor(tx - edgeR), Math.floor(tx + edgeR)];
      const zs = [Math.floor(tz - edgeR), Math.floor(tz + edgeR)];
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          if (isSolidBlock(this.world.getBlock(xs[ix], checkY, zs[iz]))) return true;
        }
      }
      return false;
    };

    if (this.cactusCooldown > 0) this.cactusCooldown = Math.max(0, this.cactusCooldown - clampedDt);
    if (this.campfireDmgTimer > 0) this.campfireDmgTimer = Math.max(0, this.campfireDmgTimer - clampedDt);
    if (this._plateCooldown > 0) this._plateCooldown = Math.max(0, this._plateCooldown - clampedDt);

    // Horizontal motion + safe-edge crouch + auto-step-up (Stairs, 0.5625 Beds & 0.4375 Campfires!)
    const nx = this.x + this.vx * clampedDt;
    const xStepBlock = this.world.getBlock(Math.floor(nx + Math.sign(this.vx) * PLAYER_R), Math.floor(this.y + 0.05), Math.floor(this.z));
    if (safeEdgeLock && !hasSupportAt(nx, this.z)) {
      this.vx = 0;
    } else if (!this._collidesAt(nx, this.y, this.z)) {
      this.x = nx;
    } else if (this.onGround && !this.flying && xStepBlock === B.CAMPFIRE && !this._collidesAt(nx, Math.floor(this.y + 0.05) + 0.4385, this.z)) {
      this.x = nx;
      this.y = Math.floor(this.y + 0.05) + 0.4385;
      this.fallStartY = this.y;
    } else if (this.onGround && !this.flying && isBedBlock(xStepBlock) && !this._collidesAt(nx, Math.floor(this.y + 0.05) + 0.5635, this.z)) {
      this.x = nx;
      this.y = Math.floor(this.y + 0.05) + 0.5635;
      this.fallStartY = this.y;
    } else if (this.onGround && !this.flying && (mounted || isStairBlock(xStepBlock)) && !this._collidesAt(nx, this.y + 1.02, this.z)) {
      this.x = nx;
      this.y = Math.floor(this.y + 0.05) + 1.001;
      this.fallStartY = this.y;
    } else {
      attemptedCactusHit = attemptedCactusHit || this._findCactusContact(nx, this.y, this.z, 0.04);
      let lo = this.x, hi = nx;
      for (let it = 0; it < 4; it++) {
        const mid = (lo + hi) * 0.5;
        if (!this._collidesAt(mid, this.y, this.z)) lo = mid;
        else hi = mid;
      }
      this.x = lo;
      this.vx = 0;
    }

    const nz = this.z + this.vz * clampedDt;
    const zStepBlock = this.world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.05), Math.floor(nz + Math.sign(this.vz) * PLAYER_R));
    if (safeEdgeLock && !hasSupportAt(this.x, nz)) {
      this.vz = 0;
    } else if (!this._collidesAt(this.x, this.y, nz)) {
      this.z = nz;
    } else if (this.onGround && !this.flying && zStepBlock === B.CAMPFIRE && !this._collidesAt(this.x, Math.floor(this.y + 0.05) + 0.4385, nz)) {
      this.z = nz;
      this.y = Math.floor(this.y + 0.05) + 0.4385;
      this.fallStartY = this.y;
    } else if (this.onGround && !this.flying && isBedBlock(zStepBlock) && !this._collidesAt(this.x, Math.floor(this.y + 0.05) + 0.5635, nz)) {
      this.z = nz;
      this.y = Math.floor(this.y + 0.05) + 0.5635;
      this.fallStartY = this.y;
    } else if (this.onGround && !this.flying && (mounted || isStairBlock(zStepBlock)) && !this._collidesAt(this.x, this.y + 1.02, nz)) {
      this.z = nz;
      this.y = Math.floor(this.y + 0.05) + 1.001;
      this.fallStartY = this.y;
    } else {
      attemptedCactusHit = attemptedCactusHit || this._findCactusContact(this.x, this.y, nz, 0.04);
      let lo = this.z, hi = nz;
      for (let it = 0; it < 4; it++) {
        const mid = (lo + hi) * 0.5;
        if (!this._collidesAt(this.x, this.y, mid)) lo = mid;
        else hi = mid;
      }
      this.z = lo;
      this.vz = 0;
    }

    const wasGround = this.onGround;
    const prevVy = this.vy;
    const ny = this.y + this.vy * clampedDt;
    if (!this._collidesAt(this.x, ny, this.z)) {
      this.y = ny;
      this.onGround = false;
      if (this.vy > 0) this.fallStartY = Math.max(this.fallStartY, this.y);
    } else {
      if (this.vy < 0) {
        const rad = this.ridingEntity ? 0.42 : PLAYER_R;
        const lMinX = Math.floor(this.x - rad), lMaxX = Math.floor(this.x + rad);
        const lMinZ = Math.floor(this.z - rad), lMaxZ = Math.floor(this.z + rad);
        const lMinY = Math.floor(ny), lMaxY = Math.floor(this.y + 0.02);
        let bestTop = Math.floor(ny) + 1.001;
        let foundTop = false;
        let landedId = this.world.getBlock(Math.floor(this.x), Math.floor(ny), Math.floor(this.z));
        let landedFarmPos = null;
        for (let by = lMinY; by <= lMaxY; by++) {
          for (let bz = lMinZ; bz <= lMaxZ; bz++) {
            for (let bx = lMinX; bx <= lMaxX; bx++) {
              const bid = this.world.getBlock(bx, by, bz);
              if (!isSolidBlock(bid)) continue;
              if (bid === B.BAMBOO && !(this.x + rad > bx + 0.35 && this.x - rad < bx + 0.65 && this.z + rad > bz + 0.35 && this.z - rad < bz + 0.65)) continue;
              if (bid === B.LANTERN && !(this.x + rad > bx + 0.28 && this.x - rad < bx + 0.72 && this.z + rad > bz + 0.28 && this.z - rad < bz + 0.72)) continue;
              const surfTop = bid === B.CAMPFIRE ? (by + 0.4385) : (isBedBlock(bid) ? (by + 0.5635) : (by + 1.001));
              if (ny < surfTop && this.y >= surfTop - 0.55) {
                if (!foundTop || surfTop > bestTop) {
                  bestTop = surfTop;
                  foundTop = true;
                  landedId = bid;
                  landedFarmPos = bid === B.FARMLAND ? [bx, by, bz] : null;
                } else if (bid === B.FARMLAND && Math.abs(surfTop - bestTop) < 0.01) {
                  if (!landedFarmPos || (bx === Math.floor(this.x) && bz === Math.floor(this.z))) {
                    landedFarmPos = [bx, by, bz];
                  }
                }
              }
            }
          }
        }
        if (landedId === B.CACTUS) {
          attemptedCactusHit = attemptedCactusHit || { x: Math.floor(this.x), y: Math.floor(ny), z: Math.floor(this.z) };
        }
        this.y = bestTop;
        if (landedId === B.SLIME_BLOCK && !this.crouching && Math.abs(prevVy) > 3.2) {
          this.vy = Math.max(10.6, Math.min(20.0, Math.abs(prevVy) * 0.88));
          this.onGround = false;
          this.fallStartY = this.y;
          this.audio.playBounce();
        } else {
          const fallDist = this.fallStartY - this.y;
          if (!wasGround && !this.flying && !this.inWater && !this.crouching && landedFarmPos && (fallDist > 0.55 || prevVy < -4.2)) {
            const weight = fallDist > 1.5 ? 3 : 1;
            const trampled = this.world.recordFarmlandTrample?.(landedFarmPos[0], landedFarmPos[1], landedFarmPos[2], weight, this.renderer, this.audio);
            if (trampled && this.onToast) {
              this.onToast('Farmland trampled back to Dirt! Use a Hoe to re-till before replanting.');
            }
          }
          if (!wasGround && !this.creative && !this.inWater && landedId !== B.SLIME_BLOCK) {
            const safeDrop = mounted ? 6.5 : (this.hasEffect('jump') ? 7.2 : 4.2);
            if (fallDist > safeDrop) {
              const dmg = Math.floor((fallDist - (safeDrop - 0.7)) * (mounted ? 0.9 : 1.6) * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0));
              this.takeDamage(dmg, 'fall');
            } else if (fallDist > 1.2) {
              this.audio.playStep(BLOCKS[landedId]?.mat || MAT.GRASS);
            }
          }
          this.onGround = true;
          this.fallStartY = this.y;
          this.vy = 0;
        }
      } else {
        let lo = this.y, hi = ny;
        for (let it = 0; it < 4; it++) {
          const mid = (lo + hi) * 0.5;
          if (!this._collidesAt(this.x, mid, this.z)) lo = mid;
          else hi = mid;
        }
        this.y = lo;
        this.vy = 0;
      }
    }

    // Frost Walker (I–II on Boots): freezes still water within radius (2 + L) into decaying Frosted Ice!
    const frostWalkerLvl = this.inv.getMaxArmorEnchantLevel('frost_walker');
    if (frostWalkerLvl > 0 && this.onGround && !this.flying && !this.inWater) {
      const fwR = 2 + frostWalkerLvl; // 3 or 4 blocks!
      const fpx = Math.floor(this.x), fpy = Math.floor(this.y - 0.25), fpz = Math.floor(this.z);
      for (let dz = -fwR; dz <= fwR; dz++) {
        for (let dx = -fwR; dx <= fwR; dx++) {
          if (dx * dx + dz * dz <= fwR * fwR) {
            if (this.world.getBlock(fpx + dx, fpy, fpz + dz) === B.WATER) {
              this.world.placeFrostedIce(fpx + dx, fpy, fpz + dz);
            }
          }
        }
      }
    }

    // Redstone Ore subtle glow spark when walked on!
    if (underBlock === B.REDSTONE_ORE && Math.random() < clampedDt * 8) {
      this.renderer?.spawnHitParticles?.(this.x, this.y + 0.08, this.z, [1.0, 0.22, 0.18], 2);
    }

    if (this.ridingEntity && this.ridingEntity.kind !== 'boat') {
      const h = this.ridingEntity;
      h.x = this.x; h.y = this.y; h.z = this.z;
      h.visualY = this.y;
      h.renderX = this.x; h.renderY = this.y; h.renderZ = this.z;
      h.yaw = this.yaw; h.targetYaw = this.yaw; h.renderYaw = this.yaw;
      h.onGround = this.onGround;
      const gSpeed = Math.hypot(this.vx, this.vz);
      h.speedSmooth = gSpeed;
      h.moving = gSpeed > 0.25;
      if (gSpeed > 0.2) h.phase += clampedDt * Math.min(18, gSpeed * 1.45);
    }
    } // end else (!inBoat)

    if (this.y < 1.1) { this.y = 2.0; this.vy = 0; this.onGround = true; }

    // Unified Redstone Pressure Plate Detection (Stone: player/mobs; Wooden: player/mobs/dropped items; powers Redstone circuits & Desert Pyramid 9-TNT trap!)
    const nextPlates = new Set();
    const curFx = Math.floor(this.x), curFy = Math.floor(this.y + 0.08), curFz = Math.floor(this.z);
    const curPlateBlk = this.world.getBlock(curFx, curFy, curFz);
    if (curPlateBlk === B.PRESSURE_PLATE || curPlateBlk === B.WOODEN_PRESSURE_PLATE) {
      nextPlates.add(`${curFx},${curFy},${curFz}`);
    }
    const ents = this.renderer?.entities || [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e || e.hp <= 0) continue;
      const ex = Math.floor(e.x), ey = Math.floor(e.y + 0.08), ez = Math.floor(e.z);
      const eb = this.world.getBlock(ex, ey, ez);
      if (eb === B.PRESSURE_PLATE || eb === B.WOODEN_PRESSURE_PLATE) nextPlates.add(`${ex},${ey},${ez}`);
    }
    const drops = this.world.droppedItems || [];
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      if (!d) continue;
      const dx = Math.floor(d.x), dy = Math.floor(d.y), dz = Math.floor(d.z);
      if (this.world.getBlock(dx, dy, dz) === B.WOODEN_PRESSURE_PLATE) nextPlates.add(`${dx},${dy},${dz}`);
    }
    for (const k of nextPlates) {
      if (!this._activePlates.has(k)) {
        const [px, py, pz] = k.split(',').map(Number);
        this.world.setPressurePlateActive(px, py, pz, true);
        // Desert Pyramid / Temple trap: check TNT underneath plate (if Redstone engine didn't already ignite all 9)
        if (this._plateCooldown <= 0) {
          let triggeredTnt = 0;
          for (let dy = -2; dy <= 0; dy++) {
            for (let dz = -1; dz <= 1; dz++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (this.world.getBlock(px + dx, py + dy, pz + dz) === B.TNT) {
                  this.primeTnt(px + dx, py + dy, pz + dz, 3.2 + Math.random() * 0.4);
                  triggeredTnt++;
                }
              }
            }
          }
          if (triggeredTnt > 0) {
            this._plateCooldown = 2.5;
            if (this.onToast) this.onToast(`Click! Pressure plate triggered ${triggeredTnt} TNT trap!`);
          }
        }
      }
    }
    for (const k of this._activePlates) {
      if (!nextPlates.has(k)) {
        const [px, py, pz] = k.split(',').map(Number);
        this.world.setPressurePlateActive(px, py, pz, false);
      }
    }
    this._activePlates = nextPlates;

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (!inBoat && (this.onGround || this.inWater) && horizSpeed > 0.4) {
      this.walkBob += clampedDt * (this.sprinting ? 11.5 : 8.2) * (this.hasEffect('speed') ? 1.25 : 1.0);
      this.stepDist += horizSpeed * clampedDt;
      if (this.stepDist > (this.sprinting ? 2.5 : 2.1)) {
        this.stepDist = 0;
        const under = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.15), Math.floor(this.z));
        this.audio.playStep(this.inWater ? MAT.WATER : (BLOCKS[under]?.mat || MAT.GRASS));
      }
    }

    // Survival vitals: oxygen (+Respiration), cactus, fire/lava/magma/campfire (+Frost Walker/Fire Res), saturation/hunger/regen/starvation!
    if (!this.creative) {
      const cactusHit = attemptedCactusHit || this._findCactusContact(this.x, this.y, this.z, 0.14);
      if (cactusHit && this.cactusCooldown <= 0) {
        this.cactusCooldown = BALANCE_CONFIG.cactusCooldown || 0.6;
        const cx = cactusHit.x + 0.5, cy = cactusHit.y + 0.5, cz = cactusHit.z + 0.5;
        let kdx = this.x - cx, kdz = this.z - cz;
        const klen = Math.hypot(kdx, kdz);
        if (klen < 0.05) { kdx = -Math.sin(this.yaw); kdz = -Math.cos(this.yaw); }
        else { kdx /= klen; kdz /= klen; }
        this.vx = kdx * 5.2; this.vz = kdz * 5.2;
        this.vy = Math.max(this.vy, 3.2); this.onGround = false;
        const cDmg = (BALANCE_CONFIG.cactusDamage || 2.0) * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0);
        this.takeDamage(cDmg, 'cactus', { x: cx, y: cy, z: cz });
      }

      // Respiration I–III on Helmet: +15s*L underwater oxygen & slower drown tick!
      const respLvl = this.inv.getMaxArmorEnchantLevel('respiration');
      if (this.headUnderwater && !this.hasEffect('water_breathing')) {
        const oxyDrainRate = 1.0 / (1.0 + respLvl * 1.5);
        this.oxygen = Math.max(0, this.oxygen - clampedDt * 0.68 * oxyDrainRate);
        if (this.oxygen <= 0) {
          this.drownTickTimer += clampedDt;
          const drownInterval = 1.2 + respLvl * 0.45;
          if (this.drownTickTimer >= drownInterval) {
            this.drownTickTimer = 0;
            this.takeDamage(2, 'drown');
          }
        }
      } else {
        this.drownTickTimer = 0;
        this.oxygen = Math.min(this.maxOxygen, this.oxygen + clampedDt * 3.5);
      }

      // Lava, Fire, Campfire & Magma (Frost Walker negates Campfire & Magma burn; Fire Resistance negates all!)
      if (!this.hasEffect('fire_resistance')) {
        if (feetBlock === B.LAVA) {
          this.fireDmgTimer += clampedDt;
          this.applyIgnite(4.0);
          if (this.fireDmgTimer > 0.55) {
            this.fireDmgTimer = 0;
            this.takeDamage(4 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0), 'fire');
          }
        } else if (feetBlock === B.FIRE) {
          this.fireDmgTimer += clampedDt;
          this.applyIgnite(3.0);
          if (this.fireDmgTimer > 0.75) {
            this.fireDmgTimer = 0;
            this.takeDamage(1.5 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0), 'fire');
          }
        } else {
          this.fireDmgTimer = 0;
        }

        const campfireHit = this._findLitCampfireContact(this.x, this.y, this.z);
        const onMagma = underBlock === B.MAGMA && !this.crouching;
        if ((campfireHit || onMagma) && this.campfireDmgTimer <= 0 && frostWalkerLvl <= 0) {
          this.campfireDmgTimer = 0.5;
          const cfDmg = 1.0 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0);
          this.renderer?.spawnHitParticles?.(this.x, this.y + 0.35, this.z, [1.0, 0.54, 0.14], 6);
          this.takeDamage(cfDmg, 'fire', campfireHit ? { x: campfireHit.x + 0.5, y: campfireHit.y + 0.3, z: campfireHit.z + 0.5 } : null);
        }
      } else {
        this.fireDmgTimer = 0;
      }

      // Option A Survival Hunger Drain (discrete 1-pt / 5% steps, 20% / 4.0 sprint lockout):
      // Sprint = 14/60 (~0.2333/s -> 1 pt per ~4.29s, 20->4 lockout in ~68.6s)
      // Walk   = 14/180 (~0.0778/s, strictly 1/3 Sprint -> 1 pt per ~12.86s, 20->4 in ~205.7s, 4->0 in ~51.4s, 20->0 in ~257.1s)
      // Sprint 20->4 + Walk 4->0 combined = 120.0s flat! Swim = 0.10/s · Idle = 0.0/s · Boat/Horse = 0.0/s!
      const inVehicle = Boolean(this.ridingEntity);
      if (!inVehicle && !this.flying) {
        if (this.sprinting && horizSpeed > 1.5) {
          this._drainHunger(HUNGER_CONFIG.drainSprint * clampedDt);
        } else if (this.inWater && horizSpeed > 0.35) {
          this._drainHunger(HUNGER_CONFIG.drainSwim * clampedDt);
        } else if (horizSpeed > 0.35) {
          this._drainHunger(HUNGER_CONFIG.drainWalk * clampedDt);
        }
      }

      // Natural Health Regeneration when Hunger >= 18 (90%)
      if (this.hunger >= HUNGER_CONFIG.regenMinHunger && this.health < this.maxHealth && !this.headUnderwater) {
        this.regenTimer += clampedDt;
        if (this.regenTimer >= 3.5) {
          this.regenTimer = 0;
          this.health = Math.min(this.maxHealth, this.health + 1);
          this._drainHunger(0.5);
        }
      } else {
        this.regenTimer = 0;
      }

      // Authentic Gradual Starvation Damage when Hunger hits 0: 1 DMG (0.5 heart) every 4.0s!
      // Normal stops at 1 HP (0.5 heart); Hard is lethal down to 0 HP ("Starved to death")!
      if (this.hunger <= 0 && !BALANCE_CONFIG.godMode) {
        this.starveTimer += clampedDt;
        if (this.starveTimer >= 4.0) {
          this.starveTimer = 0;
          const minHp = this.getDifficultyConfig().starvationMinHp ?? 1;
          if (this.health > minHp) {
            const dmg = Math.min(1, this.health - minHp);
            this.takeDamage(dmg, 'starvation');
          }
        }
      } else {
        this.starveTimer = 0;
      }
    }

    this.targetHit = this.raycast(this.getBlockReach());
    this.targetEntity = this.raycastEntity(this.getMeleeReach(false), null, null, true);

    if (!uiOpen && (input.mining || input.touchMining || input.keys.KeyF)) {
      if (this.targetEntity) {
        this.breakProgress = 0;
        this.miningPos = null;
        this.miningHint = null;
        this.attackEntity(this.targetEntity);
      } else if (this.targetHit) {
        this._processMining(clampedDt);
      } else {
        this.breakProgress = 0;
        this.miningPos = null;
        this.miningHint = null;
      }
    } else {
      this.breakProgress = 0;
      this.miningPos = null;
      this.miningHint = null;
    }
  }

  // Exact Minecraft block-breaking time calculation (+ Efficiency I–V incl. Iron Shears, Aqua Affinity, Haste & Mining Fatigue III!)
  getMiningProfile(blockId) {
    const def = BLOCKS[blockId];
    if (!def || def.hardness >= 900) return null;
    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;

    const isWool = blockId === B.WOOL_WHITE || blockId === B.WOOL_RED || blockId === B.WOOL_BLUE || blockId === B.WOOL_YELLOW || blockId === B.WOOL_PINK;
    const isShearsPreferred = Boolean(tool && tool.toolType === 'shears' && (isLeafBlock(blockId) || isWool || blockId === B.COBWEB));
    const isPreferred = isShearsPreferred || Boolean(tool && tool.toolType && def.tool === tool.toolType);
    const canHarvest = !def.minTier || (isPreferred && (tool?.tier || 0) >= def.minTier);

    let speedMult = 1.0;
    if (tool && tool.toolType === 'shears' && (isLeafBlock(blockId) || blockId === B.COBWEB)) {
      speedMult = 15.0;
    } else if (tool && tool.toolType === 'shears' && isWool) {
      speedMult = 5.0;
    } else if (tool && tool.toolType === 'sword' && blockId === B.COBWEB) {
      speedMult = 15.0;
    } else if (tool && tool.toolType === 'sword' && (def.mat === MAT.LEAVES || blockId === B.BAMBOO)) {
      speedMult = 1.5;
    } else if (isPreferred && canHarvest) {
      speedMult = tool.speed || 2.0;
    }

    // Efficiency (1..5) on Pickaxes, Axes, Shovels, Hoes & Iron Shears scales mining speed!
    const effLvl = getEnchantLevel(held, 'efficiency');
    if (effLvl > 0 && isPreferred && canHarvest) {
      speedMult += effLvl * effLvl + 1;
    }

    if (this.hasEffect('haste')) speedMult *= 1.65;
    // Elder Guardian Mining Fatigue III drastically slows block breaking!
    if (this.hasEffect('mining_fatigue') && !this.creative) speedMult *= 0.045;

    if (!this.creative) {
      if (!this.onGround && !this.flying) speedMult *= 0.5;
      // Aqua Affinity on Helmet removes underwater mining penalty!
      const hasAquaAffinity = this.inv.getMaxArmorEnchantLevel('aqua_affinity') > 0;
      if (this.headUnderwater && !hasAquaAffinity) speedMult *= 0.4;
    }

    const baseMult = canHarvest ? 1.5 : 5.0;
    const timeNeeded = this.creative
      ? 0.06
      : (def.hardness <= 0.01 ? 0.05 : Math.max(0.05, (def.hardness * baseMult) / Math.max(0.02, speedMult)));

    return {
      def,
      tool,
      held,
      name: def.name,
      isPreferred,
      canHarvest,
      preferredTool: def.tool,
      minTier: def.minTier || 0,
      timeNeeded,
    };
  }

  _processMining(dt) {
    const hit = this.targetHit;
    const profile = this.getMiningProfile(hit.id);
    if (!profile) {
      this.miningHint = null;
      return;
    }
    const { def, tool, held, canHarvest, timeNeeded } = profile;
    this.miningHint = profile;

    const key = `${hit.x},${hit.y},${hit.z}`;
    if (this.miningPos !== key) {
      this.miningPos = key;
      this.breakProgress = 0;
    }

    if (!this.swinging) this.triggerSwing();

    this.breakProgress += dt / timeNeeded;

    this.hitSoundTimer -= dt;
    if (this.hitSoundTimer <= 0) {
      this.hitSoundTimer = 0.22;
      this.audio.playHit(def.mat);
      if (isBedBlock(hit.id)) {
        const bCol = getBedColorByMeta(this.world.getMeta(hit.x, hit.y, hit.z));
        this.renderer.spawnHitParticles?.(hit.x + 0.5, hit.y + 0.35, hit.z + 0.5, bCol.rgb, 4);
      } else {
        this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 3);
      }
      if (hit.id === B.REDSTONE_ORE) {
        this.renderer.spawnHitParticles?.(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, [1.0, 0.20, 0.16], 4);
      }
    }

    if (this.breakProgress >= 1.0) {
      this.breakProgress = 0;
      this.miningPos = null;
      this.miningHint = null;
      const hitMeta = this.world.getMeta(hit.x, hit.y, hit.z);
      const dropX = hit.x + 0.5, dropY = hit.y + 0.42, dropZ = hit.z + 0.5;
      const spawnDrop = (id, count = 1, extra = null) => {
        if (!id || id === B.AIR || count <= 0) return;
        this.world.spawnDroppedItem(dropX, dropY, dropZ, extra ? { id, count, ...extra } : { id, count }, { pickupDelay: 0.40 });
      };

      // Atomic 2-Block Bed breaking (unified for BOTH freshly spawned village beds AND player-placed beds -> EXACTLY 1 drop, unified color particles on BOTH halves!)
      if (isBedBlock(hit.id)) {
        const res = this.world.breakLinkedBed(hit.x, hit.y, hit.z);
        this.audio.playBreak(MAT.WOOD);
        if (res) {
          const rgb = res.colorInfo.rgb;
          this.renderer.spawnHitParticles?.(hit.x + 0.5, hit.y + 0.38, hit.z + 0.5, rgb, 12);
          if (res.partnerPos) {
            this.renderer.spawnHitParticles?.(res.partnerPos[0] + 0.5, res.partnerPos[1] + 0.38, res.partnerPos[2] + 0.5, rgb, 10);
          }
          if (!this.creative) {
            spawnDrop(res.dropItemId, 1);
          }
        }
        return;
      }

      this.audio.playBreak(def.mat);
      this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 16);

      // Extract Furnace / Blast Furnace / Smoker contents + stored XP BEFORE deleting block!
      if (isSmeltingStationBlock(hit.id)) {
        const fKey = `${hit.x},${hit.y},${hit.z}`;
        const fState = this.world.furnaces.get(fKey);
        if (fState) {
          if (!this.creative) {
            if (fState.in?.id && fState.in.count > 0) spawnDrop(fState.in.id, fState.in.count, fState.in);
            if (fState.fuel?.id && fState.fuel.count > 0) spawnDrop(fState.fuel.id, fState.fuel.count, fState.fuel);
            if (fState.out?.id && fState.out.count > 0) spawnDrop(fState.out.id, fState.out.count, fState.out);
            if ((fState.storedXp || 0) >= 1) this.spawnXPOrbs(dropX, dropY, dropZ, Math.floor(fState.storedXp));
          }
          this.world.furnaces.delete(fKey);
        }
      }

      // Extract Chest & Barrel 27-slot contents physically when mined!
      if (hit.id === B.CHEST || hit.id === B.BARREL) {
        const cKey = `${hit.x},${hit.y},${hit.z}`;
        const cSlots = this.world.chests.get(cKey);
        if (cSlots) {
          if (!this.creative) {
            for (const st of cSlots) {
              if (st && st.id && st.count > 0) this.world.spawnDroppedItem(dropX, dropY, dropZ, st, { pickupDelay: 0.42 });
            }
          }
          this.world.chests.delete(cKey);
        }
      }

      // Synchronized Piston / Piston Head cleanup
      if ((hit.id === B.PISTON || hit.id === B.STICKY_PISTON) && (hitMeta & 4) !== 0) {
        const [pdx, pdz] = FRONT_DIRS[hitMeta & 3];
        if (this.world.getBlock(hit.x + pdx, hit.y, hit.z + pdz) === B.PISTON_HEAD) {
          this.world.setBlock(hit.x + pdx, hit.y, hit.z + pdz, B.AIR, true, 0);
        }
      } else if (hit.id === B.PISTON_HEAD) {
        const [pdx, pdz] = FRONT_DIRS[hitMeta & 3];
        const baseId = this.world.getBlock(hit.x - pdx, hit.y, hit.z - pdz);
        if (baseId === B.PISTON || baseId === B.STICKY_PISTON) {
          this.world.setBlock(hit.x - pdx, hit.y, hit.z - pdz, B.AIR, true, 0);
          if (!this.creative) spawnDrop(baseId, 1);
        }
      }

      this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true, 0);

      // Synchronized 2-Block Door breaking
      if (hit.id === B.DOOR_CLOSED || hit.id === B.DOOR_OPEN) {
        const above = this.world.getBlock(hit.x, hit.y + 1, hit.z);
        if (above === B.DOOR_TOP_CLOSED || above === B.DOOR_TOP_OPEN) {
          this.world.setBlock(hit.x, hit.y + 1, hit.z, B.AIR, true);
        }
      } else if (hit.id === B.DOOR_TOP_CLOSED || hit.id === B.DOOR_TOP_OPEN) {
        const below = this.world.getBlock(hit.x, hit.y - 1, hit.z);
        if (below === B.DOOR_CLOSED || below === B.DOOR_OPEN) {
          this.world.setBlock(hit.x, hit.y - 1, hit.z, B.AIR, true);
        }
      }

      if (!this.creative) {
        const hasSilk = getEnchantLevel(held, 'silk_touch') > 0;
        const fortuneLvl = hasSilk ? 0 : getEnchantLevel(held, 'fortune');
        const isShears = tool && tool.toolType === 'shears';
        this._drainHunger(0.04);

        if (hit.id === B.BEE_NEST) {
          if (hasSilk) {
            spawnDrop(B.BEE_NEST, 1, { beesStored: 3 });
            if (this.onToast) this.onToast('Harvested intact Bee Nest with Silk Touch (bees stayed calm inside)!');
          } else {
            // Natural Bee Nest broken WITHOUT Silk Touch: ZERO block drop + 2-3 angry Bees burst out swarming!
            const swarmN = 2 + (Math.random() < 0.5 ? 1 : 0);
            this._spawnAngryBeeSwarm(hit.x, hit.y, hit.z, swarmN);
            if (this.onToast) this.onToast(`Bee Nest shattered! ${swarmN} angry Bees swarmed out! (Use Silk Touch to harvest intact)`);
          }
        } else if (hit.id === B.BEEHIVE) {
          if (hasSilk) {
            spawnDrop(B.BEEHIVE, 1, { beesStored: 3 });
            if (this.onToast) this.onToast('Harvested intact Beehive with Silk Touch!');
          } else {
            // Crafted Beehive broken WITHOUT Silk Touch: drops empty Beehive + releases 2-3 angry Bees!
            spawnDrop(B.BEEHIVE, 1);
            const swarmN = 2 + (Math.random() < 0.5 ? 1 : 0);
            this._spawnAngryBeeSwarm(hit.x, hit.y, hit.z, swarmN);
            if (this.onToast) this.onToast(`Beehive broken! ${swarmN} angry Bees swarmed out!`);
          }
        } else if (hit.id === B.GLASS) {
          if (hasSilk) spawnDrop(B.GLASS, 1);
          else if (this.onToast) this.onToast('Glass shattered! Enchant a tool with Silk Touch to harvest intact Glass.');
        } else if (isLeafBlock(hit.id)) {
          if (isShears || hasSilk) {
            if (isShears) {
              this.shearsSnipTimer = 0.24;
              this.audio?.playShearsSnip?.();
            }
            spawnDrop(hit.id, 1);
          } else {
            const r = Math.random();
            if (hit.id === B.SAKURA_LEAVES) {
              if (r < 0.20) spawnDrop(B.CHERRY_SAPLING, 1);
            } else if (r < 0.16) {
              spawnDrop(B.SAPLING, 1);
            } else if (r < 0.24) {
              spawnDrop(ITEM.APPLE, 1);
            }
          }
        } else if (hit.id === B.GRAVEL) {
          if (hasSilk) {
            spawnDrop(B.GRAVEL, 1);
          } else {
            const flintChance = Math.min(1.0, 0.25 + fortuneLvl * 0.25);
            if (Math.random() < flintChance) {
              spawnDrop(ITEM.FLINT, 1);
              if (this.onToast) this.onToast('Found Flint from Gravel!');
            } else {
              spawnDrop(B.GRAVEL, 1);
            }
          }
        } else if (hit.id === B.SEA_LANTERN) {
          if (hasSilk) {
            spawnDrop(B.SEA_LANTERN, 1);
          } else {
            const baseC = 2 + Math.floor(Math.random() * 2);
            const totalC = Math.min(5, baseC + (fortuneLvl > 0 ? Math.floor(Math.random() * (fortuneLvl + 1)) : 0));
            spawnDrop(ITEM.PRISMARINE_CRYSTALS, totalC);
          }
        } else if (canHarvest) {
          const silkBlocks = hit.id === B.STONE || hit.id === B.GRASS || hit.id === B.SNOW_GRASS ||
            hit.id === B.ICE || hit.id === B.MELON || hit.id === B.GLOWSTONE || hit.id === B.BOOKSHELF ||
            hit.id === B.CAMPFIRE || isOreBlock(hit.id);
          if (hasSilk && silkBlocks) {
            spawnDrop(hit.id, 1);
          } else if (hit.id === B.LAPIS_ORE) {
            // Authentic Lapis Ore: drops 4–9 Lapis Lazuli scaled by Fortune + 2–5 XP orbs!
            let cnt = 4 + Math.floor(Math.random() * 6);
            if (fortuneLvl > 0) {
              const fRoll = Math.random();
              const mult = fRoll < (2 / (fortuneLvl + 2)) ? 1 : (2 + Math.floor(Math.random() * fortuneLvl));
              cnt *= mult;
            }
            spawnDrop(ITEM.LAPIS, cnt);
            this.spawnXPOrbs(dropX, dropY, dropZ, 2 + Math.floor(Math.random() * 4));
          } else if (hit.id === B.REDSTONE_ORE) {
            // Authentic Redstone Ore: drops 4–5 Redstone Dust (+0..Fortune) + 1–5 XP orbs!
            const cnt = 4 + Math.floor(Math.random() * 2) + (fortuneLvl > 0 ? Math.floor(Math.random() * (fortuneLvl + 1)) : 0);
            spawnDrop(ITEM.REDSTONE, cnt);
            this.spawnXPOrbs(dropX, dropY, dropZ, 1 + Math.floor(Math.random() * 5));
          } else {
            const dropId = isAnvilBlock(hit.id) ? hit.id : def.drop;
            let dropCount = def.dropCount || 1;
            const isStagedCrop = hit.id === B.CROP_WHEAT || hit.id === B.CROP_CARROT ||
              hit.id === B.CROP_POTATO || hit.id === B.CROP_BEETROOT || hit.id === B.CROP_RICE;
            if (isStagedCrop) {
              const stage = hitMeta & 7;
              if (stage < 7) {
                dropCount = 1;
              } else {
                dropCount = (def.dropCount || 2) + (Math.random() < 0.65 ? 1 : 0);
                if (fortuneLvl > 0) dropCount += Math.floor(Math.random() * (fortuneLvl + 1));
              }
            } else if (fortuneLvl > 0) {
              if (isOreBlock(hit.id)) {
                // Authentic Minecraft Fortune curve (~1.33x / 1.75x / 2.2x avg)
                const roll = Math.random();
                const mult = roll < (2 / (fortuneLvl + 2)) ? 1 : (2 + Math.floor(Math.random() * fortuneLvl));
                dropCount *= mult;
              } else if (isCropBlock(hit.id)) {
                dropCount += Math.floor(Math.random() * (fortuneLvl + 1));
              }
            }
            if (dropId && dropId !== B.AIR && hit.id !== B.PISTON_HEAD) {
              spawnDrop(dropId, dropCount);
            }
            if (isOreBlock(hit.id)) {
              const oreXP = (hit.id === B.DIAMOND_ORE || hit.id === B.EMERALD_ORE) ? (3 + Math.floor(Math.random() * 5))
                : (hit.id === B.COAL_ORE ? Math.floor(Math.random() * 3)
                : (hit.id === B.AMETHYST_ORE ? (2 + Math.floor(Math.random() * 3)) : 0));
              if (oreXP > 0) this.spawnXPOrbs(dropX, dropY, dropZ, oreXP);
            }
          }
        } else if (!canHarvest && this.onToast) {
          const tierNames = ['', 'Wooden', 'Stone', 'Iron', 'Diamond', 'Emerald'];
          const need = tierNames[def.minTier] || 'better';
          this.onToast(`Requires a ${need} Pickaxe to harvest ${def.name}`);
        }

        if (tool && getEffectiveMaxDurability(tool) > 0) {
          this._wearTool('main', 1);
        } else if (this.onInventoryChanged) {
          this.onInventoryChanged();
        }
      }
    }
  }

  _runOreSonar(onToast) {
    const px = Math.floor(this.x);
    const py = Math.floor(this.y);
    const pz = Math.floor(this.z);
    const R = 22;
    const bestByType = new Map();

    for (let dy = -R; dy <= R; dy++) {
      const y = py + dy;
      if (y <= 1 || y >= CHUNK_HEIGHT - 1) continue;
      for (let dz = -R; dz <= R; dz += 1) {
        const z = pz + dz;
        for (let dx = -R; dx <= R; dx += 1) {
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > R * R) continue;
          const id = this.world.getBlock(px + dx, y, z);
          const info = ORE_PRIORITY[id];
          if (!info) continue;
          const prev = bestByType.get(id);
          if (!prev || d2 < prev.d2) {
            bestByType.set(id, { id, info, x: px + dx, y, z, d2 });
          }
        }
      }
    }

    this.triggerSwing();
    if (!this.creative) {
      this._wearTool('main', 1);
    }

    if (bestByType.size === 0) {
      this.audio.playSonarPing(false);
      if (onToast) onToast('Ore Sonar: No ore veins within 22m — dig deeper or visit a Mineshaft!');
      return;
    }

    const found = Array.from(bestByType.values()).sort((a, b) => (b.info.rank - a.info.rank) || (a.d2 - b.d2));
    const top = found[0];
    this.audio.playSonarPing(true);
    this.renderer.spawnSonarTrail(this.getEyePos(), [top.x + 0.5, top.y + 0.5, top.z + 0.5], top.info.col);

    const formatDir = (entry) => {
      const dist = Math.max(1, Math.round(Math.sqrt(entry.d2)));
      const ddx = entry.x - px, ddy = entry.y - py, ddz = entry.z - pz;
      const vPart = ddy <= -3 ? 'Down-' : (ddy >= 3 ? 'Up-' : '');
      let hPart = '';
      if (Math.abs(ddz) >= Math.abs(ddx) * 0.5) hPart += ddz < 0 ? 'North' : 'South';
      if (Math.abs(ddx) >= Math.abs(ddz) * 0.5) hPart += ddx > 0 ? 'East' : 'West';
      return `${entry.info.name} ${dist}m ${vPart}${hPart || 'Here'}`;
    };

    const summary = found.slice(0, 2).map(formatDir).join(' · ');
    if (onToast) onToast(`Ore Sonar: ${summary}`);
  }

  _detonateQuarryCharge(hit, onToast) {
    if (!hit) {
      if (onToast) onToast('Aim at rock or ore to detonate a Quarry Mining Charge');
      return;
    }
    this.triggerSwing();
    this.audio.playExplosion();
    this.renderer.spawnExplosionParticles(hit.x, hit.y, hit.z);

    let oresCollected = 0;
    let stoneCleared = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bx = hit.x + dx, by = hit.y + dy, bz = hit.z + dz;
          const bid = this.world.getBlock(bx, by, bz);
          if (bid === B.AIR || bid === B.BEDROCK || bid === B.OBSIDIAN || bid === B.CHEST || bid === B.SPAWNER) continue;
          const def = BLOCKS[bid];
          this.world.setBlock(bx, by, bz, B.AIR, true);
          if (def) {
            if (ORE_PRIORITY[bid]) {
              this.inv.add(def.drop || bid, def.dropCount || 1);
              oresCollected++;
            } else {
              stoneCleared++;
            }
          }
        }
      }
    }
    if (stoneCleared > 0 && !this.creative) {
      this.inv.add(B.COBBLESTONE, Math.min(12, Math.ceil(stoneCleared * 0.45)));
    }
    if (!this.creative) this.inv.consumeHeld(1);
    if (this.onInventoryChanged) this.onInventoryChanged();
    if (onToast) {
      onToast(oresCollected > 0 ? `Quarry Blast! Collected ${oresCollected} ore vein(s)!` : `Quarry Blast carved 3×3×3 tunnel!`);
    }
  }

  _soakWater(cx, cy, cz, onToast) {
    const soaked = this.world.absorbWaterWithSponge(cx, cy, cz);
    if (soaked > 0) {
      if (onToast) onToast(`Sponge absorbed ${soaked} water blocks and became Wet Sponge!`);
    }
  }

  // Right-click / 'R' action: Villager Trade, Sheep Shearing, Cow Milking, Flint & Steel, Fishing Rod, XP Bottle, Interactive Stations, Redstone, Beds, Hoes, Fixed Stairs, Doors & Block Placing!
  usePrimaryAction(onOpenWorkbench, onOpenFurnace, onOpenChest, onToast, onOpenBrewing = null, onOpenTrade = null, onOpenEnchant = null, onSleepNight = null, onOpenAnvil = null) {
    if (this.placeCooldown > 0) return;
    this.placeCooldown = 0.18;

    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

    // 0a. Right-click Entities: Villager Trade / Nitwit Refusal, Cow Milking, Sheep Shearing (Physical Drop!), Horse Riding
    const entityTarget = this.raycastEntity(4.5, null, null, true)
      || (this.targetEntity && Math.hypot(this.targetEntity.x - this.x, this.targetEntity.z - this.z) <= 4.5 ? this.targetEntity : null);
    if (entityTarget && entityTarget.kind === 'villager') {
      if (entityTarget.profession === 'nitwit') {
        entityTarget.refuseTimer = 0.75;
        this.audio?.playVillagerRefuse?.();
        if (onToast) onToast('Nitwit Villagers do not take jobs or trade.');
        return;
      }
      if (onOpenTrade) {
        onOpenTrade(entityTarget);
        return;
      }
    }
    if (entityTarget && entityTarget.kind === 'cow' && heldDef?.special === 'bucket') {
      if (!this.creative) {
        if (held.count <= 1) {
          this.inv.slots[this.inv.selected] = { id: ITEM.MILK_BUCKET, count: 1 };
        } else {
          held.count -= 1;
          const res = this.inv.addStackWithRemainder({ id: ITEM.MILK_BUCKET, count: 1 });
          if (res.remaining > 0) this.world.spawnDroppedItem(this.x, this.y + 0.5, this.z, { id: ITEM.MILK_BUCKET, count: 1 });
        }
      }
      this.triggerSwing();
      this.audio?.playDrinkSip?.();
      this.renderer?.spawnHitParticles?.(entityTarget.x, entityTarget.y + 0.85, entityTarget.z, [0.97, 0.98, 1.0], 10);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (onToast) onToast('Milked Cow — Filled Milk Bucket! Hold RMB to drink & clear debuffs.');
      return;
    }
    if (entityTarget && entityTarget.kind === 'sheep' && heldDef?.toolType === 'shears') {
      if (entityTarget.sheared) {
        if (onToast) onToast('Wool regrowing — sheep eats grass to regrow faster!');
        return;
      }
      entityTarget.sheared = true;
      entityTarget.regrowTimer = 22.0;
      const woolId = entityTarget.woolColor === 'pink' ? B.WOOL_PINK : B.WOOL_WHITE;
      const qty = 1 + Math.floor(Math.random() * 3); // 1–3 physical dropped wool blocks!
      this.world.spawnDroppedItem(entityTarget.x, entityTarget.y + 0.8, entityTarget.z, { id: woolId, count: qty }, { pickupDelay: 0.38 });
      if (!this.creative) this._wearTool('main', 1);
      this.shearsSnipTimer = 0.28;
      this.triggerSwing();
      this.audio?.playShearsSnip?.();
      const pCol = entityTarget.woolColor === 'pink' ? [0.96, 0.56, 0.76] : [0.95, 0.96, 0.98];
      this.renderer?.spawnHitParticles?.(entityTarget.x, entityTarget.y + 0.75, entityTarget.z, pCol, 14);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (onToast) onToast(`Sheared ${entityTarget.name}: dropped ${qty}× ${BLOCKS[woolId].name}!`);
      return;
    }
    // Horse Saddling & Mounting!
    if (entityTarget && entityTarget.kind === 'horse' && entityTarget !== this.ridingEntity) {
      if (!entityTarget.saddled) {
        if (held?.id === ITEM.SADDLE) {
          entityTarget.saddled = true;
          entityTarget.name = 'Saddled Horse';
          if (!this.creative) this.inv.consumeHeld(1);
          this.triggerSwing();
          this.audio?.playPlace?.(MAT.WOOD);
          this.renderer?.spawnHitParticles?.(entityTarget.x, entityTarget.y + 1.2, entityTarget.z, [0.95, 0.78, 0.28], 14);
          if (this.onInventoryChanged) this.onInventoryChanged();
          if (onToast) onToast('Leather Saddle equipped on Horse! Right-click again to ride.');
          return;
        }
        if (onToast) onToast('This Horse needs a Saddle (found in rare Mineshaft chests or fishing) before you can ride it!');
        return;
      }
      if (!this.ridingEntity && this._dismountCooldown <= 0) {
        this.ridingEntity = entityTarget;
        entityTarget.rider = this;
        this.x = entityTarget.x;
        this.y = entityTarget.y;
        this.z = entityTarget.z;
        this.vx = this.vy = this.vz = 0;
        this.flying = false;
        this.crouching = false;
        this.crouchOffset = 0;
        this.fallStartY = this.y;
        this.audio?.playStep?.(MAT.GRASS);
        if (onToast) onToast('Mounted Saddled Horse! WASD to gallop · Space to jump · Shift to dismount');
        return;
      }
    }
    // Physical 3D Wooden Boat Boarding (or Sneak+RMB to open Boat with Chest!)
    if (entityTarget && entityTarget.kind === 'boat' && entityTarget !== this.ridingEntity) {
      if (entityTarget.hasChest && this.crouching && entityTarget.chestKey && onOpenChest) {
        onOpenChest(entityTarget.chestKey);
        return;
      }
      if (!this.ridingEntity && this._dismountCooldown <= 0) {
        this.boardBoat(entityTarget, onToast);
        return;
      }
    }

    const hit = this.targetHit;

    // 1. Check interactive block right-click FIRST (unless crouching to place against it)
    if (hit && !this.crouching) {
      if (hit.id === B.CRAFTING_TABLE) {
        onOpenWorkbench();
        return;
      }
      if (hit.id === B.ENCHANT_TABLE && onOpenEnchant) {
        onOpenEnchant(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (isAnvilBlock(hit.id) && onOpenAnvil) {
        onOpenAnvil(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (isSmeltingStationBlock(hit.id)) {
        onOpenFurnace(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (hit.id === B.CHEST) {
        onOpenChest(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (hit.id === B.BARREL) {
        // Authentic Minecraft Barrel advantage: opens smoothly even with a solid block directly on top!
        const curMeta = this.world.getMeta(hit.x, hit.y, hit.z);
        if ((curMeta & 4) === 0) this.world.setMeta(hit.x, hit.y, hit.z, curMeta | 4, true);
        this.audio?.playBarrelOpen?.();
        this.triggerSwing();
        onOpenChest(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (hit.id === B.BEE_NEST || hit.id === B.BEEHIVE) {
        const calmed = this._hasLitCampfireBelow(hit.x, hit.y, hit.z);
        if (heldDef?.toolType === 'shears') {
          this.world.spawnDroppedItem(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, { id: ITEM.HONEYCOMB, count: 3 }, { pickupDelay: 0.35 });
          if (!this.creative) this._wearTool('main', 1);
          this.shearsSnipTimer = 0.28;
          this.triggerSwing();
          this.audio?.playShearsSnip?.();
          this.renderer?.spawnHitParticles?.(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, [0.98, 0.78, 0.18], 14);
          if (!calmed && !this.creative) {
            this._spawnAngryBeeSwarm(hit.x, hit.y, hit.z, 2);
            if (onToast) onToast('Sheared 3× Honeycomb — Bees are angry! (Place a lit Campfire underneath to calm them)');
          } else if (onToast) {
            onToast('Campfire smoke kept the Bees calm — harvested 3× Honeycomb!');
          }
          return;
        }
        if (held?.id === ITEM.GLASS_BOTTLE) {
          if (!this.creative) {
            if (held.count <= 1) {
              this.inv.slots[this.inv.selected] = { id: ITEM.HONEY_BOTTLE, count: 1 };
            } else {
              held.count -= 1;
              const rem = this.inv.addStackWithRemainder({ id: ITEM.HONEY_BOTTLE, count: 1 });
              if (rem.remaining > 0) this.world.spawnDroppedItem(this.x, this.y + 0.5, this.z, { id: ITEM.HONEY_BOTTLE, count: 1 });
            }
          }
          this.triggerSwing();
          this.audio?.playDrinkSip?.();
          this.renderer?.spawnHitParticles?.(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, [0.96, 0.68, 0.14], 12);
          if (this.onInventoryChanged) this.onInventoryChanged();
          if (!calmed && !this.creative) {
            this._spawnAngryBeeSwarm(hit.x, hit.y, hit.z, 2);
            if (onToast) onToast('Collected Honey Bottle — Bees are angry! (Use a lit Campfire below to stay safe)');
          } else if (onToast) {
            onToast('Campfire smoke kept the Bees calm — filled Honey Bottle!');
          }
          return;
        }
      }
      if ((hit.id === B.BREWING_STAND || hit.id === B.CAULDRON) && onOpenBrewing) {
        onOpenBrewing(true);
        return;
      }
      if (isBedBlock(hit.id)) {
        this.respawnPoint = { x: hit.x + 0.5, y: hit.y + 0.85, z: hit.z + 0.5 };
        this.triggerSwing();
        this.audio?.playPlace?.(MAT.WOOD);
        const canSleep = onSleepNight ? onSleepNight('check') : false;
        if (!canSleep) {
          if (onToast) onToast('You can only sleep at night or during a thunderstorm (Respawn point set)');
          return;
        }
        this.startSleeping(hit.x, hit.y, hit.z, () => {
          if (onSleepNight) onSleepNight('complete');
        });
        return;
      }
      if (isDoorBlock(hit.id)) {
        const isTop = hit.id === B.DOOR_TOP_CLOSED || hit.id === B.DOOR_TOP_OPEN;
        const botY = isTop ? hit.y - 1 : hit.y;
        const wasClosed = hit.id === B.DOOR_CLOSED || hit.id === B.DOOR_TOP_CLOSED;
        const nextBot = wasClosed ? B.DOOR_OPEN : B.DOOR_CLOSED;
        const nextTop = wasClosed ? B.DOOR_TOP_OPEN : B.DOOR_TOP_CLOSED;
        if (isDoorBlock(this.world.getBlock(hit.x, botY, hit.z))) {
          this.world.setBlock(hit.x, botY, hit.z, nextBot, true);
        }
        if (isDoorBlock(this.world.getBlock(hit.x, botY + 1, hit.z))) {
          this.world.setBlock(hit.x, botY + 1, hit.z, nextTop, true);
        }
        this.audio.playDoor();
        this.triggerSwing();
        return;
      }
      if (hit.id === B.SPONGE) {
        this._soakWater(hit.x, hit.y, hit.z, onToast);
        this.triggerSwing();
        return;
      }
      if (hit.id === B.NOTE_BLOCK) {
        this.audio.playNote(this.notePitch++);
        this.renderer.spawnHitParticles(hit.x + 0.5, hit.y + 1.15, hit.z + 0.5, [0.45, 0.95, 1.0], 6);
        this.triggerSwing();
        return;
      }
      if (hit.id === B.JUKEBOX) {
        this.audio.playJukeboxMelody();
        this.renderer.spawnHitParticles(hit.x + 0.5, hit.y + 1.2, hit.z + 0.5, [1.0, 0.72, 0.28], 12);
        if (onToast) onToast('Jukebox playing Aether Chiptune!');
        this.triggerSwing();
        return;
      }
      if (hit.id === B.LEVER) {
        const nextOn = this.world.toggleLever(hit.x, hit.y, hit.z);
        this.triggerSwing();
        // Preserve Jungle Temple 2-lever secret vault puzzle alongside full Redstone power!
        let activeLevers = 0;
        for (let dz = -7; dz <= 7; dz++) {
          for (let dx = -7; dx <= 7; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              if (this.world.getBlock(hit.x + dx, hit.y + dy, hit.z + dz) === B.LEVER) {
                const lm = this.world.getMeta(hit.x + dx, hit.y + dy, hit.z + dz);
                if ((lm & 8) !== 0 || lm === 1) activeLevers++;
              }
            }
          }
        }
        if (activeLevers >= 2) {
          let opened = 0;
          for (let dz = -8; dz <= 8; dz++) {
            for (let dx = -8; dx <= 8; dx++) {
              for (let dy = -2; dy <= 3; dy++) {
                if (this.world.getBlock(hit.x + dx, hit.y + dy, hit.z + dz) === B.CARVED_STONE) {
                  this.world.setBlock(hit.x + dx, hit.y + dy, hit.z + dz, B.AIR, true);
                  opened++;
                }
              }
            }
          }
          if (opened > 0 && onToast) {
            this.audio?.playDiscovery?.();
            onToast('Click! Ancient Jungle Temple secret vault opened!');
            return;
          }
        }
        if (onToast) onToast(`Lever switched ${nextOn ? 'ON (Power 15)' : 'OFF'}`);
        return;
      }
      if (hit.id === B.STONE_BUTTON || hit.id === B.WOODEN_BUTTON) {
        this.world.pressButton(hit.x, hit.y, hit.z);
        this.triggerSwing();
        return;
      }
      if (hit.id === B.REDSTONE_REPEATER || hit.id === B.REDSTONE_REPEATER_ON) {
        const delayIdx = this.world.cycleRepeater(hit.x, hit.y, hit.z);
        this.triggerSwing();
        if (onToast && delayIdx >= 0) onToast(`Redstone Repeater Delay: 0.${delayIdx + 1}s`);
        return;
      }
      if (hit.id === B.TRAPDOOR) {
        this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true);
        this.audio?.playDoor?.();
        this.triggerSwing();
        if (onToast) onToast('Opened Trapdoor — watch the ladder shaft below!');
        return;
      }
      if (hit.id === B.TNT) {
        this.primeTnt(hit.x, hit.y, hit.z, 4.0);
        if (onToast) onToast('TNT Ignited (4.0s fuse)! Stand back!');
        return;
      }
    }

    // 0b. Iron Bucket / Water Bucket / Lava Bucket
    if (heldDef?.special === 'bucket') {
      const fHit = this.raycast(this.getBlockReach(), true);
      if (fHit && (fHit.id === B.WATER || fHit.id === B.LAVA)) {
        const fMeta = this.world.getMeta(fHit.x, fHit.y, fHit.z);
        if (fMeta !== 0) {
          if (onToast) onToast(`Aim at the ${fHit.id === B.LAVA ? 'Lava' : 'Water'} source block to fill your Bucket!`);
          return;
        }
        const filledId = fHit.id === B.LAVA ? ITEM.LAVA_BUCKET : ITEM.WATER_BUCKET;
        this.world.setBlock(fHit.x, fHit.y, fHit.z, B.AIR, true, 0);
        if (!this.creative) {
          if (held.count <= 1) {
            this.inv.slots[this.inv.selected] = { id: filledId, count: 1 };
          } else {
            held.count -= 1;
            this.inv.add(filledId, 1);
          }
        }
        this.triggerSwing();
        this.audio?.playStep?.(MAT.WATER);
        const pCol = fHit.id === B.LAVA ? [1.0, 0.45, 0.12] : [0.35, 0.78, 1.0];
        this.renderer?.spawnHitParticles?.(fHit.x + 0.5, fHit.y + 0.6, fHit.z + 0.5, pCol, 12);
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (onToast) onToast(`Filled ${ITEMS[filledId].name}!`);
        return;
      }
      if (onToast) onToast('Aim at a Cow (Milk), or Water/Lava source block to fill your Bucket.');
      return;
    }

    if (heldDef?.special === 'water_bucket' || heldDef?.special === 'lava_bucket') {
      const isLava = heldDef.special === 'lava_bucket';
      const fluidId = isLava ? B.LAVA : B.WATER;
      const oppFluid = isLava ? B.WATER : B.LAVA;
      const fHit = this.raycast(this.getBlockReach(), true);

      if (fHit && fHit.id === oppFluid) {
        this.world._triggerFluidReaction(fHit.x, fHit.y, fHit.z, B.OBSIDIAN);
        if (!this.creative) this.inv.slots[this.inv.selected] = { id: ITEM.BUCKET, count: 1 };
        this.triggerSwing();
        this.audio?.playHit?.(MAT.STONE);
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (onToast) onToast('Water & Lava direct contact forged Obsidian!');
        return;
      }

      if (hit) {
        const px = hit.x + hit.nx;
        const py = hit.y + hit.ny;
        const pz = hit.z + hit.nz;
        if (py > 0 && py < CHUNK_HEIGHT - 1) {
          const cur = this.world.getBlock(px, py, pz);
          if (cur === oppFluid) {
            this.world._triggerFluidReaction(px, py, pz, B.OBSIDIAN);
            if (!this.creative) this.inv.slots[this.inv.selected] = { id: ITEM.BUCKET, count: 1 };
            this.triggerSwing();
            if (this.onInventoryChanged) this.onInventoryChanged();
            if (onToast) onToast('Water & Lava direct contact forged Obsidian!');
            return;
          }
          if (cur === B.AIR || cur === B.WATER || cur === B.LAVA || this.world._isWaterReplaceable(cur)) {
            this.world.setBlock(px, py, pz, fluidId, true, 0);
            const reacted = this.world.checkDirectFluidContact(px, py, pz, fluidId);
            if (!this.creative) this.inv.slots[this.inv.selected] = { id: ITEM.BUCKET, count: 1 };
            this.triggerSwing();
            this.audio?.playStep?.(MAT.WATER);
            if (this.onInventoryChanged) this.onInventoryChanged();
            if (reacted && onToast) onToast('Water & Lava reacted!');
            return;
          }
        }
      }
      return;
    }

    // 0c. Special Tools, Fishing Rod, Ranged Weapons & Throwables!
    if (heldDef?.special === 'scanner') {
      this._runOreSonar(onToast);
      return;
    }
    if (heldDef?.special === 'excavator') {
      this._detonateQuarryCharge(hit, onToast);
      return;
    }
    if (heldDef?.special === 'xp_bottle') {
      this.throwXPBottle(onToast);
      return;
    }
    if (heldDef?.toolType === 'fishing_rod') {
      this.useFishingRod('main', onToast);
      return;
    }
    if (this.inv.offhand?.id === ITEM.FISHING_ROD && (!heldDef || (!heldDef.isBlock && !heldDef.plantBlock && !heldDef.food && heldDef.toolType !== 'bow' && heldDef.toolType !== 'crossbow' && heldDef.toolType !== 'trident'))) {
      this.useFishingRod('offhand', onToast);
      return;
    }
    if (heldDef?.toolType === 'bow' || heldDef?.toolType === 'crossbow' || heldDef?.toolType === 'trident') {
      // Bow, Crossbow & Trident use smooth hold-to-charge / hold-to-throw (handled by pointer down/up!)
      return;
    }
    if (heldDef?.special === 'flint_steel' && hit) {
      if (hit.id === B.TNT) {
        this.primeTnt(hit.x, hit.y, hit.z, 4.0);
        if (!this.creative) this._wearTool('main', 1);
        this.triggerSwing();
        if (onToast) onToast('Flint & Steel ignited TNT! Stand back!');
        return;
      }
      if (hit.id === B.CAMPFIRE && this.world.getMeta(hit.x, hit.y, hit.z) !== 0) {
        this.world.setMeta(hit.x, hit.y, hit.z, 0, true);
        if (!this.creative) this._wearTool('main', 1);
        this.triggerSwing();
        this.audio?.playHit?.(MAT.STONE);
        return;
      }
      const fx = hit.x + hit.nx, fy = hit.y + hit.ny, fz = hit.z + hit.nz;
      if (fy > 0 && fy < CHUNK_HEIGHT - 1 && this.world.getBlock(fx, fy, fz) === B.AIR) {
        this.world.setBlock(fx, fy, fz, B.FIRE, true);
        if (!this.creative) this._wearTool('main', 1);
        this.audio?.playHit?.(MAT.STONE);
        this.renderer?.spawnHitParticles?.(fx + 0.5, fy + 0.35, fz + 0.5, [1.0, 0.55, 0.15], 12);
        this.triggerSwing();
        return;
      }
    }

    // 2a. Place Real 3D Wooden Boat / Boat with Chest, Quick-Equip Armor, OR Equip Off-Hand Shield
    if (heldDef && (heldDef.special === 'boat' || heldDef.special === 'boat_chest')) {
      this.placeBoat(heldDef.special === 'boat_chest', onToast);
      return;
    }
    if (heldDef && heldDef.armorSlot) {
      if (this.inv.equipArmorFromSlot(this.inv.selected)) {
        this.audio.playPlace(MAT.METAL);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (onToast) onToast(`Equipped ${heldDef.name} (Armor: ${this.inv.getArmorPoints()}/${MAX_ARMOR_POINTS})`);
      }
      return;
    }
    if (heldDef && heldDef.special === 'shield' && !this.inv.offhand) {
      if (this.inv.equipOffhandFromSlot(this.inv.selected)) {
        this.audio.playPlace(MAT.METAL);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (onToast) onToast('Equipped Shield in Off-Hand! Hold Shift/RMB to block!');
      }
      return;
    }

    // 2b. Plant Farmland Crops & Melon Seeds
    if (heldDef && heldDef.plantBlock && hit && hit.ny === 1) {
      if (heldDef.plantBlock === B.MELON_STEM) {
        if (hit.id !== B.FARMLAND) {
          if (onToast) onToast('Till Dirt or Grass into Farmland with a Hoe before planting Melon Seeds!');
          return;
        }
        if (this.world.getBlock(hit.x, hit.y + 1, hit.z) === B.AIR) {
          this.world.setBlock(hit.x, hit.y + 1, hit.z, B.MELON_STEM, true, 0);
          if (!this.creative) this.inv.consumeHeld(1);
          this.audio.playPlace(MAT.GRASS);
          this.triggerSwing();
          if (this.onInventoryChanged) this.onInventoryChanged();
          if (onToast) onToast('Planted Melon Stem! Leave adjacent Dirt/Grass/Farmland for Watermelons to grow!');
        }
        return;
      }
      const isRice = heldDef.plantBlock === B.CROP_RICE;
      const validSoil = isRice ? (hit.id === B.FARMLAND || hit.id === B.MUD) : (hit.id === B.FARMLAND);
      if (!validSoil) {
        if (onToast) onToast(isRice ? 'Rice requires Tilled Farmland or Mud! Till Dirt/Grass with a Hoe first.' : 'Crops can only be planted on Farmland! Use a Hoe to till Dirt or Grass first.');
        return;
      }
      if (this.world.getBlock(hit.x, hit.y + 1, hit.z) === B.AIR) {
        this.world.setBlock(hit.x, hit.y + 1, hit.z, heldDef.plantBlock, true, 0);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(MAT.GRASS);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        return;
      }
    }

    // 2c. Till Soil with a Hoe or Flatten Path with a Shovel
    if (heldDef && heldDef.toolType === 'hoe' && hit && (hit.id === B.DIRT || hit.id === B.GRASS || hit.id === B.SNOW_GRASS)) {
      if (this.world.getBlock(hit.x, hit.y + 1, hit.z) === B.AIR) {
        const wet = this.world.isFarmlandHydrated?.(hit.x, hit.y, hit.z) ? 1 : 0;
        this.world.setBlock(hit.x, hit.y, hit.z, B.FARMLAND, true, wet);
        if (!this.creative) this._wearTool('main', 1);
        this.audio.playPlace(MAT.GRASS);
        this.renderer?.spawnBlockParticles?.(hit.x, hit.y, hit.z, B.DIRT, 6);
        this.triggerSwing();
        return;
      }
    }
    if (heldDef && heldDef.toolType === 'shovel' && hit && hit.ny === 1 && (hit.id === B.DIRT || hit.id === B.GRASS)) {
      this.world.setBlock(hit.x, hit.y, hit.z, B.PATH_BLOCK, true);
      if (!this.creative) this._wearTool('main', 1);
      this.audio.playPlace(MAT.GRASS);
      this.triggerSwing();
      return;
    }

    // 2d. Place Redstone Dust Wire on top of solid blocks!
    if (held?.id === ITEM.REDSTONE && hit && hit.ny === 1 && isOpaqueBlock(hit.id)) {
      const rx = hit.x, ry = hit.y + 1, rz = hit.z;
      if (ry < CHUNK_HEIGHT - 1 && this.world.getBlock(rx, ry, rz) === B.AIR) {
        this.world.setBlock(rx, ry, rz, B.REDSTONE_WIRE, true, 0);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(MAT.STONE);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        return;
      }
    }

    // 2e. Place Colored Bed Item (Unified placeLinkedBed helper — consumes strictly 1 item & cancels cleanly if blocked!)
    if (held && isBedItem(held.id) && hit) {
      const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
      if (py <= 0 || py >= CHUNK_HEIGHT - 1) return;
      const bedCol = getBedColorByItemId(held.id);
      const placed = this.world.placeLinkedBed(px, py, pz, this.getFacingIndex(), bedCol.idx);
      if (!placed) {
        if (onToast) onToast('Needs 2 open horizontal blocks to place a Bed!');
        return;
      }
      if (!this.creative) this.inv.consumeHeld(1);
      this.audio.playPlace(MAT.WOOD);
      this.triggerSwing();
      if (this.onInventoryChanged) this.onInventoryChanged();
      return;
    }

    // NOTE: Food, Potions, and Milk Bucket strictly use HOLD-to-eat/drink (startEating/_tickEating) — NEVER instant click!
    if (heldDef && (heldDef.food > 0 || heldDef.potionEffect || heldDef.special === 'milk_bucket')) {
      return;
    }

    // 3. Place Held Block at adjacent normal face
    if (!hit || !heldDef || !heldDef.isBlock) return;
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    if (py <= 0 || py >= CHUNK_HEIGHT - 1) return;

    // 3a. Surface-Aligned Wall Torch Placement (never floating upside-down under a ceiling!)
    let placeId = held.id;
    let placeMeta = 0;
    if (held.id === B.TORCH) {
      if (hit.ny === -1) return;
      if (hit.ny === 1) placeId = B.TORCH;
      else if (hit.nx === 1) placeId = B.TORCH_W;
      else if (hit.nx === -1) placeId = B.TORCH_E;
      else if (hit.nz === 1) placeId = B.TORCH_N;
      else if (hit.nz === -1) placeId = B.TORCH_S;
    }

    // 3b. Directional Placement (Stairs, Furnaces, Blast Furnace, Smoker, Anvil, Pistons, Repeaters, Chest, Loom — NEVER auto-flip!)
    if (isStairBlock(held.id)) {
      placeMeta = this.getFacingIndex();
    } else if (held.id === B.REDSTONE_REPEATER) {
      placeMeta = this.getFrontFacingAwayFromPlayer();
    } else if (isAnvilBlock(held.id) || held.id === B.FURNACE || held.id === B.BLAST_FURNACE ||
               held.id === B.SMOKER || held.id === B.CHEST || held.id === B.LOOM ||
               held.id === B.PISTON || held.id === B.STICKY_PISTON) {
      placeMeta = this.getFrontFacingTowardPlayer();
    }

    // 3c. True 2-Block-Tall Door Placement
    if (held.id === B.DOOR_CLOSED) {
      if (py + 1 >= CHUNK_HEIGHT - 1) return;
      const aboveId = this.world.getBlock(px, py + 1, pz);
      if (aboveId !== B.AIR && aboveId !== B.TALL_GRASS) {
        if (onToast) onToast('Needs 2 blocks of vertical space to place a Door!');
        return;
      }
      const overlapsPlayer =
        px + 1 > this.x - PLAYER_R && px < this.x + PLAYER_R &&
        py + 2 > this.y && py < this.y + PLAYER_H &&
        pz + 1 > this.z - PLAYER_R && pz < this.z + PLAYER_R;
      if (overlapsPlayer) return;

      if (this.world.setBlock(px, py, pz, B.DOOR_CLOSED, true)) {
        this.world.setBlock(px, py + 1, pz, B.DOOR_TOP_CLOSED, true);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(heldDef.mat);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
      }
      return;
    }

    // Prevent suffocating inside solid block we just placed
    if (heldDef.solid) {
      const topOff = placeId === B.CAMPFIRE ? 0.4375 : 1.0;
      const overlapsPlayer =
        px + 1 > this.x - PLAYER_R && px < this.x + PLAYER_R &&
        py + topOff > this.y && py < this.y + PLAYER_H &&
        pz + 1 > this.z - PLAYER_R && pz < this.z + PLAYER_R;
      if (overlapsPlayer) return;
    }

    if (this.world.setBlock(px, py, pz, placeId, true, placeMeta)) {
      if (!this.creative) this.inv.consumeHeld(1);
      this.audio.playPlace(heldDef.mat);
      this.triggerSwing();
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (placeId === B.SPONGE) this._soakWater(px, py, pz, onToast);
    }
  }

  _tickTnt(dt) {
    for (let i = this.primedTnt.length - 1; i >= 0; i--) {
      const t = this.primedTnt[i];
      t.fuse -= dt;
      // Subtle hopping & gravity physics on primed TNT!
      t.vy = Math.max(-18, (t.vy ?? 0) - 20.0 * dt);
      const nx = t.x + (t.vx || 0) * dt;
      const nz = t.z + (t.vz || 0) * dt;
      if (!isSolidBlock(this.world.getBlock(Math.floor(nx + 0.5), Math.floor(t.y + 0.2), Math.floor(t.z + 0.5)))) t.x = nx;
      else t.vx = 0;
      if (!isSolidBlock(this.world.getBlock(Math.floor(t.x + 0.5), Math.floor(t.y + 0.2), Math.floor(nz + 0.5)))) t.z = nz;
      else t.vz = 0;
      const ny = t.y + t.vy * dt;
      if (t.vy <= 0 && isSolidBlock(this.world.getBlock(Math.floor(t.x + 0.5), Math.floor(ny), Math.floor(t.z + 0.5)))) {
        t.y = Math.floor(ny) + 1.0;
        t.vy = 0;
        t.vx *= 0.6;
        t.vz *= 0.6;
      } else {
        t.y = Math.max(1.0, ny);
      }

      if (Math.random() < dt * 16) {
        this.renderer.spawnBlockParticles(t.x, t.y + 0.5, t.z, B.TNT, 2);
      }
      if (t.fuse <= 0) {
        this.primedTnt.splice(i, 1);
        this.explodeAt(t.x, t.y, t.z, 4.0, 15, 'explosion');
      }
    }
  }

  // Proportional damage mitigation calculator (0..50 armor DEF + specialized Protection/Fire/Blast/Projectile/Feather Falling EPF!)
  computeDamageMitigation(rawAmount, source = 'melee', attackerStrength = null) {
    const armorPts = this.inv.getArmorPoints();
    const toughness = this.inv.getArmorToughness();
    const epfType = source === 'arrow' ? 'projectile' : source;
    const protEPF = this.inv.getProtectionEPF(epfType);
    const protPerLvl = BALANCE_CONFIG.protectionPerLevel ?? 0.0125;
    const maxTotalDR = BALANCE_CONFIG.maxTotalDR ?? 0.85;

    let baseDR = 0;
    let protDR = 0;
    let totalDR = 0;
    let finalDmg = rawAmount;

    // Starvation, Drowning & Void bypass armor DR completely
    if (source === 'starvation' || source === 'drown' || source === 'void' || source === 'poison') {
      return { raw: rawAmount, finalDmg: rawAmount, baseDR: 0, protDR: 0, totalDR: 0, armorPts, toughness, protEPF: 0 };
    }

    if (source === 'fall') {
      const ffLvl = this.inv.getFeatherFallingLevel();
      totalDR = Math.min(maxTotalDR, ffLvl * 0.12 + protEPF * protPerLvl);
      finalDmg = totalDR > 0 ? Math.max(0, Math.round(rawAmount * (1 - totalDR) * 2) / 2) : rawAmount;
      return { raw: rawAmount, finalDmg, baseDR: 0, protDR: totalDR, totalDR, armorPts, toughness, protEPF };
    }

    if (source === 'magic') {
      // Evoker Fangs / Guardian magic damage bypasses base armor but IS reduced by Protection!
      protDR = Math.min(maxTotalDR, protEPF * protPerLvl);
      totalDR = protDR;
      finalDmg = Math.max(0.5, Math.round(rawAmount * (1 - totalDR) * 2) / 2);
      return { raw: rawAmount, finalDmg, baseDR: 0, protDR, totalDR, armorPts, toughness, protEPF };
    }

    const defPerPt = BALANCE_CONFIG.armorDefDRPerPoint ?? 0.015;
    const maxBaseDR = BALANCE_CONFIG.maxArmorDR ?? 0.75;
    const armorScale = Math.max(0.1, BALANCE_CONFIG.armorMitigationScale ?? 1.0);

    if (armorPts > 0) {
      baseDR = Math.min(maxBaseDR, armorPts * defPerPt * armorScale);
    }
    if (protEPF > 0) {
      protDR = protEPF * protPerLvl;
    }
    totalDR = Math.min(maxTotalDR, baseDR + protDR);
    finalDmg = Math.max(0.5, Math.round(rawAmount * (1 - totalDR) * 2) / 2);

    return { raw: rawAmount, finalDmg, baseDR, protDR, totalDR, armorPts, toughness, protEPF };
  }

  // Dynamic Shield Block (+Vindicator Axe 5s disable), Specialized Armor Mitigation, Thorns reflection, Absorption & Totem of Undying!
  takeDamage(amount, source = 'melee', attackerPos = null, attackerStrength = null, attackerEntity = null) {
    if (this.creative || BALANCE_CONFIG.godMode || amount <= 0) return;

    const rawIncoming = amount;
    const attackStrength = Math.max(1, attackerStrength ?? amount);

    // 1. Active Shield Blocking (blocked while disabled by Vindicator Axe, or against magic/starvation/drown/piercing)
    const canBlockSource = source === 'melee' || source === 'vindicator_axe' || source === 'arrow' || source === 'projectile' || source === 'explosion';
    const activeShield = (this.shieldBlocking && this.shieldDisabledTimer <= 0) ? this.inv.getActiveShield() : null;
    if (activeShield && canBlockSource) {
      let frontal = true;
      if (attackerPos) {
        const dx = attackerPos.x - this.x;
        const dz = attackerPos.z - this.z;
        const dl = Math.hypot(dx, dz) || 1;
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        frontal = (dx / dl) * fx + (dz / dl) * fz > -0.25;
      }
      if (frontal) {
        // Vindicator Axe disables blocking Shield for 5 seconds!
        if (source === 'vindicator_axe') {
          this.shieldDisabledTimer = 5.0;
          this.shieldBlocking = false;
          this.audio?.playBreak?.(MAT.METAL);
          if (this.onToast) this.onToast('Vindicator Axe disabled your Shield for 5s!');
        }
        const sDef = activeShield.def;
        const shieldTier = sDef.shieldTier ?? 2;
        const shieldPower = sDef.shieldPower ?? 8;
        const baseBlock = sDef.baseBlock ?? 0.85;
        const excess = Math.max(0, attackStrength - shieldPower);

        let blockFrac;
        if (source === 'explosion') {
          blockFrac = Math.max(0.42, Math.min(0.95, baseBlock - excess * 0.035));
        } else if (excess === 0 && shieldTier >= 2) {
          blockFrac = 1.0;
        } else {
          blockFrac = Math.max(0.35, Math.min(1.0, baseBlock - excess * 0.05));
        }

        const shieldWear = Math.max(1, Math.round(attackStrength / (2.0 + shieldTier * 0.9)));
        const broke = activeShield.hand === 'offhand'
          ? this.inv.damageOffhand(shieldWear)
          : this.inv.damageHeldTool(shieldWear);

        this.audio?.playPlace?.(MAT.METAL);
        this.renderer?.spawnHitParticles?.(this.x + Math.sin(this.yaw) * 0.6, this.y + 1.2, this.z + Math.cos(this.yaw) * 0.6, [0.85, 0.92, 1.0], 8);
        if (this.onInventoryChanged) this.onInventoryChanged();

        const pctBlocked = Math.round(blockFrac * 100);
        if (broke) {
          this.audio?.playBreak?.(MAT.METAL);
          if (this.onToast) this.onToast(`Your ${sDef.name} shattered!`);
        } else if (source !== 'vindicator_axe' && this.onToast) {
          this.onToast(`${sDef.name} blocked ${pctBlocked}% of the ${source === 'explosion' ? 'blast' : 'attack'}!`);
        }

        if (blockFrac >= 0.999) {
          if (BALANCE_CONFIG.showFloatingDamage) {
            this.lastDamagePopup = { text: `RAW ${rawIncoming.toFixed(1)} → BLOCKED 0`, crit: false, timer: 1.1 };
          }
          return;
        }
        amount = Math.max(0.5, Math.round(amount * (1 - blockFrac) * 2) / 2);
      }
    }

    const mit = this.computeDamageMitigation(amount, source, attackStrength);
    const dmg = mit.finalDmg;
    if (dmg <= 0) return;

    // 2. Thorns I–III reflection on incoming mob hit (15% * L chance per piece -> 1–4 DMG, costs 2 extra durability!)
    if (attackerEntity && attackerEntity.hp > 0 && (source === 'melee' || source === 'vindicator_axe' || source === 'projectile' || source === 'arrow')) {
      for (const slot of ['helmet', 'chestplate', 'leggings', 'boots']) {
        const piece = this.inv.armor?.[slot];
        const tLvl = getEnchantLevel(piece, 'thorns');
        if (tLvl > 0 && Math.random() < 0.15 * tLvl) {
          const refl = 1 + Math.floor(Math.random() * 4);
          this._damageMob(attackerEntity, refl, false, attackerEntity.x - this.x, attackerEntity.z - this.z, 0, { isSweep: true });
          const unb = getEnchantLevel(piece, 'unbreaking');
          if (Math.random() < 0.6 + 0.4 / (unb + 1)) {
            const maxD = getEffectiveMaxDurability(ITEMS[piece.id]);
            if (maxD > 0) {
              piece.dur = (piece.dur ?? maxD) - 2;
              if (piece.dur <= 0) this.inv.armor[slot] = null;
            }
          }
          break;
        }
      }
    }

    if (source !== 'fall' && source !== 'drown' && source !== 'starvation' && source !== 'poison' && source !== 'void' && mit.armorPts > 0) {
      const armorWear = Math.max(1, Math.round(attackStrength / 4));
      const broken = this.inv.damageArmor(armorWear);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (broken.length) {
        this.audio?.playBreak?.(MAT.METAL);
        if (this.onToast) this.onToast(`Armor shattered: ${broken.join(', ')}!`);
      }
    }

    // 3. Absorption Golden Hearts soak damage before Health!
    let hpLoss = dmg;
    if (this.absorption > 0) {
      const absorbed = Math.min(this.absorption, hpLoss);
      this.absorption = Math.max(0, Math.round((this.absorption - absorbed) * 10) / 10);
      hpLoss = Math.max(0, Math.round((hpLoss - absorbed) * 10) / 10);
    }

    this.health = Math.max(0, Math.round((this.health - hpLoss) * 10) / 10);
    this.renderer.damageFlash = 0.85;
    this.audio.playHurt();

    if (BALANCE_CONFIG.showFloatingDamage) {
      const pct = Math.round(mit.totalDR * 100);
      this.lastDamagePopup = {
        text: `IN RAW ${rawIncoming.toFixed(1)} → -${dmg.toFixed(1)} HP (${pct}% DR · ${source})`,
        crit: source === 'cactus' || source === 'explosion',
        timer: 1.35,
      };
    }

    // 4. TOTEM OF UNDYING Rescue (works in EITHER active Hotbar R-Hand OR L-Hand Off-Hand, cancels fatal non-void damage!)
    if (this.health <= 0 && source !== 'void') {
      const totem = this.inv.getActiveTotem();
      if (totem) {
        this.inv.consumeActiveTotem(totem.hand);
        this.health = 1; // 0.5 heart
        this.burnTimer = 0;
        delete this.effects.poison;
        delete this.effects.mining_fatigue;
        this.elderCurseTimer = 0;
        this.effects.regeneration = Math.max(this.effects.regeneration || 0, 45);
        this.effects.absorption = Math.max(this.effects.absorption || 0, 5);
        this.absorption = Math.max(this.absorption, 8); // +4 golden hearts!
        this.effects.fire_resistance = Math.max(this.effects.fire_resistance || 0, 40);
        this.totemPopupTimer = 1.65;
        this.audio?.playTotemPop?.();
        const [tfx, , tfz] = this.getForward();
        this.renderer?.spawnHitParticles?.(this.x + tfx * 1.15, this.y + 1.15, this.z + tfz * 1.15, [1.0, 0.86, 0.22], 24);
        this.renderer?.spawnHitParticles?.(this.x + tfx * 1.15, this.y + 1.15, this.z + tfz * 1.15, [0.22, 0.96, 0.45], 18);
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (this.onToast) this.onToast('Totem of Undying saved you from death!');
        return;
      }
    }

    if (this.health <= 0) {
      const deathX = this.x, deathY = this.y + 0.5, deathZ = this.z;
      const droppedStacks = this.inv.extractAllItems();
      for (let i = 0; i < droppedStacks.length; i++) {
        const ang = (i / Math.max(1, droppedStacks.length)) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 1.6 + Math.random() * 2.2;
        this.world.spawnDroppedItem(deathX, deathY, deathZ, droppedStacks[i], {
          vx: Math.cos(ang) * spd,
          vy: 3.4 + Math.random() * 2.4,
          vz: Math.sin(ang) * spd,
          pickupDelay: 1.0,
          noMerge: true,
        });
      }
      if (droppedStacks.length > 0) {
        this.world.deathPoint = { x: Math.round(deathX), y: Math.round(deathY), z: Math.round(deathZ) };
      }

      this.clearAllEffects();
      this.burnTimer = 0;
      this.starveTimer = 0;
      this.cancelActiveHoldActions();
      this.xpLevel = Math.floor(this.xpLevel * 0.5);
      this.xpProgress = 0;
      const bedValid = this.respawnPoint && isBedBlock(this.world.getBlock(Math.floor(this.respawnPoint.x), Math.floor(this.respawnPoint.y), Math.floor(this.respawnPoint.z)));
      if (bedValid) {
        this.teleportTo(Math.floor(this.respawnPoint.x), this.respawnPoint.y + 0.5, Math.floor(this.respawnPoint.z));
      } else {
        const col = this.world.sampler.sampleColumn(0, 0);
        this.teleportTo(0, Math.max(SEA_LEVEL + 2, col.height + 2), 0);
      }
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.saturation = 0.0;
      this.hungerDrainAcc = 0.0;
      this.exhaustion = 0.0;
      this.oxygen = this.maxOxygen;

      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        const where = bedValid ? 'your Bed' : 'World Origin';
        const reason = source === 'starvation' ? 'Starved to death!' : 'You died!';
        if (droppedStacks.length > 0) {
          this.onToast(`${reason} ${droppedStacks.length} item stack(s) dropped at (${Math.round(deathX)}, ${Math.round(deathY)}, ${Math.round(deathZ)}) — respawned at ${where}!`);
        } else {
          this.onToast(`${reason} Respawned at ${where}!`);
        }
      }
    }
  }

  serialize() {
    return {
      x: this.x, y: this.y, z: this.z,
      yaw: this.yaw, pitch: this.pitch,
      health: this.health, hunger: this.hunger,
      saturation: this.saturation,
      hungerDrainAcc: this.hungerDrainAcc || 0,
      absorption: this.absorption,
      xpLevel: this.xpLevel, xpProgress: this.xpProgress,
      respawnPoint: this.respawnPoint,
      creative: this.creative, flying: this.flying,
      cameraMode: this.cameraMode,
      thirdPerson: this.thirdPerson,
      effects: { ...this.effects },
    };
  }

  deserialize(d) {
    if (!d) return;
    this.x = d.x ?? this.x;
    this.y = d.y ?? this.y;
    this.z = d.z ?? this.z;
    this.yaw = d.yaw ?? this.yaw;
    this.pitch = d.pitch ?? this.pitch;
    this.health = d.health ?? 20;
    const rawHunger = Math.max(0, Math.min(this.maxHunger, d.hunger ?? HUNGER_CONFIG.maxHunger));
    const ceilHunger = Math.ceil(rawHunger - 1e-6);
    this.hunger = Math.max(0, Math.min(this.maxHunger, ceilHunger));
    const legacyDebt = Math.max(0, ceilHunger - rawHunger);
    this.hungerDrainAcc = Math.max(0, Math.min(0.9999, d.hungerDrainAcc ?? legacyDebt));
    this.exhaustion = this.hungerDrainAcc;
    this.saturation = Math.max(0, Math.min(this.hunger, d.saturation ?? 0.0));
    this.absorption = d.absorption ?? 0;
    this.xpLevel = Math.max(0, Math.min(MAX_XP_LEVEL, d.xpLevel | 0));
    this.xpProgress = Math.max(0, d.xpProgress || 0);
    this.respawnPoint = d.respawnPoint || null;
    this.creative = Boolean(d.creative);
    this.flying = Boolean(d.flying);
    this.cameraMode = d.cameraMode != null ? (d.cameraMode % 3) : (d.thirdPerson ? 1 : 0);
    this.thirdPerson = this.cameraMode !== 0;
    this.effects = (d.effects && typeof d.effects === 'object') ? { ...d.effects } : {};
    this.isInvisible = this.hasEffect('invisibility');
    // ALWAYS reset difficulty to Normal on fresh load / reload!
    this.setDifficulty(DIFFICULTY.NORMAL);
  }
}
