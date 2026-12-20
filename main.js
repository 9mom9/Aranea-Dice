/* =========================================================
   ARANEA DICE — Main Game Flow, UI & Audio (main.js)
   ========================================================= */

// 3x3グリッド内のサイコロピップ配置 (1〜9の位置)
const PIP_LAYOUTS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
};

// =========================================================
// =========================================================
// Save & Settings (localStorage)
// =========================================================
const SAVE_KEY = 'aranea_dice_save_v1';
const SETTINGS_KEY = 'aranea_dice_settings_v1';
const META_KEY = 'aranea_dice_meta_v1';

const DEFAULT_SETTINGS = {
    volume: 80,
    muted: false,
    shake: true,
    skipAnimations: false,
    diceAnimation: true
};

function loadSettings() {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS };
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch (e) {
        return { ...DEFAULT_SETTINGS };
    }
}

const DEFAULT_META = {
    totalClears: 0,
    selectedDeckId: 'standard',
    selectedLevelId: 'level1',
    highestLevelCleared: 0,
    victoryCountedRunIds: []
};

function loadMeta() {
    try {
        const raw = localStorage.getItem(META_KEY);
        if (!raw) return { ...DEFAULT_META };
        const parsed = JSON.parse(raw);
        return {
            totalClears: Number(parsed.totalClears || 0),
            selectedDeckId: parsed.selectedDeckId || 'standard',
            selectedLevelId: parsed.selectedLevelId || 'level1',
            highestLevelCleared: Number(parsed.highestLevelCleared || 0),
            victoryCountedRunIds: Array.isArray(parsed.victoryCountedRunIds) ? parsed.victoryCountedRunIds : []
        };
    } catch (e) {
        return { ...DEFAULT_META };
    }
}

let gameMeta = loadMeta();

function saveMeta() {
    try {
        localStorage.setItem(META_KEY, JSON.stringify(gameMeta));
    } catch (e) {}
}

function getDeckById(deckId) {
    return STARTING_DECKS.find(d => d.id === deckId) || STARTING_DECKS[0];
}

function isDeckUnlocked(deck) {
    return (gameMeta.totalClears || 0) >= (deck.unlockClears || 0);
}

function getDeckUnlockHint(deck) {
    if (isDeckUnlocked(deck)) return '解放済み';
    const need = deck.unlockClears - (gameMeta.totalClears || 0);
    return `クリア ${deck.unlockClears} 回で解放（あと ${need} 回）`;
}

function getLevelById(levelId) {
    return GAME_LEVELS.find(l => l.id === levelId) || GAME_LEVELS[0];
}

function isLevelUnlocked(levelDef) {
    if (!levelDef) return false;
    if (levelDef.level <= 1) return true;
    return (gameMeta.highestLevelCleared || 0) >= levelDef.level - 1;
}

function getLevelUnlockHint(levelDef) {
    if (isLevelUnlocked(levelDef)) return '解放済み';
    return `レベル${levelDef.level - 1} をクリアで解放`;
}

function refreshMenuLevelUI() {
    if (!els.menuLevelBtn) return;
    const lv = getLevelById(gameMeta.selectedLevelId || 'level1');
    els.menuLevelBtn.textContent = `${lv.icon} ${lv.name}`;
    if (els.menuLevelHint) {
        els.menuLevelHint.textContent = `累計クリア ${gameMeta.totalClears || 0}回 / 最高レベル ${gameMeta.highestLevelCleared || 0}`;
    }
    if (els.roundDisplay && gameState && gameState.levelId) {
        const cur = getLevelById(gameState.levelId);
        els.roundDisplay.textContent = (gameState.isEndless ? `Endless ${cur.name} Ante ${gameState.ante}` : `${cur.name} Ante ${gameState.ante}/${GAME_CONFIG.CLEAR_ANTE}`);
    }
}

let gameSettings = loadSettings();

function saveSettings() {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(gameSettings));
    } catch (e) {}
}

function sanitizeGameStateForSave(state) {
    if (!state) return null;
    const copy = JSON.parse(JSON.stringify(state));
    copy.isAnimating = false;
    return copy;
}

function saveGame() {
    if (!gameState) return;
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(sanitizeGameStateForSave(gameState)));
    } catch (e) {}
}

function loadSavedGame() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.dice) || !data.handLevels) return null;
        data.isAnimating = false;
        if (!data.stats) data.stats = { handsPlayed: 0, rerollsUsed: 0, rerollsThisHand: 0, bestHandScore: 0, totalNeaEarned: 0 };
        if (data.stats.rerollsThisHand === undefined) data.stats.rerollsThisHand = 0;
        if (!data.shop) data.shop = { rerollCost: GAME_CONFIG.BASE_SHOP_REROLL_COST, relics: [], upgrades: [] };
        if (!Array.isArray(data.shop.relics)) data.shop.relics = [];
        if (!Array.isArray(data.shop.upgrades)) data.shop.upgrades = [];
        if (data.shop.rerollCost === undefined) data.shop.rerollCost = GAME_CONFIG.BASE_SHOP_REROLL_COST;
        if (!data.handPlayCounts) data.handPlayCounts = {};
        if (!data.playedHandsThisBlind) data.playedHandsThisBlind = [];
        if (!Array.isArray(data.tarots)) data.tarots = [];
        if (data.tarotMultBonusThisHand === undefined) data.tarotMultBonusThisHand = 0;
        if (!Array.isArray(data.relics)) data.relics = [];
        data.relics.forEach(r => { if (r && !r.state) r.state = {}; });
        data.dice.forEach(d => {
            if (!d) return;
            if (!Array.isArray(d.faces) || !d.faces.length) d.faces = [1, 2, 3, 4, 5, 6];
            if (!Array.isArray(d.enhancements) || d.enhancements.length !== d.faces.length) {
                d.enhancements = d.faces.map(() => null);
            }
            if (typeof d.currentFaceIndex !== 'number' || d.currentFaceIndex < 0 || d.currentFaceIndex >= d.faces.length) {
                d.currentFaceIndex = 0;
            }
            if (d.held === undefined) d.held = false;
            if (d.lockedDebuff === undefined) d.lockedDebuff = false;
            if (d.sides === undefined) d.sides = d.faces.length;
        });
        // 錨の刻印は廃止。旧セーブに残っていれば取り除く
        data.dice.forEach(d => {
            if (d && d.passiveDie === 'anchor') d.passiveDie = null;
            if (d && d.specialDie === 'serene' && Array.isArray(d.faces) && d.faces.length === 6) {
                d.faces = Array.from({ length: 100 }, (_, i) => i + 1);
                d.enhancements = Array.from({ length: 100 }, () => null);
                if (d.currentFaceIndex >= 100) d.currentFaceIndex = 0;
                d.sides = 100;
            }
        });
        if (!data.deckId) data.deckId = 'standard';
        if (!data.deckName) {
            const d = STARTING_DECKS.find(x => x.id === data.deckId) || STARTING_DECKS[0];
            data.deckName = d.name;
        }
        if (data.deckHandDelta === undefined) data.deckHandDelta = 0;
        if (data.deckRerollDelta === undefined) data.deckRerollDelta = 0;
        if (!data.levelId) data.levelId = 'level1';
        if (!data.levelName) data.levelName = getLevelById(data.levelId).name;
        if (data.levelNum === undefined) data.levelNum = getLevelById(data.levelId).level;
        if (!data.runId) data.runId = `run_${Date.now()}`;
        if (data.ante === undefined) data.ante = 1;
        if (data.blindIndex === undefined) data.blindIndex = 0;
        if (data.phase === undefined) data.phase = 'play';
        if (data.nea === undefined) data.nea = 4;
        if (data.roundScore === undefined) data.roundScore = 0;
        if (data.targetScore === undefined) data.targetScore = 100;
        if (data.maxHands === undefined) data.maxHands = GAME_CONFIG.HANDS_PER_BLIND;
        if (data.handsRemaining === undefined) data.handsRemaining = data.maxHands;
        if (data.maxRerolls === undefined) data.maxRerolls = GAME_CONFIG.REROLLS_PER_BLIND;
        if (data.rerollsRemaining === undefined) data.rerollsRemaining = data.maxRerolls;
        if (data.hasRolledThisHand === undefined) data.hasRolledThisHand = false;
        if (data.isEndless === undefined) data.isEndless = false;
        if (data.currentBoss === undefined) data.currentBoss = null;
        return data;
    } catch (e) {
        return null;
    }
}

function clearSavedGame() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

function hasSavedGame() {
    return !!loadSavedGame();
}

function sleep(ms) {
    if (gameSettings && gameSettings.skipAnimations) return Promise.resolve();
    return new Promise(resolve => setTimeout(resolve, ms));
}

// =========================================================
// Web Audio API Synthesizer (No external audio files needed)
// =========================================================
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.volume = 0.8;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    tone(freq, duration, type = 'triangle', volume = 0.14, delay = 0, slideTo = null) {
        if (this.muted) return;
        volume = volume * (this.volume !== undefined ? this.volume : 0.8);
        this.init();
        if (!this.ctx) return;

        const start = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
        }

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    playClick() {
        this.tone(520, 0.05, 'sine', 0.08, 0, 380);
    }

    playHold(isHeld) {
        if (isHeld) {
            this.tone(660, 0.06, 'triangle', 0.12, 0, 880);
        } else {
            this.tone(480, 0.06, 'triangle', 0.1, 0, 340);
        }
    }

    playRoll() {
        for (let i = 0; i < 5; i++) {
            const f = 190 + Math.random() * 240;
            this.tone(f, 0.045, 'square', 0.06, i * 0.045, f * 0.7);
        }
    }

    playChipTick(step = 0) {
        const pitch = Math.min(1200, 420 + step * 55);
        this.tone(pitch, 0.07, 'triangle', 0.13);
    }

    playMultHit(step = 0) {
        const pitch = Math.min(900, 260 + step * 70);
        this.tone(pitch, 0.14, 'sawtooth', 0.11, 0, pitch * 1.25);
    }

    playMegaClear() {
        if (this.muted) return;
        const vol = this.volume !== undefined ? this.volume : 0.8;
        const base = 0.16 * vol;
        this.tone(65, 0.55, 'sawtooth', base, 0, 42);
        this.tone(523.25, 0.22, 'triangle', base * 0.95, 0.05);
        this.tone(659.25, 0.22, 'triangle', base * 0.95, 0.13);
        this.tone(783.99, 0.26, 'triangle', base, 0.21);
        this.tone(1046.5, 0.34, 'triangle', base, 0.29);
        this.tone(1318.5, 0.42, 'triangle', base * 0.9, 0.38);
        this.tone(1567.98, 0.5, 'sine', base * 0.75, 0.48);
    }

    playCashInFinal(isBig) {
        if (isBig) {
            this.tone(140, 0.28, 'sawtooth', 0.16, 0, 90);
            this.tone(523.25, 0.18, 'triangle', 0.14, 0.04);
            this.tone(659.25, 0.22, 'triangle', 0.14, 0.1);
            this.tone(783.99, 0.28, 'triangle', 0.15, 0.16);
        } else {
            this.tone(440, 0.12, 'triangle', 0.12, 0);
            this.tone(587.33, 0.16, 'triangle', 0.12, 0.07);
        }
    }

    playBuy() {
        this.tone(987.77, 0.08, 'sine', 0.12, 0);
        this.tone(1318.51, 0.16, 'sine', 0.13, 0.07);
    }

    playClear() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
            this.tone(n, 0.22, 'triangle', 0.14, idx * 0.08);
        });
    }

    playGameOver() {
        const notes = [392, 349.23, 311.13, 261.63];
        notes.forEach((n, idx) => {
            this.tone(n, 0.26, 'sawtooth', 0.1, idx * 0.14);
        });
    }
}

const sfx = new SoundEngine();
sfx.volume = (gameSettings.volume ?? 80) / 100;
sfx.muted = !!gameSettings.muted;

// =========================================================
// Game State
// =========================================================
let gameState = null;
let pendingForgeItem = null; // ショップで購入途中の改造アイテム
let pendingDicePackItem = null; // ダイスパック選択中の商品情報
let pendingTarotPackItem = null; // タロットパック選択中の商品情報
let pendingRelicPackItem = null; // レリックパック選択中の商品情報
let pendingSilverPackItem = null; // 裏パック選択中の商品情報
let pendingTarotUse = null; // タロット使用中の情報

function createDefaultDie(id) {
    return createDie(id, 6, null);
}

function createDie(id, sides, specialDieId) {
    const faces = Array.from({ length: sides }, (_, i) => i + 1);
    return {
        id,
        faces,
        enhancements: Array.from({ length: sides }, () => null),
        currentFaceIndex: 0,
        held: false,
        lockedDebuff: false,
        kind: specialDieId ? 'special' : (sides === 6 ? 'standard' : 'polyhedral'),
        sides,
        specialDie: specialDieId || null,
        passiveDie: null
    };
}

function getDieKindLabel(die) {
    if (die.specialDie && SPECIAL_DICE[die.specialDie]) return SPECIAL_DICE[die.specialDie].name;
    if (die.faces && die.faces.length !== 6) return `${die.faces.length}面ダイス`;
    return '6面ダイス';
}

function initNewRunState(deckId, levelId) {
    const deck = getDeckById(deckId || gameMeta.selectedDeckId || 'standard');
    const levelDef = getLevelById(levelId || gameMeta.selectedLevelId || 'level1');
    const handLevels = {};
    const handPlayCounts = {};
    HAND_TYPES.forEach(h => {
        handLevels[h.id] = 1;
        handPlayCounts[h.id] = 0;
    });

    const dice = [];
    deck.diceSpec.forEach((spec, i) => {
        const die = createDie(i + 1, spec.sides, spec.special || null);
        const passiveId = Array.isArray(deck.passiveSpec) ? deck.passiveSpec[i] : null;
        if (passiveId && DIE_PASSIVES[passiveId]) {
            die.passiveDie = passiveId;
        }
        dice.push(die);
    });
    const startingNea = deck.startingNea !== undefined ? deck.startingNea : 4;
    const startingTarots = [];
    if (Array.isArray(deck.tarotSpec)) {
        deck.tarotSpec.forEach((tarotId, idx) => {
            if (TAROT_CARDS[tarotId]) {
                startingTarots.push({ id: tarotId, uid: `tarot_start_${Date.now()}_${idx}` });
            }
        });
    }

    const deckHandDelta = deck.handDelta || 0;
    const deckRerollDelta = deck.rerollDelta || 0;
    const baseMaxHands = Math.max(1, GAME_CONFIG.HANDS_PER_BLIND + deckHandDelta);
    const baseMaxRerolls = Math.max(1, GAME_CONFIG.REROLLS_PER_BLIND + deckRerollDelta);

    return {
        runId: `run_${Date.now()}_${Math.floor(Math.random() * 1e9)}`,
        deckId: deck.id,
        deckName: deck.name,
        levelId: levelDef.id,
        levelNum: levelDef.level,
        levelName: levelDef.name,
        deckHandDelta,
        deckRerollDelta,
        ante: 1,
        blindIndex: 0, // 0: Small, 1: Big, 2: Boss
        isEndless: false,
        phase: 'play', // 'play' | 'shop' | 'gameover' | 'victory'

        nea: startingNea,
        tarots: startingTarots,
        tarotMultBonusThisHand: 0,
        roundScore: 0,
        targetScore: 100,

        maxHands: baseMaxHands,
        handsRemaining: baseMaxHands,
        maxRerolls: baseMaxRerolls,
        rerollsRemaining: baseMaxRerolls,

        hasRolledThisHand: false,
        isAnimating: false,
        nextDieId: dice.length + 1,

        dice,
        relics: [],
        handLevels,
        handPlayCounts,
        playedHandsThisBlind: [],
        currentBoss: null,

        shop: {
            rerollCost: GAME_CONFIG.BASE_SHOP_REROLL_COST,
            relics: [],
            upgrades: []
        },

        stats: {
            handsPlayed: 0,
            rerollsUsed: 0,
            rerollsThisHand: 0,
            bestHandScore: 0,
            totalNeaEarned: startingNea
        }
    };
}

// =========================================================
// DOM References
// =========================================================
const els = {
    menuScreen: document.getElementById('menu-screen'),
    gameScreen: document.getElementById('game-screen'),
    gameLayout: document.getElementById('game-layout'),

    // Sidebar
    blindCard: document.getElementById('blind-card'),
    blindBadge: document.getElementById('blind-badge'),
    roundDisplay: document.getElementById('round-display'),
    bossEffectBox: document.getElementById('boss-effect-box'),
    bossName: document.getElementById('boss-name'),
    bossDesc: document.getElementById('boss-desc'),
    targetScore: document.getElementById('target-score'),

    roundScorePanel: document.getElementById('round-score-panel'),
    currentScore: document.getElementById('current-score'),
    overkillRatio: document.getElementById('overkill-ratio'),
    scoreProgressBar: document.getElementById('score-progress-bar'),
    rewardPreview: document.getElementById('reward-preview'),

    handPreviewPanel: document.getElementById('hand-preview-panel'),
    currentHandName: document.getElementById('current-hand-name'),
    currentHandLevel: document.getElementById('current-hand-level'),
    handSizeBonusTag: document.getElementById('hand-size-bonus-tag'),
    chipsBox: document.getElementById('chips-box'),
    multBox: document.getElementById('mult-box'),
    previewChips: document.getElementById('preview-chips'),
    previewMult: document.getElementById('preview-mult'),
    predictedScore: document.getElementById('predicted-score'),

    handsRemaining: document.getElementById('hands-remaining'),
    rollsRemaining: document.getElementById('rolls-remaining'),
    neaCount: document.getElementById('nea-count'),

    // Relics & Play Table
    relicCountBadge: document.getElementById('relic-count-badge'),
    relicsBar: document.getElementById('relics-bar'),
    playTable: document.getElementById('play-table'),
    shopTable: document.getElementById('shop-table'),
    fxLayer: document.getElementById('fx-layer'),
    tableStatusBanner: document.getElementById('table-status-banner'),
    diceArea: document.getElementById('dice-area'),

    rollBtn: document.getElementById('roll-btn'),
    rollBtnLabel: document.getElementById('roll-btn-label'),
    rollBtnSub: document.getElementById('roll-btn-sub'),
    cashInBtn: document.getElementById('cash-in-btn'),
    earlyCashOutBtn: document.getElementById('early-cash-out-btn'),

    // Shop
    shopRerollBtn: document.getElementById('shop-reroll-btn'),
    shopRerollCost: document.getElementById('shop-reroll-cost'),
    nextBlindBtn: document.getElementById('next-blind-btn'),
    skipBlindBtn: document.getElementById('skip-blind-btn'),
    skipBlindReward: document.getElementById('skip-blind-reward'),
    shopRelicsList: document.getElementById('shop-relics-list'),
    shopTarotSinglesList: document.getElementById('shop-tarot-singles-list'),
    shopUpgradesList: document.getElementById('shop-upgrades-list'),
    shopPacksList: document.getElementById('shop-packs-list'),
    shopTarotsList: document.getElementById('shop-tarots-list'),
    tarotsBar: document.getElementById('tarots-bar'),
    tarotCountBadge: document.getElementById('tarot-count-badge'),
    tarotPackModal: document.getElementById('tarot-pack-modal'),
    tarotPackTitle: document.getElementById('tarot-pack-title'),
    tarotPackDesc: document.getElementById('tarot-pack-desc'),
    tarotPackChoices: document.getElementById('tarot-pack-choices'),
    tarotPackSellBtn: document.getElementById('tarot-pack-sell-btn'),
    tarotPackCancelBtn: document.getElementById('tarot-pack-cancel-btn'),
    relicPackModal: document.getElementById('relic-pack-modal'),
    relicPackTitle: document.getElementById('relic-pack-title'),
    relicPackDesc: document.getElementById('relic-pack-desc'),
    relicPackChoices: document.getElementById('relic-pack-choices'),
    relicPackSellBtn: document.getElementById('relic-pack-sell-btn'),
    relicPackCancelBtn: document.getElementById('relic-pack-cancel-btn'),
    silverPackModal: document.getElementById('silver-pack-modal'),
    silverPackTitle: document.getElementById('silver-pack-title'),
    silverPackDesc: document.getElementById('silver-pack-desc'),
    silverPackChoices: document.getElementById('silver-pack-choices'),
    silverPackSellBtn: document.getElementById('silver-pack-sell-btn'),
    silverPackCancelBtn: document.getElementById('silver-pack-cancel-btn'),
    tarotTargetModal: document.getElementById('tarot-target-modal'),
    tarotTargetTitle: document.getElementById('tarot-target-title'),
    tarotTargetDesc: document.getElementById('tarot-target-desc'),
    tarotTargetBody: document.getElementById('tarot-target-body'),
    tarotTargetCancelBtn: document.getElementById('tarot-target-cancel-btn'),
    dicePackModal: document.getElementById('dice-pack-modal'),
    dicePackTitle: document.getElementById('dice-pack-title'),
    dicePackDesc: document.getElementById('dice-pack-desc'),
    dicePackChoices: document.getElementById('dice-pack-choices'),
    dicePackSellBtn: document.getElementById('dice-pack-sell-btn'),
    dicePackCancelBtn: document.getElementById('dice-pack-cancel-btn'),

    // Modals
    greedModal: document.getElementById('greed-modal'),
    greedScoreVal: document.getElementById('greed-score-val'),
    greedRatioVal: document.getElementById('greed-ratio-val'),
    greedRewardVal: document.getElementById('greed-reward-val'),
    greedNextHint: document.getElementById('greed-next-hint'),
    greedHandsLeft: document.getElementById('greed-hands-left'),
    cashOutBtn: document.getElementById('cash-out-btn'),
    continueBtn: document.getElementById('continue-btn'),

    roundResultModal: document.getElementById('round-result-modal'),
    resultTitle: document.getElementById('result-title'),
    resultMessage: document.getElementById('result-message'),
    rewardBreakdown: document.getElementById('reward-breakdown'),
    rewardAmount: document.getElementById('reward-amount'),
    nextRoundBtn: document.getElementById('next-round-btn'),

    forgeModal: document.getElementById('forge-modal'),
    forgeModalTitle: document.getElementById('forge-modal-title'),
    forgeModalDesc: document.getElementById('forge-modal-desc'),
    forgeDiceList: document.getElementById('forge-dice-list'),
    forgeCancelBtn: document.getElementById('forge-cancel-btn'),

    handsModal: document.getElementById('hands-modal'),
    handsTableBody: document.getElementById('hands-table-body'),
    handsCloseBtn: document.getElementById('hands-close-btn'),

    gameOverModal: document.getElementById('game-over-modal'),
    gameOverMessage: document.getElementById('game-over-message'),
    gameOverStats: document.getElementById('game-over-stats'),
    restartBtn: document.getElementById('restart-btn'),

    victoryModal: document.getElementById('victory-modal'),
    victoryStats: document.getElementById('victory-stats'),
    endlessBtn: document.getElementById('endless-btn'),
    victoryRestartBtn: document.getElementById('victory-restart-btn'),

    // Buttons & Tooltip
    startGameBtn: document.getElementById('start-game'),
    menuHandsBtn: document.getElementById('menu-hands-btn'),
    menuDiceBtn: document.getElementById('menu-dice-btn'),
    menuSettingsBtn: document.getElementById('menu-settings-btn'),
    menuResumeBtn: document.getElementById('menu-resume-btn'),
    menuResetBtn: document.getElementById('menu-reset-btn'),
    menuLevelBtn: document.getElementById('menu-level-btn'),
    menuLevelHint: document.getElementById('menu-level-hint'),
    levelSelectModal: document.getElementById('level-select-modal'),
    levelList: document.getElementById('level-list'),
    levelSelectDesc: document.getElementById('level-select-desc'),
    levelCancelBtn: document.getElementById('level-cancel-btn'),
    deckSelectModal: document.getElementById('deck-select-modal'),
    deckList: document.getElementById('deck-list'),
    deckSelectDesc: document.getElementById('deck-select-desc'),
    deckCancelBtn: document.getElementById('deck-cancel-btn'),
    sidebarMenuBtn: document.getElementById('sidebar-menu-btn'),
    sidebarMenuPanel: document.getElementById('sidebar-menu-panel'),
    runInfoBtn: document.getElementById('run-info-btn'),
    diceInfoBtn: document.getElementById('dice-info-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    homeBtn: document.getElementById('home-btn'),
    muteBtn: document.getElementById('mute-btn'),
    restartRunBtn: document.getElementById('restart-run-btn'),
    diceModal: document.getElementById('dice-modal'),
    diceList: document.getElementById('dice-list'),
    diceModalDesc: document.getElementById('dice-modal-desc'),
    diceCloseBtn: document.getElementById('dice-close-btn'),
    settingsModal: document.getElementById('settings-modal'),
    settingsCloseBtn: document.getElementById('settings-close-btn'),
    settingVolume: document.getElementById('setting-volume'),
    settingVolumeVal: document.getElementById('setting-volume-val'),
    settingMuteBtn: document.getElementById('setting-mute-btn'),
    settingShakeBtn: document.getElementById('setting-shake-btn'),
    settingSkipBtn: document.getElementById('setting-skip-btn'),
    settingAnimBtn: document.getElementById('setting-anim-btn'),
    tooltip: document.getElementById('floating-tooltip')
};

// =========================================================
// Run & Blind Lifecycle
// =========================================================
function startNewGameWithDeck(deckId) {
    const deck = getDeckById(deckId);
    if (!isDeckUnlocked(deck)) {
        alert(`${deck.name} はまだ解放されていません。\n${getDeckUnlockHint(deck)}`);
        return;
    }
    const levelDef = getLevelById(gameMeta.selectedLevelId || 'level1');
    if (!isLevelUnlocked(levelDef)) {
        alert(`${levelDef.name} はまだ解放されていません。\n${getLevelUnlockHint(levelDef)}`);
        return;
    }
    gameMeta.selectedDeckId = deck.id;
    saveMeta();
    gameState = initNewRunState(deck.id, levelDef.id);
    els.menuScreen.classList.remove('active');
    els.gameScreen.classList.add('active');
    closeAllModals();
    pickBossForCurrentAnte();
    setupBlind();
    saveGame();
}

function startNewGame() {
    openDeckSelectModal();
}

function renderDeckList() {
    if (!els.deckList) return;
    if (els.deckSelectDesc) {
        els.deckSelectDesc.textContent = `累計クリア ${gameMeta.totalClears || 0} 回。クリア回数に応じて新しい初期デッキが解放されます。`;
    }
    els.deckList.innerHTML = STARTING_DECKS.map(deck => {
        const unlocked = isDeckUnlocked(deck);
        const selected = gameMeta.selectedDeckId === deck.id;
        return `<div class="deck-card ${unlocked ? '' : 'locked'} ${selected ? 'selected' : ''}">
            <div class="deck-icon">${deck.icon}</div>
            <div class="deck-name">${deck.name}</div>
            <div class="deck-desc">${deck.desc}</div>
            <div class="deck-detail">${deck.detail}</div>
            <div class="deck-buff">${deck.buffText}</div>
            <div class="deck-unlock">${unlocked ? '解放済み' : getDeckUnlockHint(deck)}</div>
            <button class="btn ${unlocked ? 'btn-play' : 'btn-secondary'} deck-select-btn" data-deck-id="${deck.id}" ${unlocked ? '' : 'disabled'}>
                ${unlocked ? (selected ? 'このデッキで開始' : 'このデッキで開始') : 'ロック中'}
            </button>
        </div>`;
    }).join('');

    els.deckList.querySelectorAll('.deck-select-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const deckId = btn.dataset.deckId;
            els.deckSelectModal.classList.add('hidden');
            startNewGameWithDeck(deckId);
        });
    });
}

