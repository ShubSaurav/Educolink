import { useState } from 'react';
import {
  IoPlay,
  IoPause,
  IoVolumeHighOutline,
  IoVolumeMuteOutline,
  IoMusicalNotes,
  IoChevronUp,
  IoChevronDown,
  IoOpenOutline,
  IoClose,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

export default function BreakZoneJukeboxBar({
  activeTrack,
  isPlaying,
  onTogglePlay,
  onOpenAudioTab,
  onDismiss,
}) {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  if (!activeTrack) return null;

  return (
    <div className={`bz-jukebox-bar ${isMinimized ? 'minimized' : ''}`}>
      {/* Visual Equalizer Frequency Bars */}
      <div className={`jukebox-equalizer ${isPlaying ? 'animating' : ''}`}>
        <span className="eq-bar bar-1" />
        <span className="eq-bar bar-2" />
        <span className="eq-bar bar-3" />
        <span className="eq-bar bar-4" />
        <span className="eq-bar bar-5" />
      </div>

      {/* Thumbnail / Animated Disc */}
      <div className={`jukebox-disc ${isPlaying ? 'spinning' : ''}`}>
        <img
          src={activeTrack.thumbnail}
          alt={activeTrack.title}
          onError={(e) => {
            e.currentTarget.src = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=64&auto=format&fit=crop&q=80';
          }}
        />
        <div className="disc-hole" />
      </div>

      {/* Track Info */}
      <div className="jukebox-track-info" onClick={onOpenAudioTab}>
        <div className="track-title-ticker">
          <span className="ticker-text">{activeTrack.title}</span>
        </div>
        <div className="track-artist-line">
          <span className="jukebox-artist">{activeTrack.author || 'Artist'}</span>
          <span className="jukebox-stream-tag">&bull; Focus Stream</span>
        </div>
      </div>

      {/* Playback Controls */}
      <div className="jukebox-controls">
        <button
          type="button"
          className="jukebox-play-btn"
          onClick={() => {
            soundFx.playBlip(560, 0.04);
            onTogglePlay();
          }}
          title={isPlaying ? 'Pause music' : 'Play music'}
        >
          {isPlaying ? <IoPause /> : <IoPlay />}
        </button>

        <button
          type="button"
          className="jukebox-sub-btn"
          onClick={onOpenAudioTab}
          title="Open Music Surfer Lounge"
        >
          <IoOpenOutline /> Surfer
        </button>

        <button
          type="button"
          className="jukebox-sub-btn"
          onClick={() => setIsMinimized(!isMinimized)}
          title={isMinimized ? 'Expand Jukebox' : 'Minimize'}
        >
          {isMinimized ? <IoChevronUp /> : <IoChevronDown />}
        </button>

        <button
          type="button"
          className="jukebox-close-btn"
          onClick={onDismiss}
          title="Stop and Close Player"
        >
          <IoClose />
        </button>
      </div>
    </div>
  );
}
