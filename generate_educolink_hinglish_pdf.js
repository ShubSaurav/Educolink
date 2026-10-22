import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs';
import { PDFDocument } from './frontend/node_modules/pdf-lib/cjs/index.js';

const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>EducoLink - Master Project Guide & Blueprint</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #4f46e5;
      --primary-dark: #3730a3;
      --primary-light: #eef2ff;
      --secondary: #0d9488;
      --secondary-light: #f0fdfa;
      --dark: #0f172a;
      --dark-card: #1e293b;
      --light: #f8fafc;
      --border: #e2e8f0;
      --text: #334155;
      --text-muted: #64748b;
      --text-dark: #0f172a;
      --accent: #f59e0b;
      --success: #10b981;
      --success-light: #ecfdf5;
      --danger: #ef4444;
      --danger-light: #fef2f2;
      --warning-light: #fffbeb;
      --clay-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: var(--text);
      line-height: 1.42;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      font-size: 11.2px;
    }

    @page {
      size: A4 portrait;
      margin: 1.2cm 1.2cm 1.2cm 1.2cm;
    }

    .page {
      page-break-after: always;
      break-after: page;
      position: relative;
      height: 980px;
      max-height: 980px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      padding: 0;
    }

    .page:last-child {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }

    /* Headings */
    h1, h2, h3, h4 {
      font-family: 'Outfit', sans-serif;
      color: var(--text-dark);
      font-weight: 700;
      margin-top: 0;
      letter-spacing: -0.015em;
    }

    h1 {
      font-size: 1.62rem;
      border-bottom: 2px solid var(--primary-light);
      padding-bottom: 0.35rem;
      margin-bottom: 0.65rem;
      color: var(--text-dark);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    h1 span.page-number-tag {
      background: var(--primary);
      color: #fff;
      font-size: 0.82rem;
      padding: 0.18rem 0.5rem;
      border-radius: 5px;
      font-weight: 700;
    }

    h2 {
      font-size: 1.15rem;
      margin-top: 0.65rem;
      margin-bottom: 0.4rem;
      color: #1e293b;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }

    h3 {
      font-size: 0.98rem;
      margin-top: 0.55rem;
      margin-bottom: 0.3rem;
      color: #334155;
    }

    p {
      margin-top: 0;
      margin-bottom: 0.5rem;
    }

    strong {
      color: var(--text-dark);
      font-weight: 600;
    }

    /* Lists */
    ul, ol {
      margin-top: 0;
      margin-bottom: 0.55rem;
      padding-left: 1.25rem;
    }

    li {
      margin-bottom: 0.25rem;
    }

    /* Badges & Pills */
    .badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .badge-primary { background-color: var(--primary); color: #ffffff; }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 0.55rem;
      font-size: 0.77rem;
    }

    th, td {
      padding: 0.38rem 0.55rem;
      text-align: left;
      border: 1px solid var(--border);
    }

    th {
      background-color: #f1f5f9;
      font-weight: 700;
      color: var(--text-dark);
      font-family: 'Outfit', sans-serif;
    }

    tr:nth-child(even) {
      background-color: #f8fafc;
    }

    /* Code & Blocks */
    code {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.82em;
      background-color: #f1f5f9;
      padding: 0.12rem 0.3rem;
      border-radius: 3px;
      color: #0f172a;
      border: 1px solid #e2e8f0;
    }

    pre {
      background-color: #0f172a;
      color: #f8fafc;
      padding: 0.55rem 0.8rem;
      border-radius: 6px;
      overflow-x: hidden;
      margin-top: 0;
      margin-bottom: 0.55rem;
      border: 1px solid #1e293b;
      font-size: 0.72rem;
      line-height: 1.38;
    }

    pre code {
      background-color: transparent;
      padding: 0;
      border-radius: 0;
      color: #e2e8f0;
      border: none;
      font-size: inherit;
    }

    /* Grid Layouts */
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.6rem;
      margin-bottom: 0.55rem;
    }

    .grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 0.55rem;
      margin-bottom: 0.55rem;
    }

    /* Cards */
    .card {
      background-color: #ffffff;
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 0.55rem 0.75rem;
      box-shadow: var(--clay-shadow);
      position: relative;
    }

    .card h4 {
      margin: 0 0 0.25rem 0;
      color: var(--text-dark);
      font-size: 0.88rem;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }

    .card p {
      margin: 0;
      font-size: 0.78rem;
      color: var(--text);
      line-height: 1.4;
    }

    .card.feature-card {
      border-left: 3.5px solid var(--primary);
      background: #fafafa;
    }

    .card.feature-card-green {
      border-left: 3.5px solid var(--success);
      background: #fafafa;
    }

    .card.feature-card-amber {
      border-left: 3.5px solid var(--accent);
      background: #fafafa;
    }

    .card.feature-card-red {
      border-left: 3.5px solid var(--danger);
      background: #fafafa;
    }

    /* Callouts */
    .callout {
      border-left: 3.5px solid var(--primary);
      background-color: var(--primary-light);
      padding: 0.5rem 0.75rem;
      border-radius: 0 7px 7px 0;
      margin-bottom: 0.55rem;
      font-size: 0.79rem;
    }

    .callout-title {
      font-weight: 700;
      margin-bottom: 0.2rem;
      color: var(--primary-dark);
      display: flex;
      align-items: center;
      gap: 0.3rem;
      font-family: 'Outfit', sans-serif;
    }

    .callout-body {
      margin: 0;
      color: #334155;
      line-height: 1.4;
    }

    .callout.success {
      border-left-color: var(--success);
      background-color: var(--success-light);
    }
    .callout.success .callout-title { color: #065f46; }

    .callout.warning {
      border-left-color: var(--accent);
      background-color: var(--warning-light);
    }
    .callout.warning .callout-title { color: #92400e; }

    /* Tech Stack Pills */
    .tech-pill-container {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 0.55rem;
    }

    .tech-pill {
      background-color: #f1f5f9;
      border: 1px solid var(--border);
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      font-size: 0.72rem;
      font-weight: 600;
      color: #334155;
    }

    .tech-pill.frontend { background-color: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
    .tech-pill.backend { background-color: #f0fdf4; border-color: #bbf7d0; color: #15803d; }
    .tech-pill.ai { background-color: #faf5ff; border-color: #e9d5ff; color: #7e22ce; }
    .tech-pill.ext { background-color: #fff7ed; border-color: #fed7aa; color: #c2410c; }
    .tech-pill.cv { background-color: #fef2f2; border-color: #fecaca; color: #b91c1c; }

    /* Cover Page Specific Styles */
    .cover-container {
      height: 960px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 2rem 1.6rem;
      border: 1.5px solid var(--border);
      border-radius: 12px;
      background: radial-gradient(circle at 10% 20%, #f8faff 0%, #ffffff 80%);
      box-shadow: 0 8px 20px -5px rgba(0, 0, 0, 0.04);
    }

    .cover-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .cover-hero {
      margin-top: 1rem;
      margin-bottom: 1rem;
    }

    .cover-title {
      font-family: 'Outfit', sans-serif;
      font-size: 3.6rem;
      font-weight: 900;
      color: var(--dark);
      margin: 0;
      line-height: 1.05;
      letter-spacing: -0.03em;
    }

    .cover-title span {
      background: linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .cover-subtitle {
      font-family: 'Outfit', sans-serif;
      font-size: 1.35rem;
      font-weight: 500;
      color: #475569;
      margin: 0.8rem 0 1.2rem 0;
      line-height: 1.35;
      max-width: 95%;
    }

    .cover-tagline-box {
      background: linear-gradient(135deg, #eef2ff, #f0fdfa);
      border: 1px solid #c7d2fe;
      border-radius: 9px;
      padding: 0.85rem 1.15rem;
      margin-bottom: 1.5rem;
    }

    .cover-tagline-box p {
      margin: 0;
      font-size: 0.9rem;
      color: #1e1b4b;
      font-weight: 500;
      line-height: 1.45;
    }

    .cover-meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
      border-top: 1px solid var(--border);
      padding-top: 1.2rem;
    }

    .meta-box-label {
      font-size: 0.68rem;
      text-transform: uppercase;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.05em;
      margin-bottom: 0.2rem;
    }

    .meta-box-val {
      font-size: 0.88rem;
      font-weight: 600;
      color: var(--text-dark);
    }

    .interview-highlight-box {
      background: #0f172a;
      color: #f8fafc;
      border-radius: 9px;
      padding: 0.95rem 1.15rem;
      margin-bottom: 0.75rem;
      border: 1px solid #334155;
    }

    .interview-highlight-box h3 {
      color: #38bdf8;
      margin-top: 0;
      margin-bottom: 0.4rem;
      font-size: 1.05rem;
    }

    .interview-highlight-box p {
      color: #e2e8f0;
      font-size: 0.82rem;
      line-height: 1.5;
      margin-bottom: 0;
    }

    .step-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      background: var(--primary);
      color: #fff;
      border-radius: 50%;
      font-size: 0.7rem;
      font-weight: 700;
      margin-right: 0.35rem;
    }
  </style>
</head>
<body>

  <!-- PAGE 1: COVER PAGE -->
  <div class="page">
    <div class="cover-container">
      <div class="cover-top">
        <span class="badge badge-primary">Comprehensive Project Documentation</span>
        <span class="meta-box-val" style="color: #64748b; font-size: 0.78rem;">Local Edition &bull; Confidential</span>
      </div>

      <div class="cover-hero">
        <h1 class="cover-title">Educo<span>Link</span></h1>
        <p class="cover-subtitle">Interactive Study Operating System with Real-Time Mentorship, Computer Vision Air Whiteboard, Chrome Focus Guard & Multi-Modal AI Companion.</p>
        
        <div class="cover-tagline-box">
          <p>
            <strong>Core Essence:</strong> EducoLink ek complete Full-Stack EdTech ecosystem hai jo students ke <em>Digital Distraction</em> aur parents ke <em>Supervision Anxiety</em> ko simultaneously solve karta hai via browser sandboxing, real-time presence synchronization, hand-gesture computer vision, aur automated emergency Twilio voice alerts.
          </p>
        </div>

        <div class="grid-3" style="margin-top: 1rem;">
          <div class="card" style="border-top: 3px solid #4f46e5;">
            <h4>🎯 Focus Sandbox</h4>
            <p>Chrome Extension Manifest V3 ke sath header-stripping aur iframe bypass se safe educational browsing without social media leaks.</p>
          </div>
          <div class="card" style="border-top: 3px solid #0d9488;">
            <h4>🤖 AI Avatar Tutor</h4>
            <p>Voice-enabled conversational tutor "Alex" jo real-time bolte-bolte digital board pe formulas aur bullet notes draw karta hai.</p>
          </div>
          <div class="card" style="border-top: 3px solid #ef4444;">
            <h4>🚨 Twilio SOS Alarm</h4>
            <p>Student ke distress ya doubt par parent ke mobile number pe direct outbound voice phone call & SMS alert with live chime.</p>
          </div>
        </div>
      </div>

      <div>
        <div class="cover-meta-grid">
          <div>
            <div class="meta-box-label">Primary Author</div>
            <div class="meta-box-val">Shubham Saurav</div>
          </div>
          <div>
            <div class="meta-box-label">Tech Stack</div>
            <div class="meta-box-val">React 19 &bull; Node &bull; WebSockets</div>
          </div>
          <div>
            <div class="meta-box-label">Language Style</div>
            <div class="meta-box-val">Technical Hinglish & English</div>
          </div>
          <div>
            <div class="meta-box-label">Interview Pitch</div>
            <div class="meta-box-val">Final Page Included</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- PAGE 2: PROBLEM STATEMENT & PROJECT VISION (HINGLISH) -->
  <div class="page">
    <h1><span class="page-number-tag">01</span> Problem Statement & Vision (Asli Problem Kya Hai?)</h1>
    
    <p>
      Aaj ke digital era me education complete transition ho chuki hai internet aur laptops par. Lekin internet jitna bada learning asset hai, utna hi bada <strong>Distraction Trap</strong> ban chuka hai. EducoLink ko design karne ke peeche 4 core real-world problems thi:
    </p>

    <div class="grid-2">
      <div class="card feature-card-red">
        <h4>1. The Infinite Distraction Loop</h4>
        <p>
          Student jab padhai ke liye browser open karta hai, toh Google search karte waqt ya YouTube video lecture dekhte waqt algortithmic recommendations, Instagram reels, ya social media tabs me distract ho jata hai. <strong>Result:</strong> 2 ghante study session me mushkil se 20 minute focus rehta hai.
        </p>
      </div>
      <div class="card feature-card-amber">
        <h4>2. The Parent-Student Trust Gap</h4>
        <p>
          Parents ya mentors (Wellwishers) ko bilkul visibility nahi hoti ki student screen ke saamne sach me padh raha hai ya gaming/social media kar raha hai. Isse continuous tension, micromanagement aur toxic arguments hote hain, jisse student demotivate hota hai.
        </p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card feature-card">
        <h4>3. Fragmented Study Tools Fatigue</h4>
        <p>
          Padhai ke liye timer chahiye toh Forest app kholo, notes ke liye Notion, doubts ke liye ChatGPT, group study ke liye Zoom, aur drawing ke liye Paint. 5 alag apps use karne me student ka context switch hota hai aur mental fatigue increase ho jata hai.
        </p>
      </div>
      <div class="card feature-card-green">
        <h4>4. Isolation, Burnout & No Safety Net</h4>
        <p>
          Self-study me jab student kisi tough topic ya math problem me atak jata hai, toh frustration aati hai. Koi instant human/AI guidance nahi milti. Emergency ya severe stress ke waqt mentor ko instantly reach karne ka koi single-click safety emergency alert system nahi tha.
        </p>
      </div>
    </div>

    <h2>💡 EducoLink Ka Solution: Dual-Sided Ecosystem</h2>
    <p>
      EducoLink in saari problems ko ek <strong>Unified Study Operating System</strong> se solve karta hai. Isme do user roles ka perfect synchronization hai:
    </p>

    <table>
      <thead>
        <tr>
          <th style="width: 20%;">User Role</th>
          <th style="width: 38%;">Unki Daily Problem</th>
          <th style="width: 42%;">EducoLink Kaise Solve Karta Hai?</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Learner</strong><br><small>(Student)</small></td>
          <td>Focus loose hona, difficult syllabus me roadmap na milna, boring lectures, doubt clearance me delay.</td>
          <td><strong>Smart Workspace</strong> jo study sites ko lock karta hai, <strong>Air Whiteboard</strong> gesture drawing, <strong>Alex AI Tutor</strong> voice tutor, aur <strong>BreakZone</strong> recharge games.</td>
        </tr>
        <tr>
          <td><strong>Wellwisher</strong><br><small>(Parent / Mentor)</small></td>
          <td>Zero visibility, doubt ki student time waste kar raha hai, progress check karne ka koi authentic proof na hona.</td>
          <td><strong>Live Control Tower</strong> dashboard, real-time presence sync, task assignment with <strong>AI automated proof review</strong>, remote PIN focus lock, aur <strong>Instant Twilio SOS Call</strong>.</td>
        </tr>
      </tbody>
    </table>

    <div class="callout success">
      <div class="callout-title">🎯 Core Philosophy: Non-Toxic Accountability</div>
      <p class="callout-body">
        EducoLink student ko spy nahi karta (koi creepy webcam recording ya keylogger nahi hai). Instead, yeh <em>Consent-Based Focus Protection</em> deta hai. Student khud target set karta hai, security PIN lagata hai, aur parent ko aggregated focus minutes aur completed tasks ki genuine report milti hai.
      </p>
    </div>
  </div>

  <!-- PAGE 3: SYSTEM ARCHITECTURE & OVERALL WORKFLOW -->
  <div class="page">
    <h1><span class="page-number-tag">02</span> System Architecture & Core Workflow</h1>
    
    <p>
      EducoLink ek modern <strong>Distributed Client-Server & Agent Architecture</strong> follow karta hai. Isme frontend, backend, browser extension, aur background AI services seamless communicate karte hain:
    </p>

    <h2>🏗️ High-Level Technical Architecture Flow</h2>
    <pre><code>┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   FRONTEND (React 19 + Vite)                           │
│  [Smart Workspace]  [Alex AI Avatar]  [Air Whiteboard]  [Study Room]  [Wellwisher Tower]│
└────────────┬─────────────────────────────┬───────────────────────────────┬─────────────┘
             │ (WebRTC Audio/Data)         │ (Socket.IO Events)            │ (REST API)
             ▼                             ▼                               ▼
┌─────────────────────────┐  ┌──────────────────────────────┐  ┌─────────────────────────┐
│   LIVEKIT / WEBRTC      │  │    NODE.JS + EXPRESS API     │  │   TWILIO / RAZORPAY     │
│ Realtime Audio Streaming│  │   Authentication & Routes    │  │ Voice Phone Call Alerts │
│ Data Channel Sync       │  │ Socket.IO Presence Manager   │  │ HMAC Payment Webhooks   │
└────────────┬────────────┘  └─────────────┬────────────────┘  └─────────────────────────┘
             │                             │
             ▼                             ├─────────────────────────────────────────────┐
┌─────────────────────────┐                ▼                                             ▼
│  PYTHON LIVEKIT AGENT   │  ┌──────────────────────────────┐  ┌─────────────────────────┐
│ Alex Voice Tutor & VAD  │  │   AI ENGINE (@google/genai)  │  │   DUAL-STORE DATABASE   │
│ Tool Calling Whiteboard │  │ Gemini 1.5 Flash Syllabus,   │  │ MongoDB Cloud Database  │
└─────────────────────────┘  │ Roadmap, Quizzes, Mindmaps   │  │ OR Local db.json Flat DB│
                             └──────────────────────────────┘  └─────────────────────────┘</code></pre>

    <h2>🔄 End-to-End User Flow (Step-by-Step Kaise Kaam Karta Hai?)</h2>
    <ol>
      <li>
        <strong>User Onboarding & Linking:</strong> Student register karta hai aur use ek unique <code>Learner Code</code> (e.g. <code>EDUCO-8X9P</code>) milta hai. Parent apne account me yeh code enter karta hai, jisse dono accounts cryptographically link ho jaate hain.
      </li>
      <li>
        <strong>Focus Session Activation:</strong> Student Smart Workspace me jata hai, target study duration (e.g. 45 mins) aur ek safety <strong>PIN</strong> set karta hai. Session start hote hi browser extension lock activate kar deta hai.
      </li>
      <li>
        <strong>Extension Enforced Guard:</strong> Student safe framed sites (Wikipedia, Desmos, Docs) me study karta hai. Agar wo naye tab me YouTube ya Instagram kholne ki koshish karega, Chrome extension request intercept karke screen block kar deta hai.
      </li>
      <li>
        <strong>Parent Presence Sync:</strong> Socket.IO server continuously check karta hai. Student active hai ya offline, yeh parent ke dashboard pe instantly flash hota hai. 4-second grace period ensure karta hai ki refresh par false alarms na aayein.
      </li>
      <li>
        <strong>Distress / SOS Call Trigger:</strong> Agar student stuck feel kare, wo 1-click <strong>SOS</strong> button dabata hai. Socket.IO parent screen ko red blink karta hai aur Twilio parent ke original phone number par direct call dial karta hai!
      </li>
    </ol>

    <div class="callout warning">
      <div class="callout-title">⚡ Zero Setup Database Fallback</div>
      <p class="callout-body">
        Development me sabse badi hurdle hoti hai heavy database install karna. EducoLink me agar <code>MONGODB_URI</code> blank hai, toh backend automatic <code>backend/data/db.json</code> file me JSON persist karta hai. Naye developers ko zero configuration onboarding milti hai!
      </p>
    </div>
  </div>

  <!-- PAGE 4: TECH STACK - FRONTEND & COMPUTER VISION -->
  <div class="page">
    <h1><span class="page-number-tag">03</span> Tools & Tech Stack: Frontend & Computer Vision</h1>
    
    <p>
      EducoLink ka frontend cutting-edge modern JavaScript ecosystem par build kiya gaya hai. Har library aur framework ko choose karne ka ek strong architectural reason hai:
    </p>

    <div class="tech-pill-container">
      <span class="tech-pill frontend">React 19</span>
      <span class="tech-pill frontend">Vite 8</span>
      <span class="tech-pill frontend">Framer Motion 12</span>
      <span class="tech-pill cv">@mediapipe/hands</span>
      <span class="tech-pill cv">@techstark/opencv-js</span>
      <span class="tech-pill frontend">Three.js</span>
      <span class="tech-pill frontend">jsPDF & pdf-lib</span>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 25%;">Tool / Library</th>
          <th style="width: 35%;">Kyu Choose Kiya? (Why This?)</th>
          <th style="width: 40%;">Project Me Kya Help Karta Hai?</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>React 19 & Vite 8</strong></td>
          <td>Sub-millisecond HMR, concurrent rendering, ultra-fast client-side routing, and zero build bloat.</td>
          <td>Complex 18+ pages single-page application ko smooth 60fps par bina lag render karta hai. Instant navigation deta hai.</td>
        </tr>
        <tr>
          <td><strong>Framer Motion 12</strong></td>
          <td>Declarative spring animations, gestures, and layout orchestrations.</td>
          <td>Claymorphism design system me physical depth deta hai: bouncy cards, sliding drawers, pulsing SOS indicators, tactile buttons.</td>
        </tr>
        <tr>
          <td><strong>@mediapipe/hands</strong><br><small>(Google Computer Vision)</small></td>
          <td>Browser me pure WebGL/WASM acceleration ke sath 21 hand 3D landmarks track karta hai.</td>
          <td><strong>Air Whiteboard:</strong> Student bina mouse ya touch screen ke, laptop webcam ke saamne hawa me ungli se notes aur diagrams draw kar sakta hai!</td>
        </tr>
        <tr>
          <td><strong>@techstark/opencv-js</strong></td>
          <td>Advanced image processing algorithms aur contour analysis in browser.</td>
          <td>Hand landmark jitter ko smooth karta hai, noise filter karta hai taaki hand drawing shaky na dikhe, aur finger pinch gesture recognize karta hai.</td>
        </tr>
        <tr>
          <td><strong>Three.js</strong></td>
          <td>Hardware-accelerated 3D graphics library via WebGL.</td>
          <td><strong>Visual Labs & 3D Avatar:</strong> Interactive science models (Atom structures, DNA helix, physics vectors) aur 3D tutor avatar ko live animate karta hai.</td>
        </tr>
        <tr>
          <td><strong>jsPDF, pdf-lib, pptxgenjs, docx, xlsx</strong></td>
          <td>Browser-level document generation without backend computation cost.</td>
          <td>Student apne AI notes, generated smartboard PDFs, aur personalized study plans ko ek click me clean printable PDF me export kar sakta hai.</td>
        </tr>
      </tbody>
    </table>

    <h2>🖐️ Technical Deep-Dive: Air Whiteboard Kaise Kaam Karta Hai?</h2>
    <div class="grid-3">
      <div class="card">
        <h4>1. Video Ingestion</h4>
        <p>Webcam stream ko HTML5 canvas me 30fps par capture karte hain using <code>requestAnimationFrame</code> aur frameBusy mutex taaki memory leak na ho.</p>
      </div>
      <div class="card">
        <h4>2. Pinch Detection</h4>
        <p>MediaPipe index finger tip (Landmark 8) aur thumb tip (Landmark 4) ke beech Euclidean distance calculate karta hai. Threshold meet hone par drawing active hoti hai.</p>
      </div>
      <div class="card">
        <h4>3. Smoothing & Sync</h4>
        <p>Coordinates ko Moving Average filter se smooth karke draw kiya jata hai aur snapshot data URL Socket.IO se study room ke baaki students ko live broadcast hoti hai.</p>
      </div>
    </div>

    <div class="callout">
      <div class="callout-title">🎨 Claymorphism CSS Architecture</div>
      <p class="callout-body">
        Frontend me 6 dedicated modular CSS stylesheets hain (<code>layout.css</code>, <code>modern.css</code>, <code>home.css</code>, <code>modules.css</code>, <code>components.css</code>, <code>animations.css</code>) jo soft inner shadows, frosted glass blur, aur tactile rounded corners ke sath aesthetic experience deti hain.
      </p>
    </div>
  </div>

  <!-- PAGE 5: TECH STACK - BACKEND, AI, REALTIME & CLOUD -->
  <div class="page">
    <h1><span class="page-number-tag">04</span> Tools & Tech Stack: Backend, AI, Realtime & Cloud</h1>
    
    <p>
      Backend architecture reliability, low-latency communication aur asynchronous processing par focus karta hai:
    </p>

    <div class="tech-pill-container">
      <span class="tech-pill backend">Node.js (ES Modules)</span>
      <span class="tech-pill backend">Express 4.21</span>
      <span class="tech-pill backend">Socket.IO 4.8</span>
      <span class="tech-pill ai">Google Gemini 1.5 Flash</span>
      <span class="tech-pill ai">LiveKit Server SDK</span>
      <span class="tech-pill backend">Twilio Voice SDK</span>
      <span class="tech-pill backend">Razorpay SDK</span>
      <span class="tech-pill backend">Multer & pdf-parse</span>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 25%;">Tool / Service</th>
          <th style="width: 35%;">Kyu Choose Kiya? (Why This?)</th>
          <th style="width: 40%;">Project Me Kya Help Karta Hai?</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Node.js & Express</strong></td>
          <td>Non-blocking asynchronous event loop, fast I/O handling, universal JavaScript syntax.</td>
          <td>Central REST API server jo authentication (JWT), file uploads, billing verification, aur data models ko handle karta hai.</td>
        </tr>
        <tr>
          <td><strong>Socket.IO</strong></td>
          <td>Automatic fallback (WebSockets to polling), rooms support, high-frequency event handling.</td>
          <td><strong>Realtime Backbone:</strong> Instant Learner presence sync, live whiteboard stroke broadcast, collaborative study room signaling, aur SOS alarm triggers.</td>
        </tr>
        <tr>
          <td><strong>@google/genai<br><small>(Google Gemini SDK)</small></strong></td>
          <td>Ultra-fast response latency, huge context window (1M+ tokens), low cost per token.</td>
          <td><strong>AI Brain:</strong> Uploaded syllabus ko analyze karna, interactive quizzes generate karna, mindmaps formulate karna, aur EducoAssist chat answer karna.</td>
        </tr>
        <tr>
          <td><strong>LiveKit Server SDK</strong></td>
          <td>WebRTC media server architecture jo reliable low-latency audio/video tracks manage karta hai.</td>
          <td>Video study rooms me peers ko connect karna aur Python Voice Agent ("Alex") ko real-time audio rooms me invite karna.</td>
        </tr>
        <tr>
          <td><strong>Twilio Voice & SMS</strong></td>
          <td>Global telecommunication infrastructure with Twilio Studio graphical call flows.</td>
          <td><strong>Emergency SOS:</strong> Student ke screen par SOS click hote hi parent ke registered mobile par actual automated phone call dial karta hai!</td>
        </tr>
        <tr>
          <td><strong>Razorpay SDK</strong></td>
          <td>India's leading payment gateway supporting UPI, Cards, NetBanking, with webhook signature security.</td>
          <td>Student ko Pro / Premium upgrade karne deta hai. Backend HMAC-SHA256 checksum verify karke subscription state activate karta hai.</td>
        </tr>
        <tr>
          <td><strong>Multer & pdf-parse</strong></td>
          <td>In-memory file stream buffer handling and binary PDF text extraction.</td>
          <td>Students ke 50+ pages ke school syllabus ya notes PDF ko upload hote hi raw text me convert karta hai taaki Gemini AI use instantly parse kar sake.</td>
        </tr>
      </tbody>
    </table>

    <h2>🔒 Security & Python LiveKit Realtime Voice Agent</h2>
    <div class="grid-2">
      <div class="card">
        <h4>JWT & HMAC Security</h4>
        <p>Bcrypt hashing se passwords securely store hote hain. User role (<code>learner</code> vs <code>wellwisher</code>) enforce hota hai. Razorpay checkout me <code>crypto.createHmac('sha256')</code> verify hota hai.</p>
      </div>
      <div class="card">
        <h4>Python Voice Agent (agent.py)</h4>
        <p>LiveKit Agents + OpenAI/Gemini Realtime API. Server VAD (Voice Activity Detection) se student mid-speech "Alex" bolke interrupt kar sakta hai, aur tool calling se whiteboard live update hota hai.</p>
      </div>
    </div>
  </div>

  <!-- PAGE 6: CHROME EXTENSION & SMART WORKSPACE MAGIC -->
  <div class="page">
    <h1><span class="page-number-tag">05</span> Chrome Extension & Smart Workspace Magic</h1>
    
    <p>
      EducoLink ka sabse technically sophisticated module iska <strong>Chrome Companion Extension (Manifest V3)</strong> hai jo browser-level restrictions ko ethically bypass karta hai:
    </p>

    <h2>🚨 The Technical Challenge: Iframe Security & Frame-Busting</h2>
    <p>
      Smart Workspace ka goal hai educational sites (Wikipedia, Desmos) ko iframe me lock karna. Par websites do security blockages lagati hain:
    </p>
    <ul>
      <li><strong>Response Headers:</strong> <code>X-Frame-Options: SAMEORIGIN</code> aur CSP <code>frame-ancestors 'none'</code> iframe render block karte hain.</li>
      <li><strong>JavaScript Frame-Busters:</strong> Sites code run karti hain: <code>if (window.top !== window.self) window.top.location = window.self.location;</code> jo pura parent window tod deta hai.</li>
    </ul>

    <h2>💡 Engineering Solution: Header Stripping & Frame Patching</h2>
    <div class="grid-2">
      <div class="card feature-card">
        <h4>1. DeclarativeNetRequest Rule</h4>
        <p>Background worker sub_frame requests se <code>X-Frame-Options</code> aur CSP headers strip karta hai, aur <code>Sec-Fetch-Dest: document</code> disguise karta hai.</p>
      </div>
      <div class="card feature-card-green">
        <h4>2. JavaScript Frame-Bust Bypass</h4>
        <p><code>iframe-patch.js</code> script <code>MAIN</code> world me document_start par inject hoke <code>window.top</code> ko self bana deta hai jisse site normal treat karti hai.</p>
      </div>
    </div>

    <pre><code>// Browser Extension Dynamic Header Stripping Rule (background.js)
chrome.declarativeNetRequest.updateDynamicRules({
  removeRuleIds: [1001, 1002],
  addRules: [{
    id: 1001, priority: 1,
    action: {
      type: 'modifyHeaders',
      responseHeaders: [
        { header: 'X-Frame-Options', operation: 'remove' },
        { header: 'Content-Security-Policy', operation: 'remove' }
      ]
    },
    condition: { resourceTypes: ['sub_frame'] }
  }]
});</code></pre>

    <pre><code>// iframe-patch.js: Injected at document_start in MAIN world
(function () {
  if (window === window.top) return; // Only patch child iframes
  const noop = () => window;
  try { Object.defineProperty(window, 'top', { get: noop, configurable: true }); } catch (_) {}
  try { Object.defineProperty(window, 'parent', { get: noop, configurable: true }); } catch (_) {}
})();</code></pre>

    <h2>🚫 Distraction Tab Interception & Redirect Guard</h2>
    <ul>
      <li>Focus session start hote hi, Chrome extension active tabs ko monitor karta hai.</li>
      <li>Agar student unauthorized distracting tab (Instagram, YouTube, Gaming) open karta hai, <code>content.js</code> script page par full-screen <strong>"Blocked by EducoLink"</strong> warning overlay inject karta hai aur mandatory <strong>"Return to Study"</strong> redirect deta hai.</li>
      <li>Session early exit karne ke liye student ko Smart Workspace me security PIN dalna padta hai!</li>
    </ul>
  </div>

  <!-- PAGE 7: CORE MODULES WALKTHROUGH -->
  <div class="page">
    <h1><span class="page-number-tag">06</span> Core Application Modules Walkthrough</h1>
    
    <p>
      EducoLink ka frontend 8 high-impact learning modules me partitioned hai jo ek complete student workflow cover karte hain:
    </p>

    <div class="grid-2">
      <div class="card feature-card">
        <h4>1. Smart Workspace & PIN Shield</h4>
        <p>
          Student ke selected study bookmarks (Wikipedia, Desmos, PhET) ko unified distraction-free view deta hai. Focus timer chalta hai aur early exit ke liye safety PIN mandatory hota hai.
        </p>
      </div>
      <div class="card feature-card-green">
        <h4>2. Alex AI Voice Avatar (<code>AvatarChat.jsx</code>)</h4>
        <p>
          Interactive cartoon & 3D avatar jo live WebRTC microphone streaming par baat karta hai. Colloquial Hinglish understanding, mid-speech interruption ("Alex"), aur real-time digital blackboard.
        </p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card feature-card-amber">
        <h4>3. Study Planner & AI Roadmap Architect</h4>
        <p>
          Syllabus PDF upload karte hi AI exam target date ke hisaab se 4-week structured milestone roadmap banata hai. Isme Theory vs Practice slots aur missed day rebalancing feature included hai.
        </p>
      </div>
      <div class="card feature-card">
        <h4>4. Visual Labs & Mindmap Generator</h4>
        <p>
          Science aur Math concepts ko visually samajhne ke liye Three.js 3D simulations. Saath hi syllabus topic se interactive SVG Flowcharts aur Mindmaps generate karta hai with SVG/PDF export.
        </p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card feature-card-green">
        <h4>5. Collaborative Study Room (<code>StudyRoom.jsx</code>)</h4>
        <p>
          Virtual study group jahan peer students video/audio se study karte hain. WebRTC mesh signaling, screen share, hand raise, live chat aur shared code snippets repository built-in hai.
        </p>
      </div>
      <div class="card feature-card">
        <h4>6. NotesHub & PDF Intelligence</h4>
        <p>
          Student ke lecture notes aur school PDFs ka centralized cloud storage. <code>pdf-parse</code> se automatic key concepts, revision definition flashcards aur MCQ practice tests generate hote hain.
        </p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card feature-card-amber">
        <h4>7. LectureZone (<code>LectureZone.jsx</code>)</h4>
        <p>
          Curated YouTube video lectures without YouTube comments and distracting algorithm rabbit holes. Video ke saath synchronized markdown note-taking aur AI transcript generation available hai.
        </p>
      </div>
      <div class="card feature-card-green">
        <h4>8. BreakZone (<code>BreakZone.jsx</code>)</h4>
        <p>
          Study burnout avoid karne ke liye healthy pomodoro recharge hub: Cyber Snake Arcade, 2048 Fusion, Brick Breaker, Pranayama guided breathing sanctuary, Ambient rain soundscapes, aur Lofi beats jukebox!
        </p>
      </div>
    </div>

    <div class="callout success">
      <div class="callout-title">🎵 Built-In Study Music Engine</div>
      <p class="callout-body">
        EducoLink backend me <code>youtube-music-api</code> aur <code>yt-search</code> integration hai jo study ke dauran background ambient lofi tracks stream karta hai bina kisi external ads ya distractions ke.
      </p>
    </div>
  </div>

  <!-- PAGE 8: WELLWISHER CONTROL TOWER & EMERGENCY SOS -->
  <div class="page">
    <h1><span class="page-number-tag">07</span> Wellwisher Control Tower & Twilio SOS</h1>
    
    <p>
      EducoLink ka parental control system traditional surveillance apps jaisa intrusive nahi hai; yeh ek <strong>Collaborative Mentorship Dashboard</strong> hai jo transparency aur emergency safety provide karta hai:
    </p>

    <h2>📡 Real-Time Presence & Session Tracking</h2>
    <p>
      Jab bhi student computer on karke EducoLink kholta hai, Socket.IO server instant notification bhejta hai:
    </p>
    <ul>
      <li><strong>Live Status Indicators:</strong> Green badge ("Online Studying") ya Grey badge ("Offline").</li>
      <li><strong>Tab Close Grace Period:</strong> Agar student tab refresh karta hai, Socket.IO 4 seconds wait karta hai taaki unnecessary alert spam na ho. Uske baad hi session duration log persist hota hai.</li>
      <li><strong>Focus History Analytics:</strong> Total study minutes, completed task percentage, aur daily streak count real-time calculate hoti hai.</li>
    </ul>

    <h2>🤖 Task Assignment with Automated AI Proof Review</h2>
    <p>
      Parent apne dashboard se student ko target task assign kar sakta hai. Student jab solution upload karta hai, backend intelligent validation run karta hai:
    </p>

    <div class="callout">
      <div class="callout-title">🔍 Algorithm Behind Automated AI Task Review (learner.routes.js)</div>
      <p class="callout-body">
        <code>buildAiReview()</code> function task title ke keywords extract karta hai, student ke submitted notes aur uploaded proof files ke count ko weightage deta hai:
        <br>
        <code>Score = (KeywordCoverage * 70%) + (ProofFileCount / 2 * 30%)</code>
        <br>
        Score &ge; 65 hone par status <strong>"Likely Complete"</strong> mark hota hai, aur &ge; 35 par <strong>"Needs Review"</strong>. Isse parent ka manual review time 90% bachta hai!
      </p>
    </div>

    <h2>🚨 Emergency SOS & Twilio Studio Call Routing</h2>
    <div class="grid-2">
      <div class="card feature-card-red">
        <h4>1. Socket Visual Siren</h4>
        <p>Parent dashboard par flashing red border chime bajti hai with student's exact message (e.g. <em>"Papa mujhe is physics question me help chahiye!"</em>).</p>
      </div>
      <div class="card feature-card">
        <h4>2. Twilio Automated Phone Call</h4>
        <p>Backend <code>/api/calls/initiate</code> trigger karta hai jo Twilio Studio Flow run karta hai. Parent ke phone pe actual ringing call aati hai with TTS playback!</p>
      </div>
    </div>

    <pre><code>// Outbound Twilio Studio Flow Call Execution (calls.routes.js)
const client = getTwilioClient();
const execution = await client.studio.v2
  .flows(process.env.TWILIO_FLOW_SID)
  .executions.create({
    to: formattedParentPhoneNumber,
    from: process.env.TWILIO_PHONE_NUMBER,
  });</code></pre>
  </div>

  <!-- PAGE 9: LOCAL SETUP & EXECUTION GUIDE -->
  <div class="page">
    <h1><span class="page-number-tag">08</span> Local Setup & Step-by-Step Run Guide</h1>
    
    <p>
      EducoLink ko locally run karne ke liye architecture ko complete zero-friction banaya gaya hai. Niche diye gaye steps se project 2 minute me boot ho jata hai:
    </p>

    <h2>⚙️ Prerequisites</h2>
    <p>Make sure aapke system me <strong>Node.js (v18 ya higher)</strong> aur <strong>Google Chrome</strong> installed hain.</p>

    <h2>🚀 Step-by-Step Terminal Execution</h2>

    <div class="card" style="margin-bottom: 0.55rem;">
      <h4><span class="step-num">1</span> Terminal 1: Backend Setup (The Brain)</h4>
      <pre><code>cd backend
npm install
cp .env.example .env
# Edit .env file: PORT=5001, JWT_SECRET=session_key, GROK_API_KEY=your_gemini_api_key
npm run dev
# Server running at: http://localhost:5001 (auto fallback to backend/data/db.json!)</code></pre>
    </div>

    <div class="card" style="margin-bottom: 0.55rem;">
      <h4><span class="step-num">2</span> Terminal 2: Frontend Setup (The User Interface)</h4>
      <pre><code>cd frontend
npm install
cp .env.example .env
# Ensure: VITE_API_BASE_URL=http://localhost:5001
npm run dev
# Open browser at: http://localhost:5173</code></pre>
    </div>

    <div class="card" style="margin-bottom: 0.55rem;">
      <h4><span class="step-num">3</span> Chrome Browser Extension Setup (Focus Enforcer)</h4>
      <ol style="margin-bottom: 0; font-size: 0.78rem;">
        <li>Google Chrome me <code>chrome://extensions/</code> open karein.</li>
        <li>Top-right corner me <strong>Developer mode</strong> toggle ko ON karein.</li>
        <li>Top-left corner me <strong>Load unpacked</strong> button dabayein aur project root se <code>browser-extension</code> select karein.</li>
      </ol>
    </div>

    <h2>🧪 Developer Quick-Test & Bypass Features</h2>
    <ul>
      <li><strong>Instant Free Premium Unlock:</strong> Razorpay setup ke bina premium features test karne ke liye <code>http://localhost:5173/premium</code> par jayein aur developer bypass button dabayein jo <code>/api/billing/dev-upgrade</code> call karke instant Pro access activate karta hai.</li>
      <li><strong>Database Reset:</strong> Mock data ko fresh state par lane ke liye simply <code>backend/data/db.json</code> file delete kar dein; backend automatic blank schema generate kar lega.</li>
    </ul>

    <div class="callout success">
      <div class="callout-title">☁️ Production Deployment Ready</div>
      <p class="callout-body">
        Cloud deployment ke liye backend <strong>Render</strong> blueprint (<code>render.yaml</code>) ke sath ready hai, aur frontend <strong>Vercel</strong> (<code>vercel.json</code>) ke sath configured hai!
      </p>
    </div>
  </div>

  <!-- PAGE 10: INTERVIEW MASTER PITCH & TECHNICAL Q&A (PROFESSIONAL ENGLISH) -->
  <div class="page">
    <h1><span class="page-number-tag">09</span> Professional Interview Pitch & Technical Q&A</h1>
    
    <p>
      Use this final page to articulate the vision, architecture, and engineering depth of <strong>EducoLink</strong> during behavioral and technical interview rounds:
    </p>

    <!-- 60-Second Elevator Pitch -->
    <div class="interview-highlight-box">
      <h3>🎙️ 60-Second Elevator Pitch (For HR / Hiring Managers)</h3>
      <p>
        "EducoLink is an interactive study operating system engineered to eliminate student digital distraction while restoring parental trust through real-time mentorship transparency. On the student side, it features an intelligent Chrome-sandboxed workspace that prevents algorithmic rabbit holes, a touch-free Air Whiteboard powered by in-browser computer vision, and an adaptive multi-modal AI companion named Alex that explains concepts conversationally while drawing chalkboard diagrams via WebRTC. On the parent side, it provides a real-time oversight tower that syncs student focus sessions via WebSockets, verifies task submissions using automated AI keyword heuristics, and connects directly to parents' physical mobile phones through automated Twilio SOS voice calls when students feel overwhelmed. I built it end-to-end using React 19, Node.js, Socket.IO, Google Gemini, and Manifest V3 browser extension architecture."
      </p>
    </div>

    <!-- Technical Architecture Pitch -->
    <div class="card feature-card" style="margin-bottom: 0.6rem;">
      <h4>⚙️ Deep Technical Architecture Pitch (For Tech Leads / Senior Engineers)</h4>
      <p style="font-size: 0.77rem; line-height: 1.42;">
        "Architecturally, EducoLink is a distributed system solving complex cross-origin browser constraints. To embed study resources like Wikipedia without navigating away, we built a Chrome Extension (Manifest V3) using <code>declarativeNetRequest</code> to strip <code>X-Frame-Options</code> and CSP headers on sub-frame requests, paired with a MAIN-world injected script that neutralizes JavaScript frame-busting checks by intercepting <code>window.top</code>. For real-time state, we implemented a Socket.IO event mesh handling multi-room whiteboard streaming, WebRTC signaling, and learner presence heartbeats with a 4-second debounce grace period. Our Air Whiteboard executes 30fps hand gesture tracking using Google MediaPipe and OpenCV.js WASM directly in the client to avoid server GPU costs. On the persistence layer, we implemented an abstraction that dynamically toggles between MongoDB in production and an atomic flat-JSON store locally, ensuring frictionless developer onboarding."
      </p>
    </div>

    <!-- 3 Key Challenges -->
    <h2>🏆 Top 3 Engineering Challenges & Solutions</h2>
    <div class="grid-3">
      <div class="card">
        <h4>1. Iframe Frame-Busters</h4>
        <p style="font-size: 0.74rem;"><strong>Challenge:</strong> Educational sites crash when framed.<br><strong>Solution:</strong> Injected <code>iframe-patch.js</code> redefining <code>window.top</code> to self, deceiving third-party security scripts into behaving normally.</p>
      </div>
      <div class="card">
        <h4>2. Computer Vision Latency</h4>
        <p style="font-size: 0.74rem;"><strong>Challenge:</strong> Hand tracking caused UI freeze.<br><strong>Solution:</strong> Offloaded landmark parsing to WebGL acceleration, used Euclidean pinch thresholds, and smoothed jitter with OpenCV moving-average filters.</p>
      </div>
      <div class="card">
        <h4>3. Voice Interruptibility</h4>
        <p style="font-size: 0.74rem;"><strong>Challenge:</strong> AI tutors sound like chatbots.<br><strong>Solution:</strong> Built Python LiveKit Agent with Server VAD (Voice Activity Detection), allowing natural barge-in interrupts when student speaks "Alex".</p>
      </div>
    </div>

    <!-- Rapid Fire Q&A -->
    <h2>❓ Top Interview Follow-Up Questions & Quick Answers</h2>
    <table>
      <thead>
        <tr>
          <th style="width: 32%;">Expected Question</th>
          <th style="width: 68%;">How to Answer (Word-for-Word Guide)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Why not just use Forest or Google Classroom?</strong></td>
          <td>"Forest only provides a timer; it doesn't solve iframe sandboxing, live doubt clearance, or air whiteboard drawing. Classroom is an assignment repository, not an active focus environment. EducoLink combines focus enforcement, AI tutoring, and parental safety net in one unified platform."</td>
        </tr>
        <tr>
          <td><strong>How do you ensure user privacy with parental monitoring?</strong></td>
          <td>"EducoLink strictly avoids spyware tactics like keylogging or continuous camera surveillance. We only sync macro study state—focus time elapsed, task completion milestones, and user-initiated SOS triggers—fostering consent-based transparency rather than micromanagement."</td>
        </tr>
        <tr>
          <td><strong>Why did you choose Google Gemini 1.5 Flash?</strong></td>
          <td>"Gemini 1.5 Flash offers superior sub-second inference speeds and a massive 1-million-token context window. This allowed us to upload 50-page syllabus documents and instantly extract structured weekly roadmaps and practice quizzes without chunking or timeouts."</td>
        </tr>
      </tbody>
    </table>
  </div>

</body>
</html>
`;

async function generateDocumentationPDF() {
  const outputPath = path.resolve('/Users/shubsaurav/Documents/EDUCOLINK/EducoLink_Complete_Project_Guide_Hinglish.pdf');
  console.log('🚀 Starting EducoLink Master PDF Generation (Target: EXACTLY 10 Pages)...');
  
  try {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    console.log('📄 Rendering HTML content...');
    await page.setContent(htmlContent, {
      waitUntil: ['load', 'networkidle0'],
      timeout: 60000
    });

    console.log('🖨️ Generating print PDF with header/footer...');
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '1.2cm',
        bottom: '1.2cm',
        left: '1.2cm',
        right: '1.2cm'
      },
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="font-size: 8px; font-family: 'Inter', sans-serif; color: #94a3b8; width: 100%; padding: 0 25px; display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px;">
          <span><strong>EducoLink</strong> &mdash; Master Technical Blueprint & Project Guide</span>
          <span>Interactive Study OS</span>
        </div>
      `,
      footerTemplate: `
        <div style="font-size: 8px; font-family: 'Inter', sans-serif; color: #94a3b8; width: 100%; padding: 0 25px; display: flex; justify-content: space-between; border-top: 1px solid #f1f5f9; padding-top: 4px;">
          <span>Confidential &bull; Prepared by Shubham Saurav</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `
    });

    await browser.close();

    // Verify page count using pdf-lib
    const buf = fs.readFileSync(outputPath);
    const doc = await PDFDocument.load(buf);
    const count = doc.getPageCount();
    console.log(`✅ PDF successfully generated at: ${outputPath}`);
    console.log(`📄 Verified Total Page Count: ${count}`);
    
    if (count === 10) {
      console.log('🎉 PERFECT! Exactly 10 beautifully formatted pages.');
    } else {
      console.log(`⚠️ Note: Page count is ${count}`);
    }
  } catch (err) {
    console.error('❌ Failed to generate PDF:', err);
    process.exit(1);
  }
}

generateDocumentationPDF();