function openDeckSelectModal() {
    sfx.playClick();
    renderDeckList();
    els.deckSelectModal.classList.remove('hidden');
}

function registerVictoryClear() {
    if (!gameState || !gameState.runId) return;
    if (!Array.isArray(gameMeta.victoryCountedRunIds)) gameMeta.victoryCountedRunIds = [];
    if (gameMeta.victoryCountedRunIds.includes(gameState.runId)) return;
    gameMeta.victoryCountedRunIds.push(gameState.runId);
    gameMeta.totalClears = (gameMeta.totalClears || 0) + 1;
    const clearedLevel = gameState.levelNum || getLevelById(gameState.levelId || 'level1').level;
    gameMeta.highestLevelCleared = Math.max(gameMeta.highestLevelCleared || 0, clearedLevel);
    // 次のレベルを自動で選べるようにしておく（最高レベル+1まで）
    const nextLevel = GAME_LEVELS.find(l => l.level === clearedLevel + 1);
    if (nextLevel) gameMeta.selectedLevelId = nextLevel.id;
    saveMeta();
    refreshMenuLevelUI();
}

function openLevelSelectModal() {
    sfx.playClick();
    renderLevelList();
    els.levelSelectModal.classList.remove('hidden');
}

function renderLevelList() {
    if (!els.levelList) return;
    if (els.levelSelectDesc) {
        els.levelSelectDesc.textContent = `累計クリア ${gameMeta.totalClears || 0} 回 / 最高クリアレベル ${gameMeta.highestLevelCleared || 0}。前のレベルをクリアすると次が解放されます。`;
    }
    els.levelList.innerHTML = GAME_LEVELS.map(lv => {
        const unlocked = isLevelUnlocked(lv);
        const selected = (gameMeta.selectedLevelId || 'level1') === lv.id;
        return `<div class="dice-pack-card ${unlocked ? '' : 'locked'} ${selected ? 'selected' : ''}">
            <div class="dice-pack-icon">${lv.icon}</div>
            <div class="dice-pack-name">${lv.name}</div>
            <div class="dice-pack-sub">目標スコア ×${lv.targetMult} / 報酬 ×${lv.rewardMult}</div>
            <div class="dice-pack-effect">${lv.desc}</div>
            <div class="deck-unlock">${unlocked ? (selected ? '選択中' : '解放済み') : getLevelUnlockHint(lv)}</div>
            <button class="btn ${unlocked ? 'btn-play' : 'btn-secondary'} level-select-btn" data-level-id="${lv.id}" ${unlocked ? '' : 'disabled'}>
                ${unlocked ? (selected ? '選択中' : 'このレベルを選ぶ') : 'ロック中'}
            </button>
        </div>`;
    }).join('');
    els.levelList.querySelectorAll('.level-select-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const levelDef = getLevelById(btn.dataset.levelId);
            if (!isLevelUnlocked(levelDef)) return;
            gameMeta.selectedLevelId = levelDef.id;
            saveMeta();
            refreshMenuLevelUI();
            els.levelSelectModal.classList.add('hidden');
            sfx.playBuy();
        });
    });
}

function resumeSavedGame() {
    const saved = loadSavedGame();
    if (!saved) return;
    sfx.playClick();
    gameState = saved;
    els.menuScreen.classList.remove('active');
    els.gameScreen.classList.add('active');
    closeAllModals();
    if (gameState.phase === 'play') {
        els.playTable.classList.remove('hidden');
        els.shopTable.classList.add('hidden');
    } else if (gameState.phase === 'shop') {
        els.playTable.classList.add('hidden');
        els.shopTable.classList.remove('hidden');
    }
    renderAll();
    refreshMenuResumeVisibility();
}

function goToMenu() {
    sfx.playClick();
    saveGame();
    closeAllModals();
    els.gameScreen.classList.remove('active');
    els.menuScreen.classList.add('active');
    refreshMenuResumeVisibility();
}

function refreshMenuResumeVisibility() {
    if (!els.menuResumeBtn) return;
    const show = hasSavedGame() && (!gameState || gameState.phase === 'play' || gameState.phase === 'shop');
    els.menuResumeBtn.classList.toggle('hidden', !show);
}

function openDiceModal() {
    sfx.playClick();
    renderDiceCollection();
    els.diceModal.classList.remove('hidden');
}

function renderDiceCollection() {
    if (!els.diceList) return;
    const dice = (gameState && Array.isArray(gameState.dice)) ? gameState.dice : [];
    if (els.diceModalDesc) {
        els.diceModalDesc.textContent = dice.length > 0
            ? `現在 ${dice.length} / ${GAME_CONFIG.MAX_DICE_COUNT} 個のダイスを所持しています。各ダイスの面構成・特殊効果・刻印を確認できます。`
            : 'まだダイスを持っていません。ゲームを開始すると、ここに所持ダイスが表示されます。';
    }
    els.diceList.innerHTML = dice.map((die, idx) => {
        const label = getDieKindLabel(die);
        const faces = die.faces.join('・');
        const special = die.specialDie && SPECIAL_DICE[die.specialDie]
            ? `<div class="dice-item-special">特殊: ${SPECIAL_DICE[die.specialDie].name} — ${SPECIAL_DICE[die.specialDie].desc}</div>`
            : '';
        const passive = die.passiveDie && DIE_PASSIVES[die.passiveDie]
            ? `<div class="dice-item-passive">刻印: ${DIE_PASSIVES[die.passiveDie].name} — ${DIE_PASSIVES[die.passiveDie].desc}</div>`
            : '';
        const enhCount = (die.enhancements || []).filter(Boolean).length;
        const enhLine = enhCount > 0 ? `<div class="dice-item-sub">面強化: ${enhCount}面に魔印付き</div>` : '';
        return `<div class="dice-list-item">
            <div class="dice-item-title">#${idx + 1} ${label}</div>
            <div class="dice-item-sub">面構成: ${faces}</div>
            ${enhLine}${special}${passive}
        </div>`;
    }).join('');
}

function openSettingsModal() {
    sfx.playClick();
    syncSettingsUI();
    els.settingsModal.classList.remove('hidden');
}

function syncSettingsUI() {
    if (els.settingVolume) els.settingVolume.value = String(gameSettings.volume);
    if (els.settingVolumeVal) els.settingVolumeVal.textContent = String(gameSettings.volume);
    if (els.settingMuteBtn) els.settingMuteBtn.textContent = gameSettings.muted ? 'ミュート中' : '音を出す';
    if (els.settingShakeBtn) els.settingShakeBtn.textContent = gameSettings.shake ? 'ON' : 'OFF';
    if (els.settingSkipBtn) els.settingSkipBtn.textContent = gameSettings.skipAnimations ? 'ON' : 'OFF';
    if (els.settingAnimBtn) els.settingAnimBtn.textContent = gameSettings.diceAnimation ? 'ON' : 'OFF';
    if (els.muteBtn) els.muteBtn.textContent = gameSettings.muted ? '🔇 音声 OFF' : '🔊 音声 ON/OFF';
}

function toggleSidebarMenu(force) {
    if (!els.sidebarMenuPanel || !els.sidebarMenuBtn) return;
    const willOpen = typeof force === 'boolean' ? force : els.sidebarMenuPanel.classList.contains('hidden');
    els.sidebarMenuPanel.classList.toggle('hidden', !willOpen);
    els.sidebarMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

function closeSidebarMenu() {
    toggleSidebarMenu(false);
}

function applySettings() {
    sfx.volume = (gameSettings.volume ?? 80) / 100;
    sfx.muted = !!gameSettings.muted;
    saveSettings();
    syncSettingsUI();
}

function pickBossForCurrentAnte() {
    if (gameState.ante % 8 === 0) {
        gameState.currentBoss = BOSS_BLINDS.find(b => b.id === 'crimson_heart');
    } else {
        const pool = BOSS_BLINDS.filter(b => !b.finalOnly);
        gameState.currentBoss = pool[Math.floor(Math.random() * pool.length)];
    }
}

function setupBlind() {
    gameState.phase = 'play';
    gameState.roundScore = 0;
    gameState.playedHandsThisBlind = [];
    gameState.hasRolledThisHand = false;
    gameState.isAnimating = false;

    const bossObj = gameState.blindIndex === 2 ? gameState.currentBoss : null;
    gameState.targetScore = getTargetScore(gameState.ante, gameState.blindIndex, bossObj, gameState.levelId);

    // ハンド数とリロール数の算出（デッキ＋レリック＋ボス補正）
    const extraHandRelics = gameState.relics.filter(r => r.id === 'extra_hand_glove').length;
    const extraRerollRelics = gameState.relics.filter(r => r.id === 'sleight_of_hand').length;
    const deckHandDelta = gameState.deckHandDelta || 0;
    const deckRerollDelta = gameState.deckRerollDelta || 0;

    let maxHands = GAME_CONFIG.HANDS_PER_BLIND + deckHandDelta + extraHandRelics;
    let maxRerolls = GAME_CONFIG.REROLLS_PER_BLIND + deckRerollDelta + extraRerollRelics * 2;
    maxHands = Math.max(1, maxHands);
    maxRerolls = Math.max(1, maxRerolls);

    if (bossObj) {
        if (bossObj.handDelta) maxHands = Math.max(1, maxHands + bossObj.handDelta);
        if (bossObj.rerollDelta) maxRerolls = Math.max(1, maxRerolls + bossObj.rerollDelta);
    }

    gameState.maxHands = maxHands;
    gameState.handsRemaining = maxHands;
    gameState.maxRerolls = maxRerolls;
    gameState.rerollsRemaining = maxRerolls;

    resetDiceForNextHand();

    els.playTable.classList.remove('hidden');
    els.shopTable.classList.add('hidden');
    renderAll();
}

function resetDiceForNextHand() {
    gameState.dice.forEach(d => {
        d.held = false;
        d.lockedDebuff = false;
    });
    gameState.tarotMultBonusThisHand = 0;
    if (gameState.stats) gameState.stats.rerollsThisHand = 0;
    // Crimson Heart ボス効果: ランダム1個をロックデバフ
    if (gameState.blindIndex === 2 && gameState.currentBoss && gameState.currentBoss.lockRandomDie && gameState.dice.length > 0) {
        const randIdx = Math.floor(Math.random() * gameState.dice.length);
        gameState.dice[randIdx].lockedDebuff = true;
    }
}

// =========================================================
// Dice Rolling & Hold Interaction
// =========================================================
function handleRollClick() {
    if (!gameState || gameState.phase !== 'play' || gameState.isAnimating) return;

    if (!gameState.hasRolledThisHand) {
        // 無料の初回ロール
        gameState.hasRolledThisHand = true;
        sfx.playRoll();
        rollUnlockedDice(true);
        return;
    }

    // 2回目以降はリロール消費
    if (gameState.rerollsRemaining <= 0) return;

    const unheldDice = gameState.dice.filter(d => !d.held);
    if (unheldDice.length === 0) {
        flashBanner('すべてのダイスがホールドされています！解除してからリロールしてください。');
        return;
    }

    gameState.rerollsRemaining--;
    gameState.stats.rerollsUsed++;
    gameState.stats.rerollsThisHand = (gameState.stats.rerollsThisHand || 0) + 1;

    // スケーリングレリック「回転の記憶」の成長
    gameState.relics.forEach((r, idx) => {
        if (r.id === 'roll_memory') {
            r.state.bonusScore = (r.state.bonusScore || 0) + 6;
            triggerRelicVisual(idx, '+6成長');
        }
    });

    sfx.playRoll();
    rollUnlockedDice(false);
}

function rollUnlockedDice(isInitial) {
    gameState.isAnimating = true;

    // 静寂ダイスは100面の専用ダイス。通常ダイスを先に振り、最後に場の最多目へ寄せる。
    // ホールドされた静寂ダイスは寄らずに固定する。
    gameState.dice.forEach((die, idx) => {
        const isSerene = die.specialDie === 'serene';
        const shouldRoll = (isInitial || !die.held) && !isSerene;
        if (shouldRoll) {
            die.currentFaceIndex = Math.floor(Math.random() * die.faces.length);
        }
    });

    // 静寂ダイス（未ホールドのみ）を場の最多目へ寄せる。
    // 自分自身は最多目の計算に含めないため、複数いても全員同じ目へ寄る。
    const sereneChangedIndices = [];
    gameState.dice.forEach((die, idx) => {
        if (die.specialDie !== 'serene') return;
        if (!isInitial && die.held) return; // ホールドされたら寄らずに固定
        const copiedIndex = chooseSereneCopiedFaceIndex(gameState.dice, idx);
        if (copiedIndex >= 0 && copiedIndex !== die.currentFaceIndex) {
            die.currentFaceIndex = copiedIndex;
            sereneChangedIndices.push(idx);
        } else if (copiedIndex < 0) {
            // 場の最多目がこのダイスの面に無い場合は通常通りランダム
            die.currentFaceIndex = Math.floor(Math.random() * die.faces.length);
            sereneChangedIndices.push(idx);
        }
    });

    // 反響歩の刻印（未ホールドのみ）: 左隣の目へ寄る。左端はそのまま
    gameState.dice.forEach((die, idx) => {
        if (die.passiveDie !== 'echoStep') return;
        if (!isInitial && die.held) return;
        const copiedIndex = chooseEchoStepFaceIndex(gameState.dice, idx);
        if (copiedIndex >= 0 && copiedIndex !== die.currentFaceIndex) {
            die.currentFaceIndex = copiedIndex;
            sereneChangedIndices.push(idx);
        }
    });

    // 描画側のアニメーション対象。通常ロール分 + 静寂で実際に変わった分
    gameState._lastRolledIndices = new Set(
        gameState.dice
            .map((d, i) => (isInitial || !d.held) ? i : -1)
            .filter(i => i >= 0)
    );
    sereneChangedIndices.forEach(i => gameState._lastRolledIndices.add(i));

    renderAll();

    // ロール回転アニメーション付与
    const dieEls = els.diceArea.querySelectorAll('.die');
    if (!gameSettings.skipAnimations && gameSettings.diceAnimation !== false) {
        gameState.dice.forEach((die, i) => {
            const rolled = gameState._lastRolledIndices ? gameState._lastRolledIndices.has(i) : (isInitial || !die.held);
            if (rolled && dieEls[i]) {
                dieEls[i].classList.add('rolling');
            }
        });
    }

    const animDelay = (gameSettings.skipAnimations || gameSettings.diceAnimation === false) ? 0 : 340;
    setTimeout(() => {
        gameState.isAnimating = false;
        renderAll();
    }, animDelay);
}

function toggleHoldDie(index) {
    if (!gameState || gameState.phase !== 'play' || !gameState.hasRolledThisHand || gameState.isAnimating) return;
    const die = gameState.dice[index];
    if (!die) return;

    die.held = !die.held;
    sfx.playHold(die.held);
    renderDiceArea();
    updateControlsState();
}

function moveDie(fromIndex, toIndex) {
    if (!gameState || !Array.isArray(gameState.dice)) return;
    if (fromIndex < 0 || fromIndex >= gameState.dice.length) return;
    if (toIndex < 0 || toIndex >= gameState.dice.length) return;
    if (fromIndex === toIndex) return;
    const [moved] = gameState.dice.splice(fromIndex, 1);
    gameState.dice.splice(toIndex, 0, moved);
    renderAll();
    saveGame();
}

function moveRelic(fromIndex, toIndex) {
    if (!gameState || !Array.isArray(gameState.relics)) return;
    if (fromIndex < 0 || fromIndex >= gameState.relics.length) return;
    if (toIndex < 0 || toIndex >= gameState.relics.length) return;
    if (fromIndex === toIndex) return;
    const [moved] = gameState.relics.splice(fromIndex, 1);
    gameState.relics.splice(toIndex, 0, moved);
    renderAll();
    saveGame();
}

function setupDragReorder(containerEl, itemSelector, onMove) {
    if (!containerEl) return;
    let dragIndex = -1;
    let pressTimer = null;
    let pressedEl = null;
    let pressedIndex = -1;
    let pointerIsDown = false;
    let touchDragActive = false;

    const clearOver = () => containerEl.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
    const finishTouchDrag = () => {
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        if (pressedEl) pressedEl.classList.remove('dragging');
        clearOver();
        pressedEl = null;
        pressedIndex = -1;
        pointerIsDown = false;
        touchDragActive = false;
        dragIndex = -1;
    };

    containerEl.querySelectorAll(itemSelector).forEach((el) => {
        el.setAttribute('draggable', 'true');
        el.addEventListener('dragstart', (e) => {
            const idx = Number(el.dataset.reorderIndex);
            if (!Number.isInteger(idx)) return;
            dragIndex = idx;
            el.classList.add('dragging');
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(idx));
            }
        });
        el.addEventListener('dragend', () => {
            el.classList.remove('dragging');
            clearOver();
            dragIndex = -1;
        });
        el.addEventListener('dragover', (e) => {
            e.preventDefault();
            clearOver();
            el.classList.add('drag-over');
        });
        el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            const toIndex = Number(el.dataset.reorderIndex);
            let fromIndex = dragIndex;
            if (fromIndex < 0 && e.dataTransfer) {
                const raw = e.dataTransfer.getData('text/plain');
                const parsed = Number(raw);
                if (Number.isInteger(parsed)) fromIndex = parsed;
            }
            el.classList.remove('drag-over');
            if (fromIndex >= 0 && Number.isInteger(toIndex) && fromIndex !== toIndex) {
                onMove(fromIndex, toIndex);
            }
            dragIndex = -1;
        });

        // タッチ／ペンでも並び替えられるように長押しドラッグを実装する。
        // 通常タップ（HOLD切り替え）は従来通り。長押しした時だけドラッグ状態にする。
        el.style.touchAction = 'pan-y';
        el.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse') return;
            const idx = Number(el.dataset.reorderIndex);
            if (!Number.isInteger(idx)) return;
            pointerIsDown = true;
            pressedEl = el;
            pressedIndex = idx;
            if (pressTimer) clearTimeout(pressTimer);
            pressTimer = setTimeout(() => {
                if (!pointerIsDown || !pressedEl) return;
                touchDragActive = true;
                dragIndex = pressedIndex;
                pressedEl.classList.add('dragging');
                try { el.setPointerCapture(e.pointerId); } catch (err) {}
                if (navigator.vibrate) navigator.vibrate(12);
            }, 180);
        });
        el.addEventListener('pointermove', (e) => {
            if (!touchDragActive || dragIndex < 0) return;
            e.preventDefault();
            clearOver();
            const target = document.elementFromPoint(e.clientX, e.clientY);
            const holder = target ? target.closest(itemSelector) : null;
            if (holder && containerEl.contains(holder)) holder.classList.add('drag-over');
        });
        el.addEventListener('pointerup', (e) => {
            if (!touchDragActive) {
                finishTouchDrag();
                return;
            }
            const target = document.elementFromPoint(e.clientX, e.clientY);
            const holder = target ? target.closest(itemSelector) : null;
            const toIndex = holder ? Number(holder.dataset.reorderIndex) : -1;
            const fromIndex = dragIndex;
            finishTouchDrag();
            if (fromIndex >= 0 && Number.isInteger(toIndex) && fromIndex !== toIndex) {
                onMove(fromIndex, toIndex);
            }
        });
        el.addEventListener('pointercancel', finishTouchDrag);
    });
}

function flashBanner(htmlText) {
    els.tableStatusBanner.innerHTML = htmlText;
    els.tableStatusBanner.style.borderColor = '#ffbe2e';
    setTimeout(() => {
        if (els.tableStatusBanner) {
            els.tableStatusBanner.style.borderColor = 'rgba(255, 255, 255, 0.08)';
        }
    }, 900);
}

// =========================================================
// Cash In (Score Resolution & Animation)
// =========================================================
async function handleCashIn() {
    if (!gameState || gameState.phase !== 'play' || !gameState.hasRolledThisHand || gameState.isAnimating) return;

    gameState.isAnimating = true;
    updateControlsState();

    const evalResult = evaluateHand(gameState.dice);
    const scoreResult = calculateScore(evalResult, gameState.dice, gameState);
    const skip = gameSettings.skipAnimations;

    // ステップ表示用の初期値（役の基礎スコア + サイズ補正 / 役の基礎倍率 + タロット補正）
    const bossObj = gameState.blindIndex === 2 ? gameState.currentBoss : null;
    const bossFactor = (bossObj && bossObj.noRepeatHand && gameState.playedHandsThisBlind.includes(evalResult.handDef.id)) ? 0.5 : 1;
    let runningChips = scoreResult.baseScore + scoreResult.sizeBonus;
    let runningMult = scoreResult.baseMult + (gameState.tarotMultBonusThisHand || 0);

    const updateLiveScoreUI = (bumpChips, bumpMult) => {
        const dispChips = runningChips < 1e9 ? Math.round(runningChips) : runningChips;
        const dispMult = runningMult < 1e9 ? Number(runningMult.toFixed(2)) : runningMult;
        const dispTotal = dispChips * dispMult;
        if (els.previewChips) els.previewChips.textContent = formatNumber(dispChips);
        if (els.previewMult) els.previewMult.textContent = formatNumber(dispMult);
        if (els.predictedScore) els.predictedScore.textContent = formatNumber(dispTotal);

        if (bumpChips && els.chipsBox) {
            els.chipsBox.classList.remove('bump');
            void els.chipsBox.offsetWidth;
            els.chipsBox.classList.add('bump');
        }
        if (bumpMult && els.multBox) {
            els.multBox.classList.remove('bump');
            void els.multBox.offsetWidth;
            els.multBox.classList.add('bump');
        }
    };

    // まず役の基礎値にリセット表示
    updateLiveScoreUI(true, true);

    // 1. 有効ダイスを左から順に光らせて跳ね、効果を発動させる演出
    const dieEls = els.diceArea.querySelectorAll('.die');
    const triggeringIndices = new Set(scoreResult.dieTriggers.map(t => t.idx));
    gameState.dice.forEach((die, i) => {
        const wrapper = dieEls[i] ? dieEls[i].closest('.die-wrapper') : null;
        if (!dieEls[i]) return;
        if (triggeringIndices.has(i)) {
            dieEls[i].classList.add('cashin-waiting');
        } else {
            dieEls[i].classList.add('cashin-dim');
            if (wrapper) wrapper.classList.add('cashin-dim-wrap');
        }
    });

    const orderedTriggers = [...scoreResult.dieTriggers].sort(
        (a, b) => a.idx - b.idx || (a.retriggerIndex || 0) - (b.retriggerIndex || 0)
    );

    // ステップが進むごとに少しずつ加速する待機時間計算（190ms → 最短35ms）
    const totalSteps = orderedTriggers.length + scoreResult.relicTriggers.length;
    const calcStepDelay = (stepIdx) => {
        if (skip) return 0;
        // 発動数が多いほど加速カーブが強まり、1ステップごとに約8%ずつ短縮
        const accelRate = totalSteps > 20 ? 0.88 : 0.92;
        const delay = 190 * Math.pow(accelRate, stepIdx);
        return Math.max(35, Math.round(delay));
    };

    let currentStep = 0;

    for (let i = 0; i < orderedTriggers.length; i++) {
        const trig = orderedTriggers[i];
        const dieEl = dieEls[trig.idx];
        const wrapper = dieEl ? dieEl.closest('.die-wrapper') : null;
        if (dieEl) {
            dieEl.classList.remove('cashin-waiting', 'cashin-dim', 'cashin-activate');
            if (wrapper) {
                wrapper.classList.remove('cashin-dim-wrap', 'cashin-activate-wrap');
            }
            void dieEl.offsetWidth;
            dieEl.classList.add('cashin-activate');
            if (wrapper) wrapper.classList.add('cashin-activate-wrap');

            if (trig.debuffed) {
                spawnFloatTextOverElement(dieEl, 'DEBUFF!', '#ff3ec8');
                sfx.playChipTick(i);
            } else {
                const isRetrigger = (trig.retriggerIndex || 0) > 0;
                const msgParts = [`${isRetrigger ? '🔁+' : '+'}${formatNumber(trig.chips)}`];
                if (trig.multAdd > 0) msgParts.push(`+${formatNumber(trig.multAdd)}×`);
                if (trig.multMul > 1) msgParts.push(`×${formatNumber(trig.multMul)}`);
                if (trig.nea > 0) msgParts.push(`+${trig.nea}N`);
                const fxColor = isRetrigger ? '#ffd700' : (trig.multMul > 1 ? '#39e6ff' : (trig.multAdd > 0 ? '#ff3ec8' : '#7df2ff'));
                spawnFloatTextOverElement(dieEl, msgParts.join(' '), fxColor);

                const hadChips = trig.chips > 0;
                const hadMult = trig.multAdd > 0 || trig.multMul > 1;
                runningChips += trig.chips;
                runningMult = (runningMult + trig.multAdd) * trig.multMul;
                updateLiveScoreUI(hadChips, hadMult);

                if (hadMult || trig.nea > 0) sfx.playMultHit(i);
                else sfx.playChipTick(i);
            }
        }
        await sleep(calcStepDelay(currentStep++));
        if (dieEl) dieEl.classList.remove('cashin-activate');
        if (wrapper) wrapper.classList.remove('cashin-activate-wrap');
    }

    // 一撃クリア判定
    const megaClear = isOneHandClear(scoreResult.finalScore, gameState.targetScore);

    // 2. 発動レリックを順番にポップ演出（ダイスからの加速を引き継いでさらに速く！）
    for (let i = 0; i < scoreResult.relicTriggers.length; i++) {
        const rt = scoreResult.relicTriggers[i];
        const labels = [];
        if (rt.addS > 0) labels.push(`+${formatNumber(rt.addS)}`);
        if (rt.addM > 0) labels.push(`+${formatNumber(rt.addM)}×`);
        if (rt.mulM > 1) labels.push(`×${formatNumber(rt.mulM)}`);
        if (rt.addNea > 0) labels.push(`+${rt.addNea}N`);
        triggerRelicVisual(rt.relicIndex, labels.join(' '));

        const hadChips = rt.addS > 0;
        const hadMult = rt.addM > 0 || rt.mulM !== 1;
        runningChips += rt.addS;
        runningMult = (runningMult + rt.addM) * rt.mulM;
        updateLiveScoreUI(hadChips, hadMult);

        if (hadMult) sfx.playMultHit(i);
        else sfx.playChipTick(i + 4);
        await sleep(calcStepDelay(currentStep++));
    }
    // ボス重複ペナルティ＆アラネアの天秤などの最終確定値へピタッと同期
    runningChips = scoreResult.totalChips;
    runningMult = scoreResult.totalMult;
    if (els.previewChips) els.previewChips.textContent = formatNumber(scoreResult.totalChips);
    if (els.previewMult) els.previewMult.textContent = formatNumber(scoreResult.totalMult);
    if (els.predictedScore) els.predictedScore.textContent = formatNumber(scoreResult.finalScore);

    // 3. 最終スコア確定＆シェイク
    const isBigScore = scoreResult.finalScore >= gameState.targetScore * 0.65 || scoreResult.totalMult >= 12;
    sfx.playCashInFinal(isBigScore);
    triggerScreenShake(isBigScore ? 'lg' : 'sm');

    // 3.5 超ド派手演出（一撃クリア時のみ）
    if (megaClear) {
        await playMegaClearCelebration(scoreResult);
    }

    if (megaClear) els.roundScorePanel.classList.add('mega-clear-glow');
    els.chipsBox.classList.add('bump');
    els.multBox.classList.add('bump');
    setTimeout(() => {
        els.chipsBox.classList.remove('bump');
        els.multBox.classList.remove('bump');
    }, 240);

    // 統計・履歴更新
    gameState.roundScore += scoreResult.finalScore;
    gameState.stats.handsPlayed++;
    if (scoreResult.finalScore > gameState.stats.bestHandScore) {
        gameState.stats.bestHandScore = scoreResult.finalScore;
    }
    gameState.handPlayCounts[evalResult.handDef.id] = (gameState.handPlayCounts[evalResult.handDef.id] || 0) + 1;
    if (!gameState.playedHandsThisBlind.includes(evalResult.handDef.id)) {
        gameState.playedHandsThisBlind.push(evalResult.handDef.id);
    }

    // Nea獲得 & Boss Tax処理
    if (scoreResult.neaEarned > 0) {
        gameState.nea += scoreResult.neaEarned;
        gameState.stats.totalNeaEarned += scoreResult.neaEarned;
    }
    if (gameState.blindIndex === 2 && gameState.currentBoss && gameState.currentBoss.taxPerHand) {
        gameState.nea = Math.max(0, gameState.nea - gameState.currentBoss.taxPerHand);
    }

    // ハンド消費・ホールド解除
    gameState.handsRemaining--;
    gameState.hasRolledThisHand = false;
    resetDiceForNextHand();

    renderAll();
    await sleep(megaClear && !gameSettings.skipAnimations ? 650 : 320);
    if (megaClear) els.roundScorePanel.classList.remove('mega-clear-glow');

    gameState.isAnimating = false;
    checkPostHandOutcome();
}

