import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoCalendarOutline, IoCalendar,
  IoCheckmarkCircle, IoCheckmarkCircleOutline, IoTimeOutline,
  IoFlame, IoTrendingUp, IoPlay, IoPause, IoRefresh,
  IoAdd, IoCloudUploadOutline, IoDownloadOutline, IoBookOutline,
  IoListOutline, IoSwapHorizontal, IoChatbubbleEllipsesOutline,
  IoTrashOutline, IoDocumentTextOutline, IoClose, IoChevronForward,
  IoChevronDown, IoAlertCircle, IoBulbOutline, IoHelpCircleOutline,
  IoSendOutline, IoChatbubblesOutline, IoCompassOutline, IoCheckmark,
  IoWarning, IoCreateOutline, IoArrowForwardOutline, IoCheckboxOutline,
  IoSquareOutline, IoSpeedometerOutline
} from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import {
  getActiveRoadmap, listRoadmaps, activateRoadmap,
  generateRoadmap, generateRoadmapFromSyllabus, updateRoadmapProgress,
  rebalanceRoadmap, addCustomRoadmapTask, generateMilestoneStudyAids,
  chatWithRoadmapMentor, chatWithStudyArchitect, finalizeRoadmapFromChat,
  getRoadmapDetail, deleteRoadmap, shiftRoadmapTask, editRoadmapTask
} from '../services/api';
import '../styles/studyPlanner.css';

// Quick suggestions for AI Architect conversation
const ARCHITECT_PROMPTS = [
  'Semester Finals in 30 Days (3 hrs/day)',
  'DSA & Coding Interview Prep (2 hrs/day)',
  'UPSC / Civil Services Strategy (4 hrs/day)',
  'Class 12 Board Exam Revision (2 weeks)',
  'I am weak in Mathematics, need extra practice',
  'Keep Sundays light for recap & rest'
];

// Vibrant Multi-Color Palette System for Calendar & Task Schedules
export const TASK_COLOR_PALETTES = [
  {
    id: 'indigo',
    name: 'Concept & Theory',
    tag: '📘 Theory',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    text: '#6d28d9',
    badgeBg: '#ede9fe',
    badgeText: '#5b21b6',
    accent: '#7c3aed',
    dot: '#8b5cf6'
  },
  {
    id: 'sky',
    name: 'Practice & Problems',
    tag: '⚡ Practice',
    bg: '#f0f9ff',
    border: '#bae6fd',
    text: '#0369a1',
    badgeBg: '#e0f2fe',
    badgeText: '#075985',
    accent: '#0284c7',
    dot: '#38bdf8'
  },
  {
    id: 'emerald',
    name: 'Checkpoints & Milestones',
    tag: '🎯 Milestone',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    text: '#047857',
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    accent: '#10b981',
    dot: '#34d399'
  },
  {
    id: 'amber',
    name: 'High Priority',
    tag: '⭐ Priority',
    bg: '#fffbeb',
    border: '#fde68a',
    text: '#b45309',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    accent: '#f59e0b',
    dot: '#fbbf24'
  },
  {
    id: 'rose',
    name: 'Mock Tests & Quizzes',
    tag: '📝 Mock Test',
    bg: '#fff1f2',
    border: '#fecdd3',
    text: '#be123c',
    badgeBg: '#ffe4e6',
    badgeText: '#9f1239',
    accent: '#f43f5e',
    dot: '#fb7185'
  },
  {
    id: 'teal',
    name: 'Revision & Recaps',
    tag: '🔄 Revision',
    bg: '#f0fdfa',
    border: '#99f6e4',
    text: '#0f766e',
    badgeBg: '#ccfbf1',
    badgeText: '#115e59',
    accent: '#14b8a6',
    dot: '#2dd4bf'
  },
  {
    id: 'purple',
    name: 'Deep Work & Lab',
    tag: '🧠 Deep Work',
    bg: '#faf5ff',
    border: '#e9d5ff',
    text: '#7e22ce',
    badgeBg: '#f3e8ff',
    badgeText: '#6b21a8',
    accent: '#a855f7',
    dot: '#c084fc'
  }
];

export function getTaskColor(task, index = 0) {
  if (task.progress === 'completed') {
    return {
      id: 'completed',
      name: 'Completed',
      tag: '✓ Done',
      bg: '#f0fdf4',
      border: '#bbf7d0',
      text: '#15803d',
      badgeBg: '#dcfce7',
      badgeText: '#166534',
      accent: '#22c55e',
      dot: '#22c55e'
    };
  }

  if (task.category) {
    const matched = TASK_COLOR_PALETTES.find(p => p.id === task.category);
    if (matched) return matched;
  }

  const title = (task.title || task.label || '').toLowerCase();
  if (title.includes('mock') || title.includes('quiz') || title.includes('test') || title.includes('exam')) {
    return TASK_COLOR_PALETTES[4]; // rose
  }
  if (title.includes('revision') || title.includes('recap') || title.includes('review') || title.includes('formula')) {
    return TASK_COLOR_PALETTES[5]; // teal
  }
  if (title.includes('practice') || title.includes('problem') || title.includes('exercise') || title.includes('solve') || title.includes('leetcode')) {
    return TASK_COLOR_PALETTES[1]; // sky
  }
  if (title.includes('milestone') || title.includes('project') || title.includes('checkpoint') || title.includes('goal')) {
    return TASK_COLOR_PALETTES[2]; // emerald
  }
  if (title.includes('priority') || title.includes('urgent') || title.includes('essential') || title.includes('must')) {
    return TASK_COLOR_PALETTES[3]; // amber
  }
  if (title.includes('deep') || title.includes('algorithm') || title.includes('architecture') || title.includes('lab')) {
    return TASK_COLOR_PALETTES[6]; // purple
  }

  const seed = (task.title || task.label || task.id || '') + String(index);
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 37 + seed.charCodeAt(i)) & 0xffffff;
  }
  return TASK_COLOR_PALETTES[Math.abs(hash) % TASK_COLOR_PALETTES.length];
}

export const PHASE_COLORS = [
  { gradient: 'linear-gradient(135deg, #574db3, #7c3aed)', lightBg: '#f5f3ff', text: '#574db3', border: '#ddd6fe', badge: 'Phase 1 • Foundation' },
  { gradient: 'linear-gradient(135deg, #0284c7, #2563eb)', lightBg: '#f0f9ff', text: '#0284c7', border: '#bae6fd', badge: 'Phase 2 • Deep Dive' },
  { gradient: 'linear-gradient(135deg, #059669, #10b981)', lightBg: '#ecfdf5', text: '#059669', border: '#a7f3d0', badge: 'Phase 3 • Mastery' },
  { gradient: 'linear-gradient(135deg, #d97706, #f59e0b)', lightBg: '#fffbeb', text: '#b45309', border: '#fde68a', badge: 'Phase 4 • Revision' },
  { gradient: 'linear-gradient(135deg, #e11d48, #f43f5e)', lightBg: '#fff1f2', text: '#be123c', border: '#fecdd3', badge: 'Phase 5 • Exam Sprint' }
];

export function getPhaseColor(phaseIndex) {
  return PHASE_COLORS[phaseIndex % PHASE_COLORS.length];
}

