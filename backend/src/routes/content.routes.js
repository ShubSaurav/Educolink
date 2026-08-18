import { Router } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { requireAuth, requirePremium } from '../middleware/auth.js';
import {
  modules,
  breakZoneActivities,
  motivationalQuotes,
} from '../constants/content.js';

const router = Router();
const syllabusUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function clampAnswer(answer, maxWords = 220) {
  const raw = String(answer || '').replace(/\r/g, '').trim();
  if (!raw) return 'No response generated.';

  const tokens = raw.split(/(\s+)/);
  let wordCount = 0;
  const kept = [];

  for (const token of tokens) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      kept.push(token);
      continue;
    }

    wordCount += 1;
    if (wordCount > maxWords) {
      break;
    }
    kept.push(token);
  }

  const trimmed = kept.join('').replace(/[ \t]+\n/g, '\n').trim();
  if (wordCount <= maxWords) return trimmed;
  return `${trimmed}\n\n...[Response shortened for smoother app performance]`;
}

function formatAssistAnswer(answer = '') {
  const knownHeadings = [
    'Concept Snapshot',
    'Step-by-Step Explanation',
    'Worked Example',
    'Key Illustration',
    'Common Mistakes',
    'Practice Question with Final Answer',
    'Goal Snapshot',
    'Weekly Plan Table (Day-wise)',
    'Daily Time Split',
    'Worked Example Task for Day 1',
    'Key Task Notes',
    'Revision and Self-Test Checklist',
    'Syllabus Snapshot',
    'Priority Buckets (High/Medium/Low with reasons)',
    '4-Week Roadmap (Week-wise focus)',
    'Daily Study Flowchart (Mon-Sun tasks)',
    'Revision + Test Strategy',
  ];

  let text = String(answer || '').replace(/\r/g, '').trim();
  if (!text) {
    return 'No response generated.';
  }

  text = text.replace(/\s+#{1,6}\s+/g, '\n\n### ');

  for (const heading of knownHeadings) {
    const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:\\*\\*${escaped}\\*\\*|#{1,6}\\s+${escaped}|${escaped}:?)`, 'gi');
    text = text.replace(regex, (match) => {
      const plain = match.replace(/^[#\s]+/, '').replace(/\*\*/g, '').replace(/:$/, '').trim();
      return `\n\n**${plain}**\n`;
    });
  }

  text = text.replace(/\s([*-])\s+/g, '\n- ');
  text = text.replace(/\s(\d+[.)])\s+/g, '\n$1 ');
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  return text;
}

function normalizeWebResults(results = []) {
  return results
    .filter((item) => item && item.title && item.link)
    .map((item) => ({
      title: String(item.title),
      snippet: String(item.snippet || item.description || 'No summary available.'),
      link: String(item.link),
      displayLink: String(item.displayLink || ''),
    }));
}

router.get('/modules', (_req, res) => {
  return res.json({ modules });
});

router.get('/break-zone/activities', (_req, res) => {
  return res.json({ items: breakZoneActivities });
});

router.get('/quotes/random', (_req, res) => {
  const randomQuote = motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)];
  return res.json({ quote: randomQuote });
});

