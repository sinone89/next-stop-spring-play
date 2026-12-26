
const W = 120, H = 150, CX = 60, FLOOR = 142;   // sprite cell; the soles stand on FLOOR
const INK = [22, 19, 30];
const cache = new Map();

const KINDS = {
  raft: { waist: 62, paint(p) {
    p.poly('#6d5f44', [[9, 98], [28, 92], [31, 52], [13, 48]]);            // pack
    p.oval('#8a4f3e', 21, 101, 15, 8); p.box('#3b2f2c', 16, 93, 19, 110); p.box('#3b2f2c', 27, 93, 30, 109);
    legs(p, '#3d3a46', '#2a2427', 40);
    p.poly('#59644f', [[-15, 32], [-13, 78], [-8, 86], [10, 86], [15, 74], [17, 32], [2, 36]]);   // coat
    p.box('#2f2a2a', -13, 56, 15, 60);
    p.poly('#59644f', [[-10, 80], [-12, 101], [-4, 109], [8, 106], [11, 94], [8, 82]]);           // hood
    p.poly('#211b26', [[-10, 84], [-9, 98], [-2, 102], [1, 92], [-1, 84]]);
    p.box('#d8a988', -9, 85, -3, 90);
    p.poly('#6b7558', [[-6, 80], [-16, 58], [-18, 46], [-12, 45], [-4, 66]]);                     // arm
    p.box('#d8a988', -19, 41, -13, 46);
    p.poly('#9a8058', [[-27, 39], [-21, 43], [-12, 43], [-7, 38], [-8, 24], [-26, 24]]); p.box('#5a4530', -26, 33, -8, 35);
  } },
  whaleTown: { waist: 68, paint(p) {
    legs(p, '#333443', '#201c22', 48);
    p.poly('#3f4d6e', [[-14, 34], [-12, 88], [-8, 94], [9, 94], [13, 86], [15, 34], [3, 40]]);
    p.box('#c9c4a8', -13, 46, 14, 49); p.box('#262b3d', -12, 64, 13, 68); p.box('#c7a45a', -3, 70, -1, 90);
    p.oval('#d8a988', -1, 101, 7, 8); p.box('#2b1f22', 2, 94, 8, 106);
    p.box('#2b3350', -9, 106, 8, 113); p.box('#2b3350', -14, 104, -4, 107); p.box('#c7a45a', -7, 106, 8, 108);
    p.box('#7c4038', -9, 92, 9, 96);
    p.line('#57432f', -9, 90, 12, 56, 3); p.box('#6a5038', 8, 40, 23, 58); p.box('#463424', 8, 52, 23, 55);
    p.poly('#4a5a80', [[-8, 87], [-17, 66], [-21, 54], [-15, 52], [-5, 74]]);
    p.box('#d8a988', -22, 49, -16, 54);
    p.box('#3a3438', -23, 44, -15, 49); p.box('#3a3438', -25, 30, -13, 33); p.glow('#ffdf8c', -23, 33, -15, 44); p.box('#3a3438', -20, 33, -18, 44);
  } },
  kite: { waist: 32, paint(p) {
    legs(p, '#4a4458', '#3a2c2a', 20, 5);
    p.poly('#a8523f', [[-12, 16], [-10, 44], [-5, 50], [6, 50], [11, 42], [13, 16]]);
    p.box('#e0c9a0', -1, 20, 1, 46);
    p.poly('#a8523f', [[-13, 48], [-14, 64], [-6, 74], [8, 72], [13, 62], [11, 48], [0, 44]]);
    p.poly('#2a2030', [[-12, 50], [-11, 62], [-4, 67], [2, 62], [2, 50], [-4, 47]]);
    p.box('#e6bb98', -10, 50, -1, 60); p.box('#2a2030', -8, 55, -6, 57); p.box('#3b2c28', -10, 60, 1, 64);
    p.poly('#b96049', [[-5, 44], [-16, 30], [-12, 26], [-2, 36]]);
    p.box('#e6bb98', -18, 25, -13, 30); p.box('#c9a05c', -22, 26, -18, 33);
    p.line('#d9d2c0', -21, 33, -34, 58, 1); p.line('#d9d2c0', -34, 58, -38, 82, 1); p.line('#d9d2c0', -38, 82, -33, 96, 1);
  } },
  merchant: { waist: 52, paint(p) {
    p.poly('#57432f', [[6, 40], [8, 118], [16, 124], [34, 120], [38, 46], [28, 38]]);
    p.oval('#6e7a58', 22, 126, 17, 8); p.box('#3b2f2c', 13, 119, 16, 134); p.box('#3b2f2c', 28, 119, 31, 134);
    p.box('#7d6344', 11, 92, 35, 110); p.box('#3b2f2c', 11, 100, 35, 102); p.box('#4c3a2a', 12, 56, 36, 84);
    p.line('#2f2a2a', 37, 104, 44, 92, 1); p.oval('#8d949c', 44, 86, 8, 7); p.box('#8d949c', 49, 86, 55, 89);
    p.line('#2f2a2a', 37, 72, 42, 62, 1); p.box('#4f8a7a', 39, 46, 46, 62); p.box('#c9c4a8', 41, 62, 44, 66);
    legs(p, '#4a3f3a', '#2a2427', 32);
    p.poly('#8c6a3c', [[-22, 30], [-10, 82], [-4, 86], [6, 86], [14, 76], [20, 32], [4, 38], [-6, 26]]);
    p.line('#c99a54', -19, 36, 18, 38, 3); p.line('#5a3f2a', -14, 56, 16, 58, 2);
    p.oval('#d8a988', -8, 90, 7, 8); p.box('#4a3a34', -13, 81, -3, 87);
    p.poly('#3f342c', [[-25, 95], [-12, 99], [-9, 108], [1, 107], [5, 98], [13, 95], [-5, 92]]);
    p.box('#d8a988', -24, 40, -18, 45); p.line('#6b4c30', -25, 2, -20, 58, 3);
  } },
};

