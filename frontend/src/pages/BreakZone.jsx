import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoChevronForward,
  IoCafeOutline,
  IoMusicalNotesOutline,
  IoHeadsetOutline,
  IoGameControllerOutline,
  IoRocketOutline,
  IoChatbubbleEllipsesOutline
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';

const breaks = [
  {
    name: 'Focus Music',
    note: 'Calm lo-fi and concentration playlists for productive sessions.',
    icon: <IoHeadsetOutline />,
  },
  {
    name: 'Mini Brain Games',
    note: 'Quick puzzle bursts to refresh memory and sharpen focus.',
    icon: <IoGameControllerOutline />,
  },
  {
    name: 'Ambient Sound',
    note: 'Rain, cafe, and nature soundscapes for deep concentration.',
    icon: <IoMusicalNotesOutline />,
  },
  {
    name: 'Fun Challenges',
    note: 'Short challenge tasks to re-energize your study momentum.',
    icon: <IoRocketOutline />,
  },
  {
    name: 'Motivational Quote',
    note: 'Read a fresh quote to reset mindset and stay inspired.',
    icon: <IoChatbubbleEllipsesOutline />,
  },
];

export default function BreakZone() {
  return (
    <div className="module-page">
      <FloatingParticles />
      <GradientMesh colors={['#5a2a1a', '#9a4d2e', '#d18b61']} />
      
      <motion.div
        className="module-hero"
        style={{ background: 'linear-gradient(135deg, rgba(90,42,26,0.7), rgba(154,77,46,0.5), rgba(209,139,97,0.4))' }}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="module-hero-content">
          <div className="breadcrumb">
            <Link to="/">Home</Link>
            <IoChevronForward />
            <span>Break Zone</span>
          </div>
          <h1>Break Zone</h1>
          <p>Reset your energy with short mindful breaks between study sessions.</p>
        </div>
      </motion.div>

      <div className="feature-grid">
        {breaks.map((item, idx) => (
          <motion.div
            key={item.name}
            className="feature-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="module-card-illustration" style={{ opacity: 0.08, transform: idx % 2 === 0 ? 'rotate(-5deg)' : 'rotate(8deg)' }}>
              {item.icon}
            </div>
            <div className="feature-card-header">
              <div className="feature-card-icon" style={{ background: 'rgba(90,42,26,0.14)', color: '#5a2a1a' }}>
                {item.icon}
              </div>
              <div>
                <div className="feature-card-title">{item.name}</div>
                <div className="feature-card-subtitle">Recharge mode</div>
              </div>
            </div>
            <div className="feature-card-body">
              <div className="feature-item">
                <div className="feature-item-icon" style={{ background: 'rgba(90,42,26,0.14)', color: '#5a2a1a' }}>
                  <IoCafeOutline />
                </div>
                {item.note}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
