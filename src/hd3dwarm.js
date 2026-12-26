const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const seeded = (s) => { let i = 0; return () => hash(s, ++i); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const pick = (ramp, l) => ramp[clamp(Math.floor(l * ramp.length), 0, ramp.length - 1)];
const TAU = Math.PI * 2;

function noise(x, y, cx, cy, seed, px = 0, py = 0) {
  const nx = px ? Math.max(1, Math.round(px / cx)) : 0, ny = py ? Math.max(1, Math.round(py / cy)) : 0;
  const u = x / (nx ? px / nx : cx), v = y / (ny ? py / ny : cy);
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const at = (a, b) => hash((nx ? ((a % nx) + nx) % nx : a) + seed * 131, ny ? ((b % ny) + ny) % ny : b);
  return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
}

function buf(W, H, wrap = true) {
  W = Math.max(1, Math.round(W)); H = Math.max(1, Math.round(H));
  const d = new Uint8ClampedArray(W * H * 4);
  const set = (x, y, c) => {
    x = Math.floor(x); y = Math.floor(y);
    if (y < 0 || y >= H) return;
    if (x < 0 || x >= W) { if (!wrap) return; x = ((x % W) + W) % W; }
    const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  };
  const rect = (x, y, w, h, c) => {
    const x0 = Math.round(x), y0 = Math.round(y), x1 = x0 + Math.max(1, Math.round(w)), y1 = y0 + Math.max(1, Math.round(h));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) set(i, j, c);
  };
  const line = (x0, y0, x1, y1, c, th = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) rect(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, th, th, c);
  };
  const canvas = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0); return cv; };
  const get = (x, y) => { const i = (Math.floor(y) * W + Math.floor(x)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  return { W, H, set, get, rect, line, canvas };
}

const HAZE = [182, 190, 176];
const LEAF = {
  oak: [[42, 62, 58], [60, 86, 60], [86, 114, 62], [122, 142, 66], [174, 172, 80]],
  poplar: [[44, 68, 62], [62, 92, 68], [90, 118, 70], [134, 150, 76]],
  fruit: [[52, 76, 52], [78, 106, 58], [112, 136, 64], [158, 166, 74]],
  bush: [[56, 72, 50], [84, 102, 56], [118, 132, 62], [164, 162, 76]],
  pine: [[36, 58, 62], [46, 74, 68], [66, 94, 72], [102, 122, 76]],
};
const BARK = [78, 56, 48], BARK_LIT = [138, 102, 68];

function clump(B, cx, cy, rx, ry, ramp, seed, cut = 2) {
  rx = Math.max(1.5, rx); ry = Math.max(1.5, ry);
  for (let y = Math.floor(cy - ry * 1.2); y <= cy + ry * 1.2; y++) {
    if (y > cy + ry * cut) break;
    for (let x = Math.floor(cx - rx * 1.2); x <= cx + rx * 1.2; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, a = Math.atan2(ny, nx);
      const d = Math.sqrt(nx * nx + ny * ny) / (1 + 0.09 * Math.sin(a * 5 + seed) + 0.09 * Math.sin(a * 11 + seed * 2.7));
      if (d > 1) continue;
      B.set(x, y, pick(ramp, 0.46 + (nx * 0.46 - ny * 0.6) * 0.6 + (noise(x, y, 4, 3, seed | 0) - 0.5) * 0.7 + (bayer(x, y) - 0.5) * 0.16));
    }
  }
}

let LV = 4, laneLv = 4;
export const setLaneLevel = (lv) => { laneLv = lv; };
const EARTH = [[66, 48, 44], [98, 72, 56], [132, 100, 70], [168, 132, 90], [204, 170, 120]];
const GRASSED = [0, 0.37, 0.5, 0.62, 1];   // noise threshold under which the ground is grassed over (about 0 / 1/5 / half / 4/5 / all of it)
function soil(c, x, y, seed) {
  if (LV >= 4) return c;
  const g = noise(x, y, 70, 18, seed + 90) * 0.7 + noise(x, y, 9, 5, seed + 91) * 0.3 + (bayer(x, y) - 0.5) * 0.06;
  if (g < GRASSED[LV]) return mix(c, [162, 156, 84], 0.34 - LV * 0.09);   // young grass is paler and yellower
  const l = (c[0] * 0.35 + c[1] * 0.5 + c[2] * 0.15) / 215, e = mix(pick(EARTH, l), c, 0.2);
  const s = noise(x, y, 46, 12, seed + 92) * 0.6 + noise(x, y, 4, 3, seed + 93) * 0.4;   // the first sprouts, in thin patches
  return s > 0.62 && bayer(x + 1, y) < (s - 0.6) * (LV ? 6 : 2.5) ? mix(e, [142, 160, 84], 0.66) : e;
}
function bareTree(B, x, base, h, seed, air, buds) {
  const dk = mix([84, 66, 58], HAZE, air), lt = mix([150, 118, 86], HAZE, air), lf = mix([150, 176, 86], HAZE, air);
  const limb = (px, py, a, len, th, d) => {
    const qx = px + Math.cos(a) * len, qy = py - Math.sin(a) * len;
    B.line(px, py, qx, qy, dk, Math.max(1, th)); if (th > 1.5) B.line(px + th * 0.4, py, qx + th * 0.3, qy, lt, 1);
    if (d > 3 || len < 3) { if (hash(seed + d, qx | 0) < buds) B.rect(qx - 1, qy - 1, 2, 2, lf); return; }
    const n = 2 + (hash(seed, d * 7 + (qx | 0)) < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) limb(qx, qy, a + (i - (n - 1) / 2) * 0.75 + (hash(seed + i, d + (qy | 0)) - 0.5) * 0.5, len * (0.6 + hash(seed + i * 3, d) * 0.22), th * 0.62, d + 1);
  };
  limb(x, base, Math.PI / 2 + (hash(seed, 1) - 0.5) * 0.25, h * 0.36, Math.max(1, h * 0.075), 0);
}
const LEAFED = [0, 0.1, 0.4, 0.76, 1], SAPPED = [0.12, 0.3, 0.32, 0.18, 0], BARE = [0.36, 0.3, 0.16, 0.06, 0];
function tree(B, kind, x, base, h, seed, air = 0) {
  if (LV >= 4) return treeFull(B, kind, x, base, h, seed, air);
  const q = hash(Math.round(x * 3) + 17, (seed | 0) + 5);
  if (kind === 'sapling') { if (q < 0.4 + LV * 0.2) treeFull(B, kind, x, base, h * 0.85, seed, air); return; }
  if (kind === 'bush') { if (q < [0.08, 0.22, 0.5, 0.78][LV]) treeFull(B, kind, x, base, h * (0.55 + LV * 0.11), seed, air); return; }
  if (kind === 'pine') { if (q < LEAFED[LV]) treeFull(B, kind, x, base, h * (0.8 + LV * 0.05), seed, air); else if (q < LEAFED[LV] + BARE[LV] * 0.6) bareTree(B, x, base, h * 1.1, seed, air, 0); return; }
  if (q < LEAFED[LV]) treeFull(B, kind, x, base, h * (0.76 + LV * 0.06), seed, air);
  else if (q < LEAFED[LV] + SAPPED[LV]) treeFull(B, 'sapling', x, base, Math.min(24, h * 0.42), seed, air);
  else if (q < LEAFED[LV] + SAPPED[LV] + BARE[LV]) bareTree(B, x, base, h * 0.82, seed, air, 0.08 + LV * 0.14);
}
function treeFull(B, kind, x, base, h, seed, air = 0) {
  const R = (ramp) => (air ? ramp.map((c) => mix(c, HAZE, air)) : ramp);
  const dk = mix(BARK, HAZE, air), lt = mix(BARK_LIT, HAZE, air);
  const trunk = (th, w) => { w = Math.max(1, Math.round(w)); B.rect(x - w / 2, base - th, w, th, dk); if (w > 1) B.rect(x + w / 2 - Math.max(1, w * 0.35), base - th, Math.max(1, w * 0.35), th, lt); };
  if (kind === 'oak') {
    const w = Math.max(2, h * 0.1); trunk(h * 0.46, w); B.rect(x - w, base - 2, w * 2, 2, dk);
    B.line(x, base - h * 0.34, x - h * 0.2, base - h * 0.54, dk, Math.max(1, w * 0.45)); B.line(x, base - h * 0.4, x + h * 0.2, base - h * 0.6, lt, Math.max(1, w * 0.4));
    const cy = base - h * 0.66;
    [[-0.26, 0.08, 0.62], [0.28, 0.08, 0.6], [-0.02, 0.1, 0.72], [-0.18, -0.13, 0.62], [0.16, -0.17, 0.64], [0.0, -0.26, 0.52]]
      .forEach(([dx, dy, q], i) => clump(B, x + dx * h, cy + dy * h, q * h * 0.35, q * h * 0.27, R(LEAF.oak), seed + i * 3));
  } else if (kind === 'poplar') {
    trunk(h * 0.22, h * 0.05);
    clump(B, x, base - h * 0.56, h * 0.11, h * 0.43, R(LEAF.poplar), seed); clump(B, x + h * 0.02, base - h * 0.36, h * 0.13, h * 0.22, R(LEAF.poplar), seed + 3);
  } else if (kind === 'fruit') {
    trunk(h * 0.42, h * 0.09);
    const cy = base - h * 0.66;
    clump(B, x - h * 0.16, cy + h * 0.05, h * 0.3, h * 0.25, R(LEAF.fruit), seed); clump(B, x + h * 0.18, cy + h * 0.02, h * 0.28, h * 0.26, R(LEAF.fruit), seed + 5); clump(B, x, cy - h * 0.1, h * 0.27, h * 0.22, R(LEAF.fruit), seed + 9);
    const dot = mix([228, 112, 70], HAZE, air), dot2 = mix([250, 178, 100], HAZE, air);
    for (let i = 0; i < h * 0.22; i++) { const px = x + (hash(seed, i) - 0.5) * h * 0.7, py = cy + (hash(i, seed + 7) - 0.5) * h * 0.38; B.rect(px, py, 2, 2, dot); B.set(px + 1, py, dot2); }
  } else if (kind === 'bush') {
    [[-0.5, 0.72], [0.5, 0.78], [0, 1]].forEach(([dx, q], i) => clump(B, x + dx * h, base - h * q * 0.42, h * q * 0.56, h * q * 0.52, R(LEAF.bush), seed + i * 5, 0.75));
  } else if (kind === 'sapling') {
    B.rect(x, base - h * 0.7, 1, h * 0.7, lt); B.rect(x + 3, base - h * 0.48, 1, h * 0.48, mix([168, 138, 92], HAZE, air)); B.line(x, base - h * 0.36, x + 3, base - h * 0.42, dk);
    clump(B, x, base - h * 0.78, h * 0.2, h * 0.2, R(LEAF.fruit), seed); clump(B, x - h * 0.14, base - h * 0.56, h * 0.13, h * 0.11, R(LEAF.fruit), seed + 4);
  } else {
    trunk(h * 0.14, h * 0.07);
    const ramp = R(LEAF.pine), top = base - h, n = h * 0.88, tier = Math.max(3, h * 0.24);
    for (let j = 0; j < n; j++) {
      const half = h * 0.25 * (j / n) * (0.68 + 0.42 * ((j % tier) / tier)) + 0.6;
      for (let i = -Math.round(half); i <= Math.round(half); i++) B.set(x + i, top + j, ramp[i > half * 0.45 ? 3 : i > 0 ? 2 : i > -half * 0.55 ? 1 : 0]);
    }
  }
}

const swell = (W, H, lo, hi, a, b, ph) => (x) => H - H * (lo + (hi - lo) * (Math.sin(x / W * TAU * a + ph) * 0.62 + Math.sin(x / W * TAU * b + ph * 2.3) * 0.38 + 1) / 2);
function land(B, ys, ramp, seed, fade = 0, fadeTo = HAZE) {
  const W = B.W, H = B.H;
  for (let x = 0; x < W; x++) {
    const top = Math.round(ys(x)), slope = (ys(x + 12) - ys(x - 12)) / 24;   // >0: falls to the right, so it faces the sun
    for (let y = top; y < H; y++) {
      const depth = (y - top) / H, l = 0.52 + clamp(slope * 1.5, -0.28, 0.3) - Math.min(0.2, depth * 0.42)
        + (noise(x, y, 22, 9, seed, W) - 0.5) * 0.46 + (noise(x, y, 4, 3, seed + 1, W) - 0.5) * 0.3 + (bayer(x, y) - 0.5) * 0.14;
      const c = soil(pick(ramp, l), x, y, seed);
      B.set(x, y, fade && bayer(x + 1, y + 2) < (y - (H - fade)) / fade * 0.6 ? fadeTo : c);
    }
    const h = hash(x, seed + 5);
    if (h < [0.05, 0.1, 0.21, 0.29, 0.34][LV]) B.rect(x, top - 1 - (h < 0.1 ? 1 : 0), 1, 2 + (h < 0.1 ? 1 : 0), pick(ramp, 0.5 + slope * 1.5));
  }
}

const FIELDS = [
  [[150, 126, 76], [184, 154, 86], [216, 184, 100]],   // ripe wheat
  [[86, 116, 66], [112, 140, 68], [144, 164, 76]],     // young crop
  [[64, 100, 80], [82, 120, 86], [106, 142, 92]],      // beets, blue-green
  [[110, 82, 66], [136, 102, 74], [164, 126, 84]],     // ploughed
  [[124, 104, 134], [150, 124, 146], [182, 150, 156]], // a flower field
];
function fields(B, ys, r, o0, o1, seed, air = 0) {
  const W = B.W;
  let prev = -1;
  for (let x0 = r() * 80; x0 < W - 40;) {
    const w = 50 + r() * 120, gap = r() < 0.55 ? 30 + r() * 90 : 3;
    let k = Math.floor(r() * FIELDS.length); if (k === prev) k = (k + 1) % FIELDS.length; prev = k; 
    const q = hash(x0 | 0, seed + 71), grown = q < [0, 0, 0.45, 0.8, 1][LV], sprout = !grown && hash(seed + 72, x0 | 0) < [0, 0.45, 0.8, 1, 0][LV];
    if (!grown) k = 3;   // still only ploughed, with or without the first rows
    const ramp = air ? FIELDS[k].map((c) => mix(c, HAZE, air)) : FIELDS[k], shear = (r() - 0.5) * 2.4, fs = r() < 0.5 ? 0.9 : -0.9, step = 4 + Math.floor(r() * 3);
    for (let x = Math.floor(x0); x < x0 + w; x++) {
      const top = ys(x) + o0, bot = ys(x) + o1 + (noise(x, 0, 30, 30, seed) - 0.5) * 8;
      for (let y = Math.round(top); y < bot; y++) {
        const xs = x + (y - top) * shear, slope = (ys(x + 12) - ys(x - 12)) / 24;
        const furrow = (((x + y * fs * 2.2) % step) + step) % step < 1.4;
        B.set(xs, y, sprout && furrow && (x + y) % 3 < 2 ? mix([148, 178, 84], HAZE, air) : pick(ramp, 0.55 + clamp(slope * 1.3, -0.25, 0.3) + (furrow ? -0.34 : 0.04) + (noise(x, y, 5, 3, seed + 2) - 0.5) * 0.32 + (bayer(x, y) - 0.5) * 0.14));
      }
    }
    if (grown) for (let y = o0; y < o1; y += 4) { const x = x0 + (y - o0) * shear; clump(B, x + (hash(y, seed) - 0.5) * 3, ys(x0) + y, 3 + hash(seed, y) * 2, 3, air ? LEAF.bush.map((c) => mix(c, HAZE, air)) : LEAF.bush, seed + y); }
    x0 += w + gap;
  }
}

function stoneWall(B, r, x0, x1, ys, high, seed, base = [156, 142, 116]) {
  const cr = Math.max(2, Math.round(high / 3));
  for (let row = 0; row * cr < high; row++) {
    for (let x = x0 - (row % 2) * cr; x < x1;) {
      const w = cr + Math.round(r() * cr * 1.4), top = ys(x + w / 2) - (row + 1) * cr, t = 0.84 + r() * 0.3;
      const a = Math.max(x0, x), b = Math.min(x1, x + w);
      if (b - a > 1) {
        const c = [base[0] * t, base[1] * t, base[2] * t];
        B.rect(a, top, b - a, cr + 1, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.62]); B.rect(a, top, b - a - 1, cr - 1, c);
        B.rect(a + 1, top, b - a - 2, 1, mix(c, [255, 232, 180], 0.42)); B.rect(b - 2, top, 1, cr - 1, mix(c, [255, 232, 180], 0.28));
        if (hash(x | 0, row + seed) < 0.18) B.rect(a + 1, top, 2 + r() * 3, 2, [112, 128, 66]);   // moss
      }
      x += w;
    }
  }
}

