import { treeSprite } from './hd3dwarm.js?v=0.21';
import { drawDustCloud, dustSize } from './dustpic.js?v=0.21';
import { drawCloudFx } from './skyclouds.js?v=0.21';
import { crispSky } from './zoneaccent.js?v=0.21';
import { loadPic, loadData } from './load.js?v=0.21';
import { SIDE as SW, setSideTrack, trackRange } from './sidetrack.js';

const W = 1280, H = 720;
let ctx = null, D = null, B = null;
let CACHE_MAX = 96;

const C = { railY: 520, stageBot: 640, cx: 640, f: 900, joint: 240, sleeper: 46 };
const V = { hz: 410, sqx: 2.0, turnK: 1.0 };
const DARK = [16, 16, 18];
let HAZE = [150, 140, 128], PHAZE = [110, 104, 98];
const st = {
  cacheN: 0, DC: 0, props: 0, t: 0, V: 0, prevV: 0, base: 380, lag: 0,
  carDy: 0, carVy: 0, hist: [], axleJ: [], wakeAcc: 0, flat: false,
  dip: [0, 0, 0, 0], sparkT: 1, jointCb: null, wheelsX: [],   // v0.7.5: per-wheel seam dip timers, spark timer, seam-sound hook
};
const sparks = [];

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const rgb = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

const D0 = () => C.railY - V.hz;
export function sAt(y) {
  if (y <= C.railY) return (y - V.hz) / D0();
  if (y <= C.stageBot) return 1 + 0.4 * (y - C.railY) / (C.stageBot - C.railY);
  return 1.4 + (y - C.stageBot) / D0();
}
export function yAt(s) {
  if (s <= 1) return V.hz + s * D0();
  if (s <= 1.4) return C.railY + (s - 1) / 0.4 * (C.stageBot - C.railY);
  return C.stageBot + (s - 1.4) * D0();
}
const squashAt = (y) => clamp(V.sqx * Math.sin(Math.atan((y - V.hz) / C.f)), 0.02, 0.75);
const yawAt = (sx) => -Math.atan((sx - C.cx) / C.f) * V.turnK;

function pickKind(L, h) { let t = h * L.wsum; for (const [k, wgt] of L.kinds) { if (t < wgt) return k; t -= wgt; } return L.kinds[0][0]; }
function mips(c) {
  const out = [c];
  for (let k = 1; k <= 3; k++) { const w = c.width >> k, o = mk(w, c.height), ox = o.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, 0, c.width, c.height, 0, 0, w, c.height); out.push(o); }
  return out;
}
const SMIN = [0.7, 0.35, 0.18, 0.05];
function wideMips(c) {
  return mips(c).map((m, k) => {
    const n = Math.ceil(1280 / (SMIN[k] * 1024)) + 1, o = mk(m.width * n, m.height), ox = o.getContext('2d');
    for (let i = 0; i < n; i++) ox.drawImage(m, i * m.width, 0);
    o.tile = m.width; return o;
  });
}
const PAL = [null,
  [112, 108, 102], [88, 85, 82], [34, 32, 36], [130, 80, 54], [94, 60, 44], // 1 concrete 2 concrete dk 3 window 4 rust 5 rust dk
  [64, 64, 70], [112, 114, 122], [106, 84, 64], [76, 60, 48], [120, 114, 108], // 6 metal dk 7 metal 8 wood 9 wood dk 10 rock
  [88, 84, 82], [96, 88, 82], [104, 168, 70], [232, 74, 52], [240, 176, 64],  // 11 rock dk 12 bark 13 sprout 14 lamp red 15 lamp amber
  [198, 192, 180], [122, 106, 92], [146, 128, 92], [58, 64, 74], [36, 34, 36], // 16 white 17 tank 18 dry grass 19 glass 20 rubber
  [86, 96, 110], [132, 74, 64], [148, 204, 96], [70, 58, 50],                   // 21 faded blue 22 faded red 23 sprout lt 24 soil
];
const EMIT = new Set([14, 15]);

class Vox {
  constructor(w, d, h) { this.w = w | 0; this.d = d | 0; this.h = h | 0; this.v = new Uint8Array(this.w * this.d * this.h); }
  get(x, y, z) { if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.d || z >= this.h) return 0; return this.v[(z * this.d + y) * this.w + x]; }
  set(x, y, z, c) { x |= 0; y |= 0; z |= 0; if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.d || z >= this.h) return; this.v[(z * this.d + y) * this.w + x] = c; }
  paintIf(x, y, z, c) { if (this.get(x, y, z)) this.set(x, y, z, c); }
  box(x0, y0, z0, x1, y1, z1, c) { for (let z = z0 | 0; z < z1; z++) for (let y = y0 | 0; y < y1; y++) for (let x = x0 | 0; x < x1; x++) this.set(x, y, z, c); }
  ball(px, py, pz, r, c) { const r0 = Math.floor(r / 2), r1 = Math.ceil(r / 2); const x = Math.round(px), y = Math.round(py), z = Math.round(pz); this.box(x - r0, y - r0, z - r0, x + r1, y + r1, z + r1, c); }
  line(a, b, r, c) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))) * 2 + 1;
    for (let i = 0; i <= n; i++) { const t = i / n; this.ball(a[0] + dx * t, a[1] + dy * t, a[2] + dz * t, r, c); }
  }
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

const GEN = {
  building(r, sc) {
    const w = Math.max(12, Math.round((110 + r() * 80) * sc)), d = Math.max(6, Math.round((44 + r() * 30) * sc)), h = Math.max(16, Math.round((120 + r() * 120) * sc));
    const v = new Vox(w, d, h); const base = r() < 0.5 ? 1 : 2, alt = base === 1 ? 2 : 1;
    v.box(0, 0, 0, w, d, h, base);
    const fl = Math.max(5, Math.round(30 * sc));
    for (let z = fl; z < h; z += fl) for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) if (x === 0 || y === 0 || x === w - 1 || y === d - 1) v.paintIf(x, y, z, alt);
    const ww = Math.max(2, Math.round(11 * sc)), wh = Math.max(2, Math.round(13 * sc)), gap = Math.max(ww + 2, Math.round(24 * sc));
    for (let z0 = Math.round(fl * 0.3); z0 + wh < h; z0 += fl) {
      for (let x0 = Math.round(gap * 0.4); x0 + ww < w - 1; x0 += gap) {
        for (let z = z0; z < z0 + wh; z++) for (let x = x0; x < x0 + ww; x++) { v.set(x, d - 1, z, 0); v.set(x, d - 2, z, 3); v.set(x, 0, z, 0); v.set(x, 1, z, 3); }
        if (r() < 0.25) for (let z = Math.max(0, z0 - Math.round(8 * sc) - 2); z < z0; z++) v.paintIf(x0 + (ww >> 1), d - 1, z, 4);
      }
      for (let y0 = Math.round(gap * 0.4); y0 + ww < d - 1; y0 += gap) for (let z = z0; z < z0 + wh; z++) for (let y = y0; y < y0 + ww; y++) { v.set(0, y, z, 0); v.set(1, y, z, 3); v.set(w - 1, y, z, 0); v.set(w - 2, y, z, 3); }
    }
    const amp = h * (0.15 + r() * 0.3), side = r() < 0.5, ph = r() * 6.28;
    for (let x = 0; x < w; x++) {
      const t = side ? x / w : 1 - x / w;
      const cut = Math.max(0, Math.round(amp * t * t + 2 * Math.sin(x * 0.7 + ph) + 1));
      for (let y = 0; y < d; y++) { const c2 = cut + (hash(x, y * 7 + w) < 0.3 ? 1 : 0); for (let z = h - c2; z < h; z++) v.set(x, y, z, 0); }
    }
    if (r() < 0.5) { const cw = Math.round(w * 0.25), x0 = side ? w - cw : 0; v.box(x0, 0, Math.round(h * 0.45), x0 + cw, Math.round(d * 0.5), h, 0); }
    return { vox: v };
  },
  tower(r, sc) {
    const R = Math.max(4, Math.round((22 + r() * 8) * sc)), legH = Math.max(10, Math.round((70 + r() * 30) * sc)), th = Math.max(6, Math.round(38 * sc)), cap = Math.max(2, Math.round(R * 0.5));
    const w = 2 * R + 3, d = w, h = legH + th + cap + 1; const v = new Vox(w, d, h);
    const L = [[2, 2], [w - 3, 2], [w - 3, d - 3], [2, d - 3]];
    for (const [x, y] of L) v.box(x - 1, y - 1, 0, x + 1, y + 1, legH, 6);
    const nb = Math.max(1, Math.round(legH / Math.max(8, 30 * sc)));
    for (let k = 0; k < nb; k++) {
      const z0 = Math.round(k * legH / nb), z1 = Math.round((k + 1) * legH / nb) - 1;
      for (let i = 0; i < 4; i++) { const a = L[i], b = L[(i + 1) % 4]; v.line([a[0], a[1], z0], [b[0], b[1], z1], 1, 6); }
    }
    const cx = (w - 1) / 2, cy = (d - 1) / 2, band = Math.max(4, Math.round(10 * sc));
    for (let z = legH; z < legH + th; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) v.set(x, y, z, (z - legH) % band === 0 ? 5 : 17);
    for (let k = 0; k <= cap; k++) { const rc = R * (1 - k / (cap + 1)); for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= rc * rc) v.set(x, y, legH + th + k, 5); }
    return { vox: v };
  },
  tree(r, sc) {
    const h = Math.max(18, Math.round((95 + r() * 70) * sc)); const span = Math.max(9, Math.round(h * 0.8)) | 1;
    const v = new Vox(span, span, h + 2); const c0 = (span - 1) / 2; const th0 = Math.max(2, Math.round(7 * sc));
    const branch = (p, dir, len, th, depth) => {
      const q = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
      v.line(p, q, th, depth === 0 || r() < 0.6 ? 12 : 9);
      if (depth >= 3 || len < 4) return;
      const nk = depth === 0 ? 3 : 2;
      for (let k = 0; k < nk; k++) {
        const az = r() * 6.283, el = 0.35 + r() * 0.6;
        let nd = [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el) * 0.8, Math.sin(el)];
        nd = norm([nd[0] * 0.7 + dir[0] * 0.3, nd[1] * 0.7 + dir[1] * 0.3, nd[2] * 0.7 + dir[2] * 0.3]);
        const t0 = depth === 0 ? 0.55 + r() * 0.45 : 1;
        const sp = [p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0, p[2] + (q[2] - p[2]) * t0];
        branch(sp, nd, len * (0.5 + r() * 0.2), Math.max(2, Math.round(th * 0.6)), depth + 1);
      }
    };
    branch([c0, c0, 0], norm([(r() - 0.5) * 0.25, (r() - 0.5) * 0.15, 1]), h * 0.55, th0, 0);
    v.box(c0 - th0, c0 - th0 * 0.6, 0, c0 + th0 + 1, c0 + th0 * 0.6 + 1, 2, 12);
    return { vox: v };
  },
  rock(r, sc) {
    const rx = Math.max(3, Math.round((10 + r() * 16) * sc)), ry = Math.max(3, Math.round((8 + r() * 10) * sc)), rz = Math.max(3, Math.round((6 + r() * 12) * sc));
    const w = 2 * rx + 1, d = 2 * ry + 1, h = rz + 1; const v = new Vox(w, d, h); const p1 = r() * 6.28, p2 = r() * 6.28;
    for (let z = 0; z < h; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
      const nx = (x - rx) / rx, ny = (y - ry) / ry, nz = z / rz, a = Math.atan2(ny, nx);
      const lim = 1 + 0.16 * Math.sin(3 * a + p1) + 0.1 * Math.sin(5 * a + p2) - 0.15 * nz * Math.sin(2 * a + p2);
      if (nx * nx + ny * ny + nz * nz < lim) v.set(x, y, z, nz > 0.55 ? 10 : 11);
    }
    return { vox: v };
  },
  pole(r, sc) {
    const h = Math.max(30, Math.round(150 * sc)), k = Math.max(5, Math.round(20 * sc));
    const w = 4, d = 2 * k + 2; const v = new Vox(w, d, h + 3);
    v.box(1, k, 0, 3, k + 2, h, 9);
    v.box(1, 0, h - 6, 3, d, h - 4, 9);
    const y0 = Math.round(k * 0.4);
    v.box(1, y0, h - 18, 3, d - y0, h - 16, 9);
    for (const yy of [0, d - 2]) v.box(1, yy, h - 4, 3, yy + 2, h - 2, AGED);
    for (const yy of [y0, d - y0 - 2]) v.box(1, yy, h - 16, 3, yy + 2, h - 14, AGED);
    wear(v, 9, 8, 0.28, 3); wear(v, 9, 5, 0.12, 11);
    return { vox: v, meta: { wires: [[-k, h - 3], [k, h - 3], [y0 - k, h - 15], [k - y0, h - 15]] } };
  },
  car(r, sc) {
    const w = Math.max(14, Math.round((96 + r() * 20) * sc)), d = Math.max(8, Math.round(42 * sc));
    const bh = Math.max(4, Math.round(18 * sc)), ch = Math.max(3, Math.round(15 * sc)), cl = Math.max(2, Math.round(5 * sc));
    const h = cl + bh + ch + 1; const v = new Vox(w, d, h); const col = r() < 0.5 ? 21 : 22;
    v.box(0, 0, cl, w, d, cl + bh, col);
    const c0 = Math.round(w * 0.25), c1 = Math.round(w * 0.72);
    v.box(c0, 1, cl + bh, c1, d - 1, cl + bh + ch, col);
    for (let z = cl + bh + 1; z < cl + bh + ch - 1; z++) {
      for (let x = c0 + 1; x < c1 - 1; x++) { v.set(x, d - 2, z, 19); v.set(x, 1, z, 19); }
      for (let y = 2; y < d - 2; y++) { v.set(c0, y, z, 19); v.set(c1 - 1, y, z, 19); }
    }
    const wr = Math.max(2, Math.round(7 * sc));
    for (const wx of [Math.round(w * 0.18), Math.round(w * 0.82)]) for (const wy of [0, d - 2]) {
      if (r() < 0.2) continue;
      for (let x = wx - wr; x <= wx + wr; x++) for (let z = 0; z <= 2 * wr; z++) if ((x - wx) ** 2 + (z - wr) ** 2 <= wr * wr) { v.set(x, wy, z, 20); v.set(x, wy + 1, z, 20); }
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * w | 0, z = cl + (r() * (bh + ch)) | 0, y = r() < 0.5 ? d - 1 : 0, rr = 1 + (r() * 3 | 0);
      for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) if (a * a + b * b <= rr * rr) { v.paintIf(x + a, y, z + b, r() < 0.5 ? 4 : 5); v.paintIf(x + a, y === 0 ? 1 : d - 2, z + b, 5); }
    }
    for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) if (r() < 0.25) v.paintIf(x, y, cl + bh - 1, 4);
    return { vox: v };
  },
  signal(r, sc) {
    const mh = Math.max(20, Math.round((70 + r() * 20) * sc)), hw = Math.max(4, Math.round(7 * sc)), hh = Math.max(6, Math.round(14 * sc));
    const w = hw + 2, d = hw + 2; const v = new Vox(w, d, mh + hh + 2); const c = w >> 1;
    v.box(c - 2, c - 2, 0, c + 2, c + 2, 2, 2);
    v.box(c - 1, c - 1, 0, c + 1, c + 1, mh, 6);
    v.box(1, 1, mh, w - 1, d - 1, mh + hh, 6);
    v.box(0, 0, mh + hh, w, d, mh + hh + 1, 6);
    const lz = mh + hh - Math.round(hh * 0.3);
    rusty(v, 17);
    v.box(c - 1, d - 1, lz - 1, c, d, lz, r() < 0.5 ? LAMP_R : LAMP_A);
    v.box(c - 1, d - 1, lz - 2 - Math.round(hh * 0.4), c + 1, d, lz - Math.round(hh * 0.4), 3);
    return { vox: v };
  },
  km(r, sc) {
    const t = Math.max(3, Math.round(6 * sc)), h = Math.max(8, Math.round((22 + r() * 6) * sc));
    const v = new Vox(t, t, h); v.box(0, 0, 0, t, t, h, 10); v.box(0, 0, h - 2, t, t, h, 3); v.box(0, 0, 0, t, t, 2, 2);
    for (let z = Math.round(h * 0.4); z < Math.round(h * 0.75); z++) for (let x = 0; x < t; x++) if (r() < 0.4) v.set(x, t - 1, z, 3);
    return { vox: v };
  },
  sprout(r, sc) {
    const h = Math.max(10, Math.round(22 * sc)), w = Math.max(9, Math.round(16 * sc)) | 1; const v = new Vox(w, w, h); const c = w >> 1;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if ((x - c) ** 2 + (y - c) ** 2 <= c * c) v.set(x, y, 0, 24);
    v.box(c + 2, c, 0, c + 4, c + 2, h, 8);
    v.line([c, c, 1], [c - 1, c, Math.round(h * 0.6)], 2, 13);
    v.ball(c - 2, c, h * 0.55, 3, 13); v.ball(c + 1, c - 1, h * 0.68, 3, 23); v.ball(c - 1, c + 1, h * 0.42, 2, 13);
    return { vox: v };
  },
  stump(r, sc) {
    const R = Math.max(3, Math.round((6 + r() * 4) * sc)), h = Math.max(4, Math.round((8 + r() * 8) * sc)), w = 2 * R + 5; const v = new Vox(w, w, h); const c = (w - 1) / 2;
    for (let z = 0; z < h; z++) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const rz = R + (z < 2 ? 2 : 0); if ((x - c) ** 2 + (y - c) ** 2 <= rz * rz) v.set(x, y, z, 9); }
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const rr = (x - c) ** 2 + (y - c) ** 2; if (rr <= (R - 1) ** 2) v.set(x, y, h - 1, 8); if (rr <= R * R && r() < 0.15) v.set(x, y, h - 1, 0); }
    return { vox: v };
  },
  grass(r, sc) {
    const w = Math.max(8, Math.round(22 * sc)), d = Math.max(5, Math.round(12 * sc)), h = Math.max(6, Math.round((14 + r() * 10) * sc));
    const v = new Vox(w, d, h + 1); const nb = 7 + Math.floor(r() * 6);
    for (let k = 0; k < nb; k++) {
      const x0 = r() * w * 0.6 + w * 0.1, y0 = r() * (d - 2) + 1, hh = h * (0.5 + r() * 0.5), lean = (0.2 + r() * 0.4) * hh;
      v.line([x0, y0, 0], [x0 + lean, y0 + (r() - 0.5) * 2, hh], 2, r() < 0.5 ? 18 : 12);
    }
    return { vox: v };
  },
  post(r, sc) {
    const t = Math.max(2, Math.round(4 * sc)), h = Math.max(10, Math.round((34 + r() * 16) * sc));
    const v = new Vox(t + 2, t + 2, h); v.box(1, 1, 0, 1 + t, 1 + t, h, 9);
    for (const f of [0.45, 0.72]) { const z = Math.round(h * f); v.box(0, 0, z, t + 2, t + 2, z + 1, 5); }
    for (let x = 1; x < 1 + t; x++) if (r() < 0.5) v.set(x, 1 + (r() * t | 0), h - 1, 0);
    return { vox: v };
  },
};

