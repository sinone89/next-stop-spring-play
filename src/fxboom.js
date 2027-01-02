import { takePicture } from './fxsheet.js?v=0.21';
import { FRAMES, SETS, SHAPES, TURNS, blastSize, frameAt, bodyFrame, dustFrame, spoutFrame, bitFrame } from './fxblast.js?v=0.21';
import { take as takeFall } from './fxfall.js?v=0.21';

const SUNK = [0, 0, 0, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 1, 1, 1, 1, 1];   // how far each frame is hidden by blowing sand

const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

export const KINDS = {
  bomb: { R: 1.3, stay: 1.3, rate: 1, hold: 1, bits: 7, dust: true },
  mine: { R: 1.3, stay: 1.3, rate: 1, hold: 1, bits: 5, dust: true, spout: true },
  fuel: { R: 1.14, stay: 1.8, rate: 1, hold: 1.75, bits: 10, dust: true, style: 'wide' },
  skillFuel: { R: 1.4, size: 224, sets: 1, stay: 2.1, rate: 0.9, hold: 1.8, bits: 14, dust: true, style: 'wide' },
  cart: { R: 1.26, stay: 1.5, rate: 1, hold: 1, bits: 18, dust: true },
  mini: { R: 1.1, stay: 0.7, rate: 1.7, hold: 1, bits: 4, small: true },
  shell: { R: 1.4, stay: 0.8, rate: 1.5, hold: 1, bits: 4, small: true },
};

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function planBoom(x, y, r, kind, seed, ground) {
  const k = KINDS[kind] ? kind : 'bomb', K = KINDS[k], rnd = rng(seed + 1), R = r * K.R;
  const cy = Math.min(y, ground - R * 0.4);   // the ball sits on the ground, not half under it
  const bits = [];
  for (let i = 0; i < K.bits; i++) {
    const a = -Math.PI * (0.1 + 0.8 * (i + rnd() * 0.8) / K.bits), s = (170 + r * 2.1) * (0.75 + rnd() * 0.6);
    bits.push({ vx: Math.cos(a) * s, vy: Math.sin(a) * s * 1.15, spin: rnd() });
  }
  return { kind: k, R, cx: x, cy, bits, size: K.size || blastSize(R), set: (rnd() * (K.sets || SETS)) | 0, low: y > ground - r };
}

const BIT_G = 980;
const SMOKE_LAG = 0.18;   // the smoke body starts drifting this long after the blast

function flight(P, b, ground) {
  const y0 = Math.min(P.cy, ground - 12), floor = ground - 3;
  const land = (-b.vy + Math.sqrt(b.vy * b.vy + 2 * BIT_G * Math.max(0, floor - y0))) / BIT_G;
  const up = (b.vy + BIT_G * land) * 0.3;
  return { y0, floor, land, up, air: 2 * up / BIT_G };
}

export function ride(P, was, now, vx, ground) {
  vx *= P.slide || 1;   // the side track is further back: its ground goes by slower
  const gone =(from) => vx * (Math.max(from, now) - Math.max(from, was));
  P.flow = (P.flow || 0) + gone(0);
  P.late = (P.late || 0) + gone(SMOKE_LAG);
  for (const b of P.bits) { const f = flight(P, b, ground); b.ride = (b.ride || 0) + gone(f.land + f.air); }
}

