import { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  IoChatbubblesOutline, IoCalendarOutline, IoDocumentOutline,
  IoMicOutline, IoChevronForward, IoSparkles, IoBookOutline,
  IoSchoolOutline, IoLanguageOutline, IoSendOutline, IoDownloadOutline, IoChevronDown,
  IoVideocamOutline, IoPeopleOutline, IoDocumentTextOutline,
  IoChatbubbleEllipsesOutline, IoMapOutline, IoAnalyticsOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh, IllustrationMind } from '../components/SVGBackgrounds/SVGBackgrounds';
import { askEducoAssist, analyzeSyllabus } from '../services/api';
import { generateMindmapSVG, downloadMindmap, downloadPlanAsHTML, downloadPlanAsText } from '../utils/mindmapGenerator';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

const SUBJECTS = [
  'General',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'English',
  'History',
  'Economics',
];

const LEVELS = [
  { value: 'school', label: 'School' },
  { value: 'college', label: 'College' },
  { value: 'exam', label: 'Exam Prep' },
];

const LANGUAGES = [
  { value: 'english', label: 'English' },
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hindi', label: 'Hindi' },
];

const PROMPT_LIBRARY = {
  Mathematics: {
    chat: 'Teach me integration by parts with one solved example and one practice question.',
    plan: 'Create a 10-day study plan for calculus revision before exam.',
  },
  Physics: {
    chat: 'Explain Kirchhoff laws with a real circuit example.',
    plan: 'Make a 2-week plan for mechanics and modern physics.',
  },
  Chemistry: {
    chat: 'Explain SN1 vs SN2 with comparison table and examples.',
    plan: 'Design a 7-day revision strategy for physical chemistry numericals.',
  },
  Biology: {
    chat: 'Explain photosynthesis in easy language with one memory trick.',
    plan: 'Build a chapter-wise NEET biology plan for 14 days.',
  },
  'Computer Science': {
    chat: 'Explain binary search with dry run and time complexity.',
    plan: 'Create a 2-week DSA + DBMS mixed prep schedule.',
  },
  English: {
    chat: 'Explain active vs passive voice with 5 sentence examples.',
    plan: 'Create a grammar + writing practice plan for 1 week.',
  },
  History: {
    chat: 'Explain causes of World War 1 in structured short points.',
    plan: 'Make a chapter priority plan for modern history in 12 days.',
  },
  Economics: {
    chat: 'Explain inflation types with practical examples from daily life.',
    plan: 'Create a microeconomics revision timetable for 10 days.',
  },
  General: {
    chat: 'Explain binary search with a simple example.',
    plan: 'Build a 2-week study plan for DBMS + OS + DSA.',
  },
};

const MAX_RENDER_CHARS_CHAT = 12000;
const MAX_RENDER_CHARS_PLAN = 14000;
const MAX_RENDER_CHARS_SYLLABUS = 16000;

