import { useState } from 'react';
import {
  IoCheckmarkCircle,
  IoCloseCircle,
  IoRefresh,
  IoTrophyOutline,
  IoSparkles,
  IoArrowForward,
  IoBulbOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const TRIVIA_DATA = [
  {
    question: 'What is the scientifically recommended duration for a high-intensity study sprint?',
    options: ['25-50 minutes', '3-4 hours without stopping', '10 minutes only', 'Until complete exhaustion'],
    answer: 0,
    explanation: 'The Pomodoro & Ultradian rhythm research shows our brain sustains peak neuro-focus for 25 to 50 minutes before diminishing returns set in.',
  },
  {
    question: 'Which study method produces the highest long-term memory retention?',
    options: ['Passive re-reading', 'Active Recall & Self-Testing', 'Highlighting with multiple colors', 'Copying notes verbatim'],
    answer: 1,
    explanation: 'Active recall forces your brain to retrieve information from neural pathways, which strengthens synaptic connections up to 300% more than passive review.',
  },
  {
    question: 'How does taking a brief 5-minute break benefit memory consolidation?',
    options: ['It erases short-term memory', 'The hippocampus replays and cements new neural tracks', 'It stops all brain activity', 'It only helps physical muscles'],
    answer: 1,
    explanation: 'During wakeful rest, the brain’s default mode network and hippocampus rapidly replay freshly encoded memories at 20x speed, cementing long-term storage.',
  },
  {
    question: 'Which sound profile is proven most effective for shielding against speech distractions?',
    options: ['Loud heavy metal', 'Pink/Brown Noise & Gentle Rain', 'Talk radio podcasts', 'Random notification dings'],
    answer: 1,
    explanation: 'Pink noise and rain soundscapes provide a balanced frequency spectrum that masks conversational distractions without overstimulating the auditory cortex.',
  },
  {
    question: 'What physiological trick resets the nervous system during intense exam anxiety?',
    options: ['Rapid hyperventilation', 'The Physiological Sigh (2 quick inhales, 1 long slow exhale)', 'Staring at a bright screen', 'Holding breath until dizzy'],
    answer: 1,
    explanation: 'The physiological sigh rapidly re-inflates alveoli in the lungs and activates the vagus nerve, reducing heart rate and autonomic arousal in seconds.',
  },
];

export default function StudyTrivia({ onScoreUpdate }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const currentQ = TRIVIA_DATA[currentIdx];

  const handleSelectOption = (idx) => {
    if (selectedOpt !== null) return; // Prevent multiple answers

    setSelectedOpt(idx);
    const isCorrect = idx === currentQ.answer;

    if (isCorrect) {
      soundFx.playSuccess();
      const nextScore = score + 1;
      setScore(nextScore);
      if (onScoreUpdate) onScoreUpdate(20);
    } else {
      soundFx.playGameOver();
    }
  };

  const handleNext = () => {
    soundFx.playBlip(540, 0.05);
    if (currentIdx + 1 < TRIVIA_DATA.length) {
      setCurrentIdx(currentIdx + 1);
      setSelectedOpt(null);
    } else {
      soundFx.playSuccess();
      setIsFinished(true);
    }
  };

  const restartQuiz = () => {
    soundFx.playBlip(600, 0.08);
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setIsFinished(false);
  };

  return (
    <div className="study-trivia-container">
      {/* Top Bar */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">Score</span>
          <span className="badge-value highlight">
            {score}/{TRIVIA_DATA.length}
          </span>
        </div>

        <div className="trivia-progress-bar">
          <div
            className="trivia-progress-fill"
            style={{ width: `${((currentIdx + 1) / TRIVIA_DATA.length) * 100}%` }}
          />
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">Question</span>
          <span className="badge-value">
            {currentIdx + 1} of {TRIVIA_DATA.length}
          </span>
        </div>
      </div>

      {/* Quiz Stage */}
      {!isFinished ? (
        <div className="trivia-card-stage">
          <h3 className="trivia-question-text">{currentQ.question}</h3>

          <div className="trivia-options-grid">
            {currentQ.options.map((option, idx) => {
              const isSelected = selectedOpt === idx;
              const isCorrect = idx === currentQ.answer;
              let btnClass = 'trivia-option-btn';

              if (selectedOpt !== null) {
                if (isCorrect) btnClass += ' correct';
                else if (isSelected) btnClass += ' wrong';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  className={btnClass}
                  onClick={() => handleSelectOption(idx)}
                  disabled={selectedOpt !== null}
                >
                  <span className="option-index">{String.fromCharCode(65 + idx)}</span>
                  <span className="option-label">{option}</span>
                  {selectedOpt !== null && (
                    <span className="option-status-icon">
                      {isCorrect ? <IoCheckmarkCircle /> : isSelected ? <IoCloseCircle /> : null}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation reveal */}
          {selectedOpt !== null && (
            <div className="trivia-explanation-card">
              <div className="explanation-title">
                <IoBulbOutline /> Cognitive Science Insight
              </div>
              <p>{currentQ.explanation}</p>
              <button type="button" className="btn-arcade-play next-btn" onClick={handleNext}>
                {currentIdx + 1 < TRIVIA_DATA.length ? (
                  <>
                    Next Question <IoArrowForward />
                  </>
                ) : (
                  'View Results'
                )}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Finished Screen */
        <div className="snake-overlay-card victory">
          <div className="record-banner">
            <IoSparkles /> Trivia Mastered
          </div>
          <h3>Quiz Completed!</h3>
          <div className="gameover-stats">
            <div>
              <span>Final Accuracy</span>
              <strong>{Math.round((score / TRIVIA_DATA.length) * 100)}%</strong>
            </div>
            <div>
              <span>Correct Answers</span>
              <strong>
                {score} / {TRIVIA_DATA.length}
              </strong>
            </div>
          </div>
          <button type="button" className="btn-arcade-play" onClick={restartQuiz}>
            <IoRefresh /> Retake Trivia
          </button>
        </div>
      )}
    </div>
  );
}
