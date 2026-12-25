// ============================================================================
// AETHERCRAFT — Player Physics, DDA Voxel Raycast, Building, Breaking & TNT
// ============================================================================

import { B, BLOCKS, ITEMS, MAT, SEA_LEVEL, CHUNK_HEIGHT, getDef, isSolidBlock } from './constants.js';

const EYE_HEIGHT = 1.62;
const PLAYER_H = 1.80;
const PLAYER_R = 0.30;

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

    // Mining & animation state
    this.targetHit = null;
    this.miningPos = null;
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

  // Fast 3D Amanatides-Woo DDA Voxel Raycast (exact block + hit face normal!)
  raycast(maxDist = 6.2) {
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
    const isWet = (id, y) => id === B.WATER || (y <= SEA_LEVEL && (id === B.TALL_GRASS || id === B.BAMBOO));
    this.inWater = isWet(feetBlock, fy) || isWet(headBlock, hy);
    this.headUnderwater = isWet(headBlock, hy);
    this.onLadder = BLOCKS[feetBlock]?.climbable || BLOCKS[headBlock]?.climbable;

    // Keyboard look support (Arrow keys for accessibility / non-pointer-lock fallback)
    if (!uiOpen) {
      const keyLookSpeed = 2.1 * clampedDt;
      if (input.keys.ArrowLeft) this.yaw += keyLookSpeed;
      if (input.keys.ArrowRight) this.yaw -= keyLookSpeed;
      if (input.keys.ArrowUp) this.pitch = Math.min(1.52, this.pitch + keyLookSpeed * 0.85);
      if (input.keys.ArrowDown) this.pitch = Math.max(-1.52, this.pitch - keyLookSpeed * 0.85);
    }

    // Movement vector from WASD
    let moveF = 0, moveR = 0;
    if (!uiOpen) {
      if (input.keys.KeyW) moveF += 1;
      if (input.keys.KeyS) moveF -= 1;
      if (input.keys.KeyD) moveR += 1;
      if (input.keys.KeyA) moveR -= 1;
    }

    this.sprinting = !uiOpen && input.keys.ShiftLeft && moveF > 0 && !this.crouching && (this.creative || this.hunger > 4);
    this.crouching = !uiOpen && (input.keys.KeyC || input.keys.ControlLeft);

    const targetFovOff = this.sprinting ? 7.5 : (this.flying ? 4.0 : 0.0);
    this.fovOffset += (targetFovOff - this.fovOffset) * Math.min(1, clampedDt * 10);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // Forward is (+sinY, +cosY), Right is (-cosY, +sinY) in right-handed lookAt
    let wishX = moveF * sinY - moveR * cosY;
    let wishZ = moveF * cosY + moveR * sinY;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0) { wishX /= wishLen; wishZ /= wishLen; }

    const baseSpeed = this.flying ? 12.0 : (this.sprinting ? 7.6 : (this.crouching ? 2.6 : 4.9));
    const speed = this.inWater && !this.flying ? baseSpeed * 0.62 : baseSpeed;

    const accel = this.onGround || this.flying ? 16.0 : 6.0;
    this.vx += (wishX * speed - this.vx) * Math.min(1, accel * clampedDt);
    this.vz += (wishZ * speed - this.vz) * Math.min(1, accel * clampedDt);

    if (this.flying) {
      let wy = 0;
      if (!uiOpen && input.keys.Space) wy += 1;
      if (!uiOpen && (input.keys.ShiftLeft || input.keys.KeyC)) wy -= 1;
      this.vy += (wy * 9.5 - this.vy) * Math.min(1, 12 * clampedDt);
      this.fallStartY = this.y;
    } else if (this.onLadder) {
      this.vy = (!uiOpen && (input.keys.Space || input.keys.KeyW)) ? 4.5 : (!uiOpen && input.keys.ShiftLeft ? -3.5 : -0.6);
      this.fallStartY = this.y;
    } else if (this.inWater) {
      this.vy -= 8.0 * clampedDt;
      if (!uiOpen && input.keys.Space) this.vy = Math.min(4.6, this.vy + 22.0 * clampedDt);
      this.vy = Math.max(-4.5, Math.min(4.8, this.vy));
      this.fallStartY = this.y;
    } else {
      // Gravity & crisp jumping
      this.vy -= 25.0 * clampedDt;
      if (this.vy < -36) this.vy = -36;
      if (!uiOpen && input.keys.Space && this.onGround) {
        this.vy = 8.9;
        this.onGround = false;
      }
    }

    // Resolve X, Z, Y axes cleanly with voxel AABB collision
    const nx = this.x + this.vx * clampedDt;
    if (!this._collidesAt(nx, this.y, this.z)) {
      this.x = nx;
    } else if (this.onGround && !this.crouching && !this._collidesAt(nx, this.y + 0.55, this.z) && !this._collidesAt(nx, this.y + 1.05, this.z)) {
      // Optional smooth auto-step only for low obstacles; keep crisp Minecraft jump feel for full blocks
      this.vx = 0;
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
    const ny = this.y + this.vy * clampedDt;
    if (!this._collidesAt(this.x, ny, this.z)) {
      this.y = ny;
      this.onGround = false;
      if (this.vy > 0) this.fallStartY = Math.max(this.fallStartY, this.y);
    } else {
      if (this.vy < 0) {
        // Landed on ground
        this.y = Math.floor(ny) + 1.001;
        if (!wasGround && !this.creative && !this.inWater) {
          const fallDist = this.fallStartY - this.y;
          if (fallDist > 4.2) {
            const dmg = Math.floor((fallDist - 3.5) * 1.6);
            this.takeDamage(dmg);
          } else if (fallDist > 1.2) {
            const under = this.world.getBlock(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
            this.audio.playStep(BLOCKS[under]?.mat || MAT.GRASS);
          }
        }
        this.onGround = true;
        this.fallStartY = this.y;
      }
      this.vy = 0;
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

    // Raycast target block
    this.targetHit = this.raycast(6.2);

    // Mining & Breaking Blocks (Hold Left Mouse or 'F')
    if (!uiOpen && (input.mining || input.keys.KeyF) && this.targetHit) {
      this._processMining(clampedDt);
    } else {
      this.breakProgress = 0;
      this.miningPos = null;
    }
  }

  _processMining(dt) {
    const hit = this.targetHit;
    const def = BLOCKS[hit.id];
    if (!def || def.hardness >= 900) return;

    const key = `${hit.x},${hit.y},${hit.z}`;
    if (this.miningPos !== key) {
      this.miningPos = key;
      this.breakProgress = 0;
    }

    if (!this.swinging) this.triggerSwing();

    // Calculate mining speed based on held tool type & tier
    let mult = 1.0;
    const held = this.inv.getHeld();
    const tool = held ? ITEMS[held.id] : null;
    if (tool && tool.toolType) {
      if (def.tool === tool.toolType || def.tool === 'any') mult = tool.speed;
      else mult = 1.25;
    }

    const timeNeeded = this.creative ? 0.08 : Math.max(0.08, (def.hardness * 1.25) / mult);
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
      this.audio.playBreak(def.mat);
      this.renderer.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 16);
      this.world.setBlock(hit.x, hit.y, hit.z, B.AIR, true);

      if (!this.creative) {
        // Harvest item drops
        const dropId = def.drop;
        const dropCount = def.dropCount || 1;
        const canHarvest = !def.minTier || (tool && tool.toolType === def.tool && tool.tier >= def.minTier);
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
        this.inv.damageHeldTool(1);
        if (this.onInventoryChanged) this.onInventoryChanged();
      }
    }
  }

  // Right-click / 'R' action: Interact with functional blocks, eat food, or place held block!
  usePrimaryAction(onOpenWorkbench, onOpenFurnace, onOpenChest, onToast) {
    if (this.placeCooldown > 0) return;
    this.placeCooldown = 0.18;

    const hit = this.targetHit;
    const held = this.inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;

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
