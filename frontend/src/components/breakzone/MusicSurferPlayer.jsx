import { useState, useEffect, useRef } from 'react';
import {
  IoSearchOutline,
  IoPlay,
  IoPause,
  IoVolumeHighOutline,
  IoVolumeMuteOutline,
  IoShieldCheckmarkOutline,
  IoWaterOutline,
  IoCafeOutline,
  IoMusicalNotesOutline,
  IoRefresh,
  IoFlashOutline,
  IoLinkOutline,
  IoArrowForward,
} from 'react-icons/io5';
import { searchMusic, getCuratedMusicStations } from '../../services/api';
import { soundFx } from '../../utils/breakSoundFx';

const QUICK_SEARCH_VIBES = [
  'Lofi Girl',
  'Synthwave Focus',
  'Chopin Nocturne',
  'Zelda Ambient Chill',
  'Minecraft Study OST',
  'Coffeehouse Rain Jazz',
  'Hans Zimmer Deep Focus',
  'Bollywood Acoustic Lo-Fi',
];

export default function MusicSurferPlayer({
  activeTrack,
  onSelectTrack,
  isPlaying,
  onTogglePlay,
  volume = 80,
  onChangeVolume,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [curatedStations, setCuratedStations] = useState([]);

  // Ambient sound layering (Rain, Cafe, 432Hz wave)
  const [ambientLayer, setAmbientLayer] = useState('none'); // 'none' | 'rain' | 'cafe' | 'alpha'
  const alphaAudioCtxRef = useRef(null);

  // Load curated stations on mount
  useEffect(() => {
    let mounted = true;
    getCuratedMusicStations().then((stations) => {
      if (mounted && stations.length > 0) {
        setCuratedStations(stations);
        if (!activeTrack) {
          onSelectTrack(stations[0]);
        }
      }
    });
    return () => {
      mounted = false;
      stopAlphaTone();
    };
  }, []);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;

    soundFx.playBlip(540, 0.04);
    setIsSearching(true);
    setSearchError('');

    try {
      const results = await searchMusic(query);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No tracks found. Try typing a song name, artist, or pasting a YouTube/Spotify link.');
      }
    } catch (err) {
      setSearchError('Search failed. Check your network or try pasting a direct YouTube/Spotify link.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleQuickVibeClick = (vibe) => {
    setSearchQuery(vibe);
    searchMusic(vibe).then((res) => {
      setSearchResults(res);
      if (res.length > 0) {
        onSelectTrack(res[0]);
      }
    });
  };

  // 432Hz Alpha Wave Generator
  const startAlphaTone = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      alphaAudioCtxRef.current = ctx;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.frequency.value = 432;
      osc2.frequency.value = 442; // 10Hz differential
      gain.gain.setValueAtTime(0.04, ctx.currentTime);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
    } catch {}
  };

  const stopAlphaTone = () => {
    if (alphaAudioCtxRef.current) {
      alphaAudioCtxRef.current.close().catch(() => {});
      alphaAudioCtxRef.current = null;
    }
  };

  const handleToggleAmbient = (type) => {
    soundFx.playBlip(500, 0.04);
    if (ambientLayer === type) {
      setAmbientLayer('none');
      if (type === 'alpha') stopAlphaTone();
    } else {
      if (ambientLayer === 'alpha') stopAlphaTone();
      setAmbientLayer(type);
      if (type === 'alpha') startAlphaTone();
    }
  };

  const currentEmbedUrl = () => {
    if (!activeTrack) return '';
    if (activeTrack.isSpotify && activeTrack.embedUrl) {
      return activeTrack.embedUrl;
    }
    const videoId = activeTrack.videoId || activeTrack.id;
    return `https://www.youtube.com/embed/${videoId}?autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;
  };

  return (
    <div className="music-surfer-lounge">
      {/* Top Header & Search Bar */}
      <div className="surfer-hero-card">
        <div className="surfer-hero-top">
          <div className="surfer-tag">
            <IoMusicalNotesOutline /> YouTube Music Surfer (Songs &amp; Audio Only)
          </div>
          <h2>Search Any Song, Artist, or Album on YouTube Music</h2>
          <p>
            Pure music search powered directly by YouTube Music. Only official songs, audio tracks, and artist releases are returned (no vlogs, tutorials, or non-music videos).
          </p>
        </div>

        {/* Universal Search Bar */}
        <form className="surfer-search-bar" onSubmit={handleSearch}>
          <div className="search-input-wrap">
            <IoSearchOutline className="search-icon" />
            <input
              type="text"
              className="surfer-input"
              placeholder="Search any song, artist, album on YouTube Music (e.g. Arijit Singh, Coldplay, Lofi)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
              >
                &times;
              </button>
            )}
          </div>
          <button type="submit" className="btn-surfer-search" disabled={isSearching}>
            {isSearching ? (
              <>
                <IoRefresh className="spin-icon" /> Searching Songs...
              </>
            ) : (
              <>
                <IoFlashOutline /> Search Songs
              </>
            )}
          </button>
        </form>

        {/* Quick Vibe Chips */}
        <div className="quick-vibes-row">
          <span className="vibes-label">Popular Vibes:</span>
          {QUICK_SEARCH_VIBES.map((vibe) => (
            <button
              key={vibe}
              type="button"
              className="vibe-pill-btn"
              onClick={() => handleQuickVibeClick(vibe)}
            >
              {vibe}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Player on Left, Search Results & Curated on Right */}
      <div className="surfer-main-grid">
        {/* Left: Interactive Media Player Frame */}
        <div className="surfer-player-card">
          <div className="player-card-head">
            <div className="now-playing-badge">
              <span className={`live-pulse-dot ${isPlaying ? 'active' : ''}`} />
              {isPlaying ? 'NOW PLAYING' : 'STREAM PAUSED'}
            </div>
            {activeTrack && (
              <h3 className="active-track-title">{activeTrack.title}</h3>
            )}
            {activeTrack?.author && (
              <p className="active-track-artist">{activeTrack.author} &bull; {activeTrack.duration}</p>
            )}
          </div>

          {/* Embedded Stream Frame */}
          <div className="surfer-embed-frame">
            {activeTrack ? (
              <iframe
                id="breakzone-main-player"
                src={currentEmbedUrl()}
                title={activeTrack.title || 'Music Stream'}
                width="100%"
                height={activeTrack.isSpotify ? '352' : '260'}
                style={{ border: 0, borderRadius: '16px' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <div className="player-empty-placeholder">
                <IoMusicalNotesOutline className="empty-icon" />
                <p>Select a track from the library or search above to begin listening.</p>
              </div>
            )}
          </div>

          {/* Ambient Noise Layer Mixer */}
          <div className="ambient-layer-section">
            <div className="ambient-layer-head">
              <span className="layer-title">
                <IoShieldCheckmarkOutline /> Acoustic Focus Shield (Overlay)
              </span>
              <span className="layer-subtitle">Mix background frequency over music</span>
            </div>
            <div className="ambient-layer-buttons">
              <button
                type="button"
                className={`ambient-layer-btn ${ambientLayer === 'rain' ? 'active' : ''}`}
                onClick={() => handleToggleAmbient('rain')}
              >
                <IoWaterOutline /> Gentle Rain
              </button>
              <button
                type="button"
                className={`ambient-layer-btn ${ambientLayer === 'cafe' ? 'active' : ''}`}
                onClick={() => handleToggleAmbient('cafe')}
              >
                <IoCafeOutline /> Cozy Cafe
              </button>
              <button
                type="button"
                className={`ambient-layer-btn ${ambientLayer === 'alpha' ? 'active' : ''}`}
                onClick={() => handleToggleAmbient('alpha')}
              >
                <IoFlashOutline /> 432Hz Alpha Wave
              </button>
            </div>

            {/* Hidden audio element for ambient sound if active */}
            {ambientLayer === 'rain' && (
              <audio
                autoPlay
                loop
                src="https://cdn.freesound.org/previews/531/531947_11861866-lq.mp3"
                volume={0.3}
              />
            )}
            {ambientLayer === 'cafe' && (
              <audio
                autoPlay
                loop
                src="https://cdn.freesound.org/previews/381/381382_7060524-lq.mp3"
                volume={0.3}
              />
            )}
          </div>
        </div>

        {/* Right: Search Results & Curated Library */}
        <div className="surfer-library-card">
          <div className="library-card-header">
            <h3>
              {searchResults.length > 0 ? (
                <>Search Results for &ldquo;{searchQuery}&rdquo; ({searchResults.length})</>
              ) : (
                <>Curated Deep Work Stations</>
              )}
            </h3>
            {searchResults.length > 0 && (
              <button
                type="button"
                className="btn-back-curated"
                onClick={() => {
                  setSearchResults([]);
                  setSearchQuery('');
                }}
              >
                Show Curated
              </button>
            )}
          </div>

          {searchError && <p className="surfer-search-msg error">{searchError}</p>}

          <div className="tracks-scroll-list">
            {(searchResults.length > 0 ? searchResults : curatedStations).map((track) => {
              const isSelected = activeTrack?.id === track.id || activeTrack?.videoId === track.videoId;
              return (
                <div
                  key={track.id || track.videoId}
                  className={`track-item-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    soundFx.playBlip(620, 0.05);
                    onSelectTrack(track);
                  }}
                >
                  <div className="track-thumb-wrap">
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120&auto=format&fit=crop&q=80';
                      }}
                    />
                    <span className="track-play-overlay">
                      {isSelected && isPlaying ? <IoPause /> : <IoPlay />}
                    </span>
                  </div>

                  <div className="track-details">
                    <h4 className="track-title-text">{track.title}</h4>
                    <div className="track-meta-row">
                      <span className="track-channel">{track.author}</span>
                      <span className="track-duration-badge">{track.duration}</span>
                      {track.badge && (
                        <span className="track-genre-badge">{track.badge}</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn-track-action ${isSelected ? 'active' : ''}`}
                    title="Play track"
                  >
                    {isSelected && isPlaying ? <IoPause /> : <IoPlay />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
