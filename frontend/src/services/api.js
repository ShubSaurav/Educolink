export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

function getStoredToken() {
  return localStorage.getItem('token') || '';
}

function withAuthorization(headers = {}, token) {
  const resolvedToken = token || getStoredToken();
  if (!resolvedToken) {
    return headers;
  }

  return {
    ...headers,
    Authorization: `Bearer ${resolvedToken}`,
  };
}

export async function requestJson(path, options = {}) {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, options);

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const serverMessage = data?.message || `Request failed with status ${response.status}`;
      throw new Error(serverMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Unable to connect to server (${API_BASE_URL}). Please try again later.`);
    }
    throw error;
  }
}

export async function authorizedJson(path, token, options = {}) {
  return requestJson(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function listUploadedFiles() {
  const data = await requestJson('/api/files');
  return Array.isArray(data?.files) ? data.files : [];
}

export async function uploadFile(file, folder = 'My Uploads', title = '') {
  if (!(file instanceof File)) {
    throw new Error('Please select a valid file.');
  }

  const formData = new FormData();
  formData.append('file', file);
  if (folder) formData.append('folder', folder);
  if (title) formData.append('title', title);

  const response = await fetch(`${API_BASE_URL}/api/files/upload`, {
    method: 'POST',
    body: formData,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || 'Upload failed.');
  }

  return data?.file;
}

export async function saveAiGeneratedNote({ title, markdown, pdfBlob }) {
  const safeName = (title || 'AI_Lecture_Notes')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 45);

  const pdfFile = new File([pdfBlob], `${safeName}_Notes.pdf`, {
    type: 'application/pdf',
  });

  return uploadFile(pdfFile, 'AI Generated Notes', title || 'Alex Lecture Notes');
}

export async function deleteUploadedFile(filename) {
  return requestJson(`/api/files/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
  });
}

export async function askEducoAssist(prompt, options = 'chat') {
  const payload = typeof options === 'string' ? { mode: options } : { ...(options || {}) };
  const token = payload.token;
  delete payload.token;

  const data = await requestJson('/api/ai/ask', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ prompt, ...payload }),
  });

  return {
    answer: data?.answer || '',
    model: data?.model || 'grok',
  };
}

export async function askAiAssistant(prompt, context = '', model = null) {
  const res = await askEducoAssist(prompt, { context, model });
  return res?.answer || '';
}

