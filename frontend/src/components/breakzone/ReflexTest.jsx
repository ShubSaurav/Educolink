import { useState, useRef, useEffect } from 'react';
import {
  IoFlashOutline,
  IoTimeOutline,
  IoTrophyOutline,
  IoRefresh,
  IoCheckmarkCircle,
  IoVolumeHighOutline,
  IoDiscOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const MODES = [
  { id: 'visual', label: 'Visual Flash', icon: '🟢' },
  { id: 'audio', label: 'Auditory Chime', icon: '🔔' },
  { id: 'precision', label: 'Target Clicker (15s)', icon: '🎯' },
];

export default function ReflexTest({ onScoreUpdate }) {
  const [mode, setMode] = useState('visual'); // 'visual' | 'audio' | 'precision'
  const [state, setState] = useState('idle'); // 'idle' | 'waiting' | 'ready' | 'early' | 'result'
  const [reactionTime, setReactionTime] = useState(null);
  const [history, setHistory] = useState([]);
  const [bestTime, setBestTime] = useState(() => {
    return Number(localStorage.getItem('breakzone_reflex_best') || 0);
  });

  // Precision Clicker mode states
  const [targetScore, setTargetScore] = useState(0);
  const [targetTimeLeft, setTargetTimeLeft] = useState(15);
  const [currentTarget, setCurrentTarget] = useState({ x: 50, y: 50 });
  const precisionIntervalRef = useRef(null);

  const timerRef = useRef(null);
  const startTimeRef = useRef(0);

  const startRound = () => {
    if (mode === 'precision') {
      startPrecisionGame();
      return;
    }

    soundFx.playBlip(500, 0.05);
    setState('waiting');
    setReactionTime(null);

    // Random delay between 1.5 and 4.2 seconds
    const delay = Math.floor(Math.random() * 2700) + 1500;

    timerRef.current = setTimeout(() => {
      startTimeRef.current = performance.now();
      setState('ready');
      if (mode === 'audio') {
        soundFx.playBlip(1046, 0.1, 'sine'); // High C6 chime
      } else {
        soundFx.playBlip(880, 0.08, 'triangle');
      }
    }, delay);
  };

  const handleClickStage = () => {
    if (mode === 'precision') return; // Handled by target clicks

    if (state === 'idle') {
      startRound();
    } else if (state === 'waiting') {
      // Clicked too early!
      if (timerRef.current) clearTimeout(timerRef.current);
      soundFx.playGameOver();
      setState('early');
    } else if (state === 'ready') {
      // Valid reaction click
      const elapsed = Math.round(performance.now() - startTimeRef.current);
      setReactionTime(elapsed);
      soundFx.playSuccess();
      setState('result');

      setHistory((prev) => [elapsed, ...prev].slice(0, 5));

      if (bestTime === 0 || elapsed < bestTime) {
        setBestTime(elapsed);
        localStorage.setItem('breakzone_reflex_best', String(elapsed));
      }
      if (onScoreUpdate) onScoreUpdate(Math.max(10, 500 - elapsed));
    } else if (state === 'early' || state === 'result') {
      startRound();
    }
  };

  // Precision Mode Logic
  const startPrecisionGame = () => {
    soundFx.playBlip(620, 0.06);
    setTargetScore(0);
    setTargetTimeLeft(15);
    setState('playing');
    spawnNextTarget();

    if (precisionIntervalRef.current) clearInterval(precisionIntervalRef.current);
    precisionIntervalRef.current = setInterval(() => {
      setTargetTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(precisionIntervalRef.current);
          soundFx.playSuccess();
          setState('precision_result');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const spawnNextTarget = () => {
    const x = Math.floor(Math.random() * 75) + 10;
    const y = Math.floor(Math.random() * 70) + 15;
    setCurrentTarget({ x, y });
  };

  const handleHitTarget = (e) => {
    e.stopPropagation();
    soundFx.playBlip(750, 0.06);
    setTargetScore((s) => {
      const next = s + 1;
      if (onScoreUpdate) onScoreUpdate(15);
      return next;
    });
    spawnNextTarget();
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (precisionIntervalRef.current) clearInterval(precisionIntervalRef.current);
    };
  }, []);

  const getTier = (ms) => {
    if (ms < 190) return { label: 'Top 1% (Esports Elite)', color: '#ffd166', emoji: '⚡' };
    if (ms < 240) return { label: 'Top 10% (Peak Alertness)', color: '#9c93fe', emoji: '🔥' };
    if (ms < 310) return { label: 'Average Focus (Optimal)', color: '#00e5b0', emoji: '🎯' };
    if (ms < 400) return { label: 'Mild Fatigue (Need Water)', color: '#f7aaaa', emoji: '☕' };
    return { label: 'Fatigued (Take a 5m Break)', color: '#ff4d6d', emoji: '😴' };
  };

  const avgTime =
    history.length > 0
      ? Math.round(history.reduce((a, b) => a + b, 0) / history.length)
      : 0;

  return (
    <div className="reflex-test-container">
      {/* Top Bar Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTimeOutline /> Avg (Last 5)
          </span>
          <span className="badge-value">{avgTime ? `${avgTime} ms` : '--'}</span>
        </div>

        {/* Mode Selector */}
        <div className="reflex-mode-pills">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`reflex-mode-btn ${mode === m.id ? 'active' : ''}`}
              onClick={() => {
                soundFx.playBlip(520, 0.04);
                setMode(m.id);
                setState('idle');
              }}
            >
              <span>{m.icon}</span> {m.label}
            </button>
          ))}
        </div>

        <div className="arcade-score-badge highscore">
          <span className="badge-label">
            <IoTrophyOutline /> BEST
          </span>
          <span className="badge-value">{bestTime ? `${bestTime} ms` : '--'}</span>
        </div>
      </div>

      {/* Main Reflex Click Stage */}
      {mode !== 'precision' ? (
        <div
          className={`reflex-stage stage-${state} mode-${mode}`}
          onClick={handleClickStage}
        >
          {state === 'idle' && (
            <div className="stage-content">
              <span className="stage-icon">
                {mode === 'audio' ? <IoVolumeHighOutline /> : <IoFlashOutline />}
              </span>
              <h3>
                {mode === 'audio'
                  ? 'Click to Start Audio Test'
                  : 'Click anywhere to Start'}
              </h3>
              <p>
                {mode === 'audio'
                  ? 'Listen carefully. Click the millisecond you hear the chime!'
                  : 'Wait for screen to turn GREEN. Then click as fast as humanly possible!'}
              </p>
            </div>
          )}

          {state === 'waiting' && (
            <div className="stage-content">
              <div className="pulse-waiting-ring" />
              <h3>{mode === 'audio' ? 'Listening...' : 'Wait for green...'}</h3>
              <p>Do not click yet or you will get a penalty!</p>
            </div>
          )}

          {state === 'ready' && (
            <div className="stage-content">
              <span className="stage-icon flash">⚡</span>
              <h2 className="ready-shout">CLICK NOW!</h2>
            </div>
          )}

          {state === 'early' && (
            <div className="stage-content">
              <span className="stage-icon">⚠️</span>
              <h3>Clicked Too Early!</h3>
              <p>Your reflexes jumped the gun. Click anywhere to retry.</p>
            </div>
          )}

          {state === 'result' && reactionTime && (
            <div className="stage-content result-content">
              <div
                className="result-pill"
                style={{ color: getTier(reactionTime).color }}
              >
                {getTier(reactionTime).emoji} {getTier(reactionTime).label}
              </div>
              <h1 className="result-ms">{reactionTime} ms</h1>
              <p className="click-again-hint">Click anywhere to benchmark again</p>
            </div>
          )}
        </div>
      ) : (
        /* Target Precision Clicker Canvas */
        <div className="precision-stage">
          {state !== 'playing' && (
            <div className="stage-content">
              <span className="stage-icon">🎯</span>
              <h3>15-Second Target Precision Sprint</h3>
              {state === 'precision_result' && (
                <p className="final-score-text">
                  Targets Pulverized: <strong>{targetScore}</strong>
                </p>
              )}
              <button
                type="button"
                className="btn-arcade-play"
                onClick={startPrecisionGame}
              >
                {state === 'precision_result' ? 'Retry Sprint' : 'Start 15s Sprint'}
              </button>
            </div>
          )}

          {state === 'playing' && (
            <div className="precision-active-field">
              <div className="precision-timer-badge">
                <IoTimeOutline /> Time: {targetTimeLeft}s &bull; Hits: {targetScore}
              </div>
              <button
                type="button"
                className="precision-target-orb"
                style={{
                  left: `${currentTarget.x}%`,
                  top: `${currentTarget.y}%`,
                }}
                onClick={handleHitTarget}
              >
                <IoDiscOutline />
              </button>
            </div>
          )}
        </div>
      )}

      {/* History Trend Mini-Bars */}
      {history.length > 0 && mode !== 'precision' && (
        <div className="reflex-history-strip">
          <span className="strip-title">Recent Reaction Trend:</span>
          <div className="history-bars-row">
            {history.map((time, idx) => (
              <div key={idx} className="trend-bar-col">
                <span className="bar-val">{time}ms</span>
                <div
                  className="bar-fill"
                  style={{
                    height: `${Math.min(100, Math.max(20, (500 - time) / 3))}%`,
                    background: getTier(time).color,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
