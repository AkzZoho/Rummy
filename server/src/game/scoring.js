const { isWild, buildSetMelds, buildSequenceMelds } = require('./validator');

const MAX_HAND_POINTS = 80;
const FIRST_DROP_PENALTY = 20;
const MIDDLE_DROP_PENALTY = 40;
const WRONG_DECLARE_PENALTY = 80;

function cardPoints(card, wildcardRank) {
  if (isWild(card, wildcardRank)) return 0;
  if (card.rank === 'A') return 10;
  if (['J', 'Q', 'K'].includes(card.rank)) return 10;
  return parseInt(card.rank, 10);
}

// Finds the subset of non-overlapping melds that covers the most points, so the remaining
// (ungrouped) cards score as low as possible for the losing player.
function minLeftoverPoints(cards, wildcardRank) {
  const ids = cards.map((c) => c.id);
  const idIndex = new Map(ids.map((id, i) => [id, i]));
  const pointsById = new Map(cards.map((c) => [c.id, cardPoints(c, wildcardRank)]));
  const totalPoints = cards.reduce((sum, c) => sum + pointsById.get(c.id), 0);

  const melds = [...buildSetMelds(cards, wildcardRank), ...buildSequenceMelds(cards, wildcardRank)];
  const meldMasks = melds.map((m) => {
    let mask = 0;
    let points = 0;
    for (const id of m.ids) {
      const idx = idIndex.get(id);
      mask |= 1 << idx;
      points += pointsById.get(id);
    }
    return { mask, points };
  });

  const memo = new Map();
  function bestCovered(usedMask) {
    if (memo.has(usedMask)) return memo.get(usedMask);
    let best = 0;
    for (const { mask, points } of meldMasks) {
      if ((mask & usedMask) !== 0) continue;
      const candidate = points + bestCovered(usedMask | mask);
      if (candidate > best) best = candidate;
    }
    memo.set(usedMask, best);
    return best;
  }

  const covered = bestCovered(0);
  return Math.max(0, totalPoints - covered);
}

function scoreLosingHand(cards, wildcardRank) {
  return Math.min(MAX_HAND_POINTS, minLeftoverPoints(cards, wildcardRank));
}

module.exports = {
  cardPoints,
  scoreLosingHand,
  MAX_HAND_POINTS,
  FIRST_DROP_PENALTY,
  MIDDLE_DROP_PENALTY,
  WRONG_DECLARE_PENALTY,
};
