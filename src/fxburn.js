import { drawBurn as drawGround, FIRE_CAPS as GROUND } from './fxground.js?v=0.20';   // the defeat screen's fire
const TONES = ['#8c2116', '#cf3a15', '#f26d1a', '#ffa526', '#ffdc5c', '#3a2e30', '#56474a', '#4a1410', '#a8341a', '#f08a24'];
const ALPHA = [235, 255, 255, 255, 255, 120, 68, 255, 255, 255];
const pack = (hex, a) => (a << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
const INK = new Uint32Array([0].concat(TONES.map((h, i) => pack(h, ALPHA[i]))));

export const FIRE_CAPS = { embers: 24, smoke: 20, emberLow: 10, smokeLow: 8, flame: 16, flameLow: 11 };

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const frac = (v) => v - Math.floor(v);

export const NOISE = new Int16Array(4096);
for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
  let sum = 0;
  for (const [cell, part] of [[10.67, 0.64], [5.34, 0.36]]) {
    const n = Math.round(64 / cell), gx = x * n / 64, gy = y * n / 64, i = gx | 0, j = gy | 0;
    const u = gx - i, v = gy - j, fx = u * u * (3 - 2 * u), fy = v * v * (3 - 2 * v);
    const a = hash(i % n, j % n), b = hash((i + 1) % n, j % n), c = hash(i % n, (j + 1) % n), d = hash((i + 1) % n, (j + 1) % n);
    sum += part * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
  }
  NOISE[y << 6 | x] = clamp(Math.round((sum - 0.5) * 380), -128, 127);
}

const MAXR = 28, STAMPS = [];
function stamp(r) {
  let s = STAMPS[r];
  if (s) return s;
  const ry = Math.round(r * 2.5), w = r * 2 + 1, data = new Uint8Array(w * (ry * 2 + 1));
  for (let y = -ry, p = 0; y <= ry; y++) for (let x = -r; x <= r; x++, p++) {
    const q = 1 - (x * x) / ((r + 0.5) * (r + 0.5)) - (y * y) / ((ry + 0.5) * (ry + 0.5));
    data[p] = q > 0 ? Math.round(100 * q * Math.sqrt(q)) : 0;
  }
  return (STAMPS[r] = { rx: r, ry: ry, data: data });
}

let tone = new Uint8Array(0), heat = new Uint16Array(0), pic = null, ink = null, W = 0, H = 0;
let seen = new Uint8Array(0), pile = new Int32Array(0);
let bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;   // the part of the heat sheet in use
const tips = new Float32Array(3 * 16), flecks = new Int32Array(3 * 48), lights = new Float32Array(4 * 16);   // smoke feet (x, y, size), glows (x, y, r, a)

function addHeat(cx, cy, r, amount) {   // amount 0..2.5
  r = r > MAXR ? MAXR : r | 0;
  if (r < 2) return;
  const s = stamp(r), data = s.data, sw = r * 2 + 1, gain = (amount * 64) | 0;
  const x = Math.round(cx) - r, y = Math.round(cy) - s.ry;
  const i0 = x < 0 ? -x : 0, i1 = x + sw > W ? W - x : sw, j0 = y < 0 ? -y : 0, j1 = y + s.ry * 2 + 1 > H ? H - y : s.ry * 2 + 1;
  if (i1 <= i0 || j1 <= j0) return;
  for (let j = j0; j < j1; j++) for (let i = i0, q = j * sw + i0, p = (y + j) * W + x + i0; i < i1; i++, q++, p++) heat[p] += (data[q] * gain) >> 6;
  if (x + i0 < bx0) bx0 = x + i0;
  if (x + i1 > bx1) bx1 = x + i1;
  if (y + j0 < by0) by0 = y + j0;
  if (y + j1 > by1) by1 = y + j1;
}

