const closed = ({ box: [x0, y0, x1], ff = 190, fb = 164, c = 14, ...rest }) => ({
  depth: 70, plank: [183, 189], ...rest, floor: [ff, fb],
  open: [[[x0, y0 + c], [x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, ff], [x0, ff]]],
  quad: [[x0, y0], [x1, y0], [x1, ff], [x0, ff]],
  back: [[x0 + 8, y0 + 6], [x1 - 8, y0 + 6], [x1 - 8, fb], [x0 + 8, fb]],
});

export const HUB_ROOMS = {
  blow: closed({
    box: [30, 48, 428], clean: [146, 164], wall: [108, 117, 140],
    items: [
      { p: [[49, 94], [55, 94], [55, 116], [89, 116], [89, 139], [95, 139], [95, 182], [38, 182], [38, 139], [43, 139], [43, 116], [49, 116]], base: 182, thick: 16 },
      { p: [[105, 142], [138, 142], [138, 151], [133, 151], [141, 183], [131, 183], [129, 173], [114, 173], [112, 183], [103, 183], [110, 151], [105, 151]], base: 182, thick: 0 },
      { p: [[207, 151], [214, 146], [262, 146], [267, 151], [267, 184], [207, 184]], base: 184, thick: 12 },
      { p: [[273, 81], [362, 81], [365, 98], [377, 87], [397, 84], [413, 97], [419, 127], [413, 160], [393, 175], [370, 173], [369, 181], [273, 181], [273, 163], [261, 160], [261, 115], [272, 115], [269, 90]], base: 181, thick: 0 },
    ],
  }),
  tower: closed({
    box: [30, 48, 428], clean: [36, 43],
    items: [
      { p: [[44, 146], [92, 146], [92, 161], [116, 161], [116, 183], [44, 183]], base: 183, thick: 16 },
      { p: [[138, 139], [149, 139], [149, 121], [171, 121], [171, 139], [177, 139], [177, 106], [187, 104], [265, 104], [266, 139], [343, 139], [343, 148], [336, 148], [336, 184], [299, 184], [299, 148], [189, 148], [189, 184], [147, 184], [147, 148], [138, 148]], base: 183, thick: 0 },
      { p: [[254, 126], [292, 126], [292, 148], [282, 148], [282, 166], [269, 166], [269, 172], [283, 179], [283, 187], [247, 187], [247, 179], [263, 172], [263, 166], [241, 166], [241, 158], [269, 158], [269, 148], [254, 148]], base: 187, thick: 0 },
    ],
  }),
  hut: closed({
    box: [30, 48, 428], clean: [134, 142],
    items: [
      { p: [[57, 149], [89, 149], [89, 147], [99, 147], [99, 149], [130, 149], [130, 185], [57, 185]], base: 185, thick: 16 },
      { p: [[196, 72], [217, 72], [217, 77], [253, 86], [305, 80], [338, 79], [338, 68], [362, 68], [362, 185], [345, 185], [345, 175], [322, 175], [322, 185], [315, 185], [315, 171], [227, 171], [227, 185], [196, 185]], base: 185, thick: 0 },
    ],
  }),
  fire: closed({
    box: [36, 61, 310], clean: [287, 296],
    items: [
      { p: [[51, 60], [66, 60], [66, 79], [77, 85], [77, 109], [90, 114], [94, 135], [94, 160], [88, 166], [94, 180], [48, 180], [54, 166], [48, 160], [48, 135], [50, 115], [62, 109], [62, 89], [52, 82]], base: 179, thick: 0 },
      { p: [[128, 119], [173, 120], [174, 111], [189, 107], [203, 115], [204, 120], [250, 119], [250, 129], [272, 129], [277, 149], [282, 154], [282, 162], [277, 185], [123, 185], [122, 154], [118, 180], [110, 180], [110, 150], [104, 149], [107, 129], [128, 128]], base: 184, thick: 0 },
    ],
  }),
  farm: closed({
    box: [36, 61, 310], clean: [207, 212],
    items: [
      { p: [[51, 61], [58, 61], [58, 71], [165, 69], [165, 96], [203, 96], [203, 103], [199, 103], [199, 179], [192, 179], [192, 166], [58, 166], [58, 179], [51, 179], [51, 165], [47, 165], [47, 96], [51, 96]], base: 178, thick: 0 },
      { p: [[213, 147], [253, 147], [253, 179], [227, 179], [227, 167], [213, 157]], base: 179, thick: 0 },
      { p: [[263, 103], [298, 103], [298, 130], [303, 130], [305, 150], [305, 179], [255, 179], [255, 130], [263, 130]], base: 179, thick: 20 },
    ],
  }),
  sail: closed({
    box: [35, 61, 308], clean: [36, 40],
    items: [
      { p: [[45, 129], [57, 125], [77, 125], [79, 131], [95, 134], [95, 142], [104, 142], [109, 120], [116, 119], [118, 142], [133, 144], [140, 132], [149, 130], [180, 130], [180, 144], [193, 145], [194, 157], [180, 158], [180, 187], [47, 187], [47, 158], [40, 157], [40, 149], [50, 148], [45, 142]], base: 186, thick: 0 },
      { p: [[202, 160], [208, 155], [222, 154], [230, 159], [232, 165], [228, 187], [205, 187], [202, 165]], base: 186, thick: 8 },
      { p: [[253, 115], [302, 114], [305, 119], [305, 123], [298, 124], [298, 179], [297, 187], [288, 187], [287, 180], [263, 180], [262, 187], [252, 187], [251, 175], [248, 175], [247, 139], [254, 137]], base: 186, thick: 0 },
    ],
  }),
  workshop: closed({
    box: [34, 61, 307], clean: [37, 43],   // fill: bare wall under the gun rack, for the holes the things leave
    items: [
      { p: [[37, 153], [55, 147], [73, 140], [115, 138], [115, 144], [155, 143], [157, 135], [165, 135], [167, 153], [178, 154], [180, 162], [174, 163], [174, 188], [165, 188], [165, 163], [98, 163], [98, 188], [89, 188], [89, 163], [76, 163], [76, 168], [62, 173], [53, 168], [53, 188], [43, 188], [43, 163], [37, 161]], base: 186, thick: 0, fill: [181, 186] },
      { p: [[187, 155], [193, 150], [233, 151], [228, 157], [228, 187], [187, 187]], base: 186, thick: 14, fill: [181, 186] },
      { p: [[255, 75], [303, 76], [304, 92], [314, 92], [304, 97], [304, 188], [243, 188], [243, 140], [246, 140], [246, 93], [255, 92]], base: 186, thick: 0, fill: [181, 186] },
    ],
  }),
  training: closed({
    box: [34, 46, 309], fb: 156, clean: [113, 122], plank: [156, 189],
    items: [
      { p: [[191, 40], [199, 40], [199, 49], [202, 52], [202, 59], [198, 63], [192, 63], [188, 59], [188, 52], [191, 49]], base: 156, hang: true },
      { p: [[36, 126], [43, 125], [43, 116], [47, 109], [74, 109], [75, 120], [94, 121], [94, 130], [89, 133], [89, 160], [38, 160], [38, 132], [36, 131]], base: 159, thick: 0 },
      { p: [[53, 175], [58, 168], [75, 163], [97, 165], [105, 172], [108, 189], [53, 189]], base: 187, thick: 12 },
      { p: [[143, 189], [145, 176], [150, 169], [165, 163], [190, 165], [197, 173], [202, 189]], base: 187, thick: 12 },
      { p: [[235, 189], [238, 172], [248, 164], [272, 163], [287, 169], [292, 189]], base: 187, thick: 12 },
    ],
  }),
  empty: closed({ box: [32, 44, 320], ff: 168, fb: 146, clean: [120, 130], plank: [152, 167], items: [] }),
  loco: {
    depth: 50, clean: [106, 112], floor: [172, 150],
    open: [[[45, 82], [114, 82], [114, 172], [37, 172]]], back: [[41, 82], [114, 82], [114, 161], [38, 161]],
    items: [{ p: [[89, 116], [103, 116], [104, 121], [99, 142], [99, 149], [89, 149], [90, 161], [95, 162], [95, 166], [74, 166], [74, 161], [79, 160], [79, 149], [68, 148], [68, 141], [84, 139], [86, 121]], base: 165, thick: 9 }],
    solids: [{ r: [124, 97, 282, 172], proud: 7, ends: [1], top: 83, bevel: [274, 91], skin: 138 }, { r: [10, 99, 34, 127], proud: 9, ends: [-1] }],
    ends: [[282, 1, 172, 191], [5, -1, 141, 191]], fill: [256, 130, 278, 171], fillSkin: [257, 104, 269, 130],
  },
  yard: {
    depth: 100, clean: [74, 84], floor: [172, 140], openTop: true,
    open: [[[30, 0], [312, 0], [312, 168], [30, 168]]], back: [[30, 0], [312, 0], [312, 140], [30, 140]],
    items: [
      { p: [[22, 153], [33, 139], [47, 136], [68, 136], [73, 146], [71, 157], [61, 159], [55, 167], [39, 169], [22, 165]], base: 165, thick: 16 },
      { p: [[110, 125], [122, 125], [122, 141], [136, 145], [144, 153], [142, 163], [84, 163], [82, 153], [91, 144], [110, 141]], base: 162, thick: 18 },
      { p: [[162, 108], [170, 103], [215, 104], [215, 125], [219, 125], [219, 143], [212, 150], [148, 150], [148, 126], [162, 124]], base: 149, thick: 22 },
      { p: [[163, 157], [175, 149], [190, 147], [205, 149], [210, 158], [206, 166], [180, 168], [165, 163]], base: 167, thick: 6 },
      { p: [[256, 125], [269, 125], [269, 141], [282, 145], [289, 153], [287, 163], [229, 163], [227, 153], [236, 144], [256, 141]], base: 162, thick: 18 },
      { p: [[224, 65], [243, 65], [243, 114], [234, 114], [234, 100], [212, 100], [211, 80], [224, 74]], base: 141, thick: 5 },
    ],
    frames: [[0, 90, 30, 190], [312, 90, 341, 190]],
    ends: [[3, -1, 190, 208], [338, 1, 190, 208]],
  },
};

