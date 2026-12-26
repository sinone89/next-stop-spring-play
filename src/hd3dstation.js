import * as GA from './hd3dstgreen.js?v=0.8.6';
import * as K from './hd3dstkit.js?v=0.8.6';
export const artReady = () => GA.ready();
export const artAtlas = () => GA.atlas();
export const artPending = () => GA.pending();
const rnd = (i, k) => { const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
const mat = (m, c) => Object.assign(c.slice(), { mat: m });   // a face of this colour gets the grain picture of material m (K.dress)
const shade = (c, k) => { const o = c.map((v) => v * k); if (c.mat) o.mat = c.mat; return o; };
const CONC = mat('stone', [0.62, 0.57, 0.52]), CONC_TOP = mat('stone', [0.78, 0.72, 0.64]), CONC_DARK = mat('stone', [0.34, 0.30, 0.30]), PAINT = mat('steel', [0.88, 0.76, 0.46]);
const STEEL = mat('steel', [0.40, 0.36, 0.36]), STEEL_LIT = mat('steel', [0.62, 0.50, 0.42]), RUST = mat('steel', [0.56, 0.33, 0.22]), TIN = mat('tin', [0.50, 0.49, 0.50]), WOOD = mat('wood', [0.52, 0.36, 0.23]);
const glow = (c) => c.map((v) => v + 3);                                   // self-lit: shows exactly this colour, however dim
const BULB = glow([1.0, 0.82, 0.52]), RED = glow([1.0, 0.16, 0.10]), RED_OFF = [0.30, 0.07, 0.06];

function under(b, x0, x1, y, z0, z1, col) { b.quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], null, col); }
function strut(b, x0, y0, x1, y1, z, w, col) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
  b.quad([[x0 + nx, y0 + ny, z], [x1 + nx, y1 + ny, z], [x1 - nx, y1 - ny, z], [x0 - nx, y0 - ny, z]], [0, 0, -1], null, col);
}
function beam(b, p, q, w, col) { b.quad([[p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + w, q[2]], [p[0], p[1] + w, p[2]]], [0, 0, -1], null, col); }
function tri(b, p, q, r, col) { b.quad([p, q, r, p], [0, -0.3, -0.95], null, col); }
function sag(b, x0, y0, x1, y1, z, drop, w, col) {
  const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + 4 * u * (1 - u) * drop];
  for (let j = 0; j < 14; j++) { const p = at(j / 14), q = at((j + 1) / 14); strut(b, p[0], p[1], q[0], q[1], z, w, col); }
}

const FLOOR = {
  tank: { top: [0.39, 0.32, 0.31], front: [0.40, 0.31, 0.29], kind: 'slab' },
  market: { top: [0.43, 0.31, 0.21], front: [0.38, 0.28, 0.21], kind: 'plank' },
  mine: { top: [0.36, 0.28, 0.24], front: [0.30, 0.24, 0.22], kind: 'plank' },
  signal: { top: [0.29, 0.28, 0.32], front: [0.28, 0.27, 0.31], kind: 'slab' },
  green: { top: [0.36, 0.35, 0.29], front: [0.37, 0.36, 0.31], kind: 'tile' },
};
const DUST = { home: [0.54, 0.52, 0.51], sand: [0.68, 0.53, 0.34], storm: [0.55, 0.36, 0.26], star: [0.44, 0.56, 0.74], warm: [0.34, 0.45, 0.20] };
const flatQ = (b, x0, x1, y, z0, z1, col) => b.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, -1, 0], null, col);
function blotch(b, x, y, z, rx, rz, seed, col) {
  const n = 11, ring = [];
  for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, r = 0.6 + 0.6 * rnd(seed * 13 + k, 61); ring.push([x + Math.cos(t) * rx * r, y, z + Math.sin(t) * rz * r]); }
  for (let k = 0; k < n; k++) b.quad([[x, y, z], ring[k], ring[(k + 1) % n], [x, y, z]], [0, -1, 0], null, col);
}

function plankPlatform(b, g, x0, x1, top, ground, z0, z1, id) {
  const k = g.s(z0), px = 1 / k, day = [1.04, 1.04, 1.04], dim = id === 'mine' ? [0.86, 0.84, 0.86] : day, pick = (n, i) => n + '_' + 'abacbcab'[i % 8];
  K.lid(b, k, x0, x1, top - 0.8, z0, z1, (i) => pick('planks_v_' + id, i), day);
  b.box(x0, x1, top, ground, z0 + 1, z1, mat('wood', [0.24, 0.17, 0.12]));
  const lip = top - 1, under = lip + 11 * px, foot = ground - 20 * px;
  K.fill(b, k, x0 - 4 * px, x1 + 4 * px, lip, under, z0 - 7, (i) => pick('beam_wood_' + id, i), day);
  K.fill(b, k, x0, x1, under, foot, z0, (i, j) => pick('planks_h_' + id, i * 3 + j * 5), dim);
  K.fill(b, k, x0, x1, foot, ground, z0 - 0.4, (i) => pick('foot_' + id, i), day);
  for (let x = x0 + 40 * px, i = 0; x < x1; x += (120 + 50 * rnd(i, 47)) * px, i++) K.fill(b, k, x, x + 8 * px, under, ground, z0 - 1.4, pick('post_wood_' + id, i), [0.82, 0.80, 0.82]);
  b.quad([[x0, under, z0 - 0.6], [x1, under, z0 - 0.6], [x1, under + 3 * px, z0 - 0.6], [x0, under + 3 * px, z0 - 0.6]], [0, 0, -1], null, [0.12, 0.09, 0.09]);
}

function slab(b, x0, x1, top, ground, z0, z1, id, zid, g) {
  if (GA.ready()) {
    if (id === 'green') return GA.platform(b, g, x0, x1, top, ground, z0, z1);
    if (id === 'tank') return GA.platform(b, g, x0, x1, top, ground, z0, z1, 'red', mat('stone', [0.30, 0.21, 0.19]));
    if (id === 'signal') return GA.platform(b, g, x0, x1, top, ground, z0, z1, 'blue', mat('stone', [0.20, 0.21, 0.28]));
    if (id === 'market' || id === 'mine') return plankPlatform(b, g, x0, x1, top, ground, z0, z1, id);
  }
  const M = FLOOR[id] || { top: [0.47, 0.43, 0.40], front: [0.38, 0.34, 0.33], kind: 'slab' };
  const dark = shade(M.front, 0.55), depth = z1 - z0, y = top - 1.2;
  b.box(x0, x1, top, ground, z0, z1, M.front, M.top);
  if (M.kind === 'plank') {
    for (let x = x0, i = 0; x < x1 - 6; i++) {
      const w = Math.min(19 + 13 * rnd(i, 31), x1 - x), k = 0.82 + 0.36 * rnd(i, 32), cut = z0 + depth * (0.25 + 0.55 * rnd(i, 33));
      flatQ(b, x + 2, x + w, y, z0, cut - 2, shade(M.top, k));
      flatQ(b, x + 2, x + w, y, cut + 1, z1, shade(M.top, k * (0.86 + 0.28 * rnd(i, 34))));
      flatQ(b, x, x + 2, y, z0, z1, dark);
      if (rnd(i, 35) < 0.45) flatQ(b, x + 4 + (w - 8) * rnd(i, 36), x + 7 + (w - 8) * rnd(i, 36), y - 0.6, z0 + 8, z0 + 12, dark);   // a nail head
      x += w;
    }
  } else {
    const cell = M.kind === 'tile' ? 38 : 82, rows = M.kind === 'tile' ? 4 : 2;
    for (let r = 0; r < rows; r++) {
      const za = z0 + depth * r / rows, zc = z0 + depth * (r + 1) / rows;
      for (let x = x0 - (r % 2) * cell / 2, i = r * 97; x < x1; x += cell, i++) {
        const a = Math.max(x0, x), c = Math.min(x1, x + cell);
        if (c - a < 4) continue;
        flatQ(b, a + 1.6, c, y, za + 2, zc, shade(M.top, 0.86 + 0.3 * rnd(i, 37) + (M.kind === 'tile' && (i + r) % 2 ? 0.08 : 0)));
        flatQ(b, a, a + 1.6, y, za, zc, dark);
        if (M.kind === 'slab' && rnd(i, 38) < 0.4) for (let n = 0, px = a + 8 + (cell - 30) * rnd(i, 39), pz = za + 4; n < 5; n++) {   // a crack
          const nx = px + 9 * (rnd(i * 7 + n, 40) - 0.45), nz = Math.min(zc, pz + (zc - za) / 6);
          b.quad([[px, y - 0.6, pz], [px + 1.6, y - 0.6, pz], [nx + 1.6, y - 0.6, nz], [nx, y - 0.6, nz]], [0, -1, 0], null, dark);
          px = nx; pz = nz;
        }
      }
      flatQ(b, x0, x1, y - 0.3, za, za + 2, dark);
    }
  }
  for (let x = x0 + 30, i = 0; x < x1 - 30; x += 46 + 60 * rnd(i, 41), i++) {
    const z = z0 + 20 + (depth - 40) * rnd(i, 42), rx = 9 + 18 * rnd(i, 43);
    blotch(b, x, y - 0.8, z, rx, 8 + 10 * rnd(i, 44), i, shade(M.top, id === 'mine' ? 0.34 : 0.68));
    if (id === 'mine') for (let n = 0; n < 4; n++) { const px = x + rx * (rnd(i * 5 + n, 45) - 0.5) * 2.4, pz = z + 26 * (rnd(i * 5 + n, 46) - 0.5); b.box(px, px + 4, top - 3 - 2 * rnd(n, i), top, pz, pz + 4, [0.09, 0.08, 0.10], [0.17, 0.16, 0.20]); }
    if (id === 'tank' && i % 2 === 0) {
      blotch(b, x + 24, y - 1.2, z - 6, rx * 1.7, 16, i + 40, glow([0.17, 0.19, 0.27]));
      for (let n = 0; n < 3; n++) flatQ(b, x + 12 + n * 10, x + 17 + n * 10, y - 1.8, z - 8 + n * 5, z - 6 + n * 5, glow([0.50, 0.56, 0.72]));
    }
  }
  const dust = DUST[zid] || DUST.home, warm = zid === 'warm';
  for (let i = 0, n = Math.round((x1 - x0) / 9); i < n; i++) {
    const x = x0 + (x1 - x0 - 8) * rnd(i, 51), back = rnd(i, 52) < 0.6, z = back ? z1 - 4 - 26 * rnd(i, 53) * rnd(i, 54) : z0 + 16 + (depth - 20) * rnd(i, 53);
    const w = 2 + (back ? 7 : 3) * rnd(i, 55);
    b.box(x, x + w, top - 1.6 - (back ? 2 : 0.6) * rnd(i, 56), top, z, z + 4, shade(dust, 0.8), zid === 'star' && i % 7 === 0 ? glow(shade(dust, 1.1)) : shade(dust, 0.85 + 0.3 * rnd(i, 57)));
    if (warm && back && i % 9 === 0) b.box(x + 1, x + 4, top - 8, top - 5, z, z + 3, BLOOM[i % 4]);
  }
  b.box(x0 - 4, x1 + 4, top - 1, top + 9, z0 - 7, z0, shade(M.front, 1.14), shade(M.top, 1.10));
  for (let x = x0, i = 0; x < x1 - 8; x += 30, i++) {
    if (rnd(i, 1) < 0.2) continue;
    const w = Math.min(14 + 12 * rnd(i, 2), x1 - x - 8), col = shade(PAINT, 0.55 + 0.25 * rnd(i, 3));
    flatQ(b, x + 4, x + 4 + w, top - 2.4, z0 - 5, z0 + 7, col);
    b.box(x + 4, x + 4 + w, top + 2, top + 6, z0 - 8, z0 - 7, col);
  }
  for (let x = x0, i = 0; x < x1 - 8; i++) {
    const w = M.kind === 'plank' ? 22 + 8 * rnd(i, 4) : 58;
    b.box(x + 1, x + 3, top + 10, ground - 4, z0 - 1, z0, dark);
    if (M.kind === 'plank') { if (rnd(i, 5) < 0.6) b.box(x + 5, Math.min(x1, x + w - 3), top + 11, ground - 4, z0 - 1, z0, shade(M.front, 0.78 + 0.4 * rnd(i, 6))); }
    else for (let r = 0; r < 2; r++) if (rnd(i, 7 + r) < 0.55) b.box(x + 5, Math.min(x1, x + w - 6), top + 12 + r * 32, top + 38 + r * 32, z0 - 1.5, z0, shade(M.front, 0.86 + 0.34 * rnd(i, 9 + r)));
    if (rnd(i, 11) < 0.4) b.box(x + 9 + 20 * rnd(i, 12), x + 12 + 20 * rnd(i, 12), top + 9, top + 22 + 30 * rnd(i, 13), z0 - 2.4, z0 - 1.5, dark);
    x += w;
  }
  b.box(x0, x1, top + 40, top + 43, z0 - 3, z0, dark);
}

