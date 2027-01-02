(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const HERO = 'ignea';
  const API = KIT.api;
  const F = D.FIELD, DEG = Math.PI / 180;

  const V = {
    flame: { every: 0.066, range: 370, longRange: 510, turn: 5.5, near: 170, nearMul: 1.5, burn: 30, burnSec: 2, pierceLong: 1.2, pierceBack: 1.5, incendMul: 3, incendSec: 1, tail: 0.2, tailMul: 2 },
    ember: { cap: 8, multiCap: 12, multiPer: 2, per: 90, spreadR: 150 },
    flare: { max: 6, moreMax: 10, moreMag: 30, burn: 10, burnSec: 3, turn: 7, life: 2.4, smallN: 3, smallMul: 0.3, splash: 0.55, splashR: 75, lastN: 2 },
    oil: { from: 20, to: 400, wait: 12, burnSec: 6, dps: 6, blastMul: 16 },
    pop: { mul: 12, emberMul: 1.5, reDps: 3, reSec: 5, fireSec: 4, fireHalf: 40 },
  };
  const SKILL_DMG = D.GUNS.lmg.dmg;   // 스킬 세기는 어느 총을 들어도 시작 총의 것과 같다

  function turnTo(from, to, k) {
    const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + d * Math.min(1, k);
  }
  const live = function (b) { return API.targets(b).filter(function (t) { return !t.dead; }); };
  function gunHit(b, t, dmg, x, y) {
    const bu = { kit: b.gunKit, owner: 'hero', gun: b.hero.gun, x: x, y: y, dmg: dmg, hits: [] };
    let d = dmg;
    if (b.gunKit.dmg) d = b.gunKit.dmg(b, t, bu, d);
    if (b.on.dmg) for (const f of b.on.dmg) d = f(b, t, bu, d);
    const was = b.curBu;
    b.curBu = bu;
    API.hurt(b, t, d, 0, 'hero', x, y, null);
    b.curBu = was;
  }

  const PX = 2;
  const snap = function (v) { return Math.round(v / PX) * PX; };
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function noise(x) { const i = Math.floor(x), f = x - i, a = hash(i); return a + (hash(i + 1) - a) * f * f * (3 - 2 * f); }
  const PMAX = 160, PXS = new Float32Array(PMAX), PYS = new Float32Array(PMAX), CUT = new Float32Array(96);
  function pixFill(ctx, n, color) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { if (PYS[i] < lo) lo = PYS[i]; if (PYS[i] > hi) hi = PYS[i]; }
    ctx.fillStyle = color;
    for (let y = Math.floor(lo / PX) * PX; y < hi; y += PX) {
      const yc = y + PX / 2;
      let m = 0;
      for (let i = 0, j = n - 1; i < n && m < CUT.length; j = i++) {
        if ((PYS[i] <= yc) === (PYS[j] <= yc)) continue;
        const x = PXS[j] + (PXS[i] - PXS[j]) * (yc - PYS[j]) / (PYS[i] - PYS[j]);
        let k = m++;
        while (k > 0 && CUT[k - 1] > x) { CUT[k] = CUT[k - 1]; k--; }
        CUT[k] = x;
      }
      for (let i = 0; i + 1 < m; i += 2) { const x0 = snap(CUT[i]), w = snap(CUT[i + 1]) - x0; if (w > 0) ctx.fillRect(x0, y, w, PX); }
    }
  }
  function pixBlob(ctx, x, y, rx, ry, seed, color) {
    ctx.fillStyle = color;
    const cy = snap(y), top = snap(ry);
    for (let dy = -top; dy < top; dy += PX) {
      const u = (dy + PX / 2) / ry;
      const half = rx * Math.sqrt(Math.max(0, 1 - u * u)) * (0.5 + 0.9 * noise(seed + dy * 0.31));
      const mid = x + (noise(seed * 1.7 + dy * 0.23) - 0.5) * rx * 0.55;
      const x0 = snap(mid - half), w = snap(mid + half) - x0;
      if (w > 0) ctx.fillRect(x0, cy + dy, w, PX);
    }
  }

  const HIST = 64;
  const has = function (b, id) { return !!(b.charms && b.charms.indexOf(id) >= 0); };
  const flameRange = function (b) { return (b.gunUp === 1 ? V.flame.longRange : V.flame.range) * (has(b, 'piercer') ? V.flame.pierceLong : 1); };
  function flameState(b) {
    return b.flm || (b.flm = { ang: 0, puff: 0, fuel: 0, n: 0, startAt: -9, lastAt: -9, snd: -9, hist: new Float64Array(HIST), head: 0 });
  }
  function flameHold(b, g, dt) {
    const h = b.hero, m = API.muzzle(b), s = flameState(b), P = V.flame;
    if (h.ammo[h.gun] <= 0) return true;
    if (b.time - s.lastAt > dt * 1.5) { s.startAt = b.time - dt; s.ang = m.ang; s.hist.fill(m.ang); s.puff = P.every; }
    s.lastAt = b.time;
    s.ang = turnTo(s.ang, m.ang, P.turn * dt);
    s.head = (s.head + 1) % HIST;
    s.hist[s.head] = s.ang;
    const fast = b.perk.rateT > 0 ? 1 / (1 - D.STATS.bonus.rateCut) : 1;
    s.puff += dt * fast;
    while (s.puff >= P.every) {
      s.puff -= P.every;
      s.n += 1;
      h.shots += 1;
      const off = ((s.n * 37) % 9 - 4) * 5;   // 굵은 불줄기만큼 넓게 맞는다
      const x = m.mx - Math.sin(s.ang) * off, y = m.my + Math.cos(s.ang) * off;
      const bu = API.bullet(b, g, s.ang, { x: x, y: y, px: x, py: y, noDraw: true, puff: { x0: m.mx, y0: m.my, range: flameRange(b) } });
      const inc = has(b, 'incend');
      const dps = P.burn * b.tune.bulletDmgMul * (inc ? P.incendMul : 1);
      if (!bu.burn || bu.burn.dps < dps) bu.burn = { dps: dps, t: P.burnSec + (inc ? P.incendSec : 0) };
      if (has(b, 'lastShot') && h.ammo[h.gun] <= Math.ceil(g.mag * P.tail)) { bu.dmg = g.dmg * P.tailMul; bu.last = true; }
    }
    if (b.time - s.snd >= 0.32) { s.snd = b.time; b.events.push({ t: 'kitSfx', name: 'flame' }); }
    s.fuel += dt * fast / g.interval;   // 연료통 = 탄창: 쏘는 동안 interval 마다 하나
    const n = Math.floor(s.fuel);
    if (n > 0) { s.fuel -= n; API.spend(b, g, n); }
    return true;
  }
  function flameMove(b, bu) {
    const p = bu.puff;
    if (p && Math.hypot(bu.x - p.x0, bu.y - p.y0) >= p.range) { bu.dead = true; return true; }
    return false;
  }
  function flameGround(b, bu) { bu.dead = true; return true; }   // 불은 땅에 닿아도 흙먼지를 일으키지 않는다
  function flameDmg(b, t, bu, dmg) {
    if (has(b, 'piercer') && bu.hits.length) dmg *= V.flame.pierceBack;   // 관통탄: 뚫고 지나간 뒤의 적에게 더 아프다
    if (b.gunUp !== 2) return dmg;
    const r = API.rectOf(t), m = API.muzzle(b);
    return r.x0 - m.mx <= V.flame.near ? dmg * V.flame.nearMul : dmg;
  }
  const AT = { x: 0, y: 0, nx: 0, ny: 1, dx: 1, dy: 0 };
  function streamAt(s, m, d, range) {
    const age = Math.min(HIST - 1, Math.round(d / D.GUNS.flamer.speed * 60)), a = s.hist[(s.head - age + HIST) % HIST];
    const u = d / range;
    AT.dx = Math.cos(a); AT.dy = Math.sin(a); AT.nx = -AT.dy; AT.ny = AT.dx;
    const k = Math.max(0, 1 - d / 120);   // 그림만: 보이는 총구(s.vx, s.vy 만큼 옮긴 점)에서 시작해 판정 길에 잇는다
    AT.x = m.mx + AT.dx * d + (s.vx || 0) * k; AT.y = m.my + AT.dy * d - 14 * u * u + (s.vy || 0) * k;
    return AT;
  }
  const streamHalf = function (d, range) { return 3 + 33 * Math.pow(Math.max(0, Math.min(1, d / range)), 0.8); };
  const nearSwell = function (b, d) { return b.gunUp === 2 ? 1 + 0.9 * Math.max(0, Math.min(1, (V.flame.near + 30 - d) / 60)) : 1; };
  function streamLayer(ctx, b, s, m, from, to, range, widen, seed, cell, color) {
    if (to - from < 8) return;
    const n = Math.min(Math.floor(PMAX / 2) - 1, Math.max(2, Math.ceil((to - from) / 7)));
    const flow = b.time * D.GUNS.flamer.speed * 0.55;
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i <= n; i++) {
        const d = from + (to - from) * i / n, p = streamAt(s, m, d, range), sign = side ? -1 : 1;
        const lump = noise((d - flow) / cell + seed + side * 17.3), fine = noise((d - flow * 1.35) / (cell * 0.43) + seed * 2.7 + side * 5.1);
        const tip = Math.min(1, 0.12 + (to - d) / 84);
        const half = streamHalf(d, range) * widen * nearSwell(b, d) * tip * (0.35 + 0.85 * lump + 0.55 * fine);
        const back = Math.max(0, fine - 0.45) * half * 1.3;
        const k = side ? 2 * n + 1 - i : i;
        PXS[k] = p.x + p.nx * half * sign - p.dx * back;
        PYS[k] = Math.min(F.groundY + 4, p.y + p.ny * half * sign - p.dy * back);
      }
    }
    pixFill(ctx, 2 * n + 2, color);
  }
  const clumpColor = function (u) { return u < 0.3 ? '#fff1bd' : u < 0.55 ? '#ffd75a' : u < 0.82 ? '#f0802a' : '#9c2418'; };
  function flameDraw(ctx, b, o) {
    const s = b.flm;
    if (!s) return;
    const speed = D.GUNS.flamer.speed, range = flameRange(b), m = API.muzzle(b), hot = b.gunUp === 2;
    const v = API.viewMuzzle(b); s.vx = v.mx - m.mx; s.vy = v.my - m.my;
    const from = Math.max(0, (b.time - s.lastAt - 0.02) * speed), to = Math.min(range, (b.time - s.startAt) * speed);
    if (from >= to) return;
    for (let k = 0; k < 9; k++) {
      const p = (b.time * (1.5 + hash(k * 3.1)) + hash(k * 7.3)) % 1, d = range * (0.74 + 0.4 * p);
      if (d > to + 30 || d < from) continue;
      const q = streamAt(s, m, d, range), r = (7 + 15 * p) * (0.6 + 0.8 * hash(k * 5.7)), off = (hash(k * 11.9) - 0.5) * 44;
      ctx.globalAlpha = 0.72 * (1 - p * 0.8);
      pixBlob(ctx, q.x + q.nx * off, Math.min(F.groundY - 4, q.y + q.ny * off - 26 * p), r * 1.15, r * 0.85, k * 13, k % 2 ? '#2b2020' : '#46302a');
    }
    ctx.globalAlpha = 0.92;
    streamLayer(ctx, b, s, m, from, Math.min(to, range * 0.93), range, 1, 1.3, 27, '#9c2418');
    ctx.globalAlpha = 1;
    streamLayer(ctx, b, s, m, from, Math.min(to, range * 0.8), range, 0.66, 8.9, 22, '#f0802a');
    streamLayer(ctx, b, s, m, from, Math.min(to, hot ? V.flame.near * 1.2 : range * 0.46), range, hot ? 0.5 : 0.4, 21.4, 17, '#ffd75a');
    streamLayer(ctx, b, s, m, from, Math.min(to, hot ? V.flame.near * 0.9 : range * 0.22), range, hot ? 0.28 : 0.2, 33.7, 13, '#fff1bd');
    for (let k = 0; k < 9; k++) {
      const p = (b.time * (1.3 + 0.9 * hash(k * 13.7)) + hash(k * 2.2)) % 1, d = range * (0.8 + 0.34 * p);
      if (d > to + 34 || d < from) continue;
      const q = streamAt(s, m, Math.min(d, range), range), r = (8 + 20 * p) * (0.65 + 0.7 * hash(k * 8.8)), off = (hash(k * 5.9) - 0.5) * 58, over = d - Math.min(d, range);
      ctx.globalAlpha = 0.8 * Math.min(1, p * 3) * (1 - p * 0.75);
      pixBlob(ctx, q.x + q.dx * over + q.nx * off, Math.min(F.groundY - 4, q.y + q.dy * over + q.ny * off - 46 * p), r * 1.1, r * 0.8, k * 29 + 5, k % 3 ? '#3a3130' : '#63544e');
    }
    for (let k = 0; k < 18; k++) {
      const d = (b.time * speed * (0.45 + 0.4 * hash(k * 2.9)) + hash(k * 9.7) * range) % (range * 1.06);
      if (d < from || d > to || d < 26) continue;
      const u = d / range, q = streamAt(s, m, d, range), off = (hash(k * 4.3) - 0.5) * 1.9 * streamHalf(d, range) * nearSwell(b, d);
      const r = 2.5 + (3 + 8 * u) * hash(k * 6.1), y = q.y + q.ny * off;
      if (y > F.groundY) continue;
      ctx.globalAlpha = u < 0.85 ? 1 : 0.75;
      pixBlob(ctx, q.x + q.nx * off, y, r * 1.7, r * 0.75, k * 7 + 3, clumpColor(u + (Math.abs(off) > 10 ? 0.18 : 0)));
    }
    ctx.globalAlpha = 1;
    const end = streamAt(s, m, to, range);
    o.embers(end.x, end.y, 46, 30, b.time, 3, 5, 0.9);
    o.embers(m.mx + (end.x - m.mx) * 0.55, m.my + (end.y - m.my) * 0.55, 30, 28, b.time, 11, 3, 0.9);
    if (end.y > F.groundY - 90) o.glow(end.x, F.groundY, 44, 1.6);
  }

  const emberCap = function (b) { return b.gunUp === 1 ? V.ember.multiCap : V.ember.cap; };
  const addEmber = function (b, t, n) { t.emb = Math.min(emberCap(b), (t.emb || 0) + n); };
  function emberHit(b, t, bu) {
    if (!t.dead) addEmber(b, t, b.gunUp === 1 ? V.ember.multiPer : 1);
    return false;
  }
  function emberPop(b) {
    const pops = live(b).filter(function (t) { return t.emb > 0; }).map(function (t) {
      const n = t.emb, c = API.centerOf(t);
      t.emb = 0;
      return { t: t, n: n, x: c.x, y: c.y };
    });
    if (!pops.length) return;
    const fly = b.emberFly = [];
    for (const p of pops) {
      b.events.push({ t: 'explosion', x: p.x, y: p.y, r: 20 + p.n * 3, dmg: p.n * V.ember.per, src: 'frag' });
      gunHit(b, p.t, p.n * V.ember.per * b.tune.bulletDmgMul, p.x, p.y);
    }
    if (b.gunUp === 2) {   // 스프레드: 터진 자리 옆의 적에게 절반이 옮겨 붙어 다음 장전에 터진다
      for (const p of pops) {
        for (const o of live(b)) {
          if (o === p.t) continue;
          const c = API.centerOf(o);
          if (Math.hypot(c.x - p.x, c.y - p.y) > V.ember.spreadR) continue;
          addEmber(b, o, Math.ceil(p.n / 2));
          if (fly.length < 24) fly.push({ x0: p.x, y0: p.y, x1: c.x, y1: c.y, at: b.time });
        }
      }
    }
    b.events.push({ t: 'kitSfx', name: 'bomb' });
  }
  function emberDraw(ctx, b, o) {
    for (const t of live(b)) {
      const n = t.emb || 0;
      if (!n) continue;
      const r = API.rectOf(t), c = API.centerOf(t), w = (r.x1 - r.x0) * 0.6, h = (r.y1 - r.y0) * 0.6;
      for (let i = 0; i < n; i++) {
        const x = Math.round(c.x + (((i * 37 + 11) % 17) / 16 - 0.5) * w), y = Math.round(c.y + (((i * 53 + 5) % 13) / 12 - 0.5) * h);
        const blink = (Math.floor(b.time * 8) + i) % 3 === 0;
        ctx.fillStyle = '#5a1a0c'; ctx.fillRect(x - 3, y - 3, 7, 7);
        ctx.fillStyle = blink ? '#ffe08a' : '#ff7a24'; ctx.fillRect(x - 2, y - 2, 5, 5);
      }
      if (n >= 4) o.embers(c.x, r.y0 + 6, w, 30, b.time, t.id || 1, Math.min(8, n >> 1), 0.9);
    }
    if (!b.emberFly) return;
    for (const s of b.emberFly) {   // 옮겨 가는 불똥
      const u = (b.time - s.at) / 0.3;
      if (u < 0 || u > 1) continue;
      o.flame(s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u - Math.sin(u * Math.PI) * 30 + 7, 16, 12, b.time, 2, 1);
    }
  }

  const flareMax = function (b) { return b.gunUp === 1 ? V.flare.moreMax : V.flare.max; };
  const flareState = function (b) { return b.crk || (b.crk = { n: 0, t: 0 }); };
  function flareHold(b, g, dt) {
    const s = flareState(b), h = b.hero;
    s.t -= dt;
    if (s.t <= 0 && s.n < flareMax(b) && s.n < h.ammo[h.gun]) {
      s.n += 1;
      s.t = g.interval * (b.perk.rateT > 0 ? 1 - D.STATS.bonus.rateCut : 1);
      b.events.push({ t: 'kitSfx', name: 'place' });
    }
    return true;
  }
  const flareBurn = function (b) { return { dps: V.flare.burn * b.tune.bulletDmgMul, t: V.flare.burnSec }; };
  function nearest(b, x, y) {
    return live(b).map(function (t) { const c = API.centerOf(t); return { t: t, d: Math.hypot(c.x - x, c.y - y) }; })
      .sort(function (p, q) { return p.d - q.d; }).map(function (p) { return p.t; });
  }
  const hitId = function (b, t) { return t === b.boss ? 'boss' : t.id; };
  function flareRelease(b, g) {
    const s = flareState(b), h = b.hero;
    const n = Math.min(s.n, h.ammo[h.gun]);
    s.n = 0; s.t = 0;
    if (!n || h.reloadT > 0 || h.stunT > 0) return;
    const m = API.muzzle(b), order = nearest(b, h.aimX, h.aimY);
    h.shots += 1;
    for (let i = 0; i < n; i++) {
      const fan = (i % 2 ? 1 : -1) * (8 + Math.floor(i / 2) * 11) * DEG;   // 위아래로 갈라져 나가 휜다
      const bu = API.bullet(b, g, n > 1 ? m.ang + fan : m.ang, { noDraw: true, flare: { tgt: order.length ? order[i % order.length] : null, age: 0, small: false, trail: [] } });
      if (!bu.burn) bu.burn = flareBurn(b);
      if (has(b, 'lastShot') && i >= n - V.flare.lastN && n === h.ammo[h.gun] && !bu.last) { bu.dmg *= D.CHARMS.lastShot.mul; bu.last = true; }
    }
    h.recoil = D.FEEL.recoilKick;
    b.events.push({ t: 'kitSfx', name: 'launch' });
    API.spend(b, g, n);
  }
  function flareMove(b, bu, dt) {
    const f = bu.flare;
    if (!f) return false;
    f.age += dt;
    if (f.age >= V.flare.life) { bu.dead = true; return true; }
    if (f.trail.length >= 16) f.trail.splice(0, 2);
    f.trail.push(bu.x, bu.y);
    let t = f.tgt;
    if (!t || t.dead || (t === b.boss && t.exposed === false)) {
      t = f.tgt = nearest(b, bu.x, bu.y).filter(function (o) { return bu.hits.indexOf(hitId(b, o)) < 0; })[0] || null;
    }
    if (t && f.age > 0.08) {
      const c = API.centerOf(t), v = Math.hypot(bu.vx, bu.vy);
      const a = turnTo(Math.atan2(bu.vy, bu.vx), Math.atan2(c.y - bu.y, c.x - bu.x), V.flare.turn * (0.5 + f.age * 4) * dt);
      bu.vx = Math.cos(a) * v; bu.vy = Math.sin(a) * v;
    }
    return false;
  }
  function flareHit(b, t, bu, x, y) {
    const f = bu.flare;
    if (!f) return false;
    b.events.push({ t: 'explosion', x: x, y: y, r: f.small ? 16 : 28, dmg: 0, src: 'frag' });
    if (!f.small) {   // 터진 불똥이 바로 옆의 적에게도 튄다
      for (const o of live(b)) {
        if (o === t) continue;
        const c = API.centerOf(o);
        if (Math.hypot(c.x - x, c.y - y) <= V.flare.splashR) API.hurt(b, o, bu.dmg * V.flare.splash, 0, 'hero', c.x, c.y, null);
      }
    }
    if (f.small || b.gunUp !== 2) return false;
    const g = API.gunStats(b), others = nearest(b, x, y).filter(function (o) { return o !== t; });
    for (let i = 0; i < V.flare.smallN; i++) {
      const a = (-150 + i * 60) * DEG;
      const small = API.bullet(b, g, a, { x: x, y: y, px: x, py: y, dmg: bu.dmg * V.flare.smallMul, noDraw: true, hits: [hitId(b, t)],
        flare: { tgt: others.length ? others[i % others.length] : null, age: 0, small: true, trail: [] } });
      if (!small.burn) small.burn = flareBurn(b);
      small.frag = null;   // 파편탄은 쏜 플레어에서 한 번만 터진다 (작은 플레어마다 터지지 않는다)
    }
    return false;
  }
  function flareReload(b) { if (b.crk) { b.crk.n = 0; b.crk.t = 0; } }
  function flareDraw(ctx, b, o) {
    const s = b.crk;
    if (s && s.n > 0) {   // 모은 플레어: 총구 둘레를 도는 불덩이의 수
      const m = API.viewMuzzle(b), n = s.n;
      o.glow(m.mx, m.my, 12 + n * 2, 2);
      for (let i = 0; i < n; i++) {
        const a = b.time * 5 + i * Math.PI * 2 / n, x = m.mx + Math.cos(a) * (18 + n), y = m.my + Math.sin(a) * (18 + n);
        o.flame(x, y + 8, 14, 10, b.time, i, 1);
        ctx.fillStyle = '#fff2c0'; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
      }
    }
    for (const bu of b.bullets) {
      const f = bu.flare;
      if (!f || bu.dead) continue;
      const k = f.small ? 0.65 : 1, tr = f.trail;
      for (let i = 0; i < tr.length; i += 2) {   // 연기 꼬리
        const u = (i + 2) / (tr.length + 2), r = (3 + (1 - u) * 5) * k;
        ctx.globalAlpha = 0.2 + u * 0.5;
        ctx.fillStyle = u > 0.65 ? '#ff9a3a' : '#8a8078';
        ctx.fillRect(Math.round(tr[i] - r / 2), Math.round(tr[i + 1] - r / 2), Math.round(r), Math.round(r));
      }
      ctx.globalAlpha = 1;
      o.flame(bu.x, bu.y + 10 * k, 20 * k, 16 * k, b.time, Math.round(bu.x / 7), 1);
      ctx.fillStyle = '#fff2c0'; ctx.fillRect(Math.round(bu.x) - 2, Math.round(bu.y) - 2, 5, 5);
    }
  }

  function onGround(b, t) { return t === b.boss ? !!t.onGround || API.rectOf(t).y1 >= F.groundY - 30 : t.kind === 'ground' && t.st !== 'deck'; }
  function asSkill(b, fn) {
    const was = b.stats.dmg.hero, kills = b.kills;
    fn();
    b.stats.skill.dmg += b.stats.dmg.hero - was;
    b.stats.skill.kills += b.kills - kills;
  }
  function fireRow(ctx, b, x0, x1, base, h, seed, color) {
    const w = x1 - x0, t = b.time;
    if (w < 8) return;
    const n = Math.min(110, Math.ceil(w / 5)), low = Math.min(PMAX - n - 2, Math.ceil(w / 22));
    for (let i = 0; i <= n; i++) {
      const x = x0 + w * i / n, edge = Math.min(1, Math.min(x - x0, x1 - x) / Math.max(12, w * 0.24));
      const v = noise(x / 19 + seed + t * 1.9) * 0.5 + noise(x / 8 + seed * 2.3 - t * 3.4) * 0.5;
      const clump = 0.3 + 1.4 * noise(x / 43 + seed * 5.1 + t * 0.7);
      const s = clump * v * v * 2.1, hh = 2 + h * (0.15 + 0.85 * edge) * (s < 0.9 ? s : 0.9 + (s - 0.9) * 0.18);
      PXS[i] = x + (noise(x / 11 + seed * 3.7 - t * 2.2) - 0.5) * hh * 0.55;
      PYS[i] = base - hh;
    }
    for (let i = 0; i <= low; i++) { const j = n + 1 + i; PXS[j] = x1 - w * i / low; PYS[j] = base + 7 * noise(i * 0.9 + seed * 7.7) - 1; }
    pixFill(ctx, n + 2 + low, color);
  }
  function tongue(ctx, cx, base, half, h, lean, seed, color, phase) {
    let n = 0;
    const put = function (u, side) {
      const shape = u < 0.25 ? 0.8 + 0.8 * u : Math.pow((1 - u) / 0.75, 1.35);
      const wide = half * shape * (0.75 + 0.55 * noise(u * 4.1 + seed + side * 5));
      PXS[n] = cx + lean * u * u * h + Math.sin(u * 5.5 + phase) * half * 0.5 * u + side * wide; PYS[n] = base - h * u; n++;
    };
    for (let i = 0; i < 8; i++) put(i * 0.125, -1);
    put(1, 0);
    for (let i = 7; i >= 0; i--) put(i * 0.125, 1);
    for (let i = 3; i >= -3; i -= 2) { PXS[n] = cx + half * i / 4; PYS[n] = base + Math.min(6, half * 0.22) * (1.2 - Math.abs(i) / 4); n++; }
    pixFill(ctx, n, color);
  }
  function clumps(ctx, b, x0, x1, base, h, spacing, most, seed, layers) {
    const w = x1 - x0, t = b.time;
    if (w < 8) return;
    const n = Math.max(2, Math.min(most, Math.round(w / spacing)));
    for (let i = 0; i < n; i++) {
      const s = seed + i * 13.7, x = x0 + w * (i + 0.15 + 0.7 * hash(s)) / n;
      const edge = Math.max(0, Math.min(1, Math.min(x - x0, x1 - x) / Math.max(16, w * 0.3)));
      const size = 0.35 + 0.65 * hash(s + 2), flick = 0.65 + 0.7 * noise(t * (2.6 + 2 * hash(s + 3)) + s);
      const hh = h * size * flick * (0.2 + 0.8 * edge), half = Math.min(30, w / n, h * 0.42) * (0.5 + 0.55 * hash(s + 4)) * (0.55 + 0.45 * edge);
      const lean = (noise(t * 1.7 + s) - 0.5) * 0.7, dy = Math.round(5 * hash(s + 5));
      const dim = hash(s + 6) < 0.3 ? 1 : 0;   // 몇 포기는 한 겹 어둡다
      for (let k = 0; k < layers.length - dim; k++) {
        const u = 1 - k * 0.27;
        tongue(ctx, x + (hash(s + 7 + k) - 0.5) * half * 0.4 * k, base + dy, half * u, hh * (1 - k * 0.3), lean, s + k * 3, layers[k], s - t * (5 + 2 * hash(s + 8)));
      }
    }
  }
  function fireBed(ctx, b, x0, x1, h, a, seed) {
    const y = F.groundY;
    ctx.globalAlpha = 0.75 * a; fireRow(ctx, b, x0, x1, y - 3, h * 0.35, seed + 1.1, '#7a1c14');   // 포기 사이를 잇는 낮은 불
    ctx.globalAlpha = 0.88 * a; clumps(ctx, b, x0, x1, y - 10, h * 1.35, 30, 13, seed + 3.3, ['#9c2418', '#d4521c']);
    ctx.globalAlpha = a; clumps(ctx, b, x0 + 6, x1 - 6, y, h * 0.9, 42, 11, seed + 71.9, ['#d4521c', '#f79a2c', '#ffd75a', '#fff1bd']);
    const count = Math.min(12, Math.round((x1 - x0) / 30));
    for (let k = 0; k < count; k++) {
      const p = (t01(b.time * (1.1 + hash(seed + k)) + hash(seed + k * 7.1))), x = x0 + (x1 - x0) * (0.08 + 0.84 * hash(seed + k * 3.3));
      const r = (2 + 4 * hash(seed + k * 5.5)) * (1 - p);
      ctx.globalAlpha = a * (1 - p);
      pixBlob(ctx, x + (hash(k) - 0.5) * 16 * p, y - h * 0.55 - h * 0.9 * p, r, r * 1.5, k * 9 + seed, p < 0.5 ? '#f0802a' : '#9c2418');
    }
    ctx.globalAlpha = 1;
  }
  const t01 = function (v) { return v - Math.floor(v); };
  function fireFront(ctx, b, x0, x1, a, seed) {
    ctx.globalAlpha = 0.95 * a; clumps(ctx, b, x0 + 14, x1 - 14, F.groundY + 5, 34, 48, 9, seed + 131.3, ['#b8361a', '#f0802a', '#ffd75a']);
    ctx.globalAlpha = 1;
  }

  const BLAST = { max: 10, life: 0.42, big: 0.6 };
  function addBlast(b, list, x, y, r, delay, life) {
    for (let i = list.length - 1; i >= 0; i--) if (b.time - list[i].at > list[i].life) list.splice(i, 1);
    if (list.length < BLAST.max) list.push({ x: x, y: y, r: r, at: b.time + delay, life: life || BLAST.life, seed: Math.round(x * 7 + y * 3) % 997 });
  }
  function petal(ctx, x, y, a, r0, r1, half, color) {
    const c = Math.cos(a), sn = Math.sin(a), sy = sn > 0 ? 0.5 : 0.92, len = r1 - r0;
    const put = function (i, far, side) { PXS[i] = x + c * far - sn * side; PYS[i] = y + (sn * far + c * side) * sy; };
    put(0, r0, half * 0.3); put(1, r0 + len * 0.4, half); put(2, r1, half * 0.12);
    put(3, r0 + len * 0.62, -half * 0.45); put(4, r0 + len * 0.3, -half * 0.9); put(5, r0, -half * 0.3);
    pixFill(ctx, 6, color);
  }
  function blastDraw(ctx, b, o, list) {
    if (!list) return;
    for (const p of list) {
      const age = b.time - p.at;
      if (age < 0 || age >= p.life) continue;
      const u = age / p.life, r = p.r, sd = p.seed, out = 1 - Math.pow(1 - u, 3), cy = p.y - 10 * u;
      const N = r > 100 ? 16 : 11, turn = hash(sd) * 6.28;
      if (u < 0.4) o.glow(p.x, F.groundY, r * 0.8, 1.8 * (1 - u * 2.2));
      const ro = r * (0.62 + 0.38 * out), ri = r * (0.08 + 0.75 * Math.max(0, u - 0.06));
      const ang = function (k) { return turn + k * Math.PI * 2 / N + (hash(sd + k * 41) - 0.5) * 0.45; };
      if (u > 0.3) {
        ctx.globalAlpha = 0.5 * Math.min(1, (u - 0.3) * 5) * (1 - u) / 0.7;
        for (let k = 0; k < 7; k++) {
          const t = turn + k * 0.9 + hash(sd + k * 3) * 0.5, lr = r * (0.11 + 0.1 * hash(sd + k * 5));
          pixBlob(ctx, p.x + Math.cos(t) * ro * 0.72, cy + Math.sin(t) * ro * (Math.sin(t) > 0 ? 0.35 : 0.65) - 18 * u, lr, lr * 0.85, sd + k * 11, k % 2 ? '#4a3430' : '#6a4636');
        }
      }
      if (u < 0.65) {
        ctx.globalAlpha = u < 0.35 ? 0.92 : 0.92 * (0.65 - u) / 0.3;
        for (const layer of [[1, 1, '#b8361a'], [0.7, 0.68, '#f0802a'], [0.4, 0.42, '#ffd75a']]) {
          for (let k = 0; k < N; k++) {
            if (layer[0] < 0.5 && k % 2) continue;
            const far = ro * (0.68 + 0.36 * hash(sd + k * 31)), half = r * (0.12 + 0.09 * hash(sd + k * 7));
            petal(ctx, p.x, cy, ang(k), ri, ri + (far - ri) * layer[0], half * layer[1], layer[2]);
          }
        }
      }
      if (u < 0.55) {
        ctx.globalAlpha = u < 0.3 ? 0.85 : 0.85 * (0.55 - u) / 0.25;
        for (let k = 0; k < 6; k++) {
          const t = ang(k * 2 + 1), far = ri + (ro - ri) * (0.2 + 0.3 * hash(sd + k * 53)), lr = r * (0.1 + 0.09 * hash(sd + k * 57));
          pixBlob(ctx, p.x + Math.cos(t) * far, cy + Math.sin(t) * far * (Math.sin(t) > 0 ? 0.45 : 0.85), lr, lr * 0.9, sd + k * 61, k % 3 ? '#f0802a' : '#ffd75a');
        }
      }
      if (age < 0.08) {
        ctx.globalAlpha = 0.95;
        for (const layer of [[1, '#ffd75a'], [0.55, '#fff1bd']]) {
          for (let k = 0; k < 14; k++) {
            const t = turn + k * Math.PI / 7, far = r * layer[0] * (k % 2 ? 0.24 : 0.5 + 0.18 * hash(sd + k * 9));
            PXS[k] = p.x + Math.cos(t) * far; PYS[k] = cy + Math.sin(t) * far * 0.8;
          }
          pixFill(ctx, 14, layer[1]);
        }
      }
      const floor = Math.min(F.groundY + 5, p.y + r * 0.5);
      ctx.globalAlpha = 0.65 * (1 - u);
      for (let k = 0; k < 4; k++) {
        const side = (k - 1.5) / 1.5, dr = r * (0.09 + 0.08 * hash(sd + k * 13)) * (0.6 + u);
        pixBlob(ctx, p.x + side * r * (0.4 + 0.5 * out), floor - 8 * u * hash(sd + k * 17), dr * 1.6, dr * 0.7, sd + k * 19, k % 2 ? '#8a6c48' : '#b59668');
      }
      ctx.globalAlpha = Math.max(0, 1 - u);
      ctx.fillStyle = '#ffd75a';
      for (let k = 0; k < 9; k++) {
        const t = -Math.PI * (0.03 + 0.94 * hash(sd + k * 23)), far = r * (0.6 + out * (0.35 + 0.5 * hash(sd + k * 29)));
        ctx.fillRect(snap(p.x + Math.cos(t) * far), snap(cy + Math.sin(t) * far + 40 * u * u), PX * 2, PX);
      }
    }
    ctx.globalAlpha = 1;
  }

  function bossBoom(b, s, x, y, r, dmg, anywhere) {
    if (!b.boss || b.boss.dead) return false;
    b.events.push({ t: 'explosion', x: x, y: y, r: r, dmg: dmg, src: 'skill', look: 'barrel', skill: s, anywhere: !!anywhere });
    return true;
  }

  function oilCast(b, s) {
    s.oil = { x0: F.carRightX + V.oil.from, x1: F.carRightX + V.oil.to, t: V.oil.wait, lit: false, age: 0 };
    b.events.push({ t: 'kitSfx', name: 'crate' });
    return true;
  }
  const inOil = function (oil, t) { const r = API.rectOf(t); return r.x1 >= oil.x0 && r.x0 <= oil.x1; };
  function oilShot(b, oil) {
    for (const bu of b.bullets) if (bu.owner === 'hero' && bu.x >= oil.x0 && bu.x <= oil.x1 && bu.y >= F.groundY - 110) return true;
    return false;
  }
  const bossInOil = function (b, oil) { return !!b.boss && !b.boss.dead && b.boss.exposed !== false && onGround(b, b.boss) && inOil(oil, b.boss); };
  function oilLight(b, s) {
    const oil = s.oil;
    oil.lit = true; oil.t = V.oil.burnSec; oil.age = 0; oil.seen = {};
    b.events.push({ t: 'kitSfx', name: 'flame' });
    if (!s.up) return;
    oil.onBoss = bossInOil(b, oil);   // 아래 폭발이 곧 보스에 한 번 센 것
    const dmg = API.gunStats(b).skillDmg * V.oil.blastMul, mid = (oil.x0 + oil.x1) / 2, half = (oil.x1 - oil.x0) / 2;
    bossBoom(b, s, mid, F.groundY - 34, half * 0.6, dmg);
    const blasts = s.blasts || (s.blasts = []);   // 가운데 큰 것 하나, 이어서 양 끝으로 번지는 넷
    addBlast(b, blasts, mid, F.groundY - 44, Math.min(170, half * 0.85), 0, BLAST.big);
    const AT = [0.08, 0.28, 0.72, 0.92], SIZE = [52, 74, 80, 58], DELAY = [0.16, 0.08, 0.11, 0.2];
    for (let i = 0; i < 4; i++) addBlast(b, blasts, oil.x0 + half * 2 * AT[i] + (hash(i * 3) - 0.5) * 24, F.groundY - 22 - 20 * hash(i * 5), SIZE[i], DELAY[i]);
    asSkill(b, function () {
      for (const t of live(b)) {
        if (!onGround(b, t) || !inOil(oil, t)) continue;
        const c = API.centerOf(t);
        API.hurt(b, t, dmg, 10, 'hero', c.x, c.y, null);
      }
    });
    b.events.push({ t: 'kitSfx', name: 'bomb', shake: 5 });
  }
  function oilTick(b, s, dt) {
    const oil = s.oil;
    if (!oil) return;
    oil.t -= dt; oil.age += dt;
    if (!oil.lit) {
      if (oilShot(b, oil) || live(b).some(function (t) { return t.burn && onGround(b, t) && inOil(oil, t); })) oilLight(b, s);
      else if (oil.t <= 0) s.oil = null;
      return;
    }
    if (oil.t <= 0) { s.oil = null; return; }
    if (!oil.onBoss && bossInOil(b, oil)) {   // 불이 보스에 옮겨붙어 한 번 치솟는다(굴착 기계 약점 1/4, 옛 기름통과 같은 몫)
      oil.onBoss = true;
      b.events.push({ t: 'explosion', x: API.rectOf(b.boss).x0 + 30, y: F.groundY - 40, r: 34, dmg: 0, src: 'skill', look: 'barrel', skill: s });
    }
    API.skillBoss(b, s, true);   // 약탈단 열차: 불바다가 타는 동안 표식을 한 번 깎는다
    API.skillMarks(b, function (h) { return onGround(b, h) && inOil(oil, h); }, oil.seen);
    const dps = API.gunStats(b).skillDmg * V.oil.dps;
    for (const t of live(b)) if (onGround(b, t) && inOil(oil, t)) API.ignite(b, t, dps, 0.6, true);
  }
  function oilDraw(ctx, b, o, s) {
    const oil = s.oil;
    if (!oil) return;
    const y = F.groundY, w = (oil.x1 - oil.x0) * (oil.lit ? 1 : Math.min(1, oil.age / 0.3));
    const fade = Math.min(1, oil.t / (oil.lit ? 0.5 : 1));
    ctx.globalAlpha = 0.9 * fade;
    for (let i = 0; i < 11; i++) {   // 검은 기름 얼룩(크기가 제각각)과 누런 윤기
      const x = oil.x0 + (i + 0.3 + 0.4 * hash(i * 3)) / 11 * w, dy = 8 * hash(i * 5) - 1, rx = w / 22 + w / 18 * hash(i * 7);
      pixBlob(ctx, x, y + dy, rx, 4 + 4 * hash(i * 11), i * 17, '#1c130a');
      ctx.fillStyle = '#9a7636'; ctx.fillRect(snap(x - 6 - 6 * hash(i)), snap(y + dy - 3), snap(6 + 8 * hash(i * 13)), PX);
    }
    ctx.globalAlpha = 1;
    if (!oil.lit) return;
    for (let i = 0; i < 4; i++) o.glow(oil.x0 + (i + 0.5) * w / 4 + (hash(i * 9) - 0.5) * 30, y - 4 + 9 * hash(i * 4), w / (9 + 4 * hash(i)), 1.7 * fade);
    fireBed(ctx, b, oil.x0, oil.x1, 40, fade, 3);
    o.embers((oil.x0 + oil.x1) / 2, y - 20, w, 64, b.time, 5, 20, fade);
  }
  function oilFront(ctx, b, o, s) {
    const oil = s.oil;
    if (oil && oil.lit) fireFront(ctx, b, oil.x0, oil.x1, Math.min(1, oil.t / 0.5), 3);
    blastDraw(ctx, b, o, s.blasts);
  }

  function popCast(b, s) {
    const list = live(b).filter(function (t) { return t.burn || t.emb > 0; });
    if (!list.length) return false;
    const sd = API.gunStats(b).skillDmg;
    const spots = list.map(function (t) { const c = API.centerOf(t); return { t: t, x: c.x, y: c.y, emb: t.emb || 0, size: t.w * t.h, body: (t.w + t.h) / 2 }; });
    let lead = spots[0];
    for (const p of spots) if (p.size > lead.size) lead = p;
    const counted = bossBoom(b, s, lead.x, lead.y, 64 + lead.emb * 4, sd * V.pop.mul, true);
    API.skillMarks(b, function (h) { return list.indexOf(h) >= 0; });   // 터지는 적의 공격 예고를 먼저 막는다
    const blasts = s.blasts || (s.blasts = []);
    spots.forEach(function (p, i) {
      const r = Math.max(60, Math.min(135, p.body * (1.1 + 0.2 * hash(i * 7 + p.x)) + p.emb * 3));
      addBlast(b, blasts, p.x, p.y - 6, r, (i % 5) * 0.04 + 0.04 * hash(i * 3 + 1));
      p.t.burn = null; p.t.emb = 0;
    });
    if (!counted) b.events.push({ t: 'kitSfx', name: 'bomb' });
    asSkill(b, function () {
      for (const p of spots) API.hurt(b, p.t, sd * (V.pop.mul + p.emb * V.pop.emberMul), 6, 'hero', p.x, p.y, null);
    });
    b.events.push({ t: 'kitSfx', name: 'flame', shake: 4 });
    if (s.up) {   // 강화: 터진 뒤에도 불이 남는다(적에게, 그리고 그 자리 땅에)
      const fires = s.fires || (s.fires = []);
      for (const p of spots) {
        API.ignite(b, p.t, sd * V.pop.reDps, V.pop.reSec, true);
        if (fires.length < 10 && !fires.some(function (f) { return Math.abs(f.x - p.x) < V.pop.fireHalf; })) fires.push({ x: p.x, t: V.pop.fireSec });
      }
    }
    return true;
  }
  function popTick(b, s, dt) {
    if (!s.fires || !s.fires.length) return;
    const dps = API.gunStats(b).skillDmg * V.pop.reDps;
    for (const f of s.fires) {
      f.t -= dt;
      for (const t of live(b)) {
        if (!onGround(b, t)) continue;
        const r = API.rectOf(t);
        if (r.x1 >= f.x - V.pop.fireHalf && r.x0 <= f.x + V.pop.fireHalf) API.ignite(b, t, dps, 0.6, true);
      }
    }
    s.fires = s.fires.filter(function (f) { return f.t > 0; });
  }
  function popDraw(ctx, b, o, s) {
    if (!s.fires) return;
    for (const f of s.fires) {
      const a = Math.min(1, f.t / 0.5), h = V.pop.fireHalf;
      o.glow(f.x, F.groundY, h + 6, 2 * a);
      fireBed(ctx, b, f.x - h - 4, f.x + h + 4, 28, a, Math.round(f.x / 11));
      o.embers(f.x, F.groundY - 16, h * 2, 44, b.time, Math.round(f.x / 11), 6, a);
    }
  }
  function popFront(ctx, b, o, s) { blastDraw(ctx, b, o, s.blasts); }

  KIT.gun('flamer', { hero: HERO, base: 'lmg', name: '화염방사기', desc: '굵은 불줄기가 조준을 조금 늦게 따라온다',
    ups: [{ name: '장거리 화염방사기', desc: '불줄기가 더 길어진다' }, { name: '고열 화염방사기', desc: '바로 앞의 적에게 훨씬 아프다' }],
    values: { desc: '굵은 불줄기가 조준을 조금 늦게 따라온다', dmg: 40, interval: 0.07, mag: 60, reload: 2.0, spread: 0, bloom: 0, bloomMax: 0, pierce: 99, push: 0.6, speed: 900, closeBurn: null, skillDmg: SKILL_DMG },
    hold: flameHold, move: flameMove, ground: flameGround, dmg: flameDmg, drawFront: flameDraw });
  KIT.gun('emberg', { hero: HERO, base: 'lmg', name: '엠버 건', desc: '쌓인 불씨가 장전할 때 한꺼번에 터진다',
    ups: [{ name: '멀티 엠버', desc: '한 적에게 불씨가 더 많이 붙는다' }, { name: '스프레드 엠버', desc: '터질 때 옆 적에게 옮겨 붙는다' }],
    values: { desc: '쌓인 불씨가 장전할 때 한꺼번에 터진다', dmg: 44, mag: 45, reload: 1.7, pierce: 1, closeBurn: null, skillDmg: SKILL_DMG },
    hit: emberHit, reload: emberPop, drawFront: emberDraw });
  KIT.gun('cracker', { hero: HERO, base: 'lmg', name: '플레어 런처', desc: '눌러 모았다가 놓으면 휘어 날아가 적을 찾는다',
    ups: [{ name: '맥스 플레어', desc: '플레어를 더 많이 모은다' }, { name: '클러스터 플레어', desc: '터진 자리에서 작은 플레어로 갈라진다' }],
    values: { desc: '눌러 모았다가 놓으면 휘어 날아가 적을 찾는다', dmg: 108, interval: 0.1, mag: 24, reload: 1.8, spread: 0, bloom: 0, bloomMax: 0, pierce: 0, push: 8, speed: 760, closeBurn: null, skillDmg: SKILL_DMG },
    stats: function (g, up) { if (up === 1) { g.mag = V.flare.moreMag; g.interval *= 0.7; g.reload *= 0.85; } },
    hold: flareHold, release: flareRelease, move: flareMove, hit: flareHit, reload: flareReload, drawFront: flareDraw });

  KIT.skill('ignea1', { hero: HERO, slot: 1, name: '불바다', desc: '뒤쪽 길에 기름을 뿌리고 쏘면 불이 붙는다', cd: 24, icon: 'oilspread', up: { desc: '불이 붙는 순간 한 번 크게 터진다' },
    cast: oilCast, tick: oilTick, drawBack: oilDraw, drawFront: oilFront });
  KIT.skill('ignea2', { hero: HERO, slot: 2, name: '대폭발', desc: '불타는 적이 모두 터진다', cd: 20, icon: 'detonate', up: { desc: '터진 뒤에도 불이 남는다' },
    cast: popCast, tick: popTick, drawBack: popDraw, drawFront: popFront });
})(typeof window !== 'undefined' ? window : globalThis);
