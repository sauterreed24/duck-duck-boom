#!/usr/bin/env node
// Check 23 (round 18): who is in front, one answer. In the cannon flights of a seed set:
// a) times the lead (crown, header, LEADS!) went to a duck that was behind where the old leader was last seen, because
//    the old leader was out of sight for a moment (UFO, wormhole, the second cannon), and the seconds that lasted;
// b) seconds in which the header named one duck in front while the chase chip said another was ahead of it.
//    node eval/lead.js [train|holdout] [ducks]   (DDB_GAME picks a copy; under a minute)
const { openGame, seedSet } = require('./harness');
async function part(cs) {
  const g = await openGame({ date: '2026-06-17' }), t = { shows: 0, changes: 0, wrong: 0, sec: 0, clash: 0, said: 0 };
  for (const c of cs) {
    const r = await g.page.evaluate(c => {
      const o = { changes: 0, wrong: 0, sec: 0, clash: 0, said: 0 }, step = EVAL.step, say0 = salvoSay; let prev = null;
      salvoSay = function (pool) { if (/^salvo(Lead|PickLead|ReignEnd)$/.test(pool) && SV.lead && SV.fl.some(x => !x.vis && !x.done && x.seenX > SV.lead.x + 1)) o.said++; return say0.apply(this, arguments); };
      EVAL.step = function (d) {
        const r = step(d);
        if (S.screen === 'launch' && SV.phase === 'flight' && SV.lead) {
          const l = SV.lead, seen = f => f.done ? f.x : f.seenX;
          if (prev && l !== prev) { o.changes++; if (!prev.vis && !prev.done && seen(prev) > seen(l) + 1) o.wrong++; }
          if (SV.fl.some(f => f !== l && !f.vis && !f.done && seen(f) > seen(l) + 1)) o.sec += 1 / 60;
          if (SV.chase && SV.chase.f !== l && !SV.chase.f.done && seen(SV.chase.f) > seen(l) + 1 && !(SV.cand && SV.cand === SV.chase.f && SV.chase.f.vis)) o.clash += 1 / 60;
          prev = l;
        } else prev = null;
        return r;
      };
      try { EVAL.runShow(c); } finally { EVAL.step = step; salvoSay = say0; }
      return o;
    }, c);
    t.shows++; for (const k in r) t[k] += r[k];
  }
  t.e = g.errors.length; await g.close(); return t;
}
async function lead(set, n) {
  const all = seedSet(set, n), ps = await Promise.all([0, 1, 2].map(k => part(all.filter((_, i) => i % 3 === k))));
  return ps.reduce((a, b) => { for (const k in b) a[k] += b[k]; return a; });
}
const text23 = (t, set, n) => '23 the leader  (' + set + ', ' + t.shows + ' shows of ' + n + ') lead changes ' + t.changes + ', to a duck behind a leader out of sight ' + t.wrong + ' (called by Bill ' + t.said + '), standing ' + t.sec.toFixed(1) + ' s in all; header and chase chip at odds ' + t.clash.toFixed(1) + ' s; page errors ' + t.e;
module.exports = { lead, text23 };
if (require.main === module) { const set = process.argv[2] || 'train', n = +(process.argv[3] || 12); lead(set, n).then(t => { console.log(text23(t, set, n)); process.exit(t.e ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); }); }
