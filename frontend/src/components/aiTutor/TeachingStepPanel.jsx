import { useState } from 'react';
import {
  IoBulbOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline,
  IoChevronForwardOutline, IoEyeOutline,
} from 'react-icons/io5';

export default function TeachingStepPanel({
  plan,
  activeStepIdx,
  onSelectStep,
  onHintViewed,
  onCheckUnderstanding,
  onRevealAnswer,
}) {
  const [revealedHints, setRevealedHints] = useState(0);

  if (!plan || !plan.teaching_steps?.length) return null;

  const hints = plan.progressive_hints || [];
  const steps = plan.teaching_steps || [];

  const handleShowHint = () => {
    const nextCount = Math.min(hints.length, revealedHints + 1);
    setRevealedHints(nextCount);
    onHintViewed?.(nextCount);
  };

  return (
    <div className="ait-teaching-panel">
      <div className="ait-step-progress-header">
        <span className="ait-stage-pill">{plan.pedagogical_stage.replace(/_/g, ' ')}</span>
        <span className="ait-step-counter">
          Step {Math.min(activeStepIdx + 1, steps.length)} of {steps.length}
        </span>
      </div>

      <div className="ait-steps-tabs">
        {steps.map((st, idx) => (
          <button
            key={st.step_number}
            type="button"
            className={`ait-step-tab ${idx === activeStepIdx ? 'active' : ''}`}
            onClick={() => onSelectStep(idx)}
          >
            <span>{st.step_number}. {st.title}</span>
          </button>
        ))}
      </div>

      {steps[activeStepIdx] && (
        <div className="ait-active-step-card">
          <div className="ait-active-step-title">{steps[activeStepIdx].title}</div>
          <p className="ait-active-step-body">{steps[activeStepIdx].explanation}</p>
          {steps[activeStepIdx].key_takeaway && (
            <div className="ait-takeaway-line">
              <strong>Key Takeaway:</strong> {steps[activeStepIdx].key_takeaway}
            </div>
          )}
        </div>
      )}

      {plan.socratic_question && (
        <div className="ait-socratic-box">
          <div className="ait-socratic-label">Check-In Question</div>
          <p>{plan.socratic_question}</p>
          <div className="ait-check-actions">
            <button type="button" className="ait-check-btn ok" onClick={() => onCheckUnderstanding?.(true)}>
              <IoCheckmarkCircleOutline /> Got It
            </button>
            <button type="button" className="ait-check-btn retry" onClick={() => onCheckUnderstanding?.(false)}>
              <IoCloseCircleOutline /> Need Practice
            </button>
            {activeStepIdx + 1 < steps.length && (
              <button type="button" className="ait-check-btn next" onClick={() => onSelectStep(activeStepIdx + 1)}>
                Next Step <IoChevronForwardOutline />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="ait-hints-bar">
        {hints.length > 0 && revealedHints < hints.length && (
          <button type="button" className="ait-hint-btn" onClick={handleShowHint}>
            <IoBulbOutline /> Show Progressive Hint ({revealedHints}/{hints.length})
          </button>
        )}
        <button type="button" className="ait-reveal-btn" onClick={onRevealAnswer}>
          <IoEyeOutline /> Walk Through Full Solution
        </button>
      </div>

      {revealedHints > 0 && (
        <div className="ait-hints-list">
          {hints.slice(0, revealedHints).map((h, i) => (
            <div key={i} className="ait-hint-item">{h}</div>
          ))}
        </div>
      )}
    </div>
  );
}