function shadeV(v, x, y, z, c, fog, dark, sideView) {
  let col = PAL[c];
  if (EMIT.has(c)) return col;
  let f = 1;
  if (!v.get(x, y, z + 1)) f *= 1.16;
  else if (!sideView) { if (!v.get(x + 1, y, z)) f *= 1.06; if (!v.get(x - 1, y, z)) f *= 0.86; if (!v.get(x, y - 1, z)) f *= 0.92; }
  f *= 0.84 + 0.16 * Math.min(1, Math.floor(4 * z / Math.max(1, v.h - 1)) / 3);
  if (z === 0) f *= 0.76; else if (z === 1) f *= 0.88;
  col = [Math.min(255, col[0] * f), Math.min(255, col[1] * f), Math.min(255, col[2] * f)];
  if (fog) col = mix(col, PHAZE, fog);
  if (dark) col = mix(col, DARK, dark);
  return col;
}
function bake(v, fog, dark) {
  const { w, d, h } = v;
  const side = mk(w, h), sdx = side.getContext('2d'), sid = sdx.createImageData(w, h), b = sid.data;
  const put = (arr, i, c) => { arr[i] = c[0]; arr[i + 1] = c[1]; arr[i + 2] = c[2]; arr[i + 3] = 255; };
  const sx = [], sy = [], sz = [], sc = [];
  for (let z = 0; z < h; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
    const c = v.get(x, y, z); if (!c) continue;
    if (v.get(x + 1, y, z) && v.get(x - 1, y, z) && v.get(x, y + 1, z) && v.get(x, y - 1, z) && v.get(x, y, z + 1)) continue;
    const col = shadeV(v, x, y, z, c, fog, dark, false);
    sx.push(x - (w - 1) / 2); sy.push(y - (d - 1) / 2); sz.push(z); sc.push((col[0] | 0) | ((col[1] | 0) << 8) | ((col[2] | 0) << 16));
  }
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) for (let y = d - 1; y >= 0; y--) {
    const c = v.get(x, y, z); if (c) { put(b, ((h - 1 - z) * w + x) * 4, shadeV(v, x, y, z, c, fog, dark, true)); break; }
  }
  sdx.putImageData(sid, 0, 0);
  return { side, w, d, n: h, vx: Float32Array.from(sx), vy: Float32Array.from(sy), vz: Uint16Array.from(sz), vc: Uint32Array.from(sc), cache: new Map() };
}
function stackImg(m, ang, q) {
  const ak = Math.round(ang / 0.03), qk = Math.round(q * 100), key = ak * 1000 + qk;
  let c = m.cache.get(key); if (c) return c;
  if (m.cache.size >= CACHE_MAX) { st.cacheN -= m.cache.size; m.cache.clear(); }
  const a = ak * 0.03, qq = qk / 100, ce = Math.sqrt(1 - qq * qq);
  const R = Math.ceil(Math.hypot(m.w, m.d) / 2) + 2, top = m.n + Math.ceil(R * qq) + 2;
  const cw = 2 * R + 3, ch = top + Math.ceil(R * qq) + 3, cnv = mk(cw, ch), x = cnv.getContext('2d');
  const id = x.createImageData(cw, ch), px = new Uint32Array(id.data.buffer), zb = new Float32Array(cw * ch).fill(-1e9);
  const co = Math.cos(a), si = Math.sin(a), ox = R + 1, oy = top;
  for (let i = 0; i < m.vc.length; i++) {
    const X = m.vx[i], Y = m.vy[i], Z = m.vz[i], dep = X * si + Y * co;
    const sx = Math.round(ox + X * co - Y * si), sy = Math.round(oy + qq * dep - Z);
    if (sx < 0 || sy < 0 || sx >= cw || sy >= ch) continue;
    const k = sy * cw + sx, near = dep * ce + Z * qq;
    if (near > zb[k]) { zb[k] = near; px[k] = 0xff000000 | m.vc[i]; }
  }
  x.putImageData(id, 0, 0);
  c = { cv: cnv, ox, oy, a, q: qq }; m.cache.set(key, c); st.cacheN++;
  return c;
}

