// Makey Holiday — game test harness.
// Usage (server must be running: cd makey-holiday && python3 -m http.server 8765):
//   node tools/test-game.cjs <gameId> [--level N] [--mode play|remix] [--speed 4] [--timeout 240] [--no-bot]
// What it does: loads play/index.html?game=<id>, fails on page errors / console errors, screenshots the intro,
// screenshots mid-play every ~6 s (up to 6 shots), runs window.__game.bot() and expects a 'complete' event,
// then checks destroy() leaves no errors. Shots land in shots/<gameId>/. Exit code 0 = pass.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const id = args[0];
if (!id) { console.error('usage: node tools/test-game.cjs <gameId> [--level N] [--mode remix] [--speed 4]'); process.exit(2); }
const opt = (n, d) => { const i = args.indexOf('--' + n); return i > -1 ? args[i + 1] : d; };
const level = opt('level', '1'), mode = opt('mode', 'play'), speed = opt('speed', '4');
const timeout = Number(opt('timeout', '240')) * 1000;
const port = opt('port', '8765');
const noBot = args.includes('--no-bot');
const outDir = path.join(__dirname, '..', 'shots', id + (mode === 'remix' ? '-remix' : '') + (level !== '1' ? '-L' + level : ''));
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  const url = `http://localhost:${port}/play/index.html?game=${id}&level=${level}&mode=${mode}&speed=${speed}&seed=test`;
  console.log('open', url);
  await page.goto(url);
  try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); }
  catch { errors.push('never became __ready'); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(outDir, '00-intro.png') });
  const hasGame = await page.evaluate(() => !!(window.__game && window.__game.bot && window.__game.state && window.__game.win));
  if (!hasGame) errors.push('window.__game missing bot/state/win');
  const errCard = await page.evaluate(() => (window.__events || []).find((e) => e.event === 'error'));
  if (errCard) errors.push('host error event: ' + JSON.stringify(errCard).slice(0, 500));

  let completed = false;
  if (hasGame && !noBot) {
    const t0 = Date.now();
    page.evaluate(() => window.__game.bot().then((r) => { window.__botDone = true; window.__botResult = r; }, (e) => { window.__botDone = true; window.__botErr = String(e && e.stack || e); }));
    let shot = 1;
    while (Date.now() - t0 < timeout) {
      await page.waitForTimeout(1000);
      const done = await page.evaluate(() => ({ d: !!window.__botDone, err: window.__botErr, c: (window.__events || []).some((e) => e.event === 'complete') }));
      if (done.err) { errors.push('bot threw: ' + done.err); break; }
      if (shot <= 8 && (Date.now() - t0) > shot * 5000) {
        await page.screenshot({ path: path.join(outDir, String(shot).padStart(2, '0') + '-play.png') });
        shot++;
      }
      if (done.c || done.d) { completed = done.c; break; }
    }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(outDir, '99-end.png') });
    if (!completed) {
      const st = await page.evaluate(() => { try { return JSON.stringify(window.__game.state()); } catch (e) { return 'state() threw ' + e; } });
      errors.push('bot did not reach complete within ' + timeout / 1000 + ' s. state=' + String(st).slice(0, 800));
    }
    const ev = await page.evaluate(() => (window.__events || []).map((e) => e.event + (e.stars ? ':' + e.stars : '')).join(' '));
    console.log('events:', ev, '| seconds:', Math.round((Date.now() - t0) / 1000));
  }
  // win() + destroy plumbing on a fresh load
  if (hasGame) {
    await page.goto(url);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.evaluate(() => window.__game && window.__game.win());
    await page.waitForTimeout(2500);
    const c2 = await page.evaluate(() => (window.__events || []).some((e) => e.event === 'complete'));
    if (!c2) errors.push('win() did not produce a complete event');
    await page.evaluate(() => window.__host && window.__host.destroy());
    await page.waitForTimeout(500);
  }
  await browser.close();
  const real = errors.filter((e) => !/GL Driver Message|GPU stall/.test(e));
  if (real.length) { console.log('FAIL', id); for (const e of real) console.log('  -', e); process.exit(1); }
  console.log('PASS', id, '(shots in ' + path.relative(process.cwd(), outDir) + ')');
})().catch((e) => { console.error('harness crashed', e); process.exit(1); });
