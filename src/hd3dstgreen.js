import * as K from './hd3dstkit.js?v=0.8.6';

export const ready = K.ready;
export const atlas = K.canvas;
export const pending = K.pending;
const DAY = [1.04, 1.04, 1.04];
const SUN = [1.62, 1.44, 1.22];   // the glass catches the evening sky on arrival
const IRON = [0.50, 0.56, 0.52], HI = [0.70, 0.77, 0.70], LO = [0.22, 0.25, 0.24];
const rnd = (i, k) => { const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
const abc = (i) => 'abc'[((i % 3) + 3) % 3];
const kAt = (F, dz) => 1 / (F.P(1, 0, dz)[0] - F.P(0, 0, dz)[0]);   // world units per screen px at that depth

function rect(b, F, name, dx0, h0, dx1, h1, dz, col = DAY) {
  const a = F.P(dx0, h1, dz), c = F.P(dx1, h0, dz);
  K.fill(b, kAt(F, dz), a[0], c[0], a[1], c[1], a[2], name, col);
}
function put(b, F, name, dx, h, dz, { anchor, sway = 0, flip = false, col = DAY } = {}) {
  const p = F.P(dx, h, dz);
  K.stand(b, kAt(F, dz), name, p[0], p[1], p[2], col, anchor, sway, flip);
}
function edge(b, F, dx0, h0, dx1, h1, dz) {
  F.box(b, HI, dx0, h1 - 1, dx1, h1, dz - 1, 1);
  F.box(b, LO, dx0, h0, dx1, h0 + 1, dz - 1, 1);
}

export function platform(b, g, x0, x1, top, ground, z0, z1, hue = 'olive', back = [0.20, 0.20, 0.18]) {
  const foot_ = hue === 'olive' ? 'foot_front_' : 'foot_' + hue + '_';
  const k = g.s(z0), px = 1 / k;
  K.lid(b, k, x0, x1, top - 0.8, z0, z1, (i) => 'platform_top_' + hue + '_' + 'abacbcab'[i % 8], DAY);
  b.box(x0, x1, top, ground, z0 + 1, z1, back);                                   // the body behind, and its ends
  const lip = top - 1, under = lip + 11 * px, foot = ground - 20 * px;
  K.fill(b, k, x0 - 4 * px, x1 + 4 * px, lip, under, z0 - 7, (i) => 'platform_coping_' + hue + '_' + 'abaacab'[i % 7], DAY);
  K.fill(b, k, x0, x1, under, foot, z0, (i, j) => 'platform_front_' + hue + '_' + 'aababcaab'[(i * 2 + j * 5) % 9], DAY);
  K.fill(b, k, x0, x1, foot, ground, z0 - 0.4, (i) => foot_ + 'abacb'[i % 5], DAY);
  b.quad([[x0, under, z0 - 0.6], [x1, under, z0 - 0.6], [x1, under + 3 * px, z0 - 0.6], [x0, under + 3 * px, z0 - 0.6]], [0, 0, -1], null, [0.13, 0.13, 0.12]);   // shadow of the coping
}

const GRID = [
  ['vine', 'clean', 'vine', 'drops', 'boarded', 'dusty', 'vine', 'clean'],
  ['drops', 'vine', 'dusty', 'plants', 'clean', 'drops', 'broken', 'plants'],
  ['plants', 'dusty', 'plants', 'blade', 'drops', 'plants', 'bush', 'dusty'],
  ['bush', 'blade', 'bush', 'bush', 'dusty', 'blade', 'bush', 'bush']];
export function dome(b, F, night) {
  const tone = night ? 'lit' : 'day', glass = night ? K.LIT(0.86) : SUN, X0 = -128, X1 = 128, WALL = 138;
  const FRAME = [0.66, 0.68, 0.64], k = kAt(F, 2);
  const apex = F.P(0, 214, 1), l = F.P(X0, WALL, 1), m = F.P(0, WALL, 1), r = F.P(X1, WALL, 1);
  const p2 = (p) => [p[0], p[1]], roofCol = night ? K.LIT(0.8) : SUN, kr = kAt(F, 1);
  K.cut(b, kr, [p2(l), p2(apex), p2(m), p2(m)], apex[2], 'glass_roof_' + tone + '_a', roofCol, l[0], apex[1]);
  K.cut(b, kr, [p2(apex), p2(r), p2(m), p2(m)], apex[2], 'glass_roof_' + tone + '_b', roofCol, m[0], apex[1]);
  put(b, F, 'glass_hole_' + tone + '_a', 18, 176, -2, { anchor: [20, 18], col: glass });
  for (let i = 0; i < 8; i++) {
    const a = X0 + i * 32;
    F.line(b, FRAME, a, WALL, 0, 214, 2, -9);
    F.line(b, HI, a, WALL + 1, 0, 215, 0.8, -10);
  }
  F.line(b, FRAME, X1, WALL, 0, 214, 3.4, -9);
  F.box(b, FRAME, -5, 212, 5, 226, -9, 6); F.box(b, HI, -5, 225, 5, 226, -10, 1); F.box(b, LO, -5, 212, 5, 213, -10, 1);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++)
    rect(b, F, 'pane_' + GRID[j][i] + '_' + tone + '_' + abc(i + j * 2 + Math.floor(i / 3)), X0 + i * 32, WALL - 29 * (j + 1), X0 + i * 32 + 32, WALL - 29 * j, 2, glass);
  const dim = night ? [5.46, 5.56, 5.38] : [0.86, 0.96, 0.74], board = night ? [3.20, 3.17, 3.12] : [0.46, 0.40, 0.30];
  F.box(b, board, 44, 57, 126, 60, -1.4, 1);
  for (const [n, x, h] of [['seedling_mug', 56, 60], ['seedling_clay', 84, 60], ['seedling_can', 112, 60], ['bucket_tomato', 66, 22], ['pot_broadleaf', 102, 22]])
    put(b, F, n, x, h, -1.8, { col: dim });
  put(b, F, 'vine_hang_b', 78, WALL - 2, -1.6, { anchor: [8, 0], col: dim });
  for (let i = 0; i <= 8; i++) {   // uprights
    const w = i % 4 ? 3 : 5, x = X0 + i * 32 - Math.floor(w / 2);
    rect(b, F, 'frame_v' + w + '_' + 'abbacabab'[i], x, 22, x + w, WALL, -3);
  }
  for (const [h, w, v] of [[WALL, 5, 'b'], [109, 3, 'b'], [80, 3, 'a'], [51, 3, 'c']])
    rect(b, F, 'frame_h' + w + '_' + v, X0 - 2, h - Math.ceil(w / 2), X1 + 2, h + Math.floor(w / 2), -4);
  for (const i of [0, 4, 8]) put(b, F, 'frame_joint_' + abc(i / 4), X0 + i * 32, WALL, -5, { anchor: [4, 4] });
  rect(b, F, (i) => 'foot_wall_' + 'bacb'[i % 4], X0 - 6, 0, X1 + 6, 22, -8);
  F.box(b, [0.62, 0.60, 0.54], X0 - 7, 22, X1 + 7, 23.4, -11, 6);
  return F;
}

