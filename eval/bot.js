// In-page bot for the evaluator. Injected into index.html before it loads (see harness.js): it replaces
// requestAnimationFrame with a no-op so nothing runs on the wall clock, and exposes EVAL.* helpers that drive the
// real game code (createRace, update, draw, primary) one 60 Hz frame at a time. Every race is seeded (S.dbg.day,
// S.dbg.seed), so a run is exactly reproducible.
(function () {
  window.requestAnimationFrame = () => 0;
  const EVAL = (window.EVAL = {});
  const DT = 1 / 60;
  // a name mentioned as a whole name ("Player 1" is not in "Player 12")
  EVAL.mentions = (text, name) => { let i = text.indexOf(name); while (i >= 0) { const a = text[i - 1], b = text[i + name.length]; if (!(a && /[\w]/.test(a)) && !(b && /[\w]/.test(b))) return true; i = text.indexOf(name, i + 1); } return false; };

  // one frame of the real main loop, minus the wall clock (and optionally minus drawing, for speed)
  EVAL.step = function (draw) {
    // (as the real frame(): pause freezes the show clock and everything on it)
    if (!S.paused) { S.rt += DT; S.time += DT; update(DT); Particles.update(DT); Shake.update(DT); Caps.update(); Iris.update(DT); }
    S.fdt = S.paused ? 0 : DT;
    if (draw) { const t0 = performance.now(); window.draw(DT); return performance.now() - t0; }
    return 0;
  };

  function freshState(o) {
    S.history = o.history || []; S.settings.practice = true; S.settings.autoAdvance = false; S.settings.salvo = o.mode !== 'classic';
    S.settings.turboDefault = !!o.turbo; S.settings.bonusAmmo = false;
    S.settings.game = o.game === 'race' ? 'race' : 'cannon'; S.settings.raceLen = o.len || 'classic'; S.dbg.derby = null;
    S.dbg.day = o.day; S.dbg.seed = o.seed >>> 0; S.dbg.ov = {}; S.dbg.force = ''; S.dbg.special = '';
    S.roster = Array.from({ length: o.n }, (_, i) => ({ name: (o.lower ? 'player ' : 'Player ') + (i + 1), team: i % 3, checked: true, day: o.day }));
    S.race = null; Caps.reset(); Particles.clear(); S.paused = false;
    // every show is a team's first show (nothing heard before) unless o.heard: then it is the next show of a run of
    // daily shows (EVAL.runWeek). (Before Bill had a memory there was nothing to clear.)
    if (!o.heard) { if (typeof Heard !== 'undefined') Heard.forget(); Store.del('recentLines'); }
    EVAL.wrapLines();
  }

  // which line template every filled line came from (pool and raw line), matched by filling each of the pool's lines
  // with the same values: the evaluator's own record, not the game's
  EVAL.tpl = new Map();
  EVAL.wrapLines = function () {
    if (Lines._evalWrapped) return;
    const orig = Lines.next;
    Lines.next = function (pool, vars, isDuck) {
      const out = orig.call(this, pool, vars, isDuck);
      if (out) {
        const src = (isDuck ? C.DUCK_LINES[pool] : C.LINES[pool]) || [];
        for (const l of src) if (typeof l === 'string' && tidyDots(this.fill(l, vars)) === tidyDots(out)) { EVAL.tpl.set(tidyDots(out), (isDuck ? 'd:' : 'b:') + pool + '|' + l); break; }
      }
      return out;
    };
    Lines._evalWrapped = true;
  };

  // A working week (or more) of daily shows for one team: the same roster every weekday from o.start, each show a new
  // seed and a real one, kept in the history as a team's shows are (so the champion, streak and record lines come up).
  // Returns, per show, the line templates whose words reached Bill's bar. o: { game, start, days, n }
  EVAL.runWeek = function (o) {
    if (typeof Heard !== 'undefined') Heard.forget(); Store.del('recentLines');
    Store.del('history'); Store.del('last'); S.history = [];
    const out = [], d0 = new Date(o.start + 'T12:00:00');
    for (let i = 0, k = 0; k < o.days && i < 400; i++) {
      const d = new Date(d0.getTime() + i * 864e5); if (d.getDay() === 0 || d.getDay() === 6) continue; k++;
      const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const c = { day, seed: hash('week', o.start, day) >>> 0, n: o.n || 12, heard: true, toResults: true, linger: 12, practice: false, history: S.history };   // (on the podium until Bill is done: Team of the Day at 5 s, his pick at 8)
      const r = o.game === 'race' ? EVAL.runRace(c) : EVAL.runShow(c);
      if (r.error) return { error: r.error + ' ' + day };
      const heard = [], miss = [];
      for (const b of r.bill) { const t = EVAL.tpl.get(tidyDots(b.text)); if (t) heard.push(t); else miss.push(b.text); }
      out.push({ day, heard, unmatched: miss.length });
    }
    return { shows: out };
  };

  // Run one whole salvo show with a host who presses the big button as soon as it does something.
  // Returns what the audience got: timings, the lead story, who was named, which events were called.
  EVAL.runShow = function (o) {
    freshState(o);
    if (o.practice === false) S.settings.practice = false;   // (a real show: kept in the history, as the next show's past)
    const draw = !!o.draw;
    const rec = { frameMs: [], leads: [], bill: [], tags: [], drawnCalls: 0, drawnKeys: {}, drawnTags: [], bigs: [], issuedCalls: 0, evFired: [], presses: 0 };
    go('roster'); Roster.hide && Roster.hide();
    if (!createRace()) return { error: 'createRace failed' };
    go('reveal');
    const tStart = S.rt;
    let guard = 0, lastLead = null, lastCap = null, tFlight = -1, tFire = -1, prevSim = 0;
    const R = S.race;
    const nameOf = new Map(R.players.map(p => [p.key, [p.duck.name, p.name]]));
    while (guard++ < 60 * 400) {
      const ms = EVAL.step(draw);
      if (draw && S.screen === 'launch' && SV.phase === 'flight') rec.frameMs.push(ms);
      // host: press the big button whenever it is lit (and the screen wipe is done)
      if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) {
        const before = S.screen + '|' + (L.phase === 'salvo' ? SV.phase : L.phase);
        // (stop at the salvo's result card, or at the podium: never press DONE, which would start over)
        if (!(S.screen === 'launch' && SV.phase === 'idle' && SV.result && !o.toResults) && !(S.screen === 'results' && Big.label === 'DONE')) { primary(); rec.presses++; }
        void before;
      }
      if (S.screen === 'launch' && SV.phase === 'flight' && SV.pb) {
        if (tFire < 0) { tFire = S.rt; tFlight = S.rt - tStart; prevSim = 0; }
        const pb = SV.pb, T = S.rt - tFire;
        const lead = SV.lead ? SV.lead.pl.key : null;
        if (lead !== lastLead) { rec.leads.push([T, lead]); lastLead = lead; }
        // events firing this frame (sim time crossed e.t)
        for (const f of SV.fl) for (const e of f.tl.events) if (e.t > prevSim && e.t <= pb.simT) rec.evFired.push({ T, key: f.pl.key, id: e.id, kind: (C.EVENTS[e.id] || {}).kind });
        prevSim = pb.simT;
        // the big impact captions ("TO SPACE! Lu"): who they name
        for (const b of Caps.bigs) if (!b._seen && S.rt >= b.t0) { b._seen = 1; const keys = []; for (const [k, nm] of nameOf) if (nm.some(x => x && EVAL.mentions(String(b.text).replace(/\n/g, ' '), x))) keys.push(k); rec.bigs.push({ T: b.t0 - tFire, keys, text: b.text }); }
        for (const g of SV.tags) if (!g._seen) { g._seen = 1; rec.tags.push({ T: S.rt - tFire, key: g.f.pl.key, text: g.text }); }
        if (draw && SV.drawnTags) for (const c of SV.drawnTags) if (c.text) {
          rec.drawnCalls++;
          // whose call-out reached the screen (matched back to the call-out by its text)
          // (counted only while its duck is in the picture this frame: a call-out left at a culled duck's old spot
          // tells nobody anything)
          const g = SV.tags.find(t => t.text === (c.src || c.text)); if (g && g.f.sxN === SV.drawN) { rec.drawnKeys[g.f.pl.key] = 1; if (!g._drawn) { g._drawn = 1; rec.drawnTags.push({ T: g.t0 - tFire, key: g.f.pl.key, text: g.text }); } }
        }
      }
      if (Caps.cur && Caps.cur.text !== lastCap) {
        lastCap = Caps.cur.text;
        const keys = [];
        for (const [k, nm] of nameOf) if (nm.some(x => x && EVAL.mentions(lastCap, x))) keys.push(k);
        // the caption bar wraps at 1250 px in two lines at most (a longer line is cut with an ellipsis)
        const mc = EVAL._mc || (EVAL._mc = document.createElement('canvas').getContext('2d')); mc.font = font(34, 800);
        const chip = Caps.cur.who ? Caps.cur.who.map(p => p.key) : [];
        // a line from a pool about one duck (one where other lines say {duck}) that names nobody: "WRONG WAY! WRONG WAY!"
        const duckLines = EVAL._dl || (EVAL._dl = new Set([].concat(...Object.values(C.LINES).filter(a => a.some(x => /\{duck\}/.test(x))).map(a => a.filter(x => !/\{\w+\}/.test(x)).map(tidyDots)))));
        const unnamed = tFire >= 0 && !keys.length && duckLines.has(lastCap);
        // a race call about the whole flock ("Still 12 ducks on the move out there!") must not wear one player's tag
        const flockRx = EVAL._fr || (EVAL._fr = C.LINES.salvoCall.filter(x => !/\{(duck|player)\}/.test(x)).map(x => new RegExp('^' + tidyDots(x).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{n\}/g, '\\d+').replace(/\{distance\}/g, '.+') + '$')));
        const flockTag = chip.length > 0 && flockRx.some(rx => rx.test(lastCap));
        // a tag for a player the line already names (in any case: "max" is named in "Max's duck leads!")
        // (the player's name only: a tag for a duck the line names by its duck name is the point of the tag)
        const doubled = chip.some(k => { const nm = (nameOf.get(k) || [])[1]; return !!nm && EVAL.mentions(lastCap.toLowerCase(), nm.toLowerCase()); });
        rec.bill.push({ T: tFire >= 0 ? S.rt - tFire : -(S.rt - tStart), text: lastCap, keys, chip, unnamed, flockTag, doubled, trunc: wrapText(mc, lastCap, 1250, 0).length > 2, screen: S.screen, phase: SV.phase });
      }
      if (S.screen === 'launch' && SV.phase === 'idle' && SV.result && !o.toResults) break;
      if (o.toResults && S.screen === 'results' && Big.label === 'DONE' && RS.crowned && RS.t - (RS.crownAt || 0) > (o.linger || 5)) break;
    }
    // the results page's highlights and the copied results text, as they would be for this show
    const aw = computeAwards(R).awards, hl = computeHighlights(R, 3, aw);
    const mc = EVAL._mc || (EVAL._mc = document.createElement('canvas').getContext('2d')); mc.font = font(28, 800);
    const hlRows = hl.map(h => ({ text: h, lines: wrapText(mc, '• ' + h, 1520, 0).length }));
    const copyHl = (resultsText(R).split('\n').find(l => l.indexOf('Highlight: ') === 0) || '').slice(11);
    const people = R.players.map(p => ({ duck: p.duck.name, name: p.name }));
    // award cards (the card's own rule: 24 down to 20 px, the race's line first, then shorter versions; else cut)
    const cw = 420 - 30;   // (card width w - 30, as drawn)
    // (a line wider than the card, one long word that can't wrap, doesn't fit either: it would run past the card)
    const awardCards = aw.map(a => { let fit = null; for (const d of awardDescs(a)) { for (let px = 24; px >= 20 && !fit; px -= 2) { mc.font = font(px, 800); const l = wrapText(mc, d, cw); if (l.length <= 2 && l.every(x => mc.measureText(x).width <= cw)) fit = d; } if (fit) break; } return { id: a.id, text: fit || awardDesc(a), cut: !fit }; });
    const res = Object.entries(R.results).map(([k, r]) => ({ k, d: r.dist, ev: r.ev.map(e => e[0]), team: (R.players.find(p => p.key === k) || {}).team }));
    res.sort((a, b) => b.d - a.d);
    return {
      day: o.day, seed: o.seed, n: o.n,
      dur: SV.pb ? SV.pb.dur : null, toFire: tFlight, showT: S.rt - tStart, frames: guard,
      photo: !!(SV.pb && SV.pb.photo), spots: SV.pb ? SV.pb.spots.map(s => ({ key: s.f.pl.key, id: s.id })) : [],
      res, leads: rec.leads, bill: rec.bill, tags: rec.tags, evFired: rec.evFired, presses: rec.presses,
      frameMs: rec.frameMs, drawnCalls: rec.drawnCalls, drawnKeys: Object.keys(rec.drawnKeys), drawnTags: rec.drawnTags, bigs: rec.bigs,
      cond: { mod: S.cond.mod || null, wind: S.cond.wind, sky: S.cond.sky },
      hlRows, copyHl, people, awardCards,
    };
  };

  // Run one whole Duck Race (the river, not the cannon) with a host who presses the big button as soon as it does
  // something. o: { day, seed, n | names, len, ov (conditions), force (an event id for every duck), practice, auto,
  // turbo, draw (true: every frame; a number N: every Nth frame, for a quick look at everything), late: [names] (they
  // arrive once the race is run: a late heat), toResults }.
  // Returns every time, what Bill said, how long each part took, and every drawn text that looks broken.
  EVAL.runRace = function (o) {
    freshState(Object.assign({}, o, { game: 'race', n: o.n || (o.names || []).length }));
    S.settings.practice = o.practice !== false; S.settings.autoAdvance = !!o.auto;
    if (o.ov) S.dbg.ov = o.ov;
    if (o.names) S.roster = o.names.map((name, i) => ({ name, team: i % 3, checked: true, day: o.day }));
    S.dbg.derby = o.force || null;
    const every = o.draw === true ? 1 : o.draw | 0;
    const rec = { bill: [], bad: [], bigs: [], tags: [], frameMs: [], presses: 0, at: {}, leads: [], heats: 0 };
    const mc = EVAL._mc || (EVAL._mc = document.createElement('canvas').getContext('2d'));
    const otxt = window.txt;
    // (anything drawn that reads "undefined", "NaN" or still has a {placeholder} in it is a bug on screen)
    let frameTxt = [];   // every text of the frame being drawn, and where (a call-out counts only once its words reach the screen)
    const lx = (ctx, x) => { const m = ctx.getTransform(), o = EVAL._m0 || m; return (m.a * x + m.e - o.e) / (o.a || 1); };   // where on the 1920-wide stage a text lands (call-outs are drawn at 0 under their own transform)
    window.txt = function (ctx, str, x) { const s = String(str); frameTxt.push({ s, x: lx(ctx, x) }); if (/undefined|NaN|\{\w+\}|null|Infinity|\[object/.test(s) && rec.bad.length < 20) rec.bad.push(S.screen + ': ' + s); return otxt.apply(this, arguments); };
    // o.labels: who wears a name tag on the river, each drawn frame of the race, on the show clock (so drawing every
    // Nth frame measures the same thing). A tag counts only if its text reached the screen: the game's list of placed
    // tags (DB.drawnTags) says whose tag is where, and the text drawn at that spot must be that label (a version that
    // places tags and never draws them must not pass). Per duck, while it is in the picture and still racing: the
    // share of that time it is labelled, the longest stretch without a label, how many separate times it was labelled,
    // and the share of that time its middle is under another duck's tag (what the tags cost: a duck you cannot see or
    // click). For the picture: labels that vanish in under a second (flicker), how many are up at once, how many sit
    // two or more steps above their duck (stacked), and labels drawn over each other.
    const lab = o.labels ? { d: {}, last: null, secs: 0, flick: 0, callS: 0, anonS: 0, tagS: 0, tagMax: 0, stackS: 0, stackMax: 0, overlaps: 0, pairs: {}, crossS: 0, undrawn: 0 } : null;
    // the river map's header line: the distance to go on the left, the clock on the right, IN FRONT between them.
    // hud.gap is the least room ever drawn between IN FRONT and either neighbour (negative: drawn over each other).
    const FT = CanvasRenderingContext2D.prototype, oft = FT.fillText, hud = { gap: null, n: 0, togo: null, clock: null };
    FT.fillText = function (str, x) {
      const s = String(str);
      if (S.screen === 'launch' && L.phase === 'derby') {
        if (/ TO GO$/.test(s) && this.textAlign === 'left') hud.togo = x + this.measureText(s).width;
        else if (/^\d+\.\d s$/.test(s) && this.textAlign === 'right') hud.clock = x - this.measureText(s).width;
        else if (/^IN FRONT: /.test(s) && hud.togo != null && hud.clock != null) {
          const w = this.measureText(s).width, l = this.textAlign === 'center' ? x - w / 2 : x, g = Math.min(l - hud.togo, hud.clock - (l + w));
          hud.n++; if (hud.gap == null || g < hud.gap) hud.gap = g;
        }
      }
      return oft.apply(this, arguments);
    };
    const odt = window.drawDerbyTags;
    window.drawDerbyTags = function () {
      EVAL._m0 = arguments[0].getTransform();   // (the stage's own transform, as the tags are drawn)
      if (!lab) return odt.apply(this, arguments);
      const seen = [], inner = window.txt;
      window.txt = function (ctx, str, x, y) { seen.push({ s: String(str), x, y, lx: lx(ctx, x) }); return inner.apply(this, arguments); };
      let out; try { out = odt.apply(this, arguments); } finally { window.txt = inner; }
      if (DB.phase !== 'run' || DB.replay) { lab.last = null; return out; }
      const dt = lab.last == null ? 0 : Math.min(0.25, Math.max(0, S.rt - lab.last)); lab.last = S.rt;
      const placed = DB.drawnTags || [], tags = placed.filter(p => seen.some(t => t.s === String(p.label) && Math.abs(t.x - p.x) < 1 && Math.abs(t.y - p.y) < 3)), worn = new Set(tags.map(p => p.f));
      lab.undrawn += placed.length - tags.length;
      for (const f of DB.fl) {
        const d = lab.d[f.pl.key] || (lab.d[f.pl.key] = { vis: 0, tag: 0, gap: 0, gapMax: 0, spells: 0, on: false, len: 0, under: 0 });
        const inPic = f.sy != null && f.sx > 20 && f.sx < 1480 && !f.done;
        if (!inPic) { d.on = false; continue; }   // (a label lost with its duck leaving the picture is not a flicker)
        d.vis += dt;
        if (tags.some(p => p.f !== f && Math.abs(p.x - f.sx) < p.w / 2 && Math.abs(p.y - f.sy) < p.h / 2)) d.under += dt;
        if (worn.has(f)) { d.tag += dt; d.gap = 0; if (!d.on) { d.on = true; d.spells++; d.len = 0; } d.len += dt; }
        else { d.gap += dt; if (d.gap > d.gapMax) d.gapMax = d.gap; if (d.on) { d.on = false; if (d.len < 1) lab.flick++; } }
      }
      // a call-out drawn over a duck that wears no name: the audience sees SPLASH! and cannot tell whose duck it was
      for (const g of DB.tags) { const f = g.f; if (f.sy == null || f.sx < 20 || f.sx > 1480 || !seen.some(t => t.s === g.text && Math.abs(t.lx - f.sx) < 240)) continue; lab.callS += dt; if (!worn.has(f)) lab.anonS += dt; }
      const st = tags.filter(p => p.lvl >= 2).length;
      lab.secs += dt; lab.tagS += tags.length * dt; lab.stackS += st * dt;
      if (tags.length > lab.tagMax) lab.tagMax = tags.length;
      if (st > lab.stackMax) lab.stackMax = st;
      // (since round 21 a tag that changes places glides there, so two that swap cross for a moment, 'crossS' in all; what
      // must not happen is a tag that stays over another, for longer than a glide takes: 'overlaps', in frames)
      const pairs = {};
      for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) {
        const a = tags[i], b = tags[j]; if (!(Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1)) continue;
        const k = [a.f.pl.key, b.f.pl.key].sort().join('|'); pairs[k] = (lab.pairs[k] || 0) + dt; lab.crossS += dt; if (pairs[k] > 0.4 + 1e-6) lab.overlaps++;
      }
      lab.pairs = pairs;
      return out;
    };
    try {
      go('roster'); Roster.hide && Roster.hide();
      if (!createRace()) return { error: 'createRace failed' };
      go('reveal');
      const R = S.race, t0 = S.rt;
      let guard = 0, lastCap = null, lastPh = null, lastLead = null, late = (o.late || []).slice();
      while (guard++ < 60 * 900) {
        const draw = every > 0 && guard % every === 0;
        frameTxt = [];
        const ms = EVAL.step(draw);
        const ph = S.screen === 'launch' ? (L.phase === 'derby' ? DB.phase : L.phase) : S.screen;
        if (ph !== lastPh) { if (rec.at[ph] == null) rec.at[ph] = S.rt - t0; if (ph === 'run' && !DB.replay) rec.heats++; lastPh = ph; }
        if (draw && ph === 'run') rec.frameMs.push(ms);
        if (ph === 'run') {
          const lead = DB.lead ? DB.lead.pl.key : null;
          if (lead !== lastLead) { rec.leads.push([DB.T, lead]); lastLead = lead; }
        }
        // (call-outs on the start line too: the defending champion's)
        if (S.screen === 'launch') for (const g of DB.tags) {
          if (!g._seen) { g._seen = { T: DB.T, key: g.f.pl.key, text: g.text, ph, drawn: false }; rec.tags.push(g._seen); }
          if (draw && !g._seen.drawn && g.f.sx != null && frameTxt.some(t => t.s === g.text && Math.abs(t.x - g.f.sx) < 240)) g._seen.drawn = true;
        }
        for (const b of Caps.bigs) if (!b._seen && S.rt >= b.t0) { b._seen = 1; rec.bigs.push(String(b.text)); }
        if (Caps.cur && Caps.cur.text !== lastCap) { lastCap = Caps.cur.text; mc.font = font(34, 800); rec.bill.push({ t: S.rt - t0, ph, text: lastCap, pool: (EVAL.tpl.get(tidyDots(lastCap)) || '').split('|')[0], who: Caps.cur.who ? Caps.cur.who.map(p => p.key) : [], trunc: wrapText(mc, lastCap, 1250, 0).length > 2 }); if (/undefined|NaN|\{\w+\}|\[object/.test(lastCap)) rec.bad.push('bill: ' + lastCap); }
        if (ph === 'idle' && late.length && R.idx >= R.queue.length) { for (const nm of late) addLatePlayer(nm, 0); late = []; continue; }
        if (ph === 'idle' && !o.toResults && R.idx >= R.queue.length) break;
        if (o.toResults && S.screen === 'results' && Big.label === 'DONE' && RS.crowned && RS.t - (RS.crownAt || 0) > (o.linger || 5)) break;
        if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4 && !(S.screen === 'results' && Big.label === 'DONE')) { primary(); rec.presses++; }
      }
      const st = standings();
      const aw = computeAwards(R).awards, hl = computeHighlights(R, 3, aw);
      return {
        day: o.day, seed: o.seed, n: st.length, len: R.len, mode: R.mode, ft: DB.crs ? DB.crs.ft : null, zones: DB.crs ? DB.crs.zones.map(z => z.type) : [],
        times: Object.fromEntries(st.map(e => [e.pl.key, e.r.time])), order: st.map(e => e.pl.key), shown: st.map((e, i) => fmtDist(st, i)),
        ev: Object.fromEntries(st.map(e => [e.pl.key, e.r.ev.map(x => x[0])])), story: st.map(e => ({ k: e.pl.key, led: e.r.led, half: e.r.half, low: e.r.low })),
        at: rec.at, showT: S.rt - t0, frames: guard, heats: rec.heats, presses: rec.presses, leads: rec.leads, bill: rec.bill, bigs: rec.bigs, tags: rec.tags, bad: rec.bad,
        frameMs: rec.frameMs, awards: aw.map(a => a.id), hl, text: resultsText(R), cond: { mod: S.cond.mod || null, sky: S.cond.sky }, screen: S.screen, people: R.players.map(p => ({ key: p.key, duck: p.duck.name, name: p.name })),
        saved: S.history.some(r => r.id === R.id),
        hud: { gap: hud.gap == null ? null : Math.round(hud.gap), n: hud.n },
        labels: lab ? {
          secs: lab.secs, flick: lab.flick, tagMean: lab.secs ? lab.tagS / lab.secs : 0, tagMax: lab.tagMax, stackMean: lab.secs ? lab.stackS / lab.secs : 0, stackMax: lab.stackMax, overlaps: lab.overlaps, cross: lab.tagS ? lab.crossS / lab.tagS : 0, undrawn: lab.undrawn, callS: lab.callS, anonS: lab.anonS,
          ducks: st.map(e => { const d = lab.d[e.pl.key] || { vis: 0, tag: 0, gapMax: 0, spells: 0, under: 0 }; return { k: e.pl.key, vis: d.vis, share: d.vis ? d.tag / d.vis : 0, gap: d.gapMax, spells: d.spells, under: d.under }; }),
        } : null,
      };
    } finally { window.txt = otxt; window.drawDerbyTags = odt; FT.fillText = oft; S.dbg.derby = null; }
  };

  // Text on team colours: run part of a rendered flight with the three teams painted in the given swatches, and record
  // every text drawn straight onto a pill of a team colour (name tags, the caption bar's chip, the chase chip, the
  // off-screen arrows). Returns [{ bg, ink, n }].
  EVAL.inkPairs = function (o) {
    const SW = new Set(C.TEAM_SWATCHES.map(c => c.toLowerCase()));
    const pairs = new Map(), ofs = window.fillStroke, otxt = window.txt;
    let lastFill = null;
    window.fillStroke = function (ctx, fill) { lastFill = fill ? String(fill).toLowerCase() : null; return ofs.apply(this, arguments); };
    window.txt = function (ctx, str, x, y, op) {
      if (lastFill && SW.has(lastFill) && op && op.color) { const k = lastFill + '|' + String(op.color).toLowerCase(); pairs.set(k, (pairs.get(k) || 0) + 1); }
      lastFill = null;
      return otxt.apply(this, arguments);
    };
    try {
      const keep = deepClone(S.settings.teams);
      S.settings.teams = o.swatches.map((c, i) => ({ name: 'Team ' + (i + 1), color: c, shape: ['circle', 'square', 'triangle'][i] }));
      freshState(o);
      go('roster'); createRace(); go('reveal');
      let frames = 0, flight = 0;
      while (frames++ < 60 * 120 && flight < (o.frames || 400)) {
        EVAL.step(S.screen === 'launch' && SV.phase === 'flight');
        if (S.screen === 'launch' && SV.phase === 'flight') flight++;
        if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) primary();
      }
      S.settings.teams = keep;
    } finally { window.fillStroke = ofs; window.txt = otxt; }
    return Array.from(pairs.entries()).map(([k, n]) => ({ bg: k.split('|')[0], ink: k.split('|')[1], n }));
  };
})();
