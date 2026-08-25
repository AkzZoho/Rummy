const assert = require('assert');
const { validateDeclaration } = require('../src/game/validator');

function card(suit, rank, d = 0) {
  return { id: `${suit}${rank}-${d}`, suit, rank, isPrintedJoker: false };
}
function printedJoker(n) {
  return { id: `PJ-${n}`, suit: 'JOKER', rank: 'JOKER', isPrintedJoker: true };
}

// 1. Fully valid hand, no jokers needed: two pure sequences + a set of 3 + a set of 4.
{
  const hand = [
    card('S', 'A'), card('S', '2'), card('S', '3'),
    card('H', '4'), card('H', '5'), card('H', '6'),
    card('S', '7'), card('H', '7'), card('D', '7'),
    card('S', '8'), card('H', '8'), card('D', '8'), card('C', '8'),
  ];
  const result = validateDeclaration(hand, 'K');
  assert.strictEqual(result.valid, true, 'expected valid hand: ' + result.reason);
  console.log('PASS: fully natural valid hand');
}

// 2. Invalid hand: no pure sequence at all (should fail).
{
  const hand = [
    card('S', '7'), card('H', '7'), card('D', '7'),
    card('S', '9'), card('H', '9'), card('D', '9'),
    card('S', 'J'), card('H', 'J'), card('D', 'J'),
    card('S', 'Q'), card('H', 'Q'), card('D', 'Q'), card('C', 'Q'),
  ];
  const result = validateDeclaration(hand, 'K');
  assert.strictEqual(result.valid, false, 'expected invalid hand (no sequence at all)');
  console.log('PASS: rejects hand with zero sequences');
}

// 3. Valid hand using printed joker + wildcard-rank card to complete melds.
{
  const finalHand = [
    card('S', 'A'), card('S', '2'), card('S', '3'),
    card('H', '4'), card('H', '5'), printedJoker(0),
    card('D', '9'), card('D', '10'), card('D', 'J'),
    card('C', '5'), card('S', '5'), card('D', '5'), card('H', '5'),
  ];
  assert.strictEqual(finalHand.length, 13);
  const result = validateDeclaration(finalHand, '5');
  assert.strictEqual(result.valid, true, 'expected valid hand with joker fill: ' + result.reason);
  console.log('PASS: valid hand using printed joker + wildcard-rank set');
}

// 4. Wrong count.
{
  const result = validateDeclaration([card('S', 'A')], 'K');
  assert.strictEqual(result.valid, false);
  console.log('PASS: rejects wrong card count');
}

console.log('All validator tests passed.');
