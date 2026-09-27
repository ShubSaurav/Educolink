import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BsFileEarmarkPptFill,
  BsFileEarmarkWordFill,
  BsFileEarmarkPdfFill,
  BsFileEarmarkExcelFill
} from 'react-icons/bs';
import { FaPenNib } from 'react-icons/fa6';
import {
  IoChevronForward,
  IoSparklesOutline,
  IoCheckmarkCircleOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import PptStudio from '../components/productivity/PptStudio';
import WordStudio from '../components/productivity/WordStudio';
import ExcelStudio from '../components/productivity/ExcelStudio';
import HandwrittenNotes from '../components/productivity/HandwrittenNotes';
import PdfStudio from '../components/productivity/PdfStudio';

const SUB_MODULES = [
  {
    id: 'ppt',
    title: 'PowerPoint Tools',
    subtitle: 'AI Presentations & Slide Merger',
    btnLabel: 'Present',
    icon: <BsFileEarmarkPptFill />,
    color: '#d24726',
    bgLight: 'rgba(210, 71, 38, 0.08)'
  },
  {
    id: 'word',
    title: 'Word Tools',
    subtitle: 'Documents & Academic AI Writer',
    btnLabel: 'Write',
    icon: <BsFileEarmarkWordFill />,
    color: '#185abd',
    bgLight: 'rgba(24, 90, 189, 0.08)'
  },
  {
    id: 'pdf',
    title: 'PDF Tools',
    subtitle: 'Merge, Page Remover & Editor',
    btnLabel: 'Edit PDF',
    icon: <BsFileEarmarkPdfFill />,
    color: '#dc2626',
    bgLight: 'rgba(220, 38, 38, 0.08)'
  },
  {
    id: 'excel',
    title: 'Excel Tools',
    subtitle: 'Grade Calculator & Spreadsheets',
    btnLabel: 'Calculate',
    icon: <BsFileEarmarkExcelFill />,
    color: '#107c41',
    bgLight: 'rgba(16, 124, 65, 0.08)'
  },
  {
    id: 'handwritten',
    title: 'Handwritten Notes',
    subtitle: 'Notebook Sheets & Hindi Fonts',
    btnLabel: 'Generate',
    icon: <FaPenNib />,
    color: '#7c3aed',
    bgLight: 'rgba(124, 58, 237, 0.08)'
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
    showFeedback('Transferred document to Handwritten Notes!');
  };

  const handleSendWordToPpt = (title, body) => {
    setPptInitialTopic(title || 'Academic Research Presentation');
    setActiveSubModuleId('ppt');
    showFeedback('Transferred document to PowerPoint Tools!');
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
          <h1>Academic Productivity Suite</h1>
          <p>
            Choose a productivity tool below. Each tool provides native editing, AI generation, file merging, and direct exports without compromising brand identity.
          </p>
          <div className="productivity-hero-stats">
            <span className="productivity-hero-stat-pill">
              <BsFileEarmarkPptFill style={{ color: '#d24726' }} /> PowerPoint (.pptx)
            </span>
            <span className="productivity-hero-stat-pill">
              <BsFileEarmarkWordFill style={{ color: '#185abd' }} /> Word (.docx)
            </span>
            <span className="productivity-hero-stat-pill">
              <BsFileEarmarkPdfFill style={{ color: '#dc2626' }} /> PDF Tools
            </span>
            <span className="productivity-hero-stat-pill">
              <BsFileEarmarkExcelFill style={{ color: '#107c41' }} /> Excel (.xlsx)
            </span>
            <span className="productivity-hero-stat-pill">
              <FaPenNib style={{ color: '#7c3aed' }} /> Handwritten Notes
            </span>
          </div>
        </div>

        <div className="productivity-hero-illustration">
          <div className="hero-quick-actions">
            <span className="hero-quick-title">Active Workspace</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#ffffff', fontWeight: '800', fontSize: '1.05rem' }}>
              <span style={{ fontSize: '1.35rem', color: '#ffffff' }}>{currentModule.icon}</span>
              <span>{currentModule.title}</span>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.88)' }}>
              {currentModule.subtitle}
            </span>
          </div>
        </div>
      </motion.div>

      {/* ── Sub-Modules Executive Cards Navigation Grid (Brand Identity Look) ── */}
      <div className="productivity-feature-grid">
        {SUB_MODULES.map((mod) => {
          const isActive = activeSubModuleId === mod.id;
          return (
            <motion.div
              key={mod.id}
              className={`feature-card holo-card feature-card-popout prod-brand-card card-${mod.id} ${isActive ? 'is-active active-prod-card' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveSubModuleId(mod.id)}
              whileHover={{ y: -4, scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              style={{
                borderColor: isActive ? mod.color : undefined,
                boxShadow: isActive ? `0 14px 28px ${mod.color}20, 0 0 0 2px ${mod.color}` : undefined
              }}
            >
              {/* Background gradient blob matching EducoLink brand */}
              <div className="card-illustration-blob">
                <svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id={`blob-grad-${mod.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={mod.color} stopOpacity="0.25" />
                      <stop offset="100%" stopColor={mod.color} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path fill={`url(#blob-grad-${mod.id})`} d="M44.7,-57.8C57,-49.2,65.7,-34.5,68.9,-18.7C72,-2.8,69.7,14.3,62.2,28.1C54.7,41.8,42,52.3,27.7,58.3C13.4,64.3,-2.6,65.9,-18.2,62.2C-33.8,58.5,-49,49.5,-58,36.5C-67,23.5,-69.8,6.5,-67.2,-9.5C-64.7,-25.5,-56.7,-40.5,-44.6,-49.2C-32.5,-57.8,-16.2,-60.1,0.2,-60.4C16.6,-60.7,32.4,-66.4,44.7,-57.8Z" />
                </svg>
              </div>

              {/* Left Side: Icon Container + Titles */}
              <div className="feature-card-left">
                <div
                  className="feature-card-icon"
                  style={{
                    backgroundColor: mod.bgLight,
                    color: mod.color,
                    fontSize: '1.65rem'
                  }}
                >
                  {mod.icon}
                </div>
                <div className="feature-card-text">
                  <div className="feature-card-title">{mod.title}</div>
                  <div className="feature-card-subtitle">{mod.subtitle}</div>
                </div>
              </div>

              {/* Right Side: Action Button */}
              <div className="feature-card-action">
                <div
                  className="btn-primary prod-action-pill"
                  style={{
                    background: mod.color,
                    color: '#ffffff',
                    boxShadow: isActive ? `0 4px 14px ${mod.color}40` : 'none'
                  }}
                >
                  {isActive ? 'Active' : mod.btnLabel} <IoChevronForward style={{ marginLeft: '2px' }} />
                </div>
              </div>
            </motion.div>
          );
        })}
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
        {/* SUB-MODULE 1: POWERPOINT TOOLS */}
        {activeSubModuleId === 'ppt' && (
          <PptStudio
            onShowFeedback={showFeedback}
            initialTopic={pptInitialTopic}
          />
        )}

        {/* SUB-MODULE 2: WORD TOOLS */}
        {activeSubModuleId === 'word' && (
          <WordStudio
            onShowFeedback={showFeedback}
            onSendToHandwritten={handleSendWordToHandwritten}
            onSendToPpt={handleSendWordToPpt}
          />
        )}

        {/* SUB-MODULE 3: PDF TOOLS */}
        {activeSubModuleId === 'pdf' && (
          <PdfStudio onShowFeedback={showFeedback} />
        )}

        {/* SUB-MODULE 4: EXCEL TOOLS */}
        {activeSubModuleId === 'excel' && (
          <ExcelStudio onShowFeedback={showFeedback} />
        )}

        {/* SUB-MODULE 5: HANDWRITTEN NOTES */}
        {activeSubModuleId === 'handwritten' && (
          <HandwrittenNotes
            onShowFeedback={showFeedback}
            initialText={handwrittenInitialText}
          />
        )}
      </div>
    </div>
  );
}
