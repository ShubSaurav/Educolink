import { useState, useRef, useEffect } from 'react';
import {
  IoFlashOutline,
  IoTimeOutline,
  IoTrophyOutline,
  IoRefresh,
  IoCheckmarkCircle,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

export default function ReflexTest({ onScoreUpdate }) {
  const [state, setState] = useState('idle'); // 'idle' | 'waiting' | 'ready' | 'early' | 'result'
  const [reactionTime, setReactionTime] = useState(null);
  const [history, setHistory] = useState([]);
  const [bestTime, setBestTime] = useState(() => {
    return Number(localStorage.getItem('breakzone_reflex_best') || 0);
  });

  const timerRef = useRef(null);
  const startTimeRef = useRef(0);

  const startRound = () => {
    soundFx.playBlip(500, 0.05);
    setState('waiting');
    setReactionTime(null);

    // Random delay between 1.5 and 4.2 seconds
    const delay = Math.floor(Math.random() * 2700) + 1500;

    timerRef.current = setTimeout(() => {
      startTimeRef.current = performance.now();
      setState('ready');
      soundFx.playBlip(880, 0.08, 'triangle');
    }, delay);
  };

  const handleClickStage = () => {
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

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const getTier = (ms) => {
    if (ms < 190) return { label: 'Godlike Reflexes', color: '#ffd166', emoji: '⚡' };
    if (ms < 240) return { label: 'Pro Gamer Speed', color: '#9c93fe', emoji: '🔥' };
    if (ms < 310) return { label: 'Sharp & Alert', color: '#00e5b0', emoji: '✨' };
    if (ms < 400) return { label: 'Mild Fatigue', color: '#f7aaaa', emoji: '☕' };
    return { label: 'Needs Sleep', color: '#ff4d6d', emoji: '😴' };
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

        <div className="reflex-status-badge">
          <IoFlashOutline />
          <span>Reflex Sprint</span>
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTrophyOutline /> Best
          </span>
          <span className="badge-value highlight">
            {bestTime ? `${bestTime} ms` : '--'}
          </span>
        </div>
      </div>

      {/* Interactive Reflex Stage */}
      <div
        className={`reflex-stage ${state}`}
        onClick={handleClickStage}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') handleClickStage();
        }}
      >
        {state === 'idle' && (
          <div className="reflex-prompt">
            <div className="reflex-orb">
              <IoFlashOutline />
            </div>
            <h2>Click to Benchmark Reaction</h2>
            <p>When screen flashes Mint Green, click as fast as humanly possible.</p>
            <span className="click-hint">Click Anywhere To Begin</span>
          </div>
        )}

        {state === 'waiting' && (
          <div className="reflex-prompt">
            <div className="pulsing-wait-ring" />
            <h2>Wait for Green...</h2>
            <p>Hold your finger steady. Do not click yet!</p>
          </div>
        )}

        {state === 'ready' && (
          <div className="reflex-prompt ready">
            <h1 className="ready-text">CLICK NOW!</h1>
          </div>
        )}

        {state === 'early' && (
          <div className="reflex-prompt early">
            <div className="warning-icon">⚠️</div>
            <h2>Too Fast!</h2>
            <p>You clicked before the signal turned green.</p>
            <span className="click-hint">Click to try again</span>
          </div>
        )}

        {state === 'result' && (
          <div className="reflex-prompt result">
            <div className="result-ms">{reactionTime} ms</div>
            {(() => {
              const tier = getTier(reactionTime);
              return (
                <div
                  className="result-tier-pill"
                  style={{ borderColor: tier.color, color: tier.color }}
                >
                  <span>{tier.emoji}</span>
                  <strong>{tier.label}</strong>
                </div>
              );
            })()}
            <p className="subtext">Human visual reaction average is ~250ms.</p>
            <span className="click-hint">Click to test again</span>
          </div>
        )}
      </div>

      {/* Trial History Chips */}
      {history.length > 0 && (
        <div className="reflex-history-strip">
          <span className="history-label">Recent Attempts:</span>
          {history.map((ms, idx) => (
            <span key={idx} className="history-chip">
              <IoCheckmarkCircle /> {ms} ms
            </span>
          ))}
          <button
            type="button"
            className="history-reset-btn"
            onClick={() => setHistory([])}
            title="Clear history"
          >
            <IoRefresh />
          </button>
        </div>
      )}
    </div>
  );
}
