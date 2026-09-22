import { useState, useRef, useEffect, useCallback } from 'react';
import {
  IoPlay,
  IoPause,
  IoRefresh,
  IoTrophyOutline,
  IoHeart,
  IoSparkles,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const CANVAS_WIDTH = 440;
const CANVAS_HEIGHT = 400;
const PADDLE_HEIGHT = 12;
const PADDLE_WIDTH = 80;
const BALL_RADIUS = 7;

const BRICK_ROWS = 4;
const BRICK_COLS = 5;
const BRICK_WIDTH = 76;
const BRICK_HEIGHT = 22;
const BRICK_PADDING = 8;
const BRICK_OFFSET_TOP = 40;
const BRICK_OFFSET_LEFT = 14;

const STRESS_LABELS = [
  { text: 'Burnout', color: '#ff4d6d' },
  { text: 'Distraction', color: '#f59e0b' },
  { text: 'Exam Anxiety', color: '#9c93fe' },
  { text: 'Brain Fog', color: '#00e5b0' },
];

export default function BrickBreaker({ onScoreUpdate }) {
  const canvasRef = useRef(null);
  const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'gameover' | 'victory'
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [highScore, setHighScore] = useState(() => {
    return Number(localStorage.getItem('breakzone_brick_highscore') || 0);
  });

  // Game internal variables in refs to prevent render lag
  const paddleXRef = useRef((CANVAS_WIDTH - PADDLE_WIDTH) / 2);
  const ballRef = useRef({
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT - 35,
    dx: 3.5,
    dy: -3.5,
  });
  const bricksRef = useRef([]);
  const animFrameRef = useRef(null);
  const rightPressedRef = useRef(false);
  const leftPressedRef = useRef(false);

  // Initialize stress bricks
  const initBricks = useCallback(() => {
    const bricks = [];
    for (let r = 0; r < BRICK_ROWS; r++) {
      bricks[r] = [];
      for (let c = 0; c < BRICK_COLS; c++) {
        bricks[r][c] = {
          x: c * (BRICK_WIDTH + BRICK_PADDING) + BRICK_OFFSET_LEFT,
          y: r * (BRICK_HEIGHT + BRICK_PADDING) + BRICK_OFFSET_TOP,
          status: 1,
          label: STRESS_LABELS[r].text,
          color: STRESS_LABELS[r].color,
        };
      }
    }
    bricksRef.current = bricks;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    grad.addColorStop(0, '#131124');
    grad.addColorStop(1, '#0c0a18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle background mesh line
    ctx.strokeStyle = 'rgba(156, 147, 254, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT - 22);
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 22);
    ctx.stroke();

    // Draw Bricks
    const bricks = bricksRef.current;
    bricks.forEach((row) => {
      row.forEach((b) => {
        if (b.status === 1) {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, BRICK_WIDTH, BRICK_HEIGHT, 5);
          ctx.fill();

          // Brick text label
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label, b.x + BRICK_WIDTH / 2, b.y + BRICK_HEIGHT / 2);
          ctx.restore();
        }
      });
    });

    // Draw Paddle
    ctx.save();
    ctx.shadowColor = '#9c93fe';
    ctx.shadowBlur = 12;
    const paddleGrad = ctx.createLinearGradient(
      paddleXRef.current,
      0,
      paddleXRef.current + PADDLE_WIDTH,
      0
    );
    paddleGrad.addColorStop(0, '#574db3');
    paddleGrad.addColorStop(0.5, '#9c93fe');
    paddleGrad.addColorStop(1, '#00e5b0');
    ctx.fillStyle = paddleGrad;
    ctx.beginPath();
    ctx.roundRect(
      paddleXRef.current,
      CANVAS_HEIGHT - PADDLE_HEIGHT - 6,
      PADDLE_WIDTH,
      PADDLE_HEIGHT,
      6
    );
    ctx.fill();
    ctx.restore();

    // Draw Ball
    const ball = ballRef.current;
    ctx.save();
    ctx.shadowColor = '#00e5b0';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#00e5b0';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Ball highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, []);

  const update = useCallback(() => {
    if (gameState !== 'playing') return;

    const ball = ballRef.current;
    const paddleX = paddleXRef.current;
    const bricks = bricksRef.current;

    // Move paddle with arrow keys
    if (rightPressedRef.current && paddleX < CANVAS_WIDTH - PADDLE_WIDTH) {
      paddleXRef.current = Math.min(CANVAS_WIDTH - PADDLE_WIDTH, paddleX + 6);
    } else if (leftPressedRef.current && paddleX > 0) {
      paddleXRef.current = Math.max(0, paddleX - 6);
    }

    // Ball wall collisions
    if (ball.x + ball.dx > CANVAS_WIDTH - BALL_RADIUS || ball.x + ball.dx < BALL_RADIUS) {
      ball.dx = -ball.dx;
      soundFx.playBlip(420, 0.03);
    }
    if (ball.y + ball.dy < BALL_RADIUS) {
      ball.dy = -ball.dy;
      soundFx.playBlip(420, 0.03);
    } else if (ball.y + ball.dy > CANVAS_HEIGHT - BALL_RADIUS - PADDLE_HEIGHT - 6) {
      // Paddle hit
      if (ball.x > paddleX && ball.x < paddleX + PADDLE_WIDTH) {
        soundFx.playBlip(620, 0.05);
        // Angle calculation based on where ball hits paddle
        const hitOffset = (ball.x - (paddleX + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2);
        ball.dx = hitOffset * 5.2;
        ball.dy = -Math.abs(ball.dy);
      } else if (ball.y + ball.dy > CANVAS_HEIGHT - BALL_RADIUS) {
        // Missed paddle!
        soundFx.playGameOver();
        setLives((prev) => {
          const nextLives = prev - 1;
          if (nextLives <= 0) {
            setGameState('gameover');
          } else {
            // Reset ball position
            ball.x = CANVAS_WIDTH / 2;
            ball.y = CANVAS_HEIGHT - 35;
            ball.dx = 3.5 * (Math.random() > 0.5 ? 1 : -1);
            ball.dy = -3.5;
            paddleXRef.current = (CANVAS_WIDTH - PADDLE_WIDTH) / 2;
          }
          return nextLives;
        });
        return;
      }
    }

    // Brick collisions
    let allCleared = true;
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        const b = bricks[r][c];
        if (b.status === 1) {
          allCleared = false;
          if (
            ball.x > b.x &&
            ball.x < b.x + BRICK_WIDTH &&
            ball.y > b.y &&
            ball.y < b.y + BRICK_HEIGHT
          ) {
            ball.dy = -ball.dy;
            b.status = 0;
            soundFx.playEat();

            setScore((prev) => {
              const nextScore = prev + 25;
              if (nextScore > highScore) {
                setHighScore(nextScore);
                localStorage.setItem('breakzone_brick_highscore', String(nextScore));
              }
              if (onScoreUpdate) onScoreUpdate(nextScore);
              return nextScore;
            });
          }
        }
      }
    }

    if (allCleared) {
      soundFx.playSuccess();
      setGameState('victory');
      return;
    }

    ball.x += ball.dx;
    ball.y += ball.dy;

    draw();
    animFrameRef.current = requestAnimationFrame(update);
  }, [gameState, highScore, onScoreUpdate, draw]);

  const startGame = () => {
    soundFx.playBlip(600, 0.08);
    initBricks();
    setScore(0);
    setLives(3);
    paddleXRef.current = (CANVAS_WIDTH - PADDLE_WIDTH) / 2;
    ballRef.current = {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT - 35,
      dx: 3.5 * (Math.random() > 0.5 ? 1 : -1),
      dy: -3.5,
    };
    setGameState('playing');
  };

  const togglePause = () => {
    if (gameState === 'playing') {
      soundFx.playBlip(400, 0.05);
      setGameState('paused');
    } else if (gameState === 'paused') {
      soundFx.playBlip(600, 0.05);
      setGameState('playing');
    }
  };

  // Keyboard navigation & mouse/touch controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        rightPressedRef.current = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        leftPressedRef.current = true;
      } else if (e.key === ' ' || e.code === 'Space') {
        if (gameState === 'idle' || gameState === 'gameover' || gameState === 'victory') {
          startGame();
        } else {
          togglePause();
        }
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        rightPressedRef.current = false;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        leftPressedRef.current = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState]);

  // Mouse / Touch paddle dragging
  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const relativeX = clientX - rect.left;
    const scale = CANVAS_WIDTH / rect.width;
    const targetX = relativeX * scale - PADDLE_WIDTH / 2;
    paddleXRef.current = Math.max(0, Math.min(CANVAS_WIDTH - PADDLE_WIDTH, targetX));
  };

  useEffect(() => {
    if (gameState === 'playing') {
      animFrameRef.current = requestAnimationFrame(update);
    }
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, update]);

  useEffect(() => {
    initBricks();
    draw();
  }, [initBricks, draw]);

  return (
    <div className="brick-breaker-container">
      {/* Top Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">Score</span>
          <span className="badge-value highlight">{score}</span>
        </div>

        <div className="brick-lives-row">
          {Array.from({ length: 3 }).map((_, i) => (
            <IoHeart
              key={i}
              className={`heart-icon ${i < lives ? 'active' : 'lost'}`}
            />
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
      <div
        className="brick-viewport-wrapper"
        onMouseMove={handleMouseMove}
        onTouchMove={handleMouseMove}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="brick-canvas"
          role="img"
          aria-label="Stress Buster Brick Breaker Stage"
        />

        {gameState === 'idle' && (
          <div className="snake-overlay-card">
            <div className="overlay-icon-ring">
              <IoSparkles />
            </div>
            <h3>Stress Buster</h3>
            <p>Bounce the orb to pulverize Burnout, Distraction, and Brain Fog.</p>
            <div className="key-hints">
              <span>Mouse / Drag or Arrows to Move Paddle</span>
              <span>Space to Pause</span>
            </div>
            <button type="button" className="btn-arcade-play" onClick={startGame}>
              <IoPlay /> Smash Stress
            </button>
          </div>
        )}

        {gameState === 'paused' && (
          <div className="snake-overlay-card">
            <h3>Paused</h3>
            <p>Ready to continue shattering study stress?</p>
            <button type="button" className="btn-arcade-play" onClick={togglePause}>
              <IoPlay /> Resume
            </button>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="snake-overlay-card gameover">
            <h3>Out of Energy</h3>
            <div className="gameover-stats">
              <div>
                <span>Stress Shattered</span>
                <strong>{score} pts</strong>
              </div>
            </div>
            <button type="button" className="btn-arcade-play" onClick={startGame}>
              <IoRefresh /> Try Again
            </button>
          </div>
        )}

        {gameState === 'victory' && (
          <div className="snake-overlay-card victory">
            <div className="record-banner">
              <IoSparkles /> All Stress Dissolved!
            </div>
            <h3>Pure Focus Achieved!</h3>
            <p>You destroyed all cognitive obstacles. Great mental momentum!</p>
            <button type="button" className="btn-arcade-play" onClick={startGame}>
              <IoRefresh /> Play Again
            </button>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="snake-bottom-controls">
        <button
          type="button"
          className="action-btn restart"
          onClick={gameState === 'playing' ? togglePause : startGame}
        >
          {gameState === 'playing' ? <IoPause /> : <IoRefresh />}
          {gameState === 'playing' ? 'Pause' : 'Start / Reset'}
        </button>
      </div>
    </div>
  );
}
