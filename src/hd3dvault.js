import * as K from './hd3dstkit.js?v=0.18';
const rnd = (i, k) => { const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
const mat = (m, c) => Object.assign(c.slice(), { mat: m });   // a face of this colour gets the grain picture of material m (K.dress)
const shade = (c, k) => { const o = c.map((v) => v * k); if (c.mat) o.mat = c.mat; return o; };
const glow = (c) => c.map((v) => v + 3);   // self-lit: shows exactly this colour, however dim
const MORTAR = mat('stone', [0.10, 0.08, 0.09]), ROCK = mat('rock', [0.24, 0.18, 0.18]);
const BRICKS = [[0.31, 0.22, 0.20], [0.33, 0.21, 0.17], [0.28, 0.23, 0.22], [0.35, 0.27, 0.20], [0.25, 0.22, 0.23]].map((c) => mat('plaster', c));
const STEEL = mat('steel', [0.36, 0.33, 0.34]), LIT = [0.58, 0.48, 0.42], DOOR = mat('steel', [0.46, 0.40, 0.38]), BRASS = mat('steel', [0.62, 0.45, 0.24]), RUST = mat('steel', [0.50, 0.29, 0.20]), WOOD = mat('woodv', [0.46, 0.31, 0.20]);
const PLATE = mat('steel', [0.27, 0.26, 0.28]), PIPE = mat('steel', [0.26, 0.31, 0.29]), SIGN = mat('woodh', [0.52, 0.45, 0.31]), PAINT = mat('steel', [0.20, 0.33, 0.34]);
const SLAB = mat('stone', [0.34, 0.31, 0.30]), FACE_C = mat('stone', [0.25, 0.22, 0.22]), YELLOW = [0.66, 0.50, 0.18];
const BULB = glow([1.0, 0.80, 0.48]);
export const ZW = 1150;          // depth of the back wall
const FACE = [0, 0, -1], UP = [0, -1, 0];
const DECK_SY = 465, PLAT_DEEP = 200;   // platform: front edge row in the 3D picture, how far it goes back

export function vaultScene(b, g, camMax) {
  K.dress(b, g);
  const s = g.s(ZW), hz = g.hz, k = 1 / s;
  const wide = Math.ceil(1280 + camMax * s / g.s(g.zPeople));
  const P = (u, sy, dz) => [640 + (u - 640) * k, hz + (sy - hz) * k, ZW + (dz || 0)];
  const box = (u0, y0, u1, y1, dz, deep, col, top) => { const a = P(u0, y0, dz), c = P(u1, y1, dz); b.box(a[0], c[0], a[1], c[1], a[2], a[2] + deep, col, top); };
  const flat = (u0, y0, u1, y1, dz, col) => b.quad([P(u0, y0, dz), P(u1, y0, dz), P(u1, y1, dz), P(u0, y1, dz)], FACE, null, col);
  const poly = (pts, dz, col) => b.quad(pts.map((p) => P(p[0], p[1], dz)), FACE, null, col);
  const tri = (p, q, r, col) => b.quad([p, q, r, p], FACE, null, col);
  const line = (u0, y0, u1, y1, w, dz, col) => {
    const dx = u1 - u0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    b.quad([P(u0 + nx, y0 + ny, dz), P(u1 + nx, y1 + ny, dz), P(u1 - nx, y1 - ny, dz), P(u0 - nx, y0 - ny, dz)], FACE, null, col);
  };
  const ring = (u, y, r0, r1, dz, col, seg = 40, from = 0, to = Math.PI * 2) => {
    for (let i = 0; i < seg; i++) {
      const a = from + i / seg * (to - from), a2 = from + (i + 1) / seg * (to - from);
      const at = (r, t) => P(u + Math.cos(t) * r, y + Math.sin(t) * r, dz);
      const tone = col[0] > 2 ? 1 : 1 - 0.22 * Math.cos(a - Math.PI * 0.25);
      b.quad([at(r0, a), at(r1, a), at(r1, a2), at(r0, a2)], FACE, null, tone === 1 ? col : shade(col, tone));
    }
  };
  const floorY = hz + (600 - hz) * s;   // where the floor meets the wall on screen
  const x0 = -500, x1 = wide + 500;
  const grand = wide - 640;   // centred on the tail-car view, where the screen opens
  const first = grand - Math.ceil((grand - x0) / 1000) * 1000;
  const themeOf = (n) => (n % 2 === 0 ? (((n % 4) + 4) % 4 === 0 ? 'door' : 'shutter') : ['arch', 'pipes', 'plates'][(((n - 1) / 2) % 3 + 3) % 3]);
  const sections = [];
  for (let n = Math.floor((x0 - grand) / 500); grand + 500 * n <= x1 + 250; n++) sections.push({ u: grand + 500 * n, n, t: themeOf(n) });

  box(x0, -80, x1, floorY, 8, 4, MORTAR);
  for (let row = 0, y = floorY; y > -40; row++) {
    const rh = 15 + Math.round(5 * rnd(row, 3));
    const high = y < 170 ? 0.66 : y < 250 ? 0.84 : 1;   // the upper courses fade into the dark
    for (let u = x0 - (row % 2) * 17, i = 0; u < x1; i++) {
      const w = 30 + Math.round(30 * rnd(row, i));
      const patch = Math.floor((u + 90 * rnd(row, 7)) / 230);   // neighbouring bricks lean to one hue, so the mix reads as repairs
      const hue = rnd(i, row + 5) < 0.55 ? Math.floor(rnd(patch, Math.floor(row / 5) + 11) * BRICKS.length) : Math.floor(rnd(i, row + 6) * BRICKS.length);
      const col = shade(BRICKS[hue], high * (0.80 + 0.34 * rnd(i, row + 9)));
      if (rnd(i, row + 15) > 0.012) {   // here and there one is missing
        flat(u + 1.2, y - rh + 1.2, u + w - 1.2, y - 1.2, -1, col);
        flat(u + 1.2, y - 3, u + w - 1.2, y - 1.2, -1.4, shade(col, 0.66));
        if (rnd(i, row + 21) < 0.04) line(u + w * 0.3, y - rh + 3, u + w * 0.6, y - 4, 1.2, -2, shade(col, 0.45));
      }
      u += w;
    }
    y -= rh;
  }

  for (let u = x0, i = 0; u < x1; i++, u += 110 + 260 * rnd(i, 80)) {
    const len = 50 + 150 * rnd(i, 81), w = 7 + 16 * rnd(i, 82), col = [0.17, 0.13, 0.13];
    poly([[u - w / 2, 120], [u + w / 2, 120], [u + w * 0.22, 120 + len * 0.55], [u - w * 0.34, 120 + len * 0.45]], -2.4, col);
    for (let j = 0; j < 3; j++) { const du = (rnd(i, 83 + j) - 0.5) * w * 0.8; line(u + du, 120 + len * 0.4, u + du + 2, 120 + len * (0.7 + 0.3 * rnd(i, 86 + j)), 1.6 + rnd(i, 89 + j), -2.6, col); }
  }

  for (let u = x0, i = 0; u < x1; i++) {
    const w = 60 + 60 * rnd(i, 31), h = 62 + 48 * rnd(i, 32), dz = -40 - 70 * rnd(i, 33), col = shade(ROCK, 0.75 + 0.45 * rnd(i, 34));
    box(u, -90, u + w + 6, h, dz, 30, col, shade(col, 1.2));
    tri(P(u, h, dz), P(u + w * 0.7, h, dz), P(u + w * 0.25, h + 14 + 18 * rnd(i, 35), dz), shade(col, 0.9));
    if (rnd(i, 36) < 0.35) tri(P(u + w * 0.55, h, dz - 4), P(u + w * 0.82, h, dz - 4), P(u + w * 0.68, h + 34 + 30 * rnd(i, 37), dz - 4), shade(col, 1.15));
    u += w;
  }

  const lamps = [], fans = [];

  const rivets = (u0, y0, u1, y1, dz, col) => {
    for (let u = u0 + 5; u < u1 - 4; u += 17) { flat(u - 1.6, y0 + 3, u + 1.6, y0 + 6.4, dz, col); flat(u - 1.6, y1 - 6.4, u + 1.6, y1 - 3, dz, col); }
    for (let y = y0 + 20; y < y1 - 12; y += 17) { flat(u0 + 3, y - 1.6, u0 + 6.4, y + 1.6, dz, col); flat(u1 - 6.4, y - 1.6, u1 - 3, y + 1.6, dz, col); }
  };
  const gauge = (u, y, r, turn) => {
    ring(u, y, 0, r + 4, -40, shade(STEEL, 0.8), 18); ring(u, y, 0, r, -41, [0.62, 0.58, 0.46], 18);
    line(u, y, u + Math.cos(turn) * r * 0.8, y + Math.sin(turn) * r * 0.8, 2, -42, [0.35, 0.10, 0.08]);
  };
  const store = (u, n) => {
    const yc = 290, r = 148, bw = 92, by = 196;   // arch centre row, radius; the far wall of the room inside
    const dark = [0.06, 0.045, 0.05], side = mat('stone', [0.15, 0.11, 0.10]), back = mat('plaster', [0.21, 0.16, 0.13]);
    ring(u, yc, 0, r, -5, dark, 30, Math.PI, Math.PI * 2);
    flat(u - r, yc, u + r, floorY, -5, dark);
    poly([[u - r + 6, floorY], [u - bw, floorY - 26], [u - bw, by], [u - r + 6, yc - 30]], -6, side);      // left and right walls running in
    poly([[u + r - 6, floorY], [u + bw, floorY - 26], [u + bw, by], [u + r - 6, yc - 30]], -6, shade(side, 0.75));
    flat(u - bw, by, u + bw, floorY - 26, -7, back);
    poly([[u - r + 6, floorY], [u + r - 6, floorY], [u + bw, floorY - 26], [u - bw, floorY - 26]], -7, shade(back, 0.7));
    const crates = [mat('woodh', [0.40, 0.27, 0.16]), mat('steel', [0.26, 0.33, 0.22]), mat('cloth', [0.46, 0.38, 0.22]), mat('woodv', [0.38, 0.19, 0.14])];
    for (let row = 0, y = 232; y < floorY - 30; row++, y += 40) {   // shelves of seed boxes
      if (K.ready()) [-1, 1].forEach((half, j) => { const p = P(u + half * 46, y, -9); K.stand(b, s, 'seed_shelf_' + 'abc'[(((row * 2 + j + n) % 3) + 3) % 3], p[0], p[1], p[2], [0.82, 0.82, 0.82]); });
      else for (let x = u - bw + 5, i = 0; x < u + bw - 18; i++) {
        const w = 17 + 12 * rnd(i + n * 7, row + 90), h = 16 + 12 * rnd(i, row + n + 91);
        if (rnd(i + n, row + 92) > 0.16) {
          const col = crates[Math.floor(rnd(i + n * 3, row + 93) * crates.length)];
          flat(x, y - h, Math.min(x + w, u + bw - 4), y, -9, shade(col, 0.85));
          flat(x, y - h, Math.min(x + w, u + bw - 4), y - h + 3, -10, shade(col, 1.2));
          const xe = Math.min(x + w, u + bw - 4);
          flat(x, y - 2, xe, y, -10, shade(col, 0.5));   // shadow under the lid line and down one side
          flat(xe - 2, y - h + 3, xe, y - 2, -10, shade(col, 0.6));
          if (h > 21) flat(x, y - h * 0.45, xe - 2, y - h * 0.45 + 2, -10, shade(col, 0.62));
          flat(x + 4, y - h + 7, x + 11, y - h + 11, -11, [0.62, 0.60, 0.48]);
        }
        x += w + 3;
      }
      flat(u - bw - 3, y, u + bw + 3, y + 5, -12, shade(WOOD, 0.8));
      line(u - r + 12, y + 10, u - bw, y, 4, -12, shade(WOOD, 0.55));
      line(u + r - 12, y + 10, u + bw, y, 4, -12, shade(WOOD, 0.45));
    }
    if (K.ready()) { const p = P(u, yc - r + 3, -13); K.stand(b, s, 'lamp_hanging', p[0], p[1], p[2], undefined, [14, 0]); }   // the lamp far inside, hung from the arch
    else {
      ring(u, 188, 9, 17, -12.5, [0.34, 0.24, 0.17], 16);
      line(u, yc - r + 4, u, 184, 2, -12, STEEL);
      flat(u - 11, 184, u + 11, 190, -13, shade(STEEL, 0.7));
      flat(u - 5, 190, u + 5, 199, -13, glow([1.0, 0.78, 0.46]));
    }
    for (let i = 0; i < 13; i++) {   // voussoirs: the stones of the arch, then the jambs
      const a = Math.PI + i / 13 * Math.PI;
      ring(u, yc, r, r + 24 + (i === 6 ? 7 : 0), -20, shade(mat('stone', LIT), 0.62 + 0.2 * rnd(i, n + 94)), 2, a + 0.014, a + Math.PI / 13 - 0.014);
    }
    ring(u, yc, r - 5, r, -21, shade(STEEL, 0.7), 30, Math.PI, Math.PI * 2);
    for (const side2 of [-1, 1]) for (let y = yc, i = 0; y < floorY; i++, y += 27) {
      const a = u + side2 * r, c = u + side2 * (r + 24 + (i % 2) * 9);
      flat(Math.min(a, c), y + 1, Math.max(a, c), Math.min(y + 26, floorY), -20, shade(mat('stone', LIT), 0.55 + 0.2 * rnd(i, n + side2 + 95)));
    }
  };
  const pipeRun = (u, n) => {
    const tube = (u0, y0, u1, y1, w, col) => {
      line(u0, y0, u1, y1, w, -30, col);
      const up = Math.abs(u1 - u0) < Math.abs(y1 - y0);
      line(u0 - (up ? w * 0.22 : 0), y0 - (up ? 0 : w * 0.22), u1 - (up ? w * 0.22 : 0), y1 - (up ? 0 : w * 0.22), w * 0.22, -31, shade(col, 1.5));
    };
    tube(u - 250, 262, u + 250, 262, 17, PIPE);
    tube(u - 250, 287, u + 250, 287, 8, shade(RUST, 0.85));
    tube(u - 130, 122, u - 130, 262, 13, PIPE);
    tube(u + 96, 262, u + 96, floorY, 13, PIPE);
    tube(u + 150, 122, u + 150, 287, 8, shade(RUST, 0.85));
    for (const [x, y] of [[-190, 262], [-60, 262], [40, 262], [190, 262]]) flat(u + x - 5, y - 12, u + x + 5, y + 12, -33, shade(STEEL, 1.15));   // flanges
    flat(u - 141, 250, u - 119, 275, -33, shade(STEEL, 1.1));
    ring(u + 96, 330, 11, 16, -38, shade(RUST, 1.25), 18); line(u + 80, 330, u + 112, 330, 3, -39, shade(RUST, 1.1)); line(u + 96, 314, u + 96, 346, 3, -39, shade(RUST, 1.1));
    gauge(u - 62, 232, 15, -2.2 + rnd(n, 96)); gauge(u - 24, 238, 10, -0.9 - rnd(n, 97));
    line(u - 62, 247, u - 62, 260, 4, -37, STEEL); line(u - 24, 248, u - 24, 260, 4, -37, STEEL);
    if (K.ready()) { const p = P(u - 211, 214, -18); K.stand(b, s, 'power_box', p[0], p[1], p[2]); }   // a junction box with its cables
    else {
      flat(u - 238, 150, u - 184, 214, -18, shade(PLATE, 1.1));
      rivets(u - 238, 150, u - 184, 214, -19, LIT);
      flat(u - 222, 164, u - 200, 176, -20, [0.62, 0.50, 0.18]);
    }
    for (const [dx, col] of [[-228, [0.10, 0.09, 0.11]], [-214, [0.10, 0.09, 0.11]], [-198, [0.34, 0.14, 0.10]]]) { line(u + dx, 214, u + dx - 6, 300, 2.6, -20, col); line(u + dx - 6, 300, u + dx + 22, floorY, 2.6, -20, col); }
  };
  const patches = (u, n) => {
    for (const [dx, dy, w, h, col, turn] of [[-214, 128, 118, 108, PLATE, 0], [-112, 206, 86, 124, shade(RUST, 0.62), 1], [96, 140, 132, 92, shade(PLATE, 1.16), 0], [152, 246, 72, 104, shade(PLATE, 0.86), 1]]) {
      const x = u + dx + 16 * (rnd(n, dx + 98) - 0.5), y = dy + 14 * (rnd(n, dy + 99) - 0.5);
      flat(x + 4, y + 5, x + w + 4, y + h + 5, -11, [0.07, 0.05, 0.06]);
      flat(x, y, x + w, y + h, -12, col);
      flat(x, y, x + w, y + 2.5, -13, shade(col, 1.4));
      rivets(x, y, x + w, y + h, -13, shade(LIT, 0.9));
      if (turn) for (let i = 0; i < 4; i++) line(x + 14 + i * 16, y + 12 + 7 * i, x + 30 + i * 13, y + h - 20, 3, -14, shade(col, 0.72));
      else line(x + 10, y + h * 0.55, x + w - 10, y + h * 0.55, 3, -14, shade(col, 0.6));
      line(x + 10, y + h, x + 8, y + h + 24 + 30 * rnd(n, dx + 100), 3, -12, shade(RUST, 0.6));
    }
    const x = u - 58, y = 132;
    line(x + 20, 104, x + 20, y, 2, -24, STEEL); line(x + 108, 104, x + 108, y, 2, -24, STEEL);
    if (K.ready() && K.rect('o_vaultsign')) { const p = P(x - 1, y - 1, -26); K.stand(b, s, 'o_vaultsign', p[0], p[1], p[2], [0.8, 0.78, 0.76], [0, 0]); return; }
    flat(x, y, x + 128, y + 58, -25, shade(SIGN, 0.55));
    flat(x + 4, y + 4, x + 124, y + 54, -26, SIGN);
    flat(x + 4, y + 4, x + 124, y + 17, -27, PAINT);
    for (let i = 0, cx = x + 12; cx < x + 108; i++) { const w = 6 + 8 * rnd(i, n + 101); flat(cx, y + 7, cx + w, y + 14, -28, shade(SIGN, 1.15)); cx += w + 4; }
    poly([[x + 14, y + 29], [x + 36, y + 29], [x + 36, y + 22], [x + 52, y + 35]], -28, shade(PAINT, 0.8));
    poly([[x + 14, y + 41], [x + 36, y + 41], [x + 36, y + 48], [x + 52, y + 35]], -28, shade(PAINT, 0.8));
    flat(x + 14, y + 29, x + 36, y + 41, -28, shade(PAINT, 0.8));
    for (let row = 0; row < 3; row++) for (let i = 0, cx = x + 62; cx < x + 116; i++) { const w = 4 + 10 * rnd(i, n + row + 102); flat(cx, y + 24 + row * 10, Math.min(cx + w, x + 118), y + 29 + row * 10, -28, shade(PAINT, 0.6 + 0.3 * rnd(i, row + 103))); cx += w + 3; }
    for (let i = 0; i < 7; i++) { const cx = x + 8 + rnd(i, n + 104) * 112, cy = y + 6 + rnd(i, n + 105) * 46; flat(cx, cy, cx + 3 + 8 * rnd(i, 106), cy + 2 + 4 * rnd(i, 107), -29, shade(RUST, 0.8)); }
  };
  const shutter = (u, n) => {   // a roller shutter left a hand open, a light burning behind it
    const w = 118, yt = 206, yb = floorY - 16;
    flat(u - w - 18, yt - 26, u + w + 18, floorY, -10, shade(STEEL, 0.62));
    flat(u - w, yt, u + w, floorY, -11, [0.05, 0.035, 0.04]);
    for (let y = yt, i = 0; y < yb - 2; y += 17, i++) {
      const col = shade(PAINT, 0.78 + 0.3 * rnd(i, n + 110));
      flat(u - w, y, u + w, Math.min(y + 14, yb), -13, col);
      flat(u - w, y, u + w, y + 3, -14, shade(col, 1.45));
      if (rnd(i, n + 111) < 0.45) { const x = u - w + 8 + rnd(i, n + 112) * (2 * w - 60); flat(x, y + 5, x + 10 + 40 * rnd(i, 113), Math.min(y + 13, yb), -15, shade(RUST, 0.82)); }
    }
    flat(u - w, yb - 7, u + w, yb, -16, shade(STEEL, 1.05)); flat(u - 16, yb - 16, u + 16, yb - 7, -16, BRASS);
    flat(u - w + 4, floorY - 5, u + w - 46, floorY - 1, -16, glow([0.78, 0.52, 0.27]));
    flat(u - w - 18, yt - 26, u + w + 18, yt, -20, shade(STEEL, 0.95));   // the drum box with its worn warning paint
    for (let x = u - w - 14, i = 0; x < u + w - 4; x += 30, i++) if (rnd(i, n + 114) > 0.2) poly([[x, yt - 4], [x + 9, yt - 22], [x + 22, yt - 22], [x + 13, yt - 4]], -21, shade(YELLOW, 0.66));
    rivets(u - w - 18, yt - 26, u + w + 18, yt, -22, LIT);
    for (const side of [-1, 1]) box(u + side * (w + 9) - 9, yt, u + side * (w + 9) + 9, floorY, -22, 14, shade(STEEL, 0.9), LIT);
    flat(u - 30, yt - 56, u + 30, yt - 32, -20, shade(SIGN, 0.85));
    for (let i = 0; i < 3; i++) flat(u - 20 + i * 15, yt - 50, u - 10 + i * 15 - 3 * rnd(i, n + 115), yt - 38, -21, shade(PAINT, 0.6));
    line(u + 30, yt - 44, u + w + 9, yt - 40, 3, -19, [0.10, 0.09, 0.11]); line(u + w + 9, yt - 40, u + w + 12, yt, 3, -19, [0.10, 0.09, 0.11]);
  };
  for (const sec of sections) {
    if (sec.t === 'shutter') shutter(sec.u, sec.n);
    else if (sec.t === 'arch') store(sec.u, sec.n);
    else if (sec.t === 'pipes') pipeRun(sec.u, sec.n);
    else if (sec.t === 'plates') patches(sec.u, sec.n);
  }

  for (const sec of sections) {
    if (sec.t !== 'door') continue;
    const u = sec.u, n = sec.n + 8;
    const big = Math.abs(u - grand) < 1, r = big ? 158 : 128, y = big ? 262 : 280;
    ring(u, y, r + 4, r + 34, -10, shade(STEEL, 0.8));               // frame set into the wall
    ring(u, y, r + 4, r + 10, -12, LIT);
    ring(u, y, 0, r + 4, -14, [0.05, 0.035, 0.04]);                  // the gap between door and frame
    ring(u, y, r, r + 3.6, -14.5, glow([0.98, 0.70, 0.34]), 26, -0.55, 2.35);   // light from behind it, low on the right
    ring(u, y, r + 0.6, r + 2.2, -14.6, glow([0.60, 0.40, 0.22]), 10, 3.5, 4.3);
    for (let i = 0; i < 16; i++) {                                    // bolts round the frame
      const a = (i + 0.5) / 16 * Math.PI * 2, cx = u + Math.cos(a) * (r + 20), cy = y + Math.sin(a) * (r + 20);
      box(cx - 4, cy - 4, cx + 4, cy + 4, -15, 4, LIT);
    }
    if (big && K.rect('vault_door')) {                               // the grand door is one picture (316x316, hinges and wheel drawn in)
      const c = P(u, y, -16); K.stand(b, s, 'vault_door', c[0], c[1], c[2], [1.04, 1.04, 1.04], [158, 158]);
      continue;
    }
    ring(u, y, 0, r, -16, DOOR);                                     // the door
    const q = r - 14;   // wear on the face: welded seams with rivets, scratches, pitting
    for (const [d, up] of [[-0.46 * r, 0], [0.50 * r, 0], [-0.52 * r, 1], [0.44 * r, 1]]) {
      const h = Math.sqrt(q * q - d * d);
      const at = (t, o) => up ? [u + d + o, y + t] : [u + t, y + d + o];
      for (const [o, col] of [[0, shade(DOOR, 0.55)], [2.6, shade(DOOR, 1.28)]]) { const a = at(-h, o), c = at(h, o); line(a[0], a[1], c[0], c[1], 2.4, -16.6, col); }
      for (let t = -h + 8; t < h - 6; t += 19) { const c = at(t, -7); box(c[0] - 2, c[1] - 2, c[0] + 2, c[1] + 2, -18, 2, shade(LIT, 0.95)); box(c[0] - 2, c[1] + 2, c[0] + 2, c[1] + 4, -17.5, 1, shade(DOOR, 0.6)); }
    }
    for (let i = 0; i < 90; i++) {
      const a = rnd(i, n + 61) * Math.PI * 2, d = Math.sqrt(rnd(i, n + 62)) * (q - 8), px = u + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const col = shade(DOOR, i % 3 === 0 ? 1.3 : i % 3 === 1 ? 0.7 : 0.84);
      if (i < 26) line(px - 6 - 9 * rnd(i, 63), py + 3 + 5 * rnd(i, 64), px, py, 1.6, -16.8, col);
      else { const w = 3 + 3 * Math.round(rnd(i, 65)); box(px - w / 2, py - 1.5, px + w / 2, py + 1.5, -16.8, 0.5, col); }
    }
    for (let i = 0; i < 5; i++) { const a = rnd(i, n + 71) * Math.PI * 2, d = (0.45 + 0.35 * rnd(i, n + 72)) * q; line(u + Math.cos(a) * d, y + Math.sin(a) * d, u + Math.cos(a) * d + 3, y + Math.sin(a) * d + 16 + 20 * rnd(i, 73), 3, -16.9, shade(RUST, 0.85)); }
    ring(u, y, r - 12, r - 4, -18, LIT);
    ring(u, y, r * 0.66, r * 0.72, -19, shade(STEEL, 0.75));
    for (let i = 0; i < 6; i++) {                                     // the locking bars from the wheel to the rim
      const a = i / 6 * Math.PI * 2 + 0.26, c = Math.cos(a), sn = Math.sin(a);
      const along = (t, off) => [u + c * t - sn * off, y + sn * t + c * off];
      const bar = (t0, t1, off, w, dz, col) => { const p = along(t0, off), e = along(t1, off); line(p[0], p[1], e[0], e[1], w, dz, col); };
      bar(r * 0.3, r - 14, 3.5, 13, -20, shade(DOOR, 0.45));          // its shadow on the door
      bar(r * 0.3, r - 14, 0, 11, -21, shade(STEEL, 1.05));
      bar(r * 0.3, r - 14, -3.4, 2.6, -21.5, shade(LIT, 1.15));       // worn top edge, a groove down the middle
      bar(r * 0.36, r - 22, 1.4, 1.8, -21.6, shade(STEEL, 0.55));
      for (let t = r * 0.46; t < r - 30; t += 24) { const p = along(t, 0); box(p[0] - 2.2, p[1] - 2.2, p[0] + 2.2, p[1] + 2.2, -22.5, 1, LIT); }
      box(u + c * (r - 16) - 7, y + sn * (r - 16) - 7, u + c * (r - 16) + 7, y + sn * (r - 16) + 7, -23, 4, BRASS);
      bar(r * 0.5, r * 0.5 + 11, 0, 17, -23, shade(STEEL, 0.85));   // collar
    }
    ring(u, y, r * 0.30, r * 0.38, -26, BRASS, 28);                   // hand wheel
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6; line(u, y, u + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.34, 7, -25, BRASS); }
    ring(u, y, 0, r * 0.11, -28, shade(BRASS, 1.2), 20);
    for (const dy of [-r * 0.52, r * 0.32]) {                         // hinges: a mount sunk into the wall, a pin, a strap onto the door
      const l = u - r - 56, t = y + dy - 6;
      box(l, t, l + 26, t + 40, -14, 30, shade(STEEL, 0.8), STEEL);
      box(l + 14, t + 13, u - r + 30, t + 35, -20, 1, shade(STEEL, 0.35));   // its shadow
      box(l + 14, t + 9, u - r + 30, t + 31, -22, 10, shade(STEEL, 1.3), shade(LIT, 1.1));
      box(l + 22, t + 3, l + 34, t + 37, -24, 12, shade(STEEL, 1.12), LIT);
      for (const [bx, by] of [[6, 6], [6, 34]]) box(l + bx - 2.5, t + by - 2.5, l + bx + 2.5, t + by + 2.5, -17, 3, LIT);
      for (const bx of [u - r + 4, u - r + 20]) box(bx - 3, t + 17, bx + 3, t + 23, -24, 3, BRASS);
    }
  }

  for (const sec of sections) {
    if (sec.t !== 'pipes' && sec.t !== 'plates') continue;
    const pipes = sec.t === 'pipes', u = sec.u + (pipes ? 8 : 40), y = pipes ? 172 : 270, r = pipes ? 52 : 40;
    ring(u, y, 0, r + 6, -30.5, [0.07, 0.05, 0.07]);
    ring(u, y, r + 6, r + 18, -34, STEEL);
    ring(u, y, r + 6, r + 9, -36, LIT);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(u + Math.cos(a) * (r + 13) - 3, y + Math.sin(a) * (r + 13) - 3, u + Math.cos(a) * (r + 13) + 3, y + Math.sin(a) * (r + 13) + 3, -38, 3, LIT); }
    line(u - r - 8, y, u + r + 8, y, 4, -33, shade(STEEL, 0.6));
    line(u, y - r - 8, u, y + r + 8, 4, -33, shade(STEEL, 0.6));
    fans.push({ at: P(u, y, -32), k: r / 52 });
  }

  for (let at = grand - 250 - Math.ceil((grand - x0) / 500) * 500, i = 0; at < x1; at += 500, i++) {
    const u = at + 76 * (rnd(i, 190) - 0.5), ly = 192 + Math.round(30 * (rnd(i, 191) - 0.5));
    const kind = ((i % 3) + 3) % 3;   // three kinds take turns, so one screen never shows twins
    if (kind === 0) {   // a riveted steel column with its two braces
      box(u - 11, 104, u + 11, floorY, -70, 22, STEEL, LIT);
      box(u - 3, 112, u + 3, floorY, -73, 3, shade(STEEL, 0.65));
      for (let y = 130; y < floorY - 10; y += 46) box(u - 8, y, u - 3, y + 5, -74, 3, LIT);
      box(u - 20, floorY - 14, u + 20, floorY + 4, -82, 36, shade(STEEL, 0.8), STEEL);
      line(u - 62, 118, u - 10, 170, 8, -66, shade(STEEL, 0.85));
      line(u + 62, 118, u + 10, 170, 8, -66, shade(STEEL, 0.85));
    } else if (kind === 1) {   // an old brick pier, patched with iron bands
      for (let y = 118, c = 0; y < floorY; y += 21, c++) box(u - 24 - (c % 2) * 5, y, u + 24 + (c % 2) * 5, Math.min(y + 19, floorY), -70, 20, shade(BRICKS[c % BRICKS.length], 0.85 + 0.35 * rnd(c, i + 195)));
      box(u - 36, 118, u + 36, 132, -74, 24, shade(ROCK, 1.5), shade(ROCK, 1.9));
      for (const y of [262 + Math.round(20 * rnd(i, 196)), 366]) { box(u - 33, y, u + 33, y + 8, -74, 6, shade(RUST, 0.9)); box(u - 4, y - 3, u + 4, y + 11, -77, 4, BRASS); }
    } else {   // a timber prop, braced on one side, with a coil of cable hung on it
      const side = rnd(i, 197) < 0.5 ? -1 : 1;
      box(u - 14, 118, u + 14, floorY, -70, 22, shade(WOOD, 0.9), shade(WOOD, 1.2));
      line(u - 4, 130, u - 2, floorY - 20, 2.5, -72, shade(WOOD, 0.55));
      line(u + side * 74, 118, u + side * 12, 196, 11, -66, shade(WOOD, 0.75));
      box(u - 24, 118, u + 24, 130, -74, 26, shade(WOOD, 0.75), WOOD);
      ring(u - side * 4, 318, 16, 22, -73, [0.10, 0.09, 0.11], 16);
      box(u - side * 4 - 4, 292, u - side * 4 + 4, 302, -76, 6, STEEL, LIT);
    }
    const hw = rnd(i, 192) < 0.4 ? 22 : 16;   // lamp: bracket, hood (some are wide old shades), bulb in a cage
    if (hw === 22 && K.ready()) { const p = P(u, ly, -96); box(u - 7, ly - 4, u + 7, ly + 2, -92, 24, shade(STEEL, 0.9), LIT); K.stand(b, g.s(p[2]), 'lamp_wide', p[0], p[1], p[2], undefined, [22, 0]); }
    else {
      box(u - hw, ly, u + hw, ly + 6, -92, 24, shade(STEEL, 1.1), LIT);
      box(u - hw + 3, ly + 6, u + hw - 3, ly + 14, -94, 20, shade(STEEL, 0.7));
      box(u - 8, ly + 14, u + 8, ly + 32, -90, 10, BULB);
      line(u - 9, ly + 14, u - 9, ly + 34, 2.4, -96, STEEL); line(u + 9, ly + 14, u + 9, ly + 34, 2.4, -96, STEEL);
      line(u - 9, ly + 33, u + 9, ly + 33, 2.4, -96, STEEL);
    }
    lamps.push(P(u, ly + 24, -150));
  }
  box(x0, 100, x1, 118, -96, 26, STEEL, LIT);
  box(x0, 118, x1, 122, -98, 4, shade(STEEL, 0.6));
  for (let u = x0, i = 0; u < x1; u += 42, i++) box(u, 106, u + 6, 112, -99, 3, LIT);
  for (let u = first + 250, i = 0; u < x1; u += 500, i++) {   // slack cables
    for (let j = 0; j < 12; j++) {
      const at = (t) => [u - 240 + 480 * t, 122 + 4 * t * (1 - t) * (26 + 22 * rnd(i, 41))];
      const p = at(j / 12), q = at((j + 1) / 12); line(p[0], p[1], q[0], q[1], 2.6, -60, [0.10, 0.09, 0.11]);
    }
  }

  platform(b, g, camMax);
  return { lamps, fans, wide, fanR: 52 * k };
}

