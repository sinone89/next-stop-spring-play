(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const C = isNode ? require('./core.js') : root.I4CORE;
  const F = D.FIELD;

  D.MARK = {
    zones: { home: ['boar', 'crow', 'bear'], sand: ['ant'], storm: ['cart', 'bike', 'truck'], star: ['shield', 'drone', 'patrol'], warm: ['boar', 'crow'] },
    firstSee: 0.6,                                 // 그 지역 첫날, 그 종류를 처음 만날 때 더 주는 시간(초)
    atOnce: [[1, 1], [4, 2], [16, 3]],             // [날, 한꺼번에 뜨는 표식 수]
    first: 7, gap: [8, 12], stopBefore: 4,         // 첫 표식까지(초) · 표식 사이(초) · 도착 직전에는 새로 내지 않는다
    gapHot: [5, 7],                                // 몰아치기와 마지막 고비의 표식 사이(초). 숨 고르기에는 새로 내지 않는다
    callOut: 20, callIn: 40,                       // 부른 몸은 화면 오른쪽 끝에서 callOut 밖에 나타나, 끝에서 callIn 안으로 들어오면 표식을 받는다
    hit: { pistol: 1, rifle: 2, harpoon: 3, shotgun: 0.5, sniper: 6, launcher: 4 },   // 총알 한 발이 깎는 표식 체력
    aimPad: 10,                                    // 조준점이 고리에서 이만큼 안이면 그 총알은 표식까지 간다
    day1Mul: 0.5, fenceCut: 0.3,
    runSec: 0.55,   // 까마귀·드론: 고리가 다 조인 뒤 떨어뜨릴 자리까지 날아가는 시간의 윗값(초). 멀리 있으면 그만큼 빨리 움직인다. 그다음 fall 초 동안 떨어진다
    boar: { rule: 'charge', broke: 'fall', r: 30, hp: 5, speed: 185, firstSpeed: 155, phoneMul: 0.88, fromX: 1325, size: 1.5, stag: [0.12, 0.3], dust: 0.2, dmgMul: 3, hurt: 0.07, stun: 0.6, fallR: 220, slide: 170, skid: 0.7, hpMul: 12 },
    crow: { rule: 'carry', type: 'swift', r: 27, hp: 2, dur: 2.6, minX: 620, maxX: 1180, dropX: [300, 440], drop: [0, 26], hurt: 0.04, plateDmg: 18, runSpeed: 620, dipV: 320, fall: 0.6, stunR: 40, bounceR: 110, hpMul: 6 },
    bear: { rule: 'bear', r: 34, hp: 8, dur: 3, range: 240, dmgMul: 3, hurt: 0.13, down: 3, rest: 0.6, at: [22, -103], tip: [-145, -25] },
    scorpion: { rule: 'bear', big: 1, r: 34, hp: 8, dur: 3, range: 240, dmgMul: 3, hurt: 0.13, down: 3, rest: 0.6, at: [53, -226], tip: [-143, -28] },
    hooktruck: { rule: 'bear', big: 1, r: 34, hp: 8, dur: 3, range: 240, dmgMul: 3, hurt: 0.13, down: 3, rest: 0.6, at: [-159, -140], tip: [-277, -30] },
    gate: { rule: 'bear', big: 1, r: 34, hp: 8, dur: 3, range: 240, dmgMul: 3, hurt: 0.13, down: 3, rest: 0.6, at: [-46, -103], tip: [-206, -102] },
    gatecall: { rule: 'call', as: 'gate', say: 'hint.door', r: 34, hp: 8, dur: 3, down: 3, out: 0.6, open: 2.6, max: 3, doorDx: 90, gap: 70, at: [-84, -150] },
    bearcharge: { rule: 'rush', as: 'bear', say: 'hint.legs', saySide: true, r: 34, hp: 8, dur: 3.1, stand: 1.5, run: 1.6, down: 3, hop: 330, hopSec: 0.6, dmgMul: 3, hurt: 0.13, at: [8, -52] },
    barrel: { rule: 'toss', as: 'bear', say: 'hint.barrel', r: 34, hp: 8, dur: 3.1, lift: 2, fly: 1.1, down: 3, dmgMul: 3, hurt: 0.13, deck: [-60, -120], high: [-159, -215], arc: 110, boom: 70 },
    burrow: { rule: 'burrow', as: 'bear', say: 'hint.burrow', r: 34, hp: 8, dur: 3.5, dive: 0.5, run: 3, rise: 0.25, hit: 0.45, moundH: 40, down: 3, dmgMul: 3, hurt: 0.13, at: [0, -34] },
    truck: { type: 'truck', rule: 'charge', broke: 'skid', r: 34, hp: 5, speed: 185, see: 3.2, phoneMul: 0.9, size: 1, at: [0, -88], stag: [0.12, 0.45], dmgMul: 3, hurt: 0.09, stun: 0.6, fallR: 220, slide: 170, skid: 0.7, hpMul: 4 },
    cart: { type: 'cart', rule: 'blast', r: 28, hp: 3, speed: 200, see: 3.35, phoneMul: 0.9, size: 1.48, at: [17, -68], stag: [0.12, 0.35], dmgMul: 3, hurt: 0.07, boomR: 190, hpMul: 8 },
    bike: { type: 'bike', rule: 'shoot', r: 28, hp: 3, speed: 260, see: 3.1, phoneMul: 0.9, size: 1.15, at: [7, -99], muzzle: [-46, -145], x: [900, 1040], sway: 16, after: 1, hurt: 0.05, hpMul: 8 },
    slug: { r: 24, hp: 1, dur: 1.8, arc: 46, plateDmg: 7 },
    ant: { type: 'ant', rule: 'blast', r: 26, hp: 3, speed: 200, see: 3.35, phoneMul: 0.9, size: 1.16, at: [17, -23], stag: [0.12, 0.35], dmgMul: 3, hurt: 0.06, boomR: 170, hpMul: 14 },
    shield: { type: 'shield', rule: 'charge', broke: 'open', r: 32, hp: 5, speed: 175, see: 3.3, phoneMul: 0.9, size: 1, at: [22, -94], stag: [0.12, 0.3], dust: 0.22, dmgMul: 3, hurt: 0.08, stun: 0.6, down: 2.5, recoil: 24, hpMul: 12 },
    drone: { type: 'flyer', rule: 'carry', as: 'crow', r: 28, hp: 2, dur: 2.6, glide: 150, size: 1.33, minX: 660, dropX: [320, 450], drop: [-2, 68], hurt: 0.05, plateDmg: 18, runSpeed: 620, dipV: 320, fall: 0.6, stunR: 40, bounceR: 110, hpMul: 5 },
    patrol: { type: 'patrol', rule: 'shoot', r: 26, hp: 3, speed: 230, see: 3.1, phoneMul: 0.9, size: 1.3, at: [0, -45], muzzle: [-62, -80], x: [900, 1040], sway: 14, after: 1, hurt: 0.04, hpMul: 16 },
  };
  const M = D.MARK;
  const FIELD_RULES = { home: 1, warm: 1 };   // 이 지역은 떼 속의 멧돼지·까마귀를 골라 쓴다
  const isCharge = function (k) { return !!M[k] && (M[k].rule === 'charge' || M[k].rule === 'blast'); };   // 고리 = 기차까지 남은 거리
  const isMoving = function (k) { return k === 'slug' || isCharge(k) || (!!M[k] && (M[k].rule === 'shoot' || M[k].rule === 'rush' || M[k].rule === 'toss' || M[k].rule === 'burrow')); };   // 겨눠 쏜 총알이 고리를 따라간다

  let env = null;
  function use(e) { env = e; }

  function atOnce(day) {
    let n = 0;
    for (const k of M.atOnce) if (day >= k[0]) n = k[1];
    return n;
  }
  function init(b, seed) {
    b.marks = [];
    b.drops = [];
    b.markOn = !!M.zones[b.zone] && !(b.tune.floorMul === 0);
    b.slugs = [];
    b.markFx = [];   // 그리기용 잔효(미끄러지는 앞판 · 폭발 물결)
    b.markTurn = 0;
    b.markMet = {};
    b.markT = M.first;
    b.markRng = C.makeRng(C.hashSeed(seed, 'mark', b.day));
    b.markLast = null;
    b.markSeen = 0;
    b.stats.marks = { shown: 0, broken: 0, missed: 0, landed: 0, blocked: 0 };   // landed = 놓친 공격이 뒤칸에 닿음, blocked = 나무 장애물이 대신 맞음
  }
  function clear(b) {
    b.marks = [];
    b.drops = [];
    b.slugs = [];
    b.markFx = [];
    for (const e of b.enemies) { e.pat = null; e.lock = null; }
  }
  function release(b, e) {
    const l = e.lock;
    e.lock = null;
    if (l && l.doom && !e.dead) env.damageEnemy(b, e, e.hp * 4 + 1, 0, l.doom, e.x, e.y - e.h / 2, null);
  }

  function place(m) {
    const h = m.host, o = C.crowdOffset(h), x0 = m.x, y0 = m.y;
    m.x = h.x + (o ? o.dx : 0) + m.dx; m.y = h.y + (o ? o.dy : 0) + m.dy;
    m.sx = m.x - x0; m.sy = m.y - y0;   // 이번 틱에 움직인 거리(bullet 이 쓴다)
  }
  function add(b, who, host, dx, dy, dur) {
    const c = M[who], kind = c.as || who;
    const m = { id: b.nextId++, kind: kind, who: who, host: host, dx: dx, dy: dy, x: 0, y: 0, r: Math.max(c.r, b.markMinR || 0), hp: c.hp, maxHp: c.hp, t: dur, dur: dur, flash: 0, dead: false };
    place(m);
    m.sx = 0; m.sy = 0;
    b.marks.push(m);
    if (who === 'slug') return m;   // 날아오는 탄의 고리는 큰 공격 수에 넣지 않는다
    b.markSeen += 1;
    b.stats.marks.shown += 1;
    b.events.push({ t: 'markShow', id: m.id, kind: kind, x: m.x, y: m.y, r: m.r, dur: dur, say: c.say, side: c.saySide });
    return m;
  }

  function stopXOf(b, e) {
    const n = b.fence.layers.length;
    return F.carRightX + (n > 0 ? env.fenceGapOf(n) : 0) + env.reachOf(e);
  }
  function boarAt(e) { return { dx: 0, dy: -Math.round(e.h * 0.97) }; }   // 등 위: 고개를 숙인 머리가 가려지지 않게
  function wallOf(b, e) {
    let block = null;
    for (const br of b.barricades) if (!br.dead && br.x < e.x && (!block || br.x > block.x)) block = br;
    return { block: block, x: block ? block.x + block.w / 2 + env.reachOf(e) : stopXOf(b, e) };
  }
  function free(e) { return !e.dead && !e.pat && !(e.hold > 0) && !(e.frozen > 0) && !e.under; }
  function canBoar(b, e) { return free(e) && e.type === 'runner' && e.st === 'walk' && (e.charger || e.x >= M.boar.fromX); }
  function canCrow(b, e) { return free(e) && e.type === 'swift' && e.mode === 'approach' && e.x >= M.crow.minX && e.x <= (e.caller ? D.SCREEN.W - M.callIn : M.crow.maxX); }
  function canBear(b, e) {
    if (e.intro > 0) return false;   // 강한 적의 등장 장면
    const c = M[e.type]; return !!c && c.rule === 'bear' && free(e) && (e.st === 'walk' || e.st === 'cling') && e.x <= stopXOf(b, e) + c.range; }
  function canHomeBear(b, e) { return e.type === 'bear' && e.slamNext === undefined && canBear(b, e); }   // 등장한 강한 곰은 bigSlams 가 맡는다   // 큰곰만 감독의 차례를 따른다
  function pickOf(b, can) {
    const list = b.enemies.filter(function (e) { return can(b, e); });
    return list.length ? list[Math.floor(b.markRng() * list.length)] : null;
  }
  function busy(b) {
    let n = b.marks.length;
    for (const e of b.enemies) if (!e.dead && e.pat && e.pat.state === 'run') n += 1;
    for (const d of b.drops) if (!d.dead && !d.mine) n += 1;
    return n;
  }
  function startBoar(b, e) {
    const c = M.boar, d = D.ENEMIES[e.type], max0 = e.maxHp;
    e.hp *= c.hpMul; e.maxHp *= c.hpMul;   // 달려오는 동안 장비에 먼저 녹지 않게
    e.scale = c.size; e.w = Math.round(d.w * c.size); e.h = Math.round(d.h * c.size);   // 그림도 맞는 범위도 같은 배수
    e.x = Math.max(e.x, D.SCREEN.W + e.w / 2 + 2);   // 커진 몸도 화면 밖에서 시작한다
    e.mode = 'walk'; e.kb = 0; e.charger = false;
    e.row = 0;   // 맨 앞줄에서 달린다: 무리에 가리지 않는다
    const v = (b.day === 1 && b.markSeen === 0 ? c.firstSpeed : c.speed) * (b.markMinR > 0 ? c.phoneMul : 1);
    e.pat = { kind: 'boar', state: 'charge', max0: max0, v: v, stag: 0, dust: 0 };
    b.events.push({ t: 'boarCharge', id: e.id, x: e.x, y: e.y });
    const at = boarAt(e);
    e.pat.mark = add(b, 'boar', e, at.dx, at.dy, Math.max(0.1, (e.x - wallOf(b, e).x) / v));
  }
  function startCrow(b, e) {
    const c = M.crow, max0 = e.maxHp;
    e.hp *= c.hpMul; e.maxHp *= c.hpMul;
    e.pat = { kind: 'crow', state: 'hold', max0: max0, dropX: c.dropX[0] + b.markRng() * (c.dropX[1] - c.dropX[0]) };
    e.caller = false;
    b.events.push({ t: 'carry', id: e.id, x: e.x, y: e.y });
    e.pat.mark = add(b, 'crow', e, 0, 0, c.dur);
  }
  function bring(b, type) {
    for (let j = b.spawnIdx; j < b.total; j++) {
      const s = b.spawns[j];
      if (b.pulled[j] || s.type !== type || s.elite) continue;
      b.pulled[j] = 1; b.pulledAhead += 1;
      return env.spawnEnemy(b, s);
    }
    const d = D.ENEMIES[type], s = { type: type, seq: -1, row: 0 };
    if (d.kind === 'air') {
      s.alt = Math.round(d.altMin + b.markRng() * (d.altMax - d.altMin));
      s.hoverX = Math.round(d.hoverMin + b.markRng() * (d.hoverMax - d.hoverMin));
    }
    return env.spawnEnemy(b, s);
  }
  function enlarge(e, c) {
    const d = D.ENEMIES[e.type], max0 = e.maxHp;
    e.hp *= c.hpMul; e.maxHp *= c.hpMul;
    e.scale = c.size; e.w = Math.round(d.w * c.size); e.h = Math.round(d.h * c.size);
    e.x = D.SCREEN.W + e.w / 2 + 2;
    e.st = 'walk'; e.mode = 'walk'; e.kb = 0; e.row = 0; e.y = F.rowY[0];
    return max0;
  }
  function meet(b, kind) {
    const first = !b.markMet[kind] && (b.day - 1) % D.SEG_DAYS === 0;
    b.markMet[kind] = 1;
    return first ? M.firstSee : 0;
  }
  function startCharge(b, e, kind) {
    const c = M[kind], max0 = enlarge(e, c);
    const see = c.see + meet(b, kind);
    const v = Math.min(c.speed, (D.SCREEN.W - e.w / 2 - stopXOf(b, e)) / see) * (b.markMinR > 0 ? c.phoneMul : 1);
    e.pat = { kind: kind, state: 'charge', max0: max0, v: v, stag: 0, dust: 0, blink: 0 };
    b.events.push({ t: 'boarCharge', id: e.id, x: e.x, y: e.y });
    e.pat.mark = add(b, kind, e, c.at[0], c.at[1], Math.max(0.1, (e.x - wallOf(b, e).x) / v));
  }
  function startShooter(b, e, kind) {
    const c = M[kind], max0 = enlarge(e, c);
    const v = c.speed * (b.markMinR > 0 ? c.phoneMul : 1);
    const dur = (e.w + 2) / v + c.see + meet(b, kind);   // 앞의 항 = 몸이 다 들어올 때까지
    e.pat = { kind: kind, state: 'ride', max0: max0, v: v, at: c.x[0] + b.markRng() * (c.x[1] - c.x[0]), phase: 0, after: 0 };
    b.events.push({ t: 'boarCharge', id: e.id, x: e.x, y: e.y });
    e.pat.mark = add(b, kind, e, c.at[0], c.at[1], dur);
  }
  function startCarrier(b, e, kind) {
    const c = M[kind], d = D.ENEMIES[e.type], max0 = e.maxHp;
    e.hp *= c.hpMul; e.maxHp *= c.hpMul;
    e.scale = c.size; e.w = Math.round(d.w * c.size); e.h = Math.round(d.h * c.size);
    e.x = D.SCREEN.W + e.w / 2 + 2; e.mode = 'approach'; e.kb = 0;
    e.pat = { kind: kind, state: 'hold', max0: max0, dropX: c.dropX[0] + b.markRng() * (c.dropX[1] - c.dropX[0]) };
    b.events.push({ t: 'carry', id: e.id, x: e.x, y: e.y });
    e.pat.mark = add(b, kind, e, 0, 0, (e.w + 2) / c.glide + c.dur + meet(b, kind));
  }
  function launch(b, kind) {
    const c = M[kind], body = bring(b, c.type);
    if (c.rule === 'shoot') startShooter(b, body, kind);
    else if (c.rule === 'carry') startCarrier(b, body, kind);
    else startCharge(b, body, kind);
  }
  function shoot(b, e, kind) {
    const c = M.slug, at = wallOf(b, e), mz = M[kind].muzzle;
    const x = e.x + mz[0], y = e.y + mz[1];
    const h = { slug: true, x: x, y: y, x0: x, y0: y, x1: at.block ? at.block.x : F.carRightX, y1: at.block ? F.groundY - at.block.h * 0.6 : F.deckY + 36,
                t: 0, dur: c.dur, from: e, who: kind, block: at.block, mark: null, dead: false };
    b.slugs.push(h);
    h.mark = add(b, 'slug', h, 0, 0, c.dur);
    b.events.push({ t: 'scrapDrop', x: x, y: y });
  }
  function flySlug(b, h, dt) {
    h.t += dt;
    const k = Math.min(1, h.t / h.dur);
    h.x = h.x0 + (h.x1 - h.x0) * k;
    h.y = h.y0 + (h.y1 - h.y0) * k - Math.sin(Math.PI * k) * M.slug.arc;
    h.mark.t = Math.max(0, h.dur - h.t);
    if (k < 1) return;
    h.dead = true;
    const dmg = M.slug.plateDmg;
    if (h.block && !h.block.dead) {
      h.block.hp -= dmg; h.block.flash = 0.08;
      b.stats.marks.blocked += 1;
      b.events.push({ t: 'barricadeHit', x: h.block.x, y: h.y });
      if (h.block.hp <= 0) { h.block.dead = true; b.events.push({ t: 'barricadeBreak', x: h.block.x, y: h.y }); }
    } else {
      b.stats.marks.landed += 1;
      bigBlow(b, h.from, h.who, dmg, h.x, h.y, 'shot');
    }
    b.events.push({ t: 'scrapHit', x: h.x, y: h.y });
  }
  function selfBlast(b, e, def, block, kind) {
    const c = env.centerOf(e);
    e.dead = true;
    b.events.push({ t: 'crash', soft: true, x: c.x, y: c.y, type: e.type, elite: !!e.elite, air: false, foot: e.y, h: e.h, st: e.st, row: e.row || 0, w: e.w, scale: e.scale });
    b.events.push({ t: 'explosion', x: e.x - e.w / 3, y: c.y, r: 90, dmg: def.wallDmg, src: 'cart' });
    const dmg = def.wallDmg * M[kind].dmgMul;
    if (block) {
      block.hp -= dmg; block.flash = 0.08;
      b.stats.marks.blocked += 1;
      b.events.push({ t: 'barricadeHit', x: block.x, y: F.groundY - block.h / 2 });
      if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
    } else {
      b.stats.marks.landed += 1;
      bigBlow(b, e, kind, dmg, F.carRightX, F.groundY - e.h * 0.6, 'charge');
    }
    e.pat = null;
  }
  function letGo(b, e, mine) {
    const who = e.pat.kind, c = M[who];
    const x = e.x + c.drop[0], y = e.y + c.drop[1];
    const d = { x: x, y: y, y0: y, y1: mine ? F.groundY - 20 : F.deckY - 14, t: 0, dur: c.fall, mine: mine, from: e, who: who, dead: false };
    b.drops.push(d);
    e.hp = Math.max(1, e.hp / c.hpMul); e.maxHp = e.pat.max0;
    if (e.type === 'swift') { e.pat = null; e.mode = 'leave'; }
    else { e.pat = { kind: who, state: 'back', mine: mine, t: 0 }; e.mode = 'approach'; }   // 짐을 놓은 장면(맞아서 놓치면 맞는 장면)을 보인 뒤 평소 드론으로
    if (!mine) b.events.push({ t: 'scrapDrop', x: d.x, y: d.y });
  }
  function startBear(b, e) {
    const k = e.type, c = M[k];
    e.pat = { kind: k, state: 'wind', t: 0 };
    e.mode = 'wind'; e.kb = 0;
    if (e.doorOpenT) e.doorOpenT = 0;
    if (e.hooked) e.hooked = false;   // 갈고리 팔로 추를 치켜드니 걸었던 사슬은 풀린다. 내려친 뒤 다시 건다
    e.pat.mark = add(b, k, e, c.at[0], c.at[1], c.dur);
  }
  function canAlt(b, e) { return !(e.intro > 0) && free(e) && (e.st === 'walk' || e.st === 'cling') && e.x + e.w / 2 <= D.SCREEN.W; }
  function startCall(b, e, who) {
    const c = M[who];
    e.pat = { kind: who, state: 'call', t: 0 };
    e.mode = 'wind'; e.kb = 0; e.doorOpenT = 0;
    e.pat.mark = add(b, who, e, c.at[0], c.at[1], c.dur);
  }
  function startRush(b, e, who) {
    const c = M[who];
    e.pat = { kind: who, state: 'paw', t: 0, puff: 0 };
    e.mode = 'wind'; e.kb = 0;
    e.pat.mark = add(b, who, e, c.at[0], c.at[1], c.dur);
  }
  function rush(b, e, p, def, dt, edt) {
    const c = M[p.kind];
    e.kb = 0; p.t += edt;
    if (p.state === 'paw') {
      e.mode = 'wind'; p.puff -= edt;
      if (p.puff <= 0) { p.puff = 0.3; b.events.push({ t: 'boarPaw', x: e.x - e.w * 0.3, y: e.y }); }
      if (p.t >= c.stand) { p.state = 'rush'; p.t = 0; p.x0 = e.x; e.mode = 'walk'; p.puff = 0; }
    } else if (p.state === 'rush') {
      const at = wallOf(b, e), stop = Math.min(at.x, p.x0), q = Math.min(1, p.t / c.run);
      e.mode = 'walk'; e.y += Math.max(-40 * dt, Math.min(40 * dt, F.rowY[0] - e.y));
      e.x = p.x0 + (stop - p.x0) * q * q;
      p.puff -= edt;
      if (p.puff <= 0) { p.puff = 0.14; b.events.push({ t: 'boarPaw', x: e.x + e.w * 0.35, y: e.y }); }
      if (q < 1) return;
      if (p.mark && !p.mark.dead) missMark(b, p.mark);
      const dmg = def.wallDmg * c.dmgMul, block = at.block;
      if (block) {
        block.hp -= dmg; block.flash = 0.08; b.stats.marks.blocked += 1;
        if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
      } else {
        bigBlow(b, e, p.kind, dmg, F.carRightX, F.groundY - e.h * 0.6, 'charge');
        b.stats.marks.landed += 1;
      }
      b.events.push({ t: 'boarCrash', x: e.x - e.w / 2, y: e.y - e.h / 2 });
      p.state = 'bounce'; p.t = 0; p.x0 = e.x;
    } else {   // bounce
      const q = Math.min(1, p.t / c.hopSec);
      e.mode = 'attack';
      e.x = p.x0 + c.hop * q * (2 - q);
      if (q >= 1) { e.pat = null; e.mode = 'walk'; e.atkT = def.hitInterval; }
    }
  }
  function startToss(b, e, who) {
    const c = M[who];
    e.pat = { kind: who, state: 'lift', t: 0, bx: c.deck[0], by: c.deck[1], spin: 0 };
    e.mode = 'wind'; e.kb = 0;
    e.pat.mark = add(b, who, e, c.deck[0], c.deck[1], c.dur);
  }
  function toss(b, e, p, def, edt) {
    const c = M[p.kind];
    e.kb = 0; p.t += edt;
    if (p.state === 'lift') {
      const q = Math.min(1, p.t / c.lift), s = q * q * (3 - 2 * q);
      e.mode = 'wind';
      p.bx = c.deck[0] + (c.high[0] - c.deck[0]) * s; p.by = c.deck[1] + (c.high[1] - c.deck[1]) * s;
      if (p.t >= c.lift) { p.state = 'toss'; p.t = 0; }
    } else {
      const q = Math.min(1, p.t / c.fly), tx = F.carRightX - 20, ty = F.groundY - 100;
      e.mode = 'attack';
      p.bx = c.high[0] + (tx - e.x - c.high[0]) * q;
      p.by = c.high[1] + (ty - e.y - c.high[1]) * q - Math.sin(Math.PI * q) * c.arc;
      p.spin = -q * Math.PI * 3;
      if (q >= 1) {
        if (p.mark && !p.mark.dead) missMark(b, p.mark);
        b.events.push({ t: 'explosion', x: tx, y: ty, r: c.boom, src: 'skill', look: 'barrel' });
        bigBlow(b, e, p.kind, def.wallDmg * c.dmgMul, F.carRightX, F.groundY - e.h * 0.6, 'charge');
        b.stats.marks.landed += 1;
        e.pat = null; e.mode = 'walk'; e.atkT = def.hitInterval;
        return;
      }
    }
    if (p.mark && !p.mark.dead) { p.mark.dx = p.bx; p.mark.dy = p.by; }
  }
  function startBurrow(b, e, who) {
    const c = M[who];
    e.pat = { kind: who, state: 'dive', t: 0, puff: 0 };
    e.mode = 'wind'; e.kb = 0;
    e.pat.mark = add(b, who, e, c.at[0], c.at[1], c.dur);
  }
  function surface(e) {
    e.under = false; e.h = Math.round(D.ENEMIES[e.type].h * (e.scale || 1));
  }
  function burrow(b, e, p, def, edt) {
    const c = M[p.kind];
    e.kb = 0; p.t += edt; p.puff -= edt;
    if (p.puff <= 0 && p.state !== 'stab') { p.puff = 0.14; b.events.push({ t: 'boarPaw', x: e.x + 30, y: e.y }); }
    if (p.state === 'dive') {
      e.mode = 'wind';
      if (p.t >= c.dive) { p.state = 'tunnel'; p.t = 0; p.x0 = e.x; e.under = true; e.h = c.moundH; e.mode = 'walk'; }
    } else if (p.state === 'tunnel') {
      const at = wallOf(b, e), stop = Math.min(at.x, p.x0), q = Math.min(1, p.t / c.run);
      e.mode = 'walk'; e.x = p.x0 + (stop - p.x0) * q;
      if (q < 1) return;
      if (p.mark && !p.mark.dead) missMark(b, p.mark);
      surface(e);
      p.state = 'stab'; p.t = 0; e.mode = 'attack';
      b.events.push({ t: 'boarRoll', x: e.x, y: e.y });
    } else if (p.t >= c.hit) {
      const at = wallOf(b, e), dmg = def.wallDmg * c.dmgMul, block = at.block;
      if (block) {
        block.hp -= dmg; block.flash = 0.08; b.stats.marks.blocked += 1;
        if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
      } else {
        bigBlow(b, e, p.kind, dmg, F.carRightX, F.groundY - e.h * 0.6, 'slam');
        b.stats.marks.landed += 1;
      }
      b.events.push({ t: 'boarCrash', x: e.x - e.w / 2, y: e.y - e.h / 2 });
      e.pat = { kind: p.kind, state: 'rest', t: M.scorpion.rest };
    }
  }
  function letOut(b, h, c) {
    const alive = b.enemies.filter(function (x) { return !x.dead && x.fromGate; }).length;
    const x = h.x - c.doorDx;
    for (let i = 0; i < c.max - alive; i++) {
      const en = env.spawnEnemy(b, { type: 'patrol', seq: -1, row: i % F.rowY.length, alt: 0, hoverX: 0, unit: 'gate' + h.id + '-' + b.time });   // one squad
      en.x = x - i * c.gap; en.fromGate = true;
    }
    b.events.push({ t: 'gateOut', x: x, y: h.y });
  }
  function settle(b, dt) {
    for (const e of b.enemies) {
      if (!(e.slamK > 0) || (e.pat && (e.pat.state === 'slam' || e.pat.state === 'rest'))) continue;
      e.slamK = Math.max(0, e.slamK - dt / 0.35);
    }
  }
  function bigSlams(b, dt) {
    if (D.BOSS_DAYS[b.day]) return;
    for (const e of b.enemies) {
      if (!e.elite || !M[e.type] || !(M[e.type].big || (D.ELITE.alt[e.type] && e.slamNext !== undefined))) continue;
      e.slamT = (e.slamT || 0) - dt;
      if (e.slamT > 0) continue;
      const alt = D.ELITE.alt[e.type];
      if (alt && e.slamNext === false && !e.hooked) {   // 사슬을 걸고 있으면 던지지 않고 내려친다   // 두 번째 공격이 있는 놈은 내려치기와 번갈아. 등장한 놈의 첫 번은 두 번째 공격
        if (!canAlt(b, e)) continue;
        const rule = M[alt].rule;
        if (rule === 'rush') startRush(b, e, alt); else if (rule === 'toss') startToss(b, e, alt); else if (rule === 'burrow') startBurrow(b, e, alt); else startCall(b, e, alt);
        e.slamNext = true;
      } else {
        if (!canBear(b, e)) continue;
        startBear(b, e); e.slamNext = false;
      }
      const span = D.ELITE.gap || M.gap;   // an elite's own pause between big attacks (the warning time before each is not touched)
      e.slamT = span[0] + b.markRng() * (span[1] - span[0]);
    }
  }
  function call(b, kind) {
    let e;
    if (kind === 'boar') {
      if (b.enemies.some(function (x) { return !x.dead && x.charger && !x.pat; })) return;
      e = env.spawnEnemy(b, { type: 'runner', seq: -1, row: 0 });
      e.charger = true;
      e.x = F.spawnX;
    } else {
      if (b.enemies.some(function (x) { return !x.dead && x.caller && x.mode === 'approach' && x.x >= M.crow.minX; })) return;
      const a = D.ENEMIES.swift;
      e = env.spawnEnemy(b, { type: 'swift', seq: -1, alt: Math.round(a.altMin + b.markRng() * (a.altMax - a.altMin)), hoverX: 0 });
      e.caller = true;
      e.x = D.SCREEN.W + M.callOut;
    }
  }
  function direct(b, dt) {
    settle(b, dt);
    if (!b.markOn || b.practice || b.trip.arrived || !b.spawns.length) return;
    if (b.zone === 'warm' && (b.bossPending || (b.boss && !b.boss.dead))) return;   // 30일째 보스 싸움에는 나오지 않는다
    if (b.boss && !b.boss.dead && b.boss.type === 'digger') return;   // 15일째 굴착 기계 싸움에도: 표식은 기계의 빨간 표식 하나뿐(지역 개미 표식은 쉰다)
    if (b.trip.t <= b.trip.sec - M.stopBefore) bigSlams(b, dt);
    b.markT -= dt;
    if (b.markT > 0 || busy(b) >= atOnce(b.day) || b.trip.t > b.trip.sec - M.stopBefore) return;
    const beat = env.beatOf(b);
    if (beat === 'rest') return;   // 숨 고르기에는 새 빨간 표식을 내지 않는다
    const span = beat === 'surge' || beat === 'final' ? M.gapHot : M.gap;
    if (!FIELD_RULES[b.zone]) {   // 정한 순서로, 늘 화면 밖에서 데려온다
      if (env.quiet(b)) return;   // 파도 사이 숨 돌릴 때와 마지막 파도 뒤에는 새로 부르지 않는다
      const list = M.zones[b.zone], next = list[b.markTurn % list.length];
      launch(b, next);
      b.markTurn += 1;
      b.markLast = next;
      b.markT = span[0] + b.markRng() * (span[1] - span[0]);
      return;
    }
    let e = M.zones[b.zone].indexOf('bear') >= 0 ? pickOf(b, canHomeBear) : null;
    let kind = e ? 'bear' : null;
    if (!e) {
      const want = b.markLast === 'boar' && b.day >= D.UNLOCK.swift ? 'crow' : 'boar';
      const boar = pickOf(b, canBoar), crow = pickOf(b, canCrow);
      if (want === 'crow') {
        if (crow) { e = crow; kind = 'crow'; }
      } else if (boar) { e = boar; kind = 'boar'; }
      else if (crow) { e = crow; kind = 'crow'; }
      if (!e) { if (!env.quiet(b)) call(b, want); return; }
    }
    if (kind === 'boar') startBoar(b, e);
    else if (kind === 'crow') startCrow(b, e);
    else startBear(b, e);
    b.markLast = kind;
    b.markT = span[0] + b.markRng() * (span[1] - span[0]);
  }

  function hurtPts(b, m, pts) {
    if (m.dead || m.noHit) return;
    m.hp -= pts; m.flash = 0.08;
    if (isCharge(m.who) && m.host.pat) m.host.pat.stag = M[m.who].stag[0];   // 맞을 때마다 주춤한다
    b.events.push({ t: 'markHit', id: m.id, x: m.x, y: m.y, left: Math.max(0, m.hp) / m.maxHp });
    if (m.hp <= 1e-9) breakMark(b, m);
  }
  function kill(b, e, c) {   // 반드시 쓰러뜨리는 큰 피해를 주되, 뜨는 숫자는 실제로 깎인 체력만큼
    const left = e.hp, n = b.events.length;
    env.damageEnemy(b, e, e.hp * 4 + 1, 2, 'hero', c.x, c.y, null);
    for (let i = n; i < b.events.length; i++) if (b.events[i].t === 'hit' && b.events[i].id === e.id) b.events[i].dmg = left - Math.max(0, e.hp);
  }
  function breakMark(b, m) {
    if (m.dead) return;
    m.dead = true;
    if (m.kind !== 'slug') b.stats.marks.broken += 1;
    b.events.push({ t: 'markBreak', id: m.id, kind: m.kind, x: m.x, y: m.y, r: m.r });
    if (m.host) m.host.guard = false;   // 강한 적의 첫 공격이 끝났다
    const h = m.host, hero0 = b.stats.dmg.hero, c = M[m.who];
    if (m.kind === 'slug') {          // 날아오던 탄을 쏴 떨어뜨렸다
      h.dead = true;
      b.stats.marks.shot = (b.stats.marks.shot || 0) + 1;
    } else if (c.rule === 'shoot') {  // 넘어져 뒤로 구른다(markview 의 tumble 이 그린다)
      h.pat = null;
      const x = h.x, y = h.y, type = h.type, scale = h.scale;
      kill(b, h, env.centerOf(h));
      for (const ev of b.events) if (ev.t === 'kill' && ev.id === h.id) ev.tumble = true;   // 평소 잔해 그림은 겹쳐 그리지 않는다
      b.markFx.push({ kind: 'tumble', type: type, scale: scale, x: x, y: y, t: 0, dur: 1.1 });
    } else if (c.broke === 'skid') {  // 앞판이 떨어지며 뒤로 미끄러져(skid) 작은 적까지 쓰러뜨리고 터진다
      h.pat = { kind: m.who, state: 'skid', t: 0, x0: h.x, puff: 0 };
      h.kb = 0;
      b.markFx.push({ kind: 'plate', x: h.x - h.w * 0.36, y: h.y, w: h.w, h: h.h, t: 0, dur: 0.9 });
      b.events.push({ t: 'boarRoll', x: h.x, y: h.y });
    } else if (c.broke === 'open') {  // 방패가 젖혀져 down 초 동안 선 채로 두 배로 맞는다
      h.hp = Math.max(1, h.hp / c.hpMul); h.maxHp = h.pat.max0;
      h.pat = { kind: m.who, state: 'open', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      h.x += c.recoil;
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    } else if (c.rule === 'blast') {  // 그 자리에서 터져 둘레의 적이 함께 쓰러진다
      if (h.pat) h.maxHp = h.pat.max0;   // 평소 폭발(battle.js)이 부풀린 체력을 피해로 쓰지 않게
      h.pat = null;
      const at = env.centerOf(h);
      kill(b, h, at);
      for (const e of b.enemies) {
        if (e.dead || e === h || e.st === 'deck') continue;
        const q = env.centerOf(e);
        if (Math.hypot(q.x - at.x, q.y - at.y) > c.boomR) continue;
        if (e.role === 'swarm') kill(b, e, q);
        else env.damageEnemy(b, e, e.maxHp * 0.25, 2, 'hero', q.x, q.y, null);
      }
      if (!D.ENEMIES[h.type].boom) b.events.push({ t: 'explosion', x: at.x, y: at.y, r: 90, dmg: 0, src: 'cart' });   // 폭탄차는 평소 폭발이 따로 터진다
      b.markFx.push({ kind: 'wave', x: at.x, y: h.y, r: c.boomR, t: 0, dur: 0.42 });
    } else if (c.broke === 'fall') {
      h.pat = null;
      const x = h.x, y = h.y;
      kill(b, h, env.centerOf(h));
      for (const e of b.enemies) {
        if (e.dead || e === h || e.kind !== 'ground' || e.role !== 'swarm' || e.st === 'deck') continue;
        if (e.x >= x && e.x <= x + c.fallR) kill(b, e, env.centerOf(e));
      }
      b.events.push({ t: 'boarRoll', x: x, y: y, r: c.fallR });
    } else if (c.rule === 'carry') {
      letGo(b, h, true);
    } else if (c.rule === 'call') {   // 문이 걸려 아무것도 안 나오고 열린 채 멈춘다(약점)
      h.pat = { kind: m.who, state: 'jam', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    } else if (c.rule === 'toss') {   // 통이 그 자리에서 터지고 트럭이 멈춘다(약점)
      b.events.push({ t: 'explosion', x: m.x, y: m.y, r: c.boom, src: 'skill', look: 'barrel' });
      h.pat = { kind: m.who, state: 'down', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    } else if (c.rule === 'burrow') {   // 뒤집힌 채 튀어나온다(약점: 앞 갑옷 없음, 세 배)
      surface(h);
      h.pat = { kind: m.who, state: 'down', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    } else if (c.rule === 'rush') {   // 다리가 풀려 앞으로 넘어진다(약점)
      h.pat = { kind: m.who, state: 'down', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    } else if (c.rule === 'bear') {
      h.pat = { kind: m.who, state: 'down', t: c.down, dur: c.down };
      h.weakT = c.down; h.mode = 'down'; h.kb = 0;
      h.x += 46;
      if (h.st === 'cling') { h.st = 'walk'; h.y = typeof h.row === 'number' ? F.rowY[h.row] : F.groundY; }
      b.events.push({ t: 'bearDown', id: h.id, x: h.x, y: h.y });
    }
    b.stats.marks.dmg = (b.stats.marks.dmg || 0) + (b.stats.dmg.hero - hero0);
  }
  function missMark(b, m) {
    m.dead = true;
    b.stats.marks.missed += 1;
    b.events.push({ t: 'markMiss', id: m.id, kind: m.kind, x: m.x, y: m.y });
    if (m.host) m.host.guard = false;
    if (isCharge(m.who) || M[m.who].rule === 'rush' || M[m.who].rule === 'toss' || M[m.who].rule === 'burrow') return;   // 고리가 다 조인 순간이 곧 부딪힌 순간이다(enemy 의 charge)
    const h = m.host, c = M[m.who];
    if (c.rule === 'shoot') {      // 쏘고 나서 잠깐 더 나란히 달리다가 평소처럼 다가온다
      h.pat.mark = null; h.pat.after = c.after;
      shoot(b, h, m.who);
      return;
    }
    if (c.rule === 'call') { letOut(b, h, c); h.pat = { kind: m.who, state: 'out', t: c.out }; return; }
    h.lock = { doom: null };
    if (c.rule === 'bear') { h.pat.state = 'slam'; h.pat.t = 0.18; h.mode = 'attack'; }
    else { h.pat.state = 'run'; h.pat.v = Math.max(c.runSpeed, (h.x - h.pat.dropX) / M.runSec); }
  }
  function land(b, d) {
    d.dead = true;
    const c = M[d.who];
    if (!d.mine) {
      b.events.push({ t: 'scrapHit', x: d.x, y: d.y, fall: true });   // fall: game.js 가 착지 고리를 띄운다 (쏜 납탄의 scrapHit 와 구별)
      if (Math.abs(b.hero.x - d.x) <= c.stunR) b.hero.stunT = Math.max(b.hero.stunT, D.HERO.stunTime);
      bigBlow(b, d.from, d.who, c.plateDmg, d.x, d.y, 'scrap');
      b.stats.marks.landed += 1;
      release(b, d.from);
      return;
    }
    const hero0 = b.stats.dmg.hero;
    for (const e of b.enemies) {
      if (e.dead || e.kind !== 'ground' || e.st === 'deck' || Math.abs(e.x - d.x) > c.bounceR) continue;
      if (e.role === 'swarm') kill(b, e, env.centerOf(e));
      else env.damageEnemy(b, e, e.maxHp * 0.25, 2, 'hero', e.x, d.y, null);
    }
    b.events.push({ t: 'scrapBounce', x0: d.x, y0: d.y0, x: d.x, y: d.y, r: c.bounceR });
    b.stats.marks.dmg = (b.stats.marks.dmg || 0) + (b.stats.dmg.hero - hero0);
  }
  function bigBlow(b, e, kind, plate, x, y, why) {
    let dmg = b.wall.max * M[kind].hurt * (b.day === 1 ? M.day1Mul : 1);
    if (b.fence.layers.length) {
      dmg *= 1 - M.fenceCut;
      env.hitFence(b, e, { wallDmg: plate });
    }
    return env.hitWall(b, Math.round(dmg), x, y, why, e.type);
  }

  function enemy(b, e, def, dt, edt) {
    if (e.weakT > 0) e.weakT = Math.max(0, e.weakT - edt);
    if (e.lock) { e.kb = 0; e.frozen = 0; e.hold = 0; }
    if (e.frozen > 0) { e.frozen = Math.max(0, e.frozen - dt); e.vx = 0; e.vy = 0; return true; }
    const p = e.pat;
    if (!p) return false;
    const x0 = e.x, y0 = e.y;
    if (p.state === 'hold') {
      const c = M[p.kind], v = c.glide || def.speed * 0.6;
      e.x = Math.max(Math.min(e.x, c.minX), e.x - v * b.tune.enemySpeedMul * edt);
      if (e.alt < (b.markMinY || 0)) e.alt = Math.min(b.markMinY, e.alt + c.dipV * dt);   // 휴대폰: 위쪽 정보판 아래로 내려온다
      e.y = e.alt + Math.sin(b.time * 6 + e.bob) * 4;
    } else if (p.state === 'run') {   // 놓친 뒤의 움직임은 적 시간(edt, 뿔나팔 느림)이 아니라 dt 로 간다
      e.x -= p.v * dt;
      e.y = e.alt + Math.sin(b.time * 6 + e.bob) * 4;
      if (e.x <= p.dropX) { e.x = p.dropX; letGo(b, e, false); }
    } else if (p.state === 'back') {   // 물건을 놓은 드론이 제 자리로 물러난다
      e.kb = 0; p.t += edt;
      if (e.x < e.hoverX) e.x = Math.min(e.hoverX, e.x + 220 * edt);
      e.y = e.alt + Math.sin(b.time * 6 + e.bob) * 4;
      if (e.x >= e.hoverX && p.t >= 0.4) e.pat = null;
    } else if (p.state === 'paw' || p.state === 'rush' || p.state === 'bounce') {
      rush(b, e, p, def, dt, edt);
    } else if (p.state === 'lift' || p.state === 'toss') {
      toss(b, e, p, def, edt);
    } else if (p.state === 'dive' && p.kind === 'burrow' || p.state === 'tunnel' || p.state === 'stab') {
      burrow(b, e, p, def, edt);
    } else if (p.state === 'call') {
      e.kb = 0; p.t += edt;
    } else if (p.state === 'wind') {
      e.kb = 0;
    } else if (p.state === 'skid') {
      const c = M[p.kind], q = Math.min(1, (p.t += dt) / c.skid);
      e.kb = 0; e.mode = 'down';
      e.x = p.x0 + c.slide * q * (2 - q);
      const reach = q < 1 ? Math.min(c.fallR, e.x - p.x0 + e.w / 2) : c.fallR;
      for (const o of b.enemies) {
        if (o.dead || o === e || o.kind !== 'ground' || o.role !== 'swarm' || o.st === 'deck') continue;
        if (o.x >= p.x0 && o.x <= p.x0 + reach) kill(b, o, env.centerOf(o));
      }
      p.puff -= dt;
      if (p.puff <= 0) { p.puff = 0.07; b.events.push({ t: 'boarPaw', x: e.x - e.w * 0.3, y: e.y }); b.events.push({ t: 'boarPaw', x: e.x + e.w * 0.3, y: e.y }); }
      if (q >= 1) {
        const at = env.centerOf(e);
        e.pat = null;
        kill(b, e, at);
        b.events.push({ t: 'explosion', x: at.x, y: at.y, r: 90, dmg: 0, src: 'truck' });
      }
    } else if (p.state === 'charge') {
      e.kb = 0; e.mode = 'walk';
      e.y += Math.max(-40 * dt, Math.min(40 * dt, F.rowY[0] - e.y));
      const at = wallOf(b, e), block = at.block, stop = at.x, c = M[p.kind];
      e.x = Math.max(stop, e.x - p.v * (p.stag > 0 ? c.stag[1] : 1) * edt);
      p.stag = Math.max(0, p.stag - edt);
      p.dust += edt;
      if (c.dust && p.dust >= c.dust) { p.dust -= c.dust; b.events.push({ t: 'boarPaw', x: e.x + e.w * 0.35, y: e.y }); }
      if (p.mark) p.mark.t = (e.x - stop) / p.v;   // 고리 = 기차까지 남은 거리
      if (c.rule === 'blast' && p.mark) p.blink += edt * (2.5 + 11 * Math.max(0, 1 - p.mark.t / p.mark.dur));   // 가까울수록 빠르게 깜빡인다
      if (e.x <= stop) {
        if (p.mark && !p.mark.dead) missMark(b, p.mark);
        if (c.rule === 'blast') { selfBlast(b, e, def, block, p.kind); return true; }
        const dmg = def.wallDmg * c.dmgMul;   // 나무 장애물·방어벽이 깎이는 양
        if (block) {
          block.hp -= dmg; block.flash = 0.08;
          b.stats.marks.blocked += 1;
          b.events.push({ t: 'barricadeHit', x: block.x, y: F.groundY - block.h / 2 });
          if (block.hp <= 0) { block.dead = true; b.events.push({ t: 'barricadeBreak', x: block.x, y: F.groundY - block.h / 2 }); }
        } else {
          b.stats.marks.landed += 1;
          if (bigBlow(b, e, p.kind, dmg, F.carRightX, F.groundY - e.h * 0.6, 'charge') > 0) b.hero.stunT = Math.max(b.hero.stunT, c.stun);
        }
        b.events.push({ t: 'boarCrash', x: e.x - e.w / 2, y: e.y - e.h / 2 });
        e.hp = Math.max(1, e.hp / c.hpMul); e.maxHp = p.max0;
        e.pat = null; e.atkT = def.hitInterval;
      }
    } else if (p.state === 'ride') {
      e.kb = 0; e.mode = 'walk';
      e.y += Math.max(-40 * dt, Math.min(40 * dt, F.rowY[0] - e.y));
      p.phase += edt;
      const c = M[p.kind], goal = Math.max(wallOf(b, e).x, p.at + Math.sin(p.phase * 1.7) * c.sway);
      e.x = e.x > goal ? Math.max(goal, e.x - p.v * edt) : Math.min(goal, e.x + 60 * edt);
      if (p.after > 0) {
        p.after -= edt;
        if (p.after <= 0) { e.hp = Math.max(1, e.hp / c.hpMul); e.maxHp = p.max0; e.pat = null; e.atkT = def.hitInterval; }
      }
    } else if (p.state === 'slam') {
      e.kb = 0;
      const c = M[p.kind], stop = stopXOf(b, e);
      if (e.x > stop) e.x = Math.max(stop, e.x - (c.range / 0.18) * dt);
      p.t -= dt;
      e.slamK = Math.min(1, (e.slamK || 0) + dt / 0.18);
      e.slamDx = stop - env.reachOf(e) - c.tip[0] - (p.t <= 0 ? stop : e.x);
      if (p.t <= 0) e.slamK = 1;
      if (p.t <= 0) {
        e.x = stop;
        bigBlow(b, e, p.kind, def.wallDmg * c.dmgMul, F.carRightX, F.groundY - e.h * 0.6, 'slam');
        b.stats.marks.landed += 1;
        const o = C.crowdOffset(e);   // 불티는 그려진 무기 끝에서 튄다
        b.events.push({ t: 'bearSlam', x: e.x + o.dx + c.tip[0], y: e.y + o.dy + c.tip[1], by: p.kind });
        p.state = 'rest'; p.t = c.rest;
        release(b, e);
      }
    } else {   // rest · down · open
      e.kb = 0;
      p.t -= edt;
      if (p.t <= 0) { e.pat = null; e.mode = 'walk'; e.atkT = def.hitInterval; }
    }
    e.vx = dt > 0 ? (e.x - x0) / dt : 0;
    e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    return true;
  }

  function step(b, dt, edt) {
    direct(b, dt);
    for (const f of b.markFx) f.t += dt;
    b.markFx = b.markFx.filter(function (f) { return f.t < f.dur; });
    for (const h of b.slugs) if (!h.dead) flySlug(b, h, dt);
    if (b.slugs.some(function (h) { return h.dead; })) b.slugs = b.slugs.filter(function (h) { return !h.dead; });

    for (const m of b.marks) {
      if (m.dead) continue;
      m.flash = Math.max(0, m.flash - dt);
      const h = m.host;
      if (h.dead) { m.dead = true; continue; }        // 몸이 먼저 쓰러지면 공격도 없다
      place(m);
      if (isCharge(m.who) || m.kind === 'slug') continue;   // 고리는 남은 거리를 따라간다(enemy 의 charge · flySlug)
      if (!(h.frozen > 0)) m.t -= edt;
      if (m.t <= 0) missMark(b, m);
    }
    for (const d of b.drops) {
      if (d.dead) continue;
      d.t += d.mine ? edt : dt;
      const k = Math.min(1, d.t / d.dur);
      d.y = d.y0 + (d.y1 - d.y0) * k * k;
      if (k >= 1) land(b, d);
    }
    if (b.marks.some(function (m) { return m.dead; })) b.marks = b.marks.filter(function (m) { return !m.dead; });
    if (b.drops.some(function (d) { return d.dead; })) b.drops = b.drops.filter(function (d) { return !d.dead; });
  }

  function fire(b, bu, ax, ay) {
    for (const m of b.marks) {
      if (m.dead || Math.hypot(ax - m.x, ay - m.y) > m.r + M.aimPad) continue;
      bu.toMark = m.id;
      bu.toD = Math.hypot(m.x - bu.x, m.y - bu.y) + m.r;
      bu.ran = 0;
      return;
    }
  }
  function segDist(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay;
    const l = dx * dx + dy * dy;
    const k = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
    return Math.hypot(px - ax - dx * k, py - ay - dy * k);
  }
  function bullet(b, bu) {
    if (bu.owner !== 'hero') return false;
    if (bu.toMark) {
      bu.ran += Math.hypot(bu.x - bu.px, bu.y - bu.py);
      const to = b.marks.find(function (m) { return m.id === bu.toMark && !m.dead && isMoving(m.who); });
      if (to) { bu.x += to.sx; bu.px += to.sx; bu.y += to.sy; bu.py += to.sy; }
    }
    if (b.marks.length) {
      for (const m of b.marks) {
        if (m.dead || (bu.marked && bu.marked.indexOf(m.id) >= 0)) continue;
        if (segDist(bu.px, bu.py, bu.x, bu.y, m.x, m.y) > m.r) continue;
        (bu.marked || (bu.marked = [])).push(m.id);
        if (bu.toMark === m.id) bu.toMark = 0;
        if (bu.ammo === 'chill' && m.host) m.host.chillT = D.AMMO.chill.t;
        hurtPts(b, m, (M.hit[bu.gun] || 1) * (bu.ammo === 'stop' ? D.AMMO.stop.markMul : 1));
      }
    }
    if (!bu.toMark) return false;
    const alive = b.marks.some(function (m) { return m.id === bu.toMark && !m.dead; });
    if (!alive || bu.ran > bu.toD) { bu.toMark = 0; return false; }
    return true;
  }

  const api = { use: use, init: init, clear: clear, step: step, enemy: enemy, fire: fire, bullet: bullet, hurtPts: hurtPts, breakMark: breakMark, atOnce: atOnce, add: add };
  if (isNode) module.exports = api;
  else root.I4MARK = api;
})(typeof window !== 'undefined' ? window : globalThis);
