(function (root) {
  'use strict';
  const S3 = {};

  S3.layout = function (order, room, gap) {
    const cars = [], byId = {};
    let x = 0;
    for (let i = 0; i < order.length; i++) {
      const id = order[i], r = room(id);
      const c = { id: id, x0: x, w: r.w, floorY: r.floorY, useX: r.useX, x1: x + r.w };
      cars.push(c); byId[id] = c;
      x += r.w + gap;
    }
    return { cars: cars, byId: byId, total: x - gap };
  };
  S3.useX = function (lay, id) { const c = lay.byId[id]; return c ? c.x0 + c.useX : undefined; };
  S3.carAt = function (lay, x) {
    for (const c of lay.cars) if (x >= c.x0 && x <= c.x1) return c;
    return null;
  };
  S3.walkSeconds = function (lay, speed) { return lay.total / speed; };
  S3.nearest = function (objs, x, range) {
    let best = null, bd = range;
    for (const o of objs) { const d = Math.abs(o.x - x); if (d <= bd) { best = o; bd = d; } }
    return best;
  };
  S3.camTarget = function (heroX, viewW, worldW) { return Math.max(0, Math.min(heroX - viewW / 2, worldW - viewW)); };
  S3.camStep = function (cam, target, dt, rate) { const k = 1 - Math.exp(-rate * dt); return cam + (target - cam) * k; };
  S3.beside = function (px, from, lo, hi, avoid, gap) {
    const first = from <= px ? -1 : 1;
    let best = null;
    for (const side of [first, -first]) {
      const x = px + side * gap;
      let bad = x < lo || x > hi ? 100 : 0;
      for (const a of avoid) if (Math.abs(x - a.x) < a.r) bad++;
      if (!best || bad < best.bad) best = { x: x, bad: bad };
    }
    return Math.max(lo, Math.min(hi, best.x));
  };

  S3.waveRibbon = function (bossBanner, climbT) { return !bossBanner && !(climbT > 0); };

  S3.bandFaceSy = function (face, h) { return face ? Math.max(0, face[1] + face[3] + 8 - h) : 0; };

  S3.lineFor = function (line, who) {
    if (who === 'hordea') return line.text;
    return (line.by && line.by[who]) || line.plain || line.text;
  };
  S3.makeTalk = function (id, lines) {
    return { id: id, lines: lines, i: 0, chars: 0, lineT: 0, done: false, finished: false, skipped: false, exprChangeT: -1, lastExpr: lines.length ? lines[0].expr : 'neutral' };
  };
  S3.talkLine = function (t) { return t.lines[Math.min(t.i, t.lines.length - 1)]; };
  S3.talkTick = function (t, dt, cps) {
    if (t.finished) return;
    const ln = S3.talkLine(t);
    t.lineT += dt;
    if (!t.done) {
      t.chars = Math.min(ln.text.length, t.chars + cps * dt);
      if (t.chars >= ln.text.length) t.done = true;
    }
  };
  S3.talkShown = function (t) { return S3.talkLine(t).text.slice(0, Math.floor(t.chars)); };
  S3.talkWrap = function (text, maxW, measure) {
    const out = [];
    let at = 0;
    text.split('\n').forEach(function (para) {
      const words = [];
      const re = /[^ ]+/g;
      let m;
      while ((m = re.exec(para))) {
        let from = m.index;
        while (from < m.index + m[0].length) {
          let to = m.index + m[0].length;
          while (to > from + 1 && measure(para.slice(from, to)) > maxW) to--;
          words.push([from, to]); from = to;
        }
      }
      const width = function (i, j) { return measure(para.slice(words[i][0], words[j - 1][1])); };
      const n = words.length;
      let k = 0;
      for (let i = 0; i < n; k++) { let j = i + 1; while (j < n && width(i, j + 1) <= maxW) j++; i = j; }
      if (k > 1) {
        const even = width(0, n) / k, stop = maxW * 0.35, comma = maxW * 0.2;
        const best = [{ cost: 0, cut: [] }];   // best[i] = the cheapest way to set the first i words
        for (let line = 1; line <= k; line++) {
          const next = [];
          for (let j = line; j <= n; j++) for (let i = line - 1; i < j; i++) {
            if (!best[i] || width(i, j) > maxW) continue;
            const end = para.charAt(words[j - 1][1] - 1);
            let cost = best[i].cost + Math.pow(width(i, j) - even, 2);
            if (j < n && '.?!…'.indexOf(end) >= 0) cost -= stop * stop / 2;
            else if (j < n && end === ',') cost -= comma * comma / 2;
            if (j === n && j - i === 1) cost += maxW * maxW / 4;   // a lone word on the last line
            if (!next[j] || cost < next[j].cost) next[j] = { cost: cost, cut: best[i].cut.concat([[i, j]]) };
          }
          best.length = 0; next.forEach(function (v, j) { best[j] = v; });
        }
        best[n].cut.forEach(function (c) { out.push([at + words[c[0]][0], at + words[c[1] - 1][1]]); });
      } else out.push(n ? [at + words[0][0], at + words[n - 1][1]] : [at, at]);
      at += para.length + 1;
    });
    return out;
  };
  S3.talkAdvance = function (t) {
    if (t.finished) return 'end';
    if (!t.done) { t.chars = S3.talkLine(t).text.length; t.done = true; return 'full'; }
    if (t.i >= t.lines.length - 1) { t.finished = true; return 'end'; }
    t.i++; t.chars = 0; t.done = false; t.lineT = 0;
    const e = S3.talkLine(t).expr || 'neutral';
    if (e !== t.lastExpr) { t.lastExpr = e; t.exprChangeT = 0; }
    return 'next';
  };
  S3.talkSkip = function (t) { t.finished = true; t.skipped = true; return 'end'; };
  S3.talkCast = function (t) {
    const who = new Set(t.lines.map(function (l) { return l.who; }));
    const cur = S3.talkLine(t).who;
    const out = { speaker: cur, listener: null };
    if (who.size > 1) {
      for (let k = t.i - 1; k >= 0 && !out.listener; k--) if (t.lines[k].who !== cur) out.listener = t.lines[k].who;
      if (!out.listener) for (const l of t.lines) if (l.who !== cur) { out.listener = l.who; break; }
    }
    return out;
  };
  S3.talkSide = function (who, other, me) {
    const right = me && (who === me || other === me) ? me : 'hordea';
    const home = function (w) { return w === right ? 'right' : 'left'; };
    if (other && home(other) === home(who)) return who < other ? 'left' : 'right';
    return home(who);
  };
  S3.EXPRS = ['neutral', 'smile', 'surprise', 'worry', 'gritted', 'soft'];   // smile = a big laugh, soft = a faint smile
  S3.exprOf = function (e) { return S3.EXPRS.indexOf(e) >= 0 ? e : 'neutral'; };
  S3.BUST = { cell: 256, cols: 3, rows: 2 };
  S3.bustCell = function (e) { const i = Math.max(0, S3.EXPRS.indexOf(e)); return { sx: (i % S3.BUST.cols) * S3.BUST.cell, sy: Math.floor(i / S3.BUST.cols) * S3.BUST.cell }; };
  S3.patchExpr = function (e) { return e === 'soft' ? 'smile' : e; };
  S3.pickChat = function (pool, last, rnd) {
    if (!pool || !pool.length) return null;
    if (pool.length === 1) return pool[0];
    let k = Math.floor(rnd() * pool.length);
    if (pool[k] === last) k = (k + 1 + Math.floor(rnd() * (pool.length - 1))) % pool.length;
    return pool[k];
  };

  S3.makeLimiter = function (cfg) { return { cfg: cfg, last: -999, byType: {}, once: {} }; };
  S3.limiterReset = function (L) { L.last = -999; L.byType = {}; L.once = {}; };
  S3.limiterOffer = function (L, type, now, blocked, onceKey) {
    if (blocked) return false;
    if (now - L.last < L.cfg.gap) return false;
    const cool = L.cfg.cool[type] || 0;
    if (L.byType[type] !== undefined && now - L.byType[type] < cool) return false;
    if (onceKey) { if (L.once[onceKey]) return false; L.once[onceKey] = true; }
    L.last = now; L.byType[type] = now;
    return true;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = S3;
  else root.I4S3 = S3;
})(typeof window !== 'undefined' ? window : globalThis);
