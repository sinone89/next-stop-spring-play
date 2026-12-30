(function (root) {
  'use strict';
  const D = root.I4DATA, C = root.I4CORE, SKILL = root.I4SKILL;
  const TAU = Math.PI * 2, DARK = 'rgba(10,8,12,0.88)';
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const rnd = function (i, n) { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const rgb = function (c, a) { return 'rgba(' + c + ',' + clamp(a, 0, 1).toFixed(3) + ')'; };

  if (root.I4MARKVIEW) Object.assign(root.I4MARKVIEW.ICON, { ignea: 'oil', natans: 'piercer' });

  function blob(c, x, y, r, color, seed) {
    const u = 3, n = Math.max(1, Math.round(r / u)), x0 = Math.round(x / u), y0 = Math.round(y / u);
    c.fillStyle = color;
    for (let j = -n; j <= n; j++) {
      const half = Math.sqrt(n * n - j * j);
      const l = Math.max(0, Math.round(half + (rnd(j, seed) - 0.5) * 2)), rr = Math.max(0, Math.round(half + (rnd(j, seed + 9) - 0.5) * 2));
      c.fillRect((x0 - l) * u, (y0 + j) * u, (l + rr + 1) * u, u);
    }
  }
  function star(c, x, y, r, color, seed) {
    const u = 3, n = Math.round(r / u), x0 = Math.round(x / u), y0 = Math.round(y / u), rays = [];
    for (let k = 0; k < 11; k++) rays.push({ a: (k + rnd(k, seed) * 0.7) * TAU / 11 - Math.PI, len: 0.62 + rnd(k, seed + 1) * 0.5 });
    c.fillStyle = color;
    for (let j = -n; j <= n; j++) for (let i = -Math.ceil(n * 1.2); i <= Math.ceil(n * 1.2); i++) {
      const ang = Math.atan2(j, i), d = Math.hypot(i, j) / Math.max(1, n);
      let reach = 0.34 + rnd(Math.floor(ang * 7), seed + 2) * 0.1;
      for (const ray of rays) {
        let off = Math.abs(ang - ray.a);
        if (off > Math.PI) off = TAU - off;
        const k = 1 - off / 0.2;
        if (k > 0) reach = Math.max(reach, 0.34 + (ray.len - 0.34) * k * k);
      }
      if (d <= reach) c.fillRect((x0 + i) * u, (y0 + j) * u, u, u);
    }
  }
  const SMOKE = ['44,36,38', '82,70,68', '128,112,104'];
  const DUST = ['92,70,48', '146,116,80', '196,170,124'];
  function puff(c, x, y, r, age, seed, tones, alpha) {
    if (age < 0 || age >= 1) return;
    const a = (1 - age) * (age < 0.15 ? age / 0.15 : 1) * (alpha || 1), rr = r * (0.55 + age * 0.9);
    const px = x + age * 46, py = y - age * 30;
    blob(c, px, py, rr, rgb(tones[0], a * 0.75), seed);
    blob(c, px + rr * 0.22, py - rr * 0.22, rr * 0.7, rgb(tones[1], a * 0.8), seed + 3);
    blob(c, px + rr * 0.34, py - rr * 0.42, rr * 0.36, rgb(tones[2], a * 0.8), seed + 5);
  }
  function spark(c, x, y, p, reach, colors, seed) {
    if (p < 0 || p >= 1) return;
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + rnd(i, seed) * 0.5, d = reach * (0.35 + 0.65 * Math.sqrt(p)) * (0.6 + 0.6 * rnd(i, seed + 1));
      const s = p < 0.5 ? 4 : 2, px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d + 30 * p * p);
      c.fillStyle = DARK; c.fillRect(px - s / 2 - 1, py - s / 2 - 1, s + 2, s + 2);
      c.fillStyle = colors[i % colors.length]; c.fillRect(px - s / 2, py - s / 2, s, s);
    }
  }
  function stroke(c, color, width, pts) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    else c.lineTo(pts[2], pts[3]);
    c.stroke();
  }
  const SOFT = { smoke: SMOKE, dust: DUST, fire: ['150,40,24', '238,118,38', '255,214,92'] };
  const SIZES = [3, 5, 7, 10, 13, 17], puffs = new Map();
  const vnoise = function (x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const h = function (i, j) { return rnd(i * 7 + seed, j * 13 + seed * 3); };
    const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * fx, b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * fx;
    return a + (b - a) * fy;
  };
  function puffSprite(kind, r, v) {
    const key = kind + r + '/' + v;
    let cv = puffs.get(key);
    if (cv) return cv;
    const n = r * 2 + 1, tones = SOFT[kind], seed = v * 17 + r;
    const unit = kind === 'dust' ? 2 : 3;
    cv = document.createElement('canvas'); cv.width = cv.height = n * unit;
    const g = cv.getContext('2d');
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = (i - r) / (r + 0.3), dy = (j - r) / (r + 0.3);
      const dens = 1 - Math.hypot(dx, dy) + (vnoise(i / 2.3, j / 2.3, seed) - 0.5) * 1.1;
      if (dens < 0.06 || (dens < 0.2 && (i + j) % 2)) continue;
      const lit = kind === 'fire' ? (dens - 0.5) * 1.8 + (vnoise(i / 1.7, j / 1.7, seed + 5) - 0.5) : -dx * 0.35 - dy * 0.75 + (vnoise(i / 1.8, j / 1.8, seed + 5) - 0.5) * 1.3;
      g.fillStyle = rgb(tones[lit > 0.3 ? 2 : lit > -0.15 ? 1 : 0], dens > 0.45 ? 0.96 : dens > 0.22 ? 0.72 : 0.45);
      g.fillRect(i * unit, j * unit, unit, unit);
    }
    puffs.set(key, cv);
    return cv;
  }
  function soft(c, kind, x, y, rad, a, v) {
    if (a <= 0.02) return;
    const unit = kind === 'dust' ? 2 : 3, want = rad / unit;
    let r = SIZES[0];
    for (const z of SIZES) if (Math.abs(z - want) < Math.abs(r - want)) r = z;
    const cv = puffSprite(kind, r, v & 3), half = cv.width / 2;
    c.globalAlpha = clamp(a, 0, 1);
    c.drawImage(cv, Math.round((x - half) / unit) * unit, Math.round((y - half) / unit) * unit);
    c.globalAlpha = 1;
  }
  function chip(c, x, y, w, h, color) {
    c.fillStyle = DARK; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, w + 2, h + 2);
    c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h);
  }

  const FRAMES = 16, drums = new Map(), bodies = new Map(), DEPTH = 17, INK = '#11141c';
  function drumBody(r) {
    let cv = bodies.get(r);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = r * 2 + 2 + DEPTH; cv.height = r * 2 + 2 + DEPTH;
    const g = cv.getContext('2d'), mx = r + 1, my = r + 1 + DEPTH;
    const inside = function (i, j, k) { return Math.hypot(i + 0.5 - mx - k, j + 0.5 - my + k * 0.45) <= r + 0.5; };
    for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) {
      let at = -1;
      for (let k = 0; k <= DEPTH; k++) if (inside(i, j, k)) { at = k; break; }
      if (at < 0) continue;
      const edge = !(inside(i - 1, j, at) && inside(i + 1, j, at) && inside(i, j - 1, at) && inside(i, j + 1, at)) && (at === DEPTH || at === 0);
      const light = (my - at * 0.45 - j) / r;   // 위가 밝다
      const rib = (at >= 4 && at <= 5) || (at >= 12 && at <= 13), under = at === 6 || at === 14;
      let col = rib ? (light > 0.5 ? '#d04436' : light > -0.2 ? '#a62c30' : '#681c24') : under ? (light > 0.3 ? '#681c24' : '#44141e')
        : light > 0.55 ? '#b22e2e' : light > 0.25 ? '#a0292d' : light > -0.1 ? '#8e242a' : light > -0.35 ? '#7c2027' : light > -0.6 ? '#681c24' : '#561820';
      const rust = rnd(i >> 2, (j >> 1) + 3);
      if (!rib && rust > 0.85) col = light > 0.2 ? '#8a4a26' : light > -0.4 ? '#6f3a22' : '#4a2418';
      if (edge) col = INK;
      g.fillStyle = col; g.fillRect(i, j, 1, 1);
    }
    bodies.set(r, cv);
    return cv;
  }
  function drumFrames(r) {
    let list = drums.get(r);
    if (list) return list;
    list = [];
    const size = r * 2 + 2, mid = r + 1;
    for (let f = 0; f < FRAMES; f++) {
      const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
      const g = cv.getContext('2d'), th = f * TAU / FRAMES, cs = Math.cos(th), sn = Math.sin(th);
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const dx = i + 0.5 - mid, dy = j + 0.5 - mid, d = Math.hypot(dx, dy);
        if (d > r + 0.5) continue;
        const u = dx * cs + dy * sn, v = -dx * sn + dy * cs;   // 통에 붙은 좌표
        const light = -(dx + dy) / (r * 1.42), grain = rnd(Math.round(u / 3), Math.round(v / 3));
        let col;
        if (d > r - 1.5) col = INK;
        else if (d > r - 4.5) {   // 말린 테: 칠이 벗겨진 곳은 쇠가 보인다
          col = grain > 0.8 ? (light > 0.2 ? '#627083' : light > -0.4 ? '#4a576a' : '#374152') : light > 0.5 ? '#d04436' : light > 0 ? '#a62c30' : light > -0.5 ? '#8e242a' : '#561820';
        } else if (d > r - 6) col = '#44141e';
        else {
          col = light > 0.55 ? '#a62c30' : light > 0.35 ? '#9c2a2c' : light > 0.15 ? '#94272b' : light > -0.05 ? '#8e242a' : light > -0.25 ? '#842128' : light > -0.45 ? '#7a1e26' : light > -0.7 ? '#681c24' : '#5e1a22';
          if (Math.abs(d - r * 0.66) < 1) col = light > 0 ? '#561820' : '#9c2a2c';   // 뚜껑의 둥근 골
          if (grain > 0.86) col = grain > 0.95 ? '#4a2418' : light > -0.2 ? '#8a4a26' : '#6f3a22';   // 녹
          const dent = Math.hypot((u + r * 0.36) / 1.5, v - r * 0.38);   // 찌그러진 자국
          if (dent < 4.6) col = v > r * 0.38 + 2 ? '#d04436' : dent < 3 ? '#561820' : '#681c24';
          if (Math.abs(u - v * 0.4 - r * 0.46) < 0.8 && v > -r * 0.3 && v < r * 0.3) col = light > 0 ? '#ea6c4e' : '#b22e2e';   // 긁힌 자국
          if (Math.abs(u) + Math.abs(v) < r * 0.24) col = grain > 0.8 ? '#8a4a26' : light > -0.2 && grain < 0.5 ? '#bcc539' : '#809c2e';
          const k = Math.hypot(u, v + r * 0.54);   // 마개
          if (k <= 3.8) col = k > 2.4 ? INK : light > 0 ? '#7e8d9f' : '#4a576a';
        }
        g.fillStyle = col; g.fillRect(i, j, 1, 1);
      }
      list.push(cv);
    }
    drums.set(r, list);
    return list;
  }
  function cells(gd, lo, hi, step, seed, jit, fn) {
    for (let k = Math.floor((lo - gd - jit) / step), end = Math.ceil((hi - gd) / step); k <= end; k++) {
      const id = (k % 4096 + 4096) % 4096, x = k * step + rnd(id, seed) * jit + gd;
      if (x >= lo && x < hi) fn(x, id);
    }
  }
  function fxPour(c, q, b, o) {
    const F = root.I4FIRE, y = D.FIELD.groundY, cut = clamp((q.t - q.burn) / 0.22, 0, 1);
    if (cut >= 1) return;
    const x0 = D.FIELD.carRightX + 4, y0 = D.FIELD.deckY + 14, grow = clamp(q.t / 0.14, 0, 1);   // 칸 끝 발판 바로 밑
    const at = function (p) { return [x0 + 16 * p * p + Math.sin(b.time * 23 + p * 9) * 1.6 * p, y0 + (y + 8 - y0) * p]; };
    for (const ring of [['#d4421b', 8], ['#ff8a2a', 5], ['#ffd45a', 2]]) {
      for (let i = 0; i < 26; i++) {
        const p = i / 26;
        if (p < cut || p > grow) continue;
        const pt = at(p), thin = 0.7 + 0.45 * Math.sin(p * 17 - b.time * 26), w = Math.max(2, Math.round(ring[1] * thin / 2) * 2);
        c.fillStyle = ring[0]; c.fillRect(Math.round((pt[0] - w / 2) / 2) * 2, Math.round(pt[1] / 2) * 2, w, 6);
      }
    }
    for (let i = 0; i < 5; i++) {   // 떨어지며 튀는 불방울
      const p = (b.time * 2.3 + i * 0.21) % 1;
      if (p < cut || p > grow) continue;
      const pt = at(p);
      c.fillStyle = i % 2 ? '#ffd45a' : '#ff8a2a';
      c.fillRect(Math.round(pt[0] + Math.sin(i * 7.7) * 8), Math.round(pt[1]), 2, 4);
    }
    if (grow >= 1 && !cut) F.clumps(c, [{ x: at(1)[0] + 2, y: y + 9, s: 2, v: 0, f: Math.floor(b.time * 17), pal: 0, lean: 0.16 }]);
    o.glow(x0 + 14, y + 6, 46, 1 - cut);
  }
  function fxBurn(c, q, b, o) {
    const F = root.I4FIRE, span = SKILL.burnSpan(q), y = D.FIELD.groundY, gd = b.groundD, die = q.die;
    const lo = span.x0, hi = span.x1;
    if (hi <= lo || die <= 0) return;
    const list = [];
    const add = function (x, dy, s, n) {
      if (x < lo || x >= hi || die <= 0.04 + rnd(n, 14) * 0.62) return;
      const age = Math.min(q.end == null ? (q.head - x) / 500 : 9, (x - q.x0) / 500);
      let size = s + (age < 0.08 ? -1 : age < 0.34 ? 1 : 0) - Math.floor((1 - die) * 3.2);   // 잦아들며 낮아진다
      const pal = die > 0.72 ? 0 : die > 0.36 ? 1 : 2;
      size = Math.max(0, Math.min(size, pal ? 2 : 4));
      list.push({ x: x, y: y + dy, s: size, v: n % 2, f: Math.floor(b.time * 17 + rnd(n, 18) * F.FRAMES), pal: pal, lean: 0.16, die: die, n: n });
    };
    cells(gd, lo, hi, 19, 4, 9, function (x, k) { add(x, 2 + rnd(k, 1) * 9, rnd(k, 2) < 0.55 ? 0 : 1, k * 3); });
    cells(gd, lo, hi, 81, 5, 50, function (x, k) {
      add(x, rnd(k, 6) * 6, rnd(k, 7) < 0.45 ? 4 : 3, k * 7 + 1);
      add(x + 15 + rnd(k, 8) * 9, 6 + rnd(k, 9) * 6, 2, k * 7 + 2);
    });
    list.sort(function (p, s) { return p.y - s.y; });
    cells(gd, lo, hi, 96, 40, 0, function (x, k) {   // 땅에 비치는 주황빛
      o.glow(x, y + 7, 64, die * (1.3 + 0.3 * Math.sin(b.time * 9 + k * 2.1)));
    });
    for (const f of list) {   // 높은 혀에서 오르는 흑갈색 연기(불 뒤). 폭발 연기처럼 땅보다 처져 남는다
      if (f.s < 3) continue;
      const p = (q.t * 1.6 + rnd(f.n, 6)) % 1, sx = f.x + p * 34 - (o.vx || 0) * 0.65 * p / 1.6;
      if (sx < q.x0 + 16) continue;
      F.puff(c, sx, f.y - F.SIZES[f.s] - p * 40, 8 + p * 10, 0.2 + p * 0.78, f.n);
    }
    F.clumps(c, list);
    cells(gd, lo, hi, 14, 31, 9, function (x, k) {   // 바닥에 남은 불씨
      if (rnd(k, 32) < 0.62) return;
      const on = Math.sin(b.time * (6 + rnd(k, 33) * 10) + k) > -0.2;
      c.fillStyle = on ? '#ffad30' : '#d4421b';
      c.fillRect(Math.round(x + rnd(k, 35) * 9), Math.round(y + 4 + rnd(k, 34) * 20), 2, 1);
    });
    for (const f of list) if (f.s >= 3 && f.n % 2) o.embers(f.x, f.y - 12, 30, 66, b.time, f.n, 2, f.die);
  }
  function fxScorch(c, f, b) {
    const q = f.of, F = root.I4FIRE, y = D.FIELD.groundY, fade = clamp((f.dur - f.t) / 1.2, 0, 1), gd = b.groundD;
    const patch = function (x, rx, ry, a, seed) {
      for (let j = -ry; j <= ry; j += 2) {
        const half = rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 1)) * (j / (ry + 1))));
        const l = half + (rnd(j, seed) - 0.5) * 10, r = half + (rnd(j, seed + 1) - 0.5) * 10;
        if (l + r <= 2) continue;
        c.fillStyle = rgb(Math.abs(j) < ry * 0.5 ? '29,17,19' : '53,35,31', a);
        c.fillRect(Math.round((x - l) / 2) * 2, y + 5 + j, Math.round((l + r) / 2) * 2, 2);
      }
    };
    const lo = Math.max(D.FIELD.carRightX, q.x0 + gd - (q.dCut == null ? gd : q.dCut)) + 6;
    const hi = Math.min(D.SCREEN.W + 40, q.end == null ? q.x : q.hx + gd - q.dEnd);
    const out = f.t - q.burn - q.fade;   // 불이 다 꺼지고 지난 시간
    cells(gd, lo, hi, 47, 41, 24, function (px, k) {
      const on = fade * (q.end == null ? clamp((q.x - px - 10) / 250, 0, 1) : 1), rx = 18 + rnd(k, 42) * 22, ry = 6 + Math.round(rnd(k, 43) * 5);
      if (on <= 0) return;
      patch(px, rx, ry, 0.84 * on, k + 50);
      for (let j = 0; j < 9; j++) {   // 흩어진 재
        c.fillStyle = rgb(j % 3 ? '18,10,12' : '150,128,112', (j % 3 ? 0.8 : 0.65) * on);
        c.fillRect(Math.round(px + (rnd(k, j + 100) - 0.5) * rx * 2.8), Math.round(y + 5 + (rnd(k, j + 120) - 0.5) * ry * 2.8), 3 + (j % 2), 2);
      }
      if (out > 0 && out < 1.1 && k % 2 === 0) {   // 꺼지고 난 뒤의 잔불과 가는 연기
        c.fillStyle = rgb('212,66,27', (1 - out / 1.1) * fade);
        c.fillRect(Math.round(px + rnd(k, 44) * 14 - 7), Math.round(y + 3 + rnd(k, 45) * 6), 3, 2);
        if (F) F.puff(c, px + out * 18, y - 8 - out * 36, 8 + out * 5, 0.35 + out * 0.57, k);
      }
    });
  }
  function fxBarrel(c, q, b, o) {
    if (q.end != null) return;
    const F = root.I4FIRE, y = D.FIELD.groundY, x = q.x, r = q.r;
    const lift = Math.pow(clamp(1 - (x - q.x0) / 110, 0, 1), 2) * 74;
    const bump = q.bumpT != null ? clamp((q.t - q.bumpT) / 0.18, 0, 1) : 1;
    const bounce = lift ? 0 : Math.abs(Math.sin(q.rolled / 46)) * 3 + Math.sin(bump * Math.PI) * 13;
    const cy = y - r - lift - bounce;
    c.fillStyle = 'rgba(12,8,10,0.45)'; c.beginPath(); c.ellipse(Math.round(x), y + 3, r * (1 - lift / 180), 5, 0, 0, TAU); c.fill();
    o.glow(x, y + 6, 70, 1);
    const own = Math.max(60, q.v - (o.vx || 0));
    for (let k = Math.floor(q.rolled / 26); k >= 0; k--) {
      const px = x - (q.rolled - k * 26), age = (q.rolled - k * 26) / own, life = 0.45;
      if (px < q.x0 + 112 || age >= life) break;
      const p = age / life, big = px < q.x0 + 140 ? 2 : 1;
      F.puff(c, px - 6 - p * 14, y - 4 - p * 9 * big, (7 + p * 5) * (k ? 1 : 1.3), p, k, true);
      for (let j = 0; j < 3; j++) {
        const sx = px - (60 + rnd(k, j + 60) * 190) * age, sy = y - (150 + rnd(k, j + 63) * 190) * age + 900 * age * age;
        if (sy < y + 2) { c.fillStyle = j === 0 ? '#ffdc5e' : j === 1 ? '#ffad30' : '#f36f1e'; c.fillRect(Math.round(sx), Math.round(sy), 2, 2); }
      }
    }
    for (let i = 4; i >= 1; i--) {   // 뒤로 끌리는 흑갈색 연기
      const tx = x - r * 0.5 - i * 30;
      if (tx < q.x0) continue;
      F.puff(c, tx, cy - 8 - i * 9 + Math.sin(b.time * 9 + i) * 3, 8 + i * 2.4, 0.14 + i * 0.19, i);
    }
    const clump = function (px, py, s, i) { return { x: px, y: py, s: s, v: i % 2, f: Math.floor(b.time * 19 + i * 5), pal: 0, lean: -0.85 }; };
    const back = [];
    for (let i = 6; i >= 1; i--) {   // 크기와 높이를 엇갈려 겹쳐야 잎을 늘어놓은 것처럼 보이지 않는다
      const tx = x - r * 0.4 - i * 11 + Math.sin(b.time * 13 + i * 4) * 5;
      if (tx >= q.x0) back.push(clump(tx, cy + r * 0.8 + Math.sin(i * 2.4) * 6 + Math.sin(b.time * 21 + i * 2) * 4, [3, 2, 3, 1, 2, 1][i - 1], i));
    }
    back.push(clump(x - 6, cy - r * 0.05, 3, 6), clump(x - r * 0.8, cy + r * 0.7, 2, 7));
    F.clumps(c, back);
    const frames = drumFrames(r), ang = q.rolled / r;   // 회전은 땅 위를 구른 거리에 맞춘다
    const n = ((Math.round(ang / (TAU / FRAMES)) % FRAMES) + FRAMES) % FRAMES;
    c.imageSmoothingEnabled = false;
    c.drawImage(drumBody(r), Math.round(x) - r - 1, Math.round(cy) - r - 1 - DEPTH);
    c.drawImage(frames[n], Math.round(x) - r - 1, Math.round(cy) - r - 1);
    F.clumps(c, [clump(x - r * 0.85, cy + r * 0.2, 1, 8), clump(x + 2, cy - r * 0.7, 1, 9)]);
    o.embers(x - 24, cy + 6, 44, 74, b.time, 3, 5, 1);
  }
  function drum(c, x, y, r, ang) {
    const n = ((Math.round(ang / (TAU / FRAMES)) % FRAMES) + FRAMES) % FRAMES;
    c.drawImage(drumBody(r), Math.round(x) - r - 1, Math.round(y) - r - 1 - DEPTH);
    c.drawImage(drumFrames(r)[n], Math.round(x) - r - 1, Math.round(y) - r - 1);
  }
  function drawFire(c, b, o) {
    const F = root.I4FIRE, list = b.skillFx || [];
    if (!F) return;
    if (b.skill && b.skill.id === 'barrel') { drumBody(D.SKILL.ignea.r); drumFrames(D.SKILL.ignea.r); }   // 통 그림은 전투 첫 화면에서 만들어 둔다(처음 쓸 때 끊기지 않게)
    c.save(); c.imageSmoothingEnabled = false;
    for (const f of list) if (f.kind === 'barrel') { fxBurn(c, f, b, o); fxPour(c, f, b, o); }
    for (const f of list) if (f.kind === 'barrel') fxBarrel(c, f, b, o);
    for (const f of list) if (f.kind === 'column' && !f.wide) F.mini(c, f, f.top + 18, f.t * 1.2, o);
    c.restore();
  }

  function chain(c, ax, ay, x, y, sag) {
    const mx = (ax + x) / 2, my = (ay + y) / 2 + sag, pts = [ax, ay, mx, my, x, y];
    if (root.I4PIXELFX) {
      const n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / 10));
      for (let i = 0; i <= n; i++) {
        const k = i / n, u = 1 - k, px = u * u * ax + 2 * u * k * mx + k * k * x, py = u * u * ay + 2 * u * k * my + k * k * y;
        const turn = Math.atan2(u * (my - ay) + k * (y - my), u * (mx - ax) + k * (x - mx)), co = Math.cos(turn), si = Math.sin(turn);
        for (let pass = 0; pass < 2; pass++) for (let d = -1; d <= 1; d++) {
          const xx = Math.round((px + co * d * 2) / 2) * 2, yy = Math.round((py + si * d * 2) / 2) * 2;
          if (!pass) { c.fillStyle = '#382f30'; c.fillRect(xx - 2, yy - 2, 4, 4); }
          else { c.fillStyle = d < 0 ? '#c9b79b' : i % 2 ? '#958678' : '#ad9980'; c.fillRect(xx, yy, 2, 2); }
        }
      }
      return;
    }
    c.lineCap = 'round';
    stroke(c, 'rgba(255,70,40,0.24)', 24, pts);
    stroke(c, DARK, 8, pts);
    stroke(c, '#a93f30', 4, pts);
    c.lineCap = 'butt';
    const at = function (k) { const u = 1 - k; return { x: u * u * ax + 2 * u * k * mx + k * k * x, y: u * u * ay + 2 * u * k * my + k * k * y }; };
    let prev = at(0), walked = 0, next = 6, n = 0;
    for (let i = 1; i <= 48; i++) {
      const cur = at(i / 48), len = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      while (len > 0 && walked + len >= next) {
        const k = (next - walked) / len;
        c.save();
        c.translate(Math.round(prev.x + (cur.x - prev.x) * k), Math.round(prev.y + (cur.y - prev.y) * k));
        c.rotate(Math.atan2(cur.y - prev.y, cur.x - prev.x));
        if (n % 2 === 0) {
          c.fillStyle = DARK; c.fillRect(-9, -8, 18, 16);
          c.fillStyle = '#d9563c'; c.fillRect(-7, -6, 14, 12);
          c.fillStyle = '#ffc08a'; c.fillRect(-7, -6, 14, 3);
          c.fillStyle = '#3a1418'; c.fillRect(-3, -2, 6, 4);
        } else {
          c.fillStyle = DARK; c.fillRect(-8, -4, 16, 8);
          c.fillStyle = '#c24a36'; c.fillRect(-7, -3, 14, 6);
          c.fillStyle = '#e8ecf2'; c.fillRect(-6, -3, 12, 2);
        }
        c.restore();
        n += 1; next += 10;
      }
      walked += len; prev = cur;
    }
  }
  function slack(t) {
    const hits = [0.76, 1.36, 1.96];
    let from = 0.5;
    for (const at of hits) {
      const drop = at - 0.18;
      if (t < from) return 0;
      if (t < drop) return 74 * Math.sin((t - from) / (drop - from) * Math.PI);
      if (t < at) return 0;
      from = at;
    }
    return 0;
  }
  function fxHook(c, x, y, u, seed) {
    if (u < 0 || u >= 0.3) return;
    if (u < 0.11) {
      const s = 1 - u / 0.16;
      soft(c, 'fire', x, y, 34 * s + 8, 0.9, seed);
      star(c, x, y, 46 * s, '#ffd257', seed + 1);
      star(c, x, y, 28 * s, '#fffdf0', seed + 2);
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd(i, seed) * TAU, v = 160 + rnd(i, seed + 1) * 300;
      for (let k = 0; k < 3; k++) {
        const w = u - k * 0.02;
        if (w < 0) continue;
        const size = k ? 3 : 4;
        c.fillStyle = rgb(k === 0 ? '255,247,214' : k === 1 ? '255,190,70' : '214,82,30', 1 - (u / 0.3) * (u / 0.3));
        c.fillRect(Math.round(x + Math.cos(a) * v * w), Math.round(y + Math.sin(a) * v * w + 420 * w * w), size, size);
      }
    }
  }
  function fxHurl(c, q, b, o) {
    const e = q.e, y = D.FIELD.groundY;
    const off = q.boss ? { dx: 0, dy: 0 } : C.crowdOffset(e);
    const tx = q.x + off.dx, ty = q.y + off.dy;
    const end = q.boss ? q.tugs[q.tugs.length - 1] + 0.2 : q.letT - 0.12;
    const back = clamp((q.t - end) / 0.24, 0, 1), reach = q.t < end ? clamp(q.t / q.hookT, 0, 1) : 1 - back;
    const hx = q.ax + (tx - q.ax) * reach, hy = q.ay + (ty - q.ay) * reach;
    if (!q.boss && !q.freed && ty < y - e.h) {   // 들린 몸의 땅 그림자
      const h = clamp((y - ty) / 420, 0, 1);
      c.fillStyle = rgb('12,8,10', 0.45 * (1 - h * 0.6)); c.beginPath(); c.ellipse(tx, y + 3, e.w * 0.45 * (1 - h * 0.45), 7, 0, 0, TAU); c.fill();
    }
    if (!q.boss && !q.freed && e.dead) o.body(e);   // 먼저 숨이 끊긴 몸도 마지막까지 휘두른다
    if (back < 1) {
      const sag = q.t < q.hookT ? 34 * (1 - reach) : q.boss ? 0 : slack(q.t);
      chain(c, q.ax, q.ay, hx, hy, sag);
      o.head(hx, hy, Math.atan2(hy - (q.ay + hy) / 2 - sag, hx - (q.ax + hx) / 2));
    }
    fxHook(c, tx, ty, q.t - q.hookT, 5);
    if (q.boss) for (let i = 0; i < q.tugs.length; i++) {
      const u = q.t - q.tugs[i], last = i === q.tugs.length - 1;
      fxHook(c, tx, ty, u, i * 7 + 2);
      if (u >= 0 && u < 0.3) spark(c, tx, ty, u / 0.3, last ? 120 : 82, ['#ffffff', '#ffd27a', '#e8622c'], i * 7 + 2);
    }
  }
  const POWER = [0.74, 0.9, 1.4];
  function crackLine(c, x0, y0, x1, y1, thick, color) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
    c.fillStyle = color;
    for (let i = 0; i <= n; i++) c.fillRect(Math.round((x0 + (x1 - x0) * i / n) / 2) * 2, Math.round((y0 + (y1 - y0) * i / n) / 2) * 2, thick, thick > 2 ? thick - 1 : 2);
  }
  const EARTH = [['#4a3526', '#80603f', '#b08a60'], ['#3c2b20', '#684c34', '#957253'], ['#2e2119', '#4f3a2a', '#755a42']];
  function clod(c, x, y, size, tone, seed) {
    const u = 2, n = Math.max(2, Math.round(size / u)), x0 = Math.round(x / u) - (n >> 1), y0 = Math.round(y / u) - n;
    for (let j = 0; j < n; j++) {
      const edge = j === 0 || j === n - 1 ? Math.max(1, n >> 2) : 0;
      const l = edge + (rnd(j, seed) < 0.4 ? 1 : 0), w = n - l - edge - (rnd(j, seed + 4) < 0.4 ? 1 : 0);
      if (w <= 0) continue;
      c.fillStyle = DARK; c.fillRect((x0 + l - 1) * u, (y0 + j) * u, (w + 2) * u, u);
      c.fillStyle = EARTH[tone][j < n * 0.35 ? 2 : j < n * 0.7 ? 1 : 0]; c.fillRect((x0 + l) * u, (y0 + j) * u, w * u, u);
    }
  }
  function fxHole(c, f) {
    const y = D.FIELD.groundY, a = clamp((f.dur - f.t) / 1.8, 0, 1), s = POWER[f.k] || 1, x = f.x + (f.flow || 0);
    if (x > D.SCREEN.W + 220) return;
    const oval = function (rx, ry, color, seed, dy) {
      c.fillStyle = color;
      for (let j = -ry; j <= ry; j += 2) {
        const half = rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 1)) * (j / (ry + 1)))) + (rnd(j, seed) - 0.5) * 16;
        c.fillRect(Math.round((x - half) / 2) * 2, y + dy + j, Math.max(2, Math.round(half)) * 2, 2);
      }
    };
    oval(84 * s, Math.round(6 * s) * 2, rgb('112,82,56', a * 0.75), f.seed, 0);
    oval(62 * s, Math.round(5 * s) * 2, rgb('72,50,36', a * 0.95), f.seed + 3, 2);
    oval(36 * s, Math.round(3 * s) * 2, rgb('32,22,20', a), f.seed + 5, 2);
    const dark = rgb('22,14,14', a), lip = rgb('190,154,110', a * 0.8);
    for (let i = 0; i < 11; i++) {   // 갈라진 금: 꺾이며 뻗고 가지를 친다
      let dir = i * TAU / 11 + (rnd(i, f.seed) - 0.5) * 0.5, r = 24 * s;
      const len = (78 + rnd(i, f.seed + 1) * 80) * s;
      let px = x + Math.cos(dir) * r, py = y + 1 + Math.sin(dir) * r * 0.17;
      for (let k = 1; k <= 4; k++) {
        r = 24 * s + (len - 24 * s) * k / 4;
        const d = dir + (rnd(i * 5 + k, f.seed + 2) - 0.5) * 0.42;
        const nx = x + Math.cos(d) * r, ny = y + 1 + Math.sin(d) * r * 0.2, w = k < 3 ? 6 : 4;
        crackLine(c, px, py - 2, nx, ny - 2, 2, lip);
        crackLine(c, px, py, nx, ny, w, dark);
        if (k === 2 && i % 2 === 0) {
          const bd = d + (i % 4 ? 0.6 : -0.6);
          crackLine(c, nx, ny, nx + Math.cos(bd) * 36 * s, ny + Math.sin(bd) * 36 * s * 0.22, 2, dark);
        }
        px = nx; py = ny;
      }
    }
    c.globalAlpha = a;
    for (let i = 0; i < 9; i++) {   // 솟은 흙덩이 조각
      const d = i * TAU / 9 + rnd(i, f.seed + 7), r = (50 + rnd(i, f.seed + 8) * 34) * s;
      const px = x + Math.cos(d) * r, py = y + 1 + Math.sin(d) * r * 0.17;
      clod(c, px, py, Math.round((4 + rnd(i, f.seed + 9) * 4) * s) * 2, i % 2 ? 1 : 2, i * 3 + f.seed);
    }
    c.globalAlpha = 1;
  }
  function fxDebris(c, f) {
    const y = D.FIELD.groundY, t = f.t, s = POWER[f.k] || 1, last = f.k === 2, x = f.x + (f.flow || 0);
    if (t < 0.32) {   // 땅을 타고 퍼지는 충격
      const p = t / 0.32, out = 1 - (1 - p) * (1 - p);
      c.lineCap = 'butt';
      for (const ring of [[DARK, 11], ['#e8c890', 7], ['#fff4d8', 3]]) {
        c.strokeStyle = ring[0]; c.lineWidth = ring[1] * (1 - p * 0.6); c.globalAlpha = 1 - p * p;
        c.beginPath(); c.ellipse(x, y + 2, (50 + out * 130) * s, (10 + out * 20) * s, 0, 0, TAU); c.stroke();
      }
      c.globalAlpha = 1;
      spark(c, x, y - 16, p, 140 * s, ['#fff4d8', '#e8c890', '#ffd27a'], f.seed + 21);
    }
    if (last && t < 0.75) for (let i = 0; i < 9; i++) {   // 마지막 한 번은 흙기둥이 솟는다
      const u = t - rnd(i, f.seed + 31) * 0.07;
      if (u < 0) continue;
      const p = clamp(u / 0.68, 0, 1), rise = 1 - (1 - p) * (1 - p) * (1 - p);
      soft(c, 'dust', x + (i - 4) * 20 * (0.6 + p), y - 24 - rise * (90 + rnd(i, f.seed + 32) * 130), 34 + p * 30, Math.min(1, 1.3 * (1 - p)), f.seed + i);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {   // 낮게 양옆으로 밀려 나가는 흙먼지
      const u = t - i * 0.007, life = (0.6 + rnd(i, f.seed + 8 + side) * 0.55) * (0.6 + s * 0.5);
      if (u < 0 || u >= life) continue;
      const p = u / life, k = 1 - Math.min(1, u / 0.5), out = 1 - k * k * k;
      const px = x + side * (18 + i * 26 + rnd(i, f.seed + side + 2) * 20) * s * out;
      const py = y - 6 - (i % 3) * 9 * s - p * 20 - (i < 4 ? 10 * s : 0);
      soft(c, 'dust', px, py, (19 + p * 24 + (i < 6 ? 9 : 0)) * s, Math.min(1, 1.25 * (1 - p)), f.seed + i + side);
    }
    if (t < 2) {
      const n = Math.round(20 * s) + (last ? 8 : 0);
      c.globalAlpha = clamp((2 - t) / 0.45, 0, 1);
      for (let i = 0; i < n; i++) {
        const vx0 = (rnd(i, f.seed) - 0.5) * 540 * s, vy = (210 + rnd(i, f.seed + 2) * 440) * s, deep = 6 + rnd(i, f.seed + 3) * 26;
        const land = (vy + Math.sqrt(vy * vy + 2 * 1700 * deep)) / 1700, u = Math.min(t, land);
        const px = x + (rnd(i, f.seed + 4) - 0.5) * 60 * s + vx0 * u, py = y - vy * u + 850 * u * u;
        const size = Math.max(4, Math.round((2 + rnd(i, f.seed + 6) * 4) * s) * 2);
        clod(c, px, py, size, i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2, i + f.seed + (t < land ? Math.floor(t * 12) : 0));
      }
      c.globalAlpha = 1;
    }
    if (t < 0.1) {   // 땅에 꽂히는 번쩍임
      const k = 1 - t / 0.15;
      star(c, x, y - 14, 66 * s * k, '#ffd257', f.seed + 11);
      star(c, x, y - 14, 40 * s * k, '#fffdf0', f.seed + 12);
    }
  }

  function drawGround(c, b) {
    for (const f of b.skillFx || []) {
      if (f.kind === 'scorch') fxScorch(c, f, b);
      else if (f.kind === 'crater') fxHole(c, f);
    }
  }
  function draw(c, b, o) {
    const list = b.skillFx || [];
    for (const f of list) if (f.kind === 'hurl') fxHurl(c, f, b, o);
    for (const f of list) if (f.kind === 'crater') fxDebris(c, f);
  }

  root.I4SKILLVIEW = { draw: draw, drawGround: drawGround, drawFire: drawFire, drum: drum };
})(typeof window !== 'undefined' ? window : globalThis);
