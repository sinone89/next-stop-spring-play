
export const FALL = {   // how long the whole thing stays: DEATH.run.fall in fx-foe.js
  air: 1.6,       // seconds until it hits the ground (each glider a little different)
  fold: 0.18,     // the wing folding on the ground
  roll: 0.55,     // one turn over, going back with the ground
  ride: 0.68,     // when the pilot lets go
  base: 4,        // the sheet frame everything is made from (level flight)
  fire: 0.5,      // end of the first stage (burning, still nearly level)
  dive: 0.8,      // end of the second (nose down); after it the spin
};

const WING = [[14, 46], [30, 42], [66, 37], [112, 34], [156, 35], [201, 39], [200, 47], [174, 82], [171, 85], [96, 84], [88, 80], [52, 67], [22, 53]];
const WING_RODS = [[18, 49, 66, 41], [66, 41, 112, 39], [112, 39, 156, 40], [156, 40, 197, 42], [22, 52, 52, 62], [52, 62, 92, 77], [92, 77, 170, 79], [66, 41, 52, 62], [112, 39, 92, 77], [156, 40, 142, 78]];
const RIDER = [[72, 126], [79, 117], [91, 114], [102, 118], [107, 129], [118, 125], [132, 130], [147, 137], [161, 143], [181, 144], [192, 152], [191, 168], [181, 171], [166, 164], [148, 163], [132, 162], [117, 158], [100, 164], [86, 150], [73, 141]];
const BARE_RODS = [[74, 116, 50, 163], [105, 116, 127, 164], [50, 163, 129, 164]];   // what stays where the pilot lay: the two struts and the bar
const HUB = [92, 86], MID = [100, 108], FIRE_AT = [[158, 60], [52, 52]];   // where the fire starts: the far or the near wing

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const unit = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
const EDGE = rgb('#1c0f12'), ROD = rgb('#8a5246'), ROD_LIT = rgb('#b47460'), EMBER_HOT = rgb('#ffd45a'), EMBER = rgb('#ff8a2a'), EMBER_DEEP = rgb('#b0341c');

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) hit = !hit;
  }
  return hit;
}
function segDist(x, y, s) {
  const dx = s[2] - s[0], dy = s[3] - s[1], k = unit(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - s[0] - dx * k, y - s[1] - dy * k);
}