function trim(b, g, x0, x1, top, z0, id) {
  const px = 1 / g.s(z0), f = z0 - 9, L = -90 * px;   // L = first floor the parked tail car leaves bare
  const face = (ax, bx, h0, h1, col, dz = 0) => b.box(ax, bx, top + h0 * px, top + h1 * px, f - dz, f - dz + 2, col);        // h = px below the floor
  const prop = (ax, w, h, col, z = z0 + 44, deep = 22) => b.box(ax, ax + w * px, top - h * px, top, z, z + deep, col, shade(col, 1.3));
  const band = { tank: [[0.30, 0.52, 0.72], [0.80, 0.83, 0.80]], market: [[0.70, 0.26, 0.20], [0.86, 0.74, 0.50]], mine: [[0.90, 0.68, 0.14], [0.12, 0.10, 0.10]], signal: [[0.26, 0.40, 0.78], [0.55, 0.66, 0.92]], green: [[0.38, 0.62, 0.28], [0.72, 0.80, 0.48]] }[id];
  if (!band) return;
  for (let x = x0, i = 0; x < x1 - 4 * px; x += 17 * px, i++) face(x, Math.min(x1, x + 15 * px), 8, 13, band[i % 2]);
  if (id === 'tank') {   // a fat water pipe along the face, two valves, a drip under each
    face(x0, x1, 25, 36, [0.34, 0.50, 0.60], 1); face(x0, x1, 25, 28, [0.62, 0.76, 0.84], 2);
    for (let x = x0 + 30 * px; x < x1; x += 84 * px) face(x, x + 7 * px, 22, 40, shade(STEEL, 0.8), 3);
    for (const x of [x0 + 74 * px, x1 - 96 * px]) {
      face(x - 9 * px, x + 9 * px, 17, 20, [0.72, 0.22, 0.16], 4); face(x - 9 * px, x + 9 * px, 40, 43, [0.72, 0.22, 0.16], 4);
      face(x - 12 * px, x - 9 * px, 20, 40, [0.72, 0.22, 0.16], 4); face(x + 9 * px, x + 12 * px, 20, 40, [0.72, 0.22, 0.16], 4);
      face(x - 2 * px, x + 2 * px, 18, 42, [0.86, 0.34, 0.24], 4);
      for (let n = 0; n < 3; n++) face(x + 22 * px, x + 24.5 * px, 37 + n * 7, 40 + n * 7, glow([0.46, 0.66, 0.86]), 4);
    }
    for (const [a, w, h] of [[0, 24, 34], [28, 20, 28]]) { const x = L + a * px; prop(x, w, h, [0.24, 0.40, 0.50]); for (const t of [8, h - 6]) b.box(x - px, x + (w + 1) * px, top - t * px - 2 * px, top - t * px, z0 + 42, z0 + 44, shade(STEEL, 0.7)); b.box(x + 4 * px, x + 8 * px, top - (h - 2) * px, top - px, z0 + 41, z0 + 42, [0.42, 0.60, 0.70]); b.box(x - px, x + (w + 1) * px, top - (h + 2.5) * px, top - h * px, z0 + 42, z0 + 44 + 22, [0.36, 0.52, 0.62]); }
    prop(x1 - 118 * px, 16, 15, [0.42, 0.46, 0.48]); prop(x1 - 96 * px, 30, 9, [0.30, 0.34, 0.38]);
  } else if (id === 'market') {   // bunting under the lip, crates and sacks of goods
    const cols = [[0.76, 0.30, 0.22], [0.90, 0.78, 0.52], [0.30, 0.46, 0.60], [0.56, 0.66, 0.28]];
    for (let x = x0 + 4 * px, i = 0; x < x1 - 20 * px; x += 21 * px, i++) tri(b, [x, top + 14 * px, f - 2], [x + 17 * px, top + 14 * px, f - 2], [x + 8.5 * px, top + (29 + 3 * (i % 2)) * px, f - 2], cols[i % 4]);
    prop(L, 26, 24, shade(WOOD, 1.1)); prop(L + 4 * px, 19, 18, shade(WOOD, 0.9), z0 + 40, 18); b.box(L + 4 * px, L + 23 * px, top - 33 * px, top - 24 * px, z0 + 46, z0 + 62, [0.68, 0.34, 0.20]);
    for (const [a, w, h] of [[42, 18, 19], [56, 14, 14]]) { const x = L + a * px; prop(x, w, h, [0.70, 0.60, 0.40], z0 + 34, 18); b.box(x + 3 * px, x + (w - 3) * px, top - (h + 5) * px, top - h * px, z0 + 38, z0 + 48, [0.56, 0.46, 0.30]); b.box(x + 4 * px, x + (w - 4) * px, top - (h + 1) * px, top - (h - 1) * px, z0 + 32, z0 + 34, [0.34, 0.24, 0.16]); b.box(x + 2 * px, x + 5 * px, top - (h - 4) * px, top - 3 * px, z0 + 32, z0 + 34, [0.84, 0.74, 0.52]); }
  } else if (id === 'mine') {   // timber bracing across the face, sawn props piled at the end
    for (let x = x0 + 10 * px, i = 0; x < x1 - 70 * px; x += 92 * px, i++) {
      strut(b, x, top + 17 * px, x + 62 * px, top + 52 * px, f - 3, 6 * px, shade(WOOD, 0.95)); strut(b, x, top + 52 * px, x + 62 * px, top + 17 * px, f - 4, 6 * px, shade(WOOD, 1.2));
      for (const [dx, dy] of [[0, 17], [58, 17], [0, 48], [58, 48]]) face(x + dx * px, x + (dx + 6) * px, dy, dy + 6, shade(STEEL, 0.9), 6);
    }
    for (let n = 0; n < 3; n++) for (let i = 0; i < 3 - n; i++) { const x = L + (i * 17 + n * 8.5) * px; b.box(x, x + 15 * px, top - (n + 1) * 11 * px, top - n * 11 * px - 1.5 * px, z0 + 38, z0 + 70, shade(WOOD, 0.8), shade(WOOD, 1.2)); b.box(x + 4 * px, x + 11 * px, top - (n + 1) * 11 * px + 3 * px, top - n * 11 * px - 4.5 * px, z0 + 36, z0 + 38, [0.72, 0.56, 0.36]); }
  } else if (id === 'signal') {   // cables in a tray with their tell-tales, relay boxes on the floor
    face(x0, x1, 22, 24, shade(STEEL, 1.3), 1); face(x0, x1, 43, 45, shade(STEEL, 1.3), 1);
    for (const [h, col] of [[27, [0.10, 0.10, 0.12]], [32, [0.62, 0.20, 0.16]], [37, [0.16, 0.30, 0.56]]]) face(x0, x1, h, h + 3, col, 2);
    for (let x = x0 + 40 * px, i = 0; x < x1 - 30 * px; x += 74 * px, i++) { face(x, x + 16 * px, 20, 47, shade(STEEL, 0.75), 3); face(x + 5 * px, x + 11 * px, 26, 32, glow([[0.36, 0.94, 0.52], [1.0, 0.66, 0.22], [0.96, 0.30, 0.24]][i % 3]), 4); }
    for (const [x, h] of [[L, 36], [L + 32 * px, 25], [x1 - 112 * px, 30]]) {
      prop(x, 24, h, [0.34, 0.40, 0.52]); b.box(x + 3 * px, x + 21 * px, top - (h - 4) * px, top - (h - 8) * px, z0 + 42, z0 + 44, shade(STEEL, 0.6));
      b.box(x + 5 * px, x + 9 * px, top - (h - 12) * px, top - (h - 16) * px, z0 + 42, z0 + 44, glow([0.36, 0.94, 0.52])); b.box(x + 14 * px, x + 18 * px, top - (h - 12) * px, top - (h - 16) * px, z0 + 42, z0 + 44, glow([1.0, 0.66, 0.22]));
    }
  } else {   // green: moss and vines over the lip, seed trays with shoots
    for (let i = 0, n = Math.round((x1 - x0) / (11 * px)); i < n; i++) {
      const x = x0 + (x1 - x0 - 8 * px) * rnd(i, 141), len = rnd(i, 142) < 0.22 ? 20 + 24 * rnd(i, 143) : 3 + 7 * rnd(i, 143), col = shade([0.28, 0.46, 0.21], 0.65 + 0.6 * rnd(i, 144));
      face(x, x + (4 + 5 * rnd(i, 145)) * px, 0, 4, col, 4);
      for (let h = 3; h < len; h += 6) face(x + (2 * rnd(i + h, 146) - 1) * 4 * px, x + (2 * rnd(i + h, 146) - 1) * 4 * px + 5 * px, h, h + 4.5, shade(col, 0.9 + 0.3 * rnd(i, h)), 5);
      if (i % 11 === 0) face(x, x + 4 * px, len, len + 4, BLOOM[i % 4], 6);
    }
    for (const x of [L, L + 36 * px, x1 - 112 * px]) {
      prop(x, 30, 13, shade(WOOD, 1.15));
      for (let n = 0; n < 4; n++) { const sx = x + (4 + n * 7) * px, h = 7 + 8 * rnd(n, x | 0); b.box(sx, sx + 1.6 * px, top - (13 + h) * px, top - 13 * px, z0 + 48, z0 + 50, [0.34, 0.56, 0.24]); b.box(sx - 2.5 * px, sx + 4 * px, top - (16 + h) * px, top - (12 + h) * px, z0 + 47, z0 + 51, [0.50, 0.76, 0.32]); }
    }
  }
}

function frame(q) {
  const { g, z, top } = q;
  const P = (dx, h, dz) => { const d = z + (dz || 0); return [q.at(q.cx + dx, d), top - h / g.s(d), d]; };
  return {
    P,
    box(b, col, dx0, h0, dx1, h1, dz, deep, lid) { const a = P(dx0, h1, dz), c = P(dx1, h0, dz); b.box(a[0], c[0], a[1], c[1], a[2], a[2] + (deep || 6), col, lid); },
    put(b, name, dx, h, dz, col = [1.04, 1.04, 1.04], anchor, sway, flip) { const p = P(dx, h, dz); K.stand(b, g.s(p[2]), name, p[0], p[1], p[2], col, anchor, sway, flip); },
    line(b, col, dx0, h0, dx1, h1, w, dz) { const a = P(dx0, h0, dz), c = P(dx1, h1, dz); strut(b, a[0], a[1], c[0], c[1], a[2], w, col); },
  };
}

const dye = (c, k) => [0, 1, 2].map((i) => Math.min(0.99, c[i] * k * 1.17));
function drape(b, F, x, w, top, foot, dz, col, swing) {                  // `swing` moves its foot
  const TONE = [1.14, 0.96, 0.7, 1.18, 0.98, 0.72], HEM = [0, -3, -6, 1, -2, -7, -1], V = [0, 0.34, 0.67, 1], N = TONE.length;
  const xy = (i, j) => { const v = V[j]; return [x + (w * i) / N + swing * v * v + Math.sin(i * 2.1 + v * 3.4) * 1.6 * v, top + (foot - top) * v + (j === 3 ? HEM[i] : 0)]; };
  const p = (i, j) => F.P(...xy(i, j), dz);
  const line = (c, a, a2, z, wide) => F.line(b, c, a[0], a[1], a2[0], a2[1], wide, z);
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) b.quad([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], [0, 0, -1], null, dye(col, TONE[i] * [1.06, 0.98, 0.9][j]));
  for (let j = 0; j < 3; j++) { line(dye(col, 0.52), xy(2, j), xy(2, j + 1), dz - 0.6, 1.2); line(dye(col, 0.52), xy(5, j), xy(5, j + 1), dz - 0.6, 1.2); line(dye(col, 1.36), xy(3, j), xy(3, j + 1), dz - 0.6, 1); line(dye(col, 0.62), xy(0, j), xy(0, j + 1), dz - 0.6, 1); line(dye(col, 0.62), xy(N, j), xy(N, j + 1), dz - 0.6, 1); }
  for (let i = 0; i < N; i++) line(dye(col, 0.5), xy(i, 3), xy(i + 1, 3), dz - 0.8, 1.8);                      // hem
  for (let n = 0; n < 6; n++) F.box(b, dye(col, 1.34), x + 2 + n * 3.4, top - 6, x + 3.6 + n * 3.4, top - 5, dz - 1, 1);   // stitched seam under the rod
  const s = swing * 0.4, mid = top + (foot - top) * 0.66;                                                     // a patch, stitched round
  F.box(b, dye(col, 0.58), x + 7 + s, mid - 6, x + 15 + s, mid + 4, dz - 1.2, 1); F.box(b, dye(col, 1.12), x + 8 + s, mid - 5, x + 14 + s, mid + 3, dz - 1.6, 1);
  for (const [dx, dh] of [[6, -3], [6, 1], [14, -3], [14, 1], [9, 3], [12, 3], [9, -7], [12, -7]]) F.box(b, dye(col, 0.42), x + s + dx, mid + dh, x + s + dx + 1.6, mid + dh + 1.6, dz - 2, 1);
  for (const [dx, h, sw, sh] of [[4, top - 15, 3, 4], [6, top - 18, 2, 2], [13, foot + 8, 4, 3]]) F.box(b, dye(col, 0.66), x + dx, h, x + dx + sw, h + sh, dz - 1, 1);   // stains
  F.box(b, shade(WOOD, 0.8), x - 4, top - 1, x + w + 4, top + 3, dz - 2, 3);                                  // rod
  for (const dx of [1, w - 3]) F.box(b, shade(WOOD, 0.45), x + dx, top - 4, x + dx + 2, top + 5, dz - 2.6, 1);    // ties
}
function awning(b, F, x, w, h, dz, col) {
  const p = (i, u, v) => { const back = x + (i * w) / 6 + 3 + u * (w / 6 - 2), front = x + (i * w) / 6 - 4 + u * (w / 6 + 6); return [back + (front - back) * v, h + 32 - 22 * v - 3.4 * Math.sin(Math.PI * u) * v, dz + 24 - 46 * v]; };
  const P = (...a) => F.P(...p(...a));
  const line = (c, a, c2, wide) => F.line(b, c, a[0], a[1], c2[0], c2[1], wide, (a[2] + c2[2]) / 2 - 1);
  const U = [0, 0.22, 0.5, 0.78, 1], TONE = [1.14, 0.96, 0.78, 1.02], ROW = [0, 0.3, 0.64, 1], FALL = [1.14, 1, 0.84];
  const wave = (i, u, v) => u + 0.07 * Math.sin(v * 6 + i * 1.7);
  for (let i = 0; i < 6; i++) {
    const base = i % 2 ? 1.08 : 0.9;
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) b.quad([P(i, U[k], ROW[j]), P(i, U[k + 1], ROW[j]), P(i, U[k + 1], ROW[j + 1]), P(i, U[k], ROW[j + 1])], [0, -0.7, -0.71], null, dye(col, base * TONE[k] * FALL[j]));
    for (let j = 0; j < 3; j++) {                                              // a long crease and the ridge beside it
      const a = ROW[j] * 0.9 + 0.06, c = ROW[j + 1] * 0.9 + 0.06;
      line(dye(col, base * 0.6), p(i, wave(i, 0.6, a), a), p(i, wave(i, 0.6, c), c), 1.2);
      line(dye(col, base * 1.26), p(i, wave(i, 0.26, a), a), p(i, wave(i, 0.26, c), c), 1);
    }
    line(dye(col, 0.54), p(i, 0, 0), p(i, 0, 1), 1.4);                                                        // seam
    for (let n = 1; n < 6; n++) line(dye(col, 1.4), p(i, 0.05, n / 6), p(i, 0.17, n / 6 + 0.02), 1);              // its stitches
    line(dye(col, 0.52), p(i, 0, 1), p(i, 0.5, 1), 2); line(dye(col, 0.52), p(i, 0.5, 1), p(i, 1, 1), 2);          // hem
    if (i === 1 || i === 4) {                                                                                 // a patch, stitched round
      const v = i === 1 ? 0.34 : 0.52, box = (u0, v0, u1, v1) => [P(i, u0, v0), P(i, u1, v0), P(i, u1, v1), P(i, u0, v1)];
      b.quad(box(0.2, v, 0.82, v + 0.34).map(([X, Y, Z]) => [X, Y, Z - 2]), [0, -0.7, -0.71], null, dye(col, 0.62));
      b.quad(box(0.27, v + 0.04, 0.75, v + 0.3).map(([X, Y, Z]) => [X, Y, Z - 2.6]), [0, -0.7, -0.71], null, dye(col, i === 1 ? 1.3 : 0.84));
      for (const u of [0.32, 0.5, 0.68]) for (const [v0, v1] of [[v - 0.04, v + 0.07], [v + 0.27, v + 0.38]]) { const a = p(i, u, v0), c = p(i, u, v1); F.line(b, dye(col, 0.4), a[0], a[1], c[0], c[1], 1.2, Math.min(a[2], c[2]) - 4); }
    }
    if (i === 2) for (const [u, v, s] of [[0.5, 0.68, 4], [0.68, 0.78, 3], [0.42, 0.82, 2]]) { const [sx, sh, sz] = p(i, u, v); F.box(b, dye(col, 0.64), sx, sh, sx + s, sh + s, sz - 3, 1); }   // a stain
  }
}

