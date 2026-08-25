import React, { useMemo, useState } from 'react';
import Card from './Card.jsx';

const RANK_ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUIT_ORDER = ['S', 'H', 'D', 'C'];

function sortHand(hand) {
  return [...hand].sort((a, b) => {
    if (a.isPrintedJoker !== b.isPrintedJoker) return a.isPrintedJoker ? 1 : -1;
    if (a.suit !== b.suit) return SUIT_ORDER.indexOf(a.suit) - SUIT_ORDER.indexOf(b.suit);
    return RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank);
  });
}

export default function GameTable({ state, clientId, actions }) {
  const [selectedId, setSelectedId] = useState(null);
  const [sorted, setSorted] = useState(true);
  const [error, setError] = useState('');

  const hand = useMemo(() => (sorted ? sortHand(state.myHand) : state.myHand), [state.myHand, sorted]);

  const isMyTurn = state.turnPlayerId === clientId;
  const iHaveDrawn = isMyTurn && !!state.pendingCard;
  const me = state.players.find((p) => p.id === clientId);
  const isFinished = state.state === 'finished';

  function isWild(card) {
    return card.isPrintedJoker || card.rank === state.wildcardRank;
  }

  function runAction(fn) {
    setError('');
    try {
      fn();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="game-table">
      <div className="table-header">
        <div>
          Room <strong>{state.roomId}</strong> · Wildcard rank:{' '}
          <strong>{state.wildcardRank || '-'}</strong>
        </div>
        {!isFinished && (
          <button className="link-btn" onClick={() => actions.drop()}>
            Drop
          </button>
        )}
      </div>

      <div className="opponents">
        {state.players
          .filter((p) => p.id !== clientId)
          .map((p) => (
            <div key={p.id} className={`opponent ${state.turnPlayerId === p.id ? 'active-turn' : ''}`}>
              <div className="opponent-name">
                {p.name} {p.hasDropped && <span className="tag offline">out</span>}
                {!p.connected && <span className="tag offline">offline</span>}
              </div>
              <div className="opponent-cards">
                {Array.from({ length: Math.min(p.cardCount, 13) }).map((_, i) => (
                  <Card key={i} faceDown small />
                ))}
              </div>
              <div className="opponent-score">score: {p.score}</div>
            </div>
          ))}
      </div>

      <div className="center-piles">
        <div
          className={`pile closed ${isMyTurn && !state.pendingCard ? 'clickable' : ''}`}
          onClick={() => isMyTurn && !state.pendingCard && runAction(actions.drawClosed)}
        >
          <Card faceDown />
          <div className="pile-label">Deck ({state.closedCount})</div>
        </div>
        <div
          className={`pile open ${isMyTurn && !state.pendingCard && state.discardTop ? 'clickable' : ''}`}
          onClick={() => isMyTurn && !state.pendingCard && state.discardTop && runAction(actions.drawOpen)}
        >
          <Card card={state.discardTop} wild={state.discardTop && isWild(state.discardTop)} />
          <div className="pile-label">Discard</div>
        </div>
        <div className="turn-indicator">
          {isFinished
            ? 'Round finished'
            : isMyTurn
            ? state.pendingCard
              ? 'Select a card, then Discard or Declare'
              : 'Your turn - draw a card'
            : `Waiting for ${state.players.find((p) => p.id === state.turnPlayerId)?.name || '...'}`}
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {isFinished && (
        <div className="results">
          <h3>
            {state.winnerId === clientId
              ? 'You won this round! 🎉'
              : `${state.players.find((p) => p.id === state.winnerId)?.name || 'A player'} won this round.`}
          </h3>
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Round score</th>
              </tr>
            </thead>
            <tbody>
              {state.players.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {me?.id === state.hostId && (
            <button className="primary" onClick={actions.playAgain}>
              Play Again
            </button>
          )}
        </div>
      )}

      <div className="my-hand-section">
        <div className="hand-toolbar">
          <span>Your hand ({hand.length})</span>
          <button className="link-btn" onClick={() => setSorted((s) => !s)}>
            {sorted ? 'Unsort' : 'Sort'}
          </button>
        </div>
        <div className="my-hand">
          {hand.map((card) => (
            <Card
              key={card.id}
              card={card}
              wild={isWild(card)}
              selected={selectedId === card.id}
              onClick={() => iHaveDrawn && setSelectedId(card.id === selectedId ? null : card.id)}
            />
          ))}
        </div>
        {iHaveDrawn && (
          <div className="hand-actions">
            <button
              disabled={!selectedId}
              onClick={() =>
                runAction(() => {
                  actions.discard(selectedId);
                  setSelectedId(null);
                })
              }
            >
              Discard
            </button>
            <button
              className="primary"
              disabled={!selectedId}
              onClick={() =>
                runAction(() => {
                  actions.declare(selectedId);
                  setSelectedId(null);
                })
              }
            >
              Declare
            </button>
          </div>
        )}
      </div>

      <div className="log">
        {state.log.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
    </div>
  );
}
