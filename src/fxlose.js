import { drawBurn, FIRE_CAPS } from './fxburn.js?v=0.21';

const W = 640, H = 360;   // smoke is worked out two screen points to a dot, the dot of the game's own pictures
const bed = (h, at, pts, crack) => ({ h: h, at: at, pts: pts, crack: !!crack });
const BEDS = [bed(40, 0, [[236, 459], [250, 465], [266, 461], [282, 466], [298, 460]]),
  bed(24, 0.1, [[546, 482], [562, 476], [578, 470], [592, 480], [602, 486]]),
  bed(12, 0.1, [[236, 488], [268, 494], [300, 490]], true)];
const FIRES = [{ x: 267, y: 468, w: 64, h: 56, at: 0 }, { x: 574, y: 484, w: 50, h: 34, at: 0.1 }];
const COLS = [{ x: 268, y: 440, rise: 154, drift: 112, r0: 10, r1: 34, n: 13, v: 0.12, a: 1 },
  { x: 576, y: 458, rise: 96, drift: 88, r0: 7, r1: 22, n: 9, v: 0.17, a: 0.85 }];
const HOLE = { x: 224, top: 462, up: [0, 2, 4, 4, 10, 6, 4, 8, 14, 6, 4, 4, 6, 4, 10, 6, 4, 2, 8, 12, 4, 2, 0] };

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const INK = [[30, 26, 34], [52, 45, 53], [78, 68, 74], [128, 70, 46]];
const STEPS = 6;

let tex = null, small = null, pic = null;
function bake() {   // lumpy noise (tiles at 64) and the little picture the smoke is worked out on
  tex = new Float32Array(4096);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    let sum = 0;
    for (const [cell, part] of [[8, 0.62], [4, 0.38]]) {
      const n = 64 / cell, gx = x / cell, gy = y / cell, i = gx | 0, j = gy | 0;
      const u = gx - i, v = gy - j, fx = u * u * (3 - 2 * u), fy = v * v * (3 - 2 * v);
      const a = hash(i % n, j % n), b = hash((i + 1) % n, j % n), c = hash(i % n, (j + 1) % n), d = hash((i + 1) % n, (j + 1) % n);
      sum += part * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
    }
    tex[y << 6 | x] = sum;
  }
  small = document.createElement('canvas'); small.width = W; small.height = H;
  pic = small.getContext('2d').createImageData(W, H);
}

/** Lumps of one column at time t: [x, y, r, age 0..1, own number], oldest first so the young ones lie on top. */
export function smokeAt(c, t, seed) {
  const out = [];
  for (let i = 0; i < c.n; i++) {
    const turn = t * c.v + (i + 0.45 * hash(i, seed)) / c.n, u = turn - Math.floor(turn), m = Math.floor(turn) * 37 + i + seed * 101;
    const wide = 0.7 + 0.6 * hash(m, 2);
    out.push([c.x + c.drift * u * (0.85 + 0.3 * hash(m, 3)) + Math.sin(u * 5 + m) * (2 + 6 * u) + (hash(m, 4) - 0.5) * 8,
      c.y - c.rise * Math.pow(u, 0.82) * (0.8 + 0.3 * hash(m, 5)), (c.r0 + (c.r1 - c.r0) * u) * wide, u, m]);
  }
  return out.sort((a, b) => b[3] - a[3]);
}

/** Lay one dot over what is already there. */
function dot(i, tone, al) {
  const c = INK[tone], d = i * 4, px = pic.data, under = px[d + 3] / 255, out = al + under * (1 - al);
  for (let k = 0; k < 3; k++) px[d + k] = (c[k] * al + px[d + k] * under * (1 - al)) / out;
  px[d + 3] = out * 255;
}

function smoke(t) {
  pic.data.fill(0);
  for (let k = 0; k < COLS.length; k++) {
    const c = COLS[k];
    for (const p of smokeAt(c, t, k + 1)) {
      const cx = p[0] / 2, cy = p[1] / 2, r = p[2] / 2, u = p[3], m = p[4];
      const thick = c.a * Math.min(1, u / 0.1) * (1 - Math.max(0, (u - 0.4) / 0.6));
      if (thick <= 0.04) continue;
      const roll = (t * 3) | 0;   // the lump's edge turns over slowly
      for (let y = Math.max(0, (cy - r * 1.3) | 0), yn = Math.min(H, Math.ceil(cy + r * 1.3)); y < yn; y++) {
        for (let x = Math.max(0, (cx - r * 1.3) | 0), xn = Math.min(W, Math.ceil(cx + r * 1.3)); x < xn; x++) {
          const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
          const n = tex[((((y - cy) * 1.9 + m * 13 + roll) | 0) & 63) << 6 | ((((x - cx) * 1.9 + m * 29) | 0) & 63)];
          const v = 1 - (dx * dx + dy * dy) + (n - 0.5) * 1.7;
          if (v <= 0.16) continue;
          if (v < 0.3 && n < 0.5) continue;   // a ragged rim
          const al = Math.ceil(thick * (v < 0.55 ? 0.55 : 1) * STEPS) / STEPS * 0.9;
          let tone = dy + (n - 0.5) * 1.1 < -0.3 ? 2 : dy > 0.36 ? 0 : 1;
          if (u < 0.24 && dy > 0.3 && n > 0.54 + u) tone = 3;   // lit in patches, not in a net of dots
          dot(y * W + x, tone, al);
        }
      }
    }
  }
  small.getContext('2d').putImageData(pic, 0, 0);
}

