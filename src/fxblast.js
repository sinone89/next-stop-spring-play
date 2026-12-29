import { baked } from './fxsheet.js?v=0.11f';

export const DUR = [0.035, 0.045, 0.05, 0.06, 0.06, 0.065, 0.07, 0.075, 0.08, 0.085, 0.09, 0.1, 0.11, 0.12];   // s, each frame
export const FRAMES = DUR.length, SETS = 3;
const SIZES = [56, 80, 104, 128, 160, 196];   // the fireball radius baked for, in screen units

export const blastSize = (R) => SIZES.find((s) => s >= R * 0.96) || SIZES[SIZES.length - 1];
export function frameAt(T, hold = 1) {   // hold: how much longer the frames with fire in them stay
  let t = 0;
  for (let f = 0; f < FRAMES; f++) { t += DUR[f] * (f >= 2 && f <= 7 ? hold : 1); if (T < t) return f; }
  return -1;
}

const GROW = [0, 0.68, 0.85, 0.95, 1.0, 1.04, 1.06, 1.08, 1.09, 1.1, 1.11, 1.12, 1.13, 1.14];
const RISE = [0, 0, 0.03, 0.06, 0.09, 0.13, 0.18, 0.23, 0.29, 0.35, 0.41, 0.47, 0.53, 0.59];   // of R: how far the body has climbed
const COOL = [0, -0.3, -0.1, 0.07, 0.22, 0.38, 0.54, 0.68, 0.82, 0.96, 1.12, 1.3, 1.5, 1.7];
const HOLE = [0, 0, 0, 0, 0, 0.05, 0.14, 0.22, 0.3, 0.37, 0.45, 0.54, 0.63, 0.72];   // how much has opened up from inside
const SPIKE = [0, 1.1, 1.05, 0.95, 0.85, 0.74, 0.62, 0.52, 0.45, 0.4, 0.36, 0.32, 0.3, 0.28];   // the tongues draw back
const VEIL = [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 230, 210, 180, 140];

const PAL = [null,
  '#fff8d6', '#ffd843', '#ff9a1e', '#e9521a', '#a62a18', '#5a1a16',   // 1..6  fire: white-yellow to dark red-brown
  '#1e1317', '#33221f', '#4a322b', '#664939',   // 7..10  black-brown smoke
  '#43332e', '#57443c', '#6c574c', '#836d5f',   // 11..14 grey-brown smoke
  '#54392a', '#6f4d35', '#8c6441', '#a77d52',   // 15..18 dust
];
const STYLES = { round: [1, 1], wide: [1.22, 0.86] };
const RGB = PAL.map((h) => h && [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let lattice = null;
function vn(x, y) {   // value noise 0..1 from a table: a few million dots are asked for while baking
  if (!lattice) { const r = rng(4099); lattice = new Float32Array(65536); for (let i = 0; i < 65536; i++) lattice[i] = r(); }
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const i = (yi & 255) << 8, j = ((yi + 1) & 255) << 8, p = xi & 255, q = (xi + 1) & 255;
  const a = lattice[i | p], b = lattice[i | q], c = lattice[j | p], d = lattice[j | q];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const TURN = 256;
function outlineOf(v, spike) {
  const rnd = rng(911 + v * 37), list = [], n = 9 + v, turn = rnd() * 6.283;
  for (let i = 0; i < n; i++) {
    const a = turn + (i + (rnd() - 0.5) * 0.7) / n * 6.283;
    const up = Math.max(0, -Math.sin(a));
    list.push([a, (i % 2 ? 0.14 + rnd() * 0.14 : 0.3 + rnd() * 0.22) * (1 + 0.45 * up), 0.2 + rnd() * 0.22]);
  }
  const t = new Float32Array(TURN);
  for (let k = 0; k < TURN; k++) {
    const a = k / TURN * 6.283;
    let m = 0;
    for (const s of list) {
      const d = Math.abs(Math.atan2(Math.sin(a - s[0]), Math.cos(a - s[0])));
      if (d < s[2]) m = Math.max(m, s[1] * Math.pow(1 - d / s[2], 1.25));
    }
    t[k] = 0.66 + m * spike + (vn(k / 5 + v * 17, 3.7) - 0.5) * 0.09;
  }
  return t;
}

function develop(b, w, h, mx, my, alpha) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (b[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const img = document.createElement('canvas'); img.width = cw; img.height = ch;
  const g = img.getContext('2d'), im = g.createImageData(cw, ch), d = im.data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const k = b[(y + y0) * w + x + x0];
    if (!k) continue;
    const c = RGB[k], j = (y * cw + x) * 4;
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = alpha;
  }
  g.putImageData(im, 0, 0);
  return { img, ox: mx - x0, oy: my - y0 };
}

function tidy(b, w, h) {   // no dot left hanging by itself
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (b[i] && !!b[i - 1] + !!b[i + 1] + !!b[i - w] + !!b[i + w] < 2) b[i] = 0;
    }
  }
}

function paintFlash(R, v, wd, tl) {
  const w = Math.ceil(R * 2.8 * wd), h = Math.ceil(R * 2.8), cx = w >> 1, cy = h >> 1, b = new Uint8Array(w * h), rnd = rng(77 + v * 13);
  const set = (x, y, k) => { if (x >= 0 && y >= 0 && x < w && y < h && (!b[y * w + x] || b[y * w + x] > k)) b[y * w + x] = k; };
  const n = 13 + v * 2, turn = rnd() * 6.283;
  for (let i = 0; i < n; i++) {
    const a = turn + (i + (rnd() - 0.5) * 0.8) / n * 6.283, len = R * (i % 3 === 0 ? 0.95 + rnd() * 0.3 : 0.45 + rnd() * 0.35), dx = Math.cos(a), dy = Math.sin(a);
    for (let s = R * 0.12; s < len; s += 0.7) {
      const u = s / len, x = Math.round(cx + dx * s * wd), y = Math.round(cy + dy * s * tl), k = u < 0.42 ? 1 : u < 0.72 ? 2 : 3;
      set(x, y, k); set(x + 1, y, k);
      if (u < 0.5) { set(x, y + 1, k); set(x + 1, y + 1, k); }
      if (u < 0.22) { set(x - 1, y, k); set(x, y - 1, k); }
    }
  }
  const edge = outlineOf(v, 0.8), core = R * 0.36;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / wd, dy = (y - cy) / tl, d = Math.hypot(dx, dy);
    if (d > core * 1.4) continue;
    const e = core * edge[((Math.atan2(dy, dx) / 6.283 * TURN) + TURN) % TURN | 0];
    if (d < e) set(x, y, d < e * 0.72 ? 1 : 2);
  }
  return develop(b, w, h, cx, cy, 255);
}

