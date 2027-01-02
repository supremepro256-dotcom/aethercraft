// ============================================================================
// AETHERCRAFT — Chunked World, Caves, Ores, Trees, Voxel Lighting & AO Mesher
// ============================================================================

import {
  B, BLOCKS, ITEM, MAT, RENDER, TEX, CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL,
  isOpaqueBlock, getBlockLight, isFlammableBlock, isTorchBlock,
  isBedBlock, getBedColorByMeta, packBedMeta,
  isSmeltingStationBlock, getSmeltStationType, isAnvilBlock, isRedstoneBlock, getDef,
} from './constants.js';
import { hashCoords } from './noise.js';
import { BIOME, BIOME_INFO, TerrainSampler } from './biomes.js';
import { StructureManager, generateLootForStructure } from './structures.js';

// Bed & Stair facing table (0=N -Z, 1=E +X, 2=S +Z, 3=W -X)
export const BED_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// Directional front-face table (0=S +Z default, 1=W -X, 2=N -Z, 3=E +X)
export const FRONT_DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
// Mapping from FRONT_DIRS index to FACES index in buildChunkMeshData (2:+X, 3:-X, 4:+Z, 5:-Z)
const FRONT_FACE_IDX = [4, 3, 5, 2];

function isStagedCropBlock(id) {
  return id === B.CROP_WHEAT || id === B.CROP_CARROT || id === B.CROP_POTATO ||
    id === B.CROP_BEETROOT || id === B.CROP_RICE;
}

export function chunkKey(cx, cz) {
  return (cx + 32768) * 65536 + (cz + 32768);
}

