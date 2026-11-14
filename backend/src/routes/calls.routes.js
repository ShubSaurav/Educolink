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
    let fromNumber = process.env.TWILIO_PHONE_NUMBER;

    // Helper to auto-resolve active Twilio phone number on this account
    const resolveActiveTwilioNumber = async () => {
      try {
        const activeNumbers = await client.incomingPhoneNumbers.list({ limit: 1 });
        if (activeNumbers && activeNumbers.length > 0) {
          return activeNumbers[0].phoneNumber;
        }
      } catch (err) {
        console.warn('Could not auto-fetch Twilio number:', err.message);
      }
      return null;
    };

    // If the configured number is the expired number (+16627074757) or empty, auto-switch to active number
    if (!fromNumber || fromNumber === '+16627074757') {
      const activeNumber = await resolveActiveTwilioNumber();
      if (activeNumber) {
        fromNumber = activeNumber;
      }
    }

    if (!fromNumber) {
      return res.status(500).json({
        message: 'Twilio phone number configuration missing. Check TWILIO_PHONE_NUMBER in backend/.env',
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

    const twimlPayload = `<Response>
        <Say voice="Polly.Aditi" language="en-IN">Namaste! This is an urgent call from EducoLink. Your scholar has requested an instant connection on the platform.</Say>
        <Pause length="1"/>
        <Say voice="Polly.Aditi" language="en-IN">Please check your EducoLink portal for live updates.</Say>
      </Response>`;

    let call;
    try {
      // Ultra-low-latency direct outbound voice call (~700ms dispatch)
      call = await client.calls.create({
        twiml: twimlPayload,
        to: toNumber,
        from: fromNumber,
        timeout: 35,
      });
    } catch (callErr) {
      // If error 21210 (caller ID unverified/expired), auto-resolve active account number and retry instantly
      if (callErr?.code === 21210) {
        console.warn(`From number ${fromNumber} was unverified/expired. Auto-resolving active account number...`);
        const activeNumber = await resolveActiveTwilioNumber();
        if (activeNumber && activeNumber !== fromNumber) {
          fromNumber = activeNumber;
          call = await client.calls.create({
            twiml: twimlPayload,
            to: toNumber,
            from: fromNumber,
            timeout: 35,
          });
        } else {
          throw callErr;
        }
      } else {
        throw callErr;
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Call initiated instantly.',
      callSid: call.sid,
      executionSid: call.sid,
      status: call.status,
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

// GET /api/calls/status/:executionSid - Check call status (supports direct callSid or Studio executionSid)
router.get('/calls/status/:executionSid', requireAuth, async (req, res, next) => {
  try {
    const { executionSid } = req.params;

    if (!executionSid) {
      return res.status(400).json({ message: 'executionSid or callSid is required.' });
    }

    const client = getTwilioClient();

    // If it's a direct voice call SID (starts with CA)
    if (executionSid.startsWith('CA')) {
      const call = await client.calls(executionSid).fetch();
      return res.json({
        executionSid: call.sid,
        callSid: call.sid,
        status: call.status,
        duration: call.duration,
        dateCreated: call.dateCreated,
        dateUpdated: call.dateUpdated,
      });
    }

    // Fallback for Studio flow executions (starts with FN)
    const flowSid = process.env.TWILIO_FLOW_SID;
    if (flowSid) {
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
    }

    return res.status(404).json({ message: 'Call or execution not found.' });
  } catch (err) {
    console.error('Twilio status check error:', err);
    return res.status(400).json({ message: err?.message || 'Unable to check call status.' });
  }
});

export default router;
