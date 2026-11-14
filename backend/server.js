import dotenv from 'dotenv';
import http from 'http';
import { randomUUID } from 'crypto';
import { Server as SocketIOServer } from 'socket.io';
import { verifyToken } from './src/lib/token.js';
import { findUserById, upsertSessionLog, findSessionLogById } from './src/lib/db.js';
import { startKeepAliveService } from './src/lib/keepAlive.js';

dotenv.config();

// Improve visibility for startup errors: log unhandled rejections and exceptions
process.on('unhandledRejection', (reason, promise) => {
  try {
    console.error('UNHANDLED_REJECTION:', reason && reason.stack ? reason.stack : reason);
  } catch (e) {
    console.error('UNHANDLED_REJECTION (fail to stringify):', reason);
  }
});
process.on('uncaughtException', (err) => {
  try {
    console.error('UNCAUGHT_EXCEPTION:', err && err.stack ? err.stack : err);
  } catch (e) {
    console.error('UNCAUGHT_EXCEPTION (fail to stringify):', err);
  }
});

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

app.set('io', io);

const roomSnapshots = new Map();
const videoRooms = new Map(); // roomId → Set of { socketId, userName, peerId }
const sharedResources = new Map(); // roomId → [{ id, type, title, content, sharedBy, timestamp }]

