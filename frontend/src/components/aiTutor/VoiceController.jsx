import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent } from 'livekit-client';
import {
  IoMicOutline, IoMicOffOutline, IoVolumeHighOutline,
  IoStopCircleOutline, IoRadioOutline,
} from 'react-icons/io5';
import { getTutorVoiceStatus, interruptTutorVoice, mintTutorVoiceToken } from '../../services/aiTutorApi';

export default function VoiceController({
  token,
  sessionId,
  language,
  isGenerating,
  latestReplyText,
  onTranscriptReady,
  onBargeInAbort,
  onLiveKitDataPacket,
}) {
  const [voiceCaps, setVoiceCaps] = useState({ primary_transport: 'browser_fallback', livekit_configured: false });
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceStatusText, setVoiceStatusText] = useState('Voice Ready');
  const [autoSpeak, setAutoSpeak] = useState(true);

  const recognitionRef = useRef(null);
  const roomRef = useRef(null);
  const lastSpokenRef = useRef('');

  useEffect(() => {
    if (!token) return;
    getTutorVoiceStatus(token)
      .then((caps) => setVoiceCaps(caps || { primary_transport: 'browser_fallback' }))
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
      window.speechSynthesis?.cancel();
      if (roomRef.current) {
        roomRef.current.disconnect().catch(() => {});
      }
    };
  }, []);

  // Auto-speak tutor reply when autoSpeak is enabled (with clean speech normalization)
  useEffect(() => {
    if (!autoSpeak || !latestReplyText || latestReplyText === lastSpokenRef.current) return;
    if (voiceCaps.livekit_configured && roomRef.current) return; // LiveKit handles audio track directly

    lastSpokenRef.current = latestReplyText;
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(latestReplyText.replace(/[*_`#]/g, ''));
    utter.lang = language === 'hindi' ? 'hi-IN' : 'en-IN';
    utter.rate = 1.02;
    utter.onstart = () => {
      setSpeaking(true);
      setVoiceStatusText('Tutor speaking — tap Interrupt anytime');
    };
    utter.onend = () => {
      setSpeaking(false);
      setVoiceStatusText('Voice Ready');
    };
    utter.onerror = () => {
      setSpeaking(false);
    };
    window.speechSynthesis.speak(utter);
  }, [latestReplyText, autoSpeak, language, voiceCaps.livekit_configured]);

  const handleInterrupt = async () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    onBargeInAbort?.();
    setVoiceStatusText('Interrupted — listening for your doubt');
    if (token && sessionId) {
      interruptTutorVoice(token, sessionId).catch(() => {});
    }
  };

  const connectLiveKitIfAvailable = async () => {
    if (!token || roomRef.current) return false;
    try {
      const tkRes = await mintTutorVoiceToken(token, sessionId || 'default');
      if (!tkRes.configured || !tkRes.token || !tkRes.serverUrl) return false;

      const room = new Room({ adaptiveStream: true });
      room.on(RoomEvent.DataReceived, (payload) => {
        try {
          const decoded = JSON.parse(new TextDecoder().decode(payload));
          onLiveKitDataPacket?.(decoded);
        } catch {
          // ignore non-JSON data packet
        }
      });
      await room.connect(tkRes.serverUrl, tkRes.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      roomRef.current = room;
      setVoiceStatusText(`LiveKit WebRTC connected (${tkRes.roomName})`);
      return true;
    } catch {
      return false;
    }
  };

  const toggleMic = async () => {
    if (speaking || isGenerating) {
      await handleInterrupt();
    }

    if (listening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stop error
        }
      }
      if (roomRef.current) {
        await roomRef.current.localParticipant.setMicrophoneEnabled(false).catch(() => {});
      }
      setListening(false);
      setVoiceStatusText('Voice Ready');
      return;
    }

    if (voiceCaps.livekit_configured) {
      const ok = await connectLiveKitIfAvailable();
      if (ok) {
        setListening(true);
        return;
      }
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceStatusText('Speech recognition unsupported in this browser; please type below.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = language === 'hindi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';

    rec.onstart = () => {
      setListening(true);
      setLiveTranscript('');
      setVoiceStatusText('Listening... speak in English, Hindi, or Hinglish');
    };
    rec.onresult = (event) => {
      const txt = Array.from(event.results).map((r) => r[0]?.transcript || '').join(' ').trim();
      finalText = txt;
      setLiveTranscript(txt);
    };
    rec.onerror = (ev) => {
      setListening(false);
      setVoiceStatusText(`Mic error: ${ev.error || 'unavailable'}`);
    };
    rec.onend = () => {
      setListening(false);
      if (finalText.trim()) {
        setVoiceStatusText('Sending spoken question...');
        onTranscriptReady?.(finalText.trim());
      } else {
        setVoiceStatusText('Voice Ready');
      }
    };

    recognitionRef.current = rec;
    rec.start();
  };

  return (
    <div className="ait-voice-bar">
      <div className="ait-voice-left">
        <button
          type="button"
          className={`ait-mic-btn ${listening ? 'listening' : ''}`}
          onClick={toggleMic}
        >
          {listening ? <IoMicOffOutline /> : <IoMicOutline />}
          <span>{listening ? 'Stop Mic' : 'Speak'}</span>
        </button>

        {(speaking || isGenerating) && (
          <button type="button" className="ait-barge-btn" onClick={handleInterrupt}>
            <IoStopCircleOutline />
            <span>Stop & Interrupt</span>
          </button>
        )}

        <label className="ait-autospeak-toggle">
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => {
              setAutoSpeak(e.target.checked);
              if (!e.target.checked) window.speechSynthesis?.cancel();
            }}
          />
          <IoVolumeHighOutline />
          <span>Voice Out</span>
        </label>
      </div>

      <div className="ait-voice-status">
        <span className="ait-transport-pill">
          <IoRadioOutline /> {voiceCaps.livekit_configured ? 'LiveKit WebRTC' : 'Speech + SSE'}
        </span>
        <span className="ait-voice-msg">{liveTranscript || voiceStatusText}</span>
      </div>
    </div>
  );
}
