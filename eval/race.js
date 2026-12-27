#!/usr/bin/env node
// The Duck Race (the river, not the cannon): scripted playthroughs with drawing on, a virtual 60 Hz clock, and the
// real keyboard, DOM and touch input.
//   1. a host picks Duck race on the roster and plays the whole show: start line -> race -> results -> podium -> DONE
//   2. pause mid-race freezes the river; P resumes
//   3. reload mid-race resumes the same race with the same times; the title draws while a show is in progress; a race
//      resumed after everybody is home shows the field at the finish and replays; Settings closed with Escape gives
//      Space back to the big button
//   4. a host mashing keys (Space, S, R, T, P, M, N) and resizing the window still reaches the podium, same times
//   5. fairness: the size of the field, a late heat and a removed duck never change anybody's time
//   6. every river length under every rule of the day, from one duck to forty: no errors, nothing broken on screen
//   7. a phone host (touch only): pause, mute, skip, replay
//   8. the cannon still works after a Duck Race, and the two kinds of show keep separate records
//   9. name tags on the river: in a field too big to tag everybody at once, every duck can still be found
// Prints PASS/FAIL per check; exit code 1 on any failure.
//   node eval/race.js
const { openGame, labelStats } = require('./harness');

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu'];
const DAY = '2026-06-17', SEED = 0x5EED1234;
const checks = [];
const check = (name, ok, info) => { checks.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  (' + info + ')' : '')); };

const steps = (page, n) => page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(true); }, n);
const state = page => page.evaluate(() => ({ screen: S.screen, phase: S.screen === 'launch' ? (L.phase === 'derby' ? DB.phase : L.phase) : '', big: Big.label, enabled: Big.enabled, iris: Iris.t, rt: S.rt, paused: S.paused, T: DB.T, home: DB.home, replay: DB.replay, crowned: !!RS.crowned, page: RS.page, mode: S.race ? S.race.mode : null }));
const times = page => page.evaluate(() => S.race ? Object.fromEntries(Object.entries(S.race.results).map(([k, r]) => [k, r.time])) : null);
const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

async function setup(page) {
  await page.evaluate(s => { S.dbg.seed = s; S.settings.autoAdvance = false; S.settings.practice = false; }, SEED);
}
async function hostUntil(page, until, maxFrames) {
  for (let f = 0; f < maxFrames; f += 10) {
    const st = await state(page);
    if (until(st)) return st;
    if (st.enabled && st.iris < 0 && !(st.screen === 'results' && st.big === 'DONE')) await page.keyboard.press('Space');
    await steps(page, 10);
  }
  return state(page);
}
// title -> roster, today's names ticked, Duck race picked from the roster's game box (as a host would)
async function toRoster(page, pick) {
  await page.keyboard.press('Space'); await steps(page, 30);
  if ((await state(page)).screen !== 'roster') return false;
  await page.fill('#paste', NAMES.join('\n'));
  await page.click('#onlybtn');
  await steps(page, 10);
  if (pick !== false) await page.selectOption('#tgame', 'race');
  await steps(page, 5);
  await page.mouse.click(5, 5);   // a click back on the stage, so Space is the big button again
  return true;
}

