(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const api = KIT.api, TAU = Math.PI * 2;

  const V = {
    casing: { per: 0.2, maxPer: 8, fly: 0.5, arc: 90, stagger: 0.025, volley: 6 },   // per: 한 발에 드는 시간(재장전 몫 포함)이 이 초마다 탄피 하나
    aid: { window: 0.4, fly: 0.07, fallback: 40 },
    rocket: { fly: 0.55, arc: 80 },
    nail: { speed: 1300, stagger: 0.035, first: 4 },
    mortar: { fly: 0.6, arc: 130, space: 0.14, fastGap: 1 }   // fastGap: 쉬지 않고 쏘는 장비는 이 초마다 한 번만 센다
  };

  const center = (t) => api.centerOf(t);
  const alive = (b, t) => !!t && !t.dead && api.targets(b).indexOf(t) >= 0;
  function distTo(b, t, x, y) {
    const r = api.rectOf(t);
    return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
  }
  function near(b, x, y, first) {
    const d = (t) => { const c = center(t); return Math.hypot(c.x - x, c.y - y) + (first && !first(t) ? 100000 : 0); };
    return api.targets(b).slice().sort(function (p, q) { return d(p) - d(q); });
  }
  const mount = (b, q) => api.muzzleOfTail(q.id, b);
  function aimed(b, q, t) {
    const m = mount(b, q), v = D.GEAR_ARM[q.id], c = center(t), px = m.x - v[0], py = m.y - v[1];
    const a = Math.max(D.ART.gearAimMin, Math.min(D.ART.gearAimDown, Math.atan2(c.y - py, c.x - px) * 180 / Math.PI)) * Math.PI / 180;
    return { x: px + Math.cos(a) * v[0] - Math.sin(a) * v[1], y: py + Math.sin(a) * v[0] + Math.cos(a) * v[1] };
  }
  const dmgMul = (b) => b.tune.bulletDmgMul;
  function sound(b, name) { b.events.push({ t: 'kitSfx', name: name }); }
  function toss(q, m, t, o) {
    const c = center(t);
    (q.flying || (q.flying = [])).push(Object.assign({ x0: m.x, y0: m.y, x: m.x, y: m.y, px: m.x, py: m.y, tx: c.x, ty: c.y, tgt: t, t: 0, arc: 0 }, o));
  }
  function fly(b, q, dt, arrive) {
    const list = q.flying;
    if (!list || !list.length) return;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt;
      if (p.t < 0) continue;
      if (p.tgt && !p.tgt.dead) { const c = center(p.tgt); p.tx = c.x; p.ty = c.y; }
      const k = Math.min(1, p.t / p.dur);
      p.px = p.x; p.py = p.y;
      p.x = p.x0 + (p.tx - p.x0) * (p.ex ? Math.pow(k, p.ex) : k);   // ex > 1: 위로 먼저 솟고 나서 앞으로 간다
      p.y = p.y0 + (p.ty - p.y0) * k - p.arc * 4 * k * (1 - k);
      if (k >= 1) { list.splice(i, 1); arrive(b, q, p); }
    }
  }
  function strike(b, q, p, dmg, push) {
    let t = alive(b, p.tgt) ? p.tgt : null;
    if (!t) { const o = near(b, p.x, p.y)[0]; if (o && distTo(b, o, p.x, p.y) <= 30) t = o; }
    if (t) api.hurt(b, t, dmg, push, 'eq:' + q.id, p.x, p.y);
  }
  function drawMount(ctx, b, q, o, col, nose) {
    if (o && o.hasArt && o.hasArt(q.id)) return;
    const m = mount(b, q), x = m.x - (q.flash > 0 ? 3 : 0), y = m.y;
    ctx.fillStyle = '#2b2622'; ctx.fillRect(x - 24, y + 7, 6, Math.max(4, D.FIELD.deckY + 18 - y - 7));
    ctx.fillStyle = col; ctx.fillRect(x - 30, y - 8, 22, 16);
    ctx.strokeStyle = '#1d1b19'; ctx.lineWidth = 2; ctx.strokeRect(x - 30, y - 8, 22, 16);
    nose(ctx, x, y);
    if (q.flash > 0) { ctx.fillStyle = '#ffb13d'; ctx.beginPath(); ctx.arc(x + 4, y, 2 + q.flash * 30, 0, TAU); ctx.fill(); }
  }

  function gear(id, who, what, def) {
    KIT.gear(id, def);
    D.PAIRS[id] = who; D.PAIR_MUL[id] = 0.7; D.PAIR_TEXT[id] = what;
  }

  const casingNeed = (q) => Math.max(1, Math.round(q.eff.need * q.interval / KIT.gears[q.id].card.interval));   // 짝이 타면 덜 모아도 된다
  function casingThrow(b, q, list, n) {
    const m = mount(b, q), dmg = q.eff.dmg * dmgMul(b);
    for (let i = 0; i < n; i++) {
      toss(q, m, list[i % Math.min(list.length, V.casing.volley)], { t: -i * V.casing.stagger, dur: V.casing.fly, arc: V.casing.arc + (i % 3) * 30, dmg: dmg, spin: i });
    }
    const c = center(list[0]);
    api.eqFire(b, q, m.x, m.y, c.x, c.y);
    sound(b, 'shotgun');
  }
  gear('casingToss', 'hordea', '더 빨리 모아 뿌린다', {
    card: { name: '탄피 투척기', rarity: 'rare', tags: [], interval: 1, scale: 'mul', scaleKeys: ['dmg'], eff: { dmg: 22, n: 10, need: 30 },
      desc: '내가 쏜 탄피를 모아 두었다가 가득 차면 적에게 한꺼번에 뿌린다' },
    tick: function (b, q, dt) {
      const h = b.hero, ammo = h.ammo[h.gun];
      if (q.gun === undefined) { q.gun = h.gun; q.ammo = api.gunStats(b).mag; }   // 전투는 꽉 찬 탄창으로 시작한다
      if (q.gun === h.gun && ammo < q.ammo) {
        const g = api.gunStats(b), w = Math.max(1, Math.min(V.casing.maxPer, (g.interval + g.reload / g.mag) / V.casing.per));
        q.n = Math.min(casingNeed(q), (q.n || 0) + (q.ammo - ammo) * w);
      }
      q.gun = h.gun; q.ammo = ammo;
      q.fill = Math.min(1, (q.n || 0) / casingNeed(q));   // 장비 아래 눈금(game.js drawGearArt)
      fly(b, q, dt, function (bb, qq, p) { strike(bb, qq, p, p.dmg, 6); });
    },
    cast: function (b, q) {
      if (!((q.n || 0) >= casingNeed(q))) return false;
      const m = mount(b, q), list = near(b, m.x, m.y);
      if (!list.length) return false;
      q.n = 0;
      casingThrow(b, q, list, q.eff.n);
      return true;
    },
    at: function (b, q, x, y) {   // 마커: 모은 것은 두고 반 줌만
      const list = near(b, x, y);
      if (list.length) casingThrow(b, q, list, Math.ceil(q.eff.n / 2));
    },
    drawBack: function (ctx, b, o, q) {
      drawMount(ctx, b, q, o, '#6d6a62', function (c, x, y) {
        c.fillStyle = '#4a4743'; c.beginPath(); c.moveTo(x - 10, y - 8); c.lineTo(x + 3, y - 14); c.lineTo(x + 3, y - 2); c.closePath(); c.fill();
      });
    },
    drawFront: function (ctx, b, o, q) {
      for (const p of q.flying || []) {
        if (p.t < 0) continue;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 22 + p.spin);
        ctx.fillStyle = '#e0b256'; ctx.fillRect(-5, -2.5, 10, 5);
        ctx.fillStyle = '#8a6a2c'; ctx.fillRect(2, -2.5, 3, 5);
        ctx.restore();
      }
    } });

  function noteShot(b, q, t, dmg) {
    if (q.seenAt !== b.time) { q.seenAt = b.time; q.seen.clear(); }
    const sum = (q.seen.get(t) || 0) + dmg, p = q.pend;
    q.seen.set(t, sum);
    q.last = sum;
    if (!p || b.time > p.until || p.t.dead || p.t === t || sum > p.dmg) q.pend = { t: t, dmg: sum, until: b.time + V.aid.window };
  }
  function aidShot(b, q, t, dmg) {
    const m = aimed(b, q, t);
    toss(q, m, t, { dur: V.aid.fly, dmg: dmg });
    const c = center(t);
    api.eqFire(b, q, m.x, m.y, c.x, c.y);
    sound(b, 'rifle');
  }
  gear('aidRifle', 'sniper', '더 자주 쏜다', {
    card: { name: '지원 소총', rarity: 'rare', tags: ['precision'], interval: 2.2, scale: 'mul', scaleKeys: ['k'], eff: { k: 0.5 },
      desc: '내 탄에 맞고도 버틴 적에게 한 발 더 쏜다. 내 한 발이 셀수록 이 탄도 세다' },
    tick: function (b, q, dt) {
      if (!q.seen) {
        q.seen = new Map();
        (b.on.dmg || (b.on.dmg = [])).push(function (bb, t, bu, dmg) { if (bu.owner === 'hero') noteShot(bb, q, t, dmg); return dmg; });
      }
      fly(b, q, dt, function (bb, qq, p) { strike(bb, qq, p, p.dmg, 3); });
    },
    cast: function (b, q) {
      const p = q.pend;
      if (!p || b.time > p.until || !alive(b, p.t)) return false;
      q.pend = null;
      aidShot(b, q, p.t, p.dmg * q.eff.k);   // p.dmg 에는 이미 내 총의 배수가 들어 있다
      return true;
    },
    at: function (b, q, x, y) {
      const t = near(b, x, y)[0];
      if (t) aidShot(b, q, t, (q.last || V.aid.fallback) * q.eff.k);
    },
    drawBack: function (ctx, b, o, q) {
      drawMount(ctx, b, q, o, '#55604f', function (c, x, y) {
        c.fillStyle = '#2b2622'; c.fillRect(x - 10, y - 3, 22, 5);
        c.fillRect(x - 22, y - 13, 12, 5);
      });
    },
    drawFront: function (ctx, b, o, q) {
      ctx.strokeStyle = '#ffe3a0'; ctx.lineWidth = 3;
      for (const p of q.flying || []) { ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    } });

  const burning = (t) => !!t.burn;
  function rocketShot(b, q, t) {
    const m = mount(b, q), c = center(t);
    const arc = Math.max(20, Math.min(V.rocket.arc, (c.y - m.y + Math.tan(20 * Math.PI / 180) * (c.x - m.x)) / 4));
    toss(q, m, t, { dur: V.rocket.fly, arc: arc, dmg: q.eff.dmg * dmgMul(b) });
    api.eqFire(b, q, m.x, m.y, c.x, c.y);
    sound(b, 'launch');
  }
  function boom(b, q, p) {
    b.events.push({ t: 'explosion', x: p.x, y: p.y, r: q.eff.r, dmg: p.dmg, src: 'frag' });
    for (const t of api.targets(b)) {
      if (distTo(b, t, p.x, p.y) > q.eff.r) continue;
      const c = center(t);
      api.hurt(b, t, p.dmg * (q.eff.hot && burning(t) ? q.eff.hot : 1), 8, 'eq:' + q.id, c.x, c.y);
    }
  }
  gear('heatRocket', 'gunner', '로켓을 더 자주 쏜다', {
    card: { name: '열추적 로켓', rarity: 'rare', tags: ['fire', 'explosion'], interval: 3, scale: 'mul', scaleKeys: ['dmg'], eff: { dmg: 80, r: 45, hot: 1.8 },
      desc: '{interval}초마다 작은 로켓이 불붙은 적부터 찾아간다. 불붙은 적은 더 아프다' },
    tick: function (b, q, dt) { fly(b, q, dt, boom); },
    cast: function (b, q) {
      const m = mount(b, q), t = near(b, m.x, m.y, burning)[0];
      if (!t) return false;
      rocketShot(b, q, t);
      return true;
    },
    at: function (b, q, x, y) { const t = near(b, x, y)[0]; if (t) rocketShot(b, q, t); },
    drawBack: function (ctx, b, o, q) {
      drawMount(ctx, b, q, o, '#6a4a3a', function (c, x, y) {
        c.fillStyle = '#2b2622'; c.fillRect(x - 12, y - 11, 14, 7); c.fillRect(x - 12, y - 2, 14, 7);
        c.fillStyle = '#c8552e'; c.fillRect(x + 1, y - 10, 3, 5); c.fillRect(x + 1, y - 1, 3, 5);
      });
    },
    drawFront: function (ctx, b, o, q) {
      for (const p of q.flying || []) {
        const a = Math.atan2(p.y - p.py, p.x - p.px);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
        ctx.fillStyle = 'rgba(120,112,104,0.5)'; ctx.fillRect(-30, -2, 18, 4);
        ctx.fillStyle = Math.floor(b.time * 30) % 2 ? '#ffb13d' : '#e0671f'; ctx.fillRect(-13, -2, 7, 4);
        ctx.fillStyle = '#d8d4ca'; ctx.fillRect(-7, -2, 12, 4);
        ctx.fillStyle = '#c8552e'; ctx.fillRect(4, -2, 3, 4);
        ctx.restore();
      }
    } });

  const boundNow = (b, t) => t.hold > 0 || t.chillT > 0 || !!(b.slow && b.slow.t > 0);
  function nailShot(b, q, list) {
    const m = aimed(b, q, list[0]), N = V.nail, dmg = q.eff.dmg * dmgMul(b);
    for (let i = 0; i < q.eff.n; i++) {
      const t = i < N.first ? list[0] : list[1] || list[0], c = center(t);
      toss(q, { x: m.x, y: m.y + (i % 3 - 1) * 3 }, t, { t: -i * N.stagger, dur: Math.max(0.05, Math.hypot(c.x - m.x, c.y - m.y) / N.speed), dmg: dmg });
    }
    const c = center(list[0]);
    api.eqFire(b, q, m.x, m.y, c.x, c.y);
    sound(b, 'harpoon');
  }
  function drawNail(ctx, len) {
    ctx.fillStyle = '#1d1b19';
    ctx.fillRect(-len - 1, -3, len - 5, 6); ctx.fillRect(-len - 4, -5, 5, 10);
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(2, 0); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9ced2';
    ctx.fillRect(-len, -2, len - 6, 4); ctx.fillRect(-len - 3, -4, 3, 8);
    ctx.beginPath(); ctx.moveTo(-6, -2.5); ctx.lineTo(0, 0); ctx.lineTo(-6, 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f6f7'; ctx.fillRect(-len, -2, len - 6, 1);
  }
  const STUCK = { life: 1.4, max: 24 };
  function stick(q, t, p) {
    const s = q.stuck || (q.stuck = []), n = q.stuckN = (q.stuckN || 0) + 1;
    if (s.length >= STUCK.max) s.shift();
    s.push({ t: t, ox: (n * 4 % 7 - 3) / 6 * (t.w || 60) * 0.7, oy: -(n * 3 % 5) / 4 * (t.h || 40) * 0.4, a: Math.atan2(p.ty - p.y0, p.tx - p.x0) + (n * 3 % 5 - 2) * 0.16, len: 24 + n * 5 % 3 * 4, left: STUCK.life });
  }
  function ageStuck(b, q, dt) {
    const s = q.stuck;
    if (!s || !s.length) return;
    for (let i = s.length - 1; i >= 0; i--) { s[i].left -= dt; if (s[i].left <= 0 || !alive(b, s[i].t)) s.splice(i, 1); }
  }
  gear('nailGun', 'natans', '못을 더 자주 쏜다', {
    card: { name: '못 발사기', rarity: 'rare', tags: ['pierce'], interval: 2.4, scale: 'mul', scaleKeys: ['dmg'], eff: { dmg: 14, n: 6, bound: 2.2 },
      desc: '{interval}초마다 못을 한 움큼 쏜다. 묶이거나 느려진 적부터 노리고 훨씬 아프게 한다' },
    tick: function (b, q, dt) {
      ageStuck(b, q, dt);
      fly(b, q, dt, function (bb, qq, p) {
        const t = alive(bb, p.tgt) ? p.tgt : null;
        strike(bb, qq, p, p.dmg * (t && boundNow(bb, t) ? qq.eff.bound : 1), 4);
        if (t) stick(qq, t, p);
      });
    },
    cast: function (b, q) {
      const m = mount(b, q), list = near(b, m.x, m.y, function (t) { return boundNow(b, t); });
      if (!list.length) return false;
      nailShot(b, q, list);
      return true;
    },
    at: function (b, q, x, y) { const list = near(b, x, y); if (list.length) nailShot(b, q, list); },
    drawBack: function (ctx, b, o, q) {
      drawMount(ctx, b, q, o, '#5a6670', function (c, x, y) {
        c.fillStyle = '#2b2622';
        for (const dy of [-6, -1, 4]) c.fillRect(x - 10, y + dy, 13, 3);
      });
    },
    drawFront: function (ctx, b, o, q) {
      for (const s of q.stuck || []) {   // 끝은 몸에 묻히고 뒤쪽 몸통과 머리만 나온다
        const c = center(s.t);
        ctx.save(); ctx.translate(c.x + s.ox, c.y + s.oy); ctx.rotate(s.a);
        ctx.beginPath(); ctx.rect(-s.len - 6, -9, s.len + 2, 18); ctx.clip();
        drawNail(ctx, s.len);
        ctx.restore();
        ctx.fillStyle = '#1d1b19'; ctx.fillRect(c.x + s.ox - 5 * Math.cos(s.a) - 2, c.y + s.oy - 5 * Math.sin(s.a) - 3, 4, 6);
      }
      for (const p of q.flying || []) {
        if (p.t < 0) continue;
        const a = Math.atan2(p.ty - p.y0, p.tx - p.x0);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
        ctx.fillStyle = 'rgba(236,238,240,0.55)'; ctx.fillRect(-40, -1, 10, 2);
        ctx.fillStyle = 'rgba(236,238,240,0.25)'; ctx.fillRect(-48, -1, 8, 2);
        drawNail(ctx, 26);
        ctx.restore();
      }
    } });

  const linked = (b, q) => b.equip.filter(function (x) { return x !== q && x.id !== q.id && x.interval !== null; });
  function shell(b, q, x, y) {
    const m = mount(b, q), dmg = q.eff.dmg * dmgMul(b);
    (q.flying || (q.flying = [])).push({ x0: m.x, y0: m.y, x: m.x, y: m.y, px: m.x, py: m.y, tx: x, ty: y, tgt: null, t: 0, dur: V.mortar.fly, arc: V.mortar.arc, ex: 1.5, dmg: dmg });
    q.shotAt = b.time;   // 레일의 포탄이 한 칸씩 올라가는 움직임(gearfx.drawMortar)
    api.eqFire(b, q, m.x, m.y, x, y);
    sound(b, 'compShot');
  }
  function shellNearest(b, q) {
    const m = mount(b, q), t = near(b, m.x, m.y)[0];
    if (!t) return false;
    const c = center(t);
    shell(b, q, c.x + (t.svx || 0) * V.mortar.fly, Math.min(D.FIELD.groundY, c.y + (t.svy || 0) * V.mortar.fly));
    return true;
  }
  gear('linkMortar', 'aparine', '포탄을 더 많이 쏜다', {
    card: { name: '연동 박격포', rarity: 'epic', tags: ['explosion'], interval: 2.5, scale: 'mul', scaleKeys: ['dmg'], eff: { dmg: 34, r: 45 },
      desc: '다른 장비가 움직일 때마다 작은 포탄을 하나 같이 쏜다. 다른 장비가 없으면 혼자 천천히 쏜다' },
    tick: function (b, q, dt) {
      fly(b, q, dt, boom);
      const seen = q.seen || (q.seen = {}), gate = q.gate || (q.gate = {});
      const rate = KIT.gears[q.id].card.interval / q.interval;   // 짝이 타면 더 자주: 한 번에 1발보다 조금 더 쌓인다
      for (const x of b.equip) {
        if (x === q || x.id === q.id) continue;
        let d = x.casts - (seen[x.slot] || 0);
        seen[x.slot] = x.casts;
        if (d <= 0) continue;
        if (x.interval !== null && x.interval < V.mortar.fastGap) {
          if (b.time < (gate[x.slot] || 0)) continue;
          gate[x.slot] = b.time + V.mortar.fastGap; d = 1;
        }
        q.credit = (q.credit || 0) + d * rate;
      }
      q.cool = Math.max(0, (q.cool || 0) - dt);
      if (q.credit >= 1 && !q.cool) {
        if (shellNearest(b, q)) { q.credit -= 1; q.cool = V.mortar.space; }
        else q.credit = 0;
      }
    },
    cast: function (b, q) { return linked(b, q).length ? false : shellNearest(b, q); },
    at: function (b, q, x, y) { shell(b, q, x, y); },
    drawBack: function (ctx, b, o, q) {
      drawMount(ctx, b, q, o, '#4f574c', function (c, x, y) {
        c.save(); c.translate(x - 16, y - 6); c.rotate(-0.7);
        c.fillStyle = '#2b2622'; c.fillRect(0, -5, 22, 10); c.fillStyle = '#8c8a84'; c.fillRect(18, -6, 4, 12);
        c.restore();
      });
    },
    drawFront: function (ctx, b, o, q) {
      for (const p of q.flying || []) {
        ctx.fillStyle = 'rgba(120,112,104,0.4)'; ctx.fillRect(p.px - 2, p.py - 2, 4, 4);
        ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8c8a84'; ctx.fillRect(p.x - 2, p.y - 3, 3, 3);
      }
    } });

  if (isNode) module.exports = { V: V };
})(typeof window !== 'undefined' ? window : globalThis);
