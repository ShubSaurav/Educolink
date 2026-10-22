import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoGameControllerOutline,
  IoLeafOutline,
  IoHeadsetOutline,
  IoFlashOutline,
  IoVolumeHighOutline,
  IoVolumeMuteOutline,
  IoTimeOutline,
  IoSparkles,
  IoPlay,
  IoPause,
  IoRefresh,
  IoClose,
  IoFlameOutline,
  IoChevronBack,
  IoGridOutline,
  IoTrophyOutline,
} from 'react-icons/io5';

import { FloatingParticles, GradientMesh, IllustrationMind } from '../components/SVGBackgrounds/SVGBackgrounds';
import { soundFx } from '../utils/breakSoundFx';

// Game & Relaxation subcomponents
import SnakeArcade from '../components/breakzone/SnakeArcade';
import Game2048 from '../components/breakzone/Game2048';
import ReflexTest from '../components/breakzone/ReflexTest';
import BrickBreaker from '../components/breakzone/BrickBreaker';
import MemoryMatrix from '../components/breakzone/MemoryMatrix';
import SnakeLadderBot from '../components/breakzone/SnakeLadderBot';
import WordScramble from '../components/breakzone/WordScramble';
import StudyTrivia from '../components/breakzone/StudyTrivia';
import BreathingSanctuary from '../components/breakzone/BreathingSanctuary';
import AmbientAudioLounge from '../components/breakzone/AmbientAudioLounge';
import BreakZoneJukeboxBar from '../components/breakzone/BreakZoneJukeboxBar';

// Game Directory Metadata
const ALL_GAMES = [
  {
    id: 'snake',
    title: 'Cyber Snake Classic',
    category: 'arcade',
    badge: 'HOT',
    badgeClass: 'hot',
    icon: '🐍',
    bgGrad: 'linear-gradient(135deg, #18152b, #302b54)',
    difficulty: 'Casual to Insane',
    desc: 'Retro-modern arcade snake with smooth 60fps canvas, golden stars, and speed levels.',
  },
  {
    id: '2048',
    title: '2048 Number Fusion',
    category: 'logic',
    badge: 'NEW',
    badgeClass: 'new',
    icon: '🎲',
    bgGrad: 'linear-gradient(135deg, #574db3, #7367f0)',
    difficulty: 'Strategy & Logic',
    desc: 'Slide and merge brand-colored clay tiles from 2 to 2048. Undo supported!',
  },
  {
    id: 'reflex',
    title: 'Reflex Speed Benchmark',
    category: 'reflex',
    badge: 'NEW',
    badgeClass: 'new',
    icon: '⚡',
    bgGrad: 'linear-gradient(135deg, #00685a, #00e5b0)',
    difficulty: 'Millisecond Reflex',
    desc: 'Benchmark your cognitive visual reaction time in ms. Measure fatigue & alertness.',
  },
  {
    id: 'bricks',
    title: 'Stress Buster (Breakout)',
    category: 'arcade',
    badge: 'ZEN',
    badgeClass: 'new',
    icon: '🧱',
    bgGrad: 'linear-gradient(135deg, #864a4b, #ff4d6d)',
    difficulty: 'De-Stress Action',
    desc: 'Pulverize Burnout, Distraction, and Brain Fog bricks with an energetic bouncing orb.',
  },
  {
    id: 'memory',
    title: 'Zen Memory Matrix',
    category: 'logic',
    badge: 'FOCUS',
    badgeClass: '',
    icon: '🧠',
    bgGrad: 'linear-gradient(135deg, #4a40a6, #9c93fe)',
    difficulty: 'Pattern Recall',
    desc: '3D card flip matching puzzle to train short-term memory and visual recall.',
  },
  {
    id: 'snakeladder',
    title: 'Snake & Ladder vs AI',
    category: 'classic',
    badge: 'VERSUS',
    badgeClass: '',
    icon: '🪜',
    bgGrad: 'linear-gradient(135deg, #005a4e, #26a69a)',
    difficulty: 'Turn-based Dice',
    desc: 'Conquer the 100-tile board against EducoLink AI with ladders, snakes, and 3D dice.',
  },
  {
    id: 'scramble',
    title: 'Word Scramble Lexicon',
    category: 'reflex',
    badge: 'MIND',
    badgeClass: '',
    icon: '🔠',
    bgGrad: 'linear-gradient(135deg, #2b2353, #574db3)',
    difficulty: 'Vocabulary Sprint',
    desc: 'Unscramble focus and cognitive science words to build mental agility streaks.',
  },
  {
    id: 'trivia',
    title: 'Cognitive Science Trivia',
    category: 'reflex',
    badge: 'QUIZ',
    badgeClass: '',
    icon: '💡',
    bgGrad: 'linear-gradient(135deg, #d97706, #fbbf24)',
    difficulty: 'Study Psychology',
    desc: 'Quick multi-choice sprint on focus habits, memory retention, and neuroscience.',
  },
];

