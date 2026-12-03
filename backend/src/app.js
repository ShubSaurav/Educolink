import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
let authRoutes;
let billingRoutes;
let userRoutes;
let contentRoutes;
let filesRoutes;
let learnerRoutes;
let wellwisherRoutes;
let messagesRoutes;
let callsRoutes;
let roadmapRoutes;
let livekitRoutes;
let musicRoutes;
let aiTutorRoutes;
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
  },
  express.static(path.resolve(__dirname, '../uploads')),
);

app.get('/', (_req, res) => {
  return res.json({
    ok: true,
    service: 'educolink-backend',
    message: 'EducoLink backend is running.',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      user: '/api/user',
      learner: '/api/learner',
      wellwisher: '/api/wellwisher',
      calls: '/api/calls',
      content: '/api/modules',
      files: '/api/files',
      aiAsk: '/api/ai/ask',
      syllabusAnalyze: '/api/ai/syllabus-analyze',
    },
  });
});

import { getKeepAliveStatus } from './lib/keepAlive.js';

app.get('/api/ping', (_req, res) => {
  return res.json({
    ok: true,
    service: 'educolink-backend',
    status: 'pong',
    timestamp: Date.now(),
  });
});

app.get('/api/keepalive', (_req, res) => {
  return res.json({
    ok: true,
    service: 'educolink-backend',
    ...getKeepAliveStatus(),
  });
});

app.get('/api/health', (_req, res) => {
  return res.json({
    ok: true,
    service: 'educolink-backend',
    status: 'healthy',
    uptime: Math.floor(process.uptime()),
    time: new Date().toISOString(),
    keepAlive: getKeepAliveStatus(),
  });
});

try {
  // Dynamic imports with logging to aid startup diagnostics
  console.log('Importing route modules...');
  authRoutes = (await import('./routes/auth.routes.js')).default;
  console.log('Imported auth.routes');
  billingRoutes = (await import('./routes/billing.routes.js')).default;
  console.log('Imported billing.routes');
  userRoutes = (await import('./routes/user.routes.js')).default;
  console.log('Imported user.routes');
  learnerRoutes = (await import('./routes/learner.routes.js')).default;
  console.log('Imported learner.routes');
  wellwisherRoutes = (await import('./routes/wellwisher.routes.js')).default;
  console.log('Imported wellwisher.routes');
  messagesRoutes = (await import('./routes/messages.routes.js')).default;
  console.log('Imported messages.routes');
  callsRoutes = (await import('./routes/calls.routes.js')).default;
  console.log('Imported calls.routes');
  contentRoutes = (await import('./routes/content.routes.js')).default;
  console.log('Imported content.routes');
  filesRoutes = (await import('./routes/files.routes.js')).default;
  console.log('Imported files.routes');
  roadmapRoutes = (await import('./routes/roadmap.routes.js')).default;
  console.log('Imported roadmap.routes');
  livekitRoutes = (await import('./routes/livekit.routes.js')).default;
  console.log('Imported livekit.routes');
  musicRoutes = (await import('./routes/music.routes.js')).default;
  console.log('Imported music.routes');
  aiTutorRoutes = (await import('./routes/aiTutor.routes.js')).default;
  console.log('Imported aiTutor.routes');
} catch (e) {
  console.error('Error importing routes:', e && e.stack ? e.stack : e);
}

if (authRoutes) app.use('/api/auth', authRoutes);
if (billingRoutes) app.use('/api', billingRoutes);
if (userRoutes) app.use('/api/user', userRoutes);
if (learnerRoutes) app.use('/api', learnerRoutes);
if (wellwisherRoutes) app.use('/api', wellwisherRoutes);
if (messagesRoutes) app.use('/api', messagesRoutes);
if (callsRoutes) app.use('/api', callsRoutes);
if (contentRoutes) app.use('/api', contentRoutes);
if (filesRoutes) app.use('/api', filesRoutes);
if (roadmapRoutes) app.use('/api', roadmapRoutes);
if (livekitRoutes) app.use('/api/livekit', livekitRoutes);
if (musicRoutes) app.use('/api/music', musicRoutes);
if (aiTutorRoutes) app.use('/api/ai-tutor', aiTutorRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