const ROOFS = [[[120, 62, 56], [166, 88, 66], [206, 124, 82]], [[66, 74, 100], [90, 102, 126], [126, 140, 156]], [[96, 72, 52], [134, 102, 66], [176, 138, 84]], [[82, 92, 70], [110, 122, 82], [150, 154, 96]]];
function smoke(B, x, y, n, seed) {
  for (let i = 0; i < n; i++) {
    const q = i / n, px = x + q * q * n * 5 + (hash(seed, i) - 0.5) * 4, py = y - i * 5 - 3, rad = 2 + i * 0.9;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad * 1.3; dx <= rad * 1.3; dx++) {
      if ((dx / 1.3) ** 2 + dy * dy > rad * rad || bayer(px + dx, py + dy) < q * 0.8) continue;
      B.set(px + dx, py + dy, dx - dy > 0 ? [232, 222, 206] : [182, 176, 182]);
    }
  }
}
function cottage(B, x, base, w, h, seed, o = {}) {
  const r = seeded(9000 + seed), air = o.air || 0, A = (c) => (air ? mix(c, HAZE, air) : c);
  const roof = ROOFS[o.roof !== undefined ? o.roof : Math.floor(r() * ROOFS.length)].map(A), plaster = o.plaster !== undefined ? o.plaster : r() < 0.45;
  const front = A(plaster ? [190, 172, 154] : [144, 110, 84]), side = A(plaster ? [240, 220, 180] : [204, 162, 108]);
  const sw = Math.round(w * 0.34), eave = base - Math.round(h * 0.54), ridge = base - h, xs = x + w, small = w < 34;
  B.rect(x, eave, w, base - eave, front); B.rect(xs, eave, sw, base - eave, side);
  for (let j = eave; j <= base; j++) { const half = sw / 2 * (j - (ridge + 2)) / (eave - ridge - 2); if (half > 0) B.rect(xs + sw / 2 - half, j, half * 2, 1, side); }
  for (let j = ridge + 2; j < eave; j++) { const half = sw / 2 * (j - ridge - 2) / Math.max(1, eave - ridge - 2); B.rect(xs + sw / 2 - half, j, half * 2 + 1, 1, side); }   // the gable
  for (let i = x + 3; i < xs + sw; i += 4) for (let j = eave; j < base; j++) if (!plaster || hash(i, j + seed) < 0.06) B.set(i + (plaster ? r() * 3 : 0), j, [(i < xs ? front : side)[0] * 0.82, (i < xs ? front : side)[1] * 0.8, (i < xs ? front : side)[2] * 0.82]);
  for (let i = 0; i < w * h * 0.02; i++) B.rect(x + r() * (w + sw - 2), eave + r() * (base - eave - 2), 2, 1, A(plaster ? [160, 146, 134] : [112, 84, 68]));
  const rh = eave - ridge;
  for (let j = 0; j <= rh; j++) {
    const q = j / rh, left = x - 3 + (1 - q) * w * 0.16, right = xs - 1 + q * 3 + (1 - q) * sw / 2;
    for (let i = Math.round(left); i <= right; i++) {
      const course = j % 4, joint = ((i + Math.floor(j / 4) * 3) % 6 + 6) % 6 === 0;
      B.set(i, ridge + j, course === 3 || joint ? roof[0] : course === 0 || i > right - w * 0.28 ? roof[2] : roof[1]);
    }
    B.rect(right + 1, ridge + j, 2, 1, mix(roof[2], [255, 236, 190], 0.35));
  }
  B.line(x - 3 + w * 0.16, ridge, xs - 1 + sw / 2, ridge, roof[2]);
  B.rect(x, eave + 1, w, 2, [front[0] * 0.56, front[1] * 0.52, front[2] * 0.62]);   // shade under the eave
  for (let i = x; i < xs + sw; i += 5) { const sh = 3 + (hash(i, seed) < 0.5 ? 1 : 0); B.rect(i, base - sh, 4, sh - 1, A(i < xs ? [112, 106, 106] : [166, 150, 128])); B.rect(i, base - sh, 4, 1, A([190, 176, 150])); B.rect(i, base - 1, 5, 1, A([76, 68, 70])); }
  if (o.chimney !== false) {
    const cx = x + w * (0.2 + r() * 0.5), ch = Math.round(h * 0.16);
    B.rect(cx, ridge - ch + 3, Math.max(3, w * 0.1), ch, A([128, 92, 80])); B.rect(cx + Math.max(3, w * 0.1) - 2, ridge - ch + 3, 2, ch, A([178, 130, 98])); B.rect(cx - 1, ridge - ch + 2, Math.max(3, w * 0.1) + 2, 2, A([92, 72, 68]));
    if (o.smoke !== false) smoke(B, cx + 2, ridge - ch, small ? 4 : 6, seed);
  }
  const ww = small ? 4 : 8, wh = small ? 5 : 10, wy = eave + (small ? 4 : 7), lit = A([255, 210, 118]), lit2 = A([232, 150, 84]), frame = A([66, 46, 44]);
  const win = (px) => {
    B.rect(px - 1, wy - 1, ww + 2, wh + 2, frame); B.rect(px, wy, ww, wh, lit); B.rect(px, wy + Math.round(wh * 0.55), ww, Math.round(wh * 0.45), lit2);
    if (!small) { B.rect(px + ww / 2 - 1, wy, 1, wh, frame); B.rect(px, wy + wh / 2 - 1, ww, 1, frame); B.rect(px - 2, wy + wh + 1, ww + 4, 3, A([116, 78, 56]));
      for (let i = 0; i < 5; i++) { B.rect(px - 1 + i * 2.2, wy + wh - 1 + (i % 2), 2, 2, A([92, 122, 62])); B.set(px - 1 + i * 2.2, wy + wh - 2 + (i % 3), A([[224, 76, 82], [246, 232, 214], [236, 140, 170]][(seed + i) % 3])); } }
  };
  win(x + Math.round(w * 0.12)); win(x + Math.round(w * 0.66));
  const dw = small ? 5 : 9, dh = small ? 8 : Math.round(h * 0.3), dx = x + Math.round(w * 0.4);
  B.rect(dx - 1, base - dh - 2, dw + 2, dh + 1, frame); B.rect(dx, base - dh - 1, dw, dh, A([116, 76, 56])); for (let i = 2; i < dw; i += 3) B.rect(dx + i, base - dh - 1, 1, dh, A([86, 56, 46]));
  B.set(dx + dw - 2, base - dh / 2, A([255, 220, 140])); B.rect(dx - 2, base - 2, dw + 4, 2, A([178, 166, 144]));
  if (!small) B.rect(xs + sw * 0.3, wy + 1, 5, 7, lit2);
}

