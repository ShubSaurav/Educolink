import { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IoCallOutline, IoMicOutline, IoMicOffOutline, IoVideocamOutline, IoVideocamOffOutline,
  IoChevronBack, IoSendOutline, IoPlayOutline, IoCloseCircleOutline, IoVolumeHighOutline, IoDocumentTextOutline
} from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import { askEducoAssist } from '../services/api';
import '../styles/modules.css';

// Mentor definition
const MENTOR = {
  id: 'ai-tutor',
  name: 'AI Tutor',
  title: 'Personal AI Educator',
  avatar: '👨‍🏫',
  accent: '#574db3',
  accentGlow: 'rgba(87, 77, 179, 0.15)',
  bgStart: '#121226',
  skinColor: '#f5b041',
  hairColor: '#34495e',
  shirtColor: '#574db3'
};

export default function AvatarChat() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  // Navigation / Call State
  const selectedMentor = MENTOR;
  const callActive = true;

  // Media / Audio constraints
  const [micEnabled, setMicEnabled] = useState(true);

  // Avatar Animations / Expressions / Whiteboard
  const [expression, setExpression] = useState('smile'); // 'smile', 'think', 'surprise', 'neutral'
  const [gesture, setGesture] = useState('none'); // 'none', 'point', 'thumbs_up', 'wave', 'nod'
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthHeight, setMouthHeight] = useState(2);
  const [isBlinking, setIsBlinking] = useState(false);
  const [speakText, setSpeakText] = useState('Hi! Select a topic and talk to me.');

  // Live Whiteboard data
  const [wbQueue, setWbQueue] = useState([]);
  const [whiteboardData, setWhiteboardData] = useState([
    { type: 'heading', value: `Welcome to ${MENTOR.name}'s Lecture` },
    { type: 'text', value: 'Ready to write equations, draw structures, or review code. Ask me a question to begin!' }
  ]);
  const [currentTypingItem, setCurrentTypingItem] = useState(null);
  const [typingIndex, setTypingIndex] = useState(0);
  const whiteboardEndRef = useRef(null);

  // Speech APIs
  const [isListening, setIsListening] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [apiLoading, setApiLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [speechLang, setSpeechLang] = useState('en-US');
  const [listenTick, setListenTick] = useState(0);

  const recognitionRef = useRef(null);
  const speechUttRef = useRef(null);

  // Blinking loop (Random eyes blinking every 3-5 seconds)
  useEffect(() => {
    if (!callActive) return;
    const triggerBlink = () => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
      const nextTime = 3000 + Math.random() * 3000;
      blinkTimeout = setTimeout(triggerBlink, nextTime);
    };
    let blinkTimeout = setTimeout(triggerBlink, 3000);
    return () => clearTimeout(blinkTimeout);
  }, [callActive]);

  // Speaking mouth movement simulator
  useEffect(() => {
    let speakInterval;
    if (isSpeaking) {
      speakInterval = setInterval(() => {
        // Random mouth height variations to simulate pronunciation/syllables
        setMouthHeight(5 + Math.random() * 15);
      }, 120);
    } else {
      setMouthHeight(2);
    }
    return () => clearInterval(speakInterval);
  }, [isSpeaking]);

  // Chalk Blackboard gradual typing effect
  useEffect(() => {
    if (wbQueue.length > 0 && !currentTypingItem) {
      const nextItem = wbQueue[0];
      setWbQueue(prev => prev.slice(1));
      
      if (nextItem.type === 'heading') {
        setWhiteboardData(prev => [...prev, nextItem]);
      } else {
        const placeholder = { type: nextItem.type, value: '', isTyping: true };
        setWhiteboardData(prev => [...prev, placeholder]);
        setCurrentTypingItem(nextItem);
        setTypingIndex(0);
      }
    }
  }, [wbQueue, currentTypingItem]);

  useEffect(() => {
    if (!currentTypingItem) return;

    const timer = setTimeout(() => {
      const step = currentTypingItem.type === 'code' ? 4 : 1;
      const nextIndex = Math.min(typingIndex + step, currentTypingItem.value.length);
      
      setWhiteboardData(prev => {
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        if (lastIdx >= 0 && updated[lastIdx].isTyping) {
          updated[lastIdx] = {
            ...updated[lastIdx],
            value: currentTypingItem.value.substring(0, nextIndex)
          };
        }
        return updated;
      });

      if (nextIndex >= currentTypingItem.value.length) {
        setWhiteboardData(prev => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0) {
            updated[lastIdx].isTyping = false;
          }
          return updated;
        });
        setCurrentTypingItem(null);
      } else {
        setTypingIndex(nextIndex);
      }
    }, currentTypingItem.type === 'code' ? 12 : 25);

    return () => clearTimeout(timer);
  }, [currentTypingItem, typingIndex]);

  // Request microphone permission explicitly on load to guarantee Speech Recognition works
  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then((s) => {
        s.getTracks().forEach(t => t.stop());
      })
      .catch((e) => {
        console.warn('Microphone access failed:', e);
      });
  }, []);

  // Setup Web Speech APIs
  const getSpeechRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

  // Load Google handwriting fonts and trigger greeting on mount
  useEffect(() => {
    // Append Google Font link
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Fira+Code:wght@400;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);

    setExpression('wave');
    setGesture('wave');
    setSpeakText(`Hello! I am ${MENTOR.name}, your ${MENTOR.title}. Ready to study?`);
    
    const greetingTimeout = setTimeout(() => {
      triggerTTS(`Hello! I am ${MENTOR.name}, your ${MENTOR.title}. Ask me anything, and let's study together!`);
      setGesture('none');
      setExpression('smile');
    }, 800);

    return () => {
      clearTimeout(greetingTimeout);
      try {
        document.head.removeChild(link);
      } catch (e) {}
    };
  }, []);

  const endCall = () => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
    }
    setIsListening(false);
    navigate('/educoassist');
  };

  // Text-To-Speech execution with realistic sentence-by-sentence pacing
  const triggerTTS = (textToSpeak) => {
    if (!window.speechSynthesis) return;

    window.speechSynthesis.cancel(); // cancel any active speech

    // Force stop speech recognition and clear events to prevent voice feedback loops!
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null; 
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }
    setIsListening(false);

    // Clean text by stripping formatting that disrupts speech synthesis
    const cleanText = textToSpeak
      .replace(/```[\s\S]*?```/g, '')             
      .replace(/`[^`]+`/g, '')                     
      .replace(/\[EXPRESSION:\s*[^\]]+\]/gi, '')   
      .replace(/\[GESTURE:\s*[^\]]+\]/gi, '')      
      .replace(/\[WHITEBOARD:\s*[^\]]+\]/gi, '')   
      .replace(/\[.*?\]/g, '')                     
      .replace(/[`*#_~]/g, '')                     
      .trim();

    if (!cleanText) {
      // If nothing to speak, trigger auto-restart after a brief delay
      setTimeout(() => {
        setListenTick(t => t + 1);
      }, 300);
      return;
    }

    // Split text into sentences for natural pauses
    const sentences = cleanText.split(/(?<=[.?!])\s+/);

    const speakSentence = (idx) => {
      if (idx >= sentences.length) {
        setIsSpeaking(false);
        setExpression('smile');
        setGesture('none');
        // Restart speech recognition now that the tutor is done!
        setTimeout(() => {
          setListenTick(t => t + 1);
        }, 500);
        return;
      }

      const text = sentences[idx].trim();
      if (!text) {
        speakSentence(idx + 1);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      speechUttRef.current = utterance;
      utterance.lang = speechLang;

      // Pick high quality voice matching the selected language
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        if (speechLang === 'hi-IN' || speechLang === 'en-IN' || speechLang === 'pa-IN') {
          const hiVoice = voices.find(v => v.lang.startsWith('hi') || v.name.toLowerCase().includes('hindi') || v.name.includes('हिन्दी'));
          if (hiVoice) {
            utterance.voice = hiVoice;
          } else {
            const inVoice = voices.find(v => v.lang.startsWith('en-IN') || v.name.toLowerCase().includes('india'));
            if (inVoice) {
              utterance.voice = inVoice;
            } else {
              utterance.voice = voices[0];
            }
          }
          utterance.rate = 0.84; // Indian voices sound clearer slightly slower
        } else {
          const enVoice = voices.find(v => v.name.includes('Google US English') || v.lang.startsWith('en-US') || v.lang.startsWith('en') || v.name.includes('Samantha') || v.name.includes('Daniel'));
          if (enVoice) utterance.voice = enVoice;
          utterance.rate = 0.88; // Slower rate for clear pronunciation in US/UK English
        }
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        const lowerText = text.toLowerCase();
        if (lowerText.includes('?') || lowerText.includes('why') || lowerText.includes('how') || lowerText.includes('think')) {
          setExpression('think');
          setGesture('point');
        } else if (lowerText.includes('!') || lowerText.includes('great') || lowerText.includes('wow') || lowerText.includes('excellent')) {
          setExpression('surprise');
          setGesture('thumbs_up');
        } else if (lowerText.includes('hello') || lowerText.includes('hi ') || lowerText.includes('welcome')) {
          setExpression('smile');
          setGesture('wave');
        } else {
          setExpression('smile');
          if (Math.random() > 0.6) {
            setGesture('point');
          } else {
            setGesture('none');
          }
        }
      };

      utterance.onend = () => {
        setTimeout(() => {
          speakSentence(idx + 1);
        }, 300);
      };

      utterance.onerror = () => {
        speakSentence(idx + 1);
      };

      window.speechSynthesis.speak(utterance);
    };

    speakSentence(0);
  };

  // Speech Recognition continuous loop
  useEffect(() => {
    if (!callActive) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return;

    if (micEnabled && !isSpeaking && !apiLoading) {
      try {
        if (!recognitionRef.current) {
          const rec = new SpeechRecognition();
          rec.lang = speechLang;
          rec.interimResults = false;
          rec.maxAlternatives = 1;

          rec.onstart = () => {
            setIsListening(true);
          };

          rec.onresult = (event) => {
            const speechToText = event.results[0][0].transcript;
            if (speechToText.trim()) {
              setUserInput(speechToText);
              handleQuestionSubmit(speechToText);
            }
          };

          rec.onerror = (e) => {
            console.warn('Speech recognition loop error:', e.error);
            if (e.error !== 'no-speech') {
              setIsListening(false);
            }
          };

          rec.onend = () => {
            setIsListening(false);
            recognitionRef.current = null;
            // Trigger check to restart listening
            setListenTick(t => t + 1);
          };

          recognitionRef.current = rec;
          rec.start();
        }
      } catch (err) {
        console.error('Error starting speech recognition:', err);
      }
    } else {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
        recognitionRef.current = null;
      }
      setIsListening(false);
    }
  }, [callActive, micEnabled, isSpeaking, apiLoading, speechLang, listenTick]);

  // Parse response tags and update whiteboard, expressions, and gestures
  const parseResponseAndAnimate = (fullText) => {
    let cleanSpeechText = fullText;
    let newExpression = 'smile';
    let newGesture = 'none';
    const newWhiteboardItems = [];

    // 1. Parse Expression & Gestures first
    const expMatch = fullText.match(/\[EXPRESSION:\s*(\w+)\]/i);
    if (expMatch) {
      newExpression = expMatch[1].toLowerCase();
      cleanSpeechText = cleanSpeechText.replace(expMatch[0], '');
    }
    const gesMatch = fullText.match(/\[GESTURE:\s*(\w+)\]/i);
    if (gesMatch) {
      newGesture = gesMatch[1].toLowerCase();
      cleanSpeechText = cleanSpeechText.replace(gesMatch[0], '');
    }

    // Parse legacy [WHITEBOARD: ...] commands if any exist
    const wbRegex = /\[WHITEBOARD:\s*([^\]]+)\]/gi;
    let match;
    while ((match = wbRegex.exec(cleanSpeechText)) !== null) {
      const command = match[1].trim();
      if (command.toLowerCase().startsWith('write code') || command.toLowerCase().includes('function') || command.toLowerCase().includes('class ')) {
        const codeValue = command.replace(/write code block|write code/i, '').trim();
        newWhiteboardItems.push({ type: 'code', value: codeValue || '// Sample code structure' });
      } else if (command.toLowerCase().startsWith('write formula') || command.toLowerCase().includes('e=') || command.toLowerCase().includes('^') || command.toLowerCase().includes('=')) {
        newWhiteboardItems.push({ type: 'formula', value: command.replace(/write formula/i, '').trim() });
      } else {
        newWhiteboardItems.push({ type: 'text', value: command });
      }
      cleanSpeechText = cleanSpeechText.replace(match[0], '');
    }

    // 2. Parse Standard Markdown Code Blocks (e.g. ```javascript ... ```)
    const codeBlockRegex = /```(\w*)\n([\s\S]*?)\n```/g;
    let codeMatch;
    while ((codeMatch = codeBlockRegex.exec(cleanSpeechText)) !== null) {
      const codeContent = codeMatch[2].trim();
      newWhiteboardItems.push({ type: 'code', value: codeContent });
      cleanSpeechText = cleanSpeechText.replace(codeMatch[0], '');
    }

    // 3. Parse Math Equations (e.g. $$ E = mc^2 $$)
    const formulaRegex = /\$\$([\s\S]*?)\$\$/g;
    let formulaMatch;
    while ((formulaMatch = formulaRegex.exec(cleanSpeechText)) !== null) {
      newWhiteboardItems.push({ type: 'formula', value: formulaMatch[1].trim() });
      cleanSpeechText = cleanSpeechText.replace(formulaMatch[0], '');
    }

    // 4. Parse Headings & Lists line-by-line
    const lines = cleanSpeechText.split('\n');
    const remainingLines = [];

    for (let line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#')) {
        // Heading item
        const headingValue = trimmed.replace(/^#+\s*/, '');
        newWhiteboardItems.push({ type: 'heading', value: headingValue });
      } else if (trimmed.startsWith('-') || trimmed.startsWith('*') || /^\d+\.\s/.test(trimmed)) {
        // Bullet list item
        newWhiteboardItems.push({ type: 'text', value: trimmed });
      } else {
        remainingLines.push(line);
      }
    }
    
    cleanSpeechText = remainingLines.join('\n');

    // Clean up all markdown tags, brackets, and residual characters for speech synthesis
    cleanSpeechText = cleanSpeechText
      .replace(/[`*#_~]/g, '')
      .replace(/\[.*?\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanSpeechText && newWhiteboardItems.length > 0) {
      cleanSpeechText = "Let me write the notes on the board for you.";
    }

    // Update states
    setExpression(newExpression);
    setGesture(newGesture);
    setSpeakText(cleanSpeechText);

    if (newWhiteboardItems.length > 0) {
      setWbQueue(prev => [...prev, ...newWhiteboardItems]);
    }

    // Speak cleanly
    triggerTTS(cleanSpeechText);
  };

  const handleQuestionSubmit = async (queryText) => {
    const question = queryText || userInput.trim();
    if (!question) return;

    setApiLoading(true);
    setErrorMessage('');
    setGesture('think');
    setExpression('think');
    setSpeakText('Thinking...');

    try {
      const result = await askEducoAssist(question, {
        token,
        mode: 'avatar',
        mentorId: selectedMentor?.id,
        subject: 'Computer Science',
        level: 'college'
      });

      const reply = result.answer || 'No response generated.';
      parseResponseAndAnimate(reply);
      setUserInput('');
    } catch (err) {
      console.error(err);
      setErrorMessage(err.message || 'Call connection error.');
      setExpression('neutral');
      setSpeakText('Sorry, I encountered an issue. Let me try again.');
    } finally {
      setApiLoading(false);
    }
  };

  useEffect(() => {
    if (whiteboardEndRef.current) {
      whiteboardEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [whiteboardData]);

  // Talking Avatar SVG Render
  const renderTalkingAvatar = () => {
    if (!selectedMentor) return null;
    const { skinColor, hairColor, shirtColor } = selectedMentor;

    let mouthPath = `M 180,215 Q 200,${215 + mouthHeight} 220,215 Q 200,${215 - mouthHeight / 2} 180,215`;
    if (!isSpeaking) {
      if (expression === 'smile') {
        mouthPath = 'M 180,210 Q 200,225 220,210';
      } else if (expression === 'think') {
        mouthPath = 'M 185,215 L 215,213';
      } else {
        mouthPath = 'M 185,215 L 215,215';
      }
    }

    let handElement = null;
    if (gesture === 'wave') {
      handElement = (
        <motion.g
          initial={{ rotate: -20, y: 10 }}
          animate={{ rotate: [0, 25, -5, 25, 0], y: [0, -5, 0, -5, 0] }}
          transition={{ duration: 1.5, repeat: 1 }}
          style={{ transformOrigin: '280px 280px' }}
        >
          <path d="M 270,250 C 265,240 250,230 255,220 C 260,210 270,220 270,230 C 275,210 285,210 285,225 C 290,210 298,215 295,230 C 300,220 305,225 300,240 C 290,260 275,270 270,270 Z" fill={skinColor} stroke="#2c3e50" strokeWidth="2" />
        </motion.g>
      );
    } else if (gesture === 'point') {
      handElement = (
        <motion.g
          animate={{ x: [0, 15, 0], y: [0, -5, 0] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        >
          <path d="M 260,260 C 260,250 280,240 295,240 L 320,240 C 325,240 325,246 320,246 L 290,248 C 290,253 290,258 280,265 Z" fill={skinColor} stroke="#2c3e50" strokeWidth="2" />
        </motion.g>
      );
    } else if (gesture === 'thumbs_up') {
      handElement = (
        <motion.g
          initial={{ scale: 0.9 }}
          animate={{ scale: 1.1 }}
          transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.4 }}
          style={{ transformOrigin: '260px 260px' }}
        >
          <path d="M 255,270 C 255,250 245,240 245,230 C 250,220 260,220 260,235 C 265,235 270,240 270,245 C 275,245 275,255 270,260 Z" fill={skinColor} stroke="#2c3e50" strokeWidth="2" />
        </motion.g>
      );
    }

    return (
      <svg viewBox="0 0 400 360" className="ac-avatar-svg">
        <g className="ac-avatar-breathing">
          <circle cx="200" cy="170" r="85" fill={selectedMentor.id === 'calm' ? 'rgba(26, 188, 156, 0.2)' : 'transparent'} />
          <path d="M 110,360 Q 200,285 290,360 Z" fill={shirtColor} stroke="#2c3e50" strokeWidth="3" />
          {selectedMentor.id === 'professor' && (
            <path d="M 185,290 L 200,315 L 215,290 Z" fill="#fff" />
          )}

          <rect x="185" y="220" width="30" height="70" fill={skinColor} stroke="#2c3e50" strokeWidth="2.5" rx="5" />
          <ellipse cx="200" cy="170" rx="60" ry="70" fill={skinColor} stroke="#2c3e50" strokeWidth="3" />

          {selectedMentor.id === 'ai-tutor' && (
            <g>
              {/* Friendly neat hairstyle */}
              <path d="M 140,145 Q 200,90 260,145 Q 200,120 140,145 Z" fill={hairColor} stroke="#2c3e50" strokeWidth="2" />
            </g>
          )}

          {selectedMentor.id === 'professor' && (
            <g>
              <ellipse cx="140" cy="150" rx="15" ry="30" fill={hairColor} />
              <ellipse cx="260" cy="150" rx="15" ry="30" fill={hairColor} />
              <path d="M 180,210 Q 200,218 220,210 Q 200,200 180,210 Z" fill={hairColor} stroke="#2c3e50" strokeWidth="1.5" />
            </g>
          )}

          {selectedMentor.id === 'coder' && (
            <g>
              <path d="M 140,140 Q 150,90 170,110 Q 190,80 200,105 Q 220,80 230,110 Q 250,90 260,140 Q 200,120 140,140 Z" fill={hairColor} stroke="#2c3e50" strokeWidth="2" />
              <path d="M 130,170 Q 130,100 200,100 Q 270,100 270,170" fill="none" stroke="#e74c3c" strokeWidth="5" />
              <rect x="125" y="155" width="10" height="25" fill="#e74c3c" rx="3" />
              <rect x="265" y="155" width="10" height="25" fill="#e74c3c" rx="3" />
              <path d="M 130,170 Q 160,210 180,205" fill="none" stroke="#2c3e50" strokeWidth="2.5" />
            </g>
          )}

          {selectedMentor.id === 'scientist' && (
            <g>
              <circle cx="150" cy="120" r="18" fill={hairColor} />
              <circle cx="175" cy="110" r="20" fill={hairColor} />
              <circle cx="200" cy="105" r="22" fill={hairColor} />
              <circle cx="225" cy="110" r="20" fill={hairColor} />
              <circle cx="250" cy="120" r="18" fill={hairColor} />
              <rect x="150" y="145" width="40" height="25" fill="rgba(0, 188, 212, 0.3)" stroke="#00bcd4" strokeWidth="2.5" rx="5" />
              <rect x="210" y="145" width="40" height="25" fill="rgba(0, 188, 212, 0.3)" stroke="#00bcd4" strokeWidth="2.5" rx="5" />
              <line x1="190" y1="157" x2="210" y2="157" stroke="#00bcd4" strokeWidth="3" />
            </g>
          )}

          {selectedMentor.id === 'gamer' && (
            <g>
              <path d="M 145,130 Q 200,90 255,130 Z" fill="#2ecc71" stroke="#2c3e50" strokeWidth="2.5" />
              <rect x="250" y="120" width="30" height="8" fill="#2ecc71" rx="2" transform="rotate(12 250 120)" />
              <rect x="152" y="148" width="40" height="20" fill="#9c27b0" stroke="#000" strokeWidth="2" />
              <rect x="208" y="148" width="40" height="20" fill="#9c27b0" stroke="#000" strokeWidth="2" />
              <line x1="192" y1="158" x2="208" y2="158" stroke="#000" strokeWidth="2.5" />
            </g>
          )}

          {selectedMentor.id === 'calm' && (
            <g>
              <path d="M 142,150 C 120,200 130,260 145,280 C 160,260 160,200 160,170 Z" fill={hairColor} />
              <path d="M 258,150 C 280,200 270,260 255,280 C 240,260 240,200 240,170 Z" fill={hairColor} />
              <circle cx="200" cy="90" r="10" fill="#f1c40f" opacity="0.3" />
            </g>
          )}

          {selectedMentor.id === 'superhero' && (
            <g>
              <path d="M 140,165 L 200,180 L 260,165 L 250,140 L 150,140 Z" fill="#f44336" stroke="#2c3e50" strokeWidth="2" />
              <path d="M 155,152 L 245,152 L 235,168 L 165,168 Z" fill="#ffd54f" opacity="0.9" />
            </g>
          )}

          {selectedMentor.id !== 'superhero' && (
            <g>
              {isBlinking || selectedMentor.id === 'calm' ? (
                <g>
                  <path d="M 165,165 Q 175,170 185,165" fill="none" stroke="#2c3e50" strokeWidth="3" strokeLinecap="round" />
                  <path d="M 215,165 Q 225,170 235,165" fill="none" stroke="#2c3e50" strokeWidth="3" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <circle cx="175" cy="163" r="6" fill="#2c3e50" />
                  <circle cx="173" cy="161" r="2" fill="#fff" />
                  <circle cx="225" cy="163" r="6" fill="#2c3e50" />
                  <circle cx="223" cy="161" r="2" fill="#fff" />
                </g>
              )}
            </g>
          )}

          {selectedMentor.id !== 'superhero' && (
            <g>
              <path d="M 162,152 Q 175,148 188,154" fill="none" stroke="#2c3e50" strokeWidth="2.5" strokeLinecap="round" />
              <path d={expression === 'think' ? 'M 212,146 Q 225,145 238,150' : 'M 212,154 Q 225,148 238,152'} fill="none" stroke="#2c3e50" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          <path d="M 197,175 Q 200,192 205,188" fill="none" stroke="#2c3e50" strokeWidth="2.5" strokeLinecap="round" />
          <path d={mouthPath} fill={isSpeaking ? '#5c2a2a' : 'none'} stroke="#2c3e50" strokeWidth="3" strokeLinecap="round" />
        </g>

        {handElement}
      </svg>
    );
  };

  const renderChalkCode = (codeText, isTyping) => {
    let escaped = codeText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
      
    const keywords = /\b(const|let|var|function|return|if|else|for|while|do|class|import|from|export|def|print|async|await|public|private|void|int|double|float|string)\b/g;
    const comments = /(\/\/.*|\/\*[\s\S]*?\*\/)/g;
    const strings = /(["'`])(.*?)\1/g;
    
    let html = escaped
      .replace(comments, '<span class="chalk-comment">$1</span>')
      .replace(strings, '<span class="chalk-string">"$2"</span>')
      .replace(keywords, '<span class="chalk-keyword">$1</span>');
      
    if (isTyping) {
      html += '<span class="writing-cursor"></span>';
    }
      
    return <code dangerouslySetInnerHTML={{ __html: html }} />;
  };

  return (
    <div className="ac-container">
      <div className="sr-chat-header" style={{ background: '#121226', padding: '1rem', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
        <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '.4rem' }} onClick={endCall}>
          <IoChevronBack /> Leave Call
        </button>
        <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#b3a8f7', fontWeight: 700 }}>🎥 AI Tutor Avatar Lounge</h2>
        <div></div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          className="ac-workspace"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          key="workspace"
        >
          <div
            className="ac-avatar-panel"
            style={{
              '--mentor-gradient-start': selectedMentor.bgStart
            }}
          >
              <div className="ac-status-banner">
                <div className="ac-status-dot"></div>
                <span>Live Session with {selectedMentor.name}</span>
              </div>

              <div className="ac-avatar-container">
                {renderTalkingAvatar()}
              </div>

              <div className="ac-controls-bar">
                <button
                  className={`ac-ctrl-btn ${!micEnabled ? 'off' : isListening ? 'listening' : ''}`}
                  onClick={() => setMicEnabled(!micEnabled)}
                  style={{
                    borderColor: micEnabled && isListening ? '#00ff41' : '',
                    boxShadow: micEnabled && isListening ? '0 0 10px rgba(0, 255, 65, 0.3)' : ''
                  }}
                  title={micEnabled ? 'Mute Microphone (Currently Auto-Listening)' : 'Unmute Microphone'}
                >
                  {!micEnabled ? <IoMicOffOutline className="off" /> : <IoMicOutline style={{ color: isListening ? '#00ff41' : '#fff' }} />}
                </button>

                <select
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value)}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff',
                    borderRadius: '20px',
                    padding: '0.4rem 0.8rem',
                    fontSize: '0.8rem',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                  title="Speech Recognition Language"
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-IN">Hinglish / English (IN)</option>
                  <option value="hi-IN">Hindi (हिन्दी)</option>
                  <option value="pa-IN">Punjabi (ਪੰਜਾਬੀ)</option>
                </select>

                <div className={`ac-speak-wave ${isSpeaking ? 'active' : ''}`}>
                  <div className="ac-speak-wave-bar"></div>
                  <div className="ac-speak-wave-bar"></div>
                  <div className="ac-speak-wave-bar"></div>
                  <div className="ac-speak-wave-bar"></div>
                </div>

                <button
                  className="ac-ctrl-btn hangup"
                  onClick={endCall}
                  title="End Call"
                >
                  <IoCloseCircleOutline />
                </button>
              </div>

              <div style={{ position: 'absolute', bottom: '6rem', width: '80%', maxWidth: '380px', zIndex: 10 }}>
                {errorMessage && (
                  <p style={{ color: '#f44336', fontSize: '.8rem', textAlign: 'center', margin: '0 0 .4rem' }}>{errorMessage}</p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleQuestionSubmit();
                  }}
                  className="ac-text-override-row"
                >
                  <input
                     type="text"
                     placeholder="Type a query if you can't speak..."
                     value={userInput}
                     onChange={(e) => setUserInput(e.target.value)}
                     disabled={apiLoading}
                  />
                  <button type="submit" disabled={apiLoading || !userInput.trim()}>
                    <IoSendOutline />
                  </button>
                </form>
              </div>
            </div>

            <div className="ac-whiteboard-panel">
              <div className="ac-whiteboard-header">
                <h3>
                  <IoDocumentTextOutline /> Live Lecture Whiteboard
                </h3>
                <span className="voice-status-pill" style={{ color: selectedMentor.accent, background: selectedMentor.accentGlow }}>
                  {selectedMentor.title}
                </span>
              </div>

              <div className={`ac-whiteboard-body ${selectedMentor.id}`}>
                <div className="ac-whiteboard-content">
                  {whiteboardData.map((item, idx) => {
                    if (item.type === 'heading') {
                      return <h4 key={idx} className="ac-wb-heading">{item.value}{item.isTyping && <span className="writing-cursor"></span>}</h4>;
                    }
                    if (item.type === 'code') {
                      return (
                        <pre key={idx} className="ac-wb-code">
                          {renderChalkCode(item.value, item.isTyping)}
                        </pre>
                      );
                    }
                    if (item.type === 'formula') {
                      return <div key={idx} className="ac-wb-formula">{item.value}{item.isTyping && <span className="writing-cursor"></span>}</div>;
                    }
                    if (item.type === 'array') {
                      return (
                        <div key={idx} className="ac-wb-array-container">
                          {item.value.map((val, bIdx) => (
                            <div key={bIdx} className="ac-wb-array-box highlight">
                              {val}
                            </div>
                          ))}
                          {item.isTyping && <span className="writing-cursor" style={{ alignSelf: 'center' }}></span>}
                        </div>
                      );
                    }
                    return <p key={idx} className="ac-wb-text">{item.value}{item.isTyping && <span className="writing-cursor"></span>}</p>;
                  })}
                  <div ref={whiteboardEndRef} />
                </div>
              </div>
            </div>
          </motion.div>
      </AnimatePresence>
    </div>
  );
}