async function playMegaClearCelebration(scoreResult) {
    const skip = gameSettings.skipAnimations;
    sfx.playMegaClear();
    triggerScreenShake('lg');
    els.gameLayout.classList.add('mega-celebration');

    const overlay = document.createElement('div');
    overlay.className = 'mega-clear-overlay';
    const ratio = gameState.targetScore > 0 ? ((gameState.roundScore + scoreResult.finalScore) / gameState.targetScore) : 1;
    overlay.innerHTML = `
        <div class="mega-clear-banner">
            <div class="mega-clear-title">ONE-SHOT CLEAR!</div>
            <div class="mega-clear-sub">一撃クリア！</div>
            <div class="mega-clear-score">+${formatNumber(scoreResult.finalScore)}</div>
            <div class="mega-clear-meta">${evalResultName(scoreResult)} × ${scoreResult.totalMult}　超過 ${ratio.toFixed(2)}x</div>
        </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));

    // 放射状に飛ぶ星屑
    if (!skip) spawnMegaClearParticles();

    await sleep(skip ? 0 : 1100);
    overlay.classList.add('hide');
    await sleep(skip ? 0 : 280);
    overlay.remove();
    els.gameLayout.classList.remove('mega-celebration');
}

function evalResultName(scoreResult) {
    return scoreResult.handDef ? scoreResult.handDef.name : '';
}

function spawnMegaClearParticles() {
    const layer = els.fxLayer;
    if (!layer) return;
    const colors = ['#39e6ff', '#ff3ec8', '#ffd23e', '#2effa8', '#ffffff'];
    const centerX = layer.clientWidth / 2;
    const centerY = layer.clientHeight / 2;
    for (let i = 0; i < 42; i++) {
        const p = document.createElement('div');
        p.className = 'mega-particle';
        const angle = Math.random() * Math.PI * 2;
        const dist = 90 + Math.random() * 260;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 60;
        p.style.left = `${centerX}px`;
        p.style.top = `${centerY}px`;
        p.style.background = colors[i % colors.length];
        p.style.setProperty('--dx', `${dx}px`);
        p.style.setProperty('--dy', `${dy}px`);
        p.style.animationDelay = `${Math.random() * 0.18}s`;
        layer.appendChild(p);
        setTimeout(() => p.remove(), 1400);
    }
}

function checkPostHandOutcome() {
    const achieved = gameState.roundScore >= gameState.targetScore;

    if (achieved) {
        if (gameState.handsRemaining > 0) {
            // 目標達成後も確認モーダルは出さず、そのまま次のハンドを振れる状態へ戻す。
            // 次へ進むかどうかはプレイ画面の CASH OUT ボタンでプレイヤーが決める。
            renderAll();
            flashBanner('目標達成！ このまま続けてもう1ハンド振るか、<strong>CASH OUT</strong> で次へ進むか選べます。');
        } else {
            // 最終ハンドで達成 → そのままブラインドクリア
            completeBlind();
        }
        return;
    }

    // 未達成の場合
    if (gameState.handsRemaining <= 0) {
        openGameOverModal();
    } else {
        renderAll();
    }
}

// =========================================================
// Greed System & Round Completion
// =========================================================
function openGreedModal() {
    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea, gameState.levelId, gameState.handsRemaining, gameState.rerollsRemaining);
    const nextThresh = getNextOverkillThreshold(reward.ratio);

    els.greedScoreVal.textContent = formatNumber(gameState.roundScore);
    els.greedRatioVal.textContent = `${reward.ratio.toFixed(2)}x`;
    els.greedRewardVal.textContent = `${reward.totalNea} Nea`;
    els.greedHandsLeft.textContent = `残り ${gameState.handsRemaining} ハンドで稼ぐ`;

    if (nextThresh) {
        els.greedNextHint.textContent = `ヒント: 目標の ${nextThresh.nextRatio.toFixed(1)}x に到達すると超過ボーナスが +${nextThresh.nextBonus} Nea にアップ！`;
    } else {
        els.greedNextHint.textContent = '超過ボーナス上限に到達しています！';
    }

    els.greedModal.classList.remove('hidden');
}

function handleGreedContinue() {
    sfx.playClick();
    els.greedModal.classList.add('hidden');
    renderAll();
}

function completeBlind() {
    els.greedModal.classList.add('hidden');
    sfx.playClear();

    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea, gameState.levelId, gameState.handsRemaining, gameState.rerollsRemaining);

    // 強欲の器レリック成長
    if (reward.overkillNea > 0) {
        gameState.relics.forEach((r, idx) => {
            if (r.id === 'growing_greed') {
                r.state.bonusMult = (r.state.bonusMult || 0) + 4;
                triggerRelicVisual(idx, '+4×成長');
            }
        });
    }

    gameState.nea += reward.totalNea;
    gameState.stats.totalNeaEarned += reward.totalNea;

    // 結果モーダル構築
    const blindTitle = ['Small Blind', 'Big Blind', 'Boss Blind'][gameState.blindIndex];
    els.resultTitle.textContent = `${blindTitle} Cleared!`;
    els.resultMessage.textContent = `目標 ${formatNumber(gameState.targetScore)} に対し ${formatNumber(gameState.roundScore)} (${reward.ratio.toFixed(2)}x) を達成！`;

    const lines = [
        { label: 'ブラインドクリア基本報酬', val: `+${reward.baseNea} Nea` },
        { label: `目標超過ボーナス (${reward.ratio.toFixed(2)}x)`, val: `+${reward.overkillNea} Nea` },
        { label: '利子ボーナス (所持 5 Nea ごとに +1 / 最大5)', val: `+${reward.interestNea} Nea` },
        { label: `残りハンドボーナス (残り ${reward.handsRemaining}回 × +2)`, val: `+${reward.leftoverHandsNea} Nea` },
        { label: `残りリロールボーナス (残り ${reward.rerollsRemaining}回 / 最大 +3)`, val: `+${reward.leftoverRerollsNea} Nea` }
    ];
    els.rewardBreakdown.innerHTML = lines.map(l => `
        <div class="reward-line">
            <span>${l.label}</span>
            <strong class="text-gold">${l.val}</strong>
        </div>
    `).join('');
    els.rewardAmount.textContent = reward.totalNea;

    const isAnte8BossClear = (gameState.ante === GAME_CONFIG.CLEAR_ANTE && gameState.blindIndex === 2 && !gameState.isEndless);
    els.nextRoundBtn.textContent = isAnte8BossClear ? 'Victory Screen ▶' : 'Enter Shop ▶';

    renderAll();
    els.roundResultModal.classList.remove('hidden');
}

function handleNextRoundFromResult() {
    sfx.playClick();
    els.roundResultModal.classList.add('hidden');

    // アンティ8 Boss Blind 撃破時の勝利判定
    if (gameState.ante === GAME_CONFIG.CLEAR_ANTE && gameState.blindIndex === 2 && !gameState.isEndless) {
        openVictoryModal();
        return;
    }

    enterShop();
}

function openVictoryModal() {
    gameState.phase = 'victory';
    registerVictoryClear();
    els.victoryStats.innerHTML = buildRunStatsHtml();
    els.victoryModal.classList.remove('hidden');
    saveGame();
}

function enterEndlessMode() {
    sfx.playClear();
    els.victoryModal.classList.add('hidden');
    gameState.isEndless = true;
    enterShop();
}

function openGameOverModal() {
    sfx.playGameOver();
    gameState.phase = 'gameover';
    const blindName = ['Small Blind', 'Big Blind', 'Boss Blind'][gameState.blindIndex];
    els.gameOverMessage.textContent = `Ante ${gameState.ante} (${blindName}) で力尽きました… (${formatNumber(gameState.roundScore)} / ${formatNumber(gameState.targetScore)})`;
    els.gameOverStats.innerHTML = buildRunStatsHtml();
    els.gameOverModal.classList.remove('hidden');
}

function buildRunStatsHtml() {
    const deckName = gameState.deckName || (gameState.deckId ? getDeckById(gameState.deckId).name : 'スタンダード');
    const levelName = gameState.levelName || getLevelById(gameState.levelId || 'level1').name;
    return `
        <div>初期デッキ: <strong>${deckName}</strong></div>
        <div>レベル: <strong>${levelName}</strong></div>
        <div>累計クリア回数: <strong>${gameMeta.totalClears || 0} 回</strong></div>
        <div>最高クリアレベル: <strong>レベル${gameMeta.highestLevelCleared || 0}</strong></div>
        <div>到達アンティ: <strong>Ante ${gameState.ante}</strong></div>
        <div>所持 Nea: <strong class="text-gold">${gameState.nea} Nea</strong></div>
        <div>最大ハンドスコア: <strong class="text-blue">${formatNumber(gameState.stats.bestHandScore)}</strong></div>
        <div>合計プレイハンド: <strong>${gameState.stats.handsPlayed} 回</strong></div>
        <div>合計リロール: <strong>${gameState.stats.rerollsUsed} 回</strong></div>
        <div>累計獲得 Nea: <strong class="text-gold">${gameState.stats.totalNeaEarned} Nea</strong></div>
    `;
}

// =========================================================
// Shop System
// =========================================================
function getDiscountedCost(baseCost) {
    const hasCharm = gameState.relics.some(r => r.id === 'merchant_charm');
    if (!hasCharm) return baseCost;
    return Math.max(1, Math.floor(baseCost * 0.75));
}

function enterShop() {
    gameState.phase = 'shop';
    gameState.shop.rerollCost = GAME_CONFIG.BASE_SHOP_REROLL_COST;
    generateShopStock();
    els.playTable.classList.add('hidden');
    els.shopTable.classList.remove('hidden');
    renderAll();
}

function generateShopStock() {
    const ownedIds = new Set(gameState.relics.map(r => r.id));
    const availableRelics = RELICS.filter(r => !ownedIds.has(r.id));
    const topLeftItems = [];
    const usedRelicIds = new Set();
    const usedUpgradeIds = new Set();

    // 1. 上段左（3枠）：レリック・秘伝書・刻印・面改造・特殊ダイスをランダムに3つ選出
    const upgradePool = SHOP_UPGRADE_TEMPLATES.filter(t => {
        if (['tarot_pack', 'tarot_single', 'dice_pack', 'relic_pack', 'silver_pack'].includes(t.actionType)) return false;
        if ((t.actionType === 'add_die' || t.actionType === 'add_poly_die') && gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) return false;
        if (t.actionType === 'remove_die' && gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) return false;
        return true;
    });

    for (let i = 0; i < 3; i++) {
        const roll = Math.random();
        // 約40%でレリック、約20%で秘伝書、約40%でダイス追加・刻印・面改造
        if (roll < 0.40) {
            const isLegRoll = Math.random() < (LEGENDARY_RELIC_CONFIG.chance || 0.12);
            const candidates = availableRelics.filter(r => !usedRelicIds.has(r.id) && (isLegRoll ? r.rarity === 'legendary' : r.rarity !== 'legendary'));
            const fallback = availableRelics.filter(r => !usedRelicIds.has(r.id) && r.rarity !== 'legendary');
            const poolToPick = candidates.length ? candidates : fallback;
            if (poolToPick.length) {
                const chosen = weightedPickRelic(poolToPick);
                usedRelicIds.add(chosen.id);
                topLeftItems.push({
                    uid: `sr_${Date.now()}_${i}`,
                    kind: 'relic',
                    relicData: chosen,
                    sold: false,
                    isLegendarySlot: chosen.rarity === 'legendary'
                });
                continue;
            }
        }

        if (roll < 0.60) {
            const randomHand = HAND_TYPES[Math.floor(Math.random() * HAND_TYPES.length)];
            topLeftItems.push({
                uid: `su_tome_${Date.now()}_${i}`,
                kind: 'tome',
                handDef: randomHand,
                name: `『${randomHand.name}』の秘伝書`,
                icon: '📘',
                typeLabel: 'HAND UPGRADE',
                cost: 4,
                desc: `${randomHand.name} の基礎 +${randomHand.levelScoreInc} / 倍率 +${randomHand.levelMultInc}（永続）`,
                sold: false
            });
            continue;
        }

        const upCandidates = upgradePool.filter(t => !usedUpgradeIds.has(t.id));
        if (upCandidates.length) {
            const chosenUp = upCandidates[Math.floor(Math.random() * upCandidates.length)];
            usedUpgradeIds.add(chosenUp.id);
            topLeftItems.push({
                uid: `su_${chosenUp.id}_${Date.now()}_${i}`,
                kind: 'upgrade',
                template: chosenUp,
                sold: false
            });
        }
    }

    // 2. 上段右（確定1枠）：タロット単品を100%の確率で1枚だけ出す（レイアウト位置固定）
    const tarotSingleTemplates = SHOP_UPGRADE_TEMPLATES.filter(t => t.actionType === 'tarot_single');
    if (tarotSingleTemplates.length) {
        const chosenTarot = tarotSingleTemplates[Math.floor(Math.random() * tarotSingleTemplates.length)];
        topLeftItems.push({
            uid: `srt_${chosenTarot.tarotKind}_${Date.now()}`,
            kind: 'tarot_single',
            template: chosenTarot,
            sold: false
        });
    }

    gameState.shop.relics = topLeftItems;

    // 3. 下段パック棚（2枠のみ）：全パックからランダムで2つだけ選出
    const packs = [];
    const basePackTypes = ['dice_pack', 'tarot_pack', 'relic_pack'];
    const shuffledPacks = [...basePackTypes].sort(() => Math.random() - 0.5).slice(0, 2);

    // Ante 3以降は10%の確率で2枠目のパックがシルバーパックに変化
    const minSilverAnte = SILVER_PACK_CONFIG.minAnte ?? 3;
    const silverChance = SILVER_PACK_CONFIG.spawnChance ?? 0.10;
    if ((gameState.ante || 1) >= minSilverAnte && Math.random() < silverChance) {
        shuffledPacks[1] = 'silver_pack';
    }

    shuffledPacks.forEach((pType, idx) => {
        const tpl = SHOP_UPGRADE_TEMPLATES.find(t => t.actionType === pType);
        if (!tpl) return;
        const entry = {
            uid: `su_${pType}_${Date.now()}_${idx}`,
            kind: 'upgrade',
            template: tpl,
            sold: false
        };
        if (pType === 'dice_pack') entry.packChoices = generateDicePackChoices(DICE_PACK_CONFIG.choices || 3);
        if (pType === 'tarot_pack') entry.tarotChoices = generateTarotChoices(TAROT_PACK_CONFIG.choices || 3);
        if (pType === 'relic_pack') entry.relicChoices = generateRelicPackChoices(RELIC_PACK_CONFIG.choices || 3);
        if (pType === 'silver_pack') entry.silverChoices = generateSilverPackChoices(SILVER_PACK_CONFIG.choices || 3);
        packs.push(entry);
    });

    gameState.shop.upgrades = packs;
}

function weightedPickKey(weights) {
    const entries = Object.entries(weights || {});
    if (!entries.length) return null;
    let total = 0;
    const list = entries.map(([key, weight]) => {
        total += Math.max(0, Number(weight) || 0);
        return { key, cum: total };
    });
    if (total <= 0) return entries[0][0];
    const roll = Math.random() * total;
    const found = list.find(x => roll <= x.cum);
    return found ? found.key : list[list.length - 1].key;
}

function createDicePackChoice() {
    const cfg = DICE_PACK_CONFIG;
    const useSpecial = Math.random() < 0.42;
    let sides;
    let specialDie = null;
    let kindLabel;

    if (useSpecial) {
        specialDie = weightedPickKey(cfg.specialWeights);
        const def = SPECIAL_DICE[specialDie];
        sides = def ? def.sides : 6;
        kindLabel = def ? def.name : '特殊ダイス';
    } else {
        const normalKey = weightedPickKey(cfg.normalWeights) || 'd6';
        if (normalKey === 'd6') {
            sides = 6;
            kindLabel = '6面ダイス';
        } else {
            const def = DIE_TYPES[normalKey];
            sides = def ? def.sides : 6;
            kindLabel = def ? def.name : `${sides}面ダイス`;
        }
    }

    const hasPassive = Math.random() < cfg.passiveChance;
    const passiveDie = hasPassive ? weightedPickKey(cfg.passiveWeights) : null;

    return {
        sides,
        specialDie,
        passiveDie,
        kindLabel,
        templateDie: createDie(9999, sides, specialDie)
    };
}

function generateDicePackChoices(count) {
    const choices = [];
    const seen = new Set();
    let guard = 0;
    while (choices.length < count && guard < 60) {
        guard++;
        const choice = createDicePackChoice();
        const key = `${choice.sides}|${choice.specialDie || ''}|${choice.passiveDie || ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        choices.push(choice);
    }
    while (choices.length < count) {
        choices.push(createDicePackChoice());
    }
    return choices;
}

function getDicePackSellBackBase(cost) {
    return Math.max(1, Math.floor((DICE_PACK_CONFIG.sellBackNea || 4) * (cost / Math.max(1, DICE_PACK_CONFIG.cost))));
}

function generateRelicPackChoices(count) {
    const ownedIds = new Set((gameState && gameState.relics ? gameState.relics : []).map(r => r.id));
    const allowLegendary = Math.random() < (RELIC_PACK_CONFIG.allowLegendaryChance || 0.12);
    let pool = RELICS.filter(r => !ownedIds.has(r.id) && (allowLegendary || r.rarity !== 'legendary'));
    if (!pool.length) pool = RELICS.filter(r => !ownedIds.has(r.id));
    if (!pool.length) pool = [...RELICS];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.max(1, count));
}

function getRelicPackSellBackBase(cost) {
    return Math.max(1, Math.floor((RELIC_PACK_CONFIG.sellBackNea || 3) * (cost / Math.max(1, RELIC_PACK_CONFIG.cost))));
}

const SILVER_RELIC_BONUS = {
    loaded_lead: { addScorePerDie: 25, desc: '有効ダイス1個につきスコア +25' },
    golden_pip: { addScorePerMax: 75, desc: '最大面1個につきスコア +75' },
    low_roller: { addScorePerLow: 50, desc: '1か2が1個につきスコア +50' },
    hoarder_stone: { addScorePerNea: 12, desc: '所持Nea1につきスコア +12' },
    jester_die: { addMult: 10, desc: '常に倍率 +10' },
    pair_lover: { addMult: 20, desc: 'ペア系成立時、倍率 +20' },
    straight_arrow: { addMult: 38, desc: 'ストレート成立時、倍率 +38' },
    odd_spirit: { addMultPerOdd: 8, desc: '奇数1個につき倍率 +8' },
    even_spirit: { addMultPerEven: 8, desc: '偶数1個につき倍率 +8' },
    many_enthusiast: { addScore: 400, desc: 'メニー系成立時、スコア +400' },
    roll_memory: { addScorePerReroll: 18, desc: 'リロールするたびに、この加算スコアが +18 成長する' },
    high_gambler: { addMult: 55, desc: 'リロール残り0回のとき、倍率 +55' },
    growing_greed: { addMultPerOverkill: 10, desc: '超過ボーナスNeaを獲得するたびに倍率 +10 成長' },
    supernova_die: { addMultPerPlay: 4, desc: 'その役の累計プレイ回数 × 4 を倍率に加算' },
    obsidian_cube: { mulMult: 1.85, desc: '常に倍率 ×1.85' },
    final_act: { mulMult: 3.2, desc: '残りハンドが1のとき、倍率 ×3.2' },
    midas_cup: { neaPerMax: 2, desc: '最大面1個につき +2 Nea' },
    crimson_crown: { mulMult: 2.8, desc: '3個以上の揃い役で倍率 ×2.8' },
    twinned_mirror: { mulMult: 2.5, desc: '有効ダイス5個以上で倍率 ×2.5' },
    lucky_prism: { mulPerRelic: 1.45, desc: '所持レリック1個につき倍率 ×1.45（乗算で重複）' },
    chaos_catalyst: { growth: 0.55, desc: 'ダイス増減・面改造ごとに倍率 ×0.55 成長' },
    golden_ratio: { mulPer10Nea: 0.75, desc: '所持10 Neaごとに倍率 ×0.75 増加' },
    sleight_of_hand: { passive: '裏早業', desc: '毎ブラインドのリロール +3' },
    merchant_charm: { passive: '裏商人', desc: 'ショップ価格40% OFF（最低1 Nea）' },
    extra_hand_glove: { passive: '裏砂時計', desc: '毎ブラインドの最大ハンド数 +1' },
    left_crest: { mulPerLeft: 1.25, desc: '左のレリック1個につき倍率 ×1.25' },
    right_crest: { mulPerRight: 1.25, desc: '右のレリック1個につき倍率 ×1.25' },
    center_throne: { mulMult: 2.2, desc: '中央にあるとき倍率 ×2.2' },
    edge_warden: { mulMult: 2.2, desc: '端にあるとき倍率 ×2.2' },
    pair_bond: { addScorePerPair: 50, desc: '隣り合うレリックの組1組につきスコア +50' },
    aranea_fang: { mulPerDie: 1.38, desc: '有効ダイス1個ごとに倍率 ×1.38' },
    greed_engine: { addMultPer10: 10, desc: '出目合計10につき倍率 +10' },
    time_engine: { mulMult: 2.3, desc: '常に倍率 ×2.3／リロール残りがあるとき追加で ×1.25' },
    midas_engine: { neaPerDie: 2, mulPer10Nea: 0.25, desc: '有効ダイス1個につき +2 Nea／所持10 Neaごとに倍率 +25%' },
    mirror_engine: { mulPerMirror: 1.5, desc: '両隣とそろう有効ダイス1個につき倍率 ×1.5（乗算）' },
    eternal_pocket_watch: { extraEdgeRetrigger: 2, desc: '両端の有効ダイスをさらに +2回 再発動' },
    aranea_resonance: { extraAllRetrigger: 1, desc: 'すべての有効ダイスをさらに +1回 再発動' }
};

function createSilverRelicFromBase(baseRelic) {
    if (!baseRelic) return null;
    const bonus = SILVER_RELIC_BONUS[baseRelic.id] || {};
    return {
        ...baseRelic,
        id: `silver_${baseRelic.id}`,
        baseRelicId: baseRelic.id,
        isSilver: true,
        name: `裏${baseRelic.name}`,
        rarity: 'legendary',
        cost: Math.max(10, (baseRelic.cost || 5) + 6),
        desc: `【裏】${baseRelic.desc}／裏効果: ${bonus.desc || '数値が大幅に強化される'}`,
        silverBonus: bonus,
        state: baseRelic.initialState ? { ...baseRelic.initialState } : {}
    };
}

function weightedPickRelic(candidates) {
    const weights = RELIC_RARITY_WEIGHTS || { common: 60, uncommon: 30, rare: 10, legendary: 0 };
    let total = 0;
    const list = candidates.map(c => {
        const w = weights[c.rarity] || 20;
        total += w;
        return { item: c, cum: total };
    });
    const roll = Math.random() * total;
    return list.find(x => roll <= x.cum).item;
}

