/* =========================================================
   ARANEA DICE — Master Game Data (data.js)
   ========================================================= */

const GAME_CONFIG = {
    INITIAL_DICE_COUNT: 5,
    MIN_DICE_COUNT: 1,
    MAX_DICE_COUNT: 30,
    HANDS_PER_BLIND: 3,
    REROLLS_PER_BLIND: 5,
    MAX_RELIC_SLOTS: 7,
    MAX_TAROT_SLOTS: 5,
    BASE_CLEAR_NEA: 3,
    MAX_INTEREST_NEA: 5,
    BASE_SHOP_REROLL_COST: 3,
    CLEAR_ANTE: 8
};

// 初期デッキ（ラン開始時の編成＋固有バフ＋初期タロット）
// クリア回数に応じて弱い順にアンロックされる。
// 強いデッキほど明確なトレードオフを持たせる。
// - standard: 最弱の基準。アンロック不要
// - gambler: 1クリア。多面体は強いがダイス4個
// - sentinel: 2クリア。位置効果入門。ダイス5個だがハンド2
// - serene: 3クリア。特殊ダイス中心だがハンド2・Nea少なめ
// - hoard: 4クリア。経済特化。ハンド2・リロール4
// - tyrant: 5クリア。全ダイスに余熱。Neaなし・リロール4
// - fortune: 6クリア。タロット2枚持ち。ダイス4個・Neaなし
// - apex: 7クリア。最強格。ダイス5個＋タロット1枚だがハンド2・リロール4・Nea控えめ
const STARTING_DECKS = [
    {
        id: 'standard',
        name: 'スタンダード',
        icon: '🎲',
        unlockClears: 0,
        desc: '王道の編成。5個の6面ダイスから始める無難なデッキ。',
        detail: '6面ダイス×5 / 開始Nea 4 / ハンド3 / リロール5',
        diceSpec: [
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null }
        ],
        passiveSpec: [],
        tarotSpec: [],
        startingNea: 4,
        handDelta: 0,
        rerollDelta: 0,
        buffText: '固有バフなし'
    },
    {
        id: 'gambler',
        name: '博徒',
        icon: '🎰',
        unlockClears: 1,
        desc: '高多面体ダイスで最初から遊べる。ただしダイスは4個のみで揃い役が作りにくい。',
        detail: '4面×1・8面×1・12面×1・20面×1 / 開始Nea 3 / ハンド3 / リロール5',
        diceSpec: [
            { sides: 4, special: null },
            { sides: 8, special: null },
            { sides: 12, special: null },
            { sides: 20, special: null }
        ],
        passiveSpec: [],
        tarotSpec: [],
        startingNea: 3,
        handDelta: 0,
        rerollDelta: 0,
        buffText: '固有バフなし（多面体構成が個性）'
    },
    {
        id: 'sentinel',
        name: '衛兵の列',
        icon: '🛡️',
        unlockClears: 2,
        desc: '位置効果の入門デッキ。端と隣接を意識するだけで火力が伸びる。',
        detail: '先陣8面×1・左衛門6面×1・通常6面×1・右衛門6面×1・殿軍8面×1 / 開始Nea 3 / ハンド2 / リロール5',
        diceSpec: [
            { sides: 8, special: 'vanguard' },
            { sides: 6, special: 'sentinelL' },
            { sides: 6, special: null },
            { sides: 6, special: 'sentinelR' },
            { sides: 8, special: 'rearguard' }
        ],
        passiveSpec: [],
        tarotSpec: [],
        startingNea: 3,
        handDelta: -1,
        rerollDelta: 0,
        buffText: '固有バフなし（位置ダイス構成が個性）'
    },
    {
        id: 'serene',
        name: '静寂の庭',
        icon: '🌙',
        unlockClears: 3,
        desc: '特殊ダイス中心の編成。ただしハンドが2回のみで一発勝負になる。',
        detail: '緋の6面×1・硝子の8面×1・鉄の12面×1・静寂100面×1 / 開始Nea 3 / ハンド2 / リロール5',
        diceSpec: [
            { sides: 6, special: 'crimson' },
            { sides: 8, special: 'glassdie' },
            { sides: 12, special: 'iron' },
            { sides: 100, special: 'serene' }
        ],
        passiveSpec: [],
        tarotSpec: [],
        startingNea: 3,
        handDelta: -1,
        rerollDelta: 0,
        buffText: '固有バフなし（特殊ダイス構成が個性）'
    },
    {
        id: 'hoard',
        name: '金庫番',
        icon: '🪙',
        unlockClears: 4,
        desc: '経済特化。序盤の資金力で一気にビルドを進める代わりに、ハンドとリロールが減る。',
        detail: '6面ダイス×4（金のダイス含む） / 開始Nea 10 / ハンド2 / リロール4',
        diceSpec: [
            { sides: 6, special: 'golden' },
            { sides: 6, special: 'golden' },
            { sides: 6, special: null },
            { sides: 6, special: null }
        ],
        passiveSpec: [],
        tarotSpec: [],
        startingNea: 10,
        handDelta: -1,
        rerollDelta: -1,
        buffText: '固有バフなし（開始資金と金のダイスが個性）'
    },
    {
        id: 'tyrant',
        name: '暴君の玉座',
        icon: '👑',
        unlockClears: 5,
        desc: '常時倍率バフを持つ代わりに開始Neaがなく、リロールも少ない。',
        detail: '6面ダイス×5（全てに余熱の刻印） / 開始Nea 0 / ハンド3 / リロール4',
        diceSpec: [
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null }
        ],
        passiveSpec: ['ember', 'ember', 'ember', 'ember', 'ember'],
        tarotSpec: [],
        startingNea: 0,
        handDelta: 0,
        rerollDelta: -1,
        buffText: '全ダイスに「余熱の刻印」（有効時 倍率+2）'
    },
    {
        id: 'fortune',
        name: '運命読み',
        icon: '🔮',
        unlockClears: 6,
        desc: 'タロット2枚持ちで開始。好きなタイミングで盤面を書き換えられる。',
        detail: '6面ダイス×4（うち1個に隣接刻印） / 開始Nea 0 / ハンド3 / リロール5 / タロット2枚',
        diceSpec: [
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 6, special: null },
            { sides: 8, special: null }
        ],
        passiveSpec: [null, 'neighborBoost', null, null],
        tarotSpec: ['fortune', 'fool'],
        startingNea: 0,
        handDelta: 0,
        rerollDelta: 0,
        buffText: '中央ダイスに「隣接の刻印」＋タロット2枚所持'
    },
    {
        id: 'apex',
        name: '頂点の列',
        icon: '⭐',
        unlockClears: 7,
        desc: '最強格。位置ダイス＋特殊ダイス＋タロットを揃えた完成形。ただしハンドは2回のみ。',
        detail: '先陣8面×1・緋6面×1（余熱）・静寂100面×1・鉄12面×1・殿軍8面×1 / 開始Nea 5 / ハンド2 / リロール4 / タロット1枚',
        diceSpec: [
            { sides: 8, special: 'vanguard' },
            { sides: 6, special: 'crimson' },
            { sides: 100, special: 'serene' },
            { sides: 12, special: 'iron' },
            { sides: 8, special: 'rearguard' }
        ],
        passiveSpec: [null, 'ember', null, null, null],
        tarotSpec: ['sun'],
        startingNea: 5,
        handDelta: -1,
        rerollDelta: -1,
        buffText: '緋ダイスに余熱刻印＋タロット「太陽」所持'
    }
];

