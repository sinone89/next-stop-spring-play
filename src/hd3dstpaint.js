const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + (b - a) * rand();
const TAU = Math.PI * 2;

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const put = (x, y, col, a = 1) => { g.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a})`; g.fillRect(x | 0, y | 0, 1, 1); };
  const box = (x, y, bw, bh, col, a = 1) => { g.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a})`; g.fillRect(x | 0, y | 0, bw | 0, bh | 0); };
  return { c, g, put, box, w, h };
}
const mul = (col, k) => [Math.min(255, col[0] * k), Math.min(255, col[1] * k), Math.min(255, col[2] * k)];

const N = 128, MID = 218;
function grain(make) {
  const v = new Float32Array(N * N).fill(MID), tint = new Float32Array(N * N);
  const at = (x, y) => ((y % N + N) % N) * N + ((x % N + N) % N);
  const t = {
    add(x, y, d) { v[at(x | 0, y | 0)] += d; },
    set(x, y, d) { v[at(x | 0, y | 0)] = d; },
    warm(x, y, d) { tint[at(x | 0, y | 0)] += d; },
    rect(x, y, w, h, d) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[at((x + i) | 0, (y + j) | 0)] += d; },
    speck(step, amp) { for (let y = 0; y < N; y += step) for (let x = 0; x < N; x += step) this.rect(x, y, step, step, rr(-amp, amp)); },
    patch(x, y, rx, ry, d, warm = 0) {   // a ragged stain with a dithered rim
      for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
        const q = (i / rx) ** 2 + (j / ry) ** 2;
        if (q + dith(x + i, y + j) * 0.7 < 1.1) { v[at((x + i) | 0, (y + j) | 0)] += d; tint[at((x + i) | 0, (y + j) | 0)] += warm; }
      }
    },
    crack(x, y, len, d = -52) { let dx = rr(-1, 1); for (let i = 0; i < len; i++) { this.add(x, y, d); this.add(x + 1, y + 1, -d * 0.4); x += dx; y += 1; if (rand() < 0.25) dx = rr(-1, 1); } },
  };
  make(t);
  const out = canvas(N, N), img = out.g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const l = Math.max(60, Math.min(255, Math.round(v[i] / 6) * 6)), w = tint[i];
    img.data[i * 4] = Math.min(255, l + w * 0.5); img.data[i * 4 + 1] = Math.max(0, l - w * 0.35); img.data[i * 4 + 2] = Math.max(0, l - w); img.data[i * 4 + 3] = 255;
  }
  out.g.putImageData(img, 0, 0);
  return out.c;
}

const wood = (flip) => grain((t) => {
  const set = (x, y, d) => (flip ? t.add(y, x, d) : t.add(x, y, d));
  for (let x = 0; x < N;) {
    const w = 9 + (rand() * 7 | 0), tone = rr(-16, 16);
    for (let i = 0; i < w && x + i < N; i++) for (let y = 0; y < N; y++) set(x + i, y, tone + (i === 0 ? -48 : i === 1 ? 26 : 0));
    for (let k = 0; k < 4; k++) { const gx = x + 2 + rand() * (w - 3), y0 = rand() * N, len = rr(14, 60); for (let y = 0; y < len; y++) set(gx + Math.sin((y + k * 9) / 11) * 1.2, y0 + y, -24); }
    if (rand() < 0.7) { const kx = x + w / 2, ky = rand() * N; for (let a = 0; a < 14; a++) set(kx + Math.cos(a / 14 * TAU) * 2.4, ky + Math.sin(a / 14 * TAU) * 3.4, -40); set(kx, ky, -50); }
    for (const ny of [rand() * N, rand() * N]) { set(x + 3, ny, -80); set(x + 4, ny, -80); set(x + 3, ny - 1, 30); for (let y = 2; y < 9; y++) if (dith(x, y) > y / 10) set(x + 3, ny + y, -26); }
    x += w;
  }
});

const stone = () => grain((t) => {
  t.speck(4, 7); t.speck(2, 8);
  for (let k = 0; k < 16; k++) t.patch(rand() * N, rand() * N, rr(5, 17) | 0, rr(4, 12) | 0, rr(-22, 18));
  for (let k = 0; k < 90; k++) { const x = rand() * N, y = rand() * N; t.add(x, y, -54); t.add(x, y + 1, 30); }
  for (let k = 0; k < 5; k++) t.crack(rand() * N, rand() * N, rr(12, 34));
});

const steel = () => grain((t) => {
  t.speck(8, 5); t.speck(2, 4);
  for (let y = 5; y < N; y += 32) {
    for (let x = 0; x < N; x++) { t.add(x, y, -52); t.add(x, y + 1, 32); }
    for (let x = 4; x < N; x += 13) { t.add(x, y - 4, 34); t.add(x + 1, y - 4, 20); t.add(x, y - 3, 8); t.add(x + 1, y - 3, -34); t.add(x + 2, y - 3, -26); if (rand() < 0.3) for (let j = 0; j < rr(4, 14); j++) { t.add(x, y + 2 + j, -18); t.warm(x, y + 2 + j, 38); } }
  }
  for (let x = 17; x < N; x += 43) for (let y = 0; y < N; y++) { t.add(x, y, -40); t.add(x + 1, y, 22); }
  for (let k = 0; k < 18; k++) t.patch(rand() * N, rand() * N, rr(2, 6) | 0, rr(1, 5) | 0, rr(-30, -10), rr(30, 60));
  for (let k = 0; k < 14; k++) { const x = rand() * N, y = rand() * N, len = rr(4, 12); for (let i = 0; i < len; i++) t.add(x + i, y - i * 0.4, 30); }
});