export function roomSpec(art, deep) {
  const base = HUB_ROOMS[art];
  if (!base || !deep) return base;
  const spec = { ...base };
  for (const key of ['back', 'floor', 'clean', 'plank', 'wall', 'depth', 'items', 'lamps']) if (deep[key] !== undefined) spec[key] = deep[key];
  if (deep.clean && !deep.wall) delete spec.wall;   // the table's wall strip belongs to the old picture
  if (spec.back.length === 2) { const [[x0, y0], [x1, y1]] = spec.back; spec.back = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  return spec;
}

const firstFrom = (xs, v) => { let a = 0, b = xs.length; while (a < b) { const m = (a + b) >> 1; if (xs[m] < v) a = m + 1; else b = m; } return a; };
export function rowCuts(poly, xs, y) {
  const cuts = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y)) cuts.push(firstFrom(xs, ax + (bx - ax) * (y - ay) / (by - ay)));
  }
  return cuts.sort((a, b) => a - b);
}

let sheets = new WeakMap();   // made once per picture and kind of light
export const forgetSheets = () => { sheets = new WeakMap(); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const HUB_LIGHT = {
  night: [[0.46, 0.46, 0.62], [0.66, 0.62, 0.70], [0.90, 0.83, 0.76], [1.20, 1.05, 0.80]], nightOff: [0.40, 0.43, 0.60],
  vault: [[0.68, 0.68, 0.80], [0.84, 0.81, 0.85], [1.00, 0.95, 0.90], [1.20, 1.08, 0.86]], vaultOff: [0.58, 0.58, 0.70],
  reach: 240,
};
export const HUB_LAMPS = {
  loco: [[96, 100]], blow: [[160, 66], [290, 132]], tower: [[60, 94], [222, 118]], hut: [[155, 79]], fire: [[74, 140]],
  farm: [[200, 88]], sail: [[117, 119]], workshop: [[75, 92]], training: [[195, 54]], yard: [[220, 88]],
};
const isFlame = (r, g, b) => r > 228 && g > 160 && b < 140 && r - b > 100;
export const bandStep = (t, x, y) => Math.floor(t) + ((t - Math.floor(t) - 0.68) / 0.32 > bayer(x, y) ? 1 : 0);   // flat steps, dithered only where one meets the next
const far = (x, y) => Math.sqrt(x * x + y * y);
export function lampReach(lamp, x, y) {
  if (lamp.length < 3) return 1 - far(x - lamp[0], (y - lamp[1]) * 0.75) / HUB_LIGHT.reach;
  const [x0, ly, x1] = lamp;
  return 1 - far(Math.max(x0 - x, 0, x - x1), y < ly ? (ly - y) * 2 : (y - ly) * 0.75) / HUB_LIGHT.reach;
}
const dots = (a) => new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2);   // four bytes at a time: alpha on top, red at the bottom
function light(o, PW, PH, W, H, rows, spots, kind) {
  const q = PW / W, table = HUB_LIGHT[kind], lamps = Array.isArray(table[0]) ? spots : null, level = new Uint8Array(W * H);
  if (lamps) for (let y = 0; y < H; y++) for (let px = 0; px < W; px++) {
    let v = 0;
    for (const lamp of lamps) v = Math.max(v, lampReach(lamp, px, y));
    level[y * W + px] = Math.min(3, bandStep(v * 3.9, px, y));
  }
  const full = new Uint8ClampedArray(256), col = Int32Array.from({ length: PW }, (_, px) => Math.floor(px / q));
  const steps = (lamps ? table : [table]).map((k) => k.map((v, ch) => { for (let i = 0; i < 256; i++) full[i] = i * v; return Uint32Array.from(full, (t) => t << (8 * ch)); }));
  for (let row = 1; row < rows; row++) for (let y = 0; y < PH; y++) {
    const from = (row * PH + y) * PW, ly = Math.floor(y / q) * W;
    for (let px = 0; px < PW; px++) {
      const c = o[from + px];
      if (c < 0x1000000) continue;
      const lv = level[ly + col[px]], k = steps[lv], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
      if (lv > 1 && isFlame(r, g, b)) continue;   // the flame itself stays as bright as drawn
      o[from + px] = (c & 0xff000000) | k[0][r] | k[1][g] | k[2][b];
    }
  }
}
export function sheetFront(img) { const kinds = img && sheets.get(img); return kinds ? kinds.values().next().value : null; }
export function sheet(car, spec, tools, kind, art) {
  const img = car.img;
  let kinds = sheets.get(img);
  if (!kinds) { kinds = new Map(); sheets.set(img, kinds); }
  if (kinds.has(kind)) return kinds.get(kind);
  const PW = img.width, PH = img.height, W = car.w || PW, H = car.h || PH, d = PW / W, src = dots(tools.pixels(img));
  const bare = car.bare && car.bare.width === PW && car.bare.height === PH ? dots(tools.pixels(car.bare)) : null;
  const cuts = car.cuts ? dots(tools.pixels(car.cuts)) : null, cutOut = spec.items.map((it) => !!(cuts && it.cut));
  const rows = 2 + spec.items.length, farFirst = spec.items.map((it, k) => k).sort((a, b) => spec.items[b].base - spec.items[a].base).reverse();
  const c = tools.canvas(PW, PH * rows), x = c.getContext('2d'), out = x.createImageData(PW, PH * rows), o = dots(out.data);
  const at = car.deep ? (v) => (v + 0.5) / d : (v) => Math.floor(v / d) + 0.5, xs = Float64Array.from({ length: PW }, (_, px) => at(px));
  o.set(src, 0); o.set(bare || src, PW * PH);
  const owner = new Int16Array(PW);   // which thing each dot of the row belongs to: the nearest one, where two overlap
  for (let y = 0; y < PH; y++) {
    const line = y * PW, iy = at(y);
    for (const p of spec.open) { const e = rowCuts(p, xs, iy); for (let i = 0; i < e.length; i += 2) o.fill(0, line + e[i], line + e[i + 1]); }
    let lo = PW, hi = 0;
    for (const k of farFirst) {
      const e = rowCuts(spec.items[k].p, xs, iy);
      if (!e.length) continue;
      if (hi === 0) owner.fill(-1);
      lo = Math.min(lo, e[0]); hi = Math.max(hi, e[e.length - 1]);
      for (let i = 0; i < e.length; i += 2) owner.fill(k, e[i], e[i + 1]);
    }
    for (let px = lo; px < hi; px++) {
      const k = owner[px];
      if (k < 0) continue;
      if (!cutOut[k]) o[((2 + k) * PH + y) * PW + px] = src[line + px];   // a thing: its own row
      if (bare) continue;
      const [a, b] = spec.items[k].fill || spec.clean, u = Math.floor(px / d);   // and bare wall where it was
      o[(PH + y) * PW + px] = src[line + Math.round((a + (u % (b - a))) * d) + px - Math.round(u * d)];
    }
  }
  spec.items.forEach((it, k) => {   // things the art cut out itself
    if (!cutOut[k]) return;
    const [cx, cy, cw, ch] = it.cut.map((v) => Math.round(v * d)), x0 = Math.round(Math.min(...it.p.map((v) => v[0])) * d), y0 = Math.round(Math.min(...it.p.map((v) => v[1])) * d);
    const wide = Math.max(0, Math.min(cw, car.cuts.width - cx, PW - x0)), high = Math.min(ch, car.cuts.height - cy, PH - y0);
    for (let y = 0; y < high; y++) { const from = (cy + y) * car.cuts.width + cx; o.set(cuts.subarray(from, from + wide), ((2 + k) * PH + y0 + y) * PW + x0); }
  });
  light(o, PW, PH, W, H, rows, spec.lamps || HUB_LAMPS[art] || [], kind);
  x.putImageData(out, 0, 0);
  kinds.set(kind, c);
  return c;
}

