import { useState, useEffect } from 'react';
import {
  IoRefresh,
  IoCheckmark,
  IoClose,
  IoBulbOutline,
  IoTrophyOutline,
  IoSparkles,
  IoFlameOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const WORD_BANK = [
  { word: 'FOCUS', hint: 'The cognitive anchor of all deep study sessions.' },
  { word: 'MEMORY', hint: 'Brain capacity strengthened by active recall.' },
  { word: 'LOGIC', hint: 'Systematic reasoning at the core of puzzle solving.' },
  { word: 'ENERGY', hint: 'Mindful breaks help restore and preserve this.' },
  { word: 'REVISE', hint: 'Periodic review before critical examinations.' },
  { word: 'NEURON', hint: 'The fundamental building block of the human brain.' },
  { word: 'CLARITY', hint: 'State of mental calmness and clear thinking.' },
  { word: 'WISDOM', hint: 'The combination of knowledge, experience, and good judgment.' },
  { word: 'STAMINA', hint: 'Ability to sustain prolonged cognitive and physical effort.' },
  { word: 'BALANCE', hint: 'Harmonizing intense study with genuine restorative rest.' },
];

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
  const [currentIdx, setCurrentIdx] = useState(0);
  const [scrambled, setScrambled] = useState('');
  const [guess, setGuess] = useState('');
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [showHint, setShowHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', msg: string }

  const currentItem = WORD_BANK[currentIdx];

  const loadNewWord = (idx) => {
    const target = WORD_BANK[idx];
    setScrambled(shuffleWord(target.word));
    setGuess('');
    setSelectedIndices([]);
    setShowHint(false);
    setFeedback(null);
  };

  useEffect(() => {
    loadNewWord(currentIdx);
  }, [currentIdx]);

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

  const handleCheck = () => {
    if (guess.toUpperCase() === currentItem.word) {
      soundFx.playSuccess();
      const points = 20 + streak * 5;
      const nextScore = score + points;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setFeedback({ type: 'success', msg: `Excellent! +${points} pts` });
      if (onScoreUpdate) onScoreUpdate(points);

      setTimeout(() => {
        const nextIdx = (currentIdx + 1) % WORD_BANK.length;
        setCurrentIdx(nextIdx);
      }, 1200);
    } else {
      soundFx.playGameOver();
      setStreak(0);
      setFeedback({ type: 'error', msg: 'Not quite! Try rearranging the letters.' });
    }
  };

  const nextWord = () => {
    soundFx.playBlip(550, 0.05);
    const nextIdx = (currentIdx + 1) % WORD_BANK.length;
    setCurrentIdx(nextIdx);
  };

  return (
    <div className="word-scramble-container">
      {/* Top Bar */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">Score</span>
          <span className="badge-value highlight">{score}</span>
        </div>

        <div className="scramble-streak-badge">
          <IoFlameOutline />
          <span>Streak: {streak}</span>
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTrophyOutline /> Word
          </span>
          <span className="badge-value">
            {currentIdx + 1}/{WORD_BANK.length}
          </span>
        </div>
      </div>

      {/* Scramble Stage */}
      <div className="scramble-stage">
        <div className="scramble-hint-box">
          <button
            type="button"
            className={`hint-toggle-btn ${showHint ? 'active' : ''}`}
            onClick={() => {
              soundFx.playBlip(480, 0.04);
              setShowHint(!showHint);
            }}
          >
            <IoBulbOutline /> {showHint ? 'Hide Hint' : 'Reveal Hint'}
          </button>
          {showHint && <p className="hint-text">{currentItem.hint}</p>}
        </div>

        {/* Scrambled Letter Tiles */}
        <div className="scrambled-tiles-rack">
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

        {/* Guess Slots */}
        <div className="guess-slots-rack">
          {Array.from({ length: currentItem.word.length }).map((_, idx) => (
            <div key={idx} className="guess-slot-box">
              {guess[idx] || ''}
            </div>
          ))}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className={`scramble-feedback-pill ${feedback.type}`}>
            {feedback.type === 'success' ? <IoCheckmark /> : <IoClose />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="scramble-actions-row">
          <button
            type="button"
            className="btn-arcade-play"
            onClick={handleCheck}
            disabled={guess.length !== currentItem.word.length}
          >
            <IoCheckmark /> Submit Word
          </button>
          <button type="button" className="btn-arcade-secondary" onClick={handleClear}>
            Clear
          </button>
          <button type="button" className="btn-arcade-secondary" onClick={nextWord}>
            Skip Word
          </button>
        </div>
      </div>
    </div>
  );
}