function paintBody(R, v, f, wd, tl) {
  const w = Math.ceil(R * 3.2 * wd), h = Math.ceil(R * 3.1), cx = w >> 1, cy = Math.round(R * 2.05), b = new Uint8Array(w * h), depth = new Float32Array(w * h);
  const g = GROW[f], edge = outlineOf(v, SPIKE[f]), mid = cy - RISE[f] * R, flow = f * R * 0.055;
  const ox = v * 71.3, oy = v * 37.7;
  const warp = R * 0.2, ws = R * 0.22, hs = R * 0.15, gs = R * 0.065, ks = R * 0.19, cs = R * 0.17, os = R * 0.27;
  const reach = g * R * 1.45, smoke = [], glow = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let dx = x - cx, dy = y - mid;
    if (dx > reach * wd || dx < -reach * wd || dy > reach || dy < -reach) continue;
    if (y > cy + R * 0.34 && y > cy + R * (0.34 + 0.16 * vn(x / 7 + ox, f * 0.3))) continue;   // it sits on the ground with a torn foot, not a ruled one
    const nx = x, ny = y + flow;   // the grain climbs from frame to frame
    const wx = (vn(nx / ws + ox, ny / ws + oy) - 0.5) * warp + (vn(nx / gs + oy, ny / gs + ox) - 0.5) * warp * 0.28;
    const wy = (vn(nx / ws + ox + 31, ny / ws + oy + 17) - 0.5) * warp + (vn(nx / gs + oy + 9, ny / gs + ox + 5) - 0.5) * warp * 0.28;
    dx = (dx + wx) / wd; dy = (dy + wy) / tl;
    const sy = dy > 0 ? dy * 1.34 : dy * 0.96, r = Math.sqrt(dx * dx + sy * sy);
    if (r > reach) continue;
    let a = Math.atan2(sy, dx);
    a += 0.5 * Math.max(0, r / (g * R) - 0.55) * Math.cos(a);   // the tips curl upwards
    const e = g * R * edge[((a / 6.283 * TURN) % TURN + TURN) % TURN | 0];
    if (r >= e) continue;
    const d = 1 - r / e, i = y * w + x;
    if (HOLE[f] > 0 && vn(nx / os + oy + 53, ny / os + ox) * 0.74 + vn(nx / gs + ox + 19, ny / gs + oy) * 0.26 < HOLE[f] * (0.66 + 0.36 * d)) continue;
    depth[i] = d;
    const core = Math.max(0, 1 - Math.hypot(dx, dy - 0.2 * R) / (0.85 * g * R));
    let heat = core * 0.62 + d * 0.3 + (vn(nx / (hs * 0.8) + ox + 7, ny / (hs * 2.2) + oy) - 0.5) * 0.8 + (vn(nx / gs + 3, ny / gs + ox) - 0.5) * 0.2 - COOL[f];
    heat += Math.max(0, core - 0.42) * (f <= 2 ? 1.1 : f <= 4 ? 0.8 : f <= 6 ? 0.4 : 0);   // every set has its white-yellow heart
    heat += ((x >> 1) + (y >> 1)) & 1 ? 0.025 : -0.025;   // two tones meet in staggered little squares, not along a clean line
    let k = heat > 0.86 ? 1 : heat > 0.66 ? 2 : heat > 0.46 ? 3 : heat > 0.29 ? 4 : heat > 0.15 ? 5 : heat > 0.04 ? 6 : 0;
    if (k >= 3 && f >= 3 && Math.abs(vn(nx / cs + ox + 101, ny / (cs * 1.7) + oy) - 0.5) < 0.03 && vn(nx / (cs * 0.6) + oy + 5, ny / (cs * 0.8) + ox) > 0.6) k = k >= 5 ? 6 : k + 2;   // short deep-red cracks running upwards: black ones read as dirt in the bright part
    if (!k || (f <= 8 && k === 6 && heat <= 0.04)) {   // smoke: its tones are laid on in a second pass, once the shape is known
      const u1 = nx + wx * 1.7, v1 = ny + wy * 1.7;
      const tone = (vn(u1 / (R * 0.3) + ox + 61, v1 / (R * 0.22) + oy) - 0.5) * 0.85 + (vn(u1 / (R * 0.12) + oy, v1 / (R * 0.09) + ox + 13) - 0.5) * 0.45;
      smoke.push(i, 0.46 + tone - dy / (g * R) * 0.26 - dx / (g * R) * 0.1 + (((x >> 1) + (y >> 1)) & 1 ? 0.045 : -0.045));
      glow[i] = heat > -0.16 && dy > -0.1 * R && tone < -0.12 ? 1 : 0;   // the fire still lights it from below
      k = 7;
    }
    b[i] = k;
  }
  if (f >= 5) {   // notches open between what will be the strands, while the fire is still in the middle
    const S = strandField(R, v, f === 5 ? 0 : 0.07, f === 5 ? 2.1 : 1.6, w, h, cx, mid, wd, tl), s = R * 0.16;
    for (let j = 0; j < smoke.length; j += 2) { const i = smoke[j]; if (S[i] + (vn(i % w / s + ox, ((i / w) | 0) / s) - 0.5) * 0.6 < 0.06) b[i] = 0; }
  }
  tidy(b, w, h);
  const near = Math.max(3, Math.round(R * 0.07)), open = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !b[y * w + x];
  for (let j = 0; j < smoke.length; j += 2) {
    const i = smoke[j];
    if (!b[i]) continue;
    const x = i % w, y = (i / w) | 0;
    let light = smoke[j + 1];
    if (open(x - near, y - near)) light += 0.3; else if (open(x - near * 2, y - near * 2)) light += 0.12;
    if (open(x + near, y + near)) light -= 0.2;
    b[i] += light > 0.72 ? 3 : light > 0.52 ? 2 : light > 0.28 ? 1 : 0;
    if (glow[i] && b[i] <= 8) b[i] = 6;
  }
  const rim = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, k = b[i];
    if (!k || k >= 7 || (b[i - 1] && b[i + 1] && b[i - w] && b[i + w])) continue;
    if (vn(x / 4 + ox, y / 4 + oy + f) < 0.52) continue;
    rim.push(i, k <= 2 ? (f < 3 ? 3 : 4) : k <= 4 ? 5 : 6);
  }
  for (let j = 0; j < rim.length; j += 2) b[rim[j]] = rim[j + 1];
  clean(b, w);
  return develop(b, w, h, cx, cy, VEIL[f]);
}

