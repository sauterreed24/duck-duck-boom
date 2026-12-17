#!/usr/bin/env node
// Check 19 (round 13): two small things the audience reads at the big moments.
// a) Confetti over the winner's name: for the first second of the cannon's result card (the winner's duck name on the
//    card) and of the river's winner (the WINS / PHOTO FINISH caption), how many confetti pieces sit inside the
//    name's box each frame, and the share of frames with 3 or more. Eight shows of 12 ducks per game.
// b) Distances that look tied: over the scorecard's shows (eval/run.js's seeds), every run of two or more ducks on the
//    same whole foot: ducks shown with tenths in a run whose tenths differ (useful), ducks shown with tenths in a run
//    whose tenths are all the same (useless: "1,753.0 ft" twice), ducks shown without tenths in a run whose tenths
//    differ (a difference hidden), and runs shown half one way, half the other ("2,153 ft", "2,153.0 ft").
//    node eval/polish.js [train|holdout]   (DDB_GAME picks a copy)
const { openGame, seedSet } = require('./harness');

async function polish(set) {
  const g = await openGame({ date: '2026-06-17' });
  const base = set === 'holdout' ? 9100 : 4100;
  const cases = Array.from({ length: 8 }, (_, i) => ({ seed: base + i * 37, day: '2026-0' + (1 + i % 9) + '-1' + (i % 9) }));
  const conf = {};
  for (const game of ['salvo', 'derby']) {
    const t = { frames: 0, over: 0, hit: 0, most: 0, pieces: 0 };
    for (const c of cases) {
      const r = await g.page.evaluate(([c, game]) => {
        const box = game === 'salvo' ? { x0: 540, x1: 1190, y0: 210, y1: 266 } : { x0: 440, x1: 1480, y0: 255, y1: 345 };   // (the caption is centred at 960 and up to 1,040 px wide)
        S.dbg.seed = c.seed; S.dbg.day = c.day; S.settings.game = game === 'salvo' ? 'cannon' : 'race'; S.settings.salvo = true; S.settings.practice = true;
        S.roster = Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() }));
        createRace(); go('reveal');
        let t0 = null; const out = { frames: 0, over: 0, hit: 0, most: 0, pieces: 0 };
        for (let f = 0; f < 60 * 240; f++) {
          EVAL.step(t0 != null);
          if (Big.enabled && Iris.t < 0 && t0 == null) primary();
          const fire = game === 'salvo' ? SV.phase === 'result' : (L.phase === 'derby' && DB.winner && DB.phase === 'run');
          if (t0 == null && fire) t0 = S.rt;
          if (t0 == null) continue;
          if (S.rt - t0 > 1.0) break;
          const cf = Particles.list.filter(p => p.type === 'confetti' && p.layer === 'screen');
          const n = cf.filter(p => p.x > box.x0 && p.x < box.x1 && p.y > box.y0 && p.y < box.y1).length;
          out.frames++; out.over += n; if (n >= 3) out.hit++; out.most = Math.max(out.most, n); out.pieces += cf.length;
        }
        return out;
      }, [c, game]);
      for (const k of Object.keys(t)) t[k] = k === 'most' ? Math.max(t[k], r[k]) : t[k] + r[k];
    }
    conf[game] = t;
  }
  const ties = { shows: 0, runs: 0, useless: 0, useful: 0, hidden: 0, mixed: 0 };
  for (const c of seedSet(set, 40)) {
    const r = await g.page.evaluate(c => { EVAL.runShow(Object.assign({}, c, { draw: false })); const st = standings(); return st.map((e, i) => ({ d: e.dist, s: fmtDist(st, i) })); }, c);
    ties.shows++;
    for (let a = 0; a < r.length;) {
      let b = a;
      while (b + 1 < r.length && Math.round(r[b + 1].d) === Math.round(r[a].d)) b++;
      if (b > a) {
        const run = r.slice(a, b + 1), differ = new Set(run.map(e => Math.round(e.d * 10))).size > 1, withT = run.filter(e => /\.\d ft$/.test(e.s)).length;
        ties.runs++;
        if (differ) { ties.useful += withT; ties.hidden += run.length - withT; } else ties.useless += withT;
        if (withT && withT < run.length) ties.mixed++;
      }
      a = b + 1;
    }
  }
  const errors = g.errors.length;
  await g.close();
  return { conf, ties, errors };
}
function text19(r, set) {
  const c = k => { const t = r.conf[k]; return (t.over / t.frames).toFixed(1) + ' pieces a frame, ' + (t.hit / t.frames).toFixed(2) + ' of frames with 3 or more, most ' + t.most; };
  return '19 polish     (' + set + ') confetti over the winner\'s name in its first second: cannon card ' + c('salvo') + '; river caption ' + c('derby') +
    '\n              distances that look tied (' + r.ties.shows + ' shows, ' + r.ties.runs + ' runs of ducks on one whole ft): ducks with tenths that tell nobody apart ' + r.ties.useless +
    ', with tenths that tell ducks apart ' + r.ties.useful + ', differences hidden ' + r.ties.hidden + ', runs shown half one way, half the other ' + r.ties.mixed + '; page errors ' + r.errors;
}
module.exports = { polish, text19 };
if (require.main === module) {
  const set = process.argv[2] || 'train';
  polish(set).then(r => { console.log(text19(r, set)); process.exit(r.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