// 難易度（レベル）定義
// 前のレベルをクリア（Ante 8 Boss撃破）すると次のレベルが選べるようになる。
// レベルが上がるほど目標スコアが高くなり、報酬Neaも増える。
const GAME_LEVELS = [
    {
        id: 'level1',
        level: 1,
        name: 'レベル1',
        icon: '🌱',
        desc: '基準難易度。まずはここから。',
        targetMult: 1.0,
        rewardMult: 1.0,
        unlockClears: 0
    },
    {
        id: 'level2',
        level: 2,
        name: 'レベル2',
        icon: '⚔️',
        desc: '目標スコアが少し高くなり、報酬も少し増える。',
        targetMult: 1.35,
        rewardMult: 1.25,
        unlockClears: 1
    },
    {
        id: 'level3',
        level: 3,
        name: 'レベル3',
        icon: '🔥',
        desc: '中盤の歯ごたえ。報酬もまずまず。',
        targetMult: 1.8,
        rewardMult: 1.5,
        unlockClears: 2
    },
    {
        id: 'level4',
        level: 4,
        name: 'レベル4',
        icon: '💀',
        desc: '本気のビルド勝負。目標スコアが高く、報酬も高い。',
        targetMult: 2.4,
        rewardMult: 1.85,
        unlockClears: 3
    },
    {
        id: 'level5',
        level: 5,
        name: 'レベル5',
        icon: '👑',
        desc: '最終レベル。最も厳しい目標の代わりに、最も大きな報酬が得られる。',
        targetMult: 3.2,
        rewardMult: 2.3,
        unlockClears: 4
    }
];

// 全21役マスターデータ（強い順：通常役 1 〜 20 ＋ 最下位の隠し役シックスセブン）
// 数値は5個・6面基準の確率から調整（例: 5個揃いは 6/7776≒1/1296、6連番は 0.0093%）。
// 「メニー○○ダイス」は同数字N組のまとまりとして扱い、単体の○○ダイス（ちょうどK個）とは別役。
// シックスダイス系（ダブル／トリプル含む）は廃止。6個以上が2組以上なら「メニーメニーダイス」。
const HAND_TYPES = [
    {
        rank: 1,
        id: 'many_many_of_a_kind',
        name: 'メニーメニーダイス',
        conditionText: '同じ数字6個以上が2組以上（6個揃い×2組以上）',
        baseScore: 300,
        baseMult: 12,
        sizeBonusPerUnit: 80,
        sizeMin: 2,
        sizeUnitLabel: '組',
        sizeRuleText: '2組目以降 +80 /組',
        levelScoreInc: 80,
        levelMultInc: 3
    },
    {
        rank: 2,
        id: 'grand_straight',
        name: 'グランドストレート',
        conditionText: '8個（N=8）以上の連続数字',
        baseScore: 220,
        baseMult: 10,
        sizeBonusPerUnit: 40,
        sizeMin: 8,
        sizeUnitLabel: '個',
        sizeRuleText: '8個目以降 +40 /個',
        levelScoreInc: 60,
        levelMultInc: 3
    },
    {
        rank: 3,
        id: 'many_of_a_kind',
        name: 'メニーダイス',
        conditionText: '同じ数字 6個以上が1組だけ（2組以上ならメニーメニーダイス）',
        baseScore: 160,
        baseMult: 9,
        sizeBonusPerUnit: 50,
        sizeMin: 6,
        sizeUnitLabel: '個',
        sizeRuleText: '6個目以降 +50 /個',
        levelScoreInc: 45,
        levelMultInc: 3
    },
    {
        rank: 5,
        id: 'five_of_a_kind',
        name: 'ファイブダイス',
        conditionText: '同じ数字ちょうど5個（メニーファイブダイスとは別）',
        baseScore: 110,
        baseMult: 8,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 35,
        levelMultInc: 2
    },
    {
        rank: 7,
        id: 'many_three_of_a_kind',
        name: 'メニースリーダイス',
        conditionText: '3個揃い 2組（N=2）以上（単体のスリーダイスとは別）',
        baseScore: 85,
        baseMult: 5,
        sizeBonusPerUnit: 30,
        sizeMin: 2,
        sizeUnitLabel: '組',
        sizeRuleText: '2組目以降 +30 /組',
        levelScoreInc: 30,
        levelMultInc: 2
    },
    {
        rank: 8,
        id: 'long_straight',
        name: 'ロングストレート',
        conditionText: '6個（N=6）以上の連続数字',
        baseScore: 120,
        baseMult: 7,
        sizeBonusPerUnit: 25,
        sizeMin: 6,
        sizeUnitLabel: '個',
        sizeRuleText: '6個目以降 +25 /個',
        levelScoreInc: 35,
        levelMultInc: 2
    },
    {
        rank: 4,
        id: 'many_five_of_a_kind',
        name: 'メニーファイブダイス',
        conditionText: '5個揃い 2組（N=2）以上（単体のファイブダイスとは別）',
        baseScore: 200,
        baseMult: 9,
        sizeBonusPerUnit: 50,
        sizeMin: 2,
        sizeUnitLabel: '組',
        sizeRuleText: '2組目以降 +50 /組',
        levelScoreInc: 60,
        levelMultInc: 3
    },
    {
        rank: 9,
        id: 'royal_twins',
        name: 'ロイヤルツインズ',
        conditionText: '12面以上のダイスで最大面が2個以上揃う（12同士・20同士・100同士）',
        baseScore: 85,
        baseMult: 6,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 30,
        levelMultInc: 2
    },
    {
        rank: 6,
        id: 'many_four_of_a_kind',
        name: 'メニーフォーダイス',
        conditionText: '4個揃い 2組（N=2）以上（単体のフォーダイスとは別）',
        baseScore: 160,
        baseMult: 8,
        sizeBonusPerUnit: 40,
        sizeMin: 2,
        sizeUnitLabel: '組',
        sizeRuleText: '2組目以降 +40 /組',
        levelScoreInc: 50,
        levelMultInc: 3
    },
    {
        rank: 7,
        id: 'four_of_a_kind',
        name: 'フォーダイス',
        conditionText: '同じ数字ちょうど4個（メニーフォーダイスとは別）',
        baseScore: 75,
        baseMult: 6,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 25,
        levelMultInc: 2
    },
    {
        rank: 8,
        id: 'full_house',
        name: 'フルハウス',
        conditionText: '3個揃い ＋ 2個揃い（3+2 の組み合わせ）',
        baseScore: 55,
        baseMult: 4,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 25,
        levelMultInc: 2
    },
    {
        rank: 9,
        id: 'many_pair',
        name: 'メニーペア',
        conditionText: '2個揃い 3組（N=3）以上（単体のワンペア／ツーペアとは別）',
        baseScore: 50,
        baseMult: 3,
        sizeBonusPerUnit: 15,
        sizeMin: 3,
        sizeUnitLabel: '組',
        sizeRuleText: '3組目以降 +15 /組',
        levelScoreInc: 20,
        levelMultInc: 1
    },
    {
        rank: 10,
        id: 'straight',
        name: 'ストレート',
        conditionText: '5連続の数字（1-2-3-4-5 / 2-3-4-5-6）',
        baseScore: 45,
        baseMult: 4,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 25,
        levelMultInc: 2
    },
    {
        rank: 11,
        id: 'all_odd',
        name: 'オールオッド',
        conditionText: 'ダイス5個以上が全て奇数',
        baseScore: 50,
        baseMult: 4,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 20,
        levelMultInc: 2
    },
    {
        rank: 12,
        id: 'all_even',
        name: 'オールイーブン',
        conditionText: 'ダイス5個以上が全て偶数',
        baseScore: 50,
        baseMult: 4,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 20,
        levelMultInc: 2
    },
    {
        rank: 13,
        id: 'three_of_a_kind',
        name: 'スリーダイス',
        conditionText: '同じ数字ちょうど3個（メニースリーダイスとは別）',
        baseScore: 35,
        baseMult: 3,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 20,
        levelMultInc: 1
    },
    {
        rank: 14,
        id: 'two_pair',
        name: 'ツーペア',
        conditionText: '2個揃い × 2組（ちょうど2組）',
        baseScore: 25,
        baseMult: 2,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 15,
        levelMultInc: 1
    },
    {
        rank: 15,
        id: 'one_pair',
        name: 'ワンペア',
        conditionText: '2個揃い × 1組（ちょうど1組）',
        baseScore: 15,
        baseMult: 2,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 12,
        levelMultInc: 1
    },
    {
        rank: 16,
        id: 'high_roll',
        name: 'ハイロール',
        conditionText: '役なしで10以上の出目がある（最大出目1個のみ加算）',
        baseScore: 25,
        baseMult: 2,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 12,
        levelMultInc: 1
    },
    {
        rank: 17,
        id: 'high_card',
        name: 'ハイダイス',
        conditionText: '役なし（最大出目1個のみ加算）',
        baseScore: 10,
        baseMult: 1,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 8,
        levelMultInc: 1
    },
    {
        rank: 67,
        id: 'six_seven',
        name: 'シックスセブン',
        conditionText: '6と7がちょうど1個ずつ（2個以上ある場合は不可。ほかの役が無いときだけ成立）',
        baseScore: 67,
        baseMult: 67,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        hidden: true,
        levelScoreInc: 67,
        levelMultInc: 67
    }
];