function clean(b, w) {
  const seen = new Uint8Array(b.length);
  for (let s = w; s < b.length - w; s++) {
    if (seen[s] || b[s] < 6) continue;
    const spot = [s];
    let edge = 0, fire = 0, round = 0;
    seen[s] = 1;
    for (let j = 0; j < spot.length; j++) for (const i of [spot[j] - 1, spot[j] + 1, spot[j] - w, spot[j] + w]) {
      const k = b[i];
      if (k >= 6) { if (!seen[i]) { seen[i] = 1; spot.push(i); } continue; }
      edge++;
      if (k) { fire++; round = Math.max(round, k); }   // bare air beside it: part of the cloud's edge
    }
    if (fire > edge * 0.8 && spot.length <= 120) for (const i of spot) b[i] = round;
  }
}

function strandsOf(v) {
  const rnd = rng(523 + v * 41), list = [], n = v === 1 ? 6 : 5;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 1.1 + (i + 0.5 + (rnd() - 0.5) * 0.45) / n * Math.PI * 1.2;
    const len = 0.6 + rnd() * 0.3 + Math.max(0, -Math.sin(a)) * 0.16;
    list.push({ a, len, w: 0.19 + rnd() * 0.07, sway: (rnd() < 0.5 ? -1 : 1) * (0.08 + rnd() * 0.1), phase: rnd() * 6.283, curl: Math.cos(a) > 0 ? -1 : 1 });
  }
  return list;
}