const MARKS = {
  tank(b, q) {
    const F = frame(q);
    for (const dz of [56, 0]) {
      const col = mat('steel', dz ? shade(STEEL, 0.7) : STEEL_LIT);
      for (const s of [-1, 1]) F.line(b, col, s * 56, 0, s * 44, 196, dz ? 7 : 10, dz);
      for (const h of [40, 118]) { F.line(b, col, -52, h, 52, h + 62, 3, dz); F.line(b, col, 52, h, -52, h + 62, 3, dz); F.line(b, col, -54, h, 54, h, 5, dz); }
      if (!dz) for (const s of [-1, 1]) {                                                             // worn front legs: a shadow side, rivets, a joint plate
        F.line(b, shade(col, 0.66), s * 56 + 3, 0, s * 44 + 3, 196, 3, -1);
        for (let h = 14, i = 0; h < 188; h += 22, i++) { const x = s * (56 - 12 * h / 196); F.box(b, shade(col, i % 3 === 2 ? 0.55 : 1.4), x - 3, h, x - 1, h + 2, -2, 1); }
        for (const h of [40, 118]) { const x = s * (56 - 12 * h / 196); F.box(b, shade(col, 0.82), x - 6, h - 4, x + 6, h + 7, -3, 2); }
      }
    }
    F.box(b, STEEL, -76, 190, 76, 200, -18, 92);
    F.box(b, shade(WOOD, 0.5), -28, 200, 44, 296, 2, 58);                                              // the tank's depth behind the picture (its side stays hidden)
    F.put(b, 'water_tank', 0, 200, -12);
    F.box(b, STEEL, 56, 0, 58, 200, -6, 2); F.box(b, STEEL, 70, 0, 72, 200, -6, 2);                    // ladder
    for (let h = 10; h < 196; h += 14) F.box(b, STEEL_LIT, 56, h, 72, h + 3, -7, 2);
    const tip = -106, out = -218;                                                                      // the spout ends in front of the platform
    beam(b, F.P(-44, 208, -10), F.P(tip, 184, out), 11, STEEL_LIT);
    F.box(b, STEEL, tip - 8, 162, tip + 8, 184, out - 4, 10);
    F.box(b, STEEL, -62, 126, -44, 132, -20, 10); F.box(b, BULB, -60, 116, -46, 126, -20, 8);
    const anim = (r, u) => {
      const s = F.P(tip, 162, out), foot = q.ground - 2;
      for (let k = 0; k < 3; k++) {
        const v = (u * 2 + k / 3) % 1, y = s[1] + (foot - s[1]) * v * v;
        r.box(s[0] - 2, s[0] + 2, y, y + 5 + 9 * v, s[2] - 4, s[2] - 2, glow([0.46, 0.60, 0.80]));
        if (v > 0.9) for (const d of [-9, 6]) r.box(s[0] + d, s[0] + d + 4, foot - 5, foot - 3, s[2] - 4, s[2] - 2, glow([0.42, 0.54, 0.74]));
      }
      const swing = Math.sin(u * Math.PI * 2) * 13;
      for (let i = 0; i < 9; i++) { const x = tip - 30 + swing * (i / 9) ** 2; F.box(r, i % 2 ? STEEL : STEEL_LIT, x - 2, 169 - i * 9, x + 3, 178 - i * 9, out + 6, 3); }
      F.box(r, STEEL_LIT, tip - 35 + swing, 88, tip - 25 + swing, 98, out + 5, 5);
    };
    return { lamps: [F.P(-58, 112, -34)], anim };
  },
  market(b, q) {
    const F = frame(q), RED_C = mat('cloth', [0.72, 0.30, 0.22]), CREAM = mat('cloth', [0.86, 0.74, 0.50]), BLUE = mat('cloth', [0.34, 0.46, 0.56]), OCHRE = mat('cloth', [0.76, 0.52, 0.22]);
    for (const x of [-92, 108]) F.box(b, WOOD, x, 0, x + 7, 150, 0, 7);
    for (let i = 0; i < 10; i++) {                                        // the big striped tent
      const a = -108 + i * 23, c = a + 23, col = i % 2 ? CREAM : RED_C;
      tri(b, F.P(a, 150, -8), F.P(8, 262, 10), F.P(c, 150, -8), col);
      tri(b, F.P(a, 150, -9), F.P(a + 11.5, 132, -9), F.P(c, 150, -9), shade(col, 0.82));
      F.line(b, shade(col, 0.66), a + 4 + (i % 3), 150, 8 + (i - 4.5) * 3, 236, 1.6, -10); F.line(b, shade(col, 1.18), a + 7 + (i % 3), 150, 9 + (i - 4.5) * 3, 232, 1, -10);
    }
    for (const [x, h, col] of [[-60, 164, OCHRE], [34, 190, BLUE], [66, 158, CREAM]]) {   // patches on the tent: edge, fold, stitches all round
      F.box(b, shade(col, 0.56), x - 1, h - 1, x + 16, h + 13, -10.6, 1); F.box(b, shade(col, 0.86), x, h, x + 15, h + 12, -11, 1); F.box(b, shade(col, 1.12), x, h + 7, x + 15, h + 12, -11.4, 1);
      F.line(b, shade(col, 0.6), x + 3, h + 2, x + 12, h + 9, 1.2, -12);
      for (let n = 0; n < 4; n++) for (const y of [h + 11, h - 2]) F.box(b, DARKHOLE, x + n * 4 + 1, y, x + n * 4 + 2, y + 3, -12.4, 1);
      for (const y of [h + 3, h + 8]) for (const dx of [-2, 14]) F.box(b, DARKHOLE, x + dx, y, x + dx + 3, y + 1, -12.4, 1);
    }
    F.box(b, WOOD, 6, 260, 10, 286, 8, 4);
    for (const [x, w, h, col, dz] of [[-180, 82, 86, BLUE, -40], [20, 104, 80, OCHRE, -56]]) {          // two stalls
      if (x > 0) F.box(b, WOOD, x + 4, 0, x + 9, h + 24, dz + 8, 5);                                    // the blue stall's left leg is the bulb pole itself
      F.box(b, WOOD, x + w - 9, 0, x + w - 4, h + 24, dz + 8, 5);
      awning(b, F, x, w, h, dz, col);
      for (let i = 0; i < 6; i++) {                                                  // hem flaps, each with a lit and a shaded half
        const a = x + i * w / 6 - 4, c = x + (i + 1) * w / 6 + 2, m = x + i * w / 6 + w / 12, low = h - 2 - 2 * (i % 3);
        tri(b, F.P(a, h + 10, dz - 23), F.P(m, low, dz - 23), F.P(m, h + 10, dz - 23), shade(col, 1.08));
        tri(b, F.P(m, h + 10, dz - 23), F.P(m, low, dz - 23), F.P(c, h + 10, dz - 23), shade(col, 0.74));
        F.line(b, shade(col, 0.56), a, h + 9, c, h + 9, 1.6, dz - 24);
      }
      F.box(b, WOOD, x, 28, x + w, 36, dz - 10, 30, shade(WOOD, 1.3)); F.box(b, shade(WOOD, 0.62), x + 6, 0, x + w - 6, 28, dz - 4, 8);
      for (const [n, dx] of x < 0 ? [['fruit_basket', 20], ['preserves_row', 56]] : [['veg_tray', 22], ['scale', 60], ['bottle_row', 87]]) F.put(b, n, x + dx, 36, dz - 12);
      if (x > 0) { F.put(b, 'sack_big', x + 26, 0, dz - 18); F.put(b, 'sack_open', x + 54, 0, dz - 20); }
    }
    F.put(b, 'crate_stack', -64, 0, -8); F.put(b, 'fruit_crate', -30, 0, -18);
    F.box(b, WOOD, 158, 0, 164, 232, -30, 6);
    const pz = q.night ? -70 : -30;
    F.box(b, WOOD, -184, 0, -178, 232, pz, 6); F.box(b, shade(WOOD, 1.3), -184, 0, -182, 232, pz - 1, 1);
    F.box(b, shade(WOOD, 0.62), -187, 0, -175, 6, pz - 2, 10);
    for (const h of [188, 226]) F.box(b, shade(WOOD, 0.6), -185.5, h, -176.5, h + 4, pz - 2, 1);
    const WIRES = [[-181, 228, 8, 266, -26, 26], [8, 266, 161, 222, -26, 26], q.night ? [-181, 190, 161, 176, -62, 26] : [-89, 152, 161, 176, -62, 16]];
    const wire = (w, u) => [w[0] + (w[2] - w[0]) * u, w[1] + (w[3] - w[1]) * u - 4 * u * (1 - u) * w[5]];
    const CORD = [0.16, 0.13, 0.14];
    for (const w of WIRES) {
      for (let j = 0; j < 12; j++) { const a = wire(w, j / 12), c = wire(w, (j + 1) / 12); F.line(b, CORD, a[0], a[1], c[0], c[1], 1.8, w[4]); }
      for (const [x, h] of [[w[0], w[1]], [w[2], w[3]]]) { F.box(b, shade(WOOD, 0.42), x - 4, h - 3, x + 4, h + 2, w[4] - 1, 2); F.box(b, CORD, x - 1, h - 7, x + 1, h - 3, w[4] - 1.4, 1); }   // the knot and its tail
    }
    const anim = (r, u) => {
      const t = u * Math.PI * 2;
      for (const [x, k] of [[-42, 0], [59, 1.6]]) F.put(r, 'bunting', x, 130, -12, [1.04, 1.04, 1.04], [50, 0], Math.sin(t * 2 + k) * 1.6);
      WIRES.forEach((w, n) => {
        const count = n === 2 ? (q.night ? 9 : 7) : 5;
        for (let i = 0; i < count; i++) {
          const [x, h] = wire(w, (i + 0.5) / count), sx = x + Math.sin(t + i * 1.3 + n) * 3.5;
          F.line(r, CORD, x, h, sx, h - 7, 1.4, w[4] - 2);
          F.put(r, i % 3 === 1 ? 'o_bulb_red' : 'o_bulb', sx, h - 6, w[4] - 4, K.LIT(1.15), [5.5, 0]);
        }
      });
      for (const [x, col, k] of [[-108, BLUE, 0], [112, OCHRE, 2.4]]) drape(r, F, x, 21, 149, 96, -14, col, Math.sin(t * 2 + k) * 8);   // hanging cloth
    };
    return { lamps: [F.P(-80, 180, -70), F.P(84, 180, -70)], anim };
  },
  mine(b, q) {
    const F = frame(q), ROCK = mat('rock', q.night ? [0.31, 0.29, 0.25] : [0.46, 0.38, 0.29]), DARK = glow([0.035, 0.026, 0.032]);
    for (let row = 2; row >= 0; row--) {                                                  // a heap of round boulders, back row first
      const n = [10, 9, 7][row], h = [0, 46, 88][row], d = 30 + row * 14;
      for (let k = 0; k < n; k++) {
        const i = k + [0, 10, 19][row], x = -156 + row * 34 + k * [34, 31, 30][row] + 10 * rnd(i, 1), rx = 22 + 8 * rnd(i, 5), ry = 24 + 12 * rnd(i, 2);
        const stone = (cx, cy, ax, ay, dz, col) => {
          const ring = [], mid = F.P(cx, cy, d - dz);
          for (let j = 0; j < 11; j++) { const t = j / 11 * Math.PI * 2, r = 0.86 + 0.28 * rnd(i * 11 + j, 7); ring.push(F.P(cx + Math.cos(t) * ax * r, Math.max(0, cy + Math.sin(t) * ay * r), d - dz)); }
          for (let j = 0; j < 11; j++) b.quad([mid, ring[j], ring[(j + 1) % 11], mid], [0, 0, -1], null, col);
        };
        const tone = 0.7 + 0.34 * rnd(i, 3);
        stone(x, h + ry * 0.55, rx, ry, k % 2 * 2, shade(ROCK, tone));
        stone(x - rx * 0.16, h + ry * 0.95, rx * 0.56, ry * 0.4, k % 2 * 2 + 1, shade(ROCK, tone * 1.18));
      }
    }
    for (let row = 2; row >= 0; row--)                                                  // loose stone stacked over the boulders
      for (let k = 0; k < [7, 6, 4][row]; k++) {
        const i = k + [0, 7, 13][row], small = i % 2 === 1;                             // wide and narrow piles by turns, at uneven heights
        F.put(b, small ? 'rubble_mid' : 'rubble_big', -144 + row * 34 + k * [52, 50, 56][row] + 20 * rnd(i, 21), [6, 40, 76][row] + 34 * rnd(i, 22), 24 + row * 14, shade([0.64, 0.65, 0.60], 0.86 + 0.28 * rnd(i, 24)), undefined, 0, rnd(i, 23) < 0.5);
      }
    F.put(b, 'mine_mouth', 0, 0, -6);
    for (const dz of [-8, -44]) {                                                       // headframe
      const col = dz === -8 ? shade(STEEL, 0.7) : STEEL_LIT;
      F.line(b, col, -112, 0, -26, 262, 10, dz); F.line(b, col, 68, 0, -6, 262, 10, dz);
      F.line(b, shade(col, 1.4), -115, 0, -29, 262, 1.4, dz - 2); F.line(b, shade(col, 1.4), 65, 0, -9, 262, 1.4, dz - 2);
      for (const h of [112, 168, 220]) {
        const l = -112 + 86 * h / 262, rr = 68 - 74 * h / 262; F.line(b, col, l, h, rr, h, 5, dz); F.line(b, col, l, h, rr - 9, h + 46, 2.6, dz);
        for (const x of [l, rr]) { F.box(b, shade(col, 0.72), x - 7, h - 5, x + 7, h + 5, dz - 3, 1); for (const e of [-5, 2]) F.box(b, shade(col, 1.55), x + e, h - 1, x + e + 2.6, h + 1.6, dz - 4, 1); }
      }
      for (let k = 0; k < 4; k++) { const u = 0.1 + 0.22 * k + 0.05 * rnd(k, dz), sd = k % 2, x = sd ? 68 - 74 * u : -112 + 86 * u; F.line(b, RUST, x, 262 * u, x + (sd ? -74 : 86) * 0.07, 262 * (u + 0.07), 3.6, dz - 2.5); }
    }
    const WX = -16, WH = 312, R = 34;                                                   // the winding wheel on top of the headframe (art: 74x88, hub 54 above its foot)
    F.box(b, shade(STEEL, 0.8), WX - 32, WH - 62, WX + 32, WH - 54, -46, 10);
    F.line(b, [0.2, 0.17, 0.17], WX + R, WH, 46, 40, 2, -48);
    F.box(b, STEEL, 66, 96, 90, 102, -40, 10); F.box(b, BULB, 70, 84, 86, 96, -40, 8); F.line(b, STEEL, 66, 0, 66, 104, 5, -36);
    F.put(b, 'ore_cart', 112, 0, -62);
    F.put(b, 'rubble_big', -112, 0, -40); F.put(b, 'rubble_mid', -44, 0, -52);
    const anim = (r, u) => {
      F.put(r, 'hoist_wheel_' + 'abc'[Math.floor(u * 21 + 1e-6) % 3], WX, WH - 54, -46, undefined, [35, 88]);   // 7 turns of the 3 pictures a loop, about 8 a second
      for (let i = 0; i < 26; i++) {
        const v = (u + rnd(i, 11)) % 1, x = -130 + 250 * rnd(i, 12) + 50 * v, h = 120 * rnd(i, 13) + 24 - 22 * v, s = 1.2 + 1.3 * Math.sin(v * Math.PI);
        F.box(r, glow(shade([0.50, 0.43, 0.36], 0.25 + 0.45 * Math.sin(v * Math.PI))), x, h, x + s, h + s, -70, 2);
      }
    };
    return { lamps: [F.P(78, 80, -60)], anim };
  },
  signal(b, q) {
    const F = frame(q), rows = 6, H = 302;
    const leg = (side, u) => [side * (70 - 50 * u), H * u];
    for (const dz of [44, 0]) {
      const col = dz ? shade(STEEL, 0.72) : STEEL_LIT;
      const line = (a, c, w, ddz) => F.line(b, col, a[0], a[1], c[0], c[1], w, dz + (ddz || 0));
      for (const sd of [-1, 1]) {
        line(leg(sd, 0), leg(sd, 1), dz ? 7 : 10);
        F.line(b, shade(col, 1.4), leg(sd, 0)[0] - 3, 0, leg(sd, 1)[0] - 3, H, 1.4, dz - 2);
        for (let i = 0; i <= rows; i++) {
          const [x, h] = leg(sd, i / rows);
          F.box(b, shade(col, 0.7), x - 7, h - 5, x + 7, h + 4, dz - 3, 1);
          for (const e of [-5, 2]) F.box(b, shade(col, 1.55), x + e, h - 1, x + e + 2.6, h + 1.6, dz - 4, 1);
          if (i < rows && rnd(i, sd + dz) > 0.45) { const u = (i + 0.3 + 0.3 * rnd(i, 7 + dz)) / rows, a = leg(sd, u), c = leg(sd, u + 0.3 / rows); F.line(b, RUST, a[0] + 1, a[1], c[0] + 1, c[1], 3.4, dz - 2.5); }
        }
      }
      for (let i = 0; i < rows; i++) {
        const u = i / rows, v = (i + 1) / rows;
        line(leg(-1, v), leg(1, v), 5, -1);
        if (i > 0 || dz) { line(leg(-1, u), leg(1, v), 3, -1); line(leg(1, u), leg(-1, v), 3, -1); }
      }
    }
    F.box(b, STEEL, -34, H - 6, 34, H + 4, -10, 62, TIN);
    for (let i = -2; i <= 2; i++) F.line(b, STEEL_LIT, i * 16, H + 4, i * 16, H + 24, 3, -10);
    F.line(b, STEEL_LIT, -34, H + 24, 34, H + 24, 3, -10);
    F.box(b, STEEL, -40, H - 90, 2, H - 83, -20, 16); F.box(b, STEEL_LIT, -40, H - 85, 2, H - 83, -21, 2);
    F.line(b, STEEL, -34, H - 90, -8, H - 112, 4, -16);
    F.put(b, 'dish', -18, H - 83, -22, undefined, [46, 78]);
    F.line(b, STEEL_LIT, 14, H, 14, H + 40, 5);
    F.box(b, STEEL, 7, H + 38, 21, H + 42, -6, 12);
    for (const [to, h0, h1, drop, dz, w] of [[-1150, H + 28, 262, 74, 6, 2.2], [-1000, H + 14, 214, 82, 8, 2.0], [430, H + 28, 157, 54, 6, 2.2]]) {
      const a = F.P(14, h0, dz), c = F.P(to, h1, dz);
      sag(b, a[0], a[1], c[0], c[1], a[2], drop, w, [0.16, 0.14, 0.18]);
    }
    const anim = (r, u) => F.put(r, 'warning_lamp', 14, H + 42, -7, u < 0.5 ? K.LIT(1.2) : [0.62, 0.56, 0.60], [6, 18]);
    return { lamps: [], anim, red: F.P(14, H + 49, -4) };
  },
  green(b, q) {
    if (GA.ready()) { const G = frame(q); GA.dome(b, G, q.night); return { lamps: [G.P(-70, 66, -60), G.P(72, 66, -60)], anim: null }; }
    const F = frame(q), FRAME = [0.66, 0.68, 0.64], X0 = -128, X1 = 128, WALL = 138;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const w = (X1 - X0) / 8, h = (WALL - 22) / 4, k = 0.72 + 0.34 * rnd(i, j) - 0.06 * j;
      F.box(b, glow(shade(rnd(i, j + 9) < 0.3 ? [0.62, 0.62, 0.52] : [0.60, 0.50, 0.30], k)), X0 + i * w, 22 + j * h, X0 + (i + 1) * w, 22 + (j + 1) * h, 2, 4);
    }
    F.box(b, shade(CONC, 0.9), X0 - 6, 0, X1 + 6, 22, -8, 16, CONC_TOP);
    for (let i = 0; i < 8; i++) {
      const w = (X1 - X0) / 8, a = X0 + i * w;
      tri(b, F.P(a, WALL, 1), F.P(0, 214, 1), F.P(a + w, WALL, 1), glow(shade([0.46, 0.44, 0.34], 0.8 + 0.3 * rnd(i, 5))));
      F.line(b, FRAME, a, WALL, 0, 214, 2.4, -9);
    }
    F.line(b, FRAME, X1, WALL, 0, 214, 3.4, -9); F.line(b, FRAME, X0, WALL, X1, WALL, 5, -10);
    for (let i = 0; i <= 8; i++) F.line(b, FRAME, X0 + i * (X1 - X0) / 8, 20, X0 + i * (X1 - X0) / 8, WALL, i % 4 ? 2.6 : 5, -9);
    F.line(b, FRAME, X0, 80, X1, 80, 2.6, -9);
    F.box(b, FRAME, -5, 212, 5, 226, -9, 6);
    const anim = (r, u) => {
      for (let n = 0; n < 11; n++) {
        const x = X0 + 10 + n * 23 + 6 * rnd(n, 1), tall = 40 + 54 * rnd(n, 2);
        for (let k = 0; k < 7; k++) {
          const h = 20 + tall * (k + 1) / 8, side = k % 2 ? 1 : -1, sway = Math.sin(u * Math.PI * 2 + n * 1.7 + k * 0.5) * 3.5 * (k + 2) / 8;
          const len = 10 + 12 * rnd(n, k + 3), col = glow(shade([0.22, 0.40, 0.17], 0.6 + 0.8 * rnd(n + k, 4)));
          tri(r, F.P(x + sway, h - 6, -5), F.P(x + side * len + sway * 1.7, h + 3 + 8 * rnd(k, n), -5), F.P(x + sway, h + 6, -5), col);
        }
        F.line(r, glow([0.13, 0.22, 0.12]), x, 20, x + Math.sin(u * Math.PI * 2 + n * 1.7) * 2.5, 20 + tall, 2, -4);
      }
    };
    return { lamps: [F.P(-70, 66, -60), F.P(72, 66, -60)], anim };
  },
};

