import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  IoRefresh,
  IoTrophyOutline,
  IoSparkles,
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
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const CARD_SYMBOLS = [
  { key: 'sparkles', icon: <IoSparkles />, name: 'Focus' },
  { key: 'flame', icon: <IoFlameOutline />, name: 'Energy' },
  { key: 'book', icon: <IoBookOutline />, name: 'Wisdom' },
  { key: 'headset', icon: <IoHeadsetOutline />, name: 'Rhythm' },
  { key: 'rocket', icon: <IoRocketOutline />, name: 'Launch' },
  { key: 'flash', icon: <IoFlashOutline />, name: 'Reflex' },
  { key: 'cafe', icon: <IoCafeOutline />, name: 'Pause' },
  { key: 'bulb', icon: <IoBulbOutline />, name: 'Insight' },
];

function generateShuffledDeck() {
  const deck = [];
  CARD_SYMBOLS.forEach((item, index) => {
    deck.push({ id: `${item.key}-1`, key: item.key, icon: item.icon, name: item.name });
    deck.push({ id: `${item.key}-2`, key: item.key, icon: item.icon, name: item.name });
  });

  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export default function MemoryMatrix({ onScoreUpdate }) {
  const [deck, setDeck] = useState(() => generateShuffledDeck());
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const [timer, setTimer] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [bestMoves, setBestMoves] = useState(() => {
    return Number(localStorage.getItem('breakzone_memory_best') || 0);
  });

  // Stopwatch timer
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
    // Prevent clicking if already 2 cards flipped, card already flipped, or matched
    if (flipped.length === 2 || flipped.includes(index) || matched.includes(index)) {
      return;
    }

    soundFx.playCardFlip();

    if (!isRunning) {
      setIsRunning(true);
    }

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;

      if (deck[firstIdx].key === deck[secondIdx].key) {
        // Match found!
        soundFx.playEat();
        const nextMatched = [...matched, firstIdx, secondIdx];
        setMatched(nextMatched);
        setFlipped([]);

        if (nextMatched.length === deck.length) {
          // All pairs found!
          soundFx.playSuccess();
          setCompleted(true);
          setIsRunning(false);

          const totalMoves = moves + 1;
          if (bestMoves === 0 || totalMoves < bestMoves) {
            setBestMoves(totalMoves);
            localStorage.setItem('breakzone_memory_best', String(totalMoves));
          }
          if (onScoreUpdate) onScoreUpdate(Math.max(10, 200 - totalMoves * 5));
        }
      } else {
        // Not a match, flip back after 800ms
        setTimeout(() => {
          setFlipped([]);
        }, 800);
      }
    }
  };

  const resetGame = () => {
    soundFx.playBlip(550, 0.06);
    setDeck(generateShuffledDeck());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setTimer(0);
    setIsRunning(false);
    setCompleted(false);
  };

  const getStarRating = () => {
    if (moves <= 14) return 3;
    if (moves <= 20) return 2;
    return 1;
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  return (
    <div className="memory-matrix-container">
      {/* Top Bar */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTimeOutline /> Time
          </span>
          <span className="badge-value highlight">{formatTime(timer)}</span>
        </div>

        <div className="memory-stats-center">
          <span className="moves-chip">Moves: {moves}</span>
          <span className="pairs-chip">
            Pairs: {matched.length / 2}/{deck.length / 2}
          </span>
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTrophyOutline /> Best Moves
          </span>
          <span className="badge-value">{bestMoves ? bestMoves : '--'}</span>
        </div>
      </div>

      {/* 4x4 Grid of 3D Cards */}
      <div className="memory-grid-stage">
        <div className="memory-cards-grid">
          {deck.map((card, index) => {
            const isOpen = flipped.includes(index) || matched.includes(index);
            const isMatched = matched.includes(index);

            return (
              <motion.button
                key={card.id}
                type="button"
                className={`memory-3d-card ${isOpen ? 'is-open' : ''} ${isMatched ? 'is-matched' : ''}`}
                onClick={() => handleCardClick(index)}
                whileHover={!isOpen ? { scale: 1.05 } : {}}
                whileTap={!isOpen ? { scale: 0.96 } : {}}
                aria-label={`Memory card ${index + 1}: ${isOpen ? card.name : 'hidden'}`}
              >
                <div className="card-face card-back">
                  <div className="card-back-pattern">✦</div>
                </div>
                <div className="card-face card-front">
                  <div className="card-icon-symbol">{card.icon}</div>
                  <span className="card-symbol-name">{card.name}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Victory Celebration Modal */}
        {completed && (
          <div className="snake-overlay-card victory">
            <div className="record-banner">
              <IoSparkles /> Cognitive Matrix Cleared!
            </div>
            <h3>Superb Memory Recall!</h3>
            <div className="stars-earned">
              {Array.from({ length: 3 }).map((_, i) => (
                <IoStar
                  key={i}
                  className={`star-svg ${i < getStarRating() ? 'earned' : 'empty'}`}
                />
              ))}
            </div>
            <div className="gameover-stats">
              <div>
                <span>Total Moves</span>
                <strong>{moves}</strong>
              </div>
              <div>
                <span>Elapsed Time</span>
                <strong>{formatTime(timer)}</strong>
              </div>
            </div>
            <button type="button" className="btn-arcade-play" onClick={resetGame}>
              <IoRefresh /> New Round
            </button>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="snake-bottom-controls">
        <button type="button" className="action-btn restart" onClick={resetGame}>
          <IoRefresh /> Reset Grid
        </button>
      </div>
    </div>
  );
}
