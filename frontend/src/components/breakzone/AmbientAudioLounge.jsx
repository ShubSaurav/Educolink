import MusicSurferPlayer from './MusicSurferPlayer';

export default function AmbientAudioLounge({
  activeTrack,
  onSelectTrack,
  isPlaying,
  onTogglePlay,
  volume,
  onChangeVolume,
}) {
  return (
    <div className="audio-lounge-container">
      <MusicSurferPlayer
        activeTrack={activeTrack}
        onSelectTrack={onSelectTrack}
        isPlaying={isPlaying}
        onTogglePlay={onTogglePlay}
        volume={volume}
        onChangeVolume={onChangeVolume}
      />
    </div>
  );
}
