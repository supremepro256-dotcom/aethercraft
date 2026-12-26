// ============================================================================
// AETHERCRAFT — Player Physics, DDA Voxel Raycast, Mob Combat, Ore Sonar & TNT
// ============================================================================

import { B, ITEM, BLOCKS, ITEMS, MAT, SEA_LEVEL, CHUNK_HEIGHT, getDef, isSolidBlock } from './constants.js';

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

export class Player {
  constructor(world, inventory, audio, renderer) {
    this.world = world;
    this.inv = inventory;
    this.audio = audio;
    this.renderer = renderer;

    // Spawn gently on surface near (0, 0) looking toward the Ancient Watchtower!
    const col = world.sampler.sampleColumn(0, 0);
    const spawnY = Math.max(SEA_LEVEL + 2, col.height + 2);
    this.x = 0.5;
    this.y = spawnY;
    this.z = 0.5;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 2.28;   // angled toward the watchtower & sunlit valley
    this.pitch = -0.06;

    this.onGround = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.onLadder = false;
    this.creative = false;
    this.flying = false;
    this.sprinting = false;
    this.crouching = false;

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

  // Fast 3D Amanatides-Woo DDA Voxel Raycast (exact block + hit face normal, authentic Minecraft reach!)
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

  // Solid-only occlusion raycast so Tall Grass, Flowers, Rails, Torches & Cobwebs NEVER block hitting mobs!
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

  // True 3D Ray-AABB mob hitbox check + close-range melee assist (authentic Minecraft ~3.2m melee reach!)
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

    // 1. Exact 3D Ray-AABB slab intersection against every mob bounding box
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

    // 2. Tight close-range melee swing assist (prevents glancing misses on fast-moving mobs without long-range sniping!)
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

  // Hit mob either directly under tapped/clicked screen coordinate OR under crosshair / melee arc!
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

  // Strike targeted mob with weapon damage scaling, critical hit bonus, knockback & loot drops!
  attackEntity(entity) {
    if (!entity || entity.hp <= 0 || this.attackCooldown > 0) return false;
    this.attackCooldown = 0.28;
    this.triggerSwing();

    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;
    let dmg = tool?.damage ?? 2;
    const isCrit = !this.onGround && this.vy < -0.5 && !this.inWater && !this.flying;
    if (isCrit) dmg = Math.ceil(dmg * 1.4);

    entity.hp = Math.max(0, entity.hp - dmg);
    entity.hurtTimer = 0.34;
    if (!entity.hostile) entity.fleeTimer = 4.5;

    // Knockback away from player + upward pop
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

      // Grant authentic mob loot drops!
      const drops = [];
      if (entity.kind === 'sheep') {
        drops.push([B.WOOL_WHITE, 2], [ITEM.RAW_MEAT, 1]);
      } else if (entity.kind === 'cow' || entity.kind === 'deer' || entity.kind === 'pig') {
        drops.push([ITEM.RAW_MEAT, 2]);
      } else if (entity.kind === 'fish') {
        drops.push([ITEM.RAW_FISH, 1]);
      } else if (entity.kind === 'bird') {
        drops.push([ITEM.STRING, 1]);
      } else if (entity.kind === 'zombie') {
        drops.push([ITEM.COAL, 2], [Math.random() < 0.55 ? ITEM.RAW_IRON : ITEM.GUNPOWDER, 1]);
      } else if (entity.kind === 'spider') {
        drops.push([ITEM.STRING, 2], [ITEM.REDSTONE, 2]);
      } else if (entity.kind === 'skeleton') {
        drops.push([ITEM.BONE, 2], [Math.random() < 0.4 ? ITEM.RAW_GOLD : ITEM.COAL, 1]);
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

    // Swing animation
    if (this.swinging) {
      this.swingProg += clampedDt * 5.2;
      if (this.swingProg >= 1.0) {
        this.swingProg = 0;
        this.swinging = false;
      }
    }

    // Environment checks (treat submerged kelp/seagrass as seamlessly waterlogged)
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

    // Keyboard look support (Arrow keys for accessibility / non-pointer-lock fallback)
    if (!uiOpen) {
      const keyLookSpeed = 2.1 * clampedDt;
      if (input.keys.ArrowLeft) this.yaw += keyLookSpeed;
      if (input.keys.ArrowRight) this.yaw -= keyLookSpeed;
      if (input.keys.ArrowUp) this.pitch = Math.min(1.52, this.pitch + keyLookSpeed * 0.85);
      if (input.keys.ArrowDown) this.pitch = Math.max(-1.52, this.pitch - keyLookSpeed * 0.85);
    }

    // Movement vector from WASD + smooth mobile Virtual Joystick!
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

    const targetFovOff = this.sprinting ? 7.5 : (this.flying ? 4.0 : 0.0);
    this.fovOffset += (targetFovOff - this.fovOffset) * Math.min(1, clampedDt * 10);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // Forward is (+sinY, +cosY), Right is (-cosY, +sinY) in right-handed lookAt
    let wishX = moveF * sinY - moveR * cosY;
    let wishZ = moveF * cosY + moveR * sinY;
    const wishLen = Math.hypot(wishX, wishZ);
    const mag = Math.min(1.0, wishLen);
    if (wishLen > 0) { wishX = (wishX / wishLen) * mag; wishZ = (wishZ / wishLen) * mag; }

    const baseSpeed = this.flying ? 12.0 : (this.sprinting ? 7.6 : (this.crouching ? 2.6 : 4.9));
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
      // Gravity & crisp jumping
      this.vy -= 25.0 * clampedDt;
      if (this.vy < -36) this.vy = -36;
      if (wantJump && this.onGround) {
        this.vy = 8.9;
        this.onGround = false;
      }
    }

    // Resolve X, Z, Y axes cleanly with voxel AABB collision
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
        // Landed on ground (check bouncy Slime Block!)
        const landedId = this.world.getBlock(Math.floor(this.x), Math.floor(ny), Math.floor(this.z));
        this.y = Math.floor(ny) + 1.001;
        if (landedId === B.SLIME_BLOCK && !this.crouching && Math.abs(prevVy) > 3.2) {
          this.vy = Math.max(10.6, Math.min(20.0, Math.abs(prevVy) * 0.88));
          this.onGround = false;
          this.fallStartY = this.y;
          this.audio.playBounce();
        } else {
          if (!wasGround && !this.creative && !this.inWater && landedId !== B.SLIME_BLOCK) {
            const fallDist = this.fallStartY - this.y;
            if (fallDist > 4.2) {
              const dmg = Math.floor((fallDist - 3.5) * 1.6);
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

    // Safety floor above bedrock void
    if (this.y < 1.1) { this.y = 2.0; this.vy = 0; this.onGround = true; }

    // Walk bobbing & material-accurate footstep SFX
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if ((this.onGround || this.inWater) && horizSpeed > 0.4) {
      this.walkBob += clampedDt * (this.sprinting ? 11.5 : 8.2);
      this.stepDist += horizSpeed * clampedDt;
      if (this.stepDist > (this.sprinting ? 2.5 : 2.1)) {
        this.stepDist = 0;
        const under = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.15), Math.floor(this.z));
        this.audio.playStep(this.inWater ? MAT.WATER : (BLOCKS[under]?.mat || MAT.GRASS));
      }
    }

    // Survival vitals: oxygen, hunger, natural healing & lava burn
    if (!this.creative) {
      if (this.headUnderwater) {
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

    // Raycast target block (4.5m Survival / 5.0m Creative) & living mob hitboxes (3.2m Survival melee!)
    this.targetHit = this.raycast(this.getBlockReach());
    this.targetEntity = this.raycastEntity(this.getMeleeReach(false), null, null, true);

    // Attack Mobs OR Mine Blocks (Hold Left Mouse, 'F', or Touch HIT button)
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

  // Exact Minecraft block-breaking time calculation (hardness * 1.5 / speed if harvestable, hardness * 5.0 if not)
  getMiningProfile(blockId) {
    const def = BLOCKS[blockId];
    if (!def || def.hardness >= 900) return null;
    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;

    const isPreferred = Boolean(tool && tool.toolType && def.tool === tool.toolType);
    const canHarvest = !def.minTier || (isPreferred && tool.tier >= def.minTier);

    let speedMult = 1.0;
    if (tool && tool.toolType === 'sword' && blockId === B.COBWEB) {
      speedMult = 15.0; // Authentic Minecraft: Sword slices Cobwebs 15x faster!
    } else if (tool && tool.toolType === 'sword' && (def.mat === MAT.LEAVES || blockId === B.BAMBOO)) {
      speedMult = 1.5;
    } else if (isPreferred && canHarvest) {
      speedMult = tool.speed || 2.0;
    }

    // Authentic Minecraft penalties for mining while mid-air or submerged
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

      if (!this.creative) {
        // Harvest item drops (strictly respects authentic Minecraft harvest tiers!)
        const dropId = def.drop;
        const dropCount = def.dropCount || 1;
        if (canHarvest && dropId && dropId !== B.AIR) {
          this.inv.add(dropId, dropCount);
        } else if (!canHarvest && this.onToast) {
          const tierNames = ['', 'Wooden', 'Stone', 'Iron', 'Diamond'];
          const need = tierNames[def.minTier] || 'better';
          this.onToast(`Requires a ${need} Pickaxe to harvest ${def.name}`);
        }
        // Leaves occasionally drop apples or saplings!
        if (hit.id === B.OAK_LEAVES || hit.id === B.SAKURA_LEAVES || hit.id === B.BIRCH_LEAVES) {
          const r = Math.random();
          if (r < 0.14) this.inv.add(B.SAPLING, 1);
          else if (r < 0.22) this.inv.add(ITEM.APPLE, 1);
        }
        // Digging Gravel can sift out bonus Coal, Iron, Redstone, Lapis, or Emerald!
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

  // Ore Sonar Detector: scans 22-block radius for valuable underground ore veins!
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

  // Quarry Mining Charge: excavates clean 3x3x3 mining pocket and auto-collects mined ores!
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

  // Right-click / 'R' action: Use special tools, interact with functional blocks, eat food, or place held block!
  usePrimaryAction(onOpenWorkbench, onOpenFurnace, onOpenChest, onToast) {
    if (this.placeCooldown > 0) return;
    this.placeCooldown = 0.18;

    const hit = this.targetHit;
    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

    // 0. Special Ore-Finding & Mining Tools!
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
      if (hit.id === B.DOOR_CLOSED || hit.id === B.DOOR_OPEN) {
        this.world.setBlock(hit.x, hit.y, hit.z, hit.id === B.DOOR_CLOSED ? B.DOOR_OPEN : B.DOOR_CLOSED, true);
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

    // 2. Eat Food if holding edible item
    if (heldDef && heldDef.food > 0 && (this.hunger < this.maxHunger || this.health < this.maxHealth)) {
      this.hunger = Math.min(this.maxHunger, this.hunger + heldDef.food);
      this.health = Math.min(this.maxHealth, this.health + (heldDef.heal || 2));
      if (!this.creative) this.inv.consumeHeld(1);
      this.audio.playEat();
      this.triggerSwing();
      return;
    }

    // 3. Place Held Block at adjacent normal face
    if (!hit || !heldDef || !heldDef.isBlock) return;
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    if (py <= 0 || py >= CHUNK_HEIGHT - 1) return;

    // Prevent suffocating inside solid block we just placed
    if (heldDef.solid) {
      const overlapsPlayer =
        px + 1 > this.x - PLAYER_R && px < this.x + PLAYER_R &&
        py + 1 > this.y && py < this.y + PLAYER_H &&
        pz + 1 > this.z - PLAYER_R && pz < this.z + PLAYER_R;
      if (overlapsPlayer) return;
    }

    if (this.world.setBlock(px, py, pz, held.id, true)) {
      if (!this.creative) this.inv.consumeHeld(1);
      this.audio.playPlace(heldDef.mat);
      this.triggerSwing();
      if (held.id === B.SPONGE) this._soakWater(px, py, pz, onToast);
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
        // Knockback player if close
        const distP = Math.hypot(this.x - (t.x + 0.5), this.y - t.y, this.z - (t.z + 0.5));
        if (distP < 7.0) {
          this.vy += (7 - distP) * 1.4;
          if (!this.creative) this.takeDamage(Math.floor((7 - distP) * 1.5));
        }
      }
    }
  }

  takeDamage(amount) {
    if (this.creative || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.renderer.damageFlash = 0.85;
    this.audio.playHurt();
    if (this.health <= 0) {
      // Gentle respawn at world origin with full vitals (keep inventory so fun never breaks!)
      const col = this.world.sampler.sampleColumn(0, 0);
      this.teleportTo(0, Math.max(SEA_LEVEL + 2, col.height + 2), 0);
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.oxygen = this.maxOxygen;
    }
  }

  serialize() {
    return {
      x: this.x, y: this.y, z: this.z,
      yaw: this.yaw, pitch: this.pitch,
      health: this.health, hunger: this.hunger,
      creative: this.creative, flying: this.flying,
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
  }
}
