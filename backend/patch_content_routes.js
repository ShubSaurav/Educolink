import fs from 'fs';

let content = fs.readFileSync('src/routes/content.routes.js', 'utf-8');

// 1. Add import GoogleGenAI
if (!content.includes("@google/genai")) {
  content = content.replace("import express from 'express';", "import express from 'express';\nimport { GoogleGenAI } from '@google/genai';");
}

// 2. Rewrite /ai/ask for single response
const newAskBlock = `router.post('/ai/ask', requireAuth, requirePremium, async (req, res) => {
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

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GEMINI_API_KEY is not configured in backend environment.' });

  const languageInstruction = outputLanguage === 'hindi' ? 'Write the response in Hindi.' : outputLanguage === 'hinglish' ? 'Write in Hinglish using simple student-friendly wording.' : 'Write in clear English.';
  const answerPattern = responseStyle === 'structured' ? 'Use short headings and bullet points.' : 'Use a concise paragraph format.';
  const clarityInstruction = 'Use simple, student-friendly words. Keep sentences short and clear. Avoid jargon. Put each section heading on its own line using bold markdown, for example **Concept Snapshot**. Do not place the heading and explanation on the same line.';

  const systemInstruction = mode === 'plan' 
    ? \`You are EducoAssist, an academic planner specialized in \${subject}. Target level: \${level}. \${languageInstruction} \${clarityInstruction} \${answerPattern} Return sections in exact order: 1) Goal Snapshot, 2) Weekly Plan Table, 3) Daily Time Split, 4) \${includeExamples ? 'Worked Example Task' : 'Key Task Notes'}, 5) Revision Checklist.\`
    : \`You are EducoAssist, an expert \${subject} tutor for \${level} learners. \${languageInstruction} \${clarityInstruction} \${answerPattern} Return sections in exact order: 1) Concept Snapshot, 2) Step-by-Step Explanation, 3) \${includeExamples ? 'Worked Example' : 'Key Illustration'}, 4) Common Mistakes, 5) Practice Question.\`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { systemInstruction }
    });
    
    const rawAnswer = response?.text || 'No response generated.';
    const formattedAnswer = formatAssistAnswer(rawAnswer);
    return res.json({ answer: clampAnswer(formattedAnswer, isPlanMode ? 400 : 300), model: 'gemini-2.5-flash', provider: 'google' });
  } catch (err) {
    return res.status(502).json({ message: err?.message || 'Unable to reach Gemini API.' });
  }
});`;

// Replace from router.post('/ai/ask' ... to router.post('/ai/syllabus-analyze'
const askStartIndex = content.indexOf("router.post('/ai/ask'");
const syllabusStartIndex = content.indexOf("router.post('/ai/syllabus-analyze'");
content = content.slice(0, askStartIndex) + newAskBlock + '\n\n' + content.slice(syllabusStartIndex);

// 3. Add /ai/ask/stream
const newStreamBlock = `router.post('/ai/ask/stream', requireAuth, requirePremium, async (req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  const mode = String(req.body?.mode || 'chat').trim();
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();
  const outputLanguage = String(req.body?.outputLanguage || 'english').trim().toLowerCase();
  
  if (!prompt) return res.status(400).json({ message: 'Prompt is required.' });

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GEMINI_API_KEY is not configured.' });

  const systemInstruction = mode === 'plan' 
    ? \`You are EducoAssist, an academic planner specialized in \${subject}. Target level: \${level}. Write in \${outputLanguage}. Use simple words, short sentences. Markdown headings on own lines.\`
    : \`You are EducoAssist, an expert \${subject} tutor for \${level} learners. Write in \${outputLanguage}. Use simple words. Markdown headings on own lines.\`;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { systemInstruction }
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        // SSE format
        const data = JSON.stringify({ chunk: chunk.text });
        res.write(\`data: \${data}\\n\\n\`);
      }
    }
    res.write('data: [DONE]\\n\\n');
    res.end();
  } catch (err) {
    res.write(\`data: \${JSON.stringify({ error: err?.message || 'Gemini error' })}\\n\\n\`);
    res.end();
  }
});
`;
content = content.replace("router.post('/ai/ask'", newStreamBlock + "\nrouter.post('/ai/ask'");

// 4. Rewrite /ai/syllabus-analyze
const newSyllabusBlock = `router.post('/ai/syllabus-analyze', requireAuth, requirePremium, syllabusUpload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'File is required' });
  const subject = String(req.body?.subject || 'General').trim();
  const level = String(req.body?.level || 'college').trim();
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(500).json({ message: 'GEMINI_API_KEY missing' });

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

  const systemInstruction = \`You are EducoAssist Syllabus Analyzer for \${subject} (\${level}). Return exactly: 1) Syllabus Snapshot 2) Priority Buckets 3) 4-Week Roadmap 4) Daily Flowchart 5) Revision Test Strategy\`;
  const userPrompt = \`Analyze this syllabus and generate roadmap + priorities:\\n\\n\${extractedText.slice(0, 12000)}\`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userPrompt,
      config: { systemInstruction }
    });
    const answer = formatAssistAnswer(response?.text || 'No response');
    return res.json({ answer, model: 'gemini-2.5-flash', provider: 'google', extractedChars: extractedText.length, fileName: req.file.originalname });
  } catch (error) {
    return res.status(502).json({ message: error?.message || 'Syllabus analysis failed.' });
  }
});`;

const funcStart = content.indexOf("router.post('/ai/syllabus-analyze'");
const lzStart = content.indexOf("// ─── Lecture Zone helpers");
content = content.slice(0, funcStart) + newSyllabusBlock + '\n\n' + content.slice(lzStart);

fs.writeFileSync('src/routes/content.routes.js', content);