// アンティ1〜8 目標スコアテーブル [Small, Big, Boss]
const ANTE_TARGETS = {
    1: [100, 150, 250],
    2: [400, 600, 1000],
    3: [1500, 2500, 4500],
    4: [8000, 15000, 30000],
    5: [60000, 120000, 250000],
    6: [450000, 900000, 1800000],
    7: [3000000, 6000000, 12000000],
    8: [18000000, 36000000, 75000000]
};

// ボスブラインド特殊妨害ルール一覧
const BOSS_BLINDS = [
    {
        id: 'the_manacle',
        name: 'THE MANACLE (手枷)',
        desc: 'このブラインドではリロール回数が 3回 に減少する',
        rerollDelta: -2
    },
    {
        id: 'the_flint',
        name: 'THE FLINT (火打ち石)',
        desc: '役の基礎スコアと基礎倍率が半減（切り上げ）される',
        halveBase: true
    },
    {
        id: 'the_water',
        name: 'THE WATER (干潮)',
        desc: 'このブラインドの最大ハンド数が 2回 に減少する',
        handDelta: -1
    },
    {
        id: 'the_eye',
        name: 'THE EYE (監視の目)',
        desc: '同じブラインド内で2回目以降に確定した役は倍率が半減（×0.5）',
        noRepeatHand: true
    },
    {
        id: 'the_odd_curse',
        name: 'THE ODD CURSE (奇数の呪い)',
        desc: '奇数の出目がデバフされ、出目スコア加算が 0 になる',
        debuffParity: 'odd'
    },
    {
        id: 'the_even_curse',
        name: 'THE EVEN CURSE (偶数の呪い)',
        desc: '偶数の出目がデバフされ、出目スコア加算が 0 になる',
        debuffParity: 'even'
    },
    {
        id: 'the_tax',
        name: 'THE TAX (徴税官)',
        desc: 'ハンドを確定（CASH IN）するたびに所持 Nea を 1 失う',
        taxPerHand: 1
    },
    {
        id: 'the_wall',
        name: 'THE WALL (巨壁)',
        desc: '特殊妨害なし。ただし目標スコアが 1.5倍 になる',
        targetMult: 1.5
    },
    {
        id: 'crimson_heart',
        name: 'CRIMSON HEART (真紅の心臓)',
        desc: '【最終ボス】目標スコア 1.25倍 ＆ 毎ハンド開始時にランダムな1個のダイスが固定（デバフ）',
        targetMult: 1.25,
        lockRandomDie: true,
        finalOnly: true
    },
    {
        id: 'the_flank',
        name: 'THE FLANK (側面)',
        desc: '両端のダイスがデバフされる。端に置くダイスを選ぼう',
        debuffEdges: true
    }
];

// ダイス面強化定義
const FACE_ENHANCEMENTS = {
    bonus: {
        id: 'bonus',
        name: 'Bonus面',
        badge: '+15',
        desc: 'この面でスコア加算時、さらに +15 スコア'
    },
    mult: {
        id: 'mult',
        name: 'Mult面',
        badge: '+4×',
        desc: 'この面でスコア加算時、倍率 +4'
    },
    gold: {
        id: 'gold',
        name: 'Gold面',
        badge: '+2N',
        desc: 'この面が有効ダイスとして確定すると +2 Nea'
    },
    glass: {
        id: 'glass',
        name: 'Glass面',
        badge: '×1.5',
        desc: 'この面が有効ダイスとして確定すると倍率 ×1.5'
    }
};

// 多面ダイス定義（正多面体ダイス）
// 出目はそのままスコアに加算される（100面ダイスの100は100として加算）。
// 小さい面数=揃えやすい、大きい面数=高出目・高連番といった自然な役割分担になる。
const DIE_TYPES = {
    d4: {
        id: 'd4', name: '4面ダイス', sides: 4, icon: '🔺', cost: 4,
        desc: '出目1〜4。同じ数字を揃えやすい'
    },
    d8: {
        id: 'd8', name: '8面ダイス', sides: 8, icon: '🔷', cost: 5,
        desc: '出目1〜8。揃いやすさと高出目のバランス型'
    },
    d10: {
        id: 'd10', name: '10面ダイス', sides: 10, icon: '🔶', cost: 6,
        desc: '出目1〜10。10が出ればハイロールが成立する'
    },
    d12: {
        id: 'd12', name: '12面ダイス', sides: 12, icon: '⬟', cost: 7,
        desc: '出目1〜12。最大面12同士でロイヤルツインズ成立'
    },
    d20: {
        id: 'd20', name: '20面ダイス', sides: 20, icon: '⬢', cost: 9,
        desc: '出目1〜20。長いストレートや、高出目狙いに向く'
    },
    d100: {
        id: 'd100', name: '100面ダイス', sides: 100, icon: '💯', cost: 12,
        desc: '出目1〜100。目揃いは困難だが、出ればそのまま大きなスコアになる'
    }
};

// 特殊効果ダイス定義（ダイス自体に固有の効果を持つ）
// いずれも「有効ダイスとして確定したとき」1ハンド1回だけ発動する控えめな効果。
const SPECIAL_DICE = {
    crimson: {
        id: 'crimson', name: '緋のダイス', sides: 6, icon: '🔥', cost: 8, short: '+3×',
        desc: '特殊: 有効ダイスのとき倍率 +3'
    },
    golden: {
        id: 'golden', name: '金のダイス', sides: 6, icon: '🪙', cost: 7, short: '+1N',
        desc: '特殊: 有効ダイスのとき +1 Nea'
    },
    glassdie: {
        id: 'glassdie', name: '硝子のダイス', sides: 8, icon: '🔮', cost: 9, short: '×1.35',
        desc: '特殊: 有効ダイスのとき倍率 ×1.35'
    },
    iron: {
        id: 'iron', name: '鉄のダイス', sides: 12, icon: '⛓️', cost: 6, short: 'デバフ無効',
        desc: '特殊: ボスのデバフを一切受けない'
    },
    abyss: {
        id: 'abyss', name: '深淵ダイス', sides: 20, icon: '🌑', cost: 8, short: '10以上で+5×',
        desc: '特殊: 出目10以上で有効なとき倍率 +5'
    },
    jackpot: {
        id: 'jackpot', name: '一攫ダイス', sides: 100, icon: '🎰', cost: 11, short: '100で大当たり',
        desc: '特殊: 出目100で有効なとき スコア +60 / 倍率 +6'
    },
    serene: {
        id: 'serene', name: '静寂ダイス', sides: 100, icon: '🌙', cost: 8, short: '最多目コピー',
        desc: '特殊: ロール時に場で一番多い目になる（面に縛られず何の数でもよい。ホールド時は固定）'
    },
    sentinelL: {
        id: 'sentinelL', name: '左衛門ダイス', sides: 6, icon: '🛡️', cost: 7, short: '左隣+2×',
        desc: '特殊: 左隣のダイスが有効なとき倍率 +2'
    },
    sentinelR: {
        id: 'sentinelR', name: '右衛門ダイス', sides: 6, icon: '🛡️', cost: 7, short: '右隣+2×',
        desc: '特殊: 右隣のダイスが有効なとき倍率 +2'
    },
    vanguard: {
        id: 'vanguard', name: '先陣ダイス', sides: 8, icon: '🚩', cost: 6, short: '左端で+3×',
        desc: '特殊: 左端にあるとき倍率 +3'
    },
    rearguard: {
        id: 'rearguard', name: '殿軍ダイス', sides: 8, icon: '🏴', cost: 6, short: '右端で+3×',
        desc: '特殊: 右端にあるとき倍率 +3'
    },
    pendulum: {
        id: 'pendulum', name: '振子のダイス', sides: 8, icon: '⏳', cost: 11, short: '効果再発動',
        desc: '特殊: 有効ダイスのとき、このダイスのスコア・強化・刻印をもう1回再発動する'
    }
};