export function renderArchitectMessage(text = '') {
  if (!text) return '';
  // Strip typical emojis and divider lines
  const clean = String(text)
    .replace(/[👋✅📌🎯📦🧠💡🚀⚠️🤖✨🔥👉]/g, '')
    .replace(/^[-_=]{3,}$/gm, '')
    .trim();

  const lines = clean.split('\n');

  return lines.map((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) return <div key={idx} style={{ height: '0.45rem' }} />;

    // Headings (###, ####, ##)
    if (line.startsWith('#')) {
      const depth = (line.match(/^#+/) || ['#'])[0].length;
      let textVal = line.replace(/^#+\s*/, '').trim();
      textVal = textVal.replace(/\*\*(.*?)\*\*/g, '$1');
      if (depth <= 3) {
        return <h3 key={idx} className="sp-msg-h3">{textVal}</h3>;
      }
      return <h4 key={idx} className="sp-msg-h4">{textVal}</h4>;
    }

    // Numbered item or question (e.g. 1. **Target timeline** - description)
    const numberedMatch = line.match(/^(\d+)[\.)]\s*(?:\*\*(.*?)\*\*)?\s*[-–:]?\s*(.*)$/);
    if (numberedMatch && (numberedMatch[2] || numberedMatch[3])) {
      const num = numberedMatch[1];
      const title = numberedMatch[2] ? numberedMatch[2].trim() : '';
      const desc = numberedMatch[3] ? numberedMatch[3].trim() : '';

      return (
        <div key={idx} className="sp-msg-item">
          <span className="sp-msg-step-badge">{num}</span>
          <div className="sp-msg-item-body">
            {title && <span className="sp-msg-item-title">{title}</span>}
            <span
              className="sp-msg-item-desc"
              dangerouslySetInnerHTML={{
                __html: desc
                  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                  .replace(/`([^`]+)`/g, '<code class="sp-msg-code">$1</code>')
              }}
            />
          </div>
        </div>
      );
    }

    // Bullet points
    if (line.startsWith('-') || line.startsWith('*') || line.startsWith('•')) {
      const cleanBullet = line.replace(/^[-*•]\s*/, '').trim();
      return (
        <div key={idx} className="sp-msg-bullet-row">
          <span className="sp-msg-bullet-dot" />
          <span
            className="sp-msg-p"
            dangerouslySetInnerHTML={{
              __html: cleanBullet
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`([^`]+)`/g, '<code class="sp-msg-code">$1</code>')
            }}
          />
        </div>
      );
    }

    // Normal paragraph
    return (
      <p
        key={idx}
        className="sp-msg-p"
        dangerouslySetInnerHTML={{
          __html: line
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/`([^`]+)`/g, '<code class="sp-msg-code">$1</code>')
        }}
      />
    );
  });
}

export default function StudyPlanner({ isEmbedded = false, onClose = null }) {
  const { token, user } = useAuth();

  // Multi-Plan Core State
  const [activeRoadmap, setActiveRoadmap] = useState(null);
  const [allRoadmaps, setAllRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  // Plan Deletion & Warning Confirmation State
  const [planToDelete, setPlanToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Active View Mode: 'calendar' (Dashboard) | 'architect' (AI Guide Chat)
  const [viewMode, setViewMode] = useState('calendar');
  const [activeTab, setActiveTab] = useState('calendar'); // calendar | today | timeline | rebalance

  // AI Architect Chat State (Per-Plan / Session)
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [architectChat, setArchitectChat] = useState([
    {
      role: 'assistant',
      text: "Welcome to your Study Architect Studio. What exam, subject, or certification are you targeting?",
      timestamp: new Date().toISOString()
    }
  ]);
  const [architectInput, setArchitectInput] = useState('');
  const [architectLoading, setArchitectLoading] = useState(false);
  const [planDraft, setPlanDraft] = useState({
    title: 'New Study Roadmap',
    goal: '',
    subject: '',
    availableDays: 30,
    hoursPerDay: 2,
    examDate: '',
    difficulty: 'intermediate',
    phasesSummary: [
      'Phase 1: Foundations & Core Concepts',
      'Phase 2: Targeted Practice & Deep Dives',
      'Phase 3: High-Yield Revision & Mock Tests'
    ],
    readyToFinalize: false
  });
  const chatBottomRef = useRef(null);

  // Modals & Panels
  const [showStudyAidsModal, setShowStudyAidsModal] = useState(false);
  const [showCustomTaskModal, setShowCustomTaskModal] = useState(false);
  const [selectedDayIndexForTask, setSelectedDayIndexForTask] = useState(1);
  const [customTaskInput, setCustomTaskInput] = useState('');
  const [customTaskHours, setCustomTaskHours] = useState(1);
  const [customTaskCategory, setCustomTaskCategory] = useState('indigo');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Day Schedule & Task Inspector state
  const [inspectedDayIndex, setInspectedDayIndex] = useState(null);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskHours, setEditTaskHours] = useState(1);
  const [editTaskCategory, setEditTaskCategory] = useState('indigo');

  // Pomodoro State
  const [pomoTime, setPomoTime] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoMode, setPomoMode] = useState(25); // 25 | 50 | 5
  const [activeTaskId, setActiveTaskId] = useState(null);

  // Study Aids State (Flashcards & Quiz)
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [studyAidsLoading, setStudyAidsLoading] = useState(false);
  const [flashcards, setFlashcards] = useState([]);
  const [quiz, setQuiz] = useState([]);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({});

  // Helper for feedback toast
  const showToast = (message, type = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [architectChat, architectLoading]);

  // Load Roadmaps on Mount
  useEffect(() => {
    loadData();
  }, [token]);

  const loadData = async (preferredId = null) => {
    try {
      setLoading(true);
      const [current, list] = await Promise.all([
        preferredId ? getRoadmapDetail(preferredId, token).catch(() => null) : getActiveRoadmap(token).catch(() => null),
        listRoadmaps(token).catch(() => [])
      ]);

      const validList = Array.isArray(list) ? list : [];
      setAllRoadmaps(validList);

      const target = current || (validList.length > 0 ? validList[0] : null);
      if (target) {
        setActiveRoadmap(target);
        setCurrentSessionId(target.id);
        if (target.chatHistory && Array.isArray(target.chatHistory) && target.chatHistory.length > 0) {
          setArchitectChat(target.chatHistory);
        } else {
          setArchitectChat([
            {
              role: 'assistant',
              text: `👋 Welcome back! This is the dedicated AI Guide thread for "${target.title}". You can ask me to adjust deadlines, explain topics, or create practice quizzes anytime!`,
              timestamp: new Date().toISOString()
            }
          ]);
        }
        if (target.profile) {
          setPlanDraft(prev => ({
            ...prev,
            ...target.profile,
            title: target.title,
            goal: target.goal
          }));
        }
        setViewMode(target.isFinalized ? 'calendar' : 'architect');
      } else {
        startNewPlanSession();
      }
    } catch (err) {
      showToast('Could not fetch active learning plans', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Start a New Planning Session
  const startNewPlanSession = () => {
    const newSessionId = 'roadmap_' + Math.random().toString(36).substr(2, 9);
    setCurrentSessionId(newSessionId);
    setActiveRoadmap(null);
    setArchitectChat([
      {
        role: 'assistant',
        text: "👋 Hello! I am your AI Study Architect. Tell me: what examination, course, or subject are you preparing for, and what is your target date?",
        timestamp: new Date().toISOString()
      }
    ]);
    setPlanDraft({
      title: 'New Study Plan',
      goal: '',
      subject: '',
      availableDays: 30,
      hoursPerDay: 2,
      examDate: '',
      difficulty: 'intermediate',
      phasesSummary: [
        'Phase 1: Foundations & Core Concepts',
        'Phase 2: Targeted Practice & Deep Dives',
        'Phase 3: High-Yield Revision & Mock Tests'
      ],
      readyToFinalize: false
    });
    setViewMode('architect');
    showToast('Started a new AI Study Architect session!');
  };

  // Switch between existing study plans
  const handleSwitchPlan = async (id) => {
    try {
      setActionLoading(true);
      const detail = await getRoadmapDetail(id, token);
      if (detail) {
        setActiveRoadmap(detail);
        setCurrentSessionId(detail.id);
        if (detail.chatHistory && Array.isArray(detail.chatHistory) && detail.chatHistory.length > 0) {
          setArchitectChat(detail.chatHistory);
        } else {
          setArchitectChat([
            {
              role: 'assistant',
              text: `👋 Welcome back to "${detail.title}"! Need to tweak deadlines or ask study questions? I'm here to help.`,
              timestamp: new Date().toISOString()
            }
          ]);
        }
        if (detail.profile) {
          setPlanDraft(prev => ({ ...prev, ...detail.profile, title: detail.title, goal: detail.goal }));
        }
        setViewMode(detail.isFinalized ? 'calendar' : 'architect');
        showToast(`Loaded ${detail.title}`);
      }
    } catch (err) {
      showToast('Failed to switch study plan', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Prompt Plan Deletion (triggers critical warning modal)
  const promptDeletePlan = (plan, e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!plan) return;
    setPlanToDelete(plan);
  };

  // Confirm Permanent Deletion of Plan & Associated Calendar
  const handleConfirmDelete = async () => {
    if (!planToDelete) return;
    try {
      setIsDeleting(true);
      if (planToDelete.id && !planToDelete.id.startsWith('draft_')) {
        try {
          await deleteRoadmap(planToDelete.id, token);
        } catch (apiErr) {
          console.warn("Backend delete warning:", apiErr);
        }
      }
      showToast(`"${planToDelete.title || 'Study plan'}" has been permanently deleted.`, 'info');

      const remaining = allRoadmaps.filter(r => r.id !== planToDelete.id);
      setAllRoadmaps(remaining);

      // If the deleted plan was currently active, switch to next or start a new one
      if (activeRoadmap?.id === planToDelete.id || currentSessionId === planToDelete.id) {
        if (remaining.length > 0) {
          await handleSwitchPlan(remaining[0].id);
        } else {
          startNewPlanSession();
        }
      }
    } catch (err) {
      console.error("Delete study plan error:", err);
      showToast('Failed to delete study plan. Please try again.', 'error');
    } finally {
      setIsDeleting(false);
      setPlanToDelete(null);
    }
  };

  // Send message to AI Study Architect
  const handleSendArchitectMessage = async (textToSend) => {
    const message = (textToSend || architectInput).trim();
    if (!message || architectLoading) return;

    const userMsg = { role: 'user', text: message, timestamp: new Date().toISOString() };
    setArchitectChat(prev => [...prev, userMsg]);
    setArchitectInput('');
    setArchitectLoading(true);

    try {
      const res = await chatWithStudyArchitect({
        roadmapId: currentSessionId,
        message,
        chatHistory: architectChat,
        planDraft
      }, token);

      if (res.reply) {
        setArchitectChat(res.chatHistory || [...architectChat, userMsg, { role: 'assistant', text: res.reply, timestamp: new Date().toISOString() }]);
      }
      if (res.draft && Object.keys(res.draft).length > 0) {
        setPlanDraft(prev => ({
          ...prev,
          ...res.draft,
          title: res.draft.title || prev.title,
          goal: res.draft.goal || prev.goal || message
        }));
      }
    } catch (err) {
      setArchitectChat(prev => [
        ...prev,
        { role: 'assistant', text: "I'm having trouble thinking right now. Please tell me your exam goal and how many hours you can study per day!", timestamp: new Date().toISOString() }
      ]);
    } finally {
      setArchitectLoading(false);
    }
  };

  // Finalize Plan from Chat and Assign all Deadlines to Calendar
  const handleFinalizePlan = async () => {
    try {
      setActionLoading(true);
      const res = await finalizeRoadmapFromChat({
        roadmapId: currentSessionId,
        title: planDraft.title || `${planDraft.subject || 'Academic'} Study Plan`,
        profile: {
          ...planDraft,
          goal: planDraft.goal || planDraft.title,
          subject: planDraft.subject || 'Academic Prep',
          availableDays: Number(planDraft.availableDays) || 30,
          hoursPerDay: Number(planDraft.hoursPerDay) || 2
        },
        chatHistory: architectChat
      }, token);

      setActiveRoadmap(res);
      setCurrentSessionId(res.id);
      setViewMode('calendar');
      loadData(res.id);
      showToast('🎉 Study plan finalized! All deadlines have been assigned to your dedicated calendar.');
    } catch (err) {
      showToast(err.message || 'Failed to finalize plan and assign calendar', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Pomodoro Timer Effect
  useEffect(() => {
    let timer = null;
    if (pomoRunning && pomoTime > 0) {
      timer = setInterval(() => {
        setPomoTime((prev) => prev - 1);
      }, 1000);
    } else if (pomoTime === 0 && pomoRunning) {
      setPomoRunning(false);
      showToast('🎉 Focus session completed! Great job on your progress.');
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.play().catch(() => {});
      } catch (e) {}
    }
    return () => clearInterval(timer);
  }, [pomoRunning, pomoTime]);

  const switchPomoMode = (mins) => {
    setPomoMode(mins);
    setPomoTime(mins * 60);
    setPomoRunning(false);
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Toggle Task Progress
  const handleToggleTask = async (taskId, currentProgress) => {
    const nextProgress = currentProgress === 'completed' ? 'pending' : 'completed';
    try {
      const updated = await updateRoadmapProgress(taskId, nextProgress, activeRoadmap?.id, token);
      setActiveRoadmap(updated);
      showToast(nextProgress === 'completed' ? 'Task marked as completed! 🎯' : 'Task marked as pending.');
    } catch (err) {
      showToast(err.message || 'Failed to update task progress', 'error');
    }
  };

  // Edit Task Handlers
  const handleStartEditTask = (task) => {
    setEditingTaskId(task.id);
    setEditTaskTitle(task.title || task.label || '');
    setEditTaskHours(task.scheduledHours || task.estimatedHours || 1);
    setEditTaskCategory(task.category || 'indigo');
  };

  const handleCancelEditTask = () => {
    setEditingTaskId(null);
    setEditTaskTitle('');
    setEditTaskHours(1);
  };

  const handleSaveEditTask = async (taskId) => {
    if (!editTaskTitle.trim()) return;
    try {
      setActionLoading(true);
      const updated = await editRoadmapTask({
        taskId,
        title: editTaskTitle.trim(),
        label: editTaskTitle.trim(),
        estimatedHours: Number(editTaskHours) || 1,
        category: editTaskCategory,
        roadmapId: activeRoadmap?.id
      }, token);
      setActiveRoadmap(updated);
      setEditingTaskId(null);
      showToast('Task updated successfully! ✏️');
    } catch (err) {
      showToast(err.message || 'Failed to update task', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Shift Task to Another Day
  const handleShiftTask = async (taskId, fromDayIndex, toDayIndex) => {
    if (fromDayIndex === toDayIndex) return;
    try {
      setActionLoading(true);
      const updated = await shiftRoadmapTask({
        taskId,
        fromDayIndex,
        toDayIndex,
        roadmapId: activeRoadmap?.id
      }, token);
      setActiveRoadmap(updated);
      showToast(`Task shifted to Day ${toDayIndex}! 🗓️`);
    } catch (err) {
      showToast(err.message || 'Failed to shift task', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Smart Rebalance Schedule
  const handleRebalance = async () => {
    try {
      setActionLoading(true);
      const updated = await rebalanceRoadmap(token);
      setActiveRoadmap(updated);
      showToast('All pending tasks rebalanced evenly across remaining days!');
    } catch (err) {
      showToast(err.message || 'Rebalance failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Add Custom Task to Day
  const handleAddCustomTask = async (e) => {
    e.preventDefault();
    if (!customTaskInput.trim()) return;
    try {
      setActionLoading(true);
      const updated = await addCustomRoadmapTask(
        selectedDayIndexForTask,
        customTaskInput.trim(),
        customTaskHours,
        customTaskCategory,
        activeRoadmap?.id,
        token
      );
      setActiveRoadmap(updated);
      setShowCustomTaskModal(false);
      setCustomTaskInput('');
      setCustomTaskCategory('indigo');
      showToast('Custom task added to your schedule!');
    } catch (err) {
      showToast(err.message || 'Failed to add custom task', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Generate Milestone AI Study Aids
  const handleOpenStudyAids = async (milestone) => {
    setSelectedMilestone(milestone);
    setShowStudyAidsModal(true);
    setFlashcards([]);
    setQuiz([]);
    setCurrentCardIdx(0);
    setIsFlipped(false);
    setQuizAnswers({});
    try {
      setStudyAidsLoading(true);
      const res = await generateMilestoneStudyAids({
        milestoneTitle: milestone.title,
        topics: milestone.topics || [],
        outcome: milestone.outcome || '',
        subject: activeRoadmap?.profile?.subject || 'Academic'
      }, token);
      setFlashcards(res.flashcards || []);
      setQuiz(res.quiz || []);
    } catch (err) {
      showToast('Could not generate study aids for this milestone', 'error');
    } finally {
      setStudyAidsLoading(false);
    }
  };

  // Export to iCalendar (.ics)
  const handleExportICS = () => {
    if (!activeRoadmap?.dailySchedule) return;
    let ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EducoLink//AI Study Planner//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${activeRoadmap.title || 'EducoLink Study Plan'}`
    ];

    const today = new Date();
    activeRoadmap.dailySchedule.forEach((day, idx) => {
      if (day.isRestDay || !day.tasks || day.tasks.length === 0) return;
      const eventDate = new Date(today.getTime() + idx * 24 * 60 * 60 * 1000);
      const year = eventDate.getFullYear();
      const month = String(eventDate.getMonth() + 1).padStart(2, '0');
      const d = String(eventDate.getDate()).padStart(2, '0');
      const dtStart = `${year}${month}${d}T090000Z`;
      const dtEnd = `${year}${month}${d}T110000Z`;

      const summary = day.tasks.map(t => t.title || t.label).join(' & ');
      ics.push('BEGIN:VEVENT');
      ics.push(`UID:educolink-plan-${day.dayIndex}-${Date.now()}@educolink.app`);
      ics.push(`DTSTAMP:${year}${month}${d}T000000Z`);
      ics.push(`DTSTART:${dtStart}`);
      ics.push(`DTEND:${dtEnd}`);
      ics.push(`SUMMARY:EducoLink: ${summary}`);
      ics.push(`DESCRIPTION:Day ${day.dayIndex} tasks: ${day.tasks.map(t => '• ' + (t.title || t.label)).join('\\n')}`);
      ics.push('END:VEVENT');
    });

    ics.push('END:VCALENDAR');
    const blob = new Blob([ics.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${(activeRoadmap.title || 'study_plan').replace(/\s+/g, '_')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Calendar (.ics) downloaded! Open to sync with Google or Apple Calendar.');
  };

  // Task & Schedule Calculations
  const allTasks = activeRoadmap?.dailySchedule?.flatMap(d => d.tasks || []) || [];
  const completedTasks = allTasks.filter(t => t.progress === 'completed');
  const todayPending = activeRoadmap?.dailySchedule?.[0]?.tasks?.filter(t => t.progress !== 'completed') || [];
  const progressPct = allTasks.length > 0 ? Math.round((completedTasks.length / allTasks.length) * 100) : 0;
  const totalDays = activeRoadmap?.dailySchedule?.length || activeRoadmap?.profile?.availableDays || 30;

  // Target vs Projected Frequency Calculations
  const targetDays = activeRoadmap?.profile?.availableDays || totalDays;
  const shiftedTasks = allTasks.filter(t => t.shiftedFromDay);
  const maxScheduledDay = Math.max(targetDays, ...(activeRoadmap?.dailySchedule?.map(d => d.dayIndex) || [targetDays]));
  const projectedDays = Math.max(targetDays, maxScheduledDay + Math.ceil(shiftedTasks.length * 0.5));
  const isPaceExtended = projectedDays > targetDays;

  return (
    <div className={`study-planner-container ${isEmbedded ? 'is-embedded' : ''}`}>
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              position: 'fixed',
              top: '20px',
              right: '20px',
              background: toastMsg.type === 'error' ? '#ef4444' : toastMsg.type === 'info' ? '#3b82f6' : '#10b981',
              color: '#ffffff',
              padding: '12px 20px',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '0.9rem',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {toastMsg.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* MULTI-SESSION STUDY PLANS BAR */}
      <div className="sp-sessions-bar">
        <div className="sp-sessions-list">
          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginRight: '4px' }}>
            My Plans:
          </span>
          {allRoadmaps.map(r => {
            const isSelected = r.id === currentSessionId || r.id === activeRoadmap?.id;
            return (
              <div key={r.id} className={`sp-session-chip-wrapper ${isSelected ? 'active' : ''}`}>
                <button
                  type="button"
                  className={`sp-session-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSwitchPlan(r.id)}
                >
                  <span className={`sp-status-dot ${r.isFinalized ? 'active' : 'draft'}`} />
                  <span>{r.title || r.goal}</span>
                  {r.isFinalized && <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>({r.dailySchedule?.length || 30}d)</span>}
                </button>
                <button
                  type="button"
                  className="sp-btn-chip-delete"
                  title={`Delete "${r.title || r.goal}"`}
                  onClick={(e) => promptDeletePlan(r, e)}
                >
                  <IoTrashOutline size={13} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Start Fresh AI Plan Chat */}
        <button className="sp-btn-new-plan-chat" onClick={startNewPlanSession}>
          <IoAdd size={16} /> + New Plan Chat
        </button>
      </div>

      {/* VIEW SWITCHER BAR: CALENDAR vs AI ARCHITECT CHAT */}
      <div className="sp-view-mode-bar">
        <div className="sp-view-toggle">
          <button
            className={`sp-view-toggle-btn ${viewMode === 'calendar' ? 'active' : ''}`}
            onClick={() => setViewMode('calendar')}
            disabled={!activeRoadmap?.isFinalized}
            title={!activeRoadmap?.isFinalized ? 'Finalize your plan with the AI Guide first' : ''}
          >
            <IoCalendarOutline size={16} /> Dedicated Calendar & Timetable
          </button>
          <button
            className={`sp-view-toggle-btn ${viewMode === 'architect' ? 'active' : ''}`}
            onClick={() => setViewMode('architect')}
          >
            <IoChatbubblesOutline size={16} /> AI Study Architect Chat
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {activeRoadmap?.isFinalized && (
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#00685a', background: '#ecfdf5', padding: '4px 10px', borderRadius: '8px' }}>
              ✓ Calendar Assigned & Live
            </span>
          )}
          {activeRoadmap && (
            <button
              type="button"
              className="sp-btn-delete-active-plan"
              title="Delete this study plan"
              onClick={(e) => promptDeletePlan(activeRoadmap, e)}
            >
              <IoTrashOutline size={14} /> Delete Plan
            </button>
          )}
        </div>
      </div>

      {/* =========================================================
          VIEW 1: AI STUDY ARCHITECT STUDIO (CONVERSATIONAL PLANNING)
          ========================================================= */}
      {viewMode === 'architect' && (
        <div className="sp-architect-studio">
          {/* Left: Chat Stream with AI Architect */}
          <div className="sp-architect-chat-box">
            <div className="sp-chat-header">
              <div className="sp-chat-header-title">
                <div className="sp-chat-avatar">
                  <IoChatbubblesOutline />
                </div>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b' }}>
                    AI Study Architect & Guide
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                    Conversational Planner • Real-time timetable drafting
                  </div>
                </div>
              </div>
              <button
                className="sp-btn-glass"
                style={{ color: '#574db3', borderColor: 'rgba(87, 77, 179, 0.2)', background: '#f0edff', fontSize: '0.78rem' }}
                onClick={() => setArchitectChat([
                  {
                    role: 'assistant',
                    text: "Planning session reset. What exam, course, or subject are you targeting?",
                    timestamp: new Date().toISOString()
                  }
                ])}
              >
                <IoRefresh size={14} /> Clear Thread
              </button>
            </div>

            {/* Messages Feed */}
            <div className="sp-chat-messages-scroll">
              {architectChat.map((msg, idx) => (
                <div key={idx} className={`sp-chat-bubble ${msg.role}`}>
                  <div className="sp-bubble-content">
                    {msg.role === 'assistant' ? renderArchitectMessage(msg.text) : <div style={{ whiteSpace: 'pre-line' }}>{msg.text}</div>}
                    <div className="sp-bubble-time">
                      {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </div>
                  </div>
                </div>
              ))}
              {architectLoading && (
                <div className="sp-chat-bubble assistant">
                  <div className="sp-bubble-content" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="sp-pulse-dot" />
                    <span>AI Architect is tailoring your study plan...</span>
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Quick Prompt Chips */}
            <div className="sp-quick-chips">
              {ARCHITECT_PROMPTS.map((prompt, pIdx) => (
                <button
                  key={pIdx}
                  className="sp-quick-chip"
                  onClick={() => handleSendArchitectMessage(prompt)}
                  disabled={architectLoading}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Chat Input Form */}
            <form
              className="sp-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendArchitectMessage();
              }}
            >
              <input
                type="text"
                className="sp-chat-input"
                placeholder="Tell your AI Architect: e.g. 'I want a 45-day DSA plan studying 2 hours a day'..."
                value={architectInput}
                onChange={(e) => setArchitectInput(e.target.value)}
                disabled={architectLoading}
              />
              <button
                type="submit"
                className="sp-chat-send"
                disabled={architectLoading || !architectInput.trim()}
              >
                <IoSendOutline />
              </button>
            </form>
          </div>

          {/* Right: Live Plan Blueprint Preview Card */}
          <div className="sp-blueprint-card">
            <div className="sp-blueprint-header">
              <div className="sp-blueprint-badge">
                <IoDocumentTextOutline /> Live Plan Blueprint
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981' }}>
                Auto-Updating
              </span>
            </div>

            <div>
              <h3 className="sp-blueprint-title">
                {planDraft.title || 'Untitled Study Plan'}
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                {planDraft.goal || 'Tell the AI what you want to study to generate your blueprint.'}
              </p>
            </div>

            {/* Blueprint Meta Metrics */}
            <div className="sp-blueprint-meta-grid">
              <div className="sp-bp-meta-item">
                <span className="sp-bp-meta-label">Duration</span>
                <span className="sp-bp-meta-val">{planDraft.availableDays || 30} Days</span>
              </div>
              <div className="sp-bp-meta-item">
                <span className="sp-bp-meta-label">Pacing</span>
                <span className="sp-bp-meta-val">{planDraft.hoursPerDay || 2} hrs/day</span>
              </div>
              <div className="sp-bp-meta-item">
                <span className="sp-bp-meta-label">Difficulty</span>
                <span className="sp-bp-meta-val" style={{ textTransform: 'capitalize' }}>
                  {planDraft.difficulty || 'Intermediate'}
                </span>
              </div>
              <div className="sp-bp-meta-item">
                <span className="sp-bp-meta-label">Target Exam</span>
                <span className="sp-bp-meta-val">
                  {planDraft.examDate || 'Self-Paced'}
                </span>
              </div>
            </div>

            {/* Phase Structure Preview */}
            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                Roadmap Structure ({planDraft.phasesSummary?.length || 3} Phases):
              </span>
              <div className="sp-phases-list" style={{ marginTop: '6px' }}>
                {(planDraft.phasesSummary || [
                  'Phase 1: Foundations & Core Concepts',
                  'Phase 2: Targeted Practice & Numerical Problem Solving',
                  'Phase 3: High-Yield Revision & Mock Test Drills'
                ]).map((phase, phIdx) => (
                  <div key={phIdx} className="sp-phase-item-preview">
                    <span className="sp-phase-num">{phIdx + 1}</span>
                    <span>{phase}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Finalize Action Button */}
            <button
              className="sp-btn-finalize-calendar"
              onClick={handleFinalizePlan}
              disabled={actionLoading}
            >
              <IoCheckmark size={18} />
              {actionLoading ? 'Assigning Deadlines to Calendar...' : 'Finalize & Assign to Calendar'}
            </button>
            <div style={{ textAlign: 'center', fontSize: '0.72rem', color: '#64748b' }}>
              Assigns all tasks, review sessions, and deadlines to your dedicated calendar timetable.
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          VIEW 2: DEDICATED CALENDAR & TIMETABLE DASHBOARD
          ========================================================= */}
      {viewMode === 'calendar' && (
        <>
          {/* Hero Header */}
          <div className="sp-hero">
            <div className="sp-hero-content">
              <div className="sp-hero-badge">
                <IoCompassOutline /> Intelligent Learning Architecture
              </div>
              <h1 className="sp-hero-title">
                {activeRoadmap?.title || 'Personalized AI Study Planner'}
              </h1>
              <p className="sp-hero-subtitle">
                {activeRoadmap
                  ? `Goal: ${activeRoadmap.goal} • ${activeRoadmap.profile?.availableDays || 30} Days • ${activeRoadmap.totalHours || 60} Total Study Hours`
                  : 'Generate an exam-ready, daily timetable mapped to your real schedule and syllabus.'}
              </p>
            </div>

            <div className="sp-hero-actions">
              {/* Export Dropdown */}
              <div style={{ position: 'relative' }}>
                <button
                  className="sp-btn-glass"
                  onClick={() => setShowExportMenu(!showExportMenu)}
                >
                  <IoDownloadOutline /> Export <IoChevronDown size={14} />
                </button>
                {showExportMenu && (
                  <div style={{
                    position: 'absolute',
                    top: '110%',
                    right: 0,
                    background: '#ffffff',
                    borderRadius: '12px',
                    boxShadow: '0 12px 32px rgba(0,0,0,0.2)',
                    padding: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    zIndex: 50,
                    minWidth: '200px'
                  }}>
                    <button
                      onClick={() => { handleExportICS(); setShowExportMenu(false); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 12px',
                        border: 'none',
                        background: 'transparent',
                        color: '#1e293b',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        borderRadius: '8px'
                      }}
                      onMouseEnter={e => e.target.style.background = '#f1f5f9'}
                      onMouseLeave={e => e.target.style.background = 'transparent'}
                    >
                      <IoCalendarOutline color="#574db3" /> Sync Google/Apple (.ics)
                    </button>
                    <button
                      onClick={() => { window.print(); setShowExportMenu(false); }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 12px',
                        border: 'none',
                        background: 'transparent',
                        color: '#1e293b',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        borderRadius: '8px'
                      }}
                      onMouseEnter={e => e.target.style.background = '#f1f5f9'}
                      onMouseLeave={e => e.target.style.background = 'transparent'}
                    >
                      <IoDocumentTextOutline color="#2563eb" /> Print Timetable (PDF)
                    </button>
                  </div>
                )}
              </div>

              {/* Chat with AI Architect for this plan */}
              <button
                className="sp-btn-glass"
                onClick={() => setViewMode('architect')}
              >
                <IoChatbubblesOutline size={16} /> AI Architect Thread
              </button>

              {onClose && !isEmbedded && (
                <button
                  className="sp-btn-glass"
                  onClick={onClose}
                  style={{ background: 'rgba(239, 68, 68, 0.25)', borderColor: 'rgba(255, 255, 255, 0.4)', color: '#ffffff' }}
                  title="Close Study Planner"
                >
                  <IoClose size={16} /> Close
                </button>
              )}
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="sp-metrics-grid">
            <div className="sp-metric-card">
              <div className="sp-metric-icon" style={{ background: '#f0edff', color: '#574db3' }}>
                <IoTrendingUp />
              </div>
              <div className="sp-metric-info" style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="sp-metric-label">Overall Completion</div>
                  <div className="sp-metric-value">{progressPct}%</div>
                </div>
                <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '999px', margin: '4px 0', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #574db3, #10b981)',
                      borderRadius: '999px',
                      transition: 'width 0.3s ease'
                    }}
                  />
                </div>
                <div className="sp-metric-meta" style={{ color: '#574db3' }}>{completedTasks.length} of {allTasks.length} tasks completed</div>
              </div>
            </div>

            <div className="sp-metric-card">
              <div className="sp-metric-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                <IoTimeOutline />
              </div>
              <div className="sp-metric-info">
                <div className="sp-metric-label">Today's Remaining</div>
                <div className="sp-metric-value">{todayPending.length} Tasks</div>
                <div className="sp-metric-meta" style={{ color: '#d97706' }}>
                  ~{Number(todayPending.reduce((acc, t) => acc + (t.scheduledHours || t.estimatedHours || 1), 0).toFixed(1))} hrs scheduled
                </div>
              </div>
            </div>

            <div className="sp-metric-card">
              <div className="sp-metric-icon" style={{ background: '#ecfdf5', color: '#00685a' }}>
                <IoFlame />
              </div>
              <div className="sp-metric-info">
                <div className="sp-metric-label">Feasibility Level</div>
                <div className="sp-metric-value" style={{ fontSize: '1.25rem', color: '#00685a' }}>
                  {activeRoadmap?.feasibilityScore || '🟢 Highly Achievable'}
                </div>
                <div className="sp-metric-meta" style={{ color: '#059669' }}>Paced for high retention</div>
              </div>
            </div>

            <div className="sp-metric-card">
              <div className="sp-metric-icon" style={{ background: isPaceExtended ? '#fff7ed' : '#f5f3ff', color: isPaceExtended ? '#ea580c' : '#7c3aed' }}>
                <IoCalendar />
              </div>
              <div className="sp-metric-info">
                <div className="sp-metric-label">Target vs Projected Pace</div>
                <div className="sp-metric-value" style={{ fontSize: '1.18rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>{targetDays}d</span>
                  <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>➔</span>
                  <span style={{ color: isPaceExtended ? '#ea580c' : '#10b981', fontWeight: 800 }}>
                    {projectedDays}d Freq
                  </span>
                </div>
                <div className="sp-metric-meta" style={{ color: isPaceExtended ? '#ea580c' : '#059669', fontWeight: 700 }}>
                  {isPaceExtended ? `⚠️ +${projectedDays - targetDays}d extension (${shiftedTasks.length} shifted)` : `🟢 On Track (${targetDays}d target)`}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="sp-tab-nav">
            <button
              className={`sp-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
              onClick={() => setActiveTab('calendar')}
            >
              <IoCalendarOutline size={18} /> Dedicated Calendar & Deadlines
            </button>
            <button
              className={`sp-tab-btn ${activeTab === 'today' ? 'active' : ''}`}
              onClick={() => setActiveTab('today')}
            >
              <IoTimeOutline size={18} /> Today's Focus & Pomodoro
            </button>
            <button
              className={`sp-tab-btn ${activeTab === 'timeline' ? 'active' : ''}`}
              onClick={() => setActiveTab('timeline')}
            >
              <IoBookOutline size={18} /> Phases & Milestones
            </button>
            <button
              className={`sp-tab-btn ${activeTab === 'rebalance' ? 'active' : ''}`}
              onClick={() => setActiveTab('rebalance')}
            >
              <IoSwapHorizontal size={18} /> Smart Rebalancer
            </button>
          </div>

          {/* TAB 1: DEDICATED DAY-BY-DAY CALENDAR GRID WITH DEADLINES */}
          {activeTab === 'calendar' && (
            <div>
              {/* Color Legend Bar */}
              <div className="sp-calendar-legend">
                <span className="sp-legend-label">Task Types:</span>
                <div className="sp-legend-chips">
                  {TASK_COLOR_PALETTES.map(p => (
                    <span
                      key={p.id}
                      className="sp-legend-chip"
                      style={{ background: p.bg, color: p.text, borderColor: p.border }}
                    >
                      <span className="sp-legend-dot" style={{ background: p.dot }} />
                      {p.tag}
                    </span>
                  ))}
                  <span className="sp-legend-chip" style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }}>
                    <span className="sp-legend-dot" style={{ background: '#22c55e' }} />
                    ✓ Done
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>
                  Showing all {totalDays} scheduled calendar days with deadlines
                </span>
                <span style={{ fontSize: '0.8rem', color: '#574db3', fontWeight: 700 }}>
                  💡 Click any day card (e.g. Day 1) to inspect tasks, mark done, edit details, or shift dates
                </span>
              </div>

              <div className="sp-calendar-grid">
                {activeRoadmap?.dailySchedule?.map((day) => {
                  const isRest = day.isRestDay;
                  const isCurrentDay = day.dayIndex === 1;
                  const taskCount = day.tasks?.length || 0;
                  const completedCount = day.tasks?.filter(t => t.progress === 'completed').length || 0;
                  const allDone = taskCount > 0 && completedCount === taskCount;

                  const phaseCount = activeRoadmap?.phases?.length || 3;
                  const daysPerPhase = Math.max(1, Math.ceil(totalDays / phaseCount));
                  const phaseIndex = Math.min(Math.floor((day.dayIndex - 1) / daysPerPhase), phaseCount - 1);
                  const phaseStyle = getPhaseColor(phaseIndex);

                  return (
                    <div
                      key={day.dayIndex}
                      className={`sp-day-card ${isRest ? 'rest' : ''} ${isCurrentDay ? 'today' : ''}`}
                      onClick={() => {
                        setInspectedDayIndex(day.dayIndex);
                      }}
                      title={`Click to inspect Day ${day.dayIndex} tasks, mark done, edit or shift`}
                    >
                      {/* Top Phase Accent Stripe */}
                      <div
                        className="sp-day-phase-stripe"
                        style={{ background: isRest ? '#cbd5e1' : phaseStyle.gradient }}
                      />

                      {/* Day Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <span
                            className="sp-day-number-badge"
                            style={{
                              background: isCurrentDay ? '#574db3' : '#f1f5f9',
                              color: isCurrentDay ? '#ffffff' : '#334155'
                            }}
                          >
                            Day {day.dayIndex}
                          </span>
                          {isCurrentDay && <span className="sp-today-pill">Today</span>}
                          {allDone && <span className="sp-day-done-pill">✓ All Done</span>}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                          {day.dayOfWeek?.slice(0, 3) || `Day ${day.dayIndex}`}
                        </span>
                      </div>

                      {isRest ? (
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.8rem', fontWeight: 600, gap: '4px' }}>
                          <span style={{ fontSize: '1.2rem' }}>☕</span>
                          <span>Rest & Buffer Day</span>
                        </div>
                      ) : (
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b' }}>
                            {taskCount} Tasks {completedCount > 0 && `(${completedCount} done)`}
                          </span>
                          {day.tasks?.slice(0, 3).map((t, tIdx) => {
                            const color = getTaskColor(t, tIdx);
                            return (
                              <div
                                key={t.id ? `${t.id}_${tIdx}` : `task_${day.dayIndex}_${tIdx}`}
                                className={`sp-calendar-task-pill ${t.progress === 'completed' ? 'completed' : ''}`}
                                style={{
                                  background: color.bg,
                                  color: color.text,
                                  borderColor: color.border
                                }}
                                title={`${t.title || t.label} (${color.tag})`}
                              >
                                <span className="sp-task-pill-dot" style={{ background: color.dot }} />
                                <span className="sp-task-pill-title">{t.title || t.label}</span>
                                {t.scheduledHours && (
                                  <span className="sp-task-pill-hrs" style={{ color: color.text }}>
                                    {Number(t.scheduledHours.toFixed(1))}h
                                  </span>
                                )}
                              </div>
                            );
                          })}
                          {taskCount > 3 && (
                            <span className="sp-calendar-more-tasks" style={{ color: phaseStyle.text }}>
                              +{taskCount - 3} more tasks
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: TODAY'S FOCUS & POMODORO */}
          {activeTab === 'today' && (
            <div className="sp-today-grid">
              {/* Left: Today's Tasks */}
              <div className="sp-card">
                <div className="sp-card-header">
                  <h3 className="sp-card-title">
                    <IoCheckmarkCircleOutline color="#574db3" size={20} />
                    Today's Scheduled Deadlines
                  </h3>
                  <button
                    className="sp-btn-glass"
                    style={{ color: '#574db3', borderColor: 'rgba(87, 77, 179, 0.25)', background: '#f0edff', fontSize: '0.78rem' }}
                    onClick={() => {
                      setSelectedDayIndexForTask(1);
                      setShowCustomTaskModal(true);
                    }}
                  >
                    <IoAdd size={14} /> Add Task
                  </button>
                </div>

                {todayPending.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
                    <IoCheckmarkCircle size={48} color="#10b981" style={{ marginBottom: '0.75rem' }} />
                    <p style={{ fontWeight: 700, margin: 0, fontSize: '1rem', color: '#1e293b' }}>
                      All clear for today!
                    </p>
                    <p style={{ fontSize: '0.85rem', margin: '4px 0 0' }}>
                      You have completed all scheduled tasks for today. Great dedication!
                    </p>
                  </div>
                ) : (
                  <div>
                    {activeRoadmap?.dailySchedule?.[0]?.tasks?.map((task, taskIdx) => {
                      const color = getTaskColor(task, taskIdx);
                      const isDone = task.progress === 'completed';
                      return (
                        <div
                          key={task.id ? `${task.id}_${taskIdx}` : `today_task_${taskIdx}`}
                          className={`sp-task-item ${isDone ? 'completed' : ''}`}
                          style={{
                            borderLeft: `4.5px solid ${color.accent}`,
                            background: isDone ? '#f0fdf4' : '#ffffff'
                          }}
                        >
                          <div className="sp-task-left">
                            <button
                              className="sp-checkbox"
                              style={{
                                borderColor: isDone ? '#22c55e' : color.border,
                                background: isDone ? '#22c55e' : '#ffffff'
                              }}
                              onClick={() => handleToggleTask(task.id, task.progress)}
                            >
                              <IoCheckmark size={14} color={isDone ? '#ffffff' : 'transparent'} />
                            </button>
                            <div className="sp-task-details">
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span className="sp-task-title">{task.title || task.label}</span>
                                <span
                                  className="sp-task-type-badge"
                                  style={{
                                    background: color.badgeBg,
                                    color: color.badgeText,
                                    borderColor: color.border
                                  }}
                                >
                                  {color.tag}
                                </span>
                              </div>
                              <span className="sp-task-sub">
                                <span style={{ color: color.text, fontWeight: 700 }}>⏱️ ~{Number((task.scheduledHours || task.estimatedHours || 1).toFixed(1))} hrs</span>
                                {task.milestoneTitle && <span>• {task.milestoneTitle}</span>}
                              </span>
                            </div>
                          </div>

                          <div className="sp-task-actions">
                            <button
                              className="sp-btn-glass"
                              style={{
                                padding: '5px 12px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: activeTaskId === task.id ? '#ffffff' : color.text,
                                background: activeTaskId === task.id ? color.accent : color.bg,
                                borderColor: color.border
                              }}
                              onClick={() => {
                                setActiveTaskId(task.id);
                                setPomoRunning(true);
                              }}
                            >
                              <IoPlay size={12} /> {activeTaskId === task.id ? 'Focusing' : 'Focus'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Pomodoro Clock */}
              <div className="sp-card">
                <div className="sp-card-header">
                  <h3 className="sp-card-title">
                    <IoTimeOutline color="#574db3" size={20} />
                    Live Focus Session
                  </h3>
                </div>

                <div className="sp-pomo-box">
                  <div className="sp-pomo-modes">
                    <button
                      className={`sp-pomo-mode-btn ${pomoMode === 25 ? 'active' : ''}`}
                      onClick={() => switchPomoMode(25)}
                    >
                      25 min
                    </button>
                    <button
                      className={`sp-pomo-mode-btn ${pomoMode === 50 ? 'active' : ''}`}
                      onClick={() => switchPomoMode(50)}
                    >
                      50 min Deep
                    </button>
                    <button
                      className={`sp-pomo-mode-btn ${pomoMode === 5 ? 'active' : ''}`}
                      onClick={() => switchPomoMode(5)}
                    >
                      5 min Break
                    </button>
                  </div>

                  <div className="sp-pomo-clock">
                    {formatTimer(pomoTime)}
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      className="sp-btn-primary"
                      style={{
                        background: pomoRunning ? '#f59e0b' : '#10b981',
                        color: '#ffffff',
                        padding: '0.65rem 1.6rem'
                      }}
                      onClick={() => setPomoRunning(!pomoRunning)}
                    >
                      {pomoRunning ? <><IoPause size={16} /> Pause</> : <><IoPlay size={16} /> Start Focus</>}
                    </button>
                    <button
                      className="sp-btn-glass"
                      style={{ color: '#64748b', borderColor: '#cbd5e1', background: '#f8fafc' }}
                      onClick={() => switchPomoMode(pomoMode)}
                    >
                      <IoRefresh size={16} /> Reset
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PHASES & MILESTONES */}
          {activeTab === 'timeline' && (
            <div>
              {activeRoadmap?.phases?.map((phase, pIdx) => {
                const phaseStyle = getPhaseColor(pIdx);
                return (
                  <div key={phase.id || pIdx} className="sp-phase-card" style={{ borderTop: `4px solid ${phaseStyle.text}` }}>
                    <div className="sp-phase-header">
                      <div>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            color: phaseStyle.text,
                            background: phaseStyle.lightBg,
                            padding: '3px 10px',
                            borderRadius: '6px',
                            textTransform: 'uppercase'
                          }}
                        >
                          Phase {pIdx + 1}
                        </span>
                        <h4 style={{ margin: '4px 0 0', fontSize: '1.05rem', fontWeight: 800, color: '#1e293b' }}>
                          {phase.title}
                        </h4>
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '4px 10px', borderRadius: '8px' }}>
                        ⏳ ~{phase.durationDays || 7} Days • {phase.estimatedHours || 14} hrs
                      </span>
                    </div>

                    <div className="sp-milestone-grid">
                      {phase.milestones?.map((milestone, mIdx) => (
                        <div key={milestone.id ? `${milestone.id}_${mIdx}` : `m_${mIdx}`} className="sp-milestone-card">
                          <div>
                            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b', marginBottom: '6px' }}>
                              {milestone.title}
                            </div>
                            <div style={{ marginBottom: '8px' }}>
                              {milestone.topics?.map((topic, tIdx) => {
                                const chipColor = TASK_COLOR_PALETTES[tIdx % TASK_COLOR_PALETTES.length];
                                return (
                                  <span
                                    key={tIdx}
                                    className="sp-topic-chip"
                                    style={{
                                      background: chipColor.bg,
                                      color: chipColor.text,
                                      borderColor: chipColor.border,
                                      border: '1px solid'
                                    }}
                                  >
                                    {topic}
                                  </span>
                                );
                              })}
                            </div>
                            {milestone.outcome && (
                              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
                                🎯 {milestone.outcome}
                              </p>
                            )}
                          </div>

                          <button
                            className="sp-btn-glass"
                            style={{
                              width: '100%',
                              justifyContent: 'center',
                              color: phaseStyle.text,
                              background: phaseStyle.lightBg,
                              borderColor: phaseStyle.border,
                              marginTop: '0.5rem',
                              fontWeight: 700
                            }}
                            onClick={() => handleOpenStudyAids(milestone)}
                          >
                            <IoBookOutline size={14} /> AI Flashcards & Quiz
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: SMART REBALANCER */}
          {activeTab === 'rebalance' && (
            <div className="sp-card">
              <div className="sp-card-header">
                <h3 className="sp-card-title">
                  <IoSwapHorizontal color="#574db3" size={20} />
                  Adaptive Schedule Rebalancer
                </h3>
              </div>
              <p style={{ color: '#64748b', fontSize: '0.88rem', lineHeight: 1.5, margin: '0 0 1.25rem' }}>
                Life happens! If you fell sick, had unexpected obligations, or got behind on your study schedule, our Smart Rebalancer will redistribute all unfinished and missed tasks evenly across your remaining study days without increasing your daily stress.
              </p>

              <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1e293b', marginBottom: '4px' }}>
                  Pending Tasks to Rebalance:
                </div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#574db3' }}>
                  {allTasks.filter(t => t.progress !== 'completed').length} Tasks
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  Will be rebalanced across {totalDays} scheduled calendar days.
                </div>
              </div>

              <button
                className="sp-btn-primary"
                style={{ background: '#574db3', color: '#ffffff', padding: '0.75rem 1.6rem' }}
                onClick={handleRebalance}
                disabled={actionLoading}
              >
                <IoRefresh size={18} /> {actionLoading ? 'Rebalancing...' : 'Run Smart Rebalancing Now'}
              </button>
            </div>
          )}
        </>
      )}

      {/* =========================================================
          MODALS: Custom Task Insertion & Flashcards/Quiz & Day Inspector
          ========================================================= */}

      {/* 0. Day Schedule & Tasks Inspector Modal */}
      {inspectedDayIndex !== null && (() => {
        const inspectedDay = activeRoadmap?.dailySchedule?.find(d => d.dayIndex === inspectedDayIndex) || {
          dayIndex: inspectedDayIndex,
          dayOfWeek: `Day ${inspectedDayIndex}`,
          tasks: [],
          isRestDay: false
        };
        const dayTasks = inspectedDay.tasks || [];
        const dayDone = dayTasks.filter(t => t.progress === 'completed');
        const dayPct = dayTasks.length > 0 ? Math.round((dayDone.length / dayTasks.length) * 100) : 0;
        const availableDaysList = Array.from({ length: Math.max(totalDays + 5, maxScheduledDay + 3) }, (_, i) => i + 1);

        return (
          <div className="sp-modal-overlay" onClick={() => { setInspectedDayIndex(null); handleCancelEditTask(); }}>
            <div className="sp-day-inspector-modal" onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="sp-day-inspector-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span className="sp-day-number-badge" style={{ background: '#574db3', color: '#ffffff' }}>
                      Day {inspectedDay.dayIndex}
                    </span>
                    <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1e293b' }}>
                      {inspectedDay.dayOfWeek || `Day ${inspectedDay.dayIndex}`} Schedule
                    </span>
                    {inspectedDay.isRestDay && (
                      <span className="sp-status-chip" style={{ background: '#fef3c7', color: '#92400e' }}>
                        ☕ Rest & Buffer Day
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Inspect assigned tasks, check off completed work, edit details, or shift to another day.
                  </div>
                </div>
                <button
                  className="sp-btn-glass"
                  style={{ color: '#1e293b' }}
                  onClick={() => { setInspectedDayIndex(null); handleCancelEditTask(); }}
                >
                  <IoClose size={18} />
                </button>
              </div>

              {/* Day Progress Meter */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                <span>Day Progress: {dayDone.length} of {dayTasks.length} Completed</span>
                <span style={{ color: '#574db3' }}>{dayPct}%</span>
              </div>
              <div className="sp-day-inspector-progress-bar">
                <div className="sp-day-inspector-progress-fill" style={{ width: `${dayPct}%` }} />
              </div>

              {/* Pace & Frequency Banner */}
              <div className="sp-inspector-pace-banner">
                <div className="sp-inspector-pace-item">
                  <span className="sp-inspector-pace-label">Target Duration</span>
                  <span className="sp-inspector-pace-val" style={{ color: '#574db3' }}>{targetDays} Days</span>
                </div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>➔</div>
                <div className="sp-inspector-pace-item">
                  <span className="sp-inspector-pace-label">Projected Frequency</span>
                  <span className="sp-inspector-pace-val" style={{ color: isPaceExtended ? '#ea580c' : '#10b981' }}>
                    {projectedDays} Days Freq
                  </span>
                </div>
                <div className="sp-inspector-pace-item" style={{ alignItems: 'flex-end' }}>
                  <span className="sp-inspector-pace-label">Schedule Pace</span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: isPaceExtended ? '#ea580c' : '#059669' }}>
                    {isPaceExtended ? `⚠️ +${projectedDays - targetDays}d extension` : '🟢 On Track'}
                  </span>
                </div>
              </div>

              {/* Tasks List */}
              <div className="sp-day-inspector-tasks-list">
                {dayTasks.length === 0 ? (
                  <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94a3b8', background: '#f8fafc', borderRadius: '14px', border: '1.5px dashed #cbd5e1' }}>
                    <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>📝</div>
                    <div style={{ fontWeight: 700, color: '#475569', marginBottom: '4px' }}>No tasks assigned for Day {inspectedDay.dayIndex}</div>
                    <div style={{ fontSize: '0.78rem' }}>You can add a task below or shift tasks from other days into this slot.</div>
                  </div>
                ) : (
                  dayTasks.map((t, idx) => {
                    const color = getTaskColor(t, idx);
                    const isEditing = editingTaskId === t.id;
                    const isCompleted = t.progress === 'completed';

                    return (
                      <div
                        key={t.id || `task_${idx}`}
                        className={`sp-inspector-task-card ${isCompleted ? 'completed' : ''}`}
                        style={{
                          background: color.bg,
                          borderColor: color.border
                        }}
                      >
                        {/* Checkbox Button */}
                        <button
                          type="button"
                          className={`sp-inspector-checkbox ${isCompleted ? 'checked' : ''}`}
                          onClick={() => handleToggleTask(t.id, t.progress)}
                          title={isCompleted ? 'Mark as Pending' : 'Mark as Done'}
                        >
                          {isCompleted ? (
                            <IoCheckmarkCircle size={24} style={{ color: '#10b981' }} />
                          ) : (
                            <IoCheckmarkCircleOutline size={24} style={{ color: '#94a3b8' }} />
                          )}
                        </button>

                        {/* Task Content / Inline Edit Mode */}
                        {isEditing ? (
                          <div className="sp-inspector-edit-form">
                            <input
                              type="text"
                              className="sp-input"
                              style={{ padding: '6px 10px', fontSize: '0.85rem' }}
                              value={editTaskTitle}
                              onChange={(e) => setEditTaskTitle(e.target.value)}
                              placeholder="Task title..."
                              autoFocus
                            />
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                                <span>Hours:</span>
                                <input
                                  type="number"
                                  min="0.5"
                                  max="8"
                                  step="0.5"
                                  className="sp-input"
                                  style={{ width: '60px', padding: '4px 6px', fontSize: '0.8rem' }}
                                  value={editTaskHours}
                                  onChange={(e) => setEditTaskHours(e.target.value)}
                                />
                              </div>
                              <select
                                className="sp-shift-dropdown"
                                value={editTaskCategory}
                                onChange={(e) => setEditTaskCategory(e.target.value)}
                              >
                                {TASK_COLOR_PALETTES.map(p => (
                                  <option key={p.id} value={p.id}>{p.tag} - {p.name}</option>
                                ))}
                              </select>
                              <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="sp-btn-glass"
                                  style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                                  onClick={handleCancelEditTask}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className="sp-btn-primary"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem', background: '#574db3' }}
                                  onClick={() => handleSaveEditTask(t.id)}
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '3px' }}>
                                <span
                                  style={{
                                    fontSize: '0.88rem',
                                    fontWeight: 700,
                                    color: color.text,
                                    textDecoration: isCompleted ? 'line-through' : 'none'
                                  }}
                                >
                                  {t.title || t.label}
                                </span>
                                {(t.scheduledHours || t.estimatedHours) && (
                                  <span
                                    style={{
                                      fontSize: '0.72rem',
                                      fontWeight: 800,
                                      padding: '2px 7px',
                                      borderRadius: '6px',
                                      background: color.badgeBg,
                                      color: color.badgeText
                                    }}
                                  >
                                    {Number((t.scheduledHours || t.estimatedHours).toFixed(1))}h
                                  </span>
                                )}
                                <span
                                  style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    padding: '2px 6px',
                                    borderRadius: '6px',
                                    background: '#ffffff',
                                    color: color.text,
                                    border: `1px solid ${color.border}`
                                  }}
                                >
                                  {color.tag}
                                </span>
                                {t.shiftedFromDay && (
                                  <span className="sp-shifted-tag" title={`Shifted from Day ${t.shiftedFromDay}`}>
                                    ↪ From Day {t.shiftedFromDay}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Action Buttons: Edit & Shift */}
                            <div className="sp-inspector-actions">
                              <button
                                type="button"
                                className="sp-btn-task-action"
                                onClick={() => handleStartEditTask(t)}
                                title="Edit task details"
                              >
                                <IoCreateOutline size={14} /> Edit
                              </button>

                              <button
                                type="button"
                                className="sp-btn-task-action"
                                onClick={() => handleShiftTask(t.id, inspectedDay.dayIndex, inspectedDay.dayIndex + 1)}
                                title="Quick Postpone: Shift task to +1 Day"
                                style={{ background: '#fffbeb', borderColor: '#fde68a', color: '#b45309' }}
                              >
                                <IoArrowForwardOutline size={12} /> +1 Day
                              </button>

                              <select
                                className="sp-shift-dropdown"
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleShiftTask(t.id, inspectedDay.dayIndex, Number(e.target.value));
                                  }
                                }}
                                title="Shift task to another day"
                              >
                                <option value="" disabled>Shift Day ➔</option>
                                <option value={inspectedDay.dayIndex + 1}>+1 Day (Day {inspectedDay.dayIndex + 1})</option>
                                {availableDaysList.filter(d => d !== inspectedDay.dayIndex && d !== inspectedDay.dayIndex + 1).map(d => (
                                  <option key={d} value={d}>Day {d}</option>
                                ))}
                              </select>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  className="sp-btn-glass"
                  style={{ color: '#574db3', borderColor: 'rgba(87, 77, 179, 0.3)', background: '#f5f3ff', fontWeight: 700, fontSize: '0.82rem' }}
                  onClick={() => {
                    setSelectedDayIndexForTask(inspectedDay.dayIndex);
                    setShowCustomTaskModal(true);
                  }}
                >
                  <IoAdd size={16} /> Add Task to Day {inspectedDay.dayIndex}
                </button>

                <button
                  type="button"
                  className="sp-btn-primary"
                  style={{ background: '#574db3', color: '#ffffff', padding: '8px 18px', fontSize: '0.82rem' }}
                  onClick={() => { setInspectedDayIndex(null); handleCancelEditTask(); }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1. Add Custom Task Modal */}
      {showCustomTaskModal && (
        <div className="sp-modal-overlay" onClick={() => setShowCustomTaskModal(false)}>
          <div className="sp-modal" onClick={e => e.stopPropagation()}>
            <div className="sp-modal-header">
              <h3 className="sp-modal-title">Add Task to Day {selectedDayIndexForTask}</h3>
              <button className="sp-btn-glass" style={{ color: '#1e293b' }} onClick={() => setShowCustomTaskModal(false)}>
                <IoClose size={18} />
              </button>
            </div>

            <form onSubmit={handleAddCustomTask}>
              <div className="sp-form-group">
                <label className="sp-label">Task Name or Topic</label>
                <input
                  type="text"
                  className="sp-input"
                  placeholder="e.g. Solve LeetCode DP 5 problems, Chemistry numericals..."
                  value={customTaskInput}
                  onChange={e => setCustomTaskInput(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="sp-form-group">
                <label className="sp-label">Estimated Hours</label>
                <input
                  type="number"
                  min="0.5"
                  max="8"
                  step="0.5"
                  className="sp-input"
                  value={customTaskHours}
                  onChange={e => setCustomTaskHours(Number(e.target.value))}
                />
              </div>

              <div className="sp-form-group">
                <label className="sp-label">Task Category & Color Palette</label>
                <div className="sp-category-selector">
                  {TASK_COLOR_PALETTES.map(p => {
                    const isSelected = customTaskCategory === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`sp-cat-chip-btn ${isSelected ? 'active' : ''}`}
                        style={{
                          background: isSelected ? p.bg : '#f8fafc',
                          borderColor: isSelected ? p.accent : '#e2e8f0',
                          color: isSelected ? p.text : '#475569'
                        }}
                        onClick={() => setCustomTaskCategory(p.id)}
                      >
                        <span className="sp-legend-dot" style={{ background: p.dot }} />
                        {p.tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="sp-btn-glass"
                  style={{ color: '#64748b' }}
                  onClick={() => setShowCustomTaskModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sp-btn-primary"
                  style={{ background: '#574db3', color: '#ffffff' }}
                  disabled={actionLoading || !customTaskInput.trim()}
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Milestone AI Study Aids Modal (Flashcards & Quiz) */}
      {showStudyAidsModal && (
        <div className="sp-modal-overlay" onClick={() => setShowStudyAidsModal(false)}>
          <div className="sp-modal" onClick={e => e.stopPropagation()}>
            <div className="sp-modal-header">
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#574db3', textTransform: 'uppercase' }}>
                  AI Study Aids
                </span>
                <h3 className="sp-modal-title" style={{ fontSize: '1.15rem' }}>
                  {selectedMilestone?.title}
                </h3>
              </div>
              <button className="sp-btn-glass" style={{ color: '#1e293b' }} onClick={() => setShowStudyAidsModal(false)}>
                <IoClose size={18} />
              </button>
            </div>

            {studyAidsLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#574db3' }}>
                <span className="sp-pulse-dot" style={{ margin: '0 auto 10px', display: 'block' }} />
                <p style={{ fontWeight: 700 }}>Generating interactive flashcards & quiz...</p>
              </div>
            ) : (
              <div>
                {/* 3D Flashcard Section */}
                {flashcards.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>
                        Flashcard {currentCardIdx + 1} of {flashcards.length}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        (Click to flip)
                      </span>
                    </div>

                    <div
                      className={`sp-flashcard-wrap ${isFlipped ? 'flipped' : ''}`}
                      onClick={() => setIsFlipped(!isFlipped)}
                    >
                      <div className="sp-flashcard-inner">
                        <div className="sp-flashcard-face sp-flashcard-front">
                          <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', opacity: 0.8, marginBottom: '8px' }}>
                            Question / Concept
                          </span>
                          <p style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>
                            {flashcards[currentCardIdx]?.front}
                          </p>
                        </div>
                        <div className="sp-flashcard-face sp-flashcard-back">
                          <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#574db3', fontWeight: 700, marginBottom: '8px' }}>
                            Explanation / Answer
                          </span>
                          <p style={{ fontSize: '0.95rem', margin: 0, lineHeight: 1.45 }}>
                            {flashcards[currentCardIdx]?.back}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <button
                        className="sp-btn-glass"
                        style={{ color: '#1e293b' }}
                        disabled={currentCardIdx === 0}
                        onClick={() => {
                          setCurrentCardIdx(c => c - 1);
                          setIsFlipped(false);
                        }}
                      >
                        ← Prev
                      </button>
                      <button
                        className="sp-btn-glass"
                        style={{ color: '#1e293b' }}
                        disabled={currentCardIdx === flashcards.length - 1}
                        onClick={() => {
                          setCurrentCardIdx(c => c + 1);
                          setIsFlipped(false);
                        }}
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}

                {/* Practice Quiz */}
                {quiz.length > 0 && (
                  <div style={{ marginTop: '1.5rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem' }}>
                    <h4 style={{ margin: '0 0 1rem', fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>
                      Self-Test Practice Questions
                    </h4>
                    {quiz.map((q, qIdx) => (
                      <div key={qIdx} style={{ marginBottom: '1.15rem', background: '#f8fafc', padding: '1rem', borderRadius: '12px' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1e293b', marginBottom: '8px' }}>
                          Q{qIdx + 1}. {q.question}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {q.options?.map((opt, oIdx) => {
                            const selected = quizAnswers[qIdx] === opt;
                            const isCorrect = opt === q.answer;
                            let btnBg = '#ffffff';
                            let btnBorder = '#cbd5e1';
                            if (quizAnswers[qIdx]) {
                              if (isCorrect) {
                                btnBg = '#dcfce7';
                                btnBorder = '#16a34a';
                              } else if (selected) {
                                btnBg = '#fee2e2';
                                btnBorder = '#dc2626';
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                style={{
                                  textAlign: 'left',
                                  padding: '7px 12px',
                                  borderRadius: '8px',
                                  border: `1.5px solid ${btnBorder}`,
                                  background: btnBg,
                                  cursor: 'pointer',
                                  fontSize: '0.82rem'
                                }}
                                onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: opt }))}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {/* PERMANENT DELETION WARNING MODAL */}
      <AnimatePresence>
        {planToDelete && (
          <div className="sp-delete-modal-overlay" onClick={() => !isDeleting && setPlanToDelete(null)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="sp-delete-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sp-delete-warning-icon-wrapper">
                <IoWarning size={38} />
              </div>

              <h3 className="sp-delete-warning-title">Delete Study Plan?</h3>

              <div className="sp-delete-plan-target">
                <span className="sp-delete-plan-name">"{planToDelete.title || planToDelete.goal || 'Study Plan'}"</span>
                {planToDelete.isFinalized && (
                  <span className="sp-delete-plan-meta">
                    {planToDelete.dailySchedule?.length || 30} Scheduled Days • {planToDelete.phases?.length || 0} Phases
                  </span>
                )}
              </div>

              <div className="sp-delete-warning-alert-box">
                <div className="sp-delete-alert-header">
                  <IoAlertCircle size={18} />
                  <span>⚠️ WARNING: Saved Progress Will Be Lost!</span>
                </div>
                <p className="sp-delete-alert-text">
                  Agar aapne ye study plan delete kiya, toh iski <strong>saari saved progress</strong>, 
                  <strong>completed tasks</strong>, <strong>assigned calendar deadlines</strong>, aur 
                  <strong>AI chat history</strong> hamesha ke liye khatam ho jayegi!
                </p>
                <ul className="sp-delete-loss-list">
                  <li>❌ All scheduled tasks & completion checkmarks</li>
                  <li>❌ Dedicated sprint calendar deadlines and timetable</li>
                  <li>❌ AI Study Architect conversation & revision history</li>
                </ul>
                <p className="sp-delete-alert-note">
                  ⚠️ This action is permanent and cannot be recovered.
                </p>
              </div>

              <div className="sp-delete-modal-actions">
                <button
                  type="button"
                  className="sp-btn-cancel-delete"
                  onClick={() => setPlanToDelete(null)}
                  disabled={isDeleting}
                >
                  Cancel / Keep Plan
                </button>
                <button
                  type="button"
                  className="sp-btn-confirm-delete"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    'Deleting...'
                  ) : (
                    <>
                      <IoTrashOutline size={16} /> Yes, Delete Permanently
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
