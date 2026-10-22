import { useState, useEffect, useRef } from 'react';
import { IoTimerOutline, IoPlay, IoPause, IoRefreshOutline } from 'react-icons/io5';

// Focus chime synthesis
function playSprintChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      gain.gain.setValueAtTime(0.001, now + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.2, now + idx * 0.15 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.15 + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.15);
      osc.stop(now + idx * 0.15 + 0.9);
    });
  } catch {
    // Audio context suspended or unavailable
  }
}

export default function CollabTimer({ socket }) {
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedMins, setSelectedMins] = useState(25);
  const [showPicker, setShowPicker] = useState(false);
  const pickerRef = useRef(null);

  // Synchronized timer ticks
  useEffect(() => {
    let interval = null;
    if (isRunning && remainingSeconds > 0) {
      interval = setInterval(() => {
        setRemainingSeconds((s) => {
          if (s <= 1) {
            playSprintChime();
            setIsRunning(false);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, remainingSeconds]);

  // Listen to remote timer actions
  useEffect(() => {
    if (!socket) return undefined;

    const handleRemoteTimerSync = ({ action, durationMinutes, remainingSeconds: remoteRem, startedBy }) => {
      if (action === 'start') {
        if (typeof remoteRem === 'number') setRemainingSeconds(remoteRem);
        if (durationMinutes) setSelectedMins(durationMinutes);
        setIsRunning(true);
      } else if (action === 'pause') {
        setIsRunning(false);
        if (typeof remoteRem === 'number') setRemainingSeconds(remoteRem);
      } else if (action === 'reset') {
        setIsRunning(false);
        const mins = durationMinutes || 25;
        setSelectedMins(mins);
        setRemainingSeconds(mins * 60);
      }
    };

    socket.on('room:timer:sync', handleRemoteTimerSync);
    return () => socket.off('room:timer:sync', handleRemoteTimerSync);
  }, [socket]);

  const toggleTimer = () => {
    const nextRunning = !isRunning;
    setIsRunning(nextRunning);

    if (socket?.connected) {
      socket.emit('room:timer:action', {
        action: nextRunning ? 'start' : 'pause',
        durationMinutes: selectedMins,
        remainingSeconds,
      });
    }
  };

  const resetTimer = (mins = selectedMins) => {
    setSelectedMins(mins);
    setRemainingSeconds(mins * 60);
    setIsRunning(false);
    setShowPicker(false);

    if (socket?.connected) {
      socket.emit('room:timer:action', {
        action: 'reset',
        durationMinutes: mins,
        remainingSeconds: mins * 60,
      });
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div style={{ position: 'relative' }} ref={pickerRef}>
      <div className="collab-synced-timer">
        <IoTimerOutline style={{ fontSize: '1.15rem' }} />
        <span
          style={{ cursor: 'pointer' }}
          onClick={() => setShowPicker(!showPicker)}
          title="Click to change sprint length"
        >
          {formatTime(remainingSeconds)}
        </span>
        <button
          className="collab-timer-trigger-btn"
          onClick={toggleTimer}
          title={isRunning ? 'Pause Sprint' : 'Start Focus Sprint'}
        >
          {isRunning ? <IoPause /> : <IoPlay />}
        </button>
      </div>

      {showPicker && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            background: '#16192e',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: '12px',
            padding: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
            zIndex: 100,
            width: '140px',
          }}
        >
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
            Set Sprint
          </span>
          {[15, 25, 45, 60].map((m) => (
            <button
              key={m}
              style={{
                background: selectedMins === m ? 'rgba(124, 111, 224, 0.3)' : 'transparent',
                border: 'none',
                color: selectedMins === m ? '#c4b5fd' : '#cbd5e1',
                padding: '6px 8px',
                borderRadius: '6px',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
              onClick={() => resetTimer(m)}
            >
              {m} mins
            </button>
          ))}
          <button
            style={{
              background: 'transparent',
              border: 'none',
              color: '#f87171',
              padding: '6px 8px',
              borderRadius: '6px',
              textAlign: 'left',
              cursor: 'pointer',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            onClick={() => resetTimer(selectedMins)}
          >
            <IoRefreshOutline /> Reset
          </button>
        </div>
      )}
    </div>
  );
}
