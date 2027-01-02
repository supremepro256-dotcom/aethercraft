// ============================================================================
// AETHERCRAFT — Main Game Orchestrator, Chunk Streaming, Input & Persistence
// ============================================================================

import { B, MAT, CHUNK_SIZE, SEA_LEVEL, BLOCKS, DIFFICULTY } from './constants.js';
import { stringToSeed } from './noise.js';
import { TextureAtlas } from './textures.js';
import { World, chunkKey } from './world.js';
import { Renderer } from './renderer.js';
import { Inventory, tickFurnaces } from './crafting.js';
import { SoundEngine } from './audio.js';
import { Player } from './player.js';
import { UIManager } from './ui.js';
import { decayVillagerReputation, restockVillagerOffers } from './villagers.js';

const SAVE_KEY = 'aethercraft_save_v5';
const LEGACY_SAVE_KEY = 'aethercraft_save_v1';
const SAVE_META_KEY = 'aethercraft_save_meta_v5';
const IDB_NAME = 'AethercraftWorldDB';
const IDB_STORE = 'saves';
const IDB_RECORD_KEY = 'primary';

// Dual IndexedDB + localStorage World Save Storage (high-capacity, crash-resistant, offline-safe)
const WorldStorage = {
  _dbPromise: null,
  _openDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (!this._dbPromise) {
      this._dbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open(IDB_NAME, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return this._dbPromise;
  },

  async write(payload) {
    const meta = {
      hasSave: true,
      seedStr: payload.seedStr || 'AETHER-2026',
      savedAt: payload.savedAt || Date.now(),
      modCount: Array.isArray(payload.world?.mods) ? payload.world.mods.length : 0,
      creative: Boolean(payload.player?.creative),
    };
    let savedIdb = false;
    let savedLs = false;

    const db = await this._openDB();
    if (db) {
      savedIdb = await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(payload, IDB_RECORD_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }

    try {
      localStorage.setItem(SAVE_META_KEY, JSON.stringify(meta));
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      savedLs = true;
    } catch {
      // Large world exceeded localStorage quota — IndexedDB holds full world safely!
      try { localStorage.setItem(SAVE_META_KEY, JSON.stringify(meta)); } catch {}
    }
    return { ok: savedIdb || savedLs, meta };
  },

  writeSyncBackup(payload) {
    try {
      const meta = {
        hasSave: true,
        seedStr: payload.seedStr || 'AETHER-2026',
        savedAt: payload.savedAt || Date.now(),
        modCount: Array.isArray(payload.world?.mods) ? payload.world.mods.length : 0,
        creative: Boolean(payload.player?.creative),
      };
      localStorage.setItem(SAVE_META_KEY, JSON.stringify(meta));
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  },

  async read() {
    let idbData = null;
    const db = await this._openDB();
    if (db) {
      idbData = await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }

    let lsData = null;
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
      if (raw) lsData = JSON.parse(raw);
    } catch {}

    if (idbData && lsData) {
      return (idbData.savedAt || 0) >= (lsData.savedAt || 0) ? idbData : lsData;
    }
    return idbData || lsData || null;
  },

  readMetaSync() {
    try {
      const rawMeta = localStorage.getItem(SAVE_META_KEY);
      if (rawMeta) return JSON.parse(rawMeta);
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          hasSave: true,
          seedStr: parsed.seedStr || 'AETHER-2026',
          savedAt: parsed.savedAt || null,
          modCount: Array.isArray(parsed.world?.mods) ? parsed.world.mods.length : 0,
          creative: Boolean(parsed.player?.creative),
        };
      }
    } catch {}
    return null;
  },
};

const LOADING_TIPS = [
  'Tip: Hold RMB to eat food, draw Bows, charge Crossbows, or throw Tridents.',
  'Tip: Surround an Enchanting Table with 15 Bookshelves to unlock Level 30 offers.',
  'Tip: Drink a Milk Bucket to clear Mining Fatigue III and Cave Spider Poison.',
  'Tip: Combine Enchanted Books or repair gear on the forged Anvil (up to 39 levels).',
  'Tip: Blast Furnaces smelt ores at 2x speed; Smokers cook food at 2x speed.',
  'Tip: Defeat Woodland Mansion Evokers to claim a guaranteed Totem of Undying.',
  'Tip: Hold a Totem of Undying in either hand to survive fatal damage.',
  'Tip: Place dry Sponges underwater to clear rooms inside Ocean Monuments.',
];

const BOOT_LOADER_HTML = `  <div id="boot-loader" role="status" aria-live="polite" style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(ellipse at 50% 34%,#182438 0%,#0d121b 55%,#070a0f 100%);color:#f0f2f5;font-family:'Inter','Segoe UI',system-ui,-apple-system,sans-serif;transition:opacity 0.36s ease;opacity:1;">
    <div class="boot-card" style="width:min(500px,100%);padding:34px 32px 28px;border-radius:16px;background:rgba(13,17,24,0.84);border:1px solid rgba(255,255,255,0.12);box-shadow:0 24px 70px rgba(0,0,0,0.62),inset 0 1px 0 rgba(255,255,255,0.07);text-align:center;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.28em;text-transform:uppercase;color:#e8b85c;margin-bottom:10px;">Open-World Voxel Sandbox</div>
      <div style="font-size:clamp(30px,5.2vw,44px);font-weight:800;letter-spacing:0.14em;line-height:1.05;color:#ffffff;text-shadow:0 6px 26px rgba(232,184,92,0.22);margin-bottom:8px;">AETHERCRAFT</div>
      <div id="boot-subtitle" style="font-size:13px;color:rgba(218,226,238,0.72);letter-spacing:0.04em;margin-bottom:24px;">Initializing PBR Voxel Engine</div>
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px;">
        <span id="boot-stage" style="font-size:12px;font-weight:600;color:rgba(236,241,248,0.88);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Starting engine...</span>
        <span id="boot-pct" style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:#f5c969;letter-spacing:0.02em;flex-shrink:0;">0%</span>
      </div>
      <div style="width:100%;height:11px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);overflow:hidden;box-shadow:inset 0 2px 6px rgba(0,0,0,0.5);">
        <div id="boot-bar-fill" style="width:0%;height:100%;border-radius:999px;background:linear-gradient(90deg,#d9932e 0%,#f5c969 55%,#7ee2a8 100%);box-shadow:0 0 16px rgba(245,201,105,0.55);transition:width 0.14s ease-out;"></div>
      </div>
      <div id="boot-tip" style="margin-top:18px;font-size:11.5px;line-height:1.5;color:rgba(195,206,222,0.62);min-height:18px;">Tip: Hold RMB to eat food, charge Crossbows, draw Bows, or throw Tridents.</div>
    </div>
  </div>`;

