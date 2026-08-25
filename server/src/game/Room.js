const { buildDeck, shuffle, RANKS } = require('./deck');
const { validateDeclaration } = require('./validator');
const {
  scoreLosingHand,
  FIRST_DROP_PENALTY,
  MIDDLE_DROP_PENALTY,
  WRONG_DECLARE_PENALTY,
} = require('./scoring');

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;

let roomCounter = 0;
function generateRoomCode() {
  roomCounter += 1;
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += letters[Math.floor(Math.random() * letters.length)];
  return code;
}

class Room {
  constructor(hostId, hostName) {
    this.id = generateRoomCode();
    this.players = [];
    this.state = 'lobby'; // lobby | playing | finished
    this.deck = [];
    this.discardPile = [];
    this.wildcardRank = null;
    this.wildcardIndicator = null;
    this.turnIndex = 0;
    this.pendingCard = null; // card drawn this turn, awaiting discard/declare
    this.pendingSource = null; // 'closed' | 'open'
    this.log = [];
    this.addPlayer(hostId, hostName);
    this.hostId = hostId;
  }

  addPlayer(id, name) {
    if (this.state !== 'lobby') throw new Error('Game already in progress.');
    if (this.players.length >= MAX_PLAYERS) throw new Error('Room is full.');
    if (this.players.some((p) => p.id === id)) return;
    this.players.push({
      id,
      name: name || `Player${this.players.length + 1}`,
      hand: [],
      connected: true,
      hasDropped: false,
      dropType: null,
      hasDrawnEver: false,
      score: 0,
      isReady: true,
    });
  }

  removePlayer(id) {
    const player = this.players.find((p) => p.id === id);
    if (!player) return;
    if (this.state === 'lobby') {
      this.players = this.players.filter((p) => p.id !== id);
    } else {
      player.connected = false;
    }
  }

  get activePlayers() {
    return this.players.filter((p) => !p.hasDropped);
  }

  currentPlayer() {
    return this.players[this.turnIndex];
  }

  canStart() {
    return this.state === 'lobby' && this.players.length >= MIN_PLAYERS;
  }

  startGame() {
    if (!this.canStart()) throw new Error('Need at least 2 players to start.');
    this.deck = shuffle(buildDeck(2));
    this.discardPile = [];
    this.state = 'playing';
    this.turnIndex = 0;
    this.pendingCard = null;
    this.pendingSource = null;

    for (const p of this.players) {
      p.hand = [];
      p.hasDropped = false;
      p.dropType = null;
      p.hasDrawnEver = false;
    }

    for (let round = 0; round < 13; round++) {
      for (const p of this.players) {
        p.hand.push(this.deck.pop());
      }
    }

    this.wildcardIndicator = this.deck.pop();
    this.wildcardRank = this.wildcardIndicator.isPrintedJoker
      ? RANKS[Math.floor(Math.random() * RANKS.length)]
      : this.wildcardIndicator.rank;

    this.discardPile.push(this.deck.pop());
    this.log = [`Game started. Wildcard rank: ${this.wildcardRank}`];
  }

  reshuffleDiscardIntoDeck() {
    if (this.deck.length > 0) return;
    if (this.discardPile.length <= 1) return;
    const top = this.discardPile.pop();
    this.deck = shuffle(this.discardPile);
    this.discardPile = [top];
    this.log.push('Closed deck was empty: reshuffled discard pile.');
  }

  assertTurn(playerId) {
    const player = this.currentPlayer();
    if (!player || player.id !== playerId) throw new Error('Not your turn.');
    return player;
  }

  drawFromClosed(playerId) {
    const player = this.assertTurn(playerId);
    if (this.pendingCard) throw new Error('Already drew a card this turn.');
    this.reshuffleDiscardIntoDeck();
    if (this.deck.length === 0) throw new Error('No cards left to draw.');
    const card = this.deck.pop();
    player.hand.push(card);
    player.hasDrawnEver = true;
    this.pendingCard = card;
    this.pendingSource = 'closed';
    return card;
  }

  drawFromOpen(playerId) {
    const player = this.assertTurn(playerId);
    if (this.pendingCard) throw new Error('Already drew a card this turn.');
    if (this.discardPile.length === 0) throw new Error('Discard pile is empty.');
    const card = this.discardPile.pop();
    player.hand.push(card);
    player.hasDrawnEver = true;
    this.pendingCard = card;
    this.pendingSource = 'open';
    return card;
  }

