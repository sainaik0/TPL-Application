let ioInstance = null;

function initScoreSocket(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    socket.on('join:match', (matchId) => {
      if (matchId) {
        socket.join(`match:${matchId}`);
      }
    });

    socket.on('leave:match', (matchId) => {
      if (matchId) {
        socket.leave(`match:${matchId}`);
      }
    });
  });
}

function emitMatchUpdate(matchId, payload) {
  if (!ioInstance) return;
  ioInstance.to(`match:${matchId}`).emit('score:update', payload);
  ioInstance.emit('live:update', payload);
}

function emitMatchStatusChanged(payload) {
  if (!ioInstance) return;
  ioInstance.emit('match:status', payload);
}

function emitPointsUpdate(tournamentId, standings) {
  if (!ioInstance) return;
  ioInstance.emit('points:update', { tournamentId, standings });
}

module.exports = {
  initScoreSocket,
  emitMatchUpdate,
  emitMatchStatusChanged,
  emitPointsUpdate,
};
