import { pieces } from './hd3dstpaint.js?v=0.8.6';
const DIR = 'assets/station3d/';
const abc = (n) => ['a', 'b', 'c'].map((v) => n + '_' + v), ab = (n) => ['a', 'b'].map((v) => n + '_' + v);
const NAMES = [].concat(
  ...['platform_front_olive', 'platform_coping_olive', 'platform_top_olive', 'beam_iron_sage', 'concrete_wall', 'grime_base', 'frame_v3', 'frame_v5', 'frame_h3', 'frame_h5', 'frame_joint'].map(abc),
  ...['post_iron_sage', 'post_iron5_sage', 'post_foot_sage', 'planks_h_warm', 'planks_v_warm', 'glass_roof_lit', 'glass_roof_day'].map(ab),
  ...['clean', 'dusty', 'drops', 'vine', 'plants', 'blade', 'bush', 'broken', 'boarded'].map((k) => abc('pane_' + k + '_lit').concat(abc('pane_' + k + '_day'))),
  ['glass_hole_lit_a', 'glass_hole_day_a', 'vine_hang_a', 'vine_hang_b', 'vine_hang_c', 'pot_broadleaf', 'bucket_tomato', 'pot_moss', 'watering_can',
    'seedling_can', 'seedling_clay', 'seedling_mug', 'seedling_box', 'seedling_jug', 'bed_front', 'bed_back'],
  ...['red', 'blue', 'warm'].map((h) => [].concat(abc('platform_front_' + h), abc('platform_coping_' + h), abc('platform_top_' + h))),
  ...['planks_h_market', 'planks_v_market', 'planks_h_mine', 'planks_v_mine'].map(abc),
  ...['post_wood_market', 'post_wood_mine', 'post_wood_warm', 'beam_wood_market', 'beam_wood_mine', 'beam_wood_warm', 'post_iron_steel', 'post_iron_lit', 'beam_iron_steel', 'beam_iron_lit', 'beam_iron_bluegrey'].map(abc),
  ['bottle_row', 'bunting', 'cloth_bolts', 'crate_stack', 'fruit_basket', 'fruit_crate', 'lantern_box', 'lantern_paper', 'preserves_row', 'sack_big', 'sack_open', 'scale', 'tool_stand', 'veg_tray',
    'dish', 'radio_set', 'cable_coil', 'warning_lamp',
    'bucket_iron', 'bucket_wood', 'pipe_elbow', 'pipe_straight', 'valve_wheel', 'water_tank',
    'hard_hat', 'mine_mouth', 'miner_lantern', 'ore_cart', 'pickaxe', 'rubble_big', 'rubble_mid', 'rubble_small', 'shovel',
    'mailbox', 'chair', 'notice_board', 'barrel', 'power_box', 'seed_shelf_a', 'seed_shelf_b', 'seed_shelf_c', 'lamp_hanging', 'lamp_wide', 'hoist_wheel_a', 'hoist_wheel_b', 'hoist_wheel_c', 'vault_door']);

const W = 2048, H = 1024;
const R = {};
let atlas = null, loading = null, done = false;

function pack(list) {   // shelves, tallest first; every piece gets a 1 px copy of its own edge around it
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#fff'; x.fillRect(0, 0, 8, 8);
  let px = 10, py = 0, row = 0;
  const by = Object.fromEntries(list);
  for (const v of ['a', 'b', 'c']) {   // the dirt band is see-through: bake it onto the foot of the platform front and the low wall
    for (const [out, base, h] of [['foot_front_' + v, 'platform_front_olive_' + v, 20], ['foot_wall_' + v, 'concrete_wall_' + v, 22], ...['red', 'blue', 'warm'].map((c) => ['foot_' + c + '_' + v, 'platform_front_' + c + '_' + v, 20]), ...['market', 'mine'].map((c) => ['foot_' + c + '_' + v, 'planks_h_' + c + '_' + v, 20])]) {
      const f = document.createElement('canvas'), b = by[base], dirt = by['grime_base_' + v];
      f.width = b.width; f.height = h;
      const g = f.getContext('2d');
      g.drawImage(b, 0, b.height - h, b.width, h, 0, 0, b.width, h);
      for (let X = 0; X < b.width; X += dirt.width) g.drawImage(dirt, X, h - dirt.height > 0 ? h - dirt.height : h - 10, dirt.width, dirt.height);
      list.push([out, f]);
    }
  }
  list.push(...pieces());
  for (const [name, im] of list.sort((a, b) => b[1].height - a[1].height)) {
    const w = im.width, h = im.height;
    if (px + w + 2 > W) { px = 0; py += row; row = 0; }
    if (py + h + 2 > H) throw new Error('station atlas is full at ' + name);
    const X = px + 1, Y = py + 1;
    x.drawImage(im, 0, 0, w, 1, X, Y - 1, w, 1); x.drawImage(im, 0, h - 1, w, 1, X, Y + h, w, 1);
    x.drawImage(im, 0, 0, 1, h, X - 1, Y, 1, h); x.drawImage(im, w - 1, 0, 1, h, X + w, Y, 1, h);
    x.drawImage(im, X, Y);
    R[name] = { x: X, y: Y, w, h };
    px += w + 2; row = Math.max(row, h + 2);
  }
  return c;
}