const STONE = mat('stone', [0.56, 0.52, 0.46]), LEAF = [0.28, 0.48, 0.21], CREAM = mat('plaster', [0.88, 0.80, 0.63]), TIMBER = mat('wood', [0.44, 0.29, 0.18]), SHINGLE = mat('shingle', [0.33, 0.47, 0.38]), PLANK = mat('wood', [0.66, 0.48, 0.30]);
const BLOOM = [[0.94, 0.38, 0.30], [0.98, 0.80, 0.30], [0.96, 0.94, 0.88], [0.82, 0.56, 0.86]];
function courses(b, q, x0, x1, eave, ridge, z, rows) {   // shingle joints on a gable: short upright ticks, staggered row by row (screen px)
  const mid = (x0 + x1) / 2, tall = (eave - ridge) / rows;
  for (let k = 0; k < rows; k++) {
    const y = eave - tall * k, half = (x1 - x0) / 2 * (1 - (k + 1) / rows);
    for (let x = mid - half + 3 + (k % 2) * 8; x < mid + half - 2; x += 16) b.box(q.X(x), q.X(x + 2), q.H(y - tall + 2), q.H(y - 1), z - 0.5, z, shade(SHINGLE, 0.82));
  }
}
function blob(b, x, y, r, z, col) {   // one clump of leaves: a diamond over a square reads as round at this size
  b.quad([[x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z]], [0, -0.3, -0.95], null, col);
  b.box(x - r * 0.68, x + r * 0.68, y - r * 0.68, y + r * 0.68, z, z + 2, col, shade(col, 1.2));
}
function sapling(b, x, floorY, tall, z, seed) {
  strut(b, x, floorY, x + 3, floorY - tall * 0.6, z + 3, tall * 0.09, TIMBER);
  const cx = x + 1, cy = floorY - tall * 0.74, rx = tall * 0.36, ry = tall * 0.31, c = tall * 0.052;
  for (let j = -Math.ceil(ry / c); j <= ry / c; j++) for (let i = -Math.ceil(rx / c); i <= rx / c; i++) {
    const u = i * c / rx, v = j * c / ry, k = (i + 40) * 131 + j + 40, d = u * u + v * v;
    if (d > 0.72 + 0.55 * rnd(seed, k)) continue;
    const lit = (u - v) * 0.45 - d * 0.15 + (rnd(seed + 5, k) - 0.5) * 0.7;
    const col = shade(LEAF, lit > 0.3 ? 1.5 : lit > -0.05 ? 1.15 : lit > -0.4 ? 0.9 : 0.66);
    const px = cx + i * c, py = cy + j * c, pz = z - 3 * (1 - Math.min(1, d)) - rnd(seed, k + 7), h = c * 0.56;
    b.quad([[px - h, py - h, pz], [px + h, py - h, pz], [px + h, py + h, pz], [px - h, py + h, pz]], [0, -0.3, -0.95], null, col);
  }
}
function flowers(b, x0, x1, y, z, seed) {
  for (let x = x0, i = 0; x < x1; x += 9, i++) {
    const h = 5 + 8 * rnd(seed, i);
    strut(b, x, y, x, y - h, z, 2, LEAF);
    b.box(x - 3, x + 3, y - h - 5, y - h, z - 2, z - 1, BLOOM[Math.floor(rnd(seed, i + 40) * BLOOM.length)]);
  }
}
function letters(b, n, str, cx, cy, z, k, col) {   // cx, cy = screen px centre of the words; k = screen px per font pixel
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }), f = 'bold 12px Galmuri11, sans-serif';
  q.font = f; c.width = Math.ceil(q.measureText(str).width) + 2; c.height = 18;
  q.font = f; q.fillText(str, 1, 13);
  const px = q.getImageData(0, 0, c.width, c.height).data, lit = (x, y) => x < c.width && px[(y * c.width + x) * 4 + 3] > 127;
  let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (lit(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const left = cx - (x0 + x1) / 2 * k, top = cy - (y0 + y1) / 2 * k;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!lit(x, y)) continue;
    let e = x; while (lit(e, y)) e++;
    b.box(n.X(left + x * k), n.X(left + e * k), n.H(top + (y + 1) * k), n.H(top + y * k), z - 1, z, col);
    x = e;
  }
}

