import puppeteer from 'puppeteer';
import path from 'path';

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>EducoLink Application Workflow</title>
  <style>
    :root {
      --primary: #2563eb;
      --primary-light: #eff6ff;
      --primary-dark: #1d4ed8;
      --secondary: #0d9488;
      --secondary-light: #f0fdf4;
      --accent: #f59e0b;
      --accent-light: #fffbeb;
      --danger: #ef4444;
      --danger-light: #fef2f2;
      --dark: #0f172a;
      --slate-800: #1e293b;
      --slate-600: #475569;
      --slate-500: #64748b;
      --slate-300: #cbd5e1;
      --slate-100: #f1f5f9;
      --slate-50: #f8fafc;
      --border: #e2e8f0;
      --radius-lg: 12px;
      --radius-md: 8px;
      --radius-sm: 6px;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: var(--slate-800);
      background-color: #ffffff;
      line-height: 1.5;
      font-size: 13px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    @page {
      size: A4;
      margin: 12mm 14mm;
    }

    .page {
      page-break-after: always;
      height: 270mm;
      max-height: 270mm;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }

    .page:last-child {
      page-break-after: avoid;
    }

    /* Header & Footer */
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      border-bottom: 1.5px solid var(--border);
      margin-bottom: 16px;
    }

    .doc-logo {
      font-size: 18px;
      font-weight: 800;
      color: var(--dark);
      letter-spacing: -0.5px;
    }

    .doc-logo span {
      color: var(--primary);
    }

    .doc-badge {
      font-size: 11px;
      font-weight: 600;
      background: var(--slate-100);
      color: var(--slate-600);
      padding: 3px 10px;
      border-radius: 99px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .doc-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      font-size: 10px;
      color: var(--slate-500);
      margin-top: auto;
    }

    /* Typography */
    h1 {
      font-size: 26px;
      font-weight: 800;
      color: var(--dark);
      letter-spacing: -0.5px;
      line-height: 1.2;
      margin-bottom: 6px;
    }

    .subtitle {
      font-size: 14px;
      color: var(--slate-600);
      margin-bottom: 18px;
      line-height: 1.4;
    }

    h2 {
      font-size: 16px;
      font-weight: 700;
      color: var(--dark);
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Hero Banner */
    .hero-banner {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #0d9488 100%);
      color: #ffffff;
      padding: 22px 24px;
      border-radius: var(--radius-lg);
      margin-bottom: 18px;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.15);
    }

    .hero-banner h1 {
      color: #ffffff;
      font-size: 24px;
      margin-bottom: 6px;
    }

    .hero-banner p {
      color: #e0e7ff;
      font-size: 13px;
      max-width: 90%;
      line-height: 1.45;
    }

    /* Role Cards */
    .role-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 18px;
    }

    .role-card {
      border: 1.5px solid var(--border);
      border-radius: var(--radius-md);
      padding: 14px 16px;
      background: var(--slate-50);
    }

    .role-card.learner {
      border-color: #bfdbfe;
      background: #f8faff;
    }

    .role-card.wellwisher {
      border-color: #fed7aa;
      background: #fffbf5;
    }

    .role-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
    }

    .role-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
    }

    .role-card.learner .role-icon {
      background: #dbeafe;
      color: #1d4ed8;
    }

    .role-card.wellwisher .role-icon {
      background: #ffedd5;
      color: #c2410c;
    }

    .role-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--dark);
    }

    .role-tag {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 4px;
      text-transform: uppercase;
    }

    .role-card.learner .role-tag {
      background: #eff6ff;
      color: #2563eb;
    }

    .role-card.wellwisher .role-tag {
      background: #fff7ed;
      color: #ea580c;
    }

    .role-list {
      list-style: none;
      font-size: 12px;
      color: var(--slate-600);
    }

    .role-list li {
      margin-bottom: 5px;
      display: flex;
      align-items: flex-start;
      gap: 6px;
    }

    .role-list li::before {
      content: "•";
      color: var(--primary);
      font-weight: bold;
    }

    .role-card.wellwisher .role-list li::before {
      color: var(--accent);
    }

    /* Core Principles */
    .principles-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }

    .principle-box {
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 12px;
      background: #ffffff;
    }

    .principle-num {
      display: inline-block;
      width: 20px;
      height: 20px;
      line-height: 20px;
      text-align: center;
      border-radius: 99px;
      background: var(--slate-100);
      color: var(--slate-800);
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 6px;
    }

    .principle-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--dark);
      margin-bottom: 4px;
    }

    .principle-desc {
      font-size: 11px;
      color: var(--slate-500);
      line-height: 1.4;
    }

    /* PAGE 2: VISUAL FLOWCHART */
    .flowchart-container {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 6px;
    }

    .flow-step {
      display: flex;
      align-items: stretch;
      gap: 12px;
      background: #ffffff;
      border: 1.5px solid var(--border);
      border-radius: var(--radius-md);
      padding: 11px 14px;
      position: relative;
    }

    .flow-step.blue {
      border-left: 5px solid var(--primary);
      background: linear-gradient(to right, #f8faff, #ffffff);
    }

    .flow-step.indigo {
      border-left: 5px solid #6366f1;
      background: linear-gradient(to right, #faf5ff, #ffffff);
    }

    .flow-step.red {
      border-left: 5px solid var(--danger);
      background: linear-gradient(to right, #fef2f2, #ffffff);
    }

    .flow-step.emerald {
      border-left: 5px solid #10b981;
      background: linear-gradient(to right, #f0fdf4, #ffffff);
    }

    .flow-step.amber {
      border-left: 5px solid var(--accent);
      background: linear-gradient(to right, #fffbeb, #ffffff);
    }

    .flow-step.teal {
      border-left: 5px solid var(--secondary);
      background: linear-gradient(to right, #f0fdfa, #ffffff);
    }

    .step-badge-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 48px;
    }

    .step-circle {
      width: 32px;
      height: 32px;
      border-radius: 99px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 13px;
      color: #ffffff;
    }

    .flow-step.blue .step-circle { background: var(--primary); }
    .flow-step.indigo .step-circle { background: #6366f1; }
    .flow-step.red .step-circle { background: var(--danger); }
    .flow-step.emerald .step-circle { background: #10b981; }
    .flow-step.amber .step-circle { background: var(--accent); }
    .flow-step.teal .step-circle { background: var(--secondary); }

    .step-content {
      flex: 1;
    }

    .step-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 3px;
    }

    .step-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--dark);
    }

    .actor-tag {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 99px;
    }

    .actor-tag.student {
      background: #dbeafe;
      color: #1e40af;
    }

    .actor-tag.parent {
      background: #ffedd5;
      color: #9a3412;
    }

    .actor-tag.both {
      background: #e0e7ff;
      color: #3730a3;
    }

    .actor-tag.system {
      background: #fee2e2;
      color: #991b1b;
    }

    .step-desc {
      font-size: 11.5px;
      color: var(--slate-600);
      line-height: 1.4;
    }

    .flow-connector {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 12px;
      color: var(--slate-300);
      font-weight: bold;
    }

    /* Split Flow Decision Callout */
    .decision-banner {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 10px;
    }

    .decision-card {
      border: 1px dashed var(--slate-300);
      background: var(--slate-50);
      border-radius: var(--radius-md);
      padding: 10px 12px;
    }

    .decision-card h4 {
      font-size: 11.5px;
      font-weight: 700;
      margin-bottom: 4px;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .decision-card p {
      font-size: 11px;
      color: var(--slate-500);
      line-height: 1.35;
    }

    /* PAGE 3: FEATURE MATRIX & FAQ */
    .scenario-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      margin-bottom: 16px;
      font-size: 11.5px;
    }

    .scenario-table th {
      background: var(--slate-100);
      color: var(--dark);
      text-align: left;
      padding: 8px 10px;
      font-weight: 700;
      border: 1px solid var(--border);
    }

    .scenario-table td {
      padding: 8px 10px;
      border: 1px solid var(--border);
      vertical-align: top;
      line-height: 1.4;
    }

    .scenario-table tr:nth-child(even) td {
      background: var(--slate-50);
    }

    .badge-icon {
      display: inline-block;
      margin-right: 4px;
    }

    .takeaways-box {
      border: 1.5px solid #bbf7d0;
      background: #f0fdf4;
      border-radius: var(--radius-md);
      padding: 12px 16px;
      margin-top: auto;
    }

    .takeaways-box h4 {
      font-size: 12.5px;
      font-weight: 700;
      color: #166534;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .takeaways-box p {
      font-size: 11px;
      color: #15803d;
      line-height: 1.45;
    }
  </style>
</head>
<body>

  <!-- ==================== PAGE 1: OVERVIEW & PLAYERS ==================== -->
  <div class="page">
    <div>
      <div class="doc-header">
        <div class="doc-logo">Educo<span>Link</span></div>
        <div class="doc-badge">Application Workflow Guide</div>
      </div>

      <div class="hero-banner">
        <h1>How EducoLink Works</h1>
        <p>A simple, non-technical blueprint explaining how EducoLink unites independent student productivity, distraction-free studying, and real-time parent reassurance.</p>
      </div>

      <h2>👥 The Two Key Participants</h2>
      <div class="role-grid">
        <div class="role-card learner">
          <div class="role-header">
            <div class="role-icon">🎓</div>
            <div>
              <div class="role-title">The Student (Learner)</div>
              <div class="role-tag">Core User</div>
            </div>
          </div>
          <ul class="role-list">
            <li>Enters an uninterrupted study workspace for deep work.</li>
            <li>Protected from social media & distracting tabs automatically.</li>
            <li>Gets instant explanations from the EducoAssist AI Tutor.</li>
            <li>Converts textbook PDFs into concise notes and smart quizzes.</li>
            <li>Triggers an instant 1-click SOS button if stuck or overwhelmed.</li>
          </ul>
        </div>

        <div class="role-card wellwisher">
          <div class="role-header">
            <div class="role-icon">🛡️</div>
            <div>
              <div class="role-title">The Parent / Mentor (Wellwisher)</div>
              <div class="role-tag">Support & Oversight</div>
            </div>
          </div>
          <ul class="role-list">
            <li>Pairs with the student using a simple one-time Learner Code.</li>
            <li>Assigns daily goals, homework, and review checkpoints.</li>
            <li>Views live study duration, focus scores, and quiz performance.</li>
            <li>Receives emergency SOS notifications and automated phone calls.</li>
            <li>Can remotely trigger focus mode if the student gets distracted.</li>
          </ul>
        </div>
      </div>

      <h2>💡 The Three Core Pillars of the Platform</h2>
      <div class="principles-grid">
        <div class="principle-box">
          <div class="principle-num">1</div>
          <div class="principle-title">Focus Shielding</div>
          <div class="principle-desc">Instead of turning off the whole internet, it creates a safe study perimeter: educational pages load cleanly, while social media and games are gently blocked.</div>
        </div>

        <div class="principle-box">
          <div class="principle-num">2</div>
          <div class="principle-title">Empowering AI Support</div>
          <div class="principle-desc">Whenever students encounter confusing math formulas or complex reading, on-demand AI tutors break concepts down into friendly, bite-sized steps.</div>
        </div>

        <div class="principle-box">
          <div class="principle-num">3</div>
          <div class="principle-title">Calm Accountability</div>
          <div class="principle-desc">Parents don't need to hover or micromanage. Real-time dashboards provide quiet peace of mind and alert them only when direct help is needed.</div>
        </div>
      </div>
    </div>

    <div class="doc-footer">
      <div>EducoLink Documentation • Non-Technical Application Workflow</div>
      <div>Page 1 of 3</div>
    </div>
  </div>

  <!-- ==================== PAGE 2: VISUAL FLOWCHART ==================== -->
  <div class="page">
    <div>
      <div class="doc-header">
        <div class="doc-logo">Educo<span>Link</span></div>
        <div class="doc-badge">Step-by-Step Visual Flowchart</div>
      </div>

      <h1>The Complete End-to-End Workflow</h1>
      <p class="subtitle">A visual, 6-step journey from opening the app to celebrating completed study goals.</p>

      <div class="flowchart-container">
        
        <!-- STEP 1 -->
        <div class="flow-step blue">
          <div class="step-badge-col">
            <div class="step-circle">1</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">🔗 One-Time Pairing & Setup</span>
              <span class="actor-tag both">Student & Parent</span>
            </div>
            <div class="step-desc">The student creates an account and gets a personal <strong>Learner Code</strong> (e.g. <code>EDUCO-48A2</code>). The parent inputs this code in their Wellwisher portal, instantly linking both accounts.</div>
          </div>
        </div>

        <div class="flow-connector">▼</div>

        <!-- STEP 2 -->
        <div class="flow-step indigo">
          <div class="step-badge-col">
            <div class="step-circle">2</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">🎯 Goal Setting & Focus Lock</span>
              <span class="actor-tag student">Student</span>
            </div>
            <div class="step-desc">The student opens the <strong>Smart Workspace</strong>, selects today's subject, sets a focus timer (e.g., 45 minutes), and defines a 4-digit safety PIN to lock in their study intention.</div>
          </div>
        </div>

        <div class="flow-connector">▼</div>

        <!-- STEP 3 -->
        <div class="flow-step red">
          <div class="step-badge-col">
            <div class="step-circle">3</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">🛡️ Distraction Shield in Action</span>
              <span class="actor-tag system">Automatic Guard</span>
            </div>
            <div class="step-desc">If the student tries opening social media, streaming, or gaming sites, the Focus Guard intercepts the tab, shows a gentle reminder, and redirects them right back to their study material.</div>
          </div>
        </div>

        <div class="flow-connector">▼</div>

        <!-- STEP 4 -->
        <div class="flow-step emerald">
          <div class="step-badge-col">
            <div class="step-circle">4</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">💡 Interactive Learning & AI Help</span>
              <span class="actor-tag student">Student</span>
            </div>
            <div class="step-desc">Students consult the <strong>EducoAssist AI Tutor</strong> for step-by-step help, scan lecture PDFs into flashcards and quizzes, or practice concepts hands-free on the <strong>Air Whiteboard</strong>.</div>
          </div>
        </div>

        <div class="flow-connector">▼</div>

        <!-- STEP 5 -->
        <div class="flow-step amber">
          <div class="step-badge-col">
            <div class="step-circle">5</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">🚨 Emergency SOS Lifeline (When Stuck)</span>
              <span class="actor-tag both">Emergency Action</span>
            </div>
            <div class="step-desc">If the student feels overwhelmed or stuck on a concept, they press the <strong>SOS button</strong>. The parent's screen flashes red and an automatic voice phone call connects them immediately.</div>
          </div>
        </div>

        <div class="flow-connector">▼</div>

        <!-- STEP 6 -->
        <div class="flow-step teal">
          <div class="step-badge-col">
            <div class="step-circle">6</div>
          </div>
          <div class="step-content">
            <div class="step-top">
              <span class="step-title">☕ Healthy Breaks & Progress Review</span>
              <span class="actor-tag both">Wrap-Up</span>
            </div>
            <div class="step-desc">Once the timer finishes, the <strong>Break Zone</strong> unlocks with calming music and brain games. Meanwhile, the parent reviews completed tasks, study duration, and quiz accuracy.</div>
          </div>
        </div>

      </div>

      <!-- Decision Branches -->
      <div class="decision-banner">
        <div class="decision-card">
          <h4>🚪 Quitting Early?</h4>
          <p>Requires entering the 4-digit safety PIN or asking the parent for an unlock code. This stops impulse tab closing.</p>
        </div>
        <div class="decision-card">
          <h4>🎉 Timer Finished?</h4>
          <p>Study progress is saved automatically, tasks are submitted for parent review, and the student earns rest time.</p>
        </div>
      </div>
    </div>

    <div class="doc-footer">
      <div>EducoLink Documentation • Visual Flowchart</div>
      <div>Page 2 of 3</div>
    </div>
  </div>

  <!-- ==================== PAGE 3: SCENARIOS & TAKEAWAYS ==================== -->
  <div class="page">
    <div>
      <div class="doc-header">
        <div class="doc-logo">Educo<span>Link</span></div>
        <div class="doc-badge">Practical Scenarios & Summary</div>
      </div>

      <h1>Real-Life Study Scenarios</h1>
      <p class="subtitle">Here is exactly what happens behind the scenes during common everyday moments.</p>

      <table class="scenario-table">
        <thead>
          <tr>
            <th style="width: 25%;">Situation</th>
            <th style="width: 38%;">What the Student Experiences</th>
            <th style="width: 37%;">What the Parent Sees</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Trying to open a distracting website</strong></td>
            <td>The tab is immediately blocked with a clean reminder card, and they are redirected back to their study page.</td>
            <td>A quiet log entry is added to the study report showing blocked distraction attempts.</td>
          </tr>
          <tr>
            <td><strong>Struggling with a hard homework question</strong></td>
            <td>They open EducoAssist AI, choose their grade level, and receive a guided, step-by-step hint.</td>
            <td>Views that the student actively utilized learning assistance for that subject.</td>
          </tr>
          <tr>
            <td><strong>Feeling overwhelmed or anxious</strong></td>
            <td>They click the red <strong>SOS Help</strong> button and type a brief note (e.g. <em>"Need help with calculus"</em>).</td>
            <td>Their screen flashes an urgent red alert and their phone rings automatically via voice call.</td>
          </tr>
          <tr>
            <td><strong>Finishing a 45-minute study sprint</strong></td>
            <td>A celebration chime plays, and the <strong>Break Zone</strong> opens with lo-fi soundscapes and quick memory games.</td>
            <td>The session status turns green as <em>"Completed Successfully"</em> with exact minutes recorded.</td>
          </tr>
          <tr>
            <td><strong>Procrastinating or ignoring homework</strong></td>
            <td>Their app screen locks down into <strong>Focus Mode</strong> remotely; they must complete the session to unlock.</td>
            <td>Parent clicks <em>"Remote Focus Lock"</em> from their dashboard, setting the timer and unlock PIN.</td>
          </tr>
        </tbody>
      </table>

      <h2>🌟 Summary: How EducoLink Transforms Study Habits</h2>
      <div class="principles-grid" style="margin-bottom: 14px;">
        <div class="principle-box">
          <div class="principle-title">For Students</div>
          <div class="principle-desc">Creates a calm, private sanctuary where deep concentration is easy and help is always one click away.</div>
        </div>
        <div class="principle-box">
          <div class="principle-title">For Parents</div>
          <div class="principle-desc">Replaces tension and constant nagging with transparent, trustworthy metrics and emergency reassurance.</div>
        </div>
        <div class="principle-box">
          <div class="principle-title">For Learning</div>
          <div class="principle-desc">Promotes the Pomodoro rhythm: 25-50 minute focused sprints balanced with guilt-free, mindful relaxation breaks.</div>
        </div>
      </div>

      <div class="takeaways-box">
        <h4>🌿 The EducoLink Philosophy</h4>
        <p>Technology should empower student autonomy, not restrict it with harsh surveillance. EducoLink works as a supportive partner: protecting focus when it matters most, providing smart AI explanations when students are confused, and connecting families the second real support is needed.</p>
      </div>
    </div>

    <div class="doc-footer">
      <div>EducoLink Documentation • Created for Students, Parents & Reviewers</div>
      <div>Page 3 of 3</div>
    </div>
  </div>

</body>
</html>
`;

async function generatePDF() {
  try {
    console.log('Starting Puppeteer with pipe mode...');
    const browser = await puppeteer.launch({
      headless: true,
      pipe: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    console.log('Rendering application workflow HTML...');
    await page.setContent(htmlContent, { waitUntil: 'load' });

    const outputPath = path.resolve('/Users/shubsaurav/Documents/EDUCOLINK/EducoLink_Application_Workflow_Guide.pdf');
    console.log(`Writing PDF to ${outputPath}...`);

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '12mm',
        bottom: '12mm',
        left: '14mm',
        right: '14mm'
      }
    });

    await browser.close();
    console.log('PDF generation finished successfully!');
  } catch (error) {
    console.error('Error generating PDF:', error);
    process.exit(1);
  }
}

generatePDF();

