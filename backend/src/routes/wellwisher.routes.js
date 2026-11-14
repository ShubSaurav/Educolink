import { randomUUID } from 'crypto';
import { Router } from 'express';
import { findUserByEmail, findUserById, listSosRequests, listTaskSubmissions, listTasks, listUsers, upsertTask, upsertUser, listSessionLogs } from '../lib/db.js';
import { toPublicUser } from '../lib/publicUser.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

function sanitizeLearner(user) {
  const preferences = user.preferences || {};
  const managedFocus = preferences.managedFocus || {};
  const learnerAnalytics = preferences.learnerAnalytics || {};
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'learner',
    linkedWellwisherId: user.linkedWellwisherId || null,
    focus: {
      status: managedFocus.status || 'idle',
      durationMinutes: Number(managedFocus.durationMinutes) || 45,
      pin: managedFocus.pin || null,
      message: managedFocus.message || '',
      updatedAt: managedFocus.updatedAt || null,
    },
    analytics: {
      totalFocusMinutes: Number(learnerAnalytics.totalFocusMinutes) || 0,
      completedTaskCount: Number(learnerAnalytics.completedTaskCount) || 0,
      sosTodayCount: Number(learnerAnalytics.sosTodayCount) || 0,
      lastActiveAt: learnerAnalytics.lastActiveAt || null,
    },
  };
}

function ensureWellwisherLinks(user) {
  return Array.isArray(user.linkedLearnerIds) ? user.linkedLearnerIds : [];
}

router.get('/wellwisher/dashboard', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const linkedLearnerIds = ensureWellwisherLinks(wellwisher);
  const allUsers = await listUsers();
  const linkedLearners = allUsers.filter((user) => linkedLearnerIds.includes(user.id) && (user.role || 'learner') === 'learner');
  const tasks = await listTasks();
  const submissions = await listTaskSubmissions();
  const sosRequests = await listSosRequests();
  const allSessionLogs = await listSessionLogs();

  return res.json({
    wellwisher: {
      ...toPublicUser(wellwisher),
      linkedLearnerIds,
      whatsappNumber: wellwisher.whatsappNumber || '',
    },
    learners: linkedLearners.map((learner) => ({
      ...sanitizeLearner(learner),
      tasks: tasks.filter((task) => task.learnerId === learner.id),
      submissions: submissions.filter((entry) => entry.learnerId === learner.id),
      sosRequests: sosRequests.filter((entry) => entry.learnerId === learner.id),
      sessionLogs: allSessionLogs.filter((entry) => entry.learnerId === learner.id)
    })),
  });
});

router.post('/wellwisher/link-learner', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { learnerEmail, learnerCode } = req.body || {};

  let learner = null;

  // --- find by permanent learner code ---
  if (learnerCode && !learnerEmail) {
    const code = String(learnerCode).trim().toUpperCase();
    const allUsers = await listUsers();
    const candidate = allUsers.find(
      (u) => u.learnerCode === code && (u.role || 'learner') === 'learner',
    );
    if (!candidate) {
      return res.status(404).json({ message: 'Learner code not found. Check the code and try again.' });
    }
    learner = candidate;
  } else {
    // --- find by email ---
    const normalizedEmail = String(learnerEmail || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Provide a learner email or learner code.' });
    }
    learner = await findUserByEmail(normalizedEmail);
    if (!learner || (learner.role || 'learner') !== 'learner') {
      return res.status(404).json({ message: 'Learner account not found.' });
    }
  }

  const learnerLinkedWellwisherId = learner.linkedWellwisherId || null;
  if (learnerLinkedWellwisherId && learnerLinkedWellwisherId !== wellwisher.id) {
    return res.status(409).json({ message: 'This learner is already linked to another wellwisher.' });
  }

  const linkedLearnerIds = ensureWellwisherLinks(wellwisher);
  if (!linkedLearnerIds.includes(learner.id)) {
    linkedLearnerIds.push(learner.id);
  }

  const updatedWellwisher = { ...wellwisher, linkedLearnerIds };
  const updatedLearner = {
    ...learner,
    linkedWellwisherId: wellwisher.id,
  };

  await upsertUser(updatedWellwisher);
  await upsertUser(updatedLearner);

  return res.status(201).json({ learner: sanitizeLearner(updatedLearner) });
});

