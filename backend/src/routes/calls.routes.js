import { Router } from 'express';
import twilio from 'twilio';
import { findUserById } from '../lib/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Initialize Twilio client with credentials from environment
const getTwilioClient = () => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    throw new Error('Twilio credentials not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env');
  }

  return twilio(accountSid, authToken);
};

// POST /api/calls/initiate - Initiate a call via Twilio Studio flow
// Both learners and wellwishers can use this endpoint
router.post('/calls/initiate', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth.user.id;
    const { learnerId, learnerPhoneNumber } = req.body || {};

    if (!learnerId || !learnerPhoneNumber) {
      return res.status(400).json({
        message: 'learnerId and learnerPhoneNumber are required.',
      });
    }

    // Verify learner exists
    const learner = await findUserById(learnerId);
    if (!learner) {
      return res.status(404).json({ message: 'Learner not found.' });
    }

    // Verify requester exists
    const requester = await findUserById(userId);
    if (!requester) {
      return res.status(404).json({ message: 'Requester not found.' });
    }

    // Allow both learners and wellwishers to make calls
    // For learners: they call their wellwisher
    // For wellwishers: they call their learners
    const isLearner = requester?.role !== 'wellwisher';

    // Learner can only call if this is their own call request
    if (isLearner && learnerId !== userId) {
      return res.status(403).json({ message: 'Learners can only call their own contacts.' });
    }

    const client = getTwilioClient();
    const flowSid = process.env.TWILIO_FLOW_SID;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!flowSid || !fromNumber) {
      return res.status(500).json({
        message: 'Twilio Studio flow configuration missing.',
      });
    }

    // Format phone number to E.164 format if needed
    let rawNumber = String(learnerPhoneNumber || '').trim().replace(/[\s-()]/g, '');
    let toNumber = rawNumber;
    if (!toNumber.startsWith('+')) {
      if (/^\d{10}$/.test(toNumber)) {
        toNumber = `+91${toNumber}`;
      } else {
        toNumber = `+${toNumber}`;
      }
    }

    // Execute Twilio Studio flow
    const execution = await client.studio.v2
      .flows(flowSid)
      .executions.create({
        to: toNumber,
        from: fromNumber,
      });

    return res.status(200).json({
      success: true,
      message: 'Call initiated successfully.',
      executionSid: execution.sid,
      status: execution.status,
    });
  } catch (err) {
    console.error('Twilio call initiation error:', err);

    // Twilio auth error (usually wrong SID/token pair in .env)
    if (err?.code === 20003 || String(err?.message || '').toLowerCase().includes('authenticate')) {
      return res.status(500).json({
        message: 'Twilio authentication failed. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in backend/.env',
      });
    }

    // Twilio trial unverified number
    if (err?.code === 21608 || String(err?.message || '').toLowerCase().includes('unverified')) {
      return res.status(400).json({
        message: 'Twilio Trial Account restriction: Calls can only be placed to verified caller IDs (such as +917870099934). To call this number, please verify it in your Twilio console first.',
      });
    }

    // Invalid phone number format
    if (err?.code === 21214 || err?.code === 21401) {
      return res.status(400).json({
        message: 'Invalid phone number format. Please enter a valid number with country code (e.g. +917870099934).',
      });
    }

    // Handle specific Twilio errors
    if (String(err?.message || '').includes('Not allowed')) {
      return res.status(403).json({ message: 'Call initiation blocked. Check Twilio account configuration.' });
    }

    return res.status(400).json({
      message: err?.message || 'Call initiation failed. Please check your Twilio configuration.',
    });
  }
});

// GET /api/calls/status/:executionSid - Check call status
router.get('/calls/status/:executionSid', requireAuth, async (req, res, next) => {
  try {
    const { executionSid } = req.params;

    if (!executionSid) {
      return res.status(400).json({ message: 'executionSid is required.' });
    }

    const client = getTwilioClient();
    const flowSid = process.env.TWILIO_FLOW_SID;

    if (!flowSid) {
      return res.status(500).json({ message: 'Twilio Studio flow configuration missing.' });
    }

    const execution = await client.studio.v2
      .flows(flowSid)
      .executions(executionSid)
      .fetch();

    return res.json({
      executionSid: execution.sid,
      status: execution.status,
      dateCreated: execution.dateCreated,
      dateUpdated: execution.dateUpdated,
    });
  } catch (err) {
    console.error('Twilio status check error:', err);
    return next(err);
  }
});

export default router;
