#!/usr/bin/env node
// Check 22 (round 17): the last act of a show, for small teams as well as big ones.
// a) The river's winner: over the 3 s after it crosses first, the share of the time it is in the picture (all of it
//    clear of the leaderboard's column, x < 1,490) and wears its player's name (read from the tags drawn), by field size.
// b) Two and three ducks in the cannon: Bill's longest silence in a flight (nothing on his bar), median, p90 and worst.
//    node eval/finish.js [train|holdout]   (DDB_GAME picks a copy; about a minute)
const { openGame, seedSet } = require('./harness');
const SIZES = [2, 4, 8, 12, 30];

async function river(set) {
  const g = await openGame({ date: '2026-06-17' }), out = {};
  for (const n of SIZES) {
    const t = out[n] = { frames: 0, pic: 0, tag: 0, shows: 0 };
    for (const c of seedSet(set, n).filter((_, i) => i % 10 === 0)) {
      const r = await g.page.evaluate(c => {
        S.settings.practice = true; S.settings.salvo = true; S.settings.game = 'race'; S.settings.raceLen = 'classic'; S.dbg.day = c.day; S.dbg.seed = c.seed;
        S.roster = Array.from({ length: c.n }, (_, i) => ({ name: 'Player ' + (i + 1), team: i % 3, checked: true, day: c.day }));
        S.race = null; createRace(); go('reveal');
        const o = { frames: 0, pic: 0, tag: 0 }; let w = null, t0 = 0;
        for (let f = 0; f < 60 * 200; f++) {
          const run = S.screen === 'launch' && L.phase === 'derby' && DB.phase === 'run';
          EVAL.step(!!w && f % 4 === 0);
          if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4 && !w) primary();
          if (run && !w && DB.winner) { w = DB.winner; t0 = S.rt; EVAL.step(true); }
          if (w && S.rt - t0 > 3) break;
          if (w && f % 4 === 0) { o.frames++; if (w.sx > 20 && w.sx + w.sz * 0.45 < 1490) o.pic++; if (w.sx < 1480 && (DB.drawnTags || []).some(p => p.f === w)) o.tag++; }
        }
        return o;
      }, c);
      t.shows++; for (const k in r) t[k] += r[k];
    }
  }
  const e = g.errors.length; await g.close(); return { sizes: out, e };
}
async function quiet(set, n) {
  const g = await openGame({ date: '2026-06-17' }), gaps = [];
  for (const c of seedSet(set, n)) gaps.push(await g.page.evaluate(c => {
    const step = EVAL.step; let t = 0, most = 0;
    EVAL.step = function (d) { const r = step(d); if (S.screen === 'launch' && SV.phase === 'flight') { t = Caps.cur ? 0 : t + 1 / 60; most = Math.max(most, t); } else t = 0; return r; };
    try { EVAL.runShow(c); } finally { EVAL.step = step; }
    return most;
  }, c));
  const e = g.errors.length; await g.close(); gaps.sort((a, b) => a - b);
  const q = p => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))].toFixed(1);
  return { text: n + ' ducks ' + q(0.5) + ' / ' + q(0.9) + ' / ' + q(1) + ' s', e };
}
async function finish(set) { const [r, a, b] = await Promise.all([river(set), quiet(set, 2), quiet(set, 3)]); return { r, a, b, errors: r.e + a.e + b.e }; }
const text22 = (x, set) => '22 last act   (' + set + ') river winner, 3 s from the line, in the picture / wearing its name: ' + Object.entries(x.r.sizes).map(([n, t]) => n + ' ducks ' + (t.pic / t.frames).toFixed(2) + ' / ' + (t.tag / t.frames).toFixed(2)).join('; ') +
  '\n              Bill\'s longest silence in a cannon flight (median / p90 / worst): ' + x.a.text + '; ' + x.b.text + '; page errors ' + x.errors;
module.exports = { finish, text22 };
if (require.main === module) { const set = process.argv[2] || 'train'; finish(set).then(x => { console.log(text22(x, set)); process.exit(x.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); }); }
