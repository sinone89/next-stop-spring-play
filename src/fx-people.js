'use strict';
(function (root) {
  const LOW_DEG = 34;       // the lowered gun: degrees below level
  const WAIT_S = 1.1;       // this long with nothing to do before the gun comes down
  const DOWN_S = 0.4, UP_S = 0.1;   // lowering takes its time, raising is quick

  function lowered(st, now, busy) {
    const dt = st.t == null || now < st.t ? 0 : Math.min(0.1, now - st.t);
    if (st.t == null || now < st.t) { st.k = 0; st.since = now; }
    st.t = now;
    if (busy) st.since = now;
    const down = !busy && now - st.since >= WAIT_S;
    st.k = down ? Math.min(1, st.k + dt / DOWN_S) : Math.max(0, st.k - dt / UP_S);
    return st.k;
  }
  function aimDeg(deg, k, low) { return deg + ((low == null ? LOW_DEG : low) - deg) * k * k * (3 - 2 * k); }
  const REST = { sniper: 55, gunner: 44, hordea: 29, natans: 22, aparine: 50 };
  const lowFor = (type) => REST[type] == null ? LOW_DEG : REST[type];
  const BREATH_S = 1.76;   // one breath of the small figures (8 frames of 220 ms)
  const beat = (rank) => (rank % 3) * BREATH_S / 3;   // 0 = the hero, then the companions from the back of the car

  function breath(p, frame) {
    const P = p && p.data.poses.breathe;
    if (!P) return 0;
    let lo = Infinity, hi = -Infinity;
    for (const f of P.frames) { const d = f.upper_dy || 0; if (d < lo) lo = d; if (d > hi) hi = d; }
    return Math.round(((P.frames[frame % P.frames.length].upper_dy || 0) - (lo + hi) / 2) * 1.2);
  }

  function flutter(now, gale, seed) {
    return { t: now + (seed || 0) * 0.37, amp: gale ? 6 : 3, speed: gale ? 22 : 13 };
  }

  function reloadLean(s) { return s < 0.12 ? 5 * s / 0.12 : s < 0.74 ? 5 : s < 0.8 ? 5 - 7 * (s - 0.74) / 0.06 : s < 0.88 ? -2 : s < 0.96 ? -2 + 2 * (s - 0.88) / 0.08 : 0; }
  function tilt(deg, share, punch) {
    const base = share == null ? Math.max(-4.5, Math.min(6, deg * 0.12)) : reloadLean(share);
    return base - (punch || 0);
  }
  function punch(gun, frac) { return frac * (gun === 'rifle' || gun === 'shotgun' || gun === 'sniper' || gun === 'launcher' ? 4.5 : /mg/.test(gun) ? 1.2 : 2.5); }
  function shoulderShift(shoulderY, t) { return Math.round((-128 - shoulderY) * Math.tan(t * Math.PI / 180)) / 2; }

  const FLINCH_S = 0.22, FLINCH_GAP = 0.3;
  function flinch(t) { return t >= 0 && t < FLINCH_S ? Math.sin(Math.PI * Math.sqrt(t / FLINCH_S)) : 0; }   // quick in, slower out
  function reel(left) { return Math.max(0, Math.min(1, left / 0.25)); }
  const KNEEL_S = 0.6, SINK = 26;
  function down(t) {
    const x = Math.max(0, Math.min(1, (t - 0.1) / KNEEL_S)), k = x * x * (3 - 2 * x);
    return { k: k, sink: Math.round(SINK * k), tilt: 10 * k, deg: 58 };
  }
  const WALK_V = 130, WALK_AFTER = 0.3;
  function approach(fromX, heroX, rank, t, limit) {
    const far = Math.max(0, Math.min(heroX - 72 - rank * 62, limit == null ? Infinity : limit) - fromX);
    const dist = Math.max(0, Math.min(far, (t - WALK_AFTER) * WALK_V));
    return { x: fromX + dist, dist: dist, walking: dist > 0 && dist < far };
  }

  function shadow(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x - 21, y - 3, 42, 1); ctx.fillRect(x - 28, y - 2, 56, 4); ctx.fillRect(x - 21, y + 2, 42, 1);
    ctx.restore();
  }

  const RIM = { color: '#a8c6f0', alpha: 0.4 }, SEAM = { color: '#0a0b14', alpha: 0.65 };
  const SIDES = [[-1, 0], [1, 0], [0, -1]];   // left, right, above: the feet stay flat on the floor
  function edges(dark, front) {   // outermost first; each { color, alpha, out (ctx units) }
    const list = [];
    if (front) list.push({ color: SEAM.color, alpha: SEAM.alpha, out: dark ? 2 : 1 });
    if (dark) list.push({ color: RIM.color, alpha: RIM.alpha, out: 1 });
    return list;
  }
  const PADS = 10, pads = [];
  let turn = 0;
  const newPad = () => document.createElement('canvas');
  function onPad(ctx, paint, x, y, make) {   // the whole person on the spare canvas; returns where it goes on the screen
    const m = ctx.getTransform(), xs = [], ys = [];
    for (const c of [[x - 130, y - 210], [x + 130, y - 210], [x - 130, y + 20], [x + 130, y + 20]]) {
      xs.push(m.a * c[0] + m.c * c[1] + m.e); ys.push(m.b * c[0] + m.d * c[1] + m.f);
    }
    const left = Math.floor(Math.min.apply(null, xs)), top = Math.floor(Math.min.apply(null, ys));
    const w = Math.ceil(Math.max.apply(null, xs)) - left, h = Math.ceil(Math.max.apply(null, ys)) - top;
    if (!(w > 0 && h > 0)) return null;
    turn = (turn + 1) % PADS;
    const pad = pads[turn] || (pads[turn] = (make || newPad)());
    if (pad.width < w) pad.width = w;
    if (pad.height < h) pad.height = h;
    const g = pad.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, pad.width, pad.height);
    g.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top);
    paint(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
    return { pad: pad, g: g, left: left, top: top, w: w, h: h, unit: Math.hypot(m.a, m.b) || 1 };
  }
  function wash(ctx, paint, x, y, alpha, make) {
    const q = onPad(ctx, paint, x, y, make);
    if (!q) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha *= alpha;
    ctx.drawImage(q.pad, 0, 0, q.w, q.h, q.left, q.top, q.w, q.h);
    ctx.restore();
  }
  function edge(ctx, paint, x, y, dark, front, make) {
    for (const s of edges(dark, front)) {   // each colour paints the person again on a canvas of its own: far cheaper than colouring one twice
      const q = onPad(ctx, paint, x, y, make);
      if (!q) return;
      const n = Math.max(1, Math.round(s.out * q.unit));
      q.g.globalCompositeOperation = 'source-in';
      q.g.fillStyle = s.color; q.g.fillRect(0, 0, q.pad.width, q.pad.height);   // source-in: only the outline's shape takes the colour
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha *= s.alpha;
      for (const d of SIDES) ctx.drawImage(q.pad, 0, 0, q.w, q.h, q.left + d[0] * n, q.top + d[1] * n, q.w, q.h);
      ctx.restore();
    }
  }

  const HEARD = { smile: 'smile', soft: 'soft', surprise: 'surprise', worry: 'worry', gritted: 'worry' };
  const HEAR_AFTER = 0.35;
  function listenFace(line, t) {
    if (t < HEAR_AFTER) return 'neutral';
    return line.listen || HEARD[line.expr] || 'neutral';
  }

  const ASIDE = 20, DROP_MAX = 60;   // 20 = up to the dialog box edge, not past it
  function listenDrop(spEyeY, liEyeY, base) {
    if (spEyeY == null || liEyeY == null) return base;
    return base + Math.max(0, Math.min(DROP_MAX, Math.round(spEyeY - liEyeY - base)));
  }

  const API = { listenFace: listenFace, listenDrop: listenDrop, ASIDE: ASIDE,LOW_DEG: LOW_DEG, lowered: lowered, aimDeg: aimDeg, lowFor: lowFor, beat: beat, breath: breath, flutter: flutter, tilt: tilt, punch: punch, shoulderShift: shoulderShift,
                FLINCH_GAP: FLINCH_GAP, flinch: flinch, reel: reel, down: down, approach: approach, shadow: shadow, edges: edges, edge: edge, wash: wash };
  root.I4PEOPLE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : window);