// ダイス刻印パッシブ定義（ダイスそのものに付与するパッシブ。レリックとは別枠）
// 1つのダイスに1つまで付与可能。有効ダイスとして確定したときに発動する。
// 「刻印」はダイス自体に刻まれるため、ダイス単位で表示・管理される。
const DIE_PASSIVES = {
    ember: {
        id: 'ember', name: '余熱の刻印', icon: '🔥', cost: 5, short: '+2×',
        desc: 'パッシブ: 有効ダイスのとき倍率 +2'
    },
    gilded: {
        id: 'gilded', name: '鍍金の刻印', icon: '🪙', cost: 4, short: '+1N',
        desc: 'パッシブ: 有効ダイスのとき +1 Nea'
    },
    prism: {
        id: 'prism', name: 'プリズムの刻印', icon: '💠', cost: 6, short: '×1.3',
        desc: 'パッシブ: 有効ダイスのとき倍率 ×1.3'
    },
    bulwark: {
        id: 'bulwark', name: '不壊の刻印', icon: '🛡️', cost: 5, short: 'デバフ無効',
        desc: 'パッシブ: ボスのデバフを一切受けない（鉄のダイスと同等だが刻印として付与可能）'
    },
    grave: {
        id: 'grave', name: '重力の刻印', icon: '🌑', cost: 6, short: '最大面で+4×',
        desc: 'パッシブ: 最大面で有効なとき倍率 +4'
    },
    greedy: {
        id: 'greedy', name: '貪欲の刻印', icon: '🍯', cost: 6, short: '10以上で+1N',
        desc: 'パッシブ: 出目10以上で有効なとき +1 Nea'
    },
    echo: {
        id: 'echo', name: '残響の刻印', icon: '🌊', cost: 7, short: '有効で+10',
        desc: 'パッシブ: 有効ダイスのときスコア +10'
    },
    neighborBoost: {
        id: 'neighborBoost', name: '隣接の刻印', icon: '🔗', cost: 6, short: '両隣+1×',
        desc: 'パッシブ: 両隣のダイスが有効なとき倍率 +1（最大+2）'
    },
    flankGuard: {
        id: 'flankGuard', name: '側面の刻印', icon: '🧱', cost: 5, short: '端でデバフ無効',
        desc: 'パッシブ: 両端にある間はボスのデバフを受けない'
    },
    echoStep: {
        id: 'echoStep', name: '反響歩の刻印', icon: '👣', cost: 6, short: '左隣コピー',
        desc: 'パッシブ: ロール時（未ホールド）に左隣の目へ寄る。左端の場合はそのまま'
    },
    gapBonus: {
        id: 'gapBonus', name: '間隙の刻印', icon: '⚡', cost: 6, short: '孤立で+2×',
        desc: 'パッシブ: 両隣がどちらも有効でないとき倍率 +2'
    },
    resonance: {
        id: 'resonance', name: '共鳴の刻印', icon: '💫', cost: 9, short: '隣が最大面で再発動',
        desc: 'パッシブ: 左右どちらかの隣が最大面の有効ダイスなら、このダイスをもう1回再発動する'
    }
};

