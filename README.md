# 🎓 EducoLink

EducoLink is an interactive study platform designed to keep students (**Learners**) highly focused and organized, while giving parents or mentors (**Wellwishers**) visibility into their progress and instant alerts if they need help.

If you are new to the project, this guide will help you set it up and show you exactly how to use it step-by-step.

---

## 🔍 The Core Concept: How It Works

1. **The Learner** logs in, opens a **Smart Workspace** to study (loading sites like Wikipedia in safe frames), and starts a focus timer.
2. **The Chrome Extension** watches the Learner's browser. If they open distracting websites (e.g., social media) during their focus session, the extension blocks the page and prompts them to get back to studying.
3. **The Wellwisher (Parent/Mentor)** links to the Learner's account. They get a live dashboard showing study times, quiz results, and focus logs.
4. **Emergency Alerts (SOS)**: If a Learner gets stuck, feels overwhelmed, or has a query, they can trigger an **SOS alert**. This calls or texts the Wellwisher automatically using Twilio.
5. **AI Companion**: The Learner can generate custom study plans, visual mindmaps, quizzes, and ask questions to an AI tutor.

---

## 👥 Understanding User Roles

| Role | Who is it for? | Main Features |
| :--- | :--- | :--- |
| **Learner** (Student) | The student studying. | Access to AI tutors, focus timers, note scanner, games, air whiteboard, and collaborative study rooms. |
| **Wellwisher** (Parent/Mentor) | Parents, guardians, or tutors. | Real-time monitoring, review task submissions, manage focus limits, and receive emergency SOS phone calls. |

---

## ⚙️ How to Setup the Project (Local Run)

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18 or higher is best).

---

### Step-by-Step Setup

#### 1. Configure the Backend (The Brain)
1. Open your terminal and go to the backend folder:
   ```bash
   cd backend
   npm install
   ```
2. Create a file named `.env` in the `backend` folder. Copy the contents of `.env.example` into it, or use this default template:
   ```env
   PORT=5001
   JWT_SECRET=any_random_secure_password
   GROK_API_KEY=your_gemini_api_key_here
   GROK_MODEL=gemini-1.5-flash
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   FRONTEND_APP_URL=http://localhost:5173
   ```
   *(Note: MongoDB is optional. If you leave `MONGODB_URI` blank, the app will automatically save your data into a local text database at `backend/data/db.json` so you don't need to configure databases!)*
3. Start the backend server:
   ```bash
   npm run dev
   ```
   Keep this terminal running!

#### 2. Configure the Frontend (The Interface)
1. Open a **new** terminal window, go to the frontend folder:
   ```bash
   cd frontend
   npm install
   ```
2. Create a file named `.env` in the `frontend` folder:
   ```env
   VITE_API_BASE_URL=http://localhost:5001
   ```
3. Start the frontend client:
   ```bash
   npm run dev
   ```
4. Open your browser and go to: **`http://localhost:5173`**

#### 3. Load the Browser Extension (Distraction Blocker)
The browser extension is critical for tracking focus sessions and blocking sites.
1. Open **Google Chrome** and navigate to `chrome://extensions/`.
2. Turn on **Developer mode** (top-right toggle switch).
3. Click the **Load unpacked** button (top-left).
4. Select the `browser-extension` folder from the root of this project.

---

## 🏃‍♂️ Your First Session: A Guided Walkthrough

Once everything is running, follow this sequence to try out all the features:

### 1. Register a Learner Account
1. Open `http://localhost:5173/register` in your browser.
2. Fill out the registration form and make sure to select the **Learner** role.
3. Once registered and logged in, you will be on the **Home Dashboard**.
4. Go to your **Profile** page (link in the sidebar) and copy your **Learner Code** (e.g. `EDUCO-XXXX`). You will need this to link a parent.

### 2. Register a Wellwisher (Parent) Account
1. Open a new incognito window or use a different browser, and go to `http://localhost:5173/wellwisher/register`.
2. Fill out the form and select the **Wellwisher** role.
3. On the Wellwisher dashboard, click **Link a Learner**.
4. Paste the **Learner Code** you copied from the student's profile.
5. Now, the parent dashboard will display the student's active logs, sessions, and tasks.

### 3. Start a Focus Session & Block Sites
1. On the **Learner** window, navigate to the **Smart Workspace** page.
2. Select a study website (e.g., Wikipedia) from the bookmarks. It will open inside the workspace.
3. Set your focus timer (e.g., 25 minutes) and set a **security PIN** (e.g., `1234`). Click **Start Session**.
4. Now, open a new tab in your browser and try to go to a distracting website (e.g., `facebook.com` or `youtube.com`).
5. **What happens?** The Chrome Extension intercepts the tab, blocks it, and redirects you back to your study screen.
6. To stop the session early, you must type your safety **PIN** (`1234`) inside the Smart Workspace. This keeps students from easily turning off focus mode.

### 4. Trigger an SOS Alert
1. In the **Smart Workspace** or the header menu, click the **SOS** button.
2. Type a message (e.g., *"I need help with this math formula!"*).
3. On the **Wellwisher** dashboard, the parent will immediately see a flashing red alert with the message and a button to initiate a callback.
4. *(If Twilio is configured, the Wellwisher will receive a direct phone call/SMS).*

### 5. Chat with the AI Tutor & Scan Notes
1. Go to **EducoAssist** in the sidebar.
2. Select your subject (e.g., Physics), level (e.g., College), and ask a question. The AI tutor will explain the concept step-by-step.
3. Go to **Notes Hub** to upload a school syllabus or notes document (PDF). The AI will extract summary sheets, key definitions, and generate practice quizzes.

---

## ❓ Troubleshooting Common Issues

#### 🔴 "The AI tutor says: Unable to connect / Gemini Error"
*   **Fix**: Check that your `GROK_API_KEY` in `backend/.env` is a valid API key from Google AI Studio. Make sure to restart the backend command after updating your `.env` file.

#### 🔴 "The Extension is loaded but doesn't block websites"
*   **Fix**: Ensure your active tab session is actually in "Focusing" mode inside the Smart Workspace. Also, verify that the extension is granted permissions to run on all sites in your Chrome settings.

#### 🔴 "The pages return 404 when I refresh them"
*   **Fix**: The app is a Single Page Application (SPA). If you deploy it on Vercel, the `vercel.json` file handles this redirection. Locally, make sure you access the site via `http://localhost:5173` and not directly by opening HTML files in the browser.

#### 🔴 "Is my data lost when I close the server?"
*   **Fix**: If you are not using MongoDB, all your data (users, session logs, task history) is written to `backend/data/db.json`. As long as you don't delete this file, your local setup will remember your accounts and settings!
