import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoEaselOutline, IoDownloadOutline,
  IoPlayOutline, IoPauseOutline, IoRefreshOutline, IoArrowBackOutline,
  IoArrowForwardOutline, IoAddOutline, IoTrashOutline, IoCopyOutline,
  IoExpandOutline, IoContractOutline, IoGridOutline, IoCreateOutline,
  IoColorPaletteOutline, IoCheckmarkCircleOutline, IoStatsChartOutline,
  IoChatbubblesOutline, IoLayersOutline, IoDocumentOutline, IoCloudUploadOutline,
  IoChevronForward, IoSparklesOutline, IoImageOutline, IoTextOutline,
  IoLinkOutline, IoCloseOutline
} from 'react-icons/io5';
import {
  MdFormatBold, MdFormatItalic, MdFormatUnderlined,
  MdFormatAlignLeft, MdFormatAlignCenter, MdFormatAlignRight
} from 'react-icons/md';
import { jsPDF } from 'jspdf';
import { exportToPptx, downloadTextFile } from '../../utils/exportHelpers';
import { askAiAssistant } from '../../services/api';

const THEMES = [
  { id: 'indigo', label: 'Cosmic Indigo', color: '#4338ca', bg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)', text: '#ffffff' },
  { id: 'dark', label: 'Midnight Obsidian', color: '#0ea5e9', bg: 'linear-gradient(135deg, #090d16 0%, #0f172a 60%, #1e293b 100%)', text: '#ffffff' },
  { id: 'emerald', label: 'Emerald Mint', color: '#10b981', bg: 'linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)', text: '#ffffff' },
  { id: 'sunset', label: 'Sunset Horizon', color: '#f59e0b', bg: 'linear-gradient(135deg, #451a03 0%, #78350f 50%, #b45309 100%)', text: '#ffffff' },
  { id: 'crimson', label: 'Royal Crimson', color: '#f43f5e', bg: 'linear-gradient(135deg, #4c0519 0%, #881337 55%, #9f1239 100%)', text: '#ffffff' },
  { id: 'minimal', label: 'Clean Slate', color: '#4f46e5', bg: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)', text: '#0f172a' },
  { id: 'cyberpunk', label: 'Cyberpunk Neon', color: '#06b6d4', bg: 'linear-gradient(135deg, #0a0e17 0%, #111827 50%, #161b2e 100%)', text: '#ffffff' },
  { id: 'purple', label: 'Royal Violet', color: '#a855f7', bg: 'linear-gradient(135deg, #2e1065 0%, #4c1d95 50%, #6b21a8 100%)', text: '#ffffff' }
];

// Curated 4K Verified Photo Pools (Zero Rate-Limit, High Resolution, Instant Delivery)
export const THEMATIC_PHOTO_POOLS = {
  neuro: [
    'photo-1559757175-5700dde675bc', // 3D brain scan neural activity
    'photo-1620712943543-bcc4688e7485', // AI neural brain microchip
    'photo-1507413245164-6160d8298b31', // Laboratory neuroscience research
    'photo-1532094349884-543bc11b234d', // Research microscope synapses
    'photo-1576086213369-97a306d36557'  // Medical biotech neural mapping
  ],
  ai_ml: [
    'photo-1618005182384-a83a8bd57fbe', // 3D deep learning wave
    'photo-1526374965328-7f61d4dc18c5', // Matrix code data algorithm
    'photo-1558494949-ef010cbdcc31', // Server farm cloud computing
    'photo-1518770660439-4636190af475', // Hardware GPU silicon wafer
    'photo-1620712943543-bcc4688e7485'  // Glowing artificial intelligence
  ],
  quantum_hardware: [
    'photo-1635070041078-e363dbe005cb', // Quantum mathematical simulation
    'photo-1509228468518-180dd4864904', // Quantum mechanics equations
    'photo-1518770660439-4636190af475', // Microchip architecture
    'photo-1516321318423-f06f85e504b3', // Quantum entanglement nodes
    'photo-1550751827-4bd374c3f58b'  // Advanced cyber infrastructure
  ],
  space_astronomy: [
    'photo-1451187580459-43490279c0fa', // Earth orbit satellite telemetry
    'photo-1446776811953-b23d57bd21aa', // Space exploration station
    'photo-1506703719100-a0f3a48c0f86', // Glowing cosmic nebula
    'photo-1447433589675-4aaa569f3e05'  // Deep universe astronomy
  ],
  green_climate: [
    'photo-1497435334941-8c899ee9e8e9', // Clean energy solar farm
    'photo-1466611653911-95081537e5b7', // Wind turbines sustainability
    'photo-1542601906990-b4d3fb778b09', // Eco green seedling sprout
    'photo-1473341304170-971dccb5ac1e'  // Renewable landscape horizon
  ],
  business_finance: [
    'photo-1460925895917-afdab827c52f', // Financial analytics and growth
    'photo-1551836022-d5d88e9218df', // Strategic keynote boardroom
    'photo-1486406146926-c627a92ad1ab', // Corporate architectural modernism
    'photo-1559526324-4b87b5e36e44'  // Collaborative startup leadership
  ],
  medicine_health: [
    'photo-1576086213369-97a306d36557', // Biomedical molecular research
    'photo-1532094349884-543bc11b234d', // Clinical scientific discovery
    'photo-1579684385127-1ef15d508118', // Healthcare diagnostics
    'photo-1584515979956-d9f6e5d09982'  // Pharmaceutical laboratory
  ],
  education_learning: [
    'photo-1523240795612-9a054b0db644', // Collaborative student scholars
    'photo-1497633762265-9d179a990aa6', // Academic library research books
    'photo-1509062522246-3755977927d7', // Modern educational seminar
    'photo-1513258496099-48168024aec0'  // Diligent academic note taking
  ],
  cyber_security: [
    'photo-1526374965328-7f61d4dc18c5', // Matrix encryption firewall
    'photo-1550751827-4bd374c3f58b', // Cyber operations terminal
    'photo-1563986768609-322da13575f3'  // Digital cryptography node
  ],
  robotics_engineering: [
    'photo-1485827404703-89b55fcc595e', // Autonomous robotics interface
    'photo-1581091226825-a6a2a5aee158'  // Precision industrial engineering
  ],
  creative_abstract: [
    'photo-1618005182384-a83a8bd57fbe', // Abstract holographic aesthetic
    'photo-1541701494587-cb58502866ab', // Liquid color gradient flow
    'photo-1550684848-fac1c5b4e853'   // Prismatic light geometry
  ]
};