const tin = () => grain((t) => {
  const RIB = [34, 26, 12, -4, -22, -40, -22, 6];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) t.add(x, y, RIB[x % 8]);
  t.speck(2, 5);
  for (let y = 3; y < N; y += 42) for (let x = 0; x < N; x++) { const yy = y + (x % 8 < 3 ? 0 : 1); t.add(x, yy, -46); t.add(x, yy + 1, 24); if (x % 16 === 2) { t.add(x, yy - 3, 36); t.add(x, yy - 2, -44); } }
  for (let k = 0; k < 40; k++) { const x = rand() * N, y = rand() * N, len = rr(5, 30), w = rand() < 0.4 ? 2 : 1; for (let j = 0; j < len; j++) for (let i = 0; i < w; i++) { if (dith(x | 0, j) > j / len * 0.8) { t.add(x + i, y + j, -16); t.warm(x + i, y + j, 56); } } }
  for (let k = 0; k < 10; k++) t.patch(rand() * N, rand() * N, rr(3, 9) | 0, rr(2, 7) | 0, -24, 60);
});

const cloth = () => grain((t) => {
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const f = Math.sin((x + Math.sin(y / 19) * 4) / 16 * TAU) * 17 + Math.sin((x * 2.7 + y * 0.4) / 23 * TAU) * 7;
    t.add(x, y, Math.round(f / 9) * 9 + ((x + y) % 2 ? -6 : 6));
  }
  for (let k = 0; k < 7; k++) {   // patches sewn on
    const x = rand() * N | 0, y = rand() * N | 0, w = rr(9, 17) | 0, h = rr(8, 14) | 0;
    t.rect(x, y, w, h, rr(-30, 24));
    for (let i = 0; i < w; i += 3) { t.add(x + i, y, -60); t.add(x + i, y + h - 1, -60); }
    for (let j = 0; j < h; j += 3) { t.add(x, y + j, -60); t.add(x + w - 1, y + j, -60); }
  }
  for (let y = 9; y < N; y += 44) for (let x = 0; x < N; x++) { t.add(x, y, -34); if (x % 4 < 2) t.add(x, y + 2, 34); }
});

const shingle = () => grain((t) => {
  for (let r = 0; r * 8 < N; r++) for (let x = (r % 2) * 6; x < N + (r % 2) * 6; x += 12) {
    const tone = rr(-24, 20), y = r * 8;
    t.rect(x, y, 12, 8, tone);
    for (let j = 0; j < 8; j++) t.add(x, y + j, -46);
    for (let i = 1; i < 12; i++) { t.add(x + i, y + (i < 2 || i > 10 ? 6 : 7), -52); t.add(x + i, y, 24); }
    if (rand() < 0.14) t.patch(x + 6, y + 4, 4, 3, -18, -34);   // moss
  }
});

const plaster = () => grain((t) => {
  t.speck(2, 6);
  for (let k = 0; k < 14; k++) t.patch(rand() * N, rand() * N, rr(8, 22) | 0, rr(6, 16) | 0, rr(-12, 12));
  for (let k = 0; k < 7; k++) { const x = rand() * N, y = rand() * N, rx = rr(3, 8) | 0; t.patch(x, y, rx, (rx * 0.6) | 0, -46, 26); for (let i = -rx; i < rx; i++) t.add(x + i, y + rx * 0.6 + 1, 30); }
  for (let k = 0; k < 6; k++) t.crack(rand() * N, rand() * N, rr(8, 24), -40);
  for (let k = 0; k < 26; k++) { const x = rand() * N, y = rand() * N, len = rr(5, 18); for (let j = 0; j < len; j++) if (dith(x | 0, j) > j / len) t.add(x, y + j, -18); }
});

const rock = () => grain((t) => {
  const pts = []; for (let k = 0; k < 46; k++) pts.push([rand() * N, rand() * N, rr(-30, 26)]);
  const near = (x, y) => { let a = 1e9, ai = 0, b = 1e9; pts.forEach((p, i) => { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy) * 1.35; const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; ai = i; } else if (d < b) b = d; }); return [ai, b - a]; };
  const cell = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cell.push(near(x, y));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [i, edge] = cell[y * N + x];
    let d = pts[i][2];
    if (edge < 1.4) d = -58;
    else if (cell[((y + N - 3) % N) * N + ((x + N - 2) % N)][0] !== i) d += 34;
    else if (cell[((y + 3) % N) * N + ((x + 2) % N)][0] !== i) d -= 24;
    t.add(x, y, d);
  }
  t.speck(2, 7);
});

const RAMP = [0.46, 0.66, 0.84, 1.0, 1.2];
function tone(base, l, x, y) {
  const i = Math.max(0, Math.min(4, Math.floor(l * 5 + dith(x, y) - 0.5)));
  const c = mul(base, RAMP[i]);
  if (i < 2) c[2] = Math.min(255, c[2] * 1.14);
  return c;
}
const lit = (nx, ny, nz) => Math.max(0, -0.5 * nx - 0.55 * ny + 0.67 * nz);
function paint(p, fn) {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const r = fn(x + 0.5, y + 0.5);
    if (r) p.put(x, y, r.length === 2 ? tone(r[0], r[1], x, y) : r);
  }
}
function outline(p, col = [30, 22, 30]) {
  const d = p.g.getImageData(0, 0, p.w, p.h).data, on = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && d[(y * p.w + x) * 4 + 3] > 200;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x, y - 1) || on(x + 1, y) || on(x, y + 1))) p.put(x, y, col);
  return p.c;
}