const MOOD_SUGGESTIONS = {
  exhausted: {
    label: 'Exhausted 🥱',
    recommend: 'Breathing Sanctuary or Soft Rain Soundscape',
    tab: 'zen',
  },
  sluggish: {
    label: 'Sluggish 🥱',
    recommend: 'Reflex Speed Benchmark or Cyber Snake to awaken neurons',
    tab: 'arcade',
    gameId: 'reflex',
  },
  stressed: {
    label: 'Overwhelmed 🤯',
    recommend: 'Stress Buster Brick Breaker or 4-7-8 Breathing',
    tab: 'arcade',
    gameId: 'bricks',
  },
  playful: {
    label: 'Ready to Play ⚡',
    recommend: '2048 Fusion or Cyber Snake Turbo',
    tab: 'arcade',
    gameId: 'snake',
  },
};

export default function BreakZone() {
  const [activeTab, setActiveTab] = useState('arcade'); // 'arcade' | 'zen' | 'audio' | 'sprint'
  const [activeGameId, setActiveGameId] = useState(null);
  const [isMuted, setIsMuted] = useState(() => soundFx.getMuted());
  const [selectedMood, setSelectedMood] = useState('sluggish');

  // Total Mindful Stars / Points
  const [mindfulStars, setMindfulStars] = useState(() => {
    return Number(localStorage.getItem('breakzone_mindful_stars') || 120);
  });

  // Global Audio Streaming State (plays uninterrupted across games & tabs)
  const [activeMusicTrack, setActiveMusicTrack] = useState({
    id: 'station-lofi-girl',
    title: 'Lofi Girl - Beats to Relax/Study to',
    author: 'Lofi Girl',
    videoId: 'jfKfPfyJRdk',
    thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
    duration: '24/7 Live',
  });
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

  const handleToggleMusicPlay = () => {
    setIsMusicPlaying((prev) => !prev);
  };

  const handleSelectMusicTrack = (track) => {
    setActiveMusicTrack(track);
    setIsMusicPlaying(true);
  };

  // Break Countdown Timer (default 5 minutes = 300s)
  const [timerDuration, setTimerDuration] = useState(300);
  const [timeLeft, setTimeLeft] = useState(300);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const theaterStageRef = useRef(null);
  const wasMusicPlayingRef = useRef(false);
  const wasTimerRunningRef = useRef(false);

  // Inactivity auto-pause and auto-resume integration
  useEffect(() => {
    const handleInactivityPause = () => {
      if (isMusicPlaying) {
        wasMusicPlayingRef.current = true;
        setIsMusicPlaying(false);
      }
      if (isTimerRunning) {
        wasTimerRunningRef.current = true;
        setIsTimerRunning(false);
      }
    };

    const handleInactivityResume = () => {
      if (wasMusicPlayingRef.current) {
        wasMusicPlayingRef.current = false;
        setIsMusicPlaying(true);
      }
      if (wasTimerRunningRef.current) {
        wasTimerRunningRef.current = false;
        setIsTimerRunning(true);
      }
    };

    window.addEventListener('educolink:inactivity-pause', handleInactivityPause);
    window.addEventListener('educolink:inactivity-resume', handleInactivityResume);

    return () => {
      window.removeEventListener('educolink:inactivity-pause', handleInactivityPause);
      window.removeEventListener('educolink:inactivity-resume', handleInactivityResume);
    };
  }, [isMusicPlaying, isTimerRunning]);

  // Timer Tick
  useEffect(() => {
    let timer = null;
    if (isTimerRunning && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            soundFx.playChime(660);
            setIsTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isTimerRunning, timeLeft]);

  const handleToggleTimer = () => {
    soundFx.playBlip(500, 0.04);
    if (timeLeft === 0) {
      setTimeLeft(timerDuration);
      setIsTimerRunning(true);
    } else {
      setIsTimerRunning(!isTimerRunning);
    }
  };

  const handleResetTimer = (seconds) => {
    soundFx.playBlip(550, 0.04);
    setTimerDuration(seconds);
    setTimeLeft(seconds);
    setIsTimerRunning(false);
  };

  const handleToggleSound = () => {
    const muted = soundFx.toggleMute();
    setIsMuted(muted);
    if (!muted) {
      soundFx.playBlip(620, 0.05);
    }
  };

  const handleScoreEarned = (points) => {
    setMindfulStars((prev) => {
      const next = prev + points;
      localStorage.setItem('breakzone_mindful_stars', String(next));
      return next;
    });
  };

  const openGame = (gameId) => {
    soundFx.playBlip(580, 0.06);
    setActiveGameId(gameId);
    // Smooth scroll to theater stage
    setTimeout(() => {
      theaterStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const closeTheater = () => {
    soundFx.playBlip(420, 0.04);
    setActiveGameId(null);
  };

  const handleMoodSelect = (key) => {
    soundFx.playBlip(540, 0.04);
    setSelectedMood(key);
    const suggestion = MOOD_SUGGESTIONS[key];
    if (suggestion.tab) {
      setActiveTab(suggestion.tab);
    }
    if (suggestion.gameId) {
      setActiveGameId(suggestion.gameId);
    } else {
      setActiveGameId(null);
    }
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const currentGameMeta = ALL_GAMES.find((g) => g.id === activeGameId);

  return (
    <div className="break-zone-page-v2">
      {/* Brand Background Elements */}
      <FloatingParticles />
      <GradientMesh colors={['#574db3', '#9c93fe', '#93f4e0']} />

      {/* Hero Header Section */}
      <motion.div
        className="bz-hero"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="bz-hero-illustration">
          <IllustrationMind />
        </div>

        <div className="bz-hero-top">
          <div className="bz-hero-text">
            <h1>
              <span>Break Zone</span>
              <span className="bz-score-pill">
                <IoSparkles /> {mindfulStars} Mindful Stars
              </span>
            </h1>
            <p>
              Recharge your cognitive stamina, release study fatigue & return to your notes 10x sharper.
            </p>
          </div>

          {/* Quick Rest Timer & Controls */}
          <div className="bz-quick-bar">
            {/* Countdown Chip */}
            <div className="bz-timer-chip">
              <IoTimeOutline />
              <span className="time-display">{formatTimer(timeLeft)}</span>
              <button
                type="button"
                className="bz-timer-btn"
                onClick={handleToggleTimer}
                title={isTimerRunning ? 'Pause timer' : 'Start rest timer'}
              >
                {isTimerRunning ? <IoPause /> : <IoPlay />}
              </button>
              <button
                type="button"
                className="bz-timer-btn"
                onClick={() => handleResetTimer(300)}
                title="Reset 5 min"
              >
                5m
              </button>
              <button
                type="button"
                className="bz-timer-btn"
                onClick={() => handleResetTimer(600)}
                title="Reset 10 min"
              >
                10m
              </button>
            </div>

            {/* Global Sound FX Toggle */}
            <button
              type="button"
              className="bz-icon-toggle-btn"
              onClick={handleToggleSound}
              title={isMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              aria-label="Sound Toggle"
            >
              {isMuted ? <IoVolumeMuteOutline /> : <IoVolumeHighOutline />}
            </button>
          </div>
        </div>

        {/* Mood Check-In Strip */}
        <div className="bz-mood-strip">
          <span className="mood-label">Current Energy:</span>
          {Object.entries(MOOD_SUGGESTIONS).map(([key, item]) => (
            <button
              key={key}
              type="button"
              className={`mood-pill-btn ${selectedMood === key ? 'active' : ''}`}
              onClick={() => handleMoodSelect(key)}
            >
              {item.label}
            </button>
          ))}
          <span className="mood-recommend-hint">
            💡 Recommended: {MOOD_SUGGESTIONS[selectedMood]?.recommend}
          </span>
        </div>
      </motion.div>

      {/* Navigation Tabs */}
      <div className="bz-nav-tabs" role="tablist" aria-label="Break Zone Sections">
        <button
          type="button"
          className={`bz-tab-btn ${activeTab === 'arcade' ? 'active' : ''}`}
          onClick={() => {
            soundFx.playBlip(500, 0.04);
            setActiveTab('arcade');
          }}
        >
          <IoGameControllerOutline />
          <span>Arcade &amp; Brain Arena</span>
          <span className="tab-badge">{ALL_GAMES.length}</span>
        </button>

        <button
          type="button"
          className={`bz-tab-btn ${activeTab === 'zen' ? 'active' : ''}`}
          onClick={() => {
            soundFx.playBlip(500, 0.04);
            setActiveTab('zen');
          }}
        >
          <IoLeafOutline />
          <span>Zen Breathing Sanctuary</span>
        </button>

        <button
          type="button"
          className={`bz-tab-btn ${activeTab === 'audio' ? 'active' : ''}`}
          onClick={() => {
            soundFx.playBlip(500, 0.04);
            setActiveTab('audio');
          }}
        >
          <IoHeadsetOutline />
          <span>Audio Lounge &amp; Ambience</span>
        </button>

        <button
          type="button"
          className={`bz-tab-btn ${activeTab === 'sprint' ? 'active' : ''}`}
          onClick={() => {
            soundFx.playBlip(500, 0.04);
            setActiveTab('sprint');
          }}
        >
          <IoFlashOutline />
          <span>Quick 2-Min Sprints</span>
        </button>
      </div>

      {/* Active Game Theater Stage (Now Playing) */}
      <AnimatePresence>
        {activeGameId && currentGameMeta && (
          <motion.div
            ref={theaterStageRef}
            className="theater-stage-wrapper"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.24 }}
          >
            <div className="theater-top-bar">
              <div className="theater-title-block">
                <span className="theater-game-icon">{currentGameMeta.icon}</span>
                <div>
                  <h3>{currentGameMeta.title}</h3>
                </div>
              </div>

              <div className="theater-actions-row">
                <button
                  type="button"
                  className="theater-close-btn"
                  onClick={closeTheater}
                >
                  <IoClose /> Close Game
                </button>
              </div>
            </div>

            <div className="theater-content-body">
              {activeGameId === 'snake' && (
                <SnakeArcade onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === '2048' && (
                <Game2048 onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'reflex' && (
                <ReflexTest onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'bricks' && (
                <BrickBreaker onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'memory' && (
                <MemoryMatrix onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'snakeladder' && (
                <SnakeLadderBot onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'scramble' && (
                <WordScramble onScoreUpdate={handleScoreEarned} />
              )}
              {activeGameId === 'trivia' && (
                <StudyTrivia onScoreUpdate={handleScoreEarned} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab 1: Arcade & Brain Games Library */}
      {activeTab === 'arcade' && (
        <div className="arcade-games-grid">
          {ALL_GAMES.map((game) => (
            <motion.div
              key={game.id}
              className="game-card-v2"
              onClick={() => openGame(game.id)}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="game-card-top">
                <div
                  className="game-icon-avatar"
                  style={{ background: game.bgGrad, color: '#fff' }}
                >
                  {game.icon}
                </div>
                <span className={`game-badge-chip ${game.badgeClass}`}>
                  {game.badge}
                </span>
              </div>

              <div className="game-card-info">
                <h3>{game.title}</h3>
                <p>{game.desc}</p>
              </div>

              <div className="game-card-meta">
                <span className="game-difficulty-pill">{game.difficulty}</span>
                <span className="btn-play-trigger">
                  <IoPlay /> Play
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Tab 2: Zen Breathing Sanctuary */}
      {activeTab === 'zen' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <BreathingSanctuary />
        </motion.div>
      )}

      {/* Tab 3: Audio Lounge & Soundscapes */}
      {activeTab === 'audio' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <AmbientAudioLounge
            activeTrack={activeMusicTrack}
            onSelectTrack={handleSelectMusicTrack}
            isPlaying={isMusicPlaying}
            onTogglePlay={handleToggleMusicPlay}
          />
        </motion.div>
      )}

      {/* Tab 4: Quick 2-Min Sprints */}
      {activeTab === 'sprint' && (
        <div className="arcade-games-grid">
          {ALL_GAMES.filter((g) => ['reflex', 'scramble', 'trivia'].includes(g.id)).map(
            (game) => (
              <motion.div
                key={game.id}
                className="game-card-v2"
                onClick={() => openGame(game.id)}
                whileHover={{ y: -6 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="game-card-top">
                  <div
                    className="game-icon-avatar"
                    style={{ background: game.bgGrad, color: '#fff' }}
                  >
                    {game.icon}
                  </div>
                  <span className="game-badge-chip hot">QUICK SPRINT</span>
                </div>

                <div className="game-card-info">
                  <h3>{game.title}</h3>
                  <p>{game.desc}</p>
                </div>

                <div className="game-card-meta">
                  <span className="game-difficulty-pill">{game.difficulty}</span>
                  <span className="btn-play-trigger">
                    <IoPlay /> Start Sprint
                  </span>
                </div>
              </motion.div>
            )
          )}
        </div>
      )}

      {/* Persistent Floating Music Jukebox Bar */}
      <BreakZoneJukeboxBar
        activeTrack={activeMusicTrack}
        isPlaying={isMusicPlaying}
        onTogglePlay={handleToggleMusicPlay}
        onOpenAudioTab={() => {
          setActiveTab('audio');
          setActiveGameId(null);
        }}
        onDismiss={() => {
          setIsMusicPlaying(false);
          setActiveMusicTrack(null);
        }}
      />
    </div>
  );
}
