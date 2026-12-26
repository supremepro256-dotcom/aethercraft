// ============================================================================
// AETHERCRAFT — Main Game Orchestrator, Chunk Streaming, Input & Persistence
// ============================================================================

import { CHUNK_SIZE, SEA_LEVEL, BLOCKS } from './constants.js';
import { stringToSeed } from './noise.js';
import { TextureAtlas } from './textures.js';
import { World, chunkKey } from './world.js';
import { Renderer } from './renderer.js';
import { Inventory, tickFurnaces } from './crafting.js';
import { SoundEngine } from './audio.js';
import { Player } from './player.js';
import { UIManager } from './ui.js';

const SAVE_KEY = 'aethercraft_save_v1';

export class AethercraftGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.atlas = new TextureAtlas();
    this.renderer = new Renderer(this.canvas, this.atlas);
    this.audio = new SoundEngine();

    // Parse shared world URL query parameters if opened via a shared link!
    const urlParams = new URLSearchParams(window.location.search || '');
    this.seedStr = urlParams.get('seed') || 'AETHER-2026';
    this._sharedMode = urlParams.get('mode') === 'creative' ? 'creative' : 'survival';
    this._pendingSpawn = null;
    if (urlParams.has('x') && urlParams.has('y') && urlParams.has('z')) {
      const sx = Number(urlParams.get('x')), sy = Number(urlParams.get('y')), sz = Number(urlParams.get('z'));
      if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
        this._pendingSpawn = { x: sx, y: sy, z: sz, tod: urlParams.has('tod') ? Number(urlParams.get('tod')) : null };
      }
    }

    this.isMobile = this.renderer.isMobile || urlParams.get('touch') === '1';
    this.touchControlsEnabled = this.isMobile;
    this.deferredInstallPrompt = null;
    this._initPWA();

    this.world = new World(stringToSeed(this.seedStr));
    this.inventory = new Inventory(false);
    this.player = new Player(this.world, this.inventory, this.audio, this.renderer);

    this.onTitleScreen = true;
    this.thirdPerson = false;
    this.timeOfDay = 0.37; // Golden morning sunlight right on start!
    this.dayCycleEnabled = true;
    this.elapsedTime = 0;
    this.fps = 60;
    this._lastSpaceTap = 0;
    this._autosaveTimer = 0;

    // Input state (Pointer Lock + Drag-to-Look + Full Multi-Touch Mobile Controls!)
    this.isPointerLocked = false;
    this.input = {
      keys: {},
      mining: false,
      touchMining: false,
      touchJump: false,
      touchCrouch: false,
      joyX: 0,
      joyY: 0,
      dragging: false,
      dragMoved: false,
      lastMouseX: 0,
      lastMouseY: 0,
      mouseDownX: 0,
      mouseDownY: 0,
    };

    this.ui = new UIManager(this);
    this._wirePlayerCallbacks();

    // Pre-generate immediate spawn chunks synchronously so the very first rendered frame is breathtaking!
    this._primeSpawnChunks(3);
    this._bindInput();

    this._lastFrame = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _initPWA() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (this.ui) this.ui.updateInstallButtons();
    });
    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      if (this.ui) {
        this.ui.updateInstallButtons();
        this.ui.showToast('AETHERCRAFT Installed — Launch Fullscreen from Home Screen!');
      }
    });
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  isStandaloneApp() {
    return window.matchMedia?.('(display-mode: fullscreen)').matches
      || window.matchMedia?.('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
  }

  isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }

  async requestFullscreenMode() {
    this._userExitedFullscreen = false;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req && !this.isFullscreenActive()) {
      try {
        const p = req.call(el, { navigationUI: 'hide' });
        if (p && typeof p.then === 'function') await p;
      } catch {}
    }
    if (this.isMobile && screen.orientation && typeof screen.orientation.lock === 'function') {
      try {
        await screen.orientation.lock('landscape');
      } catch {}
    }
    this.renderer.resize();
  }

  async toggleFullscreenMode() {
    if (this.isFullscreenActive()) {
      this._userExitedFullscreen = true;
      const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (exit) {
        try {
          const p = exit.call(document);
          if (p && typeof p.then === 'function') await p;
        } catch {}
      }
      this.renderer.resize();
      return false;
    }
    await this.requestFullscreenMode();
    return this.isFullscreenActive();
  }

  async lockLandscapeMode() {
    await this.requestFullscreenMode();
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      try {
        await screen.orientation.lock('landscape');
        this.renderer.resize();
        return 'locked';
      } catch {}
    }
    this.renderer.resize();
    return window.innerWidth >= window.innerHeight ? 'already' : 'manual';
  }

  async promptInstallOrFullscreen() {
    if (this.deferredInstallPrompt) {
      try {
        this.deferredInstallPrompt.prompt();
        const choice = await this.deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          this.deferredInstallPrompt = null;
          this.ui?.updateInstallButtons();
        }
        return;
      } catch {}
    }
    if (!this.isMobile) {
      const nowFull = await this.toggleFullscreenMode();
      this.ui?.showToast(nowFull ? 'Fullscreen Mode Active (F11 to toggle)' : 'Exited Fullscreen');
      return;
    }
    const mode = await this.lockLandscapeMode();
    if (this.isIOS() && !this.isStandaloneApp()) {
      this.ui?.showToast(mode === 'manual'
        ? 'Rotate phone sideways · Tap Share ⬆ → "Add to Home Screen" for full screen!'
        : 'iPhone/iPad: Tap Share ⬆ → "Add to Home Screen" for full screen!');
    } else if (mode === 'locked') {
      this.ui?.showToast('Fullscreen Landscape Active!');
    } else if (mode === 'manual') {
      this.ui?.showToast('Rotate your phone sideways for Landscape Mode');
    } else if (!this.isStandaloneApp()) {
      this.ui?.showToast('Fullscreen Landscape Active · Tip: Add to Home Screen');
    }
  }

  _wirePlayerCallbacks() {
    this.player.onInventoryChanged = () => this.ui.refreshHotbar();
    this.player.onToast = (msg) => this.ui.showToast(msg);
  }

  _primeSpawnChunks(radius = 3) {
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcz = Math.floor(this.player.z / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.world.generateChunk(pcx + dx, pcz + dz);
      }
    }
    // Build initial light & meshes for spawn area
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const ch = this.world.getChunk(pcx + dx, pcz + dz);
        if (ch && ch.dirtyMesh) {
          this.renderer.uploadChunkMesh(ch, this.world.buildChunkMeshData(ch));
        }
      }
    }
  }

  _clearWorldGPU() {
    for (const ch of this.world.chunks.values()) {
      this.renderer.freeChunk(ch);
    }
    this.world.chunks.clear();
    this.renderer.particles = [];
    this.renderer.entities = [];
  }

  startNewWorld(seedStr, creative, quality, spawnOverride = null) {
    // Request Fullscreen immediately inside the synchronous click/Enter user gesture on BOTH PC and Mobile!
    this.requestFullscreenMode();
    this.audio.unlock();
    this.renderer.applyQualityPreset(quality);
    if (seedStr !== this.seedStr) {
      this._clearWorldGPU();
      this.seedStr = seedStr;
      this.world = new World(stringToSeed(seedStr));
    }
    this.inventory = new Inventory(creative);
    this.player = new Player(this.world, this.inventory, this.audio, this.renderer);
    this.player.creative = creative;
    const sp = spawnOverride || this._pendingSpawn;
    if (sp) {
      this.player.teleportTo(sp.x, sp.y, sp.z);
      if (sp.tod != null) this.timeOfDay = sp.tod;
      this._pendingSpawn = null;
    }
    this._wirePlayerCallbacks();
    this._primeSpawnChunks(3);

    this.onTitleScreen = false;
    this.ui.lastBiomeId = -1;
    this.ui.hideTitle();
    this.ui.refreshHotbar();
    this.ui.syncTouchControlsVisibility();
    if (!this.isMobile) {
      this.requestPointerLock();
    }

    const bio = this.world.getBiomeAt(Math.floor(this.player.x), Math.floor(this.player.z));
    // Seed a couple of nearby wildlife/mobs right in front of the player so the world feels immediately alive!
    if (this.renderer.entities.length < 4) {
      const px = this.player.x, py = this.player.y, pz = this.player.z;
      if (py < 28) {
        this.renderer.entities.push(this.renderer._makeMob('zombie', px + 4, 18, pz - 4));
        this.renderer.entities.push(this.renderer._makeMob('spider', px - 5, 18, pz - 3));
      } else {
        const c1 = this.world.sampler.sampleColumn(Math.floor(px + 4), Math.floor(pz - 3));
        const c2 = this.world.sampler.sampleColumn(Math.floor(px - 5), Math.floor(pz - 3));
        if (c1.height > SEA_LEVEL) this.renderer.entities.push(this.renderer._makeMob('sheep', px + 4.5, c1.height + 1, pz - 3.5));
        if (c2.height > SEA_LEVEL) this.renderer.entities.push(this.renderer._makeMob('cow', px - 5.5, c2.height + 1, pz - 3.5));
      }
    }
    setTimeout(() => {
      this.ui.showDiscovery('Welcome to Aethercraft', bio.name, bio.subtitle);
      if (!creative) {
        this.ui.showToast(this.touchControlsEnabled
          ? 'Drag to Look · Tap Mob or HIT to Attack · Hold to Mine'
          : 'LMB Break / Hit Mobs · Press E to Craft · Explore nearby Mineshaft (M)');
      }
    }, 500);
  }

  hasSavedWorld() {
    try { return Boolean(localStorage.getItem(SAVE_KEY)); } catch { return false; }
  }

  buildSavePayload() {
    return {
      version: 1,
      seedStr: this.seedStr,
      timeOfDay: this.timeOfDay,
      world: this.world.serialize(),
      player: this.player.serialize(),
      inv: this.inventory.serialize(),
    };
  }

  saveWorld() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.buildSavePayload()));
    } catch {
      // Sandboxed iframe without localStorage access: silently skip
    }
  }

  importWorldData(data, quality = null) {
    this.requestFullscreenMode();
    this.audio.unlock();
    if (quality) this.renderer.applyQualityPreset(quality);
    this._clearWorldGPU();
    this.seedStr = data.seedStr || 'AETHER-2026';
    this.timeOfDay = data.timeOfDay ?? 0.37;
    this.world = new World(stringToSeed(this.seedStr));
    this.world.deserialize(data.world);
    this.inventory = new Inventory(false);
    this.inventory.deserialize(data.inv);
    this.player = new Player(this.world, this.inventory, this.audio, this.renderer);
    this.player.deserialize(data.player);
    this._wirePlayerCallbacks();
    this._primeSpawnChunks(3);

    this.onTitleScreen = false;
    this.ui.lastBiomeId = -1;
    this.ui.closeModal();
    this.ui.hideTitle();
    this.ui.refreshHotbar();
    this.ui.syncTouchControlsVisibility();
    this.ui.showToast('Shared World Loaded!');
    if (!this.isMobile) {
      this.requestPointerLock();
    }
  }

  loadSavedWorld(quality) {
    this.audio.unlock();
    this.renderer.applyQualityPreset(quality);
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return this.startNewWorld(this.seedStr, false, quality);
      this.importWorldData(JSON.parse(raw), quality);
      this.ui.showToast('Saved World Restored');
    } catch {
      this.startNewWorld(this.seedStr, false, quality);
    }
  }

  getShareCode() {
    const p = this.player;
    const m = p.creative ? 'creative' : 'survival';
    return `AETHER|${this.seedStr}|${m}|${Math.round(p.x)}|${Math.round(p.y)}|${Math.round(p.z)}|${this.timeOfDay.toFixed(2)}`;
  }

  getShareLink() {
    const p = this.player;
    const params = new URLSearchParams({
      seed: this.seedStr,
      mode: p.creative ? 'creative' : 'survival',
      x: String(Math.round(p.x)),
      y: String(Math.round(p.y)),
      z: String(Math.round(p.z)),
      tod: this.timeOfDay.toFixed(2),
    });
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    }
    return this.getShareCode();
  }

  applyShareInput(text) {
    const raw = (text || '').trim();
    if (!raw) return false;
    try {
      // Handle full URL with ?seed=...
      if (raw.includes('seed=')) {
        const q = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : raw;
        const params = new URLSearchParams(q);
        const seed = params.get('seed') || 'AETHER-2026';
        const creative = params.get('mode') === 'creative';
        const x = Number(params.get('x'));
        const y = Number(params.get('y'));
        const z = Number(params.get('z'));
        const tod = params.has('tod') ? Number(params.get('tod')) : null;
        const sp = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) ? { x, y, z, tod } : null;
        this.startNewWorld(seed, creative, this.renderer.settings.quality, sp);
        return true;
      }
      // Handle compact AETHER|seed|mode|x|y|z|tod code
      if (raw.startsWith('AETHER|')) {
        const [, seed, mode, x, y, z, tod] = raw.split('|');
        const sp = { x: Number(x) || 0, y: Number(y) || 44, z: Number(z) || 0, tod: tod ? Number(tod) : null };
        this.startNewWorld(seed || 'AETHER-2026', mode === 'creative', this.renderer.settings.quality, sp);
        return true;
      }
      // Handle pasted JSON world save
      if (raw.startsWith('{')) {
        this.importWorldData(JSON.parse(raw));
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  exportWorldFile() {
    const json = JSON.stringify(this.buildSavePayload());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethercraft-${this.seedStr.toLowerCase().replace(/[^a-z0-9-_]/g, '')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  captureSnapshot() {
    // Render one clean frame right before reading canvas pixels so snapshot is never blank
    this.renderer.render(this.world, null, {
      pos: this.player.getEyePos(),
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      fov: this.renderer.settings.fov + this.player.fovOffset,
      time: this.elapsedTime,
      timeOfDay: this.timeOfDay,
      underwater: this.player.headUnderwater,
      heldItem: this.inventory.getHeld(),
      swingProg: 0,
      walkBob: 0,
      targetHit: null,
      breakProgress: 0,
      thirdPerson: this.thirdPerson,
      hideHand: true,
    });
    const url = this.canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethercraft-${this.seedStr.toLowerCase()}.png`;
    a.click();
  }

  requestPointerLock() {
    if (this.canvas.requestPointerLock) {
      try {
        const res = this.canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag-to-look works seamlessly
      }
    }
  }

  releasePointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch {}
    }
  }

  _bindInput() {
    this._wasFullscreen = this.isFullscreenActive();
    this._userExitedFullscreen = false;

    const onFullscreenChange = () => {
      const nowFull = this.isFullscreenActive();
      if (this._wasFullscreen && !nowFull) {
        this._userExitedFullscreen = true;
      }
      this._wasFullscreen = nowFull;
      this.renderer.resize();
      setTimeout(() => this.renderer.resize(), 120);
      this.ui?.updateInstallButtons();
      if (this.ui?.activeModal === 'pause') this.ui.renderModal();
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    // Automatic Full-Screen launch on PC: try immediately (works in PWA/app contexts) AND arm first-click auto-fullscreen!
    if (!this.isMobile && !this.isStandaloneApp()) {
      this.requestFullscreenMode();
      const autoEnterFullscreen = (ev) => {
        if (this.isFullscreenActive() || this._userExitedFullscreen) return;
        if (ev.type === 'keydown' && (ev.code === 'Escape' || ev.code === 'F11' || ev.target?.tagName === 'INPUT' || ev.target?.tagName === 'TEXTAREA')) return;
        this.requestFullscreenMode();
      };
      window.addEventListener('pointerdown', autoEnterFullscreen, { capture: true, once: true });
      window.addEventListener('keydown', autoEnterFullscreen, { capture: true, once: true });
    }

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
      if (!this.isPointerLocked) this.input.mining = false;
    });

    window.addEventListener('keydown', (e) => {
      // F11 or Alt+Enter toggles Full-Screen cleanly on PC anytime (Title Screen or in-game)
      if ((e.code === 'F11' || (e.altKey && e.code === 'Enter')) && !e.repeat) {
        e.preventDefault();
        this.toggleFullscreenMode();
        return;
      }
      if (this.onTitleScreen) {
        if (e.code === 'Enter' && !e.repeat && (!e.target || e.target.tagName !== 'BUTTON')) {
          document.getElementById('btn-play')?.click();
        }
        return;
      }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      this.audio.unlock();
      this.input.keys[e.code] = true;
      const k = (e.key || '').toLowerCase();

      // Modal shortcuts (guard against key-repeat bounce)
      if ((e.code === 'Escape' || k === 'escape') && !e.repeat) {
        if (this.ui.activeModal) this.ui.closeModal();
        else this.ui.openModal('pause');
        return;
      }
      if ((e.code === 'KeyE' || e.code === 'KeyI' || k === 'e' || k === 'i') && !e.repeat) {
        e.preventDefault();
        if (this.ui.activeModal === 'craft' || this.ui.activeModal === 'workbench') this.ui.closeModal();
        else if (!this.ui.activeModal) this.ui.openModal('craft');
        return;
      }
      if ((e.code === 'KeyM' || k === 'm') && !e.repeat) {
        e.preventDefault();
        if (this.ui.activeModal === 'map') this.ui.closeModal();
        else if (!this.ui.activeModal) this.ui.openModal('map');
        return;
      }
      if ((e.code === 'KeyP' || k === 'p') && !e.repeat) {
        if (this.ui.activeModal === 'pause') this.ui.closeModal();
        else if (!this.ui.activeModal) this.ui.openModal('pause');
        return;
      }

      if (this.ui.activeModal) return;

      // Hotbar keys 1-9
      if (e.code.startsWith('Digit') || (k >= '1' && k <= '9')) {
        const idx = (k >= '1' && k <= '9') ? (parseInt(k, 10) - 1) : (parseInt(e.code.slice(5), 10) - 1);
        if (idx >= 0 && idx <= 8) {
          this.inventory.selected = idx;
          this.ui.refreshHotbar();
        }
      }

      // Double-tap Space for Creative Flight!
      if (e.code === 'Space' && !e.repeat && this.player.creative) {
        const now = performance.now();
        if (now - this._lastSpaceTap < 300) {
          this.player.flying = !this.player.flying;
          this.player.vy = 0;
          this.ui.showToast(this.player.flying ? 'Flight Enabled (Space Up / Shift Down)' : 'Flight Disabled');
        }
        this._lastSpaceTap = now;
      }

      // R = Place / Interact keyboard shortcut
      if ((e.code === 'KeyR' || k === 'r') && !e.repeat) {
        this._triggerPrimaryUse();
      }
      // V / F5 = Toggle Third-Person Camera
      if ((e.code === 'KeyV' || k === 'v' || e.code === 'F5') && !e.repeat) {
        e.preventDefault();
        this.thirdPerson = !this.thirdPerson;
        this.ui.showToast(this.thirdPerson ? 'Third-Person Camera' : 'First-Person Camera');
      }
      // H = Photo Mode (Hide HUD)
      if ((e.code === 'KeyH' || k === 'h') && !e.repeat) {
        const hidden = this.ui.toggleHudHidden();
        if (!hidden) this.ui.showToast('HUD Restored');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.input.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.input.keys = {};
      this.input.mining = false;
      this.input.dragging = false;
    });

    // Mouse Wheel cycles hotbar
    window.addEventListener('wheel', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.inventory.selected = (this.inventory.selected + dir + 9) % 9;
      this.ui.refreshHotbar();
    }, { passive: true });

    // Mouse Look (Pointer Lock OR Drag-to-Look fallback)
    window.addEventListener('mousemove', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      const sens = 0.0024;
      if (this.isPointerLocked) {
        this.player.yaw -= e.movementX * sens;
        this.player.pitch = Math.max(-1.53, Math.min(1.53, this.player.pitch - e.movementY * sens));
      } else if (this.input.dragging) {
        const dx = e.clientX - this.input.lastMouseX;
        const dy = e.clientY - this.input.lastMouseY;
        this.input.lastMouseX = e.clientX;
        this.input.lastMouseY = e.clientY;
        if (Math.hypot(e.clientX - this.input.mouseDownX, e.clientY - this.input.mouseDownY) > 5) {
          this.input.dragMoved = true;
          this.input.mining = false;
        }
        this.player.yaw -= dx * sens * 1.45;
        this.player.pitch = Math.max(-1.53, Math.min(1.53, this.player.pitch - dy * sens * 1.45));
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      this.audio.unlock();

      if (!this.isPointerLocked && !this.touchControlsEnabled) {
        // Attempt pointer lock cleanly on desktop, while keeping drag-look fallback
        this.requestPointerLock();
      }

      if (e.button === 0) {
        const hitMob = this.player.tryHitAtScreenPoint(
          this.isPointerLocked ? null : e.clientX,
          this.isPointerLocked ? null : e.clientY
        );
        this.input.mining = !hitMob;
        this.input.dragging = !this.isPointerLocked;
        this.input.dragMoved = false;
        this.input.mouseDownX = this.input.lastMouseX = e.clientX;
        this.input.mouseDownY = this.input.lastMouseY = e.clientY;
      } else if (e.button === 2) {
        this._triggerPrimaryUse();
      } else if (e.button === 1) {
        // Middle-click Pick Block!
        e.preventDefault();
        const hit = this.player.targetHit;
        if (hit && BLOCKS[hit.id]) {
          const existing = this.inventory.slots.findIndex((s) => s && s.id === hit.id);
          if (existing >= 0 && existing < 9) {
            this.inventory.selected = existing;
          } else if (this.player.creative) {
            this.inventory.slots[this.inventory.selected] = { id: hit.id, count: 64 };
          }
          this.ui.refreshHotbar();
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.input.mining = false;
        this.input.dragging = false;
      }
    });

    // Mobile Multi-Touch Canvas Controls: Drag-to-Look, Quick Tap to Hit Mob or Use/Place, Long-Press to Mine!
    let lookTouchId = null;
    let lookStartX = 0, lookStartY = 0, lookLastX = 0, lookLastY = 0;
    let lookMoved = false, lookStartTime = 0, holdMineTimer = null;

    this.canvas.addEventListener('touchstart', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      e.preventDefault();
      this.audio.unlock();
      if (!this.touchControlsEnabled) {
        this.touchControlsEnabled = true;
        this.ui.syncTouchControlsVisibility();
      }
      if (lookTouchId !== null) return;
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lookStartX = lookLastX = t.clientX;
      lookStartY = lookLastY = t.clientY;
      lookMoved = false;
      lookStartTime = performance.now();
      clearTimeout(holdMineTimer);
      holdMineTimer = setTimeout(() => {
        if (lookTouchId !== null && !lookMoved) {
          this.input.touchMining = true;
        }
      }, 240);
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== lookTouchId) continue;
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        if (!lookMoved && Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY) > 10) {
          lookMoved = true;
          clearTimeout(holdMineTimer);
          this.input.touchMining = false;
        }
        const tSens = 0.0054;
        this.player.yaw -= dx * tSens;
        this.player.pitch = Math.max(-1.53, Math.min(1.53, this.player.pitch - dy * tSens));
      }
    }, { passive: false });

    const endCanvasTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== lookTouchId) continue;
        clearTimeout(holdMineTimer);
        const dtMs = performance.now() - lookStartTime;
        const wasTap = !lookMoved && dtMs < 260;
        lookTouchId = null;
        this.input.touchMining = false;
        if (wasTap && !this.onTitleScreen && !this.ui.activeModal) {
          // Tap directly on a mob to strike it instantly, otherwise place/interact/use!
          if (!this.player.tryHitAtScreenPoint(t.clientX, t.clientY)) {
            this._triggerPrimaryUse();
          }
        }
      }
    };
    this.canvas.addEventListener('touchend', endCanvasTouch, { passive: true });
    this.canvas.addEventListener('touchcancel', endCanvasTouch, { passive: true });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const onViewportResize = () => {
      this.renderer.resize();
      setTimeout(() => this.renderer.resize(), 120);
      setTimeout(() => this.renderer.resize(), 320);
    };
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('orientationchange', onViewportResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.renderer.resize());
    }
    if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
      screen.orientation.addEventListener('change', onViewportResize);
    }
  }

  _triggerPrimaryUse() {
    this.player.usePrimaryAction(
      () => this.ui.openModal('workbench'),
      (key) => this.ui.openModal('furnace', key),
      (key) => this.ui.openModal('chest', key),
      (msg) => this.ui.showToast(msg)
    );
    this.ui.refreshHotbar();
  }

  // Time-sliced incremental chunk streaming & remeshing (zero frame stutters!)
  _streamChunks() {
    const rd = this.renderer.settings.renderDistance;
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcz = Math.floor(this.player.z / CHUNK_SIZE);
    const sw = this.renderer.isSoftwareGPU;

    // 1. Find closest ungenerated chunk within render radius
    const genBudget = sw ? 1 : 2;
    const missing = [];
    for (let dz = -rd; dz <= rd; dz++) {
      for (let dx = -rd; dx <= rd; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > (rd + 0.5) * (rd + 0.5)) continue;
        const cx = pcx + dx, cz = pcz + dz;
        if (!this.world.chunks.has(chunkKey(cx, cz))) {
          missing.push({ cx, cz, d2 });
        }
      }
    }
    missing.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < Math.min(genBudget, missing.length); i++) {
      this.world.generateChunk(missing[i].cx, missing[i].cz);
    }

    // 2. Rebuild closest dirty chunk meshes
    const meshBudget = sw ? 2 : 3;
    const dirty = [];
    for (const ch of this.world.chunks.values()) {
      if (!ch.generated || !ch.dirtyMesh) continue;
      const d2 = (ch.cx - pcx) ** 2 + (ch.cz - pcz) ** 2;
      dirty.push({ ch, d2 });
    }
    dirty.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < Math.min(meshBudget, dirty.length); i++) {
      const ch = dirty[i].ch;
      this.renderer.uploadChunkMesh(ch, this.world.buildChunkMeshData(ch));
    }

    // 3. Unload far chunks beyond renderDistance + 2.5 to keep RAM & GPU lean
    const unloadR2 = (rd + 2.5) ** 2;
    for (const [k, ch] of this.world.chunks) {
      const d2 = (ch.cx - pcx) ** 2 + (ch.cz - pcz) ** 2;
      if (d2 > unloadR2) {
        this.renderer.freeChunk(ch);
        this.world.chunks.delete(k);
      }
    }
  }

  _loop(now) {
    const rawDt = (now - this._lastFrame) / 1000;
    this._lastFrame = now;
    const dt = Math.min(rawDt, 0.06);
    if (rawDt > 0.001) this.fps = this.fps * 0.90 + (1 / rawDt) * 0.10;
    this.elapsedTime += dt;

    // Day/Night clock (1 full 24h cycle ~ 10 minutes real-time)
    if (this.dayCycleEnabled && !this.onTitleScreen && !this.ui.activeModal) {
      this.timeOfDay = (this.timeOfDay + dt / 600) % 1.0;
    }

    // Stream chunks around camera
    this._streamChunks();

    if (this.onTitleScreen) {
      // Cinematic sweeping AAA console title orbit camera over the Highlands, Watchtower & Sky!
      const ang = this.elapsedTime * 0.13 + 0.45;
      const orbitR = 32;
      const camX = 24 + Math.cos(ang) * orbitR;
      const camZ = -20 + Math.sin(ang) * orbitR;
      const camY = SEA_LEVEL + 21 + Math.sin(ang * 1.4) * 2.8;
      const lookX = 26, lookY = SEA_LEVEL + 16, lookZ = -22;
      const dx = lookX - camX, dy = lookY - camY, dz = lookZ - camZ;
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));

      this.renderer.updateParticlesAndWildlife(dt, [camX, camY, camZ], this.world, this.renderer.skyState.dayFactor, null);
      this.renderer.render(this.world, null, {
        pos: [camX, camY, camZ],
        yaw,
        pitch,
        fov: 66,
        time: this.elapsedTime,
        timeOfDay: 0.36 + Math.sin(this.elapsedTime * 0.04) * 0.05,
        underwater: false,
        heldItem: null,
        swingProg: 0,
        walkBob: 0,
        targetHit: null,
        breakProgress: 0,
        thirdPerson: false,
        hideHand: true,
      });
    } else {
      const uiOpen = this.ui.activeModal !== null;
      this.player.update(dt, this.input, uiOpen);
      tickFurnaces(this.world, dt);
      this.renderer.updateParticlesAndWildlife(dt, this.player.getEyePos(), this.world, this.renderer.skyState.dayFactor, this.player);
      this.audio.tickAmbientMusic(dt, this.renderer.skyState.dayFactor);

      // Periodic autosave every 30s
      this._autosaveTimer += dt;
      if (this._autosaveTimer > 30) {
        this._autosaveTimer = 0;
        this.saveWorld();
      }

      // Skip redundant WebGL redraws while a fullscreen modal covers the canvas on software WebGL
      if (!uiOpen || !this.renderer.isSoftwareGPU || (this.renderer._frameCounter % 6 === 0)) {
        this.renderer.render(this.world, null, {
          pos: this.player.getEyePos(),
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          fov: this.renderer.settings.fov + this.player.fovOffset,
          time: this.elapsedTime,
          timeOfDay: this.timeOfDay,
          underwater: this.player.headUnderwater,
          heldItem: this.inventory.getHeld(),
          swingProg: this.player.swingProg,
          walkBob: this.player.walkBob,
          targetHit: this.player.targetHit,
          breakProgress: this.player.breakProgress,
          thirdPerson: this.thirdPerson,
          hideHand: this.ui.hudHidden,
        });
      } else {
        this.renderer._frameCounter++;
      }

      this.ui.updateHUD(this.fps, this.timeOfDay);
    }

    // On software rasterizers, yield a tiny breathing slice so browser UI & capture never starve
    if (this.renderer.isSoftwareGPU) {
      setTimeout(() => requestAnimationFrame((t) => this._loop(t)), 16);
    } else {
      requestAnimationFrame((t) => this._loop(t));
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__AETHERCRAFT__ = new AethercraftGame();
});
