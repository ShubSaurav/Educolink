import fetch from 'node-fetch';

/**
 * Strips reasoning / think tags from model outputs
 */
export function cleanAIResponse(text = '') {
  if (typeof text !== 'string') return text;
  
  // Strip <think>...</think> tags
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // If response contains Groq Compound / DeepSeek reasoning headers like "**Reasoning** ... **Answer** ..."
  if (cleaned.includes('**Answer**')) {
    const parts = cleaned.split('**Answer**');
    cleaned = parts[parts.length - 1].trim();
  }

  return cleaned;
}

/**
 * Safely extracts JSON from an LLM response string
 */
export function extractJSON(rawText = '') {
  const cleaned = cleanAIResponse(rawText);

  // 1. Try direct parse
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // Continue to markdown extraction
  }

  // 2. Try extracting from markdown ```json ... ``` blocks
  const markdownMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (markdownMatch && markdownMatch[1]) {
    try {
      return JSON.parse(markdownMatch[1].trim());
    } catch (e) {
      // Continue
    }
  }

  // 3. Try finding outermost { ... }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    } catch (e) {
      // Continue
    }
  }

  // 4. Try finding outermost [ ... ]
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    try {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
    } catch (e) {
      // Continue
    }
  }

  throw new Error(`Failed to parse valid JSON from AI response. Output received: ${cleaned.slice(0, 150)}...`);
}

/**
 * Helper to fetch with an abort timeout
 */
async function fetchWithTimeout(url, options, timeoutMs = 25000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(id);
  }
}

/**
 * Resolves candidate list of AI providers configured in the environment
 */
