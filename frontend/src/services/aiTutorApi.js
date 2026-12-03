import { API_BASE_URL, authorizedJson } from './api';

export async function getAiTutorHealth() {
  const resp = await fetch(`${API_BASE_URL}/api/ai-tutor/health`);
  return resp.json().catch(() => ({ ok: false }));
}

export async function listTutorSessions(token) {
  return authorizedJson('/api/ai-tutor/sessions', token);
}

export async function createTutorSession(token, payload) {
  return authorizedJson('/api/ai-tutor/sessions', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
}

export async function getTutorSessionDetail(token, sessionId) {
  return authorizedJson(`/api/ai-tutor/sessions/${encodeURIComponent(sessionId)}`, token);
}

export async function deleteTutorSession(token, sessionId) {
  return authorizedJson(`/api/ai-tutor/sessions/${encodeURIComponent(sessionId)}`, token, {
    method: 'DELETE',
  });
}

export async function sendTutorTurn(token, payload) {
  return authorizedJson('/api/ai-tutor/chat', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function streamTutorTurn(token, payload, { onMeta, onToken, onPlan, onError, signal }) {
  const resp = await fetch(`${API_BASE_URL}/api/ai-tutor/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!resp.ok || !resp.body) {
    const errData = await resp.json().catch(() => ({}));
    throw new Error(errData?.message || `Tutor stream failed (${resp.status})`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        const raw = line.slice(6).trim();
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (currentEvent === 'meta') onMeta?.(parsed);
          else if (currentEvent === 'token') onToken?.(parsed.text || '');
          else if (currentEvent === 'plan') onPlan?.(parsed);
          else if (currentEvent === 'error') onError?.(new Error(parsed.message || 'Stream error'));
        } catch {
          // ignore partial JSON line
        }
      }
    }
  }
}

export async function logTutorEvent(token, payload) {
  return authorizedJson('/api/ai-tutor/events', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function submitTutorFeedback(token, payload) {
  return authorizedJson('/api/ai-tutor/feedback', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function listTutorDocuments(token) {
  return authorizedJson('/api/ai-tutor/documents', token);
}

export async function uploadTutorDocument(token, file, { title = '', subject = 'General' } = {}) {
  const form = new FormData();
  form.append('file', file);
  if (title) form.append('title', title);
  form.append('subject', subject);

  const resp = await fetch(`${API_BASE_URL}/api/ai-tutor/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data?.message || 'Upload failed');
  return data;
}

export async function deleteTutorDocument(token, docId) {
  return authorizedJson(`/api/ai-tutor/documents/${encodeURIComponent(docId)}`, token, {
    method: 'DELETE',
  });
}

export async function getMemorySettings(token) {
  return authorizedJson('/api/ai-tutor/memory/settings', token);
}

export async function updateMemorySettings(token, memory_enabled) {
  return authorizedJson('/api/ai-tutor/memory/settings', token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memory_enabled }),
  });
}

export async function listStudentMemories(token, params = {}) {
  const qs = new URLSearchParams();
  if (params.memory_type) qs.set('memory_type', params.memory_type);
  if (params.subject) qs.set('subject', params.subject);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return authorizedJson(`/api/ai-tutor/memory${suffix}`, token);
}

export async function editStudentMemory(token, memoryId, payload) {
  return authorizedJson(`/api/ai-tutor/memory/${encodeURIComponent(memoryId)}`, token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function deleteStudentMemory(token, memoryId) {
  return authorizedJson(`/api/ai-tutor/memory/${encodeURIComponent(memoryId)}`, token, {
    method: 'DELETE',
  });
}

export async function clearAllStudentMemory(token) {
  return authorizedJson('/api/ai-tutor/memory', token, {
    method: 'DELETE',
  });
}

export async function getStudentLearningProfile(token) {
  return authorizedJson('/api/ai-tutor/profile', token);
}

export async function getTutorVoiceStatus(token) {
  return authorizedJson('/api/ai-tutor/voice/status', token);
}

export async function mintTutorVoiceToken(token, sessionId) {
  return authorizedJson('/api/ai-tutor/voice/token', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId }),
  });
}

export async function interruptTutorVoice(token, sessionId) {
  return authorizedJson('/api/ai-tutor/voice/interrupt', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId }),
  });
}
