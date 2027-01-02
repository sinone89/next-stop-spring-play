(function (root) {
  'use strict';

  function pick(D, info) {
    const R = D.RADIO, day = info.day, run = Math.max(1, info.runNo || 1);
    if (day <= 1) return null;
    const party = [info.heroId || D.HERO_DEFAULT];
    for (const c of info.comps || []) {
      const w = D.COMP_WHO[c];
      if (w && party.indexOf(w) < 0) party.push(w);
    }
    const zone = D.ZONES[info.zone] ? info.zone : 'home';
    const why = R.why && R.why[zone];
    if (why && Array.isArray(info.seen) && info.seen.indexOf('why_' + zone) < 0 && (zone === 'home' ? day === 2 : (day - 1) % D.SEG_DAYS === 0)) {
      return { who: why.who, cat: 'why', text: why.text, why: zone };
    }
    const story = day === 15 ? 'boss15a' : day === 30 ? 'boss30a' : '';
    if (story && D.TALK[story] && Array.isArray(info.seen) && info.seen.indexOf(story) < 0) {
      return { who: D.TALK[story][0].who, cat: 'story', text: D.TALK[story][0].text, story: story };
    }
    let cats;
    if (day >= D.DAYS_TOTAL) cats = ['last'];
    else if (D.BOSS_DAYS[day]) cats = ['boss'];
    else if (D.ELITE_DAYS.indexOf(day) >= 0 || ((D.BOX.table[info.boxes || 1] || {}).eliteDays || []).indexOf(day) >= 0) cats = ['elite'];
    else if ((day - 1) % D.SEG_DAYS === 0) cats = [zone];
    else if (day % D.SEG_DAYS === D.SEG_DAYS - 1 && info.station) cats = ['station'];
    else {
      cats = [zone];
      if (party.length > 1) cats.push('party');
      if ((info.boxes || 1) > 1) cats.push('boxes');
    }
    const turn = day + run - 1;
    const who = party[turn % party.length];
    const lines = R.lines[who] || R.lines[D.HERO_DEFAULT];
    const cat = cats.length > 1 && day % 2 === 0 ? cats[1 + (Math.floor(day / 2) + run) % (cats.length - 1)] : cats[0];
    const list = lines[cat];
    const text = list[turn % list.length].replace('{s}', info.station || '');
    return { who: who, cat: cat, text: text };
  }

  let line = null, t = 0;
  function start(D, info) { line = pick(D, info); t = 0; return line; }
  function clear() { line = null; t = 0; }
  function waitOf(D) { return D.CUTIN.inT + D.CUTIN.stay + D.CUTIN.outT; }
  function tick(D, dt) {
    if (!line) return;
    t += dt;
    if (t > waitOf(D) + D.RADIO.show) line = null;
  }
  function draw(D, h) {
    if (!line) return;
    const R = D.RADIO, el = t - waitOf(D);
    if (el < 0) return;
    const a = Math.max(0, Math.min(1, Math.min(el / R.fade, (R.show - el) / R.fade)));
    if (a <= 0) return;
    const ctx = h.ctx, y = D.STORY.y;   // the same line as the announcement strip, under the day band
    const head = R.label + ' · ' + D.TEXT['who.' + line.who];
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = h.font(R.size, true);
    const headW = Math.ceil(ctx.measureText(head).width), bodyW = Math.ceil(ctx.measureText(line.text).width);
    const sep = 16, w = R.pad * 2 + headW + sep + bodyW, x = Math.round(R.cx - w / 2), ty = y + R.h / 2 + 7;
    h.plate(x, y, w, R.h);
    h.rect(x + 8, y + 9, 4, R.h - 18, D.WHO[line.who].color);
    h.text(head, x + R.pad, ty, R.size, D.WHO[line.who].color, 'left', true);
    h.text(line.text, x + R.pad + headW + sep, ty, R.size, '#eef7ef', 'left', true);
    ctx.restore();
  }

  const api = { pick: pick, start: start, tick: tick, draw: draw, clear: clear, current: function () { return line; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I4RADIO = api;
})(typeof window !== 'undefined' ? window : globalThis);
