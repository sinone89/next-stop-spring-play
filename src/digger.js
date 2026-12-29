(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;

  D.DIGGER = {
    enterX: 1520, enterSec: 1.6,          // 처음에는 화면 밖에서 밀고 들어온다(그 뒤의 10초 다가옴과 따로)
    near: 862, far: 1190, over: 1250,     // 머리 가운데 x: 코앞 · 다가옴의 시작 · 밀려날 때 가장 멀리
    approachSec: 10, lowApproachSec: 8,   // 체력이 절반 아래면 더 빨리 온다
    goSec: 1.1, backAt: 1.0, restAt: 2.0, // 밀려남: goSec 동안 over 까지, backAt~restAt 사이에 far 로 돌아와 선다
    staggerSec: 3, staggerMul: 2,         // 비틀거리는 동안 이빨을 못 다물고 피해가 두 배
    pushHp: 0.14,                         // 밀어낼 때마다 빠지는 최대 체력
    hits: { pistol: 20, rifle: 14, harpoon: 7, shotgun: 6 },   // 한 번 밀어내는 데 드는 약점 명중(발). 산탄총은 알이 다 맞아야 한 발
    spot: { dx: 20, dy: -14, r: 36, aimPad: 10 },              // 머리 가운데에서 잰 약점 불빛(달릴 때)
    open: 2, shut: 1, shutMul: 0.5,       // 두 번째부터 open 초 벌리고 shut 초 다문다. 다문 동안 명중은 절반
    bob: 60, bobSec: 3,                   // 세 번째부터 머리를 위아래로 움직인다
    markSec: 3, holdFps: 14,
    strikeSec: 0.15, strikeX: 20, grindSec: 0.95, grindBites: 2, letGoSec: 0.3, leaveSec: 1.0, leaveDx: 180,
    strikeDmg: 0.15, grindDmg: 0.10,      // 꼬리칸 최대 내구도의 몫
    plate: 66, fenceCut: 0.3,             // 방어벽이 있으면 30% 덜 들어오고 장갑판이 깎인다
    keep: 0.5,                            // 못 끊었을 때 남는 약점 명중
    restBack: 2, restMiss: 4, restEaseSec: 1.5,   // 숨 돌리기(비틀거림 뒤 / 물어뜯고 난 뒤)
    swarmGap: 0.55, swarmMax: 7,          // 숨 돌릴 때만 오는 작은 떼
    halfAt: 0.5, rockAt: 0.4, rockFlight: [1.4, 1.65, 1.9], rockDmg: 0.03,   // 절반 아래: 오다가 바위를 2~3개 던진다
    lateSec: 80, lateStep: 10, lateCut: 0.2, lateMin: 0.4,   // 80초가 넘으면 필요한 횟수가 20%씩 준다
    flashSec: 3, flashReach: 260, mouthR: 130, skillReach: 200, bombPart: 1 / 3, skillPart: 1 / 4,
  };
  const G = D.DIGGER;
  const WIND = [['c1', 0.10], ['c2', 0.20], ['c3', 0.42], ['r1', 0.47], ['r2', 0.57], ['r3', 0.72]];
  const POSE_SPOT = { c1: [45, 5], c2: [65, 13], c3: [77, 18], r1: [68, -9], r2: [54, -46], r3: [40, -80], h: [44, -71], k1: [47, -89], k2: [39, -50], k3: [33, -23] };

  let env = null;
  function use(e) { env = e; }

  const isDigger = (b) => !!b.boss && b.boss.type === 'digger' && !b.boss.dead;
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };

  function make(def, hp) {
    return { type: 'digger', kind: 'boss', onGround: true, name: def.name, x: G.enterX, y: def.y, w: def.w, h: def.h, hp: hp, maxHp: hp, max: hp,
             flash: 0, dead: false, state: 'enter', t: 0, clock: 0, push: 0, prog: 0, x0: G.enterX, spotT: 0, dir: -1, bob: 0, vx: 0, vy: 0, announced: false,
             dur: G.approachSec, low: false, threw: false, stunT: 0, bites: 0, restFor: 0, swarmT: 0, swarmN: 0, by: def.y, drop: 0 };
  }

  function update(b, o, dt) {
    o.t += dt; o.clock += dt; o.spotT = Math.max(0, o.spotT - dt);
    if (o.stunT > 0) {   // 섬광탄: 다가옴과 표식이 그 자리에서 멈춘다
      o.stunT -= dt;
      if (o.state === 'approach' || o.state === 'mark') o.t -= dt;
    }
    if (!o.low && o.hp <= o.maxHp * G.halfAt) { o.low = true; o.lowAt = o.clock; b.events.push({ t: 'bossCrack', x: o.x, y: o.y }); }
    if (o.state === 'enter') {
      o.x = o.x0 + (G.far - o.x0) * easeOut(o.t / G.enterSec);
      if (o.t >= G.enterSec) approach(o);
    } else if (o.state === 'approach') {
      const q = clamp01(o.t / o.dur);
      o.x = G.far - (G.far - G.near) * (q * 0.62 + 0.38 * q * q + 0.016 * Math.sin(q * 10 * Math.PI));
      if (o.low && !o.threw && q >= G.rockAt) throwRocks(b, o);
      if (q >= 1) { o.x = G.near; setState(o, 'mark'); b.events.push({ t: 'bossNear', x: o.x, y: o.y }); }
    } else if (o.state === 'mark') {
      o.x = G.near;
      if (o.t >= G.markSec) setState(o, 'strike');
    } else if (o.state === 'strike') {
      o.x = G.near - G.strikeX * clamp01(o.t / G.strikeSec);
      if (o.t >= G.strikeSec) {   // 내리찍어 꼬리칸 끝을 문다
        o.x = G.near - G.strikeX;
        o.prog *= G.keep; o.bites = 0;
        setState(o, 'grind');
        env.smash(b, G.strikeDmg, G.plate);
        b.events.push({ t: 'bossBite', x: o.x, y: o.y });
      }
    } else if (o.state === 'grind') {
      while (o.bites < G.grindBites && o.t >= (o.bites + 0.5) * G.grindSec / G.grindBites) { o.bites++; env.smash(b, G.grindDmg / G.grindBites, 0); }
      if (o.t >= G.grindSec) setState(o, 'letgo');
    } else if (o.state === 'letgo') {
      if (o.t >= G.letGoSec) setState(o, 'leave');
    } else if (o.state === 'leave') {
      o.x = o.x0 + (G.near + G.leaveDx - o.x0) * smooth(o.t / G.leaveSec);
      if (o.t >= G.leaveSec) rest(o, G.restMiss);
    } else if (o.state === 'back') {
      o.x = o.x0 + (G.over - o.x0) * easeOut(o.t / G.goSec) - (G.over - G.far) * smooth((o.t - G.backAt) / (G.restAt - G.backAt));
      if (o.t >= G.staggerSec) { o.x = G.far; rest(o, G.restBack); }
    } else if (o.state === 'rest') {
      o.x = o.x0 + (G.far - o.x0) * smooth(o.t / G.restEaseSec);
      o.swarmT -= dt;
      if (o.swarmT <= 0 && o.swarmN < G.swarmMax) { o.swarmT += G.swarmGap; o.swarmN++; env.swarm(b); }
      if (o.t >= o.restFor) approach(o);
    }
    const bobbing = o.push >= 2 && o.state === 'approach';
    const want = D.BOSSES.digger.y + (bobbing ? G.bob * Math.sin(2 * Math.PI * o.clock / G.bobSec) : 0);
    o.by += (want - o.by) * Math.min(1, dt * 8);
    const low = dropFor(b, o);
    o.drop = low > o.drop && o.state === 'mark' ? low : o.drop + (low - o.drop) * Math.min(1, dt * 10);
    o.y = o.by + o.drop;
  }
  function dropFor(b, o) {
    if (!b.markMinY || o.state === 'strike' || o.state === 'grind' || o.state === 'letgo' || o.state === 'leave' || o.state === 'back') return 0;
    const top = o.state === 'mark' ? o.by + spotDy(o) : o.by + G.spot.dy - (o.push >= 2 ? G.bob : 0);
    return Math.max(0, b.markMinY - top);
  }
  function setState(o, s) { o.state = s; o.t = 0; o.x0 = o.x; }
  function approach(o) { setState(o, 'approach'); o.dur = o.low ? G.lowApproachSec : G.approachSec; o.threw = false; }
  function rest(o, sec) { setState(o, 'rest'); o.restFor = sec; o.swarmT = 0; o.swarmN = 0; }
  function throwRocks(b, o) {
    o.threw = true;
    const n = o.push % 2 ? 3 : 2;
    for (let i = 0; i < n; i++) env.rock(b, o.x + 40, o.y - 60 - 24 * i, i === 0, G.rockFlight[i], G.rockDmg);
  }

  function poseOf(o) {
    const t = o.t;
    if (o.state === 'mark') {
      for (const w of WIND) if (t < w[1]) return w[0];
      return 'h' + Math.floor((t - WIND[WIND.length - 1][1]) * G.holdFps) % 6;
    }
    if (o.state === 'strike') return 's' + Math.min(3, 1 + Math.floor(t / (G.strikeSec / 3)));
    if (o.state === 'grind') return 'g' + Math.floor(t * 20) % 6;
    if (o.state === 'letgo') return 'e' + Math.min(3, 1 + Math.floor(t / (G.letGoSec / 3)));
    if (o.state === 'back') return t < 0.22 ? 'k1' : t < 0.38 ? 'k2' : t < 0.55 ? 'k3' : null;
    return null;
  }
  function teethOf(o) {
    if (o.state === 'back' || o.state === 'strike' || o.state === 'grind' || o.state === 'letgo') return 0;
    if (o.state === 'mark') return o.t < WIND[2][1] ? 3 : 0;   // 웅크릴 때만 오므린다
    if (o.state !== 'approach' || o.push === 0) return 1;
    const c = o.clock % (G.open + G.shut);
    if (c >= G.open) return 3;
    return c < 0.12 || c > G.open - 0.12 ? 2 : 1;
  }
  const shutOf = (o) => teethOf(o) === 3;
  const spotAt = (o) => { const p = poseOf(o); return p && (POSE_SPOT[p] || (p[0] === 'h' ? POSE_SPOT.h : null)); };
  const spotDy = (o) => { const at = spotAt(o); return at ? at[1] : G.spot.dy; };
  function spotOf(o) {
    const at = spotAt(o);
    return { x: o.x + (at ? at[0] : G.spot.dx), y: o.y + spotDy(o), r: G.spot.r };
  }
  const hitMul = (o) => o && o.type === 'digger' && o.state === 'back' ? G.staggerMul : 1;   // 비틀거리는 동안은 두 배
  const lit = (o) => o.state === 'approach' || o.state === 'mark';
  const needOf = (o) => o.clock < G.lateSec ? 1 : Math.max(G.lateMin, 1 - G.lateCut * (1 + Math.floor((o.clock - G.lateSec) / G.lateStep)));

  function fire(b, bu, ax, ay) {
    if (!isDigger(b)) return;
    const s = spotOf(b.boss);
    if (Math.hypot(ax - s.x, ay - s.y) <= s.r + G.spot.aimPad) bu.toSpot = true;
  }

  function bullet(b, bu) {
    if (!isDigger(b) || bu.owner !== 'hero' || bu.shell || bu.spotDone) return 0;
    const o = b.boss, s = spotOf(o);
    const vv = bu.vx * bu.vx + bu.vy * bu.vy;
    if (!vv) return 0;
    const k = ((s.x - bu.px) * bu.vx + (s.y - bu.py) * bu.vy) / vv;
    if (k < 0 || Math.hypot(s.x - bu.px - bu.vx * k, s.y - bu.py - bu.vy * k) > s.r) return 0;
    const sx = bu.x - bu.px, sy = bu.y - bu.py, ss = sx * sx + sy * sy;
    const u = ss ? clamp01(((s.x - bu.px) * sx + (s.y - bu.py) * sy) / ss) : 0;
    const hx = bu.px + sx * u, hy = bu.py + sy * u;
    if (Math.hypot(s.x - hx, s.y - hy) > s.r) return 1;
    bu.spotDone = true;
    bu.hits.push('boss');
    const pellets = env.gunStats(b, bu.gun).pellets || 1;
    const shut = shutOf(o);
    (lit(o) ? env.spotShot : env.heroHit)(b, bu, hx, hy);
    if (bu.hits.length > bu.pierce) bu.dead = true;
    count(b, 1 / ((G.hits[bu.gun] || G.hits.pistol) * pellets) * (shut ? G.shutMul : 1), hx, hy, shut);
    return 2;
  }

  function count(b, part, x, y, shut) {
    const o = b.boss;
    if (!isDigger(b) || !lit(o)) return;
    o.prog += part / needOf(o); o.spotT = 0.12;
    b.events.push({ t: 'spotHit', x: x, y: y, shut: !!shut, prog: Math.min(1, o.prog) });
    if (o.prog >= 1 - 1e-6) pushBack(b);
  }

  function pushBack(b) {
    const o = b.boss, s = spotOf(o);
    o.push += 1; o.prog = 0; o.stunT = 0;
    setState(o, 'back');
    b.events.push({ t: 'bossPush', x: s.x, y: s.y, n: o.push });
    env.chunk(b, o.maxHp * G.pushHp);
  }

  function onSkill(b, id, x, y, r) {
    if (!isDigger(b)) return;
    const o = b.boss, s = spotOf(o), dist = Math.hypot(x - s.x, y - s.y);
    if (id === 'flash') {
      if (dist <= G.flashReach && lit(o)) { o.stunT = G.flashSec; b.events.push({ t: 'bossStun', x: s.x, y: s.y }); }
    } else if (id === 'bomb') {
      if (dist <= G.mouthR && !shutOf(o)) count(b, G.bombPart, s.x, s.y, false);
    } else if (id === 'barrel') {
      if (x + (r || 0) >= o.x - o.w / 2) count(b, G.skillPart, s.x, s.y, false);
    } else if (id === 'hurl') {
      if (!o.hauled && lit(o)) { o.hauled = true; count(b, G.skillPart, s.x, s.y, false); }
    } else if (dist <= G.skillReach) count(b, G.skillPart, s.x, s.y, false);
  }
  function lineHits(o, e) {
    const s = spotOf(o), dx = e.x1 - e.x0, dy = e.y1 - e.y0;
    const k = clamp01(((s.x - e.x0) * dx + (s.y - e.y0) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(s.x - e.x0 - dx * k, s.y - e.y0 - dy * k) <= s.r + (D.SKILL ? D.SKILL.puncta.width : 0);
  }
  function hear(b, n0) {
    if (!isDigger(b)) return;
    const n1 = b.events.length;
    for (let i = n0; i < n1; i++) {
      const e = b.events[i];
      if (e.t === 'skillFlash') onSkill(b, 'flash', e.x, e.y);
      else if (e.t === 'explosion' && e.src === 'skill') onSkill(b, e.look === 'barrel' ? 'barrel' : 'bomb', e.x, e.y, e.r);
      else if (e.t === 'skillPierce') { if (lineHits(b.boss, e)) { const s = spotOf(b.boss); onSkill(b, 'pierce', s.x, s.y); } }
      else if (e.t === 'skill' && e.id === 'hurl') b.boss.hauled = false;
      else if (e.t === 'skillSlam' && e.boss) onSkill(b, 'hurl', e.x, e.y);
    }
  }

  const DIGGER = { use: use, make: make, update: update, poseOf: poseOf, teethOf: teethOf, shutOf: shutOf, spotOf: spotOf, hitMul: hitMul,
                   lit: lit, needOf: needOf, fire: fire, bullet: bullet, count: count, onSkill: onSkill, hear: hear, isDigger: isDigger, POSE_SPOT: POSE_SPOT };
  if (isNode) module.exports = DIGGER; else root.I4DIGGER = DIGGER;
})(typeof window !== 'undefined' ? window : globalThis);
