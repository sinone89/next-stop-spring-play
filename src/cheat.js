(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  const C = isNode ? require('./core.js') : root.I4CORE;
  const B = isNode ? require('./battle.js') : root.I4BATTLE;
  const F = D.FIELD;
  const K = D.CHEAT;

  const state = { speed: 1, god: false };
  function T(k) { return Object.prototype.hasOwnProperty.call(D.TEXT, k) ? D.TEXT[k] : k; }

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function makeBot(seed) {
    const rng = mulberry(seed >>> 0 || 4242);
    const mem = { id: null, wait: 0, time: 0 };
    function pick(b) {
      let t = null, tv = Infinity;
      const h = b.hero;
      for (const e of b.enemies) {
        if (e.dead || e.mode === 'leave' || e.x - e.w / 2 > D.SCREEN.W) continue;
        if (K.botRange > 0 && e.x - h.x > K.botRange) continue;
        const v = (e.st === 'deck' ? -2000 : e.st === 'cling' ? -1000 : 0) + Math.abs(e.x - h.x);
        if (v < tv) { tv = v; t = e; }
      }
      if (!t && B.bossAlive(b) && b.boss.x - b.boss.w / 2 < D.SCREEN.W && (b.boss.type !== 'shark' || b.boss.exposed)) t = b.boss;
      return t;
    }
    function aim(b, t) {
      const g = B.gunStats(b), m = B.muzzleOfHero(b), c = B.centerOf(t);
      let tx = c.x, ty = c.y;
      for (let i = 0; i < 3; i++) {
        const s = Math.hypot(tx - m.x, ty - m.y) / g.speed;
        tx = c.x + (t.vx || 0) * s;
        ty = c.y + (t.vy || 0) * s;
      }
      if (t.kind === 'ground') ty = Math.min(ty, F.groundY - 4);
      return { x: tx, y: ty - C.windPush(b) };   // the reticle shows the push, so aim against it
    }
    return function (b) {
      const h = b.hero, t = pick(b);
      const inp = { moveX: 0, aimX: 900, aimY: 400, fire: false, reload: false };
      for (const bo of b.bombs.concat(b.shells)) {
        if (bo.dead || Math.abs(h.x - bo.tx) > bo.r + 8) continue;
        const dir = h.x >= bo.tx ? 1 : -1;
        inp.moveX = (h.x + dir * 40 > F.heroMaxX || h.x + dir * 40 < F.heroMinX) ? -dir : dir;
        break;
      }
      if (!inp.moveX) {
        const home = F.heroMaxX - 20;
        if (Math.abs(h.x - home) > 8) inp.moveX = h.x < home ? 1 : -1;
      }
      if (!t) {
        if (h.ammo[h.gun] < B.gunStats(b).mag) inp.reload = true;
        return inp;
      }
      const a = aim(b, t);
      inp.aimX = a.x + (rng() * 2 - 1) * K.botAimErr; inp.aimY = a.y + (rng() * 2 - 1) * K.botAimErr; inp.fire = true;
      if (b.time < mem.time) { mem.id = null; mem.time = 0; }
      const dtb = b.time - mem.time; mem.time = b.time;
      if (mem.id !== t.id) { mem.id = t.id; mem.wait = K.botRetarget; }
      if (mem.wait > 0) { mem.wait -= dtb; inp.fire = false; }
      return inp;
    };
  }

  function weakestSlot(st, keepTag) {
    let best = -1, bv = Infinity;
    st.equip.forEach(function (e, i) {
      const card = C.cardById(e.id);
      if (keepTag && card.tags.indexOf(keepTag) >= 0) return;
      const v = (card.tags.length ? 1000 : 0) + (e.paid || 0);
      if (v < bv) { bv = v; best = i; }
    });
    return best;
  }
  function shopRush(st, tag) {
    C.openShop(st);
    const wants = [];
    for (const id of st.shop.cards) {
      const card = C.cardById(id);
      const mode = C.buyMode(st, card);
      if (mode === 'maxed') continue;
      if (card.kind === 'companion') { if (mode === 'hire' || mode === 'levelUp') wants.push({ id: id, score: 20 }); continue; }
      const inTag = card.tags.indexOf(tag) >= 0;
      if (mode === 'equip') wants.push({ id: id, score: inTag ? 100 : 5 });
      else if (mode === 'levelUp') wants.push({ id: id, score: inTag ? 60 : 10 });
      else if (mode === 'replace' && inTag) { const idx = weakestSlot(st, tag); if (idx >= 0) wants.push({ id: id, score: 90, replace: idx }); }
    }
    wants.sort(function (a, b) { return b.score - a.score; });
    for (const w of wants) {
      const r = C.buyCard(st, w.id, undefined, w.replace === undefined ? undefined : { replaceIndex: w.replace });
      if (r.ok) return w.id;
    }
    return null;
  }
  function nightRush(st) {
    C.enterNight(st);
    const id = C.stationNow(st);
    if (id) { let arg; if (id === 'green') arg = (st.wall.hp / C.wallMax(st) < 0.8) ? 'heal' : 'scrap'; C.nightAct(st, 'station', 'act', arg); }
    C.nightAct(st, 'blow', 'fuel');
    C.nightAct(st, 'sail', 'heal');
    C.nightAct(st, 'hut', 'sleep');
    C.departNight(st);
  }

  function tagOf(st) {
    const lc = C.cardById(D.HEROES[st.heroId || D.HERO_DEFAULT].card);
    return lc.tags.length ? lc.tags[0] : D.TAG_ORDER[st.seed % D.TAG_ORDER.length];
  }
  function freshLike(run, village, tune) {
    const nr = C.newRun(run.seed, tune, village, { hero: run.heroId, comp: run.comps && run.comps[0] ? run.comps[0].type : undefined,
                                                   boxes: run.boxes, treeDays: run.treeDays });
    nr.cheat = true;
    if (run.trail) nr.trail = run.trail.slice();   // the same way over the route map
    return nr;
  }
  function playDay(st, bot, tune) {
    if (st.day >= D.DAYS_TOTAL) return false;
    const b = B.createBattle(st, tune);
    b.god = true;
    while (!b.result && b.time < K.botMaxT) B.step(b, bot(b), K.botDt);
    if (!b.result) B.killAll(b);
    const sum = B.summary(b);
    C.settleDay(st, sum, tune);
    const nx = C.afterSettle(st);
    if (nx === 'final') return false;
    if (nx === 'charm') {
      const ch = C.drawLoot(st);
      if (ch.length) C.pickLoot(st, ch[0]);
      if (C.afterCharm(st) === 'night') { nightRush(st); return true; }
    }
    shopRush(st, tagOf(st));
    C.advanceDay(st);
    return true;
  }
  function startJump(run, target, village, tune) {
    const st = freshLike(run, village, tune);
    const goal = Math.max(1, Math.min(D.DAYS_TOTAL, Math.floor(target)));
    const bot = makeBot(st.seed);
    const job = { st: st, target: goal, tune: tune,
      step: function () {
        if (st.day >= goal) return false;
        if (!playDay(st, bot, tune)) return false;
        return st.day < goal;
      } };
    return job;
  }
  function jumpTo(run, target, village, tune) {
    const job = startJump(run, target, village, tune);
    let guard = 0;
    while (job.step() && guard++ < 100) { /* one day per call */ }
    job.st.shop = null;
    return job.st;
  }

  function mark(run) { if (run) run.cheat = true; return run; }
  function addScrap(run, n) { if (run) { run.money = Math.max(0, run.money + (n === undefined ? K.scrap : n)); mark(run); } return run; }
  function maxEquip(run) {
    if (!run) return run;
    for (const e of run.equip) e.lv = D.EQUIP.levelMax;
    mark(run);
    return run;
  }
  function setGod(on) { state.god = !!on; return state.god; }
  function setSpeed(n) { state.speed = K.speeds.indexOf(n) >= 0 ? n : 1; return state.speed; }

  function buildPanel(host, hooks) {
    const doc = host.ownerDocument;
    const el = doc.createElement('div');
    el.id = 'cheat';
    const mk = doc.createElement('div'); mk.id = 'cheatMark'; mk.textContent = T('cheat.mark');
    host.appendChild(el); host.appendChild(mk);   // v0.9c: no "F2 cheat" hint on screen (F2 itself works as before)
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'contextmenu', 'wheel'].forEach(function (n) {
      el.addEventListener(n, function (ev) { ev.stopPropagation(); });
    });
    let day = 20;
    const row = function (cls) { const r = doc.createElement('div'); r.className = 'crow' + (cls ? ' ' + cls : ''); el.appendChild(r); return r; };
    const btn = function (parent, label, fn, cls) {
      const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls;
      b.addEventListener('click', function (ev) { ev.stopPropagation(); b.blur(); fn(b); });
      parent.appendChild(b); return b;
    };
    const lab = function (txt) { const d = doc.createElement('div'); d.className = 'clab'; d.textContent = txt; el.appendChild(d); return d; };
    const title = doc.createElement('div'); title.className = 'ctitle'; title.textContent = T('cheat.title'); el.appendChild(title);

    lab(T('cheat.day'));
    const r1 = row();
    const dayTxt = doc.createElement('span'); dayTxt.className = 'cday';
    const showDay = function () { dayTxt.textContent = day + T('cheat.dayUnit'); };
    btn(r1, '◀', function () { day = Math.max(1, day - 1); showDay(); }, 'sm');
    r1.appendChild(dayTxt);
    btn(r1, '▶', function () { day = Math.min(D.DAYS_TOTAL, day + 1); showDay(); }, 'sm');
    btn(r1, T('cheat.go'), function () { hooks.jump(day); }, 'main');
    showDay();
    const busyTxt = doc.createElement('div'); busyTxt.className = 'cbusy'; el.appendChild(busyTxt);

    const r2 = row();
    btn(r2, T('cheat.win'), function () { hooks.act('cheatWin'); });
    btn(r2, T('cheat.boss'), function () { hooks.act('cheatBoss'); });
    lab(T('cheat.speed'));
    const r3 = row(); const spBtns = [];
    K.speeds.forEach(function (n) { spBtns.push([n, btn(r3, '×' + n, function () { setSpeed(n); sync(); }, 'sm')]); });
    const godB = btn(el, T('cheat.godOff'), function () { setGod(!state.god); mark(hooks.getRun()); sync(); }, 'wide');
    const r4 = row();
    btn(r4, T('cheat.scrap'), function () { hooks.act('cheatScrap'); });
    btn(r4, T('cheat.shells'), function () { hooks.act('cheatShells'); });
    btn(el, T('cheat.maxEq'), function () { hooks.act('cheatMaxEq'); }, 'wide');
    btn(el, T('cheat.near'), function () { hooks.act('cheatNear'); }, 'wide');
    btn(el, T('cheat.arrive'), function () { hooks.act('instantArrive'); }, 'wide');
    btn(el, T('cheat.roadReset'), function () { hooks.act('cheatRoadReset'); }, 'wide');
    const picBtns = [];
    [['hero', ['hordea', 'ignea', 'puncta', 'natans', 'aparine'], T('cheat.pic.hero')], ['comp', ['', 'puncta', 'ignea', 'natans', 'aparine'], T('cheat.pic.comp')]].forEach(function (side) {
      lab(side[2]);
      const rp = row();
      side[1].forEach(function (who) {
        picBtns.push([side[0], who, btn(rp, T(who ? 'who.' + who : 'cheat.pic.own'), function () { hooks.act('cheatPic', side[0] + ':' + who); sync(); }, 'pic')]);
      });
    });
    lab(T('cheat.stats'));
    const rs = row();
    const short = { dmg: T('cheat.statShort.dmg'), rate: T('cheat.statShort.rate'), reload: T('cheat.statShort.reload'), mag: T('cheat.statShort.mag'), wall: T('cheat.statShort.wall') };
    D.STATS.order.forEach(function (id) { btn(rs, short[id], function () { hooks.act('cheatStat', id); }, 'sm'); });
    const rs2 = row();
    [0, D.STATS.bonusAt, D.STATS.costs.length].forEach(function (n) { btn(rs2, T('cheat.statAll') + ' ' + n, function () { hooks.act('cheatStat', String(n)); }, 'sm'); });
    btn(el, T('cheat.unlock'), function () { hooks.act('cheatUnlock'); }, 'wide');
    lab(T('cheat.tree'));
    const r5 = row();
    K.treeSteps.forEach(function (n) { btn(r5, String(n), function () { hooks.act('cheatTree', n); }, 'sm'); });
    lab(T('cheat.boxes'));
    const r6 = row();
    for (let n = D.BOX.min; n <= D.BOX.max; n++) btn(r6, String(n), (function (m) { return function () { hooks.act('setBoxes', m); mark(hooks.getRun()); }; })(n), 'sm');

    const KIT = root.I4KIT;
    const sel = function (fn) {
      const s = doc.createElement('select');
      s.addEventListener('change', function () { const v = s.value; s.value = ''; s.blur(); if (v) fn(v); sync(); });
      s.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
      el.appendChild(s); return s;
    };
    const fill = function (s, list) {
      const key = JSON.stringify(list);
      if (s.dataset.list === key) return;
      s.dataset.list = key; s.textContent = '';
      [['', T('cheat.pick')]].concat(list).forEach(function (o) { const op = doc.createElement('option'); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
    };
    const gunLab = lab(T('cheat.gun'));
    const gunSel = sel(function (v) { hooks.act('cheatGun', v); });
    lab(T('cheat.up'));
    const r7 = row();
    const upBtns = [T('cheat.upStep0'), T('cheat.upStep1'), T('cheat.upStep2')].map(function (label, n) { return btn(r7, label, function () { hooks.act('cheatUp', n); sync(); }, 'pic'); });
    const skillLab = lab(T('cheat.skill'));
    const r8 = row();
    const skBtns = [T('cheat.skillShut'), T('skill.step1'), T('skill.step2'), T('skill.step3')].map(function (label, n) { return btn(r8, label, function () { hooks.act('cheatSkill', n); sync(); }, 'pic'); });
    lab(T('cheat.passive'));
    const passSel = sel(function (v) { hooks.act('cheatPassive', v); });
    lab(T('cheat.bundle'));
    const r9 = row();
    const bunBtns = D.BUNDLE_ORDER.map(function (id) { return [id, btn(r9, D.BUNDLES[id].name.replace(/ 묶음$/, ''), function () { hooks.act('cheatBundle', id); sync(); }, 'pic')]; });
    const kitSync = function () {
      const run = hooks.getRun(), v = hooks.getVillage(), live = !!(run && !run.ended);
      const who = live ? run.heroId : v.lastHero;
      const guns = [D.HEROES[who].gun].concat(KIT.gunsOf(who).filter(function (id) { return id !== D.HEROES[who].gun; }));
      const held = live ? run.hero.gun : D.HEROES[who].gun;
      gunLab.textContent = T('cheat.gun') + ' · ' + D.HEROES[who].name + ' · ' + KIT.gunName(held, live ? run.hero.up : 0);
      fill(gunSel, guns.map(function (id) { return [id, D.GUNS[id].name]; }));
      upBtns.forEach(function (b, n) { b.classList.toggle('on', live && (run.hero.up || 0) === n); });
      const lv = live ? run.hero.skillLv || 0 : (v.skillLv && v.skillLv[who]) || 0;
      skillLab.textContent = T('cheat.skill') + ' · ' + D.HEROES[who].name;
      skBtns.forEach(function (b, n) { b.classList.toggle('on', lv === n); });
      fill(passSel, Object.keys(KIT.passives).map(function (id) {
        const has = live && run.charms.indexOf(id) >= 0;
        return [id, D.CHARMS[id].name + (has ? ' ' + T('cheat.have') : '') + (KIT.passives[id].ready === false ? ' ' + T('cheat.noEffect') : '')];
      }));
      bunBtns.forEach(function (p) { p[1].classList.toggle('on', v.bundles.indexOf(p[0]) >= 0); });
    };

    function sync() {
      kitSync();
      godB.textContent = state.god ? T('cheat.godOn') : T('cheat.godOff');
      godB.classList.toggle('on', state.god);
      spBtns.forEach(function (p) { p[1].classList.toggle('on', state.speed === p[0]); });
      picBtns.forEach(function (p) { p[2].classList.toggle('on', !!state.pic && state.pic[p[0]] === p[1]); });
    }
    sync();
    return {
      el: el,
      get open() { return el.classList.contains('open'); },
      toggle: function () { el.classList.toggle('open'); sync(); },
      showBusy: function (n) { busyTxt.textContent = n ? T('cheat.busyA') + n + T('cheat.busyB') : ''; },
      say: function (txt) { busyTxt.textContent = txt; },
      refresh: function (run) {
        mk.style.display = (run && run.cheat) || state.god || state.speed > 1 ? 'block' : 'none';      },
      sync: sync,
    };
  }

  const api = { state: state, makeBot: makeBot, playDay: playDay, startJump: startJump, jumpTo: jumpTo, freshLike: freshLike, mark: mark,
                addScrap: addScrap, maxEquip: maxEquip, setGod: setGod, setSpeed: setSpeed, buildPanel: buildPanel };
  if (isNode) module.exports = api;
  else root.I4CHEAT = api;
})(typeof window !== 'undefined' ? window : globalThis);
