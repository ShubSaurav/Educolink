import { Router } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { requireAuth } from '../middleware/auth.js';
import { findRoadmapByUserId, upsertRoadmap, findRoadmapById, listRoadmapsByUserId, deleteRoadmapById } from '../lib/db.js';
import { randomUUID } from 'crypto';
import { askAI } from '../lib/ai.js';

const router = Router();
const syllabusUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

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

// DELETE /api/roadmap/:id -> Delete a specific roadmap or draft
router.delete('/roadmap/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { id } = req.params;
    const deleted = await deleteRoadmapById(id, userId);
    if (!deleted) {
      return res.status(404).json({ message: "Roadmap not found or already deleted." });
    }
    return res.json({ success: true, message: "Roadmap deleted successfully." });
  } catch (error) {
    console.error("DELETE /api/roadmap/:id error:", error);
    return res.status(500).json({ message: "Failed to delete roadmap." });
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

    let rawContent = '{}';
    try {
      rawContent = await askAI({
        systemInstruction,
        userPrompt,
        jsonMode: true
      });
    } catch (err) {
      console.error("Roadmap generation AI failure:", err);
      return res.status(500).json({ message: err.message || "Failed to generate roadmap from AI." });
    }
    
    // Parse generated roadmap structure
    let roadmapStructure = rawContent.data;
    if (!roadmapStructure) {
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

    // Prune existing roadmap structure to keep token usage small and prevent entity limits
    const prunedPhases = (existing.phases || []).map(p => ({
      id: p.id,
      title: p.title,
      durationDays: p.durationDays,
      estimatedHours: p.estimatedHours,
      milestones: (p.milestones || []).map(m => ({
        id: m.id,
        title: m.title,
        topics: (m.topics || []).slice(0, 10),
        tasks: (m.tasks || []).slice(0, 10),
        estimatedHours: m.estimatedHours,
        outcome: m.outcome
      }))
    }));

    const userPrompt = `Existing Roadmap:
${JSON.stringify({ title: existing.title, difficulty: existing.difficulty, phases: prunedPhases })}

User Feedback:
"${feedback.slice(0, 5000)}"

Please output the revised phases matching the JSON schema.`;

    let rawContent = '{}';
    try {
      rawContent = await askAI({
        systemInstruction,
        userPrompt,
        jsonMode: true
      });
    } catch (err) {
      console.error("Roadmap revision AI failure:", err);
      return res.status(500).json({ message: err.message || "Failed to revise roadmap using AI." });
    }

    let revisedStructure = rawContent.data;
    if (!revisedStructure) {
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
    const { taskId, progress, roadmapId } = req.body; // progress: 'pending' | 'completed' | 'partially' | 'missed'
    
    const existing = roadmapId ? await findRoadmapById(roadmapId) : await findRoadmapByUserId(userId);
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

// POST /api/roadmap/shift-task -> Shifts a task from one day to another day
router.post('/roadmap/shift-task', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { taskId, fromDayIndex, toDayIndex, roadmapId } = req.body;

    if (!taskId || !toDayIndex) {
      return res.status(400).json({ message: "taskId and toDayIndex are required." });
    }

    const roadmap = roadmapId ? await findRoadmapById(roadmapId) : await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }

    const dailySchedule = [...(roadmap.dailySchedule || [])];
    const targetIdx = Number(toDayIndex) - 1;

    // Ensure target day exists or extend calendar
    while (dailySchedule.length <= targetIdx) {
      const nextDayNum = dailySchedule.length + 1;
      dailySchedule.push({
        dayIndex: nextDayNum,
        dayOfWeek: `Day ${nextDayNum}`,
        isRestDay: false,
        tasks: []
      });
    }

    // Find and remove task from source day
    let movedTask = null;
    if (fromDayIndex) {
      const sourceIdx = Number(fromDayIndex) - 1;
      if (dailySchedule[sourceIdx]) {
        const taskIdx = dailySchedule[sourceIdx].tasks?.findIndex(t => t.id === taskId);
        if (taskIdx >= 0) {
          movedTask = dailySchedule[sourceIdx].tasks.splice(taskIdx, 1)[0];
        }
      }
    }

    // If not found in specified fromDayIndex, search everywhere
    if (!movedTask) {
      for (let d of dailySchedule) {
        const taskIdx = d.tasks?.findIndex(t => t.id === taskId);
        if (taskIdx >= 0) {
          movedTask = d.tasks.splice(taskIdx, 1)[0];
          break;
        }
      }
    }

    if (!movedTask) {
      return res.status(404).json({ message: "Task not found." });
    }

    // Append to destination day
    dailySchedule[targetIdx].tasks = dailySchedule[targetIdx].tasks || [];
    dailySchedule[targetIdx].tasks.push({
      ...movedTask,
      progress: movedTask.progress === 'completed' ? 'completed' : 'pending',
      shiftedFromDay: fromDayIndex || null
    });

    roadmap.dailySchedule = dailySchedule;
    roadmap.updatedAt = new Date().toISOString();

    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/shift-task error:", error);
    return res.status(500).json({ message: "Failed to shift task." });
  }
});

