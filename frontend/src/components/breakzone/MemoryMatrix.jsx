import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  IoRefresh,
  IoTrophyOutline,
  IoCompassOutline,
  IoStar,
  IoTimeOutline,
  IoFlameOutline,
  IoBookOutline,
  IoHeadsetOutline,
  IoRocketOutline,
  IoFlashOutline,
  IoCafeOutline,
  IoBulbOutline,
  IoHeartOutline,
  IoPlanetOutline,
  IoDiamondOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const ALL_CARD_SYMBOLS = [
  { key: 'compass', icon: <IoCompassOutline />, name: 'Focus' },
  { key: 'flame', icon: <IoFlameOutline />, name: 'Energy' },
  { key: 'book', icon: <IoBookOutline />, name: 'Wisdom' },
  { key: 'headset', icon: <IoHeadsetOutline />, name: 'Rhythm' },
  { key: 'rocket', icon: <IoRocketOutline />, name: 'Launch' },
  { key: 'flash', icon: <IoFlashOutline />, name: 'Reflex' },
  { key: 'cafe', icon: <IoCafeOutline />, name: 'Pause' },
  { key: 'bulb', icon: <IoBulbOutline />, name: 'Insight' },
  { key: 'planet', icon: <IoPlanetOutline />, name: 'Cosmos' },
  { key: 'diamond', icon: <IoDiamondOutline />, name: 'Clarity' },
];

const DIFFICULTIES = {
  easy: { label: 'Easy (12)', pairs: 6 },
  medium: { label: 'Standard (16)', pairs: 8 },
  hard: { label: 'Hard (20)', pairs: 10 },
};

function generateDeck(pairsCount = 8) {
  const chosen = ALL_CARD_SYMBOLS.slice(0, pairsCount);
  const deck = [];
  chosen.forEach((item) => {
    deck.push({ id: `${item.key}-1`, key: item.key, icon: item.icon, name: item.name });
    deck.push({ id: `${item.key}-2`, key: item.key, icon: item.icon, name: item.name });
  });

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export default function MemoryMatrix({ onScoreUpdate }) {
  const [difficulty, setDifficulty] = useState('medium');
  const [deck, setDeck] = useState(() => generateDeck(8));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const [timer, setTimer] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bestMoves, setBestMoves] = useState(() => {
    return Number(localStorage.getItem('breakzone_memory_best') || 0);
  });

  const resetGame = useCallback(
    (diff = difficulty) => {
      soundFx.playBlip(520, 0.04);
      setDeck(generateDeck(DIFFICULTIES[diff].pairs));
      setFlipped([]);
      setMatched([]);
      setMoves(0);
      setTimer(0);
      setIsRunning(false);
      setCompleted(false);
      setStreak(0);
    },
    [difficulty]
  );

  useEffect(() => {
    let interval = null;
    if (isRunning && !completed) {
      interval = setInterval(() => {
        setTimer((t) => t + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, completed]);

  const handleCardClick = (index) => {
    if (flipped.length === 2 || flipped.includes(index) || matched.includes(index)) {
      return;
    }

    soundFx.playCardFlip();
    if (!isRunning) setIsRunning(true);

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;

      if (deck[firstIdx].key === deck[secondIdx].key) {
        // Matched!
        soundFx.playSuccess();
        const nextStreak = streak + 1;
        setStreak(nextStreak);

        const pts = 20 * nextStreak;
        if (onScoreUpdate) onScoreUpdate(pts);

        setTimeout(() => {
          const nextMatched = [...matched, firstIdx, secondIdx];
          setMatched(nextMatched);
          setFlipped([]);

          // Check if board complete
          if (nextMatched.length === deck.length) {
            setCompleted(true);
            setIsRunning(false);
            if (bestMoves === 0 || moves + 1 < bestMoves) {
              setBestMoves(moves + 1);
              localStorage.setItem('breakzone_memory_best', String(moves + 1));
            }
          }
        }, 500);
      } else {
        // Mismatch
        setStreak(0);
        setTimeout(() => {
          setFlipped([]);
        }, 850);
      }
    }
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="memory-matrix-container">
      {/* Top Bar Stats & Difficulty */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">MOVES</span>
          <span className="badge-value">{moves}</span>
        </div>

        {/* Difficulty Selector */}
        <div className="memory-diff-selector">
          {Object.entries(DIFFICULTIES).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              className={`memory-diff-btn ${difficulty === key ? 'active' : ''}`}
              onClick={() => {
                setDifficulty(key);
                resetGame(key);
              }}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        {streak > 1 && (
          <div className="active-powerup-chip">
            <IoFlameOutline />
            <span>Synapse Streak x{streak}!</span>
          </div>
        )}

        <div className="arcade-score-badge highscore">
          <span className="badge-label">
            <IoTimeOutline /> TIME
          </span>
          <span className="badge-value">{formatTime(timer)}</span>
        </div>
      </div>

      {/* Card Grid */}
      <div className={`memory-grid-board pairs-${DIFFICULTIES[difficulty].pairs}`}>
        {deck.map((card, idx) => {
          const isFlipped = flipped.includes(idx);
          const isMatched = matched.includes(idx);

          return (
            <motion.div
              key={card.id}
              className={`memory-card-wrap ${isFlipped ? 'flipped' : ''} ${
                isMatched ? 'matched' : ''
              }`}
              onClick={() => handleCardClick(idx)}
              whileHover={{ scale: isMatched ? 1 : 1.04 }}
              whileTap={{ scale: 0.96 }}
            >
              <div className="card-inner">
                {/* Back side (Face down) */}
                <div className="card-face card-back">
                  <span className="card-back-pattern">✦</span>
                </div>

                {/* Front side (Face up) */}
                <div className="card-face card-front">
                  <span className="card-symbol-icon">{card.icon}</span>
                  <span className="card-symbol-name">{card.name}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Victory Overlay */}
      {completed && (
        <div className="canvas-overlay victory-overlay">
          <div className="overlay-card">
            <span className="overlay-emoji">🧠</span>
            <h3>Synapse Synchronized!</h3>
            <p>
              Completed in <strong>{moves} moves</strong> and <strong>{formatTime(timer)}</strong>.
            </p>
            <button
              type="button"
              className="btn-arcade-play"
              onClick={() => resetGame(difficulty)}
            >
              <IoRefresh /> Play Again
            </button>
          </div>
        </div>
      )}

      {/* Bottom Actions */}
      <div className="memory-bottom-bar">
        <button
          type="button"
          className="btn-arcade-action"
          onClick={() => resetGame(difficulty)}
        >
          <IoRefresh /> Shuffle Deck
        </button>
      </div>
    </div>
  );
}