export function getAvailableProviders() {
  const providers = [];

  // TokenRouter (Token router API gateway hosting GLM 5.3, Kimi K3, DeepSeek V4 Pro)
  const tokenrouterKey = String(process.env.TOKENROUTER_API_KEY || process.env.TOKEN_ROUTER_API_KEY || '').trim();
  if (tokenrouterKey) {
    const customModels = process.env.TOKENROUTER_MODELS
      ? process.env.TOKENROUTER_MODELS.split(',').map(m => m.trim()).filter(Boolean)
      : [];

    providers.push({
      id: 'tokenrouter',
      name: 'TokenRouter',
      type: 'openai-compatible',
      apiKey: tokenrouterKey,
      baseUrl: String(process.env.TOKENROUTER_BASE_URL || 'https://api.tokenrouter.com/v1').replace(/\/$/, ''),
      models: customModels.length > 0 ? customModels : [
        'z-ai/glm-5.3-free',
        'deepseek/deepseek-v4-pro',
        'moonshotai/kimi-k3',
        'z-ai/glm-5.3',
        'deepseek/deepseek-v4.1-flash',
        'moonshotai/kimi-k2.7-code'
      ]
    });
  }

  // DeepSeek
  const deepseekKey = String(process.env.DEEPSEEK_API_KEY || '').trim();
  if (deepseekKey) {
    providers.push({
      id: 'deepseek',
      name: 'DeepSeek',
      type: 'openai-compatible',
      apiKey: deepseekKey,
      baseUrl: String(process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/$/, ''),
      models: [
        String(process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim(),
        'deepseek-reasoner'
      ]
    });
  }

  // GLM (Zhipu AI)
  const glmKey = String(process.env.GLM_API_KEY || process.env.ZHIPU_API_KEY || '').trim();
  if (glmKey) {
    providers.push({
      id: 'glm',
      name: 'GLM (Zhipu AI)',
      type: 'openai-compatible',
      apiKey: glmKey,
      baseUrl: String(process.env.GLM_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/$/, ''),
      models: [
        String(process.env.GLM_MODEL || 'glm-4-flash').trim(),
        'glm-4',
        'glm-4-plus'
      ]
    });
  }

  // Kimi (Moonshot AI)
  const kimiKey = String(process.env.KIMI_API_KEY || process.env.MOONSHOT_API_KEY || '').trim();
  if (kimiKey) {
    providers.push({
      id: 'kimi',
      name: 'Kimi (Moonshot AI)',
      type: 'openai-compatible',
      apiKey: kimiKey,
      baseUrl: String(process.env.KIMI_BASE_URL || process.env.MOONSHOT_BASE_URL || 'https://api.moonshot.cn/v1').replace(/\/$/, ''),
      models: [
        String(process.env.KIMI_MODEL || 'moonshot-v1-8k').trim(),
        'moonshot-v1-32k'
      ]
    });
  }

  // OpenRouter (Aggregator)
  const openrouterKey = String(process.env.OPENROUTER_API_KEY || '').trim();
  if (openrouterKey) {
    providers.push({
      id: 'openrouter',
      name: 'OpenRouter',
      type: 'openai-compatible',
      apiKey: openrouterKey,
      baseUrl: String(process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
      models: [
        String(process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat').trim(),
        'zhipu/glm-4',
        'moonshotai/moonshot-v1-8k'
      ]
    });
  }

  // Groq
  const groqKey = String(process.env.GROK_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    const configuredGroqModel = String(process.env.GROK_MODEL || 'qwen/qwen3.6-27b').trim();
    // Exclude decommissioned models
    const activeGroqModel = (configuredGroqModel === 'llama-3.3-70b-versatile' || configuredGroqModel === 'llama-3.1-8b-instant')
      ? 'qwen/qwen3.6-27b'
      : configuredGroqModel;

    providers.push({
      id: 'groq',
      name: 'Groq',
      type: 'openai-compatible',
      apiKey: groqKey,
      baseUrl: String(process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
      models: Array.from(new Set([
        activeGroqModel,
        'qwen/qwen3.6-27b',
        'openai/gpt-oss-120b',
        'groq/compound'
      ]))
    });
  }

  // Gemini
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (geminiKey) {
    providers.push({
      id: 'gemini',
      name: 'Gemini',
      type: 'gemini',
      apiKey: geminiKey,
      models: [String(process.env.GEMINI_MODEL || 'gemini-1.5-flash').trim()]
    });
  }

  // Determine priority order from AI_FALLBACK_ORDER
  const fallbackOrder = String(process.env.AI_FALLBACK_ORDER || 'tokenrouter,deepseek,glm,kimi,groq,openrouter,gemini')
    .toLowerCase()
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  // Sort providers according to AI_FALLBACK_ORDER
  providers.sort((a, b) => {
    let indexA = fallbackOrder.indexOf(a.id);
    let indexB = fallbackOrder.indexOf(b.id);
    if (indexA === -1) indexA = 999;
    if (indexB === -1) indexB = 999;
    return indexA - indexB;
  });

  return providers;
}

/**
 * Creates a String object enriched with metadata properties
 * Ensures backward compatibility with both `await askAI(...)` as string and `{ content, model, provider }`
 */
function createRichResponse(rawText, { provider, model, data = null }) {
  const cleanText = cleanAIResponse(rawText);
  const result = new String(cleanText);
  result.content = cleanText;
  result.text = cleanText;
  result.model = model;
  result.provider = provider;
  result.data = data;
  return result;
}

/**
 * Main askAI function with multi-provider automatic failover
 */
export async function askAI({
  systemInstruction = '',
  userPrompt = '',
  messages = null,
  jsonMode = false,
  timeoutMs = 25000,
  temperature = 0.5
}) {
  const providers = getAvailableProviders();

  if (providers.length === 0) {
    throw new Error('No AI providers are configured. Please set API keys for DeepSeek, GLM, Kimi, Groq, or Gemini in backend/.env');
  }

  const errors = [];

  for (const provider of providers) {
    if (provider.type === 'openai-compatible') {
      for (const modelName of provider.models) {
        try {
          console.log(`[AI MultiMode] Attempting request via ${provider.name} with model: ${modelName}`);

          const promptMessages = messages && Array.isArray(messages) && messages.length > 0
            ? [
                ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
                ...messages.map(m => ({
                  role: m.sender === 'user' || m.role === 'user' ? 'user' : 'assistant',
                  content: m.text || m.content || ''
                }))
              ]
            : [
                ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
                { role: 'user', content: userPrompt }
              ];

          const payload = {
            model: modelName,
            messages: promptMessages,
            temperature
          };

          if (jsonMode) {
            payload.response_format = { type: 'json_object' };
          }

          const response = await fetchWithTimeout(`${provider.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${provider.apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          }, timeoutMs);

          if (!response.ok) {
            let errorDetail = `HTTP ${response.status}`;
            try {
              const errJson = await response.json();
              errorDetail = errJson.error?.message || errJson.message || errorDetail;
            } catch {
              // Ignore body parse error
            }
            console.warn(`[AI MultiMode] ${provider.name} (${modelName}) failed: ${errorDetail}. Auto-shifting to next option...`);
            errors.push(`${provider.name} (${modelName}): ${errorDetail}`);
            continue; // Try next model or next provider
          }

          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || '';

          if (!content) {
            console.warn(`[AI MultiMode] ${provider.name} (${modelName}) returned empty content. Auto-shifting...`);
            errors.push(`${provider.name} (${modelName}): Empty content returned`);
            continue;
          }

          let parsedData = null;
          if (jsonMode) {
            parsedData = extractJSON(content);
          }

          console.log(`[AI MultiMode] ✓ Success via ${provider.name} (${modelName})`);
          return createRichResponse(content, {
            provider: provider.id,
            model: modelName,
            data: parsedData
          });

        } catch (err) {
          const errMsg = err.name === 'AbortError' ? `Timeout after ${timeoutMs}ms` : err.message;
          console.warn(`[AI MultiMode] ${provider.name} (${modelName}) error: ${errMsg}. Auto-shifting...`);
          errors.push(`${provider.name} (${modelName}): ${errMsg}`);
        }
      }
    } else if (provider.type === 'gemini') {
      for (const modelName of provider.models) {
        try {
          console.log(`[AI MultiMode] Attempting request via Gemini with model: ${modelName}`);
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${provider.apiKey}`;
          
          const payload = {
            contents: [{
              role: 'user',
              parts: [{ text: userPrompt }]
            }],
            generationConfig: { temperature }
          };

          if (systemInstruction) {
            payload.systemInstruction = {
              parts: [{ text: systemInstruction }]
            };
          }

          if (jsonMode) {
            payload.generationConfig.responseMimeType = "application/json";
          }

          const response = await fetchWithTimeout(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }, timeoutMs);

          if (!response.ok) {
            const errJson = await response.json().catch(() => ({}));
            const errMsg = errJson.error?.message || `HTTP ${response.status}`;
            console.warn(`[AI MultiMode] Gemini (${modelName}) failed: ${errMsg}. Auto-shifting...`);
            errors.push(`Gemini (${modelName}): ${errMsg}`);
            continue;
          }

          const data = await response.json();
          const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

          if (!content) {
            console.warn(`[AI MultiMode] Gemini (${modelName}) returned empty response. Auto-shifting...`);
            errors.push(`Gemini (${modelName}): Empty content`);
            continue;
          }

          let parsedData = null;
          if (jsonMode) {
            parsedData = extractJSON(content);
          }

          console.log(`[AI MultiMode] ✓ Success via Gemini (${modelName})`);
          return createRichResponse(content, {
            provider: 'gemini',
            model: modelName,
            data: parsedData
          });

        } catch (err) {
          const errMsg = err.name === 'AbortError' ? `Timeout after ${timeoutMs}ms` : err.message;
          console.warn(`[AI MultiMode] Gemini (${modelName}) error: ${errMsg}. Auto-shifting...`);
          errors.push(`Gemini (${modelName}): ${errMsg}`);
        }
      }
    }
  }

  const failureSummary = errors.join(' | ');
  throw new Error(`All configured AI providers failed. Details: ${failureSummary}`);
}

/**
 * Streaming askAI with automatic failover before response begins
 */
export async function streamAI({
  systemInstruction = '',
  userPrompt = '',
  messages = null,
  res,
  timeoutMs = 15000
}) {
  const providers = getAvailableProviders().filter(p => p.type === 'openai-compatible');

  if (providers.length === 0) {
    res.write(`data: ${JSON.stringify({ error: 'No streaming AI providers configured.' })}\n\n`);
    res.end();
    return;
  }

  let activeStreamResponse = null;
  let usedProvider = null;
  let usedModel = null;

  for (const provider of providers) {
    for (const modelName of provider.models) {
      try {
        console.log(`[AI Stream MultiMode] Attempting stream via ${provider.name} (${modelName})...`);

        const promptMessages = messages && Array.isArray(messages) && messages.length > 0
          ? [
              ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
              ...messages.map(m => ({
                role: m.sender === 'user' || m.role === 'user' ? 'user' : 'assistant',
                content: m.text || m.content || ''
              }))
            ]
          : [
              ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
              { role: 'user', content: userPrompt }
            ];

        const response = await fetchWithTimeout(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${provider.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: modelName,
            messages: promptMessages,
            stream: true
          })
        }, timeoutMs);

        if (!response.ok) {
          let errorDetail = `HTTP ${response.status}`;
          try {
            const err = await response.json();
            errorDetail = err.error?.message || errorDetail;
          } catch {}
          console.warn(`[AI Stream MultiMode] ${provider.name} (${modelName}) stream initiation failed: ${errorDetail}. Auto-shifting...`);
          continue;
        }

        activeStreamResponse = response;
        usedProvider = provider.id;
        usedModel = modelName;
        break;
      } catch (err) {
        console.warn(`[AI Stream MultiMode] ${provider.name} (${modelName}) error: ${err.message}. Auto-shifting...`);
      }
    }

    if (activeStreamResponse) break;
  }

  if (!activeStreamResponse) {
    res.write(`data: ${JSON.stringify({ error: 'All streaming providers failed to respond.' })}\n\n`);
    res.end();
    return;
  }

  console.log(`[AI Stream MultiMode] ✓ Streaming established via ${usedProvider} (${usedModel})`);

  try {
    const decoder = new TextDecoder("utf-8");
    let inThinkTag = false;

    for await (const chunk of activeStreamResponse.body) {
      const decoded = decoder.decode(chunk);
      const lines = decoded.split('\n');

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('data: ') && trimmed !== 'data: [DONE]') {
          try {
            const data = JSON.parse(trimmed.slice(6));
            let delta = data.choices?.[0]?.delta?.content || '';

            // Handle filtering reasoning tags in real time if present
            if (delta.includes('<think>')) {
              inThinkTag = true;
              delta = delta.replace(/<think>[\s\S]*$/, '');
            }
            if (inThinkTag) {
              if (delta.includes('</think>')) {
                inThinkTag = false;
                delta = delta.split('</think>')[1] || '';
              } else {
                delta = '';
              }
            }

            if (delta) {
              res.write(`data: ${JSON.stringify({ chunk: delta, model: usedModel, provider: usedProvider })}\n\n`);
            }
          } catch (e) {
            // Ignore incomplete chunks
          }
        }
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('[AI Stream MultiMode] Streaming error during transmission:', err);
    res.write(`data: ${JSON.stringify({ error: err.message || 'Streaming interrupted.' })}\n\n`);
    res.end();
  }
}
