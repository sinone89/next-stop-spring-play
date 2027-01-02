(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const KIT = isNode ? require('./kit.js') : root.I4KIT;
  const D = isNode ? require('./data.js') : root.I4DATA;

  D.FAMILY_ORDER = ['gun', 'fire', 'slow', 'gear', 'skill', 'train'];
  D.FAMILIES = {
    gun: { name: '총', color: '#f2be48' }, fire: { name: '불', color: '#ff6a48' }, slow: { name: '발 묶기', color: '#7bc8e3' },
    gear: { name: '장비', color: '#c9b79a' }, skill: { name: '스킬', color: '#7be3b0' }, train: { name: '열차', color: '#9ccf5f' },
  };

  function have(id, fam, def) {
    const c = D.CHARMS[id];
    KIT.passive(id, Object.assign({ name: c.name, desc: c.desc, fam: fam }, def));
  }

  function add(id, fam, name, desc, def) { KIT.passive(id, Object.assign({ name: name, desc: desc, fam: fam }, def)); }
  const V = function (id) { return D.CHARMS[id]; };
  function sound(b, name, shake) { b.events.push({ t: 'kitSfx', name: name, shake: shake || 0 }); }
  function byGear(owner) { return typeof owner === 'string' && owner.indexOf('eq:') === 0 && owner !== 'eq:burn'; }
  function burnDps(b, dps) { return dps * b.tune.bulletDmgMul; }
  function counter(b, name, color, of, now) { (b.counts || (b.counts = [])).push({ name: name, color: color, of: of, now: now }); }
  function chips(ctx, x, y, t, life, color, n, w, h) {
    const k = 1 - t / life;
    ctx.fillStyle = color; ctx.globalAlpha = Math.min(1, t / life * 2);
    for (let i = 0; i < n; i++) {
      const a = -2.6 + 2.1 * i / Math.max(1, n - 1), r = 12 + 46 * k * (1 + (i % 3) * 0.2);
      ctx.save();
      ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r + 70 * k * k); ctx.rotate(a + k * 7);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  function shave(b, sec) {
    let used = 0;
    for (const s of b.skills || []) {
      if (!(s.cd > 0) || !(sec > 0)) continue;
      s.cd = Math.max(0, s.cd - sec); used = sec;
      if (s.cd === 0) b.events.push({ t: 'skillReady', slot: s.slot });
    }
    return used;
  }
  function smoke(ctx, b, alpha, size) {
    const m = KIT.api.muzzle(b);
    ctx.fillStyle = '#4e4741';
    for (let i = 0; i < 3; i++) {
      const k = (b.time * 1.6 + i / 3) % 1;
      ctx.globalAlpha = alpha * (1 - k);
      ctx.beginPath(); ctx.arc(m.mx + k * 18 * (i - 1), m.my - 8 - k * 44, size * (0.6 + k), 0, Math.PI * 2); ctx.fill();
    }
  }

  have('sight', 'gun', {
    dmg: function (b, t, bu, dmg) { return bu.owner === 'hero' && t.hp >= t.maxHp ? dmg * D.CHARMS.sight.mul : dmg; },
  });
  have('piercer', 'gun', { values: { blastMul: 1.2 }, stats: function (g) { if (g.blast) g.blast *= D.CHARMS.piercer.blastMul; } });
  have('barrel', 'gun');
  have('belt', 'gun');
  have('lastShot', 'gun');
  have('sharpEye', 'gun');
  have('quickHands', 'gun');
  have('incend', 'fire');
  add('hotplate', 'fire', '달궈진 철판', '꼬리칸을 때린 적에게\n불이 붙는다', {
    values: { burn: 24, burnTime: 3 },
    wall: function (b, dmg, why, src) {
      const kind = src || why, o = b.boss;
      let who = o && !o.dead && o.type === kind ? o : null;
      if (!who) {
        const x = D.FIELD.carRightX;
        for (const e of b.enemies) if (!e.dead && e.type === kind && (!who || Math.abs(e.x - x) < Math.abs(who.x - x))) who = e;
      }
      if (who) { KIT.api.ignite(b, who, burnDps(b, V('hotplate').burn), V('hotplate').burnTime); b.plateT = 0.4; }
      return dmg;
    },
    tick: function (b, dt) { if (b.plateT > 0) b.plateT -= dt; },
    drawFront: function (ctx, b) {   // 달아오른 철판에서 튀는 불티
      if (b.plateT > 0) chips(ctx, D.FIELD.carRightX, D.FIELD.deckY + 30, b.plateT, 0.4, '#ff8a3c', 6, 5, 5);
    },
  });
  add('spark', 'fire', '점화 장치', '장비에 처음 맞은 적에게\n반드시 불이 붙는다', {
    values: { burn: 18, burnTime: 3 },
    hit: function (b, t, owner) {
      if (!byGear(owner) || t.dead || t.sparked) return;
      t.sparked = true;
      KIT.api.ignite(b, t, burnDps(b, V('spark').burn), V('spark').burnTime);
    },
  });
  add('powder', 'fire', '화약 상자', '열 번째로 쓰러지는 적마다\n터지며 둘레를 태운다', {
    values: { every: 10, radius: 110, dmg: 45, burn: 18, burnTime: 3 },
    start: function (b) {
      b.powderN = 0;
      counter(b, '화약 상자', D.FAMILIES.fire.color, V('powder').every, function () { return b.powderN % V('powder').every; });
    },
    kill: function (b, e) {
      const P = V('powder');
      b.powderN = (b.powderN || 0) + 1;
      if (b.powderN % P.every) return;
      const c = KIT.api.centerOf(e), near = [];
      for (const t of KIT.api.targets(b)) {
        const r = KIT.api.rectOf(t), dx = c.x - Math.max(r.x0, Math.min(r.x1, c.x)), dy = c.y - Math.max(r.y0, Math.min(r.y1, c.y));
        if (dx * dx + dy * dy <= P.radius * P.radius) near.push(t);
      }
      KIT.api.burst(b, c.x, c.y, P.radius, P.dmg * b.tune.bulletDmgMul, 20, 'eq:burn');
      for (const t of near) if (!t.dead) KIT.api.ignite(b, t, burnDps(b, P.burn), P.burnTime);
      sound(b, 'bomb');
    },
  });
  have('windReload', 'slow');
  add('sticky', 'slow', '끈끈이 덫', '꼬리칸 가까이 온 적이\n느려진다', {
    values: { reach: 220 },
    tick: function (b) {
      const edge = D.FIELD.carRightX + V('sticky').reach;
      for (const e of KIT.api.targets(b)) if (e !== b.boss && e.x < edge) e.chillT = Math.max(e.chillT || 0, 0.2);
    },
    drawBack: function (ctx, b) {   // 발밑에 늘어붙은 기름 덩어리
      const edge = D.FIELD.carRightX + V('sticky').reach;
      ctx.fillStyle = '#c98a1c'; ctx.strokeStyle = '#2e1c06'; ctx.lineWidth = 3; ctx.globalAlpha = 0.96;
      for (const e of b.enemies) {
        if (e.dead || e.kind !== 'ground' || e.x >= edge) continue;
        for (const q of [[0, 2, e.w * 0.72, 13], [-e.w * 0.66, 6, 17, 8], [e.w * 0.68, 5, 14, 7]]) {
          ctx.beginPath(); ctx.ellipse(e.x + q[0], e.y + q[1], q[2], q[3], 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },
  });
  add('heavyShot', 'slow', '중량탄', '총에 맞은 적이\n잠깐 느려진다', {
    values: { time: 0.5 },
    hit: function (b, t, owner) { if (owner === 'hero' && !t.dead) t.chillT = Math.max(t.chillT || 0, V('heavyShot').time); },
  });
  add('lasso', 'slow', '올가미', '몇 초마다 가장 가까운\n적을 묶는다', {
    values: { every: 6, hold: 1.6, bigHold: 0.8 },
    start: function (b) { b.lassoT = 2; b.lassoE = null; },
    tick: function (b, dt) {
      b.lassoT -= dt;
      if (b.lassoT > 0) return;
      let who = null;
      for (const e of KIT.api.targets(b)) if (e !== b.boss && !(e.hold > 0) && (!who || e.x < who.x)) who = e;
      if (!who) return;   // 묶을 것이 없으면 나타나는 대로 묶는다
      const kind = D.ENEMIES[who.type], big = who.elite || who.type === 'truck' || who.type === 'shield' || (kind && kind.big);
      who.hold = big ? V('lasso').bigHold : V('lasso').hold;
      b.lassoE = who; b.lassoT = V('lasso').every;
      sound(b, 'cling');
    },
    drawFront: function (ctx, b) {   // 꼬리칸에서 던진 밧줄과 고리
      const e = b.lassoE;
      if (!e || e.dead || !(e.hold > 0)) return;
      const r = KIT.api.rectOf(e), cx = (r.x0 + r.x1) / 2, cy = r.y0 + (r.y1 - r.y0) * 0.62, rx = (r.x1 - r.x0) * 0.46;
      const x0 = D.FIELD.carRightX, y0 = D.FIELD.deckY;
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        ctx.strokeStyle = i ? '#c9a266' : '#4a3520'; ctx.lineWidth = i ? 4 : 8;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + cx - rx) / 2, Math.max(y0, cy) + 24, cx - rx, cy); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, 9, -0.08, 0, Math.PI * 2); ctx.stroke();
      }
    },
  });
  have('tuneUp', 'gear');
  add('doubleLoad', 'gear', '가속 장치', '장비가 다섯 번 움직일 때마다\n한 번 더 움직인다', {
    values: { every: 5, delay: 0.25, wait: 3 },
    start: function (b) {
      b.dblN = 0; b.dblQ = [];
      counter(b, '가속 장치', D.FAMILIES.gear.color, V('doubleLoad').every, function () { return b.dblN % V('doubleLoad').every; });
    },
    equip: function (b, q) {
      if (b.dblNow) return;   // 한 번 더 움직인 것은 세지 않는다
      b.dblN = (b.dblN || 0) + 1;
      if (b.dblN % V('doubleLoad').every === 0) (b.dblQ || (b.dblQ = [])).push({ q: q, t: V('doubleLoad').delay, left: V('doubleLoad').wait });
    },
    tick: function (b, dt) {
      if (b.dblT > 0) b.dblT -= dt;
      const list = b.dblQ;
      if (!list || !list.length) return;
      for (let i = list.length - 1; i >= 0; i--) {
        const d = list[i];
        d.t -= dt;
        if (d.t > 0) continue;
        d.left -= dt;
        b.dblNow = true;
        const done = KIT.api.castGear(b, d.q);   // 맞힐 것이 없으면 잠깐 기다린다
        b.dblNow = false;
        if (done) { b.dblT = 0.4; b.dblAt = d.q.id; sound(b, 'reloadEnd'); }
        if (done || d.left <= 0) list.splice(i, 1);
      }
    },
    drawFront: function (ctx, b) {   // 한 번 더 움직인 장비에서 탄피가 튄다
      if (!(b.dblT > 0)) return;
      const m = KIT.api.muzzleOfTail(b.dblAt, b);
      chips(ctx, m.x, m.y, b.dblT, 0.4, '#f0b838', 7, 13, 6);
    },
  });
  add('grease', 'gear', '윤활유', '장비 피해가 늘어난다', {
    values: { mul: 1.25 },
    start: function (b) {
      for (const q of b.equip) {
        const eff = Object.assign({}, q.eff);
        for (const k of ['dmg', 'burn', 'dps']) if (eff[k]) eff[k] *= V('grease').mul;
        q.eff = eff;
      }
    },
  });
  add('wire', 'gear', '보조 전원', '총으로 쓰러뜨리면\n장비 대기 시간이 준다', {
    values: { cut: 0.4, cap: 1.2 },   // cap: 1초에 줄어드는 가장 큰 양
    start: function (b) { b.wireBank = V('wire').cap; },
    tick: function (b, dt) {
      b.wireBank = Math.min(V('wire').cap, b.wireBank + V('wire').cap * dt);
      if (b.wireT > 0) b.wireT -= dt;
    },
    kill: function (b, e, owner) {
      if (owner !== 'hero' || !(b.wireBank > 0)) return;
      const cut = Math.min(V('wire').cut, b.wireBank);
      let used = false;
      for (const q of b.equip) if (q.interval !== null && q.timer > 0) { q.timer = Math.max(0, q.timer - cut); used = true; }
      if (used) { b.wireBank -= cut; b.wireT = 0.3; }
    },
    drawFront: function (ctx, b) {   // 장비로 흘러드는 굵은 전기 갈래
      if (!(b.wireT > 0)) return;
      ctx.lineJoin = 'round';
      for (const q of b.equip) {
        if (q.interval === null) continue;
        const m = KIT.api.muzzleOfTail(q.id, b);
        for (let i = 0; i < 2; i++) {
          ctx.strokeStyle = i ? '#eaf6ff' : '#3f7fd0'; ctx.lineWidth = i ? 5 : 13;
          ctx.beginPath(); ctx.moveTo(m.x - 26, m.y + 34);
          for (let k = 1; k <= 4; k++) ctx.lineTo(m.x - 26 + k * 7 + (k % 2 ? 9 : -9) * Math.sin(b.time * 90 + k), m.y + 34 - k * 8.5);
          ctx.stroke();
        }
      }
    },
  });
  add('clock', 'skill', '회중시계', '스킬 대기 시간이 준다', {
    values: { cut: 0.15 },
    start: function (b) { for (const s of b.skills || []) s.max *= 1 - V('clock').cut; },
  });
  add('spareMag', 'skill', '예비 탄창', '스킬을 쓰면\n탄창이 가득 찬다', {
    skill: function (b) {
      const h = b.hero, mag = KIT.api.gunStats(b).mag;
      if (!(mag > h.ammo[h.gun]) && !(h.reloadT > 0)) return;
      h.ammo[h.gun] = Math.max(h.ammo[h.gun], mag); h.reloadT = 0;
      b.spareT = 0.5;
      sound(b, 'reload');
    },
    tick: function (b, dt) { if (b.spareT > 0) b.spareT -= dt; },
    drawFront: function (ctx, b) {
      if (!(b.spareT > 0)) return;
      const m = KIT.api.muzzle(b);
      chips(ctx, m.mx - 30, m.my, b.spareT, 0.5, '#f0b838', 7, 12, 5);
    },
  });
  add('afterglow', 'skill', '후속 사격', '스킬을 쓴 뒤 몇 초\n총이 더 아프다', {
    values: { time: 4, mul: 1.3 },
    skill: function (b) { b.glowT = V('afterglow').time; },
    tick: function (b, dt) { if (b.glowT > 0) b.glowT -= dt; },
    dmg: function (b, t, bu, dmg) { return b.glowT > 0 && bu.owner === 'hero' ? dmg * V('afterglow').mul : dmg; },
    drawFront: function (ctx, b) { if (b.glowT > 0) smoke(ctx, b, 0.9, 11); },
  });
  add('momentum', 'skill', '기세', '적을 쓰러뜨릴 때마다\n스킬 대기 시간이 조금 준다', {
    values: { cut: 0.4, cap: 1.2 },   // cap: 1초에 줄어드는 가장 큰 양
    start: function (b) { b.momBank = V('momentum').cap; },
    tick: function (b, dt) { b.momBank = Math.min(V('momentum').cap, b.momBank + V('momentum').cap * dt); },
    kill: function (b) { b.momBank -= shave(b, Math.min(V('momentum').cut, b.momBank)); },
  });
  have('pearlKill', 'train');
  have('luckyWall', 'train', {
    start: function (b) {   // 남은 수를 적는다. 다 쓰면 숨긴다
      const of = V('luckyWall').hits;
      counter(b, '말발굽', D.FAMILIES.train.color, of, function () { const n = of - (b.shoes || 0); return n > 0 ? n : null; });
    },
    wall: function (b, dmg) {   // 전투마다 처음 세 번
      if (!(dmg > 0) || (b.shoes || 0) >= D.CHARMS.luckyWall.hits) return dmg;
      b.shoes = (b.shoes || 0) + 1;
      return 0;
    },
  });
  have('thickWall', 'train');
  add('patchKit', 'train', '수리 공구', '정차할 때마다\n꼬리칸을 수리한다', {
    values: { heal: 60 },
    mend: function (state, tune, hp, max) { return Math.min(max, hp + V('patchKit').heal); },
  });

  const GUN = { time: 3, mul: 1.12 };
  KIT.bonus('gun', {
    name: '총 덤', desc: '장전 직후 몇 초 더 아프다', values: GUN,
    reloaded: function (b) { b.fullT = GUN.time; },
    tick: function (b, dt) { if (b.fullT > 0) b.fullT -= dt; },
    dmg: function (b, t, bu, dmg) { return b.fullT > 0 && bu.owner === 'hero' ? dmg * GUN.mul : dmg; },
    drawFront: function (ctx, b) { if (b.fullT > 0) smoke(ctx, b, 0.65, 8); },
  });
  const FIRE = { mul: 1.6 };
  KIT.bonus('fire', {
    name: '불 덤', desc: '불 피해가 크게 늘어난다', values: FIRE,
    start: function (b) { b.burnMul = (b.burnMul || 1) * FIRE.mul; },
  });
  const SLOW = { more: 0.25 };
  KIT.bonus('slow', {
    name: '발 묶기 덤', desc: '느려지거나 묶인 적이 더 아파한다', values: SLOW,
    start: function (b) { b.ctrlBonus = (b.ctrlBonus || 0) + SLOW.more; },
  });
  const GEAR = { cut: 0.6, cap: 1.5 };   // cap: 1초에 줄어드는 가장 큰 양
  KIT.bonus('gear', {
    name: '장비 덤', desc: '장비가 쓰러뜨려도 스킬 대기 시간이 준다', values: GEAR,
    start: function (b) { b.gearBank = GEAR.cap; },
    tick: function (b, dt) { b.gearBank = Math.min(GEAR.cap, b.gearBank + GEAR.cap * dt); },
    kill: function (b, e, owner) { if (byGear(owner)) b.gearBank -= shave(b, Math.min(GEAR.cut, b.gearBank)); },
  });
  const SKILL3 = { every: 3 };
  KIT.bonus('skill', {
    name: '스킬 덤', desc: '세 번째 쓸 때마다 바로 다시 준비된다', values: SKILL3,
    start: function (b) {
      b.skillUses = 0;
      counter(b, '스킬 덤', D.FAMILIES.skill.color, SKILL3.every, function () { return b.skillUses % SKILL3.every; });
    },
    skill: function (b, s) {
      b.skillUses = (b.skillUses || 0) + 1;
      if (b.skillUses % SKILL3.every) return;
      s.cd = 0;
      b.events.push({ t: 'skillReady', slot: s.slot });
    },
  });
  const TRAIN = { safe: 2 };
  KIT.bonus('train', {
    name: '열차 덤', desc: '하루 한 번 꼬리칸이 부서질 공격을 버틴다', values: TRAIN,
    start: function (b) { counter(b, '열차 덤', D.FAMILIES.train.color, 1, function () { return b.braced ? null : 1; }); },
    wall: function (b, dmg) {
      if (b.braced || !(dmg > 0) || dmg < b.wall.hp) return dmg;
      b.braced = true; b.bracedT = 0.7;
      b.perk.safeT = Math.max(b.perk.safeT, TRAIN.safe);
      sound(b, 'bump', 6);
      return Math.max(0, b.wall.hp - 1);
    },
    tick: function (b, dt) { if (b.bracedT > 0) b.bracedT -= dt; },
    drawFront: function (ctx, b) {   // 꼬리칸 끝에서 튀는 쇠 조각
      if (b.bracedT > 0) chips(ctx, D.FIELD.carRightX, D.FIELD.deckY + 20, b.bracedT, 0.7, '#9aa3ad', 9, 11, 7);
    },
  });

  function drawCounts(ctx, b, y, text, box, zoom) {   // zoom: 휴대전화에서 글이 읽히게 왼쪽 위를 잡고 키운다
    const list = b.counts;
    if (!list) return;
    let row = 0;
    ctx.save(); ctx.translate(20, y); ctx.scale(zoom || 1, zoom || 1); ctx.translate(-20, -y);
    for (let i = 0; i < list.length; i++) {
      const c = list[i], n = c.now();
      if (n === null) continue;
      const top = y + row * 30, cy = top + 13;
      box(20, top, 138, 26, 8, 'rgba(20,24,38,0.82)');
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3a4054'; ctx.beginPath(); ctx.arc(34, cy, 8, 0, Math.PI * 2); ctx.stroke();
      if (n > 0) { ctx.strokeStyle = c.color; ctx.beginPath(); ctx.arc(34, cy, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n / c.of); ctx.stroke(); }
      text(c.name, 50, top + 18, 13, '#ffffff', 'left');
      if (c.of > 1) text(n + '/' + c.of, 150, top + 18, 13, c.color, 'right');
      row++;
    }
    ctx.restore();
  }

  const out = { drawCounts: drawCounts };
  if (isNode) module.exports = out;
  else root.I4PASSIVES = out;
})(typeof window !== 'undefined' ? window : globalThis);
