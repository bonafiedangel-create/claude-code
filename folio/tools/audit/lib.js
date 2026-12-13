const { chromium } = require('playwright');
const URL = 'http://localhost:8765/index.html';
const FX = __dirname + '/fx/';
const SH = __dirname + '/shots/'; require('fs').mkdirSync(SH, { recursive: true });
// Speech stub: records speak/cancel and tracks overlap. speakMs controls utterance length.
const speechStub = () => {
  const log = (window.__speech = { calls: [], active: 0, maxActive: 0, cancels: 0, pauses: 0, resumes: 0 });
  let cur = null, timer = null;
  class U { constructor(t) { this.text = t; } }
  window.SpeechSynthesisUtterance = U;
  const ss = {
    speaking: false, pending: false, paused: false,
    getVoices: () => [{ name: 'Samantha', lang: 'en-US', default: true }],
    addEventListener() {}, removeEventListener() {},
    speak(u) { log.calls.push({ text: u.text, t: Date.now() }); log.active++; log.maxActive = Math.max(log.maxActive, log.active); cur = u; ss.speaking = true;
      setTimeout(() => u.onstart && u.onstart(), 0);
      timer = setTimeout(() => { if (cur === u) { log.active--; ss.speaking = false; cur = null; u.onend && u.onend(); } }, window.__speakMs || 1500); },
    cancel() { log.cancels++; if (cur) { const u = cur; cur = null; clearTimeout(timer); log.active--; ss.speaking = false; u.onerror && u.onerror({ error: 'interrupted' }); } },
    pause() { log.pauses++; ss.paused = true; }, resume() { log.resumes++; ss.paused = false; }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
};
async function open(opts = {}) {
  const browser = opts.browser || await chromium.launch();
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true }, opts.ctx || {}));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  if (opts.speech !== false) await page.addInitScript(speechStub);
  // The older checks measure the live-voice path; opts.clips keeps the recorded clips on.
  if (!opts.clips) await page.addInitScript(() => { let c; Object.defineProperty(window, 'FOLIO_CONFIG', { configurable: true, get: () => c, set: (v) => { if (v && v.voice) v.voice.clips = {}; c = v; } }); });
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(URL);
  await page.waitForSelector('#main h1');
  return { browser, ctx, page, errors };
}
const pick = async (page, trigger, file) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click(trigger)]); await fc.setFiles(FX + file); };
const settle = (page, ms = 350) => page.waitForTimeout(ms);
module.exports = { open, pick, settle, URL, FX, SH, chromium };