function glassHouse(B, r, x, base, w, h, broken) {
  const eave = base - Math.round(h * 0.6), peak = base - h, mid = x + w / 2;
  const roofY = (cx) => Math.round(eave - (eave - peak) * Math.max(0, 1 - Math.abs(cx - mid) / (w / 2)));
  for (let cx = x; cx < x + w; cx++) {
    const top = roofY(cx);
    for (let y = top; y < base; y++) {
      const q = (y - peak) / h, band = (((cx + y) % 34) + 34) % 34 < 7;
      let c = q < 0.45 ? mix([118, 160, 190], [192, 208, 204], q / 0.45) : mix([206, 200, 176], [236, 190, 126], (q - 0.45) / 0.55);
      if (band) c = mix(c, [255, 244, 220], 0.34);
      B.set(cx, y, cx < mid ? [c[0] * 0.86, c[1] * 0.86, c[2] * 0.9] : c);
    }
  }
  for (let cx = x + 4; cx < x + w - 4; cx += 5) { const ph = 4 + Math.floor(r() * h * 0.2); B.rect(cx, base - 5 - ph, 1, ph, [84, 106, 62]); clump(B, cx, base - 5 - ph, 2.5, 2.5, LEAF.fruit, cx); }
  B.rect(x + 2, base - 6, w - 4, 3, [118, 82, 58]);
  const frame = [70, 90, 88], lit = [198, 206, 180];
  for (let cx = x; cx <= x + w; cx += Math.max(8, Math.round(w / 8))) { const px = Math.min(cx, x + w - 1); B.line(px, roofY(px), px, base - 1, frame); B.line(px + 1, roofY(px) + 1, px + 1, base - 1, lit); }
  B.rect(x, eave, w, 1, frame); B.rect(x, base - Math.round(h * 0.3), w, 1, frame);
  B.line(x, eave, mid, peak, frame, 2); B.line(mid, peak, x + w - 1, eave, lit, 2); B.rect(x + w - 2, eave, 2, base - eave, lit); B.rect(x, eave, 2, base - eave, frame);
  B.rect(x - 2, base - 3, w + 4, 3, [120, 108, 92]); B.rect(x - 2, base - 3, w + 4, 1, [184, 168, 132]);
  const gx = Math.round(x + w * 0.72), gy = roofY(gx) + 7;   // the sun caught on one pane
  for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 4 || i % 2 === 0) { B.set(gx + i, gy, [255, 250, 226]); B.set(gx, gy + i, [255, 250, 226]); } }
  B.rect(gx - 1, gy - 1, 3, 3, [255, 255, 244]);
  if (broken) for (const [dx, dy] of [[0.18, 0.5], [0.6, 0.36], [0.76, 0.6]]) { B.rect(x + w * dx, base - h * dy, 9, 11, [74, 72, 64]); B.line(x + w * dx, base - h * dy, x + w * dx + 4, base - h * dy + 5, [206, 214, 200]); }
}

function brook(B, r, cx, top, seed) {
  const H = B.H;
  for (let y = Math.round(top); y < H; y++) {
    const q = (y - top) / (H - top), half = 10 + q * 26, x = cx + Math.sin(q * 4 + seed) * 8;
    B.rect(x - half - 3, y, 3, 1, [92, 96, 58]); B.rect(x + half, y, 3, 1, [186, 168, 108]);
    for (let i = Math.round(x - half); i < x + half; i++) {
      const s = noise(i, y, 14, 2, seed + 3);
      B.set(i, y, s > 0.66 ? [244, 220, 170] : s > 0.5 ? [182, 204, 204] : s > 0.3 ? [126, 168, 188] : [92, 132, 158]);
    }
  }
  const by = H - Math.round((H - top) * 0.45), x0 = cx - 46, x1 = cx + 46;
  for (let x = x0; x <= x1; x++) {
    const t = (x - cx) / 46, deck = by - 12 - (1 - t * t) * 9, arch = Math.abs(t) < 0.62 ? by + 5 - Math.sqrt(1 - (t / 0.62) ** 2) * 14 : by + 8;
    for (let y = Math.round(deck); y < arch; y++) { const k = ((x + ((y / 4) | 0) * 3) % 7 === 0 || y % 4 === 0) ? 0.68 : t > 0.2 ? 1.14 : 0.94; B.set(x, y, [164 * k, 146 * k, 122 * k]); }
    B.set(x, deck, [236, 214, 160]); B.set(x, deck - 1, [236, 214, 160]);
    if ((x - x0) % 9 === 0) B.rect(x, deck - 8, 2, 8, [110, 82, 62]);
    B.set(x, deck - 8, [160, 120, 80]);
  }
}

