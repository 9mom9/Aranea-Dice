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
// Web Audio API Synthesizer (No external audio files needed)
// =========================================================
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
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

// =========================================================
// Game State
// =========================================================
let gameState = null;
let pendingForgeItem = null; // ショップで購入途中の改造アイテム

function createDefaultDie(id) {
    return {
        id,
        faces: [1, 2, 3, 4, 5, 6],
        enhancements: [null, null, null, null, null, null],
        currentFaceIndex: 0,
        held: false,
        lockedDebuff: false
    };
}

function initNewRunState() {
    const handLevels = {};
    const handPlayCounts = {};
    HAND_TYPES.forEach(h => {
        handLevels[h.id] = 1;
        handPlayCounts[h.id] = 0;
    });

    const dice = [];
    for (let i = 0; i < GAME_CONFIG.INITIAL_DICE_COUNT; i++) {
        dice.push(createDefaultDie(i + 1));
    }

    return {
        ante: 1,
        blindIndex: 0, // 0: Small, 1: Big, 2: Boss
        isEndless: false,
        phase: 'play', // 'play' | 'shop' | 'gameover' | 'victory'

        nea: 4, // 初期所持金 4 Nea（最初のショップから買い物しやすいバランス）
        roundScore: 0,
        targetScore: 100,

        maxHands: GAME_CONFIG.HANDS_PER_BLIND,
        handsRemaining: GAME_CONFIG.HANDS_PER_BLIND,
        maxRerolls: GAME_CONFIG.REROLLS_PER_BLIND,
        rerollsRemaining: GAME_CONFIG.REROLLS_PER_BLIND,

        hasRolledThisHand: false,
        isAnimating: false,
        nextDieId: GAME_CONFIG.INITIAL_DICE_COUNT + 1,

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
            bestHandScore: 0,
            totalNeaEarned: 4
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
    shopRelicsList: document.getElementById('shop-relics-list'),
    shopUpgradesList: document.getElementById('shop-upgrades-list'),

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
    runInfoBtn: document.getElementById('run-info-btn'),
    muteBtn: document.getElementById('mute-btn'),
    restartRunBtn: document.getElementById('restart-run-btn'),
    tooltip: document.getElementById('floating-tooltip')
};

// =========================================================
// Run & Blind Lifecycle
// =========================================================
function startNewGame() {
    sfx.playClick();
    gameState = initNewRunState();
    els.menuScreen.classList.remove('active');
    els.gameScreen.classList.add('active');
    closeAllModals();
    pickBossForCurrentAnte();
    setupBlind();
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
    gameState.targetScore = getTargetScore(gameState.ante, gameState.blindIndex, bossObj);

    // ハンド数とリロール数の算出（レリック＋ボス補正）
    const extraHandRelics = gameState.relics.filter(r => r.id === 'extra_hand_glove').length;
    const extraRerollRelics = gameState.relics.filter(r => r.id === 'sleight_of_hand').length;

    let maxHands = GAME_CONFIG.HANDS_PER_BLIND + extraHandRelics;
    let maxRerolls = GAME_CONFIG.REROLLS_PER_BLIND + extraRerollRelics * 2;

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

    gameState.dice.forEach(die => {
        if (isInitial || !die.held) {
            die.currentFaceIndex = Math.floor(Math.random() * die.faces.length);
        }
    });

    renderAll();

    // ロール回転アニメーション付与
    const dieEls = els.diceArea.querySelectorAll('.die');
    gameState.dice.forEach((die, i) => {
        if ((isInitial || !die.held) && dieEls[i]) {
            dieEls[i].classList.add('rolling');
        }
    });

    setTimeout(() => {
        gameState.isAnimating = false;
        renderAll();
    }, 340);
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

    // 1. 有効ダイスを順番にポップ演出
    const dieEls = els.diceArea.querySelectorAll('.die');
    for (let i = 0; i < scoreResult.dieTriggers.length; i++) {
        const trig = scoreResult.dieTriggers[i];
        const dieEl = dieEls[trig.idx];
        if (dieEl) {
            dieEl.classList.add('scoring-pop');
            if (trig.debuffed) {
                spawnFloatTextOverElement(dieEl, 'DEBUFF!', '#ff4757');
            } else {
                const msgParts = [`+${trig.chips}`];
                if (trig.multAdd > 0) msgParts.push(`+${trig.multAdd}×`);
                if (trig.multMul > 1) msgParts.push(`×${trig.multMul}`);
                if (trig.nea > 0) msgParts.push(`+${trig.nea}N`);
                spawnFloatTextOverElement(dieEl, msgParts.join(' '), trig.multMul > 1 ? '#7df2ff' : '#4cc3ff');
            }
            sfx.playChipTick(i);
        }
        await sleep(140);
    }

    // 2. 発動レリックを順番にポップ演出
    for (let i = 0; i < scoreResult.relicTriggers.length; i++) {
        const rt = scoreResult.relicTriggers[i];
        const labels = [];
        if (rt.addS > 0) labels.push(`+${rt.addS}`);
        if (rt.addM > 0) labels.push(`+${rt.addM}×`);
        if (rt.mulM > 1) labels.push(`×${rt.mulM}`);
        if (rt.addNea > 0) labels.push(`+${rt.addNea}N`);
        triggerRelicVisual(rt.relicIndex, labels.join(' '));
        if (rt.mulM > 1 || rt.addM > 0) sfx.playMultHit(i);
        else sfx.playChipTick(i + 4);
        await sleep(170);
    }

    // 3. 最終スコア確定＆シェイク
    const isBigScore = scoreResult.finalScore >= gameState.targetScore * 0.65 || scoreResult.totalMult >= 12;
    sfx.playCashInFinal(isBigScore);
    triggerScreenShake(isBigScore ? 'lg' : 'sm');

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
    await sleep(320);

    gameState.isAnimating = false;
    checkPostHandOutcome();
}

function checkPostHandOutcome() {
    const achieved = gameState.roundScore >= gameState.targetScore;

    if (achieved) {
        if (gameState.handsRemaining > 0) {
            // 目標達成時の任意終了（欲張りシステム）
            openGreedModal();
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
    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea);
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

    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea);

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
        { label: '利子ボーナス (所持 5 Nea ごとに +1 / 最大5)', val: `+${reward.interestNea} Nea` }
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
    els.victoryStats.innerHTML = buildRunStatsHtml();
    els.victoryModal.classList.remove('hidden');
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
    return `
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
    // 1. レリック2枠（未所持から抽選）
    const ownedIds = new Set(gameState.relics.map(r => r.id));
    const availableRelics = RELICS.filter(r => !ownedIds.has(r.id));
    const pickedRelics = [];

    for (let i = 0; i < 2; i++) {
        const candidates = availableRelics.filter(r => !pickedRelics.some(p => p.id === r.id));
        if (candidates.length === 0) break;
        const chosen = weightedPickRelic(candidates);
        pickedRelics.push({
            uid: `sr_${Date.now()}_${i}`,
            kind: 'relic',
            relicData: chosen,
            sold: false
        });
    }
    gameState.shop.relics = pickedRelics;

    // 2. 改造＆役強化 3枠
    const upgrades = [];

    // 役強化トーム 1枠
    const randomHand = HAND_TYPES[Math.floor(Math.random() * HAND_TYPES.length)];
    upgrades.push({
        uid: `su_tome_${Date.now()}`,
        kind: 'tome',
        handDef: randomHand,
        name: `『${randomHand.name}』の秘伝書`,
        icon: '📘',
        typeLabel: 'HAND UPGRADE',
        cost: 4,
        desc: `${randomHand.name} の基礎 +${randomHand.levelScoreInc} / 倍率 +${randomHand.levelMultInc}（永続）`,
        sold: false
    });

    // ダイス改造・増減 2枠
    const pool = SHOP_UPGRADE_TEMPLATES.filter(t => {
        if (t.actionType === 'add_die' && gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) return false;
        if (t.actionType === 'remove_die' && gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) return false;
        return true;
    });

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(2, shuffled.length); i++) {
        upgrades.push({
            uid: `su_${shuffled[i].id}_${Date.now()}_${i}`,
            kind: 'upgrade',
            template: shuffled[i],
            sold: false
        });
    }

    gameState.shop.upgrades = upgrades;
}

function weightedPickRelic(candidates) {
    const weights = { common: 60, uncommon: 30, rare: 12, legendary: 3 };
    let total = 0;
    const list = candidates.map(c => {
        const w = weights[c.rarity] || 20;
        total += w;
        return { item: c, cum: total };
    });
    const roll = Math.random() * total;
    return list.find(x => roll <= x.cum).item;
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

function buyShopUpgrade(uid) {
    const entry = gameState.shop.upgrades.find(x => x.uid === uid);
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

function openForgeModal(tpl) {
    sfx.playClick();
    if (tpl.actionType === 'remove_die') {
        els.forgeModalTitle.textContent = '削除するダイスを選択';
        els.forgeModalDesc.textContent = '削除したいダイスの行にある「このダイスを削除」を押してください。';
    } else {
        els.forgeModalTitle.textContent = tpl.name;
        els.forgeModalDesc.textContent = `${tpl.desc} — 改造したいダイスの面をクリックしてください。`;
    }

    els.forgeDiceList.innerHTML = '';
    gameState.dice.forEach((die, dIdx) => {
        const row = document.createElement('div');
        row.className = 'forge-die-row';

        const label = document.createElement('div');
        label.className = 'forge-die-label';
        label.textContent = `Die #${dIdx + 1}`;
        row.appendChild(label);

        if (tpl.actionType === 'remove_die') {
            const delBtn = document.createElement('button');
            delBtn.className = 'btn btn-roll';
            delBtn.textContent = 'このダイスを削除';
            delBtn.onclick = () => executeRemoveDie(dIdx);
            row.appendChild(delBtn);
        } else {
            const facesRow = document.createElement('div');
            facesRow.className = 'forge-faces-row';
            die.faces.forEach((val, fIdx) => {
                const btn = document.createElement('button');
                const enh = die.enhancements[fIdx];
                btn.className = `forge-face-btn ${enh ? 'enh-' + enh : ''}`;
                btn.innerHTML = `<span>${val}</span>${enh ? `<small>${FACE_ENHANCEMENTS[enh].badge}</small>` : ''}`;
                btn.onclick = () => executeForgeFace(dIdx, fIdx, tpl.forgeMode);
                facesRow.appendChild(btn);
            });
            row.appendChild(facesRow);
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

function executeForgeFace(dIdx, fIdx, mode) {
    if (!pendingForgeItem) return;
    const die = gameState.dice[dIdx];
    if (!die) return;

    if (mode === 'set_6') {
        die.faces[fIdx] = 6;
    } else if (mode === 'plus_1') {
        die.faces[fIdx] = Math.min(6, die.faces[fIdx] + 1);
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
    if (gameState.phase === 'play') {
        renderDiceArea();
        updateControlsState();
    } else if (gameState.phase === 'shop') {
        renderShop();
    }
}

function renderSidebar() {
    const blindNames = ['SMALL BLIND', 'BIG BLIND', 'BOSS BLIND'];
    els.blindBadge.textContent = blindNames[gameState.blindIndex];
    els.blindCard.classList.toggle('is-big', gameState.blindIndex === 1);
    els.blindCard.classList.toggle('is-boss', gameState.blindIndex === 2);

    els.roundDisplay.textContent = gameState.isEndless
        ? `Endless Ante ${gameState.ante}`
        : `Ante ${gameState.ante}/${GAME_CONFIG.CLEAR_ANTE}`;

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

    const reward = calculateReward(gameState.roundScore, gameState.targetScore, gameState.nea);
    els.rewardPreview.innerHTML = `Clear: <strong>${reward.baseNea} Nea</strong> (+${reward.overkillNea} Overkill / +${reward.interestNea} 利子)`;

    // 役プレビュー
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

        els.previewChips.textContent = formatNumber(calcRes.totalChips);
        els.previewMult.textContent = calcRes.totalMult;
        els.predictedScore.textContent = formatNumber(calcRes.finalScore);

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

    els.handsRemaining.textContent = gameState.handsRemaining;
    els.rollsRemaining.textContent = gameState.rerollsRemaining;
    els.neaCount.textContent = gameState.nea;
}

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

        let dynamicBadge = '';
        if (relic.id === 'roll_memory') dynamicBadge = `+${relic.state.bonusScore || 0} Score`;
        else if (relic.id === 'growing_greed') dynamicBadge = `+${relic.state.bonusMult || 0} Mult`;
        else if (relic.id === 'chaos_catalyst') dynamicBadge = `×${relic.state.mulBonus || 1.0}`;
        else if (relic.id === 'hoarder_stone') dynamicBadge = `+${gameState.nea * 5} Score`;
        else if (relic.id === 'golden_ratio') dynamicBadge = `×${(1 + Math.floor(gameState.nea / 10) * 0.5).toFixed(1)}`;
        else if (relic.id === 'lucky_prism') dynamicBadge = `×${Math.pow(1.35, gameState.relics.length).toFixed(2)}`;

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
        card.addEventListener('mouseleave', hideTooltip);

        els.relicsBar.appendChild(card);
    }
}

function renderDiceArea() {
    els.diceArea.innerHTML = '';

    const evalRes = gameState.hasRolledThisHand ? evaluateHand(gameState.dice) : null;
    const contribSet = new Set(evalRes ? evalRes.contributingIndices : []);
    const bossObj = gameState.blindIndex === 2 ? gameState.currentBoss : null;

    gameState.dice.forEach((die, idx) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'die-wrapper';

        const val = die.faces[die.currentFaceIndex];
        const enh = die.enhancements[die.currentFaceIndex];
        const isScoring = gameState.hasRolledThisHand && contribSet.has(idx);
        const debuffed = gameState.hasRolledThisHand && isDieDebuffed(die, bossObj);

        if (die.held) wrapper.classList.add('held');
        if (gameState.hasRolledThisHand) {
            wrapper.classList.add(isScoring ? 'scoring' : 'unused');
        }
        if (debuffed) wrapper.classList.add('debuffed');

        const holdTag = document.createElement('div');
        holdTag.className = 'die-hold-tag';
        holdTag.textContent = 'HOLD';
        wrapper.appendChild(holdTag);

        const dieEl = document.createElement('div');
        dieEl.className = 'die';
        if (!gameState.hasRolledThisHand) {
            dieEl.classList.add('unrolled');
            dieEl.innerHTML = '<span class="unrolled-q">?</span>';
        } else {
            if (enh) dieEl.classList.add(`enh-${enh}`);
            const pips = PIP_LAYOUTS[val];
            if (pips) {
                for (let cell = 1; cell <= 9; cell++) {
                    const slot = document.createElement('div');
                    if (pips.includes(cell)) {
                        slot.className = `pip ${val === 1 ? 'pip-one' : ''} ${val === 6 ? 'pip-six' : ''}`;
                    }
                    dieEl.appendChild(slot);
                }
            } else {
                dieEl.innerHTML = `<span class="unrolled-q">${val}</span>`;
            }
        }

        dieEl.addEventListener('click', () => toggleHoldDie(idx));
        dieEl.addEventListener('mouseenter', (e) => showDieTooltip(die, idx, e));
        dieEl.addEventListener('mousemove', moveTooltip);
        dieEl.addEventListener('mouseleave', hideTooltip);

        wrapper.appendChild(dieEl);

        const footer = document.createElement('div');
        footer.className = 'die-face-footer';
        if (gameState.hasRolledThisHand) {
            const scoreSpan = isScoring ? `<span class="die-scoring-dot">● 有効(${val})</span>` : `<span>余剰(${val})</span>`;
            const enhSpan = enh ? `<span class="die-enh-badge">${FACE_ENHANCEMENTS[enh].badge}</span>` : '';
            footer.innerHTML = `${scoreSpan}${enhSpan}`;
        } else {
            footer.innerHTML = `<span>#${idx + 1}</span>`;
        }
        wrapper.appendChild(footer);

        els.diceArea.appendChild(wrapper);
    });
}

function updateControlsState() {
    const canInteract = gameState.phase === 'play' && !gameState.isAnimating;

    if (!gameState.hasRolledThisHand) {
        els.rollBtn.disabled = !canInteract;
        els.rollBtnLabel.textContent = 'ROLL';
        els.rollBtnSub.textContent = 'FREE（初回無料）';
        els.cashInBtn.disabled = true;
        els.tableStatusBanner.innerHTML = '最初のロールは無料です — <strong>ROLL</strong> を押してください';
    } else {
        els.rollBtn.disabled = !canInteract || gameState.rerollsRemaining <= 0;
        els.rollBtnLabel.textContent = 'REROLL';
        els.rollBtnSub.textContent = `残り ${gameState.rerollsRemaining} 回 (-1)`;
        els.cashInBtn.disabled = !canInteract;
        els.tableStatusBanner.innerHTML = 'ダイスをクリックで <strong>HOLD（固定）</strong> ・ <strong>REROLL</strong> で振り直し ・ <strong>CASH IN</strong> でスコア確定';
    }

    // 欲張り続行中で既に目標スコアを超えている場合、いつでも即クリアできるボタンを表示
    if (gameState.roundScore >= gameState.targetScore && gameState.handsRemaining > 0 && canInteract) {
        els.earlyCashOutBtn.classList.remove('hidden');
    } else {
        els.earlyCashOutBtn.classList.add('hidden');
    }
}

function renderShop() {
    const rerollPrice = getDiscountedCost(gameState.shop.rerollCost);
    els.shopRerollCost.textContent = `${rerollPrice} Nea`;
    els.shopRerollBtn.disabled = gameState.nea < rerollPrice;

    // Relics shelf
    els.shopRelicsList.innerHTML = '';
    gameState.shop.relics.forEach(entry => {
        const r = entry.relicData;
        const price = getDiscountedCost(r.cost);
        const canBuy = !entry.sold && gameState.nea >= price && gameState.relics.length < GAME_CONFIG.MAX_RELIC_SLOTS;

        const card = document.createElement('div');
        card.className = `shop-card ${entry.sold ? 'sold-out' : ''}`;
        card.innerHTML = `
            <div>
                <div class="shop-card-top">
                    <span class="shop-card-icon">${r.icon}</span>
                    <span class="shop-card-price">${entry.sold ? 'SOLD' : `${price} Nea`}</span>
                </div>
                <div class="shop-card-type">${r.rarity.toUpperCase()} RELIC</div>
                <div class="shop-card-name">${r.name}</div>
                <p class="shop-card-desc">${r.desc}</p>
            </div>
            <button class="btn btn-play" ${canBuy ? '' : 'disabled'}>
                ${entry.sold ? '売却済み' : (gameState.relics.length >= GAME_CONFIG.MAX_RELIC_SLOTS ? '枠上限' : '購入する')}
            </button>
        `;
        card.querySelector('button').addEventListener('click', () => buyShopRelic(entry.uid));
        els.shopRelicsList.appendChild(card);
    });

    // Upgrades shelf
    els.shopUpgradesList.innerHTML = '';
    gameState.shop.upgrades.forEach(entry => {
        const isTome = entry.kind === 'tome';
        const name = isTome ? entry.name : entry.template.name;
        const icon = isTome ? entry.icon : entry.template.icon;
        const typeLabel = isTome ? entry.typeLabel : entry.template.typeLabel;
        const desc = isTome ? entry.desc : entry.template.desc;
        const rawCost = isTome ? entry.cost : entry.template.cost;
        const price = getDiscountedCost(rawCost);

        let limitBlocked = false;
        if (!isTome && entry.template.actionType === 'add_die' && gameState.dice.length >= GAME_CONFIG.MAX_DICE_COUNT) limitBlocked = true;
        if (!isTome && entry.template.actionType === 'remove_die' && gameState.dice.length <= GAME_CONFIG.MIN_DICE_COUNT) limitBlocked = true;

        const canBuy = !entry.sold && !limitBlocked && gameState.nea >= price;

        const card = document.createElement('div');
        card.className = `shop-card ${entry.sold ? 'sold-out' : ''}`;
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
            <button class="btn btn-gold" ${canBuy ? '' : 'disabled'}>
                ${entry.sold ? '購入済み' : (limitBlocked ? '上限/下限' : '購入・使用')}
            </button>
        `;
        card.querySelector('button').addEventListener('click', () => buyShopUpgrade(entry.uid));
        els.shopUpgradesList.appendChild(card);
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
    const facesHtml = die.faces.map((v, fIdx) => {
        const enh = die.enhancements[fIdx];
        const isCurrent = gameState.hasRolledThisHand && fIdx === die.currentFaceIndex;
        return `<div class="mini-face ${isCurrent ? 'current' : ''} ${enh ? 'enh-' + enh : ''}">${v}</div>`;
    }).join('');

    const curEnh = die.enhancements[die.currentFaceIndex];
    const enhLine = (gameState.hasRolledThisHand && curEnh)
        ? `<div class="text-gold" style="margin-top:4px">${FACE_ENHANCEMENTS[curEnh].name}: ${FACE_ENHANCEMENTS[curEnh].desc}</div>`
        : '';

    els.tooltip.innerHTML = `
        <div class="tooltip-title">Die #${idx + 1} の6面構成</div>
        <div>青枠が現在の出目（ホールドで固定可能）</div>
        <div class="tooltip-faces">${facesHtml}</div>
        ${enhLine}
    `;
    els.tooltip.classList.remove('hidden');
    moveTooltip(e);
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
}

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
        els.victoryModal
    ].forEach(m => m.classList.add('hidden'));
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// =========================================================
// Event Listeners
// =========================================================
els.startGameBtn.addEventListener('click', startNewGame);
els.menuHandsBtn.addEventListener('click', openHandsModal);
els.runInfoBtn.addEventListener('click', openHandsModal);
els.handsCloseBtn.addEventListener('click', () => {
    sfx.playClick();
    els.handsModal.classList.add('hidden');
});

els.muteBtn.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    els.muteBtn.textContent = sfx.muted ? '🔇' : '🔊';
    if (!sfx.muted) sfx.playClick();
});

els.restartRunBtn.addEventListener('click', () => {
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

els.forgeCancelBtn.addEventListener('click', () => {
    sfx.playClick();
    pendingForgeItem = null;
    els.forgeModal.classList.add('hidden');
});

els.restartBtn.addEventListener('click', startNewGame);
els.victoryRestartBtn.addEventListener('click', startNewGame);
els.endlessBtn.addEventListener('click', enterEndlessMode);
