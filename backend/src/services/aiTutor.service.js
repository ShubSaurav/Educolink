import { createHash } from 'crypto';

function getServiceConfig() {
  return {
    baseUrl: String(process.env.AI_TUTOR_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, ''),
    internalSecret: String(process.env.AI_TUTOR_INTERNAL_SECRET || 'dev_internal_secret_change_in_production'),
  };
}

export function buildInternalHeaders(studentId, extra = {}) {
  const { internalSecret } = getServiceConfig();
  return {
    'X-Internal-Secret': internalSecret,
    'X-Student-Id': String(studentId),
    ...extra,
  };
}

export function deriveScopedLiveKitRoom(studentId, sessionId) {
  const hash = createHash('sha256').update(String(studentId)).digest('hex').slice(0, 10);
  const safeSession = String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
  return `ai-tutor-${hash}-${safeSession}`;
}

export async function forwardJson(path, { method = 'GET', studentId, body, timeoutMs = 30000 } = {}) {
  const { baseUrl } = getServiceConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = studentId
      ? buildInternalHeaders(studentId, body !== undefined ? { 'Content-Type': 'application/json' } : {})
      : {};

    const resp = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await resp.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text || 'Upstream AI Tutor error' };
    }

    if (!resp.ok) {
      const detail = data?.detail;
      const err = new Error(
        (typeof detail === 'string' ? detail : detail?.message) ||
          data?.message ||
          `AI Tutor service error (${resp.status})`,
      );
      err.status = resp.status;
      err.payload = data;
      throw err;
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI Tutor service timed out.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    if (err.cause?.code === 'ECONNREFUSED' || err instanceof TypeError) {
      const connErr = new Error('AI Tutor Python microservice is unavailable. Start ai-tutor-service on port 8001.');
      connErr.status = 503;
      throw connErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function forwardStream(path, { studentId, body, res }) {
  const { baseUrl } = getServiceConfig();
  const controller = new AbortController();

  res.on('close', () => {
    controller.abort();
  });

  const resp = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: buildInternalHeaders(studentId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body || {}),
    signal: controller.signal,
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => 'Stream failed');
    res.status(resp.status || 502).json({ message: errText });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        res.write(decoder.decode(value, { stream: true }));
      }
    }
  } catch {
    // Client aborted or stream ended
  } finally {
    res.end();
  }
}

export async function forwardMultipartUpload(path, { studentId, file, title = '', subject = 'General' }) {
  const { baseUrl } = getServiceConfig();
  const form = new FormData();
  const blob = new Blob([file.buffer], { type: file.mimetype || 'application/pdf' });
  form.append('file', blob, file.originalname || 'notes.pdf');
  form.append('title', title || file.originalname || 'Study Notes');
  form.append('subject', subject || 'General');

  const resp = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: buildInternalHeaders(studentId),
    body: form,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data?.detail || data?.message || 'Document upload failed');
    err.status = resp.status;
    throw err;
  }
  return data;
}
