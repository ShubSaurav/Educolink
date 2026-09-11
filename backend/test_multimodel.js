import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
dotenv.config({ path: path.join(__dirname, '.env') });

import { askAI, getAvailableProviders } from './src/lib/ai.js';

async function runTests() {
  console.log("=========================================");
  console.log("  MULTI-MODEL AI FAILOVER TEST SUITE     ");
  console.log("=========================================\n");

  // 1. Check detected providers
  const providers = getAvailableProviders();
  console.log("1. Configured Providers in Fallback Order:");
  if (providers.length === 0) {
    console.warn("   [!] No providers found. Please add API keys to backend/.env");
    return;
  }
  providers.forEach((p, idx) => {
    console.log(`   ${idx + 1}. [${p.id.toUpperCase()}] ${p.name} (Models: ${p.models.join(', ')})`);
  });
  console.log("");

  // 2. Test standard askAI prompt
  console.log("2. Testing standard prompt with automatic failover...");
  try {
    const textRes = await askAI({
      userPrompt: "Give a 1-sentence explanation of what a neural network is."
    });
    console.log("   ✓ Success!");
    console.log("   Provider Used:", textRes.provider);
    console.log("   Model Used:", textRes.model);
    console.log("   Response:", String(textRes).trim());
  } catch (err) {
    console.error("   ✗ Standard prompt failed:", err.message);
  }
  console.log("");

  // 3. Test structured JSON mode (used by Mindmap and Flowchart)
  console.log("3. Testing JSON mode (Mindmap/Flowchart simulation)...");
  try {
    const jsonRes = await askAI({
      systemInstruction: "You are a JSON assistant. Output only a JSON object.",
      userPrompt: "Output a valid JSON with title: 'Test Mindmap', and nodes: [{ id: '1', label: 'Start' }]",
      jsonMode: true
    });
    console.log("   ✓ JSON Extraction Success!");
    console.log("   Provider Used:", jsonRes.provider);
    console.log("   Parsed Data:", jsonRes.data);
  } catch (err) {
    console.error("   ✗ JSON mode failed:", err.message);
  }
  console.log("");

  // 4. Test Failover Simulation (force provider 1 failure to prove auto-switch)
  console.log("4. Testing Auto-Shift Failover Simulation...");
  const originalDeepSeekKey = process.env.DEEPSEEK_API_KEY;
  try {
    // Intentionally inject invalid key to simulate discontinued/expired model
    process.env.DEEPSEEK_API_KEY = "sk-simulated-expired-key";
    
    console.log("   [Simulating DeepSeek failure... should auto-shift to next candidate]");
    const failoverRes = await askAI({
      userPrompt: "Respond with the single word: 'SUCCESS'."
    });
    console.log("   ✓ Auto-Shift Succeeded!");
    console.log("   Fell back to Provider:", failoverRes.provider);
    console.log("   Fell back to Model:", failoverRes.model);
    console.log("   Result:", String(failoverRes).trim());
  } catch (err) {
    console.error("   ✗ Failover test failed:", err.message);
  } finally {
    if (originalDeepSeekKey) {
      process.env.DEEPSEEK_API_KEY = originalDeepSeekKey;
    } else {
      delete process.env.DEEPSEEK_API_KEY;
    }
  }

  console.log("\n=========================================");
  console.log("  ALL TESTS COMPLETED                    ");
  console.log("=========================================");
}

runTests();
