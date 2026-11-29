// Run from a folder where puppeteer-core is installed, with the site being served:
//   node D:/projects/portfolio/tools/frames.mjs http://127.0.0.1:8000/
// Scrolls the whole route at a steady pace and counts frames that took longer than 33 ms (a visible hitch).
// It opens a real Chrome window: headless Chrome rasterises in software, so its frame times say nothing about a graphics card.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const puppeteer = createRequire(process.cwd() + '/')('puppeteer-core');
const [url = 'http://127.0.0.1:8000/'] = process.argv.slice(2);
const TICKS = 600;
// Chrome stops drawing a covered window, which would freeze the count, so keep it drawing.
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
  args: ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });

const screens = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

for (const [name, viewport] of Object.entries(screens)) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'), { timeout: 90000 });
  await new Promise(r => setTimeout(r, 800));
  const { deltas, end, max } = await page.evaluate(ticks => new Promise(done => {
    const max = document.documentElement.scrollHeight - innerHeight, deltas = [];
    let i = 0, last;
    const tick = t => {
      if (last !== undefined) deltas.push(t - last);
      last = t;
      scrollTo(0, max * ++i / ticks);
      if (i < ticks) requestAnimationFrame(tick);
      else requestAnimationFrame(() => done({ deltas, end: scrollY, max }));
    };
    requestAnimationFrame(tick);
  }), TICKS);
  assert.ok(deltas.length >= 500, `${name}: only ${deltas.length} frames recorded`);
  assert.ok(Math.abs(end - max) <= 2, `${name}: stopped at ${end} of ${max}`);
  const long = deltas.filter(d => d > 33);
  console.log(`${name}: ${deltas.length} frames, ${long.length} over 33 ms, worst ${Math.round(Math.max(...deltas))} ms`);
  await page.close();
}
await browser.close();
