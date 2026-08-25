import React from 'react';

const SUIT_SYMBOLS = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RED_SUITS = new Set(['H', 'D']);

export default function Card({ card, selected, wild, faceDown, onClick, small }) {
  if (!card) {
    return <div className={`card placeholder ${small ? 'small' : ''}`} />;
  }
  if (faceDown) {
    return <div className={`card face-down ${small ? 'small' : ''}`} onClick={onClick} />;
  }
  const isJoker = card.isPrintedJoker;
  const red = RED_SUITS.has(card.suit);
  return (
    <div
      className={`card ${red ? 'red' : 'black'} ${selected ? 'selected' : ''} ${wild ? 'wild' : ''} ${
        small ? 'small' : ''
      } ${isJoker ? 'joker' : ''}`}
      onClick={onClick}
      title={wild ? 'Wild joker' : ''}
    >
      {isJoker ? (
        <span className="joker-label">JOKER</span>
      ) : (
        <>
          <span className="rank">{card.rank}</span>
          <span className="suit">{SUIT_SYMBOLS[card.suit]}</span>
        </>
      )}
      {wild && !isJoker && <span className="wild-badge">★</span>}
    </div>
  );
}
