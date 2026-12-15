/* =========================================================
   ARANEA DICE — Core Calculation & Hand Logic (logic.js)
   ========================================================= */

const ENHANCEMENT_PRIORITY = {
    glass: 4,
    mult: 3,
    bonus: 2,
    gold: 1,
    none: 0
};

/**
 * 目標スコアを算出（アンティ1〜8およびエンドレスモード対応）
 */
function getTargetScore(ante, blindIndex, bossObj) {
    let base = 100;
    if (ANTE_TARGETS[ante]) {
        base = ANTE_TARGETS[ante][blindIndex];
    } else {
        const ante8Base = ANTE_TARGETS[8][blindIndex];
        const raw = ante8Base * Math.pow(4.2, ante - 8);
        base = roundToNiceNumber(raw);
    }

    if (blindIndex === 2 && bossObj && bossObj.targetMult) {
        base = roundToNiceNumber(base * bossObj.targetMult);
    }
    return base;
}

/**
 * 大きな数値をきれいな桁に丸める
 */
function roundToNiceNumber(num) {
    if (num < 1000) return Math.round(num / 10) * 10;
    const digits = Math.floor(Math.log10(num));
    const factor = Math.pow(10, Math.max(2, digits - 2));
    return Math.round(num / factor) * factor;
}

/**
 * 数値のフォーマット（大きくなったら指数・短縮表示）
 */
function formatNumber(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    if (Math.abs(num) >= 1e9) {
        return num.toExponential(2).replace('+', '');
    }
    return Math.round(num).toLocaleString('en-US');
}

/**
 * ダイス配列から現在の有効面と強化優先度を取得
 */
function getDieInfo(die, index) {
    const value = die.faces[die.currentFaceIndex];
    const enh = die.enhancements[die.currentFaceIndex] || null;
    const priority = (die.lockedDebuff ? -10 : 0) + (ENHANCEMENT_PRIORITY[enh || 'none'] || 0);
    return { index, value, enh, priority, die };
}

/**
 * 全12役を優先順位（1〜12）に従って判定し、関与する有効ダイスのインデックス配列とサイズ補正情報を返す
 */