router.post('/wellwisher/unlink-learner', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { learnerId } = req.body || {};

  if (!learnerId) {
    return res.status(400).json({ message: 'Must provide learnerId to unlink.' });
  }

  const learner = await findUserById(learnerId);
  if (!learner) {
    return res.status(404).json({ message: 'Learner account not found.' });
  }

  const linkedLearnerIds = ensureWellwisherLinks(wellwisher).filter(id => id !== learnerId);
  const updatedWellwisher = { ...wellwisher, linkedLearnerIds };
  
  const updatedLearner = {
    ...learner,
    linkedWellwisherId: null,
  };

  await upsertUser(updatedWellwisher);
  await upsertUser(updatedLearner);

  return res.status(200).json({ message: 'Learner removed successfully.' });
});

router.post('/wellwisher/master-pin', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { masterPin } = req.body || {};

  if (!masterPin || String(masterPin).length < 4) {
    return res.status(400).json({ message: 'Master PIN must be at least 4 digits.' });
  }

  const updatedWellwisher = {
    ...wellwisher,
    preferences: {
      ...(wellwisher.preferences || {}),
      masterFocusPin: String(masterPin).trim()
    }
  };

  await upsertUser(updatedWellwisher);
  return res.json({ message: 'Master PIN updated.' });
});

router.post('/wellwisher/tasks', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { learnerId, title, details, dueAt, proofRequired, durationMinutes } = req.body || {};
  const linkedLearnerIds = ensureWellwisherLinks(wellwisher);
  if (!linkedLearnerIds.includes(learnerId)) {
    return res.status(403).json({ message: 'You can only assign tasks to linked learners.' });
  }

  if (!String(title || '').trim()) {
    return res.status(400).json({ message: 'Task title is required.' });
  }

  const learner = await findUserById(learnerId);
  if (!learner) {
    return res.status(404).json({ message: 'Learner not found.' });
  }

  const task = {
    id: `task_${randomUUID()}`,
    learnerId,
    assignedBy: wellwisher.id,
    title: String(title).trim(),
    details: String(details || '').trim(),
    dueAt: dueAt || null,
    proofRequired: Boolean(proofRequired),
    durationMinutes: Number(durationMinutes) > 0 ? Number(durationMinutes) : null,
    status: 'assigned',
    createdAt: new Date().toISOString(),
  };

  await upsertTask(task);
  return res.status(201).json({ task });
});

router.post('/wellwisher/focus-control', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { learnerId, status, durationMinutes, pin, message } = req.body || {};
  const linkedLearnerIds = ensureWellwisherLinks(wellwisher);
  if (!linkedLearnerIds.includes(learnerId)) {
    return res.status(403).json({ message: 'You can only manage linked learners.' });
  }

  const learner = await findUserById(learnerId);
  if (!learner) {
    return res.status(404).json({ message: 'Learner not found.' });
  }

  const normalizedStatus = ['idle', 'active', 'paused', 'stopped'].includes(String(status || 'idle'))
    ? String(status || 'idle')
    : 'idle';

  const masterPin = wellwisher.preferences?.masterFocusPin;
  if (normalizedStatus === 'active' && !masterPin) {
    return res.status(400).json({ message: 'You must configure a Master PIN in settings before starting Focus Mode.' });
  }

  const updatedLearner = {
    ...learner,
    preferences: {
      ...(learner.preferences || {}),
      managedFocus: {
        ...((learner.preferences || {}).managedFocus || {}),
        status: normalizedStatus,
        durationMinutes: Number(durationMinutes) || Number((learner.preferences || {}).managedFocus?.durationMinutes) || 45,
        pin: normalizedStatus === 'active' ? masterPin : ((learner.preferences || {}).managedFocus?.pin || null),
        message: String(message || '').trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: wellwisher.id,
        startedAt: normalizedStatus === 'active' ? new Date().toISOString() : (learner.preferences || {}).managedFocus?.startedAt || null,
      },
    },
  };

  await upsertUser(updatedLearner);

  const io = req.app.get('io');
  if (io) {
    io.to(`learner:${learnerId}`).emit('focus:updated', {
      managedFocus: updatedLearner.preferences.managedFocus,
      message: updatedLearner.preferences.managedFocus.message || `Focus Mode set to ${normalizedStatus} by wellwisher.`,
    });
    io.to(`wellwisher:${wellwisher.id}`).emit('wellwisher:focus-updated', {
      learnerId,
      managedFocus: updatedLearner.preferences.managedFocus,
    });
  }

  return res.json({ learner: sanitizeLearner(updatedLearner) });
});