function strandField(R, v, u, wide, w, h, cx, mid, wd, tl) {
  const F = new Float32Array(w * h);
  for (const s of strandsOf(v)) {
    const r0 = R * (0.04 + 0.52 * u), r1 = R * (s.len + 0.42 * u), steps = Math.ceil((r1 - r0) / 3) + 6;
    for (let k = 0; k <= steps; k++) {
      const q = k / steps, a = s.a + s.curl * 0.55 * q * q * (0.4 + u), r = r0 + (r1 - r0) * q, off = s.sway * R * Math.sin(q * 5 + s.phase + u * 2.5) * q;
      const px = cx + (Math.cos(a) * r - Math.sin(a) * off) * wd, py = mid + (Math.sin(a) * r * 0.82 + Math.cos(a) * off) * tl - R * 0.26 * q * q * u;
      const rad = R * s.w * wide * (1 - 0.45 * u) * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, q * 0.8 + 0.14)));
      for (let y = Math.max(0, Math.floor(py - rad)); y <= Math.min(h - 1, Math.ceil(py + rad)); y++) for (let x = Math.max(0, Math.floor(px - rad)); x <= Math.min(w - 1, Math.ceil(px + rad)); x++) {
        const t = 1 - Math.hypot(x - px, y - py) / rad;
        if (t > F[y * w + x]) F[y * w + x] = t;
      }
    }
  }
  return F;
}

function paintSmoke(R, v, f, wd, tl) {
  const big = wd > 1;   // the wide one (a fuel drum) is so big that it comes apart from the start, or it hangs as one dark mass
  const w = Math.ceil(R * 3.2 * wd), h = Math.ceil(R * 3.1), cx = w >> 1, cy = Math.round(R * 2.05), b = new Uint8Array(w * h);
  const u = (f - 6) / (FRAMES - 7), mid = cy - RISE[f] * R, F = strandField(R, v, u, big ? 0.8 : 1, w, h, cx, mid, wd, tl);
  const core = big ? 0 : f === 7 ? 0.5 : f === 8 ? 0.3 : 0;   // what is left of the middle for a moment
  const ox = v * 71.3, oy = v * 37.7, warp = R * 0.3, ws = R * 0.24, gs = R * 0.07, os = R * 0.17, near = Math.max(3, Math.round(R * 0.06));
  const ramp = f <= 7 ? [8, 9, 10, 13] : f <= 9 ? [9, 11, 12, 13] : [11, 11, 12, 13];
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : F[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y > cy + R * 0.34 && y > cy + R * (0.34 + 0.16 * vn(x / 7 + ox, f * 0.3))) continue;
    const nx = x, ny = y + f * R * 0.05;   // the grain climbs
    const X = Math.round(x + (vn(nx / ws + ox, ny / ws + oy) - 0.5) * warp + (vn(nx / gs + oy, ny / gs + ox) - 0.5) * warp * 0.3);
    const Y = Math.round(y + (vn(nx / ws + ox + 31, ny / ws + oy + 17) - 0.5) * warp + (vn(nx / gs + oy + 9, ny / gs + ox + 5) - 0.5) * warp * 0.3);
    let t = at(X, Y);
    if (core) t = Math.max(t, 0.9 - Math.hypot((X - cx) / wd, (Y - mid) / tl * 1.2) / (core * R));
    if (t <= 0) continue;
    const solid = t + (vn(nx / gs + ox + 19, ny / gs + oy) - 0.5) * 0.34, sq = ((x >> 1) + (y >> 1)) & 1;
    if (solid < 0.04 + 0.1 * u) continue;
    if (sq && solid < 0.2 + 0.2 * u) continue;   // the edge goes thin first: every other little square
    if (vn(nx / os + oy + 53, ny / os + ox) * 0.75 + vn(nx / gs + ox + 3, ny / gs + oy) * 0.25 < (u - (big ? -0.08 : 0.08)) * 0.5) continue;   // holes
    const tone = (vn(nx / (R * 0.2) + ox + 61, ny / (R * 0.15) + oy) - 0.5) * 0.7;
    const light = 0.46 + (t - at(X - near, Y - near)) * 0.9 - (t - at(X + near, Y + near)) * 0.6 + tone - (y - mid) / R * 0.14 + (sq ? 0.05 : -0.05);
    let k = ramp[light > 0.74 ? 3 : light > 0.54 ? 2 : light > 0.3 ? 1 : 0];
    if (f <= 8 && sq && solid > 0.45 && y > mid && vn(nx / (R * 0.09) + oy + 71, ny / (R * 0.2) + ox) < (f === 7 ? 0.3 : 0.22)) k = f === 7 ? 5 : 6;   // the last glow, deep inside only
    b[y * w + x] = k;
  }
  tidy(b, w, h);
  return develop(b, w, h, cx, cy, VEIL[f]);
}