router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();

  if (!q) {
    return res.status(400).json({ message: 'Query parameter q is required' });
  }

  const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`;

  const response = await fetch(url);
  if (!response.ok) {
    return res.status(502).json({ message: 'Upstream search provider failed' });
  }

  const data = await response.json();
  const titles = data?.[1] || [];
  const descriptions = data?.[2] || [];
  const links = data?.[3] || [];

  const results = titles.map((title, idx) => ({
    title,
    description: descriptions[idx] || 'No summary available.',
    link: links[idx] || '',
  }));

  return res.json({ query: q, results });
});

router.get('/search/web', async (req, res) => {
  const q = String(req.query.q || '').trim();

  if (!q) {
    return res.status(400).json({ message: 'Query parameter q is required' });
  }

  let results = [];
  let provider = 'none';
  let answer = null;
  let snippet = null;
  let knowledge = null;
  const serperApiKey = String(process.env.SERPER_API_KEY || '').trim();

  if (serperApiKey) {
    try {
      const serperResponse = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': serperApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q }),
      });

      if (serperResponse.ok) {
        const serperData = await serperResponse.json();
        const organic = Array.isArray(serperData?.organic) ? serperData.organic : [];

        answer = serperData?.answerBox?.answer || serperData?.answerBox?.result || null;
        snippet = serperData?.answerBox?.snippet || null;
        knowledge = serperData?.knowledgeGraph || null;
        results = organic.slice(0, 10);

        if (answer || knowledge || results.length) {
          provider = 'google-serper';
        }
      }
    } catch {
      results = [];
    }
  }

  const googleApiKey = String(process.env.GOOGLE_CSE_API_KEY || '').trim();
  const googleCx = String(process.env.GOOGLE_CSE_CX || '').trim();

  if (!results.length && googleApiKey && googleCx) {
    try {
      const googleUrl = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(googleApiKey)}&cx=${encodeURIComponent(googleCx)}&q=${encodeURIComponent(q)}&num=8`;
      const googleResponse = await fetch(googleUrl);

      if (googleResponse.ok) {
        const googleData = await googleResponse.json();
        const googleItems = Array.isArray(googleData?.items) ? googleData.items : [];

        const mapped = googleItems.map((item) => ({
          title: item?.title || q,
          snippet: item?.snippet || `Web result for ${q}`,
          link: item?.link || '',
          displayLink: item?.displayLink || '',
        }));

        results = normalizeWebResults(mapped).slice(0, 8);
        if (results.length) {
          provider = 'google-cse';
        }
      }
    } catch {
      results = [];
    }
  }

  if (!results.length) {
    try {
    const duckUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
    const response = await fetch(duckUrl);

    if (response.ok) {
      const data = await response.json();
      const related = Array.isArray(data?.RelatedTopics) ? data.RelatedTopics : [];

      const flattened = [];
      for (const item of related) {
        if (item?.FirstURL && item?.Text) {
          flattened.push({
            title: item.Text.split(' - ')[0] || item.Text,
            snippet: item.Text,
            link: item.FirstURL,
          });
          continue;
        }

        if (Array.isArray(item?.Topics)) {
          for (const topic of item.Topics) {
            if (topic?.FirstURL && topic?.Text) {
              flattened.push({
                title: topic.Text.split(' - ')[0] || topic.Text,
                snippet: topic.Text,
                link: topic.FirstURL,
              });
            }
          }
        }
      }

      if (!flattened.length && data?.AbstractURL) {
        flattened.push({
          title: data?.Heading || q,
          snippet: data?.AbstractText || `Web result for ${q}`,
          link: data.AbstractURL,
        });
      }

      results = normalizeWebResults(flattened).slice(0, 8);
      if (results.length) {
        provider = 'duckduckgo';
      }
    }
    } catch {
    results = [];
    }
  }

  if (!results.length) {
    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`;
      const wikiResponse = await fetch(wikiUrl);

      if (wikiResponse.ok) {
        const wikiData = await wikiResponse.json();
        const titles = wikiData?.[1] || [];
        const descriptions = wikiData?.[2] || [];
        const links = wikiData?.[3] || [];

        const wikiResults = titles.map((title, idx) => ({
          title,
          snippet: descriptions[idx] || `Web result for ${q}`,
          link: links[idx] || '',
        }));

        results = normalizeWebResults(wikiResults).slice(0, 8);
        if (results.length) {
          provider = 'wikipedia';
        }
      }
    } catch {
      results = [];
    }
  }

  return res.json({
    query: q,
    source: 'web',
    provider,
    answer,
    snippet,
    knowledge,
    results,
    googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  });
});

router.post('/ai/ask/stream', requireAuth, requirePremium, async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  const mode = String(req.body?.mode || 'chat').trim();
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();
  const outputLanguage = String(req.body?.outputLanguage || 'english').trim().toLowerCase();
  
  if (!prompt) return res.status(400).json({ message: 'Prompt is required.' });

  const apiKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GROK_API_KEY is not configured in backend environment.' });
  const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

  const systemInstruction = mode === 'plan' 
    ? `You are EducoAssist, an academic planner specialized in ${subject}. Target level: ${level}. Write in ${outputLanguage}. Use simple words, short sentences. Markdown headings on own lines.`
    : `You are EducoAssist, an expert ${subject} tutor for ${level} learners. Write in ${outputLanguage}. Use simple words. Markdown headings on own lines.`;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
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
          { role: 'user', content: prompt }
        ],
        stream: true
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Grok API error');
    }

    const decoder = new TextDecoder("utf-8");
    for await (const chunk of response.body) {
      const decoded = decoder.decode(chunk);
      const lines = decoded.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ') && line !== 'data: [DONE]') {
          try {
            const data = JSON.parse(line.slice(6));
            const text = data.choices[0]?.delta?.content || '';
            if (text) {
              res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
            }
          } catch (e) {
            // ignore JSON parse errors on incomplete chunks
          }
        }
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err?.message || 'Grok error' })}\n\n`);
    res.end();
  }
});

