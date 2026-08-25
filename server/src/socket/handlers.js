const { Room, MAX_PLAYERS } = require('../game/Room');

function registerHandlers(io) {
  const rooms = new Map(); // roomId -> Room
  const socketMeta = new Map(); // socket.id -> { roomId, clientId }
  const clientSockets = new Map(); // `${roomId}:${clientId}` -> socket.id

  function broadcastState(room) {
    for (const player of room.players) {
      const socketId = clientSockets.get(`${room.id}:${player.id}`);
      if (socketId) {
        io.to(socketId).emit('room:state', room.stateFor(player.id));
      }
    }
  }

  function withRoom(roomId, socket, cb) {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('game:error', 'Room not found.');
      return;
    }
    try {
      cb(room);
    } catch (err) {
      socket.emit('game:error', err.message);
      broadcastState(room);
    }
  }

  io.on('connection', (socket) => {
    socket.on('room:create', ({ clientId, name }, ack) => {
      try {
        const room = new Room(clientId, name);
        rooms.set(room.id, room);
        socketMeta.set(socket.id, { roomId: room.id, clientId });
        clientSockets.set(`${room.id}:${clientId}`, socket.id);
        ack && ack({ ok: true, roomId: room.id });
        broadcastState(room);
      } catch (err) {
        ack && ack({ ok: false, error: err.message });
      }
    });

    socket.on('room:join', ({ clientId, name, roomId }, ack) => {
      const room = rooms.get((roomId || '').toUpperCase());
      if (!room) {
        ack && ack({ ok: false, error: 'Room not found.' });
        return;
      }
      try {
        if (room.state !== 'lobby' && !room.players.some((p) => p.id === clientId)) {
          throw new Error('Game already in progress.');
        }
        if (room.players.length >= MAX_PLAYERS && !room.players.some((p) => p.id === clientId)) {
          throw new Error('Room is full.');
        }
        room.addPlayer(clientId, name);
        const player = room.players.find((p) => p.id === clientId);
        if (player) player.connected = true;
        socketMeta.set(socket.id, { roomId: room.id, clientId });
        clientSockets.set(`${room.id}:${clientId}`, socket.id);
        ack && ack({ ok: true, roomId: room.id });
        broadcastState(room);
      } catch (err) {
        ack && ack({ ok: false, error: err.message });
      }
    });

    socket.on('game:start', ({ roomId }) => {
      withRoom(roomId, socket, (room) => {
        room.startGame();
        broadcastState(room);
      });
    });

    socket.on('game:drawClosed', ({ roomId, clientId }) => {
      withRoom(roomId, socket, (room) => {
        room.drawFromClosed(clientId);
        broadcastState(room);
      });
    });

    socket.on('game:drawOpen', ({ roomId, clientId }) => {
      withRoom(roomId, socket, (room) => {
        room.drawFromOpen(clientId);
        broadcastState(room);
      });
    });

    socket.on('game:discard', ({ roomId, clientId, cardId }) => {
      withRoom(roomId, socket, (room) => {
        room.discard(clientId, cardId);
        broadcastState(room);
      });
    });

    socket.on('game:declare', ({ roomId, clientId, cardId }) => {
      withRoom(roomId, socket, (room) => {
        room.declare(clientId, cardId);
        broadcastState(room);
      });
    });

    socket.on('game:drop', ({ roomId, clientId }) => {
      withRoom(roomId, socket, (room) => {
        room.drop(clientId);
        broadcastState(room);
      });
    });

    socket.on('game:playAgain', ({ roomId }) => {
      withRoom(roomId, socket, (room) => {
        room.state = 'lobby';
        room.winnerId = null;
        room.finalGroups = null;
        broadcastState(room);
      });
    });

    socket.on('disconnect', () => {
      const meta = socketMeta.get(socket.id);
      if (!meta) return;
      const room = rooms.get(meta.roomId);
      socketMeta.delete(socket.id);
      if (!room) return;
      const player = room.players.find((p) => p.id === meta.clientId);
      if (player) player.connected = false;
      if (room.state === 'lobby') {
        room.removePlayer(meta.clientId);
      }
      if (room.players.length === 0 || room.players.every((p) => !p.connected)) {
        rooms.delete(room.id);
        return;
      }
      broadcastState(room);
    });
  });
}

module.exports = { registerHandlers };