Object.assign(GEN, {
  dune(r, sc) {
    const w = Math.max(30, Math.round((160 + r() * 120) * sc)), d = Math.max(10, Math.round((52 + r() * 30) * sc)), h = Math.max(6, Math.round((24 + r() * 22) * sc));
    const v = new Vox(w, d, h), p1 = r() * 6.28;
    for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) {
      const nx = (x - (w - 1) / 2) / (w / 2), ny = (y - (d - 1) / 2) / (d / 2);
      const prof = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny * 0.9) * (0.8 + 0.2 * Math.sin(nx * 5 + p1));
      const hh = Math.round(prof * h);
      for (let z = 0; z < hh; z++) v.set(x, y, z, z > hh * 0.6 ? 25 : 26);
    }
    return { vox: v };
  },
  stake(r, sc) {
    const t = Math.max(2, Math.round(3 * sc)), h = Math.max(10, Math.round((28 + r() * 16) * sc));
    const v = new Vox(t + 6, t + 2, h); v.box(3, 1, 0, 3 + t, 1 + t, h, 9);
    const z = Math.round(h * 0.78); v.box(0, 1, z, t + 6, 1 + t, z + 2, 9);
    if (r() < 0.6) v.box(1, 1, h - 3, 3, 1 + t, h, 22);
    wear(v, 9, 8, 0.2, 53); wear(v, 9, 5, 0.18, 59);
    return { vox: v };
  },
  truss(r, sc) {
    const w = Math.max(40, Math.round((120 + r() * 40) * sc)), h = Math.max(24, Math.round((64 + r() * 14) * sc)), d = Math.max(4, Math.round(8 * sc));
    const v = new Vox(w, d, h), tk = Math.max(2, Math.round(3 * sc));
    v.box(0, 0, 0, w, d, tk, 31); v.box(0, 0, h - tk, w, d, h, 31);
    const bay = Math.max(10, Math.round(26 * sc));
    for (let x0 = 0; x0 < w - 1; x0 += bay) {
      v.box(x0, 0, 0, Math.min(w, x0 + tk), d, h, 32);
      const x1 = Math.min(w - 1, x0 + bay);
      v.line([x0, 0, tk], [x1, 0, h - tk], 2, 32); v.line([x0, d - 1, tk], [x1, d - 1, h - tk], 2, 32);
    }
    v.box(w - tk, 0, 0, w, d, h, 32);
    return { vox: v };
  },
  rib(r, sc) {
    const w = Math.max(5, Math.round(8 * sc)), d = Math.max(10, Math.round((46 + r() * 10) * sc)), h = Math.max(40, Math.round((150 + r() * 20) * sc));
    const v = new Vox(w, d, h); v.box(0, 0, 0, w, d, h, 33);
    v.box(0, 0, 0, w, 3, h, 34); v.box(0, d - 3, 0, w, d, h, 34);
    for (let z = Math.round(h * 0.2); z < h; z += Math.max(8, Math.round(26 * sc))) v.box(0, 0, z, w, d, z + 2, 34);
    return { vox: v };
  },
  pipe(r, sc) {
    const w = Math.max(40, Math.round((200 + r() * 80) * sc)), pr = Math.max(3, Math.round(9 * sc)), leg = Math.max(8, Math.round(34 * sc));
    const d = 2 * pr + 1, h = leg + 2 * pr + 1, v = new Vox(w, d, h), cy = pr, cz = leg + pr;
    for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) for (let z = leg; z < h; z++) if ((y - cy) ** 2 + (z - cz) ** 2 <= pr * pr) v.set(x, y, z, (x % Math.max(8, Math.round(30 * sc))) < 2 ? 7 : 35);
    for (const x0 of [Math.round(w * 0.2), Math.round(w * 0.8)]) v.box(x0, cy - 1, 0, x0 + 3, cy + 2, leg, 6);
    return { vox: v };
  },
  lamp(r, sc) {
    const h = Math.max(30, Math.round((70 + r() * 20) * sc)), w = Math.max(8, Math.round(14 * sc)), v = new Vox(w, 4, h + 4);
    v.box(0, 1, 0, 2, 3, h, 6); v.box(0, 1, h - 2, w, 3, h, 6);
    v.box(w - 4, 0, h - 5, w, 4, h - 2, 6);
    v.box(0, 0, 0, 4, 4, 2, 2);
    rusty(v, 29);
    v.box(w - 3, 1, h - 6, w - 1, 3, h - 5, LAMP_A);
    return { vox: v };
  },
  hill(r, sc) {
    const w = Math.max(40, Math.round((200 + r() * 140) * sc)), d = Math.max(12, Math.round((60 + r() * 34) * sc)), h = Math.max(10, Math.round((34 + r() * 30) * sc));
    const v = new Vox(w, d, h), p1 = r() * 6.28;
    for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) {
      const nx = (x - (w - 1) / 2) / (w / 2), ny = (y - (d - 1) / 2) / (d / 2);
      const prof = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny * 0.85) * (0.82 + 0.18 * Math.sin(nx * 4 + p1));
      const hh = Math.round(prof * h);
      for (let z = 0; z < hh; z++) v.set(x, y, z, z > hh * 0.7 ? 29 : z > hh * 0.3 ? 28 : 27);
    }
    return { vox: v };
  },
  ltree(r, sc) {
    const h = Math.max(20, Math.round((70 + r() * 40) * sc)), span = Math.max(14, Math.round(h * 0.6)) | 1;
    const v = new Vox(span, span, h + 2), c = (span - 1) / 2, th = Math.max(2, Math.round(5 * sc)), th0 = Math.round(h * 0.38);
    v.box(c - th / 2, c - th / 2, 0, c + th / 2 + 1, c + th / 2 + 1, th0, 30);
    const blobs = 5 + (r() * 3 | 0);
    for (let k = 0; k < blobs; k++) {
      const bx = c + (r() - 0.5) * span * 0.5, by = c + (r() - 0.5) * span * 0.5, bz = th0 + r() * (h - th0) * 0.8, br = Math.max(3, Math.round((6 + r() * 6) * sc));
      v.ball(bx, by, bz, br, k % 3 === 0 ? 29 : k % 3 === 1 ? 28 : 27);
    }
    return { vox: v };
  },
  sign(r, sc) {
    const bw = Math.max(8, Math.round(26 * sc)), bh = Math.max(5, Math.round(14 * sc)), h = Math.max(14, Math.round((44 + r() * 10) * sc)), v = new Vox(bw, 3, h + bh);
    for (const x0 of [2, bw - 4]) v.box(x0, 1, 0, x0 + 2, 2, h, 9);
    const board = r() < 0.5 ? OCHRE : SLATE;
    v.box(0, 0, h - 2, bw, 3, h - 2 + bh, board);
    v.box(1, 0, h - 1, bw - 1, 1, h - 3 + bh, 22);
    const pick = Math.floor(r() * 3), ink = board === OCHRE ? 5 : AGED, z0 = h - 2, mid = z0 + Math.floor(bh / 2), cx = Math.floor(bw / 2);
    const dot = (x, z, c) => { if (x > 0 && x < bw - 1 && z > z0 && z < z0 + bh - 1) v.box(x, 2, z, x + 1, 3, z + 1, c); };
    const half = Math.max(2, Math.floor(bh / 2) - 2);
    if (pick === 0) {          // an arrow
      for (let x = 4; x < bw - 3; x++) for (let z = -1; z <= 0; z++) dot(x, mid + z, ink);
      for (let k = 0; k <= half; k++) for (let j = -k - 1; j <= k; j++) { dot(3 + k, mid + j, ink); dot(4 + k, mid + j, ink); }
    } else if (pick === 1) {   // slanted stripes
      for (let x = 2; x < bw - 2; x++) for (let z = z0 + 2; z < z0 + bh - 2; z++) if ((x + z) % 7 < 3) dot(x, z, ink);
    } else {                   // a seed with its seam
      for (let x = -half - 2; x <= half + 2; x++) for (let z = -half; z <= half; z++) if ((x * x) / ((half + 2) ** 2) + (z * z) / (half * half) <= 1) dot(cx + x, mid + z, board === OCHRE ? 9 : AGED);
      for (let x = -half; x <= half; x++) dot(cx + x, mid + (x > 0 ? 0 : -1), board === OCHRE ? 8 : 9);
    }
    for (let i = 0; i < 7; i++) dot(1 + Math.floor(r() * (bw - 2)), z0 + 1 + Math.floor(r() * (bh - 2)), i % 2 ? 9 : board);   // flaked paint
    wear(v, board, 10, 0.14, 41); wear(v, board, 4, 0.1, 43); wear(v, 9, 5, 0.25, 47);
    return { vox: v };
  },
  flowers(r, sc) {   // the flower field beside the line (tree-road days)
    const w = Math.max(16, Math.round(62 * sc)) | 1, d = Math.max(7, Math.round(16 * sc)), h = Math.max(12, Math.round(36 * sc)), v = new Vox(w, d, h + 3);
    for (let k = 0; k < 22; k++) { const x = Math.floor(r() * w), y = Math.floor(r() * d), z = 2 + Math.floor(r() * h * 0.45); v.box(x, y, 0, x + 1, y + 1, z, k % 2 ? 13 : 23); }
    for (let k = 0; k < 9; k++) {
      const x = 1 + Math.floor(r() * (w - 3)), y = Math.floor(r() * (d - 2)), z = Math.round(h * (0.3 + r() * 0.7)), col = BLOOM0 + Math.floor(r() * 4);
      v.box(x, y, 0, x + 1, y + 1, z, 13); v.box(x - 1, y, z, x + 2, y + 2, z + 2, col); v.box(x, y, z + 2, x + 1, y + 2, z + 3, col);
    }
    return { vox: v };
  },
  tgreen(r, sc) {
    const h = Math.max(22, Math.round((72 + r() * 28) * sc)), w = Math.max(14, Math.round((34 + r() * 10) * sc)) | 1, v = new Vox(w, w, h), c = (w - 1) / 2;
    const tr = Math.max(2, Math.round(4 * sc)), th0 = Math.round(h * 0.34);
    v.box(c - tr / 2, c - tr / 2, 0, c + tr / 2 + 1, c + tr / 2 + 1, th0 + 2, 30);
    const tiers = 3, tz = h - th0;
    for (let t = 0; t < tiers; t++) {
      const z0 = th0 + Math.round(tz * t / tiers * 0.85), z1 = th0 + Math.round(tz * (t + 1) / tiers) + (t === tiers - 1 ? 0 : 2), half = (c - 1) * (1 - t * 0.28);
      for (let z = z0; z < Math.min(h, z1); z++) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const dx = Math.abs(x - c), dy = Math.abs(y - c);
        if (dx <= half && dy <= half && dx + dy <= half * 1.5) v.set(x, y, z, t === 0 ? 27 : t === 1 ? 28 : 29);
      }
    }
    return { vox: v };
  },
  platform(r, sc, o) {
    const w = Math.round(o.w), d = Math.max(10, Math.round(30 * sc)), h = Math.max(8, Math.round(22 * sc)), v = new Vox(w, d, h);
    v.box(0, 0, 0, w, d, h - 2, 42); v.box(0, 0, h - 2, w, d, h, 42);
    v.box(0, 0, h - 3, w, 2, h - 2, 43);
    for (let x = 6; x < w - 4; x += Math.max(10, Math.round(40 * sc))) v.box(x, 1, 0, x + 2, d - 1, h - 3, 1);
    for (let k = 0; k < 4; k++) { const x0 = Math.round(w * (0.12 + k * 0.25)); v.box(x0, d - 4, h, x0 + 2, d - 2, h + Math.round(30 * sc), 6); }
    v.box(Math.round(w * 0.12), d - 4, h + Math.round(30 * sc), Math.round(w * 0.87) + 2, d - 2, h + Math.round(32 * sc), 6);
    return { vox: v };
  },
  stsign(r, sc, o) {
    const bw = Math.round(46 * sc), bh = Math.round(26 * sc), h = Math.round(60 * sc), v = new Vox(bw, 4, h + bh + 2);
    v.box(Math.round(bw * 0.15), 1, 0, Math.round(bw * 0.15) + 3, 3, h, 6); v.box(Math.round(bw * 0.8), 1, 0, Math.round(bw * 0.8) + 3, 3, h, 6);
    v.box(0, 0, h, bw, 4, h + bh, 16);
    v.box(2, 0, h + 2, bw - 2, 1, h + bh - 2, o.col);
    v.box(0, 0, h + bh, bw, 4, h + bh + 2, 6);
    return { vox: v };
  },
});

PAL.push([150, 132, 98], [118, 102, 76], [52, 104, 62], [74, 134, 78], [104, 168, 84], [92, 66, 46], [52, 56, 64], [86, 92, 102],
  [34, 36, 42], [54, 58, 66], [96, 80, 66], [70, 120, 168], [200, 140, 60], [150, 96, 70], [190, 70, 60], [86, 170, 96], [220, 200, 120],
  [120, 116, 108], [200, 170, 60]);
const BLOOM0 = PAL.length;   // the four flower heads of the flower field
PAL.push([222, 84, 70], [242, 190, 72], [238, 228, 208], [190, 130, 206]);
const WORN0 = PAL.length, OCHRE = WORN0, SLATE = WORN0 + 1, AGED = WORN0 + 2, LAMP_R = WORN0 + 3, LAMP_A = WORN0 + 4;
PAL.push([134, 116, 88], [92, 100, 104], [152, 142, 126], [176, 88, 68], [206, 160, 94]);
EMIT.add(LAMP_R); EMIT.add(LAMP_A);
function wear(v, from, to, share, seed) {
  for (let z = 0; z < v.h; z++) for (let y = 0; y < v.d; y++) for (let x = 0; x < v.w; x++) {
    if (v.get(x, y, z) === from && hash((x >> 1) + (y >> 1) * 97 + seed, (z >> 2) + seed * 7) < share) v.set(x, y, z, to);
  }
}
const rusty = (v, seed) => { wear(v, 6, 10, 0.16, seed); wear(v, 6, 5, 0.22, seed + 1); wear(v, 6, 4, 0.07, seed + 2); };

const SLOT = { zones: {}, stacks: {}, bosses: {}, flat: {}, parts: {}, trainMeta: null, ui: {}, icons: {}, dk: {}, sky: {}, skyMeta: {}, fail: 0, count: 0 };
let LOW = false;   // v0.7.4 ?q=low: drop the far prop lanes and the front lane
export const setLow = (v) => { LOW = !!v; };
export const isLow = () => LOW;
const WAIT_MS = 60000;   // the same limit as art.js
const withTimeout = (p, ms, what) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout ' + what)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
const loadImgP = (url) => loadPic(url).then((i) => { if (!i) throw new Error('image ' + url); return i; });
const loadJsonP = (url) => loadData(url).then((j) => { if (!j) throw new Error('json ' + url); return j; });
export async function loadSlots(Dd, enabled) {
  if (!enabled || typeof fetch !== 'function') return SLOT;
  const dir = (Dd.ART && Dd.ART.dir) || 'assets/';
  let man = null;
  try { man = await withTimeout(loadJsonP(dir + 'slots.json'), WAIT_MS, 'slots'); } catch (e) { return SLOT; }   // no manifest = no art files yet
  const jobs = [];
  const tryLoad = (what, fn) => jobs.push(withTimeout(fn(), WAIT_MS, what).then(() => { SLOT.count++; }, (e) => { SLOT.fail++; console.warn('[bg25d] art slot skipped:', what, e && e.message); }));
  for (const zid of Object.keys(man.zones || {})) {
    for (const part of man.zones[zid] || []) tryLoad('zones/' + zid + '_' + part, async () => { (SLOT.zones[zid] = SLOT.zones[zid] || {})[part] = await loadImgP(dir + 'zones/' + zid + '_' + part + '.png'); });
  }
  const pair = (sub, name) => Promise.all([loadImgP(dir + sub + name + '.png'), loadJsonP(dir + sub + name + '.json')]);
  for (const name of man.stacks || []) tryLoad('stacks/' + name, async () => { const [img, meta] = await pair('stacks/', name); SLOT.stacks[name] = { img, meta }; });
  for (const name of man.flat || []) tryLoad('stacks/flat/' + name, async () => { SLOT.flat[name] = await loadImgP(dir + 'stacks/flat/' + name + '_front.png'); });
  for (const name of man.bosses || []) tryLoad('bosses/' + name, async () => { const [img, meta] = await pair('bosses/', name); SLOT.bosses[name] = { img, meta }; });
  if ((man.trainParts || []).length) tryLoad('bosses/train.json', async () => { SLOT.trainMeta = await loadJsonP(dir + 'bosses/train.json'); });
  for (const name of man.trainParts || []) tryLoad('bosses/' + name, async () => { SLOT.parts[name.replace(/^train_/, '')] = await loadImgP(dir + 'bosses/' + name + '.png'); });
  for (const name of man.ui || []) tryLoad('ui/' + name, async () => { const [img, meta] = await pair('ui/', name); SLOT.ui[name.replace(/^frame_/, '')] = { img, meta }; });
  for (const name of man.sky || []) tryLoad('sky/' + name, async () => { SLOT.sky[name] = await loadImgP(dir + 'sky/' + name + '.png'); try { SLOT.skyMeta[name] = await loadJsonP(dir + 'sky/' + name + '.json'); } catch (e) { /* the json is only a speed hint */ } });   // v0.7.7: band_high / band_cumulus / band_dust (grey), sun, moon
  for (const name of (man.icons || []).concat(man.tiles || [])) tryLoad('icons/' + name, async () => { const [img, meta] = await pair('icons/', name); SLOT.icons[name] = { img, meta }; });   // tiles: square skill / passive pictures (D.ICONS.tiles)
  await Promise.all(jobs);
  buildArtLayers();
  for (const k of Object.keys(ZN)) delete ZN[k];   // a zone built before the art arrived is rebuilt with it
  for (const k of Object.keys(LANES)) delete LANES[k];
  return SLOT;
}
export const slots = () => SLOT;
export const zoneImg = (zid, part) => (SLOT.zones[zid] && SLOT.zones[zid][part]) || null;
export const flatImg = (name) => SLOT.flat[name] || null;
export const partImg = (name) => SLOT.parts[name] || null;

