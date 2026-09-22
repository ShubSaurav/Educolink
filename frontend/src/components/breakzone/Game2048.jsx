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

const SIZE = 4;

function getEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function getRandomEmptyCell(board) {
  const empty = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) empty.push({ r, c });
    }
  }
  if (empty.length === 0) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

function spawnRandomTile(board) {
  const cell = getRandomEmptyCell(board);
  if (!cell) return board;
  const newBoard = board.map((row) => [...row]);
  newBoard[cell.r][cell.c] = Math.random() < 0.9 ? 2 : 4;
  return newBoard;
}

export default function Game2048({ onScoreUpdate }) {
  const [board, setBoard] = useState(() => {
    let b = getEmptyBoard();
    b = spawnRandomTile(b);
    b = spawnRandomTile(b);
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

  // Check if any moves are available
  const canMove = useCallback((currentBoard) => {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (currentBoard[r][c] === 0) return true;
        if (c < SIZE - 1 && currentBoard[r][c] === currentBoard[r][c + 1]) return true;
        if (r < SIZE - 1 && currentBoard[r][c] === currentBoard[r + 1][c]) return true;
      }
    }
    return false;
  }, []);

  // Slide & combine a single row left
  const slideRowLeft = (row) => {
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

    while (newRow.length < SIZE) {
      newRow.push(0);
    }

    return { row: newRow, addedScore };
  };

  // Move in 4 directions
  const move = useCallback(
    (direction) => {
      if (gameOver) return;

      let hasMoved = false;
      let scoreGain = 0;
      let newBoard = getEmptyBoard();

      if (direction === 'left') {
        for (let r = 0; r < SIZE; r++) {
          const { row, addedScore } = slideRowLeft(board[r]);
          newBoard[r] = row;
          scoreGain += addedScore;
          if (row.some((val, idx) => val !== board[r][idx])) hasMoved = true;
        }
      } else if (direction === 'right') {
        for (let r = 0; r < SIZE; r++) {
          const reversed = [...board[r]].reverse();
          const { row, addedScore } = slideRowLeft(reversed);
          newBoard[r] = row.reverse();
          scoreGain += addedScore;
          if (newBoard[r].some((val, idx) => val !== board[r][idx])) hasMoved = true;
        }
      } else if (direction === 'up') {
        for (let c = 0; c < SIZE; c++) {
          const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
          const { row, addedScore } = slideRowLeft(col);
          scoreGain += addedScore;
          for (let r = 0; r < SIZE; r++) {
            newBoard[r][c] = row[r];
            if (newBoard[r][c] !== board[r][c]) hasMoved = true;
          }
        }
      } else if (direction === 'down') {
        for (let c = 0; c < SIZE; c++) {
          const col = [board[3][c], board[2][c], board[1][c], board[0][c]];
          const { row, addedScore } = slideRowLeft(col);
          const rev = row.reverse();
          scoreGain += addedScore;
          for (let r = 0; r < SIZE; r++) {
            newBoard[r][c] = rev[r];
            if (newBoard[r][c] !== board[r][c]) hasMoved = true;
          }
        }
      }

      if (hasMoved) {
        soundFx.playCardFlip();
        // Save undo snapshot
        setHistory((prev) => [...prev.slice(-4), { board, score }]);

        const boardWithSpawn = spawnRandomTile(newBoard);
        const nextScore = score + scoreGain;
        setBoard(boardWithSpawn);
        setScore(nextScore);

        if (nextScore > highScore) {
          setHighScore(nextScore);
          localStorage.setItem('breakzone_2048_highscore', String(nextScore));
        }
        if (onScoreUpdate) onScoreUpdate(nextScore);

        // Check for 2048 win condition
        if (!won && !keepPlaying) {
          const has2048 = boardWithSpawn.some((row) => row.some((val) => val >= 2048));
          if (has2048) {
            soundFx.playSuccess();
            setWon(true);
          }
        }

        // Check for game over
        if (!canMove(boardWithSpawn)) {
          soundFx.playGameOver();
          setGameOver(true);
        }
      }
    },
    [board, gameOver, score, highScore, onScoreUpdate, won, keepPlaying, canMove]
  );

  const undoMove = () => {
    if (history.length === 0) return;
    soundFx.playBlip(440, 0.05);
    const last = history[history.length - 1];
    setBoard(last.board);
    setScore(last.score);
    setHistory((prev) => prev.slice(0, -1));
    setGameOver(false);
  };

  const restartGame = () => {
    soundFx.playBlip(600, 0.08);
    let b = getEmptyBoard();
    b = spawnRandomTile(b);
    b = spawnRandomTile(b);
    setBoard(b);
    setScore(0);
    setHistory([]);
    setWon(false);
    setKeepPlaying(false);
    setGameOver(false);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          move('up');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          move('down');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          move('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          move('right');
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [move]);

  // Touch Swipe handlers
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

    if (Math.max(absX, absY) > 30) {
      if (absX > absY) {
        move(dx > 0 ? 'right' : 'left');
      } else {
        move(dy > 0 ? 'down' : 'up');
      }
    }
  };

  return (
    <div
      className="game-2048-container"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar */}
      <div className="arcade-top-bar">
        <div className="arcade-score-badge">
          <span className="badge-label">Score</span>
          <span className="badge-value highlight">{score}</span>
        </div>

        <div className="game-2048-actions">
          <button
            type="button"
            className="action-btn-sm"
            onClick={undoMove}
            disabled={history.length === 0}
            title="Undo Move"
          >
            <IoArrowUndoOutline /> Undo
          </button>
          <button
            type="button"
            className="action-btn-sm"
            onClick={restartGame}
            title="New Game"
          >
            <IoRefresh /> Reset
          </button>
        </div>

        <div className="arcade-score-badge">
          <span className="badge-label">
            <IoTrophyOutline /> Best
          </span>
          <span className="badge-value">{highScore}</span>
        </div>
      </div>

      {/* 2048 Grid Board */}
      <div className="grid-2048-wrapper">
        <div className="grid-2048">
          {board.map((row, r) =>
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                className={`tile-2048 tile-${val} ${val > 0 ? 'pop' : 'empty'}`}
              >
                {val > 0 ? val : ''}
              </div>
            ))
          )}
        </div>

        {/* Win Modal */}
        {won && !keepPlaying && (
          <div className="overlay-2048">
            <div className="overlay-icon-ring">
              <IoSparkles />
            </div>
            <h3>2048 Reached!</h3>
            <p>Incredible focus and logic pattern merging!</p>
            <div className="overlay-buttons">
              <button
                type="button"
                className="btn-arcade-play"
                onClick={() => setKeepPlaying(true)}
              >
                Keep Playing
              </button>
              <button
                type="button"
                className="btn-arcade-secondary"
                onClick={restartGame}
              >
                New Game
              </button>
            </div>
          </div>
        )}

        {/* Game Over Modal */}
        {gameOver && (
          <div className="overlay-2048 gameover">
            <h3>No Moves Left</h3>
            <p>Well played! Merge matching numbers to reach higher tiers.</p>
            <button
              type="button"
              className="btn-arcade-play"
              onClick={restartGame}
            >
              <IoRefresh /> Try Again
            </button>
          </div>
        )}
      </div>

      {/* Tactile D-Pad for Touch/Mouse */}
      <div className="virtual-dpad mt-3" aria-label="Touch Game Controls">
        <button
          type="button"
          className="dpad-btn up"
          onClick={() => move('up')}
          aria-label="Up"
        >
          <IoChevronUp />
        </button>
        <div className="dpad-row">
          <button
            type="button"
            className="dpad-btn left"
            onClick={() => move('left')}
            aria-label="Left"
          >
            <IoChevronBack />
          </button>
          <div className="dpad-center" />
          <button
            type="button"
            className="dpad-btn right"
            onClick={() => move('right')}
            aria-label="Right"
          >
            <IoChevronForward />
          </button>
        </div>
        <button
          type="button"
          className="dpad-btn down"
          onClick={() => move('down')}
          aria-label="Down"
        >
          <IoChevronDown />
        </button>
      </div>
    </div>
  );
}