export function load() {
  if (loading) return loading;
  const tag = (window.I4DATA && window.I4DATA.VER_TAG) || '';
  loading = Promise.all(NAMES.map((n) => new Promise((res) => {
    const im = new Image();
    im.onload = () => res([n, im]); im.onerror = () => res(null);
    im.src = DIR + n + '.png?v=' + tag;
  }))).then((got) => {
    if (got.every(Boolean)) atlas = pack(got);   // one missing piece and the stations keep their old look
    else console.warn('station art missing');
  }).catch((e) => console.error(e)).then(() => { done = true; });
  return loading;
}
export const ready = () => !!atlas;
export const pending = () => !!loading && !done;   // still reading the pieces (not the same as missing them)
export const canvas = () => atlas;
export const rect = (n) => R[n];
if (typeof Image !== 'undefined' && typeof window !== 'undefined' && typeof document !== 'undefined') load();

export const LIT = (t = 1) => [5 + t, 5 + t, 5 + t];   // a picture that shines by itself (lamp-lit glass at night)
const uv4 = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export function fill(b, k, x0, x1, y0, y1, z, name, col, du = 0) {
  let th = 0;
  for (let y = y0, j = 0; y < y1 - 0.01; y += th, j++) {
    let tw = 0;
    for (let x = x0, i = 0; x < x1 - 0.01; x += tw, i++) {
      const r = R[typeof name === 'function' ? name(i, j) : name], off = i === 0 ? du % r.w : 0;
      tw = Math.min((r.w - off) / k, x1 - x); th = r.h / k;
      const h = Math.min(th, y1 - y);
      b.quad([[x, y, z], [x + tw, y, z], [x + tw, y + h, z], [x, y + h, z]], [0, 0, -1],
        uv4((r.x + off) / W, r.y / H, (r.x + off + tw * k) / W, (r.y + h * k) / H), col);
    }
  }
}
export function lid(b, k, x0, x1, y, z0, z1, name, col) {
  let tw = 0;
  for (let x = x0, i = 0; x < x1 - 0.01; x += tw, i++) {
    const r = R[typeof name === 'function' ? name(i) : name];
    tw = Math.min(r.w / k, x1 - x);
    b.quad([[x, y, z1], [x + tw, y, z1], [x + tw, y, z0], [x, y, z0]], [0, -1, 0],
      uv4(r.x / W, r.y / H, (r.x + tw * k) / W, (r.y + r.h) / H), col);
  }
}
export function stand(b, k, name, x, y, z, col, anchor, sway = 0, flip = false) {
  const r = R[name];
  if (!r) return;
  const ax = anchor ? anchor[0] : r.w / 2, ay = anchor ? anchor[1] : r.h;
  const x0 = x - (flip ? r.w - ax : ax) / k, y0 = y - ay / k, x1 = x0 + r.w / k, y1 = y0 + r.h / k;
  const hung = ay === 0, st = hung ? 0 : sway / k, sb = hung ? sway / k : 0;   // the fixed end does not move
  const u0 = r.x / W, u1 = (r.x + r.w) / W, v0 = r.y / H, v1 = (r.y + r.h) / H;
  b.quad([[x0 + st, y0, z], [x1 + st, y0, z], [x1 + sb, y1, z], [x0 + sb, y1, z]], [0, 0, -1], flip ? uv4(u1, v0, u0, v1) : uv4(u0, v0, u1, v1), col);
}
export function cut(b, k, pts, z, name, col, ox, oy) {
  const r = R[name];
  const uv = pts.map(([x, y]) => [(r.x + (x - ox) * k) / W, (r.y + (y - oy) * k) / H]);
  const P = pts.map(([x, y]) => [x, y, z]);
  b.quad(P, [0, 0, -1], uv, col);
}

