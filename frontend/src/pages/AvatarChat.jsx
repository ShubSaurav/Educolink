import { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IoMicOutline,
  IoMicOffOutline,
  IoChevronBack,
  IoSendOutline,
  IoVolumeHighOutline,
  IoDownloadOutline,
  IoSparkles,
  IoCheckmarkCircleOutline,
  IoCopyOutline,
  IoSchoolOutline,
  IoRefreshOutline,
  IoRadioOutline,
  IoStopOutline,
  IoLanguageOutline,
  IoBookmarkOutline,
} from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import { askEducoAssist, saveAiGeneratedNote } from '../services/api';
import { generateSmartboardPDF } from '../utils/notesPdfGenerator';
import Avatar3DCanvas from '../components/avatar/Avatar3DCanvas';
import CartoonAvatar from '../components/avatar/CartoonAvatar';
import '../styles/alex-classroom.css';

// Initial welcome notes on the digital chalkboard
const INITIAL_WHITEBOARD_MD = `### 🎓 Welcome to Alex's Classroom
> 💡 Your personal 1-on-1 AI tutor for all classes & subjects. Ask any problem, concept, formula, or code!

#### 📌 How We Study Together:
- **Instant Speech & Text:** Just speak into your microphone or type your question below!
- **Automatic Language Detection:** Speak or type in English, Hinglish, or Hindi—I will automatically detect and respond in your language.
- **Active Dialogue:** Once we start chatting, ask follow-up questions freely!
- **Mid-Speech Interrupt:** Say *"Alex"* or click **"Stop & Speak"** at any point while I'm speaking, and I'll immediately stop and listen to you.
- **Visual Chalkboard:** Clean formulas, step-by-step notes, and key intuition appear in real-time.

💡 *Ready:* Click the microphone or type any question below!`;

/**
 * Normalizes text for clear, human-like speech synthesis.
 */
function cleanPronunciationForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]+`/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/[*_~#]/g, '')
    .replace(/["“”'‘’]/g, '')
    .replace(/\be\.g\./gi, 'for example')
    .replace(/\bi\.e\./gi, 'that is')
    .replace(/\betc\./gi, 'etcetera')
    .replace(/\bvs\./gi, 'versus')
    .replace(/\bapprox\./gi, 'approximately')
    .replace(/\b3rd\b/gi, 'third')
    .replace(/\b2nd\b/gi, 'second')
    .replace(/\b1st\b/gi, 'first')
    .replace(/F_AB\s*=\s*-?\s*F_BA/gi, 'Force A B equals negative Force B A')
    .replace(/[-*•]\s+/g, '')
    .replace(/;/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Multilingual & phonetic wake word detection for "Alex".
 */
const WAKE_WORD_REGEX = /\b(?:alex|alec|alix|alexa|alexis|alexi|aleks|alecks|elec|elix|alice|alakh|alak|alax|lex|elx|allix|olex|olix|elects|relax)\b|(?:\b|_)(?:एलेक्स|अलैक्स|एलेक|एलेक्सा|अलेक्स|अलख)(?:\b|_)/i;

export function containsWakeWord(text) {
  if (!text) return false;
  const lower = String(text).toLowerCase().trim();
  return (
    lower.includes('alex') ||
    lower.includes('alakh') ||
    lower.includes('alax') ||
    lower.includes('alec') ||
    lower.includes('aleks') ||
    lower.includes('elix') ||
    lower.includes('एलेक्स') ||
    lower.includes('अलैक्स') ||
    lower.includes('अलेक्स') ||
    lower.includes('अलख') ||
    WAKE_WORD_REGEX.test(lower)
  );
}

/**
 * Strips the wake word and conversational prefixes.
 */
export function stripWakeWord(text) {
  if (!text) return '';
  const pattern = /(?:\b|^)(?:hey|hello|hi|ok|okay|sun[io]e?|arre?|namaste|professor|prof|mr\.?|teacher|bhai|sir)?\s*(?:alex|alec|alix|alexa|alexis|alexi|aleks|alecks|elec|elix|alice|alakh|alak|alax|lex|elx|allix|olex|olix|elects|relax|एलेक्स|अलैक्स|एलेक|एलेक्सा|अलेक्स|अलख)\s*(?:sir|bhai|ji|bro|teacher|please)?(?:\b|$)/gi;
  let cleaned = String(text).replace(pattern, ' ');
  cleaned = cleaned.replace(/^\s*(?:can you tell me|can you explain|tell me|please explain|explain to me|kripya batayein|bataiye|samjhaiye|batao|kya aap)\s+/i, '');
  return cleaned.replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/g, '').trim();
}

/**
 * Automatically detects whether text is Hindi, Hinglish, or English.
 */
export function detectLanguageFromText(text) {
  if (!text) return 'en-IN';
  const str = String(text).trim();

  // 1. If text contains Devanagari characters, it's Hindi
  if (/[\u0900-\u097F]/.test(str)) {
    return 'hi-IN';
  }

  // 2. If text contains common Romanized Hindi/Hinglish keywords
  const hinglishKeywords = /\b(?:kya|kaise|kaun|kyun|kyu|kab|kahan|kaha|batao|bataiye|samjhao|samjhaiye|hota|hoti|hote|hain|hai|tha|thi|the|hoga|hogi|hoge|mujhe|mera|meri|mere|humara|humari|aap|aapka|tum|tumhara|tera|teri|nahi|haan|bhai|yaar|padhao|sikhao|achha|thik|kripya|ek|do|teen|aur|lekin|par|wala|wali|wale)\b/i;
  if (hinglishKeywords.test(str)) {
    return 'en-IN';
  }

  // 3. Otherwise standard English
  return 'en-US';
}

/**
 * Finds the clearest, natural human voice available in the browser.
 */
function findBestVoice(allVoices, lang) {
  if (!allVoices || !allVoices.length) return null;
  const roboticVoices = [
    'alex', 'fred', 'victoria', 'albert', 'bruce', 'ralph',
    'bad news', 'bells', 'cellos', 'pipe organ', 'trinoids',
    'zarvox', 'whisper', 'junior', 'deranged', 'hysterical',
    'bahh', 'boing', 'bubbles'
  ];

  const pool = allVoices.filter((v) => !roboticVoices.includes(v.name.toLowerCase()));
  const voicePool = pool.length > 0 ? pool : allVoices;

  const isHindiOrHinglish = lang.startsWith('hi') || lang === 'en-IN';
  if (isHindiOrHinglish) {
    const rishi = voicePool.find((v) => v.name.includes('Rishi'));
    if (rishi) return rishi;
    const lekha = voicePool.find((v) => v.name.includes('Lekha'));
    if (lekha) return lekha;
    const googleIn = voicePool.find((v) => v.lang === 'hi-IN' || v.lang === 'en-IN' || v.name.includes('हिन्दी'));
    if (googleIn) return googleIn;
  }

  const samanthaEnhanced = voicePool.find(
    (v) => v.name.toLowerCase().includes('samantha') && (v.name.includes('Enhanced') || v.name.includes('Premium'))
  );
  if (samanthaEnhanced) return samanthaEnhanced;

  const samantha = voicePool.find((v) => v.name.toLowerCase().includes('samantha'));
  if (samantha) return samantha;

  const ava = voicePool.find((v) => v.name.toLowerCase().includes('ava'));
  if (ava) return ava;

  const daniel = voicePool.find((v) => v.name.toLowerCase().includes('daniel'));
  if (daniel) return daniel;

  const enVoice = voicePool.find((v) => v.lang.startsWith('en'));
  return enVoice || voicePool[0];
}

/**
 * Converts structured whiteboard JSON into markdown notes.
 */
function convertWhiteboardJsonToMarkdown(obj) {
  const args = obj.args || obj;
  let md = '';
  if (args.topic) {
    md += `### 📌 ${args.topic}\n\n`;
  }
  if (args.summary) {
    md += `> 💡 ${args.summary}\n\n`;
  }
  if (Array.isArray(args.key_points) && args.key_points.length > 0) {
    md += `#### 📝 Key Highlights:\n` + args.key_points.map((p) => `- ${p}`).join('\n') + '\n\n';
  }
  if (args.formula_or_diagram) {
    md += `#### 📐 Formula / Code / Diagram:\n\`\`\`\n${args.formula_or_diagram}\n\`\`\`\n\n`;
  }
  if (args.pro_tip) {
    md += `⚠️ **Pro-Tip:** ${args.pro_tip}\n\n`;
  }
  if (args.follow_up_question) {
    md += `💡 *Check:* ${args.follow_up_question}\n`;
  }
  return md.trim();
}

/**
 * Parses tutor response into spoken dialogue, whiteboard markdown, and gesture.
 */
