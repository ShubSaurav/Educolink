import { useState, useEffect, useCallback, useRef } from 'react';
import {
  IoRefresh,
  IoCheckmark,
  IoClose,
  IoBulbOutline,
  IoTrophyOutline,
  IoSparkles,
  IoFlameOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const CATEGORIES = {
  neuro: {
    label: 'Neuroscience & Study',
    words: [
      { word: 'SYNAPSE', hint: 'The junction between two nerve cells where impulses pass.' },
      { word: 'NEURON', hint: 'The fundamental building block of the human brain.' },
      { word: 'MEMORY', hint: 'Brain capacity strengthened by active recall.' },
      { word: 'FOCUS', hint: 'The cognitive anchor of all deep study sessions.' },
      { word: 'CLARITY', hint: 'State of mental calmness and sharp perception.' },
      { word: 'DOPAMINE', hint: 'Neurochemical tied to motivation and learning reward.' },
      { word: 'REVISE', hint: 'Periodic review before critical examinations.' },
      { word: 'STAMINA', hint: 'Ability to sustain prolonged cognitive effort.' },
    ],
  },
  tech: {
    label: 'Code & Tech',
    words: [
      { word: 'ALGORITHM', hint: 'A step-by-step procedure for solving a computational problem.' },
      { word: 'VARIABLE', hint: 'A symbolic name associated with a value in memory.' },
      { word: 'FUNCTION', hint: 'A reusable block of organized logic.' },
      { word: 'DATABASE', hint: 'An organized collection of structured information.' },
      { word: 'TERMINAL', hint: 'Command line interface for fast developer execution.' },
      { word: 'COMPILER', hint: 'Translates source code into machine-executable binary.' },
    ],
  },
  mind: {
    label: 'Flow & Zen',
    words: [
      { word: 'SERENITY', hint: 'The state of being calm, peaceful, and untroubled.' },
      { word: 'BALANCE', hint: 'Harmonizing intense study with restorative breaks.' },
      { word: 'INSIGHT', hint: 'An intuitive understanding of a deep problem.' },
      { word: 'PATIENCE', hint: 'The capacity to endure delay without frustration.' },
      { word: 'WISDOM', hint: 'The combination of knowledge and sound discernment.' },
    ],
  },
};

function shuffleWord(word) {
  const arr = word.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const result = arr.join('');
  return result === word ? arr.reverse().join('') : result;
}

export default function WordScramble({ onScoreUpdate }) {
  const [category, setCategory] = useState('neuro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [scrambled, setScrambled] = useState('');
  const [guess, setGuess] = useState('');
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null);

  // Blitz mode (60s timer)
  const [isBlitz, setIsBlitz] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const timerRef = useRef(null);

  const wordBank = CATEGORIES[category].words;
  const currentItem = wordBank[currentIdx % wordBank.length];

  const loadWord = useCallback((idx) => {
    const target = wordBank[idx % wordBank.length];
    setScrambled(shuffleWord(target.word));
    setGuess('');
    setSelectedIndices([]);
    setShowHint(false);
    setFeedback(null);
  }, [wordBank]);

  useEffect(() => {
    loadWord(currentIdx);
  }, [currentIdx, loadWord]);

  // Blitz timer
  useEffect(() => {
    if (isBlitz && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((t) => {
          if (t <= 1) {
            clearInterval(timerRef.current);
            soundFx.playSuccess();
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isBlitz, timeLeft]);

  const handleTileClick = (letter, index) => {
    if (selectedIndices.includes(index) || guess.length >= currentItem.word.length) {
      return;
    }
    soundFx.playCardFlip();
    setGuess((prev) => prev + letter);
    setSelectedIndices((prev) => [...prev, index]);
  };

  const handleClear = () => {
    soundFx.playBlip(380, 0.04);
    setGuess('');
    setSelectedIndices([]);
    setFeedback(null);
  };

  const handleCheck = useCallback(() => {
    if (guess.toUpperCase() === currentItem.word) {
      soundFx.playSuccess();
      const points = 25 + streak * 5;
      const nextScore = score + points;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setFeedback({ type: 'success', msg: `Correct! +${points} pts` });
      if (onScoreUpdate) onScoreUpdate(points);

      setTimeout(() => {
        setCurrentIdx((idx) => (idx + 1) % wordBank.length);
      }, 900);
    } else {
      soundFx.playGameOver();
      setStreak(0);
      setFeedback({ type: 'error', msg: 'Not quite! Rearrange and try again.' });
    }
  }, [currentItem.word, guess, onScoreUpdate, score, streak, wordBank.length]);

  // Physical Keyboard Typing Support: A-Z, Backspace, Enter
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (selectedIndices.length > 0) {
          soundFx.playBlip(380, 0.04);
          setGuess((g) => g.slice(0, -1));
          setSelectedIndices((sel) => sel.slice(0, -1));
          setFeedback(null);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleCheck();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        const typed = e.key.toUpperCase();
        // Find first available scrambled tile with this letter
        const scrambledArr = scrambled.split('');
        const availableIdx = scrambledArr.findIndex(
          (char, idx) => char === typed && !selectedIndices.includes(idx)
        );
        if (availableIdx !== -1 && guess.length < currentItem.word.length) {
          handleTileClick(typed, availableIdx);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentItem.word.length, guess.length, handleCheck, scrambled, selectedIndices]);

  return (
    <div className="word-scramble-container">
      {/* Top Arcade Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">SCORE</span>
          <span className="badge-value">{score}</span>
        </div>

        {/* Categories */}
        <div className="scramble-cat-selector">
          {Object.entries(CATEGORIES).map(([catKey, catCfg]) => (
            <button
              key={catKey}
              type="button"
              className={`cat-pill-btn ${category === catKey ? 'active' : ''}`}
              onClick={() => {
                soundFx.playBlip(520, 0.04);
                setCategory(catKey);
                setCurrentIdx(0);
              }}
            >
              {catCfg.label}
            </button>
          ))}
        </div>

        <div className="arcade-score-badge streak-badge">
          <span className="badge-label">
            <IoFlameOutline /> STREAK
          </span>
          <span className="badge-value">{streak}</span>
        </div>
      </div>

      {/* Main Scramble Stage */}
      <div className="scramble-stage-card">
        <div className="scramble-word-indicator">
          Word {currentIdx + 1} of {wordBank.length} &bull; Type letters on keyboard or click
        </div>

        {/* Scrambled Letter Tiles */}
        <div className="scramble-tiles-row">
          {scrambled.split('').map((letter, idx) => {
            const isUsed = selectedIndices.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                className={`scramble-letter-tile ${isUsed ? 'used' : ''}`}
                onClick={() => handleTileClick(letter, idx)}
                disabled={isUsed}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {/* Guess Slots Row */}
        <div className="guess-slots-row">
          {currentItem.word.split('').map((_, idx) => {
            const char = guess[idx] || '';
            return (
              <div key={idx} className={`guess-slot ${char ? 'filled' : ''}`}>
                {char}
              </div>
            );
          })}
        </div>

        {/* Feedback Message */}
        {feedback && (
          <div className={`scramble-feedback ${feedback.type}`}>
            {feedback.msg}
          </div>
        )}

        {/* Hint Block */}
        <div className="scramble-hint-wrap">
          {showHint ? (
            <p className="hint-text-revealed">
              <IoBulbOutline /> {currentItem.hint}
            </p>
          ) : (
            <button
              type="button"
              className="btn-show-hint"
              onClick={() => {
                soundFx.playBlip(600, 0.04);
                setShowHint(true);
              }}
            >
              <IoBulbOutline /> Need a Clue?
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="scramble-actions-row">
          <button
            type="button"
            className="btn-arcade-action"
            onClick={handleClear}
            disabled={guess.length === 0}
          >
            <IoClose /> Clear (Backspace)
          </button>
          <button
            type="button"
            className="btn-arcade-play"
            onClick={handleCheck}
            disabled={guess.length !== currentItem.word.length}
          >
            <IoCheckmark /> Submit Word (Enter)
          </button>
          <button
            type="button"
            className="btn-arcade-action"
            onClick={() => setCurrentIdx((i) => (i + 1) % wordBank.length)}
          >
            <IoRefresh /> Skip
          </button>
        </div>
      </div>
    </div>
  );
}
