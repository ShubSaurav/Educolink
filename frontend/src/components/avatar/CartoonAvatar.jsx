import React, { forwardRef, useImperativeHandle, useState, useEffect } from 'react';

const CartoonAvatar = forwardRef(function CartoonAvatar(
  {
    isSpeaking = false,
    alexState = 'SLEEPING',
    action = 'explaining',
    accentColor = '#574db3',
    imageSrc = '/alex_cartoon_avatar.jpg',
  },
  ref
) {
  const [currentGesture, setCurrentGesture] = useState(action);

  useImperativeHandle(ref, () => ({
    playAnimation: (actionName) => {
      if (actionName) setCurrentGesture(actionName);
    },
  }));

  useEffect(() => {
    if (action) setCurrentGesture(action);
  }, [action]);

  const isListening = alexState === 'LISTENING';

  return (
    <div className={`alex-cartoon-stage ${isSpeaking ? 'speaking' : ''} ${isListening ? 'listening' : ''}`}>
      {/* Ambient Lighting Halo */}
      <div
        className="alex-cartoon-glow"
        style={{
          background: isSpeaking
            ? 'radial-gradient(circle, rgba(87, 77, 179, 0.45) 0%, rgba(99, 102, 241, 0.25) 45%, transparent 70%)'
            : isListening
            ? 'radial-gradient(circle, rgba(16, 185, 129, 0.45) 0%, rgba(52, 211, 153, 0.22) 45%, transparent 70%)'
            : 'radial-gradient(circle, rgba(87, 77, 179, 0.2) 0%, transparent 65%)',
        }}
      />

      {/* Audio Reactive Pulse Rings when Speaking */}
      {isSpeaking && (
        <div className="alex-audio-pulse-rings">
          <div className="pulse-ring ring-1" />
          <div className="pulse-ring ring-2" />
          <div className="pulse-ring ring-3" />
        </div>
      )}

      {/* Main Cartoon Avatar Character Card */}
      <div className={`alex-cartoon-card ${isSpeaking ? 'animated-speech' : 'animated-breathe'}`}>
        <img
          src={imageSrc}
          alt="Professor Alex - AI Tutor"
          className="alex-cartoon-img"
        />

        {/* Dynamic Equalizer Overlay when Alex is speaking */}
        {isSpeaking && (
          <div className="alex-speaking-soundwave-badge">
            <span className="alex-voice-soundwave">
              <span className="bar bar-1" />
              <span className="bar bar-2" />
              <span className="bar bar-3" />
              <span className="bar bar-4" />
              <span className="bar bar-5" />
            </span>
            <span className="alex-soundwave-label">Alex Explaining</span>
          </div>
        )}
      </div>
    </div>
  );
});

export default CartoonAvatar;
