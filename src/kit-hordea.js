(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const HERO = 'hordea';
  const api = KIT.api;
  const DEG = Math.PI / 180;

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
    }
  }
  function drawParts(ctx, p) {
    for (const q of p.a) {
      if (q.t >= q.life) continue;
      const k = 1 - q.t / q.life;
      if (q.kind === 'smoke') {
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = '#b9bcc4';
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
      } else if (q.kind === 'casing') {
        ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = '#d9a441';
        const flip = Math.floor(q.t * 16) % 2;
        ctx.fillRect(q.x - (flip ? 2 : 4), q.y - (flip ? 4 : 2), flip ? 4 : 8, flip ? 8 : 4);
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
  function small(b, t) {
    if (t === b.boss || t.elite || t.type === 'truck' || t.type === 'shield') return false;
    const d = D.ENEMIES[t.type];
    return !(d && d.big);
  }
  function pouring(b) {
    for (const s of b.skills || []) if (s.id === 'hordea1' && s.left > 0) return true;
    return false;
  }

  function gunStart(b) { b.gs = { fx: pool(), shots: 0, charge: 0, power: 1, burst: 0 }; }
  function fired(b, dt) {
    const st = b.gs, h = b.hero;
    stepParts(st.fx, dt);
    if (h.shots === st.shots) return false;
    st.shots = h.shots;
    return true;
  }

  const SMG = { gap: 9, twin: 0.65, step: 0.06, cap: 0.9, keep: 1.5 };
  KIT.gun('smg', { hero: HERO, base: 'pistol', name: '기관단총', desc: '쉬지 않고 퍼붓는 권총',
    ups: [{ name: '쌍열 기관단총', desc: '탄이 두 줄로 나간다' }, { name: '집중 기관단총', desc: '맞힐수록 더 아프다' }],
    values: { dmg: 72, interval: 0.07, mag: 46, reload: 1.0, spread: 2.4, bloom: 0.8, bloomMax: 8, pierce: 2, push: 2 },
    start: gunStart,
    tick: function (b, g, dt) {
      if (!fired(b, dt)) return;
      const m = api.viewMuzzle(b);
      emit(b.gs.fx, 'casing', m.mx - 26, m.my - 4, -90 - 40 * jit(b.gs.fx.n, 3), -190, 0.45, 2);
    },
    shot: function (b, g) {
      if (b.gunUp !== 1) return false;
      const m = api.muzzle(b), a = m.ang + (b.rng() * 2 - 1) * (g.spread + b.hero.bloom) * DEG;
      for (let i = -1; i <= 1; i += 2) {
        const x = m.mx - Math.sin(a) * SMG.gap * i, y = m.my + Math.cos(a) * SMG.gap * i;
        api.bullet(b, g, a, { x: x, y: y, px: x, py: y, twin: i });
      }
      return true;
    },
    bullet: function (b, g, bu) { if (bu.twin) { bu.dmg *= SMG.twin; if (bu.twin > 0) bu.frag = null; } },
    dmg: function (b, t, bu, dmg) {
      if (b.gunUp !== 2 || !(b.time - t.smgAt < SMG.keep)) return dmg;
      return dmg * (1 + Math.min(SMG.cap, t.smgN * SMG.step));
    },
    hit: function (b, t, bu, x, y) {
      if (b.gunUp !== 2) return false;
      t.smgN = b.time - t.smgAt < SMG.keep ? t.smgN + 1 : 1; t.smgAt = b.time;
      const heat = Math.min(1, t.smgN * SMG.step / SMG.cap);
      burstParts(b.gs.fx, 'spark', x, y, 1 + Math.round(heat * 3), 130 + 170 * heat, 0.22, 1.5 + 2 * heat);
      return false;
    },
    drawFront: function (ctx, b) {
      if (b.gunUp === 2) for (const bu of b.bullets) if (!bu.dead && bu.kit === b.gunKit) streak(ctx, bu, 26, 3, '#ff9b42');
      drawParts(ctx, b.gs.fx);
    } });

  const SHOT = { dmg: 0.92, range: 600, far: 2, kb: 14, need: 0.8, more: 0.55, narrow: 0.3, tap: 0.1 };
  function fireCharged(b, g, k) {
    const st = b.gs;
    st.power = 1 + SHOT.more * k;
    api.shoot(b, g);
    if (k >= 1) {
      const m = api.viewMuzzle(b);
      burstParts(st.fx, 'spark', m.mx, m.my, 6, 260, 0.2, 2.5);
      for (let i = 0; i < 3; i++) emit(st.fx, 'smoke', m.mx + i * 6, m.my, 60 + i * 30, -20, 0.5, 6);
    }
    st.power = 1; st.charge = 0;
  }
  KIT.gun('shotgun', { hero: HERO, name: '산탄총', desc: '가까운 적을 넓게 쏜다',
    ups: [{ name: '장거리 산탄총', desc: '두 배 멀리 나가고 맞은 작은 적이 뒤로 밀려난다' }, { name: '압축 산탄총', desc: '모았다가 세게 쏜다' }],
    start: gunStart,
    tick: function (b, g, dt) {
      const st = b.gs, R = SHOT.range * (b.gunUp === 1 ? SHOT.far : 1);
      for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit || bu.far || bu.toMark || bu.toSpot) continue;
        const dx = bu.x - bu.ox, dy = bu.y - bu.oy;
        if (dx * dx + dy * dy < R * R) continue;
        bu.dead = true;
        emit(st.fx, 'smoke', bu.x, bu.y, 30, -10, 0.25, 3);
      }
      if (b.hero.reloadT > 0) st.charge = 0;
      if (!fired(b, dt)) return;
      const m = api.viewMuzzle(b);
      emit(st.fx, 'casing', m.mx - 34, m.my - 4, -110, -210, 0.5, 2);
    },
    hold: function (b, g, dt) {
      if (b.gunUp !== 2) return false;
      const st = b.gs, h = b.hero;
      st.charge = pouring(b) ? SHOT.need : st.charge + dt;   // 집중 사격 동안은 모으지 않아도 가득 찬 한 발
      if (st.charge >= SHOT.need && h.cd <= 0 && h.ammo[h.gun] > 0) fireCharged(b, g, 1);
      return true;
    },
    release: function (b, g) {
      if (b.gunUp !== 2) return;
      const st = b.gs, h = b.hero;
      if (st.charge >= SHOT.tap && h.cd <= 0 && h.reloadT <= 0 && h.stunT <= 0 && h.ammo[h.gun] > 0) fireCharged(b, g, Math.min(1, st.charge / SHOT.need));
      st.charge = 0;
    },
    bullet: function (b, g, bu) {
      bu.ox = bu.x; bu.oy = bu.y; bu.dmg *= SHOT.dmg;
      const st = b.gs;
      if (st.power <= 1) return;
      const aim = api.muzzle(b).ang, v = Math.hypot(bu.vx, bu.vy);
      const a = aim + (Math.atan2(bu.vy, bu.vx) - aim) * SHOT.narrow;
      bu.vx = Math.cos(a) * v; bu.vy = Math.sin(a) * v;
      bu.dmg *= st.power; bu.pierce += 1; bu.packed = st.power;
    },
    hit: function (b, t, bu) {
      if (b.gunUp === 1 && !t.dead && small(b, t)) t.kb = (t.kb || 0) + SHOT.kb;
      return false;
    },
    drawFront: function (ctx, b) {
      const st = b.gs;
      for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit) continue;
        if (bu.packed) streak(ctx, bu, 30, 2 + 3 * (bu.packed - 1), '#ffd27a');
        else if (b.gunUp === 1) streak(ctx, bu, 34, 2, '#d8dbe2');
      }
      if (b.gunUp === 2 && st.charge > 0) {   // 눌러 담는 용수철: 총구 위의 놋쇠 눈금이 차오른다
        const m = api.viewMuzzle(b), n = Math.min(5, Math.floor(st.charge / SHOT.need * 5 + 0.001));
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = '#1a1c22'; ctx.fillRect(m.mx - 22 + i * 9, m.my - 30, 7, 10);
          if (i < n) { ctx.fillStyle = n === 5 ? '#ffd27a' : '#b98a3a'; ctx.fillRect(m.mx - 21 + i * 9, m.my - 29, 5, 8); }
        }
      }
      drawParts(ctx, st.fx);
    } });

  const RIFLE = { dmg: [1.2, 0.9, 1.35], more: 3, gap: 0.065, rest: 1.4 };
  KIT.gun('rifle', { hero: HERO, name: '소총', desc: '멀리 있는 적 여럿을 꿰뚫는다',
    ups: [{ name: '관통 소총', desc: '더 많은 적을 꿰뚫는다' }, { name: '점사 소총', desc: '세 발씩 쏜다' }],
    start: gunStart,
    tick: function (b, g, dt) {
      const st = b.gs, h = b.hero;
      if (h.reloadT > 0 || h.stunT > 0) st.burst = 0;
      else if (st.burst > 0 && h.cd <= 0 && h.ammo[h.gun] > 0) {
        st.burst -= 1;
        api.shoot(b, g);
        h.cd = st.burst ? RIFLE.gap : g.interval * RIFLE.rest;
      }
      if (!fired(b, dt)) return;
      const m = api.viewMuzzle(b);
      emit(st.fx, 'casing', m.mx - 40, m.my - 4, -120, -220, 0.5, 2);
      if (b.gunUp === 2) emit(st.fx, 'smoke', m.mx + 4, m.my, 50, -10, 0.3, 4);
    },
    hold: function (b) {
      if (b.gunUp !== 2) return false;
      if (!b.gs.burst && b.hero.cd <= 0) b.gs.burst = 3;
      return true;
    },
    bullet: function (b, g, bu) { bu.dmg *= RIFLE.dmg[b.gunUp || 0]; if (b.gunUp === 1) bu.pierce += RIFLE.more; },
    hit: function (b, t, bu, x, y) {
      if (b.gunUp === 1) burstParts(b.gs.fx, 'shard', x, y, 3, 240, 0.35, 2.5);
      return false;
    },
    drawFront: function (ctx, b) {
      if (b.gunUp === 1) for (const bu of b.bullets) {
        if (bu.dead || bu.kit !== b.gunKit) continue;
        streak(ctx, bu, 90, 6, 'rgba(150,170,190,0.55)');
        streak(ctx, bu, 70, 2.5, '#f2f6fa');
      }
      drawParts(ctx, b.gs.fx);
    } });

  const POUR = { dur: 5, cd: 18, base: 0.85, step: 0.015, cap: 0.4, killAdd: 0.3, bossAdd: 0.08, extra: 4 };
  function extend(s, sec) {
    const add = Math.min(sec, POUR.extra - s.ext);
    if (add <= 0) return;
    s.left += add; s.ext += add;
  }
  KIT.skill('hordea1', { hero: HERO, slot: 1, name: '집중 사격', desc: '몇 초 동안 장전 없이 퍼붓고 맞힐수록 빨라진다', cd: POUR.cd, icon: 'burst',
    up: { desc: '쓰러뜨릴 때마다 조금씩 길어진다(보스는 맞혀도)' },
    cast: function (b, s) {
      s.left = POUR.dur; s.stack = 0; s.ext = 0; s.shots = b.hero.shots;
      if (!s.fx) s.fx = pool();
      b.events.push({ t: 'kitSfx', name: 'reloadEnd', shake: 2 });
      return true;
    },
    stats: function (g, b, s) { if (s.left > 0) g.interval *= POUR.base * (1 - Math.min(POUR.cap, s.stack * POUR.step)); },
    bossShot: true,
    share: function (b, s) { return s.left > 0 ? 1 - POUR.base * (1 - Math.min(POUR.cap, s.stack * POUR.step)) : null; },
    tick: function (b, s, dt) {
      if (s.fx) stepParts(s.fx, dt);
      if (!(s.left > 0)) return;
      s.left = Math.max(0, s.left - dt);
      const h = b.hero;
      h.reloadT = 0;
      h.ammo[h.gun] = api.gunStats(b).mag;
      if (h.shots === s.shots) return;
      s.shots = h.shots;
      const m = api.viewMuzzle(b), n = s.fx.n;
      emit(s.fx, 'casing', m.mx - 30, m.my - 6, -160 - 60 * jit(n, 4), -250, 0.6, 2);
      emit(s.fx, 'casing', m.mx - 30, m.my - 2, -80 - 60 * jit(n, 5), -140, 0.5, 2);
      if (h.shots % 3 === 0) emit(s.fx, 'smoke', m.mx, m.my, 40, -30, 0.45, 5);
    },
    hit: function (b, t, owner, x, y, dmg, s) {
      if (!(s.left > 0) || owner !== 'hero') return;
      s.stack += 1;
      if (s.up && t === b.boss) extend(s, POUR.bossAdd);
    },
    kill: function (b, e, owner, s) { if (s.left > 0 && s.up && owner === 'hero') extend(s, POUR.killAdd); },
    drawFront: function (ctx, b, o, s) {
      if (!s.fx) return;
      if (s.left > 0) {   // 달아오른 총구와 남은 시간(놋쇠 눈금)
        const m = api.viewMuzzle(b), heat = Math.min(1, s.stack * POUR.step / POUR.cap);
        o.flame(m.mx, m.my + 5, 10 + 14 * heat, 8 + 6 * heat, b.time, 3, 0.9);
        ctx.fillStyle = '#1a1c22'; ctx.fillRect(b.hero.x - 31, m.my - 112, 62, 7);
        ctx.fillStyle = '#d9a441'; ctx.fillRect(b.hero.x - 30, m.my - 111, Math.min(60, 60 * s.left / POUR.dur), 5);
      }
      drawParts(ctx, s.fx);
    } });

  const HEAT = { dur: 6, cd: 20, mul: 1.7, rate: 0.85, lock: 2, shot: 1.5, pierce: 30, push: 26 };
  function heatShot(b, s) {
    const g = api.gunStats(b), m = api.muzzle(b);
    const dmg = g.dmg * g.pellets / g.interval * HEAT.shot;
    const bu = api.bullet(b, g, m.ang, { far: true, heat: true });
    bu.dmg = dmg; bu.pierce = HEAT.pierce; bu.push = HEAT.push; bu.packed = 0;
    bu.skillShare = 1; bu.skillK = D.BOSS_SKILL.shot;   // 이 한 발은 통째로 스킬 피해
    if (bu.boom) bu.boom.dmg = dmg;
    b.events.push({ t: 'kitSfx', name: 'bomb', shake: 5 });
    for (let i = 0; i < 8; i++) emit(s.fx, 'smoke', m.mx + i * 5, m.my + 5 * jit(i, 6), 40 + i * 14, -20, 0.7, 7);
  }
  KIT.skill('hordea2', { hero: HERO, slot: 2, name: '오버히트', desc: '총이 훨씬 세지고 끝나면 잠깐 못 쏜다', cd: HEAT.cd, icon: 'overheat',
    up: { desc: '끝날 때 남은 열을 굵은 한 발로 쏜다' },
    cast: function (b, s) {
      s.left = HEAT.dur; s.lock = 0; s.puff = 0;
      if (!s.fx) s.fx = pool();
      b.events.push({ t: 'kitSfx', name: 'flame', shake: 2 });
      return true;
    },
    stats: function (g, b, s) { if (s.left > 0) g.interval *= HEAT.rate; },
    bossShot: true,
    share: function (b, s) { return s.left > 0 ? 1 - HEAT.rate / HEAT.mul : null; },
    dmg: function (b, t, bu, dmg, s) { return s.left > 0 && bu.owner === 'hero' ? dmg * HEAT.mul : dmg; },
    tick: function (b, s, dt) {
      if (!s.fx) return;
      stepParts(s.fx, dt);
      const h = b.hero;
      if (s.left > 0) {
        s.left = Math.max(0, s.left - dt);
        if (!s.left) {
          if (s.up) heatShot(b, s);
          s.lock = HEAT.lock;
          b.events.push({ t: 'kitSfx', name: 'launch' });
        }
      } else if (s.lock > 0) s.lock = Math.max(0, s.lock - dt);
      else return;
      if (s.lock > 0) h.cd = Math.max(h.cd, s.lock);
      s.puff -= dt;
      if (s.puff > 0) return;
      s.puff = s.left > 0 ? 0.12 : 0.07;
      const m = api.viewMuzzle(b), n = s.fx.n;
      emit(s.fx, 'smoke', m.mx - 20 + 14 * jit(n, 7), m.my - 4, 12 * jit(n, 8), -55, 0.7, s.left > 0 ? 3 : 6);
      if (s.left > 0) emit(s.fx, 'spark', m.mx - 10, m.my, 90 * jit(n, 9), -120, 0.3, 2);
    },
    drawFront: function (ctx, b, o, s) {
      if (!s.fx) return;
      const m = api.viewMuzzle(b);
      if (s.left > 0) {
        for (let i = 0; i < 4; i++) {   // 총열을 따라 타는 불
          const back = i * 13;
          o.flame(m.mx - Math.cos(m.ang) * back, m.my - Math.sin(m.ang) * back + 4, 22 - i * 3, 11, b.time, i, 0.95);
        }
        for (const bu of b.bullets) if (!bu.dead && bu.owner === 'hero') streak(ctx, bu, 24, 5, 'rgba(255,120,40,0.75)');
      }
      for (const bu of b.bullets) {
        if (bu.dead || !bu.heat) continue;
        streak(ctx, bu, 120, 22, 'rgba(200,70,30,0.6)');
        streak(ctx, bu, 90, 12, '#f0802a');
        streak(ctx, bu, 60, 5, '#fff1bd');
        o.flame(bu.x - 20, bu.y + 12, 34, 22, b.time, 1, 0.95);
      }
      drawParts(ctx, s.fx);
    } });
})(typeof window !== 'undefined' ? window : globalThis);