function darkCopy(img, mul) {
  const c = mk(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  if (mul < 1) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,' + (1 - mul).toFixed(3) + ')'; x.fillRect(0, 0, c.width, c.height); }
  return c;
}
function tileGround(cv) {
  const TW = 1024, TH = 512, c = mk(TW, TH), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const nx = Math.max(1, Math.round(TW / cv.width)), ny = Math.max(1, Math.round(TH / cv.height)), tw = TW / nx, th = TH / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) x.drawImage(cv, 0, 0, cv.width, cv.height, Math.round(i * tw), Math.round(j * th), Math.round((i + 1) * tw) - Math.round(i * tw), Math.round((j + 1) * th) - Math.round(j * th));
  return c;
}
function buildArtLayers() {
  const AA = D && D.BG && D.BG.art; if (!AA) return;
  for (const zid of Object.keys(SLOT.zones)) {
    const mm = Object.assign({}, AA.mul, (AA.zoneMul && AA.zoneMul[zid]) || {}), z = SLOT.zones[zid], o = {};
    if (z.sky) o.sky = darkCopy(z.sky, mm.sky);
    if (z.far) o.far = darkCopy(z.far, mm.far);
    if (z.ground) o.ground = tileGround(darkCopy(z.ground, mm.ground));
    SLOT.dk[zid] = o;
  }
}
export const artOn = () => Object.keys(SLOT.dk).length > 0;
export function paintWith(c, hz, fn) { const oc = ctx, oh = V.hz; ctx = c; V.hz = hz; try { fn(); } finally { ctx = oc; V.hz = oh; } }
export const groundArt = (zid) => (SLOT.dk[zid] && SLOT.dk[zid].ground) || null;
const LANES = {};
export function propLanes(zid) {
  if (LANES[zid]) return LANES[zid];
  const cfg = D.BG.zones[zid] || D.BG.zones.home, hs = zid.length * 131 + zid.charCodeAt(0);
  const one = (L, li, seed) => buildLane(Object.assign({}, L, { fog: 0, dark: 0 }), li, seed, zid === 'warm');
  return (LANES[zid] = cfg.lanes.map((L, li) => one(L, li, 1000 + hs)).concat([one(cfg.fg, 50, 3000 + hs)]));
}
export const skyArtOn = (zid) => !!(SLOT.dk[zid] && SLOT.dk[zid].sky);
export function drawSkyArt(zid) {
  const a = SLOT.dk[zid]; if (!a || !a.sky || !ctx) return false;
  ctx.imageSmoothingEnabled = true; ctx.drawImage(crispSky(a.sky, W, Math.ceil(V.hz + 10)), 0, 0); st.DC++;
  return true;
}
const driftCache = {};
function driftSprites(zid) {
  if (driftCache[zid] !== undefined) return driftCache[zid];
  const a = SLOT.dk[zid]; if (!a || !a.sky) return (driftCache[zid] = null);
  const px = mk(1, 1), g = px.getContext('2d'); g.drawImage(a.sky, 0, Math.floor(a.sky.height * 0.45), a.sky.width, 2, 0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data, base = [d[0], d[1], d[2]];
  const SW = D.BG.drift.tileW;
  const layer = (col, seed, n, hh, ryMin, ryMax) => {
    const c = mk(SW, hh), x = c.getContext('2d'); let s = seed;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) {
      const cx = rnd() * SW, cy = hh * (0.3 + rnd() * 0.4), rw = 140 + rnd() * 240, rh = ryMin + rnd() * (ryMax - ryMin);
      for (const off of [-SW, 0, SW]) {
        x.save(); x.translate(cx + off, cy); x.scale(1, rh / rw);
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, rw);
        gr.addColorStop(0, 'rgba(' + col.map(Math.round).join(',') + ',0.9)'); gr.addColorStop(1, 'rgba(' + col.map(Math.round).join(',') + ',0)');
        x.fillStyle = gr; x.fillRect(-rw, -rw, rw * 2, rw * 2); x.restore();
      }
    }
    return c;
  };
  const dr = D.BG.drift;
  return (driftCache[zid] = {
    hi: layer(mix(base, [255, 240, 215], dr.hiMix), 11 + zid.length, dr.n, dr.h, dr.ry[0], dr.ry[1]),
    lo: layer(mix(base, [0, 0, 0], dr.loMix), 71 + zid.length, dr.n, dr.h, dr.ry[0], dr.ry[1]),
    veil: mix(base, [205, 170, 120], dr.veilMix),
  });
}
export function drawSkyDrift(zid, off, t) {
  const dr = D.BG.drift, S = driftSprites(zid); if (!S || !ctx || LOW) return false;
  ctx.imageSmoothingEnabled = true;
  const put = (img, y, sp, al) => {
    const w = img.width; let x = -((((-(off * sp + t * dr.wind * sp)) % w) + w) % w);
    ctx.globalAlpha = al; for (; x < W; x += w) ctx.drawImage(img, Math.round(x), y); st.DC++;
  };
  put(S.hi, dr.y1, dr.sp1, dr.a1); put(S.lo, dr.y2, dr.sp2, dr.a2);
  ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(0, V.hz - dr.veilH, 0, V.hz + 10), c = S.veil.map(Math.round).join(',');
  g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(1, 'rgba(' + c + ',' + dr.veilA + ')');
  ctx.fillStyle = g; ctx.fillRect(0, V.hz - dr.veilH, W, dr.veilH + 10); st.DC++;
  return true;
}
const bandCache = {};
export const skyBandsOn = () => !!(SLOT.sky.band_high || SLOT.sky.band_cumulus || SLOT.sky.band_dust);
function sunEdge(c) {   // keep the existing disc's colour, lose the two-tone ring
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const cx = c.width / 2, cy = c.height / 2, r = Math.min(cx, cy), at = (Math.floor(cy) * c.width + Math.floor(cx)) * 4, core = [d[at], d[at + 1], d[at + 2]];
  for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
    const dist = Math.hypot(Math.floor(px / 2) * 2 + 1 - cx, Math.floor(py / 2) * 2 + 1 - cy) / r;
    const u = Math.max(0, Math.min(1, (dist - 0.62) / 0.38)), a = 1 - u * u * (3 - 2 * u), i = (py * c.width + px) * 4;
    const grain = ((px >> 1) * 13 + (py >> 1) * 7) % 17 / 17;
    for (let k = 0; k < 3; k++) d[i + k] = core[k] * (1 - 0.035 * Math.min(1, dist));
    d[i + 3] = Math.min(d[i + 3], Math.floor(a * 48 + grain) / 48 * 255);
  }
  x.putImageData(img, 0, 0); return c;
}
function tintedBand(name, zid, tint, flip) {
  const key = name + '|' + zid + (flip ? '|f' : ''); if (bandCache[key]) return bandCache[key];
  const img = SLOT.sky[name]; if (!img) return null;
  const c = mk(img.width, img.height), x = c.getContext('2d');
  if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(img, 0, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in';
  if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(img, 0, 0);
  if (name === 'sun') sunEdge(c);
  return (bandCache[key] = c);
}
const highCache = {};
function highLayout(w, K) {
  const key = w + '|' + K.highGap[0] + '|' + K.highGap[1]; if (highCache[key]) return highCache[key];
  const r = rng(4411), items = []; let x = 0;
  for (let i = 0; i < K.highCopies; i++) { items.push({ x, flip: i % 2 === 1 }); x += w + K.highGap[0] + Math.round(r() * (K.highGap[1] - K.highGap[0])); }
  return (highCache[key] = { items, period: x });
}
const feathered = new WeakMap();
function feather(img, rows) {
  let c = feathered.get(img); if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, c.width, c.height).data;
  let low = c.height - 1;
  find: for (; low > 0; low--) for (let i = 0; i < c.width; i += 2) if (px[(low * c.width + i) * 4 + 3] > 12) break find;
  const top = Math.max(0, low - rows), g = x.createLinearGradient(0, top, 0, low + 1);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, top, c.width, c.height - top);
  feathered.set(img, c); return c;
}
const PUFF_CUTS = [[100, 156], [156, 358], [358, 458], [458, 612], [612, 669]];
const puffCache = {};
function puffDeal(zid, tint, rows) {
  const key = zid + '|' + tint; if (puffCache[key]) return puffCache[key];
  const list = [false, true].flatMap((flip) => PUFF_CUTS.map(([x0, x1]) => {
    const src = tintedBand('band_cumulus', zid, tint, flip), w = x1 - x0, sx = flip ? src.width - x1 : x0;
    const c = document.createElement('canvas'); c.width = w; c.height = src.height;
    c.getContext('2d').drawImage(src, sx, 0, w, src.height, 0, 0, w, src.height);
    return feather(c, w < 110 ? 14 : rows);
  }));
  const r = rng(977), items = []; let x = 0, last = -1;
  for (let i = 0; i < 16; i++) {
    let k = Math.floor(r() * 5); if (k === last) k = (k + 2) % 5; last = k;
    items.push({ x, img: list[k + (r() < 0.5 ? 5 : 0)], dy: Math.round(r() * 84) - 66 });
    x += list[k].width + 20 + Math.round(r() * 200);
  }
  return (puffCache[key] = { items, period: x });
}
export function drawSkyBands(zid, off, tint, night, K) {
  if (!ctx || LOW || !skyBandsOn()) return false;
  ctx.imageSmoothingEnabled = false;
  const oname = night ? 'moon' : 'sun', orb = tintedBand(oname, zid, K.orbTint || '#cccccc');
  const soft = K.feather ? (im) => feather(im, K.feather) : (im) => im;
  if (orb && !K.noOrb) { ctx.drawImage(orb, Math.round(W * (K.orbX || 0.78) - orb.width / 2), Math.round(V.hz * (K.orbY || 0.3) - orb.height / 2)); st.DC++; }
  const made = drawCloudFx(ctx, { W, hz: V.hz, off, sky: SLOT.dk[zid] && SLOT.dk[zid].sky, tint, lamp: K.orbTint, orbX: K.orbX, orbY: K.orbY, bandY: K.bandY, speed: Object.fromEntries(['high', 'cumulus', 'dust'].map((n) => { const m = SLOT.skyMeta['band_' + n]; return [n, m && typeof m.speed_hint === 'number' ? m.speed_hint : K[n]]; })) });
  if (made >= 0) { st.DC += made; return true; }
  for (const [name, y, fb] of [['band_high', K.bandY.high, K.high], ['band_cumulus', K.bandY.cumulus, K.cumulus], ['band_dust', K.bandY.dust, K.dust]]) {
    if (!SLOT.sky[name]) continue;
    const meta = SLOT.skyMeta[name], sp = meta && typeof meta.speed_hint === 'number' ? meta.speed_hint : fb;
    if (name === 'band_high') {
      const img = soft(tintedBand(name, zid, tint)), imf = soft(tintedBand(name, zid, tint, true)), w = img.width, L = highLayout(w, K);
      const sh = ((-off * sp) % L.period + L.period) % L.period;
      for (let rep = -1; rep <= 1; rep++) for (const it of L.items) {
        const x = Math.round(it.x - sh + rep * L.period); if (x > W || x + w < 0) continue;
        ctx.drawImage(it.flip ? imf : img, x, y); st.DC++;
      }
      continue;
    }
    if (name === 'band_cumulus' && K.puffs) {
      const L = puffDeal(zid, tint, K.feather || 30), sh = ((-off * sp) % L.period + L.period) % L.period;
      for (let rep = -1; rep <= 1; rep++) for (const it of L.items) {
        const x = Math.round(it.x - sh + rep * L.period); if (x > W || x + it.img.width < 0) continue;
        ctx.drawImage(it.img, x, y + it.dy); st.DC++;
      }
      continue;
    }
    const img = soft(tintedBand(name, zid, tint)), w = img.width; let x = -((((-off * sp) % w) + w) % w);
    for (; x < W; x += w) { ctx.drawImage(img, Math.round(x), y); st.DC++; }
  }
  return true;
}
export function drawSkyOrb(zid, night, K, alpha, cy) {
  if (!ctx || LOW || !skyBandsOn()) return false;
  const orb = tintedBand(night ? 'moon' : 'sun', zid, K.orbTint || '#cccccc'); if (!orb) return false;
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.drawImage(orb, Math.round(W * 0.78 - orb.width / 2), Math.round((cy == null ? V.hz * 0.3 : cy) - orb.height / 2)); st.DC++;
  ctx.globalAlpha = 1; return true;
}
export function drawSkyArtTo(zid, h) {
  const a = SLOT.dk[zid]; if (!a || !a.sky || !ctx) return false;
  ctx.imageSmoothingEnabled = true; ctx.drawImage(a.sky, 0, 0, a.sky.width, a.sky.height, 0, 0, W, Math.ceil(h)); st.DC++;
  return true;
}
export function drawFarArtAt(zid, off, bottomY) {
  const a = SLOT.dk[zid]; if (!a || !a.far || !ctx) return false;
  const k = (D.BG.art.farScale | 0) || 2, w = a.far.width * k, h = a.far.height * k, y = Math.round(bottomY - h);
  ctx.imageSmoothingEnabled = false;
  let x = -((((-off % w) + w) % w)); for (; x < W; x += w) { ctx.drawImage(a.far, 0, 0, a.far.width, a.far.height, Math.round(x), y, w, h); st.DC++; }
  return true;
}
const softTop = new WeakMap();
function fadeTop(img, rows) {   // hd3d view only: the far band's flat top edge melts into the sky
  let c = softTop.get(img); if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const g = x.createLinearGradient(0, 0, 0, rows);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, c.width, rows);
  softTop.set(img, c); return c;
}
export function drawFarArt(zid, off, soft) {
  const a = SLOT.dk[zid]; if (!a || !a.far || !ctx) return false;
  const src = soft ? fadeTop(a.far, soft) : a.far;
  const k = (D.BG.art.farScale | 0) || 2, w = a.far.width * k, h = a.far.height * k, y = Math.round(V.hz + D.BG.art.farDy - h);
  ctx.imageSmoothingEnabled = false;
  let x = -((((-off % w) + w) % w)); for (; x < W; x += w) { ctx.drawImage(src, 0, 0, a.far.width, a.far.height, Math.round(x), y, w, h); st.DC++; }
  return true;
}