const DOOR_Z = 14, DOOR_X = 12;   // the wall behind an end arch: just behind the walkers' plane, inside the end post
function room(g, car, spec, z0, tools) {
  const W = car.w || car.img.width, H = car.h || car.img.height, b = new tools.Builder(), D = spec.depth, zb = z0 + D;
  const P = (ix, iy, z) => g.world(car.x0 + ix, car.y0 + iy, z);                 // shows at (ix, iy) when centred
  const Q = (ix, iy, z) => { const p = P(ix, iy, z0); return [p[0], p[1], z]; }; // straight back from the front face
  const rows = 2 + spec.items.length, uv = (row, ix, iy) => [ix / W, (row * H + iy) / (H * rows)];
  const quad = (row, pts, uvs, shade, n = [0, 0, -1]) => b.quad(pts, n, uvs.map((p) => uv(row, p[0], p[1])), [shade, shade, shade]);
  const rect = (row, [x0, y0, x1, y1], z, shade, at = P) => quad(row, [at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z)], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], shade);
  const [ff, fb] = spec.floor, [cx0, cx1] = spec.clean, [bl, br, brr, bll] = spec.back, open = spec.open[0];
  const [fl, fr, frr, fll] = spec.openTop ? [[open[0][0], fb - 28], [open[1][0], fb - 28], [open[1][0], ff], [open[0][0], ff]] : spec.quad || open;
  const floorAt = (s, t) => {   // s 0..1 left to right, t 0 front .. 1 back
    const lx = fll[0] + (bll[0] - fll[0]) * t, rx = frr[0] + (brr[0] - frr[0]) * t;
    return P(lx + (rx - lx) * s, ff + (fb - ff) * t, z0 + D * t);
  };
  const [p0, p1] = spec.plank || [fb, ff], floorUv = (s, t) => [fll[0] + (frr[0] - fll[0]) * s, p1 - 0.01 + (p0 - p1) * t];
  const floorPiece = (s0, s1, t0, t1, shade, lift = 0) => {
    const pts = [floorAt(s0, t1), floorAt(s1, t1), floorAt(s1, t0), floorAt(s0, t0)].map((p) => [p[0], p[1] - lift, p[2]]);
    quad(1, pts, [floorUv(s0, t1), floorUv(s1, t1), floorUv(s1, t0), floorUv(s0, t0)], shade, [0, -1, 0]);
  };
  floorPiece(0, 1, 0, 0.6, 1.0); floorPiece(0, 1, 0.6, 1, 0.82);
  const bw = (x0, y0, x1, y1, shade) => rect(1, [x0, y0, x1, y1], zb, shade);
  if (spec.openTop) bw(bl[0], bl[1], br[0], brr[1], 0.9);
  else {
    bw(bll[0], bl[1], brr[0], bl[1] + 10, 0.66); bw(bll[0], bl[1] + 10, brr[0], brr[1], 0.96);
    const [w0, w1, wy] = spec.wall || [cx0, cx1, fb];   // side walls and ceiling: a strip of bare wall (nothing hung on it)
    const side = [[w0, fl[1]], [w1, fl[1]], [w1, wy], [w0, wy]];
    quad(1, [P(fl[0], fl[1], z0), P(bl[0], bl[1], zb), P(bll[0], bll[1], zb), P(fll[0], fll[1], z0)], side, 0.74, [1, 0, 0]);
    quad(1, [P(br[0], br[1], zb), P(fr[0], fr[1], z0), P(frr[0], frr[1], z0), P(brr[0], brr[1], zb)], side, 0.84, [-1, 0, 0]);
    quad(1, [P(fl[0], fl[1], z0), P(fr[0], fr[1], z0), P(br[0], br[1], zb), P(bl[0], bl[1], zb)], [[w0, fl[1]], [w1, fl[1]], [w1, fl[1] + 14], [w0, fl[1] + 14]], 0.62, [0, 1, 0]);
    const za = z0 + DOOR_Z, k = DOOR_Z / D, inL = fll[0] + (bll[0] - fll[0]) * k, inR = frr[0] + (brr[0] - frr[0]) * k, low = fb - 30;   // low: the bare lower panel, repeated up the wall
    if (!spec.solids) for (const [x0, x1] of [[DOOR_X, inL], [inR, W - DOOR_X]]) {
      for (let y = fl[1] + 34, i = 0; y < ff; y += 26, i++) {
        const y1 = Math.min(ff, y + 26), a = i % 2 ? low + 26 : low, e = a + (i % 2 ? -1 : 1) * (y1 - y);
        quad(1, [P(x0, y, za), P(x1, y, za), P(x1, y1, za), P(x0, y1, za)], [[w0, a], [w0 + x1 - x0, a], [w0 + x1 - x0, e], [w0, e]], 0.62);
      }
    }
  }
  spec.items.forEach((it, i) => {
    const xs = it.p.map((v) => v[0]), ys = it.p.map((v) => v[1]), [x0, x1] = [Math.min(...xs), Math.max(...xs)], r = [x0, Math.min(...ys), x1, Math.max(...ys)], t = Math.max(0, Math.min(1, (ff - it.base) / (ff - fb))), z = z0 + D * t;
    if (car.cuts && it.cut) { r[2] = Math.max(r[2], r[0] + it.cut[2]); r[3] = Math.max(r[3], r[1] + it.cut[3]); }
    if (it.hang) return rect(2 + i, r, z0 + D * 0.15, 1);   // a lamp under the ceiling: in front of the ceiling slope, no floor shadow
    const s = (ix) => { const l = fll[0] + (bll[0] - fll[0]) * t, r = frr[0] + (brr[0] - frr[0]) * t; return Math.max(0, Math.min(1, (ix - l) / (r - l))); };
    floorPiece(s(x0 + 1), s(x1 - 1), Math.max(0, t - 4 / (ff - fb)), Math.min(1, t + 4 / (ff - fb)), 0.55, 0.4);
    for (let k = it.thick ? 3 : 0; k >= 1; k--) rect(2 + i, r, z + (it.thick * k) / 4.5, 0.55 + 0.05 * (3 - k));
    rect(2 + i, r, z - 0.5, 1);
  });
  rect(0, [0, 0, W, H], z0, 1);
  if (spec.fill) {   // a hole in the picture that is no window: a dark plate right behind it
    const [x0, y0, x1, y1] = spec.fill, [u0, v0, u1, v1] = spec.fillSkin;
    quad(0, [P(x0, y0, z0 + 2), P(x1, y0, z0 + 2), P(x1, y1, z0 + 2), P(x0, y1, z0 + 2)], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0.7);
  }
  for (const [x0, y0, x1, y1] of spec.frames || []) {
    rect(0, [x0, y0, x1, y1], zb, 0.66, Q);
    for (const x of [x0 + 8, x1 - 8]) quad(0, [Q(x, y0 + 8, z0), Q(x, y0 + 8, zb), Q(x, y0 + 14, zb), Q(x, y0 + 14, z0)], [[x0 + 8, y0 + 36], [x0 + 14, y0 + 36], [x0 + 14, y0 + 60], [x0 + 8, y0 + 60]], 0.82, [-1, 0, 0]);
  }
  for (const so of spec.solids || []) {
    const [x0, y0, x1, y1] = so.r, za = z0 - so.proud;
    rect(0, so.r, za, 1);
    for (const n of so.ends) {   // its end face: the picture just inside that edge, tiled back to the car's depth
      const x = n > 0 ? x1 : x0, u0 = so.skin ?? (n > 0 ? x1 - 14 : x0 + 2);
      const A = P(x, n > 0 && so.bevel ? so.bevel[1] : y0, za), B = P(x, y1, za);
      for (let z = za, i = 0; z < zb; z += 12, i++) {
        const z2 = Math.min(zb, z + 12), a = u0 + (i % 2 ? 12 : 0), e = a + (i % 2 ? -1 : 1) * (z2 - z);
        quad(0, [[A[0], A[1], z], [A[0], A[1], z2], [B[0], B[1], z2], [B[0], B[1], z]], [[a, y0 + 3], [e, y0 + 3], [e, y1 - 3], [a, y1 - 3]], n > 0 ? 0.62 : 0.54, [n, 0, 0]);
      }
    }
    if (so.top !== undefined) {
      const xe = so.bevel ? so.bevel[0] : x1, L = P(x0, so.top, za), R = P(xe, so.top, za);
      quad(0, [[L[0], L[1], zb], [R[0], R[1], zb], R, L], [[x0, so.top + 2], [xe, so.top + 2], [xe, so.top + 12], [x0, so.top + 12]], 1.12, [0, -1, 0]);
      if (so.bevel) {   // the roof's cut corner runs back with it: a square top edge stuck out as a spike with nothing under it
        const S = P(x1, so.bevel[1], za);
        quad(0, [[R[0], R[1], zb], [S[0], S[1], zb], S, R], [[xe - 40, so.top + 2], [xe - 30, so.top + 2], [xe - 30, so.top + 12], [xe - 40, so.top + 12]], 0.86, [0.7, -0.7, 0]);
      }
    }
  }
  for (const [x, n, y0, y1] of spec.ends || []) {
    for (let z = z0, i = 0; z < zb; z += 16, i++) {
      const z2 = Math.min(zb, z + 16), u0 = n > 0 ? x - 20 : x + 4, a = u0 + (i % 2 ? 16 : 0), e = a + (i % 2 ? -1 : 1) * (z2 - z);
      quad(0, [Q(x, y0, z), Q(x, y0, z2), Q(x, y1, z2), Q(x, y1, z)], [[a, y0 + 1], [e, y0 + 1], [e, y1 - 1], [a, y1 - 1]], 0.6 - (i % 2) * 0.05, [n, 0, 0]);
    }
  }
  return b;
}