export function house(b, F, night, lantern) {
  const glow = (c) => c.map((v) => v + 3);
  for (const x of [-112, -38, 36, 104]) {
    rect(b, F, 'post_iron_sage_' + (x < 0 ? 'a' : 'b'), x - 1.5, 0, x + 6.5, 134, 7);
    put(b, F, 'post_foot_sage_' + (x % 3 ? 'a' : 'b'), x + 2.5, 0, 4);
  }
  for (const [a, c] of [[-112, -38], [-38, 36], [36, 109]]) {
    const m = (a + c) / 2 + 2;
    for (const [x0, y0, x1, y1, w] of [[a, 138, m, 168, 4], [m, 168, c, 138, 4], [m, 138, m, 168, 2], [a, 138, m, 153, 2], [m, 153, c, 138, 2]]) {
      F.line(b, [0.34, 0.38, 0.36], x0, y0, x1, y1, w, 8);
      F.line(b, [0.46, 0.50, 0.47], x0, y0 + w * 0.4, x1, y1 + w * 0.4, 0.9, 7);
      for (let i = 1; i < 4; i++) if (rnd(x0 + i, y0 + w) > 0.45) {   // rust along the bar
        const t = i / 4 + 0.08 * rnd(i, x0), px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        F.box(b, [0.44, 0.27, 0.19], px - 2, py - 1, px + 1 + 2 * rnd(py, i), py + 1, 6, 1);
      }
    }
    for (const [x, y] of [[a, 138], [m, 168]]) put(b, F, 'frame_joint_' + abc(Math.round(x / 37)), x, y, 5, { anchor: [4, 4], col: [0.52, 0.58, 0.55] });
  }
  for (let x = -112; x < 100; x += 36) { F.line(b, LO, x, 8, x + 36, 130, 1.2, 14); F.line(b, LO, x + 36, 8, x, 130, 1.2, 14); }
  rect(b, F, (i) => 'beam_iron_sage_' + 'abc'[i % 3], -120, 130, 116, 141, 5);
  const SEED = [['seedling_can', 'seedling_mug', 'seedling_clay'], ['seedling_jug', 'seedling_clay', 'seedling_box']];
  [30, 70].forEach((h, n) => {
    rect(b, F, 'planks_h_warm_' + 'ab'[n], -110, h - 3, -36, h + 4, -13);
    edge(b, F, -110, h - 3, -36, h + 4, -13);
    for (const x of [-106, -41]) rect(b, F, 'post_iron5_sage_a', x - 2, h - 30, x + 3, h - 3, -11);
    for (let i = 0; i < 3; i++) put(b, F, SEED[n][i], -96 + i * 24 + (n ? 2 : -1), h + 4, -15 - i % 2);
  });
  for (const [x, dz, v] of [[50, -24, 'a'], [80, -12, 'b']]) {
    [0.46, 0.66, 0.86, 0.70, 0.48].forEach((s, i) => {
      rect(b, F, 'planks_v_warm_' + v, x + i * 6, 0, x + i * 6 + 6, 46, dz, [s, s * 0.96, s * 0.95]);
      F.box(b, [0.13, 0.09, 0.08], x + i * 6, 0, x + i * 6 + 1.2, 46, dz - 0.6, 1);
    });
    F.box(b, [0.13, 0.09, 0.08], x + 29, 0, x + 30, 46, dz - 0.6, 1);
    for (const h of [7, 33]) {
      F.box(b, [0.34, 0.36, 0.40], x - 1, h, x + 31, h + 4, dz - 2, 1);
      F.box(b, [0.62, 0.64, 0.66], x - 1, h + 3, x + 31, h + 4, dz - 3, 1);
      for (let i = 0; i < 3; i++) F.box(b, [0.52, 0.30, 0.20], x + 3 + i * 11 + 3 * rnd(i, h), h + 1, x + 5 + i * 11 + 3 * rnd(i, h), h + 3, dz - 3, 1);
    }
    F.box(b, [0.52, 0.42, 0.30], x - 1, 46, x + 31, 48, dz - 1, 24);
    F.box(b, glow([0.24, 0.36, 0.46]), x + 2, 48, x + 28, 49, dz + 2, 18);
  }
  put(b, F, 'bucket_tomato', -20, 0, -26, { anchor: [21, 72] });
  put(b, F, 'pot_moss', 6, 0, -38);
  put(b, F, 'watering_can', 30, 0, -44);
  put(b, F, 'pot_broadleaf', 112, 0, -30, { anchor: [26, 62] });
  for (const x of [-70, 68]) { F.line(b, LO, x, 132, x, 112, 1.6, 2); lantern(x, 101, 2); }
}
const VINE = { a: [10, 0], b: [18, 0], c: [16, 0] };
export const vines = (F) => (r, u) => {
  [[-104, 'b', 0], [-84, 'a', 1], [-22, 'c', 0], [44, 'a', 1], [96, 'c', 0]].forEach(([x, v, back], n) => {
    put(r, F, 'vine_hang_' + v, x, 134 + (n % 3) * 2, back ? 9 : -2, { anchor: VINE[v], sway: 1.6 * Math.sin(u * Math.PI * 2 + n * 1.7), flip: n % 4 === 1, col: back ? [0.46, 0.60, 0.58] : [0.68, 0.84, 0.80] });
  });
};

export function props(b, F) {
  put(b, F, 'bed_back', 56, 4, -8);
  put(b, F, 'seedling_box', 42, 0, -14);
  put(b, F, 'seedling_clay', 68, 0, -16);
  put(b, F, 'pot_moss', -60, 0, -11);
}

export function gantry(b, F, L, R) {
  for (const [x, v] of [[L, 'a'], [R, 'b']]) {
    rect(b, F, 'post_iron_sage_' + v, x - 4, -8, x + 4, 130, 0);
    put(b, F, 'post_foot_sage_' + v, x, -8, -4);
  }
  rect(b, F, (i) => 'beam_iron_sage_' + 'bac'[i % 3], L - 12, 126, R + 12, 137, -3);
  put(b, F, 'vine_hang_a', L + 8, 127, -4, { anchor: VINE.a, col: [0.72, 0.88, 0.82] });
  put(b, F, 'vine_hang_c', R - 8, 127, -4, { anchor: VINE.c, flip: true, col: [0.72, 0.88, 0.82] });
}