  discard(playerId, cardId) {
    const player = this.assertTurn(playerId);
    if (!this.pendingCard) throw new Error('Draw a card before discarding.');
    const idx = player.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) throw new Error('Card not in hand.');
    const [card] = player.hand.splice(idx, 1);
    this.discardPile.push(card);
    this.pendingCard = null;
    this.pendingSource = null;
    this.advanceTurn();
    return card;
  }

  declare(playerId, cardIdToDiscard) {
    const player = this.assertTurn(playerId);
    if (!this.pendingCard) throw new Error('Draw a card before declaring.');
    if (player.hand.length !== 14) throw new Error('Unexpected hand size for declare.');

    const idx = player.hand.findIndex((c) => c.id === cardIdToDiscard);
    if (idx === -1) throw new Error('Card to set aside not in hand.');
    const finalHand = player.hand.filter((c) => c.id !== cardIdToDiscard);

    const result = validateDeclaration(finalHand, this.wildcardRank);

    if (!result.valid) {
      // Wrong declare: the turn is forfeited and the player takes the wrong-show penalty,
      // but their cards (including the pending draw) stay in hand for the rest of the round.
      this.pendingCard = null;
      this.pendingSource = null;
      player.hasDropped = true;
      player.dropType = 'wrong-declare';
      this.log.push(`${player.name} made an invalid declare and is out of the round.`);
      this.advanceTurn();

      const remaining = this.activePlayers;
      if (remaining.length === 1) {
        this.state = 'finished';
        this.winnerId = remaining[0].id;
        this.finalGroups = null;
        this.log.push(`${remaining[0].name} wins - everyone else is out.`);
        this.computeScores(remaining[0].id);
      }
      throw new Error('Invalid hand: ' + result.reason);
    }

    this.pendingCard = null;
    this.pendingSource = null;
    player.hand = finalHand;
    this.state = 'finished';
    this.winnerId = playerId;
    this.finalGroups = result.groups;
    this.log.push(`${player.name} declared and won!`);
    return this.computeScores(playerId);
  }

  // Called after a winning declare (or all-but-one dropped) to compute round scores.
  computeScores(winnerId) {
    const scores = {};
    for (const p of this.players) {
      if (p.id === winnerId) {
        scores[p.id] = 0;
      } else if (p.hasDropped) {
        if (p.dropType === 'first') scores[p.id] = FIRST_DROP_PENALTY;
        else if (p.dropType === 'wrong-declare') scores[p.id] = WRONG_DECLARE_PENALTY;
        else scores[p.id] = MIDDLE_DROP_PENALTY;
      } else {
        scores[p.id] = scoreLosingHand(p.hand, this.wildcardRank);
      }
      p.score += scores[p.id];
    }
    return scores;
  }

  drop(playerId) {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) throw new Error('Player not found.');
    if (player.hasDropped) throw new Error('Already dropped.');
    player.hasDropped = true;
    player.dropType = player.hasDrawnEver ? 'middle' : 'first';
    this.log.push(`${player.name} dropped (${player.dropType}).`);

    if (this.currentPlayer() && this.currentPlayer().id === playerId) {
      this.pendingCard = null;
      this.pendingSource = null;
      this.advanceTurn();
    }

    const remaining = this.activePlayers;
    if (remaining.length === 1) {
      this.state = 'finished';
      this.winnerId = remaining[0].id;
      this.finalGroups = null;
      this.log.push(`${remaining[0].name} wins - everyone else dropped.`);
      return this.computeScores(remaining[0].id);
    }
    return null;
  }

  advanceTurn() {
    const n = this.players.length;
    for (let i = 1; i <= n; i++) {
      const idx = (this.turnIndex + i) % n;
      if (!this.players[idx].hasDropped && this.players[idx].connected) {
        this.turnIndex = idx;
        return;
      }
    }
  }

  publicPlayer(p) {
    return {
      id: p.id,
      name: p.name,
      cardCount: p.hand.length,
      connected: p.connected,
      hasDropped: p.hasDropped,
      score: p.score,
      isReady: p.isReady,
    };
  }

  stateFor(playerId) {
    const me = this.players.find((p) => p.id === playerId);
    return {
      roomId: this.id,
      hostId: this.hostId,
      state: this.state,
      players: this.players.map((p) => this.publicPlayer(p)),
      turnPlayerId: this.state === 'playing' ? this.currentPlayer().id : null,
      wildcardRank: this.state === 'lobby' ? null : this.wildcardRank,
      discardTop: this.discardPile[this.discardPile.length - 1] || null,
      closedCount: this.deck.length,
      myHand: me ? me.hand : [],
      pendingCard: me && this.pendingCard && this.currentPlayer().id === playerId ? this.pendingCard : null,
      pendingSource: this.pendingSource,
      winnerId: this.winnerId || null,
      finalGroups: this.finalGroups || null,
      log: this.log.slice(-20),
    };
  }
}

module.exports = { Room, MIN_PLAYERS, MAX_PLAYERS };