function flat(g, img, x0, y0, z, tools, w = img.width, h = img.height) {
  const b = new tools.Builder(), P = (ix, iy) => g.world(x0 + ix, y0 + iy, z);
  b.quad([P(0, 0), P(w, 0), P(w, h), P(0, h)], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]);
  return b;
}

function tail(g, car, z0, tools) {
  const W = car.w || car.img.width, H = car.h || car.img.height, dy = car.deck, b = new tools.Builder(), D = 46;
  const P = (ix, iy, z) => g.world(car.x0 + ix, car.y0 + iy, z), uv = (x, y) => [x / W, y / H];
  const rect = ([x0, y0, x1, y1], z, shade, at = P) => b.quad([at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z)], [0, 0, -1], [uv(x0, y0), uv(x1, y0), uv(x1, y1), uv(x0, y1)], [shade, shade, shade]);
  const Q = (ix, iy, z) => { const p = P(ix, iy, z0); return [p[0], p[1], z]; };
  const top = P(0, dy, z0)[1], xl = P(40, dy, z0)[0], xr = P(W - 6, dy, z0)[0];
  for (const [za, zb2, k] of [[z0, z0 + D * 0.6, 0.92], [z0 + D * 0.6, z0 + D, 0.74]])
    b.quad([[xl, top, zb2], [xr, top, zb2], [xr, top, za], [xl, top, za]], [0, -1, 0], [uv(60, dy + 3), uv(W - 40, dy + 3), uv(W - 40, dy + 9), uv(60, dy + 9)], [k, k, k]);
  rect([0, 0, W, dy + 1], z0 + D, 0.5, Q);      // the far rail, seen behind
  rect([0, 0, W, dy + 1], z0 + D * 0.62, 1, Q); // cargo and rail on the deck
  rect([0, dy, W, H], z0, 1);                   // the outside: beam, boxes under it, coupler
  return b;
}

