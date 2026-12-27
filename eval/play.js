#!/usr/bin/env node
// Scripted playthroughs with drawing on (virtual 60 Hz clock, real keyboard and DOM input):
//   1. first-time host: title -> roster (paste names, Tick only these) -> reveal -> salvo -> results -> podium -> DONE
//   2. pause mid-flight freezes the show; P resumes
//   3. reload mid-flight resumes the same race with the same distances
//   4. novice host mashing keys (Space, S, R, T, P, M, N) and resizing the window still reaches the podium, with
//      the same distances as a calm host
//   5. a phone host, touch only (pause, mute, skip, replay; the results; an upright phone)
//   6. an iPhone on silent: the "sound even on silent" setting (Safari's Audio Session API, stood in for here)
//   7. trial ?try=previously: the next show opens with the last real show's best story
//   8. small print: a replay's "to go" count, and a leader out of sight keeps the lead
//   9. the big button cheers in flight, and a click follows a duck (eval/cheer.js)
//  10. name tags and call-outs hold still from frame to frame (eval/steady.js)
// Prints PASS/FAIL per check; exit code 1 on any failure.
//   node eval/play.js   (DDB_ONLY=small: only part 8, a few seconds)
const { openGame } = require('./harness');
const { cheerChecks } = require('./cheer');
const { steadyChecks } = require('./steady');

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'];
const DAY = '2026-06-17', SEED = 0x5EED1234;
const checks = [];
const check = (name, ok, info) => { checks.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  (' + info + ')' : '')); };

const steps = (page, n) => page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(true); }, n);
const state = page => page.evaluate(() => ({ screen: S.screen, phase: L.phase === 'salvo' ? SV.phase : L.phase, big: Big.label, enabled: Big.enabled, iris: Iris.t, rt: S.rt, paused: S.paused, simT: SV.pb ? SV.pb.simT : null, crowned: typeof RS !== 'undefined' && !!RS.crowned, page: typeof RS !== 'undefined' ? RS.page : null }));
// every text the host and the call are shown: drawn on the canvas, handed to Bill's bar or a duck's bubble, a toast
const hookTexts = page => page.evaluate(() => {
  const seen = (window.__texts = new Set()), add = s => { if (s != null) seen.add(String(s)); };
  const t = window.txt; window.txt = function (ctx, s) { add(s); return t.apply(this, arguments); };
  for (const [o, k] of [[Caps, 'say'], [Caps, 'bubbleSay'], [Toast, 'show']]) { const f = o[k]; o[k] = function (s) { add(s); return f.apply(this, arguments); }; }
});
const textsSaying = (page, rx) => page.evaluate(src => [...(window.__texts || [])].filter(s => new RegExp(src, 'i').test(s)), rx);
const dists = page => page.evaluate(() => S.race ? Object.fromEntries(Object.entries(S.race.results).map(([k, r]) => [k, Math.round(r.dist * 100) / 100])) : null);

async function setup(page) {
  await page.evaluate(s => { S.dbg.seed = s; S.settings.autoAdvance = false; S.settings.practice = false; }, SEED);
}
// press Space when the big button is lit, until `until(state)` holds
async function hostUntil(page, until, maxFrames) {
  for (let f = 0; f < maxFrames; f += 10) {
    const st = await state(page);
    if (until(st)) return st;
    if (st.enabled && st.iris < 0 && !(st.screen === 'results' && st.big === 'DONE')) await page.keyboard.press('Space');
    await steps(page, 10);
  }
  return state(page);
}
async function toRoster(page) {
  await page.keyboard.press('Space'); await steps(page, 30);
  const st = await state(page);
  if (st.screen !== 'roster') return false;
  await page.fill('#paste', NAMES.join('\n'));
  await page.click('#onlybtn');
  await steps(page, 10);
  await page.mouse.click(5, 5);   // a click back on the stage, so Space is the big button again
  return true;
}

