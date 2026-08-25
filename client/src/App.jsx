import React, { useEffect, useState, useCallback } from 'react';
import { socket, getClientId } from './socket.js';
import Landing from './components/Landing.jsx';
import RoomLobby from './components/RoomLobby.jsx';
import GameTable from './components/GameTable.jsx';

const clientId = getClientId();

export default function App() {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    function onState(s) {
      setState(s);
    }
    function onError(msg) {
      setError(msg);
      setTimeout(() => setError(''), 4000);
    }
    function onConnect() {
      setConnected(true);
    }
    function onDisconnect() {
      setConnected(false);
    }

    socket.on('room:state', onState);
    socket.on('game:error', onError);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    const savedRoomId = sessionStorage.getItem('rummy_room_id');
    const savedName = localStorage.getItem('rummy_name');
    if (savedRoomId && savedName) {
      socket.emit('room:join', { clientId, name: savedName, roomId: savedRoomId }, (res) => {
        if (!res.ok) sessionStorage.removeItem('rummy_room_id');
      });
    }

    return () => {
      socket.off('room:state', onState);
      socket.off('game:error', onError);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  const createRoom = useCallback((name) => {
    socket.emit('room:create', { clientId, name }, (res) => {
      if (res.ok) sessionStorage.setItem('rummy_room_id', res.roomId);
      else setError(res.error);
    });
  }, []);

  const joinRoom = useCallback((name, roomId) => {
    socket.emit('room:join', { clientId, name, roomId }, (res) => {
      if (res.ok) sessionStorage.setItem('rummy_room_id', res.roomId);
      else setError(res.error);
    });
  }, []);

  const leaveRoom = useCallback(() => {
    sessionStorage.removeItem('rummy_room_id');
    setState(null);
    socket.disconnect();
    socket.connect();
  }, []);

  const roomId = state?.roomId;
  const actions = {
    start: () => socket.emit('game:start', { roomId }),
    drawClosed: () => socket.emit('game:drawClosed', { roomId, clientId }),
    drawOpen: () => socket.emit('game:drawOpen', { roomId, clientId }),
    discard: (cardId) => socket.emit('game:discard', { roomId, clientId, cardId }),
    declare: (cardId) => socket.emit('game:declare', { roomId, clientId, cardId }),
    drop: () => socket.emit('game:drop', { roomId, clientId }),
    playAgain: () => socket.emit('game:playAgain', { roomId }),
  };

  return (
    <div className="app">
      {!connected && <div className="banner">Reconnecting to server...</div>}
      {error && !state && <div className="error floating">{error}</div>}
      {!state && <Landing onCreate={createRoom} onJoin={joinRoom} error={error} />}
      {state && state.state === 'lobby' && (
        <RoomLobby state={state} clientId={clientId} onStart={actions.start} onLeave={leaveRoom} />
      )}
      {state && state.state !== 'lobby' && <GameTable state={state} clientId={clientId} actions={actions} />}
    </div>
  );
}