function farWheels(g, wheel, z0, night, tools) {
  const b = new tools.Builder(), img = wheel.img, s0 = g.s(z0), zf = g.zFarRail - 4, z = night ? zf : g.zPeople - 4, k = g.s(zf) / g.s(z);
  const w = img.width / s0 * k, h = img.height / s0 * k, y1 = g.hz + (tools.railY + 1 - g.hz) * k;
  for (const sd of [-1, 1]) {
    const x = 640 + (g.world(640 + sd * wheel.dx, wheel.y, z0)[0] - 640) * k;
    b.quad([[x - w / 2, y1 - h, z], [x + w / 2, y1 - h, z], [x + w / 2, y1, z], [x - w / 2, y1, z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.46, 0.46, 0.52]);
  }
  return b;
}

function underArt(w, tools) {
  const h = 40, c = tools.canvas(w, h), x = c.getContext('2d');
  const box = (col, x0, y0, bw, bh) => { x.fillStyle = col; x.fillRect(Math.round(x0), y0, Math.round(bw), bh); };
  box('#110c10', 0, 0, w, h);
  box('#221a1e', w * 0.36, 12, w * 0.28, 16); box('#2f2428', w * 0.36, 12, w * 0.28, 2);
  for (const k of [0.40, 0.50, 0.60]) box('#130e12', w * k, 12, 2, 16);
  box('#2a2023', 4, 8, w - 8, 2); box('#1d161a', 4, 30, w - 8, 2);
  for (let y = h - 10; y < h; y++) for (let px = 0; px < w; px++) if (bayer(px, y) < (y - (h - 11)) / 11) x.clearRect(px, y, 1, 1);
  return c;
}
function under(g, x0, x1, row, z0, night, tools) {
  const b = new tools.Builder(), z = night ? g.zFarRail + 10 : g.zPeople - 2, yt = g.world(640, row + 24, z0)[1], yb = g.hz + (tools.railY - g.hz) * g.s(g.zRail) / g.s(z);
  const L = g.world(x0, row, z0)[0], R = g.world(x1, row, z0)[0];
  b.quad([[L, yt, z], [R, yt, z], [R, yb, z], [L, yb, z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]);
  return b;
}

function shadeArt(w, wheels, ends, tools) {
  const h = 30, c = tools.canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, A = [0, 0.26, 0.50, 0.70, 0.84];
  for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
    const v = y / (h - 1);
    let k = Math.min(1, v / 0.4, (1 - v) / 0.3);
    if (ends[0]) k = Math.min(k, px / 46);
    if (ends[1]) k = Math.min(k, (w - 1 - px) / 46);
    let step = Math.min(3, bandStep(Math.max(0, k) * 3.2, px, y));
    if (v > 0.62 && v < 0.86 && wheels.some((wx) => Math.abs(px - wx) < 11)) step = Math.min(4, step + 1);
    const i = (y * w + px) * 4;
    d[i] = 9; d[i + 1] = 6; d[i + 2] = 10; d[i + 3] = Math.round(A[step] * 255);
  }
  x.putImageData(im, 0, 0);
  return c;
}
function ground(g, x0, x1, row, z0, y, za, zb, tools) {   // a flat patch on the ground, x given as screen px at the car's depth
  const b = new tools.Builder(), L = g.world(x0, row, z0)[0], R = g.world(x1, row, z0)[0];
  b.quad([[L, y, zb], [R, y, zb], [R, y, za], [L, y, za]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]);
  return b;
}
function spillArt(w, tools) {
  const h = 24, c = tools.canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, A = [0, 0.10, 0.19, 0.27];
  for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
    const edge = Math.min(px, w - 1 - px), k = Math.min(1, edge / 34) * (0.35 + 0.65 * (y / (h - 1)) ** 0.5) * (1 - Math.max(0, y / (h - 1) - 0.75) * 2.4);
    const a = A[Math.min(3, bandStep(Math.max(0, k) * 3.3, px, y))], i = (y * w + px) * 4;
    d[i] = 255; d[i + 1] = 208; d[i + 2] = 122; d[i + 3] = Math.round(a * 255);
  }
  x.putImageData(im, 0, 0);
  return c;
}

