import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoDocumentOutline, IoCreateOutline, IoEaselOutline,
  IoGridOutline, IoTimeOutline, IoSparklesOutline,
  IoCheckmarkCircleOutline, IoBookOutline, IoLayersOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import PptStudio from '../components/productivity/PptStudio';
import WordStudio from '../components/productivity/WordStudio';
import ExcelStudio from '../components/productivity/ExcelStudio';
import HandwrittenNotes from '../components/productivity/HandwrittenNotes';
import PdfStudio from '../components/productivity/PdfStudio';
import StudyFocusHub from '../components/productivity/StudyFocusHub';

const SUB_MODULES = [
  {
    id: 'ppt',
    title: 'AI PowerPoint Studio',
    subtitle: 'AI Slide Deck Generator, Visual Editor, Presenter Mode, Deck Merger & .pptx',
    badge: 'AI Powered',
    toolsCount: '5 Tools Inside',
    icon: <IoEaselOutline />,
    color: '#e65100',
    gradient: 'linear-gradient(135deg, #e65100 0%, #f59e0b 100%)',
    bgLight: 'rgba(230, 81, 0, 0.08)'
  },
  {
    id: 'word',
    title: 'Word & Document Studio',
    subtitle: 'Full Word Processor, AI Writing Co-Pilot, Document Merger, Templates & .docx',
    badge: 'Full Suite',
    toolsCount: 'Word + AI + Merge',
    icon: <IoBookOutline />,
    color: '#4338ca',
    gradient: 'linear-gradient(135deg, #4338ca 0%, #6366f1 100%)',
    bgLight: 'rgba(67, 56, 202, 0.08)'
  },
  {
    id: 'excel',
    title: 'Excel & Spreadsheets',
    subtitle: 'Dynamic Grade Marksheet Calculator, Class Analytics, Roster Merger & .xlsx',
    badge: 'Spreadsheet',
    toolsCount: 'Formulas + Merge',
    icon: <IoGridOutline />,
    color: '#00685a',
    gradient: 'linear-gradient(135deg, #00685a 0%, #10b981 100%)',
    bgLight: 'rgba(0, 104, 90, 0.08)'
  },
  {
    id: 'handwritten',
    title: 'Handwritten Notes Generator',
    subtitle: 'Authentic Notebook Paper, English & Hindi Handwriting, Notebook Binder & Merger',
    badge: 'Notebook Paper',
    toolsCount: 'Hindi & English + Merge',
    icon: <IoCreateOutline />,
    color: '#3730a3',
    gradient: 'linear-gradient(135deg, #3730a3 0%, #7c3aed 100%)',
    bgLight: 'rgba(55, 48, 163, 0.08)'
  },
  {
    id: 'pdf',
    title: 'PDF Master (Sejda Grade)',
    subtitle: 'PDF Merger, Split & Cut, Page Remover, Visual Canvas Annotator & Watermark',
    badge: 'Sejda Grade',
    toolsCount: '6 PDF Tools Inside',
    icon: <IoDocumentOutline />,
    color: '#b41340',
    gradient: 'linear-gradient(135deg, #b41340 0%, #f43f5e 100%)',
    bgLight: 'rgba(180, 19, 64, 0.08)'
  },
  {
    id: 'study',
    title: 'Focus Study & Revision Hub',
    subtitle: 'Interval Pomodoro Clock, Ambient Rain Soundscapes, 3D Flashcards & Math Forge',
    badge: 'Study Boost',
    toolsCount: 'Pomodoro + Audio',
    icon: <IoTimeOutline />,
    color: '#0284c7',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
    bgLight: 'rgba(2, 132, 199, 0.08)'
  }
];

