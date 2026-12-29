import { baked } from './fxsheet.js?v=0.12a';
import { planBoom, drawBoom } from './fxboom.js';

const PAL = [
  ['#8c2a1c', '#d4421b', '#f36f1e', '#ffad30', '#ffdc5e', '#fff8dc'],
  ['#5a1a16', '#8c2a1c', '#d4421b', '#f36f1e', '#ffad30', '#ffdc5e'],
  ['#3a1612', '#5a1a16', '#8c2a1c', '#d4421b', '#f36f1e', '#ffad30'],
];
const SMOKE = ['#33221f', '#4a322b', '#6c574c', '#836d5f'], GLOW = '#5a1a16';
const DUST = ['#54392a', '#6f4d35', '#8c6441', '#a77d52'];
export const SIZES = [14, 20, 28, 36, 46];   // 불덩이 높이(칸)
export const PUFFS = [8, 12, 17];            // 연기·먼지 반지름(칸)
export const FRAMES = 16;
const PER = 128;   // 무늬가 위아래로 되풀이되는 길이(점): 16 장이 끊김 없이 돈다
const pack = (hex) => (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;

const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
let tex = null;
function makeNoise() {
  const oct = (x, y, cell) => {
    const nx = 256 / cell, ny = PER / cell, gx = x / cell, gy = y / cell, i = Math.floor(gx), j = Math.floor(gy);
    let fx = gx - i, fy = gy - j;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(i % nx, j % ny), b = hash((i + 1) % nx, j % ny), c = hash(i % nx, (j + 1) % ny), d = hash((i + 1) % nx, (j + 1) % ny);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  tex = new Float32Array(256 * PER);
  for (let y = 0; y < PER; y++) for (let x = 0; x < 256; x++) tex[y << 8 | x] = oct(x, y, 16) * 0.68 + oct(x, y, 8) * 0.32 - 0.5;
}
const at = (x, y) => tex[(((y | 0) % PER + PER) % PER) << 8 | (x & 255)];

function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }

function makeClump(s, v, pal, lean) {
  if (!tex) makeNoise();
  const h = SIZES[s], H = h * 2, W = Math.round((h * 0.85 + 14) * 2), B = 10, shift = lean * H;
  const pad = 14 + Math.ceil(Math.abs(shift)), cw = W + pad * 2, ch = H + B + 16, ax = Math.round(cw / 2 - shift / 2), ay = H + 14;
  const r = (n) => hash(v * 7 + s + 1, n);
  const tongues = [
    [(r(1) - 0.5) * 0.24 * W, 1, 0.3 * W],
    [-(0.24 + r(2) * 0.1) * W, 0.5 + r(3) * 0.28, 0.21 * W],
    [(0.22 + r(4) * 0.1) * W, 0.4 + r(5) * 0.3, 0.19 * W],
  ];
  const ink = PAL[pal].map(pack), cv = canvas(cw * FRAMES, ch * 4), g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height), px = new Uint32Array(img.data.buffer);
  for (let f = 0; f < FRAMES; f++) {
    const scroll = f * PER / FRAMES;
    for (let j = 0; j < ch; j++) {
      const dy = ay - j - 0.5, u = dy > 0 ? dy / H : 0;
      for (let i = 0; i < cw; i++) {
        const xd = i + 0.5 - ax - lean * dy + at(i + v * 61 + 97, j * 0.5 + scroll) * (3 + 20 * u), e = xd / (W * 0.52);
        let heat;
        if (dy < 0) heat = 1 - e * e - (dy / B) * (dy / B);
        else {
          let T = 0.44 * H * Math.sqrt(Math.max(0, 1 - e * e));
          for (const t of tongues) {
            const d = 1 - Math.abs(xd - t[0]) / t[2];
            if (d > 0) { const tall = H * t[1] * Math.pow(d, 0.8); if (tall > T) T = tall; }
          }
          heat = T > 0 ? Math.min(1 - dy / T, 1 - e * e * e * e) : -1;
        }
        heat += at(i * 1.3 + v * 131, j * 0.8 + scroll) * (0.34 + 0.8 * Math.min(1, u));
        if (heat <= 0) continue;
        const mid = xd < W * 0.22 && xd > -W * 0.22;
        let k = heat > 1.0 && mid && dy < H * 0.2 ? 6 : heat > 0.84 && dy < H * 0.42 ? 5 : heat > 0.62 ? 4 : heat > 0.37 ? 3 : heat > 0.13 ? 2 : 1;
        if (k > 2 && k < 6 && at(i * 2 + 150, j + scroll) > 0.2) k--;   // 안에서 구르는 어두운 덩이
        if (k === 1 && at(i + 33, j + scroll) > 0.02) k = 2;           // 어두운 테두리는 이어졌다 끊겼다 한다
        const x = f * cw + i;
        for (let l = 0; l < 3 && l < k; l++) px[(l * ch + j) * cv.width + x] = ink[l];
        if (k >= 4) px[(3 * ch + j) * cv.width + x] = ink[k - 1];
      }
    }
  }
  g.putImageData(img, 0, 0);
  return { img: cv, ox: ax, oy: ay };
}
const clump = (s, v, pal, lean) => baked('fire:' + s + ':' + v + ':' + pal + ':' + lean, () => makeClump(s, v, pal, lean));

