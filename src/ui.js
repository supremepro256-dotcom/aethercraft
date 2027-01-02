// ============================================================================
// AETHERCRAFT — Console HUD, Crafting Workbench, Furnace, Chest, Map & Settings UI
// ============================================================================

import {
  B, ITEM, BLOCKS, ITEMS, getDef, SEA_LEVEL, MAX_ARMOR_POINTS,
  BALANCE_CONFIG, resetBalanceConfig, getEffectiveMaxDurability, getItemEffectiveDamage,
  isDoorBlock, isTorchBlock, isBedBlock, isBedItem, isShieldItem,
  isSmeltingStationBlock, getSmeltStationType, getSmeltRecipe, isFuel, isAnvilBlock, isOpaqueBlock,
  ENCHANTS, ENCHANT_LIST, MAX_XP_LEVEL,
  isItemEnchanted, formatEnchantLabel, formatItemDisplayName,
  getEnchantGlintColor, canApplyEnchantToItem, getItemEquipKind,
  generateEnchantTableOffers, computeAnvilOperation, rollWeightedEnchantBook,
  DIFFICULTY, DIFFICULTY_INFO, getDifficultyConfig, BED_COLORS, HUNGER_CONFIG,
} from './constants.js';
import { BIOME_INFO } from './biomes.js';
import { STRUCT_TYPE, STRUCT_META } from './structures.js';
import {
  RECIPES, POTION_RECIPES, ARMOR_SLOT_NAMES,
  canBrewPotion, brewPotion, matchCraftingGrid, getRecipeIngredients, getIngredientLabel,
} from './crafting.js';
import {
  VILLAGER_PROFESSIONS, VILLAGER_TIERS, getVillagerTierInfo,
  getAdjustedTradePrice, getVillagerRepScore, restockVillagerOffers,
} from './villagers.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeModal = null; // null | 'craft' | 'workbench' | 'furnace' | 'chest' | 'brewing' | 'enchant' | 'anvil' | 'trade' | 'map' | 'share' | 'pause' | 'dev'
    this.openContainerKey = null;
    this.brewingAtStation = false;
    this.enchantAtTable = false;
    this.enchantTableKey = null;
    this.enchantGearSlot = null;
    this.enchantLapisSlot = null;
    this.enchantSeed = 1;
    this.anvilKey = null;
    this.anvilTarget = null;
    this.anvilSacrifice = null;
    this.anvilRename = '';
    this.tradeVillager = null;
    this.cursorItem = null;
    this.craftGrid = new Array(9).fill(null);
    this.recipeCategory = 'all';
    this.recipeSearch = '';
    this.recipeCraftableOnly = false;
    this.atlasSpan = 2048;
    this.hudHidden = false;
    this.lastBiomeId = -1;
    this._chosenDiff = DIFFICULTY.NORMAL; // Strictly always initializes to Normal!
    this._toastTimer = null;
    this._bannerTimer = null;

    this._buildDOM();
    this._bindEvents();
    this.refreshHotbar();
    this.syncDifficultyUI();
  }

  _buildDOM() {
    document.body.insertAdjacentHTML('beforeend', `
      <!-- TITLE SCREEN OVER LIVE 3D WORLD -->
      <div id="title-screen">
        <div class="title-header">
          <div class="console-badge">PBR Voxel Engine · 35 Enchants · 13 Villager Professions · Ocean Monuments & Mansions</div>
          <div class="console-badge" id="title-gpu-badge">60 FPS Ready</div>
        </div>

        <div class="title-hero">
          <div class="title-copy">
            <div class="title-eyebrow">Open-World Voxel Sandbox</div>
            <h1>AETHERCRAFT</h1>
            <p class="title-desc">
              Explore 9 sculpted biomes from Cherry Blossom Groves and living 13-profession Villages to Desert Pyramids, Woodland Mansions, and Ocean Monuments.
              Master 35 enchantments, forge on the Anvil, build Redstone circuits, wield Tridents & Totems, and play 100% offline anytime.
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

            <div class="title-grid-2">
              <div>
                <span class="field-label">Game Mode</span>
                <div class="seg-group" id="mode-seg">
                  <button class="seg-btn active" data-mode="survival">Survival</button>
                  <button class="seg-btn" data-mode="creative">Creative</button>
                </div>
              </div>
              <div>
                <span class="field-label">Difficulty</span>
                <div class="seg-group" id="diff-seg">
                  <button class="seg-btn active" data-diff="normal">Normal</button>
                  <button class="seg-btn" data-diff="hard">Hard</button>
                </div>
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
          <span id="title-ctrl-hint">WASD Move · Double-W Sprint · Q Drop Item · Hold RMB Eat/Charge · X Left Hand · E Craft · B Potions · V / F5 3rd-Person</span>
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
            <div class="hud-pill glass diff-pill normal" id="diff-pill" title="Active Difficulty Mode (Change in Pause Menu)">
              <span class="diff-dot"></span>
              <span id="diff-text">NORMAL</span>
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
            <span><b>Hold RMB</b> Eat / Bow / Crossbow / Trident</span>
            <span><b>Q</b> Toss Held Item</span>
            <span><b>X</b> Swap Off-Hand</span>
            <span><b>C / Shift</b> Crouch / Shield</span>
            <span><b>E</b> Inventory & Armor</span>
            <span><b>B</b> Potion Book</span>
            <span><b>V / F5</b> 3rd-Person</span>
            <span><b>M</b> Atlas</span>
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

        <!-- TOTEM OF UNDYING RESCUE POP-UP OVERLAY -->
        <div id="totem-popup" class="hidden" aria-hidden="true">
          <div class="totem-halo"></div>
          <img id="totem-popup-img" alt="Totem of Undying" />
        </div>

        <!-- BED SLEEPING WIDE-ANGLE FADE-TO-DAWN OVERLAY -->
        <div id="sleep-overlay" class="hidden" aria-hidden="true">
          <div class="sleep-vignette" id="sleep-vignette"></div>
          <div class="sleep-leave-wrap">
            <div class="sleep-status-text" id="sleep-status-text">Resting until dawn...</div>
            <button id="btn-leave-bed" class="btn-secondary">Leave Bed (Esc / Shift)</button>
          </div>
        </div>

        <!-- ELDER GUARDIAN MINING FATIGUE III GHOSTLY OVERLAY -->
        <div id="elder-curse-overlay" class="hidden" aria-hidden="true">
          <div class="elder-ghost-face">
            <div class="elder-ghost-eye"></div>
          </div>
          <div class="elder-curse-label">MINING FATIGUE III</div>
        </div>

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
          <!-- XP Bar cleanly positioned ABOVE Health, Armor & Hunger (zero overlap!) -->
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
                <div class="bar-outer">
                  <div class="bar-fill hp" id="hp-fill" style="width:100%"></div>
                  <div class="bar-fill abs" id="abs-fill" style="width:0%"></div>
                </div>
              </div>
            </div>
            <div class="vital-track hidden" id="oxy-track">
              <span style="color:#6de2f5">O2</span>
              <div class="bar-outer" style="width:84px"><div class="bar-fill oxy" id="oxy-fill" style="width:100%"></div></div>
            </div>
            <div class="vital-track" id="food-track">
              <div class="bar-outer food-bar-outer">
                <div class="food-bar-clip">
                  <div class="bar-fill food" id="food-fill" style="width:100%"></div>
                  <div class="food-dividers" id="food-dividers" aria-hidden="true">
                    <span class="food-tick" style="left:10%"></span>
                    <span class="food-tick food-tick-lock" style="left:20%"></span>
                    <span class="food-tick" style="left:30%"></span>
                    <span class="food-tick" style="left:40%"></span>
                    <span class="food-tick" style="left:50%"></span>
                    <span class="food-tick" style="left:60%"></span>
                    <span class="food-tick" style="left:70%"></span>
                    <span class="food-tick" style="left:80%"></span>
                    <span class="food-tick" style="left:90%"></span>
                  </div>
                </div>
                <div class="food-sat-border" id="food-sat-border" style="width:0%"></div>
              </div>
              <span style="color:#efb752">HUNGER</span>
            </div>
          </div>
          <div id="hotbar-row">
            <div id="offhand-wrap" class="glass" title="Dedicated Left-Hand (Off-Hand) Slot — Holds Shield, Totem, or Any Item (Press X or Click to Swap)"></div>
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
    this._chosenDiff = DIFFICULTY.NORMAL; // Always start at Normal on fresh launch/reload!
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

    // Strictly 2-option Difficulty toggle: Normal / Hard ONLY
    document.querySelectorAll('#diff-seg .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.dataset.diff === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
        this._chosenDiff = d;
        document.querySelectorAll('#diff-seg .seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.diff === d);
        });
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
      this.game.startNewWorld(seedStr, chosenMode === 'creative', chosenQual, null, this._chosenDiff);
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
      if (hint) hint.textContent = 'Left Stick Move · Drag Look · Tap Mob / HIT Attack · Hold USE Eat/Bow/Crossbow/Trident';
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
        this.game.player?.cancelAllChargeStates?.();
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

    // Bind Bed Sleep Leave Button
    this.elSleepOverlay = document.getElementById('sleep-overlay');
    this.elSleepVignette = document.getElementById('sleep-vignette');
    const btnLeaveBed = document.getElementById('btn-leave-bed');
    if (this.elSleepOverlay) {
      this.elSleepOverlay.addEventListener('mousedown', (e) => e.stopPropagation());
      this.elSleepOverlay.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    }
    if (btnLeaveBed) {
      btnLeaveBed.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.player?.wakeUp?.(false, (msg) => this.showToast(msg));
      });
    }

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

  syncDifficultyUI() {
    const diff = this.game.difficulty === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
    const pill = document.getElementById('diff-pill');
    const txt = document.getElementById('diff-text');
    if (pill) {
      pill.classList.toggle('hard', diff === DIFFICULTY.HARD);
      pill.classList.toggle('normal', diff !== DIFFICULTY.HARD);
    }
    if (txt) txt.textContent = diff === DIFFICULTY.HARD ? 'HARD' : 'NORMAL';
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

    // USE / PLACE / HOLD-TO-DRAW (Bow, Crossbow, Trident, Eat/Drink) button
    const startUse = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.game.audio.unlock();
      btnUse.classList.add('pressed');
      this.game._startSecondaryHold();
    };
    const endUse = (e) => {
      e.stopPropagation();
      btnUse.classList.remove('pressed');
      this.game._endSecondaryHold();
      this.refreshHotbar();
    };
    btnUse.addEventListener('touchstart', startUse, { passive: false });
    btnUse.addEventListener('touchend', endUse, { passive: true });
    btnUse.addEventListener('touchcancel', endUse, { passive: true });
    btnUse.addEventListener('mousedown', startUse);
    window.addEventListener('mouseup', () => {
      if (!btnUse.classList.contains('pressed')) return;
      btnUse.classList.remove('pressed');
      this.game._endSecondaryHold();
      this.refreshHotbar();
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
      this.syncDifficultyUI();
    }, 320);
  }

  showTitle() {
    this.closeModal();
    // Always reset title difficulty selector back to Normal!
    this._chosenDiff = DIFFICULTY.NORMAL;
    document.querySelectorAll('#diff-seg .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === DIFFICULTY.NORMAL);
    });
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
        this.game.player?.cancelAllChargeStates?.();
        inv.selected = parseInt(el.dataset.hotbar, 10);
        this.refreshHotbar();
      });
    });

    const held = inv.getHeld();
    const labelEl = document.getElementById('held-label');
    if (labelEl) {
      let statusBadges = '';
      if (p?.ridingEntity) {
        statusBadges += p.ridingEntity.kind === 'boat'
          ? `<span class="held-badge">${p.ridingEntity.hasChest ? 'BOAT WITH CHEST' : 'ROWING BOAT'}</span>`
          : `<span class="held-badge">RIDING HORSE</span>`;
      }
      else if (p?.crouching && !p?.flying) statusBadges += `<span class="held-badge">CROUCH</span>`;
      if (p?.shieldBlocking) statusBadges += `<span class="held-badge">SHIELD UP</span>`;
      if (p?.fishingBobber) {
        statusBadges += p.fishingBobber.state === 'bite'
          ? `<span class="held-badge" style="background:rgba(56,189,248,0.38);color:#e0f2fe;">BITE! REEL NOW</span>`
          : `<span class="held-badge">LINE CAST</span>`;
      }
      if (held) {
        const name = formatItemDisplayName(held);
        let extra = '';
        if (held.id !== ITEM.ENCHANTED_BOOK && isItemEnchanted(held)) {
          const tags = Object.entries(held.enchants).map(([k, v]) => formatEnchantLabel(k, v)).join(', ');
          extra += `<span class="held-ench">${tags}</span>`;
        }
        if (held.id === ITEM.CROSSBOW) {
          const isLoaded = Boolean(held.charged || p?.crossbowLoaded);
          extra += isLoaded
            ? `<span class="held-badge" style="border-color:rgba(251,191,36,0.65);color:#fde68a;">LOADED</span>`
            : (p?.crossbowDrawing ? `<span class="held-badge">CHARGING ${Math.round((p.crossbowCharge || 0) * 100)}%</span>` : '');
        } else if (held.id === ITEM.TRIDENT && p?.tridentDrawing) {
          extra += `<span class="held-badge" style="border-color:rgba(45,212,191,0.65);color:#99f6e4;">AIMING ${Math.round((p.tridentCharge || 0) * 100)}%</span>`;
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
      const url = this.game.atlas.getIconDataURL(item.id, { charged: Boolean(item.charged) });
      const isEnch = isItemEnchanted(item) || item.id === ITEM.ENCHANTED_BOOK;
      let tooltip = formatItemDisplayName(item);
      if (item.id === ITEM.CROSSBOW && item.charged) tooltip += ' [Loaded]';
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
    const url = this.game.atlas.getIconDataURL(this.cursorItem.id, { charged: Boolean(this.cursorItem.charged) });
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
        absFill: document.getElementById('abs-fill'),
        foodTrack: document.getElementById('food-track'),
        foodFill: document.getElementById('food-fill'),
        foodSatBorder: document.getElementById('food-sat-border'),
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
        totemPopup: document.getElementById('totem-popup'),
        totemPopupImg: document.getElementById('totem-popup-img'),
        elderCurse: document.getElementById('elder-curse-overlay'),
      };
      this._hudCache = {
        modeStr: '', camMode: null, teleStr: '', biomeStr: '', ctxHtml: '',
        hpW: '', absW: '', poisoned: false, foodW: '', foodCls: '', foodNearLock: false,
        satW: '', satActive: false, oxyW: '',
        xpKey: '', armorKey: '', effKey: '', mobKey: '',
        blockState: false, cbKey: '', chargeKey: '', totemOn: false, curseOn: false,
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

    // Live Crouch, Horse Riding, Shield Block, Crossbow, Trident & Fishing badge refresh
    const heldNow = inv.getHeld();
    const cbKey = `${Boolean(heldNow?.charged || p.crossbowLoaded)}|${p.crossbowDrawing ? Math.round((p.crossbowCharge || 0) * 20) : 0}|${p.tridentDrawing ? Math.round((p.tridentCharge || 0) * 20) : 0}|${p.fishingBobber?.state || ''}`;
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

    // Special full-screen overlays: Totem of Undying pop-up & Elder Guardian Mining Fatigue III sweep
    const totemOn = (p.totemPopupTimer || 0) > 0;
    if (el.totemPopup && c.totemOn !== totemOn) {
      c.totemOn = totemOn;
      if (totemOn && el.totemPopupImg && !el.totemPopupImg.src) {
        el.totemPopupImg.src = this.game.atlas.getIconDataURL(ITEM.TOTEM_OF_UNDYING);
      }
      el.totemPopup.classList.toggle('hidden', !totemOn);
      el.totemPopup.classList.toggle('active', totemOn);
    }
    const curseOn = (p.elderCurseTimer || 0) > 0;
    if (el.elderCurse && c.curseOn !== curseOn) {
      c.curseOn = curseOn;
      el.elderCurse.classList.toggle('hidden', !curseOn);
      el.elderCurse.classList.toggle('active', curseOn);
    }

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
        if (dist < 24 && !world.discoveredStructures.has(skey) && !this.game.onTitleScreen) {
          world.discoveredStructures.add(skey);
          this.game.audio.playDiscovery();
          const sub = STRUCT_META[st.type]?.subtitle || 'Explore & Search for Treasure Chests';
          this.showDiscovery('Landmark Discovered', st.type, sub);
        }
      }

      const phase = timeOfDay < 0.22 || timeOfDay > 0.80 ? 'Night'
        : timeOfDay < 0.34 ? 'Dawn'
        : timeOfDay < 0.68 ? 'Day' : 'Sunset';
      const wTag = world.weather?.state === 'thunder' ? ' · Storm' : (world.weather?.state === 'rain' ? ' · Rain' : '');
      const teleStr = `${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)} · ${phase}${wTag} · ${Math.round(fps)} FPS`;
      if (c.teleStr !== teleStr) {
        c.teleStr = teleStr;
        el.teleCoords.textContent = teleStr;
      }

      // Active Potion / Status Effects Strip (top-right under telemetry)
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

    // XP Bar (Cleanly above Health, Armor & Hunger — zero overlap!) + Vitals & Conditional Armor Status Bar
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

      const hpW = `${Math.max(0, Math.min(100, Math.round((p.health / p.maxHealth) * 100)))}%`;
      if (c.hpW !== hpW) { c.hpW = hpW; el.hpFill.style.width = hpW; }
      const isPoisoned = p.hasEffect('poison');
      if (c.poisoned !== isPoisoned) {
        c.poisoned = isPoisoned;
        el.hpFill.classList.toggle('poisoned', isPoisoned);
      }
      if (el.absFill) {
        const absW = `${Math.max(0, Math.min(100, Math.round(((p.absorption || 0) / p.maxHealth) * 100)))}%`;
        if (c.absW !== absW) { c.absW = absW; el.absFill.style.width = absW; }
      }

      const hungerSteps = Math.max(0, Math.min(p.maxHunger, Math.floor(p.hunger + 1e-6)));
      const foodPct = Math.round((hungerSteps / p.maxHunger) * 100);
      const foodW = `${foodPct}%`;
      if (c.foodW !== foodW) { c.foodW = foodW; el.foodFill.style.width = foodW; }
      if (el.foodTrack) {
        const lockThresh = HUNGER_CONFIG.sprintLockThreshold;
        const nearThresh = HUNGER_CONFIG.notchEmphasisThreshold;
        const foodCls = hungerSteps <= 0 ? 'starving' : (hungerSteps <= lockThresh ? 'low-hunger' : (p.hungerPulseTimer > 0 ? 'ate-pulse' : ''));
        if (c.foodCls !== foodCls) {
          c.foodCls = foodCls;
          el.foodTrack.classList.toggle('starving', foodCls === 'starving');
          el.foodTrack.classList.toggle('low-hunger', foodCls === 'low-hunger');
          el.foodTrack.classList.toggle('ate-pulse', foodCls === 'ate-pulse');
        }
        const nearLock = hungerSteps <= nearThresh;
        if (c.foodNearLock !== nearLock) {
          c.foodNearLock = nearLock;
          el.foodTrack.classList.toggle('near-lock', nearLock);
        }
      }
      if (el.foodSatBorder) {
        const satClamped = Math.max(0, Math.min(hungerSteps, p.saturation || 0));
        const satActive = satClamped > 0.01;
        const satPct = satActive ? Math.max(0, Math.min(100, (satClamped / p.maxHunger) * 100)) : 0;
        const satW = satActive ? `calc(${satPct.toFixed(2)}% + 2px)` : '0%';
        if (c.satActive !== satActive) {
          c.satActive = satActive;
          el.foodSatBorder.classList.toggle('active', satActive);
        }
        if (c.satW !== satW) {
          c.satW = satW;
          el.foodSatBorder.style.width = satW;
        }
      }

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

    // Unified Charge Progress Bar (Bow draw, Crossbow hold-to-charge, Trident hold-to-throw, Hold-to-Eat/Drink!)
    if (el.bowChargeWrap && el.bowChargeFill) {
      let chargeKind = '';
      let chargeVal = -1;
      let isCrit = false;
      if (p.bowDrawing) {
        chargeKind = 'bow';
        chargeVal = Math.round(Math.max(0, Math.min(1, p.bowCharge)) * 100);
        isCrit = p.bowCharge >= 0.95;
      } else if (p.crossbowDrawing) {
        chargeKind = 'crossbow';
        chargeVal = Math.round(Math.max(0, Math.min(1, p.crossbowCharge)) * 100);
        isCrit = p.crossbowCharge >= 0.98;
      } else if (p.tridentDrawing) {
        chargeKind = 'trident';
        chargeVal = Math.round(Math.max(0, Math.min(1, p.tridentCharge)) * 100);
        isCrit = p.tridentCharge >= 0.95;
      } else if (p.eating) {
        chargeKind = 'eating';
        chargeVal = Math.round(Math.max(0, Math.min(1, p.eating.timer / Math.max(0.1, p.eating.duration))) * 100);
        isCrit = chargeVal >= 95;
      }
      const chargeKey = `${chargeKind}|${chargeVal}|${isCrit ? 1 : 0}`;
      if (c.chargeKey !== chargeKey) {
        c.chargeKey = chargeKey;
        if (!chargeKind) {
          el.bowChargeWrap.className = 'hidden';
          el.bowChargeFill.style.height = '0%';
        } else {
          el.bowChargeWrap.className = `${chargeKind}${isCrit ? ' crit' : ''}`;
          el.bowChargeFill.style.height = `${chargeVal}%`;
        }
      }
    }

    // Live Mob Target Health Bar HUD (strictly aimed mob OR personally player-damaged mob within 5s & <=32 blocks; excludes Boat vehicles)
    const aimedMob = (p.targetEntity && p.targetEntity.hp > 0 && p.targetEntity.kind !== 'boat') ? p.targetEntity : null;
    const recentHitMob = (
      p.lastHitEntity && p.lastHitEntity.hp > 0 && (p.lastHitEntityTimer || 0) > 0 &&
      Math.hypot(p.lastHitEntity.x - p.x, p.lastHitEntity.z - p.z) <= 32
    ) ? p.lastHitEntity : null;
    const activeMob = aimedMob || recentHitMob;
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
    } else {
      // Check Player's rich contextual cue first (Shears on Sheep/Leaves, Milk Cow, Fishing Bite, Villager)
      const ip = p.getInteractionPrompt ? p.getInteractionPrompt() : null;
      if (ip && ip.kind !== 'hint_subtle') {
        const iconHtml = ip.iconId ? `<img class="ctx-icon" src="${this.game.atlas.getIconDataURL(ip.iconId)}" alt="" />` : '';
        const woolMap = { white: '#f3f4f6', pink: '#f472b6', red: '#ef4444', blue: '#3b82f6', yellow: '#facc15', green: '#22c55e', black: '#334155', brown: '#92400e', gray: '#9ca3af' };
        const swatchHtml = ip.woolColor ? `<span class="ctx-swatch" style="background:${woolMap[ip.woolColor] || '#f3f4f6'}"></span>` : '';
        promptHtml = `${iconHtml}${swatchHtml}<span${ip.accent ? ` style="color:${ip.accent};font-weight:700;"` : ''}>${ip.text}</span>`;
      } else if (p.targetEntity && p.targetEntity.kind === 'horse') {
        if (!p.targetEntity.saddled) {
          promptHtml = held?.id === ITEM.SADDLE
            ? `<span class="key-cap">${capUse}</span>Equip Leather Saddle on ${p.targetEntity.name}`
            : `<span class="key-cap">SADDLE</span>Needs Leather Saddle (Rare Mineshaft Chests) to Ride`;
        } else {
          promptHtml = `<span class="key-cap">${capUse}</span>Ride ${p.targetEntity.name}`;
        }
      } else if (p.targetEntity && p.targetEntity.kind === 'boat') {
        if (p.targetEntity.hasChest && p.crouching) {
          promptHtml = `<span class="key-cap">${capUse}</span>Open Boat Chest`;
        } else {
          promptHtml = `<span class="key-cap">${capUse}</span>Board ${p.targetEntity.name}${p.targetEntity.hasChest ? ' · Shift+RMB Chest' : ''}`;
        }
      } else if (p.targetEntity) {
        promptHtml = `<span class="key-cap">${capHit}</span>Strike ${p.targetEntity.name}`;
      } else if (heldDef?.special === 'bucket') {
        promptHtml = `<span class="key-cap">${capUse}</span>Scoop Water / Lava or Milk a Cow`;
      } else if (heldDef?.special === 'water_bucket') {
        promptHtml = `<span class="key-cap">${capUse}</span>Pour Water (Direct on Lava = Obsidian · Sideways = Stone)`;
      } else if (heldDef?.special === 'lava_bucket') {
        promptHtml = `<span class="key-cap">${capUse}</span>Pour Lava (Direct on Water = Obsidian · Sideways = Stone)`;
      } else if (heldDef?.special === 'boat' || heldDef?.special === 'boat_chest') {
        promptHtml = `<span class="key-cap">${capUse}</span>Place ${heldDef.name} on Water, Ice, or Land`;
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
        else if (isAnvilBlock(hit.id)) promptHtml = `<span class="key-cap">${capUse}</span>Open Forged Iron Anvil`;
        else if (hit.id === B.FURNACE || hit.id === B.FURNACE_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Open Smelting Furnace`;
        else if (hit.id === B.BLAST_FURNACE || hit.id === B.BLAST_FURNACE_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Open Blast Furnace (Ores 2×)`;
        else if (hit.id === B.SMOKER || hit.id === B.SMOKER_LIT) promptHtml = `<span class="key-cap">${capUse}</span>Open Food Smoker (Food 2×)`;
        else if (hit.id === B.CHEST) promptHtml = `<span class="key-cap">${capUse}</span>Open Treasure Chest`;
        else if (hit.id === B.BARREL) promptHtml = `<span class="key-cap">${capUse}</span>Open Storage Barrel`;
        else if (hit.id === B.BEE_NEST || hit.id === B.BEEHIVE) {
          if (heldDef?.toolType === 'shears') promptHtml = `<span class="key-cap">${capUse}</span>Shear Honeycomb`;
          else if (held?.id === ITEM.GLASS_BOTTLE) promptHtml = `<span class="key-cap">${capUse}</span>Bottle Honey`;
        }
        else if (hit.id === B.BREWING_STAND) promptHtml = `<span class="key-cap">${capUse}</span>Open Witchwood Brewing Stand`;
        else if (hit.id === B.CAULDRON) promptHtml = `<span class="key-cap">${capUse}</span>Brew Potions at Witch's Cauldron`;
        else if (isBedBlock(hit.id)) promptHtml = `<span class="key-cap">${capUse}</span>Sleep Until Dawn & Set Respawn`;
        else if (hit.id === B.DOOR_CLOSED || hit.id === B.DOOR_TOP_CLOSED) promptHtml = `<span class="key-cap">${capUse}</span>Open Timber Door`;
        else if (hit.id === B.DOOR_OPEN || hit.id === B.DOOR_TOP_OPEN) promptHtml = `<span class="key-cap">${capUse}</span>Close Timber Door`;
        else if (hit.id === B.LEVER) promptHtml = `<span class="key-cap">${capUse}</span>Flip Stone Lever (Redstone Power 15)`;
        else if (hit.id === B.STONE_BUTTON || hit.id === B.WOODEN_BUTTON) promptHtml = `<span class="key-cap">${capUse}</span>Press Redstone Button`;
        else if (hit.id === B.REDSTONE_REPEATER || hit.id === B.REDSTONE_REPEATER_ON) promptHtml = `<span class="key-cap">${capUse}</span>Cycle Repeater Delay (1–4 Ticks)`;
        else if (hit.id === B.TRAPDOOR) promptHtml = `<span class="key-cap">${capUse}</span>Open Secret Trapdoor`;
        else if (hit.id === B.NOTE_BLOCK) promptHtml = `<span class="key-cap">${capUse}</span>Play Musical Note`;
        else if (hit.id === B.JUKEBOX) promptHtml = `<span class="key-cap">${capUse}</span>Play Jukebox Chiptune`;
        else if (hit.id === B.TNT) promptHtml = `<span class="key-cap">${capUse}</span>Ignite Explosive TNT`;
      }
      if (!promptHtml && ip && ip.kind === 'hint_subtle') {
        promptHtml = `<span style="opacity:0.76;font-size:11px;">${ip.text}</span>`;
      }
    }

    // Bed Sleeping Wide-Angle Fade-to-Dawn Vignette Overlay
    if (this.elSleepOverlay) {
      if (p.sleeping) {
        const prog = Math.max(0, Math.min(1, p.sleeping.timer / Math.max(0.1, p.sleeping.duration)));
        this.elSleepOverlay.classList.remove('hidden');
        this.elSleepOverlay.setAttribute('aria-hidden', 'false');
        const darkAlpha = Math.min(0.92, 0.22 + prog * 0.72);
        const edgeAlpha = Math.min(0.96, 0.45 + prog * 0.52);
        if (this.elSleepVignette) {
          this.elSleepVignette.style.background = `radial-gradient(ellipse at center, rgba(16, 14, 24, ${darkAlpha.toFixed(3)}) 18%, rgba(6, 7, 14, ${edgeAlpha.toFixed(3)}) 100%)`;
        }
        promptHtml = '';
      } else if (!this.elSleepOverlay.classList.contains('hidden')) {
        this.elSleepOverlay.classList.add('hidden');
        this.elSleepOverlay.setAttribute('aria-hidden', 'true');
      }
    }

    if (!promptHtml && p.ridingEntity && !p.sleeping) {
      if (p.ridingEntity.kind === 'boat') {
        promptHtml = `<span class="key-cap">W/A/S/D</span>Row &amp; Steer Boat · <span class="key-cap">SHIFT</span>Dismount`;
      } else {
        promptHtml = `<span class="key-cap">SHIFT</span>Dismount Saddled Horse · Space to Jump`;
      }
    } else if (!promptHtml && !p.sleeping && heldDef?.toolType === 'bow') {
      promptHtml = `<span class="key-cap">Hold ${capUse}</span>Draw Bow (Arrows: ${inv.countOf(ITEM.ARROW)})`;
    } else if (!promptHtml && heldDef?.toolType === 'crossbow') {
      const isLoaded = Boolean(held?.charged || p.crossbowLoaded);
      promptHtml = isLoaded
        ? `<span class="key-cap">${capUse}</span>Fire Loaded Crossbow!`
        : `<span class="key-cap">Hold ${capUse}</span>Charge Heavy Crossbow (Arrows: ${inv.countOf(ITEM.ARROW)})`;
    } else if (!promptHtml && heldDef?.toolType === 'trident') {
      const hasRiptide = (held?.enchants?.riptide || 0) > 0;
      promptHtml = hasRiptide
        ? `<span class="key-cap">Hold ${capUse}</span>Riptide Water/Rain Lunge`
        : `<span class="key-cap">Hold ${capUse}</span>Charge & Throw Trident`;
    } else if (!promptHtml && heldDef?.toolType === 'fishing_rod') {
      promptHtml = p.fishingBobber
        ? `<span class="key-cap">${capUse}</span>Reel Fishing Line`
        : `<span class="key-cap">${capUse}</span>Cast Fishing Bobber Into Water`;
    } else if (!promptHtml && heldDef?.special === 'milk_bucket') {
      promptHtml = `<span class="key-cap">Hold ${capUse}</span>Drink Milk Bucket (Clears All Status Effects)`;
    } else if (!promptHtml && heldDef?.special === 'xp_bottle') {
      promptHtml = `<span class="key-cap">${capUse}</span>Throw Bottle o' Enchanting (+3–11 XP)`;
    } else if (!promptHtml && heldDef?.toolType === 'shield') {
      promptHtml = `<span class="key-cap">X</span>Equip Shield to Left Hand · Hold Shift to Crouch & Block`;
    } else if (!promptHtml && heldDef?.armorSlot) {
      promptHtml = `<span class="key-cap">${capUse}</span>Equip ${heldDef.name} (+${heldDef.armor} Armor)`;
    } else if (!promptHtml && heldDef?.potionEffect) {
      promptHtml = `<span class="key-cap">Hold ${capUse}</span>Drink ${heldDef.name}`;
    } else if (!promptHtml && heldDef?.food && (p.hunger < p.maxHunger || heldDef.alwaysEdible || held?.id === ITEM.GOLDEN_APPLE || held?.id === ITEM.ENCHANTED_GOLDEN_APPLE)) {
      const verb = heldDef.special === 'honey_bottle' ? 'Drink' : 'Eat';
      promptHtml = `<span class="key-cap">Hold ${capUse}</span>${verb} ${heldDef.name}`;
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
  _returnStackSafe(stack) {
    if (!stack || stack.count <= 0) return;
    const res = this.game.inventory.addStackWithRemainder
      ? this.game.inventory.addStackWithRemainder(stack)
      : { remaining: this.game.inventory.addStack(stack) ? 0 : stack.count };
    if (res.remaining > 0 && this.game.world?.spawnDroppedItem && this.game.player) {
      const p = this.game.player;
      this.game.world.spawnDroppedItem(p.x, p.y + 1.0, p.z, { ...stack, count: res.remaining }, { delay: 1.5 });
    }
  }

  openModal(kind, containerKey = null) {
    if (this.game.onTitleScreen) return;
    this.game.player?.cancelAllChargeStates?.();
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

  openEnchantModal(atTable = true, tableKey = null) {
    if (this.game.onTitleScreen) return;
    this.enchantAtTable = Boolean(atTable);
    this.enchantTableKey = tableKey || null;
    this.openModal('enchant', tableKey);
  }

  openAnvilModal(anvilKey = null) {
    if (this.game.onTitleScreen) return;
    this.anvilKey = anvilKey || null;
    this.anvilRename = '';
    this.openModal('anvil', anvilKey);
  }

  openTradeModal(villager) {
    if (this.game.onTitleScreen) return;
    if (villager && villager.profession === 'nitwit') {
      villager.refuseTimer = 0.75;
      this.game.audio?.playVillagerRefuse?.();
      this.showToast('Nitwit Villagers do not take jobs or trade.');
      return;
    }
    this.tradeVillager = villager || { name: 'Villager', profession: 'farmer', offers: [] };
    this.openModal('trade');
  }

  closeModal() {
    if (!this.activeModal) return;
    // Return any items left on crafting grid, enchanting table, anvil, or cursor safely back to inventory!
    if (this.cursorItem) {
      this._returnStackSafe(this.cursorItem);
      this.cursorItem = null;
      this._updateCursorItemVisual();
    }
    for (let i = 0; i < 9; i++) {
      if (this.craftGrid[i]) {
        this._returnStackSafe(this.craftGrid[i]);
        this.craftGrid[i] = null;
      }
    }
    if (this.enchantGearSlot) {
      this._returnStackSafe(this.enchantGearSlot);
      this.enchantGearSlot = null;
    }
    if (this.enchantLapisSlot) {
      this._returnStackSafe(this.enchantLapisSlot);
      this.enchantLapisSlot = null;
    }
    if (this.anvilTarget) {
      this._returnStackSafe(this.anvilTarget);
      this.anvilTarget = null;
    }
    if (this.anvilSacrifice) {
      this._returnStackSafe(this.anvilSacrifice);
      this.anvilSacrifice = null;
    }
    this.anvilRename = '';
    this.anvilKey = null;
    this.enchantTableKey = null;
    if (this.activeModal === 'chest' && this.openContainerKey && this.openContainerKey.includes(',')) {
      const [bx, by, bz] = this.openContainerKey.split(',').map(Number);
      if (this.game.world?.getBlock(bx, by, bz) === B.BARREL) {
        const curMeta = this.game.world.getMeta(bx, by, bz);
        if (curMeta & 4) this.game.world.setMeta(bx, by, bz, curMeta & ~4, true);
        this.game.audio?.playBarrelClose?.();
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
    } else if (this.activeModal === 'anvil') {
      this._renderAnvilModal();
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
        B.AIR, B.BEDROCK, B.FURNACE_LIT, B.BLAST_FURNACE_LIT, B.SMOKER_LIT,
        B.DOOR_OPEN, B.DOOR_TOP_CLOSED, B.DOOR_TOP_OPEN,
        B.REDSTONE_LAMP_LIT, B.REDSTONE_TORCH_OFF, B.REDSTONE_REPEATER_ON, B.PISTON_HEAD,
        B.TORCH_N, B.TORCH_S, B.TORCH_E, B.TORCH_W,
        B.BED_HEAD, B.BED_FOOT, B.MELON_STEM, B.FIRE, B.FROSTED_ICE,
        B.ANVIL_CHIPPED, B.ANVIL_DAMAGED,
      ]);
      // Enchanted Books are obtained from Mineshaft Libraries, Librarians, Fishing, or Structure Chests!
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
          <button class="btn-secondary" id="btn-open-enchant-codex" style="border-color:rgba(192,132,252,0.55);color:#e9d5ff;">35 Enchants</button>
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
            ${['all', 'tools', 'armor', 'redstone', 'alchemy', 'food', 'essentials', 'building', 'lighting'].map((c) =>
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

  // ---- 2. SMELTING STATION MODAL (Furnace / Blast Furnace / Smoker) ----
  _renderFurnaceModal() {
    const [fx, fy, fz] = (this.openContainerKey || '0,0,0').split(',').map(Number);
    const blockId = this.game.world.getBlock(fx, fy, fz);
    const station = getSmeltStationType(blockId) || 'furnace';
    const f = this.game.world.furnaces.get(this.openContainerKey) || {
      input: null, fuel: null, output: null, burnTime: 0, burnMax: 1, progress: 0, storedXp: 0, station,
    };
    f.station = station;
    this.game.world.furnaces.set(this.openContainerKey, f);

    const inv = this.game.inventory;
    const fArr = [f.input, f.fuel, f.output];
    const stationMeta = station === 'blast_furnace'
      ? { title: 'Blast Furnace', badge: 'Ores & Metals Only · 2× Speed (5s)', inputLabel: 'Ores & Raw Metals Only', fuelLabel: 'Fuel (2× Burn Rate · 8 items/Coal)' }
      : station === 'smoker'
        ? { title: 'Smoker', badge: 'Food Only · 2× Speed (5s)', inputLabel: 'Raw Meats, Fish, Potato & Kelp Only', fuelLabel: 'Fuel (2× Burn Rate · 8 items/Coal)' }
        : { title: 'Furnace', badge: 'All Smeltables · 10s/item', inputLabel: 'Ore / Food / Log / Stone / Sand / Wet Sponge', fuelLabel: 'Fuel (Coal / Charcoal / Logs / Lava)' };

    const invalidInput = f.input && !getSmeltRecipe(f.input.id, station);
    const invalidMsg = invalidInput
      ? (station === 'blast_furnace'
        ? `Cannot smelt ${getDef(f.input.id)?.name || 'this item'} here — Blast Furnace accepts Ores & Metals only (fuel is NOT wasted).`
        : station === 'smoker'
          ? `Cannot cook ${getDef(f.input.id)?.name || 'this item'} here — Smoker accepts Food items only (fuel is NOT wasted).`
          : `${getDef(f.input.id)?.name || 'This item'} is not smeltable.`)
      : '';
    const isLit = (f.burnTime || 0) > 0;
    const storedXpInt = Math.floor(f.storedXp || 0);

    this._lastFurnaceKey = `${f.input?.id || 0}:${f.input?.count || 0}|${f.fuel?.id || 0}:${f.fuel?.count || 0}|${f.output?.id || 0}:${f.output?.count || 0}|${isLit ? 1 : 0}`;

    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <h2>${stationMeta.title}</h2>
          <span class="station-hint-badge ${station}">${stationMeta.badge}</span>
        </div>
        <button class="modal-close" id="btn-close-modal">Close</button>
      </div>
      ${invalidMsg ? `<div class="station-warn-banner">⚠ ${invalidMsg}</div>` : ''}
      <div class="furnace-area">
        <div class="furnace-col">
          <span class="field-label" style="margin:0;">${stationMeta.inputLabel}</span>
          ${this._slotHTML(f.input, '', 'data-fslot="0"')}
          <div class="flame-status-row">
            <span class="flame-icon ${isLit ? 'lit' : ''}" id="f-flame-icon">🔥</span>
            <div class="flame-bar"><div id="f-burn" style="width:${Math.min(100, (f.burnTime / Math.max(0.1, f.burnMax)) * 100)}%"></div></div>
          </div>
          ${this._slotHTML(f.fuel, '', 'data-fslot="1"')}
          <span class="field-label" style="margin:0;">${stationMeta.fuelLabel}</span>
        </div>
        <div class="furnace-col">
          <div class="craft-arrow">→</div>
          <div class="flame-bar" style="width:92px"><div id="f-prog" style="width:${Math.min(100, (f.progress || 0) * 100)}%"></div></div>
          <span style="font-size:10.5px;color:rgba(210,224,242,0.68);">${isLit ? 'Smelting...' : 'Unlit (Idle)'}</span>
        </div>
        <div class="furnace-col">
          <span class="field-label" style="margin:0;">Smelted Output${storedXpInt > 0 ? ` · +${storedXpInt} XP` : ''}</span>
          ${this._slotHTML(f.output, f.output ? 'selected' : '', 'data-fslot="2"')}
        </div>
      </div>
      <div class="inv-grid">${invHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());
    const claimStoredXpIfTaken = (prevOutCount, nextOutCount) => {
      if (prevOutCount > nextOutCount && (f.storedXp || 0) > 0) {
        const xpAward = Math.max(1, Math.round(f.storedXp));
        f.storedXp = 0;
        this.game.player.addXP(xpAward);
        this.showToast(`Claimed +${xpAward} Smelting XP!`);
      }
    };
    const syncF = () => { f.input = fArr[0]; f.fuel = fArr[1]; f.output = fArr[2]; };

    this.elModal.querySelectorAll('[data-fslot]').forEach((el) => {
      const idx = parseInt(el.dataset.fslot, 10);
      const handleF = (isRight) => {
        // Prevent placing arbitrary items into output slot (idx === 2)
        if (idx === 2 && this.cursorItem) return;
        const prevOut = fArr[2]?.count || 0;
        this._handleSlotClick(fArr, idx, isRight);
        syncF();
        if (idx === 2) claimStoredXpIfTaken(prevOut, fArr[2]?.count || 0);
      };
      el.addEventListener('click', () => handleF(false));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); handleF(true); });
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
    const isLit = (f.burnTime || 0) > 0;
    const curKey = `${f.input?.id || 0}:${f.input?.count || 0}|${f.fuel?.id || 0}:${f.fuel?.count || 0}|${f.output?.id || 0}:${f.output?.count || 0}|${isLit ? 1 : 0}`;
    if (this._lastFurnaceKey !== curKey) {
      this._renderFurnaceModal();
      return;
    }
    const b = document.getElementById('f-burn');
    const p = document.getElementById('f-prog');
    const ic = document.getElementById('f-flame-icon');
    if (b) b.style.width = `${Math.min(100, (f.burnTime / Math.max(0.1, f.burnMax)) * 100)}%`;
    if (p) p.style.width = `${Math.min(100, (f.progress || 0) * 100)}%`;
    if (ic) ic.classList.toggle('lit', isLit);
  }

  // ---- 3. STORAGE CHEST / BARREL / BOAT WITH CHEST MODAL (27-Slot Container) ----
  _renderChestModal() {
    const key = this.openContainerKey;
    let slots = this.game.world.chests.get(key);
    if (!slots) {
      slots = new Array(27).fill(null);
      this.game.world.chests.set(key, slots);
    }
    const inv = this.game.inventory;

    let isBarrel = false;
    let isBoatChest = false;
    if (typeof key === 'string' && key.startsWith('boat_chest_')) {
      isBoatChest = true;
    } else if (typeof key === 'string' && key.includes(',')) {
      const [bx, by, bz] = key.split(',').map(Number);
      if (this.game.world?.getBlock(bx, by, bz) === B.BARREL) isBarrel = true;
    }
    const title = isBarrel ? 'Barrel' : (isBoatChest ? 'Boat with Chest' : 'Treasure & Storage Chest');
    const subLabel = isBarrel ? 'Barrel Contents (27 Slots · Shift+Click Quick Transfer)'
      : (isBoatChest ? 'Boat Chest Contents (27 Slots · Shift+Click Quick Transfer)' : 'Chest Contents (Shift+Click Quick Transfer)');

    let chestHtml = '';
    for (let i = 0; i < 27; i++) chestHtml += this._slotHTML(slots[i], '', `data-cslot="${i}"`);
    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${title}</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="btn-loot-all">Take All</button>
          <button class="modal-close" id="btn-close-modal">Close</button>
        </div>
      </div>
      <div class="field-label" style="margin:0;">${subLabel}</div>
      <div class="inv-grid">${chestHtml}</div>
      <div class="field-label" style="margin:6px 0 0 0;">Your Inventory</div>
      <div class="inv-grid">${invHtml}</div>
    `;

    const quickTransferTo = (srcArr, idx, dstArr) => {
      const st = srcArr[idx];
      if (!st) return false;
      const def = getDef(st.id);
      const maxStack = def?.stackSize || 64;
      const canMerge = (a, b) => a && b && a.id === b.id && !a.enchants && !b.enchants && !a.customName && !b.customName && a.durability == null && b.durability == null && a.dur == null && b.dur == null && !a.charged && !b.charged;
      // 1. Fill matching partial stacks first
      if (maxStack > 1) {
        for (let j = 0; j < dstArr.length && st.count > 0; j++) {
          if (canMerge(dstArr[j], st) && dstArr[j].count < maxStack) {
            const add = Math.min(maxStack - dstArr[j].count, st.count);
            dstArr[j].count += add;
            st.count -= add;
          }
        }
      }
      // 2. Fill empty slots
      for (let j = 0; j < dstArr.length && st.count > 0; j++) {
        if (!dstArr[j]) {
          dstArr[j] = { ...st };
          st.count = 0;
        }
      }
      if (st.count <= 0) srcArr[idx] = null;
      this.game.audio?.playPickup?.();
      this.refreshHotbar();
      this.renderModal();
      return true;
    };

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
      el.addEventListener('click', (e) => {
        if (e.shiftKey && !this.cursorItem) quickTransferTo(slots, idx, inv.slots);
        else this._handleSlotClick(slots, idx, false);
      });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(slots, idx, true); });
    });
    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', (e) => {
        if (e.shiftKey && !this.cursorItem) quickTransferTo(inv.slots, idx, slots);
        else this._handleSlotClick(inv.slots, idx, false);
      });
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

  // ---- 3B-2. REPAIRED ARCANE ENCHANTING TABLE & 35-ENCHANTMENT CODEX ----
  _findNearestEnchantTableKey() {
    if (this.enchantTableKey) {
      const [tx, ty, tz] = this.enchantTableKey.split(',').map(Number);
      if (this.game.world.getBlock(tx, ty, tz) === B.ENCHANT_TABLE) return this.enchantTableKey;
    }
    const p = this.game.player;
    const w = this.game.world;
    const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
    for (let dy = -2; dy <= 3; dy++) {
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -5; dx <= 5; dx++) {
          if (w.getBlock(px + dx, py + dy, pz + dz) === B.ENCHANT_TABLE) {
            return `${px + dx},${py + dy},${pz + dz}`;
          }
        }
      }
    }
    return null;
  }

  _countEnchantBookshelves(tableKey) {
    if (!tableKey) return 0;
    const [tx, ty, tz] = tableKey.split(',').map(Number);
    const w = this.game.world;
    let count = 0;
    // Authentic Minecraft 5x5 perimeter (2 blocks from table, dy = 0..1) requiring unobstructed air gap!
    for (let dy = 0; dy <= 1; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
          if (w.getBlock(tx + dx, ty + dy, tz + dz) !== B.BOOKSHELF) continue;
          const gx = tx + Math.sign(dx);
          const gz = tz + Math.sign(dz);
          const gap0 = w.getBlock(gx, ty, gz);
          const gap1 = w.getBlock(gx, ty + dy, gz);
          if (!isOpaqueBlock(gap0) && !isOpaqueBlock(gap1)) {
            count++;
            if (count >= 15) return 15;
          }
        }
      }
    }
    return count;
  }

  _renderEnchantModal() {
    const inv = this.game.inventory;
    const p = this.game.player;
    const tableKey = this._findNearestEnchantTableKey();
    const atTable = Boolean(this.enchantAtTable && tableKey) || Boolean(tableKey);
    const shelves = atTable ? this._countEnchantBookshelves(tableKey) : 0;
    const maxOfferPreview = shelves >= 15 ? 30 : Math.max(8, shelves * 2);

    const gear = this.enchantGearSlot;
    const lapis = this.enchantLapisSlot;
    const lapisCount = (lapis && lapis.id === ITEM.LAPIS) ? lapis.count : 0;
    const offers = (atTable && gear) ? generateEnchantTableOffers(gear, shelves, this.enchantSeed) : null;

    let tableStatus = '';
    if (!atTable) {
      tableStatus = 'Codex Reference Mode — right-click a placed Enchanting Table in the world to enchant with Lapis Lazuli.';
    } else if (!gear) {
      tableStatus = 'Place an unenchanted Weapon, Tool, Armor piece, Bow, Crossbow, Trident, or Fishing Rod in the Gear slot.';
    } else if (isItemEnchanted(gear)) {
      tableStatus = 'This item is already enchanted — use a Forged Iron Anvil to add Enchanted Books, upgrade tiers, or combine gear!';
    } else if (!offers) {
      const equipKind = getItemEquipKind(gear.id);
      if (equipKind === 'shears' || equipKind === 'flint_steel' || equipKind === 'shield') {
        tableStatus = `${getDef(gear.id)?.name || 'This item'} is Anvil-only for enchantments — combine with Enchanted Books on a Forged Iron Anvil!`;
      } else {
        tableStatus = 'This item cannot be enchanted on the Enchanting Table.';
      }
    }

    const offersHtml = offers
      ? offers.map((o, idx) => {
          const hasLvl = p.creative || p.xpLevel >= o.reqLevel;
          const hasLapis = p.creative || lapisCount >= o.lapisCost;
          const canPick = hasLvl && hasLapis;
          const clueBonus = Object.keys(o.enchants).length > 1 ? ' + ?' : '';
          return `
            <button class="enchant-offer-row ${canPick ? 'ready' : ''}" data-ench-offer="${idx}" ${canPick ? '' : 'disabled'}>
              <div class="offer-left">
                <span class="offer-slot-num">${o.slot}</span>
                <div>
                  <div class="offer-clue">${o.clueLabel}${clueBonus}</div>
                  <div class="offer-cost">
                    Cost: <b>${o.lapisCost} Lapis</b> + <b>${o.levelCost} Lv</b>
                    ${!hasLapis ? ' · <span style="color:#ff9b9b">Need Lapis</span>' : (!hasLvl ? ` · <span style="color:#ff9b9b">Needs Lv ${o.reqLevel}</span>` : '')}
                  </div>
                </div>
              </div>
              <span class="offer-req-badge ${hasLvl ? 'met' : ''}">Lv ${o.reqLevel}</span>
            </button>`;
        }).join('')
      : `<div class="enchant-empty-note">${tableStatus}</div>`;

    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    const codexHtml = ENCHANT_LIST.map((e, idx) => {
      const conf = e.conflicts.length ? ` · ⚠ Conflicts: ${e.conflicts.map((cid) => ENCHANTS[cid]?.name || cid).join(', ')}` : '';
      const badge = e.treasureOnly
        ? '<span class="codex-tag treasure">Treasure</span>'
        : (e.tableItems.length === 0 ? '<span class="codex-tag anvil">Anvil-Only</span>' : '');
      return `
        <div class="codex-card">
          <div><strong>${idx + 1}. ${e.name}</strong> <span style="color:#a7f96e;font-family:monospace;">I–${e.maxLevel}</span> ${badge}</div>
          <div style="color:rgba(226,234,246,0.82);margin-top:2px;">${e.desc}</div>
          <div class="codex-meta">Fits: ${e.appliesTo.join(', ')}${conf}</div>
        </div>`;
    }).join('');

    this.elModal.innerHTML = `
      <div class="modal-header">
        <h2>${atTable ? 'Arcane Enchanting Table' : 'Complete 35-Enchantment Codex'}</h2>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          ${atTable ? `<span class="shelf-power-pill">Bookshelves: ${shelves}/15 · Max Offer Lv ${maxOfferPreview}</span>` : ''}
          <span class="xp-lvl-pill" style="font-size:12px;">XP LV ${p.xpLevel} / ${MAX_XP_LEVEL}</span>
          <button class="modal-close" id="btn-close-modal">Close (Esc)</button>
        </div>
      </div>

      ${atTable ? `
        <div class="enchant-table-layout">
          <div class="enchant-inputs-panel">
            <div class="enchant-slot-box">
              <span class="field-label" style="margin:0;">Gear Slot</span>
              ${this._slotHTML(this.enchantGearSlot, this.enchantGearSlot ? 'selected' : '', 'data-et-gear="1"', 'GEAR')}
            </div>
            <div class="enchant-slot-box">
              <span class="field-label" style="margin:0;">Lapis Lazuli</span>
              ${this._slotHTML(this.enchantLapisSlot, lapisCount > 0 ? 'selected' : '', 'data-et-lapis="1"', 'LAPIS')}
            </div>
            <div style="font-size:10.5px;color:rgba(205,218,238,0.72);line-height:1.35;text-align:center;">
              Place up to <b>15 Bookshelves</b> 1 block away with air gap to unlock Lv 30 offers.<br/>
              Shift-click inventory items to load quickly.
            </div>
          </div>
          <div class="enchant-offers-panel">
            <div class="field-label" style="margin:0 0 6px;">Choose Enchantment Offer (Spends 1–3 Lapis & 1–3 Levels)</div>
            <div class="enchant-offers-list">${offersHtml}</div>
          </div>
        </div>
        <div class="inv-grid">${invHtml}</div>
      ` : `
        <div class="alchemy-banner">
          <div>
            <strong>All 35 Enchantments</strong> · Craft an <b>Enchanting Table</b> (4 Obsidian + 2 Diamonds + 1 Book) with Bookshelves & <b>Lapis Lazuli</b>, or combine Enchanted Books from <b>Mineshaft Libraries</b>, <b>Librarians</b>, <b>Fishing</b>, and <b>Structures</b> on a <b>Forged Iron Anvil</b>!
          </div>
        </div>
      `}

      <div>
        <div class="field-label" style="margin:0 0 6px 0;">All 35 Enchantments (${ENCHANT_LIST.length} Total · 7 Conflict Groups)</div>
        <div class="codex-grid">${codexHtml}</div>
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    if (atTable) {
      const etSlots = [this.enchantGearSlot, this.enchantLapisSlot];
      const syncEt = () => {
        this.enchantGearSlot = etSlots[0];
        this.enchantLapisSlot = etSlots[1];
      };
      const gearEl = this.elModal.querySelector('[data-et-gear]');
      const lapisEl = this.elModal.querySelector('[data-et-lapis]');
      if (gearEl) {
        gearEl.addEventListener('click', () => {
          if (this.cursorItem && this.cursorItem.id === ITEM.LAPIS) {
            this.showToast('Place Lapis Lazuli in the Lapis slot!');
            return;
          }
          this._handleSlotClick(etSlots, 0, false);
          syncEt();
          this.renderModal();
        });
        gearEl.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this._handleSlotClick(etSlots, 0, true);
          syncEt();
          this.renderModal();
        });
      }
      if (lapisEl) {
        lapisEl.addEventListener('click', () => {
          if (this.cursorItem && this.cursorItem.id !== ITEM.LAPIS) {
            this.showToast('Only Lapis Lazuli fits in the Lapis slot!');
            return;
          }
          this._handleSlotClick(etSlots, 1, false);
          syncEt();
          this.renderModal();
        });
        lapisEl.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (this.cursorItem && this.cursorItem.id !== ITEM.LAPIS) return;
          this._handleSlotClick(etSlots, 1, true);
          syncEt();
          this.renderModal();
        });
      }

      this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
        const idx = parseInt(el.dataset.inv, 10);
        el.addEventListener('click', (e) => {
          if (e.shiftKey && !this.cursorItem && inv.slots[idx]) {
            const st = inv.slots[idx];
            if (st.id === ITEM.LAPIS) {
              if (!this.enchantLapisSlot) {
                this.enchantLapisSlot = st;
                inv.slots[idx] = null;
              } else if (this.enchantLapisSlot.id === ITEM.LAPIS && this.enchantLapisSlot.count < 64) {
                const move = Math.min(st.count, 64 - this.enchantLapisSlot.count);
                this.enchantLapisSlot.count += move;
                st.count -= move;
                if (st.count <= 0) inv.slots[idx] = null;
              }
              this.refreshHotbar();
              this.renderModal();
              return;
            } else if (!this.enchantGearSlot && getItemEquipKind(st.id)) {
              this.enchantGearSlot = st;
              inv.slots[idx] = null;
              this.refreshHotbar();
              this.renderModal();
              return;
            }
          }
          this._handleSlotClick(inv.slots, idx, false);
        });
        el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(inv.slots, idx, true); });
      });

      this.elModal.querySelectorAll('[data-ench-offer]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!offers || !this.enchantGearSlot) return;
          const o = offers[parseInt(btn.dataset.enchOffer, 10)];
          if (!o) return;
          const curLapis = (this.enchantLapisSlot && this.enchantLapisSlot.id === ITEM.LAPIS) ? this.enchantLapisSlot.count : 0;
          if (!p.creative && p.xpLevel < o.reqLevel) {
            this.showToast(`Requires XP Level ${o.reqLevel}!`);
            return;
          }
          if (!p.creative && curLapis < o.lapisCost) {
            this.showToast(`Requires ${o.lapisCost} Lapis Lazuli!`);
            return;
          }
          this.enchantGearSlot.enchants = { ...o.enchants };
          if (!p.creative) {
            p.xpLevel = Math.max(0, p.xpLevel - o.levelCost);
            this.enchantLapisSlot.count -= o.lapisCost;
            if (this.enchantLapisSlot.count <= 0) this.enchantLapisSlot = null;
          }
          this.enchantSeed = ((this.enchantSeed * 1664525 + 1013904223) >>> 0) || 1;
          this.game.audio.playDiscovery();
          const gained = Object.entries(o.enchants).map(([k, v]) => formatEnchantLabel(k, v)).join(', ');
          this.showToast(`Enchanted: ${gained}! (-${p.creative ? 0 : o.levelCost} Lv, -${p.creative ? 0 : o.lapisCost} Lapis)`);
          this.refreshHotbar();
          this.renderModal();
        });
      });
    }
  }

  // ---- 3B-3. BRAND-NEW FORGED IRON ANVIL MODAL ----
  _renderAnvilModal() {
    const inv = this.game.inventory;
    const p = this.game.player;
    const world = this.game.world;

    let stageLabel = 'Intact';
    let stageCls = 'intact';
    if (this.anvilKey) {
      const [ax, ay, az] = this.anvilKey.split(',').map(Number);
      const ab = world.getBlock(ax, ay, az);
      if (ab === B.ANVIL_CHIPPED) { stageLabel = 'Chipped'; stageCls = 'chipped'; }
      else if (ab === B.ANVIL_DAMAGED) { stageLabel = 'Damaged'; stageCls = 'damaged'; }
    }

    const op = computeAnvilOperation(this.anvilTarget, this.anvilSacrifice, this.anvilRename, p.creative);
    const canTake = op.ok && (p.creative || p.xpLevel >= op.cost);
    const defaultName = this.anvilTarget ? formatItemDisplayName(this.anvilTarget) : '';

    let statusHtml = '';
    if (op.ok) {
      const costStr = p.creative ? `Cost: ${op.cost} Lv (Creative Free)` : `Enchantment Cost: ${op.cost} Level${op.cost === 1 ? '' : 's'}`;
      const affordCls = canTake ? 'ok' : 'need-xp';
      statusHtml = `<div class="anvil-cost-pill ${affordCls}">${costStr}${!canTake ? ` (You have Lv ${p.xpLevel})` : ''}</div>`;
    } else if (op.tooExpensive) {
      statusHtml = `<div class="anvil-cost-pill too-expensive">Too Expensive! (${op.cost} Lv > 39 Cap)</div>`;
    } else if (this.anvilTarget && (this.anvilSacrifice || this.anvilRename.trim())) {
      statusHtml = `<div class="anvil-reject-banner">✕ ${op.reason}</div>`;
    } else {
      statusHtml = `<div class="anvil-hint">Place gear in Slot 1 + Enchanted Book, matching item, or repair material in Slot 2 — or type a custom name.</div>`;
    }

    let invHtml = '';
    for (let i = 9; i < 36; i++) invHtml += this._slotHTML(inv.slots[i], '', `data-inv="${i}"`);
    for (let i = 0; i < 9; i++) invHtml += this._slotHTML(inv.slots[i], i === inv.selected ? 'selected' : '', `data-inv="${i}"`, i + 1);

    this.elModal.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <h2>Forged Iron Anvil</h2>
          <span class="anvil-stage-badge ${stageCls}">Condition: ${stageLabel}</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="xp-lvl-pill" style="font-size:12px;">XP LV ${p.xpLevel} / ${MAX_XP_LEVEL}</span>
          <button class="modal-close" id="btn-close-modal">Close (Esc)</button>
        </div>
      </div>

      <div class="anvil-layout">
        <div class="anvil-rename-row">
          <span class="field-label" style="margin:0;white-space:nowrap;">Item Name</span>
          <input id="anvil-rename-input" class="text-input" maxlength="32"
            placeholder="${defaultName ? defaultName.replace(/"/g, '&quot;') : 'Rename item (+1 Lv)...'}"
            value="${(this.anvilRename || '').replace(/"/g, '&quot;')}"
            ${this.anvilTarget ? '' : 'disabled'} />
        </div>

        <div class="anvil-slots-row">
          <div class="anvil-slot-col">
            <span class="field-label" style="margin:0;">Target Item</span>
            ${this._slotHTML(this.anvilTarget, this.anvilTarget ? 'selected' : '', 'data-anvil-slot="0"', 'IN 1')}
          </div>
          <div class="anvil-op-sym">+</div>
          <div class="anvil-slot-col">
            <span class="field-label" style="margin:0;">Sacrifice / Book / Material</span>
            ${this._slotHTML(this.anvilSacrifice, this.anvilSacrifice ? 'selected' : '', 'data-anvil-slot="1"', 'IN 2')}
          </div>
          <div class="anvil-op-sym ${op.tooExpensive || (!op.ok && this.anvilTarget && this.anvilSacrifice) ? 'blocked' : ''}">→</div>
          <div class="anvil-slot-col">
            <span class="field-label" style="margin:0;">Result Output</span>
            <div id="anvil-out-host">
              ${this._slotHTML(op.ok ? op.result : null, canTake ? 'selected anvil-ready' : '', 'data-anvil-out="1"', 'OUT')}
            </div>
          </div>
        </div>

        <div id="anvil-status-host">${statusHtml}</div>
      </div>

      <div class="field-label" style="margin:0;">Backpack & Hotbar (Click or Shift-Click to load Anvil slots · Supports Shears, Flint & Steel, Trident, Fishing Rod & all 35 Enchants)</div>
      <div class="inv-grid">${invHtml}</div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    const aSlots = [this.anvilTarget, this.anvilSacrifice];
    const syncAnvil = () => {
      this.anvilTarget = aSlots[0];
      this.anvilSacrifice = aSlots[1];
    };

    const bindAnvilOutput = () => {
      const outEl = this.elModal.querySelector('[data-anvil-out]');
      if (!outEl) return;
      outEl.addEventListener('click', () => {
        const curOp = computeAnvilOperation(this.anvilTarget, this.anvilSacrifice, this.anvilRename, p.creative);
        if (!curOp.ok) {
          if (curOp.reason) this.showToast(curOp.reason);
          return;
        }
        if (!p.creative && p.xpLevel < curOp.cost) {
          this.showToast(`Needs XP Level ${curOp.cost} (You are Lv ${p.xpLevel})`);
          return;
        }
        if (!p.creative) p.xpLevel = Math.max(0, p.xpLevel - curOp.cost);
        // Consume inputs
        this.anvilTarget = null;
        if (this.anvilSacrifice && curOp.consumedSacrificeCount > 0) {
          this.anvilSacrifice.count -= curOp.consumedSacrificeCount;
          if (this.anvilSacrifice.count <= 0) this.anvilSacrifice = null;
        }
        this.anvilRename = '';

        // Deliver output stack
        if (!this.cursorItem) {
          this._returnStackSafe(curOp.result);
        } else {
          this._returnStackSafe(curOp.result);
        }

        // Authentic 12% Anvil wear degradation per completed operation (Survival)
        let brokeAnvil = false;
        if (!p.creative && this.anvilKey && Math.random() < 0.12) {
          const [ax, ay, az] = this.anvilKey.split(',').map(Number);
          const curB = world.getBlock(ax, ay, az);
          const curMeta = world.getMeta(ax, ay, az);
          if (curB === B.ANVIL) {
            world.setBlock(ax, ay, az, B.ANVIL_CHIPPED, true, curMeta);
            this.showToast('The Anvil became Chipped!');
          } else if (curB === B.ANVIL_CHIPPED) {
            world.setBlock(ax, ay, az, B.ANVIL_DAMAGED, true, curMeta);
            this.showToast('The Anvil became Damaged!');
          } else if (curB === B.ANVIL_DAMAGED) {
            world.setBlock(ax, ay, az, B.AIR, true, 0);
            brokeAnvil = true;
          }
        }

        if (brokeAnvil) {
          this.game.audio.playAnvilBreak?.();
          this.showToast('The Anvil shattered from wear!');
          this.closeModal();
          return;
        }
        this.game.audio.playAnvilUse?.();
        this.showToast(`Forged ${formatItemDisplayName(curOp.result)}! (-${p.creative ? 0 : curOp.cost} XP Lv)`);
        this.refreshHotbar();
        this.renderModal();
      });
    };
    bindAnvilOutput();

    // Live Rename input updates preview without losing input focus!
    const renameInp = this.elModal.querySelector('#anvil-rename-input');
    if (renameInp) {
      renameInp.addEventListener('keydown', (e) => e.stopPropagation());
      renameInp.addEventListener('input', (e) => {
        this.anvilRename = e.target.value;
        const liveOp = computeAnvilOperation(this.anvilTarget, this.anvilSacrifice, this.anvilRename, p.creative);
        const liveTake = liveOp.ok && (p.creative || p.xpLevel >= liveOp.cost);
        const outHost = this.elModal.querySelector('#anvil-out-host');
        const statusHost = this.elModal.querySelector('#anvil-status-host');
        if (outHost) {
          outHost.innerHTML = this._slotHTML(liveOp.ok ? liveOp.result : null, liveTake ? 'selected anvil-ready' : '', 'data-anvil-out="1"', 'OUT');
          bindAnvilOutput();
        }
        if (statusHost) {
          if (liveOp.ok) {
            const cStr = p.creative ? `Cost: ${liveOp.cost} Lv (Creative Free)` : `Enchantment Cost: ${liveOp.cost} Level${liveOp.cost === 1 ? '' : 's'}`;
            statusHost.innerHTML = `<div class="anvil-cost-pill ${liveTake ? 'ok' : 'need-xp'}">${cStr}${!liveTake ? ` (You have Lv ${p.xpLevel})` : ''}</div>`;
          } else if (liveOp.tooExpensive) {
            statusHost.innerHTML = `<div class="anvil-cost-pill too-expensive">Too Expensive! (${liveOp.cost} Lv > 39 Cap)</div>`;
          } else if (this.anvilTarget && (this.anvilSacrifice || this.anvilRename.trim())) {
            statusHost.innerHTML = `<div class="anvil-reject-banner">✕ ${liveOp.reason}</div>`;
          } else {
            statusHost.innerHTML = `<div class="anvil-hint">Place gear in Slot 1 + Enchanted Book, matching item, or repair material in Slot 2 — or type a custom name.</div>`;
          }
        }
      });
    }

    this.elModal.querySelectorAll('[data-anvil-slot]').forEach((el) => {
      const idx = parseInt(el.dataset.anvilSlot, 10);
      el.addEventListener('click', () => { this._handleSlotClick(aSlots, idx, false); syncAnvil(); if (idx === 0) this.anvilRename = ''; this.renderModal(); });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(aSlots, idx, true); syncAnvil(); if (idx === 0) this.anvilRename = ''; this.renderModal(); });
    });

    this.elModal.querySelectorAll('[data-inv]').forEach((el) => {
      const idx = parseInt(el.dataset.inv, 10);
      el.addEventListener('click', (e) => {
        if (e.shiftKey && !this.cursorItem && inv.slots[idx]) {
          if (!this.anvilTarget) {
            this.anvilTarget = inv.slots[idx];
            inv.slots[idx] = null;
            this.anvilRename = '';
            this.refreshHotbar();
            this.renderModal();
            return;
          } else if (!this.anvilSacrifice) {
            this.anvilSacrifice = inv.slots[idx];
            inv.slots[idx] = null;
            this.refreshHotbar();
            this.renderModal();
            return;
          }
        }
        this._handleSlotClick(inv.slots, idx, false);
      });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); this._handleSlotClick(inv.slots, idx, true); });
    });
  }

  // ---- 3C. INDIVIDUALIZED 13-PROFESSION VILLAGER TRADING MODAL ----
  _renderTradeModal() {
    const inv = this.game.inventory;
    const p = this.game.player;
    const v = this.tradeVillager || { name: 'Villager', profession: 'farmer', offers: [], xp: 0, tier: 1 };
    const profId = v.profession || 'farmer';
    const profMeta = VILLAGER_PROFESSIONS[profId] || VILLAGER_PROFESSIONS.farmer;
    const tierInfo = getVillagerTierInfo(v.xp || 0);
    v.tier = tierInfo.level;
    const emeralds = inv.countOf(ITEM.EMERALD);

    const offers = Array.isArray(v.offers) ? v.offers : [];
    const unlockedOffers = offers.filter((o) => (o.tier || 1) <= tierInfo.level);
    const repScore = getVillagerRepScore(v.rep);
    const isHostile = v.rep ? ((v.rep.minorNeg || 0) + (v.rep.majorNeg || 0) * 2) >= 20 : false;
    const nextTierXp = tierInfo.level >= 5 ? tierInfo.minXp : tierInfo.nextXp;
    const tierProgPct = tierInfo.level >= 5
      ? 100
      : Math.max(0, Math.min(100, Math.round(((v.xp || 0) - tierInfo.minXp) / Math.max(1, nextTierXp - tierInfo.minXp) * 100)));

    let repBannerHtml = '';
    if (isHostile) {
      repBannerHtml = `<div class="trade-rep-banner hostile">⚠ Reputation Penalized (${repScore}) — Prices Raised! Attacking or killing villagers inflates village prices.</div>`;
    } else if (repScore < 0) {
      repBannerHtml = `<div class="trade-rep-banner warn">⚠ Village Gossip Warning (${repScore}) — Prices slightly elevated.</div>`;
    } else if (repScore >= 8) {
      repBannerHtml = `<div class="trade-rep-banner friendly">★ Trusted Trader (+${repScore}) — Enjoy fair-trade discounts!</div>`;
    }

    const rowsHtml = unlockedOffers.length === 0
      ? `<div style="padding:18px;text-align:center;color:rgba(215,224,238,0.72);font-size:12.5px;">
          ${profId === 'nitwit'
            ? 'This Nitwit refuses to trade or hold a profession.'
            : (profId === 'unemployed'
              ? 'This Villager is Unemployed. Place an unclaimed Job Site block nearby to assign a profession!'
              : 'No trade offers available.')}
        </div>`
      : unlockedOffers.map((o) => {
          const idx = offers.indexOf(o);
          const adj = getAdjustedTradePrice(o, v);
          const soldOut = (o.uses || 0) >= (o.maxUses || 12);
          const cost1Def = getDef(o.giveId);
          const cost2Def = o.give2Id ? getDef(o.give2Id) : null;
          const outStack = o.getStack || { id: o.getId, count: o.getQty || 1 };
          const have1 = inv.countOf(o.giveId);
          const have2 = o.give2Id ? inv.countOf(o.give2Id) : 0;
          const canAfford = !soldOut && have1 >= adj.adjusted && (!o.give2Id || have2 >= (o.give2Qty || 1));

          const priceHtml = adj.isInflated
            ? `<s class="price-old">${adj.base}</s> <span class="price-inflated">${adj.adjusted}×</span>`
            : (adj.isDiscounted
              ? `<s class="price-old">${adj.base}</s> <span class="price-discount">${adj.adjusted}×</span>`
              : `<span>${adj.adjusted}×</span>`);

          const outEnch = (outStack.id !== ITEM.ENCHANTED_BOOK && isItemEnchanted(outStack))
            ? `<span class="trade-ench-tag">${Object.entries(outStack.enchants).map(([k, lv]) => formatEnchantLabel(k, lv)).join(', ')}</span>`
            : '';

          return `
            <div class="trade-row ${canAfford ? 'affordable' : ''} ${soldOut ? 'sold-out' : ''}">
              <div class="trade-pair">
                <span class="trade-tier-tag">T${o.tier || 1}</span>
                <span class="trade-item">
                  <img src="${this.game.atlas.getIconDataURL(o.giveId)}" />
                  <span>${priceHtml} ${cost1Def?.name || 'Item'}</span>
                  <span style="font-size:10.5px;font-weight:600;color:${have1 >= adj.adjusted ? '#8ff0b3' : '#ff9990'};">(${have1})</span>
                </span>
                ${cost2Def ? `
                  <span style="opacity:0.6;font-weight:700;">+</span>
                  <span class="trade-item">
                    <img src="${this.game.atlas.getIconDataURL(o.give2Id)}" />
                    <span>${o.give2Qty || 1}× ${cost2Def.name}</span>
                    <span style="font-size:10.5px;font-weight:600;color:${have2 >= (o.give2Qty || 1) ? '#8ff0b3' : '#ff9990'};">(${have2})</span>
                  </span>
                ` : ''}
                <span class="craft-arrow" style="font-size:16px;">${soldOut ? '<span class="trade-soldout-x">✕</span>' : '→'}</span>
                <span class="trade-item ${isItemEnchanted(outStack) || outStack.id === ITEM.ENCHANTED_BOOK ? 'ench-out' : ''}">
                  <img src="${this.game.atlas.getIconDataURL(outStack.id)}" />
                  <span>${o.getQty || outStack.count || 1}× ${formatItemDisplayName(outStack)} ${outEnch}</span>
                </span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="trade-stock-tag ${soldOut ? 'empty' : ''}">${soldOut ? 'SOLD OUT' : `${(o.maxUses || 12) - (o.uses || 0)}/${o.maxUses || 12}`}</span>
                <button class="craft-btn" data-trade="${idx}" ${canAfford ? '' : 'disabled'}>${soldOut ? 'Out' : 'Trade'}</button>
              </div>
            </div>`;
        }).join('');

    this.elModal.innerHTML = `
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <h2>${profMeta.name} · ${tierInfo.name}</h2>
          <span class="villager-tier-pill">Tier ${tierInfo.level}/5${v.locked ? ' · Locked' : ''}</span>
        </div>
        <button class="modal-close" id="btn-close-modal">Close</button>
      </div>
      <div class="trade-top-bar">
        <div class="villager-xp-wrap">
          <span style="font-size:11px;color:#cbd5e1;">Merchant XP: <b>${v.xp || 0}</b>${tierInfo.level < 5 ? ` / ${nextTierXp} (${VILLAGER_TIERS[tierInfo.level]?.name})` : ' (MASTER)'}</span>
          <div class="villager-xp-track"><div class="villager-xp-fill" style="width:${tierProgPct}%"></div></div>
        </div>
        <div class="hud-pill glass" style="padding:5px 11px;">
          <img src="${this.game.atlas.getIconDataURL(ITEM.EMERALD)}" style="width:18px;height:18px;image-rendering:pixelated;" />
          <span>Emeralds: ${emeralds}</span>
        </div>
      </div>
      ${repBannerHtml}
      <div class="trade-list">${rowsHtml}</div>
      <div style="font-size:11px;color:rgba(195,212,235,0.68);text-align:center;">
        Each villager has unique profession-locked trades. Sold-out offers restock up to 2× per in-game day when the villager visits its Job Site.
      </div>
    `;

    this.elModal.querySelector('#btn-close-modal').addEventListener('click', () => this.closeModal());

    this.elModal.querySelectorAll('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const o = offers[parseInt(btn.dataset.trade, 10)];
        if (!o || (o.uses || 0) >= (o.maxUses || 12)) return;
        const adj = getAdjustedTradePrice(o, v);
        if (inv.countOf(o.giveId) < adj.adjusted) return;
        if (o.give2Id && inv.countOf(o.give2Id) < (o.give2Qty || 1)) return;

        // Build clean cloned output stack preserving enchantments & durability
        const srcStack = o.getStack || { id: o.getId, count: o.getQty || 1 };
        const outClone = {
          ...srcStack,
          count: o.getQty || srcStack.count || 1,
          enchants: srcStack.enchants ? { ...srcStack.enchants } : undefined,
        };
        const maxD = getEffectiveMaxDurability(outClone.id);
        if (maxD > 0 && outClone.durability == null) outClone.durability = maxD;

        if (!inv.addStack(outClone)) {
          this.showToast('Inventory full — clear a slot first');
          return;
        }
        inv.remove(o.giveId, adj.adjusted);
        if (o.give2Id) inv.remove(o.give2Id, o.give2Qty || 1);

        o.uses = (o.uses || 0) + 1;
        if (o.uses >= (o.maxUses || 12)) o.demand = Math.min(16, (o.demand || 0) + 1);
        v.locked = true;
        const prevTier = getVillagerTierInfo(v.xp || 0).level;
        v.xp = (v.xp || 0) + (o.xp || 3);
        const nextTier = getVillagerTierInfo(v.xp).level;
        v.tier = nextTier;
        if (v.rep) v.rep.minorPos = Math.min(25, (v.rep.minorPos || 0) + 3);

        // Award player 1-4 XP orbs per completed trade
        p.addXP(1 + ((Math.random() * 4) | 0));
        this.game.audio.playCraft();
        if (nextTier > prevTier) {
          this.game.audio.playDiscovery();
          this.showToast(`${profMeta.name} leveled up to ${getVillagerTierInfo(v.xp).name}! New offers unlocked!`);
        } else {
          this.showToast(`Traded for ${outClone.count}× ${formatItemDisplayName(outClone)}!`);
        }
        this.refreshHotbar();
        this.renderModal();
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
    if (s.type === STRUCT_TYPE.OCEAN_MONUMENT) {
      const tx = s.x, tz = s.z + 24;
      const tcx = Math.floor(tx / 16), tcz = Math.floor(tz / 16);
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) world.generateChunk(tcx + dx, tcz + dz);
      }
      p.teleportTo(tx, SEA_LEVEL + 2, tz);
      p.yaw = Math.PI;
      p.pitch = -0.22;
      this.closeModal();
      this.showToast(`Arrived at ${s.type}!`);
      return true;
    }
    const zOff = (s.type === STRUCT_TYPE.VILLAGE || s.type === STRUCT_TYPE.DESERT_VILLAGE) ? 14
      : s.type === STRUCT_TYPE.WOODLAND_MANSION ? 22
      : s.type === STRUCT_TYPE.PYRAMID ? 15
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
            ${span}×${span}m Atlas · <span style="color:#4ade80">Village</span> · <span style="color:#38bdf8">Mine</span> · <span style="color:#fbbf24">Pyramid</span> · <span style="color:#a855f7">Mansion</span> · <span style="color:#2dd4bf">Monument</span> · <span style="color:#f472b6">Shrine</span>
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;justify-content:center;">
            <button class="btn-secondary" id="btn-find-village" style="border-color:rgba(74,222,128,0.5);color:#9ef5bd;">Village</button>
            <button class="btn-secondary" id="btn-find-mine" style="border-color:rgba(56,189,248,0.5);color:#bae6fd;">Mine</button>
            <button class="btn-secondary" id="btn-find-pyramid" style="border-color:rgba(251,191,36,0.5);color:#fde68a;">Pyramid</button>
            <button class="btn-secondary" id="btn-find-mansion" style="border-color:rgba(168,85,247,0.55);color:#e9d5ff;">Mansion</button>
            <button class="btn-secondary" id="btn-find-monument" style="border-color:rgba(45,212,191,0.55);color:#99f6e4;">Monument</button>
            <button class="btn-secondary" id="btn-find-witchhut" style="border-color:rgba(192,132,252,0.5);color:#e9d5ff;">Witch Hut</button>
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
        if (pt.isDeepOcean || (pt.isOcean && pt.height <= SEA_LEVEL - 14)) {
          r = 16; g = 58; b = 122; // Deep Ocean basin
        } else if (pt.isOcean) {
          r = pt.info.waterColor[0] * 215;
          g = pt.info.waterColor[1] * 215;
          b = pt.info.waterColor[2] * 215;
        } else {
          const bid = pt.biomeId;
          if (bid === 2) { r = 228; g = 196; b = 122; }      // Desert (Sunlit Sand)
          else if (bid === 1) { r = 216; g = 228; b = 244; } // Snowy Peaks
          else if (bid === 6) { r = 88; g = 56; b = 42; }    // Volcanic / Dark-Brown Mining Biome
          else if (bid === 3) { r = 232; g = 152; b = 188; } // Sakura Grove
          else if (bid === 7) { r = 64; g = 114; b = 82; }   // Witchwood Mire
          else if (bid === 8) { r = 204; g = 140; b = 72; }  // Red Badlands
          else if (bid === 5) { r = 56; g = 178; b = 166; }  // Azure Lagoon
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

    // Draw minor markers first, then major landmarks (Village, Pyramid, Mansion, Monument) cleanly on top
    const isMajorStruct = (s) => {
      const meta = STRUCT_META[s.type];
      return meta?.category === 'village' || s.type === STRUCT_TYPE.WOODLAND_MANSION || s.type === STRUCT_TYPE.OCEAN_MONUMENT || s.type === STRUCT_TYPE.PYRAMID;
    };
    const drawOrder = [...allNearby].sort((a, b) => (isMajorStruct(a) ? 1 : 0) - (isMajorStruct(b) ? 1 : 0));
    for (const s of drawOrder) {
      const mx = (s.x - px0) / scale;
      const my = (s.z - pz0) / scale;
      if (mx >= 4 && mx <= SIZE - 4 && my >= 4 && my <= SIZE - 4) {
        const meta = STRUCT_META[s.type];
        ctx.fillStyle = meta?.color || '#ffd966';
        ctx.strokeStyle = '#0f1318';
        ctx.lineWidth = 1.25;
        const isMajor = isMajorStruct(s);
        const rad = isMajor ? 5.0 : 3.1;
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
    this.elModal.querySelector('#btn-find-pyramid').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.PYRAMID], 26);
      if (!this._travelToStruct(s)) this.showToast('No Desert Pyramid found nearby!');
    });
    this.elModal.querySelector('#btn-find-mansion').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.WOODLAND_MANSION], 32);
      if (!this._travelToStruct(s)) this.showToast('No Woodland Mansion found within search radius!');
    });
    this.elModal.querySelector('#btn-find-monument').addEventListener('click', () => {
      const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [STRUCT_TYPE.OCEAN_MONUMENT], 32);
      if (!this._travelToStruct(s)) this.showToast('No Ocean Monument found within search radius!');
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
    const curDiff = this.game.difficulty === DIFFICULTY.HARD ? DIFFICULTY.HARD : DIFFICULTY.NORMAL;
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
          <div class="field-label">Difficulty Mode (Normal / Hard)</div>
          <div class="seg-group" id="pause-diff-seg">
            <button class="seg-btn ${curDiff === DIFFICULTY.NORMAL ? 'active' : ''}" id="set-diff-normal">Normal</button>
            <button class="seg-btn ${curDiff === DIFFICULTY.HARD ? 'active hard-btn' : ''}" id="set-diff-hard">Hard</button>
          </div>
          <div style="font-size:10.5px;color:rgba(210,222,240,0.72);margin-top:2px;">
            ${curDiff === DIFFICULTY.HARD
              ? 'Hard: 1.5× mob damage, lethal starvation, Zombies break wooden doors, 15s Cave Spider Poison, 100% Villager infection.'
              : 'Normal: Standard mob damage, starvation stops at 0.5 heart, 7s Cave Spider Poison, 50% Villager infection.'}
          </div>
        </div>

        <div class="setting-item">
          <div class="field-label">Game Mode</div>
          <div class="seg-group">
            <button class="seg-btn ${!p.creative ? 'active' : ''}" id="set-survival">Survival</button>
            <button class="seg-btn ${p.creative ? 'active' : ''}" id="set-creative">Creative (Fly)</button>
          </div>
          <div class="field-label" style="margin-top:6px;">Graphics Preset</div>
          <div class="seg-group tri">
            ${['ultra', 'high', 'performance'].map((q) =>
              `<button class="seg-btn ${s.quality === q ? 'active' : ''}" data-set-qual="${q}">${q}</button>`
            ).join('')}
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
    this.elModal.querySelector('#set-diff-normal').addEventListener('click', () => { this.game.setDifficulty(DIFFICULTY.NORMAL, true); this.renderModal(); });
    this.elModal.querySelector('#set-diff-hard').addEventListener('click', () => { this.game.setDifficulty(DIFFICULTY.HARD, true); this.renderModal(); });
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
            <span>Difficulty: <b>${(this.game.difficulty || 'normal').toUpperCase()}</b></span>
            <span>Weather: <b>${(world.weather?.state || 'clear').toUpperCase()}</b></span>
          </div>
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">Weather, Difficulty & XP Controls</div>
          <div class="dev-btn-row">
            <button class="btn-secondary ${(world.weather?.state || 'clear') === 'clear' ? 'active' : ''}" data-dev-weather="clear">Clear</button>
            <button class="btn-secondary ${world.weather?.state === 'rain' ? 'active' : ''}" data-dev-weather="rain">Rain</button>
            <button class="btn-secondary ${world.weather?.state === 'thunder' ? 'active' : ''}" data-dev-weather="thunder">Thunderstorm</button>
            <button class="btn-secondary" id="dev-diff-normal" style="border-color:rgba(148,163,184,0.5);">Normal</button>
            <button class="btn-secondary" id="dev-diff-hard" style="border-color:rgba(248,113,113,0.55);color:#fca5a5;">Hard</button>
          </div>
          <div class="dev-btn-row" style="margin-top:2px;">
            <button class="btn-secondary" id="dev-xp-10">+10 XP Lv</button>
            <button class="btn-secondary" id="dev-xp-30">Set Lv 30</button>
            <button class="btn-secondary" id="dev-xp-100">Set Lv 100</button>
          </div>

          <div class="field-label" style="margin:6px 0 0;">BALANCE_CONFIG Sliders (Live)</div>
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

          <div class="field-label" style="margin:6px 0 0;">Give Weapons, Tools & New Systems Kits</div>
          <div class="dev-btn-row">
            ${toolKits.map((k) => `<button class="btn-secondary" data-dev-kit="${k.key}">${k.label}</button>`).join('')}
            <button class="btn-secondary" id="dev-give-bow">Bow + Crossbow + Arrows</button>
            <button class="btn-secondary" id="dev-give-endgame" style="border-color:rgba(45,212,191,0.55);color:#99f6e4;">Trident + Rod + Totem + Milk + Shears</button>
            <button class="btn-secondary" id="dev-give-enchkit" style="border-color:rgba(192,132,252,0.55);color:#e9d5ff;">Anvil + Ench Table + Lapis + Book</button>
            <button class="btn-secondary" id="dev-give-furnkit" style="border-color:rgba(251,191,36,0.55);color:#fde68a;">Furnace + Blast + Smoker + Sponge</button>
            <button class="btn-secondary" id="dev-give-redkit" style="border-color:rgba(248,113,113,0.55);color:#fecaca;">Redstone Circuit + TNT Kit</button>
          </div>
        </div>

        <div class="dev-card">
          <div class="field-label" style="margin:0;">Spawn Test Mob (5m Ahead)</div>
          <div class="dev-btn-row">
            ${['zombie', 'baby_zombie', 'zombie_villager', 'drowned', 'skeleton', 'spider', 'cave_spider', 'creeper', 'witch', 'raider', 'vindicator', 'evoker', 'vex', 'guardian', 'elder_guardian', 'villager', 'sheep', 'cow', 'horse'].map((m) =>
              `<button class="btn-secondary" data-dev-mob="${m}">${m.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())}</button>`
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

    // Weather, Difficulty & XP buttons
    this.elModal.querySelectorAll('[data-dev-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.devWeather;
        world.setWeather?.(w);
        this.showToast(`Weather set to ${w.toUpperCase()}`);
        this.renderModal();
      });
    });
    this.elModal.querySelector('#dev-diff-normal').addEventListener('click', () => {
      this.game.setDifficulty(DIFFICULTY.NORMAL, true);
      this.renderModal();
    });
    this.elModal.querySelector('#dev-diff-hard').addEventListener('click', () => {
      this.game.setDifficulty(DIFFICULTY.HARD, true);
      this.renderModal();
    });
    this.elModal.querySelector('#dev-xp-10').addEventListener('click', () => {
      p.xpLevel = Math.min(MAX_XP_LEVEL, p.xpLevel + 10);
      this.showToast(`XP Level: ${p.xpLevel}`);
      this.renderModal();
    });
    this.elModal.querySelector('#dev-xp-30').addEventListener('click', () => {
      p.xpLevel = 30;
      p.xpProgress = 0;
      this.showToast('XP set to Level 30!');
      this.renderModal();
    });
    this.elModal.querySelector('#dev-xp-100').addEventListener('click', () => {
      p.xpLevel = MAX_XP_LEVEL;
      p.xpProgress = 0;
      this.showToast(`XP set to MAX Level ${MAX_XP_LEVEL}!`);
      this.renderModal();
    });

    const bindSlider = (id, labelId, key, fmt) => {
      const el = this.elModal.querySelector(`#${id}`);
      const lb = this.elModal.querySelector(`#${labelId}`);
      if (!el) return;
      el.addEventListener('input', (e) => {
        BALANCE_CONFIG[key] = parseFloat(e.target.value);
        if (lb) lb.textContent = fmt(BALANCE_CONFIG[key]);
        if (key === 'durabilityMultiplier') this.refreshHotbar();
        const rEl = document.getElementById('dev-live-readout');
        if (rEl && rEl.children[5]) {
          const m = p.computeDamageMitigation(10, 'mob', 8);
          rEl.children[5].innerHTML = `10-DMG Hit → <b>${m.finalDmg} HP</b> (${Math.round(m.totalDR * 100)}% DR)`;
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

    this.elModal.querySelector('#dev-give-endgame').addEventListener('click', () => {
      inv.add(ITEM.TRIDENT, 1);
      inv.add(ITEM.FISHING_ROD, 1);
      inv.add(ITEM.TOTEM_OF_UNDYING, 1);
      inv.add(ITEM.MILK_BUCKET, 1);
      inv.add(ITEM.SHEARS, 1);
      inv.add(ITEM.FLINT_AND_STEEL, 1);
      this.refreshHotbar();
      this.showToast('Added Trident, Fishing Rod, Totem, Milk Bucket, Shears & Flint & Steel!');
    });

    this.elModal.querySelector('#dev-give-enchkit').addEventListener('click', () => {
      inv.add(B.ANVIL, 1);
      inv.add(B.ENCHANT_TABLE, 1);
      inv.add(B.BOOKSHELF, 15);
      inv.add(ITEM.LAPIS, 32);
      inv.add(ITEM.XP_BOTTLE, 16);
      inv.addStack(rollWeightedEnchantBook(Math.random, true));
      this.refreshHotbar();
      this.showToast('Added Anvil, Enchanting Table, 15 Bookshelves, Lapis, XP Bottles & Enchanted Book!');
    });

    this.elModal.querySelector('#dev-give-furnkit').addEventListener('click', () => {
      inv.add(B.FURNACE, 1);
      inv.add(B.BLAST_FURNACE, 1);
      inv.add(B.SMOKER, 1);
      inv.add(B.WET_SPONGE, 4);
      inv.add(ITEM.COAL, 16);
      inv.add(ITEM.CHARCOAL, 16);
      inv.add(ITEM.RAW_MEAT, 8);
      inv.add(B.IRON_ORE, 8);
      this.refreshHotbar();
      this.showToast('Added Furnace, Blast Furnace, Smoker, Wet Sponge, Coal, Charcoal, Raw Meat & Iron Ore!');
    });

    this.elModal.querySelector('#dev-give-redkit').addEventListener('click', () => {
      inv.add(ITEM.REDSTONE, 32);
      inv.add(B.REDSTONE_TORCH, 8);
      inv.add(B.LEVER, 4);
      inv.add(B.STONE_BUTTON, 4);
      inv.add(B.PRESSURE_PLATE, 4);
      inv.add(B.REDSTONE_REPEATER, 4);
      inv.add(B.REDSTONE_LAMP, 4);
      inv.add(B.PISTON, 4);
      inv.add(B.STICKY_PISTON, 4);
      inv.add(B.TNT, 8);
      this.refreshHotbar();
      this.showToast('Added Full Basic Redstone Circuit & TNT Kit!');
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
      p.saturation = HUNGER_CONFIG.maxSaturation;
      p.hungerDrainAcc = 0;
      p.exhaustion = 0;
      p.clearAllEffects?.();
      this.showToast('Restored Full HP, Hunger & Cleared Effects');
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
        const fy = (kind === 'guardian' || kind === 'elder_guardian' || kind === 'drowned' || kind === 'vex')
          ? Math.max(p.y + 0.5, SEA_LEVEL - 2)
          : Math.max(SEA_LEVEL + 1, world.sampler.sampleColumn(Math.floor(fx), Math.floor(fz)).height + 1);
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
        const s = world.structures.getNearestStructureOfTypes(p.x, p.z, [lm.type], 30);
        if (!this._travelToStruct(s)) this.showToast(`No ${lm.label} found within 2400m`);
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
