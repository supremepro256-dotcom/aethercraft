// ============================================================================
// AETHERCRAFT — Player Physics, Raycast, Combat, Death Drops, Armor & Potions
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, MAT, SEA_LEVEL, CHUNK_HEIGHT,
  MAX_XP_LEVEL, MAX_ARMOR_POINTS, BALANCE_CONFIG,
  xpForNextLevel, getEnchantLevel, getItemEffectiveDamage, getEffectiveMaxDurability,
  getDef, isSolidBlock, isDoorBlock, isStairBlock, isBedBlock,
  isLeafBlock, isOreBlock, isCropBlock,
} from './constants.js';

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
};

export class Player {
  constructor(world, inventory, audio, renderer) {
    this.world = world;
    this.inv = inventory;
    this.audio = audio;
    this.renderer = renderer;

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
    this.boating = false;
    this._dismountCooldown = 0;
    this.cameraMode = 0; // 0 = 1st Person, 1 = 3rd Person (Back), 2 = 3rd Person (Front)
    this.thirdPerson = false;

    // Survival stats & XP System (Max Level 100!)
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;
    this.maxHunger = 20;
    this.oxygen = 10;
    this.maxOxygen = 10;
    this.xpLevel = 0;
    this.xpProgress = 0; // 0 .. xpForNextLevel(xpLevel)
    this.respawnPoint = null;
    this.fallStartY = spawnY;
    this.hungerTimer = 0;
    this.regenTimer = 0;
    this.fireDmgTimer = 0;
    this.campfireDmgTimer = 0;
    this.cactusCooldown = 0;
    this._plateCooldown = 0;
    this.potionRegenTimer = 0;

    // Active Potion Effects (effectKey -> remaining seconds)
    this.effects = {};
    this.nightVisionLevel = 0;
    this.isInvisible = false;

    // Ranged weapons (Bow / Crossbow) & Shield blocking state
    this.shieldBlocking = false;
    this.bowDrawing = false;
    this.bowDrawTime = 0;
    this.bowCharge = 0;
    this.bowHand = null; // 'main' | 'offhand' | null
    this.crossbowLoading = false;
    this.crossbowCharge = 0;
    this.crossbowLoaded = false;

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

    // Active primed TNT queue + fire-ignition hook!
    this.primedTnt = [];
    this.world.onIgniteTNT = (tx, ty, tz) => this.primeTnt(tx, ty, tz);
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
    if (this.ridingEntity) return 2.25;
    return this.crouching ? PLAYER_CROUCH_H : PLAYER_H;
  }

  getEyePos() {
    if (this.ridingEntity) {
      return [this.x, this.y + EYE_HEIGHT + 0.42, this.z];
    }
    return [this.x, this.y + EYE_HEIGHT - this.crouchOffset, this.z];
  }