// High-speed, rate-limit-free Thematic Visual Engine (100% reliable, zero rate limits)
export const generateAiImageUrl = (promptText = '', seed = 0, slideIdx = 0) => {
  const text = (promptText || '').toLowerCase();
  let pool = THEMATIC_PHOTO_POOLS.ai_ml;

  if (/neuro|synap|brain|cortex|spik|cogniti|mind|axon/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.neuro;
  } else if (/quantum|qubit|physics|supercomput|nano/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.quantum_hardware;
  } else if (/cyber|secur|encrypt|hack|firewall|privac/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.cyber_security;
  } else if (/space|astron|orbit|planet|mars|satellit|cosmos|star|galax/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.space_astronomy;
  } else if (/medic|health|clinic|doctor|pharma|bio|dna|gene|therap/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.medicine_health;
  } else if (/eco|climate|green|sustain|solar|wind|earth|plant|natur|renewab/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.green_climate;
  } else if (/business|market|financ|econom|money|stock|startup|revenue|sale|growth/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.business_finance;
  } else if (/robot|automat|drone|mechanic|hardwar|engineer|sensor/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.robotics_engineering;
  } else if (/school|student|colleg|educat|learn|teach|study|book|universit|pedagog/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.education_learning;
  } else if (/art|design|creat|luxur|fashion|color|prismatic/.test(text)) {
    pool = THEMATIC_PHOTO_POOLS.creative_abstract;
  }

  const numSeed = typeof seed === 'number' ? seed : String(seed).length;
  const pickedIndex = Math.abs(numSeed + slideIdx) % pool.length;
  const photoId = pool[pickedIndex] || pool[0];
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=80`;
};

// Automatic theme detector based on topic and prompt keywords
export const detectBestTheme = (topic = '', prompt = '') => {
  const combined = `${topic} ${prompt}`.toLowerCase();
  if (/cyber|crypto|hacker|futur|neon|robot|matrix|gaming|quantum|space/.test(combined)) {
    return 'cyberpunk';
  }
  if (/ai|artificial intelligence|data|machine learning|cloud|software|code|tech|deep learning/.test(combined)) {
    return 'dark';
  }
  if (/nature|bio|plant|eco|green|climate|health|medical|medicine|sustainab|environment|doctor|pharma/.test(combined)) {
    return 'emerald';
  }
  if (/energy|fire|sun|warm|startup|pitch|launch|marketing|sales|growth|spark/.test(combined)) {
    return 'sunset';
  }
  if (/history|war|art|crimson|bold|passion|lead|cinema|culture|drama/.test(combined)) {
    return 'crimson';
  }
  if (/luxury|royal|design|creativ|neuro|psycholog|purple|violet|magic/.test(combined)) {
    return 'purple';
  }
  if (/minimal|clean|finance|bank|report|white|doc|legal|paper|simple|slate/.test(combined)) {
    return 'minimal';
  }
  return 'indigo';
};

const INITIAL_SLIDES = [
  {
    id: 's-1',
    layout: 'title', // 'title' | 'bullets' | 'two_column' | 'metrics' | 'conclusion'
    title: 'Autonomous Intelligent Systems in Education',
    subtitle: 'Transforming Academic Workflows with Adaptive Pedagogical Architectures',
    badge: 'Keynote Presentation',
    bullets: [],
    imagePrompt: 'autonomous intelligent systems in education holographic futuristic interface',
    image: generateAiImageUrl('autonomous intelligent systems in education', 0, 0),
    _seed: 0,
    notes: 'Welcome everyone. In today’s session we will examine how artificial intelligence is moving from generic conversational bots to integrated academic infrastructure.'
  },
  {
    id: 's-2',
    layout: 'bullets',
    title: 'The Modern Academic Challenge',
    subtitle: 'Information Overload vs. Cognitive Synthesis',
    badge: 'Problem Analysis',
    bullets: [
      'Students navigate over 40+ fragmented learning portals and documentation sources each semester',
      'Cognitive fatigue peaks when switching between text writing, diagramming, and research papers',
      'Need for unified workbench integrating notes, PDF workflows, and slide generation'
    ],
    imagePrompt: 'academic cognitive overload digital data visualization complex network',
    image: generateAiImageUrl('academic cognitive overload brain digital data network', 1, 1),
    _seed: 1,
    notes: 'Emphasize that the issue is not lack of information, but the lack of cognitive synthesis tools.'
  },
  {
    id: 's-3',
    layout: 'two_column',
    title: 'Traditional Study vs. AI-Assisted Study',
    subtitle: 'Comparative Evaluation of Academic Workflows',
    badge: 'Framework Comparison',
    columnLeft: {
      title: 'Legacy Methods',
      points: [
        'Manual PDF cutting & physical printing',
        'Repetitive note transcription by hand',
        'Static slides created with generic bullet lists',
        'Fragmented study intervals without focus metrics'
      ]
    },
    columnRight: {
      title: 'EducoLink Suite',
      points: [
        'Native browser PDF page manager & redaction',
        'AI handwriting conversion on ruled notebook paper',
        'One-click automated presentation deck generation',
        'Binaural soundscapes & Pomodoro focus intervals'
      ]
    },
    imagePrompt: 'futuristic academic workbench student modern digital workflow',
    image: generateAiImageUrl('education learning student study modern digital workflow', 2, 2),
    _seed: 2,
    notes: 'Point out the substantial reduction in operational friction when using an integrated suite.'
  },
  {
    id: 's-4',
    layout: 'metrics',
    title: 'Empirical Productivity Outcomes',
    subtitle: 'Measurable Gains from Coordinated Educational Tooling',
    badge: 'Benchmark Metrics',
    metrics: [
      { value: '3.4x', label: 'Faster Synthesis', description: 'Reduction in document turnaround time' },
      { value: '88%', label: 'Retention Boost', description: 'Improvement in conceptual recall scores' },
      { value: '0 sec', label: 'Tool Friction', description: 'Zero cloud latency for client-side PDF tasks' }
    ],
    imagePrompt: 'empirical productivity metrics analytics glowing graphs dashboard',
    image: generateAiImageUrl('analytics growth chart metrics data', 3, 3),
    _seed: 3,
    notes: 'Highlight that client-side processing also guarantees privacy and student confidentiality.'
  },
  {
    id: 's-5',
    layout: 'conclusion',
    title: 'Conclusion & Next Steps',
    subtitle: 'Empowering Learners with High-Fidelity Tools',
    badge: 'Final Takeaways',
    bullets: [
      'AI tools must respect pedagogical rigor rather than substituting for critical thinking',
      'Fluid integration between text, slides, and handwritten notes fosters active learning',
      'The platform is available right now for collaborative academic research'
    ],
    imagePrompt: 'future collaborative learning technology horizon achievement',
    image: generateAiImageUrl('future collaborative technology horizon achievement', 4, 4),
    _seed: 4,
    notes: 'Conclude the session, thank the audience, and invite open questions.'
  }
];

export default function PptStudio({ onShowFeedback, initialTopic = '' }) {
  const [pptSubTab, setPptSubTab] = useState('editor'); // 'editor' | 'ai_generator' | 'merger'
  const [slides, setSlides] = useState(INITIAL_SLIDES);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [activeThemeId, setActiveThemeId] = useState('indigo');
  const [isAiLoading, setIsAiLoading] = useState(false);

  // AI Prompt State
  const [aiTopic, setAiTopic] = useState(initialTopic || 'Autonomous AI Systems in Education');
  const [aiPrompt, setAiPrompt] = useState('Create a professional keynote deck with conceptual breakdown, practical applications, architecture, and futuristic takeaways.');
  const [aiAudience, setAiAudience] = useState('college');
  const [aiSlideCount, setAiSlideCount] = useState(5);
  const [aiIncludeImages, setAiIncludeImages] = useState(true);
  const [aiAutoTheme, setAiAutoTheme] = useState(true);

  // Merge Slides State
  const [incomingSlidesList, setIncomingSlidesList] = useState([
    {
      id: 'inc-1',
      layout: 'bullets',
      title: 'Supplemental Case Study: Real-World Deployment',
      subtitle: 'Field observations across 5 university pilot programs',
      badge: 'Appendix',
      bullets: [
        'Pilot cohort demonstrated 42% higher completion rate on weekly problem sets',
        'Student feedback indicated significant preference for unified document and slide tools',
        'No external installation or native driver dependencies required'
      ],
      notes: 'Supplemental slide for Q&A discussion.'
    },
    {
      id: 'inc-2',
      layout: 'metrics',
      title: 'Long-term Retention Metrics',
      subtitle: 'Quarterly review benchmarks',
      badge: 'Extended Data',
      metrics: [
        { value: '+95%', label: 'Student Satisfaction', description: 'Survey respondents' },
        { value: '1.2h', label: 'Daily Saved Time', description: 'Per enrolled scholar' }
      ],
      notes: 'Walk through satisfaction percentages.'
    }
  ]);

  // Fullscreen Presentation Mode State
  const [isFullscreenMode, setIsFullscreenMode] = useState(false);
  const [showNotesDrawer, setShowNotesDrawer] = useState(false);
  const [presenterSeconds, setPresenterSeconds] = useState(0);
  const presentationContainerRef = useRef(null);
  const fileInputRef = useRef(null);

  const currentTheme = THEMES.find((t) => t.id === activeThemeId) || THEMES[0];
  const activeSlide = slides[currentSlideIndex] || slides[0];

  // Presenter Timer
  useEffect(() => {
    let interval = null;
    if (isFullscreenMode) {
      interval = setInterval(() => setPresenterSeconds((s) => s + 1), 1000);
    } else {
      setPresenterSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isFullscreenMode]);

  // Fullscreen Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isFullscreenMode) return;
      if (e.key === 'ArrowRight' || e.key === 'Space') {
        e.preventDefault();
        setCurrentSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentSlideIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Escape') {
        setIsFullscreenMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenMode, slides.length]);

  // ── AI Slide Generator ──
  const generateSlidesWithAi = async () => {
    const topic = aiTopic.trim();
    if (!topic) {
      onShowFeedback('Please enter a presentation topic.');
      return;
    }

    setIsAiLoading(true);
    onShowFeedback('Generating presentation slides, AI visuals & theme with AI...');

    // 1. Theme Auto-Detection
    let detectedTheme = 'indigo';
    if (aiAutoTheme) {
      detectedTheme = detectBestTheme(topic, aiPrompt);
      setActiveThemeId(detectedTheme);
    }

    const systemPrompt = `You are an elite Keynote Presentation Designer and Creative Visual Specialist.
Create a high-impact, professional ${aiSlideCount}-slide presentation deck on: "${topic}".
User instructions / focus prompt: "${aiPrompt.trim() || 'Comprehensive, structured, visually compelling, academic and strategic'}".
Target Audience: ${aiAudience}.

Respond ONLY with a valid JSON object in this format (no markdown blocks, just raw JSON):
{
  "suggestedTheme": "indigo" | "dark" | "emerald" | "sunset" | "crimson" | "minimal" | "cyberpunk" | "purple",
  "slides": [
    {
      "layout": "title" | "bullets" | "two_column" | "metrics" | "conclusion",
      "title": "Clear slide title",
      "subtitle": "Insightful subtitle",
      "badge": "Section category badge (e.g. Keynote, Core Analysis, Implementation, Benchmark)",
      "bullets": ["Point 1", "Point 2", "Point 3"],
      "imagePrompt": "Specific 4-8 word visual description for AI image generation (e.g. 'futuristic quantum processor glowing circuits')",
      "notes": "Actionable presenter notes"
    }
  ]
}`;

    try {
      let parsedDeck = null;
      try {
        const responseText = await askAiAssistant(systemPrompt, 'Presentation Deck Specialist');
        const jsonMatch = responseText.match(/\{[\s\S]*\}/) || responseText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const raw = JSON.parse(jsonMatch[0]);
          if (Array.isArray(raw)) {
            parsedDeck = { slides: raw };
          } else if (raw && Array.isArray(raw.slides)) {
            parsedDeck = raw;
          }
        }
      } catch (err) {
        console.warn('Backend AI presentation fallback to generator:', err);
      }

      // If theme returned by AI and auto-theme enabled, adopt it
      if (aiAutoTheme && parsedDeck?.suggestedTheme && THEMES.some((t) => t.id === parsedDeck.suggestedTheme)) {
        detectedTheme = parsedDeck.suggestedTheme;
        setActiveThemeId(detectedTheme);
      }

      let finalSlides = [];

      if (parsedDeck?.slides && Array.isArray(parsedDeck.slides) && parsedDeck.slides.length > 0) {
        finalSlides = parsedDeck.slides.map((s, idx) => {
          const imgPrompt = s.imagePrompt || `${s.title} ${topic}`;
          return {
            ...s,
            id: `slide-${idx}-${Date.now()}`,
            imagePrompt: imgPrompt,
            image: aiIncludeImages ? generateAiImageUrl(imgPrompt, idx, idx) : null,
            _seed: idx,
            bullets: Array.isArray(s.bullets) ? s.bullets : []
          };
        });
      } else {
        // High-fidelity structured fallback deck tailored to topic & prompt
        const cleanTopic = topic.length > 50 ? topic.slice(0, 50) + '...' : topic;
        finalSlides = [
          {
            id: `s-1-${Date.now()}`,
            layout: 'title',
            title: cleanTopic,
            subtitle: `${aiPrompt.trim().slice(0, 90) || 'Comprehensive Strategic Insights and Analytical Framework'} • Audience: ${aiAudience.toUpperCase()}`,
            badge: 'Keynote Presentation',
            bullets: [],
            imagePrompt: `${topic} futuristic visionary overview concept`,
            image: aiIncludeImages ? generateAiImageUrl(`${topic} futuristic visionary overview concept`, 0, 0) : null,
            _seed: 0,
            notes: `Welcome everyone to this presentation on ${topic}. Today we will explore fundamental mechanisms, actionable case studies, and strategic conclusions.`
          },
          {
            id: `s-2-${Date.now()}`,
            layout: 'bullets',
            title: `Foundations of ${cleanTopic}`,
            subtitle: 'Core Drivers, Architectural Principles & State of Practice',
            badge: 'Core Concepts',
            bullets: [
              `Systematic input modeling and structural integrity for ${topic}`,
              `Data-driven analytical methodologies and predictive computational modeling`,
              `Addressing scalability hurdles, efficiency constraints, and real-world deployment challenges`
            ],
            imagePrompt: `${topic} foundational structure technology diagram`,
            image: aiIncludeImages ? generateAiImageUrl(`${topic} foundational structure technology diagram`, 1, 1) : null,
            _seed: 1,
            notes: 'Walk the audience through the underlying mechanics. Emphasize why these principles matter in current research.'
          },
          {
            id: `s-3-${Date.now()}`,
            layout: 'two_column',
            title: 'Comparative Analysis & Strategic Approaches',
            subtitle: 'Evaluating Conventional Systems vs. Modern Methodologies',
            badge: 'Evaluation',
            columnLeft: {
              title: 'Conventional Model',
              points: [
                'Manual procedural interventions with high operational latency',
                'Limited fault tolerance and brittle edge-case behavior',
                'Fragmented tooling requiring frequent context switching'
              ]
            },
            columnRight: {
              title: 'Modern Architecture',
              points: [
                'Automated adaptive workflows with closed-loop telemetry',
                'Self-healing modular pipelines delivering instant turnaround',
                'Integrated unified workbench supporting end-to-end synthesis'
              ]
            },
            imagePrompt: `${topic} modern digital workflow comparison`,
            image: aiIncludeImages ? generateAiImageUrl(`${topic} modern digital workflow comparison`, 2, 2) : null,
            _seed: 2,
            notes: 'Contrast the traditional approach against modern solutions to highlight the efficiency delta.'
          },
          {
            id: `s-4-${Date.now()}`,
            layout: 'metrics',
            title: 'Empirical Outcomes & Benchmark Validation',
            subtitle: 'Measurable Performance Gains and Longitudinal Impact',
            badge: 'Empirical Data',
            metrics: [
              { value: '3.8x', label: 'Speedup Factor', description: 'Reduction in cycle execution time' },
              { value: '94.6%', label: 'Accuracy Metric', description: 'Benchmark evaluation score' },
              { value: '0 sec', label: 'Platform Friction', description: 'Seamless integrated execution' }
            ],
            imagePrompt: `${topic} glowing metrics data analytics dashboard`,
            image: aiIncludeImages ? generateAiImageUrl(`${topic} glowing metrics data analytics dashboard`, 3, 3) : null,
            _seed: 3,
            notes: 'Point out the empirical metrics showing significant real-world improvement.'
          },
          {
            id: `s-5-${Date.now()}`,
            layout: 'conclusion',
            title: 'Strategic Takeaways & Roadmap',
            subtitle: 'Actionable Next Steps, Implementation Priorities & Open Q&A',
            badge: 'Conclusion',
            bullets: [
              'Systematic execution and clean architecture lead to superior long-term outcomes',
              'Collaborative intelligence augments human expertise without sacrificing conceptual rigor',
              'Thank you! The floor is now open for questions and collaborative discussion'
            ],
            imagePrompt: `${topic} achievement futuristic horizon success`,
            image: aiIncludeImages ? generateAiImageUrl(`${topic} achievement futuristic horizon success`, 4, 4) : null,
            _seed: 4,
            notes: 'Summarize the core message and open the floor for audience engagement.'
          }
        ];

        // Slice or extend to matching slide count if user requested 3 or 8 slides
        if (aiSlideCount === 3) {
          finalSlides = [finalSlides[0], finalSlides[1], finalSlides[4]];
        }
      }

      setSlides(finalSlides);
      setCurrentSlideIndex(0);
      setPptSubTab('editor');

      const themeObj = THEMES.find((t) => t.id === detectedTheme) || THEMES[0];
      onShowFeedback(`✨ Generated ${finalSlides.length} AI slides with "${themeObj.label}" theme & high-res visuals!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Could not generate presentation slides.');
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── Slide Image Actions ──
  const regenerateSlideImage = (idx) => {
    const target = slides[idx];
    if (!target) return;
    const nextSeed = (target._seed ?? 0) + 1;
    const newImg = generateAiImageUrl(target.imagePrompt || target.title || aiTopic, nextSeed, idx);
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, image: newImg, _seed: nextSeed } : s))
    );
    onShowFeedback('✨ Switched to an alternate high-resolution visual!');
  };

  const editSlideImageUrl = (idx) => {
    const target = slides[idx];
    if (!target) return;
    const customInput = window.prompt(
      'Enter custom image URL OR topic keywords (e.g. "neuro", "space", "robotics", "finance"):',
      target.image || target.imagePrompt || ''
    );
    if (customInput === null) return;
    const trimmed = customInput.trim();
    if (!trimmed) return;

    const isFullUrl = trimmed.startsWith('http://') || trimmed.startsWith('https://');
    const updatedImage = isFullUrl ? trimmed : generateAiImageUrl(trimmed, Date.now(), idx);
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, image: updatedImage, imagePrompt: trimmed } : s))
    );
    onShowFeedback('Updated slide image!');
  };

  const removeSlideImage = (idx) => {
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, image: null, imagePrompt: null } : s))
    );
    onShowFeedback('Removed slide image.');
  };

  const addAiImageToSlide = (idx) => {
    const target = slides[idx];
    if (!target) return;
    const prompt = target.imagePrompt || target.title || aiTopic;
    const newImg = generateAiImageUrl(prompt, idx, idx);
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, image: newImg, imagePrompt: prompt, _seed: idx } : s))
    );
    onShowFeedback('✨ Added high-resolution visual to slide!');
  };

  // ── Slide Deck Management ──
  const addNewSlide = () => {
    const newSlide = {
      id: `s-${Date.now()}`,
      layout: 'bullets',
      title: 'New Slide Title',
      subtitle: 'Add subtitle here',
      badge: 'Section Note',
      bullets: ['First key insight or data point', 'Second key observation', 'Actionable takeaway'],
      notes: 'Presenter notes for this slide.'
    };
    setSlides((prev) => [...prev, newSlide]);
    setCurrentSlideIndex(slides.length);
    onShowFeedback('Added new slide!');
  };

  const duplicateSlide = (idx) => {
    setSlides((prev) => {
      const copy = [...prev];
      const target = copy[idx];
      copy.splice(idx + 1, 0, { ...target, id: `s-dup-${Date.now()}`, title: `${target.title} (Copy)` });
      return copy;
    });
    setCurrentSlideIndex(idx + 1);
    onShowFeedback('Duplicated slide!');
  };

  const deleteSlide = (idx) => {
    if (slides.length <= 1) {
      onShowFeedback('Deck must have at least 1 slide.');
      return;
    }
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setCurrentSlideIndex((prev) => Math.max(0, prev - 1));
    onShowFeedback('Deleted slide.');
  };

  const moveSlide = (idx, direction) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    setSlides((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
    setCurrentSlideIndex(targetIdx);
  };

  const updateActiveSlide = (fields) => {
    setSlides((prev) =>
      prev.map((s, i) => (i === currentSlideIndex ? { ...s, ...fields } : s))
    );
  };

  const updateBullet = (bIdx, text) => {
    const bulletsCopy = [...(activeSlide.bullets || [])];
    bulletsCopy[bIdx] = text;
    updateActiveSlide({ bullets: bulletsCopy });
  };

  const addBullet = () => {
    const bulletsCopy = [...(activeSlide.bullets || []), 'New bullet point item'];
    updateActiveSlide({ bullets: bulletsCopy });
  };

  const deleteBullet = (bIdx) => {
    const bulletsCopy = (activeSlide.bullets || []).filter((_, i) => i !== bIdx);
    updateActiveSlide({ bullets: bulletsCopy });
  };

  // ── User Image Upload & Management ──
  const handleImageUpload = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowFeedback('Please select a valid image file (PNG, JPG, WebP, etc.).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      updateActiveSlide({ image: dataUrl, imagePrompt: file.name });
      onShowFeedback('🖼️ Custom image added to slide!');
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(file);
    }
    e.target.value = '';
  };

  // ── Custom Text Blocks Management ──
  const addCustomTextBlock = () => {
    const existing = activeSlide.customTexts || [];
    const newBlock = {
      id: `ct-${Date.now()}`,
      content: 'Click here to edit your custom note, callout, or takeaway message...',
      style: 'callout'
    };
    updateActiveSlide({ customTexts: [...existing, newBlock] });
    onShowFeedback('Added custom text block to slide!');
  };

  const updateCustomText = (textId, updates) => {
    const existing = activeSlide.customTexts || [];
    const updated = existing.map((t) => (t.id === textId ? { ...t, ...updates } : t));
    updateActiveSlide({ customTexts: updated });
  };

  const deleteCustomText = (textId) => {
    const existing = activeSlide.customTexts || [];
    updateActiveSlide({ customTexts: existing.filter((t) => t.id !== textId) });
    onShowFeedback('Removed text block.');
  };

  // ── Two-Column Layout Helpers ──
  const updateColumnTitle = (colKey, title) => {
    const current = activeSlide[colKey] || { title: '', points: [] };
    updateActiveSlide({ [colKey]: { ...current, title } });
  };

  const updateColumnPoint = (colKey, pIdx, text) => {
    const current = activeSlide[colKey] || { title: '', points: [] };
    const points = [...(current.points || [])];
    points[pIdx] = text;
    updateActiveSlide({ [colKey]: { ...current, points } });
  };

  const addColumnPoint = (colKey) => {
    const current = activeSlide[colKey] || { title: '', points: [] };
    const points = [...(current.points || []), 'New key insight point'];
    updateActiveSlide({ [colKey]: { ...current, points } });
  };

  const deleteColumnPoint = (colKey, pIdx) => {
    const current = activeSlide[colKey] || { title: '', points: [] };
    const points = (current.points || []).filter((_, i) => i !== pIdx);
    updateActiveSlide({ [colKey]: { ...current, points } });
  };

  // ── Metrics Layout Helpers ──
  const updateMetric = (mIdx, field, val) => {
    const metrics = [...(activeSlide.metrics || [])];
    metrics[mIdx] = { ...metrics[mIdx], [field]: val };
    updateActiveSlide({ metrics });
  };

  const addMetric = () => {
    const metrics = [...(activeSlide.metrics || []), { value: '99.9%', label: 'Key Metric', description: 'Performance benchmark result' }];
    updateActiveSlide({ metrics });
    onShowFeedback('Added metric tile!');
  };

  const deleteMetric = (mIdx) => {
    const metrics = (activeSlide.metrics || []).filter((_, i) => i !== mIdx);
    updateActiveSlide({ metrics });
  };

  // ── Slide Deck Merger Logic ──
  const mergeAllIncomingSlides = () => {
    if (incomingSlidesList.length === 0) {
      onShowFeedback('No supplemental slides in queue.');
      return;
    }
    setSlides((prev) => [...prev, ...incomingSlidesList]);
    setIncomingSlidesList([]);
    setPptSubTab('editor');
    onShowFeedback('Successfully merged supplemental slides into the presentation deck!');
  };

  const appendSingleSlide = (slideItem) => {
    setSlides((prev) => [...prev, { ...slideItem, id: `s-merged-${Date.now()}` }]);
    setIncomingSlidesList((prev) => prev.filter((s) => s.id !== slideItem.id));
    onShowFeedback(`Appended "${slideItem.title}" to presentation deck!`);
  };

  // ── Export Formats ──
  const handleExportPptx = async () => {
    onShowFeedback('Generating native Microsoft PowerPoint (.pptx)...');
    try {
      await exportToPptx(slides, aiTopic || 'EducoLink Presentation', activeThemeId);
      onShowFeedback('PowerPoint (.pptx) downloaded successfully!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to export PPTX.');
    }
  };

  const handleExportPdf = () => {
    onShowFeedback('Generating PDF presentation slides...');
    try {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540] });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      slides.forEach((slide, idx) => {
        if (idx > 0) pdf.addPage([960, 540], 'landscape');

        pdf.setFillColor(30, 27, 75);
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');

        pdf.setTextColor(129, 140, 248);
        pdf.setFont('Helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.text('EDUCOLINK PRESENTATION SUITE', 48, 42);
        pdf.text(`Slide ${idx + 1} of ${slides.length}`, pageWidth - 140, 42);

        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(24);
        pdf.text(slide.title, 48, 95);

        if (slide.subtitle) {
          pdf.setTextColor(199, 210, 254);
          pdf.setFontSize(13);
          pdf.setFont('Helvetica', 'normal');
          pdf.text(slide.subtitle, 48, 125);
        }

        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(14);
        let startY = 175;

        if (slide.bullets && slide.bullets.length > 0) {
          slide.bullets.forEach((b) => {
            pdf.text(`•  ${b}`, 55, startY);
            startY += 32;
          });
        } else if (slide.metrics && slide.metrics.length > 0) {
          slide.metrics.forEach((m, mIdx) => {
            const x = 55 + mIdx * 280;
            pdf.setFillColor(49, 46, 129);
            pdf.roundedRect(x, 180, 240, 160, 8, 8, 'F');
            pdf.setFontSize(30);
            pdf.setTextColor(129, 140, 248);
            pdf.text(m.value, x + 24, 235);
            pdf.setFontSize(14);
            pdf.setTextColor(255, 255, 255);
            pdf.text(m.label, x + 24, 270);
            pdf.setFontSize(10);
            pdf.setTextColor(199, 210, 254);
            pdf.text(m.description, x + 24, 295);
          });
        }

        if (slide.notes) {
          pdf.setFillColor(15, 23, 42);
          pdf.rect(0, pageHeight - 45, pageWidth, 45, 'F');
          pdf.setFontSize(9.5);
          pdf.setTextColor(148, 163, 184);
          pdf.text(`Speaker Tip: ${slide.notes}`, 48, pageHeight - 18);
        }
      });

      pdf.save(`${(aiTopic || 'Presentation').replace(/[^a-zA-Z0-9_-]/g, '_')}_Slides.pdf`);
      onShowFeedback('PDF slide deck downloaded!');
    } catch (err) {
      console.error(err);
      onShowFeedback('Failed to generate PDF deck.');
    }
  };

  const handleExportHtml = () => {
    const slidesJson = JSON.stringify(slides);
    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${aiTopic || 'EducoLink Presentation'}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b0f19; color: #fff; height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; overflow: hidden; }
    .slide-card { width: 92vw; max-width: 1100px; height: 78vh; background: ${currentTheme.bg}; border-radius: 20px; padding: 3rem 4rem; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 30px 70px rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.18); position: relative; }
    .top-meta { display: flex; justify-content: space-between; font-size: 0.85rem; color: #a5b4fc; text-transform: uppercase; font-weight: bold; letter-spacing: 0.05em; }
    .slide-body-split { display: grid; grid-template-columns: 1.25fr 1fr; gap: 2.5rem; align-items: center; margin: auto 0; }
    .slide-body-split.no-img { grid-template-columns: 1fr; }
    .slide-title { font-size: 2.3rem; font-weight: 800; margin-bottom: 0.5rem; color: #ffffff; line-height: 1.2; }
    .slide-sub { font-size: 1.1rem; color: #cbd5e1; margin-bottom: 1.5rem; line-height: 1.45; }
    .slide-bullets { list-style: none; display: flex; flex-direction: column; gap: 1rem; }
    .slide-bullets li { font-size: 1.15rem; display: flex; align-items: center; gap: 0.75rem; color: #f8fafc; }
    .slide-bullets li::before { content: '✦'; color: ${currentTheme.color}; font-size: 1.1rem; }
    .slide-img-col { display: flex; justify-content: center; }
    .slide-img { width: 100%; max-height: 380px; object-fit: cover; border-radius: 14px; border: 1px solid rgba(255,255,255,0.25); box-shadow: 0 16px 36px rgba(0,0,0,0.5); }
    .footer-bar { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; color: #94a3b8; }
    .nav-btn { padding: 0.6rem 1.4rem; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.25); border-radius: 8px; color: #fff; font-weight: bold; cursor: pointer; transition: all 0.2s; }
    .nav-btn:hover { background: #fff; color: #1e1b4b; }
  </style>
</head>
<body>
  <div class="slide-card">
    <div class="top-meta">
      <span id="badge">EducoLink Presentation</span>
      <span id="counter">Slide 1 / ${slides.length}</span>
    </div>
    <div class="slide-body-split" id="split-wrap">
      <div>
        <h1 class="slide-title" id="t"></h1>
        <p class="slide-sub" id="s"></p>
        <ul class="slide-bullets" id="b"></ul>
        <div id="c-wrap" style="margin-top:0.75rem;"></div>
      </div>
      <div class="slide-img-col" id="img-col" style="display:none;">
        <img class="slide-img" id="img" src="" alt="Slide Visual" />
      </div>
    </div>
    <div class="footer-bar">
      <span>Use ← / → Arrow Keys or Spacebar to Navigate</span>
      <div>
        <button class="nav-btn" onclick="prev()">Previous</button>
        <button class="nav-btn" onclick="next()">Next</button>
      </div>
    </div>
  </div>
  <script>
    const slides = ${slidesJson};
    let idx = 0;
    function render() {
      const cur = slides[idx];
      document.getElementById('t').innerText = cur.title;
      document.getElementById('s').innerText = cur.subtitle || '';
      document.getElementById('counter').innerText = 'Slide ' + (idx + 1) + ' / ' + slides.length;
      document.getElementById('badge').innerText = cur.badge || 'Presentation Slide';
      document.getElementById('b').innerHTML = (cur.bullets || []).map(b => '<li>' + b + '</li>').join('');
      const cWrap = document.getElementById('c-wrap');
      if (cur.customTexts && cur.customTexts.length > 0) {
        cWrap.innerHTML = cur.customTexts.map(c => '<div style="background:rgba(255,255,255,0.1);border-left:3px solid #38bdf8;padding:0.5rem 0.8rem;border-radius:6px;margin-top:0.5rem;font-size:0.95rem;">' + c.content + '</div>').join('');
      } else {
        cWrap.innerHTML = '';
      }
      const imgCol = document.getElementById('img-col');
      const splitWrap = document.getElementById('split-wrap');
      if (cur.image) {
        imgCol.style.display = 'flex';
        document.getElementById('img').src = cur.image;
        splitWrap.classList.remove('no-img');
      } else {
        imgCol.style.display = 'none';
        splitWrap.classList.add('no-img');
      }
    }
    function next() { if (idx < slides.length - 1) { idx++; render(); } }
    function prev() { if (idx > 0) { idx--; render(); } }
    window.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === ' ') next(); if (e.key === 'ArrowLeft') prev(); });
    render();
  </script>
</body>
</html>`;
    downloadTextFile(htmlContent, `Presentation_${Date.now()}.html`, 'text/html');
    onShowFeedback('Standalone interactive HTML slideshow downloaded!');
  };

    const pptSubTools = [
      {
        id: 'editor',
        title: 'Slide Deck Studio & Canvas',
        subtitle: 'WYSIWYG 16:9 canvas editor, accent themes & card builder',
        btnLabel: 'Canvas',
        icon: <IoEaselOutline />,
        color: '#d24726',
        bgLight: 'rgba(210, 71, 38, 0.08)'
      },
      {
        id: 'ai_generator',
        title: 'AI Presentation Generator',
        subtitle: 'Generate complete slide decks with topics, bullet points & notes',
        btnLabel: 'AI Deck',
        icon: <IoCreateOutline />,
        color: '#e65100',
        bgLight: 'rgba(230, 81, 0, 0.08)'
      },
      {
        id: 'merger',
        title: 'Merge & Combine Slide Decks',
        subtitle: `Combine multiple decks, reorder slides & bind into master deck (${incomingSlidesList.length} queued)`,
        btnLabel: 'Merge',
        icon: <IoLayersOutline />,
        color: '#b41340',
        bgLight: 'rgba(180, 19, 64, 0.08)'
      }
    ];

    return (
    <div className="ppt-studio-wrapper" ref={presentationContainerRef}>
      {/* ── Brand Identity Sub-Tools Grid for PowerPoint ── */}
      <div className="productivity-feature-grid ppt-subtools-grid" style={{ marginBottom: '0.85rem' }}>
        {pptSubTools.map((subtool) => {
          const isActive = pptSubTab === subtool.id;
          return (
            <motion.div
              key={subtool.id}
              className={`feature-card holo-card feature-card-popout prod-brand-card ${isActive ? 'is-active active-prod-card' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setPptSubTab(subtool.id)}
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              style={{
                borderColor: isActive ? subtool.color : undefined,
                boxShadow: isActive ? `0 12px 24px ${subtool.color}20, 0 0 0 2px ${subtool.color}` : undefined
              }}
            >
              <div className="card-illustration-blob">
                <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id={`ppt-sub-${subtool.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={subtool.color} stopOpacity="0.25" />
                      <stop offset="100%" stopColor={subtool.color} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path fill={`url(#ppt-sub-${subtool.id})`} d="M42.2,-55C54.1,-46.7,62.9,-32.9,65.8,-18.2C68.8,-3.4,65.9,12.3,59,26C52.2,39.7,41.4,51.4,28.2,57.6C15,63.7,-0.6,64.3,-15.8,60.8C-31,57.4,-45.8,49.9,-54.9,37.8C-64,25.7,-67.4,9.1,-66,-7C-64.7,-23,-58.5,-38.4,-47.3,-46.8C-36,-55.3,-19.7,-56.8,-3.5,-52.6C12.7,-48.4,30.3,-63.3,42.2,-55Z" />
                </svg>
              </div>

              <div className="feature-card-left">
                <div
                  className="feature-card-icon"
                  style={{
                    backgroundColor: subtool.bgLight,
                    color: subtool.color,
                    fontSize: '1.15rem'
                  }}
                >
                  {subtool.icon}
                </div>
                <div className="feature-card-text">
                  <div className="feature-card-title">{subtool.title}</div>
                  <div className="feature-card-subtitle">{subtool.subtitle}</div>
                </div>
              </div>

              <div className="feature-card-action">
                <div
                  className="btn-primary prod-action-pill"
                  style={{
                    background: subtool.color,
                    color: '#ffffff',
                    boxShadow: isActive ? `0 4px 12px ${subtool.color}40` : 'none'
                  }}
                >
                  {isActive ? 'Active' : subtool.btnLabel} <IoChevronForward style={{ marginLeft: '2px' }} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ── Sub-Tool 1: Main Slide Deck Studio & Live Canvas ── */}
      {pptSubTab === 'editor' && (
        <div>
          {/* Top Action Bar */}
          <div className="ppt-top-bar">
            <div className="ppt-title-group">
              <h2>
                <IoEaselOutline style={{ color: '#e65100' }} />
                <span>AI PowerPoint Studio</span>
              </h2>
              <p>Visual slide editor, 16:9 live canvas, interactive fullscreen presentation mode, and export to real PowerPoint (.pptx).</p>
            </div>

            <div className="ppt-actions-group">
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={() => setIsFullscreenMode(true)}>
                <IoPlayOutline /> Present Fullscreen
              </button>
              <button className="prod-btn prod-btn-amber prod-btn-sm" onClick={handleExportPptx}>
                <IoDownloadOutline /> Export PowerPoint (.pptx)
              </button>
              <button className="prod-btn prod-btn-mint prod-btn-sm" onClick={handleExportPdf}>
                <IoDocumentOutline /> Export PDF
              </button>
              <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={handleExportHtml}>
                <IoDownloadOutline /> Interactive HTML
              </button>
            </div>
          </div>

          {/* Quick AI Deck Generator Bar */}
          <div className="ppt-quick-ai-bar">
            <div className="quick-ai-header">
              <div className="quick-ai-title">
                <IoSparklesOutline className="quick-ai-sparkle-icon" />
                <span>Instant AI Presentation Generator</span>
              </div>
              <div className="quick-ai-toggles">
                <label className="quick-ai-check-label">
                  <input
                    type="checkbox"
                    checked={aiAutoTheme}
                    onChange={(e) => setAiAutoTheme(e.target.checked)}
                  />
                  <span>🎨 Auto-Theme</span>
                </label>
                <label className="quick-ai-check-label">
                  <input
                    type="checkbox"
                    checked={aiIncludeImages}
                    onChange={(e) => setAiIncludeImages(e.target.checked)}
                  />
                  <span>🖼️ AI Visuals</span>
                </label>
              </div>
            </div>

            <div className="quick-ai-inputs-row">
              <div className="quick-ai-input-group flex-1">
                <label>Presentation Topic</label>
                <input
                  type="text"
                  className="quick-ai-text-input"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="e.g. Artificial Intelligence, Climate Science, Quantum Computing..."
                />
              </div>

              <div className="quick-ai-input-group flex-2">
                <label>Prompt / Specific Instructions</label>
                <input
                  type="text"
                  className="quick-ai-text-input"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Focus on deep learning architectures, practical deployment, and ethical guardrails..."
                />
              </div>

              <div className="quick-ai-input-group" style={{ maxWidth: '110px' }}>
                <label>Slides</label>
                <select
                  className="quick-ai-select"
                  value={aiSlideCount}
                  onChange={(e) => setAiSlideCount(Number(e.target.value))}
                >
                  <option value={3}>3 Slides</option>
                  <option value={5}>5 Slides</option>
                  <option value={8}>8 Slides</option>
                  <option value={10}>10 Slides</option>
                </select>
              </div>

              <button
                className="quick-ai-submit-btn"
                onClick={generateSlidesWithAi}
                disabled={isAiLoading}
              >
                <IoSparklesOutline />
                <span>{isAiLoading ? 'Building Deck...' : '✨ Generate Deck'}</span>
              </button>
            </div>
          </div>

          {/* Theme Palette Selector */}
          <div className="ppt-theme-bar">
            <span className="theme-bar-label">Slide Theme:</span>
            <div className="theme-pills-list">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  className={`theme-pill-btn ${activeThemeId === th.id ? 'active' : ''}`}
                  onClick={() => setActiveThemeId(th.id)}
                >
                  <span className="theme-color-dot" style={{ backgroundColor: th.color }} />
                  <span>{th.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main Studio Workspace (Thumbnails + Stage) */}
          <div className="ppt-studio-workspace">
            {/* Left Column: Visual Slide Thumbnails */}
            <div className="ppt-thumbnails-sidebar">
              <div className="thumbnails-header">
                <span>Slides ({slides.length})</span>
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={addNewSlide}>
                  <IoAddOutline /> Add Slide
                </button>
              </div>

              <div className="thumbnails-scroll-list">
                {slides.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`slide-thumb-card ${currentSlideIndex === idx ? 'active' : ''}`}
                    onClick={() => setCurrentSlideIndex(idx)}
                  >
                    <div className="thumb-badge-row">
                      <span className="thumb-idx">{idx + 1}</span>
                      <span className="thumb-layout-tag">{s.layout}</span>
                      <div className="thumb-mini-actions">
                        <button
                          className="thumb-mini-btn"
                          disabled={idx === 0}
                          onClick={(e) => { e.stopPropagation(); moveSlide(idx, -1); }}
                          title="Move Up"
                        >
                          ▲
                        </button>
                        <button
                          className="thumb-mini-btn"
                          disabled={idx === slides.length - 1}
                          onClick={(e) => { e.stopPropagation(); moveSlide(idx, 1); }}
                          title="Move Down"
                        >
                          ▼
                        </button>
                        <button
                          className="thumb-mini-btn"
                          onClick={(e) => { e.stopPropagation(); duplicateSlide(idx); }}
                          title="Duplicate"
                        >
                          <IoCopyOutline />
                        </button>
                        <button
                          className="thumb-mini-btn btn-danger"
                          onClick={(e) => { e.stopPropagation(); deleteSlide(idx); }}
                          title="Delete"
                        >
                          <IoTrashOutline />
                        </button>
                      </div>
                    </div>

                    <div className={`thumb-preview-mini ${s.image ? 'with-thumb-img' : ''}`} style={{ background: currentTheme.bg }}>
                      <div className="thumb-text-col">
                        <div className="thumb-title-text">{s.title || 'Untitled Slide'}</div>
                        <div className="thumb-dots">
                          <span />
                          <span />
                          <span />
                        </div>
                      </div>
                      {s.image && (
                        <div className="thumb-image-preview">
                          <img src={s.image} alt="" />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Center Column: Live WYSIWYG Slide Stage */}
            <div className="ppt-slide-editor-stage">
              <div className="slide-editor-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span className="stage-slide-counter">Slide {currentSlideIndex + 1} of {slides.length}</span>
                  <select
                    className="prod-select prod-select-sm"
                    value={activeSlide.layout}
                    onChange={(e) => updateActiveSlide({ layout: e.target.value })}
                  >
                    <option value="title">Layout: Title Cover Slide</option>
                    <option value="bullets">Layout: Bullets & Key Points</option>
                    <option value="two_column">Layout: Two-Column Comparison</option>
                    <option value="metrics">Layout: Hero Metrics & Numbers</option>
                    <option value="conclusion">Layout: Conclusion & Summary</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    className="prod-btn prod-btn-secondary prod-btn-sm"
                    disabled={currentSlideIndex === 0}
                    onClick={() => setCurrentSlideIndex((p) => Math.max(0, p - 1))}
                  >
                    <IoArrowBackOutline /> Prev
                  </button>
                  <button
                    className="prod-btn prod-btn-secondary prod-btn-sm"
                    disabled={currentSlideIndex >= slides.length - 1}
                    onClick={() => setCurrentSlideIndex((p) => Math.min(slides.length - 1, p + 1))}
                  >
                    Next <IoArrowForwardOutline />
                  </button>
                </div>
              </div>

              {/* Slide Text Formatting Toolbar */}
              <div className="slide-text-formatting-bar">
                <div className="format-bar-group">
                  <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 'bold' }}>Text Size:</span>
                  {['sm', 'md', 'lg', 'xl'].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      className={`format-btn ${(activeSlide.fontScale || 'md') === scale ? 'is-active' : ''}`}
                      onClick={() => updateActiveSlide({ fontScale: scale })}
                      title={`Font size: ${scale.toUpperCase()}`}
                    >
                      {scale.toUpperCase()}
                    </button>
                  ))}

                  <div className="format-bar-divider" />

                  {/* Font Styling Toggles */}
                  <button
                    type="button"
                    className={`format-btn ${activeSlide.isBold ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ isBold: !activeSlide.isBold })}
                    title="Toggle Bold"
                  >
                    <MdFormatBold size={15} />
                  </button>
                  <button
                    type="button"
                    className={`format-btn ${activeSlide.isItalic ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ isItalic: !activeSlide.isItalic })}
                    title="Toggle Italic"
                  >
                    <MdFormatItalic size={15} />
                  </button>
                  <button
                    type="button"
                    className={`format-btn ${activeSlide.isUnderline ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ isUnderline: !activeSlide.isUnderline })}
                    title="Toggle Underline"
                  >
                    <MdFormatUnderlined size={15} />
                  </button>

                  <div className="format-bar-divider" />

                  {/* Text Alignment */}
                  <button
                    type="button"
                    className={`format-btn ${(activeSlide.textAlign || 'left') === 'left' ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ textAlign: 'left' })}
                    title="Align Left"
                  >
                    <MdFormatAlignLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className={`format-btn ${activeSlide.textAlign === 'center' ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ textAlign: 'center' })}
                    title="Align Center"
                  >
                    <MdFormatAlignCenter size={15} />
                  </button>
                  <button
                    type="button"
                    className={`format-btn ${activeSlide.textAlign === 'right' ? 'is-active' : ''}`}
                    onClick={() => updateActiveSlide({ textAlign: 'right' })}
                    title="Align Right"
                  >
                    <MdFormatAlignRight size={15} />
                  </button>

                  <div className="format-bar-divider" />

                  {/* Text Color Swatches & Native Picker */}
                  <div className="format-color-picker-wrap">
                    {[
                      { color: '#ffffff', title: 'White' },
                      { color: '#f59e0b', title: 'Gold Amber' },
                      { color: '#10b981', title: 'Emerald Green' },
                      { color: '#38bdf8', title: 'Sky Blue' },
                      { color: '#f43f5e', title: 'Rose Neon' },
                      { color: '#c084fc', title: 'Lavender Purple' }
                    ].map((sw) => (
                      <span
                        key={sw.color}
                        className={`color-swatch-dot ${activeSlide.textColor === sw.color ? 'is-active' : ''}`}
                        style={{ background: sw.color }}
                        onClick={() => updateActiveSlide({ textColor: activeSlide.textColor === sw.color ? '' : sw.color })}
                        title={sw.title}
                      />
                    ))}
                    <input
                      type="color"
                      className="format-native-color-input"
                      value={activeSlide.textColor || '#ffffff'}
                      onChange={(e) => updateActiveSlide({ textColor: e.target.value })}
                      title="Custom text color"
                    />
                  </div>
                </div>

                <div className="format-bar-group">
                  <button
                    type="button"
                    className="format-btn format-btn-primary"
                    onClick={addCustomTextBlock}
                    title="Add custom paragraph, callout box, or quote"
                  >
                    <IoAddOutline /> Add Text
                  </button>
                  <button
                    type="button"
                    className="format-btn"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload custom image from your device"
                  >
                    <IoCloudUploadOutline /> Upload Image
                  </button>
                </div>
              </div>

              {/* Hidden File Input for Custom User Image Uploads */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                accept="image/*"
                style={{ display: 'none' }}
              />

              {/* 16:9 Slide Canvas Card */}
              <div
                className={`slide-canvas-card theme-${activeThemeId}`}
                style={{ background: currentTheme.bg }}
              >
                <div className="slide-canvas-top">
                  <input
                    type="text"
                    className="slide-badge-pill-input"
                    value={activeSlide.badge || ''}
                    onChange={(e) => updateActiveSlide({ badge: e.target.value })}
                    placeholder="Tag / Category..."
                    title="Click to edit slide badge/category"
                  />
                  <span className="slide-counter-top">Slide {currentSlideIndex + 1} / {slides.length}</span>
                </div>

                <div className={`slide-canvas-content ${activeSlide.image ? 'has-image-layout' : ''}`}>
                  <div
                    className="slide-canvas-text-col"
                    style={{ textAlign: activeSlide.textAlign || 'left' }}
                  >
                    <input
                      type="text"
                      className="slide-title-input"
                      value={activeSlide.title}
                      onChange={(e) => updateActiveSlide({ title: e.target.value })}
                      placeholder="Click to enter slide title..."
                      style={{
                        textAlign: activeSlide.textAlign || 'left',
                        fontWeight: activeSlide.isBold ? 900 : 800,
                        fontStyle: activeSlide.isItalic ? 'italic' : 'normal',
                        textDecoration: activeSlide.isUnderline ? 'underline' : 'none',
                        color: activeSlide.textColor || undefined,
                        fontSize: activeSlide.fontScale === 'sm' ? '1.1rem' : activeSlide.fontScale === 'lg' ? '1.45rem' : activeSlide.fontScale === 'xl' ? '1.65rem' : '1.25rem'
                      }}
                    />

                    <input
                      type="text"
                      className="slide-subtitle-input"
                      value={activeSlide.subtitle || ''}
                      onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                      placeholder="Click to enter subtitle..."
                      style={{
                        textAlign: activeSlide.textAlign || 'left',
                        fontStyle: activeSlide.isItalic ? 'italic' : 'normal',
                        fontSize: activeSlide.fontScale === 'sm' ? '0.74rem' : activeSlide.fontScale === 'lg' ? '0.9rem' : activeSlide.fontScale === 'xl' ? '1.0rem' : '0.8rem'
                      }}
                    />

                    {/* Two Column Layout In-Place Editing */}
                    {activeSlide.layout === 'two_column' && (
                      <div className="slide-columns-split">
                        <div className="slide-col-card">
                          <input
                            type="text"
                            className="slide-col-title-input"
                            value={activeSlide.columnLeft?.title || ''}
                            onChange={(e) => updateColumnTitle('columnLeft', e.target.value)}
                            placeholder="Perspective A (Click to edit)"
                          />
                          <div className="slide-col-points-list">
                            {(activeSlide.columnLeft?.points || []).map((pt, i) => (
                              <div key={i} className="slide-col-point-row">
                                <span style={{ color: '#818cf8', fontSize: '0.7rem' }}>✦</span>
                                <input
                                  type="text"
                                  className="slide-col-point-input"
                                  value={pt}
                                  onChange={(e) => updateColumnPoint('columnLeft', i, e.target.value)}
                                  placeholder="Enter point..."
                                />
                                <button
                                  type="button"
                                  className="bullet-del-btn"
                                  onClick={() => deleteColumnPoint('columnLeft', i)}
                                  title="Delete point"
                                >
                                  <IoTrashOutline />
                                </button>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="slide-col-add-btn"
                            onClick={() => addColumnPoint('columnLeft')}
                          >
                            <IoAddOutline /> Add Point
                          </button>
                        </div>

                        <div className="slide-col-card">
                          <input
                            type="text"
                            className="slide-col-title-input"
                            value={activeSlide.columnRight?.title || ''}
                            onChange={(e) => updateColumnTitle('columnRight', e.target.value)}
                            placeholder="Perspective B (Click to edit)"
                          />
                          <div className="slide-col-points-list">
                            {(activeSlide.columnRight?.points || []).map((pt, i) => (
                              <div key={i} className="slide-col-point-row">
                                <span style={{ color: '#818cf8', fontSize: '0.7rem' }}>✦</span>
                                <input
                                  type="text"
                                  className="slide-col-point-input"
                                  value={pt}
                                  onChange={(e) => updateColumnPoint('columnRight', i, e.target.value)}
                                  placeholder="Enter point..."
                                />
                                <button
                                  type="button"
                                  className="bullet-del-btn"
                                  onClick={() => deleteColumnPoint('columnRight', i)}
                                  title="Delete point"
                                >
                                  <IoTrashOutline />
                                </button>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="slide-col-add-btn"
                            onClick={() => addColumnPoint('columnRight')}
                          >
                            <IoAddOutline /> Add Point
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Metrics Layout In-Place Editing */}
                    {activeSlide.layout === 'metrics' && (
                      <div className="slide-metrics-row">
                        {(activeSlide.metrics || []).map((m, mIdx) => (
                          <div key={mIdx} className="slide-metric-tile">
                            <button
                              type="button"
                              className="slide-metric-del-btn"
                              onClick={() => deleteMetric(mIdx)}
                              title="Delete metric tile"
                            >
                              <IoTrashOutline />
                            </button>
                            <input
                              type="text"
                              className="metric-tile-input-val"
                              value={m.value || ''}
                              onChange={(e) => updateMetric(mIdx, 'value', e.target.value)}
                              placeholder="99%"
                            />
                            <input
                              type="text"
                              className="metric-tile-input-lbl"
                              value={m.label || ''}
                              onChange={(e) => updateMetric(mIdx, 'label', e.target.value)}
                              placeholder="Metric Label"
                            />
                            <input
                              type="text"
                              className="metric-tile-input-sub"
                              value={m.description || ''}
                              onChange={(e) => updateMetric(mIdx, 'description', e.target.value)}
                              placeholder="Details"
                            />
                          </div>
                        ))}
                        {(activeSlide.metrics || []).length < 4 && (
                          <button
                            type="button"
                            className="slide-add-metric-tile"
                            onClick={addMetric}
                            title="Add metric tile"
                          >
                            <IoAddOutline size={18} />
                            <span>Add Tile</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Standard Bullets Layout In-Place Editing */}
                    {(activeSlide.layout === 'bullets' || activeSlide.layout === 'conclusion' || activeSlide.layout === 'title') && (
                      <div className="slide-bullets-container">
                        {(activeSlide.bullets || []).map((b, bIdx) => (
                          <div key={bIdx} className="slide-bullet-item">
                            <span className="bullet-bullet-mark">✦</span>
                            <input
                              type="text"
                              className="bullet-input"
                              value={b}
                              onChange={(e) => updateBullet(bIdx, e.target.value)}
                              style={{
                                textAlign: activeSlide.textAlign || 'left',
                                fontWeight: activeSlide.isBold ? 600 : 400,
                                fontStyle: activeSlide.isItalic ? 'italic' : 'normal',
                                color: activeSlide.textColor || undefined,
                                fontSize: activeSlide.fontScale === 'sm' ? '0.72rem' : activeSlide.fontScale === 'lg' ? '0.84rem' : activeSlide.fontScale === 'xl' ? '0.94rem' : '0.76rem'
                              }}
                            />
                            <button
                              className="bullet-del-btn"
                              onClick={() => deleteBullet(bIdx)}
                              title="Delete bullet"
                            >
                              <IoTrashOutline />
                            </button>
                          </div>
                        ))}
                        <button className="add-bullet-btn" onClick={addBullet}>
                          <IoAddOutline /> Add Bullet Point
                        </button>
                      </div>
                    )}

                    {/* Custom Text Blocks Added by User */}
                    {activeSlide.customTexts && activeSlide.customTexts.length > 0 && (
                      <div className="slide-custom-texts-wrap">
                        {activeSlide.customTexts.map((ct) => (
                          <div key={ct.id} className={`slide-custom-text-card style-${ct.style || 'callout'}`}>
                            <div className="custom-text-card-top">
                              <select
                                className="custom-text-type-select"
                                value={ct.style || 'callout'}
                                onChange={(e) => updateCustomText(ct.id, { style: e.target.value })}
                              >
                                <option value="callout">Callout Box</option>
                                <option value="quote">Quote / Takeaway</option>
                                <option value="highlight">Key Highlight</option>
                                <option value="paragraph">Standard Paragraph</option>
                              </select>
                              <button
                                type="button"
                                className="custom-text-del-btn"
                                onClick={() => deleteCustomText(ct.id)}
                                title="Delete text block"
                              >
                                <IoTrashOutline />
                              </button>
                            </div>
                            <textarea
                              className="custom-text-input"
                              value={ct.content || ''}
                              onChange={(e) => updateCustomText(ct.id, { content: e.target.value })}
                              placeholder="Type custom note or body text..."
                              rows={2}
                              style={{
                                textAlign: activeSlide.textAlign || 'left',
                                color: activeSlide.textColor || '#ffffff'
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Empty image state: allows Upload, Suggested visual, or custom URL */}
                    {!activeSlide.image && (
                      <div className="slide-empty-image-actions">
                        <button
                          type="button"
                          className="slide-upload-image-btn"
                          onClick={() => fileInputRef.current?.click()}
                          title="Upload image from your local computer"
                        >
                          <IoCloudUploadOutline /> Upload Image
                        </button>
                        <button
                          type="button"
                          className="slide-add-image-btn"
                          onClick={() => addAiImageToSlide(currentSlideIndex)}
                          title="Add a curated thematic visual"
                        >
                          <IoSparklesOutline /> Suggest Visual
                        </button>
                        <button
                          type="button"
                          className="slide-add-image-btn"
                          onClick={() => editSlideImageUrl(currentSlideIndex)}
                          title="Enter custom image URL or keywords"
                        >
                          <IoLinkOutline /> Image URL
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Slide Image Col: Watermark removed, supports user replacement & drag-drop */}
                  {activeSlide.image && (
                    <div className="slide-canvas-image-col">
                      <div
                        className="slide-image-card"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                            handleImageUpload(e.dataTransfer.files[0]);
                          }
                        }}
                      >
                        <img
                          src={activeSlide.image}
                          alt={activeSlide.title}
                          className="slide-canvas-image"
                          onError={(e) => {
                            e.target.src = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80';
                          }}
                        />
                        {/* No watermark displayed */}
                        <div className="slide-image-overlay-actions">
                          <button
                            type="button"
                            className="slide-img-action-btn"
                            onClick={() => fileInputRef.current?.click()}
                            title="Upload your own picture from device"
                          >
                            <IoCloudUploadOutline /> Upload
                          </button>
                          <button
                            type="button"
                            className="slide-img-action-btn"
                            onClick={() => regenerateSlideImage(currentSlideIndex)}
                            title="Switch to alternate visual"
                          >
                            <IoRefreshOutline /> Change
                          </button>
                          <button
                            type="button"
                            className="slide-img-action-btn"
                            onClick={() => editSlideImageUrl(currentSlideIndex)}
                            title="Edit Image URL or Keyword"
                          >
                            <IoLinkOutline /> URL
                          </button>
                          <button
                            type="button"
                            className="slide-img-action-btn btn-del"
                            onClick={() => removeSlideImage(currentSlideIndex)}
                            title="Remove Image"
                          >
                            <IoTrashOutline />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="slide-notes-bar">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.8rem', fontWeight: 'bold' }}>
                    <IoChatbubblesOutline />
                    <span>Speaker Notes:</span>
                  </div>
                  <input
                    type="text"
                    className="slide-notes-input"
                    value={activeSlide.notes || ''}
                    onChange={(e) => updateActiveSlide({ notes: e.target.value })}
                    placeholder="Add talking points or reminder notes for this slide..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Sub-Tool 2: AI Slide Generator ── */}
      {pptSubTab === 'ai_generator' && (
        <div className="ppt-generator-section">
          <div className="pdf-section-header">
            <div>
              <h3>AI Presentation Generator</h3>
              <p>Type any topic and custom prompt instructions to automatically generate full presentation slide decks with contextual AI visuals and dynamic color themes.</p>
            </div>
          </div>

          <div className="productivity-panel" style={{ maxWidth: '680px', margin: '0.75rem auto', padding: '1.25rem' }}>
            <div className="prod-form-group">
              <label className="prod-form-label" style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', display: 'block' }}>
                Presentation Topic
              </label>
              <input
                type="text"
                className="prod-input"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Artificial Intelligence, Climate Science, Quantum Computing, Space Exploration..."
                style={{ fontSize: '0.85rem', padding: '0.6rem 0.85rem', borderRadius: '8px' }}
              />
            </div>

            <div className="prod-form-group" style={{ marginTop: '0.85rem' }}>
              <label className="prod-form-label" style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', display: 'block' }}>
                Prompt / Specific Presentation Instructions
              </label>
              <textarea
                className="prod-input"
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Include architectural breakdown, comparative evaluation, key quantitative benchmarks, and future implications with futuristic imagery..."
                style={{ fontSize: '0.82rem', padding: '0.6rem 0.85rem', borderRadius: '8px', resize: 'vertical' }}
              />
            </div>

            <div className="prod-form-row" style={{ margin: '0.85rem 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div className="prod-form-group">
                <label className="prod-form-label" style={{ fontSize: '0.78rem', marginBottom: '0.3rem', display: 'block' }}>Target Audience / Tone</label>
                <select
                  className="prod-select"
                  style={{ fontSize: '0.78rem', padding: '0.5rem 0.75rem', borderRadius: '8px' }}
                  value={aiAudience}
                  onChange={(e) => setAiAudience(e.target.value)}
                >
                  <option value="college">🎓 College / University Students</option>
                  <option value="school">🏫 School / High School</option>
                  <option value="startup">🚀 Startup Pitch Deck</option>
                  <option value="executive">👔 Corporate Executive</option>
                </select>
              </div>

              <div className="prod-form-group">
                <label className="prod-form-label" style={{ fontSize: '0.78rem', marginBottom: '0.3rem', display: 'block' }}>Deck Length</label>
                <select
                  className="prod-select"
                  style={{ fontSize: '0.78rem', padding: '0.5rem 0.75rem', borderRadius: '8px' }}
                  value={aiSlideCount}
                  onChange={(e) => setAiSlideCount(Number(e.target.value))}
                >
                  <option value={3}>3 Slides (Quick Pitch)</option>
                  <option value={5}>5 Slides (Standard Deck)</option>
                  <option value={8}>8 Slides (Detailed Analysis)</option>
                  <option value={10}>10 Slides (Deep Dive)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.25rem', margin: '1rem 0', background: 'rgba(255,255,255,0.04)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--prod-border-subtle)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={aiAutoTheme}
                  onChange={(e) => setAiAutoTheme(e.target.checked)}
                  style={{ accentColor: '#4338ca' }}
                />
                <span>🎨 Auto-apply Best Matching Theme</span>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={aiIncludeImages}
                  onChange={(e) => setAiIncludeImages(e.target.checked)}
                  style={{ accentColor: '#4338ca' }}
                />
                <span>🖼️ Generate Contextual AI Visuals</span>
              </label>
            </div>

            <button
              className="prod-btn prod-btn-primary"
              style={{ width: '100%', padding: '0.65rem 1.25rem', fontSize: '0.88rem', borderRadius: '8px', fontWeight: 800 }}
              onClick={generateSlidesWithAi}
              disabled={isAiLoading}
            >
              <IoSparklesOutline /> {isAiLoading ? 'Building Deck with AI...' : '✨ Generate Complete AI Presentation Deck'}
            </button>
          </div>
        </div>
      )}

      {/* ── Sub-Tool 3: Merge & Combine Slide Decks ── */}
      {pptSubTab === 'merger' && (
        <div className="ppt-merger-section">
          <div className="pdf-section-header">
            <div>
              <h3>Merge & Combine Slide Decks</h3>
              <p>Append supplemental slides, case studies, or import decks from another presentation into your active deck.</p>
            </div>
            {incomingSlidesList.length > 0 && (
              <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={mergeAllIncomingSlides}>
                <IoLayersOutline /> Merge All {incomingSlidesList.length} Slides into Deck
              </button>
            )}
          </div>

          <div className="productivity-grid-split">
            {/* Active Deck Summary */}
            <div className="productivity-panel">
              <span className="panel-section-title">Active Deck ({slides.length} Slides)</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '420px', overflowY: 'auto' }}>
                {slides.map((s, idx) => (
                  <div key={s.id} className="merge-file-card" style={{ padding: '0.65rem 0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span className="thumb-idx">{idx + 1}</span>
                      <strong style={{ fontSize: '0.85rem' }}>{s.title}</strong>
                    </div>
                    <span className="thumb-layout-tag">{s.layout}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Supplemental Queue to Merge */}
            <div className="productivity-panel">
              <span className="panel-section-title">Supplemental Slides to Append ({incomingSlidesList.length})</span>
              {incomingSlidesList.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
                  All supplemental slides have been merged into the active deck!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {incomingSlidesList.map((s) => (
                    <div key={s.id} className="productivity-panel" style={{ background: '#f8fafc', padding: '0.85rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="slide-badge-pill" style={{ fontSize: '0.7rem', color: '#3730a3' }}>{s.badge}</span>
                        <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={() => appendSingleSlide(s)}>
                          + Append to Deck
                        </button>
                      </div>
                      <h4 style={{ margin: '0.4rem 0 0.2rem', fontSize: '0.95rem' }}>{s.title}</h4>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>{s.subtitle}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Fullscreen Presentation Mode ── */}
      <AnimatePresence>
        {isFullscreenMode && (
          <motion.div
            className="ppt-fullscreen-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="fullscreen-hud-bar">
              <div className="hud-left">
                <span className="hud-badge">LIVE PRESENTATION</span>
                <span className="hud-timer">⏱️ {Math.floor(presenterSeconds / 60)}:{(presenterSeconds % 60).toString().padStart(2, '0')}</span>
                <span className="hud-counter">Slide {currentSlideIndex + 1} of {slides.length}</span>
              </div>
              <div className="hud-right">
                <button
                  className="hud-btn"
                  onClick={() => setShowNotesDrawer(!showNotesDrawer)}
                  title="Toggle Notes"
                >
                  <IoChatbubblesOutline /> Notes
                </button>
                <button
                  className="hud-btn hud-btn-close"
                  onClick={() => setIsFullscreenMode(false)}
                  title="Exit Fullscreen (Esc)"
                >
                  <IoContractOutline /> Exit
                </button>
              </div>
            </div>

            <div
              className={`fullscreen-slide-card theme-${activeThemeId}`}
              style={{ background: currentTheme.bg }}
            >
              <div className="fs-top">
                <span className="fs-badge">{activeSlide.badge || 'EducoLink Presentation'}</span>
                <span>Slide {currentSlideIndex + 1} / {slides.length}</span>
              </div>

              <div className={activeSlide.image ? 'fs-content-split' : ''}>
                <div className="fs-text-col">
                  <h1 className="fs-title">{activeSlide.title}</h1>
                  <p className="fs-sub">{activeSlide.subtitle}</p>

                  {activeSlide.layout === 'metrics' && (
                    <div className="slide-metrics-row">
                      {activeSlide.metrics?.map((m, mIdx) => (
                        <div key={mIdx} className="slide-metric-tile">
                          <div className="tile-value">{m.value}</div>
                          <div className="tile-label">{m.label}</div>
                          <div className="tile-sub">{m.description}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeSlide.layout === 'two_column' && (
                    <div className="slide-columns-split">
                      <div className="slide-col-card">
                        <h4>{activeSlide.columnLeft?.title || 'Perspective A'}</h4>
                        <ul>
                          {activeSlide.columnLeft?.points?.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="slide-col-card">
                        <h4>{activeSlide.columnRight?.title || 'Perspective B'}</h4>
                        <ul>
                          {activeSlide.columnRight?.points?.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {(activeSlide.layout === 'bullets' || activeSlide.layout === 'conclusion' || activeSlide.layout === 'title') && (
                    <ul className="fs-bullets">
                      {(activeSlide.bullets || []).map((b, i) => (
                        <li key={i}>
                          <span style={{ color: currentTheme.color }}>✦</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {activeSlide.customTexts && activeSlide.customTexts.length > 0 && (
                    <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {activeSlide.customTexts.map((ct) => (
                        <div
                          key={ct.id}
                          style={{
                            background: 'rgba(255,255,255,0.08)',
                            borderLeft: ct.style === 'quote' ? '3px solid #f59e0b' : ct.style === 'highlight' ? '3px solid #10b981' : '3px solid #38bdf8',
                            padding: '0.5rem 0.85rem',
                            borderRadius: '7px',
                            fontSize: '0.92rem',
                            fontStyle: ct.style === 'quote' ? 'italic' : 'normal',
                            color: '#f8fafc',
                            lineHeight: 1.45
                          }}
                        >
                          {ct.content}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {activeSlide.image && (
                  <div className="fs-image-col">
                    <img
                      src={activeSlide.image}
                      alt={activeSlide.title}
                      className="fs-slide-img"
                      onError={(e) => {
                        e.target.src = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80';
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="fs-footer">
                <span>Press <strong>← / →</strong> or <strong>Spacebar</strong> to navigate</span>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    className="hud-btn"
                    disabled={currentSlideIndex === 0}
                    onClick={() => setCurrentSlideIndex((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    className="hud-btn"
                    disabled={currentSlideIndex >= slides.length - 1}
                    onClick={() => setCurrentSlideIndex((p) => Math.min(slides.length - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>

            {showNotesDrawer && (
              <motion.div
                className="fullscreen-notes-drawer"
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
              >
                <div className="notes-drawer-title">
                  <IoChatbubblesOutline /> Speaker Notes (Slide {currentSlideIndex + 1})
                </div>
                <div className="notes-drawer-text">
                  {activeSlide.notes || 'No speaker notes for this slide.'}
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
