import { NOISE } from './fxburn.js?v=0.20';

export const SIZES = [[10, 16], [15, 26], [22, 38], [30, 52], [13, 21], [18, 32], [26, 45], [34, 60]];
export const FRAMES = 24, FPS = 16;
const TONES = [null, [140, 33, 22], [207, 58, 21], [242, 109, 26], [255, 165, 38], [255, 220, 92]];   // dark red .. bright yellow

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const frac = (v) => v - Math.floor(v);

function frame(W, H, w, h, ax, ay, tag, ph, cap, lean) {
  const heat = new Float32Array(w * h), tone = new Uint8Array(w * h);
  const drop = (cx, cy, r, amount) => {   // a soft drop of heat, two and a half times as tall as wide
    const ry = r * 2.5;
    for (let j = Math.max(0, Math.floor(cy - ry)), jn = Math.min(h, Math.ceil(cy + ry)); j < jn; j++) {
      for (let i = Math.max(0, Math.floor(cx - r)), iN = Math.min(w, Math.ceil(cx + r) + 1); i < iN; i++) {
        const q = 1 - (i - cx) * (i - cx) / ((r + 0.5) * (r + 0.5)) - (j - cy) * (j - cy) / ((ry + 0.5) * (ry + 0.5));
        if (q > 0) heat[j * w + i] += 100 * q * Math.sqrt(q) * amount;
      }
    }
  };
  const main = (tag % 3 === 0) ? 0 : 1;   // which of the three tongues stands tallest
  for (let g = 0; g < 3; g++) {
    const side = g !== main, place = (g - 1) * (0.3 + 0.14 * hash(tag, g + 5));
    const beat = 0.5 + 0.5 * Math.sin(6.2832 * (ph * (1 + (tag + g) % 3) + hash(tag, g + 23)));
    const tall = side ? (0.34 + 0.22 * hash(tag, g + 27)) * (0.4 + 1.1 * beat) : 0.68 + 0.38 * beat;
    const cycles = side ? 3 : 2, turn0 = ph * cycles + hash(tag, g + 13), thin = Math.max(2, W * (side ? 0.16 : 0.22));
    for (let m = 0; m < 12; m++) {
      const turn = turn0 + (m + 0.7 * hash(m, tag + g)) / 12, u = frac(turn);
      const gen = (Math.floor(turn) % cycles) * 61 + m * 7 + g * 977 + tag, a = hash(gen, 1), b = hash(gen, 2);
      const x = ax + W * place * (1 - 0.6 * u + (side ? 0.5 * u * u : 0)) + (a - 0.5) * W * 0.14 + 0.28 * H * tall * u * u * (0.8 + 0.3 * b) + lean * H * tall * u
        + Math.sin(u * 6.5 + 6.2832 * ph * 2 + g * 2.4) * (1 + H * 0.11) * u;
      const r = thin * (1 - u) * (1 - 0.15 * u) * 1.08 * (0.84 + 0.32 * a);
      drop(x, ay + 2 - r * 1.9 - u * (0.6 + 0.4 * u) * H * tall * (1.15 + 0.3 * b), r, 1.12 - 0.3 * u);
    }
  }
  for (let m = 0; m < 3; m++) {   // the root: a low body that joins the tongues
    const tremble = Math.sin(6.2832 * ph * (3 + m) + tag + m * 2.2), r = Math.max(2, W * (m === 1 ? 0.19 : 0.13)) * (1 + 0.2 * tremble);
    drop(ax + (m - 1) * W * 0.3 + tremble * 0.8, ay + 1 - r * 1.3, r, 1);
  }
  const half = Math.max(8, W * 0.66), up0 = Math.floor(ph * 128);   // 128 = two turns of the noise, so the loop closes
  for (let j = 0; j < h; j++) {
    const up = Math.max(0, Math.min(1, (ay - j) / H)), row = ((Math.floor(j * 0.46) + up0) & 63) << 6, wave = ((Math.floor(j * 0.5) + up0) & 63) << 6;
    const wig = NOISE[wave | (tag & 63)] * up * 0.07;
    for (let i = 0; i < w; i++) {
      const d = heat[j * w + i];
      if (!d || j > ay - 1 + (NOISE[wave | ((i * 5) & 63)] >> 5)) continue;
      const v = d + NOISE[row | (Math.floor((i + wig) * 1.3 + tag * 7) & 63)] * (0.5 + 0.6 * up) - 18 * up;
      if (v < 40) continue;
      const rough = NOISE[wave | ((i * 3 + tag) & 63)], level = up + rough * 0.0009, off = Math.abs(i - ax - up * H * (0.12 + lean)) + rough * 0.03;
      const lim = level < 0.2 && off < half * 0.28 ? 5 : level < 0.36 && off < half * 0.46 ? 4 : level < 0.6 ? 3 : level < 0.82 ? 2 : 1 + (v > 110);
      tone[j * w + i] = Math.min(v < 82 ? 1 : v < 128 ? 2 : v < 182 ? 3 : v < 250 ? 4 : 5, lim, cap);
    }
  }
  const seen = new Uint8Array(w * h);
  let best = [];
  for (let p = 0; p < w * h; p++) {
    if (!tone[p] || seen[p]) continue;
    const body = [p];
    seen[p] = 1;
    for (let n = 0; n < body.length; n++) {
      const q = body[n], x = q % w;
      for (const o of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (o >= 0 && o < w * h && tone[o] && !seen[o]) { seen[o] = 1; body.push(o); }
    }
    if (body.length > best.length) best = body;
  }
  const out = new Uint8Array(w * h);
  for (const p of best) out[p] = tone[p];
  for (let p = w; p < w * h - w; p++) {
    const around = !!out[p - 1] + !!out[p + 1] + !!out[p - w] + !!out[p + w];
    if (out[p]) { if (around < 2) out[p] = 0; } else if (around === 4) out[p] = out[p - 1];
  }
  const u = frac(ph * 2 + hash(tag, 41));
  if (u < 0.45) {
    const i = Math.round(ax + (hash(tag, 42) - 0.5) * W * 0.6 + H * (0.2 + 0.3 * u)), j = Math.round(ay - H * (0.82 + 0.55 * u));
    if (i > 0 && i < w - 1 && j > 0 && j < h - 2 && !out[j * w + i]) { out[j * w + i] = Math.min(cap, 3); if (u < 0.28) out[(j + 1) * w + i] = Math.min(cap, 2); }
  }
  return out;
}

const sheets = new Map();
function sheet(size, variant, cap, lean) {
  const key = size * 100 + variant * 10 + cap + lean;
  let s = sheets.get(key);
  if (s) return s;
  const [W, H] = SIZES[size], ax = Math.ceil(W * 0.9) + 2, w = ax + Math.ceil(W * 0.9 + H * (0.42 + 1.1 * lean)) + 3, h = Math.ceil(H * 1.75) + 6, ay = h - 3;
  const cv = document.createElement('canvas'); cv.width = w * FRAMES; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let f = 0; f < FRAMES; f++) {
    const tone = frame(W, H, w, h, ax, ay, 17 + size * 31 + variant * 53, f / FRAMES, cap, lean);
    for (let p = 0; p < w * h; p++) {
      const c = TONES[tone[p]];
      img.data[p * 4 + 3] = c ? 255 : 0;
      if (c) { img.data[p * 4] = c[0]; img.data[p * 4 + 1] = c[1]; img.data[p * 4 + 2] = c[2]; }
    }
    g.putImageData(img, f * w, 0);
  }
  sheets.set(key, s = { cv: cv, w: w, h: h, ax: ax, ay: ay });
  return s;
}

