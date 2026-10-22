import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  IoVideocamOutline,
  IoVideocamOffOutline,
  IoMicOutline,
  IoMicOffOutline,
  IoCallOutline,
  IoCopyOutline,
  IoCheckmarkOutline,
  IoDesktopOutline,
  IoHandLeftOutline,
  IoExpandOutline,
  IoContractOutline,
  IoEaselOutline,
  IoCodeSlashOutline,
  IoDocumentTextOutline,
  IoShareSocialOutline,
  IoChatbubblesOutline,
  IoPeopleOutline,
  IoSendOutline,
  IoLinkOutline,
  IoTrashOutline,
  IoAddOutline,
  IoOpenOutline,
  IoTimeOutline,
} from 'react-icons/io5';

import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';
import '../styles/collabRoom.css';

import CollabLobby from '../components/collab/CollabLobby';
import CollabWhiteboard from '../components/collab/CollabWhiteboard';
import CollabCodeStudio from '../components/collab/CollabCodeStudio';
import CollabNotesStudio from '../components/collab/CollabNotesStudio';
import CollabReactions from '../components/collab/CollabReactions';
import CollabTimer from '../components/collab/CollabTimer';
import CollabChatDrawer from '../components/collab/CollabChatDrawer';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const QUICK_EMOJIS = ['👍', '🔥', '💡', '🧠', '🚀', '❤️', '👏', '🎉'];

function generateRoomCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  const seg = () => Array.from({ length: 3 }, () => chars[Math.floor(Math.random() * 26)]).join('');
  return `${seg()}-${seg()}-${seg()}`;
}

