import { useState, useEffect, useRef } from 'react';
import { IoDownloadOutline, IoCopyOutline, IoCheckmarkOutline } from 'react-icons/io5';

const DEFAULT_NOTES_TEMPLATE = `# 🎓 Study Session Notes & Agenda

### 🎯 Today's Goal:
- [ ] Understand key conceptual formulas
- [ ] Review textbook problems (Ch 4)
- [ ] Group quiz preparation

### 💡 Key Takeaways & Discussion:
- Point 1: 
- Point 2: 

### 📝 Action Items:
- [ ] Submit assignment by 5 PM
`;

export default function CollabNotesStudio({ socket, roomId }) {
  const [title, setTitle] = useState('Study Session Agenda');
  const [notes, setNotes] = useState(DEFAULT_NOTES_TEMPLATE);
  const [copied, setCopied] = useState(false);
  const isRemoteRef = useRef(false);

  useEffect(() => {
    if (!socket) return undefined;

    const handleRemoteNotes = ({ notes: remoteNotes }) => {
      if (typeof remoteNotes === 'string') {
        isRemoteRef.current = true;
        setNotes(remoteNotes);
      }
    };

    socket.on('room:notes:update', handleRemoteNotes);
    return () => socket.off('room:notes:update', handleRemoteNotes);
  }, [socket]);

  const handleChange = (e) => {
    const nextVal = e.target.value;
    setNotes(nextVal);

    if (socket?.connected && !isRemoteRef.current) {
      socket.emit('room:notes:update', { notes: nextVal });
    }
    isRemoteRef.current = false;
  };

  const copyNotes = () => {
    navigator.clipboard.writeText(notes);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadNotes = () => {
    const blob = new Blob([notes], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'study-notes'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="collab-notes-stage">
      <div className="collab-notes-topbar">
        <input
          className="collab-notes-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Session Title..."
        />

        <div className="collab-notes-actions">
          <button
            className="collab-tab-btn"
            style={{ color: '#475569', background: '#f1f5f9' }}
            onClick={copyNotes}
          >
            {copied ? <IoCheckmarkOutline style={{ color: '#10b981' }} /> : <IoCopyOutline />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            className="collab-tab-btn"
            style={{ color: '#475569', background: '#f1f5f9' }}
            onClick={downloadNotes}
            title="Download Markdown"
          >
            <IoDownloadOutline /> Export .md
          </button>
        </div>
      </div>

      <textarea
        className="collab-notes-textarea"
        value={notes}
        onChange={handleChange}
        placeholder="Type shared study notes here..."
      />
    </div>
  );
}
