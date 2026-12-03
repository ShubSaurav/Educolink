import { useCallback, useEffect, useRef, useState } from 'react';
import 'katex/dist/katex.min.css';
import { useNavigate } from 'react-router-dom';
import {
  IoChevronBackOutline, IoLayersOutline, IoGitNetworkOutline,
  IoSchoolOutline, IoLockClosedOutline,
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import { useAuth } from '../context/AuthContext';
import {
  clearAllStudentMemory,
  createTutorSession,
  deleteStudentMemory,
  deleteTutorDocument,
  deleteTutorSession,
  editStudentMemory,
  getAiTutorHealth,
  getMemorySettings,
  getStudentLearningProfile,
  getTutorSessionDetail,
  listStudentMemories,
  listTutorDocuments,
  listTutorSessions,
  logTutorEvent,
  streamTutorTurn,
  submitTutorFeedback,
  updateMemorySettings,
  uploadTutorDocument,
} from '../services/aiTutorApi';
import SessionSidebar from '../components/aiTutor/SessionSidebar';
import ConversationPanel from '../components/aiTutor/ConversationPanel';
import VoiceController from '../components/aiTutor/VoiceController';
import VisualizationEngine from '../components/aiTutor/visualizations/VisualizationEngine';
import LearningMemoryPanel from '../components/aiTutor/LearningMemoryPanel';
import '../styles/ai-tutor.css';

const SUBJECTS = ['General', 'DSA', 'Programming', 'OOP', 'DBMS', 'OS', 'Computer Networks', 'Mathematics'];
const LANGUAGES = [
  { value: 'auto', label: 'Auto (EN / HI / Hinglish)' },
  { value: 'english', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hindi', label: 'Hindi' },
];

export default function AiTutorCompanion() {
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const [subject, setSubject] = useState('General');
  const [language, setLanguage] = useState('auto');
  const [requireCitations, setRequireCitations] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [turns, setTurns] = useState([]);
  const [streamingText, setStreamingText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [activeVizSpec, setActiveVizSpec] = useState(null);
  const [recalledLinks, setRecalledLinks] = useState([]);
  const [rightTab, setRightTab] = useState('visual'); // 'visual' | 'memory'

  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [memories, setMemories] = useState([]);
  const [profile, setProfile] = useState(null);
  const [serviceStatus, setServiceStatus] = useState(null);
  const [savedQuestions, setSavedQuestions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ai_tutor_saved_questions') || '[]');
    } catch {
      return [];
    }
  });

  const streamAbortRef = useRef(null);

  const refreshSidebarAndProfile = useCallback(async () => {
    if (!token) return;
    try {
      const [sessRes, docsRes, memSettings, memRes, profRes] = await Promise.all([
        listTutorSessions(token),
        listTutorDocuments(token),
        getMemorySettings(token),
        listStudentMemories(token),
        getStudentLearningProfile(token),
      ]);
      setSessions(sessRes?.sessions || []);
      setDocuments(docsRes?.documents || []);
      setMemoryEnabled(memSettings?.memory_enabled !== false);
      setMemories(memRes?.items || []);
      setProfile(profRes || null);
    } catch (err) {
      setError(err.message || 'Unable to sync AI Tutor workspace.');
    }
  }, [token]);

  useEffect(() => {
    getAiTutorHealth().then(setServiceStatus).catch(() => {});
    refreshSidebarAndProfile();
  }, [refreshSidebarAndProfile]);

  const handleSelectSession = async (sessionId) => {
    if (!token) return;
    setActiveSessionId(sessionId);
    setError('');
    try {
      const detail = await getTutorSessionDetail(token, sessionId);
      const loadedTurns = detail?.turns || [];
      setTurns(loadedTurns);
      const lastTutor = [...loadedTurns].reverse().find((t) => t.role === 'tutor');
      setActiveVizSpec(lastTutor?.visualization_spec || null);
      setRecalledLinks(lastTutor?.memory_links || []);
      setActiveStepIdx(0);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleNewSession = async () => {
    setTurns([]);
    setActiveVizSpec(null);
    setRecalledLinks([]);
    setActiveStepIdx(0);
    setError('');
    if (!token) {
      setActiveSessionId(null);
      return;
    }
    try {
      const created = await createTutorSession(token, { title: 'New AI Tutor Session', subject, language });
      setActiveSessionId(created?.session?.id || null);
      refreshSidebarAndProfile();
    } catch {
      setActiveSessionId(null);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    if (!token) return;
    await deleteTutorSession(token, sessionId).catch(() => {});
    if (activeSessionId === sessionId) {
      await handleNewSession();
    }
    refreshSidebarAndProfile();
  };

  const handleSendMessage = async (text, subjectOverride = null, options = {}) => {
    if (!token || !text.trim()) return;
    const chosenSubject = subjectOverride || subject;
    if (subjectOverride) setSubject(subjectOverride);

    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
    }
    const controller = new AbortController();
    streamAbortRef.current = controller;

    const studentTurn = {
      id: `local_${Date.now()}`,
      role: 'student',
      content: text,
      classified_subject: chosenSubject,
    };

    setTurns((prev) => [...prev, studentTurn]);
    setStreamingText('');
    setLoading(true);
    setError('');
    setActiveStepIdx(0);

    try {
      await streamTutorTurn(
        token,
        {
          session_id: activeSessionId,
          message: text,
          subject: chosenSubject,
          language,
          mode: 'socratic',
          require_citations: requireCitations,
          reveal_answer: Boolean(options.revealAnswer),
        },
        {
          signal: controller.signal,
          onMeta: (m) => {
            if (m.session_id && !activeSessionId) {
              setActiveSessionId(m.session_id);
            }
          },
          onToken: (tok) => {
            setStreamingText((prev) => prev + tok);
          },
          onPlan: (data) => {
            setStreamingText('');
            setActiveSessionId(data.session_id);
            setActiveVizSpec(data.plan?.visualization_spec || null);
            setRecalledLinks(data.plan?.memory_links || []);
            setTurns((prev) => [
              ...prev,
              {
                id: data.turn_id,
                role: 'tutor',
                content: data.plan?.tutor_reply,
                classified_subject: data.classified_subject,
                classified_intent: data.classified_intent,
                provider_used: data.provider_used,
                citations: data.plan?.citations || [],
                plan: data.plan,
              },
            ]);
            if (data.quota_warning) {
              setError(data.quota_warning);
            }
            refreshSidebarAndProfile();
          },
          onError: (err) => {
            setError(err.message);
          },
        },
      );
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'AI Tutor request failed.');
      }
    } finally {
      setLoading(false);
      setStreamingText('');
    }
  };

  const handleStepSelect = (idx) => {
    setActiveStepIdx(idx);
    if (token && activeSessionId) {
      logTutorEvent(token, {
        session_id: activeSessionId,
        event_type: 'step_advanced',
        subject,
        payload: { step_index: idx + 1 },
      }).catch(() => {});
    }
  };

  const handleCheckUnderstanding = async (isCorrect) => {
    if (!token) return;
    try {
      await logTutorEvent(token, {
        session_id: activeSessionId,
        event_type: isCorrect ? 'problem_solved' : 'misconception_detected',
        subject,
        concept_slug: activeVizSpec?.title || subject,
        is_correct: isCorrect,
      });
      await refreshSidebarAndProfile();
      await handleSendMessage(
        isCorrect ? 'I understood this step clearly! Give me a slightly deeper check-in or next step.' : 'I struggled on this check-in. Can you revise the prerequisite idea with a simpler example?',
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadDoc = async (file, title, subj) => {
    if (!token) return;
    setUploading(true);
    setError('');
    try {
      await uploadTutorDocument(token, file, { title, subject: subj });
      await refreshSidebarAndProfile();
    } catch (err) {
      setError(err.message || 'Failed to upload study notes.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveQuestion = (q) => {
    const next = Array.from(new Set([q, ...savedQuestions])).slice(0, 8);
    setSavedQuestions(next);
    localStorage.setItem('ai_tutor_saved_questions', JSON.stringify(next));
  };

  const lastTutorTurn = [...turns].reverse().find((t) => t.role === 'tutor');

  if (!token) {
    return (
      <div className="module-page">
        <div className="ait-auth-guard holo-card">
          <IoLockClosedOutline size={34} />
          <h3>Sign in to Access EducoLink AI Tutor</h3>
          <p>
            Your private learning memory, uploaded study notes, and personalized mastery tracking require an authenticated student account ({user?.role || 'guest'}).
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate('/login')}>
            Sign In to Continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="module-page ait-page">
      <FloatingParticles />
      <GradientMesh colors={['#574db3', '#9c93fe', '#00685a']} />

      {/* Top Navigation & Controls Bar */}
      <header className="sp-top-bar ait-topbar">
        <button type="button" className="sp-btn-back" onClick={() => navigate('/educoassist')}>
          <IoChevronBackOutline size={18} /> Back to EducoAssist
        </button>

        <div className="ait-topbar-title">
          <IoSchoolOutline size={20} />
          <div>
            <strong>AI Tutor Companion</strong>
            <span>Interactive Learning · Socratic + Visual + RAG</span>
          </div>
        </div>

        <div className="ait-topbar-controls">
          <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
            {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <span className={`ait-health-pill ${serviceStatus?.ok ? 'online' : 'warn'}`}>
            {serviceStatus?.ok ? 'AI Engine Ready' : 'AI Service Offline'}
          </span>
        </div>
      </header>

      {/* Main 3-Column Split Workspace */}
      <div className="ait-workspace-grid">
        <SessionSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onNewSession={handleNewSession}
          onDeleteSession={handleDeleteSession}
          documents={documents}
          uploading={uploading}
          onUploadDocument={handleUploadDoc}
          onDeleteDocument={async (id) => { await deleteTutorDocument(token, id); refreshSidebarAndProfile(); }}
          savedQuestions={savedQuestions}
          onSelectSavedQuestion={(q) => handleSendMessage(q)}
          subject={subject}
        />

        <div className="ait-center-col">
          <VoiceController
            token={token}
            sessionId={activeSessionId}
            language={language}
            isGenerating={loading}
            latestReplyText={lastTutorTurn?.content || ''}
            onTranscriptReady={(spoken) => handleSendMessage(spoken)}
            onBargeInAbort={() => streamAbortRef.current?.abort()}
            onLiveKitDataPacket={(pkt) => {
              if (pkt.type === 'VIZ_SPEC' && pkt.spec) setActiveVizSpec(pkt.spec);
              if (pkt.type === 'STEP_SYNC' && typeof pkt.step === 'number') setActiveStepIdx(pkt.step);
            }}
          />

          <ConversationPanel
            turns={turns}
            streamingText={streamingText}
            loading={loading}
            error={error}
            activeStepIdx={activeStepIdx}
            onSelectStep={handleStepSelect}
            onSendMessage={handleSendMessage}
            onHintViewed={(cnt) => activeSessionId && logTutorEvent(token, { session_id: activeSessionId, event_type: 'hint_viewed', subject, hints_used: cnt }).catch(() => {})}
            onCheckUnderstanding={handleCheckUnderstanding}
            onRevealAnswer={() => {
              const lastStudent = [...turns].reverse().find((t) => t.role === 'student');
              if (lastStudent) handleSendMessage(lastStudent.content, null, { revealAnswer: true });
            }}
            onSaveQuestion={handleSaveQuestion}
            onSubmitFeedback={(turnId, rating, understood) =>
              submitTutorFeedback(token, { turn_id: turnId, rating, understood_concept: understood }).catch(() => {})
            }
            requireCitations={requireCitations}
            onToggleRequireCitations={setRequireCitations}
          />
        </div>

        {/* Right Panel: Tabbed Visual Lab & Learning Memory */}
        <aside className="ait-right-col holo-card">
          <div className="ait-right-tabs">
            <button
              type="button"
              className={`ait-right-tab ${rightTab === 'visual' ? 'active' : ''}`}
              onClick={() => setRightTab('visual')}
            >
              <IoLayersOutline /> Visual Lab
            </button>
            <button
              type="button"
              className={`ait-right-tab ${rightTab === 'memory' ? 'active' : ''}`}
              onClick={() => setRightTab('memory')}
            >
              <IoGitNetworkOutline /> Learning Memory
            </button>
          </div>

          <div className="ait-right-body">
            {rightTab === 'visual' ? (
              <VisualizationEngine
                rawSpec={activeVizSpec}
                syncedStepIndex={activeStepIdx}
                onStepChange={handleStepSelect}
              />
            ) : (
              <LearningMemoryPanel
                memoryEnabled={memoryEnabled}
                onToggleMemory={async (enabled) => {
                  const res = await updateMemorySettings(token, enabled);
                  setMemoryEnabled(Boolean(res?.memory_enabled));
                }}
                memories={memories}
                recalledLinks={recalledLinks}
                profile={profile}
                onEditMemory={async (id, payload) => {
                  await editStudentMemory(token, id, payload);
                  refreshSidebarAndProfile();
                }}
                onDeleteMemory={async (id) => {
                  await deleteStudentMemory(token, id);
                  refreshSidebarAndProfile();
                }}
                onClearAllMemory={async () => {
                  await clearAllStudentMemory(token);
                  refreshSidebarAndProfile();
                }}
                onAskRecommended={(promptText, subj) => handleSendMessage(promptText, subj)}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