function platform(b, g, camMax) {
  const hz = g.hz, zF = g.zPeople, zB = zF + PLAT_DEEP;
  const sF = g.s(zF), Y = hz + (DECK_SY - hz) / sF;   // world height of the platform top
  const X = (u, z) => 640 + (u - 640) / g.s(z);       // world x of the point seen at screen x u (camera at the front end)
  const Yf = (sy) => hz + (sy - hz) / sF;             // world height on the front face
  const x0 = -300, x1 = Math.ceil(1280 + camMax) + 300;
  const top = (u0, u1, z0, z1, col, lift = 0) => b.quad([[X(u0, zF), Y - lift, z0], [X(u1, zF), Y - lift, z0], [X(u1, zF), Y - lift, z1], [X(u0, zF), Y - lift, z1]], UP, null, col);
  const front = (u0, u1, y0, y1, col, dz = 0) => b.quad([[X(u0, zF), Yf(y0), zF - dz], [X(u1, zF), Yf(y0), zF - dz], [X(u1, zF), Yf(y1), zF - dz], [X(u0, zF), Yf(y1), zF - dz]], FACE, null, col);
  for (const [z0, z1, row] of [[zF, zF + 62, 0], [zF + 62, zF + 132, 1], [zF + 132, zB, 2]]) {
    for (let u = x0 - row * 37, i = 0; u < x1; i++) {
      const w = 62 + 96 * rnd(i, row + 120);
      const col = shade(SLAB, (0.82 + 0.3 * rnd(i, row + 121)) * (1 - 0.12 * row));
      top(u, u + w - 2, z0, z1 - 1.5, col); top(u + w - 2, u + w, z0, z1, shade(SLAB, 0.45)); top(u, u + w - 2, z1 - 1.5, z1, shade(SLAB, 0.45));
      if (rnd(i, row + 122) < 0.18) top(u + w * 0.2, u + w * 0.2 + 14 + 30 * rnd(i, 123), z0 + 10, z0 + 26, shade(col, 0.68), 0.3);   // stains
      u += w;
    }
  }
  top(x0, x1, zF + 4, zF + 15, shade(YELLOW, 0.82), 0.6);   // the safety line
  for (let u = x0, i = 0; u < x1; u += 34 + 60 * rnd(i, 124), i++) if (rnd(i, 125) < 0.55) top(u, u + 6 + 16 * rnd(i, 126), zF + 4, zF + 15, shade(SLAB, 0.8), 0.8);   // worn off
  top(x0, x1, zF + 84, zF + 106, [0.09, 0.07, 0.08], 0.6);   // the drain channel with its grate
  for (let u = x0; u < x1; u += 11) top(u, u + 4, zF + 86, zF + 104, shade(STEEL, 0.9), 1);
  for (let u = x0 + 40, i = 0; u < x1 - 80; i++, u += 150 + 210 * rnd(i, 130)) {
    const z = zB - 46, kz = 1 / g.s(z);
    const put = (du, wpx, hpx, up, col, lid, deep = 34) => b.box(X(u + du, z), X(u + du + wpx, z), Y - (up + hpx) * kz, Y - up * kz, z - (up ? 2 : 0), z + deep, col, lid);
    const kind = Math.floor(rnd(i, 131) * 4);
    if (kind === 0) {
      const n = 2 + (rnd(i, 132) < 0.5 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const du = j === 2 ? 16 : j * 34, up = j === 2 ? 27 : 0, col = shade(j === 1 ? mat('steel', [0.30, 0.36, 0.24]) : WOOD, 0.9 + 0.2 * rnd(i, j + 133));
        put(du, 31, 27, up, col, shade(col, 1.3));
        put(du + 3, 25, 3, up + 12, shade(col, 0.6), shade(col, 0.8));
        put(du + 10, 10, 6, up + 17, [0.62, 0.59, 0.46]);
      }
    } else if (kind === 1) {
      for (let j = 0; j < 2 + (rnd(i, 134) < 0.4 ? 1 : 0); j++) {
        const col = j === 1 ? [0.22, 0.31, 0.32] : RUST;
        if (j === 0 && K.ready()) { K.stand(b, g.s(z), 'barrel', X(u + 10, z), Y, z, undefined, [12, 38], 0, rnd(i, 137) < 0.5); continue; }   // one wooden barrel among the drums
        put(j * 25, 22, 36, 0, col, shade(col, 1.4), 24);
        for (const up of [7, 26]) put(j * 25 - 1, 24, 3, up, shade(STEEL, 0.95), LIT, 24);
      }
    } else if (kind === 2) {
      for (let j = 0; j < 5; j++) put(j < 3 ? j * 27 : 13 + (j - 3) * 27, 26, 12, j < 3 ? 0 : 12, shade([0.46, 0.39, 0.29], 0.86 + 0.24 * rnd(i, j + 135)), [0.56, 0.48, 0.35], 26);
    } else {
      put(0, 58, 5, 8, shade(STEEL, 1.05), LIT); put(5, 10, 9, 0, [0.08, 0.07, 0.08]); put(43, 10, 9, 0, [0.08, 0.07, 0.08]);
      put(54, 4, 28, 13, shade(STEEL, 0.9), LIT); put(10, 30, 22, 13, shade(WOOD, 1.05), shade(WOOD, 1.35)); put(20, 10, 6, 24, [0.62, 0.59, 0.46]);
    }
  }
  front(x0, x1, DECK_SY, 580, FACE_C);
  front(x0, x1, DECK_SY, DECK_SY + 5, shade(SLAB, 1.45), 0.6);
  front(x0, x1, DECK_SY + 5, DECK_SY + 11, shade(FACE_C, 0.5), 0.6);
  for (const [y0, y1, row] of [[DECK_SY + 11, DECK_SY + 33, 0], [DECK_SY + 34, DECK_SY + 58, 1]]) {
    for (let u = x0 - row * 29, i = 0; u < x1; i++) {
      const w = 40 + 58 * rnd(i, row + 200), col = shade(FACE_C, 0.72 + 0.62 * rnd(i, row + 201));
      front(u + 1.5, u + w - 1.5, y0, y1, col, 0.7);
      front(u + 1.5, u + w - 1.5, y0, y0 + 2.5, shade(col, 1.3), 0.75);
      if (rnd(i, row + 202) < 0.22) front(u + 6, u + 6 + w * 0.45, y0 + 2.5, y0 + 9 + 12 * rnd(i, 203), shade(col, 0.66), 0.75);   // damp
      if (rnd(i, row + 204) < 0.14) front(u + w * 0.6, u + w * 0.6 + 4, y0, y1, shade(RUST, 0.72), 0.78);
      u += w;
    }
  }
  for (let u = x0, i = 0; u < x1; i++) {
    const w = 96 + 130 * rnd(i, 140);
    front(u, u + 2.5, DECK_SY + 4, 580, shade(FACE_C, 0.5), 0.8);
    front(u + 2.5, u + 4.5, DECK_SY + 10, 580, shade(FACE_C, 1.35), 0.8);
    const t = rnd(i, 141);
    if (t < 0.26) {
      const m = u + w * (0.3 + 0.4 * rnd(i, 142));
      front(m - 9, m + 9, DECK_SY + 17, DECK_SY + 29, [0.07, 0.05, 0.06], 1);
      for (let j = -6; j <= 6; j += 4) front(m + j - 0.8, m + j + 0.8, DECK_SY + 17, DECK_SY + 29, shade(STEEL, 0.9), 1.2);
      front(m - 6, m + 4, DECK_SY + 29, DECK_SY + 50, shade(FACE_C, 0.6), 1);
    } else if (t < 0.46) {
      for (let j = 0; j < 5; j++) front(u + 16 + j * 14, u + 23 + j * 14, DECK_SY + 13, DECK_SY + 20, shade(YELLOW, 0.62), 1);
    } else if (t < 0.6) {
      front(u + 12, u + w - 14, DECK_SY + 20, DECK_SY + 25, [0.10, 0.09, 0.11], 1);
      front(u + 20, u + 26, DECK_SY + 18, DECK_SY + 28, shade(STEEL, 1.1), 1.2); front(u + w - 30, u + w - 24, DECK_SY + 18, DECK_SY + 28, shade(STEEL, 1.1), 1.2);
    }
    for (let j = 0; j < 9; j++) { const du = rnd(i, j + 143) * w, dy = 12 + rnd(i, j + 152) * 40; front(u + du, u + du + 2 + 3 * rnd(i, j + 161), DECK_SY + dy, DECK_SY + dy + 2, shade(FACE_C, rnd(i, j + 170) < 0.5 ? 0.65 : 1.4), 1); }
    u += w;
  }
}