function dotsOf(w, h) { return { w: w, h: h, d: new Uint8ClampedArray(w * h * 4) }; }
function put(p, x, y, c) {
  if (x < 0 || y < 0 || x >= p.w || y >= p.h) return;
  const i = (y * p.w + x) * 4; p.d[i] = c[0]; p.d[i + 1] = c[1]; p.d[i + 2] = c[2]; p.d[i + 3] = c[3];
}
const solid = (p, x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && p.d[(y * p.w + x) * 4 + 3] > 110;
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function finish(p, px, py) {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.d[(y * p.w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, c = canvasOf(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(p.d.subarray(((y + y0) * p.w + x0) * 4, ((y + y0) * p.w + x0 + w) * 4), y * w * 4);
  g.putImageData(im, 0, 0);
  return { c: c, ox: x0 - px, oy: y0 - py };
}
function rod(p, s) {
  const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]));
  for (const pass of [[2, EDGE], [1, ROD]]) for (let i = 0; i <= n; i++) {
    const x = Math.round(mix(s[0], s[2], i / n)), y = Math.round(mix(s[1], s[3], i / n));
    for (let dy = -pass[0]; dy <= pass[0]; dy++) for (let dx = -pass[0]; dx <= pass[0]; dx++) if (Math.abs(dx) + Math.abs(dy) <= pass[0] + 1) put(p, x + dx, y + dy, pass[1]);
  }
  for (let i = 0; i <= n; i += 2) put(p, Math.round(mix(s[0], s[2], i / n)) - 1, Math.round(mix(s[1], s[3], i / n)) - 1, ROD_LIT);
}

function burnPicture(src, burnt, side, pilot) {
  const p = dotsOf(src.w, src.h); p.d.set(src.d);
  const embers = [], at = FIRE_AT[side];
  if (!pilot) {
    for (let y = 116; y < p.h; y++) for (let x = 0; x < p.w; x++) put(p, x, y, [0, 0, 0, 0]);   // the pilot and everything strapped to the bar
    for (const s of BARE_RODS) rod(p, s);
  }
  for (let y = 32; y < 87; y++) for (let x = 12; x < 204; x++) {
    if (!solid(src, x, y) || !inside(WING, x, y)) continue;
    let rodAt = false;
    for (const s of WING_RODS) if (segDist(x, y, s) <= 3.6) { rodAt = true; break; }
    const b = Math.hypot(x - at[0], (y - at[1]) * 1.3) / 190 + hash(x >> 3, y >> 3) * 0.2 + hash(x >> 1, y >> 1) * 0.06;
    const i = (y * p.w + x) * 4, dim = (k) => { p.d[i] *= k; p.d[i + 1] *= k; p.d[i + 2] *= k; };
    if (rodAt) { if (b < burnt - 0.05) dim(0.55); continue; }   // the frame stays, charred
    if (b < burnt - 0.04) put(p, x, y, [0, 0, 0, 0]);
    else if (b < burnt) { put(p, x, y, (x + y) & 1 ? EMBER_HOT : EMBER); if (!((x * 7 + y * 13) % 11)) embers.push([x, y]); }
    else if (b < burnt + 0.03) put(p, x, y, EMBER_DEEP);
    else if (b < burnt + 0.11) dim((x + y) & 1 ? 0.35 : 0.5);
  }
  const lit = (x, y) => solid(p, x, y) && p.d[(y * p.w + x) * 4] + p.d[(y * p.w + x) * 4 + 1] + p.d[(y * p.w + x) * 4 + 2] >= 80, loose = [];
  for (let y = 28; y < 92; y++) for (let x = 8; x < 208; x++) {
    if (!solid(p, x, y) || lit(x, y)) continue;
    let held = false;
    for (let dy = -2; dy <= 2 && !held; dy++) for (let dx = -2; dx <= 2; dx++) if (lit(x + dx, y + dy)) { held = true; break; }
    if (!held) loose.push(x, y);
  }
  for (let i = 0; i < loose.length; i += 2) put(p, loose[i], loose[i + 1], [0, 0, 0, 0]);
  return { p: p, embers: embers };
}
function turn(src, ang, wide, cx, cy) {
  const S = 300, p = dotsOf(S, S), co = Math.cos(ang), si = Math.sin(ang), half = S / 2;
  const sample = (X, Y) => {
    const dx = X - half, dy = Y - half;
    const x = Math.floor((dx * co + dy * si) / wide + cx), y = Math.floor(-dx * si + dy * co + cy);
    return x >= 0 && y >= 0 && x < src.w && y < src.h && src.d[(y * src.w + x) * 4 + 3] > 110 ? (y * src.w + x) * 4 : -1;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const mid = sample(x + 0.5, y + 0.5), a = sample(x + 0.2, y + 0.2), b = sample(x + 0.8, y + 0.8);
    const n = (mid >= 0) + (a >= 0) + (b >= 0);
    if (n < 2) continue;
    const i = mid >= 0 ? mid : a;
    put(p, x, y, [src.d[i], src.d[i + 1], src.d[i + 2], 255]);
  }
  const rim = [];
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    if (p.d[(y * S + x) * 4 + 3]) continue;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = ((y + oy) * S + x + ox) * 4;
      if (p.d[j + 3] && p.d[j] + p.d[j + 1] + p.d[j + 2] > 110) { rim.push(x, y); break; }
    }
  }
  for (let i = 0; i < rim.length; i += 2) put(p, rim[i], rim[i + 1], EDGE);
  return p;
}
const turned = (pt, ang, wide, cx, cy) => { const dx = (pt[0] - cx) * wide, dy = pt[1] - cy; return [150 + dx * Math.cos(ang) - dy * Math.sin(ang), 150 + dx * Math.sin(ang) + dy * Math.cos(ang)]; };
function glider(src, ax, ay, o) {
  const b = burnPicture(src, o.burnt, o.side, o.pilot), p = turn(b.p, o.ang, o.wide, MID[0], MID[1]);
  const px = 150 - (MID[0] - ax), py = 150 - (MID[1] - ay), f = finish(p, px, py);
  f.embers = b.embers.map((e) => { const t = turned(e, o.ang, o.wide, MID[0], MID[1]); return [Math.round(t[0] - px), Math.round(t[1] - py)]; });
  return f;
}
function crumple(src, k, side) {
  const b = burnPicture(src, 0.9, side, false).p, p = dotsOf(src.w, src.h), a = 0.5 * k, co = Math.cos(a), si = Math.sin(a), low = 1 - 0.38 * k, drop = (170 - HUB[1]) * (1 - low);
  const wing = dotsOf(src.w, src.h), rest = dotsOf(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    if (!solid(b, x, y)) continue;
    const i = (y * src.w + x) * 4, to = y < 90 && inside(WING, x, y) ? wing : rest;
    to.d[i] = b.d[i]; to.d[i + 1] = b.d[i + 1]; to.d[i + 2] = b.d[i + 2]; to.d[i + 3] = 255;
  }
  const take = (from, x, y, sx, sy) => { if (solid(from, sx, sy)) { const i = (sy * from.w + sx) * 4; put(p, x, y, [from.d[i], from.d[i + 1], from.d[i + 2], 255]); } };
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    take(rest, x, y, x + Math.round((y - 140) * 0.25 * k), Math.round(170 - (170 - y) / low));
    const dx = x - HUB[0], dy = y - HUB[1] - drop;
    take(wing, x, y, Math.round(HUB[0] + dx * co + dy * si), Math.round(HUB[1] - dx * si + dy * co));
  }
  return p;
}

