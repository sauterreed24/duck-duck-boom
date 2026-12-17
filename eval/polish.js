#!/usr/bin/env node
// Check 19 (round 13): two small things the audience reads at the big moments.
// a) Confetti over the winner's name: for the first second of the cannon's result card (the winner's duck name on the
//    card) and of the river's winner (the WINS / PHOTO FINISH caption), how many confetti pieces sit inside the
//    name's box each frame, and the share of frames with 3 or more. Eight shows of 12 ducks per game.
// b) Distances that look tied: over the scorecard's shows (eval/run.js's seeds), every duck whose neighbour has the
//    same whole distance: tenths shown that tell the two apart, tenths shown that do not (the same "1,753.0 ft"
//    twice), and differences the tenths would have shown but are hidden.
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
        const box = game === 'salvo' ? { x0: 540, x1: 1190, y0: 210, y1: 266 } : { x0: 560, x1: 1360, y0: 255, y1: 345 };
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
  const ties = { shows: 0, sameWhole: 0, useless: 0, useful: 0, hidden: 0 };
  for (const c of seedSet(set, 40)) {
    const r = await g.page.evaluate(c => { EVAL.runShow(Object.assign({}, c, { draw: false })); const st = standings(); return st.map((e, i) => ({ d: e.dist, s: fmtDist(st, i) })); }, c);
    ties.shows++;
    for (let i = 0; i < r.length; i++) {
      const nb = [r[i - 1], r[i + 1]].filter(e => e && Math.round(e.d) === Math.round(r[i].d));
      if (!nb.length) continue;
      ties.sameWhole++;
      const tenths = /\.\d ft$/.test(r[i].s);
      if (tenths && nb.some(e => e.s === r[i].s)) ties.useless++;
      if (tenths && nb.some(e => e.s !== r[i].s)) ties.useful++;
      if (!tenths && nb.some(e => Math.round(e.d * 10) !== Math.round(r[i].d * 10))) ties.hidden++;
    }
  }
  const errors = g.errors.length;
  await g.close();
  return { conf, ties, errors };
}
function text19(r, set) {
  const c = k => { const t = r.conf[k]; return (t.over / t.frames).toFixed(1) + ' pieces a frame, ' + (t.hit / t.frames).toFixed(2) + ' of frames with 3 or more, most ' + t.most; };
  return '19 polish     (' + set + ') confetti over the winner\'s name in its first second: cannon card ' + c('salvo') + '; river caption ' + c('derby') +
    '\n              distances that look tied (' + r.ties.shows + ' shows, ' + r.ties.sameWhole + ' ducks with a neighbour on the same whole ft): tenths that tell nobody apart ' + r.ties.useless +
    ', tenths that tell two apart ' + r.ties.useful + ', differences hidden ' + r.ties.hidden + '; page errors ' + r.errors;
}
module.exports = { polish, text19 };
if (require.main === module) {
  const set = process.argv[2] || 'train';
  polish(set).then(r => { console.log(text19(r, set)); process.exit(r.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
