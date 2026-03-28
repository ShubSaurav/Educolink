import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoChatbubblesOutline, IoCalendarOutline, IoDocumentOutline,
  IoMicOutline, IoChevronForward, IoSparkles, IoBookOutline,
  IoSchoolOutline, IoLanguageOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh, IllustrationMind } from '../components/SVGBackgrounds/SVGBackgrounds';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

export default function EducoAssist() {
  const illustrations = [
    <IllustrationMind key="0" />,
    <IoSparkles key="1" />,
    <IoBookOutline key="2" />,
    <IoCalendarOutline key="3" />
  ];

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
          <div className="breadcrumb">
            <Link to="/">Home</Link>
            <IoChevronForward />
            <span>EducoAssist</span>
          </div>
          <h1>EducoAssist</h1>
          <p>Your AI-Powered Study Companion. Get answers, plans, and guidance — all powered by intelligence.</p>
        </div>
      </motion.div>

      <motion.div className="feature-grid" variants={container} initial="hidden" animate="show">
        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(-5deg)' }}>
            {illustrations[0]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-ai)', color: '#574db3' }}>
              <IoChatbubblesOutline />
            </div>
            <div>
              <div className="feature-card-title">AI Chatbot (EducoBot)</div>
              <div className="feature-card-subtitle">Trained for academic support</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(87,77,179,0.1)', color: '#574db3' }}>
                <IoSparkles />
              </div>
              Structured answers with examples
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(87,77,179,0.1)', color: '#574db3' }}>
                <IoBookOutline />
              </div>
              Academic doubt solving
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(87,77,179,0.1)', color: '#574db3' }}>
                <IoSchoolOutline />
              </div>
              Subject-wise expertise
            </div>
          </div>
          <div className="feature-card-action">
            <button className="btn-primary">Open EducoBot</button>
          </div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(8deg)' }}>
            {illustrations[1]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-notes)', color: '#00685a' }}>
              <IoCalendarOutline />
            </div>
            <div>
              <div className="feature-card-title">AI Study Planner</div>
              <div className="feature-card-subtitle">Personalized study roadmaps</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(0,104,90,0.1)', color: '#00685a' }}>
                <IoCalendarOutline />
              </div>
              Generates study schedules
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(0,104,90,0.1)', color: '#00685a' }}>
                <IoBookOutline />
              </div>
              Suggests prerequisites & resources
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(0,104,90,0.1)', color: '#00685a' }}>
                <IoSparkles />
              </div>
              Step-by-step learning roadmap
            </div>
          </div>
          <div className="feature-card-action">
            <button className="btn-secondary">Generate Plan</button>
          </div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(-5deg)' }}>
            {illustrations[2]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-visual)', color: '#e65100' }}>
              <IoDocumentOutline />
            </div>
            <div>
              <div className="feature-card-title">Syllabus Analyzer</div>
              <div className="feature-card-subtitle">Upload & analyze your syllabus</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(230,81,0,0.1)', color: '#e65100' }}>
                <IoDocumentOutline />
              </div>
              Upload syllabus PDF
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(230,81,0,0.1)', color: '#e65100' }}>
                <IoSparkles />
              </div>
              AI-generated study roadmap
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(230,81,0,0.1)', color: '#e65100' }}>
                <IoCalendarOutline />
              </div>
              Priority-based suggestions
            </div>
          </div>
          <div className="feature-card-action">
            <button className="btn-secondary">Upload Syllabus</button>
          </div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(8deg)' }}>
            {illustrations[3]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-focus)', color: '#6a1b9a' }}>
              <IoMicOutline />
            </div>
            <div>
              <div className="feature-card-title">Voice Chat AI</div>
              <div className="feature-card-subtitle">Talk to your AI tutor</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(106,27,154,0.1)', color: '#6a1b9a' }}>
                <IoMicOutline />
              </div>
              Voice-based doubt solving
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(106,27,154,0.1)', color: '#6a1b9a' }}>
                <IoLanguageOutline />
              </div>
              English, Hindi & Hinglish
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(106,27,154,0.1)', color: '#6a1b9a' }}>
                <IoChatbubblesOutline />
              </div>
              Interactive conversation
            </div>
          </div>
          <div className="feature-card-action">
            <button className="btn-primary">Start Voice Chat</button>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
