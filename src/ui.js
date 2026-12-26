// ============================================================================
// AETHERCRAFT — Console HUD, Crafting Workbench, Furnace, Chest, Map & Settings UI
// ============================================================================

import { B, ITEM, BLOCKS, ITEMS, getDef, SEA_LEVEL } from './constants.js';
import { BIOME_INFO } from './biomes.js';
import { RECIPES, matchCraftingGrid, getRecipeIngredients } from './crafting.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeModal = null; // null | 'craft' | 'workbench' | 'furnace' | 'chest' | 'map' | 'pause'
    this.openContainerKey = null;
    this.cursorItem = null;
    this.craftGrid = new Array(9).fill(null);
    this.recipeCategory = 'all';
    this.hudHidden = false;
    this.lastBiomeId = -1;
    this._toastTimer = null;
    this._bannerTimer = null;

    this._buildDOM();
    this._bindEvents();
    this.refreshHotbar();
  }

  _buildDOM() {
    document.body.insertAdjacentHTML('beforeend', `
      <!-- TITLE SCREEN OVER LIVE 3D WORLD -->
      <div id="title-screen">
        <div class="title-header">
          <div class="console-badge">PBR Voxel Engine · Dynamic Shadows · ACES HDR</div>
          <div class="console-badge" id="title-gpu-badge">60 FPS Ready</div>
        </div>

        <div class="title-hero">
          <div class="title-copy">
            <div class="title-eyebrow">Open-World Voxel Sandbox</div>
            <h1>AETHERCRAFT</h1>
            <p class="title-desc">
              Explore seven sculpted biomes, raid Abandoned Mineshafts, battle cave mobs,
              scan for diamond & emerald veins, and build anything under real-time lighting.
            </p>
          </div>

          <div class="title-card glass">
            <div>
              <span class="field-label">World Seed</span>
              <div class="title-row">
                <input id="seed-input" class="text-input" value="AETHER-2026" maxlength="24" />
                <button id="btn-rand-seed" class="btn-secondary" title="Randomize Seed">Random</button>
              </div>
            </div>

            <div>
              <span class="field-label">Game Mode</span>
              <div class="seg-group" id="mode-seg">
                <button class="seg-btn active" data-mode="survival">Survival Adventure</button>
                <button class="seg-btn" data-mode="creative">Creative Architect</button>
              </div>
            </div>

            <div>
              <span class="field-label">Graphics Preset</span>
              <div class="seg-group tri" id="qual-seg">
                <button class="seg-btn active" data-qual="ultra">Ultra Console</button>
                <button class="seg-btn" data-qual="high">High</button>
                <button class="seg-btn" data-qual="performance">Performance</button>
              </div>
            </div>

            <div class="title-row">
              <button id="btn-play" class="btn-primary">Enter World</button>
              <button id="btn-continue" class="btn-secondary hidden" style="white-space:nowrap;padding:14px 14px;">Load Save</button>
              <button id="btn-import-title" class="btn-secondary" style="white-space:nowrap;padding:14px 14px;" title="Import a shared .json world file">Import</button>
              <button id="btn-install-title" class="btn-secondary hidden" style="white-space:nowrap;padding:14px 14px;" title="Play Fullscreen without tabs">Fullscreen</button>
              <input id="file-import-world" type="file" accept=".json,application/json" class="hidden" />
            </div>
          </div>
        </div>

        <div class="title-footer">
          <span id="title-ctrl-hint">WASD Move · Mouse / Touch Look · Left-Click / Tap Hit & Break · Right-Click Place · E Craft · M Map</span>
          <span>Procedural PBR Materials · Spatial 3D Audio</span>
        </div>
      </div>

      <!-- IN-GAME HUD -->
      <div id="hud" class="hidden">
        <div id="hud-top-left">
          <div class="hud-top-row">
            <div class="hud-pill glass" id="mode-pill">
              <span class="dot" id="mode-dot"></span>
              <span id="mode-text">SURVIVAL</span>
            </div>
            <div id="quick-actions">
              <button class="qa-btn" id="qa-craft">Craft</button>
              <button class="qa-btn" id="qa-map">Atlas</button>
              <button class="qa-btn" id="qa-share">Share</button>
              <button class="qa-btn" id="qa-menu">Menu</button>
              <button class="qa-btn" id="qa-help" title="Toggle Controls">?</button>
            </div>
          </div>
          <div id="controls-strip" class="glass hidden">
            <span><b>WASD</b> Move</span>
            <span><b>Space</b> Jump / Fly</span>
            <span><b>LMB / F</b> Break / Hit Mob</span>
            <span><b>RMB / R</b> Place / Use / Scan</span>
            <span><b>E</b> Craft</span>
            <span><b>M</b> Atlas</span>
            <span><b>V</b> Camera</span>
            <span><b>H</b> Photo</span>
            <span><b>Esc</b> Menu</span>
          </div>
          <div class="hud-pill glass hidden" id="pointer-hint" style="font-size:11px;color:#ffd98a;align-self:flex-start;">
            Drag or Arrows to look · Click canvas to lock
          </div>
        </div>

        <div id="compass-wrap" class="glass">
          <canvas id="compass-canvas" width="440" height="36"></canvas>
        </div>

        <div id="mob-hp-bar" class="glass">
          <div class="mob-hp-top">
            <span id="mob-hp-name">Forest Deer</span>
            <span id="mob-hp-val">10 / 10</span>
          </div>
          <div class="mob-hp-track"><div id="mob-hp-fill" style="width:100%"></div></div>
        </div>

        <div id="hud-top-right" class="glass">
          <div class="tele-biome" id="tele-biome">Emerald Highlands</div>
          <div class="tele-sub" id="tele-coords">0, 42, 0 · Noon · 60 FPS</div>
        </div>

        <div id="discovery-banner">
          <div class="disc-label" id="disc-label">Region Discovered</div>
          <div class="disc-title" id="disc-title">EMERALD HIGHLANDS</div>
          <div class="disc-sub" id="disc-sub">Rolling Meadows & Oak Valleys</div>
        </div>

        <div id="crosshair"></div>
        <div id="hit-damage-pop"></div>
        <svg id="mining-ring" viewBox="0 0 38 38">
          <circle cx="19" cy="19" r="15" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="3" />
          <circle id="mining-arc" cx="19" cy="19" r="15" fill="none" stroke="#e8b85c" stroke-width="3"
            stroke-dasharray="94.25" stroke-dashoffset="94.25" transform="rotate(-90 19 19)" stroke-linecap="round" />
        </svg>

        <div id="context-prompt" class="glass"></div>
        <div id="toast" class="glass"></div>

        <!-- MOBILE MULTI-TOUCH CONTROLS (Auto-shown on phones/tablets) -->
        <div id="touch-controls" class="hidden">
          <div id="touch-joy-zone">
            <div id="touch-joy-base">
              <div id="touch-joy-knob"></div>
            </div>
          </div>
          <div id="touch-action-pad">
            <button class="touch-btn hit" id="tbtn-hit" aria-label="Hit or Mine">HIT</button>
            <button class="touch-btn use" id="tbtn-use" aria-label="Use or Place">USE</button>
            <button class="touch-btn jump" id="tbtn-jump" aria-label="Jump or Fly Up">JUMP</button>
            <button class="touch-btn sneak" id="tbtn-crouch" aria-label="Sneak or Fly Down">DOWN</button>
          </div>
        </div>

        <div id="hud-bottom">
          <div id="held-label"></div>
          <div id="vitals-bar">
            <div class="vital-track">
              <span style="color:#f26457">HP</span>
              <div class="bar-outer"><div class="bar-fill hp" id="hp-fill" style="width:100%"></div></div>
            </div>
            <div class="vital-track hidden" id="oxy-track">
              <span style="color:#6de2f5">O2</span>
              <div class="bar-outer" style="width:84px"><div class="bar-fill oxy" id="oxy-fill" style="width:100%"></div></div>
            </div>
            <div class="vital-track">
              <div class="bar-outer"><div class="bar-fill food" id="food-fill" style="width:100%"></div></div>
              <span style="color:#efb752">STAMINA</span>
            </div>
          </div>
          <div id="hotbar" class="glass"></div>
        </div>
      </div>

      <!-- MODAL BACKDROP -->
      <div id="modal-backdrop" class="modal-backdrop hidden">
        <div id="modal-panel" class="modal-panel glass"></div>
      </div>

      <!-- FLOATING CURSOR STACK -->
      <div id="cursor-item" class="hidden"></div>
    `);

    this.elTitle = document.getElementById('title-screen');
    this.elHud = document.getElementById('hud');
    this.elHotbar = document.getElementById('hotbar');
    this.elModalBg = document.getElementById('modal-backdrop');
    this.elModal = document.getElementById('modal-panel');
    this.elCursor = document.getElementById('cursor-item');
    this.compassCtx = document.getElementById('compass-canvas').getContext('2d');
  }

  _bindEvents() {
    // Title screen interactions (respect shared URL parameters if opened via share link)
    let chosenMode = this.game._sharedMode || 'survival';
    let chosenQual = 'ultra';
    const seedEl = document.getElementById('seed-input');
    seedEl.value = this.game.seedStr;
    if (chosenMode === 'creative') {
      document.querySelectorAll('#mode-seg .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === 'creative');
      });
    }

    document.querySelectorAll('#mode-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#mode-seg .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        chosenMode = btn.dataset.mode;
      });
    });

    document.querySelectorAll('#qual-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#qual-seg .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        chosenQual = btn.dataset.qual;
        this.game.renderer.applyQualityPreset(chosenQual);
      });
    });

    document.getElementById('btn-rand-seed').addEventListener('click', () => {
      const words = ['SOLARIS', 'VALKYRIE', 'HYPERION', 'AURORA', 'CHRONO', 'CITADEL', 'ZENITH', 'VERDANT'];
      const w = words[(Math.random() * words.length) | 0];
      const n = 1000 + ((Math.random() * 8999) | 0);
      seedEl.value = `${w}-${n}`;
    });

    document.getElementById('btn-play').addEventListener('click', () => {
      const seedStr = seedEl.value.trim() || 'AETHER-2026';
      this.game.startNewWorld(seedStr, chosenMode === 'creative', chosenQual);
    });

    const btnCont = document.getElementById('btn-continue');
    if (this.game.hasSavedWorld()) btnCont.classList.remove('hidden');
    btnCont.addEventListener('click', () => {
      this.game.loadSavedWorld(chosenQual);
    });

    const btnInstall = document.getElementById('btn-install-title');
    btnInstall.addEventListener('click', () => {
      this.game.promptInstallOrFullscreen();
    });
    this.updateInstallButtons();
    if (this.game.isMobile) {
      const hint = document.getElementById('title-ctrl-hint');
      if (hint) hint.textContent = 'Left Stick Move · Drag Look · Tap Mob / HIT to Attack · USE Place / Scan';
    }

    const fileInput = document.getElementById('file-import-world');
    document.getElementById('btn-import-title').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.game.importWorldData(JSON.parse(String(reader.result)), chosenQual);
        } catch {
          this.showToast('Invalid world save file');
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });

    // Quick HUD action buttons (stop mousedown/touchstart so tapping never rotates camera)
    const qaWrap = document.getElementById('quick-actions');
    qaWrap.addEventListener('mousedown', (e) => e.stopPropagation());
    qaWrap.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    this.elHotbar.addEventListener('mousedown', (e) => e.stopPropagation());
    this.elHotbar.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    document.getElementById('qa-craft').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('craft'); });
    document.getElementById('qa-map').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('map'); });
    document.getElementById('qa-share').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('share'); });
    document.getElementById('qa-menu').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('pause'); });
    document.getElementById('qa-help').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('controls-strip').classList.toggle('hidden');
    });

    // Bind Mobile Multi-Touch Virtual Joystick & Action Buttons
    this._bindTouchControls();

    // Close modal clicking backdrop
    this.elModalBg.addEventListener('click', (e) => {
      if (e.target === this.elModalBg) this.closeModal();
    });

    // Track floating cursor item position
    window.addEventListener('mousemove', (e) => {
      if (this.cursorItem) {
        this.elCursor.style.left = `${e.clientX}px`;
        this.elCursor.style.top = `${e.clientY}px`;
      }
    });
  }

  updateInstallButtons() {
    const btn = document.getElementById('btn-install-title');
    if (!btn) return;
    if (this.game.isStandaloneApp()) {
      btn.classList.add('hidden');
      return;
    }
    if (this.game.deferredInstallPrompt) {
      btn.textContent = 'Install App';
      btn.classList.remove('hidden');
    } else if (this.game.isMobile) {
      btn.textContent = 'Landscape';
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  }

  syncTouchControlsVisibility() {
    const el = document.getElementById('touch-controls');
    if (!el) return;
    const show = this.game.touchControlsEnabled && !this.game.onTitleScreen && !this.activeModal && !this.hudHidden;
    el.classList.toggle('hidden', !show);
  }

  _bindTouchControls() {
    const joyZone = document.getElementById('touch-joy-zone');
    const joyBase = document.getElementById('touch-joy-base');
    const joyKnob = document.getElementById('touch-joy-knob');
    const btnHit = document.getElementById('tbtn-hit');
    const btnUse = document.getElementById('tbtn-use');
    const btnJump = document.getElementById('tbtn-jump');
    const btnCrouch = document.getElementById('tbtn-crouch');

    let joyTouchId = null;
    let joyCenterX = 0, joyCenterY = 0;
    const maxR = 42;

    const resetJoy = () => {
      joyTouchId = null;
      this.game.input.joyX = 0;
      this.game.input.joyY = 0;
      joyKnob.style.transform = 'translate(-50%, -50%)';
      joyBase.classList.remove('active', 'sprinting');
    };

    const updateJoy = (cx, cy) => {
      const dx = cx - joyCenterX;
      const dy = cy - joyCenterY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const ox = Math.cos(ang) * clamped;
      const oy = Math.sin(ang) * clamped;
      joyKnob.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;
      const normX = ox / maxR;
      const normY = -oy / maxR; // up on screen = forward (+1)
      this.game.input.joyX = Math.abs(normX) > 0.1 ? normX : 0;
      this.game.input.joyY = Math.abs(normY) > 0.1 ? normY : 0;
      joyBase.classList.toggle('sprinting', normY > 0.86);
    };

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const rect = joyBase.getBoundingClientRect();
      joyCenterX = rect.left + rect.width * 0.5;
      joyCenterY = rect.top + rect.height * 0.5;
      joyBase.classList.add('active');
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const endJoy = (e) => {
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoy();
      }
    };
    joyZone.addEventListener('touchend', endJoy, { passive: true });
    joyZone.addEventListener('touchcancel', endJoy, { passive: true });

    // HIT / MINE button: instant mob strike on press + hold to continuously mine or combo-attack!
    const startHit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      btnHit.classList.add('pressed');
      if (!this.game.player.tryHitAtScreenPoint(null, null)) {
        this.game.player.triggerSwing();
      }
      this.game.input.touchMining = true;
    };
    const endHit = (e) => {
      e.stopPropagation();
      btnHit.classList.remove('pressed');
      this.game.input.touchMining = false;
    };
    btnHit.addEventListener('touchstart', startHit, { passive: false });
    btnHit.addEventListener('touchend', endHit, { passive: true });
    btnHit.addEventListener('touchcancel', endHit, { passive: true });
    btnHit.addEventListener('mousedown', startHit);
    window.addEventListener('mouseup', () => { btnHit.classList.remove('pressed'); this.game.input.touchMining = false; });

    // USE / PLACE / SCAN button
    const doUse = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      btnUse.classList.add('pressed');
      this.game._triggerPrimaryUse();
      setTimeout(() => btnUse.classList.remove('pressed'), 120);
    };
    btnUse.addEventListener('touchstart', doUse, { passive: false });
    btnUse.addEventListener('mousedown', doUse);

    // JUMP / FLY UP button (double-tap in Creative to toggle Flight!)
    let lastJumpTap = 0;
    const startJump = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      btnJump.classList.add('pressed');
      this.game.input.touchJump = true;
      if (this.game.player.creative) {
        const now = performance.now();
        if (now - lastJumpTap < 320) {
          this.game.player.flying = !this.game.player.flying;
          this.game.player.vy = 0;
          this.showToast(this.game.player.flying ? 'Flight Enabled (JUMP Up / DOWN Down)' : 'Flight Disabled');
        }
        lastJumpTap = now;
      }
    };
    const endJump = (e) => {
      e.stopPropagation();
      btnJump.classList.remove('pressed');
      this.game.input.touchJump = false;
    };
    btnJump.addEventListener('touchstart', startJump, { passive: false });
    btnJump.addEventListener('touchend', endJump, { passive: true });
    btnJump.addEventListener('touchcancel', endJump, { passive: true });
    btnJump.addEventListener('mousedown', startJump);
    window.addEventListener('mouseup', () => { btnJump.classList.remove('pressed'); this.game.input.touchJump = false; });

    // CROUCH / FLY DOWN button
    const startCrouch = (e) => {
      e.preventDefault();
      e.stopPropagation();
      btnCrouch.classList.add('pressed');
      this.game.input.touchCrouch = true;
    };
    const endCrouch = (e) => {
      e.stopPropagation();
      btnCrouch.classList.remove('pressed');
      this.game.input.touchCrouch = false;
    };
    btnCrouch.addEventListener('touchstart', startCrouch, { passive: false });
    btnCrouch.addEventListener('touchend', endCrouch, { passive: true });
    btnCrouch.addEventListener('touchcancel', endCrouch, { passive: true });
    btnCrouch.addEventListener('mousedown', startCrouch);
    window.addEventListener('mouseup', () => { btnCrouch.classList.remove('pressed'); this.game.input.touchCrouch = false; });
  }

  hideTitle() {
    this.elTitle.style.opacity = '0';
    setTimeout(() => {
      this.elTitle.classList.add('hidden');
      this.elHud.classList.remove('hidden');
      this.syncTouchControlsVisibility();
    }, 320);
  }

  showTitle() {
    this.closeModal();
    this.elHud.classList.add('hidden');
    this.elTitle.classList.remove('hidden');
    this.elTitle.style.opacity = '1';
    this.syncTouchControlsVisibility();
    this.updateInstallButtons();
    if (this.game.hasSavedWorld()) {
      document.getElementById('btn-continue').classList.remove('hidden');
    }
  }

  toggleHudHidden() {
    this.hudHidden = !this.hudHidden;
    this.elHud.classList.toggle('hidden', this.hudHidden);
    this.syncTouchControlsVisibility();
    return this.hudHidden;
  }

  showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  showDiscovery(label, title, subtitle) {
    document.getElementById('disc-label').textContent = label;
    document.getElementById('disc-title').textContent = title;
    document.getElementById('disc-sub').textContent = subtitle;
    const el = document.getElementById('discovery-banner');
    el.classList.add('show');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => el.classList.remove('show'), 3800);
  }

  // ---- Hotbar & Vitals Refresh ----
  refreshHotbar() {
    const inv = this.game.inventory;
    let html = '';
    for (let i = 0; i < 9; i++) {
      const s = inv.slots[i];
      html += this._slotHTML(s, i === inv.selected ? 'selected' : '', `data-hotbar="${i}"`, i + 1);
    }
    this.elHotbar.innerHTML = html;

    this.elHotbar.querySelectorAll('.slot').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        inv.selected = parseInt(el.dataset.hotbar, 10);
        this.refreshHotbar();
      });
    });

    const held = inv.getHeld();
    const def = held ? getDef(held.id) : null;
    document.getElementById('held-label').textContent = def ? def.name : '';
  }

  _slotHTML(item, extraClass = '', attrs = '', keyHint = '') {
    let inner = keyHint ? `<span class="slot-key">${keyHint}</span>` : '';
    if (item && item.count > 0) {
      const def = getDef(item.id);
      const url = this.game.atlas.getIconDataURL(item.id);
      inner += `<img src="${url}" alt="${def?.name || ''}" title="${def?.name || ''}" />`;
      if (item.count > 1) inner += `<span class="slot-count">${item.count}</span>`;
      if (def?.maxDurability && item.durability != null && item.durability < def.maxDurability) {
        const pct = Math.max(0, Math.min(100, (item.durability / def.maxDurability) * 100));
        const col = pct > 50 ? '#62d68a' : pct > 22 ? '#efb752' : '#f26457';
        inner += `<div class="slot-dur"><div style="width:${pct}%;background:${col}"></div></div>`;
      }
    }
    return `<div class="slot ${extraClass}" ${attrs}>${inner}</div>`;
  }

  _updateCursorItemVisual() {
    if (!this.cursorItem) {
      this.elCursor.classList.add('hidden');
      this.elCursor.innerHTML = '';
      return;
    }
    this.elCursor.classList.remove('hidden');
    const url = this.game.atlas.getIconDataURL(this.cursorItem.id);
    this.elCursor.innerHTML = `<img src="${url}" />${this.cursorItem.count > 1 ? `<span>${this.cursorItem.count}</span>` : ''}`;
  }

  // ---- Per-Frame HUD Update (Zero-Thrash Cached DOM, Dirty Checks & Smart Compass Redraw!) ----
  updateHUD(fps, timeOfDay) {
    const p = this.game.player;
    const world = this.game.world;
    const now = performance.now();

    if (!this._hudEls) {
      this._hudEls = {
        modeDot: document.getElementById('mode-dot'),
        modeText: document.getElementById('mode-text'),
        pointerHint: document.getElementById('pointer-hint'),
        teleBiome: document.getElementById('tele-biome'),
        teleCoords: document.getElementById('tele-coords'),
        vitals: document.getElementById('vitals-bar'),
        hpFill: document.getElementById('hp-fill'),
        foodFill: document.getElementById('food-fill'),
        oxyTrack: document.getElementById('oxy-track'),
        oxyFill: document.getElementById('oxy-fill'),
        cross: document.getElementById('crosshair'),
        hitPop: document.getElementById('hit-damage-pop'),
        ring: document.getElementById('mining-ring'),
        arc: document.getElementById('mining-arc'),
        mobBar: document.getElementById('mob-hp-bar'),
        mobTop: document.querySelector('#mob-hp-bar .mob-hp-top'),
        mobName: document.getElementById('mob-hp-name'),
        mobVal: document.getElementById('mob-hp-val'),
        mobFill: document.getElementById('mob-hp-fill'),
        ctxPrompt: document.getElementById('context-prompt'),
      };
      this._hudCache = {
        modeStr: '', teleStr: '', biomeStr: '', ctxHtml: '',
        hpW: '', foodW: '', oxyW: '', mobKey: '',
        lastSlowTick: 0, nearby: [], lastYaw: 1e9, lastCx: 1e9, lastCz: 1e9,
      };
    }
    const el = this._hudEls;
    const c = this._hudCache;

    // Mode pill (dirty-checked)
    const modeStr = p.creative ? (p.flying ? 'CREATIVE · FLYING' : 'CREATIVE') : 'SURVIVAL';
    if (c.modeStr !== modeStr) {
      c.modeStr = modeStr;
      el.modeDot.className = p.creative ? 'dot creative' : 'dot';
      el.modeText.textContent = modeStr;
      el.vitals.style.visibility = p.creative ? 'hidden' : 'visible';
    }

    // Pointer lock fallback hint
    const hideHint = this.game.isPointerLocked || this.game.touchControlsEnabled || this.activeModal !== null;
    el.pointerHint.classList.toggle('hidden', hideHint);

    // Throttled 5.5Hz tick for biome lookup, structure discovery scan & coordinates/FPS text
    if (now - c.lastSlowTick > 180) {
      c.lastSlowTick = now;
      const bio = world.getBiomeAt(Math.floor(p.x), Math.floor(p.z));
      if (bio.id !== this.lastBiomeId) {
        if (this.lastBiomeId !== -1 && !this.game.onTitleScreen) {
          this.showDiscovery('Entering Biome', bio.name, bio.subtitle);
        }
        this.lastBiomeId = bio.id;
      }
      if (c.biomeStr !== bio.name) {
        c.biomeStr = bio.name;
        el.teleBiome.textContent = bio.name;
      }

      c.nearby = world.structures.getNearbyStructures(p.x, p.z, 2);
      for (const st of c.nearby) {
        const dist = Math.hypot(st.x - p.x, st.z - p.z);
        const skey = `${st.x},${st.z}`;
        if (dist < 18 && !world.discoveredStructures.has(skey) && !this.game.onTitleScreen) {
          world.discoveredStructures.add(skey);
          this.game.audio.playDiscovery();
          this.showDiscovery('Landmark Discovered', st.type, 'Explore & Search for Treasure Chests');
        }
      }

      const phase = timeOfDay < 0.22 || timeOfDay > 0.80 ? 'Night'
        : timeOfDay < 0.34 ? 'Dawn'
        : timeOfDay < 0.68 ? 'Day' : 'Sunset';
      const teleStr = `${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)} · ${phase} · ${Math.round(fps)} FPS`;
      if (c.teleStr !== teleStr) {
        c.teleStr = teleStr;
        el.teleCoords.textContent = teleStr;
      }
    }

    // Vitals bars (only mutate styles when values actually change)
    if (!p.creative) {
      const hpW = `${Math.round((p.health / p.maxHealth) * 100)}%`;
      if (c.hpW !== hpW) { c.hpW = hpW; el.hpFill.style.width = hpW; }
      const foodW = `${Math.round((p.hunger / p.maxHunger) * 100)}%`;
      if (c.foodW !== foodW) { c.foodW = foodW; el.foodFill.style.width = foodW; }
      const hideOxy = p.oxygen >= p.maxOxygen - 0.1;
      el.oxyTrack.classList.toggle('hidden', hideOxy);
      if (!hideOxy) {
        const oxyW = `${Math.round((p.oxygen / p.maxOxygen) * 100)}%`;
        if (c.oxyW !== oxyW) { c.oxyW = oxyW; el.oxyFill.style.width = oxyW; }
      }
    }

    // Crosshair Mob Target Lock, Instant Hit Flash & Floating Damage Number
    if (el.cross) {
      el.cross.classList.toggle('on-mob', Boolean(p.targetEntity));
      el.cross.classList.toggle('hit-flash', p.hitMarkerTimer > 0);
    }
    if (el.hitPop) {
      if (p.lastDamagePopup && p.lastDamagePopup.timer > 0) {
        if (el.hitPop.textContent !== p.lastDamagePopup.text) el.hitPop.textContent = p.lastDamagePopup.text;
        el.hitPop.classList.toggle('crit', Boolean(p.lastDamagePopup.crit));
        el.hitPop.classList.add('show');
      } else {
        el.hitPop.classList.remove('show');
      }
    }

    // Mining ring progress (color-coded: emerald = ideal tool, gold = hand/slow, crimson = wrong tool / no drop)
    if (p.breakProgress > 0.02) {
      el.ring.classList.add('active');
      el.arc.setAttribute('stroke-dashoffset', String(94.25 * (1 - Math.min(1, p.breakProgress))));
      const mh = p.miningHint;
      const ringCol = mh && !mh.canHarvest ? '#f26457' : (mh?.isPreferred ? '#62d68a' : '#e8b85c');
      el.arc.setAttribute('stroke', ringCol);
    } else if (el.ring.classList.contains('active')) {
      el.ring.classList.remove('active');
    }

    // Live Mob Target Health Bar HUD (dirty-checked)
    const activeMob = p.targetEntity || (p.lastHitEntity && p.lastHitEntity.hp > 0 ? p.lastHitEntity : null);
    if (activeMob && el.mobBar) {
      el.mobBar.classList.add('show');
      const mobKey = `${activeMob.name}|${Math.ceil(activeMob.hp)}|${activeMob.maxHp}|${activeMob.hostile}`;
      if (c.mobKey !== mobKey) {
        c.mobKey = mobKey;
        if (el.mobTop) el.mobTop.classList.toggle('hostile', Boolean(activeMob.hostile));
        el.mobName.textContent = activeMob.name;
        el.mobVal.textContent = `${Math.ceil(activeMob.hp)} / ${activeMob.maxHp} HP`;
        el.mobFill.style.width = `${Math.max(0, Math.min(100, (activeMob.hp / activeMob.maxHp) * 100))}%`;
      }
    } else if (el.mobBar && c.mobKey !== '') {
      c.mobKey = '';
      el.mobBar.classList.remove('show');
    }

    // Context action prompt (only touches innerHTML when prompt actually changes!)
    const hit = p.targetHit;
    const held = this.game.inventory.getHeld();
    const heldDef = held ? getDef(held.id) : null;
    const capHit = this.game.touchControlsEnabled ? 'HIT' : 'LMB';
    const capUse = this.game.touchControlsEnabled ? 'USE' : 'RMB';
    let promptHtml = '';
    if (p.breakProgress > 0.02 && p.miningHint && !p.creative) {
      const mh = p.miningHint;
      const tStr = mh.timeNeeded >= 10 ? `${Math.round(mh.timeNeeded)}s` : `${mh.timeNeeded.toFixed(1)}s`;
      if (!mh.canHarvest) {
        const tierNames = ['', 'Wooden', 'Stone', 'Iron', 'Diamond'];
        const need = tierNames[mh.minTier] || 'Better';
        promptHtml = `<span class="key-cap" style="border-color:rgba(242,100,87,0.7);color:#ff9085">NO DROP</span>${mh.name} · Needs ${need} Pickaxe (${tStr})`;
      } else if (!mh.isPreferred && mh.preferredTool && mh.preferredTool !== 'any' && mh.timeNeeded >= 1.2) {
        const toolLabel = mh.preferredTool.charAt(0).toUpperCase() + mh.preferredTool.slice(1);
        promptHtml = `<span class="key-cap">SLOW</span>Mining ${mh.name} · Use ${toolLabel} (${tStr})`;
      } else {
        promptHtml = `<span class="key-cap">MINE</span>${mh.name} (${tStr})`;
      }
    } else if (p.targetEntity) {
      promptHtml = `<span class="key-cap">${capHit}</span>Strike ${p.targetEntity.name}`;
    } else if (heldDef?.special === 'scanner') {
      promptHtml = `<span class="key-cap">${capUse}</span>Ping Ore Sonar (22m Radius)`;
    } else if (heldDef?.special === 'excavator' && hit) {
      promptHtml = `<span class="key-cap">${capUse}</span>Detonate 3×3×3 Quarry Charge`;
    } else if (hit) {
      if (hit.id === B.CRAFTING_TABLE) promptHtml = `<span class="key-cap">${capUse}</span>Open 3×3 Workbench`;
      else if (hit.id === B.FURNACE || hit.id === B.FURNACE_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Open Smelting Furnace`;
      else if (hit.id === B.CHEST) promptHtml = `<span class="key-cap">${capUse}</span>Open Treasure Chest`;
      else if (hit.id === B.DOOR_CLOSED) promptHtml = `<span class="key-cap">${capUse}</span>Open Timber Door`;
      else if (hit.id === B.DOOR_OPEN) promptHtml = `<span class="key-cap">${capUse}</span>Close Timber Door`;
      else if (hit.id === B.REDSTONE_LAMP) promptHtml = `<span class="key-cap">${capUse}</span>Switch Redstone Lamp ON`;
      else if (hit.id === B.REDSTONE_LAMP_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Switch Redstone Lamp OFF`;
      else if (hit.id === B.NOTE_BLOCK) promptHtml = `<span class="key-cap">${capUse}</span>Play Musical Note`;
      else if (hit.id === B.JUKEBOX) promptHtml = `<span class="key-cap">${capUse}</span>Play Jukebox Chiptune`;
      else if (hit.id === B.SPONGE) promptHtml = `<span class="key-cap">${capUse}</span>Absorb Nearby Water`;
      else if (hit.id === B.TNT) promptHtml = `<span class="key-cap">${capUse}</span>Ignite Explosive TNT`;
    }
    if (c.ctxHtml !== promptHtml) {
      c.ctxHtml = promptHtml;
      if (promptHtml) {
        el.ctxPrompt.innerHTML = promptHtml;
        el.ctxPrompt.classList.add('show');
      } else {
        el.ctxPrompt.classList.remove('show');
      }
    }

    // Only redraw 2D Compass Canvas when camera heading or position noticeably changes!
    if (Math.abs(p.yaw - c.lastYaw) > 0.004 || Math.abs(p.x - c.lastCx) > 0.5 || Math.abs(p.z - c.lastCz) > 0.5) {
      c.lastYaw = p.yaw;
      c.lastCx = p.x;
      c.lastCz = p.z;
      this._drawCompass(p, c.nearby);
    }

    // Refresh furnace modal live progress if currently open
    if (this.activeModal === 'furnace') this._updateFurnaceLiveBars();
  }

  _drawCompass(player, nearbyStructures) {
    const ctx = this.compassCtx;
    const W = 440, H = 36;
    ctx.clearRect(0, 0, W, H);

    // Heading angle in radians where 0 = +Z (South), PI = -Z (North), PI/2 = +X (East), -PI/2 = -X (West)
    const yaw = player.yaw;
    const pxPerRad = 185;
    const dirs = [
      { label: 'N', ang: Math.PI },
      { label: 'NE', ang: Math.PI * 0.75 },
      { label: 'E', ang: Math.PI * 0.5 },
      { label: 'SE', ang: Math.PI * 0.25 },
      { label: 'S', ang: 0 },
      { label: 'SW', ang: -Math.PI * 0.25 },
      { label: 'W', ang: -Math.PI * 0.5 },
      { label: 'NW', ang: -Math.PI * 0.75 },
    ];

    const wrapDiff = (a) => {
      let d = ((a - yaw) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      return d;
    };

    // Subtle ticks
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg < 360; deg += 15) {
      const diff = wrapDiff((deg * Math.PI) / 180);
      const sx = W / 2 - diff * pxPerRad;
      if (sx < 8 || sx > W - 8) continue;
      ctx.beginPath();
      ctx.moveTo(sx, H - 6);
      ctx.lineTo(sx, H - 1);
      ctx.stroke();
    }

    // Cardinal labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of dirs) {
      const diff = wrapDiff(d.ang);
      const sx = W / 2 - diff * pxPerRad;
      if (sx < 14 || sx > W - 14) continue;
      const major = d.label.length === 1;
      ctx.font = major ? '700 12px Inter, sans-serif' : '600 10px Inter, sans-serif';
      ctx.fillStyle = d.label === 'N' ? '#e8b85c' : major ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.48)';
      ctx.fillText(d.label, sx, 16);
    }

    // Landmark structure diamonds on compass!
    for (const st of nearbyStructures) {
      const dx = st.x - player.x;
      const dz = st.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 180 || dist < 6) continue;
      const bearing = Math.atan2(dx, dz);
      const diff = wrapDiff(bearing);
      const sx = W / 2 - diff * pxPerRad;
      if (sx < 14 || sx > W - 14) continue;
      ctx.fillStyle = '#e8b85c';
      ctx.beginPath();
      ctx.moveTo(sx, 22);
      ctx.lineTo(sx + 4, 26);
      ctx.lineTo(sx, 30);
      ctx.lineTo(sx - 4, 26);
      ctx.closePath();
      ctx.fill();
    }

    // Center pointer notch
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 4, 0);
    ctx.lineTo(W / 2 + 4, 0);
    ctx.lineTo(W / 2, 5);
    ctx.closePath();
    ctx.fill();
  }

  // ==================== MODAL MANAGEMENT ====================
  openModal(kind, containerKey = null) {
    if (this.game.onTitleScreen) return;
    this.activeModal = kind;
    this.openContainerKey = containerKey;
    this.game.releasePointerLock();
    this.elModalBg.classList.remove('hidden');
    this.syncTouchControlsVisibility();
    this.renderModal();
  }

  closeModal() {
    if (!this.activeModal) return;
    // Return any items left on crafting grid or cursor back to inventory!
    if (this.cursorItem) {
      this.game.inventory.add(this.cursorItem.id, this.cursorItem.count);
      this.cursorItem = null;
      this._updateCursorItemVisual();
    }
    for (let i = 0; i < 9; i++) {
      if (this.craftGrid[i]) {
        this.game.inventory.add(this.craftGrid[i].id, this.craftGrid[i].count);
        this.craftGrid[i] = null;
      }
    }
    this.activeModal = null;
    this.openContainerKey = null;
    this.elModalBg.classList.add('hidden');
    this.syncTouchControlsVisibility();
    this.refreshHotbar();
  }

  renderModal() {
    if (this.activeModal === 'craft' || this.activeModal === 'workbench') {
      this._renderCraftingModal(this.activeModal === 'workbench' || this.game.player.creative);
    } else if (this.activeModal === 'furnace') {
      this._renderFurnaceModal();
    } else if (this.activeModal === 'chest') {
      this._renderChestModal();
    } else if (this.activeModal === 'map') {
      this._renderMapModal();
    } else if (this.activeModal === 'share') {
      this._renderShareModal();
    } else if (this.activeModal === 'pause') {
      this._renderPauseModal();
    }
  }

  // Generic slot click interaction (left-click pickup/place/merge, right-click split/drop 1)
  _handleSlotClick(containerArr, idx, isRightClick) {
    const slot = containerArr[idx];
    if (!this.cursorItem) {
      if (!slot) return;
      if (isRightClick && slot.count > 1) {
        const half = Math.ceil(slot.count / 2);
        this.cursorItem = { ...slot, count: half };
        slot.count -= half;
      } else {
        this.cursorItem = slot;
        containerArr[idx] = null;
      }
    } else {
      const def = getDef(this.cursorItem.id);
      const maxS = def?.stackSize || 64;
      if (!slot) {
        if (isRightClick && this.cursorItem.count > 1) {
          containerArr[idx] = { ...this.cursorItem, count: 1 };
          this.cursorItem.count--;
        } else {
          containerArr[idx] = this.cursorItem;
          this.cursorItem = null;
        }
      } else if (slot.id === this.cursorItem.id && maxS > 1 && slot.count < maxS) {
        const addAmt = isRightClick ? 1 : Math.min(this.cursorItem.count, maxS - slot.count);
        slot.count += addAmt;
        this.cursorItem.count -= addAmt;
        if (this.cursorItem.count <= 0) this.cursorItem = null;
      } else {
        // Swap
        containerArr[idx] = this.cursorItem;
        this.cursorItem = slot;
      }
    }
    this._updateCursorItemVisual();
    this.refreshHotbar();
    this.renderModal();
  }

  // ---- 1. INVENTORY & CRAFTING MODAL ----
  _renderCraftingModal(is3x3) {
    const size = is3x3 ? 3 : 2;
    const inv = this.game.inventory;
    const subGrid = is3x3 ? this.craftGrid : [this.craftGrid[0], this.craftGrid[1], this.craftGrid[3], this.craftGrid[4]];
    const matched = matchCraftingGrid(subGrid, size);
    const showCatalog = this.recipeCategory === 'creative';

    let gridHtml = '';
    const mapIndices = is3x3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 3, 4];
    for (const gi of mapIndices) {
      gridHtml += this._slotHTML(this.craftGrid[gi], '', `data-craft="${gi}"`);
    }

    let invHtml = '';
    // Backpack (9..35) then Hotbar (0..8)
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    let rightHtml = '';
    if (showCatalog) {
      const allDefs = [...Object.values(BLOCKS).filter((b) => b.id !== B.AIR && b.id !== B.BEDROCK && b.id !== B.FURNACE_LIT && b.id !== B.DOOR_OPEN && b.id !== B.REDSTONE_LAMP_LIT), ...Object.values(ITEMS)];
      rightHtml = `<div class="catalog-grid">` + allDefs.map((d) =>
        `<div class="slot" data-give="${d.id}" title="${d.name} (Click to add)"><img src="${this.game.atlas.getIconDataURL(d.id)}" /></div>`
      ).join('') + `</div>`;
    } else {
      const list = RECIPES.filter((r) => this.recipeCategory === 'all' || r.category === this.recipeCategory);
      // Sort craftable recipes first
      list.sort((a, b) => (inv.canCraftRecipe(b, is3x3) ? 1 : 0) - (inv.canCraftRecipe(a, is3x3) ? 1 : 0));
      rightHtml = `<div class="recipe-list">` + list.map((r, idx) => {
        const can = inv.canCraftRecipe(r, is3x3);
        const needBench = r.gridSize > 2 && !is3x3;
        const ings = getRecipeIngredients(r).map((x) => `${x.count}× ${getDef(x.id)?.name}`).join(', ');
        const rIdx = RECIPES.indexOf(r);
        return `
          <div class="recipe-row ${can ? 'craftable' : ''}">
            <div class="recipe-info">
              <img src="${this.game.atlas.getIconDataURL(r.out.id)}" />
              <div>
                <div class="recipe-name">${r.out.count > 1 ? `${r.out.count}× ` : ''}${r.name}</div>
                <div class="recipe-ings">${needBench ? 'Requires Workbench · ' : ''}${ings}</div>
              </div>
            </div>
            <button class="craft-btn" data-qcraft="${rIdx}" ${can ? '' : 'disabled'}>Craft</button>
          </div>`;
      }).join('') + `</div>`;
    }

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${is3x3 ? '3×3 Workbench & Inventory' : 'Pocket Crafting & Inventory'}</h2>
        <button class="modal-close" id="btn-close-modal">Close (E / Esc)</button>
      </div>
      <div class="craft-layout">
        <div class="craft-left">
          <div class="craft-station">
            <div class="craft-grid ${is3x3 ? 'g3' : 'g2'}">${gridHtml}</div>
            <div class="craft-arrow">→</div>
            ${this._slotHTML(matched ? matched.out : null, matched ? 'selected' : '', 'data-craft-out="1"')}
          </div>
          <div class="field-label" style="margin:0;">Backpack & Hotbar (LMB Move · RMB Split)</div>
          <div class="inv-grid">${invHtml}</div>
        </div>
        <div class="craft-right">
          <div class="recipe-tabs">
            ${['all', 'tools', 'essentials', 'building', 'lighting'].map((c) =>
              `<button class="tab-btn ${this.recipeCategory === c ? 'active' : ''}" data-cat="${c}">${c}</button>`
            ).join('')}
            ${this.game.player.creative ? `<button class="tab-btn ${showCatalog ? 'active' : ''}" data-cat="creative">All Blocks</button>` : ''}
          </div>
          ${rightHtml}
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', () => this._handleSlotClick(inv.slots, idx, false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(inv.slots, idx, true); });
    });

    this.elModal.querySelectorAll('[data-craft]').forEach((el) => {
      const idx = parseInt(el.dataset.craft, 10);
      el.addEventListener('click', () => this._handleSlotClick(this.craftGrid, idx, false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(this.craftGrid, idx, true); });
    });

    const outEl = this.elModal.querySelector('[data-craft-out]');
    if (outEl && matched) {
      outEl.addEventListener('click', () => {
        // Consume 1 from each occupied slot on the crafting grid and grant result
        for (const gi of mapIndices) {
          if (this.craftGrid[gi]) {
            this.craftGrid[gi].count--;
            if (this.craftGrid[gi].count <= 0) this.craftGrid[gi] = null;
          }
        }
        inv.add(matched.out.id, matched.out.count);
        this.game.audio.playCraft();
        this.refreshHotbar();
        this.renderModal();
      });
    }

    this.elModal.querySelectorAll('[data-cat]').forEach((el) => {
      el.addEventListener('click', () => {
        this.recipeCategory = el.dataset.cat;
        this.renderModal();
      });
    });

    this.elModal.querySelectorAll('[data-qcraft]').forEach((el) => {
      el.addEventListener('click', () => {
        const rec = RECIPES[parseInt(el.dataset.qcraft, 10)];
        if (rec && inv.quickCraft(rec, is3x3)) {
          this.game.audio.playCraft();
          this.refreshHotbar();
          this.renderModal();
        }
      });
    });

    this.elModal.querySelectorAll('[data-give]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = parseInt(el.dataset.give, 10);
        const def = getDef(id);
        inv.add(id, def?.stackSize > 1 ? 32 : 1);
        this.game.audio.playCraft();
        this.refreshHotbar();
        this.renderModal();
      });
    });
  }

  // ---- 2. SMELTING FURNACE MODAL ----
  _renderFurnaceModal() {
    const f = this.game.world.furnaces.get(this.openContainerKey) || { input: null, fuel: null, output: null, burnTime: 0, burnMax: 1, progress: 0 };
    this.game.world.furnaces.set(this.openContainerKey, f);
    const inv = this.game.inventory;
    const fArr = [f.input, f.fuel, f.output];

    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Smelting Furnace</h2>
        <button class="modal-close" id="btn-close-modal">Close</button>
      </div>
      <div class="furnace-area">
        <div class="furnace-col">
          <span class="field-label" style="margin:0;">Raw Ore / Sand / Cobble</span>
          ${this._slotHTML(f.input, '', 'data-fslot="0"')}
          <div class="flame-bar"><div id="f-burn" style="width:${(f.burnTime / Math.max(0.1, f.burnMax)) * 100}%"></div></div>
          ${this._slotHTML(f.fuel, '', 'data-fslot="1"')}
          <span class="field-label" style="margin:0;">Fuel (Coal / Logs / Planks)</span>
        </div>
        <div class="furnace-col">
          <div class="craft-arrow">→</div>
          <div class="flame-bar" style="width:84px"><div id="f-prog" style="width:${f.progress * 100}%"></div></div>
        </div>
        <div class="furnace-col">
          <span class="field-label" style="margin:0;">Smelted Output</span>
          ${this._slotHTML(f.output, f.output ? 'selected' : '', 'data-fslot="2"')}
        </div>
      </div>
      <div class="inv-grid">${invHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    const syncF = () => { f.input = fArr[0]; f.fuel = fArr[1]; f.output = fArr[2]; };

    this.elModal.querySelectorAll('[data-fslot]').forEach((el) => {
      const idx = parseInt(el.dataset.fslot, 10);
      el.addEventListener('click', () => { this._handleSlotClick(fArr, idx, false); syncF(); });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(fArr, idx, true); syncF(); });
    });
    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', () => { this._handleSlotClick(inv.slots, idx, false); syncF(); });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(inv.slots, idx, true); syncF(); });
    });
  }

  _updateFurnaceLiveBars() {
    const f = this.game.world.furnaces.get(this.openContainerKey);
    if (!f) return;
    const b = document.getElementById('f-burn');
    const p = document.getElementById('f-prog');
    if (b) b.style.width = `${Math.min(100, (f.burnTime / Math.max(0.1, f.burnMax)) * 100)}%`;
    if (p) p.style.width = `${Math.min(100, f.progress * 100)}%`;
  }

  // ---- 3. STORAGE / TREASURE CHEST MODAL ----
  _renderChestModal() {
    let slots = this.game.world.chests.get(this.openContainerKey);
    if (!slots) {
      slots = new Array(27).fill(null);
      this.game.world.chests.set(this.openContainerKey, slots);
    }
    const inv = this.game.inventory;

    let chestHtml = '';
    for (let i = 0; i < 27; i++) chestHtml += this._slotHTML(slots[i], '', `data-cslot="${i}"`);
    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Treasure & Storage Chest</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="btn-loot-all">Take All</button>
          <button class="modal-close" id="btn-close-modal">Close</button>
        </div>
      </div>
      <div class="field-label" style="margin:0;">Chest Contents</div>
      <div class="inv-grid">${chestHtml}</div>
      <div class="field-label" style="margin:6px 0 0 0;">Your Inventory</div>
      <div class="inv-grid">${invHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    this.elModal.querySelector('#btn-loot-all').addEventListener('click', () => {
      for (let i = 0; i < 27; i++) {
        if (slots[i] && inv.add(slots[i].id, slots[i].count)) slots[i] = null;
      }
      this.game.audio.playCraft();
      this.refreshHotbar();
      this.renderModal();
    });
    this.elModal.querySelectorAll('[data-cslot]').forEach((el) => {
      const idx = parseInt(el.dataset.cslot, 10);
      el.addEventListener('click', () => this._handleSlotClick(slots, idx, false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(slots, idx, true); });
    });
    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', () => this._handleSlotClick(inv.slots, idx, false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(inv.slots, idx, true); });
    });
  }

  // ---- 4. EXPLORATION ATLAS & BIOME EXPEDITION MODAL ----
  _renderMapModal() {
    const p = this.game.player;
    const world = this.game.world;
    const nearby = world.structures.getNearbyStructures(p.x, p.z, 3)
      .map((s) => ({ ...s, dist: Math.round(Math.hypot(s.x - p.x, s.z - p.z)) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Exploration Atlas & Fast Travel</h2>
        <button class="modal-close" id="btn-close-modal">Close (M)</button>
      </div>
      <div class="map-layout">
        <div>
          <canvas id="atlas-canvas" width="180" height="180"></canvas>
          <div class="tele-sub" style="margin-top:8px;text-align:center;">
            Centered on Explorer (${Math.floor(p.x)}, ${Math.floor(p.z)}) · Gold Diamonds = Structures
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <div class="field-label">Nearby Landmarks & Structures</div>
            <div class="tp-list">
              ${nearby.map((s, i) => `
                <div class="tp-card">
                  <div>
                    <div class="recipe-name">${s.type}</div>
                    <div class="recipe-ings">${s.dist}m away · (${s.x}, ${s.y}, ${s.z})</div>
                  </div>
                  <button class="craft-btn" data-tp-struct="${i}">Travel</button>
                </div>
              `).join('')}
            </div>
          </div>
          <div>
            <div class="field-label">Biome Expeditions (Locate & Explore)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${BIOME_INFO.map((b) => `<button class="btn-secondary" data-tp-biome="${b.id}">${b.name}</button>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    // Draw high-contrast relief biome map on atlas canvas
    const cv = document.getElementById('atlas-canvas');
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(180, 180);
    const scale = 3.2; // blocks per pixel (~576x576 blocks mapped!)
    const px0 = Math.floor(p.x - 90 * scale);
    const pz0 = Math.floor(p.z - 90 * scale);

    for (let py = 0; py < 180; py++) {
      const wz = Math.floor(pz0 + py * scale);
      for (let px = 0; px < 180; px++) {
        const wx = Math.floor(px0 + px * scale);
        const col = world.sampler.sampleColumn(wx, wz);
        let r, g, b;
        if (col.height <= SEA_LEVEL) {
          const depth = Math.max(0.45, 1 - (SEA_LEVEL - col.height) * 0.045);
          r = col.info.waterColor[0] * 255 * depth;
          g = col.info.waterColor[1] * 255 * depth;
          b = col.info.waterColor[2] * 255 * depth;
        } else {
          const shade = 0.72 + ((col.height - SEA_LEVEL) / 55) * 0.45;
          if (col.biomeId === 2) { r = 220 * shade; g = 192 * shade; b = 128 * shade; }
          else if (col.biomeId === 1 && col.height > 48) { r = 225 * shade; g = 235 * shade; b = 248 * shade; }
          else if (col.biomeId === 6) { r = 74 * shade; g = 62 * shade; b = 66 * shade; }
          else if (col.biomeId === 3) { r = 218 * shade; g = 148 * shade; b = 178 * shade; }
          else {
            r = col.info.grassColor[0] * 220 * shade;
            g = col.info.grassColor[1] * 220 * shade;
            b = col.info.grassColor[2] * 220 * shade;
          }
        }
        const i = (py * 180 + px) * 4;
        img.data[i] = Math.min(255, r);
        img.data[i + 1] = Math.min(255, g);
        img.data[i + 2] = Math.min(255, b);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw structure markers
    for (const s of nearby) {
      const mx = (s.x - px0) / scale;
      const my = (s.z - pz0) / scale;
      if (mx >= 3 && mx <= 177 && my >= 3 && my <= 177) {
        ctx.fillStyle = '#ffd966';
        ctx.strokeStyle = '#12151a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, my - 5); ctx.lineTo(mx + 5, my); ctx.lineTo(mx, my + 5); ctx.lineTo(mx - 5, my);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    // Player arrow at center
    ctx.save();
    ctx.translate(90, 90);
    ctx.rotate(-p.yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c1016';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Travel handlers (pre-generate destination chunk & land safely above any canopy looking at horizon!)
    const safeTravel = (tx, tz, label) => {
      const tcx = Math.floor(tx / 16), tcz = Math.floor(tz / 16);
      world.generateChunk(tcx, tcz);
      let topY = SEA_LEVEL + 4;
      for (let y = 90; y >= 2; y--) {
        const b = world.getBlock(tx, y, tz);
        if (b !== B.AIR && b !== B.TALL_GRASS && b !== B.FLOWER_RED && b !== B.FLOWER_YELLOW && b !== B.FLOWER_BLUE && b !== B.BAMBOO) {
          topY = y + 2;
          break;
        }
      }
      p.teleportTo(tx, topY, tz);
      p.pitch = -0.05;
      this.closeModal();
      this.showToast(label);
    };

    this.elModal.querySelectorAll('[data-tp-struct]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = nearby[parseInt(btn.dataset.tpStruct, 10)];
        const zOff = s.type === 'Abandoned Mineshaft' ? 5 : 9;
        safeTravel(s.x, s.z + zOff, `Arrived at ${s.type}`);
        p.yaw = Math.PI; // face North directly toward entrance!
      });
    });

    this.elModal.querySelectorAll('[data-tp-biome]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = parseInt(btn.dataset.tpBiome, 10);
        const loc = world.sampler.findBiomeNear(bid, p.x, p.z, 1800);
        if (loc) {
          safeTravel(loc.x, loc.z, `Fast-traveled to ${BIOME_INFO[bid].name}`);
        } else {
          this.showToast(`No ${BIOME_INFO[bid].name} found nearby — explore further!`);
        }
      });
    });
  }

  // ---- 5. PAUSE & CONSOLE GRAPHICS SETTINGS MODAL ----
  _renderPauseModal() {
    const r = this.game.renderer;
    const p = this.game.player;
    const s = r.settings;

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Game Menu & Console Graphics</h2>
        <button class="modal-close" id="btn-resume">Resume</button>
      </div>

      <div class="settings-grid">
        <div class="setting-item">
          <div class="field-label">Graphics Preset</div>
          <div class="seg-group tri">
            ${['ultra', 'high', 'performance'].map((q) =>
              `<button class="seg-btn ${s.quality === q ? 'active' : ''}" data-set-qual="${q}">${q}</button>`
            ).join('')}
          </div>
        </div>

        <div class="setting-item">
          <div class="field-label">Game Mode</div>
          <div class="seg-group">
            <button class="seg-btn ${!p.creative ? 'active' : ''}" id="set-survival">Survival</button>
            <button class="seg-btn ${p.creative ? 'active' : ''}" id="set-creative">Creative (Fly)</button>
          </div>
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Render Distance</span><span id="val-rd">${s.renderDistance} chunks</span></div>
          <input class="range-slider" id="sl-rd" type="range" min="4" max="9" step="1" value="${s.renderDistance}" />
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Time of Day</span><span id="val-tod">${Math.round(this.game.timeOfDay * 24)}:00</span></div>
          <input class="range-slider" id="sl-tod" type="range" min="0" max="1" step="0.01" value="${this.game.timeOfDay}" />
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Field of View</span><span id="val-fov">${s.fov}°</span></div>
          <input class="range-slider" id="sl-fov" type="range" min="58" max="95" step="1" value="${s.fov}" />
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Image Clarity (CAS)</span><span id="val-shrp">${Math.round((s.sharpness ?? 0.65) * 100)}%</span></div>
          <input class="range-slider" id="sl-shrp" type="range" min="0" max="1" step="0.05" value="${s.sharpness ?? 0.65}" />
          <div class="setting-row" style="margin-top:4px;"><span>Audio Volume</span><span id="val-vol">${Math.round(this.game.audio.volume * 100)}%</span></div>
          <input class="range-slider" id="sl-vol" type="range" min="0" max="1" step="0.05" value="${this.game.audio.volume}" />
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Real-Time Shadows</span><input type="checkbox" id="chk-sh" ${s.shadows ? 'checked' : ''} /></div>
          <div class="setting-row"><span>HDR Emissive Bloom</span><input type="checkbox" id="chk-bl" ${s.bloom ? 'checked' : ''} /></div>
          <div class="setting-row"><span>Volumetric Sun Shafts</span><input type="checkbox" id="chk-gr" ${s.godRays ? 'checked' : ''} /></div>
        </div>

        <div class="setting-item">
          <div class="setting-row"><span>Day / Night Cycle</span><input type="checkbox" id="chk-dn" ${this.game.dayCycleEnabled ? 'checked' : ''} /></div>
          <div class="setting-row"><span>Ambient Soundtrack</span><input type="checkbox" id="chk-mu" ${this.game.audio.musicEnabled ? 'checked' : ''} /></div>
          <div class="setting-row"><span>Touch Controls</span><input type="checkbox" id="chk-tc" ${this.game.touchControlsEnabled ? 'checked' : ''} /></div>
          <div class="setting-row"><span>Camera Mode</span><button class="btn-secondary" id="btn-cam" style="padding:4px 10px;">${this.game.thirdPerson ? '3rd Person' : '1st Person'}</button></div>
        </div>
      </div>

      <div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;padding-top:6px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-secondary" id="btn-save">Save World</button>
          <button class="btn-secondary" id="btn-open-share" style="border-color:rgba(232,184,92,0.55);color:#ffd98a;">Share World</button>
          ${(this.game.isMobile || this.game.touchControlsEnabled || window.innerWidth <= 960) ? `<button class="btn-secondary" id="btn-landscape-mode" style="border-color:rgba(109,226,245,0.55);color:#a8f1fc;">Landscape Mode</button>` : ''}
          ${!this.game.isStandaloneApp() ? `<button class="btn-secondary" id="btn-fullscreen-app" style="border-color:rgba(98,214,138,0.55);color:#9bf2bc;">${this.game.deferredInstallPrompt ? 'Install Fullscreen App' : (this.game.isFullscreenActive() ? 'Exit Fullscreen' : (this.game.isMobile ? 'Fullscreen' : 'Fullscreen (F11)'))}</button>` : ''}
          <button class="btn-secondary" id="btn-golden">Golden Sunset</button>
          <button class="btn-secondary" id="btn-noon">Crisp Noon</button>
          <button class="btn-secondary" id="btn-night">Starry Night</button>
        </div>
        <button class="btn-secondary" id="btn-title" style="color:#ff9b9b;border-color:rgba(242,100,87,0.35);">Return to Title</button>
      </div>
    `;

    this.elModal.querySelector('#btn-resume').addEventListener('click', () => this.closeModal());
    this.elModal.querySelectorAll('[data-set-qual]').forEach((b) => {
      b.addEventListener('click', () => { r.applyQualityPreset(b.dataset.setQual); this.renderModal(); });
    });
    this.elModal.querySelector('#set-survival').addEventListener('click', () => { p.creative = false; p.flying = false; this.renderModal(); });
    this.elModal.querySelector('#set-creative').addEventListener('click', () => { p.creative = true; this.renderModal(); });

    this.elModal.querySelector('#sl-rd').addEventListener('input', (e) => {
      s.renderDistance = parseInt(e.target.value, 10);
      document.getElementById('val-rd').textContent = `${s.renderDistance} chunks`;
    });
    this.elModal.querySelector('#sl-tod').addEventListener('input', (e) => {
      this.game.timeOfDay = parseFloat(e.target.value);
      document.getElementById('val-tod').textContent = `${Math.round(this.game.timeOfDay * 24)}:00`;
    });
    this.elModal.querySelector('#sl-fov').addEventListener('input', (e) => {
      s.fov = parseInt(e.target.value, 10);
      document.getElementById('val-fov').textContent = `${s.fov}°`;
    });
    this.elModal.querySelector('#sl-shrp').addEventListener('input', (e) => {
      s.sharpness = parseFloat(e.target.value);
      document.getElementById('val-shrp').textContent = `${Math.round(s.sharpness * 100)}%`;
    });
    this.elModal.querySelector('#sl-vol').addEventListener('input', (e) => {
      this.game.audio.setVolume(parseFloat(e.target.value));
      document.getElementById('val-vol').textContent = `${Math.round(this.game.audio.volume * 100)}%`;
    });

    this.elModal.querySelector('#chk-sh').addEventListener('change', (e) => { s.shadows = e.target.checked; });
    this.elModal.querySelector('#chk-bl').addEventListener('change', (e) => { s.bloom = e.target.checked; });
    this.elModal.querySelector('#chk-gr').addEventListener('change', (e) => { s.godRays = e.target.checked; });
    this.elModal.querySelector('#chk-dn').addEventListener('change', (e) => { this.game.dayCycleEnabled = e.target.checked; });
    this.elModal.querySelector('#chk-mu').addEventListener('change', (e) => { this.game.audio.musicEnabled = e.target.checked; });
    this.elModal.querySelector('#chk-tc').addEventListener('change', (e) => {
      this.game.touchControlsEnabled = e.target.checked;
      this.syncTouchControlsVisibility();
    });
    this.elModal.querySelector('#btn-cam').addEventListener('click', () => { this.game.thirdPerson = !this.game.thirdPerson; this.renderModal(); });

    this.elModal.querySelector('#btn-save').addEventListener('click', () => {
      this.game.saveWorld();
      this.showToast('World Progress Saved');
    });
    this.elModal.querySelector('#btn-open-share').addEventListener('click', () => {
      this.openModal('share');
    });
    const landBtn = this.elModal.querySelector('#btn-landscape-mode');
    if (landBtn) {
      landBtn.addEventListener('click', async () => {
        const res = await this.game.lockLandscapeMode();
        this.showToast(res === 'locked'
          ? 'Landscape Mode Locked!'
          : res === 'already'
            ? 'Landscape Fullscreen Active'
            : 'Rotate your phone sideways for Landscape Mode');
      });
    }
    const fsBtn = this.elModal.querySelector('#btn-fullscreen-app');
    if (fsBtn) {
      fsBtn.addEventListener('click', () => this.game.promptInstallOrFullscreen());
    }
    this.elModal.querySelector('#btn-golden').addEventListener('click', () => { this.game.timeOfDay = 0.72; this.renderModal(); });
    this.elModal.querySelector('#btn-noon').addEventListener('click', () => { this.game.timeOfDay = 0.44; this.renderModal(); });
    this.elModal.querySelector('#btn-night').addEventListener('click', () => { this.game.timeOfDay = 0.94; this.renderModal(); });
    this.elModal.querySelector('#btn-title').addEventListener('click', () => {
      this.game.saveWorld();
      this.game.onTitleScreen = true;
      this.showTitle();
    });
  }

  // ---- 6. SHARE WORLD, BUILD EXPORT/IMPORT & HD SNAPSHOT MODAL ----
  _renderShareModal() {
    const shareLink = this.game.getShareLink();
    const shareCode = this.game.getShareCode();
    const modCount = this.game.world.modifications.size;

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Share World & Builds</h2>
        <button class="modal-close" id="btn-close-modal">Close</button>
      </div>

      <div class="settings-grid">
        <div class="setting-item" style="grid-column: 1 / -1;">
          <span class="field-label" style="margin:0;">Share Seed & Location Link / Code</span>
          <div style="font-size:12px;color:rgba(218,226,236,0.74);margin-bottom:4px;">
            Send this link or code to friends so they spawn at your exact world seed, mode, and coordinates.
          </div>
          <div class="title-row">
            <input id="share-link-out" class="text-input" readonly value="${shareLink.replace(/"/g, '&quot;')}" />
            <button class="craft-btn" id="btn-copy-link" style="padding:10px 14px;">Copy</button>
          </div>
        </div>

        <div class="setting-item">
          <span class="field-label" style="margin:0;">Export Complete World Build</span>
          <div style="font-size:12px;color:rgba(218,226,236,0.72);line-height:1.45;">
            Downloads your entire world (${modCount} custom block edits, chests, furnaces & inventory) as a shareable <code>.json</code> file.
          </div>
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <button class="btn-primary" id="btn-export-world" style="width:auto;padding:10px 16px;font-size:12px;">Download World File</button>
            <button class="btn-secondary" id="btn-snap-png">Save Photo (.png)</button>
          </div>
        </div>

        <div class="setting-item">
          <span class="field-label" style="margin:0;">Join a Friend's World or Load Build</span>
          <div class="title-row" style="margin-top:2px;">
            <input id="share-code-in" class="text-input" placeholder="Paste Share Link or AETHER|... code" />
            <button class="btn-secondary" id="btn-load-code" style="white-space:nowrap;">Join</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:6px;">
            <button class="btn-secondary" id="btn-import-file">Import .json World File</button>
            <span style="font-size:11px;color:rgba(212,220,232,0.58);">Share Code: <code>${shareCode}</code></span>
          </div>
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    const copyText = (txt) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => this.showToast('Copied to Clipboard!')).catch(() => {
          const inp = document.getElementById('share-link-out');
          inp.select();
          document.execCommand('copy');
          this.showToast('Copied to Clipboard!');
        });
      } else {
        const inp = document.getElementById('share-link-out');
        inp.select();
        document.execCommand('copy');
        this.showToast('Copied to Clipboard!');
      }
    };

    this.elModal.querySelector('#btn-copy-link').addEventListener('click', () => copyText(shareLink));
    this.elModal.querySelector('#btn-export-world').addEventListener('click', () => {
      this.game.exportWorldFile();
      this.showToast('World File Downloaded!');
    });
    this.elModal.querySelector('#btn-snap-png').addEventListener('click', () => {
      this.game.captureSnapshot();
      this.showToast('HD Snapshot Saved!');
    });
    this.elModal.querySelector('#btn-load-code').addEventListener('click', () => {
      const val = document.getElementById('share-code-in').value;
      if (this.game.applyShareInput(val)) {
        this.closeModal();
        this.showToast('Joined Shared World!');
      } else {
        this.showToast('Invalid Share Link or Code');
      }
    });
    this.elModal.querySelector('#btn-import-file').addEventListener('click', () => {
      document.getElementById('file-import-world').click();
    });
  }
}