function cut(base, high, run, shift, hot, mid, half) {
  for (let j = by0; j < by1; j++) {
    const up = clamp((base - j) / high, 0, 1), bite = 0.4 + 0.5 * up, drop = 14 * up, row = (((j + run) * 0.46) & 63) << 6;
    const wave = (((j + run) * 0.5) & 63) << 6, wig = NOISE[wave | (shift & 63)] * up * 0.07;
    for (let i = bx0, p = j * W + bx0; i < bx1; i++, p++) {
      const d = heat[p];
      if (!d) continue;
      heat[p] = 0;
      if (j > base + 1 + (NOISE[wave | ((i * 5) & 63)] >> 5)) continue;
      const v = d + NOISE[row | (((i + wig) * 1.3 + shift) & 63)] * bite - drop;
      if (v < 40) continue;
      let c = v < 82 ? 1 : v < 128 ? 2 : v < 182 ? 3 : v < 250 ? 4 : 5;
      const rough = NOISE[wave | ((i * 3 + shift) & 63)], level = up + rough * 0.0009, off = Math.abs(i - mid - up * high * 0.12) + rough * 0.05;
      const cap = level < 0.18 && off < half * 0.2 ? 5 : level < 0.3 && off < half * 0.4 ? 4 : level < 0.58 ? 3 : level < 0.8 ? 2 : 1 + (v > 110);
      if (c > cap) c = cap;
      if (c > hot) c = hot;
      if (tone[p] > 5 || tone[p] < c) tone[p] = c;
    }
  }
}

function thin(low) {
  for (let j = by0, jn = Math.min(by1, low); j < jn; j++) {
    for (let i = bx0; i < bx1; i++) {
      const p = j * W + i;
      if (!tone[p] || seen[p]) continue;
      let e = i + 1;
      while (e < bx1 && tone[j * W + e] && !seen[j * W + e]) e++;
      if (e - i < 4) for (let q = i; q < e; q++) tone[j * W + q] = 0;
      i = e;
    }
  }
}

const rowL = new Int16Array(1024), rowR = new Int16Array(1024);
function mark(j0, j1, i0, i1) {
  for (let j = Math.max(0, j0), n = Math.min(H, j1, 1024); j < n; j++) {
    if (i0 < rowL[j]) rowL[j] = i0 < 0 ? 0 : i0;
    if (i1 > rowR[j]) rowR[j] = i1 > W ? W : i1;
  }
}

function claim() {
  for (let j = by0; j < by1; j++) for (let i = bx0, p = j * W + bx0; i < bx1; i++, p++) seen[p] = tone[p] ? 2 : 0;
}

