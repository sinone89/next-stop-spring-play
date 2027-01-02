(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const HERO = 'natans';
  const API = KIT.api, F = D.FIELD;

  const V = {
    chain: { sec: 4, cap: 3, longCap: 6, share: 0.5, heavyShare: 0.8, wrapMax: 5, wrapAdd: 0.08 },
    bolt: { every: 3, fastEvery: 2, mul: 3, len: 1150, width: 14, fatWidth: 20, burstWait: 0.22, burstMul: 0.5, burstR: 35, pierceMul: 1.3, lastMul: 2 },
    coil: { life: 2.2, longLife: 3.4, r: 120, wideR: 190, every: 0.25, dps: 150, pierceMul: 1.1, sightMul: 2 },
    net: { r: 160, wideR: 270, fly: 0.22, hold: 3.2, slow: 4.5, fall: 620, rise: 220 },
    rod: { sec: 6, mul: 3, share: 0.6 },
  };
  const SKILL_DMG = D.GUNS.harpoon.dmg;   // 스킬 세기는 어느 총을 들어도 시작 총의 것과 같다

  const live = function (b) { return API.targets(b).filter(function (t) { return !t.dead; }); };
  const gunDmg = function (b, g) { return g.dmg * b.tune.bulletDmgMul; };
  const has = function (b, id) { return !!(b.charms && b.charms.indexOf(id) >= 0); };
  function gunHit(b, t, dmg, x, y, push, fx) {
    const bu = { kit: b.gunKit, owner: 'hero', gun: b.hero.gun, x: x, y: y, dmg: dmg, hits: [] };
    let d = dmg;
    if (b.on.dmg) for (const f of b.on.dmg) d = f(b, t, bu, d);
    const was = b.curBu;
    b.curBu = bu;
    API.hurt(b, t, d, push || 0, 'hero', x, y, fx || null);
    b.curBu = was;
  }
  function zig(x0, y0, x1, y1, seed, amp) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(3, Math.round(len / 36));
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len, pts = [x0, y0];
    for (let i = 1; i < n; i++) {
      const h = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, k = (i % 2 ? 1 : -1) * (0.45 + (h - Math.floor(h)) * 0.55) * amp;
      pts.push(x0 + (x1 - x0) * i / n + nx * k, y0 + (y1 - y0) * i / n + ny * k);
    }
    pts.push(x1, y1);
    return pts;
  }
  function strokePts(ctx, pts, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  }
  function arc(ctx, pts, w) {
    ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
    strokePts(ctx, pts, w + 4, '#163a5e');
    strokePts(ctx, pts, w, '#5fc4ff');
    strokePts(ctx, pts, Math.max(1.5, w * 0.35), '#ffffff');
  }
  const PX = 2;
  const snap = function (v) { return Math.round(v / PX) * PX; };
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function pixLine(ctx, x0, y0, x1, y1, w) {
    const flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    const a0 = flat ? x0 : y0, a1 = flat ? x1 : y1, b0 = flat ? y0 : x0, b1 = flat ? y1 : x1;
    const slope = a1 === a0 ? 0 : (b1 - b0) / (a1 - a0), thick = Math.max(PX, snap(w * Math.sqrt(1 + slope * slope)));
    const hi = snap(Math.max(a0, a1));
    let from = snap(Math.min(a0, a1)), at = null;
    for (let a = from; a <= hi + PX; a += PX) {
      const v = a <= hi ? snap(b0 + slope * (a + PX / 2 - a0) - thick / 2) : null;
      if (v === at) continue;
      if (at !== null) { if (flat) ctx.fillRect(from, at, a - from, thick); else ctx.fillRect(at, from, thick, a - from); }
      from = a; at = v;
    }
  }
  const JMAX = 48, JX = new Float32Array(JMAX), JY = new Float32Array(JMAX);
  function jag(x0, y0, x1, y1, seed, amp, step) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    let n = 1, d = 0;
    JX[0] = x0; JY[0] = y0;
    for (let i = 1; n < JMAX - 1; i++) {
      const h = hash(seed * 3.1 + i * 17.7);
      d += step * (0.3 + 1.9 * h * h);
      if (d >= len - step * 0.4) break;
      const ramp = Math.min(40, len * 0.3), k = (hash(seed * 5.3 + i * 9.1) - 0.5) * 2;   // 양 끝 가까이에서는 덜 꺾인다
      const off = amp * k * (0.4 + Math.abs(k)) * Math.min(1, d / ramp, (len - d) / ramp);
      JX[n] = x0 + ux * d - uy * off; JY[n] = y0 + uy * d + ux * off; n++;
    }
    JX[n] = x1; JY[n] = y1;
    return n + 1;
  }
  const VOLT = ['#1c4a86', '#5fc4ff', '#ffffff'];
  function lightning(ctx, x0, y0, x1, y1, seed, amp, step, w, forks) {
    const n = jag(x0, y0, x1, y1, seed, amp, step), dir = Math.atan2(y1 - y0, x1 - x0);
    for (let pass = 0; pass < 3; pass++) {
      const pw = pass === 0 ? w + 4 : pass === 1 ? w : Math.max(2, w * 0.4);
      ctx.fillStyle = VOLT[pass];
      for (let i = 0; i + 1 < n; i++) pixLine(ctx, JX[i], JY[i], JX[i + 1], JY[i + 1], pw * (0.7 + 0.6 * hash(seed + i * 3)));
      for (let f = 0; f < forks; f++) {
        const i = 1 + Math.floor(hash(seed * 1.7 + f * 31) * Math.max(1, n - 2)), long = Math.min(70, 16 + w * 2 + 46 * hash(seed + f * 13));
        const a = dir + (f % 2 ? 1 : -1) * (0.45 + 0.6 * hash(seed + f * 7)), mx = JX[i] + Math.cos(a) * long * 0.55, my = JY[i] + Math.sin(a) * long * 0.55;
        const a2 = a + (hash(seed + f * 19) - 0.5) * 1.6, ex = mx + Math.cos(a2) * long * 0.5, ey = my + Math.sin(a2) * long * 0.5;
        pixLine(ctx, JX[i], JY[i], mx, Math.min(F.groundY, my), pw * 0.55);
        pixLine(ctx, mx, Math.min(F.groundY, my), ex, Math.min(F.groundY, ey), pw * 0.4);
      }
    }
  }

  const LINKS = {}, ANGLES = 16;
  function linkRects(flat, turn, k) {
    const key = (flat ? 'f' : 'e') + turn + ':' + k;
    if (LINKS[key]) return LINKS[key];
    const ang = turn * Math.PI / ANGLES, c = Math.cos(ang), s = Math.sin(ang), R = Math.ceil(10 * k / PX) * PX;
    const inside = function (u, v, rx, ry) { const a = u / rx, b = v / ry; return a * a * a * a + b * b * b * b <= 1; };
    const out = [];
    for (let y = -R; y < R; y += PX) {
      let from = 0, color = null;
      for (let x = -R; x <= R; x += PX) {
        const u = ((x + 1) * c + (y + 1) * s) / k, v = (-(x + 1) * s + (y + 1) * c) / k;
        let col = null;
        if (x < R) {
          if (flat) { if (inside(u, v, 8.6, 6.8) && !inside(u, v, 3.4, 1.6)) col = inside(u, v, 7.2, 5.4) && !inside(u, v, 4.8, 3) ? (v < 0 ? '#c3ccd7' : '#78838f') : '#1b1e23'; }
          else if (inside(u, v, 8, 3.4)) col = inside(u, v, 6.6, 1.9) ? (v < 0 ? '#dfe6ee' : '#8f9aa8') : '#1b1e23';
        }
        if (col === color) continue;
        if (color) out.push(from, y, x - from, color);
        from = x; color = col;
      }
    }
    return (LINKS[key] = out);
  }
  function chainLine(ctx, x0, y0, x1, y1, sag, k) {
    k = k || 1;
    const dx = x1 - x0, dy = y1 - y0, n = Math.min(60, Math.max(1, Math.round(Math.hypot(dx, dy) / (11.5 * k))));
    for (let pass = 0; pass < 2; pass++) {   // 납작한 고리를 먼저, 그 구멍을 지나는 선 고리를 위에
      for (let i = pass; i <= n; i += 2) {
        const u = i / n, x = snap(x0 + dx * u), y = snap(y0 + dy * u + Math.sin(u * Math.PI) * sag);
        const ang = Math.atan2(dy + Math.cos(u * Math.PI) * Math.PI * sag, dx), turn = ((Math.round(ang * ANGLES / Math.PI) % ANGLES) + ANGLES) % ANGLES;
        const r = linkRects(pass === 0, turn, k);
        for (let j = 0; j < r.length; j += 4) { ctx.fillStyle = r[j + 3]; ctx.fillRect(x + r[j], y + r[j + 1], r[j + 2], PX); }
      }
    }
  }

  const chainState = function (b) { return b.chn || (b.chn = { links: [], ttl: 0, solo: null, wrap: 0 }); };
  function chainTick(b, g, dt) {
    const s = chainState(b);
    s.links = s.links.filter(function (t) { return !t.dead; });
    if (s.solo && s.solo.dead) { s.solo = null; s.wrap = 0; }
    if (s.ttl > 0) { s.ttl -= dt; if (s.ttl <= 0) { s.links = []; s.solo = null; s.wrap = 0; } }
  }
  function chainDmg(b, t, bu, dmg) {
    const s = b.chn;
    return s && s.solo === t ? dmg * (1 + s.wrap * V.chain.wrapAdd) : dmg;
  }
  function chainHit(b, t, bu) {
    const s = chainState(b);
    const others = s.links.filter(function (o) { return o !== t && !o.dead; });
    if (others.length) {
      const share = bu.dmg * (b.gunUp === 2 ? V.chain.heavyShare : V.chain.share);
      for (const o of others) { const c = API.centerOf(o); API.hurt(b, o, share, 0, 'hero', c.x, c.y, null); }
      s.solo = null; s.wrap = 0;
    } else {
      s.wrap = s.solo === t ? Math.min(V.chain.wrapMax, s.wrap + 1) : 1;
      s.solo = t;
    }
    const i = s.links.indexOf(t);
    if (i >= 0) s.links.splice(i, 1);
    if (!t.dead) s.links.push(t);
    while (s.links.length > (b.gunUp === 1 ? V.chain.longCap : V.chain.cap)) s.links.shift();
    s.ttl = V.chain.sec;
    b.events.push({ t: 'kitSfx', name: 'railJoint' });
    return false;
  }
  function chainDraw(ctx, b) {
    const s = b.chn;
    if (!s) return;
    const links = s.links.filter(function (t) { return !t.dead; }), big = b.gunUp === 2 ? 1.6 : 1;
    for (let i = 1; i < links.length; i++) {
      const p = API.centerOf(links[i - 1]), q = API.centerOf(links[i]);
      chainLine(ctx, p.x, p.y, q.x, q.y, 14, big);
    }
    if (links.length === 1) {   // 혼자: 몸에 감긴 사슬의 바퀴 수
      const r = API.rectOf(links[0]), c = API.centerOf(links[0]), w = (r.x1 - r.x0) * 0.36, h = r.y1 - r.y0;
      for (let k = 0; k < s.wrap; k++) {
        const y = c.y - h * 0.22 + k * Math.min(10, h * 0.11);
        chainLine(ctx, c.x - w, y - 4, c.x + w, y + 4, 6, big);
      }
    } else for (const t of links) { const c = API.centerOf(t); chainLine(ctx, c.x - 9, c.y - 8, c.x + 9, c.y + 8, 3, big * 0.85); }   // 몸통에 비스듬히 걸친 사슬
  }

  const boltState = function (b) { return b.blt || (b.blt = { n: 0, fx: [], burst: [] }); };
  function boltShot(b, g, sh) {
    const s = boltState(b);
    s.n += 1;
    if (s.n % (b.gunUp === 1 ? V.bolt.fastEvery : V.bolt.every)) return false;
    const m = API.muzzle(b), fat = b.gunUp === 2, half = fat ? V.bolt.fatWidth : V.bolt.width;
    const dx = Math.cos(m.ang), dy = Math.sin(m.ang);
    let len = V.bolt.len;
    if (dy > 0) len = Math.min(len, (F.groundY - m.my) / dy);   // 땅에서 멈춘다
    const dmg = gunDmg(b, g) * V.bolt.mul * (has(b, 'piercer') ? V.bolt.pierceMul : 1) * (sh && sh.last ? V.bolt.lastMul : 1);
    const fx = sh && sh.burn ? { burn: { dps: sh.burn.dps * V.bolt.mul, t: sh.burn.t } } : null;   // 불도 번개 세기만큼
    const hits = [];
    for (const t of live(b)) {
      const r = API.rectOf(t);
      for (let d = 0; d <= len; d += 10) {
        const x = m.mx + dx * d, y = m.my + dy * d;
        if (x >= r.x0 - half && x <= r.x1 + half && y >= r.y0 - half && y <= r.y1 + half) { hits.push({ t: t, x: x, y: y, d: d }); break; }
      }
    }
    hits.sort(function (p, q) { return p.d - q.d; });
    for (const h of hits) {
      gunHit(b, h.t, dmg, h.x, h.y, 6, fx);
      if (sh && sh.ammo === 'chill') h.t.chillT = D.AMMO.chill.t;
      if (fat) s.burst.push({ e: h.t, x: h.x, y: h.y, t: V.bolt.burstWait, dmg: dmg * V.bolt.burstMul });
    }
    const frag = sh && sh.frag;
    if (frag) {   // 파편탄: 맞은 자리마다 터진다. 한 적은 번개 한 번에 파편 한 번만
      const fd = frag.dmg * V.bolt.mul;
      for (const h of hits) b.events.push({ t: 'explosion', x: h.x, y: h.y, r: frag.r, dmg: fd, src: 'frag' });
      for (const t of live(b)) {
        const r = API.rectOf(t), p = API.centerOf(t);
        if (hits.some(function (h) { return Math.hypot(h.x - Math.max(r.x0, Math.min(h.x, r.x1)), h.y - Math.max(r.y0, Math.min(h.y, r.y1))) <= frag.r; })) gunHit(b, t, fd, p.x, p.y);
      }
    }
    const life = fat ? 0.42 : 0.22;   // 그림이 남는 시간(강화 2는 한 번 더 터지는 때까지 보인다)
    const v = API.viewMuzzle(b);   // 그림만: 보이는 총구에서 시작해 판정 길의 끝으로 잇는다
    s.fx.push({ x0: m.mx, y0: m.my, ox: v.mx - m.mx, oy: v.my - m.my, x1: m.mx + dx * len, y1: m.my + dy * len, w: fat ? 16 : 7, t: life, life: life, fat: fat, seed: s.n * 37 });
    b.events.push({ t: 'kitSfx', name: 'bolt', shake: fat ? 3 : 2 });
    return true;
  }
  function boltTick(b, g, dt) {
    const s = boltState(b);
    for (const f of s.fx) f.t -= dt;
    const pops = s.pops || (s.pops = []);
    for (const p of pops) p.t -= dt;
    s.pops = pops.filter(function (p) { return p.t > 0; });
    for (const p of s.burst) {
      p.t -= dt;
      if (p.t > 0) continue;
      if (s.pops.length < 8) s.pops.push({ x: p.x, y: p.y, t: 0.2 });
      b.events.push({ t: 'explosion', x: p.x, y: p.y, r: V.bolt.burstR, dmg: p.dmg, src: 'frag' });
      if (!p.e.dead) gunHit(b, p.e, p.dmg, p.x, p.y, 4);   // 맞았던 그 적만 한 번 더
    }
    s.fx = s.fx.filter(function (f) { return f.t > 0; });
    s.burst = s.burst.filter(function (p) { return p.t > 0; });
  }
  function boltDraw(ctx, b, o) {
    const s = b.blt;
    if (!s) return;
    for (const f of s.fx) {
      const age = f.life - f.t, frame = Math.floor(age / 0.05);
      const again = f.fat && age >= V.bolt.burstWait && age < V.bolt.burstWait + 0.09;   // 한 번 더 터지는 순간
      const w = f.fat ? (age < 0.09 || again ? f.w : f.w * 0.45) : (age < 0.08 ? f.w : f.w * 0.6);
      ctx.globalAlpha = Math.min(1, f.t / 0.1);
      lightning(ctx, f.x0 + (f.ox || 0), f.y0 + (f.oy || 0), f.x1, f.y1, f.seed + frame * 7, f.fat ? 22 : 15, 34, w, w > 9 ? 3 : 2);
    }
    for (const p of s.pops || []) {   // 맞은 자리에서 터지는 전기: 흰 알 · 사방 번개 · 튀는 점
      const u = 1 - p.t / 0.2, frame = Math.floor(b.time * 22);
      ctx.globalAlpha = Math.min(1, p.t / 0.08);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + hash(frame + i) * 0.7, far = 22 + 30 * u + 14 * hash(i * 5 + frame);
        lightning(ctx, p.x, p.y, p.x + Math.cos(a) * far, Math.min(F.groundY, p.y + Math.sin(a) * far), frame * 11 + i, 7, 12, 3, 0);
      }
      const core = snap(18 * (1 - u));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(snap(p.x) - core / 2, snap(p.y) - core / 2 - 2, core, core + 4);
      ctx.fillRect(snap(p.x) - core / 2 - 4, snap(p.y) - core / 2 + 2, core + 8, Math.max(0, core - 4));
      ctx.fillStyle = '#bfe6ff';
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628 + hash(i) * 0.5, far = 16 + 46 * u * (0.7 + 0.6 * hash(i * 3));
        ctx.fillRect(snap(p.x + Math.cos(a) * far), snap(p.y + Math.sin(a) * far), PX * 2, PX * 2);
      }
    }
    ctx.globalAlpha = 1;
    const every = b.gunUp === 1 ? V.bolt.fastEvery : V.bolt.every;
    if (s.n % every === every - 1 && b.hero.reloadT <= 0) {
      const m = API.viewMuzzle(b), k = Math.floor(b.time * 14);
      for (let i = 0; i < 3; i++) {
        const a = k * 2.1 + i * 2.09;
        lightning(ctx, m.mx, m.my, m.mx + Math.cos(a) * 20, m.my + Math.sin(a) * 20, k * 3 + i, 5, 9, 2, 0);
      }
    }
  }

  const coilR = function (b) { return (b.gunUp === 2 ? V.coil.wideR : V.coil.r) * (has(b, 'piercer') ? D.CHARMS.piercer.blastMul : 1); };
  function coilBullet(b, g, bu) {
    bu.noDraw = true;
    bu.coil = { age: 0, zap: 0.08, arcs: [], arcT: 0 };
  }
  function coilMove(b, bu, dt) {
    const c = bu.coil;
    if (!c) return false;
    c.age += dt; c.arcT -= dt; c.zap -= dt;
    if (c.age >= (b.gunUp === 1 ? V.coil.longLife : V.coil.life)) {
      bu.dead = true;
      b.events.push({ t: 'explosion', x: bu.x, y: bu.y, r: 24, dmg: 0, src: 'frag' });
      return true;
    }
    if (c.zap <= 0) {
      c.zap = V.coil.every;
      const R = coilR(b), dmg = V.coil.dps * V.coil.every * b.tune.bulletDmgMul * (has(b, 'piercer') ? V.coil.pierceMul : 1);
      c.arcs = [];
      for (const t of live(b)) {
        const r = API.rectOf(t);
        if (Math.hypot(bu.x - Math.max(r.x0, Math.min(bu.x, r.x1)), bu.y - Math.max(r.y0, Math.min(bu.y, r.y1))) > R) continue;
        const p = API.centerOf(t);
        gunHit(b, t, has(b, 'sight') && t.hp >= t.maxHp ? dmg * V.coil.sightMul : dmg, p.x, p.y);
        c.arcs.push(p.x, p.y);
      }
      c.arcT = 0.14;
      if (c.arcs.length) b.events.push({ t: 'kitSfx', name: 'bolt' });
    }
    return false;
  }
  function coilGround(b, bu) {
    bu.y = F.groundY - 14; bu.vx = Math.max(bu.vx, Math.hypot(bu.vx, bu.vy) * 0.9); bu.vy = 0;
    return true;
  }
  const BALL = 20;
  function coilBall(ctx, x, y, spin) {
    const cx = snap(x), cy = snap(y);
    const span = function (dy, r) { const u = (dy + PX / 2) / r; return u * u >= 1 ? 0 : snap(r * Math.sqrt(1 - u * u)); };
    const row = function (from, to, dy, color) { if (to > from) { ctx.fillStyle = color; ctx.fillRect(cx + from, cy + dy, to - from, PX); } };
    for (let dy = -BALL; dy < BALL; dy += PX) {   // 쇠공
      const rim = span(dy, BALL), half = span(dy, BALL - 3);
      row(-rim, rim, dy, '#14171c');
      row(-half, half, dy, dy < -9 ? '#a7b2c0' : dy < 7 ? '#6e7887' : '#4a535f');
    }
    for (let dx = -BALL - 2; dx < BALL + 2; dx += PX) {   // 허리에 감은 구리선(가운데가 앞으로 불룩하다)
      const u = (dx + 1) / (BALL + 2), top = cy - 10 + snap(6 * (1 - u * u));
      const turn = (((dx - snap(spin)) % 6) + 6) % 6, side = Math.abs(u) > 0.68;
      ctx.fillStyle = '#14171c'; ctx.fillRect(cx + dx, top - 2, PX, 16);
      if (turn >= 4) continue;   // 감은 선 사이의 골
      ctx.fillStyle = turn < 2 ? (side ? '#c5763a' : '#ffc886') : (side ? '#8a4a20' : '#d5823c'); ctx.fillRect(cx + dx, top, PX, 12);
      ctx.fillStyle = '#7a3f1b'; ctx.fillRect(cx + dx, top + 8, PX, 4);
    }
    ctx.fillStyle = '#eef4ff'; ctx.fillRect(cx - 8, cy - 16, 6, 2); ctx.fillRect(cx - 12, cy - 14, 4, 2);
    ctx.fillStyle = '#c9d2dc'; ctx.fillRect(cx - 2, cy + 14, 4, 2); ctx.fillRect(cx + 8, cy + 12, 2, 2); ctx.fillRect(cx - 10, cy + 12, 2, 2);   // 못 머리
  }
  function coilDraw(ctx, b) {
    for (const bu of b.bullets) {
      const c = bu.coil;
      if (!c || bu.dead) continue;
      const frame = Math.floor(b.time * 30);
      if (c.arcT > 0) {
        for (let i = 0; i < c.arcs.length && i < 24; i += 2) {
          if (hash(frame * 1.3 + i * 7.9) < 0.35) continue;
          const tx = c.arcs[i], ty = c.arcs[i + 1], a = Math.atan2(ty - bu.y, tx - bu.x) + (hash(frame + i) - 0.5) * 2.4;   // 공의 옆구리에서도 나간다
          lightning(ctx, bu.x + Math.cos(a) * BALL, bu.y + Math.sin(a) * BALL, tx, ty, frame * 13 + i, 20, 15, 2, 1);
        }
      }
      const pop = Math.floor(b.time * 20), wide = b.gunUp === 2, sparks = wide ? 9 : 6;
      for (let i = 0; i < sparks; i++) {
        const a = hash(pop * 7 + i * 13) * Math.PI * 2, far = BALL + 5 + (wide ? 16 : 10) * hash(pop + i * 29);
        lightning(ctx, bu.x + Math.cos(a) * BALL, bu.y + Math.sin(a) * BALL, bu.x + Math.cos(a) * far, bu.y + Math.sin(a) * far, pop * 5 + i, 4, 6, 2, 0);
      }
      coilBall(ctx, bu.x, bu.y, c.age * 40);
    }
  }

  function isBig(t) { const d = D.ENEMIES[t.type]; return !!(t.elite || t.type === 'truck' || t.type === 'shield' || (d && d.big)); }
  function netCast(b, s, x, y) {
    const m = API.viewMuzzle(b);   // 날아가는 그림의 시작점. 그물이 떨어지는 자리는 (x, y)
    s.net = { x: x, y: y, sx: m.mx, sy: m.my, r: s.up ? V.net.wideR : V.net.r, t: 0, done: false };
    b.events.push({ t: 'kitSfx', name: 'launch' });
    return true;
  }
  function netLand(b, s) {
    const n = s.net, caught = s.caught || (s.caught = []);
    let slowed = false;
    const inNet = function (t) { const r = API.rectOf(t); return Math.hypot(n.x - Math.max(r.x0, Math.min(n.x, r.x1)), n.y - Math.max(r.y0, Math.min(n.y, r.y1))) <= n.r; };
    API.skillMarks(b, inNet);   // 걸린 적의 공격 예고를 막는다 (돌진하던 멧돼지는 그 자리에서 멎는다)
    if (b.boss && !b.boss.dead && b.boss.exposed !== false && inNet(b.boss)) API.skillBoss(b, s);
    for (const t of live(b)) {
      if (!inNet(t)) continue;
      if (t === b.boss || isBig(t)) { slowed = true; t.chillT = Math.max(t.chillT || 0, V.net.slow); continue; }
      t.hold = Math.max(t.hold || 0, V.net.hold);
      const old = caught.findIndex(function (c) { return c.e === t; });
      if (old < 0) caught.push({ e: t, alt: t.kind === 'air' ? t.alt : null });
    }
    const off = Math.max(0, F.groundY - 60 - n.y, n.y - F.groundY), half = Math.sqrt(Math.max(0, n.r * n.r - off * off));
    s.rug = half < 40 ? null : { x: n.x, half: half, t: 0, life: slowed ? V.net.slow : V.net.hold };
    b.events.push({ t: 'kitSfx', name: 'place', shake: 2 });
  }
  function netTick(b, s, dt) {
    const n = s.net;
    if (s.rug && (s.rug.t += dt) >= s.rug.life) s.rug = null;
    if (n) {
      n.t += dt;
      if (!n.done && n.t >= V.net.fly) { n.done = true; netLand(b, s); }
      if (n.t >= V.net.fly + 0.5) s.net = null;
    }
    if (s.rug || (n && n.done)) API.skillBoss(b, s, true);   // 약탈단 열차: 그물이 깔려 있는 동안 표식을 한 번 깎는다
    if (!s.caught || !s.caught.length) return;
    s.caught = s.caught.filter(function (c) {
      const e = c.e;
      if (e.dead) return false;
      if (c.alt === null) return e.hold > 0;
      const floor = F.groundY - e.h / 2;
      if (e.hold > 0) { e.y = Math.min(floor, e.y + V.net.fall * dt); e.alt = e.y; return true; }
      if (e.alt === undefined) return false;
      e.alt = Math.max(c.alt, e.alt - V.net.rise * dt);
      return e.alt > c.alt;
    });
  }
  function mesh(ctx, x, y, rx, ry, w) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.lineWidth = w; ctx.strokeStyle = '#d8c9a0';
    ctx.beginPath();
    for (let k = -rx - ry; k <= rx + ry; k += 22) {
      ctx.moveTo(x + k - ry, y - ry); ctx.lineTo(x + k + ry, y + ry);
      ctx.moveTo(x + k + ry, y - ry); ctx.lineTo(x + k - ry, y + ry);
    }
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = w + 1.5; ctx.strokeStyle = '#8c7a52';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4a4e55';
    for (let i = 0; i < 8; i++) ctx.fillRect(Math.round(x + Math.cos(i * Math.PI / 4) * rx) - 4, Math.round(y + Math.sin(i * Math.PI / 4) * ry) - 4, 8, 8);   // 가장자리 추
  }
  function netRug(ctx, b, o, s) {
    const g = s.rug;
    if (!g) return;
    const rx = g.half, ry = 42, cx = snap(g.x), cy = F.groundY - 6, GAP = 28, SLOPE = 1.5;
    const halfAt = function (y) { const u = Math.min(1, Math.abs(y) / ry); return snap(rx * Math.pow(1 - u * u * u * u, 0.25)); };
    const rows = [];
    for (let y = -ry; y <= ry; y += PX) rows.push([y, Math.max(halfAt(y), snap(rx * 0.7))]);
    ctx.globalAlpha = Math.max(0, Math.min(1, (g.life - g.t) / 0.4));
    const paint = function (color, draw) { ctx.fillStyle = color; ctx.beginPath(); draw(); ctx.fill(); };
    const strands = function (dx, dy, w) {
      for (const row of rows) {
        for (const dir of [1, -1]) {
          const shift = row[0] * SLOPE * dir;
          for (let x = Math.ceil((-row[1] - shift) / GAP) * GAP + shift; x <= row[1]; x += GAP) ctx.rect(cx + snap(x) + dx, cy + row[0] + dy, w, PX);
        }
      }
    };
    const rope = function (dy, w) {
      for (let i = 0; i < rows.length; i++) {
        const y = rows[i][0], hw = rows[i][1], next = rows[i + 1] ? rows[i + 1][1] : hw, prev = rows[i - 1] ? rows[i - 1][1] : hw;
        const run = Math.max(w, Math.abs(hw - Math.min(prev, next)));
        ctx.rect(cx - hw, cy + y + dy, run, PX); ctx.rect(cx + hw - run, cy + y + dy, run, PX);
      }
      for (const row of [rows[0], rows[rows.length - 1]]) ctx.rect(cx - row[1], cy + row[0] + dy - PX, row[1] * 2, PX * 2);
    };
    paint('rgba(40,28,18,0.22)', function () { for (const row of rows) ctx.rect(cx - row[1], cy + row[0], row[1] * 2, PX); });
    paint('#3b2f22', function () { strands(0, PX, PX * 2); rope(PX * 2, PX * 3); });
    paint('#e8d9ac', function () { strands(0, 0, PX * 2); rope(0, PX * 3); });
    const weights = [[-1, 0, 14], [1, 0, 14]];
    for (const u of [-0.6, -0.2, 0.2, 0.6]) weights.push([u, -1, 10], [u, 1, 10]);
    for (const p of weights) {
      const x = cx + snap(p[0] * rx), y = cy + p[1] * ry, d = p[2];
      ctx.fillStyle = '#23201f'; ctx.fillRect(x - d / 2 - PX, y - d / 2 - PX, d + PX * 2, d + PX * 2);
      ctx.fillStyle = '#6b717a'; ctx.fillRect(x - d / 2, y - d / 2, d, d);
      ctx.fillStyle = '#b9c0c8'; ctx.fillRect(x - d / 2, y - d / 2, d, PX);
    }
    ctx.globalAlpha = 1;
  }
  function netDraw(ctx, b, o, s) {
    const n = s.net;
    if (n) {
      const u = Math.min(1, n.t / V.net.fly), x = n.sx + (n.x - n.sx) * u, y = n.sy + (n.y - n.sy) * u - Math.sin(u * Math.PI) * 40;
      ctx.globalAlpha = n.done ? Math.max(0, 1 - (n.t - V.net.fly) / 0.5) : 0.95;
      mesh(ctx, x, y, n.r * (0.15 + 0.85 * u), n.r * (0.1 + 0.55 * u), 2);
      ctx.globalAlpha = 1;
    }
    if (!s.caught) return;
    for (const c of s.caught) {
      const e = c.e;
      if (e.dead || !(e.hold > 0)) continue;
      const r = API.rectOf(e);
      ctx.globalAlpha = 0.6 * Math.min(1, e.hold / 0.4);   // 옅게: 적과 땅의 그물이 비친다
      mesh(ctx, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.x1 - r.x0) * 0.55, (r.y1 - r.y0) * 0.62, 2);
      ctx.globalAlpha = 1;
    }
  }

  function rodCast(b, s, x, y) {
    let best = null, bd = Infinity;
    for (const t of live(b)) {
      const r = API.rectOf(t);
      const d = Math.hypot(x - Math.max(r.x0, Math.min(x, r.x1)), y - Math.max(r.y0, Math.min(y, r.y1))) - (t.maxHp || 0) * 1e-6;
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return false;
    const c = API.centerOf(best), m = API.viewMuzzle(b), dmg = API.gunStats(b).skillDmg * V.rod.mul;
    s.rod = { t: best, left: V.rod.sec, zap: 0, sx: m.mx, sy: m.my, fly: 0.18, x: c.x, y: c.y };
    const was = b.stats.dmg.hero, kills = b.kills;
    API.hurt(b, best, dmg, 0, 'hero', c.x, c.y, null);
    b.stats.skill.dmg += b.stats.dmg.hero - was; b.stats.skill.kills += b.kills - kills;
    b.events.push({ t: 'kitSfx', name: 'harpoon', shake: 3 });
    return true;
  }
  function rodHit(b, t, owner, x, y, dmg, s) {
    const r = s.rod;
    if (!r || owner !== 'hero' || t === r.t || r.t.dead) return;
    const c = API.centerOf(r.t), was = b.stats.dmg.hero, kills = b.kills;
    API.hurt(b, r.t, dmg * V.rod.share, 0, 'hero', c.x, c.y, null);
    b.stats.skill.dmg += b.stats.dmg.hero - was; b.stats.skill.kills += b.kills - kills;
    r.zap = 0.15; r.from = { x: x, y: y };
  }
  function rodTick(b, s, dt) {
    const r = s.rod;
    if (!r) return;
    r.left -= dt; r.zap -= dt; r.fly -= dt;
    if (!r.t.dead) { const c = API.centerOf(r.t); r.x = c.x; r.y = c.y; }
    if (r.left <= 0) { s.rod = null; return; }
    API.skillBoss(b, s, r.t !== b.boss);   // 굴착 기계는 작살이 거기 박혀 있을 때만
    if (!r.t.dead) return;
    if (!s.up) { s.rod = null; return; }
    let best = null, bd = Infinity;
    for (const t of live(b)) { const c = API.centerOf(t), d = Math.hypot(c.x - r.x, c.y - r.y); if (d < bd) { bd = d; best = t; } }
    if (!best) { s.rod = null; return; }
    const c = API.centerOf(best);
    r.sx = r.x; r.sy = r.y; r.fly = 0.18; r.t = best; r.x = c.x; r.y = c.y;
    b.events.push({ t: 'kitSfx', name: 'harpoon' });
  }
  function rodDraw(ctx, b, o, s) {
    const r = s.rod;
    if (!r) return;
    const u = Math.max(0, Math.min(1, 1 - r.fly / 0.18)), x = r.sx + (r.x - r.sx) * u, y = r.sy + (r.y - r.sy) * u;
    const tx = x - 26, ty = y - 74;   // 비스듬히 꽂힌 작살의 꼬리
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#1d2126'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = '#b9c2cc'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#b9c2cc'; ctx.beginPath(); ctx.moveTo(x + 5, y + 14); ctx.lineTo(x - 11, y - 8); ctx.lineTo(x + 7, y - 12); ctx.fill();
    ctx.strokeStyle = '#d08a4a'; ctx.lineWidth = 4;   // 감은 구리선
    for (let i = 1; i <= 3; i++) { const k = i * 0.16; ctx.beginPath(); ctx.moveTo(tx + 26 * k - 8, ty + 74 * k + 2); ctx.lineTo(tx + 26 * k + 8, ty + 74 * k - 4); ctx.stroke(); }
    const k = Math.floor(b.time * 14);
    arc(ctx, zig(tx, ty, tx + Math.cos(k) * 22, ty - 14 - (k % 3) * 5, k, 6), 2);
    if (r.zap > 0 && r.from) arc(ctx, zig(r.from.x, r.from.y, tx, ty, k, 18), 5);
    ctx.fillStyle = '#1d2126'; ctx.fillRect(Math.round(tx) - 22, Math.round(ty) - 40, 44, 7);
    ctx.fillStyle = '#5fc4ff'; ctx.fillRect(Math.round(tx) - 21, Math.round(ty) - 39, Math.round(42 * r.left / V.rod.sec), 5);
  }

  KIT.gun('chaingun', { hero: HERO, base: 'harpoon', name: '체인 하푼', desc: '맞은 적끼리 사슬로 이어져 피해를 나눈다',
    ups: [{ name: '롱 체인 하푼', desc: '더 여럿을 잇는다' }, { name: '헤비 체인 하푼', desc: '나누는 피해가 더 크다' }],
    values: { desc: '맞은 적끼리 사슬로 이어져 피해를 나눈다', dmg: 215, interval: 0.33, mag: 8, reload: 1.3, pierce: 2, push: 4, chainAdd: 0, skillDmg: SKILL_DMG },
    tick: chainTick, dmg: chainDmg, hit: chainHit, drawFront: chainDraw });
  KIT.gun('capacitor', { hero: HERO, base: 'harpoon', name: '볼트 건', desc: '세 발째마다 긴 번개가 나간다',
    ups: [{ name: '래피드 볼트', desc: '두 발째마다 번개가 나간다' }, { name: '썬더 볼트', desc: '번개가 훨씬 굵어지고 맞은 자리가 한 번 더 터진다' }],
    values: { desc: '세 발째마다 긴 번개가 나간다', dmg: 145, interval: 0.3, mag: 11, reload: 1.4, pierce: 1, push: 4, chainAdd: 0, skillDmg: SKILL_DMG },
    shot: boltShot, tick: boltTick, drawFront: boltDraw });
  KIT.gun('coil', { hero: HERO, base: 'harpoon', name: '코일 건', desc: '전기 쇠공이 천천히 날며 가까운 적을 지진다',
    ups: [{ name: '롱 코일', desc: '쇠공이 더 오래 날아간다' }, { name: '와이드 코일', desc: '지지는 범위가 넓어진다' }],
    values: { desc: '전기 쇠공이 천천히 날며 가까운 적을 지진다', dmg: 75, interval: 0.7, mag: 4, reload: 1.5, spread: 0, bloom: 0, bloomMax: 0, pierce: 99, push: 2, speed: 300, chainAdd: 0, skillDmg: SKILL_DMG },
    bullet: coilBullet, move: coilMove, ground: coilGround, drawFront: coilDraw });

  KIT.skill('natans1', { hero: HERO, slot: 1, name: '투망', desc: '넓게 발을 묶고 나는 적은 떨어뜨린다', cd: 21, icon: 'net', up: { desc: '그물이 훨씬 넓게 퍼진다' },
    cast: netCast, tick: netTick, drawBack: netRug, drawFront: netDraw });
  KIT.skill('natans2', { hero: HERO, slot: 2, name: '전격 작살', desc: '작살 박힌 적에게 내 전기가 함께 흐른다', cd: 20, icon: 'rodspear', up: { desc: '적이 쓰러지면 작살이 옆 적에게 옮겨 간다' },
    cast: rodCast, tick: rodTick, hit: rodHit, drawFront: rodDraw });
})(typeof window !== 'undefined' ? window : globalThis);