let errExtra = 0;
async function smallPrint() {
  // ---- 8. small print that must stay true: the replay's board, and who is in front while the leader is out of sight ----
  const g = await openGame({ date: DAY });
  await hookTexts(g.page);
  const rep = await g.page.evaluate(() => {
    S.settings.practice = true; S.settings.salvo = false; S.settings.game = 'cannon'; S.dbg.day = '2026-05-13'; S.dbg.seed = 77;
    S.roster = ['Ada', 'Bo', 'Cy'].map((name, i) => ({ name, team: i, checked: true, day: '2026-05-13' })); createRace(); go('reveal');
    for (let i = 0; i < 20000 && !(S.screen === 'launch' && L.phase === 'idle' && S.race.idx > 0); i++) { EVAL.step(false); if (L.phase !== 'idle' || S.race.idx === 0) if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary(); }
    const togo = () => { window.__texts.clear(); for (let i = 0; i < 40; i++) EVAL.step(true); return [...window.__texts].filter(t => /^\d+ to go$/.test(t)).join(); };
    const before = togo(); replayFlight(); for (let i = 0; i < 40; i++) EVAL.step(true);
    return { before, during: togo(), replay: L.replay };
  });
  check('one-by-one: a replay does not change how many ducks are still to go', rep.replay && rep.before === '2 to go' && rep.during === rep.before, rep.before + ' / in the replay: ' + rep.during);
  const front = await g.page.evaluate(names => {
    S.settings.salvo = true; S.roster = names.map((name, i) => ({ name, team: i % 3, checked: true, day: '2026-05-13' }));
    const out = { hidden: 0, lost: 0, early: 0, lag: 0 }; let lag = 0;
    for (const seed of [79, 80, 92, 100]) {
      S.dbg.seed = seed; S.race = null; createRace(); go('reveal'); let prev = null; S.race.lastWin = 1e9;
      for (let i = 0; i < 20000 && !(S.race.idx > 0 && SV.phase === 'result'); i++) {
        EVAL.step(false); if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary();
        if (S.screen !== 'launch' || SV.phase !== 'flight' || !SV.lead) { prev = null; continue; }
        if (SV.lead && !SV.lead.vis && !SV.lead.done && SV.pb) { S.race.lastWin = SV.lead.seenX + 1; EVAL.step(false); if (!SV.lead.vis && SV.pb.fired.has('lw')) out.early++; SV.pb.fired.delete('lw'); S.race.lastWin = 1e9; }
        // (a duck clear of the named leader by more than 40 ft: how many frames in a row until the header agrees)
        lag = Math.max(...SV.fl.map(salvoSeenX)) - salvoSeenX(SV.lead) > 40 ? lag + 1 : 0; out.lag = Math.max(out.lag, lag);
        if (prev && !prev.vis && !prev.done) { out.hidden++; if (SV.lead !== prev && prev.seenX > (SV.lead.done ? SV.lead.x : SV.lead.seenX) + 1) out.lost++; }
        prev = SV.lead;
      }
    }
    return out;
  }, NAMES);
  check('the salvo: a leader out of sight for a moment does not lose the lead to a duck further back', front.hidden > 30 && front.lost === 0 && front.early === 0, front.hidden + ' frames with the leader hidden, lead lost ' + front.lost + ', a line to beat called early ' + front.early);
  check('the salvo: whoever is in front by more than 40 ft is named as in front within a sixth of a second', front.lag <= 10, 'longest wait ' + front.lag + ' frames');
  // a bonus shot: the button still says so after a replay, a legendary duck makes one entry in the Waddle, not one a
  // shot, and a leader's own shorter bonus shot is not a rival's defeat (nor is there a "next volley" after the last)
  const bon = await g.page.evaluate(() => {
    const out = { label: '', legends: {}, said: [] };
    S.settings.bonusAmmo = true;
    for (const salvo of [false, true]) {
      S.settings.salvo = salvo; S.dbg.seed = 77; S.race = null;
      S.roster = [{ name: 'Ada', team: 0, checked: true, day: '2026-05-13', ammo: 3 }]; createRace();
      S.race.players[0].duck = generateDuck(777, { forceRarity: 'legendary' }); go('reveal'); window.__texts.clear(); let replayed = false;
      for (let i = 0; i < 40000 && !(S.screen === 'results' && S.race.idx > 0); i++) {
        EVAL.step(false);
        if (!salvo && !replayed && S.screen === 'launch' && L.phase === 'idle' && S.race.idx > 0) { replayed = true; replayFlight(); while (L.replay) EVAL.step(false); out.label = Big.label; }
        if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5) primary();
      }
      out.legends[salvo ? 'salvo' : 'one'] = S.race.legend.filter(l => /Legendary/.test(l.what)).length;
      if (salvo) out.said = [...window.__texts].filter(t => /Nobody caught|came up short|keeps the lead|Next volley/.test(t));
    }
    S.settings.bonusAmmo = false;
    return out;
  });
  check('bonus shots: the button after a replay, one legendary entry a show, and no defeat by your own duck', bon.label === 'BONUS SHOT' && bon.legends.one === 1 && bon.legends.salvo === 1 && !bon.said.length, bon.label + ', legendary entries ' + bon.legends.one + ' and ' + bon.legends.salvo + ', ' + (bon.said.join(' / ') || 'no such line'));
  // ordinary names (a first and last name of up to 17 letters) are never cut short: over the ducks and on the arrows,
  // boards, results, panorama and roster; and a message in flight lies clear of the chips that carry the race
  // (eval/names.js measures the same over many shows)
  const N = require('./names'), cuts = [], thin = [];
  // (the game embeds no font: played in this machine's own and in a wide one)
  const wide = await openGame({ date: DAY, font: 'DejaVu Sans' });
  for (const [font, page] of [['', g.page], ['wide font, ', wide.page]]) for (const o of [{ game: 'salvo', n: 12, seed: 5 }, { game: 'race', n: 12, seed: 9 }, { game: 'salvo', n: 24, seed: 7 }]) { const r = await N.playShow(g.page, Object.assign({ day: '2026-05-13', every: 20 }, o)); for (const at of ['reveal', 'over the ducks', 'boards', 'results', 'panorama']) if (!r.t[at] || r.t[at][1] < 10) thin.push(font + o.game + ' ' + o.n + ', ' + at + ' ' + (r.t[at] ? r.t[at][1] : 0)); for (const at in r.t) if (r.t[at][0]) cuts.push(font + o.game + ' ' + o.n + ', ' + at + ' ' + r.t[at][0]); cuts.push(...r.ex); }
  const wr = await N.roster(wide.page), wa = await N.roster(wide.page, true); errExtra += wide.errors.length; await wide.close();
  const ros = await N.roster(g.page), ammo = await N.roster(g.page, true);
  const ph = await openGame({ date: DAY, device: require('playwright').devices['iPhone 13 landscape'] }), pr = await N.roster(ph.page); errExtra += ph.errors.length; await ph.close();
  check('ordinary names are written whole, everywhere: ducks, arrows, boards, results, panorama, roster', !cuts.length && !thin.length && !ros.cut.length && !ammo.cut.length && !pr.cut.length && !wr.cut.length && !wa.cut.length && ros.boxes === 40 && ros.rows === 1 && ammo.rows === 1 && pr.px >= 34, cuts.concat(ros.cut, ammo.cut, pr.cut, wr.cut, wa.cut).slice(0, 6).join(' | ') + (thin.length ? ' too few names seen: ' + thin.join(', ') : '') + ' smallest roster print on a phone ' + pr.px);
  const m1 = await N.messages(g.page, { game: 'salvo', n: 6, day: DAY, seed: 7 }), m2 = await N.messages(g.page, { game: 'classic', n: 4, day: DAY, seed: 7 });
  check('a message in flight lies clear of who is in front and how far there is to go', m1.shown >= 10 && m2.shown >= 10 && m1.over + m2.over === 0, 'salvo ' + m1.over + ' of ' + m1.shown + ', one-by-one ' + m2.over + ' of ' + m2.shown);
  errExtra += g.errors.length;
  await g.close();
}

