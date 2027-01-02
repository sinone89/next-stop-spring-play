(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const api = KIT.api, HERO = 'aparine', TAU = Math.PI * 2;

  const V = {
    focus: { interval: 1.3, mag: 4, reload: 1.8, dmg: 160, blast: 90 },
    bouncer: { interval: 0.7, mag: 6, reload: 1.6, dmg: 70, blast: 55 },
    bounces: 3, longBounces: 5,
    hop: 380, gravity: 1600, roll: { min: 150, max: 230 },   // 튀는 속도 · 떨어지는 힘 · 튄 뒤 앞으로 가는 속도
    diveBand: 170,       // 땅에서 이만큼 위까지를 겨누면 겨눈 곳 위에서 내리꽂는다
    big: { r: 1.9, dmg: 1.6 },   // 빅 바운스: 마지막 폭발
    rocket: { interval: 0.3, mag: 1, reload: 1.4, dmg: 300, blast: 110, speed: 760 },
    cartFall: 900, heavyCart: 1.35,
    cart: { v0: 140, vMax: 440, acc: 500, idle: 2.5, life: 5 },
    mini: { v0: 260, vMax: 480, acc: 600, idle: 1.2, life: 3, blast: 65, dmg: 150 },
    volleyGap: 0.3,      // 더블 마커: 두 번째 사격까지
    turretBurst: 5,      // 자동 포탑의 '한 번' = 5발 점사
    heavy: { mark: 0.5, dur: 2.5, pad: 20 },  // 헤비 마커: 터진 자리의 적이 더 아파함
    max: { sec: 5, haste: 2.2, gun: 0.8, up: { dmg: 1.5, mark: 1.4, slow: 1.3, slowCap: 0.75 } },
    drone: { n: 6, k: 4, r: 55, n2: 4, k2: 2.6, gap: 0.5 }
  };

  function box(b) { return b.kitAp || (b.kitAp = { shells: [], later: [], puffs: [], carts: [], n: 0 }); }
  function jit(i) { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); }
  function distTo(b, t, x, y) {
    const r = api.rectOf(t);
    return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
  }
  function puff(b, x, y, n, col, o) {
    o = o || {};
    const S = box(b), list = o.list || S.puffs;
    for (let i = 0; i < n; i++) {
      const k = ++S.n, a = jit(k) * TAU, v = (o.speed || 30) * (0.35 + jit(k + 0.5));
      list.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.rise || 0), g: o.gravity || 0, t0: b.time,
        life: (o.life || 0.6) * (0.7 + jit(k + 0.25) * 0.6), r: (o.r || 6) * (0.7 + jit(k + 0.75) * 0.6), col: col, bit: !!o.bit });
    }
    if (list.length > 120) list.splice(0, list.length - 120);
  }
  function drawPuffs(ctx, b, list) {
    if (!list && !b.kitAp) return;
    for (const p of list || b.kitAp.puffs) {
      const age = b.time - p.t0;
      if (age < 0 || age > p.life) continue;
      const k = age / p.life, x = p.x + p.vx * age, y = p.y + p.vy * age + 0.5 * p.g * age * age;
      ctx.globalAlpha = p.bit ? 1 - k * k : 0.55 * (1 - k);
      ctx.fillStyle = p.col;
      if (p.bit) ctx.fillRect(x - 2, y - 2, 4, 3);
      else { ctx.beginPath(); ctx.arc(x, y, p.r * (0.6 + k), 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  function fireAt(b, q, x, y) {
    const F = D.FIELD, FX = D.EQUIP_FX, m = api.muzzleOfTail(q.id, b), mul = b.tune.bulletDmgMul;
    const G = KIT.gears[q.id];
    if (G && G.at) { G.at(b, q, x, y); return; }
    if (q.id === 'grenade' || q.id === 'fuelcan') {
      const sec = FX.lob.near;
      api.eqFire(b, q, m.x, m.y, x, y, { r: q.eff.radius, fly: sec });
      const lob = { kind: q.id, t: sec, dur: sec, id: b.nextMineId++, x0: m.x, y0: m.y, x: x, y: y, r: q.eff.radius, dmg: q.eff.dmg * mul };
      b.lobs.push(lob);
      b.events.push({ t: 'lob', id: lob.id, kind: lob.kind, x0: lob.x0, y0: lob.y0, x: x, y: y, dur: sec });
    } else if (q.id === 'mine') {
      if (b.towMines.filter(function (n) { return !n.dead; }).length >= q.eff.max) return;
      const lx = Math.max(F.carRightX + FX.mineMinDx, Math.min(F.carRightX + FX.mineRange, x - 30)), fly = FX.lob.near;
      const mine = { id: b.nextMineId++, x: lx, y: F.groundY, age: -fly, fly: fly, arm: FX.mineArm, dead: false, dmg: q.eff.dmg * mul, radius: q.eff.radius };
      b.towMines.push(mine);
      api.eqFire(b, q, m.x, m.y, mine.x, mine.y);
      b.events.push({ t: 'mineDrop', id: mine.id, x: mine.x, y: mine.y });
    } else if (q.id === 'flame') {
      const was = q.aimA;
      q.aimA = Math.atan2(y - m.y, x - m.x);
      api.castGear(b, q);
      q.aimA = was;
    } else if (q.id === 'turret') {
      const a = Math.atan2(y - m.y, x - m.x), sp = FX.turretSpeed;
      for (let i = 0; i < V.turretBurst; i++) {
        const aa = a + (i - (V.turretBurst - 1) / 2) * 0.012, back = i * 14;   // 한 줄로 이어지게 뒤로 조금씩
        const sx = m.x - Math.cos(aa) * back, sy = m.y - Math.sin(aa) * back;
        b.bullets.push({ x: sx, y: sy, px: sx, py: sy, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp,
          dmg: q.eff.dmg * mul, pierce: q.eff.pierce, push: 2, hits: [], owner: 'eq:turret', chain: true, dead: false });
      }
      api.eqFire(b, q, m.x, m.y, x, y);
    } else if (q.id === 'harpoonL') {
      let best = null, bd = Infinity;
      for (const t of api.targets(b)) { const d = distTo(b, t, x, y); if (d < bd) { bd = d; best = t; } }
      if (!best) return;
      const dx = Math.max(8, x - m.x), len = Math.hypot(dx, y - m.y), sp = FX.harpoonSpeed;
      b.bullets.push({ x: m.x, y: m.y, px: m.x, py: m.y, vx: dx / len * sp, vy: (y - m.y) / len * sp,
        dmg: q.eff.dmg * mul, pierce: q.eff.pierce, push: 4, hits: [], owner: 'eq:harpoonL', harpoon: true, target: best, hold: q.eff.hold || 0, dead: false });
      api.eqFire(b, q, m.x, m.y, x, y, { target: best === b.boss ? 'boss' : best.id });
    }
  }
  function volley(b, x, y) {
    for (const q of b.equip) if (q.kind === 'attack') fireAt(b, q, x, y);
  }
  function heavyMark(b, x, y, r) {
    const H = V.heavy;
    for (const t of api.targets(b)) {
      if (distTo(b, t, x, y) > r + H.pad) continue;
      if (t.mark && t.mark.t > 0 && t.mark.v >= H.mark) { t.mark.t = Math.max(t.mark.t, H.dur); continue; }
      t.mark = { t: H.dur, v: H.mark };
      const c = api.centerOf(t);
      b.events.push({ t: 'mark', id: t === b.boss ? 'boss' : t.id, x: c.x, y: c.y, dur: H.dur, v: H.mark });
    }
  }
  KIT.gun('focus', { hero: HERO, base: 'launcher', name: '마커 런처', desc: '유탄이 터진 자리로 공격 장비가 모두 한 번씩 쏜다',
    ups: [{ name: '더블 마커', desc: '장비가 두 번씩 쏜다' }, { name: '헤비 마커', desc: '한곳에 모인 공격이 더 아프다' }],
    values: V.focus,
    bullet: function (b, g, bu) { if (bu.shell) box(b).shells.push(bu); },
    tick: function (b, g, dt) {
      const S = box(b);
      for (let i = S.later.length - 1; i >= 0; i--) {
        const l = S.later[i];
        l.t -= dt;
        if (l.t <= 0) { S.later.splice(i, 1); volley(b, l.x, l.y); }
      }
      for (let i = S.shells.length - 1; i >= 0; i--) {
        const bu = S.shells[i];
        if (bu.boom && bu.boom.done) {
          S.shells.splice(i, 1);
          const x = bu.x, y = Math.min(bu.y, D.FIELD.groundY);
          if (b.gunUp === 2) { heavyMark(b, x, y, bu.boom.r); puff(b, x, y - 10, 10, '#6f625c', { r: 13, rise: 30, life: 1.1 }); }
          volley(b, x, y);
          if (b.gunUp === 1) S.later.push({ t: V.volleyGap, x: x, y: y });
          puff(b, x, y - 6, 8, '#c4452f', { r: 8, rise: 40, life: 0.9 });
        } else if (bu.dead) S.shells.splice(i, 1);
      }
    },
    drawFront: function (ctx, b) {
      drawPuffs(ctx, b);
      if (!b.kitAp) return;
      for (const bu of b.kitAp.shells) {   // 나는 표식탄: 붉은 통
        if (bu.dead) continue;
        ctx.fillStyle = '#c4452f'; ctx.fillRect(bu.x - 5, bu.y - 3, 9, 6);
        ctx.fillStyle = '#2b2622'; ctx.fillRect(bu.x + 2, bu.y - 3, 3, 6);
      }
    } });

  function skipWalkers(b, bu) {
    for (const e of b.enemies) {
      if (!e.dead && e.kind === 'ground' && e.st !== 'cling' && e.st !== 'deck' && bu.hits.indexOf(e.id) < 0) bu.hits.push(e.id);
    }
  }
  KIT.gun('bouncer', { hero: HERO, base: 'launcher', name: '바운스 런처', desc: '땅에서 세 번 튀며 튈 때마다 터진다',
    ups: [{ name: '롱 바운스', desc: '두 번 더 튄다' }, { name: '빅 바운스', desc: '마지막에 크게 터진다' }],
    values: V.bouncer,
    bullet: function (b, g, bu) {
      if (!bu.shell) return;
      const h = b.hero;
      bu.bounce = 0;
      bu.bounceBoom = { dmg: bu.boom.dmg, r: bu.boom.r };
      if (b.gunUp === 2) { bu.boom.r *= V.big.r; bu.boom.dmg *= V.big.dmg; }   // 마지막 폭발(땅 · 직접 맞음)이 크다
      if (h.aimY > D.FIELD.groundY - V.diveBand && h.aimX > bu.x + 40) bu.diveX = h.aimX;
      box(b).shells.push(bu);
    },
    move: function (b, bu, dt) {
      if (!bu.shell) return false;
      skipWalkers(b, bu);
      if (bu.diveX && !bu.bounce && bu.x + bu.vx * dt >= bu.diveX) { bu.diveX = 0; bu.vx *= 0.35; bu.vy = Math.max(bu.vy, 700); }
      if (bu.bounce) bu.vy += V.gravity * dt;
      return false;
    },
    ground: function (b, bu) {
      if (!bu.shell) return false;
      const total = b.gunUp === 1 ? V.longBounces : V.bounces;
      bu.bounce += 1;
      if (bu.bounce >= total) return false;   // 마지막은 보통 폭발
      const m = bu.bounceBoom, F = D.FIELD;
      api.burst(b, bu.x, F.groundY, m.r, m.dmg, bu.boom.push, 'hero', bu);
      puff(b, bu.x, F.groundY - 6, 4, '#8f8a80', { bit: true, speed: 160, rise: 120, gravity: 600, life: 0.5 });
      bu.y = F.groundY - 1;
      bu.vy = -V.hop;
      bu.vx = Math.max(V.roll.min, Math.min(V.roll.max, bu.vx * 0.45));
      return true;
    },
    tick: function (b) {
      const S = box(b);
      for (let i = S.shells.length - 1; i >= 0; i--) {
        const bu = S.shells[i];
        if (bu.boom && bu.boom.done) {
          if (b.gunUp === 2) {
            const x = bu.x, y = Math.min(bu.y, D.FIELD.groundY) - 10;
            puff(b, x, y, 10, '#4d4744', { r: 14, rise: 45, life: 1.1 });
            puff(b, x, y, 8, '#b7b2a6', { bit: true, speed: 260, rise: 140, gravity: 700, life: 0.7 });
          }
          S.shells.splice(i, 1);
        } else if (bu.dead) S.shells.splice(i, 1);
      }
    },
    drawFront: function (ctx, b) {
      drawPuffs(ctx, b);
      if (!b.kitAp) return;
      for (const bu of b.kitAp.shells) {   // 튀는 통: 검은 쇠통에 주황 띠
        if (bu.dead) continue;
        const a = b.time * 14;
        ctx.fillStyle = '#34302c';
        ctx.beginPath(); ctx.arc(bu.x, bu.y, 6, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#e8892f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bu.x - Math.cos(a) * 5, bu.y - Math.sin(a) * 5); ctx.lineTo(bu.x + Math.cos(a) * 5, bu.y + Math.sin(a) * 5); ctx.stroke();
      }
    } });

  const onGround = (b, t) => (t === b.boss ? b.boss.type !== 'raid' : t.kind === 'ground' && t.st !== 'deck');
  function groundFoes(b, x) {
    return api.targets(b).filter(function (t) { return onGround(b, t); })
      .sort(function (p, q) { return Math.abs(api.centerOf(p).x - x) - Math.abs(api.centerOf(q).x - x); });
  }
  function popMini(b, c) {
    const F = D.FIELD, y = F.groundY - 10;
    b.events.push({ t: 'explosion', x: c.x, y: y, r: c.r, dmg: c.dmg, src: 'frag' });
    b.events.push({ t: 'kitSfx', name: 'bomb' });
    for (const t of groundFoes(b, c.x)) {
      if (distTo(b, t, c.x, y) > c.r) continue;
      let dmg = c.dmg;
      for (const f of b.on.dmg || []) dmg = f(b, t, c.bu, dmg);
      const p = api.centerOf(t);
      api.hurt(b, t, dmg, c.push, 'hero', p.x, p.y);
    }
    puff(b, c.x, y, 4, '#6a635d', { r: 9, rise: 30 });
  }
  function twins(b, x, bu) {
    const F = D.FIELD, list = groundFoes(b, x), S = box(b);
    for (let i = 0; i < 2; i++) {
      S.carts.push({ mini: true, x: x + (i ? 14 : -14), y: F.groundY, v: V.mini.v0, dir: i ? 1 : -1, t: 0, bu: bu,
        tgt: list[i] || list[0] || null, r: V.mini.blast, dmg: V.mini.dmg, push: 10 });
    }
  }
  function popCart(b, c) {
    const F = D.FIELD, was = b.curBu;
    b.curBu = c.bu;
    api.burst(b, c.x, F.groundY - 12, c.r, c.dmg, c.push, 'hero', c.bu);
    b.curBu = was;
    puff(b, c.x, F.groundY - 16, 10, '#4d4744', { r: 16, rise: 45, life: 1.1 });
    puff(b, c.x, F.groundY - 10, 7, '#b7b2a6', { bit: true, speed: 240, rise: 160, gravity: 700, life: 0.7 });
    if (b.gunUp === 2) twins(b, c.x, c.bu);
  }
  function runCarts(b, dt) {
    const S = box(b), F = D.FIELD;
    for (let i = S.carts.length - 1; i >= 0; i--) {
      const c = S.carts[i], spec = c.mini ? V.mini : V.cart;
      c.t += dt;
      if (!c.tgt || c.tgt.dead || !onGround(b, c.tgt)) c.tgt = groundFoes(b, c.x)[0] || null;
      c.v = Math.min(spec.vMax, c.v + spec.acc * dt);
      let boom = false;
      if (c.tgt) {
        const tx = api.centerOf(c.tgt).x, reach = c.tgt.w / 2 + (c.mini ? 8 : 14);
        c.dir = tx >= c.x ? 1 : -1;
        const nx = c.x + c.dir * c.v * dt;
        if (Math.abs(tx - c.x) <= reach || (tx - c.x) * (tx - nx) <= 0) boom = true;
        else c.x = Math.max(F.carRightX + 8, nx);
        if (c.x <= F.carRightX + 8 && tx < c.x) boom = true;   // 꼬리칸에 붙은 적
      } else {
        c.x += c.v * dt; c.dir = 1;
        if (c.t >= spec.idle || c.x > D.SCREEN.W) boom = true;
      }
      if (boom || c.t >= spec.life) {
        S.carts.splice(i, 1);
        if (c.mini) popMini(b, c); else popCart(b, c);
      }
    }
  }
  function drawCart(ctx, x, y, w, dir, t, ang) {
    const h = w * 0.55, wr = w * 0.17;
    ctx.save(); ctx.translate(x, y); if (ang) ctx.rotate(ang); if (dir < 0) ctx.scale(-1, 1);
    ctx.fillStyle = '#5d6468'; ctx.fillRect(-w / 2, -wr - h, w, h);
    ctx.fillStyle = '#3a4043'; ctx.fillRect(-w / 2, -wr - 3, w, 3); ctx.fillRect(w / 2 - 4, -wr - h + 2, 4, h - 4);
    for (const s of [-1, 1]) {
      const wx = s * w * 0.3;
      ctx.fillStyle = '#1d1b19'; ctx.beginPath(); ctx.arc(wx, -wr, wr, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8c8a84'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(wx, -wr); ctx.lineTo(wx + Math.cos(t * 22) * wr, -wr + Math.sin(t * 22) * wr); ctx.stroke();
    }
    ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w * 0.2, -wr - h); ctx.lineTo(-w * 0.32, -wr - h - w * 0.32); ctx.stroke();
    ctx.fillStyle = Math.floor(t * 8) % 2 ? '#ffb13d' : '#e07a1f';
    ctx.fillRect(-w * 0.32 - 2, -wr - h - w * 0.32 - 3, 5, 5);
    ctx.fillRect(w / 2 - 7, -wr - h + 3, 4, 4);
    ctx.restore();
  }
  KIT.gun('rocket', { hero: HERO, base: 'launcher', name: '카트 런처', desc: '한 발씩 꼬마 자폭 로봇을 보낸다\n달려가 부딪히면 아주 넓게 터진다',
    ups: [{ name: '헤비 카트', desc: '터지는 범위가 더 넓어진다' }, { name: '트윈 카트', desc: '터진 자리에서 더 작은 로봇 두 대가 땅의 적에게 달려간다' }],
    values: V.rocket,
    stats: function (g, up) { if (up === 1) g.blast = Math.round(g.blast * V.heavyCart); },
    bullet: function (b, g, bu) {
      if (!bu.shell) return;
      const T = (b.hero.aimX - bu.x) / bu.vx;
      if (T > 0.05 && T < 1.5) bu.vy -= 0.5 * V.cartFall * T;
      bu.isCart = true;
      box(b).shells.push(bu);
    },
    move: function (b, bu, dt) { if (bu.isCart) bu.vy += V.cartFall * dt; return false; },
    ground: function (b, bu) {
      if (!bu.isCart) return false;
      const F = D.FIELD, m = bu.boom;
      m.done = true; bu.dead = true; bu.landed = true;
      box(b).carts.push({ mini: false, x: Math.max(F.carRightX + 10, bu.x), y: F.groundY, v: V.cart.v0, dir: 1, t: 0, bu: bu,
        tgt: null, r: m.r, dmg: m.dmg, push: m.push });
      b.events.push({ t: 'dust', x: bu.x, y: F.groundY });
      return true;
    },
    tick: function (b, g, dt) {
      const S = box(b);
      for (let i = S.shells.length - 1; i >= 0; i--) {
        const bu = S.shells[i];
        if (bu.landed) S.shells.splice(i, 1);
        else if (bu.boom.done) {   // 나는 중에 적에게 직접 맞아 터짐
          S.shells.splice(i, 1);
          puff(b, bu.x, Math.min(bu.y, D.FIELD.groundY) - 8, 8, '#4d4744', { r: 13, rise: 35 });
          if (b.gunUp === 2) twins(b, bu.x, bu);
        } else if (bu.dead) S.shells.splice(i, 1);
      }
      runCarts(b, dt);
    },
    drawFront: function (ctx, b) {
      drawPuffs(ctx, b);
      if (!b.kitAp) return;
      for (const bu of b.kitAp.shells) if (!bu.dead) drawCart(ctx, bu.x, bu.y + 10, 24, 1, b.time, Math.atan2(bu.vy, bu.vx) * 0.6);
      for (const c of b.kitAp.carts) drawCart(ctx, c.x, c.y, c.mini ? 16 : 28, c.dir, b.time + c.t);
    } });

  function boosted(eff) {
    const o = Object.assign({}, eff), M = V.max.up;
    for (const k of ['dmg', 'burn', 'hp', 'hold', 'regen', 'fenceRegen', 'k']) if (typeof o[k] === 'number') o[k] *= M.dmg;
    for (const k of ['mark', 'push']) if (typeof o[k] === 'number') o[k] *= M.mark;
    if (typeof o.slow === 'number') o.slow = Math.max(o.slow, Math.min(M.slowCap, o.slow * M.slow));
    return o;
  }
  function powerOn(b, s) {
    const S = { fixes: [], regen: 0, fence: 0 };
    let mul = V.max.haste;
    for (const q of b.equip) {
      if (s.up) { S.fixes.push({ q: q, eff: q.eff }); q.eff = boosted(q.eff); }
    }
    mul *= s.up ? V.max.up.dmg : 1;
    S.regen = (b.regen || 0) * (mul - 1); S.fence = (b.fenceRegen || 0) * (mul - 1);
    b.regen += S.regen; b.fenceRegen += S.fence;
    b.equipHaste = V.max.haste;   // 시간으로 쉬는 새 장비(gear-new.js)가 읽는다
    s.power = S;
  }
  function powerOff(b, s) {
    const S = s.power;
    if (!S) return;
    for (const f of S.fixes) f.q.eff = f.eff;
    b.regen -= S.regen; b.fenceRegen -= S.fence;
    b.equipHaste = 1;
    s.power = null;
  }
  KIT.skill('aparine1', { hero: HERO, slot: 1, name: '과부하', desc: '몇 초 동안 장비가 모두 훨씬 빨라진다', cd: 18, icon: 'maxpower',
    up: { desc: '장비 효과도 함께 커진다' },
    cast: function (b, s) {
      if (!s.power) powerOn(b, s);
      s.t = V.max.sec;
      b.events.push({ t: 'kitSfx', name: 'build', shake: 3 });
      return true;
    },
    tick: function (b, s, dt) {
      if (!(s.t > 0)) return;
      s.t -= dt;
      if (s.t <= 0) { s.t = 0; powerOff(b, s); return; }
      api.skillBoss(b, s);   // 켜져 있는 동안 보스의 불빛 · 표식에 한 번
      for (const q of b.equip) if (q.interval !== null) q.timer = Math.max(0, q.timer - dt * (V.max.haste - 1));
    },
    stats: function (g, b, s) { if (s.t > 0) g.interval *= V.max.gun; },
    share: function (b, s) { return s.t > 0 ? 1 - V.max.gun : null; },           // 스킬 피해로 적는 몫: 빨라진 만큼
    gearShare: function (b, s) { return s.t > 0 ? 1 - 1 / V.max.haste : 0; },
    drawFront: function (ctx, b, o, s) {
      if (!(s.t > 0)) return;
      for (let i = 0; i < b.equip.length; i++) {
        const m = api.muzzleOfTail(b.equip[i].id, b);
        for (let j = 0; j < 4; j++) {
          const k = (b.time * 2.4 + j / 4 + i * 0.37) % 1;
          ctx.globalAlpha = 0.6 * (1 - k);
          ctx.fillStyle = s.up ? '#f0c9a0' : '#dcd8cf';
          ctx.beginPath(); ctx.arc(m.x - 8 + Math.sin((k + j) * 7) * 4 - k * 14, m.y - 4 - k * 34, 3 + k * 7, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = Math.floor(b.time * 10 + i) % 2 ? '#ffb13d' : '#e07a1f';
        ctx.fillRect(m.x - 14, m.y + 6, 5, 3);
      }
    } });

  const droneBox = (b) => b.kitDrone || (b.kitDrone = { list: [], puffs: [], wave: null });
  const hpOf = (t) => (t.hp > 0 ? t.hp : 0);
  function pickTargets(b, n, x, y) {
    const live = api.targets(b);
    if (!live.length) return [];
    const near = live.slice().sort(function (p, q) { const a = api.centerOf(p), c = api.centerOf(q); return Math.hypot(a.x - x, a.y - y) - Math.hypot(c.x - x, c.y - y); });
    const tough = live.slice().sort(function (p, q) { return hpOf(q) - hpOf(p); });
    const out = [];
    for (let i = 0; i < n; i++) out.push(i < near.length ? near[i] : tough[0]);
    return out;
  }
  function launch(b, n, dmg, wave) {
    const S = droneBox(b), m = api.muzzle(b), t = pickTargets(b, n, m.mx, m.my);
    for (let i = 0; i < n; i++) {
      const spread = i / Math.max(1, n - 1) - 0.5;
      S.list.push({ x: m.mx - 10, y: m.my - 16, vx: 120 + spread * 260, vy: -260 - (i % 2) * 90, t: -i * 0.03, tgt: t[i] || null, dmg: dmg, wave: wave, phase: i });
    }
  }
  function tellBoss(b, s, d) {
    const DG = isNode ? require('./digger.js') : root.I4DIGGER;
    if (!b.boss || (DG && DG.isDigger(b) && distTo(b, b.boss, d.x, d.y) > V.drone.r)) return;
    api.skillBoss(b, s);
  }
  function blow(b, d) {
    b.events.push({ t: 'explosion', x: d.x, y: d.y, r: V.drone.r, dmg: d.dmg, src: 'drone' });
    const was = b.stats.dmg.hero, kills = b.kills;
    for (const t of api.targets(b)) {
      if (distTo(b, t, d.x, d.y) > V.drone.r) continue;
      const p = api.centerOf(t);
      api.hurt(b, t, d.dmg, 40, 'hero', p.x, p.y);
    }
    if (b.stats.skill) { b.stats.skill.dmg += b.stats.dmg.hero - was; b.stats.skill.kills += b.kills - kills; }
    const S = droneBox(b);
    puff(b, d.x, d.y, 5, '#4d4744', { list: S.puffs, r: 10, rise: 30 });
    puff(b, d.x, d.y, 5, '#b7b2a6', { list: S.puffs, bit: true, speed: 200, rise: 90, gravity: 700, life: 0.6 });
  }
  function runDrones(b, s, dt) {
    const S = b.kitDrone;
    if (S.wave) {
      S.wave.t -= dt;
      if (S.wave.t <= 0 && api.targets(b).length) { launch(b, V.drone.n2, S.wave.dmg, 2); S.wave = null; }
      else if (S.wave.t <= -3) S.wave = null;
    }
    if (!S.list.length) return;
    const live = api.targets(b), F = D.FIELD;
    for (let i = S.list.length - 1; i >= 0; i--) {
      const d = S.list[i];
      d.t += dt;
      if (d.t < 0) continue;
      if (!d.tgt || d.tgt.dead || live.indexOf(d.tgt) < 0) {   // 노리던 적이 없어지면 다음 적
        let best = null, bd = Infinity;
        for (const t of live) { const c = api.centerOf(t), q = Math.hypot(c.x - d.x, c.y - d.y); if (q < bd) { bd = q; best = t; } }
        d.tgt = best;
      }
      if (d.t > 0.22 && d.tgt) {
        const c = api.centerOf(d.tgt), dx = c.x - d.x, dy = c.y - d.y, len = Math.hypot(dx, dy) || 1;
        const sp = Math.min(760, 220 + d.t * 900), k = Math.min(1, dt * (4 + d.t * 6));
        d.vx += (dx / len * sp - d.vx) * k; d.vy += (dy / len * sp - d.vy) * k;
      } else d.vy += 500 * dt;
      d.x += d.vx * dt; d.y = Math.min(F.groundY - 4, d.y + d.vy * dt);
      d.smoke = (d.smoke || 0) + dt;
      if (d.smoke > 0.05) { d.smoke = 0; puff(b, d.x - d.vx * 0.015, d.y - d.vy * 0.015, 1, '#6a635d', { list: S.puffs, r: 3, speed: 8, life: 0.35 }); }
      const hit = d.tgt && distTo(b, d.tgt, d.x, d.y) <= 8;
      if (hit || d.t > 4 || (!d.tgt && d.t > 0.8)) {
        S.list.splice(i, 1);
        if (s.up && d.wave === 1 && !s.secondSent) { s.secondSent = true; S.wave = { t: V.drone.gap, dmg: d.dmg * V.drone.k2 / V.drone.k }; }
        tellBoss(b, s, d);
        blow(b, d);
      }
    }
  }
  const DRONE_SIZE = [1.7, 1.35];
  function drawDrone(ctx, d, t) {
    const spin = Math.abs(Math.sin(t * 40 + d.phase)) * 6 + 2, k = DRONE_SIZE[d.wave - 1];
    const v = Math.hypot(d.vx, d.vy);
    if (v > 60) {   // 짧은 꼬리: 날아온 쪽으로 두 토막
      const ux = d.vx / v, uy = d.vy / v, from = 10 * k, len = Math.min(40, v * 0.06);
      ctx.strokeStyle = 'rgba(43,38,34,0.35)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(d.x - ux * from, d.y - uy * from); ctx.lineTo(d.x - ux * (from + len), d.y - uy * (from + len)); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,177,61,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(d.x - ux * from, d.y - uy * from); ctx.lineTo(d.x - ux * (from + len * 0.7), d.y - uy * (from + len * 0.7)); ctx.stroke();
    }
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(k, k);
    ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(9, -6); ctx.stroke();
    for (const sx of [-9, 9]) {
      ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - spin - 0.5, -9); ctx.lineTo(sx + spin + 0.5, -9); ctx.stroke();
      ctx.strokeStyle = '#e6e2d8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx - spin, -9); ctx.lineTo(sx + spin, -9); ctx.stroke();
    }
    ctx.fillStyle = '#5d6468'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1d1b19'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = Math.floor(t * 12 + d.phase) % 2 ? '#ffb13d' : '#e07a1f';
    ctx.beginPath(); ctx.arc(d.vx < 0 ? -2 : 2, 1, 2.8, 0, TAU); ctx.fill();
    ctx.restore();
  }
  KIT.skill('aparine2', { hero: HERO, slot: 2, name: '드론 공습', desc: '자폭 드론이 적에게 달려들어 터진다', cd: 20, icon: 'droneraid',
    up: { desc: '드론이 두 번에 나눠 나온다' },
    cast: function (b, s, x, y, g) {
      if (!api.targets(b).length) return false;
      s.secondSent = false;
      launch(b, V.drone.n, V.drone.k * g.skillDmg, 1);
      b.events.push({ t: 'kitSfx', name: 'launch', shake: 2 });
      return true;
    },
    tick: function (b, s, dt) { if (b.kitDrone) runDrones(b, s, dt); },
    drawFront: function (ctx, b) {
      const S = b.kitDrone;
      if (!S) return;
      drawPuffs(ctx, b, S.puffs);
      for (const d of S.list) if (d.t >= 0) drawDrone(ctx, d, b.time);
    } });

  if (isNode) module.exports = { V: V };
})(typeof window !== 'undefined' ? window : globalThis);