function paintDust(R, v, f) {
  const w = Math.ceil(R * 3.4), h = Math.ceil(R * 0.5), cx = w >> 1, base = h - 2, b = new Uint8Array(w * h);
  const u = (f - 2) / (FRAMES - 3), out = 1 - (1 - u) * (1 - u), half = R * (0.55 + 1.05 * out), tall = R * 0.2 * (1 - 0.55 * u);
  const open = Math.max(0, u - 0.3) * 0.95, s = R * 0.12, ox = v * 19.1;
  for (let x = 0; x < w; x++) {
    const q = Math.abs(x - cx) / half;
    if (q >= 1) continue;
    const top = tall * (0.25 + 1.2 * vn((x - cx) * (1 - 0.4 * out) / s + ox, v + 0.5) * (0.45 + q) + 0.9 * (vn(x / 2.5 + ox, f * 0.7) - 0.5)) * Math.sqrt(1 - q * q);
    const foot = base + 1 - Math.round(Math.max(0, vn(x / 9 + ox + 3, f * 0.5) - 0.35) * 8);
    for (let y = Math.max(0, Math.round(base - top)); y <= foot; y++) {
      const up = (base - y) / Math.max(1, top);
      if (up > 0.55 && (((x >> 1) + (y >> 1) + f) & 1)) continue;   // the top is thin air: every other little square
      if (vn(x / (s * 0.7) + ox + 41, (y + f * 2) / (s * 0.4)) < 0.12 + open * (1.25 - q * 0.4)) continue;
      b[y * w + x] = up < 0.2 ? 15 : vn(x / 5 + ox, y / 3 + f * 0.6) > 0.6 ? 17 : 16;
    }
    if (vn(x * 1.7 + ox, f * 3.1) > 0.8) {
      const y = Math.round(base - top - 2 - vn(x * 0.9, f + ox) * tall * 0.9);
      if (y > 1 && x + 1 < w) { b[y * w + x] = b[y * w + x + 1] = b[(y - 1) * w + x] = b[(y - 1) * w + x + 1] = 16; }
    }
  }
  tidy(b, w, h);
  return develop(b, w, h, cx, base, f >= 11 ? 170 : f >= 8 ? 215 : 255);
}

