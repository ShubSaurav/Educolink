import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  IoVideocamOutline,
  IoVideocamOffOutline,
  IoMicOutline,
  IoMicOffOutline,
  IoEnterOutline,
  IoEaselOutline,
  IoCodeSlashOutline,
  IoDocumentTextOutline,
  IoPeopleOutline,
  IoArrowForward,
} from 'react-icons/io5';

export default function CollabLobby({
  onJoinRoom,
  onCreateRoom,
  userName,
}) {
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [stream, setStream] = useState(null);
  const videoRef = useRef(null);
  const isHandedOverRef = useRef(false);

  useEffect(() => {
    let currentStream = null;

    async function initPreview() {
      try {
        const userStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        currentStream = userStream;
        setStream(userStream);
        if (videoRef.current) {
          videoRef.current.srcObject = userStream;
          videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        console.warn('Webcam preview permissions error:', err);
        setCamOn(false);
        setMicOn(false);
      }
    }

    initPreview();

    return () => {
      // Only stop preview tracks if the user closes/leaves without entering the room
      if (currentStream && !isHandedOverRef.current) {
        currentStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleCam = () => {
    if (stream) {
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.enabled = !vTrack.enabled;
        setCamOn(vTrack.enabled);
        if (vTrack.enabled && videoRef.current && videoRef.current.srcObject !== stream) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }
    } else {
      setCamOn(!camOn);
    }
  };

  const toggleMic = () => {
    if (stream) {
      const aTrack = stream.getAudioTracks()[0];
      if (aTrack) {
        aTrack.enabled = !aTrack.enabled;
        setMicOn(aTrack.enabled);
      }
    } else {
      setMicOn(!micOn);
    }
  };

  const handleJoin = (e) => {
    e?.preventDefault();
    if (!roomCodeInput.trim()) return;
    isHandedOverRef.current = true;
    onJoinRoom(roomCodeInput.trim(), { camOn, micOn, stream });
  };

  const handleCreate = () => {
    isHandedOverRef.current = true;
    onCreateRoom({ camOn, micOn, stream });
  };

  return (
    <div className="collab-lobby-container">
      <div className="collab-lobby-card">
        {/* Left Column: Webcam Mirror Preview & Tech Check */}
        <div>
          <div className="collab-preview-box">
            {camOn ? (
              <video
                ref={(el) => {
                  videoRef.current = el;
                  if (el && stream && el.srcObject !== stream) {
                    el.srcObject = stream;
                    el.play().catch(() => {});
                  }
                }}
                autoPlay
                playsInline
                muted
              />
            ) : (
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: '74px',
                    height: '74px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #7c6fe0, #4a40a6)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2rem',
                    fontWeight: 800,
                  }}
                >
                  {userName.charAt(0).toUpperCase()}
                </div>
                <span style={{ fontSize: '0.85rem' }}>Camera is off</span>
              </div>
            )}

            <div className="collab-preview-controls">
              <button
                className={`collab-preview-btn ${!micOn ? 'off' : ''}`}
                onClick={toggleMic}
                title={micOn ? 'Mute Mic' : 'Unmute Mic'}
              >
                {micOn ? <IoMicOutline /> : <IoMicOffOutline />}
              </button>
              <button
                className={`collab-preview-btn ${!camOn ? 'off' : ''}`}
                onClick={toggleCam}
                title={camOn ? 'Turn Camera Off' : 'Turn Camera On'}
              >
                {camOn ? <IoVideocamOutline /> : <IoVideocamOffOutline />}
              </button>
            </div>
          </div>

          <div
            style={{
              marginTop: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 16px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: '0.84rem',
              color: '#94a3b8',
            }}
          >
            <span>Joining as <strong>{userName}</strong></span>
            <span style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="collab-live-dot" style={{ background: '#34d399', boxShadow: '0 0 8px #34d399' }} /> Devices Ready
            </span>
          </div>
        </div>

        {/* Right Column: Instant Meeting & Code Join Form */}
        <div className="collab-lobby-form-col">
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#9c93fe', fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              <IoPeopleOutline /> Collaborative Study Studio
            </div>
            <h1 className="collab-lobby-title">Study Better Together</h1>
            <p className="collab-lobby-subtitle">
              Face-to-face video, synchronized whiteboard, live code runner, and AI study co-pilot — in one ultra-slick space.
            </p>
          </div>

          <button className="collab-btn-large" onClick={handleCreate}>
            <IoVideocamOutline style={{ fontSize: '1.25rem' }} /> Start Instant Studio Meeting
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#64748b', fontSize: '0.82rem' }}>
            <span style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
            <span>OR JOIN EXISTING</span>
            <span style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
          </div>

          <form onSubmit={handleJoin} className="collab-join-box">
            <input
              className="collab-join-input"
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value)}
              placeholder="e.g. abc-def-ghi"
            />
            <button
              type="submit"
              className="collab-btn-large"
              style={{ width: 'auto', padding: '12px 20px' }}
              disabled={!roomCodeInput.trim()}
            >
              <IoEnterOutline style={{ fontSize: '1.2rem' }} /> Join
            </button>
          </form>

          {/* Quick Capability Feature Badges */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <IoEaselOutline style={{ color: '#9c93fe' }} /> Live Whiteboard
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <IoCodeSlashOutline style={{ color: '#00d4b8' }} /> Pair Coding Runner
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <IoDocumentTextOutline style={{ color: '#f59e0b' }} /> Group Study Notes
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <IoPeopleOutline style={{ color: '#f472b6' }} /> Synced Sprint Timer
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
