
const RADII = [3, 4, 5, 6, 8, 10, 12, 14, 17, 20, 24, 29, 35, 42, 50, 60, 72, 86, 103, 124, 150, 180, 216, 260, 300];   // baked radii, in dots
export const VARIANTS = 4;

const FIRE = [   // fireball heat steps, cool to hot: shade, body, lit
  ['#2b191c', '#451c1b', '#661f17'],
  ['#591813', '#83211a', '#a92f18'],
  ['#9c241a', '#c73817', '#e35416'],
  ['#d24216', '#f06417', '#fb861c'],
  ['#fa7618', '#ff9e22', '#ffbe32'],
  ['#ffaa26', '#ffcc3a', '#ffe468'],
];
const SMOKE = ['#2b2023', '#3d2f30', '#55433f', '#6e5a53', '#8a746a'];
const UNDER = ['#86301a', '#c9581c', '#ff9834'];   // fire light on the underside of the smoke
const GREY = ['#443733', '#564741', '#685749', '#7b6957', '#8e7b67'];   // the smoke between: it opens up, so its darks lift first
const THIN = ['#5f5043', '#6d5d4e', '#7c6b5a', '#8b7967', '#9b8976'];   // smoke that is going: pale and nearly even, or it reads as a stone
const DUST = ['#7d685a', '#8e7867', '#a08a77', '#b29c87'];
const LINE = { f0: '#1d0f11', f1: '#220f10', f2: '#2e110d', f3: '#38130e', f4: '#47180d', f5: '#56200d', crack2: '#1f1114', smoke2: '#2b2023' };   // no line round thin smoke and dust: with one they look like boulders on bright sand

const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const shapes = new Map(), pictures = new Map();

let share = null;
export function sharePictures(fn) { share = fn; }
export function takePicture(key, picture) { if (!pictures.has(key)) pictures.set(key, picture); }
function keep(key, picture) { pictures.set(key, picture); if (share) share(key, picture); return picture; }
const LARGE = { f0: 86, f1: 150, f2: 216, f3: 216, f4: 216, f5: 216, crack1: 180, crack2: 180, smoke0: 180, smoke1: 180, smoke2: 124, dust: 86, heart: 180 };
export function bakeLarge() {
  for (const R of RADII) for (let v = 0; v < VARIANTS; v++) {
    if (R < 42) { for (const kind of ['smoke0', 'smoke1']) lumpPicture(kind, v, R, false); continue; }   // the smoke over the flame jet
    if (R >= 150) flashPicture(v, R);
    for (const kind in LARGE) if (R <= LARGE[kind]) { lumpPicture(kind, v, R, false); if (LINE[kind]) lumpPicture(kind, v, R, true); }
  }
}

