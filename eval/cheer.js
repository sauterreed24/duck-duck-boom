#!/usr/bin/env node
// Check 26 (round 20): the big button cheers while the ducks are out there, and a click follows one of them.
// a) A cheer is only noise: in all three modes a host who cheers through every flight gets the very same distances and
//    times as one who never touches the button.
// b) Cheers reach the screen (the "GO, SAM!" is really drawn), go round the flock when nobody is followed, and all go
//    to the followed duck when somebody is.
// c) A host still hammering Space as the last duck comes home does not send the winner's card away, and is not stuck
//    on it either; a host who stopped cheering needs one press, as ever.
// d) In the cannon game a real mouse click on a row of the board, or on a duck that flies on between the press and the
//    release, follows that duck; a second click lets go. A replay takes no cheers.
//    node eval/cheer.js   (DDB_GAME picks a copy; about half a minute)
const { openGame } = require('./harness');
const DAY = '2026-06-17';
const PEOPLE = ['Alan Turing', 'Priya Raghunathan', 'Sam Lee', 'Kathryn Johnson', 'Marcus Aurelio', 'Jo Fox', 'Beatriz Santos', 'Christopher Wu', 'Ana Lopez', 'Dmitri Volkov', 'Sam Hopper', 'Dr. Omar Haddad'];

// (runs in the page) one show from the reveal to its results. o.every: frames between presses in flight (0 = none);
// o.draw: draw every other frame and count the cheers drawn; o.follow: follow this player's duck from the start
const inPage = () => {
  window.CH = {
    out: () => S.screen === 'launch' && (L.phase === 'salvo' ? SV.phase === 'flight' : L.phase === 'derby' ? DB.phase === 'run' : L.phase === 'flight'),
    start(o) {
      S.settings.practice = true; S.settings.autoAdvance = false; S.settings.bonusAmmo = false; S.settings.salvo = o.mode !== 'classic'; S.settings.game = o.mode === 'race' ? 'race' : 'cannon'; S.settings.raceLen = 'sprint';
      S.dbg.day = o.day; S.dbg.seed = o.seed; S.roster = o.people.map((name, i) => ({ name, team: i % 3, checked: true, day: o.day }));
      S.race = null; Caps.reset(); Particles.clear(); createRace(); go('reveal');
    },
    host() { if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.5 && !CH.out()) primary(); },
    toFlight() { for (let i = 0; i < 20000 && !CH.out(); i++) { EVAL.step(false); CH.host(); } EVAL.step(true); },
    show(o) {
      CH.start(o); const r = { cheers: 0, drawn: 0, who: {} };
      for (let i = 0; i < 40000 && S.screen !== 'results'; i++) {
        if (CH.out() && o.every && i % o.every === 0) { const n = Big.cheers || 0; primary(); if (Big.cheers > n) r.cheers++; }
        EVAL.step(false); CH.host();
      }
      r.res = JSON.stringify(Object.entries(S.race.results).map(([k, v]) => [k, v.dist, v.time || 0]).sort());
      return r;
    },
  };
};