const COMP = new Int32Array(4 * 128);   // start, end of each piece
const JOINED = new Uint8Array(128);     // the piece leans on another fire: it stays
function sweep(least, gap) {
  mark(by0, by1, bx0, bx1);
  const i0 = Math.max(1, bx0), i1 = Math.min(W - 1, bx1), j0 = Math.max(1, by0), j1 = Math.min(H - 1, by1);
  let n = 0, count = 0, main = -1, most = 0;
  for (let j = j0; j < j1; j++) for (let i = i0, p = j * W + i0; i < i1; i++, p++) {
    if (!tone[p] || seen[p]) continue;
    const start = n;
    let joined = 0;
    pile[n++] = p; seen[p] = 1;
    for (let r = start; r < n; r++) {
      const q = pile[r], x = q % W, y = (q - x) / W;
      if (seen[q - 1] === 2 || seen[q + 1] === 2 || seen[q - W] === 2 || seen[q + W] === 2) joined = 1;
      if (x > i0 && tone[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; pile[n++] = q - 1; }
      if (x < i1 - 1 && tone[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; pile[n++] = q + 1; }
      if (y > j0 && tone[q - W] && !seen[q - W]) { seen[q - W] = 1; pile[n++] = q - W; }
      if (y < j1 - 1 && tone[q + W] && !seen[q + W]) { seen[q + W] = 1; pile[n++] = q + W; }
    }
    if ((n - start < least && !joined) || count >= 128) { for (let r = start; r < n; r++) tone[pile[r]] = 0; continue; }
    JOINED[count] = joined;
    COMP[count * 4] = start; COMP[count * 4 + 1] = n;
    if (n - start > most) { most = n - start; main = count; }
    count++;
  }
  for (let c = 0; c < count; c++) {
    if (c === main || gap >= 1024 || JOINED[c]) continue;
    for (let r = COMP[c * 4]; r < COMP[c * 4 + 1]; r++) tone[pile[r]] = 0;
  }
}

function crack(cx, cy, half, tag, t) {
  mark(cy - 6, cy + 10, cx - half - 1, cx + half + 2);
  for (let d = -half; d <= half; d++) {
    const x = cx + d;
    if (x < 1 || x >= W - 1) continue;
    const e = 1 - Math.abs(d) / (half + 1), q = (d + half) / 6, i = Math.floor(q), v = q - i;
    const kink = Math.round((hash(i, tag) * (1 - v) + hash(i + 1, tag) * v - 0.5) * 7);
    const open = 1 + Math.round(e * 3.4 * (0.6 + 0.8 * hash((d + half) >> 2, tag + 3)));
    const glow = e + 0.22 * Math.sin(t * (5 + 3 * hash(tag, 2)) + d * 0.31) + 0.12 * Math.sin(t * 11 + d * 0.9);
    const y = cy + kink;
    for (let j = -1; j <= open; j++) {
      const yy = y + j - 1;
      if (yy < 0 || yy >= H) continue;
      const edge = j === -1 || j === open;
      tone[yy * W + x] = edge ? 8 : glow > 0.75 ? 4 : glow > 0.4 ? 10 : 9;
    }
  }
}

function bakeFire(F, keep) {
  const k = F.k, t = F.clock, seed = F.seed || 0, fires = F.fires;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, most = 1;
  for (let n = 0; n < fires.length; n++) {
    const f = fires[n];
    x0 = Math.min(x0, f.x - f.w - 24); x1 = Math.max(x1, f.x + f.w + f.h * 2.2 + 80);
    y0 = Math.min(y0, f.y - f.h * 3.4 - 80); y1 = Math.max(y1, f.y + 34);
    most = Math.max(most, f.h);
  }
  x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
  const w = x1 - x0, h = y1 - y0;
  if (!(w > 0 && h > 0)) return;
  if (tone.length < w * h) { tone = new Uint8Array(Math.ceil(w * h * 1.2)); heat = new Uint16Array(tone.length); seen = new Uint8Array(tone.length); pile = new Int32Array(tone.length); }
  tone.fill(0, 0, w * h);
  W = w; H = h;
  rowL.fill(32767); rowR.fill(0);

  let nTips = 0, nLit = 0, best = 0, nFleck = 0;
  for (let n = 0; n < fires.length; n++) {
    const f = fires[n], at = f.at || 0;
    if (k <= at) continue;                       // the fire spreads: later places catch as it grows
    const own = clamp((k - at) / 0.3, 0, 1), tag = (seed * 37 + n * 53) | 0;
    const rank = Math.pow(f.h / most, 1.25);      // one or two big fires, the rest clearly smaller
    const slow = 0.5 + 0.5 * Math.sin(t * (1.7 + 1.5 * hash(tag, 1)) + 6.28 * hash(tag, 2));
    const flare = Math.pow(0.5 + 0.5 * Math.sin(t * (4.3 + 2 * hash(tag, 3)) + 6.28 * hash(tag, 4)), 3);
    const size = rank * (0.3 + 0.7 * k) * (0.5 + 0.5 * own);
    const wide = 1.2 * f.w * (0.35 + 0.65 * size) * (0.9 + 0.18 * slow);
    const high = Math.max((1.9 + 0.5 * rank * rank * rank) * f.h * size, wide * 1.9 * own) * (0.76 + 0.28 * slow + 0.2 * flare);
    if (high < 6) continue;
    const bx = f.x - x0, by = f.y - y0;
    const small = Math.max((1.9 + 0.5 * rank * rank * rank) * f.h * size, 1.2 * f.w * (0.35 + 0.65 * size) * 1.9 * own) < 60;
    const tongues = wide >= 30 && k > 0.5 ? 4 : 3, tallest = tongues === 4 ? 1 + ((tag >>> 1) & 1) : 1;
    const per = F.low ? FIRE_CAPS.flameLow : FIRE_CAPS.flame, fat = F.low ? 1.14 : 1;
    bx0 = W; by0 = H; bx1 = 0; by1 = 0;
    for (let g = 0; g < tongues; g++) {
      const place = (g / (tongues - 1) - 0.5) * (small ? 0.72 : 0.8), side = g === 0 || g === tongues - 1;
      const beat = 0.5 + 0.5 * Math.sin(t * (3.4 + 3.2 * hash(tag, g + 21)) + 6.28 * hash(tag, g + 23));
      const tall = g === tallest ? (small ? 0.9 : 0.76) + 0.2 * beat
        : small ? (0.36 + 0.18 * hash(tag, g + 27)) * (0.5 + 0.85 * beat)
        : (side ? (g === 0 ? 0.6 : 0.74) + 0.1 * hash(tag, g + 27) : 0.44) * (0.66 + 0.46 * beat);
      const life = (0.42 + 0.2 * hash(tag, g + 9)) * (0.75 + 0.25 * tall), turn0 = t / life + hash(tag, g + 13);
      const thin = wide * (tongues === 4 ? 0.15 : 0.175) * (small ? (g === tallest ? 0.86 : 0.74) : g === tallest ? 1.12 : side ? (wide < 30 ? 0.96 : 0.84) : 1) * fat;
      for (let m = 0; m < per; m++) {
        const turn = turn0 + (m + 0.7 * hash(m, tag + g)) / per, u = frac(turn), gen = (Math.floor(turn) * 61 + m * 7 + g * 977 + tag) | 0;
        const born = t - u * life;              // what the fire was doing when this one left: swells travel upward
        const surge = 0.9 + 0.2 * Math.sin(born * (7.5 + 2.5 * hash(tag, g + 3)) + 2.1 * g + tag) + 0.1 * Math.sin(born * 17.3 + g * 4.2);
        const a = hash(gen, 1), b = hash(gen, 2);
        const rise = u * (0.6 + 0.4 * u);      // slow at first, then faster
        const x = bx + wide * place * (1 - 0.6 * u + (side ? (small ? 0.3 : wide < 30 ? 0.42 : 0.8) * u * u : 0)) + (a - 0.5) * wide * 0.1 + 0.3 * high * tall * u * u * (0.8 + 0.3 * b)
          + Math.sin(u * 6.5 + born * (3 + g * 0.7) + g * 2.4) * (1.5 + high * 0.085) * u;
        const lift = rise * high * tall * (0.76 + 0.18 * b) * (0.82 + 0.18 * surge);
        const r = thin * (1 - u) * (1 - 0.15 * u) * 1.08 * (0.84 + 0.32 * a) * (0.45 + 0.55 * surge);   // wide at the foot, thin at the tip
        addHeat(x, by + 3 - r * 1.9 - lift, r, (1.16 - 0.34 * u) * fat);
      }
    }
    for (let m = 0; m < 5; m++) {
      const tremble = Math.sin(t * (8 + 2.6 * m) + tag + m * 2.2);
      const side = (m - 2) / 2;
      const r = wide * (small ? 0.225 - 0.08 * side * side : 0.185 - 0.065 * side * side) * (1 + 0.14 * tremble);
      addHeat(bx + side * wide * (small ? 0.29 : 0.27) + tremble * (small ? 0.9 : 1.6), by + 1 - r * 1.3 - (small ? high * 0.035 * (1 - side * side * 0.5) : 0), r, small ? 1.12 : 1.05);
    }
    claim();
    const run = Math.round(t * (150 + 50 * hash(tag, 5))) + tag;
    const hot = k < 0.35 ? 4 : 5;
    if (!f.pipe) crack(Math.round(bx), Math.round(by) - 1, Math.max(5, Math.round(wide * 0.3)), tag, t);
    cut(by, high, run, tag * 7, hot, Math.round(bx), wide * 0.62);
    if (!small) thin(Math.round(by - high * 0.16));   // a small fire keeps its points of one or two dots
    sweep(80, 0);
    for (let m = 0; m < 3 && nFleck < 48; m++) {
      const turn = t * (2.2 + hash(tag, m + 31)) + hash(tag, m + 33), u = frac(turn), gen = Math.floor(turn) * 41 + m + tag;
      if (u > 0.6) continue;
      flecks[nFleck * 3] = Math.round(bx + (hash(gen, 5) - 0.5) * wide * 0.7 + high * (0.22 + 0.35 * u));
      flecks[nFleck * 3 + 1] = Math.round(by - high * (0.66 + 0.2 * hash(gen, 6) + 0.6 * u));
      flecks[nFleck * 3 + 2] = u < 0.2 ? 3 : u < 0.4 ? 2 : 1;
      nFleck++;
    }
    if (high > best * 0.6 && nTips < 16) { best = Math.max(best, high); tips[nTips * 3] = bx + high * 0.2; tips[nTips * 3 + 1] = by - high * 0.55; tips[nTips * 3 + 2] = high; nTips++; }
    if (nLit < 16) {
      const flicker = own * (0.7 + 0.2 * slow + 0.2 * flare + 0.08 * Math.sin(t * 13 + n * 3));
      lights[nLit * 4] = f.x; lights[nLit * 4 + 1] = f.y - high * 0.28; lights[nLit * 4 + 2] = Math.max(wide, high) * (0.95 + 0.14 * flare); lights[nLit * 4 + 3] = flicker;
      nLit++;
    }
  }

  const thick = F.smoke > k ? F.smoke : Math.min(1, k * 1.2);
  const most3 = F.low ? FIRE_CAPS.smokeLow : FIRE_CAPS.smoke;
  if (nTips && thick > 0.25 && most3 > 0) {
    const n3 = Math.min(nTips, F.low ? 2 : 3), run = Math.round(t * 55);
    for (let q = 0; q < n3; q++) {
      const s = q * 3;
      bx0 = W; by0 = H; bx1 = 0; by1 = 0;
      for (let m = q; m < most3; m += n3) {
        const turn = t * 0.8 + Math.floor(m / n3) / Math.ceil(most3 / n3) + q * 0.21 + seed, u = frac(turn), gen = Math.floor(turn) * 31 + m;
        addHeat(tips[s] + u * 38 + (hash(gen, 9) - 0.5) * 5 + Math.sin(u * 5 + s) * 3 * u, tips[s + 1] + 14 - u * 46,
          (6 + 8 * u) * (0.45 + 0.55 * thick), 1.05 * (1 - 0.65 * u));
      }
      claim();
      for (let j = by0; j < by1; j++) {
        const row = ((j + run) & 63) << 6;
        for (let i = bx0, p = j * W + bx0; i < bx1; i++, p++) {
          const d = heat[p];
          if (!d) continue;
          heat[p] = 0;
          const v = d + NOISE[row | ((i - run) & 63)] * 0.45;
          if (v >= 44 && (!tone[p])) tone[p] = v > 96 ? 6 : 7;
        }
      }
      sweep(110, 1024);
    }
  }

  const sparks = nTips ? Math.round((F.low ? FIRE_CAPS.emberLow : FIRE_CAPS.embers) * 0.34 * k) : 0;
  for (let m = 0; m < sparks; m++) {
    const s = ((m * 3 + 1) % nTips) * 3;
    const turn = t * (0.9 + 0.6 * hash(m, 13)) + m * 0.618 + seed, u = frac(turn), gen = Math.floor(turn) * 29 + m;
    if (u > 0.68) continue;
    const i = Math.round(tips[s] + (hash(gen, 18) - 0.5) * 22 + u * (34 + 56 * hash(gen, 19)) + Math.sin(u * 9 + gen) * 3);
    const j = Math.round(tips[s + 1] + 16 - u * (40 + 52 * hash(gen, 20)));
    const len = u < 0.4 ? 6 : 4;
    mark(j - len, j + 1, i - 1, i + 6);
    for (let d = 0; d < len; d++) {
      const yy = j - d, xx = i + (d >> 1);
      if (yy < 0 || yy >= h || xx < 0 || xx >= w - 1) continue;
      tone[yy * w + xx] = tone[yy * w + xx + 1] = u < 0.3 ? 4 : 3;
    }
  }

  const holes = F.holes;
  for (let n = 0; holes && n < holes.length; n++) {
    const o = holes[n], cx = o.x - x0, cy = o.y - y0, R = o.r;
    for (let j = Math.max(0, (cy - R) | 0), jn = Math.min(h, Math.ceil(cy + R)); j < jn; j++) for (let i = Math.max(0, (cx - R) | 0), iN = Math.min(w, Math.ceil(cx + R)); i < iN; i++) {
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) < R * R) tone[j * w + i] = 0;
    }
  }
  for (let j = 1; j < h - 1; j++) for (let i = Math.max(1, rowL[j]), iN = Math.min(w - 1, rowR[j]), p = j * w + i; i < iN; i++, p++) {
    const c = tone[p];
    if (c) { if (!!tone[p - 1] + !!tone[p + 1] + !!tone[p - w] + !!tone[p + w] < 2) tone[p] = 0; }
    else if (tone[p - 1] && tone[p + 1] && tone[p - w] && tone[p + w]) tone[p] = tone[p - 1];
  }

  for (let m = 0; m < nFleck; m++) {
    const i = flecks[m * 3], j = flecks[m * 3 + 1], n = flecks[m * 3 + 2], p = j * w + i;
    if (i < 1 || i >= w - 2 || j < 1 || j >= h - 2 || tone[p]) continue;
    let barred = false;
    for (let q = 0; holes && q < holes.length; q++) if (Math.hypot(holes[q].x - x0 - i, holes[q].y - y0 - j) < holes[q].r + 2) barred = true;
    if (barred) continue;
    mark(j, j + 2, i, i + 2);
    tone[p] = n === 1 ? 2 : 3;
    if (n > 1) tone[p + w] = 2;
    if (n > 2) tone[p + 1] = 3;
  }

  if (!keep.pad) keep.pad = document.createElement('canvas');
  const pad = keep.pad;
  if (pad.width < w || pad.height < h) { pad.width = Math.max(pad.width, w); pad.height = Math.max(pad.height, h); }
  const pc = keep.pc || (keep.pc = pad.getContext('2d'));
  if (!pic || pic.width < w || pic.height < h) { pic = pc.createImageData(Math.max(pad.width, pic ? pic.width : 0), Math.max(pad.height, pic ? pic.height : 0)); ink = new Uint32Array(pic.data.buffer); }
  ink.fill(0, 0, pic.width * h);
  for (let j = 0; j < h; j++) for (let i = rowL[j], p = j * w + i, q = j * pic.width + i; i < rowR[j]; i++, p++, q++) ink[q] = INK[tone[p]];
  pc.clearRect(0, 0, pad.width, pad.height);
  pc.putImageData(pic, 0, 0, 0, 0, w, h);
  keep.x0 = x0; keep.y0 = y0; keep.w = w; keep.h = h;
  if (!keep.lit) keep.lit = new Float32Array(4 * 16);
  keep.lit.set(lights); keep.n = nLit;
}

