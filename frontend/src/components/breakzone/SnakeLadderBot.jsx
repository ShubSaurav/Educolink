import { useState, useEffect, useRef } from 'react';
import {
  IoDiceOutline,
  IoRefresh,
  IoSparkles,
  IoPersonOutline,
  IoHardwareChipOutline,
  IoArrowUpOutline,
  IoArrowDownOutline,
} from 'react-icons/io5';
import { soundFx } from '../../utils/breakSoundFx';

const SNAKES_LADDERS = {
  // Ladders (Climb UP)
  4: { to: 14, type: 'ladder' },
  9: { to: 31, type: 'ladder' },
  20: { to: 38, type: 'ladder' },
  28: { to: 84, type: 'ladder' },
  40: { to: 59, type: 'ladder' },
  51: { to: 67, type: 'ladder' },
  63: { to: 81, type: 'ladder' },
  71: { to: 91, type: 'ladder' },

  // Snakes (Slide DOWN)
  17: { to: 7, type: 'snake' },
  54: { to: 34, type: 'snake' },
  62: { to: 19, type: 'snake' },
  64: { to: 60, type: 'snake' },
  87: { to: 24, type: 'snake' },
  93: { to: 73, type: 'snake' },
  95: { to: 75, type: 'snake' },
  99: { to: 78, type: 'snake' },
};

// Generate 10x10 alternating boustrophedon board layout (100 at top-left)
const BOARD_ROWS = Array.from({ length: 10 }, (_, rowIndex) => {
  const base = 100 - rowIndex * 10;
  const row = Array.from({ length: 10 }, (_, colIndex) => base - colIndex);
  return rowIndex % 2 === 0 ? row : row.reverse();
});