async function cheerChecks(check) {
  const g = await openGame({ date: DAY }); await g.page.evaluate(inPage);
  const same = [];
  for (const mode of ['salvo', 'race', 'classic']) for (const seed of [11, 12]) {
    const o = { mode, seed, day: '2026-06-10', people: mode === 'classic' ? PEOPLE.slice(0, 3) : PEOPLE };
    const quiet = await g.page.evaluate(o => CH.show(o), o), loud = await g.page.evaluate(o => CH.show(o), Object.assign({ every: 23 }, o));
    same.push({ mode, cheers: loud.cheers, same: quiet.res === loud.res && quiet.res.length > 20, none: quiet.cheers === 0 });
  }
  check('cheering through every flight changes no distance and no time, in all three modes', same.every(x => x.same && x.none && x.cheers > 20), same.map(x => x.mode + ' ' + x.cheers + ' cheers' + (x.same ? '' : ' DIFFERENT')).join(', '));

  const seen = await g.page.evaluate(({ people, day }) => {
    // every "GO, ..." drawn this frame, and how high over (or under) its duck
    let now = {}, G = null; const t = window.txt;
    window.txt = function (c, s) { if (/^GO, /.test(String(s))) { const g = G.tags.find(g => g.cheer && g.text === s); if (g) now[s] = c.getTransform().f / VIEW.k - Math.max(60, Math.min(840, g.f.sy)); } return t.apply(this, arguments); };
    const run = (mode, follow) => {
      CH.start({ mode, seed: 21, day, people }); CH.toFlight();
      G = mode === 'race' ? DB : SV; const r = { pressed: 0, drawn: 0, jumps: 0, far: 0 }; let last = {};
      if (follow) toggleFollow(G, G.fl[3]);
      // (a press every 0.4 s, every frame drawn; it counts as seen when that very cheer is drawn for a third of a second)
      for (let i = 0; i < 40; i++) EVAL.step(true);
      for (let k = 0; k < 28 && CH.out(); k++) {
        primary(); r.pressed++; const mine = G.tags[0].text; let up = 0;
        for (let i = 0; i < 24; i++) {
          now = {}; EVAL.step(true); if (now[mine] != null) up++;
          for (const s in now) { if (last[s] != null && Math.abs(now[s] - last[s]) > 45) r.jumps++; r.far = Math.max(r.far, Math.abs(Math.round(now[s]))); }
          last = now;
        }
        if (up >= 20) r.drawn++;
      }
      r.ducks = G.fl.filter(f => f.cheers).length; r.fol = G.fl[3].cheers || 0; r.most = Math.max(...G.fl.map(f => f.cheers || 0)); return r;
    };
    const out = { salvo: run('salvo'), race: run('race'), fSalvo: run('salvo', true), fRace: run('race', true) };
    window.txt = t; const nm = n => cheerName(S.race.players.find(p => p.name === n));
    out.names = [nm('Alan Turing'), nm('Sam Lee'), nm('Dr. Omar Haddad')].join(' / ');
    return out;
  }, { people: PEOPLE, day: DAY });
  const all = [seen.salvo, seen.race, seen.fSalvo, seen.fRace], pressed = all.reduce((a, r) => a + r.pressed, 0), drawn = all.reduce((a, r) => a + r.drawn, 0);
  check('a cheer is seen: at least nine in ten are called out on the screen', pressed >= 100 && drawn / pressed >= 0.9, drawn + ' of ' + pressed);
  check('a cheer stays put beside its duck: no jumping about, never far off', all.every(r => r.jumps === 0 && r.far <= 400), all.map(r => r.jumps + ' jumps, ' + r.far + ' px').join('; '));
  check('cheers go round the flock, or all to the duck somebody follows', [seen.salvo, seen.race].every(r => r.ducks >= 10 && r.most <= 4) && [seen.fSalvo, seen.fRace].every(r => r.fol === r.pressed), JSON.stringify(seen));
  check('a cheer uses the first name, unless two share it or it is only a title', seen.names === 'ALAN / SAM LEE / DR. OMAR HADDAD', seen.names);

  // the end of a flight, by a host who hammers Space ten times a second, and by one who stopped
  const end = [];
  for (const mode of ['salvo', 'race', 'classic']) end.push(await g.page.evaluate(({ people, day, mode }) => {
    const go1 = mash => {
      CH.start({ mode, seed: 31, day, people: people.slice(0, mode === 'classic' ? 2 : 6) }); CH.toFlight();
      for (let i = 0; i < 20000 && CH.out(); i++) { if (i % (mash ? 6 : 60) === 0) primary(); EVAL.step(false); }
      let ready = null, press = 0;
      const still = () => S.screen === 'launch' && Iris.t < 0 && L.phase !== 'toresults' && (mode === 'classic' ? L.phase === 'result' || L.phase === 'idle' : mode === 'race' ? DB.phase === 'result' || DB.phase === 'idle' : SV.phase === 'result' || SV.phase === 'idle');
      for (let i = 0; i < 60 * 20 && still(); i++) {
        if (Big.enabled && ready == null) ready = S.rt;
        if (mash ? i % 6 === 0 : ready != null && S.rt - ready > 0.2 && !press) { primary(); press++; }
        EVAL.step(false);
      }
      return ready == null ? null : +(S.rt - ready).toFixed(2);
    };
    return { mode, mash: go1(true), calm: go1(false) };
  }, { people: PEOPLE, day: DAY, mode }));
  check('still hammering Space as the last duck comes home does not send the winner\'s card away at once, nor get stuck on it; a host who stopped needs one press', end.every(e => e.mash >= 1.4 && e.mash <= 2.5 && e.calm > 0 && e.calm < 0.5), end.map(e => e.mode + ' ' + e.mash + ' s / ' + e.calm + ' s').join(', '));

  // a real mouse in the cannon game
  await g.page.evaluate(({ people, day }) => { CH.start({ mode: 'salvo', seed: 11, day, people }); CH.toFlight(); for (let i = 0; i < 90; i++) EVAL.step(true); }, { people: PEOPLE, day: '2026-06-10' });
  const find = rx => g.page.evaluate(rx => { const b = S.buttons.filter(b => new RegExp(rx).test(b.id)).pop(); return b && { id: b.id, x: (b.x + b.w / 2) * VIEW.scale + VIEW.ox, y: (b.y + b.h / 2) * VIEW.scale + VIEW.oy }; }, rx);
  const fol = () => g.page.evaluate(() => SV.follow), step = n => g.page.evaluate(n => { for (let i = 0; i < n; i++) EVAL.step(true); }, n);
  const row = await find('^svf'); await g.page.mouse.click(row.x, row.y); await step(2); const f1 = await fol();
  const again = await find('^' + row.id + '$'); await g.page.mouse.click(again.x, again.y); await step(2); const f2 = await fol();
  // a duck in the open (nothing on top of it), in either game: the press lands on it, the release does not any more
  const slow = async G => {
    // (the one that crosses the picture fastest: most ducks move with the camera and hardly at all under the pointer)
    const duck = await g.page.evaluate(() => {
      const open = b => hitButton(b.x + b.w / 2, b.y + b.h / 2) === b;
      for (let k = 0; k < 200; k++) {
        const was = {}; for (const b of S.buttons) if (/^(sv|db)d/.test(b.id)) was[b.id] = b;
        for (let i = 0; i < 4; i++) EVAL.step(true);
        const b = S.buttons.filter(b => was[b.id] && open(b) && Math.hypot(b.x - was[b.id].x, b.y - was[b.id].y) > 9)[0];
        if (b) { const lx = b.x + b.w / 2, ly = b.y + b.h / 2; return { id: b.id, x: lx * VIEW.scale + VIEW.ox, y: ly * VIEW.scale + VIEW.oy, lx, ly }; }
      }
      return null;
    });
    if (!duck) return null;
    await g.page.mouse.move(duck.x, duck.y); await g.page.mouse.down();
    const gone = await g.page.evaluate(d => { for (let k = 0; k < 60; k++) { EVAL.step(true); const b = hitButton(d.lx, d.ly); if (!b || b.id !== d.id) return true; } return false; }, duck);
    await g.page.mouse.up(); await step(2);
    return { duck: duck.id.slice(3), gone, follows: await g.page.evaluate(G => (G === 'DB' ? DB : SV).follow, G) };
  };
  const s1 = await slow('SV');
  check('the cannon: a click on a board row follows that duck, a second click lets go', f1 && 'svf' + f1 === row.id && f2 === null, JSON.stringify({ f1, f2 }));
  const rep = await g.page.evaluate(() => { salvoSkip(); for (let i = 0; i < 400; i++) EVAL.step(false); salvoReplay(); for (let i = 0; i < 60; i++) EVAL.step(false); const on = SV.replay; for (let i = 0; i < 5; i++) { primary(); for (let j = 0; j < 30; j++) EVAL.step(false); } return { on, cheers: Big.cheers, label: Big.label, still: SV.phase }; });
  check('a replay is only watched: its button takes no cheers', rep.on && rep.cheers === 0 && rep.label === 'REPLAY' && rep.still === 'flight', JSON.stringify(rep));
  await g.page.evaluate(({ people, day }) => { CH.start({ mode: 'race', seed: 11, day, people }); CH.toFlight(); for (let i = 0; i < 200; i++) EVAL.step(true); }, { people: PEOPLE, day: '2026-06-10' });
  const s2 = await slow('DB');
  check('a click on a moving duck follows it, also when the duck has left the pointer before the release (cannon, river)', [s1, s2].every(x => x && x.gone && x.follows === x.duck), JSON.stringify([s1, s2]));
  // the self test, run in the middle of a flight, leaves the button cheering
  const st = await g.page.evaluate(({ people, day }) => { CH.start({ mode: 'salvo', seed: 11, day, people }); CH.toFlight(); DDB.selfTest(); const c = Big.cheers; EVAL.step(true); primary(); return { on: Big.cheer, more: Big.cheers - c }; }, { people: PEOPLE, day: '2026-06-10' });
  check('the self test in mid-flight leaves the CHEER! button working', st.on && st.more === 1, JSON.stringify(st));
  // two long names that start the same: the call-outs tell them apart, and keep the count
  const long = await g.page.evaluate(day => { CH.start({ mode: 'salvo', seed: 11, day, people: ['Maximiliana Konstantina Weatherby', 'Maximiliana Konstantina Wellesley', 'Bartholomew Featherstonehaugh Senior', 'Bartholomew Featherstonehaugh Junior'] }); CH.toFlight(); return SV.fl.map(f => { f.cheers = 12; const s = cheerText(f); CTX.font = font(20); return { s, w: Math.round(CTX.measureText(s).width) }; }); }, DAY);
  check('long names that start the same stay apart on a cheer, count and all', new Set(long.map(l => l.s)).size === 4 && long.every(l => l.w <= 420 && / ×12$/.test(l.s)), JSON.stringify(long));
  const e = g.errors.length; if (e) console.log(g.errors.slice(0, 3).join('\n')); await g.close(); return e;
}
module.exports = { cheerChecks };
if (require.main === module) {
  let bad = 0;
  cheerChecks((name, ok, info) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  (' + info + ')' : '')); }).then(e => { console.log(bad || e ? 'FAILED, page errors ' + e : 'ALL PASSED'); process.exit(bad || e ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
