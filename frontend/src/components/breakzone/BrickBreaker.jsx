import { useState, useRef, useEffect, useCallback } from 'react';
import {
  IoPlay,
  IoPause,
  IoRefresh,
  IoTrophyOutline,
  IoHeart,
  IoSparkles,
  IoFlashOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const CANVAS_WIDTH = 440;
const CANVAS_HEIGHT = 400;
const PADDLE_HEIGHT = 12;
const BASE_PADDLE_WIDTH = 80;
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
  const [level, setLevel] = useState(1);
  const [highScore, setHighScore] = useState(() => {
    return Number(localStorage.getItem('breakzone_brick_highscore') || 0);
  });
  const [activePowerUp, setActivePowerUp] = useState(null);

  // Dynamic game state in refs for 60fps performance
  const paddleWidthRef = useRef(BASE_PADDLE_WIDTH);
  const paddleXRef = useRef((CANVAS_WIDTH - BASE_PADDLE_WIDTH) / 2);
  const ballsRef = useRef([
    { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 35, dx: 3.5, dy: -3.5, isFireball: false },
  ]);
  const bricksRef = useRef([]);
  const powerCapsulesRef = useRef([]); // [{ x, y, vy, type, color, icon }]
  const particlesRef = useRef([]); // [{ x, y, vx, vy, color, life, size }]
  const animFrameRef = useRef(null);
  const rightPressedRef = useRef(false);
  const leftPressedRef = useRef(false);

  // Initialize Bricks
  const initBricks = useCallback((lvl = 1) => {
    const bricks = [];
    const rows = lvl === 1 ? BRICK_ROWS : BRICK_ROWS + 1;
    for (let r = 0; r < rows; r++) {
      bricks[r] = [];
      const labelItem = STRESS_LABELS[r % STRESS_LABELS.length];
      for (let c = 0; c < BRICK_COLS; c++) {
        bricks[r][c] = {
          x: c * (BRICK_WIDTH + BRICK_PADDING) + BRICK_OFFSET_LEFT,
          y: r * (BRICK_HEIGHT + BRICK_PADDING) + BRICK_OFFSET_TOP,
          status: lvl > 1 && r === 0 ? 2 : 1, // 2-hit for top row on lvl 2+
          maxStatus: lvl > 1 && r === 0 ? 2 : 1,
          label: labelItem.text,
          color: labelItem.color,
        };
      }
    }
    bricksRef.current = bricks;
  }, []);

  const spawnParticles = (x, y, color, count = 10) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1.5;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        color,
        life: 1,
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

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    grad.addColorStop(0, '#131124');
    grad.addColorStop(1, '#0c0a18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle guideline
    ctx.strokeStyle = 'rgba(156, 147, 254, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT - 22);
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 22);
    ctx.stroke();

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
      p.vy += 0.08; // gentle gravity
      p.life -= p.decay;
      if (p.life <= 0) {
        particlesRef.current.splice(idx, 1);
      }
    });

    // Draw Falling Power-up Capsules
    powerCapsulesRef.current.forEach((cap) => {
      ctx.save();
      ctx.shadowColor = cap.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = cap.color;
      ctx.beginPath();
      ctx.roundRect(cap.x - 14, cap.y - 8, 28, 16, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cap.icon, cap.x, cap.y);
      ctx.restore();
    });

    // Draw Bricks
    const bricks = bricksRef.current;
    bricks.forEach((row) => {
      row.forEach((b) => {
        if (b.status > 0) {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = b.status > 1 ? 14 : 8;

          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, BRICK_WIDTH, BRICK_HEIGHT, 5);
          ctx.fill();

          // If reinforced brick (2-hit), draw mini shield line
          if (b.status > 1) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(b.x + 2, b.y + 2, BRICK_WIDTH - 4, BRICK_HEIGHT - 4);
          }

          // Brick text label
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label, b.x + BRICK_WIDTH / 2, b.y + BRICK_HEIGHT / 2);
          ctx.restore();
        }
      });
    });

    // Draw Paddle
    ctx.save();
    ctx.shadowColor = '#00e5b0';
    ctx.shadowBlur = 12;
    const pGrad = ctx.createLinearGradient(
      paddleXRef.current,
      0,
      paddleXRef.current + paddleWidthRef.current,
      0
    );
    pGrad.addColorStop(0, '#00e5b0');
    pGrad.addColorStop(1, '#9c93fe');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(
      paddleXRef.current,
      CANVAS_HEIGHT - PADDLE_HEIGHT - 10,
      paddleWidthRef.current,
      PADDLE_HEIGHT,
      6
    );
    ctx.fill();
    ctx.restore();

    // Draw Balls
    ballsRef.current.forEach((ball) => {
      ctx.save();
      ctx.shadowColor = ball.isFireball ? '#ff4d6d' : '#ffd166';
      ctx.shadowBlur = ball.isFireball ? 20 : 12;
      ctx.fillStyle = ball.isFireball ? '#ff4d6d' : '#ffd166';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.x - 2, ball.y - 2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }, []);

  // Main game tick
  const updateGame = useCallback(() => {
    // 1. Move Paddle with keyboard if keys held
    if (rightPressedRef.current && paddleXRef.current < CANVAS_WIDTH - paddleWidthRef.current) {
      paddleXRef.current += 6;
    } else if (leftPressedRef.current && paddleXRef.current > 0) {
      paddleXRef.current -= 6;
    }

    // 2. Move & Update Falling Power Capsules
    powerCapsulesRef.current.forEach((cap, cIdx) => {
      cap.y += cap.vy;
      // Check collision with paddle
      const paddleTop = CANVAS_HEIGHT - PADDLE_HEIGHT - 10;
      if (
        cap.y >= paddleTop &&
        cap.y <= paddleTop + PADDLE_HEIGHT &&
        cap.x >= paddleXRef.current &&
        cap.x <= paddleXRef.current + paddleWidthRef.current
      ) {
        soundFx.playSuccess();
        spawnParticles(cap.x, cap.y, cap.color, 14);

        if (cap.type === 'wide') {
          paddleWidthRef.current = BASE_PADDLE_WIDTH + 45;
          setActivePowerUp('Wide Paddle Active');
          setTimeout(() => {
            paddleWidthRef.current = BASE_PADDLE_WIDTH;
            setActivePowerUp(null);
          }, 12000);
        } else if (cap.type === 'multi') {
          setActivePowerUp('Multi-Ball Active');
          ballsRef.current.push(
            { x: cap.x, y: paddleTop - 10, dx: 3.2, dy: -3.5, isFireball: false },
            { x: cap.x, y: paddleTop - 10, dx: -3.2, dy: -3.5, isFireball: false }
          );
        } else if (cap.type === 'fireball') {
          setActivePowerUp('Fireball Cannon Active');
          ballsRef.current.forEach((b) => (b.isFireball = true));
          setTimeout(() => {
            ballsRef.current.forEach((b) => (b.isFireball = false));
            setActivePowerUp(null);
          }, 10000);
        } else if (cap.type === 'life') {
          setLives((l) => Math.min(5, l + 1));
          setActivePowerUp('+1 Life Restored');
          setTimeout(() => setActivePowerUp(null), 3000);
        }

        powerCapsulesRef.current.splice(cIdx, 1);
      } else if (cap.y > CANVAS_HEIGHT) {
        powerCapsulesRef.current.splice(cIdx, 1);
      }
    });

    // 3. Move Balls and handle collisions
    const paddleTop = CANVAS_HEIGHT - PADDLE_HEIGHT - 10;
    const bricks = bricksRef.current;
    let anyBrickRemaining = false;

    for (let i = ballsRef.current.length - 1; i >= 0; i--) {
      const ball = ballsRef.current[i];

      // Wall bounce left/right
      if (ball.x + ball.dx > CANVAS_WIDTH - BALL_RADIUS || ball.x + ball.dx < BALL_RADIUS) {
        ball.dx = -ball.dx;
        soundFx.playBlip(420, 0.04);
      }

      // Wall bounce top
      if (ball.y + ball.dy < BALL_RADIUS) {
        ball.dy = -ball.dy;
        soundFx.playBlip(460, 0.04);
      }

      // Paddle collision
      if (
        ball.y + ball.dy >= paddleTop - BALL_RADIUS &&
        ball.y <= paddleTop + PADDLE_HEIGHT &&
        ball.x >= paddleXRef.current - 4 &&
        ball.x <= paddleXRef.current + paddleWidthRef.current + 4
      ) {
        soundFx.playBlip(620, 0.06);
        const hitOffset = (ball.x - (paddleXRef.current + paddleWidthRef.current / 2)) / (paddleWidthRef.current / 2);
        ball.dx = hitOffset * 4.5;
        ball.dy = -Math.abs(ball.dy);
      }

      // Brick collisions
      bricks.forEach((row) => {
        row.forEach((b) => {
          if (b.status > 0) {
            anyBrickRemaining = true;
            if (
              ball.x > b.x &&
              ball.x < b.x + BRICK_WIDTH &&
              ball.y > b.y &&
              ball.y < b.y + BRICK_HEIGHT
            ) {
              if (!ball.isFireball) {
                ball.dy = -ball.dy;
              }
              b.status -= 1;
              soundFx.playEat();
              spawnParticles(ball.x, ball.y, b.color, 12);

              setScore((s) => {
                const next = s + 20;
                if (next > highScore) {
                  setHighScore(next);
                  localStorage.setItem('breakzone_brick_highscore', String(next));
                }
                return next;
              });
              if (onScoreUpdate) onScoreUpdate(20);

              // 25% chance of dropping power capsule
              if (Math.random() < 0.28 && powerCapsulesRef.current.length < 3) {
                const types = [
                  { type: 'wide', color: '#00e5b0', icon: '🛹' },
                  { type: 'multi', color: '#9c93fe', icon: '🔮' },
                  { type: 'fireball', color: '#ff4d6d', icon: '⚡' },
                  { type: 'life', color: '#ffd166', icon: '❤️' },
                ];
                const chosen = types[Math.floor(Math.random() * types.length)];
                powerCapsulesRef.current.push({
                  x: b.x + BRICK_WIDTH / 2,
                  y: b.y + BRICK_HEIGHT / 2,
                  vy: 2.2,
                  ...chosen,
                });
              }
            }
          }
        });
      });

      // Bottom fall
      if (ball.y + ball.dy > CANVAS_HEIGHT - BALL_RADIUS) {
        ballsRef.current.splice(i, 1);
      } else {
        ball.x += ball.dx;
        ball.y += ball.dy;
      }
    }

    // Check if all balls lost
    if (ballsRef.current.length === 0) {
      soundFx.playGameOver();
      if (lives > 1) {
        setLives((l) => l - 1);
        ballsRef.current = [
          {
            x: paddleXRef.current + paddleWidthRef.current / 2,
            y: paddleTop - 15,
            dx: 3.5,
            dy: -3.5,
            isFireball: false,
          },
        ];
      } else {
        setGameState('gameover');
        return;
      }
    }

    // Victory: Level Complete!
    if (!anyBrickRemaining) {
      soundFx.playSuccess();
      if (level < 2) {
        setLevel(2);
        initBricks(2);
        ballsRef.current = [
          { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 35, dx: 3.8, dy: -3.8, isFireball: false },
        ];
        setActivePowerUp('Level 2: Exam Overdrive!');
        setTimeout(() => setActivePowerUp(null), 3000);
      } else {
        setGameState('victory');
        return;
      }
    }

    draw();
    animFrameRef.current = requestAnimationFrame(updateGame);
  }, [draw, highScore, initBricks, level, lives, onScoreUpdate]);

  // Game Loop Trigger
  useEffect(() => {
    if (gameState === 'playing') {
      animFrameRef.current = requestAnimationFrame(updateGame);
    }
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, updateGame]);

  // Keyboard and Mouse listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        rightPressedRef.current = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        leftPressedRef.current = true;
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
  }, []);

  // Mouse / Pointer movement tracking for fluid paddle control
  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || gameState !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    if (!clientX) return;

    const relativeX = clientX - rect.left;
    const scale = CANVAS_WIDTH / rect.width;
    const canvasX = relativeX * scale;

    const newPaddleX = canvasX - paddleWidthRef.current / 2;
    paddleXRef.current = Math.max(0, Math.min(CANVAS_WIDTH - paddleWidthRef.current, newPaddleX));
  };

  const startGame = () => {
    soundFx.playBlip(540, 0.05);
    initBricks(1);
    setLevel(1);
    paddleWidthRef.current = BASE_PADDLE_WIDTH;
    paddleXRef.current = (CANVAS_WIDTH - BASE_PADDLE_WIDTH) / 2;
    ballsRef.current = [
      { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 35, dx: 3.5, dy: -3.5, isFireball: false },
    ];
    powerCapsulesRef.current = [];
    particlesRef.current = [];
    setScore(0);
    setLives(3);
    setActivePowerUp(null);
    setGameState('playing');
  };

  return (
    <div className="brick-breaker-container">
      {/* Top Bar Stats */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">SCORE</span>
          <span className="badge-value">{score}</span>
        </div>

        {/* Lives Indicator */}
        <div className="brick-lives-indicator">
          <span className="badge-label">LIVES:</span>
          {Array.from({ length: 5 }).map((_, i) => (
            <IoHeart
              key={i}
              className={`life-heart ${i < lives ? 'active' : 'lost'}`}
            />
          ))}
        </div>

        {activePowerUp && (
          <div className="active-powerup-chip">
            <IoFlashOutline />
            <span>{activePowerUp}</span>
          </div>
        )}

        <div className="arcade-score-badge highscore">
          <span className="badge-label">
            <IoTrophyOutline /> BEST
          </span>
          <span className="badge-value">{highScore}</span>
        </div>
      </div>

      {/* Canvas Viewport with Mouse & Touch Tracking */}
      <div
        className="brick-canvas-wrapper"
        onMouseMove={handleMouseMove}
        onTouchMove={handleMouseMove}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="brick-canvas"
        />

        {/* Overlays */}
        {gameState === 'idle' && (
          <div className="canvas-overlay idle-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">🧱</span>
              <h3>Stress Buster (Breakout)</h3>
              <p>Move mouse / arrows / drag paddle. Smashes stress bricks &amp; catch falling power-ups!</p>
              <button type="button" className="btn-arcade-play" onClick={startGame}>
                <IoPlay /> Smash Stress
              </button>
            </div>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="canvas-overlay gameover-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">🧘</span>
              <h3>Stress Expelled!</h3>
              <p className="final-score-text">Final Score: {score}</p>
              <button type="button" className="btn-arcade-play" onClick={startGame}>
                <IoRefresh /> Play Again
              </button>
            </div>
          </div>
        )}

        {gameState === 'victory' && (
          <div className="canvas-overlay victory-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">✨</span>
              <h3>Zen Transcendence!</h3>
              <p>All mental clutter &amp; anxiety bricks pulverized.</p>
              <button type="button" className="btn-arcade-play" onClick={startGame}>
                <IoRefresh /> Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Touch helper buttons */}
      <div className="brick-touch-controls">
        <button
          type="button"
          className="brick-touch-btn"
          onMouseDown={() => (leftPressedRef.current = true)}
          onMouseUp={() => (leftPressedRef.current = false)}
          onTouchStart={() => (leftPressedRef.current = true)}
          onTouchEnd={() => (leftPressedRef.current = false)}
        >
          &larr; Left
        </button>
        <button
          type="button"
          className="brick-touch-btn"
          onMouseDown={() => (rightPressedRef.current = true)}
          onMouseUp={() => (rightPressedRef.current = false)}
          onTouchStart={() => (rightPressedRef.current = true)}
          onTouchEnd={() => (rightPressedRef.current = false)}
        >
          Right &rarr;
        </button>
      </div>
    </div>
  );
}
