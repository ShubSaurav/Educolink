import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoFolderOutline, IoCreateOutline, IoCameraOutline,
  IoSparkles, IoSearchOutline, IoChevronForward,
  IoDocumentTextOutline, IoLanguageOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh, IllustrationBook3D } from '../components/SVGBackgrounds/SVGBackgrounds';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

export default function NotesHub() {
  const illustrations = [
    <IllustrationBook3D key="0" />,
    <IoCreateOutline key="1" />,
    <IoCameraOutline key="2" />,
    <IoSparkles key="3" />
  ];

  return (
    <div className="module-page">
      <FloatingParticles />
      <GradientMesh colors={['#00685a', '#00897b', '#93f4e0']} />
      
      <motion.div
        className="module-hero"
        style={{ background: 'linear-gradient(135deg, rgba(0,104,90,0.7), rgba(0,137,123,0.5), rgba(147,244,224,0.4))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-illustration" style={{ position: 'absolute', top: '-40px', right: '40px', opacity: 0.12, width: '300px', height: '300px' }}>
          <IllustrationBook3D />
        </div>
        <div className="module-hero-content">
          <div className="breadcrumb">
            <Link to="/">Home</Link>
            <IoChevronForward />
            <span>Notes Hub</span>
          </div>
          <h1>Notes Hub</h1>
          <p>All your notes, organized and searchable. Write, scan, and summarize with AI.</p>
        </div>
      </motion.div>

      <motion.div className="feature-grid" variants={container} initial="hidden" animate="show">
        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(-5deg)' }}>
            {illustrations[0]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-notes)', color: '#00685a' }}>
              <IoFolderOutline />
            </div>
            <div>
              <div className="feature-card-title">Notes Repository</div>
              <div className="feature-card-subtitle">File manager for notes</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(0,104,90,0.1)', color: '#00685a' }}><IoFolderOutline /></div>
              Organized folders by subject
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(0,104,90,0.1)', color: '#00685a' }}><IoDocumentTextOutline /></div>
              Quick file preview & editing
            </div>
          </div>
          <div className="feature-card-action"><button className="btn-primary">Open Repository</button></div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(8deg)' }}>
            {illustrations[1]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-ai)', color: '#574db3' }}>
              <IoCreateOutline />
            </div>
            <div>
              <div className="feature-card-title">Digital Handwritten Notes</div>
              <div className="feature-card-subtitle">Write naturally with your device</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(87,77,179,0.1)', color: '#574db3' }}><IoCreateOutline /></div>
              Writing pad with stylus support
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(87,77,179,0.1)', color: '#574db3' }}><IoDocumentTextOutline /></div>
              Handwritten + Typed modes
            </div>
          </div>
          <div className="feature-card-action"><button className="btn-secondary">Start Writing</button></div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(-5deg)' }}>
            {illustrations[2]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-visual)', color: '#e65100' }}>
              <IoCameraOutline />
            </div>
            <div>
              <div className="feature-card-title">Document Scanner</div>
              <div className="feature-card-subtitle">Digitize your handwritten notes</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(230,81,0,0.1)', color: '#e65100' }}><IoCameraOutline /></div>
              Scan using camera
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(230,81,0,0.1)', color: '#e65100' }}><IoDocumentTextOutline /></div>
              Auto-crop & enhance
            </div>
          </div>
          <div className="feature-card-action"><button className="btn-secondary">Scan Notes</button></div>
        </motion.div>

        <motion.div className="feature-card" variants={item}>
          <div className="module-card-illustration" style={{ opacity: 0.08, transform: 'rotate(8deg)' }}>
            {illustrations[3]}
          </div>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-focus)', color: '#6a1b9a' }}>
              <IoSparkles />
            </div>
            <div>
              <div className="feature-card-title">AI Notes Summarizer</div>
              <div className="feature-card-subtitle">Get instant summaries</div>
            </div>
          </div>
          <div className="feature-card-body">
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(106,27,154,0.1)', color: '#6a1b9a' }}><IoSparkles /></div>
              Upload & summarize any notes
            </div>
            <div className="feature-item">
              <div className="feature-item-icon" style={{ background: 'rgba(106,27,154,0.1)', color: '#6a1b9a' }}><IoLanguageOutline /></div>
              Multi-language support
            </div>
          </div>
          <div className="feature-card-action"><button className="btn-primary">Summarize Notes</button></div>
        </motion.div>

        <motion.div className="feature-card" variants={item} style={{ gridColumn: 'span 2' }}>
          <div className="feature-card-header">
            <div className="feature-card-icon" style={{ background: 'var(--accent-workspace)', color: '#bf6c00' }}>
              <IoSearchOutline />
            </div>
            <div>
              <div className="feature-card-title">Tag-Based Search</div>
              <div className="feature-card-subtitle">Find any note instantly with smart search</div>
            </div>
          </div>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <input className="clay-input" type="text" placeholder="Search notes by keywords, tags, or topics..." />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
