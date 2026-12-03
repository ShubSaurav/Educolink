import { useEffect, useRef, useState } from 'react';
import {
  IoSendOutline, IoBookOutline, IoBookmarkOutline,
  IoThumbsUpOutline, IoThumbsDownOutline, IoShieldOutline,
} from 'react-icons/io5';
import TeachingStepPanel from './TeachingStepPanel';

const QUICK_STARTERS = [
  { label: 'Binary Search (DSA)', prompt: 'Explain Binary Search step by step with visual pointers.', subject: 'DSA' },
  { label: 'Sqrt via Binary Search', prompt: 'Find square root using Binary Search on answer space.', subject: 'DSA' },
  { label: 'Hinglish Recursion', prompt: 'Bhaiya recursion aur call stack frames aasan bhasha me samjha do.', subject: 'Programming' },
  { label: 'TCP 3-Way Handshake', prompt: 'Visualize TCP 3-way handshake with SYN, SYN-ACK, and ACK.', subject: 'Computer Networks' },
  { label: 'Derivative Slope', prompt: 'Show tangent slope derivative of f(x) = x^2 at x = 2.', subject: 'Mathematics' },
];

export default function ConversationPanel({
  turns,
  streamingText,
  loading,
  error,
  activeStepIdx,
  onSelectStep,
  onSendMessage,
  onHintViewed,
  onCheckUnderstanding,
  onRevealAnswer,
  onSaveQuestion,
  onSubmitFeedback,
  requireCitations,
  onToggleRequireCitations,
}) {
  const [input, setInput] = useState('');
  const [showCitationsFor, setShowCitationsFor] = useState(null);
  const feedEndRef = useRef(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, streamingText, loading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    onSendMessage(text);
  };

  return (
    <section className="ait-conversation holo-card">
      <div className="ait-messages-area">
        {(!turns || turns.length === 0) && !streamingText ? (
          <div className="ait-empty-hero">
            <h3>Your Personal AI Learning Companion</h3>
            <p>
              Ask doubts in English, Hindi, or Hinglish. I break problems down step-by-step, visualize them live, cite your notes, and remember what you mastered.
            </p>
            <div className="ait-starters-grid">
              {QUICK_STARTERS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="ait-starter-chip"
                  onClick={() => onSendMessage(s.prompt, s.subject)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ait-feed">
            {turns.map((turn, idx) => {
              const isLatestTutor = turn.role === 'tutor' && idx === turns.length - 1;
              const citations = turn.citations || turn.plan?.citations || [];
              const plan = turn.plan || (turn.role === 'tutor' ? {
                tutor_reply: turn.content,
                pedagogical_stage: turn.pedagogical_stage || 'guide_step',
                teaching_steps: turn.teaching_steps || [],
                socratic_question: turn.socratic_question,
                progressive_hints: turn.progressive_hints || [],
                recommended_next_questions: [],
              } : null);

              return (
                <div key={turn.id || idx} className={`ait-turn ${turn.role}`}>
                  <div className="ait-turn-meta">
                    <span className="ait-turn-role">
                      {turn.role === 'student' ? 'You' : 'AI Tutor Companion'}
                    </span>
                    {turn.classified_subject && (
                      <span className="ait-meta-pill">{turn.classified_subject}</span>
                    )}
                    {turn.classified_intent && (
                      <span className="ait-meta-pill">{turn.classified_intent.replace(/_/g, ' ')}</span>
                    )}
                    {turn.provider_used && (
                      <span className="ait-meta-pill">{turn.provider_used}</span>
                    )}
                    {turn.role === 'student' && (
                      <button
                        type="button"
                        className="ait-save-q-btn"
                        onClick={() => onSaveQuestion?.(turn.content)}
                        title="Save question"
                      >
                        <IoBookmarkOutline />
                      </button>
                    )}
                  </div>

                  <div className={`ait-bubble ${plan?.pedagogical_stage === 'refuse_insufficient_evidence' ? 'refusal' : ''}`}>
                    <p className="ait-reply-text">{turn.content || plan?.tutor_reply}</p>

                    {isLatestTutor && plan && (
                      <TeachingStepPanel
                        plan={plan}
                        activeStepIdx={activeStepIdx}
                        onSelectStep={onSelectStep}
                        onHintViewed={onHintViewed}
                        onCheckUnderstanding={onCheckUnderstanding}
                        onRevealAnswer={onRevealAnswer}
                      />
                    )}

                    {citations.length > 0 && (
                      <div className="ait-citations-wrap">
                        <button
                          type="button"
                          className="ait-citations-toggle"
                          onClick={() => setShowCitationsFor(showCitationsFor === turn.id ? null : turn.id)}
                        >
                          <IoBookOutline /> Sources Cited ({citations.length})
                        </button>

                        {showCitationsFor === turn.id && (
                          <div className="ait-citations-list">
                            {citations.map((c, ci) => (
                              <div key={ci} className="ait-citation-card">
                                <div className="ait-citation-head">
                                  <strong>{c.document_title}</strong>
                                  <span>p.{c.page_number} · {c.scope} · score {c.relevance_score}</span>
                                </div>
                                <p>{c.excerpt}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {turn.role === 'tutor' && turn.id && (
                      <div className="ait-feedback-row">
                        <span>Helpful?</span>
                        <button type="button" onClick={() => onSubmitFeedback?.(turn.id, 5, true)} aria-label="Thumbs up">
                          <IoThumbsUpOutline />
                        </button>
                        <button type="button" onClick={() => onSubmitFeedback?.(turn.id, 2, false)} aria-label="Thumbs down">
                          <IoThumbsDownOutline />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {streamingText && (
              <div className="ait-turn tutor">
                <div className="ait-turn-meta">
                  <span className="ait-turn-role">AI Tutor Companion · Streaming</span>
                </div>
                <div className="ait-bubble">
                  <p className="ait-reply-text">{streamingText}</p>
                </div>
              </div>
            )}

            {loading && !streamingText && (
              <div className="ait-loading-row">Thinking & checking learning memory...</div>
            )}
            <div ref={feedEndRef} />
          </div>
        )}
      </div>

      {error && <div className="ait-error-banner">{error}</div>}

      <form className="ait-input-form" onSubmit={handleSubmit}>
        <label className="ait-strict-cite-toggle" title="Refuse to answer unless grounded evidence exists in shared KB or your uploaded notes">
          <input
            type="checkbox"
            checked={requireCitations}
            onChange={(e) => onToggleRequireCitations(e.target.checked)}
          />
          <IoShieldOutline />
          <span>Strict Citations</span>
        </label>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask in English, Hindi, or Hinglish (e.g., Binary Search dry run samjhao)..."
          disabled={loading}
        />

        <button type="submit" className="btn-primary ait-send-btn" disabled={loading || !input.trim()}>
          <IoSendOutline /> Send
        </button>
      </form>
    </section>
  );
}