function evaluateHand(diceList) {
    const infos = diceList.map((d, idx) => getDieInfo(d, idx));

    // 値ごとのグループ化（強化が強いダイスを先頭にソート）
    const byValue = new Map();
    for (const info of infos) {
        if (!byValue.has(info.value)) byValue.set(info.value, []);
        byValue.get(info.value).push(info);
    }
    for (const arr of byValue.values()) {
        arr.sort((a, b) => b.priority - a.priority);
    }

    // 降順の値リスト
    const valuesDesc = Array.from(byValue.keys()).sort((a, b) => b - a);
    const valuesAsc = [...valuesDesc].reverse();

    const makeResult = (handId, contributingIndices, sizeCount = 0) => {
        const handDef = HAND_TYPES.find(h => h.id === handId);
        let sizeBonus = 0;
        let sizeLabel = '';
        if (handDef.sizeBonusPerUnit > 0 && sizeCount >= handDef.sizeMin) {
            const extraUnits = sizeCount - handDef.sizeMin + 1;
            sizeBonus = extraUnits * handDef.sizeBonusPerUnit;
            sizeLabel = `${sizeCount}${handDef.sizeUnitLabel} (+${sizeBonus})`;
        }
        return {
            handDef,
            contributingIndices: contributingIndices.sort((a, b) => a - b),
            sizeCount,
            sizeBonus,
            sizeLabel
        };
    };

    // 1. メニーカード: 同じ数字 6個（N=6）以上
    let bestManyKind = null;
    for (const val of valuesDesc) {
        const arr = byValue.get(val);
        if (arr.length >= 6) {
            if (!bestManyKind || arr.length > bestManyKind.length || (arr.length === bestManyKind.length && val > bestManyKind.val)) {
                bestManyKind = { val, length: arr.length, indices: arr.map(x => x.index) };
            }
        }
    }
    if (bestManyKind) {
        return makeResult('many_of_a_kind', bestManyKind.indices, bestManyKind.length);
    }

    // 2. ファイブカード: 同じ数字 5個
    for (const val of valuesDesc) {
        const arr = byValue.get(val);
        if (arr.length === 5) {
            return makeResult('five_of_a_kind', arr.slice(0, 5).map(x => x.index));
        }
    }

    // 3. メニースリーカード: 3個揃い 2組（N=2）以上
    const threeGroups = valuesDesc.filter(v => byValue.get(v).length >= 3);
    if (threeGroups.length >= 2) {
        const indices = [];
        for (const val of threeGroups) {
            indices.push(...byValue.get(val).slice(0, 3).map(x => x.index));
        }
        return makeResult('many_three_of_a_kind', indices, threeGroups.length);
    }

    // 4. ロングストレート: 6個（N=6）以上の連続数字
    const straights = findAllConsecutiveSequences(valuesAsc);
    const bestLongStraight = straights
        .filter(seq => seq.length >= 6)
        .sort((a, b) => (b.length - a.length) || (b[b.length - 1] - a[a.length - 1]))[0];
    if (bestLongStraight) {
        const indices = bestLongStraight.map(v => byValue.get(v)[0].index);
        return makeResult('long_straight', indices, bestLongStraight.length);
    }

    // 5. フォーカード: 同じ数字 4個
    for (const val of valuesDesc) {
        const arr = byValue.get(val);
        if (arr.length === 4) {
            return makeResult('four_of_a_kind', arr.slice(0, 4).map(x => x.index));
        }
    }

    // 6. フルハウス: 3個揃い ＋ 2個揃い
    if (threeGroups.length >= 1) {
        const threeVal = threeGroups[0];
        const twoVal = valuesDesc.find(v => v !== threeVal && byValue.get(v).length >= 2);
        if (twoVal !== undefined) {
            const indices = [
                ...byValue.get(threeVal).slice(0, 3).map(x => x.index),
                ...byValue.get(twoVal).slice(0, 2).map(x => x.index)
            ];
            return makeResult('full_house', indices);
        }
    }

    // 7. メニーペア: 2個揃い 3組（N=3）以上
    const pairGroups = valuesDesc.filter(v => byValue.get(v).length >= 2);
    if (pairGroups.length >= 3) {
        const indices = [];
        for (const val of pairGroups) {
            indices.push(...byValue.get(val).slice(0, 2).map(x => x.index));
        }
        return makeResult('many_pair', indices, pairGroups.length);
    }

    // 8. ストレート: 5連続の数字
    const bestStraight5 = straights
        .filter(seq => seq.length >= 5)
        .sort((a, b) => b[b.length - 1] - a[a.length - 1])[0];
    if (bestStraight5) {
        const seq5 = bestStraight5.slice(-5);
        const indices = seq5.map(v => byValue.get(v)[0].index);
        return makeResult('straight', indices);
    }

    // 9. スリーカード: 同じ数字 3個
    if (threeGroups.length === 1) {
        const indices = byValue.get(threeGroups[0]).slice(0, 3).map(x => x.index);
        return makeResult('three_of_a_kind', indices);
    }

    // 10. ツーペア: 2個揃い × 2組
    if (pairGroups.length === 2) {
        const indices = [
            ...byValue.get(pairGroups[0]).slice(0, 2).map(x => x.index),
            ...byValue.get(pairGroups[1]).slice(0, 2).map(x => x.index)
        ];
        return makeResult('two_pair', indices);
    }

    // 11. ワンペア: 2個揃い × 1組
    if (pairGroups.length === 1) {
        const indices = byValue.get(pairGroups[0]).slice(0, 2).map(x => x.index);
        return makeResult('one_pair', indices);
    }

    // 12. ハイカード: 役なし（最大出目1個のみ加算）
    const sortedByVal = [...infos].sort((a, b) => (b.value - a.value) || (b.priority - a.priority));
    return makeResult('high_card', [sortedByVal[0].index]);
}

/**
 * 昇順のユニーク整数列から連続する部分列をすべて抽出する
 */
function findAllConsecutiveSequences(sortedAsc) {
    if (sortedAsc.length === 0) return [];
    const sequences = [];
    let current = [sortedAsc[0]];
    for (let i = 1; i < sortedAsc.length; i++) {
        if (sortedAsc[i] === sortedAsc[i - 1] + 1) {
            current.push(sortedAsc[i]);
        } else {
            sequences.push(current);
            current = [sortedAsc[i]];
        }
    }
    sequences.push(current);
    return sequences;
}

/**
 * ダイスがボス効果等でデバフされているかチェック
 */
