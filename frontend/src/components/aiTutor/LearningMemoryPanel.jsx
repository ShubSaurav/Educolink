import { useState } from 'react';
import {
  IoTrashOutline, IoCreateOutline, IoCheckmarkOutline,
  IoCloseOutline, IoAlertCircleOutline, IoSparklesOutline,
} from 'react-icons/io5';
import VisualizationEngine from './visualizations/VisualizationEngine';

export default function LearningMemoryPanel({
  memoryEnabled,
  onToggleMemory,
  memories,
  recalledLinks,
  profile,
  onEditMemory,
  onDeleteMemory,
  onClearAllMemory,
  onAskRecommended,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editSummary, setEditSummary] = useState('');
  const [editStatus, setEditStatus] = useState('active');
  const [confirmClear, setConfirmClear] = useState(false);

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditSummary(item.summary);
    setEditStatus(item.status || 'active');
  };

  const saveEdit = async (id) => {
    if (!editSummary.trim()) return;
    await onEditMemory(id, { summary: editSummary.trim(), status: editStatus });
    setEditingId(null);
  };

  const graphSpec = profile?.concept_graph?.nodes?.length > 0
    ? {
        schema_version: '1.0',
        viz_id: 'student_concept_graph',
        viz_type: 'concept_graph',
        title: 'Your Concept & Prerequisite Mastery Map',
        subject: 'Knowledge Graph',
        total_steps: 1,
        fallback_summary: 'Mastery across connected concepts.',
        nodes: profile.concept_graph.nodes.slice(0, 12).map((n) => ({
          id: n.id,
          label: n.name,
          mastery_pct: n.mastery_pct,
          status: n.status,
        })),
        edges: (profile.concept_graph.edges || []).map((e) => ({
          source: e.source_concept_id,
          target: e.target_concept_id,
          relationship: e.relationship_type,
        })),
        steps: [{ step_number: 1, caption: 'Concept mastery estimated via BKT baseline.', focus_node_id: null }],
      }
    : null;

  return (
    <div className="ait-memory-panel">
      {/* Opt-out / Privacy Controls */}
      <div className="ait-memory-control-bar">
        <div>
          <strong>Personal Learning Memory</strong>
          <div className="ait-muted">
            {memoryEnabled ? 'Active — recalls prior doubts & mistakes' : 'Paused — session-only ephemeral mode'}
          </div>
        </div>
        <div className="ait-memory-ctrl-actions">
          <button
            type="button"
            className={`ait-toggle-btn ${memoryEnabled ? 'on' : 'off'}`}
            onClick={() => onToggleMemory(!memoryEnabled)}
          >
            {memoryEnabled ? 'Enabled' : 'Disabled'}
          </button>
          {memories?.length > 0 && (
            confirmClear ? (
              <button type="button" className="ait-danger-btn" onClick={() => { onClearAllMemory(); setConfirmClear(false); }}>
                Confirm Wipe All
              </button>
            ) : (
              <button type="button" className="ait-sub-btn" onClick={() => setConfirmClear(true)}>
                Clear All
              </button>
            )
          )}
        </div>
      </div>

      {/* Quota & Active ML Model Indicator */}
      {profile?.usage_quota && (
        <div className="ait-quota-strip">
          <span>Model: <strong>{profile.active_knowledge_model || 'bkt_baseline'}</strong></span>
          <span>
            Today: {Number(profile.usage_quota.tokens_in || 0) + Number(profile.usage_quota.tokens_out || 0)} / {profile.usage_quota.daily_token_budget} tokens
          </span>
        </div>
      )}

      {/* Recalled Context For Current Question */}
      {recalledLinks?.length > 0 && (
        <div className="ait-mem-section">
          <h5>Connected From Your Earlier Sessions</h5>
          {recalledLinks.map((m) => (
            <div key={m.memory_id} className="ait-recalled-card">
              <div className="ait-recalled-type">{m.memory_type} · {m.relationship_reason}</div>
              <div>{m.summary}</div>
            </div>
          ))}
        </div>
      )}

      {/* Weak Areas & Concept Mastery Bars */}
      {profile?.weak_areas?.length > 0 && (
        <div className="ait-mem-section">
          <h5><IoAlertCircleOutline /> Detected Weak Areas</h5>
          <div className="ait-weak-list">
            {profile.weak_areas.map((w) => (
              <div key={w.concept_id} className="ait-weak-chip">
                <span>{w.name}</span>
                <strong>{w.mastery_pct}%</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {profile?.concept_mastery?.length > 0 && (
        <div className="ait-mem-section">
          <h5>Concept Mastery (BKT)</h5>
          <div className="ait-mastery-bars">
            {profile.concept_mastery.slice(0, 6).map((c) => (
              <div key={c.concept_id} className="ait-mastery-row">
                <div className="ait-mastery-labels">
                  <span>{c.name}</span>
                  <span>{c.mastery_pct}% ({c.attempts} tries)</span>
                </div>
                <div className="ait-mastery-track">
                  <div className={`ait-mastery-fill ${c.status}`} style={{ width: `${c.mastery_pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Personalized Recommended Practice Questions */}
      {profile?.recommendations?.length > 0 && (
        <div className="ait-mem-section">
          <h5><IoSparklesOutline /> Recommended Next Questions ({profile.ranker_version})</h5>
          <div className="ait-recs-list">
            {profile.recommendations.slice(0, 4).map((rec) => (
              <button
                key={rec.question_id}
                type="button"
                className="ait-rec-card"
                onClick={() => onAskRecommended(rec.prompt, rec.subject)}
              >
                <div className="ait-rec-meta">
                  <span>{rec.subject} · Difficulty {rec.difficulty}/5</span>
                  <span>Est. Success {Math.round(rec.predicted_success_prob * 100)}%</span>
                </div>
                <div className="ait-rec-prompt">{rec.prompt}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Concept Knowledge Graph */}
      {graphSpec && (
        <div className="ait-mem-section">
          <VisualizationEngine rawSpec={graphSpec} />
        </div>
      )}

      {/* View / Edit / Delete Stored Private Memories */}
      <div className="ait-mem-section">
        <h5>Stored Private Memory ({memories?.length || 0})</h5>
        {(!memories || memories.length === 0) ? (
          <div className="ait-muted">No private memory records yet.</div>
        ) : (
          <div className="ait-stored-list">
            {memories.map((item) => (
              <div key={item.id} className="ait-stored-card">
                {editingId === item.id ? (
                  <div className="ait-edit-form">
                    <input
                      type="text"
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                    />
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                      <option value="active">Active</option>
                      <option value="resolved">Resolved / Understood</option>
                      <option value="archived">Archived</option>
                    </select>
                    <button type="button" className="ait-check-btn ok" onClick={() => saveEdit(item.id)}>
                      <IoCheckmarkOutline /> Save
                    </button>
                    <button type="button" className="ait-sub-btn" onClick={() => setEditingId(null)}>
                      <IoCloseOutline />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="ait-stored-head">
                      <span className="ait-stored-badge">{item.memory_type} · {item.status}</span>
                      <div className="ait-stored-btns">
                        <button type="button" onClick={() => startEdit(item)} aria-label="Edit memory">
                          <IoCreateOutline />
                        </button>
                        <button type="button" onClick={() => onDeleteMemory(item.id)} aria-label="Delete memory">
                          <IoTrashOutline />
                        </button>
                      </div>
                    </div>
                    <div className="ait-stored-body">{item.summary}</div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
