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
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const GRID_SIZE = 20; // 20x20 grid
const CELL_SIZE = 20; // 400px canvas width/height

const SPEEDS = {
  chill: { label: 'Chill', delay: 140 },
  classic: { label: 'Classic', delay: 95 },
  turbo: { label: 'Turbo', delay: 65 },
};

export default function SnakeArcade({ onScoreUpdate }) {
  const canvasRef = useRef(null);
  const [speedMode, setSpeedMode] = useState('classic');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return Number(localStorage.getItem('breakzone_snake_highscore') || 0);
  });
  const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'gameover'
  const [newRecord, setNewRecord] = useState(false);

  // Mutable game state stored in refs to avoid stale closures in requestAnimationFrame/setInterval
  const snakeRef = useRef([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const dirRef = useRef({ x: 1, y: 0 });
  const nextDirRef = useRef({ x: 1, y: 0 });
  const foodRef = useRef({ x: 15, y: 10, isBonus: false });
  const bonusTimerRef = useRef(0);
  const loopRef = useRef(null);
  const lastTimeRef = useRef(0);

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
    bonusTimerRef.current = newFood.isBonus ? 80 : 0;
  }, []);

  // Draw current frame on canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear background with soft gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 400, 400);
    bgGrad.addColorStop(0, '#151329');
    bgGrad.addColorStop(1, '#0e0b1c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 400, 400);

    // Subtle grid dots
    ctx.fillStyle = 'rgba(156, 147, 254, 0.08)';
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        ctx.fillRect(x * CELL_SIZE + 9, y * CELL_SIZE + 9, 2, 2);
      }
    }

    // Draw Food
    const food = foodRef.current;
    if (food.isBonus) {
      // Golden star apple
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
      // Crisp neon berry (Brand Mint/Emerald)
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
      // Little highlight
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
    const snake = snakeRef.current;
    snake.forEach((segment, idx) => {
      ctx.save();
      if (idx === 0) {
        // Head with eye pupils
        ctx.shadowColor = '#9c93fe';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#9c93fe';
        ctx.beginPath();
        ctx.roundRect(
          segment.x * CELL_SIZE + 1,
          segment.y * CELL_SIZE + 1,
          CELL_SIZE - 2,
          CELL_SIZE - 2,
          6
        );
        ctx.fill();

        // Eyes based on current direction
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
        // Gradient body segments
        const ratio = idx / snake.length;
        ctx.fillStyle = ratio < 0.5 ? '#7367f0' : '#574db3';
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
  }, []);

  // Main game tick
  const step = useCallback(
    (timestamp) => {
      if (gameState !== 'playing') return;

      const delay = SPEEDS[speedMode].delay;
      if (timestamp - lastTimeRef.current >= delay) {
        lastTimeRef.current = timestamp;

        // Apply validated direction
        dirRef.current = nextDirRef.current;
        const dir = dirRef.current;
        const snake = [...snakeRef.current];
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        // Wall collision check
        if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
          soundFx.playGameOver();
          setGameState('gameover');
          return;
        }

        // Self collision check
        if (snake.some((seg) => seg.x === head.x && seg.y === head.y)) {
          soundFx.playGameOver();
          setGameState('gameover');
          return;
        }

        snake.unshift(head);

        // Check if eating food
        const food = foodRef.current;
        if (head.x === food.x && head.y === food.y) {
          const pointsEarned = food.isBonus ? 30 : 10;
          soundFx.playEat();
          setScore((prev) => {
            const nextScore = prev + pointsEarned;
            if (nextScore > highScore) {
              setHighScore(nextScore);
              setNewRecord(true);
              localStorage.setItem('breakzone_snake_highscore', String(nextScore));
            }
            if (onScoreUpdate) onScoreUpdate(nextScore);
            return nextScore;
          });
          spawnFood();
        } else {
          snake.pop();
        }

        snakeRef.current = snake;
        draw();
      }

      loopRef.current = requestAnimationFrame(step);
    },
    [gameState, speedMode, highScore, onScoreUpdate, spawnFood, draw]
  );

  // Direction handlers
  const changeDirection = useCallback((x, y) => {
    const current = dirRef.current;
    // Disallow reversing directly into self
    if (current.x + x === 0 && current.y + y === 0) return;
    nextDirRef.current = { x, y };
  }, []);

  const startGame = () => {
    soundFx.playBlip(600, 0.08);
    snakeRef.current = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    setScore(0);
    setNewRecord(false);
    spawnFood();
    setGameState('playing');
    lastTimeRef.current = performance.now();
  };

  const togglePause = () => {
    if (gameState === 'playing') {
      soundFx.playBlip(400, 0.05);
      setGameState('paused');
    } else if (gameState === 'paused') {
      soundFx.playBlip(600, 0.05);
      setGameState('playing');
      lastTimeRef.current = performance.now();
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Prevent browser page scrolling when using arrow keys during snake game
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' || e.code === 'Space') {
        if (gameState === 'idle' || gameState === 'gameover') {
          startGame();
        } else {
          togglePause();
        }
        return;
      }

      if (gameState !== 'playing') return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          changeDirection(0, -1);
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          changeDirection(0, 1);
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          changeDirection(-1, 0);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          changeDirection(1, 0);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, changeDirection]);

  // Game loop trigger
  useEffect(() => {
    if (gameState === 'playing') {
      loopRef.current = requestAnimationFrame(step);
    }
    return () => {
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
    };
  }, [gameState, step]);

  // Initial render of empty board
  useEffect(() => {
    draw();
  }, [draw]);

  return (
    <div className="snake-arcade-container">
      {/* Top Controls Bar */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">Score</span>
          <span className="badge-value highlight">{score}</span>
        </div>

        <div className="arcade-speed-selector">
          {Object.entries(SPEEDS).map(([key, info]) => (
            <button
              key={key}
              type="button"
              className={`speed-pill ${speedMode === key ? 'active' : ''}`}
              onClick={() => {
                soundFx.playBlip(500, 0.04);
                setSpeedMode(key);
              }}
              disabled={gameState === 'playing'}
            >
              {info.label}
            </button>
          ))}
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTrophyOutline /> Best
          </span>
          <span className="badge-value">{highScore}</span>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="snake-viewport-wrapper">
        <canvas
          ref={canvasRef}
          width={400}
          height={400}
          className="snake-canvas"
          role="img"
          aria-label="Cyber Snake Arcade Game Screen"
        />

        {/* Overlay Modals: Idle / Paused / GameOver */}
        {gameState === 'idle' && (
          <div className="snake-overlay-card">
            <div className="overlay-icon-ring">
              <IoFlashOutline />
            </div>
            <h3>Cyber Snake</h3>
            <p>Guide the neon viper, harvest energy spheres, and avoid perimeter shields.</p>
            <div className="key-hints">
              <span>W/A/S/D or Arrows to Move</span>
              <span>Space to Pause</span>
            </div>
            <button type="button" className="btn-arcade-play" onClick={startGame}>
              <IoPlay /> Start Mission
            </button>
          </div>
        )}

        {gameState === 'paused' && (
          <div className="snake-overlay-card">
            <div className="overlay-icon-ring">
              <IoPause />
            </div>
            <h3>Game Paused</h3>
            <p>Catch your breath! Click below to resume your run.</p>
            <button type="button" className="btn-arcade-play" onClick={togglePause}>
              <IoPlay /> Resume
            </button>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="snake-overlay-card gameover">
            {newRecord ? (
              <div className="record-banner">
                <IoSparkles /> New Personal Best!
              </div>
            ) : null}
            <h3>Mission Concluded</h3>
            <div className="gameover-stats">
              <div>
                <span>Final Score</span>
                <strong>{score}</strong>
              </div>
              <div>
                <span>High Score</span>
                <strong>{highScore}</strong>
              </div>
            </div>
            <button type="button" className="btn-arcade-play" onClick={startGame}>
              <IoRefresh /> Play Again
            </button>
          </div>
        )}
      </div>

      {/* Action Footer & Mobile D-Pad */}
      <div className="snake-bottom-controls">
        <div className="quick-actions">
          {gameState === 'playing' ? (
            <button type="button" className="action-btn" onClick={togglePause}>
              <IoPause /> Pause
            </button>
          ) : (
            <button type="button" className="action-btn restart" onClick={startGame}>
              <IoRefresh /> Restart
            </button>
          )}
        </div>

        {/* Touch / Virtual D-Pad for Mobile & Quick Taps */}
        <div className="virtual-dpad" aria-label="Touch Game Controls">
          <button
            type="button"
            className="dpad-btn up"
            onClick={() => changeDirection(0, -1)}
            aria-label="Up"
          >
            <IoChevronUp />
          </button>
          <div className="dpad-row">
            <button
              type="button"
              className="dpad-btn left"
              onClick={() => changeDirection(-1, 0)}
              aria-label="Left"
            >
              <IoChevronBack />
            </button>
            <div className="dpad-center" />
            <button
              type="button"
              className="dpad-btn right"
              onClick={() => changeDirection(1, 0)}
              aria-label="Right"
            >
              <IoChevronForward />
            </button>
          </div>
          <button
            type="button"
            className="dpad-btn down"
            onClick={() => changeDirection(0, 1)}
            aria-label="Down"
          >
            <IoChevronDown />
          </button>
        </div>
      </div>
    </div>
  );
}