function laundry(B, x, base, seed) {
  const post = (px) => { B.rect(px, base - 36, 3, 36, [104, 76, 56]); B.rect(px + 2, base - 36, 1, 36, [180, 138, 90]); };
  post(x); post(x + 92);
  const rope = (i) => base - 34 + Math.sin(i / 92 * Math.PI) * 5;
  for (let i = 0; i <= 92; i++) B.set(x + i, rope(i), [70, 58, 56]);
  [[8, 14, 18, [240, 234, 222]], [27, 12, 14, [206, 84, 74]], [44, 18, 20, [112, 140, 190]], [68, 13, 15, [232, 188, 92]]].forEach(([o, w, h, c], k) => {
    for (let i = 0; i < w; i++) {
      const fold = Math.sin((i + k) * 0.9), hh = h + Math.round(Math.sin(i * 0.5 + seed + k) * 1.6);
      for (let j = 0; j < hh; j++) B.set(x + o + i + Math.round(j / hh * 2), rope(o + i) + j, fold < -0.3 ? [c[0] * 0.74, c[1] * 0.72, c[2] * 0.8] : fold > 0.5 ? mix(c, [255, 244, 214], 0.3) : c);
    }
    B.rect(x + o, rope(o) - 1, 2, 3, [96, 70, 52]); B.rect(x + o + w - 2, rope(o + w) - 1, 2, 3, [96, 70, 52]);
  });
  B.rect(x + 56, base - 8, 14, 8, [164, 122, 76]); for (let i = 0; i < 14; i += 3) B.rect(x + 56 + i, base - 8, 1, 8, [116, 82, 56]); B.rect(x + 58, base - 10, 10, 3, [226, 220, 210]);
}

function hives(B, r, x, base) {
  for (let i = 0; i < 4; i++) {
    const px = x + i * 19 + (i % 2) * 3, h = 14 + (i % 3) * 3;
    B.rect(px + 1, base - 5, 2, 5, [92, 68, 52]); B.rect(px + 10, base - 5, 2, 5, [92, 68, 52]);
    const c = [[232, 214, 176], [206, 160, 96], [176, 196, 200], [232, 214, 176]][i];
    B.rect(px, base - 5 - h, 13, h, [c[0] * 0.78, c[1] * 0.76, c[2] * 0.8]); B.rect(px + 7, base - 5 - h, 6, h, c);
    for (let y = base - 5 - h + 5; y < base - 6; y += 5) B.rect(px, y, 13, 1, [96, 76, 62]);
    B.rect(px - 2, base - 8 - h, 17, 3, [128, 84, 62]); B.rect(px + 2, base - 10 - h, 9, 2, [164, 108, 72]); B.rect(px + 5, base - 9, 3, 2, [58, 42, 40]);
  }
  for (let i = 0; i < 16; i++) { const bx = x - 8 + r() * 96, by = base - 14 - r() * 30; B.rect(bx, by, 2, 1, [252, 214, 90]); B.set(bx + 2, by, [62, 46, 40]); }
}

function scarecrow(B, x, base) {
  B.rect(x, base - 42, 3, 42, [110, 80, 58]); B.rect(x - 16, base - 32, 35, 3, [128, 94, 66]);
  for (let j = 0; j < 16; j++) B.rect(x - 7 - j * 0.3, base - 33 + j, 17 + j * 0.6, 1, j % 5 === 4 ? [80, 72, 112] : [112, 100, 140]);
  B.rect(x + 3, base - 33, 6, 16, [148, 134, 162]);
  B.rect(x - 4, base - 43, 11, 9, [224, 190, 130]); B.set(x - 1, base - 40, [66, 46, 44]); B.set(x + 4, base - 40, [66, 46, 44]);
  B.rect(x - 9, base - 45, 21, 2, [196, 150, 78]); B.rect(x - 4, base - 50, 11, 5, [222, 178, 92]); B.rect(x - 4, base - 46, 11, 1, [180, 70, 62]);
  B.rect(x - 5, base - 34, 13, 3, [206, 82, 70]); B.rect(x + 7, base - 31, 3, 9, [206, 82, 70]);
  for (const px of [x - 19, x - 16, x + 18, x + 21]) B.rect(px, base - 34 + (px % 3), 2, 7, [226, 196, 110]);
}

function crop(B, r, x0, x1, base, h, col) {
  for (let x = x0; x < x1; x += 2) {
    const q = h * (0.7 + r() * 0.5), lean = r() * 3 - 1;
    B.line(x, base, x + lean, base - q, [col[0] * 0.68, col[1] * 0.7, col[2] * 0.72]); B.rect(x + lean, base - q - 2, 2, 3, mix(col, [255, 236, 170], r() * 0.45));
  }
}

function flowers(B, r, x, y, n, spread) {
  const kept = n * [0, 0, 0.34, 0.7, 1][LV];
  const cols = [[232, 92, 90], [250, 236, 214], [244, 198, 92], [206, 150, 196]], c = cols[Math.floor(r() * cols.length)];
  for (let i = 0; i < n; i++) { const px = x + (r() - 0.5) * spread, py = y - r() * 5; if (i < kept) { B.rect(px, py, 1, 3, [86, 112, 58]); B.rect(px - 1, py - 1, 2, 2, c); } }
}

export function treeSprite(kind, W, H, h, seed) {
  LV = laneLv;
  const B = buf(W, H, false);
  tree(B, kind, W / 2, H - 1, h, seed);
  return B.canvas();
}

