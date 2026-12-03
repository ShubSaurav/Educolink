import { Router } from 'express';
import multer from 'multer';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as ctrl from '../controllers/aiTutor.controller.js';

const router = Router();

const keyByStudent = (req) => req.auth?.userId || ipKeyGenerator(req.ip);

const tutorChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_TUTOR_RATE_LIMIT_PER_MIN || 25),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyByStudent,
  message: { message: 'Too many AI Tutor requests this minute. Please wait a moment.' },
});

const tutorUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.AI_TUTOR_UPLOADS_PER_HOUR || 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyByStudent,
  message: { message: 'Upload limit reached for this hour. Please try again later.' },
});

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.txt', '.md', '.csv'];
    const name = String(file.originalname || '').toLowerCase();
    if (allowed.some((ext) => name.endsWith(ext))) {
      cb(null, true);
    } else {
      cb(new Error('Only .pdf, .txt, .md, and .csv study documents are supported.'));
    }
  },
});

router.get('/health', ctrl.getHealth);

// All student routes strictly enforce verified JWT + learner role
router.use(requireAuth, requireRole('learner'));

router.get('/sessions', ctrl.listSessions);
router.post('/sessions', ctrl.createSession);
router.get('/sessions/:sessionId', ctrl.getSessionDetail);
router.delete('/sessions/:sessionId', ctrl.deleteSession);

router.post('/chat', tutorChatLimiter, ctrl.postChat);
router.post('/chat/stream', tutorChatLimiter, ctrl.postChatStream);
router.post('/events', ctrl.postLearningEvent);
router.post('/feedback', ctrl.postFeedback);

router.get('/documents', ctrl.listDocuments);
router.post('/documents/upload', tutorUploadLimiter, docUpload.single('file'), ctrl.uploadDocument);
router.delete('/documents/:docId', ctrl.deleteDocument);

router.get('/memory/settings', ctrl.getMemorySettings);
router.patch('/memory/settings', ctrl.updateMemorySettings);
router.get('/memory', ctrl.listMemory);
router.post('/memory', ctrl.createMemory);
router.patch('/memory/:memoryId', ctrl.updateMemory);
router.delete('/memory/:memoryId', ctrl.deleteMemory);
router.delete('/memory', ctrl.clearMemory);

router.get('/profile', ctrl.getLearningProfile);
router.post('/ml/classify', ctrl.classifyQuestion);
router.post('/ml/knowledge-predict', ctrl.predictKnowledge);
router.post('/visualizations/validate', ctrl.validateVisualization);

router.get('/voice/status', ctrl.getVoiceStatus);
router.post('/voice/token', ctrl.mintVoiceToken);
router.post('/voice/interrupt', ctrl.interruptVoice);

export default router;
