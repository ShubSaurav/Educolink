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
} from 'react-icons/io5';
import { jsPDF } from 'jspdf';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import { analyzeSyllabus, generateFlowchartAI } from '../services/api';
import {
  buildSyllabusVisualModel,
  downloadSvgAsset,
  generateSyllabusFlowchartSVG,
  generateSyllabusMindmapSVG,
} from '../utils/mindmapGenerator';
import { FLOWCHART_THEMES } from '../utils/flowchartThemes';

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
  { id: 'whiteboard', title: 'Air Whiteboard', detail: 'Use your laptop camera to draw in air and on the board.', icon: IoCameraOutline },
];

const AIR_DRAW_URL = 'https://air-draw-one.vercel.app/';

const whiteboardThemes = [
  '#6d62df',
  '#0e7490',
  '#b41340',
  '#17623f',
  '#e65100',
];

const mediaPipeScriptGroups = [
  [
    'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
    'https://unpkg.com/@mediapipe/camera_utils/camera_utils.js',
  ],
  [
    'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js',
    'https://unpkg.com/@mediapipe/hands/hands.js',
  ],
];

let mediaPipeLoaderPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }

      if (existing.dataset.error === 'true') {
        existing.remove();
      } else {
        const onLoad = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error(`Unable to load ${src}`));
        };
        const cleanup = () => {
          existing.removeEventListener('load', onLoad);
          existing.removeEventListener('error', onError);
        };

        existing.addEventListener('load', onLoad);
        existing.addEventListener('error', onError);
        return;
      }
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => {
      script.dataset.error = 'true';
      reject(new Error(`Unable to load ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function loadScriptWithFallback(urls = []) {
  let lastError = null;
  for (const src of urls) {
    try {
      await loadScript(src);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('Unable to load MediaPipe scripts.');
}

function loadMediaPipeLibraries() {
  if (!mediaPipeLoaderPromise) {
    mediaPipeLoaderPromise = mediaPipeScriptGroups.reduce(
      (chain, urls) => chain.then(() => loadScriptWithFallback(urls)),
      Promise.resolve(),
    ).catch((error) => {
      mediaPipeLoaderPromise = null;
      throw error;
    });
  }

  return mediaPipeLoaderPromise;
}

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

  const [whiteboardMode, setWhiteboardMode] = useState('draw');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('Camera is off. Use the camera mode for air writing.');
  const [penColor, setPenColor] = useState('#6d62df');
  const [penSize, setPenSize] = useState(5);
  const [whiteboardTool, setWhiteboardTool] = useState('pen');
  const [textToWrite, setTextToWrite] = useState('My note');
  const [textSize, setTextSize] = useState(28);
  const [airMirrorX, setAirMirrorX] = useState(true);
  const [cameraDevices, setCameraDevices] = useState([]);
  const [cameraDeviceId, setCameraDeviceId] = useState('');
  const [whiteboardMessage, setWhiteboardMessage] = useState('Use mouse to draw or switch to air mode and start the camera.');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraRef = useRef(null);
  const canvasAreaRef = useRef(null);
  const handsRef = useRef(null);
  const streamRef = useRef(null);
  const strokesRef = useRef([]);
  const textNotesRef = useRef([]);
  const currentStrokeRef = useRef(null);
  const airStrokeActiveRef = useRef(false);
  const activeLabRef = useRef(activeLab);
  const whiteboardModeRef = useRef(whiteboardMode);
  const cameraDeviceIdRef = useRef(cameraDeviceId);

  useEffect(() => {
    activeLabRef.current = activeLab;
  }, [activeLab]);

  const refreshVideoDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const rankedVideoInputs = rankVideoInputs(devices);
      const nonPhoneInputs = rankedVideoInputs.filter((device) => !isPhoneOrVirtualCamera(device.label));
      setCameraDevices(nonPhoneInputs);

      const preferred = pickPreferredCameraDevice(nonPhoneInputs);
      if (preferred?.deviceId && !cameraDeviceIdRef.current) {
        setCameraDeviceId(preferred.deviceId);
      }

      if (cameraDeviceIdRef.current && !nonPhoneInputs.some((device) => device.deviceId === cameraDeviceIdRef.current)) {
        setCameraDeviceId(preferred?.deviceId || '');
      }

      return nonPhoneInputs;
    } catch {
      // ignore device enumeration errors silently
      return [];
    }
  };

  useEffect(() => {
    whiteboardModeRef.current = whiteboardMode;
  }, [whiteboardMode]);

  useEffect(() => {
    cameraDeviceIdRef.current = cameraDeviceId;
  }, [cameraDeviceId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || activeLab !== 'whiteboard') return undefined;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      redrawCanvas();
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLab]);

  useEffect(() => {
    if (!syllabusAnswer.trim()) {
      setVisualMessage('Upload a syllabus PDF to generate premium mind maps, flowcharts, and concept boards.');
      return undefined;
    }

    setVisualMessage('Syllabus visuals are ready. Switch tabs to preview mind maps, flowcharts, and concept boards.');
    return undefined;
  }, [syllabusAnswer]);

  useEffect(() => {
    if (activeLab === 'whiteboard') {
      refreshVideoDevices();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLab]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const drawBaseCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const background = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    background.addColorStop(0, '#ffffff');
    background.addColorStop(1, '#f3f6ff');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(123, 112, 232, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(87, 77, 179, 0.05)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

    strokesRef.current.forEach((stroke) => {
      if (!stroke.points.length) return;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i += 1) {
        const point = stroke.points[i];
        ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    });

    textNotesRef.current.forEach((note) => {
      if (!note?.text) return;
      ctx.fillStyle = note.color;
      ctx.font = `${note.size}px 'Segoe UI', sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(note.text, note.x, note.y);
    });
  };

  const redrawCanvas = () => {
    drawBaseCanvas();
  };

  const startStroke = (point) => {
    const stroke = {
      points: [point],
      color: penColor,
      size: penSize,
      createdAt: Date.now(),
    };
    strokesRef.current.push(stroke);
    currentStrokeRef.current = stroke;
  };

  const addTextNote = (point) => {
    const cleanText = String(textToWrite || '').trim();
    if (!cleanText) {
      setWhiteboardMessage('Type text first, then click on canvas to place it.');
      return;
    }

    textNotesRef.current.push({
      text: cleanText,
      x: point.x,
      y: point.y,
      size: textSize,
      color: penColor,
      createdAt: Date.now(),
    });
    redrawCanvas();
    setWhiteboardMessage('Text placed on canvas. Click another spot to place again.');
  };

  const extendStroke = (point) => {
    const stroke = currentStrokeRef.current;
    if (!stroke) {
      startStroke(point);
      return;
    }

    const previous = stroke.points[stroke.points.length - 1];
    stroke.points.push(point);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  };

  const finishStroke = () => {
    currentStrokeRef.current = null;
  };

  const clearWhiteboard = () => {
    strokesRef.current = [];
    textNotesRef.current = [];
    currentStrokeRef.current = null;
    redrawCanvas();
    setWhiteboardMessage('Whiteboard cleared.');
    setTimeout(() => setWhiteboardMessage('Use mouse to draw or switch to air mode and start the camera.'), 1800);
  };

  const undoWhiteboard = () => {
    const lastStroke = strokesRef.current[strokesRef.current.length - 1] || null;
    const lastText = textNotesRef.current[textNotesRef.current.length - 1] || null;

    if (!lastStroke && !lastText) {
      setWhiteboardMessage('Nothing to undo.');
      return;
    }

    if (!lastText || ((lastStroke?.createdAt || 0) >= (lastText?.createdAt || 0))) {
      strokesRef.current.pop();
    } else {
      textNotesRef.current.pop();
    }

    currentStrokeRef.current = null;
    redrawCanvas();
    setWhiteboardMessage('Last stroke removed.');
    setTimeout(() => setWhiteboardMessage('Use mouse to draw or switch to air mode and start the camera.'), 1800);
  };

  const saveWhiteboard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `visual-lab-whiteboard-${Date.now()}.png`;
    anchor.click();
    setWhiteboardMessage('Whiteboard saved as PNG.');
    setTimeout(() => setWhiteboardMessage('Use mouse to draw or switch to air mode and start the camera.'), 1800);
  };

  const saveWhiteboardPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const imageData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: canvas.width >= canvas.height ? 'landscape' : 'portrait',
      unit: 'pt',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 22;
    const maxWidth = pageWidth - margin * 2;
    const maxHeight = pageHeight - margin * 2;

    const scale = Math.min(maxWidth / canvas.width, maxHeight / canvas.height);
    const renderWidth = canvas.width * scale;
    const renderHeight = canvas.height * scale;
    const x = (pageWidth - renderWidth) / 2;
    const y = (pageHeight - renderHeight) / 2;

    pdf.addImage(imageData, 'PNG', x, y, renderWidth, renderHeight, undefined, 'FAST');
    pdf.save(`visual-lab-whiteboard-${Date.now()}.pdf`);
    setWhiteboardMessage('Whiteboard saved as PDF.');
    setTimeout(() => setWhiteboardMessage('Use mouse to draw or switch to air mode and start the camera.'), 1800);
  };

  const openAirDrawBoard = () => {
    const popup = window.open(AIR_DRAW_URL, '_blank', 'noopener,noreferrer');
    if (!popup) {
      setWhiteboardMessage('Popup blocked. Please allow popups and try Open AirDraw again.');
      return;
    }
    setWhiteboardMessage('AirDraw opened in a new tab.');
  };

  const handleCanvasPointerDown = (event) => {
    if (activeLab !== 'whiteboard' || whiteboardMode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const point = getPointFromClient(canvas, event.clientX, event.clientY);

    if (whiteboardTool === 'text') {
      addTextNote(point);
      return;
    }

    startStroke(point);
    extendStroke(point);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleCanvasPointerMove = (event) => {
    if (activeLab !== 'whiteboard' || whiteboardMode !== 'draw') return;
    if (whiteboardTool !== 'pen') return;
    if (!currentStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const point = getPointFromClient(canvas, event.clientX, event.clientY);
    extendStroke(point);
  };

  const handleCanvasPointerUp = () => {
    if (activeLab !== 'whiteboard' || whiteboardMode !== 'draw') return;
    if (whiteboardTool !== 'pen') return;
    finishStroke();
  };

  const handleHandResults = (results) => {
    if (activeLabRef.current !== 'whiteboard' || whiteboardModeRef.current !== 'air') {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const landmarks = results?.multiHandLandmarks?.[0];
    if (!landmarks) {
      if (airStrokeActiveRef.current) {
        finishStroke();
        airStrokeActiveRef.current = false;
      }
      setWhiteboardMessage('No hand detected. Pinch thumb + index finger to write in air.');
      return;
    }

    const thumb = landmarks[4];
    const index = landmarks[8];
    const mappedX = airMirrorX ? (1 - index.x) : index.x;
    const point = {
      x: mappedX * canvas.width,
      y: index.y * canvas.height,
    };
    const pinchDistance = distance({ x: thumb.x, y: thumb.y }, { x: index.x, y: index.y });
    const pinch = pinchDistance < 0.09 || (airStrokeActiveRef.current && pinchDistance < 0.13);

    if (pinch) {
      if (!airStrokeActiveRef.current) {
        startStroke(point);
        extendStroke(point);
        airStrokeActiveRef.current = true;
      } else {
        const stroke = currentStrokeRef.current;
        const prevPoint = stroke?.points?.[stroke.points.length - 1];
        if (prevPoint) {
          const gap = distance(prevPoint, point);
          const segments = Math.min(6, Math.max(1, Math.floor(gap / 10)));
          for (let i = 1; i <= segments; i += 1) {
            const t = i / segments;
            extendStroke({
              x: prevPoint.x + ((point.x - prevPoint.x) * t),
              y: prevPoint.y + ((point.y - prevPoint.y) * t),
            });
          }
        } else {
          extendStroke(point);
        }
      }
      setWhiteboardMessage('Air writing active. Move your index finger to draw.');
    } else if (airStrokeActiveRef.current) {
      finishStroke();
      airStrokeActiveRef.current = false;
      setWhiteboardMessage('Pinch thumb + index finger to continue writing.');
    } else {
      setWhiteboardMessage('Pinch thumb + index finger to write in air.');
    }
  };

  const startCamera = async () => {
    if (cameraActive) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('Camera is not supported in this browser.');
      return;
    }

    if (whiteboardModeRef.current !== 'air') {
      setWhiteboardMode('air');
      setWhiteboardMessage('Air writing mode enabled. Starting camera...');
    }

    try {
      const latestDevices = await refreshVideoDevices();
      const manualDevice = latestDevices.find((device) => device.deviceId === cameraDeviceIdRef.current) || null;

      const orderedCandidates = [];
      if (manualDevice) {
        orderedCandidates.push(manualDevice);
      }
      latestDevices
        .filter((device) => !manualDevice || device.deviceId !== manualDevice.deviceId)
        .forEach((device) => orderedCandidates.push(device));

      const strictCandidates = orderedCandidates.filter((device) => !isPhoneOrVirtualCamera(device.label));
      if (!strictCandidates.length) {
        throw new Error('Only phone/virtual camera found. Disable phone camera and keep laptop webcam enabled.');
      }

      let stream = null;
      let preferredDevice = null;
      let lastCameraError = null;

      for (const candidate of strictCandidates) {
        try {
          const candidateStream = await navigator.mediaDevices.getUserMedia({
            video: {
              deviceId: { exact: candidate.deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });

          const track = candidateStream.getVideoTracks?.()[0] || null;
          const label = String(track?.label || candidate.label || '').trim();
          if (isPhoneOrVirtualCamera(label)) {
            candidateStream.getTracks().forEach((t) => t.stop());
            lastCameraError = new Error(`Skipped phone camera source: ${label}`);
            continue;
          }

          stream = candidateStream;
          preferredDevice = candidate;
          break;
        } catch (error) {
          lastCameraError = error;
        }
      }

      if (!stream) {
        throw lastCameraError || new Error('Unable to access laptop webcam.');
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        throw new Error('Camera preview is unavailable.');
      }

      video.srcObject = stream;
      await video.play();
      setCameraActive(true);
      setCameraStatus(preferredDevice?.label
        ? `Camera active (${preferredDevice.label}). Initializing air writing...`
        : 'Camera active. Initializing air writing...');

      if (stream.getVideoTracks?.()[0]) {
        const activeTrack = stream.getVideoTracks()[0];
        const activeLabel = String(activeTrack.label || '').trim();
        if (activeLabel) {
          if (isPhoneOrVirtualCamera(activeLabel)) {
            stopCamera();
            throw new Error(`Phone camera detected (${activeLabel}). Select laptop webcam in Camera source.`);
          }
          setCameraStatus(`Camera active (${activeLabel}). Initializing air writing...`);
        }
      }

      await loadMediaPipeLibraries();

      const HandsCtor = window.Hands || window?.hands?.Hands;
      const CameraCtor = window.Camera || window?.cameraUtils?.Camera;

      if (!HandsCtor || !CameraCtor) {
        throw new Error('MediaPipe libraries failed to initialize.');
      }

      const hands = new HandsCtor({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
      hands.onResults(handleHandResults);
      handsRef.current = hands;

      const camera = new CameraCtor(video, {
        onFrame: async () => {
          if (!handsRef.current || !videoRef.current) return;
          await handsRef.current.send({ image: videoRef.current });
        },
        width: 1280,
        height: 720,
      });

      cameraRef.current = camera;
      await camera.start();
      setCameraStatus('Camera active. Pinch thumb + index finger to write in air.');
      setWhiteboardMessage('Camera started. Pinch thumb + index finger to draw.');
    } catch (error) {
      if (streamRef.current) {
        setCameraStatus('Camera active, but air-writing tracking failed to load. Check network and retry Start Camera.');
        setWhiteboardMessage('Webcam is running. Air writing is unavailable right now, use Mouse Draw or retry camera.');
      } else {
        setCameraStatus(error?.message || 'Unable to start camera.');
        setWhiteboardMessage('Camera access failed. Please allow permission and try again.');
      }
    }
  };

  const stopCamera = () => {
    try {
      cameraRef.current?.stop?.();
    } catch {
      // ignore
    }

    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    cameraRef.current = null;
    handsRef.current = null;
    streamRef.current = null;
    airStrokeActiveRef.current = false;
    setCameraActive(false);
    setCameraStatus('Camera is off. Use the camera mode for air writing.');
  };

  useEffect(() => {
    if (activeLab !== 'whiteboard') {
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLab]);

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

  const downloadWhiteboard = () => {
    saveWhiteboard();
  };

  const currentLab = LABS.find((lab) => lab.id === activeLab) || LABS[0];
  const ActiveLabIcon = currentLab?.icon || IoSparklesOutline;
  const activePreviewTitle = activeLab === 'mindmap'
    ? 'Holographic Mind Map'
    : activeLab === 'flowchart'
      ? 'Detailed Flowchart'
      : activeLab === 'board'
        ? 'Concept Board Canvas'
        : 'Air Whiteboard';

  const previewSubtitle = activeLab === 'mindmap'
    ? 'Connected syllabus branches for quick revision'
    : activeLab === 'flowchart'
      ? 'Step-by-step execution flow with clear sequencing'
      : activeLab === 'board'
        ? 'Priority clusters, revision cards, and topic lanes'
        : 'Mouse drawing and camera-based air writing';

  const previewSvg = activeLab === 'flowchart' ? flowchartPreview : mindmapPreview;
  const quickGuide = [
    '1. Upload syllabus PDF or TXT',
    '2. Pick subject and level',
    '3. Generate visuals',
    '4. Switch lab tabs to study',
  ];
  const whiteboardGuide = [
    'Choose Draw mode for mouse writing',
    'Choose Air Writing mode for camera gestures',
    'Pinch thumb + index finger to draw in air',
    'Save as PNG or PDF when done',
  ];
  const brushSizePresets = [3, 5, 8, 12];
  const selectedCameraLabel = useMemo(() => {
    if (!cameraDevices.length) return 'No webcam detected';
    if (!cameraDeviceId) return 'Auto laptop webcam';
    const picked = cameraDevices.find((device) => device.deviceId === cameraDeviceId);
    return picked?.label || 'Selected webcam';
  }, [cameraDeviceId, cameraDevices]);
  const whiteboardModeHint = whiteboardMode === 'air'
    ? 'Air mode: keep your hand inside camera frame and pinch to draw.'
    : 'Draw mode: use mouse or trackpad directly on canvas.';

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
          <p>Turn syllabus into clean visual maps and flow, then capture ideas on a modern live whiteboard.</p>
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
          <div className="vl-simple-section">
            {/* Upload area */}
            <motion.div className="vl-upload-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="vl-upload-header">
                <h3>Generate Mind Map</h3>
                <p>Upload a document or enter text to generate</p>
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
              {syllabusInfo && (
                <div className="vl-meta">
                  <span>File: {syllabusInfo.fileName}</span>
                  <span>&middot;</span>
                  <span>{syllabusInfo.extractedChars} chars extracted</span>
                </div>
              )}
            </motion.div>

            {/* Result area */}
            {mindmapPreview ? (
              <motion.div className="vl-result-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                <div className="vl-result-header">
                  <h3>Mind Map</h3>
                  <button className="btn-secondary vl-download-btn" onClick={downloadMindMap}>
                    <IoDownloadOutline /> Download SVG
                  </button>
                </div>
                <div className="vl-result-preview">
                  <img src={mindmapPreview} alt="mindmap preview" />
                </div>
              </motion.div>
            ) : (
              <div className="vl-empty-state">
                <IoSparklesOutline />
                <p>Upload a document and click Generate to see the mind map here.</p>
              </div>
            )}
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
                        setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
                      }
                    }}
                    onMouseMove={(e) => {
                      if (isDraggingCanvas) {
                        setPanOffset({
                          x: e.clientX - dragStart.x,
                          y: e.clientY - dragStart.y
                        });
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

        {activeLab === 'whiteboard' && (
          <div className={`visual-whiteboard-layout ${whiteboardMode === 'air' ? 'air-focus' : ''}`}>
            <motion.div className="visual-whiteboard-toolbar" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="visual-panel-header">
                <div>
                  <div className="visual-panel-kicker">Air Writing Whiteboard</div>
                  <h3>Laptop Camera Only</h3>
                </div>
                <span className="visual-panel-badge">{whiteboardMode === 'air' ? 'Air Mode' : 'Draw Mode'}</span>
              </div>

              <div className="visual-whiteboard-status-row">
                <span className={`visual-status-chip ${cameraActive ? 'ok' : 'warn'}`}>
                  {cameraActive ? 'Camera On' : 'Camera Off'}
                </span>
                <span className="visual-status-chip">Tool: {whiteboardTool === 'text' ? 'Text Pen' : 'Pen'}</span>
                <span className="visual-status-chip">Brush: {penSize}px</span>
                <span className="visual-status-chip">Direction: {airMirrorX ? 'Mirror' : 'Raw'}</span>
              </div>

              <div className="visual-whiteboard-note">{whiteboardModeHint}</div>

              <div className="visual-action-row wrap">
                <button className={`tools-chip ${whiteboardMode === 'draw' ? 'active' : ''}`} onClick={() => {
                  setWhiteboardMode('draw');
                  stopCamera();
                  setWhiteboardMessage('Mouse draw mode enabled. Use the canvas with your cursor.');
                }}>
                  Mouse Draw
                </button>
                <button className={`tools-chip ${whiteboardMode === 'air' ? 'active' : ''}`} onClick={() => {
                  setWhiteboardMode('air');
                  setWhiteboardMessage('Air writing mode enabled. Start the camera to draw with your hand.');
                }}>
                  Air Writing
                </button>
                <button className="btn-primary" onClick={startCamera} disabled={cameraActive}>
                  <IoPlayOutline /> Start Camera
                </button>
                <button className="btn-secondary" onClick={stopCamera} disabled={!cameraActive}>
                  <IoStopOutline /> Stop Camera
                </button>
                <button className="btn-secondary" onClick={undoWhiteboard}><IoRefreshOutline /> Undo</button>
                <button className="btn-secondary" onClick={clearWhiteboard}><IoTrashOutline /> Clear</button>
              </div>

              <div className="visual-action-row compact-tools">
                <button className="btn-secondary" onClick={downloadWhiteboard}><IoDownloadOutline /> Save PNG</button>
                <button className="btn-secondary" onClick={saveWhiteboardPdf}><IoDocumentTextOutline /> Save PDF</button>
                <button className="btn-secondary" onClick={openAirDrawBoard}><IoOpenOutline /> Open AirDraw</button>
              </div>

              <div className="visual-whiteboard-guide">
                {whiteboardGuide.map((line) => (
                  <div key={line} className="visual-guide-chip">{line}</div>
                ))}
              </div>

              <div className="visual-whiteboard-controls">
                <label>
                  <span>Camera source</span>
                  <select
                    className="tools-input"
                    value={cameraDeviceId}
                    onChange={(e) => setCameraDeviceId(e.target.value)}
                    disabled={!cameraDevices.length}
                  >
                    <option value="">Auto (Laptop Webcam Only)</option>
                    {cameraDevices.map((device, index) => (
                      <option key={device.deviceId || `cam-${index}`} value={device.deviceId}>
                        {device.label || `Camera ${index + 1}`}
                      </option>
                    ))}
                  </select>
                  {!cameraDevices.length && (
                    <span style={{ fontSize: '0.78rem', color: '#b42344' }}>
                      No laptop webcam found. Disable phone/virtual camera and refresh.
                    </span>
                  )}
                  {!!cameraDevices.length && (
                    <span className="visual-control-subtext">Active source: {selectedCameraLabel}</span>
                  )}
                </label>
                <label>
                  <span>Write tool</span>
                  <div className="visual-action-row">
                    <button type="button" className={`tools-chip ${whiteboardTool === 'pen' ? 'active' : ''}`} onClick={() => setWhiteboardTool('pen')}>
                      Pen
                    </button>
                    <button type="button" className={`tools-chip ${whiteboardTool === 'text' ? 'active' : ''}`} onClick={() => setWhiteboardTool('text')}>
                      Text Pen
                    </button>
                  </div>
                </label>
                <label>
                  <span>Air writing direction</span>
                  <div className="visual-action-row">
                    <button
                      type="button"
                      className={`tools-chip ${airMirrorX ? 'active' : ''}`}
                      onClick={() => setAirMirrorX(true)}
                    >
                      Natural (Mirror)
                    </button>
                    <button
                      type="button"
                      className={`tools-chip ${!airMirrorX ? 'active' : ''}`}
                      onClick={() => setAirMirrorX(false)}
                    >
                      Raw Camera
                    </button>
                  </div>
                </label>
                <label>
                  <span>Brush color</span>
                  <div className="visual-color-row">
                    {whiteboardThemes.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`visual-color-chip ${penColor === color ? 'active' : ''}`}
                        style={{ background: color }}
                        onClick={() => setPenColor(color)}
                        aria-label={`Brush color ${color}`}
                      />
                    ))}
                  </div>
                </label>
                <label>
                  <span>Brush size</span>
                  <input
                    type="range"
                    min="2"
                    max="16"
                    step="1"
                    value={penSize}
                    onChange={(e) => setPenSize(Number(e.target.value))}
                  />
                  <div className="visual-size-presets">
                    {brushSizePresets.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`visual-size-chip ${penSize === size ? 'active' : ''}`}
                        onClick={() => setPenSize(size)}
                      >
                        {size}px
                      </button>
                    ))}
                  </div>
                </label>
                {whiteboardTool === 'text' && (
                  <label>
                    <span>Text to place</span>
                    <input
                      className="tools-input"
                      type="text"
                      value={textToWrite}
                      onChange={(e) => setTextToWrite(e.target.value)}
                      placeholder="Type and click on canvas"
                    />
                    <span>Text size</span>
                    <input
                      type="range"
                      min="14"
                      max="64"
                      step="1"
                      value={textSize}
                      onChange={(e) => setTextSize(Number(e.target.value))}
                    />
                  </label>
                )}
              </div>

              <div className="visual-meta-strip">
                <span>{cameraStatus}</span>
                <span>{whiteboardMessage}</span>
              </div>
            </motion.div>

            <motion.div className={`visual-whiteboard-stage ${whiteboardMode === 'air' ? 'air-focus' : ''}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`visual-whiteboard-canvas-wrap ${whiteboardMode === 'air' ? 'air-focus' : ''}`}>
                <canvas
                  ref={canvasRef}
                  className="visual-whiteboard-canvas"
                  width="1200"
                  height="700"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                />
              </div>

              <div className="visual-whiteboard-side">
                <div className="visual-camera-card">
                  <video ref={videoRef} className={`visual-camera-feed ${cameraActive ? 'active' : ''}`} playsInline muted />
                  <div className="visual-camera-tip">Camera feed for hand tracking. Keep your hand inside the frame.</div>
                </div>
                <div className="visual-tip-card">
                  <IoBrushOutline />
                  <div>
                    <strong>How air writing works</strong>
                    <p>Pinch your thumb and index finger to draw. Move your finger across the camera view and the lines will appear on the whiteboard.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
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
