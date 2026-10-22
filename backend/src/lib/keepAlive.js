import http from 'http';
import https from 'https';

let keepAliveInterval = null;
let lastPingTime = null;
let lastPingStatus = null;
let lastPingError = null;
let pingCount = 0;
let targetKeepAliveUrl = null;

/**
 * Perform a GET request to keep a URL active.
 * Uses native http/https to avoid external dependencies.
 */
function pingUrl(url) {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(url);
      const client = parsedUrl.protocol === 'https:' ? https : http;

      const req = client.get(url, { timeout: 15000 }, (res) => {
        // Consume response body to free up sockets
        res.on('data', () => {});
        res.on('end', () => {
          resolve({ statusCode: res.statusCode });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Keep-alive ping timed out (15s)'));
      });

      req.on('error', (err) => {
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Start the keep-alive service.
 * Pings every 12 minutes (720,000 ms) by default so services on free hosting (like Render)
 * do not spin down after 15 minutes of inactivity.
 */
export function startKeepAliveService({ port = 5001, customUrl = null, intervalMs = 12 * 60 * 1000 } = {}) {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }

  // Determine the ping target URL:
  // 1. Explicit customUrl
  // 2. process.env.KEEP_ALIVE_URL
  // 3. process.env.RENDER_EXTERNAL_URL (automatically provided by Render for web services)
  // 4. Fallback to local health endpoint
  const resolvedUrl =
    customUrl ||
    process.env.KEEP_ALIVE_URL ||
    (process.env.RENDER_EXTERNAL_URL ? `${process.env.RENDER_EXTERNAL_URL}/api/health` : null) ||
    `http://127.0.0.1:${port}/api/health`;

  targetKeepAliveUrl = resolvedUrl;

  console.log(`[KeepAlive] 🚀 KeepAlive service initialized. Target: ${targetKeepAliveUrl} (Interval: ${Math.round(intervalMs / 60000)}m)`);

  const triggerPing = async () => {
    const startTime = Date.now();
    try {
      const res = await pingUrl(targetKeepAliveUrl);
      lastPingTime = new Date().toISOString();
      lastPingStatus = res.statusCode;
      lastPingError = null;
      pingCount += 1;
      const durationMs = Date.now() - startTime;
      console.log(`[KeepAlive] 💓 Keep-alive trigger successful: ${res.statusCode} (${durationMs}ms) [#${pingCount}]`);
    } catch (err) {
      lastPingTime = new Date().toISOString();
      lastPingStatus = 'ERROR';
      lastPingError = err.message;
      console.warn(`[KeepAlive] ⚠️ Keep-alive trigger failed: ${err.message}`);
    }
  };

  // Schedule recurring ping
  keepAliveInterval = setInterval(triggerPing, intervalMs);

  // If running in production or RENDER_EXTERNAL_URL is set, fire an initial ping after 30 seconds
  if (process.env.NODE_ENV === 'production' || process.env.RENDER_EXTERNAL_URL) {
    setTimeout(triggerPing, 30000);
  }

  return { targetUrl: targetKeepAliveUrl };
}

/**
 * Stop the keep-alive service.
 */
export function stopKeepAliveService() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
    console.log('[KeepAlive] 🛑 KeepAlive service stopped.');
  }
}

/**
 * Get current keep-alive diagnostics.
 */
export function getKeepAliveStatus() {
  return {
    enabled: Boolean(keepAliveInterval),
    targetUrl: targetKeepAliveUrl,
    pingCount,
    lastPingTime,
    lastPingStatus,
    lastPingError,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
