import { useState, useEffect, useRef } from 'react';
import { IoCloseOutline, IoCheckmarkCircleOutline } from 'react-icons/io5';
import { API_BASE_URL } from '../../services/api';

export default function ServerWarmupSentinel() {
  const [sentinelState, setSentinelState] = useState(null); // null | 'waking' | 'connected' | 'error'
  const [latency, setLatency] = useState(null);
  const hideTimeoutRef = useRef(null);

  const checkServerHealth = async (isBackground = false) => {
    const startTime = Date.now();
    let isSlow = false;

    // If health check takes > 1200ms and not in background, show waking message
    const slowTimer = setTimeout(() => {
      isSlow = true;
      if (!isBackground) {
        setSentinelState('waking');
      }
    }, 1200);

    try {
      const response = await fetch(`${API_BASE_URL}/api/health`, {
        cache: 'no-store',
      });
      clearTimeout(slowTimer);

      const elapsed = Date.now() - startTime;
      setLatency(elapsed);

      if (response.ok) {
        if (isSlow || !isBackground) {
          setSentinelState('connected');
          // Auto-hide after 3 seconds
          if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
          hideTimeoutRef.current = setTimeout(() => {
            setSentinelState(null);
          }, 3000);
        }
      } else {
        setSentinelState('error');
      }
    } catch {
      clearTimeout(slowTimer);
      if (!isBackground) {
        setSentinelState('waking');
      }
    }
  };

  useEffect(() => {
    // Initial health check on page load
    checkServerHealth(false);

    // Keep-alive heartbeat every 7 minutes while user has EducoLink open
    const heartbeatInterval = setInterval(() => {
      checkServerHealth(true);
    }, 7 * 60 * 1000);

    // Re-check when user switches back to this tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkServerHealth(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  if (!sentinelState) return null;

  return (
    <div
      className={`server-sentinel-pill ${
        sentinelState === 'connected' ? 'status-connected' : sentinelState === 'error' ? 'status-slow' : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="sentinel-indicator">
        {sentinelState === 'connected' ? (
          <IoCheckmarkCircleOutline style={{ fontSize: '1.25rem', color: '#6ee7b7' }} />
        ) : sentinelState === 'waking' ? (
          <div className="sentinel-spinner" />
        ) : (
          <div className="sentinel-pulse-dot" />
        )}
      </div>

      <span className="sentinel-text">
        {sentinelState === 'waking' && '⚡ Server is waking up (Render cold-start)... Services starting'}
        {sentinelState === 'connected' && `🟢 Services connected ${latency ? `(${latency}ms)` : ''}`}
        {sentinelState === 'error' && '⚠️ Cloud services connection slow. Retrying...'}
      </span>

      <button
        className="sentinel-close-btn"
        onClick={() => setSentinelState(null)}
        title="Dismiss"
        aria-label="Dismiss status notification"
      >
        <IoCloseOutline />
      </button>
    </div>
  );
}
