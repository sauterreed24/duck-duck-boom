#!/usr/bin/env node
// Phone tap targets: how big is everything a host taps, on a phone held sideways (emulated iPhone 13, touch only)?
// Measures every visible control on the roster (12 names on it), the pause/settings menu, and the canvas buttons on
// the title, reveal, show and results screens, in CSS pixels on the phone. Target: WCAG 2.2's 24 px minimum (2.5.8).
//   node eval/phone.js            prints the numbers
//   require('./phone').targets()  returns them (eval/run.js prints them as check 13)
const { openGame } = require('./harness');

const DAY = '2026-06-17', SEED = 0x5EED1234;
const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'];

async function targets() {
  const { devices } = require('playwright');
  const g = await openGame({ date: DAY, device: devices['iPhone 13 landscape'] });
  const page = g.page;
  const steps = n => page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(true); }, n);
  const all = [];
  // DOM controls inside the stage, as the phone shows them (the stage is scaled, so this is the real finger size)
  const dom = where => page.evaluate(where => [...document.querySelectorAll('#ui button, #ui input, #ui select, #ui textarea, #ui summary')]
    .filter(e => e.offsetParent && e.type !== 'file' && !e.closest('.hidden'))
    .map(e => { const r = e.getBoundingClientRect(); return { where, id: e.id || e.className || e.tagName, w: r.width, h: r.height }; })
    .filter(t => t.w > 0 && t.h > 0 && t.h < 300), where);
  // canvas buttons, scaled to the phone
  const cv = where => page.evaluate(where => S.buttons.filter(b => b.fn).map(b => ({ where, id: b.id, w: b.w * VIEW.scale, h: b.h * VIEW.scale })), where);
  await page.evaluate(s => { S.dbg.seed = s; S.settings.autoAdvance = false; S.settings.practice = true; }, SEED);
  await steps(30); all.push(...await cv('title'));
  await page.evaluate(names => { S.roster = names.map((name, i) => ({ name, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() })); S.settings.bonusAmmo = true; saveRoster(true); go('roster'); }, NAMES);   // (Bonus Ammo on: its pickers count too)
  await steps(30); all.push(...await dom('roster'));
  // the roster's header (count, warnings, Undo, Title, Settings) stays in view when the list is scrolled to the end
  const header = await page.evaluate(() => { const r = document.getElementById('roster'); r.scrollTop = 1e6; const t = r.querySelector('.top').getBoundingClientRect(), b = r.getBoundingClientRect(); return t.top >= b.top - 1 && t.bottom <= b.bottom; });
  await page.evaluate(() => { S.settings.bonusAmmo = false; go('title'); openSettings(false); }); await steps(5); all.push(...await dom('settings'));
  await page.evaluate(() => Modal.close()); await steps(5);
  await page.evaluate(() => { createRace(); go('reveal'); }); await steps(60 * 8); all.push(...await cv('reveal'));
  // to the show (host presses the big button whenever it is lit), then the results
  for (let f = 0; f < 60 * 120; f += 10) {
    const st = await page.evaluate(() => ({ s: S.screen, ph: S.screen === 'launch' ? SV.phase : '', e: Big.enabled && Iris.t < 0 }));
    if (st.ph === 'flight' && !all.some(t => t.where === 'show')) { await steps(120); all.push(...(await cv('show')).map(t => Object.assign(t, { where: 'show' }))); }
    if (st.s === 'results') break;
    if (st.e) await page.evaluate(() => primary());
    await steps(10);
  }
  await steps(60 * 4); all.push(...await cv('results'));
  await g.close();
  const small = all.filter(t => Math.min(t.w, t.h) < 24);
  const by = {};
  for (const t of all) { const k = t.where; by[k] = by[k] || { n: 0, ok: 0, min: 1e9 }; by[k].n++; if (Math.min(t.w, t.h) >= 24) by[k].ok++; by[k].min = Math.min(by[k].min, Math.min(t.w, t.h)); }
  const sorted = all.map(t => Math.min(t.w, t.h)).sort((a, b) => a - b);
  return { n: all.length, ok: all.length - small.length, share: Math.round((all.length - small.length) / all.length * 100) / 100, median: Math.round(sorted[sorted.length >> 1]), min: Math.round(sorted[0]), by, smallest: small.sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h)).slice(0, 12).map(t => t.where + ':' + t.id + ' ' + Math.round(t.w) + 'x' + Math.round(t.h)), errors: g.errors.length, header };
}
module.exports = { targets };
if (require.main === module) targets().then(r => {
  console.log('13 phone taps  targets >= 24 px on a sideways iPhone: ' + r.ok + '/' + r.n + ' (' + r.share + '); median ' + r.median + ' px, smallest ' + r.min + ' px; roster header in view when scrolled ' + r.header + '; errors ' + r.errors);
  console.log('   by screen: ' + Object.entries(r.by).map(([k, v]) => k + ' ' + v.ok + '/' + v.n + ' (min ' + Math.round(v.min) + ')').join(', '));
  console.log('   smallest: ' + r.smallest.join(', '));
}).catch(e => { console.error(e); process.exit(1); });
