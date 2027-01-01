(function (root) {
  'use strict';

  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midiOf(name) {
    const m = /^([A-G])(#?)(-?\d)$/.exec(name);
    if (!m) throw new Error('bad note ' + name);
    return (Number(m[3]) + 1) * 12 + STEP[m[1]] + (m[2] ? 1 : 0);
  }
  function parseBar(str) {
    const out = [];
    let b = 0;
    for (const tok of String(str || '').split(/\s+/)) {
      if (!tok) continue;
      const k = tok.split(':'), d = Number(k[1]);
      if (k[0] !== 'r') out.push({ b: b, d: d, midi: midiOf(k[0]) });
      b += d;
    }
    return out;
  }

  const songOf = (D, id) => D.MUSIC.songs[id];
  const loopBars = (D, id) => songOf(D, id).chords.length;
  const barSec = (D, id) => 4 * 60 / songOf(D, id).bpm;
  const zoneDef = (D, zone) => D.MUSIC.zones[zone] || D.MUSIC.zones.home;

  function barEvents(D, id, n, layer, zone) {
    const S = songOf(D, id), len = S.chords.length, i = n % len, pass = Math.floor(n / len);
    const ch = D.MUSIC.chords[S.chords[i]], Z = S.zoned ? zoneDef(D, zone) : null, out = [];
    const odd = pass % 2 === 1, breathe = pass % 3 === 2;
    const add = (b, d, midi, inst, vel) => out.push({ b: b, d: d, midi: midi, inst: inst, vel: vel });
    const parts = Z && Z.extra ? S.parts.concat(Z.extra) : S.parts;
    for (const p of parts) {
      if ((p.layer || 0) > layer) continue;
      const vel = p.vel === undefined ? 1 : p.vel, oct = p.oct || 0;
      if (p.p === 'mel') {
        if (breathe && S.breathe && i < 4) continue;   // every third time round the tune waits four bars
        const inst = Z ? Z.lead : odd && p.alt ? p.alt : p.inst, shift = oct + (Z ? Z.oct || 0 : 0);
        for (const e of parseBar(S.mel[i])) {
          add(e.b, e.d, e.midi + shift, inst, vel);
          if (((Z && Z.grace) || (odd && p.grace)) && e.d >= 1.5 && e.b >= 0.25) add(e.b - 0.2, 0.2, e.midi + shift + graceStep(e.midi), inst, vel * 0.45);
        }
      } else if (p.p === 'pad') {
        for (const t of ch.tones) add(0, 4, t + oct, p.inst, vel);
      } else if (p.p === 'bass') {
        for (const h of p.pat) add(h[0], h[1], ch.bass + (h[2] ? 7 : 0) + oct, p.inst, vel);
      } else if (p.p === 'arp') {
        const idx = odd ? p.idx.slice().reverse() : p.idx, up = oct + (Z ? Z.arpOct || 0 : 0);
        p.at.forEach((b, k) => { const j = idx[(k + (pass > 1 ? i : 0)) % idx.length]; add(b, p.len || 0.5, ch.tones[j % 3] + up + (j >= 3 ? 12 : 0), p.inst, vel); });
      } else if (p.p === 'stab') {
        for (const b of p.at) for (const t of ch.tones) add(b, p.len || 0.3, t + oct, p.inst, vel);
      } else if (p.p === 'drum') {
        for (const h of p.at) add(h[0], 0.25, null, p.inst, vel * h[1]);
        if (p.fill && i % 8 === 7) for (const h of p.fill) add(h[0], 0.25, null, p.inst, vel * h[1]);
      } else if (p.p === 'drip') {   // far single drops: the beat walks with the bar number
        if (i % 2 === 1) add((i * 3 + pass) % 4, 0.5, ch.tones[(i + pass) % 3] + 24 + oct, p.inst, vel);
      }
    }
    return out.sort((a, b) => a.b - b.b);
  }
  function graceStep(midi) { const k = midi % 12; return k === 6 || k === 1 ? 1 : 2; }

  function layerLevel(D, prev, count) {
    const at = D.MUSIC.layerAt;
    let up = 0, keep = 0;
    for (let i = 1; i < at.length; i++) { if (count >= at[i]) up = i; if (count >= Math.max(1, at[i] - D.MUSIC.layerDrop)) keep = i; }
    return Math.max(up, Math.min(prev, keep));
  }

  const bossOf = (b) => b.bossPending || (b.boss && b.boss.type) || null;
  function pick(D, v) {
    const M = D.MUSIC, out = { song: null, zone: v.zone || 'home', boss: null, count: 0, duck: v.talk ? M.duck.talk : v.overlay === 'pause' ? M.duck.pause : 1 };
    if (v.speed > 1) return out;   // fast forward is silent, like the sound effects
    const sc = v.scene, b = v.battle;
    if (v.overlay === 'lose') return out;
    if (v.overlay === 'ending') out.song = 'spring';
    else if (sc === 'title') out.song = 'title';
    else if (sc === 'eve') out.song = 'vault';
    else if (sc === 'settle' || sc === 'shop' || sc === 'charm' || sc === 'night') out.song = 'stop';
    else if (sc === 'plant' || (sc === 'battle' && v.final === 'arrive')) out.song = 'spring';   // the arrival talk is still on the battle screen
    else if (sc === 'final') out.song = v.final === 'arrive' ? 'spring' : 'vault';
    else if (sc === 'battle' && b && b.result === 'win') out.song = b.day >= D.DAYS_TOTAL ? 'spring' : 'stop';   // the train stands: the resting song comes
    else if (sc === 'battle' && b && !b.result && !(b.trip && b.trip.arrived)) {   // (arrived: nothing, while the train slows down)
      const boss = !!(b.boss && !b.boss.dead);
      out.song = boss || eliteUp(b) ? 'boss' : 'battle';   // 강한 적도 보스 곡 (전용 곡 없는 적의 곡)
      if (boss) out.boss = bossOf(b);
      for (const e of b.enemies || []) if (!e.dead && e.x > -20 && e.x < M.screenW + 20) out.count++;
    }
    return out;
  }

  function rand(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  let numbers = null;
  function noiseOf(D, rate) {
    if (numbers && numbers.rate === rate) return numbers;
    const M = D.MUSIC, r = rand(41), noise = new Float32Array(rate), ir = [];
    for (let i = 0; i < noise.length; i++) noise[i] = r() * 2 - 1;
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(Math.floor(rate * M.reverb.sec));
      let lp = 0;
      for (let i = 0; i < d.length; i++) { lp += 0.35 * (r() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - i / d.length, M.reverb.fall); }
      ir.push(d);
    }
    return numbers = { rate, noise, ir };
  }
  function createEngine(ctx, D, dest) {
    const M = D.MUSIC, voices = [];
    const rate = ctx.sampleRate, N = noiseOf(D, rate);
    const noise = ctx.createBuffer(1, rate, rate);
    noise.getChannelData(0).set(N.noise);
    const ir = ctx.createBuffer(2, N.ir[0].length, rate);
    for (let c = 0; c < 2; c++) ir.getChannelData(c).set(N.ir[c]);
    const out = ctx.createGain(), duck = ctx.createGain(), vol = ctx.createGain(), conv = ctx.createConvolver();
    conv.buffer = ir;
    conv.connect(out);
    out.connect(duck); duck.connect(vol); vol.connect(dest || ctx.destination);
    let noiseAt = 0;

    function env(g, t, peak, a, decay, sus, hold, rel) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setTargetAtTime(peak * sus, t + a, Math.max(0.01, decay / 3));
      g.gain.setTargetAtTime(0, t + Math.max(a, hold), Math.max(0.01, rel / 4));
      return t + Math.max(a, hold) + rel;
    }
    function filter(type, freq, q) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; return f; }

    function play(dest2, ev, t, dur) {
      const I = M.inst[ev.inst], nodes = [], g = ctx.createGain(), peak = I.gain * ev.vel;
      let end;
      const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); nodes.push(o); return o; };
      if (I.kind === 'noise') {
        const src = ctx.createBufferSource(), f = filter(I.filter, I.freq, I.q);
        src.buffer = noise; src.loop = true; nodes.push(src);
        src.connect(f); f.connect(g);
        end = env(g, t, peak, I.a, I.d, I.s || 0, I.long ? dur : I.a + I.d, I.r);
        noiseAt = (noiseAt + 0.137) % 1;
        src.start(t, noiseAt); src.stop(end);
      } else if (I.kind === 'kick') {
        const o = osc('sine', I.f0);
        o.frequency.exponentialRampToValueAtTime(I.f1, t + I.len * 0.7);
        o.connect(g);
        end = env(g, t, peak, 0.004, I.len, 0, I.len * 0.4, I.len * 0.6);
      } else {
        const hz = 440 * Math.pow(2, (ev.midi - 69) / 12), lp = filter('lowpass', I.cut, 0.5);
        lp.connect(g);
        for (const w of I.wave) {
          const o = osc(w[0], hz * w[1]), og = ctx.createGain();
          if (w[3]) o.detune.value = w[3];
          og.gain.value = w[2]; o.connect(og); og.connect(lp);
          if (I.vib) { const l = osc('sine', I.vib[0]), lg = ctx.createGain(); lg.gain.value = I.vib[1]; l.connect(lg); lg.connect(o.detune); }
        }
        if (I.fm) {   // a bell: one sine shakes the first partial, fading fast
          const m = osc('sine', hz * I.fm[0]), mg = ctx.createGain();
          mg.gain.setValueAtTime(hz * I.fm[1], t); mg.gain.setTargetAtTime(0, t, I.fm[2]);
          m.connect(mg); mg.connect(nodes[0].frequency);
        }
        end = env(g, t, peak, I.a, I.d, I.s, dur, I.r);
      }
      g.connect(dest2);
      if (I.kind !== 'noise') for (const n of nodes) { n.start(t); n.stop(end); }
      nodes[0].onended = () => { g.disconnect(); for (const n of nodes) n.disconnect(); };
      return end;
    }

    function room(t) {
      for (let i = voices.length - 1; i >= 0; i--) if (voices[i] <= t) voices.splice(i, 1);
      return voices.length < M.voices;
    }

    function song(id, zone, t0, fadeIn) {
      const S = songOf(D, id), g = ctx.createGain(), send = ctx.createGain(), Z = S.zoned ? zoneDef(D, zone) : null;
      send.gain.value = Z && Z.rev !== undefined ? Z.rev : S.rev;
      const level = S.gain * (Z && Z.gain !== undefined ? Z.gain : 1);   // some lands sound louder by themselves
      g.gain.setValueAtTime(fadeIn ? 0 : level, t0);
      if (fadeIn) g.gain.linearRampToValueAtTime(level, t0 + fadeIn);
      g.connect(out); g.connect(send); send.connect(conv);
      return { id: id, zone: zone, gain: g, send: send, bar: 0, next: t0, played: 0, done: false };
    }

    function schedule(s, until, layer) {
      const S = songOf(D, s.id), beat = 60 / S.bpm;
      while (!s.done && s.next < until) {
        for (const ev of barEvents(D, s.id, s.bar, layer, s.zone)) {
          if (S.beats !== undefined && s.bar * 4 + ev.b >= S.beats) continue;
          const t = s.next + ev.b * beat;
          if (!room(t)) continue;
          let d = ev.d * beat;
          if (S.beats !== undefined) d = Math.min(d, (S.beats - s.bar * 4 - ev.b) * beat);
          voices.push(play(s.gain, ev, t, d));
          s.played++;
        }
        s.bar++;
        s.next += 4 * beat;
        if (S.once && s.bar >= S.chords.length) s.done = true;
      }
    }

    function fadeOut(s, t, sec) {
      s.done = true;
      s.gain.gain.cancelScheduledValues(t);
      s.gain.gain.setValueAtTime(s.gain.gain.value, t);
      s.gain.gain.linearRampToValueAtTime(0, t + sec);
    }

    return { song: song, schedule: schedule, fadeOut: fadeOut, play: play, vol: vol, duck: duck, voices: voices };
  }

  function fileOf(D, song, zone, boss) {
    const F = D.MUSIC.files;
    if (!F || !song) return null;
    return (song === 'battle' ? F.zone[zone] || F.zone.home : (song === 'boss' && F.boss[boss]) || F.song[song]) || null;
  }
  function nextOf(D, v, name) {
    const F = D.MUSIC.files;
    const b = v.scene === 'battle' ? v.battle : null;
    if (b && b.kind === 'elite' && !b.result) {
      const land = F.zone[v.zone] || F.zone.home;
      if (name === F.song.boss) return land;
      if (name === land) return F.song.boss;
    }
    if (b && b.bossPending) return fileOf(D, 'boss', v.zone, bossOf(b));
    if (b && b.boss && name === fileOf(D, 'boss', v.zone, bossOf(b))) return F.zone[v.zone] || F.zone.home;   // the land's song comes back when the big one falls
    if (b && !b.result && b.day >= D.DAYS_TOTAL) return F.song.spring;
    if (name === F.song.title) return F.song.vault;
    if (name === F.song.spring) return F.song.title;
    if (name === F.song.stop) return F.zone[v.next] || F.zone.home;   // v.next: the land of the next day
    return F.song.stop;
  }

  const live = { ctx: null, eng: null, cur: null, old: null, jing: null, want: '', since: 0, layer: 0, boomUntil: 0, boomAt: -99, holdUntil: 0, duckTo: 1, volTo: 0, seen: null, files: {}, resume: null };

  const canFiles = (D) => !!(D.MUSIC.files && live.ctx.decodeAudioData && root.fetch);
  const entry = (name) => live.files[name] || (live.files[name] = { data: null, buf: null, busy: false, failed: false });

  function load(D, name) {
    const f = entry(name);
    if (f.failed || f.busy || f.buf) return;
    f.busy = true;
    const fail = () => { f.busy = false; f.failed = true; };
    try {
      if (!f.data) {
        root.fetch(D.MUSIC.files.list[name].src)
          .then((r) => { if (!r.ok) throw new Error('not found'); return r.arrayBuffer(); })
          .then((data) => { f.data = data; f.busy = false; }, fail);
      } else {
        live.ctx.decodeAudioData(f.data.slice(0)).then((buf) => { f.buf = buf; f.busy = false; }, fail);   // a copy: decoding empties what it is given
      }
    } catch (e) { fail(); }
  }
  function trim(a, b) {
    for (const n in live.files) if (n !== a && n !== b) live.files[n].buf = null;
  }

  function unlock(D) {
    try {
      if (!live.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        live.ctx = new AC();
        live.eng = createEngine(live.ctx, D);
        live.eng.vol.gain.value = 0;
        const doc = root.document;
        if (doc) doc.addEventListener('visibilitychange', function () {
          try { if (doc.hidden) live.ctx.suspend(); else live.ctx.resume(); } catch (e) { /* audio is optional */ }
        });
      }
      if (live.ctx.state === 'suspended' && !(root.document && root.document.hidden)) live.ctx.resume();
    } catch (e) { live.ctx = null; live.eng = null; /* no audio here: the game goes on without it */ }
  }

  function cut(o) {
    if (o) { o.s.gain.disconnect(); if (o.s.send) o.s.send.disconnect(); if (o.s.src) o.s.src.disconnect(); }
    return null;
  }
  function drop(sec) {
    if (!live.cur) return;
    const now = live.ctx.currentTime;
    live.eng.fadeOut(live.cur, now, sec);
    if (live.cur.src) live.cur.src.stop(now + sec + 0.05);
    live.old = cut(live.old);
    live.old = { s: live.cur, at: now + sec + 0.1 };
    live.cur = null;
  }
  function start(D, id, zone) {
    drop(D.MUSIC.fade);
    live.cur = id ? live.eng.song(id, zone, live.ctx.currentTime + 0.05, D.MUSIC.fade) : null;
  }
  function posOf(D, s, now) {
    const row = D.MUSIC.files.list[s.id];
    let p = s.offset + Math.max(0, now - s.at);
    if (!row.once && p >= row.loopEnd) p = row.loopStart + (p - row.loopStart) % (row.loopEnd - row.loopStart);
    return p;
  }
  function startFile(D, name) {
    const F = D.MUSIC.files, row = F.list[name], ctx = live.ctx, now = ctx.currentTime, r = live.resume;
    const back = !!r && r.name === name && now - r.at <= F.resume;
    live.resume = null;
    drop(row.fadeIn || D.MUSIC.fade);
    const src = ctx.createBufferSource(), g = ctx.createGain(), offset = back ? r.pos : row.skipIn ? row.loopStart : 0;
    src.buffer = entry(name).buf;
    if (!row.once) { src.loop = true; src.loopStart = row.loopStart; src.loopEnd = row.loopEnd; }
    g.gain.setValueAtTime(back ? 0 : row.gain, now);
    if (back) g.gain.linearRampToValueAtTime(row.gain, now + 0.2);
    src.connect(g); g.connect(live.eng.duck);
    src.start(now, offset);
    live.cur = { id: name, zone: '', file: true, gain: g, send: null, src: src, at: now, offset: offset, done: false };
  }
  function sting(D, id) {
    const S = D.MUSIC.songs[id], now = live.ctx.currentTime;
    drop(0.3);
    live.jing = cut(live.jing);
    const s = live.eng.song(id, 'home', now + 0.05, 0);
    live.eng.schedule(s, Infinity, 0);
    live.holdUntil = now + S.beats * 60 / S.bpm;
    live.jing = { s: s, at: live.holdUntil + 1.5 };
  }

  function eliteUp(b) { return (b.enemies || []).some(function (e) { return !e.dead && e.introTo != null; }); }

  function watch(D, v) {
    const b = v.scene === 'battle' ? v.battle : null;
    if (!b) { live.seen = null; return null; }
    const boss = !!(b.boss && !b.boss.dead) || eliteUp(b), arrived = !!(b.trip && b.trip.arrived), was = live.seen;
    live.seen = { b: b, boss: boss, arrived: arrived, result: b.result || null };
    if (!was || was.b !== b) return 'start';
    if (b.result && !was.result) return b.result === 'lose' ? 'loss' : 'win';
    if (arrived && !was.arrived) return 'arrive';
    return was.boss && !boss && !b.result ? 'bossEnd' : null;
  }
  function slow(rate, sec) {
    const p = live.cur && live.cur.src && live.cur.src.playbackRate, now = live.ctx.currentTime;
    if (!p) return;
    p.setValueAtTime(1, now);
    p.linearRampToValueAtTime(rate, now + sec);
  }
  function mark(D, moment) {
    const K = D.MUSIC.moments, now = live.ctx.currentTime;
    if (moment === 'arrive') { drop(K.arriveOut); live.holdUntil = now + K.arriveOut; }
    else if (!canFiles(D)) { if (D.MUSIC.songs[moment]) sting(D, moment); }
    else if (moment === 'bossEnd') { drop(K.bossOut); live.holdUntil = now + K.bossOut + K.bossGap; }
    else if (moment === 'loss') { slow(K.loseRate, K.loseSec); drop(K.loseSec); live.holdUntil = now + K.loseSec; }
  }

  function frame(D, v, level) {
    if (!live.ctx) return;
    try {
      const M = D.MUSIC, ctx = live.ctx, eng = live.eng;
      if (ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (live.old && live.old.at <= now) live.old = cut(live.old);
      if (live.jing && live.jing.at <= now) live.jing = cut(live.jing);
      const moment = watch(D, v), st = pick(D, v);
      const volTo = level > 0 ? M.volume * level / M.levelNow : 0;
      if (volTo !== live.volTo) { live.volTo = volTo; eng.vol.gain.setTargetAtTime(volTo, now, 0.08); }
      const duckTo = Math.min(st.duck, now < live.boomUntil ? M.duck.boom : 1);
      if (duckTo !== live.duckTo) { live.duckTo = duckTo; eng.duck.gain.setTargetAtTime(duckTo, now, 0.12); }
      if (moment) live.resume = null;   // after any of these the next track starts from its beginning
      if (!volTo || v.speed > 1) {   // silent: nothing is fetched or decoded either
        if (live.cur && live.cur.file) live.resume = { name: live.cur.id, pos: posOf(D, live.cur, now), at: now };
        drop(0.2); live.jing = cut(live.jing);
        live.want = ''; live.holdUntil = 0;
        return;
      }
      if (moment) mark(D, moment);
      live.layer = st.song === 'battle' ? layerLevel(D, live.layer, st.count) : 0;
      const zone = st.song && M.songs[st.song].zoned ? st.zone : 'home';
      const files = canFiles(D), name = files ? fileOf(D, st.song, st.zone, st.boss) : null;
      const file = name && !entry(name).failed ? name : null;   // no file, or one that cannot be read: the code song
      const want = file ? 'f:' + file : st.song ? st.song + ':' + zone : '';
      if (want !== live.want) { live.want = want; live.since = now; }
      const cur = live.cur, have = !cur ? '' : cur.file ? 'f:' + cur.id : cur.id + ':' + cur.zone;
      const steady = now - live.since >= M.debounce;
      if (want !== have && now >= live.holdUntil && steady) {
        if (!file) start(D, st.song, zone);
        else if (entry(file).buf) startFile(D, file);   // until it is decoded the old track goes on
      }
      if (files) {
        const playing = live.cur && live.cur.file ? live.cur.id : null;
        const ahead = want !== have ? file : playing ? nextOf(D, v, playing) : null;
        if (ahead && steady && !entry(ahead).failed) load(D, ahead);
        if (playing || ahead) trim(playing, ahead);   // a silent moment (a result, a jingle) keeps what was decoded ahead
      }
      const s = live.cur;
      if (s && !s.file) {
        if (s.next < now) s.next = now + 0.05;   // after a long stall: go on from here, do not pile up the missed bars
        eng.schedule(s, now + M.lookahead, live.layer);
      }
    } catch (e) { /* audio is optional */ }
  }

  function heard(D, name) {
    const K = D.MUSIC.duck;
    if (!live.ctx || K.sounds.indexOf(name) < 0) return;
    const now = live.ctx.currentTime;
    if (now - live.boomAt >= K.boomQuiet) live.boomUntil = now + K.boomSec;
    live.boomAt = now;
  }

  const api = {
    midiOf: midiOf, parseBar: parseBar, barEvents: barEvents, loopBars: loopBars, barSec: barSec, layerLevel: layerLevel,
    pick: pick, fileOf: fileOf, nextOf: nextOf, createEngine: createEngine, prepare: function (D) { noiseOf(D, 48000); }, unlock: unlock, frame: frame, heard: heard, live: live,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.I4MUSIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
