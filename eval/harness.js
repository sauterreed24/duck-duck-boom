// Loads index.html in headless Chromium with the in-page bot (bot.js) and returns a page you can call EVAL.* on.
const path = require('path');
const fs = require('fs');
const os = require('os');
const url = require('url');
const { chromium } = require('playwright');

// DDB_GAME=path/to/variant.html evaluates a candidate copy instead of the game itself
const GAME = 'file://' + path.resolve(process.env.DDB_GAME || path.join(__dirname, '..', 'index.html'));
const BOT = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');

// (opts.font: the same game in another font. It embeds none, so names are as wide as the machine's own font makes them:
// 'DejaVu Sans' is about the widest a real screen shows, and what GitHub's machines have)
function inFont(family) {
  const q = s => '"' + s + '"', src = fs.readFileSync(url.fileURLToPath(GAME), 'utf8');
  const out = src.replace(/^const FONT = .*$/m, "const FONT = '" + q(family) + "';").replace(/--font: *[^;]*;/, '--font: ' + q(family) + ';');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ddb-')), 'index.html');
  fs.writeFileSync(file, out);
  return 'file://' + file;
}

async function openGame(opts) {
  opts = opts || {};
  const browser = opts.browser || await chromium.launch();
  // (opts.device: a Playwright device, e.g. devices['iPhone 13 landscape'], for a touch-only phone host)
  const ctx = await browser.newContext(opts.device ? Object.assign({}, opts.device, { deviceScaleFactor: 1 }) : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // the wall-clock date is fixed (the title, "today's show" and the day's ducks follow it); timers still run
  if (opts.date) await page.clock.setFixedTime(new Date(opts.date + 'T10:00:00'));
  if (opts.init) await page.addInitScript(opts.init);   // (e.g. a stand-in for a browser API Chromium doesn't have)
  if (!opts.live) await page.addInitScript(BOT);
  await page.goto((opts.font ? inFont(opts.font) : GAME) + (opts.query || ''));
  await page.waitForFunction(() => typeof S !== 'undefined');
  return { browser, ctx, page, errors, close: async () => { await ctx.close(); if (!opts.browser) await browser.close(); } };
}

// Seed sets. "train" is what changes are tuned against; "holdout" is never tuned against (a change only counts if it
// also holds there). Days spread through a year so seasons, modifiers and courses all vary.
function days(year, count, offset) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(year, 0, 1 + offset + Math.floor(i * 365 / count), 12);
    out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
  }
  return out;
}
function seedSet(name, n) {
  // two races per day, seeds derived from the set name so sets never overlap
  const h = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x >>> 0; };
  if (name === 'train') return days(2026, 40, 3).flatMap((d, i) => [0, 1].map(j => ({ day: d, seed: h('train' + i + ':' + j), n })));
  if (name === 'train2') return days(2026, 40, 5).flatMap((d, i) => [0, 1].map(j => ({ day: d, seed: h('trainB' + i + ':' + j), n })));
  if (name === 'holdout') return days(2027, 30, 2).flatMap((d, i) => [0, 1].map(j => ({ day: d, seed: h('holdout' + i + ':' + j), n })));
  if (name === 'quickH') return days(2027, 12, 6).map((d, i) => ({ day: d, seed: h('quickH' + i), n }));
  if (name === 'quick') return days(2026, 12, 3).map((d, i) => ({ day: d, seed: h('quick' + i), n }));
  throw new Error('unknown seed set ' + name);
}

// Duck Race name tags: one race's numbers, from EVAL.runRace({ labels: true }). Ducks in the picture for under two
// seconds are left out (a duck that swims straight through has nothing to measure).
function labelStats(r) {
  const L = r.labels, d = L.ducks.filter(x => x.vis > 2);
  const asc = a => a.slice().sort((x, y) => x - y), sh = asc(d.map(x => x.share)), gp = asc(d.map(x => x.gap));
  const r2 = x => Math.round(x * 100) / 100, r1 = x => Math.round(x * 10) / 10;
  return {
    n: r.n, ducks: d.length, secs: r1(L.secs),
    medianShare: r2(sh[sh.length >> 1]), minShare: r2(sh[0]),
    gapMax: r1(gp[gp.length - 1]), gapP90: r1(gp[Math.min(gp.length - 1, Math.floor(gp.length * 0.9))]),
    minSpells: Math.min.apply(null, d.map(x => x.spells)), never: d.filter(x => !x.spells).length,
    flick: L.flick, tagMean: r1(L.tagMean), tagMax: L.tagMax, stackMean: r2(L.stackMean), stackMax: L.stackMax, overlaps: L.overlaps, undrawn: L.undrawn,
    // the share of call-out time (SPLASH! and the like) drawn over a duck that wears no name tag
    anon: Math.round((L.anonS || 0) / Math.max(1e-9, L.callS || 0) * 100) / 100,
    // how much of the time a tag is up another one crosses it (tags that change places glide past each other)
    cross: Math.round((L.cross || 0) * 1000) / 1000,
    // the share of all duck-time in the picture spent with the duck's middle under another duck's tag
    under: Math.round(d.reduce((a, x) => a + x.under, 0) / Math.max(1e-9, d.reduce((a, x) => a + x.vis, 0)) * 1000) / 1000,
  };
}

module.exports = { openGame, seedSet, labelStats, GAME };
