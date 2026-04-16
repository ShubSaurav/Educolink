const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE_LOG:', msg.type(), msg.text()));
  page.on('pageerror', err => console.error('PAGE_ERROR:', err.toString()));

  page.on('request', req => {
    if (req.url().includes('razorpay') || req.url().includes('checkout.razorpay.com')) {
      console.log('REQ:', req.method(), req.url());
    }
  });
  page.on('response', async res => {
    try {
      const url = res.url();
      const status = res.status();
      if (url.includes('razorpay') || url.includes('checkout.razorpay.com') || url.includes('api.razorpay.com')) {
        console.log('RAZORPAY_RES:', status, url);
      }
    } catch (e) {}
  });

  // Open site to initialize
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle2' });

  // Create temporary learner via backend auth endpoint
  const auth = await page.evaluate(async () => {
    const payload = { token: 'x.' + btoa(JSON.stringify({ email: 'temp_learner_live@example.com', name: 'Temp Learner' })) + '.x', role: 'learner' };
    const r = await fetch('http://localhost:5001/api/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return r.json();
  });

  if (!auth || !auth.token || !auth.user) {
    console.error('Failed to create temp learner via backend', auth);
    await browser.close();
    process.exit(4);
  }

  await page.evaluate((t, u) => {
    localStorage.setItem('token', t);
    localStorage.setItem('user', JSON.stringify(u));
  }, auth.token, auth.user);

  // Navigate to premium page
  await page.goto('http://localhost:5173/premium', { waitUntil: 'networkidle2' });

  // Click the Choose button for a plan
  const clicked = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button.btn-primary'));
    for (const b of buttons) {
      if (b.innerText && b.innerText.toLowerCase().includes('choose')) {
        b.click();
        return true;
      }
    }
    if (buttons.length) { buttons[buttons.length-1].click(); return true; }
    return false;
  });

  console.log('CLICKED_PLAN_BUTTON:', clicked);

  // Wait for Razorpay constructor to appear
  for (let i = 0; i < 30; i++) {
    const has = await page.evaluate(() => !!window.Razorpay);
    console.log('CHECK_RAZORPAY:', has);
    if (has) break;
    await new Promise((r) => setTimeout(r, 500));
  }

  // allow some extra time for assets
  await new Promise((r) => setTimeout(r, 8000));

  await browser.close();
  process.exit(0);
})();