(function (root) {
  'use strict';
  const W = 1280, H = 720;

  function layout(view, win, safe, P) {
    const s = view.width / W;
    const x0 = Math.max(0, view.left), x1 = Math.min(win.w, view.left + view.width);
    const y0 = Math.max(0, view.top), y1 = Math.min(win.h, view.top + view.height);
    const l = x0 + Math.max(P.edge, safe.l - x0), r = x1 - Math.max(P.edge, safe.r - (win.w - x1));
    const t = y0 + Math.max(0, safe.t - y0), b = y1 - Math.max(0, safe.b - (win.h - y1));
    const stick = { x: l + P.stick.x, y: b - P.stick.y, r: P.stick.r, grab: P.stick.grab, dead: P.stick.dead, knob: P.stick.knob };
    const fire = { x: r - P.fire.x, y: b - P.fire.y, r: P.fire.r };
    const load = { x: r - P.load.x, y: b - P.load.y, r: P.load.r };
    const skill = P.skill ? { x: r - P.skill.x, y: b - P.skill.y, r: P.skill.r } : null;   // 들판 시험판: 스킬 버튼
    const skill2 = P.skill2 ? { x: l + P.skill2.x, y: b - P.skill2.y, r: P.skill2.r } : null;
    const pause = { x: r - P.pause.r, y: t + P.pause.y + P.pause.r, r: P.pause.r };
    const px = function (cx) { return (cx - view.left) / s; };
    return { view: view, scale: s, stick: stick, fire: fire, load: load, skill: skill, skill2: skill2, pause: pause,
      hud: { left: px(l), right: px(r), top: Math.max(0, -view.top / s), bottom: (b - view.top) / s,
        stickRight: px(stick.x + stick.r), pauseLeft: px(pause.x - pause.r - 8) },
      spot: { stick: spot(stick), fire: spot(fire), load: spot(load), skill: skill && spot(skill), skill2: skill2 && spot(skill2) } };
    function spot(c) { return { x: px(c.x), y: (c.y - view.top) / s, r: c.r / s }; }
  }

  const near = function (c, x, y, r) { const dx = x - c.x, dy = y - c.y; return dx * dx + dy * dy <= r * r; };
  const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  function covered(spot, marks, pan) {
    const under = function (b) { return !!b && marks.some(function (m) { return !m.dead && near(b, m.x - (pan || 0), m.y, b.r + m.r); }); };
    return { fire: under(spot.fire), load: under(spot.load), skill: under(spot.skill), skill2: under(spot.skill2) };
  }

  function newPad() {
    let L = null, seq = 0, two = false;
    const fingers = new Map();
    const toPicture = function (x, y) {
      return { x: clamp((x - L.view.left) / L.scale, 0, W), y: clamp((y - L.view.top) / L.scale, L.hud.top, H) };
    };
    const has = function (role) { for (const f of fingers.values()) if (f.role === role) return true; return false; };
    const lastAim = function () { let best = null; for (const f of fingers.values()) if (f.role === 'aim' && (!best || f.seq > best.seq)) best = f; return best; };
    return {
      setLayout: function (layoutNow) { L = layoutNow; },
      layout: function () { return L; },
      second: function (on) { two = !!on; },
      owns: function (id) { return fingers.has(id); },
      role: function (id) { const f = fingers.get(id); return f ? f.role : null; },
      down: function (id, x, y) {
        if (!L) return null;
        let role;
        if (near(L.pause, x, y, Math.max(22, L.pause.r + 2))) role = 'pause';
        else if (near(L.load, x, y, L.load.r + 2)) role = 'load';
        else if (L.skill && near(L.skill, x, y, L.skill.r + 2)) role = 'skill';
        else if (two && L.skill2 && near(L.skill2, x, y, L.skill2.r + 2)) role = 'skill2';
        else if (near(L.fire, x, y, L.fire.r + 2)) role = 'fire';
        else if (near(L.stick, x, y, L.stick.grab)) role = has('stick') ? 'rest' : 'stick';   // a second thumb on the stick does nothing
        else role = 'aim';
        const f = { role: role, seq: ++seq, x: x, y: y };
        fingers.set(id, f);
        if (role === 'load') return { type: 'reload' };
        if (role === 'skill') return { type: 'skill' };
        if (role === 'skill2') return { type: 'skill2' };
        if (role === 'aim') return { type: 'aim', at: toPicture(x, y) };
        return null;
      },
      move: function (id, x, y) {
        const f = fingers.get(id);
        if (!f || !L) return null;
        const dx = x - f.x, dy = y - f.y;
        f.x = x; f.y = y;
        if (f.role === 'aim') return lastAim() === f ? { type: 'aim', at: toPicture(x, y) } : null;
        if (f.role === 'fire') return dx || dy ? { type: 'nudge', dx: dx / L.scale, dy: dy / L.scale } : null;
        return null;
      },
      up: function (id, x, y) {
        const f = fingers.get(id);
        if (!f) return null;
        fingers.delete(id);
        return f.role === 'pause' && x !== undefined && near(L.pause, x, y, Math.max(22, L.pause.r + 2)) ? { type: 'pause' } : null;
      },
      cancel: function (id) { fingers.delete(id); },
      releaseAll: function () { fingers.clear(); },
      read: function () {
        let fire = false, moveX = 0, knobX = 0, knobY = 0, fireBtn = false, load = false, pause = false, skill = false, skill2 = false;
        for (const f of fingers.values()) {
          if (f.role === 'aim') fire = true;
          else if (f.role === 'skill') skill = true;
          else if (f.role === 'skill2') skill2 = true;
          else if (f.role === 'fire') fire = fireBtn = true;
          else if (f.role === 'load') load = true;
          else if (f.role === 'pause') pause = true;
          else if (f.role === 'stick' && L) {
            const dx = f.x - L.stick.x, dy = f.y - L.stick.y, d = Math.hypot(dx, dy), reach = L.stick.r * 0.6;
            moveX = dx > L.stick.dead ? 1 : dx < -L.stick.dead ? -1 : 0;
            const k = d > reach ? reach / d : 1;
            knobX = Math.round(dx * k); knobY = Math.round(dy * k);
          }
        }
        return { fire: fire, moveX: moveX, knobX: knobX, knobY: knobY, fireBtn: fireBtn, load: load, skill: skill, skill2: skill2, pause: pause, held: fingers.size };
      },
    };
  }

  const RING = 2 * Math.PI * 33;
  const CSS = '#pad{position:fixed;inset:0;z-index:5;pointer-events:none;display:none;font-family:\'Noto Sans KR\',Galmuri11,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}' +
    '#pad.on{display:block}' +
    '#pad>div{position:absolute;box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center}' +
    '#pad .stick{background:rgba(17,19,26,.42);border:2px solid rgba(255,255,255,.55)}' +
    '#pad .stick i{position:absolute;border-style:solid;border-color:transparent;width:0;height:0;top:50%;margin-top:-9px}' +
    '#pad .stick .al{left:6px;border-width:9px 11px 9px 0;border-right-color:#7be3b0}' +
    '#pad .stick .ar{right:6px;border-width:9px 0 9px 11px;border-left-color:#7be3b0}' +
    '#pad .stick b{position:absolute;top:7px;left:0;right:0;text-align:center;font-size:12px;font-weight:800;text-shadow:0 1px 3px #000}' +
    '#pad .knob{background:rgba(255,255,255,.84);box-shadow:0 2px 6px rgba(0,0,0,.45)}' +
    '#pad .fire{background:rgba(17,19,26,.34);border:3px solid #7be3b0;font-size:19px;font-weight:900;text-shadow:0 1px 3px #000}' +
    '#pad .fire.down{background:rgba(123,227,176,.42)}' +
    '#pad .load svg{display:block;width:100%;height:100%;overflow:visible}' +
    '#pad .load.down circle.bg{fill:rgba(123,227,176,.55)}' +
    '#pad .skill{background:rgba(17,19,26,.76)}#pad .skill svg{display:block;width:100%;height:100%;overflow:visible}' +
    '#pad .skill canvas{position:absolute;left:18%;top:18%;width:64%;height:auto;image-rendering:pixelated}' +
    '#pad .skill b{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:3px;width:104px;font-size:11.5px;line-height:13px;font-weight:800;text-align:center;word-break:keep-all;text-shadow:0 1px 3px #000,0 0 3px #000}' +
    '#pad .skill .sec{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;color:#fff;font-style:normal;font-weight:900;font-size:20px;line-height:24px;text-shadow:0 1px 3px #000,0 0 3px #000}' +
    '#pad .skill.wait canvas{opacity:.4}#pad .skill.down circle.bg{fill:rgba(123,227,176,.5)}' +
    '#pad .skill.ready{animation:padready .5s ease-out 1}@keyframes padready{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(255,210,122,.95)}45%{transform:scale(1.12);box-shadow:0 0 0 7px rgba(255,210,122,.5)}100%{transform:scale(1);box-shadow:0 0 0 12px rgba(255,210,122,0)}}' +
    '#pad .skill em{display:none;position:absolute;top:-9px;left:50%;transform:translateX(-50%);padding:0 6px;border-radius:8px;background:#ffd23f;color:#161925;font-size:11px;line-height:15px;font-weight:900;font-style:normal;white-space:nowrap}' +
    '#pad .skill.charged{box-shadow:0 0 0 3px #ffd23f}#pad .skill.charged em{display:block}' +
      '#pad .skill.two b{left:0;transform:none;text-align:left}' +
    '#pad>div.off{display:none}' +
    '#pad .fire,#pad .load,#pad .skill{transition:opacity .15s}#pad>div.under{opacity:.45}' +
    '#pad .pause{border-radius:12px;background:rgba(17,19,26,.78);border:2px solid #3a4260;flex-direction:column;gap:2px}' +
    '#pad .pause.down{border-color:#7be3b0}' +
    '#pad .pause span{display:flex;gap:5px}#pad .pause i{width:5px;height:15px;border-radius:2px;background:#fff}' +
    '#pad .pause b{font-size:11px;line-height:12px;font-weight:700}' +
    'body.padfight{touch-action:none;-webkit-touch-callout:none;overscroll-behavior:none}';

  function createView(doc, words) {
    const style = doc.createElement('style');
    style.textContent = CSS;
    doc.head.appendChild(style);
    const el = doc.createElement('div');
    el.id = 'pad';
    el.innerHTML = '<div class="stick"><i class="al"></i><i class="ar"></i><b></b></div><div class="knob"></div><div class="fire"></div>' +
      '<div class="load"><svg viewBox="0 0 72 72"><circle class="bg" cx="36" cy="36" r="33" fill="rgba(17,19,26,.76)" stroke="rgba(255,255,255,.26)" stroke-width="4"/>' +
      '<circle class="left" cx="36" cy="36" r="33" fill="none" stroke="#7be3b0" stroke-width="5" stroke-dasharray="0 ' + RING + '" transform="rotate(-90 36 36)"/>' +
      '<text x="36" y="37" text-anchor="middle" fill="#fff" font-size="22" font-weight="900"><tspan class="now"></tspan><tspan class="max" font-size="14" fill-opacity=".8"></tspan></text>' +
      '<text class="word" x="36" y="55" text-anchor="middle" fill="#fff" font-size="15" font-weight="800"></text></svg></div>' +
      skillHtml('') + skillHtml(' two') +
      '<div class="pause"><span><i></i><i></i></span><b></b></div>';
    doc.body.appendChild(el);
    const q = function (s) { return el.querySelector(s); };
    const stick = q('.stick'), knob = q('.knob'), fire = q('.fire'), load = q('.load'), pause = q('.pause');
    const ring = q('.left'), now = q('.now'), max = q('.max');
    const slots = ['.skill', '.skill.two'].map(function (sel, i) {
      return { key: 'skill' + (i + 1), btn: q(sel), ring: q(sel + ' .fill'), name: q(sel + ' b'), pic: q(sel + ' canvas'), sec: q(sel + ' .sec') };
    });
    q('.stick b').textContent = words.move; fire.textContent = words.fire; q('.word').textContent = words.load; q('.pause b').textContent = words.pause;
    for (const p of slots) p.btn.querySelector('em').textContent = words.charged || '';
    const last = {};
    const set = function (key, v, write) { if (last[key] !== v) { last[key] = v; write(v); } };
    const box = function (node, c, r) {
      node.style.left = (c.x - r) + 'px'; node.style.top = (c.y - r) + 'px';
      node.style.width = node.style.height = (2 * r) + 'px';
    };
    let L = null;
    function paintSkill(p, skill, placed, down) {
      const k = p.key;
      set(k + 'On', !!(skill && placed), function (v) { p.btn.classList.toggle('off', !v); });
      if (!skill) return;
      set(k + 'Name', skill.name, function () {
        const c = p.pic.getContext('2d');
        c.clearRect(0, 0, p.pic.width, p.pic.height);
        if (!skill.pic(c)) delete last[k + 'Name'];   // (the sheet is not there yet: draw it next time)
      });
      const f = clamp(skill.frac, 0, 1);
      set(k + 'Label', skill.name + (f >= 1 && words.ready ? ' ' + words.ready : ''), function (v) { p.name.textContent = v; });
      set(k + 'Secs', f < 1 && words.secs ? words.secs(Math.ceil(skill.left)) : '', function (v) { p.sec.textContent = v; });
      set(k + 'Ring', Math.round(f * 100), function (v) { p.ring.setAttribute('stroke-dasharray', (RING * v / 100).toFixed(1) + ' ' + RING.toFixed(1)); });
      set(k + 'Wait', f < 1, function (v) { p.btn.classList.toggle('wait', v); });
      set(k + 'Flash', !!skill.flash, function (v) { p.btn.classList.toggle('ready', v); });
      set(k + 'Down', down, function (v) { p.btn.classList.toggle('down', v); });
      set(k + 'Charged', skill.cut > 0, function (v) { p.btn.classList.toggle('charged', v); });
    }
    return {
      el: el,
      show: function (on) { set('on', !!on, function (v) { el.classList.toggle('on', v); }); },
      place: function (layoutNow) {
        L = layoutNow;
        box(stick, L.stick, L.stick.r); box(knob, L.stick, L.stick.knob); box(fire, L.fire, L.fire.r); box(load, L.load, L.load.r); box(pause, L.pause, L.pause.r);
        if (L.skill) box(slots[0].btn, L.skill, L.skill.r);
        if (L.skill2) box(slots[1].btn, L.skill2, L.skill2.r);
        delete last.knob;
      },
      paint: function (r, gun, skill, under, skill2) {
        if (under) {
          set('underFire', under.fire, function (v) { fire.classList.toggle('under', v); });
          set('underLoad', under.load, function (v) { load.classList.toggle('under', v); });
          set('underSkill', under.skill, function (v) { slots[0].btn.classList.toggle('under', v); });
          set('underSkill2', under.skill2, function (v) { slots[1].btn.classList.toggle('under', v); });
        }
        paintSkill(slots[0], skill, !!(L && L.skill), !!r.skill);
        paintSkill(slots[1], skill2 || null, !!(L && L.skill2), !!r.skill2);
        set('knob', r.knobX + ',' + r.knobY, function () { knob.style.transform = 'translate(' + r.knobX + 'px,' + r.knobY + 'px)'; });
        set('fire', r.fireBtn, function (v) { fire.classList.toggle('down', v); });
        set('load', r.load, function (v) { load.classList.toggle('down', v); });
        set('pause', r.pause, function (v) { pause.classList.toggle('down', v); });
        const reloading = gun.reload >= 0;
        const frac = reloading ? gun.reload : gun.mag > 0 ? gun.ammo / gun.mag : 0;
        set('ring', Math.round(clamp(frac, 0, 1) * 100), function (v) { ring.setAttribute('stroke-dasharray', (RING * v / 100).toFixed(1) + ' ' + RING.toFixed(1)); });
        set('color', reloading ? '#ffd27a' : gun.ammo > gun.mag * 0.25 ? '#7be3b0' : '#ff8d6b', function (v) { ring.setAttribute('stroke', v); now.setAttribute('fill', v === '#7be3b0' ? '#fff' : v); });
        set('now', String(gun.ammo), function (v) { now.textContent = v; });
        set('max', '/' + gun.mag, function (v) { max.textContent = v; });
      },
    };
  }

  function skillHtml(cls) {
    return '<div class="skill' + cls + ' off"><svg viewBox="0 0 72 72"><circle class="bg" cx="36" cy="36" r="33" fill="none" stroke="rgba(255,255,255,.26)" stroke-width="5"/>' +
      '<circle class="fill" cx="36" cy="36" r="33" fill="none" stroke="#ffd27a" stroke-width="6" stroke-dasharray="0 ' + RING + '" transform="rotate(-90 36 36)"/></svg>' +
      '<canvas width="80" height="80"></canvas><b></b><em></em><i class="sec"></i></div>';
  }

  function safeArea(doc) {
    const probe = doc.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    doc.body.appendChild(probe);
    return function () {
      const s = doc.defaultView.getComputedStyle(probe);
      return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
    };
  }

  const api = { layout: layout, covered: covered, newPad: newPad, createView: createView, safeArea: safeArea };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.I4TOUCH = api;
})(typeof window !== 'undefined' ? window : globalThis);