function createSilverTarotFromBase(baseTarotId) {
    const base = TAROT_CARDS[baseTarotId];
    if (!base) return null;
    const silver = {
        ...base,
        id: `silver_${base.id}`,
        baseTarotId: base.id,
        isSilver: true,
        name: `裏${base.name}`,
        cost: (base.cost || 5) + 5,
        sellBack: (base.sellBack || 2) + 3
    };
    if (base.id === 'sun') {
        silver.desc = '全ダイスの全ての面を最大面にし、さらに全面にGlass強化を付与する';
        silver.targetType = 'all_dice_max_glass';
    }
    if (base.id === 'moon') {
        silver.desc = '全ダイスの全ての面を「6」に書き換える';
        silver.targetType = 'all_faces_to_six';
    }
    if (base.id === 'tower') {
        silver.desc = '任意のダイス1個の面を2つ消滅させる';
        silver.targetType = 'die_two_faces_remove';
    }
    if (base.id === 'star') {
        silver.desc = '任意のダイス1個の全ての面にGlass強化を付与';
        silver.targetType = 'die_all_enh_glass';
    }
    if (base.id === 'world') {
        silver.desc = '任意のダイス1個の全ての面にGold強化を付与';
        silver.targetType = 'die_all_enh_gold';
    }
    if (base.id === 'magician') {
        silver.desc = '任意のダイス1個の全ての面にMult強化を付与';
        silver.targetType = 'die_all_enh_mult';
    }
    if (base.id === 'priestess') {
        silver.desc = '任意のダイス1個の全ての面にBonus強化を付与';
        silver.targetType = 'die_all_enh_bonus';
    }
    if (base.id === 'emperor') {
        silver.desc = '全ダイスの全ての面にGold強化を付与';
        silver.targetType = 'all_enh_bonus';
    }
    if (base.id === 'hermit') {
        silver.desc = '任意のダイス1個の全ての面を最大面にし、さらに全面にMult強化を付与する';
        silver.targetType = 'die_all_max_mult';
    }
    if (base.id === 'fortune') {
        silver.desc = '全ダイスを振り直し、さらにリロール回数を2回復';
        silver.targetType = 'reroll_all';
    }
    if (base.id === 'justice') {
        silver.desc = '所持Neaを半分にし、このハンドの倍率 +20';
        silver.targetType = 'nea_trade';
    }
    if (base.id === 'judgement') {
        silver.desc = '残りハンドと最大ハンドが2つ増える';
        silver.targetType = 'extra_hand';
    }
    if (base.id === 'devil') {
        silver.desc = '任意のダイス1個を削除し、代わりに +15 Nea';
        silver.targetType = 'die_remove';
    }
    if (base.id === 'fool') {
        silver.desc = 'リロール回数を全回復する';
        silver.targetType = 'reroll_restore';
    }
    return silver;
}

function generateSilverPackChoices(count) {
    const choices = [];
    const seen = new Set();
    let guard = 0;
    while (choices.length < count && guard < 80) {
        guard++;
        const roll = Math.random();
        let choice = null;
        if (roll < 0.5) {
            const pool = RELICS.filter(r => SILVER_RELIC_BONUS[r.id]);
            const base = pool[Math.floor(Math.random() * pool.length)];
            const silverRelic = createSilverRelicFromBase(base);
            if (silverRelic) choice = { kind: 'silver_relic', def: silverRelic, baseRelic: base, label: silverRelic.name, desc: silverRelic.desc, icon: silverRelic.icon };
        } else if (roll < 0.78) {
            const baseId = Object.keys(TAROT_CARDS)[Math.floor(Math.random() * Object.keys(TAROT_CARDS).length)];
            const silverTarot = createSilverTarotFromBase(baseId);
            if (silverTarot) choice = { kind: 'silver_tarot', def: silverTarot, baseTarotId: baseId, label: silverTarot.name, desc: silverTarot.desc, icon: silverTarot.icon };
        } else {
            const handDef = HAND_TYPES[Math.floor(Math.random() * HAND_TYPES.length)];
            choice = {
                kind: 'silver_tome',
                handDef,
                label: `裏${handDef.name}`,
                desc: `【裏秘伝書】${handDef.name} の基礎スコア +${handDef.levelScoreInc * 5} ／ 倍率 +${handDef.levelMultInc * 5}（永続）`,
                icon: '📖'
            };
        }
        if (!choice) continue;
        const key = `${choice.kind}|${choice.label}`;
        if (seen.has(key)) continue;
        seen.add(key);
        choices.push(choice);
    }
    return choices;
}

function getSilverPackSellBackBase(cost) {
    return Math.max(1, Math.floor((SILVER_PACK_CONFIG.sellBackNea || 6) * (cost / Math.max(1, SILVER_PACK_CONFIG.cost))));
}

function openDicePackModal(entry) {
    if (!pendingDicePackItem || !pendingDicePackItem.entry || pendingDicePackItem.entry.uid !== entry.uid) {
        pendingDicePackItem = { entry, choices: generateDicePackChoices(DICE_PACK_CONFIG.choices || 3) };
        entry.packChoices = pendingDicePackItem.choices;
    }
    const choices = entry.packChoices && entry.packChoices.length ? entry.packChoices : pendingDicePackItem.choices;
    const sellBack = Math.max(1, Math.floor(getDicePackSellBackBase(entry.template ? entry.template.cost : DICE_PACK_CONFIG.cost)));
    els.dicePackTitle.textContent = 'ダイスパック';
    els.dicePackDesc.textContent = `3個の候補から1個を選んで手持ちに追加します（残り ${Math.max(0, (GAME_CONFIG.MAX_DICE_COUNT || 18) - gameState.dice.length)} 個まで追加可能）。選ばずにNea化する場合は +${sellBack} Nea に変換されます。`;
    els.dicePackSellBtn.textContent = `選ばずにNea化する（+${sellBack} Nea）`;
    els.dicePackChoices.innerHTML = '';
    choices.forEach((choice, choiceIdx) => {
        const card = document.createElement('div');
        card.className = 'dice-pack-card';
        const specialDef = choice.specialDie && SPECIAL_DICE[choice.specialDie] ? SPECIAL_DICE[choice.specialDie] : null;
        const passiveDef = choice.passiveDie && DIE_PASSIVES[choice.passiveDie] ? DIE_PASSIVES[choice.passiveDie] : null;
        const facesText = choice.sides >= 1 && choice.sides <= 20
            ? Array.from({ length: choice.sides }, (_, i) => i + 1).join('・')
            : `1〜${choice.sides}`;
        const icon = specialDef ? specialDef.icon : ((DIE_TYPES[`d${choice.sides}`] || {}).icon || '🎲');
        card.innerHTML = `
            <div class="dice-pack-icon">${icon}</div>
            <div class="dice-pack-name">${choice.kindLabel}</div>
            <div class="dice-pack-sub">${choice.sides}面ダイス</div>
            <div class="dice-pack-faces">面構成: ${facesText}</div>
            ${specialDef ? `<div class="dice-pack-effect special">特殊: ${specialDef.desc.replace(/^特殊:\\s*/, '')}</div>` : ''}
            ${passiveDef ? `<div class="dice-pack-effect passive">刻印: ${passiveDef.name} — ${passiveDef.desc.replace(/^パッシブ:\\s*/, '')}</div>` : '<div class="dice-pack-effect none">刻印なし</div>'}
            <button class="btn btn-play dice-pack-pick-btn" data-choice-idx="${choiceIdx}">このダイスを選ぶ</button>
        `;
        card.querySelector('.dice-pack-pick-btn').addEventListener('click', () => pickDicePackChoice(choiceIdx));
        els.dicePackChoices.appendChild(card);
    });
    els.dicePackModal.classList.remove('hidden');
}

function closeDicePackModal() {
    els.dicePackModal.classList.add('hidden');
}

function finishDicePackAsNea() {
    if (!pendingDicePackItem || !pendingDicePackItem.entry) return;
    const entry = pendingDicePackItem.entry;
    const sellBack = Math.max(1, Math.floor(getDicePackSellBackBase(entry.template ? entry.template.cost : DICE_PACK_CONFIG.cost)));
    entry.sold = true;
    gameState.nea += sellBack;
    gameState.stats.totalNeaEarned += sellBack;
    pendingDicePackItem = null;
    closeDicePackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function pickDicePackChoice(choiceIdx) {
    if (!pendingDicePackItem || !pendingDicePackItem.entry) return;
    if (gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) {
        alert('ダイスの所持上限に達しています。');
        return;
    }
    const entry = pendingDicePackItem.entry;
    const choices = entry.packChoices && entry.packChoices.length ? entry.packChoices : pendingDicePackItem.choices;
    const choice = choices[choiceIdx];
    if (!choice) return;
    entry.sold = true;
    const newDie = createDie(gameState.nextDieId++, choice.sides, choice.specialDie || null);
    if (choice.passiveDie && DIE_PASSIVES[choice.passiveDie]) {
        newDie.passiveDie = choice.passiveDie;
    }
    gameState.dice.push(newDie);
    pendingDicePackItem = null;
    closeDicePackModal();
    notifyChaosCatalyst();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function generateTarotChoices(count) {
    const keys = Object.keys(TAROT_CARDS);
    const shuffled = [...keys].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.max(1, count)).map(id => TAROT_CARDS[id]);
}

function getTarotSellBackBase(cost) {
    return Math.max(1, Math.floor((TAROT_PACK_CONFIG.sellBackNea || 3) * (cost / Math.max(1, TAROT_PACK_CONFIG.cost))));
}

function addTarotToHand(tarotId) {
    if (!gameState || !Array.isArray(gameState.tarots)) return false;
    if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) return false;
    const def = TAROT_CARDS[tarotId];
    if (!def) return false;
    gameState.tarots.push({ id: def.id, uid: `tarot_${Date.now()}_${Math.floor(Math.random() * 1e9)}` });
    return true;
}

function removeTarotAt(index) {
    if (!gameState || !Array.isArray(gameState.tarots)) return null;
    if (index < 0 || index >= gameState.tarots.length) return null;
    return gameState.tarots.splice(index, 1)[0];
}

function getTarotDefForOwned(tarotData) {
    if (!tarotData) return null;
    if (tarotData.isSilver && tarotData.def) return tarotData.def;
    if (tarotData.id && tarotData.id.startsWith('silver_')) {
        const baseId = tarotData.id.replace(/^silver_/, '');
        return createSilverTarotFromBase(baseId) || TAROT_CARDS[baseId] || null;
    }
    return TAROT_CARDS[tarotData.id] || null;
}

function useTarotImmediate(tarotData) {
    const def = getTarotDefForOwned(tarotData);
    if (!def) return false;
    const isSilver = !!def.isSilver;
    switch (def.targetType) {
        case 'all_dice_max':
            gameState.dice.forEach(die => {
                const maxIdx = die.faces.indexOf(Math.max(...die.faces));
                die.currentFaceIndex = maxIdx >= 0 ? maxIdx : die.faces.length - 1;
                if (isSilver) {
                    const maxVal = Math.max(...die.faces);
                    die.faces = die.faces.map(() => maxVal);
                }
            });
            return true;
        case 'all_dice_max_glass':
            gameState.dice.forEach(die => {
                const maxVal = Math.max(...die.faces);
                die.faces = die.faces.map(() => maxVal);
                die.enhancements = die.faces.map(() => 'glass');
            });
            return true;
        case 'all_faces_to_six':
            if (!isSilver) return false;
            gameState.dice.forEach(die => {
                die.faces = die.faces.map(() => 6);
            });
            return true;
        case 'all_enh_bonus':
            gameState.dice.forEach(die => {
                die.enhancements = die.faces.map(() => isSilver ? 'gold' : 'bonus');
            });
            return true;
        case 'reroll_all':
            gameState.dice.forEach(die => {
                die.held = false;
                die.currentFaceIndex = Math.floor(Math.random() * die.faces.length);
            });
            gameState.hasRolledThisHand = true;
            if (isSilver) gameState.rerollsRemaining = Math.min(gameState.maxRerolls, gameState.rerollsRemaining + 2);
            return true;
        case 'nea_trade': {
            const half = Math.ceil(gameState.nea / 2);
            gameState.nea = Math.max(0, gameState.nea - half);
            gameState.tarotMultBonusThisHand = (gameState.tarotMultBonusThisHand || 0) + (isSilver ? 20 : 10);
            return true;
        }
        case 'extra_hand': {
            const inc = isSilver ? 2 : 1;
            gameState.maxHands += inc;
            gameState.handsRemaining += inc;
            return true;
        }
        case 'reroll_restore':
            gameState.rerollsRemaining = isSilver ? gameState.maxRerolls : Math.min(gameState.maxRerolls, gameState.rerollsRemaining + 3);
            return true;
        default:
            return false;
    }
}

function executeTarotOnDie(tarotData, dieIndex) {
    const def = getTarotDefForOwned(tarotData);
    const isSilver = !!(def && def.isSilver);
    const die = gameState.dice[dieIndex];
    if (!def || !die) return false;
    switch (def.targetType) {
        case 'die_all_max': {
            const maxVal = Math.max(...die.faces);
            die.faces = die.faces.map(() => maxVal);
            if (isSilver) die.currentFaceIndex = die.faces.length - 1;
            return true;
        }
        case 'die_all_max_mult': {
            const maxVal = Math.max(...die.faces);
            die.faces = die.faces.map(() => maxVal);
            die.enhancements = die.faces.map(() => 'mult');
            return true;
        }
        case 'die_all_six':
            die.faces = die.faces.map(() => 6);
            return true;
        case 'die_two_faces_remove': {
            if (die.faces.length <= 2) {
                alert('面が3つ以上のダイスを選んでください（最低1面残す必要があります）。');
                return false;
            }
            for (let k = 0; k < 2; k++) {
                const rIdx = Math.floor(Math.random() * die.faces.length);
                die.faces.splice(rIdx, 1);
                die.enhancements.splice(rIdx, 1);
            }
            if (die.currentFaceIndex >= die.faces.length) die.currentFaceIndex = die.faces.length - 1;
            if (die.currentFaceIndex < 0) die.currentFaceIndex = 0;
            return true;
        }
        case 'die_all_enh_glass':
            die.enhancements = die.faces.map(() => 'glass');
            return true;
        case 'die_all_enh_gold':
            die.enhancements = die.faces.map(() => 'gold');
            return true;
        case 'die_all_enh_mult':
            die.enhancements = die.faces.map(() => 'mult');
            return true;
        case 'die_all_enh_bonus':
            die.enhancements = die.faces.map(() => 'bonus');
            return true;
        case 'die_remove': {
            if (gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) {
                alert('これ以上ダイスを減らせません。');
                return false;
            }
            const gain = isSilver ? 15 : 8;
            gameState.dice.splice(dieIndex, 1);
            gameState.nea += gain;
            gameState.stats.totalNeaEarned += gain;
            return true;
        }
        default:
            return false;
    }
}

function executeTarotOnFace(tarotData, dieIndex, faceIndex) {
    const def = getTarotDefForOwned(tarotData);
    const isSilver = !!(def && def.isSilver);
    const die = gameState.dice[dieIndex];
    if (!def || !die) return false;
    if (faceIndex < 0 || faceIndex >= die.faces.length) return false;
    switch (def.targetType) {
        case 'die_face_remove': {
            if (die.faces.length <= 1) {
                alert('これ以上面を減らせません。');
                return false;
            }
            die.faces.splice(faceIndex, 1);
            die.enhancements.splice(faceIndex, 1);
            if (die.currentFaceIndex >= die.faces.length) die.currentFaceIndex = die.faces.length - 1;
            if (die.currentFaceIndex > faceIndex) die.currentFaceIndex -= 1;
            if (die.currentFaceIndex < 0) die.currentFaceIndex = 0;
            return true;
        }
        case 'die_face_enh_glass':
            if (isSilver) {
                die.enhancements = die.faces.map(() => 'glass');
            } else {
                die.enhancements[faceIndex] = 'glass';
            }
            return true;
        case 'die_face_enh_gold':
            if (isSilver) {
                die.enhancements = die.faces.map(() => 'gold');
            } else {
                die.enhancements[faceIndex] = 'gold';
            }
            return true;
        case 'die_face_enh_mult':
            if (isSilver) {
                die.enhancements = die.faces.map(() => 'mult');
            } else {
                die.enhancements[faceIndex] = 'mult';
            }
            return true;
        case 'die_face_enh_bonus':
            if (isSilver) {
                die.enhancements = die.faces.map(() => 'bonus');
            } else {
                die.enhancements[faceIndex] = 'bonus';
            }
            return true;
        default:
            return false;
    }
}

function addSilverRelicToHand(silverRelic) {
    if (!gameState || !silverRelic) return false;
    if (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) {
        alert(`レリック枠がいっぱいです（最大${GAME_CONFIG.MAX_RELIC_SLOTS}個）。既存のレリックを売却してから購入してください。`);
        return false;
    }
    gameState.relics.push({ ...silverRelic, state: silverRelic.state ? { ...silverRelic.state } : {} });
    return true;
}

function addSilverTarotToHand(silverTarot) {
    if (!gameState || !Array.isArray(gameState.tarots) || !silverTarot) return false;
    if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) {
        alert('タロットの所持上限（3枚）に達しています。');
        return false;
    }
    gameState.tarots.push({ id: silverTarot.id, uid: `tarot_${Date.now()}_${Math.floor(Math.random() * 1e9)}`, isSilver: true, def: silverTarot });
    return true;
}

function openRelicPackModal(entry) {
    if (!pendingRelicPackItem || !pendingRelicPackItem.entry || pendingRelicPackItem.entry.uid !== entry.uid) {
        pendingRelicPackItem = { entry, choices: entry.relicChoices && entry.relicChoices.length ? entry.relicChoices : generateRelicPackChoices(RELIC_PACK_CONFIG.choices || 3) };
        entry.relicChoices = pendingRelicPackItem.choices;
    }
    const choices = entry.relicChoices && entry.relicChoices.length ? entry.relicChoices : pendingRelicPackItem.choices;
    const sellBack = Math.max(1, Math.floor(getRelicPackSellBackBase(entry.template ? entry.template.cost : RELIC_PACK_CONFIG.cost)));
    els.relicPackTitle.textContent = 'レリックパック';
    els.relicPackDesc.textContent = `3個の候補から1個を選んで所持します（残り ${Math.max(0, GAME_CONFIG.MAX_RELIC_SLOTS - gameState.relics.length)} 枠）。選ばずにNea化する場合は +${sellBack} Nea に変換されます。`;
    els.relicPackSellBtn.textContent = `選ばずにNea化する（+${sellBack} Nea）`;
    els.relicPackChoices.innerHTML = '';
    choices.forEach((def, idx) => {
        const card = document.createElement('div');
        card.className = 'dice-pack-card';
        card.innerHTML = `
            <div class="dice-pack-icon">${def.icon}</div>
            <div class="dice-pack-name">${def.name}</div>
            <div class="dice-pack-sub">${def.rarity.toUpperCase()} RELIC</div>
            <div class="dice-pack-effect">${def.desc}</div>
            <button class="btn btn-play relic-pack-pick-btn" data-choice-idx="${idx}">このレリックを選ぶ</button>
        `;
        card.querySelector('.relic-pack-pick-btn').addEventListener('click', () => pickRelicPackChoice(idx));
        els.relicPackChoices.appendChild(card);
    });
    els.relicPackModal.classList.remove('hidden');
}

function closeRelicPackModal() { els.relicPackModal.classList.add('hidden'); }

