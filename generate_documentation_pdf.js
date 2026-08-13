import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>EducoLink Project Documentation</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #2563eb;
      --primary-dark: #1d4ed8;
      --secondary: #0d9488;
      --dark: #0f172a;
      --light: #f8fafc;
      --border: #e2e8f0;
      --text: #334155;
      --text-dark: #0f172a;
      --accent: #f59e0b;
      --success: #16a34a;
      --danger: #dc2626;
    }

    * {
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', sans-serif;
      color: var(--text);
      line-height: 1.6;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      font-size: 14px;
    }

    /* Print styling */
    @page {
      size: A4;
      margin: 2cm 1.5cm 2cm 1.5cm;
    }

    .page {
      page-break-after: always;
      position: relative;
    }

    .page:last-child {
      page-break-after: avoid !important;
    }

    /* Cover Page */
    .cover-page {
      height: 25.7cm; /* Approximate A4 height minus margin */
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 3rem 1rem;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: radial-gradient(circle at 10% 20%, rgba(243, 244, 246, 0.5) 0%, rgba(255, 255, 255, 1) 90%);
    }

    .cover-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .badge {
      background-color: var(--dark);
      color: #ffffff;
      padding: 0.4rem 1rem;
      border-radius: 99px;
      font-weight: 600;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .cover-body {
      margin-top: auto;
      margin-bottom: auto;
    }

    .project-logo {
      font-family: 'Outfit', sans-serif;
      font-size: 4.5rem;
      font-weight: 800;
      color: var(--dark);
      margin: 0;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }

    .project-logo span {
      color: var(--primary);
    }

    .project-subtitle {
      font-family: 'Outfit', sans-serif;
      font-size: 1.8rem;
      font-weight: 400;
      color: #64748b;
      margin: 1rem 0 2.5rem 0;
      line-height: 1.4;
      max-width: 90%;
    }

    .cover-divider {
      width: 80px;
      height: 6px;
      background: linear-gradient(90deg, var(--primary), var(--secondary));
      border-radius: 3px;
      margin-bottom: 2.5rem;
    }

    .cover-footer {
      border-top: 1px solid var(--border);
      padding-top: 2rem;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2rem;
    }

    .meta-item {
      margin-bottom: 0.8rem;
    }

    .meta-label {
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      color: #94a3b8;
      letter-spacing: 0.05em;
      margin-bottom: 0.2rem;
    }

    .meta-value {
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--dark);
    }

    /* Typography */
    h1, h2, h3, h4 {
      font-family: 'Outfit', sans-serif;
      color: var(--text-dark);
      font-weight: 700;
      margin-top: 0;
    }

    h1 {
      font-size: 2.2rem;
      border-bottom: 2px solid var(--border);
      padding-bottom: 0.5rem;
      margin-bottom: 1.5rem;
      margin-top: 1rem;
    }

    h2 {
      font-size: 1.6rem;
      margin-top: 2rem;
      margin-bottom: 1rem;
      color: #1e293b;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    h3 {
      font-size: 1.2rem;
      margin-top: 1.5rem;
      margin-bottom: 0.8rem;
      color: #334155;
    }

    p {
      margin-top: 0;
      margin-bottom: 1rem;
    }

    /* Lists */
    ul, ol {
      margin-top: 0;
      margin-bottom: 1.5rem;
      padding-left: 1.5rem;
    }

    li {
      margin-bottom: 0.5rem;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 1.5rem;
      font-size: 0.9rem;
    }

    th, td {
      padding: 0.75rem 1rem;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }

    th {
      background-color: var(--light);
      font-weight: 600;
      color: var(--text-dark);
    }

    tr:hover {
      background-color: #f8fafc;
    }

    /* Code Blocks */
    code {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.85em;
      background-color: var(--light);
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      color: #0f172a;
      border: 1px solid #e2e8f0;
    }

    pre {
      background-color: #0f172a;
      color: #f8fafc;
      padding: 1.2rem;
      border-radius: 8px;
      overflow-x: auto;
      margin-top: 0;
      margin-bottom: 1.5rem;
      border: 1px solid #1e293b;
    }

    pre code {
      background-color: transparent;
      padding: 0;
      border-radius: 0;
      color: inherit;
      border: none;
      font-size: 0.85rem;
    }

    /* Cards */
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.2rem;
      margin-bottom: 1.5rem;
    }

    .card {
      background-color: #ffffff;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1.2rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }

    .card h4 {
      margin: 0 0 0.5rem 0;
      color: var(--text-dark);
      font-size: 1rem;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .card p {
      margin: 0;
      font-size: 0.85rem;
      color: #64748b;
    }

    /* Callouts */
    .callout {
      border-left: 4px solid var(--primary);
      background-color: var(--light);
      padding: 1rem;
      border-radius: 0 8px 8px 0;
      margin-bottom: 1.5rem;
    }

    .callout-title {
      font-weight: 600;
      margin-bottom: 0.4rem;
      color: var(--text-dark);
    }

    .callout-body {
      margin: 0;
      font-size: 0.9rem;
    }

    .callout.important {
      border-left-color: var(--accent);
      background-color: #fffbeb;
    }

    .callout.danger {
      border-left-color: var(--danger);
      background-color: #fef2f2;
    }

    .callout.success {
      border-left-color: var(--success);
      background-color: #f0fdf4;
    }

    /* Tech Stack Badges */
    .tech-pill-container {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }

    .tech-pill {
      background-color: var(--light);
      border: 1px solid var(--border);
      padding: 0.25rem 0.6rem;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 500;
      color: #475569;
    }

    .tech-pill.frontend {
      background-color: #eff6ff;
      border-color: #bfdbfe;
      color: #1d4ed8;
    }

    .tech-pill.backend {
      background-color: #f0fdf4;
      border-color: #bbf7d0;
      color: #15803d;
    }

    .tech-pill.ext {
      background-color: #faf5ff;
      border-color: #e9d5ff;
      color: #7e22ce;
    }

    .tech-pill.database {
      background-color: #fff7ed;
      border-color: #ffedd5;
      color: #c2410c;
    }
  </style>
</head>
<body>

  <!-- PAGE 1: COVER PAGE -->
  <div class="page">
    <div class="cover-page">
      <div class="cover-header">
        <span class="badge">Technical Specification</span>
        <span class="meta-value" style="font-size: 0.8rem; color: #64748b;">v1.0.0</span>
      </div>
      <div class="cover-body">
        <div class="cover-divider"></div>
        <h1 class="project-logo">Educo<span>Link</span></h1>
        <p class="project-subtitle">An interactive study and focus monitoring platform utilizing WebSockets, AI tutors, and custom Chrome Extension content filters.</p>
      </div>
      <div class="cover-footer">
        <div>
          <div class="meta-item">
            <div class="meta-label">Prepared For</div>
            <div class="meta-value">Project Review & Handover</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Author</div>
            <div class="meta-value">Antigravity Coding Assistant</div>
          </div>
        </div>
        <div>
          <div class="meta-item">
            <div class="meta-label">Date Created</div>
            <div class="meta-value">August 12, 2026</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Technology Focus</div>
            <div class="meta-value">React, Node.js, WebSockets, Chrome Extensions</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- PAGE 2: EXECUTIVE SUMMARY & CORE CONCEPT -->
  <div class="page">
    <h1>1. Executive Summary & Core Concept</h1>
    <p>
      <strong>EducoLink</strong> is a comprehensive, multi-user web application and browser extension ecosystem designed to optimize student focus, facilitate collaborative learning, and provide parents or mentors with real-time insight into study habits. It addresses two primary challenges in modern digital education: student distraction and parental anxiety regarding unmonitored online activities.
    </p>

    <h2>The Core Workflow</h2>
    <p>The system operates through three primary layers of interaction:</p>
    <ol>
      <li>
        <strong>Focus Sessions & Safe Browsing:</strong> The Learner sets a study target and locks their study tab. The workspace opens educational resources (e.g., Wikipedia) inside safe, customized frames.
      </li>
      <li>
        <strong>Browser Extension Guard:</strong> A companion Chrome Extension intercepts and blocks distracting websites (e.g., social media) in real-time, redirecting the learner back to their active workspace.
      </li>
      <li>
        <strong>Mentorship & Safety Overrides (Wellwishers):</strong> A connected parent (Wellwisher) is linked to the student's profile. They view live analytics, assign tasks, remotely toggle focus states, and receive instant emergency notifications.
      </li>
    </ol>

    <div class="callout success">
      <div class="callout-title">Key Value Proposition</div>
      <p class="callout-body">
        EducoLink bridges the gap between active student productivity and parent oversight. Instead of completely blocking internet access, it creates a curated, distraction-free environment backed by real-time status alerts.
      </p>
    </div>

    <h2>User Roles & Permissions</h2>
    <table>
      <thead>
        <tr>
          <th>User Role</th>
          <th>Target User</th>
          <th>Core Capabilities</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Learner</strong></td>
          <td>Students, self-directed learners</td>
          <td>Access AI assistants, notes hubs, study rooms, whiteboard, and productivity trackers.</td>
        </tr>
        <tr>
          <td><strong>Wellwisher</strong></td>
          <td>Parents, guardians, tutors</td>
          <td>Monitor student activity, view focus session logs, assign and verify tasks, toggle focus mode, and receive SOS alerts.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- PAGE 3: TECH STACK SPECIFICATION -->
  <div class="page">
    <h1>2. Technical Stack Specification</h1>
    <p>
      EducoLink utilizes a modern, modular JavaScript tech stack. It separates concerns across the user client (React Single Page Application), the server (Node.js API + WebSockets), and the agent (Chrome Extension).
    </p>

    <h3>Frontend Client (Vite + React)</h3>
    <div class="tech-pill-container">
      <span class="tech-pill frontend">React 19</span>
      <span class="tech-pill frontend">Vite 8</span>
      <span class="tech-pill frontend">React Router DOM 7</span>
      <span class="tech-pill frontend">Framer Motion 12</span>
      <span class="tech-pill frontend">Socket.io-client</span>
      <span class="tech-pill frontend">jsPDF / pdf-lib</span>
      <span class="tech-pill frontend">MediaPipe Hands</span>
    </div>
    <ul>
      <li><strong>React 19 & React Router:</strong> Core framework for UI rendering and client-side single page navigation.</li>
      <li><strong>Framer Motion:</strong> Used for micro-animations, slide-ins, modal overlays, and visual card transitions.</li>
      <li><strong>jsPDF & pdf-lib:</strong> Generates, parses, and downloads PDF notes and custom study plans directly in the client.</li>
      <li><strong>MediaPipe Hands:</strong> Runs computer vision on the browser to detect hand joints, enabling touch-free drawing on the Air Whiteboard.</li>
    </ul>

    <h3>Backend API & Real-time Server (Node.js + Express + WebSockets)</h3>
    <div class="tech-pill-container">
      <span class="tech-pill backend">Node.js (ES Modules)</span>
      <span class="tech-pill backend">Express 4</span>
      <span class="tech-pill backend">Socket.io 4</span>
      <span class="tech-pill backend">@google/genai 1.50</span>
      <span class="tech-pill backend">Twilio 5</span>
      <span class="tech-pill backend">Razorpay 2</span>
    </div>
    <ul>
      <li><strong>Express HTTP API:</strong> Hosts REST endpoints for user authentication, billing, file uploads, and AI operations.</li>
      <li><strong>Socket.io server:</strong> Handles real-time signaling for WebRTC video study rooms, whiteboard drawing coordination, and instant updates between the Learner and Wellwisher.</li>
      <li><strong>Google GenAI (Gemini SDK):</strong> Powering the chatbot (EducoAssist) and parsing uploaded PDFs to extract terms, roadmaps, and auto-generated study cards.</li>
      <li><strong>Twilio:</strong> Triggers phone calls and texts when the student activates the emergency SOS signal.</li>
      <li><strong>Razorpay:</strong> Integrates premium subscriptions and orders, verified on the backend via HMAC signatures.</li>
    </ul>

    <h3>Data Store</h3>
    <div class="tech-pill-container">
      <span class="tech-pill database">MongoDB (Native Node driver)</span>
      <span class="tech-pill database">JSON DB fallback (db.json)</span>
    </div>
    <p>
      EducoLink has a dual-database design. If configured with a <code>MONGODB_URI</code> environment variable, it connects to a MongoDB database. Otherwise, it automatically falls back to an in-memory database that serializes updates to a local flat JSON file: <code>backend/data/db.json</code>. This allows seamless zero-configuration execution in local development.
    </p>
  </div>

  <!-- PAGE 4: CHROME EXTENSION DETAILS -->
  <div class="page">
    <h1>3. Browser Extension Architecture</h1>
    <p>
      The browser extension is a critical component of the focus-lock system. Built on the <strong>Manifest V3</strong> standard, it handles header-stripping to allow framing of websites and intercepts unauthorized tabs when a student is in focus mode.
    </p>

    <h3>1. Framing Workaround (declarativeNetRequest API)</h3>
    <p>
      By default, major educational websites (such as Wikipedia) send response headers to prevent their pages from loading in an iframe (e.g. <code>X-Frame-Options: SAMEORIGIN</code> or <code>Content-Security-Policy: frame-ancestors ...</code>).
      To resolve this, the extension runs background script rules that dynamically strip these headers on <code>sub_frame</code> requests. It also masquerades the requests by adjusting headers like <code>Sec-Fetch-Dest</code> and removing the <code>Referer</code> header, so the target host behaves as if the page is loading in a main browser tab.
    </p>

    <pre><code>// declarativeNetRequest Rule Definition
{
  id: IFRAME_RULE_ID,
  priority: 1,
  action: {
    type: 'modifyHeaders',
    responseHeaders: [
      { header: 'X-Frame-Options', operation: 'remove' },
      { header: 'Content-Security-Policy', operation: 'remove' }
    ]
  },
  condition: { resourceTypes: ['sub_frame'] }
}</code></pre>

    <h3>2. Tab Tracking & Redirect Guard</h3>
    <ul>
      <li>When a learner launches a study tab from the Smart Workspace, it appends a query parameter: <code>?el_track=BOOKMARK_ID</code>.</li>
      <li>The background script detects this, registers the tab ID, and updates the URL to strip the tracking query so it appears clean.</li>
      <li>It sets a periodic timer to update time spent on study bookmarks, updating the local Chrome storage.</li>
      <li>If the tab navigates to a domain other than the designated host, the content script intercepts the window, draws a <strong>Blocked by EducoLink</strong> modal overlay, and redirects the tab back to the study URL.</li>
    </ul>

    <div class="callout important">
      <div class="callout-title">Iframe Embed Resiliency</div>
      <p class="callout-body">
        The extension uses <code>iframe-patch.js</code> and <code>bridge.js</code> scripts injected into pages to bridge communications, bypass framesets, and report frame loading success back to the React app.
      </p>
    </div>
  </div>

  <!-- PAGE 5: MODULE BREAKDOWN (PART 1) -->
  <div class="page">
    <h1>4. Application Modules Walkthrough</h1>
    <p>
      EducoLink divides its product surface area into seven premium modules and a parental management dashboard.
    </p>

    <div class="grid">
      <div class="card">
        <h4>1. Smart Workspace</h4>
        <p>
          Allows students to organize specific target sites (e.g. documentation, Wikipedia) into an unified interface. Features a countdown timer, status updates, and PIN protection. If the student wishes to stop the session early, they must enter their safety PIN or request their parent's bypass key.
        </p>
      </div>
      <div class="card">
        <h4>2. EducoAssist (AI Tutor)</h4>
        <p>
          Specialized tutor panel built on Gemini-1.5-flash. Users choose their subject (Physics, Math, CS), grade level (School, College, Exam Prep), and chat. The prompt is customized using templates to return conceptual snapshots, step-by-step explanations, and worked examples.
        </p>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h4>3. Notes Hub & Scanner</h4>
        <p>
          Learners upload PDF syllabus guides or lecture notes. The backend extracts text using <code>pdf-parse</code>, then prompts the AI to generate structured summary sheets, Priority Buckets (High/Medium/Low priority topics with reasoning), and interactive quizzes.
        </p>
      </div>
      <div class="card">
        <h4>4. Visual Labs & Air Whiteboard</h4>
        <p>
          Houses flowcharts and mindmaps rendered dynamically as SVGs from syllabus topics. Includes the **Air Whiteboard**: utilizing laptop cameras and MediaPipe Hands, students draw in the air by pinching their fingers, keeping them active during study.
        </p>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h4>5. Collaborative Study Room</h4>
        <p>
          Allows multiple students to join video sessions. Signaling is handled via Socket.IO, establishing peer-to-peer WebRTC connections. Includes a chat sidebar and a shared resource repository (sharing code snippets, notes, or links in real-time).
        </p>
      </div>
      <div class="card">
        <h4>6. Break Zone</h4>
        <p>
          Students rest their minds during study intervals. Features lo-fi study music streams, nature soundscapes, daily stress-busting quotes, and logic mini-games (Card Memory Match and Math Speed Challenge) designed to reset attention spans.
        </p>
      </div>
    </div>

    <div class="callout success">
      <div class="callout-title">Interactive Whiteboard Collaboration</div>
      <p class="callout-body">
        The platform features a drawing canvas synchronized in real-time across users in a room. When one student draws, the canvas coordinates are serialized and emitted through Socket.IO room relays to other peers.
      </p>
    </div>
  </div>

  <!-- PAGE 6: WELLWISHER PORTAL & SOS ALARM -->
  <div class="page">
    <h1>5. Wellwisher Management & SOS Infrastructure</h1>
    <p>
      The parent or mentor dashboard is the oversight hub of the system, receiving socket presence events and managing learner constraints.
    </p>

    <h3>1. Parent-Student Account Linkage</h3>
    <p>
      Linking is designed to be secure and simple. When a student registers, they receive a unique alphanumeric Learner Code (e.g., <code>EDUCO-48A2</code>). The parent inputs this code in their panel. The backend links the IDs in the user schema, letting the parent access that student's records:
    </p>
    <ul>
      <li>Active and completed focus session history (minutes, bookmarks, targets).</li>
      <li>Performance scores on AI-generated quizzes.</li>
      <li>Assigned tasks, deadlines, and submitted proofs (text descriptions or file uploads).</li>
    </ul>

    <h3>2. SOS Alerts & Twilio Studio Call Routing</h3>
    <p>
      If a student gets stuck on a topic or is feeling overwhelmed, they trigger the **SOS button**.
    </p>
    <ol>
      <li>The client sends a POST request to <code>/api/learner/sos</code>, emitting an <code>sos:active</code> event via Socket.IO.</li>
      <li>The parent's active dashboard flashes a prominent red alert with the student's message.</li>
      <li>If Twilio credentials are configured in the backend's environment variables, the backend calls the Twilio REST API to trigger a pre-configured **Twilio Studio Flow** (defined by <code>TWILIO_FLOW_SID</code>).</li>
      <li>The flow immediately calls the parent's phone, connects them, and can read out the emergency help message using text-to-speech.</li>
    </ol>

    <pre><code>// Twilio Studio Flow Execution in backend/src/routes/calls.routes.js
const execution = await client.studio.v2
  .flows(flowSid)
  .executions.create({
    to: formattedParentPhoneNumber,
    from: process.env.TWILIO_PHONE_NUMBER,
  });</code></pre>

    <h3>3. Remote Focus Lock Control</h3>
    <p>
      Parents can assert focus remotely. If a student is avoiding study tasks, the parent can trigger "Remote Focus Lock" from their portal, specifying a study duration and an override PIN. The learner's active application interface locks down, forcing them into study mode. The student cannot unlock the dashboard unless they enter the PIN, or the parent sends an unlock socket command.
    </p>
  </div>

  <!-- PAGE 7: STEP-BY-STEP USER WALKTHROUGH -->
  <div class="page">
    <h1>6. Quick-Start Guide & Deployment</h1>
    <p>
      This section details how to boot, test, and run the entire application workspace locally.
    </p>

    <h3>1. Local Setup Instructions</h3>
    <p>Open separate terminals for the backend and frontend components:</p>

    <pre><code># Terminal 1: Backend Setup
cd backend
npm install
cp .env.example .env

# Edit .env and supply a valid Google Gemini API Key
PORT=5001
JWT_SECRET=session_signing_secret
GROK_API_KEY=AIzaSy... (Gemini Key)
GROK_MODEL=gemini-1.5-flash

npm run dev</code></pre>

    <pre><code># Terminal 2: Frontend Setup
cd frontend
npm install
cp .env.example .env
# Ensure it targets the backend: VITE_API_BASE_URL=http://localhost:5001

npm run dev</code></pre>

    <h3>2. Browser Extension Installation</h3>
    <ol>
      <li>Open Google Chrome and navigate to <code>chrome://extensions/</code>.</li>
      <li>Enable **Developer Mode** using the toggle switch in the top-right corner.</li>
      <li>Click the **Load Unpacked** button in the top-left corner.</li>
      <li>Select the <code>browser-extension</code> folder at the root of the workspace.</li>
    </ol>

    <h3>3. Verification and Bypass Features</h3>
    <ul>
      <li><strong>Mock Database:</strong> If <code>MONGODB_URI</code> is left blank in <code>backend/.env</code>, data automatically writes to <code>backend/data/db.json</code>. You can delete this file to reset all mock databases.</li>
      <li><strong>Developer Premium Upgrade:</strong> To test premium features without setting up Razorpay, log in as a learner, navigate to <code>http://localhost:5173/premium</code>, and click the dev upgrade bypass option. It calls the backend endpoint <code>/api/billing/dev-upgrade</code> to grant immediate premium membership.</li>
    </ul>

    <div class="callout important">
      <div class="callout-title">Production Deployment</div>
      <p class="callout-body">
        For cloud deployments, the backend is configured for environments like Render or Heroku, and the frontend is pre-configured with a <code>vercel.json</code> file to route client-side URLs correctly in Vercel.
      </p>
    </div>
  </div>

</body>
</html>
`;

// Save the PDF
async function generatePDF() {
  try {
    console.log('Launching headless browser...');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    console.log('Setting HTML content...');
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
    
    console.log('Generating PDF...');
    const pdfPath = path.resolve('/Users/shubsaurav/Documents/EDUCOLINK/EducoLink_Project_Documentation.pdf');
    
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '2cm',
        bottom: '2cm',
        left: '1.5cm',
        right: '1.5cm'
      },
      displayHeaderFooter: true,
      headerTemplate: '<div style="font-size: 8px; font-family: \'Inter\', sans-serif; color: #94a3b8; width: 100%; padding: 0 20px; display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 5px;"><span>EducoLink &mdash; Interactive Study Ecosystem</span><span>Technical Specification</span></div>',
      footerTemplate: '<div style="font-size: 8px; font-family: \'Inter\', sans-serif; color: #94a3b8; width: 100%; padding: 0 20px; display: flex; justify-content: space-between; border-top: 1px solid #f1f5f9; padding-top: 5px;"><span>Confidential</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    });
    
    await browser.close();
    console.log(`PDF created successfully at: ${pdfPath}`);
  } catch (err) {
    console.error('Error generating PDF:', err);
  }
}

generatePDF();
