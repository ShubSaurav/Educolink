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
});

httpServer.listen(port, () => {
  console.log(`EducoLink backend running on http://localhost:${port}`);
  console.log(`Socket.IO enabled for whiteboard rooms`);
});
