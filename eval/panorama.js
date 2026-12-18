#!/usr/bin/env node
// Check 20 (round 14): can everyone find themselves on the cannon show's panorama (the picture for the team chat)?
// Over the scorecard's shows (12 ducks: the first 24 of eval/run.js's seeds; 40 ducks: the first 8), the panorama is
// drawn once and every text drawn on it is read back (fillText, as it reaches the stage). A player counts as named when
// a "rank. name" label carries their name, whole or cut to 6 letters or more that no other player's name starts with.
// Labels are boxed as drawFlag draws them (text width + 0.8 em by 1.35 em around the text); two boxes that cross by
// more than a pixel are an overlap, and a name under another label, off the stage or under the header strip is not
// counted as named (round 14's review).
//    node eval/panorama.js [train|holdout]   (DDB_GAME picks a copy)
const { openGame, seedSet } = require('./harness');

async function panorama(set) {
  const g = await openGame({ date: '2026-06-17' });
  await g.page.evaluate(() => {
    const P = CanvasRenderingContext2D.prototype;
    if (P._ddbPano) return;
    P._ddbPano = true;
    const orig = P.fillText;
    P.fillText = function (str, x, y) {
      if (window._ddbPano && this.canvas === CV) {
        const m = /(\d+(?:\.\d+)?)px/.exec(this.font), t = this.getTransform(), k = Math.hypot(t.a, t.b) / VIEW.k;
        // (stage coordinates: the canvas transform less the backing store's scale)
        window._ddbPano.push({ s: String(str), x: (t.a * x + t.c * y + t.e) / VIEW.k, y: (t.b * x + t.d * y + t.f) / VIEW.k, px: m ? +m[1] * k : 0, w: this.measureText(String(str)).width * k, align: this.textAlign });
      }
      return orig.apply(this, arguments);
    };
  });
  const out = {};
  for (const n of [12, 40]) {
    const t = { shows: 0, players: 0, named: 0, labels: 0, overlaps: 0, covered: 0, least: 1 };
    for (const c of seedSet(set, n).slice(0, n === 12 ? 24 : 8)) {
      const r = await g.page.evaluate(c => {
        EVAL.runShow(Object.assign({}, c, { draw: false }));
        go('results'); openPanorama(); EVAL.step(false);
        window._ddbPano = []; EVAL.step(true); const all = window._ddbPano; window._ddbPano = null;
        const names = S.race.players.map(p => p.name);
        const labs = all.filter(x => /^\d+\. /.test(x.s)).map(x => {
          const w = x.w + x.px * 0.8, h = x.px * 1.35, cx = x.align === 'left' ? x.x + x.w / 2 : x.x;
          return { s: x.s, x0: cx - w / 2, x1: cx + w / 2, y0: x.y - 1 - h / 2, y1: x.y - 1 + h / 2 };
        });
        const cross = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1;
        let overlaps = 0; const covered = new Set();
        // (labels are drawn in order: a later one covers an earlier one)
        for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (cross(labs[i], labs[j])) { overlaps++; covered.add(i); }
        // (whole, cut at its end, or cut before its last word, "Chri… Johnston": what is shown belongs to one name only)
        const whose = s => { const body = s.replace(/^\d+\.\s*/, ''); if (names.includes(body)) return body; const at = body.indexOf('…'); if (at < 0) return null; const c = body.slice(0, at).trim(), e = body.slice(at + 1); const m = names.filter(nm => nm.startsWith(c) && nm.endsWith(e) && nm.length > c.length + e.length); return m.length === 1 && c.length + e.length >= Math.min(6, m[0].length) ? m[0] : null; };
        // (and only a label someone can see: on the stage, below the header strip drawn over the top of the picture)
        const seen = l => l.x0 >= 0 && l.x1 <= 1920 && l.y0 >= 134 && l.y1 <= 1080;
        const named = new Set(); labs.forEach((l, i) => { const nm = whose(l.s); if (nm && !covered.has(i) && seen(l)) named.add(nm); });
        return { players: names.length, named: named.size, labels: labs.length, overlaps, covered: covered.size };
      }, c);
      t.shows++; t.players += r.players; t.named += r.named; t.labels += r.labels; t.overlaps += r.overlaps; t.covered += r.covered; t.least = Math.min(t.least, r.named / r.players);
    }
    out[n] = t;
  }
  const errors = g.errors.length;
  await g.close();
  return { out, errors };
}
function text20(r, set) {
  const f = n => { const t = r.out[n]; return n + ' ducks (' + t.shows + ' shows): players named ' + t.named + '/' + t.players + ' (' + (t.named / t.players).toFixed(2) + ', least in one show ' + t.least.toFixed(2) + '), labels overlapping ' + t.overlaps + ', names under another label ' + t.covered; };
  return '20 panorama   (' + set + ') who can find their name on the cannon panorama: ' + f(12) + '; ' + f(40) + '; page errors ' + r.errors;
}
module.exports = { panorama, text20 };
if (require.main === module) {
  const set = process.argv[2] || 'train';
  panorama(set).then(r => { console.log(text20(r, set)); process.exit(r.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
