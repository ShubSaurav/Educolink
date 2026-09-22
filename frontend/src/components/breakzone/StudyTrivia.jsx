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
    category: 'Neuroscience',
    question: 'What is the scientifically recommended duration for a peak-intensity study sprint?',
    options: ['25-50 minutes', '3-4 hours without stopping', '10 minutes only', 'Until complete exhaustion'],
    answer: 0,
    explanation: 'The Pomodoro & Ultradian rhythm research shows our brain sustains peak neuro-focus for 25 to 50 minutes before diminishing returns set in.',
  },
  {
    category: 'Memory Science',
    question: 'Which study method produces the highest long-term memory retention?',
    options: ['Passive re-reading', 'Active Recall & Self-Testing', 'Highlighting with multiple colors', 'Copying notes verbatim'],
    answer: 1,
    explanation: 'Active recall forces your brain to retrieve information from neural pathways, which strengthens synaptic connections up to 300% more than passive review.',
  },
  {
    category: 'Brain Health',
    question: 'How does taking a brief 5-minute break benefit memory consolidation?',
    options: ['It erases short-term memory', 'The hippocampus replays and cements new neural tracks', 'It stops all brain activity', 'It only helps physical muscles'],
    answer: 1,
    explanation: 'During wakeful rest, the brain’s default mode network and hippocampus rapidly replay freshly encoded memories at 20x speed, cementing long-term storage.',
  },
  {
    category: 'Acoustic Science',
    question: 'Which sound profile is proven most effective for shielding against speech distractions?',
    options: ['Loud heavy metal', 'Pink/Brown Noise & Gentle Rain', 'Talk radio podcasts', 'Random notification dings'],
    answer: 1,
    explanation: 'Pink noise and rain soundscapes provide a balanced frequency spectrum that masks conversational distractions without overstimulating the auditory cortex.',
  },
  {
    category: 'Stress Management',
    question: 'What physiological trick resets the nervous system during intense exam anxiety in under 30 seconds?',
    options: ['Rapid hyperventilation', 'The Physiological Sigh (2 quick inhales, 1 long slow exhale)', 'Staring at a bright screen', 'Holding breath until dizzy'],
    answer: 1,
    explanation: 'The physiological sigh rapidly re-inflates alveoli in the lungs and activates the vagus nerve, reducing heart rate and autonomic arousal in seconds.',
  },
  {
    category: 'Neuroscience',
    question: 'Which neurotransmitter is primarily responsible for the feeling of motivation and pursuit during learning?',
    options: ['Cortisol', 'Dopamine', 'Melatonin', 'Histamine'],
    answer: 1,
    explanation: 'Dopamine drives anticipation and focus. Rewarding yourself after completing small study milestones reinforces dopamine circuits for sustained drive.',
  },
  {
    category: 'Sleep Science',
    question: 'During which phase of sleep does semantic factual memory transfer into the neocortex for permanent storage?',
    options: ['Slow-Wave Deep Sleep (NREM 3)', 'Light drowsy sleep (NREM 1)', 'Walking around', 'Only during daytime daydreaming'],
    answer: 0,
    explanation: 'Slow-Wave Deep Sleep coordinates slow oscillations and sleep spindles that transfer facts from the temporary hippocampus into permanent cortical networks.',
  },
  {
    category: 'Cognitive Science',
    question: 'What is the "Spacing Effect" (Distributed Practice) in learning?',
    options: ['Leaving all studying until the final 12 hours', 'Reviewing material at expanding time intervals', 'Studying only with friends in large groups', 'Spacing out physically far from your desk'],
    answer: 1,
    explanation: 'Ebbinghaus’s Forgetting Curve demonstrates that reviewing material at increasing intervals (e.g., 1 day, 3 days, 1 week) cements retention exponentially.',
  },
];

export default function StudyTrivia({ onScoreUpdate }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const currentQ = TRIVIA_DATA[currentIdx];

  const handleSelectOption = (idx) => {
    if (selectedOpt !== null) return;

    setSelectedOpt(idx);
    const isCorrect = idx === currentQ.answer;

    if (isCorrect) {
      soundFx.playSuccess();
      const nextScore = score + 1;
      setScore(nextScore);
      if (onScoreUpdate) onScoreUpdate(25);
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

  const handleRestart = () => {
    soundFx.playBlip(520, 0.05);
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setIsFinished(false);
  };

  return (
    <div className="study-trivia-container">
      {/* Top Arcade Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">SCORE</span>
          <span className="badge-value">
            {score} / {TRIVIA_DATA.length}
          </span>
        </div>

        <div className="trivia-tag-badge">
          <IoSparkles />
          <span>{currentQ?.category || 'Cognitive Science'}</span>
        </div>

        <div className="arcade-score-badge highscore">
          <span className="badge-label">QUESTION</span>
          <span className="badge-value">
            {currentIdx + 1} of {TRIVIA_DATA.length}
          </span>
        </div>
      </div>

      {!isFinished ? (
        <div className="trivia-card">
          <h3 className="trivia-question">{currentQ.question}</h3>

          <div className="trivia-options-grid">
            {currentQ.options.map((option, idx) => {
              let optClass = '';
              if (selectedOpt !== null) {
                if (idx === currentQ.answer) optClass = 'correct';
                else if (selectedOpt === idx) optClass = 'wrong';
                else optClass = 'dimmed';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  className={`trivia-opt-btn ${optClass}`}
                  onClick={() => handleSelectOption(idx)}
                  disabled={selectedOpt !== null}
                >
                  <span className="opt-letter">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="opt-text">{option}</span>
                  {selectedOpt !== null && idx === currentQ.answer && (
                    <IoCheckmarkCircle className="opt-indicator correct" />
                  )}
                  {selectedOpt === idx && idx !== currentQ.answer && (
                    <IoCloseCircle className="opt-indicator wrong" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation block */}
          {selectedOpt !== null && (
            <div className="trivia-explanation-box">
              <div className="explanation-head">
                <IoBulbOutline /> Scientific Insight:
              </div>
              <p>{currentQ.explanation}</p>
              <button
                type="button"
                className="btn-arcade-play next-q-btn"
                onClick={handleNext}
              >
                {currentIdx + 1 < TRIVIA_DATA.length ? (
                  <>Next Question <IoArrowForward /></>
                ) : (
                  <>View Final Results <IoSparkles /></>
                )}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Results Report Card */
        <div className="trivia-results-card">
          <span className="results-emoji">🎓</span>
          <h2>Cognitive Sprint Complete!</h2>
          <p className="final-score-text">
            Score: <strong>{score}</strong> out of {TRIVIA_DATA.length} (
            {Math.round((score / TRIVIA_DATA.length) * 100)}%)
          </p>
          <div className="results-badge-pill">
            {score >= 7 ? 'Master of Neuro-Focus 🧠⚡' : score >= 5 ? 'Sharp Cognitive Strategist ✨' : 'Curious Learner 📚'}
          </div>
          <p className="results-tip">
            Applying these active recall &amp; recovery principles into your daily study sessions will multiply your retention and study efficiency.
          </p>
          <button type="button" className="btn-arcade-play" onClick={handleRestart}>
            <IoRefresh /> Retake Sprint
          </button>
        </div>
      )}
    </div>
  );
}