const SMOKE = [['#1b1616', '#2c2523', '#3f3633'], ['#2c2523', '#3d3431', '#524743'], ['#3d3532', '#514742', '#685c55']];
function noise(x, y, k, seed) {
  const X = Math.floor(x / k), Y = Math.floor(y / k), u = x / k - X, v = y / k - Y, at = (i, j) => hash(X + i + seed * 17, Y + j);
  return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v);
}
function puff(r, shape, tones, torn) {
  const S = r * 2 + 10, p = dotsOf(S, S), c = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - c) / (r * 1.15), dy = (y - c) / (r * 0.85), rough = (noise(x, y, 6, shape) - 0.5) * 1.5 + (noise(x, y, 3, shape + 9) - 0.5) * 0.7;
    const deep = 1 - Math.hypot(dx - dy * 0.35, dy + dx * 0.2) + rough, grain = hash((x >> 1) + shape * 31, y >> 1);
    if (deep < 0.12 + grain * 0.22 || noise(x, y, 4, shape + 5) < torn) continue;
    const up = -dy + (noise(x, y, 5, shape + 13) - 0.5) * 1.6 + (grain - 0.5) * 0.4;
    put(p, x, y, rgb(tones[up > 0.45 ? 2 : up > -0.25 ? 1 : 0]));
  }
  return finish(p, c, c);
}
function dirt(r, shape, tones, thin) {
  const W = r * 2 + 8, H = r + 12, p = dotsOf(W, H), foot = H - 6;
  for (let x = 0; x < W; x++) {
    const t = (x - W / 2) / (W / 2), tall = Math.round(r * Math.max(0, 1 - t * t) * (0.25 + 0.75 * hash(x >> 2, shape * 7) + 0.3 * hash(x >> 1, shape + 2)));
    const under = Math.round(5 * hash(x >> 2, shape + 51) * Math.abs(t));
    for (let y = under; y <= tall; y++) {
      const k = tall ? y / tall : 1;
      if (hash((x >> 1) + shape * 31, (y >> 1) + 5) < thin + k * k * 0.4 + t * t * 0.3 || (k > 0.65 && (x + y) & 1)) continue;
      put(p, x, foot - y, rgb(tones[k > 0.55 ? 2 : k > 0.22 ? 1 : 0]));
    }
  }
  for (let i = 0; i < r; i++) {   // loose grit above it
    const x = Math.round(hash(i, shape + 21) * (W - 4)) + 1, y = foot - Math.round(hash(i, shape + 33) * (r + 3));
    if (hash(i, shape + 41) > thin) { put(p, x, y, rgb(tones[0])); put(p, x + 1, y, rgb(tones[1])); }
  }
  return finish(p, W >> 1, foot);
}
function flame(shape) {
  const p = dotsOf(14, 22), tall = [18, 14, 20][shape], lean = [3, -2, 1][shape];
  for (let y = 0; y < tall; y++) {
    const k = y / tall, mid = 7 + Math.round(lean * k * k), half = Math.round(5 * (1 - k) * (0.6 + 0.8 * hash(y >> 1, shape + 3)));
    for (let x = -half; x <= half; x++) {
      const edge = half ? Math.abs(x) / (half + 0.5) : 1;
      put(p, mid + x, 20 - y, rgb(k < 0.35 && edge < 0.45 ? '#ffe79a' : k < 0.65 && edge < 0.75 ? '#ff9a2e' : '#e8501c'));
    }
  }
  return finish(p, 7, 19);
}
function scrap(color, phase) {
  const p = dotsOf(12, 10), w = [8, 6, 3, 6][phase], rim = [2, 3, 4, 3][phase];
  for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) {
    if ((x === 0 || x === w - 1) && hash(x + phase, y) < 0.45) continue;
    put(p, 6 - (w >> 1) + x, rim + y - (phase === 1 ? x >> 2 : phase === 3 ? -(x >> 2) : 0), y === 4 ? EDGE : rgb(color));
  }
  return finish(p, 6, 5);
}
function stick(k) {
  const p = dotsOf(22, 22), a = k * Math.PI / 8;
  rod(p, [Math.round(11 - Math.cos(a) * 8), Math.round(11 - Math.sin(a) * 8), Math.round(11 + Math.cos(a) * 8), Math.round(11 + Math.sin(a) * 8)]);
  return finish(p, 11, 11);
}

