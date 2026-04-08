import dotenv from 'dotenv';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';

dotenv.config();

const { default: app } = await import('./src/app.js');

const port = Number(process.env.PORT || 5001);
const httpServer = http.createServer(app);

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Socket origin blocked by CORS policy'));
    },
    credentials: true,
  },
});

const roomSnapshots = new Map();
const videoRooms = new Map(); // roomId → Set of { socketId, userName, peerId }

const sanitizeRoomId = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9_-]/g, '')
  .slice(0, 24) || 'studio';

const pruneSnapshots = () => {
  const maxRooms = 100;
  if (roomSnapshots.size <= maxRooms) {
    return;
  }

  const sorted = [...roomSnapshots.entries()].sort((a, b) => a[1].updatedAt - b[1].updatedAt);
  const toDrop = sorted.slice(0, roomSnapshots.size - maxRooms);
  toDrop.forEach(([roomId]) => roomSnapshots.delete(roomId));
};

io.on('connection', (socket) => {
  socket.on('whiteboard:join', (payload = {}) => {
    const roomId = sanitizeRoomId(payload.roomId);
    const previousRoom = socket.data.roomId;
    if (previousRoom) {
      socket.leave(previousRoom);
    }

    socket.join(roomId);
    socket.data.roomId = roomId;

    const snapshot = roomSnapshots.get(roomId);
    if (snapshot?.dataUrl) {
      socket.emit('whiteboard:snapshot', { roomId, dataUrl: snapshot.dataUrl });
    }
  });

  socket.on('whiteboard:snapshot', (payload = {}) => {
    const roomId = sanitizeRoomId(payload.roomId || socket.data.roomId);
    const dataUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl : '';

    if (!roomId || !dataUrl.startsWith('data:image/png;base64,')) {
      return;
    }

    // Guard against unbounded payloads from malformed clients.
    if (dataUrl.length > 10_000_000) {
      return;
    }

    roomSnapshots.set(roomId, { dataUrl, updatedAt: Date.now() });
    pruneSnapshots();

    socket.to(roomId).emit('whiteboard:snapshot', { roomId, dataUrl });
  });

  // ── Video Room Signaling ──

  socket.on('room:join', (payload = {}) => {
    const roomId = sanitizeRoomId(payload.roomId);
    const userName = String(payload.userName || 'Anonymous').slice(0, 40);
    if (!roomId) return;

    socket.join(`video:${roomId}`);
    socket.data.videoRoom = roomId;
    socket.data.userName = userName;

    if (!videoRooms.has(roomId)) videoRooms.set(roomId, new Map());
    const room = videoRooms.get(roomId);
    room.set(socket.id, { socketId: socket.id, userName });

    // Tell the joiner about existing participants
    const existingPeers = [...room.values()].filter((p) => p.socketId !== socket.id);
    socket.emit('room:peers', { peers: existingPeers });

    // Tell everyone else about the new peer
    socket.to(`video:${roomId}`).emit('room:peer-joined', { socketId: socket.id, userName });
  });

  socket.on('room:offer', ({ to, offer }) => {
    if (!to || !offer) return;
    io.to(to).emit('room:offer', { from: socket.id, offer, userName: socket.data.userName });
  });

  socket.on('room:answer', ({ to, answer }) => {
    if (!to || !answer) return;
    io.to(to).emit('room:answer', { from: socket.id, answer });
  });

  socket.on('room:ice-candidate', ({ to, candidate }) => {
    if (!to || !candidate) return;
    io.to(to).emit('room:ice-candidate', { from: socket.id, candidate });
  });

  socket.on('room:chat', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    const text = String(payload.text || '').trim().slice(0, 2000);
    if (!text) return;
    io.in(`video:${roomId}`).emit('room:chat', {
      from: socket.id,
      userName: socket.data.userName || 'Anonymous',
      text,
      timestamp: Date.now(),
    });
  });

  socket.on('room:leave', () => {
    handleVideoDisconnect(socket);
  });

  socket.on('disconnect', () => {
    handleVideoDisconnect(socket);
  });
});

function handleVideoDisconnect(socket) {
  const roomId = socket.data.videoRoom;
  if (!roomId) return;
  const room = videoRooms.get(roomId);
  if (room) {
    room.delete(socket.id);
    if (room.size === 0) videoRooms.delete(roomId);
  }
  socket.to(`video:${roomId}`).emit('room:peer-left', { socketId: socket.id });
  socket.data.videoRoom = null;
}

httpServer.listen(port, () => {
  console.log(`EducoLink backend running on http://localhost:${port}`);
  console.log(`Socket.IO enabled for whiteboard rooms`);
});
