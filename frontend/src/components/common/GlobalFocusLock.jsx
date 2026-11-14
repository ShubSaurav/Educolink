import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
  IoLockClosedOutline,
  IoScanOutline,
  IoTimerOutline,
  IoKeyOutline,
  IoAlertCircleOutline,
  IoCloseOutline,
  IoCheckmarkCircleOutline,
  IoShieldCheckmarkOutline
} from 'react-icons/io5';
import { useAuth } from '../../context/AuthContext';
import {
  API_BASE_URL,
  getLearnerDashboard,
  unlockLearnerFocus,
  completeLearnerFocus,
  submitLearnerSos
} from '../../services/api';
import '../../styles/focuslock.css';

export default function GlobalFocusLock() {
  const { user, token } = useAuth();

  const [managedFocus, setManagedFocus] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);

  // PIN Unlock Modal State
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);

  // SOS State
  const [sosSending, setSosSending] = useState(false);
  const [sosSent, setSosSent] = useState(false);

  const socketRef = useRef(null);
  const isCompletingRef = useRef(false);

  const isActive = user?.role === 'learner' && managedFocus?.status === 'active';

  // 1. Socket.IO Connection for Instant Real-Time Focus Control
  useEffect(() => {
    if (!token || user?.role !== 'learner') {
      return undefined;
    }

    const socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      socket.emit('user:identify', token);
    });

    socket.on('focus:updated', (data) => {
      if (data?.managedFocus) {
        setManagedFocus(data.managedFocus);
      }
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, user?.role]);

  // 2. Initial Fetch and Periodic Fallback Polling
  const syncFocusState = useCallback(async () => {
    if (!token || user?.role !== 'learner') return;
    try {
      const data = await getLearnerDashboard(token);
      const focus = data?.learner?.preferences?.managedFocus;
      if (focus) {
        setManagedFocus(focus);
      }
    } catch {
      // silent network fallback
    }
  }, [token, user?.role]);

  useEffect(() => {
    syncFocusState();
    const interval = setInterval(syncFocusState, 15000);
    return () => clearInterval(interval);
  }, [syncFocusState]);

  // 3. Track Fullscreen Changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // 4. Timer Calculation & Tick
  useEffect(() => {
    if (!isActive) {
      setTimeLeft(0);
      setTotalSeconds(0);
      return undefined;
    }

    const durationMins = Number(managedFocus?.durationMinutes) || 45;
    const durSec = durationMins * 60;
    setTotalSeconds(durSec);

    const startedTime = managedFocus?.startedAt ? new Date(managedFocus.startedAt).getTime() : Date.now();

    const calculateRemaining = () => {
      const elapsed = Math.floor((Date.now() - startedTime) / 1000);
      const rem = Math.max(0, durSec - elapsed);
      return rem;
    };

    const initialRem = calculateRemaining();
    setTimeLeft(initialRem);

    if (initialRem <= 0 && !isCompletingRef.current) {
      isCompletingRef.current = true;
      completeLearnerFocus(token)
        .then(() => {
          setManagedFocus((prev) => (prev ? { ...prev, status: 'idle' } : null));
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
        })
        .catch(() => {})
        .finally(() => {
          isCompletingRef.current = false;
        });
      return undefined;
    }

    const timer = setInterval(() => {
      const rem = calculateRemaining();
      setTimeLeft(rem);

      if (rem <= 0 && !isCompletingRef.current) {
        isCompletingRef.current = true;
        clearInterval(timer);
        completeLearnerFocus(token)
          .then(() => {
            setManagedFocus((prev) => (prev ? { ...prev, status: 'idle' } : null));
            if (document.fullscreenElement) {
              document.exitFullscreen().catch(() => {});
            }
          })
          .catch(() => {})
          .finally(() => {
            isCompletingRef.current = false;
          });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isActive, managedFocus?.durationMinutes, managedFocus?.startedAt, token]);

  // 5. Prevent Body Scroll when Overlay is Active
  useEffect(() => {
    if (isActive) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isActive]);

  // 6. Enter Fullscreen Handler (triggered by direct user gesture)
  const handleEnterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen entry prevented:', err);
    }
  };

  // 7. PIN Unlock Submission
  const handlePinSubmit = async (e) => {
    e?.preventDefault();
    if (!pinInput || pinInput.length < 4) {
      setPinError('PIN must be at least 4 digits.');
      return;
    }

    setIsUnlocking(true);
    setPinError('');

    try {
      // Direct local match fallback for zero latency
      const expectedPin = String(managedFocus?.pin || '').trim();
      if (expectedPin && pinInput.trim() === expectedPin) {
        // Unlock on server
        unlockLearnerFocus(token, pinInput.trim()).catch(() => {});
        setManagedFocus((prev) => (prev ? { ...prev, status: 'idle' } : null));
        setShowPinModal(false);
        setPinInput('');
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        return;
      }

      // Or call API verification
      const res = await unlockLearnerFocus(token, pinInput.trim());
      setManagedFocus(res?.managedFocus || { status: 'idle' });
      setShowPinModal(false);
      setPinInput('');
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (err) {
      setPinError(err.message || 'Incorrect PIN. Please try again.');
    } finally {
      setIsUnlocking(false);
    }
  };

  // 8. Emergency SOS
  const handleEmergencySos = async () => {
    if (sosSending || sosSent) return;
    setSosSending(true);
    try {
      await submitLearnerSos(token, {
        reason: 'Focus Lock Emergency SOS',
        message: 'Learner requested emergency exit from Focus Mode.',
      });
      setSosSent(true);
      setTimeout(() => setSosSent(false), 5000);
    } catch {
      // silent fail
    } finally {
      setSosSending(false);
    }
  };

  if (!isActive) {
    return null;
  }

  // Format time display
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedMinutes = String(minutes).padStart(2, '0');
  const formattedSeconds = String(seconds).padStart(2, '0');

  const progressPercent = totalSeconds > 0 ? Math.min(100, Math.max(0, ((totalSeconds - timeLeft) / totalSeconds) * 100)) : 0;

  return (
    <div className="focus-lock-takeover" role="dialog" aria-modal="true" aria-label="Focus Mode Lock">
      {!isFullscreen ? (
        /* State A: Not in Fullscreen - Full-screen Lock Overlay */
        <div className="focus-lock-card">
          <div className="focus-lock-icon-wrap">
            <IoLockClosedOutline />
          </div>

          <div className="focus-lock-badge">
            <span className="badge-dot" />
            <span>Wellwisher Focus Mode Active</span>
          </div>

          <h2 className="focus-lock-title">Screen Locked for Study Focus</h2>
          <p className="focus-lock-subtitle">
            Your wellwisher has initiated a deep study focus session for <strong>{managedFocus?.durationMinutes || 45} minutes</strong>. Fullscreen mode is enforced to eliminate background distractions.
          </p>

          {managedFocus?.message && (
            <div className="focus-lock-message-box">
              <strong>Wellwisher Note</strong>
              {managedFocus.message}
            </div>
          )}

          <div className="focus-timer-display">
            <div className="focus-timer-unit">
              <span>{formattedMinutes}</span>
              <span className="unit-label">Min</span>
            </div>
            <span className="focus-timer-sep">:</span>
            <div className="focus-timer-unit">
              <span>{formattedSeconds}</span>
              <span className="unit-label">Sec</span>
            </div>
          </div>

          <div className="focus-progress-track">
            <div className="focus-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>

          <button
            type="button"
            className="focus-fullscreen-cta"
            onClick={handleEnterFullscreen}
          >
            <IoScanOutline style={{ fontSize: '1.4rem' }} />
            <span>Lock Screen & Enter Fullscreen</span>
          </button>

          <div className="focus-actions-row">
            <button
              type="button"
              className="focus-sub-action"
              onClick={() => {
                setShowPinModal(true);
                setPinError('');
              }}
            >
              <IoKeyOutline />
              <span>Unlock with PIN</span>
            </button>

            <button
              type="button"
              className="focus-sub-action sos-btn"
              onClick={handleEmergencySos}
              disabled={sosSending}
            >
              <IoAlertCircleOutline />
              <span>{sosSent ? 'SOS Dispatched' : sosSending ? 'Sending...' : 'Emergency SOS'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* State B: In Fullscreen - Distraction-Free Active Focus Environment */
        <div className="focus-active-env">
          <header className="focus-active-header">
            <span className="focus-brand-pill">EducoLink Focus Protocol</span>
            <div className="focus-lock-badge" style={{ margin: 0 }}>
              <span className="badge-dot" />
              <span>Deep Focus Active</span>
            </div>
          </header>

          <main className="focus-active-center">
            <div className="focus-lock-icon-wrap" style={{ width: 64, height: 64, fontSize: '2rem' }}>
              <IoTimerOutline />
            </div>

            <h1 className="focus-lock-title" style={{ fontSize: '2.5rem' }}>Stay Locked In</h1>
            <p className="focus-lock-subtitle" style={{ marginBottom: '1.5rem' }}>
              Session in progress. All distractions are filtered out.
            </p>

            {managedFocus?.message && (
              <div className="focus-lock-message-box" style={{ textAlign: 'center', maxWidth: 440 }}>
                {managedFocus.message}
              </div>
            )}

            <div className="focus-timer-display" style={{ fontSize: '4.5rem', margin: '1rem 0 1.5rem' }}>
              <div className="focus-timer-unit">
                <span>{formattedMinutes}</span>
                <span className="unit-label">Minutes</span>
              </div>
              <span className="focus-timer-sep" style={{ fontSize: '4rem' }}>:</span>
              <div className="focus-timer-unit">
                <span>{formattedSeconds}</span>
                <span className="unit-label">Seconds</span>
              </div>
            </div>

            <div className="focus-progress-track" style={{ maxWidth: 400 }}>
              <div className="focus-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
          </main>

          <footer className="focus-active-footer">
            <button
              type="button"
              className="focus-sub-action"
              onClick={() => {
                setShowPinModal(true);
                setPinError('');
              }}
            >
              <IoKeyOutline />
              <span>Unlock with PIN</span>
            </button>

            <button
              type="button"
              className="focus-sub-action sos-btn"
              onClick={handleEmergencySos}
              disabled={sosSending}
            >
              <IoAlertCircleOutline />
              <span>{sosSent ? 'SOS Dispatched' : sosSending ? 'Sending...' : 'Emergency SOS'}</span>
            </button>
          </footer>
        </div>
      )}

      {/* PIN Unlock Modal */}
      {showPinModal && (
        <div className="focus-pin-modal-overlay" onClick={() => setShowPinModal(false)}>
          <div className="focus-pin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="focus-lock-icon-wrap" style={{ width: 56, height: 56, fontSize: '1.75rem', marginBottom: '1rem' }}>
              <IoShieldCheckmarkOutline />
            </div>
            <h3 className="focus-pin-title">Enter Focus PIN</h3>
            <p className="focus-pin-desc">
              Enter the Master PIN set by your wellwisher to unlock Focus Mode early.
            </p>

            <form onSubmit={handlePinSubmit} style={{ width: '100%' }}>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                autoFocus
                placeholder="••••"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                className="focus-pin-input"
              />

              {pinError && <div className="focus-pin-error">{pinError}</div>}

              <div className="focus-pin-btns">
                <button
                  type="button"
                  className="focus-pin-cancel"
                  onClick={() => setShowPinModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="focus-pin-submit"
                  disabled={isUnlocking}
                >
                  {isUnlocking ? 'Verifying...' : 'Unlock Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