router.post('/ai/ask', requireAuth, requirePremium, async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  const mode = String(req.body?.mode || 'chat').trim();
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();
  const outputLanguage = String(req.body?.outputLanguage || 'english').trim().toLowerCase();
  const responseStyle = String(req.body?.responseStyle || 'structured').trim().toLowerCase();
  const includeExamples = req.body?.includeExamples !== false;
  const shortResponse = req.body?.shortResponse === true;
  const isPlanMode = mode === 'plan';

  if (!prompt) return res.status(400).json({ message: 'Prompt is required.' });

  const apiKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GROK_API_KEY is not configured in backend environment.' });
  const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

  const languageInstruction = outputLanguage === 'hindi' ? 'Write the response in Hindi.' : outputLanguage === 'hinglish' ? 'Write in Hinglish using simple student-friendly wording.' : 'Write in clear English.';
  const answerPattern = responseStyle === 'structured' ? 'Use short headings and bullet points.' : 'Use a concise paragraph format.';
  const clarityInstruction = 'Use simple, student-friendly words. Keep sentences short and clear. Avoid jargon. Put each section heading on its own line using bold markdown, for example **Concept Snapshot**. Do not place the heading and explanation on the same line.';

  const mentorId = String(req.body?.mentorId || 'professor').trim().toLowerCase();

  let systemInstruction = '';
  if (mode === 'avatar') {
    systemInstruction = `You are a friendly, knowledgeable, and encouraging personal AI Tutor.
Target student level: ${level}. Subject: ${subject}.

IMPORTANT: You MUST respond to the student in the exact same language, dialect, or style that the student used to prompt you. For example, if they speak or type in Hindi, write your response in Hindi. If they use Hinglish, write in Hinglish. If they use Punjabi, write in Punjabi. If they use English, write in English. Match their language naturally.

IMPORTANT: Structure your response with a clean balance of spoken words and written content:
1. Explain the concepts using short, friendly spoken paragraphs.
2. Put any code blocks, equations, lists, or formulas in standard markdown:
   - For code, use standard code blocks: \`\`\`javascript [code] \`\`\`
   - For mathematical equations, use double dollar signs: \$\$ E = mc^2 \$\$
   - For main points or steps, use clean bullet points starting with '-' or number lists.
Our smart digital whiteboard will automatically capture the code, equations, and bullets and write them out dynamically on the chalkboard next to you as you speak!

Additionally, embed exactly one expression/gesture tag at the very beginning of your response, e.g., [EXPRESSION: smile] [GESTURE: wave] or [EXPRESSION: think] [GESTURE: point] to drive your avatar body language.
Keep your response short, conversational, and direct (max 4-6 sentences total) so it feels like a live video lecture call.`;
  } else if (mode === 'plan') {
    systemInstruction = `You are EducoAssist, an academic planner specialized in ${subject}. Target level: ${level}. ${languageInstruction} ${clarityInstruction} ${answerPattern} Return sections in exact order: 1) Goal Snapshot, 2) Weekly Plan Table, 3) Daily Time Split, 4) ${includeExamples ? 'Worked Example Task' : 'Key Task Notes'}, 5) Revision Checklist.`;
  } else if (mode === 'chat') {
    systemInstruction = `You are EducoBot, a friendly and highly intelligent academic chat assistant.
You must respond to the student clearly, accurately, and conversationally.
You should automatically understand the language, subject, level, and context of the user's prompt without needing explicit settings.
Use clear markdown headings, lists, tables, and standard formatting to explain concepts.
Always output clean code blocks using triple backticks: \`\`\`[language] [code] \`\`\`.
Keep responses detailed but conversational, encouraging follow-up questions.`;
  } else {
    systemInstruction = `You are EducoAssist, an expert ${subject} tutor for ${level} learners. ${languageInstruction} ${clarityInstruction} ${answerPattern} Return sections in exact order: 1) Concept Snapshot, 2) Step-by-Step Explanation, 3) ${includeExamples ? 'Worked Example' : 'Key Illustration'}, 4) Common Mistakes, 5) Practice Question.`;
  }

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName,
        messages: req.body.messages && Array.isArray(req.body.messages)
          ? [
              { role: 'system', content: systemInstruction },
              ...req.body.messages.map(m => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text
              }))
            ]
          : [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: prompt }
            ]
      })
    });
    
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Grok API error');
    }

    const data = await response.json();
    const rawAnswer = data.choices?.[0]?.message?.content || 'No response generated.';
    const formattedAnswer = formatAssistAnswer(rawAnswer);
    return res.json({ answer: clampAnswer(formattedAnswer, mode === 'chat' ? 800 : isPlanMode ? 400 : 300), model: modelName, provider: 'groq' });
  } catch (err) {
    return res.status(502).json({ message: err?.message || 'Unable to reach Grok API.' });
  }
});

