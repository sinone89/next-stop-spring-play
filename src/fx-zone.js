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
  const DISTANCE = 0.8;   // shared air for the water tower and the viaduct
  function brush(w, h, haze) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    const far = haze.map((v) => Math.round(v * 255));
    const tone = (col, k) => css(mix(far, col, k * (1 - DISTANCE)));
    const C = { body: tone([30, 22, 28], 0.66), dim: tone([30, 22, 28], 0.46), lit: tone([255, 214, 158], 0.34),
      rust: tone([152, 76, 46], 0.62), dark: tone([14, 10, 18], 0.78), red: tone([255, 106, 74], 0.34), warm: tone([255, 212, 137], 0.34) };
    cv.tones = C;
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
  function weathered(b, seed) {   // surface flecks clipped to the cached structure
    const c = b.cv.getContext('2d'); c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < b.cv.width * b.cv.height / 24; i++) {
      const x = (i * 37 + seed * 13) % b.cv.width, y = (i * 61 + Math.floor(i / 5) * 11 + seed) % b.cv.height;
      b.box(x, y, i % 4 ? 1 : 3, 1, i % 5 ? b.C.dim : b.C.rust);
    }
    c.globalCompositeOperation = 'source-over';
  }
  const LIFT = { plane: -22, airship: 78, ship: -16, dish: -12 };   // px above the horizon; below zero = sunk, the ground hides the rest
  const FOOT = { viaduct: 14 };   // px its feet stand below the horizon, on the ground itself

  const WRECKS = {};
  let towerPic = null;
  if (typeof Image !== 'undefined') { towerPic = new Image(); towerPic.src = 'assets/stacks/flat/tower_front.png'; }
  if (typeof Image !== 'undefined') for (const id of ['plane', 'ship', 'airship', 'dish']) {
    const im = new Image();
    im.src = 'assets/zones/wrecks/' + id + '.png';
    WRECKS[id] = im;
  }
  function wreck(id, haze) {
    const im = WRECKS[id];
    if (!im || !im.complete || !im.naturalWidth) return null;
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const c = cv.getContext('2d'), far = haze.map((v) => Math.round(v * 255)).join(',');
    c.drawImage(im, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(' + far + ',0.08)'; c.fillRect(0, 0, cv.width, cv.height);
    if (id !== 'airship') {   // the supplied soil meets the ground without a dark bottom rule
      for (const [n, alpha] of [[8, 0.12], [5, 0.18], [3, 0.24], [1, 0.3]]) {
        c.fillStyle = 'rgba(' + far + ',' + alpha + ')'; c.fillRect(0, cv.height - n, cv.width, n);
      }
    }
    c.globalCompositeOperation = 'source-over';
    return cv;
  }

  const PAINT = {
    tower(haze) {   // a water tower on four legs
      if (!towerPic || !towerPic.complete || !towerPic.naturalWidth) return null;
      const b = brush(64, 138, haze), c = b.cv.getContext('2d');
      c.drawImage(towerPic, 3, 7);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(' + haze.map(v => Math.round(v * 255)).join(',') + ',' + DISTANCE + ')'; c.fillRect(0, 0, 64, 138);
      c.globalCompositeOperation = 'source-over';
      return b.cv;
    },
    viaduct(haze) {   // a stone viaduct with one span fallen in
      const b = brush(210, 88, haze), C = b.C;
      const deck = (a, c) => { b.box(a, 12, c - a, 9, C.body); b.box(a, 12, c - a, 2, C.lit); for (let i = a + 3; i < c - 2; i += 8) b.box(i, 6, 2, 6, C.dim); };
      deck(0, 92); deck(132, 210);
      for (const px of [6, 44, 82, 136, 174]) {
        b.box(px, 20, 12, 68, C.body); b.box(px, 20, 3, 68, C.dim);
        b.box(px + 3, 22, 1, 61, C.lit); b.box(px + 10, 22, 2, 61, C.dark);
        for (let y = 30, row = 0; y < 88; y += 7, row++) {
          b.box(px, y, 12, 1, C.dim); b.box(px + 4, y + 1, 6, 1, C.dim);
          b.box(px + (row % 2 ? 5 : 8), y + 1, 1, 6, C.dark);
        }
        b.box(px - 2, 66, 16, 22, C.body); b.box(px - 2, 66, 16, 2, C.dim);   // the footing, wider than the pier
      }
      for (const px of [18, 56, 148, 186]) for (let i = 0; i < 26; i++) {
        const half = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((i - 12.5) / 13, 2))) * 14);
        b.box(px + i, 21, 1, Math.max(0, 16 - half), C.body);
      }
      b.line(92, 14, 106, 38, 6, C.body); b.line(132, 16, 124, 30, 5, C.body);
      for (const [a, y] of [[96, 34], [102, 30], [128, 36]]) b.line(a, y, a + 3, y + 14, 1, C.rust);
      for (const [a, y, w, h] of [[98, 66, 16, 8], [112, 60, 10, 14], [123, 69, 9, 5]]) { b.box(a, y, w, h, C.body); b.box(a, y, w, 2, C.dim); }
      weathered(b, 2);
      return b.cv;
    },
    plane(haze) { return wreck('plane', haze); },
    ship(haze) { return wreck('ship', haze); },
    airship(haze) { return wreck('airship', haze); },
    dish(haze) { return wreck('dish', haze); },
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
  function bank(cv, haze, id) {
    const pad = 80, below = 48, out = document.createElement('canvas');
    out.width = cv.width + pad * 2; out.height = cv.height + below;
    const x = out.getContext('2d'), far = haze.map((v) => Math.round(v * 255));
    const home = id === 'plane';
    const fill = css(mix(far, home ? [100, 82, 62] : [139, 119, 77], home ? 0.46 : 0.85));
    const ridge = css(mix(far, home ? [145, 113, 76] : [167, 144, 95], 0.65));
    const shade = css(mix(far, home ? [82, 65, 50] : [119, 99, 67], 0.65));
    x.drawImage(cv, pad, 0);
    for (let i = 0; i < out.width; i++) {
      const k = Math.sin(Math.PI * i / (out.width - 1)), d = Math.round(below * Math.min(1, k * 3) + (home ? 23 : 20) * Math.pow(k, 0.8) + 2 * Math.sin(i * 0.11) * k + Math.sin(i * 0.31) * k);
      if (d <= 0) continue;
      x.fillStyle = fill; x.fillRect(i, out.height - d, 1, d);
      x.fillStyle = ridge; x.fillRect(i, out.height - d, 1, 1);
      if (i % 7 < 3 && d > 5) { x.fillStyle = shade; x.fillRect(i, out.height - Math.round(d * 0.45), 1, 1); }
      if (i % 11 < 4 && d > 8) { x.fillStyle = ridge; x.fillRect(i, out.height - d + 3, 1, 1); }
    }
    out.pad = pad;
    out.below = below;
    return out;
  }
  const made = new Map();
  function art(id, haze, air) {
    const tint = LIFT[id] === undefined ? air : haze;
    const key = id + haze.concat(tint).map((v) => v.toFixed(2)).join();
    let c = made.get(key);
    if (!c) {
      c = PAINT[id](tint);
      if (!c) return null;
      if (made.size > 24) made.clear();
      if (id === 'viaduct') c = mist(c, haze); else if (LIFT[id] < 0) c = bank(c, haze, id); else if (!LIFT[id]) melt(c, haze);
      made.set(key, c);
    }
    return c;
  }
  function extras(c, id, x, y, t, im) {
    const C = im.tones;
    const px = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + Math.round(a) * 2, y + Math.round(b) * 2, w * 2, h * 2); };
    if (id === 'airship') {
      const turn = Math.abs(Math.sin(t * 9));
      px(70, 43 - Math.round(4 * turn), 1, Math.max(1, Math.round(8 * turn)), 'rgb(122,102,120)');
      if (Math.sin(t * 2.4) > 0.5) px(89, 2, 1, 1, '#c18c7c');
    } else if (id === 'tower') {
      if (Math.sin(t * 2.4) > 0.5) px(31, 9, 1, 1, C.warm);
    } else if (id === 'dish') {
      if (Math.sin(t * 2.4) > 0.2) px(103, 19, 1, 1, '#bba071');
    }
  }

  const FAR = {
    windmill: { files: ['windmill', 'wheel'], drop: 12, sink: 12, hub: [18, 5], wheel: 33 },
    crane: { files: ['crane', 'load'], drop: 12, sink: 12, cable: [75, 20], len: 12, hook: [8, 0], lamps: [[28, 0]] },
    masts: { files: ['masts'], drop: 18, sink: 18, lamps: [[16, 1], [48, 18], [74, 45]] },
  };
  const STRENGTH = 0.22, FLOOR = 13, LAMP = [176, 82, 68];   // darker than the sky by this share, at least FLOOR
  const farPics = {};
  if (typeof Image !== 'undefined') for (const id of ['windmill', 'wheel', 'crane', 'load', 'masts']) {
    const im = new Image();
    im.src = 'assets/zones/far/' + id + '.png';
    farPics[id] = im;
  }
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  let probe = null;
  function skyRows(c, y0, rows) {
    const m = c.getTransform(), W = 96;
    if (!probe) probe = document.createElement('canvas');
    probe.width = W; probe.height = rows;
    const x = probe.getContext('2d', { willReadFrequently: true });
    x.drawImage(c.canvas, 0, y0 * m.d + m.f, c.canvas.width, rows * 2 * m.d, 0, 0, W, rows);
    const data = x.getImageData(0, 0, W, rows).data, raw = [];
    for (let j = 0; j < rows; j++) raw.push([0, 1, 2].map((i) => {
      const v = [];
      for (let k = 0; k < W; k++) v.push(data[(j * W + k) * 4 + i]);
      return v.sort((a, b) => a - b)[W >> 1];
    }));
    return raw.map((_, j) => {
      const near = raw.slice(Math.max(0, j - 3), j + 4);
      return [0, 1, 2].map((i) => near.reduce((s, v) => s + v[i], 0) / near.length);
    });
  }
  function farTone(sky, j, h, tone) {
    const bg = sky[Math.min(h - 1, Math.max(0, j))], L = Math.max(1, lum(bg));
    const low = Math.min(1, Math.max(0, (j - h * 0.55) / (h * 0.45)));
    const d = Math.max(L * STRENGTH, FLOOR) * [1.2, 1, 0.72][tone] * (1 - 0.55 * low), f = Math.max(0, L - d) / L;
    return bg.map((v) => Math.round(v * f));
  }
  function tinted(im, sky, h, sink, top, period) {
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const x = cv.getContext('2d');
    x.drawImage(im, 0, 0);
    const pic = x.getImageData(0, 0, cv.width, cv.height), a = pic.data;
    for (let y = 0; y < cv.height; y++) {
      const j = top + (period ? y % period : y), thin = Math.min(1, Math.max(0, (h - j) / sink));
      const row = [0, 1, 2].map((n) => farTone(sky, j, h, n));
      for (let i = 0; i < cv.width; i++) {
        const o = (y * cv.width + i) * 4;
        if (a[o + 3] < 128) { a[o + 3] = 0; continue; }
        const col = row[Math.min(2, Math.round(a[o] / 100))];
        a[o] = col[0]; a[o + 1] = col[1]; a[o + 2] = col[2]; a[o + 3] = Math.round(255 * thin);
      }
    }
    x.putImageData(pic, 0, 0);
    return cv;
  }
  function farArt(c, id, y, h, up) {
    const P = FAR[id], sky = skyRows(c, y, h);
    const made1 = { body: tinted(farPics[id], sky, h, P.sink, up), lamps: (P.lamps || []).map(([lx, ly]) => [lx, ly, css(mix(sky[ly], LAMP, 0.72))]) };
    if (P.wheel) made1.wheel = tinted(farPics.wheel, sky, h, P.sink, up + P.hub[1] - Math.floor(P.wheel / 2), P.wheel);
    if (P.cable) {
      made1.cable = Array.from({ length: P.len + 1 }, (_, i) => css(farTone(sky, P.cable[1] + i, h, 1)));
      made1.load = tinted(farPics.load, sky, h, P.sink, P.cable[1] + P.len);
    }
    return made1;
  }
  function farLandmark(c, W, hz, id, off, t, haze, air) {
    const P = FAR[id];
    if (!P.files.every((f) => farPics[f] && farPics[f].complete && farPics[f].naturalWidth)) return null;
    const up = P.wheel ? Math.floor(P.wheel / 2) - P.hub[1] : 0;
    const rows = farPics[id].naturalHeight + up, w = farPics[id].naturalWidth * 2, h = rows * 2;
    const x = along(W, off, w), y = Math.round(hz + 4 + P.drop - h);
    const key = id + ':' + y + ':' + haze.concat(air).map((v) => v.toFixed(2)).join();
    let pic = made.get(key);
    if (!pic) {
      pic = farArt(c, id, y, rows, up);
      if (made.size > 24) made.clear();
      made.set(key, pic);
    }
    const smooth = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    const paste = (im, a, b) => c.drawImage(im, x + a * 2, y + b * 2, im.width * 2, im.height * 2);
    const dot = (a, b, col) => { c.fillStyle = col; c.fillRect(x + a * 2, y + b * 2, 2, 2); };
    paste(pic.body, 0, up);
    if (P.wheel) {
      const D = P.wheel, k = Math.floor(((t * 0.9 / (Math.PI * 2)) % 1 + 1) % 1 * 64);
      c.drawImage(pic.wheel, k % 8 * D, Math.floor(k / 8) * D, D, D, x + (P.hub[0] - Math.floor(D / 2)) * 2, y + (up + P.hub[1] - Math.floor(D / 2)) * 2, D * 2, D * 2);
    }
    if (P.cable) {
      const [cx, cy] = P.cable, sw = Math.round(Math.sin(t * 0.8) * 3);
      for (let i = 0; i <= P.len; i++) dot(cx + Math.round(sw * i / P.len), cy + i, pic.cable[i]);
      paste(pic.load, cx + sw - P.hook[0], cy + P.len - P.hook[1]);
    }
    pic.lamps.forEach(([lx, ly, col], n) => { if (Math.sin(t * (P.cable ? 3 : 2.4) + (n === 1 ? 2.6 : 0)) > (P.cable ? 0.3 : 0)) dot(lx, ly, col); });
    c.imageSmoothingEnabled = smooth;
    return { id, x, y, w, h };
  }

  let mark = { key: null, at: 0 };
  const along = (W, off, w) => Math.round(((520 + (off - mark.at) * 2 + w) % (W + 900) + (W + 900)) % (W + 900) - w);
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
  function landmark(c, W, hz, zid, day, nth, off, t, haze, key, ready, air = haze) {
    const id = landmarkOf(zid, day, nth);
    if (!id || !ready) return null;   // not before the fog colour has been read off a sky without it
    if (mark.key !== key) mark = { key, at: off };
    if (FAR[id]) return farLandmark(c, W, hz, id, off, t, haze, air);
    const im = art(id, haze, air);
    if (!im) return null;
    const w = im.width * 2, h = im.height * 2;
    const x = along(W, off, w), y = Math.round(hz + 4 + (FOOT[id] || 0) - h + (im.below || 0) * 2 - (LIFT[id] > 0 ? LIFT[id] + Math.sin(t * 0.7) * 5 : LIFT[id] || 0));
    const smooth = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.drawImage(im, x, y, w, h);
    c.imageSmoothingEnabled = smooth;
    extras(c, id, x + (im.pad || 0) * 2, y, t, im);
    return { id, x, y, w, h };
  }

  function farTower(c, hz, at, t, haze, air = haze) {
    const im = art('tower', haze, air);
    if (!im) return null;
    const w = Math.round(im.width * at.s), h = Math.round(im.height * at.s), x = Math.round(at.x), y = Math.round(hz + 4 - h);
    const smooth = c.imageSmoothingEnabled, alpha = c.globalAlpha;
    c.imageSmoothingEnabled = false; c.globalAlpha = at.a;
    c.drawImage(im, x, y, w, h);
    c.globalAlpha = at.a * (0.6 + 0.4 * Math.sin(t * 2.4)); c.fillStyle = '#ffd590';   // one warm lamp, so the eye finds it
    c.fillRect(x + Math.round(31 * at.s), y + Math.round(9 * at.s), 3, 3);
    c.imageSmoothingEnabled = smooth; c.globalAlpha = alpha;
    return { x, y, w, h };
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
      c.fillStyle = '#58494a'; c.fillRect(x - 11, y + 2, 22, 2); c.fillRect(x - 3, y + 12, 2, 6);
      c.fillStyle = '#756362'; c.fillRect(x - 9, y + 5, 2, 2); c.fillRect(x + 7, y + 5, 2, 2);
      c.fillStyle = on > 0.5 ? '#ff5236' : '#a62a22'; c.fillRect(x - 7, y - 8, 14, 10); c.fillRect(x - 5, y - 11, 10, 3);
      c.fillStyle = 'rgba(255,224,200,' + (0.35 + 0.55 * on).toFixed(2) + ')'; c.fillRect(x - 4, y - 6, 4, 4);
      c.fillStyle = '#4b3034'; c.fillRect(x - 7, y - 8, 2, 10); c.fillRect(x + 3, y - 8, 2, 10); c.fillRect(x - 7, y - 2, 14, 2);
      c.fillStyle = 'rgba(255,72,40,' + (0.08 + 0.1 * on).toFixed(2) + ')';
      for (let j = -16; j <= 16; j += 2) {
        const half = Math.round(Math.sqrt(Math.max(0, 256 - j * j)) / 2) * 2;
        c.fillRect(x - half, y - 4 + j, half * 2, 2);
      }
    }
  }

  window.I4ZONE = { visit, landmarkOf, sky, landmark, farTower, lamps, fixtures, HOME, LATE };
})();
