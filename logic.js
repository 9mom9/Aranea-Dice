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
        const raw = ante8Base * Math.pow(4.2, ante - 8);
        base = roundToNiceNumber(raw);
    }

    const levelDef = GAME_LEVELS.find(l => l.id === levelId) || GAME_LEVELS[0];
    if (levelDef && levelDef.targetMult && levelDef.targetMult !== 1) {
        base = roundToNiceNumber(base * levelDef.targetMult);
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

    // 2. 有効ダイスの出目合計 & 面強化効果
    let diceSum = 0;
    let enhScoreAdd = 0;
    let enhMultAdd = 0;
    let enhMultMul = 1;
    let neaEarned = 0;
    let sixCount = 0;
    let maxFaceCount = 0;
    let oddCount = 0;
    let evenCount = 0;
    let lowCount = 0; // 1 or 2

    const dieTriggers = [];
    const contributingSet = new Set(contributingIndices);
    const diceTotalCount = diceList.length;

    for (const idx of contributingIndices) {
        const die = diceList[idx];
        const val = die.faces[die.currentFaceIndex];
        const enh = die.enhancements[die.currentFaceIndex];
        const debuffed = isDieDebuffed(die, bossObj, idx, diceList);

        if (debuffed) {
            dieTriggers.push({ idx, chips: 0, multAdd: 0, multMul: 1, nea: 0, debuffed: true });
            continue;
        }

        // 出目は上限なしでそのまま加算（100面ダイスの100は100として加算される）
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

        // 位置情報（特殊ダイス・刻印の位置依存効果用）
        const pos = getDieNeighborIndices(diceList, idx);
        const leftContributing = pos.leftIndex >= 0 && contributingSet.has(pos.leftIndex);
        const rightContributing = pos.rightIndex >= 0 && contributingSet.has(pos.rightIndex);

        // 特殊効果ダイス（有効ダイスのときのみ1回発動）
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
        // iron はデバフ無効（isDieDebuffed参照）。serene はリロール時に処理。

        // ダイス刻印パッシブ（1ダイス1つまで。特殊ダイスの効果とは別枠で重複可）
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
        // bulwark はデバフ無効（isDieDebuffed参照）。

        dieTriggers.push({ idx, chips: dChips, multAdd: dMultAdd, multMul: dMultMul, nea: dNea, debuffed: false });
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

        // 裏レリックは元のレリックIDで通常効果を計算し、裏ボーナスを別で加える
        const effectiveRelicId = relic.isSilver && relic.baseRelicId ? relic.baseRelicId : relic.id;
        const silverBonus = relic.isSilver && relic.silverBonus ? relic.silverBonus : null;

        switch (effectiveRelicId) {
            case 'loaded_lead':
                addS = contributingIndices.length * 10;
                break;
            case 'golden_pip':
                addS = maxFaceCount * 25;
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
            case 'left_crest': {
                const p = getRelicPositionInfo(rIdx, state.relics.length);
                mulM = Number(Math.pow(1.12, p.leftCount).toFixed(4));
                break;
            }
            case 'right_crest': {
                const p = getRelicPositionInfo(rIdx, state.relics.length);
                mulM = Number(Math.pow(1.12, p.rightCount).toFixed(4));
                break;
            }
            case 'center_throne': {
                const p = getRelicPositionInfo(rIdx, state.relics.length);
                if (p.isInMiddle) mulM = 1.6;
                break;
            }
            case 'edge_warden': {
                const p = getRelicPositionInfo(rIdx, state.relics.length);
                if (p.isEdge) mulM = 1.6;
                break;
            }
            case 'pair_bond': {
                const pairs = Math.max(0, state.relics.length - 1);
                addS = pairs * 20;
                break;
            }
            case 'greed_engine': {
                const steps = Math.floor(diceSum / 10);
                addM = steps * 4;
                break;
            }
            case 'time_engine': {
                mulM = 1.9;
                if ((state.rerollsRemaining || 0) > 0) mulM *= 1.15;
                break;
            }
            case 'midas_engine': {
                addNea = contributingIndices.length * 1;
                mulM = 1 + Math.floor(state.nea / 10) * 0.15;
                break;
            }
            case 'mirror_engine': {
                let mirrorCount = 0;
                for (const ci of contributingIndices) {
                    const center = diceList[ci];
                    const left = ci > 0 ? diceList[ci - 1] : null;
                    const right = ci < diceList.length - 1 ? diceList[ci + 1] : null;
                    if (!left || !right) continue;
                    const cv = center.faces[center.currentFaceIndex];
                    const lv = left.faces[left.currentFaceIndex];
                    const rv = right.faces[right.currentFaceIndex];
                    if (cv === lv && cv === rv) mirrorCount++;
                }
                addM = mirrorCount * 6;
                break;
            }
            case 'midas_cup':
                addNea = maxFaceCount * 1;
                break;
            default:
                break;
        }

        if (silverBonus) {
            if (silverBonus.addScorePerDie) addS += contributingIndices.length * silverBonus.addScorePerDie;
            if (silverBonus.addScorePerMax) addS += maxFaceCount * silverBonus.addScorePerMax;
            if (silverBonus.addScorePerLow) addS += lowCount * silverBonus.addScorePerLow;
            if (silverBonus.addScorePerNea) addS += state.nea * silverBonus.addScorePerNea;
            if (silverBonus.addScorePerPair) addS += Math.max(0, state.relics.length - 1) * silverBonus.addScorePerPair;
            if (silverBonus.addScore) {
                const manyForSilver = ['many_of_a_kind', 'many_many_of_a_kind', 'many_three_of_a_kind', 'many_four_of_a_kind', 'many_five_of_a_kind', 'long_straight', 'many_pair', 'grand_straight'].includes(handDef.id);
                if (manyForSilver) addS += silverBonus.addScore;
            }
            if (silverBonus.addMult) addM += silverBonus.addMult;
            if (silverBonus.addMultPerOdd) addM += oddCount * silverBonus.addMultPerOdd;
            if (silverBonus.addMultPerEven) addM += evenCount * silverBonus.addMultPerEven;
            if (silverBonus.addMultPerPlay) {
                const cnt = (state.handPlayCounts[handDef.id] || 0) + 1;
                addM += cnt * silverBonus.addMultPerPlay;
            }
            if (silverBonus.addMultPer10) addM += Math.floor(diceSum / 10) * silverBonus.addMultPer10 || 0;
            if (silverBonus.addMultPerMirror) {
                let mc = 0;
                for (const ci of contributingIndices) {
                    const center = diceList[ci];
                    const left = ci > 0 ? diceList[ci - 1] : null;
                    const right = ci < diceList.length - 1 ? diceList[ci + 1] : null;
                    if (!left || !right) continue;
                    if (center.faces[center.currentFaceIndex] === left.faces[left.currentFaceIndex]
                        && center.faces[center.currentFaceIndex] === right.faces[right.currentFaceIndex]) mc++;
                }
                addM += mc * silverBonus.addMultPerMirror;
            }
            if (silverBonus.mulMult) mulM *= silverBonus.mulMult;
            if (silverBonus.mulPerDie) mulM *= Number(Math.pow(silverBonus.mulPerDie, contributingIndices.length).toFixed(4));
            if (silverBonus.mulPerRelic) mulM *= Number(Math.pow(silverBonus.mulPerRelic, state.relics.length).toFixed(4));
            if (silverBonus.mulPerLeft) {
                const p2 = getRelicPositionInfo(rIdx, state.relics.length);
                mulM *= Number(Math.pow(silverBonus.mulPerLeft, p2.leftCount).toFixed(4));
            }
            if (silverBonus.mulPerRight) {
                const p2 = getRelicPositionInfo(rIdx, state.relics.length);
                mulM *= Number(Math.pow(silverBonus.mulPerRight, p2.rightCount).toFixed(4));
            }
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
    let totalMult = Math.max(1, Number(totalMultRaw.toFixed(2)));

    // ⚖️ アラネアの天秤（通常＆裏レリック対応）：スコアと倍率を平均化
    const araneaScale = (state.relics || []).find(r => (r.isSilver && r.baseRelicId ? r.baseRelicId : r.id) === 'aranea_cute');
    if (araneaScale) {
        const avg = (totalChips + totalMult) / 2;
        const boost = araneaScale.isSilver ? 1.25 : 1; // 裏（アラネアの天秤）なら平均後にさらに1.25倍！
        totalChips = Number((avg * boost).toFixed(2));
        totalMult = Number((avg * boost).toFixed(2));
    }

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
