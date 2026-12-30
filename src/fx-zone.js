(function () {
  'use strict';
  const HOME = ['tower', 'viaduct', 'windmill', 'plane', 'crane'];
  const AGAIN = { sand: 'ship', storm: 'airship' };
  const LATE = { sand: 'dish', storm: 'masts' };
  const EVE = {
    sand: [[0, 'rgba(46,32,84,0.76)'], [0.5, 'rgba(146,62,88,0.60)'], [0.82, 'rgba(232,108,58,0.52)'], [1, 'rgba(255,168,88,0.46)']],
    storm: [[0, 'rgba(14,18,52,0.74)'], [0.6, 'rgba(56,42,92,0.50)'], [1, 'rgba(234,122,92,0.44)']],
  };

  const LATE_SKY = {
    sand: [[0, 'rgba(22,12,36,0.88)'], [0.45, 'rgba(78,20,46,0.78)'], [0.8, 'rgba(176,42,40,0.70)'], [1, 'rgba(232,92,46,0.62)']],
    storm: [[0, 'rgba(6,10,30,0.90)'], [0.6, 'rgba(12,36,62,0.74)'], [1, 'rgba(56,130,132,0.48)']],
  };

  function visit(zoneOfDay, segDays, day, zid) {
    const seg = Math.floor((day - 1) / segDays);
    let n = 1;
    for (let s = 0; s < seg; s++) if (zoneOfDay(s * segDays + 1) === zid) n++;
    return Math.min(3, n);
  }
  const landmarkOf = (zid, day, nth) => zid === 'home' && day >= 1 && day <= HOME.length ? HOME[day - 1] : nth > 1 && (nth > 2 ? LATE : AGAIN)[zid] || null;

  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const css = (c) => 'rgb(' + c.join(',') + ')';
  function brush(w, h, haze, near = 1) {   // near: how much of its own dark it keeps through the air
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    const far = haze.map((v) => Math.round(v * 255));
    const C = { body: css(mix(far, [30, 22, 28], 0.66 * near)), dim: css(mix(far, [30, 22, 28], 0.46 * near)), lit: css(mix(far, [255, 214, 158], 0.34)),
      rust: css(mix(far, [152, 76, 46], 0.62)), dark: css(mix(far, [14, 10, 18], 0.78)), red: '#ff6a4a', warm: '#ffd489' };
    const box = (a, b, c, d, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(c)), Math.max(1, Math.round(d))); };
    const line = (x0, y0, x1, y1, t, col) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) box(x0 + (x1 - x0) * i / n - t / 2, y0 + (y1 - y0) * i / n - t / 2, t, t, col);
    };
    return { cv, box, line, C };
  }
  function dune(b, w, h, top, edge, crest) {
    for (let i = 0; i < w; i++) {
      const k = Math.sin(Math.PI * i / (w - 1)), d = Math.round(edge * Math.min(1, k * 6) + (top - edge) * k + 2 * Math.sin(i * 0.19) + Math.sin(i * 0.43));
      if (d > 0) { b.box(i, h - d, 1, d, b.C.dim); b.box(i, h - d, 1, 1, crest || b.C.lit); }
    }
  }
  const LIFT = { airship: 78, ship: -16, dish: -12 };   // px above the horizon; below zero = sunk, the ground hides the rest
  const FOOT = { viaduct: 14 };   // px its feet stand below the horizon, on the ground itself

  const PAINT = {
    tower(haze) {   // a water tower on four legs
      const b = brush(64, 104, haze), C = b.C;
      for (const [a, c] of [[10, 18], [54, 46]]) b.line(a, 103, c, 40, 3, C.body);
      b.line(26, 103, 27, 40, 2, C.dim); b.line(38, 103, 37, 40, 2, C.dim);
      for (const y of [56, 76, 94]) { b.box(13, y, 38, 2, C.body); b.line(16, y, 47, y - 18, 1, C.dim); b.line(47, y, 16, y - 18, 1, C.dim); }
      b.box(12, 18, 40, 24, C.body); b.box(12, 18, 5, 24, C.lit); b.box(12, 26, 40, 2, C.rust); b.box(12, 35, 40, 2, C.rust);
      for (let i = 0; i < 12; i++) b.box(30 - i * 2 + 1, 6 + i, 2 + i * 4, 1, i % 4 === 3 ? C.dim : C.body);
      b.line(8, 43, 56, 43, 3, C.dark); b.box(31, 2, 2, 5, C.body);
      b.line(48, 44, 52, 70, 1, C.dark); b.box(36, 20, 6, 9, C.dark);
      return b.cv;
    },
    viaduct(haze) {   // a stone viaduct with one span fallen in
      const b = brush(210, 88, haze, 0.46), C = b.C;
      const deck = (a, c) => { b.box(a, 12, c - a, 9, C.body); b.box(a, 12, c - a, 2, C.lit); for (let i = a + 3; i < c - 2; i += 8) b.box(i, 6, 2, 6, C.dim); };
      deck(0, 92); deck(132, 210);
      for (const px of [6, 44, 82, 136, 174]) {
        b.box(px, 20, 12, 68, C.body); b.box(px, 20, 3, 68, C.dim);
        for (let y = 30; y < 88; y += 10) b.box(px, y, 12, 1, C.dim);
        b.box(px - 2, 66, 16, 22, C.body); b.box(px - 2, 66, 16, 2, C.dim);   // the footing, wider than the pier
      }
      for (const px of [18, 56, 148, 186]) for (let i = 0; i < 26; i++) {
        const half = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((i - 12.5) / 13, 2))) * 14);
        b.box(px + i, 21, 1, Math.max(0, 16 - half), C.body);
      }
      b.line(92, 14, 106, 38, 6, C.body); b.line(132, 16, 124, 30, 5, C.body);
      for (const [a, y] of [[96, 34], [102, 30], [128, 36]]) b.line(a, y, a + 3, y + 14, 1, C.rust);
      for (const [a, y, w, h] of [[98, 66, 16, 8], [112, 60, 10, 14], [123, 69, 9, 5]]) { b.box(a, y, w, h, C.body); b.box(a, y, w, 2, C.dim); }
      return b.cv;
    },
    windmill(haze) {   // a pumping windmill: the wheel is turned on screen, the tower stands here
      const b = brush(56, 100, haze, 0.64), C = b.C, far = haze.map((v) => Math.round(v * 255));
      C.lit = css(mix(far, [164, 145, 124], 0.42)); C.dark = css(mix(far, [54, 48, 56], 0.52)); C.rust = css(mix(far, [136, 91, 69], 0.4));
      b.line(18, 97, 27, 24, 2, C.dim); b.line(38, 97, 29, 24, 2, C.dim);
      for (const [a, c] of [[12, 26], [44, 30]]) {
        b.line(a, 97, c, 22, 3, C.body);
        b.line(a - 1, 97, c - 1, 22, 1, C.lit);
        b.line(a + 1, 97, c + 1, 22, 1, C.dark);
        b.box(a - 4, 95, 8, 5, C.dim); b.box(a - 4, 95, 8, 1, C.lit);
      }
      for (const y of [38, 56, 74, 90]) {
        const k = (y - 22) / 77, a = 26 - 14 * k, c = 30 + 14 * k;
        b.box(a, y, c - a, 2, C.body); b.box(a, y, c - a, 1, C.lit);
        b.line(a, y, c + 3, y + 12, 1, C.dim); b.line(c, y, a - 3, y + 12, 1, C.body);
        for (const p of [a, c - 2]) { b.box(p - 1, y - 1, 4, 4, C.body); b.box(p, y, 1, 1, C.lit); b.box(p + 1, y + 2, 1, 1, C.rust); }
      }
      b.line(28, 22, 52, 26, 2, C.body); b.line(29, 21, 49, 24, 1, C.lit);
      for (let i = 0; i < 10; i++) { b.box(46 + i, 23 - Math.floor(i / 3), 1, 5 + Math.floor(i / 2), C.dim); b.box(46 + i, 23 - Math.floor(i / 3), 1, 1, C.lit); }
      b.box(49, 24, 1, 6, C.rust); b.box(27, 18, 4, 8, C.body); b.box(26, 18, 2, 8, C.lit);
      b.cv.rotors = Array.from({ length: 64 }, (_, frame) => {
        const p = brush(56, 44, haze, 0.64);
        for (let s = 0; s < 12; s++) {
          if (s === 3 || s === 4) continue;
          const a = frame * Math.PI * 2 / 64 + s * Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a);
          for (let r = 5; r <= 19; r++) {
            const w = r > 12 ? 1 : 0;
            for (let q = -w; q <= w; q++) p.box(27 + ca * r - sa * q, 21 + sa * r + ca * q, 1, 1, q < 0 ? C.lit : q > 0 ? C.dim : C.body);
          }
        }
        p.box(25, 19, 5, 5, C.body); p.box(25, 19, 3, 1, C.lit); p.box(27, 21, 1, 1, C.rust);
        return p.cv;
      });
      return b.cv;
    },
    plane(haze) {   // an airliner that came down long ago
      const b = brush(190, 100, haze), C = b.C;
      for (let i = 0; i < 118; i++) {
        const top = 46 + Math.round(Math.pow(Math.max(0, (i - 90) / 28), 2) * 16), h = 76 - top;
        const lean = Math.round(i * 0.17);
        b.box(30 + i, top + lean, 1, h, C.body); b.box(30 + i, top + lean, 1, 2, C.lit);
      }
      for (let i = 0; i < 46; i++) b.box(24 + i * 0.55, 50 - i, 22 - i * 0.22, 1, i % 11 === 10 ? C.rust : C.body);
      b.box(8, 52, 34, 5, C.body);
      for (let i = 52; i < 132; i += 7) b.box(i, 55 + Math.round((i - 30) * 0.17), 3, 4, C.dark);
      b.line(30, 64, 140, 83, 2, C.rust);
      b.line(84, 70, 132, 88, 6, C.dim);
      dune(b, 190, 100, 30, 8);
      for (let i = 0; i < 26; i++) { const d = 30 + Math.round(9 * Math.sin(Math.PI * i / 25)); b.box(128 + i * 1.7, 100 - d, 2, d, C.dim); b.box(128 + i * 1.7, 100 - d, 2, 1, C.lit); }
      return b.cv;
    },
    crane(haze) {   // a tower crane still holding its load
      const b = brush(120, 112, haze), C = b.C;
      for (const px of [30, 40]) b.box(px, 16, 2, 96, C.body);
      for (let y = 20; y < 108; y += 10) { b.box(30, y, 12, 1, C.body); b.line(31, y, 41, y + 10, 1, C.dim); }
      b.box(4, 16, 114, 2, C.body); b.box(4, 22, 114, 1, C.body);
      for (let px = 6; px < 112; px += 8) b.line(px, 22, px + 6, 17, 1, C.dim);
      b.line(36, 2, 110, 16, 1, C.dim); b.line(36, 2, 8, 16, 1, C.dim); b.box(35, 2, 2, 14, C.body);
      b.box(4, 24, 18, 11, C.body); b.box(42, 24, 10, 9, C.rust); b.box(44, 26, 4, 3, C.warm);
      return b.cv;
    },
    ship(haze) {   // a freighter left high and dry, sunk into the sand
      const b = brush(210, 92, haze), C = b.C;
      for (let i = 0; i < 180; i++) {
        const top = 40 - Math.round(Math.pow(Math.max(0, (i - 130) / 50), 2) * 16) + Math.round(i * 0.04), foot = 74 - Math.round(Math.pow(Math.max(0, (24 - i) / 24), 2) * 20);
        b.box(12 + i, top, 1, foot - top, C.body); b.box(12 + i, top, 1, 2, C.lit);
        if (foot - top > 18) b.box(12 + i, top + 16, 1, 3, C.rust);
      }
      b.box(36, 24, 34, 18, C.body); b.box(42, 14, 22, 10, C.body); b.box(36, 24, 34, 2, C.lit); b.box(52, 4, 9, 10, C.rust);
      for (let i = 46; i < 62; i += 5) b.box(i, 17, 3, 3, C.warm);
      for (let i = 40; i < 68; i += 7) b.box(i, 29, 3, 4, C.dark);
      b.line(108, 44, 116, 8, 2, C.body); b.line(116, 10, 150, 34, 1, C.dim); b.line(152, 44, 154, 20, 2, C.body);
      for (let i = 86; i < 170; i += 22) b.box(i, 52, 5, 5, C.dark);
      b.line(96, 46, 104, 72, 2, C.dark);
      dune(b, 210, 92, 33, 10, b.C.rust);
      return b.cv;
    },
    airship(haze) {   // somebody's patched airship, still in the air
      const b = brush(150, 76, haze), C = b.C;
      for (let i = 0; i < 116; i++) {
        const half = Math.round(21 * Math.sqrt(Math.max(0, 1 - Math.pow((i - 62) / 60, 2))));
        b.box(20 + i, 28 - half, 1, half * 2, C.body); b.box(20 + i, 28 - half, 1, 3, C.lit); b.box(20 + i, 28 + half - 6, 1, 6, C.dark);
        if (i % 19 === 9) b.box(20 + i, 28 - half, 1, half * 2, C.dim);
      }
      b.box(56, 14, 18, 14, C.rust); b.box(92, 30, 14, 12, C.dim);
      for (let i = 0; i < 16; i++) { b.box(8 + i, 28 - 22 + i, 1, 14, C.rust); b.box(8 + i, 28 + 8 - i, 1, 14, C.rust); }
      b.box(10, 27, 24, 2, C.dark);
      for (const px of [62, 98]) b.line(px, 46, px + (px < 80 ? 6 : -6), 58, 1, C.dark);
      b.box(62, 57, 38, 12, C.body); b.box(62, 57, 38, 2, C.lit);
      for (let i = 66; i < 96; i += 6) b.box(i, 61, 3, 4, C.warm);
      b.line(100, 64, 108, 64, 2, C.dark);
      return b.cv;
    },
    dish(haze) {   // a great listening dish that slid off its mount, the bowl still turned to the sky
      const b = brush(170, 100, haze), C = b.C;
      const ca = Math.cos(-0.42), sa = Math.sin(-0.42);
      for (let y = 0; y < 100; y++) for (let x = 0; x < 170; x++) {
        const dx = x - 82, dy = y - 38, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
        const e = (u * u) / (60 * 60) + (v * v) / (28 * 28), inner = (u * u) / (60 * 60) + ((v + 1) * (v + 1)) / (9 * 9);
        if (e > 1 || v < -1) continue;
        const rib = Math.abs(Math.round(u)) % 15 === 0;
        b.box(x, y, 1, 1, inner < 1 ? C.dark : e > 0.84 ? C.lit : rib ? C.dim : C.body);
      }
      b.line(28, 63, 98, 6, 1, C.dim); b.line(136, 16, 98, 6, 1, C.dim); b.line(82, 40, 98, 6, 2, C.body);
      b.box(95, 2, 7, 7, C.rust); b.box(97, 4, 3, 3, C.warm);
      for (const [a, c] of [[62, 74], [112, 96]]) b.line(a, 99, c, 60, 3, C.body);
      b.line(66, 88, 102, 70, 1, C.dim); b.line(74, 70, 108, 88, 1, C.dim);
      dune(b, 170, 100, 26, 6, b.C.rust);
      return b.cv;
    },
    masts(haze) {   // three radio masts, one of them broken over, their guy wires still tight
      const b = brush(140, 128, haze), C = b.C;
      const mast = (px, top, lean, w) => {
        for (const side of [-1, 1]) b.line(px + side * w, 127, px + lean + side * 2, top, 2, C.body);
        for (let y = 118; y > top + 6; y -= 11) {
          const k = (127 - y) / (127 - top), cx = px + lean * k, half = w + (2 - w) * k;
          b.box(cx - half, y, half * 2, 1, C.body); b.line(cx - half, y, cx + half, y - 10, 1, C.dim);
        }
      };
      mast(38, 6, 3, 9); mast(96, 30, -4, 8); mast(122, 76, 2, 7);
      b.line(124, 76, 138, 92, 3, C.body); b.line(138, 92, 134, 104, 1, C.rust);
      for (const [a, y, c] of [[41, 8, 2], [41, 30, 16], [41, 8, 80], [92, 32, 62], [92, 32, 136]]) b.line(a, y, c, 127, 1, C.dim);
      b.box(30, 24, 7, 11, C.dim); b.box(46, 40, 6, 9, C.rust); b.box(84, 46, 7, 8, C.dim);
      return b.cv;
    },
  };

  function melt(cv, haze) {
    const x = cv.getContext('2d'), far = haze.map((v) => Math.round(v * 255)).join(','), g = x.createLinearGradient(0, cv.height - 18, 0, cv.height);
    g.addColorStop(0, 'rgba(' + far + ',0)'); g.addColorStop(1, 'rgba(' + far + ',0.85)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, cv.height - 18, cv.width, 18); x.globalCompositeOperation = 'source-over';
  }
  function mist(cv, haze) {
    const pad = 60, out = document.createElement('canvas');
    out.width = cv.width + pad * 2; out.height = cv.height;
    const x = out.getContext('2d'), far = haze.map((v) => Math.round(v * 255)).join(',');
    x.drawImage(cv, pad, 0);
    for (const [top, a, at] of [[30, 0.3, 0], [21, 0.34, 2.1], [13, 0.4, 4.3]]) {
      x.fillStyle = 'rgba(' + far + ',' + a + ')';
      for (let i = 0; i < out.width; i++) {
        const k = Math.sin(Math.PI * i / (out.width - 1)), d = Math.round(top * Math.pow(k, 0.45) + (3 * Math.sin(i * 0.07 + at) + Math.sin(i * 0.23 + at * 2)) * k);
        if (d > 0) x.fillRect(i, out.height - d, 1, d);
      }
    }
    out.pad = pad;
    return out;
  }
  function bank(cv, haze) {
    const pad = 80, out = document.createElement('canvas');
    out.width = cv.width + pad * 2; out.height = cv.height;
    const x = out.getContext('2d'), far = haze.map((v) => Math.round(v * 255));
    const fill = css(mix(far, [30, 22, 28], 0.42)), ridge = css(mix(far, [30, 22, 28], 0.26));
    for (let i = 0; i < out.width; i++) {
      const k = Math.sin(Math.PI * i / (out.width - 1)), d = Math.round(30 * Math.pow(k, 0.8) + 2 * Math.sin(i * 0.11) * k + Math.sin(i * 0.31) * k);
      if (d <= 0) continue;
      x.fillStyle = fill; x.fillRect(i, out.height - d, 1, d);
      x.fillStyle = ridge; x.fillRect(i, out.height - d, 1, 1);
    }
    x.drawImage(cv, pad, 0);
    out.pad = pad;
    return out;
  }
  const made = new Map();
  function art(id, haze) {
    const key = id + haze.map((v) => v.toFixed(2)).join();
    let c = made.get(key);
    if (!c) { if (made.size > 24) made.clear(); c = PAINT[id](haze); if (id === 'viaduct') c = mist(c, haze); else if (LIFT[id] < 0) c = bank(c, haze); else if (!LIFT[id]) melt(c, haze); made.set(key, c); }
    return c;
  }
  function extras(c, id, x, y, t, im) {
    const px = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + Math.round(a) * 2, y + Math.round(b) * 2, w * 2, h * 2); };
    if (id === 'windmill') {
      const frames = im.rotors, k = Math.floor(((t * 0.9 / (Math.PI * 2)) % 1 + 1) % 1 * frames.length), smooth = c.imageSmoothingEnabled;
      c.imageSmoothingEnabled = false; c.drawImage(frames[k], x, y, 112, 88); c.imageSmoothingEnabled = smooth;
    } else if (id === 'crane') {
      const sw = Math.sin(t * 0.8) * 4;
      for (let i = 0; i <= 26; i++) px(92 + sw * i / 26, 23 + i, 1, 1, 'rgba(32,22,30,0.9)');
      px(82 + sw, 50, 22, 11, 'rgb(128,66,46)'); px(82 + sw, 50, 22, 2, 'rgb(188,118,76)'); for (let i = 86; i < 104; i += 5) px(i + sw, 53, 1, 7, 'rgb(84,42,34)');
      if (Math.sin(t * 3) > 0.3) px(35, 0, 2, 2, '#ff6a4a');
    } else if (id === 'airship') {
      const turn = Math.abs(Math.sin(t * 9));
      px(109, 64 - Math.round(7 * turn), 1, Math.max(1, Math.round(14 * turn)), 'rgba(32,22,30,0.85)');
      if (Math.sin(t * 2.4) > 0.5) px(134, 27, 2, 2, '#ff6a4a');
    } else if (id === 'tower') {
      if (Math.sin(t * 2.4) > 0.5) px(31, 1, 2, 2, '#ff6a4a');
    } else if (id === 'dish') {
      if (Math.sin(t * 2.4) > 0.2) px(97, 0, 3, 3, '#ff6a4a');
    } else if (id === 'masts') {
      if (Math.sin(t * 2.4) > 0) { px(40, 3, 3, 3, '#ff6a4a'); px(40, 50, 2, 2, '#ff6a4a'); }
      if (Math.sin(t * 2.4 + 2.6) > 0) px(91, 27, 3, 3, '#ff6a4a');
    }
  }

  let mark = { key: null, at: 0 };
  function aurora(c, W, hz, t) {
    for (let k = 0; k < 2; k++) for (let x = 0; x < W; x += 6) {
      const y = Math.round((hz * (0.30 + 0.2 * k) + Math.sin(x * 0.006 + t * 0.21 + k * 2) * 24 + Math.sin(x * 0.017 - t * 0.33) * 9) / 3) * 3;
      const tall = 48 + 42 * (0.5 + 0.5 * Math.sin(x * 0.031 + t * 0.6 + k * 4));
      const lit = 0.55 + 0.45 * Math.sin(x * 0.09 - t * 0.9 + k * 3) * Math.sin(x * 0.023 + t * 0.4);
      const rgb = k ? '164,146,255' : '120,255,196';
      for (const [from, to, a] of [[1, 0.66, 0.05], [0.66, 0.36, 0.10], [0.36, 0.14, 0.17], [0.14, 0, 0.26], [0, -0.07, 0.12]]) {
        c.fillStyle = 'rgba(' + rgb + ',' + (a * lit).toFixed(3) + ')';
        c.fillRect(x, y - Math.round(tall * from), 6, Math.round(tall * from) - Math.round(tall * to));
      }
    }
  }
  function sky(c, W, hz, zid, nth, t) {
    const tint = nth > 2 ? LATE_SKY[zid] : nth > 1 ? EVE[zid] : null;
    if (tint) {
      const g = c.createLinearGradient(0, 0, 0, hz);
      for (const [at, col] of tint) g.addColorStop(at, col);
      c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
      if (nth > 2 && zid === 'storm') aurora(c, W, hz, t);
      for (let i = 0; i < 46; i++) {
        const y = 8 + (i * 67) % Math.max(1, Math.round(hz * 0.42)), tw = 0.5 + 0.35 * Math.sin(t * 1.6 + i * 2.1);
        c.fillStyle = 'rgba(255,240,226,' + (tw * (1 - y / (hz * 0.5))).toFixed(2) + ')';
        c.fillRect((i * 251 + 37) % W, y, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
      }
    }
  }
  function landmark(c, W, hz, zid, day, nth, off, t, haze, key, ready) {
    const id = landmarkOf(zid, day, nth);
    if (!id || !ready) return null;   // not before the fog colour has been read off a sky without it
    if (mark.key !== key) mark = { key, at: off };
    const im = art(id, haze), w = im.width * 2, h = im.height * 2;
    const x = Math.round(((520 + (off - mark.at) * 2 + w) % (W + 900) + (W + 900)) % (W + 900) - w), y = Math.round(hz + 4 + (FOOT[id] || 0) - h - (LIFT[id] > 0 ? LIFT[id] + Math.sin(t * 0.7) * 5 : LIFT[id] || 0));
    const smooth = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.drawImage(im, x, y, w, h);
    c.imageSmoothingEnabled = smooth;
    extras(c, id, x + (im.pad || 0) * 2, y, t, im);
    return { id, x, y, w, h };
  }

  function lamps(zid, nth, trainX, t, z, calm) {
    if (zid !== 'star' || nth < 2) return [];
    return [0, 1].map((i) => {
      const x = (((i * 760 + trainX * 0.57) % 1520) + 1520) % 1520 - 120, turn = calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4.2 + i * 2.4);
      return { x, y: 168, z, reach: 360 + 120 * turn, glow: 34 + 30 * turn, c: [1.0, 0.10, 0.07], power: 1.3 + 1.6 * turn };
    });
  }

  function fixtures(c, list) {
    for (const L of list) {
      const x = Math.round(L.x), y = L.y, on = (L.power - 1.3) / 1.6;
      c.fillStyle = '#1c141c'; c.fillRect(x - 11, y + 2, 22, 10); c.fillRect(x - 3, y + 12, 6, 8);
      c.fillStyle = on > 0.5 ? '#ff5236' : '#a62a22'; c.fillRect(x - 7, y - 8, 14, 10); c.fillRect(x - 5, y - 11, 10, 3);
      c.fillStyle = 'rgba(255,224,200,' + (0.35 + 0.55 * on).toFixed(2) + ')'; c.fillRect(x - 4, y - 6, 4, 4);
      c.fillStyle = 'rgba(255,48,28,' + (0.10 + 0.14 * on).toFixed(2) + ')';
      c.beginPath(); c.arc(x, y - 3, 17 + 9 * on, 0, Math.PI * 2); c.fill();
    }
  }

  window.I4ZONE = { visit, landmarkOf, sky, landmark, lamps, fixtures, HOME, LATE };
})();
