import { AccessToken } from 'livekit-server-sdk';
import {
  deriveScopedLiveKitRoom,
  forwardJson,
  forwardMultipartUpload,
  forwardStream,
} from '../services/aiTutor.service.js';

function sendError(res, err) {
  const status = err?.status || 500;
  return res.status(status).json({
    message: err?.message || 'AI Tutor request failed',
    ...(err?.payload ? { details: err.payload } : {}),
  });
}

export async function getHealth(_req, res) {
  try {
    const data = await forwardJson('/health/ready', { timeoutMs: 4000 });
    return res.json({ ok: true, gateway: 'node-express', upstream: data });
  } catch (err) {
    return res.status(503).json({ ok: false, gateway: 'node-express', message: err.message });
  }
}

export async function listSessions(req, res) {
  try {
    return res.json(await forwardJson('/tutor/sessions', { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function createSession(req, res) {
  try {
    return res.status(201).json(await forwardJson('/tutor/sessions', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function getSessionDetail(req, res) {
  try {
    return res.json(await forwardJson(`/tutor/sessions/${encodeURIComponent(req.params.sessionId)}`, { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function deleteSession(req, res) {
  try {
    return res.json(await forwardJson(`/tutor/sessions/${encodeURIComponent(req.params.sessionId)}`, { method: 'DELETE', studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function postChat(req, res) {
  try {
    return res.json(await forwardJson('/tutor/chat', { method: 'POST', studentId: req.auth.userId, body: req.body, timeoutMs: 45000 }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function postChatStream(req, res) {
  try {
    return await forwardStream('/tutor/chat/stream', { studentId: req.auth.userId, body: req.body, res });
  } catch (err) {
    return sendError(res, err);
  }
}

export async function postLearningEvent(req, res) {
  try {
    return res.json(await forwardJson('/tutor/events', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function postFeedback(req, res) {
  try {
    return res.json(await forwardJson('/tutor/feedback', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function listDocuments(req, res) {
  try {
    return res.json(await forwardJson('/tutor/documents', { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function uploadDocument(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: 'Document file is required.' });
  }
  try {
    const data = await forwardMultipartUpload('/tutor/documents/upload', {
      studentId: req.auth.userId,
      file: req.file,
      title: req.body?.title || '',
      subject: req.body?.subject || 'General',
    });
    return res.status(201).json(data);
  } catch (err) {
    return sendError(res, err);
  }
}

export async function deleteDocument(req, res) {
  try {
    return res.json(await forwardJson(`/tutor/documents/${encodeURIComponent(req.params.docId)}`, { method: 'DELETE', studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function getMemorySettings(req, res) {
  try {
    return res.json(await forwardJson('/tutor/memory/settings', { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function updateMemorySettings(req, res) {
  try {
    return res.json(await forwardJson('/tutor/memory/settings', { method: 'PATCH', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function listMemory(req, res) {
  try {
    const qs = new URLSearchParams();
    if (req.query?.memory_type) qs.set('memory_type', String(req.query.memory_type));
    if (req.query?.subject) qs.set('subject', String(req.query.subject));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return res.json(await forwardJson(`/tutor/memory${suffix}`, { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function createMemory(req, res) {
  try {
    return res.status(201).json(await forwardJson('/tutor/memory', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function updateMemory(req, res) {
  try {
    return res.json(await forwardJson(`/tutor/memory/${encodeURIComponent(req.params.memoryId)}`, { method: 'PATCH', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function deleteMemory(req, res) {
  try {
    return res.json(await forwardJson(`/tutor/memory/${encodeURIComponent(req.params.memoryId)}`, { method: 'DELETE', studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function clearMemory(req, res) {
  try {
    return res.json(await forwardJson('/tutor/memory', { method: 'DELETE', studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function getLearningProfile(req, res) {
  try {
    return res.json(await forwardJson('/tutor/profile', { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function classifyQuestion(req, res) {
  try {
    return res.json(await forwardJson('/tutor/ml/classify', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function predictKnowledge(req, res) {
  try {
    return res.json(await forwardJson('/tutor/ml/knowledge-predict', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function validateVisualization(req, res) {
  try {
    return res.json(await forwardJson('/tutor/visualizations/validate', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function getVoiceStatus(req, res) {
  try {
    return res.json(await forwardJson('/tutor/voice/status', { studentId: req.auth.userId }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function interruptVoice(req, res) {
  try {
    return res.json(await forwardJson('/tutor/voice/interrupt', { method: 'POST', studentId: req.auth.userId, body: req.body }));
  } catch (err) {
    return sendError(res, err);
  }
}

export async function mintVoiceToken(req, res) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const serverUrl = process.env.LIVEKIT_URL;

  if (!apiKey || !apiSecret || !serverUrl || serverUrl.includes('your-project')) {
    return res.status(200).json({
      configured: false,
      mode: 'browser_fallback',
      message: 'LiveKit credentials not configured; using browser Web Speech + SSE fallback.',
    });
  }

  try {
    const roomName = deriveScopedLiveKitRoom(req.auth.userId, req.body?.session_id || 'tutor');
    const participantName = req.auth.user?.name || 'Student';
    const at = new AccessToken(apiKey, apiSecret, {
      identity: `tutor_student_${req.auth.userId}`,
      name: participantName,
      ttl: '2h',
    });
    at.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();
    return res.json({
      configured: true,
      mode: 'livekit_webrtc',
      token,
      serverUrl,
      roomName,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