function hole(g, t) {
  const n = (HOLE.up.length - 1) * 2;
  for (let q = 0; q < n; q++) {
    const i = q >> 1, x = HOLE.x + q * 2, rise = q & 1 ? (HOLE.up[i] + HOLE.up[i + 1]) / 2 : HOLE.up[i];
    const y = 2 * Math.round((HOLE.top - rise) / 2), glow = 0.5 + 0.5 * Math.sin(t * (2.2 + 2 * hash(i, 31)) + i * 1.7);
    const end = Math.min(q, n - 1 - q), deep = HOLE.top + Math.min(8, 2 + 2 * end) + 2 * ((hash(q, 32) * 2) | 0);
    g.clearRect(x, y, 2, HOLE.top + 22 - y);
    g.fillStyle = '#171119'; g.fillRect(x, y + 2, 2, deep - y);                     // the torn board
    g.fillStyle = '#2b2029'; g.fillRect(x, deep, 2, 2);
    g.fillStyle = glow > 0.62 ? '#c25a22' : glow > 0.25 ? '#8a3a1d' : '#57261b';
    g.fillRect(x, y + 2, 2, 2);                                                     // its edge, lit by the fire behind
    if (hash(q, 33) < 0.16) { g.fillStyle = glow > 0.6 ? '#ffc25a' : '#e06a22'; g.fillRect(x, y + 6 + 2 * ((hash(q, 34) * 3) | 0), 2, 2); }
  }
  for (const b of PLANKS) {
    for (let q = 0; q < b[2]; q++) {
      const x = b[0] + q * 2, y = b[1] + 2 * Math.round(q * b[3] / 2);
      g.fillStyle = '#42303a'; g.fillRect(x, y, 2, 2);
      g.fillStyle = '#0d0a10'; g.fillRect(x, y + 2, 2, 2);
    }
  }
}
const PLANKS = [[230, 468, 13, -0.5], [252, 458, 11, 0.7], [278, 470, 14, -0.35], [262, 472, 9, 0.2]];   // x, y, length in dots, slope

const LAYERS = [{ n: 90, v: 430, len: 14, a: 0.11, w: 1 }, { n: 52, v: 640, len: 30, a: 0.17, w: 2 }];
const SLANT = 0.22;
function rain(g, t) {
  for (let k = 0; k < LAYERS.length; k++) {
    const L = LAYERS[k];
    g.fillStyle = 'rgba(190,212,255,' + L.a + ')';
    for (let i = 0; i < L.n; i++) {
      const turn = t * L.v / 640 * (0.85 + 0.3 * hash(i, k + 11)) + hash(i, k + 12), u = turn - Math.floor(turn), m = Math.floor(turn) * 53 + i;
      const y = 40 + u * 600, x = hash(m, k + 13) * 1460 - 170 + u * 600 * SLANT;
      const len = L.len * (0.7 + 0.6 * hash(m, 14));
      for (let s = 0; s < len; s += 8) g.fillRect(Math.round(x + s * SLANT), Math.round(y + s), L.w, Math.min(8, Math.ceil(len - s)));
    }
  }
  g.fillStyle = 'rgba(200,220,255,.26)';
  for (let i = 0; i < 22; i++) {
    const turn = t * (1.6 + hash(i, 21)) + hash(i, 22), u = turn - Math.floor(turn), m = Math.floor(turn) * 31 + i;
    if (u > 0.22) continue;
    const x = Math.round(hash(m, 23) * 1270), y = Math.round(504 + hash(m, 24) * 92), r = 2 + Math.round(u * 22);
    g.fillRect(x - r, y - (u < 0.11 ? 2 : 0), 2, 2);
    g.fillRect(x + r, y - (u < 0.11 ? 2 : 0), 2, 2);
  }
}

/** One picture of the fire, smoke and rain at time t (seconds). keep = where the fire's baked dots are held. */
export function drawLose(g, t, keep) {
  if (!tex) bake();
  g.clearRect(0, 0, 1280, 720);
  smoke(t);
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, 1280, 720);
  const k = 0.62 + 0.09 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 3.7 + 1);   // the fire breathes, it never goes out
  const was = FIRE_CAPS.smokeLow;   // the smoke here is the column above: no extra puffs from the fire itself
  FIRE_CAPS.smokeLow = 0;
  g.filter = 'brightness(.72) saturate(.75)';   // 1-01 (80): as dim as the rainy scene behind, not a lamp of its own
  drawBurn(g, 0, 0, { beds: BEDS, fires: FIRES, holes: [], clock: t, k: k, seed: 3, low: true }, keep);
  g.filter = 'none';
  FIRE_CAPS.smokeLow = was;
  hole(g, t);
  rain(g, t);
}

const STILL_AT = 7.3;   // the moment shown when motion is reduced
let held = null;        // { cv, beat, keep } of the canvas now on screen
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Called once a frame with the screen root (or null when another screen is up). Draws 30 times a second. */
export function stepLose(root, now) {
  const cv = root && root.querySelector('canvas.l4-fx');
  if (!cv) { held = null; return false; }
  const still = calm(), t = still ? STILL_AT : now / 1000, beat = Math.floor(t * 30);
  if (!held || held.cv !== cv) held = { cv: cv, beat: -1, keep: held ? held.keep : {} };
  if (held.beat === beat) return true;
  held.beat = beat;
  drawLose(cv.getContext('2d'), t, held.keep);
  return true;
}