export function meadow({ W, H, seed, kind, green = 4 }) {
  LV = green;
  const r = seeded(seed), B = buf(W, H);
  const lush = [0.5, 0.65, 0.82, 1, 1.15][green];   // how thickly the trees stand (the tree road thickens it)
  if (kind === 'far') {
    const back = swell(W, H, 0.46, 0.9, 3, 8, 1.3), near = swell(W, H, 0.16, 0.56, 5, 11, 3.9);
    land(B, back, [[112, 140, 146], [124, 154, 150], [142, 168, 152], [170, 184, 148]], seed + 1, 30);
    for (let x = 0; x < W; x += 4) if (noise(x, 0, 60, 60, seed + 2, W) > 0.52 && r() < 0.8) tree(B, 'pine', x + r() * 3, back(x) + 4 + r() * 8, 6 + r() * 5, x, 0.45);
    land(B, near, [[96, 122, 104], [116, 140, 102], [142, 160, 102], [176, 178, 108], [206, 192, 120]], seed + 3, 24);
    fields(B, near, r, 7, 30, seed + 4, 0.4);
    for (let v = 0; v < 4; v++) {
      const x = 120 + v * W / 4 + r() * 160;
      for (let i = 0; i < 3 + (v % 2) * 2; i++) { const px = x + i * 13 + r() * 4; cottage(B, Math.round(px), Math.round(near(px) + 14 + (i % 2) * 4), 9, 12, v * 7 + i, { air: 0.3, smoke: false, chimney: false, roof: v % 4 }); }
      tree(B, 'poplar', x - 8, near(x - 8) + 14, 18, v, 0.35); tree(B, 'poplar', x + 58, near(x + 58) + 15, 14, v + 2, 0.35);
    }
    for (let i = 0; i < (W / 34) * lush; i++) { const x = r() * W; tree(B, r() < 0.6 ? 'bush' : 'pine', x, near(x) + 3 + r() * 20, 5 + r() * 5, i, 0.35); }
  } else if (kind === 'hill') {
    const back = swell(W, H, 0.4, 0.86, 4, 9, 0.4), front = swell(W, H, 0.1, 0.5, 5, 13, 2.2);
    land(B, back, [[76, 108, 100], [94, 126, 98], [116, 144, 94], [146, 164, 94], [186, 182, 102]], seed + 1);
    fields(B, back, r, 12, 42, seed + 2, 0.24);
    for (let x = 0; x < W; x += 6) if (noise(x, 0, 90, 90, seed + 3, W) > 1 - 0.46 * lush) {   // woods in dense patches, bare slopes between
      tree(B, r() < 0.55 ? 'pine' : 'oak', x + r() * 5, back(x) + 4 + r() * 10, 11 + r() * 9, x, 0.2);
      if (r() < 0.6) tree(B, 'bush', x + 3, back(x + 3) + 14 + r() * 8, 6 + r() * 4, x + 1, 0.2);
    }
    land(B, front, [[72, 100, 68], [94, 122, 66], [122, 146, 70], [158, 168, 78], [200, 188, 94]], seed + 4);
    fields(B, front, r, 8, 46, seed + 5, 0.06);
    stoneWall(B, r, 0, W, (x) => front(x) + H * 0.22, 6, seed);
    for (const px0 of [W * 0.16, W * 0.54, W * 0.86]) {   // paths winding down
      const top = front(px0);
      for (let y = top + 2; y < H; y++) { const q = (y - top) / (H - top), x = px0 + Math.sin(q * 5 + px0) * 12 + q * 26, w = 2 + q * 7; B.rect(x, y, w, 1, [196, 166, 112]); B.rect(x + w - 1, y, 2, 1, [236, 210, 150]); B.set(x - 1, y, [118, 102, 70]); }
    }
    [W * 0.3, W * 0.68].forEach((x, i) => { const base = Math.round(front(x) + 22); cottage(B, Math.round(x), base, 20, 26, 40 + i, { air: 0.12, roof: i }); tree(B, 'poplar', x - 7, base, 34, i, 0.08); tree(B, 'bush', x + 36, base, 9, i + 2, 0.08); });
    for (let i = 0; i < (W / 90) * lush; i++) { const x = r() * W, k = ['oak', 'fruit', 'bush', 'oak', 'sapling'][i % 5]; tree(B, k, x, front(x) + 7 + r() * 26, (k === 'bush' ? 8 : k === 'sapling' ? 12 : 17) + r() * 12, i * 7, 0.06); }
    for (let i = 0; i < 6; i++) tree(B, 'poplar', W * 0.43 + i * 15 + r() * 5, front(W * 0.43 + i * 15) + 10, 26 + r() * 10, i, 0.08);
  } else if (kind === 'houses') {
    const ys = swell(W, H, 0.1, 0.24, 4, 9, 5.1), base = H - Math.round(H * 0.08);
    land(B, ys, [[68, 94, 54], [90, 114, 56], [118, 136, 60], [152, 156, 68], [194, 180, 84]], seed + 1);
    const S = W / 8, at = (i, j = 0) => Math.round(i * S + 16 + j);
    cottage(B, at(0, 30), base, 54, Math.round(H * 0.72), 1, { roof: 0, plaster: false }); tree(B, 'oak', at(0, 4), base, H * 0.78, 3); tree(B, 'bush', at(0, 118), base, 13, 5); flowers(B, r, at(0, 135), base, 14, 40);
    if (green >= 3) {
      for (let i = 0; i < Math.round(3 + 2 * Math.min(1, lush)); i++) tree(B, 'fruit', at(1, 10 + i * 40 + r() * 8), base - (i % 2) * 4, H * (0.4 + r() * 0.14), 11 + i);
      B.line(at(1, 66), base, at(1, 78), base - 36, [150, 114, 76], 2); B.line(at(1, 80), base, at(1, 84), base - 36, [190, 150, 98], 2); for (let j = 6; j < 34; j += 6) B.line(at(1, 66) + j / 3, base - j, at(1, 80) + j / 9, base - j, [170, 132, 88]);
    } else {
      for (let i = 0; i < 4; i++) { const x = at(1, 14 + i * 44); B.rect(x - 7, base - 20, 2, 20, [140, 106, 74]); if (i < [1, 2, 4][green]) treeFull(B, 'sapling', x, base, 20 + (i % 3) * 3, 11 + i); }
      for (let j = 0; j < 4; j++) B.rect(at(1, 60) + j * 4, base - 3 - j * 3, 40 - j * 8, 3, j % 2 ? [120, 90, 66] : [152, 118, 82]);   // a low stack of poles
    }
    glassHouse(B, r, at(2, 14), base, 100, Math.round(H * 0.7), green === 0); if (green >= 2) glassHouse(B, r, at(2, 118), base, 58, Math.round(H * 0.52), false); else tree(B, 'sapling', at(2, 140), base, 26, 2);
    brook(B, r, at(3, 100), ys(at(3, 100)) + 2, 3); tree(B, 'bush', at(3, 36), base, 15, 8); tree(B, 'poplar', at(3, 176), base - 4, H * 0.66, 4);
    cottage(B, at(4, 10), base, 44, Math.round(H * 0.6), 2, { roof: 1, plaster: true }); laundry(B, at(4, 92), base, 1); flowers(B, r, at(4, 80), base, 10, 22);
    for (let i = 0; i < Math.round(5 * lush); i++) tree(B, 'poplar', at(5, 4 + i * 21 + r() * 6), base - 2, H * (0.56 + r() * 0.34), 21 + i);
    cottage(B, at(5, 130), base, 38, Math.round(H * 0.56), 3, { roof: 2, plaster: true }); tree(B, 'bush', at(5, 188), base, 11, 9);
    hives(B, r, at(6, 20), base); tree(B, 'oak', at(6, 136), base, H * 0.66, 31); tree(B, 'sapling', at(6, 180), base, 24, 6); flowers(B, r, at(6, 110), base, 22, 44);
    for (let k = 0; k < 4; k++) B.rect(at(7, 6) + k * 9, base - 3 - k * 4, S - 70 - k * 10, 2, [132, 100, 68]);
    crop(B, r, at(7, 8), at(7, 170), base, 16, [214, 180, 92]); scarecrow(B, at(7, 84), base - 2); cottage(B, at(7, 180), base, 30, Math.round(H * 0.46), 4, { roof: 3, plaster: false });
    for (let i = 0; i < 26; i++) { const x = r() * W; tree(B, 'bush', x, H - 1, 5 + r() * 4, 60 + i); }
    for (let x = 0, n = 0; x < W; n++) {   // wall stretches of uneven length and height, grass filling the gaps: no ruled base line
      const len = 50 + r() * 150, high = Math.round(H * (0.05 + r() * 0.08)), ph = r() * 6.3;
      stoneWall(B, r, x, Math.min(W, x + len), (px) => H + 2 + Math.sin(px * 0.045 + ph) * 3, high, seed + n, [150, 136, 112]);
      x += Math.round(len + 26 + r() * 90);
    }
    for (let i = 0; i < W / [24, 17, 10, 7, 5][LV]; i++) { const x = r() * W, h = 3 + r() * r() * H * 0.14; B.line(x, H - 1, x + (r() - 0.4) * 6, H - h, [88 + r() * 80, 112 + r() * 60, 56]); }
  } else {
    let n = 0;
    for (let x = 6; x < W - 70; n++) {
      const len = 110 + Math.floor(r() * 220), high = Math.round(H * (0.36 + r() * 0.18)), end = Math.min(W - 16, x + len);
      if (n % 3 === 2) {   // a stretch of rail fence
        for (let px = x; px < end; px += 22) { const q = H * 0.56 + r() * 4; B.rect(px, H - q, 4, q, [104, 76, 58]); B.rect(px + 3, H - q, 1, q, [198, 152, 98]); }
        for (const fy of [H * 0.44, H * 0.24]) { B.line(x, H - fy, end - 1, H - fy + (r() - 0.5) * 3, [138, 102, 70], 3); B.line(x, H - fy, end - 1, H - fy, [206, 164, 108]); }
      } else stoneWall(B, r, x, end, () => H, high, seed + n, [138, 126, 106]);
      x = end + 30 + Math.floor(r() * 120);
      if (n % 4 === 1) tree(B, 'bush', x - 20, H + 2, H * 0.42, n * 5);
      else flowers(B, r, x - 24, H - 3, 12, 38);
      for (let i = 0; i < [4, 7, 12, 17, 22][LV]; i++) { const bx = x - 40 + r() * 40, h = 6 + r() * H * 0.34, lean = (r() - 0.3) * 8; B.line(bx, H - 1, bx + lean, H - h, [118 + r() * 60, 136 + r() * 40, 64]); }
    }
  }
  return B.canvas();
}

