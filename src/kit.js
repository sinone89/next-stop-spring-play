(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const D = isNode ? require('./data.js') : root.I4DATA;
  D.FAMILY_NEED = 3;

  const guns = {}, skills = {}, passives = {}, bonuses = {}, gears = {};
  const byHero = {};   // hero -> { guns: [id...], skills: [slot 1 id, slot 2 id] }
  const NONE = Object.freeze({});   // 등록 없는 총: 자리를 묻지 않고 읽어도 된다
  const HOOKS = ['start', 'tick', 'dmg', 'hit', 'kill', 'reload', 'reloaded', 'wall', 'equip', 'skill', 'drawBack', 'drawFront'];
  const api = {};
  function use(e) { Object.assign(api, e); }
  function own(hero) { return byHero[hero] || (byHero[hero] = { guns: [], skills: [null, null] }); }

  function gun(id, def) {
    const old = D.GUNS[id], from = old || D.GUNS[def.base];
    D.GUNS[id] = Object.assign({}, from, def.values,{ name: def.name || from.name, look: old ? old.look || id : from.look || def.base });
    def.id = id;
    if (def.hero && !guns[id]) own(def.hero).guns.push(id);
    guns[id] = def;
    return def;
  }
  function skill(id, def) { def.id = id; skills[id] = def; own(def.hero).skills[def.slot - 1] = id; return def; }
  function passive(id, def) {
    def.id = id; passives[id] = def;
    D.CHARMS[id] = Object.assign({}, D.CHARMS[id], def.values, { name: def.name, desc: def.desc, fam: def.fam });
    D.TEXT['charm.' + id] = def.name; D.TEXT['charm.' + id + '.desc'] = def.desc;
    const i = D.CHARM_ORDER.indexOf(id), ready = def.ready !== false;
    if (ready && i < 0) D.CHARM_ORDER.push(id);
    if (!ready && i >= 0) D.CHARM_ORDER.splice(i, 1);
    return def;
  }
  function bonus(fam, def) { def.id = fam; bonuses[fam] = def; return def; }
  function gear(id, def) {
    def.id = id; gears[id] = def;
    if (def.card) {   // kind: 'attack' (쏘는 장비) | 'support'
      const c = Object.assign({ id: id, kind: 'attack' }, def.card);
      if (c.price === undefined) c.price = D.SHOP.equipPrice[c.rarity];
      D.EQUIP_CARDS.push(c); D.CARDS.push(c);
      D.TEXT['card.' + id] = c.name; D.TEXT['card.' + id + '.desc'] = c.desc;
      if (c.short) D.TEXT['card.' + id + '.short'] = c.short;
    }
    return def;
  }

  function familyCount(ids) {
    const n = {};
    for (const id of ids || []) { const p = passives[id]; if (p && p.fam) n[p.fam] = (n[p.fam] || 0) + 1; }
    return n;
  }
  function hooksFor(ids) {
    const on = {};
    const add = function (def) { for (const k of HOOKS) if (def[k]) (on[k] || (on[k] = [])).push(def[k]); };
    for (const id of ids || []) if (passives[id]) add(passives[id]);
    const n = familyCount(ids);
    for (const fam in n) if (n[fam] >= D.FAMILY_NEED && bonuses[fam]) add(bonuses[fam]);
    return on;
  }
  function gunStats(g, state) {
    const K = guns[g.id];
    if (K && K.stats) K.stats(g, (state.hero && state.hero.up) || 0);
    for (const id of state.charms || []) { const p = passives[id]; if (p && p.stats) p.stats(g); }
    return g;
  }
  function stop(state, tune) {
    for (const id of state.charms || []) { const p = passives[id]; if (p && p.stop) p.stop(state, tune); }
  }
  function mend(state, tune, hp, max) {
    for (const id of state.charms || []) { const p = passives[id]; if (p && p.mend) hp = p.mend(state, tune, hp, max); }
    return hp;
  }
  function draw(which, ctx, b, o) {
    const K = b.gunKit;
    if (K && K[which]) { ctx.save(); K[which](ctx, b, o); ctx.restore(); }
    for (const q of b.equip) { const G = gears[q.id]; if (G && G[which]) { ctx.save(); G[which](ctx, b, o, q); ctx.restore(); } }
    for (const s of b.skills || []) if (s.def && s.def[which]) { ctx.save(); s.def[which](ctx, b, o, s); ctx.restore(); }
    const on = b.on && b.on[which];
    if (on) for (const f of on) { ctx.save(); f(ctx, b, o); ctx.restore(); }
  }

  const out = { gun: gun, skill: skill, passive: passive, bonus: bonus, gear: gear, use: use, api: api, NONE: NONE,
    guns: guns, skills: skills, passives: passives, bonuses: bonuses, gears: gears,
    lookOf: function (id) { const g = D.GUNS[id]; return (g && g.look) || id; },   // 그림 · 소리를 고를 이름 (아직 없는 총은 시작 총의 것)
    gunName: function (id, up) { const K = guns[id], u = up && K && K.ups && K.ups[up - 1]; return u ? u.name : D.GUNS[id].name; },
    gunsOf: function (hero) { return own(hero).guns; }, skillOf: function (hero, slot) { return skills[own(hero).skills[slot - 1]] || null; },
    familyCount: familyCount, hooksFor: hooksFor, gunStats: gunStats, stop: stop, mend: mend, draw: draw };
  if (isNode) module.exports = out;
  else root.I4KIT = out;
})(typeof window !== 'undefined' ? window : globalThis);