// POST /api/roadmap/edit-task -> Edits title, hours, or category of a task
router.post('/roadmap/edit-task', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { taskId, title, label, estimatedHours, category, roadmapId } = req.body;

    if (!taskId) {
      return res.status(400).json({ message: "taskId is required." });
    }

    const roadmap = roadmapId ? await findRoadmapById(roadmapId) : await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }

    let found = false;
    for (let day of (roadmap.dailySchedule || [])) {
      for (let t of (day.tasks || [])) {
        if (t.id === taskId) {
          if (title !== undefined) t.title = String(title).trim();
          if (label !== undefined) t.label = String(label || title).trim();
          if (!t.title) t.title = t.label;
          if (estimatedHours !== undefined) {
            t.estimatedHours = Number(estimatedHours) || 1;
            t.scheduledHours = Number(estimatedHours) || 1;
          }
          if (category !== undefined) {
            t.category = String(category);
          }
          found = true;
          break;
        }
      }
      if (found) break;
    }

    if (!found) {
      return res.status(404).json({ message: "Task not found." });
    }

    roadmap.updatedAt = new Date().toISOString();
    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/edit-task error:", error);
    return res.status(500).json({ message: "Failed to edit task." });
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
3. Be conversational, direct, and supportive. Use simple text markdown without pipe tables or generic emojis.`;

    let reply = "I'm listening. How can I help you with your learning goals today?";
    try {
      reply = await askAI({
        systemInstruction,
        userPrompt: message,
        jsonMode: false
      });
    } catch (err) {
      console.error("Roadmap chat AI failure:", err);
      return res.status(500).json({ message: "Failed to fetch response from AI Mentor." });
    }
    
    // Clean thinking block if present
    reply = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    return res.json({ reply });
  } catch (error) {
    console.error("POST /api/roadmap/chat error:", error);
    return res.status(500).json({ message: "Failed to communicate with AI Mentor." });
  }
});

// GET /api/roadmap/detail/:id -> Fetch specific roadmap by id with dedicated calendar and chat history
router.get('/roadmap/detail/:id', requireAuth, async (req, res) => {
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
    return res.json(roadmap);
  } catch (error) {
    console.error("GET /api/roadmap/detail/:id error:", error);
    return res.status(500).json({ message: "Failed to retrieve roadmap." });
  }
});

// POST /api/roadmap/architect-chat -> Conversational AI Guide for study plan architecture & updates
router.post('/roadmap/architect-chat', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { roadmapId, message, chatHistory = [], planDraft = {} } = req.body;
    
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ message: "Message is required." });
    }

    let currentRoadmap = null;
    if (roadmapId) {
      currentRoadmap = await findRoadmapById(roadmapId);
    }

    const isAlreadyFinalized = Boolean(currentRoadmap?.isFinalized);
    const currentScheduleContext = isAlreadyFinalized
      ? `This is an ACTIVE study plan titled "${currentRoadmap.title}".
Goal: "${currentRoadmap.goal}". Total Days: ${currentRoadmap.dailySchedule?.length || 30}.
Tasks Completed: ${currentRoadmap.dailySchedule?.flatMap(d => d.tasks || []).filter(t => t.progress === 'completed').length || 0}.`
      : `Current in-progress plan draft blueprint:
${JSON.stringify(planDraft, null, 2)}`;

    const systemInstruction = `You are the EducoLink AI Study Architect.
Your mission is to conversationally guide students in architecting realistic, high-impact study plans and assigning deadlines to their personal timetable.

Context:
${currentScheduleContext}

