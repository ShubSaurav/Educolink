import { useState, useRef, useEffect } from 'react';
import {
  IoChatbubblesOutline,
  IoSchoolOutline,
  IoHandLeftOutline,
  IoSendOutline,
  IoCloseOutline,
  IoPersonOutline,
} from 'react-icons/io5';
import { askEducoAssist } from '../../services/api';

export default function CollabChatDrawer({
  isOpen,
  onClose,
  socket,
  chatMessages,
  onSendChat,
  userName,
  token,
  raisedHands = [], // [{ socketId, userName, timestamp }]
}) {
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'ai' | 'hands'
  const [inputText, setInputText] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: "👋 Hi study group! I'm Alex, your in-meeting AI Study Co-Pilot. Ask me anything, or tap a shortcut below to summarize your session or generate group quiz questions!",
    },
  ]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, aiMessages]);

  if (!isOpen) return null;

  const handleSendGroupChat = () => {
    if (!inputText.trim()) return;
    onSendChat(inputText.trim());
    setInputText('');
  };

  const handleAskAI = async (promptToAsk) => {
    const query = (promptToAsk || aiInput).trim();
    if (!query || isAiThinking) return;

    setAiInput('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: query };
    setAiMessages((prev) => [...prev, userMsg]);
    setIsAiThinking(true);

    try {
      const response = await askEducoAssist(query, { token });
      const answer = response?.answer || "I've reviewed that concept. What specific part would you like to explore deeper?";
      setAiMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: answer }]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: "I'm having a slight connection blip with the AI cloud service. Let's try once more!",
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  return (
    <div className="collab-chat-drawer" role="complementary" aria-label="Collab Room Side Drawer">
      {/* Drawer Top Tabs */}
      <div className="collab-drawer-tabs">
        <button
          className={`collab-drawer-tab ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          <IoChatbubblesOutline /> Chat
        </button>
        <button
          className={`collab-drawer-tab ${activeTab === 'ai' ? 'active' : ''}`}
          onClick={() => setActiveTab('ai')}
        >
          <IoSchoolOutline style={{ color: '#00d4b8' }} /> Alex AI
        </button>
        <button
          className={`collab-drawer-tab ${activeTab === 'hands' ? 'active' : ''}`}
          onClick={() => setActiveTab('hands')}
        >
          <IoHandLeftOutline style={{ color: '#fbbf24' }} /> Hands ({raisedHands.length})
        </button>
        <button
          style={{ background: 'none', border: 'none', color: '#94a3b8', padding: '0 12px', cursor: 'pointer', fontSize: '1.25rem' }}
          onClick={onClose}
          title="Close Drawer"
        >
          <IoCloseOutline />
        </button>
      </div>

      {/* ── Group Chat Tab ── */}
      {activeTab === 'chat' && (
        <>
          <div className="collab-chat-body">
            {chatMessages.length === 0 && (
              <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.85rem', marginTop: '40px' }}>
                No messages yet. Say hello to your group! 👋
              </p>
            )}
            {chatMessages.map((msg, idx) => {
              const isMine = msg.from === socket?.id;
              return (
                <div key={idx} className={`collab-bubble ${isMine ? 'mine' : 'other'}`}>
                  {!isMine && (
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#9c93fe', marginBottom: '2px' }}>
                      {msg.userName}
                    </div>
                  )}
                  <div>{msg.text}</div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <div className="collab-drawer-input-bar">
            <input
              className="collab-drawer-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Message study room..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendGroupChat();
              }}
            />
            <button className="collab-drawer-send-btn" onClick={handleSendGroupChat} disabled={!inputText.trim()}>
              <IoSendOutline />
            </button>
          </div>
        </>
      )}

      {/* ── Alex AI Co-Pilot Tab ── */}
      {activeTab === 'ai' && (
        <>
          <div className="collab-chat-body">
            <div className="collab-ai-chips">
              <button
                className="collab-ai-chip"
                onClick={() => handleAskAI('Give our study group 3 quick conceptual quiz questions on our current topic.')}
              >
                🎯 3 Quiz Questions
              </button>
              <button
                className="collab-ai-chip"
                onClick={() => handleAskAI('Summarize the key study takeaways and formulas for this topic.')}
              >
                📝 Summarize Takeaways
              </button>
              <button
                className="collab-ai-chip"
                onClick={() => handleAskAI('Explain this complex topic in simple terms with an everyday analogy.')}
              >
                💡 Explain with Analogy
              </button>
            </div>

            {aiMessages.map((msg) => (
              <div key={msg.id} className={`collab-bubble ${msg.role === 'user' ? 'mine' : 'ai'}`}>
                {msg.role === 'assistant' && (
                  <div className="collab-ai-badge">
                    <IoSchoolOutline /> Alex AI Co-Pilot
                  </div>
                )}
                <div>{msg.text}</div>
              </div>
            ))}

            {isAiThinking && (
              <div className="collab-bubble ai" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="collab-live-dot" /> Alex is analyzing...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="collab-drawer-input-bar">
            <input
              className="collab-drawer-input"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Ask Alex AI Tutor anything..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAskAI();
              }}
            />
            <button className="collab-drawer-send-btn" onClick={() => handleAskAI()} disabled={!aiInput.trim() || isAiThinking}>
              <IoSendOutline />
            </button>
          </div>
        </>
      )}

      {/* ── Speaker Hand Queue Tab ── */}
      {activeTab === 'hands' && (
        <div className="collab-chat-body">
          <h4 style={{ margin: '0 0 10px', fontSize: '0.9rem', color: '#94a3b8' }}>Speaker Queue</h4>
          {raisedHands.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.85rem', marginTop: '30px' }}>
              No hands currently raised. Click the Hand icon in the dock to raise your hand!
            </p>
          ) : (
            raisedHands.map((h, i) => (
              <div
                key={h.socketId || i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: '#f59e0b',
                      color: '#fff',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    #{i + 1}
                  </span>
                  <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{h.userName}</span>
                </div>
                <IoHandLeftOutline style={{ color: '#fbbf24', fontSize: '1.2rem' }} />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
