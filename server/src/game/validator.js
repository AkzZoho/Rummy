const { RANKS, RANK_VALUE_LOW, RANK_VALUE_HIGH } = require('./deck');

function isWild(card, wildcardRank) {
  return card.isPrintedJoker || card.rank === wildcardRank;
}

function combinations(arr, k) {
  const results = [];
  const combo = [];
  function go(start) {
    if (combo.length === k) {
      results.push(combo.slice());
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      go(i + 1);
      combo.pop();
    }
  }
  go(0);
  return results;
}

// Build every valid 3- or 4-card set (same rank, distinct suits, jokers fill gaps).
function buildSetMelds(cards, wildcardRank) {
  const natural = cards.filter((c) => !isWild(c, wildcardRank));
  const jokerPool = cards.filter((c) => isWild(c, wildcardRank));
  const byRank = new Map();
  for (const c of natural) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank).push(c);
  }

  const melds = [];
  for (const [, group] of byRank) {
    for (const size of [3, 4]) {
      const naturalCombosMax = Math.min(group.length, size);
      for (let naturalCount = Math.min(1, naturalCombosMax); naturalCount <= naturalCombosMax; naturalCount++) {
        const jokerCount = size - naturalCount;
        if (jokerCount < 0 || jokerCount > jokerPool.length) continue;
        const naturalCombos = distinctSuitCombos(group, naturalCount);
        const jokerCombos = combinations(jokerPool, jokerCount);
        for (const nc of naturalCombos) {
          for (const jc of jokerCombos) {
            melds.push({
              ids: [...nc.map((c) => c.id), ...jc.map((c) => c.id)],
              type: 'set',
              pure: false,
            });
          }
        }
      }
    }
  }
  return melds;
}

function distinctSuitCombos(cards, k) {
  if (k === 0) return [[]];
  const results = [];
  function go(start, combo, suitsUsed) {
    if (combo.length === k) {
      results.push(combo.slice());
      return;
    }
    for (let i = start; i < cards.length; i++) {
      if (suitsUsed.has(cards[i].suit)) continue;
      suitsUsed.add(cards[i].suit);
      combo.push(cards[i]);
      go(i + 1, combo, suitsUsed);
      combo.pop();
      suitsUsed.delete(cards[i].suit);
    }
  }
  go(0, [], new Set());
  return results;
}

// Build every valid 3- or 4-card run within one suit (consecutive ranks, jokers fill gaps).
function buildSequenceMelds(cards, wildcardRank) {
  const natural = cards.filter((c) => !isWild(c, wildcardRank));
  const jokerPool = cards.filter((c) => isWild(c, wildcardRank));
  const bySuit = new Map();
  for (const c of natural) {
    if (!bySuit.has(c.suit)) bySuit.set(c.suit, []);
    bySuit.get(c.suit).push(c);
  }

  const melds = [];
  const seen = new Set();
  for (const [, group] of bySuit) {
    for (const valueMap of [RANK_VALUE_LOW, RANK_VALUE_HIGH]) {
      const byValue = new Map();
      for (const c of group) {
        const v = valueMap[c.rank];
        if (!byValue.has(v)) byValue.set(v, []);
        byValue.get(v).push(c);
      }
      const minV = 1;
      const maxV = 14;
      for (let start = minV; start <= maxV; start++) {
        for (const size of [3, 4]) {
          const end = start + size - 1;
          if (end > maxV) continue;
          const slots = [];
          let gaps = 0;
          let feasible = true;
          for (let v = start; v <= end; v++) {
            const options = byValue.get(v) || [];
            if (options.length === 0) {
              gaps++;
            }
            slots.push(options);
          }
          if (gaps > jokerPool.length) feasible = false;
          if (!feasible) continue;
          // Choose one natural card per non-empty slot (cartesian product), and any combo of
          // jokers of size `gaps` from the pool.
          const naturalChoiceLists = slots.filter((s) => s.length > 0);
          const naturalCombos = cartesian(naturalChoiceLists);
          const jokerCombos = combinations(jokerPool, gaps);
          for (const nc of naturalCombos) {
            for (const jc of jokerCombos) {
              const ids = [...nc.map((c) => c.id), ...jc.map((c) => c.id)].sort();
              const key = ids.join(',');
              if (seen.has(key)) continue;
              seen.add(key);
              melds.push({ ids, type: 'sequence', pure: gaps === 0 });
            }
          }
        }
      }
    }
  }
  return melds;
}

function cartesian(lists) {
  return lists.reduce(
    (acc, list) => acc.flatMap((combo) => list.map((item) => [...combo, item])),
    [[]]
  );
}

// Exact-cover backtracking: partition all card ids into melds (three of size 3, one of size 4),
// with at least two sequence melds, at least one of which is pure.
function solveExactCover(cardIds, melds) {
  const idToMelds = new Map();
  for (const id of cardIds) idToMelds.set(id, []);
  for (const meld of melds) {
    for (const id of meld.ids) {
      if (idToMelds.has(id)) idToMelds.get(id).push(meld);
    }
  }

  const remaining = new Set(cardIds);
  const chosen = [];

  function backtrack() {
    if (remaining.size === 0) {
      const sequenceCount = chosen.filter((m) => m.type === 'sequence').length;
      const pureCount = chosen.filter((m) => m.type === 'sequence' && m.pure).length;
      return sequenceCount >= 2 && pureCount >= 1;
    }
    const nextId = remaining.values().next().value;
    const candidates = idToMelds.get(nextId) || [];
    for (const meld of candidates) {
      if (!meld.ids.every((id) => remaining.has(id))) continue;
      for (const id of meld.ids) remaining.delete(id);
      chosen.push(meld);
      if (backtrack()) return true;
      chosen.pop();
      for (const id of meld.ids) remaining.add(id);
    }
    return false;
  }

  const ok = backtrack();
  return ok ? chosen.slice() : null;
}

// Validates whether `cards` (must be exactly 13) can be declared as a winning hand.
function validateDeclaration(cards, wildcardRank) {
  if (cards.length !== 13) {
    return { valid: false, reason: 'A declared hand must have exactly 13 cards.' };
  }
  const setMelds = buildSetMelds(cards, wildcardRank);
  const sequenceMelds = buildSequenceMelds(cards, wildcardRank);
  const melds = [...setMelds, ...sequenceMelds];
  const cardIds = cards.map((c) => c.id);
  const solution = solveExactCover(cardIds, melds);
  if (!solution) {
    return { valid: false, reason: 'No valid grouping into sets/sequences with a pure sequence was found.' };
  }
  return { valid: true, groups: solution.map((m) => ({ type: m.type, pure: !!m.pure, ids: m.ids })) };
}

// Best-effort grouping used for scoring a losing hand: maximize points saved by grouping into
// melds greedily is unnecessary for scoring rummy (ungrouped cards count at face value), so
// scoring just sums card points directly. Exposed for potential future UI "auto arrange" use.
function bestArrangement(cards, wildcardRank) {
  const setMelds = buildSetMelds(cards, wildcardRank);
  const sequenceMelds = buildSequenceMelds(cards, wildcardRank);
  const melds = [...setMelds, ...sequenceMelds].sort((a, b) => b.ids.length - a.ids.length);
  const used = new Set();
  const groups = [];
  for (const meld of melds) {
    if (meld.ids.some((id) => used.has(id))) continue;
    meld.ids.forEach((id) => used.add(id));
    groups.push(meld);
  }
  return groups;
}

module.exports = { isWild, validateDeclaration, bestArrangement, buildSetMelds, buildSequenceMelds };
