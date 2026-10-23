import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoEaselOutline, IoDownloadOutline,
  IoPlayOutline, IoPauseOutline, IoRefreshOutline, IoArrowBackOutline,
  IoArrowForwardOutline, IoAddOutline, IoTrashOutline, IoCopyOutline,
  IoExpandOutline, IoContractOutline, IoGridOutline, IoCreateOutline,
  IoColorPaletteOutline, IoCheckmarkCircleOutline, IoStatsChartOutline,
  IoChatbubblesOutline, IoLayersOutline, IoDocumentOutline, IoCloudUploadOutline,
  IoChevronForward
} from 'react-icons/io5';
import { jsPDF } from 'jspdf';
import { exportToPptx, downloadTextFile } from '../../utils/exportHelpers';
import { askAiAssistant } from '../../services/api';

const THEMES = [
  { id: 'indigo', label: 'Cosmic Indigo', color: '#4338ca', bg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)', text: '#ffffff' },
  { id: 'dark', label: 'Midnight Obsidian', color: '#0ea5e9', bg: 'linear-gradient(135deg, #090d16 0%, #0f172a 60%, #1e293b 100%)', text: '#ffffff' },
  { id: 'emerald', label: 'Emerald Mint', color: '#10b981', bg: 'linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)', text: '#ffffff' },
  { id: 'sunset', label: 'Sunset Horizon', color: '#f59e0b', bg: 'linear-gradient(135deg, #451a03 0%, #78350f 50%, #b45309 100%)', text: '#ffffff' },
  { id: 'crimson', label: 'Royal Crimson', color: '#f43f5e', bg: 'linear-gradient(135deg, #4c0519 0%, #881337 55%, #9f1239 100%)', text: '#ffffff' },
  { id: 'minimal', label: 'Clean Slate', color: '#4f46e5', bg: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)', text: '#0f172a' }
];