const WOOD = [[60, 44, 44], [94, 68, 56], [132, 96, 68], [178, 134, 86]];
const NEWLEAF = [[88, 116, 56], [122, 152, 66], [160, 184, 82], [202, 210, 108]];
const LEAFSHAPES = [[[0, 0], [1, 0], [1, -1], [2, -1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]], [[0, 0], [1, 0], [0, -1]], [[0, 0], [1, 0], [2, 1], [1, 1], [0, -1]], [[0, 0], [-1, 1], [0, 1]], [[0, 0], [1, -1]]];
const bend = (p, t) => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * p[2] + t * t * p[4], u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]]; };
const lean = (p, t) => { const u = 1 - t; return Math.atan2(u * (p[3] - p[1]) + t * (p[5] - p[3]), u * (p[2] - p[0]) + t * (p[4] - p[2])); };
function bough(B, p, w0, w1, seed, back = 0) {
  const len = Math.hypot(p[2] - p[0], p[3] - p[1]) + Math.hypot(p[4] - p[2], p[5] - p[3]), n = Math.ceil(len * 2);
  const C = WOOD.map((c) => mix(c, [128, 144, 146], 0.06 + back));
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = bend(p, t), a = lean(p, t);
    let nx = -Math.sin(a), ny = Math.cos(a); if (nx - ny < 0) { nx = -nx; ny = -ny; }
    const rad = w0 + (w1 - w0) * Math.pow(t, 0.8);
    if (rad < 0.8) { B.set(x, y, C[1]); continue; }
    for (let d = -rad; d <= rad; d += 0.5) {
      const u = d / rad, px = x + nx * d, py = y + ny * d, grain = noise(t * len, d + 64, 8, 1.6, seed);
      let k = u > 0.52 ? 3 : u > 0.04 ? 2 : u > -0.56 ? 1 : 0;
      if (rad > 2.2) { if (grain < 0.33) k = Math.max(0, k - 1); else if (grain > 0.74) k = Math.min(3, k + 1); }
      B.set(px, py, C[k]);
    }
  }
}
function spray(B, x, y, R, ramp, seed, core, leaves) {
  const r = seeded(seed), list = [];
  if (core > 0) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.hypot(dx / (R * core), dy / (R * core * 0.66)) + (noise(x + dx, y + dy, 5, 4, seed) - 0.5) * 0.9;
    if (d < 1) B.set(x + dx, y + dy, ramp[dx * 0.5 - dy > R * 0.18 ? 2 : dx * 0.4 - dy > -R * 0.24 ? 1 : 0]);
  }
  for (let i = 0; i < R * R * leaves; i++) {
    const a = r() * TAU, q = Math.pow(r(), 0.55), dx = Math.cos(a) * q * R, dy = Math.sin(a) * q * R * 0.7;
    list.push([0.48 + (dx * 0.34 - dy * 0.82) / R * 0.62 + (r() - 0.5) * 0.34, x + dx, y + dy, Math.floor(r() * LEAFSHAPES.length)]);
  }
  list.sort((p, q) => p[0] - q[0]);
  for (const [l, px, py, k] of list) { const c = pick(ramp, l); for (const [ox, oy] of LEAFSHAPES[k]) B.set(px + ox, py + oy, c); }
}
const BOUGHS = [
  { p: [-6, -34, -44, -70, -122, -46], w: 7.5, leaf: [0, 0, 0, 1, 3], back: 0 },   // arches up and hangs
  { p: [3, -3, 17, -38, 120, -64], w: 8, leaf: [1, 2, 3, 3, 3], back: 0 },   // grows out of the foot of the trunk (its bark runs on from the trunk's) and leans out wide
  { p: [-6, -40, -24, -78, -96, -96], w: 7.5, leaf: [0, 0, 1, 3, 3], back: 0.1 },
  { p: [-1, -42, 16, -74, -10, -116], w: 8, leaf: [0, 1, 2, 3, 3], back: 0 },
  { p: [1, -46, 44, -68, 94, -102], w: 6.5, leaf: [0, 1, 2, 2, 3], back: 0.14 },
];
function greatOak(B, cx, base, green) {
  const limbs = BOUGHS.map((o, i) => ({ ...o, p: o.p.map((v, k) => v + (k % 2 ? base : cx)), i, twigs: [], tips: [] }));
  const r = seeded(4471);
  for (const L of limbs) {   // smaller boughs off each big one, turn and turn about, then twigs off those
    const p = L.p, len = Math.hypot(p[4] - p[0], p[5] - p[1]);
    [0.3, 0.52, 0.63, 0.81, 0.91].forEach((at, k) => {   // uneven steps and lengths, so it never reads as a comb
      const t = at + (r() - 0.5) * 0.09, [x, y] = bend(p, t), side = (k + L.i) % 2 ? 1 : -1;
      let a = lean(p, t) + side * (0.45 + r() * 0.85);
      if (Math.sin(a) > 0.34) a = lean(p, t) - side * (0.3 + r() * 0.6);   // few boughs grow down
      const l = len * (0.36 - t * 0.17) * (0.55 + r() * 0.95), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l - l * 0.22;
      const q = [x, y, x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55 + (r() - 0.5) * 12, ex, ey];
      L.twigs.push([q, Math.max(1.2, L.w * (1 - t) * 0.75 + 0.6), 0.45]); L.tips.push([ex, ey, k]);
      for (let j = 0; j < 3; j++) {
        const tt = 0.34 + j * 0.24 + r() * 0.1, [tx, ty] = bend(q, tt), b = lean(q, tt) + ((j % 2) ? 1 : -1) * (0.7 + r() * 0.5), m = l * (0.3 + r() * 0.22);
        const ux = tx + Math.cos(b) * m, uy = ty + Math.sin(b) * m - m * 0.3;
        L.twigs.push([[tx, ty, tx + Math.cos(b) * m * 0.6, ty + Math.sin(b) * m * 0.4 + 1, ux, uy], 1.1, 0.4]);
        L.tips.push([ux, uy, 5 + j + k]);
      }
    });
    L.tips.push([p[4], p[5], 0]);
  }
  const haze = (ramp, t) => ramp.map((c) => mix(c, [122, 146, 150], t));
  const deep = haze(LEAF.oak, 0.36), oak = haze(LEAF.oak, 0.06);
  [[-86, -82, 27], [52, -96, 29], [-22, -106, 26], [108, -62, 25], [-116, -48, 24], [18, -66, 30], [-54, -58, 27], [76, -44, 22], [-20, -40, 21]]
    .forEach(([dx, dy, s], i) => { if (green === 4 || (green === 3 && i % 3 === 1)) spray(B, cx + dx, base + dy, s, deep, 500 + i, 0.72, 0.2); });
  const wood = (L) => { for (const [q, w0, w1] of L.twigs) bough(B, q, w0, w1, 40 + L.i, L.back); bough(B, L.p, L.w, 0.7, 31 + L.i, L.back); };
  wood(limbs[2]); wood(limbs[4]);
  bough(B, [cx + 2, base + 3, cx - 9, base - 18, cx - 2, base - 46], 16, 8.4, 21);
  const roots = [[-7, -12, -15, 1, -40, 6, 7.5], [-3, -8, -7, 3, -18, 12, 5], [8, -13, 14, -1, 37, 5, 7], [4, -6, 8, 3, 12, 13, 4.5]];
  for (const [x0, y0, x1, y1, x2, y2, w] of roots) { bough(B, [cx + x0, base + y0 + 1, cx + x1, base + y1 + 1, cx + x2, base + y2 + 1], w * 0.8, 1, 26, -0.02); bough(B, [cx + x0, base + y0, cx + x1, base + y1, cx + x2, base + y2], w * 0.78, 0.7, 25); }
  wood(limbs[0]); wood(limbs[3]); wood(limbs[1]);
  for (const [dx, dy, a, b] of [[-4, -27, 2.8, 4.2], [-7, -8, 2.6, 3.4]]) for (let y = -b - 1; y <= b + 1; y++) for (let x = -a - 1; x <= a + 1; x++) {   // knots
    const d = Math.hypot(x / a, y / b);
    if (d < 0.55) B.set(cx + dx + x, base + dy + y, WOOD[0]); else if (d < 1.2) B.set(cx + dx + x, base + dy + y, x - y * 1.4 > 0 ? WOOD[0] : WOOD[3]);
  }
  const bunches = [];
  for (const L of limbs) {
    const st = L.leaf[green];
    if (!st) continue;
    for (const [x, y, k] of L.tips) {
      const main = k < 5, seed = 900 + L.i * 37 + bunches.length * 3, q = hash(seed, k);
      if (st === 1 && q < 0.42) continue;
      if (st === 2 && !main && q < 0.34) continue;
      bunches.push({ x, y, seed, st, back: L.back, R: (main ? 13 + q * 6 : 7 + q * 5) * [0, 0.55, 0.82, 1][st] });
    }
  }
  bunches.sort((p, q) => p.y - q.y);
  for (const m of bunches) {
    if (m.st === 1) spray(B, m.x, m.y, m.R, haze(NEWLEAF, 0.05), m.seed, 0, 0.2);
    else spray(B, m.x, m.y, m.R, m.back ? haze(oak, m.back) : oak, m.seed, m.st === 3 ? 0.56 : 0.4, m.st === 3 ? 0.36 : 0.26);
  }
  const tuft = green >= 2 ? [[70, 98, 62], [118, 142, 70], [170, 176, 82]] : [[88, 64, 50], [146, 112, 76], green ? [150, 170, 86] : [190, 158, 108]];
  const t = seeded(61);
  for (let i = 0; i < 44; i++) {   // low clumps: a clod lit on top, two short blades leaning apart
    const x = cx - 46 + t() * 94, y = base + 5 + t() * 10 + (Math.abs(x - cx) < 14 ? 3 : 0), hgt = 1 + t() * 3, cw = 3 + t() * 5, ink = tuft[1 + (i % 3 === 0 ? 1 : 0)];
    B.rect(x - cw / 2, y, cw, 2, tuft[0]); B.rect(x - cw / 2 + 1, y - 1, cw - 2, 1, tuft[1]);
    if (green || i % 3 === 0) { B.line(x, y - 1, x - 1 - t() * 2, y - 1 - hgt, ink); B.line(x + 1, y - 1, x + 2 + t() * 2, y - hgt, ink); }
  }
}

export function heart(w, h, green = 4) {
  LV = green;
  const B = buf(w, h, false), r = seeded(977), cx = Math.round(w * 0.5), HH = 260;   // HH sets the hill; anything h has beyond it is sky for the crown
  const dome = (x) => { const t = (x - cx) / (w * 0.5), k = Math.max(0, 1 - t * t); return h - HH * (0.02 + 0.46 * Math.pow(k, 1.25)) + (noise(x, 0, 30, 30, 7) - 0.5) * (green < 2 ? 4 : 8) * k; };
  const top = Math.round(dome(cx));
  const shadeW = [34, 52, 76, 104, 132][green];   // the oak's shade on the hill widens with its crown
  for (let x = 0; x < w; x++) {
    const y0 = Math.round(dome(x)), slope = (dome(x + 10) - dome(x - 10)) / 20, grain = green < 2 ? 0.14 : 0.3;
    for (let y = y0; y < h; y++) {
      const shade = Math.hypot((x - cx + 14) / shadeW, (y - top - 9) / 13);
      let l = 0.52 + clamp(slope * 0.8, -0.3, 0.3) - Math.min(0.16, (y - y0) / HH * 0.3) + (noise(x, y, 26, 9, 12) - 0.5) * (green < 2 ? 0.3 : 0.5) + (noise(x, y, 4, 3, 13) - 0.5) * grain + (bayer(x, y) - 0.5) * 0.12;
      if (shade + (bayer(x, y) - 0.5) * 0.3 < 1) l -= 0.24;
      if (green < 3 && y - y0 > 5 && (y - y0 + Math.round(noise(x, 0, 18, 18, 14) * 2)) % 9 < (green ? 1 : 2) && noise(x, y, 60, 30, 15) > 0.34 + green * 0.12) l -= 0.22;
      B.set(x, y, soil(pick([[70, 98, 74], [90, 118, 70], [118, 142, 72], [156, 166, 78], [202, 188, 96]], l), x, y, 12));
    }
    if (hash(x, 3) < [0, 0.04, 0.16, 0.27, 0.34][green]) B.rect(x, y0 - 1, 1, 2, [118, 142, 72]);
  }
  greatOak(B, cx, top, green);
  const limb = BOUGHS[1].p.map((v, k) => v + (k % 2 ? top : cx));
  const under = (x) => { let best = limb[1], gap = 1e9; for (let i = 0; i <= 60; i++) { const [px, py] = bend(limb, i / 60); if (Math.abs(px - x) < gap) { gap = Math.abs(px - x); best = py; } } return best + 3; };
  B.line(cx + 62, under(cx + 62), cx + 62, top + 6, [92, 70, 56]); B.line(cx + 74, under(cx + 74), cx + 74, top + 6, [150, 112, 74]); B.rect(cx + 59, top + 5, 19, 3, [196, 150, 96]);
  const house = (dx, lift, hw, hh, from, seed, o) => { if (green < from) return; const x = Math.round(cx + dx), y = Math.round(Math.max(dome(x), dome(x + hw * 1.3)) + lift); cottage(B, x, Math.min(h - 3, y), hw, hh, seed, o); };
  house(-112, 8, 20, 24, 1, 101, { roof: 0, air: 0.1 }); house(-66, 6, 22, 26, 0, 102, { roof: 2, air: 0.1 }); house(30, 8, 19, 23, 3, 103, { roof: 1, air: 0.1 }); house(96, 9, 22, 27, 2, 104, { roof: 0, air: 0.1 });
  for (let i = 0; i < 16; i++) { const x = cx - 150 + r() * 300; tree(B, ['bush', 'fruit', 'bush', 'poplar'][i % 4], x, dome(x) + 14 + r() * 16, [9, 20, 8, 28][i % 4] * (0.8 + r() * 0.4), 200 + i, 0.06); }
  for (let y = top + 16; y < h; y++) { const q = (y - top) / (h - top), x = cx + Math.sin(q * 7) * (8 + q * 24) - q * 20, pw = 2 + q * 8; B.rect(x, y, pw, 1, [204, 172, 116]); B.rect(x + pw - 2, y, 2, 1, [240, 212, 150]); B.set(x - 1, y, [112, 100, 68]); }
  house(-158, 30, 26, 31, 2, 111, { roof: 1 }); house(-104, 38, 30, 34, 0, 112, { roof: 0 }); house(-46, 42, 25, 30, 3, 113, { roof: 3 }); house(20, 40, 29, 33, 0, 114, { roof: 2 }); house(70, 36, 24, 29, 0, 115, { roof: 1 }); house(126, 32, 28, 32, 1, 116, { roof: 0 });
  const lush = [0.5, 0.65, 0.82, 1, 1.15][green];
  for (let i = 0; i < 12 * lush; i++) { const x = cx - 196 + r() * 392; tree(B, ['poplar', 'bush', 'oak', 'bush', 'fruit'][i % 5], x, h - 2 - r() * 10, [34, 10, 28, 9, 22][i % 5] * (0.8 + r() * 0.4), 300 + i); }
  return B.canvas();
}

