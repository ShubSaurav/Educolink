import { useState, useRef, useEffect } from 'react';
import {
  IoVolumeHighOutline,
  IoVolumeMuteOutline,
  IoMusicalNotesOutline,
  IoWaterOutline,
  IoLeafOutline,
  IoCafeOutline,
  IoPlay,
  IoPause,
  IoSparkles,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

// Curated sound profiles synthesized via Web Audio API or streamed
const AMBIENT_CHANNELS = [
  {
    id: 'rain',
    title: 'Rain & Thunder',
    icon: <IoWaterOutline />,
    desc: 'Gentle raindrops masking speech distractions.',
    color: '#00e5b0',
    embedUrl: 'https://www.youtube.com/embed/mPZkdNFkNps?si=6vWFMUpEorDlx4rY',
  },
  {
    id: 'cafe',
    title: 'Cozy Cafe',
    icon: <IoCafeOutline />,
    desc: 'Subtle espresso chatter and warm coffeehouse vibes.',
    color: '#9c93fe',
    embedUrl: 'https://www.youtube.com/embed/gaGrHUekGrc?si=YmbY2tSRxEuwv3EJ',
  },
  {
    id: 'nature',
    title: 'Forest & Birds',
    icon: <IoLeafOutline />,
    desc: 'Peaceful woodland breeze and soft bird melodies.',
    color: '#4ade80',
    embedUrl: 'https://www.youtube.com/embed/eKFTSSKCzWA?si=ZZsD96s7-LlB65fN',
  },
];

export default function AmbientAudioLounge() {
  const [activeChannelId, setActiveChannelId] = useState('rain');
  const [isPlaying, setIsPlaying] = useState(true);

  // Web Audio Alpha Wave Generator (Calming 432Hz + 10Hz binaural beat)
  const [isAlphaActive, setIsAlphaActive] = useState(false);
  const alphaAudioCtxRef = useRef(null);
  const alphaGainRef = useRef(null);

  const startAlphaTone = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      alphaAudioCtxRef.current = ctx;

      const osc1 = ctx.createOscillator(); // 432 Hz carrier
      const osc2 = ctx.createOscillator(); // 442 Hz (10 Hz alpha differential)
      const gain = ctx.createGain();
      alphaGainRef.current = gain;

      osc1.frequency.value = 432;
      osc2.frequency.value = 442;
      gain.gain.setValueAtTime(0.04, ctx.currentTime);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      setIsAlphaActive(true);
    } catch {
      setIsAlphaActive(false);
    }
  };

  const stopAlphaTone = () => {
    if (alphaAudioCtxRef.current) {
      alphaAudioCtxRef.current.close().catch(() => {});
      alphaAudioCtxRef.current = null;
    }
    setIsAlphaActive(false);
  };

  const toggleAlpha = () => {
    soundFx.playBlip(500, 0.05);
    if (isAlphaActive) {
      stopAlphaTone();
    } else {
      startAlphaTone();
    }
  };

  useEffect(() => {
    return () => {
      stopAlphaTone();
    };
  }, []);

  const activeChannel =
    AMBIENT_CHANNELS.find((c) => c.id === activeChannelId) || AMBIENT_CHANNELS[0];

  return (
    <div className="audio-lounge-container">
      {/* Soundscape Channels */}
      <div className="audio-lounge-grid">
        {/* Left Column: Ambient Stream Player & Tone Generator */}
        <div className="audio-card ambient-stream-card">
          <div className="audio-card-head">
            <div className="card-tag">Ambient Atmosphere</div>
            <h3>Nature & Cafe Soundscapes</h3>
            <p>Select an acoustic shield to block environmental noise and stay in deep flow.</p>
          </div>

          <div className="channel-tabs-row">
            {AMBIENT_CHANNELS.map((channel) => (
              <button
                key={channel.id}
                type="button"
                className={`channel-tab-btn ${activeChannelId === channel.id ? 'active' : ''}`}
                onClick={() => {
                  soundFx.playBlip(550, 0.04);
                  setActiveChannelId(channel.id);
                  setIsPlaying(true);
                }}
              >
                <span className="channel-icon" style={{ color: channel.color }}>
                  {channel.icon}
                </span>
                <span className="channel-title">{channel.title}</span>
              </button>
            ))}
          </div>

          <div className="ambient-player-viewport">
            {isPlaying ? (
              <iframe
                src={activeChannel.embedUrl}
                title={activeChannel.title}
                width="100%"
                height="220"
                style={{ border: 0, borderRadius: '16px' }}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            ) : (
              <div className="player-paused-placeholder">
                <p>Soundscape paused.</p>
                <button
                  type="button"
                  className="btn-arcade-play"
                  onClick={() => setIsPlaying(true)}
                >
                  <IoPlay /> Resume Stream
                </button>
              </div>
            )}
          </div>

          {/* Binaural Alpha Wave Generator */}
          <div className="binaural-tone-bar">
            <div className="tone-info">
              <span className="tone-badge">
                <IoSparkles /> 432 Hz Alpha Brainwave
              </span>
              <p>Generates harmonic 10Hz differential pulses proven to deepen neuro-focus.</p>
            </div>
            <button
              type="button"
              className={`alpha-toggle-btn ${isAlphaActive ? 'active' : ''}`}
              onClick={toggleAlpha}
            >
              {isAlphaActive ? (
                <>
                  <IoVolumeHighOutline /> Stop Wave
                </>
              ) : (
                <>
                  <IoVolumeMuteOutline /> Activate 432Hz Tone
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Lo-Fi Spotify Playlist Embed */}
        <div className="audio-card spotify-card">
          <div className="audio-card-head">
            <div className="card-tag">Music Stream</div>
            <h3>Lo-Fi Focus Beats</h3>
            <p>Curated relaxing study instrumentals without distracting lyrics.</p>
          </div>

          <div className="spotify-embed-frame">
            <iframe
              data-testid="embed-iframe"
              style={{ borderRadius: '16px' }}
              src="https://open.spotify.com/embed/playlist/5ooiWnZqkbhF9bv8myDTma?utm_source=generator"
              width="100%"
              height="352"
              frameBorder="0"
              allowFullScreen
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              title="Focus Music Spotify Playlist"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