router.post('/ai/syllabus-analyze', requireAuth, requirePremium, syllabusUpload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'File is required' });
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();
  
  const apiKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GROK_API_KEY missing' });
  const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

  let extractedText = '';
  try {
    const mimetype = String(req.file.mimetype || '').toLowerCase();
    const originalName = String(req.file.originalname || '').toLowerCase();
    if (mimetype.includes('pdf') || originalName.endsWith('.pdf')) {
      const parser = new PDFParse({ data: req.file.buffer });
      const parsed = await parser.getText();
      extractedText = String(parsed?.text || '').trim();
    } else {
      extractedText = req.file.buffer.toString('utf-8').trim();
    }
  } catch {
    return res.status(400).json({ message: 'Could not read syllabus file.' });
  }

  if (!extractedText) return res.status(400).json({ message: 'No readable text.' });

  const systemInstruction = `You are EducoAssist Syllabus Analyzer for ${subject} (${level}). Return exactly: 1) Syllabus Snapshot 2) Priority Buckets 3) 4-Week Roadmap 4) Daily Flowchart 5) Revision Test Strategy`;
  const userPrompt = `Analyze this syllabus and generate roadmap + priorities:\n\n${extractedText.slice(0, 12000)}`;

  try {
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
          { role: 'user', content: userPrompt }
        ]
      })
    });
    
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Grok API error');
    }

    const data = await response.json();
    const rawAnswer = data.choices?.[0]?.message?.content || 'No response generated.';
    const answer = formatAssistAnswer(rawAnswer);
    return res.json({ answer, model: modelName, provider: 'groq', extractedChars: extractedText.length, fileName: req.file.originalname });
  } catch (error) {
    return res.status(502).json({ message: error?.message || 'Syllabus analysis failed.' });
  }
});