const INITIAL_SLIDES = [
  {
    id: 's-1',
    layout: 'title', // 'title' | 'bullets' | 'two_column' | 'metrics' | 'conclusion'
    title: 'Autonomous Intelligent Systems in Education',
    subtitle: 'Transforming Academic Workflows with Adaptive Pedagogical Architectures',
    badge: 'Keynote Presentation',
    bullets: [],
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
  const [aiTopic, setAiTopic] = useState(initialTopic || 'Quantum Computing and Cryptography');
  const [aiAudience, setAiAudience] = useState('college');
  const [aiSlideCount, setAiSlideCount] = useState(5);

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
    onShowFeedback('Generating presentation slides with AI...');

    const prompt = `Generate a ${aiSlideCount}-slide presentation deck on: "${topic}" for an audience of ${aiAudience}.
Return JSON array with objects containing: title, subtitle, badge, layout ('title', 'bullets', 'two_column', 'metrics', 'conclusion'), bullets (array of strings), notes (speaker notes).`;

    try {
      let generated = [];
      try {
        const responseText = await askAiAssistant(prompt, 'Presentation Deck Specialist');
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          generated = JSON.parse(jsonMatch[0]);
        }
      } catch (err) {
        console.warn('Backend AI presentation fallback:', err);
      }

      if (!generated || !Array.isArray(generated) || generated.length === 0) {
        generated = [
          {
            id: `s-1-${Date.now()}`,
            layout: 'title',
            title: topic,
            subtitle: `Comprehensive Overview & Strategic Insights • Audience: ${aiAudience.toUpperCase()}`,
            badge: 'Keynote Deck',
            bullets: [],
            notes: `Welcome everyone to this presentation on ${topic}. Today we will explore fundamental mechanisms, real-world case studies, and actionable conclusions.`
          },
          {
            id: `s-2-${Date.now()}`,
            layout: 'bullets',
            title: 'Foundational Principles & Mechanics',
            subtitle: `Understanding the Core Drivers of ${topic}`,
            badge: 'Core Concepts',
            bullets: [
              `First foundational principle: Systematic input modeling and structural integrity`,
              `Second principle: Data analysis and predictive computational modeling`,
              `Addressing scalability hurdles and operational constraints in modern implementations`
            ],
            notes: 'Walk the audience through the underlying mechanics. Emphasize why these principles matter in current research.'
          },
          {
            id: `s-3-${Date.now()}`,
            layout: 'two_column',
            title: 'Comparative Analysis & Strategic Approaches',
            subtitle: 'Balancing Speed vs. Reliability',
            badge: 'Evaluation',
            columnLeft: {
              title: 'Conventional Model',
              points: [
                'High manual intervention requirement',
                'Limited fault tolerance in edge scenarios',
                'Linear scalability with high latency'
              ]
            },
            columnRight: {
              title: 'Modern Architecture',
              points: [
                'Automated adaptive workflows',
                'Fault-tolerant distributed self-healing',
                'Exponential speedup via parallelized pipeline'
              ]
            },
            notes: 'Contrast the traditional approach against modern solutions to highlight the efficiency delta.'
          },
          {
            id: `s-4-${Date.now()}`,
            layout: 'metrics',
            title: 'Key Performance Indicators',
            subtitle: 'Empirical Validation and Benchmark Results',
            badge: 'Empirical Data',
            metrics: [
              { value: '+92%', label: 'Efficiency Gain', description: 'Measured performance boost' },
              { value: '4.8x', label: 'Faster Execution', description: 'Compared to baseline models' },
              { value: '99.9%', label: 'Reliability', description: 'Continuous operation guarantee' }
            ],
            notes: 'Point out the empirical metrics showing significant real-world improvement.'
          },
          {
            id: `s-5-${Date.now()}`,
            layout: 'conclusion',
            title: 'Strategic Takeaways & Open Q&A',
            subtitle: 'Actionable Next Steps for Practitioners',
            badge: 'Conclusion',
            bullets: [
              'Systematic execution and clear documentation lead to superior outcomes',
              'Future research will explore further autonomous multi-modal optimization',
              'Thank you! The floor is now open for questions and collaborative discussion'
            ],
            notes: 'Summarize the core message and open the floor for audience engagement.'
          }
        ];
      }

      setSlides(generated.map((s, idx) => ({ ...s, id: `slide-${idx}-${Date.now()}` })));
      setCurrentSlideIndex(0);
      setPptSubTab('editor');
      onShowFeedback(`Generated ${generated.length} presentation slides on "${topic}"!`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Could not generate slides.');
    } finally {
      setIsAiLoading(false);
    }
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
    .slide-card { width: 92vw; max-width: 1040px; height: 75vh; background: ${currentTheme.bg}; border-radius: 20px; padding: 3.5rem 4.5rem; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 30px 70px rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.18); position: relative; }
    .top-meta { display: flex; justify-content: space-between; font-size: 0.85rem; color: #a5b4fc; text-transform: uppercase; font-weight: bold; letter-spacing: 0.05em; }
    .slide-title { font-size: 2.4rem; font-weight: 800; margin: 1.2rem 0 0.6rem; color: #ffffff; line-height: 1.2; }
    .slide-sub { font-size: 1.15rem; color: #cbd5e1; margin-bottom: 2rem; line-height: 1.5; }
    .slide-bullets { list-style: none; display: flex; flex-direction: column; gap: 1.1rem; }
    .slide-bullets li { font-size: 1.25rem; display: flex; align-items: center; gap: 0.75rem; color: #f8fafc; }
    .slide-bullets li::before { content: '✦'; color: ${currentTheme.color}; font-size: 1.1rem; }
    .footer-bar { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; color: #94a3b8; }
    .nav-btn { padding: 0.6rem 1.4rem; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.25); border-radius: 8px; color: #fff; font-weight: bold; cursor: pointer; transition: all 0.2s; }
    .nav-btn:hover { background: #fff; color: #1e1b4b; }
  </style>
</head>
<body>
  <div class="slide-card">
    <div class="top-meta">
      <span>EducoLink Presentation</span>
      <span id="counter">Slide 1 / ${slides.length}</span>
    </div>
    <div>
      <h1 class="slide-title" id="t"></h1>
      <p class="slide-sub" id="s"></p>
      <ul class="slide-bullets" id="b"></ul>
    </div>
    <div class="footer-bar">
      <span>Use ← / → Arrow Keys to Navigate</span>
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
      document.getElementById('b').innerHTML = (cur.bullets || []).map(b => '<li>' + b + '</li>').join('');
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

          {/* Theme Palette Selector */}
          <div className="ppt-theme-bar" style={{ margin: '1rem 0' }}>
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

                    <div className="thumb-preview-mini" style={{ background: currentTheme.bg }}>
                      <div className="thumb-title-text">{s.title || 'Untitled Slide'}</div>
                      <div className="thumb-dots">
                        <span />
                        <span />
                        <span />
                      </div>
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

              {/* 16:9 Slide Canvas Card */}
              <div
                className={`slide-canvas-card theme-${activeThemeId}`}
                style={{ background: currentTheme.bg }}
              >
                <div className="slide-canvas-top">
                  <span className="slide-badge-pill">{activeSlide.badge || 'EducoLink Slide'}</span>
                  <span className="slide-counter-top">Slide {currentSlideIndex + 1} / {slides.length}</span>
                </div>

                <div className="slide-canvas-content">
                  <input
                    type="text"
                    className="slide-title-input"
                    value={activeSlide.title}
                    onChange={(e) => updateActiveSlide({ title: e.target.value })}
                    placeholder="Click to enter slide title..."
                  />

                  <input
                    type="text"
                    className="slide-subtitle-input"
                    value={activeSlide.subtitle || ''}
                    onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                    placeholder="Click to enter subtitle..."
                  />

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
              <p>Type any topic or lecture prompt to automatically draft full presentation slide decks with themes and speaker notes.</p>
            </div>
          </div>

          <div className="productivity-panel" style={{ maxWidth: '620px', margin: '0.75rem auto', padding: '1.15rem' }}>
            <div className="prod-form-group">
              <label className="prod-form-label" style={{ fontSize: '0.78rem', marginBottom: '0.3rem', display: 'block' }}>Presentation Topic or Prompt</label>
              <input
                type="text"
                className="prod-input"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Artificial Intelligence, Climate Change, Quantum Computing..."
                style={{ fontSize: '0.82rem', padding: '0.5rem 0.85rem', borderRadius: '8px' }}
              />
            </div>

            <div className="prod-form-row" style={{ margin: '0.75rem 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="prod-form-group">
                <label className="prod-form-label" style={{ fontSize: '0.78rem', marginBottom: '0.3rem', display: 'block' }}>Target Audience / Level</label>
                <select
                  className="prod-select"
                  style={{ fontSize: '0.78rem', padding: '0.45rem 0.75rem', borderRadius: '8px' }}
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
                  style={{ fontSize: '0.78rem', padding: '0.45rem 0.75rem', borderRadius: '8px' }}
                  value={aiSlideCount}
                  onChange={(e) => setAiSlideCount(Number(e.target.value))}
                >
                  <option value={3}>3 Slides (Quick Pitch)</option>
                  <option value={5}>5 Slides (Standard)</option>
                  <option value={8}>8 Slides (Detailed)</option>
                  <option value={10}>10 Slides (Deep Dive)</option>
                </select>
              </div>
            </div>

            <button
              className="prod-btn prod-btn-primary"
              style={{ width: '100%', padding: '0.55rem 1rem', fontSize: '0.82rem', borderRadius: '8px', fontWeight: 700 }}
              onClick={generateSlidesWithAi}
              disabled={isAiLoading}
            >
              <IoCreateOutline /> {isAiLoading ? 'Building Deck with AI...' : 'Generate Complete Slide Deck'}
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

              <div>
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
