import { useState, useEffect, useCallback, useRef } from 'react';
import {
  IoRefresh,
  IoArrowUndoOutline,
  IoTrophyOutline,
  IoSparkles,
  IoChevronUp,
  IoChevronDown,
  IoChevronBack,
  IoChevronForward,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const GRID_MODES = {
  3: { label: '3x3 Blitz', size: 3 },
  4: { label: '4x4 Classic', size: 4 },
  5: { label: '5x5 Zen', size: 5 },
};

function getEmptyBoard(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function getRandomEmptyCell(board, size) {
  const empty = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === 0) empty.push({ r, c });
    }
  }
  if (empty.length === 0) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

function spawnRandomTile(board, size) {
  const cell = getRandomEmptyCell(board, size);
  if (!cell) return board;
  const newBoard = board.map((row) => [...row]);
  newBoard[cell.r][cell.c] = Math.random() < 0.9 ? 2 : 4;
  return newBoard;
}

export default function Game2048({ onScoreUpdate }) {
  const [gridSize, setGridSize] = useState(4);
  const [board, setBoard] = useState(() => {
    let b = getEmptyBoard(4);
    b = spawnRandomTile(b, 4);
    b = spawnRandomTile(b, 4);
    return b;
  });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return Number(localStorage.getItem('breakzone_2048_highscore') || 0);
  });
  const [history, setHistory] = useState([]);
  const [won, setWon] = useState(false);
  const [keepPlaying, setKeepPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const touchStartRef = useRef({ x: 0, y: 0 });

  // Reset board when grid size changes
  const resetGame = useCallback(
    (size = gridSize) => {
      soundFx.playBlip(520, 0.05);
      let b = getEmptyBoard(size);
      b = spawnRandomTile(b, size);
      b = spawnRandomTile(b, size);
      setBoard(b);
      setScore(0);
      setHistory([]);
      setWon(false);
      setKeepPlaying(false);
      setGameOver(false);
    },
    [gridSize]
  );

  const canMove = useCallback((currentBoard, size) => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (currentBoard[r][c] === 0) return true;
        if (c < size - 1 && currentBoard[r][c] === currentBoard[r][c + 1]) return true;
        if (r < size - 1 && currentBoard[r][c] === currentBoard[r + 1][c]) return true;
      }
    }
    return false;
  }, []);

  const slideRowLeft = (row, size) => {
    const filtered = row.filter((val) => val !== 0);
    const newRow = [];
    let addedScore = 0;
    let i = 0;

    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        const mergedVal = filtered[i] * 2;
        newRow.push(mergedVal);
        addedScore += mergedVal;
        i += 2;
      } else {
        newRow.push(filtered[i]);
        i += 1;
      }
    }

    while (newRow.length < size) {
      newRow.push(0);
    }

    return { row: newRow, addedScore };
  };

  const move = useCallback(
    (direction) => {
      if (gameOver) return;

      let rotated = board.map((row) => [...row]);
      let totalAddedScore = 0;
      let moved = false;

      if (direction === 'LEFT') {
        rotated = rotated.map((row) => {
          const { row: nextRow, addedScore } = slideRowLeft(row, gridSize);
          totalAddedScore += addedScore;
          if (nextRow.some((val, idx) => val !== row[idx])) moved = true;
          return nextRow;
        });
      } else if (direction === 'RIGHT') {
        rotated = rotated.map((row) => {
          const reversed = [...row].reverse();
          const { row: nextRow, addedScore } = slideRowLeft(reversed, gridSize);
          totalAddedScore += addedScore;
          const restored = nextRow.reverse();
          if (restored.some((val, idx) => val !== row[idx])) moved = true;
          return restored;
        });
      } else if (direction === 'UP') {
        for (let c = 0; c < gridSize; c++) {
          const col = [];
          for (let r = 0; r < gridSize; r++) col.push(rotated[r][c]);
          const { row: nextCol, addedScore } = slideRowLeft(col, gridSize);
          totalAddedScore += addedScore;
          for (let r = 0; r < gridSize; r++) {
            if (rotated[r][c] !== nextCol[r]) moved = true;
            rotated[r][c] = nextCol[r];
          }
        }
      } else if (direction === 'DOWN') {
        for (let c = 0; c < gridSize; c++) {
          const col = [];
          for (let r = 0; r < gridSize; r++) col.push(rotated[r][c]);
          const reversed = col.reverse();
          const { row: nextCol, addedScore } = slideRowLeft(reversed, gridSize);
          totalAddedScore += addedScore;
          const restored = nextCol.reverse();
          for (let r = 0; r < gridSize; r++) {
            if (rotated[r][c] !== restored[r]) moved = true;
            rotated[r][c] = restored[r];
          }
        }
      }

      if (moved) {
        soundFx.playCardFlip();
        // Save current board to history for Undo (keep last 5)
        setHistory((prev) => [{ board: board.map((r) => [...r]), score }, ...prev].slice(0, 5));

        const spawned = spawnRandomTile(rotated, gridSize);
        setBoard(spawned);

        if (totalAddedScore > 0) {
          soundFx.playEat();
          const newScore = score + totalAddedScore;
          setScore(newScore);
          if (newScore > highScore) {
            setHighScore(newScore);
            localStorage.setItem('breakzone_2048_highscore', String(newScore));
          }
          if (onScoreUpdate) onScoreUpdate(totalAddedScore);

          // Check Win Condition: 2048 reached
          if (!won && !keepPlaying) {
            const has2048 = spawned.some((row) => row.some((val) => val >= 2048));
            if (has2048) {
              soundFx.playSuccess();
              setWon(true);
            }
          }
        }

        // Check Game Over
        if (!canMove(spawned, gridSize)) {
          soundFx.playGameOver();
          setGameOver(true);
        }
      }
    },
    [board, canMove, gameOver, gridSize, highScore, keepPlaying, onScoreUpdate, score, won]
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    soundFx.playBlip(480, 0.04);
    const [previous, ...rest] = history;
    setBoard(previous.board);
    setScore(previous.score);
    setHistory(rest);
    setGameOver(false);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move('UP');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move('RIGHT');
      else if (e.key === 'z' && (e.metaKey || e.ctrlKey)) handleUndo();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [move]);

  // Touch swipe support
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

    if (Math.max(absX, absY) < 30) return;

    if (absX > absY) {
      move(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      move(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  return (
    <div className="game-2048-container">
      {/* Top Bar Stats & Grid Selector */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">SCORE</span>
          <span className="badge-value">{score}</span>
        </div>

        {/* Grid Size Switcher */}
        <div className="grid-size-selector">
          {Object.entries(GRID_MODES).map(([sz, cfg]) => (
            <button
              key={sz}
              type="button"
              className={`grid-size-btn ${gridSize === Number(sz) ? 'active' : ''}`}
              onClick={() => {
                setGridSize(Number(sz));
                resetGame(Number(sz));
              }}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        <div className="arcade-score-badge highscore">
          <span className="badge-label">
            <IoTrophyOutline /> BEST
          </span>
          <span className="badge-value">{highScore}</span>
        </div>
      </div>

      {/* Undo & Reset actions bar */}
      <div className="game-actions-bar">
        <button
          type="button"
          className="btn-arcade-action"
          onClick={handleUndo}
          disabled={history.length === 0}
          title="Undo last move"
        >
          <IoArrowUndoOutline /> Undo ({history.length})
        </button>

        <button
          type="button"
          className="btn-arcade-action"
          onClick={() => resetGame(gridSize)}
          title="Restart puzzle"
        >
          <IoRefresh /> New Game
        </button>
      </div>

      {/* The 2048 Grid Board */}
      <div
        className={`game-2048-board size-${gridSize}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {board.map((row, r) =>
          row.map((val, c) => (
            <div
              key={`${r}-${c}`}
              className={`tile-2048 val-${val} ${val > 0 ? 'pop' : ''}`}
            >
              {val > 0 ? val : ''}
            </div>
          ))
        )}

        {/* Win Overlay */}
        {won && !keepPlaying && (
          <div className="canvas-overlay victory-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">🎉</span>
              <h3>You Reached 2048!</h3>
              <p>Outstanding tactical fusion! Keep going to reach 4096 or restart.</p>
              <div className="overlay-btn-group">
                <button
                  type="button"
                  className="btn-arcade-play"
                  onClick={() => setKeepPlaying(true)}
                >
                  <IoSparkles /> Keep Playing
                </button>
                <button
                  type="button"
                  className="btn-arcade-action"
                  onClick={() => resetGame(gridSize)}
                >
                  <IoRefresh /> New Game
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameOver && (
          <div className="canvas-overlay gameover-overlay">
            <div className="overlay-card">
              <span className="overlay-emoji">🧩</span>
              <h3>No Moves Remaining</h3>
              <p>Final Score: {score}</p>
              <button
                type="button"
                className="btn-arcade-play"
                onClick={() => resetGame(gridSize)}
              >
                <IoRefresh /> Try Again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Directional Pad */}
      <div className="mobile-dpad">
        <button type="button" className="dpad-btn up" onClick={() => move('UP')}>
          <IoChevronUp />
        </button>
        <div className="dpad-row">
          <button type="button" className="dpad-btn left" onClick={() => move('LEFT')}>
            <IoChevronBack />
          </button>
          <button type="button" className="dpad-btn right" onClick={() => move('RIGHT')}>
            <IoChevronForward />
          </button>
        </div>
        <button type="button" className="dpad-btn down" onClick={() => move('DOWN')}>
          <IoChevronDown />
        </button>
      </div>
    </div>
  );
}