function bakeSheet(slot, fog, dark, kk) {
  kk = kk || 1;
  const { img, meta } = slot, n0 = meta.layers | 0, w0 = meta.w | 0, h0 = meta.h | 0;
  const n = Math.max(1, Math.round(n0 * kk)), w = Math.max(1, Math.round(w0 * kk)), h = Math.max(1, Math.round(h0 * kk));
  const c = mk(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, img.width, img.height).data;
  const sx = [], sy = [], sz = [], sc = [];
  for (let z = 0; z < n; z++) for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const z0 = Math.min(n0 - 1, Math.floor((z + 0.5) / kk)), y0 = Math.min(h0 - 1, Math.floor((y + 0.5) / kk)), x0 = Math.min(w0 - 1, Math.floor((xx + 0.5) / kk));
    const k = (y0 * img.width + z0 * w0 + x0) * 4; if (px[k + 3] < 128) continue;
    let col = [px[k], px[k + 1], px[k + 2]];
    if (fog) col = mix(col, PHAZE, fog); if (dark) col = mix(col, DARK, dark);
    sx.push(xx - (w - 1) / 2); sy.push(y - (h - 1) / 2); sz.push(z); sc.push((col[0] | 0) | ((col[1] | 0) << 8) | ((col[2] | 0) << 16));
  }
  return { side: mk(1, 1), w, d: h, n, vx: Float32Array.from(sx), vy: Float32Array.from(sy), vz: Uint16Array.from(sz), vc: Uint32Array.from(sc), cache: new Map(), meta: null };
}

function bakeSlab(c, fog, dark) {
  const w = c.width, H = c.height, px = c.getContext('2d').getImageData(0, 0, w, H).data;
  const sx = [], sy = [], sz = [], sc = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4; if (px[k + 3] < 128) continue;
    let col = [px[k], px[k + 1], px[k + 2]];
    if (fog) col = mix(col, PHAZE, fog); if (dark) col = mix(col, DARK, dark);
    for (const d of [-0.5, 0.5]) { sx.push(x - (w - 1) / 2); sy.push(d); sz.push(H - 1 - y); sc.push((col[0] | 0) | ((col[1] | 0) << 8) | ((col[2] | 0) << 16)); }
  }
  return { side: mk(1, 1), w, d: 2, n: H, vx: Float32Array.from(sx), vy: Float32Array.from(sy), vz: Uint16Array.from(sz), vc: Uint32Array.from(sc), cache: new Map(), meta: null };
}
function bakeFlat(img, fog, dark, kk) {
  const c = mk(Math.round(img.width * kk), Math.round(img.height * kk)), x = c.getContext('2d');
  x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, c.width, c.height);
  return bakeSlab(c, fog, dark);
}

const VTREE = { oak: [118, 1.2], poplar: [156, 0.4], fruit: [82, 1.1], bush: [34, 2.2], sapling: [62, 0.7] };
function bakeTree(sp, sc, seed, fog, dark) {
  const [h0, wk] = VTREE[sp], h = Math.max(14, Math.round(h0 * sc)), w = Math.max(10, Math.round(h * wk)) + 8, H = h + Math.round(h * 0.16) + 6;
  return bakeSlab(treeSprite(sp, w, H, h, seed), fog, dark);
}

function makeGroundTex(g, line) {
  const TW = 1024, TH = 512, c = mk(TW, TH), x = c.getContext('2d'), id = x.createImageData(TW, TH), d = id.data, r = rng(11);
  const K = (k) => [Math.min(255, g[0] * k), Math.min(255, g[1] * k), Math.min(255, g[2] * k)];
  const tones = [K(0.68), K(0.84), K(1), K(1.18)];
  const mkG = (nx, ny) => { const a = new Float32Array(nx * ny); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const gx = 32, gy = 16, hx = 128, hy = 64, G1 = mkG(gx, gy), G2 = mkG(hx, hy);
  const vn = (G, nx, ny, fx, fy) => {
    const i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const q = (a, b) => G[(((b % ny) + ny) % ny) * nx + (((a % nx) + nx) % nx)];
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < TH; y++) for (let xx = 0; xx < TW; xx++) {
    const n = vn(G1, gx, gy, xx / TW * gx, y / TH * gy) * 0.65 + vn(G2, hx, hy, xx / TW * hx, y / TH * hy) * 0.35;
    const t = tones[clamp(Math.floor((n - 0.2) / 0.6 * 4), 0, 3)], k = (y * TW + xx) * 4;
    d[k] = t[0]; d[k + 1] = t[1]; d[k + 2] = t[2]; d[k + 3] = 255;
  }
  const put = (px, py, col) => { px = ((px % TW) + TW) % TW; py = ((py % TH) + TH) % TH; const k = (py * TW + px) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; };
  const dark = K(0.55), crack = K(0.38), lite = mix(line, [255, 255, 255], 0.12), lite2 = mix(line, g, 0.5), shade = K(0.4);
  for (let i = 0; i < 30; i++) { const cx = r() * TW | 0, cy = r() * TH | 0, rx = 5 + r() * 14, ry = 4 + r() * 10; for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) if ((xx / rx) ** 2 + (yy / ry) ** 2 < 1 - r() * 0.15) put((cx + xx) | 0, (cy + yy) | 0, dark); }
  for (let i = 0; i < 50; i++) { let px = r() * TW, py = r() * TH, a = r() * 6.28; const n = 8 + r() * 30; for (let k = 0; k < n; k++) { put(px | 0, py | 0, crack); a += (r() - 0.5) * 0.9; px += Math.cos(a); py += Math.sin(a); } }
  for (let i = 0; i < 220; i++) { const cx = r() * TW | 0, cy = r() * TH | 0, n = (3 + r() * 7) | 0; for (let k = 0; k < n; k++) put(cx + ((r() * 6 - 3) | 0), cy + ((r() * 4 - 2) | 0), r() < 0.5 ? lite2 : mix(lite2, g, 0.5)); }
  for (let i = 0; i < 1600; i++) { const px = r() * TW | 0, py = r() * TH | 0, big = r() < 0.3; put(px, py, lite); if (big) { put(px + 1, py, lite2); put(px, py + 1, lite2); } put(px + (big ? 1 : 0), py + (big ? 2 : 1), shade); }
  { let px = r() * TW; const pc = mix(line, g, 0.35); for (let y = 0; y < TH; y++) { px += Math.cos(y / TH * Math.PI * 4) * 0.5; for (let k = -3; k <= 3; k++) if (r() < 0.8) put((px + k) | 0, y, pc); } }
  x.putImageData(id, 0, 0); return c;
}
function makeBallastTex() {
  const TW = 1024, TH = 64, c = mk(TW, TH), x = c.getContext('2d'), id = x.createImageData(TW, TH), d = id.data, r = rng(23);
  const tones = [[70, 68, 66], [86, 83, 80], [56, 54, 53], [100, 96, 92], [44, 42, 41]];
  for (let y = 0; y < TH; y++) for (let xx = 0; xx < TW; xx += 2) { const t = tones[(r() * tones.length) | 0]; for (let k = 0; k < 2; k++) { const i = (y * TW + xx + k) * 4; d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; d[i + 3] = 255; } }
  x.putImageData(id, 0, 0); return c;
}
let TEXB = null;

const ZN = {};
let cur = null;
function buildLane(L, li, seedBase, orchard) {
  const o = Object.assign({}, L, { li, models: {} });
  o.wsum = o.kinds.reduce((a, k) => a + k[1], 0);
  o.kinds.forEach(([kind], ki) => {
    const names = ((D.BG.art && D.BG.art.props && D.BG.art.props[kind]) || []).filter((n) => SLOT.stacks[n]);
    const species = orchard && (kind === 'ltree' || kind === 'tgreen') ? ['oak', 'poplar', 'fruit', 'bush', 'sapling'].map((sp, k) => bakeTree(sp, o.s, seedBase + li * 89 + k * 31, o.fog, o.dark || 0)) : [];
    const kk = o.s * D.BG.art.stackK, fimg = (n) => SLOT.flat[D.BG.art.grownFlat[n]];
    if (names.length) { o.models[kind] = names.map((n) => (fimg(n) ? bakeFlat(fimg(n), o.fog, o.dark || 0, kk) : bakeSheet(SLOT.stacks[n], o.fog, o.dark || 0, kk))).concat(species); return; }
    const nv = kind === 'pole' ? 1 : 3; o.models[kind] = [];
    for (let vi = 0; vi < nv; vi++) {
      const g = GEN[kind](rng(seedBase + li * 97 + ki * 13 + vi * 7), o.s, {});
      const m = bake(g.vox, o.fog, o.dark || 0); m.meta = g.meta || null; o.models[kind].push(m);
    }
  });
  o.wired = !!(o.regular && o.models[o.kinds[0][0]][0].meta);
  return o;
}
export function ensureZone(zid, z) {
  if (ZN[zid]) return ZN[zid];
  const cfg = D.BG.zones[zid] || D.BG.zones.home;
  const kHz = clamp(V.hz / D.FIELD.groundY, 0, 1), sk0 = hex(z.sky[0]), sk1 = hex(z.sky[1]);
  const haze = cfg.tunnel ? [22, 24, 29] : mix(sk0, sk1, kHz);
  const phaze = cfg.tunnel ? [18, 20, 25] : mix(haze, hex(z.hills), 0.5);
  const g = hex(z.ground), line = hex(z.groundLine);
  const zz = { id: zid, cfg, haze, phaze, g, line, bridge: !!cfg.bridge, tunnel: !!cfg.tunnel, lanes: [], fg: null, treeLanes: [], st: null, tex: null };
  const pH = HAZE, pP = PHAZE; HAZE = haze; PHAZE = phaze;
  const hs = zid.length * 131 + zid.charCodeAt(0);
  zz.lanes = cfg.lanes.map((L, li) => buildLane(L, li, 1000 + hs, zid === 'warm'));
  zz.fg = buildLane(cfg.fg, 50, 3000 + hs);
  zz.treeLanes = D.BG.treeLanes.map((L, i) => buildLane(L, 80 + i, 5000 + hs, zid === 'warm'));
  const AR = D.BG.art;
  { const A = D.BG.arrive, plat = GEN.platform(rng(8000 + hs), A.lane, { w: A.sw }), pm = bake(plat.vox, 0.05, 0); pm.meta = null;
    const signs = {};
    for (const [sid, col] of Object.entries(D.BG.signCol)) { const sg = GEN.stsign(rng(8100 + hs), A.lane * A.signSc, { col }), sm = bake(sg.vox, 0.04, 0); sm.meta = null; signs[sid] = sm; }
    const sheets = {};   // v0.7.4: a station building from a layer sheet replaces the code board of that station
    for (const [sid, name] of Object.entries(AR.stationSheet)) if (SLOT.stacks[name]) sheets[sid] = bakeSheet(SLOT.stacks[name], 0.04, 0, A.lane * AR.stackK);
    zz.st = { platform: pm, signs, sheets }; }
  const dk = SLOT.dk[zid], img = dk && dk.ground;
  zz.makeTex = () => wideMips(img && img.width === 1024 && img.height === 512 ? img : makeGroundTex(g, line));   // see groundRows
  HAZE = pH; PHAZE = pP;
  ZN[zid] = zz; return zz;
}
export function setZone(zid, z) { cur = ensureZone(zid, z); HAZE = cur.haze; PHAZE = cur.phaze; return cur; }
export function groundRows(zid) {
  const zz = zid ? ZN[zid] : cur, pH = HAZE, pP = PHAZE;
  if (!TEXB) TEXB = wideMips(makeBallastTex());
  if (!zz.tex) { HAZE = zz.haze; PHAZE = zz.phaze; zz.tex = zz.makeTex(); HAZE = pH; PHAZE = pP; }
  return zz.tex;
}
export const haze = () => (cur ? cur.haze : HAZE);
export const horizon = () => V.hz;

export function init(context, data, railY) {
  ctx = context; D = data; B = D.BG;
  C.railY = railY + 3; C.stageBot = B.stageBot; C.f = B.f; C.joint = B.joint; C.sleeper = B.sleeper;
  V.hz = B.hz; V.sqx = B.sqx; V.turnK = B.turnK; CACHE_MAX = B.cacheMax;
  st.base = 380;
  const r = rng(4242);
  for (let i = 0; i < B.lines.count; i++) lines.push({ x: r() * W, y: lineY(r()), len: B.speedLine.minLen + r() * (B.speedLine.maxLen - B.speedLine.minLen), k: 0.85 + r() * 0.3, on: false });
  for (let i = 0; i < B.lines.ash; i++) ash.push({ x: r() * W, y: r() * H * 0.9, s: 0.5 + r() * 1.1, ph: r() * 6.28 });
  FXR = rng(9091);
}
export function setBase(v) { st.base = v; }
const lineY = (u) => C.railY + B.speedLine.topPad + u * (H - 24 - C.railY - B.speedLine.topPad);   // v0.7.5: speed lines live on the ground only, never in the sky
let FXR = Math.random;
const puffs = [], lines = [], ash = [];