function finishRelicPackAsNea() {
    if (!pendingRelicPackItem || !pendingRelicPackItem.entry) return;
    const entry = pendingRelicPackItem.entry;
    const sellBack = Math.max(1, Math.floor(getRelicPackSellBackBase(entry.template ? entry.template.cost : RELIC_PACK_CONFIG.cost)));
    entry.sold = true;
    gameState.nea += sellBack;
    gameState.stats.totalNeaEarned += sellBack;
    pendingRelicPackItem = null;
    closeRelicPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function pickRelicPackChoice(idx) {
    if (!pendingRelicPackItem || !pendingRelicPackItem.entry) return;
    if (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) {
        alert('レリック枠がいっぱいです。');
        return;
    }
    const entry = pendingRelicPackItem.entry;
    const choices = entry.relicChoices && entry.relicChoices.length ? entry.relicChoices : pendingRelicPackItem.choices;
    const def = choices[idx];
    if (!def) return;
    entry.sold = true;
    gameState.relics.push({ ...def, state: def.initialState ? { ...def.initialState } : {} });
    pendingRelicPackItem = null;
    closeRelicPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function openSilverPackModal(entry) {
    if (!pendingSilverPackItem || !pendingSilverPackItem.entry || pendingSilverPackItem.entry.uid !== entry.uid) {
        pendingSilverPackItem = { entry, choices: entry.silverChoices && entry.silverChoices.length ? entry.silverChoices : generateSilverPackChoices(SILVER_PACK_CONFIG.choices || 3) };
        entry.silverChoices = pendingSilverPackItem.choices;
    }
    const choices = entry.silverChoices && entry.silverChoices.length ? entry.silverChoices : pendingSilverPackItem.choices;
    const sellBack = Math.max(1, Math.floor(getSilverPackSellBackBase(entry.template ? entry.template.cost : SILVER_PACK_CONFIG.cost)));
    els.silverPackTitle.textContent = 'シルバーパック';
    els.silverPackDesc.textContent = `レリック・タロット・秘伝書の超上位互換3候補から1つを選べます。選ばずにNea化する場合は +${sellBack} Nea に変換されます。`;
    els.silverPackSellBtn.textContent = `選ばずにNea化する（+${sellBack} Nea）`;
    els.silverPackChoices.innerHTML = '';

    choices.forEach((choice, idx) => {
        if (choice.kind === 'silver_tarot' && choice.def) {
            const def = choice.def;
            const imgSrc = resolveTarotImgSrc(def.baseId || def.id);
            const card = document.createElement('div');
            card.className = 'pack-tarot-art-slot is-silver-inverted';
            card.innerHTML = `
                <div class="tarot-hover-tip">
                    <div class="tip-header">★ SILVER TAROT（裏タロット）★</div>
                    <div class="tip-name">${choice.label}</div>
                    <div class="tip-desc">${choice.desc}</div>
                    <div class="tip-action ready">もう一度タップで獲得</div>
                </div>
                <div class="tarot-art-frame">
                    <img src="${imgSrc}" alt="${choice.label}"
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                    <div class="tarot-art-fallback" style="display:none;">
                        <span class="fb-icon">${choice.icon}</span>
                        <span class="fb-name">${choice.label}</span>
                    </div>
                </div>
            `;

            card.addEventListener('click', (e) => {
                e.stopPropagation();
                const isSelected = card.classList.contains('is-selected');
                document.querySelectorAll('.pack-tarot-art-slot.is-selected, .silver-pack-card.is-selected').forEach(el => {
                    if (el !== card) el.classList.remove('is-selected');
                });
                if (!isSelected) {
                    card.classList.add('is-selected');
                    if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                } else {
                    pickSilverPackChoice(idx);
                }
            });

            els.silverPackChoices.appendChild(card);
            return;
        }

        // 裏レリック・裏秘伝書は従来のカード表示
        const card = document.createElement('div');
        card.className = 'dice-pack-card silver-pack-card';
        card.innerHTML = `
            <div class="dice-pack-icon">${choice.icon}</div>
            <div class="dice-pack-name">${choice.label}</div>
            <div class="dice-pack-sub">${choice.kind === 'silver_relic' ? '裏レリック' : '裏秘伝書'}</div>
            <div class="dice-pack-effect">${choice.desc}</div>
            <button class="btn btn-gold silver-pack-pick-btn" data-choice-idx="${idx}">この裏を選ぶ</button>
        `;
        card.querySelector('.silver-pack-pick-btn').addEventListener('click', () => pickSilverPackChoice(idx));
        els.silverPackChoices.appendChild(card);
    });
    els.silverPackModal.classList.remove('hidden');
}

function closeSilverPackModal() { els.silverPackModal.classList.add('hidden'); }

function finishSilverPackAsNea() {
    if (!pendingSilverPackItem || !pendingSilverPackItem.entry) return;
    const entry = pendingSilverPackItem.entry;
    const sellBack = Math.max(1, Math.floor(getSilverPackSellBackBase(entry.template ? entry.template.cost : SILVER_PACK_CONFIG.cost)));
    entry.sold = true;
    gameState.nea += sellBack;
    gameState.stats.totalNeaEarned += sellBack;
    pendingSilverPackItem = null;
    closeSilverPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function pickSilverPackChoice(idx) {
    if (!pendingSilverPackItem || !pendingSilverPackItem.entry) return;
    const entry = pendingSilverPackItem.entry;
    const choices = entry.silverChoices && entry.silverChoices.length ? entry.silverChoices : pendingSilverPackItem.choices;
    const choice = choices[idx];
    if (!choice) return;
    if (choice.kind === 'silver_relic') {
        if (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) { alert('レリック枠がいっぱいです。'); return; }
        if (!addSilverRelicToHand(choice.def)) return;
    } else if (choice.kind === 'silver_tarot') {
        if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) { alert('タロットの所持上限（3枚）に達しています。'); return; }
        if (!addSilverTarotToHand(choice.def)) return;
    } else if (choice.kind === 'silver_tome') {
        const handId = choice.handDef.id;
        gameState.handLevels[handId] = (gameState.handLevels[handId] || 1) + 5;
    }
    entry.sold = true;
    pendingSilverPackItem = null;
    closeSilverPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function openTarotTargetModal(tarotIndex) {
    const deck = gameState.tarots[tarotIndex];
    const def = deck ? getTarotDefForOwned(deck) : null;
    if (!def) return;

    const isImmediate = ['all_dice_max','all_dice_max_glass','all_faces_to_six','all_enh_bonus','reroll_all','nea_trade','extra_hand','reroll_restore'].includes(def.targetType);
    if (isImmediate) {
        if (useTarotImmediate(deck)) {
            removeTarotAt(tarotIndex);
            sfx.playBuy();
            renderAll();
            saveGame();
            flashBanner(`タロット「${def.name}」を使用しました`);
        }
        return;
    }

    pendingTarotUse = { tarotIndex, tarotData: deck, selectedDieIdx: null, selectedFaceIndices: [] };
    els.tarotTargetTitle.textContent = `タロット「${def.name}」`;
    els.tarotTargetDesc.textContent = def.desc + (def.targetType === 'die_two_faces_remove' ? ' — 同じダイスから消滅させる面を2つ選んでください。' : ' — 対象を選んでください。');
    els.tarotTargetBody.innerHTML = '';

    const infoBar = document.createElement('div');
    infoBar.className = 'tarot-target-infobar';
    infoBar.innerHTML = '💡 面や刻印バッジにカーソルを合わせると効果詳細を確認できます（シアン枠＝現在の出目）';
    els.tarotTargetBody.appendChild(infoBar);

    const dieTargetTypes = [
        'die_all_max', 'die_all_max_mult', 'die_all_six', 'die_remove',
        'die_all_enh_glass', 'die_all_enh_gold', 'die_all_enh_mult', 'die_all_enh_bonus'
    ];

    const list = document.createElement('div');
    list.className = 'forge-dice-list';

    let confirmTwoBtn = null;
    if (def.targetType === 'die_two_faces_remove') {
        confirmTwoBtn = document.createElement('button');
        confirmTwoBtn.className = 'btn btn-gold';
        confirmTwoBtn.style.width = '100%';
        confirmTwoBtn.style.marginBottom = '8px';
        confirmTwoBtn.disabled = true;
        confirmTwoBtn.textContent = '消滅させる面を2つ選択してください（0 / 2）';
        confirmTwoBtn.onclick = () => {
            if (pendingTarotUse && pendingTarotUse.selectedDieIdx !== null && pendingTarotUse.selectedFaceIndices.length === 2) {
                executeSilverTowerTwoFaces(pendingTarotUse.selectedDieIdx, pendingTarotUse.selectedFaceIndices);
            }
        };
        els.tarotTargetBody.appendChild(confirmTwoBtn);
    }

    gameState.dice.forEach((die, dIdx) => {
        const row = document.createElement('div');
        row.className = 'forge-die-row tarot-rich-die-row';

        const label = document.createElement('div');
        label.className = 'forge-die-label';
        const curVal = die.faces[die.currentFaceIndex] ?? '?';
        const pDef = (die.passiveDie && typeof DIE_PASSIVES !== 'undefined') ? DIE_PASSIVES[die.passiveDie] : null;
        label.innerHTML = `
            <strong>Die #${dIdx + 1}</strong>（${getDieKindLabel(die)}）
            <span class="cur-face-pill">現在出目: ${curVal}${die.held ? ' [HOLD]' : ''}</span>
            ${pDef ? `<span class="stamp-pill" data-passive="${die.passiveDie}">🔮 刻印: ${pDef.name}</span>` : ''}
        `;
        if (pDef) {
            const stampEl = label.querySelector('.stamp-pill');
            const showStampInfo = () => { infoBar.innerHTML = `<strong>Die #${dIdx + 1}</strong> — ${getDiePassiveDetailText(die.passiveDie)}`; };
            stampEl.addEventListener('mouseenter', showStampInfo);
            stampEl.addEventListener('click', (e) => { e.stopPropagation(); showStampInfo(); });
        }
        row.appendChild(label);

        const facesRow = document.createElement('div');
        facesRow.className = 'forge-faces-row';
        const isDieSelectMode = dieTargetTypes.includes(def.targetType);

        if (die.faces.length > 20) {
            const note = document.createElement('div');
            note.className = 'forge-die-label';
            note.style.opacity = '0.8';
            note.textContent = `※多面ダイス（1〜${die.faces.length}面）`;
            facesRow.appendChild(note);
        } else {
            die.faces.forEach((val, fIdx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                const enh = die.enhancements[fIdx];
                const isCurrent = fIdx === die.currentFaceIndex;
                btn.className = `forge-face-btn ${enh ? 'enh-' + enh : ''} ${isCurrent ? 'is-current-face' : ''} ${isDieSelectMode ? 'preview-only-face' : ''}`;
                btn.dataset.dieIdx = dIdx;
                btn.dataset.faceIdx = fIdx;
                btn.innerHTML = `
                    ${isCurrent ? '<span class="now-dot">NOW</span>' : ''}
                    <span>${val}</span>
                    ${enh ? `<small>${FACE_ENHANCEMENTS[enh].badge}</small>` : '<small style="opacity:0.45;">通常</small>'}
                `;

                const showFaceInfo = () => {
                    infoBar.innerHTML = `<strong>Die #${dIdx + 1} の ${fIdx + 1}面目（出目: ${val}）</strong> — ${getFaceEnhDetailText(enh)}${isCurrent ? ' 【現在表に出ている面】' : ''}`;
                };
                btn.addEventListener('mouseenter', showFaceInfo);
                btn.addEventListener('focus', showFaceInfo);

                if (isDieSelectMode) {
                    btn.onclick = (e) => { e.stopPropagation(); showFaceInfo(); };
                } else if (def.targetType === 'die_two_faces_remove') {
                    btn.onclick = () => {
                        showFaceInfo();
                        if (die.faces.length <= 2) {
                            alert('面が3つ以上のダイスを選んでください（最低1面残す必要があります）。');
                            return;
                        }
                        if (pendingTarotUse.selectedDieIdx !== dIdx) {
                            pendingTarotUse.selectedDieIdx = dIdx;
                            pendingTarotUse.selectedFaceIndices = [];
                        }
                        const pos = pendingTarotUse.selectedFaceIndices.indexOf(fIdx);
                        if (pos >= 0) {
                            pendingTarotUse.selectedFaceIndices.splice(pos, 1);
                        } else {
                            if (pendingTarotUse.selectedFaceIndices.length >= 2) {
                                pendingTarotUse.selectedFaceIndices.shift();
                            }
                            pendingTarotUse.selectedFaceIndices.push(fIdx);
                        }
                        list.querySelectorAll('.forge-face-btn').forEach(b => {
                            const bd = Number(b.dataset.dieIdx);
                            const bf = Number(b.dataset.faceIdx);
                            const active = bd === pendingTarotUse.selectedDieIdx && pendingTarotUse.selectedFaceIndices.includes(bf);
                            b.style.outline = active ? '2px solid #00f0ff' : '';
                            b.style.boxShadow = active ? '0 0 12px rgba(0, 240, 255, 0.85)' : '';
                            b.style.transform = active ? 'translateY(-2px)' : '';
                        });
                        const cnt = pendingTarotUse.selectedFaceIndices.length;
                        confirmTwoBtn.disabled = cnt !== 2;
                        confirmTwoBtn.textContent = cnt === 2
                            ? `選択した2面を消滅させる（Die #${dIdx + 1}）`
                            : `消滅させる面を2つ選択してください（${cnt} / 2）`;
                    };
                } else {
                    btn.onclick = () => confirmTarotTarget(dIdx, fIdx);
                }
                facesRow.appendChild(btn);
            });
        }
        row.appendChild(facesRow);

        if (isDieSelectMode) {
            const applyBtn = document.createElement('button');
            applyBtn.className = 'btn btn-gold';
            applyBtn.style.marginTop = '4px';
            applyBtn.textContent = def.targetType === 'die_remove'
                ? `このダイスを削除して +${def.isSilver ? 15 : 8} Nea`
                : 'このダイスに適用する';
            applyBtn.onclick = () => confirmTarotTarget(dIdx, null);
            row.appendChild(applyBtn);
        }

        list.appendChild(row);
    });
    els.tarotTargetBody.appendChild(list);
    els.tarotTargetModal.classList.remove('hidden');
}

// 裏塔：選んだダイスの指定2面を消滅させる実行関数
function executeSilverTowerTwoFaces(dieIndex, faceIndices) {
    if (!pendingTarotUse) return;
    const { tarotIndex, tarotData } = pendingTarotUse;
    const def = getTarotDefForOwned(tarotData);
    const die = gameState.dice[dieIndex];
    if (!def || !die || !Array.isArray(faceIndices) || faceIndices.length !== 2) return;
    if (die.faces.length <= 2) {
        alert('面が3つ以上のダイスを選んでください。');
        return;
    }

    // インデックスがズレないよう大きい方から降順で削除する
    const sorted = [...faceIndices].sort((a, b) => b - a);
    sorted.forEach(fIdx => {
        if (fIdx >= 0 && fIdx < die.faces.length) {
            die.faces.splice(fIdx, 1);
            die.enhancements.splice(fIdx, 1);
            if (die.currentFaceIndex > fIdx) die.currentFaceIndex -= 1;
        }
    });
    if (die.currentFaceIndex >= die.faces.length) die.currentFaceIndex = die.faces.length - 1;
    if (die.currentFaceIndex < 0) die.currentFaceIndex = 0;

    removeTarotAt(tarotIndex);
    pendingTarotUse = null;
    els.tarotTargetModal.classList.add('hidden');
    sfx.playBuy();
    renderAll();
    saveGame();
    flashBanner(`タロット「${def.name}」で2面を消滅させました`);
}

function confirmTarotTarget(dieIndex, faceIndex) {
    if (!pendingTarotUse) return;
    const { tarotIndex, tarotData } = pendingTarotUse;
    const def = getTarotDefForOwned(tarotData);
    let ok = false;
    if (faceIndex === null || faceIndex === undefined) {
        ok = executeTarotOnDie(tarotData, dieIndex);
    } else {
        ok = executeTarotOnFace(tarotData, dieIndex, faceIndex);
    }
    if (!ok) return;
    removeTarotAt(tarotIndex);
    pendingTarotUse = null;
    els.tarotTargetModal.classList.add('hidden');
    sfx.playBuy();
    renderAll();
    saveGame();
    flashBanner(`タロット「${def.name}」を使用しました`);
}

function sellTarotAt(index) {
    const deck = gameState.tarots[index];
    const def = deck ? getTarotDefForOwned(deck) : null;
    if (!def) return;
    gameState.nea += def.sellBack || 1;
    gameState.stats.totalNeaEarned += def.sellBack || 1;
    removeTarotAt(index);
    sfx.playBuy();
    renderAll();
    saveGame();
}

function openTarotPackModal(entry) {
    if (!pendingTarotPackItem || !pendingTarotPackItem.entry || pendingTarotPackItem.entry.uid !== entry.uid) {
        pendingTarotPackItem = { entry, choices: entry.tarotChoices && entry.tarotChoices.length ? entry.tarotChoices : generateTarotChoices(TAROT_PACK_CONFIG.choices || 3) };
        entry.tarotChoices = pendingTarotPackItem.choices;
    }
    const choices = entry.tarotChoices && entry.tarotChoices.length ? entry.tarotChoices : pendingTarotPackItem.choices;
    const sellBack = Math.max(1, Math.floor(getTarotSellBackBase(entry.template ? entry.template.cost : TAROT_PACK_CONFIG.cost)));
    els.tarotPackTitle.textContent = 'タロットパック';
    els.tarotPackDesc.textContent = `3枚の候補から1枚を選んで所持します（残り ${Math.max(0, (GAME_CONFIG.MAX_TAROT_SLOTS || 3) - gameState.tarots.length)} 枠）。選ばずにNea化する場合は +${sellBack} Nea に変換されます。`;
    els.tarotPackSellBtn.textContent = `選ばずにNea化する（+${sellBack} Nea）`;
    els.tarotPackChoices.innerHTML = '';

    choices.forEach((def, idx) => {
        const imgSrc = resolveTarotImgSrc(def.baseId || def.id);
        const card = document.createElement('div');
        card.className = 'pack-tarot-art-slot';
        card.innerHTML = `
            <div class="tarot-hover-tip">
                <div class="tip-header">TAROT // 売却 +${def.sellBack} Nea</div>
                <div class="tip-name">${def.name}</div>
                <div class="tip-desc">${def.desc}</div>
                <div class="tip-action ready">もう一度タップで獲得</div>
            </div>
            <div class="tarot-art-frame">
                <img src="${imgSrc}" alt="${def.name}"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="tarot-art-fallback" style="display:none;">
                    <span class="fb-icon">${def.icon}</span>
                    <span class="fb-name">${def.name}</span>
                </div>
            </div>
        `;

        // 1タップで説明表示、2タップで獲得
        card.addEventListener('click', (e) => {
            e.stopPropagation();
            const isSelected = card.classList.contains('is-selected');
            document.querySelectorAll('.pack-tarot-art-slot.is-selected').forEach(el => {
                if (el !== card) el.classList.remove('is-selected');
            });
            if (!isSelected) {
                card.classList.add('is-selected');
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
            } else {
                pickTarotPackChoice(idx);
            }
        });

        els.tarotPackChoices.appendChild(card);
    });
    els.tarotPackModal.classList.remove('hidden');
}

function closeTarotPackModal() {
    els.tarotPackModal.classList.add('hidden');
}

function finishTarotPackAsNea() {
    if (!pendingTarotPackItem || !pendingTarotPackItem.entry) return;
    const entry = pendingTarotPackItem.entry;
    const sellBack = Math.max(1, Math.floor(getTarotSellBackBase(entry.template ? entry.template.cost : TAROT_PACK_CONFIG.cost)));
    entry.sold = true;
    gameState.nea += sellBack;
    gameState.stats.totalNeaEarned += sellBack;
    pendingTarotPackItem = null;
    closeTarotPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function pickTarotPackChoice(idx) {
    if (!pendingTarotPackItem || !pendingTarotPackItem.entry) return;
    if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) {
        alert('タロットの所持上限（3枚）に達しています。');
        return;
    }
    const entry = pendingTarotPackItem.entry;
    const choices = entry.tarotChoices && entry.tarotChoices.length ? entry.tarotChoices : pendingTarotPackItem.choices;
    const def = choices[idx];
    if (!def) return;
    entry.sold = true;
    addTarotToHand(def.id);
    pendingTarotPackItem = null;
    closeTarotPackModal();
    sfx.playBuy();
    renderAll();
    saveGame();
}

function handleShopReroll() {
    if (!gameState || gameState.phase !== 'shop') return;
    const cost = getDiscountedCost(gameState.shop.rerollCost);
    if (gameState.nea < cost) return;

    gameState.nea -= cost;
    gameState.shop.rerollCost++;
    sfx.playBuy();
    generateShopStock();
    renderAll();
}

function buyShopRelic(uid) {
    const entry = gameState.shop.relics.find(x => x.uid === uid);
    if (!entry || entry.sold) return;
    if (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) {
        alert('レリック枠がいっぱいです（最大5個）。既存のレリックを売却してから購入してください。');
        return;
    }

    const price = getDiscountedCost(entry.relicData.cost);
    if (gameState.nea < price) return;

    gameState.nea -= price;
    entry.sold = true;

    const newRelic = {
        ...entry.relicData,
        state: entry.relicData.initialState ? { ...entry.relicData.initialState } : {}
    };
    gameState.relics.push(newRelic);

    sfx.playBuy();
    renderAll();
}

function buyShopTarotSingle(uid) {
    const entry = gameState.shop.relics.find(x => x.uid === uid && x.kind === 'tarot_single');
    if (!entry || entry.sold || !entry.template) return;
    if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) {
        alert('タロットの所持上限（3枚）に達しています。');
        return;
    }
    const price = getDiscountedCost(entry.template.cost);
    if (gameState.nea < price) return;
    if (!addTarotToHand(entry.template.tarotKind)) return;
    gameState.nea -= price;
    entry.sold = true;
    sfx.playBuy();
    renderAll();
    saveGame();
}

function buyShopTopItem(uid) {
    const entry = gameState.shop.relics.find(x => x.uid === uid) || gameState.shop.upgrades.find(x => x.uid === uid);
    if (!entry || entry.sold) return;
    if (entry.kind === 'relic') {
        buyShopRelic(uid);
    } else if (entry.kind === 'tarot_single') {
        buyShopTarotSingle(uid);
    } else {
        buyShopUpgrade(uid);
    }
}

function buyShopUpgrade(uid) {
    const entry = gameState.shop.upgrades.find(x => x.uid === uid) || gameState.shop.relics.find(x => x.uid === uid);
    if (!entry || entry.sold) return;

    const rawCost = entry.kind === 'tome' ? entry.cost : entry.template.cost;
    const price = getDiscountedCost(rawCost);
    if (gameState.nea < price) return;

    if (entry.kind === 'tome') {
        gameState.nea -= price;
        entry.sold = true;
        gameState.handLevels[entry.handDef.id] = (gameState.handLevels[entry.handDef.id] || 1) + 1;
        sfx.playBuy();
        renderAll();
        return;
    }

    const tpl = entry.template;

    // ダイスパック：購入後に3個の候補から1個選ぶ（選ばずNea化も可能）
    if (tpl.actionType === 'dice_pack') {
        if (gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) {
            alert('ダイスの所持上限に達しています。ダイスを減らすか、Nea化はできません。');
            return;
        }
        gameState.nea -= price;
        entry.sold = false;
        pendingDicePackItem = { entry, price, choices: entry.packChoices && entry.packChoices.length ? entry.packChoices : generateDicePackChoices(DICE_PACK_CONFIG.choices || 3) };
        entry.packChoices = pendingDicePackItem.choices;
        sfx.playClick();
        openDicePackModal(entry);
        return;
    }

    // レリックパック：購入後に3個の候補から1個選ぶ（選ばずNea化も可能）
    if (tpl.actionType === 'relic_pack') {
        if (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) {
            alert('レリック枠がいっぱいです。');
            return;
        }
        gameState.nea -= price;
        entry.sold = false;
        pendingRelicPackItem = { entry, price, choices: entry.relicChoices && entry.relicChoices.length ? entry.relicChoices : generateRelicPackChoices(RELIC_PACK_CONFIG.choices || 3) };
        entry.relicChoices = pendingRelicPackItem.choices;
        sfx.playClick();
        openRelicPackModal(entry);
        return;
    }

    // シルバーパック：購入後に3候補から1つ選ぶ（選ばずNea化も可能）
    if (tpl.actionType === 'silver_pack') {
        gameState.nea -= price;
        entry.sold = false;
        pendingSilverPackItem = { entry, price, choices: entry.silverChoices && entry.silverChoices.length ? entry.silverChoices : generateSilverPackChoices(SILVER_PACK_CONFIG.choices || 3) };
        entry.silverChoices = pendingSilverPackItem.choices;
        sfx.playClick();
        openSilverPackModal(entry);
        return;
    }

    // タロットパック：購入後に3枚の候補から1枚選ぶ（選ばずNea化も可能）
    if (tpl.actionType === 'tarot_pack') {
        if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) {
            alert('タロットの所持上限（3枚）に達しています。');
            return;
        }
        gameState.nea -= price;
        entry.sold = false;
        pendingTarotPackItem = { entry, price, choices: entry.tarotChoices && entry.tarotChoices.length ? entry.tarotChoices : generateTarotChoices(TAROT_PACK_CONFIG.choices || 3) };
        entry.tarotChoices = pendingTarotPackItem.choices;
        sfx.playClick();
        openTarotPackModal(entry);
        return;
    }

    // タロット単品：購入して所持欄に追加
    if (tpl.actionType === 'tarot_single') {
        if (gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) {
            alert('タロットの所持上限（3枚）に達しています。');
            return;
        }
        if (!addTarotToHand(tpl.tarotKind)) return;
        gameState.nea -= price;
        entry.sold = true;
        sfx.playBuy();
        renderAll();
        saveGame();
        return;
    }

    // 多面ダイス / 特殊効果ダイスを追加
    if (tpl.actionType === 'add_poly_die') {
        if (gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) {
            alert(`ダイスの所持上限（${GAME_CONFIG.MAX_DICE_COUNT}個）に達しています。`);
            return;
        }
        const def = (typeof DIE_TYPES !== 'undefined' && DIE_TYPES[tpl.addKind]) || (typeof SPECIAL_DICE !== 'undefined' && SPECIAL_DICE[tpl.addKind]);
        if (!def) {
            console.warn('Unknown addKind:', tpl.addKind);
            return;
        }
        gameState.nea -= price;
        entry.sold = true;
        const isSpecial = Boolean(typeof SPECIAL_DICE !== 'undefined' && SPECIAL_DICE[tpl.addKind]);
        const sides = def.sides || 6;
        gameState.dice.push(createDie(gameState.nextDieId++, sides, isSpecial ? tpl.addKind : null));
        if (typeof notifyChaosCatalyst === 'function') notifyChaosCatalyst();
        if (typeof sfx !== 'undefined' && sfx.playBuy) sfx.playBuy();
        renderAll();
        if (typeof saveGame === 'function') saveGame();
        return;
    }

    // ダイス刻印パッシブ: 対象ダイスを選んで刻印を付与（1ダイス1つまで）
    if (tpl.actionType === 'add_passive') {
        pendingForgeItem = { entry, price, tpl };
        openForgeModal(tpl);
        return;
    }

    if (tpl.actionType === 'add_die') {
        if (gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) return;
        gameState.nea -= price;
        entry.sold = true;
        gameState.dice.push(createDefaultDie(gameState.nextDieId++));
        notifyChaosCatalyst();
        sfx.playBuy();
        renderAll();
        return;
    }

    // 対象選択が必要なアクション（remove_die / forge_face）
    pendingForgeItem = { entry, price };
    openForgeModal(tpl);
}

function notifyChaosCatalyst() {
    gameState.relics.forEach((r, idx) => {
        if (r.id === 'chaos_catalyst') {
            r.state.mulBonus = Number(((r.state.mulBonus || 1.0) + 0.35).toFixed(2));
            triggerRelicVisual(idx, `×${r.state.mulBonus}`);
        }
    });
}

// 面の強化効果＆刻印効果の詳しい説明文を取得する共通ヘルパー
function getFaceEnhDetailText(enhKey) {
    if (!enhKey || !FACE_ENHANCEMENTS[enhKey]) return '通常面（特殊効果なし）';
    const info = FACE_ENHANCEMENTS[enhKey];
    const detailMap = {
        bonus: 'スコア +15',
        mult: '倍率 +4',
        glass: '倍率 ×1.5（確率で消滅）',
        gold: '確定時 +2 Nea'
    };
    return `${info.name || info.badge}強化：${info.desc || detailMap[enhKey] || ''}`;
}

function getDiePassiveDetailText(passiveKey) {
    if (!passiveKey || typeof DIE_PASSIVES === 'undefined' || !DIE_PASSIVES[passiveKey]) return '';
    const p = DIE_PASSIVES[passiveKey];
    return `刻印【${p.name}】：${p.desc || ''}`;
}

function openForgeModal(tpl) {
    sfx.playClick();
    if (tpl.actionType === 'remove_die') {
        els.forgeModalTitle.textContent = '削除するダイスを選択';
        els.forgeModalDesc.textContent = '削除したいダイスの行にある「このダイスを削除」を押してください。';
    } else if (tpl.actionType === 'add_passive') {
        els.forgeModalTitle.textContent = `${tpl.name} を刻印`;
        els.forgeModalDesc.textContent = `${tpl.desc} — 刻印するダイスを選んでください。刻印は1つのダイスに1つまでです。`;
    } else {
        els.forgeModalTitle.textContent = tpl.name;
        els.forgeModalDesc.textContent = `${tpl.desc} — 改造したいダイスの面をクリックしてください。`;
    }

    els.forgeDiceList.innerHTML = '';

    // リアルタイム効果詳細バー
    const infoBar = document.createElement('div');
    infoBar.className = 'tarot-target-infobar';
    infoBar.innerHTML = '💡 面や刻印バッジにカーソルを合わせると効果詳細を確認できます（シアン枠＝現在の出目）';
    els.forgeDiceList.appendChild(infoBar);

    const isDieSelectMode = (tpl.actionType === 'add_passive' || tpl.actionType === 'remove_die');

    gameState.dice.forEach((die, dIdx) => {
        const row = document.createElement('div');
        row.className = 'forge-die-row tarot-rich-die-row';

        // 上段：ダイス名・現在出目・所持刻印バッジ
        const label = document.createElement('div');
        label.className = 'forge-die-label';
        const curVal = die.faces[die.currentFaceIndex] ?? '?';
        const pDef = (die.passiveDie && typeof DIE_PASSIVES !== 'undefined') ? DIE_PASSIVES[die.passiveDie] : null;
        label.innerHTML = `
            <strong>Die #${dIdx + 1}</strong>（${getDieKindLabel(die)}）
            <span class="cur-face-pill">現在出目: ${curVal}${die.held ? ' [HOLD]' : ''}</span>
            ${pDef ? `<span class="stamp-pill" data-passive="${die.passiveDie}">🔮 刻印: ${pDef.name}</span>` : ''}
        `;
        if (pDef) {
            const stampEl = label.querySelector('.stamp-pill');
            const showStampInfo = () => { infoBar.innerHTML = `<strong>Die #${dIdx + 1}</strong> — ${getDiePassiveDetailText(die.passiveDie)}`; };
            stampEl.addEventListener('mouseenter', showStampInfo);
            stampEl.addEventListener('click', (e) => { e.stopPropagation(); showStampInfo(); });
        }
        row.appendChild(label);

        // 中段：全出目と強化バッジのプレビュー（20面以下は全ボタン表示、D100等はサマリー表示）
        if (die.faces.length > 20) {
            const note = document.createElement('div');
            note.className = 'forge-die-label';
            note.style.opacity = '0.8';
            note.textContent = `※多面ダイス（1〜${die.faces.length}面 / 個別面改造は対象外）`;
            row.appendChild(note);
        } else {
            const facesRow = document.createElement('div');
            facesRow.className = 'forge-faces-row';
            die.faces.forEach((val, fIdx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                const enh = die.enhancements[fIdx];
                const isCurrent = fIdx === die.currentFaceIndex;
                btn.className = `forge-face-btn ${enh ? 'enh-' + enh : ''} ${isCurrent ? 'is-current-face' : ''} ${isDieSelectMode ? 'preview-only-face' : ''}`;
                btn.innerHTML = `
                    ${isCurrent ? '<span class="now-dot">NOW</span>' : ''}
                    <span>${val}</span>
                    ${enh ? `<small>${FACE_ENHANCEMENTS[enh].badge}</small>` : '<small style="opacity:0.45;">通常</small>'}
                `;
                const showFaceInfo = () => {
                    infoBar.innerHTML = `<strong>Die #${dIdx + 1} の ${fIdx + 1}面目（出目: ${val}）</strong> — ${getFaceEnhDetailText(enh)}${isCurrent ? ' 【現在表に出ている面】' : ''}`;
                };
                btn.addEventListener('mouseenter', showFaceInfo);
                btn.addEventListener('focus', showFaceInfo);

                if (isDieSelectMode) {
                    btn.onclick = (e) => { e.stopPropagation(); showFaceInfo(); };
                } else {
                    btn.onclick = () => executeForgeFace(dIdx, fIdx, tpl.forgeMode);
                }
                facesRow.appendChild(btn);
            });
            row.appendChild(facesRow);
        }

        // 下段：刻印・削除の実行ボタン
        if (tpl.actionType === 'add_passive') {
            if (die.passiveDie) {
                const occupied = document.createElement('div');
                occupied.className = 'forge-die-label';
                occupied.style.color = '#facc15';
                occupied.textContent = `※すでに「${pDef ? pDef.name : die.passiveDie}」が刻印済みです（${pDef ? pDef.desc : ''}）`;
                row.appendChild(occupied);
            } else {
                const engraveBtn = document.createElement('button');
                engraveBtn.className = 'btn btn-gold';
                engraveBtn.textContent = 'このダイスに刻印する';
                engraveBtn.onclick = () => executeEngraveDie(dIdx);
                row.appendChild(engraveBtn);
            }
        } else if (tpl.actionType === 'remove_die') {
            const delBtn = document.createElement('button');
            delBtn.className = 'btn btn-roll';
            delBtn.textContent = 'このダイスを削除する';
            delBtn.onclick = () => executeRemoveDie(dIdx);
            row.appendChild(delBtn);
        }

        els.forgeDiceList.appendChild(row);
    });

    els.forgeModal.classList.remove('hidden');
}

function executeRemoveDie(dIdx) {
    if (!pendingForgeItem || gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) return;
    gameState.nea -= pendingForgeItem.price;
    pendingForgeItem.entry.sold = true;
    gameState.dice.splice(dIdx, 1);
    pendingForgeItem = null;

    els.forgeModal.classList.add('hidden');
    notifyChaosCatalyst();
    sfx.playBuy();
    renderAll();
}

function executeEngraveDie(dIdx) {
    if (!pendingForgeItem || !pendingForgeItem.tpl) return;
    const tpl = pendingForgeItem.tpl;
    if (!DIE_PASSIVES[tpl.passiveKind]) return;
    const die = gameState.dice[dIdx];
    if (!die || die.passiveDie) return;

    gameState.nea -= pendingForgeItem.price;
    pendingForgeItem.entry.sold = true;
    pendingForgeItem = null;

    die.passiveDie = tpl.passiveKind;

    els.forgeModal.classList.add('hidden');
    notifyChaosCatalyst();
    sfx.playBuy();
    renderAll();
}

function executeForgeFace(dIdx, fIdx, mode) {
    if (!pendingForgeItem) return;
    const die = gameState.dice[dIdx];
    if (!die) return;

    const maxFace = die.faces.length;
    if (mode === 'set_max') {
        die.faces[fIdx] = maxFace;
    } else if (mode === 'plus_1') {
        die.faces[fIdx] = Math.min(maxFace, die.faces[fIdx] + 1);
    } else if (mode === 'enh_bonus') {
        die.enhancements[fIdx] = 'bonus';
    } else if (mode === 'enh_mult') {
        die.enhancements[fIdx] = 'mult';
    } else if (mode === 'enh_gold') {
        die.enhancements[fIdx] = 'gold';
    } else if (mode === 'enh_glass') {
        die.enhancements[fIdx] = 'glass';
    }

    gameState.nea -= pendingForgeItem.price;
    pendingForgeItem.entry.sold = true;
    pendingForgeItem = null;

    els.forgeModal.classList.add('hidden');
    notifyChaosCatalyst();
    sfx.playBuy();
    renderAll();
}

function sellRelic(rIdx, e) {
    e.stopPropagation();
    if (!gameState || (gameState.phase !== 'shop' && gameState.phase !== 'play')) return;
    const relic = gameState.relics[rIdx];
    if (!relic) return;

    const refund = Math.max(1, Math.floor(relic.cost / 2));
    gameState.nea += refund;
    gameState.relics.splice(rIdx, 1);
    hideTooltip();
    sfx.playBuy();
    renderAll();
}

function handleNextBlindFromShop() {
    sfx.playClick();
    if (gameState.blindIndex < 2) {
        gameState.blindIndex++;
    } else {
        gameState.blindIndex = 0;
        gameState.ante++;
        pickBossForCurrentAnte();
    }
    setupBlind();
}

// =========================================================
// Rendering Functions
// =========================================================
function renderAll() {
    if (!gameState) return;
    renderSidebar();
    renderRelicsBar();
    renderTarotsBar();
    if (gameState.phase === 'play') {
        renderDiceArea();
        updateControlsState();
    } else if (gameState.phase === 'shop') {
        renderShop();
    }
    saveGame();
}

function renderSidebar() {
    const blindNames = ['SMALL BLIND', 'BIG BLIND', 'BOSS BLIND'];
    els.blindBadge.textContent = blindNames[gameState.blindIndex];
    els.blindCard.classList.toggle('is-big', gameState.blindIndex === 1);
    els.blindCard.classList.toggle('is-boss', gameState.blindIndex === 2);

    const levelDef = getLevelById(gameState.levelId || gameMeta.selectedLevelId || 'level1');
    els.roundDisplay.textContent = gameState.isEndless
        ? `Endless ${levelDef.name} Ante ${gameState.ante}`
        : `${levelDef.name} Ante ${gameState.ante}/${GAME_CONFIG.CLEAR_ANTE}`;

    if (gameState.blindIndex === 2 && gameState.currentBoss) {
        els.bossEffectBox.classList.remove('hidden');
        els.bossName.textContent = gameState.currentBoss.name;
        els.bossDesc.textContent = gameState.currentBoss.desc;
    } else {
        els.bossEffectBox.classList.add('hidden');
    }

    els.targetScore.textContent = formatNumber(gameState.targetScore);
    els.currentScore.textContent = formatNumber(gameState.roundScore);

    const ratio = gameState.targetScore > 0 ? gameState.roundScore / gameState.targetScore : 0;
    els.overkillRatio.textContent = `${ratio.toFixed(2)}x`;
    const pct = Math.min(100, ratio * 100);
    els.scoreProgressBar.style.width = `${pct}%`;

    const isCleared = gameState.roundScore >= gameState.targetScore;
    els.roundScorePanel.classList.toggle('cleared', isCleared);

    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea, gameState.levelId, gameState.handsRemaining, gameState.rerollsRemaining);
    els.rewardPreview.innerHTML = `Clear: <strong>${reward.baseNea} Nea</strong> (+${reward.overkillNea} Overkill / +${reward.interestNea} 利子 / 残りボーナス +${(reward.leftoverHandsNea || 0) + (reward.leftoverRerollsNea || 0)})`;

    // 役プレビュー（確定アニメーション中はリアルタイム更新を優先するため触らない）
    if (!gameState.isAnimating) {
        if (gameState.hasRolledThisHand) {
            const evalRes = evaluateHand(gameState.dice);
            const calcRes = calculateScore(evalRes, gameState.dice, gameState);

            els.currentHandName.textContent = evalRes.handDef.name + (calcRes.repeatPenalty ? ' (再使用半減)' : '');
            els.currentHandLevel.textContent = `Lv.${calcRes.handLevel}`;
            els.currentHandLevel.classList.remove('hidden');

            if (evalRes.sizeBonus > 0) {
                els.handSizeBonusTag.textContent = `サイズ補正: ${evalRes.sizeLabel}`;
                els.handSizeBonusTag.classList.remove('hidden');
            } else {
                els.handSizeBonusTag.classList.add('hidden');
            }

            // 確定前は役の基礎値のみ表示し、合計予測スコアは隠す
            const initChips = calcRes.baseScore + calcRes.sizeBonus;
            const initMult = calcRes.baseMult + (gameState.tarotMultBonusThisHand || 0);
            els.previewChips.textContent = formatNumber(initChips);
            els.previewMult.textContent = formatNumber(initMult);
            els.predictedScore.textContent = '???';

            const isHot = calcRes.finalScore >= gameState.targetScore || calcRes.totalMult >= 10;
            els.handPreviewPanel.classList.toggle('on-fire', isHot);
        } else {
            els.currentHandName.textContent = gameState.phase === 'shop' ? 'IN SHOP' : 'ROLL TO START';
            els.currentHandLevel.classList.add('hidden');
            els.handSizeBonusTag.classList.add('hidden');
            els.previewChips.textContent = '0';
            els.previewMult.textContent = '0';
            els.predictedScore.textContent = '0';
            els.handPreviewPanel.classList.remove('on-fire');
        }
    }

    els.handsRemaining.textContent = gameState.handsRemaining;
    els.rollsRemaining.textContent = gameState.rerollsRemaining;
    els.neaCount.textContent = gameState.nea;
}