function shape(v, R, squash, rough) {   // rough: 0 round, else how far the outline bends
  const key = v + '|' + R + '|' + squash + '|' + rough;
  let s = shapes.get(key);
  if (s) return s;
  const balls = [[0, 0, R * 0.8, 0]], n = 5 + (v % 2);   // few big bumps (more reads as a bunch of grapes); no ball reaches past R
  for (let k = 0; k < n; k++) {
    const a = (k + hash(v, k) * 0.6) / n * Math.PI * 2 + v, d = R * (0.56 + 0.06 * hash(k, v + 3)), r = R * (0.3 + 0.08 * hash(k + 7, v));
    balls.push([Math.cos(a) * d, Math.sin(a) * d, r, R * 0.12 * hash(v + 11, k)]);
  }
  for (let k = 0; k < 3; k++) {   // front clumps
    const a = (k + hash(v + 5, k) * 0.7) / 3 * Math.PI * 2 + v * 1.7, d = R * (0.26 + 0.18 * hash(k, v + 9));
    balls.push([Math.cos(a) * d, Math.sin(a) * d - R * 0.08, R * (0.36 + 0.1 * hash(k + 2, v + 1)), R * (0.42 + 0.14 * hash(v, k + 21))]);
  }
  const bend = R * rough, pad = 3 + Math.ceil(bend * 0.75), half = R + pad, w = half * 2, h = Math.ceil(R * squash + pad) * 2, N = w * h;
  s = { w, h, R, in: new Uint8Array(N), lam: new Float32Array(N), ny: new Float32Array(N), gy: new Float32Array(N), cen: new Float32Array(N), gap: new Float32Array(N).fill(1), crease: new Uint8Array(N), noise: new Float32Array(N), lick: new Float32Array(N) };
  const lx = -0.42, ly = -0.70, lz = 0.577, crease = Math.max(1.1, R * 0.045), grain = Math.max(3, R * 0.16), tear = Math.max(4, R * 0.3);
  for (let py = 0; py < h; py++) {
    const y = (py + 0.5 - h / 2) / squash;
    for (let px = 0; px < w; px++) {
      const x = px + 0.5 - half, i = py * w + px;
      let qx = x, qy = y;
      if (bend) {
        qx += (vnoise(x / tear + v * 3.1, y / tear + 7.7) - 0.5) * bend + (vnoise(x / tear * 2.6 + 2.9, y / tear * 2.6 + v) - 0.5) * bend * 0.45;
        qy += (vnoise(x / tear + 13.2, y / tear + v * 5.3) - 0.5) * bend + (vnoise(x / tear * 2.6 + v, y / tear * 2.6 + 5.1) - 0.5) * bend * 0.45;
      }
      let z1 = -1, z2 = -1, b1 = null;
      for (let k = 0; k < balls.length; k++) {
        const b = balls[k], dx = qx - b[0], dy = qy - b[1], q = b[2] * b[2] - dx * dx - dy * dy;
        if (q <= 0) continue;
        const z = Math.sqrt(q) + b[3];
        if (z > z1) { z2 = z1; z1 = z; b1 = b; } else if (z > z2) z2 = z;
      }
      if (!b1) continue;
      const nx = (qx - b1[0]) / b1[2], ny = (qy - b1[1]) / b1[2], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      s.in[i] = 1;
      s.lam[i] = clamp01(nx * lx + ny * ly + nz * lz);
      s.ny[i] = ny;
      s.gy[i] = y / R;
      s.cen[i] = 1 - clamp01(Math.sqrt(x * x + y * y) / R);
      s.crease[i] = z2 > 0 && z1 - z2 < crease ? 1 : 0;
      if (z2 > 0) s.gap[i] = (z1 - z2) / R;   // how near to the seam between two billows
      s.noise[i] = vnoise(x / grain + v * 9.3, y / grain + 4.1) - 0.5;
      s.lick[i] = vnoise(x / (grain * 1.1) + v * 4.7, y / (grain * 2.4) + 1.3) - 0.5;
    }
  }
  if (bend) trim(s.in, w, h);
  shapes.set(key, s);
  return s;
}

function trim(mask, w, h) {   // a torn edge must not leave single dots hanging off it
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (mask[i] && mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w] < 2) mask[i] = 0;
    }
  }
}

const near = (s, px, py, d) => {   // is there an empty dot within d dots (straight lines only: a clean 1 or 2 dot rim)
  for (let k = 1; k <= d; k++) {
    if (px - k < 0 || !s.in[py * s.w + px - k]) return true;
    if (px + k >= s.w || !s.in[py * s.w + px + k]) return true;
    if (py - k < 0 || !s.in[(py - k) * s.w + px]) return true;
    if (py + k >= s.h || !s.in[(py + k) * s.w + px]) return true;
  }
  return false;
};

const below = (s, px, py, d) => py + d >= s.h || !s.in[(py + d) * s.w + px];   // within d dots of the lump's underside

function toneAt(kind, s, i, px, py) {
  const lam = s.lam[i], gy = clamp01((s.gy[i] + 1) / 2);
  if (kind[0] === 'f') {   // fire: lit from below, in torn upright bands
    const t = Math.floor(gy * 2.5 + s.noise[i] * 0.55 + s.lick[i] * 1.05 + 0.2);
    return FIRE[+kind[1]][t < 0 ? 0 : t > 2 ? 2 : t];
  }
  if (kind === 'heart') {   // pale middle, ragged warmer rings, so it sinks into the ball and is not a patch on it
    const q = s.cen[i] + s.noise[i] * 0.6 + s.lick[i] * 0.5 + (gy - 0.5) * 0.5;
    return q > 0.62 ? '#fff2a0' : q > 0.42 ? '#ffdc50' : q > 0.2 ? '#ffbe32' : '#ff9e22';
  }
  if (kind === 'dust') {
    const t = Math.floor((0.42 * lam + 0.42 * (1 - gy) + 0.06 + s.noise[i] * 0.5) * 4);
    return DUST[Math.max(0, Math.min(3, t))];
  }
  const thr = kind === 'crack2' ? 0.4 : kind === 'crack1' ? 0.55 : 0;   // ragged upright patches of fire glimpsed through the smoke, low and in the seams
  if (thr && !near(s, px, py, 2)) {
    const burn = s.lick[i] * 1.15 + s.noise[i] * 0.85 + s.gy[i] * 0.34 + Math.max(0, 0.14 - s.gap[i]) * 2.2;
    if (burn > thr) return UNDER[kind === 'crack2' && burn > thr + 0.22 ? 1 : 0];
  }
  const lit = kind === 'smoke2' || kind === 'crack2' ? 2 : kind === 'smoke1' || kind === 'crack1' ? 1 : 0;
  const ny = s.ny[i] + s.noise[i] * 0.35;
  if (lit && s.gy[i] > 0.15) {   // a crescent of fire light that follows the underside
    const d = Math.max(2, Math.round(s.R * (lit === 2 ? 0.17 : 0.08)));
    if (below(s, px, py, d)) return UNDER[(lit === 2 ? 1 : 0) + (below(s, px, py, Math.max(2, d >> 1)) ? 1 : 0)];
  }
  const t = Math.floor(((lit === 2 ? 0.55 : 0.42) * lam + 0.26 * (1 - gy) + (lit === 2 ? 0.1 : 0.14) - ny * 0.04 + s.noise[i] * (lit === 2 ? 0.26 : 0.5)) * 5);   // soft billows; smoke pales as it thins out
  return (lit === 2 ? SMOKE : lit ? GREY : THIN)[Math.max(0, Math.min(4, t))];
}