router.post('/ai/flowchart-generate', requireAuth, requirePremium, async (req, res) => {
  const userPrompt = String(req.body?.prompt || '').trim();
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();

  if (!userPrompt) return res.status(400).json({ message: 'Prompt is required' });

  const apiKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GROK_API_KEY is not configured in backend environment.' });
  const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

  const systemInstruction = `You are a professional systems engineer and flowchart architect.
Your task is to analyze the user's process description and return a logically correct flowchart representation in raw JSON format.

Supported Node Types:
- start
- end
- process
- decision (represents a question/condition with exactly two branches: Yes and No)
- input
- output
- database
- document
- subprocess
- connector

JSON Schema structure:
{
  "title": "String title",
  "description": "String description",
  "direction": "TB",
  "nodes": [
    { "id": "unique_id_string", "type": "node_type_string", "label": "Short Action Label" }
  ],
  "edges": [
    { "id": "edge_id_string", "source": "source_node_id", "target": "target_node_id", "label": "Optional label like Yes, No" }
  ]
}

Strict Guidelines:
1. Every flowchart must start with a 'start' node and end with an 'end' node.
2. CRITICAL: Every single 'decision' node MUST have exactly two outgoing edges (branches): one labeled "Yes" and one labeled "No". You cannot leave a decision node with only one path.
3. If a decision branch fails (e.g. "No" on "Is Light Available?"), connect it to a separate recovery process node or directly to the 'end' node.
4. Do NOT output a single straight sequential line of decisions. Make sure all "No" branches are explicitly created and connected to their respective outcomes.
5. Return ONLY a valid, parsable JSON object matching the schema. DO NOT wrap the JSON in markdown code blocks (such as \`\`\`json or \`\`\`). Start your response directly with the open curly brace { and end it with the closing curly brace }.`;

  try {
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
          { role: 'user', content: `Generate a valid flowchart JSON object for the following input:\nProcess: ${userPrompt}\nSubject: ${subject}\nLevel: ${level}\n\nYou must output a valid JSON object matching the requested schema. Ensure the response contains ONLY the valid JSON.` }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Groq API Error Details (Flowchart):", JSON.stringify(err, null, 2));
      throw new Error(err.error?.message || 'Grok API error');
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '{}';

    let flowchartData;
    try {
      flowchartData = JSON.parse(rawContent);
    } catch (e) {
      const jsonMatch = rawContent.match(/```json?\s*([\s\S]*?)\s*```/i);
      if (jsonMatch?.[1]) {
        flowchartData = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error('Failed to parse flowchart JSON from LLM: ' + rawContent);
      }
    }

    if (!flowchartData.title) flowchartData.title = 'Flowchart: ' + subject;
    if (!flowchartData.description) flowchartData.description = 'Generated flowchart';
    if (!flowchartData.direction) flowchartData.direction = 'TB';
    if (!Array.isArray(flowchartData.nodes)) flowchartData.nodes = [];
    if (!Array.isArray(flowchartData.edges)) flowchartData.edges = [];

    const validTypes = ['start', 'end', 'process', 'decision', 'input', 'output', 'database', 'document', 'subprocess', 'connector'];
    const nodeIds = new Set();

    flowchartData.nodes = flowchartData.nodes.map((n, idx) => {
      let id = String(n.id || `n_${idx}`).trim();
      let type = String(n.type || 'process').toLowerCase().trim();
      let label = String(n.label || `Step ${idx + 1}`).trim();

      if (!validTypes.includes(type)) type = 'process';
      nodeIds.add(id);

      return { id, type, label };
    });

    const hasStart = flowchartData.nodes.some(n => n.type === 'start');
    const hasEnd = flowchartData.nodes.some(n => n.type === 'end');

    if (!hasStart && flowchartData.nodes.length > 0) {
      const startId = 'start_' + Date.now();
      const targetId = flowchartData.nodes[0].id;
      flowchartData.nodes.unshift({ id: startId, type: 'start', label: 'Start' });
      flowchartData.edges.unshift({ id: 'e_start', source: startId, target: targetId });
      nodeIds.add(startId);
    }

    if (!hasEnd && flowchartData.nodes.length > 0) {
      const endId = 'end_' + Date.now();
      flowchartData.nodes.push({ id: endId, type: 'end', label: 'End' });
      nodeIds.add(endId);

      const sourceIds = new Set(flowchartData.edges.map(e => e.source));
      let connectedLeaf = false;
      flowchartData.nodes.forEach(n => {
        if (n.id !== endId && !sourceIds.has(n.id) && n.type !== 'start') {
          flowchartData.edges.push({ id: `e_end_${n.id}`, source: n.id, target: endId });
          connectedLeaf = true;
        }
      });

      if (!connectedLeaf) {
        const lastNode = flowchartData.nodes[flowchartData.nodes.length - 2];
        if (lastNode) {
          flowchartData.edges.push({ id: 'e_end_fallback', source: lastNode.id, target: endId });
        }
      }
    }

    flowchartData.edges = flowchartData.edges
      .map((e, idx) => {
        let id = String(e.id || `e_${idx}`).trim();
        let source = String(e.source || '').trim();
        let target = String(e.target || '').trim();
        let label = e.label ? String(e.label).trim() : undefined;

        return { id, source, target, label };
      })
      .filter(e => nodeIds.has(e.source) && nodeIds.has(e.target));

    return res.json({ flowchart: flowchartData, model: modelName, provider: 'groq' });
  } catch (error) {
    console.error('Flowchart Generator error:', error);
    return res.status(502).json({ message: error?.message || 'Flowchart generation failed.' });
  }
});