const GAIN = 1.17;   // the grain pictures average about 0.855
function clip(poly, axis, lim, keepBelow) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], c = poly[(i + 1) % poly.length], ain = keepBelow ? a[axis] <= lim : a[axis] >= lim, cin = keepBelow ? c[axis] <= lim : c[axis] >= lim;
    if (ain) out.push(a);
    if (ain !== cin) { const t = (lim - a[axis]) / (c[axis] - a[axis]); out.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]); }
  }
  return out;
}
export function dress(b, g) {
  if (!atlas) return b;
  const raw = b.quad.bind(b);
  b.quad = (p, n, uv, col) => {
    const mat = col && col.mat, top = n[1] <= -0.5 && n[2] > -0.5;
    if (uv || !mat || (!top && n[2] > -0.5)) return raw(p, n, uv, col);
    const a = 0, c = top ? 2 : 1, h = top ? 1 : 2, k = g.s(p[0][2]);
    let pl = null;
    for (const [i, j, l] of [[0, 1, 2], [0, 2, 3], [0, 1, 3], [1, 2, 3]]) {
      const ux = p[j][a] - p[i][a], uy = p[j][c] - p[i][c], vx = p[l][a] - p[i][a], vy = p[l][c] - p[i][c], det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-4) continue;
      const uz = p[j][h] - p[i][h], vz = p[l][h] - p[i][h], A = (uz * vy - uy * vz) / det, B = (ux * vz - uz * vx) / det;
      pl = [A, B, p[i][h] - A * p[i][a] - B * p[i][c]];
      break;
    }
    if (!pl) return raw(p, n, uv, col);
    const xs = p.map((v) => v[a] * k), ys = p.map((v) => v[c] * k);
    const w = Math.max(...xs) - Math.min(...xs), ht = Math.max(...ys) - Math.min(...ys);
    const r = R[mat === 'wood' ? (w > ht ? 'g_woodh' : 'g_woodv') : 'g_' + mat];
    const du = Math.abs(Math.round(p[0][a] * k * 7 + p[0][c] * k * 13)) % r.w, dv = Math.abs(Math.round(p[0][a] * k * 11 + p[0][c] * k * 3)) % r.h;
    const poly = p.map((v, i) => [xs[i] + du, ys[i] + dv]), tint = [col[0] * GAIN, col[1] * GAIN, col[2] * GAIN];
    const u0 = Math.floor(Math.min(...poly.map((v) => v[0])) / r.w), u1 = Math.max(...poly.map((v) => v[0])), v0 = Math.floor(Math.min(...poly.map((v) => v[1])) / r.h), v1 = Math.max(...poly.map((v) => v[1]));
    for (let j = v0; j * r.h < v1 - 0.01; j++) for (let i = u0; i * r.w < u1 - 0.01; i++) {
      let q = clip(poly, 0, i * r.w, false); q = clip(q, 0, (i + 1) * r.w, true); q = clip(q, 1, j * r.h, false); q = clip(q, 1, (j + 1) * r.h, true);
      if (q.length < 3) continue;
      const P = q.map(([U, V]) => { const x = (U - du) / k, y = (V - dv) / k, z = pl[0] * x + pl[1] * y + pl[2]; return top ? [x, z, y] : [x, y, z]; });
      const T = q.map(([U, V]) => [(r.x + U - i * r.w) / W, (r.y + V - j * r.h) / H]);
      for (let m = 1; m + 1 < q.length; m += 2) { const e = Math.min(m + 2, q.length - 1); raw([P[0], P[m], P[m + 1], P[e]], n, [T[0], T[m], T[m + 1], T[e]], tint); }
    }
  };
  return b;
}
