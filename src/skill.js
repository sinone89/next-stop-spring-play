(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const MARK = isNode ? require('./mark.js') : root.I4MARK;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const F = D.FIELD;

  D.SKILL = {
    hordea:  { id: 'flash',  name: '섬광탄', desc: '조준한 곳의 적을 잠깐 멈춘다',        cd: 18, r: 220, stun: 2.5 },
    puncta:  { id: 'pierce', name: '꿰뚫는 한 발', desc: '한 줄의 적을 모두 꿰뚫는다',  cd: 12, width: 16, len: 1500, mul: 6, chargeK: 0.8 },
    ignea:   { id: 'barrel', name: '불붙은 기름통', desc: '기름통을 굴려 터뜨리고 불을 남긴다',  cd: 24, r: 32, speed: 500, roll: 150, mul: 5, boomR: 160, boomMul: 20, dur: 4, die: 1.1, stopBurn: 0, burnMul: 8, tick: 0.25, markPts: 6, bossBoomMul: 15, bossBurnMul: 4.5 },
    natans:  { id: 'hurl',   name: '낚아 내리치기', desc: '적을 낚아 올려 내리친다',  cd: 21, r: 170, mul: 5, bigMul: 8, bossMul: 7, stun: 1.5, markPts: 6 },
    aparine: { id: 'bomb',   name: '큰 폭탄', desc: '조준한 곳에 큰 폭탄을 던진다',       cd: 15, r: 170, mul: 10, flight: 0.6, markPts: 6 },
  };
  D.BOSS_SKILL = { shot: 1.25, eliteMark: 0.5 };
  if (D.PHONE && D.PHONE.pad) D.PHONE.pad.skill = { x: 138, y: 64, r: 32 };
  if (D.PHONE && D.PHONE.pad) D.PHONE.pad.skill2 = { x: 158, y: 90, r: 24 };

  const HOOK = 0.14, UP = 0.5, IMPACT = [0.76, 1.36, 1.96], LET = 2.2;
  const APEX = 200;   // 들어 올린 몸의 가운데 높이(화면 y)

  let env = null;
  function use(e) { env = e; }

  function slotOf(b, n) {
    const K = KIT.skillOf(b.heroId, n), lv = b.skillLv || 0, now = D.SKILL[b.heroId] || D.SKILL.hordea;
    if (n === 2 && (!K || lv < 1)) return null;
    const def = n === 2 || (K && K.cast) ? K : null, c = def || now;
    const cut = ((b.segBuff && b.segBuff.skillCut) || 0) * (c.chargeK == null ? 1 : c.chargeK);
    return { slot: n, id: c.id, name: c.name, desc: c.desc || '', icon: (def && def.icon) || null, hero: b.heroId,
      cd: 0, max: c.cd * (1 - cut), cut: cut, def: def, up: lv >= n + 1 };
  }

  function init(b) {
    b.skill = slotOf(b, 1);
    b.skill2 = slotOf(b, 2);
    b.skills = b.skill2 ? [b.skill, b.skill2] : [b.skill];
    for (const s of b.skills) {
      for (const k of ['dmg', 'hit', 'kill', 'reload', 'reloaded', 'wall']) {
        const f = s.def && s.def[k];
        if (f) (b.on[k] || (b.on[k] = [])).push(function () { return f.apply(null, Array.prototype.slice.call(arguments).concat(s)); });
      }
    }
    b.skillFx = [];
    b.groundD = 0;   // 전투가 시작된 뒤 땅이 흘러간 거리(화면 px). 땅에 놓인 스킬 흔적은 이만큼 같이 흐른다
    b.skillPrey = null; b.skillCorpse = null;   // 들어 올린 적(쓰러져도 시체를 따로 눕히지 않는다)
    b.stats.skill = { casts: 0, dmg: 0, kills: 0, big: 0 };
  }
  function groundVx(b) {
    const G = D.GROUND;
    return G.px * (G.boost || 1) * (b.gv == null ? 1 : b.gv) * (G.laneK == null ? 1 : G.laneK);
  }
  function clear(b) { b.skillFx = []; b.skillPrey = null; b.skillCorpse = null; }

  function counted(b, fn) {
    const was = b.stats.dmg.hero, kills = b.kills;
    fn();
    b.stats.skill.dmg += b.stats.dmg.hero - was;
    b.stats.skill.kills += b.kills - kills;
  }
  function hit(b, e, dmg, push, x, y) {
    const big = isBig(e), hp = e.hp, from = b.events.length;
    env.damageEnemy(b, e, dmg, push, 'hero', x, y, null);
    if (big) { b.stats.skill.big += Math.max(0, hp - Math.max(0, e.hp)); return; }
    if (b.skill.id !== 'barrel' && b.skill.id !== 'hurl') return;
    for (let i = from; i < b.events.length; i++) if (b.events[i].t === 'hit') b.events[i].noNum = true;
  }
  function toss(b, e, vx, vy) {
    if (!e.dead) return;
    for (let i = b.events.length - 1; i >= 0; i--) {
      const ev = b.events[i];
      if (ev.t === 'kill' && ev.id === e.id) { ev.toss = { vx: vx, vy: vy }; return; }
    }
  }
  const live = function (b) { return b.enemies.filter(function (e) { return !e.dead && !e.under && e.x < D.SCREEN.W + e.w / 2; }); };
  function inRadius(e, x, y, r) {
    const q = env.rectOf(e);
    return Math.hypot(x - Math.max(q.x0, Math.min(x, q.x1)), y - Math.max(q.y0, Math.min(y, q.y1))) <= r;
  }
  const isBig = function (e) { return e.w * e.h >= 12000; };
  const onBoss = function (b) { return env.bossHittable(b) && b.boss.x - b.boss.w / 2 < D.SCREEN.W ? b.boss : null; };
  const bossAt = function (o) { return { x: o.x, y: o.y - o.h / 2 }; };
  const train = function (b) { return env.raid && env.raid.isRaid(b) ? env.raid : null; };
  function grounded(boss) { return !!boss.onGround || boss.y > F.groundY - 90; }

  function column(b, q, e, dmg) {
    if (q.hit[e.id]) return;
    q.hit[e.id] = 1;
    b.skillFx.push({ kind: 'column', x: e.x, top: e.y - e.h / 2 - 10, t: 0, dur: 0.6 });
    hit(b, e, dmg, 3, e.x, e.y);
  }
  function shakeOff(b, q) {
    const list = live(b).filter(function (e) { return e.kind === 'ground' && (e.st === 'cling' || e.st === 'deck'); });
    counted(b, function () {
      for (const e of list) {
        if (!e.pat) {
          if (e.st === 'deck') e.x = F.carRightX + 30 + (e.id % 4) * 16;
          e.st = 'walk'; e.mode = 'walk'; e.clingT = 0; e.y = F.rowY[e.row || 0]; e.kb = (e.kb || 0) + 90;
        }
        hit(b, e, q.dmg, 0, e.x, F.groundY - e.h / 2);
        toss(b, e, 230, -430);
      }
    });
  }
  function barrelBoom(b, c, q, x, stopper) {
    const y = F.groundY - c.r;
    q.end = q.t; q.boomed = true; q.x = x; q.stopper = stopper;
    b.events.push({ t: 'explosion', x: x, y: y, r: c.boomR, dmg: q.boomDmg, src: 'skill', look: 'barrel' });   // 그림은 game.js 가 gearfx 의 'skillFuel' 폭발로 그린다
    b.events.push({ t: 'skillHit', big: true });
    b.skillFx.push({ kind: 'blast', x: x, t: 0, dur: 1.8 });
    b.skillFx.push({ kind: 'column', x: x, top: F.groundY - 190, t: 0, dur: 0.6, wide: true });
    counted(b, function () {
      for (const m of b.marks.slice()) if (!m.noHit && Math.hypot(m.x - x, m.y - y) <= c.boomR) MARK.hurtPts(b, m, c.markPts);
      for (const e of live(b)) {
        if (e.kind !== 'ground') { if (Math.abs(e.x - x) <= c.boomR) column(b, q, e, q.boomDmg); continue; }
        if (!inRadius(e, x, y, c.boomR)) continue;
        hit(b, e, q.boomDmg, 8, e.x, F.groundY - e.h / 2);
        toss(b, e, (e.x >= x ? 1 : -1) * (170 + (e.id % 5) * 30), -360 - (e.id % 4) * 50);
      }
      const boss = onBoss(b);
      if (boss && inRadius(boss, x, y, c.boomR)) env.damageBoss(b, q.bossDmg, 'hero', x, y, null);
    });
  }
  function roll(b, c, q, dt) {
    const g = groundVx(b);
    q.v = Math.max(c.speed, g + c.roll);
    q.x += q.v * dt;
    q.rolled += (q.v - g) * dt;
    const boss = onBoss(b);
    if (boss && grounded(boss) && q.x + c.r >= boss.x - boss.w / 2) { barrelBoom(b, c, q, q.x, boss); return; }
    for (const e of live(b)) {
      if (e.kind !== 'ground') {   // 하늘의 적: 통이 밑을 지날 때 불꽃 기둥이 솟는다
        if (Math.abs(e.x - q.x) <= e.w / 2 + 20) counted(b, function () { column(b, q, e, q.dmg); });
        continue;
      }
      if (q.hit[e.id] || e.st === 'deck') continue;
      const box = env.rectOf(e);
      if (q.x + c.r < box.x0 || q.x - c.r > box.x1) continue;
      if (D.ENEMIES[e.type].role === 'tough' && isBig(e)) { barrelBoom(b, c, q, Math.max(F.carRightX + c.r, Math.min(q.x, e.x)), e); return; }
      q.hit[e.id] = 1;
      q.knocks += 1;
      q.bumpT = q.t;   // 통이 한 번 튄다
      b.skillFx.push({ kind: 'smack', x: Math.max(box.x0, Math.min(q.x + c.r, box.x1)), y: F.groundY - Math.min(e.h / 2, c.r * 1.3), t: 0, dur: 0.3, seed: e.id });
      b.events.push({ t: 'skillHit' });
      counted(b, function () {
        hit(b, e, q.dmg, 5, e.x, F.groundY - e.h / 2);
        toss(b, e, 250 + (e.id % 5) * 45, -340 - (e.id % 4) * 60);
      });
    }
    for (const m of b.marks.slice()) {
      if (m.noHit || q.marked[m.id] || !m.host || m.host.kind !== 'ground' || Math.abs(m.x - q.x) > m.r + c.r) continue;
      q.marked[m.id] = 1;
      counted(b, function () { MARK.hurtPts(b, m, c.markPts); });
    }
    if (q.x > D.SCREEN.W + 70) q.end = q.t;
  }
  function flow(b, c, q) {
    q.head = q.end == null ? q.x : q.hx + (b.groundD - q.dEnd);
    q.tail = q.dCut == null ? q.x0 : q.x0 + (b.groundD - q.dCut);
    q.die = q.t <= c.dur ? 1 : Math.max(0, 1 - (q.t - c.dur) / c.die);
  }
  function burnSpan(q) { return { x0: Math.max(F.carRightX, q.tail), x1: Math.min(D.SCREEN.W, q.head) }; }
  const HURT = 0.25;   // 남은 세기가 이보다 크면 아직 다친다(그 아래는 흩어진 잔불)
  function burnTick(b, c, q, g) {
    const s = burnSpan(q), dmg = g.skillDmg * c.burnMul * c.tick;
    if (s.x1 <= s.x0) return;
    const share = function (o) { return o === q.stopper ? c.stopBurn : 1; };   // 통을 터뜨린 놈의 몫
    counted(b, function () {
      for (const e of live(b)) {
        if (e.kind !== 'ground' || e.st === 'deck' || e.x - e.w / 2 > s.x1 || e.x + e.w / 2 < s.x0) continue;
        if (share(e)) hit(b, e, dmg * share(e), 0, e.x, F.groundY - 16);
      }
      for (const m of b.marks.slice()) if (!m.noHit && m.host && m.host.kind === 'ground' && m.x >= s.x0 - m.r && m.x <= s.x1 + m.r) if (share(m.host)) MARK.hurtPts(b, m, c.markPts * c.tick / 3 * share(m.host));
      const boss = onBoss(b);
      if (boss && share(boss) && grounded(boss) && boss.x - boss.w / 2 <= s.x1 && boss.x + boss.w / 2 >= s.x0) env.damageBoss(b, g.skillDmg * c.bossBurnMul * c.tick * share(boss), 'hero', boss.x, F.groundY - 16, null);
    });
  }
  function barrelStep(b, c, q, dt) {
    if (q.end == null) roll(b, c, q, dt);
    if (q.end != null && q.hx == null) { q.hx = q.x; q.dEnd = b.groundD; }
    if (q.t >= c.dur && q.dCut == null) q.dCut = b.groundD;
    flow(b, c, q);
    for (q.next -= dt; q.next <= 0 && q.die > HURT; q.next += c.tick) burnTick(b, c, q, env.gunStats(b, b.hero.gun));
    if (q.end != null && q.tail > D.SCREEN.W + 20) q.dur = q.t;   // 불길이 화면 밖으로 다 빠져나갔다
  }

  function slamSpots(b, c, prey) {
    const lo = F.carRightX + 110, hi = D.SCREEN.W - 100;
    const fit = function (x) { return Math.max(lo, Math.min(hi, x)); };
    let rest = live(b).filter(function (e) { return e !== prey && e.kind === 'ground' && e.st !== 'deck'; });
    const spots = [];
    while (spots.length < 3 && rest.length) {
      let best = 0, at = null;
      for (const o of rest) {
        const x = fit(o.x), n = rest.filter(function (p) { return Math.abs(p.x - x) <= c.r; }).length;
        if (n > best || (n === best && at != null && x < at)) { best = n; at = x; }
      }
      spots.push(at);
      rest = rest.filter(function (p) { return Math.abs(p.x - at) > c.r; });
    }
    for (const d of [-170, 170, -60, 280]) {
      if (spots.length >= 3) break;
      const x = fit(prey.x + d);
      if (spots.every(function (s) { return Math.abs(s - x) > 90; })) spots.push(x);
    }
    while (spots.length < 3) spots.push(fit(prey.x));
    return spots;
  }
  const centerY = function (e) { return e.kind === 'ground' ? e.y - e.h / 2 : e.y; };
  function preyAt(q, t) {
    const low = F.groundY - q.h * 0.4;
    if (t <= HOOK) return { x: q.px, y: q.py };
    if (t < UP) {
      const k = (t - HOOK) / (UP - HOOK), o = 1 - (1 - k) * (1 - k);
      const ax = (q.px + q.spots[0]) / 2 - 30;
      return { x: q.px + (ax - q.px) * o, y: q.py + (APEX - q.py) * o };
    }
    const apex = function (i) { return i === 0 ? (q.px + q.spots[0]) / 2 - 30 : (q.spots[i - 1] + q.spots[i]) / 2; };
    for (let i = 0; i < 3; i++) {
      const hit0 = IMPACT[i], from = i === 0 ? UP : IMPACT[i - 1] + 0.4;
      if (t < hit0) {
        const drop = hit0 - 0.18;
        if (t < drop) { // 꼭대기에서 잠깐 뜬 뒤
          if (i === 0 || t >= from) return { x: apex(i), y: APEX - Math.sin(Math.min(1, (t - from) / Math.max(0.01, drop - from)) * Math.PI) * 14 };
          const k = (t - (IMPACT[i - 1] + 0.09)) / (from - IMPACT[i - 1] - 0.09);
          if (k <= 0) return { x: q.spots[i - 1], y: low };
          const o = 1 - (1 - k) * (1 - k);
          return { x: q.spots[i - 1] + (apex(i) - q.spots[i - 1]) * k, y: low + (APEX - low) * o };
        }
        const k = (t - drop) / 0.18;
        return { x: apex(i) + (q.spots[i] - apex(i)) * k, y: APEX + (low - APEX) * k * k };
      }
    }
    return { x: q.spots[2], y: low };
  }
  function spinAt(t) {
    if (t <= HOOK) return 0;
    const step = function (a) { return Math.round(a / 0.2) * 0.2; };
    if (t < UP) return step(-0.6 * (t - HOOK) / (UP - HOOK));
    const flail = step(Math.sin(t * 27) * 0.4);
    for (let i = 0; i < 3; i++) {
      const hit0 = IMPACT[i], drop = hit0 - 0.18, end = i === 2 ? Math.PI : 1.6;
      if (t < drop) {
        const since = i === 0 ? 9 : t - IMPACT[i - 1] - 0.09;
        return since < 0.2 ? step(1.6 * (1 - since / 0.2)) : flail;
      }
      if (t < hit0 + 0.09) return t < hit0 ? step(end * (t - drop) / 0.18) : end;
    }
    return Math.PI;
  }
  function placePrey(q) {
    const e = q.e, p = preyAt(q, q.t);
    e.x = p.x; e.y = e.kind === 'ground' ? p.y + e.h / 2 : p.y;
    e.spin = spinAt(q.t);
    q.x = p.x; q.y = p.y;
  }
  function letGo(b, c, q) {
    const e = q.e;
    q.freed = true;
    e.hold = 0; e.spin = 0; b.skillPrey = null;
    if (e.dead) return;
    if (e.kind === 'ground') { e.st = 'walk'; e.mode = 'walk'; e.clingT = 0; e.y = F.rowY[e.row || 0]; }
    e.frozen = c.stun;
  }
  function slam(b, c, q, i, g) {
    const x = q.spots[i], y = F.groundY, last = i === 2;
    let corpse = null;
    counted(b, function () {
      for (const m of b.marks.slice()) if (!m.noHit && m.host !== q.e && Math.hypot(m.x - x, m.y - (y - 30)) <= c.r) MARK.hurtPts(b, m, c.markPts);
      for (const o of live(b)) {
        if (o === q.e || o.kind !== 'ground' || o.st === 'deck' || Math.abs(o.x - x) > c.r + o.w / 4) continue;
        hit(b, o, g.skillDmg * c.mul, 6, o.x, y - o.h / 2);
        toss(b, o, (o.x >= x ? 1 : -1) * (110 + (o.id % 5) * 62), -250 - (o.id % 4) * 115);
      }
      const boss = onBoss(b);
      if (boss && inRadius(boss, x, y - 30, c.r)) env.damageBoss(b, g.skillDmg * c.mul, 'hero', x, y - 30, null);
      if (!last) return;
      if (q.e.dead) { corpse = b.skillCorpse; if (corpse) { corpse.x = q.x; corpse.toss = { vx: 90, vy: -260 }; } }
      else {
        letGo(b, c, q);
        hit(b, q.e, g.skillDmg * c.bigMul, 4, q.e.x, centerY(q.e));
        toss(b, q.e, 90, -260);
      }
      b.skillPrey = null; b.skillCorpse = null;
    });
    b.events.push({ t: 'skillSlam', x: x, y: y, corpse: corpse, last: last });
    b.events.push({ t: 'skillHit', big: last });
    b.skillFx.push({ kind: 'crater', x: x, t: 0, dur: 4.4, seed: q.e.id + i * 7, k: i });
  }
  function hurlStep(b, c, q) {
    const arm = env.heroArm(b);
    q.ax = arm.mx; q.ay = arm.my;
    const g = env.gunStats(b, b.hero.gun);
    if (!q.hooked && q.t >= q.hookT) { q.hooked = true; b.events.push({ t: 'skillHit' }); }
    if (q.boss) {   // 보스는 들리지 않는다: 작살이 박힌 채 세 번 당겨 크게 휘청이게 한다
      const o = q.e;
      let off = 0;
      for (const at of q.tugs) if (q.t >= at) off = 26 * Math.exp(-(q.t - at) * 9) * Math.cos((q.t - at) * 22);
      if (q.t >= q.dur - 1e-9) off = 0;
      o.x += off - q.off; q.off = off;
      const at = o.part ? { x: o.x, y: o.y } : bossAt(o);   // o.part = 열차의 부위
      q.x = at.x; q.y = at.y;
      while (q.n < q.tugs.length && q.t >= q.tugs[q.n]) {
        q.n += 1;
        counted(b, function () {
          for (const m of b.marks.slice()) if (m.host === o && !m.noHit && !m.dead) MARK.breakMark(b, m);
          if (env.bossHittable(b)) env.damageBoss(b, g.skillDmg * c.bossMul / 3, 'hero', at.x, at.y, o.part ? { part: o.part } : null);
        });
        b.events.push({ t: 'skillSlam', x: at.x, y: at.y, boss: true });
      }
      return;
    }
    if (q.t >= HOOK && !q.freed) placePrey(q);
    else if (!q.freed) { const p = env.centerOf(q.e); q.x = p.x; q.y = p.y; }
    while (q.n < 3 && q.t >= IMPACT[q.n] - 1e-9) { slam(b, c, q, q.n, g); q.n += 1; }
  }

  function segDist(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const k = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
    return Math.hypot(px - ax - dx * k, py - ay - dy * k);
  }

  const CAST = {
    flash: function (b, c, x, y) {
      for (const e of live(b)) if (!e.lock && inRadius(e, x, y, c.r)) { e.frozen = c.stun; e.kb = 0; }
      b.events.push({ t: 'skillFlash', x: x, y: y, r: c.r });
      b.skillFx.push({ kind: 'flash', x: x, y: y, r: c.r, t: 0, dur: c.stun });
      return true;
    },
    pierce: function (b, c, x, y, g) {
      const a = env.heroArm(b), ang = a.ang;
      const x1 = a.mx + Math.cos(ang) * c.len, y1 = a.my + Math.sin(ang) * c.len;
      counted(b, function () {
        for (const m of b.marks.slice()) if (!m.noHit && segDist(a.mx, a.my, x1, y1, m.x, m.y) <= m.r + c.width) MARK.breakMark(b, m);
        for (const e of live(b)) {
          const q = env.rectOf(e), wide = { x0: q.x0 - c.width, x1: q.x1 + c.width, y0: q.y0 - c.width, y1: q.y1 + c.width };
          if (env.segRect(a.mx, a.my, x1, y1, wide) >= 0) { const at = env.centerOf(e); hit(b, e, g.skillDmg * c.mul, 4, at.x, at.y); }
        }
        if (!train(b) && env.bossHittable(b) && env.segRect(a.mx, a.my, x1, y1, env.rectOf(b.boss)) >= 0) env.damageBoss(b, g.skillDmg * c.mul, 'hero', b.boss.x, b.boss.y - b.boss.h / 2, null);
      });
      b.events.push({ t: 'skillPierce', x0: a.mx, y0: a.my, x1: x1, y1: y1 });
      b.skillFx.push({ kind: 'pierce', x0: a.mx, y0: a.my, x1: x1, y1: y1, t: 0, dur: 0.35 });
      return true;
    },
    barrel: function (b, c, x, y, g) {
      const T = train(b);
      if (T && onBoss(b)) {   // 땅에 굴리면 옆 철로에 닿지 않는다: 겨눈 부위로 던져 터뜨린다
        const p = T.aimPart(b, x, y), a = env.heroArm(b);
        b.skillFx.push({ kind: 'drum', part: p.part, x0: a.mx, y0: a.my, x: p.x, y: p.y, t: 0, dur: D.RAIDTRAIN.drumSec, dmg: g.skillDmg * c.boomMul });
        b.events.push({ t: 'skillBomb', x0: a.mx, y0: a.my });
        return true;
      }
      const x0 = F.carRightX - 6;
      const q = { kind: 'barrel', x: x0, x0: x0, r: c.r, speed: c.speed, v: c.speed, rolled: 0, burn: c.dur, fade: c.die, t: 0, dur: c.dur + c.die, end: null, boomed: false, next: 0, hit: {}, marked: {}, knocks: 0,
        head: x0, tail: x0, die: 1, hx: null, dEnd: 0, dCut: null,
        dmg: g.skillDmg * c.mul, boomDmg: g.skillDmg * c.boomMul, bossDmg: g.skillDmg * c.bossBoomMul };
      b.skillFx.push({ kind: 'scorch', of: q, t: 0, dur: c.dur + 3.4 });   // 지나간 자리의 그을음
      b.skillFx.push(q);
      shakeOff(b, q);
      b.events.push({ t: 'skillFire', x0: x0, x1: D.SCREEN.W });
      return true;
    },
    hurl: function (b, c) {
      const boss = onBoss(b);
      let prey = null;
      if (!boss) for (const e of live(b)) if (!e.lock && (!prey || e.w * e.h > prey.w * prey.h || (e.w * e.h === prey.w * prey.h && e.x < prey.x))) prey = e;
      if (!boss && !prey) return false;
      const arm = env.heroArm(b);
      if (boss) {
        const T = train(b), o = T ? T.aimPart(b, b.hero.aimX, b.hero.aimY) : boss, at = T ? { x: o.x, y: o.y } : bossAt(o);   // 열차는 겨눈 부위에 작살이 박힌다
        b.skillFx.push({ kind: 'hurl', boss: true, e: o, ax: arm.mx, ay: arm.my, x: at.x, y: at.y, t: 0, dur: 1.5, hookT: HOOK, tugs: [0.35, 0.7, 1.05], n: 0, off: 0 });
      } else {
        const at = env.centerOf(prey);
        const q = { kind: 'hurl', boss: false, e: prey, h: prey.h, px: at.x, py: at.y, x: at.x, y: at.y, ax: arm.mx, ay: arm.my, spots: slamSpots(b, c, prey),
          t: 0, dur: LET + 0.25, hookT: HOOK, letT: LET, n: 0, freed: false };
        b.skillFx.push(q);
        b.skillPrey = prey.id; b.skillCorpse = null;
        counted(b, function () { for (const m of b.marks.slice()) if (m.host === prey && !m.noHit && !m.dead) MARK.breakMark(b, m); });
        prey.pat = null; prey.frozen = 0; prey.kb = 0; prey.hold = 99; prey.hooked = false;
        if (prey.kind === 'ground') prey.st = 'hurl';
      }
      b.events.push({ t: 'skillDrag', n: 1 });
      return true;
    },
    bomb: function (b, c, x, y, g) {
      const a = env.heroArm(b);
      b.skillFx.push({ kind: 'bomb', x0: a.mx, y0: a.my, x: x, y: Math.min(y, F.groundY), t: 0, dur: c.flight, dmg: g.skillDmg * c.mul });
      b.events.push({ t: 'skillBomb', x0: a.mx, y0: a.my });
      return true;
    },
  };
  function boom(b, c, q) {
    b.events.push({ t: 'explosion', x: q.x, y: q.y, r: c.r, dmg: q.dmg, src: 'skill' });
    counted(b, function () {
      for (const m of b.marks.slice()) if (Math.hypot(m.x - q.x, m.y - q.y) <= c.r) MARK.hurtPts(b, m, c.markPts);
      for (const e of live(b)) if (inRadius(e, q.x, q.y, c.r)) { const at = env.centerOf(e); hit(b, e, q.dmg, 5, at.x, at.y); }
      if (!train(b) && env.bossHittable(b) && inRadius(b.boss, q.x, q.y, c.r)) env.damageBoss(b, q.dmg, 'hero', q.x, q.y, null);
    });
  }
  function drumStep(b, c, q) {
    const p = train(b) && b.boss.parts[q.part];
    if (p) { q.x = p.x; q.y = p.y; }
    if (q.t < q.dur || q.done) return;
    q.done = true;
    b.events.push({ t: 'explosion', x: q.x, y: q.y, r: c.boomR, dmg: q.dmg, src: 'skill', look: 'barrel' });
    b.events.push({ t: 'skillHit', big: true });
    counted(b, function () { for (const e of live(b)) if (inRadius(e, q.x, q.y, c.boomR)) { const at = env.centerOf(e); hit(b, e, q.dmg, 8, at.x, at.y); } });
  }

  function cool(b, s, dt) {
    if (s.cd <= 0) return;
    s.cd = Math.max(0, s.cd - dt);
    if (!s.cd) b.events.push({ t: 'skillReady', slot: s.slot });
  }
  function fire(b, s) {
    if (b.practice || b.trip.arrived || s.cd > 0 || b.hero.stunT > 0) return;
    const g = env.gunStats(b, b.hero.gun), x = b.hero.aimX, y = b.hero.aimY;
    const used = s.def ? !!(s.def.cast && s.def.cast(b, s, x, y, g)) : CAST[s.id](b, D.SKILL[s.hero] || D.SKILL.hordea, x, y, g);
    if (!used) return;
    s.cd = s.max; s.bossHit = false;   // 보스에 보태는 몫은 한 번 쓸 때 한 번
    b.stats.skill.casts += 1;
    b.events.push({ t: 'skill', id: s.id, slot: s.slot, x: x, y: y });
    if (b.on.skill) for (const f of b.on.skill) f(b, s);
  }

  function step(b, input, dt) {
    const c = D.SKILL[b.skill.hero] || D.SKILL.hordea;
    const moved = groundVx(b) * dt;
    b.groundD += moved;
    cool(b, b.skill, dt);
    if (b.skill2) cool(b, b.skill2, dt);
    if (input.skill) fire(b, b.skill);
    if (input.skill2 && b.skill2) fire(b, b.skill2);
    for (const s of b.skills) if (s.def && s.def.tick) s.def.tick(b, s, dt);
    if (!b.skillFx.length) return;
    for (const q of b.skillFx.slice()) {   // 그림 조각(불꽃 기둥 · 패인 자리)이 돌면서 더해진다
      q.t += dt;
      q.flow = (q.flow || 0) + moved;   // 땅에 남는 조각(패인 자리·흙)이 흘러간 거리
      if (q.kind === 'barrel') barrelStep(b, c, q, dt);
      else if (q.kind === 'hurl') hurlStep(b, c, q);
      else if (q.kind === 'bomb' && q.t >= q.dur && !q.done) { q.done = true; boom(b, c, q); }
      else if (q.kind === 'drum') drumStep(b, c, q);
    }
    b.skillFx = b.skillFx.filter(function (q) {
      if (q.t < q.dur) return true;
      if (q.kind === 'hurl' && !q.boss && !q.freed) letGo(b, c, q);
      return false;
    });
  }

  const api = { use: use, init: init, clear: clear, step: step, burnSpan: burnSpan };
  if (isNode) module.exports = api;
  else root.I4SKILL = api;
})(typeof window !== 'undefined' ? window : globalThis);