export function meadowGround(ash, lv = 4) {   // canvas y grows with depth, so shapes are painted tall
  LV = lv;
  const W = 2048, H = 1024, B = buf(W, H), r = seeded(808);
  const DULL = [[84, 86, 58], [100, 98, 62], [118, 112, 66], [136, 124, 72], [154, 142, 82]], FRESH = [[52, 90, 50], [66, 112, 56], [86, 134, 60], [112, 152, 68], [146, 170, 82]];
  const GRASS = DULL.map((c, i) => c.map((v, k) => Math.round(v * ash + FRESH[i][k] * (1 - ash))));   // day 26 dry and ashy, day 30 green
  const SOIL = [[98, 74, 58], [118, 90, 66], [140, 108, 76], [162, 128, 88], [184, 150, 104]];
  const green = (x, y) => lv >= 4 || noise(x, y, 256, 256, 71, W, H) * 0.66 + noise(x, y, 32, 64, 72, W, H) * 0.34 + (bayer(x, y >> 1) - 0.5) * 0.08 < GRASSED[lv];
  const ASH = [[100, 92, 84], [114, 106, 96], [128, 120, 106], [144, 134, 118]];
  const cut = 0.2 + 0.36 * ash;
  const wrapY = (y) => ((y % H) + H) % H;
  const patch = (x, y) => noise(x, y, 256, 256, 5, W, H) * 0.6 + noise(x, y, 64, 128, 9, W, H) * 0.28 + noise(x, y, 16, 32, 15, W, H) * 0.12;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = patch(x, y) + (bayer(x, y >> 1) - 0.5) * 0.09, grain = (noise(x, y, 8, 16, 11, W, H) - 0.5) * 0.5 + (noise(x, y, 2, 8, 12, W, H) - 0.5) * 0.42 + (bayer(x, y >> 1) - 0.5) * 0.12;
    B.set(x, y, v < cut ? pick(ASH, 0.5 + grain) : pick(green(x, y) ? GRASS : SOIL, 0.5 + grain + (noise(x, y, 128, 128, 13, W, H) - 0.5) * 0.7));
  }
  const tuft = (x, y, i, cols) => {
    const n = 3 + (i % 3);
    for (let k = 0; k < n * 4 + 2; k++) if (hash(k, i + 3) > 0.45) for (let j = Math.floor(hash(i, k) * 4); j < 4; j++) B.set(x - 2 + k, wrapY(y - 4 + j), cols[0]);   // a ragged foot, not a dash
    for (let b = 0; b < n; b++) { const h = 8 + Math.floor(hash(i, b) * 13), lean = Math.round((hash(b, i) - 0.3) * 5); for (let j = 0; j < h; j++) { B.set(x + b * 4, wrapY(y + j), cols[j > h - 5 ? 2 : 1]); B.set(x + b * 4 + 1 + (j > h - 5 ? lean : 0), wrapY(y + j), cols[j > h - 5 ? 2 : 1]); } }
  };
  for (let i = 0; i < [620, 1000, 1600, 2200, 2600][lv]; i++) {
    const x = Math.round(r() * W), y = Math.round(r() * H), onAsh = patch(x, y) < cut;
    if (onAsh && r() < 0.72) continue;   // only the first shoots stand in the ash
    const dry = !onAsh && !green(x, y);
    if (dry && hash(i, 77) < 0.7 - lv * 0.12) continue;   // bare earth keeps only a few dry clumps and shoots
    tuft(x, y, i, onAsh ? [[86, 82, 68], [116, 128, 68], [164, 164, 84]] : dry ? [[92, 74, 54], [142, 122, 76], hash(i, 78) < 0.3 + lv * 0.2 ? [150, 172, 84] : [186, 162, 104]] : [[62, 76, 46], [112, 126, 62], r() < 0.2 ? [204, 184, 92] : [160, 164, 78]]);
  }
  for (let i = 0; i < 520; i++) {   // pebbles and cracks in the ash
    const x = Math.round(r() * W), y = Math.round(r() * H);
    if (patch(x, y) >= cut - 0.02) continue;
    if (i % 3) { const w = 3 + Math.floor(r() * 6); for (let k = 0; k < w; k++) for (let j = 0; j < 8; j++) B.set(x + k, wrapY(y + j), j < 3 ? [86, 78, 72] : j > 5 ? [178, 164, 142] : [146, 134, 116]); }
    else for (let k = 0, px = x; k < 26; k++) { px += Math.round(r() * 2 - 1); B.set(px, wrapY(y + k), [78, 70, 66]); B.set(px + 1, wrapY(y + k), [78, 70, 66]); }
  }
  for (let n = 0; n < [0, 0, 24, 56, 90][lv]; n++) {   // flower patches, thicker the deeper into the valley
    const cx = r() * W, cy = r() * H, col = [[224, 196, 100], [224, 220, 196], [208, 110, 96], [184, 148, 190]][n % 4];
    if (patch(cx, cy) < cut + 0.02 || r() < ash * 0.7) continue;
    for (let i = 0; i < 12; i++) { const x = Math.round(cx + (r() - 0.5) * 100), y = Math.round(cy + (r() - 0.5) * 100); for (let k = 0; k < 4; k++) { for (let j = -3; j < 0; j++) B.set(x + k, wrapY(y + j), [62, 76, 46]); for (let j = 0; j < 6; j++) B.set(x + k, wrapY(y + j), col); } }
  }
  return B.canvas();
}

export function meadowGrass(lv = 4) {
  const B = buf(128, 24);
  const C = [[84, 106, 62], [132, 156, 76], [184, 190, 94], [232, 218, 130]];
  for (let t = 0; t < 4; t++) {
    const r = seeded(940 + t), n = [2, 3, 4, 5, 6][lv] + Math.floor(r() * [2, 2, 3, 4, 4][lv]);
    for (let i = 0; i < n; i++) {
      const bx = t * 32 + 11 + r() * 10, h = 9 + r() * 12, lean = ((i / (n - 1)) - 0.5) * 2 * (6 + r() * 5);
      for (let k = 0; k <= h; k++) { const q = k / h, x = bx + lean * q * q, y = 23 - k + (q > 0.8 ? (q - 0.8) * Math.abs(lean) : 0); B.rect(x, y, q < 0.68 ? 2 : 1, 1, C[q < 0.22 ? 0 : q < 0.5 ? 1 : q < 0.84 ? 2 : 3]); }
    }
    if (t % 2 && lv >= 2) for (let i = 0; i < 3; i++) B.rect(t * 32 + 6 + r() * 20, 2 + r() * 8, 3, 3, t === 1 ? [252, 240, 214] : [240, 130, 110]);
  }
  return B.canvas();
}

