#!/usr/bin/env node
// Check 27 (round 21): names and call-outs hold still. A screenshot cannot show this: every frame of a flight or a race
// is drawn, and each name tag and each call-out is compared with the frame before.
//   jumps    a name tag that moves more than 25 px beside its duck (and on the screen) from one frame to the next;
//            the same for a call-out
//   short    name tags that come up for less than half a second: nobody can read those
//   covered  pairs of name tags on top of each other, a frame (two that swap places cross for a moment)
//   header   frames a name tag lies under the counter or the show's card
//    node eval/steady.js   (DDB_GAME picks a copy, DDB_FONT a font; about a minute)
const { openGame } = require('./harness');
const DAY = '2026-06-17';
const PEOPLE = ['Alan Turing', 'Priya Raghunathan', 'Sam Lee', 'Kathryn Johnson', 'Marcus Aurelio', 'Jo Fox', 'Beatriz Santos', 'Christopher Wu', 'Ana Lopez', 'Dmitri Volkov', 'Sam Hopper', 'Dr. Omar Haddad', 'Li Wei', 'Fatima Zahra', 'Tom Baker', 'Ingrid Olsen', 'Noah Kim', 'Ruth Bader', 'Pete Rose', 'Yuki Tanaka', 'Zoe Hart', 'Hugo Boss', 'Mia Wong', 'Ravi Shah', 'Ella Stone', 'Finn Mole', 'Gus Reed', 'Ida Wells', 'Jack Frost', 'Kira Novak'];

const inPage = ({ mode, n, seed, frames, day, people }) => {
  S.settings.practice = true; S.settings.autoAdvance = false; S.settings.salvo = true; S.settings.game = mode; S.settings.raceLen = 'sprint';
  S.dbg.day = day; S.dbg.seed = seed; S.roster = people.slice(0, n).map((name, i) => ({ name, team: i % 3, checked: true, day }));
  S.race = null; Caps.reset(); Particles.clear(); createRace(); go('reveal');
  const race = mode === 'race', out = () => S.screen === 'launch' && (race ? L.phase === 'derby' && DB.phase === 'run' : L.phase === 'salvo' && SV.phase === 'flight');
  for (let i = 0; i < 12000 && !out(); i++) { EVAL.step(false); if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary(); }
  const G = race ? DB : SV, r = { mode, n, frames: 0, tags: 0, jumps: 0, calls: 0, callJumps: 0, short: 0, covered: 0, header: 0 };
  // (call-outs are the only words drawn at a slant of 0.05)
  let said = {}, last = {}, lastSaid = {}; const on = {}, t = window.txt;
  window.txt = function (c, s) { const m = c.getTransform(); if (s && m.b !== 0 && Math.abs(Math.atan2(m.b, m.a) + 0.05) < 1e-3) (said[s] = said[s] || []).push([m.e / VIEW.k, m.f / VIEW.k]); return t.apply(this, arguments); };
  while (out() && r.frames < frames) {
    said = {}; EVAL.step(true); r.frames++;
    const now = {}, bs = [];
    for (const f of G.fl) {
      const b = S.buttons.find(b => b.id === (race ? 'dbt' : 'svt') + f.pl.key); if (!b || (!race && f.tagN !== SV.drawN)) continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2; bs.push(b); now[f.pl.key] = { y, dy: y - f.sy }; r.tags++;
      if (race ? b.y < 124 : ((Math.abs(x - 960) < (790 + b.w) / 2 - 8 && y < 164 + b.h / 2) || (Math.abs(x - 255) < (480 + b.w) / 2 - 8 && y < 129 + b.h / 2))) r.header++;
    }
    for (let i = 0; i < bs.length; i++) for (let j = 0; j < i; j++) { const a = bs[i], b = bs[j]; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 4 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 12) r.covered++; }
    for (const k in now) { const a = last[k]; if (!a) on[k] = r.frames; else if (Math.min(Math.abs(now[k].dy - a.dy), Math.abs(now[k].y - a.y)) > 25) r.jumps++; }
    for (const k in last) if (!now[k] && r.frames - on[k] < 30) r.short++;
    for (const s in said) { r.calls += said[s].length; const a = lastSaid[s]; if (a && a.length === said[s].length) for (const c of said[s]) if (Math.min(...a.map(q => Math.abs(c[0] - q[0]) > 150 ? 999 : Math.abs(c[1] - q[1]))) > 25) r.callJumps++; }
    last = now; lastSaid = said;
  }
  window.txt = t; r.covered = +(r.covered / r.frames).toFixed(3); return r;
};
async function steadyChecks(check, font) {
  const cases = [['cannon', 12, 7, 900], ['cannon', 12, 14, 700], ['race', 8, 7, 900], ['cannon', 30, 7, 700]];
  const res = await Promise.all([cases.slice(0, 2), cases.slice(2)].map(async cs => {
    const g = await openGame({ date: DAY, font }), rs = [];
    for (const [mode, n, seed, frames] of cs) rs.push(await g.page.evaluate(inPage, { mode, n, seed, frames, day: DAY, people: PEOPLE }));
    const errors = g.errors.length; if (errors) console.log(g.errors.slice(0, 3).join('\n')); await g.close(); return { rs, errors };
  }));
  const rs = res.flatMap(r => r.rs), say = k => rs.map(r => r.mode + ' ' + r.n + ': ' + r[k]).join(', '), few = rs.filter(r => r.tags / r.frames < 4 || r.calls < 60);
  check('name tags hold still: none jumps beside its duck from one frame to the next', !few.length && rs.every(r => r.jumps === 0), say('jumps') + '; tags drawn ' + rs.map(r => r.tags).join(', '));
  check('call-outs hold still too', rs.every(r => r.callJumps <= 2), say('callJumps') + '; drawn ' + rs.map(r => r.calls).join(', '));
  check('a name that comes up stays up long enough to read (at most one in two seconds is gone in under half a second)', rs.every(r => r.short <= r.frames / 60 / 2), say('short'));
  check('name tags hardly ever lie on top of each other, and never under the header', rs.every(r => r.covered <= 0.35 && r.header <= r.tags * 0.005), say('covered') + ' pairs a frame; under the header ' + say('header'));
  return res.reduce((a, r) => a + r.errors, 0);
}
module.exports = { steadyChecks };
if (require.main === module) {
  let bad = 0;
  steadyChecks((name, ok, info) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  (' + info + ')' : '')); }, process.env.DDB_FONT).then(e => { console.log(bad || e ? 'FAILED, page errors ' + e : 'ALL PASSED'); process.exit(bad || e ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