CRITICAL DESIGN & TONE GUIDELINES (MANDATORY):
- NEVER start with generic robotic greetings like "### 👋 Hi! Let's shape..." or "Certainly!". Jump straight into professional planning.
- NEVER use generic cheesy emojis (strictly NO 👋, 🎯, 🚀, 📌, 💡, 🧠, etc.). Keep the presentation modern, clean, and mature.
- NEVER use markdown/ASCII pipe tables with '|' or dashed lines '|---|'.
- Use clean markdown section headings on their own lines using ### (e.g. ### Study Architecture, ### Tailoring Questions, ### 3-Phase Roadmap).
- Use clean numbered points (1., 2., 3.) with bold labels for planning parameters (e.g. 1. **Target Timeline:**, 2. **Daily Hours:**, 3. **Focus Areas:**).
- Write like a senior engineering mentor or academic architect: crisp, articulate, and actionable.

Workflow Guidelines:
1. If the student specifies a topic (e.g., System Design, DSA, UPSC):
   - Immediately set realistic defaults (e.g. 30 days, 2 hours/day).
   - Ask 2-3 focused questions to refine their schedule.
   - Outline a 3-phase roadmap: Foundations, Core Practice, High-Yield Revision & Mock Design.
2. Whenever you have gathered details or updated any parameter, ALWAYS output an updated JSON draft blueprint at the end of your response inside a \`\`\`json-draft code block:
\`\`\`json-draft
{
  "title": "Concise plan title (e.g. System Design Mastery)",
  "goal": "Clear learning goal",
  "subject": "Main subject area",
  "availableDays": 30,
  "hoursPerDay": 2,
  "examDate": "YYYY-MM-DD or empty string",
  "difficulty": "beginner|intermediate|advanced",
  "phasesSummary": ["Phase 1: Foundations", "Phase 2: Core Practice", "Phase 3: Revision & Mocks"],
  "readyToFinalize": true
}
\`\`\`
3. If the plan is already finalized:
   - Provide direct study guidance, concept summaries, or deadline adjustments.`;

    const historyText = Array.isArray(chatHistory) 
      ? chatHistory.slice(-8).map(m => `${m.role === 'user' ? 'Student' : 'AI Architect'}: ${m.text}`).join('\n')
      : '';
    const userPrompt = historyText
      ? `Previous conversation:\n${historyText}\n\nStudent: ${message}`
      : `Student: ${message}`;

    let reply = "I'm your AI Study Architect! What exam, subject, or skill do you want to master?";
    try {
      reply = await askAI({
        systemInstruction,
        userPrompt,
        jsonMode: false
      });
    } catch (err) {
      console.error("Architect chat AI failure:", err);
      return res.status(500).json({ message: "Failed to fetch response from AI Architect." });
    }

    reply = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    let extractedDraft = planDraft || {};
    const draftMatch = reply.match(/```json-draft\s*([\s\S]*?)\s*```/);
    if (draftMatch) {
      try {
        const parsed = JSON.parse(draftMatch[1]);
        extractedDraft = { ...extractedDraft, ...parsed };
      } catch (e) {
        console.warn("Could not parse json-draft block:", e.message);
      }
    }

    let cleanReply = reply.replace(/```json-draft[\s\S]*?```/g, '').trim();
    // Strip generic emojis
    cleanReply = cleanReply.replace(/[👋✅📌🎯📦🧠💡🚀⚠️🤖✨🔥👉]/g, '');
    // Strip awkward waving greeting prefixes like "### Hi! Let's..."
    cleanReply = cleanReply.replace(/^#{1,4}\s*(?:Hi|Hello|Hey)!?\s*(?:Let'?s\s+(?:shape|build|create)\s+a?\s*)/i, '### Planning for ');

    const updatedChatHistory = [
      ...(Array.isArray(chatHistory) ? chatHistory : []),
      { role: 'user', text: message, timestamp: new Date().toISOString() },
      { role: 'assistant', text: cleanReply, timestamp: new Date().toISOString() }
    ];

    if (currentRoadmap) {
      currentRoadmap.chatHistory = updatedChatHistory;
      if (extractedDraft && Object.keys(extractedDraft).length > 0) {
        currentRoadmap.draftBlueprint = extractedDraft;
      }
      currentRoadmap.updatedAt = new Date().toISOString();
      await upsertRoadmap(currentRoadmap);
    }

    return res.json({
      reply: cleanReply,
      draft: extractedDraft,
      chatHistory: updatedChatHistory,
      roadmapId: currentRoadmap?.id || roadmapId
    });
  } catch (error) {
    console.error("POST /api/roadmap/architect-chat error:", error);
    return res.status(500).json({ message: "Failed to process chat with AI Architect." });
  }
});

