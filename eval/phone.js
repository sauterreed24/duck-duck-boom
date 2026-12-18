#!/usr/bin/env node
// Phone tap targets: how big is everything a host taps, on a phone held sideways (emulated iPhone 13, touch only)?
// Measures every visible control on the roster (12 names on it), the pause/settings menu, and the canvas buttons on
// the title, reveal, show and results screens, in CSS pixels on the phone. Target: WCAG 2.2's 24 px minimum (2.5.8).
// Also: the volume sliders' thumbs (an iPhone moves a slider only by its thumb), measured from the pixels; and whether a
// first-time host on an empty roster sees where to type names without scrolling (four touch screens).
//   node eval/phone.js            prints the numbers
//   require('./phone').targets()  returns them (eval/run.js prints them as check 13)
const { openGame } = require('./harness');

const DAY = '2026-06-17', SEED = 0x5EED1234;
const NAMES = process.env.DDB_NAMES ? process.env.DDB_NAMES.split(',') : ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'];   // (DDB_NAMES=a,b,... for another roster)

// Text size on the phone (check 17): every text drawn in one frame, at the size it reaches the screen (CSS px: the
// font's px through the canvas transform, the backing store's scale and the stage's scale). Texts that name a player or
// a duck (whole, or cut short with "…", or inside a longer text such as a tag) are counted apart from the rest.
// prev: an earlier frame's result, to count a name seen in either (a list that pages through the names)
async function textSizes(page, prev) {
  return page.evaluate(prev => {
    const P = CanvasRenderingContext2D.prototype;
    if (!P._ddbText) {
      P._ddbText = true;
      for (const fn of ['fillText', 'strokeText']) {
        const orig = P[fn];
        P[fn] = function (str) {
          if (window._ddbTexts && this.canvas === CV) {
            const m = /(\d+(?:\.\d+)?)px/.exec(this.font), t = this.getTransform();
            if (m && this.globalAlpha > 0.3) window._ddbTexts.push({ s: String(str), px: +m[1] * Math.hypot(t.a, t.b) / VIEW.k * VIEW.scale });
          }
          return orig.apply(this, arguments);
        };
      }
    }
    window._ddbTexts = []; EVAL.step(true); const all = window._ddbTexts; window._ddbTexts = null;
    // per player: is their name somewhere in this frame at 10 px or more, whole or cut short to no fewer than 6
    // letters ("Persephone…" reads, "Per…" does not)? Names match as whole words, short ones too ("Bo", "Jo").
    const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), r1 = v => Math.round(v * 10) / 10;
    // (a cut name can sit mid-text, "Persephone Wad… · 2,312 ft", or after a rank, "7. Persephone W…")
    // (and a cut name is only that player's if no other name in the show starts the same: "Christopher Jo…" could be
    // Christopher Johnson or Christopher Johnston, so it tells them apart for neither)
    // (a name cut before its last word, "Chris… Johnston", is read the same way: its start and its last word, together,
    // belong to no other name)
    const seen = (name, x, others) => { const t = x.s; if (new RegExp('(^|[^\\w])' + esc(name) + '($|[^\\w])').test(t)) return 'whole'; let k = null; for (const m of t.matchAll(/([^\s★·:…]+(?: [^\s★·:…]+)*)…(?=( [^\s★·:…]+)?)/g)) { const c = m[1].replace(/^\d+\.\s*/, '').trim(), e = m[2] && name.endsWith(m[2]) && name.length > c.length + m[2].length ? m[2] : ''; if (c.length >= 2 && name.startsWith(c)) { if (c.length + e.length >= Math.min(6, name.length) && !(others || []).some(o => o !== name && o.startsWith(c) && o.endsWith(e))) return 'whole'; k = 'stub'; } } return k; };
    const pls = S.race.players, names = pls.map(p => p.name), dnames = pls.map(p => p.duck.name), rows = pls.map((pl, i) => { let best = prev ? prev.rows[i].px : null, stub = prev ? prev.rows[i].stub : false; for (const x of all) { const k = seen(pl.name, x, names); if (!k) continue; if (k === 'stub') { stub = true; continue; } if (best == null || x.px > best) best = x.px; } return { name: pl.name, px: best, stub }; });
    const ok = rows.filter(r => r.px != null && r.px >= 10);
    const ducks = pls.map((pl, i) => { let b = prev ? prev.ducks[i] : null; for (const x of all) if (seen(pl.duck.name, x, dnames) === 'whole' && (b == null || x.px > b)) b = x.px; return b; });
    return { rows, ducks, n: pls.length, ok: ok.length, min: r1(Math.min(...rows.map(r => r.px == null ? 0 : r.px))), stubs: rows.filter(r => r.stub && !(r.px >= 10)).length, smallest: rows.filter(r => !(r.px >= 10)).sort((a, b) => (a.px || 0) - (b.px || 0)).slice(0, 4).map(r => r.name + ' ' + (r.px == null ? 'nowhere' : r1(r.px))), duckOk: ducks.filter(v => v != null && v >= 10).length };
  }, prev || null);
}
async function targets() {
  const { devices } = require('playwright');
  // (DDB_TRY=name measures the page with a trial switched on, as ?try=name does)
  const g = await openGame({ date: DAY, device: devices['iPhone 13 landscape'], init: process.env.DDB_TRY ? 'history.replaceState(null, "", "?try=' + process.env.DDB_TRY + '")' : undefined });
  const page = g.page;
  const steps = n => page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(true); }, n);
  const all = [], text = {};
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
  const thumbs = await sliderThumbs(page);
  await page.evaluate(() => Modal.close()); await steps(5);
  await page.evaluate(() => { createRace(); go('reveal'); }); await steps(60 * 8); all.push(...await cv('reveal'));
  text.reveal = await textSizes(page);   // (every card turned over by now)
  // to the show (host presses the big button whenever it is lit), then the results
  for (let f = 0; f < 60 * 120; f += 10) {
    const st = await page.evaluate(() => ({ s: S.screen, ph: S.screen === 'launch' ? SV.phase : '', e: Big.enabled && Iris.t < 0 }));
    if (st.ph === 'flight' && !all.some(t => t.where === 'show')) { await steps(120); all.push(...(await cv('show')).map(t => Object.assign(t, { where: 'show' }))); await steps(60 * 4); text.cannon = await textSizes(page); }
    if (st.s === 'results') break;
    if (st.e) await page.evaluate(() => primary());
    await steps(10);
  }
  await steps(60 * 4); all.push(...await cv('results'));
  // on to the crowning (the podium and the list of everyone else), three seconds after the Golden Loaf lands
  for (let f = 0; f < 60 * 60; f += 10) {
    const st = await page.evaluate(() => ({ c: S.screen === 'results' && RS.crowned, e: Big.enabled && Iris.t < 0 && Big.label !== 'DONE' }));
    if (st.c) { await steps(60 * 3); const p1 = await textSizes(page); await steps(60 * 4); text.podium = await textSizes(page, p1); break; }   // (two moments 4 s apart: a list that pages shows everyone)
    if (st.e) await page.evaluate(() => primary());
    await steps(10);
  }
  // the Duck Race, twenty seconds in, twelve ducks: what a finger follows a duck with. A duck, its row on the board
  // and its name tag all do it (reported apart from the count above, which is the cannon show's and unchanged)
  const river = await page.evaluate(names => {
    S.settings.game = 'race'; S.settings.raceLen = 'classic'; S.roster = names.map((name, i) => ({ name, team: i % 3, checked: true })); S.race = null; go('roster'); createRace(); go('reveal');
    for (let f = 0; f < 60 * 200; f++) { EVAL.step(false); if (L.phase === 'derby' && DB.phase === 'run' && DB.T > 20) break; if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) primary(); }
    EVAL.step(true);
    const k = { dbd: 1e9, dbf: 1e9, dbt: 1e9 };
    for (const b of S.buttons.filter(b => b.fn && /^db[dft]/.test(b.id))) k[b.id.slice(0, 3)] = Math.min(k[b.id.slice(0, 3)], Math.round(Math.min(b.w, b.h) * VIEW.scale));
    return { ok: L.phase === 'derby' && DB.phase === 'run', duck: k.dbd, row: k.dbf, tag: k.dbt };
  }, NAMES);
  text.race = await textSizes(page);
  await g.close();
  const small = all.filter(t => Math.min(t.w, t.h) < 24);
  const by = {};
  for (const t of all) { const k = t.where; by[k] = by[k] || { n: 0, ok: 0, min: 1e9 }; by[k].n++; if (Math.min(t.w, t.h) >= 24) by[k].ok++; by[k].min = Math.min(by[k].min, Math.min(t.w, t.h)); }
  const sorted = all.map(t => Math.min(t.w, t.h)).sort((a, b) => a - b);
  const names = await nameBox();
  return { thumbs, thumbMin: Math.min(...thumbs.map(t => t.h)), names, namesOk: Object.values(names).filter(Boolean).length, namesN: Object.keys(names).length, n: all.length, ok: all.length - small.length, share: Math.round((all.length - small.length) / all.length * 100) / 100, median: Math.round(sorted[sorted.length >> 1]), min: Math.round(sorted[0]), by, river, smallest: small.sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h)).slice(0, 12).map(t => t.where + ':' + t.id + ' ' + Math.round(t.w) + 'x' + Math.round(t.h)), errors: g.errors.length, header, text };
}
// each volume slider's thumb: how tall it is under a finger (CSS px). The thumb is the game's red (#e8412c, the sliders'
// accent colour): the tallest run of red pixels in the slider's box (the filled part of the track is thinner)
async function sliderThumbs(page) {
  const ids = await page.evaluate(() => [...document.querySelectorAll('#modal input[type=range]')].filter(e => e.offsetParent).map(e => e.id));
  const out = [];
  for (const id of ids) {
    const el = await page.$('#' + id);
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox(), pad = 20;
    const png = (await page.screenshot({ clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + 2 * pad, height: b.height + 2 * pad } })).toString('base64');
    out.push({ id, h: await page.evaluate(async src => {
      const im = new Image(); im.src = 'data:image/png;base64,' + src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const red = (x, y) => { const i = (y * c.width + x) * 4; return Math.abs(d[i] - 232) < 40 && Math.abs(d[i + 1] - 65) < 45 && Math.abs(d[i + 2] - 44) < 45; };
      let best = 0;
      for (let x = 0; x < c.width; x++) { let run = 0; for (let y = 0; y < c.height; y++) { if (red(x, y)) best = Math.max(best, ++run); else run = 0; } }
      return best;
    }, png) });
  }
  return out;
}
// a first-time host on an empty roster: is the box for today's names (and the one-name box) on screen without scrolling?
async function nameBox() {
  const { devices } = require('playwright');
  const out = {};
  for (const dev of ['iPhone 13 landscape', 'iPhone 13', 'Pixel 7 landscape', 'iPad Pro 11 landscape']) {
    const g = await openGame({ date: DAY, device: devices[dev] });
    await g.page.evaluate(() => { for (let i = 0; i < 20; i++) EVAL.step(true); S.roster = []; go('roster'); for (let i = 0; i < 10; i++) EVAL.step(true); });
    out[dev] = await g.page.evaluate(() => {
      const r = document.getElementById('roster').getBoundingClientRect(), seen = e => { const b = e.getBoundingClientRect(); return b.top >= r.top && b.bottom <= Math.min(r.bottom, innerHeight) + 1; };
      return seen(document.getElementById('paste')) && seen(document.getElementById('addname'));
    });
    await g.close();
  }
  return out;
}
// check 17's line, as the scorecard prints it too
const WHEN17 = { cannon: 'cannon, 12 ducks mid-show', race: 'race, 12 ducks mid-show', reveal: 'reveal, 12 cards turned over', podium: 'crowning, podium and the rest' };
function text17(k, t) { return '17 phone names ' + (WHEN17[k] || k) + ' on a sideways iPhone: players whose name reaches the screen readable (10 px or more, not cut to a stub) ' + t.ok + '/' + t.n + '; the smallest a player\'s best showing gets ' + t.min + ' px' + (t.smallest.length ? ' (' + t.smallest.join(', ') + ')' : '') + (t.stubs ? '; names only seen as stubs ' + t.stubs : '') + '; ducks named readably ' + t.duckOk + '/' + t.n; }
module.exports = { targets, sliderThumbs, nameBox, text17 };
if (require.main === module) targets().then(r => {
  console.log('13 phone taps  targets >= 24 px on a sideways iPhone: ' + r.ok + '/' + r.n + ' (' + r.share + '); median ' + r.median + ' px, smallest ' + r.min + ' px; roster header in view when scrolled ' + r.header + '; errors ' + r.errors);
  console.log('   Duck Race, 12 ducks mid-race: a duck ' + r.river.duck + ' px, its board row ' + r.river.row + ' px, its name tag ' + r.river.tag + ' px');
  for (const k of Object.keys(r.text)) console.log(text17(k, r.text[k]));
  console.log('   by screen: ' + Object.entries(r.by).map(([k, v]) => k + ' ' + v.ok + '/' + v.n + ' (min ' + Math.round(v.min) + ')').join(', '));
  console.log('   smallest: ' + r.smallest.join(', '));
  console.log('   slider thumbs (px): ' + r.thumbs.map(t => t.id + ' ' + t.h).join(', ') + '; name box in view on an empty roster: ' + r.namesOk + '/' + r.namesN + ' (' + Object.entries(r.names).map(([k, v]) => k + ' ' + v).join(', ') + ')');
}).catch(e => { console.error(e); process.exit(1); });