function makePuff(dust, s, a, v) {
  if (!tex) makeNoise();
  const R = PUFFS[s] * 2, size = Math.ceil(R * 2.5), mid = size / 2, age = [0.12, 0.38, 0.62, 0.86][a];
  const cv = canvas(size, size), g = cv.getContext('2d'), img = g.createImageData(size, size), px = new Uint32Array(img.data.buffer);
  const smoke = SMOKE.map(pack), dirt = DUST.map(pack), glow = pack(GLOW);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const lx = i + 0.5 - mid, ly = j + 0.5 - mid;
    const val = 1 - (lx * lx + ly * ly * 2.1) / (R * R) + at(Math.round(lx * 2.2) + v * 91 + s * 40, ly * 2.9 + v * 37) * (1.25 + age * 1.2) - age * age * 0.8 - 0.06;
    if (val <= 0) continue;
    const shade = at(Math.round(lx * 1.5) + v * 17 + 120, ly * 2.6 + v * 53) - ly / R * 0.2;
    let k = age < 0.42 ? 0 : age < 0.72 ? 1 : 2;
    if (shade > 0.13) k++;
    px[j * size + i] = dust ? dirt[k] : !dust && age < 0.26 && ly > R * 0.25 && val < 0.55 ? glow : smoke[k];
  }
  g.putImageData(img, 0, 0);
  return cv;
}
const puffOf = (dust, s, a, v) => baked('puff:' + (dust ? 'd' : 's') + s + ':' + a + ':' + v, () => makePuff(dust, s, a, v));

function drawClumps(ctx, list) {
  ctx.imageSmoothingEnabled = false;
  for (let l = 0; l < 4; l++) for (const c of list) {
    const p = clump(c.s, c.v, c.pal, c.lean), cw = p.img.width / FRAMES, ch = p.img.height / 4;
    ctx.drawImage(p.img, (c.f % FRAMES) * cw, l * ch, cw, ch, Math.round(c.x * 2 - p.ox) / 2, Math.round(c.y * 2 - p.oy) / 2, cw / 2, ch / 2);
  }
}
function drawPuff(ctx, x, y, radius, age, seed, dust) {
  if (age >= 1 || age < 0) return;
  const s = radius < 10 ? 0 : radius < 14.5 ? 1 : 2, a = Math.min(3, age * 4 | 0), cv = puffOf(!!dust, s, a, Math.abs(seed) % 2), w = cv.width / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, Math.round((x - w / 2) * 2) / 2, Math.round((y - w / 2) * 2) / 2, w, w);
}
function drawMini(ctx, f, y, time, o) {
  if (!f.plan) f.plan = planBoom(f.x, y, 54, 'mini', ((f.x | 0) % 97 + 97) % 97, o.ground);
  drawBoom(ctx, f.plan, time, o);
}

export function fireWarm() {
  const jobs = [];
  for (let v = 0; v < 2; v++) {
    for (let s = 0; s < SIZES.length; s++) jobs.push(() => clump(s, v, 0, 0.16));
    for (let s = 0; s < 3; s++) jobs.push(() => clump(s, v, 1, 0.16), () => clump(s, v, 2, 0.16));
    for (const s of [1, 2, 3]) jobs.push(() => clump(s, v, 0, -0.85));
    for (let s = 0; s < PUFFS.length; s++) for (let a = 0; a < 4; a++) jobs.push(() => puffOf(false, s, a, v), () => puffOf(true, s, a, v));
  }
  return jobs;
}

if (typeof window !== 'undefined') window.I4FIRE = { SIZES: SIZES, FRAMES: FRAMES, clumps: drawClumps, puff: drawPuff, mini: drawMini };
