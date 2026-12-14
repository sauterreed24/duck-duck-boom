#!/usr/bin/env node
// The random host: seeded, reproducible shows of both games with a host who does everything at once (Space, S, R, T,
// P, M, N, clicks and taps anywhere, window resizes, a hidden tab) and a roster of awkward names. After every show:
//   - no page error, and the show reached the crowning;
//   - nothing drawn or written on the page reads "undefined", "NaN", "[object" or still has a {placeholder} in it;
//   - every distance / time equals a calm host's show with the same seed and roster (fairness);
//   - the page reloads to a working title with its saved data.
// Each case prints one line; a failing case prints what to re-run:  node eval/fuzz.js 1 <case number>
//   node eval/fuzz.js [cases=24] [first case=0]
const { devices } = require('playwright');
const { openGame } = require('./harness');

const COUNT = +(process.argv[2] || 24), FIRST = +(process.argv[3] || 0);
const DAYS = ['2026-01-09', '2026-02-14', '2026-03-30', '2026-04-01', '2026-06-17', '2026-07-04', '2026-08-21', '2026-10-31', '2026-12-25', '2027-02-02'];
const long = n => Array.from({ length: n }, (_, i) => 'Player ' + (i + 1));
// (names a real team could type, and names that break careless code: a word Bill says, markup, text-replace patterns)
const ROSTERS = [
  ['Solo'],
  ['Ada', 'Bo'],
  long(11),
  long(40),
  ['Bill', 'Folks', 'Duck', 'Everybody', 'Thunderbill', 'Loaf', 'River', 'Bread'],
  ['Maximilian Featherstonehaugh-Cholmondeley III', 'Wolfeschlegelsteinhausenbergerdorff', 'Al', 'A very long name with many many words in it indeed', 'Bo'],
  ['Zoë 🦆', '李雷', 'محمد', 'Åsa-Öberg', 'Ñandú', '🔥🔥🔥', "O'Neil", 'Jean-Luc'],
  ['<b>Bold</b>', 'Tom & Jerry', '"Quote"', '$& $1 $$', 'a\\b', '100%', 'x<y>z', '#1'],
  ['Sam', 'sam', 'SAM', 'Sam ', 'Sam2', 'Samantha'],
  ['1', '2', '3', '4', '5', '6', '7'],
  ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'],
  long(23),
];
const BAD = /undefined|NaN|\{\w+\}|\[object|Infinity/;
// every text the canvas draws passes through here; the page's own words are read at the end
const INIT = `(() => { window.__bad = []; const P = CanvasRenderingContext2D.prototype, f = P.fillText;
  P.fillText = function (s) { if (${BAD}.test(String(s)) && window.__bad.length < 12) window.__bad.push(String(s).slice(0, 80)); return f.apply(this, arguments); }; })();`;

function rng(seed) { let x = (seed * 2654435761 + 12345) >>> 0; return () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296; }; }
function caseOf(i) {
  const r = rng(i + 1), pick = a => a[Math.floor(r() * a.length)];
  const game = pick(['cannon', 'race', 'race', 'cannon', 'classic']);
  let names = ROSTERS[i % ROSTERS.length];
  if (game === 'classic' && names.length > 5) names = names.slice(0, 5);   // (one flight at a time: keep it short)
  return { i, game, names, day: pick(DAYS), seed: Math.floor(r() * 4294967296), len: pick(['sprint', 'classic']), touch: r() < 0.3, bonus: r() < 0.3, turbo: r() < 0.3, auto: r() < 0.25 };
}