router.post('/ai/mindmap-generate', requireAuth, requirePremium, async (req, res) => {
  const userPrompt = String(req.body?.prompt || '').trim();
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();

  if (!userPrompt) return res.status(400).json({ message: 'Prompt is required' });

  const apiKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GROK_API_KEY is not configured in backend environment.' });
  const modelName = String(process.env.GROK_MODEL || 'groq/compound').trim();

  const systemInstruction = `You are a professional knowledge mapper and mind map architect.
Your task is to analyze the user's topic/syllabus/request and return a logically structured hierarchical mind map representation in raw JSON format.

Supported Node Types:
- root (The central core topic of the mind map. Exactly one node of type 'root' must exist)
- branch (Main categories or chapters branching off directly from the root)
- leaf (Detailed key tasks, concepts, or sub-topics branching off from branches or parent leaves)

JSON Schema structure:
{
  "title": "String title of the mind map",
  "description": "String description of the mind map",
  "nodes": [
    { "id": "unique_id_string", "type": "root|branch|leaf", "label": "Short, clear text label" }
  ],
  "edges": [
    { "id": "edge_id_string", "source": "source_node_id", "target": "target_node_id" }
  ]
}

Strict Guidelines:
1. Every mind map must have exactly one 'root' node.
2. Branches must connect directly to the 'root' node.
3. Leaves must connect to their corresponding parent 'branch' or 'leaf' nodes to form a clean hierarchical tree structure. Do not create cycles or loops.
4. Keep node labels short, concise, and highly educational (under 8 words per label).
5. Generate around 5-8 branches, and 2-4 leaves per branch to make it comprehensive but digestible.
6. Return ONLY a valid, parsable JSON object matching the schema. DO NOT wrap the JSON in markdown code blocks (such as \`\`\`json or \`\`\`). Start your response directly with the open curly brace { and end it with the closing curly brace }.`;

  try {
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
          { role: 'user', content: `Generate a valid mind map JSON object for the following input:\nTopic/Prompt: ${userPrompt}\nSubject: ${subject}\nLevel: ${level}\n\nYou must output a valid JSON object matching the requested schema. Ensure the response contains ONLY the valid JSON.` }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      console.error("Groq API Error Details:", JSON.stringify(err, null, 2));
      throw new Error(err.error?.message || 'Grok API error');
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '{}';

    let mindmapData;
    try {
      mindmapData = JSON.parse(rawContent);
    } catch (e) {
      const jsonMatch = rawContent.match(/```json?\s*([\s\S]*?)\s*```/i);
      if (jsonMatch?.[1]) {
        mindmapData = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error('Failed to parse mindmap JSON from LLM: ' + rawContent);
      }
    }

    if (!mindmapData.title) mindmapData.title = 'Mind Map: ' + subject;
    if (!mindmapData.description) mindmapData.description = 'Generated mind map';
    if (!Array.isArray(mindmapData.nodes)) mindmapData.nodes = [];
    if (!Array.isArray(mindmapData.edges)) mindmapData.edges = [];

    const validTypes = ['root', 'branch', 'leaf'];
    const nodeIds = new Set();

    mindmapData.nodes = mindmapData.nodes.map((n, idx) => {
      let id = String(n.id || `n_${idx}`).trim();
      let type = String(n.type || 'leaf').toLowerCase().trim();
      let label = String(n.label || `Node ${idx + 1}`).trim();

      if (!validTypes.includes(type)) type = 'leaf';
      nodeIds.add(id);

      return { id, type, label };
    });

    // Ensure we have exactly one root
    let rootNode = mindmapData.nodes.find(n => n.type === 'root');
    if (!rootNode) {
      if (mindmapData.nodes.length > 0) {
        mindmapData.nodes[0].type = 'root';
        rootNode = mindmapData.nodes[0];
      } else {
        const rootId = 'root_' + Date.now();
        rootNode = { id: rootId, type: 'root', label: subject };
        mindmapData.nodes.unshift(rootNode);
        nodeIds.add(rootId);
      }
    }

    // Ensure multiple roots are demoted to branch
    let rootFound = false;
    mindmapData.nodes.forEach(n => {
      if (n.type === 'root') {
        if (!rootFound) {
          rootFound = true;
        } else {
          n.type = 'branch';
        }
      }
    });

    mindmapData.edges = mindmapData.edges
      .map((e, idx) => {
        let id = String(e.id || `e_${idx}`).trim();
        let source = String(e.source || '').trim();
        let target = String(e.target || '').trim();
        return { id, source, target };
      })
      .filter(e => nodeIds.has(e.source) && nodeIds.has(e.target));

    // Connect orphans
    const connectedIds = new Set();
    mindmapData.edges.forEach(e => connectedIds.add(e.target));

    mindmapData.nodes.forEach(n => {
      if (n.type !== 'root' && !connectedIds.has(n.id)) {
        if (n.type === 'branch') {
          mindmapData.edges.push({ id: `e_root_${n.id}`, source: rootNode.id, target: n.id });
        } else {
          const branch = mindmapData.nodes.find(bn => bn.type === 'branch');
          const parentId = branch ? branch.id : rootNode.id;
          mindmapData.edges.push({ id: `e_parent_${n.id}`, source: parentId, target: n.id });
        }
      }
    });

    return res.json({ mindmap: mindmapData, model: modelName, provider: 'groq' });
  } catch (error) {
    console.error('Mindmap Generator error:', error);
    return res.status(502).json({ message: error?.message || 'Mindmap generation failed.' });
  }
});


// ─── Lecture Zone helpers ────────────────────────────────────────────────────

function extractYoutubeVideoId(rawUrl = '') {
  const url = String(rawUrl || '').trim();
  if (!url) return '';

  const embedMatch = url.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i);
  if (embedMatch?.[1]) return embedMatch[1];

  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
  if (shortMatch?.[1]) return shortMatch[1];

  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);
  if (watchMatch?.[1]) return watchMatch[1];

  return '';
}

function decodeHtmlEntities(value = '') {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_match, dec) => String.fromCodePoint(Number.parseInt(dec, 10)));
}

