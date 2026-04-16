import fs from 'fs';

let content = fs.readFileSync('frontend/src/pages/EducoAssist.jsx', 'utf-8');

// 1. Add chatHistory state
if (!content.includes('const [chatHistory, setChatHistory] = useState([]);')) {
  // Find where const [prompt, setPrompt] is
  const promptIndex = content.indexOf('const [prompt, setPrompt] = useState(');
  content = content.slice(0, promptIndex) + "const [chatHistory, setChatHistory] = useState([]);\n  " + content.slice(promptIndex);
}

// 2. Add chatInput state
if (!content.includes('const [chatInput, setChatInput] = useState(')) {
  const promptIndex = content.indexOf('const [prompt, setPrompt] = useState(');
  content = content.slice(0, promptIndex) + "const [chatInput, setChatInput] = useState('');\n  " + content.slice(promptIndex);
}

// 3. Rewrite runAssist
const runAssistOldStart = content.indexOf('const runAssist = async () => {');
const runAssistOldEnd = content.indexOf('};', runAssistOldStart) + 2;

const newRunAssist = `const runAssist = async () => {
    if (mode === 'chat') {
      const question = chatInput.trim();
      if (!question) return;
      setChatInput('');
      setLoading(true);
      setError('');
      
      const newMessages = [...chatHistory, { role: 'user', content: question }];
      setChatHistory(newMessages);
      
      const assistantMessageIndex = newMessages.length;
      setChatHistory(prev => [...prev, { role: 'assistant', content: '' }]);
      
      try {
        await streamEducoAssist(newMessages, {
          mode, subject, level, outputLanguage: language, responseStyle: 'structured', includeExamples: true
        }, (chunk) => {
          setChatHistory(prev => {
            const updated = [...prev];
            updated[assistantMessageIndex] = { role: 'assistant', content: chunk };
            return updated;
          });
        });
      } catch (err) {
        setError(err?.message || 'Unable to get response from Gemini.');
      } finally {
        setLoading(false);
      }
      return;
    }

    const question = prompt.trim();
    if (!question) {
      setError('Please type your question first.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const requestedDays = mode === 'plan' ? getRequestedDays(question, 5) : 5;
      const finalPrompt = mode === 'plan'
        ? \`\${question}\\n\\nOutput rules: return plain text only, no markdown symbols (#, ##, ###, *, **, -). You must include exactly Day 1 to Day \${requestedDays} with short concise lines and no missing day. Keep total output up to 25 lines.\`
        : question;

      const result = await streamEducoAssist(finalPrompt, {
        mode,
        subject,
        level,
        outputLanguage: language,
        responseStyle: 'structured',
        includeExamples: true,
      }, (chunk) => {
        setAnswer(chunk);
      });
      const rawAnswer = result.answer || 'No answer generated.';
      if (mode === 'plan') {
        const planResponse = enforcePlanDayCoverage(result.answer || '', requestedDays, 25);
        setAnswer(normalizeAnswerLength(planResponse, MAX_RENDER_CHARS_PLAN));
      } else {
        setAnswer(normalizeAnswerLength(result.answer || '', MAX_RENDER_CHARS_CHAT));
      }
    } catch (err) {
      setError(err?.message || 'Unable to get response from Gemini.');
    } finally {
      setLoading(false);
    }
  };`;

content = content.slice(0, runAssistOldStart) + newRunAssist + content.slice(runAssistOldEnd);

fs.writeFileSync('frontend/src/pages/EducoAssist.jsx', content);
