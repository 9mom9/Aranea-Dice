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
function getTargetScore(ante, blindIndex, bossObj, levelId) {
    let base = 100;
    if (ANTE_TARGETS[ante]) {
        base = ANTE_TARGETS[ante][blindIndex];
    } else {
        const ante8Base = ANTE_TARGETS[8][blindIndex];
        const extraAntes = ante - 8;
        // エンドレスモードは進むほど「上昇率そのもの」が加速していく（4.2倍 → 5倍 → 8倍 → 15倍…）
        let mult = 1;
        for (let step = 1; step <= extraAntes; step++) {
            const stepGrowth = 4.2 * Math.pow(1.18, step - 1);
            mult *= stepGrowth;
        }
        const raw = ante8Base * mult;
        base = raw < 1e15 ? roundToNiceNumber(raw) : raw;
    }

    const levelDef = GAME_LEVELS.find(l => l.id === levelId) || GAME_LEVELS[0];
    if (levelDef && levelDef.targetMult && levelDef.targetMult !== 1) {
        const scaled = base * levelDef.targetMult;
        base = scaled < 1e15 ? roundToNiceNumber(scaled) : scaled;
    }

    if (blindIndex === 2 && bossObj && bossObj.targetMult) {
        const bossScaled = base * bossObj.targetMult;
        base = bossScaled < 1e15 ? roundToNiceNumber(bossScaled) : bossScaled;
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
    if (!isFinite(num)) return '∞ (1e308+)';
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
 * 全21役を優先順位（強い順）に従って判定し、関与する有効ダイスのインデックス配列とサイズ補正情報を返す
 * 「メニー○○ダイス」は同数字N組のまとまり（例: メニーフォー = 4個揃い2組以上）。
 * 単体の○○ダイス（ちょうどK個のグループ）とは別役として区別する。
 * 6個以上が2組以上なら最上位の「メニーメニーダイス」。シックスダイス系は廃止。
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

    // --- 多面ダイス向けの補助判定（共通） ---
    const straights = findAllConsecutiveSequences(valuesAsc);
    const dieSides = (info) => info.die.faces.length;
    const isAtMaxFace = (info) => info.value === dieSides(info);
    const isOdd = (info) => info.value % 2 !== 0;
    const isEven = (info) => info.value % 2 === 0;

    // 値ごとの個数でグループを分類するためのヘルパー
    const groupsAtLeast = (n) => valuesDesc.filter(v => byValue.get(v).length >= n);
    const groupsExactly = (n) => valuesDesc.filter(v => byValue.get(v).length === n);
    const takeTop = (vals, count) => vals.flatMap(v => byValue.get(v).slice(0, count).map(x => x.index));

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

    // 0. メニーメニーダイス: 同じ数字6個以上が2組以上（最上位）
    const sixPlusGroups = groupsAtLeast(6);
    if (sixPlusGroups.length >= 2) {
        return makeResult('many_many_of_a_kind', takeTop(sixPlusGroups, 6), sixPlusGroups.length);
    }

    // 0.5 グランドストレート: 8個（N=8）以上の連続数字（多面ダイスで狙う役）
    const bestGrandStraight = straights
        .filter(seq => seq.length >= 8)
        .sort((a, b) => (b.length - a.length) || (b[b.length - 1] - a[a.length - 1]))[0];
    if (bestGrandStraight) {
        const indices = bestGrandStraight.map(v => byValue.get(v)[0].index);
        return makeResult('grand_straight', indices, bestGrandStraight.length);
    }

    // 1. メニーダイス: 同じ数字 6個（N=6）以上の最大グループ（シックスダイス単体とは別カテゴリ）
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

    // 2. メニーファイブダイス: 5個揃い 2組（N=2）以上（単体のファイブダイスとは別）
    const fiveGroups = groupsAtLeast(5);
    if (fiveGroups.length >= 2) {
        return makeResult('many_five_of_a_kind', takeTop(fiveGroups, 5), fiveGroups.length);
    }

    // 2.5 ファイブダイス: 同じ数字ちょうど5個（メニーファイブダイスとは別）
    for (const val of valuesDesc) {
        const arr = byValue.get(val);
        if (arr.length === 5) {
            return makeResult('five_of_a_kind', arr.slice(0, 5).map(x => x.index));
        }
    }

    // 3. メニーフォーダイス: 4個揃い 2組（N=2）以上（単体のフォーダイスとは別）
    const fourGroups = groupsAtLeast(4);
    if (fourGroups.length >= 2) {
        return makeResult('many_four_of_a_kind', takeTop(fourGroups, 4), fourGroups.length);
    }

    // 4. ロングストレート: 6個（N=6）以上の連続数字
    const bestLongStraight = straights
        .filter(seq => seq.length >= 6)
        .sort((a, b) => (b.length - a.length) || (b[b.length - 1] - a[a.length - 1]))[0];
    if (bestLongStraight) {
        const indices = bestLongStraight.map(v => byValue.get(v)[0].index);
        return makeResult('long_straight', indices, bestLongStraight.length);
    }

    // 4.5 メニースリーダイス: 3個揃い 2組（N=2）以上（単体のスリーダイスとは別）
    const threeGroups = groupsAtLeast(3);
    if (threeGroups.length >= 2) {
        const indices = [];
        for (const val of threeGroups) {
            indices.push(...byValue.get(val).slice(0, 3).map(x => x.index));
        }
        return makeResult('many_three_of_a_kind', indices, threeGroups.length);
    }

    // 4.6 ロイヤルツインズ: 12面以上のダイスで最大面が2個以上揃う
    const royalInfos = infos.filter(info => dieSides(info) >= 12 && isAtMaxFace(info));
    if (royalInfos.length >= 2) {
        const grouped = new Map();
        for (const info of royalInfos) {
            if (!grouped.has(info.value)) grouped.set(info.value, []);
            grouped.get(info.value).push(info);
        }
        const bestRoyal = Array.from(grouped.entries())
            .filter(([, arr]) => arr.length >= 2)
            .sort((a, b) => (b[1].length - a[1].length) || (b[0] - a[0]))[0];
        if (bestRoyal) {
            return makeResult('royal_twins', bestRoyal[1].map(x => x.index));
        }
    }

    // 5. フォーダイス: 同じ数字 4個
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

    // 8.5 オールオッド / オールイーブン: ダイス5個以上が全て奇数 / 全て偶数
    if (infos.length >= 5 && infos.every(isOdd)) {
        return makeResult('all_odd', infos.map(x => x.index));
    }
    if (infos.length >= 5 && infos.every(isEven)) {
        return makeResult('all_even', infos.map(x => x.index));
    }

    // 9. スリーダイス: 同じ数字 3個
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

    // ここまで来た時点で、通常役（ペア・ストレート・オール等）は何も成立していない。
    // 隠し役シックスセブン: 6と7がちょうど1個ずつある場合だけ成立する。
    // 6か7が2個以上ある場合は成立しない。ほかのダイスがあってもよい。
    const sixGroup = byValue.get(6) || [];
    const sevenGroup = byValue.get(7) || [];
    if (sixGroup.length === 1 && sevenGroup.length === 1) {
        return makeResult('six_seven', [sixGroup[0].index, sevenGroup[0].index]);
    }

    // 11.5 ハイロール: 役なしだが10以上の出目がある（最大出目1個のみ加算）
    const sortedByVal = [...infos].sort((a, b) => (b.value - a.value) || (b.priority - a.priority));
    if (sortedByVal[0].value >= 10) {
        return makeResult('high_roll', [sortedByVal[0].index]);
    }

    // 12. ハイダイス: 役なし（最大出目1個のみ加算）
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
 * 現在場に出ているダイス（静寂ダイスを除く）のうち、最も多く出ている目を返す。
 * 静寂ダイス自身はコピー元として扱わない。複数いる場合も同じ最多目へ寄る。
 * 同数の場合は「ホールド中の個数 → 面強化の優先度 → 大きい目」の順で選ぶ。
 */
function getMostFrequentFaceValue(diceList) {
    const counts = new Map();
    const heldCounts = new Map();
    const bestPriorityByValue = new Map();

    diceList.forEach((die, idx) => {
        if (die.specialDie === 'serene') return;
        const info = getDieInfo(die, idx);
        counts.set(info.value, (counts.get(info.value) || 0) + 1);
        if (die.held) heldCounts.set(info.value, (heldCounts.get(info.value) || 0) + 1);
        const prev = bestPriorityByValue.get(info.value);
        if (prev === undefined || info.priority > prev) bestPriorityByValue.set(info.value, info.priority);
    });

    let best = null;
    for (const [value, count] of counts.entries()) {
        const candidate = {
            value,
            count,
            heldCount: heldCounts.get(value) || 0,
            priority: bestPriorityByValue.get(value) || 0
        };
        if (!best
            || candidate.count > best.count
            || (candidate.count === best.count && candidate.heldCount > best.heldCount)
            || (candidate.count === best.count && candidate.heldCount === best.heldCount && candidate.priority > best.priority)
            || (candidate.count === best.count && candidate.heldCount === best.heldCount && candidate.priority === best.priority && candidate.value > best.value)) {
            best = candidate;
        }
    }
    return best ? best.value : null;
}

/**
 * 指定ダイスの中で、指定した目を持つ面のインデックスを返す。
 * 同じ目が複数面ある場合は、面強化の優先度が最も高い面を選ぶ。なければ -1。
 */
function findFaceIndexForValue(die, value) {
    let bestIndex = -1;
    let bestPriority = -Infinity;
    die.faces.forEach((faceValue, faceIndex) => {
        if (faceValue !== value) return;
        const enh = die.enhancements[faceIndex] || 'none';
        const priority = ENHANCEMENT_PRIORITY[enh] || 0;
        if (priority > bestPriority) {
            bestPriority = priority;
            bestIndex = faceIndex;
        }
    });
    return bestIndex;
}

/**
 * 静寂ダイスがロール時に寄る先の面インデックスを選ぶ。
 * 場で一番多い目に書き換える。静寂ダイスは100面のため、通常は場の目をすべてコピーできる。
 * 寄れる目がダイスに無い場合は -1（呼び出し側で通常ロール）。
 */
function chooseSereneCopiedFaceIndex(diceList, sereneIndex) {
    const sereneDie = diceList[sereneIndex];
    if (!sereneDie) return -1;
    const targetValue = getMostFrequentFaceValue(diceList);
    if (targetValue === null) return -1;
    return findFaceIndexForValue(sereneDie, targetValue);
}

/**
 * 配列内での位置を返すヘルパー群（並び替え可能なダイス・レリック用）
 */
function getDieNeighborIndices(diceList, idx) {
    const total = diceList.length;
    return {
        total,
        leftIndex: idx > 0 ? idx - 1 : -1,
        rightIndex: idx < total - 1 ? idx + 1 : -1,
        isLeftEdge: idx === 0,
        isRightEdge: idx === total - 1,
        isEdge: idx === 0 || idx === total - 1,
        isInMiddle: total > 2 && idx > 0 && idx < total - 1
    };
}

function getRelicPositionInfo(relicIndex, totalRelics) {
    return {
        total: totalRelics,
        leftCount: relicIndex,
        rightCount: Math.max(0, totalRelics - relicIndex - 1),
        isLeftEdge: relicIndex === 0,
        isRightEdge: relicIndex === totalRelics - 1,
        isEdge: relicIndex === 0 || relicIndex === totalRelics - 1,
        isInMiddle: totalRelics > 2 && relicIndex > 0 && relicIndex < totalRelics - 1
    };
}

/**
 * ダイスがボス効果等でデバフされているかチェック
 * dieIndex/diceList を渡せば位置依存のデバフ（両端）にも対応する。
 */
function isDieDebuffed(die, bossObj, dieIndex, diceList) {
    if (!bossObj) return false;
    // 鉄のダイス / 不壊の刻印: ボスデバフを一切受けない（ロックデバフも含む）
    if (die.specialDie === 'iron') return false;
    if (die.passiveDie === 'bulwark') return false;
    // 側面の刻印: 両端にある間はデバフを受けない
    const flankProtected = die.passiveDie === 'flankGuard'
        && Array.isArray(diceList)
        && typeof dieIndex === 'number'
        && dieIndex >= 0
        && (dieIndex === 0 || dieIndex === diceList.length - 1);
    if (flankProtected) return false;
    if (die.lockedDebuff) return true;
    if (bossObj.debuffEdges && Array.isArray(diceList) && typeof dieIndex === 'number' && dieIndex >= 0) {
        if (dieIndex === 0 || dieIndex === diceList.length - 1) return true;
    }
    const val = die.faces[die.currentFaceIndex];
    if (bossObj.debuffParity === 'odd' && val % 2 !== 0) return true;
    if (bossObj.debuffParity === 'even' && val % 2 === 0) return true;
    return false;
}

/**
 * 反響歩の刻印用: 左隣の目へ寄るための面インデックスを選ぶ。
 * 左端、または左隣の目がこのダイスの面に無い場合は -1。
 */
function chooseEchoStepFaceIndex(diceList, dieIndex) {
    const die = diceList[dieIndex];
    if (!die || dieIndex <= 0) return -1;
    const leftDie = diceList[dieIndex - 1];
    if (!leftDie) return -1;
    const leftValue = leftDie.faces[leftDie.currentFaceIndex];
    return findFaceIndexForValue(die, leftValue);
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

    // 2. 有効ダイスの出目合計 & 面強化効果（リトリガー対応）
    let diceSum = 0;
    let enhScoreAdd = 0;
    let enhMultAdd = 0;
    let enhMultMul = 1;
    let neaEarned = 0;
    let sixCount = 0;
    let maxFaceCount = 0;
    let oddCount = 0;
    let evenCount = 0;
    let lowCount = 0;

    const dieTriggers = [];
    const contributingSet = new Set(contributingIndices);
    const diceTotalCount = diceList.length;

    const dieStatus = diceList.map((d, i) => {
        const isContrib = contributingSet.has(i);
        const debuffed = isContrib ? isDieDebuffed(d, bossObj, i, diceList) : false;
        const val = d.faces[d.currentFaceIndex];
        const isMax = isContrib && !debuffed && val === d.faces.length;
        return { isContrib, debuffed, val, isMax };
    });

    for (const idx of contributingIndices) {
        const die = diceList[idx];
        const status = dieStatus[idx];

        if (status.debuffed) {
            dieTriggers.push({ idx, chips: 0, multAdd: 0, multMul: 1, nea: 0, debuffed: true });
            continue;
        }

        const val = status.val;
        const enh = die.enhancements[die.currentFaceIndex];
        const pos = getDieNeighborIndices(diceList, idx);
        const leftContributing = pos.leftIndex >= 0 && dieStatus[pos.leftIndex].isContrib && !dieStatus[pos.leftIndex].debuffed;
        const rightContributing = pos.rightIndex >= 0 && dieStatus[pos.rightIndex].isContrib && !dieStatus[pos.rightIndex].debuffed;
        const leftIsMax = pos.leftIndex >= 0 && dieStatus[pos.leftIndex].isMax;
        const rightIsMax = pos.rightIndex >= 0 && dieStatus[pos.rightIndex].isMax;

        // 再発動回数（①特殊ダイス → ②刻印 → ③レリック合算 の3層構造）
        let triggerCount = 1;

        // ① 特殊ダイス効果
        if (die.specialDie === 'pendulum') {
            triggerCount *= 2;
        }

        // ② 刻印効果（①の結果に対して乗算）
        if (die.passiveDie === 'resonance' && (leftIsMax || rightIsMax)) {
            triggerCount *= 2;
        }

        // ③ レリック効果（レリック同士は干渉せず、②までの回数を「1セット」として加算）
        let relicExtraSets = 0;
        for (const r of (state.relics || [])) {
            const effId = r.isSilver && r.baseRelicId ? r.baseRelicId : r.id;
            const sBonus = r.isSilver && r.silverBonus ? r.silverBonus : null;

            if (effId === 'eternal_pocket_watch' && (pos.isLeftEdge || pos.isRightEdge)) {
                relicExtraSets += Math.max(0, Math.floor(val) - 1);
                if (sBonus && sBonus.extraEdgeRetrigger) {
                    relicExtraSets += sBonus.extraEdgeRetrigger;
                }
            }
            if (effId === 'aranea_resonance') {
                relicExtraSets += 1;
                if (sBonus && sBonus.extraAllRetrigger) {
                    relicExtraSets += sBonus.extraAllRetrigger;
                }
            }
        }
        // ②までの回数 × (基本1セット + レリック追加セット数)
        triggerCount = triggerCount * (1 + relicExtraSets);

        // フリーズ防止の上限キャップ（最大500連続発動）
        triggerCount = Math.min(triggerCount, 500);

        for (let t = 0; t < triggerCount; t++) {
            diceSum += val;
            if (val === 6) sixCount++;
            if (val === die.faces.length) maxFaceCount++;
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

            if (die.specialDie === 'sentinelL') {
                if (leftContributing) { enhMultAdd += 2; dMultAdd += 2; }
            } else if (die.specialDie === 'sentinelR') {
                if (rightContributing) { enhMultAdd += 2; dMultAdd += 2; }
            } else if (die.specialDie === 'vanguard') {
                if (pos.isLeftEdge) { enhMultAdd += 3; dMultAdd += 3; }
            } else if (die.specialDie === 'rearguard') {
                if (pos.isRightEdge) { enhMultAdd += 3; dMultAdd += 3; }
            } else if (die.specialDie === 'crimson') {
                enhMultAdd += 3;
                dMultAdd += 3;
            } else if (die.specialDie === 'golden') {
                neaEarned += 1;
                dNea += 1;
            } else if (die.specialDie === 'glassdie') {
                enhMultMul *= 1.35;
                dMultMul *= 1.35;
            } else if (die.specialDie === 'abyss' && val >= 10) {
                enhMultAdd += 5;
                dMultAdd += 5;
            } else if (die.specialDie === 'jackpot' && val === 100) {
                enhScoreAdd += 60;
                enhMultAdd += 6;
                dChips += 60;
                dMultAdd += 6;
            }

            if (die.passiveDie === 'neighborBoost') {
                let neighborBonus = 0;
                if (leftContributing) neighborBonus += 1;
                if (rightContributing) neighborBonus += 1;
                if (neighborBonus > 0) { enhMultAdd += neighborBonus; dMultAdd += neighborBonus; }
            } else if (die.passiveDie === 'gapBonus') {
                if (!leftContributing && !rightContributing && diceTotalCount > 1) { enhMultAdd += 2; dMultAdd += 2; }
            } else if (die.passiveDie === 'ember') {
                enhMultAdd += 2;
                dMultAdd += 2;
            } else if (die.passiveDie === 'gilded') {
                neaEarned += 1;
                dNea += 1;
            } else if (die.passiveDie === 'prism') {
                enhMultMul *= 1.3;
                dMultMul *= 1.3;
            } else if (die.passiveDie === 'grave' && val === die.faces.length) {
                enhMultAdd += 4;
                dMultAdd += 4;
            } else if (die.passiveDie === 'greedy' && val >= 10) {
                neaEarned += 1;
                dNea += 1;
            } else if (die.passiveDie === 'echo') {
                enhScoreAdd += 10;
                dChips += 10;
            }

            dieTriggers.push({
                idx,
                retriggerIndex: t,
                chips: dChips,
                multAdd: dMultAdd,
                multMul: dMultMul < 1e9 ? Number(dMultMul.toFixed(2)) : dMultMul,
                nea: dNea,
                debuffed: false
            });
        }
    }

    // 3. レリックによる特殊効果加算・乗算
    let relicScoreAdd = 0;
    let relicMultAdd = 0;
    let relicMultMul = 1;
    const relicTriggers = [];

    const isManyHand = ['many_of_a_kind', 'many_many_of_a_kind', 'many_three_of_a_kind', 'many_four_of_a_kind', 'many_five_of_a_kind', 'long_straight', 'many_pair', 'grand_straight'].includes(handDef.id);
    const isPairFamily = ['one_pair', 'two_pair', 'many_pair', 'full_house'].includes(handDef.id);
    const isStraightFamily = ['straight', 'long_straight', 'grand_straight'].includes(handDef.id);
    const isThreePlusFamily = ['three_of_a_kind', 'full_house', 'four_of_a_kind', 'five_of_a_kind', 'many_of_a_kind', 'many_many_of_a_kind', 'many_three_of_a_kind', 'many_four_of_a_kind', 'many_five_of_a_kind', 'royal_twins'].includes(handDef.id);

    state.relics.forEach((relic, rIdx) => {
        let addS = 0;
        let addM = 0;
        let mulM = 1;
        let addNea = 0;

        const effectiveRelicId = relic.isSilver && relic.baseRelicId ? relic.baseRelicId : relic.id;
        const silverBonus = relic.isSilver && relic.silverBonus ? relic.silverBonus : null;

        switch (effectiveRelicId) {
            case 'loaded_lead': addS = contributingIndices.length * 10; break;
            case 'golden_pip': addS = maxFaceCount * 25; break;
            case 'low_roller': addS = lowCount * 20; break;
            case 'hoarder_stone': addS = state.nea * 5; break;
            case 'many_enthusiast': if (isManyHand) addS = 150; break;
            case 'roll_memory': addS = relic.state?.bonusScore || 0; break;
            case 'jester_die': addM = 4; break;
            case 'pair_lover': if (isPairFamily) addM = 8; break;
            case 'straight_arrow': if (isStraightFamily) addM = 16; break;
            case 'odd_spirit': addM = oddCount * 3; break;
            case 'even_spirit': addM = evenCount * 3; break;
            case 'high_gambler': if (state.rerollsRemaining === 0) addM = 22; break;
            case 'growing_greed': addM = relic.state?.bonusMult || 0; break;
            case 'supernova_die': addM = ((state.handPlayCounts[handDef.id] || 0) + 1) * 2; break;
            case 'obsidian_cube': mulM = 1.75; break;
            case 'final_act': if (state.handsRemaining === 1) mulM = 3.0; break;
            case 'crimson_crown': if (isThreePlusFamily) mulM = 2.5; break;
            case 'twinned_mirror': if (contributingIndices.length >= 5) mulM = 2.2; break;
            case 'lucky_prism': mulM = Math.pow(1.35, state.relics.length); break;
            case 'chaos_catalyst': mulM = relic.state?.mulBonus || 1.0; break;
            case 'golden_ratio': mulM = 1 + Math.floor(state.nea / 10) * 0.5; break;
            case 'aranea_fang': mulM = Math.pow(1.28, contributingIndices.length); break;
            case 'left_crest': mulM = Math.pow(1.12, getRelicPositionInfo(rIdx, state.relics.length).leftCount); break;
            case 'right_crest': mulM = Math.pow(1.12, getRelicPositionInfo(rIdx, state.relics.length).rightCount); break;
            case 'center_throne': if (getRelicPositionInfo(rIdx, state.relics.length).isInMiddle) mulM = 1.6; break;
            case 'edge_warden': if (getRelicPositionInfo(rIdx, state.relics.length).isEdge) mulM = 1.6; break;
            case 'pair_bond': addS = Math.max(0, state.relics.length - 1) * 20; break;
            case 'greed_engine': addM = Math.floor(diceSum / 10) * 4; break;
            case 'time_engine': mulM = (state.rerollsRemaining || 0) > 0 ? 1.9 * 1.15 : 1.9; break;
            case 'midas_engine':
                addNea = contributingIndices.length * 1;
                mulM = 1 + Math.floor(state.nea / 10) * 0.15;
                break;
            case 'mirror_engine': {
                let mirrorCount = 0;
                for (const ci of contributingIndices) {
                    const center = diceList[ci];
                    const left = ci > 0 ? diceList[ci - 1] : null;
                    const right = ci < diceList.length - 1 ? diceList[ci + 1] : null;
                    if (!left || !right) continue;
                    const cv = center.faces[center.currentFaceIndex];
                    if (cv === left.faces[left.currentFaceIndex] && cv === right.faces[right.currentFaceIndex]) mirrorCount++;
                }
                addM = mirrorCount * 6;
                break;
            }
            case 'midas_cup': addNea = maxFaceCount * 1; break;
            default: break;
        }

        if (silverBonus) {
            if (silverBonus.addScorePerDie) addS += contributingIndices.length * silverBonus.addScorePerDie;
            if (silverBonus.addScorePerMax) addS += maxFaceCount * silverBonus.addScorePerMax;
            if (silverBonus.addScorePerLow) addS += lowCount * silverBonus.addScorePerLow;
            if (silverBonus.addScorePerNea) addS += state.nea * silverBonus.addScorePerNea;
            if (silverBonus.addScorePerPair) addS += Math.max(0, state.relics.length - 1) * silverBonus.addScorePerPair;
            if (silverBonus.addScore && isManyHand) addS += silverBonus.addScore;
            if (silverBonus.addMult) addM += silverBonus.addMult;
            if (silverBonus.addMultPerOdd) addM += oddCount * silverBonus.addMultPerOdd;
            if (silverBonus.addMultPerEven) addM += evenCount * silverBonus.addMultPerEven;
            if (silverBonus.addMultPerPlay) addM += ((state.handPlayCounts[handDef.id] || 0) + 1) * silverBonus.addMultPerPlay;
            if (silverBonus.addMultPer10) addM += Math.floor(diceSum / 10) * silverBonus.addMultPer10;
            if (silverBonus.addMultPerMirror || silverBonus.mulPerMirror) {
                let mc = 0;
                for (const ci of contributingIndices) {
                    const center = diceList[ci];
                    const left = ci > 0 ? diceList[ci - 1] : null;
                    const right = ci < diceList.length - 1 ? diceList[ci + 1] : null;
                    if (!left || !right) continue;
                    const cv = center.faces[center.currentFaceIndex];
                    if (cv === left.faces[left.currentFaceIndex] && cv === right.faces[right.currentFaceIndex]) mc++;
                }
                if (silverBonus.addMultPerMirror) addM += mc * silverBonus.addMultPerMirror;
                if (silverBonus.mulPerMirror && mc > 0) mulM *= Math.pow(silverBonus.mulPerMirror, mc);
            }
            if (silverBonus.mulMult) mulM *= silverBonus.mulMult;
            if (silverBonus.mulPerDie) mulM *= Math.pow(silverBonus.mulPerDie, contributingIndices.length);
            if (silverBonus.mulPerRelic) mulM *= Math.pow(silverBonus.mulPerRelic, state.relics.length);
            if (silverBonus.mulPerLeft) mulM *= Math.pow(silverBonus.mulPerLeft, getRelicPositionInfo(rIdx, state.relics.length).leftCount);
            if (silverBonus.mulPerRight) mulM *= Math.pow(silverBonus.mulPerRight, getRelicPositionInfo(rIdx, state.relics.length).rightCount);
            if (silverBonus.mulPer10Nea) mulM *= (1 + Math.floor(state.nea / 10) * silverBonus.mulPer10Nea);
            if (silverBonus.neaPerMax) addNea += maxFaceCount * silverBonus.neaPerMax;
            if (silverBonus.neaPerDie) addNea += contributingIndices.length * silverBonus.neaPerDie;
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

    const tarotMultBonusThisHand = state.tarotMultBonusThisHand || 0;

    let totalChips = baseScore + sizeBonus + diceSum + enhScoreAdd + relicScoreAdd;
    const totalMultRaw = (baseMult + enhMultAdd + relicMultAdd + tarotMultBonusThisHand) * enhMultMul * relicMultMul * bossMultFactor;
    let totalMult = Math.max(1, totalMultRaw < 1e9 ? Number(totalMultRaw.toFixed(2)) : totalMultRaw);

    // ⚖️ アラネアの天秤（通常＆裏レリック対応）：スコアと倍率を平均化
    const araneaScale = (state.relics || []).find(r => (r.isSilver && r.baseRelicId ? r.baseRelicId : r.id) === 'aranea_cute');
    if (araneaScale) {
        const avg = (totalChips + totalMult) / 2;
        const boost = araneaScale.isSilver ? 1.25 : 1;
        const scaled = avg * boost;
        totalChips = scaled < 1e9 ? Number(scaled.toFixed(2)) : scaled;
        totalMult = scaled < 1e9 ? Number(scaled.toFixed(2)) : scaled;
    }

    const rawFinal = totalChips * totalMult;
    const finalScore = Math.max(0, rawFinal < 1e15 ? Math.round(rawFinal) : rawFinal);

    return {
        handDef, handLevel, baseScore, baseMult, sizeBonus, diceSum,
        enhScoreAdd, relicScoreAdd, totalChips, totalMult, finalScore,
        neaEarned, repeatPenalty, dieTriggers, relicTriggers
    };
}

/**
 * この1ハンド単体だけで目標スコアを超える（＝一撃クリア）かどうか。
 * 累計は関係ない。そのハンドのスコアだけで目標以上なら true。
 */
function isOneHandClear(handFinalScore, targetScore) {
    // 旧シグネチャ互換: (roundScoreBefore, handFinalScore, targetScore) で呼ばれた場合は
    // 第2引数をハンドスコア、第3引数を目標として扱う
    let handScore = handFinalScore || 0;
    let goal = targetScore || 0;
    if (arguments.length >= 3) {
        handScore = arguments[1] || 0;
        goal = arguments[2] || 0;
    }
    return handScore >= goal;
}

/**
 * 超過Nea・報酬計算
 * 仕様書: 基本 3 Nea ＋ 目標スコアの超過率に応じた追加 Nea（1.5倍で+1、2.0倍で+2、3.0倍で+3…）
 * プラス要素として所持 5 Nea ごとに +1 利子（上限 +5）
 * さらに、残りハンド／リロールがある状態で次へ進んだ場合は、その分だけ追加Neaが入る。
 * - 残りハンド 1つにつき +2 Nea
 * - 残りリロール 1回につき +1 Nea ／ ただし最大 +3 Nea まで
 */
function calculateReward(roundScore, targetScore, currentNea, levelId, handsRemaining, rerollsRemaining) {
    const levelDef = GAME_LEVELS.find(l => l.id === levelId) || GAME_LEVELS[0];
    const solidBaseNea = Math.max(1, Math.round(GAME_CONFIG.BASE_CLEAR_NEA * ((levelDef && levelDef.rewardMult) || 1)));
    const baseNea = solidBaseNea;
    const ratio = targetScore > 0 ? roundScore / targetScore : 1;

    let overkillNea = 0;
    if (ratio >= 2.0) {
        overkillNea = Math.min(25, Math.floor(ratio));
    } else if (ratio >= 1.5) {
        overkillNea = 1;
    }

    const interestNea = Math.min(GAME_CONFIG.MAX_INTEREST_NEA, Math.floor(currentNea / 5));
    const safeHandsRemaining = Math.max(0, Number(handsRemaining) || 0);
    const safeRerollsRemaining = Math.max(0, Number(rerollsRemaining) || 0);
    const leftoverHandsNea = safeHandsRemaining * 2;
    const leftoverRerollsNea = Math.min(3, safeRerollsRemaining * 1);

    return {
        baseNea,
        overkillNea,
        interestNea,
        leftoverHandsNea,
        leftoverRerollsNea,
        handsRemaining: safeHandsRemaining,
        rerollsRemaining: safeRerollsRemaining,
        ratio,
        totalNea: baseNea + overkillNea + interestNea + leftoverHandsNea + leftoverRerollsNea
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
