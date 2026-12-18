#!/usr/bin/env node
// Check 19 (round 13): two small things the audience reads at the big moments.
// a) Confetti over the winner's name: for the first second of the cannon's result card (the winner's duck name on the
//    card) and of the river's winner (the WINS / PHOTO FINISH caption), how many confetti pieces sit inside the
//    name's box each frame, and the share of frames with 3 or more. Eight shows of 12 ducks per game.
// b) Distances that look tied: over the scorecard's shows (eval/run.js's seeds), every run of two or more ducks on the
//    same whole foot: ducks shown with tenths in a run whose tenths differ (useful), ducks shown with tenths in a run
//    whose tenths are all the same (useless: "1,753.0 ft" twice), ducks shown without tenths in a run whose tenths
//    differ (a difference hidden), and runs shown half one way, half the other ("2,153 ft", "2,153.0 ft").
//    node eval/polish.js [train|holdout]   (DDB_GAME picks a copy)
const { openGame, seedSet } = require('./harness');

async function polish(set) {
  const g = await openGame({ date: '2026-06-17' });
  const base = set === 'holdout' ? 9100 : 4100;
  const cases = Array.from({ length: 8 }, (_, i) => ({ seed: base + i * 37, day: '2026-0' + (1 + i % 9) + '-1' + (i % 9) }));
  const conf = {};
  for (const game of ['salvo', 'derby']) {
    const t = { frames: 0, over: 0, hit: 0, most: 0, pieces: 0 };
    for (const c of cases) {
      const r = await g.page.evaluate(([c, game]) => {
        const box = game === 'salvo' ? { x0: 540, x1: 1190, y0: 210, y1: 266 } : { x0: 440, x1: 1480, y0: 255, y1: 345 };   // (the caption is centred at 960 and up to 1,040 px wide)
        S.dbg.seed = c.seed; S.dbg.day = c.day; S.settings.game = game === 'salvo' ? 'cannon' : 'race'; S.settings.salvo = true; S.settings.practice = true;
        S.roster = Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() }));
        createRace(); go('reveal');
        let t0 = null; const out = { frames: 0, over: 0, hit: 0, most: 0, pieces: 0 };
        for (let f = 0; f < 60 * 240; f++) {
          EVAL.step(t0 != null);
          if (Big.enabled && Iris.t < 0 && t0 == null) primary();
          const fire = game === 'salvo' ? SV.phase === 'result' : (L.phase === 'derby' && DB.winner && DB.phase === 'run');
          if (t0 == null && fire) t0 = S.rt;
          if (t0 == null) continue;
          if (S.rt - t0 > 1.0) break;
          const cf = Particles.list.filter(p => p.type === 'confetti' && p.layer === 'screen');
          const n = cf.filter(p => p.x > box.x0 && p.x < box.x1 && p.y > box.y0 && p.y < box.y1).length;
          out.frames++; out.over += n; if (n >= 3) out.hit++; out.most = Math.max(out.most, n); out.pieces += cf.length;
        }
        return out;
      }, [c, game]);
      for (const k of Object.keys(t)) t[k] = k === 'most' ? Math.max(t[k], r[k]) : t[k] + r[k];
    }
    conf[game] = t;
  }
  // c) (round 14) the crowning: confetti over the winner's name and the line under it (the widest they are drawn: the
  //    name is fitted to 1,100 px, the line to 1,200) for the first 3 seconds after the Golden Loaf lands, and over the
  //    list of everyone else (ALSO FLEW / ALSO SWAM, nine rows) for the 6 seconds of confetti rain. Same eight shows.
  //    A piece counts only if the confetti is drawn after the words in that frame (on top of them): the frame's drawing
  //    order is read from the canvas calls (the last screen-layer confetti, the winner's name, the list's heading).
  await g.page.evaluate(() => {
    if (window._ddbOrder) return;
    const o = window._ddbOrder = { n: 0, conf: -1, name: -1, list: -1, panel: -1, board: -1, want: null };
    const P = CanvasRenderingContext2D.prototype, ft = P.fillText;
    P.fillText = function (str) { if (this.canvas === CV) { o.n++; if (o.want && str === o.want) o.name = o.n; if (/^ALSO (FLEW|SWAM)$/.test(str)) o.list = o.n; if (/^(THE SALVO|BONUS VOLLEY|LATE VOLLEY|THE DUCK RACE|LATE HEAT)$/.test(str)) o.panel = o.n; if (str === 'LEADERBOARD') o.board = o.n; } return ft.apply(this, arguments); };
    const pd = Particles.draw;
    // (a draw of the screen layer counts when it draws confetti: all of it, or the part a filter, if given, lets through)
    Particles.draw = function (ctx, V, layer, only) { if (layer === 'screen' && this.list.some(p => p.type === 'confetti' && p.layer === 'screen' && (!only || only(p)))) o.conf = ++o.n; return pd.apply(this, arguments); };
  });
  const crown = {};
  for (const game of ['salvo', 'derby']) {
    const t = { frames: 0, name: 0, nameHit: 0, lframes: 0, list: 0, listHit: 0 };
    for (const c of cases) {
      const r = await g.page.evaluate(([c, game]) => {
        const nb = { x0: 360, x1: 1560, y0: 150, y1: 262 }, lb = { x0: 1500, x1: 1900, y0: 330, y1: 786 };
        S.dbg.seed = c.seed; S.dbg.day = c.day; S.settings.game = game === 'salvo' ? 'cannon' : 'race'; S.settings.salvo = true; S.settings.practice = true;
        S.roster = Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() }));
        createRace(); go('reveal');
        let t0 = null; const out = { frames: 0, name: 0, nameHit: 0, lframes: 0, list: 0, listHit: 0 };
        const o = window._ddbOrder;
        for (let f = 0; f < 60 * 400; f++) {
          o.conf = o.name = o.list = -1; o.want = S.screen === 'results' && standings()[0] ? standings()[0].pl.duck.name : null;
          EVAL.step(t0 != null);
          if (t0 == null && S.screen === 'results' && RS.crowned && RS.page === 0) t0 = RS.crownAt;
          if (t0 == null) { if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) primary(); continue; }
          const dt = RS.t - t0;
          if (dt > 6) break;
          const cf = Particles.list.filter(p => p.type === 'confetti' && p.layer === 'screen');
          const inb = b => cf.filter(p => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1).length;
          if (dt <= 3) { const n = o.conf > o.name ? inb(nb) : 0; out.frames++; out.name += n; if (n >= 3) out.nameHit++; }
          const m = o.conf > o.list ? inb(lb) : 0; out.lframes++; out.list += m; if (m >= 3) out.listHit++;
        }
        return out;
      }, [c, game]);
      for (const k of Object.keys(t)) t[k] += r[k];
    }
    crown[game] = t;
  }
  // d) (round 15) the show's own panels at the big moment: for 2 s from the cannon's result card and from the river's
  //    winner, confetti drawn over the top-left card (THE SALVO / THE DUCK RACE and how it is going) and over the
  //    leaderboard (counted only when drawn after their headings, as above); and the finished ducks' name tags ("Ada
  //    Lovelace · 54.26 s", "Dee · 2,791 ft") with the name cut, from the result until the race is over. The same eight
  //    shows, with a roster of full names (first and last), as a team's roster often is.
  const FULL = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson', 'Tim Berners-Lee', 'Margaret Hamilton', 'Linus Torvalds', 'Barbara Liskov', 'Dennis Ritchie', 'Radia Perlman', 'Ken Thompson', 'Frances Allen'];
  const hud = {};
  for (const game of ['salvo', 'derby']) {
    const t = { frames: 0, panel: 0, board: 0, tags: 0, cut: 0, ex: [] };
    for (const c of cases) {
      const r = await g.page.evaluate(([c, game, FULL]) => {
        const pb = { x0: 15, x1: 495, y0: 9, y1: 137 }, bb = { x0: 1500, x1: 1910, y0: 10, y1: 1000 };
        S.dbg.seed = c.seed; S.dbg.day = c.day; S.settings.game = game === 'salvo' ? 'cannon' : 'race'; S.settings.raceLen = 'classic'; S.settings.salvo = true; S.settings.practice = true;
        S.roster = FULL.map((name, i) => ({ name, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() }));
        createRace(); go('reveal');
        const o = window._ddbOrder, P = CanvasRenderingContext2D.prototype, ft = P.fillText;
        let t0 = null; const out = { frames: 0, panel: 0, board: 0, tags: 0, cut: 0, ex: [] }, seen = new Set();
        // (the last race's state is still there until this show reaches the launch screen)
        const live = () => S.screen === 'launch' && (game === 'salvo' ? L.phase === 'salvo' : L.phase === 'derby');
        const fire = () => game === 'salvo' ? SV.phase === 'result' : !!DB.winner;
        const over = () => game === 'salvo' ? SV.phase !== 'result' : DB.phase !== 'run';
        for (let f = 0; f < 60 * 300; f++) {
          const on = live() && (t0 != null || (game === 'salvo' ? SV.phase === 'flight' && SV.fl.some(x => x.done) : DB.fl.some(x => x.done)));
          const texts = [];
          if (on) P.fillText = function (s) { texts.push(String(s)); return ft.apply(this, arguments); };
          o.conf = o.panel = o.board = -1; o.want = null;
          EVAL.step(on); P.fillText = ft;
          if (t0 == null && Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) primary();
          if (!live()) { if (t0 != null) break; continue; }
          for (const s of texts) { const m = /^(?:★ )?(.*) · [\d,.]+ (?:s|ft)$/.exec(s); if (!m || seen.has(m[1])) continue; seen.add(m[1]); out.tags++; if (m[1].endsWith('…')) { out.cut++; if (out.ex.length < 2) out.ex.push(s); } }
          if (t0 == null && fire()) t0 = S.rt;
          if (t0 == null) continue;
          if (S.rt - t0 > 2) { if (over()) break; continue; }
          const cf = Particles.list.filter(p => p.type === 'confetti' && p.layer === 'screen');
          const inb = b => cf.filter(p => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1).length;
          out.frames++; out.panel += o.conf > o.panel ? inb(pb) : 0; out.board += o.conf > o.board ? inb(bb) : 0;
        }
        return out;
      }, [c, game, FULL]);
      for (const k of ['frames', 'panel', 'board', 'tags', 'cut']) t[k] += r[k]; t.ex.push(...r.ex);
    }
    hud[game] = t;
  }
  // e) (round 15, from the review) the one-by-one mode's celebration (a landing past 1,500 ft or a new leader): for
  //    2.2 s from the burst, the confetti pieces in view each frame, and the share of them inside the result card's
  //    box (x 560 to 1,360, y 150 to 430). Inside is wrong whichever way it is drawn: over the card it covers the
  //    distance, under it the celebration is hidden. The pieces a frame show the celebration is still there. The same
  //    eight seeds, four players each (a show is one flight at a time).
  const one = { shows: 0, bursts: 0, frames: 0, pieces: 0, inside: 0 };
  for (const c of cases) {
    const r = await g.page.evaluate(c => {
      S.dbg.seed = c.seed; S.dbg.day = c.day; S.settings.game = 'cannon'; S.settings.salvo = false; S.settings.practice = true;
      S.roster = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson'].map((name, i) => ({ name, team: i % 3, checked: true, day: localDayKey(), td: localDayKey() }));
      createRace(); go('reveal');
      const out = { bursts: 0, frames: 0, pieces: 0, inside: 0 };
      let tb = null;
      const conf = () => Particles.list.filter(p => p.type === 'confetti' && p.layer === 'screen');
      for (let f = 0; f < 60 * 600 && S.screen !== 'results'; f++) {
        const before = conf().length;
        EVAL.step(false);
        const cf = conf();
        if (S.screen === 'launch' && L.phase === 'result' && cf.length >= before + 30) { tb = S.rt; out.bursts++; }
        if (tb != null && S.rt - tb < 2.2) {
          const vis = cf.filter(p => p.x > 0 && p.x < 1920 && p.y > 0 && p.y < 1080);
          out.frames++; out.pieces += vis.length; out.inside += vis.filter(p => p.x > 560 && p.x < 1360 && p.y > 150 && p.y < 430).length;
        }
        if (Big.enabled && Iris.t < 0 && S.rt - Big.lastPress > 0.4) primary();
      }
      return out;
    }, c);
    one.shows++; for (const k of ['bursts', 'frames', 'pieces', 'inside']) one[k] += r[k];
  }
  const ties = { shows: 0, runs: 0, useless: 0, useful: 0, hidden: 0, mixed: 0 };
  for (const c of seedSet(set, 40)) {
    const r = await g.page.evaluate(c => { EVAL.runShow(Object.assign({}, c, { draw: false })); const st = standings(); return st.map((e, i) => ({ d: e.dist, s: fmtDist(st, i) })); }, c);
    ties.shows++;
    for (let a = 0; a < r.length;) {
      let b = a;
      while (b + 1 < r.length && Math.round(r[b + 1].d) === Math.round(r[a].d)) b++;
      if (b > a) {
        const run = r.slice(a, b + 1), differ = new Set(run.map(e => Math.round(e.d * 10))).size > 1, withT = run.filter(e => /\.\d ft$/.test(e.s)).length;
        ties.runs++;
        if (differ) { ties.useful += withT; ties.hidden += run.length - withT; } else ties.useless += withT;
        if (withT && withT < run.length) ties.mixed++;
      }
      a = b + 1;
    }
  }
  const errors = g.errors.length;
  await g.close();
  return { conf, crown, hud, one, ties, errors };
}
function text19(r, set) {
  const c = k => { const t = r.conf[k]; return (t.over / t.frames).toFixed(1) + ' pieces a frame, ' + (t.hit / t.frames).toFixed(2) + ' of frames with 3 or more, most ' + t.most; };
  return '19 polish     (' + set + ') confetti over the winner\'s name in its first second: cannon card ' + c('salvo') + '; river caption ' + c('derby') +
    '\n              crowning: ' + ['salvo', 'derby'].map(k => { const t = r.crown[k]; return (k === 'salvo' ? 'cannon' : 'river') + ' winner\'s name (first 3 s) ' + (t.name / t.frames).toFixed(1) + ' pieces a frame, ' + (t.nameHit / t.frames).toFixed(2) + ' of frames with 3 or more; list of the rest (6 s) ' + (t.list / t.lframes).toFixed(1) + ', ' + (t.listHit / t.lframes).toFixed(2); }).join('; ') +
    '\n              the show\'s panels (2 s from the result): ' + ['salvo', 'derby'].map(k => { const t = r.hud[k]; return (k === 'salvo' ? 'cannon' : 'river') + ' confetti over the top-left card ' + (t.panel / t.frames).toFixed(2) + ' a frame, over the leaderboard ' + (t.board / t.frames).toFixed(2) + '; finished tags with the name cut ' + t.cut + '/' + t.tags + (t.ex.length ? ' (' + t.ex.slice(0, 2).join(', ') + ')' : ''); }).join('; ') +
    '\n              one-by-one celebrations (' + r.one.shows + ' shows, ' + r.one.bursts + ' bursts): confetti in view ' + (r.one.pieces / Math.max(1, r.one.frames)).toFixed(1) + ' pieces a frame, share inside the result card ' + (r.one.inside / Math.max(1, r.one.pieces)).toFixed(2) +
    '\n              distances that look tied (' + r.ties.shows + ' shows, ' + r.ties.runs + ' runs of ducks on one whole ft): ducks with tenths that tell nobody apart ' + r.ties.useless +
    ', with tenths that tell ducks apart ' + r.ties.useful + ', differences hidden ' + r.ties.hidden + ', runs shown half one way, half the other ' + r.ties.mixed + '; page errors ' + r.errors;
}
module.exports = { polish, text19 };
if (require.main === module) {
  const set = process.argv[2] || 'train';
  polish(set).then(r => { console.log(text19(r, set)); process.exit(r.errors ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
}