function cumulus(w, h, seed, ramp, holes) {
  const B = buf(w, h, false), r = seeded(seed), P = [];
  const n = 7 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) / n, hump = Math.sin(q * Math.PI), rad = h * (0.16 + hump * 0.24 + r() * 0.1);
    P.push([w * 0.12 + q * w * 0.76 + (r() - 0.5) * w * 0.08, h * 0.82 - rad * (0.55 + r() * 0.5), rad * 1.15, rad]);
  }
  P.sort((a, b) => a[1] - b[1]);
  const floor = h * 0.84;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let hit = null;
    const wob = (noise(x, y, 11, 8, seed) - 0.5) * 0.34 + (noise(x, y, 4, 4, seed + 1) - 0.5) * 0.16;
    for (const p of P) { const nx = (x - p[0]) / p[2], ny = (y - p[1]) / p[3]; if (nx * nx + ny * ny < 1 + wob) hit = [nx, ny]; }
    const base = !hit && y > floor - 7 && y < floor + 3 && Math.abs(x - w / 2) < w * (0.46 - Math.abs(y - floor + 1) / h * 0.5);
    if (!hit && !base) continue;
    if (y > floor + 3 * noise(x, 0, 20, 20, seed + 2)) continue;
    const l = 0.56 + (hit ? (hit[0] * 0.46 - hit[1] * 0.62) * 0.55 : 0) - Math.max(0, y / h - 0.48) * 1.1 + (noise(x, y, 7, 5, seed + 3) - 0.5) * 0.22 + (bayer(x, y) - 0.5) * 0.14;
    if (holes && y > floor - 6 && bayer(x, y) < (y - floor + 6) / 10) continue;
    B.set(x, y, pick(ramp, l));
  }
  return B.canvas();
}
function mountains(W, H, dawn) {
  const B = buf(W, H), haze = dawn ? [214, 186, 186] : [206, 206, 188];
  const ramp = dawn ? [[108, 112, 160], [128, 126, 170], [158, 144, 178], [204, 172, 182], [244, 204, 188]] : [[108, 130, 166], [122, 144, 176], [142, 164, 188], [170, 186, 196], [212, 208, 196]];
  const ys = (x) => H - (58 + 58 * Math.abs(Math.sin(x / W * Math.PI * 5 + 0.7)) * (0.6 + 0.4 * Math.sin(x / W * TAU * 2 + 2)) + 20 * noise(x, 0, 60, 60, 41, W) + 7 * noise(x, 0, 14, 14, 42, W));
  for (let x = 0; x < W; x++) {
    const top = Math.round(ys(x)), slope = (ys(x + 9) - ys(x - 9)) / 18;
    for (let y = top; y < H; y++) {
      const gully = noise(x - (y - top) * 0.55, y, 17, 90, 43, W) - 0.5;
      const l = 0.44 + clamp(slope * 0.55, -0.24, 0.3) + gully * 0.7 + (bayer(x, y) - 0.5) * 0.14 + (noise(x, y, 4, 4, 44, W) - 0.5) * 0.14;
      let c = pick(ramp, l);
      if (y - top < Math.min(13, (H - top - 100) * 0.8) + gully * 34 * clamp((H - top - 100) / 16, 0, 1)) c = l > 0.5 ? [246, 230, 214] : [190, 192, 214];   // old snow on the high ones
      const h = Math.floor(((y - (H - 62)) / 58 + (noise(x, y, 40, 12, 45, W) - 0.5) * 0.16) * 6 + bayer(x + 2, y + 1));   // six thin veils of haze, their edges broken
      if (h > 0) c = mix(c, haze, Math.min(1, h / 6));
      B.set(x, y, c);
    }
  }
  return B.canvas();
}
function ridge(W, H, dawn) {
  const B = buf(W, H), r = seeded(612), haze = dawn ? [198, 172, 168] : [182, 192, 166];
  const tone = (c) => (dawn ? mix(c, [150, 120, 160], 0.22) : c);
  const ys = swell(W, H, 0.3, 0.74, 4, 9, 2.6);
  land(B, ys, [[80, 112, 122], [94, 128, 126], [112, 146, 128], [140, 164, 128], [176, 180, 130]].map(tone), 613);
  for (let x = 0; x < W; x += 3) {
    const n = noise(x, 0, 80, 80, 614, W);
    if (n > 0.44) for (let k = 0; k < 3; k++) { const px = x + r() * 4; tree(B, r() < 0.7 ? 'pine' : 'bush', px, ys(px) + 3 + k * 9 + r() * 6, 7 + r() * 6, x + k, 0.4); }
    else if (r() < 0.05) tree(B, 'poplar', x, ys(x) + 12, 14 + r() * 8, x, 0.4);
  }
  for (let x = 0; x < W; x++) for (let y = H - 30; y < H; y++) {
    const h = Math.floor((y - (H - 30)) / 30 * 5 + bayer(x, y));
    if (h > 0) B.set(x, y, mix(B.get(x, y), haze, Math.min(1, h / 5)));
  }
  return B.canvas();
}
function valleyFloor(W, H, dawn, lv, dry) {
  const B = buf(W, H), r = seeded(631), haze = dawn ? [210, 182, 170] : [204, 200, 160];
  const parched = [202, 174, 112];
  const cols = [[196, 178, 110], [134, 162, 104], [108, 146, 112], [166, 134, 104], [214, 194, 120], [150, 170, 100]].map((c) => mix(c, parched, dry * 0.55));
  const EARTHS = [[186, 152, 108], [168, 134, 96], [150, 116, 86], [176, 142, 104], [204, 172, 122], [156, 138, 96]];
  const top = swell(W, H, 0.72, 0.96, 3, 8, 4.4);
  let y = 2;
  for (let row = 0; y < H; row++) {
    const rh = 3 + row * 1.7;
    for (let x = -r() * 60; x < W;) {
      const w = 24 + row * 12 + r() * 50, k0 = Math.floor(r() * cols.length), sh = (r() - 0.5) * 1.6;
      const c = hash(row * 31 + 5, Math.round(x)) < [0, 0.2, 0.5, 0.8, 1][lv] ? cols[k0] : EARTHS[k0];
      const roll = (px) => Math.sin(px * 0.011 + row * 1.7) * (1 + row * 0.9) + Math.sin(px * 0.031 + row * 4.1) * (0.6 + row * 0.4), rows = c[0] > 190 || c[0] > c[1];
      for (let j = 0; j < rh + 8; j++) for (let i = 0; i < w; i++) {   // fields that rise and fall with the land, not ruled stripes
        const px = x + i + j * sh, py = y + j + roll(px);
        if (py < top(px)) continue;
        const air = clamp(1 - py / H, 0, 1) * 0.6, furrow = rows && (i + j * 3) % 9 < 2 && row > 2;
        let col = mix(c, haze, air);
        const k = (furrow ? 0.91 : 1) * (0.9 + noise(px, py, 5, 3, 632, W) * 0.1 + noise(px, py, 46, 14, 634, W) * 0.12) * (i < 2 ? 0.82 : 1);
        B.set(px, py, [col[0] * k, col[1] * k, col[2] * k]);
      }
      if (r() < [0.06, 0.14, 0.3, 0.46, 0.6][lv]) for (let i = 0; i < w; i += 3 + r() * 3) { const px = x + i, py = y + rh + roll(px), tall = r() < 0.12; if (py - 2 > top(px)) clump(B, px, py - (tall ? 3 + row : 1), (tall ? 2.6 : 1.6) + row * 0.35 + r(), (tall ? 3.6 : 1.4) + row * 0.35, LEAF.bush.map((v) => mix(v, haze, clamp(1 - py / H, 0, 1) * 0.66)), Math.round(i) + row); }
      x += w;
    }
    y += rh;
  }
  for (let py = Math.round(H * 0.24); py < H; py++) {   // a river coming down the valley, bright with the sky
    const q = py / H, x = W * 0.3 + Math.sin(q * 9) * 30 * q + q * 60, hw = 0.8 + q * q * 7;
    for (let i = -hw; i <= hw; i++) B.set(x + i, py, Math.abs(i) > hw - 1.2 ? [120, 138, 116] : noise(x + i, py, 8, 2, 633) > 0.6 ? [250, 228, 186] : [160, 190, 202]);
  }
  const homes = [3, 5, 7, 9, 11][lv];
  for (let v = 0; v < homes; v++) {
    const x = (v + 0.3 + r() * 0.4) * W / homes, py = Math.round(H * (0.4 + r() * 0.35));
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) cottage(B, Math.round(x + i * 13 + r() * 4), py + (i % 2) * 3, 10, 5, 700 + v * 5 + i, { air: 0.3, smoke: false, chimney: false });
    tree(B, 'poplar', x - 6, py + 2, 10 + r() * 4, v, 0.4); tree(B, 'bush', x + 36, py + 3, 4, v + 1, 0.3);
  }
  return B.canvas();
}
const skyCache = {};
export function valleyBackdrop({ lv, dry, dawn }) {
  const key = lv + ':' + dry + ':' + (dawn ? 1 : 0);
  if (skyCache[key]) return skyCache[key];
  LV = lv;
  const big = dawn ? [[132, 130, 178], [160, 146, 184], [202, 164, 182], [242, 190, 176], [255, 220, 190], [255, 240, 214]] : [[142, 160, 184], [168, 182, 196], [202, 204, 198], [234, 220, 192], [253, 236, 196], [255, 248, 222]];
  const far = dawn ? [[170, 150, 182], [204, 164, 182], [240, 190, 174], [255, 214, 186]] : [[174, 186, 190], [200, 198, 186], [232, 212, 178], [250, 228, 186]];
  return (skyCache[key] = {
    far: mountains(1700, 190, dawn), mid: ridge(2100, 110, dawn), floor: valleyFloor(2200, 66, dawn, lv, dry),
    big: [cumulus(330, 116, 51, big), cumulus(250, 92, 67, big), cumulus(400, 128, 83, big)],
    small: [cumulus(150, 36, 91, far, true), cumulus(108, 28, 97, far, true), cumulus(196, 40, 99, far, true)],
  });
}