function throwLight(c, P, T, o) {   // the light it throws, added to the scene
  if (T >= 0.24 || KINDS[P.kind].small || o.flash === 0) return;
  const x0 = P.cx, y0 = P.cy, R = P.R;
  const a = 0.34 * (1 - T / 0.24) * (o.flash == null ? 1 : o.flash), rad = R * 1.8;
  const g = c.createRadialGradient(x0, y0, R * 0.2, x0, y0, rad);
  g.addColorStop(0, 'rgba(255,190,90,' + a + ')'); g.addColorStop(1, 'rgba(255,120,40,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x0 - rad, y0 - rad, rad * 2, rad * 2);
  if (T < 0.07) {   // a faint white bloom round the first flash
    const w = c.createRadialGradient(x0, y0, 0, x0, y0, R * 1.15);
    w.addColorStop(0, 'rgba(255,236,190,' + 0.42 * (1 - T / 0.07) * (o.flash == null ? 1 : o.flash) + ')'); w.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = w; c.fillRect(x0 - R * 1.15, y0 - R * 1.15, R * 2.3, R * 2.3);
  }
  c.globalCompositeOperation = 'source-over';
}

const EMBER = ['#ffd843', '#ff9a1e', '#e9521a', '#a62a18'];
function drawPieces(c, P, t, stay, vx, ground) {
  const x0 = P.cx, a0 = c.globalAlpha;
  for (let i = 0; i < P.bits.length; i++) {
    const b = P.bits[i];
    const { y0, floor, land, up, air } = flight(P, b, ground);
    const rest = P.floor && !P.slide ? 0 : b.ride !== undefined ? b.ride : vx * Math.max(0, t - land - air);   // lying still: with the ground
    let x, y;
    if (t < land) { x = x0 + b.vx * t; y = y0 + b.vy * t + BIT_G / 2 * t * t; }
    else {
      const u = t - land, v = Math.min(u, air);
      x = x0 + b.vx * (land + v * 0.35) + rest;
      y = floor - (u < air ? up * u - BIT_G / 2 * u * u : 0);
    }
    const hot = t < land + 0.12 && t < 0.45 + b.spin * 0.2;
    if (hot && t < land) for (let k = 1; k <= 4; k++) {   // the streak: smaller and darker the further back
      const s = t - k * 0.016;
      if (s <= 0.03) break;
      const d = k < 3 ? 3 : 2;
      c.fillStyle = EMBER[k - 1];
      c.fillRect(Math.round(x0 + b.vx * s - d / 2), Math.round(y0 + b.vy * s + BIT_G / 2 * s * s - d / 2), d, d);
    }
    if (t >= land && t < land + 0.12) {
      const u = (t - land) / 0.12, hit = x0 + b.vx * land;
      c.fillStyle = u < 0.5 ? '#ffd843' : '#ff9a1e';
      for (let k = -2; k <= 2; k++) if (k) c.fillRect(Math.round(hit + k * 5 * (0.4 + u)), Math.round(floor - (3 - Math.abs(k)) * 5 * (1 - u) - 2), 2, 2);
    }
    const pic = bitFrame(i % SHAPES, Math.floor(b.spin * 7 + Math.min(t, land + air) * 13) % TURNS, hot);
    const fade = clamp01((stay - t) / 0.18);
    c.globalAlpha = a0 * fade;
    c.drawImage(pic.img, Math.round(x) - pic.ox, Math.round(y - (t < land + air ? 0 : 2)) - pic.oy);
    c.globalAlpha = a0;
  }
}

const BROWN = [0x1e1317, 0x33221f, 0x4a322b, 0x664939, 0x43332e, 0x57443c, 0x6c574c, 0x836d5f, 0x54392a, 0x6f4d35, 0x8c6441, 0xa77d52]   // PAL 7..18 of fxblast.js
  .map((n) => [n >> 16, (n >> 8) & 255, n & 255]);
const greys = new WeakMap();
export function greyTone(r, g, b) {
  if (!BROWN.some((c) => Math.abs(c[0] - r) < 4 && Math.abs(c[1] - g) < 4 && Math.abs(c[2] - b) < 4)) return null;
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return [Math.round(l * 0.95), Math.round(l * 0.98), Math.round(l * 1.14)];
}
function greyPic(pic) {
  let out = greys.get(pic.img);
  if (!out) {
    const img = document.createElement('canvas'); img.width = pic.img.width; img.height = pic.img.height;
    const g = img.getContext('2d', { willReadFrequently: true }); g.drawImage(pic.img, 0, 0);
    const data = g.getImageData(0, 0, img.width, img.height), d = data.data, seen = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let t = seen.get(key);
      if (t === undefined) { t = greyTone(d[i], d[i + 1], d[i + 2]); seen.set(key, t); }
      if (t) { d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; }
    }
    g.putImageData(data, 0, 0);
    greys.set(pic.img, out = { img: img, ox: pic.ox, oy: pic.oy });
  }
  return out;
}

