import { Router } from 'express';
import { AccessToken } from 'livekit-server-sdk';

const router = Router();

// GET /api/livekit/status - Check if LiveKit configuration is available
router.get('/status', (req, res) => {
  const isConfigured = Boolean(
    process.env.LIVEKIT_URL &&
    process.env.LIVEKIT_API_KEY &&
    process.env.LIVEKIT_API_SECRET &&
    !process.env.LIVEKIT_URL.includes('your-project') &&
    !process.env.LIVEKIT_API_KEY.includes('your_')
  );

  res.json({
    configured: isConfigured,
    serverUrl: isConfigured ? process.env.LIVEKIT_URL : null,
  });
});

// POST /api/livekit/token - Generate access token for the LiveKit room
router.post('/token', async (req, res) => {
  try {
    const { roomName = 'alex-classroom', participantName = 'Student', identity } = req.body || {};

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const serverUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !serverUrl) {
      return res.status(500).json({
        message: 'LiveKit server credentials not configured. Please set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in backend/.env',
      });
    }

    const participantIdentity = identity || `student_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const at = new AccessToken(apiKey, apiSecret, {
      identity: participantIdentity,
      name: participantName,
      ttl: '2h',
    });

    at.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();

    return res.json({
      success: true,
      token,
      serverUrl,
      roomName,
      identity: participantIdentity,
    });
  } catch (error) {
    console.error('Error generating LiveKit token:', error);
    return res.status(500).json({
      message: 'Failed to generate LiveKit access token',
      error: error.message,
    });
  }
});

export default router;