function legs(p, cloth, boot, top, gap) {
  const g = gap || 7;
  for (const s of [-1, 1]) {
    p.box(cloth, s * g - 4, 7, s * g + 4, top);
    p.box(boot, s * g - 6, 0, s * g + 4, 8);
    p.box(boot, s * g - 8, 0, s * g - 6, 4);
  }
}

function painter(c, lit) {
  const fill = (col) => { c.fillStyle = col; };
  const row = (x0, x1, y) => c.fillRect(Math.round(CX + x0), FLOOR - y - 1, Math.max(1, Math.round(x1) - Math.round(x0)), 1);
  const poly = (col, pts) => {
    fill(col);
    const ys = pts.map((q) => q[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs = [], m = y + 0.5;
      pts.forEach(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= m && by > m) || (by <= m && ay > m)) xs.push(ax + (bx - ax) * (m - ay) / (by - ay)); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) row(xs[i], xs[i + 1], y);
    }
  };
  return {
    poly,
    box(col, x0, y0, x1, y1) { fill(col); for (let y = y0; y < y1; y++) row(x0, x1, y); },
    oval(col, x, y, rx, ry) { fill(col); for (let j = -ry; j < ry; j++) { const h = rx * Math.sqrt(Math.max(0, 1 - ((j + 0.5) / ry) ** 2)); row(x - h, x + h, y + j); } },
    line(col, x0, y0, x1, y1, w) { fill(col); const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = Math.round(y0 + (y1 - y0) * i / n); row(x - w / 2, x + w / 2, y); } },
    glow(col, x0, y0, x1, y1) { fill(col); for (let y = y0; y < y1; y++) row(x0, x1, y); lit.push([Math.round(CX + x0), FLOOR - y1, x1 - x0, y1 - y0, col]); },
  };
}