// POST /api/roadmap/finalize-from-chat -> Finalize plan and assign all deadlines to dedicated calendar
router.post('/roadmap/finalize-from-chat', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { roadmapId, profile, chatHistory = [], title } = req.body;

    if (!profile || (!profile.goal && !profile.subject)) {
      return res.status(400).json({ message: "Valid profile or goal is required to finalize study plan." });
    }

    const availableDays = Number(profile.availableDays) || 30;
    const hoursPerDay = Number(profile.hoursPerDay) || 2;
    const effectiveProfile = {
      id: roadmapId || 'roadmap_' + Math.random().toString(36).substr(2, 9),
      goal: profile.goal || `${profile.subject || 'Academic'} Mastery Plan`,
      subject: profile.subject || 'General Academic',
      currentLevel: profile.difficulty || 'intermediate',
      availableDays,
      hoursPerDay,
      examDate: profile.examDate || null,
      preferredStudyStyle: profile.preferredStudyStyle || ['practice', 'revision'],
      schedule: {
        Monday: hoursPerDay,
        Tuesday: hoursPerDay,
        Wednesday: hoursPerDay,
        Thursday: hoursPerDay,
        Friday: hoursPerDay,
        Saturday: hoursPerDay,
        Sunday: Math.max(0, hoursPerDay - 1)
      }
    };

    const { totalHours, feasibilityScore } = calculateFeasibility(effectiveProfile);

    // AI prompt to structure the phases and milestones
    const systemInstruction = `You are an expert curriculum and study planner architect.
Generate a structured learning roadmap in JSON format matching the student's goal.
JSON Schema:
{
  "title": "String",
  "difficulty": "Beginner|Intermediate|Advanced",
  "phases": [
    {
      "id": "phase-1",
      "title": "Phase Title",
      "durationDays": 7,
      "estimatedHours": 14,
      "milestones": [
        {
          "id": "m1",
          "title": "Milestone Title",
          "topics": ["Topic 1", "Topic 2"],
          "tasks": ["Task 1", "Task 2"],
          "estimatedHours": 7,
          "outcome": "Clear learning outcome"
        }
      ]
    }
  ]
}
Return ONLY valid JSON.`;

    const userPrompt = `Create a ${availableDays}-day roadmap for:
Goal: ${effectiveProfile.goal}
Subject: ${effectiveProfile.subject}
Daily Hours: ${hoursPerDay}
Exam Date: ${effectiveProfile.examDate || 'None'}
Difficulty: ${effectiveProfile.currentLevel}`;

    let roadmapStructure = null;
    try {
      const rawContent = await askAI({ systemInstruction, userPrompt, jsonMode: true });
      const cleanContent = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        roadmapStructure = JSON.parse(jsonMatch[0]);
      }
    } catch (err) {
      console.warn("AI generation error, falling back to structured blueprint:", err);
    }

    if (!roadmapStructure || !Array.isArray(roadmapStructure.phases) || roadmapStructure.phases.length === 0) {
      const summaries = profile.phasesSummary?.length ? profile.phasesSummary : [
        "Phase 1: Core Fundamentals & Prerequisite Foundations",
        "Phase 2: Targeted Practice & Deep Concepts",
        "Phase 3: High-Yield Revision & Mock Test Drills"
      ];
      const phaseDays = Math.max(1, Math.floor(availableDays / summaries.length));
      roadmapStructure = {
        title: title || profile.title || `Personalized ${effectiveProfile.goal} Schedule`,
        difficulty: effectiveProfile.currentLevel || 'Intermediate',
        phases: summaries.map((s, idx) => ({
          id: `phase-${idx + 1}`,
          title: s,
          durationDays: idx === summaries.length - 1 ? (availableDays - (phaseDays * (summaries.length - 1))) : phaseDays,
          estimatedHours: phaseDays * hoursPerDay,
          milestones: [
            {
              id: `m-${idx + 1}-1`,
              title: `${s} - Milestone 1`,
              topics: [`${effectiveProfile.subject} Module ${idx + 1}`],
              tasks: [`Study and take notes for ${s}`, `Solve 5 focused practice exercises`],
              estimatedHours: Math.ceil(phaseDays * hoursPerDay * 0.5),
              outcome: `Solid grasp of ${s}`
            },
            {
              id: `m-${idx + 1}-2`,
              title: `${s} - Milestone 2 & Assessment`,
              topics: [`Revision and problem-solving`],
              tasks: [`Self-assessment quiz`, `Review mistakes & formula recap`],
              estimatedHours: Math.floor(phaseDays * hoursPerDay * 0.5),
              outcome: `Mastery verification for ${s}`
            }
          ]
        }))
      };
    }

    const dailySchedule = generateDailySchedule(roadmapStructure.phases, effectiveProfile);

    const finalizedRoadmap = {
      id: effectiveProfile.id,
      userId,
      goal: effectiveProfile.goal,
      title: title || roadmapStructure.title || `${effectiveProfile.subject} Study Plan`,
      difficulty: roadmapStructure.difficulty || 'Intermediate',
      profile: effectiveProfile,
      totalHours,
      feasibilityScore,
      phases: roadmapStructure.phases,
      dailySchedule,
      chatHistory: chatHistory.length > 0 ? chatHistory : [
        { role: 'assistant', text: `🎉 Plan "${title || roadmapStructure.title}" has been finalized! All daily deadlines have been assigned to your dedicated calendar.`, timestamp: new Date().toISOString() }
      ],
      isFinalized: true,
      isDraft: false,
      currentVersion: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await upsertRoadmap(finalizedRoadmap);
    return res.json(finalizedRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/finalize-from-chat error:", error);
    return res.status(500).json({ message: "Failed to finalize roadmap calendar from chat." });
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

// 8. POST /api/roadmap/from-syllabus -> Generates roadmap from syllabus text or file
router.post('/roadmap/from-syllabus', requireAuth, syllabusUpload.single('file'), async (req, res) => {
  try {
    const userId = req.auth.userId;
    let syllabusContent = String(req.body.syllabusText || '').trim();

    if (req.file) {
      const mimetype = String(req.file.mimetype || '').toLowerCase();
      const originalName = String(req.file.originalname || '').toLowerCase();
      try {
        if (mimetype.includes('pdf') || originalName.endsWith('.pdf')) {
          const parser = new PDFParse({ data: req.file.buffer });
          const parsed = await parser.getText();
          syllabusContent = String(parsed?.text || '').trim();
        } else {
          syllabusContent = req.file.buffer.toString('utf-8').trim();
        }
      } catch (err) {
        console.error("Failed to parse uploaded syllabus file:", err);
        return res.status(400).json({ message: "Could not read syllabus file. Please ensure it is a valid PDF or text file." });
      }
    }

    if (!syllabusContent) {
      return res.status(400).json({ message: "Please provide syllabus text or upload a syllabus file." });
    }

    const subject = String(req.body.subject || 'General').trim();
    const examDate = req.body.examDate ? new Date(req.body.examDate) : null;
    let calculatedDays = Number(req.body.availableDays) || 30;

    if (examDate && !isNaN(examDate.getTime())) {
      const today = new Date();
      const diffTime = examDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays > 0) {
        calculatedDays = Math.min(180, Math.max(3, diffDays));
      }
    }

    const hoursPerDay = Number(req.body.hoursPerDay) || 2;
    const goal = String(req.body.goal || `${subject} Exam & Mastery Prep`).trim();

    const profile = {
      goal,
      subject,
      examDate: req.body.examDate || null,
      currentLevel: req.body.difficulty || 'intermediate',
      availableDays: calculatedDays,
      hoursPerDay,
      preferredStudyStyle: ['high-yield', 'practice', 'revision'],
      schedule: {
        Monday: hoursPerDay,
        Tuesday: hoursPerDay,
        Wednesday: hoursPerDay,
        Thursday: hoursPerDay,
        Friday: hoursPerDay,
        Saturday: hoursPerDay,
        Sunday: Math.max(0, hoursPerDay - 0.5),
      }
    };

    const { totalHours, feasibilityScore } = calculateFeasibility(profile);

    const systemInstruction = `You are a world-class academic study planner and exam strategist.
Your task is to analyze the provided syllabus and design an optimal, date-bounded study roadmap JSON for a student preparing for an exam.

JSON Schema format:
{
  "title": "Clear concise title e.g. NEET Physics 30-Day Masterplan",
  "goal": "Core objective string",
  "difficulty": "Beginner|Intermediate|Advanced",
  "phases": [
    {
      "id": "phase-1",
      "title": "Phase 1: High-Weightage Foundations",
      "durationDays": 7,
      "estimatedHours": 14,
      "milestones": [
        {
          "id": "m1",
          "title": "Milestone title",
          "topics": ["topic 1", "topic 2"],
          "tasks": ["Task 1 description", "Task 2 practice"],
          "estimatedHours": 4,
          "outcome": "Clear learning outcome"
        }
      ]
    }
  ]
}

Guidelines:
1. Divide the syllabus into 3-5 logical phases (e.g. Core Foundations -> In-Depth Problem Solving -> Mock Tests & High-Yield Revision).
2. Prioritize high-frequency and prerequisite topics first.
3. Total hours across all phases should roughly match ~${totalHours} hours across ${calculatedDays} available days.
4. Return ONLY valid JSON starting with { and ending with }.`;

    const userPrompt = `Subject: ${subject}
Target Goal: ${goal}
Available Days: ${calculatedDays} days
Daily Study Hours: ${hoursPerDay}h (Total: ${totalHours}h)
Target Exam Date: ${req.body.examDate || 'Not specified'}

Syllabus Excerpt:
${syllabusContent.slice(0, 10000)}

Please generate the structured roadmap JSON:`;

    let rawContent = '{}';
    try {
      rawContent = await askAI({
        systemInstruction,
        userPrompt,
        jsonMode: true
      });
    } catch (err) {
      console.error("Roadmap from syllabus AI failure:", err);
      return res.status(500).json({ message: err.message || "Failed to generate roadmap from syllabus." });
    }

    let roadmapStructure = rawContent.data;
    if (!roadmapStructure) {
      try {
        roadmapStructure = typeof rawContent === 'object' ? rawContent : JSON.parse(rawContent);
      } catch (e) {
        const cleanContent = String(rawContent).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        const jsonMatch = cleanContent.match(/```json?\s*([\s\S]*?)\s*```/i);
        if (jsonMatch?.[1]) {
          roadmapStructure = JSON.parse(jsonMatch[1]);
        } else {
          throw new Error("Failed to parse AI roadmap: " + cleanContent);
        }
      }
    }

    const dailySchedule = generateDailySchedule(roadmapStructure.phases, profile);

    const initialRoadmap = {
      id: 'roadmap_' + Math.random().toString(36).substr(2, 9),
      userId,
      goal,
      subject,
      examDate: req.body.examDate || null,
      profile,
      currentVersion: 1,
      feasibilityScore,
      totalHours,
      title: roadmapStructure.title || `${subject} Syllabus Roadmap`,
      difficulty: roadmapStructure.difficulty || 'Intermediate',
      phases: roadmapStructure.phases,
      dailySchedule,
      versions: [
        {
          version: 1,
          createdAt: new Date().toISOString(),
          title: roadmapStructure.title || `${subject} Syllabus Roadmap`,
          phases: roadmapStructure.phases,
          dailySchedule
        }
      ]
    };

    await upsertRoadmap(initialRoadmap);
    return res.json(initialRoadmap);
  } catch (error) {
    console.error("POST /api/roadmap/from-syllabus error:", error);
    return res.status(500).json({ message: error.message || "Failed to generate roadmap from syllabus." });
  }
});

// 9. POST /api/roadmap/milestone-study-aids -> Generates flashcards & quiz for a milestone
router.post('/roadmap/milestone-study-aids', requireAuth, async (req, res) => {
  try {
    const { milestoneTitle, topics = [], outcome = '', subject = 'General' } = req.body;
    if (!milestoneTitle) {
      return res.status(400).json({ message: "Milestone title is required." });
    }

    const systemInstruction = `You are an expert academic tutor creating quick study materials.
Generate:
1. 5 High-Yield Flashcards (front: Question/Concept prompt, back: Clear concise answer or formula).
2. 3 Multiple-Choice Practice Quiz Questions (question, 4 options, correctIndex 0-3, explanation).

Return strictly JSON matching this schema:
{
  "flashcards": [
    { "front": "string", "back": "string" }
  ],
  "quiz": [
    {
      "question": "string",
      "options": ["string", "string", "string", "string"],
      "correctIndex": 0,
      "explanation": "string"
    }
  ]
}
Return only raw JSON.`;

    const userPrompt = `Subject: ${subject}
Milestone: ${milestoneTitle}
Key Topics: ${Array.isArray(topics) ? topics.join(', ') : topics}
Expected Outcome: ${outcome || 'Comprehensive understanding'}

Generate 5 flashcards and 3 quiz questions for this milestone:`;

    const rawContent = await askAI({
      systemInstruction,
      userPrompt,
      jsonMode: true
    });

    let result = rawContent.data;
    if (!result) {
      try {
        result = typeof rawContent === 'object' ? rawContent : JSON.parse(rawContent);
      } catch (e) {
        const cleanContent = String(rawContent).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        const jsonMatch = cleanContent.match(/```json?\s*([\s\S]*?)\s*```/i);
        if (jsonMatch?.[1]) {
          result = JSON.parse(jsonMatch[1]);
        } else {
          result = { flashcards: [], quiz: [] };
        }
      }
    }

    return res.json({
      flashcards: Array.isArray(result?.flashcards) ? result.flashcards : [],
      quiz: Array.isArray(result?.quiz) ? result.quiz : []
    });
  } catch (error) {
    console.error("POST /api/roadmap/milestone-study-aids error:", error);
    return res.status(500).json({ message: "Failed to generate study aids." });
  }
});

// 10. POST /api/roadmap/custom-task -> Adds a custom task to a specific day
router.post('/roadmap/custom-task', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { dayIndex, label, estimatedHours = 1, category = 'indigo', roadmapId } = req.body;
    if (!dayIndex || !label) {
      return res.status(400).json({ message: "Day index and task label are required." });
    }

    const roadmap = roadmapId ? await findRoadmapById(roadmapId) : await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.status(404).json({ message: "No active roadmap found." });
    }

    const idx = Number(dayIndex) - 1;
    if (idx < 0 || idx >= (roadmap.dailySchedule || []).length) {
      return res.status(400).json({ message: "Invalid day index." });
    }

    const newTask = {
      id: `task_${randomUUID().slice(0, 8)}`,
      milestoneId: 'custom',
      milestoneTitle: category ? category.toUpperCase() : 'Custom Goal',
      phaseId: 'custom',
      phaseTitle: 'Self-Directed Task',
      label: String(label).trim(),
      title: String(label).trim(),
      category: String(category || 'indigo'),
      estimatedHours: Number(estimatedHours) || 1,
      scheduledHours: Number(estimatedHours) || 1,
      progress: 'pending',
      isCustom: true
    };

    roadmap.dailySchedule[idx].tasks = roadmap.dailySchedule[idx].tasks || [];
    roadmap.dailySchedule[idx].tasks.push(newTask);
    roadmap.updatedAt = new Date().toISOString();

    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/custom-task error:", error);
    return res.status(500).json({ message: "Failed to add custom task." });
  }
});