let tooltipPinned = false;

function renderRelicsBar() {
    els.relicCountBadge.textContent = `${gameState.relics.length} / ${GAME_CONFIG.MAX_RELIC_SLOTS}`;
    els.relicsBar.innerHTML = '';

    for (let i = 0; i < GAME_CONFIG.MAX_RELIC_SLOTS; i++) {
        const relic = gameState.relics[i];
        if (!relic) {
            const empty = document.createElement('div');
            empty.className = 'relic-slot-empty';
            empty.textContent = 'EMPTY SLOT';
            els.relicsBar.appendChild(empty);
            continue;
        }

        const card = document.createElement('div');
        card.className = `relic-card rarity-${relic.rarity}`;
        card.dataset.relicIdx = i;
        card.dataset.reorderIndex = i;
        card.title = 'ドラッグで並び替え';

        let dynamicBadge = '';
        if (relic.id === 'roll_memory') dynamicBadge = `+${relic.state.bonusScore || 0} Score`;
        else if (relic.id === 'growing_greed') dynamicBadge = `+${relic.state.bonusMult || 0} Mult`;
        else if (relic.id === 'chaos_catalyst') dynamicBadge = `×${relic.state.mulBonus || 1.0}`;
        else if (relic.id === 'hoarder_stone') dynamicBadge = `+${gameState.nea * 5} Score`;
        else if (relic.id === 'golden_ratio') dynamicBadge = `×${(1 + Math.floor(gameState.nea / 10) * 0.5).toFixed(1)}`;
        else if (relic.id === 'lucky_prism') dynamicBadge = `×${Math.pow(1.35, gameState.relics.length).toFixed(2)}`;
        else if (relic.id === 'left_crest') dynamicBadge = `左×${i} ×${Math.pow(1.12, i).toFixed(2)}`;
        else if (relic.id === 'right_crest') dynamicBadge = `右×${Math.max(0, gameState.relics.length - i - 1)} ×${Math.pow(1.12, Math.max(0, gameState.relics.length - i - 1)).toFixed(2)}`;
        else if (relic.id === 'center_throne') dynamicBadge = (i > 0 && i < gameState.relics.length - 1) ? '中央 ×1.6' : '端では不発';
        else if (relic.id === 'edge_warden') dynamicBadge = (i === 0 || i === gameState.relics.length - 1) ? '端 ×1.6' : '中央では不発';
        else if (relic.id === 'pair_bond') dynamicBadge = `組×${Math.max(0, gameState.relics.length - 1)} +${Math.max(0, gameState.relics.length - 1) * 20}`;

        const sellPrice = Math.max(1, Math.floor(relic.cost / 2));

        card.innerHTML = `
            <div class="relic-top">
                <span class="relic-icon">${relic.icon}</span>
                <span class="relic-rarity-dot">${relic.rarity}</span>
            </div>
            <div class="relic-name">${relic.name}</div>
            <div class="relic-val-badge">${dynamicBadge || 'PASSIVE'}</div>
            <button class="relic-sell-btn" title="売却">売 +${sellPrice}N</button>
        `;

        card.querySelector('.relic-sell-btn').addEventListener('click', (e) => sellRelic(i, e));
        card.addEventListener('mouseenter', (e) => showRelicTooltip(relic, e));
        card.addEventListener('mousemove', moveTooltip);
        card.addEventListener('mouseleave', hideTooltipUnlessPinned);
        card.addEventListener('click', (e) => {
            if (e.target.closest('.relic-sell-btn')) return;
            showRelicTooltip(relic, e);
            tooltipPinned = true;
        });

        els.relicsBar.appendChild(card);
    }

    setupDragReorder(els.relicsBar, '.relic-card', moveRelic);
}

// タロットIDから画像ファイル名（images/tarot_〇〇.png）を解決する共通関数
function resolveTarotImgSrc(rawId) {
    let clean = String(rawId || '').replace(/^silver_/, '').replace(/^tarot_/, '');
    return `images/tarot_${clean}.png`;
}

// 裏タロット（シルバーパック産）かどうか判定する共通関数
function checkIsSilverTarot(slotOrDef) {
    if (!slotOrDef) return false;
    if (slotOrDef.isSilver || slotOrDef.isSilverTarot || slotOrDef.kind === 'silver_tarot') return true;
    const idStr = String(slotOrDef.id || slotOrDef.tarotId || '');
    return idStr.startsWith('silver_');
}

function renderTarotsBar() {
    if (!els.tarotsBar) return;
    els.tarotsBar.innerHTML = '';
    if (els.tarotCountBadge) {
        els.tarotCountBadge.textContent = `${gameState.tarots.length} / ${GAME_CONFIG.MAX_TAROT_SLOTS || 3}`;
    }
    for (let i = 0; i < (GAME_CONFIG.MAX_TAROT_SLOTS || 3); i++) {
        const slotData = gameState.tarots[i];
        if (!slotData) {
            const empty = document.createElement('div');
            empty.className = 'tarot-slot-empty';
            empty.textContent = 'EMPTY';
            els.tarotsBar.appendChild(empty);
            continue;
        }
        const def = getTarotDefForOwned(slotData);
        if (!def) continue;
        const isSilver = checkIsSilverTarot(slotData) || checkIsSilverTarot(def);
        const baseId = def.baseId || slotData.baseId || def.id || slotData.id;
        const imgSrc = resolveTarotImgSrc(baseId);

        const card = document.createElement('div');
        card.className = `owned-tarot-art-slot ${isSilver ? 'is-silver-inverted' : ''}`;
        card.dataset.tarotIdx = i;
        card.innerHTML = `
            <div class="tarot-hover-tip owned-tip">
                <div class="tip-header">${isSilver ? '★ SILVER TAROT ★' : 'TAROT'}</div>
                <div class="tip-name">${def.name}</div>
                <div class="tip-desc">${def.desc}</div>
                <div class="owned-tip-actions">
                    <button class="btn btn-gold tarot-use-btn">使う</button>
                    <button class="btn btn-secondary tarot-sell-btn">売 +${def.sellBack}N</button>
                </div>
            </div>
            <div class="tarot-art-frame">
                <img src="${imgSrc}" alt="${def.name}"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="tarot-art-fallback" style="display:none;">
                    <span class="fb-icon">${def.icon}</span>
                    <span class="fb-name">${def.name}</span>
                </div>
            </div>
        `;

        card.querySelector('.tarot-use-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openTarotTargetModal(i);
        });
        card.querySelector('.tarot-sell-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            sellTarotAt(i);
        });

        // 1タップで黒説明表示、2タップで使用モーダルを開く
        card.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            e.stopPropagation();
            const isSelected = card.classList.contains('is-selected');
            document.querySelectorAll('.owned-tarot-art-slot.is-selected').forEach(el => {
                if (el !== card) el.classList.remove('is-selected');
            });
            if (!isSelected) {
                card.classList.add('is-selected');
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
            } else {
                openTarotTargetModal(i);
            if (!isSelected) {
                card.classList.add('is-selected');
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
            } else {
                card.classList.remove('is-selected');
                openTarotTargetModal(i);
            }

            }
        });

        els.tarotsBar.appendChild(card);
    }
}

// 正多面体ごとのSVGポリゴン座標（viewBox 0 0 100 100）
const POLY_SVG_SHAPES = {
    4:  { tag: 'polygon', attrs: 'points="50,5 95,93 5,93"' },
    8:  { tag: 'polygon', attrs: 'points="50,4 96,50 50,96 4,50"' },
    10: { tag: 'polygon', attrs: 'points="50,4 78,13 96,39 87,78 50,96 13,78 4,39 22,13"' },
    12: { tag: 'polygon', attrs: 'points="26,5 74,5 96,50 74,95 26,95 4,50"' },
    20: { tag: 'polygon', attrs: 'points="50,4 91,27 91,73 50,96 9,73 9,27"' },
    100:{ tag: 'circle',  attrs: 'cx="50" cy="50" r="46"' }
};

function renderDiceArea() {
    els.diceArea.innerHTML = '';
    els.diceArea.dataset.diceCount = String(gameState.dice.length);

    const evalRes = gameState.hasRolledThisHand ? evaluateHand(gameState.dice) : null;
    const contribSet = new Set(evalRes ? evalRes.contributingIndices : []);
    const bossObj = gameState.blindIndex === 2 ? gameState.currentBoss : null;

    gameState.dice.forEach((die, idx) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'die-wrapper';
        wrapper.dataset.reorderIndex = idx;
        wrapper.title = 'ドラッグで並び替え（クリックでHOLD）';

        const val = die.faces[die.currentFaceIndex];
        const enh = die.enhancements[die.currentFaceIndex];
        const isScoring = gameState.hasRolledThisHand && contribSet.has(idx);
        const debuffed = gameState.hasRolledThisHand && isDieDebuffed(die, bossObj, idx, gameState.dice);

        if (die.held) wrapper.classList.add('held');
        if (gameState.hasRolledThisHand) {
            wrapper.classList.add(isScoring ? 'scoring' : 'unused');
        }
        if (debuffed) wrapper.classList.add('debuffed');

        const holdTag = document.createElement('div');
        holdTag.className = 'die-hold-tag';
        holdTag.textContent = 'HOLD';
        wrapper.appendChild(holdTag);

        const stage = document.createElement('div');
        stage.className = 'die-stage';

        const sides = die.faces.length;
        const polyShape = POLY_SVG_SHAPES[sides] || null;

        const dieEl = document.createElement('div');
        dieEl.className = 'die';
        if (polyShape) dieEl.classList.add('die-is-poly', `die-sides-${sides}`);
        if (die.specialDie) dieEl.classList.add(`die-special-${die.specialDie}`);
        if (die.passiveDie) dieEl.classList.add(`die-passive-${die.passiveDie}`);
        if (enh && gameState.hasRolledThisHand) dieEl.classList.add(`enh-${enh}`);

        // ★正多面体ダイスはSVGそのもので本体＋完全等幅の実線枠を描画！
        if (polyShape) {
            dieEl.innerHTML = `<svg viewBox="0 0 100 100" class="die-poly-svg">
                <defs>
                    <filter id="polyRound">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
                        <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
                        <feComposite in="SourceGraphic" in2="goo" operator="atop"/>
                    </filter>
                </defs>
                <g filter="url(#polyRound)">
                    <${polyShape.tag} ${polyShape.attrs} class="die-poly-body" />
                </g>
            </svg>`;
        }

        if (!gameState.hasRolledThisHand) {
            dieEl.classList.add('unrolled');
            dieEl.innerHTML += `<span class="unrolled-q">?</span>`;
        } else {
            const pips = (sides === 6 && die.specialDie !== 'serene' && die.specialDie !== 'crimson' && die.specialDie !== 'golden') ? PIP_LAYOUTS[val] : null;
            if (pips) {
                for (let cell = 1; cell <= 9; cell++) {
                    const slot = document.createElement('div');
                    slot.className = 'pip-cell';
                    if (pips.includes(cell)) {
                        const dot = document.createElement('span');
                        dot.className = `pip ${val === 1 ? 'pip-one' : ''} ${val === 6 ? 'pip-six' : ''}`;
                        slot.appendChild(dot);
                    }
                    dieEl.appendChild(slot);
                }
            } else {
                const numSpan = document.createElement('span');
                numSpan.className = 'die-num';
                numSpan.textContent = val;
                dieEl.appendChild(numSpan);
            }
        }

        stage.appendChild(dieEl);

        // バッジはclip-pathの外側（stage前面）に配置して見切れゼロ
        if (gameState.hasRolledThisHand) {
            if (die.specialDie && SPECIAL_DICE[die.specialDie]) {
                const sp = document.createElement('span');
                sp.className = 'die-special-badge';
                sp.textContent = SPECIAL_DICE[die.specialDie].short;
                stage.appendChild(sp);
            }
            if (die.passiveDie && DIE_PASSIVES[die.passiveDie]) {
                const pv = document.createElement('span');
                pv.className = 'die-passive-badge';
                pv.textContent = DIE_PASSIVES[die.passiveDie].short;
                stage.appendChild(pv);
            }
        }

        stage.addEventListener('click', (e) => {
            showDieTooltip(die, idx, e);
            if (gameState.isAnimating) return;
            toggleHoldDie(idx);
        });
        stage.addEventListener('mouseenter', (e) => showDieTooltip(die, idx, e));
        stage.addEventListener('mousemove', moveTooltip);
        stage.addEventListener('mouseleave', hideTooltipUnlessPinned);

        wrapper.appendChild(stage);

        const footer = document.createElement('div');
        footer.className = 'die-face-footer';
        if (gameState.hasRolledThisHand) {
            const scoreSpan = isScoring ? `<span class="die-scoring-dot">● 有効(${val})</span>` : `<span>余剰(${val})</span>`;
            const kindSpan = `<span class="die-kind-badge">d${sides}</span>`;
            footer.innerHTML = `${kindSpan}${scoreSpan}`;
        } else {
            footer.innerHTML = `<span class="die-kind-badge">d${sides}</span>`;
        }
        wrapper.appendChild(footer);

        els.diceArea.appendChild(wrapper);
    });

    setupDragReorder(els.diceArea, '.die-wrapper', (fromIdx, toIdx) => {
        if (gameState.isAnimating) return;
        moveDie(fromIdx, toIdx);
    });
}

function updateControlsState() {
    const canInteract = gameState.phase === 'play' && !gameState.isAnimating;

    const targetAchieved = gameState.roundScore >= gameState.targetScore && gameState.handsRemaining > 0;

    if (!gameState.hasRolledThisHand) {
        els.rollBtn.disabled = !canInteract;
        els.rollBtnLabel.textContent = 'ROLL';
        els.rollBtnSub.textContent = targetAchieved ? '続けて振る（無料）' : 'FREE（初回無料）';
        els.cashInBtn.disabled = true;
        els.tableStatusBanner.innerHTML = targetAchieved
            ? '目標達成済み — <strong>ROLL</strong> で続けて振るか、<strong>CASH OUT</strong> で次へ進めます'
            : '最初のロールは無料です — <strong>ROLL</strong> を押してください';
    } else {
        els.rollBtn.disabled = !canInteract || gameState.rerollsRemaining <= 0;
        els.rollBtnLabel.textContent = 'REROLL';
        els.rollBtnSub.textContent = `残り ${gameState.rerollsRemaining} 回 (-1)`;
        els.cashInBtn.disabled = !canInteract;
        els.tableStatusBanner.innerHTML = 'ダイスをクリックで <strong>HOLD（固定）</strong> ・ ドラッグで<strong>並び替え</strong> ・ <strong>REROLL</strong> で振り直し ・ <strong>CASH IN</strong> でスコア確定';
    }

    // 目標達成済みなら、プレイ画面で次のハンドを振るか進むかを選べるようにする
    if (targetAchieved && canInteract) {
        els.earlyCashOutBtn.classList.remove('hidden');
    } else {
        els.earlyCashOutBtn.classList.add('hidden');
    }
}

function renderShop() {
    const rerollPrice = getDiscountedCost(gameState.shop.rerollCost);
    els.shopRerollCost.textContent = `${rerollPrice} Nea`;
    els.shopRerollBtn.disabled = gameState.nea < rerollPrice;

    if (els.skipBlindBtn && els.skipBlindReward) {
        const skipInfo = getNextBlindSkipInfo();
        els.skipBlindBtn.disabled = !skipInfo.canSkip;
        els.skipBlindReward.textContent = skipInfo.label;
    }

    if (els.shopRelicsList) els.shopRelicsList.innerHTML = '';
    if (els.shopTarotSinglesList) els.shopTarotSinglesList.innerHTML = '';

    let hasTarotSingle = false;
    gameState.shop.relics.forEach(entry => {
        // 上段右：タロット単品（1枚固定）
        if (entry.kind === 'tarot_single') {
            hasTarotSingle = true;
            const tpl = entry.template;
            if (!tpl) return;
            const price = getDiscountedCost(tpl.cost);
            const tarotFull = gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3);
            const canBuyTarot = !entry.sold && gameState.nea >= price && !tarotFull;
            const cleanName = tpl.name.replace('タロット「', '').replace('」', '');
            const statusText = entry.sold ? 'SOLD OUT' : (tarotFull ? '所持上限' : (gameState.nea < price ? 'Nea不足' : 'もう一度タップで購入'));

            const tarotCard = document.createElement('div');
            tarotCard.className = `shop-tarot-art-slot ${entry.sold ? 'sold-out' : ''} ${canBuyTarot ? '' : 'cant-buy'}`;
            tarotCard.innerHTML = `
                <div class="tarot-hover-tip">
                    <div class="tip-header">TAROT // ${price} Nea</div>
                    <div class="tip-name">${cleanName}</div>
                    <div class="tip-desc">${tpl.desc}</div>
                    <div class="tip-action ${canBuyTarot ? 'ready' : ''}">${statusText}</div>
                </div>
                <div class="tarot-art-frame">
                    <img src="images/${String(tpl.id).startsWith('tarot_') ? tpl.id : 'tarot_' + tpl.id}.png" alt="${cleanName}"
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                    <div class="tarot-art-fallback" style="display:none;">
                        <span class="fb-icon">${tpl.icon}</span>
                        <span class="fb-name">${cleanName}</span>
                    </div>
                    <div class="tarot-price-tag">${entry.sold ? 'SOLD' : `${price} Nea`}</div>
                </div>
            `;

            tarotCard.addEventListener('click', (e) => {
                e.stopPropagation();
                if (entry.sold) return;
                const isSelected = tarotCard.classList.contains('is-selected');
                document.querySelectorAll('.shop-tarot-art-slot.is-selected').forEach(el => {
                    if (el !== tarotCard) el.classList.remove('is-selected');
                });
                if (!isSelected) {
                    tarotCard.classList.add('is-selected');
                    if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                } else if (canBuyTarot) {
                    buyShopTopItem(entry.uid);
                }
            });

            if (els.shopTarotSinglesList) els.shopTarotSinglesList.appendChild(tarotCard);
            return;
        }

        // 上段左：レリック・秘伝書・刻印・ダイス・面改造をすべて統一フォーマットで描画
        const isRelic = entry.kind === 'relic';
        const isTome = entry.kind === 'tome';
        const r = isRelic ? entry.relicData : null;
        const tpl = (!isRelic && !isTome) ? entry.template : null;

        const icon = isRelic ? r.icon : (isTome ? entry.icon : tpl.icon);
        const name = isRelic ? r.name : (isTome ? entry.name : tpl.name);
        const desc = isRelic ? r.desc : (isTome ? entry.desc : tpl.desc);
        const rawCost = isRelic ? r.cost : (isTome ? entry.cost : tpl.cost);
        const price = getDiscountedCost(rawCost);
        const isLegendary = isRelic && (r.rarity === 'legendary' || entry.isLegendarySlot);
        const typeLabel = isRelic
            ? (isLegendary ? 'LEGENDARY RELIC' : `${r.rarity.toUpperCase()} RELIC`)
            : (isTome ? entry.typeLabel : tpl.typeLabel);

        let limitReason = '';
        if (isRelic && gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS) limitReason = '枠上限';
        if (tpl && (tpl.actionType === 'add_die' || tpl.actionType === 'add_poly_die') && gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) limitReason = 'ダイス上限';
        if (tpl && tpl.actionType === 'remove_die' && gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) limitReason = 'ダイス下限';

        const canBuy = !entry.sold && !limitReason && gameState.nea >= price;
        const btnText = entry.sold ? '購入済み' : (limitReason || '購入する');

        const card = document.createElement('div');
        card.className = `shop-card ${entry.sold ? 'sold-out' : ''} ${isLegendary ? 'legendary-slot' : ''}`;
        card.innerHTML = `
            <div>
                <div class="shop-card-top">
                    <span class="shop-card-icon">${icon}</span>
                    <span class="shop-card-price">${entry.sold ? 'SOLD' : `${price} Nea`}</span>
                </div>
                <div class="shop-card-type">${typeLabel}</div>
                <div class="shop-card-name">${name}</div>
                <p class="shop-card-desc">${desc}</p>
            </div>
            <button type="button" class="btn ${isLegendary ? 'btn-gold' : 'btn-play'}" ${canBuy ? '' : 'disabled'}>
                ${btnText}
            </button>
        `;
        card.querySelector('button').addEventListener('click', (e) => {
            e.stopPropagation();
            buyShopTopItem(entry.uid);
        });
        if (els.shopRelicsList) els.shopRelicsList.appendChild(card);
    });

    if (els.shopTarotSinglesList) {
        const shelf = els.shopTarotSinglesList.closest('.shop-shelf');
        if (shelf) shelf.style.display = hasTarotSingle ? '' : 'none';
    }

    if (els.shopUpgradesList) {
        els.shopUpgradesList.innerHTML = '';
        const midShelf = els.shopUpgradesList.closest('.shop-shelf');
        if (midShelf) midShelf.style.display = 'none';
    }
    if (els.shopPacksList) els.shopPacksList.innerHTML = '';

    // 下段：パック棚（2枠）
    gameState.shop.upgrades.forEach(entry => {
        const tpl = entry.template;
        if (!tpl) return;
        const price = getDiscountedCost(tpl.cost);
        let limitReason = '';
        if (tpl.actionType === 'dice_pack' && gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) limitReason = 'ダイス上限';
        if (tpl.actionType === 'tarot_pack' && gameState.tarots.length >= (GAME_CONFIG.MAX_TAROT_SLOTS || 3)) limitReason = 'タロット上限';

        const canBuy = !entry.sold && !limitReason && gameState.nea >= price;
        const card = document.createElement('div');
        card.className = `shop-card ${entry.sold ? 'sold-out' : ''}`;
        card.innerHTML = `
            <div>
                <div class="shop-card-top">
                    <span class="shop-card-icon">${tpl.icon}</span>
                    <span class="shop-card-price">${entry.sold ? 'SOLD' : `${price} Nea`}</span>
                </div>
                <div class="shop-card-type">${tpl.typeLabel}</div>
                <div class="shop-card-name">${tpl.name}</div>
                <p class="shop-card-desc">${tpl.desc}</p>
            </div>
            <button type="button" class="btn btn-gold" ${canBuy ? '' : 'disabled'}>
                ${entry.sold ? '購入済み' : (limitReason || '購入する')}
            </button>
        `;
        card.querySelector('button').addEventListener('click', (e) => {
            e.stopPropagation();
            buyShopUpgrade(entry.uid);
        });
        if (els.shopPacksList) els.shopPacksList.appendChild(card);
    });
}

