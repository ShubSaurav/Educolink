import { useState, useEffect, useRef } from 'react';
import { IoPlay, IoTrashOutline, IoCopyOutline, IoCheckmarkOutline } from 'react-icons/io5';

const STARTER_CODES = {
  javascript: `// Collaborative JavaScript Studio
function findPrimes(max) {
  const primes = [];
  for (let i = 2; i <= max; i++) {
    let isPrime = true;
    for (let j = 2; j * j <= i; j++) {
      if (i % j === 0) { isPrime = false; break; }
    }
    if (isPrime) primes.push(i);
  }
  return primes;
}

console.log("Primes up to 50:", findPrimes(50));
`,
  python: `# Collaborative Python Scratchpad
def fibonacci(n):
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence

print("Fibonacci sequence:", fibonacci(8))
`,
  html: `<!-- Collaborative HTML/CSS Sandbox -->
<div style="font-family: sans-serif; text-align: center; padding: 20px;">
  <h2 style="color: #7c6fe0;">Hello EducoLink Study Group!</h2>
  <p style="color: #64748b;">Pair programming in real-time.</p>
</div>
`,
};

export default function CollabCodeStudio({ socket, roomId }) {
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState(STARTER_CODES.javascript);
  const [consoleOutput, setConsoleOutput] = useState('Ready to execute code...\n');
  const [copied, setCopied] = useState(false);
  const isRemoteUpdateRef = useRef(false);

  // Listen to remote code updates
  useEffect(() => {
    if (!socket) return undefined;

    const handleRemoteCodeUpdate = ({ code: remoteCode, language: remoteLang, senderName }) => {
      if (typeof remoteCode === 'string') {
        isRemoteUpdateRef.current = true;
        setCode(remoteCode);
        if (remoteLang) setLanguage(remoteLang);
        setConsoleOutput((prev) => `${prev}\n[Sync] Code updated by ${senderName || 'peer'}\n`);
      }
    };

    socket.on('room:code:update', handleRemoteCodeUpdate);
    return () => socket.off('room:code:update', handleRemoteCodeUpdate);
  }, [socket]);

  const handleCodeChange = (e) => {
    const nextCode = e.target.value;
    setCode(nextCode);

    // Broadcast update
    if (socket?.connected && !isRemoteUpdateRef.current) {
      socket.emit('room:code:update', { code: nextCode, language });
    }
    isRemoteUpdateRef.current = false;
  };

  const handleLanguageChange = (e) => {
    const nextLang = e.target.value;
    setLanguage(nextLang);
    const starter = STARTER_CODES[nextLang] || '// Write code here...';
    setCode(starter);

    if (socket?.connected) {
      socket.emit('room:code:update', { code: starter, language: nextLang });
    }
  };

  const runCode = () => {
    if (language === 'javascript') {
      let outputBuffer = '';
      const customConsole = {
        log: (...args) => {
          outputBuffer += args.map((a) => (typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a))).join(' ') + '\n';
        },
        error: (...args) => {
          outputBuffer += '❌ Error: ' + args.join(' ') + '\n';
        },
        warn: (...args) => {
          outputBuffer += '⚠️ Warn: ' + args.join(' ') + '\n';
        },
      };

      try {
        const runFn = new Function('console', code);
        runFn(customConsole);
        setConsoleOutput(outputBuffer || '(Execution completed with no console output)\n');
      } catch (err) {
        setConsoleOutput(`❌ Runtime Error: ${err.message}\n`);
      }
    } else {
      setConsoleOutput(`[${language.toUpperCase()}] Client execution preview:\nCode submitted for group review. (Full cloud execution runner available for JS)\n`);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="collab-code-stage">
      <div className="collab-code-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <select className="collab-code-select" value={language} onChange={handleLanguageChange}>
            <option value="javascript">JavaScript (Node/ES6)</option>
            <option value="python">Python 3</option>
            <option value="html">HTML / CSS</option>
          </select>
          <button className="collab-code-run-btn" onClick={runCode}>
            <IoPlay /> Run Code
          </button>
        </div>

        <button
          className="collab-code-select"
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          onClick={copyCode}
        >
          {copied ? <IoCheckmarkOutline style={{ color: '#34d399' }} /> : <IoCopyOutline />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      <div className="collab-code-editor-split">
        <textarea
          className="collab-code-textarea"
          value={code}
          onChange={handleCodeChange}
          placeholder="Write or paste your code here..."
          spellCheck="false"
        />

        <div className="collab-code-console">
          <div className="collab-console-header">
            <span>Terminal Output</span>
            <button
              style={{ background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer' }}
              onClick={() => setConsoleOutput('')}
              title="Clear output"
            >
              <IoTrashOutline />
            </button>
          </div>
          <div className="collab-console-output">{consoleOutput}</div>
        </div>
      </div>
    </div>
  );
}