// Yield control past the next browser paint so progressive loading bars repaint smoothly!
function yieldToPaint() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(finish, 0));
      setTimeout(finish, 48);
    } else {
      setTimeout(finish, 0);
    }
  });
}

export class AethercraftGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.atlas = null;
    this.renderer = null;
    this.audio = null;
    this.world = null;
    this.inventory = null;
    this.player = null;
    this.ui = null;

    this.ready = false;
    this._booted = false;
    this._isLoadingWorld = false;
    this._loaderPct = 0;
    this._loaderHideTimer = null;
    this._loadingProgressLog = [];

    // Parse shared world URL query parameters if opened via a shared link!
    const urlParams = new URLSearchParams(window.location.search || '');
    this._urlParams = urlParams;
    this.seedStr = urlParams.get('seed') || 'AETHER-2026';
    this._sharedMode = urlParams.get('mode') === 'creative' ? 'creative' : 'survival';
    this._pendingSpawn = null;
    if (urlParams.has('x') && urlParams.has('y') && urlParams.has('z')) {
      const sx = Number(urlParams.get('x')), sy = Number(urlParams.get('y')), sz = Number(urlParams.get('z'));
      if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
        this._pendingSpawn = { x: sx, y: sy, z: sz, tod: urlParams.has('tod') ? Number(urlParams.get('tod')) : null };
      }
    }

    this.isMobile = (typeof window !== 'undefined') && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0 || urlParams.get('touch') === '1');
    this.touchControlsEnabled = this.isMobile;
    this.deferredInstallPrompt = null;
    this.savedMeta = WorldStorage.readMetaSync();
    this.lastSaveTime = this.savedMeta?.savedAt || null;
    this._initPWA();

    // Strict 2-option Difficulty Mode (Normal / Hard ONLY) — ALWAYS defaults to Normal on fresh launch/reload!
    this.difficulty = DIFFICULTY.NORMAL;

    this.onTitleScreen = true;
    this.thirdPerson = false;
    this.timeOfDay = 0.37; // Golden morning sunlight right on start!
    this.dayCount = 0;
    this._villagerRestockTimer = 0;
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
      blocking: false,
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

    this._ensureLoaderDOM();
  }

  _ensureLoaderDOM() {
    let el = document.getElementById('boot-loader');
    if (!el && document.body) {
      document.body.insertAdjacentHTML('beforeend', BOOT_LOADER_HTML);
      el = document.getElementById('boot-loader');
    }
    return el;
  }

  showLoadingScreen(subtitle = 'Loading World...', stage = 'Initializing...', pct = 0) {
    const el = this._ensureLoaderDOM();
    if (!el) return;
    if (this._loaderHideTimer) {
      clearTimeout(this._loaderHideTimer);
      this._loaderHideTimer = null;
    }
    this._loaderPct = 0;
    this._loadingProgressLog = [];
    el.classList.remove('boot-fade-out');
    el.style.display = 'flex';
    el.style.opacity = '1';
    const subEl = document.getElementById('boot-subtitle');
    if (subEl && subtitle) subEl.textContent = subtitle;
    const tipEl = document.getElementById('boot-tip');
    if (tipEl) {
      tipEl.textContent = LOADING_TIPS[(Math.random() * LOADING_TIPS.length) | 0];
    }
    this.setLoadingProgress(pct, stage);
  }

  setLoadingProgress(pct, stage = null) {
    const clamped = Math.max(this._loaderPct || 0, Math.min(100, Math.round(pct)));
    this._loaderPct = clamped;
    const pctEl = document.getElementById('boot-pct');
    const fillEl = document.getElementById('boot-bar-fill');
    const stageEl = document.getElementById('boot-stage');
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (fillEl) fillEl.style.width = `${clamped}%`;
    if (stageEl && stage) stageEl.textContent = stage;
    const last = this._loadingProgressLog[this._loadingProgressLog.length - 1];
    if (!last || last.pct !== clamped || (stage && last.stage !== stage)) {
      this._loadingProgressLog.push({ pct: clamped, stage: stage || last?.stage || '', t: performance.now() });
    }
  }

  hideLoadingScreen() {
    const el = document.getElementById('boot-loader');
    if (!el) return;
    el.classList.add('boot-fade-out');
    if (this._loaderHideTimer) clearTimeout(this._loaderHideTimer);
    this._loaderHideTimer = setTimeout(() => {
      el.style.display = 'none';
      this._loaderHideTimer = null;
    }, 380);
  }

  _waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  _renderTitlePreviewFrame() {
    if (!this.renderer?.initialized || !this.world) return;
    const ang = this.elapsedTime * 0.11 + 3.65;
    const orbitR = 30;
    const lookX = 36, lookZ = 36;
    const villageGround = this.world.sampler.sampleColumn(lookX, lookZ).height;
    const lookY = Math.max(SEA_LEVEL + 6, villageGround + 5);
    const camX = lookX + Math.cos(ang) * orbitR;
    const camZ = lookZ + Math.sin(ang) * orbitR;
    const camGround = this.world.sampler.sampleColumn(Math.floor(camX), Math.floor(camZ)).height;
    const camY = Math.max(lookY + 12, camGround + 12) + Math.sin(ang * 1.4) * 2.2;
    const dx = lookX - camX, dy = lookY - camY, dz = lookZ - camZ;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    this.renderer.render(this.world, null, {
      pos: [camX, camY, camZ],
      yaw,
      pitch,
      fov: 66,
      time: this.elapsedTime,
      timeOfDay: 0.37,
      underwater: false,
      heldItem: null,
      offhandItem: null,
      shieldBlocking: false,
      crossbowLoaded: false,
      crossbowCharge: 0,
      armor: null,
      nightVision: 0,
      isInvisible: false,
      moveSpeed: 0,
      swingProg: 0,
      walkBob: 0,
      targetHit: null,
      breakProgress: 0,
      thirdPerson: false,
      cameraMode: 0,
      hideHand: true,
      weather: this.world.weather,
      lightningBolts: this.world.lightningBolts,
    });
  }

  async bootAsync() {
    if (this._booted) return;
    this._booted = true;
    try {
      this.showLoadingScreen('Initializing PBR Voxel Engine', 'Initializing 3D WebGL2 Engine...', 2);
      await yieldToPaint();

      // Phase 1: WebGL2 context + shader programs (2% -> 18%)
      this.atlas = new TextureAtlas({ lazy: true });
      this.renderer = new Renderer(this.canvas, this.atlas, { lazy: true });
      this.isMobile = this.renderer.isMobile || this._urlParams?.get('touch') === '1';
      this.touchControlsEnabled = this.isMobile;
      this.setLoadingProgress(4, 'Compiling WebGL2 Shaders...');
      await yieldToPaint();

      await this.renderer.initShadersAsync((done, total, label) => {
        this.setLoadingProgress(4 + (done / total) * 14, `Compiling Shaders (${done}/${total}) · ${label}`);
      }, yieldToPaint);

      // Phase 2: Procedural PBR voxel textures & item tiles (18% -> 46%)
      this.setLoadingProgress(18, 'Generating Procedural Voxel Textures...');
      await yieldToPaint();
      await this.atlas.generateAllAsync((done, total) => {
        this.setLoadingProgress(18 + (done / total) * 28, `Generating Voxel Textures (${done}/${total})...`);
      }, yieldToPaint, 14);

      // Phase 3: GPU texture arrays, shadow maps & post-FX FBOs (46% -> 56%)
      await this.renderer.uploadTexturesAndBuffersAsync((done, total, label) => {
        this.setLoadingProgress(46 + (done / total) * 10, label);
      }, yieldToPaint);

      // Phase 4: Audio, Biomes, Recipes, Enchantments, Player & UI (56% -> 63%)
      this.setLoadingProgress(58, 'Preparing Biomes, Recipes, Enchantments & Audio...');
      await yieldToPaint();
      this.audio = new SoundEngine();
      this.world = new World(stringToSeed(this.seedStr));
      this.inventory = new Inventory(false);
      this.player = new Player(this.world, this.inventory, this.audio, this.renderer);
      this.difficulty = DIFFICULTY.NORMAL;
      this.player.setDifficulty(DIFFICULTY.NORMAL);
      this.world.difficulty = DIFFICULTY.NORMAL;

      this.setLoadingProgress(61, 'Building HUD & Interface...');
      await yieldToPaint();
      this.ui = new UIManager(this);
      this._wirePlayerCallbacks();
      this._refreshSavedMetaAsync();
      this._bindInput();

      // Phase 5: Title-screen preview chunks, lighting & village meshes (63% -> 95%)
      await this._primeSpawnChunksAsync(3, 63, 95, {
        terrain: 'Generating Title Preview Chunks...',
        light: 'Computing World Lighting...',
        mesh: 'Building Village & Chunk Meshes...',
      });

      // Phase 6: Finalize live 3D Title Screen frame before revealing (95% -> 100%)
      this.setLoadingProgress(97, 'Finalizing Title Scene...');
      await yieldToPaint();
      this._renderTitlePreviewFrame();

      this.setLoadingProgress(100, 'Ready — Welcome to Aethercraft');
      this.ready = true;
      this._lastFrame = performance.now();
      requestAnimationFrame((t) => this._loop(t));
      await this._waitMs(140);
      this.hideLoadingScreen();
    } catch (err) {
      console.error('AETHERCRAFT boot failed:', err);
      const stageEl = document.getElementById('boot-stage');
      if (stageEl) stageEl.textContent = `Startup Error: ${err?.message || err}`;
    }
  }

  setDifficulty(mode, announce = false) {
    const next = mode === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
    this.difficulty = next;
    if (this.player) this.player.setDifficulty(next);
    if (this.world) this.world.difficulty = next;
    if (this.ui) {
      this.ui.syncDifficultyUI?.();
      if (announce) this.ui.showToast(`Difficulty set to ${next === DIFFICULTY.HARD ? 'Hard' : 'Normal'}`);
    }
    return next;
  }

  async _refreshSavedMetaAsync() {
    const data = await WorldStorage.read();
    if (data && data.world && data.player) {
      this.savedMeta = {
        hasSave: true,
        seedStr: data.seedStr || 'AETHER-2026',
        savedAt: data.savedAt || Date.now(),
        modCount: Array.isArray(data.world?.mods) ? data.world.mods.length : 0,
        creative: Boolean(data.player?.creative),
      };
      this.lastSaveTime = this.savedMeta.savedAt;
      if (this.ui) this.ui.updateSaveStatus();
    }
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
    if ('serviceWorker' in navigator && !window.location.pathname.includes('/dist/') && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        if (reg && reg.update) reg.update().catch(() => {});
      }).catch(() => {});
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
    this.player.onInventoryChanged = () => {
      this.ui.refreshHotbar();
      if ((this.ui.activeModal === 'craft' || this.ui.activeModal === 'workbench') &&
          document.activeElement?.id !== 'recipe-search-input') {
        this.ui.renderModal();
      }
    };
    this.player.onToast = (msg) => this.ui.showToast(msg);
    if (this.world) {
      this.world.onFluidReaction = (wx, wy, wz, resultBlock) => {
        const isObs = resultBlock === B.OBSIDIAN;
        this.renderer?.spawnHitParticles?.(wx + 0.5, wy + 0.9, wz + 0.5, isObs ? [0.48, 0.25, 0.68] : [0.85, 0.88, 0.92], 14);
        this.audio?.playHit?.(MAT.STONE);
      };
    }
  }

  _primeSpawnChunks(radius = 3) {
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcz = Math.floor(this.player.z / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.world.generateChunk(pcx + dx, pcz + dz);
      }
    }
    // Pass 1 & 2: Compute full skylight + cross-chunk neighbor lighting once all adjacent chunks finish loading!
    for (let pass = 0; pass < 2; pass++) {
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const ch = this.world.getChunk(pcx + dx, pcz + dz);
          if (ch && ch.generated) this.world.computeChunkLight(ch);
        }
      }
    }
    // Build & upload chunk meshes with finalized cross-chunk lighting
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const ch = this.world.getChunk(pcx + dx, pcz + dz);
        if (ch && ch.dirtyMesh) {
          this.renderer.uploadChunkMesh(ch, this.world.buildChunkMeshData(ch));
        }
      }
    }
  }

  async _primeSpawnChunksAsync(radius = 3, startPct = 24, endPct = 92, labels = {}) {
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcz = Math.floor(this.player.z / CHUNK_SIZE);
    const coords = [];
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        coords.push({ cx: pcx + dx, cz: pcz + dz, d2: dx * dx + dz * dz });
      }
    }
    coords.sort((a, b) => a.d2 - b.d2);
    const total = coords.length || 1;
    const span = Math.max(1, endPct - startPct);
    const pGenEnd = startPct + span * 0.44;
    const pLightEnd = startPct + span * 0.68;

    const terrainLabel = labels.terrain || 'Generating Terrain & Biomes...';
    const lightLabel = labels.light || 'Computing World Lighting...';
    const meshLabel = labels.mesh || 'Building Chunk Meshes...';

    // Stage 1: Generate terrain + structures per chunk batch
    let generatedAny = false;
    const genBatch = 4;
    for (let i = 0; i < total; i++) {
      const { cx, cz } = coords[i];
      const existing = this.world.getChunk(cx, cz);
      if (!existing || !existing.generated) {
        this.world.generateChunk(cx, cz);
        generatedAny = true;
      }
      const done = i + 1;
      if ((generatedAny && (done % genBatch === 0 || done === total)) || (!generatedAny && (done === Math.ceil(total / 2) || done === total))) {
        this.setLoadingProgress(startPct + (done / total) * (pGenEnd - startPct), `${terrainLabel} (${done}/${total})`);
        await yieldToPaint();
      }
    }

    // Stage 2: 2-pass skylight + cross-chunk neighbor lighting
    const lightTotal = total * 2;
    const lightBatch = 10;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < total; i++) {
        const ch = this.world.getChunk(coords[i].cx, coords[i].cz);
        if (ch && ch.generated) this.world.computeChunkLight(ch);
        const done = pass * total + i + 1;
        if (done % lightBatch === 0 || done === lightTotal) {
          this.setLoadingProgress(pGenEnd + (done / lightTotal) * (pLightEnd - pGenEnd), `${lightLabel} (Pass ${pass + 1}/2)`);
          await yieldToPaint();
        }
      }
    }

    // Stage 3: Build & upload chunk meshes
    let builtAny = false;
    const meshBatch = 4;
    for (let i = 0; i < total; i++) {
      const ch = this.world.getChunk(coords[i].cx, coords[i].cz);
      if (ch && ch.dirtyMesh) {
        this.renderer.uploadChunkMesh(ch, this.world.buildChunkMeshData(ch));
        builtAny = true;
      }
      const done = i + 1;
      if ((builtAny && (done % meshBatch === 0 || done === total)) || (!builtAny && (done === Math.ceil(total / 2) || done === total))) {
        this.setLoadingProgress(pLightEnd + (done / total) * (endPct - pLightEnd), `${meshLabel} (${done}/${total})`);
        await yieldToPaint();
      }
    }
  }

  _renderGameplayFrame() {
    if (!this.renderer?.initialized || !this.world || !this.player) return;
    this.renderer.render(this.world, null, {
      pos: this.player.getEyePos(),
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      fov: this.renderer.settings.fov + this.player.fovOffset,
      time: this.elapsedTime,
      timeOfDay: this.timeOfDay,
      underwater: this.player.headUnderwater,
      respirationLvl: this.inventory.getMaxArmorEnchantLevel('respiration'),
      heldItem: this.inventory.getHeld(),
      offhandItem: this.inventory.offhand,
      shieldBlocking: this.player.shieldBlocking,
      crossbowLoaded: this.player.crossbowLoaded,
      crossbowDrawing: this.player.crossbowDrawing,
      crossbowCharge: this.player.crossbowCharge,
      crossbowHand: this.player.crossbowHand,
      bowDrawing: this.player.bowDrawing,
      bowCharge: this.player.bowCharge,
      bowHand: this.player.bowHand,
      tridentDrawing: this.player.tridentDrawing,
      tridentCharge: this.player.tridentCharge,
      tridentHand: this.player.tridentHand,
      riptideTimer: this.player.riptideTimer,
      eating: this.player.eating,
      shearsSnipTimer: this.player.shearsSnipTimer,
      fishingBobber: this.player.fishingBobber,
      primedTnt: this.player.primedTnt,
      weather: this.world.weather,
      lightningBolts: this.world.lightningBolts,
      armor: this.inventory.armor,
      nightVision: this.player.nightVisionLevel,
      isInvisible: this.player.isInvisible,
      moveSpeed: Math.hypot(this.player.vx, this.player.vz),
      swingProg: this.player.swingProg,
      walkBob: this.player.walkBob,
      targetHit: this.player.targetHit,
      breakProgress: this.player.breakProgress,
      thirdPerson: this.thirdPerson,
      cameraMode: this.player.cameraMode,
      crouchOffset: this.player.crouchOffset,
      crouching: this.player.crouching,
      ridingHorse: this.player.ridingEntity,
      cameraRoll: this.player.cameraRoll || 0,
      hideHand: this.ui.hudHidden || Boolean(this.player.sleeping),
    });
  }

  _clearWorldGPU() {
    for (const ch of this.world.chunks.values()) {
      this.renderer.freeChunk(ch);
    }
    this.world.chunks.clear();
    this.renderer.particles = [];
    this.renderer.entities = [];
  }

  async startNewWorld(seedStr, creative, quality, spawnOverride = null, difficultyOverride = null) {
    if (!this.ready || this._isLoadingWorld) return;
    // Request Fullscreen & unlock Audio synchronously inside the click/Enter user gesture on BOTH PC and Mobile!
    this.requestFullscreenMode();
    this.audio.unlock();
    this._isLoadingWorld = true;

    try {
      const targetSeed = seedStr || 'AETHER-2026';
      this.showLoadingScreen(`Entering Seed · ${targetSeed}`, 'Configuring Graphics & Engine...', 4);
      await yieldToPaint();

      this.renderer.applyQualityPreset(quality);
      this.setLoadingProgress(12, targetSeed !== this.seedStr ? `Seeding New World (${targetSeed})...` : 'Preparing World Terrain...');
      await yieldToPaint();

      if (targetSeed !== this.seedStr) {
        this._clearWorldGPU();
        this.seedStr = targetSeed;
        this.world = new World(stringToSeed(targetSeed));
      }
      this.inventory = new Inventory(creative);
      this.player = new Player(this.world, this.inventory, this.audio, this.renderer);
      this.player.creative = creative;
      // Strict 2-option Difficulty: always default to Normal on new world creation unless user explicitly toggled on Title!
      const startDiff = difficultyOverride === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
      this.setDifficulty(startDiff, false);
      const sp = spawnOverride || this._pendingSpawn;
      if (sp) {
        this.player.teleportTo(sp.x, sp.y, sp.z);
        if (sp.tod != null) this.timeOfDay = sp.tod;
        this._pendingSpawn = null;
      }
      this._wirePlayerCallbacks();

      this.setLoadingProgress(22, 'Placing Villages & Structures...');
      await yieldToPaint();

      await this._primeSpawnChunksAsync(3, 24, 90, {
        terrain: 'Generating Terrain...',
        light: 'Computing World Lighting...',
        mesh: 'Building Chunk Meshes...',
      });

      this.setLoadingProgress(93, 'Spawning World & Wildlife...');
      await yieldToPaint();

      this.onTitleScreen = false;
      this.ui.lastBiomeId = -1;
      this.ui.hideTitle();
      this.ui.refreshHotbar();
      this.ui.syncDifficultyUI?.();
      this.ui.syncTouchControlsVisibility();

      const bio = this.world.getBiomeAt(Math.floor(this.player.x), Math.floor(this.player.z));
      // Seed nearby wildlife (including a rare Pink Sheep!) right in front of the player
      if (this.renderer.entities.length < 4) {
        const px = this.player.x, py = this.player.y, pz = this.player.z;
        if (py < 28) {
          this.renderer.entities.push(this.renderer._makeMob('zombie', px + 4, 18, pz - 4));
          this.renderer.entities.push(this.renderer._makeMob('creeper', px - 5, 18, pz - 3));
        } else {
          const c1 = this.world.sampler.sampleColumn(Math.floor(px + 4), Math.floor(pz - 3));
          const c2 = this.world.sampler.sampleColumn(Math.floor(px - 5), Math.floor(pz - 3));
          const c3 = this.world.sampler.sampleColumn(Math.floor(px + 7), Math.floor(pz - 6));
          if (c1.height > SEA_LEVEL) this.renderer.entities.push(this.renderer._makeMob('sheep', px + 4.5, c1.height + 1, pz - 3.5, { woolColor: 'white' }));
          if (c2.height > SEA_LEVEL) this.renderer.entities.push(this.renderer._makeMob('cow', px - 5.5, c2.height + 1, pz - 3.5));
          if (c3.height > SEA_LEVEL) this.renderer.entities.push(this.renderer._makeMob('sheep', px + 7.5, c3.height + 1, pz - 6.5, { woolColor: 'pink', name: 'Pink Sheep' }));
        }
      }

      this.setLoadingProgress(97, 'Rendering First Frame...');
      await yieldToPaint();
      this._renderGameplayFrame();
      this.ui.updateHUD(this.fps, this.timeOfDay);

      this.setLoadingProgress(100, 'Spawning Into World...');
      await this._waitMs(110);
      this.hideLoadingScreen();
      this._isLoadingWorld = false;

      if (!this.isMobile) {
        this.requestPointerLock();
      }

      setTimeout(() => {
        this.ui.showDiscovery('Welcome to Aethercraft', bio.name, bio.subtitle);
        if (!creative) {
          this.ui.showToast(this.touchControlsEnabled
            ? 'Drag to Look · Tap Mob / HIT Attack · Explore Villages, Pyramids & Ocean Monuments!'
            : 'LMB Break / Hit · RMB Place / Hold Eat / Shoot · Q Drop · X Off-Hand · V 3rd-Person');
        }
      }, 420);
    } catch (err) {
      console.error('World entry failed:', err);
      this._isLoadingWorld = false;
      this.hideLoadingScreen();
      this.ui?.showToast(`Failed to enter world: ${err?.message || err}`);
    }
  }

  toggleThirdPerson() {
    const label = this.player ? this.player.cycleCameraMode() : 'Third-Person View';
    this.thirdPerson = Boolean(this.player?.thirdPerson);
    if (this.ui) this.ui.showToast(`Camera: ${label}`);
    return this.thirdPerson;
  }

  _sleepUntilDawn(mode = 'complete') {
    // Allow sleeping during dusk/night/early-dawn OR during a thunderstorm!
    const w = this.world?.weather;
    const isStorm = Boolean(w && (w.type === 'storm' || w.state === 'storm' || w.state === 'thunderstorm'));
    const canSleep = this.timeOfDay > 0.70 || this.timeOfDay < 0.28 || isStorm;
    if (mode === 'check') return canSleep;
    if (!canSleep) return false;
    this.timeOfDay = 0.32;
    if (w) {
      w.state = 'clear';
      w.type = 'clear';
      w.intensity = 0;
      if (typeof w.timer === 'number') w.timer = 180;
    }
    this._onNewInGameDay();
    return true;
  }

  _onNewInGameDay() {
    this.dayCount++;
    const ents = this.renderer?.entities || [];
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e && e.kind === 'villager') {
        decayVillagerReputation(e, 1);
        restockVillagerOffers(e, this.dayCount);
      }
    }
  }

  hasSavedWorld() {
    if (this.savedMeta?.hasSave) return true;
    try {
      return Boolean(localStorage.getItem(SAVE_META_KEY) || localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY));
    } catch {
      return false;
    }
  }

  buildSavePayload() {
    return {
      version: 5,
      savedAt: Date.now(),
      seedStr: this.seedStr,
      timeOfDay: this.timeOfDay,
      world: this.world.serialize(),
      player: this.player.serialize(),
      inv: this.inventory.serialize(),
    };
  }

  async saveWorld(showToast = false) {
    if (this.onTitleScreen) return false;
    const payload = this.buildSavePayload();
    const res = await WorldStorage.write(payload);
    if (res.ok) {
      this.savedMeta = res.meta;
      this.lastSaveTime = res.meta.savedAt;
      if (this.ui) this.ui.updateSaveStatus();
      if (showToast && this.ui) {
        this.ui.showToast(`World Saved (${res.meta.modCount} edits · IndexedDB + Local)`);
      }
    } else if (showToast && this.ui) {
      this.ui.showToast('Storage blocked — use Export Save (.json) instead');
    }
    return res.ok;
  }

  _saveWorldSyncBeforeUnload() {
    if (this.onTitleScreen) return;
    const payload = this.buildSavePayload();
    WorldStorage.writeSyncBackup(payload);
    WorldStorage.write(payload).catch(() => {});
  }

  async importWorldData(data, quality = null) {
    if (!data || typeof data !== 'object' || !data.world) {
      this.ui?.showToast('Invalid world save data');
      return;
    }
    if (!this.ready || this._isLoadingWorld) return;
    this.requestFullscreenMode();
    this.audio.unlock();
    this._isLoadingWorld = true;

    try {
      const targetSeed = data.seedStr || 'AETHER-2026';
      this.showLoadingScreen(`Restoring Save · ${targetSeed}`, 'Loading Saved World State...', 6);
      await yieldToPaint();

      if (quality) this.renderer.applyQualityPreset(quality);
      this._clearWorldGPU();
      this.seedStr = targetSeed;
      this.timeOfDay = data.timeOfDay ?? 0.37;
      this.world = new World(stringToSeed(this.seedStr));
      this.setLoadingProgress(16, 'Applying Saved Terrain & Containers...');
      await yieldToPaint();

      this.world.deserialize(data.world);
      this.inventory = new Inventory(false);
      this.inventory.deserialize(data.inv);
      this.player = new Player(this.world, this.inventory, this.audio, this.renderer);
      this.player.deserialize(data.player);
      // ALWAYS reset Difficulty to Normal on load/reload (never stickily persist Hard across launches!)
      this.setDifficulty(DIFFICULTY.NORMAL, false);
      this.thirdPerson = Boolean(this.player.thirdPerson);
      this._wirePlayerCallbacks();

      await this._primeSpawnChunksAsync(3, 22, 92, {
        terrain: 'Generating Saved Terrain...',
        light: 'Computing World Lighting...',
        mesh: 'Building Chunk Meshes...',
      });

      this.onTitleScreen = false;
      this.ui.lastBiomeId = -1;
      this.ui.closeModal();
      this.ui.hideTitle();
      this.ui.refreshHotbar();
      this.ui.syncDifficultyUI?.();
      this.ui.syncTouchControlsVisibility();

      this.setLoadingProgress(97, 'Rendering Restored World...');
      await yieldToPaint();
      this._renderGameplayFrame();
      this.ui.updateHUD(this.fps, this.timeOfDay);

      this.setLoadingProgress(100, 'World Restored!');
      await this._waitMs(110);
      this.hideLoadingScreen();
      this._isLoadingWorld = false;

      this.ui.showToast('World Restored!');
      if (!this.isMobile) {
        this.requestPointerLock();
      }
    } catch (err) {
      console.error('World restore failed:', err);
      this._isLoadingWorld = false;
      this.hideLoadingScreen();
      this.ui?.showToast(`Failed to restore world: ${err?.message || err}`);
    }
  }

  async loadSavedWorld(quality) {
    if (!this.ready || this._isLoadingWorld) return;
    this.requestFullscreenMode();
    this.audio.unlock();
    this.renderer.applyQualityPreset(quality);
    try {
      const data = await WorldStorage.read();
      if (!data) return await this.startNewWorld(this.seedStr, false, quality);
      await this.importWorldData(data, quality);
      this.ui.showToast(`Saved World Restored (${this.seedStr})`);
    } catch {
      await this.startNewWorld(this.seedStr, false, quality);
    }
  }

  downloadOfflineApp() {
    try {
      const styles = Array.from(document.querySelectorAll('style')).map((s) => s.textContent || '').join('\n');
      const scripts = Array.from(document.querySelectorAll('script'))
        .filter((s) => !s.src && (s.textContent || '').includes('AethercraftGame'))
        .map((s) => s.textContent || '');
      const appJs = scripts.join('\n');
      if (!appJs) {
        this.ui?.showToast('Offline bundle unavailable in modular dev view');
        return false;
      }

      const closeStyle = '<' + '/style>';
      const closeHead = '<' + '/head>';
      const closeScript = '<' + '/script>';
      const closeBody = '<' + '/body>';
      const closeHtml = '<' + '/html>';

      const offlineHtml = [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '  <meta charset="UTF-8" />',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />',
        '  <meta name="apple-mobile-web-app-capable" content="yes" />',
        '  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
        '  <meta name="apple-mobile-web-app-title" content="AETHERCRAFT" />',
        '  <meta name="mobile-web-app-capable" content="yes" />',
        '  <meta name="theme-color" content="#0b0e13" />',
        '  <title>AETHERCRAFT (Offline Edition)</title>',
        `  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpolygon points='16,2 30,9 16,16 2,9' fill='%2378c850'/%3E%3Cpolygon points='2,9 16,16 16,30 2,23' fill='%238c6239'/%3E%3Cpolygon points='30,9 16,16 16,30 30,23' fill='%23634427'/%3E%3C/svg%3E" />`,
        '  <style>',
        styles,
        '  ' + closeStyle,
        closeHead,
        '<body>',
        '  <canvas id="game-canvas"></canvas>',
        BOOT_LOADER_HTML,
        '  <script>',
        appJs,
        '  ' + closeScript,
        closeBody,
        closeHtml,
      ].join('\n');

      const blob = new Blob([offlineHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AETHERCRAFT-Offline.html';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      this.ui?.showToast('Downloaded AETHERCRAFT-Offline.html — double-click anytime to play 100% offline!');
      return true;
    } catch {
      this.ui?.showToast('Could not generate offline file');
      return false;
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
      offhandItem: this.inventory.offhand,
      shieldBlocking: this.player.shieldBlocking,
      crossbowLoaded: this.player.crossbowLoaded,
      crossbowCharge: this.player.crossbowCharge,
      armor: this.inventory.armor,
      nightVision: this.player.nightVisionLevel,
      isInvisible: this.player.isInvisible,
      moveSpeed: 0,
      swingProg: 0,
      walkBob: 0,
      targetHit: null,
      breakProgress: 0,
      thirdPerson: this.thirdPerson,
      cameraMode: this.player.cameraMode,
      crouchOffset: this.player.crouchOffset,
      crouching: this.player.crouching,
      ridingHorse: this.player.ridingEntity,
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
      if (!this.isPointerLocked) {
        this.input.mining = false;
        this.input.blocking = false;
      }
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
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || k === 'shift' || e.shiftKey) {
        this.input.shiftHeld = true;
      }

      // Modal shortcuts (guard against key-repeat bounce)
      if ((e.code === 'Escape' || k === 'escape') && !e.repeat) {
        if (this.player?.sleeping) {
          this.player.wakeUp(false, (msg) => this.ui.showToast(msg));
          return;
        }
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
      if ((e.code === 'KeyB' || k === 'b') && !e.repeat) {
        e.preventDefault();
        if (this.ui.activeModal === 'brewing') this.ui.closeModal();
        else if (!this.ui.activeModal) this.ui.openBrewingModal(false);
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
          this.player.cancelActiveHoldActions();
          this.inventory.selected = idx;
          this.ui.refreshHotbar();
        }
      }

      // Q = Toss / Drop 1 held item (Shift/Ctrl+Q drops full stack) physically into world!
      if ((e.code === 'KeyQ' || k === 'q') && !e.repeat) {
        this.player.cancelActiveHoldActions();
        if (this.player.dropHeldItem(Boolean(e.ctrlKey || e.shiftKey))) {
          this.ui.refreshHotbar();
        }
      }

      // Double-tap W to Sprint (authentic Minecraft mechanic; consumes extra hunger!)
      if (e.code === 'KeyW' && !e.repeat) {
        const now = performance.now();
        if (now - (this._lastWTap || 0) <= 320) {
          this.input.sprintActive = true;
        }
        this._lastWTap = now;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
        this.input.sprintActive = false;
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

      // X = Swap Main Hand & Dedicated Off-Hand Slot (cancels active hold actions cleanly!)
      if ((e.code === 'KeyX' || k === 'x') && !e.repeat) {
        this.player.cancelActiveHoldActions();
        this.inventory.swapMainAndOffhand();
        this.ui.refreshHotbar();
        this.ui.showToast('Swapped Main Hand & Off-Hand Slot');
      }

      // R = Place / Interact / Hold-to-Eat / Hold-to-Charge Bow, Crossbow & Trident
      if ((e.code === 'KeyR' || k === 'r') && !e.repeat) {
        this._startSecondaryHold();
      }
      // V / F5 = Cycle Camera Perspective (1st Person -> 3rd Person Back -> 3rd Person Front!)
      if ((e.code === 'KeyV' || k === 'v' || e.code === 'F5') && !e.repeat) {
        e.preventDefault();
        this.toggleThirdPerson();
      }
      // H = Photo Mode (Hide HUD)
      if ((e.code === 'KeyH' || k === 'h') && !e.repeat) {
        const hidden = this.ui.toggleHudHidden();
        if (!hidden) this.ui.showToast('HUD Restored');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.input.keys[e.code] = false;
      const k = (e.key || '').toLowerCase();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || k === 'shift') {
        this.input.keys.ShiftLeft = false;
        this.input.keys.ShiftRight = false;
        this.input.shiftHeld = Boolean(e.shiftKey);
      } else if (!e.shiftKey) {
        this.input.shiftHeld = false;
      }
      if (e.code === 'KeyW') {
        this.input.sprintActive = false;
      }
      if (e.code === 'KeyR' || k === 'r') {
        this._endSecondaryHold();
      }
    });

    window.addEventListener('blur', () => {
      this.input.keys = {};
      this.input.shiftHeld = false;
      this.input.mining = false;
      this.input.blocking = false;
      this.input.dragging = false;
      this.input.sprintActive = false;
      this.player?.cancelActiveHoldActions?.();
    });

    // Mouse Wheel cycles hotbar
    window.addEventListener('wheel', (e) => {
      if (this.onTitleScreen || this.ui.activeModal) return;
      this.player.cancelActiveHoldActions();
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
        this._startSecondaryHold();
      } else if (e.button === 1) {
        // Middle-click Pick Block!
        e.preventDefault();
        const hit = this.player.targetHit;
        if (hit && BLOCKS[hit.id]) {
          this.player.cancelActiveHoldActions();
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
      } else if (e.button === 2) {
        this._endSecondaryHold();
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

    // Automatic crash-safe world save whenever switching tabs or closing the window!
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this._saveWorldSyncBeforeUnload();
    });
    window.addEventListener('pagehide', () => this._saveWorldSyncBeforeUnload());
    window.addEventListener('beforeunload', () => this._saveWorldSyncBeforeUnload());
  }

  _startSecondaryHold() {
    // 1. Prioritize interactive blocks/entities (Villagers, Sheep+Shears, Cow+Bucket, Stations, Beds, Redstone, Doors)
    if (this.player.hasInteractiveTarget()) {
      this._triggerPrimaryUse();
      return;
    }
    // 2. Smooth Hold-to-Draw Bow
    const bowHand = this.player.shouldStartBowDraw();
    if (bowHand) {
      this.player.startBowDraw((m) => this.ui.showToast(m), bowHand);
      return;
    }
    // 3. Smooth Hold-to-Charge Heavy Crossbow (or instant fire if already charged!)
    const cbHand = this.player.shouldStartCrossbowAction();
    if (cbHand) {
      this.player.startCrossbowAction((m) => this.ui.showToast(m), cbHand);
      this.ui.refreshHotbar();
      return;
    }
    // 4. Smooth Hold-to-Throw Trident (or Riptide water/rain lunge!)
    const trHand = this.player.shouldStartTridentDraw();
    if (trHand) {
      this.player.startTridentDraw(trHand);
      return;
    }
    // 5. Hold-to-Eat / Drink (Foods, Potions, Milk Bucket — single tap NEVER consumes!)
    const eatHand = this.player.shouldStartEating();
    if (eatHand) {
      this.player.startEating(eatHand);
      return;
    }
    // 6. Shield Block + Primary Use / Place / Fishing Rod
    if (this.inventory.hasShieldEquipped()) this.input.blocking = true;
    this._triggerPrimaryUse();
  }

  _endSecondaryHold() {
    this.input.blocking = false;
    if (this.player?.bowDrawing) {
      this.player.releaseBowDraw((m) => this.ui.showToast(m));
      this.ui.refreshHotbar();
    }
    if (this.player?.crossbowDrawing) {
      this.player.releaseCrossbowDraw();
    }
    if (this.player?.tridentDrawing) {
      this.player.releaseTridentDraw((m) => this.ui.showToast(m));
      this.ui.refreshHotbar();
    }
    if (this.player?.eating) {
      this.player.cancelEating();
    }
  }

  _triggerPrimaryUse() {
    this.player.usePrimaryAction(
      () => this.ui.openModal('workbench'),
      (key) => this.ui.openModal('furnace', key),
      (key) => this.ui.openModal('chest', key),
      (msg) => this.ui.showToast(msg),
      (atStation) => this.ui.openBrewingModal(atStation),
      (villager) => this.ui.openTradeModal(villager),
      (key) => this.ui.openEnchantModal(true, key),
      (mode) => this._sleepUntilDawn(mode),
      (key) => this.ui.openAnvilModal(key)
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
    if (!this.ready || this._isLoadingWorld || !this.renderer?.initialized) {
      this._lastFrame = now;
      requestAnimationFrame((t) => this._loop(t));
      return;
    }
    const rawDt = (now - this._lastFrame) / 1000;
    this._lastFrame = now;
    const dt = Math.min(rawDt, 0.06);
    if (rawDt > 0.001) this.fps = this.fps * 0.90 + (1 / rawDt) * 0.10;
    this.elapsedTime += dt;

    // Day/Night clock (1 full 24h cycle ~ 10 minutes real-time) + automatic Villager daily restock & rep decay!
    if (this.dayCycleEnabled && !this.onTitleScreen && !this.ui.activeModal) {
      const prevTod = this.timeOfDay;
      this.timeOfDay = (this.timeOfDay + dt / 600) % 1.0;
      if (this.timeOfDay < prevTod) {
        this._onNewInGameDay();
      }
      this._villagerRestockTimer += dt;
      if (this._villagerRestockTimer >= 240) {
        this._villagerRestockTimer = 0;
        const ents = this.renderer?.entities || [];
        for (let i = 0; i < ents.length; i++) {
          if (ents[i] && ents[i].kind === 'villager') restockVillagerOffers(ents[i], this.dayCount);
        }
      }
    }

    // Stream chunks around camera
    this._streamChunks();

    if (this.onTitleScreen) {
      const ang = this.elapsedTime * 0.11 + 3.65;
      const orbitR = 30;
      const lookX = 36, lookZ = 36;
      const villageGround = this.world.sampler.sampleColumn(lookX, lookZ).height;
      const lookY = Math.max(SEA_LEVEL + 6, villageGround + 5);
      const camX = lookX + Math.cos(ang) * orbitR;
      const camZ = lookZ + Math.sin(ang) * orbitR;
      const camGround = this.world.sampler.sampleColumn(Math.floor(camX), Math.floor(camZ)).height;
      const camY = Math.max(lookY + 12, camGround + 12) + Math.sin(ang * 1.4) * 2.2;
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
        timeOfDay: 0.37 + Math.sin(this.elapsedTime * 0.04) * 0.05,
        underwater: false,
        heldItem: null,
        offhandItem: null,
        shieldBlocking: false,
        crossbowLoaded: false,
        crossbowCharge: 0,
        armor: null,
        nightVision: 0,
        isInvisible: false,
        moveSpeed: 0,
        swingProg: 0,
        walkBob: 0,
        targetHit: null,
        breakProgress: 0,
        thirdPerson: false,
        cameraMode: 0,
        hideHand: true,
        weather: this.world.weather,
        lightningBolts: this.world.lightningBolts,
      });
    } else {
      const uiOpen = this.ui.activeModal !== null;
      this.player.update(dt, this.input, uiOpen);
      this.world.tickWorld(dt);
      tickFurnaces(this.world, dt);
      this.renderer.updateParticlesAndWildlife(dt, this.player.getEyePos(), this.world, this.renderer.skyState.dayFactor, this.player);
      this.audio.tickAmbientMusic(dt, this.renderer.skyState.dayFactor);

      // Periodic autosave every 25s (dual IndexedDB + localStorage)
      this._autosaveTimer += dt;
      if (this._autosaveTimer > 25) {
        this._autosaveTimer = 0;
        this.saveWorld(false);
      }

      if (!uiOpen || !this.renderer.isSoftwareGPU || (this.renderer._frameCounter % 6 === 0)) {
        this._renderGameplayFrame();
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
  const game = new AethercraftGame();
  window.__AETHERCRAFT__ = game;
  // Allow frame 0 to paint #boot-loader cleanly before async WebGL2/texture/chunk startup runs!
  requestAnimationFrame(() => setTimeout(() => game.bootAsync(), 0));
});
