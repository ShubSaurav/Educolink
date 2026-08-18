import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// load .env from backend
dotenv.config({ path: '/Users/shubsaurav/Documents/EDUCOLINK/backend/.env' });

const apiKey = process.env.GROK_API_KEY || '';
const modelName = process.env.GROK_MODEL || 'qwen/qwen3.6-27b';

console.log("Using API Key:", apiKey.substring(0, 10) + "...");
console.log("Using Model:", modelName);

const systemInstruction = `You are a professional knowledge mapper and mind map architect.
Your task is to analyze the user's topic/syllabus/request and return a logically structured hierarchical mind map representation in JSON format.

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

const userPrompt = "Quantum computing basics";
const subject = "Physics";
const level = "college";

async function run() {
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

    console.log("HTTP Status:", response.status);
    const body = await response.json();
    console.log("API Response Body:", JSON.stringify(body, null, 2));
  } catch (error) {
    console.error("Test execution error:", error);
  }
}

run();