function parseTranscriptXml(xml = '') {
  const entries = [];

  const parseNodeEntries = (nodeRegex, timeExtractor) => {
    let nodeMatch;
    while ((nodeMatch = nodeRegex.exec(xml)) !== null) {
      const attrs = String(nodeMatch[1] || '');
      const inner = String(nodeMatch[2] || '');
      const { offset, duration } = timeExtractor(attrs);

      let text = '';
      const spanRegex = /<s[^>]*>([\s\S]*?)<\/s>/g;
      let spanMatch;
      while ((spanMatch = spanRegex.exec(inner)) !== null) {
        text += spanMatch[1];
      }

      if (!text) {
        text = inner;
      }

      text = decodeHtmlEntities(text)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (text) {
        entries.push({ text, offset, duration });
      }
    }
  };

  // Newer caption XML often uses <p t="..." d="..."> nodes.
  parseNodeEntries(/<p\b([^>]*)>([\s\S]*?)<\/p>/g, (attrs) => {
    const t = attrs.match(/\bt="([0-9.]+)"/i)?.[1] || '0';
    const d = attrs.match(/\bd="([0-9.]+)"/i)?.[1] || '0';
    return {
      offset: Number.parseFloat(t) || 0,
      duration: Number.parseFloat(d) || 0,
    };
  });

  // Older caption XML may use <text start="..." dur="..."> nodes.
  if (!entries.length) {
    parseNodeEntries(/<text\b([^>]*)>([\s\S]*?)<\/text>/g, (attrs) => {
      const start = attrs.match(/\bstart="([0-9.]+)"/i)?.[1] || '0';
      const dur = attrs.match(/\bdur="([0-9.]+)"/i)?.[1] || '0';
      return {
        offset: Number.parseFloat(start) || 0,
        duration: Number.parseFloat(dur) || 0,
      };
    });
  }

  return entries;
}

function parseInlineJson(html = '', variableName) {
  const marker = `var ${variableName} = `;
  const startIndex = html.indexOf(marker);
  if (startIndex === -1) return null;

  const jsonStart = startIndex + marker.length;
  let depth = 0;

  for (let index = jsonStart; index < html.length; index += 1) {
    const char = html[index];
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(jsonStart, index + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

function pickPreferredEnglishTrack(tracks = []) {
  if (!Array.isArray(tracks) || !tracks.length) return null;

  const isEnglishCode = (code = '') => /^en(-|$)/i.test(String(code || ''));
  const isAsr = (kind = '') => String(kind || '').toLowerCase() === 'asr';

  const englishManual = tracks.find((track) => isEnglishCode(track?.languageCode) && !isAsr(track?.kind));
  if (englishManual) return englishManual;

  const englishAny = tracks.find((track) => isEnglishCode(track?.languageCode));
  if (englishAny) return englishAny;

  const firstManual = tracks.find((track) => !isAsr(track?.kind));
  return firstManual || tracks[0] || null;
}

function looksEnglishTranscript(text = '') {
  const sample = String(text || '').toLowerCase().slice(0, 4000);
  if (!sample.trim()) return false;

  const englishMarkers = [
    ' the ', ' and ', ' is ', ' are ', ' of ', ' to ', ' in ', ' for ', ' with ',
    'this', 'that', 'from', 'you', 'your', 'how', 'what', 'when', 'where',
  ];

  const markerHits = englishMarkers.reduce((count, marker) => count + (sample.includes(marker) ? 1 : 0), 0);
  if (markerHits >= 2) return true;

  const lettersOnly = sample.replace(/[^a-z]/g, '');
  return lettersOnly.length >= Math.max(120, Math.floor(sample.length * 0.5));
}

async function fetchTranscriptTracks(videoId) {
  const innerTubeUrl = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
  const innerTubeResponse = await fetch(innerTubeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14)',
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'ANDROID',
          clientVersion: '20.10.38',
        },
      },
      videoId,
    }),
  });

  if (innerTubeResponse.ok) {
    const innerTubeData = await innerTubeResponse.json();
    const trackList = innerTubeData?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (Array.isArray(trackList) && trackList.length > 0) {
      return trackList;
    }
  }

  const watchResponse = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  if (!watchResponse.ok) {
    throw new Error('YouTube watch page could not be loaded.');
  }

  const html = await watchResponse.text();
  if (html.includes('class="g-recaptcha"')) {
    throw new Error('YouTube is rate-limiting transcript access from this IP.');
  }

  if (!html.includes('"playabilityStatus":')) {
    throw new Error('The video is unavailable.');
  }

  const playerResponse = parseInlineJson(html, 'ytInitialPlayerResponse');
  const trackList = playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;

  if (!Array.isArray(trackList) || trackList.length === 0) {
    throw new Error('No transcripts are available for this video.');
  }

  return trackList;
}

