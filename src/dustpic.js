export const DUSTPIC = { sizes: [[12, 9], [20, 14], [32, 22], [50, 34]], frames: 8, variants: 3 };   // in dots

const hash = (i, j, s) => { let n = (i * 374761393 + j * 668265263 + s * 982451653) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t);
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function dustPixels(size, variant, frame) {
  const [w, h] = DUSTPIC.sizes[size], age = frame / (DUSTPIC.frames - 1), seed = size * 31 + variant * 7 + 3, tone = new Uint8Array(w * h);
  const balls = [[0.5, 0.62, 0.27], [0.27, 0.72, 0.19], [0.73, 0.71, 0.2], [0.4, 0.42, 0.18], [0.63, 0.48, 0.15]].map((b, k) => ({
    x: w * (b[0] + (b[0] - 0.5) * 0.3 * age + (hash(k, 1, seed) - 0.5) * 0.12),
    y: h * (b[1] - age * (0.08 + 0.12 * hash(k, 2, seed))),
    r: h * (b[2] + 0.06 * age) * (0.85 + 0.35 * hash(k, 3, seed)) * 1.25,
  }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let best = -9, lit = 0;
    for (const b of balls) {
      const dx = (x + 0.5 - b.x) / (b.r * 1.15), dy = (y + 0.5 - b.y) / b.r, v = 1 - dx * dx - dy * dy;
      if (v <= 0) continue;
      if (b.y / h + v * 0.35 > best) { best = b.y / h + v * 0.35; lit = -dy * 0.75 - dx * 0.45 + v * 0.25; }
    }
    if (best === -9) continue;
    let edge = 9;
    for (const b of balls) { const dx = (x + 0.5 - b.x) / (b.r * 1.15), dy = (y + 0.5 - b.y) / b.r; edge = Math.min(edge, Math.hypot(dx, dy)); }
    if (edge > 0.74 - age * 0.3 && noise(x * 0.9, y * 0.9 + age * 3, seed + 1) < (edge - 0.74 + age * 0.3) * 2.2) continue;
    if (noise(x / 3.2, y / 3.2 + age * 2, seed + 2) < age * age * 0.75) continue;
    if (age > 0.55 && hash(x, y, seed + 4) < (age - 0.55) * 1.3) continue;
    const l = lit + (h * 0.55 - y) / h * 0.9 + (noise(x / 4, y / 4, seed + 3) - 0.5) * 0.5;
    const d = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.22;
    tone[y * w + x] = l + d > 0.62 ? 4 : l + d > 0.1 ? 3 : l + d > -0.42 ? 2 : 1;
  }
  return { w, h, tone };
}

const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
export function dustTones(color) {
  const n = parseInt(color.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  return [mix(c, [62, 40, 52], 0.46), mix(c, [88, 58, 62], 0.25), c, mix(c, [255, 240, 208], 0.38)];
}

const pics = new Map();
export function dustPic(color, size, variant, frame) {
  const key = color + size + '.' + variant + '.' + frame;
  let c = pics.get(key);
  if (c) return c;
  const P = dustPixels(size, variant, frame), tones = dustTones(color);
  c = document.createElement('canvas'); c.width = P.w; c.height = P.h;
  const g = c.getContext('2d'), img = g.createImageData(P.w, P.h);
  for (let p = 0; p < P.tone.length; p++) {
    const t = P.tone[p];
    if (!t) continue;
    img.data[p * 4] = tones[t - 1][0]; img.data[p * 4 + 1] = tones[t - 1][1]; img.data[p * 4 + 2] = tones[t - 1][2]; img.data[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  pics.set(key, c);
  return c;
}

export const dustSize = (width) => (width < 30 ? 0 : width < 52 ? 1 : width < 82 ? 2 : 3);   // width = the cloud wanted, game px

export function drawDustCloud(ctx, color, size, variant, age, x, foot) {
  if (typeof document === 'undefined' || !(age >= 0 && age < 1)) return false;
  const c = dustPic(color, size, variant % DUSTPIC.variants, Math.floor(age * DUSTPIC.frames)), w = c.width * 2, h = c.height * 2;
  const was = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round((x - w / 2) / 2) * 2, Math.round((foot - h) / 2) * 2, w, h);
  ctx.imageSmoothingEnabled = was;
  return true;
}
