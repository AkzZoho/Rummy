import React, { useState } from 'react';

export default function Landing({ onCreate, onJoin, error }) {
  const [name, setName] = useState(localStorage.getItem('rummy_name') || '');
  const [roomCode, setRoomCode] = useState('');

  function saveName() {
    localStorage.setItem('rummy_name', name);
  }

  return (
    <div className="landing">
      <h1>🃏 Online Rummy</h1>
      <p className="subtitle">13-card Indian Rummy, played live with friends.</p>
      <div className="landing-card">
        <label>Your name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Akshay"
          maxLength={20}
        />

        <div className="landing-actions">
          <button
            className="primary"
            disabled={!name.trim()}
            onClick={() => {
              saveName();
              onCreate(name.trim());
            }}
          >
            Create Room
          </button>

          <div className="join-row">
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Room code"
              maxLength={4}
            />
            <button
              disabled={!name.trim() || roomCode.trim().length !== 4}
              onClick={() => {
                saveName();
                onJoin(name.trim(), roomCode.trim());
              }}
            >
              Join Room
            </button>
          </div>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
    </div>
  );
}