// =========================================================
// Tooltips, FX & Utility Modals
// =========================================================
function showRelicTooltip(relic, e) {
    els.tooltip.innerHTML = `
        <div class="tooltip-title">${relic.icon} ${relic.name}</div>
        <div>${relic.desc}</div>
    `;
    els.tooltip.classList.remove('hidden');
    moveTooltip(e);
}

function showDieTooltip(die, idx, e) {
    const sides = die.faces.length;
    const showAllFaces = sides <= 20;
    const facesHtml = showAllFaces ? die.faces.map((v, fIdx) => {
        const enh = die.enhancements[fIdx];
        const isCurrent = gameState.hasRolledThisHand && fIdx === die.currentFaceIndex;
        return `<div class="mini-face ${isCurrent ? 'current' : ''} ${enh ? 'enh-' + enh : ''}">${v}</div>`;
    }).join('') : `<div class="tooltip-face-note">全${sides}面（出目音域 1〜${sides}）</div>`;

    const curEnh = die.enhancements[die.currentFaceIndex];
    const enhLine = (gameState.hasRolledThisHand && curEnh)
        ? `<div class="text-gold" style="margin-top:4px">${FACE_ENHANCEMENTS[curEnh].name}: ${FACE_ENHANCEMENTS[curEnh].desc}</div>`
        : '';

    const specialLine = die.specialDie && SPECIAL_DICE[die.specialDie]
        ? `<div class="text-gold" style="margin-top:4px">${SPECIAL_DICE[die.specialDie].icon} ${SPECIAL_DICE[die.specialDie].name}: ${SPECIAL_DICE[die.specialDie].desc}</div>`
        : '';

    const passiveLine = die.passiveDie && DIE_PASSIVES[die.passiveDie]
        ? `<div class="text-blue" style="margin-top:4px">${DIE_PASSIVES[die.passiveDie].icon} 刻印: ${DIE_PASSIVES[die.passiveDie].name} — ${DIE_PASSIVES[die.passiveDie].desc}</div>`
        : '';

    els.tooltip.innerHTML = `
        <div class="tooltip-title">Die #${idx + 1} の${sides}面構成（${getDieKindLabel(die)}）</div>
        <div>青枠が現在の出目（ホールドで固定可能）</div>
        <div class="tooltip-faces">${facesHtml}</div>
        ${specialLine}
        ${passiveLine}
        ${enhLine}
    `;
    els.tooltip.classList.remove('hidden');
    moveTooltip(e);

    // タッチ端末では mouseleave が発火しないため、画面のほかの場所を触ったら消えるようにする
    if (e && (e.type === 'click' || e.pointerType === 'touch' || e.pointerType === 'pen')) {
        tooltipPinned = true;
    }
}

function moveTooltip(e) {
    const pad = 14;
    const rect = els.tooltip.getBoundingClientRect();
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = e.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = e.clientY - rect.height - pad;
    els.tooltip.style.left = `${x}px`;
    els.tooltip.style.top = `${y}px`;
}

function hideTooltip() {
    els.tooltip.classList.add('hidden');
    tooltipPinned = false;
}

function hideTooltipUnlessPinned() {
    if (!tooltipPinned) hideTooltip();
}

// タッチ端末向け: 画面のほかの場所を触ったら、ピン留めされたツールチップも消す
document.addEventListener('pointerdown', (e) => {
    if (!tooltipPinned) return;
    if (e.target === els.tooltip || els.tooltip.contains(e.target)) return;
    const isOnTooltipOwner = e.target.closest('.die-wrapper') || e.target.closest('.relic-card') || e.target.closest('.tarot-card');
    if (!isOnTooltipOwner) {
        hideTooltip();
    }
}, true);

// 画面が切り替わったらツールチップは必ず消す
document.addEventListener('visibilitychange', () => {
    if (document.hidden) hideTooltip();
});

function triggerRelicVisual(relicIdx, text) {
    const card = els.relicsBar.querySelector(`[data-relic-idx="${relicIdx}"]`);
    if (!card) return;
    card.classList.remove('triggered');
    void card.offsetWidth;
    card.classList.add('triggered');
    if (text) spawnFloatTextOverElement(card, text, '#ffbe2e');
}

function spawnFloatTextOverElement(targetEl, text, color = '#fff') {
    const tableRect = els.playTable.getBoundingClientRect();
    const elRect = targetEl.getBoundingClientRect();
    const fx = document.createElement('div');
    fx.className = 'fx-float';
    fx.textContent = text;
    fx.style.color = color;
    fx.style.left = `${elRect.left - tableRect.left + elRect.width / 2}px`;
    fx.style.top = `${elRect.top - tableRect.top}px`;
    els.fxLayer.appendChild(fx);
    setTimeout(() => fx.remove(), 950);
}

function triggerScreenShake(size = 'sm') {
    if (gameSettings && gameSettings.shake === false) return;
    const cls = size === 'lg' ? 'shake-lg' : 'shake-sm';
    els.gameLayout.classList.remove('shake-sm', 'shake-lg');
    void els.gameLayout.offsetWidth;
    els.gameLayout.classList.add(cls);
    setTimeout(() => els.gameLayout.classList.remove(cls), 450);
}

function openHandsModal() {
    sfx.playClick();
    els.handsTableBody.innerHTML = HAND_TYPES.map(h => {
        const lv = gameState ? (gameState.handLevels[h.id] || 1) : 1;
        const count = gameState ? (gameState.handPlayCounts[h.id] || 0) : 0;
        const score = h.baseScore + (lv - 1) * h.levelScoreInc;
        const mult = h.baseMult + (lv - 1) * h.levelMultInc;
        return `
            <tr>
                <td><strong>#${h.rank}</strong></td>
                <td><strong>${h.name}</strong> <span class="text-blue">Lv.${lv}</span></td>
                <td>${h.conditionText}</td>
                <td><span class="text-blue">${score}</span> × <span class="text-red">${mult}</span></td>
                <td>${h.sizeRuleText}</td>
                <td>${count} 回</td>
            </tr>
        `;
    }).join('');
    els.handsModal.classList.remove('hidden');
}

function closeAllModals() {
    [
        els.greedModal,
        els.roundResultModal,
        els.forgeModal,
        els.handsModal,
        els.gameOverModal,
        els.victoryModal,
        els.diceModal,
        els.settingsModal,
        els.deckSelectModal,
        els.dicePackModal,
        els.tarotPackModal,
        els.relicPackModal,
        els.silverPackModal,
        els.tarotTargetModal,
        els.levelSelectModal
    ].forEach(m => { if (m) m.classList.add('hidden'); });
}

// =========================================================
// Event Listeners
// =========================================================
els.startGameBtn.addEventListener('click', startNewGame);
els.menuLevelBtn.addEventListener('click', openLevelSelectModal);
els.levelCancelBtn.addEventListener('click', () => {
    sfx.playClick();
    els.levelSelectModal.classList.add('hidden');
});
els.deckCancelBtn.addEventListener('click', () => {
    sfx.playClick();
    els.deckSelectModal.classList.add('hidden');
});
els.dicePackSellBtn.addEventListener('click', finishDicePackAsNea);
els.relicPackSellBtn.addEventListener('click', finishRelicPackAsNea);
els.relicPackCancelBtn.addEventListener('click', () => {
    if (pendingRelicPackItem && pendingRelicPackItem.entry) {
        pendingRelicPackItem.entry.sold = false;
        if (pendingRelicPackItem.price && gameState) gameState.nea += pendingRelicPackItem.price;
    }
    pendingRelicPackItem = null;
    closeRelicPackModal();
    sfx.playClick();
    renderAll();
    saveGame();
});
els.silverPackSellBtn.addEventListener('click', finishSilverPackAsNea);
els.silverPackCancelBtn.addEventListener('click', () => {
    if (pendingSilverPackItem && pendingSilverPackItem.entry) {
        pendingSilverPackItem.entry.sold = false;
        if (pendingSilverPackItem.price && gameState) gameState.nea += pendingSilverPackItem.price;
    }
    pendingSilverPackItem = null;
    closeSilverPackModal();
    sfx.playClick();
    renderAll();
    saveGame();
});
els.tarotPackSellBtn.addEventListener('click', finishTarotPackAsNea);
els.tarotPackCancelBtn.addEventListener('click', () => {
    if (pendingTarotPackItem && pendingTarotPackItem.entry) {
        pendingTarotPackItem.entry.sold = false;
        if (pendingTarotPackItem.price && gameState) {
            gameState.nea += pendingTarotPackItem.price;
        }
    }
    pendingTarotPackItem = null;
    closeTarotPackModal();
    sfx.playClick();
    renderAll();
    saveGame();
});
els.tarotTargetCancelBtn.addEventListener('click', () => {
    pendingTarotUse = null;
    els.tarotTargetModal.classList.add('hidden');
    sfx.playClick();
});
els.dicePackCancelBtn.addEventListener('click', () => {
    // 購入済みでもキャンセル時は商品が未購入状態に戻る（選択画面を閉じるだけ）
    if (pendingDicePackItem && pendingDicePackItem.entry) {
        pendingDicePackItem.entry.sold = false;
        if (pendingDicePackItem.price && gameState) {
            gameState.nea += pendingDicePackItem.price;
        }
    }
    pendingDicePackItem = null;
    closeDicePackModal();
    sfx.playClick();
    renderAll();
    saveGame();
});
els.menuHandsBtn.addEventListener('click', openHandsModal);
els.sidebarMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.playClick();
    toggleSidebarMenu();
});
els.sidebarMenuPanel.addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', (e) => {
    if (!els.sidebarMenuPanel || els.sidebarMenuPanel.classList.contains('hidden')) return;
    if (!e.target.closest('.sidebar-menu-wrap')) closeSidebarMenu();
});
els.runInfoBtn.addEventListener('click', () => { closeSidebarMenu(); openHandsModal(); });
els.menuDiceBtn.addEventListener('click', openDiceModal);
els.diceInfoBtn.addEventListener('click', () => { closeSidebarMenu(); openDiceModal(); });
els.diceCloseBtn.addEventListener('click', () => {
    sfx.playClick();
    els.diceModal.classList.add('hidden');
});
els.menuSettingsBtn.addEventListener('click', openSettingsModal);
els.settingsBtn.addEventListener('click', () => { closeSidebarMenu(); openSettingsModal(); });
els.settingsCloseBtn.addEventListener('click', () => {
    sfx.playClick();
    els.settingsModal.classList.add('hidden');
});
els.settingVolume.addEventListener('input', () => {
    gameSettings.volume = Number(els.settingVolume.value);
    applySettings();
});
els.settingMuteBtn.addEventListener('click', () => {
    gameSettings.muted = !gameSettings.muted;
    applySettings();
    if (!gameSettings.muted) sfx.playClick();
});
els.settingShakeBtn.addEventListener('click', () => {
    gameSettings.shake = !gameSettings.shake;
    applySettings();
});
els.settingSkipBtn.addEventListener('click', () => {
    gameSettings.skipAnimations = !gameSettings.skipAnimations;
    applySettings();
});
els.settingAnimBtn.addEventListener('click', () => {
    gameSettings.diceAnimation = !gameSettings.diceAnimation;
    applySettings();
});
els.menuResumeBtn.addEventListener('click', resumeSavedGame);
els.menuResetBtn.addEventListener('click', () => {
    if (confirm('保存されているランを削除しますか？')) {
        clearSavedGame();
        gameState = null;
        refreshMenuResumeVisibility();
        sfx.playClick();
    }
});
els.homeBtn.addEventListener('click', () => { closeSidebarMenu(); goToMenu(); });
window.addEventListener('beforeunload', () => saveGame());
els.handsCloseBtn.addEventListener('click', () => {
    sfx.playClick();
    els.handsModal.classList.add('hidden');
});

els.muteBtn.addEventListener('click', () => {
    gameSettings.muted = !gameSettings.muted;
    applySettings();
    if (!gameSettings.muted) sfx.playClick();
});

els.restartRunBtn.addEventListener('click', () => {
    closeSidebarMenu();
    if (confirm('現在のランをリセットして最初からやり直しますか？')) {
        startNewGame();
    }
});

els.rollBtn.addEventListener('click', handleRollClick);
els.cashInBtn.addEventListener('click', handleCashIn);
els.earlyCashOutBtn.addEventListener('click', () => {
    sfx.playClick();
    completeBlind();
});

els.cashOutBtn.addEventListener('click', () => {
    sfx.playClick();
    completeBlind();
});
els.continueBtn.addEventListener('click', handleGreedContinue);

els.nextRoundBtn.addEventListener('click', handleNextRoundFromResult);

els.shopRerollBtn.addEventListener('click', handleShopReroll);
els.nextBlindBtn.addEventListener('click', handleNextBlindFromShop);
if (els.skipBlindBtn) els.skipBlindBtn.addEventListener('click', handleSkipBlindFromShop);


els.forgeCancelBtn.addEventListener('click', () => {
    sfx.playClick();
    pendingForgeItem = null;
    els.forgeModal.classList.add('hidden');
});

els.restartBtn.addEventListener('click', startNewGame);
els.victoryRestartBtn.addEventListener('click', startNewGame);
els.endlessBtn.addEventListener('click', enterEndlessMode);

// 初期化: 設定を反映し、保存済みランがあれば「続きから」を表示
applySettings();
refreshMenuResumeVisibility();
refreshMenuLevelUI();

function getNextBlindSkipInfo() {
    let nextAnte = gameState.ante;
    let nextIndex = gameState.blindIndex < 2 ? gameState.blindIndex + 1 : 0;
    if (gameState.blindIndex >= 2) {
        nextAnte++;
    }

    if (nextIndex === 2) {
        return { canSkip: false, reward: 0, label: 'BOSS不可' };
    }
    if (nextAnte === 1 && nextIndex === 0) {
        return { canSkip: false, reward: 0, label: '初回不可' };
    }

    const reward = nextIndex === 0 ? 3 : 5;
    return { canSkip: true, reward, label: `+${reward} Nea` };
}

function handleSkipBlindFromShop() {
    const info = getNextBlindSkipInfo();
    if (!info.canSkip) return;

    sfx.playClick();
    if (gameState.blindIndex < 2) {
        gameState.blindIndex++;
    } else {
        gameState.blindIndex = 0;
        gameState.ante++;
        pickBossForCurrentAnte();
    }

    gameState.nea += info.reward;
    if (typeof generateShopItems === 'function') {
        generateShopItems();
    } else if (typeof openShop === 'function') {
        openShop();
        return;
    }
    renderAll();
}

// =========================================================
// Debug: 合言葉付きお金無限モード ＋ 選択ダイスのみ役判定切替
// =========================================================
(function setupDebugInfiniteNea() {
    const TRIGGER_WORD = 'aranea';
    const SECRET_PASS = 'aranea999';
    let keyBuffer = '';
    window.debugInfiniteNea = false;
    window.debugEvalHeldOnly = false;

    const debugBar = document.createElement('div');
    debugBar.id = 'debug-control-bar';
    debugBar.style.cssText = 'position:fixed;bottom:10px;right:10px;z-index:9999;display:none;gap:6px;align-items:center;background:rgba(15,18,28,0.92);border:1px solid #00f0ff;padding:6px 10px;border-radius:8px;font-size:12px;color:#e8f6ff;box-shadow:0 0 12px rgba(0,240,255,0.35);';

    const heldToggleBtn = document.createElement('button');
    heldToggleBtn.type = 'button';
    heldToggleBtn.style.cssText = 'cursor:pointer;background:#1e293b;color:#7df2ff;border:1px solid #38bdf8;border-radius:5px;padding:4px 8px;font-weight:700;font-size:11px;';
    const syncDebugUI = () => {
        debugBar.style.display = window.debugInfiniteNea ? 'flex' : 'none';
        heldToggleBtn.textContent = window.debugEvalHeldOnly
            ? '[DEBUG] 選択(HOLD)のみ役判定: ON'
            : '[DEBUG] 選択(HOLD)のみ役判定: OFF';
        heldToggleBtn.style.background = window.debugEvalHeldOnly ? '#0284c7' : '#1e293b';
        heldToggleBtn.style.color = window.debugEvalHeldOnly ? '#ffffff' : '#7df2ff';
    };

    heldToggleBtn.addEventListener('click', () => {
        window.debugEvalHeldOnly = !window.debugEvalHeldOnly;
        syncDebugUI();
        if (typeof renderAll === 'function') renderAll();
    });

    debugBar.appendChild(heldToggleBtn);
    document.body.appendChild(debugBar);

    window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (!e.key || e.key.length !== 1) return;

        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-TRIGGER_WORD.length);
        if (keyBuffer === TRIGGER_WORD) {
            keyBuffer = '';
            const input = prompt('[DEBUG] 合言葉を入力してください（解除も同じ合言葉）:');
            if (input === SECRET_PASS) {
                window.debugInfiniteNea = !window.debugInfiniteNea;
                if (!window.debugInfiniteNea) window.debugEvalHeldOnly = false;
                if (window.debugInfiniteNea && typeof gameState !== 'undefined' && gameState) {
                    gameState.nea = 999999;
                }
                syncDebugUI();
                if (typeof renderAll === 'function') renderAll();
                alert(window.debugInfiniteNea ? 'デバッグモード：ON（Nea無限 ＋ 選択ダイス役判定）' : 'デバッグモード：OFF');
            } else if (input !== null) {
                alert('合言葉が違います');
            }
        }
    });

    setInterval(() => {
        if (!window.debugInfiniteNea) return;
        if (typeof gameState !== 'undefined' && gameState && gameState.nea < 999999) {
            gameState.nea = 999999;
            if (els && els.neaCount) els.neaCount.textContent = gameState.nea;
            if (typeof updateShopAffordability === 'function') updateShopAffordability();
        }
    }, 250);
})();

