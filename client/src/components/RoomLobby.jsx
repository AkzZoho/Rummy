import React from 'react';

export default function RoomLobby({ state, clientId, onStart, onLeave }) {
  const isHost = state.hostId === clientId;
  return (
    <div className="lobby-room">
      <h2>Room code: <span className="room-code">{state.roomId}</span></h2>
      <p>Share this code with friends so they can join.</p>
      <ul className="player-list">
        {state.players.map((p) => (
          <li key={p.id}>
            {p.name} {p.id === state.hostId && <span className="tag">host</span>}{' '}
            {p.id === clientId && <span className="tag">you</span>}
            {!p.connected && <span className="tag offline">offline</span>}
          </li>
        ))}
      </ul>
      <p className="hint">
        {state.players.length < 2
          ? 'Waiting for at least one more player...'
          : `${state.players.length} players ready.`}
      </p>
      <div className="landing-actions">
        {isHost && (
          <button className="primary" disabled={state.players.length < 2} onClick={onStart}>
            Start Game
          </button>
        )}
        <button onClick={onLeave}>Leave</button>
      </div>
    </div>
  );
}