export async function analyzeSyllabus(file, options = {}) {
  if (!(file instanceof File)) {
    throw new Error('Please upload a valid syllabus file.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('subject', options.subject || 'General');
  formData.append('level', options.level || 'college');
  formData.append('outputLanguage', options.outputLanguage || 'english');
  const token = options.token;

  const response = await fetch(`${API_BASE_URL}/api/ai/syllabus-analyze`, {
    method: 'POST',
    headers: withAuthorization({}, token),
    body: formData,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.message || 'Syllabus analysis failed.');
  }

  return {
    answer: data?.answer || '',
    model: data?.model || 'grok',
    provider: data?.provider || 'grok',
    extractedChars: data?.extractedChars || 0,
    fileName: data?.fileName || file.name,
  };
}

export async function getCurrentUser(token) {
  return authorizedJson('/api/user/me', token);
}

export async function getLearnerDashboard(token) {
  return authorizedJson('/api/learner/dashboard', token);
}

export async function ensureLearnerCode(token) {
  return authorizedJson('/api/learner/ensure-code', token, {
    method: 'POST',
  });
}

export async function syncLearnerFocusState(token, payload) {
  return authorizedJson('/api/learner/focus-state', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function unlockLearnerFocus(token, pin) {
  return authorizedJson('/api/learner/focus-unlock', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pin }),
  });
}

export async function completeLearnerFocus(token) {
  return authorizedJson('/api/learner/focus-complete', token, {
    method: 'POST',
  });
}

export async function submitLearnerSos(token, payload) {
  return authorizedJson('/api/learner/sos', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function submitLearnerTaskSubmission(token, taskId, payload) {
  return authorizedJson(`/api/learner/tasks/${taskId}/submissions`, token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function getWellwisherDashboard(token) {
  return authorizedJson('/api/wellwisher/dashboard', token);
}

export async function linkLearnerAccount(token, payload) {
  // payload: { learnerEmail } or { inviteCode }
  return authorizedJson('/api/wellwisher/link-learner', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function unlinkLearnerAccount(token, learnerId) {
  return authorizedJson('/api/wellwisher/unlink-learner', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ learnerId }),
  });
}

export const updateWellwisherMasterPin = async (token, masterPin) => {
  const response = await fetch(`${API_BASE_URL}/api/wellwisher/master-pin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ masterPin }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to update Master PIN.');
  }
  return response.json();
};

export async function searchMusic(query = '') {
  try {
    const data = await requestJson(`/api/music/search?q=${encodeURIComponent(query)}`);
    return data?.results || [];
  } catch (err) {
    console.warn('searchMusic error:', err);
    return [];
  }
}

export async function getCuratedMusicStations() {
  try {
    const data = await requestJson('/api/music/curated');
    return data?.stations || [];
  } catch (err) {
    console.warn('getCuratedMusicStations error:', err);
    return [];
  }
}

export async function assignLearnerTask(token, payload) {
  return authorizedJson('/api/wellwisher/tasks', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function updateLearnerFocusControl(token, payload) {
  return authorizedJson('/api/wellwisher/focus-control', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function reviewLearnerTask(token, taskId, status) {
  return authorizedJson(`/api/wellwisher/tasks/${taskId}`, token, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });
}

export async function getMessages(token, partnerId) {
  return authorizedJson(`/api/messages/${encodeURIComponent(partnerId)}`, token);
}

export async function sendMessage(token, payload) {
  return authorizedJson('/api/messages', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
}

export async function clearMessages(token, partnerId) {
  return authorizedJson(`/api/messages/${encodeURIComponent(partnerId)}`, token, {
    method: 'DELETE',
  });
}

export async function initiateCall(token, payload) {
  return authorizedJson('/api/calls/initiate', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
}

export async function checkCallStatus(token, executionSid) {
  return authorizedJson(`/api/calls/status/${encodeURIComponent(executionSid)}`, token);
}

export async function fetchLectureTranscript(url) {
  const token = getStoredToken();
  const data = await requestJson('/api/lectures/transcript', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ url }),
  });

  return {
    transcript: data?.transcript || '',
    parts: Array.isArray(data?.parts) ? data.parts : [],
    videoId: data?.videoId || '',
  };
}

export async function verifyLectureVideo(url) {
  const data = await requestJson('/api/lectures/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url }),
  });

  return {
    ok: data?.ok === true,
    videoId: data?.videoId || '',
    watchUrl: data?.watchUrl || '',
    embedUrl: data?.embedUrl || '',
    title: data?.title || '',
    authorName: data?.authorName || '',
  };
}

export async function getBillingPlans() {
  return requestJson('/api/billing/plans');
}

export async function getBillingStatus(token) {
  return authorizedJson('/api/billing/status', token);
}

export async function createBillingOrder(token, planKey) {
  return authorizedJson('/api/billing/order', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ planKey }),
  });
}

export async function verifyBillingPayment(token, payload) {
  return authorizedJson('/api/billing/verify', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload || {}),
  });
}

export async function syncBillingSubscription(token) {
  return authorizedJson('/api/billing/sync', token, {
    method: 'POST',
  });
}

export async function devUpgradeBilling(token, planKey) {
  return authorizedJson('/api/billing/dev-upgrade', token, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ planKey }),
  });
}

export async function updateWellwisherWhatsApp(token, whatsappNumber) {
  return authorizedJson('/api/wellwisher/whatsapp-number', token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ whatsappNumber }),
  });
}

export function notifyTabClose(token) {
  const url = `${API_BASE_URL}/api/learner/tab-close-notify`;
  const body = JSON.stringify({});
  // Use sendBeacon for reliability on tab close; fall back to fetch.
  if (navigator.sendBeacon) {
    const blob = new Blob([body], { type: 'application/json' });
    // sendBeacon can't send auth headers, so we use fetch with keepalive instead.
  }
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    keepalive: true,
    body,
  }).catch(() => {});
}

export async function generateFlowchartAI(prompt, subject, level, token) {
  return requestJson('/api/ai/flowchart-generate', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ prompt, subject, level }),
  });
}

export async function generateMindmapAI(prompt, subject, level, token) {
  return requestJson('/api/ai/mindmap-generate', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ prompt, subject, level }),
  });
}

export async function getLiveKitStatus() {
  return requestJson('/api/livekit/status');
}

export async function getLiveKitToken(roomName = 'alex-classroom', participantName = 'Student', token) {
  return requestJson('/api/livekit/token', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ roomName, participantName }),
  });
}

// ============================================
// AI STUDY PLANNER / ROADMAP APIs
// ============================================

export async function getActiveRoadmap(token) {
  return requestJson('/api/roadmap', {
    headers: withAuthorization({}, token),
  });
}

export async function listRoadmaps(token) {
  return requestJson('/api/roadmap/list', {
    headers: withAuthorization({}, token),
  });
}

export async function activateRoadmap(id, token) {
  return requestJson(`/api/roadmap/activate/${id}`, {
    method: 'POST',
    headers: withAuthorization({}, token),
  });
}

export async function finalizeRoadmap(id, token) {
  return requestJson(`/api/roadmap/finalize/${id}`, {
    method: 'POST',
    headers: withAuthorization({}, token),
  });
}

export async function redesignRoadmap(id, token) {
  return requestJson(`/api/roadmap/re-design/${id}`, {
    method: 'POST',
    headers: withAuthorization({}, token),
  });
}

export async function deleteRoadmap(id, token) {
  return requestJson(`/api/roadmap/${id}`, {
    method: 'DELETE',
    headers: withAuthorization({}, token),
  });
}

export async function generateRoadmap(profile, token) {
  return requestJson('/api/roadmap/generate', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ profile }),
  });
}

export async function generateRoadmapFromSyllabus(data, token) {
  if (data instanceof FormData) {
    return requestJson('/api/roadmap/from-syllabus', {
      method: 'POST',
      headers: withAuthorization({}, token),
      body: data,
    });
  }
  return requestJson('/api/roadmap/from-syllabus', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(data),
  });
}

export async function reviseRoadmap(feedback, token) {
  return requestJson('/api/roadmap/revise', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ feedback }),
  });
}

export async function updateRoadmapProgress(taskId, progress, roadmapId = null, token) {
  return requestJson('/api/roadmap/progress', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ taskId, progress, roadmapId }),
  });
}

export async function shiftRoadmapTask(payload, token) {
  return requestJson('/api/roadmap/shift-task', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(payload),
  });
}

export async function editRoadmapTask(payload, token) {
  return requestJson('/api/roadmap/edit-task', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(payload),
  });
}

export async function rebalanceRoadmap(token) {
  return requestJson('/api/roadmap/rebalance', {
    method: 'POST',
    headers: withAuthorization({}, token),
  });
}

export async function addCustomRoadmapTask(dayIndex, label, estimatedHours = 1, category = 'indigo', roadmapId = null, token) {
  return requestJson('/api/roadmap/custom-task', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ dayIndex, label, estimatedHours, category, roadmapId }),
  });
}

export async function generateMilestoneStudyAids(milestoneData, token) {
  return requestJson('/api/roadmap/milestone-study-aids', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(milestoneData),
  });
}

export async function getRoadmapDetail(id, token) {
  return requestJson(`/api/roadmap/detail/${id}`, {
    headers: withAuthorization({}, token),
  });
}

export async function chatWithRoadmapMentor(message, token) {
  return requestJson('/api/roadmap/chat', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ message }),
  });
}

export async function chatWithStudyArchitect(payload, token) {
  return requestJson('/api/roadmap/architect-chat', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(payload),
  });
}

export async function finalizeRoadmapFromChat(payload, token) {
  return requestJson('/api/roadmap/finalize-from-chat', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify(payload),
  });
}

export async function getRoadmapVersions(token) {
  return requestJson('/api/roadmap/versions', {
    headers: withAuthorization({}, token),
  });
}

export async function restoreRoadmapVersion(version, token) {
  return requestJson('/api/roadmap/restore-version', {
    method: 'POST',
    headers: withAuthorization({
      'Content-Type': 'application/json',
    }, token),
    body: JSON.stringify({ version }),
  });
}



