import * as ART from './hd3dart.js?v=0.20';
import * as TN from './hd3dtunnel.js?v=0.20';
import * as HA from './hd3dtunnelhall.js?v=0.20';

const { BAY, SHEET, CY } = TN;
export const HALL = { dz: 230, cy: -240, cells: HA.BAYS };
const DEEP_Y0 = 40, DEEP_Y1 = 540, GRAIN = 446;
const imod = (k, n) => ((k % n) + n) % n;
const ORANGE = [1.0, 0.56, 0.22], COLD = [0.62, 0.76, 1.0], YELLOW = [1.0, 0.76, 0.16], WHITE = [0.94, 0.97, 1.0], MOON = [0.50, 0.66, 1.0];
const DARK = [0.13, 0.12, 0.17], RIB = [0.33, 0.32, 0.38], RIB_TOP = [0.52, 0.50, 0.55];

export function make(kit) {
  const { Builder, mesh, canvasTex, draw, free, face, beam, flat, norm, CAM } = kit;
  const G = CAM.groundY, painted = new Map();   // pictures are painted once and kept between scene builds
  const ROOF_TINT = [2.1, 2.0, 2.1];   // faces looking down get little light: without this the roof is a black strip
  const once = (key, make) => { let v = painted.get(key); if (!v) painted.set(key, v = make()); return v; };
  const zWall = (g) => g.zFarRail + 420;
  const under = (b, x0, x1, y, z0, z1, col) => b.quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], null, col);
  const planar = (b) => {
    for (let i = 0, a = b.a; i < a.length; i += 11) {
      const nx = Math.abs(a[i + 3]), ny = Math.abs(a[i + 4]), nz = Math.abs(a[i + 5]);
      a[i + 6] = (nz >= nx && nz >= ny ? a[i] : ny >= nx ? a[i] : a[i + 2]) / GRAIN;
      a[i + 7] = (nz >= nx && nz >= ny ? a[i + 1] : ny >= nx ? a[i + 2] : a[i + 1]) / GRAIN;
    }
    return b;
  };

  function meshes(g) {
    const zW = zWall(g), zH = zW + HALL.dz, sc = g.s(zW), zD = zW + 220, sd = g.s(zD), sh = g.s(zH);
    const T = { zW, zH, sc, all: [], sheets: {}, wallW: Math.round(SHEET * BAY * sc), wallH: Math.round((G - CY) * sc), offs: {} };
    const done = (b) => { const m = mesh(b); T.all.push(m); return m; };
    const make1 = (fn) => { const b = new Builder(); fn(b); return done(planar(b)); };
    const quadUV = (p, n, u0, u1) => { const b = new Builder(); b.quad(p, n, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], null); return done(b); };
    const back = (z, y0, y1, u0, u1) => quadUV([[0, y0, z], [BAY, y0, z], [BAY, y1, z], [0, y1, z]], [0, 0, -1], u0, u1);
    const roof = (y, z0, z1, u0, u1) => quadUV([[0, y, z0], [BAY, y, z0], [BAY, y, z1], [0, y, z1]], [0, 1, 0], u0, u1);
    const dw = Math.round(SHEET * BAY * sd), hw = Math.round(HALL.cells * BAY * sh);
    T.tex = {
      deep: once('deep' + dw, () => canvasTex(ART.tunnelDeep(dw, Math.round((DEEP_Y1 - DEEP_Y0) * sd), DEEP_Y0, DEEP_Y1), { repeat: true })),
      spots: once('spots', () => canvasTex(ART.floorSpots())),
      grain: once('grain', () => canvasTex(TN.grainArt(), { repeat: true })),
      ceil: once('ceil', () => canvasTex(TN.ceilingArt(), { repeat: true })),
      hall: null,   // the wall behind the station differs by station, which is only known when it is drawn
    };
    T.wall = []; T.ceil = []; T.deep = []; T.lit = []; T.wallOff = [];
    for (let j = 0; j < SHEET; j++) {
      const u0 = j / SHEET, u1 = (j + 1) / SHEET;
      T.wall.push(back(zW, CY, G, u0, u1));
      const cut = TN.bayCut(j, T.wallW); T.wallOff.push(back(zW, CY, G, cut.u0, cut.u1));
      T.ceil.push(roof(CY, 40, zW, u0, u1));
      T.deep.push(back(zD, DEEP_Y0, DEEP_Y1, u0, u1));
      const w = new Builder(); let any = false;
      for (const [bx0, bx1, wy0, wy1, on] of ART.DEEP_WIN) {
        const x0 = Math.max(0, (bx0 - j) * BAY), x1 = Math.min(BAY, (bx1 - j) * BAY);
        if (!on || x1 - x0 < 2) continue;
        any = true;
        face(w, x0, x1, wy0, wy0 + 34, zD - 2, [1.80, 1.46, 1.10]); face(w, x0, x1, wy0 + 34, wy1, zD - 2, [1.66, 1.30, 1.02]);
        const mid = (bx0 + bx1) / 2 * BAY - j * BAY;
        if (mid > 0 && mid < BAY - 4) { face(w, mid - 2, mid + 2, wy0, wy1, zD - 3, [0.12, 0.11, 0.15]); face(w, mid + 8, mid + 21, wy0 + 26, wy0 + 38, zD - 3, [0.14, 0.12, 0.15]); }
      }
      T.lit.push(any ? done(w) : null);
    }
    T.hallW = hw; T.hallH = Math.round((G - HALL.cy) * sh);
    T.hallWall = []; T.hallCeil = [];
    for (let j = 0; j < HALL.cells; j++) {
      T.hallWall.push(back(zH, HALL.cy, G, j / HALL.cells, (j + 1) / HALL.cells));
      T.hallCeil.push(roof(HALL.cy, 40, zH, j / SHEET, (j + 1) / SHEET));
    }

    const rib = (b) => { b.box(0, 40, CY, G, zW - 30, zW, RIB, RIB_TOP); b.box(-8, 48, G - 40, G, zW - 40, zW, [0.24, 0.23, 0.28], RIB_TOP); };
    const ledge = (b) => b.box(0, BAY, G - 10, G, zW - 66, zW - 40, [0.22, 0.21, 0.26], [0.34, 0.33, 0.37]);
    const haunch = (b) => b.quad([[0, CY, zW - 100], [BAY, CY, zW - 100], [BAY, CY + 100, zW], [0, CY + 100, zW]], norm([0, 1, -1]), null, [0.24, 0.22, 0.29]);
    const pipes = (b) => {
      b.box(0, BAY, CY + 116, CY + 132, zW - 38, zW - 22, [0.34, 0.31, 0.33], [0.52, 0.49, 0.50]);
      b.box(0, BAY, CY + 146, CY + 153, zW - 30, zW - 22, [0.40, 0.27, 0.20], [0.56, 0.38, 0.28]);
      b.box(206, 216, CY + 110, CY + 158, zW - 42, zW, DARK, RIB);
      for (const [x0, y0, x1, y1] of [[40, 118, 150, 144], [150, 144, 300, 140], [300, 140, 420, 118]]) beam(b, x0, y0, x1, y1, 3, zW - 32, DARK);
    };
    const rocks = (b, list) => {
      for (const [x, w, h, z, k] of list) {
        b.quad([[x - w / 2, G, z], [x - w * 0.2, G - h, z], [x + w * 0.3, G - h * 0.8, z], [x + w / 2, G, z]], [0, 0, -1], null, [0.34 * k, 0.32 * k, 0.40 * k]);
        beam(b, x - w * 0.2, G - h, x + w * 0.3, G - h * 0.8, 3, z - 1, [0.52 * k, 0.54 * k, 0.70 * k]);
      }
    };
    const stripes = (b, x0, y0, x1, y1, w, z, n) => {
      for (let i = 0; i < n; i++) beam(b, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * (i + 1) / n, w, z - i * 0.02, i % 2 ? [0.10, 0.09, 0.12] : [0.95, 0.72, 0.10]);
    };
    T.furn = {
      plain: make1((b) => { rib(b); ledge(b); haunch(b); pipes(b); }),
      rock: make1((b) => { rib(b); ledge(b); rocks(b, [[120, 90, 46, zW - 70, 0.9], [176, 60, 28, zW - 78, 1.1], [330, 52, 24, zW - 74, 0.8]]); }),
      broken: make1((b) => {   // broken pipe ends and slabs of the roof on the floor
        rib(b); ledge(b);
        for (const [x0, x1] of [[0, 96], [356, BAY]]) b.box(x0, x1, CY + 116, CY + 132, zW - 38, zW - 22, [0.34, 0.31, 0.33], [0.52, 0.49, 0.50]);
        beam(b, 96, 66, 134, 150, 12, zW - 30, [0.30, 0.28, 0.32]); beam(b, 356, 66, 338, 112, 12, zW - 30, [0.30, 0.28, 0.32]);
        for (const [x0, y0, x1, y1, w] of [[110, 596, 232, 534, 30], [196, 560, 300, 590, 22], [262, 600, 330, 556, 18], [150, 598, 196, 572, 26]]) beam(b, x0, y0, x1, y1, w, zW - 80 - w, [0.34, 0.34, 0.45]);
      }),
      platform0: make1((b) => {
        rib(b); b.box(0, BAY, 570, G, zW - 100, zW, [0.34, 0.33, 0.38], [0.52, 0.50, 0.54]); face(b, 0, BAY, 571, 577, zW - 101, [0.86, 0.66, 0.16]);
        const wood = [0.46, 0.31, 0.21], top = [0.66, 0.46, 0.30];
        b.box(62, 222, 530, 540, zW - 86, zW - 46, wood, top);
        for (const y of [482, 500]) b.box(62, 222, y, y + 12, zW - 48, zW - 40, wood, top);
        for (const x of [70, 208]) { b.box(x, x + 7, 540, 570, zW - 80, zW - 72, DARK, RIB); b.box(x, x + 7, 476, 540, zW - 40, zW - 34, DARK, RIB); }
        b.box(290, 326, 544, 570, zW - 80, zW - 50, [0.28, 0.34, 0.36], [0.46, 0.54, 0.56]); beam(b, 298, 544, 318, 544, 6, zW - 82, DARK);
      }),
      platform1: make1((b) => {
        rib(b); b.box(0, BAY, 570, G, zW - 100, zW, [0.34, 0.33, 0.38], [0.52, 0.50, 0.54]); face(b, 0, BAY, 571, 577, zW - 101, [0.86, 0.66, 0.16]);
        b.box(70, 108, 512, 570, zW - 66, zW - 30, [0.24, 0.36, 0.30], [0.40, 0.56, 0.46]); face(b, 76, 102, 520, 526, zW - 67, DARK);
      }),
      quar0: make1((b) => {   // the barrier left raised, stacked crates under it
        rib(b); ledge(b);
        b.box(46, 88, 430, G, zW - 140, zW - 108, [0.42, 0.42, 0.46], [0.62, 0.62, 0.66]);
        stripes(b, 66, 446, 356, 318, 20, zW - 142, 9);
        b.box(32, 60, 446, 482, zW - 146, zW - 108, [0.20, 0.19, 0.23], RIB_TOP);
        stripes(b, 46, 548, 88, 548, 14, zW - 141, 4);
        const crate = [0.50, 0.39, 0.25], lid = [0.70, 0.56, 0.36];
        for (const [x, y, w, h, z] of [[190, 548, 68, 52, 128], [262, 556, 56, 44, 118], [214, 506, 54, 42, 124]]) {
          b.box(x, x + w, y, y + h, zW - z, zW - z + 40, crate, lid); face(b, x + w * 0.4, x + w * 0.6, y, y + h, zW - z - 1, [0.30, 0.24, 0.18]);
        }
      }),
      quar1: make1((b) => {   // a work light on a stand and strips of vinyl
        rib(b); ledge(b);
        const pole = [0.22, 0.21, 0.26];
        b.box(116, 126, 330, G - 10, zW - 130, zW - 122, pole, RIB_TOP);
        for (const x of [86, 156]) beam(b, 121, 540, x, G, 6, zW - 126, pole);
        const yel = [0.56, 0.44, 0.12], yelTop = [0.86, 0.70, 0.24], bar = [0.30, 0.30, 0.34];
        b.box(92, 152, 286, 336, zW - 140, zW - 118, yel, yelTop);
        face(b, 100, 144, 294, 328, zW - 141, [1.30, 1.34, 1.40]);
        face(b, 108, 136, 300, 320, zW - 142, [2.0, 2.0, 1.94]);
        for (const x of [113, 129]) face(b, x, x + 3, 294, 328, zW - 143, bar);
        face(b, 100, 144, 309, 312, zW - 143, bar);
        b.box(88, 156, 280, 288, zW - 154, zW - 118, pole, RIB_TOP);
        for (const x of [104, 136]) b.box(x, x + 4, 268, 280, zW - 130, zW - 124, pole, RIB_TOP);
        b.box(104, 140, 266, 271, zW - 130, zW - 124, pole, RIB_TOP);
        b.box(286, 416, 296, 306, zW - 92, zW - 84, [0.56, 0.58, 0.62], [0.74, 0.76, 0.80]);
        for (const x of [288, 410]) b.box(x, x + 6, 296, G, zW - 92, zW - 86, [0.56, 0.58, 0.62], RIB_TOP);
        for (let x = 298, i = 0; x < 404; x += 22, i++) face(b, x, x + 16, 306, 560 + (i % 3) * 12, zW - 88 - (i % 2) * 3, [0.46, 0.60, 0.62]);
      }),
      fan0: make1((b) => { rib(b); ledge(b); }),
      fan1: make1((b) => { ledge(b); }),
      drain0: make1((b) => {
        rib(b); ledge(b);
        for (const [y, c, t] of [[CY + 116, [0.30, 0.34, 0.34], [0.48, 0.54, 0.52]]]) b.box(0, 190, y, y + 22, zW - 40, zW - 20, c, t);
      }),
      drain1: make1((b) => {   // thick pipes, two of them with wheels
        rib(b); ledge(b);
        b.box(0, BAY, 496, 540, zW - 72, zW - 40, [0.26, 0.38, 0.36], [0.46, 0.62, 0.58]);
        b.box(0, BAY, 452, 474, zW - 54, zW - 34, [0.40, 0.27, 0.20], [0.60, 0.42, 0.30]);
        for (const x of [70, 250, 380]) b.box(x, x + 14, 490, 546, zW - 76, zW - 38, [0.20, 0.28, 0.28], RIB_TOP);
        for (const [cx, cy, R] of [[160, 484, 32], [318, 444, 24]]) {
          for (let i = 0; i < 10; i++) {
            const a = i / 10 * Math.PI * 2, c = (i + 1) / 10 * Math.PI * 2;
            beam(b, cx + Math.cos(a) * R, cy + Math.sin(a) * R, cx + Math.cos(c) * R, cy + Math.sin(c) * R, 7, zW - 80 - i * 0.02, [0.78, 0.22, 0.16]);
          }
          for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; beam(b, cx - Math.cos(a) * R, cy - Math.sin(a) * R, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 4, zW - 81 - i * 0.1, [0.60, 0.18, 0.14]); }
        }
      }),
    };

    const wallLamp = (glass, broken) => make1((b) => {
      b.box(196, 236, 166, 176, zW - 46, zW - 2, DARK, RIB);
      face(b, 200, 232, 176, 208, zW - 47, glass);
      for (const x of broken ? [198, 232] : [198, 215, 232]) face(b, x, x + 3, 176, 208, zW - 48, DARK);
      face(b, 198, 235, 208, 213, zW - 48, DARK);
      if (broken) beam(b, 226, 208, 244, 268, 2, zW - 48, DARK);
    });
    const tube = (on) => make1((b) => {
      for (const x of [132, 286]) beam(b, x, CY, x, 112, 3, zW - 66, DARK);
      b.box(108, 312, 112, 124, zW - 74, zW - 58, [0.40, 0.42, 0.48], RIB_TOP);
      face(b, 112, 308, 124, 137, zW - 72, on ? [1.84, 1.93, 2.0] : [0.30, 0.34, 0.42]);
    });
    const beacon = (col) => make1((b) => {
      b.box(348, 358, 340, G - 10, zW - 130, zW - 122, DARK, RIB);
      b.box(336, 370, 330, 342, zW - 138, zW - 116, DARK, RIB_TOP);
      face(b, 340, 366, 298, 330, zW - 137, col); face(b, 344, 362, 290, 298, zW - 136, col);
      face(b, 340, 366, 312, 316, zW - 138, DARK);
    });
    T.guide = make1((b) => {
      b.box(22, 74, 174, 184, zW - 34, zW - 2, DARK, RIB);
      face(b, 30, 66, 184, 214, zW - 33, [1.98, 1.58, 0.98]);
      for (const x of [28, 46, 65]) face(b, x, x + 3, 184, 214, zW - 34, DARK);
      face(b, 28, 68, 214, 220, zW - 34, DARK);
    });
    T.conduit = make1((b) => {
      b.box(0, BAY, 188, 198, zW - 14, zW - 2, [0.36, 0.34, 0.42], [0.62, 0.60, 0.70]);
      b.box(0, BAY, 206, 210, zW - 8, zW - 2, [0.38, 0.24, 0.18], [0.60, 0.40, 0.30]);
      for (let x = 70; x < BAY; x += 118) b.box(x, x + 12, 184, 214, zW - 16, zW - 2, [0.22, 0.21, 0.28], RIB_TOP);
    });
    T.lamp = {
      on: wallLamp([1.96, 1.60, 1.20]), off: wallLamp([0.24, 0.24, 0.30]), dead: wallLamp([0.20, 0.20, 0.26], true),
      tubeOn: tube(true), tubeOff: tube(false), beaconA: beacon([1.99, 1.78, 1.06]), beaconB: beacon([0.72, 0.52, 0.08]),
    };

    T.roofRun = make1((b) => {
      b.box(0, 66, CY, CY + 30, -120, zW - 70, [0.27, 0.26, 0.32], [0.3, 0.29, 0.35]); under(b, 0, 66, CY + 30, -120, zW - 70, [0.40, 0.38, 0.46]);
      for (const [z, y, h, c] of [[300, CY + 8, 16, [0.30, 0.32, 0.36]], [246, CY + 4, 8, [0.42, 0.28, 0.20]]]) {
        b.box(0, BAY, y, y + h, z, z + 14, c, c); under(b, 0, BAY, y + h, z, z + 14, c.map((v) => v * 1.35));
      }
      for (const [x0, y0, x1, y1] of [[0, CY + 6, 150, CY + 34], [150, CY + 34, 280, CY + 30], [280, CY + 30, 420, CY + 6]]) beam(b, x0, y0, x1, y1, 4, 228, [0.07, 0.06, 0.09]);
      b.box(196, 208, CY, CY + 28, 292, 320, DARK, RIB);
    });
    const fixture = (col) => make1((b) => {
      for (const x of [284, 332]) beam(b, x, CY, x, CY + 34, 4, 356, DARK);
      b.box(262, 354, CY + 32, CY + 48, 340, 374, [0.20, 0.19, 0.25], RIB); under(b, 268, 348, CY + 48.5, 344, 370, col);
      face(b, 268, 348, CY + 48, CY + 58, 340, col);
    });
    T.fix = { warm: fixture([1.98, 1.64, 1.16]), cold: fixture([1.84, 1.93, 2.0]), off: fixture([0.26, 0.26, 0.32]) };
    const sign = (col, mark, ink) => make1((b) => {
      for (const x of [132, 208]) beam(b, x, CY, x, CY + 46, 3, 432, DARK);
      face(b, 116, 224, CY + 42, CY + 96, 431, [0.66, 0.66, 0.70]); face(b, 120, 220, CY + 46, CY + 92, 430, col);
      mark(b, CY + 46, ink);
    });
    T.signs = [
      sign([0.14, 0.52, 0.34], (b, y, c) => { beam(b, 140, y + 23, 186, y + 23, 9, 429, c); beam(b, 186, y + 23, 170, y + 10, 8, 428.5, c); beam(b, 186, y + 23, 170, y + 36, 8, 428, c); face(b, 196, 206, y + 8, y + 38, 429, c); }, [0.94, 0.96, 0.92]),
      sign([0.16, 0.30, 0.56], (b, y, c) => { face(b, 146, 194, y + 10, y + 30, 429, c); for (const x of [150, 180]) face(b, x, x + 10, y + 30, y + 38, 429, c); face(b, 154, 166, y + 14, y + 22, 428, [0.16, 0.30, 0.56]); face(b, 174, 186, y + 14, y + 22, 428, [0.16, 0.30, 0.56]); }, [0.94, 0.96, 0.98]),
      sign([0.96, 0.74, 0.08], (b, y, c) => { beam(b, 170, y + 5, 148, y + 40, 6, 429, c); beam(b, 170, y + 5, 192, y + 40, 6, 428.6, c); beam(b, 146, y + 40, 194, y + 40, 6, 428.2, c); face(b, 167, 173, y + 17, y + 29, 428, c); face(b, 167, 173, y + 32, y + 37, 428, c); }, [0.10, 0.09, 0.12]),
    ];

    T.fanY = CY + (T.wallH * 0.5 - 14) / sc;
    T.blades = make1((b) => {
      const R = (T.wallH * 0.47 * 0.56 - 3) / sc;
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2, p = (r, t, z) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z];
        b.quad([p(24, -0.3, zW - 8), p(R, -0.12, zW - 8), p(R * 0.94, 0.52, zW - 8), p(24, 0.5, zW - 8)], [0, 0, -1], null, [0.17, 0.17, 0.23]);
        const e0 = p(30, -0.3, 0), e1 = p(R, -0.12, 0);
        beam(b, e0[0], e0[1], e1[0], e1[1], 7, zW - 10 - i * 0.05, [0.46, 0.52, 0.70]);
      }
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, c = (i + 1) / 12 * Math.PI * 2;
        b.quad([[0, 0, zW - 14], [Math.cos(a) * 34, Math.sin(a) * 34, zW - 14], [Math.cos(c) * 34, Math.sin(c) * 34, zW - 14], [0, 0, zW - 14]], [0, 0, -1], null, i % 2 ? [0.30, 0.30, 0.38] : [0.38, 0.38, 0.48]);
      }
    });
    T.water = [0, 1, 2].map((p) => make1((b) => {
      const top = 296;
      face(b, 248, 272, top, G - 12, zW - 4, [0.34, 0.56, 0.68]);
      for (let y = top + p * 14; y < G - 40; y += 42) { face(b, 250, 260, y, y + 24, zW - 5, [0.70, 0.90, 1.0]); face(b, 263, 270, y + 16, y + 34, zW - 5, [0.60, 0.82, 0.94]); }
      for (let i = 0; i < 5; i++) { const x = 226 + i * 15 + (p * 7) % 11, h = 8 + ((i + p) % 3) * 8; face(b, x, x + 8, G - 12 - h, G - 12, zW - 68, [0.72, 0.92, 1.0]); }
    }));

    const decal = (x0, x1, z0, z1, y, u0, u1, col) => {
      const q = new Builder(); q.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, -1, 0], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], col); return done(q);
    };
    const pool = (col) => decal(30, 402, zW - 370, zW - 104, G - 1.6, 0, 0.5, col);
    T.pool = { warm: pool([1.55, 1.40, 1.24]), cold: pool([1.30, 1.45, 1.60]), yellow: pool([1.60, 1.42, 0.80]) };
    T.puddle = [decal(60, 330, zW - 330, zW - 110, G - 2.0, 0.5, 1, [1.30, 1.32, 1.50]), decal(190, 400, zW - 260, zW - 70, G - 2.0, 1, 0.5, [1.30, 1.32, 1.50])];
    T.wide = decal(10, 430, zW - 420, zW - 60, G - 2.2, 0.5, 1, [1.66, 1.20, 0.86]);

    { const b = new Builder(); flat(b, -9000, 10000, G - 1.0, zW + 40, 60000, [0.12, 0.12, 0.19]); T.far = done(b); }
    T.vent = make1((b) => {
      face(b, 150, 290, HALL.cy + 2, HALL.cy + 92, zH - 6, [0.52, 0.50, 0.58]);
      face(b, 160, 280, HALL.cy + 8, HALL.cy + 82, zH - 8, [1.08, 1.13, 1.28]);
      for (const [x, y] of [[176, 24], [214, 52], [250, 18], [262, 64]]) face(b, x, x + 5, HALL.cy + y, HALL.cy + y + 5, zH - 9, [1.9, 1.94, 2.0]);
      for (let x = 184; x < 280; x += 28) face(b, x, x + 6, HALL.cy + 8, HALL.cy + 82, zH - 10, DARK);
      face(b, 160, 280, HALL.cy + 44, HALL.cy + 50, zH - 11, DARK);
    });
    T.mouth = mouth(g, T, done);
    return T;
  }

  function mouth(g, T, done) {
    const zW = T.zW, b = new Builder(), stone = [0.36, 0.34, 0.39], lit = [0.54, 0.52, 0.58], joint = [0.15, 0.13, 0.18], zf = zW - 60;
    const rnd = (n) => Math.abs((Math.sin(n * 12.9898) * 43758.5453) % 1);
    b.box(-74, 74, CY - 320, G, zf, zW + 100, stone, lit);
    b.box(-74, 74, CY - 320, CY + 40, 110, zf, stone, lit);
    for (const [x, n] of [[-60, -1], [60, 1]]) b.quad([[x, HALL.cy, zW + 100], [x, HALL.cy, T.zH], [x, G, T.zH], [x, G, zW + 100]], [n, 0, 0], null, stone);
    const N = 8, R = 118, spring = CY + 190;
    for (const s of [-1, 1]) {
      const pt = (i, r) => { const t = i / N * Math.PI / 2; return [s * (74 + R - r * Math.cos(t)), spring - r * Math.sin(t)]; };
      for (let i = 0; i < N; i++) {
        const a = pt(i, R), c = pt(i + 1, R), tone = 0.86 + (i % 2) * 0.22 + rnd(i * 7 + s) * 0.12;
        b.quad([[a[0], CY, zf - 14], [c[0], CY, zf - 14], [c[0], c[1], zf - 14], [a[0], a[1], zf - 14]], [0, 0, -1], null, stone.map((v) => v * tone * 0.92));
        const o0 = pt(i, R + 30), o1 = pt(i + 1, R + 30);
        b.quad([[a[0], a[1], zf - 17], [c[0], c[1], zf - 17], [o1[0], Math.max(CY, o1[1]), zf - 17], [o0[0], Math.max(CY, o0[1]), zf - 17]], [0, 0, -1], null, lit.map((v) => v * tone * 0.9));
        beam(b, a[0], a[1], o0[0], Math.max(CY, o0[1]), 3, zf - 18, joint);
        beam(b, a[0], a[1], c[0], c[1], 5, zf - 19, [0.68, 0.64, 0.70]);
      }
      beam(b, s * 96, CY + 24, s * 108, CY + 58, 3, zf - 20, joint); beam(b, s * 108, CY + 58, s * 99, CY + 92, 2, zf - 20, joint);
    }
    b.quad([[-30, CY - 4, zf - 21], [30, CY - 4, zf - 21], [19, CY + 62, zf - 21], [-19, CY + 62, zf - 21]], [0, 0, -1], null, [0.62, 0.58, 0.64]);
    beam(b, -19, CY + 62, 19, CY + 62, 5, zf - 22, joint);
    for (let y = CY + 74, n = 0; y < G - 70; y += 40, n++) {
      face(b, -74, 74, y, y + 4, zf - 1, joint);
      for (let x = -74 + (n % 2 ? 26 : 56); x < 74; x += 62) face(b, x, x + 4, y + 4, y + 40, zf - 1, joint);
      for (let x = -70, i = 0; x < 60; x += 52, i++) if (rnd(n * 9 + i) < 0.4) face(b, x, x + 30 + rnd(i + n) * 18, y + 6, y + 36, zf - 1.5, stone.map((v) => v * (0.8 + rnd(n + i * 5) * 0.45)));
    }
    for (const x of [-74, 66]) face(b, x, x + 8, CY + 66, G - 46, zf - 2, lit);
    for (const [x0, y0, x1, y1] of [[20, 312, 34, 352], [34, 352, 24, 386], [24, 386, 44, 430], [-52, 470, -34, 508]]) beam(b, x0, y0, x1, y1, 3, zf - 3, joint);
    b.box(-88, 88, G - 62, G, zf - 14, zW + 100, [0.24, 0.23, 0.28], lit);
    for (let x = -112; x <= 112; x += 20) { beam(b, x, CY + 70, x + 26, CY + 118, 1.6, zf - 23, [0.56, 0.56, 0.62]); beam(b, x + 26, CY + 70, x, CY + 118, 1.6, zf - 23, [0.44, 0.44, 0.50]); }
    beam(b, -116, CY + 70, 140, CY + 70, 4, zf - 24, joint); beam(b, -116, CY + 118, 96, CY + 118, 4, zf - 24, joint); beam(b, 96, CY + 118, 134, CY + 146, 3, zf - 24, joint);
    face(b, -52, 52, 196, 236, zf - 15, [0.66, 0.66, 0.70]); face(b, -48, 48, 200, 232, zf - 16, [0.17, 0.27, 0.34]);
    for (const [x, y, w, h] of [[-40, 209, 14, 5], [-20, 209, 9, 5], [-4, 209, 18, 5], [21, 209, 7, 5], [-32, 221, 22, 4], [-3, 221, 12, 4]]) face(b, x, x + w, y, y + h, zf - 17, [0.52, 0.56, 0.60]);
    for (let i = 0; i < 26; i++) {
      const x = -150 + rnd(i * 3 + 1) * 300, near = Math.max(0, 1 - Math.abs(x) / 170), h = 10 + rnd(i * 5 + 2) * 46 * near, w = 16 + rnd(i * 7 + 3) * 30, z = zf - 44 - rnd(i) * 30, k = 0.6 + rnd(i * 11) * 0.5;
      b.quad([[x - w / 2, G, z], [x - w * 0.2, G - h, z], [x + w * 0.3, G - h * 0.8, z], [x + w / 2, G, z]], [0, 0, -1], null, [0.34 * k, 0.32 * k, 0.40 * k]);
      beam(b, x - w * 0.2, G - h, x + w * 0.3, G - h * 0.8, 3, z - 1, [0.52 * k, 0.54 * k, 0.70 * k]);
    }
    b.box(-22, 22, 252, 282, zf - 26, zf, joint, stone);
    face(b, -14, 14, 282, 308, zf - 27, [1.90, 1.50, 1.16]);
    for (const x of [-16, -1, 13]) face(b, x, x + 3, 282, 310, zf - 28, joint);
    return done(planar(b));
  }

  function sheet(T, name) {
    let s = T.sheets[name];
    if (!s) s = T.sheets[name] = once(name + T.wallW + 'x' + T.wallH, () => {
      const a = TN.wallSheet(name, T.wallW, T.wallH);
      return { tex: canvasTex(a.canvas, { repeat: true }), open: a.open };
    });
    return s;
  }
  function unlit(T, c) {
    return T.offs[c.sheet] || (T.offs[c.sheet] = once('off' + c.sheet + T.wallW + 'x' + T.wallH, () => canvasTex(TN.unlitBay(c.sheet, c.j, T.wallW, T.wallH))));
  }
  function warm(T) {
    const n = TN.SHEET_NAMES.find((x) => !T.sheets[x]);
    if (n) return sheet(T, n);
    const c = TN.blinkCells().find((x) => !T.offs[x.sheet]);
    if (c) return unlit(T, c);   // falls through (undefined) only when every picture is there
  }

  const lampFor = (c) => {   // what lights a bay: { x, y (screen hint), c, pool }
    if (c.kind === 4) return TN.lampOn(c) ? { x: 210, y: 132, z: -72, col: COLD } : null;
    if (c.kind === 5) return c.part ? { x: 122, y: 308, z: -141, col: WHITE } : { x: 353, y: 312, z: -137, col: YELLOW };
    if (c.kind === 6 || c.open) return null;
    return TN.lampOn(c) ? { x: 216, y: 192, z: -47, col: ORANGE } : null;
  };

  const guided = TN.guided;

  function drawBay(P, T, B, view, sh, t) {
    const c = TN.cellAt(B.k), j = imod(B.k, SHEET), at = { view, off: [B.x, 0, 0] }, grain = { view, off: [B.x, 0, 0], tex: T.tex.grain };
    const on = TN.lampOn(c);
    if (!sh && c.kind === 3 && !c.open) draw(P, T.deep[j], { ...at, tex: T.tex.deep });
    if (!sh && c.kind === 3 && T.lit[j]) draw(P, T.lit[j], at);
    const furn = c.kind === 4 ? 'platform' + c.part : c.kind === 5 ? 'quar' + c.part : c.kind === 6 ? 'fan' + c.part : c.kind === 7 ? 'drain' + c.part
      : c.open === 'crack' ? 'broken' : c.kind === 2 ? 'rock' : 'plain';
    draw(P, T.furn[furn], grain);
    if (c.kind <= 2 && !c.open) draw(P, T.conduit, grain);
    if (guided(c)) draw(P, T.guide, grain);
    if (c.kind <= 3 && !c.open && c.lamp) draw(P, T.lamp[c.lamp === 2 ? 'dead' : on ? 'on' : 'off'], grain);
    if (c.kind === 7 && c.part === 0) draw(P, T.lamp.on, grain);
    if (c.kind === 4) draw(P, T.lamp[on ? 'tubeOn' : 'tubeOff'], grain);
    if (c.kind === 5 && c.part === 0) draw(P, T.lamp[Math.floor(t * 4) % 2 ? 'beaconA' : 'beaconB'], grain);
    if (c.kind === 6 && c.part === 0) draw(P, T.blades, { view, off: [B.x + BAY, T.fanY, 0], rot: [(t * 0.62) % 6.2832 + 0.001, 0, 0], tex: T.tex.grain });
    if (sh) return;
    if (c.kind === 7 && c.part === 0) draw(P, T.water[Math.floor(t * 11) % 3], grain);
    draw(P, T.roofRun, { ...grain, tint: ROOF_TINT });
    if (imod(B.k, 3) !== 1) draw(P, T.fix[c.kind === 4 ? (on ? 'cold' : 'off') : c.kind === 5 ? 'warm' : on ? 'warm' : 'off'], grain);
    if (imod(B.k, 5) === 2) draw(P, T.signs[c.kind === 5 ? 2 : c.kind === 4 ? 1 : 0], grain);
    draw(P, T.ceil[j], { ...at, tex: T.tex.ceil, tint: ROOF_TINT });
    if (!on && TN.blinks(c)) draw(P, T.wallOff[j], { ...at, tex: unlit(T, c) });   // the light painted on the wall goes out with its lamp
    else draw(P, T.wall[j], { ...at, tex: sheet(T, c.sheet).tex });
    const lamp = lampFor(c);
    if (lamp && c.kind !== 7) draw(P, T.pool[lamp.col === COLD || lamp.col === WHITE ? 'cold' : lamp.col === YELLOW ? 'yellow' : 'warm'], { ...at, tex: T.tex.spots });
    if (c.kind === 7) draw(P, T.wide, { ...at, tex: T.tex.spots });
    else if (imod(B.k, 7) === 3) draw(P, T.puddle[imod(B.k, 2)], { ...at, tex: T.tex.spots });
  }

  let station = '';
  function drawHall(P, T, B, view, sh, id) {
    station = id || station;   // the train keeps the station it has just left while the hall slides away
    T.tex.hall = once('hall' + station + '|' + T.hallW + '|' + HA.artReady(), () => canvasTex(HA.hallArt(T.hallW, T.hallH, station), { repeat: true }));
    if (sh) return;
    const j = imod(B.k, HALL.cells), at = { view, off: [B.x, 0, 0] };
    if (imod(B.k, 8) === 3) draw(P, T.vent, { ...at, tex: T.tex.grain });
    draw(P, T.hallCeil[j], { ...at, tex: T.tex.ceil, tint: ROOF_TINT });
    draw(P, T.hallWall[j], { ...at, tex: T.tex.hall });
  }

  function lights(g, T, list, t) {
    const zW = T.zW, out = [];
    for (const B of list) {
      if (B.hall) {
        if (imod(B.k, 2) === 0) out.push({ x: B.x + 210, y: -40, z: zW - 40, reach: 620, c: COLD, power: 1.35 });
        if (imod(B.k, 4) === 1) out.push({ x: B.x + 120, y: 300, z: zW - 60, reach: 460, c: ORANGE, power: 1.0 });
      } else {
        const c = TN.cellAt(B.k);
        if (c.open === 'window' || c.open === 'crack') out.push({ x: B.x + 190, y: 330, z: zW - 170, reach: 500, c: MOON, power: 1.3, noGlow: true });
        else if (c.kind === 6 && c.part === 0) out.push({ x: B.x + BAY, y: 420, z: zW - 190, reach: 520, c: MOON, power: 1.15 + 0.45 * Math.sin(t * 3.1), noGlow: true });
        else if (c.kind === 4 && lampFor(c)) out.push({ x: B.x + 210, y: 180, z: zW - 120, reach: 520, c: COLD, power: 1.7 });
        else if (c.kind === 5 && !c.part) out.push({ x: B.x + 330, y: 300, z: zW - 170, reach: 560, c: YELLOW, power: 1.1 + 0.9 * Math.max(0, Math.sin(t * 6.3)) });
        else if (c.kind === 5) out.push({ x: B.x + 122, y: 320, z: zW - 170, reach: 500, c: WHITE, power: 1.7 });
        else if (lampFor(c)) out.push({ x: B.x + 216, y: 196, z: zW - 110, reach: 520, c: ORANGE, power: 1.8 });
      }
      if (B.edge) out.push({ x: B.x, y: 295, z: zW - 120, reach: 420, c: ORANGE, power: 0.9 });
    }
    out.sort((a, b) => Math.abs(a.x - 640) - Math.abs(b.x - 640));
    const dim = list.filter((B) => !B.hall && guided(TN.cellAt(B.k))).map((B) => ({ x: B.x + 48, y: 200, z: zW - 100, reach: 430, c: ORANGE, power: 1.25 }))
      .sort((a, b) => Math.abs(a.x - 640) - Math.abs(b.x - 640));
    const keep = out.slice(0, 3).concat(dim).slice(0, 3), near = out[0];   // guide lamps take the slots the big lamps leave
    if (near) {
      const k = Math.max(0, 1 - Math.abs(near.x - 640) / 460);
      keep.push({ x: near.x, y: 320, z: g.zNear - 90, reach: 430, c: near.c, power: 0.95 * k, sweep: true });
    }
    return keep;
  }

  const doorFoot = (g, x) => g.scr(x + 88, G, zWall(g) - 74);

  function spots(g, T, list) {
    const zW = T.zW, out = [];
    const push = (x, y, z, col, hall) => { const p = g.scr(x, y, z); if (p[0] > -200 && p[0] < 1480) out.push({ x: p[0], y: p[1], c: col.map((v) => Math.round(v * 255)), hall }); };
    for (const B of list) {
      if (B.hall) { if (imod(B.k, 2) === 0) push(B.x + 210, -40, zW - 40, COLD, true); continue; }
      const c = TN.cellAt(B.k), L = lampFor(c);
      if (L) push(B.x + L.x, L.y, zW + L.z, L.col);
      else if (guided(c)) { const n = out.length; push(B.x + 48, 199, zW - 34, ORANGE); if (out.length > n) out[n].k = 0.75; }   // a smaller lift in the dark
    }
    return out;
  }

  function outdoors(g, T, list) {
    let px = 0, places = 0, last = null;
    for (const B of list) {
      if (B.hall) { if (imod(B.k, 8) === 3) { const a = g.scr(B.x + 160, HALL.cy + 8, T.zH), b = g.scr(B.x + 280, HALL.cy + 82, T.zH); const w = Math.max(0, Math.min(1280, b[0]) - Math.max(0, a[0])); if (w > 0) { px += w * (b[1] - a[1]); places++; } } continue; }
      const c = TN.cellAt(B.k);
      if (!c.open) continue;
      const s = sheet(T, c.sheet), cw = T.wallW / SHEET, left = g.scr(B.x, 0, T.zW)[0], k = BAY * T.sc / cw;
      const x0 = Math.round(c.j * cw + Math.max(0, -left) / k), x1 = Math.round(c.j * cw + Math.min(cw, (1280 - left) / k));
      const n = x1 > x0 ? s.open[x1] - s.open[x0] : 0;
      if (n > 0) { px += n * k * k; if (!(c.kind === 6 && last === B.k + (B.x > 0 ? -1 : 1))) places++; if (c.kind === 6) last = B.k; }
    }
    return { px: Math.round(px), places };
  }

  const dispose = (T) => { for (const m of T.all) free(m); };
  return { meshes, warm, drawBay, drawHall, lights, spots, outdoors, dispose, zWall, doorFoot, stamp: TN.stamp };
}
