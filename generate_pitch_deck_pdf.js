import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read EducoLink logo as base64
const logoPath = path.join(__dirname, 'frontend/public/Educolink logo.png');
const logoBase64 = fs.existsSync(logoPath) ? fs.readFileSync(logoPath).toString('base64') : '';
const logoDataUri = logoBase64 ? `data:image/png;base64,${logoBase64}` : '';

const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>EducoLink - Pitch Deck</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

    :root {
      --primary: #574db3;
      --primary-dark: #4a40a6;
      --primary-light: #f5f0ff;
      --primary-container: #9c93fe;
      --secondary: #00685a;
      --secondary-light: #c1fff1;
      --dark: #0f172a;
      --dark-card: #1e293b;
      --surface: #f3f7fb;
      --surface-card: #ffffff;
      --border: #e2e8f0;
      --text: #2a2f32;
      --text-muted: #575c60;
      --accent: #864a4b;
    }

    * {
      box-sizing: border-box;
    }

    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: var(--text);
      line-height: 1.6;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      font-size: 13.5px;
    }

    @page {
      size: A4;
      margin: 1.8cm 1.5cm 1.8cm 1.5cm;
    }

    .page {
      page-break-after: always;
      position: relative;
      height: 25.8cm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    .page:last-child {
      page-break-after: avoid !important;
    }

    /* Cover Page */
    .cover-container {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid rgba(87, 77, 179, 0.18);
      border-radius: 20px;
      padding: 3rem 2.8rem;
      background: 
        radial-gradient(circle at 90% 10%, rgba(156, 147, 254, 0.12) 0%, transparent 50%),
        radial-gradient(circle at 10% 90%, rgba(0, 104, 90, 0.08) 0%, transparent 50%),
        linear-gradient(180deg, #ffffff 0%, #fafcff 60%, #f4f7fc 100%);
      box-shadow: 0 10px 30px -10px rgba(87, 77, 179, 0.1);
    }

    .cover-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .brand-logo-img {
      height: 48px;
      object-fit: contain;
    }

    .badge {
      display: inline-block;
      background-color: var(--primary);
      color: #ffffff;
      padding: 0.4rem 1rem;
      border-radius: 9999px;
      font-weight: 700;
      font-size: 0.75rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      box-shadow: 0 4px 12px rgba(87, 77, 179, 0.25);
    }

    .cover-title {
      font-family: 'Outfit', sans-serif;
      font-size: 3.8rem;
      font-weight: 800;
      color: var(--dark);
      margin: 0;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }

    .cover-title span {
      color: var(--primary);
    }

    .cover-subtitle {
      font-family: 'Outfit', sans-serif;
      font-size: 1.45rem;
      font-weight: 600;
      color: var(--secondary);
      margin: 0.8rem 0 1.2rem 0;
      line-height: 1.35;
    }

    .cover-description {
      font-size: 1.05rem;
      color: var(--text-muted);
      line-height: 1.6;
      max-width: 90%;
      margin: 0 0 2rem 0;
    }

    .cover-divider {
      width: 80px;
      height: 5px;
      background: linear-gradient(90deg, var(--primary), var(--secondary));
      border-radius: 99px;
      margin-bottom: 1.8rem;
    }

    .cover-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
      border-top: 1px solid rgba(87, 77, 179, 0.15);
      padding-top: 1.8rem;
    }

    .meta-label {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--primary);
      letter-spacing: 0.06em;
      margin-bottom: 0.2rem;
    }

    .meta-value {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--dark);
    }

    /* Inner Pages Header */
    .page-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid rgba(87, 77, 179, 0.15);
      padding-bottom: 0.6rem;
      margin-bottom: 1.4rem;
    }

    .header-logo-wrap {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }

    .header-mini-logo {
      height: 28px;
      object-fit: contain;
    }

    .header-brand-name {
      font-family: 'Outfit', sans-serif;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--dark);
    }

    .header-brand-name span {
      color: var(--primary);
    }

    .header-category-tag {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--secondary);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* Section Headings */
    h1 {
      font-family: 'Outfit', sans-serif;
      font-size: 1.85rem;
      color: var(--dark);
      font-weight: 700;
      margin-top: 0;
      margin-bottom: 0.8rem;
      letter-spacing: -0.01em;
    }

    h2 {
      font-family: 'Outfit', sans-serif;
      font-size: 1.15rem;
      color: var(--primary-dark);
      font-weight: 700;
      margin-top: 1.3rem;
      margin-bottom: 0.5rem;
    }

    p {
      margin-top: 0;
      margin-bottom: 0.85rem;
      line-height: 1.6;
    }

    ul, ol {
      margin-top: 0;
      margin-bottom: 1rem;
      padding-left: 1.4rem;
    }

    li {
      margin-bottom: 0.4rem;
    }

    /* Cards & Grids (EducoLink Theme) */
    .card-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      margin-bottom: 1.2rem;
    }

    .info-card {
      background: #ffffff;
      border: 1px solid rgba(87, 77, 179, 0.12);
      border-radius: 12px;
      padding: 1.1rem;
      box-shadow: 0 4px 14px -2px rgba(15, 23, 42, 0.04);
    }

    .info-card.highlight {
      border-left: 4px solid var(--primary);
      background: linear-gradient(180deg, #fafcff 0%, #f4f7fc 100%);
    }

    .info-card.secondary-highlight {
      border-left: 4px solid var(--secondary);
      background: linear-gradient(180deg, #f0fdfa 0%, #f4f7fc 100%);
    }

    .info-card h3 {
      font-family: 'Outfit', sans-serif;
      font-size: 0.98rem;
      font-weight: 700;
      color: var(--dark);
      margin: 0 0 0.35rem 0;
    }

    .info-card p {
      font-size: 0.86rem;
      color: var(--text-muted);
      margin: 0;
      line-height: 1.55;
    }

    .callout {
      border-left: 4px solid var(--primary);
      background: #f5f0ff;
      border: 1px solid rgba(87, 77, 179, 0.15);
      border-left: 4px solid var(--primary);
      padding: 0.9rem 1.2rem;
      border-radius: 0 10px 10px 0;
      margin-bottom: 1.2rem;
    }

    .callout-title {
      font-weight: 700;
      font-size: 0.92rem;
      color: var(--primary-dark);
      margin-bottom: 0.3rem;
    }

    .callout-body {
      font-size: 0.88rem;
      color: #334155;
      margin: 0;
      line-height: 1.55;
    }

    .timeline-item {
      display: flex;
      gap: 1rem;
      margin-bottom: 0.85rem;
      background: #ffffff;
      border: 1px solid rgba(87, 77, 179, 0.1);
      border-radius: 10px;
      padding: 0.75rem 1rem;
    }

    .timeline-marker {
      min-width: 85px;
      font-weight: 700;
      color: var(--primary);
      font-size: 0.82rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .timeline-content {
      font-size: 0.86rem;
      color: #334155;
    }

    .footer-bar {
      border-top: 1px solid rgba(87, 77, 179, 0.15);
      padding-top: 0.6rem;
      display: flex;
      justify-content: space-between;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: auto;
    }
  </style>
</head>
<body>

  <!-- PAGE 1: COVER -->
  <div class="page">
    <div class="cover-container">
      <div class="cover-header">
        ${logoDataUri ? `<img src="${logoDataUri}" alt="EducoLink Logo" class="brand-logo-img" />` : '<span style="font-size: 1.8rem; font-weight: 800; color: #574db3;">EducoLink</span>'}
        <span class="badge">Official Pitch Deck</span>
      </div>
      <div>
        <div class="cover-divider"></div>
        <h1 class="cover-title">Educo<span>Link</span></h1>
        <p class="cover-subtitle">Where Uninterrupted Learning Meets Real-Time Family Peace of Mind</p>
        <p class="cover-description">
          A voice-first study sanctuary and parental accountability platform for students and families in India. Eliminates digital distractions with tamper-proof focus locks, conversational voice tutoring, and instant telephonic emergency response.
        </p>
      </div>
      <div class="cover-grid">
        <div>
          <div class="meta-label">Primary Category</div>
          <div class="meta-value">EdTech, Voice-First AI & Digital Wellness</div>
          <div class="meta-label" style="margin-top: 0.8rem;">Target Audience</div>
          <div class="meta-value">Tier-2/3 Indian Students (Grades 6–12) & Vernacular Parents</div>
        </div>
        <div>
          <div class="meta-label">GitHub Repository</div>
          <div class="meta-value">github.com/ShubSaurav/Educolink</div>
          <div class="meta-label" style="margin-top: 0.8rem;">Evaluation Track</div>
          <div class="meta-value">Voice-First Products for India · 2026</div>
        </div>
      </div>
    </div>
  </div>

  <!-- PAGE 2: THE PROBLEM -->
  <div class="page">
    <div>
      <div class="page-header">
        <div class="header-logo-wrap">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="EducoLink" class="header-mini-logo" />` : ''}
          <span class="header-brand-name">Educo<span>Link</span></span>
        </div>
        <span class="header-category-tag">Problem Statement</span>
      </div>

      <h1>1. The Problem</h1>
      <p>
        In India, digital learning has created an acute, unresolved crisis for over 150 million students and their families:
      </p>

      <div class="card-grid">
        <div class="info-card highlight">
          <h3>The Coaching & Affordability Void</h3>
          <p>
            Private coaching centers in India charge between 30,000 to 1,50,000 rupees annually per child. For middle- and lower-middle-class households, this is financially unsustainable. In Tier-2, Tier-3 cities, and villages, safe physical tuition centers simply do not exist within reachable distance.
          </p>
        </div>
        <div class="info-card highlight">
          <h3>The Digital Addiction Trap</h3>
          <p>
            World-class educational resources exist freely online (NCERT, Wikipedia, YouTube lectures), but parents are terrified to hand internet devices to children. Open screens rapidly devolve into reels, gaming, and unmonitored chatting, sparking daily household conflict.
          </p>
        </div>
      </div>

      <div class="card-grid">
        <div class="info-card secondary-highlight">
          <h3>Academic Isolation at Night</h3>
          <p>
            When students get stuck on complex physics formulas or math theorems during evening self-study, vernacular parents cannot help. Typing math formulas on virtual keyboards breaks study flow, leading students to abandon their notebooks in frustration.
          </p>
        </div>
        <div class="info-card secondary-highlight">
          <h3>Emergency Disconnect</h3>
          <p>
            During severe academic anxiety, deadline panic, or sudden illness, students have no instant, hands-free method to reach their busy working parents. Text messages get buried in muted notification trays.
          </p>
        </div>
      </div>

      <div class="callout">
        <div class="callout-title">The Fundamental Dilemma</div>
        <div class="callout-body">
          Indian parents are caught in a painful choice: either withhold digital devices and hinder their child's academic future, or hand over an open device and risk complete digital distraction.
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>EducoLink · Pitch Deck</span>
      <span>Page 2 of 5</span>
    </div>
  </div>

  <!-- PAGE 3: YOUR USERS -->
  <div class="page">
    <div>
      <div class="page-header">
        <div class="header-logo-wrap">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="EducoLink" class="header-mini-logo" />` : ''}
          <span class="header-brand-name">Educo<span>Link</span></span>
        </div>
        <span class="header-category-tag">User Personas & Demographics</span>
      </div>

      <h1>2. Your Users</h1>
      <p>
        EducoLink serves a deeply symbiotic, dual-sided user ecosystem across semi-urban and non-metro India:
      </p>

      <h2>User Persona 1: The Learner (The Student)</h2>
      <ul>
        <li><strong>Demographics:</strong> School students in Grades 6 through 12 and competitive entrance exam aspirants (JEE, NEET, CUET, State Boards) in Tier-2, Tier-3 cities and towns.</li>
        <li><strong>Setting:</strong> Self-studying at home at a desk or bedroom during peak evening hours (4:00 PM to 10:30 PM), often using a shared family computer or budget laptop.</li>
        <li><strong>Language & Speech:</strong> Code-mixed <strong>Hinglish</strong> (Hindi blended with English textbook terminology like "formula", "recoil", "momentum") and regional dialects with native Indian accents. They think aloud and prefer conversational explanations over dense text.</li>
        <li><strong>Core Need:</strong> A dedicated, distraction-free environment that prevents algorithmic temptation and answers complex academic doubts aloud without requiring them to put down their pen.</li>
      </ul>

      <h2>User Persona 2: The Wellwisher (The Parent / Guardian)</h2>
      <ul>
        <li><strong>Demographics:</strong> Working-class, middle-class parents with modest digital literacy who often speak only regional mother tongues (Hindi, Marathi, Telugu, Bengali).</li>
        <li><strong>Setting:</strong> At their workplace, shop, or busy at home, worried whether their child is genuinely studying or wasting time on their screen.</li>
        <li><strong>Pain Point:</strong> Cannot decipher English school portals, feel alienated by complex digital dashboards, and lack the educational background to teach high-school math or science.</li>
        <li><strong>Core Need:</strong> Total peace of mind: knowing the child's screen is locked into studying, receiving spoken mother-tongue progress audio notes, and getting guaranteed telephone voice calls if the child experiences an emergency.</li>
      </ul>
    </div>

    <div class="footer-bar">
      <span>EducoLink · Pitch Deck</span>
      <span>Page 3 of 5</span>
    </div>
  </div>

  <!-- PAGE 4: WHAT IT DEPENDS ON -->
  <div class="page">
    <div>
      <div class="page-header">
        <div class="header-logo-wrap">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="EducoLink" class="header-mini-logo" />` : ''}
          <span class="header-brand-name">Educo<span>Link</span></span>
        </div>
        <span class="header-category-tag">Architecture & Technology</span>
      </div>

      <h1>3. What It Depends On (Architecture & Technologies)</h1>
      <p>
        EducoLink is engineered to be resilient, low-latency, and accessible on budget hardware without requiring the student to own an independent smartphone.
      </p>

      <h2>Core System Dependencies & Architecture</h2>
      <div class="card-grid">
        <div class="info-card highlight">
          <h3>1. Tamper-Proof Focus Screen Lock</h3>
          <p>
            An inescapable, root-level full-screen enforcement layer. Suppresses OS notifications, blocks window minimization, and intercepts tab switching. Exiting early requires the Wellwisher's Master Focus PIN.
          </p>
        </div>
        <div class="info-card highlight">
          <h3>2. Active Browser Content Shield</h3>
          <p>
            A lightweight companion extension operating on Manifest V3. Monitors active web requests and strips framing headers for educational portals while instantly blocking entertainment, gaming, and social media URLs.
          </p>
        </div>
      </div>

      <div class="card-grid">
        <div class="info-card secondary-highlight">
          <h3>3. Voice-First Conversational Tutor</h3>
          <p>
            Powered by bilingual Indian-English speech-to-text with client-side Voice Activity Detection (VAD) and noise suppression. Interfaces with Google Gemini 1.5/Llama models via optimized prompt pipelines for Socratic Hinglish doubt clearing.
          </p>
        </div>
        <div class="info-card secondary-highlight">
          <h3>4. Automated Telecom Voice SOS</h3>
          <p>
            Integrated with Twilio Cloud Telephony. When a student triggers an SOS, the system bypasses internet apps and directly dials the parent's physical GSM mobile number within 3 seconds, speaking out the distress alert.
          </p>
        </div>
      </div>

      <div class="card-grid">
        <div class="info-card">
          <h3>5. Real-Time Synchronization Layer</h3>
          <p>
            Persistent Socket.IO duplex WebSockets ensure instant bi-directional updates between the Learner's workstation and the Wellwisher's portal, enabling zero-latency remote focus locks and live activity tracking.
          </p>
        </div>
        <div class="info-card">
          <h3>6. One-Command Docker Setup</h3>
          <p>
            Fully containerized via Docker and Docker Compose. Spins up both frontend client and backend API servers in one single command: <code>docker compose up</code>, ensuring instant evaluation by judges.
          </p>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>EducoLink · Pitch Deck</span>
      <span>Page 4 of 5</span>
    </div>
  </div>

  <!-- PAGE 5: YOUR LAUNCH PLAN -->
  <div class="page">
    <div>
      <div class="page-header">
        <div class="header-logo-wrap">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="EducoLink" class="header-mini-logo" />` : ''}
          <span class="header-brand-name">Educo<span>Link</span></span>
        </div>
        <span class="header-category-tag">Go-To-Market Roadmap</span>
      </div>

      <h1>4. Your Launch Plan</h1>
      <p>
        Our go-to-market strategy leverages school networks, localized coaching centers, and word-of-mouth parent communities across India.
      </p>

      <h2>Phase 1: Pilot & Validation (Months 1–3)</h2>
      <div class="timeline-item">
        <div class="timeline-marker">Cohort 1</div>
        <div class="timeline-content">Deploy across 3 private schools and 5 local coaching institutes in Tier-2 cities (e.g., Patna, Indore, Lucknow) onboarding an initial pilot cohort of 500 active student-parent pairs.</div>
      </div>
      <div class="timeline-item">
        <div class="timeline-marker">Focus</div>
        <div class="timeline-content">Validate voice recognition accuracy in noisy household environments, measure daily uninterrupted focus hours, and refine mother-tongue audio briefings for parents.</div>
      </div>

      <h2>Phase 2: B2B2C School & Coaching Expansion (Months 4–8)</h2>
      <div class="timeline-item">
        <div class="timeline-marker">Growth</div>
        <div class="timeline-content">Offer EducoLink as an institutional self-study infrastructure package for affordable private schools and regional tuition academies, reaching 10,000 active students.</div>
      </div>
      <div class="timeline-item">
        <div class="timeline-marker">Features</div>
        <div class="timeline-content">Introduce class-wide homework assignment boards, batch focus proctoring, and automated teacher progress reports.</div>
      </div>

      <h2>Phase 3: Direct-to-Consumer & Organic Scale (Months 9–12)</h2>
      <div class="timeline-item">
        <div class="timeline-marker">Scale</div>
        <div class="timeline-content">Launch a freemium model (Free core focus lock + 199 rupees/month for unlimited AI tutoring and voice SOS telephony), distributed virally through WhatsApp parent associations. Target: 100,000 active Indian families.</div>
      </div>

      <div class="callout" style="margin-top: 1.2rem;">
        <div class="callout-title">The Long-Term Vision</div>
        <div class="callout-body">
          To make deep, focused, and verified education accessible to every Indian household—turning home computers from anxiety-inducing distraction machines into trusted, intelligent study sanctuaries.
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>EducoLink · Pitch Deck</span>
      <span>Page 5 of 5</span>
    </div>
  </div>

</body>
</html>
`;

async function generatePDF() {
  console.log('Generating branded EducoLink Pitch Deck PDF...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

  const outputPath = path.join(__dirname, 'EducoLink_Pitch_Deck.pdf');
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '0cm',
      right: '0cm',
      bottom: '0cm',
      left: '0cm'
    }
  });

  await browser.close();
  console.log(`Successfully generated branded pitch deck PDF at: ${outputPath}`);
}

generatePDF().catch(console.error);