async function main() {
  if (process.env.DDB_ONLY === 'small') { await smallPrint(); const f = checks.filter(c => !c.ok).length + errExtra; console.log(f ? f + ' FAILED' : 'ALL ' + checks.length + ' PASSED'); process.exit(f ? 1 : 0); }
  // ---- 1. first-time host, the whole show ----
  let g = await openGame({ date: DAY });
  await setup(g.page);
  check('title screen comes up with START', (await state(g.page)).big === 'START');
  // a first-time host: Space on an empty roster says where today's names go, and the cursor is there
  await g.page.keyboard.press('Space'); await steps(g.page, 30);
  await g.page.keyboard.press('Space'); await steps(g.page, 10);
  const hint = await g.page.evaluate(() => ({ toast: document.getElementById('toast').textContent, focus: document.activeElement && document.activeElement.id }));
  check('Space on an empty roster points a first-time host at Today\'s list', /Today's list/.test(hint.toast) && hint.focus === 'paste', hint.toast + ' / focus ' + hint.focus);
  // ...a click on the greyed-out big button says the same (a mouse or touch host)
  await g.page.evaluate(() => { document.getElementById('toast').textContent = ''; document.activeElement.blur(); });
  await steps(g.page, 30);
  const bp = await g.page.evaluate(() => ({ x: Big.x * VIEW.scale + VIEW.ox, y: Big.y * VIEW.scale + VIEW.oy }));
  await g.page.mouse.click(bp.x, bp.y); await steps(g.page, 5);
  check('a click on the greyed-out button on an empty roster gives the same hint', /Today's list/.test(await g.page.evaluate(() => document.getElementById('toast').textContent)));
  // ...names typed but not applied yet: the hint names the button, and the next Space presses it
  await g.page.fill('#paste', 'Zed\nYara'); await g.page.mouse.click(5, 5); await steps(g.page, 30);
  await g.page.keyboard.press('Space'); await steps(g.page, 5);
  const h2 = await g.page.evaluate(() => ({ toast: document.getElementById('toast').textContent, focus: document.activeElement && document.activeElement.id }));
  await g.page.keyboard.press('Space'); await steps(g.page, 10);
  check('typed but unapplied names: the hint names Tick only these, and Space presses it', /Tick only these/.test(h2.toast) && h2.focus === 'onlybtn' && await g.page.evaluate(() => S.roster.filter(p => p.checked).length === 2), h2.toast + ' / focus ' + h2.focus);
  await g.page.evaluate(() => { S.roster = []; Roster.render(); });   // (back to the empty roster the rest expects)
  await g.page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); go('title'); });
  await steps(g.page, 40);   // (past the big button's double-press guard)
  check('Space opens the roster; pasted names are ticked', await toRoster(g.page) && await g.page.evaluate(n => S.roster.filter(p => p.checked).length === n, NAMES.length));
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  check('Space on the roster starts the reveal', (await state(g.page)).screen === 'reveal');
  let st = await hostUntil(g.page, s => s.screen === 'launch' && s.phase === 'flight', 60 * 60);
  check('host reaches the salvo flight', st.phase === 'flight', st.screen + '/' + st.phase);
  st = await hostUntil(g.page, s => s.screen === 'results', 60 * 90);
  check('host reaches the results', st.screen === 'results');
  const calm = await dists(g.page);
  st = await hostUntil(g.page, s => s.crowned, 60 * 90);
  check('host reaches the crowning', st.crowned);
  await steps(g.page, 60 * 6);
  await g.page.keyboard.press('Space'); await steps(g.page, 40);
  st = await state(g.page);
  check('DONE returns to the title, with Last results kept', st.screen === 'title' && await g.page.evaluate(() => !!finishedShow()), st.screen);
  check('the finished show is in the history', await g.page.evaluate(() => S.history.length === 1));

  // ---- 1b. a first-time visitor tries it without typing: sample ducks, a practice show, nothing kept ----
  {
    const v = await openGame({ date: DAY });
    await v.page.keyboard.press('Space'); await steps(v.page, 30);
    let ok = !!(await v.page.$('#rsample')), acts = 1;
    if (ok) {
      await v.page.click('#rsample'); acts++; await steps(v.page, 20);
      let s2 = await hostUntil(v.page, s => s.phase === 'flight', 60 * 60);
      ok = s2.phase === 'flight';
      s2 = await hostUntil(v.page, s => s.crowned, 60 * 120); await steps(v.page, 60 * 6);
      await v.page.keyboard.press('Space'); await steps(v.page, 40);
      // (read back from storage as the game does: loadRoster / loadHistory return lists)
      ok = ok && await v.page.evaluate(() => S.screen === 'title' && !S.roster.length && !loadRoster().length && !loadHistory().length && !finishedShow());
    }
    check('a first-time visitor can watch a sample show without typing a name, and nothing is kept', ok);
    errExtra += v.errors.length;
    await v.close();
  }

  // ---- 2. pause freezes the show ----
  await g.page.evaluate(() => { S.dbg.seed = 0x5EED1234; S.settings.practice = true; });
  await g.page.keyboard.press('Space'); await steps(g.page, 30);
  await g.page.keyboard.press('Space'); await steps(g.page, 20);   // roster still has the names ticked
  st = await hostUntil(g.page, s => s.phase === 'flight' && s.simT > 4, 60 * 60);
  await g.page.keyboard.press('p'); await steps(g.page, 5);
  const a = await state(g.page); await steps(g.page, 120); const b = await state(g.page);
  check('P pauses: the show clock and the flight stand still', a.paused && b.paused && a.rt === b.rt && a.simT === b.simT);
  await g.page.keyboard.press('p'); await steps(g.page, 30);
  const c = await state(g.page);
  check('P again resumes the flight', !c.paused && c.simT > b.simT);
  await g.close();

  // ---- 3. reload mid-flight resumes the same race ----
  g = await openGame({ date: DAY });
  await setup(g.page);
  await toRoster(g.page);
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  st = await hostUntil(g.page, s => s.phase === 'flight' && s.simT > 6, 60 * 60);
  const raceId = await g.page.evaluate(() => S.race.id);
  await g.page.reload(); await g.page.waitForFunction(() => typeof S !== 'undefined');
  await setup(g.page);
  st = await state(g.page);
  check('after a reload the title offers RESUME SHOW', st.big === 'RESUME SHOW', st.big);
  await g.page.keyboard.press('Space'); await steps(g.page, 30);
  st = await state(g.page);
  check('RESUME SHOW goes straight back to the cannon with the same race', st.screen === 'launch' && await g.page.evaluate(id => S.race && S.race.id === id, raceId), st.screen);
  st = await hostUntil(g.page, s => s.screen === 'results', 60 * 120);
  const resumed = await dists(g.page);
  check('the resumed show lands every duck exactly where the uninterrupted one did', JSON.stringify(resumed) === JSON.stringify(calm));
  await g.close();

  // ---- 4. novice host: mashing keys and resizing ----
  g = await openGame({ date: DAY });
  await setup(g.page);
  await toRoster(g.page);
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  const keys = ['Space', 'Space', 'Space', 's', 'r', 't', 'p', 'm', 'n', 'Space'];
  let x = 12345, done = false;
  const rnd = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296; };
  for (let i = 0; i < 1500 && !done; i++) {
    const k = keys[Math.floor(rnd() * keys.length)];
    await g.page.keyboard.press(k);
    if (rnd() < 0.05) await g.page.setViewportSize({ width: 600 + Math.floor(rnd() * 1300), height: 400 + Math.floor(rnd() * 700) });
    if (await g.page.evaluate(() => S.paused)) await g.page.keyboard.press('p');   // the masher always un-pauses
    if (await g.page.evaluate(() => typeof Modal !== 'undefined' && Modal.isOpen)) await g.page.keyboard.press('Escape');
    await steps(g.page, 4 + Math.floor(rnd() * 20));
    st = await state(g.page);
    done = st.screen === 'results' && st.crowned;
  }
  check('a key-mashing host still reaches the crowning', done, st.screen + '/' + st.phase);
  check('mashing (skips, replays, turbo) never changes a distance', JSON.stringify(await dists(g.page)) === JSON.stringify(calm));
  let errs = g.errors.length;
  await g.close();

  // ---- 5. a phone host: touch only (no keyboard), the sample show ----
  {
    const { devices } = require('playwright');
    const v = await openGame({ date: DAY, device: devices['iPhone 13 landscape'] });
    await v.page.evaluate(s => { S.dbg.seed = s; }, SEED);
    await hookTexts(v.page);
    const tap = async (x, y) => { const p = await v.page.evaluate(([x, y]) => { const s = VIEW.scale; return VIEW.rot ? { x: VIEW.ox + 1080 * s - y * s, y: VIEW.oy + x * s } : { x: VIEW.ox + x * s, y: VIEW.oy + y * s }; }, [x, y]); await v.page.touchscreen.tap(p.x, p.y); };
    const tapId = async id => { const b = await v.page.evaluate(id => S.buttons.find(b => b.id === id), id); if (!b) return false; await tap(b.x + b.w / 2, b.y + b.h / 2); return true; };
    const tapBig = async () => { await tap(await v.page.evaluate(() => Big.x), await v.page.evaluate(() => Big.y)); };
    const host = async (until, max) => { for (let f = 0; f < max; f += 10) { const s = await state(v.page); if (until(s)) return s; if (s.enabled && s.iris < 0 && !(s.screen === 'results' && s.big === 'DONE')) await tapBig(); await steps(v.page, 10); } return state(v.page); };
    await steps(v.page, 30); await tapBig(); await steps(v.page, 30);
    const smp = await v.page.$('#rsample'); if (smp) await smp.tap();
    await steps(v.page, 20);
    let s5 = await host(s => s.phase === 'flight' && s.simT > 3, 60 * 60);
    // the show's host keys, as buttons: pause, skip, replay, mute
    const reach = new Set();
    if (await tapId('tkpause')) { await steps(v.page, 5); if ((await state(v.page)).paused) reach.add('pause'); }
    const sc = await v.page.$('#sclose'); if (sc) await sc.tap(); await steps(v.page, 10);
    const m0 = await v.page.evaluate(() => S.settings.muted);
    if (await tapId('tkmute')) { await steps(v.page, 5); if (await v.page.evaluate(m0 => S.settings.muted !== m0, m0)) reach.add('mute'); await steps(v.page, 30); await tapId('tkmute'); }
    await steps(v.page, 30);
    // (a double tap on Skip: the second tap must not land on a button that moved into the spot, e.g. Replay)
    const sk = await v.page.evaluate(() => S.buttons.find(b => b.id === 'tkskip'));
    if (sk) { await tap(sk.x + sk.w / 2, sk.y + sk.h / 2); await steps(v.page, 8); await tap(sk.x + sk.w / 2, sk.y + sk.h / 2); await steps(v.page, 10); if (['result', 'idle'].includes((await state(v.page)).phase) && !(await v.page.evaluate(() => SV.replay))) reach.add('skip'); }
    await steps(v.page, 60);
    if (await tapId('tkreplay')) { await steps(v.page, 10); if (await v.page.evaluate(() => SV.replay && SV.phase === 'flight')) reach.add('replay'); }
    check('a phone host (touch only) can pause, mute, skip (a double tap too) and replay the show', reach.size === 4, [...reach].join(', ') + ' (' + reach.size + '/4)');
    s5 = await host(s => s.crowned, 60 * 150);
    check('a phone host (touch only) reaches the crowning', s5.crowned, s5.screen + '/' + s5.phase);
    // ...and can pause on the results screen too (the P menu), then carry on
    await steps(v.page, 60 * 2);
    const rp = await tapId('tkpause'); await steps(v.page, 5);
    const rpOk = rp && await v.page.evaluate(() => Modal.isOpen && S.paused);
    const sc2 = await v.page.$('#sclose'); if (sc2) await sc2.tap(); await steps(v.page, 10);
    check('a phone host can pause on the results screen and resume', rpOk && await v.page.evaluate(() => !Modal.isOpen && !S.paused));
    const vClick = await textsSaying(v.page, 'click'), vTap = await textsSaying(v.page, '^(?=.*\\btap\\b)(?=.*duck)');
    errs += v.errors.length;
    await v.close();
    // held upright: the space under the show says to turn the phone; a desktop never shows it, nor the touch buttons
    const u = await openGame({ date: DAY, device: devices['iPhone 13'] });
    const upright = await u.page.evaluate(() => { const t = document.getElementById('turn'); return !!t && !t.classList.contains('hidden'); });
    await u.close();
    const d = await openGame({ date: DAY });
    await hookTexts(d.page);
    await d.page.keyboard.press('Space'); await steps(d.page, 30);
    await d.page.evaluate(() => { S.roster = SAMPLE_NAMES.map((name, i) => ({ name, team: i % 3, checked: true })); });
    await d.page.keyboard.press('Space'); await steps(d.page, 20);
    let tkSeen = false;
    for (let f = 0; f < 60 * 50; f += 10) { const s = await state(d.page); if (s.phase === 'result') break; if (s.enabled && s.iris < 0) await d.page.keyboard.press('Space'); await steps(d.page, 10); if (await d.page.evaluate(() => S.buttons.some(b => /^tk/.test(b.id)))) tkSeen = true; }
    const deskTurn = await d.page.evaluate(() => { const t = document.getElementById('turn'); return !!t && !t.classList.contains('hidden'); });
    const dClick = await textsSaying(d.page, 'click.*duck|duck.*click');
    // (Bill's first word on the reveal, how to swap a duck, said the desktop's "click" on a phone too)
    check('a touch host is never told to "click" (Bill\'s reroll hint says tap); a desktop host still is', !vClick.length && vTap.length > 0 && dClick.length > 0, 'touch: ' + (vClick[0] || vTap[0] || 'no reroll hint seen') + ' / desktop: ' + (dClick[0] || 'no reroll hint seen'));
    await d.close();
    check('a phone held upright is told to turn sideways; a desktop sees neither that nor the touch buttons', upright && !deskTurn && !tkSeen, 'upright ' + upright + ', desktop hint ' + deskTurn + ', desktop buttons ' + tkSeen);
  }
  // ---- 6. an iPhone on silent: Safari's Audio Session API (a stand-in here: Chromium doesn't have it) ----
  {
    const { devices } = require('playwright');
    const STUB = () => { Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true }); };
    const a = await openGame({ date: DAY, device: devices['iPhone 13 landscape'], init: STUB });
    const box = () => a.page.evaluate(() => { const e = document.getElementById('ssilent'); return e ? e.checked : null; });
    await steps(a.page, 20); await a.page.evaluate(() => openSettings(false)); await steps(a.page, 5);
    const off0 = await box(), type0 = await a.page.evaluate(() => navigator.audioSession.type);
    const sil = await a.page.$('#ssilent'); if (sil) { await sil.scrollIntoViewIfNeeded(); await sil.tap(); } await steps(a.page, 5);
    const on = await a.page.evaluate(() => navigator.audioSession.type);
    // muted, it lets go (other apps' music may come back); hidden (another app, a locked phone), the sound is held
    const mute = await a.page.evaluate(() => { toggleMute(); const m = navigator.audioSession.type; toggleMute(); return m + '/' + navigator.audioSession.type; });
    await a.page.evaluate(() => Modal.close()); await steps(a.page, 5);
    const hide = await a.page.evaluate(async h => { Object.defineProperty(document, 'hidden', { get: () => h.v, configurable: true }); const out = []; for (const v of [true, false]) { h.v = v; document.dispatchEvent(new Event('visibilitychange')); /* the browser suspends and resumes the sound asynchronously: wait for it to settle (up to 3 s), not a fixed time */ for (let i = 0; i < 60 && SFX.state !== (v ? 'suspended' : 'running'); i++) await new Promise(r => setTimeout(r, 50)); out.push(SFX.state); } return out.join('/'); }, { v: false });
    await a.page.reload(); await a.page.waitForFunction(() => typeof S !== 'undefined'); await steps(a.page, 10);
    const kept = await a.page.evaluate(() => navigator.audioSession.type);
    await a.page.evaluate(() => openSettings(false)); await steps(a.page, 5);
    const kbox = await box(); const sil2 = await a.page.$('#ssilent'); if (sil2) { await sil2.scrollIntoViewIfNeeded(); await sil2.tap(); } await steps(a.page, 5);
    const back = await a.page.evaluate(() => navigator.audioSession.type);
    errs += a.errors.length; await a.close();
    const d = await openGame({ date: DAY, init: STUB });   // (a desktop whose browser has the API too, e.g. Safari on a Mac)
    await d.page.evaluate(() => { for (let i = 0; i < 20; i++) EVAL.step(true); openSettings(false); });
    const none = await d.page.evaluate(() => !document.getElementById('ssilent'));
    errs += d.errors.length; await d.close();
    check('iPhone on silent: the "sound even on silent" setting starts off, makes the page a player when ticked (not while muted; sound held while hidden), is remembered after a reload, and only shows on a touch screen whose browser has it',
      off0 === false && type0 === 'auto' && on === 'playback' && mute === 'auto/playback' && hide === 'suspended/running' && kept === 'playback' && kbox === true && back === 'auto' && none,
      'box ' + off0 + ', ' + type0 + ' -> ' + on + ', muted/unmuted ' + mute + ', hidden/shown ' + hide + ', after reload ' + kept + ' (box ' + kbox + '), unticked ' + back + ', desktop: no setting ' + none);
  }
  // ---- 7. trial 'previously' (?try=previously): after a real show, the next one opens with its best story ----
  {
    const reveal = async q => {
      const t = await openGame({ date: DAY, query: q });
      const r = await t.page.evaluate(() => {
        const out = [];
        for (const game of ['cannon', 'race']) for (let i = 0; i < 3; i++) {
          const run = c => game === 'race' ? EVAL.runRace(c) : EVAL.runShow(c);
          run({ day: '2026-03-0' + (2 + i), seed: 7000 + i, n: 12, toResults: true });
          const A = S.race; Store.set('last', Object.assign({}, A, { stage: 'results' }));   // (as a real show is kept)
          const hls = (() => { const k = S.race; S.race = A; const h = computeHighlights(A, 3, computeAwards(A).awards); S.race = k; return h; })();   // (the results page's three)
          const r = run({ day: '2026-03-1' + (2 + i), seed: 8000 + i, n: 12, toResults: true });
          const said = r.bill.map(b => b.text);
          // (the pace: when the cannon fired, or when each part of the river race began)
          out.push({ game, hls, first: said[0], forecast: said.some(x => /Forecast:/.test(x)), pace: JSON.stringify([r.toFire, r.at]), n: said.length });
        }
        // a sample show (the roster's button for a first-time visitor) has no past: never a real team's story
        S.dbg.seed = 4321; S.settings.game = 'cannon'; S.dbg.day = '2026-03-20';
        createRace(SAMPLE_NAMES.map((name, i) => ({ name, team: i % 3, checked: true }))); Caps.reset(); go('reveal');
        for (let i = 0; i < 30; i++) EVAL.step(false);
        return { list: out, sample: (Caps.cur && Caps.cur.text) || '' };
      });
      errs += t.errors.length; await t.close(); return r;
    };
    const OFF = await reveal(''), ON = await reveal('?try=previously'), off = OFF.list, on = ON.list;
    const okOff = off.every(o => o.first === "Let's meet today's ducks!");
    const okOn = on.every((o, i) => o.hls.some(h => o.first === 'Last time on Duck Duck BOOM! ' + h || o.first === 'Last time: ' + h) && o.forecast === off[i].forecast && o.pace === off[i].pace && /"run"|^\[\d/.test(o.pace));
    check('trial previously: off, the reveal opens as before; on, it opens with the last real show\'s best story instead (never in a sample show), and the forecast and the pace are as with it off', okOff && okOn && ON.sample === "Let's meet today's ducks!",
      'off: ' + off.map(o => o.first.slice(0, 12)).join(' | ') + ' / on: ' + on.map(o => (o.first || '').slice(0, 40)).join(' | ') + ' / sample show: ' + ON.sample.slice(0, 40));
  }
  await smallPrint();
  errExtra += await cheerChecks(check);
  errExtra += await steadyChecks(check);

  check('no page errors in any playthrough', errs + errExtra === 0, (errs + errExtra) + ' errors');
  const fails = checks.filter(c => !c.ok).length;
  console.log(fails ? fails + ' FAILED' : 'ALL ' + checks.length + ' PASSED');
  process.exitCode = fails ? 1 : 0;
}
main().catch(e => { console.error(e); process.exit(1); });