function tankBody() {
  const p = canvas(150, 108), W = [152, 98, 62], IRON = [112, 100, 100], stave = [];
  for (let i = 0; i < 24; i++) stave.push(rr(0.86, 1.14));
  paint(p, (x, y) => {
    if (x < 1 || x > 149 || y < 1 || y > 107) return null;
    const u = (x - 75) / 74, nz = Math.sqrt(Math.max(0, 1 - u * u)), l = lit(u, -0.12, nz), a = (Math.asin(u) / Math.PI + 0.5) * 17, i = a | 0;
    for (const hy of [10, 52, 94]) {
      const yy = y - hy - (1 - nz) * -4;
      if (yy >= 0 && yy < 7) return ((x | 0) % 14 === 6 && yy > 2 && yy < 5) ? [214, 196, 170] : [IRON, l + (yy < 2 ? 0.22 : yy > 5 ? -0.3 : 0)];
      if (yy >= 7 && yy < 9) return [mul(W, stave[i]), l - 0.4];
    }
    if (a - i < 0.09) return [W, l - 0.45];
    let k = l * (((x * 7 + i * 31) % 23 < 2) ? 0.82 : 1);
    return [mul(W, stave[i]), k + (((y + i * 17) % 41) < 1.5 ? -0.3 : 0)];
  });
  for (let y = 58; y < 104; y++) for (let x = 40; x < 53; x++) if (dith(x, y) > (y - 58) / 46 + Math.abs(x - 46) / 8) p.put(x, y, [52, 44, 52], 0.6);
  for (let y = 62; y < 92; y += 1) if (dith(46, y) > 0.55) p.put(46, y, [150, 190, 220]);
  return outline(p);
}
function tankRoof() {
  const p = canvas(170, 46), TIN = [126, 118, 126];
  paint(p, (x, y) => {
    const half = (y - 2) / 40 * 83 + 3, u = (x - 85) / half;
    if (y < 2 || y > 43 || Math.abs(u) > 1) return null;
    if (y > 39) return [mul(TIN, 0.8), lit(u, -0.3, Math.sqrt(1 - u * u)) - (y > 41 ? 0.3 : 0)];
    const f = ((Math.asin(u) / Math.PI + 0.5) * 16) % 1, l = lit(u * 0.8, -0.55, Math.sqrt(Math.max(0, 1 - u * u * 0.7)));
    const c = (x * 3 + y * 7) % 29 < 3 && y > 24 ? [150, 96, 70] : TIN;
    return [c, l + (f < 0.12 ? 0.25 : f > 0.86 ? -0.25 : 0)];
  });
  return outline(p);
}
function wheel(r, col) {
  const s = r * 2 + 4, p = canvas(s, s), c = s / 2;
  paint(p, (x, y) => {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d <= r && d > r - 5) { const m = (d - (r - 2.5)) / 2.5; return [col, lit(dx / d * m, dy / d * m, Math.sqrt(Math.max(0, 1 - m * m)))]; }
    if (d < 4.6) return [mul(col, 0.9), lit(dx / 5, dy / 5, 0.7)];
    if (d < r - 4) { const q = ((a / TAU * 5 + 10.2) % 1) * d * TAU / 5; if (q < 3.2) return [col, 0.75 - q * 0.12]; }
    return null;
  });
  return outline(p);
}
function bucket() {
  const p = canvas(24, 26), TIN = [128, 124, 134];
  p.g.strokeStyle = 'rgb(70,60,66)'; p.g.lineWidth = 1.5; p.g.beginPath(); p.g.arc(12, 9, 8.5, Math.PI, TAU); p.g.stroke();
  paint(p, (x, y) => {
    const half = 10 - (y - 9) * 0.14, u = (x - 12) / half;
    if (y < 8 || y > 24 || Math.abs(u) > 1) return null;
    if (y < 11) return Math.abs(u) < 0.82 && y > 9 ? [96, 140, 180] : [TIN, 0.95];
    return [(y > 13 && y < 15) || y > 22 ? mul(TIN, 0.75) : TIN, lit(u, 0, Math.sqrt(1 - u * u))];
  });
  return outline(p);
}
function sack(w, h, col) {
  const p = canvas(w + 2, h + 2), cx = w / 2 + 1, neck = h * 0.2;
  paint(p, (x, y) => {
    const v = (y - 1) / h;
    if (v < 0 || v > 1) return null;
    let half = v < 0.14 ? w * (0.2 - v * 0.55) : v < 0.2 ? w * 0.11 : w * 0.5 * Math.sqrt(Math.max(0, 1 - ((v - 0.68) / 0.52) ** 2));
    half += Math.sin(v * 9 + w) * 0.8;
    const u = (x - cx) / Math.max(1, half);
    if (Math.abs(u) > 1) return null;
    if (Math.abs(y - 1 - neck * 0.82) < 1.5) return [86, 62, 40];
    const l = lit(u, (v - 0.55) * 1.1, Math.sqrt(Math.max(0, 1 - u * u))) + (((x | 0) + (y | 0)) % 2 ? -0.06 : 0.06) + (v > 0.2 && Math.sin((u * 2.6 + v * 3) * 2) > 0.86 ? -0.2 : 0);
    return [col, l];
  });
  for (let y = neck + 6; y < h - 3; y += 3) p.put(cx + w * 0.14 + Math.sin(y / 5) * 1.2, y, [74, 52, 36]);
  const px = (w * 0.2) | 0, py = (h * 0.58) | 0; p.box(px, py, 8, 7, mul(col, 0.78), 1);
  for (let i = 0; i < 8; i += 2) { p.put(px + i, py, [60, 42, 30]); p.put(px + i, py + 7, [60, 42, 30]); }
  return outline(p);
}
function crate(w, h, fruit) {
  const top = fruit ? 9 : 0, p = canvas(w + 2, h + top + 2), W = [158, 108, 64];
  if (fruit) for (let row = 0; row < 2; row++) for (let x = 6 + row * 4; x < w - 3 - row * 3; x += 7.4) {
    const cy = top + 3 - row * 5 + rr(-1, 1);
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const u = i / 4.2, v = j / 4.2, q = u * u + v * v; if (q <= 1) p.put(x + i, cy + j, tone(fruit, lit(u, v, Math.sqrt(1 - q)), x + i | 0, cy + j | 0)); }
    p.put(x - 1, cy - 2, [255, 240, 214]); p.put(x, cy - 5, [70, 96, 44]);
  }
  paint(p, (x, y) => {
    const i = x - 1, j = y - top - 1;
    if (i < 0 || i > w || j < 0 || j > h) return null;
    const post = i < 4 || i > w - 4, board = (j % (h / 3)) | 0;
    let l = post ? 0.8 : 0.66;
    if (!post && board === 0 && j % (h / 3) < 1) l = 0.3;
    if (!post && (j % (h / 3)) > h / 3 - 1.4) l = 0.2;
    if (j < 1.5) l = 0.95;
    if (post && (i | 0) % (w - 3) === 1 && (j | 0) % 9 === 3) return [60, 44, 40];
    return [post ? mul(W, 0.86) : W, l + (((x * 5 + (j / (h / 3) | 0) * 11) % 17 < 2) ? -0.12 : 0)];
  });
  return outline(p);
}
function jar(col, w, h) {
  const p = canvas(w + 2, h + 2), c = w / 2 + 1;
  paint(p, (x, y) => {
    const v = (y - 1) / h, u = (x - c) / (w / 2 * (v < 0.22 ? 0.55 : v < 0.34 ? 0.55 + (v - 0.22) * 3.7 : 1));
    if (v < 0 || v > 1 || Math.abs(u) > 1) return null;
    if (v < 0.14) return [[150, 116, 80], lit(u, -0.3, 0.8)];
    if (v > 0.52 && v < 0.74) return [[212, 190, 148], lit(u, 0, Math.sqrt(1 - u * u))];
    return [col, lit(u, v < 0.34 ? -0.5 : 0, Math.sqrt(1 - u * u))];
  });
  for (let y = h * 0.34; y < h * 0.86; y++) if (y < h * 0.5 || y > h * 0.76) p.put(c - w * 0.28, y, [236, 240, 240]);
  return outline(p);
}
function sign() {
  const p = canvas(74, 58), CREAM = [210, 180, 122];
  paint(p, (x, y) => {
    const u = x - 37, foot = 50 - Math.abs((x % 12) - 6) * 1.1;
    if (x < 2 || x > 72 || y < 2 || y > foot) return null;
    const fold = Math.sin(x / 11 * TAU + Math.sin(y / 9)) * 0.14, sun = Math.hypot(u, (y - 20) * 1.1), ang = Math.atan2(y - 20, u);
    let col = CREAM;
    if (sun < 9) col = [202, 132, 52];
    else if (sun < 15 && ((ang / TAU * 12 + 12.5) % 1) < 0.4) col = [190, 112, 50];
    else if (y > 38 && y < 42) col = [164, 66, 52];
    else if (y > 44 && y < 46) col = [70, 100, 126];
    else if (y < 6) col = [164, 66, 52];
    const worn = (x * 13 + y * 29) % 37 < 3 ? -0.12 : 0;
    return [col, 0.7 + fold + worn];
  });
  for (let x = 5; x < 72; x += 5) p.put(x, 4, [244, 224, 180]);
  return outline(p);
}
function planks(p, x0, y0, x1, y1, col, rows, sd) {
  const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, ph = (y1 - y0) / rows;
  for (let i = 0; i < rows; i++) {
    const a = Math.round(y0 + ph * i), b = Math.round(y0 + ph * (i + 1)), k = 0.95 + 0.1 * r();
    for (let y = a; y < b; y++) p.box(x0, y, x1 - x0, 1, mul(col, k * (y === a ? 1.12 : y === b - 1 ? 0.66 : 1.03 - 0.13 * (y - a) / (b - a))));
    for (let j = 0; j < (x1 - x0) * (b - a) / 26; j++) { const l = 3 + r() * 14, x = x0 + r() * (x1 - x0 - 4); p.box(x, a + 1 + r() * (b - a - 2), Math.min(l, x1 - x), 1, mul(col, r() < 0.6 ? 0.82 : 1.12), 0.7); }
    if (r() < 0.8) { const x = x0 + 8 + r() * (x1 - x0 - 16), y = (a + b) >> 1; p.box(x, y, 3, 2, mul(col, 0.62)); p.box(x - 2, y - 1, 6, 1, mul(col, 0.8)); }
    for (const x of [x0 + 2, x1 - 4]) { p.box(x, (a + b) >> 1, 2, 2, [70, 60, 58]); p.put(x, (a + b) >> 1, [206, 200, 190]); }
  }
  return r;
}
function nameBoard() {
  const p = canvas(96, 40), W = [142, 98, 62];
  planks(p, 5, 5, 91, 35, [236, 222, 188], 3, 91);
  for (const [x, y, w, h, up] of [[1, 1, 94, 4, 1], [1, 35, 94, 4, 1], [1, 5, 4, 30, 0], [91, 5, 4, 30, 0]]) {
    p.box(x, y, w, h, W);
    if (up) { p.box(x, y, w, 1, mul(W, 1.35)); p.box(x, y + h - 1, w, 1, mul(W, 0.62)); for (let i = 3; i < w - 8; i += 9) p.box(x + i, y + 1 + (i % 2), 5, 1, mul(W, i % 4 ? 0.8 : 1.16)); }
    else { p.box(x, y, 1, h, mul(W, 1.25)); p.box(x + w - 1, y, 1, h, mul(W, 0.66)); for (let i = 2; i < h - 4; i += 7) p.box(x + 1 + (i % 2), y + i, 1, 4, mul(W, 0.8)); }
  }
  p.box(5, 5, 86, 1, [120, 100, 76], 0.55); p.box(5, 5, 1, 30, [120, 100, 76], 0.4);   // the frame's shadow on the planks
  for (const x of [2, 92]) for (const y of [2, 36]) { p.box(x, y, 2, 2, [90, 84, 84]); p.put(x, y, [220, 214, 206]); }
  return outline(p);
}
function vaultSign() {
  const p = canvas(130, 60), G = [150, 134, 96], T = [70, 104, 98], R = [132, 72, 42];
  let sd = 53; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let y = 1; y < 59; y++) p.box(1, y, 128, 1, mul(G, 1.12 - 0.3 * y / 59));
  p.box(5, 5, 120, 13, T); p.box(5, 5, 120, 1, mul(T, 1.3)); p.box(5, 17, 120, 1, mul(T, 0.6));
  for (let x = 12, i = 0; x < 112; i++) { const w = 6 + r() * 8; p.box(x, 9, w, 6, [208, 198, 164]); p.box(x + 2, 11, w - 4, 1, T); x += w + 4; }
  for (let x = 0; x < 38; x++) { const h = x < 22 ? 5 : Math.round((38 - x) * 0.8); p.box(12 + x, 37 - h, 1, h * 2, mul(T, 0.92)); p.put(12 + x, 37 - h, mul(T, 1.25)); }
  for (let row = 0; row < 3; row++) for (let x = 60; x < 114;) { const w = 4 + r() * 10; p.box(x, 24 + row * 10, Math.min(w, 118 - x), 5, mul(T, 0.62 + 0.2 * r())); x += w + 3; }
  for (let i = 0; i < 240; i++) { const x = 1 + r() * 126, y = 1 + r() * 56; p.box(x, y, 1 + r() * 3, 1, mul(G, r() < 0.5 ? 0.8 : 1.15), 0.45); }   // dust and scratches
  const rust = (x, y, n) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * Math.sqrt(n) * 0.5, px = x + Math.cos(a) * d * 1.3, py = y + Math.sin(a) * d; if (px > 1 && px < 128 && py > 1 && py < 58) p.box(px, py, 1 + r() * 2, 1, mul(R, 0.6 + 0.7 * r())); } };
  for (const [x, y, n] of [[4, 4, 60], [125, 5, 46], [3, 56, 80], [126, 55, 90], [74, 58, 44], [40, 20, 26], [104, 34, 20]]) rust(x, y, n);
  for (const x of [22, 104, 126]) for (let y = 0; y < 26; y++) p.box(x + (y % 7 === 6 ? 1 : 0), 6 + y, 1, 1, R, 0.75 - y * 0.026);   // rust running down from the bolts
  p.box(1, 1, 128, 1, mul(G, 1.5)); p.box(1, 1, 1, 58, mul(G, 1.3)); p.box(1, 57, 128, 2, mul(G, 0.5)); p.box(127, 1, 2, 58, mul(G, 0.55));
  for (const [x, y] of [[4, 3], [123, 3], [4, 53], [123, 53], [21, 3], [103, 3]]) { p.box(x, y, 4, 4, [44, 38, 38]); p.box(x, y, 3, 3, [150, 146, 142]); p.put(x, y, [226, 222, 214]); }
  return outline(p);
}
function lantern() {
  const p = canvas(16, 24), M = [96, 84, 86];
  p.g.strokeStyle = 'rgb(88,76,80)'; p.g.lineWidth = 1.4; p.g.beginPath(); p.g.arc(8, 6, 4, Math.PI, TAU); p.g.stroke();
  paint(p, (x, y) => {
    const u = (x - 8) / 6;
    if (y > 6 && y <= 9) return Math.abs(u) < 0.5 + (y - 6) * 0.2 ? [M, 0.9 - u * 0.4] : null;
    if (y > 9 && y <= 19) {
      if (Math.abs(u) > 0.85) return null;
      if (Math.abs(u) > 0.7 || Math.abs(u) < 0.09) return [88, 62, 50];
      const d = Math.hypot(x - 7.4, (y - 14.5) * 0.8);
      return d < 2 ? [255, 250, 214] : d < 3.6 ? [255, 214, 124] : [232, 150, 70];
    }
    if (y > 19 && y <= 22) return Math.abs(u) < 0.95 ? [M, 0.8 - u * 0.35 - (y > 21 ? 0.25 : 0)] : null;
    return null;
  });
  return outline(p);
}
function bulb(glass) {
  const p = canvas(11, 15);
  p.box(3, 1, 5, 4, [86, 78, 82]); p.box(3, 2, 5, 1, [140, 128, 128]);
  paint(p, (x, y) => {
    const d = Math.hypot(x - 5.5, (y - 9) * 0.92);
    if (d > 4.6 || y < 5) return null;
    return Math.hypot(x - 4, y - 7.6) < 1.5 ? [255, 250, 226] : d < 3 ? glass : mul(glass, 0.82);
  });
  return outline(p);
}
function dish() {
  const p = canvas(74, 74), C = [168, 164, 176], c = 37;
  paint(p, (x, y) => {
    const dx = (x - c) / 35, dy = (y - c) / 35, q = dx * dx + dy * dy;
    if (q > 1) return null;
    if (q > 0.82) return [C, 0.6 - dx * 0.35 - dy * 0.4];
    let l = 0.55 + dx * 0.4 + dy * 0.46;   // inside of a bowl: lit on the far side from the light
    const ang = ((Math.atan2(dy, dx) / TAU) * 8 + 8) % 1;
    if (ang < 0.035 || Math.abs(q - 0.36) < 0.03) l -= 0.22;
    return [(x * 7 + y * 3) % 41 < 3 && dy > 0.1 ? [156, 112, 88] : C, l];
  });
  p.g.strokeStyle = 'rgb(70,62,74)'; p.g.lineWidth = 2;
  for (const [ex, ey] of [[14, 56], [58, 58], [30, 10]]) { p.g.beginPath(); p.g.moveTo(ex, ey); p.g.lineTo(c + 8, c - 6); p.g.stroke(); }
  p.box(c + 5, c - 10, 8, 8, [92, 82, 92]); p.box(c + 6, c - 9, 4, 2, [190, 180, 190]);
  return outline(p);
}
function warn(on) {
  const p = canvas(20, 22), M = [104, 92, 100], RED = on ? [255, 82, 58] : [110, 36, 40];
  paint(p, (x, y) => {
    const u = (x - 10) / 7;
    if (y < 6) return y > 2 && Math.abs(u) < 0.35 + (y - 2) * 0.22 ? [M, 0.9 - u * 0.4] : null;
    if (y < 17) {
      if (Math.abs(u) > Math.sqrt(Math.max(0, 1 - ((y - 14) / 9) ** 2))) return y >= 14 && Math.abs(u) <= 1 ? RED : null;
      if ((x | 0) === 4 || (x | 0) === 10 || (x | 0) === 16 || (y | 0) === 11) return [M, 0.7 - u * 0.3];
      return on && Math.hypot(x - 8, y - 9) < 2.4 ? [255, 226, 190] : u < -0.2 ? mul(RED, 1.2) : u > 0.5 ? mul(RED, 0.75) : RED;
    }
    return y < 21 && Math.abs(u) < 1.2 ? [M, 0.75 - u * 0.35 - (y > 19 ? 0.25 : 0)] : null;
  });
  return outline(p);
}
function radio() {
  const p = canvas(38, 32), B = [98, 118, 96];
  paint(p, (x, y) => {
    if (x < 2 || x > 36 || y < 3 || y > 30) return null;
    let l = y < 5 ? 0.98 : x > 33 || y > 27 ? 0.35 : x < 4 ? 0.85 : 0.62;
    if (x > 5 && x < 20 && y > 8 && y < 25) return (y | 0) % 3 === 1 ? [B, 0.95] : [38, 32, 40];
    return [(x * 5 + y * 11) % 31 < 2 ? [150, 112, 84] : B, l];
  });
  for (const gx of [23, 30]) { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 9) p.put(gx + i, 12 + j, i * i + j * j > 5 ? [60, 50, 58] : [255, 214, 132]); p.put(gx, 12, [120, 50, 30]); p.put(gx + 1, 11, [120, 50, 30]); }
  for (const gx of [22, 27, 32]) { p.box(gx, 20, 3, 3, [190, 180, 176]); p.box(gx, 23, 3, 1, [56, 46, 56]); }
  return outline(p);
}
function coil() {
  const p = canvas(30, 30), C = [66, 60, 76];
  paint(p, (x, y) => {
    const dx = x - 15, dy = (y - 16) * 1.12, d = Math.hypot(dx, dy);
    if (d > 13 || d < 5) return null;
    const ring = (d + Math.atan2(dy, dx) * 0.7) % 3;
    return [C, 0.62 - dx / 34 - dy / 30 + (ring < 1 ? 0.3 : ring > 2.2 ? -0.35 : 0)];
  });
  p.box(24, 6, 3, 9, [110, 100, 110]); p.box(23, 4, 5, 4, [200, 164, 90]);
  return outline(p);
}
function heap(w, h, base, n, shine) {
  const p = canvas(w + 2, h + 2), lumps = [];
  for (let i = 0; i < n; i++) {
    const v = rand(), x = 1 + w / 2 + rr(-1, 1) * (w / 2 - 6) * (0.35 + 0.65 * v), y = 1 + h - 4 - (1 - v) * (h - 9) * (1 - Math.abs(x - 1 - w / 2) / w);
    lumps.push([x, y, rr(4, Math.max(5, h / 3)), rr(0.82, 1.2), rr(0, TAU)]);
  }
  lumps.sort((a, b) => a[1] - b[1]);
  for (const [cx, cy, r, k, turn] of lumps) for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r * 1.3); i <= r * 1.3; i++) {
    const a = Math.atan2(j, i), R = r * (1 + 0.18 * Math.sin(a * 3 + turn) + 0.1 * Math.sin(a * 5 - turn)), u = i / (R * 1.25), v = j / R, q = u * u + v * v, x = (cx + i) | 0, y = (cy + j) | 0;
    if (q > 1 || y > h || y < 0) continue;
    const facet = u * Math.cos(turn) + v * Math.sin(turn) > 0.18 ? -0.18 : 0;
    p.put(x, y, q > 0.8 ? mul(base, 0.45) : tone(mul(base, k), lit(u * 0.8, v * 0.8, Math.sqrt(1 - q * 0.6)) + facet, x, y));
    if (shine && q < 0.2 && u < -0.1 && v < -0.2 && dith(x, y) > 0.7) p.put(x, y, shine);
  }
  return outline(p);
}
function cart() {
  const p = canvas(80, 58), BODY = [150, 92, 62];
  const load = heap(60, 22, [112, 102, 112], 22, [224, 190, 120]);
  p.g.drawImage(load, 8, 0);
  paint(p, (x, y) => {
    if (y < 18 || y > 45) return null;
    const half = 36 - (y - 18) * 0.32;
    const u = (x - 40) / half;
    if (Math.abs(u) > 1) return null;
    if (y < 23) return [mul(BODY, 0.8), y < 20 ? 1 : 0.55 - u * 0.25];
    if (Math.abs(Math.abs(u) - 0.56) < 0.07) return (y | 0) % 7 === 3 ? [214, 190, 160] : [[98, 86, 90], 0.75 - u * 0.3];
    const dent = Math.hypot(x - 46, (y - 33) * 1.4) < 7 ? -0.16 : 0;
    return [(x * 3 + y * 13) % 43 < 5 ? [120, 70, 52] : BODY, 0.68 - u * 0.26 + dent - (y > 41 ? 0.28 : 0)];
  });
  for (const cx of [20, 60]) for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) {
    const d = Math.hypot(i, j);
    if (d <= 9) p.put(cx + i, 47 + j, d > 6.4 ? tone([104, 94, 102], lit(i / 9, j / 9, 0.5), i + 40, j + 40) : d < 2.5 ? [190, 176, 170] : (Math.abs(i) < 1 || Math.abs(j) < 1) ? [116, 104, 110] : [48, 40, 48]);
  }
  return outline(p);
}
function toolbox() {
  const p = canvas(30, 24), R = [156, 74, 58];
  p.box(9, 2, 12, 3, [120, 110, 118]); p.box(9, 4, 3, 4, [96, 86, 94]); p.box(18, 4, 3, 4, [96, 86, 94]);
  paint(p, (x, y) => (x < 2 || x > 28 || y < 7 || y > 22 ? null : [R, y < 9 ? 1 : y > 13 && y < 15 ? 0.2 : (x > 26 || y > 20 ? 0.35 : 0.66) - ((x * 7 + y) % 23 < 2 ? 0.2 : 0)]));
  p.box(13, 11, 4, 6, [210, 196, 160]); p.box(14, 13, 2, 2, [70, 56, 50]);
  return outline(p);
}
function gauge(a) {
  const p = canvas(16, 16);
  paint(p, (x, y) => {
    const d = Math.hypot(x - 8, y - 8);
    if (d > 7) return null;
    if (d > 5.4) return [[120, 108, 116], 0.6 - (x - 8) / 20 - (y - 8) / 20];
    return ((x | 0) % 3 === 0 && d > 3.6) ? [120, 84, 60] : [244, 226, 180];
  });
  for (let r = 0; r < 5; r++) p.put(8 + Math.cos(a) * r, 8 + Math.sin(a) * r, [164, 40, 30]);
  return outline(p);
}

