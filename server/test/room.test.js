const assert = require('assert');
const { Room } = require('../src/game/Room');

// Basic lobby -> deal -> draw -> discard -> turn advance flow.
{
  const room = new Room('p1', 'Alice');
  room.addPlayer('p2', 'Bob');
  room.addPlayer('p3', 'Carol');
  assert.ok(room.canStart());
  room.startGame();

  assert.strictEqual(room.players.every((p) => p.hand.length === 13), true);
  assert.strictEqual(room.discardPile.length, 1);
  assert.ok(room.wildcardRank);

  const current = room.currentPlayer();
  room.drawFromClosed(current.id);
  assert.strictEqual(current.hand.length, 14);
  const discardCard = current.hand[0];
  room.discard(current.id, discardCard.id);
  assert.strictEqual(current.hand.length, 13);
  assert.notStrictEqual(room.currentPlayer().id, current.id);
  console.log('PASS: deal/draw/discard/turn-advance flow');
}

// Drop handling: first drop penalty, then game ends when only one player remains.
{
  const room = new Room('p1', 'Alice');
  room.addPlayer('p2', 'Bob');
  room.startGame();
  const dropper = room.players[0];
  const scores = room.drop(dropper.id);
  assert.strictEqual(dropper.dropType, 'first');
  assert.strictEqual(room.state, 'finished');
  assert.ok(scores);
  assert.strictEqual(scores[dropper.id], 20);
  console.log('PASS: drop ends game and scores correctly');
}

// Timing sanity check for validateDeclaration under a joker-heavy hand.
{
  const { validateDeclaration } = require('../src/game/validator');
  function card(suit, rank, d = 0) {
    return { id: `${suit}${rank}-${d}`, suit, rank, isPrintedJoker: false };
  }
  function printedJoker(n) {
    return { id: `PJ-${n}`, suit: 'JOKER', rank: 'JOKER', isPrintedJoker: true };
  }
  const hand = [
    card('S', '5'), card('H', '5'), card('D', '5'), card('C', '5'),
    printedJoker(0), printedJoker(1), printedJoker(2), printedJoker(3),
    card('S', 'A'), card('S', '2'), card('S', '3'),
    card('H', '9'), card('H', '10'),
  ];
  assert.strictEqual(hand.length, 13);
  const start = Date.now();
  const result = validateDeclaration(hand, '5');
  const elapsed = Date.now() - start;
  console.log('joker-heavy validateDeclaration:', result.valid, result.reason, `${elapsed}ms`);
  assert.ok(elapsed < 3000, 'validateDeclaration should be fast even with many jokers');
}

console.log('All room tests passed.');
