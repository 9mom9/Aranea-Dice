/* =========================================================
   ARANEA DICE — Master Game Data (data.js)
   ========================================================= */

const GAME_CONFIG = {
    INITIAL_DICE_COUNT: 5,
    MIN_DICE_COUNT: 3,
    MAX_DICE_COUNT: 10,
    HANDS_PER_BLIND: 3,
    REROLLS_PER_BLIND: 5,
    MAX_RELIC_SLOTS: 5,
    BASE_CLEAR_NEA: 3,
    MAX_INTEREST_NEA: 5,
    BASE_SHOP_REROLL_COST: 3,
    CLEAR_ANTE: 8
};

// 全12役マスターデータ（強い順：順位 1 〜 12）
const HAND_TYPES = [
    {
        rank: 1,
        id: 'many_of_a_kind',
        name: 'メニーカード',
        conditionText: '同じ数字 6個（N=6）以上',
        baseScore: 150,
        baseMult: 10,
        sizeBonusPerUnit: 50,
        sizeMin: 6,
        sizeUnitLabel: '個',
        sizeRuleText: '6個目以降 +50 /個',
        levelScoreInc: 45,
        levelMultInc: 3
    },
    {
        rank: 2,
        id: 'five_of_a_kind',
        name: 'ファイブカード',
        conditionText: '同じ数字 5個',
        baseScore: 100,
        baseMult: 8,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 35,
        levelMultInc: 2
    },
    {
        rank: 3,
        id: 'many_three_of_a_kind',
        name: 'メニースリーカード',
        conditionText: '3個揃い 2組（N=2）以上',
        baseScore: 80,
        baseMult: 5,
        sizeBonusPerUnit: 30,
        sizeMin: 2,
        sizeUnitLabel: '組',
        sizeRuleText: '2組目以降 +30 /組',
        levelScoreInc: 30,
        levelMultInc: 2
    },
    {
        rank: 4,
        id: 'long_straight',
        name: 'ロングストレート',
        conditionText: '6個（N=6）以上の連続数字',
        baseScore: 100,
        baseMult: 6,
        sizeBonusPerUnit: 25,
        sizeMin: 6,
        sizeUnitLabel: '個',
        sizeRuleText: '6個目以降 +25 /個',
        levelScoreInc: 35,
        levelMultInc: 2
    },
    {
        rank: 5,
        id: 'four_of_a_kind',
        name: 'フォーカード',
        conditionText: '同じ数字 4個',
        baseScore: 70,
        baseMult: 6,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 25,
        levelMultInc: 2
    },
    {
        rank: 6,
        id: 'full_house',
        name: 'フルハウス',
        conditionText: '3個揃い ＋ 2個揃い',
        baseScore: 50,
        baseMult: 4,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 25,
        levelMultInc: 2
    },
    {
        rank: 7,
        id: 'many_pair',
        name: 'メニーペア',
        conditionText: '2個揃い 3組（N=3）以上',
        baseScore: 45,
        baseMult: 3,
        sizeBonusPerUnit: 15,
        sizeMin: 3,
        sizeUnitLabel: '組',
        sizeRuleText: '3組目以降 +15 /組',
        levelScoreInc: 20,
        levelMultInc: 1
    },
    {
        rank: 8,
        id: 'straight',
        name: 'ストレート',
        conditionText: '5連続の数字（1-2-3-4-5 / 2-3-4-5-6）',
        baseScore: 40,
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
        id: 'three_of_a_kind',
        name: 'スリーカード',
        conditionText: '同じ数字 3個',
        baseScore: 30,
        baseMult: 3,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 20,
        levelMultInc: 1
    },
    {
        rank: 10,
        id: 'two_pair',
        name: 'ツーペア',
        conditionText: '2個揃い × 2組',
        baseScore: 20,
        baseMult: 2,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 15,
        levelMultInc: 1
    },
    {
        rank: 11,
        id: 'one_pair',
        name: 'ワンペア',
        conditionText: '2個揃い × 1組',
        baseScore: 10,
        baseMult: 2,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 12,
        levelMultInc: 1
    },
    {
        rank: 12,
        id: 'high_card',
        name: 'ハイカード',
        conditionText: '役なし（最大出目1個のみ加算）',
        baseScore: 5,
        baseMult: 1,
        sizeBonusPerUnit: 0,
        sizeMin: 0,
        sizeUnitLabel: '',
        sizeRuleText: '—',
        levelScoreInc: 8,
        levelMultInc: 1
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
        desc: '奇数（1・3・5）の出目がデバフされ、出目スコア加算が 0 になる',
        debuffParity: 'odd'
    },
    {
        id: 'the_even_curse',
        name: 'THE EVEN CURSE (偶数の呪い)',
        desc: '偶数（2・4・6）の出目がデバフされ、出目スコア加算が 0 になる',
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
        desc: '有効ダイスに出目「6」が 1個あるごとに スコア +25',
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
        desc: 'ハンド確定時、有効ダイスに含まれる「6」1個につき +1 Nea',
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

    // --- Legendary ---
    {
        id: 'aranea_fang',
        name: 'アラネアの牙',
        icon: '🕷️',
        rarity: 'legendary',
        cost: 12,
        desc: '【伝説】有効ダイス 1個ごとに 倍率 ×1.28（5個で ×3.43、6個で ×4.40！）',
        effectType: 'mul_mult'
    }
];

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
        name: '王の刻印 (面を 6 に)',
        icon: '👑',
        typeLabel: 'FACE FORGE',
        cost: 4,
        desc: '任意のダイスの 1面 を選び、出目を「6」に書き換える',
        actionType: 'forge_face',
        forgeMode: 'set_6'
    },
    {
        id: 'face_plus_one',
        name: '研磨石 (面を +1)',
        icon: '🔨',
        typeLabel: 'FACE FORGE',
        cost: 3,
        desc: '任意のダイスの 1面 を選び、出目を +1 する（最大 6）',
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
    }
];