function isDieDebuffed(die, bossObj) {
    if (!bossObj) return false;
    if (die.lockedDebuff) return true;
    const val = die.faces[die.currentFaceIndex];
    if (bossObj.debuffParity === 'odd' && val % 2 !== 0) return true;
    if (bossObj.debuffParity === 'even' && val % 2 === 0) return true;
    return false;
}

/**
 * 仕様書準拠の最終スコア計算
 * 最終スコア = (役の基礎スコア + メニーサイズ補正 + 有効ダイスの出目合計 + 特殊効果加算) × (役の基礎倍率 × 特殊効果乗算)
 */
function calculateScore(evalResult, diceList, state) {
    const { handDef, contributingIndices, sizeBonus } = evalResult;
    const handLevel = state.handLevels[handDef.id] || 1;
    const bossObj = state.blindIndex === 2 ? state.currentBoss : null;

    // 1. 役の基礎スコア & 基礎倍率（レベル補正含む）
    let baseScore = handDef.baseScore + (handLevel - 1) * handDef.levelScoreInc;
    let baseMult = handDef.baseMult + (handLevel - 1) * handDef.levelMultInc;

    if (bossObj && bossObj.halveBase) {
        baseScore = Math.ceil(baseScore / 2);
        baseMult = Math.ceil(baseMult / 2);
    }

    // 2. 有効ダイスの出目合計 & 面強化効果
    let diceSum = 0;
    let enhScoreAdd = 0;
    let enhMultAdd = 0;
    let enhMultMul = 1;
    let neaEarned = 0;
    let sixCount = 0;
    let oddCount = 0;
    let evenCount = 0;
    let lowCount = 0; // 1 or 2

    const dieTriggers = [];

    for (const idx of contributingIndices) {
        const die = diceList[idx];
        const val = die.faces[die.currentFaceIndex];
        const enh = die.enhancements[die.currentFaceIndex];
        const debuffed = isDieDebuffed(die, bossObj);

        if (debuffed) {
            dieTriggers.push({ idx, chips: 0, multAdd: 0, multMul: 1, nea: 0, debuffed: true });
            continue;
        }

        diceSum += val;
        if (val === 6) sixCount++;
        if (val % 2 !== 0) oddCount++;
        else evenCount++;
        if (val <= 2) lowCount++;

        let dChips = val;
        let dMultAdd = 0;
        let dMultMul = 1;
        let dNea = 0;

        if (enh === 'bonus') {
            enhScoreAdd += 15;
            dChips += 15;
        } else if (enh === 'mult') {
            enhMultAdd += 4;
            dMultAdd = 4;
        } else if (enh === 'gold') {
            neaEarned += 2;
            dNea = 2;
        } else if (enh === 'glass') {
            enhMultMul *= 1.5;
            dMultMul = 1.5;
        }

        dieTriggers.push({ idx, chips: dChips, multAdd: dMultAdd, multMul: dMultMul, nea: dNea, debuffed: false });
    }

    // 3. レリックによる特殊効果加算・乗算
    let relicScoreAdd = 0;
    let relicMultAdd = 0;
    let relicMultMul = 1;
    const relicTriggers = [];

    const isManyHand = ['many_of_a_kind', 'many_three_of_a_kind', 'long_straight', 'many_pair'].includes(handDef.id);
    const isPairFamily = ['one_pair', 'two_pair', 'many_pair', 'full_house'].includes(handDef.id);
    const isStraightFamily = ['straight', 'long_straight'].includes(handDef.id);
    const isThreePlusFamily = ['three_of_a_kind', 'full_house', 'four_of_a_kind', 'five_of_a_kind', 'many_of_a_kind', 'many_three_of_a_kind'].includes(handDef.id);

    state.relics.forEach((relic, rIdx) => {
        let addS = 0;
        let addM = 0;
        let mulM = 1;
        let addNea = 0;

        switch (relic.id) {
            case 'loaded_lead':
                addS = contributingIndices.length * 10;
                break;
            case 'golden_pip':
                addS = sixCount * 25;
                break;
            case 'low_roller':
                addS = lowCount * 20;
                break;
            case 'hoarder_stone':
                addS = state.nea * 5;
                break;
            case 'many_enthusiast':
                if (isManyHand) addS = 150;
                break;
            case 'roll_memory':
                addS = relic.state?.bonusScore || 0;
                break;
            case 'jester_die':
                addM = 4;
                break;
            case 'pair_lover':
                if (isPairFamily) addM = 8;
                break;
            case 'straight_arrow':
                if (isStraightFamily) addM = 16;
                break;
            case 'odd_spirit':
                addM = oddCount * 3;
                break;
            case 'even_spirit':
                addM = evenCount * 3;
                break;
            case 'high_gambler':
                if (state.rerollsRemaining === 0) addM = 22;
                break;
            case 'growing_greed':
                addM = relic.state?.bonusMult || 0;
                break;
            case 'supernova_die': {
                const count = (state.handPlayCounts[handDef.id] || 0) + 1;
                addM = count * 2;
                break;
            }
            case 'obsidian_cube':
                mulM = 1.75;
                break;
            case 'final_act':
                if (state.handsRemaining === 1) mulM = 3.0;
                break;
            case 'crimson_crown':
                if (isThreePlusFamily) mulM = 2.5;
                break;
            case 'twinned_mirror':
                if (contributingIndices.length >= 5) mulM = 2.2;
                break;
            case 'lucky_prism':
                mulM = Number(Math.pow(1.35, state.relics.length).toFixed(4));
                break;
            case 'chaos_catalyst':
                mulM = relic.state?.mulBonus || 1.0;
                break;
            case 'golden_ratio': {
                const steps = Math.floor(state.nea / 10);
                mulM = 1 + steps * 0.5;
                break;
            }
            case 'aranea_fang':
                mulM = Number(Math.pow(1.28, contributingIndices.length).toFixed(4));
                break;
            case 'midas_cup':
                addNea = sixCount * 1;
                break;
            default:
                break;
        }

        if (addS > 0 || addM > 0 || mulM !== 1 || addNea > 0) {
            relicScoreAdd += addS;
            relicMultAdd += addM;
            relicMultMul *= mulM;
            neaEarned += addNea;
            relicTriggers.push({ relicIndex: rIdx, addS, addM, mulM, addNea });
        }
    });

    // 4. ボス「THE EYE」重複役ペナルティ
    let repeatPenalty = false;
    let bossMultFactor = 1;
    if (bossObj && bossObj.noRepeatHand && state.playedHandsThisBlind.includes(handDef.id)) {
        bossMultFactor = 0.5;
        repeatPenalty = true;
    }

    const totalChips = baseScore + sizeBonus + diceSum + enhScoreAdd + relicScoreAdd;
    const totalMultRaw = (baseMult + enhMultAdd + relicMultAdd) * enhMultMul * relicMultMul * bossMultFactor;
    const totalMult = Math.max(1, Number(totalMultRaw.toFixed(2)));
    const finalScore = Math.max(0, Math.round(totalChips * totalMult));

    return {
        handDef,
        handLevel,
        baseScore,
        baseMult,
        sizeBonus,
        diceSum,
        enhScoreAdd,
        relicScoreAdd,
        totalChips,
        totalMult,
        finalScore,
        neaEarned,
        repeatPenalty,
        dieTriggers,
        relicTriggers
    };
}

