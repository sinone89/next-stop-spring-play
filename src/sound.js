(function (root) {
  'use strict';

  function create(env) {
    const s = {
      D: null, pack: null, ctx: null,
      ev: null,              // the battle event being handled right now (it decides flesh or metal, whose gun...)
      battle: null,
      volume: 0, quiet: false,   // the effects setting and fast-forward, as of the last frame
      clips: new Map(),      // stem -> [AudioBuffer], only the takes that are decoded
      bundles: {},           // bundle -> { state: 'loading' | 'done' | 'failed', bytes, want: Set of stems }
      jobs: [], busy: false, queued: new Set(),
      files: new Map(),      // stem -> { f, buf, state }: the loops, one file each
      loops: new Map(),      // name -> { src, g, target }: the loops that sound now
      voices: new Map(),     // name -> [end time]
      last: new Map(),       // name -> { at, buf }
      seed: 7,
      prev: null,            // scene and window of the last frame
      uiCount: 0, press: null,   // a button that already made a screen sound gets no click on top
      flameAt: -9, flameFor: null,
      howls: { battle: null, n: 0 },
      foesFor: null, seen: new WeakSet(), asked: new WeakSet(),
      shown: null,           // the battle on the screen at the last frame
      phrase: null,          // the short phrase that is on or about to start: { id, src, g, battle }
      bigDown: null,         // the battle whose big enemy fell to the sound of J2: no win jingle after it
      stopped: null,         // the battle whose train has already been heard stopping
    };
    const rnd = function () { s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0; return s.seed / 4294967296; };

    function setup(D, ctx) {
      s.D = D; s.ctx = ctx || null;
      s.pack = env.pack || root.I4SOUNDPACK || null;
    }

    function read(url) {
      return env.fetch(url).then(function (r) {
        if (!r.ok) throw new Error('sound ' + r.status);
        return r.arrayBuffer();
      });
    }
    function decode(bytes) {
      return new Promise(function (ok, no) {
        const p = s.ctx.decodeAudioData(bytes, ok, no);
        if (p && p.catch) p.catch(function () {});
      });
    }
    function prep(bundle, stems) {
      if (!s.ctx || !s.pack || !s.pack.bundles[bundle]) return;
      let b = s.bundles[bundle];
      if (b) { if (stems) add(bundle, b, stems); return; }
      b = s.bundles[bundle] = { state: 'loading', bytes: null, want: new Set(stems || stemsOf(bundle)) };
      read(s.pack.bundles[bundle]).then(function (bytes) {
        b.state = 'done'; b.bytes = bytes;
        queue(bundle, b);
      }).catch(function () { b.state = 'failed'; });   // the code sounds stay; it is not asked for again
    }
    function stemsOf(bundle) { return Object.keys(s.pack.clips).filter(function (k) { return s.pack.clips[k][0][0] === bundle; }); }
    function add(bundle, b, stems) {
      let fresh = false;
      for (const k of stems) if (!b.want.has(k)) { b.want.add(k); fresh = true; }
      if (fresh && b.state === 'done') queue(bundle, b);
    }
    function queue(bundle, b) {
      for (const stem of b.want) {
        const takes = s.pack.clips[stem];
        if (!takes) continue;
        takes.forEach(function (c, i) {
          const id = stem + ':' + i;
          if (c[0] !== bundle || s.queued.has(id)) return;
          s.queued.add(id);
          s.jobs.push({ stem: stem, take: i, bytes: b.bytes, at: c[1], len: c[2] });
        });
      }
      s.jobs.sort(function (a, z) { return a.take - z.take; });   // one take of every name first, so each is heard soon
      pump();
    }
    function pump() {
      if (s.busy || !s.jobs.length) return;
      s.busy = true;
      const j = s.jobs.shift();
      const next = function () { s.busy = false; env.later(pump); };
      decode(j.bytes.slice(j.at, j.at + j.len)).then(function (buf) {
        if (!s.clips.has(j.stem)) s.clips.set(j.stem, []);
        s.clips.get(j.stem).push(buf);
      }).then(next, next);
    }
    function file(stem) {
      let r = s.files.get(stem);
      if (r) return r;
      const f = s.pack && s.pack.files[stem];
      if (!f) return null;
      r = { f: f, buf: null, state: 'loading' };
      s.files.set(stem, r);
      read(f.url).then(decode).then(function (buf) { r.buf = buf; r.state = 'done'; }).catch(function () { r.state = 'failed'; });
      return r;
    }

    function nameFor(name) {
      const T = s.D.SOUND, e = s.ev, b = s.battle;
      const swap = s.press && T.swap[s.press.act];
      if (swap && swap[name]) return swap[name];
      if (!e) return name;
      switch (e.t) {
        case 'shot': {
          if (T.guns.indexOf(name) < 0) return name;   // another sound of the same frame
          if (e.who === 'turret') return 'turret';
          if (e.who === 'hero') { const h = b && s.D.HEROES[b.heroId]; return (h && h.gun === e.gun && T.person[b.heroId]) || name; }
          return T.person[s.D.COMP_WHO[e.who]] || name;
        }
        case 'eqFire':
          if (e.id === 'turret' && name === 'compShot') return 'turret';
          if (e.id === 'harpoonL' && name === 'harpoon') return 'harpoonLauncher';
          if (e.id === 'horn' && name === 'charm') return 'horn';
          return name;
        case 'mark': return name === 'lantern' ? 'lamp' : name;
        case 'barricadeBreak': return name === 'wallHit' ? 'barricadeBreak' : name;
        case 'explosion':
          if (name !== 'bomb') return name;
          if (e.src === 'cart') return 'bigBlast';
          if (e.src === 'trait' && e.y !== s.D.FIELD.groundY) return 'aparineBlast';   // (on the ground: a falling flyer)
          return name;
        case 'crash': return name === 'bomb' ? 'bigBlast' : name;
        case 'wormErupt': case 'wormRam': return name === 'bomb' ? 'wormAttack' : name;
        default: return name;
      }
    }
    function stemFor(row) {
      const e = s.ev;
      if (e && row.metal) {
        const type = e.t === 'bossDead' ? e.boss : e.type;
        if (e.t === 'bombPop' || s.D.SOUND.metal.indexOf(type) >= 0) return row.metal;
      }
      return row.src;
    }
    function gainOf(row, volume) {
      const T = s.D.SOUND;
      return Math.min(T.cap, T.level * (row.vol === undefined ? 1 : row.vol) * volume / s.D.SETTINGS.volumeNow);
    }

    function play(name, volume) {
      if (!s.D) return false;
      const T = s.D.SOUND, as = nameFor(name), row = T.names[as];
      if (row && row.ui) s.uiCount++;   // counted even when the file is not ready: the code sound plays instead
      const here = s.shown || s.battle;
      if (name === 'win' && here && s.bigDown === here) return true;   // J2 has said it already
      if (name === 'trainStop' && here) {
        if (s.stopped === here) return true;   // game.js asks again when the settlement panel opens: one stop a day
        s.stopped = here;
        if (here.day < s.D.DAYS_TOTAL) bar('J1', here);   // (the last arrival has its own music)
      }
      if (!row || !s.ctx || s.ctx.state !== 'running' || !volume) return false;
      const takes = s.clips.get(stemFor(row));
      if (!takes || !takes.length) return false;
      if (as === 'flame' && s.ev && s.ev.t === 'eqFire' && s.battle && s.flameFor === s.battle && s.battle.time - s.flameAt < T.flameHold) return true;
      const now = s.ctx.currentTime, last = s.last.get(as);
      if (last && now - last.at < s.D.SFX_MIN_GAP) return true;
      const on = (s.voices.get(as) || []).filter(function (t) { return t > now; });
      s.voices.set(as, on);
      if (on.length >= (row.max || T.max)) return true;
      const others = last && takes.length > 1 ? takes.filter(function (b) { return b !== last.buf; }) : takes;
      const buf = others[Math.floor(rnd() * others.length)];
      const src = s.ctx.createBufferSource(), g = s.ctx.createGain();
      const rate = 1 + T.jitter * (rnd() * 2 - 1);
      src.buffer = buf;
      src.playbackRate.value = rate;
      g.gain.value = Math.min(T.cap, gainOf(row, volume) * (1 + T.jitter * (rnd() * 2 - 1)));
      src.connect(g); g.connect(s.ctx.destination);
      src.onended = function () { src.disconnect(); g.disconnect(); };
      src.start();
      on.push(now + buf.duration / rate);
      s.last.set(as, { at: now, buf: buf });
      return true;
    }
    function say(name) { return play(name, s.volume); }

    function hush() {
      if (!s.phrase) return;
      const p = s.phrase;
      s.phrase = null;
      p.src.stop();   // (also one that has not started yet: then it never does)
      if (env.phrase) env.phrase(0, 0);
    }
    function bar(id, battle) {
      const row = s.D.SOUND.phrases[id];
      if (!s.ctx || s.ctx.state !== 'running' || !s.volume || s.quiet) return false;
      const r = file(row.src);
      if (!r || !r.buf) return false;   // not read yet, or unreadable: nothing (the game had no sound here before)
      hush();
      const src = s.ctx.createBufferSource(), g = s.ctx.createGain();
      src.buffer = r.buf;
      g.gain.value = gainOf(row, s.volume);
      src.connect(g); g.connect(s.ctx.destination);
      const p = { id: id, src: src, g: g, battle: battle };
      src.onended = function () { src.disconnect(); g.disconnect(); if (s.phrase === p) s.phrase = null; };
      src.start(s.ctx.currentTime + row.after);
      s.phrase = p;
      if (env.phrase) env.phrase(row.after, r.buf.duration);
      return true;
    }
    function covers(jingle) {
      if (!s.D || !s.volume || s.quiet) return false;
      const id = jingle === 'loss' ? 'J3' : jingle === 'bossEnd' ? 'J2' : jingle === 'win' ? (s.shown && s.bigDown === s.shown ? 'J2' : 'J1') : null;
      const r = id && s.files.get(s.D.SOUND.phrases[id].src);
      return !!(r && r.buf);
    }

    function present(battle, who) {
      return battle.heroId === who || (battle.comps || []).some(function (c) { return s.D.COMP_WHO[c.type] === who; });
    }
    function howl(battle, wave) {
      const H = s.D.SOUND.howl;
      if (s.howls.battle !== battle) s.howls = { battle: battle, n: 0 };
      if (s.howls.n >= H.max) return;
      const n = (battle.spawns || []).filter(function (sp) { return sp.wave === wave && H.types.indexOf(sp.type) >= 0; }).length;
      if (n >= H.at) { s.howls.n++; say('packHowl'); }
    }
    function event(e, battle) {
      s.ev = e; s.battle = battle || null;
      if (!battle || !s.D) return;
      if (s.flameFor !== battle) { s.flameFor = battle; s.flameAt = -9; }
      if (e.t === 'flame') { s.flameAt = battle.time; return; }
      if (!s.volume || s.quiet) return;
      switch (e.t) {
        case 'barricadeHit': say('barricadeHit'); break;
        case 'ignite': if (present(battle, 'ignea')) say('igneaBurn'); break;
        case 'shellMark': say('raiderCannon'); break;
        case 'bossSpawn': { const r = s.D.SOUND.boss[e.boss]; if (r) say(r.come); break; }
        case 'waveWarn': howl(battle, e.wave); break;
        case 'bossDead': if (bar('J2', battle)) s.bigDown = battle; break;
        case 'lose': bar('J3', battle); break;
      }
    }

    function ramp(g, to, sec) {
      const now = s.ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(to, now + sec);
    }
    function drop(name, at) {   // at: false = fade out, true = at once
      const l = s.loops.get(name);
      s.loops.delete(name);
      if (at) { l.g.gain.value = 0; l.src.stop(); return; }
      ramp(l.g, 0, s.D.SOUND.fade);
      l.src.stop(s.ctx.currentTime + s.D.SOUND.fade + 0.05);
    }
    function stopLoops(at) { for (const name of Array.from(s.loops.keys())) drop(name, at); }
    function wanted(view) {
      const T = s.D.SOUND, out = new Set(), b = view.battle;
      if (view.overlay === 'pause' || (view.scene === 'battle' && view.overlay)) return out;
      if (view.scene !== 'battle') { (T.scene[view.scene] || []).forEach(function (n) { out.add(n); }); return out; }
      if (!b) return out;
      const still = b.trip && b.trip.arrived && b.trip.arriveT >= s.D.TRIP.arriveSlowSec * s.D.STOPFEEL.stopAt;
      for (const n of T.zone[b.zone] || T.zone.home) if (!(still && (n === 'trainRoll' || n === 'tunnel'))) out.add(n);
      if (s.flameFor === b && b.time - s.flameAt < T.flameHold) out.add('flameLoop');
      for (const name of Object.keys(T.swarm)) {
        const w = T.swarm[name];
        let n = 0;
        for (const e of b.enemies) if (!e.dead && e.x < T.screenW && w.types.indexOf(e.type) >= 0) n++;
        if (n >= (s.loops.has(name) ? w.at - 1 : w.at) && n > 0) out.add(name);   // (one fewer keeps it: no flutter)
      }
      return out;
    }
    function loops(view, volume) {
      const T = s.D.SOUND, want = wanted(view);
      for (const name of Array.from(s.loops.keys())) if (!want.has(name)) drop(name, false);
      if (s.ctx.state !== 'running') return;
      const under = env.radio && env.radio() ? T.underRadio : 1;
      for (const name of want) {
        const row = T.names[name], target = gainOf(row, volume) * under;
        let l = s.loops.get(name);
        if (!l) {
          const r = file(row.src);
          if (!r || !r.buf) continue;
          const src = s.ctx.createBufferSource(), g = s.ctx.createGain();
          src.buffer = r.buf;
          src.loop = true; src.loopStart = r.f.loopStart; src.loopEnd = r.f.loopEnd;
          g.gain.value = 0;
          src.connect(g); g.connect(s.ctx.destination);
          src.onended = function () { src.disconnect(); g.disconnect(); };
          src.start();
          l = { src: src, g: g, target: 0 };
          s.loops.set(name, l);
        }
        if (l.target !== target) { ramp(l.g, target, T.fade); l.target = target; }
      }
    }

    function press(act) { s.press = { act: act, ui: s.uiCount }; }

    function turned(view) {
      const T = s.D.SOUND, p = s.prev;
      if (!p) return;
      if (p.scene !== view.scene) {
        if (view.scene === 'eve' || p.scene === 'eve') say('door');
        if (view.scene === 'battle') say('whistle');
        if (view.scene === 'battle' && p.overlay === 'route') bar('J4', view.battle);   // setting off from the route map
      } else if (p.overlay !== view.overlay) {
        if (p.overlay === 'settings' && T.windows.indexOf(view.overlay) >= 0) say('close');   // back to the window under it
        else if (view.overlay && T.windows.indexOf(view.overlay) >= 0) say(view.overlay === 'route' ? 'map' : 'open');
        else if (!view.overlay && T.windows.indexOf(p.overlay) >= 0) say('close');
      }
    }
    function foes(view) {
      const T = s.D.SOUND, b = view.battle;
      if (view.scene !== 'battle' || !b) return;
      if (s.foesFor !== b) {
        s.foesFor = b;
        const names = new Set();
        for (const sp of b.spawns || []) {
          if (T.first[sp.type]) names.add(T.first[sp.type]);
          if (T.howl.types.indexOf(sp.type) >= 0) names.add('packHowl');
        }
        const boss = T.boss[b.bossPending || (b.boss && b.boss.type)];
        if (boss) { names.add(boss.come); names.add(boss.hit); }
        if (names.size) prep('foes', Array.from(names, function (n) { return T.names[n].src; }));
      }
      for (const e of b.enemies) {
        const name = T.first[e.type];
        if (!name || e.dead) continue;
        if (!s.asked.has(e)) { s.asked.add(e); prep('foes', [T.names[name].src]); }
        if (!view.overlay && e.x < T.screenW && !s.seen.has(e)) { s.seen.add(e); say(name); }
      }
    }

    function frame(view, volume) {
      s.ev = null;
      const press = s.press;
      s.press = null;
      s.volume = volume || 0; s.quiet = view.speed > 1;
      s.shown = view.scene === 'battle' ? view.battle : null;
      if (!s.ctx || !s.D) return;
      const seen = { scene: view.scene, overlay: view.overlay };
      if (!volume || s.quiet) { stopLoops(true); hush(); s.prev = seen; return; }
      prep('ui');
      if (view.scene === 'eve' || view.scene === 'night' || view.scene === 'battle' || view.overlay === 'route' || view.overlay === 'start') prep('battle');
      if (view.overlay === 'route') file(s.D.SOUND.phrases.J4.src);
      if (s.shown) {
        file(s.D.SOUND.phrases.J1.src); file(s.D.SOUND.phrases.J3.src);
        if (s.shown.bossPending || s.shown.boss) file(s.D.SOUND.phrases.J2.src);
        if (s.phrase && s.phrase.id !== 'J4' && s.phrase.battle !== s.shown) hush();
      }
      turned(view);
      s.prev = seen;
      if (press) {
        const own = s.D.SOUND.press[press.act];
        if (own) say(own);
        else if (s.uiCount === press.ui) say('button');
      }
      foes(view);
      loops(view, volume);
    }

    if (env.doc && env.doc.addEventListener) env.doc.addEventListener('visibilitychange', function () {
      if (env.doc.hidden && s.ctx && s.D) { stopLoops(true); hush(); }   // no frames run while hidden: nothing may go on
    });

    return { setup: setup, prep: prep, play: play, event: event, frame: frame, press: press, covers: covers, gainOf: gainOf, state: s };
  }

  const api = create({
    fetch: function (url) { return root.fetch(url); },
    later: function (fn) {
      if (root.requestIdleCallback) root.requestIdleCallback(fn, { timeout: 300 });
      else root.setTimeout(fn, 0);
    },
    radio: function () { return !!(root.I4RADIO && root.I4RADIO.current()); },
    phrase: function (after, len) { if (root.I4MUSIC && root.I4MUSIC.phrase) root.I4MUSIC.phrase(after, len); },
    doc: root.document,
  });
  api.create = create;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.I4SOUND = api;
})(typeof window !== 'undefined' ? window : globalThis);
