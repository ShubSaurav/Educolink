import { useEffect, useRef, useState, useCallback } from 'react';
import {
  IoPlay,
  IoPause,
  IoRefresh,
  IoTrophyOutline,
  IoFlashOutline,
  IoSparkles,
  IoChevronUp,
  IoChevronDown,
  IoChevronBack,
  IoChevronForward,
  IoShieldCheckmarkOutline,
  IoSnowOutline,
  IoMagnetOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const GRID_SIZE = 20; // 20x20 grid
const CELL_SIZE = 20; // 400px canvas width/height

const SPEEDS = {
  chill: { label: 'Chill', delay: 140 },
  classic: { label: 'Classic', delay: 95 },
  turbo: { label: 'Turbo', delay: 65 },
};

const SKINS = [
  { id: 'mint', name: 'Emerald', headColor: '#00e5b0', bodyGrad: ['#00e5b0', '#00b88d'] },
  { id: 'violet', name: 'Cyber Indigo', headColor: '#9c93fe', bodyGrad: ['#9c93fe', '#574db3'] },
  { id: 'gold', name: 'Solar Gold', headColor: '#ffd166', bodyGrad: ['#ffd166', '#f59e0b'] },
  { id: 'coral', name: 'Sunset Coral', headColor: '#ff4d6d', bodyGrad: ['#ff4d6d', '#c9184a'] },
];

export default function SnakeArcade({ onScoreUpdate }) {
  const canvasRef = useRef(null);
  const [speedMode, setSpeedMode] = useState('classic');
  const [currentSkin, setCurrentSkin] = useState('mint');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return Number(localStorage.getItem('breakzone_snake_highscore') || 0);
  });
  const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'gameover'
  const [newRecord, setNewRecord] = useState(false);

  // Active Power-up state
  const [activePowerUp, setActivePowerUp] = useState(null); // null | { type: 'freeze' | 'surge' | 'shield' | 'magnet', duration: seconds }
  const [powerUpTimer, setPowerUpTimer] = useState(0);

  // Mutable game state stored in refs to avoid closure latency
  const snakeRef = useRef([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const dirRef = useRef({ x: 1, y: 0 });
  const nextDirRef = useRef({ x: 1, y: 0 });
  const foodRef = useRef({ x: 15, y: 10, isBonus: false });
  const powerItemRef = useRef(null); // { x, y, type }
  const particlesRef = useRef([]); // [{ x, y, vx, vy, color, life, maxLife }]
  const shieldActiveRef = useRef(false);
  const surgeActiveRef = useRef(false);
  const freezeActiveRef = useRef(false);
  const magnetActiveRef = useRef(false);

  const loopRef = useRef(null);
  const lastTimeRef = useRef(0);
  const touchStartRef = useRef({ x: 0, y: 0 });

  // Spawn food avoiding snake body
  const spawnFood = useCallback(() => {
    const snake = snakeRef.current;
    let newFood;
    let collision;
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
        isBonus: Math.random() < 0.25, // 25% chance of golden star
      };
      // eslint-disable-next-line no-loop-func
      collision = snake.some((seg) => seg.x === newFood.x && seg.y === newFood.y);
    } while (collision);

    foodRef.current = newFood;

    // 20% chance to spawn a random power-up capsule on the field
    if (Math.random() < 0.25 && !powerItemRef.current) {
      const types = ['shield', 'surge', 'freeze', 'magnet'];
      const chosenType = types[Math.floor(Math.random() * types.length)];
      let powerCoord;
      let powerCol;
      do {
        powerCoord = {
          x: Math.floor(Math.random() * GRID_SIZE),
          y: Math.floor(Math.random() * GRID_SIZE),
          type: chosenType,
        };
        powerCol =
          snake.some((seg) => seg.x === powerCoord.x && seg.y === powerCoord.y) ||
          (powerCoord.x === newFood.x && powerCoord.y === newFood.y);
      } while (powerCol);
      powerItemRef.current = powerCoord;
    }
  }, []);

  const spawnParticles = (x, y, color, count = 12) => {
    const px = x * CELL_SIZE + CELL_SIZE / 2;
    const py = y * CELL_SIZE + CELL_SIZE / 2;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1;
      particlesRef.current.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        life: 1,
        maxLife: 1,
        decay: Math.random() * 0.04 + 0.02,
        size: Math.random() * 3 + 2,
      });
    }
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    const bgGrad = ctx.createLinearGradient(0, 0, 400, 400);
    bgGrad.addColorStop(0, '#151329');
    bgGrad.addColorStop(1, '#0e0b1c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 400, 400);

    // Grid dots
    ctx.fillStyle = 'rgba(156, 147, 254, 0.08)';
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        ctx.fillRect(x * CELL_SIZE + 9, y * CELL_SIZE + 9, 2, 2);
      }
    }

    // Draw Particles
    particlesRef.current.forEach((p, idx) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        particlesRef.current.splice(idx, 1);
      }
    });

    // Draw Power-Up Capsule if active on field
    const powerItem = powerItemRef.current;
    if (powerItem) {
      ctx.save();
      let pColor = '#00e5b0';
      let pIcon = '⚡';
      if (powerItem.type === 'shield') {
        pColor = '#9c93fe';
        pIcon = '🛡️';
      } else if (powerItem.type === 'freeze') {
        pColor = '#38bdf8';
        pIcon = '❄️';
      } else if (powerItem.type === 'magnet') {
        pColor = '#f43f5e';
        pIcon = '🧲';
      } else if (powerItem.type === 'surge') {
        pColor = '#ffd166';
        pIcon = '⚡';
      }

      ctx.shadowColor = pColor;
      ctx.shadowBlur = 15;
      ctx.fillStyle = pColor;
      ctx.beginPath();
      ctx.arc(
        powerItem.x * CELL_SIZE + CELL_SIZE / 2,
        powerItem.y * CELL_SIZE + CELL_SIZE / 2,
        CELL_SIZE / 2 - 2,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        pIcon,
        powerItem.x * CELL_SIZE + CELL_SIZE / 2,
        powerItem.y * CELL_SIZE + CELL_SIZE / 2
      );
      ctx.restore();
    }

    // Draw Food
    const food = foodRef.current;
    if (food.isBonus) {
      ctx.save();
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(
        food.x * CELL_SIZE + CELL_SIZE / 2,
        food.y * CELL_SIZE + CELL_SIZE / 2,
        CELL_SIZE / 2 - 2,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', food.x * CELL_SIZE + CELL_SIZE / 2, food.y * CELL_SIZE + CELL_SIZE / 2);
      ctx.restore();
    } else {
      ctx.save();
      ctx.shadowColor = '#00e5b0';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#00e5b0';
      ctx.beginPath();
      ctx.arc(
        food.x * CELL_SIZE + CELL_SIZE / 2,
        food.y * CELL_SIZE + CELL_SIZE / 2,
        CELL_SIZE / 2 - 3,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(
        food.x * CELL_SIZE + CELL_SIZE / 2 - 2,
        food.y * CELL_SIZE + CELL_SIZE / 2 - 2,
        2,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    // Draw Snake
    const skinConfig = SKINS.find((s) => s.id === currentSkin) || SKINS[0];
    const snake = snakeRef.current;

    snake.forEach((segment, idx) => {
      ctx.save();
      if (idx === 0) {
        // Head
        if (shieldActiveRef.current) {
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 20;
        } else if (surgeActiveRef.current) {
          ctx.shadowColor = '#ffd166';
          ctx.shadowBlur = 20;
        } else {
          ctx.shadowColor = skinConfig.headColor;
          ctx.shadowBlur = 14;
        }

        ctx.fillStyle = skinConfig.headColor;
        ctx.beginPath();
        ctx.roundRect(
          segment.x * CELL_SIZE + 1,
          segment.y * CELL_SIZE + 1,
          CELL_SIZE - 2,
          CELL_SIZE - 2,
          6
        );
        ctx.fill();

        // Eyes facing current direction
        ctx.fillStyle = '#0e0b1c';
        const dir = dirRef.current;
        let eye1X = segment.x * CELL_SIZE + 5;
        let eye1Y = segment.y * CELL_SIZE + 5;
        let eye2X = segment.x * CELL_SIZE + 13;
        let eye2Y = segment.y * CELL_SIZE + 5;

        if (dir.x === 1) {
          eye1X = segment.x * CELL_SIZE + 13;
          eye2X = segment.x * CELL_SIZE + 13;
          eye1Y = segment.y * CELL_SIZE + 5;
          eye2Y = segment.y * CELL_SIZE + 13;
        } else if (dir.x === -1) {
          eye1X = segment.x * CELL_SIZE + 5;
          eye2X = segment.x * CELL_SIZE + 5;
          eye1Y = segment.y * CELL_SIZE + 5;
          eye2Y = segment.y * CELL_SIZE + 13;
        } else if (dir.y === 1) {
          eye1X = segment.x * CELL_SIZE + 5;
          eye2X = segment.x * CELL_SIZE + 13;
          eye1Y = segment.y * CELL_SIZE + 13;
          eye2Y = segment.y * CELL_SIZE + 13;
        }

        ctx.beginPath();
        ctx.arc(eye1X, eye1Y, 2, 0, Math.PI * 2);
        ctx.arc(eye2X, eye2Y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Body segments
        const alpha = Math.max(0.4, 1 - (idx / snake.length) * 0.6);
        ctx.fillStyle = skinConfig.bodyGrad[0];
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.roundRect(
          segment.x * CELL_SIZE + 2,
          segment.y * CELL_SIZE + 2,
          CELL_SIZE - 4,
          CELL_SIZE - 4,
          4
        );
        ctx.fill();
      }
      ctx.restore();
    });
  }, [currentSkin]);

  // Main game loop step
  const tick = useCallback(() => {
    dirRef.current = nextDirRef.current;
    const dir = dirRef.current;
    const snake = [...snakeRef.current];
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // Magnet Pull: If magnet active, pull food 1 step closer to head
    if (magnetActiveRef.current && foodRef.current) {
      const food = foodRef.current;
      if (Math.abs(head.x - food.x) > 1) {
        food.x += head.x > food.x ? 1 : -1;
      }
      if (Math.abs(head.y - food.y) > 1) {
        food.y += head.y > food.y ? 1 : -1;
      }
    }

    // Check Wall Collision
    const hitWall = head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE;
    // Check Self Collision
    const hitSelf = snake.slice(1).some((seg) => seg.x === head.x && seg.y === head.y);

    if (hitWall || hitSelf) {
      // If Cyber Shield active, consume shield and wrap around / continue!
      if (shieldActiveRef.current) {
        soundFx.playSuccess();
        shieldActiveRef.current = false;
        setActivePowerUp(null);
        spawnParticles(snake[0].x, snake[0].y, '#38bdf8', 16);
        // Wrap around safe
        if (head.x < 0) head.x = GRID_SIZE - 1;
        if (head.x >= GRID_SIZE) head.x = 0;
        if (head.y < 0) head.y = GRID_SIZE - 1;
        if (head.y >= GRID_SIZE) head.y = 0;
      } else {
        soundFx.playGameOver();
        setGameState('gameover');
        if (score > highScore) {
          setHighScore(score);
          setNewRecord(true);
          localStorage.setItem('breakzone_snake_highscore', String(score));
        }
        return;
      }
    }

    snake.unshift(head);

    // Check Power-up Capsule Eat
    if (powerItemRef.current && head.x === powerItemRef.current.x && head.y === powerItemRef.current.y) {
      const p = powerItemRef.current;
      soundFx.playSuccess();
      spawnParticles(p.x, p.y, '#ffd166', 15);
      powerItemRef.current = null;

      if (p.type === 'shield') {
        shieldActiveRef.current = true;
        setActivePowerUp({ type: 'shield', label: 'Cyber Shield Active', icon: '🛡️' });
      } else if (p.type === 'surge') {
        surgeActiveRef.current = true;
        setActivePowerUp({ type: 'surge', label: '2x Speed Surge', icon: '⚡' });
        setTimeout(() => {
          surgeActiveRef.current = false;
          setActivePowerUp(null);
        }, 8000);
      } else if (p.type === 'freeze') {
        freezeActiveRef.current = true;
        setActivePowerUp({ type: 'freeze', label: 'Chill Freeze (Slow-Mo)', icon: '❄️' });
        setTimeout(() => {
          freezeActiveRef.current = false;
          setActivePowerUp(null);
        }, 8000);
      } else if (p.type === 'magnet') {
        magnetActiveRef.current = true;
        setActivePowerUp({ type: 'magnet', label: 'Star Magnet', icon: '🧲' });
        setTimeout(() => {
          magnetActiveRef.current = false;
          setActivePowerUp(null);
        }, 8000);
      }
    }

    // Check Food Eat
    const food = foodRef.current;
    if (head.x === food.x && head.y === food.y) {
      soundFx.playEat();
      spawnParticles(food.x, food.y, food.isBonus ? '#ffd166' : '#00e5b0', 14);

      let pts = food.isBonus ? 30 : 10;
      if (surgeActiveRef.current) pts *= 2;

      setScore((prev) => {
        const next = prev + pts;
        if (next > highScore) {
          setHighScore(next);
          setNewRecord(true);
          localStorage.setItem('breakzone_snake_highscore', String(next));
        }
        return next;
      });

      if (onScoreUpdate) onScoreUpdate(pts);
      spawnFood();
    } else {
      snake.pop();
    }

    snakeRef.current = snake;
    draw();
  }, [draw, highScore, onScoreUpdate, score, spawnFood]);

  // Game Loop
  useEffect(() => {
    if (gameState !== 'playing') return;

    let delay = SPEEDS[speedMode].delay;
    if (freezeActiveRef.current) delay = Math.round(delay * 1.5); // Slower in freeze

    const interval = setInterval(() => {
      tick();
    }, delay);

    return () => clearInterval(interval);
  }, [gameState, speedMode, tick]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' && gameState === 'playing') {
        setGameState('paused');
        return;
      }
      if (e.key === ' ' && gameState === 'paused') {
        setGameState('playing');
        return;
      }

      const dir = dirRef.current;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (dir.y === 0) nextDirRef.current = { x: 0, y: -1 };
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (dir.y === 0) nextDirRef.current = { x: 0, y: 1 };
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (dir.x === 0) nextDirRef.current = { x: -1, y: 0 };
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (dir.x === 0) nextDirRef.current = { x: 1, y: 0 };
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  // Mobile swipe controls
  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 20) return; // Min threshold

    const dir = dirRef.current;
    if (absX > absY) {
      if (dx > 0 && dir.x === 0) nextDirRef.current = { x: 1, y: 0 };
      else if (dx < 0 && dir.x === 0) nextDirRef.current = { x: -1, y: 0 };
    } else {
      if (dy > 0 && dir.y === 0) nextDirRef.current = { x: 0, y: 1 };
      else if (dy < 0 && dir.y === 0) nextDirRef.current = { x: 0, y: -1 };
    }
  };

  const startGame = () => {
    soundFx.playBlip(520, 0.05);
    snakeRef.current = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    powerItemRef.current = null;
    particlesRef.current = [];
    shieldActiveRef.current = false;
    surgeActiveRef.current = false;
    freezeActiveRef.current = false;
    magnetActiveRef.current = false;
    setActivePowerUp(null);

    setScore(0);
    setNewRecord(false);
    spawnFood();
    setGameState('playing');
  };

  return (
    <div className="snake-arcade-container">
      {/* Top Arcade Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">SCORE</span>
          <span className="badge-value">{score}</span>
        </div>

        {/* Active Power-up Badge */}
        {activePowerUp && (
          <div className="active-powerup-chip">
            <span className="powerup-icon">{activePowerUp.icon}</span>
            <span>{activePowerUp.label}</span>
          </div>
        )}

        <div className="arcade-score-badge highscore">
          <span className="badge-label">
            <IoTrophyOutline /> BEST
          </span>
          <span className="badge-value">{highScore}</span>
        </div>
      </div>

      {/* Skin & Speed Selector Row */}
      <div className="snake-config-row">
        <div className="speed-pills-wrap">
          <span className="config-label">Speed:</span>
          {Object.keys(SPEEDS).map((key) => (
            <button
              key={key}
              type="button"
              className={`speed-pill ${speedMode === key ? 'active' : ''}`}
              onClick={() => {
                soundFx.playBlip(440, 0.04);
                setSpeedMode(key);
              }}
            >
              {SPEEDS[key].label}
            </button>
          ))}
        </div>

        <div className="skin-pills-wrap">
          <span className="config-label">Skin:</span>
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`skin-dot-btn ${currentSkin === s.id ? 'active' : ''}`}
              style={{ background: s.headColor }}
              title={s.name}
              onClick={() => {
                soundFx.playBlip(480, 0.04);
                setCurrentSkin(s.id);
              }}
            />
          ))}
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        className="snake-canvas-wrapper"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <canvas ref={canvasRef} width={400} height={400} className="snake-canvas" />

        {/* Overlay Modals */}
        {gameState === 'idle' && (
          <div className="canvas-overlay idle-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">🐍</span>
              <h3>Cyber Snake Classic</h3>
              <p>Arrow keys / Swipe to steer. Collect stars &amp; power-ups (Shield, Surge, Freeze)!</p>
              <button type="button" className="btn-arcade-play" onClick={startGame}>
                <IoPlay /> Start Mission
              </button>
            </div>
          </div>
        )}

        {gameState === 'paused' && (
          <div className="canvas-overlay paused-overlay">
            <div className="overlay-card">
              <h3>Game Paused</h3>
              <p>Take a deep mindful breath before returning.</p>
              <button
                type="button"
                className="btn-arcade-play"
                onClick={() => setGameState('playing')}
              >
                <IoPlay /> Resume
              </button>
            </div>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="canvas-overlay gameover-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">💥</span>
              <h3>Session Complete!</h3>
              <p className="final-score-text">Final Score: {score}</p>
              {newRecord && <p className="new-record-tag">🎉 New High Score!</p>}
              <button type="button" className="btn-arcade-play" onClick={startGame}>
                <IoRefresh /> Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Directional Pad */}
      <div className="mobile-dpad">
        <button
          type="button"
          className="dpad-btn up"
          onClick={() => {
            if (dirRef.current.y === 0) nextDirRef.current = { x: 0, y: -1 };
          }}
        >
          <IoChevronUp />
        </button>
        <div className="dpad-row">
          <button
            type="button"
            className="dpad-btn left"
            onClick={() => {
              if (dirRef.current.x === 0) nextDirRef.current = { x: -1, y: 0 };
            }}
          >
            <IoChevronBack />
          </button>
          <button
            type="button"
            className="dpad-btn pause"
            onClick={() => setGameState(gameState === 'playing' ? 'paused' : 'playing')}
          >
            {gameState === 'playing' ? <IoPause /> : <IoPlay />}
          </button>
          <button
            type="button"
            className="dpad-btn right"
            onClick={() => {
              if (dirRef.current.x === 0) nextDirRef.current = { x: 1, y: 0 };
            }}
          >
            <IoChevronForward />
          </button>
        </div>
        <button
          type="button"
          className="dpad-btn down"
          onClick={() => {
            if (dirRef.current.y === 0) nextDirRef.current = { x: 0, y: 1 };
          }}
        >
          <IoChevronDown />
        </button>
      </div>
    </div>
  );
}
