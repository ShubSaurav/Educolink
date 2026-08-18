import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { findRoadmapByUserId, upsertRoadmap, findRoadmapById, listRoadmapsByUserId } from '../lib/db.js';
import { randomUUID } from 'crypto';

const router = Router();

// Helper to calculate deterministic feasibility
function calculateFeasibility(profile) {
  const { availableDays = 30, hoursPerDay = 1.5 } = profile;
  const totalHours = availableDays * hoursPerDay;

  // Baseline hours required for levels:
  // Foundation: ~20-30h
  // Beginner: ~40-60h
  // Intermediate: ~80-120h
  // Advanced/Mastery: ~160h+
  
  let baselineNeeded = 40; // Default beginner
  const goalLower = String(profile.goal || '').toLowerCase();
  
  if (goalLower.includes('master') || goalLower.includes('expert') || goalLower.includes('advanced')) {
    baselineNeeded = 120;
  } else if (goalLower.includes('foundation') || goalLower.includes('basic') || goalLower.includes('intro')) {
    baselineNeeded = 20;
  }

  const ratio = totalHours / baselineNeeded;
  let score = '🟢 Highly achievable';
  if (ratio < 0.6) {
    score = '🔴 Unrealistic with current available time';
  } else if (ratio < 1.0) {
    score = '🟡 Challenging but achievable';
  }

  return {
    totalHours,
    feasibilityScore: score,
    baselineNeeded
  };
}

// Deterministic task scheduler that maps tasks onto calendar days
function generateDailySchedule(phases, profile) {
  const { availableDays = 30, hoursPerDay = 2, schedule = {} } = profile;
  
  // Parse weekday hours availability
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dailyLimits = weekdays.map(day => {
    if (schedule[day] !== undefined) return Number(schedule[day]);
    return Number(hoursPerDay);
  });

  // Flatten all tasks from all phases
  const flatTasks = [];
  phases.forEach(phase => {
    phase.milestones.forEach(milestone => {
      // If milestone has no tasks, create a generic task
      const tasksList = milestone.tasks && milestone.tasks.length > 0 ? milestone.tasks : [`Study ${milestone.title}`];
      const hoursPerTask = Number((Number(milestone.estimatedHours || 4) / tasksList.length).toFixed(1));
      
      tasksList.forEach((taskLabel, idx) => {
        flatTasks.push({
          id: `task_${randomUUID().slice(0, 8)}`,
          milestoneId: milestone.id,
          milestoneTitle: milestone.title,
          phaseId: phase.id,
          phaseTitle: phase.title,
          label: taskLabel,
          estimatedHours: hoursPerTask,
          progress: 'pending' // pending | completed | partially | missed
        });
      });
    });
  });

  const dailySchedule = [];
  let currentTaskIdx = 0;
  let taskBuffer = null; // To handle tasks spanning across days

  const startDate = new Date();
  
  for (let dayOffset = 0; dayOffset < availableDays; dayOffset++) {
    const currentDate = new Date(startDate.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    const dayOfWeek = weekdays[currentDate.getDay()];
    const hoursAvailableToday = dailyLimits[currentDate.getDay()];

    const dayName = currentDate.toISOString().split('T')[0];
    const dayPlan = {
      dayIndex: dayOffset + 1,
      date: dayName,
      dayOfWeek,
      hoursLimit: hoursAvailableToday,
      tasks: []
    };

    if (hoursAvailableToday <= 0) {
      // Rest day / Buffer day
      dayPlan.isRestDay = true;
      dailySchedule.push(dayPlan);
      continue;
    }

    let hoursScheduledToday = 0;

    // Load any task carried over from previous day
    if (taskBuffer) {
      const spaceLeft = hoursAvailableToday - hoursScheduledToday;
      if (taskBuffer.remainingHours <= spaceLeft) {
        dayPlan.tasks.push({
          ...taskBuffer.task,
          scheduledHours: taskBuffer.remainingHours
        });
        hoursScheduledToday += taskBuffer.remainingHours;
        taskBuffer = null;
      } else {
        dayPlan.tasks.push({
          ...taskBuffer.task,
          scheduledHours: spaceLeft
        });
        taskBuffer.remainingHours -= spaceLeft;
        hoursScheduledToday = hoursAvailableToday;
      }
    }

    // Schedule remaining tasks
    while (currentTaskIdx < flatTasks.length && hoursScheduledToday < hoursAvailableToday) {
      const task = flatTasks[currentTaskIdx];
      const spaceLeft = hoursAvailableToday - hoursScheduledToday;
      
      if (task.estimatedHours <= spaceLeft) {
        dayPlan.tasks.push({
          ...task,
          scheduledHours: task.estimatedHours
        });
        hoursScheduledToday += task.estimatedHours;
        currentTaskIdx++;
      } else {
        // Task is too large for today's remaining time, split it
        dayPlan.tasks.push({
          ...task,
          scheduledHours: spaceLeft
        });
        taskBuffer = {
          task: task,
          remainingHours: task.estimatedHours - spaceLeft
        };
        hoursScheduledToday = hoursAvailableToday;
        currentTaskIdx++;
      }
    }

    dailySchedule.push(dayPlan);
  }

  return dailySchedule;
}

// 1. GET /api/roadmap -> Fetch current active roadmap
router.get('/roadmap', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const roadmap = await findRoadmapByUserId(userId);
    return res.json(roadmap);
  } catch (error) {
    console.error("GET /api/roadmap error:", error);
    return res.status(500).json({ message: "Failed to retrieve learning roadmap." });
  }
});

