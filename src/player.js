// ============================================================================
// AETHERCRAFT — Player Physics, Raycast, Combat, Death Drops, Armor & Potions
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, MAT, SEA_LEVEL, CHUNK_HEIGHT,
  getDef, isSolidBlock, isDoorBlock,
} from './constants.js';

const EYE_HEIGHT = 1.62;
const PLAYER_H = 1.80;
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
    this.creative = false;
    this.flying = false;
    this.sprinting = false;
    this.crouching = false;
    this.thirdPerson = false;

    // Survival stats
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;
    this.maxHunger = 20;
    this.oxygen = 10;
    this.maxOxygen = 10;
    this.fallStartY = spawnY;
    this.hungerTimer = 0;
    this.regenTimer = 0;
    this.potionRegenTimer = 0;

    // Active Potion Effects (effectKey -> remaining seconds)
    this.effects = {};
    this.nightVisionLevel = 0;
    this.isInvisible = false;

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

    // Active primed TNT queue
    this.primedTnt = [];
  }

  // Authentic Minecraft reach distances (4.5m Survival / 5.0m Creative blocks; 3.2m Survival melee)
  getBlockReach() {
    return this.creative ? 5.0 : 4.5;
  }

  getMeleeReach(isTouchTap = false) {
    return this.creative ? 4.5 : (isTouchTap ? 3.5 : 3.2);
  }

  getEyePos() {
    return [this.x, this.y + EYE_HEIGHT, this.z];
  }

  getForward() {
    return [
      Math.cos(this.pitch) * Math.sin(this.yaw),
      Math.sin(this.pitch),
      Math.cos(this.pitch) * Math.cos(this.yaw),
    ];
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
  raycast(maxDist = this.getBlockReach()) {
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
      if (id !== B.AIR && id !== B.WATER && id !== B.LAVA) {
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
      if (id !== B.AIR && id !== B.OAK_FENCE && id !== B.IRON_BARS && BLOCKS[id]?.solid) {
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
      if (!e || e.hp <= 0) continue;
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

  // Strike targeted mob with weapon damage scaling, crits, knockback & loot drops!
  attackEntity(entity) {
    if (!entity || entity.hp <= 0 || this.attackCooldown > 0) return false;
    this.attackCooldown = this.hasEffect('haste') ? 0.20 : 0.28;
    this.triggerSwing();

    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;
    let dmg = tool?.damage ?? 2;
    const isCrit = !this.onGround && this.vy < -0.5 && !this.inWater && !this.flying;
    if (isCrit) dmg = Math.ceil(dmg * 1.4);

    entity.hp = Math.max(0, entity.hp - dmg);
    entity.hurtTimer = 0.34;
    if (!entity.hostile) entity.fleeTimer = 4.5;

    const kx = entity.x - this.x;
    const kz = entity.z - this.z;
    const kl = Math.hypot(kx, kz) || 1;
    entity.vx = (kx / kl) * 7.4;
    entity.vz = (kz / kl) * 7.4;
    entity.vy = entity.kind === 'fish' || entity.kind === 'bird' ? 1.8 : 4.8;

    const hitY = entity.y + (entity.kind === 'fish' || entity.kind === 'bird' ? 0.0 : (entity.height || 1.1) * 0.55);
    this.renderer.spawnHitParticles(entity.x, hitY, entity.z, isCrit ? [1.0, 0.85, 0.22] : [0.98, 0.24, 0.20], isCrit ? 16 : 11);
    this.audio.playAttack();
    this.audio.playMobHurt(entity.hostile);

    this.hitMarkerTimer = 0.24;
    this.lastDamagePopup = { text: isCrit ? `CRIT -${dmg}` : `-${dmg}`, crit: isCrit, timer: 0.65 };
    this.lastHitEntity = entity;
    this.lastHitEntityTimer = 3.8;

    if (!this.creative && tool && tool.maxDurability) {
      this.inv.damageHeldTool(1);
      if (this.onInventoryChanged) this.onInventoryChanged();
    }

    if (entity.hp <= 0) {
      const idx = this.renderer.entities.indexOf(entity);
      if (idx >= 0) this.renderer.entities.splice(idx, 1);
      this.renderer.spawnHitParticles(entity.x, hitY, entity.z, [0.96, 0.96, 1.0], 18);
      this.audio.playMobDefeat();

      const drops = [];
      if (entity.kind === 'sheep') {
        drops.push([B.WOOL_WHITE, 2], [ITEM.RAW_MEAT, 1]);
      } else if (entity.kind === 'cow' || entity.kind === 'deer') {
        drops.push([ITEM.RAW_MEAT, 2], [ITEM.LEATHER, 1 + (Math.random() < 0.5 ? 1 : 0)]);
      } else if (entity.kind === 'pig') {
        drops.push([ITEM.RAW_MEAT, 2]);
      } else if (entity.kind === 'fish') {
        drops.push([ITEM.RAW_FISH, 1]);
      } else if (entity.kind === 'bird') {
        drops.push([ITEM.STRING, 1]);
      } else if (entity.kind === 'zombie') {
        drops.push([ITEM.COAL, 2], [Math.random() < 0.55 ? ITEM.RAW_IRON : ITEM.GUNPOWDER, 1]);
      } else if (entity.kind === 'spider') {
        drops.push([ITEM.STRING, 2], [ITEM.SPIDER_EYE, 1], [ITEM.REDSTONE, 1]);
      } else if (entity.kind === 'skeleton') {
        drops.push([ITEM.BONE, 2], [Math.random() < 0.4 ? ITEM.RAW_GOLD : ITEM.COAL, 1]);
      } else if (entity.kind === 'witch') {
        const potPool = [ITEM.POTION_HASTE, ITEM.POTION_SPEED, ITEM.POTION_NIGHT_VISION, ITEM.POTION_INVIS, ITEM.POTION_HEAL];
        drops.push([ITEM.SWAMP_WART_ITEM, 2], [ITEM.GLOW_DUST, 2], [ITEM.GLASS_BOTTLE, 2]);
        if (Math.random() < 0.65) drops.push([potPool[(Math.random() * potPool.length) | 0], 1]);
      } else if (entity.kind === 'villager') {
        drops.push([ITEM.EMERALD, 1]);
      }

      const dropLabels = [];
      for (const [did, cnt] of drops) {
        this.inv.add(did, cnt);
        const d = getDef(did);
        if (d) dropLabels.push(`${cnt}× ${d.name}`);
      }
      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        const suffix = dropLabels.length ? ` · +${dropLabels.join(', ')}` : '';
        this.onToast(`Defeated ${entity.name}${suffix}`);
      }
      if (this.targetEntity === entity) this.targetEntity = null;
    } else if (isCrit && this.onToast) {
      this.onToast(`Critical Hit! -${dmg} HP (${entity.name})`);
    }
    return true;
  }

  _collidesAt(px, py, pz) {
    const minX = Math.floor(px - PLAYER_R);
    const maxX = Math.floor(px + PLAYER_R);
    const minY = Math.floor(py);
    const maxY = Math.floor(py + PLAYER_H - 0.02);
    const minZ = Math.floor(pz - PLAYER_R);
    const maxZ = Math.floor(pz + PLAYER_R);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isSolidBlock(this.world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  triggerSwing() {
    this.swinging = true;
    this.swingProg = 0.01;
  }

  teleportTo(wx, wy, wz) {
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
        d.y = Math.floor(ny) + 1.02;
        d.vy = 0;
        d.vx *= Math.max(0, 1 - dt * 8);
        d.vz *= Math.max(0, 1 - dt * 8);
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

    // Tick active potion effects & physical dropped items
    this._tickEffects(clampedDt);
    this._tickDroppedItems(clampedDt);

    // Tick primed TNT explosions
    this._tickTnt(clampedDt);

    // Tick saplings growth
    for (const [k, timer] of this.world.saplings) {
      if (timer - clampedDt <= 0) {
        this.world.saplings.delete(k);
        const [sx, sy, sz] = k.split(',').map(Number);
        if (this.world.getBlock(sx, sy, sz) === B.SAPLING) {
          this.world.growSapling(sx, sy, sz);
        }
      } else {
        this.world.saplings.set(k, timer - clampedDt);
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

    // Environment checks
    const fy = Math.floor(this.y + 0.1);
    const hy = Math.floor(this.y + EYE_HEIGHT);
    const feetBlock = this.world.getBlock(Math.floor(this.x), fy, Math.floor(this.z));
    const headBlock = this.world.getBlock(Math.floor(this.x), hy, Math.floor(this.z));
    const underBlock = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.12), Math.floor(this.z));
    const isWet = (id, y) => id === B.WATER || (y <= SEA_LEVEL && (id === B.TALL_GRASS || id === B.BAMBOO));
    this.inWater = isWet(feetBlock, fy) || isWet(headBlock, hy);
    this.headUnderwater = isWet(headBlock, hy);
    this.onLadder = BLOCKS[feetBlock]?.climbable || BLOCKS[headBlock]?.climbable;
    const inCobweb = feetBlock === B.COBWEB || headBlock === B.COBWEB;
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
    const wantCrouch = !uiOpen && (input.keys.KeyC || input.keys.ControlLeft || input.touchCrouch);
    const wantSprint = !uiOpen && (input.keys.ShiftLeft || (input.joyY > 0.86)) && moveF > 0.25 && !wantCrouch && !inCobweb && (this.creative || this.hunger > 4);
    this.sprinting = wantSprint;
    this.crouching = wantCrouch;

    const speedPotionBoost = this.hasEffect('speed') ? 1.42 : 1.0;
    const targetFovOff = (this.sprinting ? 7.5 : (this.flying ? 4.0 : 0.0)) + (this.hasEffect('speed') ? 5.5 : 0.0);
    this.fovOffset += (targetFovOff - this.fovOffset) * Math.min(1, clampedDt * 10);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    let wishX = moveF * sinY - moveR * cosY;
    let wishZ = moveF * cosY + moveR * sinY;
    const wishLen = Math.hypot(wishX, wishZ);
    const mag = Math.min(1.0, wishLen);
    if (wishLen > 0) { wishX = (wishX / wishLen) * mag; wishZ = (wishZ / wishLen) * mag; }

    const baseSpeed = (this.flying ? 12.0 : (this.sprinting ? 7.6 : (this.crouching ? 2.6 : 4.9))) * speedPotionBoost;
    let speed = this.inWater && !this.flying ? baseSpeed * 0.62 : baseSpeed;
    if (!this.flying && inCobweb) speed *= 0.34;
    else if (!this.flying && onSoulSand) speed *= 0.66;

    const accel = this.onGround || this.flying ? 16.0 : 6.0;
    this.vx += (wishX * speed - this.vx) * Math.min(1, accel * clampedDt);
    this.vz += (wishZ * speed - this.vz) * Math.min(1, accel * clampedDt);

    if (this.flying) {
      let wy = 0;
      if (wantJump) wy += 1;
      if (!uiOpen && (input.keys.ShiftLeft || wantCrouch)) wy -= 1;
      this.vy += (wy * 9.5 - this.vy) * Math.min(1, 12 * clampedDt);
      this.fallStartY = this.y;
    } else if (this.onLadder) {
      this.vy = (wantJump || moveF > 0.35) ? 4.5 : (!uiOpen && (input.keys.ShiftLeft || wantCrouch) ? -3.5 : -0.6);
      this.fallStartY = this.y;
    } else if (inCobweb) {
      this.vy = wantJump ? 2.0 : Math.max(-1.6, this.vy - 8.0 * clampedDt);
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
        this.vy = this.hasEffect('jump') ? 11.6 : 8.9;
        this.onGround = false;
      }
    }

    const nx = this.x + this.vx * clampedDt;
    if (!this._collidesAt(nx, this.y, this.z)) {
      this.x = nx;
    } else {
      this.vx = 0;
    }

    const nz = this.z + this.vz * clampedDt;
    if (!this._collidesAt(this.x, this.y, nz)) {
      this.z = nz;
    } else {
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
        const landedId = this.world.getBlock(Math.floor(this.x), Math.floor(ny), Math.floor(this.z));
        this.y = Math.floor(ny) + 1.001;
        if (landedId === B.SLIME_BLOCK && !this.crouching && Math.abs(prevVy) > 3.2) {
          this.vy = Math.max(10.6, Math.min(20.0, Math.abs(prevVy) * 0.88));
          this.onGround = false;
          this.fallStartY = this.y;
          this.audio.playBounce();
        } else {
          if (!wasGround && !this.creative && !this.inWater && landedId !== B.SLIME_BLOCK) {
            const safeDrop = this.hasEffect('jump') ? 7.2 : 4.2;
            const fallDist = this.fallStartY - this.y;
            if (fallDist > safeDrop) {
              const dmg = Math.floor((fallDist - (safeDrop - 0.7)) * 1.6);
              this.takeDamage(dmg);
            } else if (fallDist > 1.2) {
              this.audio.playStep(BLOCKS[landedId]?.mat || MAT.GRASS);
            }
          }
          this.onGround = true;
          this.fallStartY = this.y;
          this.vy = 0;
        }
      } else {
        this.vy = 0;
      }
    }

    if (this.y < 1.1) { this.y = 2.0; this.vy = 0; this.onGround = true; }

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

    // Survival vitals: oxygen (protected by Water Breathing!), hunger, healing & lava
    if (!this.creative) {
      if (this.headUnderwater && !this.hasEffect('water_breathing')) {
        this.oxygen = Math.max(0, this.oxygen - clampedDt * 1.1);
        if (this.oxygen <= 0) {
          this.regenTimer += clampedDt;
          if (this.regenTimer > 1.2) { this.regenTimer = 0; this.takeDamage(2); }
        }
      } else {
        this.oxygen = Math.min(this.maxOxygen, this.oxygen + clampedDt * 3.5);
      }

      if (feetBlock === B.LAVA) {
        this.regenTimer += clampedDt;
        if (this.regenTimer > 0.6) { this.regenTimer = 0; this.takeDamage(4); }
      }

      this.hungerTimer += clampedDt * (this.sprinting ? 2.2 : 0.45);
      if (this.hungerTimer > 22) {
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

  // Exact Minecraft block-breaking time calculation (+ Haste potion 1.65x boost!)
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
    const { def, tool, canHarvest, timeNeeded } = profile;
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
      this.audio.playBreak(def.mat);
      this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 16);
      this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true);

      // Synchronized 2-Block Door breaking (breaking bottom clears top, breaking top clears bottom!)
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
        const dropId = def.drop;
        const dropCount = def.dropCount || 1;
        if (canHarvest && dropId && dropId !== B.AIR) {
          this.inv.add(dropId, dropCount);
        } else if (!canHarvest && this.onToast) {
          const tierNames = ['', 'Wooden', 'Stone', 'Iron', 'Diamond'];
          const need = tierNames[def.minTier] || 'better';
          this.onToast(`Requires a ${need} Pickaxe to harvest ${def.name}`);
        }
        if (hit.id === B.OAK_LEAVES || hit.id === B.SAKURA_LEAVES || hit.id === B.BIRCH_LEAVES || hit.id === B.SWAMP_LEAVES) {
          const r = Math.random();
          if (r < 0.14) this.inv.add(B.SAPLING, 1);
          else if (r < 0.22) this.inv.add(ITEM.APPLE, 1);
        }
        if (hit.id === B.GRAVEL) {
          const r = Math.random();
          if (r < 0.36) {
            const bonus = r < 0.13 ? ITEM.COAL : r < 0.23 ? ITEM.RAW_IRON : r < 0.30 ? ITEM.REDSTONE : r < 0.34 ? ITEM.LAPIS : ITEM.EMERALD;
            this.inv.add(bonus, 1);
            if (this.onToast) this.onToast(`Sifted ${getDef(bonus)?.name} from Gravel!`);
          }
        }
        if (tool && tool.maxDurability) {
          this.inv.damageHeldTool(1);
        }
        if (this.onInventoryChanged) this.onInventoryChanged();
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
      this.inv.damageHeldTool(1);
      if (this.onInventoryChanged) this.onInventoryChanged();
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

  // Right-click / 'R' action: Villager Trade, Brewing Stand, 2-Block Doors, Wall Torches, Armor Equip, Potions, Crops & Block Placing!
  usePrimaryAction(onOpenWorkbench, onOpenFurnace, onOpenChest, onToast, onOpenBrewing = null, onOpenTrade = null) {
    if (this.placeCooldown > 0) return;
    this.placeCooldown = 0.18;

    // 0a. Right-click a Villager NPC to open Village Trading!
    const tradeTarget = this.raycastEntity(4.2, null, null, true);
    if (tradeTarget && tradeTarget.kind === 'villager' && onOpenTrade) {
      onOpenTrade(tradeTarget);
      return;
    }

    const hit = this.targetHit;
    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

    // 0b. Special Ore-Finding & Mining Tools!
    if (heldDef?.special === 'scanner') {
      this._runOreSonar(onToast);
      return;
    }
    if (heldDef?.special === 'excavator') {
      this._detonateQuarryCharge(hit, onToast);
      return;
    }

    // 1. Check interactive block right-click first (unless crouching to place against it)
    if (hit && !this.crouching) {
      if (hit.id === B.CRAFTING_TABLE) {
        onOpenWorkbench();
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
      if (hit.id === B.TNT) {
        this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true);
        this.primedTnt.push({ x: hit.x, y: hit.y, z: hit.z, fuse: 2.2 });
        this.audio.playHit(MAT.WOOD);
        if (onToast) onToast('TNT Ignited! Stand back!');
        return;
      }
    }

    // 2a. Quick-Equip Held Armor Piece directly onto Player!
    if (heldDef && heldDef.armorSlot) {
      if (this.inv.equipArmorFromSlot(this.inv.selected)) {
        this.audio.playPlace(MAT.METAL);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        if (onToast) onToast(`Equipped ${heldDef.name} (Armor: ${this.inv.getArmorPoints()}/20)`);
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

    // 2c. Plant Village Crops (Wheat, Carrots, Potatoes, Beetroot, Rice) on Farmland / Mud / Soil!
    if (heldDef && heldDef.plantBlock && hit && hit.ny === 1) {
      const soilOk = hit.id === B.FARMLAND || hit.id === B.DIRT || hit.id === B.GRASS || hit.id === B.MUD;
      if (soilOk && this.world.getBlock(hit.x, hit.y + 1, hit.z) === B.AIR) {
        if (heldDef.plantBlock === B.CROP_RICE) {
          if (hit.id !== B.MUD && hit.id !== B.FARMLAND) this.world.setBlock(hit.x, hit.y, hit.z, B.MUD, true);
        } else if (hit.id !== B.FARMLAND) {
          this.world.setBlock(hit.x, hit.y, hit.z, B.FARMLAND, true);
        }
        this.world.setBlock(hit.x, hit.y + 1, hit.z, heldDef.plantBlock, true);
        if (!this.creative) this.inv.consumeHeld(1);
        this.audio.playPlace(MAT.GRASS);
        this.triggerSwing();
        if (this.onInventoryChanged) this.onInventoryChanged();
        return;
      }
    }

    // 2d. Till Dirt/Grass into Farmland or Dirt Path with a Shovel!
    if (heldDef && heldDef.toolType === 'shovel' && hit && hit.ny === 1 && (hit.id === B.DIRT || hit.id === B.GRASS)) {
      const nextSoil = this.crouching ? B.PATH_BLOCK : B.FARMLAND;
      this.world.setBlock(hit.x, hit.y, hit.z, nextSoil, true);
      if (!this.creative) this.inv.damageHeldTool(1);
      this.audio.playPlace(MAT.DIRT);
      this.triggerSwing();
      if (this.onInventoryChanged) this.onInventoryChanged();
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
    if (held.id === B.TORCH) {
      if (hit.ny === -1) return; // never float upside-down under a ceiling
      if (hit.ny === 1) placeId = B.TORCH;
      else if (hit.nx === 1) placeId = B.TORCH_W;
      else if (hit.nx === -1) placeId = B.TORCH_E;
      else if (hit.nz === 1) placeId = B.TORCH_N;
      else if (hit.nz === -1) placeId = B.TORCH_S;
    }

    // 3b. True 2-Block-Tall Door Placement!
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

    if (this.world.setBlock(px, py, pz, placeId, true)) {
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
        this.audio.playExplosion();
        this.renderer.spawnExplosionParticles(t.x, t.y, t.z);
        const R = 3.8;
        for (let dy = -4; dy <= 4; dy++) {
          for (let dz = -4; dz <= 4; dz++) {
            for (let dx = -4; dx <= 4; dx++) {
              const d = Math.hypot(dx, dy, dz);
              if (d <= R + (Math.random() - 0.5) * 0.9) {
                const bx = t.x + dx, by = t.y + dy, bz = t.z + dz;
                const bid = this.world.getBlock(bx, by, bz);
                if (bid !== B.AIR && bid !== B.BEDROCK && bid !== B.OBSIDIAN) {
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
        const distP = Math.hypot(this.x - (t.x + 0.5), this.y - t.y, this.z - (t.z + 0.5));
        if (distP < 7.0) {
          this.vy += (7 - distP) * 1.4;
          if (!this.creative) this.takeDamage(Math.floor((7 - distP) * 1.5));
        }
      }
    }
  }

  // Authentic Minecraft Armor Mitigation + Survival Death Item Drops!
  takeDamage(amount) {
    if (this.creative || amount <= 0) return;

    // Apply equipped armor protection (4% per defense point, up to 80% with full Diamond Armor!)
    const armorPts = this.inv.getArmorPoints();
    const reduced = armorPts > 0
      ? Math.max(1, Math.round(amount * (1 - Math.min(0.80, armorPts * 0.04))))
      : amount;

    if (armorPts > 0) {
      const broken = this.inv.damageArmor(Math.max(1, Math.floor(amount / 2)));
      if (broken.length && this.onToast) {
        this.onToast(`Armor shattered: ${broken.join(', ')}!`);
      }
    }

    this.health = Math.max(0, this.health - reduced);
    this.renderer.damageFlash = 0.85;
    this.audio.playHurt();

    if (this.health <= 0) {
      // Drop ALL carried items & equipped armor physically onto the ground where you died!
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

      // Reset vitals & active effects and respawn at origin
      this.effects = {};
      this.isInvisible = false;
      const col = this.world.sampler.sampleColumn(0, 0);
      this.teleportTo(0, Math.max(SEA_LEVEL + 2, col.height + 2), 0);
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.oxygen = this.maxOxygen;

      if (this.onInventoryChanged) this.onInventoryChanged();
      if (this.onToast) {
        if (droppedStacks.length > 0) {
          this.onToast(`You died! ${droppedStacks.length} item stack(s) dropped at (${Math.round(deathX)}, ${Math.round(deathY)}, ${Math.round(deathZ)}) — return to recover!`);
        } else {
          this.onToast('You died and respawned at World Origin!');
        }
      }
    }
  }

  serialize() {
    return {
      x: this.x, y: this.y, z: this.z,
      yaw: this.yaw, pitch: this.pitch,
      health: this.health, hunger: this.hunger,
      creative: this.creative, flying: this.flying,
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
    this.creative = Boolean(d.creative);
    this.flying = Boolean(d.flying);
    this.thirdPerson = Boolean(d.thirdPerson);
    this.effects = (d.effects && typeof d.effects === 'object') ? { ...d.effects } : {};
    this.isInvisible = this.hasEffect('invisibility');
  }
}