const RAD = Math.PI / 180, STEP_A = 8, STEP_B = 5, BURN_C = [0.56, 0.66, 0.76, 0.86], WIDE = [1, 0.74, 0.46], ROLL = 8;
const pics = new Map(), dustSets = new Map();
let bits = null, source = null;
function smallBits() {
  if (bits) return bits;
  bits = { smoke: [], flame: [0, 1, 2].map(flame), scrap: [], stick: [] };
  for (let age = 0; age < 4; age++) bits.smoke.push([0, 1, 2].map((s) => puff([7, 10, 13, 16][age], s + 1, SMOKE[Math.min(2, age >> 1) + (age === 3 ? 1 : 0)] || SMOKE[2], [0, 0.2, 0.36, 0.5][age])));
  for (const col of ['#a5302f', '#7d2a2c']) bits.scrap.push([0, 1, 2, 3].map((ph) => scrap(col, ph)));
  for (let k = 0; k < 8; k++) bits.stick.push(stick(k));
  return bits;
}
function dustBits(color) {
  let d = dustSets.get(color);
  if (!d) {
    const [r, g, b] = rgb(color), hex = (k) => '#' + [r, g, b].map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('');
    d = [0, 1, 2, 3].map((age) => [0, 1, 2].map((s) => dirt([12, 17, 21, 24][age], s + 5, [hex(0.34), hex(0.45), hex(0.58)], [0.1, 0.22, 0.42, 0.62][age])));
    dustSets.set(color, d);
  }
  return d;
}
function sourceOf(it) {
  if (source) return source;
  const c = canvasOf(it.cw, it.ch), g = c.getContext('2d');
  g.drawImage(it.img, FALL.base * it.cw, 0, it.cw, it.ch, 0, 0, it.cw, it.ch);
  source = { src: { w: it.cw, h: it.ch, d: g.getImageData(0, 0, it.cw, it.ch).data }, ax: it.ax, ay: it.ay };
  return source;
}
export function take(name, picture) { if (!pics.has(name)) pics.set(name, picture); }
function picture(it, kind, i, side) {
  const key = kind + i + '-' + side;
  let f = pics.get(key);
  if (f) return f;
  const s = sourceOf(it);
  if (kind === 'a') { const k = i / (STEP_A - 1); f = glider(s.src, s.ax, s.ay, { burnt: mix(0.08, 0.34, k), side: side, pilot: true, ang: -mix(0, 12, k) * RAD, wide: 1 }); }
  else if (kind === 'b') { const k = i / (STEP_B - 1); f = glider(s.src, s.ax, s.ay, { burnt: mix(0.37, 0.52, k), side: side, pilot: i < 3, ang: -mix(15, 30, k) * RAD, wide: 1 }); }
  else if (kind === 'c') f = glider(s.src, s.ax, s.ay, { burnt: BURN_C[Math.floor(i / 3)], side: side, pilot: false, ang: -[34, 30, 26][i % 3] * RAD, wide: WIDE[i % 3] });
  else if (kind === 'fold') { const p = turn(crumple(s.src, (i + 1) / 3, side), 0, 1, MID[0], MID[1]); f = finish(p, 150 - (MID[0] - s.ax), 150 - (MID[1] - s.ay)); }
  else if (kind === 'roll') { const p = turn(crumple(s.src, 1, side), i * Math.PI * 2 / ROLL, 1, MID[0], 138); f = finish(p, 150 - (MID[0] - s.ax), 150 - (138 - s.ay)); }
  else { const only = dotsOf(s.src.w, s.src.h); for (let y = 112; y < 174; y++) for (let x = 70; x < 194; x++) if (inside(RIDER, x, y) && solid(s.src, x, y)) { const n = (y * s.src.w + x) * 4; put(only, x, y, [s.src.d[n], s.src.d[n + 1], s.src.d[n + 2], 255]); }
    f = finish(turn(only, i * 34 * RAD, 1, 126, 143), 150, 150); }
  pics.set(key, f);
  return f;
}
const LIST = [['a', STEP_A], ['b', STEP_B], ['c', 12], ['fold', 3], ['roll', ROLL], ['man', 3]];
export const PICTURES = LIST.reduce((n, l) => n + l[1], 0) * 2;
const names = () => { const out = []; for (let side = 0; side < 2; side++) for (const [kind, n] of LIST) for (let i = 0; i < n; i++) out.push([kind, i, side]); return out; };
export function bakeAll(it, post) { for (const [kind, i, side] of names()) post(kind + i + '-' + side, picture(it, kind, i, side)); }