function paintSpout(R, v, f) {
  const w = Math.ceil(R * 2.8), h = Math.ceil(R * 2.6), cx = w >> 1, base = h - 3, b = new Uint8Array(w * h), rnd = rng(211 + v * 29);
  const u = (f - 1) / (FRAMES - 2), t = 0.17 + u, ox = v * 23.7;
  const set = (x, y, k) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) b[y * w + x] = k; };
  const clod = (x, y, n, tone) => {   // a lump of earth: corners knocked off, lit on top, dark underneath
    for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) {
      if (n > 3 && (dx === 0 || dx === n - 1) && (dy === 0 || dy === n - 1)) continue;
      set(x + dx - (n >> 1), y + dy - (n >> 1), dy === 0 ? tone + 1 : dy >= n - 1 || dx === n - 1 ? 9 : tone);
    }
  };
  const up = 1 - Math.pow(1 - Math.min(1, (u + 0.08) / 0.4), 2), tall = R * 0.75 * up * (1 - Math.max(0, u - 0.4));
  if (u < 0.62) for (let s = 0; s < tall; s++) {
    const q = s / tall, mid = cx + (vn(s / (R * 0.2) + ox, f * 0.3) - 0.5) * R * 0.2;
    const half = R * (0.52 - 0.32 * q) * (0.6 + 0.8 * vn(s / 9 + ox, f * 0.4));
    for (let x = Math.ceil(mid - half); x <= mid + half; x++) {
      const clump = vn((x - mid) / 9 + ox, (s - f * R * 0.14) / 11);
      if (clump < 0.14 + u * 0.8 + q * q * 0.4) continue;
      set(x, base - s, clump > 0.74 ? 16 : vn(x / 4 + ox, (s - f * R * 0.14) / 4) < 0.45 ? 9 : 15);
    }
  }
  for (let n = 0; n < 64; n++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.25, sp = R * (2.2 + rnd() * 2.4), big = rnd(), from = (rnd() - 0.5) * R * 0.45;
    const vx = Math.cos(a) * sp * 0.8, vy = Math.sin(a) * sp, g = R * 5.4, land = -2 * vy / g;
    const size = 3 + (big > 0.86 ? 7 : big > 0.6 ? 4 : big > 0.3 ? 2 : 0), tone = big > 0.5 ? 16 : 17;
    if (u > 0.6 + rnd() * 0.5) continue;
    if (t >= land) { clod(cx + from + vx * land, base - (size >> 1), Math.max(2, size - 1), tone); continue; }
    for (let k = 3; k >= 0; k--) {   // the grit it trails
      const s = t - k * 0.035;
      if (s <= 0) continue;
      const x = cx + from + vx * s, y = base + vy * s + g / 2 * s * s;
      if (y > base) continue;
      if (!k) clod(x, y, size, tone); else if (size > 3 && u < 0.5) clod(x, y, Math.max(2, size - k - 2), 16);
    }
  }
  tidy(b, w, h);
  return develop(b, w, h, cx, base, f >= 11 ? 170 : f >= 9 ? 215 : 255);
}

const PIECES = [
  [[-4, -1], [1, -4], [4, 0], [-1, 2]],
  [[-4, -2], [3, -2], [1, 0], [4, 3], [-2, 2]],
  [[-5, 0], [4, -2], [5, 0], [-3, 2]],
];
export const SHAPES = PIECES.length, TURNS = 4;
function paintBit(shape, turn, hot) {
  const w = 20, h = 20, b = new Uint8Array(w * h), a = turn * Math.PI / TURNS, ca = Math.cos(a), sa = Math.sin(a);
  const pts = PIECES[shape].map((p) => [10 + (p[0] * ca - p[1] * sa) * 1.4, 10 + (p[0] * sa + p[1] * ca) * 1.4]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const p = pts[i], q = pts[j];
      if ((p[1] > y + 0.5) !== (q[1] > y + 0.5) && x + 0.5 < (q[0] - p[0]) * (y + 0.5 - p[1]) / (q[1] - p[1]) + p[0]) inside = !inside;
    }
    if (inside) b[y * w + x] = 9;
  }
  tidy(b, w, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!b[i]) continue;
    if (!b[i - w]) b[i] = hot ? 3 : 13;
    else if (!b[i + w] || !b[i + 1]) b[i] = hot ? 5 : 7;
  }
  return develop(b, w, h, 10, 10, 255);
}
export const bitFrame = (shape, turn, hot) => baked('bit|' + shape + '|' + turn + '|' + (hot ? 1 : 0), () => paintBit(shape, turn, hot));

export const bodyFrame = (R, v, f, style = 'round') => baked('blast|' + style + '|' + R + '|' + v + '|' + f, () => {
  const [wd, tl] = STYLES[style];
  return !f ? paintFlash(R, v, wd, tl) : f < 7 ? paintBody(R, v, f, wd, tl) : paintSmoke(R, v, f, wd, tl);
});
export const spoutFrame = (R, v, f) => !f ? null : baked('spout|' + R + '|' + v + '|' + f, () => paintSpout(R, v, f));
export const dustFrame = (R, v, f) => f < 2 ? null : baked('dust|' + R + '|' + v + '|' + f, () => paintDust(R, v, f));
