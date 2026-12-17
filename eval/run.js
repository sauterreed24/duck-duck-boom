#!/usr/bin/env node
// Duck Duck BOOM! evaluator: plays seeded salvo shows with the real game code and prints the scorecard.
//   node eval/run.js                 train seeds (what changes are tuned against)
//   node eval/run.js --set holdout   held-out seeds (never tuned against)
//   node eval/run.js --quick         12 shows, for a fast look
//   node eval/run.js --json out.json also write every number
// Bots: the "prompt host" presses the big button the moment it lights up (sim-only shows, no drawing); the rendered
// pass draws every frame to time it and to read what actually reached the screen. Scripted playthroughs (menus,
// pause, reload, a key-mashing host) are in eval/play.js.
const fs = require('fs');
const path = require('path');
const { openGame, seedSet, labelStats } = require('./harness');

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const SET = opt('--set') || (opt('--quick') ? 'quick' : 'train');

const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

function mentions(text, name) { let i = text.indexOf(name); while (i >= 0) { const a = text[i - 1], b = text[i + name.length]; if (!(a && /\w/.test(a)) && !(b && /\w/.test(b))) return true; i = text.indexOf(name, i + 1); } return false; }
// WCAG contrast ratio of two #rrggbb colours
function contrast(a, b) {
  const L = h => { if (h === '#fff' || h === 'white') h = '#ffffff'; const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// ---- per-show measurements ----
function measure(r) {
  const fl = r.bill.filter(b => b.T >= 0 && b.T <= r.dur + 0.5);
  const keys = r.res.map(x => x.k);
  // Bill's lines about one duck: can the audience tell whose duck it is? Strict: the player's name is on screen with
  // the line (in the text, or on the caption bar's name chip). Loose also counts a call-out over that duck at the
  // same moment (it hangs over the duck wearing the player's name tag).
  const about = fl.filter(b => b.keys.length);
  const strict = about.filter(b => b.keys.every(k => mentions(b.text, r.players[k]) || (b.chip || []).includes(k)));
  const loose = about.filter(b => strict.includes(b) || b.keys.every(k => r.tags.some(t => t.key === k && t.T >= b.T - 1.5 && t.T <= b.T + 0.5)));
  // everyone's moment: a duck the show pointed at (a call-out over it, or Bill naming it) during the flight
  const named = new Set(); fl.forEach(b => b.keys.forEach(k => named.add(k)));
  const pointed = new Set([...named, ...r.tags.map(t => t.key)]);
  // the lead story
  const win = r.res[0].k, leads = r.leads.filter(l => l[1]);
  let lock = 0; for (const l of leads) if (l[1] === win) lock = l[0]; else lock = lock;
  const lastWin = leads.map(l => l[1]).lastIndexOf(win);
  const lockT = lastWin >= 0 ? leads[lastWin][0] : r.dur;
  // commentary
  const ts = fl.map(b => b.T).concat([0, r.dur]).sort((a, b) => a - b);
  let gap = 0; for (let i = 1; i < ts.length; i++) gap = Math.max(gap, ts[i] - ts[i - 1]);
  // lines about one duck that name nobody ("WRONG WAY! WRONG WAY!"): does the caption bar say whose duck?
  const un = fl.filter(b => b.unnamed);
  const texts = r.bill.map(b => b.text), rep = texts.length - new Set(texts).size, trunc = r.bill.filter(b => b.trunc).length;
  // results page: a highlight row (and the copied text's highlight) says whose duck each duck it mentions is
  const hlOk = t => { const ds = (r.people || []).filter(p => mentions(t, p.duck)); return ds.every(p => mentions(t, p.name)); };
  const rows = r.hlRows || [];
  return {
    hlNamed: rows.length ? rows.filter(x => hlOk(x.text)).length / rows.length : 1, hlCut: rows.filter(x => x.lines > 2).length,
    hlWrapped: rows.filter(x => x.lines > 1).length, copyNamed: r.copyHl ? (hlOk(r.copyHl) ? 1 : 0) : 1,
    // award cards: one that names another duck says whose; no card cut off
    cardsNamingDuck: (r.awardCards || []).filter(c => (r.people || []).some(p => mentions(c.text, p.duck))).length,
    cardsNamed: (r.awardCards || []).filter(c => (r.people || []).some(p => mentions(c.text, p.duck)) && hlOk(c.text)).length,
    cardsCut: (r.awardCards || []).filter(c => c.cut).length,
    linkedStrict: about.length ? strict.length / about.length : 1, linkedLoose: about.length ? loose.length / about.length : 1, aboutN: about.length,
    pointed: pointed.size / keys.length, unseen: keys.length - pointed.size,
    lockFrac: Math.min(1, lockT / r.dur), leadChanges: Math.max(0, leads.length - 1),
    margin: r.res[0].d - r.res[1].d, closeFinish: (r.res[0].d - r.res[1].d) < 0.1 * Math.max(1, r.res[0].d),
    dur: r.dur, toFire: r.toFire, gap, repeats: rep, trunc, unN: un.length, unChip: un.filter(b => b.chip.length).length,
    flockTag: r.bill.filter(b => b.flockTag).length, doubled: r.bill.filter(b => b.doubled).length,
  };
}

function summarize(ms) {
  const col = k => ms.map(m => +m[k]);
  return {
    shows: ms.length,
    linkedStrict: { mean: r2(mean(col('linkedStrict'))), p10: r2(q(col('linkedStrict'), 0.1)) },
    linkedLoose: { mean: r2(mean(col('linkedLoose'))), p10: r2(q(col('linkedLoose'), 0.1)) },
    pointed: { mean: r2(mean(col('pointed'))), p10: r2(q(col('pointed'), 0.1)), unseenMean: r2(mean(col('unseen'))) },
    lockFrac: { p50: r2(q(col('lockFrac'), 0.5)), p25: r2(q(col('lockFrac'), 0.25)), p75: r2(q(col('lockFrac'), 0.75)) },
    leadChanges: { mean: r2(mean(col('leadChanges'))), p10: q(col('leadChanges'), 0.1) },
    closeFinish: r2(mean(col('closeFinish'))),
    margin: { p50: Math.round(q(col('margin'), 0.5)), p90: Math.round(q(col('margin'), 0.9)) },
    dur: { p10: r1(q(col('dur'), 0.1)), p50: r1(q(col('dur'), 0.5)), p90: r1(q(col('dur'), 0.9)), max: r1(Math.max(...col('dur'))) },
    toFire: { p50: r1(q(col('toFire'), 0.5)), p90: r1(q(col('toFire'), 0.9)) },
    gap: { p50: r1(q(col('gap'), 0.5)), p90: r1(q(col('gap'), 0.9)) },
    repeats: { total: col('repeats').reduce((a, b) => a + b, 0) },
    trunc: { total: col('trunc').reduce((a, b) => a + b, 0) },
    unnamed: { n: col('unN').reduce((a, b) => a + b, 0), chip: col('unChip').reduce((a, b) => a + b, 0) },
    flockTag: col('flockTag').reduce((a, b) => a + b, 0), doubled: col('doubled').reduce((a, b) => a + b, 0),
    cards: { naming: col('cardsNamingDuck').reduce((a, b) => a + b, 0), named: col('cardsNamed').reduce((a, b) => a + b, 0), cut: col('cardsCut').reduce((a, b) => a + b, 0) },
    hl: { named: r2(mean(col('hlNamed'))), copy: r2(mean(col('copyNamed'))), cut: col('hlCut').reduce((a, b) => a + b, 0), wrapped: col('hlWrapped').reduce((a, b) => a + b, 0), rows: ms.length * 3 },
  };
}

async function runSet(g, set, n, draw) {
  const out = [];
  for (const c of seedSet(set, n)) {
    const r = await g.page.evaluate(c => EVAL.runShow(c), Object.assign({}, c, { draw }));
    if (r.error) throw new Error(r.error + ' ' + JSON.stringify(c));
    r.players = Object.fromEntries(r.res.map(x => [x.k, x.k.replace(/^player/, 'Player')]));
    out.push(r);
  }
  return out;
}

// fairness: does any roster slot or team win more than its share? (sim-only, many races)
async function fairness(g, races) {
  return g.page.evaluate(races => {
    const n = 12, wins = new Array(n).fill(0), team = [0, 0, 0];
    const names = Array.from({ length: n }, (_, i) => 'Player ' + (i + 1));
    let days = 0;
    for (let d = 0; d < races / 25; d++) {
      const day = '2026-' + String(1 + (d % 12)).padStart(2, '0') + '-' + String(1 + ((d * 7) % 27)).padStart(2, '0');
      const cond = dailyConditions(day, {}), course = generateCourse(day, cond); days++;
      for (let s = 0; s < 25; s++) {
        const seed = hash('fair', d, s) >>> 0;
        let best = -1e9, bi = 0;
        names.forEach((nm, i) => { const tl = SIM.simulate(flightSeed(seed, personKey(nm), 0), cond, course, generateDuck(hash(nm, day), {}), { driftSeed: seed }); if (tl.final > best) { best = tl.final; bi = i; } });
        wins[bi]++; team[bi % 3]++;
      }
    }
    const N = wins.reduce((a, b) => a + b, 0), e = N / n;
    const chi = wins.reduce((s, w) => s + (w - e) * (w - e) / e, 0);
    return { races: N, wins, team, chi2: chi, df: n - 1 };
  }, races);
}
// runs of daily shows (EVAL.runWeek): per show from the fifth, the share of its lines heard in the four shows before
function weekStats(ws) {
  const sh = [], per = [], weekMed = [];
  for (const w of ws) {
    const mine = [];
    w.shows.forEach(s => per.push(s.heard.length));
    for (let i = 4; i < w.shows.length; i++) {
      const prev = new Set(); for (let j = i - 4; j < i; j++) w.shows[j].heard.forEach(t => prev.add(t));
      const h = w.shows[i].heard; mine.push(h.filter(t => prev.has(t)).length / Math.max(1, h.length));
    }
    const m = mine.slice().sort((a, b) => a - b); weekMed.push(r2(m[(m.length - 1) >> 1])); sh.push(...mine);
  }
  const s = sh.slice().sort((a, b) => a - b);
  return { shows: per.length, median: r2(s[(s.length - 1) >> 1]), max: r2(s[s.length - 1]), mean: r2(mean(sh)), weeks: weekMed, lines: r1(mean(per)), unmatched: ws.reduce((a, w) => a + w.shows.reduce((b, x) => b + x.unmatched, 0), 0) };
}
// chi-square upper tail via Wilson-Hilferty (good enough for a 1% screen)
function chiP(x, k) { const z = (Math.pow(x / k, 1 / 3) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k)); return 0.5 * erfc(z / Math.SQRT2); }
function erfc(x) { const t = 1 / (1 + 0.5 * Math.abs(x)); const y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? y : 2 - y; }

async function main() {
  const t0 = Date.now();
  const g = await openGame();
  const card = { set: SET, at: new Date().toISOString().slice(0, 10) };
  const quick = SET === 'quick';
  const s12 = await runSet(g, SET, 12, false);
  card.n12 = summarize(s12.map(measure));
  card.perShow12 = s12.map(r => Object.assign({ day: r.day, seed: r.seed, winner: r.res[0].k, dist: Math.round(r.res[0].d * 100) / 100 }, measure(r)));
  if (!quick) {
    const small = SET === 'holdout' ? 'quickH' : 'quick';
    const s30 = await runSet(g, small, 30, false);
    card.n30 = summarize(s30.map(measure));
    // a roster typed in lowercase ("player 3"): Bill capitalises a name at the start of a line
    const sl = []; for (const c of seedSet(small, 12)) { const r = await g.page.evaluate(c => EVAL.runShow(c), Object.assign({}, c, { lower: true })); r.players = Object.fromEntries(r.res.map(x => [x.k, x.k])); sl.push(r); }
    card.lower = summarize(sl.map(measure));
    const s5 = await runSet(g, small, 5, false);
    card.n5 = summarize(s5.map(measure));
    const f = await fairness(g, SET === 'holdout' ? 1000 : 1500);
    card.fair = { races: f.races, chi2: r1(f.chi2), p: r2(chiP(f.chi2, f.df)), maxShare: r2(Math.max(...f.wins) / f.races * 12), team: f.team };
  }
  // rendered pass: draw every frame (headless software rendering: compare within one machine only)
  const rd = [];
  for (const c of seedSet('quick', 40).slice(0, 1)) rd.push(await g.page.evaluate(c => EVAL.runShow(c), Object.assign({}, c, { draw: true })));
  const fms = rd.flatMap(r => r.frameMs);
  // (mean, not percentiles: headless Chromium batches canvas work and flushes it every ~8 frames, so single frames
  // read as 3 ms or 140 ms; the mean per frame is what the drawing really costs)
  card.render40 = { frames: fms.length, mean: r1(mean(fms)) };
  // everyone's moment as it reached the screen: call-outs that were actually drawn (a crowded flock drops some) or
  // Bill naming the duck
  const seen = [], told = { n: 0, k: 0 };
  for (const c of seedSet(SET === 'holdout' ? 'quickH' : 'quick', 12).slice(0, quick ? 2 : 6)) {
    const r = await g.page.evaluate(c => EVAL.runShow(c), Object.assign({}, c, { draw: true }));
    const named = new Set(r.drawnKeys); r.bill.filter(b => b.T >= 0 && b.T <= r.dur + 0.5).forEach(b => b.keys.forEach(k => named.add(k)));
    seen.push(named.size / r.res.length);
    // events told: each distance-changing event whose duck got a drawn call-out or a Bill line within a moment
    for (const e of r.evFired) {
      if (e.kind === 'gag' || !e.kind) continue;
      told.n++;
      if (r.drawnTags.some(x => x.key === e.key && x.T >= e.T - 0.5 && x.T <= e.T + 2.5) || r.bill.some(x => (x.keys.includes(e.key) || x.chip.includes(e.key)) && x.T >= e.T - 0.5 && x.T <= e.T + 3) || (r.bigs || []).some(x => x.keys.includes(e.key) && x.T >= e.T - 0.5 && x.T <= e.T + 3)) told.k++;
    }
  }
  card.drawnPointed = { shows: seen.length, mean: r2(mean(seen)), min: r2(Math.min(...seen)) };
  card.told = { events: told.n, share: Math.round(told.k / told.n * 1000) / 1000 };
  // one-by-one mode: a whole show to the crowning
  card.classic = [];
  for (const c of seedSet('quick', 4).slice(0, quick ? 1 : 2)) card.classic.push(await g.page.evaluate(c => { EVAL.runShow(Object.assign({}, c, { mode: 'classic', toResults: true })); return S.screen === 'results' && RS.crowned && Object.keys(S.race.results).length === c.n; }, c));
  // text on team colours (all eight swatches, three at a time)
  const SW = ['#0072B2', '#E69F00', '#CC79A7', '#009E73', '#56B4E9', '#D55E00', '#F0E442', '#7a5cc2'];
  const ink = [];
  for (const tri of [[0, 1, 2], [3, 4, 5], [6, 7, 0]]) ink.push(...await g.page.evaluate(o => EVAL.inkPairs(o), Object.assign({}, seedSet('quick', 12)[1], { swatches: tri.map(i => SW[i]), frames: quick ? 150 : 400 })));
  const worst = {};
  for (const p of ink) { const c = contrast(p.bg, p.ink); if (!(p.bg in worst) || c < worst[p.bg].c) worst[p.bg] = { c: r2(c), ink: p.ink }; }
  card.ink = { min: r2(Math.min(...Object.values(worst).map(w => w.c))), swatches: Object.keys(worst).length, worst };
  // the Duck Race's name tags (check 14): who can be found on the river, from what was drawn (every 3rd frame)
  {
    const small = SET === 'holdout' ? 'quickH' : 'quick', rows = { 12: [], 30: [] };
    const mean = (a, k) => r2(a.reduce((s, x) => s + x[k], 0) / Math.max(1, a.length)), max = (a, k) => Math.max.apply(null, a.map(x => x[k]));
    for (const [n, count] of quick ? [[12, 1]] : [[12, 4], [30, 2]]) for (const c of seedSet(small, n).slice(0, count)) {
      const r = await g.page.evaluate(o => { const r = EVAL.runRace(o); return { n: r.n, labels: r.labels, error: r.error, bill: r.bill, people: r.people, ev: r.ev, tags: r.tags, bad: r.bad, hud: r.hud, at: r.at }; }, { day: c.day, seed: c.seed, n, draw: 3, labels: true });
      if (r.labels) rows[n].push(labelStats(r));
      if (r.bill) {
        // Bill on the river, asked what the cannon's rows 1, 5 and 10 ask: lines said twice in one race, his longest
        // silence while the ducks swim, captions cut off, lines about a duck that do not say whose it is (a name chip
        // on his bar or the player's name in the line), river events with no call-out drawn over that duck
        const q = card.raceTalk = card.raceTalk || { races: 0, repeats: 0, gap: 0, cut: 0, duckLines: 0, unnamed: 0, events: 0, untold: 0, bad: 0, hudGap: 1e9 };
        const texts = r.bill.map(l => l.text), run = r.bill.filter(l => l.ph === 'run');
        q.races++; q.repeats += texts.length - new Set(texts).size; q.cut += r.bill.filter(l => l.trunc).length; q.bad += r.bad.length;
        // (silence is measured over the whole swim, gun to result: a race where he says nothing is one long silence)
        const marks = [r.at.run].concat(run.map(l => l.t), [r.at.result]);
        for (let i = 1; i < marks.length; i++) q.gap = Math.max(q.gap, r2(marks[i] - marks[i - 1]));
        for (const l of r.bill) { const ps = r.people.filter(p => l.text.includes(p.duck)); if (!ps.length) continue; q.duckLines++; if (!ps.every(p => l.who.includes(p.key) || l.text.includes(p.name))) q.unnamed++; }
        // (told: a call-out whose words were drawn at that duck while it swam, one for each thing that happened to it)
        for (const k of Object.keys(r.ev)) { const e = r.ev[k].length, d = r.tags.filter(t => t.key === k && t.ph === 'run' && t.drawn).length; q.events += e; q.untold += Math.max(0, e - d); }
        if (r.hud && r.hud.gap != null) q.hudGap = Math.min(q.hudGap, r.hud.gap);
      } else (card.raceErrors = card.raceErrors || []).push(n + ' ducks, seed ' + c.seed + ': ' + (r.error || 'no tags recorded'));
    }
    card.raceTags = {};
    for (const n of [12, 30]) if (rows[n].length) card.raceTags['n' + n] = { races: rows[n].length, medianShare: mean(rows[n], 'medianShare'), minShare: Math.min.apply(null, rows[n].map(x => x.minShare)), gapMax: max(rows[n], 'gapMax'), gapP90: mean(rows[n], 'gapP90'), never: max(rows[n], 'never'), flick: mean(rows[n], 'flick'), tagMean: mean(rows[n], 'tagMean'), tagMax: max(rows[n], 'tagMax'), overlaps: max(rows[n], 'overlaps'), under: mean(rows[n], 'under'), anon: mean(rows[n], 'anon'), undrawn: max(rows[n], 'undrawn') };
  }
  // check 16, a daily show's freshness: one team's real shows every weekday for two weeks (eight days, quick), twice per
  // game in different seasons. For each show from the fifth on, the share of Bill's lines (as they reached his bar, by
  // template) that the team already heard in the four shows before it. Lines per show alongside: a Bill who talks less
  // would repeat less. In a page of its own, as a team's browser is: what the checks above leave in the page (saved
  // data, settings) changed what Bill said in the river fortnights (round 10: 32.4 lines a show vs 32.55 alone).
  {
    const gw = await openGame({ browser: g.browser });
    const weeks = quick ? [['cannon', '2026-02-02', 8]]
      : SET === 'holdout' ? [['cannon', '2027-03-01', 10], ['cannon', '2027-10-04', 10], ['race', '2027-09-06', 10], ['race', '2027-05-03', 10]]
      : [['cannon', '2026-02-02', 10], ['cannon', '2026-09-07', 10], ['race', '2026-06-01', 10], ['race', '2026-11-02', 10]];
    const by = {};
    for (const [game, start, days] of weeks) {
      const w = await gw.page.evaluate(o => EVAL.runWeek(o), { game, start, days, n: 12 });
      if (w.error) { (card.raceErrors = card.raceErrors || []).push('week: ' + w.error); continue; }
      (by[game] = by[game] || []).push(w);
    }
    card.week = {};
    for (const game of Object.keys(by)) card.week[game] = weekStats(by[game]);
    g.errors.push(...gw.errors);
    await gw.close();
  }
  // the game's own tests (DDB.selfTest() in the browser console): seeding, fairness, saved data, older-browser syntax
  const st = await g.page.evaluate(() => { const r = runSelfTest(); return { ok: !!r.ok, n: r.checks.length, failed: r.checks.filter(c => /FAIL/.test(c)).slice(0, 10) }; });
  card.selfTest = st;
  card.errors = g.errors.length;
  card.pageErrors = g.errors.slice(0, 10);
  // phone tap targets (eval/phone.js): a sideways iPhone, touch only
  if (!quick) card.phone = await require('./phone').targets();
  card.secs = Math.round((Date.now() - t0) / 1000);
  await g.close();
  printCard(card);
  const j = opt('--json'); if (j) fs.writeFileSync(j === true ? path.join(__dirname, 'last.json') : j, JSON.stringify(card, null, 1));
  return card;
}

function printCard(c) {
  const L = [];
  const s = c.n12;
  L.push('Scorecard (' + c.set + ' seeds, ' + s.shows + ' twelve-duck shows' + (c.n30 ? ', ' + c.n30.shows + ' thirty-duck' : '') + ')');
  L.push('1 readability  Bill names whose duck (strict)  n12 ' + s.linkedStrict.mean + (c.n30 ? '  n30 ' + c.n30.linkedStrict.mean : '') + '   loose n12 ' + s.linkedLoose.mean + (c.n30 ? ' n30 ' + c.n30.linkedLoose.mean : ''));
  L.push('1b unnamed    Bill lines about one duck that name nobody, with a name tag on his bar ' + s.unnamed.chip + '/' + s.unnamed.n + (c.n30 ? '  n30 ' + c.n30.unnamed.chip + '/' + c.n30.unnamed.n : '') + '; wrong tags: on whole-flock calls ' + s.flockTag + (c.n30 ? ' (n30 ' + c.n30.flockTag + ')' : '') + ', on lines naming that player ' + s.doubled + (c.lower ? ' (lowercase roster ' + c.lower.doubled + ')' : ''));
  L.push('2 everyone     ducks pointed at in flight       n12 mean ' + s.pointed.mean + ' p10 ' + s.pointed.p10 + (c.n30 ? '  n30 mean ' + c.n30.pointed.mean + ' p10 ' + c.n30.pointed.p10 : '') + (c.n5 ? '  n5 ' + c.n5.pointed.mean : '') + (c.drawnPointed ? '  drawn n12 mean ' + c.drawnPointed.mean + ' min ' + c.drawnPointed.min : ''));
  L.push('3 tension      winner takes lead for good at    p25 ' + s.lockFrac.p25 + ' p50 ' + s.lockFrac.p50 + ' p75 ' + s.lockFrac.p75 + ' of flight; lead changes ' + s.leadChanges.mean + '; close finish ' + s.closeFinish + '; margin p50 ' + s.margin.p50 + ' ft');
  L.push('4 pacing       flight s p10/p50/p90/max         ' + [s.dur.p10, s.dur.p50, s.dur.p90, s.dur.max].join(' / ') + (c.n30 ? '  n30 p90 ' + c.n30.dur.p90 : '') + '; reveal->fire p50 ' + s.toFire.p50 + ' s');
  L.push('5 commentary   longest silence p50/p90 ' + s.gap.p50 + '/' + s.gap.p90 + ' s; repeated lines ' + s.repeats.total + (c.n30 ? ' (n30 ' + c.n30.repeats.total + ')' : '') + '; captions cut off ' + s.trunc.total + (c.n30 ? ' (n30 ' + c.n30.trunc.total + ')' : ''));
  if (c.fair) L.push('6 fairness     win share by roster slot: chi2 ' + c.fair.chi2 + ' p=' + c.fair.p + ' (max ' + c.fair.maxShare + 'x fair share) over ' + c.fair.races + ' races; teams ' + c.fair.team.join('/'));
  L.push('7 frame time   40-duck flight: mean draw ms per frame ' + c.render40.mean + ' (' + c.render40.frames + ' frames, headless software rendering)');
  if (c.ink) L.push('9 contrast     worst text on a team colour: ' + c.ink.min + ':1 over ' + c.ink.swatches + ' swatches (' + Object.entries(c.ink.worst).map(([k, w]) => k + ' ' + w.c).join(', ') + ')');
  L.push('11 results    highlights that say whose duck ' + s.hl.named + '; copied highlight ' + s.hl.copy + (c.n30 ? ' (n30 ' + c.n30.hl.named + ')' : '') + '; rows wrapped ' + s.hl.wrapped + ', cut off ' + s.hl.cut + (c.n30 ? ' (n30 cut ' + c.n30.hl.cut + ')' : ''));
  L.push('   award cards naming another duck that say whose ' + s.cards.named + '/' + s.cards.naming + '; cards cut off ' + s.cards.cut + (c.n30 ? ' (n30 ' + c.n30.cards.named + '/' + c.n30.cards.naming + ', cut ' + c.n30.cards.cut + ')' : ''));
  if (c.told) L.push('10 events told distance-changing events the audience is told about (drawn call-out, big caption or Bill) ' + c.told.share + ' of ' + c.told.events);
  if (c.raceTags) for (const k of Object.keys(c.raceTags)) { const t = c.raceTags[k]; L.push('14 race tags   Duck Race ' + k + ' (' + t.races + ' races): typical duck wears its name ' + t.medianShare + ' of its time in the picture (least ' + t.minShare + '); longest stretch without it ' + t.gapMax + ' s (p90 ' + t.gapP90 + '); never named ' + t.never + '; tags gone in under a second ' + t.flick + ' a race; ' + t.tagMean + ' tags up (most ' + t.tagMax + '); drawn over each other ' + t.overlaps + '; a duck under another\'s tag ' + t.under + ' of the time; call-out time over a duck with no name tag ' + t.anon + (t.undrawn ? '; TAGS PLACED BUT NOT DRAWN ' + t.undrawn : '')); }
  if (c.raceTalk) { const q = c.raceTalk; L.push('15 race talk   Duck Race (' + q.races + ' races): lines said twice in a race ' + q.repeats + '; longest silence while racing ' + q.gap + ' s; captions cut off ' + q.cut + '; lines about a duck that do not say whose ' + q.unnamed + '/' + q.duckLines + '; river events with no call-out ' + q.untold + '/' + q.events + '; broken text ' + q.bad + '; least room round IN FRONT ' + q.hudGap + ' px'); }
  if (c.week) for (const k of Object.keys(c.week)) { const w = c.week[k]; L.push('16 freshness   ' + (k === 'race' ? 'Duck Race' : 'cannon') + ', ' + w.shows + ' daily shows, same team: share of a show\'s Bill lines heard in the 4 shows before, median ' + w.median + ' (mean ' + w.mean + ', worst ' + w.max + '; by fortnight ' + w.weeks.join(', ') + '); lines per show ' + w.lines + (w.unmatched ? '; lines not traced to a template ' + w.unmatched : '')); }
  if (c.phone) L.push('13 phone taps  tap targets >= 24 px on a sideways iPhone ' + c.phone.ok + '/' + c.phone.n + ' (' + c.phone.share + '); median ' + c.phone.median + ' px, smallest ' + c.phone.min + ' px; roster header in view when scrolled: ' + c.phone.header);
  if (c.phone) L.push('13c phone setup volume slider thumbs under a finger (smallest) ' + c.phone.thumbMin + ' px; empty roster shows where to type names without scrolling ' + c.phone.namesOk + '/' + c.phone.namesN + ' touch screens');
  if (c.phone && c.phone.text) for (const k of Object.keys(c.phone.text)) L.push(require('./phone').text17(k, c.phone.text[k]));
  if (c.phone && c.phone.river) L.push('13d phone river Duck Race, 12 ducks mid-race, what a finger follows a duck with: the duck ' + c.phone.river.duck + ' px, its board row ' + c.phone.river.row + ' px, its name tag ' + c.phone.river.tag + ' px');
  L.push('8 errors       ' + c.errors + ' page errors; one-by-one shows reaching the crowning ' + (c.classic || []).filter(Boolean).length + '/' + (c.classic || []).length + (c.selfTest ? '; self test ' + (c.selfTest.ok ? 'passed' : 'FAILED') + ' (' + c.selfTest.n + ' checks)' : '') + '   (' + c.secs + ' s)');
  for (const e of c.pageErrors || []) L.push('   page error: ' + e);
  for (const e of (c.selfTest && c.selfTest.failed) || []) L.push('   self test: ' + e);
  console.log(L.join('\n'));
}

// The scorecard is a measurement (its targets are judged against IMPROVE.md), but some things are plain breakage and
// fail the run: a page error (in the shows or in the phone pass), a one-by-one show that never reaches the crowning,
// a Duck Race that did not run, a failed self test.
function broken(c) {
  const out = [];
  if (c.errors) out.push(c.errors + ' page error(s)');
  if ((c.classic || []).some(x => !x)) out.push('a one-by-one show did not reach the crowning');
  if (c.selfTest && !c.selfTest.ok) out.push('the self test failed');
  for (const e of c.raceErrors || []) out.push('a Duck Race did not run (' + e + ')');
  if (c.phone && c.phone.errors) out.push(c.phone.errors + ' page error(s) in the phone pass');
  return out;
}
if (require.main === module) main().then(c => { const b = broken(c); if (b.length) { console.log('BROKEN: ' + b.join('; ')); process.exitCode = 1; } }).catch(e => { console.error(e); process.exit(1); });
module.exports = { measure, summarize, broken };