export function drawBoom(c, P, time, o) {
  const K = KINDS[P.kind], G = P.floor || o.ground, held = P.floor && !P.slide, vx = held ? 0 : (o.vx || 0) * (P.slide || 1);
  if (time >= K.stay) return;
  const T = time * K.rate, f = frameAt(T, K.hold), x0 = Math.round(P.cx), y0 = Math.round(P.cy);
  c.save(); c.imageSmoothingEnabled = false;
  throwLight(c, P, time, o);
  const a0 = c.globalAlpha, seen = (x, hid) => o.sand ? 1 - (1 - Math.pow(o.sand(x), 1.35)) * hid : 1;
  if (time > 0.085 && time < 0.2) drawPieces(c, P, time, K.stay, vx, G);   // at first the iron is still inside the ball
  const tone = (pic) => (o.grey && pic ? greyPic(pic) : pic);
  const earth = (p, x) => { const pic = tone(p); if (!pic) return; c.globalAlpha = a0 * seen(x, 1); c.drawImage(pic.img, x - pic.ox, G - pic.oy, pic.img.width, pic.img.height); };
  const drift = x0 + Math.round(held ? 0 : P.flow !== undefined ? P.flow : vx * time);   // on the ground: with the ground
  if (f >= 0 && P.low && K.dust) earth(dustFrame(P.size, P.set, f), drift);
  const spout = f >= 0 && P.low && K.spout ? spoutFrame(P.size, P.set, f) : null;
  if (f < 7) earth(spout, drift);
  if (f >= 0) {
    const gone = held ? 0 : P.late !== undefined ? P.late : vx * Math.max(0, time - SMOKE_LAG);
    const pic = tone(bodyFrame(P.size, P.set, f, K.style)), x = x0 + Math.round(gone * 0.35);   // the risen smoke hangs while the train goes on
    const w = pic.img.width, top = y0 - pic.oy, h = Math.max(1, Math.min(pic.img.height, G + 6 - top));
    c.globalAlpha = a0 * seen(x, SUNK[f]);
    c.drawImage(pic.img, 0, 0, w, h, x - pic.ox, top, w, h);
  }
  if (f >= 7) earth(spout, drift);
  c.globalAlpha = a0;
  if (time >= 0.2) drawPieces(c, P, time, K.stay, vx, G);
  c.restore();
}

const WARM = [['bomb', 100], ['shell', 40], ['mini', 90], ['cart', 60], ['cart', 90], ['mine', 95], ['fuel', 170],
  ['bomb', 40], ['fuel', 92],   // the sizes a big enemy goes up in (bossfx.js)
  ['skillFuel', 160]];
let warmed = false;

export function playWarm() {
  const jobs = [];
  for (let n = 0; n < SHAPES * TURNS * 2; n++) jobs.push(() => bitFrame(n % SHAPES, ((n / SHAPES) | 0) % TURNS, n >= SHAPES * TURNS));
  for (const [kind, r] of WARM) {
    const K = KINDS[kind], size = K.size || blastSize(r * K.R);
    for (let v = 0; v < (K.sets || SETS); v++) for (let f = 0; f < FRAMES; f++) jobs.push(() => {
      bodyFrame(size, v, f, K.style);
      if (K.dust) dustFrame(size, v, f);
      if (K.spout) spoutFrame(size, v, f);
    });
  }
  return jobs;
}

function warmHere() {
  if (typeof requestIdleCallback !== 'function') return;
  const todo = playWarm();
  let i = 0;
  const step = () => {
    const end = performance.now() + 6;
    while (i < todo.length && performance.now() < end) todo[i++]();
    if (i < todo.length) requestIdleCallback(step, { timeout: 300 });
  };
  requestIdleCallback(step, { timeout: 300 });
}

export function prewarm(ground) {
  if (warmed || typeof window === 'undefined') return;
  warmed = true;
  if (typeof Worker !== 'function') return warmHere();
  try {
    const helper = new Worker('src/fxbake.js?v=0.21', { type: 'module' });
    helper.onmessage = (e) => {
      const m = e.data;
      if (!m) return helper.terminate();
      if (m.fall) return takeFall(m.fall, { c: m.img, ox: m.ox, oy: m.oy, embers: m.embers });   // the shot-down glider (fxfall.js)
      takePicture(m.key, m.ox === undefined ? m.img : { img: m.img, ox: m.ox, oy: m.oy });
    };
    helper.onerror = () => { helper.terminate(); warmHere(); };   // no module workers here
    helper.postMessage(ground);
  } catch (e) { warmHere(); }
}
