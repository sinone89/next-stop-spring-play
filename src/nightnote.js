(function (root) {
  let cur = null;   // { lines, t }

  function fill(s, v) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] !== undefined ? v[k] : m; }); }

  function eul(word) {
    const c = String(word).charCodeAt(String(word).length - 1) - 0xAC00;
    return c >= 0 && c < 11172 && c % 28 ? '을' : '를';
  }

  function sentence(D, info) {
    const L = D.NIGHT_RESULT.lines, run = info.run, b = info.before || {}, r = info.r || {};
    if (info.guest) {
      if (info.declined) return L.decline;
      if (info.guest === 'raft') return fill(L.raft, { n: D.GUESTS.raft.cost });
      if (info.guest === 'kite') return L.kite;
      if (info.guest === 'merchant') return fill(L.merchant, { n: D.GUESTS.merchant.pearls, m: b.bonus - run.wall.bonus });
      const c = D.CHARMS[r.charm];
      return c ? fill(L.swap, { card: info.card, eul: eul(info.card), charm: c.name, desc: c.desc }) : '';
    }
    const key = info.fac + '.' + info.act;
    if (key === 'sail.heal') { const n = run.wall.hp - b.hp; return n > 0 ? fill(L['sail.heal'], { n: n }) : L['sail.full']; }
    if (key === 'sail.max') return fill(L['sail.max'], { n: D.FACILITIES.sail.acts.max.maxAdd });
    if (key === 'workshop.tune') {
      return info.arg === 'life' ? fill(L['workshop.life'], { n: run.hero.life }) : L['workshop.level'];
    }
    if (key === 'tower.ammo') return fill(L['tower.ammo'], { name: D.AMMO[r.ammo].name });
    if (key === 'farm.harvest') return fill(L['farm.harvest'], { n: r.scrap });
    if (key === 'fire.talk') {
      const c = run.comps[info.arg];
      return c ? fill(L['fire.talk'], { who: D.COMPANIONS[c.type].name, n: c.level }) : '';
    }
    return L[key] || '';
  }

  let last = '';   // the sentence last said large (the bottom bar does not repeat it)
  function show(line) { cur = line ? { lines: String(line).split('\n'), t: 0 } : null; last = line || ''; }
  function clear() { cur = null; last = ''; }
  function lasts(D) { return D.NIGHT_RESULT.show + (cur.lines.length - 1) * D.NIGHT_RESULT.extraLine; }
  function tick(D, dt) { if (!cur) return; cur.t += dt; if (cur.t > lasts(D)) cur = null; }

  function draw(D, h) {
    const N = D.NIGHT_RESULT, ctx = h.ctx;
    if (!h.noHint) {
      ctx.font = h.font(N.hintSize, true);   // font() only names the font; measuring needs it set
      const hw = Math.round(ctx.measureText(N.hint).width) + 28, hx = Math.round((h.W - hw) / 2);
      h.rect(hx, N.hintY, hw, 30, false);
      h.text(N.hint, h.W / 2, N.hintY + 21, N.hintSize, '#ffd27a', 'center', true);
    }
    if (!cur || h.quiet) return;
    const a =Math.max(0, Math.min(1, cur.t / N.fade, (lasts(D) - cur.t) / N.fade));
    let w = 0;
    ctx.font = h.font(N.size, true);
    for (const s of cur.lines) w = Math.max(w, Math.round(ctx.measureText(s).width));
    w += N.pad * 2;
    const height = cur.lines.length * N.lineH + 24, x = Math.round((h.W - w) / 2), y = (h.noHint ? N.y : N.yHint) + Math.round((1 - a) * 10);
    ctx.save();
    ctx.globalAlpha = a;
    h.rect(x, y, w, height, true);   // true = the large one
    cur.lines.forEach(function (s, i) { h.text(s, h.W / 2, y + 12 + i * N.lineH + N.size, N.size, i ? '#c4c9d8' : '#ffffff', 'center', true); });
    ctx.restore();
  }

  const api = { sentence: sentence, show: show, clear: clear, tick: tick, draw: draw, current: function () { return cur; }, last: function () { return last; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I4NOTE = api;
})(typeof window !== 'undefined' ? window : this);