  dismountHorse(onToast = null) {
    if (!this.ridingEntity) return false;
    const horse = this.ridingEntity;
    horse.rider = null;
    this.ridingEntity = null;
    this._dismountCooldown = 0.35;
    // Try placing player slightly to the side of the horse so they don't overlap
    const sideOffsets = [
      [Math.cos(this.yaw) * 1.15, -Math.sin(this.yaw) * 1.15],
      [-Math.cos(this.yaw) * 1.15, Math.sin(this.yaw) * 1.15],
      [0, 0],
    ];
    for (const [ox, oz] of sideOffsets) {
      if (!this._collidesAt(horse.x + ox, horse.y + 0.05, horse.z + oz, PLAYER_H)) {
        this.x = horse.x + ox;
        this.y = horse.y + 0.05;
        this.z = horse.z + oz;
        break;
      }
    }
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.fallStartY = this.y;
    if (onToast) onToast('Dismounted Horse');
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
    // 0 = North (-Z), 1 = East (+X), 2 = South (+Z), 3 = West (-X)
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    if (Math.abs(fx) >= Math.abs(fz)) return fx > 0 ? 1 : 3;
    return fz > 0 ? 2 : 0;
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

  primeTnt(bx, by, bz, fuse = 2.2) {
    if (this.world.getBlock(bx, by, bz) !== B.TNT) return false;
    this.world.setBlock(bx, by, bz, B.AIR, true);
    this.primedTnt.push({ x: bx, y: by, z: bz, fuse });
    this.audio?.playHit?.(MAT.WOOD);
    return true;
  }

  // Unified blast handler for TNT AND Creeper explosions!
  explodeAt(cx, cy, cz, radius = 3.5, maxDamage = 11, source = 'explosion') {
    this.audio?.playExplosion?.();
    this.renderer?.spawnExplosionParticles?.(cx, cy, cz);
    const ri = Math.ceil(radius) + 1;
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dz = -ri; dz <= ri; dz++) {
        for (let dx = -ri; dx <= ri; dx++) {
          const d = Math.hypot(dx, dy, dz);
          if (d <= radius + (Math.random() - 0.5) * 0.85) {
            const bx = Math.floor(cx) + dx, by = Math.floor(cy) + dy, bz = Math.floor(cz) + dz;
            if (by <= 0 || by >= CHUNK_HEIGHT - 1) continue;
            const bid = this.world.getBlock(bx, by, bz);
            if (bid !== B.AIR && bid !== B.BEDROCK && bid !== B.OBSIDIAN && bid !== B.ENCHANT_TABLE && bid !== B.CHEST) {
              if (bid === B.TNT) {
                this.world.setBlock(bx, by, bz, B.AIR, true);
                this.primedTnt.push({ x: bx, y: by, z: bz, fuse: 0.35 + Math.random() * 0.35 });
              } else {
                this.world.setBlock(bx, by, bz, B.AIR, true);
              }
            }
          }
        }
      }
    }
    // Knockback & damage player
    const distP = Math.hypot(this.x - (cx + 0.5), this.y - cy, this.z - (cz + 0.5));
    const blastRange = radius * 2.0;
    if (distP < blastRange) {
      const frac = 1 - distP / blastRange;
      this.vy += frac * 7.5;
      const kx = this.x - (cx + 0.5), kz = this.z - (cz + 0.5);
      const kl = Math.hypot(kx, kz) || 1;
      this.vx += (kx / kl) * frac * 9.0;
      this.vz += (kz / kl) * frac * 9.0;
      if (!this.creative) {
        this.takeDamage(Math.max(1, Math.round(frac * maxDamage)), source, { x: cx + 0.5, y: cy + 0.5, z: cz + 0.5 });
      }
    }
  }

  hasEffect(key) {
    return (this.effects[key] || 0) > 0;
  }

  getActiveEffects() {
    const list = [];
    for (const [key, secs] of Object.entries(this.effects)) {
      if (secs > 0 && EFFECT_META[key]) {
        list.push({ key, name: EFFECT_META[key].name, color: EFFECT_META[key].color, remaining: secs });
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
      if (this.effects[key] <= 0) delete this.effects[key];
    }
    this.isInvisible = this.hasEffect('invisibility');
    const nvTarget = this.hasEffect('night_vision') ? 1.0 : 0.0;
    this.nightVisionLevel += (nvTarget - this.nightVisionLevel) * Math.min(1, dt * 4.5);

    if (this.hasEffect('regeneration') && this.health < this.maxHealth) {
      this.potionRegenTimer += dt;
      if (this.potionRegenTimer >= 1.5) {
        this.potionRegenTimer = 0;
        this.health = Math.min(this.maxHealth, this.health + 1);
      }
    } else {
      this.potionRegenTimer = 0;
    }
  }

  // Fast 3D Amanatides-Woo DDA Voxel Raycast (exact block + hit face normal)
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
        return { x: bx, y: by, z: bz, nx, ny, nz, id, dist };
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

  // Apply damage to a mob (from melee OR player arrow!) with Looting, Pink Sheep, Creeper & XP orb drops!
  _damageMob(entity, dmg, isCrit = false, knockX = 0, knockZ = 0, lootingLvl = 0) {
    entity.hp = Math.max(0, entity.hp - dmg);
    entity.hurtTimer = 0.34;
    if (!entity.hostile) entity.fleeTimer = 4.5;

    const kl = Math.hypot(knockX, knockZ) || 1;
    entity.vx = (knockX / kl) * 7.4;
    entity.vz = (knockZ / kl) * 7.4;
    entity.vy = entity.kind === 'fish' || entity.kind === 'bird' ? 1.8 : 4.8;

    const hitY = entity.y + (entity.kind === 'fish' || entity.kind === 'bird' ? 0.0 : (entity.height || 1.1) * 0.55);
    this.renderer?.spawnHitParticles?.(entity.x, hitY, entity.z, isCrit ? [1.0, 0.85, 0.22] : [0.98, 0.24, 0.20], isCrit ? 16 : 11);
    this.audio?.playMobHurt?.(entity.hostile);

    this.hitMarkerTimer = 0.24;
    this.lastDamagePopup = { text: isCrit ? `CRIT -${dmg}` : `-${dmg}`, crit: isCrit, timer: 0.65 };
    this.lastHitEntity = entity;
    this.lastHitEntityTimer = 3.8;

    if (entity.hp <= 0) {
      if (this.ridingEntity === entity) this.dismountHorse();
      const idx = this.renderer?.entities?.indexOf(entity) ?? -1;
      if (idx >= 0) this.renderer.entities.splice(idx, 1);
      this.renderer?.spawnHitParticles?.(entity.x, hitY, entity.z, [0.96, 0.96, 1.0], 18);
      this.audio?.playMobDefeat?.();

      const bonus = () => (lootingLvl > 0 ? Math.floor(Math.random() * (lootingLvl + 1)) : 0);
      const rareBoost = 1 + lootingLvl * 0.35;
      const drops = [];
      if (entity.kind === 'sheep') {
        if (!entity.sheared) {
          drops.push([entity.woolColor === 'pink' ? B.WOOL_PINK : B.WOOL_WHITE, 1 + bonus()]);
        }
        drops.push([ITEM.RAW_MEAT, 1 + bonus()]);
      } else if (entity.kind === 'horse') {
        drops.push([ITEM.LEATHER, 1 + Math.floor(Math.random() * 2) + bonus()]);
        if (entity.saddled) drops.push([ITEM.SADDLE, 1]);
      } else if (entity.kind === 'cow' || entity.kind === 'deer') {
        drops.push([ITEM.RAW_MEAT, 2 + bonus()], [ITEM.LEATHER, 1 + (Math.random() < 0.5 * rareBoost ? 1 : 0) + bonus()]);
      } else if (entity.kind === 'pig') {
        drops.push([ITEM.RAW_MEAT, 2 + bonus()]);
      } else if (entity.kind === 'fish') {
        drops.push([ITEM.RAW_FISH, 1 + bonus()]);
      } else if (entity.kind === 'bird') {
        drops.push([ITEM.FEATHER, 1 + Math.floor(Math.random() * 2) + bonus()]);
      } else if (entity.kind === 'creeper') {
        drops.push([ITEM.GUNPOWDER, 1 + Math.floor(Math.random() * 2) + bonus()]);
      } else if (entity.kind === 'zombie') {
        drops.push([ITEM.COAL, 1 + bonus()]);
        if (Math.random() < 0.45 * rareBoost) drops.push([ITEM.RAW_IRON, 1 + Math.min(1, bonus())]);
        else drops.push([ITEM.GUNPOWDER, 1 + bonus()]);
      } else if (entity.kind === 'spider') {
        drops.push([ITEM.STRING, 2 + bonus()], [ITEM.SPIDER_EYE, 1 + bonus()]);
        if (Math.random() < 0.35 * rareBoost) drops.push([ITEM.REDSTONE, 1 + bonus()]);
      } else if (entity.kind === 'skeleton') {
        drops.push([ITEM.BONE, 2 + bonus()], [ITEM.ARROW, 1 + Math.floor(Math.random() * 3) + bonus()]);
        if (Math.random() < 0.25 * rareBoost) drops.push([ITEM.RAW_GOLD, 1]);
      } else if (entity.kind === 'witch') {
        const potPool = [ITEM.POTION_HASTE, ITEM.POTION_SPEED, ITEM.POTION_NIGHT_VISION, ITEM.POTION_INVIS, ITEM.POTION_HEAL];
        drops.push([ITEM.SWAMP_WART_ITEM, 2 + bonus()], [ITEM.GLOW_DUST, 2 + bonus()], [ITEM.GLASS_BOTTLE, 2]);
        if (Math.random() < 0.65 * rareBoost) drops.push([potPool[(Math.random() * potPool.length) | 0], 1]);
      } else if (entity.kind === 'villager') {
        drops.push([ITEM.EMERALD, 1]);
      }

      // Spawn glowing 3D XP Orbs on mob defeat!
      const xpAmt = entity.hostile ? (entity.kind === 'witch' ? 9 : 6) : 2;
      this.spawnXPOrbs(entity.x, hitY, entity.z, xpAmt);

      const dropLabels = [];
      for (const [did, cnt] of drops) {
        if (cnt <= 0) continue;
        this.inv.add(did, cnt);
        const d = getDef(did);
        if (d) dropLabels.push(`${cnt}× ${d.name}`);
      }
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        const suffix = dropLabels.length ? ` · +${dropLabels.join(', ')}` : '';
        this.onToast(`Defeated ${entity.name}${suffix} (+${xpAmt} XP)`);
      }
      if (this.targetEntity === entity) this.targetEntity = null;
    } else if (isCrit && this.onToast) {
      this.onToast(`Critical Hit! -${dmg} HP (${entity.name})`);
    }
  }

  // Strike targeted mob with weapon damage scaling, Sharpness (1..5), Looting (1..3), crits & knockback!
  attackEntity(entity) {
    if (!entity || entity.hp <= 0 || this.attackCooldown > 0) return false;
    this.attackCooldown = this.hasEffect('haste') ? 0.20 : 0.28;
    this.triggerSwing();

    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;
    let dmg = tool ? getItemEffectiveDamage(tool) : (2 * Math.max(0.1, BALANCE_CONFIG.weaponDamageMultiplier || 1.0));
    // Sharpness (1..5) on Sword or Axe increases melee damage!
    const sharpLvl = getEnchantLevel(held, 'sharpness');
    if (sharpLvl > 0 && tool && (tool.toolType === 'sword' || tool.toolType === 'axe')) {
      dmg += (0.5 * sharpLvl + 0.5) * Math.max(0.1, BALANCE_CONFIG.weaponDamageMultiplier || 1.0);
    }
    const isCrit = !this.onGround && this.vy < -0.5 && !this.inWater && !this.flying;
    if (isCrit) dmg *= 1.4;
    dmg = Math.round(dmg * 10) / 10;

    const lootingLvl = (tool && tool.toolType === 'sword') ? getEnchantLevel(held, 'looting') : 0;
    this.audio?.playAttack?.();
    this._damageMob(entity, dmg, isCrit, entity.x - this.x, entity.z - this.z, lootingLvl);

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
          // Exact 3D box collision for Iron Lantern (matches rendered mesh 0.28..0.72, 0.05..0.96, 0.28..0.72)
          // so lanterns never act as walkable ghost blocks while still leaving true headroom beneath them!
          if (bid === B.LANTERN) {
            if (pMaxX > x + 0.28 && pMinX < x + 0.72 &&
                pMaxY > y + 0.05 && pMinY < y + 0.96 &&
                pMaxZ > z + 0.28 && pMinZ < z + 0.72) {
              return true;
            }
            continue;
          }
          // Authentic slim centered stalk collision for Bamboo (0.30 x 1.0 x 0.30) — solid, never walk-through!
          if (bid === B.BAMBOO) {
            if (pMaxX > x + 0.35 && pMinX < x + 0.65 &&
                pMaxY > y && pMinY < y + 1.0 &&
                pMaxZ > z + 0.35 && pMinZ < z + 0.65) {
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

  // Physical 3D Dropped Item physics (death drops & collectibles) + magnetic auto-pickup!
  _tickDroppedItems(dt) {
    const list = this.world.droppedItems;
    if (!list || list.length === 0) return;

    let pickedCount = 0;
    let lastPickedName = '';
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      d.age = (d.age || 0) + dt;
      if (d.pickupDelay > 0) d.pickupDelay -= dt;

      // Gravity + solid voxel landing
      d.vy = Math.max(-18, (d.vy || 0) - 22.0 * dt);
      const nx = d.x + (d.vx || 0) * dt;
      const nz = d.z + (d.vz || 0) * dt;
      if (!isSolidBlock(this.world.getBlock(Math.floor(nx), Math.floor(d.y + 0.1), Math.floor(d.z)))) d.x = nx;
      else d.vx = 0;
      if (!isSolidBlock(this.world.getBlock(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(nz)))) d.z = nz;
      else d.vz = 0;

      const ny = d.y + d.vy * dt;
      const under = this.world.getBlock(Math.floor(d.x), Math.floor(ny), Math.floor(d.z));
      if (isSolidBlock(under) && d.vy <= 0) {
        const landOff = under === B.CAMPFIRE ? 0.48 : 1.02;
        if (ny <= Math.floor(ny) + landOff) {
          d.y = Math.floor(ny) + landOff;
          d.vy = 0;
          d.vx *= Math.max(0, 1 - dt * 8);
          d.vz *= Math.max(0, 1 - dt * 8);
        } else {
          d.y = Math.max(1.5, ny);
        }
      } else {
        d.y = Math.max(1.5, ny);
      }

      // Magnetic pull & auto-collect into inventory!
      if ((d.pickupDelay || 0) <= 0) {
        const dx = this.x - d.x;
        const dy = (this.y + 0.85) - d.y;
        const dz = this.z - d.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 2.8 && dist > 0.01) {
          const pull = Math.min(1, dt * 8.5);
          d.x += dx * pull;
          d.y += dy * pull;
          d.z += dz * pull;
        }
        if (dist < 1.35) {
          if (this.inv.addStack(d.item)) {
            pickedCount += d.item.count || 1;
            lastPickedName = getDef(d.item.id)?.name || 'Item';
            list.splice(i, 1);
          }
        }
      }
    }

    if (pickedCount > 0) {
      this.audio.playPickup?.() || this.audio.playPlace?.(MAT.WOOD);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        this.onToast(pickedCount > 1 ? `Collected ${pickedCount} dropped items!` : `Collected ${lastPickedName}`);
      }
      if (list.length === 0) this.world.deathPoint = null;
    }
  }

  // ---- Flying 3D Projectiles: Hold-to-Draw Bow (Both Hands), Crossbow, Skeleton Arrows & Thrown XP Bottles ----
  getActiveBowHand() {
    if (this.inv.getHeld()?.id === ITEM.BOW) return 'main';
    if (this.inv.offhand?.id === ITEM.BOW) return 'offhand';
    return null;
  }

  shouldStartBowDraw() {
    const held = this.inv.getHeld();
    if (held?.id === ITEM.BOW) return 'main';
    if (this.inv.offhand?.id === ITEM.BOW) {
      if (!held) return 'offhand';
      const hd = getDef(held.id);
      // Allow drawing off-hand bow smoothly whenever main hand does not have a dedicated RMB action (e.g. sword/pickaxe/empty)
      const mainHasRmbAction = Boolean(
        hd && (
          hd.isBlock || hd.food || hd.potionEffect || hd.plantBlock ||
          hd.special === 'shield' || hd.special === 'scanner' || hd.special === 'excavator' ||
          hd.special === 'flint_steel' || hd.special === 'xp_bottle' ||
          hd.special === 'bucket' || hd.special === 'water_bucket' || hd.special === 'lava_bucket' ||
          hd.special === 'boat' || hd.special === 'saddle' ||
          hd.toolType === 'crossbow' || hd.toolType === 'shears' || hd.toolType === 'hoe'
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
    if (drawTime < minDraw) {
      // Quick click (< 0.15s) cancels cleanly without firing or wasting an arrow!
      return false;
    }
    return this.fireBow(charge, onToast, hand);
  }

  fireBow(chargeFrac = 1.0, onToast = null, hand = null) {
    const activeHand = hand || this.getActiveBowHand();
    if (!activeHand) return false;
    const bowItem = activeHand === 'offhand' ? this.inv.offhand : this.inv.getHeld();
    if (!bowItem || bowItem.id !== ITEM.BOW) return false;
    if (!this.creative && this.inv.countOf(ITEM.ARROW) <= 0) {
      if (onToast) onToast('Out of Arrows! Craft Arrows from Flint, Stick & Feather/String');
      return false;
    }
    if (!this.creative) this.inv.remove(ITEM.ARROW, 1);

    const powerLvl = getEnchantLevel(bowItem, 'power');
    const charge = Math.max(0.15, Math.min(1.0, chargeFrac));
    // Smooth Minecraft-inspired bow power curve: power = charge * (charge + 2) / 3
    const power = (charge * (charge + 2.0)) / 3.0;
    const isCrit = charge >= 0.95;
    const baseBowDmg = getItemEffectiveDamage(ITEM.BOW);
    const critMult = isCrit ? (1.0 + (BALANCE_CONFIG.bowCritBonus ?? 0.25)) : (0.20 + 0.80 * power);
    let dmg = baseBowDmg * critMult;
    if (powerLvl > 0) dmg *= (1 + 0.25 * (powerLvl + 1));
    dmg = Math.round(dmg * 10) / 10;

    const [ox, oy, oz] = this.getEyePos();
    const [dx, dy, dz] = this.getForward();
    // Low charge: slow lobbed arc with heavy drop; Full charge: crisp fast flat trajectory!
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
      piercingLeft: 0,
      retrievable: false,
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

  fireOrLoadCrossbow(onToast = null) {
    const held = this.inv.getHeld();
    if (!held || held.id !== ITEM.CROSSBOW) return false;

    // If not loaded yet, start reloading (time reduced by Quick Charge 1..3!)
    if (!this.crossbowLoaded) {
      if (!this.creative && this.inv.countOf(ITEM.ARROW) <= 0) {
        if (onToast) onToast('Out of Arrows for Crossbow!');
        return false;
      }
      if (!this.crossbowLoading) {
        this.crossbowLoading = true;
        this.crossbowCharge = 0;
        const qc = getEnchantLevel(held, 'quick_charge');
        const dur = Math.max(0.35, 1.25 - qc * 0.25);
        this.audio?.playHit?.(MAT.WOOD);
        if (onToast) onToast(`Loading Crossbow (${dur.toFixed(2)}s${qc > 0 ? ` · Quick Charge ${qc}` : ''})...`);
      }
      return true;
    }

    // Loaded -> FIRE! Honor Multishot (3 arrows for 1 arrow!) and Piercing (lvl + 1 enemies + retrievable!)
    this.crossbowLoaded = false;
    this.crossbowCharge = 0;
    const hasMultishot = getEnchantLevel(held, 'multishot') > 0;
    const piercingLvl = getEnchantLevel(held, 'piercing');
    const [ox, oy, oz] = this.getEyePos();
    const angles = hasMultishot ? [-0.175, 0, 0.175] : [0]; // ±10° fan spread!
    const spd = 38.0;
    const cbDmg = getItemEffectiveDamage(ITEM.CROSSBOW);

    for (let ai = 0; ai < angles.length; ai++) {
      const yawA = this.yaw + angles[ai];
      const dx = Math.cos(this.pitch) * Math.sin(yawA);
      const dy = Math.sin(this.pitch);
      const dz = Math.cos(this.pitch) * Math.cos(yawA);
      this.world.projectiles.push({
        kind: 'arrow',
        owner: 'player',
        x: ox + dx * 0.55,
        y: oy + dy * 0.55 - 0.08,
        z: oz + dz * 0.55,
        vx: dx * spd,
        vy: dy * spd + 1.0,
        vz: dz * spd,
        damage: cbDmg,
        piercingLeft: piercingLvl > 0 ? (piercingLvl + 1) : 0,
        retrievable: piercingLvl > 0, // Piercing arrows can be retrieved after being fired!
        hitIds: new Set(),
        age: 0,
      });
    }

    this.triggerSwing();
    this.audio?.playAttack?.();
    if (!this.creative) {
      this._wearTool('main', hasMultishot ? 3 : 1);
    }
    if (onToast && hasMultishot) onToast('Multishot! Fired 3 arrows using 1 arrow!');
    return true;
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

  _tickProjectiles(dt) {
    const projs = this.world.projectiles;
    if (!projs || projs.length === 0) return;
    const ents = this.renderer?.entities || [];

    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      p.age += dt;
      if (p.age > 6.5) { projs.splice(i, 1); continue; }

      const grav = p.gravity ?? (p.kind === 'xp_bottle' ? 20.0 : 14.0);
      p.vy -= grav * dt;

      // Bright golden crit trail particles on full-charge arrows in flight!
      if (p.kind === 'arrow' && p.isCrit && Math.random() < Math.min(1, dt * 42)) {
        this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, [1.0, 0.92, 0.46], 1);
      }

      // Sub-step motion for reliable collision at high arrow velocity
      const steps = 3;
      const sdt = dt / steps;
      let removed = false;
      for (let s = 0; s < steps && !removed; s++) {
        p.x += p.vx * sdt;
        p.y += p.vy * sdt;
        p.z += p.vz * sdt;

        const blk = this.world.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        if (isSolidBlock(blk)) {
          if (p.kind === 'xp_bottle') {
            const xpVal = 8 + Math.floor(Math.random() * 9);
            this.spawnXPOrbs(p.x - p.vx * sdt, p.y - p.vy * sdt + 0.15, p.z - p.vz * sdt, xpVal);
            this.renderer?.spawnHitParticles?.(p.x, p.y + 0.2, p.z, [0.55, 1.0, 0.35], 16);
            this.audio?.playBreak?.(MAT.GLASS);
          } else {
            this.audio?.playHit?.(BLOCKS[blk]?.mat || MAT.WOOD);
            this.renderer?.spawnHitParticles?.(p.x, p.y, p.z, p.isCrit ? [1.0, 0.90, 0.48] : [0.85, 0.82, 0.72], p.isCrit ? 8 : 4);
            // Piercing arrows remain retrievable when they stop!
            if (p.retrievable) {
              this.world.droppedItems.push({
                x: p.x - p.vx * sdt,
                y: p.y - p.vy * sdt + 0.2,
                z: p.z - p.vz * sdt,
                vx: 0, vy: 1.5, vz: 0,
                item: { id: ITEM.ARROW, count: 1 },
                age: 0,
                pickupDelay: 0.25,
              });
            }
          }
          projs.splice(i, 1);
          removed = true;
          break;
        }

        if (p.kind === 'arrow' && p.owner === 'player') {
          for (let ei = ents.length - 1; ei >= 0; ei--) {
            const e = ents[ei];
            if (!e || e.hp <= 0 || p.hitIds.has(e)) continue;
            const h = e.height || 1.2;
            const r = (e.radius || 0.55) + 0.22;
            const ey = (e.kind === 'fish' || e.kind === 'bird') ? e.y : (e.y + h * 0.5);
            if (Math.abs(p.x - e.x) < r && Math.abs(p.z - e.z) < r && Math.abs(p.y - ey) < h * 0.65) {
              p.hitIds.add(e);
              this._damageMob(e, p.damage || 8, Boolean(p.isCrit || p.damage >= 11), p.vx, p.vz, 0);
              if (p.piercingLeft > 0) {
                p.piercingLeft--;
                if (p.piercingLeft <= 0) {
                  if (p.retrievable) {
                    this.world.droppedItems.push({
                      x: e.x, y: ey, z: e.z, vx: 0, vy: 2.0, vz: 0,
                      item: { id: ITEM.ARROW, count: 1 }, age: 0, pickupDelay: 0.25,
                    });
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
        } else if (p.kind === 'arrow' && p.owner === 'skeleton') {
          const dx = p.x - this.x;
          const dz = p.z - this.z;
          if (Math.hypot(dx, dz) < 0.55 && p.y >= this.y - 0.05 && p.y <= this.y + PLAYER_H + 0.1) {
            this.takeDamage(p.damage || 4, 'arrow', { x: p.x - p.vx * 0.2, y: p.y, z: p.z - p.vz * 0.2 });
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

    // Tick active potion effects, dropped items, XP orbs & flying projectiles
    this._tickEffects(clampedDt);
    this._tickDroppedItems(clampedDt);
    this._tickXPOrbs(clampedDt);
    this._tickProjectiles(clampedDt);

    // Tick primed TNT explosions
    this._tickTnt(clampedDt);

    // Tick Hold-to-Draw Bow charge (cancels cleanly on UI open, hand swap, slot change or out of arrows!)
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

    // Tick Crossbow reload progress (honoring Quick Charge 1..3!)
    if (this.crossbowLoading) {
      if (!heldNow || heldNow.id !== ITEM.CROSSBOW) {
        this.crossbowLoading = false;
        this.crossbowCharge = 0;
      } else {
        const qc = getEnchantLevel(heldNow, 'quick_charge');
        const reloadTime = Math.max(0.35, 1.25 - qc * 0.25);
        this.crossbowCharge += clampedDt / reloadTime;
        if (this.crossbowCharge >= 1.0) {
          this.crossbowLoading = false;
          this.crossbowCharge = 1.0;
          if (this.creative || this.inv.remove(ITEM.ARROW, 1)) {
            this.crossbowLoaded = true;
            this.audio?.playPlace?.(MAT.METAL);
            if (this.onInventoryChanged) this.onInventoryChanged();
            if (this.onToast) this.onToast('Crossbow loaded! Right-click to fire!');
          } else {
            this.crossbowLoaded = false;
            this.crossbowCharge = 0;
          }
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

    // Swing animation (boosted by Haste potion!)
    if (this.swinging) {
      const swingSpeed = this.hasEffect('haste') ? 7.2 : 5.2;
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

    // Environment checks (using actual eye position so crouch underwater works accurately!)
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
    // Holding Shift (or C / mobile Crouch) ALWAYS crouches (camera + hitbox + 3rd-person pose) regardless of Shield!
    const holdShift = Boolean(input.keys.ShiftLeft || input.keys.ShiftRight || input.shiftHeld);
    const wantCrouchRaw = !uiOpen && Boolean(holdShift || input.keys.KeyC || input.touchCrouch);

    // Pressing Shift / C while mounted dismounts the Horse cleanly!
    if (this.ridingEntity && wantCrouchRaw && this._dismountCooldown <= 0) {
      this.dismountHorse(this.onToast);
    }

    const mounted = Boolean(this.ridingEntity);
    // Prevent standing up into a low ceiling if already crouched
    let wantCrouch = !mounted && wantCrouchRaw;
    if (!mounted && !wantCrouch && this.crouching && !this.flying && this._collidesAt(this.x, this.y, this.z, PLAYER_H)) {
      wantCrouch = true;
    }
    this.crouching = wantCrouch;

    // Smoothly lower eye height & shrink avatar when crouching (independent of Shield!)
    const targetCrouchDrop = (this.crouching && !this.flying && !mounted) ? CROUCH_EYE_DROP : 0;
    this.crouchOffset += (targetCrouchDrop - this.crouchOffset) * Math.min(1, clampedDt * 15);
    if (Math.abs(this.crouchOffset - targetCrouchDrop) < 0.002) this.crouchOffset = targetCrouchDrop;

    const activeShield = this.inv.getActiveShield();
    const wantBlock = !uiOpen && Boolean(activeShield) && (wantCrouch || Boolean(input.blocking) || Boolean(input.keys.KeyQ));
    this.shieldBlocking = wantBlock;
    // Double-tap W (input.sprintActive), Ctrl, or full joystick push sprints (disabled while crouching/blocking/drawing bow/cobweb/mounted or low hunger!)
    const wantSprint = !uiOpen && !mounted && (Boolean(input.sprintActive) || Boolean(input.keys.ControlLeft) || (input.joyY > 0.86)) && moveF > 0.25 && !wantCrouch && !wantBlock && !this.bowDrawing && !inCobweb && (this.creative || this.hunger > 4);
    this.sprinting = wantSprint;
    if (!wantSprint && input.sprintActive && (moveF <= 0.1 || wantCrouch || wantBlock || this.bowDrawing || inCobweb || mounted || (!this.creative && this.hunger <= 4))) {
      input.sprintActive = false;
    }

    const speedPotionBoost = this.hasEffect('speed') ? 1.42 : 1.0;
    const bowZoomFov = this.bowDrawing ? (-9.0 * Math.pow(Math.max(0, Math.min(1, this.bowCharge)), 0.85)) : 0.0;
    const targetFovOff = (mounted && (Math.abs(moveF) > 0.1 || Math.abs(moveR) > 0.1) ? 8.0 : (this.sprinting ? 7.5 : (this.flying ? 4.0 : (this.crouching ? -2.0 : 0.0)))) + (this.hasEffect('speed') ? 5.5 : 0.0) + bowZoomFov;
    this.fovOffset += (targetFovOff - this.fovOffset) * Math.min(1, clampedDt * 10);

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
      // Stair facing vector points UP the staircase: 0=-Z, 1=+X, 2=+Z, 3=-X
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

    const baseSpeed = (mounted ? 10.8 : (this.flying ? 12.0 : (this.sprinting ? 7.6 : (this.crouching ? 2.4 : 4.9)))) * speedPotionBoost;
    let speed = this.inWater && !this.flying ? (this.boating ? 9.4 * speedPotionBoost : baseSpeed * 0.62) : baseSpeed;
    if (!this.flying && inCobweb) speed *= 0.25;
    else if (!this.flying && onSoulSand) speed *= 0.66;
    if (!this.flying && this.descendingStairs) speed *= 0.56; // Slower realistic stair descent!
    if (!this.flying && this.shieldBlocking) speed *= 0.68;
    if (!this.flying && this.bowDrawing) speed *= (BALANCE_CONFIG.bowDrawMoveSpeedMult ?? 0.55);

    const accel = inCobweb && !this.flying ? 22.0 : (this.onGround || this.flying ? 16.0 : 6.0);
    this.vx += (wishX * speed - this.vx) * Math.min(1, accel * clampedDt);
    this.vz += (wishZ * speed - this.vz) * Math.min(1, accel * clampedDt);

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
      // Sticky Cobweb vertical damping: very slow controlled descent, heavily reduced jump, resets fall damage!
      this.vy = wantJump ? 1.45 : Math.max(-0.95, this.vy - 4.2 * clampedDt);
      this.fallStartY = this.y;
    } else if (this.inWater) {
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
        if (this.sprinting && !this.creative && !mounted) this.hungerTimer += 2.6; // Sprint-jumping consumes extra hunger!
      }
    }

    // Authentic Minecraft Safe-Edge Crouching: never walk off a block edge while holding Shift!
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
    if (this.boating && !this.inWater && this.onGround) this.boating = false;

    let attemptedCactusHit = null;

    // Horizontal motion + safe-edge crouch clamp + smooth wall approach + auto-step-up (Stairs & 0.4375 Campfires!)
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
    } else if (this.onGround && !this.flying && (mounted || isStairBlock(xStepBlock)) && !this._collidesAt(nx, this.y + 1.02, this.z)) {
      this.x = nx;
      this.y = Math.floor(this.y + 0.05) + 1.001;
      this.fallStartY = this.y;
    } else {
      attemptedCactusHit = attemptedCactusHit || this._findCactusContact(nx, this.y, this.z, 0.04);
      // Slide flush to the wall so player never stops prematurely short of a surface or cactus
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
        // Compute exact landing surface height (handles 0.4375-tall Campfires cleanly without floating!)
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
              const surfTop = bid === B.CAMPFIRE ? (by + 0.4385) : (by + 1.001);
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
          // Authentic Farmland Trampling: walking/sneaking never harms farmland,
          // but repeated jumping/landing (2-3 landings) or high falls (>1.5 blocks) tramples it back to DIRT!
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

    // Keep mounted Horse locked cleanly underneath the rider with lively gallop animation!
    if (this.ridingEntity) {
      const h = this.ridingEntity;
      h.x = this.x;
      h.y = this.y;
      h.z = this.z;
      h.visualY = this.y;
      h.renderX = this.x;
      h.renderY = this.y;
      h.renderZ = this.z;
      h.yaw = this.yaw;
      h.targetYaw = this.yaw;
      h.renderYaw = this.yaw;
      h.onGround = this.onGround;
      const gSpeed = Math.hypot(this.vx, this.vz);
      h.speedSmooth = gSpeed;
      h.moving = gSpeed > 0.25;
      if (gSpeed > 0.2) h.phase += clampedDt * Math.min(18, gSpeed * 1.45);
    }

    if (this.y < 1.1) { this.y = 2.0; this.vy = 0; this.onGround = true; }

    // Pressure Plate Trap Detection (e.g. Desert Pyramid TNT Chamber & Jungle Temple Corridor!)
    const curFx = Math.floor(this.x), curFy = Math.floor(this.y + 0.08), curFz = Math.floor(this.z);
    if (this._plateCooldown <= 0 && this.world.getBlock(curFx, curFy, curFz) === B.PRESSURE_PLATE) {
      let triggeredTnt = 0;
      for (let dy = -2; dy <= 0; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (this.world.getBlock(curFx + dx, curFy + dy, curFz + dz) === B.TNT) {
              this.primeTnt(curFx + dx, curFy + dy, curFz + dz, 2.2);
              triggeredTnt++;
            }
          }
        }
      }
      if (triggeredTnt > 0) {
        this._plateCooldown = 2.5;
        this.audio?.playPlace?.(MAT.STONE);
        if (this.onToast) this.onToast(`Click! Pressure plate triggered ${triggeredTnt} TNT trap!`);
      }
    }

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if ((this.onGround || this.inWater) && horizSpeed > 0.4) {
      this.walkBob += clampedDt * (this.sprinting ? 11.5 : 8.2) * (this.hasEffect('speed') ? 1.25 : 1.0);
      this.stepDist += horizSpeed * clampedDt;
      if (this.stepDist > (this.sprinting ? 2.5 : 2.1)) {
        this.stepDist = 0;
        const under = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.15), Math.floor(this.z));
        this.audio.playStep(this.inWater ? MAT.WATER : (BLOCKS[under]?.mat || MAT.GRASS));
      }
    }

    // Survival vitals: oxygen, cactus contact damage, fire/lava, hunger & healing
    if (!this.creative) {
      // Reliable Cactus Contact Damage (checked both during collision AND with expanded contact box!)
      const cactusHit = attemptedCactusHit || this._findCactusContact(this.x, this.y, this.z, 0.14);
      if (cactusHit && this.cactusCooldown <= 0) {
        this.cactusCooldown = BALANCE_CONFIG.cactusCooldown || 0.6;
        const cx = cactusHit.x + 0.5;
        const cy = cactusHit.y + 0.5;
        const cz = cactusHit.z + 0.5;
        let kdx = this.x - cx;
        let kdz = this.z - cz;
        const klen = Math.hypot(kdx, kdz);
        if (klen < 0.05) {
          kdx = -Math.sin(this.yaw);
          kdz = -Math.cos(this.yaw);
        } else {
          kdx /= klen;
          kdz /= klen;
        }
        this.vx = kdx * 5.2;
        this.vz = kdz * 5.2;
        this.vy = Math.max(this.vy, 3.2);
        this.onGround = false;
        const cDmg = (BALANCE_CONFIG.cactusDamage || 2.0) * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0);
        this.takeDamage(cDmg, 'cactus', { x: cx, y: cy, z: cz });
      }

      if (this.headUnderwater && !this.hasEffect('water_breathing')) {
        this.oxygen = Math.max(0, this.oxygen - clampedDt * 1.1);
        if (this.oxygen <= 0) {
          this.regenTimer += clampedDt;
          if (this.regenTimer > 1.2) { this.regenTimer = 0; this.takeDamage(2, 'drown'); }
        }
      } else {
        this.oxygen = Math.min(this.maxOxygen, this.oxygen + clampedDt * 3.5);
      }

      if (feetBlock === B.LAVA) {
        this.fireDmgTimer += clampedDt;
        if (this.fireDmgTimer > 0.6) { this.fireDmgTimer = 0; this.takeDamage(4 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0), 'fire'); }
      } else if (feetBlock === B.FIRE) {
        this.fireDmgTimer += clampedDt;
        if (this.fireDmgTimer > 0.8) { this.fireDmgTimer = 0; this.takeDamage(1.5 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0), 'fire'); }
      } else {
        this.fireDmgTimer = 0;
      }

      // Authentic Lit Campfire Burn Damage: 1 DMG (0.5 heart) every 0.5s when standing on/in a lit Campfire!
      const campfireHit = this._findLitCampfireContact(this.x, this.y, this.z);
      if (campfireHit && this.campfireDmgTimer <= 0 && !this.hasEffect('fire_resistance')) {
        this.campfireDmgTimer = 0.5;
        const cfDmg = 1.0 * (BALANCE_CONFIG.hazardDamageMultiplier || 1.0);
        this.renderer?.spawnHitParticles?.(this.x, this.y + 0.35, this.z, [1.0, 0.54, 0.14], 6);
        this.takeDamage(cfDmg, 'fire', { x: campfireHit.x + 0.5, y: campfireHit.y + 0.3, z: campfireHit.z + 0.5 });
      }

      // Sprinting consumes significantly more hunger (~4.5x normal walking rate!)
      const sprintDrain = this.sprinting && horizSpeed > 2.5 ? 3.8 : (horizSpeed > 0.5 ? 0.55 : 0.25);
      this.hungerTimer += clampedDt * sprintDrain;
      if (this.hungerTimer > 18) {
        this.hungerTimer = 0;
        this.hunger = Math.max(0, this.hunger - 1);
      }
      if (this.hunger >= 14 && this.health < this.maxHealth && !this.headUnderwater) {
        this.regenTimer += clampedDt;
        if (this.regenTimer > 4.0) {
          this.regenTimer = 0;
          this.health = Math.min(this.maxHealth, this.health + 1);
        }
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

  // Exact Minecraft block-breaking time calculation (+ Efficiency 1..5 & Haste potion 1.65x boost!)
  getMiningProfile(blockId) {
    const def = BLOCKS[blockId];
    if (!def || def.hardness >= 900) return null;
    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;

    const isPreferred = Boolean(tool && tool.toolType && def.tool === tool.toolType);
    const canHarvest = !def.minTier || (isPreferred && tool.tier >= def.minTier);

    let speedMult = 1.0;
    if (tool && tool.toolType === 'sword' && blockId === B.COBWEB) {
      speedMult = 15.0;
    } else if (tool && tool.toolType === 'sword' && (def.mat === MAT.LEAVES || blockId === B.BAMBOO)) {
      speedMult = 1.5;
    } else if (isPreferred && canHarvest) {
      speedMult = tool.speed || 2.0;
    }

    // Efficiency (1..5) on Pickaxes, Axes, Shovels, and Hoes scales mining speed cleanly!
    const effLvl = getEnchantLevel(held, 'efficiency');
    if (effLvl > 0 && isPreferred && canHarvest) {
      speedMult += effLvl * effLvl + 1;
    }

    if (this.hasEffect('haste')) speedMult *= 1.65;

    if (!this.creative) {
      if (!this.onGround && !this.flying) speedMult *= 0.5;
      if (this.headUnderwater) speedMult *= 0.4;
    }

    const baseMult = canHarvest ? 1.5 : 5.0;
    const timeNeeded = this.creative
      ? 0.06
      : (def.hardness <= 0.01 ? 0.05 : Math.max(0.05, (def.hardness * baseMult) / Math.max(0.2, speedMult)));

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
      this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 3);
    }

    if (this.breakProgress >= 1.0) {
      this.breakProgress = 0;
      this.miningPos = null;
      this.miningHint = null;
      const bedMeta = isBedBlock(hit.id) ? (this.world.getMeta(hit.x, hit.y, hit.z) & 3) : 0;
      const hitMeta = this.world.getMeta(hit.x, hit.y, hit.z);
      this.audio.playBreak(def.mat);
      this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 16);
      this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true);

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

      // Synchronized 2-Block Bed breaking
      if (isBedBlock(hit.id)) {
        const dirTable = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const [bx, bz] = dirTable[bedMeta];
        const sign = hit.id === B.BED_FOOT ? 1 : -1;
        const ox = hit.x + bx * sign, oz = hit.z + bz * sign;
        if (isBedBlock(this.world.getBlock(ox, hit.y, oz))) {
          this.world.setBlock(ox, hit.y, oz, B.AIR, true);
        }
      }

      if (!this.creative) {
        const hasSilk = getEnchantLevel(held, 'silk_touch') > 0;
        const fortuneLvl = hasSilk ? 0 : getEnchantLevel(held, 'fortune');
        const isShears = tool && tool.toolType === 'shears';

        if (hit.id === B.GLASS) {
          // STRICT MINECRAFT RULE: Glass shatters (drops nothing) unless mined with Silk Touch!
          if (hasSilk) {
            this.inv.add(B.GLASS, 1);
          } else if (this.onToast) {
            this.onToast('Glass shattered! Enchant a tool with Silk Touch to harvest intact Glass.');
          }
        } else if (isLeafBlock(hit.id)) {
          // STRICT MINECRAFT RULE: Leaves only drop leaf blocks when harvested with Shears or Silk Touch!
          if (isShears || hasSilk) {
            this.inv.add(hit.id, 1);
          } else {
            const r = Math.random();
            if (hit.id === B.SAKURA_LEAVES) {
              if (r < 0.20) this.inv.add(B.CHERRY_SAPLING, 1);
            } else if (r < 0.16) {
              this.inv.add(B.SAPLING, 1);
            } else if (r < 0.24) {
              this.inv.add(ITEM.APPLE, 1);
            }
          }
        } else if (hit.id === B.GRAVEL) {
          if (hasSilk) {
            this.inv.add(B.GRAVEL, 1);
          } else {
            const flintChance = Math.min(1.0, 0.25 + fortuneLvl * 0.25);
            if (Math.random() < flintChance) {
              this.inv.add(ITEM.FLINT, 1);
              if (this.onToast) this.onToast('Found Flint from Gravel!');
            } else {
              this.inv.add(B.GRAVEL, 1);
            }
          }
        } else if (canHarvest) {
          // Silk Touch drops the exact intact block itself (Stone, Grass, Ores, Ice, Melon, Bookshelf, Glowstone, Campfire)!
          const silkBlocks = hit.id === B.STONE || hit.id === B.GRASS || hit.id === B.SNOW_GRASS ||
            hit.id === B.ICE || hit.id === B.MELON || hit.id === B.GLOWSTONE || hit.id === B.BOOKSHELF ||
            hit.id === B.CAMPFIRE || isOreBlock(hit.id);
          if (hasSilk && silkBlocks) {
            this.inv.add(hit.id, 1);
          } else {
            const dropId = def.drop;
            let dropCount = def.dropCount || 1;
            // Multi-stage farmland crops: immature (< stage 7) yields only 1 starter seed/item; mature (stage >= 7) yields full harvest + bonus!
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
                const mult = 1 + Math.floor(Math.random() * (fortuneLvl + 1));
                dropCount *= mult;
              } else if (isCropBlock(hit.id)) {
                dropCount += Math.floor(Math.random() * (fortuneLvl + 1));
              }
            }
            if (dropId && dropId !== B.AIR) {
              this.inv.add(dropId, dropCount);
            }
            // Mining ores without Silk Touch releases glowing XP Orbs!
            if (isOreBlock(hit.id)) {
              const oreXP = (hit.id === B.DIAMOND_ORE || hit.id === B.EMERALD_ORE) ? 5
                : (hit.id === B.AMETHYST_ORE || hit.id === B.LAPIS_ORE || hit.id === B.REDSTONE_ORE) ? 3
                : 2;
              this.spawnXPOrbs(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, oreXP);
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
    let soaked = 0;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy + dz * dz > 18) continue;
          if (this.world.getBlock(cx + dx, cy + dy, cz + dz) === B.WATER) {
            this.world.setBlock(cx + dx, cy + dy, cz + dz, B.AIR, true);
            soaked++;
          }
        }
      }
    }
    if (soaked > 0) {
      this.audio.playStep(MAT.WATER);
      if (onToast) onToast(`Sponge absorbed ${soaked} water blocks!`);
    }
  }

  // Right-click / 'R' action: Villager Trade, Sheep Shearing, Flint & Steel, Bow/Crossbow, XP Bottle, Enchanting Table, Beds, Hoes, Fixed Stairs, Doors & Block Placing!
  usePrimaryAction(onOpenWorkbench, onOpenFurnace, onOpenChest, onToast, onOpenBrewing = null, onOpenTrade = null, onOpenEnchant = null, onSleepNight = null) {
    if (this.placeCooldown > 0) return;
    this.placeCooldown = 0.18;

    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

    // 0a. Right-click a Villager NPC to trade, OR right-click a Woolly Sheep with Shears (non-lethal!)
    const entityTarget = this.raycastEntity(4.2, null, null, true);
    if (entityTarget && entityTarget.kind === 'villager' && onOpenTrade) {
      onOpenTrade(entityTarget);
      return;
    }
    if (entityTarget && entityTarget.kind === 'sheep' && heldDef?.toolType === 'shears') {
      if (entityTarget.sheared) {
        if (onToast) onToast('This sheep was recently sheared — wait for it to eat grass or regrow wool!');
        return;
      }
      entityTarget.sheared = true;
      entityTarget.regrowTimer = 22.0; // Quick natural regrowth + instant regrowth when eating grass!
      const woolId = entityTarget.woolColor === 'pink' ? B.WOOL_PINK : B.WOOL_WHITE;
      const qty = 1 + Math.floor(Math.random() * 3); // 1-3 wool blocks without hurting the sheep!
      this.inv.add(woolId, qty);
      if (!this.creative) this._wearTool('main', 1);
      this.triggerSwing();
      this.audio?.playPlace?.(MAT.LEAVES);
      const pCol = entityTarget.woolColor === 'pink' ? [0.96, 0.56, 0.76] : [0.95, 0.96, 0.98];
      this.renderer?.spawnHitParticles?.(entityTarget.x, entityTarget.y + 0.75, entityTarget.z, pCol, 14);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (onToast) onToast(`Sheared ${entityTarget.name} gently: +${qty}× ${BLOCKS[woolId].name}!`);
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
        if (onToast) onToast('This Horse needs a Saddle (found in rare Mineshaft chests) before you can ride it!');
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

    const hit = this.targetHit;

    // 0b. Iron Bucket / Water Bucket / Lava Bucket (Scoop Water or Lava, Pour to Flow, Mix for Obsidian/Stone!)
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
      if (onToast) onToast('Aim at a Water or Lava source block to scoop it with your Bucket.');
      return;
    }

    if (heldDef?.special === 'water_bucket' || heldDef?.special === 'lava_bucket') {
      const isLava = heldDef.special === 'lava_bucket';
      const fluidId = isLava ? B.LAVA : B.WATER;
      const oppFluid = isLava ? B.WATER : B.LAVA;
      const fHit = this.raycast(this.getBlockReach(), true);

      // Direct pour right onto the opposite fluid -> instantly forges Obsidian!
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

    // 0c. Special Tools, Ranged Weapons & Throwables!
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
    if (heldDef?.toolType === 'bow') {
      // Bows use hold-to-draw and release-to-fire (never instant click-fire!)
      return;
    }
    if (heldDef?.toolType === 'crossbow') {
      this.fireOrLoadCrossbow(onToast);
      return;
    }
    if (heldDef?.special === 'flint_steel' && hit) {
      if (hit.id === B.TNT) {
        this.primeTnt(hit.x, hit.y, hit.z, 2.2);
        if (!this.creative) this._wearTool('main', 1);
        this.triggerSwing();
        if (onToast) onToast('Flint & Steel ignited TNT! Stand back!');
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

    // 1. Check interactive block right-click first (unless crouching to place against it)
    if (hit && !this.crouching) {
      if (hit.id === B.CRAFTING_TABLE) {
        onOpenWorkbench();
        return;
      }
      if (hit.id === B.ENCHANT_TABLE && onOpenEnchant) {
        onOpenEnchant();
        return;
      }
      if (hit.id === B.FURNACE || hit.id === B.FURNACE_LIT) {
        onOpenFurnace(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if (hit.id === B.CHEST) {
        onOpenChest(`${hit.x},${hit.y},${hit.z}`);
        return;
      }
      if ((hit.id === B.BREWING_STAND || hit.id === B.CAULDRON) && onOpenBrewing) {
        onOpenBrewing(true);
        return;
      }
      if (isBedBlock(hit.id)) {
        this.respawnPoint = { x: hit.x + 0.5, y: hit.y + 0.85, z: hit.z + 0.5 };
        this.health = Math.min(this.maxHealth, this.health + 4);
        this.triggerSwing();
        this.audio?.playPlace?.(MAT.WOOD);
        const slept = onSleepNight ? onSleepNight() : false;
        if (onToast) {
          onToast(slept
            ? 'Slept soundly until dawn! Respawn point set.'
            : 'Respawn point set at your Bed! (Sleep here at night to skip to dawn)');
        }
        return;
      }
      if (isDoorBlock(hit.id)) {
        // Toggle BOTH halves of a 2-block-tall door cleanly!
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
      if (hit.id === B.REDSTONE_LAMP || hit.id === B.REDSTONE_LAMP_LIT) {
        const next = hit.id === B.REDSTONE_LAMP ? B.REDSTONE_LAMP_LIT : B.REDSTONE_LAMP;
        this.world.setBlock(hit.x, hit.y, hit.z, next, true);
        this.audio.playPlace(MAT.GLASS);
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
        const nextM = this.world.getMeta(hit.x, hit.y, hit.z) ? 0 : 1;
        this.world.setMeta(hit.x, hit.y, hit.z, nextM, true);
        this.audio?.playDoor?.();
        this.triggerSwing();
        // Check Jungle Temple lever puzzle: count active levers within 8 blocks; >=2 active opens nearby carved secret door!
        let activeLevers = 0;
        for (let dz = -7; dz <= 7; dz++) {
          for (let dx = -7; dx <= 7; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              if (this.world.getBlock(hit.x + dx, hit.y + dy, hit.z + dz) === B.LEVER &&
                  this.world.getMeta(hit.x + dx, hit.y + dy, hit.z + dz) === 1) {
                activeLevers++;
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
          } else if (onToast) {
            onToast(`Lever flipped ${nextM ? 'ON' : 'OFF'}`);
          }
        } else if (onToast) {
          onToast(`Lever flipped ${nextM ? 'ON' : 'OFF'} (${activeLevers}/2 levers active)`);
        }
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
        this.primeTnt(hit.x, hit.y, hit.z, 2.2);
        if (onToast) onToast('TNT Ignited! Stand back!');
        return;
      }
    }

    // 2a. Quick-Equip Held Armor Piece, Launch Boat, OR Equip Off-Hand Shield directly onto Player!
    if (heldDef && heldDef.special === 'boat') {
      this.boating = !this.boating;
      this.triggerSwing();
      this.audio?.playPlace?.(MAT.WOOD);
      if (onToast) onToast(this.boating ? 'Wooden Boat launched! Swift travel across water enabled.' : 'Stowed Wooden Boat.');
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
        if (onToast) onToast('Equipped Aegis Shield in Off-Hand! Hold C / Ctrl / B to block!');
      }
      return;
    }

    // 2b. Drink Brewed Potion!
    if (heldDef && heldDef.potionEffect) {
      if (this.applyPotionEffect(heldDef, onToast)) {
        if (!this.creative) {
          this.inv.consumeHeld(1);
          this.inv.add(ITEM.GLASS_BOTTLE, 1);
        }
        this.audio.playEat();
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
      }
      return;
    }

    // 2c. Plant Farmland Crops & Melon Seeds (STRICTLY requires tilled Farmland — never plant directly on Dirt/Grass!)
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
        // Plant at growth stage 0 so crops grow gradually through visual stages!
        this.world.setBlock(hit.x, hit.y + 1, hit.z, heldDef.plantBlock, true, 0);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(MAT.GRASS);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        return;
      }
    }

    // 2d. Till Soil with a Hoe (Dirt/Grass/Snow Grass -> plowed Farmland!), or Flatten Path with a Shovel!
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

    // 2e. Eat Food if holding edible item
    if (heldDef && heldDef.food > 0 && (this.hunger < this.maxHunger || this.health < this.maxHealth)) {
      this.hunger = Math.min(this.maxHunger, this.hunger + heldDef.food);
      this.health = Math.min(this.maxHealth, this.health + (heldDef.heal || 2));
      if (!this.creative) this.inv.consumeHeld(1);
      this.audio.playEat();
      this.triggerSwing();
      if (this.onInventoryChanged) this.onInventoryChanged();
      return;
    }

    // 3. Place Held Block at adjacent normal face
    if (!hit || !heldDef || !heldDef.isBlock) return;
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    if (py <= 0 || py >= CHUNK_HEIGHT - 1) return;

    // 3a. Surface-Aligned Wall Torch Placement (tilted into walls, upright on ground, never floating!)
    let placeId = held.id;
    let placeMeta = 0;
    if (held.id === B.TORCH) {
      if (hit.ny === -1) return; // never float upside-down under a ceiling
      if (hit.ny === 1) placeId = B.TORCH;
      else if (hit.nx === 1) placeId = B.TORCH_W;
      else if (hit.nx === -1) placeId = B.TORCH_E;
      else if (hit.nz === 1) placeId = B.TORCH_N;
      else if (hit.nz === -1) placeId = B.TORCH_S;
    }

    // 3b. Directional Stairs Placement — strictly locks facing orientation in chunk.meta (NEVER flips!)
    if (isStairBlock(held.id)) {
      placeMeta = this.getFacingIndex();
    }

    // 3c. True 2-Block-Long Bed Placement (Foot + Head aligned to player facing!)
    if (held.id === B.BED_FOOT) {
      const facing = this.getFacingIndex();
      const dirTable = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const [bx, bz] = dirTable[facing];
      const hx = px + bx, hz = pz + bz;
      const headCur = this.world.getBlock(hx, py, hz);
      if (headCur !== B.AIR && headCur !== B.TALL_GRASS) {
        if (onToast) onToast('Needs 2 horizontal blocks of space to place a Bed!');
        return;
      }
      if (this.world.setBlock(px, py, pz, B.BED_FOOT, true, facing)) {
        this.world.setBlock(hx, py, hz, B.BED_HEAD, true, facing);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(heldDef.mat);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
      }
      return;
    }

    // 3d. True 2-Block-Tall Door Placement!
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
      const overlapsPlayer =
        px + 1 > this.x - PLAYER_R && px < this.x + PLAYER_R &&
        py + 1 > this.y && py < this.y + PLAYER_H &&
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
      if (Math.random() < dt * 16) {
        this.renderer.spawnBlockParticles(t.x, t.y + 0.5, t.z, B.TNT, 2);
      }
      if (t.fuse <= 0) {
        this.primedTnt.splice(i, 1);
        this.explodeAt(t.x, t.y, t.z, 3.8, 12, 'explosion');
      }
    }
  }

  // Proportional damage mitigation calculator (0..50 scale: 1.5%/DEF up to 75% base DR + 1.25%/EPF Protection up to 85% total DR)
  computeDamageMitigation(rawAmount, source = 'melee', attackerStrength = null) {
    const armorPts = this.inv.getArmorPoints();
    const toughness = this.inv.getArmorToughness();
    const protEPF = this.inv.getProtectionEPF();

    let baseDR = 0;
    let protDR = 0;
    let totalDR = 0;
    let finalDmg = rawAmount;

    if (source === 'fall') {
      const ffLvl = this.inv.getFeatherFallingLevel();
      const protPerLvl = BALANCE_CONFIG.protectionPerLevel ?? 0.0125;
      totalDR = Math.min(BALANCE_CONFIG.maxTotalDR ?? 0.85, ffLvl * 0.12 + protEPF * protPerLvl);
      finalDmg = totalDR > 0 ? Math.max(0, Math.round(rawAmount * (1 - totalDR) * 2) / 2) : rawAmount;
      return { raw: rawAmount, finalDmg, baseDR: 0, protDR: totalDR, totalDR, armorPts, toughness, protEPF };
    }

    if (source !== 'drown') {
      const defPerPt = BALANCE_CONFIG.armorDefDRPerPoint ?? 0.015;
      const maxBaseDR = BALANCE_CONFIG.maxArmorDR ?? 0.75;
      const maxTotalDR = BALANCE_CONFIG.maxTotalDR ?? 0.85;
      const armorScale = Math.max(0.1, BALANCE_CONFIG.armorMitigationScale ?? 1.0);
      const protPerLvl = BALANCE_CONFIG.protectionPerLevel ?? 0.0125;

      if (armorPts > 0) {
        baseDR = Math.min(maxBaseDR, armorPts * defPerPt * armorScale);
      }
      if (protEPF > 0) {
        protDR = protEPF * protPerLvl;
      }
      totalDR = Math.min(maxTotalDR, baseDR + protDR);
      finalDmg = Math.max(0.5, Math.round(rawAmount * (1 - totalDR) * 2) / 2);
    }

    return { raw: rawAmount, finalDmg, baseDR, protDR, totalDR, armorPts, toughness, protEPF };
  }

  // Dynamic Shield Block (only when actively held & Shift-blocking) + Proportional 0-50 Armor Mitigation + Protection/Feather Falling!
  takeDamage(amount, source = 'melee', attackerPos = null, attackerStrength = null) {
    if (this.creative || BALANCE_CONFIG.godMode || amount <= 0) return;

    const rawIncoming = amount;
    const attackStrength = Math.max(1, attackerStrength ?? amount);

    // 1. Active Shield Blocking (ONLY triggers when a shield is actively held in Left/Main hand AND raised via Shift/Block!)
    const activeShield = this.shieldBlocking ? this.inv.getActiveShield() : null;
    if (activeShield && (source === 'melee' || source === 'arrow' || source === 'explosion')) {
      let frontal = true;
      if (attackerPos) {
        const dx = attackerPos.x - this.x;
        const dz = attackerPos.z - this.z;
        const dl = Math.hypot(dx, dz) || 1;
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        frontal = (dx / dl) * fx + (dz / dl) * fz > -0.25;
      }
      if (frontal) {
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
        } else if (this.onToast) this.onToast(`${sDef.name} blocked ${pctBlocked}% of the ${source === 'explosion' ? 'blast' : 'attack'}!`);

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

    if (source !== 'fall' && source !== 'drown' && mit.armorPts > 0) {
      const armorWear = Math.max(1, Math.round(attackStrength / 4));
      const broken = this.inv.damageArmor(armorWear);
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (broken.length) {
        this.audio?.playBreak?.(MAT.METAL);
        if (this.onToast) this.onToast(`Armor shattered: ${broken.join(', ')}!`);
      }
    }

    this.health = Math.max(0, Math.round((this.health - dmg) * 10) / 10);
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

    if (this.health <= 0) {
      // Drop ALL carried items, offhand & equipped armor physically onto the ground where you died!
      const deathX = this.x, deathY = this.y + 0.5, deathZ = this.z;
      const droppedStacks = this.inv.extractAllItems();
      for (let i = 0; i < droppedStacks.length; i++) {
        const ang = (i / Math.max(1, droppedStacks.length)) * Math.PI * 2 + Math.random() * 0.5;
        const spd = 1.6 + Math.random() * 2.2;
        this.world.droppedItems.push({
          x: deathX,
          y: deathY,
          z: deathZ,
          vx: Math.cos(ang) * spd,
          vy: 3.4 + Math.random() * 2.4,
          vz: Math.sin(ang) * spd,
          item: droppedStacks[i],
          age: 0,
          pickupDelay: 1.0,
        });
      }
      if (droppedStacks.length > 0) {
        this.world.deathPoint = { x: Math.round(deathX), y: Math.round(deathY), z: Math.round(deathZ) };
      }

      // Reset vitals & respawn at Bed (if set & intact) or World Origin
      this.effects = {};
      this.isInvisible = false;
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
      this.oxygen = this.maxOxygen;

      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        const where = bedValid ? 'your Bed' : 'World Origin';
        if (droppedStacks.length > 0) {
          this.onToast(`You died! ${droppedStacks.length} item stack(s) dropped at (${Math.round(deathX)}, ${Math.round(deathY)}, ${Math.round(deathZ)}) — respawned at ${where}!`);
        } else {
          this.onToast(`You died and respawned at ${where}!`);
        }
      }
    }
  }

  serialize() {
    return {
      x: this.x, y: this.y, z: this.z,
      yaw: this.yaw, pitch: this.pitch,
      health: this.health, hunger: this.hunger,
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
    this.hunger = d.hunger ?? 20;
    this.xpLevel = Math.max(0, Math.min(MAX_XP_LEVEL, d.xpLevel | 0));
    this.xpProgress = Math.max(0, d.xpProgress || 0);
    this.respawnPoint = d.respawnPoint || null;
    this.creative = Boolean(d.creative);
    this.flying = Boolean(d.flying);
    this.cameraMode = d.cameraMode != null ? (d.cameraMode % 3) : (d.thirdPerson ? 1 : 0);
    this.thirdPerson = this.cameraMode !== 0;
    this.effects = (d.effects && typeof d.effects === 'object') ? { ...d.effects } : {};
    this.isInvisible = this.hasEffect('invisibility');
  }
}