// =========================================================
// Achievements System (全20種・完全独立モジュール・絵文字なし)
// =========================================================
(function setupAchievementSystem() {
    const STORAGE_KEY = 'aranea_dice_achievements_v1';

    const maxRelics = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MAX_RELIC_SLOTS) || 7;
    const maxDice = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MAX_DICE_COUNT) || 25;
    const minDice = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MIN_DICE_COUNT) || 3;

    const ACHIEVEMENTS = [
        { id: 'first_defeat_a1s', badge: '01', name: '洗礼', desc: 'Ante 1 の Small Blind で敗北する' },
        { id: 'clear_ante8', badge: '02', name: '蜘蛛の巣の制覇者', desc: 'Ante 8 ボスを撃破しゲームをクリアする' },
        { id: 'endless_12', badge: '03', name: 'エンドレスの深淵', desc: 'エンドレスモードで Ante 12 に到達する' },
        { id: 'endless_20', badge: '04', name: '限界突破の果て', desc: 'エンドレスモードで Ante 20 に到達する' },
        { id: 'one_hand_clear', badge: '05', name: '一撃必殺', desc: '1ハンド単体で目標スコア以上を出す' },
        { id: 'overkill_10x', badge: '06', name: '圧倒的オーバーキル', desc: '1ハンド単体で目標スコアの10倍以上を出す' },
        { id: 'score_1e8', badge: '07', name: '一億の領域', desc: '1ハンドで 100,000,000（1億）以上のスコアを出す' },
        { id: 'score_1e20', badge: '08', name: '天文学的数値', desc: '1ハンドで 1e20 以上のスコアを出す' },
        { id: 'score_1e100', badge: '09', name: 'グーゴル（1e100）到達', desc: '1ハンドで 1e100 以上のスコアを出す' },
        { id: 'rich_150', badge: '10', name: '大富豪の懐', desc: '所持金が 150 Nea 以上になる' },
        { id: 'own_legendary', badge: '11', name: '伝説の収集家', desc: '伝説（Legendary）レリックを所持する' },
        { id: 'own_silver', badge: '12', name: '禁忌の銀器', desc: '「裏レリック」または「裏タロット」を所持する' },
        { id: 'full_relics', badge: '13', name: 'フル装備', desc: `レリックを上限（${maxRelics}個）まで所持する` },
        { id: 'dice_army_max', badge: '14', name: '大軍団の行進', desc: `手持ちダイスを上限（${maxDice}個）まで増やす` },
        { id: 'minimalist_min', badge: '15', name: '極限のミニマリスト', desc: `手持ちダイスを下限（${minDice}個）まで削減する` },
        { id: 'roll_100', badge: '16', name: '100面の奇跡', desc: 'ダイスの出目で「100」を出す' },
        { id: 'secret_67', badge: '17', name: '隠し役「67」発見', desc: '隠し役「シックスセブン」を成立させる' },
        { id: 'top_hand', badge: '18', name: '多面体マスター', desc: '「グランドストレート」または「メニーメニーダイス」を成立させる' },
        { id: 'retrigger_25', badge: '19', name: '無限連鎖の共鳴', desc: '1ハンド中のダイス発動回数が合計25回以上になる' },
        { id: 'hand_lv10', badge: '20', name: '熟練の錬金術師', desc: 'いずれかの役レベルを Lv.10 以上にする' }
    ];

    let unlockedMap = {};
    try {
        unlockedMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    } catch (e) {
        unlockedMap = {};
    }

    function saveAchievements() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(unlockedMap));
        } catch (e) {}
    }

    const toastWrap = document.createElement('div');
    toastWrap.style.cssText = 'position:fixed;top:16px;right:16px;z-index:10000;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
    document.body.appendChild(toastWrap);

    function showUnlockToast(ach) {
        const toast = document.createElement('div');
        toast.style.cssText = 'background:rgba(12,18,32,0.96);border:1.5px solid #ffd24d;border-radius:10px;padding:10px 14px;color:#fff;box-shadow:0 0 18px rgba(255,210,77,0.45);display:flex;align-items:center;gap:12px;min-width:250px;transform:translateX(120%);transition:transform 0.3s ease,opacity 0.3s ease;';
        toast.innerHTML = `
            <span style="font-family:monospace;font-size:15px;font-weight:800;color:#0b1020;background:#ffd24d;border-radius:6px;padding:4px 8px;">#${ach.badge}</span>
            <div>
                <div style="font-size:10px;color:#ffd24d;font-weight:800;letter-spacing:0.08em;">ACHIEVEMENT UNLOCKED</div>
                <div style="font-size:13px;font-weight:800;color:#ffffff;">${ach.name}</div>
                <div style="font-size:11px;color:#b8cde0;">${ach.desc}</div>
            </div>
        `;
        toastWrap.appendChild(toast);
        requestAnimationFrame(() => { toast.style.transform = 'translateX(0)'; });
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(120%)';
            setTimeout(() => toast.remove(), 350);
        }, 3800);
    }

    function unlock(id) {
        if (window.debugInfiniteNea) return;
        if (unlockedMap[id]) return;
        const ach = ACHIEVEMENTS.find(a => a.id === id);
        if (!ach) return;
        unlockedMap[id] = Date.now();
        saveAchievements();
        showUnlockToast(ach);
        updateAchievementButtons();
    }
    const modal = document.createElement('div');
    modal.id = 'achievements-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(4,7,14,0.86);z-index:9998;display:none;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);';
    modal.innerHTML = `
        <div style="background:#0d1424;border:1.5px solid #38bdf8;border-radius:14px;max-width:680px;width:100%;max-height:84vh;display:flex;flex-direction:column;box-shadow:0 0 30px rgba(0,240,255,0.25);overflow:hidden;">
            <div style="padding:14px 18px;border-bottom:1px solid #1e2d45;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-size:18px;font-weight:800;color:#00f0ff;">ACHIEVEMENTS（実績一覧）</div>
                    <div id="ach-progress-text" style="font-size:12px;color:#94a3b8;margin-top:2px;">達成状況: 0 / 20</div>
                </div>
                <button id="ach-close-btn" type="button" class="btn btn-secondary" style="padding:6px 14px;">閉じる</button>
            </div>
            <div id="ach-grid-body" style="padding:14px 18px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;"></div>
        </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    modal.querySelector('#ach-close-btn').addEventListener('click', () => { modal.style.display = 'none'; });

    function openAchievementsModal() {
        const count = Object.keys(unlockedMap).length;
        modal.querySelector('#ach-progress-text').textContent = `達成状況: ${count} / ${ACHIEVEMENTS.length}（デバッグモード中は解除されません）`;
        const grid = modal.querySelector('#ach-grid-body');
        grid.innerHTML = ACHIEVEMENTS.map(a => {
            const done = Boolean(unlockedMap[a.id]);
            return `
                <div style="background:${done ? 'rgba(16,38,56,0.9)' : 'rgba(15,20,32,0.75)'};border:1px solid ${done ? '#ffd24d' : '#263449'};border-radius:9px;padding:10px 12px;display:flex;align-items:center;gap:10px;opacity:${done ? '1' : '0.62'};">
                    <span style="font-family:monospace;font-size:13px;font-weight:800;color:${done ? '#0b1020' : '#64748b'};background:${done ? '#ffd24d' : '#1e293b'};border-radius:6px;padding:5px 8px;flex-shrink:0;">${done ? '#' + a.badge : 'LOCK'}</span>
                    <div style="min-width:0;">
                        <div style="font-size:13px;font-weight:800;color:${done ? '#ffd24d' : '#94a3b8'};">${a.name}</div>
                        <div style="font-size:11px;color:${done ? '#e2e8f0' : '#64748b'};line-height:1.35;margin-top:2px;">${a.desc}</div>
                    </div>
                </div>
            `;
        }).join('');
        modal.style.display = 'flex';
    }

    let homeAchBtn = null;
    let menuAchBtn = null;

    function updateAchievementButtons() {
        const label = `実績 (${Object.keys(unlockedMap).length}/${ACHIEVEMENTS.length})`;
        if (homeAchBtn) homeAchBtn.textContent = label;
        if (menuAchBtn) menuAchBtn.textContent = label;
    }

    function injectAchievementButtons() {
        const homeAnchor = document.getElementById('menu-hands-btn') || document.getElementById('menu-settings-btn');
        if (homeAnchor && !document.getElementById('home-achievements-btn')) {
            homeAchBtn = document.createElement('button');
            homeAchBtn.id = 'home-achievements-btn';
            homeAchBtn.type = 'button';
            homeAchBtn.className = homeAnchor.className;
            homeAchBtn.addEventListener('click', openAchievementsModal);
            homeAnchor.parentElement.insertBefore(homeAchBtn, homeAnchor.nextSibling);
        }

        const menuAnchor = document.getElementById('run-info-btn') || document.getElementById('settings-btn');
        if (menuAnchor && !document.getElementById('menu-achievements-btn')) {
            menuAchBtn = document.createElement('button');
            menuAchBtn.id = 'menu-achievements-btn';
            menuAchBtn.type = 'button';
            menuAchBtn.className = menuAnchor.className;
            menuAchBtn.addEventListener('click', () => {
                if (els && els.sidebarMenuPanel) els.sidebarMenuPanel.classList.add('hidden');
                openAchievementsModal();
            });
            menuAnchor.parentElement.insertBefore(menuAchBtn, menuAnchor.nextSibling);
        }
        updateAchievementButtons();
    }

    injectAchievementButtons();

    setInterval(() => {
        injectAchievementButtons();
        if (window.debugInfiniteNea) return;
        if (typeof gameState === 'undefined' || !gameState) return;

        const curMaxRelics = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MAX_RELIC_SLOTS) || 7;
        const curMaxDice = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MAX_DICE_COUNT) || 25;
        const curMinDice = (typeof GAME_CONFIG !== 'undefined' && GAME_CONFIG.MIN_DICE_COUNT) || 3;

        if (gameState.phase === 'gameover' && gameState.ante === 1 && gameState.blindIndex === 0) {
            unlock('first_defeat_a1s');
        }
        if (gameState.phase === 'victory' || gameState.ante >= 9) unlock('clear_ante8');
        if (gameState.ante >= 12) unlock('endless_12');
        if (gameState.ante >= 20) unlock('endless_20');

        const best = (gameState.stats && gameState.stats.bestHandScore) || 0;
        if (best >= 1e8) unlock('score_1e8');
        if (best >= 1e20) unlock('score_1e20');
        if (best >= 1e100) unlock('score_1e100');
        if (gameState.phase === 'play' && gameState.roundScore >= gameState.targetScore && gameState.handsRemaining >= (gameState.maxHands - 1)) {
            unlock('one_hand_clear');
        }
        if (gameState.targetScore > 0 && best >= gameState.targetScore * 10) {
            unlock('overkill_10x');
        }

        if ((gameState.nea || 0) >= 150) unlock('rich_150');
        const relics = gameState.relics || [];
        const tarots = gameState.tarots || [];
        if (relics.some(r => r.rarity === 'legendary')) unlock('own_legendary');
        if (relics.some(r => r.isSilver) || tarots.some(t => t.isSilver)) unlock('own_silver');
        if (relics.length >= curMaxRelics) unlock('full_relics');

        const dice = gameState.dice || [];
        if (dice.length >= curMaxDice) unlock('dice_army_max');
        if (dice.length > 0 && dice.length <= curMinDice) unlock('minimalist_min');

        if (gameState.hasRolledThisHand && dice.length > 0) {
            if (dice.some(d => d.faces[d.currentFaceIndex] === 100)) unlock('roll_100');
            if (typeof evaluateHand === 'function' && typeof calculateScore === 'function') {
                const ev = evaluateHand(dice);
                if (ev && ev.handDef) {
                    if (ev.handDef.id === 'six_seven') unlock('secret_67');
                    if (ev.handDef.id === 'grand_straight' || ev.handDef.id === 'many_many_of_a_kind') unlock('top_hand');
                }
                const sc = calculateScore(ev, dice, gameState);
                if (sc && sc.dieTriggers && sc.dieTriggers.length >= 25) {
                    unlock('retrigger_25');
                }
            }
        }

        const levels = Object.values(gameState.handLevels || {});
        if (levels.some(lv => lv >= 10)) unlock('hand_lv10');
    }, 450);
})();

// =========================================================
// Core Wrapper: logic.js を純粋関数に保ったままデバッグ役判定を適用
// =========================================================
(function wrapEvaluateHandForDebug() {
    if (typeof window.evaluateHand !== 'function') return;
    const origEvaluateHand = window.evaluateHand;
    window.evaluateHand = function(diceList) {
        if (window.debugInfiniteNea && window.debugEvalHeldOnly && Array.isArray(diceList)) {
            const heldOnly = diceList.filter(d => d && d.held);
            if (heldOnly.length > 0) {
                return origEvaluateHand(heldOnly);
            }
        }
        return origEvaluateHand(diceList);
    };
})();

// =========================================================
// Seed System
// =========================================================
(function setupSeedSystemV2() {
    if (window.__seedSystemV2Loaded) return;
    window.__seedSystemV2Loaded = true;

    const origRandom = Math.random;
    let activeCustomSeed = '';
    let seededRng = null;

    function hashSeed(str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function createMulberry32(seedNum) {
        let a = seedNum >>> 0;
        return function() {
            a |= 0;
            a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    function generateRandomSeedCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let res = '';
        for (let i = 0; i < 8; i++) {
            res += chars.charAt(Math.floor(origRandom() * chars.length));
        }
        return res;
    }

    Math.random = function() {
        if (seededRng) return seededRng();
        return origRandom();
    };

    window.applyCustomSeed = function(seedStr) {
        const clean = String(seedStr || '').trim().toUpperCase();
        if (!clean) {
            activeCustomSeed = '';
            seededRng = null;
            updateSeedUI();
            return '';
        }
        activeCustomSeed = clean;
        seededRng = createMulberry32(hashSeed(clean));
        if (typeof gameState !== 'undefined' && gameState) {
            gameState.runSeed = clean;
        }
        updateSeedUI();
        return clean;
    };

    document.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest('button');
        if (!btn) return;
        const id = btn.id || '';
        if (id === 'start-game' || id === 'restart-btn' || id === 'victory-restart-btn' || id === 'restart-run-btn') {
            const code = activeCustomSeed || generateRandomSeedCode();
            seededRng = createMulberry32(hashSeed(code));
            window.__pendingRunSeed = code;
        }
    }, true);

    const seedModal = document.createElement('div');
    seedModal.style.cssText = 'position:fixed;inset:0;background:rgba(4,7,14,0.86);z-index:9999;display:none;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);';
    seedModal.innerHTML = `
        <div style="background:#0d1424;border:1.5px solid #38bdf8;border-radius:14px;max-width:440px;width:100%;padding:18px 20px;box-shadow:0 0 28px rgba(0,240,255,0.25);color:#e2e8f0;">
            <div style="font-size:17px;font-weight:800;color:#00f0ff;margin-bottom:6px;">SEED SETTINGS（シード値管理）</div>
            <p style="font-size:12px;color:#94a3b8;line-height:1.45;margin-bottom:14px;">現在のランのシード値をコピーしたり、任意のシード値を指定して同じ展開で新しいランを開始できます。</p>
            <div style="background:#131d31;border:1px solid #263752;border-radius:8px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-size:10px;color:#64748b;">CURRENT RUN SEED</div>
                    <div id="seed-current-val" style="font-family:monospace;font-size:16px;font-weight:800;color:#ffd24d;letter-spacing:0.1em;">--------</div>
                </div>
                <button id="seed-copy-btn" type="button" class="btn btn-secondary" style="padding:6px 12px;font-size:12px;">コピー</button>
            </div>
            <div style="margin-bottom:14px;">
                <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;">次回ランのシード指定（空欄でランダムに戻す）</div>
                <div style="display:flex;gap:8px;">
                    <input id="seed-input-box" type="text" maxlength="16" placeholder="例: ARANEA77" style="flex:1;background:#090e1a;border:1px solid #334155;border-radius:6px;padding:8px 10px;color:#fff;font-family:monospace;font-size:14px;text-transform:uppercase;">
                    <button id="seed-apply-btn" type="button" class="btn btn-play" style="padding:8px 14px;font-size:12px;">セット</button>
                </div>
                <div id="seed-status-msg" style="font-size:11px;color:#38bdf8;margin-top:6px;">現在の予約シード: ランダム</div>
            </div>
            <div style="text-align:right;">
                <button id="seed-close-btn" type="button" class="btn btn-secondary" style="padding:6px 16px;">閉じる</button>
            </div>
        </div>
    `;
    document.body.appendChild(seedModal);

    function openSeedModal() {
        const cur = (typeof gameState !== 'undefined' && gameState && gameState.runSeed) || '未開始';
        seedModal.querySelector('#seed-current-val').textContent = cur;
        seedModal.querySelector('#seed-input-box').value = activeCustomSeed;
        seedModal.querySelector('#seed-status-msg').textContent = activeCustomSeed
            ? `現在の予約シード: ${activeCustomSeed}（次の新規ランから適用）`
            : '現在の予約シード: ランダム';
        seedModal.style.display = 'flex';
    }

    seedModal.addEventListener('click', (e) => { if (e.target === seedModal) seedModal.style.display = 'none'; });
    seedModal.querySelector('#seed-close-btn').addEventListener('click', () => { seedModal.style.display = 'none'; });

    seedModal.querySelector('#seed-copy-btn').addEventListener('click', () => {
        const cur = (typeof gameState !== 'undefined' && gameState && gameState.runSeed) || '';
        if (!cur) return;
        if (navigator.clipboard) navigator.clipboard.writeText(cur).catch(() => {});
        seedModal.querySelector('#seed-status-msg').textContent = `シード「${cur}」をコピーしました`;
    });

    seedModal.querySelector('#seed-apply-btn').addEventListener('click', () => {
        const val = seedModal.querySelector('#seed-input-box').value;
        const applied = window.applyCustomSeed(val);
        seedModal.querySelector('#seed-status-msg').textContent = applied
            ? `予約シード「${applied}」をセットしました（新規ラン開始時から適用）`
            : '予約シードを解除しました（次回からランダム）';
    });

    let homeSeedBtn = null;
    let menuSeedBtn = null;

    function updateSeedUI() {
        const cur = (typeof gameState !== 'undefined' && gameState && gameState.runSeed) || '';
        const label = cur ? `SEED: ${cur}` : (activeCustomSeed ? `予約SEED: ${activeCustomSeed}` : 'SEED設定');
        if (homeSeedBtn) homeSeedBtn.textContent = label;
        if (menuSeedBtn) menuSeedBtn.textContent = label;
    }

    function injectSeedButtons() {
        const homeAnchor = document.getElementById('home-achievements-btn') || document.getElementById('menu-hands-btn');
        if (homeAnchor && !document.getElementById('home-seed-btn')) {
            homeSeedBtn = document.createElement('button');
            homeSeedBtn.id = 'home-seed-btn';
            homeSeedBtn.type = 'button';
            homeSeedBtn.className = homeAnchor.className;
            homeSeedBtn.addEventListener('click', openSeedModal);
            homeAnchor.parentElement.insertBefore(homeSeedBtn, homeAnchor.nextSibling);
        }

        const menuAnchor = document.getElementById('menu-achievements-btn') || document.getElementById('run-info-btn');
        if (menuAnchor && !document.getElementById('menu-seed-btn')) {
            menuSeedBtn = document.createElement('button');
            menuSeedBtn.id = 'menu-seed-btn';
            menuSeedBtn.type = 'button';
            menuSeedBtn.className = menuAnchor.className;
            menuSeedBtn.addEventListener('click', () => {
                if (els && els.sidebarMenuPanel) els.sidebarMenuPanel.classList.add('hidden');
                openSeedModal();
            });
            menuAnchor.parentElement.insertBefore(menuSeedBtn, menuAnchor.nextSibling);
        }
    }

    let lastStateRef = null;
    setInterval(() => {
        injectSeedButtons();
        if (typeof gameState !== 'undefined' && gameState) {
            if (gameState !== lastStateRef) {
                lastStateRef = gameState;
                if (!gameState.runSeed) {
                    const code = window.__pendingRunSeed || activeCustomSeed || generateRandomSeedCode();
                    gameState.runSeed = code;
                    if (!seededRng) seededRng = createMulberry32(hashSeed(code));
                }
            }
        }
        updateSeedUI();
    }, 300);
})();

// =========================================================
// Collection System
// =========================================================
(function setupCollectionSystem() {
    if (window.__collectionSystemLoaded) return;
    window.__collectionSystemLoaded = true;

    const STORAGE_KEY = 'aranea_dice_collection_v1';

    let colData = { relics: {}, tarots: {}, specialDice: {}, passives: {} };
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        colData = {
            relics: parsed.relics || {},
            tarots: parsed.tarots || {},
            specialDice: parsed.specialDice || {},
            passives: parsed.passives || {}
        };
    } catch (e) {}

    function saveCol() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(colData));
        } catch (e) {}
    }

    function getCounts() {
        const allRelics = (typeof RELICS !== 'undefined' && Array.isArray(RELICS)) ? RELICS : new Array();
        const allTarots = (typeof TAROT_CARDS !== 'undefined') ? Object.values(TAROT_CARDS) : new Array();
        const allSpecial = (typeof SPECIAL_DICE !== 'undefined') ? Object.values(SPECIAL_DICE) : new Array();
        const allPassives = (typeof DIE_PASSIVES !== 'undefined') ? Object.values(DIE_PASSIVES) : new Array();

        const foundRelics = allRelics.filter(r => colData.relics[r.id]).length;
        const foundTarots = allTarots.filter(t => colData.tarots[t.id]).length;
        const foundSpecial = allSpecial.filter(s => colData.specialDice[s.id]).length;
        const foundPassives = allPassives.filter(p => colData.passives[p.id]).length;

        const total = allRelics.length + allTarots.length + allSpecial.length + allPassives.length;
        const found = foundRelics + foundTarots + foundSpecial + foundPassives;
        return { found, total, allRelics, allTarots, allSpecial, allPassives };
    }

    const colModal = document.createElement('div');
    colModal.style.cssText = 'position:fixed;inset:0;background:rgba(4,7,14,0.86);z-index:9998;display:none;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);';
    colModal.innerHTML = `
        <div style="background:#0d1424;border:1.5px solid #a855f7;border-radius:14px;max-width:760px;width:100%;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 0 30px rgba(168,85,247,0.28);overflow:hidden;">
            <div style="padding:14px 18px;border-bottom:1px solid #1e2d45;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-size:18px;font-weight:800;color:#d8b4fe;">COLLECTION（発見図鑑）</div>
                    <div id="col-summary-text" style="font-size:12px;color:#94a3b8;margin-top:2px;">発見率: 0 / 0</div>
                </div>
                <button id="col-close-btn" type="button" class="btn btn-secondary" style="padding:6px 14px;">閉じる</button>
            </div>
            <div id="col-tabs" style="display:flex;gap:6px;padding:10px 18px;border-bottom:1px solid #1e2d45;background:#090e1a;">
                <button type="button" data-tab="relics" class="btn btn-play" style="padding:5px 12px;font-size:12px;">レリック</button>
                <button type="button" data-tab="tarots" class="btn btn-secondary" style="padding:5px 12px;font-size:12px;">タロット</button>
                <button type="button" data-tab="specialDice" class="btn btn-secondary" style="padding:5px 12px;font-size:12px;">特殊ダイス</button>
                <button type="button" data-tab="passives" class="btn btn-secondary" style="padding:5px 12px;font-size:12px;">ダイス刻印</button>
            </div>
            <div id="col-grid-body" style="padding:14px 18px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;"></div>
        </div>
    `;
    document.body.appendChild(colModal);

    let currentTab = 'relics';
    colModal.addEventListener('click', (e) => { if (e.target === colModal) colModal.style.display = 'none'; });
    colModal.querySelector('#col-close-btn').addEventListener('click', () => { colModal.style.display = 'none'; });

    colModal.querySelectorAll('#col-tabs button').forEach(btn => {
        btn.addEventListener('click', () => {
            currentTab = btn.dataset.tab;
            colModal.querySelectorAll('#col-tabs button').forEach(b => {
                b.className = b === btn ? 'btn btn-play' : 'btn btn-secondary';
            });
            renderColGrid();
        });
    });

    function renderColGrid() {
        const c = getCounts();
        const pct = c.total > 0 ? Math.floor((c.found / c.total) * 100) : 0;
        colModal.querySelector('#col-summary-text').textContent = `総合発見率: ${c.found} / ${c.total} (${pct}%)`;

        let list = new Array();
        let map = {};
        if (currentTab === 'relics') { list = c.allRelics; map = colData.relics; }
        if (currentTab === 'tarots') { list = c.allTarots; map = colData.tarots; }
        if (currentTab === 'specialDice') { list = c.allSpecial; map = colData.specialDice; }
        if (currentTab === 'passives') { list = c.allPassives; map = colData.passives; }

        const grid = colModal.querySelector('#col-grid-body');
        grid.innerHTML = list.map(item => {
            const seen = Boolean(map[item.id]);
            const sub = item.rarity ? item.rarity.toUpperCase() : (item.sides ? `d${item.sides}` : 'ITEM');
            return `
                <div style="background:${seen ? 'rgba(22,28,48,0.92)' : 'rgba(12,16,26,0.75)'};border:1px solid ${seen ? '#a855f7' : '#1e293b'};border-radius:8px;padding:10px 12px;opacity:${seen ? '1' : '0.5'};">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
                        <span style="font-size:10px;font-weight:700;color:${seen ? '#c084fc' : '#475569'};">${seen ? sub : 'UNKNOWN'}</span>
                        <span style="font-size:10px;color:${seen ? '#38bdf8' : '#475569'};">${seen ? 'DISCOVERED' : '未発見'}</span>
                    </div>
                    <div style="font-size:13px;font-weight:800;color:${seen ? '#f8fafc' : '#64748b'};margin-bottom:3px;">${seen ? item.name : '？？？'}</div>
                    <div style="font-size:11px;color:${seen ? '#cbd5e1' : '#475569'};line-height:1.35;">${seen ? item.desc : 'ゲーム内で獲得すると図鑑に登録されます'}</div>
                </div>
            `;
        }).join('');
    }

    window.openCollectionModal = function() {
        renderColGrid();
        colModal.style.display = 'flex';
    };

    let homeColBtn = null;
    let menuColBtn = null;

    function updateColButtons() {
        const c = getCounts();
        const label = `図鑑 (${c.found}/${c.total})`;
        if (homeColBtn) homeColBtn.textContent = label;
        if (menuColBtn) menuColBtn.textContent = label;
    }

    function injectColButtons() {
        const homeAnchor = document.getElementById('home-seed-btn') || document.getElementById('home-achievements-btn') || document.getElementById('menu-hands-btn');
        if (homeAnchor && !document.getElementById('home-collection-btn')) {
            homeColBtn = document.createElement('button');
            homeColBtn.id = 'home-collection-btn';
            homeColBtn.type = 'button';
            homeColBtn.className = homeAnchor.className;
            homeColBtn.addEventListener('click', window.openCollectionModal);
            homeAnchor.parentElement.insertBefore(homeColBtn, homeAnchor.nextSibling);
        }

        const menuAnchor = document.getElementById('menu-seed-btn') || document.getElementById('menu-achievements-btn') || document.getElementById('run-info-btn');
        if (menuAnchor && !document.getElementById('menu-collection-btn')) {
            menuColBtn = document.createElement('button');
            menuColBtn.id = 'menu-collection-btn';
            menuColBtn.type = 'button';
            menuColBtn.className = menuAnchor.className;
            menuColBtn.addEventListener('click', () => {
                if (els && els.sidebarMenuPanel) els.sidebarMenuPanel.classList.add('hidden');
                window.openCollectionModal();
            });
            menuAnchor.parentElement.insertBefore(menuColBtn, menuAnchor.nextSibling);
        }
        updateColButtons();
    }

    setInterval(() => {
        injectColButtons();
        if (window.debugInfiniteNea) return;
        if (typeof gameState === 'undefined' || !gameState) return;

        let changed = false;
        (gameState.relics || new Array()).forEach(r => {
            const baseId = r.isSilver && r.baseRelicId ? r.baseRelicId : r.id;
            if (baseId && !colData.relics[baseId]) { colData.relics[baseId] = 1; changed = true; }
        });
        (gameState.tarots || new Array()).forEach(t => {
            const baseId = t.isSilver && t.baseTarotId ? t.baseTarotId : (t.tarotKind || t.id);
            if (baseId && !colData.tarots[baseId]) { colData.tarots[baseId] = 1; changed = true; }
        });
        (gameState.dice || new Array()).forEach(d => {
            if (d.specialDie && !colData.specialDice[d.specialDie]) { colData.specialDice[d.specialDie] = 1; changed = true; }
            if (d.passiveDie && !colData.passives[d.passiveDie]) { colData.passives[d.passiveDie] = 1; changed = true; }
        });

        if (changed) {
            saveCol();
            updateColButtons();
        }
    }, 500);
})();

// タロット等の選択ツールチップ（黒い説明枠）が画面に残り続けるのを防止
(function setupTooltipAutoClose() {
    if (window.__tooltipAutoCloseLoaded) return;
    window.__tooltipAutoCloseLoaded = true;

    const clearAllSelected = () => {
        document.querySelectorAll('.is-selected').forEach(el => {
            el.classList.remove('is-selected');
        });
    };

    // 選択中のカード以外の場所をクリック・タップしたら説明枠を閉じる
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.is-selected')) {
            clearAllSelected();
        }
    });

    // ロール・確定・次へ進む等の主要ボタンを押した時も確実に閉じる
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (btn && !btn.closest('.is-selected')) {
            clearAllSelected();
        }
    }, true);
})();

// =========================================================
// タロット等の説明枠を画面最前面（body直下）で表示して見切れを完全防止
// =========================================================
(function setupGlobalFloatingTooltip() {
    if (window.__globalFloatingTooltipLoaded) return;
    window.__globalFloatingTooltipLoaded = true;

    const floatTip = document.createElement('div');
    floatTip.id = 'global-floating-tarot-tip';
    floatTip.style.cssText = 'position:fixed;z-index:99999;display:none;pointer-events:auto;background:rgba(10,15,28,0.97);border:1.5px solid #38bdf8;border-radius:10px;padding:10px 12px;color:#f8fafc;max-width:250px;min-width:180px;box-shadow:0 10px 28px rgba(0,0,0,0.88),0 0 14px rgba(56,189,248,0.35);font-size:12px;line-height:1.45;';
    document.body.appendChild(floatTip);

    const hideInlineStyle = document.createElement('style');
    hideInlineStyle.textContent = '.tarot-hover-tip { display: none !important; }';
    document.head.appendChild(hideInlineStyle);

    const TARGET_SELECTOR = '.shop-tarot-art-slot, .owned-tarot-art-slot, .pack-tarot-art-slot';
    let activeHost = null;
    let hideTimer = null;

    function positionTooltip(hostEl) {
        if (!hostEl) return;
        const rect = hostEl.getBoundingClientRect();
        floatTip.style.display = 'block';
        const tipRect = floatTip.getBoundingClientRect();
        const pad = 10;

        let top = rect.bottom + 6;
        if (top + tipRect.height > window.innerHeight - pad) {
            top = rect.top - tipRect.height - 6;
        }
        top = Math.max(pad, Math.min(window.innerHeight - tipRect.height - pad, top));

        let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
        left = Math.max(pad, Math.min(window.innerWidth - tipRect.width - pad, left));

        floatTip.style.top = `${top}px`;
        floatTip.style.left = `${left}px`;
    }

    function showFromHost(hostEl) {
        if (!hostEl) return;
        clearTimeout(hideTimer);
        const tipSrc = hostEl.querySelector('.tarot-hover-tip');
        if (!tipSrc) return;
        activeHost = hostEl;
        floatTip.innerHTML = tipSrc.innerHTML;

        // 所持タロットの「使う」「売る」ボタンを元のカードのボタンへ中継
        const useBtn = floatTip.querySelector('.tarot-use-btn');
        const origUseBtn = tipSrc.querySelector('.tarot-use-btn');
        if (useBtn && origUseBtn) {
            useBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                hideTooltip();
                origUseBtn.click();
            });
        }
        const sellBtn = floatTip.querySelector('.tarot-sell-btn');
        const origSellBtn = tipSrc.querySelector('.tarot-sell-btn');
        if (sellBtn && origSellBtn) {
            sellBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                hideTooltip();
                origSellBtn.click();
            });
        }

        positionTooltip(hostEl);
    }

    function hideTooltip() {
        clearTimeout(hideTimer);
        activeHost = null;
        floatTip.style.display = 'none';
    }

    function scheduleHide() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            if (activeHost && activeHost.classList.contains('is-selected')) return;
            hideTooltip();
        }, 120);
    }

    // PCのホバー表示（スマホ・タブレットのタッチ時は誤爆防止のためスキップ）
    document.addEventListener('mouseover', (e) => {
        if (window.matchMedia && window.matchMedia('(hover: none)').matches) return;
        if (floatTip.contains(e.target)) {
            clearTimeout(hideTimer);
            return;
        }
        const host = e.target.closest(TARGET_SELECTOR);
        if (host) {
            showFromHost(host);
        }
    });

    document.addEventListener('mouseout', (e) => {
        if (floatTip.contains(e.target)) {
            if (!e.relatedTarget || (!floatTip.contains(e.relatedTarget) && !e.relatedTarget.closest(TARGET_SELECTOR))) {
                scheduleHide();
            }
            return;
        }
        const host = e.target.closest(TARGET_SELECTOR);
        if (host && (!e.relatedTarget || (!host.contains(e.relatedTarget) && !floatTip.contains(e.relatedTarget)))) {
            scheduleHide();
        }
    });

    // タップ選択・解除連動（どのボタンを押した時も確実に閉じる）
    document.addEventListener('click', (e) => {
        if (floatTip.contains(e.target)) return;
        if (e.target.closest('button')) {
            document.querySelectorAll('.is-selected').forEach(el => el.classList.remove('is-selected'));
            hideTooltip();
            return;
        }
        const host = e.target.closest(TARGET_SELECTOR);
        if (host) {
            setTimeout(() => {
                if (host.classList.contains('is-selected') && !host.classList.contains('sold-out')) {
                    showFromHost(host);
                } else {
                    hideTooltip();
                }
            }, 10);
        } else {
            document.querySelectorAll('.is-selected').forEach(el => el.classList.remove('is-selected'));
            hideTooltip();
        }
    }, true);

    // 購入完了・非表示化・画面切替でカードが画面上から見えなくなったら自動で閉じる
    setInterval(() => {
        if (!activeHost) return;
        if (!document.body.contains(activeHost) || activeHost.classList.contains('sold-out') || activeHost.offsetParent === null) {
            activeHost.classList.remove('is-selected');
            hideTooltip();
        }
    }, 150);
})();
