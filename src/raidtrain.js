(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;

  D.RAIDTRAIN = {
    fallSec: 5.5,          // 쓰러져 화면 밖으로 멀어질 때까지 (도착 장면은 그 뒤)
    drumSec: 0.55,         // 불붙은 기름통이 겨눈 부위까지 날아가는 시간
    enterDx: 800, enterSec: 3.6, sway: 20, swayRate: 0.9,      // 오른쪽에서 따라붙고, 그 뒤 ±20 으로 흔들리며 나란히
    first: 1.5, gap: [5, 6], gapCut: 1, breakPause: 3,         // 첫 공격 · 공격 사이(초) · 부술 때마다 1초 짧아짐 · 부순 뒤 멈춤
    share: { turret: 0.22, missile: 0.22, gun: 0.30, furnace: 0.26 },
    parts: { turret: { x: 779, y: 220, w: 142, h: 96 }, missile: { x: 975, y: 222, w: 134, h: 124 }, gun: { x: 1099, y: 205, w: 154, h: 118 }, furnace: { x: 813, y: 340, w: 120, h: 96 } },
    body: { x0: 566, x1: 1280, y0: 268, y1: 452 },
    chip: 0.1, chipFloor: 0.7,   // 몸통에 맞은 피해의 1할만 화로에서 빠지고, 화로 체력의 7할 밑으로는 안 내려간다
    otherMul: 0.6,               // 장비·동료의 몫(내 총·스킬이 절반 이상이 되게)
    fenceCut: 0.3,               // 놓친 큰 공격: 방어벽이 있으면 이만큼만 덜 맞는다
    aimPad: 10, markTop: 96,     // 표식은 보스 막대에 가리지 않게 이보다 아래
    lateSec: 80, lateStep: 10, lateCut: 0.2, lateMin: 0.4,     // 80초가 넘으면 표식이 점점 쉽게 깨진다
    turret: { sec: 3, hp: 12, r: 34, shots: [3, 3.25, 3.5], fly: 0.16, dmg: 0.14, plate: 20, end: 4.1,
              muzzle: [[683, 231], [690, 249], [698, 266]], hit: { x: 450, y: 350, dy: 16 } },
    gun: { sec: 3, hp: 3, r: 32, at: [166, 102, 38], pivot: [1190, 248], flight: 0.72, dmg: 0.26, plate: 66, end: 5.2, blockedSec: 2,
           angle: [[0, 22], [0.2, 27], [0.4, 33], [0.6, 39], [0.8, 42], [0.95, 47], [1.15, 42], [1.3, 44]],
           path: [[1073, 131], [965, 27], [610, 20], [440, 405]] },
    missile: { hp: 4, r: 24, shots: [2.3, 2.7, 3.1, 3.5], fly: 3.2, dmg: 0.06, plate: 10, end: 6.4,
               from: [[992, 159], [972, 167], [951, 175], [931, 184]], land: [[436, 412], [300, 420], [380, 405], [470, 425]], boomR: 56 },
    open: { run: 2.6, doorAt: 1.0, sec: 12, dx: -300, crate: 0.75, crateDmg: 0.35, plate: 80, from: [700, 380], to: [486, 462], back: 2.2, wait: 4 },
    swarm: { gap: 1.7, busy: 5.5, max: 6 },   // 오토바이와 폭탄차만, 공격 사이에 주로
  };
  const G = D.RAIDTRAIN;
  const WEAPONS = ['turret', 'missile', 'gun'];

  let env = null;
  function use(e) { env = e; }

  const isRaid = (b) => !!b.boss && b.boss.type === 'raid' && !b.boss.dead;
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const gunHit = (id) => (D.MARK && D.MARK.hit[id]) || 1;

  function make(def, hp) {
    const parts = {};
    for (const k of WEAPONS.concat('furnace')) {
      const p = G.parts[k], max = hp * G.share[k];
      parts[k] = { id: k, hp: max, max: max, dead: false, flash: 0, burn: null, diedAt: null, x: p.x + G.enterDx, y: p.y, w: p.w, h: p.h };
    }
    return { type: 'raid', kind: 'boss', onGround: false, name: def.name, x: parts.turret.x, y: parts.turret.y, w: parts.turret.w, h: parts.turret.h,
             hp: hp, maxHp: hp, max: hp, flash: 0, dead: false, exposed: false, state: 'enter', t: 0, clock: 0, shift: G.enterDx, dx: G.enterDx, dir: -1,
             bob: 0, vx: 0, vy: 0, announced: false, parts: parts, atk: null, last: null, bag: [], wait: 0, marks: [], swarmT: 1.2, door: false,
             opens: 0, stunT: 0, proxy: null };
  }

  const alive = (o) => WEAPONS.filter((k) => !o.parts[k].dead);
  const furnacePhase = (o) => alive(o).length === 0;
  const lateMul = (o) => o.clock <= G.lateSec ? 1 : Math.max(G.lateMin, 1 - G.lateCut * (1 + Math.floor((o.clock - G.lateSec) / G.lateStep)));
  const total = (o) => WEAPONS.concat('furnace').reduce((s, k) => s + Math.max(0, o.parts[k].hp), 0);

  function addMark(b, o, kind, idx, c, x, y) {
    const hp = c.hp * lateMul(o);
    const m = { id: b.nextId++, kind: kind, idx: idx, x: x, y: y, r: Math.max(c.r, b.markMinR || 0), hp: hp, maxHp: hp, born: o.clock, dur: c.sec || G.missile.fly, t: c.sec || G.missile.fly, flash: 0, dead: false };
    o.marks.push(m);
    return m;
  }
  function breakMark(b, m) {
    if (m.dead) return;
    m.dead = true;
    b.events.push({ t: 'markBreak', id: m.id, kind: 'raid', x: m.x, y: m.y, r: m.r });
  }
  function hurtMark(b, m, pts) {
    if (m.dead) return;
    m.hp -= pts; m.flash = 0.08;
    b.events.push({ t: 'markHit', id: m.id, x: m.x, y: m.y, left: Math.max(0, m.hp) / m.maxHp });
    if (m.hp <= 1e-9) breakMark(b, m);
  }
  const markTop = (b) => Math.max(G.markTop, b.markMinY || 0);

  function gunAngle(t) {
    const A = G.gun.angle;
    let a = A[0][1];
    for (const k of A) if (t >= k[0]) a = k[1];
    return a;
  }
  function onBarrel(o, t, d) {
    const a = gunAngle(t) * Math.PI / 180, p = G.gun.pivot;
    return { x: p[0] - Math.cos(a) * d + o.dx, y: p[1] - Math.sin(a) * d - 4 };
  }
  function seatGun(b, o, t) {
    const list = o.marks;
    for (let i = 0; i < list.length; i++) {
      const m = list[i], q = onBarrel(o, t, G.gun.at[m.idx]);
      m.x = q.x; m.y = Math.max(q.y, markTop(b));
      if (!i) continue;
      const near = list[i - 1], need = near.r + m.r, dy = m.y - near.y;
      if (Math.abs(dy) < need) m.x = Math.max(m.x, near.x + Math.sqrt(need * need - dy * dy));
    }
    const over = list.length ? list[list.length - 1].x + list[list.length - 1].r + 4 - D.SCREEN.W : 0;
    if (over > 0) for (const m of list) m.x -= over;
  }
  function bezier(p, u) {
    const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
    return { x: a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], y: a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1] };
  }
  function shellPos(atk, u) {
    const p = G.gun.path, dx = atk.dx;
    return bezier([[p[0][0] + dx, p[0][1]], [p[1][0] + dx, p[1][1]], p[2], p[3]], clamp01(u));
  }
  function missilePos(q, a) {
    const M = G.missile, f = M.from[3 - q.k], end = M.land[q.k];
    const u = Math.pow(clamp01(a / M.fly), 1.15);
    return bezier([[f[0] + q.dx, f[1]], [f[0] + q.dx - 45, 75], [end[0] + 200, 72], end], u);
  }

  function nextWeapon(b, o) {
    const live = alive(o);
    o.bag = o.bag.filter((k) => live.indexOf(k) >= 0);
    if (!o.bag.length) {
      o.bag = live.slice();
      for (let i = o.bag.length - 1; i > 0; i--) { const j = Math.floor(b.bonusRng() * (i + 1)), t = o.bag[i]; o.bag[i] = o.bag[j]; o.bag[j] = t; }
    }
    if (o.bag.length > 1 && o.bag[0] === o.last) o.bag.push(o.bag.shift());
    return o.bag.shift();
  }
  function startAttack(b, o, id) {
    const atk = { id: id, t: 0, canceled: null, shot: 0, hit: 0, plated: false, missiles: [], dx: o.dx };
    o.atk = atk; o.state = 'attack'; o.last = id; o.marks = [];
    if (id === 'turret') { const p = o.parts.turret; addMark(b, o, 'turret', 0, G.turret, p.x, p.y); b.events.push({ t: 'raidMark', x: p.x, y: p.y, weapon: id }); }
    else if (id === 'gun') { for (let i = 0; i < G.gun.at.length; i++) addMark(b, o, 'gun', i, G.gun, 0, 0); seatGun(b, o, 0); b.events.push({ t: 'raidMark', x: o.parts.gun.x, y: o.parts.gun.y, weapon: id }); }
    else b.events.push({ t: 'raidMark', x: o.parts.missile.x, y: o.parts.missile.y, weapon: id });
  }
  function endAttack(b, o) {
    const gone = 3 - alive(o).length;
    o.atk = null; o.marks = []; o.state = 'run';
    o.wait = Math.max(2, G.gap[0] + b.bonusRng() * (G.gap[1] - G.gap[0]) - G.gapCut * gone);
  }
  function cancel(b, o, why) {
    const a = o.atk;
    if (!a || a.canceled != null) return;
    a.canceled = a.t; a.why = why;
    if (a.id !== 'missile') for (const m of o.marks) m.dead = true;   // 이미 솟은 미사일은 마저 떨어진다(섬광탄은 앞에서 터뜨린다)
    const p = o.parts[a.id];
    b.events.push({ t: 'raidCancel', x: p.x, y: p.y, weapon: a.id, why: why });
  }
  function smash(b, atk, frac, plate) {
    env.smash(b, frac, atk && atk.plated ? 0 : plate);
    if (atk) atk.plated = true;
  }
  function attackStep(b, o, dt) {
    const a = o.atk;
    a.t += dt;
    if (a.id === 'turret') {
      const c = G.turret, m = o.marks[0];
      if (a.canceled == null && a.t < c.sec) {
        const p = o.parts.turret;
        m.x = p.x; m.y = Math.max(p.y, markTop(b));
        if (m.dead) cancel(b, o, 'mark');
      }
      if (a.canceled != null) { if (a.t >= a.canceled + 2) endAttack(b, o); return; }
      if (m && !m.dead && a.t >= c.sec) m.dead = true;
      while (a.shot < c.shots.length && a.t >= c.shots[a.shot]) {
        const z = c.muzzle[a.shot];
        b.events.push({ t: 'raidShot', x: z[0] + o.dx, y: z[1], weapon: 'turret', n: a.shot });
        a.shot++;
      }
      while (a.hit < c.shots.length && a.t >= c.shots[a.hit] + c.fly) {
        smash(b, a, c.dmg / c.shots.length, c.plate);
        b.events.push({ t: 'raidBoom', x: c.hit.x, y: c.hit.y + a.hit * c.hit.dy, r: 34 });
        a.hit++;
      }
      if (a.t >= c.end) endAttack(b, o);
      return;
    }
    if (a.id === 'gun') {
      const c = G.gun;
      if (a.canceled == null && a.t < c.sec) {
        seatGun(b, o, a.t);
        if (o.marks.every((m) => m.dead)) cancel(b, o, 'mark');
      }
      if (a.canceled != null) { if (a.t >= a.canceled + c.blockedSec) endAttack(b, o); return; }
      if (!a.shot && a.t >= c.sec) {
        a.shot = 1; a.dx = o.dx;
        for (const m of o.marks) m.dead = true;
        b.events.push({ t: 'raidShot', x: c.path[0][0] + o.dx, y: c.path[0][1], weapon: 'gun' });
      }
      if (a.shot && !a.hit && a.t >= c.sec + c.flight) {
        a.hit = 1;
        const end = c.path[3];
        smash(b, a, c.dmg, c.plate);
        b.events.push({ t: 'raidBoom', x: end[0], y: end[1], r: 62, big: true });
      }
      if (a.t >= c.end) endAttack(b, o);
      return;
    }
    const c = G.missile, p = o.parts.missile;
    while (a.canceled == null && !p.dead && a.shot < c.shots.length && a.t >= c.shots[a.shot]) {
      const q = { k: a.shot, t0: c.shots[a.shot], dx: o.dx, done: null, x: 0, y: 0, mark: null };
      const at = missilePos(q, 0);
      q.x = at.x; q.y = at.y;
      q.mark = addMark(b, o, 'missile', q.k, c, at.x, at.y);
      a.missiles.push(q); a.shot++;
      b.events.push({ t: 'raidShot', x: at.x, y: at.y, weapon: 'missile', n: q.k });
    }
    for (const q of a.missiles) {
      if (q.done != null) continue;
      const age = a.t - q.t0, at = missilePos(q, age);
      q.x = at.x; q.y = at.y;
      q.mark.x = at.x; q.mark.y = Math.max(at.y, markTop(b));
      if (q.mark.dead) { q.done = 'shot'; q.doneAt = a.t; b.events.push({ t: 'raidBoom', x: q.x, y: q.y, r: c.boomR, air: true }); continue; }
      if (age >= c.fly) {
        q.done = 'land'; q.doneAt = a.t; q.mark.dead = true;
        smash(b, a, c.dmg, c.plate);
        b.events.push({ t: 'raidBoom', x: q.x, y: q.y, r: c.boomR, ground: true });
      }
    }
    const flying = a.missiles.some((q) => q.done == null);
    const moreToCome = a.canceled == null && !p.dead && a.shot < c.shots.length;
    if (!flying && !moreToCome && a.t >= (a.canceled != null ? a.canceled + 2 : p.dead ? 0 : c.end)) endAttack(b, o);
  }

  function update(b, o, dt) {
    o.t += dt; o.clock += dt;
    b.markOn = false;            // 함께 오는 오토바이·폭탄차는 평소 공격만 (지역 적의 큰 공격 표식은 끈다)
    for (const k of WEAPONS.concat('furnace')) o.parts[k].flash = Math.max(0, o.parts[k].flash - dt);
    for (const m of o.marks) { m.flash = Math.max(0, m.flash - dt); m.t = Math.max(0, m.dur - (o.clock - m.born)); }
    const O = G.open;
    if (o.state === 'enter') {
      o.shift = G.enterDx * (1 - easeOut(o.t / G.enterSec));
      if (o.t >= G.enterSec) { o.shift = 0; o.state = 'run'; o.wait = G.first; o.swayFrom = o.clock; }
    }
    const sway = o.swayFrom == null ? 0 : G.sway * Math.sin((o.clock - o.swayFrom) * G.swayRate);
    o.dx = o.shift + sway;
    for (const k of WEAPONS.concat('furnace')) { const p = o.parts[k]; p.x = G.parts[k].x + o.dx; }
    o.exposed = o.dx < 360;

    if (o.state === 'run') {
      o.wait -= dt;
      if (o.wait <= 0) {
        if (furnacePhase(o)) { o.state = 'open'; o.t = 0; o.opens++; b.events.push({ t: 'raidOpen', x: o.parts.furnace.x, y: o.parts.furnace.y }); }
        else startAttack(b, o, nextWeapon(b, o));
      }
    } else if (o.state === 'attack') {
      attackStep(b, o, dt);
    } else if (o.state === 'open') {
      o.shift = O.dx * smooth(o.t / O.run);
      o.door = o.t >= O.doorAt;
      if (o.t >= O.doorAt + O.sec) { o.state = 'throw'; o.t = 0; o.shift = O.dx; b.events.push({ t: 'raidThrow', x: O.from[0] + o.dx, y: O.from[1] }); o.throwDx = o.dx; }
    } else if (o.state === 'throw') {
      if (o.t >= O.crate && !o.threw) {
        o.threw = true;
        smash(b, null, O.crateDmg, O.plate);
        b.events.push({ t: 'raidBoom', x: O.to[0], y: O.to[1], r: 80, ground: true, big: true });
      }
      if (o.t >= O.crate + 0.6) { o.state = 'back'; o.t = 0; o.threw = false; }
    } else if (o.state === 'back') {
      o.shift = O.dx * (1 - smooth(o.t / O.back));
      o.door = o.t < 0.5;
      if (o.t >= O.back) { o.shift = 0; o.state = 'run'; o.wait = O.wait; }
    }

    if (o.state !== 'enter') {
      o.swarmT -= dt;
      if (o.swarmT <= 0) {
        o.swarmT += o.state === 'attack' ? G.swarm.busy : G.swarm.gap;
        env.swarm(b, b.bonusRng() < 0.6 ? 'bike' : 'cart', G.swarm.max);
      }
    }
    for (const k of WEAPONS.concat('furnace')) {
      const p = o.parts[k], f = p.burn;
      if (!f) continue;
      f.t -= dt; f.tick -= dt;
      if (f.tick <= 0 && !p.dead) {
        f.tick += 0.25;
        const s0 = b.stats.dmg.hero;
        env.damage(b, f.dps * 0.25, 'hero', p.x, p.y, { silent: true, part: k });
        b.stats.skill.dmg += b.stats.dmg.hero - s0;
      }
      if (f.t <= 0 || p.dead) p.burn = null;
    }
    aimAt(o);
  }
  function aimAt(o) {
    const p = o.parts[alive(o)[0] || 'furnace'];
    o.x = p.x; o.y = p.y; o.w = p.w; o.h = p.h;
    if (o.proxy) { const q = o.parts[o.proxy.part]; o.proxy.x = q.x; o.proxy.y = q.y; }
  }

  const inBox = (p, x, y, pad) => Math.abs(x - p.x) <= p.w / 2 + pad && Math.abs(y - p.y) <= p.h / 2 + pad;
  const bodyBox = (o) => ({ x0: G.body.x0 + o.dx, x1: G.body.x1, y0: G.body.y0, y1: G.body.y1 });
  function partAt(o, x, y) {
    const list = furnacePhase(o) ? (o.door ? ['furnace'] : []) : alive(o);
    let best = null, near = Infinity;
    for (const k of list) {
      const p = o.parts[k], d = Math.hypot(x - p.x, y - p.y);
      if (inBox(p, x, y, 12) && d < near) { best = k; near = d; }
    }
    if (best) return best;
    const B = bodyBox(o);
    if (x >= B.x0 - 12 && y >= B.y0 - 12) return null;
    for (const k of list) { const p = o.parts[k], d = Math.hypot(x - p.x, y - p.y); if (d < near) { best = k; near = d; } }
    return best;
  }
  function destroy(b, o, p) {
    p.dead = true; p.hp = 0; p.diedAt = o.clock; p.burn = null;
    if (p.id === 'furnace') return;
    b.events.push({ t: 'raidBreak', part: p.id, x: p.x, y: p.y });
    if (o.atk && o.atk.id === p.id) cancel(b, o, 'broken');
    o.bag = o.bag.filter((k) => k !== p.id);
    o.wait = Math.max(o.wait, G.breakPause);
  }
  function take(b, o, amount, owner, x, y, fx) {
    if (owner !== 'hero') amount *= G.otherMul;
    const part = fx && fx.part !== undefined ? fx.part : partAt(o, x, y);
    let dealt = 0;
    if (part) {
      const p = o.parts[part];
      if (p.dead || (part === 'furnace' && !o.door)) return 0;
      dealt = Math.min(amount, p.hp);
      p.hp -= amount; p.flash = 0.08;
      if (p.hp <= 1e-9) destroy(b, o, p);
    } else if (furnacePhase(o)) {
      b.events.push({ t: 'raidPing', x: x, y: y });
    } else {
      const f = o.parts.furnace;
      dealt = Math.max(0, Math.min(amount * G.chip, f.hp - f.max * G.chipFloor));
      f.hp -= dealt;
      if (!fx || !fx.silent) b.events.push({ t: 'raidPing', x: x, y: y });
    }
    o.hp = total(o);
    aimAt(o);
    return dealt;
  }

  function segNear(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const k = l > 0 ? clamp01(((px - ax) * dx + (py - ay) * dy) / l) : 0;
    return Math.hypot(px - ax - dx * k, py - ay - dy * k);
  }
  function fire(b, bu, ax, ay) {
    if (!isRaid(b) || bu.shell) return;
    const o = b.boss;
    for (const m of o.marks) {
      if (m.dead || Math.hypot(ax - m.x, ay - m.y) > m.r + G.aimPad) continue;
      bu.raidAim = 'mark'; bu.raidTo = Math.hypot(m.x - bu.x, m.y - bu.y) + m.r; bu.raidRan = 0;
      return;
    }
    const list = furnacePhase(o) ? (o.door ? ['furnace'] : []) : alive(o);
    let best = null, near = Infinity;
    for (const k of list) { const p = o.parts[k], d = Math.hypot(ax - p.x, ay - p.y); if (inBox(p, ax, ay, 0) && d < near) { best = k; near = d; } }
    if (best) { bu.raidAim = best; bu.raidTo = Math.hypot(o.parts[best].x - bu.x, o.parts[best].y - bu.y) + 80; bu.raidRan = 0; }
  }
  function bullet(b, bu) {
    if (!isRaid(b)) return false;
    const o = b.boss;
    if (bu.owner === 'hero' && !bu.shell) {
      for (const m of o.marks) {
        if (m.dead || (bu.raidDone && bu.raidDone[m.id])) continue;
        if (segNear(bu.px, bu.py, bu.x, bu.y, m.x, m.y) > m.r) continue;
        (bu.raidDone || (bu.raidDone = {}))[m.id] = 1;
        hurtMark(b, m, gunHit(bu.gun));
      }
    }
    if (!bu.raidAim) return false;
    bu.raidRan += Math.hypot(bu.x - bu.px, bu.y - bu.py);
    return bu.raidRan <= bu.raidTo;
  }
  function touch(b, bu, segRect) {
    if (!isRaid(b) || !b.boss.exposed) return null;
    const o = b.boss;
    let best = null;
    const test = function (box, part) {
      const f = segRect(bu.px, bu.py, bu.x, bu.y, box);
      if (f >= 0 && (!best || f < best.f)) best = { f: f, part: part };
    };
    const list = furnacePhase(o) ? (o.door ? ['furnace'] : []) : alive(o);
    for (const k of list) {
      if (bu.raidAim && bu.raidAim !== k) continue;
      const p = o.parts[k];
      test({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2 }, k);
    }
    if (!bu.raidAim) test(bodyBox(o), null);
    return best;
  }

  function nearPart(o, x, y) {
    const list = furnacePhase(o) ? ['furnace'] : alive(o);
    let best = list[0], near = Infinity;
    for (const k of list) { const p = o.parts[k], d = Math.hypot(x - p.x, y - p.y); if (d < near) { best = k; near = d; } }
    return best;
  }
  function aimPart(b, x, y) {
    const o = b.boss, k = nearPart(o, x, y), p = o.parts[k];
    o.proxy = { part: k, kind: 'boss', type: 'raid', x: p.x, y: p.y, w: p.w, h: p.h, dead: false };
    return o.proxy;
  }
  function onSkill(b, id, ev) {
    const o = b.boss, S = D.SKILL;
    if (id === 'flash') {
      const a = o.atk;
      if (!a) return;
      if (a.id === 'missile') { for (const q of a.missiles) if (q.done == null) breakMark(b, q.mark); cancel(b, o, 'flash'); }
      else if (a.t < G[a.id].sec) cancel(b, o, 'flash');
      return;
    }
    if (id === 'hurl') {
      const k = nearPart(o, ev.x, ev.y);
      if (o.atk && o.atk.id === k && o.atk.t < (G[k].sec || G.missile.fly)) cancel(b, o, 'hurl');
      return;
    }
    const gun = env.gunStats(b, b.hero.gun);
    if (id === 'pierce') {
      const c = S.puncta;
      for (const m of o.marks) if (!m.dead && segNear(ev.x0, ev.y0, ev.x1, ev.y1, m.x, m.y) <= m.r + c.width) breakMark(b, m);
      const list = furnacePhase(o) ? (o.door ? ['furnace'] : []) : alive(o);
      let any = false;
      for (const k of list) {
        const p = o.parts[k];
        if (segNear(ev.x0, ev.y0, ev.x1, ev.y1, p.x, p.y) > Math.min(p.w, p.h) / 2 + c.width) continue;
        any = true;
        env.damage(b, gun.dmg * c.mul, 'hero', p.x, p.y, { part: k });
      }
      if (!any && env.segRect(ev.x0, ev.y0, ev.x1, ev.y1, bodyBox(o)) >= 0) env.damage(b, gun.dmg * c.mul, 'hero', bodyBox(o).x0 + 40, G.parts.furnace.y, { part: null });
      return;
    }
    const c = id === 'barrel' ? S.ignea : S.aparine;
    for (const m of o.marks) if (!m.dead && Math.hypot(m.x - ev.x, m.y - ev.y) <= ev.r) hurtMark(b, m, c.markPts);
    const main = partAt(o, ev.x, ev.y);
    if (!main) { env.damage(b, gun.dmg * (id === 'barrel' ? c.bossBoomMul : c.mul), 'hero', ev.x, ev.y, { part: null }); return; }
    if (id === 'barrel') {
      env.damage(b, gun.dmg * c.bossBoomMul, 'hero', ev.x, ev.y, { part: main });
      o.parts[main].burn = { t: c.dur, dps: gun.dmg * c.bossBurnMul, tick: 0.25 };
    } else {   // 큰 폭탄: 겨눈 부위와 이웃한 부위에 함께
      const i = WEAPONS.indexOf(main);
      env.damage(b, gun.dmg * c.mul, 'hero', ev.x, ev.y, { part: main });
      if (i >= 0) for (const j of [i - 1, i + 1]) if (WEAPONS[j] && !o.parts[WEAPONS[j]].dead) env.damage(b, gun.dmg * c.mul * 0.5, 'hero', o.parts[WEAPONS[j]].x, o.parts[WEAPONS[j]].y, { part: WEAPONS[j] });
    }
  }
  function hear(b, n0) {
    if (!isRaid(b)) return;
    const n1 = b.events.length;
    for (let i = n0; i < n1; i++) {
      const e = b.events[i];
      if (e.t === 'skillFlash') onSkill(b, 'flash', e);
      else if (e.t === 'explosion' && e.src === 'skill') onSkill(b, e.look === 'barrel' ? 'barrel' : 'bomb', e);
      else if (e.t === 'skillPierce') onSkill(b, 'pierce', e);
      else if (e.t === 'skillSlam' && e.boss) onSkill(b, 'hurl', e);
      if (!isRaid(b)) return;
    }
  }

  const RAID = { use: use, make: make, update: update, take: take, fire: fire, bullet: bullet, touch: touch, hear: hear, isRaid: isRaid, aimPart: aimPart,
                 alive: alive, furnacePhase: furnacePhase, partAt: partAt, gunAngle: gunAngle, onBarrel: onBarrel, shellPos: shellPos, missilePos: missilePos,
                 bodyBox: bodyBox };
  if (isNode) module.exports = RAID; else root.I4RAID = RAID;
})(typeof window !== 'undefined' ? window : globalThis);