function light(c, dir) {
  const img = c.getImageData(0, 0, W, H), d = img.data, src = d.slice();
  const solid = (x, y) => x >= 0 && x < W && y >= 0 && y < H && src[(y * W + x) * 4 + 3] > 0;
  let minX = W, maxX = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!solid(x, y)) {
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) { d[i] = INK[0]; d[i + 1] = INK[1]; d[i + 2] = INK[2]; d[i + 3] = 255; }
        continue;
      }
      let t = (x - minX) / Math.max(1, maxX - minX); if (dir > 0) t = 1 - t;   // 0 = the lamp side
      const near = !solid(x + dir, y) || !solid(x + 2 * dir, y);
      const k = near ? [1.34, 1.16, 0.90] : t < 0.36 ? [1.12, 1.03, 0.92] : t < 0.64 ? [0.90, 0.88, 0.90] : [0.62, 0.62, 0.78];
      const add = near ? [30, 18, 0] : [0, 0, 4];
      for (let n = 0; n < 3; n++) d[i + n] = Math.min(255, src[i + n] * k[n] + add[n]);
      d[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
}

function sprite(kind, dir) {
  const key = kind + '|' + dir; let s = cache.get(key); if (s) return s;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true }), lit = [];
  KINDS[kind].paint(painter(c, lit));
  light(c, dir);
  for (const [x, y, w, h, col] of lit) {   // things that shine keep their own colour, over the shading
    c.fillStyle = col; c.fillRect(x, y, Math.floor(w / 2) - 1, h); c.fillRect(x + Math.floor(w / 2) + 1, y, Math.ceil(w / 2) - 1, h);
    c.fillStyle = '#fff6d2'; c.fillRect(x + 1, y + 3, 2, h - 6);
  }
  const d = c.getImageData(0, 0, W, H).data; let top = 0;
  find: for (let y = 0; y < H; y++) for (let x = CX - 16; x < CX + 16; x++) if (d[(y * W + x) * 4 + 3]) { top = y; break find; }
  cache.set(key, (s = { cv, top, lit }));
  return s;
}

const STATION_HUE = { tank: [188, 0.55], market: [14, 0.66], mine: [44, 0.68], signal: [218, 0.55], green: [108, 0.46], final: [328, 0.46] };
const ACCENT = {   // per kind: the hues of the one garment that names the figure
  raft: (h, s) => h >= 195 && h <= 320 && s > 0.08,   // scarf and cap
  whaleTown: (h, s, v) => h >= 30 && h <= 52 && s > 0.55 && v > 0.35,   // rail jacket
  kite: (h, s) => (h >= 340 || h <= 9) && s > 0.38,   // padded coat
  merchant: (h, s) => h >= 205 && h <= 320 && s > 0.10,   // hooded cape
};
const dressed = new Map();

export function stationDress(img, kind, station, cellH) {
  const tone = STATION_HUE[station], accent = ACCENT[kind];
  if (!tone || !accent) return img;
  const key = kind + '|' + station; let cv = dressed.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const all = c.getImageData(0, 0, cv.width, cv.height), d = all.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, s = mx ? (mx - mn) / mx : 0;
    let h = mx === mn ? 0 : mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
    h = (h * 60 + 360) % 360;
    const rel = (Math.floor(i / 4 / cv.width) % cellH) / cellH;
    let sat;
    if (v > 0.16 && accent(h, s, v)) sat = Math.max(s * 0.9, tone[1]);
    else if (rel > 0.36 && rel < 0.80 && h <= 42 && s > 0.14 && s < 0.78 && v > 0.14 && v < 0.52) sat = s * 0.62;   // the brown coat leans the same way, muted
    else continue;
    const f = (n) => { const k = (n + tone[0] / 60) % 6; return Math.round(255 * v * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1)))); };
    d[i] = f(5); d[i + 1] = f(3); d[i + 2] = f(1);
  }
  c.putImageData(all, 0, 0);
  dressed.set(key, cv);
  return cv;
}

const NECK = { kite: 0.38, merchant: 0.21, raft: 0.21, whaleTown: 0.21 };
const TURN_AT = 0.7, TURN_SEC = 0.1;   // seconds after they are first on screen
const GEST = { every: 9, at: 6.5, mix: 0.12, hold: 1.4 };