function gangArt(w, tools) {
  const h = 128, c = tools.canvas(w, GANG_T), x = c.getContext('2d');
  const tone = ['#21201e', '#322f2e', '#464243', '#555152', '#464243', '#322f2e', '#21201e', '#14161d'];
  for (let px = 0; px < w; px++) { x.fillStyle = tone[px % tone.length]; x.fillRect(px, 0, 1, h); }
  x.fillStyle = '#645e5e'; x.fillRect(0, 0, w, 3); x.fillStyle = '#15171d'; x.fillRect(0, 3, w, 3);
  for (let y = 96; y < h; y++) for (let px = 0; px < w; px++) if (bayer(px, y) < (y - 96) / 40) { x.fillStyle = '#12141a'; x.fillRect(px, y, 1, 1); }
  x.fillStyle = '#757072'; x.fillRect(0, h - 4, w, 4);   // the plate's edge
  const band = (y, list) => list.forEach((k, i) => { x.fillStyle = k; x.fillRect(0, y + i, w, 1); });
  x.fillStyle = '#21201e'; x.fillRect(0, 128, w, 28);
  for (let y = 134; y < 150; y++) for (let px = 0; px < w; px++) if (bayer(px, y) < (y - 134) / 18) { x.fillStyle = '#14161d'; x.fillRect(px, y, 1, 1); }
  band(128, ['#555152', '#322f2e', '#322f2e', '#322f2e', '#322f2e', '#0f1116']); band(150, ['#464243', '#322f2e', '#322f2e', '#322f2e', '#322f2e', '#0f1116']);
  for (let px = 8; px < w - 4; px += 24) { x.fillStyle = '#322f2e'; x.fillRect(px, 134, 3, 16); x.fillStyle = '#0f1116'; x.fillRect(px + 3, 134, 1, 16); }
  for (let px = 3; px < w; px += 12) { x.fillStyle = '#645e5e'; x.fillRect(px, 131, 1, 1); x.fillRect(px, 152, 1, 1); }
  for (const [px, n] of [[5, 6], [29, 3], [54, 5], [78, 4]]) if (px < w) { x.fillStyle = '#5a3a2a'; x.fillRect(px, 141, 1, n); x.fillStyle = '#7a4a30'; x.fillRect(px, 134, 1, 7); }   // rust
  band(156, ['#645e5e', '#555152', '#555152', '#464243', '#464243', '#322f2e', '#322f2e', '#14161d']);   // the coupler bar
  x.fillStyle = '#645e5e'; x.fillRect(0, 164, w, 16);   // the plate from above: raised treads
  for (let y = 0; y < 16; y += 4) for (let px = (y % 8) / 2; px < w; px += 8) { x.fillStyle = '#828086'; x.fillRect(px, 165 + y, 3, 1); x.fillStyle = '#4c4848'; x.fillRect(px, 166 + y, 3, 1); }
  band(180, ['#928f97', '#757072', '#555152', '#757072']);   // the handrail
  return c;
}
const GANG_T = 184;   // height of the passage's picture
export const GANG_H = 112, RAIL_H = 28;   // RAIL_H: next to an open flat car the passage is a footbridge with a low handrail, no bellows
export const gangKey = (it) => it.fl + ':' + it.fr + (it.open ? ':open' : '') + (it.reach ? ':' + it.reach : '');
function gang(g, it, z0, tools) {
  const b = new tools.Builder(), half = it.w / 2 + 10, over = it.reach || 0, xa = 640 - half, xb = 640 + half + over, za = z0 + 3, zb = z0 + 38;
  const at = (ix, row) => g.world(ix, row, z0), X = (ix) => at(ix, it.fl)[0];
  const xs = [xa, 640 - it.w / 2 + 6, 640 + it.w / 2 - 6, xb], ys = [it.fl, it.fl, it.fr, it.fr];
  const col = (k) => [k, k, k], uv = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const gu = (ix) => (ix - xa) / (it.tw || 2 * half), gv = (row) => row / GANG_T, R0 = gu(xb);
  for (let i = 0; i < 3; i++) {
    const a = xs[i], c = xs[i + 1], ya = at(a, ys[i])[1], yc = at(c, ys[i + 1])[1];
    const ta = at(a, ys[i] - GANG_H)[1], tc = at(c, ys[i + 1] - GANG_H)[1];
    if (it.open) {
      for (const [up, k] of [[RAIL_H, 0.8], [RAIL_H / 2, 0.5]]) {   // two bars along the far side
        const ra = at(a, ys[i] - up)[1], rc = at(c, ys[i + 1] - up)[1], la = at(a, ys[i] - up + 3)[1], lc = at(c, ys[i + 1] - up + 3)[1];
        b.quad([[X(a), ra, zb], [X(c), rc, zb], [X(c), lc, zb], [X(a), la, zb]], [0, 0, -1], uv(0, gv(180), 0.5, gv(183)), col(k));
      }
    } else b.quad([[X(a), ta, zb], [X(c), tc, zb], [X(c), yc, zb], [X(a), ya, zb]], [0, 0, -1], uv(gu(a), 0, gu(c), gv(120)), col(1));               // back wall
    b.quad([[X(a), ya, zb], [X(c), yc, zb], [X(c), yc, za], [X(a), ya, za]], [0, -1, 0], uv(gu(a), gv(164), gu(c), gv(180)), col(1.05));                 // plate
    b.quad([[X(a), ya, za], [X(c), yc, za], [X(c), yc + 6, za], [X(a), ya + 6, za]], [0, 0, -1], uv(gu(a), gv(125), gu(c), gv(127)), col(0.9));        // its front lip
    if (it.open) continue;
    b.quad([[X(a), ta, za], [X(c), tc, za], [X(c), tc, zb], [X(a), ta, zb]], [0, 1, 0], uv(gu(a), 0, gu(c), gv(38)), col(0.55));                   // hood, from below
    b.quad([[X(a), ta - 7, za], [X(c), tc - 7, za], [X(c), tc + 2, za], [X(a), ta + 2, za]], [0, 0, -1], uv(gu(a), 0, gu(c), gv(6)), col(0.75)); // hood edge
  }
  if (it.open) for (const [ix, fl] of [[640 - it.w / 2 + 8, it.fl], [640 + over / 2, (it.fl + it.fr) / 2], [xb - 2, it.fr]]) {   // its posts
    const t = at(ix, fl - RAIL_H - 2)[1], f = at(ix, fl)[1];
    b.quad([[X(ix - 2), t, zb - 1], [X(ix + 2), t, zb - 1], [X(ix + 2), f, zb - 1], [X(ix - 2), f, zb - 1]], [0, 0, -1], uv(0, gv(181), 0.02, gv(182)), col(0.65));
  }
  const low = Math.max(it.fl, it.fr), cy = at(640, low + 24)[1], sy = at(640, low + 4)[1];
  b.quad([[X(xa), sy, za + 6], [X(xb), sy, za + 6], [X(xb), cy + 8, za + 6], [X(xa), cy + 8, za + 6]], [0, 0, -1], uv(0, gv(128), R0, gv(156)), col(0.7));   // the dark frame under the plate: nothing far shows through (in front of the vault's platform edge too)
  b.quad([[X(xa), cy, za + 4], [X(xb), cy, za + 4], [X(xb), cy + 8, za + 4], [X(xa), cy + 8, za + 4]], [0, 0, -1], uv(0, gv(156), R0, gv(164)), col(0.75));   // coupler bar
  b.quad([[X(634), cy - 3, za + 3], [X(646), cy - 3, za + 3], [X(646), cy + 12, za + 3], [X(634), cy + 12, za + 3]], [0, 0, -1], uv(0, gv(156), 0.1, gv(164)), col(0.9));
  return b;
}

