(function (root) {
  'use strict';
  const TAU = Math.PI * 2, cache = new Map(), pictures = new WeakMap();
  const snap = v => Math.round(v / 2) * 2;
  const hash = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function keep(key, make) {
    if (cache.has(key)) return cache.get(key);
    const p = make(); if (cache.size >= 1024) cache.delete(cache.keys().next().value); cache.set(key, p); return p;
  }
  function stamp(c, p, x, y) {
    const was = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
    c.drawImage(p.c, snap(x + p.x), snap(y + p.y), p.c.width * 2, p.c.height * 2); c.imageSmoothingEnabled = was;
  }
  function line(c, x0, y0, x1, y1, color, wide = 2) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2)), w = Math.max(2, snap(wide));
    c.fillStyle = color;
    for (let i = 0; i <= n; i++) c.fillRect(snap(x0 + (x1 - x0) * i / n - w / 2), snap(y0 + (y1 - y0) * i / n - w / 2), w, w);
  }
  function ring(c, x, y, rx, ry, color, wide = 2, from = 0, to = TAU) {
    const n = Math.max(8, Math.ceil(Math.max(rx, ry) * Math.abs(to - from) / 2)); c.fillStyle = color;
    for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n; c.fillRect(snap(x + Math.cos(a) * rx - wide / 2), snap(y + Math.sin(a) * ry - wide / 2), wide, wide); }
  }
  function disc(c, x, y, rx, ry, color) {
    c.fillStyle = color;
    for (let dy = -ry; dy <= ry; dy += 2) {
      const half = Math.sqrt(Math.max(0, 1 - (dy / Math.max(1, ry)) ** 2)) * rx;
      c.fillRect(snap(x - half), snap(y + dy), Math.max(2, snap(half * 2)), 2);
    }
  }
  function spark(c, x, y, frame, metal, big) {
    const f = Math.max(0, Math.min(7, Math.floor(frame * 8))), key = 'hit' + f + !!metal + !!big;
    stamp(c, keep(key, () => {
      const cv = canvas(32, 32), g = cv.getContext('2d'), col = metal ? ['#71869a', '#b9d1df', '#fff4ce'] : ['#966b45', '#dba162', '#fff0b8'];
      const t = f / 7, rad = (big ? 11 : 8) * (0.4 + t * 0.7);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996, d = rad * (0.5 + hash(i, 3) * 0.5), px = 16 + Math.cos(a) * d, py = 16 + Math.sin(a) * d;
        if (hash(i, 7) < t * 0.65) continue;
        g.fillStyle = col[i % 3]; g.fillRect(Math.round(px), Math.round(py), i % 3 ? 1 : 2, 1);
      }
      g.fillStyle = col[2]; const core = Math.max(1, Math.round((1 - t) * (big ? 4 : 3))); g.fillRect(16 - (core >> 1), 16 - (core >> 1), core, core);
      return { c: cv, x: -32, y: -32 };
    }), x, y);
  }
  function flash(c, x, y, radius, age, strength) {
    if (!(strength > 0) || age >= 1) return;
    const frames = keep('flash' + radius, () => Array.from({ length: 8 }, (_, frame) => {
      const r = Math.ceil(radius / 2), S = r * 2 + 4, cv = canvas(S, S), g = cv.getContext('2d'), mid = S / 2, t = frame / 7;
      const core = Math.min(23, r * 0.36) * (1 + t * 0.35), grow = 0.55 + 0.45 * Math.min(1, t * 2.5);
      for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
        const dx = px - mid, dy = py - mid, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), spoke = Math.abs(Math.sin(a * 4 + 0.2));
        const beam = d < r * grow * (0.6 + 0.25 * Math.cos(a * 4)) && spoke < (2.8 * (1 - t * 0.7)) / Math.max(1, d);
        const body = d < core * (0.85 + hash(px >> 1, py >> 1) * 0.25);
        if (!body && !beam) continue;
        if (d > core && hash(px, py) < t * 0.65) continue;
        g.fillStyle = d < core * 0.55 ? '#ffffff' : d < core * 0.82 ? '#fff9dc' : d < core ? '#f4df9e' : '#c6b888'; g.fillRect(px, py, 1, 1);
      }
      return { c: cv, x: -S, y: -S };
    }));
    const a = c.globalAlpha; c.globalAlpha *= strength * (1 - age * age); stamp(c, frames[Math.min(7, Math.floor(age * 8))], x, y); c.globalAlpha = a;
  }
  function ray(c, x0, y0, x1, y1, fade) {
    const a = Math.atan2(y1 - y0, x1 - x0), angle = Math.round(a * 128 / TAU), ca = Math.cos(a), sa = Math.sin(a), len = Math.hypot(x1 - x0, y1 - y0);
    const tile = keep('ray' + angle, () => {
      const cv = canvas(44, 44), g = cv.getContext('2d'), turn = angle * TAU / 128, co = Math.cos(turn), si = Math.sin(turn);
      for (let d = 0; d <= 32; d++) for (let v = -2; v <= 2; v++) {
        if (Math.abs(v) > 1 && hash(d, v + 5) < 0.65) continue;
        g.fillStyle = v === 0 ? '#f0fdff' : Math.abs(v) === 1 ? '#a7e4f1' : 'rgba(100,143,167,0.4)';
        g.fillRect(Math.round(5 + co * d - si * v + (co < 0 ? 32 : 0)), Math.round(5 + si * d + co * v + (si < 0 ? 32 : 0)), 1, 1);
      }
      return { c: cv, x: -10 - (co < 0 ? 64 : 0), y: -10 - (si < 0 ? 64 : 0) };
    });
    const al = c.globalAlpha; c.globalAlpha *= fade;
    let d = 0;
    for (; d + 64 <= len; d += 64) stamp(c, tile, x0 + ca * d, y0 + sa * d);
    line(c, x0 + ca * d, y0 + sa * d, x1, y1, '#9adce9', 4); line(c, x0 + ca * d, y0 + sa * d, x1, y1, '#f0fdff', 2);
    c.globalAlpha = al;
  }
  function chip(c, x, y, color, size, angle = 0) {
    const n = size < 6 ? 2 : size < 11 ? 4 : size < 17 ? 7 : 10, phase = ((Math.round(angle * 16 / TAU) % 16) + 16) % 16;
    stamp(c, keep('chip' + color + n + ':' + phase, () => {
      const cv = canvas(24, 24), g = cv.getContext('2d'), a = phase * TAU / 16, co = Math.cos(a), si = Math.sin(a);
      for (let py = 0; py < 24; py++) for (let px = 0; px < 24; px++) {
        const dx = px - 12, dy = py - 12, u = dx * co + dy * si, v = dy * co - dx * si;
        if (Math.abs(u) > n / 2 || Math.abs(v) > n / 3 || u + v > n * 0.62) continue;
        g.fillStyle = color; g.fillRect(px, py, 1, 1);
        g.fillStyle = v < -n / 3 + 1 ? 'rgba(255,230,190,0.35)' : v > n / 3 - 1 ? 'rgba(25,25,35,0.5)' : 'rgba(25,25,35,0.1)'; g.fillRect(px, py, 1, 1);
      }
      return { c: cv, x: -24, y: -24 };
    }), x, y);
  }
  function turned(c, it, x, y, angle) {
    if (!it || !it.img || !it.img.width) return false;
    let set = pictures.get(it.img);
    if (!set) {
      const src = canvas(it.img.width, it.img.height), g = src.getContext('2d', { willReadFrequently: true }); g.drawImage(it.img, 0, 0);
      set = { frames: new Map(), source: g.getImageData(0, 0, src.width, src.height), width: src.width, height: src.height }; pictures.set(it.img, set);
    }
    const n = Math.round(angle * 32 / TAU), key = n + ':' + it.ax + ':' + it.ay;
    let p = set.frames.get(key);
    if (!p) {
      const src = set, s = set.source, a = n * TAU / 32, co = Math.cos(a), si = Math.sin(a);
      const corners = [[-it.ax, -it.ay], [src.width - it.ax, -it.ay], [src.width - it.ax, src.height - it.ay], [-it.ax, src.height - it.ay]].map(([u, v]) => [u * co - v * si, u * si + v * co]);
      const left = Math.floor(Math.min(...corners.map(p => p[0])) / 2) * 2, top = Math.floor(Math.min(...corners.map(p => p[1])) / 2) * 2;
      const w = Math.ceil((Math.max(...corners.map(p => p[0])) - left) / 2) + 1, h = Math.ceil((Math.max(...corners.map(p => p[1])) - top) / 2) + 1;
      const cv = canvas(w, h), cg = cv.getContext('2d'), pixels = cg.createImageData(w, h);
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const dx = left + px * 2 + 1, dy = top + py * 2 + 1, sx = Math.floor(dx * co + dy * si + it.ax), sy = Math.floor(dy * co - dx * si + it.ay);
        if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
        const from = (sy * src.width + sx) * 4, to = (py * w + px) * 4;
        if (s.data[from + 3] < 128) continue;
        for (let k = 0; k < 3; k++) pixels.data[to + k] = s.data[from + k]; pixels.data[to + 3] = 255;
      }
      cg.putImageData(pixels, 0, 0); p = { c: cv, x: left, y: top }; set.frames.set(key, p);
    }
    stamp(c, p, x, y); return true;
  }
  function plate(c, x, y, w, h, angle) {
    const W = Math.ceil(w / 2) * 2, H = Math.ceil(h / 2) * 2;
    const it = keep('plate' + W + ':' + H, () => {
      const cv = canvas(W + 8, H + 8), g = cv.getContext('2d');
      for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px += 2) {
        if (py < H * 0.18 * px / Math.max(1, W)) continue;
        g.fillStyle = px < 4 ? '#8993a1' : px > W - 6 ? '#313744' : py > H - 4 ? '#252a35' : '#4a505e';
        if (py > H * 0.28 && py < H * 0.4 && px > 4 && px < W - 6) g.fillStyle = '#6c7385';
        if (py > H * 0.65 && py < H * 0.79 && px > 4 && px < W - 6) g.fillStyle = '#b79a4c';
        g.fillRect(px + 4, py + 4, 2, 2);
      }
      return { img: cv, ax: W / 2 + 4, ay: H + 4 };
    });
    turned(c, it, x, y, angle);
  }
  root.I4PIXELFX = { line, ring, disc, spark, flash, ray, chip, turned, plate };
})(typeof window !== 'undefined' ? window : globalThis);