function sanitizeAiResponse(text = '') {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*+•]\s+/gm, '')
    .replace(/^\s*\d+[.)-]\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeAnswerLength(text = '', maxChars = MAX_RENDER_CHARS_CHAT) {
  const clean = sanitizeAiResponse(text);
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars)}\n\n...[Response shortened for smoother app performance]`;
}

function formatPlanOutput(text = '', maxLines = 25) {
  const clean = sanitizeAiResponse(text);
  const normalized = clean
    .replace(/\s+(Day\s*\d+\s*:)/gi, '\n$1')
    .replace(/\s+(Week\s*\d+\s*:)/gi, '\n$1');

  const lines = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, maxLines);

  return lines.join('\n');
}

function getRequestedDays(text = '', fallback = 5) {
  const match = String(text).match(/(\d{1,2})\s*-?\s*day/i);
  if (!match) return fallback;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(14, Math.max(1, parsed));
}

function enforcePlanDayCoverage(rawText = '', requestedDays = 5, maxLines = 25) {
  const normalized = formatPlanOutput(rawText, 80);
  const lines = normalized.split('\n').map((line) => line.trim()).filter(Boolean);
  const dayRegex = /^day\s*(\d+)\s*:/i;
  const presentDays = new Set();

  lines.forEach((line) => {
    const match = line.match(dayRegex);
    if (match) {
      presentDays.add(Number(match[1]));
    }
  });

  for (let day = 1; day <= requestedDays; day += 1) {
    if (!presentDays.has(day)) {
      lines.push(`Day ${day}: Revise key concepts and solve focused practice questions.`);
    }
  }

  const dayLines = lines.filter((line) => dayRegex.test(line));
  const otherLines = lines.filter((line) => !dayRegex.test(line));
  return [...dayLines, ...otherLines].slice(0, maxLines).join('\n');
}

function normalizeLine(line = '') {
  return String(line)
    .replace(/^[-*+•]\s*/, '')
    .replace(/^\d+[\).:-]\s*/, '')
    .replace(/\*\*/g, '')
    .trim();
}

function parseSections(text = '') {
  const lines = String(text).split('\n');
  const sections = [];
  let current = null;

  const pushCurrent = () => {
    if (current) sections.push(current);
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^\d+\)\s+(.+)/) || line.match(/^\*\*(.+)\*\*$/);
    if (headingMatch) {
      pushCurrent();
      current = { title: normalizeLine(headingMatch[1]), lines: [] };
      continue;
    }

    if (!current) {
      current = { title: 'Syllabus Snapshot', lines: [] };
    }

    current.lines.push(normalizeLine(line));
  }

  pushCurrent();
  return sections;
}

function buildSyllabusVisualModel(answer = '') {
  const sections = parseSections(answer);

  const snapshot = sections.find((s) => /snapshot|overview/i.test(s.title)) || sections[0] || { lines: [] };
  const prioritySection = sections.find((s) => /priority/i.test(s.title)) || { lines: [] };
  const roadmapSection = sections.find((s) => /roadmap|week/i.test(s.title)) || { lines: [] };
  const flowSection = sections.find((s) => /daily|flowchart|flow/i.test(s.title)) || { lines: [] };
  const revisionSection = sections.find((s) => /revision|test/i.test(s.title)) || { lines: [] };

  const priorities = { high: [], medium: [], low: [] };
  let currentBucket = 'medium';
  for (const line of prioritySection.lines) {
    if (/high/i.test(line)) currentBucket = 'high';
    else if (/medium/i.test(line)) currentBucket = 'medium';
    else if (/low/i.test(line)) currentBucket = 'low';
    else if (line) priorities[currentBucket].push(line);
  }

  const weekLines = roadmapSection.lines.filter((line) => line && !/^[-:]+$/.test(line));
  const weeks = [];
  let currentWeek = null;
  for (const line of weekLines) {
    if (/^week\s*\d+/i.test(line)) {
      if (currentWeek) weeks.push(currentWeek);
      currentWeek = { title: line, tasks: [] };
    } else if (currentWeek) {
      currentWeek.tasks.push(line);
    } else {
      weeks.push({ title: `Week ${weeks.length + 1}`, tasks: [line] });
    }
  }
  if (currentWeek) weeks.push(currentWeek);

  const flowSteps = flowSection.lines.slice(0, 8);
  const revision = revisionSection.lines.slice(0, 6);

  return {
    snapshot: snapshot.lines.slice(0, 6),
    priorities,
    weeks: weeks.slice(0, 6),
    flowSteps,
    revision,
  };
}

export default function EducoAssist() {
  const navigate = useNavigate();
  const panelRef = useRef(null);
  const downloadRef = useRef(null);
  const recognitionRef = useRef(null);
  const [mode, setMode] = useState('chat');
  const [activeFeature, setActiveFeature] = useState(null);
  const [subject, setSubject] = useState('General');
  const [level, setLevel] = useState('college');
  const [language, setLanguage] = useState('english');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState(null);
  const [syllabusInfo, setSyllabusInfo] = useState(null);
  const [voiceChatOpen, setVoiceChatOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceReply, setVoiceReply] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('Ready to listen');
  const [voiceError, setVoiceError] = useState('');
  const [workbenchOpen, setWorkbenchOpen] = useState(false);

  const getSpeechRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

  const openMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setAnswer('');
    setPrompt('');
    setWorkbenchOpen(true);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target)) {
        setShowDownloadMenu(false);
      }
    };
    
    if (showDownloadMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showDownloadMenu]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  const fillPromptFromLibrary = () => {
    if (mode === 'syllabus') return;
    const subjectPrompts = PROMPT_LIBRARY[subject] || PROMPT_LIBRARY.General;
    setPrompt(subjectPrompts[mode]);
  };

  const handleSyllabusUpload = (event) => {
    const file = event.target.files?.[0] || null;
    setSyllabusFile(file);
    setSyllabusInfo(null);
  };

  const runSyllabusAnalyzer = async () => {
    if (!syllabusFile) {
      setError('Please upload your syllabus PDF first.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const result = await analyzeSyllabus(syllabusFile, {
        subject,
        level,
        outputLanguage: language,
      });

      setAnswer(result.answer || 'No roadmap generated.');
      setAnswer(normalizeAnswerLength(result.answer || 'No roadmap generated.', MAX_RENDER_CHARS_SYLLABUS));
      setSyllabusInfo({
        fileName: result.fileName,
        extractedChars: result.extractedChars,
      });
    } catch (err) {
      setError(err?.message || 'Unable to analyze syllabus right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadMindmap = () => {
    if (!answer) return;
    try {
      const svgContent = generateMindmapSVG(answer, subject);
      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `${subject}-study-plan-${timestamp}.svg`;
      downloadMindmap(svgContent, filename);
      setShowDownloadMenu(false);
    } catch (err) {
      console.error('Failed to generate mindmap:', err);
      alert('Failed to download mindmap. Please try again.');
    }
  };

  const handleDownloadPDF = async () => {
    if (!answer) return;
    try {
      downloadPlanAsHTML(answer, subject);
      setShowDownloadMenu(false);
    } catch (err) {
      console.error('HTML download error:', err);
      alert('Failed to download document: ' + err.message);
    }
  };

  const handleDownloadText = () => {
    if (!answer) return;
    try {
      downloadPlanAsText(answer, subject);
      setShowDownloadMenu(false);
    } catch (err) {
      console.error('Text download error:', err);
      alert('Failed to download text file.');
    }
  };

  const startVoiceChat = () => {
    setVoiceChatOpen(true);
    setVoiceError('');
    setVoiceStatus('Press the microphone and speak your doubt');
  };

  const stopVoiceListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setVoiceListening(false);
    setVoiceStatus('Listening stopped');
  };

  const toggleVoiceListening = async () => {
    const SpeechRecognition = getSpeechRecognition();

    if (!SpeechRecognition) {
      setVoiceError('Voice chat is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (voiceListening) {
      stopVoiceListening();
      return;
    }

    setVoiceError('');
    setVoiceStatus('Listening... speak now');
    setVoiceListening(true);

    const recognition = new SpeechRecognition();
    let capturedTranscript = '';
    recognition.lang = language === 'hindi' ? 'hi-IN' : language === 'hinglish' ? 'en-IN' : 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcriptText = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();
      capturedTranscript = transcriptText;
      setVoiceTranscript(transcriptText);
    };

    recognition.onerror = (event) => {
      setVoiceError(event.error ? `Voice error: ${event.error}` : 'Voice chat failed.');
      setVoiceListening(false);
      setVoiceStatus('Ready to listen');
    };

    recognition.onend = () => {
      setVoiceListening(false);
      setVoiceStatus('Processing your question...');

      const question = capturedTranscript.trim();
      if (!question) {
        setVoiceStatus('No voice input captured');
        return;
      }

      const isPlanRequest = /(study\s*plan|\bplan\b|roadmap|day\s*\d+)/i.test(question);
      const requestedDays = getRequestedDays(question, 5);

      setPrompt(question);
      setMode(isPlanRequest ? 'plan' : 'chat');
      setLoading(true);

      const voicePrompt = isPlanRequest
        ? `${question}\n\nOutput rules: return plain text only, no markdown symbols (#, ##, ###, *, **, -). You must include exactly Day 1 to Day ${requestedDays} with short concise lines and no missing day. Keep total output up to 25 lines.`
        : question;

      askEducoAssist(voicePrompt, {
        mode: isPlanRequest ? 'plan' : 'chat',
        subject,
        level,
        outputLanguage: language,
        responseStyle: 'structured',
        includeExamples: true,
        shortResponse: false,
      })
        .then((result) => {
          const rawReply = result.answer || 'No answer generated.';
          const reply = isPlanRequest
            ? normalizeAnswerLength(enforcePlanDayCoverage(rawReply, requestedDays, 25), MAX_RENDER_CHARS_PLAN)
            : normalizeAnswerLength(rawReply, MAX_RENDER_CHARS_CHAT);
          setAnswer(reply);
          setVoiceReply(reply);
          setVoiceStatus('Answer ready');
        })
        .catch((err) => {
          const message = err?.message || 'Unable to get voice response right now.';
          setError(message);
          setVoiceError(message);
          setVoiceStatus('Voice response failed');
        })
        .finally(() => {
          setLoading(false);
        });
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const runAssist = async () => {
    const question = prompt.trim();
    if (!question) {
      setError('Please type your question first.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const requestedDays = mode === 'plan' ? getRequestedDays(question, 5) : 5;
      const finalPrompt = mode === 'plan'
        ? `${question}\n\nOutput rules: return plain text only, no markdown symbols (#, ##, ###, *, **, -). You must include exactly Day 1 to Day ${requestedDays} with short concise lines and no missing day. Keep total output up to 25 lines.`
        : question;

      const result = await askEducoAssist(finalPrompt, {
        mode,
        subject,
        level,
        outputLanguage: language,
        responseStyle: 'structured',
        includeExamples: true,
      });
      const rawAnswer = result.answer || 'No answer generated.';
      if (mode === 'plan') {
        const planResponse = enforcePlanDayCoverage(rawAnswer, requestedDays, 25);
        setAnswer(normalizeAnswerLength(planResponse, MAX_RENDER_CHARS_PLAN));
      } else {
        setAnswer(normalizeAnswerLength(rawAnswer, MAX_RENDER_CHARS_CHAT));
      }
    } catch (err) {
      setError(err?.message || 'Unable to get response from Grok.');
    } finally {
      setLoading(false);
    }
  };

  const illustrations = [
    <IllustrationMind key="0" />,
    <IoSparkles key="1" />,
    <IoBookOutline key="2" />,
    <IoCalendarOutline key="3" />
  ];

  const syllabusVisual = mode === 'syllabus' ? buildSyllabusVisualModel(answer) : null;

  return (
    <div className="module-page">
      <FloatingParticles />
      <GradientMesh colors={['#574db3', '#9c93fe', '#b8b3ff']} />
      
      <motion.div
        className="module-hero"
        style={{ background: 'linear-gradient(135deg, rgba(87,77,179,0.7), rgba(156,147,254,0.5), rgba(184,179,255,0.4))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-illustration" style={{ position: 'absolute', top: '-40px', right: '40px', opacity: 0.12, width: '300px', height: '300px' }}>
          <IllustrationMind />
        </div>
        <div className="module-hero-content">
          <h1>EducoAssist</h1>
          <p>Your AI-Powered Study Companion. Get answers, plans, and guidance — all powered by intelligence.</p>
        </div>
      </motion.div>

      <motion.div className="feature-grid" variants={container} initial="hidden" animate="show">
        <motion.div
          className="feature-card holo-card feature-card-popout card-educobot"
          variants={item}
          role="button"
          tabIndex={0}
          onClick={() => openMode('chat')}
          whileHover={{ y: -8, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <div className="card-illustration-blob">
            <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="blob-grad-bot" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path fill="url(#blob-grad-bot)" d="M38.8,-49.2C50.1,-41.8,59,-30.2,63.1,-16.9C67.3,-3.5,66.7,11.6,60.8,24.1C55,36.7,43.9,46.7,31.2,52.8C18.6,58.8,4.3,60.8,-9.5,58C-23.3,55.1,-36.5,47.4,-46.4,36.2C-56.3,25,-62.8,10.2,-63.3,-4.9C-63.8,-20.1,-58.3,-35.6,-47.9,-42.8C-37.5,-50,-22.3,-48.9,-7.7,-50.2C7,-51.5,27.5,-56.6,38.8,-49.2Z" />
            </svg>
          </div>
          <div className="feature-card-icon card-icon-educobot">
            <IoChatbubbleEllipsesOutline />
          </div>
          <div className="feature-card-title">EducoBot</div>
          <div className="feature-card-subtitle">Academic Chat</div>
          <div className="feature-card-action">
            <div className="btn-primary" style={{ pointerEvents: 'none' }}>
              Chat <IoChevronForward style={{ marginLeft: '2px' }} />
            </div>
          </div>
        </motion.div>

        <motion.div
          className="feature-card holo-card feature-card-popout card-planner"
          variants={item}
          role="button"
          tabIndex={0}
          onClick={() => openMode('plan')}
          whileHover={{ y: -8, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <div className="card-illustration-blob">
            <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="blob-grad-plan" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#059669" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path fill="url(#blob-grad-plan)" d="M41.5,-53.7C52.7,-46.2,60,-32.1,62.8,-17.4C65.5,-2.7,63.8,12.7,57.7,26.4C51.6,40.1,41.2,52.1,28,57.9C14.8,63.7,-1.2,63.2,-16.5,58.9C-31.8,54.6,-46.3,46.4,-55,34.2C-63.8,22,-66.7,5.8,-64.8,-9.8C-63,-25.3,-56.3,-40.3,-45,-47.7C-33.8,-55.1,-18,-54.9,-1.9,-52.6C14.2,-50.3,30.3,-61.2,41.5,-53.7Z" />
            </svg>
          </div>
          <div className="feature-card-icon card-icon-planner">
            <IoMapOutline />
          </div>
          <div className="feature-card-title">Study Planner</div>
          <div className="feature-card-subtitle">Revision Roadmaps</div>
          <div className="feature-card-action">
            <div className="btn-secondary" style={{ pointerEvents: 'none' }}>
              Plan <IoChevronForward style={{ marginLeft: '2px' }} />
            </div>
          </div>
        </motion.div>

        <motion.div
          className="feature-card holo-card feature-card-popout card-voice"
          variants={item}
          role="button"
          tabIndex={0}
          onClick={startVoiceChat}
          whileHover={{ y: -8, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <div className="card-illustration-blob">
            <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="blob-grad-voice" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ec4899" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#db2777" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path fill="url(#blob-grad-voice)" d="M42.2,-55C54.1,-46.7,62.9,-32.9,65.8,-18.2C68.8,-3.4,65.9,12.3,59,26C52.2,39.7,41.4,51.4,28.2,57.6C15,63.7,-0.6,64.3,-15.8,60.8C-31,57.4,-45.8,49.9,-54.9,37.8C-64,25.7,-67.4,9.1,-66,-7C-64.7,-23,-58.5,-38.4,-47.3,-46.8C-36,-55.3,-19.7,-56.8,-3.5,-52.6C12.7,-48.4,30.3,-63.3,42.2,-55Z" />
            </svg>
          </div>
          <div className="feature-card-icon card-icon-voice">
            <IoMicOutline />
          </div>
          <div className="feature-card-title">Voice Chat</div>
          <div className="feature-card-subtitle">Verbal Doubts</div>
          <div className="feature-card-action">
            <div className="btn-primary" style={{ pointerEvents: 'none' }}>
              Speak <IoChevronForward style={{ marginLeft: '2px' }} />
            </div>
          </div>
        </motion.div>

        <motion.div
          className="feature-card holo-card feature-card-popout card-avatar"
          variants={item}
          role="button"
          tabIndex={0}
          onClick={() => navigate('/educoassist/avatar')}
          whileHover={{ y: -8, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <div className="card-illustration-blob">
            <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="blob-grad-avatar" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#0891b2" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path fill="url(#blob-grad-avatar)" d="M44.7,-57.8C57,-49.2,65.7,-34.5,68.9,-18.7C72,-2.8,69.7,14.3,62.2,28.1C54.7,41.8,42,52.3,27.7,58.3C13.4,64.3,-2.6,65.9,-18.2,62.2C-33.8,58.5,-49,49.5,-58,36.5C-67,23.5,-69.8,6.5,-67.2,-9.5C-64.7,-25.5,-56.7,-40.5,-44.6,-49.2C-32.5,-57.8,-16.2,-60.1,0.2,-60.4C16.6,-60.7,32.4,-66.4,44.7,-57.8Z" />
            </svg>
          </div>
          <div className="feature-card-icon card-icon-avatar">
            <IoVideocamOutline />
          </div>
          <div className="feature-card-title">Avatar Call</div>
          <div className="feature-card-subtitle">Visual Lounge</div>
          <div className="feature-card-action">
            <div className="btn-primary" style={{ pointerEvents: 'none' }}>
              Launch <IoChevronForward style={{ marginLeft: '2px' }} />
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Premium Dashboard & Insights Section to fill the space */}
      <motion.div
        className="insights-section"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.6 }}
      >
        <div className="insights-header">
          <h2>Smart Study Insights</h2>
          <p>Boost your efficiency using scientifically-proven techniques powered by AI.</p>
        </div>

        <div className="stats-grid">
          <div className="stats-card holo-card">
            <span className="stats-val color-blue">98%</span>
            <span className="stats-label">Concept Retention</span>
          </div>
          <div className="stats-card holo-card">
            <span className="stats-val color-green">14</span>
            <span className="stats-label">Study Plans Created</span>
          </div>
          <div className="stats-card holo-card">
            <span className="stats-val color-rose">120+</span>
            <span className="stats-label">Doubts Solved Today</span>
          </div>
          <div className="stats-card holo-card">
            <span className="stats-val color-cyan">45m</span>
            <span className="stats-label">Voice Speak Session</span>
          </div>
        </div>

        <div className="hacks-grid">
          <motion.div 
            className="hack-card holo-card"
            whileHover={{ y: -5 }}
          >
            <div className="hack-icon-wrap icon-feynman">🧠</div>
            <h3>Feynman Method</h3>
            <p>Teach concepts to <strong>EducoBot</strong> in your own words. If the AI understands, you've mastered it.</p>
            <span className="hack-badge">Active Learning</span>
          </motion.div>

          <motion.div 
            className="hack-card holo-card"
            whileHover={{ y: -5 }}
          >
            <div className="hack-icon-wrap icon-recall">⚡</div>
            <h3>Active Recall</h3>
            <p>Generate target revision questions using the <strong>Study Planner</strong> to test your core memory.</p>
            <span className="hack-badge">Testing Effect</span>
          </motion.div>

          <motion.div 
            className="hack-card holo-card"
            whileHover={{ y: -5 }}
          >
            <div className="hack-icon-wrap icon-spaced">📅</div>
            <h3>Spaced Repetition</h3>
            <p>Break study sessions into 1, 3, 7, and 30-day review cycles to beat the forgetting curve.</p>
            <span className="hack-badge">Memory Retention</span>
          </motion.div>
        </div>
      </motion.div>

      {voiceChatOpen && (
        <motion.div
          className="voice-chat-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setVoiceChatOpen(false)}
        >
          <motion.div
            className="voice-chat-modal holo-card"
            initial={{ scale: 0.92, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="voice-chat-header">
              <div>
                <h3>Voice Chat AI</h3>
                <p>Talk to your AI tutor with live speech input and text replies.</p>
              </div>
              <button className="btn-secondary" onClick={() => setVoiceChatOpen(false)}>Close</button>
            </div>

            <div className="voice-chat-status-row">
              <span className="voice-status-pill">{voiceStatus}</span>
              <span className="voice-status-pill">{language.toUpperCase()}</span>
              <span className="voice-status-pill">{subject}</span>
            </div>

            <div className="voice-chat-panels">
              <div className="voice-chat-panel">
                <div className="voice-chat-panel-title">Your Speech</div>
                <div className="voice-chat-output">{voiceTranscript || 'Press mic and speak your question...'}</div>
              </div>
              <div className="voice-chat-panel">
                <div className="voice-chat-panel-title">AI Reply</div>
                <div className="voice-chat-output">{voiceReply || 'Your tutor response will appear here.'}</div>
              </div>
            </div>

            {voiceError && <div className="upload-message error">{voiceError}</div>}

            <div className="voice-chat-actions">
              <button className="btn-primary" onClick={toggleVoiceListening} disabled={loading}>
                <IoMicOutline /> {voiceListening ? 'Listening...' : 'Speak Now'}
              </button>
              <button className="btn-secondary" onClick={() => { setVoiceTranscript(''); setVoiceReply(''); setVoiceError(''); setVoiceStatus('Ready to listen'); }}>
                Clear
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {workbenchOpen && (
        <motion.div
          className="workbench-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setWorkbenchOpen(false)}
        >
          <motion.div
            className="workbench-modal holo-card"
            initial={{ scale: 0.92, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="workbench-modal-header">
              <h3>{mode === 'plan' ? 'AI Study Planner' : 'EducoBot Chat'}</h3>
              <button className="btn-secondary" onClick={() => setWorkbenchOpen(false)}>Close</button>
            </div>
            
            <div className="tools-panel workbench-holo workbench-holo-active" style={{ background: 'transparent', border: 'none', boxShadow: 'none', padding: 0 }}>
              <label className="tools-label">Ask EducoAssist (Grok)</label>
              <div className="educoassist-meta-row" style={{ marginBottom: '1.25rem' }}>
                <span className="educoassist-pill">Structured Answers</span>
                <span className="educoassist-pill">Worked Examples</span>
                <span className="educoassist-pill">Subject Expert Mode</span>
              </div>

              <div className="educoassist-control-grid">
                <div className="educoassist-control-field">
                  <label className="tools-label">Subject</label>
                  <select className="tools-input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                    {SUBJECTS.map((entry) => (
                      <option key={entry} value={entry}>{entry}</option>
                    ))}
                  </select>
                </div>

                <div className="educoassist-control-field">
                  <label className="tools-label">Level</label>
                  <select className="tools-input" value={level} onChange={(e) => setLevel(e.target.value)}>
                    {LEVELS.map((entry) => (
                      <option key={entry.value} value={entry.value}>{entry.label}</option>
                    ))}
                  </select>
                </div>

                <div className="educoassist-control-field">
                  <label className="tools-label">Language</label>
                  <select className="tools-input" value={language} onChange={(e) => setLanguage(e.target.value)}>
                    {LANGUAGES.map((entry) => (
                      <option key={entry.value} value={entry.value}>{entry.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="tools-action-row" style={{ margin: '1rem 0' }}>
                <button className="btn-secondary" type="button" onClick={fillPromptFromLibrary}>
                  Use Subject Example
                </button>
              </div>

              <textarea
                className="tools-textarea"
                placeholder={(PROMPT_LIBRARY[subject] || PROMPT_LIBRARY.General)[mode]}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                style={{ minHeight: '100px' }}
              />
              <div className="tools-action-row" style={{ marginTop: '1rem' }}>
                <button className="btn-primary" onClick={runAssist} disabled={loading}>
                  <IoSendOutline /> {loading ? 'Thinking...' : 'Ask Grok'}
                </button>
              </div>
              
              {error && <div className="upload-message error">{error}</div>}
              
              {!!answer && (
                <div className="educoassist-response response-holo" style={{ marginTop: '1.5rem' }}>
                  <div className="educoassist-response-header">
                    <div>
                      <span>{subject} expert response</span>
                      <span>{mode === 'plan' ? 'Study Plan' : 'Doubt Solved'}</span>
                    </div>
                    {mode === 'plan' && (
                      <div className="download-menu-container" ref={downloadRef}>
                        <button className="btn-secondary" onClick={() => setShowDownloadMenu(!showDownloadMenu)} style={{ padding: '0.55rem 1rem', display: 'flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}>
                          <IoDownloadOutline style={{ fontSize: '1rem' }} /> Download <IoChevronDown style={{ fontSize: '0.8rem' }} />
                        </button>
                        {showDownloadMenu && (
                          <div className="download-menu-dropdown">
                            <button className="download-menu-item" onClick={handleDownloadMindmap}>
                              <span className="download-menu-icon">🗺️</span>
                              <div>
                                <div className="download-menu-title">SVG Mindmap</div>
                                <div className="download-menu-desc">Visual mindmap (scalable)</div>
                              </div>
                            </button>
                            <button className="download-menu-item" onClick={handleDownloadPDF}>
                              <span className="download-menu-icon">📄</span>
                              <div>
                                <div className="download-menu-title">HTML Document</div>
                                <div className="download-menu-desc">Print-friendly document</div>
                              </div>
                            </button>
                            <button className="download-menu-item" onClick={handleDownloadText}>
                              <span className="download-menu-icon">📝</span>
                              <div>
                                <div className="download-menu-title">Text File</div>
                                <div className="download-menu-desc">Plain text format</div>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="tools-list-item" style={{ whiteSpace: 'pre-wrap', maxHeight: '250px', overflowY: 'auto' }}>
                    {answer}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