function greenStop(b, g, groundY, width, lv = 4) {
  const bloom = lv >= 2;   // flower boxes, vines and bunting come out once the valley has twelve trees
  const z = g.zFar + 34, s = g.s(z), W = (px) => px / s, Y = (sy) => g.hz + (sy - g.hz) / s;
  const top = Y(455), half = W(width / 2), lamps = [];
  b.box(-half, half, top, top + 14, z, z + 130, PLANK, shade(PLANK, 1.2));
  b.box(-half + 4, half - 4, top + 14, groundY, z + 6, z + 124, shade(CONC, 0.72), CONC);
  for (let x = -half, i = 0; x < half - 10; x += 34, i++) b.box(x, x + 2, top + 1, top + 13, z - 1, z, shade(PLANK, 0.6));
  const foot = top + 14, joint = Math.round((foot + groundY) / 2);   // two courses of uneven field stones, joints staggered
  for (let row = 0; row < 2; row++) for (let x = -half + 6 + row * 11, i = row * 40; x < half - 14; i++) {
    const wd = 16 + Math.round(38 * rnd(i, 5));
    b.box(x, Math.min(half - 8, x + wd), (row ? joint + 2 : foot + 3) + Math.round(3 * rnd(i, 2)), row ? groundY - 2 : joint, z + 3, z + 6, shade(STONE, 0.78 + 0.34 * rnd(i, 3)));
    x += wd + 3;
  }
  const at = (depth) => { const k = g.s(depth); return { X: (sx) => sx / k, H: (sy) => g.hz + (sy - g.hz) / k }; };
  const zs = z + 60, q = at(zs), L = -width / 2 + 40, R = -60, up = 44;   // v0.8.1: the roof sits higher than the heads of the people riding in
  for (const px of [L + 14, R - 14]) { b.box(q.X(px - 5), q.X(px + 5), q.H(350 - up), top, zs, zs + 10, TIMBER, shade(TIMBER, 1.3)); strut(b, q.X(px), q.H(378 - up), q.X(px + (px < R - 20 ? 24 : -24)), q.H(354 - up), zs - 1, 5, TIMBER); }
  tri(b, [q.X(L - 14), q.H(354 - up), zs - 6], [q.X((L + R) / 2), q.H(308 - up), zs - 6], [q.X(R + 14), q.H(354 - up), zs - 6], SHINGLE);
  for (let k = 1; k < 4; k++) { const u = k / 4, half = (R - L + 28) / 2 * (1 - u), m = (L + R) / 2; b.box(q.X(m - half), q.X(m + half), q.H(354 - 46 * u - up), q.H(354 - 46 * u - 2 - up), zs - 6.4, zs - 6, shade(SHINGLE, 0.8)); }
  courses(b, q, L - 14, R + 14, 354 - up, 308 - up, zs - 6, 4);
  strut(b, q.X(L - 16), q.H(354 - up), q.X((L + R) / 2), q.H(307 - up), zs - 8, 7, shade(SHINGLE, 1.35));
  strut(b, q.X((L + R) / 2), q.H(307 - up), q.X(R + 16), q.H(354 - up), zs - 8, 7, shade(SHINGLE, 1.35));
  b.box(q.X(L - 14), q.X(R + 14), q.H(357 - up), q.H(350 - up), zs - 9, zs + 30, TIMBER, shade(TIMBER, 1.25));
  for (const px of [L + 70, R - 70]) {
    strut(b, q.X(px), q.H(352 - up), q.X(px), q.H(374 - up), zs - 4, 1.6, TIMBER);
    if (artReady()) K.stand(b, g.s(zs - 8), 'o_lantern', q.X(px), q.H(374 - up), zs - 8, K.LIT(1.1), [8, 0]);
    else b.box(q.X(px - 5), q.X(px + 5), q.H(386 - up), q.H(374 - up), zs - 8, zs, BULB);
    lamps.push([q.X(px), q.H(382 - up), zs - 10]);
  }
  b.box(q.X(L + 56), q.X(L + 150), q.H(432), q.H(426), zs - 14, zs + 8, PLANK, shade(PLANK, 1.25));
  b.box(q.X(L + 56), q.X(L + 150), q.H(416), q.H(408), zs + 8, zs + 12, PLANK);
  for (const px of [L + 62, L + 140]) b.box(q.X(px), q.X(px + 5), q.H(426), top, zs - 8, zs + 4, TIMBER);
  if (artReady()) {   // station things: a notice board under the shelter; a post box, a barrel and a chair along the house front
    K.stand(b, g.s(zs + 4), 'notice_board', q.X(L + 180), top, zs + 4, undefined, [48, 66]);
    const t = at(z + 116), put = (name, sx, col, anchor) => K.stand(b, g.s(z + 116), name, t.X(sx), top, z + 116, col, anchor);
    put('mailbox', 90, undefined, [10, 56]);   // at the house's front corner: the companion waiting on the platform stands just left of it
    put('barrel', 148, undefined, [12, 38]);
    put('chair', 238, undefined, [12, 46]);
  }
  const zh = z + 138, h = at(zh), ax = 70, bx = 330, mid = (ax + bx) / 2;
  b.box(h.X(ax), h.X(bx), h.H(352), groundY, zh, zh + 90, CREAM, shade(CREAM, 1.1));
  for (let y = 362, i = 0; y < 452; y += 9, i++) {   // wall boards: a thin seam per course, a butt joint here and there
    b.box(h.X(ax + 6), h.X(bx - 6), h.H(y), h.H(y + 1.6), zh - 0.6, zh, shade(CREAM, 0.89));
    for (let x = ax + 20 + 37 * rnd(i, 91); x < bx - 10; x += 58 + 30 * rnd(i, 92)) b.box(h.X(x), h.X(x + 1.6), h.H(y - 7), h.H(y), zh - 0.6, zh, shade(CREAM, 0.9));
  }
  b.box(h.X(ax), h.X(bx), h.H(364), h.H(353), zh - 1.2, zh - 0.6, shade(CREAM, 0.66));
  b.box(h.X(ax), h.X(bx), h.H(369), h.H(364), zh - 1.2, zh - 0.6, shade(CREAM, 0.84));
  for (let i = 0; i < 90; i++) { const x = ax + 8 + (bx - ax - 18) * rnd(i, 95), y = 364 + 80 * rnd(i, 96); b.box(h.X(x), h.X(x + 6 + 8 * rnd(i, 97)), h.H(y), h.H(y + 1.4), zh - 0.8, zh, shade(CREAM, rnd(i, 98) < 0.5 ? 0.82 : 1.1)); }
  b.box(h.X(bx - 3), h.X(bx + 1), h.H(352), top, zh - 3.6, zh - 3, shade(CREAM, 1.2));
  for (let x = ax - 4, i = 0; x < bx + 4; i++) { const w = 14 + 12 * rnd(i, 99), y = 436 + 5 * rnd(i, 100); b.box(h.X(x + 1), h.X(Math.min(x + w, bx + 4)), h.H(y), top, zh - 6, zh - 3, shade(STONE, 0.72 + 0.45 * rnd(i, 101)), shade(STONE, 1.3)); x += w; }
  b.box(h.X(bx - 56), h.X(bx - 34), h.H(292), h.H(336), zh - 7, zh, mat('stone', [0.55, 0.30, 0.22]), [0.7, 0.42, 0.3]);
  for (let row = 0, y = 299; y < 334; row++, y += 7) {
    b.box(h.X(bx - 56), h.X(bx - 34), h.H(y + 1), h.H(y), zh - 8, zh - 7, [0.28, 0.17, 0.15]);
    for (let x = bx - (row % 2 ? 49 : 45); x < bx - 36; x += 9) b.box(h.X(x), h.X(x + 1), h.H(y), h.H(y - 6), zh - 8, zh - 7, [0.30, 0.18, 0.15]);
  }
  b.box(h.X(bx - 59), h.X(bx - 31), h.H(286), h.H(292), zh - 8, zh, STONE, shade(STONE, 1.3));
  for (const px of [ax, ax + 84, bx - 90, bx - 6]) b.box(h.X(px), h.X(px + 6), h.H(352), top, zh - 3, zh, TIMBER);
  b.box(h.X(ax), h.X(bx), h.H(410), h.H(405), zh - 3, zh, TIMBER);
  tri(b, [h.X(ax - 18), h.H(354), zh - 8], [h.X(mid), h.H(288), zh - 8], [h.X(bx + 18), h.H(354), zh - 8], SHINGLE);
  for (let k = 1; k < 6; k++) { const u = k / 6; strut(b, h.X(ax - 18 + (mid - ax + 18) * u), h.H(354 - 66 * u), h.X(bx + 18 - (mid - ax + 18) * u), h.H(354 - 66 * u), zh - 9, 2.4, shade(SHINGLE, 0.78)); }
  courses(b, h, ax - 18, bx + 18, 354, 288, zh - 8, 6);
  strut(b, h.X(ax - 22), h.H(355), h.X(mid), h.H(286), zh - 11, 9, TIMBER);
  strut(b, h.X(mid), h.H(286), h.X(bx + 22), h.H(355), zh - 11, 9, TIMBER);
  if (artReady()) K.stand(b, g.s(zh - 12), 'o_gablewin', h.X(mid), h.H(328), zh - 12, K.LIT(0.55), [13, 13]);
  else b.box(h.X(mid - 12), h.X(mid + 12), h.H(340), h.H(316), zh - 12, zh - 11, glow([0.98, 0.76, 0.42]));
  for (const a of [ax + 22, bx - 68]) {
    b.box(h.X(a - 4), h.X(a + 46), h.H(402), h.H(362), zh - 4, zh - 1, TIMBER);
    if (artReady()) K.stand(b, g.s(zh - 5), 'o_window', h.X(a + 21), h.H(398), zh - 5, K.LIT(0.45));
    else b.box(h.X(a), h.X(a + 42), h.H(398), h.H(366), zh - 5, zh - 4, glow([0.98, 0.76, 0.42]));
    b.box(h.X(a - 6), h.X(a + 48), h.H(412), h.H(403), zh - 10, zh - 2, PLANK);
    if (!bloom) continue;
    if (artReady()) K.stand(b, g.s(zh - 11), 'o_flowerbox', h.X(a + 21), h.H(412), zh - 11);
    else flowers(b, h.X(a - 2), h.X(a + 46), h.H(412), zh - 8, a);
  }
  b.box(h.X(mid - 22), h.X(mid + 22), h.H(374), top, zh - 3, zh, TIMBER);
  if (artReady()) K.stand(b, g.s(zh - 4), 'o_door', h.X(mid), top, zh - 4, K.LIT(0.3));
  else b.box(h.X(mid - 17), h.X(mid + 17), h.H(378), top, zh - 4, zh - 3, glow([0.62, 0.44, 0.24]));
  const zn = z + 40, n = at(zn);
  for (const px of [-58, 4]) b.box(n.X(px), n.X(px + 5), n.H(398), top, zn, zn + 6, TIMBER);
  if (artReady()) K.stand(b, g.s(zn - 2), 'o_nameboard', n.X(-73), n.H(417), zn - 2, undefined, [0, 40]);
  else {
  b.box(n.X(-72), n.X(22), n.H(416), n.H(378), zn - 2, zn, TIMBER, shade(TIMBER, 1.3));
  b.box(n.X(-68), n.X(18), n.H(412), n.H(382), zn - 3, zn - 2, CREAM, shade(CREAM, 1.1));
  for (let i = 0; i < 12; i++) { const x = -66 + 76 * rnd(i, 111), y = 384 + 25 * rnd(i, 112); b.box(n.X(x), n.X(x + 5 + 5 * rnd(i, 113)), n.H(y + 1.4), n.H(y), zn - 3.4, zn - 3, shade(CREAM, 0.86)); }
  }
  letters(b, n, '푸른골', -25, 397, zn - 3.4, 2, shade(TIMBER, 0.55));
  if (!bloom) { /* no vine on the name board yet */ }
  else if (artReady()) { K.stand(b, g.s(zn - 5), 'vine_hang_c', n.X(-70), n.H(376), zn - 5, undefined, [15, 0]); }
  else for (const [dx, dy] of [[-72, 376], [-66, 372], [-60, 377], [16, 376], [22, 372]]) b.box(n.X(dx), n.X(dx + 7), n.H(dy + 7), n.H(dy), zn - 5, zn - 3, shade(LEAF, dy < 375 ? 1.5 : 1.1));
  for (const [sx, tall, seed] of [[-width / 2 + 22, 74, 11], [width / 2 - 50, 88, 17], [width / 2 - 16, 64, 23]]) {
    const t = at(z + 90);
    if (lv < [1, 2, 0][seed === 11 ? 0 : seed === 17 ? 1 : 2]) continue;   // one tub at first, then two, then the tomatoes
    if (artReady()) { K.stand(b, g.s(z + 90), seed === 17 ? 'bucket_tomato' : 'pot_broadleaf', t.X(sx), top, z + 90, undefined, undefined, 0, seed === 23); continue; }
    b.box(t.X(sx - 16), t.X(sx + 16), t.H(437), top, z + 84, z + 100, TIMBER, shade(TIMBER, 1.3));
    sapling(b, t.X(sx), t.H(437), t.X(tall), z + 90, seed);
  }
  if (artReady()) for (const [sx, name, flip] of [[-width / 2 + 40, 'o_flowers'], [-width / 2 + 100, 'pot_moss'], [width / 2 - 124, 'o_flowers', true], [width / 2 - 72, 'pot_moss', true], [width / 2 - 34, 'o_flowerbox']]) {
    if (name === 'pot_moss' ? lv >= 1 : bloom) K.stand(b, g.s(z + 12), name, W(sx), top + 1, z + 12, undefined, undefined, 0, flip);
  } else if (bloom) { flowers(b, W(-width / 2 + 2), W(-width / 2 + 130), top + 1, z + 12, 5); flowers(b, W(width / 2 - 160), W(width / 2 - 2), top + 1, z + 12, 9); }
  const anim = !bloom ? null : (r, u) => {
    const zb = z + 34, f = at(zb);
    for (const [x0, y0, x1, y1] of [[L - 10, 308, -20, 290], [-20, 290, 200, 286], [200, 286, width / 2 - 6, 330]]) {
      sag(r, f.X(x0), f.H(y0), f.X(x1), f.H(y1), zb, f.X(16), 1.4, TIMBER);
      const m = Math.round((x1 - x0) / 30);
      for (let i = 1; i < m; i++) {
        const k = i / m, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k + 64 * k * (1 - k), sw = Math.sin(u * Math.PI * 2 + i * 1.3 + x0) * 4;
        if (artReady()) { K.stand(r, g.s(zb - 1), 'o_flag_' + ((i + (x0 > 0 ? 1 : 0)) % 4), f.X(x), f.H(y), zb - 1, undefined, [9, 0], sw); continue; }
        tri(r, [f.X(x - 8), f.H(y), zb - 1], [f.X(x + 8), f.H(y), zb - 1], [f.X(x + sw), f.H(y + 17), zb - 1], BLOOM[(i + (x0 > 0 ? 1 : 0)) % 3]);
      }
    }
  };
  return { z, top, lamps: lamps.concat([[h.X(mid), h.H(364), zh - 30]]), anim };
}