// GET /api/roadmap/list -> Fetch all roadmaps generated by user
router.get('/roadmap/list', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const roadmaps = await listRoadmapsByUserId(userId);
    return res.json(roadmaps);
  } catch (error) {
    console.error("GET /api/roadmap/list error:", error);
    return res.status(500).json({ message: "Failed to retrieve learning roadmaps list." });
  }
});

// POST /api/roadmap/activate/:id -> Activate a specific roadmap by changing its updatedAt
router.post('/roadmap/activate/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { id } = req.params;
    const roadmap = await findRoadmapById(id);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }
    if (String(roadmap.userId) !== String(userId)) {
      return res.status(403).json({ message: "Unauthorized." });
    }
    // Update updatedAt to make it the most recently updated (active) one
    roadmap.updatedAt = new Date().toISOString();
    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/activate/:id error:", error);
    return res.status(500).json({ message: "Failed to activate learning roadmap." });
  }
});

// POST /api/roadmap/finalize/:id -> Finalize a specific learning roadmap
router.post('/roadmap/finalize/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { id } = req.params;
    const roadmap = await findRoadmapById(id);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }
    if (String(roadmap.userId) !== String(userId)) {
      return res.status(403).json({ message: "Unauthorized." });
    }
    roadmap.isFinalized = true;
    roadmap.updatedAt = new Date().toISOString();
    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/finalize/:id error:", error);
    return res.status(500).json({ message: "Failed to finalize roadmap." });
  }
});

// POST /api/roadmap/re-design/:id -> Mark roadmap as unfinalized for redesigning
router.post('/roadmap/re-design/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { id } = req.params;
    const roadmap = await findRoadmapById(id);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }
    if (String(roadmap.userId) !== String(userId)) {
      return res.status(403).json({ message: "Unauthorized." });
    }
    roadmap.isFinalized = false;
    roadmap.updatedAt = new Date().toISOString();
    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/re-design/:id error:", error);
    return res.status(500).json({ message: "Failed to open roadmap for redesign." });
  }
});

// POST /api/roadmap/save-draft -> Saves onboarding questionnaire draft and chat history
router.post('/roadmap/save-draft', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { profile, chatHistory, onboardingStep } = req.body;
    if (!profile) {
      return res.status(400).json({ message: "Profile data is required to save draft." });
    }
    
    // Ensure draft has a unique ID
    const draftId = profile.id || 'roadmap_' + Math.random().toString(36).substr(2, 9);
    
    const draftRoadmap = {
      id: draftId,
      userId,
      goal: profile.goal || 'Draft Learning Plan',
      profile: { ...profile, id: draftId },
      roadmapChatHistory: chatHistory || [],
      roadmapOnboardingStep: onboardingStep || 0,
      isDraft: true,
      isFinalized: false,
      title: profile.goal ? `Draft: ${profile.goal}` : 'Incomplete Onboarding Session',
      updatedAt: new Date().toISOString()
    };
    
    await upsertRoadmap(draftRoadmap);
    return res.json(draftRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/save-draft error:", error);
    return res.status(500).json({ message: "Failed to save onboarding draft." });
  }
});