const VEIL = { smoke1: [0.13, 0.44, 0.88], crack1: [0.1, 0.5, 0.92], smoke0: [0.17, 0.34, 0.72], dust: [0.2, 0.36, 0.74] };   // edge width (of R), edge, middle
function veilAt(kind, s, i, px, py) {
  const v = VEIL[kind];
  if (!v) return 255;
  const d = Math.round(s.R * v[0] * (1 + s.noise[i] * 1.6));
  return Math.round(255 * (d > 0 && near(s, px, py, d) ? v[1] : v[2]));
}

function canvas(w, h, paint, solid) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, memo = {};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = paint(x, y);
    if (!col) continue;
    const k = memo[col] || (memo[col] = rgb(col)), j = (y * w + x) * 4;
    d[j] = k[0]; d[j + 1] = k[1]; d[j + 2] = k[2]; d[j + 3] = solid ? solid(x, y) : 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

function outline(mask, w, h, d, col) {
  return canvas(w, h, (x, y) => {
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > d + (d > 1 ? 1 : 0)) continue;
      const qx = x + dx, qy = y + dy;
      if (qx >= 0 && qy >= 0 && qx < w && qy < h && mask[qy * w + qx]) return col;
    }
    return null;
  });
}

function pick(r) {   // the baked radius for a wanted radius in dots (0 = too small to draw)
  if (r < 2.5) return 0;
  let R = RADII[0];
  for (let k = 0; k < RADII.length; k++) if (RADII[k] <= r * 1.08) R = RADII[k];
  return R;
}

function lumpPicture(kind, v, R, rim) {
  const squash = kind === 'dust' ? 0.5 : kind === 'smoke0' ? 0.8 : kind === 'heart' ? 0.7 : 1;
  const key = (rim ? 'rim:' : '') + kind + '|' + v + '|' + R;
  let c = pictures.get(key);
  if (c) return c;
  const s = shape(v, R, squash, kind[0] === 'f' || kind === 'dust' ? 0.34 : kind === 'smoke0' || kind === 'smoke1' || kind === 'crack1' ? 0.3 : 0.2);
  if (rim) c = outline(s.in, s.w, s.h, R >= 14 ? 2 : 1, LINE[kind]);
  else c = canvas(s.w, s.h, (x, y) => { const i = y * s.w + x; return s.in[i] ? toneAt(kind, s, i, x, y) : null; },
    VEIL[kind] ? (x, y) => veilAt(kind, s, y * s.w + x, x, y) : null);
  return keep(key, c);
}

const half = (v) => Math.round(v * 2) / 2;   // one dot = half a screen unit

export function drawLump(c, kind, v, x, y, r, rim) {
  if (rim && !LINE[kind]) return;
  const R = pick(r * 2);
  if (!R) return;
  const img = lumpPicture(kind, v % VARIANTS, R, rim);
  c.drawImage(img, half(x - img.width / 4), half(y - img.height / 4), img.width / 2, img.height / 2);
}