const DARKHOLE = [0.10, 0.07, 0.09];
function bricks(b, F, x0, h0, x1, h1, dz, base) {
  F.box(b, shade(base, 0.56), x0, h0, x1, h1, dz, 30);
  for (let row = 0, h = h0; h < h1 - 2; row++, h += 9) for (let x = x0 - (row % 2) * 10, i = row * 31; x < x1 - 2; x += 20, i++) {
    const a = Math.max(x0, x + 1), c = Math.min(x1, x + 18);
    if (c - a < 3) continue;
    const odd = rnd(i, 71), k = odd < 0.08 ? 0.66 : odd > 0.93 ? 1.34 : 0.88 + 0.26 * rnd(i, 72);
    F.box(b, shade(base, k), a, h + 1, c, Math.min(h1, h + 8), dz - 2, 2);
  }
}
function tinwall(b, F, x0, h0, x1, h1, dz, base) {
  F.box(b, shade(base, 0.7), x0, h0, x1, h1, dz, 30);
  for (let x = x0, i = 0; x < x1 - 3; x += 8, i++) {
    F.box(b, shade(base, 1.18 - 0.1 * rnd(i, 73)), x + 1, h0, x + 3, h1, dz - 2, 2);
    F.box(b, shade(base, 0.9), x + 3, h0, x + 6, h1, dz - 1, 1);
    if (rnd(i, 74) < 0.5) F.box(b, shade(RUST, 0.8 + 0.4 * rnd(i, 75)), x, h1 - 8 - 34 * rnd(i, 76), x + 6, h1, dz - 3, 1);
    if (rnd(i, 77) < 0.35) F.box(b, shade(RUST, 0.62), x + 2, h0, x + 7, h0 + 6 + 18 * rnd(i, 78), dz - 3, 1);
  }
  F.box(b, shade(base, 0.55), x0, h0 + (h1 - h0) * 0.52, x1, h0 + (h1 - h0) * 0.52 + 2, dz - 4, 1);
}
function concwall(b, F, x0, h0, x1, h1, dz, base) {
  F.box(b, base, x0, h0, x1, h1, dz, 30);
  for (let x = x0, i = 0; x < x1 - 6; x += 42, i++) for (let h = h0, j = 0; h < h1 - 4; h += 36, j++)
    F.box(b, shade(base, 0.86 + 0.26 * rnd(i, j + 80)), x + 2, h + 2, Math.min(x1, x + 42), Math.min(h1, h + 36), dz - 1, 1);
  for (let i = 0; i < 26; i++) { const x = x0 + (x1 - x0 - 4) * rnd(i, 81), h = h0 + (h1 - h0 - 4) * rnd(i, 82); F.box(b, shade(base, rnd(i, 83) < 0.5 ? 0.66 : 1.2), x, h, x + 2, h + 2, dz - 2, 1); }
  for (let i = 0; i < 9; i++) { const x = x0 + 6 + (x1 - x0 - 12) * rnd(i, 84); F.box(b, shade(base, 0.64), x, h1 - 6 - 30 * rnd(i, 85), x + 2 + 2 * rnd(i, 86), h1, dz - 3, 1); }
  for (const [u, k] of [[0.18, 0], [0.72, 1]]) for (let n = 0, x = x0 + (x1 - x0) * u, h = h1 - 10; n < 6; n++) {
    const nx = x + 9 * (rnd(n, 87 + k) - 0.42), nh = h - 9;
    F.line(b, shade(base, 0.45), x, h, nx, nh, 1.4, dz - 3); x = nx; h = nh;
  }
}
function pane(b, F, x0, h0, x1, h1, dz, col, cols = 2) {
  F.box(b, shade(STEEL, 0.6), x0 - 4, h0 - 4, x1 + 4, h1 + 4, dz, 4);
  const mid = h0 + (h1 - h0) * 0.42;
  F.box(b, glow(shade(col, 0.66)), x0, h0, x1, mid, dz - 1, 1);
  F.box(b, glow(col), x0, mid, x1, h1, dz - 1, 1);
  for (let i = 1; i < cols; i++) { const x = x0 + (x1 - x0) * i / cols; F.box(b, shade(STEEL, 0.6), x - 1.5, h0, x + 1.5, h1, dz - 3, 2); }
  F.box(b, shade(STEEL, 0.6), x0, mid - 1.5, x1, mid + 1.5, dz - 3, 2);
  F.box(b, shade(CONC, 0.85), x0 - 7, h0 - 8, x1 + 7, h0 - 4, dz - 8, 10);
}
function lantern(b, F, x, h, dz) {
  if (GA.ready()) return F.put(b, 'o_lantern', x, h - 9, dz - 2, K.LIT(1.1));
  F.box(b, STEEL, x - 8, h + 9, x + 8, h + 13, dz, 8);
  F.box(b, BULB, x - 5, h - 3, x + 5, h + 9, dz - 1, 6);
  F.box(b, STEEL, x - 1, h - 3, x + 1, h + 9, dz - 3, 2);
  F.box(b, STEEL, x - 6, h - 7, x + 6, h - 3, dz, 8);
}
function ring(b, F, x, h, r, col, w, dz, spokes) {
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = (i + 1) / 12 * Math.PI * 2; F.line(b, col, x + Math.cos(a) * r, h + Math.sin(a) * r, x + Math.cos(c) * r, h + Math.sin(c) * r, w, dz); }
  for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI; F.line(b, col, x - Math.cos(a) * r, h - Math.sin(a) * r, x + Math.cos(a) * r, h + Math.sin(a) * r, w * 0.55, dz - 1); }
}
const leafAt = (b, F, x, h, dx, dh, dz, col) => tri(b, F.P(x, h - 3, dz), F.P(x + dx, h + dh, dz), F.P(x, h + 4, dz), col);
const sack = (b, F, x, h, w, t, dz, col) => {
  F.box(b, col, x, h, x + w, h + t - 5, dz, 14); F.box(b, shade(col, 1.12), x + 3, h + t - 5, x + w - 3, h + t, dz, 14);
  F.box(b, shade(col, 0.66), x + w / 2 - 3, h + t, x + w / 2 + 3, h + t + 5, dz, 8); F.box(b, shade(col, 0.72), x + 4, h + 3, x + 6, h + t - 6, dz - 1, 1);
};

