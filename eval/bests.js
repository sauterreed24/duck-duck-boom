#!/usr/bin/env node
// Check 18: personal bests in the Duck Race, over a returning team's daily races (check 16's two fortnights: ten
// weekday races each, twelve ducks, real shows kept in the history).
// For every race: who really beat their own best time over that river (worked out here from the saved history, in
// hundredths as the board shows times, not by the game's code), and whether the audience was told whose it was: a
// PERSONAL BEST call-out drawn on that duck, or Bill naming that player in a personal-best line. Also: false claims
// (a call-out or a line for somebody who did not beat their best), what got in the way of the call-outs (drawn over
// each other, gone in under a second), and Bill's lines per race with every pool's count (to see what a new line pushed
// out).   node eval/bests.js [train|holdout]   (DDB_GAME picks a copy; V=1 lists every race)
const { openGame } = require('./harness');

async function bests(set) {
  const weeks = set === 'holdout' ? ['2027-09-06', '2027-05-03'] : ['2026-06-01', '2026-11-02'];
  const g = await openGame();
  const tot = { races: 0, pb: 0, toldTag: 0, toldBill: 0, told: 0, falseTag: 0, falseBill: 0, lines: 0, over: 0, flick: 0, undrawn: 0, pools: {}, per: [], list: [] };
  for (const start of weeks) {
    const r = await g.page.evaluate(start => {
      Heard.forget(); Store.del('recentLines'); Store.del('history'); Store.del('last'); S.history = [];
      const out = [], d0 = new Date(start + 'T12:00:00');
      for (let i = 0, k = 0; k < 10 && i < 40; i++) {
        const d = new Date(d0.getTime() + i * 864e5); if (d.getDay() === 0 || d.getDay() === 6) continue; k++;
        const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        // each player's best time over the classic river before today, in hundredths
        const best = {};
        for (const h of S.history) if (h.mode === 'derby' && (h.len || 'classic') === 'classic') for (const e of h.res) { const kk = personKey(e.p), t = Math.round(e.time * 100); if (Number.isFinite(e.time) && !(best[kk] <= t)) best[kk] = t; }
        const rr = EVAL.runRace({ day, seed: hash('week', start, day) >>> 0, n: 12, heard: true, toResults: true, linger: 12, practice: false, history: S.history, draw: 3, labels: true });
        if (rr.error) return { error: rr.error + ' ' + day };
        const pool = b => String(b.pool || '').replace(/^b:/, '');
        const truth = Object.entries(rr.times).filter(([kk, t]) => best[kk] != null && Math.round(t * 100) < best[kk]).map(([kk]) => kk);
        const name = Object.fromEntries(rr.people.map(p => [p.key, p.name]));
        const tags = rr.tags.filter(t => /PERSONAL BEST/.test(t.text)), lines = rr.bill.filter(b => /^drPbs?$/.test(pool(b)) || /personal best/i.test(b.text));
        const byTag = kk => tags.some(t => t.key === kk && t.drawn), byBill = kk => lines.some(b => pool(b) === 'drPb' && b.text.includes(name[kk]));
        out.push({
          day, truth: truth.map(kk => name[kk]), tags: tags.map(t => name[t.key] + (t.drawn ? '' : ' (not drawn)')), said: lines.map(b => b.text),
          toldTag: truth.filter(byTag).length, toldBill: truth.filter(byBill).length, told: truth.filter(kk => byTag(kk) || byBill(kk)).length,
          falseTag: tags.filter(t => !truth.includes(t.key)).length,
          falseBill: lines.filter(b => pool(b) === 'drPb' && !truth.some(kk => b.text.includes(name[kk]))).length + lines.filter(b => pool(b) === 'drPbs' && !b.text.includes(String(truth.length))).length,
          lines: rr.bill.length, pools: rr.bill.map(pool), lab: rr.labels ? { over: rr.labels.overlaps, flick: rr.labels.flick, undrawn: rr.labels.undrawn } : null,
        });
      }
      return { races: out };
    }, start);
    if (r.error) throw new Error(r.error);
    for (const s of r.races) {
      tot.races++; tot.pb += s.truth.length; tot.toldTag += s.toldTag; tot.toldBill += s.toldBill; tot.told += s.told; tot.falseTag += s.falseTag; tot.falseBill += s.falseBill; tot.lines += s.lines;
      for (const p of s.pools) tot.pools[p] = (tot.pools[p] || 0) + 1;
      if (s.lab) { tot.over += s.lab.over; tot.flick += s.lab.flick; tot.undrawn += s.lab.undrawn; }
      tot.per.push(s.truth.length + ':' + s.told);
      tot.list.push(s);
    }
  }
  tot.errors = g.errors.length;
  await g.close();
  return tot;
}
function text18(set, t) {
  return '18 bests      Duck Race, a returning team\'s ' + t.races + ' daily races (' + set + '): real personal bests ' + t.pb + '; told whose ' + t.told + '/' + t.pb + ' (a call-out on the duck ' + t.toldTag + ', Bill ' + t.toldBill + '); false claims ' + (t.falseTag + t.falseBill) + '; Bill\'s lines a race ' + (t.lines / t.races).toFixed(2) + '; call-outs drawn over each other ' + t.over + ', gone in under a second ' + t.flick + '; page errors ' + t.errors;
}
module.exports = { bests, text18 };

if (require.main === module) {
  const set = process.argv[2] || 'train';
  bests(set).then(t => {
    if (process.env.V) for (const s of t.list) console.log(s.day, 'bests:', s.truth.join(', ') || '-', '| call-outs:', s.tags.join(', ') || '-', '| Bill:', s.said.join(' / ') || '-');
    console.log(text18(set, t));
    console.log('per race (bests:told):', t.per.join(' '));
    console.log('Bill\'s pools:', JSON.stringify(t.pools));
  }).catch(e => { console.error(e); process.exit(1); });
}
