import { useState, useEffect, useRef } from 'react';
import { IoVolumeHighOutline, IoVolumeMuteOutline, IoMusicalNotesOutline } from 'react-icons/io5';

// Synthesize ambient focus noise natively with Web Audio API (0 external dependencies required!)
let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (AudioClass) audioCtx = new AudioClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export default function CollabSoundscapes({ isOpen, onClose }) {
  const [activeSound, setActiveSound] = useState('none'); // 'none' | 'rain' | 'alpha' | 'cafe'
  const [volume, setVolume] = useState(40);
  const soundNodesRef = useRef(null);

  const stopActiveNodes = () => {
    if (soundNodesRef.current) {
      try {
        if (soundNodesRef.current.osc1) soundNodesRef.current.osc1.stop();
        if (soundNodesRef.current.osc2) soundNodesRef.current.osc2.stop();
        if (soundNodesRef.current.noiseNode) soundNodesRef.current.noiseNode.disconnect();
      } catch {
        // ignore
      }
      soundNodesRef.current = null;
    }
  };

  const playRainSound = (gainVal) => {
    stopActiveNodes();
    const ctx = getAudioContext();
    if (!ctx) return;

    // Generate brown/pink noise buffer
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;

    const gain = ctx.createGain();
    gain.gain.value = (gainVal / 100) * 0.15;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
    soundNodesRef.current = { noiseNode: noise, gainNode: gain };
  };

  const playAlphaWaves = (gainVal) => {
    stopActiveNodes();
    const ctx = getAudioContext();
    if (!ctx) return;

    // 432 Hz + 442 Hz (10 Hz Alpha wave binaural beat)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = 432;
    osc2.frequency.value = 442;

    const gain = ctx.createGain();
    gain.gain.value = (gainVal / 100) * 0.08;

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    soundNodesRef.current = { osc1, osc2, gainNode: gain };
  };

  const handleSelectSound = (type) => {
    if (activeSound === type) {
      stopActiveNodes();
      setActiveSound('none');
      return;
    }

    setActiveSound(type);
    if (type === 'rain') {
      playRainSound(volume);
    } else if (type === 'alpha') {
      playAlphaWaves(volume);
    } else {
      stopActiveNodes();
    }
  };

  const handleVolumeChange = (newVol) => {
    setVolume(newVol);
    if (soundNodesRef.current?.gainNode) {
      soundNodesRef.current.gainNode.gain.value = (newVol / 100) * 0.12;
    }
  };

  useEffect(() => {
    return () => {
      stopActiveNodes();
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: '68px',
        right: '20px',
        background: 'rgba(18, 20, 36, 0.95)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '16px',
        padding: '16px',
        width: '260px',
        boxShadow: '0 16px 36px rgba(0,0,0,0.5)',
        zIndex: 55,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <IoMusicalNotesOutline style={{ color: '#00d4b8' }} /> Ambient Study Vibes
        </span>
        <button
          style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '1.1rem' }}
          onClick={onClose}
        >
          &times;
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
        {[
          { key: 'rain', label: '🌧️ Soft Study Rain' },
          { key: 'alpha', label: '🧠 432Hz Alpha Waves' },
        ].map((s) => (
          <button
            key={s.key}
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              border: 'none',
              background: activeSound === s.key ? 'rgba(0, 212, 184, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              color: activeSound === s.key ? '#2dd4bf' : '#cbd5e1',
              fontWeight: 600,
              fontSize: '0.84rem',
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
            onClick={() => handleSelectSound(s.key)}
          >
            <span>{s.label}</span>
            {activeSound === s.key && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#2dd4bf' }} />}
          </button>
        ))}
      </div>

      {activeSound !== 'none' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {volume === 0 ? <IoVolumeMuteOutline /> : <IoVolumeHighOutline />}
          <input
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#00d4b8' }}
          />
          <span style={{ fontSize: '0.75rem', color: '#94a3b8', width: '28px' }}>{volume}%</span>
        </div>
      )}
    </div>
  );
}