const HOUSES = {
  tank(b, q) {
    const F = frame(q), BRICK = mat('stone', [0.56, 0.32, 0.24]), PIPE = mat('steel', [0.46, 0.31, 0.32]), FL = shade(PIPE, 0.62);
    bricks(b, F, -106, 0, 94, 116, 0, BRICK);
    F.box(b, shade(CONC, 0.9), -114, 116, 102, 127, -8, 40, CONC_TOP);
    for (let x = -108, i = 0; x < 98; x += 26, i++) F.box(b, shade(TIN, 0.82 + 0.25 * rnd(i, 90)), x, 127, x + 24, 136 - 2 * (i % 2), -4, 30, shade(TIN, 1.2));
    F.box(b, DARKHOLE, -76, 0, -38, 62, -3, 3); F.box(b, DARKHOLE, -70, 62, -44, 70, -3, 3);
    for (let i = 0; i < 4; i++) F.box(b, shade(WOOD, 0.66 + 0.1 * (i % 2)), -74 + i * 9, 0, -66 + i * 9, 58, -5, 2);
    F.box(b, STEEL, -74, 16, -40, 19, -6, 1); F.box(b, STEEL, -74, 44, -40, 47, -6, 1); F.box(b, BULB, -46, 30, -43, 34, -7, 1);
    for (const [x, h] of [[-84, 54], [-78, 66], [-70, 72], [-58, 75], [-46, 72], [-38, 66], [-32, 54]]) F.box(b, shade(BRICK, 1.34), x, h, x + 8, h + 7, -5, 3);
    pane(b, F, -8, 58, 34, 92, -3, [0.95, 0.66, 0.34]);
    F.box(b, PIPE, -102, 127, -87, 152, -6, 14); F.box(b, PIPE, -66, 173, -30, 186, -7, 14); F.box(b, FL, -36, 168, -28, 190, -9, 18); F.box(b, PIPE, -44, 127, -32, 172, -6, 12);
    F.box(b, PIPE, 40, 40, 190, 56, -16, 14); F.box(b, shade(PIPE, 1.4), 40, 52, 190, 55, -17, 2); F.box(b, shade(PIPE, 0.7), 40, 40, 190, 45, -17, 2);
    for (let x = 62; x < 182; x += 13) { F.box(b, shade(PIPE, 0.5), x, 46, x + 2, 48, -18, 1); F.box(b, shade(PIPE, 1.5), x, 48, x + 2, 49, -18, 1); }
    for (const x of [44, 96, 150]) F.box(b, FL, x, 36, x + 7, 60, -19, 18);
    F.box(b, PIPE, 178, 0, 192, 56, -16, 14); F.box(b, PIPE, 46, 56, 58, 100, -14, 12); F.box(b, FL, 42, 92, 62, 98, -16, 16);
    F.put(b, 'pipe_elbow', -84, 150, -12); F.put(b, 'pipe_straight', 72, 38, -22); F.put(b, 'pipe_straight', 166, 38, -22);
    F.put(b, 'valve_wheel', 122, 53, -24); F.box(b, FL, 119, 56, 125, 72, -18, 4);
    F.box(b, PIPE, 100, 56, 108, 66, -40, 8); F.box(b, PIPE, 100, 62, 108, 70, -40, 34);
    for (let x = 62, i = 0; x < 140; x += 26, i++) F.box(b, shade(CONC, 0.72 + 0.2 * rnd(i, 91)), x, 0, x + 24, 24, -52, 26, shade(CONC, 0.95));
    F.box(b, glow([0.22, 0.30, 0.44]), 66, 24, 136, 26, -50, 22);
    for (let i = 0; i < 5; i++) F.box(b, glow([0.50, 0.60, 0.78]), 72 + i * 13, 26, 78 + i * 13, 27.4, -48 + (i % 2) * 8, 3);
    for (let i = 0; i < 16; i++) { const x = -104 + 190 * rnd(i, 92); F.box(b, [0.24, 0.30, 0.20], x, 0, x + 6 + 8 * rnd(i, 93), 3 + 7 * rnd(i, 94), -5, 1); }
    lantern(b, F, -92, 82, -14);
    const anim = (r, u) => { const v = (u * 3) % 1; F.box(r, glow([0.52, 0.66, 0.86]), 103, 56 - 30 * v * v, 106, 62 - 30 * v * v, -44, 2); };
    return { lamps: [F.P(-90, 78, -46), F.P(14, 60, -44)], anim };
  },
  market(b, q) {
    const F = frame(q), RED_C = mat('cloth', [0.62, 0.25, 0.20]), CREAM = mat('cloth', [0.78, 0.66, 0.44]), BLUE = mat('cloth', [0.28, 0.40, 0.50]), OCHRE = mat('cloth', [0.70, 0.47, 0.19]);
    for (const x of [-116, -10, 96]) { F.box(b, shade(WOOD, 0.9), x, 0, x + 7, 150, 6, 7); F.box(b, shade(WOOD, 1.3), x, 0, x + 2, 150, 5, 2); }
    for (let i = 0; i < 9; i++) {
      const a = -122 + i * 13.6, col = i % 2 ? CREAM : BLUE;
      beam(b, F.P(a + 7, 150, 24), F.P(a + 7, 124, -30), 13, shade(col, 0.95));
      tri(b, F.P(a, 125, -31), F.P(a + 7, 113 - 3 * (i % 3), -31), F.P(a + 14, 125, -31), shade(col, 0.82));
    }
    F.box(b, WOOD, -110, 30, -6, 38, -34, 44, shade(WOOD, 1.35)); F.box(b, shade(WOOD, 0.6), -106, 0, -100, 30, -30, 6); F.box(b, shade(WOOD, 0.6), -18, 0, -12, 30, -30, 6);
    for (let i = 0; i < 8; i++) {                                                    // the counter's skirt: pleats, a ragged foot
      const x = -108 + i * 12.6, col = i % 2 ? CREAM : RED_C, h = 12 + 2 * (i % 2);
      F.box(b, shade(col, 0.9), x, h, x + 12, 32, -36, 1);
      F.line(b, shade(col, 1.24), x + 2.5, h + 1, x + 3.5, 31, 1.6, -37); F.line(b, shade(col, 0.56), x + 9.5, h, x + 8, 31, 1.8, -37);
      tri(b, F.P(x, h, -36), F.P(x + 4 + (i % 3) * 2, h - 5, -36), F.P(x + 12, h, -36), shade(col, 0.72));
    }
    F.box(b, shade(RED_C, 0.42), -108, 27, -7, 32, -37.5, 1);                          // shadow under the counter edge
    for (const [n, x] of [['fruit_basket', -93], ['veg_tray', -60], ['scale', -24]]) F.put(b, n, x, 38, -38);
    F.put(b, 'preserves_row', -82, 70, 16); F.put(b, 'bottle_row', -33, 70, 16);
    F.box(b, shade(WOOD, 0.8), -112, 66, -10, 70, 18, 12);
    F.put(b, 'crate_stack', -150, 0, -14); F.put(b, 'tool_stand', -126, 0, -34);
    for (let i = 0; i < 6; i++) F.box(b, shade(WOOD, 0.86 + 0.28 * (i % 2)), 14 + i * 14, 24, 27 + i * 14, 40, -44, 6);
    F.box(b, shade(WOOD, 1.2), 12, 40, 100, 45, -46, 40); F.line(b, WOOD, 96, 34, 130, 8, 5, -46);
    F.put(b, 'sack_big', 44, 45, -37, undefined, undefined, 0, true); F.put(b, 'sack_big', 26, 45, -41); F.put(b, 'sack_open', 62, 45, -45); F.put(b, 'fruit_crate', 86, 45, -42); F.put(b, 'cloth_bolts', 86, 65, -43);
    for (const x of [32, 80]) { ring(b, F, x, 17, 16, shade(WOOD, 0.72), 5, -52, 3); F.box(b, STEEL, x - 4, 13, x + 4, 21, -56, 4); }
    F.line(b, DARKHOLE, -10, 142, 96, 140, 2, -8); for (const x of [16, 66]) F.line(b, DARKHOLE, x, 141, x, 132, 1.6, -9);
    const anim = (r, u) => {
      const t = u * Math.PI * 2;
      F.put(r, 'o_sign', 42, 134, -12, [0.80, 0.78, 0.76], [37, 0], Math.sin(t) * 2);
      for (const [x, n, ax, k] of [[-66, 'lantern_paper', 8, 0], [-4, 'lantern_box', 6, 2], [90, 'lantern_paper', 8, 4]]) F.put(r, n, x, 118, -34, K.LIT(1.0), [ax, 0], Math.sin(t + k) * 1.6);
      for (const [x0, h0, x1, h1, n, k] of [[-113, 152, -7, 150, 7, 0], [-7, 150, 99, 146, 7, 2]]) for (let i = 0, px = x0, ph = h0; i <= n; i++) {
        const v = i / n, x = x0 + (x1 - x0) * v + Math.sin(t + i + k) * 2, h = h0 + (h1 - h0) * v - 4 * v * (1 - v) * 13;
        if (i) F.line(r, DARKHOLE, px, ph, x, h, 1.6, -36);
        if (i && i < n) F.put(r, i % 3 ? 'o_bulb' : 'o_bulb_red', x, h, -38, K.LIT(1.15), [5.5, 0]);
        px = x; ph = h;
      }
    };
    return { lamps: [F.P(-64, 104, -52), F.P(86, 104, -58)], anim };
  },
  mine(b, q) {
    const F = frame(q), TINC = mat('tin', [0.42, 0.41, 0.45]), TRUST = mat('tin', RUST.slice());
    tinwall(b, F, -108, 0, 94, 112, 0, TINC);
    const PLANK = shade(WOOD, 0.62);
    F.box(b, shade(WOOD, 0.44), -40, 0, 36, 86, -4, 2); for (let x = -28; x < 34; x += 13) F.box(b, shade(WOOD, 0.3), x, 0, x + 1.4, 86, -4.6, 1);
    F.box(b, shade(WOOD, 1.1), -44, 84, 40, 92, -12, 8, shade(WOOD, 1.35));
    for (const h of [26, 54]) F.box(b, PLANK, -40, h, 36, h + 4, -12, 8, shade(WOOD, 1.2));
    for (const [n, x, h] of [['hard_hat', -28, 58], ['hard_hat', -6, 58], ['o_jar_c', 16, 58], ['o_jar_b', 28, 58], ['o_crate', -20, 30], ['o_crate', 14, 30]]) F.put(b, n, x, h, -13, [0.86, 0.80, 0.74]);
    F.put(b, 'miner_lantern', 2, 54, -14, undefined, [6, 0]); F.put(b, 'rubble_small', -4, 0, -10);
    for (const x of [-112, 88]) {
      F.box(b, WOOD, x, 0, x + 11, 118, -26, 14, shade(WOOD, 1.3)); F.box(b, shade(WOOD, 1.35), x, 0, x + 3, 118, -28, 2);
      for (let h = 14; h < 110; h += 31) F.box(b, shade(WOOD, 0.66), x + 6, h, x + 8, h + 17, -28, 1);
      F.line(b, shade(WOOD, 0.8), x + 5, 96, x + 25, 117, 5, -27);
    }
    F.box(b, shade(WOOD, 0.9), -118, 116, 106, 127, -30, 20, shade(WOOD, 1.25));
    for (let x = -122, i = 0; x < 104; x += 12, i++) {                                  // the roof sheets, sloping up to the back
      const col = shade(rnd(i, 97) < 0.3 ? TRUST : TINC, (i % 2 ? 1.12 : 0.86));
      b.quad([F.P(x, 126, -44), F.P(x + 12, 126, -44), F.P(x + 12, 152, 26), F.P(x, 152, 26)], [0, -0.8, -0.6], null, col);
      F.box(b, shade(col, 0.72), x, 122, x + 11, 127, -45, 1);
    }
    F.put(b, 'shovel', 56, 0, -18); F.put(b, 'shovel', 76, 0, -16, [0.86, 0.84, 0.84], undefined, 0, true); F.put(b, 'pickaxe', -76, 0, -20);
    for (let x = -140, i = 0; x < 180; x += 17, i++) F.box(b, shade(WOOD, 0.55 + 0.2 * rnd(i, 98)), x, 0, x + 9, 3, -70, 26);
    for (const dz of [-66, -48]) { F.box(b, STEEL, -144, 3, 184, 6, dz, 4); F.box(b, STEEL_LIT, -144, 6, 184, 8, dz, 4); }
    F.put(b, 'rubble_mid', 142, 0, -34); F.put(b, 'rubble_small', 178, 0, -36);
    F.put(b, 'rubble_big', -132, 0, -28); F.put(b, 'rubble_small', -76, 0, -36); F.put(b, 'hard_hat', -34, 0, -34);
    const anim = (r, u) => {
      for (const [x, k] of [[-99, 0], [95, 3]]) F.put(r, 'miner_lantern', x, 116, -34, K.LIT(1.1), [6, 0], Math.sin(u * Math.PI * 2 + k) * 1.5);
    };
    return { lamps: [F.P(-97, 96, -60), F.P(2, 44, -44), F.P(92, 92, -60)], anim };
  },
  signal(b, q) {
    const F = frame(q), CC = mat('plaster', [0.38, 0.37, 0.42]), WIRE = [0.12, 0.10, 0.14];
    concwall(b, F, -110, 0, 96, 134, 0, CC);
    for (let i = 0; i < 11; i++) { const x = -106 + 196 * rnd(i, 91), l = 16 + 44 * rnd(i, 92), w = 2 + 4 * rnd(i, 93), col = i % 3 ? shade(CC, 0.72) : [0.42, 0.28, 0.24]; F.box(b, col, x, 130 - l, x + w, 130, -3, 1); F.box(b, col, x + w / 3, 130 - l - 10, x + w / 3 + 2, 130 - l, -3, 1); }
    for (const x of [-52, 14, 58]) { F.box(b, shade(CC, 0.66), x, 4, x + 1.6, 128, -3.5, 1); for (let h = 12; h < 126; h += 24) F.box(b, shade(CC, 0.5), x + 4, h, x + 6.5, h + 2.5, -3.6, 1); }
    F.box(b, shade(CC, 0.62), -122, 132, 108, 146, -20, 60, shade(CC, 1.15)); F.box(b, shade(CC, 1.3), -122, 143, 108, 146, -21, 2);
    for (let x = -114, i = 0; x < 100; x += 16, i++) F.box(b, shade(CC, 0.4), x, 128, x + 6, 132, -14, 6);
    pane(b, F, -94, 66, 48, 112, -4, [0.62, 0.80, 0.70], 4);
    for (let h = 92; h < 112; h += 6) F.box(b, shade(CC, 1.25), -94, h, 48, h + 1.4, -5, 1);
    for (const [x, w] of [[-84, 8], [-70, 3], [2, 10], [18, 3]]) F.line(b, glow([0.80, 0.96, 0.88]), x, 80, x + 18, 110, w > 5 ? 2.6 : 1.4, -5.5);
    F.box(b, shade(STEEL, 0.7), -94, 66, 48, 80, -6.5, 1); F.box(b, STEEL_LIT, -94, 79, 48, 81, -7, 1);
    for (const [x, n] of [[-80, 'o_gauge_a'], [-44, 'o_gauge_b'], [-4, 'o_gauge_b'], [34, 'o_gauge_a']]) F.put(b, n, x, 65, -8);
    for (const [x, w, h] of [[-90, 24, 14], [-58, 14, 22], [-20, 30, 12], [20, 18, 18]]) { F.box(b, DARKHOLE, x, 66, x + w, 66 + h, -6, 1); F.box(b, glow(x % 4 ? [0.96, 0.40, 0.24] : [0.54, 0.92, 0.50]), x + 3, 66 + h - 6, x + 6, 66 + h - 3, -8, 1); F.box(b, glow([0.90, 0.80, 0.40]), x + 9, 66 + h - 6, x + 12, 66 + h - 3, -8, 1); }
    F.box(b, shade(STEEL, 0.75), 62, 0, 90, 76, -3, 3); F.box(b, STEEL_LIT, 62, 74, 90, 78, -6, 4); pane(b, F, 70, 50, 82, 64, -5, [0.95, 0.72, 0.40], 1); F.box(b, PAINT, 66, 32, 70, 38, -7, 1);
    for (let i = 0; i < 6; i++) F.box(b, i % 2 ? PAINT : DARKHOLE, -106 + i * 9, 14, -97 + i * 9, 26, -4, 1);
    F.box(b, shade(STEEL, 0.9), -34, 12, 4, 46, -8, 6); for (let h = 18; h < 42; h += 6) F.box(b, DARKHOLE, -29, h, -1, h + 2, -10, 1);
    for (const [x, top, arms] of [[-96, 214, 3], [-70, 190, 2], [70, 178, 2]]) {
      F.line(b, STEEL_LIT, x, 146, x, top, 3.4, 8);
      for (let i = 0; i < arms; i++) F.line(b, STEEL_LIT, x - 13 + i * 2, top - 6 - i * 11, x + 13 - i * 2, top - 6 - i * 11, 2.4, 6);
    }
    F.box(b, TIN, -40, 146, -4, 166, -6, 24, shade(TIN, 1.3)); for (let x = -36; x < -8; x += 7) F.box(b, shade(TIN, 0.55), x, 150, x + 3, 162, -8, 1);
    for (const [h0, h1, drop] of [[124, 120, 9], [120, 114, 14], [127, 122, 5]]) { const a = F.P(-110, h0, -8), c = F.P(96, h1, -8); sag(b, a[0], a[1], c[0], c[1], a[2], drop / q.g.s(a[2]), 2, WIRE); }
    for (const [x, k] of [[52, 0], [55, 1], [58, 0]]) { F.line(b, WIRE, x, 118, x + 3 * k, 0, 2, -9 - k); }
    F.box(b, STEEL, 49, 58, 63, 64, -12, 3); F.box(b, STEEL, 49, 22, 63, 28, -12, 3);
    for (const [to, h, dz] of [[-360, 110, 20], [-420, 150, 30]]) { const a = F.P(-96, 210, 8), c = F.P(to, h, dz); sag(b, a[0], a[1], c[0], c[1], a[2], 40, 2, WIRE); }
    F.box(b, STEEL, 24, 146, 42, 152, -8, 10);
    const anim = (r, u) => {
      F.put(r, 'warning_lamp', 33, 152, -9, u < 0.5 ? K.LIT(1.2) : [0.62, 0.56, 0.60], [6, 18]);
      if (u < 0.5) for (const [x, h, w, t] of [[19, 159, 5, 2], [42, 159, 5, 2], [32, 171, 2, 5]]) F.box(r, glow([0.90, 0.26, 0.18]), x, h, x + w, h + t, -9, 1);
    };
    lantern(b, F, 58, 90, -16);
    return { lamps: [F.P(-24, 70, -52), F.P(76, 80, -52)], anim };
  },
  green(b, q) {
    if (GA.ready()) {
      const G = frame(q); GA.house(b, G, q.night, (x, h, dz) => lantern(b, G, x, h, dz));
      return { lamps: [G.P(-70, 96, -40), G.P(68, 96, -40)], anim: GA.vines(G) };
    }
    const F = frame(q), IRON = [0.50, 0.56, 0.52], POT = [0.66, 0.36, 0.24], LF = [0.24, 0.42, 0.18], SOIL = [0.20, 0.13, 0.11];
    const pot = (x, h, w, dz, seed) => {
      F.box(b, shade(POT, 0.82 + 0.3 * rnd(seed, 110)), x + 2, h, x + w - 2, h + w * 0.62, dz, w * 0.7); F.box(b, shade(POT, 1.2), x, h + w * 0.62, x + w, h + w * 0.62 + 4, dz - 1, w * 0.75, SOIL);
      for (let k = 0; k < 7; k++) leafAt(b, F, x + w / 2, h + w * 0.7 + 3 + 3 * (k % 3), (k % 2 ? 1 : -1) * (5 + 9 * rnd(seed, k)), 4 + 12 * rnd(k, seed), dz - 2 - k % 3, shade(LF, 0.8 + 0.7 * rnd(seed + k, 111)));
    };
    for (const x of [-112, -38, 36, 104]) { F.box(b, IRON, x, 0, x + 5, 134, 8, 6); F.box(b, shade(IRON, 1.4), x, 0, x + 1.6, 134, 7, 2); }
    F.box(b, IRON, -116, 132, 112, 138, 6, 10, shade(IRON, 1.3));
    for (const [a, c] of [[-112, -38], [-38, 36], [36, 109]]) { const m = (a + c) / 2 + 2; F.line(b, IRON, a, 136, m, 168, 4, 8); F.line(b, IRON, m, 168, c, 136, 4, 8); F.line(b, IRON, m, 136, m, 168, 2, 9); F.line(b, shade(IRON, 0.8), a, 136, m, 152, 2, 9); F.line(b, shade(IRON, 0.8), m, 152, c, 136, 2, 9); }
    for (let x = -112; x < 100; x += 18) { F.line(b, shade(IRON, 0.62), x, 8, x + 18, 108, 1.4, 14); F.line(b, shade(IRON, 0.62), x + 18, 8, x, 108, 1.4, 14); }
    for (const h of [30, 70]) { F.box(b, WOOD, -106, h, -42, h + 4, -14, 18, shade(WOOD, 1.3)); for (let i = 0; i < 3; i++) pot(-104 + i * 21, h + 4, 17 + 2 * rnd(i, h), -12, i + h); }
    F.box(b, STEEL, -106, 0, -103, 72, -10, 3); F.box(b, STEEL, -45, 0, -42, 72, -10, 3);
    for (const [x, dz] of [[50, -24], [80, -12]]) {                                      // water barrels
      for (let i = 0; i < 5; i++) F.box(b, shade(WOOD, i % 2 ? 1.05 : 0.86), x + i * 6, 0, x + 6 + i * 6, 46, dz, 24);
      for (const h of [7, 33]) F.box(b, STEEL, x - 1, h, x + 31, h + 4, dz - 2, 1);
      F.box(b, glow([0.24, 0.36, 0.46]), x + 2, 46, x + 28, 47.6, dz + 2, 18);
    }
    pot(-32, 0, 24, -26, 4); pot(-6, 0, 18, -40, 5); pot(112, 0, 22, -30, 6);
    F.box(b, [0.42, 0.52, 0.56], 14, 0, 32, 18, -44, 12); F.line(b, [0.42, 0.52, 0.56], 30, 10, 44, 24, 3.4, -45); F.line(b, STEEL_LIT, 15, 18, 29, 27, 2, -45);
    for (const x of [-70, 68]) { F.line(b, STEEL, x, 134, x, 112, 1.6, 2); lantern(b, F, x, 101, 2); }
    const anim = (r, u) => {
      for (let n = 0; n < 12; n++) {
        const x = -108 + n * 19 + 8 * rnd(n, 112), len = 3 + Math.floor(6 * rnd(n, 113));
        for (let k = 0; k < len; k++) {
          const h = 133 - k * 8, sway = Math.sin(u * Math.PI * 2 + n * 1.3 + k * 0.4) * k * 0.5;
          leafAt(r, F, x + sway, h, (k % 2 ? 1 : -1) * (6 + 5 * rnd(n, k)), -3, -2, shade(LF, 0.7 + 0.9 * rnd(n + k, 114)));
        }
      }
    };
    return { lamps: [F.P(-70, 96, -40), F.P(68, 96, -40)], anim };
  },
};