export function begin(q, groundY, id) {
  const r = (n) => hash((id || q.seed || 0) + 1, n);
  q.fall = { x0: q.x, y0: q.y, ground: groundY, gy: Math.max(q.y + 20, groundY - 81 * q.sc), side: r(1) < 0.5 ? 0 : 1, way: r(2) < 0.5 ? 1 : -1, air: FALL.air * (0.9 + 0.2 * r(3)),
    turns: 1.25 + 0.5 * r(4), ride: FALL.ride + 0.08 * r(5), trail: [], tick: 0, hit: 0, slide: 0, u: 0, run: 0, log: [] };
}
const spinAt = (F, u) => unit((u - FALL.dive) / (F.air - FALL.dive));
function path(q, u) {
  const F = q.fall, k = unit(u / F.air), s = spinAt(F, u);
  return { x: F.x0 + F.way * Math.sin(s * F.turns * Math.PI * 2) * 52 * q.sc * (1 - 0.3 * s) - 26 * q.sc * unit(u / FALL.dive) * (1 - s), y: mix(F.y0, F.gy, 0.14 * k + 0.86 * k * k) };
}
function runAt(F, at) {
  const L = F.log;
  let i = L.length - 1;
  while (i > 0 && L[i][0] > at) i--;
  if (i < 0) return F.run;
  if (i === L.length - 1 || at <= L[i][0]) return L[i][1];
  return mix(L[i][1], L[i + 1][1], (at - L[i][0]) / (L[i + 1][0] - L[i][0]));
}
export function step(q, dt, vx, u, gvx = vx) {
  const F = q.fall;
  F.u = u;
  for (const p of F.trail) { p.t += dt; p.x += (p.vx + vx * 0.55) * dt; p.y += p.vy * dt; }
  F.trail = F.trail.filter((p) => p.t < p.life);
  if (u < 0) return;
  if (dt > 0) { F.run += gvx * dt; F.log.push([u, F.run]); }
  const smoke = (x, y, big, life) => { if (F.trail.length < 60) F.trail.push({ x: x, y: y, vx: (hash(F.tick, 1) - 0.4) * 30, vy: -22 - 20 * hash(F.tick, 2), t: 0, life: life, shape: F.tick % 3, big: big, dust: false }); };
  if (!F.hit) {
    const at = path(q, Math.min(u, F.air));
    q.x = at.x + F.slide; q.y = at.y; F.slide += vx * 0.18 * dt;
    F.tick += 1;
    if (F.tick % 2 === 0) smoke(q.x + (F.side ? -46 : 42) * q.sc * (1 - spinAt(F, u)) + (hash(F.tick, 3) - 0.5) * 14, q.y - 44 * q.sc, u > FALL.fire ? 1 : 0, 0.75 + 0.3 * hash(F.tick, 4));
    if (u >= F.air) {
      F.hit = u; F.x1 = q.x; F.y1 = q.y;
      for (let i = 0; i < 9; i++) F.trail.push({ x: F.x1 + (hash(i, 7) - 0.5) * 200 * q.sc, y: F.ground + 5 - hash(i, 8) * 14, vx: (hash(i, 9) - 0.5) * 170, vy: -3 - 20 * hash(i, 10), t: -0.02 * (i % 4), life: 0.55 + 0.4 * hash(i, 11), shape: i % 3, big: i % 3 ? 0 : 1, dust: true });
    }
  } else {
    const h = u - F.hit, roll = unit((h - FALL.fold) / FALL.roll);
    q.x += (gvx + 150 * (1 - unit(h / (FALL.fold + FALL.roll + 0.2)))) * dt;
    q.y = F.y1 + 10 * q.sc * unit(h / FALL.fold) - Math.sin(Math.PI * roll) * 8 * q.sc;
    F.tick += 1;
    if (F.tick % 7 === 0 && h < 0.9) smoke(q.x + (hash(F.tick, 5) - 0.5) * 70 * q.sc, q.y + 10 * q.sc, h > 0.4 ? 0 : 1, 0.7);
  }
}
function pop(ctx, x, y, k) {
  const r = Math.round(6 + 20 * k);
  ctx.fillStyle = k < 0.5 ? '#fff6d0' : '#ff9a2e';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.3, len = r * (i % 2 ? 0.6 : 1);
    for (let d = Math.round(r * k * 0.5); d < len; d += 2) ctx.fillRect(Math.round(x + Math.cos(a) * d) - 1, Math.round(y + Math.sin(a) * d) - 1, d < len * 0.55 ? 3 : 2, d < len * 0.55 ? 3 : 2);
  }
  if (k < 0.5) ctx.fillRect(Math.round(x) - 4, Math.round(y) - 4, 8, 8);
}
function stamp(ctx, f, x, y, sc, mirror) {
  if (mirror) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(f.c, f.ox * sc, f.oy * sc, f.c.width * sc, f.c.height * sc); ctx.restore(); }
  else ctx.drawImage(f.c, Math.round(x + f.ox * sc), Math.round(y + f.oy * sc), f.c.width * sc, f.c.height * sc);
}
export function draw(ctx, q, dustColor) {
  const F = q.fall;
  if (!F) return;
  const B = smallBits(), dust = dustBits(dustColor), u = F.u, sc = q.sc, base = ctx.globalAlpha, was = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const cloud = (p) => {
    if (p.t < 0) return;
    const k = p.t / p.life, age = Math.min(3, Math.floor(k * 3.4) + p.big);
    ctx.globalAlpha = base * (k > 0.75 ? 0.6 : 0.95);
    stamp(ctx, (p.dust ? dust : B.smoke)[age][p.shape], p.x, p.y, sc, false);
  };
  for (const p of F.trail) if (!p.dust) cloud(p);
  ctx.globalAlpha = base;
  const gone = u - F.ride;
  if (gone > 0 && gone < 0.5) {
    const at = path(q, F.ride), man = picture(q.it, 'man', Math.min(2, Math.floor(gone / 0.13)), F.side);
    ctx.globalAlpha = base * (gone < 0.2 ? 1 : 1 - (gone - 0.2) / 0.3);
    stamp(ctx, man, at.x + F.slide + (26 + 110 * gone) * sc, at.y + (44 - 50 * gone + 300 * gone * gone) * sc, sc, false);
    ctx.globalAlpha = base;
  }
  let f, mirror = false;
  if (!F.hit) {
    if (u < FALL.fire) f = picture(q.it, 'a', Math.min(STEP_A - 1, Math.max(0, Math.floor(u / FALL.fire * STEP_A))), F.side);
    else if (u < FALL.dive) f = picture(q.it, 'b', Math.min(STEP_B - 1, Math.floor((u - FALL.fire) / (FALL.dive - FALL.fire) * STEP_B)), F.side);
    else {
      const k = spinAt(F, u), c = Math.cos(k * F.turns * Math.PI * 2), a = Math.abs(c);
      f = picture(q.it, 'c', Math.min(3, Math.floor(k * 4)) * 3 + (a > 0.8 ? 0 : a > 0.5 ? 1 : 2), F.side);
      mirror = c < 0;
    }
  }
  let lift = 0;
  if (F.hit) {
    const h = u - F.hit;
    if (h < FALL.fold) f = picture(q.it, 'fold', Math.min(2, Math.floor(h / FALL.fold * 3)), F.side);
    else if (h < FALL.fold + FALL.roll) {   // the wreck turns once over; it is lifted by as much as it reaches down
      const n = Math.floor((h - FALL.fold) / FALL.roll * ROLL) % ROLL, a = n * Math.PI * 2 / ROLL;
      f = picture(q.it, 'roll', n, F.side);
      lift = Math.max(0, Math.abs(Math.sin(a)) * 80 + Math.abs(Math.cos(a)) * 32 - 32) * sc;
    } else f = picture(q.it, 'fold', 2, F.side);
  }
  const left = (q.len - q.t) / 0.35;
  ctx.globalAlpha = base * unit(left);
  stamp(ctx, f, q.x, q.y - lift, sc, mirror);
  if (f.embers) {
    const tick = Math.floor(u / 0.06), n = Math.min(5, f.embers.length);
    for (let i = 0; i < n; i++) {
      const e = f.embers[Math.floor(hash(i, tick >> 2) * f.embers.length)];
      stamp(ctx, B.flame[(tick + i) % 3], q.x + (mirror ? -e[0] : e[0]) * sc, q.y + (e[1] + 2) * sc, sc, false);
    }
  } else if (F.hit && u - F.hit < 0.9) {
    const tick = Math.floor(u / 0.07);
    for (let i = 0; i < 3; i++) stamp(ctx, B.flame[(tick + i) % 3], q.x + (i - 1) * 34 * sc + (hash(i, F.side) - 0.5) * 12, q.y + (34 + 8 * (i % 2)) * sc, sc, false);
  }
  ctx.globalAlpha = base * unit(left);
  for (const [from, x, y, n, up] of [[0.04, F.x0 + (F.side ? -40 : 48) * sc, F.y0 - 40 * sc, 7, 90], [F.hit || 99, F.x1, F.y1 === undefined ? 0 : F.y1 + 20 * sc, 10, 210]]) {
    const t = u - from;
    if (t <= 0 || t > 1.1) continue;
    for (let i = 0; i < n; i++) {
      const vx = (hash(i, n) - 0.35) * 170, vy = up * (0.3 + 0.7 * hash(i + 3, n)), cloth = i % 3 !== 2;
      const g = cloth ? 150 : 430, fy = y - vy * t + g * t * t, ground = F.ground - 3 * sc;
      const down = (vy + Math.sqrt(Math.max(0, vy * vy - 4 * g * (y - ground)))) / (2 * g), k = Math.min(t, down);
      const px = x + vx * Math.min(k, 0.8) + (cloth ? Math.sin(k * 11 + i) * 7 : 0) + (t > down ? F.run - runAt(F, from + down) : 0), py = Math.min(fy, ground);
      stamp(ctx, cloth ? B.scrap[i & 1][Math.floor(t * 12 + i) % 4] : B.stick[(Math.floor(t * 14) + i * 3) % 8], px, py, sc, false);
    }
  }
  if (u >= 0 && u < 0.16) pop(ctx, F.x0 + (F.side ? -44 : 52) * sc, F.y0 - 42 * sc, u / 0.16);
  for (const p of F.trail) if (p.dust) cloud(p);
  ctx.globalAlpha = base;
  ctx.imageSmoothingEnabled = was;
}
