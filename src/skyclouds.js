import { cloudShape } from './cloudshape.js?v=0.20';
const DOT = 2;

const KIND = {
  cum: [['bank', 296, 44], ['tower', 118, 76], ['flat', 104, 17], ['torn', 92, 30], ['puff', 34, 17], ['wisp', 52, 15], ['hump', 154, 42]],
  dust: [['flat', 88, 10], ['wisp', 46, 8], ['flat', 132, 11]],
  high: [['streak', 210, 18], ['streak', 128, 14], ['streak', 84, 10]],
};
const sizes = (k) => KIND[k].map(([, w, h]) => [w, h]);
export const CLOUDFX = { cum: sizes('cum'), dust: sizes('dust'), high: sizes('high'), alpha: { cum: 0.9, dust: 0.5, high: 0.6 } };

export function cloudDots(kind, n, light = [-0.75, -0.65]) {
  const [type, w, h] = KIND[kind][n], seed = { cum: 11, dust: 47, high: 83 }[kind] + n * 131;
  const P = cloudShape(type, w, h, seed, light[0], light[1]);
  for (let p = 0; p < P.tone.length; p++) if (P.tone[p]) P.tone[p] += 1;
  return P;
}

const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
export function cloudTones(sky, tint, lamp) {
  const t = hex(tint), warm = mix(t, hex(lamp || '#ffffff'), 0.55);
  return [
    mix(sky, mix(t, [34, 28, 58], 0.62), 0.42),
    mix(sky, mix(t, [60, 48, 82], 0.46), 0.42),
    mix(sky, mix(t, [90, 74, 104], 0.18), 0.44),
    mix(sky, mix(warm, [255, 238, 220], 0.16), 0.5),
    mix(sky, mix(warm, [255, 244, 222], 0.52), 0.6),
  ];
}

const pics = new Map();
function cloudPic(kind, n, tones, key, light) {
  const k = kind + n + '|' + key; let c = pics.get(k);
  if (c) return c;
  const P = cloudDots(kind, n, light), small = document.createElement('canvas'); small.width = P.w; small.height = P.h;
  const g = small.getContext('2d'), img = g.createImageData(P.w, P.h);
  for (let p = 0; p < P.tone.length; p++) {
    if (!P.tone[p]) continue;
    const col = tones[P.tone[p] - 1];
    img.data[p * 4] = col[0]; img.data[p * 4 + 1] = col[1]; img.data[p * 4 + 2] = col[2]; img.data[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  c = document.createElement('canvas'); c.width = P.w * DOT; c.height = P.h * DOT;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(small, 0, 0, c.width, c.height);
  pics.set(k, c);
  return c;
}

const LOOPS = {
  cum: { period: 3300, items: [[1, 110, 150], [4, 62, 146], [5, 338, 160], [0, 1040, 82], [2, 1640, 104], [6, 2300, 128], [3, 2620, 62]] },
  dust: { period: 2900, items: [[0, 520, 96], [1, 1480, 122], [2, 2250, 78]] },
  high: { period: 3800, items: [[0, 640, 26], [1, 1900, 60], [2, 3050, 14]] },
};
const layouts = {};
export function cloudLayout(kind) {
  const L = LOOPS[kind];
  return layouts[kind] || (layouts[kind] = { period: L.period, items: L.items.map(([n, x, foot]) => ({ n, x, foot })) });
}

const skyCols = new WeakMap();
function skyAt(img, f) {
  let m = skyCols.get(img); if (!m) skyCols.set(img, m = {});
  const row = Math.round(Math.max(0, Math.min(0.98, f)) * 20);
  if (!m[row]) {
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, Math.floor(img.height * row / 20), img.width, 2, 0, 0, 1, 1);
    m[row] = [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }
  return m[row];
}

export function drawCloudFx(ctx, { W, hz, off, sky, tint, lamp, bandY, speed, orbX = 0.78, orbY = 0.3 }) {
  if (typeof document === 'undefined' || !sky) return -1;
  const light = [orbX < 0.5 ? -1 : 1, orbY > 0.6 ? 0.45 : -0.9];
  let drawn = 0;
  const was = ctx.globalAlpha;
  for (const [kind, name, ref] of [['high', 'high', 45], ['cum', 'cumulus', 120], ['dust', 'dust', 190]]) {
    const col = skyAt(sky, ref / (hz + 10)), tones = cloudTones(col, tint, lamp), key = col.join() + tint + (lamp || '') + light.join();
    const L = cloudLayout(kind), sp = speed[name], sh = ((-off * sp) % L.period + L.period) % L.period;
    ctx.globalAlpha = was * CLOUDFX.alpha[kind];
    for (let rep = -1; rep <= 1; rep++) for (const it of L.items) {
      const w = CLOUDFX[kind][it.n][0] * DOT, x = Math.round(it.x - sh + rep * L.period);
      if (x > W || x + w < 0) continue;
      const pic = cloudPic(kind, it.n, tones, key, light);
      ctx.drawImage(pic, x, bandY[name] + it.foot - pic.height); drawn++;
    }
  }
  ctx.globalAlpha = was;
  return drawn;
}
