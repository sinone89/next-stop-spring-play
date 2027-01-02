(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const C = isNode ? require('./core.js') : root.I4CORE;
  const MARK = isNode ? require('./mark.js') : root.I4MARK;   // 빨간 표식과 새 움직임 (mark.js)
  const SKILL = isNode ? require('./skill.js') : root.I4SKILL;   // 다섯 사람의 스킬 (skill.js)
  const DG = isNode ? require('./digger.js') : root.I4DIGGER;   // 15일째 굴착 기계 (digger.js)
  const RAID = isNode ? require('./raidtrain.js') : root.I4RAID;   // 30일째 약탈단 열차 (raidtrain.js)
  const KIT = isNode ? require('./kit.js') : root.I4KIT;   // 총 · 스킬 · 패시브 · 새 장비가 끼어드는 자리 (kit.js)
  const F = D.FIELD;
  const FX = D.EQUIP_FX;
  const DEG = Math.PI / 180;
  const SWIFT_SWOOP_X = 240;   // swift start swooping down to the wall this far in front of it
  const SWIFT_SWOOP_MUL = 1.2; // swoop speed = speed x this
  const SWIFT_LEAVE_RISE = 0.45; // while leaving, rise this much per px flown left
  const TAIL = { x: FX.machineSpots.default.x, y: FX.machineSpots.default.y };
  function spotOf(id) { return FX.machineSpots[id] || FX.machineSpots.default; }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function createBattle(state, tune) {
    tune = tune || D.TUNE_DEFAULT;
    const day = state.day;
    const zone = C.zoneOf(state, day);
    const cfg = C.dayConfig(day, zone, undefined, C.boxesOf(state));
    const layout = C.dayLayoutFor(state, day, tune);
    const spawns = layout.list;
    const wallMax = C.wallMax(state, tune);
    const wallHp = Math.min(state.wall.hp, wallMax);
    const heroDef = { guns: state.hero.guns.slice(), gun: state.hero.gun, mods: Object.assign({}, state.hero.mods), stats: C.cleanStats(state.hero.stats), up: state.hero.up || 0 };
    const perk = { rate: C.statBonus(heroDef.stats, 'rate'), reload: C.statBonus(heroDef.stats, 'reload'),
                   mag: C.statBonus(heroDef.stats, 'mag'), wall: C.statBonus(heroDef.stats, 'wall'),
                   rateT: 0, magCd: 0, magNext: 0, safeT: 0, wallSaved: false };
    const charms = (state.charms || []).slice();
    const sb = state.segBuff || {};
    const segBuff = { reloadMul: sb.reloadMul || 0, skillCut: sb.skillCut || 0, ammo: D.AMMO[sb.ammo] ? sb.ammo : null };
    const equipSrc = (state.equip || []).map(function (e) { return { id: e.id, lv: e.lv, paid: e.paid }; });
    const eqState = { equip: equipSrc };
    const stats = equipSrc.length ? C.equipStats(state) : [];
    const sm = C.supportMods(state);
    const b = {
      perk: perk,
      day: day, zone: zone, kind: cfg.kind, time: 0, tune: tune,
      rng: C.makeRng(C.hashSeed(state.seed, 'battle', state.day)),
      spawns: spawns, spawnIdx: 0, total: spawns.length, hpMul: cfg.hpMul,
      pulled: new Uint8Array(spawns.length), pulledAhead: 0, pullScan: 0, bonus: 0, nextPull: 0,
      bonusRng: C.makeRng(C.hashSeed(state.seed, 'bonus', state.day)),
      bonusEnd: Math.max(D.WAVES.firstSpawn + 2, layout.span - D.WAVES.endMargin),
      bossDay: !!cfg.boss, rests: layout.rests, endAt: layout.endAt, beats: layout.beats, clearT: 0,
      hpMulTough: cfg.hpMulTough * C.dayHpMul(state, day) * hpAllFor(day) * D.DIFF.toughHp, hpMulSwarm: cfg.hpMulSwarm * C.dayHpMul(state, day) * hpAllFor(day) * D.DIFF.swarmHp,
      hpMulBoss: cfg.hpMulTough * C.dayHpMul(state, day) * hpAllFor(day, true) * D.DIFF.toughHp,   // 01-02 bosses: no hpLate
      countMul: C.dayCountMul(state, day), floor1: (C.boxMul(C.boxesOf(state)).early || {}).floor1, treeRoad: C.inTreeRoad(state, day), keyMul: C.keyDmgMul(state, day),
      trip: { sec: layout.sec, t: 0, frac: 0, blocked: false, arrived: false, arriveT: 0 },
      waves: layout.waves, waveWarned: {}, waveStarted: {}, fellAway: 0, bossPending: cfg.boss || null, aliveMax: 0, aliveSum: 0, aliveN: 0,
      weather: { type: C.inTreeRoad(state, day) ? 'none' : (D.ZONES[zone].weather || 'none'), windDir: C.windDir(state.seed, cfg.seg), hinder: !cfg.boss },   // v0.7: no weather on a tree-road day
      gv: D.GROUND.slow, enemies: [], bullets: [], bombs: [], towMines: [], puddles: [], whirlOut: null, fence: { layers: [] }, barricades: [], shells: [], lobs: [], gusts: [],
      boss: null, bossKilled: false, firstClimb: false,
      wall: { hp: wallHp, max: wallMax, start: wallHp },
      heroDef: heroDef,
      heroId: D.HEROES[state.heroId] ? state.heroId : D.HERO_DEFAULT,
      skillLv: state.hero.skillLv || 0,   // 금고역에서 산 스킬 단계: 1 = 2번 열림, 2 = 1번 강화, 3 = 2번 강화
      hero: null,
      comps: [],
      charms: charms, segBuff: segBuff,
      equipSrc: equipSrc, regen: sm.regen || 0, fenceRegen: sm.fenceRegen || 0,
      equip: [], slow: { t: 0, mul: 1 }, nextMineId: 1,
      stats: { dmg: { hero: 0, equip: 0, comp: 0 }, byCard: {}, casts: {}, climbed: 0, climbDmg: 0, reached: 0, byComp: {}, help: { repair: 0, hold: 0, slow: 0, push: 0, floor: 0 } },
      killsByType: {}, kills: 0, dove: 0, left: 0, pecks: 0, elitesKilled: 0, summoned: 0,
      spawnedValue: 0, killedValue: 0,   // v0.8: kill share (every enemy that ever appeared, rats and summons included)
      hurt: {},   // v0.9a: tail-car damage taken today by enemy type (a record for the lose screen, read by topHurt)
      events: [], result: null, nextId: 1, glideN: 0,
      heavy: layout.heavy, held: [], heldNext: 0,   // 01-01 the few heavy ones of the day (DAYPLAN heavy) and those still waiting their turn
      skyMinY: 0,   // set by a screen that hides the top of the picture (a phone): gliders keep below it
      on: KIT.hooksFor(charms), gunKit: KIT.guns[heroDef.gun] || KIT.NONE, gunUp: heroDef.up, curBu: null, inHit: false,
    };
    b.equip = stats.map(function (x) {
      return { slot: x.slot, id: x.id, lv: x.lv, kind: x.kind, tags: x.tags, interval: x.interval, eff: x.eff,
               timer: x.interval === null ? 0 : Math.max(FX.startMin, x.interval * FX.startFrac) + x.slot * FX.slotStagger,
               flash: 0, frac: 0, casts: 0 };
    });
    const ammo = {};
    for (const id of heroDef.guns) ammo[id] = gunStats(b, id).mag;
    const r = heroRange(b);
    const hx0 = F.heroStartX != null ? Math.max(r.lo, Math.min(r.hi, F.heroStartX)) : Math.round((r.lo + r.hi) / 2);
    b.hero = { x: hx0, aimX: 900, aimY: 400, gun: heroDef.gun, ammo: ammo,
               cd: 0, reloadT: 0, reloadTotal: 0, bloom: 0, stunT: 0, recoil: 0, shots: 0, trigger: false };    b.comps = state.comps.map(function (c, i) {
      const st = C.companionStats(c.type, c.level);
      return { type: c.type, level: c.level, slot: i, x: F.companionSlotsX[i], homeX: F.companionSlotsX[i], ammo: st.mag, cd: 0.4 + i * 0.25,
               reloadT: 0, reloadTotal: 0, queue: [], targetId: null, aimA: 0, recoil: 0 };
    });
    const sup = (state.supply && state.supply.on) || {};
    b.dmgMul = sup.ammo ? 1 + D.SUPPLY.ammo.dmgMul : 1;
    if (sup.plate) b.fence.layers.push({ hp: D.SUPPLY.plate.hp, max: D.SUPPLY.plate.hp, yard: true });
    MARK.init(b, state.seed);
    SKILL.init(b);
    if (b.gunKit.start) b.gunKit.start(b);
    if (b.on.start) for (const f of b.on.start) f(b);
    return b;
  }
  function appearBoss(b) {
    if (!b.bossPending || b.boss) return;
    b.boss = makeBoss(b, b.bossPending);
    b.bossPending = null;
    b.boss.announced = true;
    b.events.push({ t: 'bossSpawn', boss: b.boss.type, x: b.boss.x, y: b.boss.y, hp: b.boss.hp });
  }

  function makeBoss(b, type) {
    const d = D.BOSSES[type];
    const hp = Math.max(1, Math.round(d.hp * b.hpMulBoss * tuneNum(b, 'enemyHpMul')));
    const o = { type: type, kind: 'boss', name: d.name, x: 0, y: 0, w: d.w, h: d.h, hp: hp, maxHp: hp, max: hp,
                flash: 0, dead: false, state: 'idle', t: 0, dir: -1, bob: 0, vx: 0, vy: 0, announced: false };
    if (type === 'digger') return DG.make(d, hp);
    if (type === 'raid') return RAID.make(d, hp);
    if (type === 'shark') {
      o.lift = d.lift; o.x = d.xMax; o.y = F.groundY + d.h / 2; o.state = 'chase'; o.t = d.chaseT; o.exposed = false; o.markX = 0; o.rammed = false;
    } else {
      o.x = d.xFar; o.y = d.y; o.state = 'idle'; o.phase = 'near'; o.holdT = 0; o.exposed = true;
      o.cars = d.cars.map(function (c) { return { dx: c.dx, w: c.w, h: c.h, role: c.role }; });
      o.summonT = d.summonEvery; o.shellT = d.shellEvery;
    }
    return o;
  }

  function gunStats(b, id) {
    const g = C.heroGun({ hero: b.heroDef, segBuff: b.segBuff, charms: b.charms, equip: b.equipSrc }, b.tune, id || b.hero.gun);
    for (const s of b.skills || []) if (s.def && s.def.stats) s.def.stats(g, b, s);   // kit 자리: 스킬이 켜져 있는 동안의 총 수치
    return g;
  }
  function compStats(c) { return C.companionStats(c.type, c.level); }
  function enemyById(b, id) {
    for (const e of b.enemies) if (e.id === id) return e;
    return null;
  }
  function hangOf(e) { return e.hangK > 0 && (e.st === 'cling' || e.st === 'walk') ? e.hangK : 0; }
  function rectOf(e) {
    if (e.kind !== 'ground') return { x0: e.x - e.w / 2, x1: e.x + e.w / 2, y0: e.y - e.h / 2, y1: e.y + e.h / 2 };
    const k = hangOf(e), x = k ? e.x + e.hangDx * k : e.x, y = k ? e.y + e.hangDy * k : e.y;
    return { x0: x - e.w / 2, x1: x + e.w / 2, y0: y - e.h, y1: y };
  }
  function centerOf(e) {
    if (e.kind !== 'ground') return { x: e.x, y: e.y };
    const k = hangOf(e);
    return k ? { x: e.x + e.hangDx * k, y: e.y - e.h / 2 + e.hangDy * k } : { x: e.x, y: e.y - e.h / 2 };
  }
  function hangStep(b, e, dt) {
    const H = F.hang;
    if (e.st !== 'cling' && e.st !== 'walk') { e.hangK = 0; e.hangSlot = null; return; }
    if (e.st === 'cling' && !b.fence.layers.length) {
      if (e.hangSlot == null) {
        const used = H.spots.map(function () { return 0; });
        for (const o of b.enemies) if (o !== e && !o.dead && o.hangSlot != null) used[o.hangSlot]++;
        e.hangSlot = used.indexOf(Math.min.apply(null, used));
      }
      const s = H.spots[e.hangSlot], sc = e.scale > 1 ? e.scale : 1, a = s[2] / sc * DEG, c = Math.cos(a), sn = Math.sin(a);   // a big one hangs flatter, clear of the track
      e.hangA = a; e.hangMx = F.carRightX + s[0]; e.hangMy = s[1];
      e.hangDx = e.hangMx + (H.body[0] * c - H.body[1] * sn) * sc - e.x;
      e.hangDy = e.hangMy + (H.body[0] * sn + H.body[1] * c) * sc - (e.y - e.h / 2);
      e.hangK = Math.min(1, (e.hangK || 0) + dt / H.sec);
    } else if (e.hangK > 0) {
      e.hangK = Math.max(0, e.hangK - dt / H.sec);
      if (!e.hangK) e.hangSlot = null;
    }
  }
  function pushRight(e, k) {
    e.x = e.elite ? Math.min(e.x + k, Math.max(D.SCREEN.W - e.w / 2, e.x)) : e.x + k;
  }
  function rectDist(r, x, y) {
    const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
    return Math.hypot(dx, dy);
  }
  function tuneNum(b, k) { const v = b.tune[k]; return typeof v === 'number' ? v : D.TUNE_DEFAULT[k]; }
  function heroRange(b) {
    const lo = clamp(tuneNum(b, 'heroMinX'), F.carLeftX + D.HERO.bodyHalfW, F.carRightX - D.HERO.bodyHalfW);
    const hi = Math.max(lo, Math.min(tuneNum(b, 'heroMaxX'), F.carRightX - D.HERO.bodyHalfW));
    return { lo: lo, hi: hi };
  }
  function heroSpeed(b) { return tuneNum(b, 'heroSpeed') * (1 + ((b.heroDef.mods && b.heroDef.mods.moveMul) || 0)); }
  function heroFeetY() { return F.deckY; }
  function compFeetY() { return F.deckY - F.companionRowLift; }
  const ART = D.HERO.art;
  function clampAim(sx, sy, tx, ty, face) {
    const dx = face < 0 ? sx - tx : tx - sx;
    return clamp(Math.atan2(ty - sy, Math.max(dx, ART.minDx)), ART.aimMin * DEG, ART.aimMax * DEG);
  }
  function picAim(rel) { return clamp(rel, ART.drawMin * DEG, ART.drawMax * DEG); }
  function fromMuzzle(sx, sy, ang, dist, mx, my) {
    const r = Math.max(dist, ART.drawReach);
    return Math.atan2(sy + Math.sin(ang) * r - my, sx + Math.cos(ang) * r - mx);
  }
  function armPoints(h, p, rel, pic, face) {   // p = shoulder and barrel tip of the picture
    let ang = face < 0 ? Math.PI - rel : rel;
    if (pic !== rel) ang = fromMuzzle(p.sx, p.sy, ang, Math.hypot(h.aimX - p.sx, h.aimY - p.sy), p.mx, p.my);
    return { sx: p.sx, sy: p.sy, ang: ang, rel: rel, pic: pic, picAng: face < 0 ? Math.PI - pic : pic, face: face, mx: p.mx, my: p.my };
  }
  function armMuzzle(sx, sy, arm, ang, face) {
    const vx = arm.muzzle[0] - arm.pivot[0], vy = arm.muzzle[1] - arm.pivot[1];
    const co = Math.cos(ang), si = Math.sin(ang), f = face < 0 ? -1 : 1;
    return { x: sx + f * (vx * co - vy * si), y: sy + vx * si + vy * co };
  }
  function heroFace(b) {
    const h = b.hero;
    let f = h.face === -1 ? -1 : 1;
    if (f === 1 && h.aimX < h.x - ART.faceHys) f = -1;
    else if (f === -1 && h.aimX > h.x + ART.faceHys) f = 1;
    h.face = f;
    return f;
  }
  function aimLimits() { return { min: ART.aimMin, max: ART.aimMax }; }
  function heroShoulder(b, face) { return { x: b.hero.x + (face < 0 ? -1 : 1) * (ART.shoulderDx + (b.hero.artDx || 0)), y: heroFeetY() + ART.footDropCombat - ART.shoulderUp + (b.hero.artDy || 0) }; }   // artDy: a looks-only hint the screen sets while the walk picture's shoulder bobs (0 in tests and bots)
  function smallGeo(side, key) { const g = D.SMALL_GEO && D.SMALL_GEO[side]; return (g && g[key]) || null; }
  function geoAt(g, deg) { return clamp(Math.round((deg - g.min) / g.step), 0, g.m.length - 1); }
  function geoPoints(g, x, y, rel, face) {   // shoulder and barrel tip while aiming at rel: the nearest drawn angle, the arms turned by the rest
    const i = geoAt(g, rel / DEG), ex = rel - (g.min + i * g.step) * DEG, s = g.s[i], m = g.m[i], f = face < 0 ? -1 : 1;
    const vx = m[0] - s[0], vy = m[1] - s[1], co = Math.cos(ex), si = Math.sin(ex);
    return { sx: x + f * s[0], sy: y + s[1], mx: x + f * (s[0] + vx * co - vy * si), my: y + s[1] + vx * si + vy * co };
  }
  function heroArm(b) {
    const h = b.hero, face = heroFace(b), g = smallGeo('hero', KIT.lookOf(h.gun));
    if (g) {
      const fy = heroFeetY() + ART.footDropCombat + (h.artDy || 0), s0 = g.s[geoAt(g, 0)];
      const rel = clampAim(h.x + face * s0[0], fy + s0[1], h.aimX, h.aimY, face), pic = picAim(rel);
      return armPoints(h, geoPoints(g, h.x, fy, pic, face), rel, pic, face);
    }
    const s = heroShoulder(b, face);
    const rel = clampAim(s.x, s.y, h.aimX, h.aimY, face), pic = picAim(rel);
    const steep = clamp((ART.steepDeg * DEG - pic) / (10 * DEG), 0, 1);
    s.x -= face * ART.steepShift * steep;
    const m = armMuzzle(s.x, s.y, ART.arms[KIT.lookOf(h.gun)] || ART.arms.pistol, pic, face);
    return armPoints(h, { sx: s.x, sy: s.y, mx: m.x, my: m.y }, rel, pic, face);
  }
  function muzzleOfHero(b) { const a = heroArm(b); return { x: a.mx, y: a.my }; }
  function viewMuzzle(b) { const a = heroArm(b), v = b.view; return v ? Object.assign({}, a, { mx: a.mx + v.x, my: a.my + v.y }) : a; }
  function compShoulder(c) {
    const g = smallGeo('comp', c.type);
    if (g) { const s0 = g.s[geoAt(g, 0)]; return { x: c.x + s0[0], y: compFeetY() + ART.footDropCombat + s0[1] }; }
    const a = ART.comp[c.type] || ART.comp.gunner; return { x: c.x + a.dx, y: compFeetY() + ART.footDropCombat - a.up };
  }
  function muzzleOfComp(c) {
    const g = smallGeo('comp', c.type);
    if (g) { const p = geoPoints(g, c.x, compFeetY() + ART.footDropCombat, picAim(c.aimA || 0), 1); return { x: p.mx, y: p.my }; }
    const s = compShoulder(c), a = ART.comp[c.type] || ART.comp.gunner;
    const m = armMuzzle(s.x, s.y, a, picAim(c.aimA || 0));
    return { x: m.x, y: m.y };
  }
  function muzzleOfTail(id, b) {
    let ids = b && b.equip ? b.equip.map(function (q) { return q.id; }) : [];
    if (ids.indexOf(id) < 0) ids = [id];
    return C.gearLayout(ids)[ids.indexOf(id)].muzzle;
  }
  function bossAlive(b) { return !!(b.boss && !b.boss.dead); }
  function bossHittable(b) { return !!(b.boss && !b.boss.dead && b.boss.exposed !== false); }
  function slowMul(b) { return b.slow && b.slow.t > 0 ? b.slow.mul : 1; }

  function segRect(x0, y0, x1, y1, r) {
    let tmin = 0, tmax = 1;
    const dx = x1 - x0, dy = y1 - y0;
    if (Math.abs(dx) < 1e-9) { if (x0 < r.x0 || x0 > r.x1) return -1; }
    else {
      let t1 = (r.x0 - x0) / dx, t2 = (r.x1 - x0) / dx;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
    if (Math.abs(dy) < 1e-9) { if (y0 < r.y0 || y0 > r.y1) return -1; }
    else {
      let t1 = (r.y0 - y0) / dy, t2 = (r.y1 - y0) / dy;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
    return tmin;
  }

  function step(b, input, dt) {
    b.events = [];
    if (b.result) return b;
    input = input || {};
    dt = Math.min(Math.max(dt, 0), 0.05);
    b.time += dt;
    for (const k of ['rateT', 'magCd', 'safeT']) if (b.perk[k] > 0) b.perk[k] = Math.max(0, b.perk[k] - dt);
    if (b.boss && !b.boss.announced) {
      b.boss.announced = true;
      b.events.push({ t: 'bossSpawn', boss: b.boss.type, x: b.boss.x, y: b.boss.y, hp: b.boss.hp });
    }
    updateSlow(b, dt);
    regenWall(b, dt);
    updateTrip(b, dt);
    spawnDue(b);
    updateHero(b, input, dt);
    if (b.on.tick) for (const f of b.on.tick) f(b, dt);
    const skillFrom = b.events.length;
    SKILL.step(b, input, dt);
    DG.hear(b, skillFrom);   // 굴착 기계: 섬광탄·큰 폭탄 따위가 약점에 미치는 것
    { const s0 = b.stats.dmg.hero; RAID.hear(b, skillFrom); b.stats.skill.dmg += b.stats.dmg.hero - s0; }   // 약탈단 열차: 스킬이 부위와 표식에 미치는 것(피해는 스킬 몫)
    updateEquip(b, dt);
    updateComps(b, dt);
    updateBullets(b, dt);

    updateEnemies(b, dt);
    updateBoss(b, dt);
    MARK.step(b, dt, dt * slowMul(b));
    updateMines(b, dt);
    updateStatus(b, dt);
    updatePuddles(b, dt);
    updateWhirlOut(b, dt);
    trackSpeed(b, dt);
    updateShells(b, dt);
    updateBombs(b, dt);
    updateLobs(b, dt);
    updateGusts(b, dt);
    cleanup(b);
    if (!b.trip.arrived) {
      const n = b.enemies.length;
      b.aliveSum += n; b.aliveN += 1; if (n > b.aliveMax) b.aliveMax = n;
    }
    if (b.trip.arrived) b.trip.arriveT += dt;
    const j = C.judgeDay({ wallHp: b.wall.hp, tripFrac: b.trip.frac, bossAlive: !!b.bossPending || bossAlive(b), arriveT: b.trip.arriveT });
    if (j) { b.result = j; b.events.push({ t: j }); }
    return b;
  }

  function updateTrip(b, dt) {
    const T = b.trip, TP = D.TRIP;
    if (T.arrived) return;
    if (b.bossPending && !b.boss && T.t >= TP.bossAppearFrac * T.sec) appearBoss(b);
    const bossOn = !!b.bossPending || bossAlive(b);
    const cap = bossOn ? TP.bossStopFrac * T.sec : T.sec;
    b.drag = 1 - dragMul(b);   // the screen shows it beside the train
    T.t = Math.min(T.t + dt * trainMul(b), cap);
    T.blocked = bossOn && T.t >= cap - 1e-9;
    T.frac = Math.min(1, T.t / T.sec);
    if (!(b.bossDay && b.bossKilled)) for (const w of b.waves) {
      if (!b.waveWarned[w.i] && T.t >= w.start - D.WAVES.warnSec) { b.waveWarned[w.i] = true; b.events.push({ t: 'waveWarn', wave: w.i }); }
      if (!b.waveStarted[w.i] && T.t >= w.start) { b.waveStarted[w.i] = true; b.events.push({ t: 'waveStart', wave: w.i }); }
    }
    b.clearT = !bossOn && allCleared(b) ? b.clearT + dt : 0;
    if (!bossOn && (T.t >= T.sec - 1e-9 || b.clearT >= TP.clearSec)) {
      T.fromFrac = T.frac;   // the route bar glides from here to the station (drawing only)
      const wh = C.whirl(b);   // 도착 직전에 서 있던 모래 회오리(아래에서 뒤로 흘려 끈다)
      b.whirlOut = wh ? { x: wh.x, k: wh.k, t: 0, dx: 0 } : null;
      for (const p of b.puddles) if (!p.dead) p.t = Math.min(p.t, 0.49);   // 바닥 기름 불도 두고 간다: 뿌리기가 끝난 것처럼 흘러가며 꺼진다
      T.arrived = true; T.frac = 1; T.arriveT = 0; T.blocked = false;
      b.events.push({ t: 'arrive' });
      for (const e of b.enemies) {
        if (e.dead) continue;
        e.dead = true; e.fellAway = true;
        b.fellAway += 1;
        const c = centerOf(e);
        b.events.push({ t: 'fellAway', id: e.id, x: c.x, y: c.y, type: e.type });
      }
      b.spawnIdx = b.total;
      b.booms = [];
      b.bombs.forEach(function (x) { x.dead = true; });
      b.shells = [];
      b.lobs = []; b.gusts = [];
      MARK.clear(b); SKILL.clear(b);
    }
  }

  function updateSlow(b, dt) {
    if (b.slow.t > 0) {
      b.stats.help.slow += Math.min(dt, b.slow.t) * b.enemies.length;   // enemy-seconds spent slowed
      b.slow.t = Math.max(0, b.slow.t - dt);
      if (b.slow.t === 0) { b.slow.mul = 1; b.events.push({ t: 'hornOff' }); }
    }
  }
  function regenWall(b, dt) {
    if (b.regen > 0 && b.wall.hp > 0 && b.wall.hp < b.wall.max) {
      const was = b.wall.hp;
      b.wall.hp = Math.min(b.wall.max, b.wall.hp + b.regen * dt); b.stats.help.repair += b.wall.hp - was;
    }
    if (b.fenceRegen > 0) {   // v0.10: barrier plates too, the most damaged one only (a broken plate is gone for good)
      let l = null;
      for (const x of b.fence.layers) if (x.hp > 0 && x.hp < x.max && (!l || x.hp / x.max < l.hp / l.max)) l = x;
      if (l) { const was = l.hp; l.hp = Math.min(l.max, l.hp + b.fenceRegen * dt); b.stats.help.repair += l.hp - was; }
    }
  }

  function spawnTime(b, s) { return s.t * b.tune.spawnGapMul; }
  function schedT(b) { return b.trip.t / (b.tune.spawnGapMul || 1); }
  function resting(b) {   // the breathing gap before the next wave: nothing new comes
    const r = b.rests;
    if (!r) return false;
    const u = schedT(b);
    for (let i = 0; i < r.length; i++) if (u >= r[i][0] && u < r[i][1]) return true;
    return false;
  }
  function lastSent(b) {   // the day's last push is out: no more refills or new callers
    return b.bossDay ? b.bossKilled : typeof b.endAt === 'number' && schedT(b) >= b.endAt;
  }
  function quiet(b) { return resting(b) || lastSent(b); }
  function beatOf(b) {
    const l = b.beats;
    if (!l) return null;
    const u = schedT(b);
    for (const x of l) if (u < x.to) return x.id;
    return l[l.length - 1].id;
  }
  function allCleared(b) {
    if (b.practice || b.spawnIdx < b.total || b.held.length || !lastSent(b)) return false;
    if (b.bossKilled && b.boss) {
      const fall = b.boss.type === 'raid' ? D.RAIDTRAIN.fallSec : b.boss.type === 'digger' ? D.TRIP.diggerFallSec : 0;
      if (b.time - b.boss.diedAt < fall - D.TRIP.arriveSlowSec - D.TRIP.clearSec) return false;
    }
    for (const e of b.enemies) if (!e.dead && e.mode !== 'leave') return false;
    return !b.shells.length && !b.bombs.length && !b.lobs.length;
  }
  function aliveNow(b) {
    let n = 0;
    for (const e of b.enemies) if (!e.dead) n++;
    return n;
  }
  function skipPulled(b) {
    while (b.spawnIdx < b.total && b.pulled[b.spawnIdx]) { b.spawnIdx++; b.pulledAhead--; }
  }
  function lateMul(day) {          // the step-up of the later days (D.DIFF.hpLate); an elite is held at D.DIFF.hpLateElite
    let late = 1;
    for (const k of D.DIFF.hpLate || []) if (day >= k[0]) late = k[1];
    return late;
  }
  function hpAllFor(day, boss) {   // boss: without the step-up of the later days
    const e = D.DIFF.hpEarly;
    if (e && day <= e.to) return e.mul;
    return D.DIFF.hpAll * (boss ? 1 : lateMul(day));
  }
  function floorFor(day, mul, day1) {   // day1: the difficulty's own day-1 floor (left out = the table's)
    const f = D.SWARM.floor, d1 = day1 || f.day1;
    const v = day <= 10 ? d1 + (f.day10 - d1) * (Math.max(1, day) - 1) / 9
            : day <= 20 ? f.day10 + (f.day20 - f.day10) * (day - 10) / 10 : f.day20;
    const late = f.lateFrom && day >= f.lateFrom ? f.lateMul : 1;
    return Math.round(v * late * (typeof mul === 'number' ? mul : 1));
  }
  function dripFor(day) {
    const f = D.SWARM.floor;
    return f.drip1 + (f.drip20 - f.drip1) * (Math.min(Math.max(day, 1), 20) - 1) / 19;
  }
  function nextPullable(b) {
    for (let j = Math.max(b.spawnIdx, b.pullScan); j < b.total; j++) {
      if (b.pulled[j] || b.spawns[j].lead != null) continue;   // an escort keeps its place behind its guard
      const w = b.spawns[j].wave;
      if (w < 0 || b.waveStarted[w]) {
        const def = D.ENEMIES[b.spawns[j].type];
        if (def.kind === 'ground' && def.role === 'swarm' && def.speed >= D.SWARM.floor.minSpeed) return j;
      }
    }
    return -1;
  }
  function spawnBonus(b, type) {
    const row = Math.floor(b.bonusRng() * F.rowY.length);
    const en = spawnEnemy(b, { seq: 2000 + b.bonus, type: type || (D.ZONES[b.zone] || D.ZONES.home).filler, alt: 0, hoverX: 0, row: row });
    en.bonus = true;
    b.bonus += 1;
    return en;
  }
  function spawnDue(b) {
    if (b.trip.arrived) return;
    const cap = tuneNum(b, 'aliveCap');
    let alive = -1;
    skipPulled(b);
    if (DG.isDigger(b) || RAID.isRaid(b)) {   // 굴착 기계·약탈단 열차가 있는 동안은 정해진 떼가 오지 않는다(밀려서 쌓이지도 않게 지나간 것으로 친다). 숨 돌릴 때만 digger.js, 작은 떼만 raidtrain.js 가 부른다
      while (b.spawnIdx < b.total && spawnTime(b, b.spawns[b.spawnIdx]) <= b.trip.t) { b.spawnIdx++; skipPulled(b); }
      return;
    }
    if (resting(b)) return;   // whoever is due waits for the next wave
    while (b.spawnIdx < b.total && spawnTime(b, b.spawns[b.spawnIdx]) <= b.trip.t) {
      if (alive < 0) alive = aliveNow(b);
      if (alive >= cap) break;
      const s = b.spawns[b.spawnIdx];
      if (b.heavy && s.type === b.heavy.type) {   // it waits its turn; it already counts as having appeared (kill share)
        b.held.push(Object.assign({ counted: true }, s));
        b.spawnedValue += C.killValueOf(s.type) * b.heavy.share;
      } else { spawnEnemy(b, s); alive++; }
      b.spawnIdx++;
      skipPulled(b);
    }
    spawnHeld(b);
    if (lastSent(b)) return;   // after the last wave the field is only cleared, never refilled
    const beat = beatOf(b);   // the floor is low while the day warms up or catches its breath, a little higher in the final push
    const FL = D.SWARM.floor, fl = floorFor(b.day, (b.tune.floorMul === undefined ? D.TUNE_DEFAULT.floorMul : b.tune.floorMul) * (b.countMul || 1) * (beat ? D.WAVES.beats[beat].floor : 1), b.floor1);
    if (fl > 0 && b.trip.t >= FL.from) {
      if (alive < 0) alive = aliveNow(b);
      let near = 0;
      for (const e of b.enemies) {
        if (e.dead || e.mode === 'leave') continue;
        const sp = D.ENEMIES[e.type].speed, edge = e.x - e.w / 2;
        if (edge < FL.zoneX || (sp >= FL.minSpeed && edge < FL.zoneX + sp * FL.lead)) near++;
      }
      const lim = Math.min(cap, Math.ceil(fl * FL.maxMul));
      if (alive < lim && b.trip.t >= b.nextPull) {
        const j = nextPullable(b);
        let made = false;
        if (j >= 0) {
          spawnEnemy(b, b.spawns[j]);
          b.pulled[j] = 1;
          if (j === b.spawnIdx) { b.spawnIdx++; skipPulled(b); } else b.pulledAhead++;
          made = true;
        } else if (b.trip.t <= b.bonusEnd) { spawnBonus(b); made = true; }
        if (made) b.nextPull = b.trip.t + (near < fl ? FL.gap : dripFor(b.day));
      }
    }
  }
  function spawnHeld(b) {
    const H = b.heavy;
    if (!H || !b.held.length || b.trip.t < b.heldNext) return;
    let n = 0;
    for (const e of b.enemies) if (!e.dead && e.type === H.type) n++;
    if (n >= H.cap) return;
    spawnEnemy(b, b.held.shift());
    b.heldNext = b.trip.t + H.gap;
  }
  function openingX(b, e) {
    const FL = D.SWARM.floor, mul = b.tune.floorMul === undefined ? D.TUNE_DEFAULT.floorMul : b.tune.floorMul;
    if (!(FL.warm > 0) || floorFor(b.day, mul * (b.countMul || 1), b.floor1) <= 0 || b.trip.t >= FL.warm) return F.spawnX;
    return Math.max(FL.warmMinX, F.spawnX - e.speed * (FL.warm - b.trip.t));
  }
  function runMul(day) {
    let m = F.runIn.mul;
    for (const r of F.runIn.days || []) if (day >= r[0]) m = r[1];
    return m;
  }
  function runsIn(b, def, elite, s) {
    if (!F.runIn || !(runMul(b.day) > 1) || (b.bossDay && !F.runIn.bossDays) || def.kind !== 'ground' || elite || def.big || def.ranged || def.leap || def.pounce || def.boom || def.speedVar || def.file) return false;   // 01-02 rat, dog, ant, patrol keep their own pace
    if (s.lead == null) return true;
    const g = b.enemies.find(function (o) { return o.seq === s.lead && !o.dead; });
    return !g || !!g.runIn;
  }
  function runSpeed(b, e, v, stopX) {
    const R = F.runIn;
    let end = Math.max(R.toX, stopX + R.gap);
    for (const br of b.barricades) if (!br.dead && br.x < e.x) end = Math.max(end, br.x + br.w / 2 + reachOf(e) + R.gap);
    const t = Math.max(0, Math.min(1, (e.x - end) / R.ease)), k = t * t * (3 - 2 * t);
    e.runK = k;                                    // how much of the run is left (the drawing quickens the steps with it)
    if (k === 0) e.runIn = false;                  // a knock back later does not start it again
    const lamp = D.ENEMIES[e.type].role === 'swarm' && b.lampM || 1, own = v / lamp;   // the cap is on the unlit speed, or a lit lamp would be lost in it
    return v * (1 + Math.max(0, Math.min(runMul(b.day) - 1, R.max / own - 1)) * k);
  }
  function spawnEnemy(b, s) {
    const e = D.ENEMIES[s.type];
    const elite = !!s.elite;
    const sc = elite ? (s.scale || D.ELITE.scale) : 1;
    const hpm = e.role === 'swarm' ? b.hpMulSwarm : b.hpMulTough;
    const heavy = b.heavy && s.type === b.heavy.type ? b.heavy : null;
    const late = lateMul(b.day), cap = elite && D.DIFF.hpLateElite && late > D.DIFF.hpLateElite ? D.DIFF.hpLateElite / late : 1;
    const hp = Math.max(1, Math.round(e.hp * hpm * cap * b.tune.enemyHpMul * (elite ? D.ELITE.hpMul * (s.hpx || 1) : 1) * (heavy ? heavy.share * heavy.hp : 1)));
    const row = e.kind === 'ground' ? (typeof s.row === 'number' ? s.row : Math.floor(b.rng() * F.rowY.length)) : null;
    const en = {
      id: b.nextId++, seq: s.seq, type: s.type, kind: e.kind, row: row, role: e.role || 'tough',
      x: openingX(b, s.lead != null ? { speed: Math.min(e.speed, D.ENEMIES[s.leadType].speed) } : e), y: e.kind === 'air' ? s.alt : F.rowY[row], w: Math.round(e.w * sc), h: Math.round(e.h * sc),
      hp: hp, maxHp: hp, flash: 0, kb: 0, vx: 0, vy: 0,
      mode: e.kind === 'air' ? 'approach' : 'walk', atkT: 0.3,
      alt: s.alt, hoverX: s.hoverX, bombT: e.firstBomb, bombsLeft: e.bombs, bob: b.rng() * 6.283, dead: false,
      elite: elite, scale: sc, burn: null, mark: null,
      st: e.kind === 'ground' ? 'walk' : null, clingT: 0, climbWait: false, deckPush: false, tx: 0,
    };
    if (heavy) { en.stand = heavy.share; en.dmgMul = heavy.share * heavy.dmg; }
    if (e.glide) {   // 01-01 they come in a stream and hung in one lump: each one in turn takes the next flight height, a little behind or ahead
      const n = b.glideN++;
      if (heavy) {   // a heavy day: a place of its own, the first one nobody alive holds
        let k = 0;
        while (k < e.glide.slots.length - 1 && b.enemies.some(function (o) { return !o.dead && o.slot === k; })) k++;
        en.slot = k;
      } else { en.lane = n % e.glide.lanes.length; en.x += (n % 3) * e.glide.stagger; }
      en.y = skyY(b, e, heavy ? e.glide.slots[en.slot][2] : e.glide.lanes[en.lane]); en.mode = 'approach';
    }
    if (e.burrow) { en.under = true; en.h = e.burrow.moundH; en.riseT = 0; }
    if (elite && e.big && b.markOn) {
      en.intro = D.ELITE.introSec; en.guard = true; b.eliteBand = true;
      if (D.ELITE.alt[s.type]) en.slamNext = false;   // 등장 뒤 첫 공격은 두 번째 공격
      en.introTo = Math.min(en.x, D.SCREEN.W - en.w / 2 - D.ELITE.introGap
        - (b.markMinR > 0 ? D.ELITE.phoneGap[s.type] || 0 : 0));   // phone: the leg/mound mark stays clear of the buttons
      en.introV = (en.x - en.introTo) / D.ELITE.introIn;
    }
    if (e.stone) en.stone = en.id % e.stone.every === 0;   // this crow carries a stone instead of pecking
    if (s.lead != null) en.lead = s.lead;                  // it walks behind a guard (core.js escorts)
    if (runsIn(b, e, elite, s)) en.runIn = true;           // it runs in from the edge (F.runIn)
    if (e.speedVar) en.spdMul = 1 + (b.rng() * 2 - 1) * e.speedVar;   // 01-02 rats: each one its own speed
    if (e.scatter) en.x += b.rng() * e.scatter;
    if (e.file && s.unit != null && s.lead == null && !elite) {   // 01-02 ants, patrols: in right behind the one before
      const files = b.files || (b.files = {}), prev = files[s.unit];
      if (prev && !prev.dead && prev.st === 'walk' && !prev.pat) en.x = Math.max(en.x, prev.x + e.file.px);
      files[s.unit] = en;
    }
    if (e.squad) en.squad = s.unit != null ? s.unit : 'one' + en.id;
    b.enemies.push(en);
    if (!s.counted) b.spawnedValue += C.killValueOf(s.type) * (en.stand || 1);
    if (elite) b.events.push({ t: 'eliteSpawn', id: en.id, type: en.type, x: en.x, y: en.y, intro: en.intro || 0 });
    return en;
  }

  function startReload(b, g) {
    const h = b.hero;
    if (h.reloadT > 0) return;
    h.reloadT = g.reload; h.reloadTotal = g.reload;
    b.events.push({ t: 'reload', who: 'hero' });
    if (b.gunKit.reload) b.gunKit.reload(b, g);
    if (b.on.reload) for (const f of b.on.reload) f(b, g);
    if (C.hasCharm(b, 'windReload')) {
      const cw = D.CHARMS.windReload;
      let n = 0;
      for (const e of b.enemies) {
        if (e.dead || e.kind !== 'ground' || Math.abs(e.x - h.x) > cw.radius) continue;
        e.kb += cw.push; n++;
      }
      b.events.push({ t: 'windPush', x: h.x, y: heroFeetY() - 30, r: cw.radius, n: n });
    }
  }
  function updateHero(b, input, dt) {
    const h = b.hero;
    h.stunT = Math.max(0, h.stunT - dt);
    const r = heroRange(b);
    let nx = clamp(h.x + (input.moveX || 0) * heroSpeed(b) * dt, r.lo, r.hi);
    if (nx > h.x) {
      for (const e of b.enemies) {
        if (e.dead || e.st !== 'deck' || e.x <= h.x) continue;
        nx = Math.min(nx, Math.max(h.x, e.x - e.w / 2 - F.deckBodyGap));
      }
    }
    h.x = nx;
    if (typeof input.aimX === 'number') { h.aimX = input.aimX; h.aimY = input.aimY + C.windPush(b); }   // canyon wind pushes the aim; bullets fly straight
    const g = gunStats(b, h.gun);
    if (h.ammo[h.gun] > g.mag) h.ammo[h.gun] = g.mag;
    h.cd = Math.max(h.cd - dt, -dt);
    h.bloom = Math.max(0, h.bloom - g.bloomRecover * dt);
    h.recoil = Math.max(0, h.recoil - 60 * dt);

    if (h.reloadT > 0) {
      h.reloadT -= dt;
      if (h.reloadT <= 0) {
        h.reloadT = 0; h.ammo[h.gun] = g.mag; b.events.push({ t: 'reloadEnd', who: 'hero' });
        if (b.gunKit.reloaded) b.gunKit.reloaded(b, g);
        if (b.on.reloaded) for (const f of b.on.reloaded) f(b, g);
      }
    } else if ((input.reload && h.ammo[h.gun] < g.mag) || h.ammo[h.gun] <= 0) {
      startReload(b, g);
    }

    const K = b.gunKit;
    if (K.tick) K.tick(b, g, dt);
    const can = input.fire && h.reloadT <= 0 && h.stunT <= 0;
    if (can && K.hold && K.hold(b, g, dt)) { /* 누르고 있는 동안은 총이 직접 한다 */ }
    else if (can && h.cd <= 0 && h.ammo[h.gun] > 0) shootHero(b, g);
    if (h.trigger && !input.fire && K.release) K.release(b, g);
    h.trigger = !!input.fire;
  }
  function shootHero(b, g) {
    const h = b.hero;
    fireHero(b, g);
    h.cd += b.perk.rateT > 0 ? g.interval * (1 - D.STATS.bonus.rateCut) : g.interval;
    emptied(b, g);
  }
  function emptied(b, g) { if (b.hero.ammo[b.hero.gun] <= 0) { startReload(b, g); magCast(b); } }
  function spend(b, g, n) { const h = b.hero; h.ammo[h.gun] = Math.max(0, h.ammo[h.gun] - n); emptied(b, g); }
  function magCast(b) {
    const P = b.perk, n = b.equip.length;
    if (!P.mag || P.magCd > 0 || !n) return;
    for (let k = 0; k < n; k++) {
      const i = (P.magNext + k) % n, q = b.equip[i];
      if (q.interval === null || !castCard(b, q)) continue;
      P.magNext = (i + 1) % n;
      P.magCd = D.STATS.bonus.magCastGap;
      return;
    }
  }

  function shotOf(b, g) {
    const h = b.hero, arm = heroArm(b);
    const last = C.hasCharm(b, 'lastShot') && h.ammo[h.gun] === 1;
    const inc = C.hasCharm(b, 'incend') ? D.CHARMS.incend : null;
    const burning = !!(inc && inc.every > 0 && h.shots % inc.every === 0);
    const ammo = b.segBuff.ammo, fg = ammo === 'frag' ? D.AMMO.frag : null;
    return { x: arm.mx, y: arm.my, ang: arm.ang, dmg: g.dmg * (last ? D.CHARMS.lastShot.mul : 1), last: last,
             burning: burning, burn: burning ? { dps: inc.burn * b.tune.bulletDmgMul, t: inc.burnTime } : null,
             ammo: ammo, frag: fg ? { dmg: g.dmg * g.pellets * fg.frac, r: fg.r, push: 0, done: false } : null };
  }
  function makeBullet(b, g, s, a, over) {
    const h = b.hero;
    const crit = g.crit > 0 && b.rng() < g.crit;
    const bu = { x: s.x, y: s.y, px: s.x, py: s.y, vx: Math.cos(a) * g.speed, vy: Math.sin(a) * g.speed,
                 dmg: s.dmg * (crit ? g.critMul : 1), pierce: g.blast ? 0 : g.pierce, push: g.push, hits: [], owner: 'hero', gun: g.look || g.id, last: s.last,
                 crit: crit, burn: s.burn, closeBurn: g.closeBurn || null, chain: true, chainAdd: g.chainAdd || 0, boom: null, ammo: s.ammo, frag: s.frag, dead: false, kit: b.gunKit };
    if (over) Object.assign(bu, over);
    if (g.blast) {
      bu.shell = true;
      bu.boom = { dmg: bu.dmg, r: g.blast, push: g.push, done: false, hit: { burn: s.burn, ammo: s.ammo, crit: crit } };
    }
    b.bullets.push(bu);
    if (b.gunKit.bullet) b.gunKit.bullet(b, g, bu);
    for (const q of b.skills || []) {
      const f = q.def && q.def.share ? q.def.share(b, q) : null;
      if (f === null) continue;
      bu.skillShare = 1 - (1 - (bu.skillShare || 0)) * (1 - f);
      if (q.def.bossShot) bu.skillK = D.BOSS_SKILL.shot;
    }
    MARK.fire(b, bu, h.aimX, h.aimY);
    DG.fire(b, bu, h.aimX, h.aimY);
    RAID.fire(b, bu, h.aimX, h.aimY);
    return bu;
  }
  function fireHero(b, g) {
    const h = b.hero;
    const spread = g.spread + h.bloom;
    h.shots += 1;
    const s = shotOf(b, g);
    if (!(b.gunKit.shot && b.gunKit.shot(b, g, s))) {
      for (let i = 0; i < g.pellets; i++) {
        let off;
        if (g.pellets > 1) off = (-g.pelletSpread / 2 + g.pelletSpread * i / (g.pellets - 1)) + (b.rng() * 2 - 1) * spread * 0.5;
        else off = (b.rng() * 2 - 1) * spread;
        makeBullet(b, g, s, s.ang + off * DEG);
      }
    }
    h.ammo[h.gun] -= 1;
    h.bloom = Math.min(g.bloomMax, h.bloom + g.bloom);
    h.recoil = D.FEEL.recoilKick;
    b.events.push({ t: 'shot', who: 'hero', gun: g.look || g.id, x: s.x, y: s.y, a: s.ang, last: s.last, burning: s.burning });
  }

  function onScreen(b) {
    const out = [];
    for (const e of b.enemies) {
      if (e.dead || e.intro > 0 || e.mode === 'leave' || e.x - e.w / 2 >= D.SCREEN.W) continue;
      out.push(e);
    }
    if (bossHittable(b) && b.boss.x - b.boss.w / 2 < D.SCREEN.W) out.push(b.boss);
    return out;
  }
  function idOf(b, t) { return t === b.boss ? 'boss' : t.id; }
  function hurt(b, t, dmg, push, owner, x, y, fx) {
    if (t === b.boss) damageBoss(b, dmg, owner, x, y, fx);
    else damageEnemy(b, t, dmg, push, owner, x, y, fx);
  }
  function eqFire(b, q, x, y, tx, ty, extra) {
    q.flash = 0.18; q.casts += 1;
    b.stats.casts[q.id] = (b.stats.casts[q.id] || 0) + 1;
    const ev = { t: 'eqFire', slot: q.slot, id: q.id, lv: q.lv, x: x, y: y, tx: tx, ty: ty };
    if (extra) for (const k in extra) ev[k] = extra[k];
    b.events.push(ev);
    if (b.on.equip) for (const f of b.on.equip) f(b, q);
  }
  function updateEquip(b, dt) {
    const haste = (b.perk.reload && b.hero.reloadT > 0) ? 1 + D.STATS.bonus.equipHaste : 1;
    for (const q of b.equip) {
      q.flash = Math.max(0, q.flash - dt);
      const G = KIT.gears[q.id];
      if (G && G.tick) G.tick(b, q, dt);
      if (q.interval === null) { q.frac = 1; continue; }
      q.timer -= dt * haste;
      if (q.id === 'flame') steerFlame(b, q, dt);
      if (q.timer <= 0) {
        if (castCard(b, q)) q.timer += q.interval;   // fired: next cast one interval later
        else q.timer = 0;                             // nothing to do yet: stays ready
      }
      q.frac = q.interval > 0 ? clamp(1 - q.timer / q.interval, 0, 1) : 1;
    }
  }
  function castCard(b, q) {
    const m = muzzleOfTail(q.id, b);
    switch (q.id) {
      case 'grenade': case 'fuelcan': return castBlast(b, q, m);
      case 'mine': return castMine(b, q, m);
      case 'flame': return castFlame(b, q, m);

      case 'turret': return castTurret(b, q, m);
      case 'harpoonL': return castHarpoon(b, q, m);

      case 'marker': return castMarker(b, q, m);
      case 'horn': return castHorn(b, q, m);
      case 'barrier': return castBarrier(b, q, m);
      default: { const G = KIT.gears[q.id]; return !!(G && G.cast && G.cast(b, q)); }
    }
  }
  function nearestGround(b) {
    let t = null;
    for (const e of b.enemies) {
      if (e.dead || e.intro > 0 || e.kind !== 'ground' || e.st === 'deck' || e.x - e.w / 2 >= D.SCREEN.W) continue;
      if (!t || e.x < t.x) t = e;
    }
    return t;
  }
  function flightTime(x0, x) { return FX.lob.near + (FX.lob.far - FX.lob.near) * clamp((x - x0) / (D.SCREEN.W - x0), 0, 1); }
  function leadShift(t, sec) {
    let dx = (t.svx || 0) * sec;
    if (t.x > F.carRightX) dx = Math.max(dx, F.carRightX - t.x);
    return { dx: dx, dy: (t.svy || 0) * sec };
  }
  function throwLob(b, o) {
    o.id = b.nextMineId++; o.dur = o.t;
    b.lobs.push(o);
    b.events.push({ t: 'lob', id: o.id, kind: o.kind, x0: o.x0, y0: o.y0, x: o.x, y: o.y, dur: o.dur });
  }
  function land(b, l) {
    if (l.kind === 'barrier') {
      const yardN = b.fence.layers.filter(function (x) { return x.yard; }).length;
      b.fence.layers.splice(yardN, 0, { hp: l.hp, max: l.hp });
      b.events.push({ t: 'fenceUp', x: fenceX(b), y: fenceY(), hp: l.hp, layers: b.fence.layers.length });
    } else blast(b, l.x, l.y, l.r, l.dmg, l.kind, false, FX.blastPush);
  }
  function updateLobs(b, dt) {
    if (!b.lobs.length) return;
    const left = [];
    for (const l of b.lobs) {
      l.t -= dt;
      if (l.t > 1e-9) { left.push(l); continue; }
      l.t = 0;
      land(b, l);
    }
    b.lobs = left;
  }
  function trackSpeed(b, dt) {
    if (dt <= 0) return;
    const k = Math.min(1, dt * 8);
    for (const e of b.enemies) {
      if (e.lx !== undefined) {
        e.svx = (e.svx || 0) + ((e.x - e.lx) / dt - (e.svx || 0)) * k;
        e.svy = (e.svy || 0) + ((e.y - e.ly) / dt - (e.svy || 0)) * k;
      }
      e.lx = e.x; e.ly = e.y;
    }
  }
  function castBlast(b, q, m) {
    const ts = onScreen(b);
    if (!ts.length) return false;
    const radius = q.eff.radius;
    let bc = null, bn = -1, bsec = 0;
    for (const t of ts) {
      const now = centerOf(t);
      const sec = flightTime(m.x, now.x), s = leadShift(t, sec);
      const c = { x: now.x + s.dx, y: now.y + s.dy };
      let n = 0;
      for (const u of ts) {
        const r = rectOf(u), v = leadShift(u, sec);
        if (rectDist({ x0: r.x0 + v.dx, x1: r.x1 + v.dx, y0: r.y0 + v.dy, y1: r.y1 + v.dy }, c.x, c.y) <= radius) n++;
      }
      if (n > bn || (n === bn && c.x < bc.x)) { bn = n; bc = c; bsec = sec; }
    }
    eqFire(b, q, m.x, m.y, bc.x, bc.y, { n: bn, r: radius, fly: bsec });
    throwLob(b, { kind: q.id, t: bsec, x0: m.x, y0: m.y, x: bc.x, y: bc.y, r: radius, dmg: q.eff.dmg * b.tune.bulletDmgMul });
    return true;
  }
  function blast(b, x, y, r, dmg, src, groundOnly, push) {
    b.events.push({ t: 'explosion', x: x, y: y, r: r, dmg: dmg, src: src });
    const owner = 'eq:' + src;
    for (const e of b.enemies) {
      if (e.dead) continue;
      if (groundOnly) { if (e.kind !== 'ground' || e.st === 'deck' || Math.abs(e.x - x) > r) continue; }
      else if (rectDist(rectOf(e), x, y) > r) continue;
      const c = centerOf(e);
      damageEnemy(b, e, dmg, push, owner, c.x, c.y, null);
    }
    if (!groundOnly && bossHittable(b) && rectDist(rectOf(b.boss), x, y) <= r) damageBoss(b, dmg, owner, x, y, null);
  }
  function groundTarget(b) {
    const G = D.GROUND, t = b.trip;
    if (t && t.arrived) { const u = Math.max(0, Math.min(1, t.arriveT / D.TRIP.arriveSlowSec)); return 1 + (D.STOPFEEL.endK - 1) * (1 - (1 - u) * (1 - u)); }
    if (bossAlive(b)) return 1;   // 12-29: 보스전은 추격전이라 끝까지 최고 속도로 달린다 (이동 거리만 bossStopFrac 에서 멈춘다)
    return trainMul(b);
  }
  function updateGroundSpeed(b, dt) {
    const tg = groundTarget(b);
    b.gv += (tg - b.gv) * Math.min(1, D.GROUND.ease * dt);
    if (Math.abs(tg - b.gv) < 0.003) b.gv = tg;
  }
  function groundVxAt(b, k) { return D.GROUND.px * (D.GROUND.boost || 1) * b.gv * (k == null ? D.GROUND.laneK : k); }   // px/s the lane under the enemies slides backwards (to the right)
  function castMine(b, q, m) {
    if (b.towMines.filter(function (x) { return !x.dead; }).length >= q.eff.max) return false;
    let near = null;
    for (const e of b.enemies) {
      if (e.dead || e.intro > 0 || e.kind !== 'ground' || e.st === 'deck') continue;
      if (e.x - F.carRightX > FX.mineRange) continue;
      if (!near || e.x < near.x) near = e;
    }
    if (bossOnGround(b) && b.boss.x - b.boss.w / 2 - F.carRightX <= FX.mineRange && (!near || b.boss.x < near.x)) near = b.boss;
    if (!near) return false;
    const fly = flightTime(m.x, near.x);
    const carry = groundVxAt(b) * (FX.mineArm + fly);   // the way it drifts while arming: land that much further toward the enemy
    const lx = Math.max(F.carRightX + FX.mineMinDx, Math.min(F.carRightX + FX.mineRange, near.x - near.w / 2 - FX.mineLead - carry));
    const mine = { id: b.nextMineId++, x: lx, y: F.groundY, age: -fly, fly: fly, arm: FX.mineArm, dead: false,
                   dmg: q.eff.dmg * b.tune.bulletDmgMul, radius: q.eff.radius };
    b.towMines.push(mine);
    eqFire(b, q, m.x, m.y, mine.x, mine.y);
    b.events.push({ t: 'mineDrop', id: mine.id, x: mine.x, y: mine.y });
    return true;
  }
  function updateMines(b, dt) {
    updateGroundSpeed(b, dt);
    const vx = groundVxAt(b);
    for (const mi of b.towMines) {
      if (mi.dead) continue;
      const x0 = mi.x;
      mi.x += vx * dt;
      mi.age += dt;
      if (mi.x > D.SCREEN.W + 40) { mi.dead = true; continue; }   // off the screen: gone, no blast
      if (mi.age < mi.arm) continue;
      const lo = x0, hi = mi.x;   // this step's sweep
      for (const e of b.enemies) {
        if (e.dead || e.kind !== 'ground' || e.st === 'deck') continue;
        const r = e.w / 2 + FX.mineTrigger;
        if (e.x + r >= lo && e.x - r <= hi) {
          mi.dead = true;
          b.events.push({ t: 'mineBlast', id: mi.id, x: mi.x, y: mi.y, r: mi.radius, dmg: mi.dmg });
          blast(b, mi.x, mi.y, mi.radius, mi.dmg, 'mine', true, FX.minePush);
          break;
        }
      }
      if (!mi.dead && bossOnGround(b) && b.boss.x + b.boss.w / 2 + FX.mineTrigger >= lo && b.boss.x - b.boss.w / 2 - FX.mineTrigger <= hi) {
        mi.dead = true;
        b.events.push({ t: 'mineBlast', id: mi.id, x: mi.x, y: mi.y, r: mi.radius, dmg: mi.dmg });
        blast(b, mi.x, mi.y, mi.radius, mi.dmg, 'mine', true, FX.minePush);
        damageBoss(b, mi.dmg, 'eq:mine', mi.x, mi.y, null);
      }
    }
  }
  function bossOnGround(b) { return bossHittable(b) && b.boss.type !== 'raid'; }
  function steerFlame(b, q, dt) {
    const m = muzzleOfTail(q.id, b), R = q.eff.range;
    let cur = null, near = null, nd = Infinity;
    for (const t of onScreen(b)) {
      const d = rectDist(rectOf(t), m.x, m.y);
      if (d > R) continue;
      if (t === q.aimT) cur = t;
      if (d < nd) { nd = d; near = t; }
    }
    q.holdT = Math.max(0, (q.holdT || 0) - dt);
    if (!cur || q.holdT <= 0) {
      if (near && near !== cur) q.holdT = FX.flameHold;
      cur = near;
    }
    q.aimT = cur;
    if (!cur) return;
    const c = centerOf(cur), tar = Math.max(-FX.flameUpMax * DEG, Math.atan2(c.y - m.y, c.x - m.x));
    q.aimA = q.aimA == null ? tar : C.turnToward(q.aimA, tar, FX.flameTurn, dt);   // the very first pick is taken as it is
  }
  function castFlame(b, q, m) {
    const R = q.eff.range;
    const a = q.aimA || 0;
    const half = FX.flameHalfAngle * DEG;
    const dmg = q.eff.dmg * b.tune.bulletDmgMul;
    const burn = { dps: q.eff.burn * b.tune.bulletDmgMul, t: q.eff.burnTime };
    const hits = [];
    let near = null, nd = Infinity;
    for (const t of onScreen(b)) {
      const d = rectDist(rectOf(t), m.x, m.y);
      if (d > R) continue;
      const c = centerOf(t);
      let da = Math.abs(Math.atan2(c.y - m.y, c.x - m.x) - a);
      if (da > Math.PI) da = 2 * Math.PI - da;
      if (da > half && d > 24) continue;
      hits.push({ t: t, c: c });
      if (d < nd) { nd = d; near = c; }
    }
    if (!hits.length) return false;   // nothing in front of the nozzle yet: stay ready while it turns
    const n = hits.length;
    for (const h of hits) hurt(b, h.t, dmg, 0, 'eq:flame', h.c.x, h.c.y, { burn: burn });
    if (q.lv >= 2 && b.time >= (q.floorAt || 0) && nearestGround(b)) { q.floorAt = b.time + FX.floorFireEvery; floorFire(b, q); }
    eqFire(b, q, m.x, m.y, near.x, near.y, { range: R, aim: a });
    b.events.push({ t: 'flame', x: m.x, y: m.y, a: a, range: R, half: half, n: n });
    return true;
  }
  function floorFire(b, q) {
    const x = F.carRightX + FX.oilDx;
    let p = null;
    for (const o of b.puddles) if (!o.dead) { p = o; break; }
    const fresh = !p;
    if (fresh) { p = { id: b.nextMineId++, x: x, half: FX.oilStripHalf, lit: true, dead: false }; b.puddles.push(p); }
    const ff = FX.floorFire[Math.min(3, q.lv)];
    p.t = p.dur = ff.dur;
    p.drift = 0;   // 다시 뿌리면 뒤끝 아래의 줄로 돌아온다
    p.burn = ff.dps * b.tune.bulletDmgMul;
    b.events.push({ t: 'oilDrop', id: p.id, x: x, w: p.half * 2, dur: p.dur, refresh: !fresh });
    if (fresh) b.events.push({ t: 'oilIgnite', id: p.id, x: x, w: p.half * 2 });
  }
  function updatePuddles(b, dt) {
    for (const p of b.puddles) {
      if (p.dead) continue;
      p.t -= dt;
      if (p.t < 0.5) p.drift = (p.drift || 0) + groundVxAt(b) * Math.min(dt, 0.5 - p.t);
      for (const e of b.enemies) {
        if (e.dead || e.kind !== 'ground' || e.st === 'deck') continue;
        if (Math.abs(e.x - p.x - (p.drift || 0)) <= p.half + e.w / 2) { b.stats.help.floor += dt; igniteTarget(b, e, p.burn, FX.oilIgniteT, false); }
      }
      if (bossOnGround(b) && Math.abs(b.boss.x - p.x - (p.drift || 0)) <= p.half + b.boss.w / 2) { b.stats.help.floor += dt; igniteTarget(b, b.boss, p.burn, FX.oilIgniteT, false); }
      if (p.t <= 0) { p.dead = true; b.events.push({ t: 'oilEnd', id: p.id, x: p.x }); }
    }
  }
  function updateWhirlOut(b, dt) {
    const o = b.whirlOut;
    if (!o) return;
    o.t += dt; o.dx += groundVxAt(b) * dt;
    if (o.t >= D.WEATHER.whirl.out) b.whirlOut = null;
  }
  function castTurret(b, q, m) {
    let best = null, bd = Infinity, bair = false;
    for (const t of onScreen(b)) {
      const c = centerOf(t);
      const d = Math.hypot(c.x - m.x, c.y - m.y);
      const air = t !== b.boss && t.kind !== 'ground';
      if ((air && !bair) || (air === bair && d < bd)) { bd = d; best = t; bair = air; }
    }
    if (!best) return false;
    const c = centerOf(best);
    const sp = FX.turretSpeed;
    const lead = bd / sp;
    const a = Math.atan2(c.y + (best.vy || 0) * lead - m.y, c.x + (best.vx || 0) * lead - m.x);
    b.bullets.push({ x: m.x, y: m.y, px: m.x, py: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                     dmg: q.eff.dmg * b.tune.bulletDmgMul, pierce: q.eff.pierce, push: 2, hits: [],
                     owner: 'eq:turret', chain: true, dead: false });
    eqFire(b, q, m.x, m.y, c.x, c.y);
    return true;
  }
  function castHarpoon(b, q, m) {
    let best = null;
    for (const t of onScreen(b)) {
      if (centerOf(t).x <= F.carRightX) continue;
      if (!best || t.hp > best.hp || (t.hp === best.hp && t.x < best.x)) best = t;
    }
    if (!best) return false;
    const now = centerOf(best), sp = FX.harpoonSpeed;
    const sec = Math.hypot(now.x - m.x, now.y - m.y) / sp, s = leadShift(best, sec);
    const c = { x: now.x + s.dx, y: now.y + s.dy };
    const dx = Math.max(8, c.x - m.x), len = Math.hypot(dx, c.y - m.y);
    b.bullets.push({ x: m.x, y: m.y, px: m.x, py: m.y, vx: dx / len * sp, vy: (c.y - m.y) / len * sp,
                     dmg: q.eff.dmg * b.tune.bulletDmgMul, pierce: q.eff.pierce, push: 4, hits: [],
                     owner: 'eq:harpoonL', harpoon: true, target: best, hold: q.eff.hold || 0, dead: false });
    eqFire(b, q, m.x, m.y, c.x, c.y, { target: idOf(b, best) });
    return true;
  }
  function castMarker(b, q, m) {
    let best = null;
    for (const t of onScreen(b)) {
      const marked = !!(t.mark && t.mark.t > 0);
      const bm = !!(best && best.mark && best.mark.t > 0);
      if (!best || (bm && !marked) || (bm === marked && (t.hp > best.hp || (t.hp === best.hp && t.x < best.x)))) best = t;
    }
    if (!best) return false;
    best.mark = { t: q.eff.dur, v: q.eff.mark };
    const c = centerOf(best);
    eqFire(b, q, m.x, m.y, c.x, c.y);
    b.events.push({ t: 'mark', id: idOf(b, best), x: c.x, y: c.y, dur: q.eff.dur, v: q.eff.mark });
    return true;
  }
  function castHorn(b, q, m) {
    if (!onScreen(b).length) return false;
    b.slow.t = q.eff.dur; b.slow.mul = 1 - q.eff.slow;
    b.gusts.push({ x0: m.x, x: m.x, y: m.y, push: q.eff.push || 0, hit: [] });
    eqFire(b, q, m.x, m.y, m.x + 200, m.y);
    b.events.push({ t: 'hornOn', dur: q.eff.dur, slow: q.eff.slow });
    return true;
  }
  function updateGusts(b, dt) {
    if (!b.gusts.length) return;
    for (const g of b.gusts) {
      g.x += FX.hornWaveSpeed * dt;
      for (const e of b.enemies) {
        if (e.dead || e.st === 'deck' || e.x - e.w / 2 > g.x || g.hit.indexOf(e.id) >= 0) continue;
        g.hit.push(e.id);
        b.stats.help.push += 1;
        e.kb = (e.kb || 0) + g.push * (e.type === 'beetle' ? D.ENEMIES.beetle.pushMul : 1);   // bosses are not in b.enemies
      }
    }
    b.gusts = b.gusts.filter(function (g) { return g.x < D.SCREEN.W + 100; });
  }
  function fenceStepOf(n) { return n <= 1 ? 0 : Math.min(FX.fenceStep, FX.fenceSpread / (n - 1)); }
  function fenceGapOf(n) { return n <= 0 ? 0 : FX.fenceGap + fenceStepOf(n) * (n - 1); }   // outer face of the stack, px behind carRightX
  function fenceX(b) { return F.carRightX + fenceGapOf(b ? b.fence.layers.length : 1); }
  function fenceY() { return F.deckY + 2; }   // plate centre
  function castBarrier(b, q, m) {
    const flying = b.lobs.filter(function (l) { return l.kind === 'barrier'; }).length;
    if (b.fence.layers.filter(function (l) { return !l.yard; }).length + flying >= q.eff.max) return false;
    const x = F.carRightX + fenceGapOf(b.fence.layers.length + flying + 1), sec = flightTime(m.x, x);
    eqFire(b, q, m.x, m.y, x, fenceY(), { fly: sec });
    throwLob(b, { kind: 'barrier', t: sec, x0: m.x, y0: m.y, x: x, y: fenceY(), hp: q.eff.hp });
    return true;
  }
  function updateBooms(b, dt) {
    if (!b.booms || !b.booms.length) return;
    const due = [];
    b.booms = b.booms.filter(function (m) { m.t -= dt; if (m.t > 0) return true; due.push(m); return false; });
    for (const m of due) {
      b.events.push({ t: 'explosion', x: m.x, y: m.y, r: m.r, dmg: m.dmg, src: 'cart' });
      for (const e of b.enemies) {
        if (e.dead || e.x + e.w / 2 > D.SCREEN.W || rectDist(rectOf(e), m.x, m.y) > m.r) continue;
        const c = centerOf(e);
        damageEnemy(b, e, e.elite && m.eliteMul !== undefined ? m.dmg * m.eliteMul : m.dmg, 1, m.owner, c.x, c.y, null);
      }
    }
  }
  function cartCrash(b, e, def, block) {
    const c = centerOf(e);
    e.dead = true;
    b.events.push({ t: 'crash', x: c.x, y: c.y, type: e.type, elite: !!e.elite, air: false, foot: e.y, h: e.h, st: e.st, row: e.row || 0, w: e.w, scale: e.scale });
    b.events.push({ t: 'explosion', x: e.x - e.w / 3, y: c.y, r: 60, dmg: def.wallDmg, src: 'cart' });
    if (block) {
      block.hp -= def.wallDmg; block.flash = 0.08;
      b.events.push({ t: 'barricadeHit', x: block.x, y: F.groundY - block.h / 2 });
      if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
    } else if (b.fence.layers.length > 0) hitFence(b, e, def);
    else hitWall(b, def.wallDmg, F.carRightX, F.groundY - e.h * 0.6, e.type);
  }
  function chainRect(e) {
    const r = D.ENEMIES[e.type].hook.rect;
    return { x0: e.x + r[0], x1: e.x + r[1], y0: e.y + r[2], y1: e.y + r[3] };
  }
  function damageChain(b, e, dmg, x, y) {
    e.chainHp -= dmg;
    b.events.push({ t: 'chainHit', id: e.id, x: x, y: y });
    if (e.chainHp <= 0) {
      e.hooked = false; e.atkT = D.ENEMIES[e.type].hook.rethrow;
      b.events.push({ t: 'unhook', id: e.id, x: x, y: y });
    }
  }
  function flashOn(o) { if (o.flashGap > 0) return; o.flash = D.FEEL.hitFlash; o.flashGap = D.FEEL.hitFlash + D.FEEL.hitFlashRest; }
  function hooked(b) { return b.enemies.some(function (e) { return !e.dead && e.hooked; }); }
  function dragMul(b) {
    let sum = 0, max = 0;
    const fence = b.fence.layers.length > 0;
    for (const e of b.enemies) {
      const d = !e.dead && D.ENEMIES[e.type].drag;
      if (d && (e.st === 'deck' || (e.st === 'cling' && !fence))) { sum += d.each; max = Math.max(max, d.max); }
    }
    return 1 - Math.min(sum, max);
  }
  function trainMul(b) { return (hooked(b) ? D.ENEMIES.hooktruck.hook.slow : 1) * dragMul(b); }
  function updateHook(b, e, def, edt, fence) {
    e.atkT -= edt;
    if (e.atkT > 0) return;
    e.atkT = def.hitInterval;
    if (e.hooked) {
      if (fence) hitFence(b, e, def);
      else hitWall(b, def.wallDmg * def.hook.tug, F.carRightX, F.groundY - e.h * 0.6, e.type);
      return;
    }
    e.hooked = true; e.chainHp = e.chainMax = Math.max(1, Math.round(e.maxHp * def.hook.chainHp));
    b.events.push({ t: 'hook', id: e.id, x: e.x - def.reach + 6, y: F.groundY - 99 });
    if (fence) hitFence(b, e, def);
    else hitWall(b, def.wallDmg, F.carRightX, F.groundY - e.h * 0.6, e.type);
  }
  function skyY(b, def, y) {
    const G = def.glide, bot = F.deckY + G.dy + 18, lo = b.skyMinY ? b.skyMinY + def.top + 4 : G.minY;
    return lo <= G.minY ? y : bot - (bot - y) * (bot - Math.min(lo, bot - 100)) / (bot - G.minY);
  }
  function updateGlider(b, e, def, spd, dt, edt) {
    const G = def.glide, fence = b.fence.layers.length > 0, slot = e.slot === undefined ? null : G.slots[e.slot];
    if (e.kb > 0) { const k = Math.min(e.kb, 320 * dt); pushRight(e, k); e.y = Math.max(skyY(b, def, G.minY), e.y - k * G.lift); e.kb -= k; }
    const ax = F.carRightX + (fence ? fenceGapOf(b.fence.layers.length) : 0) + reachOf(e) + (slot ? slot[0] : ((e.id + 3) % 4) * 7);
    const ay = skyY(b, def, slot ? slot[1] : F.deckY + G.dy + ((e.id % 3) - 1) * 18);
    if (e.mode === 'attack' && e.x > ax + 2) e.mode = 'approach';
    if (e.mode !== 'attack') {
      if (e.x > ax) e.x = Math.max(ax, e.x - spd * edt);
      const u = Math.max(0, Math.min(1, (e.x - ax) / G.run));
      const top = skyY(b, def, slot ? slot[2] : G.lanes[e.lane || 0]), want = ay + (top - ay) * u, d = want - e.y, step = 220 * edt;
      e.y += Math.abs(d) <= step ? d : (d > 0 ? step : -step);
      if (e.x <= ax && Math.abs(e.y - ay) < 6) { e.mode = 'attack'; e.atkT = 0.4; }
      return;
    }
    e.x = ax; e.y = ay;
    e.atkT -= edt;
    if (e.atkT <= 0) {
      e.atkT = def.hitInterval;
      const dmg = def.wallDmg * (e.dmgMul || 1);
      if (fence) hitFence(b, e, { wallDmg: dmg });
      else hitWall(b, dmg, F.carRightX, e.y, e.type);
    }
  }
  function hitFence(b, e, def) {
    const l = b.fence.layers[0];
    if (!l) return;
    l.hp -= def.wallDmg;
    const px = fenceX(b), n0 = b.fence.layers.length;   // the face before this plate falls off
    b.events.push({ t: 'fenceHit', id: e.id, x: px, y: fenceY(), dmg: def.wallDmg, ratio: Math.max(0, l.hp) / (l.max || 1), layers: n0 });
    if (l.hp <= 0) {
      b.fence.layers.shift();
      b.events.push({ t: 'fenceBreak', id: e.id, x: px, y: fenceY(), layers: b.fence.layers.length, n0: n0 });
    }
  }

  function nearBurn(b, x, bu) {
    const c = bu.closeBurn;
    if (!c || Math.abs(x - b.hero.x) > c.reach) return bu.burn;
    const dps = c.burn * b.tune.bulletDmgMul;
    return bu.burn && bu.burn.dps >= dps ? bu.burn : { dps: dps, t: c.burnTime };
  }
  function burstAt(b, x, y, r, dmg, push, owner, src, hit, bu) {
    const fx = hit ? { crit: hit.crit, burn: hit.burn } : null;
    b.events.push({ t: 'explosion', x: x, y: y, r: r, dmg: dmg, src: src || 'trait' });
    for (const e of b.enemies) {
      if (e.dead || rectDist(rectOf(e), x, y) > r) continue;
      const c = centerOf(e);
      const d = gunDmg(b, e, bu, dmg);
      damageEnemy(b, e, hit ? d * ammoHit(hit, e, isBig(e)) : d, push, owner, c.x, c.y, fx);
    }
    if (bossHittable(b) && rectDist(rectOf(b.boss), x, y) <= r) {
      const d = gunDmg(b, b.boss, bu, dmg);
      damageBoss(b, hit ? d * ammoHit(hit, b.boss, true) : d, owner, x, y, fx);
    }
  }
  function goOff(b, bu, x, y) {
    const was = b.curBu;
    if (bu.kit) b.curBu = bu;
    const f = bu.frag;
    if (f && !f.done) { f.done = true; burstAt(b, x, y, f.r, f.dmg, f.push, bu.owner, 'frag', null, bu); }
    const m = bu.boom;
    if (m && !m.done) { m.done = true; burstAt(b, x, y, m.r, m.dmg, m.push, bu.owner, 'trait', m.hit, bu); }
    b.curBu = was;
  }
  function gunDmg(b, t, bu, dmg) {
    if (!bu || !bu.kit) return dmg;
    if (bu.kit.dmg) dmg = bu.kit.dmg(b, t, bu, dmg);
    if (b.on.dmg) for (const f of b.on.dmg) dmg = f(b, t, bu, dmg);
    return dmg;
  }
  function passHit(b, t, owner, x, y, dmg) {
    if (!b.on.hit || b.inHit) return;
    const bu = b.curBu; b.curBu = null; b.inHit = true;
    for (const f of b.on.hit) f(b, t, owner, x, y, dmg);
    b.inHit = false; b.curBu = bu;
  }
  function passKill(b, e, owner) {
    const bu = b.curBu;
    if (bu && owner === 'hero' && bu.kit.kill) bu.kit.kill(b, e, bu);
    if (!b.on.kill) return;
    b.curBu = null;
    for (const f of b.on.kill) f(b, e, owner);
    b.curBu = bu;
  }

  function inCompRange(c, st, e) {
    return !e.dead && !(e.intro > 0) && e.x - e.w / 2 < D.SCREEN.W && e.x - c.x <= st.range && e.x + e.w / 2 >= F.carLeftX;
  }
  function compScore(b, c, aim, e) {
    const dx = Math.abs(e.x - c.x);
    if (aim === 'hero') return rectDist(rectOf(e), b.hero.aimX, b.hero.aimY) * 1000 + dx;
    if (aim === 'tough') return -e.hp;
    if (aim === 'air') return (e.kind === 'air' ? 0 : 100000) + dx;
    if (aim === 'climb') return (e.st === 'deck' ? 0 : e.kind === 'ground' ? 100000 : 200000) + dx;
    return dx;
  }
  function compTarget(b, c, st) {
    const boss = bossHittable(b) && b.boss.x - b.boss.w / 2 < D.SCREEN.W && b.boss.x - c.x <= st.range ? b.boss : null;
    if (boss && (st.aim === 'tough' || (st.aim === 'climb' && !c.queue.some(function (id) { return enemyById(b, id).st === 'deck'; })))) return boss;
    let best = null, bestScore = Infinity;
    for (const id of c.queue) {
      const e = enemyById(b, id);
      const sc = compScore(b, c, st.aim, e);
      if (sc < bestScore) { best = e; bestScore = sc; }
    }
    if (boss && st.aim === 'hero' && rectDist(rectOf(boss), b.hero.aimX, b.hero.aimY) * 1000 < bestScore) return boss;
    return best || boss;   // nothing else in range: the boss
  }
  function stepAside(b, c, dt) {
    if (c.homeX == null) c.homeX = c.x;
    let want = c.homeX;
    if (c.homeX < heroRange(b).lo + F.compGap && b.hero.x >= c.homeX) want = Math.min(c.homeX, b.hero.x - F.compGap);
    const max = F.compStepSpeed * dt;
    c.x += clamp(want - c.x, -max, max);
  }
  function updateComps(b, dt) {
    for (const c of b.comps) {
      stepAside(b, c, dt);
      const st = compStats(c);
      c.queue = c.queue.filter(function (id) { const e = enemyById(b, id); return e && inCompRange(c, st, e); });
      for (const e of b.enemies) if (inCompRange(c, st, e) && c.queue.indexOf(e.id) < 0) c.queue.push(e.id);
      if (st.repair && b.wall.hp > 0) { const was = b.wall.hp; b.wall.hp = Math.min(b.wall.max, b.wall.hp + st.repair * dt); b.stats.help.repair += b.wall.hp - was; }
      const target = compTarget(b, c, st);
      c.targetId = target ? (target === b.boss ? 'boss' : target.id) : null;
      c.cd = Math.max(c.cd - dt, -dt);
      c.recoil = Math.max(0, c.recoil - 60 * dt);
      if (c.reloadT > 0) {
        c.reloadT -= dt;
        if (c.reloadT <= 0) { c.reloadT = 0; c.ammo = st.mag; }
        continue;
      }
      if (c.ammo <= 0) { c.reloadT = st.reload; c.reloadTotal = st.reload; continue; }
      if (!target) continue;
      const sh = compShoulder(c);
      const tc = centerOf(target);
      const dist = Math.hypot(tc.x - sh.x, tc.y - sh.y);
      const lead = dist / st.speed;
      const aimA = clampAim(sh.x, sh.y, tc.x + target.vx * lead, tc.y + (target.vy || 0) * lead);
      c.aimA = aimA;
      const m = muzzleOfComp(c);
      if (c.cd > 0) continue;
      const pic = picAim(aimA), way = pic === aimA ? aimA : fromMuzzle(sh.x, sh.y, aimA, dist, m.x, m.y);
      const a = way + (b.rng() * 2 - 1) * st.spread * DEG;
      const dmg = st.dmg * b.tune.bulletDmgMul;
      const bu = { x: m.x, y: m.y, px: m.x, py: m.y, vx: Math.cos(a) * st.speed, vy: Math.sin(a) * st.speed,
                   dmg: dmg, pierce: st.pierce, push: st.push, hits: [], owner: c.type, dead: false };
      if (st.burn) bu.burn = { dps: st.burn * b.tune.bulletDmgMul, t: st.burnTime };
      if (st.blast) { bu.shell = true; bu.boom = { dmg: dmg, r: st.blast, push: st.push, done: false }; }
      if (c.type === 'natans') bu.harpoon = true;   // drawn as a thick line
      b.bullets.push(bu);
      c.ammo -= 1; c.cd += st.interval; c.recoil = 4;
      b.events.push({ t: 'shot', who: c.type, x: m.x, y: m.y, a: pic });
      if (c.ammo <= 0) { c.reloadT = st.reload; c.reloadTotal = st.reload; }
    }
  }

  function eyeMul(b, target) {
    if (!(target.elite || target.kind === 'boss')) return 1;
    return (C.hasCharm(b, 'sharpEye') ? 1 + D.CHARMS.sharpEye.mul : 1) * (b.keyMul || 1);   // v0.7: 신호탑 buff on the next key day
  }
  function doorOpen(e, d) {   // tunnel gate: see D.ENEMIES.gate.door
    if (e.pat && e.pat.kind === 'gate') return true;
    if (e.pat && e.pat.kind === 'gatecall') return e.pat.state !== 'call' || e.pat.t >= D.MARK.gatecall.open / 2;   // 내려치기 · 쓰러짐 그림은 문이 열려 있다
    if (e.mode === 'attack') return e.atkT <= d.door.before || d.hitInterval - e.atkT < d.door.after;
    return e.doorOpenT > 0;
  }
  function plateHit(e, y) {
    const d = D.ENEMIES[e.type], p = d && d.plate;
    if (d && d.door) return !doorOpen(e, d);
    if (!p || e.weakT > 0) return false;   // 젖혀진 방패는 총알을 막지 않는다
    const r = rectOf(e), h = r.y1 - r.y0;
    return y > r.y0 + h * p.top && y < r.y1 - h * p.wheel;
  }
  function flipped(e) { return !!e.pat && e.pat.kind === 'burrow' && e.pat.state === 'down'; }
  function armorOf(e, bu) {
    const def = D.ENEMIES[e.type];
    if (def && def.openOnAttack && e.mode === 'attack') return 1;
    if (flipped(e)) return 1;   // 뒤집힌 전갈은 앞 갑옷이 없다
    const a = def && def.frontArmor;
    return (a && !(bu.pierce > 0)) ? a : 1;
  }
  function statusMul(b, t) {
    let m = 1;
    if (t.mark && t.mark.t > 0) m += t.mark.v;
    if (t.weakT > 0) m += 1;   // 표식이 부서져 넘어진 큰곰: 두 배
    if (flipped(t)) m += 1;   // 뒤집힌 전갈: 세 배
    if (b.ctrlBonus && (t.chillT > 0 || t.hold > 0)) m += b.ctrlBonus;   // kit 자리: 느려지거나 묶인 적 (발 묶기 덤)

    return m;
  }
  function ownerKind(owner) {
    if (owner === 'hero') return 'hero';
    if (D.COMPANIONS[owner]) return 'comp';
    if (typeof owner === 'string' && owner.indexOf('eq:') === 0) return 'equip';
    return null;
  }
  function addStat(b, kind, v, owner) {
    b.stats.dmg[kind] += v;
    if (kind === 'comp') b.stats.byComp[owner] = (b.stats.byComp[owner] || 0) + v;
    if (kind === 'equip') { const id = owner.slice(3); b.stats.byCard[id] = (b.stats.byCard[id] || 0) + v; }
  }
  function account(b, owner, dealt, mult) {
    const k = ownerKind(owner);
    if (!k || dealt <= 0) return;
    const base = dealt / mult;
    let f = 0;
    const bu = b.curBu;
    if (owner === 'hero') { if (bu && (bu.skillShare || bu.spotShare)) f = 1 - (1 - (bu.skillShare || 0)) * (1 - (bu.spotShare || 0)); }
    else if (k === 'equip' && typeof owner === 'string' && owner.indexOf('eq:') === 0 && owner !== 'eq:burn') {
      for (const s of b.skills || []) if (s.def && s.def.gearShare) f = Math.max(f, s.def.gearShare(b, s));
    }
    if (f > 0 && b.stats.skill) b.stats.skill.dmg += base * f;
    addStat(b, k, base, owner);
    if (dealt - base > 1e-9) addStat(b, 'equip', dealt - base, 'eq:status');
  }
  function igniteTarget(b, t, dps, time, viaSpread) {
    if (t.dead) return;
    if (b.burnMul && !viaSpread) dps *= b.burnMul;   // kit 자리: 불 피해 배수 (불 덤). 옮겨 붙는 불은 이미 곱한 값
    if (!t.burn) {
      t.burn = { dps: dps, t: time, time: time, tk: FX.burnTick, acc: 0, via: !!viaSpread };
      const c = centerOf(t);
      b.events.push({ t: 'ignite', id: idOf(b, t), x: c.x, y: c.y, type: t.type });
    } else {
      t.burn.dps = Math.max(t.burn.dps, dps);
      t.burn.t = Math.max(t.burn.t, time);
      t.burn.time = Math.max(t.burn.time, time);
      if (!viaSpread) t.burn.via = false;
    }
  }
  function damageEnemy(b, e, dmg, push, owner, hx, hy, fx) {
    if (e.dead || (e.intro > 0 && owner !== 'debug')) return;
    fx = fx || {};
    const mult = statusMul(b, e);
    const Cu = D.ENEMIES[e.type].curl, curled = !!(Cu && e.curlT > 0 && b.time - e.curlAt > Cu.grace);
    const total = dmg * eyeMul(b, e) * mult * (b.dmgMul || 1) * (curled ? Cu.armor : 1);
    const before = e.hp;
    e.hp -= total;
    if (e.lock) { push = 0; if (e.hp < 1) { e.lock.doom = owner || 'equip'; e.hp = 1; } }
    let floor = 0;   // 첫 공격 전: 넘친 피해는 버린다
    if (e.guard && owner !== 'debug' && owner !== 'storm') {
      floor = Math.ceil(e.maxHp * D.ELITE.floor);
      if (e.hp < floor) e.hp = Math.min(floor, before);
    }
    account(b, owner, Math.min(total, Math.max(before - Math.max(floor, e.lock ? 1 : 0), 0)), mult);
    const kill = e.hp <= 0;
    if (!fx.silent) {
      flashOn(e);
      e.kb += push * D.ENEMIES[e.type].pushMul;
      b.events.push({ t: 'hit', id: e.id, x: hx, y: hy, dmg: total, owner: owner, kill: kill, type: e.type, elite: !!e.elite, armored: !!fx.armored || curled,
                      crit: !!fx.crit, marked: mult > 1 });
    }
    if (Cu && !kill && !fx.silent && !(e.curlCd > 0) && !e.pat && !e.elite && e.st === 'walk' && e.mode === 'walk' &&
        typeof owner === 'string' && owner !== 'storm' && owner.indexOf('eq:') !== 0) { e.curlT = Cu.sec; e.curlCd = Cu.sec + Cu.rest; e.curlAt = b.time; }
    if (kill) {
      e.dead = true;
      if (owner === 'hero' && b.perk.rate) b.perk.rateT = D.STATS.bonus.rateSec;   // fire-rate stat (5): restarts, never stacks
      b.kills += 1;
      b.killedValue += C.killValueOf(e.type) * (e.stand || 1);
      b.killsByType[e.type] = (b.killsByType[e.type] || 0) + 1;
      if (e.elite) b.elitesKilled += 1;
      const c = centerOf(e);
      b.events.push({ t: 'kill', id: e.id, x: c.x, y: c.y, type: e.type, owner: owner, elite: !!e.elite, air: e.kind !== 'ground' || e.lift > 8, foot: e.y, h: e.h, st: e.st, row: e.row || 0, w: e.w, scale: e.scale });
      const kd = D.ENEMIES[e.type];
      if (kd && kd.boom) { const c2 = centerOf(e); (b.booms || (b.booms = [])).push({ t: 0.12, x: c2.x, y: c2.y, r: kd.boom.r, dmg: e.maxHp, eliteMul: kd.boom.eliteMul, owner: owner }); }

    } else if (fx.burn) {
      igniteTarget(b, e, fx.burn.dps, fx.burn.t, false);
    }
    if (kill) passKill(b, e, owner);
    if (!fx.silent) passHit(b, e, owner, hx, hy, total);
  }
  function damageBoss(b, dmg, owner, hx, hy, fx) {
    const o = b.boss;
    if (!o || o.dead) return;
    if (o.exposed === false) {   // the worm underground cannot be hurt
      if (!(fx && fx.silent)) b.events.push({ t: 'bossNo', why: 'hide', x: hx, y: Math.min(hy, F.groundY - 40) });
      return;
    }
    fx = fx || {};
    const mult = statusMul(b, o);
    let total = dmg * eyeMul(b, o) * mult * DG.hitMul(o);
    const before = o.hp;
    if (o.type === 'raid') total = RAID.take(b, o, total, owner, hx, hy, fx);
    else o.hp -= total;
    account(b, owner, Math.min(total, Math.max(before, 0)), mult);
    const kill = o.hp <= 0;
    if (!fx.silent && total > 0) {
      flashOn(o);
      b.events.push({ t: 'hit', id: 'boss', x: hx, y: hy, dmg: total, owner: owner, kill: kill, type: o.type, boss: true, crit: !!fx.crit, marked: mult > 1 });
    }
    if (kill) {
      bossDie(b, owner);
    } else if (fx.burn) {
      igniteTarget(b, o, fx.burn.dps, fx.burn.t, false);
    }
    if (!fx.silent && total > 0) passHit(b, o, owner, hx, hy, total);
  }
  function bossDie(b, owner) {
    const o = b.boss;
    o.dead = true; o.hp = 0; o.state = 'dead'; o.diedAt = b.time;
    b.bossKilled = true;
    if (o.type === 'digger') { b.bombs.forEach(function (x) { if (x.rock) x.dead = true; }); b.spawnIdx = b.total; }   // only what is already here remains
    b.events.push({ t: 'bossDead', boss: o.type, x: o.x, y: o.y, owner: owner });
    if (o.type === 'storm' || o.type === 'raid') {
      b.spawnIdx = b.total;
      for (const e of b.enemies) if (!e.dead) { const c = centerOf(e); damageEnemy(b, e, e.hp + 1, 0, 'storm', c.x, c.y); }
      b.bombs.forEach(function (x) { x.dead = true; });
      b.shells = [];
    }
  }
  function updateStatus(b, dt) {
    const list = b.enemies.slice();
    if (bossAlive(b)) list.push(b.boss);
    for (const t of list) {
      if (t.dead) continue;
      if (t.mark) {
        t.mark.t -= dt;
        if (t.mark.t <= 0) { t.mark = null; b.events.push({ t: 'markEnd', id: idOf(b, t) }); }
      }
      const bn = t.burn;
      if (!bn) continue;
      const used = Math.min(dt, bn.t);
      bn.t -= dt;
      const c = centerOf(t);
      const part = bn.dps * used;
      bn.acc += part;
      const hp0 = t.hp;
      if (part > 0) hurt(b, t, part, 0, 'eq:burn', c.x, c.y, { silent: true });
      if (bn.skillT > 0) { bn.skillT -= used; b.stats.skill.dmg += Math.max(0, hp0 - Math.max(0, t.hp)); }   // 스킬이 붙인 불
      if (t.dead) continue;
      bn.tk -= dt;
      if (bn.tk <= 0) {
        bn.tk += FX.burnTick;
        b.events.push({ t: 'burnTick', id: idOf(b, t), x: c.x, y: c.y, dmg: bn.acc });
        bn.acc = 0;

      }
      if (bn.t <= 0) t.burn = null;
    }
  }

  function isBig(e) { const d = D.ENEMIES[e.type]; return !!(e.elite || e.type === 'truck' || e.type === 'shield' || (d && d.big)); }
  function ammoHit(bu, target, big) {
    if (bu.ammo === 'chill') target.chillT = D.AMMO.chill.t;
    return bu.ammo === 'stop' && big ? D.AMMO.stop.bigMul : 1;
  }

  function whirlStop(b, bu) {
    const w = C.whirl(b);
    if (!w || w.k < 0.5 || bu.harpoon || bu.shell || bu.chainAdd || bu.toMark || bu.toSpot) return -1;
    const P = D.WEATHER.whirl;
    const f = segRect(bu.px, bu.py, bu.x, bu.y, { x0: w.x - P.half, x1: w.x + P.half, y0: P.top, y1: F.groundY });
    if (f < 0) return -1;
    const v = bu.vx * bu.vx + bu.vy * bu.vy;
    for (const bo of b.bombs) {
      const s = v > 0 && !bo.dead ? ((bo.x - bu.x) * bu.vx + (bo.y - bu.y) * bu.vy) / v : -1;
      if (s > 0 && Math.hypot(bo.x - bu.x - bu.vx * s, bo.y - bu.y - bu.vy * s) <= (bo.hr || D.BOMB.r) + 6) return -1;
    }
    return f;
  }
  function updateBullets(b, dt) {
    for (const bu of b.bullets) {
      if (bu.dead) continue;
      bu.px = bu.x; bu.py = bu.y;
      const K = bu.kit || KIT.NONE;
      b.curBu = bu.kit ? bu : null;
      if (K.move && K.move(b, bu, dt)) continue;   // 이 총의 탄은 총이 직접 움직이고 맞힌다
      bu.x += bu.vx * dt; bu.y += bu.vy * dt;
      for (const bo of b.bombs) {
        if (bo.dead) continue;
        const br = (bo.hr || D.BOMB.r) + 3;   // 굴착 기계의 바위는 더 크다
        const r = { x0: bo.x - br, x1: bo.x + br, y0: bo.y - br, y1: bo.y + br };
        if (segRect(bu.px, bu.py, bu.x, bu.y, r) >= 0) {
          bo.dead = true; bu.dead = true;
          b.events.push({ t: 'bombPop', x: bo.x, y: bo.y });
          break;
        }
      }
      if (bu.dead) continue;
      const spot = DG.bullet(b, bu);   // 굴착 기계의 약점: 그리로 가는 총알은 몸(이빨)에 막히지 않는다
      if (bu.dead) continue;
      const toRaid = RAID.bullet(b, bu);
      const toMark = MARK.bullet(b, bu) || toRaid || (spot === 1 && !!bu.toSpot);
      const hits = [];
      for (const e of toMark ? [] : b.enemies) {
        if (e.dead || e.intro > 0 || bu.hits.indexOf(e.id) >= 0) continue;
        const f = segRect(bu.px, bu.py, bu.x, bu.y, rectOf(e));
        if (f >= 0) hits.push({ e: e, f: f });
        if (e.hooked && bu.hits.indexOf('c' + e.id) < 0) {
          const g = segRect(bu.px, bu.py, bu.x, bu.y, chainRect(e));
          if (g >= 0) hits.push({ e: e, f: g, chain: true });
        }
      }
      if (RAID.isRaid(b)) {   // 약탈단 열차: 부위와 몸통을 따로 맞힌다
        const t = bu.hits.indexOf('boss') < 0 ? RAID.touch(b, bu, segRect) : null;
        if (t) hits.push({ e: b.boss, f: t.f, boss: true, part: t.part });
      } else if (!toMark && spot !== 1 && bossHittable(b) && bu.hits.indexOf('boss') < 0) {
        const f = segRect(bu.px, bu.py, bu.x, bu.y, rectOf(b.boss));
        if (f >= 0) hits.push({ e: b.boss, f: f, boss: true });
      } else if (b.boss && !b.boss.dead && b.boss.exposed === false && bu.owner === 'hero' && !bu.hideSaid) {
        const g = segRect(bu.px, bu.py, bu.x, bu.y, { x0: b.boss.x - 130, x1: b.boss.x + 130, y0: F.groundY - 130, y1: F.groundY });
        if (g >= 0) { bu.hideSaid = true; b.events.push({ t: 'bossNo', why: 'hide', x: bu.px + (bu.x - bu.px) * g, y: bu.py + (bu.y - bu.py) * g }); }
      }
      hits.sort(function (p, q) { return p.f - q.f; });
      const stop = toMark ? -1 : whirlStop(b, bu);
      for (const hit of hits) {
        if (stop >= 0 && hit.f > stop) break;
        const hx = bu.px + (bu.x - bu.px) * hit.f, hy = bu.py + (bu.y - bu.py) * hit.f;
        const step = bu.chainAdd || 0;   // the harpoon gun: each enemy already gone through makes the next one take more
        const cm = step > 0 ? 1 + step * bu.hits.length : 1;
        if (bu.shell) {
          if (hit.chain && bu.owner === 'hero') damageChain(b, hit.e, bu.boom.dmg, hx, hy);   // so my shells can break a hook chain too
          goOff(b, bu, hx, hy); bu.dead = true;
          if (K.hit && !hit.chain) K.hit(b, hit.e, bu, hx, hy);
          break;
        }
        const own = bu.owner === 'hero';
        const burn = own ? nearBurn(b, hx, bu) : bu.burn;
        if (hit.chain) {
          damageChain(b, hit.e, bu.dmg * cm, hx, hy);
          bu.hits.push('c' + hit.e.id);
        } else if (hit.boss) {
          damageBoss(b, gunDmg(b, hit.e, bu, bu.dmg * cm) * ammoHit(bu, hit.e, true), bu.owner, hx, hy, { crit: bu.crit, burn: burn, part: hit.part });
          bu.hits.push('boss');
          if (bu.hold && b.boss && bu.target === b.boss) {   // a boss never stops, it only drags
            b.boss.pinT = bu.hold; b.stats.help.hold += bu.hold * FX.holdBossSlow;
            b.events.push({ t: 'hold', id: 'boss', x: hx, y: hy, dur: bu.hold });
          }
        } else {
          const plated = plateHit(hit.e, hy);
          const am = plated ? (D.ENEMIES[hit.e.type].plate || D.ENEMIES[hit.e.type].door).mul : armorOf(hit.e, bu);
          damageEnemy(b, hit.e, gunDmg(b, hit.e, bu, bu.dmg * am * cm) * ammoHit(bu, hit.e, isBig(hit.e)), bu.push,bu.owner, hx, hy, { armored: am < 1, crit: bu.crit, burn: burn });
          bu.hits.push(hit.e.id);
          if (bu.hold && hit.e === bu.target && !hit.e.dead && (hit.e.type === 'beetle' || hit.e.elite) && !(b.time < hit.e.holdFree)) {
            hit.e.hold = bu.hold; hit.e.holdFree = b.time + bu.hold + FX.holdCool; b.stats.help.hold += bu.hold;
            b.events.push({ t: 'hold', id: hit.e.id, x: hx, y: hy, dur: bu.hold });
          }
        }
        goOff(b, bu, hx, hy);
        if (K.hit && !hit.chain && K.hit(b, hit.e, bu, hx, hy)) break;   // true = 총이 방향을 바꿨다: 이번 프레임은 여기까지
        if (bu.hits.length > bu.pierce || (!hit.boss && !hit.chain && plateHit(hit.e, hy))) { bu.dead = true; break; }
      }
      if (!bu.dead && stop >= 0) {
        bu.dead = true; b.events.push({ t: 'sandBlock', x: bu.px + (bu.x - bu.px) * stop, y: bu.py + (bu.y - bu.py) * stop });
      }
      if (bu.dead) continue;
      if (bu.y >= F.groundY) {
        if (K.ground && K.ground(b, bu)) continue;   // 튕겨서 계속 난다
        bu.dead = true; goOff(b, bu, bu.x, F.groundY); b.events.push({ t: 'dust', x: bu.x, y: F.groundY }); continue;
      }
      if (bu.x > F.bulletKillX || bu.x < -40 || bu.y < -60) bu.dead = true;
    }
    b.curBu = null;
  }

  function hitWall(b, dmg, x, y, why, src) {
    if (b.god || b.perk.safeT > 0) return 0;   // v0.7.5 cheat window: invincible / v0.8b tail-car stat (5) window
    let lucky = false;
    if (b.on.wall) { const d0 = dmg; for (const f of b.on.wall) dmg = f(b, dmg, why, src); lucky = d0 > 0 && !(dmg > 0); }
    const before = b.wall.hp;
    b.wall.hp = Math.max(0, b.wall.hp - dmg);
    if (b.wall.hp <= 0 && before > 0 && b.perk.wall && !b.perk.wallSaved) {
      b.wall.hp = 1; b.perk.wallSaved = true; b.perk.safeT = D.STATS.bonus.wallSafeSec;
      b.events.push({ t: 'wallSave' });
    }
    b.events.push({ t: 'wallHit', dmg: dmg, x: x, y: y, why: why, lucky: lucky });
    if (before > b.wall.hp) { const k = src || why; b.hurt[k] = (b.hurt[k] || 0) + before - b.wall.hp; }
    return before - b.wall.hp;
  }
  function topHurt(b) {
    let type = null, top = 0, all = 0;
    for (const k in b.hurt) { all += b.hurt[k]; if (b.hurt[k] > top) { top = b.hurt[k]; type = k; } }
    return type ? { type: type, pct: Math.round(top / all * 100) } : null;
  }
  function deckCount(b) {
    let n = 0;
    for (const e of b.enemies) if (!e.dead && e.st === 'deck') n++;
    return n;
  }
  function climbDelayOf(b, def) {
    if (tuneNum(b, 'climbOff') >= 1) return null;
    if (def.climbDelay === null) return null;
    const t = tuneNum(b, 'climbDelay');
    if (t > 0) return t;
    return typeof def.climbDelay === 'number' ? def.climbDelay : F.climbDelay;
  }
  function pushFloor(b) {
    let lo = heroRange(b).lo;
    for (const c of b.comps) {
      const home = c.homeX == null ? c.x : c.homeX;
      if (home < b.hero.x) lo = Math.max(lo, home + F.compGap);
    }
    return lo;
  }
  function reachOf(e) { const d = D.ENEMIES[e.type]; return d && d.reach ? d.reach * (e.scale > 1 ? e.scale : 1) : e.w / 2; }
  function startClimb(b, e) {
    const h = b.hero;
    e.x = Math.max(F.carRightX - e.w / 2, h.x + F.deckBodyGap + e.w / 2 + 0.1);
    e.y = F.deckY; e.st = 'deck'; e.mode = 'walk'; e.clingT = 0; e.climbWait = false; e.kb = 0; e.deckPush = false;
    b.stats.climbed += 1;
    const first = !b.firstClimb;
    b.firstClimb = true;
    b.events.push({ t: 'climb', id: e.id, x: e.x, y: e.y, first: first });
  }
  function updateGround(b, e, def, spd, dt, edt) {
    if (!e.st) { e.st = 'walk'; e.clingT = 0; }   // hand-made test enemies carry no state
    if (e.st === 'deck') { updateDeck(b, e, def, spd, dt, edt); return; }
    if (e.kb > 0) {
      const k = Math.min(e.kb, 320 * dt), p = e.pounce; pushRight(e, k); e.kb -= k;
      if (p) { p.x0 += k; p.tx += k; p.push += k; }   // pushed in mid-leap: the whole leap moves back
    }
    if (e.under && (e.x - reachOf(e) <= F.carRightX + def.burrow.emergeAt || b.barricades.some(function (br) { return !br.dead && br.x < e.x && e.x - reachOf(e) <= br.x + br.w / 2 + def.burrow.emergeAt / 2; }))) {
      e.under = false; e.h = Math.round(def.h * (e.scale || 1)); e.riseT = def.burrow.riseSec;
      b.events.push({ t: 'emerge', id: e.id, x: e.x, y: e.y });
    }
    if (e.riseT > 0) e.riseT = Math.max(0, e.riseT - dt);
    let block = null;
    for (const br of b.barricades) {
      if (br.dead || br.x >= e.x) continue;
      if (e.x - reachOf(e) <= br.x + br.w / 2 + 0.5 && (!block || br.x > block.x)) block = br;
    }
    if (block && def.boom) { cartCrash(b, e, def, block); return; }
    if (block) {
      landLeap(e);
      e.x = Math.max(e.x, block.x + block.w / 2 + reachOf(e));
      e.mode = 'attack'; e.st = 'walk'; e.clingT = 0;
      e.atkT -= edt;
      if (e.atkT <= 0) {
        e.atkT = def.hitInterval; block.hp -= def.wallDmg; block.flash = 0.08;
        b.events.push({ t: 'barricadeHit', x: block.x, y: F.groundY - block.h / 2 });
        if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
      }
      return;
    }
    const fence = b.fence.layers.length > 0;
    const stopX = F.carRightX + (fence ? fenceGapOf(b.fence.layers.length) : 0) + reachOf(e) + (def.hook ? 0 : ((e.id + 3) % 4) * 7);
    if (e.st === 'walk') {
      e.mode = 'walk';
      if (def.door) {   // the gate stops to open its door now and then
        if (e.doorOpenT > 0) { e.doorOpenT = Math.max(0, e.doorOpenT - edt); return; }
        e.doorCd = (e.doorCd == null ? def.door.every : e.doorCd) - edt;
        if (e.doorCd <= 0) { e.doorCd = def.door.every; e.doorOpenT = def.door.open; return; }
      }
      if (def.ranged) { updateRanged(b, e, def, spd, edt); return; }   // a bike never reaches the car: it shoots from its spot
      if (def.pounce && updatePounce(b, e, def, stopX, edt, fence)) return;
      if (def.curl) { e.halt = e.curlT > 0; if (e.halt) return; }   // curled up: it does not move
      if (def.drop && updateDrop(b, e, def, edt)) return;
      if (!(def.leap && updateLeap(b, e, def, spd, stopX, edt)) && e.x > stopX) e.x -= (e.runIn ? runSpeed(b, e, spd * F.walkMul, stopX) : spd * F.walkMul) * edt;
      if (e.x <= stopX) {
        landLeap(e);
        e.x = stopX; e.st = 'cling'; e.clingT = 0; e.climbWait = false;
        e.y = F.groundY;   // v0.6: all rows hang on the rear end at the same height
        if (def.boom) { cartCrash(b, e, def, null); return; }
        if (!e.clung) { e.clung = true; b.events.push({ t: 'cling', id: e.id, x: e.x, y: e.y }); }
      }
    }
    if (e.st === 'back') {   // a bike that fired its burst rides off a little and comes again
      e.mode = 'walk'; e.x += spd * F.walkMul * edt;
      if (e.x >= (def.ranged ? rangedSpot(e, def) : stopX) + def.hitRun.back) { e.st = 'walk'; e.shots = 0; }
      return;
    }
    if (e.st === 'cling') {
      e.mode = 'attack';
      if (e.x < stopX) e.x = stopX;
      else if (e.x > stopX + 2) { e.st = 'walk'; e.mode = 'walk'; e.clingT = 0; e.climbWait = false; if (typeof e.row === 'number') e.y = F.rowY[e.row]; return; }   // knocked back: walks up again (back to its own depth row)
      if (def.hook) { updateHook(b, e, def, edt, fence); return; }
      e.atkT -= edt;
      if (fence) {
        if (e.atkT <= 0) { e.atkT = def.hitInterval; hitFence(b, e, def); }
        e.clingT = 0; e.climbWait = false;
      } else {
        e.clingT += edt;
        if (e.atkT <= 0) { e.atkT = def.hitInterval; hitWall(b, def.wallDmg, F.carRightX, e.hangK > 0 ? e.hangMy : F.groundY - e.h * 0.6, e.type); }
        const cd = climbDelayOf(b, def);
        if (cd !== null && e.clingT >= cd) {
          if (deckCount(b) < tuneNum(b, 'deckCap')) startClimb(b, e); else e.climbWait = true;
        }
      }
    }
  }
  function squadPace(b, e, def, spd, led) {
    e.halt = false;
    if (led || e.scale > 1 || e.st !== 'walk') return spd;
    const Q = def.squad, all = b.squads || (b.squads = {});
    let q = all[e.squad];
    if (e.marchX == null) e.marchX = e.x;
    if (!q) {
      if (e.x > Q.haltX || e.marchX - e.x < Q.march) return spd;
      q = all[e.squad] = { until: b.time + Q.halt };
    }
    if (e.x >= D.SCREEN.W) return spd;   // still outside: it walks in first
    if (b.time < q.until) { e.halt = true; return 0; }
    return spd * Q.dash / def.speed;
  }
  function landLeap(e) {
    if (e.pounce) { e.pounce = null; e.lift = 0; e.hangSlot = null; e.y = typeof e.row === 'number' ? F.rowY[e.row] : F.groundY; }
    if (e.leapT == null) return;
    e.leapT = null; e.lift = 0; e.y = typeof e.row === 'number' ? F.rowY[e.row] : F.groundY;
  }
  function updateLeap(b, e, def, spd, stopX, edt) {
    const L = def.leap;
    if (e.leapT == null) {
      e.halt = false;
      if (e.x > L.from || e.x <= stopX) return false;
      if (e.leapCd > 0) { e.leapCd = Math.max(0, e.leapCd - edt); e.halt = true; return true; }
      e.hop = L.hops[(e.hopN || 0) % L.hops.length];
      e.hopN = (e.hopN || 0) + 1;
      const d = e.hop.dist * spd / def.speed;   // a lamp or a slower day makes the hop shorter or longer, not the beat
      e.hopD = e.x - stopX <= d * L.last ? e.x - stopX : d;
      e.leapT = 0;
    }
    e.halt = false;
    const H = e.hop;
    e.leapT = Math.min(H.sec, e.leapT + edt);
    const q = e.leapT / H.sec;
    e.x = Math.max(stopX, e.x - e.hopD / H.sec * edt);
    if (e.x - stopX < 0.01) e.x = stopX;
    e.lift = H.height * 4 * q * (1 - q);
    e.y = (typeof e.row === 'number' ? F.rowY[e.row] : F.groundY) - e.lift;
    if (q >= 1) { landLeap(e); e.leapCd = L.pause; }
    return true;
  }
  const PUSHED = 30;
  function updatePounce(b, e, def, stopX, edt, fence) {
    const P = def.pounce;
    let p = e.pounce;
    if (!p) {
      if (e.pounced || e.elite || e.x - stopX > P.dist || e.x <= stopX) return false;
      e.pounced = true;
      p = e.pounce = { t: 0, x0: e.x, y0: e.y, tx: stopX, ty: F.groundY, push: 0 };
      if (def.drag && !fence) {
        const H = F.hang, used = H.spots.map(function () { return 0; });
        for (const o of b.enemies) if (o !== e && !o.dead && o.hangSlot != null) used[o.hangSlot]++;
        e.hangSlot = used.indexOf(Math.min.apply(null, used));
        const s = H.spots[e.hangSlot], a = s[2] * DEG, c = Math.cos(a), sn = Math.sin(a);
        p.tx = F.carRightX + s[0] + H.body[0] * c - H.body[1] * sn;
        p.ty = s[1] + H.body[0] * sn + H.body[1] * c + e.h / 2;
      }
    }
    p.t = Math.min(P.sec, p.t + edt);
    const q = p.t / P.sec;
    e.x = p.x0 + (p.tx - p.x0) * q;
    e.y = p.y0 + (p.ty - p.y0) * q - P.height * 4 * q * (1 - q);
    e.lift = Math.max(0, p.y0 - e.y);
    if (q < 1) return true;
    const hang = e.hangSlot != null && p.push <= PUSHED;
    e.pounce = null; e.lift = 0; e.y = F.rowY[e.row] || F.groundY;
    if (p.push > PUSHED) { e.hangSlot = null; return true; }
    e.x = stopX; if (hang) e.hangK = 1;
    return false;   // it takes hold in this same step
  }
  function updateDrop(b, e, def, edt) {
    const P = def.drop;
    let d = e.drop;
    if (!d) {
      if (e.dropped || e.elite || e.x > P.at || b.trip.arrived) return false;
      if (aliveNow(b) >= tuneNum(b, 'aliveCap')) { e.dropped = true; return false; }
      d = e.drop = { n: 0, t: P.first };
    }
    e.halt = true;
    d.t -= edt;
    if (d.t > 0) return true;
    if (d.n < P.n && aliveNow(b) < tuneNum(b, 'aliveCap')) {
      const en = spawnEnemy(b, { type: P.type, seq: -1, row: d.n % F.rowY.length, alt: 0, hoverX: 0, unit: 'truck' + e.id });
      en.x = e.x + e.w / 2;
      b.events.push({ t: 'truckOut', id: e.id, x: en.x, y: en.y });
      d.n += 1; d.t = d.n < P.n ? P.every : P.after;
      return true;
    }
    e.drop = null; e.dropped = true; e.halt = false;
    return false;
  }
  function fireSlot(b, e) {
    if (!e.firing && b.enemies.filter(function (o) { return !o.dead && o.firing; }).length < D.RANGED.max) e.firing = true;
    return !!e.firing;
  }
  function rangedSpot(e, def) { const x = def.ranged.x; return x[0] + (e.id % 5) * (x[1] - x[0]) / 4; }
  function updateRanged(b, e, def, spd, edt) {
    if (!e.aiming) {
      e.mode = 'walk';
      const spot = rangedSpot(e, def);
      if (e.x > spot) { e.x = Math.max(spot, e.x - spd * F.walkMul * edt); return; }
      if (!fireSlot(b, e)) return;   // waits at its spot for its turn
      e.aiming = true; e.atkT = 0.5; e.shots = 0;
    }
    e.mode = 'attack';
    e.atkT -= edt;
    if (e.atkT > 0) return;
    if (e.shots >= def.hitRun.shots) { e.st = 'back'; e.mode = 'walk'; e.aiming = false; e.firing = false; return; }
    e.shots += 1; e.atkT = def.ranged.every;
    lobShot(b, e, def);
  }
  function updateDeck(b, e, def, spd, dt, edt) {
    const h = b.hero, bw = F.deckBodyGap;
    if (e.kb > 0) { const k = Math.min(e.kb, 320 * dt); e.x = Math.min(e.x + k, Math.max(F.carRightX, e.x)); e.kb -= k; }
    let nx = e.x - spd * F.deckSpeedMul * edt;
    e.deckPush = false;
    if (e.x > h.x && nx - reachOf(e) <= h.x + bw) {
      e.deckPush = true;
      const floor = pushFloor(b);
      if (h.x > floor) h.x = Math.max(floor, h.x - F.deckPushSpeed * edt);
      nx = Math.min(e.x, h.x + bw + reachOf(e));
    }
    e.x = nx;
    e.mode = e.deckPush ? 'attack' : 'walk';
    e.y = F.deckY;
    e.atkT -= edt;
    if (e.atkT <= 0) {
      e.atkT = def.hitInterval;
      const dmg = hitWall(b, def.wallDmg * F.deckHitMul, e.x, F.deckY - e.h * 0.6, e.type);
      b.stats.climbDmg += dmg;
    }
    if (e.x <= F.carLeftX + F.frontReach) {
      const want = def.wallDmg * F.frontHitMul;
      const dmg = hitWall(b, want, F.carLeftX, F.deckY - e.h * 0.6, 'front', e.type);
      b.stats.reached += 1; b.stats.climbDmg += dmg;
      b.events.push({ t: 'frontHit', id: e.id, x: F.carLeftX, y: F.deckY - e.h * 0.6, dmg: want });
      e.dead = true;
    }
  }
  function lampMul(b) {
    let m = 1;
    for (const e of b.enemies) {
      const l = !e.dead && D.ENEMIES[e.type].lamp;
      if (l && e.x <= l.from) m = Math.max(m, l.mul);
    }
    return m;
  }
  function updateEnemies(b, dt) {
    updateBooms(b, dt);
    const lit = lampMul(b);
    b.lampLit = lit > 1; b.lampM = lit;
    const horn = dt * slowMul(b);   // enemy time: the horn slows movement and enemy timers
    for (const e of b.enemies) {
      if (e.dead) continue;
      const def = D.ENEMIES[e.type];
      e.flash = Math.max(0, e.flash - dt); e.flashGap = Math.max(0, (e.flashGap || 0) - dt);
      let edt = horn;
      if (e.chillT > 0) { e.chillT = Math.max(0, e.chillT - dt); edt = Math.min(horn, dt * (isBig(e) ? D.AMMO.chill.slowBig : D.AMMO.chill.slow)); }
      if (e.curlCd > 0) e.curlCd = Math.max(0, e.curlCd - edt);
      if (e.curlT > 0) e.curlT = Math.max(0, e.curlT - edt);
      if (e.intro > 0) {   // 등장: 오른쪽에서 화면 안으로 걸어 들어올 뿐
        e.intro = Math.max(0, e.intro - dt);
        e.x = Math.max(e.introTo, e.x - e.introV * dt);
        continue;
      }
      if (e.pat) { e.runIn = false; e.runK = 0; e.halt = false; e.curlT = 0; landLeap(e); }     // a big move has its own speed, and afterwards it walks
      if (MARK.enemy(b, e, def, dt, edt)) continue;   // 섬광에 멈춤 · 돌진 · 내려치기 (mark.js)
      if (e.hold > 0) {   // pinned by the harpoon
        e.hold = Math.max(0, e.hold - dt);
        landLeap(e);   // pinned in mid-leap: it drops
        if (e.st === 'hurl') { e.hangK = 0; e.hangSlot = null; }   // the harpoon tore it off the rear end
        if (!e.hold) b.events.push({ t: 'holdEnd', id: e.id });
        continue;
      }
      let spd = def.speed * (e.spdMul || 1) * b.tune.enemySpeedMul * (e.kind === 'ground' && def.role === 'swarm' ? lit : 1);
      let led = false;
      if (e.lead != null) {   // behind a walking guard: at the guard's pace, until it falls or reaches the car
        const g = b.enemies.find(function (o) { return o.seq === e.lead && !o.dead && o.st === 'walk'; });
        if (g) { spd = Math.min(spd, D.ENEMIES[g.type].speed * b.tune.enemySpeedMul); led = true; }
      }
      if (def.squad) spd = squadPace(b, e, def, spd, led);
      const x0 = e.x, y0 = e.y;
      if (def.glide) {
        updateGlider(b, e, def, spd, dt, edt);
      } else if (e.kind === 'ground') {
        updateGround(b, e, def, spd, dt, edt);
        if (def.drag) hangStep(b, e, dt);
      } else if (e.type === 'swift') {
        updateSwift(b, e, def, spd, dt, edt);
      } else {
        if (e.kb > 0) { const k = Math.min(e.kb, 200 * dt); pushRight(e, k); e.kb -= k; }
        if (e.mode === 'approach') {
          e.x -= spd * edt;
          e.y = e.alt + Math.sin(b.time * 2 + e.bob) * 6;
          if (e.x <= e.hoverX) e.mode = 'hover';
        } else if (e.mode === 'hover') {
          e.y = e.alt + Math.sin(b.time * 2 + e.bob) * 8;
          e.bombT -= edt;
          if (e.bombT <= 0) {
            if (e.bombsLeft > 0) {
              if (fireSlot(b, e)) { dropBomb(b, e, def); e.bombsLeft -= 1; e.bombT = def.bombEvery; }
              else e.bombT = 0.25;   // three are firing already: waits its turn
            } else {
              e.firing = false;
              const r = heroRange(b);
              e.tx = clamp(b.hero.x, r.lo, r.hi);   // the final dive aims at the deck, near the hero
              e.mode = 'dive'; b.events.push({ t: 'diveStart', x: e.x, y: e.y, tx: e.tx });
            }
          }
        } else if (e.mode === 'dive') {
          const tx = e.tx, ty = F.deckY - 6;
          const dx = tx - e.x, dy = ty - e.y;
          const d = Math.hypot(dx, dy);
          const v = def.diveSpeed * b.tune.enemySpeedMul * edt;
          if (d <= v) {
            e.dead = true; b.dove += 1;
            hitWall(b, def.diveDmg, tx, F.deckY, 'dive', e.type);
            b.events.push({ t: 'crash', x: tx, y: F.deckY });
          } else { e.x += dx / d * v; e.y += dy / d * v; }
        }
      }
      e.vx = dt > 0 ? (e.x - x0) / dt : 0;
      e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    }
    spreadAir(b, horn);
  }
  function spreadAir(b, dt) {
    const air = b.enemies.filter(function (e) { return !e.dead && e.kind === 'air'; });
    for (const e of air) {
      if (e.type !== 'flyer' || e.pat || (e.mode !== 'approach' && e.mode !== 'hover')) continue;
      const o = air.find(function (a) { return a !== e && Math.abs(a.x - e.x) < F.airGapX && Math.abs(a.y - e.y) < F.airGapY; });
      if (!o) continue;
      const dir = e.y < o.y - 1 ? -1 : e.y > o.y + 1 ? 1 : (e.id > o.id ? 1 : -1);
      e.alt = clamp(e.alt + dir * F.airSpreadV * dt, D.ENEMIES.flyer.altMin, D.ENEMIES.flyer.altMax);
    }
  }
  function updateSwift(b, e, def, spd, dt, edt) {
    if (e.kb > 0) { const k = Math.min(e.kb, 200 * dt); e.x += k; e.kb -= k; }
    if (e.mode === 'approach' || e.mode === 'hover') {
      e.mode = 'approach';
      e.x -= spd * edt;
      e.y = e.alt + Math.sin(b.time * 6 + e.bob) * 4;
      const r = heroRange(b);
      const tx = clamp(b.hero.x, r.lo, r.hi);
      if (e.stone) {   // lets its stone go from above and turns away
        if (e.x <= tx + def.stone.ahead) { dropStone(b, e, def, tx); e.stone = false; e.mode = 'leave'; }
      } else if (e.x <= tx + SWIFT_SWOOP_X) { e.tx = tx; e.mode = 'swoop'; }
    } else if (e.mode === 'swoop') {
      const tx = e.tx, ty = F.deckY - 34;
      const dx = tx - e.x, dy = ty - e.y;
      const d = Math.hypot(dx, dy);
      const v = spd * SWIFT_SWOOP_MUL * edt;
      e.peckIn = v > 0 ? Math.max(0, d - v) / v * edt : null;   // seconds left, for the picture only
      if (d <= v) {
        e.peckAt = b.time; e.x = tx; e.y = ty; e.mode = 'leave';
        b.pecks += 1;
        hitWall(b, def.peckDmg, tx, ty, 'peck', e.type);
        b.events.push({ t: 'peck', id: e.id, x: tx, y: ty, dmg: def.peckDmg });
      } else { e.x += dx / d * v; e.y += dy / d * v; overHeads(b, e); }
    } else if (e.mode === 'leave') {
      e.x -= spd * edt;
      e.y -= spd * SWIFT_LEAVE_RISE * edt;
      overHeads(b, e);
      if (e.x < -40 || e.y < -40) {
        e.dead = true; b.left += 1;
        b.events.push({ t: 'leave', id: e.id, x: e.x, y: e.y });
      }
    }
  }
  function overHeads(b, e) {
    let roof = Infinity;
    for (const c of b.comps) roof = Math.min(roof, F.deckY - F.headClearY + Math.max(0, Math.abs(e.x - c.x) - F.headClearHalf) * F.headClearSlope);
    e.y = Math.min(e.y, Math.max(roof, F.deckY - 34 - Math.abs(e.x - e.tx) * F.headClearSlope));
  }

  function updateBoss(b, dt) {
    const o = b.boss;
    if (!o || o.dead) return;
    o.flash = Math.max(0, o.flash - dt); o.flashGap = Math.max(0, (o.flashGap || 0) - dt);
    let edt = dt * slowMul(b);
    if (o.chillT > 0) { o.chillT = Math.max(0, o.chillT - dt); edt = Math.min(edt, dt * D.AMMO.chill.slowBig); }
    if (o.pinT > 0) { o.pinT = Math.max(0, o.pinT - dt); edt *= 1 - FX.holdBossSlow; }
    const d = D.BOSSES[o.type];
    const x0 = o.x, y0 = o.y;
    if (o.type === 'digger') DG.update(b, o, edt);
    else if (o.type === 'raid') RAID.update(b, o, edt);
    else if (o.type === 'shark') updateShark(b, o, d, edt);
    else updateStorm(b, o, d, edt);
    o.vx = dt > 0 ? (o.x - x0) / dt : 0;
    o.vy = dt > 0 ? (o.y - y0) / dt : 0;
  }
  function moveToward(o, tx, ty, v) {
    const dx = tx - o.x, dy = ty - o.y;
    const d = Math.hypot(dx, dy);
    if (d <= v) { o.x = tx; o.y = ty; return true; }
    o.x += dx / d * v; o.y += dy / d * v;
    return false;
  }
  function updateShark(b, o, d, edt) {
    const spd = tuneNum(b, 'enemySpeedMul');
    const downY = F.groundY + d.h / 2 + 10, upY = F.groundY - d.h / 2 + 8 - d.lift;
    o.bob += edt;
    if (o.state === 'chase') {
      o.exposed = false;
      o.y = downY + Math.sin(o.bob * 3) * 3;
      const v = d.chaseSpeed * spd * edt;
      o.x += clamp(F.carRightX + 260 - o.x, -v, v);
      o.t -= edt;
      if (o.t <= 0) {
        o.markX = F.carRightX + d.markMin + b.rng() * (d.markMax - d.markMin);
        o.state = 'warn'; o.t = d.diveWarn;
        b.events.push({ t: 'wormWarn', boss: o.type, x: o.markX, y: F.groundY - d.lift, warn: d.diveWarn });
      }
    } else if (o.state === 'warn') {
      o.exposed = false;
      o.t -= edt;
      if (o.t <= 0) {
        o.x = Math.max(o.markX, F.carRightX + o.w / 2);
        o.exposed = true; o.state = 'erupt'; o.t = d.eruptT;
        b.events.push({ t: 'wormErupt', boss: o.type, x: o.x, y: F.groundY - d.lift });
      }
    } else if (o.state === 'erupt') {
      o.exposed = true;
      o.t -= edt;
      const p = 1 - Math.max(0, o.t) / d.eruptT;
      o.y = downY + (upY - downY) * p;
      if (o.t <= 0) { o.y = upY; o.state = 'ram'; }
    } else if (o.state === 'ram') {
      o.exposed = true;
      if (moveToward(o, F.carRightX + o.w / 2, upY, d.ramSpeed * spd * edt)) {
        hitWall(b, d.diveDmg, F.carRightX, F.groundY - 30, 'worm', o.type);
        b.events.push({ t: 'wormRam', boss: o.type, x: F.carRightX, y: F.groundY - 30 - d.lift, dmg: d.diveDmg });
        o.state = 'stuck'; o.t = d.stuckT;
      }
    } else if (o.state === 'stuck') {
      o.exposed = true;
      o.t -= edt;
      if (o.t <= 0) {
        o.exposed = false; o.state = 'dig'; o.t = d.digT;
        b.events.push({ t: 'wormDig', boss: o.type, x: o.x, y: F.groundY - d.lift });
      }
    } else if (o.state === 'dig') {
      o.exposed = false;
      o.t -= edt;
      const p = 1 - Math.max(0, o.t) / d.digT;
      o.y = upY + (downY - upY) * p;
      if (o.t <= 0) { o.y = downY; o.state = 'chase'; o.t = d.chaseT; }
    }
  }
  function updateStorm(b, o, d, edt) {
    o.bob += edt;
    o.y = d.y;
    if (o.holdT > 0) {
      o.holdT -= edt;
      if (o.holdT <= 0) o.phase = o.phase === 'near' ? 'far' : 'near';
    } else {
      const tx = o.phase === 'near' ? d.xNear : d.xFar;
      const v = d.moveSpeed * edt;
      o.x += clamp(tx - o.x, -v, v);
      if (o.x === tx) o.holdT = o.phase === 'near' ? d.holdNear : d.holdFar;
    }
    o.summonT -= edt;
    if (o.summonT <= 0) { o.summonT += d.summonEvery; summon(b, o, d); }
    o.shellT -= edt;
    if (o.shellT <= 0) { o.shellT += d.shellEvery; fireShell(b, o, d); }
  }
  function summon(b, o, d) {
    const lo = d.summonCount[0], hi = d.summonCount[1];
    const n = lo + Math.floor(b.rng() * (hi - lo + 1));
    const types = [];
    for (let i = 0; i < n; i++) {
      const type = d.summonTypes[Math.floor(b.rng() * d.summonTypes.length)];
      const e0 = D.ENEMIES[type];
      const s = { seq: 1000 + b.summoned, type: type, alt: 0, hoverX: 0 };
      if (e0.kind === 'air') {
        s.alt = Math.round(e0.altMin + b.rng() * (e0.altMax - e0.altMin));
        s.hoverX = Math.round(e0.hoverMin + b.rng() * (e0.hoverMax - e0.hoverMin));
      }
      const car = o.cars[Math.floor(b.rng() * o.cars.length)];
      const en = spawnEnemy(b, s);
      const fromX = Math.round(o.x + car.dx), fromY = o.y + o.h / 2 - car.h / 2;   // the middle of that car (its door)
      en.x = fromX;
      en.summoned = true; en.runIn = false;   // it jumps out of a car on screen, not in from the edge
      if (e0.kind === 'ground') b.events.push({ t: 'jump', id: en.id, x: fromX, y: en.y, row: en.row, fromX: fromX, fromY: fromY });
      else en.y = Math.min(en.y, o.y);
      b.summoned += 1;
      types.push(type);
    }
    b.events.push({ t: 'summon', x: o.x, y: o.y + o.h / 2, n: n, types: types });
  }
  function fireShell(b, o, d) {
    const r = heroRange(b);
    const u1 = b.rng(), u2 = b.rng();
    let tx = u1 < D.BOMB.nearHero ? b.hero.x + (u2 * 2 - 1) * 40 : r.lo + u2 * (F.carRightX - 10 - r.lo);
    tx = clamp(tx, r.lo, F.carRightX - 10);
    const gun = o.cars[1], sx = o.x + gun.dx - 36, sy = o.y + o.h / 2 - gun.h - 6;   // the cannon's mouth on the middle car
    const s ={ id: b.nextMineId++, tx: tx, ty: F.deckY, t: d.shellWarn, warn: d.shellWarn, r: d.shellRadius, state: 'mark',
                sx: sx, sy: sy, x: sx, y: sy, dmg: d.shellDmg, dead: false };
    b.shells.push(s);
    b.events.push({ t: 'shellMark', id: s.id, x: tx, y: F.deckY, warn: d.shellWarn, r: d.shellRadius });
  }
  function updateShells(b, dt) {
    if (!b.shells.length) return;
    const d = D.BOSSES.storm;
    for (const s of b.shells) {
      if (s.dead) continue;
      s.t -= dt;
      if (s.state === 'mark') {
        if (s.t <= 0) { s.state = 'fall'; s.t = d.shellFall; }
      } else if (s.state === 'fall') {
        const p = 1 - Math.max(0, s.t) / d.shellFall;
        s.x = s.sx + (s.tx - s.sx) * p;
        s.y = s.sy + (s.ty - s.sy) * p - Math.sin(Math.PI * p) * 60;
        if (s.t <= 0) {
          s.state = 'boom'; s.t = 0.25; s.x = s.tx; s.y = s.ty;
          const hit = Math.abs(b.hero.x - s.tx) <= s.r;
          if (hit && !b.god) b.hero.stunT = Math.max(b.hero.stunT, d.shellStun);
          hitWall(b, s.dmg, s.tx, F.deckY, 'shell', 'storm');
          b.events.push({ t: 'shellBoom', id: s.id, x: s.tx, y: F.deckY, r: s.r, hitHero: hit, dmg: s.dmg });
        }
      } else if (s.t <= 0) s.dead = true;
    }
  }

  function dropBomb(b, e, def) {
    const sx = e.x, sy = e.y + e.h / 2;
    const bd = D.BOMB, r = heroRange(b);
    const u1 = b.rng(), u2 = b.rng();
    let tx = u1 < bd.nearHero ? b.hero.x + (u2 * 2 - 1) * 40 : r.lo + u2 * (F.carRightX - 6 - r.lo);
    tx = clamp(tx, r.lo, F.carRightX - 6);
    const T = Math.sqrt(2 * Math.max(10, F.deckY - sy) / bd.gravity);
    b.bombs.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: 0, tx: tx, ty: F.deckY, r: bd.warnR, dmg: def.bombDmg, src: e.type, dead: false });
    b.events.push({ t: 'bombDrop', x: sx, y: sy, tx: tx, ty: F.deckY, r: bd.warnR });
  }
  function dropStone(b, e, def, tx) {
    const sx = e.x, sy = e.y + e.h / 2, s = def.stone;
    const T = Math.sqrt(2 * Math.max(10, F.deckY - sy) / s.g);
    b.bombs.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: 0, g: s.g, tx: tx, ty: F.deckY, r: s.hr * 2, hr: s.hr, dmg: def.peckDmg, src: e.type, rock: true, noStun: true, dead: false });
    b.events.push({ t: 'bombDrop', x: sx, y: sy, tx: tx, ty: F.deckY, r: s.hr * 2 });
  }
  function lobShot(b, e, def) {
    const R = def.ranged, wire = b.fence.layers.length > 0, r = heroRange(b);
    const sx = e.x - e.w / 4, sy = e.y - e.h * 0.75;
    const tx = wire ? fenceX(b) : clamp(b.hero.x + (b.rng() * 2 - 1) * 60, r.lo, F.carRightX - 6);
    const ty = wire ? fenceY() : F.deckY, T = R.flight;
    b.bombs.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: (ty - sy - 0.5 * R.g * T * T) / T, g: R.g, tx: tx, ty: ty, r: 18, hr: 10,
      dmg: def.wallDmg, src: e.type, from: e.id, shot: true, wire: wire, noStun: true, age: 0, flight: T, dead: false });
    b.events.push({ t: 'bombDrop', x: sx, y: sy, tx: tx, ty: ty, r: 18 });
  }
  function updateBombs(b, dt) {
    for (const bo of b.bombs) {
      if (bo.dead) continue;
      const g = bo.g || D.BOMB.gravity, ty = bo.ty == null ? F.deckY : bo.ty;
      bo.vy += g * dt;
      bo.x += bo.vx * dt; bo.y += bo.vy * dt;
      if (bo.shot) bo.age += dt;
      if (bo.y >= (bo.shot ? ty : F.deckY) && (!bo.shot || bo.vy > 0)) {
        bo.dead = true; bo.y = bo.shot ? ty : F.deckY;
        if (bo.wire && b.fence.layers.length) { hitFence(b, { id: bo.from }, { wallDmg: bo.dmg }); b.events.push({ t: 'shotHit', x: bo.x, y: bo.y }); continue; }
        const hitHero = !bo.noStun && Math.abs(bo.x - b.hero.x) <= D.BOMB.heroHitRadius;
        if (hitHero && !b.god) b.hero.stunT = Math.max(b.hero.stunT, D.HERO.stunTime);
        hitWall(b, bo.dmg, bo.x, F.deckY - 10, 'bomb', bo.src);
        b.events.push(bo.noStun ? { t: 'shotHit', x: bo.x, y: F.deckY } : { t: 'bomb', x: bo.x, y: F.deckY, hitHero: hitHero });
      }
    }
  }

  function cleanup(b) {
    b.enemies = b.enemies.filter(function (e) { return !e.dead; });
    b.bullets = b.bullets.filter(function (x) { return !x.dead; });
    b.bombs = b.bombs.filter(function (x) { return !x.dead; });
    b.towMines = b.towMines.filter(function (x) { return !x.dead; });
    b.shells = b.shells.filter(function (x) { return !x.dead; });
    b.puddles = b.puddles.filter(function (x) { return !x.dead; });
    b.barricades = b.barricades.filter(function (x) { return !x.dead; });
    for (const br of b.barricades) br.flash = Math.max(0, br.flash - 0.016);
  }

  function remaining(b) {
    let alive = 0;
    for (const e of b.enemies) if (!e.dead) alive++;
    return Math.max(0, b.total - b.spawnIdx - b.pulledAhead) + b.held.length + alive + (bossAlive(b) || b.bossPending ? 1 : 0);
  }
  function summary(b) {
    return { killsByType: Object.assign({}, b.killsByType), wallHpStart: b.wall.start, wallHpEnd: b.wall.hp,
             kills: b.kills, spawnedValue: b.spawnedValue, killedValue: b.killedValue, dove: b.dove, left: b.left, pecks: b.pecks, elitesKilled: b.elitesKilled, bossKilled: !!b.bossKilled,
             timeSec: b.time, fellAway: b.fellAway, tripSec: b.trip.sec, arrived: b.trip.arrived,
             aliveAvg: b.aliveN ? b.aliveSum / b.aliveN : 0, aliveMax: b.aliveMax, climbed: b.stats.climbed,
             dmg: Object.assign({}, b.stats.dmg), byCard: Object.assign({}, b.stats.byCard), casts: Object.assign({}, b.stats.casts), byComp: Object.assign({}, b.stats.byComp), help: Object.assign({}, b.stats.help) };
  }
  function killAll(b) {
    appearBoss(b);
    while (b.spawnIdx < b.total) { if (!b.pulled[b.spawnIdx]) spawnEnemy(b, b.spawns[b.spawnIdx]); b.spawnIdx++; }
    b.pulledAhead = 0;
    while (b.held.length) spawnEnemy(b, b.held.shift());
    for (const e of b.enemies) if (!e.dead) damageEnemy(b, e, e.hp + 1, 0, 'debug', e.x, e.y);
    if (bossAlive(b)) bossDie(b, 'debug');
    b.bombs.forEach(function (x) { x.dead = true; });
    b.shells = [];
    b.lobs = []; b.gusts = [];
  }
  function breakWall(b) { b.wall.hp = 0; }
  function debugAttach(b, kind) {
    const e = spawnEnemy(b, { seq: 9000 + b.nextId, type: kind, alt: 0, hoverX: 0 });
    e.x = F.carRightX + reachOf(e); e.st = 'cling'; e.mode = 'attack'; e.clingT = 0; e.clung = true;
    b.events.push({ t: 'cling', id: e.id, x: e.x, y: e.y });
    return e;
  }

  DG.use({ gunStats: gunStats, spotShot: function (b, bu, x, y) { goOff(b, bu, x, y); },
    heroHit: function (b, bu, x, y) { if (!bu.shell) damageBoss(b, gunDmg(b, b.boss, bu, bu.dmg) * ammoHit(bu, b.boss, true), bu.owner, x, y, { crit: bu.crit, burn: nearBurn(b, x, bu) }); goOff(b, bu, x, y); if (bu.kit && bu.kit.hit) bu.kit.hit(b, b.boss, bu, x, y); },
    chunk: function (b, amount) {
      const o = b.boss, before = o.hp;
      o.hp -= amount;
      account(b, 'hero', Math.min(amount, Math.max(before, 0)), 1);
      if (o.hp <= 0) bossDie(b, 'hero');
    },
    smash: function (b, frac, plate) {
      let dmg = b.wall.max * frac;
      if (b.fence.layers.length) { dmg *= 1 - D.DIGGER.fenceCut; if (plate) hitFence(b, { id: 'boss' }, { wallDmg: plate }); }
      hitWall(b, Math.round(dmg), F.carRightX, F.deckY + 40, 'digger', 'digger');
    },
    rock: function (b, sx, sy, atHero, T, frac) {
      const r = heroRange(b), g = D.BOMB.gravity;
      const tx = clamp(atHero ? b.hero.x : r.lo + b.rng() * (F.carRightX - 6 - r.lo), r.lo, F.carRightX - 6);
      b.bombs.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: (F.deckY - sy - 0.5 * g * T * T) / T, tx: tx, ty: F.deckY, r: D.BOMB.warnR, hr: 16, rock: true, dmg: Math.round(b.wall.max * frac), src: 'digger', dead: false });
      b.events.push({ t: 'rockThrow', x: sx, y: sy, tx: tx, ty: F.deckY });
    },
    swarm: function (b, type) { if (aliveNow(b) < tuneNum(b, 'aliveCap')) spawnBonus(b, type); } });
  RAID.use({ gunStats: gunStats, segRect: segRect,
    damage: function (b, amount, owner, x, y, fx) { damageBoss(b, amount, owner, x, y, fx); },
    smash: function (b, frac, plate) {
      let dmg = b.wall.max * frac;
      if (b.fence.layers.length) { dmg *= 1 - D.RAIDTRAIN.fenceCut; if (plate) hitFence(b, { id: 'boss' }, { wallDmg: plate }); }
      hitWall(b, Math.round(dmg), F.carRightX, F.deckY + 40, 'raid', 'raid');
    },
    swarm: function (b, type, max) {
      if (aliveNow(b) >= Math.min(max, tuneNum(b, 'aliveCap'))) return;
      const e = spawnEnemy(b, { seq: 2000 + b.bonus, type: type, alt: 0, hoverX: 0, row: Math.floor(b.bonusRng() * F.rowY.length) });
      e.bonus = true; b.bonus += 1;
    } });
  MARK.use({ spawnEnemy: spawnEnemy, damageEnemy: damageEnemy, centerOf: centerOf, rectOf: rectOf, hitWall: hitWall, hitFence: hitFence, fenceGapOf: fenceGapOf, reachOf: reachOf, quiet: quiet, beatOf: beatOf });
  SKILL.use({ damageEnemy: damageEnemy, damageBoss: damageBoss, bossHittable: bossHittable, segRect: segRect, rectOf: rectOf, centerOf: centerOf, heroArm: heroArm, gunStats: gunStats, raid: RAID });
  function skillBoss(b, s, raidOnly) {
    if (s.bossHit) return;
    if (RAID.isRaid(b)) s.bossHit = RAID.chip(b);
    else if (!raidOnly && DG.isDigger(b)) { const p = DG.spotOf(b.boss); s.bossHit = !!DG.count(b, D.DIGGER.skillPart, p.x, p.y, false); }
  }
  function skillMarks(b, hit, seen) {
    for (const m of (b.marks || []).slice()) {
      const h = m.host;
      if (m.dead || m.noHit || m.kind === 'slug' || !h || h.dead || h === b.boss || !hit(h)) continue;
      if (h.elite && seen) { if (seen[m.id]) continue; seen[m.id] = true; }
      const was = b.stats.dmg.hero, kills = b.kills;
      MARK.hurtPts(b, m, m.maxHp * (h.elite ? D.BOSS_SKILL.eliteMark : 1));
      b.stats.skill.dmg += b.stats.dmg.hero - was; b.stats.skill.kills += b.kills - kills;
    }
  }
  KIT.use({ skillBoss: skillBoss, skillMarks: skillMarks, damageEnemy: damageEnemy, damageBoss: damageBoss, hurt: hurt, rectOf: rectOf, centerOf: centerOf, targets: onScreen, muzzle: heroArm, viewMuzzle: viewMuzzle,
    burst: function (b, x, y, r, dmg, push, owner, bu) { burstAt(b, x, y, r, dmg, push, owner || 'hero', 'trait', bu ? { crit: bu.crit, burn: bu.burn, ammo: bu.ammo } : null, bu); },
    ignite: function (b, t, dps, sec, skill) { igniteTarget(b, t, dps, sec, false); if (skill && t.burn) t.burn.skillT = Math.max(t.burn.skillT || 0, sec); },
    bullet: function (b, g, a, over) { return makeBullet(b, g, shotOf(b, g), a, over); },
    shoot: shootHero, spend: spend, gunStats: function (b) { return gunStats(b, b.hero.gun); }, castGear: castCard, eqFire: eqFire, muzzleOfTail: muzzleOfTail });
  const api = { createBattle: createBattle, step: step, gunStats: gunStats, compStats: compStats,
                enemyById: enemyById, rectOf: rectOf, centerOf: centerOf, muzzleOfHero: muzzleOfHero, heroFace: heroFace, clampAim: clampAim, muzzleOfComp: muzzleOfComp, heroArm: heroArm, compShoulder: compShoulder, compArmAngle: function (c) { return picAim(c.aimA || 0); },
                muzzleOfTail: muzzleOfTail, TAIL: TAIL, segRect: segRect, heroRange: heroRange,
                heroFeetY: heroFeetY, compFeetY: compFeetY, heroSpeed: heroSpeed, slowMul: slowMul, debugAttach: debugAttach,
                bossAlive: bossAlive, appearBoss: appearBoss, damageEnemy: damageEnemy, ownerKind: ownerKind, remaining: remaining, summary: summary, killAll: killAll, breakWall: breakWall, topHurt: topHurt, floorFor: floorFor };
  if (isNode) module.exports = api;
  else root.I4BATTLE = api;
})(typeof window !== 'undefined' ? window : globalThis);