let glow = null;   // a round soft light, made once
function bakeGlow() {
  glow = document.createElement('canvas'); glow.width = glow.height = 128;
  const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,128,36,0.85)'); r.addColorStop(0.45, 'rgba(230,90,20,0.38)'); r.addColorStop(1, 'rgba(200,60,10,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
}

if (typeof window !== 'undefined') window.I4BURN = { drawBurn: (...a) => drawBurn(...a), FIRE_CAPS: FIRE_CAPS };

export function drawBurn(ctx, ax, ay, F, keep) {
  if (!(F.k > 0.02)) return;
  if (F.beds) { GROUND.smokeLow = FIRE_CAPS.smokeLow; drawGround(ctx, ax, ay, F, keep); return; }   // fire on the ground, not on a boss
  const beat = Math.floor(F.clock * (F.low ? 16 : 24));
  if (keep.beat !== beat || keep.low !== F.low) { keep.beat = beat; keep.low = F.low; bakeFire(F, keep); }
  if (!keep.pad || !keep.w) return;
  const x = Math.round(ax), y = Math.round(ay), lit = keep.lit;
  ctx.save();
  if (!glow) bakeGlow();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < keep.n * 4; i += 4) {   // light on the plates around, and a tighter one right at the root
    const r = lit[i + 2], a = lit[i + 3], cx = x + lit[i], cy = y + lit[i + 1];
    ctx.globalAlpha = Math.min(1, 0.3 * a);
    ctx.drawImage(glow, cx - r * 1.15, cy - r * 0.9, r * 2.3, r * 1.8);
    ctx.globalAlpha = Math.min(1, 0.26 * a);
    ctx.drawImage(glow, cx - r * 0.55, cy - r * 0.02, r * 1.1, r * 0.7);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(keep.pad, 0, 0, keep.w, keep.h, x + keep.x0, y + keep.y0, keep.w, keep.h);
  ctx.restore();
}