const steps = (page, n) => page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(i % 3 === 0 || i === n - 1); }, n);
const state = page => page.evaluate(() => ({
  screen: S.screen, phase: L.phase === 'salvo' ? SV.phase : L.phase === 'derby' ? 'derby:' + DB.phase : L.phase, big: Big.label, enabled: Big.enabled, iris: Iris.t, paused: S.paused,
  modal: typeof Modal !== 'undefined' && !!Modal.isOpen, crowned: typeof RS !== 'undefined' && !!RS.crowned,
  bx: VIEW.rot ? VIEW.ox + 1080 * VIEW.scale - Big.y * VIEW.scale : Big.x * VIEW.scale + VIEW.ox, by: VIEW.rot ? VIEW.oy + Big.x * VIEW.scale : Big.y * VIEW.scale + VIEW.oy, vw: innerWidth, vh: innerHeight,
}));
const results = page => page.evaluate(() => S.race ? Object.fromEntries(Object.entries(S.race.results).map(([k, r]) => [k, [Math.round(r.dist * 100) / 100, r.time == null ? null : Math.round(r.time * 1000) / 1000]])) : null);

// one show; wild = the random host, otherwise a calm one who only presses the big button
async function show(browser, c, wild) {
  const g = await openGame({ browser, date: c.day, init: INIT, device: c.touch ? devices['iPhone 13 landscape'] : null });
  const page = g.page, r = rng(c.i * 7919 + 17);
  const out = { errors: g.errors, log: [] };
  try {
    await page.evaluate(c => {
      S.dbg.seed = c.seed; S.settings.practice = false; S.settings.game = c.game === 'race' ? 'race' : 'cannon'; S.settings.raceLen = c.len;
      S.settings.salvo = c.game !== 'classic'; S.settings.bonusAmmo = c.bonus; S.settings.autoAdvance = false;
    }, c);
    const press = async st => { if (c.touch) await page.touchscreen.tap(st.bx, st.by); else await page.keyboard.press('Space'); };
    // to the roster, and today's names in
    await steps(page, 30); await press(await state(page)); await steps(page, 30);
    if ((await state(page)).screen !== 'roster') { out.fail = 'never reached the roster'; return out; }
    if (c.touch) await page.evaluate(names => { S.roster = names.map((name, i) => ({ name, team: i % 3, checked: true })); Roster.render(); }, c.names);
    else { await page.fill('#paste', c.names.join('\n')); await page.click('#onlybtn'); await steps(page, 10); await page.mouse.click(5, 5); }
    // (Bonus Ammo: a seeded 0 to 3 extra shots each, so the bonus volleys really fly)
    if (c.bonus) await page.evaluate(k => { S.roster.forEach((p, i) => { p.ammo = (i * 7 + k) % 4; }); }, c.i);
    out.ticked = await page.evaluate(() => S.roster.filter(p => p.checked).map(p => p.name));
    if (wild) await page.evaluate(c => { S.settings.turboDefault = c.turbo; S.settings.autoAdvance = c.auto; }, c);
    const keys = ['s', 'r', 't', 'p', 'm', 'n'];
    let hidden = false, pausedFor = 0;
    for (let f = 0; f < 60 * 900; ) {
      const st = await state(page);
      if (st.screen === 'results' && st.crowned) { out.crowned = true; break; }
      if (st.modal) { const x = c.touch && await page.$('#sclose'); if (x) await x.tap(); else await page.keyboard.press('Escape'); }
      if (st.paused && ++pausedFor > 3) { await page.keyboard.press('p'); pausedFor = 0; if ((await state(page)).paused && c.touch) await page.evaluate(() => { S.paused = false; }); }
      if (!st.paused) pausedFor = 0;
      // (the wild host leaves the roster and any open box alone: unticking a player or pressing "Erase everything" is a
      // different show, not a bug; the pause menu, the river and every other screen are fair game)
      if (wild && st.screen !== 'roster' && !st.modal) {
        const a = r();
        if (a < 0.30) await press(st);
        else if (a < 0.55 && !c.touch) { const k = keys[Math.floor(r() * keys.length)]; out.log.push(k); await page.keyboard.press(k); }
        else if (a < 0.75) { const x = Math.floor(r() * st.vw), y = Math.floor(r() * st.vh); out.log.push('@' + x + ',' + y); if (c.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); }
        else if (a < 0.79 && !c.touch) { const w = 420 + Math.floor(r() * 1500), h = 320 + Math.floor(r() * 800); out.log.push('size ' + w + 'x' + h); await page.setViewportSize({ width: w, height: h }); }
        else if (a < 0.82) { hidden = !hidden; out.log.push(hidden ? 'hide' : 'show'); await page.evaluate(h => { Object.defineProperty(document, 'hidden', { get: () => h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden); }
        else if (a < 0.86 && !c.touch) await page.mouse.move(Math.floor(r() * st.vw), Math.floor(r() * st.vh));
      }
      if (st.enabled && st.iris < 0 && !(st.screen === 'results' && st.big === 'DONE')) await press(st);
      // (a click can lead out of the show: back on the title or the roster, the host carries on with the big button)
      const n = wild ? 3 + Math.floor(r() * 24) : 12;
      await steps(page, n); f += n;
    }
    const st = await state(page);
    out.end = st.screen + '/' + st.phase + (st.paused ? ' paused' : '') + (st.modal ? ' modal' : '');
    out.results = await results(page);
    await steps(page, 240);   // the crowning plays out
    out.bad = await page.evaluate(B => window.__bad.concat((document.body.innerText.match(new RegExp(B, 'g')) || []).map(s => 'page: ' + s)), BAD.source);
    out.saved = await page.evaluate(() => !!S.race && S.history.some(h => h.id === S.race.id));
    // the page comes back after a reload, with its history
    await page.reload(); await page.waitForFunction(() => typeof S !== 'undefined'); await steps(page, 30);
    const back = await page.evaluate(() => ({ screen: S.screen, big: Big.label, hist: S.history.length, self: null }));
    out.reload = back.screen + '/' + back.big + '/' + back.hist;
    out.reloadOk = back.screen === 'title' && back.hist >= 1;
  } catch (e) { out.fail = String(e).slice(0, 200); }
  finally { await g.close(); }
  return out;
}

async function main() {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  let failed = 0;
  for (let i = FIRST; i < FIRST + COUNT; i++) {
    const c = caseOf(i);
    const calm = await show(browser, c, false), wild = await show(browser, c, true);
    const why = [];
    for (const [tag, o] of [['calm', calm], ['wild', wild]]) {
      if (o.fail) why.push(tag + ': ' + o.fail);
      if (o.errors.length) why.push(tag + ': page error ' + o.errors[0].slice(0, 160));
      if (!o.crowned) why.push(tag + ': no crowning (ended ' + o.end + ')');
      if (o.bad && o.bad.length) why.push(tag + ': on screen "' + o.bad.slice(0, 3).join('" "') + '"');
      if (o.crowned && !o.saved) why.push(tag + ': the show was not saved');
      if (o.crowned && !o.reloadOk) why.push(tag + ': after a reload ' + o.reload);
    }
    // (the wild host may take a duck out through the pause menu: every duck that did play must have the calm show's result)
    if (calm.crowned && wild.crowned) { const ks = Object.keys(wild.results || {}); if (!ks.length || ks.some(k => JSON.stringify((calm.results || {})[k]) !== JSON.stringify(wild.results[k]))) why.push('the random host changed a result'); }
    if (calm.results && Object.keys(calm.results).length !== (calm.ticked || []).length) why.push('calm: ' + Object.keys(calm.results).length + ' results for ' + (calm.ticked || []).length + ' ducks');
    const tag = c.game + (c.game === 'race' ? ' ' + c.len : '') + ', ' + c.names.length + ' ducks (' + String(c.names[0]).slice(0, 12) + '...), ' + c.day + (c.touch ? ', touch' : '') + (c.bonus ? ', bonus ammo' : '') + (c.turbo ? ', turbo' : '') + (c.auto ? ', auto' : '');
    console.log((why.length ? 'FAIL ' : 'PASS ') + 'case ' + i + ': ' + tag + (why.length ? '\n     ' + why.join('\n     ') + '\n     last inputs: ' + wild.log.slice(-12).join(' ') : ''));
    if (why.length) failed++;
  }
  await browser.close();
  console.log(failed ? failed + ' OF ' + COUNT + ' CASES FAILED' : 'ALL ' + COUNT + ' CASES PASSED');
  process.exitCode = failed ? 1 : 0;
}
main().catch(e => { console.error(e); process.exit(1); });