function windowPane() {
  const p = canvas(42, 32);
  paint(p, (x, y) => tone([255, 206, 120], 0.86 - Math.hypot(x - 27, (y - 9) * 1.3) / 46, x | 0, y | 0));
  for (const [x, w, h] of [[24, 7, 8], [33, 5, 11], [7, 9, 5]]) p.box(x, 31 - h, w, h, [138, 82, 58]);
  for (const x of [26, 29]) p.box(x, 19, 2, 5, [112, 128, 72]);
  for (let y = 0; y < 30; y++) {
    const w = Math.round(y < 17 ? 11 - y * 0.42 : 4 + (y - 17) * 0.45);
    for (const sd of [0, 1]) for (let i = 0; i < w; i++) p.put(sd ? 41 - i : i, y, mul([168, 70, 62], i % 4 === 1 ? 1.22 : i % 4 === 3 ? 0.72 : 0.96));
  }
  p.box(0, 16, 5, 2, [232, 188, 110]); p.box(37, 16, 5, 2, [232, 188, 110]);
  p.box(20, 0, 2, 32, [96, 60, 44]); p.box(0, 13, 42, 2, [96, 60, 44]); p.box(0, 0, 42, 2, [126, 78, 50]); p.box(0, 31, 42, 1, [70, 44, 36]);
  return p.c;
}
function openDoor() {
  const p = canvas(34, 66);
  paint(p, (x, y) => tone([214, 148, 84], 0.84 - Math.hypot(x - 22, (y - 16) * 0.8) / 70, x | 0, y | 0));
  p.box(12, 54, 22, 12, [116, 76, 52]); for (let y = 56; y < 66; y += 4) p.box(12, y, 22, 1, [84, 52, 40]);
  p.box(18, 30, 16, 2, [104, 64, 44]); p.box(20, 23, 5, 7, [92, 112, 104]); p.box(27, 25, 4, 5, [166, 92, 56]);
  p.box(23, 36, 7, 3, [78, 62, 80]); p.box(22, 39, 9, 13, [92, 74, 96]); p.box(24, 39, 2, 13, [120, 98, 122]);
  for (let x = 0; x < 12; x++) for (let y = 0; y < 66; y++) {
    if (y < x * 0.5 || y > 65 - x * 0.35) continue;
    p.put(x, y, mul([134, 88, 56], x % 4 === 3 ? 0.62 : x % 4 === 0 ? 1.18 : 0.94 + 0.1 * dith(x, y >> 2)));
  }
  for (const y of [12, 46]) { p.box(0, y, 11, 3, [84, 74, 78]); p.put(2, y + 1, [196, 180, 160]); p.put(8, y + 1, [196, 180, 160]); }
  p.box(9, 33, 2, 3, [228, 190, 104]);
  return p.c;
}
function roundWindow() {
  const p = canvas(26, 26);
  paint(p, (x, y) => {
    const d = Math.hypot(x - 13, y - 13);
    if (d > 12.5) return null;
    if (d > 9.5) return tone([150, 100, 66], 0.7 - ((x - 13) + (y - 13)) / 40, x | 0, y | 0);
    if (Math.abs(x - 13) < 1 || Math.abs(y - 13) < 1) return [104, 66, 46];
    return tone([255, 208, 122], 0.86 - Math.hypot(x - 16, y - 9) / 24, x | 0, y | 0);
  });
  return outline(p);
}
function flag(col, patch) {
  const p = canvas(18, 20);
  paint(p, (x, y) => {
    const half = 8 * (1 - (y - 1) / 18);
    if (y < 1 || Math.abs(x - 9) > half) return null;
    if (y < 4) return mul(col, y < 3 ? 1.14 : 0.62);
    return tone(col, 0.72 - (x - 9) / 30 - (x > 8 && x < 11 ? 0.2 : 0) + (x > 6 && x < 8 ? 0.14 : 0), x | 0, y | 0);
  });
  if (patch) { p.box(6, 6, 4, 4, mul(col, 0.74)); for (const [x, y] of [[5, 6], [10, 8], [7, 10]]) p.put(x, y, [236, 224, 196]); }
  return outline(p);
}
function flowerbox(w, h) {
  const p = canvas(w, h), greens = [[52, 92, 56], [78, 122, 62], [120, 156, 72]], heads = [[222, 84, 70], [242, 190, 72], [238, 228, 208], [190, 130, 206]];
  for (let i = 0; i < w * 1.3; i++) {
    const x = Math.floor(rr(1, w - 3)), y = Math.floor(rr(h - 13, h - 6)), c = greens[Math.floor(rr(0, 3))];
    p.box(x, y, 3, 1, c); p.box(x + 1, y - 1, 1, 3, c);
  }
  for (let x = 4; x < w - 4; x += Math.floor(rr(5, 9))) {
    const y = Math.floor(rr(2, h - 11)), c = heads[Math.floor(rr(0, 4))];
    p.box(x, y + 3, 1, h - 9 - y, greens[0]);
    p.box(x - 1, y, 3, 3, c); p.box(x - 2, y + 1, 5, 1, c); p.put(x - 1, y, mul(c, 1.25)); p.put(x + 1, y + 2, mul(c, 0.7)); p.put(x, y + 1, [255, 232, 150]);
  }
  p.box(0, h - 7, w, 7, [126, 82, 54]); p.box(0, h - 7, w, 1, [176, 124, 80]); p.box(0, h - 2, w, 2, [82, 52, 40]);
  for (let x = 12; x < w - 4; x += 16) p.box(x, h - 6, 1, 5, [86, 54, 40]);
  return outline(p);
}