export function drawLick(ctx, x, y, size, variant, time, shift, cap, lean) {
  const s = sheet(size, ((variant % 3) + 3) % 3, cap || 5, lean || 0);
  const f = ((Math.floor(time * FPS + shift) % FRAMES) + FRAMES) % FRAMES;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.cv, f * s.w, 0, s.w, s.h, Math.round(x) - s.ax, Math.round(y) - s.ay, s.w, s.h);
}

const outlines = new WeakMap();
let pad = null;
function outline(img, cw, ch, fr) {
  let m = outlines.get(img);
  if (!m) outlines.set(img, m = new Map());
  let o = m.get(fr);
  if (o !== undefined) return o;
  o = null;
  try {
    if (!pad) pad = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (pad.canvas.width < cw || pad.canvas.height < ch) { pad.canvas.width = Math.max(cw, pad.canvas.width); pad.canvas.height = Math.max(ch, pad.canvas.height); }
    pad.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
    pad.drawImage(img, fr * cw, 0, cw, ch, 0, 0, cw, ch);
    o = readOutline(pad.getImageData(0, 0, cw, ch).data, cw, ch);
  } catch (err) { /* a sheet that cannot be read keeps its fire off */ }
  m.set(fr, o);
  return o;
}
export function readOutline(data, cw, ch) {
  const solid = (x, y) => data[(y * cw + x) * 4 + 3] >= 200;
  const top = new Int16Array(cw).fill(-1), run = new Int16Array(cw);
  let lo = ch, hi = -1;
  for (let x = 0; x < cw; x++) for (let y = 0; y < ch; y++) {
    if (!solid(x, y)) continue;
    if (top[x] < 0) top[x] = y;
    if (y === top[x] + run[x]) run[x]++;
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  const thick = [];
  for (let x = 0; x < cw; x++) if (top[x] >= 0 && run[x] >= (hi - lo + 1) * 0.28) thick.push(x);
  return thick.length ? { top: top, run: run, thick: thick, solid: solid } : null;
}
export function perch(o, at, ax, ay, d) {
  return at.map((share) => {
    const x = o.thick[Math.min(o.thick.length - 1, Math.round(share * (o.thick.length - 1)))];
    let y = o.top[x];
    for (let i = x - 3 * d; i <= x + 3 * d; i++) if (o.top[i] >= 0 && o.run[i] >= o.run[x] * 0.5 && o.top[i] > y) y = o.top[i];
    let yy = Math.min(y + 4 * d, o.top[x] + o.run[x] - 1);
    while (yy > o.top[x] && !o.solid(x, yy)) yy--;
    return [(x - ax) / d, (yy - ay) / d];
  });
}
export function roots(pic, fr, at) {
  const o = outline(pic.img, pic.cw, pic.ch, fr);
  return o && perch(o, at, pic.ax, pic.ay, pic.d || 1);
}

if (typeof window !== 'undefined') window.I4LICK = { draw: drawLick, SIZES: SIZES, roots: roots };
