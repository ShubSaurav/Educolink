import { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  IoPeopleOutline, IoChatbubblesOutline,
  IoVideocamOutline, IoVideocamOffOutline,
  IoMicOutline, IoMicOffOutline,
  IoCallOutline, IoCopyOutline, IoCheckmarkOutline,
  IoSendOutline, IoChevronForward, IoDesktopOutline,
  IoHandLeftOutline, IoExpandOutline, IoContractOutline,
  IoEaselOutline,
} from 'react-icons/io5';
import { FloatingParticles, GradientMesh } from '../components/SVGBackgrounds/SVGBackgrounds';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';

const ICE_SERVERS = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };

function generateRoomCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  const seg = () => Array.from({ length: 3 }, () => chars[Math.floor(Math.random() * 26)]).join('');
  return `${seg()}-${seg()}-${seg()}`;
}

export default function StudyRoom() {
  const { user } = useAuth();
  const userName = user?.name || 'Student';
  const navigate = useNavigate();

  // ── State ──
  const [view, setView] = useState('lobby'); // lobby | room
  const [roomId, setRoomId] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pinnedPeer, setPinnedPeer] = useState(null);

  const [peers, setPeers] = useState([]); // [{ socketId, userName }]
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);

  // ── Refs ──
  const socketRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peerConnectionsRef = useRef({}); // socketId → RTCPeerConnection
  const remoteVideosRef = useRef({}); // socketId → HTMLVideoElement
  const roomContainerRef = useRef(null);
  const chatEndRef = useRef(null);

  // ── Cleanup ──
  const cleanup = useCallback(() => {
    Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
    peerConnectionsRef.current = {};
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

  // ── Attach local stream to video element when room view mounts ──
  useEffect(() => {
    if (view === 'room' && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [view]);

  // ── Scroll chat ──
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // ── Create Peer Connection ──
  const createPeerConnection = useCallback((remoteSocketId, remoteUserName) => {
    if (peerConnectionsRef.current[remoteSocketId]) return peerConnectionsRef.current[remoteSocketId];

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current[remoteSocketId] = pc;

    // Add local tracks
    localStreamRef.current?.getTracks().forEach((track) => {
      pc.addTrack(track, localStreamRef.current);
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit('room:ice-candidate', { to: remoteSocketId, candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      const videoEl = remoteVideosRef.current[remoteSocketId];
      if (videoEl && event.streams[0]) {
        videoEl.srcObject = event.streams[0];
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        pc.close();
        delete peerConnectionsRef.current[remoteSocketId];
        setPeers((prev) => prev.filter((p) => p.socketId !== remoteSocketId));
      }
    };

    return pc;
  }, []);

  // ── Join Room ──
  const joinRoom = async (id) => {
    const code = (id || '').trim().toLowerCase();
    if (!code) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } catch {
      // Camera/mic denied — join audio-only or view-only
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        localStreamRef.current = stream;
        setCamOn(false);
      } catch {
        localStreamRef.current = new MediaStream();
        setCamOn(false);
        setMicOn(false);
      }
    }

    setRoomId(code);
    setView('room');

    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: code, userName });
    });

    socket.on('room:peers', async ({ peers: existing }) => {
      setPeers(existing);
      // Create offers to all existing peers
      for (const peer of existing) {
        const pc = createPeerConnection(peer.socketId, peer.userName);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('room:offer', { to: peer.socketId, offer });
        } catch (err) {
          console.error('Offer error:', err);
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
        console.error('Answer error:', err);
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
          console.error('Set answer error:', err);
        }
      }
    });

    socket.on('room:ice-candidate', async ({ from, candidate }) => {
      const pc = peerConnectionsRef.current[from];
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('ICE candidate error:', err);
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
      if (pinnedPeer === socketId) setPinnedPeer(null);
    });

    socket.on('room:chat', (msg) => {
      setChatMessages((prev) => [...prev, msg]);
    });
  };

  const leaveRoom = () => {
    cleanup();
    setView('lobby');
    setRoomId('');
    setPeers([]);
    setChatMessages([]);
    setShowChat(false);
    setScreenSharing(false);
    setHandRaised(false);
    setPinnedPeer(null);
  };

  const createRoom = () => {
    const code = generateRoomCode();
    joinRoom(code);
    setShowCodeModal(true);
  };

  // ── Controls ──
  const toggleCam = () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setCamOn(videoTrack.enabled);
    }
  };

  const toggleMic = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setMicOn(audioTrack.enabled);
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      // Replace screen track back with camera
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
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = screen;
      const screenTrack = screen.getVideoTracks()[0];

      Object.values(peerConnectionsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });

      screenTrack.onended = () => {
        toggleScreenShare();
      };

      setScreenSharing(true);
    } catch {
      // User cancelled screen share
    }
  };

  const toggleFullscreen = () => {
    if (!roomContainerRef.current) return;
    if (!document.fullscreenElement) {
      roomContainerRef.current.requestFullscreen().catch(() => {});
      setFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setFullscreen(false);
    }
  };

  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    socketRef.current?.emit('room:chat', { text });
    setChatInput('');
  };

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalParticipants = peers.length + 1;

  // ── LOBBY VIEW ──
  if (view === 'lobby') {
    return (
      <div className="module-page">
        <FloatingParticles />
        <GradientMesh colors={['#c49000', '#f0c040', '#ffe082']} />

        <motion.div
          className="module-hero"
          style={{ background: 'linear-gradient(135deg, rgba(196,144,0,0.7), rgba(240,192,64,0.5), rgba(255,224,130,0.4))' }}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="module-hero-content">
            <h1>Collaborative Room</h1>
            <p>Video call, whiteboard, and real-time collaboration — all in one place.</p>
          </div>
        </motion.div>

        {/* Module cards */}
        <div className="sr-hub-grid">
          {/* Video Study Room */}
          <motion.div className="sr-hub-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="sr-hub-card-icon video"><IoVideocamOutline /></div>
            <h3>Study Room</h3>
            <p>Start or join a video study room — collaborate face-to-face with your group like Google Meet.</p>
            <div className="sr-hub-actions">
              <button className="btn-primary sr-lobby-btn" onClick={createRoom}>
                <IoVideocamOutline /> New Meeting
              </button>
              <div className="sr-join-row">
                <input
                  className="sr-join-input"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="Enter code to join"
                  onKeyDown={(e) => { if (e.key === 'Enter') joinRoom(joinInput); }}
                />
                <button
                  className="btn-primary sr-lobby-btn sr-join-btn"
                  onClick={() => joinRoom(joinInput)}
                  disabled={!joinInput.trim()}
                >
                  <IoChevronForward />
                </button>
              </div>
            </div>
          </motion.div>

          {/* Collaborative Whiteboard */}
          <motion.div className="sr-hub-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <div className="sr-hub-card-icon board"><IoEaselOutline /></div>
            <h3>Collaborative Whiteboard</h3>
            <p>Draw, sketch, and explain ideas together on a shared real-time canvas with your study group.</p>
            <div className="sr-hub-actions">
              <button className="btn-primary sr-lobby-btn" onClick={() => navigate('/whiteboard')}>
                <IoEaselOutline /> Open Whiteboard
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // ── ROOM VIEW ──
  return (
    <div className="sr-room" ref={roomContainerRef}>
      {/* Top bar */}
      <div className="sr-topbar">
        <div className="sr-topbar-left">
          <span className="sr-room-title">Study Room</span>
          <button className="sr-code-badge" onClick={copyRoomCode} title="Copy room code">
            <span>{roomId}</span>
            {copied ? <IoCheckmarkOutline /> : <IoCopyOutline />}
          </button>
        </div>
        <div className="sr-topbar-right">
          <span className="sr-participant-count"><IoPeopleOutline /> {totalParticipants}</span>
        </div>
      </div>

      {/* Meeting code modal */}
      {showCodeModal && (
        <div className="sr-code-modal-overlay" onClick={() => setShowCodeModal(false)}>
          <motion.div className="sr-code-modal" initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()}>
            <h3>Your meeting is ready</h3>
            <p>Share this code with others to join:</p>
            <div className="sr-code-modal-code">
              <span>{roomId}</span>
              <button onClick={copyRoomCode} title="Copy code">
                {copied ? <IoCheckmarkOutline /> : <IoCopyOutline />}
              </button>
            </div>
            <button className="btn-primary sr-lobby-btn" onClick={() => setShowCodeModal(false)}>
              Got it
            </button>
          </motion.div>
        </div>
      )}

      {/* Video grid */}
      <div className={`sr-video-grid ${pinnedPeer ? 'has-pinned' : ''} participants-${Math.min(totalParticipants, 6)}`}>
        {/* Local video */}
        <div
          className={`sr-video-tile ${pinnedPeer === 'local' ? 'pinned' : ''}`}
          onClick={() => setPinnedPeer(pinnedPeer === 'local' ? null : 'local')}
        >
          <video
            ref={(el) => {
              localVideoRef.current = el;
              if (el && localStreamRef.current) el.srcObject = localStreamRef.current;
            }}
            autoPlay muted playsInline
          />
          <div className="sr-video-label">
            <span>{userName} (You)</span>
            {handRaised && <IoHandLeftOutline className="sr-hand-icon" />}
            {!micOn && <IoMicOffOutline className="sr-muted-icon" />}
          </div>
          {!camOn && (
            <div className="sr-video-avatar">
              <span>{userName.charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>

        {/* Remote videos */}
        {peers.map((peer) => (
          <div
            key={peer.socketId}
            className={`sr-video-tile ${pinnedPeer === peer.socketId ? 'pinned' : ''}`}
            onClick={() => setPinnedPeer(pinnedPeer === peer.socketId ? null : peer.socketId)}
          >
            <video
              ref={(el) => {
                if (el) remoteVideosRef.current[peer.socketId] = el;
              }}
              autoPlay
              playsInline
            />
            <div className="sr-video-label">
              <span>{peer.userName}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Chat panel */}
      {showChat && (
        <div className="sr-chat-panel">
          <div className="sr-chat-header">
            <h4>Room Chat</h4>
            <button className="sr-chat-close" onClick={() => setShowChat(false)}>&times;</button>
          </div>
          <div className="sr-chat-messages">
            {chatMessages.length === 0 && <p className="sr-chat-empty">No messages yet</p>}
            {chatMessages.map((msg, i) => (
              <div key={i} className={`sr-chat-msg ${msg.from === socketRef.current?.id ? 'mine' : ''}`}>
                <span className="sr-chat-msg-name">{msg.userName}</span>
                <span className="sr-chat-msg-text">{msg.text}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div className="sr-chat-input-row">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type a message..."
              onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }}
            />
            <button onClick={sendChat} disabled={!chatInput.trim()}><IoSendOutline /></button>
          </div>
        </div>
      )}

      {/* Bottom controls bar */}
      <div className="sr-controls">
        <button className={`sr-ctrl-btn ${!micOn ? 'off' : ''}`} onClick={toggleMic} title={micOn ? 'Mute' : 'Unmute'}>
          {micOn ? <IoMicOutline /> : <IoMicOffOutline />}
        </button>
        <button className={`sr-ctrl-btn ${!camOn ? 'off' : ''}`} onClick={toggleCam} title={camOn ? 'Camera off' : 'Camera on'}>
          {camOn ? <IoVideocamOutline /> : <IoVideocamOffOutline />}
        </button>
        <button className={`sr-ctrl-btn ${screenSharing ? 'active' : ''}`} onClick={toggleScreenShare} title="Share screen">
          <IoDesktopOutline />
        </button>
        <button className={`sr-ctrl-btn ${handRaised ? 'active' : ''}`} onClick={() => setHandRaised(!handRaised)} title="Raise hand">
          <IoHandLeftOutline />
        </button>
        <button className={`sr-ctrl-btn ${showChat ? 'active' : ''}`} onClick={() => setShowChat(!showChat)} title="Chat">
          <IoChatbubblesOutline />
        </button>
        <button className="sr-ctrl-btn" onClick={toggleFullscreen} title="Fullscreen">
          {fullscreen ? <IoContractOutline /> : <IoExpandOutline />}
        </button>
        <button className="sr-ctrl-btn leave" onClick={leaveRoom} title="Leave">
          <IoCallOutline />
        </button>
      </div>
    </div>
  );
}