// レリック一覧（BalatroのJoker相当）
// effectType:
//  'add_score' (基礎に加算), 'add_mult' (倍率に加算), 'mul_mult' (倍率に乗算), 'utility' (経済・回数等)
const RELICS = [
    // --- Common ---
    {
        id: 'loaded_lead',
        name: '鉛の芯',
        icon: '🪨',
        rarity: 'common',
        cost: 4,
        desc: '有効ダイス 1個につき スコア +10',
        effectType: 'add_score'
    },
    {
        id: 'golden_pip',
        name: '黄金の目',
        icon: '🟡',
        rarity: 'common',
        cost: 5,
        desc: '有効ダイスが最大面（6面なら6、20面なら20 等）であるごとに スコア +25',
        effectType: 'add_score'
    },
    {
        id: 'low_roller',
        name: 'ロー・ローラー',
        icon: '🌱',
        rarity: 'common',
        cost: 4,
        desc: '有効ダイスに「1」か「2」が含まれるごとに スコア +20',
        effectType: 'add_score'
    },
    {
        id: 'hoarder_stone',
        name: '蓄財の石',
        icon: '🪙',
        rarity: 'common',
        cost: 5,
        desc: '所持している 1 Nea ごとに スコア +5',
        effectType: 'add_score'
    },
    {
        id: 'jester_die',
        name: '道化のサイコロ',
        icon: '🃏',
        rarity: 'common',
        cost: 4,
        desc: '常に 倍率 +4',
        effectType: 'add_mult'
    },
    {
        id: 'pair_lover',
        name: 'ペア好きの指輪',
        icon: '💍',
        rarity: 'common',
        cost: 4,
        desc: 'ペア系またはフルハウス成立時、倍率 +8',
        effectType: 'add_mult'
    },
    {
        id: 'straight_arrow',
        name: '直線の矢',
        icon: '🏹',
        rarity: 'common',
        cost: 5,
        desc: 'ストレート／ロングストレート成立時、倍率 +16',
        effectType: 'add_mult'
    },
    {
        id: 'odd_spirit',
        name: '奇数の精霊',
        icon: '🔷',
        rarity: 'common',
        cost: 5,
        desc: '有効ダイスの奇数（1・3・5）1個につき 倍率 +3',
        effectType: 'add_mult'
    },
    {
        id: 'even_spirit',
        name: '偶数の精霊',
        icon: '🔶',
        rarity: 'common',
        cost: 5,
        desc: '有効ダイスの偶数（2・4・6）1個につき 倍率 +3',
        effectType: 'add_mult'
    },
    {
        id: 'merchant_charm',
        name: '商人の護符',
        icon: '🏷️',
        rarity: 'common',
        cost: 5,
        desc: 'ショップのアイテム価格がすべて 25% OFF（最低1 Nea）',
        effectType: 'utility'
    },

    // --- Uncommon ---
    {
        id: 'many_enthusiast',
        name: 'メニー愛好家',
        icon: '🎲',
        rarity: 'uncommon',
        cost: 6,
        desc: 'メニー系（4種のサイズ補正付き役）成立時、スコア +150',
        effectType: 'add_score'
    },
    {
        id: 'roll_memory',
        name: '回転の記憶',
        icon: '🌀',
        rarity: 'uncommon',
        cost: 6,
        desc: 'リロールするたびに、このレリックの加算スコアが +6 成長する',
        effectType: 'add_score',
        initialState: { bonusScore: 0 }
    },
    {
        id: 'high_gambler',
        name: '背水のギャンブラー',
        icon: '🔥',
        rarity: 'uncommon',
        cost: 6,
        desc: '残りリロールが 0回 のとき、倍率 +22',
        effectType: 'add_mult'
    },
    {
        id: 'growing_greed',
        name: '強欲の器',
        icon: '🏆',
        rarity: 'uncommon',
        cost: 7,
        desc: 'ブラインドクリア時、超過ボーナスNeaを獲得するたびに 倍率 +4 成長',
        effectType: 'add_mult',
        initialState: { bonusMult: 0 }
    },
    {
        id: 'supernova_die',
        name: '超新星のダイス',
        icon: '🌟',
        rarity: 'uncommon',
        cost: 6,
        desc: 'このランでその役をプレイした累計回数 × 2 を倍率に加算',
        effectType: 'add_mult'
    },
    {
        id: 'obsidian_cube',
        name: '黒曜石のキューブ',
        icon: '⬛',
        rarity: 'uncommon',
        cost: 7,
        desc: '常に 倍率 ×1.75',
        effectType: 'mul_mult'
    },
    {
        id: 'final_act',
        name: 'ラストダンス',
        icon: '🎭',
        rarity: 'uncommon',
        cost: 7,
        desc: '残りハンドが 1 のとき、倍率 ×3.0',
        effectType: 'mul_mult'
    },
    {
        id: 'sleight_of_hand',
        name: '早業の手袋',
        icon: '🧤',
        rarity: 'uncommon',
        cost: 6,
        desc: '毎ブラインドの最大リロール回数 +2',
        effectType: 'utility'
    },
    {
        id: 'midas_cup',
        name: 'ミダスの杯',
        icon: '🍷',
        rarity: 'uncommon',
        cost: 6,
        desc: 'ハンド確定時、有効ダイスに含まれる「最大面」1個につき +1 Nea',
        effectType: 'utility'
    },

    // --- Rare ---
    {
        id: 'crimson_crown',
        name: '深紅の王冠',
        icon: '👑',
        rarity: 'rare',
        cost: 8,
        desc: '3個以上の揃い役（スリー/フルハウス/フォー/ファイブ/メニー系）で 倍率 ×2.5',
        effectType: 'mul_mult'
    },
    {
        id: 'twinned_mirror',
        name: '双子の鏡',
        icon: '🪞',
        rarity: 'rare',
        cost: 8,
        desc: '有効ダイスが 5個以上 のとき、倍率 ×2.2',
        effectType: 'mul_mult'
    },
    {
        id: 'lucky_prism',
        name: 'プリズムの結晶',
        icon: '💎',
        rarity: 'rare',
        cost: 9,
        desc: '所持レリック 1個につき 倍率 ×1.35（乗算で重複）',
        effectType: 'mul_mult'
    },
    {
        id: 'chaos_catalyst',
        name: '混沌の触媒',
        icon: '⚗️',
        rarity: 'rare',
        cost: 9,
        desc: 'ダイスの増減・面改造を行うたび 倍率 ×0.35 成長（初期 ×1.0）',
        effectType: 'mul_mult',
        initialState: { mulBonus: 1.0 }
    },
    {
        id: 'golden_ratio',
        name: '黄金比の羅針盤',
        icon: '🧭',
        rarity: 'rare',
        cost: 9,
        desc: '所持 10 Nea ごとに 倍率 ×0.5 増加（最低 ×1.0）',
        effectType: 'mul_mult'
    },
    {
        id: 'extra_hand_glove',
        name: '時の砂時計',
        icon: '⏳',
        rarity: 'rare',
        cost: 8,
        desc: '毎ブラインドの最大ハンド数 +1（合計 4ハンド）',
        effectType: 'utility'
    },

    {
        id: 'left_crest',
        name: '左翼の紋章',
        icon: '⬅️',
        rarity: 'uncommon',
        cost: 6,
        desc: 'このレリックより左にいるレリック 1個につき 倍率 ×1.12',
        effectType: 'mul_mult'
    },
    {
        id: 'right_crest',
        name: '右翼の紋章',
        icon: '➡️',
        rarity: 'uncommon',
        cost: 6,
        desc: 'このレリックより右にいるレリック 1個につき 倍率 ×1.12',
        effectType: 'mul_mult'
    },
    {
        id: 'center_throne',
        name: '中央の玉座',
        icon: '👑',
        rarity: 'rare',
        cost: 8,
        desc: '両端でもない位置にあるとき 倍率 ×1.6（レリックの並び替えで中央に置こう）',
        effectType: 'mul_mult'
    },
    {
        id: 'edge_warden',
        name: '端方見張り',
        icon: '🧭',
        rarity: 'rare',
        cost: 8,
        desc: '左端か右端にあるとき 倍率 ×1.6',
        effectType: 'mul_mult'
    },
    {
        id: 'pair_bond',
        name: '相棒工房',
        icon: '🔗',
        rarity: 'uncommon',
        cost: 6,
        desc: '隣り合うレリックの組 1組につき スコア +20',
        effectType: 'add_score'
    },

    // --- Legendary ---
    {
        id: 'aranea_fang',
        name: '恐竜の牙',
        icon: '🦖',
        rarity: 'legendary',
        cost: 12,
        desc: '【伝説】有効ダイス 1個ごとに 倍率 ×1.28（5個で ×3.43、6個で ×4.40！）',
        effectType: 'mul_mult'
    },
    {
        id: 'aranea_cute',
        name: 'アラネアの天秤',
        icon: '🕷',
        rarity: 'legendary',
        cost: 28,
        desc: '【アラネアの七つ道具】ハンドスコア計算時、スコアと倍率を平均化する',
        effectType: 'utility'
    },
    {
        id: 'greed_engine',
        name: '強欲機関',
        icon: '⚙️',
        rarity: 'legendary',
        cost: 14,
        desc: '【伝説】有効ダイス出目の合計 10 につき倍率 +4',
        effectType: 'add_mult'
    },
    {
        id: 'time_engine',
        name: '時の機関',
        icon: '⏱️',
        rarity: 'legendary',
        cost: 13,
        desc: '【伝説】常に倍率 ×1.9／リロール残りが多いほど追加で ×1.15',
        effectType: 'mul_mult'
    },
    {
        id: 'midas_engine',
        name: '黄金機関',
        icon: '🏭',
        rarity: 'legendary',
        cost: 12,
        desc: '【伝説】ハンド確定時、有効ダイス1個につき +1 Nea。所持Neaが多いほど倍率も上がる',
        effectType: 'utility'
    },
    {
        id: 'mirror_engine',
        name: '鏡の機関',
        icon: '🪞',
        rarity: 'legendary',
        cost: 13,
        desc: '【伝説】有効ダイスが両隣とそろっているダイス1個につき倍率 +6',
        effectType: 'add_mult'
    },
    {
        id: 'eternal_pocket_watch',
        name: '永遠の懐中時計',
        icon: '🕰️',
        rarity: 'legendary',
        cost: 15,
        desc: '【伝説】左右の端のダイスが有効なとき、そのダイスを出目と同じ回数（出目-1回追加）発動させる',
        effectType: 'utility'
    },
    {
        id: 'aranea_resonance',
        name: 'アラネアの共鳴',
        icon: '🕸️',
        rarity: 'legendary',
        cost: 16,
        desc: '【伝説】すべての有効ダイスの発動回数を +1回 する',
        effectType: 'utility'
    }
];

// RELICS & TAROTS 棚の設定
// 棚の各枠は 50% でレリック／タロット単品のどちらかになる。
const RELIC_TAROT_SHELF_CONFIG = {
    slots: 4,
    relicChance: 0.5
};

// レリックの出現確率（通常枠用）
// legendary は通常枠からは出さず、低確率の専用枠から出す。
const RELIC_RARITY_WEIGHTS = {
    common: 60,
    uncommon: 30,
    rare: 10,
    legendary: 0
};

