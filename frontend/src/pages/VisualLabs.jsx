import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoCameraOutline,
  IoChevronForward,
  IoCloudUploadOutline,
  IoColorPaletteOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoGitNetworkOutline,
  IoOpenOutline,
  IoPlayOutline,
  IoBrushOutline,
  IoRefreshOutline,
  IoShapesOutline,
  IoSparklesOutline,
  IoStopOutline,
  IoTrashOutline,
  IoAddOutline,
  IoRemoveOutline,
  IoArrowUndoOutline,
  IoArrowRedoOutline,
  IoCloseOutline,
  IoSaveOutline,
  IoContractOutline,
  IoCalendarOutline,
  IoChatbubbleEllipsesOutline,
  IoBookOutline,
  IoTrendingUpOutline,
  IoTimeOutline,
  IoFolderOpenOutline,
} from 'react-icons/io5';
import { jsPDF } from 'jspdf';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import { analyzeSyllabus, generateFlowchartAI, generateMindmapAI } from '../services/api';
import {
  buildSyllabusVisualModel,
  downloadSvgAsset,
  generateSyllabusFlowchartSVG,
  generateSyllabusMindmapSVG,
} from '../utils/mindmapGenerator';
import { FLOWCHART_THEMES } from '../utils/flowchartThemes';
import { MINDMAP_THEMES } from '../utils/mindmapThemes';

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

const LABS = [
  { id: 'mindmap', title: 'Mind Maps', detail: 'Upload a syllabus and build connected revision trees.', icon: IoGitNetworkOutline },
  { id: 'flowchart', title: 'Flowcharts', detail: 'Turn the syllabus into a step-by-step study sequence.', icon: IoShapesOutline },
  { id: 'board', title: 'Concept Boards', detail: 'Arrange topics, priorities, and revision notes on one canvas.', icon: IoColorPaletteOutline },
  { id: 'roadmap', title: 'Roadmap Generator', detail: 'Build a personalized AI learning roadmap mapped to your schedule.', icon: IoCalendarOutline },
];