let made = null;
export function pieces() {
  if (made) return made;
  seed = 7;
  made = [
    ['g_woodv', wood(false)], ['g_woodh', wood(true)], ['g_stone', stone()], ['g_steel', steel()], ['g_tin', tin()], ['g_cloth', cloth()],
    ['g_shingle', shingle()], ['g_plaster', plaster()], ['g_rock', rock()],
    ['o_tank', tankBody()], ['o_tankroof', tankRoof()], ['o_wheel', wheel(17, [178, 62, 46])], ['o_wheel_s', wheel(12, [132, 112, 108])], ['o_bucket', bucket()],
    ['o_sack_a', sack(30, 36, [178, 142, 94])], ['o_sack_b', sack(32, 28, [146, 114, 78])], ['o_sack_c', sack(26, 24, [190, 156, 108])],
    ['o_crate', crate(32, 22)], ['o_fruit_red', crate(34, 18, [198, 68, 50])], ['o_fruit_gold', crate(34, 18, [214, 156, 48])], ['o_fruit_green', crate(34, 18, [116, 148, 62])],
    ['o_jar_a', jar([74, 120, 116], 10, 20)], ['o_jar_b', jar([160, 92, 52], 12, 16)], ['o_jar_c', jar([96, 108, 140], 9, 24)],
    ['o_nameboard', nameBoard()], ['o_vaultsign', vaultSign()],
    ['o_sign', sign()], ['o_lantern', lantern()], ['o_bulb', bulb([255, 208, 116])], ['o_bulb_red', bulb([255, 152, 90])],
    ['o_dish', dish()], ['o_warn', warn(true)], ['o_warn_off', warn(false)], ['o_radio', radio()], ['o_coil', coil()],
    ['o_cart', cart()], ['o_toolbox', toolbox()], ['o_gauge_a', gauge(-2.3)], ['o_gauge_b', gauge(-0.7)],
    ['o_rocks_a', heap(64, 26, [126, 100, 96], 20)], ['o_rocks_b', heap(42, 20, [112, 92, 94], 12)], ['o_rocks_c', heap(120, 40, [132, 104, 96], 44)],
    ['o_coal', heap(58, 24, [72, 66, 86], 30, [190, 196, 232])],
    ['o_window', windowPane()], ['o_door', openDoor()], ['o_gablewin', roundWindow()], ['o_flowerbox', flowerbox(54, 22)], ['o_flowers', flowerbox(72, 24)],
    ['o_flag_0', flag([204, 78, 62])], ['o_flag_1', flag([226, 170, 62], true)], ['o_flag_2', flag([222, 214, 196])], ['o_flag_3', flag([104, 140, 130], true)],
  ];
  return made;
}
