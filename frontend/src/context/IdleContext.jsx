import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_BASE_URL } from '../services/api';
import InactivityPauseModal from '../components/common/InactivityPauseModal';

const IdleContext = createContext();

// Default: 3 minutes of inactivity triggers auto-pause
const DEFAULT_IDLE_TIMEOUT_MS = 3 * 60 * 1000;
// If user switches away to another tab, pause after 45 seconds of background
const BACKGROUND_IDLE_TIMEOUT_MS = 45 * 1000;

export const IdleProvider = ({ children, timeoutMs = DEFAULT_IDLE_TIMEOUT_MS }) => {
  const { user, token } = useAuth();
  const [isIdle, setIsIdle] = useState(false);
  const lastActiveRef = useRef(Date.now());
  const socketRef = useRef(null);
  const isIdleRef = useRef(false);

  useEffect(() => {
    isIdleRef.current = isIdle;
  }, [isIdle]);

  // Connect socket for real-time idle presence updates to linked wellwisher
  useEffect(() => {
    if (!token || user?.role === 'wellwisher') return undefined;

    const socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => {
      socket.emit('user:identify', token);
      // If we are already idle when reconnecting, re-emit
      if (isIdleRef.current) {
        socket.emit('learner:idle-state', { isIdle: true });
      }
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, user?.role]);

  const pauseServices = useCallback(() => {
    if (isIdleRef.current) return;
    setIsIdle(true);
    isIdleRef.current = true;

    // 1. Broadcast window custom event for local components (timers, media, etc.)
    window.dispatchEvent(new CustomEvent('educolink:inactivity-pause', { detail: { reason: 'idle' } }));

    // 2. Emit socket update for wellwisher dashboard
    if (socketRef.current?.connected) {
      socketRef.current.emit('learner:idle-state', { isIdle: true });
    }
  }, []);

  const resumeServices = useCallback(() => {
    lastActiveRef.current = Date.now();
    if (!isIdleRef.current) return;
    setIsIdle(false);
    isIdleRef.current = false;

    // 1. Broadcast window custom event for local components
    window.dispatchEvent(new CustomEvent('educolink:inactivity-resume', { detail: { reason: 'user-active' } }));

    // 2. Emit socket update for wellwisher dashboard
    if (socketRef.current?.connected) {
      socketRef.current.emit('learner:idle-state', { isIdle: false });
    }
  }, []);

  // Listen to user activity
  useEffect(() => {
    // Only monitor idle state for logged-in learners
    if (!user || user.role === 'wellwisher') {
      return undefined;
    }

    const handleUserActivity = () => {
      lastActiveRef.current = Date.now();
      // If currently idle, moving mouse or typing automatically resumes
      if (isIdleRef.current) {
        resumeServices();
      }
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'];
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    });

    // Check inactivity periodically every 5 seconds
    const intervalId = setInterval(() => {
      if (isIdleRef.current) return;

      const elapsed = Date.now() - lastActiveRef.current;
      const isTabHidden = document.visibilityState === 'hidden';
      const effectiveThreshold = isTabHidden ? BACKGROUND_IDLE_TIMEOUT_MS : timeoutMs;

      if (elapsed >= effectiveThreshold) {
        pauseServices();
      }
    }, 5000);

    // Handle tab visibility change
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        // Returned to tab
        lastActiveRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleUserActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(intervalId);
    };
  }, [user, timeoutMs, pauseServices, resumeServices]);

  return (
    <IdleContext.Provider value={{ isIdle, pauseServices, resumeServices, idleThresholdMs: timeoutMs }}>
      {children}
      {isIdle && (
        <InactivityPauseModal
          onResume={resumeServices}
          idleDurationMinutes={Math.round(timeoutMs / 60000)}
        />
      )}
    </IdleContext.Provider>
  );
};

export const useIdle = () => {
  const context = useContext(IdleContext);
  if (!context) {
    throw new Error('useIdle must be used within IdleProvider');
  }
  return context;
};
