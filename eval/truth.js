#!/usr/bin/env node
// Check 21 (round 16): in the salvo, does the picture, the board and Bill tell one story? Rendered where it matters.
// a) UFO close-ups: of the ducks beamed up in a close-up, the share the camera is still in on (zoom 1.8 or more, the
//    duck in the picture) half a second after they drop back out: the end of the story, not only its start.
// b) Spoilers: ducks carried 20 ft or more while hidden (a UFO, a wormhole) whose NEW distance was already written on
//    the screen before they came back (read from the text drawn).
// c) Lead lines ("{duck} takes the lead!", "my pick is out in front", "the {old} era is over"): how many came up on
//    Bill's bar when that duck was no longer in front, and the seconds they stood there untrue (after 1.2 s to read).
//    node eval/truth.js [train|holdout|quick] [ducks]   (DDB_GAME picks a copy; about a minute)
const { openGame, seedSet } = require('./harness');

// three pages side by side, a third of the shows each (every show is seeded, so the split changes nothing)
async function truth(set, n) {
  const all = seedSet(set, n || 12), parts = await Promise.all([0, 1, 2].map(k => part(all.filter((_, i) => i % 3 === k))));
  return parts.reduce((a, b) => { for (const k in b) a[k] += b[k]; return a; });
}
async function part(cases) {
  const g = await openGame({ date: '2026-06-17' });
  const t = { shows: 0, ufo: 0, kept: 0, hops: 0, spoiled: 0, leads: 0, late: 0, untrue: 0, lines: 0 };
  for (const c of cases) {
    const r = await g.page.evaluate(c => {
      const out = { ufo: 0, kept: 0, hops: 0, spoiled: 0, leads: 0, late: 0, untrue: 0, lines: 0 };
      const step = EVAL.step, P = CanvasRenderingContext2D.prototype, ft = P.fillText;
      const hop = new Map(), back = []; let line = null, nf = 0;
      EVAL.step = function () {
        const fly = S.screen === 'launch' && SV.phase === 'flight' && SV.pb;
        // (drawn only while a duck is being carried hidden, one frame in six: the frames question b reads)
        const read = fly && hop.size > 0 && nf++ % 6 === 0, texts = new Set();
        if (read) P.fillText = function (s) { texts.add(String(s)); return ft.apply(this, arguments); };
        let ms; try { ms = step(read); } finally { P.fillText = ft; }
        if (!(S.screen === 'launch' && SV.phase === 'flight' && SV.pb)) return ms;
        const T = SV.pb.simT, cam = L.cam;
        for (const f of SV.fl) {
          if (!f.vis && !f.done) {
            let h = hop.get(f);
            if (!h) { const e = f.tl.events.find(e => (e.id === 'ufo' || e.id === 'wormhole') && T >= e.t && T <= e.tEnd && Math.abs(e.data.dx || 0) >= 20); if (!e) continue; h = { e, spoil: false, spot: SV.spot && SV.spot.f === f && SV.spot.id === 'ufo' || (SV.pb.spots || []).some(s => s.f === f && s.t === e.t && e.id === 'ufo') }; hop.set(f, h); out.hops++; }
            else if (texts.has(fmtFt(f.x)) && !SV.fl.some(o => o !== f && Math.abs(o.x - f.x) < 1.5)) h.spoil = true;   // (not another duck's distance that happens to be the same)
          } else if (hop.has(f)) { const h = hop.get(f); hop.delete(f); if (h.spoil) out.spoiled++; if (h.spot) { out.ufo++; back.push({ f, T }); } }
        }
        for (let i = back.length; i--;) { const b = back[i]; if (T < b.T + 0.5) continue; back.splice(i, 1); const sx = 960 + (b.f.x - cam.cx) * cam.z, sy = cam.gy - b.f.y * cam.z; if (cam.z >= 1.8 && sx > 40 && sx < 1480 && sy > 60 && sy < 820) out.kept++; }
        const cur = Caps.cur;
        if (cur && cur !== (line && line.cur)) {
          out.lines++;
          const tp = EVAL.tpl.get(tidyDots(cur.text)) || '', m = /^b:(salvoLead|salvoPickLead|salvoReignEnd)\|/.test(tp);
          line = { cur, pl: m ? cur.about : null };
          if (line.pl) { out.leads++; if (SV.lead && SV.lead.pl !== line.pl) out.late++; }
        } else if (!cur) line = null;
        if (line && line.pl && S.rt - Caps.curStart > 1.25 && SV.lead && SV.lead.pl !== line.pl) out.untrue += 1 / 60;
        return ms;
      };
      try { EVAL.runShow(c); } finally { EVAL.step = step; }
      return out;
    }, c);
    t.shows++; for (const k in r) t[k] += r[k];
  }
  t.errors = g.errors.length; await g.close();
  return t;
}
const text21 = (t, set, n) => '21 one story  (' + set + ', ' + t.shows + ' shows of ' + (n || 12) + ') UFO close-ups that see the duck come back ' + t.kept + '/' + t.ufo + '; hidden ducks whose new distance was on screen early ' + t.spoiled + '/' + t.hops +
  '; lead lines said too late ' + t.late + '/' + t.leads + ', standing untrue ' + t.untrue.toFixed(1) + ' s in all; Bill\'s lines in flight ' + (t.lines / t.shows).toFixed(2) + ' a show; page errors ' + t.errors;
module.exports = { truth, text21 };
if (require.main === module) {
  const set = process.argv[2] || 'train', n = +process.argv[3] || 12;
  truth(set, n).then(r => { console.log(text21(r, set, n)); process.exit(r.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
