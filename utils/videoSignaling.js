module.exports = function registerVideoSignaling(io) {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on('join-room', ({ roomId, userName }) => {
      socket.join(roomId);
      socket.to(roomId).emit('user-joined', { socketId: socket.id, userName });

      socket.on('disconnect', () => {
        socket.to(roomId).emit('user-left', { socketId: socket.id });
      });
    });

    socket.on('offer', ({ roomId, offer }) => {
      socket.to(roomId).emit('offer', { offer, socketId: socket.id });
    });

    socket.on('answer', ({ roomId, answer }) => {
      socket.to(roomId).emit('answer', { answer, socketId: socket.id });
    });

    socket.on('ice-candidate', ({ roomId, candidate }) => {
      socket.to(roomId).emit('ice-candidate', { candidate, socketId: socket.id });
    });

    socket.on('toggle-media', ({ roomId, audio, video }) => {
      socket.to(roomId).emit('peer-toggle-media', { socketId: socket.id, audio, video });
    });

    socket.on('end-call', ({ roomId }) => {
      io.to(roomId).emit('call-ended', { socketId: socket.id });
    });
  });
};