// 2. POST /api/roadmap/generate -> Generates first roadmap
router.post('/roadmap/generate', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { profile } = req.body;
    if (!profile || !profile.goal) {
      return res.status(400).json({ message: "Goal and profile configuration are required." });
    }

    const { totalHours, feasibilityScore, baselineNeeded } = calculateFeasibility(profile);
    const apiKey = String(process.env.GROK_API_KEY || '').trim();
    const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

    if (!apiKey) {
      return res.status(500).json({ message: "GROK_API_KEY is not configured in backend environment." });
    }

    // AI Planning prompt
    const systemInstruction = `You are a learning planner mentor.
Your task is to analyze the student's study goal and return a logically structured, sequential roadmap in JSON format.

JSON Schema format:
{
  "title": "A customized title indicating the learning scope, e.g. React foundations or machine learning basics",
  "goal": "The simplified learning objective",
  "difficulty": "Beginner|Intermediate|Advanced",
  "phases": [
    {
      "id": "phase-1",
      "title": "Name of Phase",
      "durationDays": 7,
      "estimatedHours": 10,
      "milestones": [
        {
          "id": "m1",
          "title": "Name of Milestone",
          "topics": ["topic A", "topic B"],
          "tasks": ["Task A", "Task B"],
          "estimatedHours": 10,
          "outcome": "Clear learning outcome string"
        }
      ]
    }
  ]
}

Important Instructions:
1. Target Hours constraint: The roadmap MUST sum to approximately ${totalHours} total learning hours.
2. Structure the phases logically. Make sure dependencies are resolved first (e.g. JS before React).
3. Do not include markdown blocks or conversational fillers. Return ONLY raw JSON object starting with { and ending with }.`;

    const userPrompt = `Generate a learning roadmap matching the schema for:
Goal: ${profile.goal}
Current Level: ${profile.currentLevel || 'beginner'}
Existing Knowledge: ${JSON.stringify(profile.existingKnowledge || [])}
Target outcome: ${profile.targetOutcome || 'General understanding'}
Total Available Study Hours: ${totalHours} hours
Preferred Study Style: ${JSON.stringify(profile.preferredStudyStyle || ['practice'])}

If the total study hours (${totalHours}h) is less than the typical hours needed (${baselineNeeded}h), adjust the scope to be realistic (e.g. foundation-level instead of full mastery).`;

    // Fetch roadmap structure from Groq
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName,
        response_format: { type: "json_object" },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Roadmap generation Groq failure:", err);
      return res.status(500).json({ message: err.error?.message || "Failed to generate roadmap from AI." });
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '{}';
    
    // Parse generated roadmap structure
    let roadmapStructure;
    try {
      roadmapStructure = JSON.parse(rawContent);
    } catch (e) {
      console.error("Roadmap parsing failed, clean match attempt:", rawContent);
      const cleanContent = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      const jsonMatch = cleanContent.match(/```json?\s*([\s\S]*?)\s*```/i);
      if (jsonMatch?.[1]) {
        roadmapStructure = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error("Failed to parse JSON from AI: " + cleanContent);
      }
    }

    // Deterministically generate a calendar-mapped daily plan
    const dailySchedule = generateDailySchedule(roadmapStructure.phases, profile);

    const initialRoadmap = {
      id: profile.id || 'roadmap_' + Math.random().toString(36).substr(2, 9),
      userId,
      goal: profile.goal,
      profile,
      currentVersion: 1,
      feasibilityScore,
      totalHours,
      title: roadmapStructure.title || `Personalized ${profile.goal} Roadmap`,
      difficulty: roadmapStructure.difficulty || 'Beginner',
      phases: roadmapStructure.phases,
      dailySchedule,
      versions: [
        {
          version: 1,
          createdAt: new Date().toISOString(),
          title: roadmapStructure.title || `Personalized ${profile.goal} Roadmap`,
          phases: roadmapStructure.phases,
          dailySchedule
        }
      ]
    };

    await upsertRoadmap(initialRoadmap);
    return res.json(initialRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/generate error:", error);
    return res.status(500).json({ message: "Failed to generate personalized roadmap." });
  }
});

