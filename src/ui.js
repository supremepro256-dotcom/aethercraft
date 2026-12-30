// ============================================================================
// AETHERCRAFT — Console HUD, Crafting Workbench, Furnace, Chest, Map & Settings UI
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, getDef, SEA_LEVEL, MAX_ARMOR_POINTS,
  BALANCE_CONFIG, resetBalanceConfig, getEffectiveMaxDurability, getItemEffectiveDamage,
  isDoorBlock, isTorchBlock, isBedBlock, isShieldItem,
  ENCHANTS, ENCHANT_LIST, MAX_XP_LEVEL,
  isItemEnchanted, formatEnchantLabel, formatItemDisplayName,
  getEnchantGlintColor, canApplyEnchantToItem, getItemEquipKind,
} from './constants.js';
import { BIOME_INFO } from './biomes.js';
import { STRUCT_TYPE, STRUCT_META } from './structures.js';
import {
  RECIPES, POTION_RECIPES, VILLAGER_TRADES, ARMOR_SLOT_NAMES,
  canBrewPotion, brewPotion, matchCraftingGrid, getRecipeIngredients, getIngredientLabel,
} from './crafting.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeModal = null; // null | 'craft' | 'workbench' | 'furnace' | 'chest' | 'brewing' | 'enchant' | 'trade' | 'map' | 'share' | 'pause' | 'dev'
    this.openContainerKey = null;
    this.brewingAtStation = false;
    this.enchantAtTable = false;
    this.enchantTargetLoc = null;
    this.enchantBookSlot = null;
    this.tradeVillager = null;
    this.tradeShowAll = false;
    this.cursorItem = null;
    this.craftGrid = new Array(9).fill(null);
    this.recipeCategory = 'all';
    this.recipeSearch = '';
    this.recipeCraftableOnly = false;
    this.atlasSpan = 2048;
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
          <div class="console-badge">PBR Voxel Engine · 9 Biomes · Enchanting & Mineshaft Libraries</div>
          <div class="console-badge" id="title-gpu-badge">60 FPS Ready</div>
        </div>

        <div class="title-hero">
          <div class="title-copy">
            <div class="title-eyebrow">Open-World Voxel Sandbox</div>
            <h1>AETHERCRAFT</h1>
            <p class="title-desc">
              Explore 9 sculpted biomes from Cherry Blossom Groves and living Villages to Witchwood Mire and cobwebbed Mineshaft Libraries.
              Forge Emerald gear, master 13 ancient enchantments, brew potions, and play 100% offline anytime.
            </p>
          </div>

          <div class="title-card glass">
            <div id="save-meta-badge" class="save-meta-badge hidden">
              <span id="save-meta-text">Saved world ready</span>
              <code id="save-meta-seed">AETHER-2026</code>
            </div>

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
              <button id="btn-continue" class="btn-secondary hidden" style="white-space:nowrap;padding:14px 14px;border-color:rgba(98,214,138,0.55);color:#9bf2bc;">Load Save</button>
            </div>

            <div class="title-row" style="flex-wrap:wrap;">
              <button id="btn-offline-title" class="btn-secondary" style="flex:1;white-space:nowrap;border-color:rgba(132,198,255,0.45);color:#bfe6ff;" title="Download a complete standalone HTML file to play 100% offline">Download Offline App</button>
              <button id="btn-import-title" class="btn-secondary" style="white-space:nowrap;" title="Import a shared .json world file">Import Save</button>
              <button id="btn-install-title" class="btn-secondary hidden" style="white-space:nowrap;" title="Play Fullscreen without tabs">Fullscreen</button>
              <input id="file-import-world" type="file" accept=".json,application/json" class="hidden" />
            </div>
          </div>
        </div>

        <div class="title-footer">
          <span id="title-ctrl-hint">WASD Move · Double-W Sprint · Shift Crouch / Raise Shield · X Left Hand · E Craft · B Potions · V / F5 3rd-Person</span>
          <span>Stable Auto-Save · 100% Offline Ready</span>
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
              <button class="qa-btn" id="qa-potions" title="Witchwood Potion Recipe Book (B)">Potions</button>
              <button class="qa-btn" id="qa-cam" title="Cycle 1st / 3rd-Back / 3rd-Front Camera (V / F5)">Cam</button>
              <button class="qa-btn" id="qa-map">Atlas</button>
              <button class="qa-btn" id="qa-share">Share</button>
              <button class="qa-btn" id="qa-menu">Menu</button>
              <button class="qa-btn" id="qa-help" title="Toggle Controls">?</button>
              <button class="qa-btn" id="qa-dev" title="Developer Balance & World Testing Tab">Dev</button>
            </div>
          </div>
          <div id="controls-strip" class="glass hidden">
            <span><b>WASD</b> Move</span>
            <span><b>Space</b> Jump / Fly</span>
            <span><b>LMB</b> Break / Hit Mob</span>
            <span><b>RMB / R</b> Use / Shoot / Enchant</span>
            <span><b>X</b> Swap Off-Hand</span>
            <span><b>C / RMB</b> Raise Shield</span>
            <span><b>E</b> Inventory & Armor</span>
            <span><b>B</b> Potion Book</span>
            <span><b>V / F5</b> 3rd-Person (Back/Front)</span>
            <span><b>M</b> Atlas</span>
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

        <div id="potion-effects-bar" class="hidden"></div>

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
        <div id="bow-charge-wrap" class="hidden" aria-hidden="true">
          <div class="bow-charge-track"><div id="bow-charge-fill" style="height:0%"></div></div>
        </div>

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
            <button class="touch-btn sneak" id="tbtn-crouch" aria-label="Sneak or Block">BLOCK</button>
          </div>
        </div>

        <div id="hud-bottom">
          <div id="held-label"></div>
          <!-- XP Bar cleanly positioned ABOVE Health, Armor & Stamina (zero overlap!) -->
          <div id="xp-bar-wrap">
            <span class="xp-lvl-pill" id="xp-lvl-text">LV 0</span>
            <div class="xp-bar-outer"><div class="xp-bar-fill" id="xp-fill" style="width:0%"></div></div>
          </div>
          <div id="vitals-bar">
            <div class="vital-left-col">
              <!-- Strictly hidden whenever no armor is equipped (armorPoints === 0)! -->
              <div id="armor-track" class="hidden">
                <span>ARMOR</span>
                <div class="armor-stack">
                  <div class="armor-pips" id="armor-pips">
                    ${'<span class="armor-pip"></span>'.repeat(10)}
                  </div>
                  <div class="armor-dur-outer"><div class="armor-dur-fill" id="armor-dur-fill" style="width:100%"></div></div>
                </div>
                <span class="armor-val-label" id="armor-val-label">0/50</span>
              </div>
              <div class="vital-track" id="hp-track">
                <span style="color:#f26457">HP</span>
                <div class="bar-outer"><div class="bar-fill hp" id="hp-fill" style="width:100%"></div></div>
              </div>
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
          <div id="hotbar-row">
            <div id="offhand-wrap" class="glass" title="Dedicated Left-Hand (Off-Hand) Slot — Holds Shield or Any Item (Press X or Click to Swap)"></div>
            <div id="hotbar" class="glass"></div>
          </div>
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
    this.elOffhand = document.getElementById('offhand-wrap');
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
    btnCont.addEventListener('click', () => {
      this.game.loadSavedWorld(chosenQual);
    });
    this.updateSaveStatus();

    const btnOffline = document.getElementById('btn-offline-title');
    if (btnOffline) {
      btnOffline.addEventListener('click', () => {
        this.game.downloadOfflineApp();
      });
    }

    const btnInstall = document.getElementById('btn-install-title');
    btnInstall.addEventListener('click', () => {
      this.game.promptInstallOrFullscreen();
    });
    this.updateInstallButtons();
    if (this.game.isMobile) {
      const hint = document.getElementById('title-ctrl-hint');
      if (hint) hint.textContent = 'Left Stick Move · Drag Look · Tap Mob / HIT Attack · USE Place / Trade / Brew';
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
    if (this.elOffhand) {
      this.elOffhand.addEventListener('mousedown', (e) => e.stopPropagation());
      this.elOffhand.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      this.elOffhand.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.player?.cancelBowDraw?.();
        this.game.inventory.swapMainAndOffhand();
        this.refreshHotbar();
        this.showToast('Swapped Main Hand & Off-Hand (X)');
      });
    }
    document.getElementById('qa-craft').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('craft'); });
    document.getElementById('qa-potions').addEventListener('click', (e) => { e.stopPropagation(); this.openBrewingModal(false); });
    document.getElementById('qa-cam').addEventListener('click', (e) => { e.stopPropagation(); this.game.toggleThirdPerson(); });
    document.getElementById('qa-map').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('map'); });
    document.getElementById('qa-share').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('share'); });
    document.getElementById('qa-menu').addEventListener('click', (e) => { e.stopPropagation(); this.openModal('pause'); });
    document.getElementById('qa-help').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('controls-strip').classList.toggle('hidden');
    });
    document.getElementById('qa-dev').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openModal('dev');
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

  updateSaveStatus() {
    const btnCont = document.getElementById('btn-continue');
    const badge = document.getElementById('save-meta-badge');
    const txt = document.getElementById('save-meta-text');
    const seed = document.getElementById('save-meta-seed');
    const meta = this.game.savedMeta;
    const has = Boolean(meta?.hasSave || this.game.hasSavedWorld());
    if (btnCont) btnCont.classList.toggle('hidden', !has);
    if (badge) {
      if (has && meta) {
        badge.classList.remove('hidden');
        const when = meta.savedAt ? new Date(meta.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Ready';
        const edits = meta.modCount != null ? ` · ${meta.modCount} edits` : '';
        if (txt) txt.textContent = `Saved World (${when}${edits})`;
        if (seed) seed.textContent = meta.seedStr || 'AETHER-2026';
      } else {
        badge.classList.add('hidden');
      }
    }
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

    // USE / PLACE / SCAN / HOLD-TO-DRAW BOW button
    const startUse = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      btnUse.classList.add('pressed');
      const bowHand = this.game.player.shouldStartBowDraw();
      if (bowHand) {
        this.game.player.startBowDraw((m) => this.showToast(m), bowHand);
      } else {
        this.game._triggerPrimaryUse();
        setTimeout(() => btnUse.classList.remove('pressed'), 120);
      }
    };
    const endUse = (e) => {
      e.stopPropagation();
      btnUse.classList.remove('pressed');
      if (this.game.player?.bowDrawing) {
        this.game.player.releaseBowDraw((m) => this.showToast(m));
        this.refreshHotbar();
      }
    };
    btnUse.addEventListener('touchstart', startUse, { passive: false });
    btnUse.addEventListener('touchend', endUse, { passive: true });
    btnUse.addEventListener('touchcancel', endUse, { passive: true });
    btnUse.addEventListener('mousedown', startUse);
    window.addEventListener('mouseup', () => {
      if (!btnUse.classList.contains('pressed')) return;
      btnUse.classList.remove('pressed');
      if (this.game.player?.bowDrawing) {
        this.game.player.releaseBowDraw((m) => this.showToast(m));
        this.refreshHotbar();
      }
    });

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

    // CROUCH / BLOCK / FLY DOWN button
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
    this.updateSaveStatus();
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
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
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

  // ---- Hotbar, Off-Hand Slot & Held Item Label Refresh ----
  refreshHotbar() {
    const inv = this.game.inventory;
    const p = this.game.player;

    if (this.elOffhand) {
      const offCls = `offhand-slot${p?.shieldBlocking ? ' blocking' : ''}`;
      this.elOffhand.innerHTML = this._slotHTML(inv.offhand, offCls, 'data-offhand-hud="1"', inv.offhand ? 'L' : 'L-HAND');
    }

    let html = '';
    for (let i = 0; i < 9; i++) {
      const s = inv.slots[i];
      html += this._slotHTML(s, i === inv.selected ? 'selected' : '', `data-hotbar="${i}"`, i + 1);
    }
    this.elHotbar.innerHTML = html;

    this.elHotbar.querySelectorAll('.slot').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.player?.cancelBowDraw?.();
        inv.selected = parseInt(el.dataset.hotbar, 10);
        this.refreshHotbar();
      });
    });

    const held = inv.getHeld();
    const labelEl = document.getElementById('held-label');
    if (labelEl) {
      let statusBadges = '';
      if (p?.ridingEntity) statusBadges += `<span class="held-badge">RIDING HORSE</span>`;
      else if (p?.crouching && !p?.flying) statusBadges += `<span class="held-badge">CROUCH</span>`;
      if (p?.shieldBlocking) statusBadges += `<span class="held-badge">SHIELD UP</span>`;
      if (held) {
        const name = formatItemDisplayName(held);
        let extra = '';
        if (held.id !== ITEM.ENCHANTED_BOOK && isItemEnchanted(held)) {
          const tags = Object.entries(held.enchants).map(([k, v]) => formatEnchantLabel(k, v)).join(', ');
          extra += `<span class="held-ench">${tags}</span>`;
        }
        if (held.id === ITEM.CROSSBOW) {
          extra += p?.crossbowLoaded
            ? `<span class="held-badge">LOADED</span>`
            : (p?.crossbowLoading ? `<span class="held-badge">LOADING ${Math.round((p.crossbowCharge || 0) * 100)}%</span>` : '');
        }
        labelEl.innerHTML = `${name}${extra}${statusBadges}`;
      } else {
        labelEl.innerHTML = statusBadges;
      }
    }
  }

  _slotHTML(item, extraClass = '', attrs = '', keyHint = '') {
    let inner = keyHint ? `<span class="slot-key">${keyHint}</span>` : '';
    let enchClass = '';
    let durClass = '';
    let styleAttr = '';
    let slotTitleAttr = '';
    if (item && item.count > 0) {
      const def = getDef(item.id);
      const url = this.game.atlas.getIconDataURL(item.id);
      const isEnch = isItemEnchanted(item) || item.id === ITEM.ENCHANTED_BOOK;
      let tooltip = formatItemDisplayName(item);
      if (isEnch) {
        enchClass = ' slot-enchanted';
        styleAttr = ` style="--glint-col:${getEnchantGlintColor(item.id)}"`;
        if (item.id !== ITEM.ENCHANTED_BOOK && item.enchants) {
          const enchStr = Object.entries(item.enchants).map(([k, v]) => formatEnchantLabel(k, v)).join(', ');
          tooltip += ` [${enchStr}]`;
        }
        inner += `<span class="slot-ench-star">✦</span>`;
      }
      const maxD = getEffectiveMaxDurability(def);
      const curDur = maxD > 0 ? Math.max(0, Math.min(maxD, item.durability ?? maxD)) : null;
      const durTip = curDur != null ? ` [${curDur}/${maxD}]` : '';
      const fullTip = `${tooltip}${durTip}`.replace(/"/g, '&quot;');
      if (!/\btitle=/.test(attrs)) {
        slotTitleAttr = ` title="${fullTip}"`;
      }
      inner += `<img src="${url}" alt="${tooltip.replace(/"/g, '&quot;')}" title="${fullTip}" />`;
      if (item.count > 1) inner += `<span class="slot-count">${item.count}</span>`;
      if (maxD > 0) {
        durClass = ' has-dur';
        const pct = Math.max(0, Math.min(100, (curDur / maxD) * 100));
        const col = pct > 50 ? '#3ee05c' : pct >= 25 ? '#facc15' : '#ef4444';
        const glow = pct > 50 ? 'rgba(62,224,92,0.72)' : pct >= 25 ? 'rgba(250,204,21,0.72)' : 'rgba(239,68,68,0.85)';
        const lowCls = (pct <= 10 || curDur <= 3) ? ' low-dur' : '';
        inner += `<div class="slot-dur${lowCls}" data-dur-cur="${curDur}" data-dur-max="${maxD}" title="Durability ${curDur}/${maxD}"><div class="slot-dur-fill" style="width:${pct}%;background:${col};--dur-glow:${glow}"></div></div>`;
      }
    }
    return `<div class="slot ${extraClass}${enchClass}${durClass}"${styleAttr}${slotTitleAttr} ${attrs}>${inner}</div>`;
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
    const inv = this.game.inventory;
    const world = this.game.world;
    const now = performance.now();

    if (!this._hudEls) {
      this._hudEls = {
        modeDot: document.getElementById('mode-dot'),
        modeText: document.getElementById('mode-text'),
        qaCam: document.getElementById('qa-cam'),
        pointerHint: document.getElementById('pointer-hint'),
        teleBiome: document.getElementById('tele-biome'),
        teleCoords: document.getElementById('tele-coords'),
        potionBar: document.getElementById('potion-effects-bar'),
        xpWrap: document.getElementById('xp-bar-wrap'),
        xpLvlText: document.getElementById('xp-lvl-text'),
        xpFill: document.getElementById('xp-fill'),
        vitals: document.getElementById('vitals-bar'),
        armorTrack: document.getElementById('armor-track'),
        armorPips: Array.from(document.querySelectorAll('#armor-pips .armor-pip')),
        armorDurFill: document.getElementById('armor-dur-fill'),
        armorValLabel: document.getElementById('armor-val-label'),
        hpFill: document.getElementById('hp-fill'),
        foodFill: document.getElementById('food-fill'),
        oxyTrack: document.getElementById('oxy-track'),
        oxyFill: document.getElementById('oxy-fill'),
        cross: document.getElementById('crosshair'),
        hitPop: document.getElementById('hit-damage-pop'),
        ring: document.getElementById('mining-ring'),
        arc: document.getElementById('mining-arc'),
        bowChargeWrap: document.getElementById('bow-charge-wrap'),
        bowChargeFill: document.getElementById('bow-charge-fill'),
        mobBar: document.getElementById('mob-hp-bar'),
        mobTop: document.querySelector('#mob-hp-bar .mob-hp-top'),
        mobName: document.getElementById('mob-hp-name'),
        mobVal: document.getElementById('mob-hp-val'),
        mobFill: document.getElementById('mob-hp-fill'),
        ctxPrompt: document.getElementById('context-prompt'),
      };
      this._hudCache = {
        modeStr: '', camMode: null, teleStr: '', biomeStr: '', ctxHtml: '',
        hpW: '', foodW: '', oxyW: '', xpKey: '', armorKey: '', effKey: '', mobKey: '',
        blockState: false, cbKey: '', bowKey: '',
        lastSlowTick: 0, nearby: [], lastYaw: 1e9, lastCx: 1e9, lastCz: 1e9, lastDeathKey: '',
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
      if (el.xpWrap) el.xpWrap.style.visibility = p.creative ? 'hidden' : 'visible';
    }

    // Camera quick-toggle button state (3 modes: 0=1st, 1=3rd-Back, 2=3rd-Front)
    const camMode = p.cameraMode ?? (this.game.thirdPerson ? 1 : 0);
    if (el.qaCam && c.camMode !== camMode) {
      c.camMode = camMode;
      el.qaCam.classList.toggle('active', camMode !== 0);
      el.qaCam.textContent = camMode === 0 ? 'Cam' : (camMode === 1 ? '3rd-B' : '3rd-F');
    }

    // Live Crouch, Horse Riding, Shield Block & Crossbow Load badge refresh
    const cbKey = `${p.crossbowLoaded}|${p.crossbowLoading ? Math.round(p.crossbowCharge * 20) : 0}`;
    if (c.blockState !== Boolean(p.shieldBlocking) || c.crouchState !== Boolean(p.crouching) || c.rideState !== Boolean(p.ridingEntity) || c.cbKey !== cbKey) {
      c.blockState = Boolean(p.shieldBlocking);
      c.crouchState = Boolean(p.crouching);
      c.rideState = Boolean(p.ridingEntity);
      c.cbKey = cbKey;
      this.refreshHotbar();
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

      c.nearby = world.structures.getNearbyStructures(p.x, p.z, 3);
      for (const st of c.nearby) {
        const dist = Math.hypot(st.x - p.x, st.z - p.z);
        const skey = `${st.x},${st.z}`;
        if (dist < 20 && !world.discoveredStructures.has(skey) && !this.game.onTitleScreen) {
          world.discoveredStructures.add(skey);
          this.game.audio.playDiscovery();
          const sub = STRUCT_META[st.type]?.subtitle || 'Explore & Search for Treasure Chests';
          this.showDiscovery('Landmark Discovered', st.type, sub);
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

      // Active Potion Effects Strip (top-right under telemetry)
      const activeEffects = p.getActiveEffects();
      if (activeEffects.length === 0) {
        if (c.effKey !== '') {
          c.effKey = '';
          el.potionBar.classList.add('hidden');
          el.potionBar.innerHTML = '';
        }
      } else {
        const effKey = activeEffects.map((e) => `${e.key}:${Math.ceil(e.remaining)}`).join('|');
        if (c.effKey !== effKey) {
          c.effKey = effKey;
          el.potionBar.classList.remove('hidden');
          el.potionBar.innerHTML = activeEffects.map((ef) => {
            const s = Math.max(0, Math.ceil(ef.remaining));
            const mm = Math.floor(s / 60);
            const ss = String(s % 60).padStart(2, '0');
            return `<div class="potion-pill"><span class="potion-pill-dot" style="background:${ef.color};box-shadow:0 0 8px ${ef.color}"></span><span>${ef.name}</span><span class="potion-pill-time">${mm}:${ss}</span></div>`;
          }).join('');
        }
      }
    }

    // XP Bar (Cleanly above Health, Armor & Stamina!) + Vitals & Conditional Armor Status Bar (0..50 Proportional Scale!)
    if (!p.creative) {
      const xpPct = Math.round(p.getXPProgressRatio() * 100);
      const xpKey = `${p.xpLevel}|${xpPct}`;
      if (c.xpKey !== xpKey && el.xpLvlText && el.xpFill) {
        c.xpKey = xpKey;
        el.xpLvlText.textContent = p.xpLevel >= MAX_XP_LEVEL ? `LV ${MAX_XP_LEVEL} MAX` : `LV ${p.xpLevel}`;
        el.xpFill.style.width = `${xpPct}%`;
      }

      const armorPts = inv.getArmorPoints();
      const maxArmor = BALANCE_CONFIG.armorMaxPoints || MAX_ARMOR_POINTS;
      const durPct = Math.round(inv.getArmorDurabilityRatio() * 100);
      const armorKey = `${armorPts}|${maxArmor}|${durPct}`;
      if (c.armorKey !== armorKey) {
        c.armorKey = armorKey;
        if (armorPts <= 0) {
          el.armorTrack.classList.add('hidden');
        } else {
          el.armorTrack.classList.remove('hidden');
          const pipStep = maxArmor / 10; // 5 DEF per full pip on 0..50 scale
          for (let i = 0; i < el.armorPips.length; i++) {
            const pip = el.armorPips[i];
            const fullAt = (i + 1) * pipStep;
            const halfAt = i * pipStep + pipStep * 0.5;
            pip.className = armorPts >= fullAt ? 'armor-pip full' : (armorPts >= halfAt ? 'armor-pip half' : 'armor-pip');
          }
          el.armorDurFill.style.width = `${durPct}%`;
          el.armorDurFill.style.background = durPct > 50
            ? '#3ee05c'
            : durPct >= 25
              ? '#facc15'
              : '#ef4444';
          el.armorDurFill.classList.toggle('low-dur', durPct <= 10);
          el.armorValLabel.textContent = `${armorPts}/${maxArmor} · ${durPct}%`;
        }
      }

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
      el.cross.classList.toggle('on-mob', Boolean(p.targetEntity && p.targetEntity.kind !== 'villager'));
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

    // Minimal Bow Draw Charge Indicator (strictly visible ONLY while actively drawing a bow!)
    if (el.bowChargeWrap && el.bowChargeFill) {
      const pct = p.bowDrawing ? Math.round(Math.max(0, Math.min(1, p.bowCharge)) * 100) : -1;
      const isCrit = p.bowDrawing && p.bowCharge >= 0.95;
      const bowKey = `${pct}|${isCrit ? 1 : 0}`;
      if (c.bowKey !== bowKey) {
        c.bowKey = bowKey;
        if (!p.bowDrawing) {
          el.bowChargeWrap.classList.add('hidden');
          el.bowChargeWrap.classList.remove('crit');
          el.bowChargeFill.style.height = '0%';
        } else {
          el.bowChargeWrap.classList.remove('hidden');
          el.bowChargeWrap.classList.toggle('crit', isCrit);
          el.bowChargeFill.style.height = `${pct}%`;
        }
      }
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
    const held = inv.getHeld();
    const heldDef = held ? getDef(held.id) : null;
    const capHit = this.game.touchControlsEnabled ? 'HIT' : 'LMB';
    const capUse = this.game.touchControlsEnabled ? 'USE' : 'RMB';
    let promptHtml = '';
    if (p.breakProgress > 0.02 && p.miningHint && !p.creative) {
      const mh = p.miningHint;
      const tStr = mh.timeNeeded >= 10 ? `${Math.round(mh.timeNeeded)}s` : `${mh.timeNeeded.toFixed(1)}s`;
      if (!mh.canHarvest) {
        const tierNames = ['', 'Wooden', 'Stone', 'Iron', 'Diamond', 'Emerald'];
        const need = tierNames[mh.minTier] || 'Better';
        promptHtml = `<span class="key-cap" style="border-color:rgba(242,100,87,0.7);color:#ff9085">NO DROP</span>${mh.name} · Needs ${need} Pickaxe (${tStr})`;
      } else if (!mh.isPreferred && mh.preferredTool && mh.preferredTool !== 'any' && mh.timeNeeded >= 1.2) {
        const toolLabel = mh.preferredTool.charAt(0).toUpperCase() + mh.preferredTool.slice(1);
        promptHtml = `<span class="key-cap">SLOW</span>Mining ${mh.name} · Use ${toolLabel} (${tStr})`;
      } else {
        promptHtml = `<span class="key-cap">MINE</span>${mh.name} (${tStr})`;
      }
    } else if (p.targetEntity && p.targetEntity.kind === 'villager') {
      promptHtml = `<span class="key-cap">${capUse}</span>Trade with ${p.targetEntity.name}`;
    } else if (p.targetEntity && p.targetEntity.kind === 'horse') {
      if (!p.targetEntity.saddled) {
        promptHtml = held?.id === ITEM.SADDLE
          ? `<span class="key-cap">${capUse}</span>Equip Leather Saddle on ${p.targetEntity.name}`
          : `<span class="key-cap">SADDLE</span>Needs Leather Saddle (Rare Mineshaft Chests) to Ride`;
      } else {
        promptHtml = `<span class="key-cap">${capUse}</span>Ride ${p.targetEntity.name}`;
      }
    } else if (p.targetEntity && p.targetEntity.kind === 'sheep' && heldDef?.toolType === 'shears') {
      promptHtml = `<span class="key-cap">${capUse}</span>Shear ${p.targetEntity.name} (Non-Lethal Wool)`;
    } else if (p.targetEntity) {
      promptHtml = `<span class="key-cap">${capHit}</span>Strike ${p.targetEntity.name}`;
    } else if (heldDef?.special === 'bucket') {
      promptHtml = `<span class="key-cap">${capUse}</span>Scoop Water or Lava Source Block`;
    } else if (heldDef?.special === 'water_bucket') {
      promptHtml = `<span class="key-cap">${capUse}</span>Pour Water (Direct on Lava = Obsidian · Sideways = Stone)`;
    } else if (heldDef?.special === 'lava_bucket') {
      promptHtml = `<span class="key-cap">${capUse}</span>Pour Lava (Direct on Water = Obsidian · Sideways = Stone)`;
    } else if (heldDef?.special === 'boat') {
      promptHtml = `<span class="key-cap">${capUse}</span>Toggle Wooden Boat (High-Speed Water Travel)`;
    } else if (heldDef?.special === 'scanner') {
      promptHtml = `<span class="key-cap">${capUse}</span>Ping Ore Sonar (22m Radius)`;
    } else if (heldDef?.special === 'excavator' && hit) {
      promptHtml = `<span class="key-cap">${capUse}</span>Detonate 3×3×3 Quarry Charge`;
    } else if (heldDef?.special === 'flint_steel' && hit) {
      promptHtml = hit.id === B.TNT
        ? `<span class="key-cap">${capUse}</span>Ignite Explosive TNT`
        : `<span class="key-cap">${capUse}</span>Strike Fire with Flint & Steel`;
    } else if (heldDef?.toolType === 'hoe' && hit && (hit.id === B.DIRT || hit.id === B.GRASS || hit.id === B.SNOW_GRASS)) {
      promptHtml = `<span class="key-cap">${capUse}</span>Till Soil into Farmland`;
    } else if (hit && !p.crouching) {
      if (hit.id === B.CRAFTING_TABLE) promptHtml = `<span class="key-cap">${capUse}</span>Open 3×3 Workbench`;
      else if (hit.id === B.ENCHANT_TABLE) promptHtml = `<span class="key-cap">${capUse}</span>Open Arcane Enchanting Table`;
      else if (hit.id === B.FURNACE || hit.id === B.FURNACE_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Open Smelting Furnace`;
      else if (hit.id === B.CHEST) promptHtml = `<span class="key-cap">${capUse}</span>Open Treasure Chest`;
      else if (hit.id === B.BREWING_STAND) promptHtml = `<span class="key-cap">${capUse}</span>Open Witchwood Brewing Stand`;
      else if (hit.id === B.CAULDRON) promptHtml = `<span class="key-cap">${capUse}</span>Brew Potions at Witch's Cauldron`;
      else if (isBedBlock(hit.id)) promptHtml = `<span class="key-cap">${capUse}</span>Sleep Until Dawn & Set Respawn`;
      else if (hit.id === B.DOOR_CLOSED || hit.id === B.DOOR_TOP_CLOSED) promptHtml = `<span class="key-cap">${capUse}</span>Open Timber Door`;
      else if (hit.id === B.DOOR_OPEN || hit.id === B.DOOR_TOP_OPEN) promptHtml = `<span class="key-cap">${capUse}</span>Close Timber Door`;
      else if (hit.id === B.LEVER) promptHtml = `<span class="key-cap">${capUse}</span>Flip Stone Lever`;
      else if (hit.id === B.TRAPDOOR) promptHtml = `<span class="key-cap">${capUse}</span>Open Secret Trapdoor`;
      else if (hit.id === B.REDSTONE_LAMP) promptHtml = `<span class="key-cap">${capUse}</span>Switch Redstone Lamp ON`;
      else if (hit.id === B.REDSTONE_LAMP_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Switch Redstone Lamp OFF`;
      else if (hit.id === B.NOTE_BLOCK) promptHtml = `<span class="key-cap">${capUse}</span>Play Musical Note`;
      else if (hit.id === B.JUKEBOX) promptHtml = `<span class="key-cap">${capUse}</span>Play Jukebox Chiptune`;
      else if (hit.id === B.SPONGE) promptHtml = `<span class="key-cap">${capUse}</span>Absorb Nearby Water`;
      else if (hit.id === B.TNT) promptHtml = `<span class="key-cap">${capUse}</span>Ignite Explosive TNT`;
    }
    if (!promptHtml && p.ridingEntity) {
      promptHtml = `<span class="key-cap">SHIFT</span>Dismount Saddled Horse · Space to Jump`;
    } else if (!promptHtml && heldDef?.toolType === 'bow') {
      promptHtml = `<span class="key-cap">Hold ${capUse}</span>Draw Bow (Arrows: ${inv.countOf(ITEM.ARROW)})`;
    } else if (!promptHtml && heldDef?.toolType === 'crossbow') {
      promptHtml = p.crossbowLoaded
        ? `<span class="key-cap">${capUse}</span>Fire Loaded Crossbow!`
        : `<span class="key-cap">${capUse}</span>Load Crossbow (Arrows: ${inv.countOf(ITEM.ARROW)})`;
    } else if (!promptHtml && heldDef?.special === 'xp_bottle') {
      promptHtml = `<span class="key-cap">${capUse}</span>Throw Bottle o' Enchanting (+XP Orbs)`;
    } else if (!promptHtml && heldDef?.toolType === 'shield') {
      promptHtml = `<span class="key-cap">X</span>Equip Shield to Left Hand · Hold Shift to Crouch & Block`;
    } else if (!promptHtml && heldDef?.armorSlot) {
      promptHtml = `<span class="key-cap">${capUse}</span>Equip ${heldDef.name} (+${heldDef.armor} Armor)`;
    } else if (!promptHtml && heldDef?.potionEffect) {
      promptHtml = `<span class="key-cap">${capUse}</span>Drink ${heldDef.name}`;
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

    // Redraw 2D Compass Canvas when camera heading, position, or death loot marker changes
    const deathKey = world.deathPoint && world.droppedItems.length > 0
      ? `${world.deathPoint.x},${world.deathPoint.z}` : '';
    if (Math.abs(p.yaw - c.lastYaw) > 0.004 || Math.abs(p.x - c.lastCx) > 0.5 || Math.abs(p.z - c.lastCz) > 0.5 || c.lastDeathKey !== deathKey) {
      c.lastYaw = p.yaw;
      c.lastCx = p.x;
      c.lastCz = p.z;
      c.lastDeathKey = deathKey;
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

    // Color-coded Landmark structure diamonds on compass!
    for (const st of nearbyStructures) {
      const dx = st.x - player.x;
      const dz = st.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 260 || dist < 6) continue;
      const bearing = Math.atan2(dx, dz);
      const diff = wrapDiff(bearing);
      const sx = W / 2 - diff * pxPerRad;
      if (sx < 14 || sx > W - 14) continue;
      ctx.fillStyle = STRUCT_META[st.type]?.color || '#e8b85c';
      ctx.beginPath();
      ctx.moveTo(sx, 22);
      ctx.lineTo(sx + 4, 26);
      ctx.lineTo(sx, 30);
      ctx.lineTo(sx - 4, 26);
      ctx.closePath();
      ctx.fill();
    }

    // Crimson Death Loot Recovery Marker on compass when items are waiting to be picked up!
    const dp = this.game.world.deathPoint;
    if (dp && this.game.world.droppedItems.length > 0) {
      const dx = dp.x - player.x;
      const dz = dp.z - player.z;
      const bearing = Math.atan2(dx, dz);
      const diff = wrapDiff(bearing);
      const sx = Math.max(16, Math.min(W - 16, W / 2 - diff * pxPerRad));
      ctx.fillStyle = '#ff4d4f';
      ctx.beginPath();
      ctx.moveTo(sx, 20);
      ctx.lineTo(sx + 5, 26);
      ctx.lineTo(sx, 32);
      ctx.lineTo(sx - 5, 26);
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
    this.game.player?.cancelBowDraw?.();
    this.activeModal = kind;
    this.openContainerKey = containerKey;
    this.game.releasePointerLock();
    this.elModalBg.classList.remove('hidden');
    this.syncTouchControlsVisibility();
    this.renderModal();
  }

  openBrewingModal(atStation = false) {
    if (this.game.onTitleScreen) return;
    this.brewingAtStation = Boolean(atStation);
    this.openModal('brewing');
  }

  openEnchantModal(atTable = true) {
    if (this.game.onTitleScreen) return;
    this.enchantAtTable = Boolean(atTable);
    this.openModal('enchant');
  }

  openTradeModal(villager) {
    if (this.game.onTitleScreen) return;
    this.tradeVillager = villager || { name: 'Village Merchant', role: 'Farmer' };
    this.tradeShowAll = false;
    this.openModal('trade');
  }

  closeModal() {
    if (!this.activeModal) return;
    // Return any items left on crafting grid or cursor back to inventory (preserving durability & enchants!)
    if (this.cursorItem) {
      this.game.inventory.addStack(this.cursorItem);
      this.cursorItem = null;
      this._updateCursorItemVisual();
    }
    for (let i = 0; i < 9; i++) {
      if (this.craftGrid[i]) {
        this.game.inventory.addStack(this.craftGrid[i]);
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
    } else if (this.activeModal === 'brewing') {
      this._renderBrewingModal();
    } else if (this.activeModal === 'enchant') {
      this._renderEnchantModal();
    } else if (this.activeModal === 'trade') {
      this._renderTradeModal();
    } else if (this.activeModal === 'map') {
      this._renderMapModal();
    } else if (this.activeModal === 'share') {
      this._renderShareModal();
    } else if (this.activeModal === 'pause') {
      this._renderPauseModal();
    } else if (this.activeModal === 'dev') {
      this._renderDevModal();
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
      const canStack = maxS > 1 && !isItemEnchanted(slot) && !isItemEnchanted(this.cursorItem);
      if (!slot) {
        if (isRightClick && this.cursorItem.count > 1) {
          containerArr[idx] = { ...this.cursorItem, count: 1 };
          this.cursorItem.count--;
        } else {
          containerArr[idx] = this.cursorItem;
          this.cursorItem = null;
        }
      } else if (slot.id === this.cursorItem.id && canStack && slot.count < maxS) {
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

  // Helper to render filtered Workbench / Crafting recipe list (supports Search + Craftable Only!)
  _buildRecipeListHtml(is3x3) {
    const inv = this.game.inventory;
    const q = (this.recipeSearch || '').trim().toLowerCase();
    const list = RECIPES.filter((r) => {
      if (this.recipeCategory !== 'all' && r.category !== this.recipeCategory) return false;
      const can = inv.canCraftRecipe(r, is3x3);
      if (this.recipeCraftableOnly && !can) return false;
      if (q) {
        const outName = (getDef(r.out.id)?.name || '').toLowerCase();
        const ingNames = getRecipeIngredients(r).map((x) => getIngredientLabel(x.id).toLowerCase()).join(' ');
        if (!r.name.toLowerCase().includes(q) && !outName.includes(q) && !ingNames.includes(q)) return false;
      }
      return true;
    });
    list.sort((a, b) => (inv.canCraftRecipe(b, is3x3) ? 1 : 0) - (inv.canCraftRecipe(a, is3x3) ? 1 : 0));
    if (list.length === 0) {
      return `<div class="recipe-list"><div style="padding:18px;text-align:center;font-size:12px;color:rgba(210,220,235,0.62);">No matching recipes${this.recipeCraftableOnly ? ' (disable Craftable Only to see all)' : ''}.</div></div>`;
    }
    return `<div class="recipe-list">` + list.map((r) => {
      const can = inv.canCraftRecipe(r, is3x3);
      const needBench = r.gridSize > 2 && !is3x3;
      const ings = getRecipeIngredients(r).map((x) => `${x.count}× ${getIngredientLabel(x.id)}`).join(', ');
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

  // ---- 1. INVENTORY, ARMOR, OFF-HAND SHIELD & CRAFTING MODAL ----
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

    const armorLabels = { helmet: 'HELM', chestplate: 'CHEST', leggings: 'LEGS', boots: 'BOOTS' };
    const armorSlotsHtml = ARMOR_SLOT_NAMES.map((slotName) => {
      const piece = inv.armor[slotName];
      let slotTitle = `Equip ${slotName}`;
      if (piece) {
        const pMax = getEffectiveMaxDurability(getDef(piece.id));
        const pCur = pMax > 0 ? Math.max(0, Math.min(pMax, piece.durability ?? pMax)) : null;
        const pDur = pCur != null ? ` [${pCur}/${pMax}]` : '';
        slotTitle = `${formatItemDisplayName(piece)}${pDur} (Click to unequip)`.replace(/"/g, '&quot;');
      }
      return this._slotHTML(piece, 'armor-slot', `data-armor="${slotName}" title="${slotTitle}"`, piece ? '' : armorLabels[slotName]);
    }).join('');
    let offTitle = 'Dedicated Left-Hand Slot — Holds Shield or ANY item!';
    if (inv.offhand) {
      const oMax = getEffectiveMaxDurability(getDef(inv.offhand.id));
      const oCur = oMax > 0 ? Math.max(0, Math.min(oMax, inv.offhand.durability ?? oMax)) : null;
      const oDur = oCur != null ? ` [${oCur}/${oMax}]` : '';
      offTitle = `${formatItemDisplayName(inv.offhand)}${oDur} (Left Hand · Click to swap/unequip)`.replace(/"/g, '&quot;');
    }
    const offhandSlotHtml = this._slotHTML(
      inv.offhand,
      'armor-slot offhand-slot',
      `data-offhand="1" title="${offTitle}"`,
      inv.offhand ? 'L' : 'L-HAND'
    );
    const armorPts = inv.getArmorPoints();
    const maxArmor = BALANCE_CONFIG.armorMaxPoints || MAX_ARMOR_POINTS;
    const mitPreview = this.game.player.computeDamageMitigation(10, 'mob', 6);
    const drPct = Math.round(mitPreview.totalDR * 100);
    const armorDur = armorPts > 0 ? `${Math.round(inv.getArmorDurabilityRatio() * 100)}% Dur · ${drPct}% DR` : 'No Armor Worn';

    let invHtml = '';
    // Backpack (9..35) then Hotbar (0..8)
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    let rightHtml = '';
    if (showCatalog) {
      const hiddenBlocks = new Set([
        B.AIR, B.BEDROCK, B.FURNACE_LIT, B.DOOR_OPEN, B.DOOR_TOP_CLOSED, B.DOOR_TOP_OPEN,
        B.REDSTONE_LAMP_LIT, B.TORCH_N, B.TORCH_S, B.TORCH_E, B.TORCH_W,
        B.BED_HEAD, B.MELON_STEM, B.FIRE,
      ]);
      // STRICT EXCLUSIVITY: Enchanted Books are NEVER in catalog — ONLY from Mineshaft Library chests!
      const allDefs = [
        ...Object.values(BLOCKS).filter((b) => !hiddenBlocks.has(b.id)),
        ...Object.values(ITEMS).filter((it) => it.id !== ITEM.ENCHANTED_BOOK),
      ];
      rightHtml = `<div class="catalog-grid">` + allDefs.map((d) =>
        `<div class="slot" data-give="${d.id}" title="${d.name} (Click to add)"><img src="${this.game.atlas.getIconDataURL(d.id)}" /></div>`
      ).join('') + `</div>`;
    } else {
      const safeSearch = (this.recipeSearch || '').replace(/"/g, '&quot;');
      rightHtml = `
        <div class="recipe-filter-bar">
          <input id="recipe-search-input" class="text-input recipe-search-input" type="search" placeholder="Search recipes or ingredients..." value="${safeSearch}" />
          <label class="craftable-toggle" title="Show only recipes you can craft right now">
            <input type="checkbox" id="chk-craftable-only" ${this.recipeCraftableOnly ? 'checked' : ''} />
            <span>Craftable Only</span>
          </label>
        </div>
        <div id="recipe-list-host">${this._buildRecipeListHtml(is3x3)}</div>`;
    }

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${is3x3 ? '3×3 Workbench, Armor & Inventory' : 'Inventory, Armor & Crafting'}</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="btn-open-enchant-codex" style="border-color:rgba(192,132,252,0.55);color:#e9d5ff;">13 Enchants</button>
          <button class="btn-secondary" id="btn-open-potions" style="border-color:rgba(176,118,255,0.55);color:#dfc4ff;">Potion Book (B)</button>
          <button class="modal-close" id="btn-close-modal">Close (E / Esc)</button>
        </div>
      </div>
      <div class="craft-layout">
        <div class="craft-left">
          <div class="armor-equip-bar">
            <div class="armor-slots-row">
              ${armorSlotsHtml}
              <span style="width:1px;height:32px;background:rgba(255,255,255,0.14);margin:0 2px;"></span>
              ${offhandSlotHtml}
            </div>
            <div class="armor-summary">
              <strong>Armor: ${armorPts} / ${maxArmor}</strong>
              <span>${armorDur}</span>
              <span style="font-size:10px;opacity:0.75;">RMB Armor or Shield to equip</span>
            </div>
          </div>
          <div class="craft-station">
            <div class="craft-grid ${is3x3 ? 'g3' : 'g2'}">${gridHtml}</div>
            <div class="craft-arrow">→</div>
            ${this._slotHTML(matched ? matched.out : null, matched ? 'selected' : '', 'data-craft-out="1"')}
          </div>
          <div class="field-label" style="margin:0;">Backpack & Hotbar (LMB Move · RMB Split / Equip Armor or Off-Hand Shield)</div>
          <div class="inv-grid">${invHtml}</div>
        </div>
        <div class="craft-right">
          <div class="recipe-tabs">
            ${['all', 'tools', 'armor', 'alchemy', 'food', 'essentials', 'building', 'lighting'].map((c) =>
              `<button class="tab-btn ${this.recipeCategory === c ? 'active' : ''}" data-cat="${c}">${c}</button>`
            ).join('')}
            ${this.game.player.creative ? `<button class="tab-btn ${showCatalog ? 'active' : ''}" data-cat="creative">All Blocks</button>` : ''}
          </div>
          ${rightHtml}
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    this.elModal.querySelector('#btn-open-potions').addEventListener('click', () => this.openBrewingModal(false));
    this.elModal.querySelector('#btn-open-enchant-codex').addEventListener('click', () => this.openEnchantModal(false));

    // Dedicated Off-Hand slot click: equip/swap cursor item or unequip to backpack
    const offEl = this.elModal.querySelector('[data-offhand]');
    if (offEl) {
      offEl.addEventListener('click', () => {
        if (this.cursorItem) {
          const prev = inv.offhand;
          inv.offhand = this.cursorItem;
          this.cursorItem = prev || null;
          this.game.audio.playCraft();
          this._updateCursorItemVisual();
          this.refreshHotbar();
          this.renderModal();
        } else if (inv.offhand) {
          if (inv.unequipOffhand()) {
            this.game.audio.playCraft();
            this.refreshHotbar();
            this.renderModal();
          } else {
            this.showToast('Inventory full — free a slot to unequip Off-Hand');
          }
        }
      });
    }

    // Equipped armor slot click: equip/swap if holding matching armor, else unequip to backpack
    this.elModal.querySelectorAll('[data-armor]').forEach((el) => {
      const slotName = el.dataset.armor;
      el.addEventListener('click', () => {
        if (this.cursorItem) {
          const def = ITEMS[this.cursorItem.id];
          if (def && def.armorSlot === slotName) {
            const prev = inv.armor[slotName];
            inv.armor[slotName] = this.cursorItem;
            this.cursorItem = prev || null;
            this.game.audio.playCraft();
            this._updateCursorItemVisual();
            this.refreshHotbar();
            this.renderModal();
          } else {
            this.showToast(`Only ${slotName} armor fits in this slot!`);
          }
        } else if (inv.armor[slotName]) {
          if (inv.unequipArmor(slotName)) {
            this.game.audio.playCraft();
            this.refreshHotbar();
            this.renderModal();
          } else {
            this.showToast('Inventory full — free a slot to unequip armor');
          }
        }
      });
    });

    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', (e) => {
        // Shift-click on armor or any shield equips it directly!
        if (e.shiftKey && !this.cursorItem && inv.slots[idx]) {
          const id = inv.slots[idx].id;
          if (ITEMS[id]?.armorSlot && inv.equipArmorFromSlot(idx)) {
            this.game.audio.playCraft();
            this.refreshHotbar();
            this.renderModal();
            return;
          }
          if (isShieldItem(id) && inv.equipOffhandFromSlot(idx)) {
            this.game.audio.playCraft();
            this.showToast(`Equipped ${ITEMS[id].name} in Dedicated Off-Hand Slot!`);
            this.refreshHotbar();
            this.renderModal();
            return;
          }
        }
        this._handleSlotClick(inv.slots, idx, false);
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        // Right-clicking armor or any Shield when cursor is empty equips it straight onto your character!
        if (!this.cursorItem && inv.slots[idx]) {
          const id = inv.slots[idx].id;
          if (ITEMS[id]?.armorSlot) {
            const name = ITEMS[id].name;
            if (inv.equipArmorFromSlot(idx)) {
              this.game.audio.playCraft();
              this.showToast(`Equipped ${name} (Armor: ${inv.getArmorPoints()}/${maxArmor})`);
              this.refreshHotbar();
              this.renderModal();
              return;
            }
          }
          if (isShieldItem(id) && inv.equipOffhandFromSlot(idx)) {
            this.game.audio.playCraft();
            this.showToast(`Equipped ${ITEMS[id].name} in Off-Hand Slot! Hold RMB or C to block.`);
            this.refreshHotbar();
            this.renderModal();
            return;
          }
        }
        this._handleSlotClick(inv.slots, idx, true);
      });
    });

    this.elModal.querySelectorAll('[data-craft]').forEach((el) => {
      const idx = parseInt(el.dataset.craft, 10);
      el.addEventListener('click', () => this._handleSlotClick(this.craftGrid, idx, false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(this.craftGrid, idx, true); });
    });

    const outEl = this.elModal.querySelector('[data-craft-out]');
    if (outEl && matched) {
      outEl.addEventListener('click', () => {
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

    const bindQuickCraft = () => {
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
    };
    bindQuickCraft();

    // Live Search & "Craftable Only" filter without stealing input focus!
    const searchInp = this.elModal.querySelector('#recipe-search-input');
    const craftOnlyChk = this.elModal.querySelector('#chk-craftable-only');
    const listHost = this.elModal.querySelector('#recipe-list-host');
    const refreshFilteredList = () => {
      if (!listHost) return;
      listHost.innerHTML = this._buildRecipeListHtml(is3x3);
      bindQuickCraft();
    };
    if (searchInp) {
      searchInp.addEventListener('keydown', (e) => e.stopPropagation());
      searchInp.addEventListener('input', (e) => {
        this.recipeSearch = e.target.value;
        refreshFilteredList();
      });
    }
    if (craftOnlyChk) {
      craftOnlyChk.addEventListener('change', (e) => {
        this.recipeCraftableOnly = e.target.checked;
        refreshFilteredList();
      });
    }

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
          <span class="field-label" style="margin:0;">Raw Ore / Potato / Sand / Cobble</span>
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
        if (slots[i] && inv.addStack(slots[i])) slots[i] = null;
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

  // ---- 3B. WITCHWOOD ALCHEMY BREWING & POTION RECIPE BOOK MODAL ----
  _isNearBrewingStation() {
    const p = this.game.player;
    const w = this.game.world;
    const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
    for (let dy = -2; dy <= 3; dy++) {
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -5; dx <= 5; dx++) {
          const b = w.getBlock(px + dx, py + dy, pz + dz);
          if (b === B.BREWING_STAND || b === B.CAULDRON) return true;
        }
      }
    }
    return false;
  }

  _renderBrewingModal() {
    const inv = this.game.inventory;
    const p = this.game.player;
    const atStation = this.brewingAtStation || p.creative || this._isNearBrewingStation();

    // Collect potions already in player's inventory for quick 1-click drinking
    const ownedPotions = [];
    for (let i = 0; i < inv.slots.length; i++) {
      const st = inv.slots[i];
      if (st && ITEMS[st.id]?.potionEffect) {
        ownedPotions.push({ slotIdx: i, item: st, def: ITEMS[st.id] });
      }
    }

    const cardsHtml = POTION_RECIPES.map((rec, idx) => {
      const hasAll = canBrewPotion(inv, rec);
      const canClick = atStation && hasAll;
      const ingsHtml = rec.ingredients.map((ing) => {
        const have = inv.countOf(ing.id);
        const ok = have >= ing.count;
        const d = getDef(ing.id);
        return `
          <span class="ing-pill ${ok ? 'have' : ''}">
            <img src="${this.game.atlas.getIconDataURL(ing.id)}" />
            <span>${ok ? '✓' : '✗'} ${have}/${ing.count} ${d?.name || ''}</span>
          </span>`;
      }).join('');
      const btnLabel = !atStation ? 'Need Stand' : (hasAll ? 'Brew' : 'Gather');
      return `
        <div class="potion-card ${canClick ? 'brewable' : ''}" style="border-left: 3px solid ${rec.color};">
          <div class="potion-head">
            <div class="potion-title-wrap">
              <img src="${this.game.atlas.getIconDataURL(rec.id)}" />
              <div>
                <div class="recipe-name">${rec.name}</div>
                <span class="potion-dur-tag">${rec.duration}</span>
              </div>
            </div>
            <button class="craft-btn" data-brew="${idx}" ${canClick ? '' : 'disabled'}>${btnLabel}</button>
          </div>
          <div class="potion-desc">${rec.desc}</div>
          <div class="ing-row">${ingsHtml}</div>
          <div class="potion-hint">${rec.gatherHint}</div>
        </div>`;
    }).join('');

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${atStation ? 'Witchwood Brewing Stand & Recipe Book' : 'Witchwood Potion Recipe Book'}</h2>
        <button class="modal-close" id="btn-close-modal">Close (B / Esc)</button>
      </div>

      <div class="alchemy-banner ${atStation ? 'station-ready' : ''}">
        <div>
          <strong>${atStation ? 'Brewing Station Active' : 'Field Grimoire Mode'}</strong> ·
          ${atStation
            ? 'Gather the required Witchwood & biome reagents below and click Brew to distill elixirs.'
            : 'Visit a Witchwood Hut, Village Apothecary, or place a crafted Brewing Stand / Cauldron to brew these recipes.'}
        </div>
        ${!atStation ? `<button class="btn-secondary" id="btn-find-witch" style="white-space:nowrap;border-color:rgba(192,132,252,0.55);color:#e9d5ff;">Open Atlas</button>` : ''}
      </div>

      ${ownedPotions.length > 0 ? `
        <div class="owned-potions-strip">
          <span style="font-weight:700;color:#e8d6ff;">Ready to Drink:</span>
          ${ownedPotions.map((op) => `
            <button class="btn-secondary" data-drink-slot="${op.slotIdx}" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-color:${op.def.color};">
              <img src="${this.game.atlas.getIconDataURL(op.item.id)}" style="width:18px;height:18px;image-rendering:pixelated;" />
              <span>Drink ${op.def.name}${op.item.count > 1 ? ` (×${op.item.count})` : ''}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}

      <div class="potion-grid">${cardsHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    const findBtn = this.elModal.querySelector('#btn-find-witch');
    if (findBtn) findBtn.addEventListener('click', () => this.openModal('map'));

    this.elModal.querySelectorAll('[data-brew]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = POTION_RECIPES[parseInt(btn.dataset.brew, 10)];
        if (rec && atStation && brewPotion(inv, rec)) {
          this.game.audio.playDiscovery();
          this.showToast(`Brewed ${rec.name}! Right-click to drink.`);
          this.refreshHotbar();
          this.renderModal();
        }
      });
    });

    this.elModal.querySelectorAll('[data-drink-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.drinkSlot, 10);
        const st = inv.slots[idx];
        const def = st ? ITEMS[st.id] : null;
        if (st && def?.potionEffect && p.applyPotionEffect(def, (m) => this.showToast(m))) {
          if (!p.creative) {
            st.count--;
            if (st.count <= 0) inv.slots[idx] = null;
            inv.add(ITEM.GLASS_BOTTLE, 1);
          }
          this.game.audio.playEat();
          this.refreshHotbar();
          this.renderModal();
        }
      });
    });
  }

  // ---- 3B-2. ARCANE ENCHANTING TABLE & 13 MINESHAFT LIBRARY ENCHANTMENT BOOKS ----
  _isNearEnchantTable() {
    const p = this.game.player;
    const w = this.game.world;
    const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
    for (let dy = -2; dy <= 3; dy++) {
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -5; dx <= 5; dx++) {
          if (w.getBlock(px + dx, py + dy, pz + dz) === B.ENCHANT_TABLE) return true;
        }
      }
    }
    return false;
  }

  _renderEnchantModal() {
    const inv = this.game.inventory;
    const p = this.game.player;
    const atTable = this.enchantAtTable || this._isNearEnchantTable();

    // Gather all enchantable gear across Hotbar, Off-Hand, Worn Armor, and Backpack
    const gearItems = [];
    const pushGear = (loc, tag, stack) => {
      if (!stack || !getItemEquipKind(stack.id)) return;
      gearItems.push({ loc, key: `${loc.area}:${loc.idx ?? loc.key ?? 0}`, tag, stack });
    };
    if (inv.offhand) pushGear({ area: 'offhand' }, 'Off-Hand', inv.offhand);
    for (const k of ARMOR_SLOT_NAMES) {
      if (inv.armor[k]) pushGear({ area: 'armor', key: k }, `Worn ${k}`, inv.armor[k]);
    }
    for (let i = 0; i < 36; i++) {
      if (inv.slots[i]) pushGear({ area: 'slot', idx: i }, i < 9 ? `Hotbar ${i + 1}` : 'Backpack', inv.slots[i]);
    }

    // Gather all Mineshaft Library Enchanted Books in inventory
    const bookItems = [];
    for (let i = 0; i < 36; i++) {
      const st = inv.slots[i];
      if (st && st.id === ITEM.ENCHANTED_BOOK && st.enchants && Object.keys(st.enchants).length > 0) {
        const [enchId, lvl] = Object.entries(st.enchants)[0];
        bookItems.push({ slotIdx: i, stack: st, enchId, lvl, def: ENCHANTS[enchId] });
      }
    }

    // Validate current selection or auto-select first available
    let selGear = gearItems.find((g) => this.enchantTargetLoc && g.key === `${this.enchantTargetLoc.area}:${this.enchantTargetLoc.idx ?? this.enchantTargetLoc.key ?? 0}`);
    if (!selGear) {
      selGear = gearItems[0] || null;
      this.enchantTargetLoc = selGear ? selGear.loc : null;
    }
    let selBook = bookItems.find((b) => b.slotIdx === this.enchantBookSlot);
    if (!selBook) {
      selBook = bookItems[0] || null;
      this.enchantBookSlot = selBook ? selBook.slotIdx : null;
    }

    // Compute live compatibility, conflicts & XP cost
    let previewText = 'Select an equipment piece and a Mineshaft Library Enchanted Book to enchant.';
    let canInfuse = false;
    let costBadge = '';
    if (selGear && selBook) {
      const check = canApplyEnchantToItem(selGear.stack, selBook.enchId, selBook.lvl);
      if (!atTable) {
        previewText = 'Right-click a placed Enchanting Table in the world to apply Enchanted Books!';
      } else if (!check.ok) {
        previewText = check.reason;
      } else if (!p.creative && p.xpLevel < check.xpCost) {
        previewText = `Infuses ${formatEnchantLabel(selBook.enchId, check.nextLvl)} · Needs XP Level ${check.xpCost} (You are Lv ${p.xpLevel}).`;
        costBadge = `Cost: ${check.xpCost} LV`;
      } else {
        canInfuse = true;
        previewText = `Infuse ${formatItemDisplayName(selGear.stack)} with ${formatEnchantLabel(selBook.enchId, check.nextLvl)}!`;
        costBadge = p.creative ? 'Creative (0 LV)' : `Cost: ${check.xpCost} LV`;
      }
    }

    const gearListHtml = gearItems.length === 0
      ? `<div style="font-size:12px;color:rgba(210,220,234,0.62);padding:10px;">Craft Tools, Swords, Bows, Crossbows, Shields, or Armor to enchant them here.</div>`
      : gearItems.map((g, idx) => {
          const isSel = selGear && g.key === selGear.key;
          const curEnch = isItemEnchanted(g.stack)
            ? Object.entries(g.stack.enchants).map(([k, v]) => formatEnchantLabel(k, v)).join(', ')
            : 'Not enchanted yet';
          return `
            <button class="enchant-pick ${isSel ? 'active' : ''}" data-ench-gear="${idx}">
              <img src="${this.game.atlas.getIconDataURL(g.stack.id)}" />
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:12.5px;">${formatItemDisplayName(g.stack)} <span style="opacity:0.55;font-size:10.5px;">(${g.tag})</span></div>
                <div class="enchant-pick-meta">${curEnch}</div>
              </div>
            </button>`;
        }).join('');

    const bookListHtml = bookItems.length === 0
      ? `<div style="font-size:12px;color:rgba(218,224,238,0.72);padding:10px;line-height:1.45;">
          <strong>No Library Enchanted Books in inventory.</strong><br/>
          All 13 Enchanted Books drop <em>exclusively</em> from treasure chests inside cobwebbed <b>Mineshaft Libraries</b>.
          <div style="margin-top:8px;"><button class="btn-secondary" id="btn-find-library-mine" style="border-color:rgba(56,189,248,0.55);color:#bae6fd;">Open Atlas → Nearest Mine</button></div>
        </div>`
      : bookItems.map((b) => {
          const isSel = selBook && b.slotIdx === selBook.slotIdx;
          const lbl = formatEnchantLabel(b.enchId, b.lvl);
          return `
            <button class="enchant-pick ${isSel ? 'active' : ''}" data-ench-book="${b.slotIdx}">
              <img src="${this.game.atlas.getIconDataURL(ITEM.ENCHANTED_BOOK)}" />
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:12.5px;color:#e9d5ff;">${lbl}</div>
                <div class="enchant-pick-meta" style="color:rgba(210,224,242,0.72);">${b.def?.desc || ''}</div>
              </div>
            </button>`;
        }).join('');

    const codexHtml = ENCHANT_LIST.map((e, idx) => {
      const conf = e.conflicts.length ? ` · ⚠ No ${e.conflicts.map((cid) => ENCHANTS[cid].name).join('/')}` : '';
      return `
        <div class="codex-card">
          <div><strong>${idx + 1}. ${e.name}</strong> <span style="color:#a7f96e;font-family:monospace;">Max ${e.maxLevel}</span></div>
          <div style="color:rgba(226,234,246,0.82);margin-top:2px;">${e.desc}</div>
          <div class="codex-meta">Fits: ${e.appliesTo.join(', ')}${conf}</div>
        </div>`;
    }).join('');

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${atTable ? 'Arcane Enchanting Table' : 'Enchanting Codex (13 Library Books)'}</h2>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="xp-lvl-pill" style="font-size:12px;">XP LV ${p.xpLevel} / ${MAX_XP_LEVEL}</span>
          <button class="modal-close" id="btn-close-modal">Close (Esc)</button>
        </div>
      </div>

      <div class="alchemy-banner ${atTable ? 'station-ready' : ''}">
        <div>
          <strong>${atTable ? 'Enchanting Table Active' : 'Mineshaft Library Codex'}</strong> ·
          All 13 Enchanted Books are found <strong>exclusively</strong> inside cobwebbed <strong>Mineshaft Library</strong> chests (never crafted or rolled freely). Earn XP from defeated monsters, mined ores, or thrown Bottles o' Enchanting!
        </div>
      </div>

      <div class="enchant-layout">
        <div class="enchant-col">
          <div class="field-label" style="margin:0;">1. Select Equipment (${gearItems.length})</div>
          <div class="enchant-list">${gearListHtml}</div>
        </div>
        <div class="enchant-col">
          <div class="field-label" style="margin:0;">2. Select Mineshaft Library Book (${bookItems.length})</div>
          <div class="enchant-list">${bookListHtml}</div>
        </div>
      </div>

      <div class="enchant-preview ${canInfuse ? 'ready' : ''}">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:700;color:${canInfuse ? '#bbf7d0' : '#f1e4ff'};">${previewText}</div>
          ${costBadge ? `<div style="font-size:11px;color:#a7f96e;margin-top:2px;font-family:monospace;">${costBadge} · Enchanted items gain a flowing complementary arcane glint!</div>` : ''}
        </div>
        <button class="craft-btn" id="btn-apply-enchant" ${canInfuse ? '' : 'disabled'} style="padding:10px 18px;font-size:12px;">Enchant</button>
      </div>

      <div>
        <div class="field-label" style="margin:0 0 6px 0;">All 13 Essential Mineshaft Library Enchantments</div>
        <div class="codex-grid">${codexHtml}</div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    const findMineBtn = this.elModal.querySelector('#btn-find-library-mine');
    if (findMineBtn) findMineBtn.addEventListener('click', () => this.openModal('map'));

    this.elModal.querySelectorAll('[data-ench-gear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = gearItems[parseInt(btn.dataset.enchGear, 10)];
        if (g) {
          this.enchantTargetLoc = g.loc;
          this.renderModal();
        }
      });
    });

    this.elModal.querySelectorAll('[data-ench-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.enchantBookSlot = parseInt(btn.dataset.enchBook, 10);
        this.renderModal();
      });
    });

    const applyBtn = this.elModal.querySelector('#btn-apply-enchant');
    if (applyBtn && canInfuse) {
      applyBtn.addEventListener('click', () => {
        const res = inv.enchantItemWithBook(this.enchantTargetLoc, this.enchantBookSlot, p);
        if (res.ok) {
          this.game.audio.playDiscovery();
          this.showToast(`Enchanted with ${res.label}! (-${p.creative ? 0 : res.xpCost} XP LV)`);
          this.refreshHotbar();
          this.renderModal();
        } else {
          this.showToast(res.reason || 'Cannot apply enchantment');
        }
      });
    }
  }

  // ---- 3C. VILLAGER NPC TRADING MODAL ----
  _renderTradeModal() {
    const inv = this.game.inventory;
    const v = this.tradeVillager || { name: 'Village Merchant', role: 'Farmer' };
    const role = v.role || 'Farmer';
    const emeralds = inv.countOf(ITEM.EMERALD);

    const visibleTrades = this.tradeShowAll
      ? VILLAGER_TRADES
      : VILLAGER_TRADES.filter((t) => t.role === role);

    const rowsHtml = visibleTrades.map((t) => {
      const idx = VILLAGER_TRADES.indexOf(t);
      const costDef = getDef(t.cost.id);
      const outDef = getDef(t.out.id);
      const have = inv.countOf(t.cost.id);
      const can = have >= t.cost.count;
      return `
        <div class="trade-row ${can ? 'affordable' : ''}">
          <div class="trade-pair">
            <span class="trade-role-tag">${t.role}</span>
            <span class="trade-item">
              <img src="${this.game.atlas.getIconDataURL(t.cost.id)}" />
              <span>${t.cost.count}× ${costDef?.name}</span>
              <span style="font-size:11px;font-weight:600;color:${can ? '#8ff0b3' : '#ff9990'};">(You: ${have})</span>
            </span>
            <span class="craft-arrow" style="font-size:16px;">→</span>
            <span class="trade-item">
              <img src="${this.game.atlas.getIconDataURL(t.out.id)}" />
              <span>${t.out.count}× ${outDef?.name}</span>
            </span>
          </div>
          <button class="craft-btn" data-trade="${idx}" ${can ? '' : 'disabled'}>Trade</button>
        </div>`;
    }).join('');

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${v.name} · Village Trading</h2>
        <button class="modal-close" id="btn-close-modal">Close</button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div class="recipe-tabs">
          <button class="tab-btn ${!this.tradeShowAll ? 'active' : ''}" id="tab-role-trades">${role} Offers</button>
          <button class="tab-btn ${this.tradeShowAll ? 'active' : ''}" id="tab-all-trades">All Village Merchants</button>
        </div>
        <div class="hud-pill glass" style="padding:5px 11px;">
          <img src="${this.game.atlas.getIconDataURL(ITEM.EMERALD)}" style="width:18px;height:18px;image-rendering:pixelated;" />
          <span>Emeralds: ${emeralds}</span>
        </div>
      </div>
      <div class="trade-list">${rowsHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    this.elModal.querySelector('#tab-role-trades').addEventListener('click', () => { this.tradeShowAll = false; this.renderModal(); });
    this.elModal.querySelector('#tab-all-trades').addEventListener('click', () => { this.tradeShowAll = true; this.renderModal(); });

    this.elModal.querySelectorAll('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = VILLAGER_TRADES[parseInt(btn.dataset.trade, 10)];
        if (!t || inv.countOf(t.cost.id) < t.cost.count) return;
        if (inv.add(t.out.id, t.out.count)) {
          inv.remove(t.cost.id, t.cost.count);
          this.game.audio.playCraft();
          this.showToast(`Traded for ${t.out.count}× ${getDef(t.out.id)?.name}!`);
          this.refreshHotbar();
          this.renderModal();
        } else {
          this.showToast('Inventory full — clear a slot first');
        }
      });
    });
  }

  // Shared safe travel helpers (pre-generates destination chunks & lands safely on ground!)
  _safeTravelTo(tx, tz, label, yawOverride = null) {
    const p = this.game.player;
    const world = this.game.world;
    const tcx = Math.floor(tx / 16), tcz = Math.floor(tz / 16);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) world.generateChunk(tcx + dx, tcz + dz);
    }
    let topY = SEA_LEVEL + 4;
    for (let y = 90; y >= 2; y--) {
      const b = world.getBlock(tx, y, tz);
      if (b !== B.AIR && b !== B.TALL_GRASS && b !== B.FLOWER_RED && b !== B.FLOWER_YELLOW && b !== B.FLOWER_BLUE && b !== B.PINK_PETALS && b !== B.BAMBOO && b !== B.VINE) {
        topY = y + 2;
        break;
      }
    }
    p.teleportTo(tx, topY, tz);
    if (yawOverride != null) p.yaw = yawOverride;
    p.pitch = -0.05;
    this.closeModal();
    this.showToast(label);
  }

  _travelToStruct(s) {
    if (!s) return false;
    const p = this.game.player;
    const world = this.game.world;
    if (s.type === STRUCT_TYPE.DUNGEON) {
      const tcx = Math.floor(s.x / 16), tcz = Math.floor(s.z / 16);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) world.generateChunk(tcx + dx, tcz + dz);
      }
      p.teleportTo(s.x + 1, s.y + 1, s.z + 1);
      this.closeModal();
      this.showToast(`Arrived at ${s.type} (Y=${s.y})`);
      return true;
    }
    if (s.type === STRUCT_TYPE.MINESHAFT || s.type === STRUCT_TYPE.SURFACE_MINE) {
      const layout = world.structures._planMineshaftLayout(s);
      const par = layout.parlors?.[0] || { x: s.x, z: s.z, y: layout.upperY || 18 };
      const tcx = Math.floor(par.x / 16), tcz = Math.floor(par.z / 16);
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) world.generateChunk(tcx + dx, tcz + dz);
      }
      p.teleportTo(par.x, par.y + 0.1, par.z);
      this.closeModal();
      this.showToast(`Arrived at ${(s.mineSize || 'medium').toUpperCase()} ${s.type} (Y=${par.y})`);
      return true;
    }
    if (s.type === STRUCT_TYPE.RAVINE) {
      const rimOff = Math.ceil((s.maxHalfW || 4) + 3);
      const rx = Math.round(s.x + (s.px || 0) * rimOff);
      const rz = Math.round(s.z + (s.pz || 1) * rimOff);
      this._safeTravelTo(rx, rz, `Arrived at ${s.kind || 'surface'} Canyon Ravine`, Math.PI);
      return true;
    }
    const zOff = (s.type === STRUCT_TYPE.VILLAGE || s.type === STRUCT_TYPE.DESERT_VILLAGE) ? 14
      : s.type === STRUCT_TYPE.WITCH_HUT ? 7 : 10;
    this._safeTravelTo(s.x, s.z + zOff, `Arrived at ${s.type}`, Math.PI);
    return true;
  }

  // ---- 4. EXPANDED 2048×2048m EXPLORATION ATLAS & BIOME EXPEDITION MODAL ----
  _renderMapModal() {
    const p = this.game.player;
    const world = this.game.world;
    const span = this.atlasSpan || 2048;
    const regRad = Math.min(16, Math.ceil((span * 0.5) / 80) + 1);
    const allNearby = world.structures.getNearbyStructures(p.x, p.z, regRad)
      .map((s) => ({ ...s, dist: Math.round(Math.hypot(s.x - p.x, s.z - p.z)) }))
      .sort((a, b) => a.dist - b.dist);
    const nearby = allNearby.slice(0, 12);

    const dp = world.deathPoint && world.droppedItems.length > 0 ? world.deathPoint : null;
    const dpDist = dp ? Math.round(Math.hypot(dp.x - p.x, dp.z - p.z)) : 0;

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Expanded World Atlas (${span}×${span}m) & Fast Travel</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn-secondary" id="btn-atlas-zoom" style="font-size:11px;padding:6px 10px;">Span: ${span}m (Toggle)</button>
          <button class="modal-close" id="btn-close-modal">Close (M)</button>
        </div>
      </div>
      ${dp ? `
        <div class="death-recovery-banner">
          <span><strong>Dropped Death Loot:</strong> ${world.droppedItems.length} item stack(s) waiting at (${dp.x}, ${dp.y}, ${dp.z}) · ${dpDist}m away</span>
          <button class="craft-btn" id="btn-tp-death" style="background:#ff6b6b;color:#fff;">Locate Loot</button>
        </div>
      ` : ''}
      <div class="map-layout">
        <div>
          <canvas id="atlas-canvas" width="256" height="256" style="width:240px;height:240px;"></canvas>
          <div class="tele-sub" style="margin-top:8px;text-align:center;">
            ${span}×${span}m World Atlas · <span style="color:#4ade80">Village</span> · <span style="color:#38bdf8">Mine</span> · <span style="color:#f472b6">Shrine</span> · <span style="color:#fbbf24">Pyramid</span> · <span style="color:#2dd4bf">Ocean</span> · <span style="color:#ef4444">Outpost</span>
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;justify-content:center;">
            <button class="btn-secondary" id="btn-find-village" style="border-color:rgba(74,222,128,0.5);color:#9ef5bd;">Nearest Village</button>
            <button class="btn-secondary" id="btn-find-witchhut" style="border-color:rgba(192,132,252,0.5);color:#e9d5ff;">Nearest Witch Hut</button>
            <button class="btn-secondary" id="btn-find-mine" style="border-color:rgba(56,189,248,0.5);color:#bae6fd;">Nearest Mine</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <div class="field-label">Discoverable Villages, Mineshafts & Biome Landmarks (${allNearby.length} in range)</div>
            <div class="tp-list">
              ${nearby.map((s, i) => `
                <div class="tp-card">
                  <div>
                    <div class="recipe-name"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${STRUCT_META[s.type]?.color || '#ffd966'};margin-right:6px;"></span>${s.type}</div>
                    <div class="recipe-ings">${s.dist}m away · (${s.x}, ${s.y}, ${s.z})</div>
                  </div>
                  <button class="craft-btn" data-tp-struct="${i}">Travel</button>
                </div>
              `).join('')}
            </div>
          </div>
          <div>
            <div class="field-label">9-Biome Expeditions (Locate & Explore)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${BIOME_INFO.map((b) => `<button class="btn-secondary" data-tp-biome="${b.id}">${b.name}</button>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    this.elModal.querySelector('#btn-atlas-zoom').addEventListener('click', () => {
      this.atlasSpan = this.atlasSpan >= 2048 ? 1024 : 2048;
      this.renderModal();
    });

    // Draw fast high-contrast 2048x2048m 9-biome relief map on 256x256 canvas (2x2 pixel blocks = 16,384 fast samples!)
    const cv = document.getElementById('atlas-canvas');
    const ctx = cv.getContext('2d');
    const SIZE = 256;
    const STEP = 2;
    const img = ctx.createImageData(SIZE, SIZE);
    const scale = span / SIZE;
    const px0 = Math.floor(p.x - span * 0.5);
    const pz0 = Math.floor(p.z - span * 0.5);

    for (let py = 0; py < SIZE; py += STEP) {
      const wz = Math.floor(pz0 + (py + 1) * scale);
      for (let px = 0; px < SIZE; px += STEP) {
        const wx = Math.floor(px0 + (px + 1) * scale);
        const pt = world.sampler.sampleAtlasPoint(wx, wz);
        let r, g, b;
        if (pt.isOcean) {
          r = pt.info.waterColor[0] * 215;
          g = pt.info.waterColor[1] * 215;
          b = pt.info.waterColor[2] * 215;
        } else {
          const bid = pt.biomeId;
          if (bid === 2) { r = 226; g = 192; b = 122; }
          else if (bid === 1) { r = 216; g = 228; b = 244; }
          else if (bid === 6) { r = 74; g = 62; b = 66; }
          else if (bid === 3) { r = 232; g = 152; b = 188; }
          else if (bid === 7) { r = 64; g = 114; b = 82; }
          else if (bid === 8) { r = 204; g = 140; b = 72; }
          else if (bid === 5) { r = 56; g = 178; b = 166; }
          else {
            r = pt.info.grassColor[0] * 215;
            g = pt.info.grassColor[1] * 215;
            b = pt.info.grassColor[2] * 215;
          }
        }
        const cr = Math.min(255, r), cg = Math.min(255, g), cb = Math.min(255, b);
        for (let oy = 0; oy < STEP; oy++) {
          for (let ox = 0; ox < STEP; ox++) {
            const idx = ((py + oy) * SIZE + (px + ox)) * 4;
            img.data[idx] = cr;
            img.data[idx + 1] = cg;
            img.data[idx + 2] = cb;
            img.data[idx + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw color-coded discoverable landmark markers across entire 2048x2048m Atlas
    for (const s of allNearby) {
      const mx = (s.x - px0) / scale;
      const my = (s.z - pz0) / scale;
      if (mx >= 4 && mx <= SIZE - 4 && my >= 4 && my <= SIZE - 4) {
        const meta = STRUCT_META[s.type];
        ctx.fillStyle = meta?.color || '#ffd966';
        ctx.strokeStyle = '#0f1318';
        ctx.lineWidth = 1.2;
        const rad = meta?.category === 'village' ? 4.5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(mx, my - rad); ctx.lineTo(mx + rad, my); ctx.lineTo(mx, my + rad); ctx.lineTo(mx - rad, my);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    // Draw crimson Death Loot X marker
    if (dp) {
      const dx = Math.max(8, Math.min(SIZE - 8, (dp.x - px0) / scale));
      const dy = Math.max(8, Math.min(SIZE - 8, (dp.z - pz0) / scale));
      ctx.strokeStyle = '#ff4d4f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx - 5, dy - 5); ctx.lineTo(dx + 5, dy + 5);
      ctx.moveTo(dx + 5, dy - 5); ctx.lineTo(dx - 5, dy + 5);
      ctx.stroke();
    }

    // Player arrow at center
    ctx.save();
    ctx.translate(SIZE * 0.5, SIZE * 0.5);
    ctx.rotate(-p.yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c1016';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    const btnDeath = this.elModal.querySelector('#btn-tp-death');
    if (btnDeath && dp) {
      btnDeath.addEventListener('click', () => this._safeTravelTo(dp.x, dp.z + 2, `Returned to Death Loot (${dp.x}, ${dp.z})`, Math.PI));
    }

    this.elModal.querySelector('#btn-find-village').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.VILLAGE, STRUCT_TYPE.DESERT_VILLAGE], 18);
      if (!this._travelToStruct(s)) this.showToast('No Village found nearby — explore further!');
    });
    this.elModal.querySelector('#btn-find-witchhut').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.WITCH_HUT], 20);
      if (!this._travelToStruct(s)) {
        const loc = world.sampler.findBiomeNear(7, p.x, p.z, 4800);
        if (loc) this._safeTravelTo(loc.x, loc.z, 'Fast-traveled to Witchwood Mire');
        else this.showToast('No Witchwood Hut found nearby!');
      }
    });
    this.elModal.querySelector('#btn-find-mine').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.SURFACE_MINE, STRUCT_TYPE.MINESHAFT, STRUCT_TYPE.BADLANDS_MINE], 18);
      if (!this._travelToStruct(s)) this.showToast('No Mine found nearby!');
    });

    this.elModal.querySelectorAll('[data-tp-struct]').forEach((btn) => {
      btn.addEventListener('click', () => this._travelToStruct(nearby[parseInt(btn.dataset.tpStruct, 10)]));
    });

    this.elModal.querySelectorAll('[data-tp-biome]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = parseInt(btn.dataset.tpBiome, 10);
        const loc = world.sampler.findBiomeNear(bid, p.x, p.z, 4800);
        if (loc) {
          this._safeTravelTo(loc.x, loc.z, `Fast-traveled to ${BIOME_INFO[bid].name}`);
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
    const lastSaved = this.game.lastSaveTime
      ? `Last saved ${new Date(this.game.lastSaveTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
      : 'Auto-save active (IndexedDB + Local)';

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
          <div class="setting-row"><span>Camera Mode (V / F5)</span><button class="btn-secondary" id="btn-cam" style="padding:4px 10px;">${p.cameraMode === 2 ? '3rd Person (Front)' : (p.cameraMode === 1 || this.game.thirdPerson ? '3rd Person (Back)' : '1st Person')}</button></div>
        </div>
      </div>

      <div class="save-meta-badge">
        <span>World Save Engine · ${lastSaved} · ${this.game.world.modifications.size} block edits</span>
        <code>${this.game.seedStr}</code>
      </div>

      <div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;padding-top:2px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-secondary" id="btn-save" style="border-color:rgba(98,214,138,0.55);color:#9bf2bc;">Save World Now</button>
          <button class="btn-secondary" id="btn-offline-pause" style="border-color:rgba(132,198,255,0.55);color:#bfe6ff;">Download Offline App</button>
          <button class="btn-secondary" id="btn-open-share" style="border-color:rgba(232,184,92,0.55);color:#ffd98a;">Share World</button>
          ${(this.game.isMobile || this.game.touchControlsEnabled || window.innerWidth <= 960) ? `<button class="btn-secondary" id="btn-landscape-mode" style="border-color:rgba(109,226,245,0.55);color:#a8f1fc;">Landscape Mode</button>` : ''}
          ${!this.game.isStandaloneApp() ? `<button class="btn-secondary" id="btn-fullscreen-app" style="border-color:rgba(98,214,138,0.55);color:#9bf2bc;">${this.game.deferredInstallPrompt ? 'Install Fullscreen App' : (this.game.isFullscreenActive() ? 'Exit Fullscreen' : (this.game.isMobile ? 'Fullscreen' : 'Fullscreen (F11)'))}</button>` : ''}
          <button class="btn-secondary" id="btn-golden">Golden Sunset</button>
          <button class="btn-secondary" id="btn-noon">Crisp Noon</button>
          <button class="btn-secondary" id="btn-night">Starry Night</button>
        </div>
        <button class="btn-secondary" id="btn-title" style="color:#ff9b9b;border-color:rgba(242,100,87,0.35);">Save & Return to Title</button>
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
    this.elModal.querySelector('#btn-cam').addEventListener('click', () => {
      this.game.toggleThirdPerson();
      this.renderModal();
    });

    this.elModal.querySelector('#btn-save').addEventListener('click', async () => {
      await this.game.saveWorld(true);
      this.renderModal();
    });
    this.elModal.querySelector('#btn-offline-pause').addEventListener('click', () => {
      this.game.downloadOfflineApp();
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
    this.elModal.querySelector('#btn-title').addEventListener('click', async () => {
      await this.game.saveWorld(false);
      this.game.onTitleScreen = true;
      this.showTitle();
    });
  }

  // ---- 6. SHARE WORLD, BUILD EXPORT/IMPORT & OFFLINE APP DOWNLOAD MODAL ----
  _renderShareModal() {
    const shareLink = this.game.getShareLink();
    const shareCode = this.game.getShareCode();
    const modCount = this.game.world.modifications.size;

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Share World, Save & Offline App</h2>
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
          <span class="field-label" style="margin:0;">Export World Save & Complete Offline App</span>
          <div style="font-size:12px;color:rgba(218,226,236,0.72);line-height:1.45;">
            Export your saved world (${modCount} block edits, chests, armor & potions) as <code>.json</code>, or download the entire self-contained <code>.html</code> app to play 100% offline with no internet required.
          </div>
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <button class="btn-primary" id="btn-download-offline" style="width:auto;padding:10px 15px;font-size:12px;">Download Offline App (.html)</button>
            <button class="btn-secondary" id="btn-export-world">Export Save (.json)</button>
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
    this.elModal.querySelector('#btn-download-offline').addEventListener('click', () => {
      this.game.downloadOfflineApp();
    });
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

  // ---- 7. ISOLATED DEV TAB (Strictly self-contained; zero effect on normal HUD or gameplay when unused!) ----
  _renderDevModal() {
    const p = this.game.player;
    const inv = this.game.inventory;
    const world = this.game.world;
    const col = world.sampler.sampleColumn(Math.floor(p.x), Math.floor(p.z));
    const armorPts = inv.getArmorPoints();
    const maxArmor = BALANCE_CONFIG.armorMaxPoints || MAX_ARMOR_POINTS;
    const mit10 = p.computeDamageMitigation(10, 'mob', 8);

    const armorSets = [
      { key: 'leather', label: 'Leather (10)', ids: [ITEM.LEATHER_HELMET, ITEM.LEATHER_CHESTPLATE, ITEM.LEATHER_LEGGINGS, ITEM.LEATHER_BOOTS] },
      { key: 'gold',    label: 'Gold (15)',    ids: [ITEM.GOLD_HELMET, ITEM.GOLD_CHESTPLATE, ITEM.GOLD_LEGGINGS, ITEM.GOLD_BOOTS] },
      { key: 'iron',    label: 'Iron (20)',    ids: [ITEM.IRON_HELMET, ITEM.IRON_CHESTPLATE, ITEM.IRON_LEGGINGS, ITEM.IRON_BOOTS] },
      { key: 'diamond', label: 'Diamond (25)', ids: [ITEM.DIAMOND_HELMET, ITEM.DIAMOND_CHESTPLATE, ITEM.DIAMOND_LEGGINGS, ITEM.DIAMOND_BOOTS] },
      { key: 'emerald', label: 'Emerald (30)', ids: [ITEM.EMERALD_HELMET, ITEM.EMERALD_CHESTPLATE, ITEM.EMERALD_LEGGINGS, ITEM.EMERALD_BOOTS] },
      { key: 'emprot4', label: 'Emerald + Prot IV', ids: [ITEM.EMERALD_HELMET, ITEM.EMERALD_CHESTPLATE, ITEM.EMERALD_LEGGINGS, ITEM.EMERALD_BOOTS], ench: { protection: 4 } },
    ];

    const toolKits = [
      { key: 'wood',    label: 'Wood',    ids: [ITEM.WOOD_SWORD, ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SHIELD] },
      { key: 'stone',   label: 'Stone',   ids: [ITEM.STONE_SWORD, ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL] },
      { key: 'gold',    label: 'Gold',    ids: [ITEM.GOLD_SWORD, ITEM.GOLD_PICKAXE, ITEM.GOLD_AXE, ITEM.GOLD_SHOVEL] },
      { key: 'iron',    label: 'Iron',    ids: [ITEM.IRON_SWORD, ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.SHIELD] },
      { key: 'diamond', label: 'Diamond', ids: [ITEM.DIAMOND_SWORD, ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SHIELD] },
      { key: 'emerald', label: 'Emerald', ids: [ITEM.EMERALD_SWORD, ITEM.EMERALD_PICKAXE, ITEM.EMERALD_AXE, ITEM.EMERALD_SHOVEL, ITEM.EMERALD_SHIELD] },
    ];

    const landmarkPicks = [
      { label: 'Desert Pyramid', type: STRUCT_TYPE.PYRAMID },
      { label: 'Desert Well', type: STRUCT_TYPE.DESERT_WELL },
      { label: 'Pillager Outpost', type: STRUCT_TYPE.PILLAGER_OUTPOST },
      { label: 'Jungle Temple', type: STRUCT_TYPE.JUNGLE_TEMPLE },
      { label: 'Swamp Witch Hut', type: STRUCT_TYPE.WITCH_HUT },
      { label: 'Snowy Igloo', type: STRUCT_TYPE.IGLOO },
      { label: 'Badlands Mine', type: STRUCT_TYPE.BADLANDS_MINE },
      { label: 'Woodland Mansion', type: STRUCT_TYPE.WOODLAND_MANSION },
      { label: 'Trail Ruins', type: STRUCT_TYPE.TRAIL_RUINS },
      { label: 'Cherry Shrine', type: STRUCT_TYPE.PAGODA },
      { label: 'Ocean Monument', type: STRUCT_TYPE.OCEAN_MONUMENT },
      { label: 'Shipwreck', type: STRUCT_TYPE.SHIPWRECK },
      { label: 'Ocean Ruins', type: STRUCT_TYPE.SUNKEN_RUIN },
      { label: 'Ruined Portal', type: STRUCT_TYPE.RUINED_PORTAL },
      { label: 'Dungeon', type: STRUCT_TYPE.DUNGEON },
    ];

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>Dev Tab — Live Balance, Combat & World Inspector</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="dev-export-json" style="border-color:rgba(125,211,252,0.6);color:#bae6fd;">Export Config JSON</button>
          <button class="btn-secondary" id="dev-reset-cfg">Reset Defaults</button>
          <button class="modal-close" id="btn-close-modal">Close</button>
        </div>
      </div>

      <div class="dev-grid">
        <div class="dev-card full">
          <div class="field-label" style="margin:0;">Live Telemetry & Armor Mitigation Preview</div>
          <div class="dev-readout" id="dev-live-readout">
            <span>Biome: <b>${col.info.name}</b></span>
            <span>Pos: <b>${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)}</b></span>
            <span>Ground H: <b>${col.height}</b> (raw ${col.rawHeight?.toFixed(1) ?? col.height})</span>
            <span>HP: <b>${p.health.toFixed(1)}/${p.maxHealth}</b></span>
            <span>Armor: <b>${armorPts}/${maxArmor}</b> (Tough ${inv.getArmorToughness().toFixed(1)}, Prot ${inv.getProtectionEPF()})</span>
            <span>10-DMG Hit → <b>${mit10.finalDmg} HP</b> (${Math.round(mit10.totalDR * 100)}% DR)</span>
          </div>
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">BALANCE_CONFIG Sliders (Live)</div>
          <div class="setting-row"><span>Durability Mult</span><span id="dv-dur">${BALANCE_CONFIG.durabilityMultiplier.toFixed(2)}×</span></div>
          <input class="range-slider" id="dev-sl-dur" type="range" min="0.25" max="4.0" step="0.05" value="${BALANCE_CONFIG.durabilityMultiplier}" />

          <div class="setting-row"><span>Weapon Damage Mult</span><span id="dv-dmg">${BALANCE_CONFIG.weaponDamageMultiplier.toFixed(2)}×</span></div>
          <input class="range-slider" id="dev-sl-dmg" type="range" min="0.25" max="4.0" step="0.05" value="${BALANCE_CONFIG.weaponDamageMultiplier}" />

          <div class="setting-row"><span>Armor Scaling</span><span id="dv-arm">${BALANCE_CONFIG.armorMitigationScale.toFixed(2)}×</span></div>
          <input class="range-slider" id="dev-sl-arm" type="range" min="0.25" max="1.5" step="0.05" value="${BALANCE_CONFIG.armorMitigationScale}" />

          <div class="setting-row"><span>Cactus Damage</span><span id="dv-cac">${BALANCE_CONFIG.cactusDamage.toFixed(1)} HP</span></div>
          <input class="range-slider" id="dev-sl-cac" type="range" min="0.5" max="10.0" step="0.5" value="${BALANCE_CONFIG.cactusDamage}" />

          <div class="setting-row"><span>Hazard Damage Mult</span><span id="dv-haz">${BALANCE_CONFIG.hazardDamageMultiplier.toFixed(2)}×</span></div>
          <input class="range-slider" id="dev-sl-haz" type="range" min="0.25" max="3.0" step="0.05" value="${BALANCE_CONFIG.hazardDamageMultiplier}" />
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">Combat & Debug Toggles</div>
          <div class="setting-row"><span>Floating Damage Numbers (Raw vs Mitigated)</span><input type="checkbox" id="dev-chk-flt" ${BALANCE_CONFIG.showFloatingDamage ? 'checked' : ''} /></div>
          <div class="setting-row"><span>God Mode (Invulnerable)</span><input type="checkbox" id="dev-chk-god" ${BALANCE_CONFIG.godMode ? 'checked' : ''} /></div>
          <div class="setting-row"><span>Infinite Durability</span><input type="checkbox" id="dev-chk-inf" ${BALANCE_CONFIG.infiniteDurability ? 'checked' : ''} /></div>

          <div class="field-label" style="margin:6px 0 0;">Quick Equip Full Armor Set</div>
          <div class="dev-btn-row">
            ${armorSets.map((s) => `<button class="btn-secondary" data-dev-armor="${s.key}">${s.label}</button>`).join('')}
            <button class="btn-secondary" id="dev-clear-armor" style="color:#ff9b9b;">Clear Armor</button>
          </div>

          <div class="field-label" style="margin:6px 0 0;">Give Tier Weapons & Tools</div>
          <div class="dev-btn-row">
            ${toolKits.map((k) => `<button class="btn-secondary" data-dev-kit="${k.key}">${k.label}</button>`).join('')}
            <button class="btn-secondary" id="dev-give-bow">Bow + 32 Arrows</button>
          </div>
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">Spawn Test Mob (5m Ahead)</div>
          <div class="dev-btn-row">
            ${['zombie', 'skeleton', 'spider', 'creeper', 'witch', 'sheep', 'horse'].map((m) =>
              `<button class="btn-secondary" data-dev-mob="${m}">${m.charAt(0).toUpperCase() + m.slice(1)}</button>`
            ).join('')}
          </div>
          <div class="field-label" style="margin:6px 0 0;">Quick Test Actions</div>
          <div class="dev-btn-row">
            <button class="btn-secondary" id="dev-heal-full">Heal Full HP/Hunger</button>
            <button class="btn-secondary" id="dev-test-hit">Simulate 10-DMG Mob Hit</button>
            <button class="btn-secondary" id="dev-give-planks">Give All 7 Logs</button>
          </div>
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">Quick Landmark & World Teleports</div>
          <div class="dev-btn-row">
            <button class="btn-secondary" id="dev-tp-village" style="border-color:rgba(74,222,128,0.5);color:#9ef5bd;">Nearest Village</button>
            <button class="btn-secondary" id="dev-tp-mine" style="border-color:rgba(56,189,248,0.5);color:#bae6fd;">Nearest Mineshaft</button>
            <button class="btn-secondary" id="dev-tp-mine-small" style="border-color:rgba(56,189,248,0.45);color:#bae6fd;">Small Mineshaft</button>
            <button class="btn-secondary" id="dev-tp-mine-large" style="border-color:rgba(56,189,248,0.45);color:#bae6fd;">Large Complex</button>
            <button class="btn-secondary" id="dev-tp-mine-badlands" style="border-color:rgba(245,158,11,0.5);color:#fde68a;">Badlands Mine</button>
            <button class="btn-secondary" id="dev-tp-ravine" style="border-color:rgba(14,165,233,0.55);color:#7dd3fc;">Surface Ravine</button>
            <button class="btn-secondary" id="dev-tp-landmark" style="border-color:rgba(250,204,21,0.5);color:#fde68a;">Nearest Landmark</button>
          </div>
          <div class="dev-btn-row" style="margin-top:4px;">
            ${landmarkPicks.map((lm, idx) => `<button class="btn-secondary" data-dev-lm="${idx}">${lm.label}</button>`).join('')}
          </div>
        </div>

        <div class="dev-card full">
          <div class="field-label" style="margin:0;">Teleport to Any of the 9 Biomes</div>
          <div class="dev-btn-row">
            ${BIOME_INFO.map((b) => `<button class="btn-secondary" data-dev-biome="${b.id}">${b.name}</button>`).join('')}
          </div>
        </div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    const bindSlider = (id, labelId, key, fmt) => {
      const el = this.elModal.querySelector(`#${id}`);
      const lb = this.elModal.querySelector(`#${labelId}`);
      if (!el) return;
      el.addEventListener('input', (e) => {
        BALANCE_CONFIG[key] = parseFloat(e.target.value);
        if (lb) lb.textContent = fmt(BALANCE_CONFIG[key]);
        if (key === 'durabilityMultiplier') this.refreshHotbar();
        const rEl = document.getElementById('dev-live-readout');
        if (rEl) {
          const m = p.computeDamageMitigation(10, 'mob', 8);
          rEl.lastElementChild.innerHTML = `10-DMG Hit → <b>${m.finalDmg} HP</b> (${Math.round(m.totalDR * 100)}% DR)`;
        }
      });
    };
    bindSlider('dev-sl-dur', 'dv-dur', 'durabilityMultiplier', (v) => `${v.toFixed(2)}×`);
    bindSlider('dev-sl-dmg', 'dv-dmg', 'weaponDamageMultiplier', (v) => `${v.toFixed(2)}×`);
    bindSlider('dev-sl-arm', 'dv-arm', 'armorMitigationScale', (v) => `${v.toFixed(2)}×`);
    bindSlider('dev-sl-cac', 'dv-cac', 'cactusDamage', (v) => `${v.toFixed(1)} HP`);
    bindSlider('dev-sl-haz', 'dv-haz', 'hazardDamageMultiplier', (v) => `${v.toFixed(2)}×`);

    this.elModal.querySelector('#dev-chk-flt').addEventListener('change', (e) => { BALANCE_CONFIG.showFloatingDamage = e.target.checked; });
    this.elModal.querySelector('#dev-chk-god').addEventListener('change', (e) => { BALANCE_CONFIG.godMode = e.target.checked; });
    this.elModal.querySelector('#dev-chk-inf').addEventListener('change', (e) => { BALANCE_CONFIG.infiniteDurability = e.target.checked; });

    this.elModal.querySelector('#dev-reset-cfg').addEventListener('click', () => {
      resetBalanceConfig();
      this.refreshHotbar();
      this.showToast('BALANCE_CONFIG Reset to Defaults');
      this.renderModal();
    });

    this.elModal.querySelector('#dev-export-json').addEventListener('click', () => {
      const json = JSON.stringify(BALANCE_CONFIG, null, 2);
      window.__AETHERCRAFT_LAST_EXPORT_JSON__ = json;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(json).then(() => this.showToast('Copied BALANCE_CONFIG JSON to Clipboard!')).catch(() => {
          this.showToast('Exported BALANCE_CONFIG JSON (clipboard unavailable)');
        });
      } else {
        this.showToast('Exported BALANCE_CONFIG JSON');
      }
    });

    // Quick-Equip Armor Sets
    this.elModal.querySelectorAll('[data-dev-armor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const set = armorSets.find((s) => s.key === btn.dataset.devArmor);
        if (!set) return;
        const slots = ['helmet', 'chestplate', 'leggings', 'boots'];
        for (let i = 0; i < 4; i++) {
          inv.armor[slots[i]] = inv._makeItem(set.ids[i], 1, set.ench || null);
        }
        this.game.audio.playCraft();
        this.refreshHotbar();
        this.showToast(`Equipped ${set.label} (${inv.getArmorPoints()}/${maxArmor} DEF)`);
        this.renderModal();
      });
    });

    this.elModal.querySelector('#dev-clear-armor').addEventListener('click', () => {
      for (const k of ARMOR_SLOT_NAMES) inv.armor[k] = null;
      this.refreshHotbar();
      this.showToast('Cleared Equipped Armor');
      this.renderModal();
    });

    // Give Tier Weapons & Tools
    this.elModal.querySelectorAll('[data-dev-kit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kit = toolKits.find((k) => k.key === btn.dataset.devKit);
        if (!kit) return;
        for (const id of kit.ids) inv.add(id, 1);
        this.game.audio.playCraft();
        this.refreshHotbar();
        this.showToast(`Added ${kit.label} Weapons & Tools!`);
      });
    });

    this.elModal.querySelector('#dev-give-bow').addEventListener('click', () => {
      inv.add(ITEM.BOW, 1);
      inv.add(ITEM.CROSSBOW, 1);
      inv.add(ITEM.ARROW, 32);
      this.refreshHotbar();
      this.showToast('Added Bow, Crossbow & 32 Arrows');
    });

    this.elModal.querySelector('#dev-give-planks').addEventListener('click', () => {
      for (const logId of [B.OAK_LOG, B.SPRUCE_LOG, B.BIRCH_LOG, B.SAKURA_LOG, B.JUNGLE_LOG, B.SWAMP_LOG, B.ACACIA_LOG]) {
        inv.add(logId, 8);
      }
      this.refreshHotbar();
      this.showToast('Added 8× of all 7 Wood Logs!');
    });

    this.elModal.querySelector('#dev-heal-full').addEventListener('click', () => {
      p.health = p.maxHealth;
      p.hunger = p.maxHunger;
      this.showToast('Restored Full HP & Stamina');
      this.renderModal();
    });

    this.elModal.querySelector('#dev-test-hit').addEventListener('click', () => {
      const prevFlt = BALANCE_CONFIG.showFloatingDamage;
      BALANCE_CONFIG.showFloatingDamage = true;
      p.takeDamage(10, 'melee', null, 8);
      BALANCE_CONFIG.showFloatingDamage = prevFlt;
      this.refreshHotbar();
      this.renderModal();
    });

    // Spawn Test Mob 5m in front of player
    this.elModal.querySelectorAll('[data-dev-mob]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.devMob;
        const fx = p.x - Math.sin(p.yaw) * 5;
        const fz = p.z - Math.cos(p.yaw) * 5;
        const fy = Math.max(SEA_LEVEL + 1, world.sampler.sampleColumn(Math.floor(fx), Math.floor(fz)).height + 1);
        const mob = this.game.renderer._makeMob(kind, fx, fy, fz);
        this.game.renderer.entities.push(mob);
        this.showToast(`Spawned Test ${mob.name} (${mob.hp} HP) 5m ahead`);
      });
    });

    // Teleports
    this.elModal.querySelector('#dev-tp-village').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.VILLAGE, STRUCT_TYPE.DESERT_VILLAGE], 20);
      if (!this._travelToStruct(s)) this.showToast('No Village found within search radius');
    });
    this.elModal.querySelector('#dev-tp-mine').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.MINESHAFT, STRUCT_TYPE.SURFACE_MINE, STRUCT_TYPE.BADLANDS_MINE], 20);
      if (!this._travelToStruct(s)) this.showToast('No Mineshaft found within search radius');
    });
    this.elModal.querySelector('#dev-tp-mine-small').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.MINESHAFT, STRUCT_TYPE.SURFACE_MINE], 24, (m) => m.mineSize === 'small');
      if (!this._travelToStruct(s)) this.showToast('No Small Mineshaft found within search radius');
    });
    this.elModal.querySelector('#dev-tp-mine-large').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.MINESHAFT, STRUCT_TYPE.SURFACE_MINE], 24, (m) => m.mineSize === 'large');
      if (!this._travelToStruct(s)) this.showToast('No Large Mineshaft Complex found within search radius');
    });
    this.elModal.querySelector('#dev-tp-mine-badlands').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.BADLANDS_MINE], 28);
      if (!this._travelToStruct(s)) this.showToast('No Badlands Surface Mineshaft found within search radius');
    });
    this.elModal.querySelector('#dev-tp-ravine').addEventListener('click', () => {
      const r = world.structures.getNearestRavine(p.x, p.z, 'surface', 16);
      if (!this._travelToStruct(r)) this.showToast('No Surface Ravine found within search radius');
    });
    this.elModal.querySelector('#dev-tp-landmark').addEventListener('click', () => {
      const all = world.structures.getNearbyStructures(p.x, p.z, 8)
        .filter((s) => Math.hypot(s.x - p.x, s.z - p.z) > 12)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      if (!this._travelToStruct(all[0])) this.showToast('No nearby landmark found');
    });

    this.elModal.querySelectorAll('[data-dev-lm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lm = landmarkPicks[parseInt(btn.dataset.devLm, 10)];
        if (!lm) return;
        const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [lm.type], 26);
        if (!this._travelToStruct(s)) this.showToast(`No ${lm.label} found within 2000m`);
      });
    });

    this.elModal.querySelectorAll('[data-dev-biome]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = parseInt(btn.dataset.devBiome, 10);
        const loc = world.sampler.findBiomeNear(bid, p.x, p.z, 4800);
        if (loc) this._safeTravelTo(loc.x, loc.z, `Teleported to ${BIOME_INFO[bid].name}`);
        else this.showToast(`No ${BIOME_INFO[bid].name} found within 4800m`);
      });
    });
  }
}