const onlineLearners = new Map(); // learnerId -> Set of socket IDs
const wellwisherConnections = new Map(); // wellwisherId -> Set of socket IDs
const activeSessionLogs = new Map(); // learnerId -> sessionLogId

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
  socket.on('user:identify', async (token) => {
    try {
      if (!token) return;
      const decoded = verifyToken(token);
      const user = await findUserById(decoded.sub);
      if (!user) return;

      socket.data.userId = user.id;
      socket.data.role = user.role || 'learner';
      socket.data.userName = user.name || user.email || 'Learner';

      if (socket.data.role === 'learner') {
        const wellwisherId = user.linkedWellwisherId;
        socket.data.linkedWellwisherId = wellwisherId;

        socket.join(`learner:${user.id}`);
        socket.join(`user:${user.id}`);

        if (user.preferences?.managedFocus?.status === 'active') {
          socket.emit('focus:updated', {
            managedFocus: user.preferences.managedFocus,
            message: user.preferences.managedFocus.message || 'Focus mode is active.',
          });
        }

        if (!onlineLearners.has(user.id)) onlineLearners.set(user.id, new Set());
        const sockets = onlineLearners.get(user.id);
        const isFirstConnection = !activeSessionLogs.has(user.id);
        sockets.add(socket.id);

        if (isFirstConnection) {
          if (wellwisherId) {
            io.to(`wellwisher:${wellwisherId}`).emit('learner:presence', { learnerId: user.id, status: 'online', name: socket.data.userName });
            io.to(`wellwisher:${wellwisherId}`).emit('learner:notification', { message: `🟢 ${socket.data.userName} is online.`, type: 'login' });
          }
          
          // Create new Active Session Log
          const log = {
            id: `slog_${randomUUID()}`,
            learnerId: user.id,
            wellwisherId: wellwisherId || null,
            startedAt: new Date().toISOString(),
            endedAt: null,
            actualDurationMinutes: null
          };
          await upsertSessionLog(log);
          activeSessionLogs.set(user.id, log.id);
        }
      } else if (socket.data.role === 'wellwisher') {
        socket.join(`wellwisher:${user.id}`);
        if (!wellwisherConnections.has(user.id)) wellwisherConnections.set(user.id, new Set());
        wellwisherConnections.get(user.id).add(socket.id);

        const onlineIds = [...onlineLearners.keys()].filter(id => onlineLearners.get(id).size > 0);
        socket.emit('wellwisher:sync', { onlineLearnerIds: onlineIds });
      }
    } catch (e) {
      // Invalid token
    }
  });

  socket.on('learner:idle-state', ({ isIdle }) => {
    const learnerId = socket.data.userId;
    const wellwisherId = socket.data.linkedWellwisherId;
    if (socket.data.role === 'learner' && learnerId && wellwisherId) {
      const status = isIdle ? 'idle' : 'online';
      io.to(`wellwisher:${wellwisherId}`).emit('learner:presence', {
        learnerId,
        status,
        name: socket.data.userName,
      });
      io.to(`wellwisher:${wellwisherId}`).emit('learner:notification', {
        message: isIdle
          ? `⏸️ ${socket.data.userName} stepped away — timers & services auto-paused.`
          : `▶️ ${socket.data.userName} is active — services resumed.`,
        type: isIdle ? 'idle' : 'active',
      });
    }
  });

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

  // ── Live Room Reactions ──
  socket.on('room:reaction', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    const emoji = String(payload.emoji || '👍').slice(0, 10);
    io.in(`video:${roomId}`).emit('room:reaction', {
      from: socket.id,
      userName: socket.data.userName || 'Anonymous',
      emoji,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
  });

  // ── Synchronized Study Sprint Timer ──
  socket.on('room:timer:action', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    io.in(`video:${roomId}`).emit('room:timer:sync', {
      action: payload.action,
      durationMinutes: Number(payload.durationMinutes) || 25,
      remainingSeconds: Number(payload.remainingSeconds) || 25 * 60,
      startedBy: socket.data.userName || 'Student',
      timestamp: Date.now(),
    });
  });

  // ── Live Hand Raise ──
  socket.on('room:hand-raise', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    io.in(`video:${roomId}`).emit('room:hand-raise', {
      socketId: socket.id,
      userName: socket.data.userName || 'Anonymous',
      raised: Boolean(payload.raised),
      timestamp: Date.now(),
    });
  });

  // ── Live In-Meeting Whiteboard Sync ──
  socket.on('room:whiteboard:stroke', (stroke) => {
    const roomId = socket.data.videoRoom;
    if (!roomId || !stroke) return;
    socket.to(`video:${roomId}`).emit('room:whiteboard:stroke', stroke);
  });

  socket.on('room:whiteboard:clear', () => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    socket.to(`video:${roomId}`).emit('room:whiteboard:clear');
  });

  // ── Live Collaborative Code Sync ──
  socket.on('room:code:update', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    socket.to(`video:${roomId}`).emit('room:code:update', {
      code: String(payload.code || '').slice(0, 100000),
      language: String(payload.language || 'javascript').slice(0, 30),
      senderName: socket.data.userName || 'Anonymous',
    });
  });

  // ── Live Collaborative Notes Sync ──
  socket.on('room:notes:update', (payload = {}) => {
    const roomId = socket.data.videoRoom;
    if (!roomId) return;
    socket.to(`video:${roomId}`).emit('room:notes:update', {
      notes: String(payload.notes || '').slice(0, 100000),
      senderName: socket.data.userName || 'Anonymous',
    });
  });

  // ── Shared Resources ──

  socket.on('room:resources:join', (payload = {}) => {
    const roomId = sanitizeRoomId(payload.roomId);
    if (!roomId) return;

    socket.join(`resources:${roomId}`);
    socket.data.resourceRoom = roomId;
    socket.data.resourceUserName = String(payload.userName || 'Anonymous').slice(0, 40);

    // Send existing resources to the joiner
    const existing = sharedResources.get(roomId) || [];
    socket.emit('room:resources:list', { resources: existing });
  });

  socket.on('room:resources:share', (payload = {}) => {
    const roomId = socket.data.resourceRoom;
    if (!roomId) return;

    const type = ['link', 'code', 'note', 'file'].includes(payload.type) ? payload.type : 'note';
    const title = String(payload.title || '').trim().slice(0, 200);
    const content = String(payload.content || '').trim().slice(0, 50000);
    const language = String(payload.language || '').trim().slice(0, 30);
    if (!content) return;

    const resource = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      title: title || (type === 'link' ? content.slice(0, 80) : `${type} snippet`),
      content,
      language,
      sharedBy: socket.data.resourceUserName || 'Anonymous',
      socketId: socket.id,
      timestamp: Date.now(),
    };

    if (!sharedResources.has(roomId)) sharedResources.set(roomId, []);
    const list = sharedResources.get(roomId);
    list.push(resource);
    // Cap at 200 resources per room
    if (list.length > 200) list.splice(0, list.length - 200);

    io.in(`resources:${roomId}`).emit('room:resources:new', { resource });
  });

  socket.on('room:resources:delete', (payload = {}) => {
    const roomId = socket.data.resourceRoom;
    if (!roomId) return;
    const resourceId = String(payload.id || '');
    if (!resourceId) return;

    const list = sharedResources.get(roomId);
    if (!list) return;
    const idx = list.findIndex((r) => r.id === resourceId && r.socketId === socket.id);
    if (idx === -1) return;
    list.splice(idx, 1);

    io.in(`resources:${roomId}`).emit('room:resources:deleted', { id: resourceId });
  });

  socket.on('room:resources:leave', () => {
    const roomId = socket.data.resourceRoom;
    if (roomId) {
      socket.leave(`resources:${roomId}`);
      socket.data.resourceRoom = null;
    }
  });

  socket.on('room:leave', () => {
    handleVideoDisconnect(socket);
  });

  socket.on('disconnect', () => {
    handleVideoDisconnect(socket);

    if (socket.data.role === 'learner') {
      const learnerId = socket.data.userId;
      const wellwisherId = socket.data.linkedWellwisherId;
      if (learnerId && onlineLearners.has(learnerId)) {
        const sockets = onlineLearners.get(learnerId);
        sockets.delete(socket.id);
        
        if (sockets.size === 0 && wellwisherId) {
          // 4-second grace period for refreshes
          setTimeout(async () => {
            if (sockets.size === 0) {
              if (wellwisherId) {
                io.to(`wellwisher:${wellwisherId}`).emit('learner:presence', { learnerId, status: 'offline', name: socket.data.userName });
                io.to(`wellwisher:${wellwisherId}`).emit('learner:notification', { message: `🚪 ${socket.data.userName} has closed the tab.`, type: 'logout' });
              }
              
              // End Active Session Log
              const logId = activeSessionLogs.get(learnerId);
              if (logId) {
                const log = await findSessionLogById(logId);
                if (log && !log.endedAt) {
                  const endedAt = new Date();
                  const startedAt = new Date(log.startedAt);
                  const diffMinutes = Math.round((endedAt - startedAt) / 60000);
                  await upsertSessionLog({ ...log, endedAt: endedAt.toISOString(), actualDurationMinutes: diffMinutes });
                }
                activeSessionLogs.delete(learnerId);
              }
            }
          }, 4000);
        }
      }
    } else if (socket.data.role === 'wellwisher') {
       if (socket.data.userId && wellwisherConnections.has(socket.data.userId)) {
          wellwisherConnections.get(socket.data.userId).delete(socket.id);
       }
    }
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

  // Also clean up resource room if same
  const resRoom = socket.data.resourceRoom;
  if (resRoom) {
    socket.leave(`resources:${resRoom}`);
    socket.data.resourceRoom = null;
  }
}

httpServer.listen(port, () => {
  console.log(`EducoLink backend running on http://localhost:${port}`);
  console.log(`Socket.IO enabled for whiteboard rooms`);
  startKeepAliveService({ port });
});
