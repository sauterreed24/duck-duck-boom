#!/usr/bin/env node
// Check 24 (round 19): is an ordinary name ever cut short? People look for their own name, so a first and last name of
// up to 17 letters ("Katherine Johnson") should be readable whole wherever it is written: over the ducks, on the arrows
// for ducks out of the picture, on the boards, the results, the panorama, the Waddle of Fame and the roster.
// Shows are played with 40 such names; every text the canvas draws is read back, and a name ending in "…" is a cut.
// It also measures how often a message (the T, M, N and R keys) lies over the live chips under the distance counter.
//    node eval/names.js [train|holdout] [shows] [font]   (e.g. 'DejaVu Sans', wide; DDB_GAME picks a copy)
const { openGame, seedSet } = require('./harness');
const NAMES = ['Ada Lovelace', 'Margaret Hamilton', 'Katherine Johnson', 'Grace Hopper', 'Alan Turing', 'Hedy Lamarr', 'Dorothy Vaughan', 'Edsger Dijkstra', 'Barbara Liskov', 'Tim Berners-Lee', 'Radia Perlman', 'Donald Knuth', 'Linus Torvalds', 'Frances Allen', 'Ken Thompson', 'Dennis Ritchie', 'Joan Clarke', 'John Backus', 'Karen Jones', 'Vint Cerf', 'Annie Easley', 'Larry Page', 'Mary Keller', 'Niklaus Wirth', 'Jean Bartik', 'Tony Hoare', 'Lynn Conway', 'Bjarne Stroustrup', 'Sophie Wilson', 'James Gosling', 'Guido van Rossum', 'Leslie Lamport', 'Shafi Goldwasser', 'Judea Pearl', 'Yoshua Bengio', 'Manuel Blum', 'Robin Milner', 'Butler Lampson', 'Alan Kay', 'John McCarthy'];

// one whole show; every `every`th frame is drawn and read. Returns { place: [cut, whole] } and a few cut examples
const playShow = (page, o) => page.evaluate(({ o, NAMES }) => {
  const P = CanvasRenderingContext2D.prototype;
  if (!P._ddbNames) {
    const orig = P.fillText; P._ddbNames = true;
    P.fillText = function (str) {
      const W = window._names;
      if (W && this.canvas === CV) {
        const s = String(str), i = s.indexOf('…'), at = W.place;
        const t = W.t[at] = W.t[at] || [0, 0];
        if (i > 0) { const head = s.slice(0, i).trimEnd(); if (NAMES.some(n => { for (let k = n.length - 1; k > 2; k--) if (head.endsWith(n.slice(0, k).trimEnd())) return !/[A-Za-z]/.test(head.charAt(head.length - n.slice(0, k).trimEnd().length - 1)); return false; })) { t[0]++; if (W.ex.length < 40 && !W.ex.includes(s)) W.ex.push(s); } }
        else if (NAMES.some(n => s.includes(n))) t[1]++;
      }
      return orig.apply(this, arguments);
    };
    const wrap = (name, place) => { const f = window[name]; window[name] = function () { const W = window._names, was = W && W.place; if (W) W.place = place; try { return f.apply(this, arguments); } finally { if (W) W.place = was; } }; };
    wrap('drawSalvoTags', 'over the ducks'); wrap('drawDerbyTags', 'over the ducks'); wrap('drawSalvoBoard', 'boards'); wrap('drawDerbyBoard', 'boards'); wrap('drawPanorama', 'panorama');
  }
  const W = window._names = { t: {}, ex: [], place: 'other' };
  Object.assign(S.settings, { practice: false, salvo: o.game !== 'classic', game: o.game === 'race' ? 'race' : 'cannon', raceLen: 'classic' });
  S.dbg.day = o.day; S.dbg.seed = o.seed;
  S.roster = NAMES.slice(0, o.n).map((name, i) => ({ name, id: 'n' + i, team: i % 3, checked: true, day: o.day }));
  S.race = null; createRace(); go('reveal');
  let over = 0;
  for (let i = 0; i < 90000; i++) {
    W.place = S.screen; EVAL.step(i % o.every === 0);
    if (S.screen === 'results' && Big.label === 'DONE') { if (++over > 420) break; continue; }
    if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary();
  }
  openPanorama(); W.place = 'panorama'; for (let i = 0; i < 40; i++) EVAL.step(i > 37);
  go('fame'); W.place = 'fame'; for (let i = 0; i < 40; i++) EVAL.step(i > 37);
  window._names = null;
  return { t: W.t, ex: W.ex };
}, { o, NAMES });

