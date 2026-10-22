# EducoLink Deployment Guide

This project is easiest to deploy in two parts:

1. Frontend on Vercel
2. Backend on Render

That gives you two stable public URLs:

1. Frontend URL for users
2. Backend API URL for app requests and Razorpay verification

## Recommended order

1. Deploy backend first
2. Copy backend public URL
3. Deploy frontend with backend URL in env
4. Copy frontend public URL
5. Add frontend URL to backend CORS and `FRONTEND_APP_URL`
6. Add Razorpay keys only after both URLs are live

## Backend deployment on Render

You can use the included `render.yaml` blueprint to avoid filling most settings manually on Render.

Create a new Web Service on Render and point it to the `backend` folder.

Use these settings:

- Runtime: `Node`
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`

If you use the blueprint, Render will read these values from `render.yaml` automatically.

Set these environment variables in Render:

- `PORT=5001`
- `JWT_SECRET=your_strong_secret`
- `MONGODB_URI=your_mongodb_uri`
- `MONGODB_DB=educolink`
- `SERPER_API_KEY=` if used
- `GOOGLE_CSE_API_KEY=` if used
- `GOOGLE_CSE_CX=` if used
- `GROK_API_KEY=your_grok_key`
- `GROK_MODEL=llama-3.3-70b-versatile`
- `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://your-frontend-domain.vercel.app`
- `FRONTEND_APP_URL=https://your-frontend-domain.vercel.app`

The `FRONTEND_APP_URL=http://localhost:5173` value in `backend/.env.example` is only for local development. Do not put that localhost value into the Vercel frontend project.

Do not add Razorpay keys yet if you do not have the frontend live URL.

Once deployed, note the backend URL, for example:

- `https://educolink-api.onrender.com`

## Frontend deployment on Vercel

Create a new Vercel project and point it to the `frontend` folder.

Use these settings:

- Framework Preset: `Vite`
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`

Set these environment variables in Vercel:

- `VITE_API_BASE_URL=https://your-backend-domain.onrender.com`
- `VITE_GOOGLE_CLIENT_ID=your_google_client_id`

The `frontend/vercel.json` file already rewrites all routes to `index.html`, so React Router works on refresh.

Once deployed, note the frontend URL, for example:

- `https://educolink.vercel.app`

## Final backend env update after frontend deploy

After the frontend is live, go back to Render and update:

- `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://your-frontend-domain.vercel.app`
- `FRONTEND_APP_URL=https://your-frontend-domain.vercel.app`

Redeploy the backend after updating those values.

## Razorpay setup after deployment

Only after both apps are live, add these in backend env:

- `RAZORPAY_KEY_ID=...`
- `RAZORPAY_KEY_SECRET=...`
- `RAZORPAY_CURRENCY=INR`
- `RAZORPAY_PREMIUM_MONTHLY_AMOUNT=199`
- `RAZORPAY_PREMIUM_YEARLY_AMOUNT=1999`

Then redeploy backend.

## Smoke test checklist

1. Open frontend live URL
2. Register a learner account
3. Confirm backend requests succeed from frontend
4. Open Premium page
5. Confirm plans load
6. Confirm protected premium routes redirect to the Premium page for free users
7. Add Razorpay keys and verify checkout flow

## Common issues

### CORS blocked

Cause:

- Frontend domain missing from `CORS_ORIGINS`

Fix:

- Add exact Vercel URL to backend `CORS_ORIGINS`

### App refresh on module page returns 404

Cause:

- SPA rewrite missing

Fix:

- Keep `frontend/vercel.json`

### Frontend can load but API calls fail

Cause:

- Wrong `VITE_API_BASE_URL`

Fix:

- Set it to the public Render backend URL and redeploy Vercel

### Razorpay opens but verification fails

Cause:

- Wrong `RAZORPAY_KEY_SECRET`
- Backend not redeployed after env update

Fix:

- Correct env values and redeploy backend

---

## ⚡ Prevent Free-Tier Services From Sleeping / Pausing (Auto-Trigger Keep-Alive)

On Render's free tier, web services automatically **pause / spin down after 15 minutes of inactivity**, causing the next request to take 50–90 seconds to wake up (cold-start).

EducoLink includes **3 layers of auto-trigger keep-alive** to prevent this:

1. **Automatic Built-In Ping (`RENDER_EXTERNAL_URL` / `KEEP_ALIVE_URL`)**:
   - Render automatically provides `RENDER_EXTERNAL_URL` in production.
   - The backend includes a built-in keepalive service (`backend/src/lib/keepAlive.js`) that automatically pings `/api/health` every 12 minutes so the service never idles out.
   - You can also explicitly set `KEEP_ALIVE_URL=https://your-backend.onrender.com/api/health` in Render environment variables.

2. **GitHub Actions Auto-Trigger Cron (`.github/workflows/keepalive.yml`)**:
   - Runs every 14 minutes during active study hours (**6:30 AM – 12:30 AM IST**), keeping the server permanently awake when students study.
   - Lets the server sleep for a few hours overnight, consuming only **~540 hours/month** (out of Render's 750 free hours limit).
   - Leaves a safe **~210-hour safety buffer** every month so Render **never runs out of free hours or requires payment**.
   - If a student visits during night hours, the frontend **ServerWarmupSentinel** automatically wakes the backend on-demand and keeps it warm while they study.
   - To configure: In GitHub repo **Settings → Secrets and variables → Actions**, add a secret named `BACKEND_URL` with your public backend URL (e.g., `https://educolink-backend.onrender.com`).

3. **External Free Monitors (Optional)**:
   - You can also set up a free monitor at [UptimeRobot.com](https://uptimerobot.com) or [cron-job.org](https://cron-job.org) targeting `https://your-backend.onrender.com/api/health`.