function svgDataUri(svg = '') {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function downloadTextBlob(text, fileName) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function safeFileName(value = 'visual-lab') {
  return String(value)
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase() || 'visual-lab';
}

function getPointFromClient(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function scoreCameraLabel(label = '') {
  const value = String(label || '').toLowerCase();

  let score = 0;
  if (/integrated|built-in|internal|webcam|facetime|front/i.test(value)) score += 5;
  if (/hd|fhd|full hd/i.test(value)) score += 2;
  if (/usb/i.test(value)) score += 1;

  if (/phone|android|iphone|droid|mobile|continuity/i.test(value)) score -= 8;
  if (/droidcam|epoccam|ivcam|iriun|obs|virtual/i.test(value)) score -= 10;

  return score;
}

function isPhoneOrVirtualCamera(label = '') {
  const value = String(label || '').toLowerCase();
  return /phone|android|iphone|redmi|mi\s|mobile|continuity|droidcam|epoccam|ivcam|iriun|obs|virtual/i.test(value);
}

function rankVideoInputs(devices = []) {
  const videoInputs = devices.filter((device) => device.kind === 'videoinput');
  return [...videoInputs].sort((a, b) => scoreCameraLabel(b.label) - scoreCameraLabel(a.label));
}

function pickPreferredCameraDevice(devices = []) {
  const videoInputs = rankVideoInputs(devices);
  if (!videoInputs.length) return null;

  const nonPhone = videoInputs.find((device) => !isPhoneOrVirtualCamera(device.label));
  return nonPhone || videoInputs[0] || null;
}

export default function VisualLabs() {
  const [activeLab, setActiveLab] = useState('mindmap');
  const [subject, setSubject] = useState('General');
  const [level, setLevel] = useState('college');
  const [syllabusFile, setSyllabusFile] = useState(null);
  const [syllabusText, setSyllabusText] = useState('');
  const [inputMode, setInputMode] = useState('file');
  const [syllabusInfo, setSyllabusInfo] = useState(null);
  const [syllabusAnswer, setSyllabusAnswer] = useState('');
  const [syllabusLoading, setSyllabusLoading] = useState(false);
  const [syllabusError, setSyllabusError] = useState('');
  const [visualMessage, setVisualMessage] = useState('Upload a syllabus PDF to generate premium mind maps, flowcharts, and concept boards.');

  // Flowchart Generator states
  const [flowchartData, setFlowchartData] = useState(() => {
    try {
      const saved = localStorage.getItem('educolink_active_flowchart');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [flowchartPrompt, setFlowchartPrompt] = useState('');
  const [flowchartLoading, setFlowchartLoading] = useState(false);
  const [flowchartError, setFlowchartError] = useState('');
  const [flowchartTheme, setFlowchartTheme] = useState('colorful');
  const [isCanvasMaximized, setIsCanvasMaximized] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success', visible: false });

  const showToast = (message, type = 'success') => {
    setToast({ message, type, visible: true });
  };

  useEffect(() => {
    if (toast.visible) {
      const timer = setTimeout(() => {
        setToast(prev => ({ ...prev, visible: false }));
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast.visible]);

  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [draggedNodeId, setDraggedNodeId] = useState(null);
  const [connectingSourceId, setConnectingSourceId] = useState(null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [flowchartInputMode, setFlowchartInputMode] = useState('prompt'); // 'prompt' | 'syllabus'
  const [flowchartLoadingPhase, setFlowchartLoadingPhase] = useState('');
  const [savedFlowcharts, setSavedFlowcharts] = useState(() => {
    try {
      const saved = localStorage.getItem('educolink_saved_flowcharts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Mindmap Generator states
  const [mindmapData, setMindmapData] = useState(() => {
    try {
      const saved = localStorage.getItem('educolink_active_mindmap');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [mindmapPrompt, setMindmapPrompt] = useState('');
  const [mindmapLoading, setMindmapLoading] = useState(false);
  const [mindmapError, setMindmapError] = useState('');
  const [mindmapTheme, setMmTheme] = useState('modern');
  const [isMmCanvasMaximized, setIsMmCanvasMaximized] = useState(false);
  const [mmZoom, setMmZoom] = useState(1);
  const [mmPanOffset, setMmPanOffset] = useState({ x: 0, y: 0 });
  const [isDraggingMmCanvas, setIsDraggingMmCanvas] = useState(false);
  const [mmDragStart, setMmDragStart] = useState({ x: 0, y: 0 });
  const [selectedMmNodeId, setSelectedMmNodeId] = useState(null);
  const [draggedMmNodeId, setDraggedMmNodeId] = useState(null);
  const [connectingMmSourceId, setConnectingMmSourceId] = useState(null);
  const [mmUndoStack, setMmUndoStack] = useState([]);
  const [mmRedoStack, setMmRedoStack] = useState([]);
  const [collapsedMmNodeIds, setCollapsedMmNodeIds] = useState(new Set());
  const [isMmLegendCollapsed, setIsMmLegendCollapsed] = useState(false);
  const [mmGlobalFont, setMmGlobalFont] = useState('Default');
  const [mindmapInputMode, setMindmapInputMode] = useState('prompt'); // 'prompt' | 'syllabus'
  const [mindmapLoadingPhase, setMindmapLoadingPhase] = useState('');
  const [savedMindmaps, setSavedMindmaps] = useState(() => {
    try {
      const saved = localStorage.getItem('educolink_saved_mindmaps');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const canvasAreaRef = useRef(null);

  // Roadmap Planner specific state variables
  const [activeRoadmap, setActiveRoadmap] = useState(null);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapChatHistory, setRoadmapChatHistory] = useState([
    { role: 'assistant', content: '👋 Hello! I am your AI Learning Mentor. I can design a completely personalized study plan for you. What would you like to learn today?' }
  ]);
  const [roadmapChatInput, setRoadmapChatInput] = useState('');
  const [roadmapOnboardingStep, setRoadmapOnboardingStep] = useState(0); // 0: goal, 1: level/prior, 2: hours, 3: days/deadline, 4: style, 5: commitments, 6: generate
  const [roadmapProfile, setRoadmapProfile] = useState({
    goal: '',
    currentLevel: 'beginner',
    existingKnowledge: [],
    targetOutcome: '',
    availableDays: 30,
    hoursPerDay: 1.5,
    preferredStudyStyle: ['practice', 'projects'],
    constraints: [],
    schedule: {
      Monday: 1.5,
      Tuesday: 1.5,
      Wednesday: 1.5,
      Thursday: 1.5,
      Friday: 1.5,
      Saturday: 1.5,
      Sunday: 1.5
    }
  });
  const [roadmapView, setRoadmapView] = useState('onboarding'); // onboarding | overview | timeline | daily | progress
  const [hoveredBtn, setHoveredBtn] = useState(null);
  const [selectedDailyDayIndex, setSelectedDailyDayIndex] = useState(1);
  const [roadmapVersions, setRoadmapVersions] = useState([]);
  const [roadmapRevisionFeedback, setRoadmapRevisionFeedback] = useState('');
  const [isVagueGoal, setIsVagueGoal] = useState(false);
  const [isConfusedGoal, setIsConfusedGoal] = useState(false);

  const [showNewRoadmapModal, setShowNewRoadmapModal] = useState(false);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [showRedesignModal, setShowRedesignModal] = useState(false);
  const [finalizeLoading, setFinalizeLoading] = useState(false);
  const [allRoadmaps, setAllRoadmaps] = useState([]);
  const [showSwitchRoadmapDropdown, setShowSwitchRoadmapDropdown] = useState(false);

  const fetchAllRoadmaps = async () => {
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/list', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAllRoadmaps(data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const activateRoadmap = async (roadmapId) => {
    try {
      setRoadmapLoading(true);
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`http://localhost:5001/api/roadmap/activate/${roadmapId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const updated = await res.json();
        setActiveRoadmap(updated);
        setRoadmapVersions(updated.versions || []);
        setRoadmapView('overview');
        showToast(`Switched active roadmap to: ${updated.title}`, 'success');
        fetchAllRoadmaps();
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to switch active roadmap.', 'error');
    } finally {
      setRoadmapLoading(false);
    }
  };

  const finalizeRoadmap = async (roadmapId) => {
    try {
      const id = roadmapId || (activeRoadmap ? (activeRoadmap.id || 'legacy_' + activeRoadmap.userId) : '');
      if (!id) {
        showToast('Roadmap ID not found.', 'error');
        return;
      }
      setFinalizeLoading(true);
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`http://localhost:5001/api/roadmap/finalize/${id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const updated = await res.json();
        setActiveRoadmap(updated);
        showToast('Learning path finalized successfully! 🔒', 'success');
        fetchAllRoadmaps();
        setShowFinalizeModal(false);
      } else {
        const err = await res.json();
        showToast(err.message || 'Failed to finalize roadmap.', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to finalize roadmap.', 'error');
    } finally {
      setFinalizeLoading(false);
    }
  };

  const redesignRoadmap = async (roadmapId) => {
    try {
      const id = roadmapId || (activeRoadmap ? (activeRoadmap.id || 'legacy_' + activeRoadmap.userId) : '');
      if (!id) {
        showToast('Roadmap ID not found.', 'error');
        return;
      }
      setFinalizeLoading(true);
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`http://localhost:5001/api/roadmap/re-design/${id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const updated = await res.json();
        setActiveRoadmap(updated);
        showToast('Roadmap opened for re-designing! 🔄', 'info');
        fetchAllRoadmaps();
        setShowRedesignModal(false);
      } else {
        const err = await res.json();
        showToast(err.message || 'Failed to reopen roadmap.', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to reopen roadmap.', 'error');
    } finally {
      setFinalizeLoading(false);
    }
  };
  const deleteRoadmap = async (roadmapId) => {
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch(`http://localhost:5001/api/roadmap/${roadmapId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Roadmap deleted successfully.', 'success');
        if (activeRoadmap && activeRoadmap.id === roadmapId) {
          setActiveRoadmap(null);
        }
        fetchAllRoadmaps();
      } else {
        const err = await res.json();
        showToast(err.message || 'Failed to delete roadmap.', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to delete roadmap.', 'error');
    }
  };
  const saveOnboardingDraft = async (stepOverride, profileOverride, chatHistoryOverride) => {
    try {
      const token = localStorage.getItem('token') || '';
      const currentStep = stepOverride !== undefined ? stepOverride : roadmapOnboardingStep;
      const currentProfile = profileOverride || roadmapProfile;
      const currentChatHistory = chatHistoryOverride || roadmapChatHistory;
      
      if (!currentProfile.goal.trim()) return;

      const res = await fetch('http://localhost:5001/api/roadmap/save-draft', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          profile: currentProfile,
          chatHistory: currentChatHistory,
          onboardingStep: currentStep
        })
      });
      if (res.ok) {
        const draft = await res.json();
        if (draft.profile?.id && draft.profile.id !== currentProfile.id) {
          setRoadmapProfile(prev => ({ ...prev, id: draft.profile.id }));
        }
      }
      fetchAllRoadmaps(); // Update saved list instantly!
    } catch (e) {
      console.error("Failed to save onboarding draft:", e);
    }
  };
  const fetchActiveRoadmap = async () => {
    try {
      setRoadmapLoading(true);
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveRoadmap(data);
        if (data) {
          setRoadmapVersions(data.versions || []);
          setRoadmapView('overview');
        }
        fetchAllRoadmaps();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRoadmapLoading(false);
    }
  };

  const generateRoadmap = async () => {
    try {
      setRoadmapLoading(true);
      setMindmapLoadingPhase('Analyzing learning profile...');
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/generate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ profile: roadmapProfile })
      });
      
      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || 'Roadmap generation failed.', 'error');
        return;
      }

      const data = await res.json();
      setActiveRoadmap(data);
      setRoadmapVersions(data.versions || []);
      setRoadmapOnboardingStep(0);
      setRoadmapView('overview');
      fetchAllRoadmaps();
      showToast('Roadmap generated successfully!', 'success');
      
      // Auto welcome from mentor
      setRoadmapChatHistory([
        { role: 'assistant', content: `👋 I have created your personalized roadmap: **${data.title}**! It spans ${data.profile.availableDays} days and totals ${data.totalHours} study hours.\n\nHow does this study plan feel to you? Let me know if you would like me to adjust it (e.g. make it easier, shift topics, or add more projects!).` }
      ]);
    } catch (e) {
      console.error(e);
      showToast('Failed to generate learning roadmap.', 'error');
    } finally {
      setRoadmapLoading(false);
      setMindmapLoadingPhase('');
    }
  };

  const startNewRoadmap = () => {
    setActiveRoadmap(null);
    setRoadmapOnboardingStep(0);
    setRoadmapView('onboarding');
    setRoadmapProfile({
      goal: '',
      currentLevel: 'beginner',
      existingKnowledge: [],
      targetOutcome: '',
      availableDays: 30,
      hoursPerDay: 1.5,
      preferredStudyStyle: ['practice', 'projects'],
      constraints: [],
      schedule: {
        Monday: 1.5,
        Tuesday: 1.5,
        Wednesday: 1.5,
        Thursday: 1.5,
        Friday: 1.5,
        Saturday: 1.5,
        Sunday: 1.5
      }
    });
    setRoadmapChatHistory([
      { role: 'assistant', content: '👋 Hello! I am your AI Learning Mentor. I can design a completely personalized study plan for you. What would you like to learn today?' }
    ]);
  };

  const exportRoadmapAsText = () => {
    if (!activeRoadmap) return;
    const lines = [];
    lines.push(`==================================================`);
    lines.push(`EDUCOLINK AI LEARNING ROADMAP: ${activeRoadmap.title}`);
    lines.push(`Goal: ${activeRoadmap.goal}`);
    lines.push(`Difficulty: ${activeRoadmap.difficulty}`);
    lines.push(`Total Duration: ${activeRoadmap.profile?.availableDays} Days`);
    lines.push(`Total Budget Hours: ${activeRoadmap.totalHours} Hours`);
    lines.push(`Feasibility: ${activeRoadmap.feasibilityScore}`);
    lines.push(`==================================================\n`);

    lines.push(`--- SYLLABUS PHASES ---`);
    activeRoadmap.phases.forEach((phase, pIdx) => {
      lines.push(`Phase ${pIdx + 1}: ${phase.title} (${phase.durationDays} Days, ${phase.estimatedHours} Hours)`);
      phase.milestones.forEach((m, mIdx) => {
        lines.push(`  - Milestone ${mIdx + 1}: ${m.title} (${m.estimatedHours} Hours)`);
        lines.push(`    Topics: ${m.topics.join(', ')}`);
        lines.push(`    Outcome: ${m.outcome}`);
        if (m.tasks && m.tasks.length) {
          m.tasks.forEach((task) => {
            lines.push(`    [ ] ${task}`);
          });
        }
      });
      lines.push('');
    });

    lines.push(`--- DAILY STUDY PLAN ---`);
    activeRoadmap.dailySchedule.forEach((day) => {
      if (day.isRestDay) {
        lines.push(`Day ${day.dayIndex} (${day.date}, ${day.dayOfWeek}): REST/BUFFER DAY`);
      } else {
        lines.push(`Day ${day.dayIndex} (${day.date}, ${day.dayOfWeek}) - Study ${day.hoursLimit} hours:`);
        day.tasks.forEach((t) => {
          const status = t.progress === 'completed' ? '[x]' : t.progress === 'partially' ? '[/]' : '[ ]';
          lines.push(`  ${status} ${t.label} (${t.scheduledHours}h)`);
        });
      }
    });

    const text = lines.join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${activeRoadmap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-roadmap.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportRoadmapAsPdf = () => {
    if (!activeRoadmap) return;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });

    let y = 45;
    const margin = 40;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const writeText = (text, size, isBold = false) => {
      doc.setFont(isBold ? 'Helvetica-Bold' : 'Helvetica');
      doc.setFontSize(size);
      
      const splitLines = doc.splitTextToSize(text, pageWidth - margin * 2);
      splitLines.forEach(line => {
        if (y > pageHeight - 60) {
          doc.addPage();
          y = 45;
        }
        doc.text(line, margin, y);
        y += size + 6;
      });
    };

    // Header
    writeText(`EDUCOLINK AI LEARNING ROADMAP`, 20, true);
    y += 10;
    writeText(`Title: ${activeRoadmap.title}`, 14, true);
    writeText(`Goal: ${activeRoadmap.goal}`, 11);
    writeText(`Duration: ${activeRoadmap.profile?.availableDays} Days | Total Hours: ${activeRoadmap.totalHours} Hours`, 11);
    writeText(`Difficulty: ${activeRoadmap.difficulty} | Feasibility: ${activeRoadmap.feasibilityScore}`, 11);
    y += 20;

    // Phases
    writeText(`--- SYLLABUS PHASES ---`, 13, true);
    y += 10;
    activeRoadmap.phases.forEach((phase, pIdx) => {
      writeText(`Phase ${pIdx + 1}: ${phase.title} (${phase.durationDays} Days, ${phase.estimatedHours} Hours)`, 11, true);
      y += 4;
      phase.milestones.forEach((m, mIdx) => {
        writeText(`Milestone ${mIdx + 1}: ${m.title} (${m.estimatedHours} Hours)`, 10, true);
        writeText(`Topics: ${m.topics.join(', ')}`, 9);
        writeText(`Outcome: ${m.outcome}`, 9);
        y += 6;
      });
      y += 10;
    });

    // Save
    doc.save(`${activeRoadmap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-roadmap.pdf`);
  };

  const reviseRoadmap = async (feedbackText) => {
    if (!feedbackText.trim()) return;
    try {
      setRoadmapLoading(true);
      setMindmapLoadingPhase('Revising learning schedule...');
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/revise', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ feedback: feedbackText })
      });

      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || 'Roadmap revision failed.', 'error');
        return;
      }

      const data = await res.json();
      setActiveRoadmap(data);
      setRoadmapVersions(data.versions || []);
      setRoadmapRevisionFeedback('');
      showToast('Roadmap revised successfully!', 'success');
      
      setRoadmapChatHistory(prev => [
        ...prev,
        { role: 'user', content: feedbackText },
        { role: 'assistant', content: `🔄 I have revised your roadmap according to your feedback!\n\nThis is now **Version ${data.currentVersion}**. Let me know if you have any other adjustments or questions about the topics.` }
      ]);
    } catch (e) {
      console.error(e);
      showToast('Failed to revise learning roadmap.', 'error');
    } finally {
      setRoadmapLoading(false);
      setMindmapLoadingPhase('');
    }
  };

  const updateTaskProgress = async (taskId, progress) => {
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/progress', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ taskId, progress })
      });

      if (res.ok) {
        const data = await res.json();
        setActiveRoadmap(data);
        showToast(progress === 'missed' ? 'Task missed. Future study schedule shifted!' : 'Progress updated successfully!', 'success');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to update task progress.', 'error');
    }
  };

  const sendMentorChatMessage = async () => {
    if (!roadmapChatInput.trim()) return;
    const userMsg = roadmapChatInput;
    setRoadmapChatInput('');
    setRoadmapChatHistory(prev => [...prev, { role: 'user', content: userMsg }]);

    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/chat', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: userMsg })
      });

      if (res.ok) {
        const data = await res.json();
        setRoadmapChatHistory(prev => [...prev, { role: 'assistant', content: data.reply }]);
      } else {
        setRoadmapChatHistory(prev => [...prev, { role: 'assistant', content: 'Sorry, I had trouble connecting. Please try asking again.' }]);
      }
    } catch (e) {
      console.error(e);
      setRoadmapChatHistory(prev => [...prev, { role: 'assistant', content: 'Connection error. Please try again.' }]);
    }
  };

  const restoreRoadmapVersion = async (versionNum) => {
    try {
      setRoadmapLoading(true);
      const token = localStorage.getItem('token') || '';
      const res = await fetch('http://localhost:5001/api/roadmap/restore-version', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ version: versionNum })
      });

      if (res.ok) {
        const data = await res.json();
        setActiveRoadmap(data);
        showToast(`Restored Version ${versionNum}!`, 'success');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to restore roadmap version.', 'error');
    } finally {
      setRoadmapLoading(false);
    }
  };

  useEffect(() => {
    if (activeLab === 'roadmap') {
      fetchActiveRoadmap();
    }
  }, [activeLab]);
  useEffect(() => {
    if (roadmapView === 'onboarding' && roadmapProfile && roadmapProfile.goal && roadmapProfile.goal.trim()) {
      const timer = setTimeout(() => {
        saveOnboardingDraft(roadmapOnboardingStep, roadmapProfile, roadmapChatHistory);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [roadmapOnboardingStep, roadmapProfile, roadmapChatHistory, roadmapView]);


  useEffect(() => {
    if (!syllabusAnswer.trim()) {
      setVisualMessage('Upload a syllabus PDF to generate premium mind maps, flowcharts, and concept boards.');
      return undefined;
    }

    setVisualMessage('Syllabus visuals are ready. Switch tabs to preview mind maps, flowcharts, and concept boards.');
    return undefined;
  }, [syllabusAnswer]);



  // ─── Mindmap Auto-Layout and Logic Solver ──────────────────────────────────
  const applyMindmapAutoLayout = (currentData, direction = 'LR') => {
    if (!currentData || !currentData.nodes.length) return currentData;

    const nodes = currentData.nodes.map(n => ({ ...n }));
    const edges = currentData.edges.map(e => ({ ...e }));

    const rootNode = nodes.find(n => n.type === 'root') || nodes[0];
    const branches = nodes.filter(n => n.type === 'branch');
    const leaves = nodes.filter(n => n.type === 'leaf');

    const W = 1400;
    const H = 900;

    // Group leaves by parent
    const parentToChildren = {};
    nodes.forEach(n => {
      parentToChildren[n.id] = [];
    });

    edges.forEach(e => {
      if (parentToChildren[e.source]) {
        parentToChildren[e.source].push(e.target);
      }
    });

    if (direction === 'LR') {
      // LEFT-TO-RIGHT TREE LAYOUT
      rootNode.x = 80;
      rootNode.y = H / 2 - 40;

      // Map branches and their children leaves
      const branchLeaves = {};
      branches.forEach(b => {
        branchLeaves[b.id] = [];
      });

      const unassignedLeaves = [];
      leaves.forEach(l => {
        const edge = edges.find(e => e.target === l.id);
        if (edge && branchLeaves[edge.source]) {
          branchLeaves[edge.source].push(l);
        } else {
          unassignedLeaves.push(l);
        }
      });

      const totalBranches = branches.length;
      const branchSpacingY = Math.max(120, H / (totalBranches + 1));
      let currentLeafY = 60;

      branches.forEach((b, bIdx) => {
        b.x = 380;
        const bLeaves = branchLeaves[b.id];

        if (bLeaves && bLeaves.length > 0) {
          const firstLeafY = currentLeafY;
          bLeaves.forEach(l => {
            l.x = 700;
            l.y = currentLeafY;
            currentLeafY += 80;
          });
          const lastLeafY = currentLeafY - 80;
          b.y = (firstLeafY + lastLeafY) / 2;
        } else {
          b.y = (bIdx + 1) * branchSpacingY - 40;
          currentLeafY = b.y + 120;
        }
      });

      unassignedLeaves.forEach(l => {
        l.x = 700;
        l.y = currentLeafY;
        currentLeafY += 80;
      });

    } else {
      // SPLIT LAYOUT (Root in center, branches split left & right)
      rootNode.x = W / 2 - 100;
      rootNode.y = H / 2 - 40;

      const halfCount = Math.ceil(branches.length / 2);
      const leftBranches = branches.slice(0, halfCount);
      const rightBranches = branches.slice(halfCount);

      const branchLeaves = {};
      branches.forEach(b => {
        branchLeaves[b.id] = [];
      });

      const unassignedLeaves = [];
      leaves.forEach(l => {
        const edge = edges.find(e => e.target === l.id);
        if (edge && branchLeaves[edge.source]) {
          branchLeaves[edge.source].push(l);
        } else {
          unassignedLeaves.push(l);
        }
      });

      // Layout Left side
      let leftLeafY = 60;
      leftBranches.forEach((b, bIdx) => {
        b.x = W / 2 - 340;
        const bLeaves = branchLeaves[b.id];
        if (bLeaves && bLeaves.length > 0) {
          const firstLeafY = leftLeafY;
          bLeaves.forEach(l => {
            l.x = W / 2 - 640;
            l.y = leftLeafY;
            leftLeafY += 85;
          });
          const lastLeafY = leftLeafY - 85;
          b.y = (firstLeafY + lastLeafY) / 2;
        } else {
          b.y = H / 2 + (bIdx - (leftBranches.length - 1) / 2) * 160 - 40;
          leftLeafY = b.y + 120;
        }
      });

      // Layout Right side
      let rightLeafY = 60;
      rightBranches.forEach((b, bIdx) => {
        b.x = W / 2 + 140;
        const bLeaves = branchLeaves[b.id];
        if (bLeaves && bLeaves.length > 0) {
          const firstLeafY = rightLeafY;
          bLeaves.forEach(l => {
            l.x = W / 2 + 440;
            l.y = rightLeafY;
            rightLeafY += 85;
          });
          const lastLeafY = rightLeafY - 85;
          b.y = (firstLeafY + lastLeafY) / 2;
        } else {
          b.y = H / 2 + (bIdx - (rightBranches.length - 1) / 2) * 160 - 40;
          rightLeafY = b.y + 120;
        }
      });

      unassignedLeaves.forEach(l => {
        l.x = W / 2 + 440;
        l.y = rightLeafY;
        rightLeafY += 85;
      });
    }

    return { ...currentData, direction, nodes };
  };

  const pushMmUndo = (stateToPush) => {
    setMmUndoStack(prev => [...prev.slice(-19), JSON.parse(JSON.stringify(stateToPush))]);
  };

  const mmUndo = () => {
    if (!mmUndoStack.length) return;
    const prev = mmUndoStack[mmUndoStack.length - 1];
    setMmUndoStack(prevStack => prevStack.slice(0, -1));
    setMmRedoStack(prevRedo => [...prevRedo, JSON.parse(JSON.stringify(mindmapData))]);
    setMindmapData(prev);
    localStorage.setItem('educolink_active_mindmap', JSON.stringify(prev));
  };

  const mmRedo = () => {
    if (!mmRedoStack.length) return;
    const next = mmRedoStack[mmRedoStack.length - 1];
    setMmRedoStack(prevRedo => prevRedo.slice(0, -1));
    setMmUndoStack(prevUndo => [...prevUndo, JSON.parse(JSON.stringify(mindmapData))]);
    setMindmapData(next);
    localStorage.setItem('educolink_active_mindmap', JSON.stringify(next));
  };

  const updateMindmapData = (newData, skipHistory = false) => {
    if (!skipHistory && mindmapData) {
      pushMmUndo(mindmapData);
      setMmRedoStack([]);
    }
    setMindmapData(newData);
    localStorage.setItem('educolink_active_mindmap', JSON.stringify(newData));
  };

  const updateMmNodeProperty = (nodeId, key, value) => {
    if (!mindmapData) return;
    const updated = {
      ...mindmapData,
      nodes: mindmapData.nodes.map(n => n.id === nodeId ? { ...n, [key]: value } : n)
    };
    updateMindmapData(updated);
  };

  const deleteMmNode = (nodeId) => {
    if (!mindmapData) return;
    const nodeToDelete = mindmapData.nodes.find(n => n.id === nodeId);
    if (nodeToDelete && nodeToDelete.type === 'root') {
      showToast('Cannot delete the root node of the mind map.', 'error');
      return;
    }

    const updated = {
      ...mindmapData,
      nodes: mindmapData.nodes.filter(n => n.id !== nodeId),
      edges: mindmapData.edges.filter(e => e.source !== nodeId && e.target !== nodeId)
    };
    setSelectedMmNodeId(null);
    updateMindmapData(updated);
  };

  const duplicateMmNode = (nodeId) => {
    if (!mindmapData) return;
    const original = mindmapData.nodes.find(n => n.id === nodeId);
    if (!original) return;

    const newId = 'n_' + Date.now();
    const duplicated = {
      ...original,
      id: newId,
      type: original.type === 'root' ? 'branch' : original.type,
      label: original.label + ' (Copy)',
      x: (original.x || 0) + 40,
      y: (original.y || 0) + 40
    };

    const updated = {
      ...mindmapData,
      nodes: [...mindmapData.nodes, duplicated]
    };
    updateMindmapData(updated);
    setSelectedMmNodeId(newId);
  };

  const addNewMmNode = (type = 'leaf', label = 'New Node') => {
    const newId = 'n_' + Date.now();
    const rootNode = mindmapData?.nodes?.find(n => n.type === 'root');
    const newNode = {
      id: newId,
      type,
      label,
      x: rootNode ? (rootNode.x || 300) + 200 : 400,
      y: rootNode ? (rootNode.y || 300) + 50 : 300
    };

    const newEdges = [...(mindmapData?.edges || [])];
    if (rootNode) {
      newEdges.push({
        id: 'e_' + Date.now(),
        source: rootNode.id,
        target: newId
      });
    }

    const updated = {
      ...mindmapData,
      nodes: [...(mindmapData?.nodes || []), newNode],
      edges: newEdges
    };
    updateMindmapData(updated);
    setSelectedMmNodeId(newId);
  };

  const addNewMmEdge = (source, target) => {
    if (!mindmapData) return;
    if (mindmapData.edges.some(e => e.source === source && e.target === target)) return;

    // Check for cycles
    const hasPath = (start, end, visited = new Set()) => {
      if (start === end) return true;
      visited.add(start);
      const nextTargets = mindmapData.edges.filter(e => e.source === start).map(e => e.target);
      for (const next of nextTargets) {
        if (!visited.has(next)) {
          if (hasPath(next, end, visited)) return true;
        }
      }
      return false;
    };

    if (hasPath(target, source)) {
      showToast('Cannot create a link that forms a cycle in the mind map tree.', 'error');
      return;
    }

    const newEdge = {
      id: 'e_' + Date.now(),
      source,
      target
    };

    const updated = {
      ...mindmapData,
      edges: [...mindmapData.edges, newEdge]
    };
    updateMindmapData(updated);
    setConnectingMmSourceId(null);
  };

  const deleteMmEdge = (edgeId) => {
    if (!mindmapData) return;
    const updated = {
      ...mindmapData,
      edges: mindmapData.edges.filter(e => e.id !== edgeId)
    };
    updateMindmapData(updated);
  };

  const toggleMmLayoutDirection = () => {
    if (!mindmapData) return;
    const nextDir = mindmapData.direction === 'LR' ? 'Split' : 'LR';
    const updated = applyMindmapAutoLayout(mindmapData, nextDir);
    updateMindmapData(updated);
  };

  const resetMmLayout = () => {
    if (!mindmapData) return;
    const updated = applyMindmapAutoLayout(mindmapData, mindmapData.direction || 'LR');
    updateMindmapData(updated);
  };

  const mmSurpriseMe = () => {
    const themes = Object.keys(MINDMAP_THEMES);
    const filtered = themes.filter(t => t !== mindmapTheme);
    const randomTheme = filtered[Math.floor(Math.random() * filtered.length)] || 'modern';
    setMmTheme(randomTheme);

    if (mindmapData) {
      const nextDir = Math.random() > 0.5 ? 'LR' : 'Split';
      const updated = applyMindmapAutoLayout(mindmapData, nextDir);
      updateMindmapData(updated, true);
    }
  };

  const saveMindmapToLibrary = () => {
    if (!mindmapData) return;
    const id = 'mm_' + Date.now();
    const newRecord = {
      id,
      title: mindmapData.title || 'Untitled Mind Map',
      description: mindmapData.description || '',
      theme: mindmapTheme,
      mindmapData: JSON.parse(JSON.stringify(mindmapData)),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedList = [newRecord, ...savedMindmaps];
    setSavedMindmaps(updatedList);
    localStorage.setItem('educolink_saved_mindmaps', JSON.stringify(updatedList));
    showToast('Mind Map saved to your Visual Library!', 'success');
  };

  const deleteMindmapFromLibrary = (id, e) => {
    e.stopPropagation();
    const updatedList = savedMindmaps.filter(item => item.id !== id);
    setSavedMindmaps(updatedList);
    localStorage.setItem('educolink_saved_mindmaps', JSON.stringify(updatedList));
  };

  const loadMindmapFromLibrary = (record) => {
    setMmTheme(record.theme || 'modern');
    setMindmapData(record.mindmapData);
    localStorage.setItem('educolink_active_mindmap', JSON.stringify(record.mindmapData));
  };

  const isMmNodeVisible = (nodeId) => {
    if (!mindmapData) return true;
    const node = mindmapData.nodes.find(n => n.id === nodeId);
    if (!node || node.type === 'root') return true;

    // Find incoming edge (parent node)
    const parentEdge = mindmapData.edges.find(e => e.target === nodeId);
    if (!parentEdge) return true;

    const parentId = parentEdge.source;
    if (collapsedMmNodeIds.has(parentId)) return false;

    return isMmNodeVisible(parentId);
  };

  const toggleMmNodeCollapse = (nodeId) => {
    setCollapsedMmNodeIds(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const importSyllabusToMindmap = () => {
    if (!syllabusAnswer.trim()) {
      showToast('Please upload a syllabus document or enter syllabus text first.', 'error');
      return;
    }

    const model = buildSyllabusVisualModel(syllabusAnswer, subject);
    const generatedNodes = [];
    const generatedEdges = [];

    const rootId = 'root';
    generatedNodes.push({ id: rootId, type: 'root', label: model.title || subject });

    let bCounter = 1;
    let lCounter = 1;

    model.branches.forEach((branch) => {
      const branchId = `branch_${bCounter++}`;
      generatedNodes.push({
        id: branchId,
        type: 'branch',
        label: branch.title.length > 50 ? branch.title.substring(0, 47) + '...' : branch.title
      });

      generatedEdges.push({
        id: `e_root_${branchId}`,
        source: rootId,
        target: branchId
      });

      branch.items.forEach((item) => {
        const leafId = `leaf_${lCounter++}`;
        generatedNodes.push({
          id: leafId,
          type: 'leaf',
          label: item.length > 60 ? item.substring(0, 57) + '...' : item
        });

        generatedEdges.push({
          id: `e_${branchId}_${leafId}`,
          source: branchId,
          target: leafId
        });
      });
    });

    const rawData = {
      title: `${model.title || subject} Mind Map`,
      description: 'Hierarchical study map generated from syllabus',
      direction: 'LR',
      nodes: generatedNodes,
      edges: generatedEdges
    };

    const laidOut = applyMindmapAutoLayout(rawData, 'LR');
    updateMindmapData(laidOut);
    showToast('Syllabus imported as an interactive mind map!', 'success');
  };

  const runMindmapGenerator = async () => {
    if (!mindmapPrompt.trim()) return;

    setMindmapLoading(true);
    setMindmapError('');
    setMindmapLoadingPhase('Analyzing topic hierarchy...');

    const phases = [
      'Analyzing topic hierarchy...',
      'Mapping conceptual paths...',
      'Creating sub-branches...',
      'Assembling visual layout...',
      'Polishing mind map...'
    ];

    let phaseIdx = 0;
    const interval = setInterval(() => {
      phaseIdx = (phaseIdx + 1) % phases.length;
      setMindmapLoadingPhase(phases[phaseIdx]);
    }, 1800);

    try {
      const token = localStorage.getItem('token') || '';
      const resData = await generateMindmapAI(mindmapPrompt, subject, level, token);
      const rawGraph = resData.mindmap;

      const laidOut = applyMindmapAutoLayout(rawGraph, 'LR');
      updateMindmapData(laidOut);
      setMmUndoStack([]);
      setMmRedoStack([]);
    } catch (err) {
      console.error('Mindmap Generator error:', err);
      setMindmapError(err.message || 'Mindmap generation failed.');
    } finally {
      clearInterval(interval);
      setMindmapLoading(false);
      setMindmapLoadingPhase('');
    }
  };

  const fitMmGraphToViewport = (dataToFit = mindmapData) => {
    if (!dataToFit || !dataToFit.nodes || dataToFit.nodes.length === 0 || !canvasAreaRef.current) {
      return;
    }

    const W = canvasAreaRef.current.clientWidth || 800;
    const H = canvasAreaRef.current.clientHeight || 500;
    const nodeW = 180;
    const nodeH = 64;

    const xs = dataToFit.nodes.map(n => n.x || 0);
    const ys = dataToFit.nodes.map(n => n.y || 0);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs.map(x => x + nodeW));
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys.map(y => y + nodeH));

    const graphCenterX = (minX + maxX) / 2;
    const graphCenterY = (minY + maxY) / 2;

    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;

    const padding = 80;
    const scaleX = W / (graphWidth + padding);
    const scaleY = H / (graphHeight + padding);

    let fitZoom = Math.min(scaleX, scaleY);
    fitZoom = Math.min(Math.max(fitZoom, 0.45), 1.15);

    const panX = W / 2 - graphCenterX * fitZoom;
    const panY = H / 2 - graphCenterY * fitZoom;

    setMmZoom(fitZoom);
    setMmPanOffset({ x: panX, y: panY });
  };

  // ─── Flowchart Auto-Layout and Logic Solver ──────────────────────────────────
  const applyAutoLayout = (currentData, direction = 'TB') => {
    if (!currentData || !currentData.nodes.length) return currentData;

    const nodes = currentData.nodes.map(n => ({ ...n }));
    const edges = currentData.edges.map(e => ({ ...e }));

    const adj = {};
    const inDegree = {};
    nodes.forEach(n => {
      adj[n.id] = [];
      inDegree[n.id] = 0;
    });

    edges.forEach(e => {
      if (adj[e.source] && adj[e.target] !== undefined) {
        adj[e.source].push(e.target);
        inDegree[e.target]++;
      }
    });

    let queue = nodes.filter(n => n.type === 'start').map(n => n.id);
    if (queue.length === 0) {
      queue = nodes.filter(n => inDegree[n.id] === 0).map(n => n.id);
    }
    if (queue.length === 0 && nodes.length > 0) {
      queue = [nodes[0].id];
    }

    const nodeLevels = {};
    const visited = new Set();
    
    queue.forEach(id => {
      nodeLevels[id] = 0;
      visited.add(id);
    });

    let qIndex = 0;
    while (qIndex < queue.length) {
      const curr = queue[qIndex++];
      const currLevel = nodeLevels[curr] || 0;

      (adj[curr] || []).forEach(child => {
        if (!visited.has(child)) {
          nodeLevels[child] = currLevel + 1;
          visited.add(child);
          queue.push(child);
        } else {
          nodeLevels[child] = Math.max(nodeLevels[child] || 0, currLevel + 1);
        }
      });
    }

    nodes.forEach(n => {
      if (nodeLevels[n.id] === undefined) {
        nodeLevels[n.id] = 0;
      }
    });

    const levels = {};
    nodes.forEach(n => {
      const lvl = nodeLevels[n.id];
      if (!levels[lvl]) levels[lvl] = [];
      levels[lvl].push(n);
    });

    const nodeWidth = 180;
    const nodeHeight = 80;
    const rankSpacing = direction === 'TB' ? 160 : 220;
    const nodeSpacing = direction === 'TB' ? 240 : 130;

    const canvasWidth = 1400;
    const canvasHeight = 900;

    Object.keys(levels).forEach(lvlStr => {
      const lvl = parseInt(lvlStr, 10);
      const nodesInLevel = levels[lvl];

      nodesInLevel.forEach((n, idx) => {
        const offset = nodesInLevel.length > 1 
          ? (idx - (nodesInLevel.length - 1) / 2) * nodeSpacing
          : 0;

        if (direction === 'TB') {
          n.x = canvasWidth / 2 + offset - nodeWidth / 2;
          n.y = 80 + lvl * rankSpacing;
        } else {
          n.x = 80 + lvl * rankSpacing;
          n.y = canvasHeight / 2 + offset - nodeHeight / 2;
        }
      });
    });

    return { ...currentData, direction, nodes };
  };

  const pushUndo = (stateToPush) => {
    setUndoStack(prev => [...prev.slice(-19), JSON.parse(JSON.stringify(stateToPush))]);
  };

  const undo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(prevStack => prevStack.slice(0, -1));
    setRedoStack(prevRedo => [...prevRedo, JSON.parse(JSON.stringify(flowchartData))]);
    setFlowchartData(prev);
    localStorage.setItem('educolink_active_flowchart', JSON.stringify(prev));
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack(prevRedo => prevRedo.slice(0, -1));
    setUndoStack(prevUndo => [...prevUndo, JSON.parse(JSON.stringify(flowchartData))]);
    setFlowchartData(next);
    localStorage.setItem('educolink_active_flowchart', JSON.stringify(next));
  };

  const updateFlowchartData = (newData, skipHistory = false) => {
    if (!skipHistory && flowchartData) {
      pushUndo(flowchartData);
      setRedoStack([]);
    }
    setFlowchartData(newData);
    localStorage.setItem('educolink_active_flowchart', JSON.stringify(newData));
  };

  const updateNodeProperty = (nodeId, key, value) => {
    if (!flowchartData) return;
    const updated = {
      ...flowchartData,
      nodes: flowchartData.nodes.map(n => n.id === nodeId ? { ...n, [key]: value } : n)
    };
    updateFlowchartData(updated);
  };

  const deleteNode = (nodeId) => {
    if (!flowchartData) return;
    const updated = {
      ...flowchartData,
      nodes: flowchartData.nodes.filter(n => n.id !== nodeId),
      edges: flowchartData.edges.filter(e => e.source !== nodeId && e.target !== nodeId)
    };
    setSelectedNodeId(null);
    updateFlowchartData(updated);
  };

  const duplicateNode = (nodeId) => {
    if (!flowchartData) return;
    const original = flowchartData.nodes.find(n => n.id === nodeId);
    if (!original) return;

    const newId = 'n_' + Date.now();
    const duplicated = {
      ...original,
      id: newId,
      label: original.label + ' (Copy)',
      x: (original.x || 0) + 40,
      y: (original.y || 0) + 40
    };

    const updated = {
      ...flowchartData,
      nodes: [...flowchartData.nodes, duplicated]
    };
    updateFlowchartData(updated);
    setSelectedNodeId(newId);
  };

  const addNewNode = (type = 'process', label = 'New Node') => {
    const newId = 'n_' + Date.now();
    const newNode = {
      id: newId,
      type,
      label,
      x: 700 - 90,
      y: 300 - 40
    };

    const updated = {
      ...flowchartData,
      nodes: [...(flowchartData?.nodes || []), newNode]
    };
    updateFlowchartData(updated);
    setSelectedNodeId(newId);
  };

  const addNewEdge = (source, target, label = '') => {
    if (!flowchartData) return;
    if (flowchartData.edges.some(e => e.source === source && e.target === target)) return;

    const newEdge = {
      id: 'e_' + Date.now(),
      source,
      target,
      label: label || undefined
    };

    const updated = {
      ...flowchartData,
      edges: [...flowchartData.edges, newEdge]
    };
    updateFlowchartData(updated);
    setConnectingSourceId(null);
  };

  const deleteEdge = (edgeId) => {
    if (!flowchartData) return;
    const updated = {
      ...flowchartData,
      edges: flowchartData.edges.filter(e => e.id !== edgeId)
    };
    updateFlowchartData(updated);
  };

  const toggleLayoutDirection = () => {
    if (!flowchartData) return;
    const nextDir = flowchartData.direction === 'TB' ? 'LR' : 'TB';
    const updated = applyAutoLayout(flowchartData, nextDir);
    updateFlowchartData(updated);
  };

  const resetFlowchartLayout = () => {
    if (!flowchartData) return;
    const updated = applyAutoLayout(flowchartData, flowchartData.direction || 'TB');
    updateFlowchartData(updated);
  };

  const surpriseMe = () => {
    const themeKeys = Object.keys(FLOWCHART_THEMES);
    const filtered = themeKeys.filter(k => k !== flowchartTheme);
    const randomTheme = filtered[Math.floor(Math.random() * filtered.length)] || 'modern';
    setFlowchartTheme(randomTheme);

    if (flowchartData) {
      const nextDir = Math.random() > 0.5 ? 'TB' : 'LR';
      const updated = applyAutoLayout(flowchartData, nextDir);
      updateFlowchartData(updated, true); // skip history push since it's just theme/dir visual
    }
  };

  const saveFlowchartToLibrary = () => {
    if (!flowchartData) return;
    const id = 'fc_' + Date.now();
    const newRecord = {
      id,
      title: flowchartData.title || 'Untitled Flowchart',
      description: flowchartData.description || '',
      theme: flowchartTheme,
      flowchartData: JSON.parse(JSON.stringify(flowchartData)),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedList = [newRecord, ...savedFlowcharts];
    setSavedFlowcharts(updatedList);
    localStorage.setItem('educolink_saved_flowcharts', JSON.stringify(updatedList));
    showToast('Flowchart saved to your Visual Library!', 'success');
  };

  const deleteFlowchartFromLibrary = (id, e) => {
    e.stopPropagation();
    const updatedList = savedFlowcharts.filter(item => item.id !== id);
    setSavedFlowcharts(updatedList);
    localStorage.setItem('educolink_saved_flowcharts', JSON.stringify(updatedList));
  };

  const loadFlowchartFromLibrary = (record) => {
    setFlowchartTheme(record.theme || 'modern');
    setFlowchartData(record.flowchartData);
    localStorage.setItem('educolink_active_flowchart', JSON.stringify(record.flowchartData));
  };

  // Syllabus visually parsed to flowchart nodes
  const importSyllabusToFlowchart = () => {
    if (!syllabusAnswer.trim()) {
      showToast('Please upload a syllabus document or enter syllabus text first.', 'error');
      return;
    }

    const model = buildSyllabusVisualModel(syllabusAnswer, subject);
    const steps = model.flowSteps.length ? model.flowSteps : [...model.snapshot, ...model.revision].slice(0, 6);
    const detailPool = model.flowDetails?.length ? model.flowDetails : [...model.snapshot, ...model.revision];

    const generatedNodes = [];
    const generatedEdges = [];

    // Add Start
    generatedNodes.push({ id: 'start', type: 'start', label: 'Start' });

    steps.forEach((step, idx) => {
      const nodeId = `step_${idx + 1}`;
      let type = 'process';
      
      // Inject some visual decision or database nodes for complexity
      if (idx === 2) type = 'decision';
      if (idx === 4) type = 'database';

      generatedNodes.push({
        id: nodeId,
        type,
        label: step.length > 50 ? step.substring(0, 47) + '...' : step
      });

      // Link previous to current
      if (idx === 0) {
        generatedEdges.push({ id: 'e_start', source: 'start', target: nodeId });
      } else {
        const prevId = `step_${idx}`;
        if (idx === 3) {
          // branch decision links
          generatedEdges.push({ id: `e_${idx}`, source: prevId, target: nodeId, label: 'Yes' });
        } else {
          generatedEdges.push({ id: `e_${idx}`, source: prevId, target: nodeId });
        }
      }
    });

    // Add End node
    const lastNodeId = `step_${steps.length}`;
    generatedNodes.push({ id: 'end', type: 'end', label: 'End' });
    generatedEdges.push({ id: 'e_end', source: lastNodeId, target: 'end' });

    const rawData = {
      title: `${model.title || subject} Flowchart`,
      description: 'Syllabus roadmap converted into study steps',
      direction: 'TB',
      nodes: generatedNodes,
      edges: generatedEdges
    };

    const laidOut = applyAutoLayout(rawData, 'TB');
    updateFlowchartData(laidOut);
    showToast('Syllabus imported as an interactive flowchart!', 'success');
  };

  const runFlowchartGenerator = async () => {
    if (!flowchartPrompt.trim()) return;

    setFlowchartLoading(true);
    setFlowchartError('');
    setFlowchartLoadingPhase('Understanding your process...');

    const phases = [
      'Understanding your process...',
      'Building logical steps...',
      'Connecting decisions...',
      'Designing your flowchart...',
      'Almost ready...'
    ];

    let phaseIdx = 0;
    const interval = setInterval(() => {
      phaseIdx = (phaseIdx + 1) % phases.length;
      setFlowchartLoadingPhase(phases[phaseIdx]);
    }, 1800);

    try {
      const token = localStorage.getItem('token') || '';
      const resData = await generateFlowchartAI(flowchartPrompt, subject, level, token);
      const rawGraph = resData.flowchart;
      
      const laidOut = applyAutoLayout(rawGraph, 'TB');
      updateFlowchartData(laidOut);
      setUndoStack([]);
      setRedoStack([]);
    } catch (err) {
      console.error('Flowchart Generator error:', err);
      setFlowchartError(err.message || 'Flowchart generation failed.');
    } finally {
      clearInterval(interval);
      setFlowchartLoading(false);
      setFlowchartLoadingPhase('');
    }
  };

  const fitGraphToViewport = (dataToFit = flowchartData) => {
    if (!dataToFit || !dataToFit.nodes || dataToFit.nodes.length === 0 || !canvasAreaRef.current) {
      return;
    }

    const W = canvasAreaRef.current.clientWidth || 800;
    const H = canvasAreaRef.current.clientHeight || 500;
    const nodeW = 180;
    const nodeH = 80;

    const xs = dataToFit.nodes.map(n => n.x || 0);
    const ys = dataToFit.nodes.map(n => n.y || 0);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs.map(x => x + nodeW));
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys.map(y => y + nodeH));

    const graphCenterX = (minX + maxX) / 2;
    const graphCenterY = (minY + maxY) / 2;

    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;

    const padding = 80;
    const scaleX = W / (graphWidth + padding);
    const scaleY = H / (graphHeight + padding);

    let fitZoom = Math.min(scaleX, scaleY);
    fitZoom = Math.min(Math.max(fitZoom, 0.45), 1.15);

    const panX = W / 2 - graphCenterX * fitZoom;
    const panY = H / 2 - graphCenterY * fitZoom;

    setZoom(fitZoom);
    setPanOffset({ x: panX, y: panY });
  };

  const getEdgeLabelBgColor = () => {
    const bg = FLOWCHART_THEMES[flowchartTheme]?.canvasBg || '#ffffff';
    if (bg.startsWith('linear-gradient')) {
      if (flowchartTheme === 'glass') return '#1e1b4b';
      return '#ffffff';
    }
    return bg;
  };

  useEffect(() => {
    if (flowchartData && flowchartData.nodes.length > 0) {
      const timer = setTimeout(() => {
        fitGraphToViewport(flowchartData);
      }, 150);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCanvasMaximized, flowchartData?.title]);

  useEffect(() => {
    if (mindmapData && mindmapData.nodes.length > 0) {
      const timer = setTimeout(() => {
        fitMmGraphToViewport(mindmapData);
      }, 150);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMmCanvasMaximized, mindmapData?.title]);

  const visualModel = useMemo(() => {
    if (!syllabusAnswer.trim()) return null;
    return buildSyllabusVisualModel(syllabusAnswer, subject);
  }, [subject, syllabusAnswer]);

  const mindmapSvg = useMemo(() => {
    if (!syllabusAnswer.trim()) return '';
    return generateSyllabusMindmapSVG(syllabusAnswer, subject);
  }, [subject, syllabusAnswer]);

  const flowchartSvg = useMemo(() => {
    if (!syllabusAnswer.trim()) return '';
    return generateSyllabusFlowchartSVG(syllabusAnswer, subject);
  }, [subject, syllabusAnswer]);

  const mindmapPreview = useMemo(() => (mindmapSvg ? svgDataUri(mindmapSvg) : ''), [mindmapSvg]);
  const flowchartPreview = useMemo(() => (flowchartSvg ? svgDataUri(flowchartSvg) : ''), [flowchartSvg]);
  const conceptCards = visualModel?.conceptCards || [];


  const handleSyllabusUpload = (event) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'text/plain'];
      const ext = file.name.split('.').pop().toLowerCase();
      const allowedExt = ['pdf', 'png', 'jpeg', 'jpg', 'txt'];
      if (!allowed.includes(file.type) && !allowedExt.includes(ext)) {
        setSyllabusError('Only PDF, PNG, JPEG, JPG, and TXT files are supported.');
        setSyllabusFile(null);
        return;
      }
    }
    setSyllabusFile(file);
    setSyllabusInfo(null);
    setSyllabusError('');
  };

  const runSyllabusAnalyzer = async () => {
    let fileToSend = syllabusFile;

    if (inputMode === 'text') {
      const trimmed = syllabusText.trim();
      if (!trimmed) {
        setSyllabusError('Please enter some text content first.');
        return;
      }
      fileToSend = new File([trimmed], 'input.txt', { type: 'text/plain' });
    }

    if (!fileToSend) {
      setSyllabusError('Please upload a document or enter text first.');
      return;
    }

    setSyllabusLoading(true);
    setSyllabusError('');
    try {
      const result = await analyzeSyllabus(fileToSend, {
        subject,
        level,
        outputLanguage: 'english',
      });

      const answer = String(result.answer || '').trim();
      setSyllabusAnswer(answer);
      setSyllabusInfo({
        fileName: result.fileName,
        extractedChars: result.extractedChars,
      });
      setVisualMessage('Premium syllabus visuals generated. Use the tabs to explore mind maps, flowcharts, and concept boards.');
      setActiveLab('mindmap');
    } catch (error) {
      setSyllabusError(error?.message || 'Unable to analyze syllabus right now.');
    } finally {
      setSyllabusLoading(false);
    }
  };

  const downloadMindMap = () => {
    if (!mindmapSvg) return;
    downloadSvgAsset(mindmapSvg, `${safeFileName(subject)}-mindmap.svg`);
  };

  const downloadFlowchart = () => {
    if (!flowchartSvg) return;
    downloadSvgAsset(flowchartSvg, `${safeFileName(subject)}-flowchart.svg`);
  };

  const downloadConceptBoard = () => {
    if (!visualModel) return;
    const text = [
      `${subject.toUpperCase()} CONCEPT BOARD`,
      '',
      `Snapshot: ${visualModel.snapshot.join(' | ')}`,
      '',
      `High Priority: ${visualModel.priorities.high.join(' | ')}`,
      `Medium Priority: ${visualModel.priorities.medium.join(' | ')}`,
      `Low Priority: ${visualModel.priorities.low.join(' | ')}`,
      '',
      `Roadmap: ${visualModel.weeks.map((week) => week.title).join(' | ')}`,
      '',
      `Revision: ${visualModel.revision.join(' | ')}`,
    ].join('\n');
    downloadTextBlob(text, `${safeFileName(subject)}-concept-board.txt`);
  };

  const currentLab = LABS.find((lab) => lab.id === activeLab) || LABS[0];
  const ActiveLabIcon = currentLab?.icon || IoSparklesOutline;
  const activePreviewTitle = activeLab === 'mindmap'
    ? 'Holographic Mind Map'
    : activeLab === 'flowchart'
      ? 'Detailed Flowchart'
      : activeLab === 'board'
        ? 'Concept Board Canvas'
        : 'AI Learning Roadmap';

  const previewSubtitle = activeLab === 'mindmap'
    ? 'Connected syllabus branches for quick revision'
    : activeLab === 'flowchart'
      ? 'Step-by-step execution flow with clear sequencing'
      : activeLab === 'board'
        ? 'Priority clusters, revision cards, and topic lanes'
        : 'Personalized AI learning schedule and interactive planner';

  const previewSvg = activeLab === 'flowchart' ? flowchartPreview : mindmapPreview;
  const quickGuide = [
    '1. Upload syllabus PDF or TXT',
    '2. Pick subject and level',
    '3. Generate visuals',
    '4. Switch lab tabs to study',
  ];

  return (
    <div className="module-page visual-labs-page">
      <FloatingParticles />
      <GradientMesh colors={['#0e7490', '#06b6d4', '#a78bfa']} />

      <motion.div
        className="module-hero visual-labs-hero"
        style={{ background: 'linear-gradient(132deg, rgba(9,89,110,0.86), rgba(14,126,149,0.72), rgba(82,158,198,0.58))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-content">
          <h1>Visual Labs</h1>
          <p>Turn syllabus into clean visual maps and flow, then generate a custom learning roadmap mapped to your daily capacity.</p>
        </div>
      </motion.div>

      <div className="visual-lab-tabs">
        {LABS.map((lab) => {
          const LabIcon = lab.icon;
          return (
            <button
              key={lab.id}
              type="button"
              className={`visual-lab-tab ${activeLab === lab.id ? 'active' : ''}`}
              onClick={() => setActiveLab(lab.id)}
            >
              <span className="visual-lab-tab-icon"><LabIcon /></span>
              <span className="visual-lab-tab-content">
                <span className="visual-lab-tab-title">{lab.title}</span>
                <span className="visual-lab-tab-detail">{lab.detail}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="visual-labs-workspace">

        {activeLab === 'mindmap' && (
          <div className={`mm-designer-layout ${isMmCanvasMaximized ? 'maximized' : ''}`}>
            {/* Left Control Column */}
            {!isMmCanvasMaximized && (
              <div className="mm-sidebar-controls">
                <div className="mm-tabs-header">
                  <button className={`mm-tab-btn ${mindmapInputMode === 'prompt' ? 'active' : ''}`} onClick={() => setMindmapInputMode('prompt')}>AI Prompt</button>
                  <button className={`mm-tab-btn ${mindmapInputMode === 'syllabus' ? 'active' : ''}`} onClick={() => setMindmapInputMode('syllabus')}>Import Doc</button>
                  <button className={`mm-tab-btn ${mindmapInputMode === 'saves' ? 'active' : ''}`} onClick={() => setMindmapInputMode('saves')}>My Saves</button>
                </div>

                {mindmapInputMode === 'prompt' && (
                  <div className="mm-tab-content">
                    <div className="vl-field-group" style={{ marginBottom: '1rem' }}>
                      <label className="tools-label">Mind Map Topic / Prompt</label>
                      <textarea
                        className="tools-input mm-textarea-prompt"
                        rows={4}
                        value={mindmapPrompt}
                        onChange={(e) => setMindmapPrompt(e.target.value)}
                        placeholder="e.g. Modern Web Development roadmap, Classical mechanics core concepts, photosynthesis process..."
                      />
                    </div>

                    <div className="vl-upload-row" style={{ marginBottom: '1rem' }}>
                      <div className="vl-field-group">
                        <label className="tools-label">Subject</label>
                        <select className="tools-input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                          {SUBJECTS.map((entry) => (
                            <option key={entry} value={entry}>{entry}</option>
                          ))}
                        </select>
                      </div>
                      <div className="vl-field-group">
                        <label className="tools-label">Level</label>
                        <select className="tools-input" value={level} onChange={(e) => setLevel(e.target.value)}>
                          {LEVELS.map((entry) => (
                            <option key={entry.value} value={entry.value}>{entry.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="vl-btn-row">
                      <button className="btn-primary mm-btn-generate" onClick={runMindmapGenerator} disabled={mindmapLoading || !mindmapPrompt.trim()}>
                        <IoSparklesOutline /> {mindmapLoading ? 'Generating...' : 'Generate Mind Map'}
                      </button>
                    </div>

                    {mindmapError && (
                      <div className="vl-error" style={{ marginTop: '0.75rem' }}>
                        {mindmapError}
                      </div>
                    )}

                    {syllabusAnswer && (
                      <button className="btn-secondary mm-btn-import-syllabus" onClick={importSyllabusToMindmap} style={{ marginTop: '0.75rem', width: '100%' }}>
                        <IoCloudUploadOutline /> Import Syllabus Roadmap
                      </button>
                    )}
                  </div>
                )}

                {mindmapInputMode === 'syllabus' && (
                  <div className="mm-tab-content">
                    <p className="mm-help-text">Analyze a document first, then import its extracted steps here.</p>
                    <div className="vl-input-toggle" style={{ margin: '0.5rem 0 1rem 0' }}>
                      <button className={`vl-toggle-btn ${inputMode === 'file' ? 'active' : ''}`} onClick={() => setInputMode('file')}>
                        <IoCloudUploadOutline /> File
                      </button>
                      <button className={`vl-toggle-btn ${inputMode === 'text' ? 'active' : ''}`} onClick={() => setInputMode('text')}>
                        <IoDocumentTextOutline /> Text
                      </button>
                    </div>

                    {inputMode === 'file' ? (
                      <div className="vl-file-input" style={{ marginBottom: '1rem' }}>
                        <input className="tools-input" type="file" onChange={handleSyllabusUpload} />
                      </div>
                    ) : (
                      <textarea
                        className="tools-input vl-textarea"
                        rows={4}
                        value={syllabusText}
                        onChange={(e) => setSyllabusText(e.target.value)}
                        placeholder="Paste syllabus text here..."
                        style={{ marginBottom: '1rem' }}
                      />
                    )}

                    <button className="btn-primary" onClick={async () => { await runSyllabusAnalyzer(); importSyllabusToMindmap(); }} disabled={syllabusLoading || (inputMode === 'file' ? !syllabusFile : !syllabusText.trim())} style={{ width: '100%' }}>
                      {syllabusLoading ? 'Analyzing...' : 'Analyze & Import'}
                    </button>
                  </div>
                )}

                {mindmapInputMode === 'saves' && (
                  <div className="mm-tab-content mm-saves-list">
                    {savedMindmaps.length === 0 ? (
                      <p className="mm-help-text" style={{ textAlign: 'center', padding: '1rem' }}>No saved mind maps yet.</p>
                    ) : (
                      savedMindmaps.map(item => (
                        <div key={item.id} className="mm-save-item" onClick={() => loadMindmapFromLibrary(item)}>
                          <div>
                            <div className="mm-save-title">{item.title}</div>
                            <div className="mm-save-date">{new Date(item.createdAt).toLocaleDateString()}</div>
                          </div>
                          <button className="mm-save-delete" onClick={(e) => deleteMindmapFromLibrary(item.id, e)}>
                            <IoTrashOutline />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                <hr className="mm-divider" />

                {/* Theme Selector */}
                <div className="mm-design-box">
                  <h4>🎨 Mind Map Design Theme</h4>
                  <div className="mm-theme-grid">
                    {Object.keys(MINDMAP_THEMES).map(themeKey => (
                      <button
                        key={themeKey}
                        className={`mm-theme-btn ${mindmapTheme === themeKey ? 'active' : ''}`}
                        onClick={() => setMmTheme(themeKey)}
                      >
                        {MINDMAP_THEMES[themeKey].name}
                      </button>
                    ))}
                  </div>

                  <div className="mm-layout-toggle-row">
                    <div>Layout: <strong>{mindmapData?.direction || 'LR'}</strong></div>
                    <button className="btn-secondary btn-small" onClick={toggleMmLayoutDirection}>Swap Axis</button>
                  </div>

                  <div style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: '0.35rem' }}>🔤 Global Canvas Font</div>
                    <select
                      value={mmGlobalFont}
                      onChange={(e) => setMmGlobalFont(e.target.value)}
                      className="tools-input"
                      style={{
                        width: '100%',
                        padding: '0.4rem 0.6rem',
                        fontSize: '0.8rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#1e293b',
                        fontWeight: '600',
                        height: 'auto'
                      }}
                    >
                      {['Default', 'Outfit', 'Quicksand', 'Architects Daughter', 'Fira Code', 'Inter', 'Georgia', 'Playfair Display'].map(font => (
                        <option key={font} value={font}>{font}</option>
                      ))}
                    </select>
                  </div>

                  <button className="btn-primary mm-btn-surprise" onClick={mmSurpriseMe}>
                    ✨ Surprise Me
                  </button>
                </div>
              </div>
            )}

            {/* Right Canvas Column */}
            <div className="mm-canvas-workspace">
              {mindmapLoading ? (
                <div className="mm-canvas-loading">
                  <div className="mm-loading-spinner" />
                  <h3>{mindmapLoadingPhase}</h3>
                  <p>AI is assembling hierarchical mind map nodes and branches...</p>
                </div>
              ) : !mindmapData ? (
                <div className="mm-canvas-empty">
                  <IoGitNetworkOutline className="mm-empty-icon" />
                  <h2>Interactive Mind Map Workspace</h2>
                  <p>Describe a core subject or concept on the left to generate a stunning interactive Mind Map branching tree.</p>
                </div>
              ) : (
                <div className="mm-active-workspace">
                  {/* Canvas Toolbar Header */}
                  <div className="mm-toolbar-header">
                    <div className="mm-header-top-row">
                      <div>
                        <h3>{mindmapData.title}</h3>
                        <p>{mindmapData.description}</p>
                      </div>

                      <div className="mm-download-dropdown-container">
                        <button className="btn-primary btn-small">Export Diagram</button>
                        <div className="mm-download-dropdown-menu">
                          <button onClick={() => {
                            const svgEl = document.getElementById('mm-svg-canvas');
                            if (!svgEl) return;
                            const serialized = new XMLSerializer().serializeToString(svgEl);
                            downloadSvgAsset(serialized, `${mindmapData.title.replace(/\s+/g, '_')}.svg`);
                          }}>SVG File</button>
                          
                          <button onClick={() => {
                            const svgEl = document.getElementById('mm-svg-canvas');
                            if (!svgEl) return;
                            const xml = new XMLSerializer().serializeToString(svgEl);
                            const svg64 = btoa(unescape(encodeURIComponent(xml)));
                            const image = new Image();
                            image.src = 'data:image/svg+xml;base64,' + svg64;
                            image.onload = () => {
                              const canvas = document.createElement('canvas');
                              canvas.width = 1400;
                              canvas.height = 900;
                              const ctx = canvas.getContext('2d');
                              ctx.fillStyle = MINDMAP_THEMES[mindmapTheme].canvasBg.startsWith('linear') ? '#0f172a' : MINDMAP_THEMES[mindmapTheme].canvasBg;
                              ctx.fillRect(0, 0, canvas.width, canvas.height);
                              ctx.drawImage(image, 0, 0);
                              
                              const a = document.createElement('a');
                              a.href = canvas.toDataURL('image/png');
                              a.download = `${mindmapData.title.replace(/\s+/g, '_')}.png`;
                              a.click();
                            };
                          }}>PNG Image</button>

                          <button onClick={() => {
                            const svgEl = document.getElementById('mm-svg-canvas');
                            if (!svgEl) return;
                            const xml = new XMLSerializer().serializeToString(svgEl);
                            const svg64 = btoa(unescape(encodeURIComponent(xml)));
                            const image = new Image();
                            image.src = 'data:image/svg+xml;base64,' + svg64;
                            image.onload = () => {
                              const canvas = document.createElement('canvas');
                              canvas.width = 1400;
                              canvas.height = 900;
                              const ctx = canvas.getContext('2d');
                              ctx.fillStyle = MINDMAP_THEMES[mindmapTheme].canvasBg.startsWith('linear') ? '#0f172a' : MINDMAP_THEMES[mindmapTheme].canvasBg;
                              ctx.fillRect(0, 0, canvas.width, canvas.height);
                              ctx.drawImage(image, 0, 0);
                              
                              const pdf = new jsPDF('l', 'px', [1400, 900]);
                              pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 1400, 900);
                              pdf.save(`${mindmapData.title.replace(/\s+/g, '_')}.pdf`);
                            };
                          }}>PDF Document</button>

                          <button onClick={() => {
                            const blob = new Blob([JSON.stringify(mindmapData, null, 2)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = `${mindmapData.title.replace(/\s+/g, '_')}.json`;
                            link.click();
                            URL.revokeObjectURL(url);
                          }}>JSON Data</button>
                        </div>
                      </div>
                    </div>

                    <div className="mm-header-toolbar-row">
                      <div className="mm-toolbar-actions-left">
                        <div className="mm-tool-group">
                          <button className="mm-tool-btn" onClick={mmUndo} disabled={!mmUndoStack.length} title="Undo">
                            <IoArrowUndoOutline />
                          </button>
                          <button className="mm-tool-btn" onClick={mmRedo} disabled={!mmRedoStack.length} title="Redo">
                            <IoArrowRedoOutline />
                          </button>
                        </div>

                        <div className="mm-tool-group">
                          <button className="mm-tool-btn" onClick={() => setMmZoom(prev => Math.max(0.3, prev - 0.1))} title="Zoom Out">
                            <IoRemoveOutline />
                          </button>
                          <span className="mm-zoom-indicator">{Math.round(mmZoom * 100)}%</span>
                          <button className="mm-tool-btn" onClick={() => setMmZoom(prev => Math.min(2.5, prev + 0.1))} title="Zoom In">
                            <IoAddOutline />
                          </button>
                          <button className="mm-tool-btn" onClick={() => fitMmGraphToViewport()} title="Fit to Screen">
                            <IoContractOutline />
                          </button>
                        </div>

                        <div className="mm-tool-group">
                          <button className="mm-tool-btn" onClick={resetMmLayout} title="Reset auto positions">
                            <IoRefreshOutline />
                          </button>
                          <button className="mm-tool-btn" onClick={() => setIsMmCanvasMaximized(!isMmCanvasMaximized)} title={isMmCanvasMaximized ? "Normal size" : "Enlarge screen"}>
                            {isMmCanvasMaximized ? <IoContractOutline /> : <IoOpenOutline />}
                          </button>
                        </div>
                      </div>

                      <div className="mm-toolbar-actions-right">
                        <button className="btn-secondary btn-small" onClick={() => addNewMmNode('branch', 'New Topic')} title="Add new node">
                          + Add Topic
                        </button>
                        <button className="btn-secondary btn-small" onClick={saveMindmapToLibrary}>
                          <IoSaveOutline /> Save Map
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Mind Map Canvas */}
                  <div 
                    ref={canvasAreaRef}
                    className="mm-canvas-area"
                    style={{ background: MINDMAP_THEMES[mindmapTheme].canvasBg }}
                    onMouseDown={(e) => {
                      if (e.target.classList.contains('mm-canvas-area') || e.target.id === 'mm-svg-canvas' || e.target.id === 'mm-grid-rect') {
                        setIsDraggingMmCanvas(true);
                      }
                    }}
                    onMouseMove={(e) => {
                      if (isDraggingMmCanvas) {
                        setMmPanOffset(prev => ({
                          x: prev.x + e.movementX,
                          y: prev.y + e.movementY
                        }));
                      } else if (draggedMmNodeId !== null) {
                        const scale = mmZoom;
                        const dx = e.movementX / scale;
                        const dy = e.movementY / scale;
                        setMindmapData(prev => {
                          if (!prev) return prev;
                          return {
                            ...prev,
                            nodes: prev.nodes.map(n => n.id === draggedMmNodeId ? { ...n, x: (n.x || 0) + dx, y: (n.y || 0) + dy } : n)
                          };
                        });
                      }
                    }}
                    onMouseUp={() => {
                      setIsDraggingMmCanvas(false);
                      if (draggedMmNodeId !== null) {
                        setDraggedMmNodeId(null);
                        localStorage.setItem('educolink_active_mindmap', JSON.stringify(mindmapData));
                      }
                    }}
                    onMouseLeave={() => {
                      setIsDraggingMmCanvas(false);
                      setDraggedMmNodeId(null);
                    }}
                    onWheel={(e) => {
                      e.preventDefault();
                      setMmZoom(prev => Math.min(2.5, Math.max(0.3, prev - e.deltaY * 0.0015)));
                    }}
                  >
                    <svg
                      id="mm-svg-canvas"
                      width="100%"
                      height="100%"
                      style={{ overflow: 'visible' }}
                    >
                      <defs>
                        {/* Define glowing connections */}
                        <linearGradient id="mm-grad-neon" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#ff007f" />
                          <stop offset="50%" stopColor="#a78bfa" />
                          <stop offset="100%" stopColor="#00ffff" />
                        </linearGradient>

                        {/* Theme Gradients */}
                        <linearGradient id="grad-modern-root" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#4f46e5" />
                          <stop offset="100%" stopColor="#3730a3" />
                        </linearGradient>
                        <linearGradient id="grad-modern-branch" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#e0e7ff" />
                          <stop offset="100%" stopColor="#c7d2fe" />
                        </linearGradient>
                        <linearGradient id="grad-pastel-root" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#fecaca" />
                          <stop offset="100%" stopColor="#fca5a5" />
                        </linearGradient>
                        <linearGradient id="grad-pastel-branch" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ffedd5" />
                          <stop offset="100%" stopColor="#fed7aa" />
                        </linearGradient>
                        <linearGradient id="grad-forest-root" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#14532d" />
                          <stop offset="100%" stopColor="#166534" />
                        </linearGradient>
                        <linearGradient id="grad-sunset-root" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ea580c" />
                          <stop offset="100%" stopColor="#991b1b" />
                        </linearGradient>
                        <linearGradient id="grad-royal-root" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#1e1b4b" />
                          <stop offset="100%" stopColor="#311042" />
                        </linearGradient>

                        <pattern id="mm-grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                          <path d="M 40 0 L 0 0 0 40" fill="none" stroke={MINDMAP_THEMES[mindmapTheme].gridColor} strokeWidth="1" />
                        </pattern>
                      </defs>

                      <rect id="mm-grid-rect" width="100%" height="100%" fill="url(#mm-grid-pattern)" />

                      <g transform={`translate(${mmPanOffset.x}, ${mmPanOffset.y}) scale(${mmZoom})`}>
                        {/* 1. DRAW CONNECTIONS */}
                        {mindmapData.edges.map(edge => {
                          const srcNode = mindmapData.nodes.find(n => n.id === edge.source);
                          const destNode = mindmapData.nodes.find(n => n.id === edge.target);
                          if (!srcNode || !destNode) return null;
                          if (!isMmNodeVisible(edge.source) || !isMmNodeVisible(edge.target)) return null;

                          const sType = srcNode.type;
                          const dType = destNode.type;

                          // calculate width and height of nodes
                          const sW = sType === 'root' ? 200 : sType === 'branch' ? 170 : 140;
                          const sH = sType === 'root' ? 72 : sType === 'branch' ? 56 : 48;
                          const dW = dType === 'root' ? 200 : dType === 'branch' ? 170 : 140;
                          const dH = dType === 'root' ? 72 : dType === 'branch' ? 56 : 48;

                          let x1, y1, x2, y2;
                          const isDestToLeft = (destNode.x + dW / 2) < (srcNode.x + sW / 2);

                          if (mindmapData.direction === 'LR') {
                            // LR always flows left-to-right
                            x1 = (srcNode.x || 0) + sW;
                            y1 = (srcNode.y || 0) + sH / 2;
                            x2 = (destNode.x || 0);
                            y2 = (destNode.y || 0) + dH / 2;
                          } else {
                            // Split layout uses geometric positions
                            if (isDestToLeft) {
                              x1 = (srcNode.x || 0);
                              y1 = (srcNode.y || 0) + sH / 2;
                              x2 = (destNode.x || 0) + dW;
                              y2 = (destNode.y || 0) + dH / 2;
                            } else {
                              x1 = (srcNode.x || 0) + sW;
                              y1 = (srcNode.y || 0) + sH / 2;
                              x2 = (destNode.x || 0);
                              y2 = (destNode.y || 0) + dH / 2;
                            }
                          }

                          // Curved Bezier calculation
                          let pathD = '';
                          if (mindmapData.direction === 'LR') {
                            pathD = `M ${x1} ${y1} C ${x1 + 80} ${y1}, ${x2 - 80} ${y2}, ${x2} ${y2}`;
                          } else {
                            if (isDestToLeft) {
                              pathD = `M ${x1} ${y1} C ${x1 - 80} ${y1}, ${x2 + 80} ${y2}, ${x2} ${y2}`;
                            } else {
                              pathD = `M ${x1} ${y1} C ${x1 + 80} ${y1}, ${x2 - 80} ${y2}, ${x2} ${y2}`;
                            }
                          }

                          // Width of stroke based on hierarchy depth
                          const strokeW = sType === 'root' 
                            ? (MINDMAP_THEMES[mindmapTheme].edgeWidth * 1.5)
                            : (MINDMAP_THEMES[mindmapTheme].edgeWidth);

                          const strokeColor = mindmapTheme === 'neon' 
                            ? 'url(#mm-grad-neon)' 
                            : MINDMAP_THEMES[mindmapTheme].edgeColor;

                          return (
                            <g key={edge.id} className="mm-edge-group">
                              <path
                                d={pathD}
                                fill="none"
                                stroke={strokeColor}
                                strokeWidth={strokeW}
                                opacity="0.8"
                              />
                              {/* Hover to delete connection trap */}
                              <path
                                d={pathD}
                                fill="none"
                                stroke="transparent"
                                strokeWidth="12"
                                className="mm-edge-click-trap"
                                onClick={() => deleteMmEdge(edge.id)}
                                style={{ cursor: 'pointer' }}
                              />
                            </g>
                          );
                        })}

                        {/* 2. DRAW NODES */}
                        {mindmapData.nodes.map(node => {
                          if (!isMmNodeVisible(node.id)) return null;

                          const nW = node.type === 'root' ? 200 : node.type === 'branch' ? 170 : 140;
                          const nH = node.type === 'root' ? 72 : node.type === 'branch' ? 56 : 48;
                          const nX = node.x || 0;
                          const nY = node.y || 0;
                          const styles = MINDMAP_THEMES[mindmapTheme].nodeStyles[node.type] || MINDMAP_THEMES[mindmapTheme].nodeStyles.leaf;
                          const isSelected = selectedMmNodeId === node.id;
                          const isLinkingSource = connectingMmSourceId === node.id;

                          return (
                            <g
                              key={node.id}
                              transform={`translate(${nX}, ${nY})`}
                              className={`mm-node-group ${node.type} ${isSelected ? 'selected' : ''} ${isLinkingSource ? 'linking' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (connectingMmSourceId && connectingMmSourceId !== node.id) {
                                  addNewMmEdge(connectingMmSourceId, node.id);
                                } else {
                                  setSelectedMmNodeId(node.id);
                                }
                              }}
                              onMouseDown={(e) => {
                                if (!e.target.classList.contains('mm-link-port') && !e.target.classList.contains('mm-collapse-port')) {
                                  setDraggedMmNodeId(node.id);
                                }
                              }}
                              style={{ cursor: 'grab' }}
                            >
                              <rect
                                width={nW}
                                height={nH}
                                rx={styles.rx || 8}
                                ry={styles.ry || 8}
                                fill={styles.fill}
                                style={{
                                  fill: styles.fill,
                                  stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                  strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                  filter: isSelected 
                                    ? (mindmapTheme === 'neon' ? 'drop-shadow(0 0 10px #00ffff)' : 'drop-shadow(0 0 8px rgba(99,102,241,0.5))')
                                    : (styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'),
                                  backdropFilter: styles.backdropFilter || 'none'
                                }}
                              />

                              {/* Wrapped Node Text */}
                              <foreignObject
                                x="10"
                                y="6"
                                width={nW - 20}
                                height={nH - 12}
                                style={{ pointerEvents: 'none' }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    height: '100%',
                                    textAlign: 'center',
                                    fontFamily: node.fontFamily || (mmGlobalFont !== 'Default' ? `'${mmGlobalFont}', sans-serif` : MINDMAP_THEMES[mindmapTheme].fontFamily),
                                    fontSize: node.fontSize ? `${node.fontSize}px` : (node.type === 'root' ? '12.5px' : node.type === 'branch' ? '11px' : '10px'),
                                    fontWeight: node.fontWeight || 'bold',
                                    fontStyle: node.fontStyle || 'normal',
                                    textDecoration: node.textDecoration || 'none',
                                    color: node.textColor || styles.color,
                                    overflow: 'hidden',
                                    wordBreak: 'break-word',
                                    userSelect: 'none'
                                  }}
                                >
                                  {node.label}
                                </div>
                              </foreignObject>

                              {/* Connection link port handle */}
                              <circle
                                cx={nW}
                                cy={nH / 2}
                                r="5.5"
                                className="mm-link-port"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConnectingMmSourceId(node.id);
                                }}
                                title="Link to sub-topic"
                              />

                              {/* Collapse/Expand Toggle Handle */}
                              {mindmapData.edges.some(e => e.source === node.id) && (
                                <g
                                  transform={`translate(${nW / 2}, ${nH})`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMmNodeCollapse(node.id);
                                  }}
                                  style={{ cursor: 'pointer' }}
                                >
                                  <circle
                                    r="8.5"
                                    className="mm-collapse-port"
                                    fill={MINDMAP_THEMES[mindmapTheme].canvasBg.startsWith('linear') ? '#1e293b' : '#ffffff'}
                                    stroke={isSelected ? '#4f46e5' : styles.stroke}
                                    strokeWidth="1.5"
                                  />
                                  <text
                                    y="3.5"
                                    className="mm-collapse-port"
                                    textAnchor="middle"
                                    style={{
                                      fontFamily: 'sans-serif',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      fill: styles.color,
                                      userSelect: 'none'
                                    }}
                                  >
                                    {collapsedMmNodeIds.has(node.id) ? '+' : '-'}
                                  </text>
                                </g>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    </svg>

                    {/* Node Legend Minimap */}
                    <div className={`mm-minimap-legend ${isMmLegendCollapsed ? 'collapsed' : ''}`} style={{ transition: 'all 0.2s ease-in-out' }}>
                      <div 
                        className="mm-legend-header" 
                        onClick={() => setIsMmLegendCollapsed(!isMmLegendCollapsed)}
                        style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', userSelect: 'none' }}
                      >
                        <span className="mm-legend-title" style={{ margin: 0 }}>📚 Mind Map Hierarchy</span>
                        <span className="mm-legend-toggle-icon" style={{ fontSize: '11px', color: '#64748b' }}>
                          {isMmLegendCollapsed ? '▲' : '▼'}
                        </span>
                      </div>
                      
                      {!isMmLegendCollapsed && (
                        <div className="mm-legend-grid" style={{ marginTop: '0.45rem' }}>
                          <div><span className="mm-lg-dot root"></span> Root Topic</div>
                          <div><span className="mm-lg-dot branch"></span> Main Branch</div>
                          <div><span className="mm-lg-dot leaf"></span> Sub-Topic Leaf</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Side Properties Drawer */}
              {selectedMmNodeId && mindmapData && (
                <div className="mm-properties-drawer">
                  <div className="mm-drawer-header">
                    <h4>📝 Edit Mind Map Node</h4>
                    <button className="mm-drawer-close" onClick={() => setSelectedMmNodeId(null)}>
                      <IoCloseOutline />
                    </button>
                  </div>

                  <div className="mm-drawer-content">
                    <div className="vl-field-group">
                      <label className="tools-label">Node Text Label</label>
                      <input
                        type="text"
                        className="tools-input"
                        value={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.label || ''}
                        onChange={(e) => updateMmNodeProperty(selectedMmNodeId, 'label', e.target.value)}
                      />
                    </div>

                    <div className="vl-field-group" style={{ marginTop: '1rem' }}>
                      <label className="tools-label">Hierarchy Level</label>
                      <select
                        className="tools-input"
                        value={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.type || 'leaf'}
                        onChange={(e) => updateMmNodeProperty(selectedMmNodeId, 'type', e.target.value)}
                      >
                        <option value="root">Root Node (Main)</option>
                        <option value="branch">Branch Node (Section)</option>
                        <option value="leaf">Leaf Node (Detail)</option>
                      </select>
                    </div>

                    <hr className="mm-divider" />

                    {/* Node Typography Styling */}
                    <div className="mm-typography-styling" style={{ marginTop: '1.25rem' }}>
                      <label className="tools-label">🔤 Node Typography</label>
                      
                      {/* Font Family Selection */}
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '0.75rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', width: '70px' }}>Family:</span>
                        <select
                          className="tools-input"
                          style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.8rem', height: 'auto', background: '#fff' }}
                          value={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.fontFamily || 'Default'}
                          onChange={(e) => updateMmNodeProperty(selectedMmNodeId, 'fontFamily', e.target.value === 'Default' ? undefined : e.target.value)}
                        >
                          {['Default', 'Outfit', 'Quicksand', 'Architects Daughter', 'Fira Code', 'Inter', 'Georgia', 'Playfair Display'].map(f => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </div>

                      {/* Font Size & Color Row */}
                      <div style={{ display: 'flex', gap: '16px', marginBottom: '0.75rem' }}>
                        <div style={{ flex: 1, display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Size:</span>
                          <input
                            type="number"
                            min="8"
                            max="36"
                            className="tools-input"
                            style={{ padding: '0.35rem', fontSize: '0.8rem', width: '60px', textAlign: 'center', height: 'auto', background: '#fff' }}
                            value={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.fontSize || (mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.type === 'root' ? 12 : mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.type === 'branch' ? 11 : 10)}
                            onChange={(e) => updateMmNodeProperty(selectedMmNodeId, 'fontSize', parseInt(e.target.value) || 12)}
                          />
                        </div>
                        <div style={{ flex: 1, display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Color:</span>
                          <input
                            type="color"
                            style={{ border: '1px solid #cbd5e1', padding: 0, width: '32px', height: '32px', cursor: 'pointer', borderRadius: '4px', background: 'transparent' }}
                            value={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.textColor || '#1e293b'}
                            onChange={(e) => updateMmNodeProperty(selectedMmNodeId, 'textColor', e.target.value)}
                          />
                        </div>
                      </div>

                      {/* Text Style Buttons Row */}
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '1rem' }}>
                        {(() => {
                          const activeNode = mindmapData.nodes.find(n => n.id === selectedMmNodeId);
                          const isBold = activeNode?.fontWeight === 'bold';
                          const isItalic = activeNode?.fontStyle === 'italic';
                          const isUnderline = activeNode?.textDecoration === 'underline';

                          return (
                            <>
                              <button
                                className={`btn-secondary btn-small ${isBold ? 'active' : ''}`}
                                style={{ flex: 1, padding: '0.3rem', fontWeight: 'bold', background: isBold ? '#e2e8f0' : '', border: isBold ? '1px solid #94a3b8' : '1px solid #cbd5e1' }}
                                onClick={() => updateMmNodeProperty(selectedMmNodeId, 'fontWeight', isBold ? 'normal' : 'bold')}
                              >
                                B
                              </button>
                              <button
                                className={`btn-secondary btn-small ${isItalic ? 'active' : ''}`}
                                style={{ flex: 1, padding: '0.3rem', fontStyle: 'italic', background: isItalic ? '#e2e8f0' : '', border: isItalic ? '1px solid #94a3b8' : '1px solid #cbd5e1' }}
                                onClick={() => updateMmNodeProperty(selectedMmNodeId, 'fontStyle', isItalic ? 'normal' : 'italic')}
                              >
                                I
                              </button>
                              <button
                                className={`btn-secondary btn-small ${isUnderline ? 'active' : ''}`}
                                style={{ flex: 1, padding: '0.3rem', textDecoration: 'underline', background: isUnderline ? '#e2e8f0' : '', border: isUnderline ? '1px solid #94a3b8' : '1px solid #cbd5e1' }}
                                onClick={() => updateMmNodeProperty(selectedMmNodeId, 'textDecoration', isUnderline ? 'none' : 'underline')}
                              >
                                U
                              </button>
                              <button
                                className="btn-secondary btn-small"
                                style={{ flex: 1, padding: '0.3rem', fontSize: '0.7rem', color: '#64748b', border: '1px solid #cbd5e1' }}
                                onClick={() => {
                                  updateMmNodeProperty(selectedMmNodeId, 'fontFamily', undefined);
                                  updateMmNodeProperty(selectedMmNodeId, 'fontSize', undefined);
                                  updateMmNodeProperty(selectedMmNodeId, 'textColor', undefined);
                                  updateMmNodeProperty(selectedMmNodeId, 'fontWeight', undefined);
                                  updateMmNodeProperty(selectedMmNodeId, 'fontStyle', undefined);
                                  updateMmNodeProperty(selectedMmNodeId, 'textDecoration', undefined);
                                }}
                              >
                                Reset
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <hr className="mm-divider" />

                    <div className="mm-drawer-actions">
                      <button className="btn-secondary" style={{ flex: 1 }} onClick={() => duplicateMmNode(selectedMmNodeId)}>
                        Duplicate
                      </button>
                      <button 
                        className="btn-primary" 
                        style={{ flex: 1, background: '#ef4444' }} 
                        onClick={() => deleteMmNode(selectedMmNodeId)}
                        disabled={mindmapData.nodes.find(n => n.id === selectedMmNodeId)?.type === 'root'}
                      >
                        Delete
                      </button>
                    </div>

                    <hr className="mm-divider" />

                    {/* Edge Connection Creator */}
                    <div className="mm-connection-creator">
                      <h5>🔗 Create Branch Connection</h5>
                      <p className="mm-help-text">Link this topic to another sub-topic on the canvas:</p>
                      <div className="mm-connect-row">
                        <select id="mm-edge-target-select" className="tools-input">
                          {mindmapData.nodes
                            .filter(n => n.id !== selectedMmNodeId)
                            .map(n => (
                              <option key={n.id} value={n.id}>{n.label.substring(0, 20)}</option>
                            ))
                          }
                        </select>
                        <button 
                          className="btn-primary" 
                          onClick={() => {
                            const selectEl = document.getElementById('mm-edge-target-select');
                            if (selectEl) {
                              addNewMmEdge(selectedMmNodeId, selectEl.value);
                            }
                          }}
                        >
                          Link
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeLab === 'flowchart' && (
          <div className={`fc-designer-layout ${isCanvasMaximized ? 'maximized' : ''}`}>
            {/* Left Control Column */}
            {!isCanvasMaximized && (
              <div className="fc-sidebar-controls">
                <div className="fc-tabs-header">
                  <button className={`fc-tab-btn ${flowchartInputMode === 'prompt' ? 'active' : flowchartInputMode === 'syllabus' ? '' : ''}`} onClick={() => setFlowchartInputMode('prompt')}>AI Prompt</button>
                  <button className={`fc-tab-btn ${flowchartInputMode === 'syllabus' ? 'active' : ''}`} onClick={() => setFlowchartInputMode('syllabus')}>Import Doc</button>
                  <button className={`fc-tab-btn ${flowchartInputMode === 'saves' ? 'active' : ''}`} onClick={() => setFlowchartInputMode('saves')}>My Saves</button>
                </div>

                {flowchartInputMode === 'prompt' && (
                  <div className="fc-tab-content">
                    <div className="vl-field-group" style={{ marginBottom: '1rem' }}>
                      <label className="tools-label">Flowchart Goal / Topic</label>
                      <textarea
                        className="tools-input fc-textarea-prompt"
                        rows={4}
                        value={flowchartPrompt}
                        onChange={(e) => setFlowchartPrompt(e.target.value)}
                        placeholder="e.g. Student admission verification process, Binary Search algorithm logic, online payment flow..."
                      />
                    </div>

                    <div className="vl-upload-row" style={{ marginBottom: '1rem' }}>
                      <div className="vl-field-group">
                        <label className="tools-label">Subject</label>
                        <select className="tools-input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                          {SUBJECTS.map((entry) => (
                            <option key={entry} value={entry}>{entry}</option>
                          ))}
                        </select>
                      </div>
                      <div className="vl-field-group">
                        <label className="tools-label">Level</label>
                        <select className="tools-input" value={level} onChange={(e) => setLevel(e.target.value)}>
                          {LEVELS.map((entry) => (
                            <option key={entry.value} value={entry.value}>{entry.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="vl-btn-row">
                      <button className="btn-primary fc-btn-generate" onClick={runFlowchartGenerator} disabled={flowchartLoading || !flowchartPrompt.trim()}>
                        <IoSparklesOutline /> {flowchartLoading ? 'Generating...' : 'Generate Flowchart'}
                      </button>
                    </div>

                    {flowchartError && (
                      <div className="vl-error" style={{ marginTop: '0.75rem' }}>
                        {flowchartError}
                      </div>
                    )}

                    {syllabusAnswer && (
                      <button className="btn-secondary fc-btn-import-syllabus" onClick={importSyllabusToFlowchart} style={{ marginTop: '0.75rem', width: '100%' }}>
                        <IoCloudUploadOutline /> Import Syllabus Roadmap
                      </button>
                    )}
                  </div>
                )}

                {flowchartInputMode === 'syllabus' && (
                  <div className="fc-tab-content">
                    <p className="fc-help-text">Analyze a document first, then import its extracted steps here.</p>
                    <div className="vl-input-toggle" style={{ margin: '0.5rem 0 1rem 0' }}>
                      <button className={`vl-toggle-btn ${inputMode === 'file' ? 'active' : ''}`} onClick={() => setInputMode('file')}>
                        <IoCloudUploadOutline /> File
                      </button>
                      <button className={`vl-toggle-btn ${inputMode === 'text' ? 'active' : ''}`} onClick={() => setInputMode('text')}>
                        <IoDocumentTextOutline /> Text
                      </button>
                    </div>

                    {inputMode === 'file' ? (
                      <div className="vl-file-input" style={{ marginBottom: '1rem' }}>
                        <input className="tools-input" type="file" onChange={handleSyllabusUpload} />
                      </div>
                    ) : (
                      <textarea
                        className="tools-input vl-textarea"
                        rows={4}
                        value={syllabusText}
                        onChange={(e) => setSyllabusText(e.target.value)}
                        placeholder="Paste syllabus text here..."
                        style={{ marginBottom: '1rem' }}
                      />
                    )}

                    <button className="btn-primary" onClick={async () => { await runSyllabusAnalyzer(); importSyllabusToFlowchart(); }} disabled={syllabusLoading || (inputMode === 'file' ? !syllabusFile : !syllabusText.trim())} style={{ width: '100%' }}>
                      {syllabusLoading ? 'Analyzing...' : 'Analyze & Import'}
                    </button>
                  </div>
                )}

                {flowchartInputMode === 'saves' && (
                  <div className="fc-tab-content fc-saves-list">
                    {savedFlowcharts.length === 0 ? (
                      <p className="fc-empty-saves">No saved flowcharts yet.</p>
                    ) : (
                      savedFlowcharts.map(item => (
                        <div key={item.id} className="fc-save-item" onClick={() => loadFlowchartFromLibrary(item)}>
                          <div>
                            <div className="fc-save-title">{item.title}</div>
                            <div className="fc-save-date">{new Date(item.createdAt).toLocaleDateString()}</div>
                          </div>
                          <button className="fc-save-delete" onClick={(e) => deleteFlowchartFromLibrary(item.id, e)}>
                            <IoTrashOutline />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                <hr className="fc-divider" />

                {/* Design Engine Settings */}
                <div className="fc-design-box">
                  <h4>🎨 Theme / Design Engine</h4>
                  <div className="fc-theme-grid">
                    {Object.keys(FLOWCHART_THEMES).map(themeKey => (
                      <button
                        key={themeKey}
                        className={`fc-theme-btn ${flowchartTheme === themeKey ? 'active' : ''}`}
                        onClick={() => setFlowchartTheme(themeKey)}
                      >
                        {FLOWCHART_THEMES[themeKey].name}
                      </button>
                    ))}
                  </div>

                  <div className="fc-layout-toggle-row">
                    <div className="fc-layout-label">Layout: <strong>{flowchartData?.direction || 'TB'}</strong></div>
                    <button className="btn-secondary btn-small" onClick={toggleLayoutDirection}>Swap Axis</button>
                  </div>

                  <button className="btn-primary fc-btn-surprise" onClick={surpriseMe}>
                    ✨ Surprise Me
                  </button>
                </div>
              </div>
            )}

            {/* Right Canvas Column */}
            <div className="fc-canvas-workspace">
              {flowchartLoading ? (
                <div className="fc-canvas-loading">
                  <div className="fc-loading-spinner" />
                  <h3>{flowchartLoadingPhase}</h3>
                  <p>AI is assembling semantic nodes and connections...</p>
                </div>
              ) : !flowchartData ? (
                <div className="fc-canvas-empty">
                  <IoShapesOutline className="fc-empty-icon" />
                  <h2>AI Flowchart Workspace</h2>
                  <p>Describe a logical process, transaction, or code algorithm on the left to generate an interactive, responsive flowchart.</p>
                </div>
              ) : (
                <div className="fc-active-workspace">
                  {/* Canvas Toolbar Header */}
                  <div className="fc-toolbar-header">
                    {/* Top Row: Title/Description & Export */}
                    <div className="fc-header-top-row">
                      <div>
                        <h3>{flowchartData.title}</h3>
                        <p>{flowchartData.description}</p>
                      </div>

                      <div className="fc-download-dropdown-container">
                        <button className="btn-primary btn-small">Export Diagram</button>
                        <div className="fc-download-dropdown-menu">
                          <button onClick={() => {
                            const svgEl = document.getElementById('fc-svg-canvas');
                            if (!svgEl) return;
                            const serialized = new XMLSerializer().serializeToString(svgEl);
                            downloadSvgAsset(serialized, `${flowchartData.title.replace(/\s+/g, '_')}.svg`);
                          }}>SVG File</button>
                          
                          <button onClick={() => {
                            const svgEl = document.getElementById('fc-svg-canvas');
                            if (!svgEl) return;
                            const xml = new XMLSerializer().serializeToString(svgEl);
                            const svg64 = btoa(unescape(encodeURIComponent(xml)));
                            const image = new Image();
                            image.src = 'data:image/svg+xml;base64,' + svg64;
                            image.onload = () => {
                              const canvas = document.createElement('canvas');
                              canvas.width = 1400;
                              canvas.height = 900;
                              const ctx = canvas.getContext('2d');
                              ctx.fillStyle = FLOWCHART_THEMES[flowchartTheme].canvasBg;
                              ctx.fillRect(0, 0, canvas.width, canvas.height);
                              ctx.drawImage(image, 0, 0);
                              
                              const a = document.createElement('a');
                              a.href = canvas.toDataURL('image/png');
                              a.download = `${flowchartData.title.replace(/\s+/g, '_')}.png`;
                              a.click();
                            };
                          }}>PNG Image</button>

                          <button onClick={() => {
                            const svgEl = document.getElementById('fc-svg-canvas');
                            if (!svgEl) return;
                            const xml = new XMLSerializer().serializeToString(svgEl);
                            const svg64 = btoa(unescape(encodeURIComponent(xml)));
                            const image = new Image();
                            image.src = 'data:image/svg+xml;base64,' + svg64;
                            image.onload = () => {
                              const canvas = document.createElement('canvas');
                              canvas.width = 1400;
                              canvas.height = 900;
                              const ctx = canvas.getContext('2d');
                              ctx.fillStyle = FLOWCHART_THEMES[flowchartTheme].canvasBg;
                              ctx.fillRect(0, 0, canvas.width, canvas.height);
                              ctx.drawImage(image, 0, 0);
                              
                              const pdf = new jsPDF('l', 'px', [1400, 900]);
                              pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 1400, 900);
                              pdf.save(`${flowchartData.title.replace(/\s+/g, '_')}.pdf`);
                            };
                          }}>PDF Document</button>

                          <button onClick={() => {
                            const blob = new Blob([JSON.stringify(flowchartData, null, 2)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = `${flowchartData.title.replace(/\s+/g, '_')}.json`;
                            link.click();
                            URL.revokeObjectURL(url);
                          }}>JSON Data</button>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Row: Functional Editor Controls */}
                    <div className="fc-header-toolbar-row">
                      {/* Left: View & Layout tools */}
                      <div className="fc-toolbar-actions-left">
                        {/* History */}
                        <div className="fc-tool-group" title="History">
                          <button className="fc-tool-btn" onClick={undo} disabled={!undoStack.length} title="Undo">
                            <IoArrowUndoOutline />
                          </button>
                          <button className="fc-tool-btn" onClick={redo} disabled={!redoStack.length} title="Redo">
                            <IoArrowRedoOutline />
                          </button>
                        </div>

                        {/* Zoom */}
                        <div className="fc-tool-group" title="Zoom & Viewport">
                          <button className="fc-tool-btn" onClick={() => setZoom(prev => Math.max(0.3, prev - 0.1))} title="Zoom Out">
                            <IoRemoveOutline />
                          </button>
                          <span className="fc-zoom-indicator">{Math.round(zoom * 100)}%</span>
                          <button className="fc-tool-btn" onClick={() => setZoom(prev => Math.min(2.5, prev + 0.1))} title="Zoom In">
                            <IoAddOutline />
                          </button>
                          <button className="fc-tool-btn" onClick={() => fitGraphToViewport()} title="Fit to Screen">
                            <IoContractOutline />
                          </button>
                        </div>

                        {/* Layout & Mode */}
                        <div className="fc-tool-group" title="Layout & Mode">
                          <button className="fc-tool-btn" onClick={resetFlowchartLayout} title="Reset auto positions">
                            <IoRefreshOutline />
                          </button>
                          <button className="fc-tool-btn" onClick={() => setIsCanvasMaximized(!isCanvasMaximized)} title={isCanvasMaximized ? "Normal size" : "Enlarge screen"}>
                            {isCanvasMaximized ? <IoContractOutline /> : <IoOpenOutline />}
                          </button>
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="fc-toolbar-actions-right">
                        <div className="fc-tool-group" style={{ background: 'transparent', padding: 0, gap: '6px' }}>
                          <button className="btn-secondary btn-small" onClick={() => addNewNode('process', 'New Step')} title="Add new node">
                            + Add Node
                          </button>
                          <button className="btn-secondary btn-small" onClick={saveFlowchartToLibrary}>
                            <IoSaveOutline /> Save Flowchart
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Drawing Canvas */}
                  <div 
                    ref={canvasAreaRef}
                    className="fc-canvas-area"
                    style={{ background: FLOWCHART_THEMES[flowchartTheme].canvasBg }}
                    onMouseDown={(e) => {
                      if (e.target.classList.contains('fc-canvas-area') || e.target.id === 'fc-svg-canvas' || e.target.id === 'grid-rect') {
                        setIsDraggingCanvas(true);
                      }
                    }}
                    onMouseMove={(e) => {
                      if (isDraggingCanvas) {
                        setPanOffset(prev => ({
                          x: prev.x + e.movementX,
                          y: prev.y + e.movementY
                        }));
                      } else if (draggedNodeId !== null) {
                        // Node dragging offsets
                        const scale = zoom;
                        const dx = e.movementX / scale;
                        const dy = e.movementY / scale;
                        setFlowchartData(prev => {
                          if (!prev) return prev;
                          return {
                            ...prev,
                            nodes: prev.nodes.map(n => n.id === draggedNodeId ? { ...n, x: (n.x || 0) + dx, y: (n.y || 0) + dy } : n)
                          };
                        });
                      }
                    }}
                    onMouseUp={() => {
                      setIsDraggingCanvas(false);
                      if (draggedNodeId !== null) {
                        setDraggedNodeId(null);
                        // Save drag end state locally
                        localStorage.setItem('educolink_active_flowchart', JSON.stringify(flowchartData));
                      }
                    }}
                    onMouseLeave={() => {
                      setIsDraggingCanvas(false);
                      setDraggedNodeId(null);
                    }}
                    onWheel={(e) => {
                      e.preventDefault();
                      setZoom(prev => Math.min(2.5, Math.max(0.3, prev - e.deltaY * 0.0015)));
                    }}
                  >
                    <svg
                      id="fc-svg-canvas"
                      width="100%"
                      height="100%"
                      style={{ overflow: 'visible' }}
                    >
                      <defs>
                        {/* Gradient definitions for vibrant node fills */}
                        <linearGradient id="grad-start" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                        <linearGradient id="grad-end" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ef4444" />
                          <stop offset="100%" stopColor="#dc2626" />
                        </linearGradient>
                        <linearGradient id="grad-process" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#1d4ed8" />
                        </linearGradient>
                        <linearGradient id="grad-decision" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#f59e0b" />
                          <stop offset="100%" stopColor="#d97706" />
                        </linearGradient>
                        <linearGradient id="grad-input" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#a855f7" />
                          <stop offset="100%" stopColor="#7c3aed" />
                        </linearGradient>
                        <linearGradient id="grad-output" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#ec4899" />
                          <stop offset="100%" stopColor="#be185d" />
                        </linearGradient>
                        <linearGradient id="grad-database" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#06b6d4" />
                          <stop offset="100%" stopColor="#0891b2" />
                        </linearGradient>
                        <linearGradient id="grad-document" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#14b8a6" />
                          <stop offset="100%" stopColor="#0f766e" />
                        </linearGradient>
                        <linearGradient id="grad-subprocess" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#64748b" />
                          <stop offset="100%" stopColor="#334155" />
                        </linearGradient>
                        <linearGradient id="grad-connector" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#f97316" />
                          <stop offset="100%" stopColor="#ea580c" />
                        </linearGradient>
                        {/* Define connection arrow marker based on edge color */}
                        <marker
                          id="arrow-marker"
                          markerWidth="10"
                          markerHeight="10"
                          refX="16"
                          refY="3"
                          orient="auto"
                          markerUnits="strokeWidth"
                        >
                          <path d="M0,0 L0,6 L7,3 z" fill={FLOWCHART_THEMES[flowchartTheme].edgeColor} />
                        </marker>

                        {/* Theme Grid Pattern */}
                        <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                          <path d="M 40 0 L 0 0 0 40" fill="none" stroke={FLOWCHART_THEMES[flowchartTheme].gridColor} strokeWidth="1" />
                        </pattern>
                      </defs>

                      {/* Grid background layer */}
                      <rect id="grid-rect" width="100%" height="100%" fill="url(#grid-pattern)" />

                      <g transform={`translate(${panOffset.x}, ${panOffset.y}) scale(${zoom})`}>
                        {/* 1. DRAW EDGES */}
                        {flowchartData.edges.map(edge => {
                          const srcNode = flowchartData.nodes.find(n => n.id === edge.source);
                          const destNode = flowchartData.nodes.find(n => n.id === edge.target);
                          if (!srcNode || !destNode) return null;

                          const nodeW = 180;
                          const nodeH = 80;

                          // calculate ports depending on direction
                          let x1, y1, x2, y2;
                          if (flowchartData.direction === 'TB') {
                            x1 = (srcNode.x || 0) + nodeW / 2;
                            y1 = (srcNode.y || 0) + nodeH;
                            x2 = (destNode.x || 0) + nodeW / 2;
                            y2 = (destNode.y || 0);
                          } else {
                            x1 = (srcNode.x || 0) + nodeW;
                            y1 = (srcNode.y || 0) + nodeH / 2;
                            x2 = (destNode.x || 0);
                            y2 = (destNode.y || 0) + nodeH / 2;
                          }

                          // path geometry routing
                          let pathD = '';
                          const edgeType = FLOWCHART_THEMES[flowchartTheme].edgeType;

                          if (edgeType === 'straight') {
                            pathD = `M ${x1} ${y1} L ${x2} ${y2}`;
                          } else if (edgeType === 'smoothstep') {
                            if (flowchartData.direction === 'TB') {
                              const midY = y1 + (y2 - y1) / 2;
                              pathD = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
                            } else {
                              const midX = x1 + (x2 - x1) / 2;
                              pathD = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
                            }
                          } else {
                            // curved bezier
                            if (flowchartData.direction === 'TB') {
                              pathD = `M ${x1} ${y1} C ${x1} ${y1 + 60}, ${x2} ${y2 - 60}, ${x2} ${y2}`;
                            } else {
                              pathD = `M ${x1} ${y1} C ${x1 + 80} ${y1}, ${x2 - 80} ${y2}, ${x2} ${y2}`;
                            }
                          }

                          // calculate midpoint for decision labels
                          const midX = (x1 + x2) / 2;
                          const midY = (y1 + y2) / 2;

                          return (
                            <g key={edge.id} className="fc-edge-group">
                              <path
                                d={pathD}
                                fill="none"
                                stroke={FLOWCHART_THEMES[flowchartTheme].edgeColor}
                                strokeWidth={FLOWCHART_THEMES[flowchartTheme].edgeWidth}
                                strokeDasharray={FLOWCHART_THEMES[flowchartTheme].edgeDasharray}
                                markerEnd="url(#arrow-marker)"
                              />
                              
                              {/* Hover click area to delete connection */}
                              <path
                                d={pathD}
                                fill="none"
                                stroke="transparent"
                                strokeWidth="12"
                                className="fc-edge-click-trap"
                                onClick={() => deleteEdge(edge.id)}
                                style={{ cursor: 'pointer' }}
                              />

                              {edge.label && (() => {
                                const labelWidth = Math.max(36, edge.label.length * 6.5 + 12);
                                const labelX = -labelWidth / 2;
                                return (
                                  <g transform={`translate(${midX}, ${midY})`}>
                                    <rect
                                      x={labelX}
                                      y="-10"
                                      width={labelWidth}
                                      height="20"
                                      fill={getEdgeLabelBgColor()}
                                      rx="6"
                                      stroke={FLOWCHART_THEMES[flowchartTheme].edgeColor}
                                      strokeWidth="0.75"
                                    />
                                    <text
                                      textAnchor="middle"
                                      y="4"
                                      fill={FLOWCHART_THEMES[flowchartTheme].edgeColor}
                                      fontSize="10px"
                                      fontWeight="bold"
                                      fontFamily={FLOWCHART_THEMES[flowchartTheme].fontFamily}
                                    >
                                      {edge.label}
                                    </text>
                                  </g>
                                );
                              })()}
                            </g>
                          );
                        })}

                        {/* 2. DRAW NODES */}
                        {flowchartData.nodes.map(node => {
                          const nodeW = 180;
                          const nodeH = 80;
                          const nX = node.x || 0;
                          const nY = node.y || 0;
                          const styles = FLOWCHART_THEMES[flowchartTheme].nodeStyles[node.type] || FLOWCHART_THEMES[flowchartTheme].nodeStyles.process;
                          const isSelected = selectedNodeId === node.id;
                          const isLinkingSource = connectingSourceId === node.id;

                          return (
                            <g
                              key={node.id}
                              transform={`translate(${nX}, ${nY})`}
                              className={`fc-node-group ${node.type} ${isSelected ? 'selected' : ''} ${isLinkingSource ? 'linking' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (connectingSourceId && connectingSourceId !== node.id) {
                                  addNewEdge(connectingSourceId, node.id);
                                } else {
                                  setSelectedNodeId(node.id);
                                }
                              }}
                              onMouseDown={(e) => {
                                // Only start drag if clicking the node header/body (not inputs or buttons)
                                if (!e.target.classList.contains('btn-node-action')) {
                                  setDraggedNodeId(node.id);
                                }
                              }}
                              style={{ cursor: 'grab' }}
                            >
                              {/* RENDER SHAPE GEOMETRY */}
                              {node.type === 'start' || node.type === 'end' ? (
                                <rect
                                  width={nodeW}
                                  height={nodeH}
                                  rx={nodeH / 2}
                                  ry={nodeH / 2}
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              ) : node.type === 'decision' ? (
                                <polygon
                                  points={`${nodeW / 2},0 ${nodeW},${nodeH / 2} ${nodeW / 2},${nodeH} 0,${nodeH / 2}`}
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              ) : node.type === 'input' || node.type === 'output' ? (
                                <polygon
                                  points={`20,0 ${nodeW},0 ${nodeW - 20},${nodeH} 0,${nodeH}`}
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              ) : node.type === 'database' ? (
                                <g>
                                  {/* Database cylinder body */}
                                  <path
                                    d={`M 0 10 L 0 ${nodeH - 10} A ${nodeW / 2} 10 0 0 0 ${nodeW} ${nodeH - 10} L ${nodeW} 10 A ${nodeW / 2} 10 0 0 0 0 10 Z`}
                                    fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                    style={{
                                      fill: styles.fill,
                                      stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                      strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                      filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                    }}
                                  />
                                  {/* Cylinder grooves top lines */}
                                  <path d={`M 0 10 A ${nodeW / 2} 10 0 0 0 ${nodeW} 10`} fill="none" stroke={styles.stroke} strokeWidth={styles.strokeWidth || 1.5} />
                                  <path d={`M 0 20 A ${nodeW / 2} 10 0 0 0 ${nodeW} 20`} fill="none" stroke={styles.stroke} strokeWidth={styles.strokeWidth || 1.5} style={{ opacity: 0.6 }} />
                                </g>
                              ) : node.type === 'document' ? (
                                <path
                                  d={`M 0 0 L ${nodeW} 0 L ${nodeW} ${nodeH - 10} Q ${nodeW * 0.75} ${nodeH} ${nodeW * 0.5} ${nodeH - 10} T 0 ${nodeH - 10} Z`}
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              ) : node.type === 'subprocess' ? (
                                <g>
                                  <rect
                                    width={nodeW}
                                    height={nodeH}
                                    rx="6"
                                    ry="6"
                                    fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                    style={{
                                      fill: styles.fill,
                                      stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                      strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                      filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                    }}
                                  />
                                  {/* Subprocess double borders */}
                                  <line x1="12" y1="0" x2="12" y2={nodeH} stroke={styles.stroke} strokeWidth="1.5" />
                                  <line x1={nodeW - 12} y1="0" x2={nodeW - 12} y2={nodeH} stroke={styles.stroke} strokeWidth="1.5" />
                                </g>
                              ) : node.type === 'connector' ? (
                                <circle
                                  cx={nodeW / 2}
                                  cy={nodeH / 2}
                                  r={Math.min(nodeW, nodeH) / 2.3}
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              ) : (
                                <rect
                                  width={nodeW}
                                  height={nodeH}
                                  rx="12"
                                  ry="12"
                                  fill={styles.fill.startsWith('linear-gradient') ? '#fff' : styles.fill}
                                  style={{
                                    fill: styles.fill,
                                    stroke: isLinkingSource ? '#3b82f6' : isSelected ? '#4f46e5' : styles.stroke,
                                    strokeWidth: isSelected ? 3 : styles.strokeWidth || 1.5,
                                    filter: isSelected ? 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' : styles.shadow ? `drop-shadow(${styles.shadow})` : 'none'
                                  }}
                                />
                              )}

                              {/* HTML FOREIGN OBJECT FOR PERFECT WRAPPED TEXT */}
                              <foreignObject
                                x="12"
                                y="8"
                                width={nodeW - 24}
                                height={nodeH - 16}
                                style={{ pointerEvents: 'none' }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    height: '100%',
                                    textAlign: 'center',
                                    fontFamily: FLOWCHART_THEMES[flowchartTheme].fontFamily,
                                    fontSize: '11px',
                                    fontWeight: 'bold',
                                    color: styles.color,
                                    overflow: 'hidden',
                                    wordBreak: 'break-word',
                                    userSelect: 'none'
                                  }}
                                >
                                  {node.label}
                                </div>
                              </foreignObject>

                              {/* Connection drag point button */}
                              <circle
                                cx={nodeW}
                                cy={nodeH / 2}
                                r="6"
                                className="btn-node-action fc-link-port"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConnectingSourceId(node.id);
                                }}
                                title="Drag connection arrow"
                              />
                            </g>
                          );
                        })}
                      </g>
                    </svg>

                    {/* Left Canvas Legend Minimap */}
                    <div className="fc-minimap-legend">
                      <div className="fc-legend-title">📚 Node Shapes Legend</div>
                      <div className="fc-legend-grid">
                        <div><span className="fc-lg-dot start"></span> Start / End</div>
                        <div><span className="fc-lg-dot process"></span> Process</div>
                        <div><span className="fc-lg-dot decision"></span> Decision</div>
                        <div><span className="fc-lg-dot input"></span> In / Out</div>
                        <div><span className="fc-lg-dot database"></span> Database</div>
                        <div><span className="fc-lg-dot document"></span> Document</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Side Properties Editor Drawer */}
              {selectedNodeId && flowchartData && (
                <div className="fc-properties-drawer">
                  <div className="fc-drawer-header">
                    <h4>📝 Edit Node Properties</h4>
                    <button className="fc-drawer-close" onClick={() => setSelectedNodeId(null)}>
                      <IoCloseOutline />
                    </button>
                  </div>

                  <div className="fc-drawer-content">
                    <div className="vl-field-group">
                      <label className="tools-label">Node Text Label</label>
                      <input
                        type="text"
                        className="tools-input"
                        value={flowchartData.nodes.find(n => n.id === selectedNodeId)?.label || ''}
                        onChange={(e) => updateNodeProperty(selectedNodeId, 'label', e.target.value)}
                      />
                    </div>

                    <div className="vl-field-group" style={{ marginTop: '1rem' }}>
                      <label className="tools-label">Node Shape Type</label>
                      <select
                        className="tools-input"
                        value={flowchartData.nodes.find(n => n.id === selectedNodeId)?.type || 'process'}
                        onChange={(e) => updateNodeProperty(selectedNodeId, 'type', e.target.value)}
                      >
                        <option value="start">Start</option>
                        <option value="end">End</option>
                        <option value="process">Process (Rect)</option>
                        <option value="decision">Decision (Diamond)</option>
                        <option value="input">Input (Parallelogram)</option>
                        <option value="output">Output (Parallelogram)</option>
                        <option value="database">Database (Cylinder)</option>
                        <option value="document">Document (Curve)</option>
                        <option value="subprocess">Subprocess (Double-Border)</option>
                        <option value="connector">Connector (Circle)</option>
                      </select>
                    </div>

                    <hr className="fc-divider" />

                    <div className="fc-drawer-actions">
                      <button className="btn-secondary" style={{ flex: 1 }} onClick={() => duplicateNode(selectedNodeId)}>
                        Duplicate
                      </button>
                      <button className="btn-primary btn-delete" style={{ flex: 1, background: '#ef4444' }} onClick={() => deleteNode(selectedNodeId)}>
                        Delete Node
                      </button>
                    </div>

                    <hr className="fc-divider" />

                    {/* Edge Connector Helper */}
                    <div className="fc-connection-creator">
                      <h5>🔗 Create Connection Link</h5>
                      <p className="fc-help-text">Connect this node to another target node on the canvas:</p>
                      <div className="fc-connect-row">
                        <select id="edge-target-select" className="tools-input">
                          {flowchartData.nodes
                            .filter(n => n.id !== selectedNodeId)
                            .map(n => (
                              <option key={n.id} value={n.id}>{n.label.substring(0, 20)}</option>
                            ))
                          }
                        </select>
                        <button 
                          className="btn-primary" 
                          onClick={() => {
                            const selectEl = document.getElementById('edge-target-select');
                            if (selectEl) {
                              addNewEdge(selectedNodeId, selectEl.value);
                            }
                          }}
                        >
                          Link
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeLab === 'board' && (
          <div className="vl-simple-section">
            <motion.div className="vl-upload-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="vl-upload-header">
                <h3>Generate Concept Board</h3>
                <p>Upload a document to generate priority clusters, revision cards, and topic lanes</p>
              </div>

              <div className="vl-upload-row">
                <div className="vl-field-group">
                  <label className="tools-label">Subject</label>
                  <select className="tools-input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                    {SUBJECTS.map((entry) => (
                      <option key={entry} value={entry}>{entry}</option>
                    ))}
                  </select>
                </div>
                <div className="vl-field-group">
                  <label className="tools-label">Level</label>
                  <select className="tools-input" value={level} onChange={(e) => setLevel(e.target.value)}>
                    {LEVELS.map((entry) => (
                      <option key={entry.value} value={entry.value}>{entry.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="vl-input-toggle">
                <button className={`vl-toggle-btn ${inputMode === 'file' ? 'active' : ''}`} onClick={() => setInputMode('file')}>
                  <IoCloudUploadOutline /> Upload File
                </button>
                <button className={`vl-toggle-btn ${inputMode === 'text' ? 'active' : ''}`} onClick={() => setInputMode('text')}>
                  <IoDocumentTextOutline /> Enter Text
                </button>
              </div>

              {inputMode === 'file' ? (
                <div className="vl-file-input">
                  <label className="tools-label">Upload Document (PDF, PNG, JPEG, JPG, TXT)</label>
                  <input
                    className="tools-input"
                    type="file"
                    accept=".pdf,.png,.jpeg,.jpg,.txt,image/png,image/jpeg,application/pdf,text/plain"
                    onChange={handleSyllabusUpload}
                  />
                  {syllabusFile && <div className="vl-file-chip">{syllabusFile.name}</div>}
                </div>
              ) : (
                <div className="vl-text-input">
                  <label className="tools-label">Paste or type your content</label>
                  <textarea
                    className="tools-input vl-textarea"
                    rows={6}
                    value={syllabusText}
                    onChange={(e) => setSyllabusText(e.target.value)}
                    placeholder="Paste your syllabus, notes, or any text content here..."
                  />
                </div>
              )}

              <div className="vl-btn-row">
                <button className="btn-primary" onClick={runSyllabusAnalyzer} disabled={syllabusLoading || (inputMode === 'file' ? !syllabusFile : !syllabusText.trim())}>
                  <IoCloudUploadOutline /> {syllabusLoading ? 'Generating...' : 'Generate'}
                </button>
                <button className="btn-secondary" onClick={() => { setSyllabusAnswer(''); setSyllabusFile(null); setSyllabusText(''); setSyllabusError(''); setSyllabusInfo(null); }}>
                  <IoRefreshOutline /> Reset
                </button>
              </div>

              {syllabusError && <div className="vl-error">{syllabusError}</div>}
            </motion.div>

            {conceptCards.length ? (
              <motion.div className="vl-result-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                <div className="vl-result-header">
                  <h3>Concept Board</h3>
                  <button className="btn-secondary vl-download-btn" onClick={downloadConceptBoard}>
                    <IoDownloadOutline /> Download Notes
                  </button>
                </div>
                <div className="visual-board-grid">
                  {conceptCards.map((card) => (
                    <div key={card.title} className={`visual-concept-card ${card.tone}`}>
                      <div className="visual-concept-title">{card.title}</div>
                      <div className="visual-concept-list">
                        {card.items.length ? card.items.slice(0, 6).map((line, idx) => (
                          <div key={`${card.title}-${idx}`} className="visual-concept-item">{line}</div>
                        )) : <div className="visual-concept-item muted">No items found</div>}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="visual-board-legend">
                  <span className="legend-high">High: revise first</span>
                  <span className="legend-medium">Medium: practice next</span>
                      <span className="legend-low">Low: final review</span>
                </div>
              </motion.div>
            ) : (
              <div className="vl-empty-state">
                <IoColorPaletteOutline />
                <p>Upload a document and click Generate to see the concept board here.</p>
              </div>
            )}
          </div>
        )}

        {activeLab === 'roadmap' && (
          <>
            {/* STUNNING GLASSMORPHIC LOADING OVERLAY FOR ROADMAP GENERATION */}
            {roadmapLoading && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(15, 23, 42, 0.65)',
                backdropFilter: 'blur(12px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 100000,
                flexDirection: 'column',
                color: '#ffffff'
              }}>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  padding: '2.5rem 3rem',
                  borderRadius: '24px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  textAlign: 'center',
                  maxWidth: '480px',
                  width: '90%',
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '1.25rem'
                }}>
                  {/* Rotating spinner */}
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    border: '5px solid rgba(255, 255, 255, 0.1)',
                    borderTop: '5px solid #ffffff',
                    animation: 'spin 1s linear infinite'
                  }} />
                  
                  <h3 style={{ margin: 0, fontSize: '1.45rem', fontWeight: '800', letterSpacing: '-0.02em', textShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                    Generating Learning Path...
                  </h3>
                  
                  {/* Phase Loader text */}
                  <div style={{
                    fontSize: '0.85rem',
                    color: 'rgba(255, 255, 255, 0.9)',
                    background: 'rgba(255, 255, 255, 0.15)',
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontWeight: '600',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                  }}>
                    🔄 {mindmapLoadingPhase || 'Analyzing learning profile...'}
                  </div>

                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.65)', lineHeight: '1.5' }}>
                    Tip: The AI Mentor is creating a highly structured daily calendar by resolving prerequisite topics. This takes around 15-20 seconds.
                  </p>
                </div>
              </div>
            )}
            <div 
            className="visual-roadmap-layout" 
            style={{ 
              display: 'grid', 
              gridTemplateColumns: '70px 1fr 380px', 
              gap: '1.5rem', 
              height: 'calc(100vh - 220px)', 
              minHeight: '580px' 
            }}
          >
            
            {/* Left Vertical Dock Sidebar (Static & Branded) */}
            <div style={{
              background: '#2a2460', // Branded Deep Purple color
              borderRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '1.25rem 0.5rem',
              boxShadow: '0 4px 24px rgba(87, 77, 179, 0.18)',
              height: '100%',
              border: '1px solid rgba(156, 147, 254, 0.18)',
              position: 'relative',
              zIndex: 50
            }}>
              {/* Top: 5 Navigation Tabs (including Onboarding) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', alignItems: 'center' }}>
                {[
                  { id: 'onboarding', title: 'AI Mentor Onboarding', icon: IoSparklesOutline },
                  { id: 'overview', title: 'Roadmap Overview', icon: IoBookOutline },
                  { id: 'timeline', title: 'Timeline View', icon: IoGitNetworkOutline },
                  { id: 'daily', title: 'Daily Scheduler', icon: IoCalendarOutline },
                  { id: 'progress', title: 'Progress Tracker', icon: IoTrendingUpOutline },
                  { id: 'history', title: 'Saved Paths & History', icon: IoFolderOpenOutline }
                ].map(tab => {
                  const Icon = tab.icon;
                  const active = roadmapView === tab.id;
                  return (
                    <div 
                      key={tab.id}
                      style={{ position: 'relative' }}
                      onMouseEnter={() => setHoveredBtn(tab.id)}
                      onMouseLeave={() => setHoveredBtn(null)}
                    >
                      <button
                        onClick={() => setRoadmapView(tab.id)}
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          border: 'none',
                          background: active ? '#574db3' : 'transparent',
                          color: active ? '#ffffff' : (!activeRoadmap && tab.id !== 'onboarding') ? 'rgba(255,255,255,0.2)' : '#9c93fe',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          fontSize: '1.25rem'
                        }}
                      >
                        <Icon />
                      </button>

                      {/* Custom Floating Hover Tooltip */}
                      {hoveredBtn === tab.id && (
                        <div style={{
                          position: 'absolute',
                          left: '56px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: '#1e293b',
                          color: '#ffffff',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          whiteSpace: 'nowrap',
                          pointerEvents: 'none',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                          zIndex: 1000,
                          display: 'flex',
                          alignItems: 'center'
                        }}>
                          {tab.title}
                          <div style={{
                            position: 'absolute',
                            left: '-4px',
                            top: '50%',
                            transform: 'translateY(-50%) rotate(45deg)',
                            width: '8px',
                            height: '8px',
                            background: '#1e293b'
                          }} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom: Actions (New Roadmap & Exports) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.25rem' }}>
                {/* Export PDF */}
                <div 
                  style={{ position: 'relative' }}
                  onMouseEnter={() => setHoveredBtn('export_pdf')}
                  onMouseLeave={() => setHoveredBtn(null)}
                >
                  <button
                    onClick={exportRoadmapAsPdf}
                    disabled={!activeRoadmap}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'rgba(255,255,255,0.06)',
                      color: activeRoadmap ? '#e2e8f0' : 'rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeRoadmap ? 'pointer' : 'not-allowed',
                      transition: 'all 0.2s',
                      fontSize: '1.1rem'
                    }}
                  >
                    <IoDocumentTextOutline />
                  </button>

                  {hoveredBtn === 'export_pdf' && (
                    <div style={{
                      position: 'absolute',
                      left: '50px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: '#1e293b',
                      color: '#ffffff',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      zIndex: 1000
                    }}>
                      Export PDF
                      <div style={{
                        position: 'absolute',
                        left: '-4px',
                        top: '50%',
                        transform: 'translateY(-50%) rotate(45deg)',
                        width: '8px',
                        height: '8px',
                        background: '#1e293b'
                      }} />
                    </div>
                  )}
                </div>
                
                {/* Export TXT */}
                <div 
                  style={{ position: 'relative' }}
                  onMouseEnter={() => setHoveredBtn('export_txt')}
                  onMouseLeave={() => setHoveredBtn(null)}
                >
                  <button
                    onClick={exportRoadmapAsText}
                    disabled={!activeRoadmap}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'rgba(255,255,255,0.06)',
                      color: activeRoadmap ? '#e2e8f0' : 'rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeRoadmap ? 'pointer' : 'not-allowed',
                      transition: 'all 0.2s',
                      fontSize: '1.1rem'
                    }}
                  >
                    <IoDownloadOutline />
                  </button>

                  {hoveredBtn === 'export_txt' && (
                    <div style={{
                      position: 'absolute',
                      left: '50px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: '#1e293b',
                      color: '#ffffff',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      zIndex: 1000
                    }}>
                      Export TXT
                      <div style={{
                        position: 'absolute',
                        left: '-4px',
                        top: '50%',
                        transform: 'translateY(-50%) rotate(45deg)',
                        width: '8px',
                        height: '8px',
                        background: '#1e293b'
                      }} />
                    </div>
                  )}
                </div>

                {/* Start New Roadmap */}
                <div 
                  style={{ position: 'relative' }}
                  onMouseEnter={() => setHoveredBtn('new_roadmap')}
                  onMouseLeave={() => setHoveredBtn(null)}
                >
                  <button
                    onClick={() => setShowNewRoadmapModal(true)}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#0e7490',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      fontSize: '1.1rem'
                    }}
                  >
                    <IoAddOutline />
                  </button>

                  {hoveredBtn === 'new_roadmap' && (
                    <div style={{
                      position: 'absolute',
                      left: '50px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: '#1e293b',
                      color: '#ffffff',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      zIndex: 1000
                    }}>
                      New Roadmap
                      <div style={{
                        position: 'absolute',
                        left: '-4px',
                        top: '50%',
                        transform: 'translateY(-50%) rotate(45deg)',
                        width: '8px',
                        height: '8px',
                        background: '#1e293b'
                      }} />
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {/* Left Main Workspace Panel */}
            <div className="roadmap-main-workspace" style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              
              {roadmapView === 'onboarding' ? (
                /* ONBOARDING INTERACTIVE CONVERSATION AREA */
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#f8fafc', overflow: 'hidden' }}>
                  {/* Onboarding Header */}
                  <div style={{ padding: '1.25rem', borderBottom: '1px solid #e2e8f0', background: '#ffffff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ background: '#f0effb', padding: '8px', borderRadius: '10px', color: '#574db3' }}>
                      <IoCalendarOutline size={20} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#1e293b' }}>Personal AI Learning Mentor</h3>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b' }}>Configure your learning constraints to generate a realistic schedule</p>
                    </div>
                  </div>

                  {/* Onboarding Conversation Bubbles */}
                  <div style={{ flex: 1, minHeight: 0, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                      <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5', boxShadow: '0 2px 8px rgba(0,0,0,0.01)' }}>
                        👋 Hello! I am your AI Learning Mentor. I will design a completely personalized study roadmap that fits your real schedule.<br/><strong style={{color: '#574db3'}}>What topic or skill do you want to learn today?</strong> (e.g. MERN Stack, Python, Machine Learning, UI/UX Design)
                      </div>
                    </div>

                    {roadmapProfile.goal && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', alignSelf: 'flex-end', flexDirection: 'row-reverse' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#cbd5e1', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>ME</div>
                        <div style={{ background: '#f0effb', padding: '0.85rem 1rem', borderRadius: '16px 0px 16px 16px', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          I want to learn: <strong>{roadmapProfile.goal}</strong>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 1 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          Awesome! To map out the right steps for <strong>{roadmapProfile.goal}</strong>, what is your current level in this topic? Do you have any related prior knowledge?
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 2 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', alignSelf: 'flex-end', flexDirection: 'row-reverse' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#cbd5e1', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>ME</div>
                        <div style={{ background: '#f0effb', padding: '0.85rem 1rem', borderRadius: '16px 0px 16px 16px', fontSize: '0.85rem', color: '#1e293b' }}>
                          Level: <strong>{roadmapProfile.currentLevel}</strong> {roadmapProfile.existingKnowledge.length > 0 ? `(Prior knowledge: ${roadmapProfile.existingKnowledge.join(', ')})` : ''}
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 2 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          Got it. How many hours can you realistically dedicate to studying this topic each day?
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 3 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', alignSelf: 'flex-end', flexDirection: 'row-reverse' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#cbd5e1', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>ME</div>
                        <div style={{ background: '#f0effb', padding: '0.85rem 1rem', borderRadius: '16px 0px 16px 16px', fontSize: '0.85rem', color: '#1e293b' }}>
                          Study capacity: <strong>{roadmapProfile.hoursPerDay} hours per day</strong>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 3 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          Understood. How many total days do you have to complete this roadmap? (e.g. 30 days, 60 days, or 90 days)
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 4 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', alignSelf: 'flex-end', flexDirection: 'row-reverse' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#cbd5e1', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>ME</div>
                        <div style={{ background: '#f0effb', padding: '0.85rem 1rem', borderRadius: '16px 0px 16px 16px', fontSize: '0.85rem', color: '#1e293b' }}>
                          Timeline constraint: <strong>{roadmapProfile.availableDays} Days</strong>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 4 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          Perfect. Do you have any learning preferences or schedule commitments (like college exams, working job, or keeping weekends off as rest days)?
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 5 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%', alignSelf: 'flex-end', flexDirection: 'row-reverse' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#cbd5e1', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>ME</div>
                        <div style={{ background: '#f0effb', padding: '0.85rem 1rem', borderRadius: '16px 0px 16px 16px', fontSize: '0.85rem', color: '#1e293b' }}>
                          Preferences: <strong>{roadmapProfile.preferredStudyStyle.join(', ')}</strong> | Commitments: <strong>{roadmapProfile.constraints.length > 0 ? roadmapProfile.constraints.join(', ') : 'None'}</strong>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep >= 5 && (
                      <div style={{ display: 'flex', gap: '10px', maxWidth: '80%' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem' }}>AI</div>
                        <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0px 16px 16px 16px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#1e293b', lineHeight: '1.5' }}>
                          Excellent! That gives us a budget of roughly <strong style={{color: '#10b981'}}>{roadmapProfile.availableDays * roadmapProfile.hoursPerDay} study hours</strong>. I am ready to build your highly realistic learning schedule.<br/>Click below to generate!
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Onboarding Interactive Options Board */}
                  <div style={{ background: '#ffffff', padding: '1.25rem', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    
                    {roadmapOnboardingStep === 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="text"
                            placeholder="Enter goal, e.g. React foundations, Machine Learning..."
                            className="tools-input"
                            style={{ flex: 1, margin: 0, padding: '0.6rem 0.8rem', background: '#fff' }}
                            value={roadmapProfile.goal}
                            onChange={(e) => setRoadmapProfile(prev => ({ ...prev, goal: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && roadmapProfile.goal.trim()) {
                                setRoadmapOnboardingStep(1);
                              }
                            }}
                          />
                          <button
                            className="btn-primary"
                            disabled={!roadmapProfile.goal.trim()}
                            onClick={() => {
                              const goalLower = roadmapProfile.goal.toLowerCase();
                              if (goalLower === 'coding' || goalLower === 'programming') {
                                setIsVagueGoal(true);
                              } else if (goalLower === 'ai' || goalLower === 'artificial intelligence') {
                                setIsConfusedGoal(true);
                              } else {
                                setRoadmapOnboardingStep(1);
                              }
                            }}
                          >
                            Continue
                          </button>
                        </div>
                        {isVagueGoal && (
                          <div style={{ background: '#fef3c7', padding: '8px 12px', borderRadius: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#92400e' }}>What specific coding target?</span>
                            {['Build Websites', 'Build Mobile Apps', 'Data Science', 'Get a Placement Job'].map(opt => (
                              <button key={opt} className="btn-secondary btn-small" onClick={() => {
                                setRoadmapProfile(prev => ({ ...prev, goal: `${prev.goal} (${opt})` }));
                                setIsVagueGoal(false);
                                setRoadmapOnboardingStep(1);
                              }}>{opt}</button>
                            ))}
                          </div>
                        )}
                        {isConfusedGoal && (
                          <div style={{ background: '#fef3c7', padding: '8px 12px', borderRadius: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#92400e' }}>AI is broad! Choose focus:</span>
                            {['Machine Learning', 'Generative AI (LLMs)', 'Deep Learning', 'Computer Vision'].map(opt => (
                              <button key={opt} className="btn-secondary btn-small" onClick={() => {
                                setRoadmapProfile(prev => ({ ...prev, goal: opt }));
                                setIsConfusedGoal(false);
                                setRoadmapOnboardingStep(1);
                              }}>{opt}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {roadmapOnboardingStep === 1 && (
                      <div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '0.50rem' }}>
                          {['Complete Beginner', 'Beginner', 'Intermediate', 'Advanced'].map(lvl => (
                            <button
                              key={lvl}
                              className={`btn-secondary btn-small ${roadmapProfile.currentLevel === lvl.toLowerCase() ? 'active' : ''}`}
                              style={{ background: roadmapProfile.currentLevel === lvl.toLowerCase() ? '#cbd5e1' : '' }}
                              onClick={() => setRoadmapProfile(prev => ({ ...prev, currentLevel: lvl.toLowerCase() }))}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="text"
                            placeholder="Prior knowledge (e.g. basic HTML, Python, algebra)..."
                            className="tools-input"
                            style={{ flex: 1, margin: 0, padding: '0.4rem 0.6rem', background: '#fff' }}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRoadmapProfile(prev => ({ ...prev, existingKnowledge: val ? val.split(',').map(s => s.trim()) : [] }));
                            }}
                          />
                          <button className="btn-primary btn-small" onClick={() => setRoadmapOnboardingStep(2)}>Next Step</button>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep === 2 && (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {[0.5, 1, 1.5, 2, 3].map(hrs => (
                          <button
                            key={hrs}
                            className="btn-secondary btn-small"
                            onClick={() => {
                              setRoadmapProfile(prev => ({ ...prev, hoursPerDay: hrs }));
                              setRoadmapOnboardingStep(3);
                            }}
                          >
                            {hrs === 0.5 ? '30 Minutes' : `${hrs} Hour${hrs > 1 ? 's' : ''}`}
                          </button>
                        ))}
                      </div>
                    )}

                    {roadmapOnboardingStep === 3 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.50rem' }}>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {[7, 30, 45, 60, 90].map(days => (
                            <button
                              key={days}
                              className="btn-secondary btn-small"
                              onClick={() => {
                                setRoadmapProfile(prev => ({ ...prev, availableDays: days }));
                                setRoadmapOnboardingStep(4);
                              }}
                            >
                              {days} Days
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="number"
                            placeholder="Enter custom days..."
                            className="tools-input"
                            style={{ flex: 1, margin: 0, padding: '0.4rem 0.6rem', background: '#fff' }}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              if (val > 0) setRoadmapProfile(prev => ({ ...prev, availableDays: val }));
                            }}
                          />
                          <button className="btn-primary btn-small" onClick={() => setRoadmapOnboardingStep(4)}>Next</button>
                        </div>
                      </div>
                    )}

                    {roadmapOnboardingStep === 4 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.50rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748b' }}>Select preferred study formats:</div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {['projects', 'practice', 'videos', 'theory'].map(styleOpt => {
                            const active = roadmapProfile.preferredStudyStyle.includes(styleOpt);
                            return (
                              <button
                                key={styleOpt}
                                className={`btn-secondary btn-small`}
                                style={{ background: active ? '#cbd5e1' : '' }}
                                onClick={() => {
                                  const list = active 
                                    ? roadmapProfile.preferredStudyStyle.filter(s => s !== styleOpt)
                                    : [...roadmapProfile.preferredStudyStyle, styleOpt];
                                  setRoadmapProfile(prev => ({ ...prev, preferredStudyStyle: list }));
                                }}
                              >
                                {styleOpt.toUpperCase()}
                              </button>
                            );
                          })}
                        </div>
                        <button className="btn-primary btn-small" onClick={() => setRoadmapOnboardingStep(5)} style={{ alignSelf: 'flex-end' }}>Next</button>
                      </div>
                    )}

                    {roadmapOnboardingStep === 5 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.50rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748b' }}>Select time commitments:</div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {['College commitments', 'Job commitments', 'Keep weekends off'].map(constraintOpt => {
                            const active = roadmapProfile.constraints.includes(constraintOpt);
                            return (
                              <button
                                key={constraintOpt}
                                className={`btn-secondary btn-small`}
                                style={{ background: active ? '#cbd5e1' : '' }}
                                onClick={() => {
                                  const list = active 
                                    ? roadmapProfile.constraints.filter(s => s !== constraintOpt)
                                    : [...roadmapProfile.constraints, constraintOpt];
                                  
                                  // Adjust daily schedule mapping if keeping weekends off
                                  const nextSchedule = { ...roadmapProfile.schedule };
                                  if (constraintOpt === 'Keep weekends off') {
                                    if (!active) {
                                      nextSchedule.Saturday = 0;
                                      nextSchedule.Sunday = 0;
                                    } else {
                                      nextSchedule.Saturday = roadmapProfile.hoursPerDay;
                                      nextSchedule.Sunday = roadmapProfile.hoursPerDay;
                                    }
                                  }
                                  setRoadmapProfile(prev => ({ ...prev, constraints: list, schedule: nextSchedule }));
                                }}
                              >
                                {constraintOpt}
                              </button>
                            );
                          })}
                        </div>
                        <button className="btn-primary btn-small" onClick={() => setRoadmapOnboardingStep(6)} style={{ alignSelf: 'flex-end' }}>Finalize</button>
                      </div>
                    )}

                    {roadmapOnboardingStep === 6 && (
                      <button
                        className="btn-primary"
                        onClick={generateRoadmap}
                        style={{ padding: '0.75rem', width: '100%', fontSize: '0.9rem', fontWeight: 'bold' }}
                      >
                        ✨ Generate My Learning Roadmap
                      </button>
                    )}
                  </div>
                </div>
              ) : !activeRoadmap ? (
                /* GORGEOUS PLACEHOLDER FOR PENDING ROADMAP */
                <div style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#ffffff',
                  borderRadius: '16px',
                  padding: '2.5rem',
                  textAlign: 'center',
                  color: '#475569',
                  height: '100%'
                }}>
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: '#e0e7ff',
                    color: '#4f46e5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1rem',
                    fontSize: '2rem'
                  }}>
                    <IoCalendarOutline />
                  </div>
                  <h3 style={{ margin: '0 0 0.5rem 0', color: '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>Learning Roadmap Pending</h3>
                  <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', maxWidth: '320px', lineHeight: '1.5' }}>
                    You haven't generated your personalized learning schedule yet. Answer the questions to build it!
                  </p>
                  <button
                    className="btn-primary"
                    onClick={() => setRoadmapView('onboarding')}
                    style={{ background: '#574db3', borderColor: '#574db3' }}
                  >
                    Start Onboarding Wizard
                  </button>
                </div>
              ) : (
                /* DETAILED STUDY PLANNER DASHBOARD */
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  {/* Dashboard Header Banner */}
                  <div style={{ padding: '1.25rem', borderBottom: '1px solid #cbd5e1', background: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1, marginRight: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: '#1e293b' }}>{activeRoadmap.title}</h2>
                        <span style={{ fontSize: '0.7rem', fontWeight: 'bold', background: activeRoadmap.feasibilityScore.includes('🟢') ? '#d1fae5' : activeRoadmap.feasibilityScore.includes('🟡') ? '#fef3c7' : '#fee2e2', color: activeRoadmap.feasibilityScore.includes('🟢') ? '#065f46' : activeRoadmap.feasibilityScore.includes('🟡') ? '#92400e' : '#991b1b', padding: '3px 8px', borderRadius: '20px' }}>
                          {activeRoadmap.feasibilityScore}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                        Goal: <strong>{activeRoadmap.goal}</strong> • {activeRoadmap.profile?.availableDays} Days • {activeRoadmap.totalHours} Hours • {activeRoadmap.difficulty}
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                      {/* Finalize Lock / Re-design Trigger */}
                      {activeRoadmap.isFinalized ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#d1fae5', padding: '4px 10px', borderRadius: '6px', color: '#065f46', fontSize: '0.75rem', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                          <span>🔒 Finalized Plan</span>
                          <button 
                            onClick={() => setShowRedesignModal(true)} 
                            style={{ border: 'none', background: 'none', padding: 0, textDecoration: 'underline', color: '#047857', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.7rem' }}
                          >
                            Re-design
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowFinalizeModal(true)}
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                            background: '#574db3',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            boxShadow: '0 2px 8px rgba(87, 77, 179, 0.25)'
                          }}
                        >
                          🔒 Finalize Roadmap
                        </button>
                      )}



                      {/* Version history loader */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748b' }}>Version:</span>
                        <select
                          style={{ fontSize: '0.75rem', padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: '#1e293b', background: '#fff' }}
                          value={activeRoadmap.currentVersion}
                          onChange={(e) => restoreRoadmapVersion(e.target.value)}
                        >
                          {roadmapVersions.map(v => (
                            <option key={v.version} value={v.version}>v{v.version}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Tab Contents Frame */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', background: '#f8fafc' }}>
                    
                    {/* VIEW: OVERVIEW */}
                    {roadmapView === 'overview' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {activeRoadmap.phases.map((phase, pIdx) => (
                          <div key={phase.id || pIdx} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.01)' }}>
                            <div style={{ borderBottom: '2px solid #e0e7ff', paddingBottom: '0.5rem', marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#4f46e5', fontWeight: '800' }}>Phase {pIdx + 1}: {phase.title}</h4>
                              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>{phase.durationDays} Days • {phase.estimatedHours} Hours</span>
                            </div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {phase.milestones.map((m, mIdx) => (
                                <div key={m.id || mIdx} style={{ paddingLeft: '1rem', borderLeft: '3px solid #6366f1' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                    <h5 style={{ margin: 0, fontSize: '0.8rem', fontWeight: '700', color: '#1e293b' }}>Milestone: {m.title}</h5>
                                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>⏱ {m.estimatedHours} Hours</span>
                                  </div>
                                  <p style={{ margin: '0 0 6px 0', fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>Outcome: {m.outcome}</p>
                                  
                                  {/* Topics checklist */}
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                                    {m.topics.map((t, idx) => (
                                      <span key={idx} style={{ fontSize: '0.65rem', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>{t}</span>
                                    ))}
                                  </div>

                                  {/* Tasks checklist */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    {m.tasks.map((task, idx) => (
                                      <div key={idx} style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '0.75rem', color: '#475569' }}>
                                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#818cf8' }} />
                                        <span>{task}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* VIEW: TIMELINE */}
                    {roadmapView === 'timeline' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {activeRoadmap.phases.map((phase, pIdx) => (
                          <div key={phase.id || pIdx} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '1.25rem' }}>
                            <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#1e293b', fontWeight: '800' }}>Phases & Milestones Sequence</h4>
                            <div style={{ position: 'relative', paddingLeft: '1.5rem', borderLeft: '2px dashed #cbd5e1' }}>
                              {phase.milestones.map((m, mIdx) => (
                                <div key={m.id || mIdx} style={{ position: 'relative', marginBottom: '1.25rem' }}>
                                  {/* timeline marker dot */}
                                  <div style={{ position: 'absolute', left: '-30px', top: '2px', width: '12px', height: '12px', borderRadius: '50%', background: '#4f46e5', border: '3px solid #ffffff', boxShadow: '0 0 0 2px #e0e7ff' }} />
                                  <div style={{ fontSize: '0.75rem', color: '#4f46e5', fontWeight: '800', textTransform: 'uppercase', marginBottom: '2px' }}>Milestone {mIdx + 1}</div>
                                  <h5 style={{ margin: '0 0 4px 0', fontSize: '0.85rem', fontWeight: '700', color: '#1e293b' }}>{m.title}</h5>
                                  <p style={{ margin: '0 0 8px 0', fontSize: '0.75rem', color: '#64748b' }}>⏱ {m.estimatedHours} Hours Required • {m.outcome}</p>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {m.topics.map((t, idx) => (
                                      <span key={idx} style={{ fontSize: '0.65rem', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px' }}>{t}</span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* VIEW: DAILY */}
                    {roadmapView === 'daily' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        
                        {/* Instruction Alert for Usability */}
                        <div style={{
                          background: '#f0effb',
                          border: '1px solid rgba(87, 77, 179, 0.15)',
                          borderRadius: '10px',
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontSize: '0.75rem',
                          color: '#574db3',
                          lineHeight: '1.4'
                        }}>
                          <span>💡</span>
                          <span><strong>Study Tracker:</strong> Select a day from the left sidebar to view its tasks. Track your progress by clicking <strong>Done</strong>, <strong>Partial</strong>, or <strong>Missed</strong> on each task card. Your metrics update automatically!</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '1.25rem' }}>
                          {/* Days list sidebar */}
                          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '420px', overflowY: 'auto' }}>
                            {activeRoadmap.dailySchedule.map(day => {
                              const getDayProgressSummary = (d) => {
                                if (d.isRestDay) return 'Rest';
                                const total = d.tasks.length;
                                const done = d.tasks.filter(t => t.progress === 'completed').length;
                                if (total === 0) return ' caught up';
                                if (done === total) return '✅';
                                return `${done}/${total}`;
                              };
                              const isSel = selectedDailyDayIndex === day.dayIndex;
                              return (
                                <button
                                  key={day.dayIndex}
                                  onClick={() => setSelectedDailyDayIndex(day.dayIndex)}
                                  style={{
                                    textAlign: 'left',
                                    padding: '8px 12px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontSize: '0.75rem',
                                    fontWeight: 'bold',
                                    background: isSel ? '#f0effb' : 'transparent',
                                    color: isSel ? '#574db3' : '#475569',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    borderLeft: isSel ? '3px solid #574db3' : '3px solid transparent',
                                    paddingLeft: isSel ? '9px' : '12px',
                                    transition: 'all 0.15s'
                                  }}
                                >
                                  <span>Day {day.dayIndex}</span>
                                  <span style={{ fontSize: '0.65rem', fontWeight: 'bold', color: isSel ? '#574db3' : '#64748b' }}>
                                    {getDayProgressSummary(day)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                        {/* Day Schedule Panel details */}
                        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '1.25rem' }}>
                          {(() => {
                            const dayPlan = activeRoadmap.dailySchedule.find(day => day.dayIndex === selectedDailyDayIndex);
                            if (!dayPlan) return null;

                            return (
                              <div>
                                <div style={{ borderBottom: '1px solid #cbd5e1', paddingBottom: '0.75rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <div>
                                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#1e293b' }}>Day {dayPlan.dayIndex}: Tasks & Targets</h4>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Date: {dayPlan.date} ({dayPlan.dayOfWeek})</span>
                                  </div>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 'bold', background: dayPlan.isRestDay ? '#f1f5f9' : '#f0effb', color: dayPlan.isRestDay ? '#475569' : '#574db3', padding: '4px 10px', borderRadius: '20px' }}>
                                    {dayPlan.isRestDay ? 'Buffer / Rest Day' : `Study: ${dayPlan.hoursLimit} Hours`}
                                  </span>
                                </div>

                                {dayPlan.isRestDay ? (
                                  <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#64748b' }}>
                                    <IoCalendarOutline size={36} style={{ marginBottom: '8px', color: '#94a3b8' }} />
                                    <p style={{ fontSize: '0.8rem', margin: 0 }}>This is scheduled as a weekly rest/buffer day. Great time to catch up on missed sessions or revise.</p>
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                    {dayPlan.tasks.length === 0 ? (
                                      <p style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic' }}>No tasks remaining for today. You are fully caught up!</p>
                                    ) : (
                                      dayPlan.tasks.map(task => (
                                        <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                          <div>
                                            <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', fontSize: '0.6rem', marginBottom: '2px' }}>{task.milestoneTitle}</div>
                                            <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#1e293b' }}>{task.label}</div>
                                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>⏱ Budget: {task.scheduledHours} Hours</div>
                                          </div>

                                          {/* Task progress selectors */}
                                          <div style={{ display: 'flex', gap: '4px' }}>
                                            {[
                                              { id: 'completed', label: 'Done', color: '#10b981', bg: '#d1fae5' },
                                              { id: 'partially', label: 'Partial', color: '#d97706', bg: '#fef3c7' },
                                              { id: 'missed', label: 'Missed', color: '#ef4444', bg: '#fee2e2' },
                                              { id: 'pending', label: 'Reset', color: '#64748b', bg: '#f1f5f9' }
                                            ].map(opt => (
                                              <button
                                                key={opt.id}
                                                onClick={() => updateTaskProgress(task.id, opt.id)}
                                                style={{
                                                  border: 'none',
                                                  cursor: 'pointer',
                                                  fontSize: '0.65rem',
                                                  fontWeight: 'bold',
                                                  padding: '4px 8px',
                                                  borderRadius: '6px',
                                                  background: task.progress === opt.id ? opt.color : opt.bg,
                                                  color: task.progress === opt.id ? '#ffffff' : opt.color,
                                                  transition: 'all 0.2s'
                                                }}
                                              >
                                                {opt.label}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  )}

                    {/* VIEW: PROGRESS */}
                    {roadmapView === 'progress' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        {!activeRoadmap.isFinalized ? (
                          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '3.5rem 2rem', textAlign: 'center', gridColumn: 'span 2', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🔒</span>
                            <h4 style={{ margin: '0 0 0.5rem 0', color: '#1e293b', fontWeight: '800', fontSize: '1.2rem' }}>Progress Tracker Locked</h4>
                            <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', maxWidth: '440px', lineHeight: '1.6' }}>
                              Completion metrics are only available for finalized study plans. Please finalize this roadmap using the button in the header to start logging your progress!
                            </p>
                            <button 
                              onClick={() => setShowFinalizeModal(true)}
                              className="btn-primary"
                              style={{ background: '#574db3', borderColor: '#574db3', padding: '0.6rem 1.5rem', fontWeight: 'bold', borderRadius: '10px' }}
                            >
                              🔒 Finalize Roadmap
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Progress circle */}
                            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                              <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#1e293b', fontWeight: '800' }}>Overall Learning Progress</h4>
                              {(() => {
                                let totalTasks = 0;
                                let completedTasks = 0;
                                activeRoadmap.dailySchedule.forEach(day => {
                                  day.tasks.forEach(task => {
                                    totalTasks++;
                                    if (task.progress === 'completed') completedTasks++;
                                  });
                                });
                                const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
                                
                                return (
                                  <div style={{ textAlign: 'center' }}>
                                    <div style={{ position: 'relative', width: '120px', height: '120px', borderRadius: '50%', background: `conic-gradient(#574db3 ${pct}%, #e2e8f0 ${pct}%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                                      <div style={{ width: '96px', height: '96px', borderRadius: '50%', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                                        <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#1e293b' }}>{pct}%</span>
                                        <span style={{ fontSize: '0.6rem', color: '#64748b', textTransform: 'uppercase' }}>Done</span>
                                      </div>
                                    </div>
                                    <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}><strong>{completedTasks}</strong> of <strong>{totalTasks}</strong> roadmap tasks completed</p>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Progress breakdown */}
                            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', padding: '1.5rem' }}>
                              <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#1e293b', fontWeight: '800' }}>Syllabus Coverage Metrics</h4>
                              {(() => {
                                let completed = 0;
                                let partial = 0;
                                let missed = 0;
                                let pending = 0;
                                activeRoadmap.dailySchedule.forEach(day => {
                                  day.tasks.forEach(t => {
                                    if (t.progress === 'completed') completed++;
                                    else if (t.progress === 'partially') partial++;
                                    else if (t.progress === 'missed') missed++;
                                    else pending++;
                                  });
                                });

                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                    {[
                                      { label: 'Completed Tasks', count: completed, color: '#10b981' },
                                      { label: 'Partially Completed', count: partial, color: '#d97706' },
                                      { label: 'Missed / Postponed', count: missed, color: '#ef4444' },
                                      { label: 'Remaining Tasks', count: pending, color: '#64748b' }
                                    ].map((item, idx) => (
                                      <div key={idx}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', fontWeight: '600', marginBottom: '4px' }}>
                                          <span>{item.label}</span>
                                          <span>{item.count}</span>
                                        </div>
                                        <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                                          <div style={{ height: '100%', background: item.color, width: `${(item.count / Math.max(1, (completed + partial + missed + pending))) * 100}%` }} />
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* VIEW: HISTORY */}
                    {roadmapView === 'history' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '100%', overflowY: 'auto', paddingRight: '4px' }}>
                        {/* Header */}
                        <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            🗺️ Road Map Overview
                          </h3>
                          <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                            Start a new chat to build a new path, or open a previous mentoring session below.
                          </p>
                        </div>

                        {/* Unified List of Cards */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                          
                          {/* ➕ NEW CHAT CARD */}
                          <div 
                            onClick={() => {
                              setShowNewRoadmapModal(true);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '1rem',
                              padding: '1.25rem',
                              borderRadius: '12px',
                              border: '2px dashed #574db3',
                              background: 'rgba(87, 77, 179, 0.02)',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              boxShadow: '0 4px 12px rgba(87, 77, 179, 0.03)'
                            }}
                            className="history-new-chat-card"
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(87, 77, 179, 0.06)';
                              e.currentTarget.style.borderColor = '#574db3';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(87, 77, 179, 0.02)';
                              e.currentTarget.style.borderColor = '#574db3';
                            }}
                          >
                            <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#574db3', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', flexShrink: 0 }}>
                              💬
                            </div>
                            <div style={{ flex: 1 }}>
                              <h5 style={{ margin: '0 0 2px 0', fontSize: '0.85rem', fontWeight: '800', color: '#574db3' }}>Start New Chat / Roadmap</h5>
                              <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b' }}>
                                Answer the mentor's onboarding questions to build a brand new learning path.
                              </p>
                            </div>
                          </div>

                          {/* 📚 OLD CHATS / HISTORY SESSIONS LIST */}
                          {allRoadmaps.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b', fontSize: '0.8rem', fontStyle: 'italic', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                              No previous learning paths or chat sessions found. Start a new chat above to begin!
                            </div>
                          ) : (
                            allRoadmaps.map(r => {
                              const isActive = activeRoadmap && activeRoadmap.id === r.id;
                              
                              // Calculate task stats if finalized
                              let totalT = 0;
                              let completedT = 0;
                              if (!r.isDraft && r.dailySchedule && Array.isArray(r.dailySchedule)) {
                                r.dailySchedule.forEach(day => {
                                  if (day.tasks && Array.isArray(day.tasks)) {
                                    day.tasks.forEach(t => {
                                      totalT++;
                                      if (t.progress === 'completed') completedT++;
                                    });
                                  }
                                });
                              }
                              const pct = totalT > 0 ? Math.round((completedT / totalT) * 100) : 0;

                              return (
                                <div 
                                  key={r.id} 
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '1rem 1.25rem',
                                    borderRadius: '12px',
                                    border: isActive ? '2px solid #574db3' : '1px solid #cbd5e1',
                                    background: isActive ? '#f0effb' : '#ffffff',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                                    transition: 'all 0.2s',
                                    cursor: 'pointer'
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isActive) e.currentTarget.style.borderColor = '#574db3';
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isActive) e.currentTarget.style.borderColor = '#cbd5e1';
                                  }}
                                  onClick={() => {
                                    if (r.isDraft) {
                                      // Resume onboarding session
                                      setActiveRoadmap(null);
                                      setRoadmapProfile(r.profile);
                                      setRoadmapChatHistory(r.roadmapChatHistory || []);
                                      setRoadmapOnboardingStep(r.roadmapOnboardingStep || 0);
                                      setRoadmapView('onboarding');
                                      showToast('Resumed your onboarding session! 📝', 'info');
                                    } else {
                                      // Load finalized roadmap
                                      activateRoadmap(r.id);
                                      setRoadmapView('overview');
                                    }
                                  }}
                                >
                                  <div style={{ flex: 1, marginRight: '1rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                      <h5 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#1e293b' }}>
                                        {r.isDraft ? (r.goal || 'Untitled Learning Session') : r.title}
                                      </h5>
                                      
                                      {/* Status tag */}
                                      {r.isDraft ? (
                                        <span style={{ fontSize: '0.6rem', background: '#fef3c7', color: '#d97706', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                          Draft (Step {r.roadmapOnboardingStep || 0}/6)
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: '0.6rem', background: '#d1fae5', color: '#065f46', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                          Locked {pct > 0 && `• ${pct}%`}
                                        </span>
                                      )}
                                    </div>

                                    <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b', lineHeight: '1.4' }}>
                                      {r.isDraft ? (
                                        `In-progress onboarding chat • Last active ${new Date(r.updatedAt).toLocaleDateString()}`
                                      ) : (
                                        `Goal: ${r.goal} • ${r.profile?.availableDays || 0} Days (${completedT}/${totalT} tasks completed)`
                                      )}
                                    </p>
                                  </div>

                                  {/* Action buttons (Delete and redesign options) */}
                                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                                    {/* Re-design action for finalized plans */}
                                    {!r.isDraft && r.isFinalized && (
                                      <button 
                                        onClick={() => {
                                          setActiveRoadmap(r);
                                          setShowRedesignModal(true);
                                        }}
                                        className="btn-secondary btn-small"
                                        style={{ fontSize: '0.7rem', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer', background: '#ffffff', border: '1px solid #cbd5e1' }}
                                      >
                                        🔄 Re-design
                                      </button>
                                    )}
                                    
                                    {/* Trash button to delete */}
                                    <button
                                      onClick={() => {
                                        if (window.confirm('Are you sure you want to delete this learning path history? This cannot be undone.')) {
                                          deleteRoadmap(r.id);
                                        }
                                      }}
                                      style={{
                                        border: 'none',
                                        background: 'none',
                                        padding: '6px',
                                        borderRadius: '6px',
                                        color: '#94a3b8',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.color = '#ef4444';
                                        e.currentTarget.style.background = '#fee2e2';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.color = '#94a3b8';
                                        e.currentTarget.style.background = 'none';
                                      }}
                                      title="Delete Session"
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}

                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="roadmap-chat-sidebar" style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <div style={{ padding: '1rem', borderBottom: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} />
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#1e293b' }}>AI Mentor: EducoAssist</h4>
                  <span style={{ fontSize: '0.65rem', color: '#64748b' }}>Active and ready for revisions</span>
                </div>
              </div>

              {/* Chat conversations history */}
              <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {roadmapChatHistory.map((msg, idx) => {
                  const isAssistant = msg.role === 'assistant';
                  return (
                    <div key={idx} style={{ display: 'flex', gap: '8px', flexDirection: isAssistant ? 'row' : 'row-reverse', maxWidth: '85%', alignSelf: isAssistant ? 'flex-start' : 'flex-end' }}>
                      {isAssistant && (
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#4f46e5', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.7rem', flexShrink: 0 }}>AI</div>
                      )}
                      <div style={{
                        background: isAssistant ? '#f1f5f9' : '#e0e7ff',
                        color: '#1e293b',
                        padding: '8px 12px',
                        borderRadius: isAssistant ? '0px 12px 12px 12px' : '12px 0px 12px 12px',
                        fontSize: '0.75rem',
                        lineHeight: '1.4',
                        whiteSpace: 'pre-wrap',
                        border: isAssistant ? '1px solid #e2e8f0' : 'none'
                      }}>
                        {msg.content}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Revision adjustments quick buttons panel */}
              {activeRoadmap && (
                <div style={{ padding: '0.75rem', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: '2px' }}>🔄 Quick Adjustments / AI Commands</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                    {[
                      { label: 'Make plan easier', cmd: 'Make this roadmap easier by reducing task difficulty.' },
                      { label: 'Reduce daily workload', cmd: 'Reduce my daily workload because I have other commitments.' },
                      { label: 'Add more projects', cmd: 'Modify this plan to include more hands-on practice projects.' },
                      { label: 'Increase pace', cmd: 'Make this roadmap faster, I want to learn quicker.' }
                    ].map((opt, idx) => (
                      <button
                        key={idx}
                        className="btn-secondary btn-small"
                        style={{ fontSize: '0.65rem', padding: '4px 6px', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        onClick={() => reviseRoadmap(opt.cmd)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  
                  {/* Manual feedback revision input */}
                  <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
                    <input
                      type="text"
                      placeholder="e.g. Add 2 rest days, Move react to next week..."
                      className="tools-input"
                      style={{ flex: 1, margin: 0, padding: '4px 8px', fontSize: '0.7rem', height: 'auto', background: '#fff' }}
                      value={roadmapRevisionFeedback}
                      onChange={(e) => setRoadmapRevisionFeedback(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          reviseRoadmap(roadmapRevisionFeedback);
                        }
                      }}
                    />
                    <button className="btn-primary btn-small" onClick={() => reviseRoadmap(roadmapRevisionFeedback)} disabled={!roadmapRevisionFeedback.trim()} style={{ fontSize: '0.7rem', padding: '4px 8px' }}>Apply</button>
                  </div>
                </div>
              )}

              {/* Chat Input row */}
              <div style={{ padding: '0.75rem', borderTop: '1px solid #cbd5e1', display: 'flex', gap: '6px', background: '#ffffff' }}>
                <input
                  type="text"
                  placeholder="Ask mentor: 'Can I skip this?', 'Explain async'..."
                  className="tools-input"
                  style={{ flex: 1, margin: 0, padding: '6px 10px', fontSize: '0.75rem', height: 'auto', background: '#fff' }}
                  value={roadmapChatInput}
                  onChange={(e) => setRoadmapChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      sendMentorChatMessage();
                    }
                  }}
                />
                <button
                  className="btn-primary"
                  style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                  onClick={sendMentorChatMessage}
                  disabled={!roadmapChatInput.trim()}
                >
                  Send
                </button>
              </div>

            </div>

          </div>
          
          {/* Custom In-App Modal confirmation to replace native window.confirm */}
          {showNewRoadmapModal && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(15, 23, 42, 0.4)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999
            }}>
              <div style={{
                background: '#ffffff',
                borderRadius: '20px',
                padding: '2rem',
                maxWidth: '440px',
                width: '90%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                border: '1px solid #cbd5e1',
                textAlign: 'center'
              }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.25rem',
                  fontSize: '1.75rem'
                }}>
                  ⚠️
                </div>
                <h3 style={{ margin: '0 0 0.5rem 0', color: '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>Start New Roadmap?</h3>
                <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5' }}>
                  Are you sure you want to start a new learning path? This will archive your current progress on this roadmap. You can restore it later from your roadmap history list.
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                  <button
                    onClick={() => setShowNewRoadmapModal(false)}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '0.6rem 1rem', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setShowNewRoadmapModal(false);
                      startNewRoadmap();
                    }}
                    className="btn-primary"
                    style={{ flex: 1, padding: '0.6rem 1rem', background: '#ef4444', borderColor: '#ef4444', color: '#ffffff', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold' }}
                  >
                    Yes, Start New
                  </button>
                </div>
              </div>
            </div>
          )}
          {/* Finalize Study Plan Confirmation Modal */}
          {showFinalizeModal && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(15, 23, 42, 0.4)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999
            }}>
              <div style={{
                background: '#ffffff',
                borderRadius: '20px',
                padding: '2rem',
                maxWidth: '440px',
                width: '90%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                border: '1px solid #cbd5e1',
                textAlign: 'center'
              }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(87, 77, 179, 0.1)',
                  color: '#574db3',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.25rem',
                  fontSize: '1.75rem'
                }}>
                  🔒
                </div>
                <h3 style={{ margin: '0 0 0.5rem 0', color: '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>Finalize Study Plan?</h3>
                <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5' }}>
                  Are you sure you want to finalize this study roadmap? This will lock your active learning calendar and begin tracking your daily completion metrics.
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                  <button
                    disabled={finalizeLoading}
                    onClick={() => setShowFinalizeModal(false)}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '0.6rem 1rem', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold' }}
                  >
                    Cancel
                  </button>
                  <button
                    disabled={finalizeLoading}
                    onClick={() => finalizeRoadmap(activeRoadmap.id)}
                    className="btn-primary"
                    style={{ flex: 1, padding: '0.6rem 1rem', background: '#574db3', borderColor: '#574db3', color: '#ffffff', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    {finalizeLoading ? 'Finalizing...' : 'Yes, Lock In'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Re-design Confirmation Modal */}
          {showRedesignModal && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(15, 23, 42, 0.4)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999
            }}>
              <div style={{
                background: '#ffffff',
                borderRadius: '20px',
                padding: '2rem',
                maxWidth: '440px',
                width: '90%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                border: '1px solid #cbd5e1',
                textAlign: 'center'
              }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(245, 158, 11, 0.1)',
                  color: '#f59e0b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.25rem',
                  fontSize: '1.75rem'
                }}>
                  🔄
                </div>
                <h3 style={{ margin: '0 0 0.5rem 0', color: '#1e293b', fontWeight: '800', fontSize: '1.25rem' }}>Re-design Learning Path?</h3>
                <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5' }}>
                  This will unlock your study roadmap, letting you revise targets and chat with your AI Learning Mentor again.
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                  <button
                    disabled={finalizeLoading}
                    onClick={() => setShowRedesignModal(false)}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '0.6rem 1rem', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold' }}
                  >
                    Cancel
                  </button>
                  <button
                    disabled={finalizeLoading}
                    onClick={() => redesignRoadmap(activeRoadmap.id)}
                    className="btn-primary"
                    style={{ flex: 1, padding: '0.6rem 1rem', background: '#f59e0b', borderColor: '#f59e0b', color: '#ffffff', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    {finalizeLoading ? 'Unlocking...' : 'Yes, Re-design'}
                  </button>
                </div>
              </div>
            </div>
          )}

          </>
        )}

      </div>
      {toast.visible && (
        <div className={`vl-toast ${toast.type}`}>
          <div className="vl-toast-icon">
            {toast.type === 'success' ? '✨' : toast.type === 'info' ? 'ℹ️' : '⚠️'}
          </div>
          <div className="vl-toast-message">{toast.message}</div>
          <button className="vl-toast-close" onClick={() => setToast(prev => ({ ...prev, visible: false }))}>×</button>
        </div>
      )}
    </div>
  );
}
