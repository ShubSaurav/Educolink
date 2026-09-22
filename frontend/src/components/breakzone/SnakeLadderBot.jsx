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

const STAR_TILES = [25, 50, 75];

// 10x10 alternating board layout (100 at top-left)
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
  const [winner, setWinner] = useState(null);
  const [botMessage, setBotMessage] = useState('EducoBot: Best of luck, human! May the dice roll in your favor.');
  const [moveLogs, setMoveLogs] = useState([]);
  const botTimeoutRef = useRef(null);

  // Bot automated turn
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

    let count = 0;
    const interval = setInterval(() => {
      setDiceVal(Math.floor(Math.random() * 6) + 1);
      count++;
      if (count >= 5) {
        clearInterval(interval);
        const finalDice = Math.floor(Math.random() * 6) + 1;
        setDiceVal(finalDice);
        setIsRolling(false);
        animateStepMove(actor, finalDice);
      }
    }, 60);
  };

  // Step-by-step token hopping animation
  const animateStepMove = (actor, roll) => {
    const isPlayer = actor === 'player';
    let current = isPlayer ? playerPos : botPos;
    const target = current + roll;

    if (target > 100) {
      setBotMessage(
        isPlayer
          ? `EducoBot: You rolled ${roll}, but need exact number to hit 100!`
          : `EducoBot: Ah, rolled ${roll}. Over-reached 100, staying put.`
      );
      setTurn(isPlayer ? 'bot' : 'player');
      return;
    }

    let step = 0;
    const stepInterval = setInterval(() => {
      step++;
      const nextPos = current + step;
      if (isPlayer) setPlayerPos(nextPos);
      else setBotPos(nextPos);
      soundFx.playBlip(480 + step * 20, 0.03);

      if (step >= roll) {
        clearInterval(stepInterval);
        // Check for ladder or snake or star
        setTimeout(() => {
          checkTileEvents(actor, target);
        }, 220);
      }
    }, 110);
  };

  const checkTileEvents = (actor, pos) => {
    const isPlayer = actor === 'player';
    let finalPos = pos;
    let extraRoll = false;

    // Check Star Tile
    if (STAR_TILES.includes(pos)) {
      soundFx.playSuccess();
      extraRoll = true;
      setBotMessage(
        isPlayer
          ? 'EducoBot: Lucky Star tile! You get an extra roll!'
          : 'EducoBot: Star tile! Rolling again!'
      );
    }

    // Check Ladder / Snake
    if (SNAKES_LADDERS[pos]) {
      const { to, type } = SNAKES_LADDERS[pos];
      finalPos = to;
      if (type === 'ladder') {
        soundFx.playSuccess();
        setBotMessage(
          isPlayer
            ? `EducoBot: Wow, climbed ladder to ${to}! Nice shortcut!`
            : `EducoBot: Ladder boost! Climbing up to ${to}.`
        );
      } else {
        soundFx.playGameOver();
        setBotMessage(
          isPlayer
            ? `EducoBot: Ouch, snake bit you! Down to ${to}!`
            : `EducoBot: Oh no, calculation error! Slid down to ${to}.`
        );
      }
    }

    if (isPlayer) setPlayerPos(finalPos);
    else setBotPos(finalPos);

    // Check Win
    if (finalPos === 100) {
      soundFx.playSuccess();
      setWinner(actor);
      if (isPlayer && onScoreUpdate) onScoreUpdate(100);
      setBotMessage(
        isPlayer
          ? 'EducoBot: Victory is yours! Outstanding game, scholar!'
          : 'EducoBot: I win this round! Good game human!'
      );
      return;
    }

    // Next turn
    if (!extraRoll) {
      setTurn(isPlayer ? 'bot' : 'player');
    }
  };

  const resetGame = () => {
    soundFx.playBlip(520, 0.05);
    setPlayerPos(1);
    setBotPos(1);
    setTurn('player');
    setDiceVal(1);
    setWinner(null);
    setBotMessage('EducoBot: Resetting board. Ready when you are!');
  };

  return (
    <div className="snake-ladder-container">
      {/* Top Bar */}
      <div className="arcade-top-bar">
        <div className={`turn-chip ${turn === 'player' ? 'active-player' : ''}`}>
          <IoPersonOutline />
          <span>You: Tile {playerPos}</span>
        </div>

        <div className="dice-roll-stage">
          <div className={`dice-cube ${isRolling ? 'rolling' : ''}`}>
            {diceVal}
          </div>
          <button
            type="button"
            className="btn-roll-dice"
            onClick={() => rollForActor('player')}
            disabled={turn !== 'player' || isRolling || winner !== null}
          >
            <IoDiceOutline /> Roll Dice
          </button>
        </div>

        <div className={`turn-chip ${turn === 'bot' ? 'active-bot' : ''}`}>
          <IoHardwareChipOutline />
          <span>EducoBot: Tile {botPos}</span>
        </div>
      </div>

      {/* AI Speech Bubble */}
      <div className="bot-speech-bubble">
        <span className="bot-avatar">🤖</span>
        <p className="bubble-text">{botMessage}</p>
      </div>

      {/* 10x10 Board */}
      <div className="sl-board-grid">
        {BOARD_ROWS.map((row) =>
          row.map((tileNum) => {
            const isLadder = SNAKES_LADDERS[tileNum]?.type === 'ladder';
            const isSnake = SNAKES_LADDERS[tileNum]?.type === 'snake';
            const isStar = STAR_TILES.includes(tileNum);
            const hasPlayer = playerPos === tileNum;
            const hasBot = botPos === tileNum;

            return (
              <div
                key={tileNum}
                className={`sl-tile tile-${tileNum % 2 === 0 ? 'even' : 'odd'} ${
                  isLadder ? 'ladder-tile' : ''
                } ${isSnake ? 'snake-tile' : ''} ${isStar ? 'star-tile' : ''}`}
              >
                <span className="sl-tile-num">{tileNum}</span>
                {isLadder && <span className="sl-ladder-tag">🪜 &rarr; {SNAKES_LADDERS[tileNum].to}</span>}
                {isSnake && <span className="sl-snake-tag">🐍 &rarr; {SNAKES_LADDERS[tileNum].to}</span>}
                {isStar && <span className="sl-star-tag">⭐</span>}

                {/* Tokens */}
                <div className="sl-tokens-wrap">
                  {hasPlayer && <div className="player-token" title="You">🧑</div>}
                  {hasBot && <div className="bot-token" title="AI Bot">🤖</div>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Reset button */}
      <div className="sl-bottom-bar">
        <button type="button" className="btn-arcade-action" onClick={resetGame}>
          <IoRefresh /> New Board
        </button>
      </div>
    </div>
  );
}
