// Records a guided tour of the site as JPEG frames (CDP screencast) + a step log.
// usage: NODE_PATH=<dir with playwright> node scripts/film/record.cjs <outDir> [url]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(process.argv[2] || 'film-out');
const URL = process.argv[3] || 'http://localhost:5290/';
const W = 1920, H = 1080;
fs.mkdirSync(path.join(OUT, 'f'), { recursive: true });

const steps = [];
let t0 = 0;
const now = () => (Date.now() - t0) / 1000;
const mark = (name) => { steps.push({ name, t: now() }); console.log(now().toFixed(1), name); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '#fcur{position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:2px solid rgba(255,255,255,.9);background:rgba(255,255,255,.18);box-shadow:0 0 12px rgba(0,0,0,.45);pointer-events:none;transition:transform .15s}#fcur.d{transform:scale(.7);background:rgba(255,255,255,.55)}' });
  await page.evaluate(() => {
    const c = document.createElement('div'); c.id = 'fcur'; c.style.left = '960px'; c.style.top = '540px'; document.body.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => c.classList.add('d'), true);
    addEventListener('mouseup', () => c.classList.remove('d'), true);
  });
  await wait(1500);

  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let n = 0;
  cdp.on('Page.screencastFrame', async (f) => {
    const file = `f/${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(path.join(OUT, file), Buffer.from(f.data, 'base64'));
    frames.push({ file, t: now() });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  t0 = Date.now();
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  let mx = 960, my = 540;
  const move = async (x, y, ms = 700) => {
    const s = Math.max(8, Math.round(ms / 16));
    for (let i = 1; i <= s; i++) {
      const k = i / s, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      await page.mouse.move(mx + (x - mx) * e, my + (y - my) * e);
      await wait(16);
    }
    mx = x; my = y;
  };
  // first matching element that is on screen and not hidden (polls up to 8 s)
  const box = async (sel) => {
    for (let i = 0; i < 40; i++) {
      const b = await page.evaluate((s) => {
        for (const e of document.querySelectorAll(s)) {
          const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
          if (r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight) return { x: r.x, y: r.y, width: r.width, height: r.height };
        }
        return null;
      }, sel);
      if (b) return b;
      await wait(200);
    }
    throw new Error('nf');
  };
  const click = async (sel, pause = 400) => {
    try {
      const b = await box(sel);
      await move(b.x + b.width / 2, b.y + b.height / 2);
      await wait(pause);
      await page.mouse.down(); await wait(90); await page.mouse.up();
    } catch (e) { console.log('  miss', sel); }
  };
  const hover = async (sel, hold = 1200) => {
    try { const b = await box(sel); await move(b.x + b.width / 2, b.y + b.height / 2, 600); await wait(hold); } catch (e) { console.log('  miss', sel); }
  };
  const wheel = async (dy, count, gap = 90) => { for (let i = 0; i < count; i++) { await page.mouse.wheel(0, dy); await wait(gap); } };
  // turn toward a door marker until it is on screen, then click it; fall back to the view tab
  const door = async (label) => {
    const sel = `.pano__doors .door[aria-label$="${label}"]`;
    for (let i = 0; i < 70; i++) {
      const ok = await page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).visibility !== 'hidden' && r.x > 200 && r.right < innerWidth - 200; }, sel);
      if (ok) { await wait(1400); return click(sel, 500); }
      await page.mouse.wheel(0, 70); await wait(100);
    }
    console.log('  door via tab', label);
    const t = await page.evaluate((l) => { const e = [...document.querySelectorAll('[data-viewer] [role=tab]')].find((x) => x.textContent.trim() === l); if (!e) return null; e.setAttribute('data-film', l); return 1; }, label);
    if (t) await click(`[data-film="${label}"]`);
  };
  const back = async () => { await click('.viewer__back'); await wait(2500); };
  const toTower = async (y = 1989) => {
    await page.evaluate((y) => scrollTo(0, y), y); await wait(2500);
  };
  const shoot = (name) => page.screenshot({ path: path.join(OUT, `chk-${name}.jpg`), type: 'jpeg', quality: 60 });

  // 1. Arrival
  mark('hero'); await wait(4500);
  await move(1100, 600, 1500); await wait(800);
  mark('scroll'); await wheel(60, 34, 110); await wait(2500);
  await shoot('tower');

  // 2. Tower floors
  mark('tower');
  await wheel(-60, 9, 130); await wait(1500);
  for (const f of [3, 9, 17]) await hover(`.floor[data-n="${f}"]`, 1400);
  await wheel(60, 17, 130); await wait(1500);
  for (const f of [23, 26, 27]) await hover(`.floor[data-n="${f}"]`, 1400);
  await shoot('tower-hover');

  // 3. City Room, floor 17
  mark('city');
  await click('.floor[data-n="17"]'); await wait(3500); await shoot('veranda');
  mark('veranda'); await wheel(80, 14, 140); await wait(1500);
  await click('.veranda [data-door="0"]'); await wait(2500);
  await click('.veranda [data-open]'); await wait(5000); await shoot('city-bed');
  mark('city-bed'); await move(960, 560); await wheel(70, 30, 110); await wait(1200);
  mark('city-bath'); await door('Bath'); await wait(4500); await wheel(70, 30, 110); await wait(1200); await shoot('city-bath');
  await door('Bedroom'); await wait(4000);
  mark('city-terrace'); await door('Terrace'); await wait(4500); await wheel(70, 26, 110); await wait(1200); await shoot('city-terrace');
  await back(); await back(); await shoot('after-city');

  // 4. House Suite, floor 23
  await toTower();
  mark('suite'); await click('.floor[data-n="23"]'); await wait(3500);
  await wheel(80, 12, 140); await wait(1200);
  await click('.veranda [data-door="0"]'); await wait(2500);
  await click('.veranda [data-open]'); await wait(5000); await shoot('suite-1');
  mark('suite-living'); await move(960, 560); await wheel(70, 30, 110); await wait(1000);
  mark('suite-bath'); await door('Bath'); await wait(4500); await wheel(70, 28, 110); await wait(1000); await shoot('suite-bath');
  await door('Living'); await wait(4000);
  mark('suite-terrace'); await door('Terrace'); await wait(4500); await wheel(70, 26, 110); await wait(1000); await shoot('suite-terrace');
  await back(); await back();

  // 5. Gym & pool (26), Roof (27)
  await toTower(2500);
  mark('gym'); await click('.floor[data-n="26"]'); await wait(3500); await shoot('foyer26');
  await click('.foyer__open'); await wait(5000); await move(960, 560); await wheel(70, 32, 110); await wait(1200); await shoot('gym');
  mark('pool'); await door('Pool'); await wait(4500); await wheel(70, 28, 110); await wait(1200); await shoot('pool');
  await back(); await back();
  await toTower(2500);
  mark('roof'); await click('.floor[data-n="27"]'); await wait(3500);
  await click('.foyer__open'); await wait(5000); await move(960, 560); await wheel(70, 32, 110); await wait(1200); await shoot('roof');
  await back(); await back();

  // 6. Lobby 360, reception directory, lift
  await toTower();
  mark('lobby'); await move(960, 560); await wheel(70, 30, 120); await wait(4500); await shoot('lobby');
  await wheel(60, 20, 110); await wait(1000);
  mark('reception'); await door('Reception'); await wait(3500); await shoot('desk');
  for (const r of [5, 12, 18, 24]) await hover(`.dir__row[data-n="${r}"]`, 1100);
  mark('lift'); await click('.reception__lift'); await wait(3500); await shoot('lift');
  await click('.lift__key[data-n="20"]'); await wait(9000); await shoot('lift-ride');
  mark('arrive'); await click('.lift__out'); await wait(4000); await shoot('lift-out');
  await wheel(80, 10, 140); await wait(1500);

  // 7. Rooms & Reserve
  mark('rooms'); await click('a[href="#rooms"]'); await wait(4500); await shoot('rooms');
  await move(1300, 500, 900); await wait(1500);
  mark('reserve'); await click('a[href="#reserve"]'); await wait(5000); await shoot('reserve');
  await move(1000, 650, 900); await wait(3000);
  mark('end');

  await cdp.send('Page.stopScreencast');
  await wait(300);
  fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ steps, frames, end: now(), errs }, null, 1));
  console.log('frames', frames.length, 'errors', errs.length, errs.slice(0, 3));
  await browser.close();
})();
