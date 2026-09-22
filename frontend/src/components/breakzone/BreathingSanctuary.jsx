import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoPlay,
  IoPause,
  IoRefresh,
  IoSparkles,
  IoHeartOutline,
  IoLeafOutline,
  IoFlashOutline,
  IoShieldCheckmarkOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const BREATHING_MODES = {
  relax478: {
    name: '4-7-8 Deep Calm',
    desc: 'Slows heart rate, activates parasympathetic calm, and alleviates exam stress.',
    phases: [
      { name: 'Inhale deeply through nose', duration: 4, action: 'inhale' },
      { name: 'Hold your breath gently', duration: 7, action: 'hold' },
      { name: 'Exhale slowly through mouth', duration: 8, action: 'exhale' },
    ],
  },
  box: {
    name: 'Box Breathing (4-4-4-4)',
    desc: 'Used by elite athletes and surgeons to induce razor-sharp focus and composure.',
    phases: [
      { name: 'Inhale smoothly', duration: 4, action: 'inhale' },
      { name: 'Hold with lungs full', duration: 4, action: 'hold' },
      { name: 'Exhale completely', duration: 4, action: 'exhale' },
      { name: 'Hold with lungs empty', duration: 4, action: 'hold' },
    ],
  },
  sigh: {
    name: 'Physiological Sigh',
    desc: 'Dr. Huberman’s fastest method to eliminate acute stress in under 2 minutes.',
    phases: [
      { name: 'First deep inhale', duration: 2, action: 'inhale' },
      { name: 'Second sharp sip of air', duration: 1, action: 'inhale-extra' },
      { name: 'Long, slow sigh exhale', duration: 6, action: 'exhale' },
    ],
  },
};

const AFFIRMATIONS = [
  '“One task at a time. My mind is clear, calm, and capable.”',
  '“Rest is not a detour; rest is how my brain cements deep learning.”',
  '“I release tension from my shoulders, jaw, and eyes.”',
  '“I return to my studies refreshed, energized, and centered.”',
  '“Progress over perfection. Every small effort compounds.”',
];

export default function BreathingSanctuary() {
  const [modeKey, setModeKey] = useState('relax478');
  const [isActive, setIsActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [countdown, setCountdown] = useState(4);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [affirmationIdx, setAffirmationIdx] = useState(0);

  const currentMode = BREATHING_MODES[modeKey];
  const currentPhase = currentMode.phases[phaseIdx];

  // Affirmation cycler
  useEffect(() => {
    const interval = setInterval(() => {
      setAffirmationIdx((prev) => (prev + 1) % AFFIRMATIONS.length);
    }, 9000);
    return () => clearInterval(interval);
  }, []);

  // Breathing timer tick
  useEffect(() => {
    let timer = null;

    if (isActive) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            // Next phase transition
            soundFx.playChime(currentPhase.action === 'inhale' ? 440 : 528);
            const nextIdx = (phaseIdx + 1) % currentMode.phases.length;

            if (nextIdx === 0) {
              setCompletedCycles((c) => c + 1);
            }

            setPhaseIdx(nextIdx);
            return currentMode.phases[nextIdx].duration;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isActive, phaseIdx, currentMode, currentPhase]);

  const handleStart = () => {
    soundFx.playChime(528);
    setIsActive(true);
    setPhaseIdx(0);
    setCountdown(currentMode.phases[0].duration);
  };

  const handlePause = () => {
    soundFx.playBlip(400, 0.04);
    setIsActive(false);
  };

  const handleReset = () => {
    soundFx.playBlip(500, 0.05);
    setIsActive(false);
    setPhaseIdx(0);
    setCountdown(currentMode.phases[0].duration);
    setCompletedCycles(0);
  };

  const switchMode = (key) => {
    soundFx.playBlip(550, 0.04);
    setModeKey(key);
    setIsActive(false);
    setPhaseIdx(0);
    setCountdown(BREATHING_MODES[key].phases[0].duration);
  };

  // Scale of breathing orb based on phase
  let orbScale = 1;
  let orbGlow = 'rgba(156, 147, 254, 0.3)';
  if (currentPhase.action === 'inhale' || currentPhase.action === 'inhale-extra') {
    orbScale = 1.32;
    orbGlow = 'rgba(0, 229, 176, 0.45)';
  } else if (currentPhase.action === 'hold') {
    orbScale = 1.25;
    orbGlow = 'rgba(156, 147, 254, 0.55)';
  } else if (currentPhase.action === 'exhale') {
    orbScale = 0.9;
    orbGlow = 'rgba(87, 77, 179, 0.25)';
  }

  return (
    <div className="breathing-sanctuary-container">
      {/* Mode Selector Tabs */}
      <div className="breathing-modes-nav">
        {Object.entries(BREATHING_MODES).map(([key, mode]) => (
          <button
            key={key}
            type="button"
            className={`b-mode-btn ${modeKey === key ? 'active' : ''}`}
            onClick={() => switchMode(key)}
          >
            {key === 'relax478' && <IoLeafOutline />}
            {key === 'box' && <IoShieldCheckmarkOutline />}
            {key === 'sigh' && <IoHeartOutline />}
            <span>{mode.name}</span>
          </button>
        ))}
      </div>

      <p className="mode-desc-text">{currentMode.desc}</p>

      {/* Main Breathing Stage */}
      <div className="breathing-orb-stage">
        {/* Animated Ripple Waves */}
        <motion.div
          className="breathing-ripple-ring outer"
          animate={{ scale: isActive ? [1, 1.4, 1] : 1, opacity: isActive ? [0.4, 0.1, 0.4] : 0.2 }}
          transition={{ duration: currentPhase.duration, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="breathing-ripple-ring inner"
          animate={{ scale: isActive ? [1, 1.2, 1] : 1, opacity: isActive ? [0.6, 0.2, 0.6] : 0.3 }}
          transition={{ duration: currentPhase.duration, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Central Pulsing Orb */}
        <motion.div
          className="breathing-center-orb"
          animate={{
            scale: isActive ? orbScale : 1,
            boxShadow: `0 0 45px ${orbGlow}`,
          }}
          transition={{ duration: currentPhase.duration, ease: 'easeInOut' }}
        >
          <div className="orb-inner-content">
            <span className="phase-action-title">
              {isActive ? currentPhase.name : 'Ready'}
            </span>
            <span className="countdown-number">
              {isActive ? `${countdown}s` : 'Start'}
            </span>
            {isActive && (
              <span className="cycle-badge">Cycle {completedCycles + 1}</span>
            )}
          </div>
        </motion.div>
      </div>

      {/* Controls Bar */}
      <div className="breathing-controls-row">
        {isActive ? (
          <button type="button" className="btn-arcade-play pause" onClick={handlePause}>
            <IoPause /> Pause
          </button>
        ) : (
          <button type="button" className="btn-arcade-play" onClick={handleStart}>
            <IoPlay /> Begin Breathwork
          </button>
        )}
        <button type="button" className="btn-arcade-secondary" onClick={handleReset}>
          <IoRefresh /> Reset
        </button>
      </div>

      {/* Mindfulness Affirmation Strip */}
      <div className="mindful-affirmation-card">
        <div className="affirmation-icon">
          <IoSparkles />
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={affirmationIdx}
            className="affirmation-text"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
          >
            {AFFIRMATIONS[affirmationIdx]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
