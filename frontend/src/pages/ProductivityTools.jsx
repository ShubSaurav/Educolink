import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoDocumentOutline, IoCodeSlashOutline, IoEaselOutline,
  IoGridOutline, IoChevronForward, IoDownloadOutline,
  IoResizeOutline, IoCreateOutline, IoStatsChartOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh, IllustrationLaptop } from '../components/SVGBackgrounds/SVGBackgrounds';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

const tools = [
  { title: 'PDF Tools', icon: <IoDocumentOutline />, color: '#b41340', bg: 'var(--accent-lecture)', features: ['PDF Merger', 'PDF Compressor', 'PDF Editor', 'PDF to Word'] },
  { title: 'Word Tools', icon: <IoCreateOutline />, color: '#574db3', bg: 'var(--accent-ai)', features: ['Document Editor', 'Format Converter', 'Word to PDF', 'Template Library'] },
  { title: 'PPT Tools', icon: <IoEaselOutline />, color: '#e65100', bg: 'var(--accent-visual)', features: ['Presentation Maker', 'Slide Editor', 'PPT to PDF', 'Template Gallery'] },
  { title: 'Excel Tools', icon: <IoGridOutline />, color: '#00685a', bg: 'var(--accent-notes)', features: ['Spreadsheet Editor', 'Data Visualizer', 'CSV Import', 'Formula Helper'] },
];

export default function ProductivityTools() {
  const illustrations = [
    <IoDocumentOutline key="0" />,
    <IoCreateOutline key="1" />,
    <IoEaselOutline key="2" />,
    <IoGridOutline key="3" />
  ];

  return (
    <div className="module-page">
      <FloatingParticles />
      <GradientMesh colors={['#b41340', '#e91e63', '#f48fb1']} />
      
      <motion.div
        className="module-hero"
        style={{ background: 'linear-gradient(135deg, rgba(180,19,64,0.7), rgba(233,30,99,0.5), rgba(244,143,177,0.4))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-illustration" style={{ position: 'absolute', top: '-40px', right: '40px', opacity: 0.12, width: '300px', height: '300px' }}>
          <IllustrationLaptop />
        </div>
        <div className="module-hero-content">
          <div className="breadcrumb">
            <Link to="/">Home</Link>
            <IoChevronForward />
            <span>Productivity Tools</span>
          </div>
          <h1>Productivity Tools</h1>
          <p>PDF, Word, PPT, Excel — all your document tools in one place.</p>
        </div>
      </motion.div>

      <motion.div className="feature-grid" variants={container} initial="hidden" animate="show">
        {tools.map((tool, i) => (
          <motion.div key={i} className="feature-card" variants={item}>
            <div className="module-card-illustration" style={{ opacity: 0.08, transform: i % 2 === 0 ? 'rotate(-5deg)' : 'rotate(8deg)' }}>
              {illustrations[i]}
            </div>
            <div className="feature-card-header">
              <div className="feature-card-icon" style={{ background: tool.bg, color: tool.color }}>
                {tool.icon}
              </div>
              <div>
                <div className="feature-card-title">{tool.title}</div>
                <div className="feature-card-subtitle">{tool.features.length} tools available</div>
              </div>
            </div>
            <div className="feature-card-body">
              {tool.features.map((feat, j) => (
                <div key={j} className="feature-item">
                  <div className="feature-item-icon" style={{ background: `${tool.color}18`, color: tool.color }}>
                    {j === 0 ? <IoResizeOutline /> : j === 1 ? <IoCodeSlashOutline /> : j === 2 ? <IoDownloadOutline /> : <IoStatsChartOutline />}
                  </div>
                  {feat}
                </div>
              ))}
            </div>
            <div className="feature-card-action">
              <button className="btn-secondary">Open {tool.title}</button>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
