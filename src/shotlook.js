import { dotsOf, widthOf, heightOf } from './dots.js';

export const SHOT_SCALE = { grenade: 3.6, fuelcan: 1.8, mine: 1.45 };
const RING = '#c9a552', EDGE = '#3a2410';

const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function ringed(out, pic, scale, sx, sy, sw, sh, plain) {
  const n = dotsOf(pic), pad = 3 * n, w = Math.round(sw * scale * n), h = Math.round(sh * scale * n), W = w + pad * 2, H = h + pad * 2;
  if (!out) out = make(W, H);
  if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
  const c = out.getContext('2d');
  const flat = make(W, H), f = flat.getContext('2d');
  f.imageSmoothingEnabled = false;
  const body = () => f.drawImage(pic, sx * n, sy * n, sw * n, sh * n, pad, pad, w, h);
  c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
  for (const [r, color] of plain ? [] : [[n + 1, EDGE], [n, RING]]) {
    f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, W, H); body();
    f.globalCompositeOperation = 'source-in'; f.fillStyle = color; f.fillRect(0, 0, W, H);
    for (let k = 0; k < 16; k++) c.drawImage(flat, Math.round(Math.cos(k * Math.PI / 8) * r), Math.round(Math.sin(k * Math.PI / 8) * r));
  }
  c.drawImage(pic, sx * n, sy * n, sw * n, sh * n, pad, pad, w, h);
  out.dots = n;
  return out;
}

const cache = new WeakMap();
export function ringedPic(pic, scale, sx = 0, sy = 0, sw = widthOf(pic), sh = heightOf(pic), plain = false) {
  let m = cache.get(pic);
  if (!m) { m = new Map(); cache.set(pic, m); }
  const key = scale + ':' + sx + ':' + sy + ':' + sw + ':' + sh + ':' + plain;
  let out = m.get(key);
  if (!out) { out = ringed(null, pic, scale, sx, sy, sw, sh, plain); m.set(key, out); }
  return out;
}

export function shotStreak(ctx, pts, now, life, width) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i], b = pts[i - 1], k = (now - b.at) / life;
    if (k >= 1) break;
    ctx.globalAlpha = 0.9 * (1 - k); ctx.lineWidth = Math.max(2, width * (1 - k)); ctx.strokeStyle = k < 0.4 ? '#fff1a8' : '#ffc23c';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
}