// the roster's name boxes: how many ordinary names do not fit
const roster = (page, ammo) => page.evaluate(({ NAMES, ammo }) => {
  S.settings.bonusAmmo = !!ammo; S.race = null; S.roster = NAMES.map((name, i) => ({ name, id: 'n' + i, team: i % 3, checked: true })); go('roster');
  for (let i = 0; i < 40; i++) EVAL.step(false);
  const all = [...document.querySelectorAll('#roster .nm')];
  S.settings.bonusAmmo = false;
  return { boxes: all.length, px: Math.min(...all.map(e => parseFloat(getComputedStyle(e).fontSize))), rows: new Set([...document.querySelectorAll('#roster .row')].filter(e => e.querySelector('.nm')).map(e => e.offsetHeight)).size, cut: all.filter(e => e.scrollWidth > e.clientWidth).map(e => e.value) };
}, { NAMES, ammo });

// a message shown in flight: does it lie over a live chip? (the texts under the counter, 126 to 216 px down)
const messages = (page, o) => page.evaluate(({ o, NAMES }) => {
  Object.assign(S.settings, { practice: true, salvo: o.game !== 'classic', game: 'cannon' });
  S.dbg.day = o.day; S.dbg.seed = o.seed; S.roster = NAMES.slice(0, o.n).map((name, i) => ({ name, id: 'n' + i, team: i % 3, checked: true, day: o.day }));
  S.race = null; createRace(); go('reveal');
  const P = CanvasRenderingContext2D.prototype, orig = P.fillText, out = { shown: 0, over: 0 }; let ys = [];
  P.fillText = function (s, x, y) { if (this.canvas === CV && /^(IN FRONT|CHASING|PASSING|LEADER \d|TO BEAT|TARGET)/.test(String(s))) ys.push(y); return orig.apply(this, arguments); };
  for (let i = 0; i < 60000 && S.screen !== 'results' && out.shown < 20; i++) {
    const fly = S.screen === 'launch' && (o.game === 'classic' ? L.phase === 'flight' : L.phase === 'salvo' && SV.phase === 'flight'), look = fly && i % 40 === 0;
    ys = []; EVAL.step(look);
    if (look && ys.length) { Toast.show('Turbo on'); const e = document.getElementById('toast'); out.shown++; if (ys.some(y => e.offsetTop < y + 18 && e.offsetTop + e.offsetHeight > y - 18)) out.over++; }
    if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary();
  }
  P.fillText = orig;
  return out;
}, { o, NAMES });

async function part(jobs, font) {
  const g = await openGame({ date: '2026-06-17', font }), res = [];
  for (const j of jobs) res.push({ j, r: j.kind === 'roster' ? await roster(g.page, j.ammo) : j.kind === 'messages' ? await messages(g.page, j) : await playShow(g.page, j) });
  const errors = g.errors.length;
  await g.close();
  return { res, errors };
}

async function main() {
  const set = process.argv[2] || 'train', k = +process.argv[3] || 3, font = process.argv[4];
  const jobs = [['salvo', 12], ['salvo', 24], ['race', 12]].map(([game, n]) => seedSet(set, n).slice(0, k).map(c => ({ game, n, day: c.day, seed: c.seed, every: 24 })));
  const c0 = seedSet(set, 6)[0];
  jobs[0].push({ kind: 'roster' }, { kind: 'roster', ammo: true }); jobs[0].push({ kind: 'messages', game: 'salvo', n: 6, day: c0.day, seed: c0.seed });
  jobs[1].push({ game: 'classic', n: 5, day: c0.day, seed: c0.seed, every: 24 });
  jobs[2].push({ kind: 'messages', game: 'classic', n: 4, day: c0.day, seed: c0.seed });
  const parts = await Promise.all(jobs.map(j => part(j, font)));
  const tot = {}; let ex = [], errors = 0;
  for (const p of parts) { errors += p.errors; for (const { j, r } of p.res) { if (j.kind) { console.log((j.kind === 'roster' ? 'roster' + (j.ammo ? ' with Bonus Ammo' : '') + ': names that do not fit ' + r.cut.length + ' of ' + r.boxes : 'messages in flight (' + j.game + '): over a live chip ' + r.over + ' of ' + r.shown)); continue; } ex = ex.concat(r.ex); for (const at in r.t) { const t = tot[j.game + ', ' + at] = tot[j.game + ', ' + at] || [0, 0]; t[0] += r.t[at][0]; t[1] += r.t[at][1]; } } }
  let cut = 0;
  for (const at in tot) { cut += tot[at][0]; if (tot[at][0] + tot[at][1]) console.log(at.padEnd(24), 'cut', tot[at][0], 'of', tot[at][0] + tot[at][1]); }
  console.log(set + (font ? ', ' + font : '') + ': ordinary names drawn cut short ' + cut + (ex.length ? '  e.g. ' + ex.slice(0, 5).join(' | ') : '') + '; page errors ' + errors);
}
module.exports = { playShow, roster, messages };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