/**
 * 超過Nea・報酬計算
 * 仕様書: 基本 3 Nea ＋ 目標スコアの超過率に応じた追加 Nea（1.5倍で+1、2.0倍で+2、3.0倍で+3…）
 * プラス要素として所持 5 Nea ごとに +1 利子（上限 +5）
 */
function calculateReward(roundScore, targetScore, currentNea) {
    const baseNea = GAME_CONFIG.BASE_CLEAR_NEA;
    const ratio = targetScore > 0 ? roundScore / targetScore : 1;

    let overkillNea = 0;
    if (ratio >= 2.0) {
        overkillNea = Math.min(25, Math.floor(ratio));
    } else if (ratio >= 1.5) {
        overkillNea = 1;
    }

    const interestNea = Math.min(GAME_CONFIG.MAX_INTEREST_NEA, Math.floor(currentNea / 5));

    return {
        baseNea,
        overkillNea,
        interestNea,
        ratio,
        totalNea: baseNea + overkillNea + interestNea
    };
}

/**
 * 次に超過ボーナスが増える倍率ラインを返す（欲張りシステムヒント用）
 */
function getNextOverkillThreshold(ratio) {
    if (ratio < 1.5) return { nextRatio: 1.5, nextBonus: 1 };
    if (ratio < 2.0) return { nextRatio: 2.0, nextBonus: 2 };
    const currentFloor = Math.floor(ratio);
    if (currentFloor >= 25) return null;
    return { nextRatio: currentFloor + 1, nextBonus: currentFloor + 1 };
}