export function stationMotion(t, seen) {
  const greet = (seen >= 0.95 && seen < 1.13) || (seen >= 1.3 && seen < 1.48);
  const n = t % 7, h = (t + 4) % 11;
  return {
    sink: Math.sin(t * 2.2) > 0.55 ? 1 : 0,
    nod: greet || n < 0.18 || (n >= 0.36 && n < 0.54) ? 2 : 0,
    hitch: h < 0.16 ? 3 : h >= 0.3 && h < 0.44 ? 2 : 0,
    face: seen < TURN_AT ? -1 : 1,                                           // -1 = still looking down the platform
    squeeze: seen >= TURN_AT && seen < TURN_AT + TURN_SEC ? 0.55 : 1,        // one narrow picture in the middle of the turn
  };
}

export function stationGesture(t, breathe, wave) {
  const base = breathe[0] + Math.floor(t * 2) % breathe[1];
  if (!wave) return { frame: base, over: -1, k: 0 };
  const u = (t % GEST.every) - GEST.at;
  if (u < 0) return { frame: base, over: -1, k: 0 };
  if (u < GEST.mix) return { frame: base, over: wave[0], k: 0.5 };
  if (u < GEST.mix + GEST.hold) return { frame: wave[0] + (u < GEST.mix + GEST.hold * 0.55 ? 0 : wave[1] - 1), over: -1, k: 0 };
  if (u < GEST.mix * 2 + GEST.hold) return { frame: wave[0] + wave[1] - 1, over: base, k: 0.5 };
  return { frame: base, over: -1, k: 0 };
}

const firstSeen = new WeakMap();
export function seenFor(key, visible, now) {   // seconds since `key` was first visible; 0 while it has not been
  if (!firstSeen.has(key)) { if (!visible) return 0; firstSeen.set(key, now); }
  return now - firstSeen.get(key);
}

export function drawStationPerson(ctx, S, kind, x, feet, t, seen) {
  const { img, cw, ch, ax, ay, d } = S;
  const m = stationMotion(t, seen), g = stationGesture(t, S.acts ? S.acts.breathe : S.breathe, S.acts && S.acts.wave);
  const neck = Math.round(ay * (NECK[kind] || 0.23)), waist = Math.round(ay * 0.54);
  const nod = g.over >= 0 ? 0 : m.nod, up = m.sink + m.hitch;
  const left = Math.round(-ax) / d, top = Math.round(feet * d - (ay + 1)) / d;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x * d) / d, 0);
  ctx.scale(m.face * m.squeeze, 1);
  const slice = (f, y0, y1, dy) => ctx.drawImage(img, f * cw, y0, cw, y1 - y0, left, top + y0 / d + dy, cw / d, (y1 - y0) / d);
  const whole = (f) => { slice(f, waist, ch, 0); slice(f, neck, waist, up); slice(f, 0, neck, up + nod); };
  whole(g.frame);
  if (g.over >= 0) { ctx.globalAlpha *= g.k; whole(g.over); }
  ctx.restore();
  return top + up + nod;
}

export function drawStationGuest(ctx, kind, x, soleY, lampDir, t) {
  const k = KINDS[kind] ? kind : 'raft', s = sprite(k, lampDir < 0 ? -1 : 1);
  const ox = Math.round(x) - CX, oy = Math.round(soleY) - FLOOR, cut = FLOOR - KINDS[k].waist;
  const breath = Math.sin(t * 2.2) > 0.55 ? 1 : 0;   // the upper body sinks one pixel as they breathe
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(8,8,18,0.34)'; ctx.fillRect(ox + CX - 24, oy + FLOOR - 2, 48, 4); ctx.fillRect(ox + CX - 16, oy + FLOOR - 4, 32, 8);
  ctx.drawImage(s.cv, 0, cut, W, H - cut, ox, oy + cut, W, H - cut);
  ctx.drawImage(s.cv, 0, 0, W, cut, ox, oy + breath, W, cut);
  return oy + s.top + breath;
}