export function parseAvatarResponse(rawText) {
  const text = String(rawText || '').trim();

  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed.name === 'update_whiteboard' || parsed.args) {
        const md = convertWhiteboardJsonToMarkdown(parsed);
        const action = parsed.args?.avatar_gesture || parsed.avatar_gesture || 'explaining';
        return {
          speech: parsed.speech || parsed.spoken_dialogue || 'Maine board par notes likh diye hain, dekhiye!',
          whiteboard: md,
          action,
        };
      }
      if (parsed.whiteboard_notes) {
        return {
          speech: parsed.spoken_dialogue || parsed.speech || '',
          whiteboard: convertWhiteboardJsonToMarkdown(parsed.whiteboard_notes),
          action: parsed.avatar_gesture || parsed.action || 'explaining',
        };
      }
    } catch {}
  }

  const speechMatch = text.match(/<speech>([\s\S]*?)<\/speech>/i);
  const whiteboardMatch = text.match(/<whiteboard>([\s\S]*?)<\/whiteboard>/i);
  const actionMatch = text.match(/<avatar_action>([\s\S]*?)<\/avatar_action>/i);

  let speech = speechMatch ? speechMatch[1].trim() : '';
  let whiteboardRaw = whiteboardMatch ? whiteboardMatch[1].trim() : '';
  let action = actionMatch ? actionMatch[1].trim().replace(/[\[\]]/g, '') : 'explaining';

  let whiteboardMd = whiteboardRaw;
  if (whiteboardRaw.startsWith('{') && whiteboardRaw.endsWith('}')) {
    try {
      const wbJson = JSON.parse(whiteboardRaw);
      whiteboardMd = convertWhiteboardJsonToMarkdown(wbJson);
    } catch {}
  }

  if (!speech && !whiteboardMd) {
    speech = text.replace(/\[.*?\]/g, '').replace(/```[\s\S]*?```/g, '').replace(/[`*#_~]/g, '').trim();
    whiteboardMd = text.replace(/\[.*?\]/g, '').trim();
  }

  return {
    speech: speech || 'Let us explore this concept together.',
    whiteboard: whiteboardMd || INITIAL_WHITEBOARD_MD,
    action: action || 'explaining',
  };
}

export default function AvatarChat() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  // Avatar Reference
  const avatarRef = useRef(null);

  // Core States
  const [micEnabled, setMicEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentAction, setCurrentAction] = useState('warm_greeting');
  const [whiteboardMarkdown, setWhiteboardMarkdown] = useState(INITIAL_WHITEBOARD_MD);
  const [spokenSubtitle, setSpokenSubtitle] = useState('Hey there! I am Alex. Ask any problem or concept!');

  // 3-State Machine: "SLEEPING" | "LISTENING" | "SPEAKING"
  const [alexState, setAlexState] = useState('SLEEPING');
  const alexStateRef = useRef('SLEEPING');

  // Wake-word & Active session window (false = seamless hands-free speech)
  const [wakeWordRequired, setWakeWordRequired] = useState(false);
  const [isListeningForCommand, setIsListeningForCommand] = useState(false);
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState(0);
  const [liveInterim, setLiveInterim] = useState('');

  // Avatar Style Mode: 'cartoon' (Default) | '3d'
  const [avatarStyle, setAvatarStyle] = useState('cartoon');

  // Grade Level & Language (Auto-detected)
  const [classLevel, setClassLevel] = useState('All Classes (Universal)');
  const [speechLang, setSpeechLang] = useState('en-IN');

  // User input & UI states
  const [userInput, setUserInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [copiedCodeIdx, setCopiedCodeIdx] = useState(null);
  const [allNotesCopied, setAllNotesCopied] = useState(false);
  const [isSavingToNotes, setIsSavingToNotes] = useState(false);
  const [saveNotesSuccess, setSaveNotesSuccess] = useState(false);
  const [lastUserTopic, setLastUserTopic] = useState('');
  const [hasActiveLesson, setHasActiveLesson] = useState(false);
  const [saveNotesNotice, setSaveNotesNotice] = useState('');

  // Synchronized Refs to avoid React closure staleness
  const micEnabledRef = useRef(micEnabled);
  const isSpeakingRef = useRef(isSpeaking);
  const apiLoadingRef = useRef(apiLoading);
  const wakeWordRequiredRef = useRef(wakeWordRequired);
  const isListeningForCommandRef = useRef(isListeningForCommand);
  const speechLangRef = useRef(speechLang);
  const isListeningRef = useRef(isListening);
  const shouldListenRef = useRef(true);
  const isStartingRef = useRef(false);

  const recognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const deactiveTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const whiteboardScrollRef = useRef(null);
  const ttsAbortController = useRef(false);
  const interimSpeechTimerRef = useRef(null);
  const lastProcessedTranscriptRef = useRef('');
  const lastProcessedTimeRef = useRef(0);
  const audioStreamRef = useRef(null);
  const handleUserSpeechRef = useRef(null);
  const handleInterruptAlexRef = useRef(null);

  useEffect(() => { micEnabledRef.current = micEnabled; }, [micEnabled]);
  useEffect(() => { isSpeakingRef.current = isSpeaking; }, [isSpeaking]);
  useEffect(() => { apiLoadingRef.current = apiLoading; }, [apiLoading]);
  useEffect(() => { wakeWordRequiredRef.current = wakeWordRequired; }, [wakeWordRequired]);
  useEffect(() => { isListeningRef.current = isListening; }, [isListening]);
  useEffect(() => {
    alexStateRef.current = alexState;
    const isAct = alexState === 'LISTENING';
    setIsListeningForCommand(isAct);
    isListeningForCommandRef.current = isAct;
  }, [alexState]);
  useEffect(() => { speechLangRef.current = speechLang; }, [speechLang]);

  // Web Speech API
  const getSpeechRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

  // 5-Second Active Window Timer
  const start5SecDeactivationTimer = useCallback(() => {
    if (deactiveTimerRef.current) clearTimeout(deactiveTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    setAlexState('LISTENING');
    alexStateRef.current = 'LISTENING';
    setIsListeningForCommand(true);
    isListeningForCommandRef.current = true;
    setSessionSecondsLeft(5);

    countdownIntervalRef.current = setInterval(() => {
      setSessionSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    deactiveTimerRef.current = setTimeout(() => {
      setAlexState('SLEEPING');
      alexStateRef.current = 'SLEEPING';
      setIsListeningForCommand(false);
      isListeningForCommandRef.current = false;
      setSessionSecondsLeft(0);
      setSpokenSubtitle('(Alex is ready — Speak or type your question)');
    }, 5000);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (deactiveTimerRef.current) clearTimeout(deactiveTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      if (interimSpeechTimerRef.current) clearTimeout(interimSpeechTimerRef.current);
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (audioStreamRef.current) {
        try {
          audioStreamRef.current.getTracks().forEach((t) => t.stop());
        } catch {}
      }
    };
  }, []);

  // AI Speech Synthesis with Auto Language Voice Selection
  const triggerAISpeech = useCallback((speechText, onEndCallback = null) => {
    if (!speechText || !window.speechSynthesis) {
      if (onEndCallback) onEndCallback();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      ttsAbortController.current = false;

      const cleanText = cleanPronunciationForSpeech(speechText);
      if (!cleanText) {
        if (onEndCallback) onEndCallback();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const allVoices = window.speechSynthesis.getVoices();

      // Automatically determine best voice based on language of the response
      const autoLang = detectLanguageFromText(speechText) || speechLangRef.current || 'en-IN';
      const best = findBestVoice(allVoices, autoLang);
      if (best) utterance.voice = best;
      if (autoLang.startsWith('hi')) {
        utterance.lang = 'hi-IN';
      } else if (autoLang === 'en-IN') {
        utterance.lang = 'en-IN';
      } else {
        utterance.lang = 'en-US';
      }

      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        setAlexState('SPEAKING');
        alexStateRef.current = 'SPEAKING';
        if (deactiveTimerRef.current) clearTimeout(deactiveTimerRef.current);
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        setSessionSecondsLeft(0);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (onEndCallback) onEndCallback();
        start5SecDeactivationTimer();
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (onEndCallback) onEndCallback();
        start5SecDeactivationTimer();
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('TTS error:', err);
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      if (onEndCallback) onEndCallback();
      start5SecDeactivationTimer();
    }
  }, [start5SecDeactivationTimer]);

  // Mid-Speech Interruption (Barge-in)
  const handleInterruptAlex = useCallback(() => {
    ttsAbortController.current = true;
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    isSpeakingRef.current = false;
    setAlexState('LISTENING');
    alexStateRef.current = 'LISTENING';
    setSpokenSubtitle('Haanji, boliye! Main sun raha hoon.');
    start5SecDeactivationTimer();
  }, [start5SecDeactivationTimer]);

  useEffect(() => {
    handleInterruptAlexRef.current = handleInterruptAlex;
  }, [handleInterruptAlex]);

  // Ask AI
  const handleUserSpeech = useCallback(async (rawQuery) => {
    if (!rawQuery || !rawQuery.trim() || apiLoadingRef.current) return;

    try {
      setApiLoading(true);
      apiLoadingRef.current = true;
      setAlexState('SPEAKING');
      alexStateRef.current = 'SPEAKING';

      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (deactiveTimerRef.current) clearTimeout(deactiveTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

      setLastUserTopic(rawQuery.trim());
      setHasActiveLesson(true);

      // Automatically detect language from user's spoken or typed query
      const autoLang = detectLanguageFromText(rawQuery);
      setSpeechLang(autoLang);
      speechLangRef.current = autoLang;

      const promptContext = `[CLASS LEVEL: ${classLevel}] [LANGUAGE: auto (detected: ${autoLang})] [QUESTION: ${rawQuery.trim()}]`;
      const response = await askEducoAssist(promptContext, token);

      const answer = response?.answer || response?.message || 'Maine board par notes update kar diye hain!';
      const parsed = parseAvatarResponse(answer);

      setWhiteboardMarkdown(parsed.whiteboard);
      setSpokenSubtitle(parsed.speech);
      setCurrentAction(parsed.action || 'explaining');
      avatarRef.current?.playAnimation(parsed.action || 'explaining');

      triggerAISpeech(parsed.speech, () => {
        setApiLoading(false);
        apiLoadingRef.current = false;
      });
    } catch (err) {
      console.error('Error in tutor query:', err);
      setSpokenSubtitle('Arre, ek chhota sa network issue aaya. Ek baar dobara poochhiye!');
      triggerAISpeech('Arre, ek chhota sa network issue aaya. Ek baar dobara poochhiye!', () => {
        setApiLoading(false);
        apiLoadingRef.current = false;
      });
    } finally {
      setApiLoading(false);
      apiLoadingRef.current = false;
    }
  }, [classLevel, token, triggerAISpeech]);

  useEffect(() => {
    handleUserSpeechRef.current = handleUserSpeech;
  }, [handleUserSpeech]);

  // Continuous Speech Recognition Loop
  const startListeningLoop = useCallback(() => {
    const SpeechRec = getSpeechRecognition();
    if (!SpeechRec || !shouldListenRef.current || isStartingRef.current) return;

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
        recognitionRef.current = null;
      }

      isStartingRef.current = true;
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = speechLangRef.current || 'en-IN';

      rec.onstart = () => {
        isStartingRef.current = false;
        setIsListening(true);
      };

      rec.onresult = (event) => {
        let interimText = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += transcript + ' ';
          } else {
            interimText += transcript;
          }
        }

        const currentInterim = interimText.trim();
        if (currentInterim) {
          setLiveInterim(currentInterim);
        }

        // Check if user is interrupting mid-speech
        if (isSpeakingRef.current && containsWakeWord(currentInterim || finalText)) {
          handleInterruptAlexRef.current?.();
          return;
        }

        // Check speech
        const speechChunk = (finalText || currentInterim).trim();
        if (!speechChunk) return;

        const hasWake = containsWakeWord(speechChunk);
        const isActiveSession = isListeningForCommandRef.current;
        const reqWake = wakeWordRequiredRef.current;

        if (hasWake || isActiveSession || !reqWake) {
          if (interimSpeechTimerRef.current) clearTimeout(interimSpeechTimerRef.current);

          interimSpeechTimerRef.current = setTimeout(() => {
            const now = Date.now();
            const cleanQuery = stripWakeWord(speechChunk);

            if (
              cleanQuery &&
              cleanQuery.length > 2 &&
              (cleanQuery !== lastProcessedTranscriptRef.current || now - lastProcessedTimeRef.current > 3000)
            ) {
              lastProcessedTranscriptRef.current = cleanQuery;
              lastProcessedTimeRef.current = now;
              setLiveInterim('');
              handleUserSpeechRef.current?.(cleanQuery);
            } else if (hasWake && (!cleanQuery || cleanQuery.length <= 2)) {
              handleInterruptAlexRef.current?.();
            }
          }, 600);
        }
      };

      rec.onerror = (e) => {
        isStartingRef.current = false;
        if (e.error !== 'no-speech' && e.error !== 'aborted') {
          console.warn('Speech recognition status:', e.error);
        }
      };

      rec.onend = () => {
        isStartingRef.current = false;
        setIsListening(false);
        if (shouldListenRef.current && micEnabledRef.current && !apiLoadingRef.current) {
          if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            startListeningLoop();
          }, 300);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err) {
      isStartingRef.current = false;
      if (shouldListenRef.current && micEnabledRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          startListeningLoop();
        }, 500);
      }
    }
  }, []);

  // Stop listening cleanly
  const stopListeningLoop = useCallback(() => {
    shouldListenRef.current = false;
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // Request Microphone Access on Mount
  const initMicrophone = useCallback(async () => {
    try {
      shouldListenRef.current = true;
      if (!audioStreamRef.current || !audioStreamRef.current.active) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        audioStreamRef.current = stream;
      }
      setMicEnabled(true);
      micEnabledRef.current = true;
      startListeningLoop();
    } catch (err) {
      console.warn('Microphone activation note:', err);
    }
  }, [startListeningLoop]);

  // Mount effect only
  useEffect(() => {
    initMicrophone();
    const handleFirstTap = () => {
      if (!isListeningRef.current && micEnabledRef.current) {
        initMicrophone();
      }
    };
    window.addEventListener('click', handleFirstTap, { once: true });
    window.addEventListener('keydown', handleFirstTap, { once: true });
    return () => {
      window.removeEventListener('click', handleFirstTap);
      window.removeEventListener('keydown', handleFirstTap);
      stopListeningLoop();
    };
  }, [initMicrophone, stopListeningLoop]);

  // Initial welcome greeting
  useEffect(() => {
    const timer = setTimeout(() => {
      triggerAISpeech('Hey! I am Alex. Ask any problem or concept in English, Hinglish, or Hindi!');
    }, 700);
    return () => clearTimeout(timer);
  }, [triggerAISpeech]);

  // Whiteboard auto-scroll
  useEffect(() => {
    if (whiteboardScrollRef.current) {
      whiteboardScrollRef.current.scrollTop = 0;
    }
  }, [whiteboardMarkdown]);

  // Send typed query
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!userInput.trim() || apiLoading) return;
    const query = userInput.trim();
    setUserInput('');
    handleUserSpeech(query);
  };

  // Toggle mic
  const handleToggleMic = () => {
    if (micEnabled) {
      setMicEnabled(false);
      micEnabledRef.current = false;
      stopListeningLoop();
    } else {
      setMicEnabled(true);
      micEnabledRef.current = true;
      initMicrophone();
    }
  };

  // Copy Code to Clipboard
  const handleCopyCode = (code, idx) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeIdx(idx);
    setTimeout(() => setCopiedCodeIdx(null), 2000);
  };

  // Copy All Notes
  const handleCopyAllNotes = () => {
    navigator.clipboard.writeText(whiteboardMarkdown);
    setAllNotesCopied(true);
    setTimeout(() => setAllNotesCopied(false), 2000);
  };

  // Clear Whiteboard
  const handleClearBoard = () => {
    setWhiteboardMarkdown('### 📌 Fresh Study Session\n\n> 💡 Ask a new concept to populate notes!');
  };

  // Helper to extract clean chat topic for notes
  const getCleanChatTopic = () => {
    // 1. Check whiteboard markdown for first meaningful topic heading
    if (whiteboardMarkdown && whiteboardMarkdown !== INITIAL_WHITEBOARD_MD) {
      const lines = whiteboardMarkdown.split('\n');
      for (const line of lines) {
        const match = line.match(/^#{1,3}\s+(.+)$/);
        if (match) {
          const raw = match[1]
            .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
            .replace(/[*#_`]/g, '')
            .trim();
          if (
            raw &&
            !raw.toLowerCase().includes('welcome to alex') &&
            !raw.toLowerCase().includes('fresh study session') &&
            raw.length >= 3
          ) {
            return raw;
          }
        }
      }
    }

    // 2. Fall back to user's question
    if (lastUserTopic) {
      const cleaned = lastUserTopic
        .replace(/^(alex|alex,|bhai|sir|please|batao|samjhao|kya hai|what is|explain)\s+/gi, '')
        .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
        .replace(/[?.,!]/g, '')
        .trim();
      if (cleaned.length >= 3) {
        return cleaned
          .split(' ')
          .slice(0, 6)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
      }
    }

    return 'Lecture Notes';
  };

  // Download Notes as formatted PDF (named according to chat topic)
  const handleDownloadNotes = () => {
    try {
      const topic = getCleanChatTopic();
      const doc = generateSmartboardPDF(whiteboardMarkdown, {
        title: `${topic} • Lecture Notes`,
        classLevel,
      });
      const safeFileName = topic
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/(^_+|_+$)/g, '')
        .slice(0, 40) || 'Lecture';
      doc.save(`${safeFileName}_Notes.pdf`);
    } catch (err) {
      console.error('Failed to export PDF:', err);
    }
  };

  // Save Notes to Notes Module ('AI Generated Notes' folder, strictly upon user action)
  const handleSaveToNotes = async () => {
    if (isSavingToNotes) return;

    // Guard: Only save if user has asked a question or active lesson exists
    if (!hasActiveLesson && whiteboardMarkdown === INITIAL_WHITEBOARD_MD) {
      setSaveNotesNotice("Pehle Alex se koi question poochhiye! Notes us chat ke topic ke name se save honge.");
      setTimeout(() => setSaveNotesNotice(''), 4000);
      return;
    }

    try {
      setIsSavingToNotes(true);
      const topic = getCleanChatTopic();
      const doc = generateSmartboardPDF(whiteboardMarkdown, {
        title: `${topic} • Lecture Notes`,
        classLevel,
      });
      const pdfBlob = doc.output('blob');

      await saveAiGeneratedNote({
        title: `${topic} - Notes`,
        markdown: whiteboardMarkdown,
        pdfBlob,
      });

      setSaveNotesSuccess(true);
      setSaveNotesNotice(`Saved "${topic}" to AI Generated Notes folder!`);
      setTimeout(() => {
        setSaveNotesSuccess(false);
        setSaveNotesNotice('');
      }, 4000);
    } catch (err) {
      console.error('Failed to save to Notes Hub:', err);
      setSaveNotesNotice("Note save karne me issue aaya. Dobara try kijiye.");
      setTimeout(() => setSaveNotesNotice(''), 3500);
    } finally {
      setIsSavingToNotes(false);
    }
  };

  // Leave Classroom
  const handleLeaveSession = () => {
    ttsAbortController.current = true;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    stopListeningLoop();
    navigate('/educoassist');
  };

  // Render Whiteboard Sections
  const renderWhiteboardSections = (markdownText) => {
    const lines = String(markdownText || '').split('\n');
    const sections = [];
    let currentCodeBlock = null;
    let codeLanguage = '';
    let codeIndex = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.trim().startsWith('```')) {
        if (currentCodeBlock === null) {
          codeLanguage = line.trim().replace('```', '') || 'code';
          currentCodeBlock = [];
        } else {
          const codeString = currentCodeBlock.join('\n');
          const idx = codeIndex++;
          sections.push(
            <div key={`code-${idx}`} className="alex-code-block">
              <div className="alex-code-topbar">
                <span className="alex-code-tag">{codeLanguage}</span>
                <button
                  className="alex-code-copy"
                  onClick={() => handleCopyCode(codeString, idx)}
                  type="button"
                >
                  {copiedCodeIdx === idx ? <IoCheckmarkCircleOutline style={{ color: '#10b981' }} /> : <IoCopyOutline />}
                  {copiedCodeIdx === idx ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="alex-code-content">
                <code>{codeString}</code>
              </pre>
            </div>
          );
          currentCodeBlock = null;
        }
        continue;
      }

      if (currentCodeBlock !== null) {
        currentCodeBlock.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) continue;

      if (trimmed.startsWith('### ') || trimmed.startsWith('📌')) {
        const cleanTitle = trimmed
          .replace(/^(?:###\s*|\s*📌\s*)+/, '')
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/^\[(.*?)\]$/, '$1')
          .trim();
        sections.push(
          <div key={`h3-${i}`} className="alex-card-topic">
            <span className="alex-card-topic-icon">📌</span>
            <h3 className="alex-card-topic-title">{cleanTitle}</h3>
          </div>
        );
      } else if (trimmed.startsWith('#### ')) {
        sections.push(
          <h4 key={`h4-${i}`} className="alex-card-subheading">
            {trimmed.replace(/^####\s*/, '')}
          </h4>
        );
      } else if (trimmed.startsWith('> ')) {
        sections.push(
          <div key={`quote-${i}`} className="alex-card-intuition">
            <div className="alex-card-intuition-bar" />
            <p className="alex-card-intuition-text">{trimmed.replace(/^>\s*/, '')}</p>
          </div>
        );
      } else if (trimmed.startsWith('💡') || trimmed.startsWith('⚠️') || trimmed.includes('*Check:*') || trimmed.includes('*Tip:*')) {
        sections.push(
          <div key={`tip-${i}`} className="alex-card-tip">
            <div className="alex-card-tip-icon">💡</div>
            <div className="alex-card-tip-body">
              <strong>Understanding Check & Key Tip:</strong>
              <p>{trimmed.replace(/^[💡⚠️]\s*(?:\*(?:Check|Tip):\*|Tip:|Check:)?\s*/i, '')}</p>
            </div>
          </div>
        );
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || /^\d+\.\s/.test(trimmed)) {
        const cleanBullet = trimmed.replace(/^[-*]\s+|\d+\.\s+/, '');
        sections.push(
          <div key={`bullet-${i}`} className="alex-bullet-row">
            <div className="alex-bullet-dot" />
            <div
              className="alex-bullet-content"
              dangerouslySetInnerHTML={{
                __html: cleanBullet
                  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                  .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>'),
              }}
            />
          </div>
        );
      } else {
        sections.push(
          <p
            key={`p-${i}`}
            className="alex-board-paragraph"
            dangerouslySetInnerHTML={{
              __html: trimmed
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>'),
            }}
          />
        );
      }
    }

    return sections;
  };

  return (
    <div className="alex-classroom-root">
      {/* ── Top Classroom Header Bar ── */}
      <header className="alex-header-card">
        <div className="alex-header-left">
          <button
            className="alex-back-btn"
            onClick={handleLeaveSession}
            title="Return to EducoAssist"
            type="button"
          >
            <IoChevronBack /> EducoAssist
          </button>

          <div className="alex-brand-badge">
            <div className="alex-brand-avatar-mini">
              <img src="/alex_cartoon_avatar.jpg" alt="Alex" />
            </div>
            <div className="alex-brand-info">
              <span className="alex-brand-title">
                Professor Alex
              </span>
              <span className="alex-brand-sub">
                <span className="alex-brand-live-dot" /> 1-on-1 AI Tutor
              </span>
            </div>
          </div>
        </div>

        {/* Minimal Essential Controls: Class Level Selector */}
        <div className="alex-header-right">
          <div className="alex-select-pill" title="Class Level / Standard">
            <IoSchoolOutline style={{ color: '#574db3' }} />
            <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)}>
              <option value="All Classes (Universal)">All Classes & Subjects</option>
              <option value="school">Class 1 - 10 (Foundation)</option>
              <option value="exam">Class 11 - 12 (Board / JEE / NEET)</option>
              <option value="college">College & University</option>
            </select>
          </div>
        </div>
      </header>

      {/* ── Main 2-Column Classroom Stage ── */}
      <div className="alex-stage-grid">
        {/* Left Column: Professor Alex Studio Card */}
        <section className="alex-studio-card">
          {/* Top Status Bar with Stop & Speak button */}
          <div className="alex-studio-status-row">
            <div className={`alex-status-pill ${alexState.toLowerCase()}`}>
              {alexState === 'SPEAKING' ? (
                <>
                  <IoVolumeHighOutline style={{ color: '#574db3' }} />
                  <span>Alex is Explaining...</span>
                </>
              ) : alexState === 'LISTENING' ? (
                <>
                  <span className="alex-brand-live-dot" />
                  <span>Listening... ({sessionSecondsLeft}s active)</span>
                </>
              ) : apiLoading ? (
                <>
                  <IoSparkles style={{ color: '#d97706' }} />
                  <span>Preparing notes...</span>
                </>
              ) : (
                <>
                  <IoRadioOutline style={{ color: '#64748b' }} />
                  <span>Speak or click Mic</span>
                </>
              )}
            </div>

            {/* Mid-Speech Interrupt Button */}
            {isSpeaking && (
              <button
                type="button"
                className="alex-stop-speak-btn"
                onClick={handleInterruptAlex}
                title="Stop Alex from speaking and ask your doubt immediately"
              >
                <IoStopOutline /> Stop & Speak
              </button>
            )}
          </div>

          {/* Center Cartoon Avatar Showcase */}
          <div className="alex-avatar-box">
            <CartoonAvatar
              ref={avatarRef}
              isSpeaking={isSpeaking}
              alexState={alexState}
              action={currentAction}
              imageSrc="/alex_cartoon_avatar.jpg"
            />
          </div>

          {/* Spoken Dialogue & Live Transcript */}
          <div className={`alex-speech-bubble ${isSpeaking ? 'speaking' : ''}`}>
            {liveInterim && (
              <div className="alex-interim-tag">
                <IoMicOutline />
                <span>Heard: "{liveInterim}"</span>
              </div>
            )}
            <div className="alex-bubble-tag">
              <IoVolumeHighOutline />
              <span>Spoken Dialogue</span>
            </div>
            <p className="alex-bubble-text">{spokenSubtitle}</p>
          </div>

          {/* Tactile Voice & Text Command Dock */}
          <div className="alex-command-dock">
            <button
              type="button"
              className={`alex-mic-btn ${micEnabled ? 'active' : 'inactive'} ${micEnabled && isListening ? 'listening' : ''}`}
              onClick={handleToggleMic}
              title={micEnabled ? 'Microphone Active — Click to mute' : 'Microphone Muted — Click to activate'}
              aria-label={micEnabled ? 'Mute microphone' : 'Activate microphone'}
            >
              {micEnabled ? <IoMicOutline /> : <IoMicOffOutline />}
            </button>

            <form onSubmit={handleSendMessage} className="alex-chat-form">
              <input
                type="text"
                className="alex-chat-input"
                placeholder="Ask Alex any doubt or concept (e.g. 'Newton ka 3rd law kya hai?')..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={!userInput.trim() || apiLoading}
                className="alex-send-btn"
                title="Send Question"
              >
                <IoSendOutline />
              </button>
            </form>
          </div>

          {/* Quick Question Suggestion Pills */}
          <div className="alex-quick-chips">
            <button
              type="button"
              className="alex-chip"
              onClick={() => handleUserSpeech("Newton's 3rd Law of Motion")}
            >
              ⚡ Newton's 3rd Law
            </button>
            <button
              type="button"
              className="alex-chip"
              onClick={() => handleUserSpeech("Pythagoras Theorem formula and proof")}
            >
              📐 Pythagoras Theorem
            </button>
            <button
              type="button"
              className="alex-chip"
              onClick={() => handleUserSpeech("Binary Search algorithm step-by-step")}
            >
              💻 Binary Search
            </button>
          </div>
        </section>

        {/* Right Column: EducoLink Smart Blackboard */}
        <section className="alex-smartboard-card">
          <div className="alex-board-topbar">
            <div className="alex-board-heading centered">
              <span className="alex-board-title">Digital Smartboard</span>
            </div>

            <div className="alex-board-actions">
              <button
                className="alex-board-btn ghost"
                onClick={handleCopyAllNotes}
                title="Copy all notes to clipboard"
                type="button"
              >
                {allNotesCopied ? <IoCheckmarkCircleOutline style={{ color: '#34d399' }} /> : <IoCopyOutline />}
                <span>{allNotesCopied ? 'Copied!' : 'Copy Notes'}</span>
              </button>
              <button
                className="alex-board-btn ghost"
                onClick={handleClearBoard}
                title="Clear chalkboard"
                type="button"
              >
                <IoRefreshOutline /> Clear
              </button>
              <button
                className={`alex-board-btn indigo ${isSavingToNotes ? 'saving' : ''}`}
                onClick={handleSaveToNotes}
                disabled={isSavingToNotes}
                title="Save notes directly to Notes module under 'AI Generated Notes' folder"
                type="button"
              >
                {saveNotesSuccess ? (
                  <>
                    <IoCheckmarkCircleOutline style={{ color: '#34d399' }} />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <IoBookmarkOutline />
                    <span>{isSavingToNotes ? 'Saving...' : 'Save to Notes'}</span>
                  </>
                )}
              </button>
              <button
                className="alex-board-btn emerald"
                onClick={handleDownloadNotes}
                title="Download lecture notes as PDF"
                type="button"
              >
                <IoDownloadOutline /> Download PDF
              </button>
            </div>
          </div>

          {saveNotesNotice && (
            <div
              style={{
                background: saveNotesSuccess
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : 'linear-gradient(135deg, #574db3 0%, #4338ca 100%)',
                color: '#ffffff',
                padding: '0.45rem 1.2rem',
                fontSize: '0.82rem',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                zIndex: 8,
                animation: 'fadeIn 0.2s ease',
              }}
            >
              {saveNotesSuccess ? <IoCheckmarkCircleOutline style={{ fontSize: '1.05rem' }} /> : <IoBookmarkOutline style={{ fontSize: '1.05rem' }} />}
              <span>{saveNotesNotice}</span>
            </div>
          )}

          <div className="alex-board-canvas" ref={whiteboardScrollRef}>
            <div className="alex-board-content">
              {renderWhiteboardSections(whiteboardMarkdown)}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