export function vaultDust(b, lamps) {
  lamps.forEach((p, n) => {
    for (let i = 0; i < 26; i++) {
      const fall = rnd(i, n + 181);
      const x = p[0] + (rnd(i, n + 180) - 0.5) * (90 + 260 * fall), y = p[1] - 20 + fall * 300, z = p[2] + (rnd(i, n + 182) - 0.5) * 60;
      const r = 1.6 + 1.6 * rnd(i, n + 183), col = glow(shade([0.80, 0.60, 0.40], 0.5 + 0.45 * rnd(i, n + 184)));
      b.quad([[x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z]], FACE, null, col);
    }
  });
}

export function vaultFan(b, r) {
  const blade = shade(STEEL, 1.15), back = shade(STEEL, 0.8);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const at = (t, d) => [Math.cos(a + t) * d, Math.sin(a + t) * d, 0];
    b.quad([at(-0.16, r * 0.14), at(-0.34, r * 0.96), at(0.30, r * 0.96), at(0.42, r * 0.22)], FACE, null, blade);
    b.quad([at(0.14, r * 0.3), at(0.14, r * 0.9), at(0.30, r * 0.96), at(0.42, r * 0.22)].map((p) => [p[0], p[1], -1]), FACE, null, back);
    const lip = (lo, hi, d0, d1, col, z = -1.4) => b.quad([at(lo, d0), at(lo, d1), at(hi, d1), at(hi, d0)].map(p => [p[0], p[1], z]), FACE, null, col);
    lip(-0.30, -0.25, r * 0.42, r * 0.92, shade(STEEL, 1.55));
    lip(0.23, 0.29, r * 0.38, r * 0.9, shade(STEEL, 0.63));
    for (let j = 0; j < 6; j++) {
      const d = r * (0.38 + j * 0.085), t = -0.14 + rnd(i * 7 + j, 221) * 0.26;
      lip(t, t + 0.05, d, d + r * 0.045, shade(STEEL, j % 3 ? 0.95 : 1.4), -1.6);
    }
  }
  b.box(-r * 0.17, r * 0.17, -r * 0.17, r * 0.17, -5, -2, BRASS);
  b.box(-r * 0.13, r * 0.13, -r * 0.13, -r * 0.08, -5.2, -5, shade(BRASS, 1.3));
}