export default function ProductivityTools() {
  const [activeSubModuleId, setActiveSubModuleId] = useState('ppt');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Cross-module data transfer
  const [handwrittenInitialText, setHandwrittenInitialText] = useState('');
  const [pptInitialTopic, setPptInitialTopic] = useState('');

  const showFeedback = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3500);
  };

  const handleSendWordToHandwritten = (text) => {
    setHandwrittenInitialText(text);
    setActiveSubModuleId('handwritten');
    showFeedback('Transferred document to AI Handwritten Notes!');
  };

  const handleSendWordToPpt = (title, body) => {
    setPptInitialTopic(title || 'Academic Research Presentation');
    setActiveSubModuleId('ppt');
    showFeedback('Transferred document to AI PowerPoint Studio!');
  };

  const currentModule = SUB_MODULES.find((m) => m.id === activeSubModuleId) || SUB_MODULES[0];

  return (
    <div className="productivity-page">
      <FloatingParticles />
      <GradientMesh colors={['#4338ca', '#6366f1', '#ec4899']} />

      {/* ── Top Hero Banner ── */}
      <motion.div
        className="productivity-hero-card"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="productivity-hero-content">
          <div className="productivity-hero-badge">
            <IoSparklesOutline /> EducoLink Productivity Suite
          </div>
          <h1>All-in-One Productivity Hub</h1>
          <p>
            Choose a sub-module below. Each sub-module contains a complete set of dedicated power tools including <strong>Merge</strong>, <strong>Split</strong>, <strong>Edit</strong>, and <strong>AI Generation</strong>.
          </p>
          <div className="productivity-hero-stats">
            <span className="productivity-hero-stat-pill">
              <IoEaselOutline /> PowerPoint Studio (.pptx)
            </span>
            <span className="productivity-hero-stat-pill">
              <IoBookOutline /> Word Processor (.docx)
            </span>
            <span className="productivity-hero-stat-pill">
              <IoGridOutline /> Excel Calculator (.xlsx)
            </span>
            <span className="productivity-hero-stat-pill">
              <IoCreateOutline /> Handwritten Notes
            </span>
            <span className="productivity-hero-stat-pill">
              <IoDocumentOutline /> Sejda PDF Editor
            </span>
          </div>
        </div>

        <div className="productivity-hero-illustration">
          <div className="hero-quick-actions">
            <span className="hero-quick-title">Active Sub-Module</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#ffffff', fontWeight: '800', fontSize: '1rem' }}>
              <span style={{ fontSize: '1.4rem' }}>{currentModule.icon}</span>
              <span>{currentModule.title}</span>
            </div>
            <span style={{ fontSize: '0.76rem', color: 'rgba(255, 255, 255, 0.85)' }}>
              {currentModule.toolsCount}
            </span>
          </div>
        </div>
      </motion.div>

      {/* ── Sub-Modules Executive Cards Navigation Grid ── */}
      <div className="productivity-submodules-grid">
        {SUB_MODULES.map((mod) => (
          <button
            key={mod.id}
            className={`submodule-card-btn ${activeSubModuleId === mod.id ? 'active' : ''}`}
            onClick={() => setActiveSubModuleId(mod.id)}
          >
            <div className="submodule-card-top">
              <div
                className="submodule-icon-box"
                style={{
                  color: mod.color,
                  background: activeSubModuleId === mod.id ? '#ffffff' : mod.bgLight
                }}
              >
                {mod.icon}
              </div>
              <span className="submodule-badge-pill">{mod.badge}</span>
            </div>

            <div className="submodule-card-body">
              <div className="submodule-card-title">{mod.title}</div>
              <div className="submodule-card-sub">{mod.subtitle}</div>
            </div>

            <div className="submodule-card-footer">
              <span className="submodule-tools-count">{mod.toolsCount}</span>
              <span className="submodule-open-arrow">→</span>
            </div>

            {activeSubModuleId === mod.id && (
              <motion.div
                layoutId="activeSubmoduleIndicator"
                className="submodule-active-bar"
                style={{ background: mod.gradient }}
              />
            )}
          </button>
        ))}
      </div>

      {/* ── Toast Feedback Notification ── */}
      <AnimatePresence>
        {feedbackMsg && (
          <motion.div
            className="productivity-feedback-toast"
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
          >
            <IoCheckmarkCircleOutline style={{ fontSize: '1.25rem', color: '#10b981' }} />
            <span>{feedbackMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Active Sub-Module Content Card ── */}
      <div className="productivity-workbench-card">
        {/* SUB-MODULE 1: AI POWERPOINT STUDIO */}
        {activeSubModuleId === 'ppt' && (
          <PptStudio
            onShowFeedback={showFeedback}
            initialTopic={pptInitialTopic}
          />
        )}

        {/* SUB-MODULE 2: WORD & DOCUMENT STUDIO */}
        {activeSubModuleId === 'word' && (
          <WordStudio
            onShowFeedback={showFeedback}
            onSendToHandwritten={handleSendWordToHandwritten}
            onSendToPpt={handleSendWordToPpt}
          />
        )}

        {/* SUB-MODULE 3: EXCEL & SPREADSHEETS */}
        {activeSubModuleId === 'excel' && (
          <ExcelStudio onShowFeedback={showFeedback} />
        )}

        {/* SUB-MODULE 4: AI HANDWRITTEN NOTES GENERATOR */}
        {activeSubModuleId === 'handwritten' && (
          <HandwrittenNotes
            onShowFeedback={showFeedback}
            initialText={handwrittenInitialText}
          />
        )}

        {/* SUB-MODULE 5: SEJDA-GRADE PDF MASTER */}
        {activeSubModuleId === 'pdf' && (
          <PdfStudio onShowFeedback={showFeedback} />
        )}

        {/* SUB-MODULE 6: FOCUS STUDY & REVISION HUB */}
        {activeSubModuleId === 'study' && (
          <StudyFocusHub onShowFeedback={showFeedback} />
        )}
      </div>
    </div>
  );
}
