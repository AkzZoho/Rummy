const SUITS = ['S', 'H', 'D', 'C'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Low ordering treats Ace as 1 (A-2-3 ... valid), high ordering treats Ace as 14 (Q-K-A valid).
// Sequences never wrap (K-A-2 is invalid), so we search both orderings independently.
const RANK_VALUE_LOW = Object.fromEntries(RANKS.map((r, i) => [r, i + 1]));
const RANK_VALUE_HIGH = Object.fromEntries(RANKS.map((r, i) => [r, i === 0 ? 14 : i + 1]));

function buildDeck(deckCount = 2) {
  const cards = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${suit}${rank}-${d}`, suit, rank, isPrintedJoker: false });
      }
    }
    // Two printed jokers per deck, as in a standard physical deck.
    cards.push({ id: `PJ-${d}-0`, suit: 'JOKER', rank: 'JOKER', isPrintedJoker: true });
    cards.push({ id: `PJ-${d}-1`, suit: 'JOKER', rank: 'JOKER', isPrintedJoker: true });
  }
  return cards;
}

function shuffle(array) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = { SUITS, RANKS, RANK_VALUE_LOW, RANK_VALUE_HIGH, buildDeck, shuffle };