function carTex(car, spec, tools, kind) { const c = sheet(car, spec, tools, kind, car.art), t = tools.imgTex(c); if (c !== sheetFront(car.img)) c.width = c.height = 0; return t; }
const sheetKind = (night, lit) => (night ? 'night' : 'vault') + (lit ? '' : 'Off');
export function warmCar(car, night, tools) { const spec = roomSpec(car.art, car.deep); if (spec) carTex(car, spec, tools, sheetKind(night, car.lit)); }

export function buildHub(g, hub, tools) {
  const z0 = g.zPeople - 10, meshes = new Map();   // in front of the platform's face and its trim
  const texs = new Map(), tx = (c) => { let t = texs.get(c); if (!t) { t = tools.imgTex(c); texs.set(c, t); } return t; };
  const last = hub.list.length - 1;
  const shade = [], spill = [], belly = [];
  hub.list.forEach((car, i) => {
    const spec = roomSpec(car.art, car.deep), W = car.w || car.img.width;
    const m = spec ? room(g, car, spec, z0, tools) : car.deck != null ? tail(g, car, z0, tools) : flat(g, car.img, car.x0, car.y0, z0, tools, car.w, car.h);
    const pics = {}, tex = (on) => { const k = sheetKind(hub.night, on); return pics[k] || (pics[k] = spec ? carTex(car, spec, tools, k) : tx(car.img)); };
    meshes.set(car.id, { m: tools.mesh(m), tex });
    const xa = car.x0 - (i ? hub.gap / 2 + 1 : -6), xb = car.x0 + W + (i < last ? hub.gap / 2 + 1 : -6), span = Math.round(xb - xa);
    belly.push({ id: car.id, m: tools.mesh(under(g, xa, xb, car.row, z0, hub.night, tools)), tex: tx(underArt(span, tools)) });
    const wheels = car.bx.flatMap((b) => [-1, 1].map((sd) => car.x0 + b + sd * (hub.wheel ? hub.wheel.dx : 43) - xa));
    shade.push({ id: car.id, m: tools.mesh(ground(g, xa, xb, car.row, z0, tools.railY - 0.4, g.zRail - 22, g.zFarRail + 16, tools)), tex: tx(shadeArt(span, wheels, [i === 0, i === last], tools)) });
    if (hub.night && spec) spill.push({ id: car.id, m: tools.mesh(ground(g, car.x0 + 14, car.x0 + W - 14, car.row, z0, tools.bankY - 1.2, g.zRail - 118, g.zRail - 22, tools)), tex: tx(spillArt(W - 28, tools)) });
  });
  const board = (it, z) => ({ m: tools.mesh(flat(g, it.img, 640 - it.img.width / 2, it.y0, z, tools)), tex: tools.imgTex(it.img) });
  const gangs = new Map(), tw = Math.round(hub.gap) + 20 + Math.max(0, ...hub.gangs.map((it) => it.reach || 0)), gtex = tx(gangArt(tw, tools));
  for (const it of hub.gangs) { const k = gangKey(it); if (!gangs.has(k)) gangs.set(k, { m: tools.mesh(gang(g, Object.assign({ w: hub.gap, tw }, it), z0, tools)), tex: gtex }); }
  const wheel = hub.wheel && { m: tools.mesh(farWheels(g, hub.wheel, z0, hub.night, tools)), tex: tools.imgTex(hub.wheel.img) };
  let backShade = null;
  if (!hub.night) {
    const c = tools.canvas(64, 80), x = c.getContext('2d'), im = x.createImageData(64, 80), d = im.data;
    for (let y = 0; y < 80; y++) for (let px = 0; px < 64; px++) {
      const k = Math.min(1, y / 34), a = 0.44 * k * k * (3 - 2 * k), i = (y * 64 + px) * 4;   // smooth: stretched four times, dots here showed as squares on the vault door
      d[i] = 6; d[i + 1] = 10; d[i + 2] = 26; d[i + 3] = Math.round(a * 255);
    }
    x.putImageData(im, 0, 0);
    const b = new tools.Builder(), z = z0 + 130, P = (ix, iy) => g.world(ix, iy, z), top = 180, bot = 540, n = 6;
    for (let k = -1; k < n; k++) b.quad([P(k * 256, top), P((k + 1) * 256, top), P((k + 1) * 256, bot), P(k * 256, bot)], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]);
    backShade = { m: tools.mesh(b), tex: tools.imgTex(c) };
  }
  return { z0, meshes, belly, shade, spill, gangs, wheel, backShade, bogie: hub.bogie && board(hub.bogie, z0 + 1) };
}