// ---- 10. found by the round 9 review (on its own: DDB_ONLY=review node eval/race.js) ----
async function review() {
  let errs = 0;
  // a big Duck Race resumed after a reload used to come back in turbo (the one-by-one show's rule for 16 ducks and up)
  let v = await openGame({ date: DAY });
  await setup(v.page);
  const arm = () => v.page.evaluate(({ day, seed }) => {
    S.settings.game = 'race'; S.settings.raceLen = 'sprint'; S.settings.practice = false; S.settings.autoAdvance = false; S.settings.turboDefault = false; S.dbg.day = day; S.dbg.seed = seed;
    S.roster = Array.from({ length: 16 }, (_, i) => ({ name: 'Player ' + (i + 1), team: i % 3, checked: true, day })); S.race = null; Caps.reset(); go('roster'); Roster.hide(); createRace(); go('reveal');
    let n = 0; while (n++ < 60 * 200 && !(S.screen === 'launch' && DB.phase === 'armed')) { EVAL.step(false); if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4 && S.screen !== 'launch') primary(); }
    return { turbo: S.turbo, phase: DB.phase };
  }, { day: DAY, seed: SEED });
  const b4 = await arm();
  await v.page.reload(); await v.page.waitForFunction(() => typeof S !== 'undefined'); await setup(v.page); await steps(v.page, 10);
  await v.page.keyboard.press('Space'); await steps(v.page, 40);
  const af = await v.page.evaluate(() => { const seen = [], o = window.txt; window.txt = function (c, s) { seen.push(String(s)); return o.apply(this, arguments); }; EVAL.step(true); window.txt = o; return { turbo: S.turbo, mode: S.race && S.race.mode, n: S.race ? S.race.players.length : 0, badge: seen.some(s => /TURBO/.test(s)) }; });
  check('sixteen ducks, reloaded on the start line and resumed: the race is not in turbo', b4.phase === 'armed' && !b4.turbo && af.mode === 'derby' && af.n === 16 && !af.turbo && !af.badge, 'before ' + b4.turbo + ', after ' + af.turbo + (af.badge ? ', TURBO badge drawn' : ''));
  // a damaged Waddle of Fame entry (no duck name, from a hand-edited backup) used to stop the title drawing
  const title = await v.page.evaluate(day => {
    Store.del('current'); S.race = null; S.history = [{ id: 'X1', date: day, mode: 'derby', len: 'sprint', res: [{ p: 'Ada', dist: 6000, time: 40 }, { p: 'Bo', dist: 5900, time: 41 }] }, { id: 'X2', date: day, res: [{ p: 'Ada', dist: 900 }, { p: 'Bo', dist: 800 }] }];
    STORY.key = null; go('title'); let err = ''; for (let i = 0; i < 20; i++) EVAL.step(false);
    const seen = [], o = window.txt; window.txt = function (c, s) { seen.push(String(s)); return o.apply(this, arguments); };
    try { draw(); } catch (e) { err = String(e); } window.txt = o;
    return { err, buttons: S.buttons.length, bad: seen.filter(s => /undefined|NaN|\[object/.test(s)) };
  }, DAY).catch(e => ({ err: String(e).split('\n')[0], buttons: 0, bad: [] }));
  check('a saved race with no duck names in it still lets the title draw, buttons and all', !title.err && title.buttons >= 3 && !title.bad.length, (title.err || title.buttons + ' buttons') + ' ' + title.bad.join(' | '));
  // a damaged show in progress (a player with no duck, from a hand-edited backup) used to throw on RESUME SHOW
  await v.page.evaluate(day => { S.history = []; Store.del('last'); Store.set('current', { id: 'BAD1', stage: 'launch', mode: 'derby', len: 'sprint', day, seed: 5, players: [{ name: 'Ada', key: 'ada', team: 0 }], queue: [{ p: 0, s: 0 }], idx: 0, results: {} }); }, DAY);
  const e0 = v.errors.length;
  await v.page.reload(); await v.page.waitForFunction(() => typeof S !== 'undefined'); await setup(v.page); await steps(v.page, 10);
  const dmg = { big: (await state(v.page)).big };
  await v.page.keyboard.press('Space'); await steps(v.page, 40);
  dmg.screen = (await state(v.page)).screen; dmg.errs = v.errors.length - e0;
  check('a damaged show in progress is not offered for resume: the title starts a new show, no error', dmg.big !== 'RESUME SHOW' && dmg.screen === 'roster' && dmg.errs === 0, dmg.big + ' -> ' + dmg.screen + ', ' + dmg.errs + ' errors');
  await v.page.evaluate(() => Store.del('current'));
  errs += v.errors.length;
  await v.close();
  // a ?classic link, and the host picks Duck race on the roster: the show that starts is a Duck Race
  v = await openGame({ date: DAY, query: '?classic' });
  await setup(v.page);
  const m0 = await v.page.evaluate(() => showMode());
  await steps(v.page, 30); await v.page.keyboard.press('Space'); await steps(v.page, 30);
  await v.page.fill('#paste', 'Ada\nBo\nCy'); await v.page.click('#onlybtn'); await steps(v.page, 5);
  await v.page.selectOption('#tgame', 'race'); await steps(v.page, 5);
  await v.page.mouse.click(5, 5); await v.page.keyboard.press('Space'); await steps(v.page, 20);
  const m1 = await v.page.evaluate(() => S.race && S.race.mode);
  check('on a ?classic link the page opens on the cannon, and picking Duck race there starts a Duck Race', m0 === 'classic' && m1 === 'derby', m0 + ' -> ' + m1);
  errs += v.errors.length;
  await v.close();
  // a late heat is its own race: nobody from it "led the race" or "was 2nd at the halfway buoy" of the whole board
  v = await openGame({ date: DAY });
  let mixed = [], shows = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const r = await v.page.evaluate(o => {
      EVAL.runRace(o);
      const R = S.race, st = standings(), A = computeAwards(R), hl = computeHighlights(R, 5, A.awards), n = st.length;
      const late = R.players.filter(p => p.late), out = [];   // (led and the halfway place are a heat's own, the first heat's too)
      for (const a of A.awards) if (['early', 'climber', 'd_wire'].indexOf(a.id) >= 0) out.push(C.AWARDS[a.id].name + ' -> ' + a.e.pl.name);
      for (const t of hl) if (/led the race|halfway buoy|start line to the finish/.test(t)) out.push(t);
      return { out, late: late.length, n };
    }, { day: '2026-12-14', seed, names: ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay'], len: 'sprint', late: ['Zed', 'Yan', 'Xi', 'Wes', 'Val'], toResults: true, practice: true });
    if (r.late === 5 && r.n === 11) shows++;
    mixed = mixed.concat(r.out.map(t => 'seed ' + seed + ': ' + t));
  }
  check('six ducks and a late heat of five: no award or highlight credits a duck with leading the race, or a halfway place in it, when it only swam a heat of it', shows === 6 && !mixed.length, shows + '/6 shows; ' + (mixed.length ? mixed.length + ' mixed, e.g. ' + mixed[0] : 'none mixed'));
  errs += v.errors.length;
  await v.close();
  return errs;
}

async function main() {
  if (process.env.DDB_ONLY === 'review') { const e = await review(); check('no page errors in any playthrough', e === 0, e + ' errors'); const f = checks.filter(c => !c.ok).length; console.log(f ? f + ' FAILED' : 'ALL ' + checks.length + ' PASSED'); process.exitCode = f ? 1 : 0; return; }
  let errs = 0;
  // ---- 1. the whole show, as a host plays it ----
  let g = await openGame({ date: DAY });
  await setup(g.page);
  const ok0 = await toRoster(g.page);
  const picker = await g.page.evaluate(() => ({ game: S.settings.game, mode: showMode(), len: getComputedStyle(document.getElementById('tlen')).display !== 'none', salvo: getComputedStyle(document.getElementById('tsalvol')).display !== 'none' }));
  check('the roster offers the Duck race, with its length in place of the cannon\'s Salvo box', ok0 && picker.game === 'race' && picker.mode === 'derby' && picker.len && !picker.salvo, JSON.stringify(picker));
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  let st = await hostUntil(g.page, s => s.screen === 'launch' && s.phase === 'armed', 60 * 60);
  const line = await g.page.evaluate(() => ({ n: DB.fl.length, behind: DB.fl.every(f => f.x < 0), big: Big.label, mode: S.race.mode }));
  check('the ducks line up behind the start rope and the big button starts the race', st.phase === 'armed' && line.n === NAMES.length && line.behind && line.big === 'START THE RACE' && line.mode === 'derby', st.screen + '/' + st.phase + ' ' + JSON.stringify(line));
  st = await hostUntil(g.page, s => s.phase === 'run' && s.T > 5, 60 * 30);
  const mid = await g.page.evaluate(() => ({ moving: DB.fl.filter(f => f.x > 50).length, lead: !!DB.lead, order: DB.order.map(f => f.x).every((x, i, a) => !i || a[i - 1] >= x), board: DB.fl.length }));
  check('they race: every duck is under way, somebody leads, and the board follows the river', st.phase === 'run' && mid.moving === NAMES.length && mid.lead && mid.order, JSON.stringify(mid));
  st = await hostUntil(g.page, s => s.screen === 'results', 60 * 120);
  check('host reaches the results', st.screen === 'results');
  const calm = await times(g.page);
  const fin = await g.page.evaluate(() => { const s = standings(); return { n: s.length, sorted: s.every((e, i) => !i || s[i - 1].r.time < e.r.time), shown: s.map((e, i) => fmtDist(s, i)), uniq: new Set(s.map((e, i) => fmtDist(s, i))).size, win: s[0].pl.name, text: resultsText(S.race), aw: RS.aw.map(a => a.id), hl: RS.hl }; });
  const tv = Object.values(calm);
  check('every duck has a time, the fastest one wins, and no two look tied on the board', fin.n === NAMES.length && fin.sorted && fin.uniq === fin.n && fin.shown.every(x => /^\d+\.\d{2,4} s$/.test(x)) && tv.every(t => t > 40 && t < 85), fin.shown.slice(0, 3).join(', '));
  check('the results name the game, three awards and three stories', /Duck Race \(Classic, 3,500 ft\)/.test(fin.text) && fin.text.indexOf('🥇 ' + fin.win) > 0 && fin.aw.length === 3 && new Set(fin.aw).size === 3 && fin.hl.length === 3 && !/undefined|NaN|\{/.test(fin.text + fin.hl.join(' ')), fin.aw.join(', '));
  st = await hostUntil(g.page, s => s.crowned, 60 * 90);
  check('host reaches the crowning', st.crowned);
  await steps(g.page, 60 * 6);
  // the finish photo (the panorama) and the Waddle of Fame's river records draw
  await g.page.evaluate(() => openPanorama()); await steps(g.page, 30);
  const pano = await g.page.evaluate(() => S.screen === 'results' && RS.page === 2);
  await g.page.keyboard.press('Space'); await steps(g.page, 40);
  st = await state(g.page);
  const hist = await g.page.evaluate(() => { const r = S.history[S.history.length - 1]; const F = computeFame(S.history, S.day); return { n: S.history.length, mode: r && r.mode, len: r && r.len, timed: !!r && r.res.every(e => e.time > 0), last: !!finishedShow(), swims: (F.swims || []).length, top10: F.top10.length, story: titleStory().join(' | '), record: allTimeRecord(S.history) }; });
  check('DONE returns to the title; the show is in the history as a Duck Race, with Last results kept', pano && st.screen === 'title' && hist.n === 1 && hist.mode === 'derby' && hist.len === 'classic' && hist.timed && hist.last, st.screen + ' ' + JSON.stringify({ n: hist.n, mode: hist.mode }));
  check('a Duck Race sets river records, never a cannon distance record', hist.swims === NAMES.length && hist.top10 === 0 && hist.record === null && /River record \(Classic\)/.test(hist.story), hist.story);
  await g.page.evaluate(() => { FM.back = 'title'; go('fame'); }); await steps(g.page, 20);
  const pages = [];
  for (let i = 0; i < 3; i++) { pages.push(await g.page.evaluate(() => S.screen + FM.page)); await steps(g.page, 40); await g.page.keyboard.press('Space'); await steps(g.page, 20); }
  check('the Waddle of Fame has a page of river records', pages.join() === 'fame0,fame1,fame2' && (await state(g.page)).screen === 'title', pages.join());
  await g.page.evaluate(() => viewLastResults(finishedShow())); await steps(g.page, 30);
  check('Last results reopens the finish photo', await g.page.evaluate(() => S.screen === 'results' && RS.page === 2 && isDerby()));
  await g.page.evaluate(() => { go('title'); }); await steps(g.page, 40);

  // ---- 2. pause freezes the river ----
  await g.page.evaluate(() => { S.dbg.seed = 0x5EED1234; S.settings.practice = true; });
  await g.page.keyboard.press('Space'); await steps(g.page, 30);
  await g.page.keyboard.press('Space'); await steps(g.page, 20);   // (the roster still has the names ticked and the game picked)
  st = await hostUntil(g.page, s => s.phase === 'run' && s.T > 4, 60 * 60);
  await g.page.keyboard.press('p'); await steps(g.page, 5);
  const a = await state(g.page); await steps(g.page, 120); const b = await state(g.page);
  check('P pauses: the show clock and the race stand still', a.paused && b.paused && a.rt === b.rt && a.T === b.T && a.phase === 'run');
  await g.page.keyboard.press('p'); await steps(g.page, 30);
  const c = await state(g.page);
  check('P again and they swim on', !c.paused && c.T > b.T);
  // click a name on the board to follow that duck: the camera keeps it in the picture; click again to let go
  const rowAt = id => g.page.evaluate(id => { const bs = S.buttons.filter(b => /^dbf/.test(b.id)); const b = id ? bs.find(b => b.id === id) : bs[bs.length - 1]; return b ? { id: b.id, x: (b.x + b.w / 2) * VIEW.scale + VIEW.ox, y: (b.y + b.h / 2) * VIEW.scale + VIEW.oy } : null; }, id);
  const back = await rowAt();
  if (back) await g.page.mouse.click(back.x, back.y);
  await steps(g.page, 2);
  const fol0 = await g.page.evaluate(() => DB.follow);
  let inView = 0, outView = 0;
  for (let i = 0; i < 40; i++) {
    await steps(g.page, 30);
    const v = await g.page.evaluate(() => { const f = DB.fl.find(f => f.pl.key === DB.follow); return f && DB.phase === 'run' && !f.done && !(DB.winner && S.rt - DB.winAt < 4.5) && DB.T > 0 ? (f.sx > 0 && f.sx < 1480 ? 1 : 0) : -1; });
    if (v === 1) inView++; else if (v === 0) outView++;
  }
  const row2 = await rowAt('dbf' + fol0);
  if (row2) await g.page.mouse.click(row2.x, row2.y);
  await steps(g.page, 2);
  const fol1 = await g.page.evaluate(() => DB.follow);
  // a click on a duck on the river (whichever is on top at that spot) follows it too
  const dk = await g.page.evaluate(() => { const b = S.buttons.filter(b => /^dbd/.test(b.id)).pop(); if (!b) return null; const cx = b.x + b.w / 2, cy = b.y + b.h * 0.6, top = hitButton(cx, cy); return { x: cx * VIEW.scale + VIEW.ox, y: cy * VIEW.scale + VIEW.oy, key: top && /^dbd/.test(top.id) ? top.id.slice(3) : null }; });
  if (dk) await g.page.mouse.click(dk.x, dk.y);
  await steps(g.page, 2);
  const fol2 = await g.page.evaluate(() => DB.follow);
  if (row2) await g.page.mouse.click(row2.x, row2.y);   // (and follow it again through the skip and the replay)
  await steps(g.page, 2);
  check('a click on a name on the board follows that duck: it stays in the picture; a second click lets go; a click on a duck on the river follows it', back && fol0 && 'dbf' + fol0 === back.id && inView > 10 && outView === 0 && fol1 === null && dk && dk.key && fol2 === dk.key, JSON.stringify({ fol0, inView, outView, fol1, fol2 }));
  // skip, then the replay: the same race again, nothing recorded twice
  await g.page.keyboard.press('s'); await steps(g.page, 10);
  const sk = await state(g.page), skT = await times(g.page);
  await steps(g.page, 60 * 5);
  await g.page.keyboard.press('r'); await steps(g.page, 60);
  const rp = await state(g.page);
  await g.page.keyboard.press('s'); await steps(g.page, 30);
  check('S skips to the result with the same times; R replays the race and changes nothing', ['result', 'idle'].includes(sk.phase) && same(skT, calm) && rp.phase === 'run' && rp.replay && same(await times(g.page), calm) && await g.page.evaluate(() => S.race.idx === S.race.queue.length), sk.phase + ' / ' + rp.phase);
  errs += g.errors.length;
  await g.close();

  // ---- 3. reload mid-race resumes the same race ----
  g = await openGame({ date: DAY });
  await setup(g.page);
  await toRoster(g.page);
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  st = await hostUntil(g.page, s => s.phase === 'run' && s.T > 6, 60 * 60);
  const raceId = await g.page.evaluate(() => S.race.id);
  await g.page.reload(); await g.page.waitForFunction(() => typeof S !== 'undefined');
  await setup(g.page);
  st = await state(g.page);
  check('after a reload the title offers RESUME SHOW', st.big === 'RESUME SHOW', st.big);
  const tb = await steps(g.page, 6).then(() => g.page.evaluate(() => S.buttons.map(b => b.id))).catch(e => ['(error: ' + String(e.message).split('\n')[0] + ')']);
  check('the title draws all its buttons while a show is in progress (resume, start a new show, fame, settings)', ['big', 'newshow', 'fame', 'settings'].every(id => tb.includes(id)) && !g.errors.length, tb.join(',') + (g.errors.length ? ' / ' + g.errors[0].slice(0, 80) : ''));
  await g.page.keyboard.press('Space'); await steps(g.page, 30);
  st = await state(g.page);
  check('RESUME SHOW goes straight back to the start line with the same race', st.screen === 'launch' && st.mode === 'derby' && await g.page.evaluate(id => S.race && S.race.id === id, raceId), st.screen + '/' + st.phase);
  st = await hostUntil(g.page, s => s.screen === 'results', 60 * 120);
  check('the resumed race gives every duck exactly the time the uninterrupted one did', same(await times(g.page), calm));
  errs += g.errors.length;
  await g.close();

  // ---- 3b. a race resumed once everybody is home; Settings closed with Escape ----
  g = await openGame({ date: DAY });
  await setup(g.page);
  await toRoster(g.page);
  await g.page.click('#rset'); await steps(g.page, 5);
  const esc = { open: await g.page.evaluate(() => Modal.isOpen) };
  await g.page.keyboard.press('Escape'); await steps(g.page, 5);
  esc.closed = !(await g.page.evaluate(() => Modal.isOpen));
  await g.page.keyboard.press('Space'); await steps(g.page, 20);
  esc.after = await g.page.evaluate(() => ({ screen: S.screen, open: Modal.isOpen }));
  check('Settings closed with Escape gives Space back to the big red button (it does not open Settings again)', esc.open && esc.closed && esc.after.screen === 'reveal' && !esc.after.open, JSON.stringify(esc));
  st = await hostUntil(g.page, s => s.phase === 'run', 60 * 60);
  await g.page.keyboard.press('s'); await steps(g.page, 30);
  const doneT = await times(g.page);
  await g.page.reload(); await g.page.waitForFunction(() => typeof S !== 'undefined');
  await setup(g.page); await steps(g.page, 6);
  await g.page.keyboard.press('Space'); await steps(g.page, 40);
  const park = await g.page.evaluate(() => ({ screen: S.screen, phase: DB.phase, n: DB.fl.length, home: DB.fl.filter(f => f.done).length, big: Big.label }));
  await g.page.keyboard.press('r'); await steps(g.page, 90);
  const rp2 = await g.page.evaluate(() => ({ phase: DB.phase, replay: DB.replay, T: DB.T }));
  check('a race resumed after everybody is home shows the whole field at the finish, and R replays it', park.screen === 'launch' && park.phase === 'idle' && park.n === NAMES.length && park.home === NAMES.length && park.big === 'SEE RESULTS' && rp2.phase === 'run' && rp2.replay && rp2.T > 0.5 && same(await times(g.page), doneT), JSON.stringify(park));
  errs += g.errors.length;
  await g.close();

  // ---- 4. a host mashing keys and resizing ----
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
  check('mashing (skips, replays, turbo) never changes a time', same(await times(g.page), calm));
  check('and the show is saved once', await g.page.evaluate(() => S.history.length === 1 && S.history[0].res.length === 12));
  errs += g.errors.length;
  await g.close();

  // ---- 5 & 6. fairness and the whole matrix (headless show runner, drawing on for a share of them) ----
  g = await openGame({ date: DAY });
  const run = o => g.page.evaluate(o => EVAL.runRace(o), Object.assign({ day: DAY, seed: SEED }, o));
  const base = await run({ names: NAMES, draw: true });
  check('the show runner plays the same race the host did', same(base.times, calm) && base.heats === 1 && !base.bad.length, base.bad.join(' | '));
  const few = await run({ names: NAMES.slice(0, 4) });
  check('a smaller field: the same ducks swim the same times', Object.keys(few.times).length === 4 && Object.entries(few.times).every(([k, t]) => base.times[k] === t));
  const late = await run({ names: NAMES, late: ['Zed', 'Yara'], toResults: true, draw: 3 });
  check('late arrivals swim a heat of their own and join the board; nobody else\'s time moves', late.heats === 2 && late.n === 14 && Object.entries(base.times).every(([k, t]) => late.times[k] === t) && late.order.every((k, i) => !i || late.times[late.order[i - 1]] < late.times[k]) && !late.bad.length, 'heats ' + late.heats + ', n ' + late.n + ' ' + late.bad.join(' | '));
  // a duck taken out before the gun: the rest line up again and race; put back, it swims the time it always had
  const rm = await g.page.evaluate(({ names, day, seed }) => {
    S.history = []; S.settings.game = 'race'; S.settings.raceLen = 'classic'; S.settings.practice = true; S.settings.autoAdvance = false; S.dbg.day = day; S.dbg.seed = seed; S.dbg.ov = {};
    S.roster = names.map((name, i) => ({ name, team: i % 3, checked: true, day })); S.race = null; Caps.reset(); go('roster'); Roster.hide(); createRace(); go('reveal');
    const till = f => { let n = 0; while (n++ < 60 * 200 && !f()) { EVAL.step(false); if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4 && S.screen !== 'launch' && S.screen !== 'results') primary(); } };   // (on the river every press is made below, on purpose)
    till(() => S.screen === 'launch' && DB.phase === 'armed');
    const out = { n0: DB.fl.length };
    out.removed = removePlayer(3); till(() => DB.phase === 'armed'); out.n1 = DB.fl.length;
    primary(); till(() => DB.phase === 'run' && DB.T > 3);
    out.midRun = canRemoveNow(0);   // (not while its heat is in the water)
    addLatePlayer(S.race.players[3].name, 0);
    till(() => DB.phase === 'idle'); out.next = Big.label;
    primary(); till(() => DB.phase === 'armed'); out.heat = DB.fl.length + (DB.late ? ' late' : '');
    primary(); till(() => DB.phase === 'idle' && S.race.idx >= S.race.queue.length);
    out.times = Object.fromEntries(Object.entries(S.race.results).map(([k, r]) => [k, r.time])); out.n2 = standings().length;
    return out;
  }, { names: NAMES, day: DAY, seed: SEED });
  check('a duck removed before the gun leaves the line; put back, it swims a late heat in the time it always had', rm.n0 === 12 && rm.removed && rm.n1 === 11 && !rm.midRun && rm.next === 'NEXT HEAT' && rm.heat === '1 late' && rm.n2 === 12 && same(rm.times, base.times), JSON.stringify({ n0: rm.n0, n1: rm.n1, midRun: rm.midRun, next: rm.next, heat: rm.heat, n2: rm.n2 }));
  const auto = await run({ names: NAMES, auto: true, turbo: true, toResults: true }), autoLaunch = await g.page.evaluate(() => S.settings.autoAdvance);
  check('auto-advance and turbo: the show runs itself to the podium, same times', auto.screen === 'results' && auto.heats === 1 && auto.showT < base.showT + 20 && same(auto.times, base.times), auto.screen + ', ' + auto.presses + ' presses, ' + (auto.showT || 0).toFixed(0) + ' s');
  const prac = await run({ names: NAMES, toResults: true }), real = await run({ names: NAMES, toResults: true, practice: false });
  check('a practice race is not saved; a real one is', !prac.saved && real.saved && same(real.times, base.times));
  // the last race's winner is the defending champion: tagged on the start line, named by Bill, and the outcome called
  const champOf = name => ({ day: DAY, seed: SEED, names: NAMES, practice: false, toResults: true, history: [{ id: 'h0', date: '2026-06-15', mode: 'derby', n: 4, res: [{ p: 'Zed', dist: 9000 }, { p: name, dist: 8000 }] }, { id: 'h1', date: '2026-06-16', mode: 'derby', n: 4, res: [{ p: name, dist: 9000 }, { p: 'Zed', dist: 8000 }] }] });
  const winName = NAMES.find(nm => nm.toLowerCase() === base.order[0]), loseName = NAMES.find(nm => nm !== winName);
  const chW = await g.page.evaluate(o => EVAL.runRace(o), champOf(winName));
  const chL = await g.page.evaluate(o => EVAL.runRace(o), champOf(loseName));
  // (the outcome is told by a line from its own pool, whatever its words: round 10 found a word list that missed
  // "The champ has been caught!")
  const said = (r, pool) => r.bill.some(l => l.pool === 'b:' + pool);
  check('the last race\'s winner defends the title: tagged at the start line, named by Bill, and the outcome called either way', !chW.error && !chL.error && chW.tags.some(t => t.text === 'DEFENDING CHAMP') && chW.bill.some(l => ['lineup', 'armed', 'countdown'].includes(l.ph) && l.text.includes(winName)) && said(chW, 'drChampAgain') && said(chL, 'drDethroned') && same(chW.times, base.times), winName + ' / ' + loseName);
  // the story Bill tells is the race that was run
  const nameOf = new Map(base.people.map(p => [p.key, p]));
  const winLines = base.bill.filter(l => /crosses first|takes the Golden Loaf|wins|WINS|first to the loaf|photo/i.test(l.text));
  const winner = nameOf.get(base.order[0]);
  const leadsOk = base.leads.length >= 1 && base.leads[base.leads.length - 1][1] === base.order[0];
  check('Bill calls the race: the gun, the set pieces, the finish and the winner by name', base.bill.some(l => l.ph === 'run') && base.bigs.some(b => /OFF!/.test(b)) && base.bigs.some(b => /WINS!|PHOTO FINISH/.test(b)) && base.bill.some(l => l.text.includes(winner.duck)) && leadsOk && base.bill.length >= 12, base.bill.length + ' lines, ' + winLines.length + ' about the win');
  check('a Classic race lasts about a minute: start line to results in 65 to 100 seconds for 12 ducks', base.showT > 65 && base.showT < 100 && base.at.run - base.at.lineup < 25, 'show ' + base.showT.toFixed(0) + ' s');
  // (mean, not percentiles, as in eval/run.js: headless Chromium batches canvas work and flushes it every few frames,
  // so single frames read as 3 ms or 240 ms; the mean per frame is what the drawing really costs)
  const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), m12 = mean(base.frameMs);
  // every length under every rule, one duck to forty
  const mods = ['standard', 'lowgrav', 'bouncy', 'geese', 'trampark', 'ice', 'bighead', 'throwback', 'turbocannon'];
  const lens = ['sprint', 'classic', 'marathon'], sizes = [1, 2, 3, 5, 8, 12, 20, 30, 40];
  let runs = 0, broken = [], slow = 0;
  for (let i = 0; i < mods.length * 3; i++) {
    const o = { day: '2026-' + String(1 + i % 12).padStart(2, '0') + '-' + String(3 + i).padStart(2, '0'), seed: 7000 + i, n: sizes[(i * 4) % sizes.length], len: lens[i % 3], ov: { mod: mods[Math.floor(i / 3)] }, draw: 5, toResults: true };
    const r = await run(o);
    runs++;
    const ts = Object.values(r.times || {});
    if (r.error || r.screen !== 'results' || ts.length !== o.n || r.bad.length || ts.some(t => !(t > 25 && t < 140)) || new Set(r.shown).size !== r.shown.length || r.cond.mod !== o.ov.mod || /undefined|NaN|\{\w+\}/.test(r.text + r.hl.join(' ')))
      broken.push(o.n + ' ' + o.len + ' ' + o.ov.mod + ': ' + (r.error || r.screen + ' ' + ts.length + ' ' + r.bad.slice(0, 2).join(' / ')));
    if (r.showT > (o.len === 'marathon' ? 170 : o.len === 'classic' ? 125 : 95)) slow++;
  }
  check('every river under every rule of the day, one duck to forty: all get home, nothing broken on screen', runs === 27 && !broken.length && !slow, broken.slice(0, 3).join(' | ') || runs + ' shows');
  const big = await run({ n: 40, len: 'classic', draw: true, seed: 99 });
  const m40 = mean(big.frameMs);
  // (measured: the river costs about 12 ms a frame here and each duck about 0.35 ms, so forty ducks read 1.3 to 1.8
  // times twelve; a draw cost that grew faster than the field would read 3 times and up)
  check('the draw cost grows no faster than the field: forty ducks under 2.5 times twelve (mean draw per frame)', big.n === 40 && big.frameMs.length > 600 && m12 > 0 && m40 < m12 * 2.5, '12 ducks ' + m12.toFixed(1) + ' ms, 40 ducks ' + m40.toFixed(1) + ' ms, headless software rendering');
  // name tags on the river, read from what was drawn (EVAL.runRace's labels). Up to ten ducks all wear one; above
  // that the leaders and the news come first, and the rest take turns. Measured when the turns were added (main before
  // -> after, on this file's two races): twelve ducks, the typical duck labelled 0.28 -> 0.76 of its time in the picture,
  // the longest stretch without a label 62 -> 5 s, tags gone in under a second 14 -> 0; forty ducks, never labelled
  // 2 -> 0, longest 61 -> 14 s. A tag counts only if its text was drawn where the game says it put it, so a tag that
  // is placed and never painted reads as no tag. The price is 'under': the share of a duck's time its middle sits
  // under somebody else's tag (0.06 at twelve, 0.15 at forty; ten ducks, all tagged as they always were: 0.12 to 0.17).
  // (since round 21 a tag that changes places glides there instead of jumping, so two that swap cross for a moment:
  // 'overlaps' counts tags that stay over another, longer than a glide takes, and 'cross' how much crossing there is)
  const lb12 = await run({ names: NAMES, draw: 3, labels: true }), l12 = labelStats(lb12);
  check('twelve ducks: every duck can be found on the river (the typical duck wears its name over half the time, none goes 20 seconds without it), and the tags change nobody\'s time', l12.ducks === 12 && l12.medianShare >= 0.5 && l12.gapMax <= 20 && l12.never === 0 && same(lb12.times, base.times), 'typical duck ' + l12.medianShare + ', least ' + l12.minShare + ', longest without ' + l12.gapMax + ' s, ' + l12.tagMean + ' tags up on average');
  check('twelve ducks: a name tag stays up long enough to read (at most 3 gone in under a second), none stays over another (crossing: at most 4% of the time), and a duck is under somebody else\'s tag no more than it is with ten ducks all tagged', l12.flick <= 3 && l12.overlaps === 0 && l12.cross <= 0.04 && l12.undrawn === 0 && l12.under <= 0.12, l12.flick + ' gone in under a second, ' + l12.overlaps + ' overlaps, crossing ' + l12.cross + ', under another\'s tag ' + l12.under + ' of the time');
  // (this race is the second with more than three ducks in this page: the follow tip has been shown, which is when
  // the lone-duck line used to be spoken to a full field)
  const soloLine = /Just a duck, a river and a dream|is away! The clock is running/;
  const lone = await run({ n: 1, len: 'sprint', draw: 5, seed: 5 });
  check('Bill sends a field off as a field in every race of a session, and a lone duck off by name', !lb12.bill.some(l => soloLine.test(l.text)) && lb12.bill.some(l => l.ph === 'run') && lone.bill.some(l => soloLine.test(l.text)), (lb12.bill.find(l => soloLine.test(l.text)) || lb12.bill.find(l => l.ph === 'run') || { text: 'no line' }).text);
  const lb40 = await run({ n: 40, len: 'classic', draw: 3, labels: true, seed: 99 }), l40 = labelStats(lb40);
  // (a whole bunch hitting one set piece used to put a name on every duck for its call-out: 15 tags gone in under
  // a second on this race; the first three ducks of each call-out wear their names now: 3)
  check('forty ducks: every duck gets its name up, none goes 30 seconds without it, at most 6 tags blink away in under a second, no tag stays over another (crossing: at most 4% of the time), same times', l40.ducks === 40 && l40.never === 0 && l40.gapMax <= 30 && l40.flick <= 6 && l40.overlaps === 0 && l40.cross <= 0.04 && l40.undrawn === 0 && same(lb40.times, big.times), 'typical duck ' + l40.medianShare + ', longest without ' + l40.gapMax + ' s, at most ' + l40.tagMax + ' tags up, ' + l40.flick + ' gone in under a second, ' + l40.overlaps + ' overlaps, crossing ' + l40.cross + ', under another\'s tag ' + l40.under + ', call-out time over an unnamed duck ' + l40.anon);
  // ten ducks and fewer are drawn as they always were: everyone tagged all race long, and the turn-taking's
  // bookkeeping (the "N more" chip it steers round) moves nobody's tag
  const lb10 = await run({ day: DAY, seed: 77, n: 10, draw: 1, labels: true }), l10 = labelStats(lb10);
  check('ten ducks: everyone wears a name all race long, stacked no higher than before the turn-taking (mean steps up 1.32 on this race)', l10.ducks === 10 && l10.medianShare >= 0.95 && l10.minShare >= 0.85 && l10.overlaps === 0 && l10.cross <= 0.04 && l10.stackMean <= 1.4, 'typical duck ' + l10.medianShare + ', least ' + l10.minShare + ', mean steps up ' + l10.stackMean + ', ' + l10.overlaps + ' overlaps, crossing ' + l10.cross);
  // the river map's header: a long name in front stays clear of the distance to go and the clock (it used to be drawn
  // over "ft TO GO"), measured from the text as drawn on every frame of a race where every name is long
  const LONG = ['Maximilian Featherstonehaugh-Cholmondeley III', 'Wolfeschlegelsteinhausenbergerdorff', 'Bartholomew Montgomery-Fitzgerald', 'Christopher Alexander Worthington', 'A very long name with many many words in it', 'Alexandria Konstantinopoulos-Vanderbilt'];
  const lg = await run({ names: LONG, len: 'sprint', draw: 3 });
  check('the river map: whoever is in front, however long the name, is written clear of the distance to go and the clock', !lg.error && lg.hud.n > 100 && lg.hud.gap >= 8 && base.hud.n > 100 && base.hud.gap >= 8 && !lg.bad.length, 'least room: long names ' + lg.hud.gap + ' px, short names ' + base.hud.gap + ' px');
  // a hint toast sits under the row of badges while the ducks line up and race (the "click a duck to follow it" hint
  // used to touch the PRACTICE badge), and back where it always was once the result card is up (lower, it sat on the card)
  const toastAt = await g.page.evaluate(() => { const was = DB.phase, top = ph => { DB.phase = ph; Toast.show('x', 1); return parseFloat(Toast.el.style.top); }; const r = { was, run: top('run'), idle: top(was) }; DB.phase = was; return r; });
  check('a hint toast clears the row of badges during a race and the result card after it', toastAt.was === 'idle' && toastAt.run >= 190 && toastAt.idle <= 150, JSON.stringify(toastAt));
  // every event on purpose, on screen
  const evs = await g.page.evaluate(() => Object.keys(C.DERBY_EVENTS));
  const unseen = [];
  for (const id of evs) { const r = await run({ n: 3, len: 'marathon', force: id, ov: { mod: id === 'wipeout' ? 'ice' : 'standard' }, draw: 4, seed: 31 }); if (r.bad.length || !Object.values(r.ev).some(l => l.includes(id))) unseen.push(id + (r.bad.length ? ': ' + r.bad[0] : '')); }
  check('every river event plays on screen when asked for (' + evs.length + ' of them)', !unseen.length, unseen.join(', '));
  const st0 = await g.page.evaluate(() => { const r = runSelfTest(); return { ok: r.ok, n: r.checks.length, fails: r.checks.filter(c => /^FAIL/.test(c)) }; });
  check('the built-in self test still passes after all of that', st0.ok, st0.n + ' checks ' + st0.fails.join(' | '));

  // ---- 8. the cannon after a Duck Race ----
  const cannon = await g.page.evaluate(o => EVAL.runShow(o), { day: DAY, seed: SEED, n: 12, toResults: true, mode: 'salvo' });
  const mix = await g.page.evaluate(() => ({ mode: S.race && S.race.mode, game: S.settings.game, dists: Object.values(S.race.results).every(r => r.time == null && isFinite(r.dist)), fmt: fmtDist(standings(), 0) }));
  check('the cannon show runs as before after a Duck Race', !cannon.error && mix.mode === 'salvo' && mix.dists && / ft$/.test(mix.fmt) && cannon.res.length === 12, mix.mode + ' ' + mix.fmt);
  errs += g.errors.length;
  if (g.errors.length) console.log(g.errors.slice(0, 5).join('\n'));
  await g.close();

  // ---- 7. a phone host: touch only ----
  {
    const { devices } = require('playwright');
    const v = await openGame({ date: DAY, device: devices['iPhone 13 landscape'], query: '?race' });
    await v.page.evaluate(s => { S.dbg.seed = s; }, SEED);
    const tap = async (x, y) => { const p = await v.page.evaluate(([x, y]) => { const s = VIEW.scale; return VIEW.rot ? { x: VIEW.ox + 1080 * s - y * s, y: VIEW.oy + x * s } : { x: VIEW.ox + x * s, y: VIEW.oy + y * s }; }, [x, y]); await v.page.touchscreen.tap(p.x, p.y); };
    const tapId = async id => { const b = await v.page.evaluate(id => S.buttons.find(b => b.id === id), id); if (!b) return false; await tap(b.x + b.w / 2, b.y + b.h / 2); return true; };
    const tapBig = async () => { await tap(await v.page.evaluate(() => Big.x), await v.page.evaluate(() => Big.y)); };
    const host = async (until, max) => { for (let f = 0; f < max; f += 10) { const s = await state(v.page); if (until(s)) return s; if (s.enabled && s.iris < 0 && !(s.screen === 'results' && s.big === 'DONE')) await tapBig(); await steps(v.page, 10); } return state(v.page); };
    await steps(v.page, 30); await tapBig(); await steps(v.page, 30);
    const smp = await v.page.$('#rsample'); if (smp) await smp.tap();
    await steps(v.page, 20);
    let s5 = await host(s => s.phase === 'run' && s.T > 3, 60 * 60);
    const reach = new Set();
    if (await tapId('tkpause')) { await steps(v.page, 5); if ((await state(v.page)).paused) reach.add('pause'); }
    const sc = await v.page.$('#sclose'); if (sc) await sc.tap(); await steps(v.page, 10);
    const m0 = await v.page.evaluate(() => S.settings.muted);
    if (await tapId('tkmute')) { await steps(v.page, 5); if (await v.page.evaluate(m0 => S.settings.muted !== m0, m0)) reach.add('mute'); await steps(v.page, 30); await tapId('tkmute'); }
    await steps(v.page, 30);
    const skb = await v.page.evaluate(() => S.buttons.find(b => b.id === 'tkskip'));
    if (skb) { await tap(skb.x + skb.w / 2, skb.y + skb.h / 2); await steps(v.page, 8); await tap(skb.x + skb.w / 2, skb.y + skb.h / 2); await steps(v.page, 10); const s = await state(v.page); if (['result', 'idle'].includes(s.phase) && !s.replay) reach.add('skip'); }
    await steps(v.page, 60);
    if (await tapId('tkreplay')) { await steps(v.page, 10); const s = await state(v.page); if (s.replay && s.phase === 'run') reach.add('replay'); }
    check('a phone host (touch only) can pause, mute, skip (a double tap too) and replay the race', s5.phase === 'run' && reach.size === 4, [...reach].join(', ') + ' (' + reach.size + '/4)');
    s5 = await host(s => s.crowned, 60 * 150);
    check('a phone host (touch only) reaches the crowning of a sample Duck Race', s5.crowned && s5.mode === 'derby', s5.screen + '/' + s5.phase);
    errs += v.errors.length;
    await v.close();
  }
  errs += await review();
  check('no page errors in any playthrough', errs === 0, errs + ' errors');
  const fails = checks.filter(c => !c.ok).length;
  console.log(fails ? fails + ' FAILED' : 'ALL ' + checks.length + ' PASSED');
  process.exitCode = fails ? 1 : 0;
}
main().catch(e => { console.error(e); process.exit(1); });