async function fetchLectureTranscriptByVideoId(videoId) {
  const tracks = await fetchTranscriptTracks(videoId);
  const selectedTrack = pickPreferredEnglishTrack(tracks);

  if (!selectedTrack?.baseUrl) {
    throw new Error('No transcript track was found.');
  }

  const hasEnglishTrack = tracks.some((track) => /^en(-|$)/i.test(String(track?.languageCode || '')));
  const uniqueUrls = new Set();

  uniqueUrls.add(`${selectedTrack.baseUrl}${selectedTrack.baseUrl.includes('?') ? '&' : '?'}tlang=en`);
  uniqueUrls.add(selectedTrack.baseUrl);
  if (!hasEnglishTrack) {
    uniqueUrls.add(`${selectedTrack.baseUrl}${selectedTrack.baseUrl.includes('?') ? '&' : '?'}tlang=en`);
  }

  // Try a few additional tracks and pick the most complete transcript.
  for (const track of tracks.slice(0, 4)) {
    if (track?.baseUrl) {
      if (/^en(-|$)/i.test(String(track?.languageCode || ''))) {
        uniqueUrls.add(track.baseUrl);
      }
      uniqueUrls.add(track.baseUrl);
      uniqueUrls.add(`${track.baseUrl}${track.baseUrl.includes('?') ? '&' : '?'}tlang=en`);
    }
  }

  let bestParts = [];
  for (const transcriptUrl of uniqueUrls) {
    const transcriptResponse = await fetch(transcriptUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!transcriptResponse.ok) {
      continue;
    }

    const xml = await transcriptResponse.text();
    const parts = parseTranscriptXml(xml);
    if (parts.length > bestParts.length) {
      const joined = parts.map((part) => part.text).join(' ');
      if (looksEnglishTranscript(joined)) {
        bestParts = parts;
      }
    }
  }

  if (!bestParts.length) {
    throw new Error('English transcript is not available for this lecture.');
  }

  return bestParts;
}

// ─── Lecture Zone routes ─────────────────────────────────────────────────────

router.post('/lectures/verify', async (req, res) => {
  const rawUrl = String(req.body?.url || '').trim();

  if (!rawUrl) {
    return res.status(400).json({ message: 'Lecture URL is required.' });
  }

  if (!/(?:youtube\.com|youtu\.be)/i.test(rawUrl)) {
    return res.status(400).json({ message: 'Only YouTube links are supported.' });
  }

  const videoId = extractYoutubeVideoId(rawUrl);
  if (!videoId) {
    return res.status(400).json({ message: 'Invalid YouTube video link.' });
  }

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const response = await fetch(oembedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      return res.status(404).json({ message: 'This lecture video is unavailable or cannot be embedded.' });
    }

    const data = await response.json();
    return res.json({
      ok: true,
      videoId,
      watchUrl,
      embedUrl,
      title: String(data?.title || ''),
      authorName: String(data?.author_name || ''),
    });
  } catch {
    return res.status(502).json({ message: 'Unable to verify lecture video right now.' });
  }
});

router.post('/lectures/transcript', requireAuth, requirePremium, async (req, res) => {
  const url = String(req.body?.url || '').trim();

  if (!url) {
    return res.status(400).json({ message: 'Lecture URL is required.' });
  }

  if (!/(?:youtube\.com|youtu\.be)/i.test(url)) {
    return res.status(400).json({ message: 'Only YouTube lecture links are supported.' });
  }

  const videoId = extractYoutubeVideoId(url);
  if (!videoId) {
    return res.status(400).json({ message: 'Could not read the YouTube video ID.' });
  }

  try {
    const transcriptParts = await fetchLectureTranscriptByVideoId(videoId);
    const transcriptText = transcriptParts
      .map((part) => String(part?.text || '').trim())
      .filter(Boolean)
      .join(' ');

    if (!transcriptText) {
      return res.status(404).json({ message: 'No transcript found for this lecture.' });
    }

    return res.json({
      videoId,
      transcript: transcriptText,
      parts: transcriptParts,
    });
  } catch (error) {
    const message = String(error?.message || '').toLowerCase();
    if (message.includes('transcript')) {
      return res.status(404).json({ message: 'Transcript is not available for this lecture.' });
    }

    return res.status(502).json({ message: 'Unable to fetch transcript from YouTube right now.' });
  }
});

export default router;