export default function SnakeLadderBot({ onScoreUpdate }) {
  const [playerPos, setPlayerPos] = useState(1);
  const [botPos, setBotPos] = useState(1);
  const [turn, setTurn] = useState('player'); // 'player' | 'bot'
  const [diceVal, setDiceVal] = useState(1);
  const [isRolling, setIsRolling] = useState(false);
  const [winner, setWinner] = useState(null); // null | 'player' | 'bot'
  const [moveLogs, setMoveLogs] = useState([]);
  const botTimeoutRef = useRef(null);

  // AI Bot automated roll turn
  useEffect(() => {
    if (turn === 'bot' && !winner) {
      botTimeoutRef.current = setTimeout(() => {
        rollForActor('bot');
      }, 1000);
    }
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
    };
  }, [turn, winner]);

  const rollForActor = (actor) => {
    setIsRolling(true);
    soundFx.playDiceRoll();

    // Visual roll flicker
    let count = 0;
    const interval = setInterval(() => {
      setDiceVal(Math.floor(Math.random() * 6) + 1);
      count++;
      if (count >= 5) {
        clearInterval(interval);
        const finalDice = Math.floor(Math.random() * 6) + 1;
        setDiceVal(finalDice);
        setIsRolling(false);
        applyMove(actor, finalDice);
      }
    }, 60);
  };

  const applyMove = (actor, roll) => {
    const isPlayer = actor === 'player';
    const currentPos = isPlayer ? playerPos : botPos;

    // Must reach 100
    if (currentPos + roll > 100) {
      setMoveLogs((prev) => [
        `${isPlayer ? 'You' : 'AI Bot'} rolled ${roll} (needs exact roll to 100). Stayed at ${currentPos}.`,
        ...prev.slice(0, 5),
      ]);
      setTurn(isPlayer ? 'bot' : 'player');
      return;
    }

    const landed = currentPos + roll;
    const transition = SNAKES_LADDERS[landed];
    let finalPos = landed;
    let transitionNote = '';

    if (transition) {
      finalPos = transition.to;
      if (transition.type === 'ladder') {
        soundFx.playSuccess();
        transitionNote = ` 🪜 Climbed ladder from ${landed} to ${finalPos}!`;
      } else {
        soundFx.playGameOver();
        transitionNote = ` 🐍 Bitten by snake at ${landed}, slid to ${finalPos}!`;
      }
    } else {
      soundFx.playBlip(520, 0.04);
    }

    if (isPlayer) {
      setPlayerPos(finalPos);
      setMoveLogs((prev) => [
        `You: ${currentPos} + ${roll} ➔ ${finalPos}${transitionNote}`,
        ...prev.slice(0, 5),
      ]);
      if (finalPos === 100) {
        soundFx.playSuccess();
        setWinner('player');
        if (onScoreUpdate) onScoreUpdate(100);
      } else {
        setTurn('bot');
      }
    } else {
      setBotPos(finalPos);
      setMoveLogs((prev) => [
        `AI Bot: ${currentPos} + ${roll} ➔ ${finalPos}${transitionNote}`,
        ...prev.slice(0, 5),
      ]);
      if (finalPos === 100) {
        soundFx.playGameOver();
        setWinner('bot');
      } else {
        setTurn('player');
      }
    }
  };

  const handlePlayerRoll = () => {
    if (turn !== 'player' || isRolling || winner) return;
    rollForActor('player');
  };

  const resetGame = () => {
    soundFx.playBlip(600, 0.08);
    setPlayerPos(1);
    setBotPos(1);
    setTurn('player');
    setWinner(null);
    setDiceVal(1);
    setMoveLogs([]);
  };

  return (
    <div className="snake-ladder-container">
      {/* Top Status & Turn Bar */}
      <div className="arcade-top-bar">
        <div className="player-chip you">
          <IoPersonOutline />
          <span>You: {playerPos}/100</span>
        </div>

        <div className={`turn-indicator-pill ${turn}`}>
          {winner
            ? `${winner === 'player' ? '🎉 You Won!' : '🤖 AI Won!'}`
            : isRolling
            ? 'Rolling Dice...'
            : turn === 'player'
            ? 'Your Turn'
            : 'AI Bot Thinking...'}
        </div>

        <div className="player-chip bot">
          <IoHardwareChipOutline />
          <span>Bot: {botPos}/100</span>
        </div>
      </div>

      {/* Main Board & Action Area */}
      <div className="sl-board-layout">
        {/* 10x10 Board */}
        <div className="sl-board-grid">
          {BOARD_ROWS.map((row, rIdx) =>
            row.map((cellNum) => {
              const hasPlayer = playerPos === cellNum;
              const hasBot = botPos === cellNum;
              const rule = SNAKES_LADDERS[cellNum];

              return (
                <div
                  key={cellNum}
                  className={`sl-cell ${rule ? rule.type : ''} ${
                    cellNum % 2 === 0 ? 'even' : 'odd'
                  }`}
                >
                  <span className="cell-number">{cellNum}</span>

                  {rule && (
                    <span className={`rule-badge ${rule.type}`}>
                      {rule.type === 'ladder' ? (
                        <IoArrowUpOutline title={`Ladder to ${rule.to}`} />
                      ) : (
                        <IoArrowDownOutline title={`Snake to ${rule.to}`} />
                      )}
                    </span>
                  )}

                  {/* Player & Bot Token Orbs */}
                  {(hasPlayer || hasBot) && (
                    <div className="cell-tokens">
                      {hasPlayer && <span className="token-orb you" title="You">Y</span>}
                      {hasBot && <span className="token-orb bot" title="AI Bot">A</span>}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Dice & Interaction Station */}
        <div className="sl-controls-station">
          <div className="dice-display-box">
            <div className={`dice-cube ${isRolling ? 'rolling' : ''}`}>
              <IoDiceOutline className="dice-icon" />
              <span className="dice-value-num">{diceVal}</span>
            </div>
            <button
              type="button"
              className="btn-arcade-play"
              onClick={handlePlayerRoll}
              disabled={turn !== 'player' || isRolling || Boolean(winner)}
            >
              Roll Dice
            </button>
          </div>

          <div className="sl-logs-box">
            <h4>Live Move History</h4>
            {moveLogs.length === 0 ? (
              <p className="no-logs">Roll the dice to make your first move.</p>
            ) : (
              <ul>
                {moveLogs.map((log, idx) => (
                  <li key={idx}>{log}</li>
                ))}
              </ul>
            )}
          </div>

          <button type="button" className="action-btn restart" onClick={resetGame}>
            <IoRefresh /> Reset Board
          </button>
        </div>
      </div>

      {/* Winner Modal */}
      {winner && (
        <div className="snake-overlay-card victory">
          <div className="record-banner">
            <IoSparkles /> Game Finished
          </div>
          <h3>{winner === 'player' ? 'Victory is Yours!' : 'AI Bot Outpaced You!'}</h3>
          <p>
            {winner === 'player'
              ? 'You conquered the board and reached 100 first!'
              : 'The bot had luck with the ladders this round.'}
          </p>
          <button type="button" className="btn-arcade-play" onClick={resetGame}>
            <IoRefresh /> Rematch
          </button>
        </div>
      )}
    </div>
  );
}
