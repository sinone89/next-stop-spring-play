(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;

  D.DIGGER = {
    enterX: 1520, enterSec: 1.6,          // 처음에는 화면 밖에서 밀고 들어온다(그 뒤의 10초 다가옴과 따로)
    near: 862, far: 1060, over: 1100,     // 머리 가운데 x: 코앞 · 다가옴의 시작 · 밀려날 때 가장 멀리
    approachSec: 8.8, lowApproachSec: 7.4, // 체력이 절반 아래면 더 빨리 온다
    goSec: 1.1, backAt: 1.0, restAt: 2.0, // 밀려남: goSec 동안 over 까지, backAt~restAt 사이에 far 로 돌아와 선다
    staggerSec: 3, staggerMul: 2,         // 비틀거리는 동안 이빨을 못 다물고 피해가 두 배
    pushHp: 0.105,                        // 밀어낼 때마다 빠지는 최대 체력
    hits: { pistol: 30, rifle: 22, harpoon: 12, shotgun: 10, sniper: 7, launcher: 8 }, // 한 번 밀어내는 데 드는 약점 명중(발). 산탄총은 알이 다 맞아야 한 발
    spot: { dx: 20, dy: -14, r: 36, aimPad: 10 },              // 머리 가운데에서 잰 약점 불빛(달릴 때)
    open: 2, shut: 1, shutMul: 0.5,
    closeSec: 0.8, closeWarn: 0.4,
    mixFrom: 2, snapFrom: 1, snapTwiceFrom: 4, snapAt: [0.46], snapTwiceAt: [0.3, 0.68], burrowSnapAt: [0.62], burrowSnapTwiceAt: [0.62, 0.82],   // charge index (0 = first); burrow: after it has come up
    bob: 78, bobSec: 2.6,                 // 첫 돌진부터 굽이친다. 돌진마다 폭과 박자를 달리한다
    tuckSec: 0.22, pullSec: 0.24, feintSec: [0.4, 0.6], mixFeintSec: [0.3, 1.2], mixWaveSec: 0.75,   // mixed dashes: uneven halts, faster weave
    diveSec: 0.55, tunnelSec: [1.2, 1.6], riseSec: 0.5, riseDx: 82, groundY: 500,
    markSec: 3, holdFps: 14,
    strikeSec: 0.15, strikeX: 20, grindSec: 0.95, grindBites: 2, letGoSec: 0.3, leaveSec: 1.0, leaveDx: 180,
    strikeDmg: 0.15, grindDmg: 0.10,      // 꼬리칸 최대 내구도의 몫
    plate: 66, fenceCut: 0.3,             // 방어벽이 있으면 30% 덜 들어오고 장갑판이 깎인다
    keep: 0.5,                            // 못 끊었을 때 남는 약점 명중
    restBack: 1.3, restMiss: 2.8, restEaseSec: 1.5,   // 숨 돌리기(비틀거림 뒤 / 물어뜯고 난 뒤)
    swarmGap: 0.45, swarmMax: 8,          // 숨 돌릴 때 오는 작은 떼
    swarmTypes: ['locust', 'ant'],        // 숨 돌릴 때 떼의 순서(되풀이)
    chase: { gap: 3, max: 1, types: ['locust'] },   // 다가올 때 뒤따라오는 적(한 번에 max 마리까지): 굴착 기계와 함께 봐야 한다
    halfAt: 0.5, rockAt: 0.4, rockFlight: [1.4, 1.65, 1.9], rockDmg: 0.03,   // 절반 아래: 오다가 바위를 2~3개 던진다
    lateSec: 80, lateStep: 10, lateCut: 0.2, lateMin: 0.4,   // 80초가 넘으면 필요한 횟수가 20%씩 준다
    flashSec: 3, flashReach: 260, mouthR: 130, skillReach: 200, bombPart: 1 / 3, skillPart: 1 / 4,
  };
  const G = D.DIGGER;
  const WIND = [['c1', 0.10], ['c2', 0.20], ['c3', 0.42], ['r1', 0.47], ['r2', 0.57], ['r3', 0.72]];
  const POSE_SPOT = { c1: [44.8, 4.9], c2: [64.7, 12.6], c3: [77.1, 17.5], r1: [67.8, -9.2], r2: [53.7, -46.4], r3: [39.8, -80.2], h: [43.6, -71.3],
    s1: [-2.8, -30.9], s2: [-69.9, 25.5], s3: [-115.9, 63.5], e1: [-68.8, 43.4], e2: [-16.9, 18.9], e3: [15.5, 3.7],
    g0: [-121.2, 68], g1: [-115.8, 63.8], k1: [47, -88.8], k2: [39.1, -50.4], k3: [32.5, -22.7] };

  let env = null;
  function use(e) { env = e; }

  const isDigger = (b) => !!b.boss && b.boss.type === 'digger' && !b.boss.dead;
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };

  function make(def, hp) {
    return { type: 'digger', kind: 'boss', onGround: true, name: def.name, x: G.enterX, y: def.y, w: def.w, h: def.h, hp: hp, maxHp: hp, max: hp,
             flash: 0, dead: false, state: 'enter', t: 0, clock: 0, push: 0, prog: 0, x0: G.enterX, spotT: 0, dir: -1, bob: 0, vx: 0, vy: 0, announced: false,
             dur: G.approachSec, low: false, threw: false, stunT: 0, bites: 0, restFor: 0, swarmT: 0, swarmN: 0, by: def.y, drop: 0,
             charge: -1, pattern: 'weave', waveAmp: G.bob, waveSec: G.bobSec, wavePhase: 0, feintWait: 0.5, tunnelFor: 1.4,
             leg: 'run', sink: 0, exposed: true, moundY: G.groundY - 40 };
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
      if (o.t >= G.enterSec) approach(b, o);
    } else if (o.state === 'approach') {
      const q = clamp01(o.t / o.dur);
      run(o);
      const C = G.chase;
      o.chaseT -= dt;
      if (o.chaseT <= 0 && o.chaseN < C.max) { o.chaseT += C.gap; env.swarm(b, C.types[(o.charge + o.chaseN) % C.types.length]); o.chaseN++; }
      if (o.low && !o.threw && !o.pattern.includes('burrow') && q >= G.rockAt) throwRocks(b, o);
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
      if (o.swarmT <= 0 && o.swarmN < G.swarmMax) { o.swarmT += G.swarmGap; env.swarm(b, G.swarmTypes[o.swarmN % G.swarmTypes.length]); o.swarmN++; }
      if (o.t >= o.restFor) approach(b, o);
    }
    const bobbing = o.state === 'approach', floor = Math.max(182, (b.markMinY || 0) - G.spot.dy);
    const amp = Math.max(0, Math.min(o.waveAmp * (o.low ? 1.15 : 1), (354 - floor) / 2));
    const center = Math.max(floor + amp, Math.min(354 - amp, D.BOSSES.digger.y));
    const wave = Math.sin(o.t * Math.PI * 2 / o.waveSec + o.wavePhase + 0.35 * Math.sin(o.t * 1.7 + o.charge));
    const envelope = smooth(o.t / 0.4) * smooth((o.dur - o.t) / 0.65);
    const want = bobbing ? center + amp * wave * envelope : D.BOSSES.digger.y;
    o.by += (want - o.by) * Math.min(1, dt * 8);
    const low = dropFor(b, o);
    o.drop = low > o.drop ? low : o.drop + (low - o.drop) * Math.min(1, dt * 10);
    o.y = o.by + o.drop + o.sink * (G.groundY + 290 - o.by - o.drop);
    o.moundY = G.groundY - 44 + 10 * Math.sin(o.t * 7 + o.wavePhase);
  }
  function dropFor(b, o) {
    if (!b.markMinY || o.state === 'strike' || o.state === 'grind' || o.state === 'letgo' || o.state === 'leave') return 0;
    const top = o.by + spotDy(o);
    return Math.max(0, b.markMinY - top);
  }
  function setState(o, s) { o.state = s; o.t = 0; o.x0 = o.x; o.sink = 0; o.exposed = true; o.leg = 'run'; }
  function approach(b, o) {
    setState(o, 'approach'); o.dur = o.low ? G.lowApproachSec : G.approachSec; o.threw = false; o.chaseT = G.chase.gap; o.chaseN = 0;
    o.charge++; o.pattern = o.charge < G.mixFrom ? ['weave', 'feint', 'burrow'][o.charge] : o.charge % 2 ? 'weave-feint' : 'burrow-weave';
    const under = o.pattern.includes('burrow');
    const snaps = o.charge >= G.snapTwiceFrom ? under ? G.burrowSnapTwiceAt : G.snapTwiceAt : o.charge >= G.snapFrom ? under ? G.burrowSnapAt : G.snapAt : [];
    o.snaps = snaps.map((at) => o.dur * at); o.closeAt = o.snaps.length ? o.snaps[0] : o.dur * 0.46; o.dur += o.snaps.length * G.closeSec;
    o.waveAmp = G.bob * (0.84 + b.rng() * 0.16); o.waveSec = G.bobSec * (1 + (b.rng() * 2 - 1) * (o.low ? 0.12 : 0.15)); o.wavePhase = b.rng() * Math.PI * 2;
    const feint = o.charge >= G.mixFrom ? G.mixFeintSec : G.feintSec;
    if (o.charge >= G.mixFrom) o.waveSec *= G.mixWaveSec;
    o.feintWait = feint[0] + b.rng() * (feint[1] - feint[0]);
    o.tunnelFor = G.tunnelSec[0] + b.rng() * (G.tunnelSec[1] - G.tunnelSec[0]);
  }
  function run(o) {
    const snaps = o.snaps || [], dur = o.dur - snaps.length * G.closeSec;
    const t = snaps.reduce((v, at) => v - Math.max(0, Math.min(G.closeSec, o.t - at)), o.t), q = clamp01(t / dur), span = G.far - G.near;
    o.sink = 0; o.exposed = true; o.leg = 'run';
    const travel = q + 0.075 * Math.sin(q * Math.PI * 2) + 0.025 * Math.sin(q * Math.PI * 4 + o.wavePhase) * Math.sin(q * Math.PI);
    o.x = G.far - span * travel;
    if (o.pattern.includes('feint')) {
      const a = dur * 0.40, tuck = a + G.tuckSec, pull = tuck + G.pullSec, dash = pull + o.feintWait;
      const mid = G.far - span * 0.52, rear = G.far - 14;
      if (t < a) o.x = G.far + (mid - G.far) * smooth(t / a);
      else if (t < tuck) { o.x = mid - 5 * Math.pow(Math.sin(Math.PI * (t - a) / G.tuckSec), 2); o.leg = 'tuck'; }
      else if (t < pull) { o.x = mid + (rear - mid) * smooth((t - tuck) / G.pullSec); o.leg = 'pull'; }
      else if (t < dash) { o.x = rear + 6 * Math.pow(Math.sin(Math.PI * (t - pull) / o.feintWait), 2); o.leg = 'feint'; }
      else { o.x = rear + (G.near - rear) * smooth((t - dash) / (dur - dash)); o.leg = 'dash'; }
    } else if (o.pattern.includes('burrow')) {
      const a = dur * 0.18, down = a + G.diveSec, up = down + o.tunnelFor, out = up + G.riseSec;
      const entry = G.far - span * 0.2, exit = G.near + G.riseDx;
      if (t < a) o.x = G.far + (entry - G.far) * smooth(t / a);
      else if (t < down) { o.x = entry - 12 * smooth((t - a) / G.diveSec); o.sink = smooth((t - a) / G.diveSec); o.leg = 'dive'; }
      else if (t < up) {
        const u = (t - down) / o.tunnelFor;
        o.x = entry - 12 + (exit - entry + 12) * smooth(u) + 12 * Math.sin(u * Math.PI * 4) * Math.sin(u * Math.PI);
        o.sink = 1; o.leg = 'tunnel';
      } else if (t < out) { o.x = exit - 8 * smooth((t - up) / G.riseSec); o.sink = 1 - smooth((t - up) / G.riseSec); o.leg = 'rise'; }
      else { o.x = exit - 8 + (G.near - exit + 8) * smooth((t - out) / (dur - out)); o.leg = 'dash'; }
      o.exposed = o.sink < 0.12;
    }
  }
  function rest(o, sec) { setState(o, 'rest'); o.restFor = sec; o.swarmT = 0; o.swarmN = 0; }
  function throwRocks(b, o) {
    o.threw = true;
    const n = o.push % 2 ? 3 : 2;
    for (let i = 0; i < n; i++) env.rock(b, o.x + 40, o.y - 60 - 24 * i, i === 0, G.rockFlight[i], G.rockDmg);
  }

  function poseOf(o) {
    const t = o.t;
    if (o.state === 'approach' && o.leg === 'tuck') return t - (o.dur - (o.snaps || []).length * G.closeSec) * 0.4 < G.tuckSec / 2 ? 'c1' : 'c2';
    if (o.state === 'approach' && o.leg === 'dive') return o.sink < 0.25 ? 'c1' : o.sink < 0.6 ? 'c2' : 'c3';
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
    if (o.state === 'approach' && o.charge >= G.snapFrom) {
      for (const at of o.snaps || []) {
        const d = o.t - at;
        if (d >= 0 && d < G.closeSec) return 3;
        if (d >= -G.closeWarn && d < 0) return Math.floor((d + G.closeWarn) * 24) % 2 ? 2 : 1;
      }
      return 1;
    }
    if (o.state !== 'approach' || o.push === 0) return 1;
    const c = o.clock % (G.open + G.shut);
    if (c >= G.open) return 3;
    return c < 0.12 || c > G.open - 0.12 ? 2 : 1;
  }
  const shutOf = (o) => teethOf(o) === 3;
  const spotAt = (o) => { const p = poseOf(o); return p && (POSE_SPOT[p] || (p[0] === 'h' ? POSE_SPOT.h : p[0] === 'g' ? POSE_SPOT['g' + (+p[1] % 2)] : null)); };
  const spotDy = (o) => { const at = spotAt(o); return at ? at[1] : G.spot.dy; };
  function spotOf(o) {
    const at = spotAt(o);
    const y = o.y + spotDy(o), mound = o.sink > 0 && y >= o.moundY;
    return { x: o.x + (mound ? G.spot.dx : at ? at[0] : G.spot.dx), y: mound ? o.moundY : y, r: G.spot.r };
  }
  const hitMul = (o) => o && o.type === 'digger' && o.state === 'back' ? G.staggerMul : 1;   // 비틀거리는 동안은 두 배
  const lit = (o) => (o.state === 'approach' && o.exposed !== false) || o.state === 'mark';
  const needOf = (o) => o.clock < G.lateSec ? 1 : Math.max(G.lateMin, 1 - G.lateCut * (1 + Math.floor((o.clock - G.lateSec) / G.lateStep)));

  function fire(b, bu, ax, ay) {
    if (!isDigger(b)) return;
    const s = spotOf(b.boss);
    if (Math.hypot(ax - s.x, ay - s.y) <= s.r + G.spot.aimPad) bu.toSpot = true;
  }

  function bullet(b, bu) {
    if (!isDigger(b) || b.boss.exposed === false || bu.owner !== 'hero' || bu.spotDone) return 0;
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
    count(b, (bu.skillK || 1) / ((G.hits[bu.gun] || G.hits.pistol) * pellets) * (shut ? G.shutMul : 1), hx, hy, shut);   // skillK: 스킬 중에 쏜 총알
    return 2;
  }

  function count(b, part, x, y, shut) {
    const o = b.boss;
    if (!isDigger(b) || !lit(o)) return;
    if (o.state === 'approach' && o.charge >= G.snapFrom && shutOf(o)) {
      o.spotT = 0.12; b.events.push({ t: 'spotHit', x, y, shut: true, prog: Math.min(1, o.prog) }); return;
    }
    o.prog += part / needOf(o); o.spotT = 0.12;
    b.events.push({ t: 'spotHit', x: x, y: y, shut: !!shut, prog: Math.min(1, o.prog) });
    if (o.prog >= 1 - 1e-6) pushBack(b);
    return true;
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
      if (dist <= G.mouthR && !shutOf(o)) return count(b, G.bombPart, s.x, s.y, false);
    } else if (id === 'barrel') {
      if (x + (r || 0) >= o.x - o.w / 2) return count(b, G.skillPart, s.x, s.y, false);
    } else if (id === 'hurl') {
      if (!o.hauled && lit(o)) { o.hauled = true; return count(b, G.skillPart, s.x, s.y, false); }
    } else if (dist <= G.skillReach) return count(b, G.skillPart, s.x, s.y, false);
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
      else if (e.t === 'explosion' && e.src === 'skill') {   // e.skill: 낸 스킬 (한 번 쓸 때 한 번만), e.anywhere: 자리에 상관없이
        if (e.skill && e.skill.bossHit) continue;
        if (onSkill(b, e.look === 'barrel' ? 'barrel' : 'bomb', e.x, e.y, e.anywhere ? Infinity : e.r) && e.skill) e.skill.bossHit = true;
      }
      else if (e.t === 'skillPierce') { if (lineHits(b.boss, e)) { const s = spotOf(b.boss); onSkill(b, 'pierce', s.x, s.y); } }
      else if (e.t === 'skill' && e.id === 'hurl') b.boss.hauled = false;
      else if (e.t === 'skillSlam' && e.boss) onSkill(b, 'hurl', e.x, e.y);
    }
  }

  const DIGGER = { use: use, make: make, update: update, poseOf: poseOf, teethOf: teethOf, shutOf: shutOf, spotOf: spotOf, hitMul: hitMul,
                   lit: lit, needOf: needOf, fire: fire, bullet: bullet, count: count, onSkill: onSkill, hear: hear, isDigger: isDigger, POSE_SPOT: POSE_SPOT };
  if (isNode) module.exports = DIGGER; else root.I4DIGGER = DIGGER;
})(typeof window !== 'undefined' ? window : globalThis);
