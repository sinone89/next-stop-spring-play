(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const HERO = 'puncta';
  const F = D.FIELD;
  const api = KIT.api;

  function pool() {
    const a = [];
    for (let i = 0; i < 48; i++) a.push({ kind: '', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, r: 0 });
    return { a: a, i: 0, n: 0 };
  }
  function emit(p, kind, x, y, vx, vy, life, r) {
    const q = p.a[p.i];
    p.i = (p.i + 1) % p.a.length; p.n++;
    q.kind = kind; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.t = 0; q.life = life; q.r = r;
  }
  function jit(n, k) { return Math.sin(n * 12.9898 + k * 78.233); }
  function burstParts(p, kind, x, y, n, speed, life, r) {
    for (let i = 0; i < n; i++) {
      const a = jit(p.n, 1) * Math.PI, v = speed * (0.6 + 0.4 * Math.abs(jit(p.n, 2)));
      emit(p, kind, x, y, Math.cos(a) * v, Math.sin(a) * v - speed * 0.2, life, r);
    }
  }
  function stepParts(p, dt) {
    for (const q of p.a) {
      if (q.t >= q.life) continue;
      q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.kind === 'casing' || q.kind === 'shard') q.vy += 900 * dt;
      else if (q.kind === 'smoke') { q.r += 16 * dt; q.vx *= 1 - 2 * dt; q.vy -= 30 * dt; }
      else if (q.kind === 'dust') { q.r += 24 * dt; q.vx *= 1 - 5 * dt; q.vy *= 1 - 5 * dt; }
    }
  }
  function drawParts(ctx, p) {
    for (const q of p.a) {
      if (q.t >= q.life) continue;
      const k = 1 - q.t / q.life;
      if (q.kind === 'smoke' || q.kind === 'dust') {
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = q.kind === 'dust' ? '#a89c86' : '#b9bcc4';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
      } else if (q.kind === 'casing') {
        ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = '#d9a441';
        const flip = Math.floor(q.t * 16) % 2;
        ctx.fillRect(q.x - (flip ? 3 : 6), q.y - (flip ? 6 : 3), flip ? 6 : 12, flip ? 12 : 6);
      } else {
        ctx.globalAlpha = Math.min(1, k * 1.5);
        ctx.strokeStyle = q.kind === 'spark' ? '#ffc861' : '#aeb6c2'; ctx.lineWidth = q.r;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  function streak(ctx, bu, len, w, color) {
    const v = Math.hypot(bu.vx, bu.vy) || 1;
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(bu.x - bu.vx / v * len, bu.y - bu.vy / v * len); ctx.lineTo(bu.x, bu.y); ctx.stroke();
  }

  function gunStart(b) {
    const seg = [];
    for (let i = 0; i < 12; i++) seg.push({ x0: 0, y0: 0, x1: 0, y1: 0, t: 1, w: 0 });
    b.gs = { fx: pool(), shots: 0, seg: seg, segI: 0, ret: 0, retShot: -1, owed: 0, chase: 0, chaseShot: -1, back: { x: 0, y: 0, t: 1 } };
  }
  function fired(b, dt) {
    const st = b.gs, h = b.hero;
    stepParts(st.fx, dt);
    for (const q of st.seg) if (q.t < 1) q.t += dt / 0.22;
    if (h.shots === st.shots) return false;
    st.shots = h.shots;
    return true;
  }
  function muzzleSmoke(b, side) {
    const m = api.viewMuzzle(b), p = b.gs.fx;
    emit(p, 'casing', m.mx - 52, m.my - 6, -110, -230, 0.55, 2);
    emit(p, 'smoke', m.mx, m.my, 60, -12, 0.45, 5);
    if (side) {   // 총구 제동기: 위아래로 뿜는 연기
      emit(p, 'smoke', m.mx - 6, m.my - 6, 10, -150, 0.5, 6);
      emit(p, 'smoke', m.mx - 6, m.my + 6, 10, 130, 0.5, 6);
    }
  }

  const ANTI = { big: 1.4, tank: 2, shockR: 90, shock: 0.4, shockPush: 8 };
  KIT.gun('antimat', { hero: HERO, base: 'sniper', name: '대물 저격총', desc: '정예와 보스에게 더 세다',
    ups: [{ name: '대전차 저격총', desc: '정예와 보스에게 더 세게 들어간다' }, { name: '충격 저격총', desc: '맞은 자리 둘레에 충격이 퍼진다' }],
    values: { dmg: 520, interval: 0.65, mag: 6, reload: 1.5, pierce: 5, push: 14, speed: 3000 },
    start: gunStart,
    tick: function (b, g, dt) { if (fired(b, dt)) muzzleSmoke(b, true); },
    dmg: function (b, t, bu, dmg) { return t === b.boss || t.elite ? dmg * (b.gunUp === 1 ? ANTI.tank : ANTI.big) : dmg; },
    hit: function (b, t, bu, x, y) {
      const st = b.gs;
      if (b.gunUp === 1 && (t === b.boss || t.elite)) burstParts(st.fx, 'shard', x, y, 10, 340, 0.45, 3.5);
      if (b.gunUp === 2 && !bu.shocked) {   // 한 발에 한 번
        bu.shocked = true;
        const q = st.seg[st.segI]; st.segI = (st.segI + 1) % st.seg.length;
        q.x0 = x; q.y0 = y; q.x1 = x; q.y1 = y; q.t = 0; q.w = ANTI.shockR;
        burstParts(st.fx, 'shard', x, y, 12, 320, 0.4, 3);
        for (let i = 0; i < 8; i++) { const a = i * 0.785; emit(st.fx, 'dust', x + Math.cos(a) * 20, y + Math.sin(a) * 12, Math.cos(a) * 300, Math.sin(a) * 180, 0.55, 9); }
        const n = b.events.length;
        api.burst(b, x, y, ANTI.shockR, bu.dmg * ANTI.shock, ANTI.shockPush, 'hero', bu);
        if (b.events[n] && b.events[n].t === 'explosion') b.events.splice(n, 1);   // 불길 폭발 그림은 쓰지 않는다(피해만 그대로)
        b.events.push({ t: 'kitSfx', name: 'bomb', shake: 4 });   // 터지는 소리와 흔들림 (이미 있는 소리)
      }
      return false;
    },
    drawFront: function (ctx, b) {
      for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit) continue;
        streak(ctx, bu, 80, b.gunUp === 1 ? 11 : 7, 'rgba(90,96,110,0.7)');
        streak(ctx, bu, 60, b.gunUp === 1 ? 5 : 3, b.gunUp === 1 ? '#ffb14a' : '#fff1cf');
      }
      for (const q of b.gs.seg) {   // 충격: 퍼지는 먼지 고리
        if (q.t >= 1) continue;
        ctx.globalAlpha = 0.75 * (1 - q.t);
        ctx.strokeStyle = '#d6d0c2'; ctx.lineWidth = 8 * (1 - q.t) + 1;
        ctx.beginPath(); ctx.arc(q.x0, q.y0, q.w * (0.3 + 0.7 * q.t), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      drawParts(ctx, b.gs.fx);
    } });

  const RICO = { bounces: 4, extra: 1, grow: 1.35, reach: 420 };
  function nextFoe(b, bu, x, y) {
    let best = null, bd = RICO.reach * RICO.reach, bx = 0, by = 0;
    for (const t of api.targets(b)) {
      if (t.dead || bu.hits.indexOf(t === b.boss ? 'boss' : t.id) >= 0) continue;
      const c = api.centerOf(t), d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
      if (d < bd) { bd = d; best = t; bx = c.x; by = c.y; }
    }
    return best ? { x: bx, y: by } : null;
  }
  KIT.gun('ricochet', { hero: HERO, base: 'sniper', name: '도탄 저격총', desc: '맞은 탄이 다른 적에게 튕긴다',
    ups: [{ name: '연쇄 도탄 저격총', desc: '탄이 한 번 더 튕긴다' }, { name: '가속 도탄 저격총', desc: '튕길수록 더 세다' }],
    values: { dmg: 540, interval: 0.46, mag: 9, reload: 1.25, pierce: 0, push: 8, speed: 2600 },
    start: gunStart,
    tick: function (b, g, dt) { if (fired(b, dt)) muzzleSmoke(b, false); },
    bullet: function (b, g, bu) { bu.bounce = RICO.bounces + (b.gunUp === 1 ? RICO.extra : 0) + (b.charms && b.charms.indexOf('piercer') >= 0 ? 1 : 0); bu.bounced = 0; },
    hit: function (b, t, bu, x, y) {
      if (!(bu.bounce > 0) || bu.dead) return false;
      const to = nextFoe(b, bu, x, y);
      if (!to) return false;
      const st = b.gs, v = Math.hypot(bu.vx, bu.vy), dx = to.x - x, dy = to.y - y, d = Math.hypot(dx, dy) || 1;
      bu.bounce -= 1; bu.bounced += 1;
      if (b.gunUp === 2) bu.dmg *= RICO.grow;
      bu.x = bu.px = x; bu.y = bu.py = y; bu.vx = dx / d * v; bu.vy = dy / d * v;
      const q = st.seg[st.segI]; st.segI = (st.segI + 1) % st.seg.length;
      q.x0 = x; q.y0 = y; q.x1 = to.x; q.y1 = to.y; q.t = 0; q.w = b.gunUp === 2 ? 2 + 2.5 * bu.bounced : 3;
      burstParts(st.fx, 'spark', x, y, 5, 240, 0.22, 2.5);
      b.events.push({ t: 'kitSfx', name: 'wallHit' });
      return true;
    },
    drawFront: function (ctx, b) {
      for (const q of b.gs.seg) {   // 튕겨 간 길
        if (q.t >= 1) continue;
        ctx.globalAlpha = 1 - q.t;
        ctx.strokeStyle = '#ff9b42'; ctx.lineWidth = q.w + 3;
        ctx.beginPath(); ctx.moveTo(q.x0, q.y0); ctx.lineTo(q.x1, q.y1); ctx.stroke();
        ctx.strokeStyle = '#fff1bd'; ctx.lineWidth = q.w * 0.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit || !bu.bounced) continue;
        streak(ctx, bu, 36, b.gunUp === 2 ? 3 + 2 * bu.bounced : 4, '#ffc861');
      }
      drawParts(ctx, b.gs.fx);
    } });

  const HUNT = { chase: 1.6, low: 0.5, finish: 1.8 };
  function giveBack(b) {
    const st = b.gs, h = b.hero;
    if (h.reloadT > 0) { h.reloadT = 0; h.ammo[h.gun] = 1; st.ret = 1; return; }
    if (h.ammo[h.gun] < api.gunStats(b).mag) { h.ammo[h.gun] += 1; st.ret += 1; }
  }
  KIT.gun('hunter', { hero: HERO, base: 'sniper', name: '사냥 저격총', desc: '한 발에 쓰러뜨리면 그 탄이 돌아온다',
    ups: [{ name: '추격 저격총', desc: '쓰러뜨리면 다음 한 발이 더 세다' }, { name: '마무리 저격총', desc: '체력이 적은 적에게 더 세다' }],
    values: { dmg: 440, interval: 0.62, mag: 7, reload: 1.4, pierce: 5, push: 8, speed: 2600 },
    start: gunStart,
    tick: function (b, g, dt) {
      const st = b.gs;
      if (st.back.t < 1) st.back.t += dt / 0.3;
      if (fired(b, dt)) muzzleSmoke(b, false);
    },
    bullet: function (b, g, bu) {
      const st = b.gs, shot = b.hero.shots;
      if (st.ret > 0 && st.retShot !== shot) { st.ret -= 1; st.retShot = shot; }
      if (st.retShot === shot && bu.last) { bu.dmg /= D.CHARMS.lastShot.mul; bu.last = false; }
      if (st.chase && st.chaseShot !== shot) { st.chase = 0; st.chaseShot = shot; }
      if (st.chaseShot === shot) { bu.dmg *= HUNT.chase; bu.chased = true; }
    },
    reloaded: function (b) { b.gs.ret = 0; },
    dmg: function (b, t, bu, dmg) {
      bu.fresh = t !== b.boss && t.hp >= t.maxHp ? t.id : null;
      return b.gunUp === 2 && t.hp < t.maxHp * HUNT.low ? dmg * HUNT.finish : dmg;
    },
    hit: function (b, t, bu, x, y) {
      if (b.gunUp === 2 && t.hp < t.maxHp * HUNT.low) burstParts(b.gs.fx, 'shard', x, y, 7, 300, 0.4, 3);
      return false;
    },
    kill: function (b, e, bu) {
      const st = b.gs;
      if (b.gunUp === 1) st.chase = 1;
      if (bu.fresh !== e.id || bu.gaveBack) return;   // 한 발에 한 번
      bu.gaveBack = true;
      giveBack(b);
      const c = api.centerOf(e);
      st.back.x = c.x; st.back.y = c.y; st.back.t = 0;
      b.events.push({ t: 'kitSfx', name: 'reloadEnd' });
    },
    drawFront: function (ctx, b) {
      const st = b.gs, m = api.viewMuzzle(b);
      for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit) continue;
        if (bu.chased) { streak(ctx, bu, 90, 9, 'rgba(255,120,40,0.7)'); streak(ctx, bu, 70, 3.5, '#fff1bd'); }
        else if (b.gunUp === 2) streak(ctx, bu, 50, 3, '#d8dbe2');
      }
      if (st.back.t < 1) {   // 쓰러진 자리에서 총으로 돌아오는 탄
        const k = st.back.t, x = st.back.x + (m.mx - 40 - st.back.x) * k, y = st.back.y + (m.my - st.back.y) * k - Math.sin(k * Math.PI) * 90;
        ctx.save(); ctx.translate(x, y); ctx.rotate(k * 14);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(-9, -4, 13, 8);
        ctx.fillStyle = '#c9ced8'; ctx.fillRect(4, -3, 6, 6);
        ctx.restore();
      }
      if (st.chase) {   // 다음 한 발이 장전됨: 총열의 불티
        ctx.fillStyle = '#ff9b42';
        for (let i = 0; i < 3; i++) ctx.fillRect(m.mx - 12 - i * 10, m.my - 12 - 3 * Math.abs(Math.sin(b.time * 12 + i * 2)), 4, 4);
      }
      drawParts(ctx, st.fx);
    } });

  const BREATH = { charge: 2, mul: 3, window: 10, min: 0.3, cd: 16, pierce: 3 };
  KIT.skill('puncta1', { hero: HERO, slot: 1, name: '정조준', desc: '쏘지 않고 겨누면 다음 한 발이 세진다', cd: BREATH.cd, icon: 'breath',
    chargeK: 0.8,   // 충전칸이 상점에 보이는 몫(D.SKILL.puncta.chargeK)과 같아야 한다
    up: { desc: '힘이 모이는 시간이 절반으로 준다' },
    cast: function (b, s) {
      s.left = BREATH.window; s.k = 0; s.shots = b.hero.shots; s.puff = 0;
      if (!s.fx) s.fx = pool();
      b.events.push({ t: 'kitSfx', name: 'charm' });
      return true;
    },
    stats: function (g, b, s) { if (s.left > 0 && s.k >= BREATH.min) { g.dmg *= 1 + BREATH.mul * s.k; g.pierce += BREATH.pierce; } },
    bossShot: true,
    share: function (b, s) { return s.left > 0 && s.k >= BREATH.min ? 1 - 1 / (1 + BREATH.mul * s.k) : null; },
    tick: function (b, s, dt) {
      if (s.fx) stepParts(s.fx, dt);
      if (!(s.left > 0)) return;
      const h = b.hero, m = api.viewMuzzle(b);
      if (h.shots !== s.shots) {   // 방금 쏜 한 발: 모은 힘이 있었으면 여기서 끝난다
        s.shots = h.shots;
        if (s.k >= BREATH.min) {
          for (const bu of b.bullets) if (bu.kit && !bu.seen) bu.breath = s.k;
          burstParts(s.fx, 'spark', m.mx, m.my, 10, 320, 0.25, 3);
          for (let i = 0; i < 5; i++) emit(s.fx, 'smoke', m.mx + i * 10, m.my, 90 - i * 10, -20 + 10 * jit(i, 9), 0.7, 8);
          b.events.push({ t: 'kitSfx', name: 'sniperShot', shake: 4 });
          s.left = 0;
        }
        s.k = 0;
        if (!s.left) return;
      }
      for (const bu of b.bullets) bu.seen = true;
      s.left = Math.max(0, s.left - dt);
      if (h.trigger || h.reloadT > 0 || h.stunT > 0) return;
      const was = s.k;
      s.k = Math.min(1, s.k + dt / (BREATH.charge * (s.up ? 0.5 : 1)));
      if (s.k >= 1 && was < 1) b.events.push({ t: 'kitSfx', name: 'bolt' });
      s.puff -= dt;
      if (s.puff > 0) return;
      s.puff = 0.5;
      emit(s.fx, 'smoke', b.hero.x + 18, m.my - 42, 26, -8, 0.8, 3);   // 내쉬는 숨
    },
    drawFront: function (ctx, b, o, s) {
      if (!s.fx) return;
      if (s.left > 0) {   // 겨눈 쪽으로 가늘어지는 조준선과 힘 눈금
        const m = api.viewMuzzle(b), k = s.k || 0;
        ctx.globalAlpha = 0.25 + 0.5 * k;
        ctx.strokeStyle = '#f2f6fa'; ctx.lineWidth = 1 + (k >= 1 ? 1 : 0);
        const len = 90 + 260 * k;
        ctx.beginPath(); ctx.moveTo(m.mx, m.my); ctx.lineTo(m.mx + Math.cos(m.ang) * len, m.my + Math.sin(m.ang) * len); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#1a1c22'; ctx.fillRect(b.hero.x - 31, m.my - 112, 62, 8);
        ctx.fillStyle = k >= 1 ? '#fff1bd' : '#d9a441'; ctx.fillRect(b.hero.x - 30, m.my - 111, 60 * k, 6);
        if (k >= 1) o.flame(m.mx - 4, m.my + 4, 10, 8, b.time, 5, 0.9);
      }
      for (const bu of b.bullets) {
        if (bu.dead || !bu.breath) continue;
        streak(ctx, bu, 160, 4 + 10 * bu.breath, 'rgba(220,226,236,0.5)');
        streak(ctx, bu, 110, 2 + 4 * bu.breath, '#fff1bd');
      }
      drawParts(ctx, s.fx);
    } });

  const WEAK = { dur: 6, cd: 20, mul: 2.2, r: 16, bossR: 28 };
  const spot = { x: 0, y: 0 };
  function weakOf(b, t) {
    const r = api.rectOf(t), w = r.x1 - r.x0, h = r.y1 - r.y0;
    if (t === b.boss) { spot.x = r.x0 + w * 0.22; spot.y = Math.min(F.groundY - 24, r.y0 + h * 0.72); }
    else { spot.x = r.x0 + w * 0.3; spot.y = r.y0 + h * 0.32; }
    return spot;
  }
  function onSpot(b, t, bu) {
    const p = weakOf(b, t), v = Math.hypot(bu.vx, bu.vy) || 1;
    return Math.abs((p.x - bu.x) * bu.vy - (p.y - bu.y) * bu.vx) / v <= (t === b.boss ? WEAK.bossR : WEAK.r);
  }
  function aimAtWeak(b, bu) {
    let best = null, bd = Infinity;
    for (const t of api.targets(b)) {
      if (t.dead) continue;
      const c = api.centerOf(t), d = (c.x - F.carRightX) * (c.x - F.carRightX) + (c.y - F.deckY) * (c.y - F.deckY);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return;
    const p = weakOf(b, best), dx = p.x - bu.x, dy = p.y - bu.y, d = Math.hypot(dx, dy) || 1, v = Math.hypot(bu.vx, bu.vy);
    bu.vx = dx / d * v; bu.vy = dy / d * v;
  }
  KIT.skill('puncta2', { hero: HERO, slot: 2, name: '약점 간파', desc: '몇 초 동안 약점이 보인다', cd: WEAK.cd, icon: 'weakspot',
    up: { desc: '약점이 보이는 동안 쏘면 알아서 맞힌다' },
    cast: function (b, s) {
      s.left = WEAK.dur;
      if (!s.fx) s.fx = pool();
      for (const bu of b.bullets) bu.looked = true;
      b.events.push({ t: 'kitSfx', name: 'lantern' });
      return true;
    },
    bossShot: true,
    share: function (b, s) { return s.left > 0 ? 0 : null; },   // 스킬 몫은 약점에 맞았을 때만(아래 dmg 의 spotShare)
    dmg: function (b, t, bu, dmg, s) {
      bu.spotShare = 0;
      if (!(s.left > 0) || bu.owner !== 'hero' || !bu.vx && !bu.vy || !onSpot(b, t, bu)) return dmg;
      const p = weakOf(b, t);
      burstParts(s.fx, 'shard', p.x, p.y, 5, 260, 0.35, 3);
      bu.spotShare = 1 - 1 / WEAK.mul;
      return dmg * WEAK.mul;
    },
    tick: function (b, s, dt) {
      if (s.fx) stepParts(s.fx, dt);
      if (!(s.left > 0)) return;
      s.left = Math.max(0, s.left - dt);
      if (!s.up) return;
      for (const bu of b.bullets) {
        if (!bu.kit || bu.looked) continue;
        bu.looked = true;
        if (!bu.toMark && !bu.toSpot) aimAtWeak(b, bu);   // 표식 · 보스 약점을 겨눈 탄은 그대로
      }
    },
    drawFront: function (ctx, b, o, s) {
      if (!s.fx) return;
      if (s.left > 0) {   // 놋쇠빛 네 모서리 (빨간 표식 · 보스의 약점 불빛과 다른 모양)
        const fade = Math.min(1, s.left * 2), pulse = 2 * Math.abs(Math.sin(b.time * 6));
        ctx.globalAlpha = fade;
        for (const t of api.targets(b)) {
          if (t.dead) continue;
          const p = weakOf(b, t), n = (t === b.boss ? 22 : 12) + pulse;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const sx = i % 2 ? 1 : -1, sy = i < 2 ? -1 : 1;
            ctx.moveTo(p.x + sx * n, p.y + sy * (n - 7)); ctx.lineTo(p.x + sx * n, p.y + sy * n); ctx.lineTo(p.x + sx * (n - 7), p.y + sy * n);
          }
          ctx.strokeStyle = '#1a1c22'; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#fff1bd'; ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;
      }
      drawParts(ctx, s.fx);
    } });
})(typeof window !== 'undefined' ? window : globalThis);