const PROPS = {
  tank(b, F) {
    F.put(b, 'bucket_iron', 43, 0, -10); F.put(b, 'bucket_wood', 66, 0, -6);
    F.line(b, shade(WOOD, 1.25), -58, 4, -36, 92, 4, -6);
  },
  market(b, F) {
    F.put(b, 'sack_big', -62, 0, -10); F.put(b, 'sack_open', -40, 0, -22);
    F.put(b, 'fruit_crate', 52, 0, -12); F.put(b, 'veg_tray', 52, 19, -14);
  },
  mine(b, F) {
    F.line(b, shade(WOOD, 1.3), 38, 10, 56, 76, 4.4, -8); F.line(b, STEEL_LIT, 50, 76, 62, 73, 4, -8);
    F.put(b, 'hard_hat', 38, 0, -12);
    lantern(b, F, -54, 8, -12);
    F.put(b, 'rubble_small', -84, 0, -7);
  },
  signal(b, F) {
    F.put(b, 'radio_set', 53, 0, -14);
    F.line(b, STEEL_LIT, 66, 28, 78, 62, 2, -10);
    F.put(b, 'cable_coil', -52, 0, -11);
  },
  green(b, F) {
    if (GA.ready()) return GA.props(b, F);
    F.box(b, WOOD, 32, 0, 76, 11, -12, 20, [0.22, 0.14, 0.11]);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) leafAt(b, F, 36 + i * 5, 12, s * 4, 6 + 3 * rnd(i, 117), -10 - (i % 3) * 3, shade([0.36, 0.62, 0.24], 0.8 + 0.5 * rnd(i, 118)));
    F.box(b, [0.66, 0.36, 0.24], -68, 0, -50, 17, -10, 12); F.box(b, [0.78, 0.44, 0.28], -71, 15, -47, 20, -11, 13);
    for (let k = 0; k < 8; k++) leafAt(b, F, -59, 22 + (k % 4) * 5, (k % 2 ? 1 : -1) * (8 + 8 * rnd(k, 119)), 6, -10 - k % 3, shade([0.28, 0.50, 0.20], 0.8 + 0.6 * rnd(k, 120)));
  },
};

const both = (a, c) => (a && c ? (r, u) => { a(r, u); c(r, u); } : a || c || null);

function lampPost(b, x, y, top, z) {
  b.box(x - 4, x + 4, y, top, z, z + 8, STEEL, STEEL_LIT);
  for (let h = y + 14, i = 0; h < top - 6; h += 17, i++) b.box(x - 4.6, x + 4.6, h, h + 2, z - 1, z, rnd(i, 130) < 0.5 ? RUST : shade(STEEL, 0.6));
  b.box(x - 12, x + 22, y - 8, y, z - 6, z + 12, STEEL, STEEL_LIT);
  b.box(x + 6, x + 18, y, y + 6, z - 4, z + 6, BULB);
  return [x + 12, y + 8, z];
}
function gantry(b, id, X, Y, top, z, x0, floor, g) {
  const F = { b: (col, sx0, h0, sx1, h1, dz = 0, deep = 8, lid) => b.box(X(sx0, z + dz), X(sx1, z + dz), Y(floor - h1, z + dz), Math.min(top, Y(floor - h0, z + dz)), z + dz, z + dz + deep, col, lid || shade(col, 1.3)) };
  const L = x0 + 194, R = x0 + 298, base = { tank: [0.34, 0.42, 0.46], market: WOOD, mine: shade(WOOD, 0.82), signal: STEEL_LIT, green: [0.50, 0.56, 0.52] }[id] || STEEL_LIT;
  const art = id === 'green' && GA.ready();
  if (art) GA.gantry(b, frame({ g, at: X, cx: 0, z, top: Y(floor, z), ground: top }), L, R);
  for (const [sx, i] of art ? [] : [[L, 0], [R, 1]]) {
    F.b(base, sx - 4, -8, sx + 4, 130, 0, 9);
    F.b(shade(base, 1.45), sx - 4, -8, sx - 2.4, 130, -1, 1);
    for (let h = 16, n = 0; h < 122; h += 27, n++) F.b(shade(base, 0.62), sx - 5.6, h + 6 * rnd(n, 131 + i), sx + 5.6, h + 4 + 6 * rnd(n, 131 + i), -2, 2);
    F.b(shade(base, 0.7), sx - 9, -8, sx + 9, 6, -3, 12);
  }
  if (!art) { F.b(base, L - 12, 126, R + 12, 137, -2, 16); F.b(shade(base, 0.6), L - 12, 126, R + 12, 128.4, -3, 1); }
  if (id === 'mine') for (const [a, c] of [[L, 1], [R, -1]]) for (let n = 0; n < 5; n++) F.b(shade(base, 0.8), a + c * (4 + n * 5) - 3, 100 + n * 5, a + c * (4 + n * 5) + 3, 107 + n * 5, 0, 6);
  if (id === 'signal') { F.b(base, L, 112, R, 116, 2, 4); for (let sx = L + 8, i = 0; sx < R - 6; sx += 9, i++) F.b(shade(base, 0.7), sx, 116 + (i % 2) * 5, sx + 5, 121 + (i % 2) * 5, 3, 3); }
  if (id === 'tank') { for (const sx of [L - 14, R + 8]) F.b(shade(base, 0.66), sx, 123, sx + 6, 140, -4, 20); F.b(shade(base, 1.5), L - 12, 134, R + 12, 135.4, -3, 1); }
  if (id === 'market') for (let sx = L - 6, i = 0; sx < R + 6; sx += 14, i++) { const col = [[0.62, 0.25, 0.20], [0.78, 0.66, 0.44], [0.28, 0.40, 0.50]][i % 3]; F.b(col, sx + 1, 118, sx + 12, 126, -5, 2); F.b(col, sx + 4, 113, sx + 9, 118, -5, 2); }
  if (id === 'green' && !art) for (let i = 0; i < 44; i++) { const sx = L - 12 + (R - L + 22) * rnd(i, 132), h = 122 - 16 * rnd(i, 133) * rnd(i, 134); F.b(shade([0.26, 0.46, 0.20], 0.7 + 0.8 * rnd(i, 135)), sx, h, sx + 4 + 3 * rnd(i, 136), h + 4, -6 - (i % 3), 3); }
  F.b(STEEL, x0 + 262, 108, x0 + 264, 126, -4, 2);
  F.b(STEEL, x0 + 255, 108, x0 + 271, 111, -6, 8);
  F.b(BULB, x0 + 258, 97, x0 + 268, 108, -5, 6);
  F.b(STEEL, x0 + 256, 94, x0 + 270, 97, -6, 8);
  return [X(x0 + 263, z - 20), Y(floor - 96, z - 20), z - 20];
}

const dressed = (anim, g) => anim && ((r, u) => anim(K.dress(r, g), u));
export function dockPlatform(b, g, groundY, width, id, zid = 'home', lv = 4) {
  K.dress(b, g);
  if (id === 'final') { const o = greenStop(b, g, groundY, width, lv); return { ...o, anim: dressed(o.anim, g) }; }
  const z = g.zFar + 34, s = g.s(z), W = (px) => px / s, Y = (sy) => g.hz + (sy - g.hz) / s;
  const top = Y(455), half = W(width / 2), lamps = [];
  slab(b, -half, half, top, groundY, z, z + 130, id, zid, g);
  trim(b, g, -half, half, top, z, id);
  const at = (sx, d) => sx / g.s(d);
  const house = (HOUSES[id] || HOUSES.signal)(b, { g, at, cx: 142, z: z + 92, top, ground: groundY });
  for (const sx of [-width / 2 + 34, width / 2 - 24]) lamps.push(id === 'market' && sx > 0 ? [W(sx) + 12, Y(455 - 118) + 8, z + 60] : lampPost(b, W(sx), Y(455 - 118), top, z + 60));
  lamps.push(...house.lamps);
  b.box(W(-26), W(-22), Y(332), top, z + 40, z + 46, STEEL, STEEL_LIT);                        // the post the name plate hangs on
  const side = { market: 366, mine: 396 }[id] || 0;
  const zm = z + 118;
  if (id === 'mine') mineLedge(b, g, side, zm, top, groundY);   // the shaft mouth and the cart must stand where they can be seen, not down behind the platform
  const mark = MARKS[id] ? MARKS[id](b, { g, at: (sx, d) => sx / g.s(d), cx: side || -170, z: zm, top: side && id !== 'mine' ? groundY : top, ground: groundY }) : { lamps: [], anim: null };
  return { z, top, lamps: lamps.concat(mark.lamps.slice(0, 1)), anim: dressed(both(house.anim, mark.anim), g), side: side && side + 230 };
}

function mineLedge(b, g, cx, z, top, ground) {
  const X = (dx, d) => (cx + dx) / g.s(z + d), STONE = mat('rock', [0.40, 0.33, 0.27]);
  const step = (ground - top) / 4;
  for (let row = 0; row < 4; row++)
    for (let dx = -196 - (row % 2) * 17, k = 0; dx < 190; dx += 34, k++) {
      const c = shade(STONE, 0.56 + 0.5 * rnd(row * 16 + k, 140) + (row === 0 ? 0.1 : 0)), y = top + row * step + 3 * (rnd(k, 142 + row) - 0.5);
      b.box(X(Math.max(dx, -196), -66), X(Math.min(dx + 32, 190), -66), y + 1, y + step, z - 66 + 5 * rnd(k, 141 + row), z + 40, c, shade(c, 1.04));
    }
  b.box(X(-200, -72), X(196, -72), top - 3, top + 3, z - 72, z + 40, shade(WOOD, 0.8), shade(WOOD, 1.25));
}

function wetGround(b, g, groundY, x0, width, ground, zid) {
  const zOf = (sy) => g.d * ((groundY - g.hz) / (sy - g.hz) - 1);
  const P = (sx, sy, lift) => { const z = zOf(sy); return [g.world(sx, sy, z)[0], groundY - lift, z]; };
  const stone = ground.map((v) => v / 255);
  for (let i = 0; i < 75; i++) {
    const sx = x0 - 300 + (width + 560) * rnd(i, 21), sy = 540 + 104 * rnd(i, 22), w = 3 + 6 * rnd(i, 23);
    const a = P(sx, sy, 0), c = P(sx + w, sy, 0);
    b.box(a[0], c[0], groundY - 2 - 3 * rnd(i, 24), groundY, a[2], a[2] + 8, shade(stone, 0.85 + 0.4 * rnd(i, 25)));
  }
  if (zid === 'sand') return;
  const water = [0.15, 0.18, 0.27], warm = [0.34, 0.26, 0.22];
  [[x0 - 150, 612, 74], [x0 + 36, 578, 60], [x0 + 112, 628, 92], [x0 + 262, 590, 70], [x0 + 356, 622, 86], [x0 + 470, 572, 52], [x0 + 560, 614, 66]].forEach(([sx, sy, w], i) => {
    const blot = (cx, cy, rx, ry, seed, lift, col) => {
      const n = 16, ring = [];
      for (let k = 0; k < n; k++) {
        const t = (k / n) * Math.PI * 2, r = 0.62 + 0.62 * rnd(i * 16 + k, seed);
        ring.push(P(cx + Math.cos(t) * rx * r, cy + Math.sin(t) * ry * r, lift));
      }
      const mid = P(cx, cy, lift);
      for (let k = 0; k < n; k++) b.quad([mid, ring[k], ring[(k + 1) % n], mid], [0, -1, 0], null, glow(col));
    };
    blot(sx, sy, w / 2, 5.5, 41, 1, water);
    const lx = sx + w * (rnd(i, 30) - 0.5) * 0.25;
    for (const [k, f] of [0.62, 0.42, 0.22].entries()) blot(lx, sy, w * f / 2, 5.5 * f * 1.1, 42 + k, 1.4 + k * 0.4, water.map((v, c) => v + (warm[c] - v) * (k + 1) / 3));
  });
}

export function nightStation(b, g, groundY, x0, width, floor, id, ground = [90, 80, 72], zid = 'home') {
  K.dress(b, g);
  const zMid = g.zFar + 60, z0 = g.zFarRail + 30, z1 = z0 + 250;
  const X = (sx, z) => g.world(sx, floor, z)[0], Y = (sy, z) => g.hz + (sy - g.hz) / g.s(z);
  const top = Y(floor, zMid), x1 = x0 + width, lamps = [];
  slab(b, X(x0, z0), X(x1 + 260, z0), top, groundY, z0, z1, id, zid, g);
  b.box(X(x0, z0), X(x1 + 260, z0), top - 2, top + 1, z0 - 9, z0 - 8, glow([0.44, 0.40, 0.36]));      // the rim stays readable in the dark zones
  b.box(X(x0, z0), X(x0 + 3, z0), top, groundY, z0 - 10, z0 - 9, glow([0.34, 0.31, 0.30]));
  if (zid !== 'storm') wetGround(b, g, groundY, x0, width, ground, zid);   // the canyon stop stands over the gorge: no yard in front

  const N = [405, window.I4NIGHT.stopLight(id).at];   // 12-24: the big thing stands near the middle of the screen, the building at the far end
  const house = (HOUSES[id] || HOUSES.signal)(b, { g, at: X, cx: x0 + N[0], z: z0 + 206, top, ground: groundY, night: true });
  const hung = gantry(b, id, X, Y, top, z0 + 96, x0, floor, g);
  const mark = (MARKS[id] || MARKS.signal)(b, { g, at: X, cx: x0 + N[1], z: z0 + (id === 'market' ? 252 : 200), top, ground: groundY, night: true });
  lamps.push(...house.lamps, hung, ...mark.lamps.slice(0, 1));
  if (PROPS[id]) PROPS[id](b, frame({ g, at: X, cx: x0 + 186, z: zMid + 14, top, ground: groundY }));
  const spill = [x0 + 100, x0 + 340].map((sx) => [X(sx, z0 - 60), groundY - 64, z0 - 60]);
  return { top, z0, zMid, lamps, spill, focus: N[1], anim: dressed(both(house.anim, mark.anim), g), red: mark.red || null };
}
