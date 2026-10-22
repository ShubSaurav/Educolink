import { useEffect } from 'react';
import { IoPauseOutline, IoPlayOutline, IoTimeOutline, IoMusicalNotesOutline, IoSchoolOutline } from 'react-icons/io5';

export default function InactivityPauseModal({ onResume, idleDurationMinutes = 3 }) {
  useEffect(() => {
    // Allow pressing Space or Enter to resume
    const handleKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onResume();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onResume]);

  return (
    <div className="idle-overlay-backdrop" role="dialog" aria-modal="true" aria-labelledby="idle-title">
      <div className="idle-pause-card">
        <div className="idle-icon-wrapper">
          <IoPauseOutline />
          <span className="idle-pause-badge">Paused</span>
        </div>

        <h2 id="idle-title" className="idle-card-title">
          Services Auto-Paused
        </h2>

        <p className="idle-card-desc">
          You have been inactive for over {idleDurationMinutes} minutes. All active timers and services have been safely paused so your study statistics and streak remain 100% accurate.
        </p>

        <div className="idle-services-pill-list">
          <div className="idle-service-pill">
            <span /> <IoTimeOutline /> Focus & Pomodoro
          </div>
          <div className="idle-service-pill">
            <span /> <IoSchoolOutline /> Study Task Session
          </div>
          <div className="idle-service-pill">
            <span /> <IoMusicalNotesOutline /> Audio & Soundscapes
          </div>
        </div>

        <button className="idle-resume-btn" onClick={onResume} autoFocus>
          <IoPlayOutline style={{ fontSize: '1.25rem' }} />
          Resume All Services
        </button>

        <p className="idle-tip-text">
          Press <strong>Space</strong> or click Resume to continue studying
        </p>
      </div>
    </div>
  );
}