export default function StudyRoom() {
  const { user, token } = useAuth();
  const userName = user?.name || user?.email?.split('@')[0] || 'Scholar';
  const [searchParams] = useSearchParams();

  // ── Room State ──
  const [view, setView] = useState('lobby'); // 'lobby' | 'room'
  const [stageMode, setStageMode] = useState('gallery'); // 'gallery' | 'whiteboard' | 'code' | 'notes' | 'resources'
  const [roomId, setRoomId] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // ── Media & Controls ──
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [spotlightPeer, setSpotlightPeer] = useState(null);

  // ── Peers & Communication ──
  const [peers, setPeers] = useState([]); // [{ socketId, userName }]
  const [chatMessages, setChatMessages] = useState([]);
  const [raisedHands, setRaisedHands] = useState([]);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // ── Resources state ──
  const [resources, setResources] = useState([]);
  const [resourceForm, setResourceForm] = useState({ type: 'link', title: '', content: '' });
  const [showResourceForm, setShowResourceForm] = useState(false);
  const [copiedResId, setCopiedResId] = useState(null);

  // ── Refs ──
  const socketRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peerConnectionsRef = useRef({}); // socketId → RTCPeerConnection
  const remoteVideosRef = useRef({}); // socketId → HTMLVideoElement
  const remoteStreamsRef = useRef({}); // socketId → MediaStream
  const containerRef = useRef(null);

  // ── Cleanup ──
  const cleanup = useCallback(() => {
    Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
    peerConnectionsRef.current = {};
    remoteStreamsRef.current = {};
    remoteVideosRef.current = {};

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current = null;

    if (socketRef.current) {
      socketRef.current.emit('room:leave');
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  // ── Attach Local Stream When Room Mounts ──
  useEffect(() => {
    if (view === 'room' && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      localVideoRef.current.play().catch(() => {});
    }
  }, [view, stageMode, camOn]);

  // ── Peer Connection Helper ──
  const createPeerConnection = useCallback((remoteSocketId, remoteUserName) => {
    if (peerConnectionsRef.current[remoteSocketId]) {
      return peerConnectionsRef.current[remoteSocketId];
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current[remoteSocketId] = pc;

    // Attach local tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit('room:ice-candidate', {
          to: remoteSocketId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0];
      if (stream) {
        remoteStreamsRef.current[remoteSocketId] = stream;
        const videoEl = remoteVideosRef.current[remoteSocketId];
        if (videoEl) {
          videoEl.srcObject = stream;
          videoEl.play().catch(() => {});
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        pc.close();
        delete peerConnectionsRef.current[remoteSocketId];
        delete remoteStreamsRef.current[remoteSocketId];
        delete remoteVideosRef.current[remoteSocketId];
        setPeers((prev) => prev.filter((p) => p.socketId !== remoteSocketId));
      }
    };

    return pc;
  }, []);

  // ── Join Room Flow ──
  const joinStudioRoom = useCallback(async (codeToJoin, initialDevices = {}) => {
    const code = (codeToJoin || '').trim().toLowerCase();
    if (!code) return;

    const wantsCam = initialDevices.camOn !== false;
    const wantsMic = initialDevices.micOn !== false;
    setCamOn(wantsCam);
    setMicOn(wantsMic);

    let mediaStream = initialDevices.stream;
    const hasLiveVideoTrack = mediaStream && mediaStream.getVideoTracks().some((t) => t.readyState === 'live');

    // If stream is missing, tracks were ended, or camera is requested but not live:
    if (!mediaStream || (wantsCam && !hasLiveVideoTrack)) {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: wantsCam,
          audio: wantsMic,
        });
      } catch (err) {
        console.warn('getUserMedia room init fallback:', err);
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          setCamOn(false);
        } catch {
          mediaStream = new MediaStream();
          setCamOn(false);
          setMicOn(false);
        }
      }
    } else {
      const vTrack = mediaStream.getVideoTracks()[0];
      if (vTrack) vTrack.enabled = wantsCam;
      const aTrack = mediaStream.getAudioTracks()[0];
      if (aTrack) aTrack.enabled = wantsMic;
    }

    localStreamRef.current = mediaStream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = mediaStream;
      localVideoRef.current.play().catch(() => {});
    }

    setRoomId(code);
    setView('room');
    setStageMode('gallery');

    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: code, userName });
      socket.emit('room:resources:join', { roomId: code, userName });
    });

    socket.on('room:peers', async ({ peers: existingPeers }) => {
      setPeers(existingPeers || []);
      for (const peer of existingPeers || []) {
        const pc = createPeerConnection(peer.socketId, peer.userName);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('room:offer', { to: peer.socketId, offer });
        } catch (err) {
          console.error('[WebRTC] Offer error:', err);
        }
      }
    });

    socket.on('room:peer-joined', ({ socketId, userName: peerName }) => {
      setPeers((prev) => {
        if (prev.find((p) => p.socketId === socketId)) return prev;
        return [...prev, { socketId, userName: peerName }];
      });
    });

    socket.on('room:offer', async ({ from, offer, userName: peerName }) => {
      const pc = createPeerConnection(from, peerName);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('room:answer', { to: from, answer });
      } catch (err) {
        console.error('[WebRTC] Answer error:', err);
      }

      setPeers((prev) => {
        if (prev.find((p) => p.socketId === from)) return prev;
        return [...prev, { socketId: from, userName: peerName }];
      });
    });

    socket.on('room:answer', async ({ from, answer }) => {
      const pc = peerConnectionsRef.current[from];
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (err) {
          console.error('[WebRTC] Set answer error:', err);
        }
      }
    });

    socket.on('room:ice-candidate', async ({ from, candidate }) => {
      const pc = peerConnectionsRef.current[from];
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('[WebRTC] ICE candidate error:', err);
        }
      }
    });

    socket.on('room:peer-left', ({ socketId }) => {
      const pc = peerConnectionsRef.current[socketId];
      if (pc) {
        pc.close();
        delete peerConnectionsRef.current[socketId];
      }
      setPeers((prev) => prev.filter((p) => p.socketId !== socketId));
      setRaisedHands((prev) => prev.filter((h) => h.socketId !== socketId));
      if (spotlightPeer === socketId) setSpotlightPeer(null);
    });

    socket.on('room:chat', (msg) => {
      setChatMessages((prev) => [...prev, msg]);
    });

    socket.on('room:hand-raise', ({ socketId, userName: speaker, raised, timestamp }) => {
      setRaisedHands((prev) => {
        if (raised) {
          if (prev.find((h) => h.socketId === socketId)) return prev;
          return [...prev, { socketId, userName: speaker, timestamp }];
        }
        return prev.filter((h) => h.socketId !== socketId);
      });
    });

    // Resources sync
    socket.on('room:resources:list', ({ resources: list }) => setResources(list || []));
    socket.on('room:resources:new', ({ resource }) => setResources((prev) => [...prev, resource]));
    socket.on('room:resources:deleted', ({ id }) => setResources((prev) => prev.filter((r) => r.id !== id)));
  }, [createPeerConnection, userName, spotlightPeer]);

  // Auto-join from URL parameter ?code=xxx
  useEffect(() => {
    const codeParam = searchParams.get('code');
    if (codeParam && view === 'lobby') {
      joinStudioRoom(codeParam);
    }
  }, [searchParams, view, joinStudioRoom]);

  const leaveStudio = () => {
    cleanup();
    setView('lobby');
    setRoomId('');
    setPeers([]);
    setChatMessages([]);
    setRaisedHands([]);
    setShowChatDrawer(false);
    setScreenSharing(false);
    setHandRaised(false);
    setSpotlightPeer(null);
  };

  const handleCreateRoom = (initialDevices) => {
    const code = generateRoomCode();
    joinStudioRoom(code, initialDevices);
  };

  const toggleCam = async () => {
    const vTrack = localStreamRef.current?.getVideoTracks()[0];
    if (vTrack && vTrack.readyState === 'live') {
      vTrack.enabled = !vTrack.enabled;
      setCamOn(vTrack.enabled);
      if (vTrack.enabled && localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play().catch(() => {});
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        const newTrack = stream.getVideoTracks()[0];
        if (newTrack) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream();
          } else {
            localStreamRef.current.getVideoTracks().forEach((t) => {
              localStreamRef.current.removeTrack(t);
              t.stop();
            });
          }
          localStreamRef.current.addTrack(newTrack);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            localVideoRef.current.play().catch(() => {});
          }
          Object.values(peerConnectionsRef.current).forEach((pc) => {
            const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) {
              sender.replaceTrack(newTrack);
            } else {
              pc.addTrack(newTrack, localStreamRef.current);
            }
          });
          setCamOn(true);
        }
      } catch (err) {
        console.warn('Unable to enable cam:', err);
      }
    }
  };

  const toggleMic = () => {
    const aTrack = localStreamRef.current?.getAudioTracks()[0];
    if (aTrack) {
      aTrack.enabled = !aTrack.enabled;
      setMicOn(aTrack.enabled);
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      if (camTrack) {
        Object.values(peerConnectionsRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(camTrack);
        });
      }
      setScreenSharing(false);
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = screenStream;
      const screenTrack = screenStream.getVideoTracks()[0];

      Object.values(peerConnectionsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });

      screenTrack.onended = () => {
        toggleScreenShare();
      };
      setScreenSharing(true);
    } catch {
      // Cancelled
    }
  };

  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    if (socketRef.current?.connected) {
      socketRef.current.emit('room:hand-raise', { raised: next });
    }
  };

  const triggerReaction = (emoji) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('room:reaction', { emoji });
    }
    setShowEmojiPicker(false);
  };

  const sendChatMessage = (text) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('room:chat', { text });
    }
  };

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomId);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setFullscreen(false);
    }
  };

  // Shared Resources submit
  const submitResource = () => {
    if (!resourceForm.content.trim()) return;
    socketRef.current?.emit('room:resources:share', {
      type: resourceForm.type,
      title: resourceForm.title,
      content: resourceForm.content,
    });
    setResourceForm({ type: 'link', title: '', content: '' });
    setShowResourceForm(false);
  };

  const totalParticipants = peers.length + 1;

  // ── Render Lobby ──
  if (view === 'lobby') {
    return (
      <CollabLobby
        userName={userName}
        onJoinRoom={(code, devices) => joinStudioRoom(code, devices)}
        onCreateRoom={(devices) => handleCreateRoom(devices)}
      />
    );
  }

  // ── Render Active Collab Studio Room ──
  return (
    <div className="collab-studio-container" ref={containerRef}>
      {/* 1. Ultra-Sleek Topbar */}
      <header className="collab-topbar">
        <div className="collab-brand-section">
          <div className="collab-live-indicator">
            <span className="collab-live-dot" /> Live
          </div>
          <span className="collab-room-title">Study Studio</span>
          <button className="collab-room-code-badge" onClick={copyRoomCode} title="Copy Room Code">
            <span>{roomId}</span>
            {copiedCode ? <IoCheckmarkOutline style={{ color: '#34d399' }} /> : <IoCopyOutline />}
          </button>
        </div>

        {/* Center Stage Switcher Tabs */}
        <nav className="collab-stage-tabs" aria-label="Studio Mode Selection">
          <button
            className={`collab-tab-btn ${stageMode === 'gallery' ? 'active' : ''}`}
            onClick={() => setStageMode('gallery')}
          >
            <IoPeopleOutline />
            <span className="collab-tab-label">Gallery</span>
            <span className="collab-tab-pill">{totalParticipants}</span>
          </button>
          <button
            className={`collab-tab-btn ${stageMode === 'whiteboard' ? 'active' : ''}`}
            onClick={() => setStageMode('whiteboard')}
          >
            <IoEaselOutline />
            <span className="collab-tab-label">Whiteboard</span>
          </button>
          <button
            className={`collab-tab-btn ${stageMode === 'code' ? 'active' : ''}`}
            onClick={() => setStageMode('code')}
          >
            <IoCodeSlashOutline />
            <span className="collab-tab-label">Code</span>
          </button>
          <button
            className={`collab-tab-btn ${stageMode === 'notes' ? 'active' : ''}`}
            onClick={() => setStageMode('notes')}
          >
            <IoDocumentTextOutline />
            <span className="collab-tab-label">Notes</span>
          </button>
          <button
            className={`collab-tab-btn ${stageMode === 'resources' ? 'active' : ''}`}
            onClick={() => setStageMode('resources')}
          >
            <IoShareSocialOutline />
            <span className="collab-tab-label">Resources</span>
            <span className="collab-tab-pill">{resources.length}</span>
          </button>
        </nav>

        {/* Right Topbar Accessories: Synced Sprint Timer */}
        <div className="collab-topbar-right">
          <CollabTimer socket={socketRef.current} />
        </div>
      </header>

      {/* Floating Reaction Cannon */}
      <CollabReactions socket={socketRef.current} />

      {/* 2. Main Stage Viewport */}
      <div className="collab-main-viewport">
        <main className="collab-stage-content">
          {/* A. Video Gallery Stage Mode */}
          {stageMode === 'gallery' && (
            <div
              className={`collab-video-grid ${spotlightPeer ? 'has-spotlight' : ''} count-${Math.min(
                totalParticipants,
                6,
              )}`}
            >
              {/* Local Participant Tile */}
              <div
                className={`collab-video-tile ${spotlightPeer === 'local' ? 'pinned' : ''}`}
                onClick={() => setSpotlightPeer(spotlightPeer === 'local' ? null : 'local')}
              >
                <video
                  ref={(el) => {
                    localVideoRef.current = el;
                    if (el && localStreamRef.current && el.srcObject !== localStreamRef.current) {
                      el.srcObject = localStreamRef.current;
                      el.play().catch(() => {});
                    }
                  }}
                  autoPlay
                  muted
                  playsInline
                />
                {!camOn && (
                  <div className="collab-video-avatar">
                    <div className="collab-avatar-orb">{userName.charAt(0).toUpperCase()}</div>
                  </div>
                )}
                <div className="collab-video-overlay-info">
                  <span className="collab-user-badge">{userName} (You)</span>
                  <div className="collab-tile-indicators">
                    {!micOn && <span className="collab-badge-icon muted"><IoMicOffOutline /></span>}
                    {handRaised && <span className="collab-badge-icon hand"><IoHandLeftOutline /></span>}
                  </div>
                </div>
              </div>

              {/* Remote Participant Tiles */}
              {peers.map((peer) => {
                const isPeerHandRaised = raisedHands.some((h) => h.socketId === peer.socketId);
                return (
                  <div
                    key={peer.socketId}
                    className={`collab-video-tile ${spotlightPeer === peer.socketId ? 'pinned' : ''}`}
                    onClick={() => setSpotlightPeer(spotlightPeer === peer.socketId ? null : peer.socketId)}
                  >
                    <video
                      ref={(el) => {
                        if (el) {
                          remoteVideosRef.current[peer.socketId] = el;
                          if (
                            remoteStreamsRef.current[peer.socketId] &&
                            el.srcObject !== remoteStreamsRef.current[peer.socketId]
                          ) {
                            el.srcObject = remoteStreamsRef.current[peer.socketId];
                            el.play().catch(() => {});
                          }
                        }
                      }}
                      autoPlay
                      playsInline
                    />
                    <div className="collab-video-overlay-info">
                      <span className="collab-user-badge">{peer.userName}</span>
                      <div className="collab-tile-indicators">
                        {isPeerHandRaised && <span className="collab-badge-icon hand"><IoHandLeftOutline /></span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* B. Collaborative Whiteboard Mode */}
          {stageMode === 'whiteboard' && (
            <CollabWhiteboard socket={socketRef.current} roomId={roomId} />
          )}

          {/* C. Collaborative Code Studio Mode */}
          {stageMode === 'code' && (
            <CollabCodeStudio socket={socketRef.current} roomId={roomId} />
          )}

          {/* D. Collaborative Notes Mode */}
          {stageMode === 'notes' && (
            <CollabNotesStudio socket={socketRef.current} roomId={roomId} />
          )}

          {/* E. Shared Resources Mode */}
          {stageMode === 'resources' && (
            <div className="collab-res-stage">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0, color: '#f1f5f9', fontSize: '1.2rem' }}>Shared Group Vault</h3>
                <button
                  className="collab-btn-large"
                  style={{ width: 'auto', padding: '8px 16px', fontSize: '0.85rem' }}
                  onClick={() => setShowResourceForm(!showResourceForm)}
                >
                  <IoAddOutline /> Add Resource
                </button>
              </div>

              {showResourceForm && (
                <div style={{ background: '#1c1f36', padding: '16px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <input
                    className="collab-join-input"
                    placeholder="Title (optional)"
                    value={resourceForm.title}
                    onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                  />
                  <input
                    className="collab-join-input"
                    placeholder="Paste link, note, or snippet..."
                    value={resourceForm.content}
                    onChange={(e) => setResourceForm({ ...resourceForm, content: e.target.value })}
                  />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="collab-btn-large" style={{ width: 'auto', padding: '8px 16px' }} onClick={submitResource}>
                      Share with Room
                    </button>
                    <button className="collab-tab-btn" onClick={() => setShowResourceForm(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {resources.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#64748b', marginTop: '40px' }}>
                    No resources shared in this studio session yet.
                  </p>
                ) : (
                  resources.map((res) => (
                    <div
                      key={res.id}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#f1f5f9' }}>{res.title || res.content}</div>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Shared by {res.sharedBy}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          className="collab-tab-btn"
                          style={{ padding: '6px 10px' }}
                          onClick={() => {
                            navigator.clipboard.writeText(res.content);
                            setCopiedResId(res.id);
                            setTimeout(() => setCopiedResId(null), 2000);
                          }}
                        >
                          {copiedResId === res.id ? <IoCheckmarkOutline style={{ color: '#34d399' }} /> : <IoCopyOutline />}
                        </button>
                        {res.type === 'link' && (
                          <a href={res.content} target="_blank" rel="noreferrer" className="collab-tab-btn" style={{ padding: '6px 10px' }}>
                            <IoOpenOutline />
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Picture-in-Picture Video Strip for Non-Gallery Modes */}
          {stageMode !== 'gallery' && (
            <aside className="collab-pip-dock" aria-label="Picture in Picture Tiles">
              <div className="collab-pip-tile" title="You">
                <video
                  ref={(el) => {
                    if (el && localStreamRef.current) el.srcObject = localStreamRef.current;
                  }}
                  autoPlay
                  muted
                  playsInline
                />
              </div>
              {peers.slice(0, 2).map((peer) => (
                <div key={peer.socketId} className="collab-pip-tile" title={peer.userName}>
                  <video
                    ref={(el) => {
                      if (el) remoteVideosRef.current[peer.socketId] = el;
                    }}
                    autoPlay
                    playsInline
                  />
                </div>
              ))}
            </aside>
          )}
        </main>

        {/* 3. In-Meeting Side Drawer (Chat + Alex AI + Hands Queue) */}
        <CollabChatDrawer
          isOpen={showChatDrawer}
          onClose={() => setShowChatDrawer(false)}
          socket={socketRef.current}
          chatMessages={chatMessages}
          onSendChat={sendChatMessage}
          userName={userName}
          token={token}
          raisedHands={raisedHands}
        />
      </div>

      {/* 4. Futuristic Floating Control Dock */}
      <footer className="collab-dock-wrapper">
        <div className="collab-dock">
          {/* Mic */}
          <button
            className={`collab-dock-btn ${!micOn ? 'off' : ''}`}
            onClick={toggleMic}
            title={micOn ? 'Mute Mic (M)' : 'Unmute Mic (M)'}
          >
            {micOn ? <IoMicOutline /> : <IoMicOffOutline />}
          </button>

          {/* Camera */}
          <button
            className={`collab-dock-btn ${!camOn ? 'off' : ''}`}
            onClick={toggleCam}
            title={camOn ? 'Turn Camera Off (V)' : 'Turn Camera On (V)'}
          >
            {camOn ? <IoVideocamOutline /> : <IoVideocamOffOutline />}
          </button>

          {/* Screen Share */}
          <button
            className={`collab-dock-btn ${screenSharing ? 'active' : ''}`}
            onClick={toggleScreenShare}
            title={screenSharing ? 'Stop Screen Share' : 'Share Screen'}
          >
            <IoDesktopOutline />
          </button>

          {/* Hand Raise */}
          <button
            className={`collab-dock-btn ${handRaised ? 'active' : ''}`}
            onClick={toggleHandRaise}
            title="Raise Hand"
          >
            <IoHandLeftOutline />
          </button>

          {/* Quick Reaction Cannon Popover Trigger */}
          <div style={{ position: 'relative' }}>
            <button
              className={`collab-dock-btn ${showEmojiPicker ? 'active' : ''}`}
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              title="React with Emoji"
            >
              🎉
            </button>
            {showEmojiPicker && (
              <div
                className="collab-emoji-bar"
                style={{
                  position: 'absolute',
                  bottom: 'calc(100% + 10px)',
                  left: '50%',
                  transform: 'translateX(-50%)',
                }}
              >
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    className="collab-emoji-btn"
                    onClick={() => triggerReaction(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Chat / AI Drawer Toggle */}
          <button
            className={`collab-dock-btn ${showChatDrawer ? 'active' : ''}`}
            onClick={() => setShowChatDrawer(!showChatDrawer)}
            title="Chat & Alex AI Tutor"
          >
            <IoChatbubblesOutline />
            {chatMessages.length > 0 && !showChatDrawer && (
              <span className="collab-badge-count">{chatMessages.length}</span>
            )}
          </button>

          {/* Fullscreen */}
          <button className="collab-dock-btn" onClick={toggleFullscreen} title="Toggle Fullscreen">
            {fullscreen ? <IoContractOutline /> : <IoExpandOutline />}
          </button>

          {/* Leave Call Button */}
          <button className="collab-dock-btn leave-btn" onClick={leaveStudio} title="Leave Studio Meeting">
            <IoCallOutline />
          </button>
        </div>
      </footer>
    </div>
  );
}