// 3. POST /api/roadmap/revise -> Revises existing roadmap based on feedback
router.post('/roadmap/revise', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { feedback } = req.body;
    
    const existing = await findRoadmapByUserId(userId);
    if (!existing) {
      return res.status(404).json({ message: "No active roadmap found to revise." });
    }

    const apiKey = String(process.env.GROK_API_KEY || '').trim();
    const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

    if (!apiKey) {
      return res.status(500).json({ message: "GROK_API_KEY is not configured in backend environment." });
    }

    const systemInstruction = `You are a learning planner mentor.
Your task is to revise an existing learning roadmap JSON based on user feedback.
Do not completely replace the topics unless asked, instead redistribute tasks, change focus, or adjust the pace.

JSON Schema format:
{
  "title": "Revised title",
  "difficulty": "Beginner|Intermediate|Advanced",
  "phases": [
    {
      "id": "phase-1",
      "title": "Name of Phase",
      "durationDays": 7,
      "estimatedHours": 10,
      "milestones": [
        {
          "id": "m1",
          "title": "Name of Milestone",
          "topics": ["topic A", "topic B"],
          "tasks": ["Task A", "Task B"],
          "estimatedHours": 10,
          "outcome": "Clear outcome string"
        }
      ]
    }
  ]
}

Only return the raw JSON object. Do not include markdown code block syntax.`;

    const userPrompt = `Existing Roadmap:
${JSON.stringify({ title: existing.title, difficulty: existing.difficulty, phases: existing.phases })}

User Feedback:
"${feedback}"

Please output the revised phases matching the JSON schema.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName,
        response_format: { type: "json_object" },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Roadmap revision Groq failure:", err);
      return res.status(500).json({ message: "Failed to revise roadmap using AI." });
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '{}';

    let revisedStructure;
    try {
      revisedStructure = JSON.parse(rawContent);
    } catch (e) {
      console.error("Revision parsing failed, cleaning match attempt:", rawContent);
      const cleanContent = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      const jsonMatch = cleanContent.match(/```json?\s*([\s\S]*?)\s*```/i);
      if (jsonMatch?.[1]) {
        revisedStructure = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error("Failed to parse JSON from AI revision: " + cleanContent);
      }
    }

    // Deterministically reschedule daily plan
    const dailySchedule = generateDailySchedule(revisedStructure.phases, existing.profile);
    const newVersionNum = (existing.currentVersion || 1) + 1;

    const updatedRoadmap = {
      ...existing,
      currentVersion: newVersionNum,
      title: revisedStructure.title || existing.title,
      difficulty: revisedStructure.difficulty || existing.difficulty,
      phases: revisedStructure.phases,
      dailySchedule,
      versions: [
        ...existing.versions,
        {
          version: newVersionNum,
          createdAt: new Date().toISOString(),
          title: revisedStructure.title || existing.title,
          phases: revisedStructure.phases,
          dailySchedule
        }
      ]
    };

    await upsertRoadmap(updatedRoadmap);
    return res.json(updatedRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/revise error:", error);
    return res.status(500).json({ message: "Failed to revise learning roadmap." });
  }
});

// 4. POST /api/roadmap/progress -> Updates task progress and auto-reschedules delays
router.post('/roadmap/progress', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { taskId, progress } = req.body; // progress: 'pending' | 'completed' | 'partially' | 'missed'
    
    const existing = await findRoadmapByUserId(userId);
    if (!existing) {
      return res.status(404).json({ message: "Roadmap not found." });
    }

    let taskModified = false;
    let modifiedTaskName = "";
    
    // Update progress in dailySchedule
    const updatedDailySchedule = existing.dailySchedule.map(day => {
      const tasks = day.tasks.map(t => {
        if (t.id === taskId) {
          taskModified = true;
          modifiedTaskName = t.label;
          return { ...t, progress };
        }
        return t;
      });
      return { ...day, tasks };
    });

    if (!taskModified) {
      return res.status(404).json({ message: "Task not found in active roadmap." });
    }

    // Adaptive rescheduling logic:
    // If a task is marked 'missed', find all remaining days (days after this one)
    // and shift future pending tasks by 1 study day if there's an active study delay.
    let finalDailySchedule = updatedDailySchedule;

    if (progress === 'missed') {
      // Find the day this task belongs to
      const dayIndex = updatedDailySchedule.findIndex(day => day.tasks.some(t => t.id === taskId));
      
      if (dayIndex !== -1 && dayIndex < updatedDailySchedule.length - 1) {
        // Collect the missed task's metadata
        const missedTask = updatedDailySchedule[dayIndex].tasks.find(t => t.id === taskId);
        
        // Remove the missed task from its original day (or mark it as moved)
        // and append it to the next active study day's tasks list
        let rescheduled = false;
        
        for (let i = dayIndex + 1; i < updatedDailySchedule.length; i++) {
          if (!updatedDailySchedule[i].isRestDay) {
            // Push missed task to the next day's task list
            finalDailySchedule[i].tasks.unshift({
              ...missedTask,
              progress: 'pending' // Reset progress for the new scheduled day
            });
            rescheduled = true;
            break;
          }
        }
        
        // Remove from original day if shifted
        if (rescheduled) {
          finalDailySchedule[dayIndex].tasks = finalDailySchedule[dayIndex].tasks.filter(t => t.id !== taskId);
        }
      }
    }

    const updatedRoadmap = {
      ...existing,
      dailySchedule: finalDailySchedule
    };

    await upsertRoadmap(updatedRoadmap);
    return res.json(updatedRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/progress error:", error);
    return res.status(500).json({ message: "Failed to update learning progress." });
  }
});

// 5. POST /api/roadmap/chat -> Mentoring assistant conversation handler
router.post('/roadmap/chat', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ message: "Chat query message is required." });
    }

    const existing = await findRoadmapByUserId(userId);
    const apiKey = String(process.env.GROK_API_KEY || '').trim();
    const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

    if (!apiKey) {
      return res.status(500).json({ message: "GROK_API_KEY is not configured in backend environment." });
    }

    const contextRoadmap = existing 
      ? `Active Roadmap Title: "${existing.title}"
Difficulty: ${existing.difficulty}
Goal: ${existing.goal}
Phases: ${JSON.stringify(existing.phases.map(p => ({ title: p.title, milestones: p.milestones.map(m => m.title) })))}`
      : 'No active roadmap generated yet.';

    const systemInstruction = `You are a warm, wise academic learning mentor named EducoAssist.
You are chatting with a student regarding their learning plans.

Current Roadmap Context:
${contextRoadmap}

Guidelines:
1. Explain academic concepts, prerequisites, or difficulty factors clearly.
2. If the user mentions confusion (e.g. "I don't understand recursion"), provide a simpler explanation, analogy, or sample exercise.
3. Be conversational, direct, and supportive. Use simple text markdown.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: message }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Roadmap chat Groq failure:", err);
      return res.status(500).json({ message: "Failed to fetch response from AI Mentor." });
    }

    const data = await response.json();
    let reply = data.choices?.[0]?.message?.content || "I'm listening. How can I help you with your learning goals today?";
    
    // Clean thinking block if present
    reply = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    return res.json({ reply });
  } catch (error) {
    console.error("POST /api/roadmap/chat error:", error);
    return res.status(500).json({ message: "Failed to communicate with AI Mentor." });
  }
});

// 6. GET /api/roadmap/versions -> Get all versions of a roadmap
router.get('/roadmap/versions', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const roadmap = await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.json([]);
    }
    return res.json(roadmap.versions || []);
  } catch (error) {
    console.error("GET /api/roadmap/versions error:", error);
    return res.status(500).json({ message: "Failed to fetch roadmap versions." });
  }
});

// 7. POST /api/roadmap/restore-version -> Restore a specific version
router.post('/roadmap/restore-version', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { version } = req.body;
    
    const roadmap = await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }

    const versionToRestore = roadmap.versions.find(v => v.version === Number(version));
    if (!versionToRestore) {
      return res.status(404).json({ message: "Specified version not found in history." });
    }

    const updatedRoadmap = {
      ...roadmap,
      currentVersion: versionToRestore.version,
      title: versionToRestore.title,
      phases: versionToRestore.phases,
      dailySchedule: versionToRestore.dailySchedule
    };

    await upsertRoadmap(updatedRoadmap);
    return res.json(updatedRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/restore-version error:", error);
    return res.status(500).json({ message: "Failed to restore version." });
  }
});

export default router;
