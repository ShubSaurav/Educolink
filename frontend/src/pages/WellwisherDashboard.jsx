import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoAlertCircleOutline, IoChatbubblesOutline, IoCheckmarkCircleOutline,
  IoLinkOutline, IoPeopleOutline, IoSendOutline, IoTimerOutline, IoTimeOutline,
  IoLogoWhatsapp, IoTrashOutline, IoAddCircleOutline, IoSettingsOutline,
  IoPlayOutline, IoPauseOutline, IoStopOutline, IoRefreshOutline
} from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import {
  assignLearnerTask, clearMessages, getMessages, getWellwisherDashboard,
  linkLearnerAccount, unlinkLearnerAccount, reviewLearnerTask, sendMessage, updateLearnerFocusControl,
  updateWellwisherWhatsApp, updateWellwisherMasterPin, API_BASE_URL
} from '../services/api';
import { io } from 'socket.io-client';
import '../styles/wellwisher.css';

const emptyTaskForm = {
  learnerId: '',
  title: '',
  details: '',
  dueAt: '',
  durationMinutes: '',
  proofRequired: true,
};

export default function WellwisherDashboard() {
  const { user, token, isAuthenticated } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Forms & Inputs
  const [learnerEmail, setLearnerEmail] = useState('');
  const [linkMode, setLinkMode] = useState('email'); // 'email' | 'code'
  const [learnerInviteCode, setLearnerInviteCode] = useState('');
  const [taskForm, setTaskForm] = useState(emptyTaskForm);

  // WhatsApp
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [whatsappSaving, setWhatsappSaving] = useState(false);
  const [whatsappMsg, setWhatsappMsg] = useState('');

  // Master PIN
  const [masterPin, setMasterPin] = useState('');
  const [masterPinSaving, setMasterPinSaving] = useState(false);
  const [masterPinMsg, setMasterPinMsg] = useState('');

  // Per-learner focus durations
  const [focusDurations, setFocusDurations] = useState({});

  // Per-learner messages
  const [chatMessages, setChatMessages] = useState({}); // { learnerId: [] }
  const [chatInputs, setChatInputs] = useState({}); // { learnerId: '' }
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatEndRef = useRef({});

  // Real-time tracking
  const [onlineLearnerIds, setOnlineLearnerIds] = useState([]);
  const [idleLearnerIds, setIdleLearnerIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const socketRef = useRef(null);

  const addToast = (message) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  useEffect(() => {
    if (!token || user?.role !== 'wellwisher') return;

    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('user:identify', token);
    });

    socket.on('wellwisher:sync', ({ onlineLearnerIds: activeIds }) => {
      setOnlineLearnerIds(activeIds || []);
    });

    socket.on('learner:presence', ({ learnerId, status }) => {
      if (status === 'online') {
        setOnlineLearnerIds((prev) => Array.from(new Set([...prev, learnerId])));
        setIdleLearnerIds((prev) => prev.filter((id) => id !== learnerId));
      } else if (status === 'idle') {
        setOnlineLearnerIds((prev) => Array.from(new Set([...prev, learnerId])));
        setIdleLearnerIds((prev) => Array.from(new Set([...prev, learnerId])));
      } else {
        setOnlineLearnerIds((prev) => prev.filter((id) => id !== learnerId));
        setIdleLearnerIds((prev) => prev.filter((id) => id !== learnerId));
      }
    });

    socket.on('learner:notification', ({ message }) => {
      addToast(message);
    });

    socket.on('wellwisher:focus-updated', ({ learnerId, managedFocus }) => {
      setDashboard((prev) => {
        if (!prev?.learners) return prev;
        return {
          ...prev,
          learners: prev.learners.map((l) =>
            l.id === learnerId
              ? { ...l, preferences: { ...(l.preferences || {}), managedFocus } }
              : l
          ),
        };
      });
    });

    return () => {
      socket.emit('room:leave');
      socket.disconnect();
    };
  }, [token, user]);

  const loadDashboard = async ({ silent = false } = {}) => {
    if (!token) {
      setLoading(false);
      return;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const data = await getWellwisherDashboard(token);
      setDashboard(data);
      setError('');
      const firstLearnerId = data?.learners?.[0]?.id || '';
      setTaskForm((prev) => ({ ...prev, learnerId: prev.learnerId || firstLearnerId }));
      if (data?.wellwisher?.whatsappNumber) {
        setWhatsappNumber(data.wellwisher.whatsappNumber);
      }
      if (data?.wellwisher?.preferences?.masterFocusPin) {
        setMasterPin(data.wellwisher.preferences.masterFocusPin);
      }
      
      // Pre-load messages for all linked learners
      for (const learner of data?.learners || []) {
        loadChatMessages(learner.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const intervalId = window.setInterval(() => {
      loadDashboard({ silent: true });
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [token]);

  const learnerOptions = dashboard?.learners || [];
  
  // Helpers
  const showNotification = (msg, isError = false) => {
    addToast(isError ? `Error: ${msg}` : msg);
  };

  const handleLinkLearner = async (event) => {
    event.preventDefault();
    try {
      const payload = linkMode === 'code' ? { learnerCode: learnerInviteCode.trim().toUpperCase() } : { learnerEmail };
      await linkLearnerAccount(token, payload);
      setLearnerEmail('');
      setLearnerInviteCode('');
      showNotification('Learner connected successfully!');
      await loadDashboard({ silent: true });
    } catch (err) {
      showNotification(err.message, true);
    }
  };

  const handleUnlinkLearner = async (learnerId) => {
    if (!window.confirm('Are you sure you want to remove this learner?')) return;
    try {
      await unlinkLearnerAccount(token, learnerId);
      showNotification('Learner removed.');
      await loadDashboard({ silent: true });
    } catch (err) {
      showNotification(err.message, true);
    }
  };

  const handleAssignTask = async (learnerId, event) => {
    event.preventDefault();
    try {
      const currentTaskForm = { ...taskForm, learnerId };
      await assignLearnerTask(token, currentTaskForm);
      setTaskForm((prev) => ({ ...emptyTaskForm, learnerId: prev.learnerId }));
      showNotification('Task assigned successfully.');
      await loadDashboard({ silent: true });
    } catch (err) {
      showNotification(err.message, true);
    }
  };

  const handleFocusUpdate = async (learnerId, status) => {
    try {
      if (status === 'active' && !masterPin) {
        showNotification('Please configure your Master Focus PIN in the Settings first.', true);
        return;
      }
      const durationMinutes = focusDurations[learnerId] || 45;
      await updateLearnerFocusControl(token, { learnerId, status, durationMinutes, message: `Focus mode marked as ${status}` });
      showNotification(`Focus set to ${status}.`);
      await loadDashboard({ silent: true });
    } catch (err) {
      showNotification(err.message, true);
    }
  };

  const handleSaveWhatsApp = async (event) => {
    event.preventDefault();
    setWhatsappSaving(true);
    try {
      await updateWellwisherWhatsApp(token, whatsappNumber);
      setWhatsappMsg('WhatsApp alerts saved!');
    } catch (err) {
      setWhatsappMsg(err.message || 'Failed to save number.');
    } finally {
      setWhatsappSaving(false);
      setTimeout(() => setWhatsappMsg(''), 4000);
    }
  };

  const handleSaveMasterPin = async (event) => {
    event.preventDefault();
    setMasterPinSaving(true);
    try {
      await updateWellwisherMasterPin(token, masterPin);
      setMasterPinMsg('Master PIN saved!');
    } catch (err) {
      setMasterPinMsg(err.message || 'Failed to save PIN.');
    } finally {
      setMasterPinSaving(false);
      setTimeout(() => setMasterPinMsg(''), 4000);
    }
  };

  const loadChatMessages = async (learnerId) => {
    if (!token || !learnerId) return;
    try {
      const data = await getMessages(token, learnerId);
      setChatMessages((prev) => ({ ...prev, [learnerId]: data?.messages || [] }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendChat = async (learnerId) => {
    const text = (chatInputs[learnerId] || '').trim();
    if (!text || !learnerId) return;
    setChatLoading(true);
    try {
      await sendMessage(token, { receiverId: learnerId, text });
      setChatInputs((prev) => ({ ...prev, [learnerId]: '' }));
      await loadChatMessages(learnerId);
    } catch (err) {
      setChatError(err.message || 'Send failed.');
    } finally {
      setChatLoading(false);
    }
  };

  // Chat Auto-fetch
  useEffect(() => {
    if (!token) return undefined;
    const loadAllMessages = () => {
      learnerOptions.forEach(learner => loadChatMessages(learner.id));
    };
    const id = window.setInterval(loadAllMessages, 8000);
    return () => window.clearInterval(id);
  }, [token, learnerOptions]);

  // Scroll individual chats
  useEffect(() => {
    Object.keys(chatMessages).forEach(id => {
      const el = chatEndRef.current[id];
      if (el && el.parentElement) {
        el.parentElement.scrollTop = el.parentElement.scrollHeight;
      }
    });
  }, [chatMessages]);

  if (!isAuthenticated) {
    return (
      <div className="module-page" style={{ background: '#f8fafc', color: '#0f172a', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <h1>Session Expired</h1>
          <Link to="/wellwisher/login" className="ww-btn ww-btn-primary" style={{ width: 'fit-content', margin: '1rem auto' }}>Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ww-dashboard-container">
      <div className="ww-max-width">

        {/* Not Linked State */}
        {learnerOptions.length === 0 && !loading && (
          <motion.div className="ww-clay-panel ww-empty-state" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <IoLinkOutline />
            <h3>No Learner Connected</h3>
            <p style={{ color: 'var(--on-surface-variant)', marginBottom: '2rem' }}>Connect a learner using their registered Email or Invite Code to begin monitoring.</p>
            <form onSubmit={handleLinkLearner} style={{ maxWidth: '400px', margin: '0 auto' }}>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                <button type="button" className={`ww-btn ${linkMode === 'email' ? 'ww-btn-primary' : 'ww-btn-outline'}`} onClick={() => setLinkMode('email')} style={{ flex: 1 }}>By Email</button>
                <button type="button" className={`ww-btn ${linkMode === 'code' ? 'ww-btn-primary' : 'ww-btn-outline'}`} onClick={() => setLinkMode('code')} style={{ flex: 1 }}>By Code</button>
              </div>
              <input 
                className="ww-input" 
                type={linkMode === 'email' ? "email" : "text"} 
                maxLength={linkMode === 'code' ? 8 : undefined}
                placeholder={linkMode === 'email' ? "learner@email.com" : "e.g. AB3K7MNP"}
                value={linkMode === 'email' ? learnerEmail : learnerInviteCode}
                onChange={(e) => linkMode === 'email' ? setLearnerEmail(e.target.value) : setLearnerInviteCode(e.target.value.toUpperCase())}
                required 
              />
              <button type="submit" className="ww-btn ww-btn-primary" style={{ width: '100%' }}>Connect Learner</button>
            </form>
          </motion.div>
        )}

        {/* Linear Layout Flow (mapped for each linked learner) */}
        {!loading && learnerOptions.map((learner) => {
          const isIdle = idleLearnerIds.includes(learner.id);
          const isOnline = onlineLearnerIds.includes(learner.id);
          const msgs = chatMessages[learner.id] || [];
          const focusStatus = learner?.preferences?.managedFocus?.status || 'idle';
          const focusMins = learner?.preferences?.managedFocus?.durationMinutes || 0;
          const focusStarted = learner?.preferences?.managedFocus?.startedAt;
          
          let timeLeft = '';
          if (focusStatus === 'active' && focusStarted) {
            const end = new Date(focusStarted).getTime() + focusMins * 60000;
            const diff = Math.max(0, Math.floor((end - Date.now()) / 60000));
            timeLeft = diff > 0 ? `${diff}m left` : 'Expired';
          }

          
          return (
            <motion.div key={learner.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* 1. Learner Details & Online/Offline */}
              <div className="ww-clay-panel">
                <div className="ww-learner-summary">
                  <div className="ww-learner-identity">
                    <div className="ww-learner-avatar">{learner.name.charAt(0).toUpperCase()}</div>
                    <div>
                      <div className="ww-learner-name">{learner.name}</div>
                      <div className="ww-learner-email">{learner.email}</div>
                    </div>
                  </div>
                  <div className={`ww-status-badge ${isIdle ? 'ww-status-idle' : isOnline ? 'ww-status-online' : 'ww-status-offline'}`}>
                    <span className="ww-status-dot"></span> {isIdle ? 'Idle (Services Paused)' : isOnline ? 'Online' : 'Offline'}
                  </div>
                </div>

                <div className="ww-stats-row">
                  <div className="ww-stat-pill">
                    <div className="ww-stat-pill-title">Focus Status</div>
                    <div className="ww-stat-pill-value" style={{ textTransform: 'capitalize' }}>{learner.focus.status}</div>
                  </div>
                  <div className="ww-stat-pill">
                    <div className="ww-stat-pill-title">Focus Mins</div>
                    <div className="ww-stat-pill-value">{learner.analytics.totalFocusMinutes}</div>
                  </div>
                  <div className="ww-stat-pill">
                    <div className="ww-stat-pill-title">Tasks Done</div>
                    <div className="ww-stat-pill-value">{learner.analytics.completedTaskCount}</div>
                  </div>
                  <div className="ww-stat-pill">
                    <div className="ww-stat-pill-title">SOS Today</div>
                    <div className="ww-stat-pill-value" style={{ color: learner.analytics.sosTodayCount > 0 ? '#ef4444' : 'inherit' }}>{learner.analytics.sosTodayCount}</div>
                  </div>
                </div>
              </div>

              {/* 2. Message Center */}
              <div className="ww-clay-panel">
                 <div className="ww-section-header">
                   <div className="ww-section-title"><div className="ww-section-icon"><IoChatbubblesOutline /></div> Message Center</div>
                 </div>
                 <div className="ww-chat-window">
                    <div className="ww-chat-messages">
                      {msgs.length === 0 && <div style={{ margin: 'auto', color: 'var(--on-surface-variant)', fontWeight: 600 }}>No messages yet. Send a hello!</div>}
                      {msgs.map((m) => (
                        <div key={m.id} className={`ww-chat-bubble ${m.senderId === user?.id ? 'mine' : 'theirs'}`}>
                          {m.text}
                          <span className="ww-chat-time">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      ))}
                      <div ref={(el) => (chatEndRef.current[learner.id] = el)} />
                    </div>
                    <div className="ww-chat-input-area">
                      <input 
                        className="ww-input" 
                        style={{ margin: 0 }} 
                        placeholder="Type a message..." 
                        value={chatInputs[learner.id] || ''} 
                        onChange={(e) => setChatInputs((prev) => ({ ...prev, [learner.id]: e.target.value }))}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(learner.id); }}
                      />
                      <button className="ww-btn ww-btn-primary" style={{ padding: '0 1.5rem' }} onClick={() => handleSendChat(learner.id)} disabled={chatLoading || !(chatInputs[learner.id]||'').trim()}>
                        <IoSendOutline />
                      </button>
                    </div>
                 </div>
              </div>

              {/* 3. Focus Mode Center */}
              <div className="ww-clay-panel">
                <div className="ww-section-header">
                  <div className="ww-section-title"><div className="ww-section-icon" style={{ color: '#f59e0b' }}><IoTimerOutline /></div> Focus Mode Control</div>
                  {focusStatus === 'active' && timeLeft && (
                    <div style={{ background: '#fef3c7', color: '#b45309', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <IoTimerOutline /> {timeLeft}
                    </div>
                  )}
                </div>
                
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--on-surface-variant)' }}>Set Duration (Minutes)</label>
                  <input
                    className="ww-input"
                    type="number"
                    min="1"
                    max="480"
                    placeholder="45"
                    value={focusDurations[learner.id] || ''}
                    onChange={(e) => setFocusDurations((prev) => ({ ...prev, [learner.id]: Number(e.target.value) }))}
                    style={{ margin: 0, width: '150px' }}
                  />
                </div>

                <div className="ww-focus-grid">
                  <button className="ww-btn ww-btn-success" onClick={() => handleFocusUpdate(learner.id, 'active')}><IoPlayOutline /> Start Focus</button>
                  <button className="ww-btn ww-btn-outline" onClick={() => handleFocusUpdate(learner.id, 'paused')}><IoPauseOutline /> Pause</button>
                  <button className="ww-btn ww-btn-danger" onClick={() => handleFocusUpdate(learner.id, 'stopped')}><IoStopOutline /> Stop</button>
                  <button className="ww-btn ww-btn-primary" onClick={() => handleFocusUpdate(learner.id, 'idle')}><IoRefreshOutline /> Reset/End</button>
                </div>
              </div>

              {/* 3.b Active Session Logs */}
              <div className="ww-clay-panel">
                <div className="ww-section-header">
                  <div className="ww-section-title"><div className="ww-section-icon" style={{ color: '#0ea5e9' }}><IoTimeOutline /></div> Active Session Logs</div>
                </div>
                {(!learner.sessionLogs || learner.sessionLogs.length === 0) ? (
                  <div style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem' }}>No active sessions recorded yet.</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid rgba(0,0,0,0.05)', color: 'var(--on-surface-variant)' }}>
                          <th style={{ padding: '0.75rem 0.5rem' }}>In (Start Time)</th>
                          <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Duration</th>
                          <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Out (End Time)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...learner.sessionLogs].sort((a,b) => new Date(b.startedAt) - new Date(a.startedAt)).map(log => (
                          <tr key={log.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 500 }}>{new Date(log.startedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', color: '#0ea5e9', fontWeight: 600 }}>
                              {log.actualDurationMinutes !== null ? `${log.actualDurationMinutes} min` : <span style={{ color: '#10b981' }}>In Progress (Online)</span>}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: 'var(--on-surface-variant)' }}>
                              {log.endedAt ? new Date(log.endedAt).toLocaleTimeString([], { timeStyle: 'short' }) : '--:--'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 4. Task Assigned Center */}
              <div className="ww-clay-panel">
                <div className="ww-section-header">
                  <div className="ww-section-title"><div className="ww-section-icon" style={{ color: '#8b5cf6' }}><IoCheckmarkCircleOutline /></div> Task Assigned Center</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                  {/* Task Assigner Form */}
                  <form onSubmit={(e) => handleAssignTask(learner.id, e)} style={{ background: 'var(--surface-container-lowest)', border: '1px solid rgba(0,0,0,0.05)', borderRadius: '16px', padding: '1.25rem' }}>
                    <h4 style={{ margin: '0 0 1rem 0' }}>Deploy New Task</h4>
                    <input className="ww-input" type="text" placeholder="Task Title" value={taskForm.title} onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))} required />
                    <textarea className="ww-textarea" placeholder="Detailed Instructions" value={taskForm.details} onChange={(e) => setTaskForm((prev) => ({ ...prev, details: e.target.value }))} rows={2} />
                    <input className="ww-input" type="number" min="5" placeholder="Duration (mins)" value={taskForm.durationMinutes} onChange={(e) => setTaskForm((prev) => ({ ...prev, durationMinutes: e.target.value }))} />
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)' }}>
                      <input type="checkbox" checked={taskForm.proofRequired} onChange={(e) => setTaskForm((prev) => ({ ...prev, proofRequired: e.target.checked }))} />
                      <label>Require Evidence Upload</label>
                    </div>
                    <button type="submit" className="ww-btn ww-btn-primary" style={{ width: '100%', background: 'linear-gradient(135deg, #8b5cf6, #c0b3ff)' }}>Assign Task</button>
                  </form>
                  
                  {/* Tasks List */}
                  <div className="ww-tasks-list">
                    <h4 style={{ margin: '0 0 0.5rem 0' }}>Current Tasks</h4>
                    {learner.tasks.length === 0 && <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem' }}>No tasks assigned.</span>}
                    {learner.tasks.map(task => (
                      <div key={task.id} className="ww-task-item">
                        <div>
                          <div className="ww-task-title">{task.title}</div>
                          <div className="ww-task-subtitle" style={{ color: task.status === 'approved' ? '#10b981' : 'var(--on-surface-variant)' }}>Status: {task.status.toUpperCase()}</div>
                        </div>
                        {task.status !== 'approved' && (
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                             <button className="ww-btn ww-btn-success" style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }} onClick={() => reviewLearnerTask(token, task.id, 'approved').then(() => loadDashboard({silent:true}))}>Approve</button>
                             <button className="ww-btn ww-btn-outline" style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }} onClick={() => reviewLearnerTask(token, task.id, 'rejected').then(() => loadDashboard({silent:true}))}>Reject</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Wellwisher Settings */}
              <div className="ww-clay-panel" style={{ background: 'var(--surface-container-high)', border: 'none' }}>
                <div className="ww-section-header" style={{ borderBottomColor: 'rgba(0,0,0,0.1)' }}>
                  <div className="ww-section-title"><div className="ww-section-icon" style={{ background: 'white', color: '#334155' }}><IoSettingsOutline /></div> Wellwisher Settings</div>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.5rem', alignItems: 'flex-start' }}>
                  <form onSubmit={handleSaveWhatsApp}>
                    <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>WhatsApp Tab-Close Alerts</label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input className="ww-input" type="tel" placeholder="+91XXXXXXXXXX" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} required style={{ margin: 0 }} />
                      <button type="submit" className="ww-btn ww-btn-success" disabled={whatsappSaving}>{whatsappSaving ? '...' : 'Save'}</button>
                    </div>
                    {whatsappMsg && <span style={{ color: '#10b981', fontSize: '0.8rem', marginTop: '0.5rem', display: 'block' }}>{whatsappMsg}</span>}
                  </form>
                  
                  <form onSubmit={handleSaveMasterPin} style={{ borderLeft: '1px solid rgba(0,0,0,0.1)', paddingLeft: '1.5rem' }}>
                    <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Master Focus PIN</label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input className="ww-input" type="password" maxLength={6} placeholder="e.g. 4242" value={masterPin} onChange={(e) => setMasterPin(e.target.value.replace(/\D/g, ''))} required style={{ margin: 0 }} />
                      <button type="submit" className="ww-btn ww-btn-success" disabled={masterPinSaving}>{masterPinSaving ? '...' : 'Save'}</button>
                    </div>
                    {masterPinMsg && <span style={{ color: '#10b981', fontSize: '0.8rem', marginTop: '0.5rem', display: 'block' }}>{masterPinMsg}</span>}
                  </form>

                  <div style={{ borderLeft: '1px solid rgba(0,0,0,0.1)', paddingLeft: '1.5rem' }}>
                    <label style={{ fontWeight: 600, display: 'block', marginBottom: '0.5rem', color: '#ef4444' }}>Danger Zone</label>
                    <p style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', marginBottom: '1rem' }}>Disconnect from this learner.</p>
                    <button className="ww-btn ww-btn-danger" onClick={() => handleUnlinkLearner(learner.id)}><IoTrashOutline /> Remove</button>
                  </div>
                </div>
              </div>

            </motion.div>
          );
        })}
      </div>

      {/* Floating Toasts */}
      <div style={{ position: 'fixed', bottom: 20, right: 20, display: 'flex', flexDirection: 'column', gap: 10, zIndex: 9999 }}>
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div key={toast.id} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }} className="ww-toast">
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}