function tonguePicture(level, dir, curl, L, rim) {
  const key = 'tongue|' + (rim ? 'rim|' : '') + level + '|' + dir + '|' + curl + '|' + L;
  let p = pictures.get(key);
  if (p) return p;
  const a = dir / 12 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), nx = -dy * curl, ny = dx * curl, pts = [];
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  for (let k = 0; k <= 40; k++) {
    const u = k / 40, side = L * (0.5 * u * u + 0.07 * Math.sin(u * 7) * (1 - u));
    const q = [dx * L * u * (1 - 0.18 * u * u) + nx * side, dy * L * u * (1 - 0.18 * u * u) + ny * side, L * 0.23 * Math.pow(1 - u, 1.05) * (1 + 0.34 * Math.sin(u * 16 + dir)) + 0.8, u];
    pts.push(q);
    x0 = Math.min(x0, q[0] - q[2]); x1 = Math.max(x1, q[0] + q[2]); y0 = Math.min(y0, q[1] - q[2]); y1 = Math.max(y1, q[1] + q[2]);
  }
  const ox = Math.ceil(-x0) + 3, oy = Math.ceil(-y0) + 3, w = ox + Math.ceil(x1) + 3, h = oy + Math.ceil(y1) + 3;
  const mask = new Uint8Array(w * h), along = new Float32Array(w * h).fill(2);
  for (const q of pts) {
    const cx = q[0] + ox, cy = q[1] + oy, r = q[2];
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
        if ((x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy) > r * r) continue;
        const i = y * w + x;
        mask[i] = 1;
        if (q[3] < along[i]) along[i] = q[3];
      }
    }
  }
  const grain = Math.max(3, L * 0.12), whole = mask.slice(), bite = Math.max(2, L * 0.09);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {   // torn like the ball it left
    const i = y * w + x;
    if (!whole[i]) continue;
    const qx = Math.round(x + (vnoise(x / grain + 9, y / grain + dir) - 0.5) * bite * 2), qy = Math.round(y + (vnoise(x / grain + dir, y / grain + 17) - 0.5) * bite * 2);
    if (qx < 0 || qy < 0 || qx >= w || qy >= h || !whole[qy * w + qx]) mask[i] = 0;
  }
  trim(mask, w, h);
  const pal = FIRE[level];
  const img = rim ? outline(mask, w, h, L >= 24 ? 2 : 1, LINE['f' + level]) : canvas(w, h, (x, y) => {
    const i = y * w + x;
    if (!mask[i]) return null;
    const u = along[i] + (vnoise(x / grain + dir, y / grain + 3.1) - 0.5) * 0.5;
    return pal[u < 0.3 ? 2 : u < 0.68 ? 1 : 0];
  });
  p = { img, ox, oy };
  return keep(key, p);
}

export function drawTongue(c, level, dir, curl, x, y, len, rim) {
  const L = pick(len * 2);
  if (L < 6) return;
  const p = tonguePicture(level, dir, curl, L, rim);
  c.drawImage(p.img, half(x - p.ox / 2), half(y - p.oy / 2), p.img.width / 2, p.img.height / 2);
}

function flashPicture(v, R) {
  const key = 'flash|' + v + '|' + R;
  let c = pictures.get(key);
  if (c) return c;
  const n = 19 + v % 4, rays = [];
  for (let k = 0; k < n; k++) {
    const a = (k + hash(v, k + 40) * 0.8) / n * Math.PI * 2 + v;
    rays.push([Math.cos(a), Math.sin(a), R * (k % 4 === 0 ? 1.02 + 0.22 * hash(k, v + 2) : 0.34 + 0.5 * hash(k, v + 2)), Math.max(0.8, R * (0.008 + 0.018 * hash(k + 3, v)))]);
  }
  const w = Math.ceil(R * 1.3 + 2) * 2;
  c = canvas(w, w, (px, py) => {
    const x = px + 0.5 - w / 2, y = py + 0.5 - w / 2, d = Math.sqrt(x * x + y * y), bumpy = 1 + (vnoise(x / (R * 0.12) + v * 5, y / (R * 0.12) + 2) - 0.5) * 0.9;
    if (d < R * 0.2 * bumpy) return '#fffef4';
    if (d < R * 0.29 * bumpy) return '#fff2a0';
    for (const r of rays) {
      const along = x * r[0] + y * r[1];
      if (along <= 0 || along > r[2]) continue;
      if (Math.abs(x * r[1] - y * r[0]) > r[3] * (1 - along / r[2]) + 0.55) continue;
      const u = along / r[2];
      return d < R * 0.4 ? '#ffe878' : u < 0.62 ? '#ffc030' : u < 0.85 ? '#ff8a1e' : '#f0601a';
    }
    return d < R * 0.36 * bumpy ? '#ffcc3a' : null;
  });
  return keep(key, c);
}

export function drawFlash(c, v, x, y, r) {
  const R = pick(r * 2);
  if (!R) return;
  const img = flashPicture(v % VARIANTS, R);
  c.drawImage(img, half(x - img.width / 4), half(y - img.height / 4), img.width / 2, img.height / 2);
}