router.patch('/wellwisher/tasks/:taskId', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { taskId } = req.params;
  const { status } = req.body || {};
  const tasks = await listTasks();
  const task = tasks.find((entry) => entry.id === taskId && entry.assignedBy === wellwisher.id);

  if (!task) {
    return res.status(404).json({ message: 'Task not found.' });
  }

  const normalizedStatus = ['assigned', 'submitted', 'review-needed', 'approved', 'rejected'].includes(String(status || 'assigned'))
    ? String(status)
    : task.status;

  const updatedTask = {
    ...task,
    status: normalizedStatus,
  };
  await upsertTask(updatedTask);

  if (normalizedStatus === 'approved') {
    const learner = await findUserById(task.learnerId);
    if (learner) {
      const currentCompleted = Number(learner.preferences?.learnerAnalytics?.completedTaskCount) || 0;
      await upsertUser({
        ...learner,
        preferences: {
          ...(learner.preferences || {}),
          learnerAnalytics: {
            ...((learner.preferences || {}).learnerAnalytics || {}),
            completedTaskCount: currentCompleted + 1,
            lastActiveAt: new Date().toISOString(),
          },
        },
      });
    }
  }

  return res.json({ task: updatedTask });
});

// ── Save wellwisher WhatsApp number ──
router.put('/wellwisher/whatsapp-number', requireAuth, requireRole('wellwisher'), async (req, res) => {
  const wellwisher = req.auth.user;
  const { whatsappNumber } = req.body || {};
  const cleaned = String(whatsappNumber || '').replace(/[^0-9+]/g, '').trim();

  if (!cleaned || cleaned.length < 10) {
    return res.status(400).json({ message: 'Provide a valid WhatsApp number with country code (e.g. +91XXXXXXXXXX).' });
  }

  const updatedWellwisher = {
    ...wellwisher,
    whatsappNumber: cleaned,
  };
  await upsertUser(updatedWellwisher);

  return res.json({ message: 'WhatsApp number saved.', whatsappNumber: cleaned });
});

// ── Learner tab-close → WhatsApp notification to wellwisher ──
router.post('/learner/tab-close-notify', requireAuth, async (req, res) => {
  const learner = req.auth.user;
  if ((learner.role || 'learner') !== 'learner') {
    return res.status(403).json({ message: 'Only learners can trigger this.' });
  }

  const wellwisherId = learner.linkedWellwisherId;
  if (!wellwisherId) {
    return res.json({ sent: false, reason: 'No linked wellwisher.' });
  }

  const wellwisher = await findUserById(wellwisherId);
  if (!wellwisher || !wellwisher.whatsappNumber) {
    return res.json({ sent: false, reason: 'Wellwisher has no WhatsApp number configured.' });
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    return res.json({ sent: false, reason: 'WhatsApp API not configured on server.' });
  }

  const recipientNumber = wellwisher.whatsappNumber.startsWith('+')
    ? wellwisher.whatsappNumber.slice(1)
    : wellwisher.whatsappNumber;

  const learnerName = learner.name || learner.email || 'Your learner';
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipientNumber,
          type: 'text',
          text: {
            body: `📚 EducoLink Alert\n\n${learnerName} has closed the study tab at ${timestamp}.\n\nPlease check on their study progress.`,
          },
        }),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      console.error('WhatsApp API error:', result);
      return res.json({ sent: false, reason: result?.error?.message || 'WhatsApp API error.' });
    }

    return res.json({ sent: true, messageId: result?.messages?.[0]?.id });
  } catch (error) {
    console.error('WhatsApp send failed:', error);
    return res.json({ sent: false, reason: 'Failed to send WhatsApp message.' });
  }
});

export default router;