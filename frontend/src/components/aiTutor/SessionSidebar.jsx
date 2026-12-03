import { useState } from 'react';
import {
  IoAddOutline, IoSearchOutline, IoTrashOutline, IoChatbubbleOutline,
  IoCloudUploadOutline, IoDocumentTextOutline, IoBookmarkOutline,
} from 'react-icons/io5';

export default function SessionSidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  documents,
  uploading,
  onUploadDocument,
  onDeleteDocument,
  savedQuestions,
  onSelectSavedQuestion,
  subject,
}) {
  const [search, setSearch] = useState('');
  const [docTitle, setDocTitle] = useState('');

  const filteredSessions = (sessions || []).filter((s) =>
    `${s.title} ${s.subject}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadDocument(file, docTitle || file.name, subject);
    setDocTitle('');
    e.target.value = '';
  };

  return (
    <aside className="ait-sidebar holo-card">
      <button type="button" className="ait-new-session-btn" onClick={onNewSession}>
        <IoAddOutline /> New Learning Session
      </button>

      <div className="ait-search-box">
        <IoSearchOutline />
        <input
          type="text"
          placeholder="Search sessions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="ait-sidebar-section">
        <div className="ait-section-title">Session History</div>
        <div className="ait-session-list">
          {filteredSessions.length === 0 ? (
            <div className="ait-muted">No sessions yet. Ask a question to begin.</div>
          ) : (
            filteredSessions.map((s) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                className={`ait-session-item ${s.id === activeSessionId ? 'active' : ''}`}
                onClick={() => onSelectSession(s.id)}
                onKeyDown={(e) => e.key === 'Enter' && onSelectSession(s.id)}
              >
                <IoChatbubbleOutline />
                <div className="ait-session-meta">
                  <span className="ait-session-title">{s.title}</span>
                  <span className="ait-session-sub">{s.subject}</span>
                </div>
                <button
                  type="button"
                  className="ait-icon-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(s.id);
                  }}
                  aria-label="Delete session"
                >
                  <IoTrashOutline />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="ait-sidebar-section">
        <div className="ait-section-title">Private Study Docs (RAG)</div>
        <input
          type="text"
          className="ait-doc-title-input"
          placeholder="Optional note title..."
          value={docTitle}
          onChange={(e) => setDocTitle(e.target.value)}
        />
        <label className={`ait-upload-label ${uploading ? 'disabled' : ''}`}>
          <IoCloudUploadOutline />
          <span>{uploading ? 'Indexing...' : 'Upload PDF / Notes'}</span>
          <input
            type="file"
            accept=".pdf,.txt,.md,.csv"
            onChange={handleFileChange}
            disabled={uploading}
            hidden
          />
        </label>

        <div className="ait-doc-list">
          {(documents || []).slice(0, 6).map((d) => (
            <div key={d.id} className="ait-doc-item">
              <IoDocumentTextOutline />
              <div className="ait-doc-meta">
                <span className="ait-doc-title">{d.title}</span>
                <span className="ait-doc-sub">
                  {d.scope === 'shared' ? 'Shared KB' : 'Private'} · {d.ingestion_status}
                </span>
              </div>
              {d.scope === 'private' && (
                <button
                  type="button"
                  className="ait-icon-danger"
                  onClick={() => onDeleteDocument(d.id)}
                  aria-label="Delete private document"
                >
                  <IoTrashOutline />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {savedQuestions?.length > 0 && (
        <div className="ait-sidebar-section">
          <div className="ait-section-title">Saved Questions</div>
          <div className="ait-saved-list">
            {savedQuestions.map((q, i) => (
              <button
                key={i}
                type="button"
                className="ait-saved-chip"
                onClick={() => onSelectSavedQuestion(q)}
              >
                <IoBookmarkOutline /> <span>{q}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