// Fast block index inside chunk
function bIdx(lx, y, lz) {
  return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.key = chunkKey(cx, cz);
    this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    this.meta = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE); // stairs(0..3), water flow(0..8), crops/melon(0..7), farmland(0/1), bed(facing|color), redstone/directional
    this.light = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE); // high nibble = sky(0..15), low = block(0..15)
    this.biomeMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.heightMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.dirtyMesh = true;
    this.dirtyLight = true;
    this.litNeighborMask = 0;
    this.generated = false;

    // GPU mesh handles (set by renderer)
    this.opaqueVao = null;
    this.opaqueVbo = null;
    this.opaqueCount = 0;
    this.cutoutVao = null;
    this.cutoutVbo = null;
    this.cutoutCount = 0;
    this.waterVao = null;
    this.waterVbo = null;
    this.waterCount = 0;
  }
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.sampler = new TerrainSampler(seed);
    this.structures = new StructureManager(seed, this.sampler);
    this.chunks = new Map();
    this.modifications = new Map(); // "wx,wy,wz" -> blockId (persisted player edits)
    this.metaMods = new Map();      // "wx,wy,wz" -> metaByte (persisted orientation/flow/growth)
    this.chests = new Map();        // "wx,wy,wz" -> Array(27)
    this.furnaces = new Map();      // "wx,wy,wz" -> { station, input, fuel, output, burnTime, burnMax, progress, storedXp }
    this.saplings = new Map();      // "wx,wy,wz" -> { timer, cherry }
    this.fireBlocks = new Map();    // "wx,wy,wz" -> { age, burnTimer }
    this.melonStems = new Map();    // "wx,wy,wz" -> { timer }
    this.growingCrops = new Map();  // "wx,wy,wz" -> { timer }
    this.farmlandTrample = new Map(); // "wx,wy,wz" -> { hits, time }
    this.dryFarmland = new Map();   // "wx,wy,wz" -> { timer }
    this.frostedIce = new Map();    // "wx,wy,wz" -> { timer, stage }
    this.redstoneTimers = new Map(); // "wx,wy,wz" -> { timer, kind, targetOn }
    this.fluidQueue = [];           // [wx, wy, wz] active flowing water cells
    this._fluidPending = new Set();
    this._fluidTimer = 0;
    this.lavaQueue = [];            // [wx, wy, wz] active flowing lava cells
    this._lavaPending = new Set();
    this._lavaTimer = 0;
    this._fireTimer = 0;
    this._melonTimer = 0;
    this._cropTimer = 0;
    this._farmTickCursor = 0;
    this._redstoneUpdateDepth = 0;
    this.discoveredStructures = new Set();
    this.killedBossIds = new Set(); // non-respawning Elder Guardian IDs
    this.droppedItems = [];         // physical 3D collectable item drops (all block breaks, loot & Q-tosses)
    this.xpOrbs = [];               // physical 3D collectable glowing XP orbs
    this.projectiles = [];          // flying 3D arrows, tridents & thrown XP bottles
    this.primedTnt = [];            // live flashing TNT entities
    this.lightningBolts = [];       // active visual lightning strikes
    this.evokerFangs = [];          // active snapping Evoker Fang spells
    this.weather = { state: 'clear', timer: 240 + Math.random() * 240, intensity: 0, flashTimer: 0 };
    this.difficulty = 'normal';     // strict 2-option difficulty mirror (always defaults to 'normal')
    this.deathPoint = null;         // last player death coordinates { x, y, z }
    this.onChunkModified = null;
    this.onIgniteTNT = null;
    this.onFluidReaction = null;
    this.onPlaySound = null;
    this.onSpawnParticles = null;
  }

  getChunk(cx, cz) {
    return this.chunks.get(chunkKey(cx, cz)) || null;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return B.AIR;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return B.AIR;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return ch.blocks[bIdx(lx, wy, lz)];
  }

  getMeta(wx, wy, wz) {
    if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return 0;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return ch.meta[bIdx(lx, wy, lz)];
  }

  setMeta(wx, wy, wz, val, recordMod = true) {
    if (wy <= 0 || wy >= CHUNK_HEIGHT - 1) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return false;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = bIdx(lx, wy, lz);
    const nv = val & 255;
    if (ch.meta[idx] === nv) return false;
    ch.meta[idx] = nv;
    if (recordMod) {
      const k = `${wx},${wy},${wz}`;
      if (nv !== 0) this.metaMods.set(k, nv);
      else this.metaMods.delete(k);
    }
    this._markDirtyAround(cx, cz, lx, lz, false);
    return true;
  }

  _enqueueFluid(wx, wy, wz) {
    if (wy <= 0 || wy >= CHUNK_HEIGHT - 1) return;
    const k = `${wx},${wy},${wz}`;
    if (this._fluidPending.has(k)) return;
    this._fluidPending.add(k);
    this.fluidQueue.push([wx, wy, wz]);
  }

  _enqueueLava(wx, wy, wz) {
    if (wy <= 0 || wy >= CHUNK_HEIGHT - 1) return;
    const k = `${wx},${wy},${wz}`;
    if (this._lavaPending.has(k)) return;
    this._lavaPending.add(k);
    this.lavaQueue.push([wx, wy, wz]);
  }

  _triggerFluidReaction(wx, wy, wz, resultBlock) {
    this.setBlock(wx, wy, wz, resultBlock, true, 0);
    if (this.onFluidReaction) this.onFluidReaction(wx, wy, wz, resultBlock);
  }

  // Direct contact when pouring Water or Lava directly onto/next to the opposite fluid
  checkDirectFluidContact(wx, wy, wz, placedFluid) {
    const opp = placedFluid === B.WATER ? B.LAVA : B.WATER;
    let reacted = false;
    for (const [dx, dy, dz] of [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const nx = wx + dx, ny = wy + dy, nz = wz + dz;
      if (this.getBlock(nx, ny, nz) === opp) {
        const oppMeta = this.getMeta(nx, ny, nz);
        if (dy !== 0 || oppMeta === 0) {
          // Direct contact with source block or vertical contact -> Obsidian!
          const ox = placedFluid === B.WATER ? nx : wx;
          const oy = placedFluid === B.WATER ? ny : wy;
          const oz = placedFluid === B.WATER ? nz : wz;
          this._triggerFluidReaction(ox, oy, oz, B.OBSIDIAN);
          reacted = true;
          if (placedFluid === B.LAVA) return true;
        } else {
          // Sideways contact with flowing opposite fluid -> Stone!
          this._triggerFluidReaction(nx, ny, nz, B.STONE);
          reacted = true;
        }
      }
    }
    return reacted;
  }

  _isWaterReplaceable(bid) {
    return bid === B.AIR || bid === B.TALL_GRASS || bid === B.FLOWER_RED ||
      bid === B.FLOWER_YELLOW || bid === B.FLOWER_BLUE || bid === B.DEAD_BUSH ||
      bid === B.FIRE || bid === B.COBWEB || isTorchBlock(bid);
  }

  getLightPacked(wx, wy, wz) {
    if (wy < 0) return 0;
    if (wy >= CHUNK_HEIGHT) return 0xf0; // full skylight above world
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch || !ch.generated) return 0xf0;
    if (ch.dirtyLight) this.computeChunkLight(ch);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return ch.light[bIdx(lx, wy, lz)];
  }

  getBiomeAt(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (ch && ch.generated) {
      const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      return BIOME_INFO[ch.biomeMap[lz * CHUNK_SIZE + lx]];
    }
    return this.sampler.sampleColumn(wx, wz).info;
  }

  setBlock(wx, wy, wz, id, recordMod = true, metaVal = 0) {
    if (wy <= 0 || wy >= CHUNK_HEIGHT - 1) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const ch = this.chunks.get(chunkKey(cx, cz));
    if (!ch) return false;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = bIdx(lx, wy, lz);
    const old = ch.blocks[idx];
    const oldMeta = ch.meta[idx];
    const nv = metaVal & 255;
    if (old === id && oldMeta === nv) return false;
    ch.blocks[idx] = id;
    ch.meta[idx] = nv;
    const posKey = `${wx},${wy},${wz}`;
    if (recordMod) {
      this.modifications.set(posKey, id);
      if (nv !== 0) this.metaMods.set(posKey, nv);
      else this.metaMods.delete(posKey);
    }

    const isContainer = (b) => b === B.CHEST || b === B.BARREL;
    if (isContainer(id) && !this.chests.has(posKey)) {
      this.chests.set(posKey, new Array(27).fill(null));
    } else if (isContainer(old) && !isContainer(id)) {
      this.chests.delete(posKey);
    }
    if (isSmeltingStationBlock(id)) {
      if (!this.furnaces.has(posKey)) {
        this.furnaces.set(posKey, {
          station: getSmeltStationType(id),
          input: null,
          fuel: null,
          output: null,
          burnTime: 0,
          burnMax: 1,
          progress: 0,
          storedXp: 0,
        });
      } else {
        const f = this.furnaces.get(posKey);
        if (!f.station) f.station = getSmeltStationType(id);
      }
    } else if (isSmeltingStationBlock(old) && !isSmeltingStationBlock(id)) {
      this.furnaces.delete(posKey);
    }
    if (id === B.FROSTED_ICE) {
      if (!this.frostedIce.has(posKey)) this.frostedIce.set(posKey, { timer: 2.5 + Math.random() * 2.5, stage: nv & 3 });
    } else if (old === B.FROSTED_ICE) {
      this.frostedIce.delete(posKey);
    }
    if (id === B.SAPLING || id === B.CHERRY_SAPLING) {
      this.saplings.set(posKey, { timer: 16 + Math.random() * 14, cherry: id === B.CHERRY_SAPLING });
    } else if (old === B.SAPLING || old === B.CHERRY_SAPLING) {
      this.saplings.delete(posKey);
    }
    if (id === B.FIRE) {
      this.fireBlocks.set(posKey, { age: 0, burnTimer: 0 });
    } else if (old === B.FIRE) {
      this.fireBlocks.delete(posKey);
    }
    if (id === B.MELON_STEM) {
      if (!this.melonStems.has(posKey)) this.melonStems.set(posKey, { timer: 0 });
    } else if (old === B.MELON_STEM) {
      this.melonStems.delete(posKey);
    }
    if (isStagedCropBlock(id)) {
      if ((nv & 7) < 7) {
        if (!this.growingCrops.has(posKey)) this.growingCrops.set(posKey, { timer: 0 });
      } else {
        this.growingCrops.delete(posKey);
      }
    } else if (isStagedCropBlock(old)) {
      this.growingCrops.delete(posKey);
    }
    if (id === B.FARMLAND) {
      if ((nv & 1) === 0 && !this.dryFarmland.has(posKey)) this.dryFarmland.set(posKey, { timer: 0 });
      else if ((nv & 1) !== 0) this.dryFarmland.delete(posKey);
    } else if (old === B.FARMLAND) {
      this.farmlandTrample.delete(posKey);
      this.dryFarmland.delete(posKey);
      // Uproot any farmland crop resting directly on broken/replaced Farmland
      const aboveId = this.getBlock(wx, wy + 1, wz);
      if (isStagedCropBlock(aboveId) || aboveId === B.MELON_STEM) {
        this._uprootCropAt(wx, wy + 1, wz);
      }
    }
    if (old !== id && (old === B.STONE_BUTTON || old === B.WOODEN_BUTTON || old === B.REDSTONE_REPEATER || old === B.REDSTONE_REPEATER_ON)) {
      this.redstoneTimers.delete(posKey);
    }

    // Flowing water & lava trigger whenever fluid is placed, removed, or an adjacent block is mined/opened!
    if (id === B.WATER) {
      this._enqueueFluid(wx, wy, wz);
    } else if (id === B.LAVA) {
      this._enqueueLava(wx, wy, wz);
    }
    if (old !== id) {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nb = this.getBlock(wx + dx, wy + dy, wz + dz);
        if (nb === B.WATER) {
          this._enqueueFluid(wx + dx, wy + dy, wz + dz);
        } else if (nb === B.LAVA) {
          this._enqueueLava(wx + dx, wy + dy, wz + dz);
        }
      }
    }

    // Mark this chunk and adjacent boundary chunks dirty for light + mesh rebuild
    this._markDirtyAround(cx, cz, lx, lz, old !== id && (getBlockLight(old) > 0 || getBlockLight(id) > 0 || isOpaqueBlock(old) !== isOpaqueBlock(id)));

    // Trigger deterministic Redstone network recalculation when redstone or adjacent blocks change
    if (this._redstoneUpdateDepth === 0 && (old !== id || oldMeta !== nv)) {
      let touchesRedstone = isRedstoneBlock(id) || isRedstoneBlock(old);
      if (!touchesRedstone) {
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          if (isRedstoneBlock(this.getBlock(wx + dx, wy + dy, wz + dz))) {
            touchesRedstone = true;
            break;
          }
        }
      }
      if (touchesRedstone) this.updateRedstoneAround(wx, wy, wz);
    }
    return true;
  }

  // Unified linked 2-block Bed placement helper (shared by Player placement & Village/Structure logic)
  placeLinkedBed(wx, wy, wz, facing, colorIdx = 0, recordMod = true) {
    const f = facing & 3;
    const [dx, dz] = BED_DIRS[f];
    const hx = wx + dx;
    const hz = wz + dz;
    const curF = this.getBlock(wx, wy, wz);
    const curH = this.getBlock(hx, wy, hz);
    const canReplace = (b) => b === B.AIR || b === B.TALL_GRASS || b === B.PINK_PETALS || b === B.DEAD_BUSH;
    if (!canReplace(curF) || !canReplace(curH)) return false;
    const meta = packBedMeta(f, colorIdx);
    const ok1 = this.setBlock(wx, wy, wz, B.BED_FOOT, recordMod, meta);
    const ok2 = this.setBlock(hx, wy, hz, B.BED_HEAD, recordMod, meta);
    return ok1 && ok2;
  }

  // Atomic 2-block Bed removal (guarantees breaking FOOT or HEAD removes BOTH halves and drops EXACTLY 1 matching bed!)
  breakLinkedBed(wx, wy, wz) {
    const id = this.getBlock(wx, wy, wz);
    if (!isBedBlock(id)) return null;
    const meta = this.getMeta(wx, wy, wz);
    const facing = meta & 3;
    const colorInfo = getBedColorByMeta(meta);
    const [dx, dz] = BED_DIRS[facing];
    const expectPartner = id === B.BED_FOOT ? B.BED_HEAD : B.BED_FOOT;
    const px = id === B.BED_FOOT ? wx + dx : wx - dx;
    const pz = id === B.BED_FOOT ? wz + dz : wz - dz;

    let partnerFound = false;
    let partnerPos = [px, wy, pz];
    if (this.getBlock(px, wy, pz) === expectPartner) {
      partnerFound = true;
    } else {
      // Defensive fallback scan for any adjacent opposite bed half (guards against legacy saves)
      for (const [ox, oz] of BED_DIRS) {
        if (this.getBlock(wx + ox, wy, wz + oz) === expectPartner) {
          partnerFound = true;
          partnerPos = [wx + ox, wy, wz + oz];
          break;
        }
      }
    }

    // Clear BOTH halves atomically in the same tick
    this.setBlock(wx, wy, wz, B.AIR, true, 0);
    if (partnerFound) {
      this.setBlock(partnerPos[0], partnerPos[1], partnerPos[2], B.AIR, true, 0);
    }

    return {
      ok: true,
      colorIdx: colorInfo.idx,
      colorInfo,
      dropItemId: colorInfo.itemId,
      brokenPos: [wx, wy, wz],
      partnerPos: partnerFound ? partnerPos : null,
    };
  }

  // Spawn a real physical 3D dropped item entity (merges with nearby matching stacks; never silently teleports to inventory)
  spawnDroppedItem(x, y, z, itemStack, opts = {}) {
    if (!itemStack || !itemStack.id || (itemStack.count ?? 1) <= 0) return null;
    const def = getDef(itemStack.id);
    const maxStack = def?.stackSize || 64;
    const count = Math.max(1, itemStack.count | 0);
    const hasUniqueMeta = !!(itemStack.enchants && Object.keys(itemStack.enchants).length > 0) ||
      itemStack.dur != null || itemStack.durability != null || itemStack.customName || itemStack.charged || itemStack.priorWorkCount;

    // Attempt merge into an existing nearby matching physical drop (only for clean stackable items)
    if (!hasUniqueMeta && maxStack > 1 && !opts.noMerge) {
      for (let i = 0; i < this.droppedItems.length; i++) {
        const d = this.droppedItems[i];
        if (!d || !d.item || d.pulling) continue;
        if (d.item.id !== itemStack.id) continue;
        if (d.item.enchants || d.item.dur != null || d.item.durability != null || d.item.customName || d.item.charged) continue;
        if (d.item.count >= maxStack) continue;
        const distSq = (d.x - x) ** 2 + (d.y - y) ** 2 + (d.z - z) ** 2;
        if (distSq < 1.45 * 1.45) {
          const take = Math.min(maxStack - d.item.count, count);
          d.item.count += take;
          d.age = Math.min(d.age, 10); // refresh despawn timer slightly on merge
          if (count - take <= 0) return d;
          return this.spawnDroppedItem(x, y, z, { ...itemStack, count: count - take }, { ...opts, noMerge: true });
        }
      }
    }

    // Cap total dropped items softly to protect FPS
    if (this.droppedItems.length > 260) {
      this.droppedItems.shift();
    }

    const ang = Math.random() * Math.PI * 2;
    const spd = opts.spread != null ? opts.spread : (0.9 + Math.random() * 1.25);
    const drop = {
      x,
      y,
      z,
      vx: opts.vx != null ? opts.vx : Math.cos(ang) * spd,
      vy: opts.vy != null ? opts.vy : (3.0 + Math.random() * 1.1),
      vz: opts.vz != null ? opts.vz : Math.sin(ang) * spd,
      item: {
        ...itemStack,
        count,
        enchants: itemStack.enchants ? { ...itemStack.enchants } : undefined,
      },
      age: 0,
      maxAge: opts.maxAge ?? 300,
      pickupDelay: opts.pickupDelay ?? 0.42,
      pulling: false,
      spinOffset: Math.random() * Math.PI * 2,
    };
    this.droppedItems.push(drop);
    return drop;
  }

  // Dry Sponge water absorption: absorbs up to 65 connected water blocks within radius 6 and turns Sponge -> Wet Sponge!
  absorbWaterWithSponge(wx, wy, wz) {
    if (this.getBlock(wx, wy, wz) !== B.SPONGE) return 0;
    const visited = new Set([`${wx},${wy},${wz}`]);
    const queue = [[wx, wy, wz, 0]];
    const waterCells = [];
    let head = 0;
    const MAX_RADIUS = 6;
    const MAX_ABSORB = 65;

    while (head < queue.length && waterCells.length < MAX_ABSORB) {
      const [cx, cy, cz, dist] = queue[head++];
      if (dist >= MAX_RADIUS) continue;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz;
        const k = `${nx},${ny},${nz}`;
        if (visited.has(k)) continue;
        visited.add(k);
        if (this.getBlock(nx, ny, nz) === B.WATER) {
          waterCells.push([nx, ny, nz]);
          if (waterCells.length >= MAX_ABSORB) break;
          queue.push([nx, ny, nz, dist + 1]);
        }
      }
    }

    if (waterCells.length === 0) return 0;
    for (const [ux, uy, uz] of waterCells) {
      this.setBlock(ux, uy, uz, B.AIR, true, 0);
    }
    this.setBlock(wx, wy, wz, B.WET_SPONGE, true, 0);
    if (this.onSpawnParticles) this.onSpawnParticles(wx + 0.5, wy + 0.6, wz + 0.5, B.WATER, 16);
    if (this.onPlaySound) this.onPlaySound('splash');
    return waterCells.length;
  }

  // Frost Walker helper: freeze still water into decaying Frosted Ice
  placeFrostedIce(wx, wy, wz) {
    if (this.getBlock(wx, wy, wz) !== B.WATER || this.getMeta(wx, wy, wz) !== 0) return false;
    if (this.getBlock(wx, wy + 1, wz) !== B.AIR) return false;
    this.setBlock(wx, wy, wz, B.FROSTED_ICE, true, 0);
    this.frostedIce.set(`${wx},${wy},${wz}`, { timer: 2.2 + Math.random() * 2.8, stage: 0 });
    return true;
  }

  _markDirtyAround(cx, cz, lx, lz, lightChanged) {
    const touch = (nx, nz, doLight) => {
      const c = this.chunks.get(chunkKey(nx, nz));
      if (!c) return;
      c.dirtyMesh = true;
      if (doLight) c.dirtyLight = true;
    };
    touch(cx, cz, lightChanged);
    const negX = lx <= 1 || lightChanged;
    const posX = lx >= CHUNK_SIZE - 2 || lightChanged;
    const negZ = lz <= 1 || lightChanged;
    const posZ = lz >= CHUNK_SIZE - 2 || lightChanged;
    if (negX) touch(cx - 1, cz, lightChanged);
    if (posX) touch(cx + 1, cz, lightChanged);
    if (negZ) touch(cx, cz - 1, lightChanged);
    if (posZ) touch(cx, cz + 1, lightChanged);
    // Also refresh diagonal corner neighbors for cross-chunk AO & corner vertex light
    if (lx <= 1 && lz <= 1) touch(cx - 1, cz - 1, false);
    if (lx >= CHUNK_SIZE - 2 && lz <= 1) touch(cx + 1, cz - 1, false);
    if (lx <= 1 && lz >= CHUNK_SIZE - 2) touch(cx - 1, cz + 1, false);
    if (lx >= CHUNK_SIZE - 2 && lz >= CHUNK_SIZE - 2) touch(cx + 1, cz + 1, false);
  }

  // Generate complete chunk terrain, caves, ores, flora, trees, structures & player edits
  generateChunk(cx, cz) {
    let ch = this.chunks.get(chunkKey(cx, cz));
    if (ch && ch.generated) return ch;
    ch = new Chunk(cx, cz);
    const blocks = ch.blocks;
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;
    const nCave = this.sampler.nCave;
    const nOre = this.sampler.nOre;
    const nearbyStructs = this.structures.getNearbyStructures(baseX + 8, baseZ + 8, 2);

    // 1. Base terrain column + 3D Noise Caves (Spaghetti + Cheese Caves) + mineral veins
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = baseZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const col = this.sampler.sampleColumn(wx, wz);
        const surfY = col.height;
        ch.biomeMap[lz * CHUNK_SIZE + lx] = col.biomeId;
        ch.heightMap[lz * CHUNK_SIZE + lx] = surfY;

        const nearSpawn = Math.abs(wx) < 16 && Math.abs(wz) < 16;
        const inStructReserve = this.structures.isInsideSurfaceReserve(wx, wz, nearbyStructs, 3);
        const canBreachSurface = !nearSpawn && !inStructReserve && surfY >= SEA_LEVEL + 3;
        const mouthGate = canBreachSurface && nCave.noise2D(wx * 0.022 + 19.3, wz * 0.022 - 33.7) > 0.36;
        const cheeseGate = canBreachSurface && surfY >= SEA_LEVEL + 6 && nCave.noise2D(wx * 0.018 - 61.1, wz * 0.018 + 27.4) > 0.42;

        blocks[bIdx(lx, 0, lz)] = B.BEDROCK;

        for (let y = 1; y <= surfY; y++) {
          let blk = B.STONE;

          // Surface strata by biome, desert oases, swamp bogs & elevation
          if (y === surfY) {
            if (col.biomeId === BIOME.SWAMP) {
              if (surfY < SEA_LEVEL) {
                blk = hashCoords(this.seed, wx, wz, 73) > 0.55 ? B.CLAY : B.MUD;
              } else if (surfY <= SEA_LEVEL + 1 && hashCoords(this.seed, wx, wz, 79) > 0.52) {
                blk = B.MUD;
              } else {
                blk = B.GRASS;
              }
            } else if (col.biomeId === BIOME.DESERT && col.isOasisRim) {
              blk = B.GRASS;
            } else if (surfY < SEA_LEVEL - 1) {
              blk = col.biomeId === BIOME.LAGOON && hashCoords(this.seed, wx, wz, 55) > 0.88 ? B.CORAL_BLOCK : B.SAND;
            } else if (surfY <= SEA_LEVEL + 1 && col.biomeId !== BIOME.VOLCANIC && col.biomeId !== BIOME.ALPINE) {
              blk = B.SAND;
            } else if (col.biomeId === BIOME.ALPINE && surfY > 56) {
              blk = B.SNOW_BLOCK;
            } else if (col.biomeId === BIOME.ALPINE && surfY > 44) {
              blk = B.SNOW_GRASS;
            } else if (col.isMesa) {
              blk = (y % 4 === 0) ? B.RED_SAND : (y % 4 === 2 ? B.SANDSTONE : B.TERRACOTTA);
            } else if (col.biomeId === BIOME.VOLCANIC) {
              blk = hashCoords(this.seed, wx, wz, 91) > 0.86 ? B.MAGMA : B.BASALT;
            } else {
              blk = col.info.topBlock;
            }
          } else if (y >= surfY - 4) {
            if (col.isMesa) {
              blk = (y % 4 === 0) ? B.RED_SAND : (y % 4 === 2 ? B.SANDSTONE : B.TERRACOTTA);
            } else if (col.biomeId === BIOME.DESERT && col.isOasisRim) {
              blk = y >= surfY - 1 ? B.DIRT : B.SANDSTONE;
            } else if (col.biomeId === BIOME.DESERT) {
              // Authentic layered desert dunes: deep golden sand atop stratified sandstone bedrock
              blk = y >= surfY - 2 ? B.SAND : B.SANDSTONE;
            } else if (col.biomeId === BIOME.SWAMP) {
              blk = y >= surfY - 2 ? B.MUD : B.CLAY;
            } else if (col.biomeId === BIOME.VOLCANIC) {
              blk = B.BASALT;
            } else if (surfY <= SEA_LEVEL + 1) {
              blk = y === surfY - 1 ? B.SAND : B.CLAY;
            } else {
              blk = col.info.subBlock;
            }
          } else {
            // Deep stone strata + rich multi-tier classic ore veins + rock pockets
            if (y <= 5 && hashCoords(this.seed, wx + y * 3, wz, 19) > 0.88) {
              blk = B.OBSIDIAN;
            } else {
              const oreV = nOre.noise3D(wx * 0.14, y * 0.14, wz * 0.14);
              if (y < 16 && oreV > 0.60) blk = B.DIAMOND_ORE;
              else if (y < 26 && oreV < -0.57) blk = B.AMETHYST_ORE;
              else {
                const oreV2 = y < 38 ? nOre.noise3D(wx * 0.16 + 47.3, y * 0.16 - 21.7, wz * 0.16 + 13.9) : 0;
                if (y < 30 && oreV2 > (col.biomeId === BIOME.ALPINE || col.biomeId === BIOME.HIGHLANDS ? 0.54 : 0.61)) blk = B.EMERALD_ORE;
                else if (y < 28 && oreV2 < -0.51) blk = B.REDSTONE_ORE;
                else if (y < 38 && oreV > 0.54 && oreV2 > 0.12) blk = B.LAPIS_ORE;
                else if (y < (col.biomeId === BIOME.SAVANNA ? 52 : 30) && oreV > (col.biomeId === BIOME.SAVANNA ? 0.49 : 0.53)) blk = B.GOLD_ORE;
                else if (y < 50 && oreV > 0.45) blk = B.IRON_ORE;
                else if (y < 64 && oreV < -0.44) blk = B.COAL_ORE;
                else if (col.biomeId === BIOME.VOLCANIC && y > 18) blk = B.BASALT;
                else if (y < 36 && oreV2 > 0.34 && oreV2 < 0.43) blk = B.GRAVEL;
                else if (y < 52) {
                  const rockV = nOre.noise3D(wx * 0.055 - 31.2, y * 0.075 + 11.4, wz * 0.055 + 64.1);
                  if (y < 48 && rockV > 0.54) blk = B.GRANITE;
                  else if (y < 44 && rockV < -0.54) blk = B.DIORITE;
                  else if (rockV > 0.28 && rockV < 0.37) blk = B.ANDESITE;
                }
              }
            }
          }

          // 3D Natural Noise Caves: Spaghetti Tunnels + Cheese Caverns (with organic surface mouths outside spawn & structures!)
          if (y >= 4 && !(nearSpawn && y > surfY - 10)) {
            const lavaRegionRoll = hashCoords(this.seed, Math.floor(wx / 32), Math.floor(wz / 32), 7741);
            const allowDeepLava = y <= 5 && lavaRegionRoll > 0.76;
            const spagMaxY = mouthGate ? surfY : (surfY - 3);
            if (y <= spagMaxY) {
              const c1 = nCave.noise3D(wx * 0.048, y * 0.068, wz * 0.048);
              const c2 = nCave.noise3D(wx * 0.052 + 73.1, y * 0.072 - 19.4, wz * 0.052 + 41.7);
              const spagThresh = (mouthGate && y >= surfY - 4) ? 0.036 : 0.030;
              if (c1 * c1 + c2 * c2 < spagThresh) {
                blk = allowDeepLava ? B.LAVA : B.AIR;
              }
            }
            if (blk !== B.AIR && blk !== B.LAVA && y >= 5) {
              const cheeseMaxY = cheeseGate ? surfY : Math.min(28, surfY - 4);
              if (y <= cheeseMaxY) {
                const chV = nCave.noise3D(wx * 0.024 - 41.7, y * 0.040 + 17.3, wz * 0.024 + 88.2);
                const chThresh = y > 24 ? 0.56 : 0.46;
                if (chV > chThresh) {
                  blk = allowDeepLava ? B.LAVA : B.AIR;
                }
              }
            }
          }

          blocks[bIdx(lx, y, lz)] = blk;
        }

        // Fill ocean / rivers / swamp bogs / desert oases with water up to SEA_LEVEL
        for (let y = surfY + 1; y <= SEA_LEVEL; y++) {
          blocks[bIdx(lx, y, lz)] = (col.biomeId === BIOME.ALPINE && y === SEA_LEVEL) ? B.ICE : B.WATER;
        }
        // Floating Lily Pads on Witchwood Mire bog water!
        if (col.biomeId === BIOME.SWAMP && surfY < SEA_LEVEL && SEA_LEVEL + 1 < CHUNK_HEIGHT - 1) {
          const padHash = hashCoords(this.seed, wx, wz, 587);
          if (padHash > 0.87) {
            blocks[bIdx(lx, SEA_LEVEL + 1, lz)] = B.LILY_PAD;
          }
        }
        if (surfY <= SEA_LEVEL - 2 && col.biomeId !== BIOME.ALPINE && col.biomeId !== BIOME.SWAMP) {
          const seaHash = hashCoords(this.seed, wx, wz, 519);
          const waterDepth = SEA_LEVEL - surfY;
          if (col.biomeId === BIOME.LAGOON && seaHash > 0.93 && waterDepth >= 3) {
            const chH = Math.min(waterDepth - 1, 1 + ((seaHash * 100) | 0) % 3);
            for (let k = 1; k <= chH; k++) {
              blocks[bIdx(lx, surfY + k, lz)] = (k === chH && seaHash > 0.985) ? B.SEA_LANTERN : B.CORAL_BLOCK;
            }
          } else if (seaHash > 0.74 && seaHash <= 0.86) {
            blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
          } else if (seaHash > 0.86 && seaHash <= 0.92 && waterDepth >= 3) {
            const kh = Math.min(waterDepth - 1, 2 + ((seaHash * 100) | 0) % 4);
            for (let k = 1; k <= kh; k++) {
              blocks[bIdx(lx, surfY + k, lz)] = B.BAMBOO;
            }
          }
        }

        // Surface flora & DetailNoise micro-variation (skip inside surface structure reserves & cave mouths!)
        if (!inStructReserve && surfY >= SEA_LEVEL && surfY < CHUNK_HEIGHT - 4) {
          const top = blocks[bIdx(lx, surfY, lz)];
          const fHash = hashCoords(this.seed, wx, wz, 411);
          const dn = col.detailNoise || 0;
          const isMeadowPatch = dn > 0.16;
          if (col.biomeId === BIOME.SWAMP && (top === B.GRASS || top === B.MUD)) {
            if (surfY <= SEA_LEVEL + 1 && fHash > 0.89 && fHash <= 0.94) {
              const sh = 2 + ((fHash * 100) | 0) % 2;
              for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
            } else if (fHash > 0.968) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.SWAMP_WART;
            } else if (fHash > 0.942) {
              blocks[bIdx(lx, surfY + 1, lz)] = fHash > 0.956 ? B.RED_MUSHROOM : B.MUSHROOM_GLOW;
            } else if (fHash > 0.78 && fHash <= 0.88) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            }
          } else if (col.biomeId === BIOME.DESERT && col.isOasisRim && top === B.GRASS) {
            if (surfY <= SEA_LEVEL + 2 && fHash > 0.74) {
              const sh = 2 + ((fHash * 100) | 0) % 2;
              for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
            } else if (fHash > 0.45) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            }
          } else if (col.biomeId === BIOME.DESERT && top === B.SAND && surfY > SEA_LEVEL + 1) {
            if (fHash > 0.966) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.DEAD_BUSH;
            }
          } else if (top === B.GRASS && surfY > SEA_LEVEL + 1) {
            if (col.biomeId === BIOME.SAKURA && fHash > 0.945) {
              const bh = 3 + ((fHash * 100) | 0) % 4;
              for (let k = 1; k <= bh && surfY + k < CHUNK_HEIGHT - 2; k++) {
                blocks[bIdx(lx, surfY + k, lz)] = B.BAMBOO;
              }
            } else if (col.biomeId === BIOME.SAKURA && fHash > (isMeadowPatch ? 0.66 : 0.80) && fHash <= 0.91) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.PINK_PETALS;
            } else if (fHash > 0.996) {
              blocks[bIdx(lx, surfY + 1, lz)] = col.biomeId === BIOME.LAGOON ? B.MELON : B.PUMPKIN;
            } else if (isMeadowPatch && fHash > 0.86 && fHash <= 0.945) {
              // Lush DetailNoise wildflower meadows breaking biome repetition!
              const fl = col.biomeId === BIOME.AUTUMN
                ? (fHash > 0.91 ? B.FLOWER_YELLOW : B.MUSHROOM_GLOW)
                : fHash > 0.918 ? B.FLOWER_BLUE
                : fHash > 0.89 ? B.FLOWER_RED : B.FLOWER_YELLOW;
              blocks[bIdx(lx, surfY + 1, lz)] = fl;
            } else if (fHash > 0.78 && fHash <= 0.88) {
              blocks[bIdx(lx, surfY + 1, lz)] = B.TALL_GRASS;
            } else if (fHash > 0.955) {
              const fl = col.biomeId === BIOME.AUTUMN ? B.MUSHROOM_GLOW
                : fHash > 0.985 ? B.FLOWER_BLUE
                : fHash > 0.97 ? B.FLOWER_RED : B.FLOWER_YELLOW;
              blocks[bIdx(lx, surfY + 1, lz)] = fl;
            }
          } else if (top === B.SAND && surfY === SEA_LEVEL + 1 && fHash > 0.955 && col.biomeId !== BIOME.DESERT) {
            // Wild coastal sugarcane along rivers, ponds & beaches
            const sh = 2 + ((fHash * 100) | 0) % 2;
            for (let k = 1; k <= sh; k++) blocks[bIdx(lx, surfY + k, lz)] = B.SUGARCANE;
          } else if (top === B.BASALT && fHash > 0.985) {
            blocks[bIdx(lx, surfY + 1, lz)] = B.MUSHROOM_GLOW;
          }
        }
      }
    }

    // 1B. Geological Ravines / Canyons (Surface, Underground & Underwater Ocean Chasms — BEFORE trees & structures!)
    this.structures.carveRavinesInChunk(cx, cz, blocks, nearbyStructs);

    // 2. Cross-chunk Trees & Natural Boulders (strictly outside surface structure footprints + canopy padding & ravines!)
    this._stampTrees(cx, cz, blocks, nearbyStructs);

    // 3. Cross-chunk Handcrafted Structures (Villages, Landmarks, Branching Mineshafts, Dungeons)
    this.structures.stampChunk(cx, cz, blocks, ch.meta, (wx, wy, wz, stType) => {
      const k = `${wx},${wy},${wz}`;
      if (!this.chests.has(k)) {
        this.chests.set(k, generateLootForStructure(this.seed, wx, wy, wz, stType));
      }
    });

    // 4. Re-apply any saved player block modifications and metadata inside this chunk
    if (this.modifications.size > 0) {
      for (const [k, bid] of this.modifications) {
        const parts = k.split(',');
        const wx = parts[0] | 0, wy = parts[1] | 0, wz = parts[2] | 0;
        if (wx >= baseX && wx < baseX + CHUNK_SIZE && wz >= baseZ && wz < baseZ + CHUNK_SIZE && wy >= 0 && wy < CHUNK_HEIGHT) {
          const idx = bIdx(wx - baseX, wy, wz - baseZ);
          blocks[idx] = bid;
          if (bid === B.FIRE && !this.fireBlocks.has(k)) this.fireBlocks.set(k, { age: 0, burnTimer: 0 });
          if (bid === B.MELON_STEM && !this.melonStems.has(k)) this.melonStems.set(k, { timer: 0 });
        }
      }
    }
    if (this.metaMods.size > 0) {
      for (const [k, mv] of this.metaMods) {
        const parts = k.split(',');
        const wx = parts[0] | 0, wy = parts[1] | 0, wz = parts[2] | 0;
        if (wx >= baseX && wx < baseX + CHUNK_SIZE && wz >= baseZ && wz < baseZ + CHUNK_SIZE && wy >= 0 && wy < CHUNK_HEIGHT) {
          ch.meta[bIdx(wx - baseX, wy, wz - baseZ)] = mv;
        }
      }
    }

    ch.generated = true;
    ch.dirtyLight = true;
    ch.dirtyMesh = true;
    this.chunks.set(ch.key, ch);

    // Force lighting recalculation & remesh on adjacent chunks once this neighbor finishes loading!
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const nb = this.chunks.get(chunkKey(cx + dx, cz + dz));
        if (!nb || !nb.generated) continue;
        nb.dirtyMesh = true;
        if (dx === 0 || dz === 0) nb.dirtyLight = true;
      }
    }
    return ch;
  }

  _stampCherryTree(setT, tx, baseY, tz, h, leanX, leanZ, variant = 0, withBeeNest = false) {
    // 3 Distinct Cherry Blossom Tree variants: 0=Classic Forked, 1=Grand Triple-Bough Ancient, 2=Compact Weeping Bonsai
    const stampPetalCloud = (cxT, cyT, czT, maxRad) => {
      for (let dy = -1; dy <= 2; dy++) {
        const rad = dy === 2 ? Math.max(1, maxRad - 2) : (dy === -1 ? maxRad - 1 : maxRad);
        for (let dx = -rad; dx <= rad; dx++) {
          for (let dz = -rad; dz <= rad; dz++) {
            const d2 = dx * dx + dz * dz;
            if (d2 <= rad * rad + 1) {
              setT(cxT + dx, cyT + dy, czT + dz, B.SAKURA_LEAVES);
              if (dy === -1 && d2 >= (rad - 1) * (rad - 1) && ((cxT + dx + czT + dz) & 3) === 0) {
                setT(cxT + dx, cyT - 2, czT + dz, B.SAKURA_LEAVES);
              }
            }
          }
        }
      }
    };

    if (variant === 1) {
      // Grand Spreading Ancient Sakura (taller trunk + 3 sweeping blossom boughs!)
      const tallH = h + 2;
      const splitY = Math.max(3, Math.floor(tallH * 0.48));
      for (let y = 0; y <= splitY; y++) setT(tx, baseY + y, tz, B.SAKURA_LOG, true);
      for (let y = splitY; y < tallH; y++) {
        const step = Math.min(2, y - splitY);
        setT(tx + leanX * step, baseY + y, tz + leanZ * (step > 0 ? 1 : 0), B.SAKURA_LOG, true);
      }
      setT(tx - leanX, baseY + splitY + 1, tz - leanZ, B.SAKURA_LOG, true);
      setT(tx - leanX * 2, baseY + splitY + 2, tz - leanZ, B.SAKURA_LOG, true);
      setT(tx, baseY + splitY + 1, tz + leanZ * 2, B.SAKURA_LOG, true);
      setT(tx, baseY + splitY + 2, tz + leanZ * 2, B.SAKURA_LOG, true);
      stampPetalCloud(tx + leanX * 2, baseY + tallH, tz + leanZ, 3);
      stampPetalCloud(tx - leanX * 2, baseY + splitY + 3, tz - leanZ, 3);
      stampPetalCloud(tx, baseY + splitY + 3, tz + leanZ * 2, 2);
      if (withBeeNest) setT(tx + leanX, baseY + splitY + 1, tz, B.BEE_NEST, true);
      return;
    }

    if (variant === 2) {
      // Compact Low Weeping Cherry Blossom (broad low canopy with extra trailing fringes)
      const shortH = Math.max(4, h - 1);
      for (let y = 0; y < shortH; y++) {
        setT(tx + (y >= 2 ? leanX : 0), baseY + y, tz, B.SAKURA_LOG, true);
      }
      stampPetalCloud(tx + leanX, baseY + shortH, tz, 3);
      if (withBeeNest) setT(tx + leanX, baseY + shortH - 2, tz + 1, B.BEE_NEST, true);
      return;
    }

    // Variant 0: Classic Forked Minecraft Cherry Blossom
    const splitY = Math.max(2, Math.floor(h * 0.52));
    for (let y = 0; y <= splitY; y++) setT(tx, baseY + y, tz, B.SAKURA_LOG, true);
    const bx1 = tx + leanX * 2;
    const bz1 = tz + leanZ;
    for (let y = splitY; y < h; y++) {
      const ox = y >= splitY + 1 ? leanX * Math.min(2, y - splitY) : 0;
      const oz = y >= splitY + 2 ? leanZ : 0;
      setT(tx + ox, baseY + y, tz + oz, B.SAKURA_LOG, true);
    }
    const bx2 = tx - leanX;
    const bz2 = tz - leanZ;
    setT(bx2, baseY + splitY + 1, bz2, B.SAKURA_LOG, true);
    setT(bx2 - leanX, baseY + splitY + 2, bz2, B.SAKURA_LOG, true);
    stampPetalCloud(bx1, baseY + h, bz1, 3);
    stampPetalCloud(bx2 - leanX, baseY + splitY + 3, bz2, 2);
    if (withBeeNest) setT(tx + leanX, baseY + splitY, tz, B.BEE_NEST, true);
  }

  _stampTrees(cx, cz, blocks, nearbyStructs = null) {
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE - 1;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE - 1;
    const structs = nearbyStructs || this.structures.getNearbyStructures(minX + 8, minZ + 8, 2);

    const setT = (wx, wy, wz, id, overwrite = false) => {
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ || wy < 1 || wy >= CHUNK_HEIGHT - 1) return;
      // Strict per-block footprint guard: NO tree leaves, branches, trunks, or boulders EVER clip into a structure!
      if (this.structures.isInsideSurfaceReserve(wx, wz, structs, 2)) return;
      const idx = bIdx(wx - minX, wy, wz - minZ);
      const cur = blocks[idx];
      if (overwrite || cur === B.AIR || cur === B.TALL_GRASS || cur === B.FLOWER_RED || cur === B.FLOWER_YELLOW || cur === B.FLOWER_BLUE || cur === B.DEAD_BUSH || cur === B.PINK_PETALS) {
        blocks[idx] = id;
      }
    };

    // Guarantee two picturesque Cherry Blossom trees right near the starting valley overlooking spawn (outside structures & ravines)!
    const landmarkCherries = [
      { tx: -16, tz: 13, h: 6, lx: 1, lz: 0 },
      { tx: 16, tz: -17, h: 5, lx: -1, lz: 1 },
    ];
    for (const lc of landmarkCherries) {
      if (lc.tx >= minX - 6 && lc.tx <= maxX + 6 && lc.tz >= minZ - 6 && lc.tz <= maxZ + 6) {
        if (this.structures.isInsideSurfaceReserve(lc.tx, lc.tz, structs, 5)) continue;
        if (this.structures.isPointInSurfaceRavine(lc.tx, lc.tz)) continue;
        const col = this.sampler.sampleColumn(lc.tx, lc.tz);
        if (col.height >= SEA_LEVEL + 1 && col.height < 74) {
          this._stampCherryTree(setT, lc.tx, col.height + 1, lc.tz, lc.h, lc.lx, lc.lz, 0, true);
        }
      }
    }

    const cell = 5;
    const cMinX = Math.floor((minX - 6) / cell);
    const cMaxX = Math.floor((maxX + 6) / cell);
    const cMinZ = Math.floor((minZ - 6) / cell);
    const cMaxZ = Math.floor((maxZ + 6) / cell);

    for (let gz = cMinZ; gz <= cMaxZ; gz++) {
      for (let gx = cMinX; gx <= cMaxX; gx++) {
        const jx = Math.floor(hashCoords(this.seed, gx, gz, 601) * cell);
        const jz = Math.floor(hashCoords(this.seed, gx, gz, 607) * cell);
        const tx = gx * cell + jx;
        const tz = gz * cell + jz;

        // Keep spawn clearing open for unobstructed first view
        if (tx * tx + tz * tz < 90) continue;

        // Reserve structure footprint + 5-block canopy margin so wild trees/boulders NEVER clip walls, roofs, or doorways!
        if (this.structures.isInsideSurfaceReserve(tx, tz, structs, 5)) continue;
        if (this.structures.isPointInSurfaceRavine(tx, tz)) continue;

        const col = this.sampler.sampleColumn(tx, tz);
        if (col.height > 76) continue;
        // Skip floating trees over carved surface cave mouths inside this chunk
        if (tx >= minX && tx <= maxX && tz >= minZ && tz <= maxZ) {
          const groundB = blocks[bIdx(tx - minX, col.height, tz - minZ)];
          if (groundB === B.AIR || groundB === B.WATER || groundB === B.LAVA) continue;
        }

        // Secondary DetailNoise natural stone boulders & outcrops (breaks flat biome stretches!)
        const dn = col.detailNoise || 0;
        const boulderRoll = hashCoords(this.seed, gx, gz, 719);
        if (col.height >= SEA_LEVEL + 1 && !col.isOasis && !col.isPond && dn < -0.18 && boulderRoll > 0.915) {
          const rockB = col.biomeId === BIOME.VOLCANIC ? B.BASALT
            : col.biomeId === BIOME.DESERT ? B.SANDSTONE
            : col.biomeId === BIOME.SAVANNA ? B.TERRACOTTA
            : (col.biomeId === BIOME.SWAMP || col.biomeId === BIOME.LAGOON || col.biomeId === BIOME.HIGHLANDS) ? B.MOSS_STONE
            : (boulderRoll > 0.96 ? B.GRANITE : B.ANDESITE);
          const bRad = boulderRoll > 0.965 ? 2 : 1;
          const by0 = col.height;
          for (let dy = 0; dy <= bRad; dy++) {
            const rr = dy === bRad ? Math.max(0, bRad - 1) : bRad;
            for (let dx = -rr; dx <= rr; dx++) {
              for (let dz = -rr; dz <= rr; dz++) {
                if (dx * dx + dz * dz <= rr * rr + (dy === 0 ? 1 : 0)) {
                  setT(tx + dx, by0 + dy, tz + dz, rockB, true);
                }
              }
            }
          }
          continue;
        }

        // Allow swamp cypresses to root right at bog waterline; other trees above sea level
        const minH = col.biomeId === BIOME.SWAMP ? SEA_LEVEL - 1 : SEA_LEVEL + 1;
        if (col.height < minH) continue;

        const prob = hashCoords(this.seed, gx, gz, 613);
        const isOasisPalm = col.biomeId === BIOME.DESERT && col.isOasisRim;
        // DetailNoise modulates tree density into dense groves vs sunlit glades!
        const groveFactor = 0.45 + Math.max(0, Math.min(1, (dn + 0.50) / 1.0)) * 1.15;
        const density = isOasisPalm ? 0.42 : col.info.treeDensity * (cell * cell) * groveFactor;
        if (prob > density) continue;

        const baseY = col.height + 1;
        const varH = Math.floor(hashCoords(this.seed, gx, gz, 619) * 3);
        const variant = Math.floor(hashCoords(this.seed, gx, gz, 691) * 3); // 3+ distinct canopy/height variants per wood type!
        let kind = isOasisPalm ? 'palm' : col.info.treeKind;
        // Scatter scenic Cherry Blossom trees through Emerald Highlands as well as spacious Sakura Groves!
        if (kind === 'oak' && col.biomeId === BIOME.HIGHLANDS && hashCoords(this.seed, gx, gz, 647) > 0.87) {
          kind = 'sakura';
        }

        if (kind === 'palm') {
          const h = 5 + varH + (variant === 1 ? 2 : 0);
          const leanX = hashCoords(this.seed, gx, gz, 623) > 0.5 ? 1 : -1;
          const leanZ = variant === 2 ? (hashCoords(this.seed, gx, gz, 627) > 0.5 ? 1 : -1) : 0;
          for (let y = 0; y < h; y++) {
            const ox = y >= 2 ? leanX * (y >= h - 1 ? 2 : 1) : 0;
            const oz = y >= 3 ? leanZ : 0;
            setT(tx + ox, baseY + y, tz + oz, B.JUNGLE_LOG, true);
          }
          const topX = tx + leanX * 2, topZ = tz + leanZ, topY = baseY + h;
          setT(topX, topY, topZ, B.JUNGLE_LEAVES);
          for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
            setT(topX + fx, topY, topZ + fz, B.JUNGLE_LEAVES);
            setT(topX + fx * 2, topY, topZ + fz * 2, B.JUNGLE_LEAVES);
            setT(topX + fx * 2, topY - 1, topZ + fz * 2, B.JUNGLE_LEAVES);
            if (Math.abs(fx) + Math.abs(fz) === 1) {
              setT(topX + fx * 3, topY - 1, topZ + fz * 3, B.JUNGLE_LEAVES);
            }
          }
        } else if (kind === 'cactus') {
          if (col.isMesa) continue;
          const ch = 3 + varH + (variant === 1 ? 1 : 0);
          for (let y = 0; y < ch; y++) setT(tx, baseY + y, tz, B.CACTUS, true);
          if (variant === 0 && ch >= 4) {
            const armDir = hashCoords(this.seed, gx, gz, 633) > 0.5 ? 1 : -1;
            setT(tx + armDir, baseY + 2, tz, B.CACTUS, true);
            setT(tx + armDir, baseY + 3, tz, B.CACTUS, true);
          } else if (variant === 1 && ch >= 4) {
            setT(tx + 1, baseY + 1, tz, B.CACTUS, true);
            setT(tx + 1, baseY + 2, tz, B.CACTUS, true);
            setT(tx + 1, baseY + 3, tz, B.CACTUS, true);
            setT(tx - 1, baseY + 2, tz, B.CACTUS, true);
            setT(tx - 1, baseY + 3, tz, B.CACTUS, true);
          } else if (variant === 2) {
            setT(tx, baseY, tz + 1, B.CACTUS, true);
            setT(tx, baseY + 1, tz + 1, B.CACTUS, true);
          }
        } else if (kind === 'swamp') {
          // 3 Witchwood Swamp Cypress variants (0=Wide Cypress, 1=Gnarled Leaning Willow, 2=Tall Twin-Tiered)
          const h = (variant === 2 ? 6 : 4) + varH;
          const lx = variant === 1 ? (hashCoords(this.seed, gx, gz, 673) > 0.5 ? 1 : -1) : 0;
          for (let y = 0; y < h; y++) {
            setT(tx + (y >= h - 2 ? lx : 0), baseY + y, tz, B.SWAMP_LOG, true);
          }
          const cxT = tx + lx;
          const tiers = variant === 2 ? [h - 2, h] : [h];
          for (const ty of tiers) {
            for (let dy = -1; dy <= 1; dy++) {
              const rad = dy === 1 ? 2 : (variant === 1 ? 3 : 3);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad) continue;
                  setT(cxT + dx, baseY + ty + dy - 1, tz + dz, B.SWAMP_LEAVES);
                  if (dy === -1 && (Math.abs(dx) === rad || Math.abs(dz) === rad)) {
                    const vh = hashCoords(this.seed, cxT + dx, tz + dz, 677);
                    if (vh > (variant === 1 ? 0.45 : 0.58)) {
                      const vLen = 1 + ((vh * 10) | 0) % (variant === 1 ? 4 : 3);
                      for (let vy = 1; vy <= vLen; vy++) {
                        setT(cxT + dx, baseY + ty + dy - 1 - vy, tz + dz, B.VINE);
                      }
                    }
                  }
                }
              }
            }
          }
        } else if (kind === 'acacia') {
          if (col.isMesa) continue;
          // 3 Savanna Acacia variants (0=Diagonal Classic, 1=Twin-Forked Umbrella, 2=Compact Windswept)
          const h = (variant === 2 ? 4 : 5) + varH;
          const leanX = hashCoords(this.seed, gx, gz, 651) > 0.5 ? 1 : -1;
          for (let y = 0; y < h; y++) {
            const ox = y >= 2 ? leanX * Math.min(2, y - 1) : 0;
            setT(tx + ox, baseY + y, tz, B.ACACIA_LOG, true);
          }
          const stampAcaciaCap = (cxT, cyT, czT, r0) => {
            for (let dy = 0; dy <= 1; dy++) {
              const rad = dy === 0 ? r0 : Math.max(1, r0 - 1);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx * dx + dz * dz <= rad * rad + 1) setT(cxT + dx, cyT + dy, czT + dz, B.ACACIA_LEAVES);
                }
              }
            }
          };
          stampAcaciaCap(tx + leanX * 2, baseY + h - 1, tz, variant === 2 ? 2 : 3);
          if (variant === 1) {
            setT(tx - leanX, baseY + h - 2, tz + 1, B.ACACIA_LOG, true);
            setT(tx - leanX * 2, baseY + h - 1, tz + 2, B.ACACIA_LOG, true);
            stampAcaciaCap(tx - leanX * 2, baseY + h, tz + 2, 2);
          }
        } else if (kind === 'spruce') {
          // 3 Spruce variants (0=Classic Layered Pine, 1=Tall 2x2 Old-Growth Giant, 2=Matchstick Boreal)
          if (variant === 1 && baseY < 60) {
            const h = 10 + varH * 2;
            for (let y = 0; y < h; y++) {
              setT(tx, baseY + y, tz, B.SPRUCE_LOG, true);
              setT(tx + 1, baseY + y, tz, B.SPRUCE_LOG, true);
              setT(tx, baseY + y, tz + 1, B.SPRUCE_LOG, true);
              setT(tx + 1, baseY + y, tz + 1, B.SPRUCE_LOG, true);
            }
            for (let y = 3; y <= h + 2; y++) {
              const prog = (y - 3) / (h - 1);
              const rad = y >= h + 1 ? 1 : (prog > 0.7 ? 2 : (y % 2 === 0 ? 3 : 2));
              for (let dx = -rad; dx <= rad + 1; dx++) {
                for (let dz = -rad; dz <= rad + 1; dz++) {
                  const d2 = (dx - 0.5) * (dx - 0.5) + (dz - 0.5) * (dz - 0.5);
                  if (d2 <= (rad + 0.4) * (rad + 0.4)) setT(tx + dx, baseY + y, tz + dz, B.SPRUCE_LEAVES);
                }
              }
            }
          } else if (variant === 2) {
            const h = 7 + varH;
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.SPRUCE_LOG, true);
            for (let dy = -1; dy <= 2; dy++) {
              const rad = dy === 2 ? 0 : (dy === 1 ? 1 : 2);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad > 1) continue;
                  setT(tx + dx, baseY + h + dy, tz + dz, B.SPRUCE_LEAVES);
                }
              }
            }
          } else {
            const h = 6 + varH * 2;
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.SPRUCE_LOG, true);
            for (let y = 2; y <= h + 1; y++) {
              const rad = y === h + 1 ? 0 : y >= h - 1 ? 1 : (y % 2 === 0 ? 2 : 1);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad > 1) continue;
                  setT(tx + dx, baseY + y, tz + dz, B.SPRUCE_LEAVES);
                }
              }
            }
          }
        } else if (kind === 'sakura') {
          const h = 5 + varH;
          const leanX = hashCoords(this.seed, gx, gz, 631) > 0.5 ? 1 : -1;
          const leanZ = hashCoords(this.seed, gx, gz, 637) > 0.5 ? 1 : -1;
          const hasNest = hashCoords(this.seed, gx, gz, 683) > 0.86;
          this._stampCherryTree(setT, tx, baseY, tz, h, leanX, leanZ, variant, hasNest);
        } else if (kind === 'jungle') {
          // 3 Jungle variants (0=Tall Vine Canopy, 1=2x2 Rainforest Emergent, 2=Compact Jungle Bush)
          if (variant === 1 && baseY < 58) {
            const h = 11 + varH * 2;
            for (let y = 0; y < h; y++) {
              setT(tx, baseY + y, tz, B.JUNGLE_LOG, true);
              setT(tx + 1, baseY + y, tz, B.JUNGLE_LOG, true);
              setT(tx, baseY + y, tz + 1, B.JUNGLE_LOG, true);
              setT(tx + 1, baseY + y, tz + 1, B.JUNGLE_LOG, true);
            }
            for (let dy = -1; dy <= 1; dy++) {
              const rad = dy === 1 ? 3 : 4;
              for (let dx = -rad; dx <= rad + 1; dx++) {
                for (let dz = -rad; dz <= rad + 1; dz++) {
                  const d2 = (dx - 0.5) * (dx - 0.5) + (dz - 0.5) * (dz - 0.5);
                  if (d2 <= (rad + 0.5) * (rad + 0.5)) {
                    setT(tx + dx, baseY + h + dy, tz + dz, B.JUNGLE_LEAVES);
                    if (dy === -1 && d2 >= (rad - 0.5) * (rad - 0.5) && hashCoords(this.seed, tx + dx, tz + dz, 689) > 0.65) {
                      for (let vy = 1; vy <= 4; vy++) setT(tx + dx, baseY + h - 1 - vy, tz + dz, B.VINE);
                    }
                  }
                }
              }
            }
          } else if (variant === 2) {
            setT(tx, baseY, tz, B.JUNGLE_LOG, true);
            setT(tx, baseY + 1, tz, B.JUNGLE_LOG, true);
            for (let dy = 0; dy <= 1; dy++) {
              const rad = dy === 0 ? 2 : 1;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx * dx + dz * dz <= rad * rad + 1) setT(tx + dx, baseY + 1 + dy, tz + dz, B.JUNGLE_LEAVES);
                }
              }
            }
          } else {
            const h = 7 + varH * 2;
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, B.JUNGLE_LOG, true);
            for (let dy = -1; dy <= 1; dy++) {
              const rad = dy === 1 ? 2 : 3;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx * dx + dz * dz <= rad * rad + 1) {
                    setT(tx + dx, baseY + h + dy, tz + dz, B.JUNGLE_LEAVES);
                    if (dy === -1 && (Math.abs(dx) === rad || Math.abs(dz) === rad) && hashCoords(this.seed, tx + dx, tz + dz, 687) > 0.72) {
                      for (let vy = 1; vy <= 3; vy++) setT(tx + dx, baseY + h - 1 - vy, tz + dz, B.VINE);
                    }
                  }
                }
              }
            }
          }
        } else if (kind === 'oak' || kind === 'autumn') {
          const isBirch = hashCoords(this.seed, gx, gz, 641) > (kind === 'autumn' ? 0.52 : 0.65);
          const logB = isBirch ? B.BIRCH_LOG : B.OAK_LOG;
          const leafB = kind === 'autumn' ? B.AUTUMN_LEAVES : (isBirch ? B.BIRCH_LEAVES : B.OAK_LEAVES);
          const hasNest = !isBirch && hashCoords(this.seed, gx, gz, 685) > 0.90;

          if (variant === 1) {
            // Tall Great Oak / Slender High Birch (height 7-9, branching wide crown)
            const h = 7 + varH;
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, logB, true);
            if (!isBirch) {
              setT(tx + 1, baseY + h - 3, tz, logB, true);
              setT(tx - 1, baseY + h - 2, tz + 1, logB, true);
            }
            const maxR = isBirch ? 2 : 3;
            for (let dy = -2; dy <= 2; dy++) {
              const rad = dy === 2 ? 1 : (dy === 1 || dy === -2 ? maxR - 1 : maxR);
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx * dx + dz * dz <= rad * rad + 1) setT(tx + dx, baseY + h + dy - 1, tz + dz, leafB);
                }
              }
            }
            if (hasNest) setT(tx + 1, baseY + h - 4, tz, B.BEE_NEST, true);
          } else if (variant === 2) {
            // Compact Bushy Oak / Young Birch (height 3-4, wide low foliage)
            const h = 3 + (varH % 2);
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, logB, true);
            for (let dy = 0; dy <= 2; dy++) {
              const rad = dy === 2 ? 1 : 2;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad && dy > 0) continue;
                  setT(tx + dx, baseY + h + dy - 1, tz + dz, leafB);
                }
              }
            }
          } else {
            // Classic Oak / Birch (height 4-6)
            const h = 4 + varH;
            for (let y = 0; y < h; y++) setT(tx, baseY + y, tz, logB, true);
            for (let dy = -1; dy <= 2; dy++) {
              const rad = dy === 2 ? 1 : 2;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy >= 1 || hashCoords(this.seed, tx + dx, tz + dz, dy + 9) > 0.5)) continue;
                  setT(tx + dx, baseY + h + dy - 1, tz + dz, leafB);
                }
              }
            }
            if (hasNest) setT(tx + 1, baseY + h - 2, tz, B.BEE_NEST, true);
          }
        }
      }
    }
  }

  // Grow a planted sapling into a full oak, forked cherry blossom, or swamp cypress tree
  growSapling(wx, wy, wz, forceCherry = false) {
    const bio = this.getBiomeAt(wx, wz);
    const isSakura = forceCherry || bio.id === BIOME.SAKURA;
    if (isSakura) {
      const setWorldBlock = (bx, by, bz, id, overwrite = false) => {
        if (overwrite || this.getBlock(bx, by, bz) === B.AIR) this.setBlock(bx, by, bz, id);
      };
      this._stampCherryTree(setWorldBlock, wx, wy, wz, 6, Math.random() > 0.5 ? 1 : -1, Math.random() > 0.5 ? 1 : -1);
      return;
    }
    const isSwamp = bio.id === BIOME.SWAMP;
    const logB = isSwamp ? B.SWAMP_LOG : B.OAK_LOG;
    const leafB = isSwamp ? B.SWAMP_LEAVES : B.OAK_LEAVES;
    const h = 5;
    for (let y = 0; y < h; y++) this.setBlock(wx, wy + y, wz, logB);
    for (let dy = -1; dy <= 2; dy++) {
      const rad = dy === 2 ? 1 : 2;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && dy > 0) continue;
          if (this.getBlock(wx + dx, wy + h + dy - 1, wz + dz) === B.AIR) {
            this.setBlock(wx + dx, wy + h + dy - 1, wz + dz, leafB);
          }
        }
      }
    }
  }

  // Live world simulation tick: flowing water, flowing lava, fire spread, crops, Frosted Ice decay, Redstone timers & Weather!
  tickWorld(dt) {
    this._tickFluids(dt);
    this._tickLava(dt);
    this._tickFire(dt);
    this._tickMelons(dt);
    this._tickCropsAndFarmland(dt);
    this._tickFrostedIce(dt);
    this._tickRedstoneTimers(dt);
    this._tickWeather(dt);
  }

  // Compute horizontal flow vector for flowing water (drives downstream push on physical dropped items!)
  getWaterFlowVector(wx, wy, wz) {
    if (this.getBlock(wx, wy, wz) !== B.WATER) return { x: 0, z: 0 };
    const m = this.getMeta(wx, wy, wz);
    const curEff = m === 8 ? 0 : m;
    let fx = 0, fz = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nb = this.getBlock(wx + dx, wy, wz + dz);
      if (nb === B.WATER) {
        const nm = this.getMeta(wx + dx, wy, wz + dz);
        const nbEff = nm === 8 ? 0 : nm;
        if (nbEff > curEff) { fx += dx; fz += dz; }
        else if (nbEff < curEff) { fx -= dx; fz -= dz; }
      } else if (nb === B.AIR) {
        // Flowing toward drop-off
        if (this.getBlock(wx + dx, wy - 1, wz + dz) === B.WATER || this.getBlock(wx + dx, wy - 1, wz + dz) === B.AIR) {
          fx += dx * 0.6;
          fz += dz * 0.6;
        }
      }
    }
    const len = Math.hypot(fx, fz);
    if (len > 0.001) return { x: fx / len, z: fz / len };
    return { x: 0, z: 0 };
  }

  _tickFrostedIce(dt) {
    if (this.frostedIce.size === 0) return;
    for (const [k, st] of Array.from(this.frostedIce.entries())) {
      const [wx, wy, wz] = k.split(',').map(Number);
      if (this.getBlock(wx, wy, wz) !== B.FROSTED_ICE) {
        this.frostedIce.delete(k);
        continue;
      }
      st.timer -= dt;
      if (st.timer <= 0) {
        st.stage = (st.stage || 0) + 1;
        if (st.stage >= 3) {
          this.frostedIce.delete(k);
          this.setBlock(wx, wy, wz, B.WATER, true, 0);
        } else {
          st.timer = 1.8 + Math.random() * 2.0;
          this.setMeta(wx, wy, wz, st.stage & 3, true);
        }
      }
    }
  }

  setWeather(state) {
    if (state !== 'clear' && state !== 'rain' && state !== 'thunder') return;
    this.weather.state = state;
    this.weather.timer = state === 'clear' ? (300 + Math.random() * 240) : (120 + Math.random() * 140);
    this.weather.intensity = state === 'clear' ? 0 : (state === 'thunder' ? 1.0 : 0.72);
  }

  _tickWeather(dt) {
    const w = this.weather;
    w.timer -= dt;
    if (w.timer <= 0) {
      if (w.state === 'clear') {
        const next = Math.random() < 0.38 ? 'thunder' : 'rain';
        w.state = next;
        w.timer = 110 + Math.random() * 130;
      } else {
        w.state = 'clear';
        w.timer = 280 + Math.random() * 260;
      }
    }
    const target = w.state === 'clear' ? 0 : (w.state === 'thunder' ? 1.0 : 0.72);
    w.intensity += (target - w.intensity) * Math.min(1, dt * 1.4);
    if (w.flashTimer > 0) w.flashTimer = Math.max(0, w.flashTimer - dt);

    // Decay active lightning bolts
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].age += dt;
      if (this.lightningBolts[i].age >= this.lightningBolts[i].duration) {
        this.lightningBolts.splice(i, 1);
      }
    }
  }

  spawnLightningBolt(x, y, z) {
    this.lightningBolts.push({ x, y, z, age: 0, duration: 0.45, seed: Math.random() * 1000 });
    this.weather.flashTimer = 0.38;
    // Briefly ignite ground fire under lightning strike if air above solid non-water block
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    if (this.getBlock(bx, by, bz) === B.AIR && isOpaqueBlock(this.getBlock(bx, by - 1, bz))) {
      this.setBlock(bx, by, bz, B.FIRE, true, 0);
    }
    if (this.onPlaySound) this.onPlaySound('thunder');
  }

  // ===================== DETERMINISTIC BASIC REDSTONE CIRCUIT ENGINE =====================
  toggleLever(wx, wy, wz) {
    if (this.getBlock(wx, wy, wz) !== B.LEVER) return false;
    const m = this.getMeta(wx, wy, wz);
    const nextOn = (m & 8) === 0;
    const nextMeta = nextOn ? (m | 8) : (m & ~8);
    this.setMeta(wx, wy, wz, nextMeta, true);
    this.updateRedstoneAround(wx, wy, wz);
    if (this.onPlaySound) this.onPlaySound('redstoneClick', nextOn ? 1.1 : 0.85);
    return nextOn;
  }

  pressButton(wx, wy, wz) {
    const id = this.getBlock(wx, wy, wz);
    if (id !== B.STONE_BUTTON && id !== B.WOODEN_BUTTON) return false;
    const m = this.getMeta(wx, wy, wz);
    if ((m & 8) !== 0) return false;
    this.setMeta(wx, wy, wz, m | 8, true);
    const dur = id === B.STONE_BUTTON ? 1.0 : 1.5;
    this.redstoneTimers.set(`${wx},${wy},${wz}`, { timer: dur, kind: 'button' });
    this.updateRedstoneAround(wx, wy, wz);
    if (this.onPlaySound) this.onPlaySound('redstoneClick', 1.18);
    return true;
  }

  cycleRepeater(wx, wy, wz) {
    const id = this.getBlock(wx, wy, wz);
    if (id !== B.REDSTONE_REPEATER && id !== B.REDSTONE_REPEATER_ON) return -1;
    const m = this.getMeta(wx, wy, wz);
    const facing = m & 3;
    const nextDelay = (((m >> 2) & 3) + 1) & 3;
    this.setMeta(wx, wy, wz, facing | (nextDelay << 2), true);
    if (this.onPlaySound) this.onPlaySound('redstoneClick', 0.95 + nextDelay * 0.08);
    return nextDelay;
  }

  setPressurePlateActive(wx, wy, wz, active) {
    const id = this.getBlock(wx, wy, wz);
    if (id !== B.PRESSURE_PLATE && id !== B.WOODEN_PRESSURE_PLATE) return false;
    const m = this.getMeta(wx, wy, wz);
    const wasOn = (m & 8) !== 0;
    if (wasOn === active) return false;
    this.setMeta(wx, wy, wz, active ? (m | 8) : (m & ~8), true);
    this.updateRedstoneAround(wx, wy, wz);
    if (this.onPlaySound) this.onPlaySound('redstoneClick', active ? 1.12 : 0.82);
    return true;
  }

  _tickRedstoneTimers(dt) {
    if (this.redstoneTimers.size === 0) return;
    for (const [k, st] of Array.from(this.redstoneTimers.entries())) {
      st.timer -= dt;
      if (st.timer > 0) continue;
      this.redstoneTimers.delete(k);
      const [wx, wy, wz] = k.split(',').map(Number);
      const id = this.getBlock(wx, wy, wz);
      if (st.kind === 'button') {
        if (id === B.STONE_BUTTON || id === B.WOODEN_BUTTON) {
          const m = this.getMeta(wx, wy, wz);
          if ((m & 8) !== 0) {
            this.setMeta(wx, wy, wz, m & ~8, true);
            this.updateRedstoneAround(wx, wy, wz);
            if (this.onPlaySound) this.onPlaySound('redstoneClick', 0.82);
          }
        }
      } else if (st.kind === 'repeater') {
        if (id === B.REDSTONE_REPEATER || id === B.REDSTONE_REPEATER_ON) {
          const m = this.getMeta(wx, wy, wz);
          const wantId = st.targetOn ? B.REDSTONE_REPEATER_ON : B.REDSTONE_REPEATER;
          if (id !== wantId) {
            this._redstoneUpdateDepth++;
            try {
              this.setBlock(wx, wy, wz, wantId, true, m);
            } finally {
              this._redstoneUpdateDepth--;
            }
            this.updateRedstoneAround(wx, wy, wz);
          }
        }
      }
    }
  }

  _isDirectEmitter(id, meta) {
    if (id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH) return true;
    if (id === B.LEVER || id === B.STONE_BUTTON || id === B.WOODEN_BUTTON ||
      id === B.PRESSURE_PLATE || id === B.WOODEN_PRESSURE_PLATE) {
      return (meta & 8) !== 0;
    }
    return false;
  }

  _isRepeaterPointingInto(rx, ry, rz, tx, ty, tz) {
    if (ry !== ty) return false;
    if (this.getBlock(rx, ry, rz) !== B.REDSTONE_REPEATER_ON) return false;
    const f = this.getMeta(rx, ry, rz) & 3;
    const [dx, dz] = FRONT_DIRS[f];
    return (rx + dx === tx && rz + dz === tz);
  }

  // Power delivered directly into a solid opaque block:
  // includeWeakWire=false -> STRONG power only (Levers, Buttons, Plates, Torches, Repeaters, Redstone Block) — feeds wires & components
  // includeWeakWire=true  -> STRONG + WEAK wire power — feeds Lamps, NOT-gate Torches, Repeaters, Pistons, Doors, TNT (NEVER wires!)
  _getSolidBlockStrongPower(wx, wy, wz, ignoreKey = null, includeWeakWire = false) {
    const bid = this.getBlock(wx, wy, wz);
    if (bid === B.REDSTONE_BLOCK) return 15;
    if (!isOpaqueBlock(bid)) return 0;
    let maxP = 0;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const nx = wx + dx, ny = wy + dy, nz = wz + dz;
      const nk = `${nx},${ny},${nz}`;
      if (ignoreKey && nk === ignoreKey) continue;
      const nid = this.getBlock(nx, ny, nz);
      const nm = this.getMeta(nx, ny, nz);
      if (nid === B.LEVER || nid === B.STONE_BUTTON || nid === B.WOODEN_BUTTON) {
        if ((nm & 8) !== 0) return 15;
      } else if ((nid === B.PRESSURE_PLATE || nid === B.WOODEN_PRESSURE_PLATE) && dy === 1) {
        if ((nm & 8) !== 0) return 15;
      } else if (nid === B.REDSTONE_TORCH && dy === -1) {
        return 15;
      } else if (nid === B.REDSTONE_REPEATER_ON && dy === 0 && this._isRepeaterPointingInto(nx, ny, nz, wx, wy, wz)) {
        return 15;
      } else if (includeWeakWire && nid === B.REDSTONE_WIRE && (dy === 1 || dy === 0)) {
        if (nm > maxP) maxP = nm;
      }
    }
    return maxP;
  }

  // Effective redstone power (0..15) received by a component block at (wx, wy, wz)
  getRedstonePowerAt(wx, wy, wz, ignoreKey = null) {
    let maxP = 0;
    const selfId = this.getBlock(wx, wy, wz);
    if (this._isDirectEmitter(selfId, this.getMeta(wx, wy, wz))) return 15;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const nx = wx + dx, ny = wy + dy, nz = wz + dz;
      const nk = `${nx},${ny},${nz}`;
      if (ignoreKey && nk === ignoreKey) continue;
      const nid = this.getBlock(nx, ny, nz);
      const nm = this.getMeta(nx, ny, nz);
      if (this._isDirectEmitter(nid, nm)) return 15;
      if (nid === B.REDSTONE_WIRE && nm > maxP) maxP = nm;
      else if (nid === B.REDSTONE_REPEATER_ON && dy === 0 && this._isRepeaterPointingInto(nx, ny, nz, wx, wy, wz)) return 15;
      else if (isOpaqueBlock(nid)) {
        const sp = this._getSolidBlockStrongPower(nx, ny, nz, ignoreKey, true);
        if (sp > maxP) maxP = sp;
      }
    }
    return maxP;
  }

  _isRedstoneReactive(id) {
    return isRedstoneBlock(id) || id === B.TNT || id === B.DOOR_CLOSED || id === B.DOOR_OPEN;
  }

  _isMovableByPiston(bid) {
    if (bid === B.AIR) return true;
    if (bid === B.BEDROCK || bid === B.OBSIDIAN || bid === B.CHEST || bid === B.ENCHANT_TABLE ||
      bid === B.SPAWNER || bid === B.PISTON_HEAD || isSmeltingStationBlock(bid) ||
      isAnvilBlock(bid) || isBedBlock(bid) || bid === B.WATER || bid === B.LAVA) {
      return false;
    }
    return true;
  }

  _tryOperatePiston(px, py, pz, wantExtended) {
    const id = this.getBlock(px, py, pz);
    if (id !== B.PISTON && id !== B.STICKY_PISTON) return false;
    const sticky = id === B.STICKY_PISTON;
    const m = this.getMeta(px, py, pz);
    const facing = m & 3;
    const isExtended = (m & 4) !== 0;
    if (isExtended === wantExtended) return false;
    const [dx, dz] = FRONT_DIRS[facing];
    const hx = px + dx, hz = pz + dz;

    if (wantExtended) {
      // Gather push chain up to 12 movable blocks
      const chain = [];
      let cx = hx, cz = hz;
      for (let i = 0; i < 12; i++) {
        const bid = this.getBlock(cx, py, cz);
        if (bid === B.AIR) break;
        if (!this._isMovableByPiston(bid)) return false;
        // Never push an already-extended piston
        if ((bid === B.PISTON || bid === B.STICKY_PISTON) && (this.getMeta(cx, py, cz) & 4) !== 0) return false;
        chain.push({ x: cx, z: cz, id: bid, meta: this.getMeta(cx, py, cz) });
        cx += dx;
        cz += dz;
      }
      if (this.getBlock(cx, py, cz) !== B.AIR) return false; // exceeded 12-block limit!

      // Push blocks back-to-front cleanly
      for (let i = chain.length - 1; i >= 0; i--) {
        const b = chain[i];
        this.setBlock(b.x + dx, py, b.z + dz, b.id, true, b.meta);
      }
      this.setBlock(hx, py, hz, B.PISTON_HEAD, true, facing | (sticky ? 8 : 0));
      this.setMeta(px, py, pz, facing | 4, true);
      if (this.onPlaySound) this.onPlaySound('pistonMove', 1.0);
      return true;
    } else {
      // Retract piston head
      if (this.getBlock(hx, py, hz) === B.PISTON_HEAD) {
        this.setBlock(hx, py, hz, B.AIR, true, 0);
      }
      this.setMeta(px, py, pz, facing, true);
      // Sticky Piston pulls attached block 1 step back if movable!
      if (sticky) {
        const pullX = hx + dx, pullZ = hz + dz;
        const pullId = this.getBlock(pullX, py, pullZ);
        if (pullId !== B.AIR && this._isMovableByPiston(pullId)) {
          if (!((pullId === B.PISTON || pullId === B.STICKY_PISTON) && (this.getMeta(pullX, py, pullZ) & 4) !== 0)) {
            const pullMeta = this.getMeta(pullX, py, pullZ);
            this.setBlock(hx, py, hz, pullId, true, pullMeta);
            this.setBlock(pullX, py, pullZ, B.AIR, true, 0);
          }
        }
      }
      if (this.onPlaySound) this.onPlaySound('pistonMove', 0.82);
      return true;
    }
  }

  // Deterministic bounded BFS Redstone signal solver (signal 15 -> 0, loop-safe cap <= 512 nodes)
  updateRedstoneAround(originX, originY, originZ) {
    if (this._redstoneUpdateDepth > 0) return;
    this._redstoneUpdateDepth++;
    try {
      const MAX_NODES = 512;
      const wires = new Map();
      const components = new Map();
      const visited = new Set();
      const queue = [];

      // Seed local 5x5x5 neighborhood around changed block
      for (let dy = -2; dy <= 2; dy++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = originX + dx, ny = originY + dy, nz = originZ + dz;
            const id = this.getBlock(nx, ny, nz);
            if (this._isRedstoneReactive(id)) {
              const k = `${nx},${ny},${nz}`;
              if (!visited.has(k)) {
                visited.add(k);
                queue.push([nx, ny, nz]);
              }
            }
          }
        }
      }

      // BFS collect connected redstone wires and adjacent devices (capped at MAX_NODES)
      let head = 0;
      while (head < queue.length && visited.size < MAX_NODES) {
        const [x, y, z] = queue[head++];
        const id = this.getBlock(x, y, z);
        const k = `${x},${y},${z}`;
        if (id === B.REDSTONE_WIRE) {
          wires.set(k, { x, y, z, power: 0 });
        } else if (this._isRedstoneReactive(id)) {
          components.set(k, { x, y, z, id });
        }

        // Expand along wires (including 1-block stair steps) and direct redstone neighbors
        const stepDirs = id === B.REDSTONE_WIRE
          ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0],
             [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1]]
          : [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        for (const [dx, dy, dz] of stepDirs) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          const nk = `${nx},${ny},${nz}`;
          if (visited.has(nk)) continue;
          const nid = this.getBlock(nx, ny, nz);
          if (this._isRedstoneReactive(nid)) {
            visited.add(nk);
            queue.push([nx, ny, nz]);
          } else if (isOpaqueBlock(nid) && (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) === 1)) {
            // Check 1 hop through solid opaque blocks so powered blocks drive torches/lamps/pistons/TNT/doors/wires on the far side!
            for (const [sx, sy, sz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
              const bx = nx + sx, by = ny + sy, bz = nz + sz;
              const bk = `${bx},${by},${bz}`;
              if (visited.has(bk)) continue;
              if (this._isRedstoneReactive(this.getBlock(bx, by, bz))) {
                visited.add(bk);
                queue.push([bx, by, bz]);
              }
            }
          }
        }
      }

      // Iterate up to 4 bounded passes so NOT-gate Redstone Torch inversions immediately settle downstream wires!
      for (let pass = 0; pass < 4; pass++) {
        // 1. Solve wire strengths (15 -> 0) via deterministic descending buckets (strong power ONLY — never self-latch!)
        const buckets = Array.from({ length: 16 }, () => []);
        for (const w of wires.values()) {
          let p = 0;
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const nx = w.x + dx, ny = w.y + dy, nz = w.z + dz;
            const nid = this.getBlock(nx, ny, nz);
            const nm = this.getMeta(nx, ny, nz);
            if (this._isDirectEmitter(nid, nm)) { p = 15; break; }
            if (nid === B.REDSTONE_REPEATER_ON && dy === 0 && this._isRepeaterPointingInto(nx, ny, nz, w.x, w.y, w.z)) { p = 15; break; }
            if (isOpaqueBlock(nid)) {
              const sp = this._getSolidBlockStrongPower(nx, ny, nz, null, false);
              if (sp === 15) { p = 15; break; }
            }
          }
          w.power = p;
          if (p > 0) buckets[p].push(w);
        }

        for (let lvl = 15; lvl >= 2; lvl--) {
          const list = buckets[lvl];
          for (let i = 0; i < list.length; i++) {
            const w = list[i];
            if (w.power !== lvl) continue;
            const nextP = lvl - 1;
            const wireSteps = [
              [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
              [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1],
              [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1],
            ];
            for (const [dx, dy, dz] of wireSteps) {
              const nk = `${w.x + dx},${w.y + dy},${w.z + dz}`;
              const nw = wires.get(nk);
              if (nw && nextP > nw.power) {
                nw.power = nextP;
                buckets[nextP].push(nw);
              }
            }
          }
        }

        // Write updated power meta to all wires
        for (const w of wires.values()) {
          if (this.getMeta(w.x, w.y, w.z) !== w.power) {
            this.setMeta(w.x, w.y, w.z, w.power, true);
          }
        }

        // 2. Evaluate NOT-gate Torches, Repeaters, Lamps, Doors, Pistons & TNT
        let torchChanged = false;
        for (const [k, comp] of components.entries()) {
          const { x, y, z } = comp;
          const id = this.getBlock(x, y, z);

          if (id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF) {
            // NOT gate: invert when supporting block below is powered (strong OR weak wire) by something other than this torch!
            const belowPower = this._getSolidBlockStrongPower(x, y - 1, z, k, true);
            const wantId = belowPower > 0 ? B.REDSTONE_TORCH_OFF : B.REDSTONE_TORCH;
            if (id !== wantId) {
              this.setBlock(x, y, z, wantId, true, 0);
              torchChanged = true;
            }
          } else if (id === B.REDSTONE_REPEATER || id === B.REDSTONE_REPEATER_ON) {
            const m = this.getMeta(x, y, z);
            const f = m & 3;
            const [dx, dz] = FRONT_DIRS[f];
            const inX = x - dx, inZ = z - dz;
            const inId = this.getBlock(inX, y, inZ);
            const inMeta = this.getMeta(inX, y, inZ);
            let inputPow = 0;
            if (inId === B.REDSTONE_WIRE) inputPow = inMeta;
            else if (this._isDirectEmitter(inId, inMeta)) inputPow = 15;
            else if (inId === B.REDSTONE_REPEATER_ON && this._isRepeaterPointingInto(inX, y, inZ, x, y, z)) inputPow = 15;
            else if (isOpaqueBlock(inId)) inputPow = this._getSolidBlockStrongPower(inX, y, inZ, null, true);

            const wantOn = inputPow > 0;
            const curOn = id === B.REDSTONE_REPEATER_ON;
            if (wantOn !== curOn) {
              const existing = this.redstoneTimers.get(k);
              if (!existing || existing.targetOn !== wantOn) {
                const delay = ([0.1, 0.2, 0.3, 0.4])[(m >> 2) & 3];
                this.redstoneTimers.set(k, { timer: delay, kind: 'repeater', targetOn: wantOn });
              }
            }
          } else if (id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_LIT) {
            const wantLit = this.getRedstonePowerAt(x, y, z) > 0;
            const wantId = wantLit ? B.REDSTONE_LAMP_LIT : B.REDSTONE_LAMP;
            if (id !== wantId) this.setBlock(x, y, z, wantId, true, 0);
          } else if (id === B.TNT) {
            if (this.getRedstonePowerAt(x, y, z) > 0 && this.onIgniteTNT) {
              this.onIgniteTNT(x, y, z, 4.0);
            }
          } else if (id === B.DOOR_CLOSED || id === B.DOOR_OPEN) {
            const powered = this.getRedstonePowerAt(x, y, z) > 0;
            const wantBottom = powered ? B.DOOR_OPEN : B.DOOR_CLOSED;
            const wantTop = powered ? B.DOOR_TOP_OPEN : B.DOOR_TOP_CLOSED;
            if (id !== wantBottom) {
              this.setBlock(x, y, z, wantBottom, true, 0);
              const top = this.getBlock(x, y + 1, z);
              if (top === B.DOOR_TOP_CLOSED || top === B.DOOR_TOP_OPEN) {
                this.setBlock(x, y + 1, z, wantTop, true, 0);
              }
              if (this.onPlaySound) this.onPlaySound('redstoneClick', powered ? 1.05 : 0.85);
            }
          } else if (id === B.PISTON || id === B.STICKY_PISTON) {
            const powered = this.getRedstonePowerAt(x, y, z) > 0;
            this._tryOperatePiston(x, y, z, powered);
          }
        }

        if (!torchChanged) break;
      }
    } finally {
      this._redstoneUpdateDepth--;
    }
  }

  // Authentic Minecraft 4-block water hydration radius check (same Y or 1 block higher)
  isFarmlandHydrated(wx, wy, wz) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (this.getBlock(wx + dx, wy + dy, wz + dz) === B.WATER) return true;
        }
      }
    }
    return false;
  }

  _uprootCropAt(wx, wy, wz) {
    const cid = this.getBlock(wx, wy, wz);
    if (!isStagedCropBlock(cid) && cid !== B.MELON_STEM) return false;
    const def = BLOCKS[cid];
    const stage = this.getMeta(wx, wy, wz) & 7;
    this.setBlock(wx, wy, wz, B.AIR, true, 0);
    if (def && def.drop && def.drop !== B.AIR) {
      const cnt = (cid === B.MELON_STEM || stage < 7) ? 1 : (def.dropCount || 2);
      this.spawnDroppedItem(wx + 0.5, wy + 0.35, wz + 0.5, { id: def.drop, count: cnt }, { pickupDelay: 0.35 });
    }
    return true;
  }

  // Authentic Farmland Trampling: repeated jump landings (2 landings) or high fall (>1.5m) reverts FARMLAND -> DIRT and uproots crops!
  recordFarmlandTrample(wx, wy, wz, weight = 1, renderer = null, audio = null) {
    if (this.getBlock(wx, wy, wz) !== B.FARMLAND) return false;
    const key = `${wx},${wy},${wz}`;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.farmlandTrample.get(key);
    const hits = (prev && (now - prev.time) < 8000) ? (prev.hits + weight) : weight;
    if (hits < 2) {
      this.farmlandTrample.set(key, { hits, time: now });
      renderer?.spawnBlockParticles?.(wx, wy, wz, B.DIRT, 4);
      audio?.playStep?.(MAT.GRASS);
      return false;
    }
    this.farmlandTrample.delete(key);
    audio?.playBreak?.(MAT.GRASS);
    renderer?.spawnBlockParticles?.(wx, wy, wz, B.DIRT, 14);
    // setBlock to B.DIRT automatically uproots and drops any crop sitting on (wx, wy + 1, wz)!
    this.setBlock(wx, wy, wz, B.DIRT, true, 0);
    return true;
  }

  _tickCropsAndFarmland(dt) {
    this._cropTimer += dt;
    if (this._cropTimer < 0.6) return;
    const stepDt = this._cropTimer;
    this._cropTimer = 0;

    // 1. Advance all actively tracked planted crops (stages 0 -> 7, boosted by hydration & light!)
    for (const [key, st] of Array.from(this.growingCrops.entries())) {
      const [wx, wy, wz] = key.split(',').map(Number);
      const cid = this.getBlock(wx, wy, wz);
      if (!isStagedCropBlock(cid)) {
        this.growingCrops.delete(key);
        continue;
      }
      const soil = this.getBlock(wx, wy - 1, wz);
      const validSoil = cid === B.CROP_RICE ? (soil === B.FARMLAND || soil === B.MUD) : (soil === B.FARMLAND);
      if (!validSoil) {
        this.growingCrops.delete(key);
        this._uprootCropAt(wx, wy, wz);
        continue;
      }
      let hydrated = soil === B.MUD;
      if (soil === B.FARMLAND) {
        hydrated = this.isFarmlandHydrated(wx, wy - 1, wz);
        const curSoilMeta = this.getMeta(wx, wy - 1, wz);
        const wantMeta = hydrated ? 1 : 0;
        if ((curSoilMeta & 1) !== wantMeta) {
          this.setMeta(wx, wy - 1, wz, wantMeta, true);
        }
      }
      const lp = this.getLightPacked(wx, wy, wz);
      const lightLvl = Math.max(lp >> 4, lp & 15);
      if (lightLvl < 7) continue;

      const stage = this.getMeta(wx, wy, wz) & 7;
      if (stage >= 7) {
        this.growingCrops.delete(key);
        continue;
      }
      const lightMult = lightLvl >= 12 ? 1.25 : 0.85;
      const hydMult = hydrated ? 2.4 : 1.0;
      st.timer += stepDt * lightMult * hydMult;
      const stageDuration = 14.0; // ~5.8s/stage when hydrated+lit (~41s full growth); ~14s/stage when dry
      if (st.timer >= stageDuration) {
        st.timer -= stageDuration;
        const nextStage = Math.min(7, stage + 1);
        this.setMeta(wx, wy, wz, nextStage, true);
        if (nextStage >= 7) this.growingCrops.delete(key);
      }
    }

    // 2. Sync dry farmland hydration & gently revert unplanted dry farmland back into Dirt over time
    for (const [key, st] of Array.from(this.dryFarmland.entries())) {
      const [wx, wy, wz] = key.split(',').map(Number);
      if (this.getBlock(wx, wy, wz) !== B.FARMLAND) {
        this.dryFarmland.delete(key);
        continue;
      }
      if (this.isFarmlandHydrated(wx, wy, wz)) {
        this.setMeta(wx, wy, wz, 1, true);
        this.dryFarmland.delete(key);
        continue;
      }
      const above = this.getBlock(wx, wy + 1, wz);
      if (isStagedCropBlock(above) || above === B.MELON_STEM) {
        st.timer = 0;
        continue;
      }
      st.timer += stepDt;
      if (st.timer >= 36.0) {
        this.dryFarmland.delete(key);
        this.setBlock(wx, wy, wz, B.DIRT, true, 0);
      }
    }

    // 3. Random chunk growth ticks across loaded chunks (grows village crops, sugarcane & bamboo gradually!)
    const loaded = Array.from(this.chunks.values());
    if (loaded.length === 0) return;
    const chunksToTick = Math.min(6, loaded.length);
    for (let ci = 0; ci < chunksToTick; ci++) {
      const ch = loaded[this._farmTickCursor % loaded.length];
      this._farmTickCursor = (this._farmTickCursor + 1) % loaded.length;
      if (!ch || !ch.generated) continue;
      const baseX = ch.cx * CHUNK_SIZE;
      const baseZ = ch.cz * CHUNK_SIZE;
      for (let s = 0; s < 10; s++) {
        const lx = (Math.random() * CHUNK_SIZE) | 0;
        const lz = (Math.random() * CHUNK_SIZE) | 0;
        const surfY = ch.heightMap[lz * CHUNK_SIZE + lx] || SEA_LEVEL;
        const y0 = Math.max(2, surfY - 2);
        const y1 = Math.min(CHUNK_HEIGHT - 3, surfY + 4);
        for (let y = y0; y <= y1; y++) {
          const id = ch.blocks[bIdx(lx, y, lz)];
          if (isStagedCropBlock(id)) {
            const stg = ch.meta[bIdx(lx, y, lz)] & 7;
            if (stg < 7) {
              const wx = baseX + lx, wz = baseZ + lz;
              const k = `${wx},${y},${wz}`;
              if (!this.growingCrops.has(k)) this.growingCrops.set(k, { timer: 0 });
            }
          } else if (id === B.SUGARCANE && ch.blocks[bIdx(lx, y + 1, lz)] === B.AIR) {
            // Sugar Cane grows up to 3 blocks tall naturally
            const wx = baseX + lx, wz = baseZ + lz;
            let stalkH = 1;
            while (stalkH < 4 && this.getBlock(wx, y - stalkH, wz) === B.SUGARCANE) stalkH++;
            if (stalkH < 3 && Math.random() < 0.08) {
              this.setBlock(wx, y + 1, wz, B.SUGARCANE, true, 0);
            }
          } else if (id === B.BAMBOO && y > SEA_LEVEL && ch.blocks[bIdx(lx, y + 1, lz)] === B.AIR) {
            // Land Bamboo grows gradually up to 7 blocks tall
            const wx = baseX + lx, wz = baseZ + lz;
            let stalkH = 1;
            while (stalkH < 8 && this.getBlock(wx, y - stalkH, wz) === B.BAMBOO) stalkH++;
            if (stalkH < 7 && Math.random() < 0.06) {
              this.setBlock(wx, y + 1, wz, B.BAMBOO, true, 0);
            }
          }
        }
      }
    }
  }

  _tickFluids(dt) {
    if (this.fluidQueue.length === 0) return;
    this._fluidTimer += dt;
    if (this._fluidTimer < 0.16) return;
    this._fluidTimer = 0;

    const batch = this.fluidQueue.splice(0, 64);
    for (let i = 0; i < batch.length; i++) {
      const [wx, wy, wz] = batch[i];
      this._fluidPending.delete(`${wx},${wy},${wz}`);
      if (this.getBlock(wx, wy, wz) !== B.WATER) continue;
      const meta = this.getMeta(wx, wy, wz);

      // 1. Validate flowing/falling water still has a supply; otherwise recede!
      if (meta === 8) {
        if (this.getBlock(wx, wy + 1, wz) !== B.WATER) {
          this.setBlock(wx, wy, wz, B.AIR, true, 0);
          continue;
        }
      } else if (meta >= 1 && meta <= 7) {
        let minNb = 99;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.getBlock(wx + dx, wy, wz + dz) === B.WATER) {
            const nm = this.getMeta(wx + dx, wy, wz + dz);
            const eff = nm === 8 ? 0 : nm;
            if (eff < minNb) minNb = eff;
          }
        }
        const expected = minNb + 1;
        if (expected > 7) {
          this.setBlock(wx, wy, wz, B.AIR, true, 0);
          continue;
        }
        if (expected > meta) {
          this.setMeta(wx, wy, wz, expected, true);
          this._enqueueFluid(wx, wy, wz);
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            if (this.getBlock(wx + dx, wy + dy, wz + dz) === B.WATER) {
              this._enqueueFluid(wx + dx, wy + dy, wz + dz);
            }
          }
          continue;
        }
      }

      // 2. Cascade straight downward into open air/replaceable blocks, OR hit Lava directly -> Obsidian!
      const below = wy > 1 ? this.getBlock(wx, wy - 1, wz) : B.BEDROCK;
      let flowedDown = false;
      if (wy > 1 && below === B.LAVA) {
        this._triggerFluidReaction(wx, wy - 1, wz, B.OBSIDIAN);
        continue;
      } else if (wy > 1 && this._isWaterReplaceable(below)) {
        this.setBlock(wx, wy - 1, wz, B.WATER, true, 8);
        flowedDown = true;
      } else if (wy > 1 && below === B.WATER && this.getMeta(wx, wy - 1, wz) !== 0 && this.getMeta(wx, wy - 1, wz) !== 8) {
        this.setMeta(wx, wy - 1, wz, 8, true);
        this._enqueueFluid(wx, wy - 1, wz);
      }

      // 3. Spill sideways! Source blocks (meta=0) ALWAYS spill sideways when a side wall is mined;
      //    flowing/falling water spills horizontally once supported below!
      const canSpreadHorizontal = (meta === 0) ||
        (meta === 8 && below !== B.AIR && below !== B.WATER) ||
        (meta >= 1 && meta < 7 && !flowedDown && below !== B.WATER);
      if (canSpreadHorizontal) {
        const nextMeta = (meta === 0 || meta === 8) ? 1 : (meta + 1);
        if (nextMeta <= 7) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = wx + dx, nz = wz + dz;
            const nb = this.getBlock(nx, wy, nz);
            if (nb === B.LAVA) {
              const lavaMeta = this.getMeta(nx, wy, nz);
              if (meta === 0 && lavaMeta === 0) {
                // Direct source-to-source contact -> Obsidian!
                this._triggerFluidReaction(nx, wy, nz, B.OBSIDIAN);
              } else if (lavaMeta > 0) {
                // Meeting sideways with flowing lava -> Stone!
                this._triggerFluidReaction(nx, wy, nz, B.STONE);
              } else {
                // Flowing water meeting lava from the side -> Stone!
                this._triggerFluidReaction(wx, wy, wz, B.STONE);
                break;
              }
            } else if (this._isWaterReplaceable(nb)) {
              this.setBlock(nx, wy, nz, B.WATER, true, nextMeta);
            } else if (nb === B.WATER) {
              const nm = this.getMeta(nx, wy, nz);
              if (nm > nextMeta && nm !== 8) {
                this.setMeta(nx, wy, nz, nextMeta, true);
                this._enqueueFluid(nx, wy, nz);
              }
            }
          }
        }
      }
    }
  }

  _tickLava(dt) {
    if (this.lavaQueue.length === 0) return;
    this._lavaTimer += dt;
    if (this._lavaTimer < 0.36) return;
    this._lavaTimer = 0;

    const MAX_LAVA_SPREAD = 4;
    const batch = this.lavaQueue.splice(0, 48);
    for (let i = 0; i < batch.length; i++) {
      const [wx, wy, wz] = batch[i];
      this._lavaPending.delete(`${wx},${wy},${wz}`);
      if (this.getBlock(wx, wy, wz) !== B.LAVA) continue;
      const meta = this.getMeta(wx, wy, wz);

      // 1. Validate flowing/falling lava still has a supply; otherwise recede!
      if (meta === 8) {
        if (this.getBlock(wx, wy + 1, wz) !== B.LAVA) {
          this.setBlock(wx, wy, wz, B.AIR, true, 0);
          continue;
        }
      } else if (meta >= 1 && meta <= MAX_LAVA_SPREAD) {
        let minNb = 99;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.getBlock(wx + dx, wy, wz + dz) === B.LAVA) {
            const nm = this.getMeta(wx + dx, wy, wz + dz);
            const eff = nm === 8 ? 0 : nm;
            if (eff < minNb) minNb = eff;
          }
        }
        const expected = minNb + 1;
        if (expected > MAX_LAVA_SPREAD) {
          this.setBlock(wx, wy, wz, B.AIR, true, 0);
          continue;
        }
        if (expected > meta) {
          this.setMeta(wx, wy, wz, expected, true);
          this._enqueueLava(wx, wy, wz);
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            if (this.getBlock(wx + dx, wy + dy, wz + dz) === B.LAVA) {
              this._enqueueLava(wx + dx, wy + dy, wz + dz);
            }
          }
          continue;
        }
      }

      // 2. Cascade downward into air/replaceable blocks, OR drop directly onto Water -> Obsidian!
      const below = wy > 1 ? this.getBlock(wx, wy - 1, wz) : B.BEDROCK;
      let flowedDown = false;
      if (wy > 1 && below === B.WATER) {
        this._triggerFluidReaction(wx, wy - 1, wz, B.OBSIDIAN);
        continue;
      } else if (wy > 1 && this._isWaterReplaceable(below)) {
        this.setBlock(wx, wy - 1, wz, B.LAVA, true, 8);
        flowedDown = true;
      } else if (wy > 1 && below === B.LAVA && this.getMeta(wx, wy - 1, wz) !== 0 && this.getMeta(wx, wy - 1, wz) !== 8) {
        this.setMeta(wx, wy - 1, wz, 8, true);
        this._enqueueLava(wx, wy - 1, wz);
      }

      // 3. Spill sideways (max 4 blocks in Overworld) + react with Water!
      const canSpreadHorizontal = (meta === 0) ||
        (meta === 8 && below !== B.AIR && below !== B.LAVA) ||
        (meta >= 1 && meta < MAX_LAVA_SPREAD && !flowedDown && below !== B.LAVA);
      if (canSpreadHorizontal) {
        const nextMeta = (meta === 0 || meta === 8) ? 1 : (meta + 1);
        if (nextMeta <= MAX_LAVA_SPREAD) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = wx + dx, nz = wz + dz;
            const nb = this.getBlock(nx, wy, nz);
            if (nb === B.WATER) {
              const waterMeta = this.getMeta(nx, wy, nz);
              if (meta === 0 && waterMeta === 0) {
                // Direct source-to-source contact -> Obsidian!
                this._triggerFluidReaction(wx, wy, wz, B.OBSIDIAN);
                break;
              } else if (waterMeta > 0) {
                // Sideways contact with flowing water -> Stone!
                this._triggerFluidReaction(nx, wy, nz, B.STONE);
              } else {
                // Flowing lava meeting water from the side -> Stone!
                this._triggerFluidReaction(wx, wy, wz, B.STONE);
                break;
              }
            } else if (this._isWaterReplaceable(nb)) {
              this.setBlock(nx, wy, nz, B.LAVA, true, nextMeta);
            } else if (nb === B.LAVA) {
              const nm = this.getMeta(nx, wy, nz);
              if (nm > nextMeta && nm !== 8) {
                this.setMeta(nx, wy, nz, nextMeta, true);
                this._enqueueLava(nx, wy, nz);
              }
            }
          }
        }
      }
    }
  }

  _tickFire(dt) {
    if (this.fireBlocks.size === 0) return;
    this._fireTimer += dt;
    if (this._fireTimer < 0.45) return;
    const stepDt = this._fireTimer;
    this._fireTimer = 0;

    const entries = Array.from(this.fireBlocks.entries());
    for (let i = 0; i < entries.length; i++) {
      const [key, state] = entries[i];
      const [wx, wy, wz] = key.split(',').map(Number);
      if (this.getBlock(wx, wy, wz) !== B.FIRE) {
        this.fireBlocks.delete(key);
        continue;
      }

      // Extinguish immediately if touching water
      let nearWater = false;
      let hasFlammableNeighbor = false;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nb = this.getBlock(wx + dx, wy + dy, wz + dz);
        if (nb === B.WATER) { nearWater = true; break; }
        if (nb === B.TNT && this.onIgniteTNT) {
          this.onIgniteTNT(wx + dx, wy + dy, wz + dz);
        }
        if (isFlammableBlock(nb)) hasFlammableNeighbor = true;
      }
      if (nearWater) {
        this.setBlock(wx, wy, wz, B.AIR, true);
        continue;
      }

      const below = this.getBlock(wx, wy - 1, wz);
      const eternal = below === B.NETHERRACK;
      state.age += stepDt;

      // Spread fire realistically onto nearby flammable trees, planks, wool, and TNT
      if (this.fireBlocks.size < 96 && Math.random() < (hasFlammableNeighbor ? 0.42 : 0.14)) {
        const sx = wx + Math.floor(Math.random() * 3) - 1;
        const sy = wy + Math.floor(Math.random() * 4) - 1; // spreads upward through canopies!
        const sz = wz + Math.floor(Math.random() * 3) - 1;
        const target = this.getBlock(sx, sy, sz);
        if (target === B.TNT && this.onIgniteTNT) {
          this.onIgniteTNT(sx, sy, sz);
        } else if (target === B.AIR) {
          let touchFuel = false;
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            if (isFlammableBlock(this.getBlock(sx + dx, sy + dy, sz + dz))) { touchFuel = true; break; }
          }
          if (touchFuel) this.setBlock(sx, sy, sz, B.FIRE, true);
        }
      }

      // Consume adjacent flammable wood/leaves/wool over time just like Minecraft!
      if (hasFlammableNeighbor && state.age > 2.2 && Math.random() < 0.24) {
        const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        const [dx, dy, dz] = dirs[Math.floor(Math.random() * dirs.length)];
        const nb = this.getBlock(wx + dx, wy + dy, wz + dz);
        if (nb === B.TNT && this.onIgniteTNT) {
          this.onIgniteTNT(wx + dx, wy + dy, wz + dz);
        } else if (isFlammableBlock(nb)) {
          this.setBlock(wx + dx, wy + dy, wz + dz, Math.random() < 0.55 ? B.FIRE : B.AIR, true);
        }
      }

      // Burn out naturally when fuel runs out (unless burning on Netherrack)
      const maxLife = hasFlammableNeighbor ? 14.0 : 4.2;
      if (!eternal && state.age > maxLife) {
        this.setBlock(wx, wy, wz, B.AIR, true);
      }
    }
  }

  _tickMelons(dt) {
    if (this.melonStems.size === 0) return;
    this._melonTimer += dt;
    if (this._melonTimer < 1.2) return;
    const stepDt = this._melonTimer;
    this._melonTimer = 0;

    const entries = Array.from(this.melonStems.entries());
    for (let i = 0; i < entries.length; i++) {
      const [key, state] = entries[i];
      const [wx, wy, wz] = key.split(',').map(Number);
      if (this.getBlock(wx, wy, wz) !== B.MELON_STEM) {
        this.melonStems.delete(key);
        continue;
      }
      if (this.getBlock(wx, wy - 1, wz) !== B.FARMLAND) {
        this.setBlock(wx, wy, wz, B.AIR, true);
        continue;
      }
      state.timer += stepDt;
      const stage = this.getMeta(wx, wy, wz);
      if (stage < 7) {
        if (state.timer >= 4.0) {
          state.timer = 0;
          this.setMeta(wx, wy, wz, stage + 1, true);
        }
      } else if (state.timer >= 5.5) {
        // Mature stem (meta 7): check if an adjacent Melon already exists; if not, fruit onto adjacent Dirt/Grass/Farmland!
        state.timer = 0;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        let alreadyHasMelon = false;
        const validSpots = [];
        for (const [dx, dz] of dirs) {
          const nb = this.getBlock(wx + dx, wy, wz + dz);
          if (nb === B.MELON) { alreadyHasMelon = true; break; }
          const soil = this.getBlock(wx + dx, wy - 1, wz + dz);
          if (nb === B.AIR && (soil === B.DIRT || soil === B.GRASS || soil === B.FARMLAND)) {
            validSpots.push([wx + dx, wy, wz + dz]);
          }
        }
        if (!alreadyHasMelon && validSpots.length > 0) {
          const pick = validSpots[Math.floor(Math.random() * validSpots.length)];
          this.setBlock(pick[0], pick[1], pick[2], B.MELON, true);
        }
      }
    }
  }

  // Fast BFS Skylight + Warm Block-Light Propagation for a Chunk
  computeChunkLight(ch) {
    const blocks = ch.blocks;
    const light = ch.light;
    light.fill(0);

    const skyQueue = [];
    const blkQueue = [];

    let maxSolidY = 1;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        let sky = 15;
        let hitSomething = false;
        for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
          const idx = bIdx(lx, y, lz);
          const id = blocks[idx];
          if (id !== B.AIR && !hitSomething) {
            hitSomething = true;
            if (y > maxSolidY) maxSolidY = y;
          }
          const def = BLOCKS[id];
          if (def && def.opaque) {
            sky = 0;
          } else if (id === B.WATER || id === B.ICE) {
            sky = Math.max(0, sky - 2);
          } else if (def && def.render === RENDER.CUTOUT) {
            sky = Math.max(0, sky - 1);
          }

          const emit = def ? def.light : 0;
          light[idx] = (sky << 4) | emit;
          if (emit > 1) blkQueue.push(idx);
        }
      }
    }
    const skyCeiling = Math.min(CHUNK_HEIGHT - 2, maxSolidY + 1);
    for (let y = 1; y <= skyCeiling; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const idx = bIdx(lx, y, lz);
          const s = light[idx] >> 4;
          if (s <= 1) continue;
          if (
            (lx > 0 && (light[idx - 1] >> 4) < s - 1) ||
            (lx < 15 && (light[idx + 1] >> 4) < s - 1) ||
            (lz > 0 && (light[idx - 16] >> 4) < s - 1) ||
            (lz < 15 && (light[idx + 16] >> 4) < s - 1) ||
            (light[idx - 256] >> 4) < s - 1
          ) {
            skyQueue.push(idx);
          }
        }
      }
    }

    const baseX = ch.cx * CHUNK_SIZE;
    const baseZ = ch.cz * CHUNK_SIZE;
    const nbCards = [
      this.chunks.get(chunkKey(ch.cx - 1, ch.cz)),
      this.chunks.get(chunkKey(ch.cx + 1, ch.cz)),
      this.chunks.get(chunkKey(ch.cx, ch.cz - 1)),
      this.chunks.get(chunkKey(ch.cx, ch.cz + 1)),
    ];
    let litMask = 0;
    for (let b = 0; b < 4; b++) {
      if (nbCards[b] && nbCards[b].generated && !nbCards[b].dirtyLight) litMask |= (1 << b);
    }
    const pullNeighborEdge = (lx, lz, nb, nlx, nlz) => {
      if (!nb || !nb.generated || nb.dirtyLight) return;
      for (let y = 1; y < CHUNK_HEIGHT - 1; y++) {
        const id = blocks[bIdx(lx, y, lz)];
        if (isOpaqueBlock(id)) continue;
        const nVal = nb.light[bIdx(nlx, y, nlz)];
        const nSky = (nVal >> 4) - 1;
        const nBlk = (nVal & 15) - 1;
        const idx = bIdx(lx, y, lz);
        let curSky = light[idx] >> 4;
        let curBlk = light[idx] & 15;
        let pushed = false;
        if (nSky > curSky) { curSky = nSky; skyQueue.push(idx); pushed = true; }
        if (nBlk > curBlk) { curBlk = nBlk; blkQueue.push(idx); pushed = true; }
        if (pushed) light[idx] = (curSky << 4) | curBlk;
      }
    };
    for (let i = 0; i < CHUNK_SIZE; i++) {
      pullNeighborEdge(0, i, nbCards[0], CHUNK_SIZE - 1, i);
      pullNeighborEdge(CHUNK_SIZE - 1, i, nbCards[1], 0, i);
      pullNeighborEdge(i, 0, nbCards[2], i, CHUNK_SIZE - 1);
      pullNeighborEdge(i, CHUNK_SIZE - 1, nbCards[3], i, 0);
    }
    ch.litNeighborMask = litMask;

    let head = 0;
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];
    while (head < skyQueue.length) {
      const idx = skyQueue[head++];
      const val = light[idx] >> 4;
      if (val <= 1) continue;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;
      const nextSky = val - 1;

      for (let d = 0; d < 6; d++) {
        const nx = lx + dirs[d][0];
        const ny = y + dirs[d][1];
        const nz = lz + dirs[d][2];
        if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
        const nIdx = bIdx(nx, ny, nz);
        if (isOpaqueBlock(blocks[nIdx])) continue;
        const cur = light[nIdx] >> 4;
        if (nextSky > cur) {
          light[nIdx] = (nextSky << 4) | (light[nIdx] & 15);
          if (nextSky > 1) skyQueue.push(nIdx);
        }
      }
    }

    head = 0;
    while (head < blkQueue.length) {
      const idx = blkQueue[head++];
      const val = light[idx] & 15;
      if (val <= 1) continue;
      const lx = idx & 15;
      const lz = (idx >> 4) & 15;
      const y = idx >> 8;
      const nextBlk = val - 1;

      for (let d = 0; d < 6; d++) {
        const nx = lx + dirs[d][0];
        const ny = y + dirs[d][1];
        const nz = lz + dirs[d][2];
        if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT) continue;
        const nIdx = bIdx(nx, ny, nz);
        if (isOpaqueBlock(blocks[nIdx])) continue;
        const cur = light[nIdx] & 15;
        if (nextBlk > cur) {
          light[nIdx] = (light[nIdx] & 0xf0) | nextBlk;
          if (nextBlk > 1) blkQueue.push(nIdx);
        }
      }
    }

    ch.dirtyLight = false;
  }

  // Build GPU Vertex Buffers for a Chunk (Zero-GC Typed-Array Mesher + Smooth 4-Neighbor AO + Cross-Chunk Biome Blending)
  // Vertex stride: 16 floats: pos(3), normal(3), uvLayer(3), aoSkyBlkFlags(4), tint(3)
  buildChunkMeshData(ch) {
    if (!this._opqBuf) {
      this._opqBuf = new Float32Array(131072);
      this._cutBuf = new Float32Array(65536);
      this._watBuf = new Float32Array(32768);
    }
    const opaque = { buf: this._opqBuf, len: 0 };
    const cutout = { buf: this._cutBuf, len: 0 };
    const water = { buf: this._watBuf, len: 0 };
    const ensureBuf = (w, extra) => {
      if (w.len + extra > w.buf.length) {
        const next = new Float32Array(Math.max(w.buf.length * 2, w.len + extra));
        next.set(w.buf.subarray(0, w.len));
        w.buf = next;
      }
    };

    const baseX = ch.cx * CHUNK_SIZE;
    const baseZ = ch.cz * CHUNK_SIZE;
    const blocks = ch.blocks;

    // Cache all 8 generated surrounding neighbor chunks for seamless border culling, AO & lighting
    const getGenNb = (dx, dz) => {
      const c = this.chunks.get(chunkKey(ch.cx + dx, ch.cz + dz));
      return (c && c.generated) ? c : null;
    };
    const nbNegX = getGenNb(-1, 0);
    const nbPosX = getGenNb(1, 0);
    const nbNegZ = getGenNb(0, -1);
    const nbPosZ = getGenNb(0, 1);
    const nbNXNZ = getGenNb(-1, -1);
    const nbPXNZ = getGenNb(1, -1);
    const nbNXPZ = getGenNb(-1, 1);
    const nbPXPZ = getGenNb(1, 1);

    // Ensure every loaded neighbor has valid lighting BEFORE computing ch's own light & sampling border vertices!
    const neighbors8 = [nbNegX, nbPosX, nbNegZ, nbPosZ, nbNXNZ, nbPXNZ, nbNXPZ, nbPXPZ];
    for (let i = 0; i < 8; i++) {
      const nb = neighbors8[i];
      if (nb && nb.dirtyLight) this.computeChunkLight(nb);
    }
    const curLitMask = (nbNegX ? 1 : 0) | (nbPosX ? 2 : 0) | (nbNegZ ? 4 : 0) | (nbPosZ ? 8 : 0);
    if (ch.dirtyLight || ch.litNeighborMask !== curLitMask) this.computeChunkLight(ch);

    const getChunkForLocal = (lx, lz) => {
      if (lx >= 0 && lx < 16) {
        if (lz >= 0 && lz < 16) return ch;
        if (lz < 0 && lz >= -16) return nbNegZ;
        if (lz >= 16 && lz < 32) return nbPosZ;
      } else if (lx < 0 && lx >= -16) {
        if (lz >= 0 && lz < 16) return nbNegX;
        if (lz < 0 && lz >= -16) return nbNXNZ;
        if (lz >= 16 && lz < 32) return nbNXPZ;
      } else if (lx >= 16 && lx < 32) {
        if (lz >= 0 && lz < 16) return nbPosX;
        if (lz < 0 && lz >= -16) return nbPXNZ;
        if (lz >= 16 && lz < 32) return nbPXPZ;
      }
      return null;
    };

    // Unloaded neighbor chunks return B.AIR (never B.STONE) so chunk borders never cull into void gaps!
    const getB = (wx, wy, wz) => {
      if (wy < 0 || wy >= CHUNK_HEIGHT) return B.AIR;
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return blocks[bIdx(lx, wy, lz)];
      const nb = getChunkForLocal(lx, lz);
      if (nb) return nb.blocks[bIdx(lx & 15, wy, lz & 15)];
      return B.AIR;
    };

    const getL = (wx, wy, wz) => {
      if (wy < 0) return 0;
      if (wy >= CHUNK_HEIGHT) return 0xf0;
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return ch.light[bIdx(lx, wy, lz)];
      const nb = getChunkForLocal(lx, lz);
      if (nb) return nb.light[bIdx(lx & 15, wy, lz & 15)];
      return 0xf0;
    };

    const getM = (wx, wy, wz) => {
      if (wy < 0 || wy >= CHUNK_HEIGHT) return 0;
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return ch.meta[bIdx(lx, wy, lz)];
      const nb = getChunkForLocal(lx, lz);
      if (nb) return nb.meta[bIdx(lx & 15, wy, lz & 15)];
      return 0;
    };

    // Cross-chunk biome ID grid (-2..17 in X & Z => 20x20) + smooth 17x17 per-vertex biome color interpolation!
    // Every chunk boundary vertex (vx=0 or vx=16, vz=0 or vz=16) averages the exact same symmetric 4x4 world blocks,
    // guaranteeing zero abrupt grass, foliage, water, or sand color shifts across chunk borders!
    const PAD = 2;
    const BSPAN = CHUNK_SIZE + PAD * 2; // 20
    if (!this._bGrid) {
      this._bGrid = new Uint8Array(BSPAN * BSPAN);
      this._vGrass = new Float32Array(17 * 17 * 3);
      this._vFoliage = new Float32Array(17 * 17 * 3);
      this._vWater = new Float32Array(17 * 17 * 3);
      this._vSand = new Float32Array(17 * 17 * 3);
    }
    const bGrid = this._bGrid;
    for (let gz = -PAD; gz < CHUNK_SIZE + PAD; gz++) {
      const rowOff = (gz + PAD) * BSPAN;
      const wz = baseZ + gz;
      for (let gx = -PAD; gx < CHUNK_SIZE + PAD; gx++) {
        const nb = getChunkForLocal(gx, gz);
        if (nb) {
          bGrid[rowOff + gx + PAD] = nb.biomeMap[((gz & 15) * CHUNK_SIZE) + (gx & 15)];
        } else {
          bGrid[rowOff + gx + PAD] = this.sampler.sampleColumn(baseX + gx, wz).biomeId;
        }
      }
    }
    const vGrass = this._vGrass;
    const vFoliage = this._vFoliage;
    const vWater = this._vWater;
    const vSand = this._vSand;
    for (let vz = 0; vz <= CHUNK_SIZE; vz++) {
      for (let vx = 0; vx <= CHUNK_SIZE; vx++) {
        let gr = 0, gg = 0, gb = 0;
        let fr = 0, fg = 0, fb = 0;
        let wr = 0, wg = 0, wb = 0;
        let sr = 0, sg = 0, sb = 0;
        for (let dz = -2; dz <= 1; dz++) {
          const rowOff = (vz + dz + PAD) * BSPAN;
          for (let dx = -2; dx <= 1; dx++) {
            const bi = BIOME_INFO[bGrid[rowOff + vx + dx + PAD]] || BIOME_INFO[0];
            gr += bi.grassColor[0];   gg += bi.grassColor[1];   gb += bi.grassColor[2];
            fr += bi.foliageColor[0]; fg += bi.foliageColor[1]; fb += bi.foliageColor[2];
            wr += bi.waterColor[0];   wg += bi.waterColor[1];   wb += bi.waterColor[2];
            const sc = bi.sandColor || [1, 1, 1];
            sr += sc[0];              sg += sc[1];              sb += sc[2];
          }
        }
        const vo = (vz * 17 + vx) * 3;
        vGrass[vo] = gr * 0.0625;   vGrass[vo + 1] = gg * 0.0625;   vGrass[vo + 2] = gb * 0.0625;
        vFoliage[vo] = fr * 0.0625; vFoliage[vo + 1] = fg * 0.0625; vFoliage[vo + 2] = fb * 0.0625;
        vWater[vo] = wr * 0.0625;   vWater[vo + 1] = wg * 0.0625;   vWater[vo + 2] = wb * 0.0625;
        vSand[vo] = sr * 0.0625;    vSand[vo + 1] = sg * 0.0625;    vSand[vo + 2] = sb * 0.0625;
      }
    }

    const waterTopOffset = (wx, wy, wz) => {
      if (getB(wx, wy + 1, wz) === B.WATER) return 0.0;
      const m = getM(wx, wy, wz);
      if (m === 8) return 0.0;
      if (m >= 1 && m <= 7) return -(0.12 + m * 0.105);
      return -0.12;
    };

    const lavaTopOffset = (wx, wy, wz) => {
      if (getB(wx, wy + 1, wz) === B.LAVA) return 0.0;
      const m = getM(wx, wy, wz);
      if (m === 8) return 0.0;
      if (m >= 1 && m <= 4) return -(0.12 + m * 0.175);
      return -0.10;
    };

    const isOccluding = (wx, wy, wz) => {
      const id = getB(wx, wy, wz);
      const d = BLOCKS[id];
      return d ? d.opaque : false;
    };

    const pushQuad = (arr, p0, p1, p2, p3, n, uvs, layer, aos, skies, blks, flags, tint) => {
      ensureBuf(arr, 96);
      const b = arr.buf;
      let o = arr.len;
      const nx = n[0], ny = n[1], nz = n[2];
      const perVert = Array.isArray(tint[0]);
      const t0 = perVert ? tint[0] : tint;
      const t1 = perVert ? tint[1] : tint;
      const t2 = perVert ? tint[2] : tint;
      const t3 = perVert ? tint[3] : tint;
      const emit = (p, uv, ao, sky, blk, tc) => {
        b[o++] = p[0]; b[o++] = p[1]; b[o++] = p[2];
        b[o++] = nx;   b[o++] = ny;   b[o++] = nz;
        b[o++] = uv[0]; b[o++] = uv[1]; b[o++] = layer;
        b[o++] = ao;   b[o++] = sky;  b[o++] = blk; b[o++] = flags;
        b[o++] = tc[0]; b[o++] = tc[1]; b[o++] = tc[2];
      };
      if (aos[0] + aos[2] > aos[1] + aos[3]) {
        emit(p0, uvs[0], aos[0], skies[0], blks[0], t0);
        emit(p1, uvs[1], aos[1], skies[1], blks[1], t1);
        emit(p2, uvs[2], aos[2], skies[2], blks[2], t2);
        emit(p0, uvs[0], aos[0], skies[0], blks[0], t0);
        emit(p2, uvs[2], aos[2], skies[2], blks[2], t2);
        emit(p3, uvs[3], aos[3], skies[3], blks[3], t3);
      } else {
        emit(p1, uvs[1], aos[1], skies[1], blks[1], t1);
        emit(p2, uvs[2], aos[2], skies[2], blks[2], t2);
        emit(p3, uvs[3], aos[3], skies[3], blks[3], t3);
        emit(p1, uvs[1], aos[1], skies[1], blks[1], t1);
        emit(p3, uvs[3], aos[3], skies[3], blks[3], t3);
        emit(p0, uvs[0], aos[0], skies[0], blks[0], t0);
      }
      arr.len = o;
    };

    const pushBox = (arr, x0, y0, z0, x1, y1, z1, layer, sky, blk, flags, tint) => {
      const faces = [
        { n: [0, 1, 0], pts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
        { n: [0, -1, 0], pts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]] },
        { n: [1, 0, 0], pts: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] },
        { n: [-1, 0, 0], pts: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] },
        { n: [0, 0, 1], pts: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] },
        { n: [0, 0, -1], pts: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] },
      ];
      const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
      const ones = [1, 1, 1, 1];
      const sk = [sky, sky, sky, sky];
      const bl = [blk, blk, blk, blk];
      for (const f of faces) {
        pushQuad(arr, f.pts[0], f.pts[1], f.pts[2], f.pts[3], f.n, uvs, layer, ones, sk, bl, flags, tint);
      }
    };

    // Tilted prism helper for authentic surface-mounted Wall Torches (anchored firmly into wall face!)
    const pushTiltedTorch = (arr, bx, by, bz, tiltX, tiltZ, layer, sky, blk, flags, tint) => {
      const r = 0.085;
      const h = 0.62;
      const b0 = [bx - r, by, bz - r];
      const b1 = [bx - r, by, bz + r];
      const b2 = [bx + r, by, bz + r];
      const b3 = [bx + r, by, bz - r];
      const t0 = [bx + tiltX - r, by + h, bz + tiltZ - r];
      const t1 = [bx + tiltX - r, by + h, bz + tiltZ + r];
      const t2 = [bx + tiltX + r, by + h, bz + tiltZ + r];
      const t3 = [bx + tiltX + r, by + h, bz + tiltZ - r];
      const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
      const ones = [1, 1, 1, 1];
      const sk = [sky, sky, sky, sky];
      const bl = [blk, blk, blk, blk];
      pushQuad(arr, t0, t1, t2, t3, [0, 1, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, b1, b0, b3, b2, [0, -1, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t2, b2, b3, t3, [1, 0, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t0, b0, b1, t1, [-1, 0, 0], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t1, b1, b2, t2, [0, 0, 1], uvs, layer, ones, sk, bl, flags, tint);
      pushQuad(arr, t3, b3, b0, t0, [0, 0, -1], uvs, layer, ones, sk, bl, flags, tint);
    };

    const FACES = [
      { // +Y Top
        dir: [0, 1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
        corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, -1], [-1, 1], [1, 1], [1, -1]],
        faceKey: 'top',
      },
      { // -Y Bottom
        dir: [0, -1, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1],
        corners: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, 1], [-1, -1], [1, -1], [1, 1]],
        faceKey: 'bottom',
      },
      { // +X East
        dir: [1, 0, 0], uAxis: [0, 1, 0], vAxis: [0, 0, 1],
        corners: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, 1], [-1, 1], [-1, -1], [1, -1]],
        faceKey: 'side',
      },
      { // -X West
        dir: [-1, 0, 0], uAxis: [0, 1, 0], vAxis: [0, 0, 1],
        corners: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, -1], [-1, -1], [-1, 1], [1, 1]],
        faceKey: 'side',
      },
      { // +Z South (Front)
        dir: [0, 0, 1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
        corners: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[-1, 1], [-1, -1], [1, -1], [1, 1]],
        faceKey: 'front',
      },
      { // -Z North
        dir: [0, 0, -1], uAxis: [1, 0, 0], vAxis: [0, 1, 0],
        corners: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
        uvs: [[0, 0], [0, 1], [1, 1], [1, 0]],
        sSign: [[1, 1], [1, -1], [-1, -1], [-1, 1]],
        faceKey: 'side',
      },
    ];

    const aoLevels = [0.42, 0.64, 0.82, 1.0];
    const white = [1, 1, 1];
    const aos = [1, 1, 1, 1];
    const skies = [1, 1, 1, 1];
    const blks = [0, 0, 0, 0];
    const pts = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const cornerTints = [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
    const blockTintTmp = [1, 1, 1];
    const sampleBlockCenterTint = (vArr, lx, lz, out) => {
      const i00 = (lz * 17 + lx) * 3;
      const i10 = (lz * 17 + lx + 1) * 3;
      const i01 = ((lz + 1) * 17 + lx) * 3;
      const i11 = ((lz + 1) * 17 + lx + 1) * 3;
      out[0] = (vArr[i00] + vArr[i10] + vArr[i01] + vArr[i11]) * 0.25;
      out[1] = (vArr[i00 + 1] + vArr[i10 + 1] + vArr[i01 + 1] + vArr[i11 + 1]) * 0.25;
      out[2] = (vArr[i00 + 2] + vArr[i10 + 2] + vArr[i01 + 2] + vArr[i11 + 2]) * 0.25;
      return out;
    };
    const isRecessed = (bid) => bid === B.FARMLAND || bid === B.PATH_BLOCK;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const id = blocks[bIdx(lx, y, lz)];
          if (id === B.AIR) continue;
          const def = BLOCKS[id];
          if (!def) continue;

          const wx = baseX + lx;
          const tint = def.tintGrass
            ? sampleBlockCenterTint(vGrass, lx, lz, blockTintTmp)
            : (def.tintFoliage ? sampleBlockCenterTint(vFoliage, lx, lz, blockTintTmp) : white);

          // Special non-cube block meshes
          if (def.render === RENDER.CROSS) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const fl = def.wind ? 1.0 : 0.0;
            const bMeta = ch.meta[bIdx(lx, y, lz)];
            let stemH = 1.0;
            let crossTint = tint;
            if (id === B.MELON_STEM) {
              const stg = Math.min(7, bMeta & 7);
              stemH = 0.28 + stg * 0.10;
              const f = stg / 7;
              crossTint = [0.64 + 0.36 * f, 1.02 - 0.04 * f, 0.56 + 0.30 * f];
            } else if (isStagedCropBlock(id)) {
              const stg = Math.min(7, bMeta & 7);
              stemH = 0.24 + (stg / 7) * 0.76;
              // Fresh sprout green at early stages -> full rich ripe color at mature stages (6..7)
              const f = Math.min(1, stg / 6);
              crossTint = [0.64 + 0.36 * f, 1.06 - 0.06 * f, 0.56 + 0.44 * f];
            }
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.92, 0.78, 0.78, 0.92];
            const sk = [sky, sky, sky, sky];
            const bl = [blk, blk, blk, blk];
            const a = [wx + 0.12, y + stemH, wz + 0.12], b = [wx + 0.12, y, wz + 0.12];
            const c = [wx + 0.88, y, wz + 0.88], d = [wx + 0.88, y + stemH, wz + 0.88];
            const e = [wx + 0.88, y + stemH, wz + 0.12], f = [wx + 0.88, y, wz + 0.12];
            const g = [wx + 0.12, y, wz + 0.88], h = [wx + 0.12, y + stemH, wz + 0.88];
            // Cutout pass renders double-sided with depthWrite=true & alphaTest, so 2 crisp crossed planes suffice!
            pushQuad(cutout, a, b, c, d, [0.7071, 0.0, -0.7071], uvs, def.texSide, ones, sk, bl, fl, crossTint);
            pushQuad(cutout, e, f, g, h, [-0.7071, 0.0, -0.7071], uvs, def.texSide, ones, sk, bl, fl, crossTint);
            continue;
          }

          if (def.render === RENDER.STAIR) {
            // Directional 3D Stepped Staircase — strictly locked to chunk.meta (0=N -Z, 1=E +X, 2=S +Z, 3=W -X) so orientation NEVER flips!
            const lp = getL(wx, y + 1, wz);
            const lpSelf = getL(wx, y, wz);
            const sky = Math.max((lp >> 4) / 15, (lpSelf >> 4) / 15);
            const blk = Math.max((lp & 15) / 15, (lpSelf & 15) / 15);
            const facing = ch.meta[bIdx(lx, y, lz)] & 3;
            const tex = def.texSide;
            // Full lower half slab (y..y+0.5)
            pushBox(opaque, wx, y, wz, wx + 1, y + 0.5, wz + 1, tex, sky, blk, 0, white);
            // Upper ascending step (y+0.5..y+1.0) on the side matching facing direction!
            if (facing === 0) {
              pushBox(opaque, wx, y + 0.5, wz, wx + 1, y + 1.0, wz + 0.5, tex, sky, blk, 0, white);
            } else if (facing === 1) {
              pushBox(opaque, wx + 0.5, y + 0.5, wz, wx + 1, y + 1.0, wz + 1, tex, sky, blk, 0, white);
            } else if (facing === 2) {
              pushBox(opaque, wx, y + 0.5, wz + 0.5, wx + 1, y + 1.0, wz + 1, tex, sky, blk, 0, white);
            } else {
              pushBox(opaque, wx, y + 0.5, wz, wx + 0.5, y + 1.0, wz + 1, tex, sky, blk, 0, white);
            }
            continue;
          }

          if (def.render === RENDER.BED) {
            // Authentic low-profile 9/16 (0.5625) Minecraft Bed: unified color source of truth, clean solid wool blanket,
            // crisp folded white sheet strictly beside white pillow, and clean vertical oak-wood legs + side rails!
            const lp = getL(wx, y + 1, wz);
            const sky = Math.max((lp >> 4) / 15, (getL(wx, y, wz) >> 4) / 15);
            const blk = Math.max((lp & 15) / 15, (getL(wx, y, wz) & 15) / 15);
            const meta = ch.meta[bIdx(lx, y, lz)];
            const facing = meta & 3; // 0=N(-Z), 1=E(+X), 2=S(+Z), 3=W(-X) from FOOT -> HEAD
            const bedCol = getBedColorByMeta(meta);
            const woolTint = bedCol.rgb;
            const sheetTint = [0.97, 0.97, 0.96];
            const pillowTint = [1.0, 1.0, 1.0];
            const isHead = id === B.BED_HEAD;
            const woodTex = TEX.BED_OAK_WOOD;
            const blanketTex = TEX.BED_BLANKET_NEUTRAL;
            const pillowTex = TEX.BED_PILLOW;

            // Place 2 sturdy vertical oak legs strictly at the outer corners of this half (4 legs total per 2-block bed)
            const legY0 = y, legY1 = y + 0.1875;
            const isOuterLowZ = (isHead && facing === 0) || (!isHead && facing === 2);
            const isOuterHighZ = (isHead && facing === 2) || (!isHead && facing === 0);
            const isOuterLowX = (isHead && facing === 3) || (!isHead && facing === 1);
            const isOuterHighX = (isHead && facing === 1) || (!isHead && facing === 3);
            if (isOuterLowZ) {
              pushBox(opaque, wx + 0.02, legY0, wz + 0.02, wx + 0.19, legY1, wz + 0.19, woodTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.81, legY0, wz + 0.02, wx + 0.98, legY1, wz + 0.19, woodTex, sky, blk, 0, white);
            } else if (isOuterHighZ) {
              pushBox(opaque, wx + 0.02, legY0, wz + 0.81, wx + 0.19, legY1, wz + 0.98, woodTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.81, legY0, wz + 0.81, wx + 0.98, legY1, wz + 0.98, woodTex, sky, blk, 0, white);
            } else if (isOuterLowX) {
              pushBox(opaque, wx + 0.02, legY0, wz + 0.02, wx + 0.19, legY1, wz + 0.19, woodTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.02, legY0, wz + 0.81, wx + 0.19, legY1, wz + 0.98, woodTex, sky, blk, 0, white);
            } else if (isOuterHighX) {
              pushBox(opaque, wx + 0.81, legY0, wz + 0.02, wx + 0.98, legY1, wz + 0.19, woodTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.81, legY0, wz + 0.81, wx + 0.98, legY1, wz + 0.98, woodTex, sky, blk, 0, white);
            }

            // Solid oak side-rail frame (0.1875..0.3125)
            pushBox(opaque, wx, y + 0.1875, wz, wx + 1, y + 0.3125, wz + 1, woodTex, sky, blk, 0, white);

            // Mattress / wool blanket layer (0.3125..0.5625 = exact 9/16 height)
            const mY0 = y + 0.3125, mY1 = y + 0.5625;
            if (!isHead) {
              // Foot half: crisp uniform colored wool blanket across entire top & sides (zero white stripe artifact!)
              pushBox(opaque, wx, mY0, wz, wx + 1, mY1, wz + 1, blanketTex, sky, blk, 0, woolTint);
            } else {
              // Head half: white pillow zone (50%) + crisp folded white sheet band (18%) + colored wool blanket meeting foot (32%)
              if (facing === 0) {
                // Head toward -Z (z = 0..0.50 white base + raised pillow, z = 0.50..0.68 folded white sheet, z = 0.68..1.00 colored blanket)
                pushBox(opaque, wx, mY0, wz, wx + 1, mY1 - 0.02, wz + 0.50, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx + 0.10, mY1 - 0.04, wz + 0.06, wx + 0.90, mY1 + 0.02, wz + 0.46, pillowTex, sky, blk, 0, pillowTint);
                pushBox(opaque, wx, mY0, wz + 0.50, wx + 1, mY1, wz + 0.68, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx, mY0, wz + 0.68, wx + 1, mY1, wz + 1.0, blanketTex, sky, blk, 0, woolTint);
              } else if (facing === 2) {
                // Head toward +Z
                pushBox(opaque, wx, mY0, wz + 0.50, wx + 1, mY1 - 0.02, wz + 1.0, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx + 0.10, mY1 - 0.04, wz + 0.54, wx + 0.90, mY1 + 0.02, wz + 0.94, pillowTex, sky, blk, 0, pillowTint);
                pushBox(opaque, wx, mY0, wz + 0.32, wx + 1, mY1, wz + 0.50, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx, mY0, wz, wx + 1, mY1, wz + 0.32, blanketTex, sky, blk, 0, woolTint);
              } else if (facing === 1) {
                // Head toward +X
                pushBox(opaque, wx + 0.50, mY0, wz, wx + 1.0, mY1 - 0.02, wz + 1, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx + 0.54, mY1 - 0.04, wz + 0.10, wx + 0.94, mY1 + 0.02, wz + 0.90, pillowTex, sky, blk, 0, pillowTint);
                pushBox(opaque, wx + 0.32, mY0, wz, wx + 0.50, mY1, wz + 1, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx, mY0, wz, wx + 0.32, mY1, wz + 1, blanketTex, sky, blk, 0, woolTint);
              } else {
                // Head toward -X
                pushBox(opaque, wx, mY0, wz, wx + 0.50, mY1 - 0.02, wz + 1, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx + 0.06, mY1 - 0.04, wz + 0.10, wx + 0.46, mY1 + 0.02, wz + 0.90, pillowTex, sky, blk, 0, pillowTint);
                pushBox(opaque, wx + 0.50, mY0, wz, wx + 0.68, mY1, wz + 1, pillowTex, sky, blk, 0, sheetTint);
                pushBox(opaque, wx + 0.68, mY0, wz, wx + 1.0, mY1, wz + 1, blanketTex, sky, blk, 0, woolTint);
              }
            }
            continue;
          }

          if (def.render === RENDER.ANVIL) {
            // Sculpted 3D stepped iron Anvil (Intact / Chipped / Damaged), rotated cleanly by meta & 3!
            const lp = getL(wx, y + 1, wz);
            const sky = Math.max((lp >> 4) / 15, (getL(wx, y, wz) >> 4) / 15);
            const blk = Math.max((lp & 15) / 15, (getL(wx, y, wz) & 15) / 15);
            const facing = ch.meta[bIdx(lx, y, lz)] & 3;
            const alongX = (facing === 0 || facing === 2);
            const baseTex = TEX.ANVIL_SIDE;
            const topTex = def.texTop;
            if (alongX) {
              pushBox(opaque, wx + 0.125, y, wz + 0.125, wx + 0.875, y + 0.25, wz + 0.875, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.25, y + 0.25, wz + 0.1875, wx + 0.75, y + 0.375, wz + 0.8125, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.3125, y + 0.375, wz + 0.25, wx + 0.6875, y + 0.625, wz + 0.75, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx, y + 0.625, wz + 0.1875, wx + 1.0, y + 1.0, wz + 0.8125, topTex, sky, blk, 0, white);
            } else {
              pushBox(opaque, wx + 0.125, y, wz + 0.125, wx + 0.875, y + 0.25, wz + 0.875, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.1875, y + 0.25, wz + 0.25, wx + 0.8125, y + 0.375, wz + 0.75, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.25, y + 0.375, wz + 0.3125, wx + 0.75, y + 0.625, wz + 0.6875, baseTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.1875, y + 0.625, wz, wx + 0.8125, y + 1.0, wz + 1.0, topTex, sky, blk, 0, white);
            }
            continue;
          }

          if (def.render === RENDER.REDSTONE_WIRE) {
            // Auto-connecting flat glowing Redstone Dust trace (dark crimson at 0 -> bright emissive red at 15)
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const pow = ch.meta[bIdx(lx, y, lz)] & 15;
            const blk = pow > 0 ? Math.max((lp & 15) / 15, 0.35 + (pow / 15) * 0.65) : (lp & 15) / 15;
            const pNorm = pow / 15;
            const rTint = [0.36 + 0.64 * pNorm, 0.04 + 0.14 * pNorm * pNorm, 0.04 + 0.06 * pNorm];
            const fl = pow > 0 ? 2.0 : 0.0;
            const wy0 = y + 0.025;
            const conn = (nx, ny, nz) => {
              const b0 = getB(nx, ny, nz);
              if (isRedstoneBlock(b0)) return true;
              if (getB(nx, ny + 1, nz) === B.REDSTONE_WIRE) return true;
              if (getB(nx, ny - 1, nz) === B.REDSTONE_WIRE) return true;
              return false;
            };
            const cN = conn(wx, y, wz - 1);
            const cS = conn(wx, y, wz + 1);
            const cE = conn(wx + 1, y, wz);
            const cW = conn(wx - 1, y, wz);
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [1, 1, 1, 1], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            // Central hub
            pushQuad(opaque, [wx + 0.36, wy0, wz + 0.36], [wx + 0.36, wy0, wz + 0.64], [wx + 0.64, wy0, wz + 0.64], [wx + 0.64, wy0, wz + 0.36], [0, 1, 0], uvs, TEX.REDSTONE_WIRE_DOT, ones, sk, bl, fl, rTint);
            if (cN) pushQuad(opaque, [wx + 0.40, wy0, wz], [wx + 0.40, wy0, wz + 0.42], [wx + 0.60, wy0, wz + 0.42], [wx + 0.60, wy0, wz], [0, 1, 0], uvs, TEX.REDSTONE_WIRE_LINE, ones, sk, bl, fl, rTint);
            if (cS) pushQuad(opaque, [wx + 0.40, wy0, wz + 0.58], [wx + 0.40, wy0, wz + 1.0], [wx + 0.60, wy0, wz + 1.0], [wx + 0.60, wy0, wz + 0.58], [0, 1, 0], uvs, TEX.REDSTONE_WIRE_LINE, ones, sk, bl, fl, rTint);
            if (cE) pushQuad(opaque, [wx + 0.58, wy0, wz + 0.40], [wx + 0.58, wy0, wz + 0.60], [wx + 1.0, wy0, wz + 0.60], [wx + 1.0, wy0, wz + 0.40], [0, 1, 0], uvs, TEX.REDSTONE_WIRE_LINE, ones, sk, bl, fl, rTint);
            if (cW) pushQuad(opaque, [wx, wy0, wz + 0.40], [wx, wy0, wz + 0.60], [wx + 0.42, wy0, wz + 0.60], [wx + 0.42, wy0, wz + 0.40], [0, 1, 0], uvs, TEX.REDSTONE_WIRE_LINE, ones, sk, bl, fl, rTint);
            continue;
          }

          if (def.render === RENDER.LEVER) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const isOn = (ch.meta[bIdx(lx, y, lz)] & 8) !== 0;
            pushBox(opaque, wx + 0.30, y, wz + 0.25, wx + 0.70, y + 0.16, wz + 0.75, BLOCKS[B.COBBLESTONE].texSide, sky, blk, 0, white);
            pushTiltedTorch(opaque, wx + 0.5, y + 0.12, wz + 0.5, 0, isOn ? 0.26 : -0.26, BLOCKS[B.OAK_PLANKS].texSide, sky, isOn ? 0.85 : blk, isOn ? 2.0 : 0.0, isOn ? [1.0, 0.72, 0.58] : white);
            continue;
          }

          if (def.render === RENDER.BUTTON) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const pressed = (ch.meta[bIdx(lx, y, lz)] & 8) !== 0;
            const hBtn = pressed ? 0.05 : 0.14;
            pushBox(opaque, wx + 0.31, y, wz + 0.37, wx + 0.69, y + hBtn, wz + 0.63, def.texSide, sky, blk, 0, white);
            continue;
          }

          if (def.render === RENDER.REPEATER) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const isOn = id === B.REDSTONE_REPEATER_ON;
            const blk = isOn ? 0.9 : (lp & 15) / 15;
            const m = ch.meta[bIdx(lx, y, lz)];
            const facing = m & 3;
            const delayIdx = (m >> 2) & 3;
            pushBox(opaque, wx, y, wz, wx + 1, y + 0.13, wz + 1, def.texTop, sky, blk, 0, white);
            const [dx, dz] = FRONT_DIRS[facing];
            const torchTex = isOn ? TEX.REDSTONE_TORCH : TEX.REDSTONE_TORCH_OFF;
            const fl = isOn ? 2.0 : 0.0;
            // Fixed output torch near front edge
            const fx = wx + 0.5 + dx * 0.28, fz = wz + 0.5 + dz * 0.28;
            pushBox(opaque, fx - 0.06, y + 0.13, fz - 0.06, fx + 0.06, y + 0.44, fz + 0.06, torchTex, sky, isOn ? 1.0 : blk, fl, white);
            // Delay-sliding input torch shifted rearward by notch 0..3
            const backOff = 0.04 + delayIdx * 0.10;
            const bx = wx + 0.5 - dx * backOff, bz = wz + 0.5 - dz * backOff;
            pushBox(opaque, bx - 0.06, y + 0.13, bz - 0.06, bx + 0.06, y + 0.44, bz + 0.06, torchTex, sky, isOn ? 1.0 : blk, fl, white);
            continue;
          }

          if (def.render === RENDER.PISTON_HEAD) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const m = ch.meta[bIdx(lx, y, lz)];
            const facing = m & 3;
            const sticky = (m & 8) !== 0;
            const plateTex = sticky ? TEX.PISTON_TOP_STICKY : TEX.PISTON_TOP;
            const shaftTex = BLOCKS[B.OAK_PLANKS].texSide;
            if (facing === 0) { // +Z
              pushBox(opaque, wx, y, wz + 0.75, wx + 1, y + 1, wz + 1.0, plateTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.375, y + 0.375, wz, wx + 0.625, y + 0.625, wz + 0.75, shaftTex, sky, blk, 0, white);
            } else if (facing === 1) { // -X
              pushBox(opaque, wx, y, wz, wx + 0.25, y + 1, wz + 1, plateTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.25, y + 0.375, wz + 0.375, wx + 1, y + 0.625, wz + 0.625, shaftTex, sky, blk, 0, white);
            } else if (facing === 2) { // -Z
              pushBox(opaque, wx, y, wz, wx + 1, y + 1, wz + 0.25, plateTex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.375, y + 0.375, wz + 0.25, wx + 0.625, y + 0.625, wz + 1, shaftTex, sky, blk, 0, white);
            } else { // +X
              pushBox(opaque, wx + 0.75, y, wz, wx + 1, y + 1, wz + 1, plateTex, sky, blk, 0, white);
              pushBox(opaque, wx, y + 0.375, wz + 0.375, wx + 0.75, y + 0.625, wz + 0.625, shaftTex, sky, blk, 0, white);
            }
            continue;
          }

          if (def.render === RENDER.LECTERN) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const woodT = BLOCKS[B.OAK_PLANKS].texSide;
            pushBox(opaque, wx + 0.08, y, wz + 0.08, wx + 0.92, y + 0.14, wz + 0.92, woodT, sky, blk, 0, white);
            pushBox(opaque, wx + 0.30, y + 0.14, wz + 0.30, wx + 0.70, y + 0.74, wz + 0.70, def.texSide, sky, blk, 0, white);
            pushBox(opaque, wx + 0.06, y + 0.74, wz + 0.08, wx + 0.94, y + 0.90, wz + 0.92, def.texTop, sky, blk, 0, white);
            // Open scholarly parchment book resting atop the lectern
            pushBox(opaque, wx + 0.18, y + 0.90, wz + 0.22, wx + 0.82, y + 0.98, wz + 0.78, TEX.BED_PILLOW, sky, blk, 0, [0.98, 0.94, 0.82]);
            continue;
          }

          if (def.render === RENDER.FIRE) {
            // Luminous roaring Minecraft multi-plane fire!
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [1, 1, 1, 1], sk = [1, 1, 1, 1], bl = [1, 1, 1, 1];
            const fl = 2.0; // emissive flame glow
            const x0 = wx + 0.08, x1 = wx + 0.92, z0 = wz + 0.08, z1 = wz + 0.92;
            const y0 = y, y1 = y + 1.05;
            // Diagonal inner cross flames
            pushQuad(opaque, [x0, y1, z0], [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            pushQuad(opaque, [x1, y1, z1], [x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            pushQuad(opaque, [x1, y1, z0], [x1, y0, z0], [x0, y0, z1], [x0, y1, z1], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            pushQuad(opaque, [x0, y1, z1], [x0, y0, z1], [x1, y0, z0], [x1, y1, z0], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            // Outer licking edge tongues tilted slightly inward
            pushQuad(opaque, [wx + 0.14, y1, wz + 0.18], [wx + 0.05, y0, wz + 0.05], [wx + 0.95, y0, wz + 0.05], [wx + 0.86, y1, wz + 0.18], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            pushQuad(opaque, [wx + 0.86, y1, wz + 0.82], [wx + 0.95, y0, wz + 0.95], [wx + 0.05, y0, wz + 0.95], [wx + 0.14, y1, wz + 0.82], [0, 1, 0], uvs, def.texSide, ones, sk, bl, fl, white);
            continue;
          }

          if (def.render === RENDER.ENCHANT_TABLE) {
            // Authentic 0.75-block-tall Obsidian Enchanting Pedestal + Crimson Arcane Cloth (floating book rendered dynamically in renderer.js!)
            const lp = getL(wx, y + 1, wz);
            const sky = Math.max((lp >> 4) / 15, (getL(wx, y, wz) >> 4) / 15);
            const blk = Math.max(0.75, (lp & 15) / 15);
            const ones = [1, 1, 1, 1], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const sUV = [[0, 0.25], [0, 1], [1, 1], [1, 0.25]];
            const y0 = y, y1 = y + 0.75;
            pushQuad(opaque, [wx, y1, wz], [wx, y1, wz + 1], [wx + 1, y1, wz + 1], [wx + 1, y1, wz], [0, 1, 0], uvs, def.texTop, ones, sk, bl, 0, white);
            pushQuad(opaque, [wx, y0, wz + 1], [wx, y0, wz], [wx + 1, y0, wz], [wx + 1, y0, wz + 1], [0, -1, 0], uvs, def.texBottom, ones, sk, bl, 0, white);
            pushQuad(opaque, [wx + 1, y1, wz + 1], [wx + 1, y0, wz + 1], [wx + 1, y0, wz], [wx + 1, y1, wz], [1, 0, 0], sUV, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, [wx, y1, wz], [wx, y0, wz], [wx, y0, wz + 1], [wx, y1, wz + 1], [-1, 0, 0], sUV, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, [wx, y1, wz + 1], [wx, y0, wz + 1], [wx + 1, y0, wz + 1], [wx + 1, y1, wz + 1], [0, 0, 1], sUV, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, [wx + 1, y1, wz], [wx + 1, y0, wz], [wx, y0, wz], [wx, y1, wz], [0, 0, -1], sUV, def.texSide, ones, sk, bl, 0, white);
            continue;
          }

          if (def.render === RENDER.PAD) {
            // Flat pad: Oak Slab = solid 0.5-block half-slab; Lily Pad floats on water; Pressure Plates depress; Carpets sit on floor!
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            if (id === B.OAK_SLAB) {
              pushBox(opaque, wx, y, wz, wx + 1, y + 0.5, wz + 1, def.texTop, sky, blk, 0, white);
              continue;
            }
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.96, 0.96, 0.96, 0.96], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            const isPlate = id === B.PRESSURE_PLATE || id === B.WOODEN_PRESSURE_PLATE;
            const pressed = isPlate && ((ch.meta[bIdx(lx, y, lz)] & 8) !== 0);
            const py = id === B.LILY_PAD ? (y - 0.08) : (isPlate ? (pressed ? y + 0.02 : y + 0.07) : (y + 0.05));
            const inset = isPlate ? 0.08 : ((id === B.CARPET_RED || id === B.CARPET_WHITE) ? 0.0 : 0.06);
            const p0 = [wx + inset, py, wz + inset], p1 = [wx + inset, py, wz + 1 - inset];
            const p2 = [wx + 1 - inset, py, wz + 1 - inset], p3 = [wx + 1 - inset, py, wz + inset];
            pushQuad(cutout, p0, p1, p2, p3, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 0, tint);
            continue;
          }

          if (def.render === RENDER.TORCH) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const isUnlitRs = id === B.REDSTONE_TORCH_OFF;
            const tBlk = isUnlitRs ? (lp & 15) / 15 : 1.0;
            const tFl = isUnlitRs ? 0.0 : 2.0;
            if (def.wallSide === 'n') {
              // Mounted on -Z wall, tilting outward toward +Z
              pushTiltedTorch(opaque, wx + 0.5, y + 0.20, wz + 0.08, 0, 0.28, def.texSide, sky, tBlk, tFl, white);
            } else if (def.wallSide === 's') {
              // Mounted on +Z wall, tilting outward toward -Z
              pushTiltedTorch(opaque, wx + 0.5, y + 0.20, wz + 0.92, 0, -0.28, def.texSide, sky, tBlk, tFl, white);
            } else if (def.wallSide === 'w') {
              // Mounted on -X wall, tilting outward toward +X
              pushTiltedTorch(opaque, wx + 0.08, y + 0.20, wz + 0.5, 0.28, 0, def.texSide, sky, tBlk, tFl, white);
            } else if (def.wallSide === 'e') {
              // Mounted on +X wall, tilting outward toward -X
              pushTiltedTorch(opaque, wx + 0.92, y + 0.20, wz + 0.5, -0.28, 0, def.texSide, sky, tBlk, tFl, white);
            } else {
              // Upright floor torch centered cleanly on ground
              pushBox(opaque, wx + 0.41, y, wz + 0.41, wx + 0.59, y + 0.68, wz + 0.59, def.texSide, sky, tBlk, tFl, white);
            }
            continue;
          }

          if (def.render === RENDER.LANTERN) {
            const lp = getL(wx, y, wz);
            pushBox(opaque, wx + 0.28, y + 0.05, wz + 0.28, wx + 0.72, y + 0.68, wz + 0.72, def.texSide, (lp >> 4) / 15, 1.0, 2.0, white);
            pushBox(opaque, wx + 0.42, y + 0.68, wz + 0.42, wx + 0.58, y + 0.96, wz + 0.58, def.texSide, (lp >> 4) / 15, 1.0, 0.0, white);
            continue;
          }

          if (def.render === RENDER.BREWING) {
            // 3D Alchemy Brewing Stand: stone base + glowing golden blaze rod + 3 potion phials
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = Math.max(0.75, (lp & 15) / 15);
            pushBox(opaque, wx + 0.10, y, wz + 0.10, wx + 0.90, y + 0.14, wz + 0.90, BLOCKS[B.COBBLESTONE].texSide, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.44, y + 0.14, wz + 0.44, wx + 0.56, y + 0.94, wz + 0.56, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 2.0, white);
            pushBox(opaque, wx + 0.18, y + 0.62, wz + 0.46, wx + 0.82, y + 0.70, wz + 0.54, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 0.0, white);
            pushBox(opaque, wx + 0.46, y + 0.62, wz + 0.18, wx + 0.54, y + 0.70, wz + 0.82, BLOCKS[B.GOLD_BLOCK].texSide, sky, 1.0, 0.0, white);
            // 3 glowing brewed potion flasks
            pushBox(opaque, wx + 0.14, y + 0.14, wz + 0.40, wx + 0.34, y + 0.46, wz + 0.60, BLOCKS[B.AMETHYST_BLOCK].texSide, sky, 1.0, 2.0, [0.85, 0.45, 1.0]);
            pushBox(opaque, wx + 0.66, y + 0.14, wz + 0.40, wx + 0.86, y + 0.46, wz + 0.60, BLOCKS[B.DIAMOND_BLOCK].texSide, sky, 1.0, 2.0, [0.40, 0.95, 1.0]);
            pushBox(opaque, wx + 0.40, y + 0.14, wz + 0.68, wx + 0.60, y + 0.46, wz + 0.88, BLOCKS[B.EMERALD_BLOCK].texSide, sky, 1.0, 2.0, [0.45, 1.0, 0.55]);
            continue;
          }

          if (def.render === RENDER.CAULDRON) {
            // 3D Cast-Iron Cauldron (water-filled for Blacksmith/Tannery, mystic emerald brew in Swamps!)
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = Math.max(0.65, (lp & 15) / 15);
            const wallTex = def.texSide;
            const isWaterCauldron = (ch.meta[bIdx(lx, y, lz)] & 1) !== 0;
            pushBox(opaque, wx + 0.08, y, wz + 0.08, wx + 0.92, y + 0.22, wz + 0.92, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.06, wx + 0.94, y + 0.96, wz + 0.20, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.80, wx + 0.94, y + 0.96, wz + 0.94, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.06, y + 0.20, wz + 0.20, wx + 0.20, y + 0.96, wz + 0.80, wallTex, sky, blk, 0.0, white);
            pushBox(opaque, wx + 0.80, y + 0.20, wz + 0.20, wx + 0.94, y + 0.96, wz + 0.80, wallTex, sky, blk, 0.0, white);
            if (isWaterCauldron) {
              pushBox(opaque, wx + 0.20, y + 0.24, wz + 0.20, wx + 0.80, y + 0.82, wz + 0.80, TEX.WATER, sky, blk, 0.0, [0.22, 0.56, 0.84]);
            } else {
              pushBox(opaque, wx + 0.20, y + 0.24, wz + 0.20, wx + 0.80, y + 0.82, wz + 0.80, def.texTop, sky, 1.0, 2.0, [0.55, 1.0, 0.72]);
            }
            continue;
          }

          if (def.render === RENDER.CAMPFIRE) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const isLit = (ch.meta[bIdx(lx, y, lz)] & 1) === 0;
            const blkL = isLit ? 1.0 : ((lp & 15) / 15);
            pushBox(opaque, wx + 0.08, y, wz + 0.14, wx + 0.92, y + 0.26, wz + 0.36, BLOCKS[B.OAK_LOG].texSide, sky, blkL, 0.0, white);
            pushBox(opaque, wx + 0.08, y, wz + 0.64, wx + 0.92, y + 0.26, wz + 0.86, BLOCKS[B.OAK_LOG].texSide, sky, blkL, 0.0, white);
            pushBox(opaque, wx + 0.16, y + 0.16, wz + 0.10, wx + 0.38, y + 0.38, wz + 0.90, BLOCKS[B.OAK_LOG].texSide, sky, blkL, 0.0, white);
            pushBox(opaque, wx + 0.62, y + 0.16, wz + 0.10, wx + 0.84, y + 0.38, wz + 0.90, BLOCKS[B.OAK_LOG].texSide, sky, blkL, 0.0, white);
            if (isLit) {
              const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
              const ones = [1, 1, 1, 1], sk = [sky, sky, sky, sky], bl = [1, 1, 1, 1];
              const a = [wx + 0.2, y + 1.0, wz + 0.2], b = [wx + 0.2, y + 0.15, wz + 0.2];
              const c = [wx + 0.8, y + 0.15, wz + 0.8], d = [wx + 0.8, y + 1.0, wz + 0.8];
              const e = [wx + 0.8, y + 1.0, wz + 0.2], f = [wx + 0.8, y + 0.15, wz + 0.2];
              const g = [wx + 0.2, y + 0.15, wz + 0.8], h = [wx + 0.2, y + 1.0, wz + 0.8];
              pushQuad(opaque, a, b, c, d, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
              pushQuad(opaque, d, c, b, a, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
              pushQuad(opaque, e, f, g, h, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
              pushQuad(opaque, h, g, f, e, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 2.0, white);
            }
            continue;
          }

          if (def.render === RENDER.DOOR) {
            // 2-Block-Tall Synchronized Oak Door (auto-aligned cleanly to N/S or E/W flanking walls!)
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const isOpen = id === B.DOOR_OPEN || id === B.DOOR_TOP_OPEN;
            const zFlank = isOccluding(wx, y, wz - 1) || isOccluding(wx, y, wz + 1);
            const xFlank = isOccluding(wx - 1, y, wz) || isOccluding(wx + 1, y, wz);
            const isEWWall = zFlank && !xFlank;
            if (isEWWall) {
              if (isOpen) {
                pushBox(opaque, wx + 0.02, y, wz + 0.02, wx + 0.98, y + 1.0, wz + 0.18, def.texSide, sky, blk, 0, white);
              } else {
                pushBox(opaque, wx + 0.42, y, wz + 0.02, wx + 0.58, y + 1.0, wz + 0.98, def.texSide, sky, blk, 0, white);
              }
            } else {
              if (isOpen) {
                pushBox(opaque, wx + 0.02, y, wz + 0.02, wx + 0.18, y + 1.0, wz + 0.98, def.texSide, sky, blk, 0, white);
              } else {
                pushBox(opaque, wx + 0.02, y, wz + 0.42, wx + 0.98, y + 1.0, wz + 0.58, def.texSide, sky, blk, 0, white);
              }
            }
            continue;
          }

          if (def.render === RENDER.CHAIN) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const colC = [0.68, 0.72, 0.78];
            pushBox(opaque, wx + 0.43, y + 0.00, wz + 0.47, wx + 0.57, y + 0.34, wz + 0.53, def.texSide, sky, blk, 0, colC);
            pushBox(opaque, wx + 0.47, y + 0.30, wz + 0.43, wx + 0.53, y + 0.68, wz + 0.57, def.texSide, sky, blk, 0, colC);
            pushBox(opaque, wx + 0.43, y + 0.64, wz + 0.47, wx + 0.57, y + 1.00, wz + 0.53, def.texSide, sky, blk, 0, colC);
            continue;
          }

          if (def.render === RENDER.LADDER) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ones = [0.95, 0.95, 0.95, 0.95], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            let p0, p1, p2, p3, n;
            if (isOccluding(wx, y, wz - 1)) {
              p0 = [wx, y + 1, wz + 0.08]; p1 = [wx, y, wz + 0.08]; p2 = [wx + 1, y, wz + 0.08]; p3 = [wx + 1, y + 1, wz + 0.08]; n = [0, 0, 1];
            } else if (isOccluding(wx, y, wz + 1)) {
              p0 = [wx + 1, y + 1, wz + 0.92]; p1 = [wx + 1, y, wz + 0.92]; p2 = [wx, y, wz + 0.92]; p3 = [wx, y + 1, wz + 0.92]; n = [0, 0, -1];
            } else if (isOccluding(wx - 1, y, wz)) {
              p0 = [wx + 0.08, y + 1, wz + 1]; p1 = [wx + 0.08, y, wz + 1]; p2 = [wx + 0.08, y, wz]; p3 = [wx + 0.08, y + 1, wz]; n = [1, 0, 0];
            } else {
              p0 = [wx + 0.92, y + 1, wz]; p1 = [wx + 0.92, y, wz]; p2 = [wx + 0.92, y, wz + 1]; p3 = [wx + 0.92, y + 1, wz + 1]; n = [-1, 0, 0];
            }
            pushQuad(opaque, p0, p1, p2, p3, n, uvs, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, p3, p2, p1, p0, [-n[0], -n[1], -n[2]], uvs, def.texSide, ones, sk, bl, 0, white);
            continue;
          }

          if (def.render === RENDER.RAIL) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const ones = [0.96, 0.96, 0.96, 0.96], sk = [sky, sky, sky, sky], bl = [blk, blk, blk, blk];
            const hasX = getB(wx - 1, y, wz) === B.RAIL || getB(wx + 1, y, wz) === B.RAIL;
            const hasZ = getB(wx, y, wz - 1) === B.RAIL || getB(wx, y, wz + 1) === B.RAIL;
            const rotX = hasX && !hasZ;
            const uvs = rotX
              ? [[0, 1], [1, 1], [1, 0], [0, 0]]
              : [[0, 0], [0, 1], [1, 1], [1, 0]];
            const ry = y + 0.045;
            const p0 = [wx, ry, wz], p1 = [wx, ry, wz + 1], p2 = [wx + 1, ry, wz + 1], p3 = [wx + 1, ry, wz];
            pushQuad(opaque, p0, p1, p2, p3, [0, 1, 0], uvs, def.texSide, ones, sk, bl, 0, white);
            pushQuad(opaque, p3, p2, p1, p0, [0, -1, 0], uvs, def.texSide, ones, sk, bl, 0, white);
            continue;
          }

          if (def.render === RENDER.FENCE) {
            const lp = getL(wx, y, wz);
            const sky = (lp >> 4) / 15;
            const blk = (lp & 15) / 15;
            const tex = def.texSide;
            pushBox(opaque, wx + 0.37, y, wz + 0.37, wx + 0.63, y + 1.0, wz + 0.63, tex, sky, blk, 0, white);
            const connects = (nx, nz) => {
              const nid = getB(nx, y, nz);
              const nd = BLOCKS[nid];
              return nid === B.OAK_FENCE || (nd && nd.opaque);
            };
            if (connects(wx + 1, wz)) {
              pushBox(opaque, wx + 0.63, y + 0.70, wz + 0.44, wx + 1.0, y + 0.88, wz + 0.56, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.63, y + 0.28, wz + 0.44, wx + 1.0, y + 0.46, wz + 0.56, tex, sky, blk, 0, white);
            }
            if (connects(wx - 1, wz)) {
              pushBox(opaque, wx, y + 0.70, wz + 0.44, wx + 0.37, y + 0.88, wz + 0.56, tex, sky, blk, 0, white);
              pushBox(opaque, wx, y + 0.28, wz + 0.44, wx + 0.37, y + 0.46, wz + 0.56, tex, sky, blk, 0, white);
            }
            if (connects(wx, wz + 1)) {
              pushBox(opaque, wx + 0.44, y + 0.70, wz + 0.63, wx + 0.56, y + 0.88, wz + 1.0, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.44, y + 0.28, wz + 0.63, wx + 0.56, y + 0.46, wz + 1.0, tex, sky, blk, 0, white);
            }
            if (connects(wx, wz - 1)) {
              pushBox(opaque, wx + 0.44, y + 0.70, wz, wx + 0.56, y + 0.88, wz + 0.37, tex, sky, blk, 0, white);
              pushBox(opaque, wx + 0.44, y + 0.28, wz, wx + 0.56, y + 0.46, wz + 0.37, tex, sky, blk, 0, white);
            }
            continue;
          }

          // Standard Full-Cube Block (Solid, Cutout Leaves, Flowing Water, Flowing Lava, Glass, recessed Farmland & Dirt Path)
          const isWater = def.render === RENDER.WATER;
          const isLava = id === B.LAVA;
          const isGlass = def.render === RENDER.GLASS;
          const isCutout = def.render === RENDER.CUTOUT;
          const targetArr = (isWater || isGlass) ? water : (isCutout ? cutout : opaque);
          let yTopOffset = 0.0;
          if (isWater) yTopOffset = waterTopOffset(wx, y, wz);
          else if (isLava) yTopOffset = lavaTopOffset(wx, y, wz);
          else if (isRecessed(id)) yTopOffset = -0.06;

          const bMetaCube = ch.meta[bIdx(lx, y, lz)];
          const dirFrontFi = def.directional ? FRONT_FACE_IDX[bMetaCube & 3] : 4;

          for (let fi = 0; fi < 6; fi++) {
            const F = FACES[fi];
            const nx = wx + F.dir[0];
            const ny = y + F.dir[1];
            const nz = wz + F.dir[2];
            const nbId = getB(nx, ny, nz);
            const nbDef = BLOCKS[nbId];

            if (isWater) {
              if (fi === 1) continue;
              if (fi === 0 && nbId === B.WATER) continue;
              if (fi >= 2) {
                const nbWaterlogged = (ny <= SEA_LEVEL && nbDef && nbDef.render === RENDER.CROSS);
                if (nbWaterlogged) continue;
                if (nbId === B.WATER && waterTopOffset(nx, ny, nz) >= yTopOffset - 0.01) continue;
              }
              if (nbDef && nbDef.opaque) continue;
            } else if (isLava) {
              if (fi === 1 && nbId === B.LAVA) continue;
              if (fi === 0 && nbId === B.LAVA) continue;
              if (fi >= 2 && nbId === B.LAVA && lavaTopOffset(nx, ny, nz) >= yTopOffset - 0.01) continue;
              if (nbDef && nbDef.opaque) continue;
            } else if (isGlass) {
              if (nbId === id || (nbDef && nbDef.opaque)) continue;
            } else if (isCutout) {
              if (nbId === id || (nbDef && nbDef.opaque)) continue;
            } else {
              // Never cull a full-cube side face against a recessed block (Farmland/Path) -> eliminates T-junction cracks!
              if (nbDef && nbDef.opaque && !(fi >= 2 && !isRecessed(id) && isRecessed(nbId))) continue;
            }

            let layer = def.texSide;
            let vertTintArr = null;
            if (F.faceKey === 'top') {
              layer = (id === B.BARREL && (ch.meta[bIdx(lx, y, lz)] & 4)) ? TEX.BARREL_TOP_OPEN : def.texTop;
              if (def.tintGrass) vertTintArr = vGrass;
            } else if (F.faceKey === 'bottom') {
              layer = def.texBottom;
            } else if (fi === dirFrontFi) {
              layer = def.texFront ?? def.texSide;
            }
            if (def.tintFoliage) vertTintArr = vFoliage;
            else if (isWater) vertTintArr = vWater;
            else if (id === B.SAND) vertTintArr = vSand;

            const centerL = getL(nx, ny, nz);
            const cSky = centerL >> 4;
            const cBlk = centerL & 15;

            for (let ci = 0; ci < 4; ci++) {
              const c = F.corners[ci];
              const pt = pts[ci];
              pt[0] = wx + c[0];
              pt[1] = y + c[1] + (c[1] === 1 ? yTopOffset : 0);
              pt[2] = wz + c[2];

              if (vertTintArr) {
                const vo = ((lz + c[2]) * 17 + (lx + c[0])) * 3;
                const ct = cornerTints[ci];
                ct[0] = vertTintArr[vo];
                ct[1] = vertTintArr[vo + 1];
                ct[2] = vertTintArr[vo + 2];
              }

              if (isWater) {
                aos[ci] = 1.0;
                skies[ci] = cSky / 15;
                blks[ci] = cBlk / 15;
              } else {
                const su = F.sSign[ci][0];
                const sv = F.sSign[ci][1];
                const s1x = nx + F.uAxis[0] * su, s1y = ny + F.uAxis[1] * su, s1z = nz + F.uAxis[2] * su;
                const s2x = nx + F.vAxis[0] * sv, s2y = ny + F.vAxis[1] * sv, s2z = nz + F.vAxis[2] * sv;
                const cx2 = s1x + F.vAxis[0] * sv, cy2 = s1y + F.vAxis[1] * sv, cz2 = s1z + F.vAxis[2] * sv;

                const o1 = isOccluding(s1x, s1y, s1z) ? 1 : 0;
                const o2 = isOccluding(s2x, s2y, s2z) ? 1 : 0;
                const oc = isOccluding(cx2, cy2, cz2) ? 1 : 0;
                const occ = (o1 && o2) ? 0 : (3 - (o1 + o2 + oc));
                aos[ci] = aoLevels[occ];

                let skySum = cSky, blkSum = cBlk, count = 1;
                if (!o1) { const l1 = getL(s1x, s1y, s1z); skySum += (l1 >> 4); blkSum += (l1 & 15); count++; }
                if (!o2) { const l2 = getL(s2x, s2y, s2z); skySum += (l2 >> 4); blkSum += (l2 & 15); count++; }
                if (!oc && !(o1 && o2)) { const lc = getL(cx2, cy2, cz2); skySum += (lc >> 4); blkSum += (lc & 15); count++; }
                skies[ci] = (skySum / count) / 15;
                blks[ci] = (blkSum / count) / 15;
              }
            }

            let flags = 0;
            if (isWater) flags = 3.0;
            else if (isGlass) flags = 4.0;
            else if (def.wind) flags = 1.0;
            else if (def.light >= 10) flags = 2.0;

            let faceTint = vertTintArr ? cornerTints : white;
            if (!vertTintArr && id === B.FARMLAND && F.faceKey === 'top') {
              const isWetFarm = (bMetaCube & 1) !== 0;
              faceTint = isWetFarm ? [0.64, 0.56, 0.48] : [1.16, 1.05, 0.90];
            } else if (!vertTintArr && id === B.FROSTED_ICE) {
              const stg = bMetaCube & 3;
              const fade = 1.0 - stg * 0.08;
              faceTint = [0.85 * fade, 0.94 * fade, 1.0];
            }

            pushQuad(targetArr, pts[0], pts[1], pts[2], pts[3], F.dir, F.uvs, layer, aos, skies, blks, flags, faceTint);
          }
        }
      }
    }

    this._opqBuf = opaque.buf;
    this._cutBuf = cutout.buf;
    this._watBuf = water.buf;
    ch.dirtyMesh = false;
    return {
      opaqueData: opaque.len > 0 ? opaque.buf.slice(0, opaque.len) : new Float32Array(0),
      cutoutData: cutout.len > 0 ? cutout.buf.slice(0, cutout.len) : new Float32Array(0),
      waterData: water.len > 0 ? water.buf.slice(0, water.len) : new Float32Array(0),
    };
  }

  // Serialize world deltas, metadata, containers, dropped items, cleared bosses & death waypoint for saving
  serialize() {
    const mods = [];
    for (const [k, v] of this.modifications) mods.push([k, v]);
    const metaMods = [];
    for (const [k, v] of this.metaMods) metaMods.push([k, v]);
    const chests = [];
    for (const [k, v] of this.chests) chests.push([k, v]);
    const furnaces = [];
    for (const [k, v] of this.furnaces) furnaces.push([k, v]);
    const droppedItems = this.droppedItems.slice(0, 128).map((d) => ({
      x: Math.round(d.x * 100) / 100,
      y: Math.round(d.y * 100) / 100,
      z: Math.round(d.z * 100) / 100,
      item: d.item,
      age: Math.round((d.age || 0) * 10) / 10,
    }));
    return {
      seed: this.seed,
      mods,
      metaMods,
      chests,
      furnaces,
      droppedItems,
      deathPoint: this.deathPoint,
      discovered: Array.from(this.discoveredStructures),
      killedBossIds: Array.from(this.killedBossIds),
    };
  }

  deserialize(data) {
    if (!data) return;
    this.modifications.clear();
    if (Array.isArray(data.mods)) {
      for (const [k, v] of data.mods) this.modifications.set(k, v);
    }
    this.metaMods.clear();
    if (Array.isArray(data.metaMods)) {
      for (const [k, v] of data.metaMods) this.metaMods.set(k, v);
    }
    this.chests.clear();
    if (Array.isArray(data.chests)) {
      for (const [k, v] of data.chests) this.chests.set(k, v);
    }
    this.furnaces.clear();
    if (Array.isArray(data.furnaces)) {
      for (const [k, v] of data.furnaces) this.furnaces.set(k, v);
    }
    this.droppedItems = Array.isArray(data.droppedItems)
      ? data.droppedItems.map((d) => ({
          x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0,
          item: d.item, age: d.age || 0, maxAge: 300, pickupDelay: 0.25, pulling: false, spinOffset: 0,
        }))
      : [];
    this.deathPoint = data.deathPoint || null;
    this.discoveredStructures = new Set(data.discovered || []);
    this.killedBossIds = new Set(data.killedBossIds || []);
    // Strict Difficulty Rule: ALWAYS reset difficulty to 'normal' on load/launch
    this.difficulty = 'normal';
  }
}