// 低確率で出る強力レリック枠の設定
const LEGENDARY_RELIC_CONFIG = {
    chance: 0.18,
    costMultiplier: 1.0
};

// タロットカード定義（消耗品。好きなタイミングで使えて強力な効果を持つ）
// targetType:
//  'none'          : 対象選択なし
//  'die'           : 任意のダイス1個
//  'die_face'      : 任意のダイスの1面
//  'die_face_enh'  : 任意のダイスの1面に強化を付与
//  'all_dice'      : 全ダイス
//  'all_faces_d6'  : 全ての面を6に（ただし効果は限定的）
const TAROT_CARDS = {
    sun: {
        id: 'sun', name: '太陽', icon: '☀️', cost: 6, sellBack: 2,
        desc: '全ダイスの出目を最大面にする（ホールド中も含む）',
        targetType: 'all_dice_max'
    },
    moon: {
        id: 'moon', name: '月', icon: '🌙', cost: 5, sellBack: 2,
        desc: '任意のダイス1個の全ての面を「6」に書き換える',
        targetType: 'die_all_six'
    },
    tower: {
        id: 'tower', name: '塔', icon: '🏰', cost: 7, sellBack: 3,
        desc: '任意の1面を消滅させる（その面は出なくなる）',
        targetType: 'die_face_remove'
    },
    star: {
        id: 'star', name: '星', icon: '⭐', cost: 6, sellBack: 2,
        desc: '任意の1面に Glass 強化（倍率 ×1.5）を付与',
        targetType: 'die_face_enh_glass'
    },
    world: {
        id: 'world', name: '世界', icon: '🌍', cost: 8, sellBack: 3,
        desc: '任意の1面に Gold 強化（確定時 +2 Nea）を付与',
        targetType: 'die_face_enh_gold'
    },
    magician: {
        id: 'magician', name: '魔術師', icon: '🪄', cost: 6, sellBack: 2,
        desc: '任意の1面に Mult 強化（倍率 +4）を付与',
        targetType: 'die_face_enh_mult'
    },
    priestess: {
        id: 'priestess', name: '女教皇', icon: '📿', cost: 5, sellBack: 2,
        desc: '任意の1面に Bonus 強化（スコア +15）を付与',
        targetType: 'die_face_enh_bonus'
    },
    emperor: {
        id: 'emperor', name: '皇帝', icon: '👑', cost: 7, sellBack: 3,
        desc: '全てのダイスの全ての面にBonus強化（スコア+15）を付与',
        targetType: 'all_enh_bonus'
    },
    hermit: {
        id: 'hermit', name: '隠者', icon: '🕯️', cost: 5, sellBack: 2,
        desc: '任意のダイス1個の全ての面を最大面にする',
        targetType: 'die_all_max'
    },
    fortune: {
        id: 'fortune', name: '運命の輪', icon: '🎡', cost: 6, sellBack: 2,
        desc: 'いまのハンドの出目を全てランダムに振り直す（ホールド解除）',
        targetType: 'reroll_all'
    },
    justice: {
        id: 'justice', name: '正義', icon: '⚖️', cost: 5, sellBack: 2,
        desc: '所持Neaを半分（切り上げを損する）にし、このハンドの倍率 +10 を得る',
        targetType: 'nea_trade'
    },
    judgement: {
        id: 'judgement', name: '審判', icon: '📯', cost: 8, sellBack: 3,
        desc: '残りハンドが1つ増える（最大ハンド数も+1）',
        targetType: 'extra_hand'
    },
    devil: {
        id: 'devil', name: '悪魔', icon: '😈', cost: 7, sellBack: 3,
        desc: '任意のダイス1個を削除し、代わりに +8 Nea を得る',
        targetType: 'die_remove'
    },
    fool: {
        id: 'fool', name: '愚者', icon: '🃏', cost: 4, sellBack: 1,
        desc: 'リロール回数を3回復する',
        targetType: 'reroll_restore'
    }
};

const TAROT_PACK_CONFIG = {
    cost: 8,
    sellBackNea: 3,
    choices: 3
};

// レリックパック設定
// 3個の候補から1個選んで所持レリックに追加する。選ばずNea化も可能。
const RELIC_PACK_CONFIG = {
    cost: 8,
    sellBackNea: 3,
    choices: 3,
    allowLegendaryChance: 0.12
};

// シルバーパック（超上位互換パック）設定
// 候補は「裏元の名前」形式で表示する。効果そのものは変えず、
// 数値を大きく上げたり、加算を乗算に変えたりする。
// - 裏レリック: 通常レリックの効果を数倍〜乗算に強化
// - 裏タロット: 通常タロットの効果範囲・数値を大きくしたもの
// - 裏秘伝書: 1役を通常秘伝書（+1レベル）の数倍大きく強化
const SILVER_PACK_CONFIG = {
    cost: 30,
    sellBackNea: 12,
    choices: 3,
    minAnte: 3,
    spawnChance: 0.10
};

const DICE_PACK_CONFIG = {
    cost: 9,
    sellBackNea: 4,
    choices: 3,
    passiveChance: 0.55,
    normalWeights: { d4: 18, d6: 24, d8: 20, d10: 14, d12: 12, d20: 9, d100: 3 },
    specialWeights: { crimson: 13, golden: 11, glassdie: 11, iron: 16, abyss: 11, jackpot: 5, serene: 10, sentinelL: 8, sentinelR: 8, vanguard: 9, rearguard: 9, pendulum: 8 },
    passiveWeights: { ember: 15, gilded: 13, prism: 13, bulwark: 15, grave: 13, greedy: 11, echo: 11, neighborBoost: 11, flankGuard: 14, echoStep: 12, gapBonus: 12, resonance: 10 }
};