const MT_T = 2048, MT_CACHE = {};
function mountainTile(zz, layer, li) {
  const key = zz.id + ':' + li; if (MT_CACHE[key]) return MT_CACHE[key];
  const c = mk(MT_T, layer.h + layer.base + 4), x = c.getContext('2d'), r = rng(600 + li * 31 + zz.id.length * 7);
  const col = mix(zz.haze, DARK, layer.mix);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28], am = [0.5, 0.28, 0.16, 0.08], fr = [3, 7, 17, 41];
  x.fillStyle = rgb(col);
  for (let px = 0; px < MT_T; px++) {
    let v = 0; for (let k = 0; k < 4; k++) v += am[k] * Math.sin(px / MT_T * Math.PI * 2 * fr[k] + ph[k]);
    const h = Math.round(clamp(0.5 + v * 0.7, 0.05, 1) * layer.h);
    x.fillRect(px, c.height - layer.base - h, 1, h + layer.base);
  }
  return (MT_CACHE[key] = c);
}
function drawMountains(camX) {
  if (!cur || cur.tunnel || st.flat) return;
  ctx.imageSmoothingEnabled = false;
  B.mountains.forEach((L, li) => {
    const t = mountainTile(cur, L, li), off = -((((camX * L.k) % MT_T) + MT_T) % MT_T), y = Math.round(V.hz + 2 - t.height + L.base);
    for (let x = off; x < W; x += MT_T) { ctx.drawImage(t, Math.round(x), y); st.DC++; }
  });
}
function drawHorizonFog() {
  if (!cur || cur.tunnel) return;
  const P = B.horizon.fogPx, hz = Math.round(V.hz), g = ctx.createLinearGradient(0, hz - P, 0, hz + P);
  g.addColorStop(0, rgb(HAZE, 0)); g.addColorStop(0.5, rgb(HAZE, B.horizon.fogA)); g.addColorStop(1, rgb(HAZE, 0));
  ctx.fillStyle = g; ctx.fillRect(0, hz - P, W, 2 * P); st.DC++;
}
function drawGroundDetail(camX) {
  if (!cur || cur.bridge || cur.tunnel) return;
  const G = B.ground;
  ctx.fillStyle = 'rgba(8,6,6,' + G.rutA + ')'; ctx.beginPath();
  G.rutS.forEach((s, ri) => {
    const y = Math.round(yAt(s)), h = ri === 0 ? 2 : 3, cell = G.rutCell, i0 = Math.floor(((-C.cx) / s - camX) / cell) - 1, i1 = Math.ceil(((W - C.cx) / s - camX) / cell) + 1;
    for (let i = i0; i <= i1; i++) {
      const hh = hash(900 + ri, i); if (hh < 0.1) continue;
      const a = C.cx + (i * cell + camX) * s, len = cell * s * (0.55 + 0.4 * hh);
      ctx.rect(Math.round(a), y, Math.round(len), h);
    }
  });
  ctx.fill();
  ctx.fillStyle = G.grassCol; ctx.beginPath();
  G.grassS.forEach((s, gi) => {
    const y = Math.round(yAt(s)), cell = G.grassCell, i0 = Math.floor(((-C.cx) / s - camX) / cell) - 1, i1 = Math.ceil(((W - C.cx) / s - camX) / cell) + 1, k = Math.round(s * 2);
    for (let i = i0; i <= i1; i++) {
      if (hash(950 + gi, i) > G.grassDens) continue;
      const a = Math.round(C.cx + (i * cell + camX + hash(960 + gi, i) * cell) * s), hgt = (hash(970 + gi, i) > 0.5 ? 3 : 2) * k;
      ctx.rect(a, y - hgt, 1, hgt); ctx.rect(a - k, y - hgt + 1, 1, hgt - 1); ctx.rect(a + k, y - hgt + 1, 1, hgt - 1);
    }
  });
  ctx.fill(); st.DC += 2;
}
function drawFloor(camX) {
  const zz = cur, yStart = Math.ceil(V.hz + 0.07 * D0()), y1 = yAt(1);
  const near = mix(zz.g, HAZE, 0.92);
  ctx.fillStyle = rgb(near); ctx.fillRect(0, Math.floor(V.hz), W, yStart - Math.floor(V.hz) + 1);
  const bEnd = zz.bridge ? Math.round(C.railY + B.bridgeDrop) : -1;
  let y0 = yStart;
  if (zz.bridge) {
    const g = ctx.createLinearGradient(0, yStart, 0, bEnd);
    g.addColorStop(0, rgb(mix([8, 10, 13], HAZE, 0.3))); g.addColorStop(1, '#050608');
    ctx.fillStyle = g; ctx.fillRect(0, yStart, W, bEnd - yStart); st.DC++;
    y0 = bEnd;
  }
  const TEXG = zz.tex || groundRows(), step2 = yAt(0.8);
  for (let y = y0; y < H; y++) {
    const sy = sAt(y + 0.5), s = sy;
    const ballast = !zz.bridge && sy >= B.ballast[0] && sy <= B.ballast[1];
    const lvl = s >= 0.7 ? 0 : s >= 0.35 ? 1 : s >= 0.18 ? 2 : 3;
    const tex = (ballast ? TEXB : TEXG)[lvl];
    const row = ballast ? (Math.floor(420 / sy) & 63) : (Math.floor(260 / sy) & 511);
    const u0 = -C.cx / s - camX, h = (y < step2 && !ballast) ? 2 : 1;
    const off = (((u0 % 1024) + 1024) % 1024) / (1 << lvl);   // texel offset inside this mip level, then one wide draw covers the row
    ctx.drawImage(tex, off, row, W / (s * (1 << lvl)), 1, 0, y, W, h); st.DC++;
    if (h === 2) y++;
  }
  if (zz.bridge) { ctx.fillStyle = rgb(zz.line); ctx.fillRect(0, bEnd, W, 3); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, bEnd - 6, W, 6); }
  const g = ctx.createLinearGradient(0, V.hz, 0, y1);
  g.addColorStop(0, rgb(HAZE, 0.92)); g.addColorStop(0.25, rgb(HAZE, 0.55)); g.addColorStop(0.6, rgb(HAZE, 0.18)); g.addColorStop(1, rgb(HAZE, 0));
  if (!zz.bridge) { ctx.fillStyle = g; ctx.fillRect(0, Math.floor(V.hz), W, Math.ceil(y1 - V.hz)); st.DC++; }
}
function drawBridge(camX) {
  const y0 = Math.round(yAt(0.9)), y1 = Math.round(C.railY + 14), y2 = Math.round(C.railY + B.bridgeDrop);
  ctx.fillStyle = '#1c1f24'; ctx.fillRect(0, y0, W, y1 - y0);
  ctx.fillStyle = '#2d3138'; ctx.fillRect(0, y1, W, 5); ctx.fillStyle = '#4a4f58'; ctx.fillRect(0, y0, W, 2);
  ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 4; ctx.beginPath();
  const sp = 140, off = camX, i0 = Math.floor((-off) / sp) - 1, i1 = Math.ceil((W - off) / sp) + 1;
  for (let i = i0; i <= i1; i++) { const x = i * sp + off; ctx.moveTo(x, y1 + 5); ctx.lineTo(x + sp / 2, y2 - 4); ctx.moveTo(x + sp, y1 + 5); ctx.lineTo(x + sp / 2, y2 - 4); }
  ctx.stroke();
  ctx.fillStyle = '#4a4f58'; ctx.fillRect(0, y2 - 6, W, 4); st.DC += 4;
}
function laneList(L, camX) {
  const m = 170, s = L.s, list = [], li = L.li;
  const i0 = Math.floor(((-m - C.cx) / s - camX) / L.cell) - 1, i1 = Math.ceil(((W + m - C.cx) / s - camX) / L.cell) + 1;
  for (let i = i0; i <= i1; i++) {
    if (hash(li * 7919 + 3, i) >= L.dens) continue;
    const kind = pickKind(L, hash(li * 131 + 7, i)), arr = L.models[kind], model = arr[Math.floor(hash(li * 17 + 11, i) * arr.length)];
    const wx = i * L.cell + (L.regular ? 0 : (hash(li * 29 + 5, i) - 0.5) * L.cell * 0.6);
    const so = L.regular ? s : s + (hash(li * 43 + 1, i) - 0.5) * 0.04;
    const sx = C.cx + (wx + camX) * so;
    if (sx < -m || sx > W + m) continue;
    const V5 = B.vary, tree = kind === 'tgreen' || kind === 'ltree';
    const p = { model, sx, sy: yAt(so), so, kind };
    if (!L.regular) {   // v0.7.5: no two props look alike: scale, mirror, and for trees a slight tone change (made from the cell seed, so it never flickers)
      p.k = V5.kMin + (( tree ? V5.treeKMax : V5.kMax) - V5.kMin) * hash(li * 71 + 13, i);
      p.mir = hash(li * 61 + 2, i) > 0.5;
      if (tree) p.a = V5.aMin + (1 - V5.aMin) * hash(li * 83 + 17, i);
    }
    list.push(p);
  }
  return list;
}
function drawProp(p, dx, yaw0) {
  const m = p.model, c = stackImg(m, yaw0 === undefined ? yawAt(p.sx) : yaw0, squashAt(p.sy));
  const ga = ctx.globalAlpha; if (p.a) ctx.globalAlpha = ga * p.a;
  const k = p.k || 1, w = Math.round(c.cv.width * k), h = Math.round(c.cv.height * k), x = Math.round(p.sx + dx - c.ox * k), y = Math.round(p.sy - c.oy * k);
  if (p.mir) { ctx.save(); ctx.translate(Math.round(p.sx + dx) * 2, 0); ctx.scale(-1, 1); ctx.drawImage(c.cv, x, y, w, h); ctx.restore(); }
  else if (k !== 1) ctx.drawImage(c.cv, x, y, w, h);
  else ctx.drawImage(c.cv, x, y);
  if (p.a) ctx.globalAlpha = ga;
  st.DC++;
}
function drawLane(L, camX, ghostDt, skipTall, side) {
  let list = laneList(L, camX);
  if (side) list = clearOfSide(list, L);
  if (!L.regular) list.sort((a, b) => a.sy - b.sy);
  ctx.fillStyle = 'rgba(12,10,10,0.22)'; ctx.beginPath();
  for (const p of list) { const hw = Math.max(3, p.model.w * 0.5 * (p.k || 1)); ctx.rect(Math.round(p.sx - hw), Math.round(p.sy) - 1, Math.round(hw * 2), 2); ctx.rect(Math.round(p.sx - hw * 0.7), Math.round(p.sy) + 1, Math.round(hw * 1.4), 1); }
  ctx.fill(); st.DC++;
  for (const p of list) {
    if (skipTall && p.kind === 'post' && p.model.n > 60) continue;
    if (ghostDt > 0) { ctx.globalAlpha = 0.22; for (let k = 2; k >= 1; k--) drawProp(p, -st.V * p.so * ghostDt * k * 0.5); ctx.globalAlpha = 1; }
    drawProp(p, 0);
  }
  st.props += list.length;
  return list;
}
function sagPath(a, b) {
  const left = a[0] <= b[0] ? a : b, right = a[0] <= b[0] ? b : a;
  const x0 = Math.round(left[0]), x1 = Math.round(right[0]), span = Math.max(1, x1 - x0), sag = 3 + span * 0.045;
  let runStart = x0, runY = null;
  for (let x = x0; x <= x1 + 1; x++) {
    const t = (x - x0) / span, y = x <= x1 ? Math.round(left[1] + (right[1] - left[1]) * t + sag * 4 * t * (1 - t)) : null;
    if (y !== runY) { if (runY !== null) ctx.rect(runStart, runY, x - runStart, 1); runStart = x; runY = y; }
  }
}
function drawWires(list, L) {
  if (list.length < 2) return;
  const pts = list.map((p) => {
    const px = Math.round(p.sx), py = Math.round(p.sy);
    const c = stackImg(p.model, yawAt(p.sx), squashAt(p.sy)), si = Math.sin(c.a), co = Math.cos(c.a);
    return p.model.meta.wires.map(([v, z]) => [px - si * v, py + c.q * co * v - z]);
  });
  ctx.fillStyle = rgb(mix([40, 36, 34], PHAZE, L.fog)); ctx.beginPath();
  for (let k = 0; k + 1 < pts.length; k++) for (let w = 0; w < pts[k].length; w++) sagPath(pts[k][w], pts[k + 1][w]);
  ctx.fill(); st.DC++;
}
let trackImg = null, trackBlur = null;
export const setTrackArt = (img) => { if (trackImg === (img || null)) return; trackImg = img || null; trackBlur = null; };
function smearStrip(img, gap) {
  const c = mk(img.width, img.height), x = c.getContext('2d');
  for (let k = 0; k < 4; k++) { const o = Math.round((k * gap) / 4); x.globalAlpha = 1 / (k + 1); x.drawImage(img, o, 0); x.drawImage(img, o - img.width, 0); }
  return c;
}
function drawTrack(camX) {
  const gap = C.sleeper, sF = 0.885, sN = 1.06, yF = Math.round(yAt(sF)), yN = Math.round(yAt(sN)), R = B.rail, br = cur.bridge;
  if (!br) {
    const gc = mix([152, 140, 122], HAZE, 0.1), gcol = rgb(gc), gdark = rgb(mix(gc, DARK, 0.28)), glite = rgb(mix(gc, [226, 216, 200], 0.3));
    const yG0 = Math.round(yAt(0.9)) - 1, yG1 = yN + R.gravel, gs = 1.03;
    ctx.fillStyle = gcol; ctx.beginPath();
    const c0 = Math.floor(((0 - C.cx) / gs - camX) / 4) - 1, c1 = Math.ceil(((W - C.cx) / gs - camX) / 4) + 1;
    for (let c = c0; c <= c1; c++) { const x0 = Math.round(C.cx + (c * 4 + camX) * gs), h = hash(c, 77); ctx.rect(x0, yG0, 5, yG1 - yG0 + Math.floor(h * 5) - 2); }
    ctx.fill();
    ctx.fillStyle = gdark; ctx.beginPath();
    for (let c = c0; c <= c1; c++) { const h = hash(c, 31); if (h < 0.34) ctx.rect(Math.round(C.cx + (c * 4 + camX) * gs), yN + 2 + Math.floor(h * 18), 2, 1); if (h > 0.8) ctx.rect(Math.round(C.cx + (c * 4 + camX) * gs) + 1, yN + 4 + Math.floor((h - 0.8) * 30), 1, 1); }
    ctx.fill();
    ctx.fillStyle = glite; ctx.beginPath();
    for (let c = c0; c <= c1; c++) { const h = hash(c, 53); if (h < 0.3) ctx.rect(Math.round(C.cx + (c * 4 + camX) * gs) + 1, yN + 1 + Math.floor(h * 25), 1, 1); }
    ctx.fill(); st.DC += 3;
  }
  const i0 = Math.floor(((-40 - C.cx) / sF - camX) / gap) - 1, i1 = Math.ceil(((W + 40 - C.cx) / sF - camX) / gap) + 1;
  const fast = st.V > R.smearV;
  if (fast) {   // one blurred bed with a few long, unevenly spaced streaks: nothing repeats every sleeper
    ctx.fillStyle = br ? 'rgba(42,45,51,0.55)' : 'rgba(107,87,72,0.55)'; ctx.fillRect(0, yF, W, yN - yF + 3);
    ctx.fillStyle = br ? '#2a2d33' : '#6b5748';
    for (let i = Math.floor((-C.cx - camX - 90) / 170) - 1; i <= Math.ceil((W - C.cx - camX) / 170); i++) ctx.fillRect(Math.round(C.cx + i * 170 + hash(i, 91) * 80 + camX), yF + 1 + Math.floor(hash(i, 17) * (yN - yF)), 40 + Math.floor(hash(i, 43) * 50), 2);
    st.DC += 2;
  }
  ctx.fillStyle = br ? '#2a2d33' : '#6b5748'; ctx.beginPath();
  for (let i = i0; !fast && i <= i1; i++) {
    const wx = i * gap;
    ctx.moveTo(Math.round(C.cx + (wx - 5 + camX) * sF), yF); ctx.lineTo(Math.round(C.cx + (wx + 5 + camX) * sF), yF);
    ctx.lineTo(Math.round(C.cx + (wx + 6 + camX) * sN), yN); ctx.lineTo(Math.round(C.cx + (wx - 6 + camX) * sN), yN); ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = br ? '#1c1e22' : '#3a2e26'; ctx.beginPath();
  for (let i = i0; !fast && i <= i1; i++) { const wx = i * gap, x0 = Math.round(C.cx + (wx - 6 + camX) * sN), x1 = Math.round(C.cx + (wx + 6 + camX) * sN); ctx.rect(x0, yN, x1 - x0, 3); }
  ctx.fill(); st.DC += 2;
  const rails = [[0.9, Math.round(yAt(0.9)), R.back, ['#9aa2ad', '#79818d', '#484c54', '#2a2c31']], [1, C.railY - 3, R.front, ['#d3d9e0', '#a3abb6', '#8b939f', '#4b5058', '#33373d']]];
  for (const [rs, ry, n, cols] of rails) {
    if (trackImg && rs === 1) {   // the strip tiles along the rail, scrolling 1:1 with the ground at the car's depth
      const tw = trackImg.width, ph = ((Math.round(C.cx + camX) % tw) + tw) % tw;
      ctx.imageSmoothingEnabled = false;
      const img = fast ? (trackBlur || (trackBlur = smearStrip(trackImg, gap))) : trackImg;
      for (let x = ph - tw; x < W; x += tw) ctx.drawImage(img, x, ry);
      st.DC++; continue;
    }
    for (let k = 0; k < n; k++) { ctx.fillStyle = cols[k]; ctx.fillRect(0, ry + k, W, 1); }
    ctx.fillStyle = '#1e1c1c'; ctx.beginPath();
    const j0 = Math.floor(((-C.cx) / rs - camX) / C.joint) - 1, j1 = Math.ceil(((W - C.cx) / rs - camX) / C.joint) + 1;
    for (let j = j0; j <= j1; j++) ctx.rect(Math.round(C.cx + (j * C.joint + camX) * rs), ry, 1, n > 4 ? 4 : 3);
    ctx.fill(); st.DC += 3;
  }
}
const ease = (u) => 1 - (1 - u) * (1 - u);
let stationImgs = null;
export const setStationArt = (o) => { stationImgs = o && o.strip && o.bay && o.plate ? o : null; };
function drawStationArt(x, sy, sid) {
  const S = stationImgs, A = B.arrive, tw = S.strip.width, y0 = Math.round(sy) + A.stripDy;
  ctx.imageSmoothingEnabled = false;
  ctx.save(); ctx.beginPath(); ctx.rect(Math.round(x - A.sw / 2), y0 - 2, A.sw, S.strip.height + 4); ctx.clip();
  for (let tx = Math.round(x - A.sw / 2); tx < x + A.sw / 2; tx += tw) ctx.drawImage(S.strip, tx, y0);
  ctx.restore();
  const bw = S.bay.width, pitch = A.bayPitch, by = y0 + A.bayDy - S.bay.height, left = Math.round(x - (bw + pitch) / 2);
  ctx.drawImage(S.bay, left, by); ctx.drawImage(S.bay, left + pitch, by);
  if (sid) {
    const pcx = x + (A.plateDx || 0), px = Math.round(pcx - S.plate.width / 2), py = by + A.plateDy;
    if (A.plateDx) { ctx.fillStyle = '#3a342f'; const ph = Math.round(sy) - (py + S.plate.height); if (ph > 0) { ctx.fillRect(Math.round(pcx) - 3, py + S.plate.height - 2, 6, ph + 2); ctx.fillStyle = '#5a5047'; ctx.fillRect(Math.round(pcx) - 3, py + S.plate.height - 2, 2, ph + 2); } }   // v0.7.7: the moved plate stands on its own post
    const cut = A.plateDx ? A.plateChainCut : 0;   // on its own post the hanging chains have nothing to hold: the board alone
    ctx.drawImage(S.plate, 0, cut, S.plate.width, S.plate.height - cut, px, py + cut, S.plate.width, S.plate.height - cut);
    if (S.label) S.label(sid, Math.round(pcx), py + A.plateTextDy);
  }
  st.DC += 4;
}
function drawStation(a) {
  const zz = cur, A = B.arrive, u = clamp(a.u, 0, 1), k = ease(u);
  const so = A.lane, sy = yAt(so), cx0 = -A.sw / 2 - 60, cx1 = A.stopX;
  const x = cx0 + (cx1 - cx0) * k - (a.off || 0);
  if (stationImgs) { drawStationArt(x, sy, a.sid); return; }
  drawProp({ model: zz.st.platform, sx: x, sy, so }, 0, 0);
  if (!a.sid) return;   // an ordinary arrival: the platform only; a stop (or the end of the road) also gets its station board
  const bx = x + A.sw / 2 + A.signDx, fl = D.BG.art.stationFlat[a.sid], fimg = fl && SLOT.flat[fl];
  if (zz.st.sheets[a.sid]) { drawProp({ model: zz.st.sheets[a.sid], sx: bx, sy: sy + 1, so }, 0, 0); return; }
  if (fimg) {   // flat billboard: bottom-centre on the lane ground, perspective scale only
    const k = so * D.BG.art.flatK, w = Math.round(fimg.width * k), h = Math.round(fimg.height * k);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(fimg, Math.round(bx - w / 2), Math.round(sy + 1 - h), w, h); st.DC++; return;
  }
  const sg = zz.st.signs[a.sid] || zz.st.signs.final;
  drawProp({ model: sg, sx: bx, sy: sy + 1, so }, 0, 0);
}
const SIDE = { dy: SW.dy, farS: 0.5, back: 12, clear: 4 };
export { setSideTrack, trackRange };
export const sideTrack = () => SW;
export const sideTrackTop = () => C.railY - 3 - SIDE.dy;   // screen y of the second track's rail heads
function clearOfSide(list, L) {
  const top = sideTrackTop();
  if (L.s < SIDE.farS) { for (const p of list) p.sy = Math.min(p.sy, top - SIDE.back + (p.sy - yAt(L.s))); return list; }
  if (L.wired) return [];   // the pole line (and its wires) would cross the other train
  return list.filter((p) => p.sy - stackImg(p.model, yawAt(p.sx), squashAt(p.sy)).oy * (p.k || 1) >= top - SIDE.clear);
}
export function drawSideTrack(camX) {
  if (!SW.active) return;
  const left = Math.max(-100, SW.from), right = Math.min(1380, SW.to);
  if (right <= left) return;
  ctx.save(); ctx.beginPath(); ctx.rect(left, 0, right - left, 720); ctx.clip();
  ctx.translate(0, -SW.full); drawTrack(camX); ctx.restore();
  if (!trackImg) return;
  const y = sideTrackTop(), w = trackImg.width, h = trackImg.height;
  for (const x of [SW.from, SW.to]) {
    if (!Number.isFinite(x) || x < -100 || x > 1380) continue;
    const dir = x === SW.from ? -1 : 1;
    for (let i = 1; i <= 4; i++) {
      ctx.drawImage(trackImg, (i * 37) % Math.max(1, w - 12), Math.max(0, h - 8), 12, 8, Math.round(x + dir * i * 17), y + 8, 12, 8);
    }
    ctx.drawImage(trackImg, 0, 0, Math.min(44, w), Math.min(7, h), Math.round(x - 22), y - 14, 44, 7);
    for (const dx of [-16, 12]) ctx.drawImage(trackImg, 4, Math.max(0, h - 12), 5, 12, Math.round(x + dx), y - 12, 5, 25);
  }
}
export function drawScene(camX, ex) {
  if (!cur) return;
  st.DC = 0; st.props = 0;
  drawMountains(camX);
  drawFloor(camX);
  drawHorizonFog();
  drawGroundDetail(camX);
  let lanes = ex && ex.tree ? cur.lanes.concat(cur.treeLanes).sort((a, b) => a.s - b.s) : cur.lanes;
  if (LOW) lanes = lanes.filter((L) => L.s >= 0.6);   // ?q=low: the far prop lanes are skipped
  let side = SW.active && !cur.bridge && !cur.tunnel;
  for (const L of lanes) {
    if (side && L.s >= SIDE.farS) { drawSideTrack(camX); side = false; }
    const list = drawLane(L, camX, 0, false, false); if (L.wired) drawWires(list, L);
  }
  if (side) drawSideTrack(camX);
  if (ex && ex.arrive) drawStation(ex.arrive);
  if (cur.bridge) drawBridge(camX);
  drawTrack(camX);
}
export function drawWall(zid) {
  if (zid && drawSkyArt(zid)) return;   // v0.7.4: the star zone sky art is the dark tunnel wall
  const g = ctx.createLinearGradient(0, 0, 0, V.hz + 6); g.addColorStop(0, '#07080a'); g.addColorStop(1, '#14161b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, V.hz + 6);
}
export function drawFG(camX) {
  if (!cur || LOW) return;   // ?q=low: no front lane
  const fast = st.V > 200;
  drawLane(cur.fg, camX, fast ? 1 / 60 : 0, true);
}
const BLOOM_C = ['#de5446', '#f2be48', '#eee4d0', '#be82ce'], PATCH = [], PW = 84, PH = 46;
function bloomPatch(v) {
  if (PATCH[v]) return PATCH[v];
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const c = cv.getContext('2d'), r = rng(9100 + v * 37);
  const dot = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * 2, y * 2, w * 2, h * 2); };
  for (let i = 0; i < 36; i++) { const x = 1 + Math.floor(r() * 40), h = 2 + Math.floor(r() * 5); dot(x, 23 - h, 1, h, ['#346a3e', '#4a864e', '#68a854'][i % 3]); }
  for (let i = 0; i < 11; i++) {   // stems with heads; one colour leads in each patch
    const x = 2 + Math.round(i * 3.5 + r() * 2), h = 7 + Math.floor(r() * 13), y = 23 - h, col = BLOOM_C[(r() < 0.6 ? v : Math.floor(r() * 4)) % 4];
    dot(x, y + 2, 1, h - 2, '#4a864e'); if (h > 10) dot(x + (i % 2 ? 1 : -1), y + Math.floor(h / 2) + 1, 1, 1, '#68a854');
    dot(x - 1, y, 3, 1, col); dot(x - 2, y + 1, 5, 1, col); dot(x - 1, y + 2, 3, 1, col); dot(x, y + 1, 1, 1, '#ffe896');
  }
  return (PATCH[v] = cv);
}
export function drawBloomPatch(c, x, baseY, grow, seed) {
  const g = Math.min(1, Math.max(0, grow)); if (g <= 0) return;
  const h = Math.max(2, Math.round(PH * g));
  c.imageSmoothingEnabled = false; c.drawImage(bloomPatch(((seed % 8) + 8) % 8), Math.round(x - PW / 2), Math.round(baseY - h), PW, h);
}
export function drawPlantTree(sx, grow, i) {   // the name stays: one place of the row that the arrival fills
  if (!cur) return;
  drawBloomPatch(ctx, sx, yAt(B.plant.s), grow, i); st.DC++;
}
export function drawMarker(sx) {
  const im = SLOT.flat[D.BG.art.marker]; if (!im || !cur) return false;
  const k = B.plant.s * D.BG.art.flatK, w = Math.round(im.width * k), h = Math.round(im.height * k), sy = yAt(B.plant.s);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(im, Math.round(sx - w / 2), Math.round(sy + 1 - h), w, h); st.DC++; return true;
}
const SPR = {};
export function drawStackSprite(name, x, y, sc, ang, q) {
  const sl = SLOT.stacks[name]; if (!sl || !ctx) return false;
  const key = name + '@' + sc; let m = SPR[key]; if (!m) m = SPR[key] = bakeSheet(sl, 0, 0, sc);
  const c = stackImg(m, ang, q); ctx.imageSmoothingEnabled = false; ctx.drawImage(c.cv, Math.round(x - c.ox), Math.round(y - c.oy)); return true;
}
export const plantGap = () => B.plant.gap;
export function plantX(i, camX) { return C.cx + (i * B.plant.gap + camX) * B.plant.s; }
export function plantRange(camX) {
  const s = B.plant.s, g = B.plant.gap;
  return [Math.floor(((-70 - C.cx) / s - camX) / g) - 1, Math.ceil(((W + 70 - C.cx) / s - camX) / g) + 1];
}
export const plantY = () => yAt(B.plant.s);
export function drawLinesAsh() {
  for (const [from, to, a] of B.speedLine.tail) {   // l.x = the front, on the right: a faint long tail and a bright head, so one still picture already tells the way it blows
    ctx.fillStyle = 'rgba(236,226,206,' + a + ')'; ctx.beginPath();
    for (const l of lines) if (l.on) ctx.rect(Math.round((l.x - l.len * (1 - from)) / 2) * 2, Math.round(l.y / 2) * 2, Math.max(2, Math.round(l.len * (to - from) / 2) * 2), 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(205,196,182,0.6)'; ctx.beginPath();
  for (const a of ash) ctx.rect(Math.round(a.x / 2) * 2, Math.round(a.y / 2) * 2, 2, 2);
  ctx.fill(); st.DC += 2;
}
export function drawPuffs(only) {
  if (sparks.length) {
    ctx.fillStyle = '#ffb347'; ctx.beginPath();
    for (const p of sparks) ctx.rect(Math.round(p.x) - p.sz * 4, Math.round(p.y), p.sz * 4, p.sz);   // streaks, thrown back
    ctx.fill(); ctx.fillStyle = '#fff1c2'; ctx.beginPath();
    for (const p of sparks) ctx.rect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    ctx.fill(); st.DC += 2;
  }
  const was = ctx.globalAlpha;
  for (const p of puffs) {
    if (only && !p[only]) continue;
    cloud(p, p.col, was * Math.min(0.9, p.a * Math.min(1, (p.life / p.max) * 1.6) * 1.25));
    st.DC++;
  }
  ctx.globalAlpha = was;
}
const hexes = new Map();
function cloud(p, col, alpha) {
  let hex = hexes.get(col);
  if (!hex) { hex = '#' + col.map((v) => (v | 0).toString(16).padStart(2, '0')).join(''); hexes.set(col, hex); }
  ctx.globalAlpha = alpha;
  drawDustCloud(ctx, hex, dustSize(p.r * 3.4), p.n, 1 - p.life / p.max, p.x, p.y + p.r * 0.6);
}
const LEAN_PAD = 16;
let leanC = null, leanX = null;
export function drawWindy(img, sx, sy, sw, sh, x, y, seed, top) {
  const amp = clamp(st.V / st.base, 0, 1.6) * B.wind.amp;
  top = top || 0;
  if (amp < 0.3 || st.flat) { ctx.drawImage(img, sx, sy, sw, sh, x, y, sw, sh); return; }
  const N = Math.min(B.wind.rows, (sh - top) >> 2), E = top + N, lw = sw + LEAN_PAD * 2;
  if (!leanC || leanC.width < lw || leanC.height < sh) { leanC = mk(Math.max(lw, leanC ? leanC.width : 0), Math.max(sh, leanC ? leanC.height : 0)); leanX = leanC.getContext('2d'); leanX.imageSmoothingEnabled = false; }
  leanX.clearRect(0, 0, leanC.width, leanC.height);
  for (let r = top; r < E; r += 2) {
    const k = 1 - (r - top) / N, dx = Math.round(amp * k * k * (0.65 + 0.35 * Math.sin(st.t * B.wind.hz + r * 0.45 + seed)));
    leanX.drawImage(img, sx, sy + r, sw, 2, LEAN_PAD + dx, r, sw, 2);
  }
  leanX.drawImage(img, sx, sy + E, sw, sh - E, LEAN_PAD, E, sw, sh - E);
  ctx.drawImage(leanC, 0, 0, lw, sh, x - LEAN_PAD, y, lw, sh);
}
const TOPROW = new WeakMap();
export function topRow(img, sx, sy, sw, sh) {
  const key = sx + ':' + sy + ':' + sw + ':' + sh; let m = TOPROW.get(img); if (!m) { m = {}; TOPROW.set(img, m); }
  if (m[key] !== undefined) return m[key];
  let row = 0;
  try {
    const c = mk(sw, sh), x = c.getContext('2d'); x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const d = x.getImageData(0, 0, sw, sh).data;
    outer: for (let y = 0; y < sh; y++) for (let xx = 0; xx < sw; xx++) if (d[(y * sw + xx) * 4 + 3] > 20) { row = y; break outer; }
  } catch (e) { row = 0; }
  m[key] = row; return row;
}

let puffN = 0;
function puff(x, y, r, life, fs, opt) {
  const roll = !!(opt && opt.roll); let n = 0;
  for (const p of puffs) if (!p.roll === !roll) n++;
  if (n >= (roll ? B.wake.rollCap : B.wake.cap)) return;   // the long rolling dust has its own room: it never starves the wake and foot dust
  puffs.push(Object.assign({ x, y, r, n: (puffN = (puffN + 1) % 3), life, max: life, fs, vx: 0, vy: -6, grow: 10, col: [150, 140, 128], a: 0.55, swirl: 0 }, opt || {}));
}
export function footDust(x, y, row, share) { puff(x, y, 2 + FXR() * 2, 0.32 + FXR() * 0.15, share || sAt(y), { foot: row || 0 }); }
export function roofDust(x, y) { puff(x, y, 2 + FXR() * 2, 0.32 + FXR() * 0.15, 0, { foot: 'roof' }); }
const FOOT_DUST = [178, 142, 112], TUNNEL_DUST = [134, 136, 150];   // in the tunnel the brown reads as yellow against the blue walls
export function drawFootDust(row, strong) {
  const was = ctx.globalAlpha;
  for (const p of puffs) {
    if (p.foot !== row) continue;
    cloud(p, cur && cur.tunnel ? TUNNEL_DUST : FOOT_DUST, was * (strong ? 0.75 : 0.55) * Math.min(1, (p.life / p.max) * 1.6));
    st.DC++;
  }
  ctx.globalAlpha = was;
}
export function update(dt, o) {
  dt = Math.min(dt, 0.05); st.t += dt; st.V = o.V;
  const sp = clamp(st.V / st.base, 0, 1.6);
  const acc = dt > 0 ? (st.V - st.prevV) / dt : 0; st.prevV = st.V;
  const lagT = clamp(acc * B.lag.gain, -B.lag.max, B.lag.max);
  st.lag += (lagT - st.lag) * (1 - Math.exp(-B.lag.rate * dt));
  st.trainX = o.trainX;
  const K = B.clack;
  o.wheels.forEach((sx, k) => {
    const j = Math.floor((sx - C.cx - o.trainX) / C.joint);
    if (st.axleJ[k] !== undefined && j !== st.axleJ[k] && st.V > K.minV) {
      st.carVy += K.kick + K.kickSp * sp;
      st.dip[k] = B.rail.dipT;                       // v0.7.5: that wheel's bogie drops 1 px and comes back
      if (st.V > B.rail.hitV && FXR() < B.rail.hitChance) spark(sx + 4, 3 + ((FXR() * 2) | 0));   // at full speed a wheel strikes fire on a joint now and then
      if (st.jointCb) st.jointCb(k);
    }
    st.axleJ[k] = j;
    if (st.dip[k] > 0) st.dip[k] = Math.max(0, st.dip[k] - dt);
  });
  st.wheelsX = o.wheels;
  const braking = acc < -150 && st.V > 40;
  st.sparkT -= dt * (braking ? B.rail.sparkBrake : 1) * (st.V > K.minV ? 1 : 0);
  if (st.sparkT <= 0) {
    st.sparkT = B.rail.sparkMin + FXR() * (B.rail.sparkMax - B.rail.sparkMin);
    const wx = o.wheels[(FXR() * o.wheels.length) | 0] + (FXR() - 0.5) * 6, n = braking ? 5 : 1 + ((FXR() * 2) | 0);
    spark(wx, n);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]; p.life -= dt; if (p.life <= 0) { sparks.splice(i, 1); continue; }
    p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = 0; i < 2; i++) { const h = dt / 2; st.carVy += (-K.spring * st.carDy - K.damp * st.carVy) * h; st.carDy += st.carVy * h; }
  st.hist.push([st.t, st.carDy]); while (st.hist.length > 2 && st.hist[0][0] < st.t - K.hist) st.hist.shift();
  st.rollAcc = (st.rollAcc || 0) + dt * clamp((st.V - B.wake.rollV) / (st.base - B.wake.rollV), 0, 2) * B.wake.roll;
  while (st.rollAcc >= 1) {
    st.rollAcc -= 1;
    puff(o.carRight - 30 + FXR() * 46, C.railY - 10 + FXR() * 12, 3 + FXR() * 2.5, 0.8 + FXR() * 0.5, 0.45 + FXR() * 0.3, { vy: -10 - FXR() * 18, a: 0.4, col: cur && cur.tunnel ? TUNNEL_DUST : [158, 138, 114], grow: 4, roll: 1 });
  }
  st.wakeAcc += dt * sp * B.wake.rate;
  while (st.wakeAcc >= 1) {
    st.wakeAcc -= 1; const low = FXR() < 0.4;
    puff(o.carRight + FXR() * 6, low ? C.railY - 10 + FXR() * 14 : C.railY - 95 + FXR() * 90, 1.5 + FXR() * 2, 0.7 + FXR() * 0.4,
      low ? 1 : 0.45 + FXR() * 0.4, { vy: (FXR() - 0.5) * 20, swirl: low ? 0 : 1, a: low ? 0.4 : 0.22, col: cur && cur.tunnel ? (low ? TUNNEL_DUST : [190, 192, 204]) : low ? [140, 130, 118] : [214, 204, 188], grow: 8 });
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]; p.life -= dt; if (p.life <= 0) { puffs.splice(i, 1); continue; }
    p.x += (st.V * p.fs + p.vx) * dt; p.y += p.vy * dt + (p.swirl ? Math.sin(p.life * 9 + p.x * 0.02) * 26 * dt : 0); p.r += p.grow * dt;
  }
  const L0 = B.lines, nLines = Math.round(L0.count * clamp((st.V - L0.minV) / L0.span, 0, 1.2));
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; l.on = i < nLines; if (!l.on) continue;
    l.x += st.V * B.speedLine.pace * l.k * dt;
    if (l.x - l.len > W) { l.x = -FXR() * 300; l.y = lineY(FXR()); l.len = (B.speedLine.minLen + FXR() * (B.speedLine.maxLen - B.speedLine.minLen)) * clamp(sp, 0.6, 1.2); l.k = 0.85 + FXR() * 0.3; }
  }
  for (const a of ash) {
    a.x += (st.V * a.s * 0.95 + 25) * dt; a.y += (Math.sin(st.t * 2 + a.ph) * 14 + 8) * dt;
    if (a.x > W + 4) { a.x = -4; a.y = FXR() * H * 0.9; } else if (a.x < -4) { a.x = W + 4; a.y = FXR() * H * 0.9; }
    if (a.y > H) a.y = 0;
  }
}
function spark(x, n) {
  for (let i = 0; i < n && sparks.length < 24; i++) sparks.push({ x, y: C.railY - 3, vx: 90 + FXR() * 190, vy: -(30 + FXR() * 70), life: B.rail.sparkLife * (0.7 + FXR() * 0.6), sz: FXR() < 0.4 ? 2 : 1 });
}
export const lag = () => (st.flat ? 0 : st.lag);
export const carDy = () => (st.flat ? 0 : st.carDy);
export function crewDy() {
  if (st.flat) return 0;
  const t = st.t - B.clack.crewDelay; let v = st.carDy; for (const [ht, hv] of st.hist) { if (ht <= t) v = hv; else break; } return v;
}
export const groundSpeed = () => st.V;
export const stats = () => ({ dc: st.DC, props: st.props, cache: st.cacheN, puffs: puffs.length });
export function reset() { st.lag = 0; st.carDy = 0; st.carVy = 0; st.hist.length = 0; puffs.length = 0; sparks.length = 0; st.prevV = 0; st.dip.fill(0); }
export function setJointHook(fn) { st.jointCb = fn; }
export const dip = (k) => (st.flat || !(st.dip[k] > 0) ? 0 : B.rail.dipPx);   // v0.7.5: 1 px while a seam passes under axle k
export const railTop = () => C.railY - 3;
export function setFlat(f) { st.flat = !!f; }
export const isFlat = () => st.flat;
export const sAtY = sAt;