// 11. POST /api/roadmap/rebalance -> Smart rebalance of remaining unfinished tasks
router.post('/roadmap/rebalance', requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId;
    const roadmap = await findRoadmapByUserId(userId);
    if (!roadmap) {
      return res.status(404).json({ message: "No active roadmap found." });
    }

    const schedule = roadmap.dailySchedule || [];
    if (schedule.length === 0) {
      return res.json(roadmap);
    }

    // Collect all pending, missed, or partially completed tasks
    const uncompletedTasks = [];
    schedule.forEach(day => {
      (day.tasks || []).forEach(t => {
        if (t.progress !== 'completed') {
          uncompletedTasks.push({ ...t, progress: 'pending' });
        }
      });
    });

    if (uncompletedTasks.length === 0) {
      return res.json(roadmap);
    }

    // Clear unfinished tasks from all days
    const rebalancedSchedule = schedule.map(day => ({
      ...day,
      tasks: (day.tasks || []).filter(t => t.progress === 'completed')
    }));

    // Re-distribute uncompleted tasks across available non-rest days
    const nonRestDays = rebalancedSchedule.filter(d => !d.isRestDay);
    if (nonRestDays.length === 0) {
      // If all are rest days, just place on all days
      nonRestDays.push(...rebalancedSchedule);
    }

    uncompletedTasks.forEach((task, index) => {
      const targetDay = nonRestDays[index % nonRestDays.length];
      targetDay.tasks.push(task);
    });

    roadmap.dailySchedule = rebalancedSchedule;
    roadmap.updatedAt = new Date().toISOString();

    await upsertRoadmap(roadmap);
    return res.json(roadmap);
  } catch (error) {
    console.error("POST /api/roadmap/rebalance error:", error);
    return res.status(500).json({ message: "Failed to rebalance study schedule." });
  }
});

export default router;

