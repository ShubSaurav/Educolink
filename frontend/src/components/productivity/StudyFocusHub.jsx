import { useState, useEffect, useRef } from 'react';
import {
  IoTimeOutline, IoPlayOutline, IoPauseOutline, IoRefreshOutline,
  IoVolumeHighOutline, IoVolumeMuteOutline, IoSparklesOutline,
  IoArrowBackOutline, IoArrowForwardOutline, IoAddOutline,
  IoCopyOutline, IoBookOutline
} from 'react-icons/io5';

// ── Web Audio Chime & Ambient Sounds ──
let audioCtxInstance = null;
function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtxInstance) {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (AudioClass) audioCtxInstance = new AudioClass();
  }
  if (audioCtxInstance && audioCtxInstance.state === 'suspended') {
    audioCtxInstance.resume();
  }
  return audioCtxInstance;
}

function playFocusChime() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const frequencies = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      gain.gain.setValueAtTime(0.001, now + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.15 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.15 + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.15);
      osc.stop(now + idx * 0.15 + 0.9);
    });
  } catch (err) {
    console.error('Audio chime error:', err);
  }
}

export default function StudyFocusHub({ onShowFeedback }) {
  // ── Pomodoro Timer State ──
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timerDurationChoice, setTimerDurationChoice] = useState(25);

  // ── Ambient Soundscapes State ──
  const [activeAudioSound, setActiveAudioSound] = useState(null); // 'rain' | 'white' | 'gamma'
  const ambientNodesRef = useRef(null);
  const wasTimerActiveRef = useRef(false);
  const wasAudioSoundRef = useRef(null);

  // Inactivity auto-pause and auto-resume integration
  useEffect(() => {
    const handleInactivityPause = () => {
      if (isTimerActive) {
        wasTimerActiveRef.current = true;
        setIsTimerActive(false);
      }
      if (activeAudioSound) {
        wasAudioSoundRef.current = activeAudioSound;
        setActiveAudioSound(null);
      }
    };

    const handleInactivityResume = () => {
      if (wasTimerActiveRef.current) {
        wasTimerActiveRef.current = false;
        setIsTimerActive(true);
      }
      if (wasAudioSoundRef.current) {
        const prevSound = wasAudioSoundRef.current;
        wasAudioSoundRef.current = null;
        setActiveAudioSound(prevSound);
      }
    };

    window.addEventListener('educolink:inactivity-pause', handleInactivityPause);
    window.addEventListener('educolink:inactivity-resume', handleInactivityResume);

    return () => {
      window.removeEventListener('educolink:inactivity-pause', handleInactivityPause);
      window.removeEventListener('educolink:inactivity-resume', handleInactivityResume);
    };
  }, [isTimerActive, activeAudioSound]);

  // ── Flashcards State ──
  const [flashcards, setFlashcards] = useState([
    { id: 1, q: 'What is the speed of light in vacuum?', a: 'c ≈ 3 × 10⁸ meters per second (299,792,458 m/s)' },
    { id: 2, q: 'What does DNA stand for?', a: 'Deoxyribonucleic Acid — carries the genetic instructions in all cellular organisms.' },
    { id: 3, q: 'What is the Quadratic Formula?', a: 'x = (-b ± √(b² - 4ac)) / (2a)' },
    { id: 4, q: 'What is Ohm\'s Law in physics?', a: 'V = I · R (Voltage = Current × Resistance)' },
    { id: 5, q: 'What is the First Law of Thermodynamics?', a: 'ΔU = Q - W (Energy cannot be created or destroyed, only transformed)' }
  ]);
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCardQ, setNewCardQ] = useState('');
  const [newCardA, setNewCardA] = useState('');

  const currentCard = flashcards[fcIndex] || flashcards[0];

  useEffect(() => {
    let interval = null;
    if (isTimerActive && timerSeconds > 0) {
      interval = setInterval(() => setTimerSeconds((s) => s - 1), 1000);
    } else if (isTimerActive && timerSeconds === 0) {
      playFocusChime();
      setIsTimerActive(false);
      setTimerSeconds(timerDurationChoice * 60);
      onShowFeedback('🔔 Focus study session complete! Excellent focus!');
    }
    return () => clearInterval(interval);
  }, [isTimerActive, timerSeconds, timerDurationChoice, onShowFeedback]);

  const selectDuration = (mins) => {
    setIsTimerActive(false);
    setTimerDurationChoice(mins);
    setTimerSeconds(mins * 60);
    onShowFeedback(`Timer set to ${mins} minutes`);
  };

  const stopAmbient = () => {
    if (ambientNodesRef.current) {
      try {
        ambientNodesRef.current.forEach((n) => {
          if (n.stop) n.stop();
          if (n.disconnect) n.disconnect();
        });
      } catch (err) {
        console.error(err);
      }
      ambientNodesRef.current = null;
    }
    setActiveAudioSound(null);
  };

  const playAmbient = (type) => {
    stopAmbient();
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.35, ctx.currentTime);
      master.connect(ctx.destination);
      const nodes = [master];

      if (type === 'rain' || type === 'white') {
        const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < buf.length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.5;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = type === 'rain' ? 'lowpass' : 'bandpass';
        flt.frequency.setValueAtTime(type === 'rain' ? 650 : 1200, ctx.currentTime);
        src.connect(flt);
        flt.connect(master);
        src.start();
        nodes.push(src, flt);
      } else {
        // 40Hz Gamma wave
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.frequency.setValueAtTime(200, ctx.currentTime);
        o2.frequency.setValueAtTime(240, ctx.currentTime);
        o1.connect(master);
        o2.connect(master);
        o1.start();
        o2.start();
        nodes.push(o1, o2);
      }
      ambientNodesRef.current = nodes;
      setActiveAudioSound(type);
      onShowFeedback(`Playing relaxing ${type} soundscape`);
    } catch (err) {
      console.error(err);
      onShowFeedback('Audio error');
    }
  };

  const copySymbol = async (sym) => {
    try {
      await navigator.clipboard.writeText(sym);
      onShowFeedback(`Copied "${sym}" to clipboard!`);
    } catch {
      onShowFeedback('Unable to copy symbol.');
    }
  };

  const handleAddFlashcard = () => {
    if (!newCardQ.trim() || !newCardA.trim()) {
      onShowFeedback('Please provide both question and answer.');
      return;
    }
    const newCard = {
      id: Date.now(),
      q: newCardQ.trim(),
      a: newCardA.trim()
    };
    setFlashcards((prev) => [...prev, newCard]);
    setFcIndex(flashcards.length);
    setNewCardQ('');
    setNewCardA('');
    setShowAddCard(false);
    onShowFeedback('Added new revision flashcard!');
  };

  return (
    <div className="study-focus-container">
      {/* ── Top Header Bar ── */}
      <div className="workbench-header-bar">
        <div className="workbench-title-group">
          <h2>
            <IoTimeOutline style={{ color: '#0284c7' }} />
            <span>Focus Study Timer, Soundscapes & Flashcards</span>
          </h2>
          <p>Supercharge study sessions with interval timers, calming rain/white noise soundscapes, and active recall revision cards.</p>
        </div>
      </div>

      <div className="productivity-grid-split">
        {/* Pomodoro Clock Panel */}
        <div className="productivity-panel pomodoro-display">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '1rem' }}>
            <span className="panel-section-title" style={{ margin: 0 }}>Focus Clock</span>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {[15, 25, 45, 60].map((m) => (
                <button
                  key={m}
                  className={`prod-btn prod-btn-sm ${timerDurationChoice === m ? 'prod-btn-primary' : 'prod-btn-secondary'}`}
                  onClick={() => selectDuration(m)}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="pomodoro-dial">
            <div className="pomodoro-time-text">
              <span className="pomodoro-clock">
                {Math.floor(timerSeconds / 60)}:{(timerSeconds % 60).toString().padStart(2, '0')}
              </span>
              <span className="pomodoro-phase">{isTimerActive ? 'Deep Study Interval' : 'Ready to Focus'}</span>
            </div>
          </div>

          <div className="pomodoro-controls">
            <button
              className={`prod-btn ${isTimerActive ? 'prod-btn-danger' : 'prod-btn-primary'}`}
              onClick={() => setIsTimerActive(!isTimerActive)}
              style={{ minWidth: '140px' }}
            >
              {isTimerActive ? <><IoPauseOutline /> Pause Session</> : <><IoPlayOutline /> Start Focus</>}
            </button>
            <button
              className="prod-btn prod-btn-secondary"
              onClick={() => { setIsTimerActive(false); setTimerSeconds(timerDurationChoice * 60); }}
            >
              <IoRefreshOutline /> Reset ({timerDurationChoice}m)
            </button>
          </div>
        </div>

        {/* Relaxing Ambient Soundscapes */}
        <div className="productivity-panel">
          <span className="panel-section-title">Soothing Study Soundscapes</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {[
              { id: 'rain', title: '🌧️ Gentle Rainstorm', desc: 'Soft raindrops to mask noisy hostel, street or library sounds' },
              { id: 'white', title: '💨 Warm White Noise', desc: 'Consistent gentle hum for reading and long memorization sessions' },
              { id: 'gamma', title: '🧠 40Hz Gamma Wave', desc: 'Binaural study tone to enhance cognitive focus and mental clarity' }
            ].map((snd) => (
              <div key={snd.id} className="soundscape-card">
                <div>
                  <div className="soundscape-title">{snd.title}</div>
                  <div className="soundscape-desc">{snd.desc}</div>
                </div>
                {activeAudioSound === snd.id ? (
                  <button className="prod-btn prod-btn-danger prod-btn-sm" onClick={stopAmbient}>
                    <IoVolumeMuteOutline /> Stop
                  </button>
                ) : (
                  <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={() => playAmbient(snd.id)}>
                    <IoPlayOutline /> Play
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Revision Flashcards & Symbol Forge Row ── */}
      <div className="productivity-grid-split" style={{ marginTop: '1.5rem' }}>
        {/* 3D Flip Flashcards */}
        <div className="productivity-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="panel-section-title">Revision Card {fcIndex + 1} of {flashcards.length}</span>
            <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => setShowAddCard(!showAddCard)}>
              <IoAddOutline /> Add Card
            </button>
          </div>

          {showAddCard ? (
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', margin: '0.8rem 0' }}>
              <div className="prod-form-group">
                <label className="prod-form-label">Question / Concept</label>
                <input
                  type="text"
                  className="prod-input"
                  value={newCardQ}
                  onChange={(e) => setNewCardQ(e.target.value)}
                  placeholder="e.g. What is Hooke's Law?"
                />
              </div>
              <div className="prod-form-group">
                <label className="prod-form-label">Answer / Explanation</label>
                <input
                  type="text"
                  className="prod-input"
                  value={newCardA}
                  onChange={(e) => setNewCardA(e.target.value)}
                  placeholder="e.g. F = -k · x"
                />
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
                <button className="prod-btn prod-btn-primary prod-btn-sm" onClick={handleAddFlashcard}>
                  Save Card
                </button>
                <button className="prod-btn prod-btn-secondary prod-btn-sm" onClick={() => setShowAddCard(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flashcard-stage" onClick={() => setFcFlipped(!fcFlipped)}>
              <div className={`flashcard-inner ${fcFlipped ? 'flipped' : ''}`}>
                <div className="flashcard-front">
                  <span className="flashcard-tag">Concept Prompt</span>
                  <p className="flashcard-prompt">{currentCard?.q}</p>
                  <span className="flashcard-hint">Click card to reveal answer ↻</span>
                </div>
                <div className="flashcard-back">
                  <span className="flashcard-tag">Verified Answer</span>
                  <p className="flashcard-prompt">{currentCard?.a}</p>
                  <span className="flashcard-hint">Click to flip back ↻</span>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              className="prod-btn prod-btn-secondary"
              onClick={() => { setFcIndex((p) => Math.max(0, p - 1)); setFcFlipped(false); }}
              disabled={fcIndex === 0}
            >
              <IoArrowBackOutline /> Previous
            </button>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              {fcIndex + 1} / {flashcards.length}
            </span>
            <button
              className="prod-btn prod-btn-secondary"
              onClick={() => { setFcIndex((p) => Math.min(flashcards.length - 1, p + 1)); setFcFlipped(false); }}
              disabled={fcIndex === flashcards.length - 1}
            >
              Next <IoArrowForwardOutline />
            </button>
          </div>
        </div>

        {/* Science & Math Formula Palette */}
        <div className="productivity-panel">
          <span className="panel-section-title">Click to Copy Math & Science Symbols</span>
          <div className="formula-symbol-palette">
            {['π', '√', '²', '³', '±', '∫', '∑', '∞', '≈', '≠', '≤', '≥', 'α', 'β', 'γ', 'θ', 'λ', 'μ', 'Δ', 'Ω', '→', '⇌', '°C', 'F = ma', 'E = mc²', 'a² + b² = c²', 'λ = h / p', 'PV = nRT'].map((s) => (
              <button
                key={s}
                className="formula-symbol-btn"
                onClick={() => copySymbol(s)}
                title={`Click to copy ${s}`}
              >
                {s}
              </button>
            ))}
          </div>
          <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '1rem', lineHeight: 1.5 }}>
            Click any symbol or formula above to immediately copy it to your clipboard for pasting into essays, lab reports, or Google Docs!
          </p>
        </div>
      </div>
    </div>
  );
}