// ショップで登場するダイス改造・役強化商品
const SHOP_UPGRADE_TEMPLATES = [
    {
        id: 'add_die',
        name: 'ダイス追加 (+1 Dice)',
        icon: '➕',
        typeLabel: 'DICE PACK',
        cost: 7,
        desc: '手持ちダイスを 1個 追加（メニー系・ロングSTが狙いやすくなる！）',
        actionType: 'add_die'
    },
    {
        id: 'dice_pack',
        name: 'ダイスパック',
        icon: '🎁',
        typeLabel: 'DICE PACK',
        cost: 9,
        desc: 'ランダムなダイス候補3個から1個を選んで追加。選ばずにNea化もできる',
        actionType: 'dice_pack'
    },
    {
        id: 'tarot_pack',
        name: 'タロットパック',
        icon: '🔮',
        typeLabel: 'TAROT PACK',
        cost: 8,
        desc: 'ランダムなタロット3枚から1枚を選んで所持。選ばずにNea化もできる',
        actionType: 'tarot_pack'
    },
    {
        id: 'relic_pack',
        name: 'レリックパック',
        icon: '🏺',
        typeLabel: 'RELIC PACK',
        cost: 8,
        desc: 'ランダムなレリック3個から1個を選んで所持。選ばずにNea化もできる',
        actionType: 'relic_pack'
    },
    {
        id: 'silver_pack',
        name: 'シルバーパック',
        icon: '🌚',
        typeLabel: 'SILVER PACK',
        cost: 30,
        desc: 'レリック・タロット・秘伝書の超上位互換3候補から1つを選ぶ。選ばずにNea化もできる',
        actionType: 'silver_pack'
    },
    {
        id: 'tarot_sun',
        name: 'タロット「太陽」',
        icon: '☀️',
        typeLabel: 'TAROT',
        cost: 6,
        desc: '消耗品。全ダイスの出目を最大面にする',
        actionType: 'tarot_single',
        tarotKind: 'sun'
    },
    {
        id: 'tarot_moon',
        name: 'タロット「月」',
        icon: '🌙',
        typeLabel: 'TAROT',
        cost: 5,
        desc: '消耗品。任意のダイス1個の全ての面を「6」に',
        actionType: 'tarot_single',
        tarotKind: 'moon'
    },
    {
        id: 'tarot_tower',
        name: 'タロット「塔」',
        icon: '🏰',
        typeLabel: 'TAROT',
        cost: 7,
        desc: '消耗品。任意の1面を消滅させる',
        actionType: 'tarot_single',
        tarotKind: 'tower'
    },
    {
        id: 'tarot_star',
        name: 'タロット「星」',
        icon: '⭐',
        typeLabel: 'TAROT',
        cost: 6,
        desc: '消耗品。任意の1面にGlass強化（倍率 ×1.5）を付与',
        actionType: 'tarot_single',
        tarotKind: 'star'
    },
    {
        id: 'tarot_world',
        name: 'タロット「世界」',
        icon: '🌍',
        typeLabel: 'TAROT',
        cost: 8,
        desc: '消耗品。任意の1面にGold強化（確定時 +2 Nea）を付与',
        actionType: 'tarot_single',
        tarotKind: 'world'
    },
    {
        id: 'tarot_magician',
        name: 'タロット「魔術師」',
        icon: '🪄',
        typeLabel: 'TAROT',
        cost: 6,
        desc: '消耗品。任意の1面にMult強化（倍率 +4）を付与',
        actionType: 'tarot_single',
        tarotKind: 'magician'
    },
    {
        id: 'tarot_priestess',
        name: 'タロット「女教皇」',
        icon: '📿',
        typeLabel: 'TAROT',
        cost: 5,
        desc: '消耗品。任意の1面にBonus強化（スコア +15）を付与',
        actionType: 'tarot_single',
        tarotKind: 'priestess'
    },
    {
        id: 'tarot_emperor',
        name: 'タロット「皇帝」',
        icon: '👑',
        typeLabel: 'TAROT',
        cost: 7,
        desc: '消耗品。全ダイスの全ての面にBonus強化を付与',
        actionType: 'tarot_single',
        tarotKind: 'emperor'
    },
    {
        id: 'tarot_hermit',
        name: 'タロット「隠者」',
        icon: '🕯️',
        typeLabel: 'TAROT',
        cost: 5,
        desc: '消耗品。任意のダイス1個の全ての面を最大面にする',
        actionType: 'tarot_single',
        tarotKind: 'hermit'
    },
    {
        id: 'tarot_fortune',
        name: 'タロット「運命の輪」',
        icon: '🎡',
        typeLabel: 'TAROT',
        cost: 6,
        desc: '消耗品。いまのハンドの出目を全て振り直す',
        actionType: 'tarot_single',
        tarotKind: 'fortune'
    },
    {
        id: 'tarot_justice',
        name: 'タロット「正義」',
        icon: '⚖️',
        typeLabel: 'TAROT',
        cost: 5,
        desc: '消耗品。所持Neaを半分にし、このハンドの倍率 +10',
        actionType: 'tarot_single',
        tarotKind: 'justice'
    },
    {
        id: 'tarot_judgement',
        name: 'タロット「審判」',
        icon: '📯',
        typeLabel: 'TAROT',
        cost: 8,
        desc: '消耗品。残りハンドと最大ハンドが1つ増える',
        actionType: 'tarot_single',
        tarotKind: 'judgement'
    },
    {
        id: 'tarot_devil',
        name: 'タロット「悪魔」',
        icon: '😈',
        typeLabel: 'TAROT',
        cost: 7,
        desc: '消耗品。任意のダイス1個を削除し +8 Nea',
        actionType: 'tarot_single',
        tarotKind: 'devil'
    },
    {
        id: 'tarot_fool',
        name: 'タロット「愚者」',
        icon: '🃏',
        typeLabel: 'TAROT',
        cost: 4,
        desc: '消耗品。リロール回数を3回復する',
        actionType: 'tarot_single',
        tarotKind: 'fool'
    },
    {
        id: 'remove_die',
        name: 'ダイス削減 (-1 Dice)',
        icon: '✂️',
        typeLabel: 'DICE TRIM',
        cost: 5,
        desc: '不要なダイスを 1個 削除して狙いの役を出しやすくする（最低3個）',
        actionType: 'remove_die'
    },
    {
        id: 'face_to_six',
        name: '王の刻印 (最大面に)',
        icon: '👑',
        typeLabel: 'FACE FORGE',
        cost: 4,
        desc: '任意のダイスの 1面 を選び、そのダイスの最大値に書き換える（6面なら6、12面なら12…）',
        actionType: 'forge_face',
        forgeMode: 'set_max'
    },
    {
        id: 'face_plus_one',
        name: '研磨石 (面を +1)',
        icon: '🔨',
        typeLabel: 'FACE FORGE',
        cost: 3,
        desc: '任意のダイスの 1面 を選び、出目を +1 する（そのダイスの最大面まで）',
        actionType: 'forge_face',
        forgeMode: 'plus_1'
    },
    {
        id: 'face_enh_bonus',
        name: '蒼の魔印 (Bonus面化)',
        icon: '💠',
        typeLabel: 'ENCHANT',
        cost: 4,
        desc: '任意の 1面 に「スコア +15」の魔印を刻む',
        actionType: 'forge_face',
        forgeMode: 'enh_bonus'
    },
    {
        id: 'face_enh_mult',
        name: '紅の魔印 (Mult面化)',
        icon: '♦️',
        typeLabel: 'ENCHANT',
        cost: 5,
        desc: '任意の 1面 に「倍率 +4」の魔印を刻む',
        actionType: 'forge_face',
        forgeMode: 'enh_mult'
    },
    {
        id: 'face_enh_gold',
        name: '黄金の魔印 (Gold面化)',
        icon: '🪙',
        typeLabel: 'ENCHANT',
        cost: 5,
        desc: '任意の 1面 に「確定時 +2 Nea」の魔印を刻む',
        actionType: 'forge_face',
        forgeMode: 'enh_gold'
    },
    {
        id: 'face_enh_glass',
        name: '硝子の魔印 (Glass面化)',
        icon: '🔮',
        typeLabel: 'ENCHANT',
        cost: 6,
        desc: '任意の 1面 に「倍率 ×1.5」の魔印を刻む',
        actionType: 'forge_face',
        forgeMode: 'enh_glass'
    },
    {
        id: 'add_d4',
        name: '4面ダイス追加',
        icon: '🔺',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 4,
        desc: '手持ちに4面ダイス（出目1〜4）を1個追加。揃えやすさ特化',
        actionType: 'add_poly_die',
        addKind: 'd4'
    },
    {
        id: 'add_d8',
        name: '8面ダイス追加',
        icon: '🔷',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 5,
        desc: '手持ちに8面ダイス（出目1〜8）を1個追加',
        actionType: 'add_poly_die',
        addKind: 'd8'
    },
    {
        id: 'add_d10',
        name: '10面ダイス追加',
        icon: '🔶',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 6,
        desc: '手持ちに10面ダイス（出目1〜10）を1個追加。ハイロール成立の起点に',
        actionType: 'add_poly_die',
        addKind: 'd10'
    },
    {
        id: 'add_d12',
        name: '12面ダイス追加',
        icon: '⬟',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 7,
        desc: '手持ちに12面ダイス（出目1〜12）を1個追加。2個でロイヤルツインズ狙い',
        actionType: 'add_poly_die',
        addKind: 'd12'
    },
    {
        id: 'add_d20',
        name: '20面ダイス追加',
        icon: '⬢',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 9,
        desc: '手持ちに20面ダイス（出目1〜20）を1個追加。グランドストレートの要',
        actionType: 'add_poly_die',
        addKind: 'd20'
    },
    {
        id: 'add_d100',
        name: '100面ダイス追加',
        icon: '💯',
        typeLabel: 'POLYHEDRAL DIE',
        cost: 12,
        desc: '手持ちに100面ダイス（出目1〜100）を1個追加。出目100で+100',
        actionType: 'add_poly_die',
        addKind: 'd100'
    },
    {
        id: 'add_crimson',
        name: '緋のダイス追加',
        icon: '🔥',
        typeLabel: 'SPECIAL DIE',
        cost: 8,
        desc: '手持ちに緋のダイス（6面）を1個追加。有効ダイスのとき倍率 +3',
        actionType: 'add_poly_die',
        addKind: 'crimson'
    },
    {
        id: 'add_golden',
        name: '金のダイス追加',
        icon: '🪙',
        typeLabel: 'SPECIAL DIE',
        cost: 7,
        desc: '手持ちに金のダイス（6面）を1個追加。有効ダイスのとき +1 Nea',
        actionType: 'add_poly_die',
        addKind: 'golden'
    },
    {
        id: 'add_glassdie',
        name: '硝子のダイス追加',
        icon: '🔮',
        typeLabel: 'SPECIAL DIE',
        cost: 9,
        desc: '手持ちに硝子のダイス（8面）を1個追加。有効ダイスのとき倍率 ×1.35',
        actionType: 'add_poly_die',
        addKind: 'glassdie'
    },
    {
        id: 'add_iron',
        name: '鉄のダイス追加',
        icon: '⛓️',
        typeLabel: 'SPECIAL DIE',
        cost: 6,
        desc: '手持ちに鉄のダイス（12面）を1個追加。ボスのデバフを一切受けない',
        actionType: 'add_poly_die',
        addKind: 'iron'
    },
    {
        id: 'add_abyss',
        name: '深淵ダイス追加',
        icon: '🌑',
        typeLabel: 'SPECIAL DIE',
        cost: 8,
        desc: '手持ちに深淵ダイス（20面）を1個追加。出目10以上で有効なとき倍率 +5',
        actionType: 'add_poly_die',
        addKind: 'abyss'
    },
    {
        id: 'add_jackpot',
        name: '一攫ダイス追加',
        icon: '🎰',
        typeLabel: 'SPECIAL DIE',
        cost: 11,
        desc: '手持ちに一攫ダイス（100面）を1個追加。出目100で有効なとき スコア+60 / 倍率+6',
        actionType: 'add_poly_die',
        addKind: 'jackpot'
    },
    {
        id: 'add_serene',
        name: '静寂ダイス追加',
        icon: '🌙',
        typeLabel: 'SPECIAL DIE',
        cost: 8,
        desc: '手持ちに静寂ダイス（100面）を1個追加。ロール時に場で一番多い目へ寄る（何の数でもよい）',
        actionType: 'add_poly_die',
        addKind: 'serene'
    },
    {
        id: 'add_sentinelL',
        name: '左衛門ダイス追加',
        icon: '🛡️',
        typeLabel: 'SPECIAL DIE',
        cost: 7,
        desc: '手持ちに左衛門ダイス（6面）を1個追加。左隣が有効なとき倍率 +2',
        actionType: 'add_poly_die',
        addKind: 'sentinelL'
    },
    {
        id: 'add_sentinelR',
        name: '右衛門ダイス追加',
        icon: '🛡️',
        typeLabel: 'SPECIAL DIE',
        cost: 7,
        desc: '手持ちに右衛門ダイス（6面）を1個追加。右隣が有効なとき倍率 +2',
        actionType: 'add_poly_die',
        addKind: 'sentinelR'
    },
    {
        id: 'add_vanguard',
        name: '先陣ダイス追加',
        icon: '🚩',
        typeLabel: 'SPECIAL DIE',
        cost: 6,
        desc: '手持ちに先陣ダイス（8面）を1個追加。左端にあるとき倍率 +3',
        actionType: 'add_poly_die',
        addKind: 'vanguard'
    },
    {
        id: 'add_rearguard',
        name: '殿軍ダイス追加',
        icon: '🏴',
        typeLabel: 'SPECIAL DIE',
        cost: 6,
        desc: '手持ちに殿軍ダイス（8面）を1個追加。右端にあるとき倍率 +3',
        actionType: 'add_poly_die',
        addKind: 'rearguard'
    },
    {
        id: 'add_pendulum',
        name: '振子のダイス追加',
        icon: '⏳',
        typeLabel: 'SPECIAL DIE',
        cost: 11,
        desc: '手持ちに振子のダイス（8面）を1個追加。有効ダイスのとき効果をもう1回再発動',
        actionType: 'add_poly_die',
        addKind: 'pendulum'
    },
    {
        id: 'passive_ember',
        name: '余熱の刻印',
        icon: '🔥',
        typeLabel: 'DIE PASSIVE',
        cost: 5,
        desc: '任意のダイス1個に刻印。有効ダイスのとき倍率 +2',
        actionType: 'add_passive',
        passiveKind: 'ember'
    },
    {
        id: 'passive_gilded',
        name: '鍍金の刻印',
        icon: '🪙',
        typeLabel: 'DIE PASSIVE',
        cost: 4,
        desc: '任意のダイス1個に刻印。有効ダイスのとき +1 Nea',
        actionType: 'add_passive',
        passiveKind: 'gilded'
    },
    {
        id: 'passive_prism',
        name: 'プリズムの刻印',
        icon: '💠',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。有効ダイスのとき倍率 ×1.3',
        actionType: 'add_passive',
        passiveKind: 'prism'
    },
    {
        id: 'passive_bulwark',
        name: '不壊の刻印',
        icon: '🛡️',
        typeLabel: 'DIE PASSIVE',
        cost: 5,
        desc: '任意のダイス1個に刻印。ボスのデバフを一切受けない',
        actionType: 'add_passive',
        passiveKind: 'bulwark'
    },
    {
        id: 'passive_grave',
        name: '重力の刻印',
        icon: '🌑',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。最大面で有効なとき倍率 +4',
        actionType: 'add_passive',
        passiveKind: 'grave'
    },
    {
        id: 'passive_greedy',
        name: '貪欲の刻印',
        icon: '🍯',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。出目10以上で有効なとき +1 Nea',
        actionType: 'add_passive',
        passiveKind: 'greedy'
    },
    {
        id: 'passive_echo',
        name: '残響の刻印',
        icon: '🌊',
        typeLabel: 'DIE PASSIVE',
        cost: 7,
        desc: '任意のダイス1個に刻印。有効ダイスのときスコア +10',
        actionType: 'add_passive',
        passiveKind: 'echo'
    },
    {
        id: 'passive_neighborBoost',
        name: '隣接の刻印',
        icon: '🔗',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。両隣が有効なとき倍率 +1（最大+2）',
        actionType: 'add_passive',
        passiveKind: 'neighborBoost'
    },
    {
        id: 'passive_flankGuard',
        name: '側面の刻印',
        icon: '🧱',
        typeLabel: 'DIE PASSIVE',
        cost: 5,
        desc: '任意のダイス1個に刻印。両端にある間はボスのデバフを受けない',
        actionType: 'add_passive',
        passiveKind: 'flankGuard'
    },
    {
        id: 'passive_echoStep',
        name: '反響歩の刻印',
        icon: '👣',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。ロール時（未ホールド）に左隣の目へ寄る。左端の場合はそのまま',
        actionType: 'add_passive',
        passiveKind: 'echoStep'
    },
    {
        id: 'passive_gapBonus',
        name: '間隙の刻印',
        icon: '⚡',
        typeLabel: 'DIE PASSIVE',
        cost: 6,
        desc: '任意のダイス1個に刻印。両隣がどちらも有効でないとき倍率 +2',
        actionType: 'add_passive',
        passiveKind: 'gapBonus'
    },
    {
        id: 'passive_resonance',
        name: '共鳴の刻印',
        icon: '💫',
        typeLabel: 'DIE PASSIVE',
        cost: 9,
        desc: '任意のダイス1個に刻印。隣が最大面の有効ダイスならもう1回再発動',
        actionType: 'add_passive',
        passiveKind: 'resonance'
    }
];
