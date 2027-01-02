
import { loadPic, loadData } from './load.js?v=0.21';

export const SMALL = { on: false, set: {}, guns: {} };   // guns: which gun pictures exist (assets/small-guns.json)
const K = 0.5;                       // art px -> screen units
const GUN_LAYERS = { back: 1, front: 1 };   // the arms and the gun: turned past the drawn angles and pushed back by recoil
const FOLDERS = { aparine: 'aparine', hordea: 'hordea', ignea: 'ignea', puncta: 'puncta', puncta_hero: 'puncta', natans: 'natans' };

const DYES = { whites: '#fff', reds: '#ff3b2f' };
function dyed(p, dye, e) {
  const had = p.dyed[dye].get(e);
  if (had) return had;
  const key = [e.sheet, e.x, e.y, e.w, e.h].join('|');
  if (!p[dye][key]) {
    const c = document.createElement('canvas'); c.width = e.w; c.height = e.h;
    const g = c.getContext('2d'); g.drawImage(p.sheets[e.sheet], e.x, e.y, e.w, e.h, 0, 0, e.w, e.h);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = DYES[dye]; g.fillRect(0, 0, e.w, e.h);
    p[dye][key] = c;
  }
  const out = Object.assign({}, e, { sheet: key, x: 0, y: 0 });
  p.dyed[dye].set(e, out);
  return out;
}

async function loadOne(base, folder, name, v) {
  const dir = base + folder + '/';
  const data = await loadData(dir + name + '.json' + v);
  if (!data || data.format !== 'seedtrain-layered-v2') return null;
  const sheets = {};
  const rel = await loadData(dir + 'reload.json' + v);
  const names = Object.keys(data.sheets).concat(rel ? Object.keys(rel.sheets) : []);
  const got = await Promise.all(names.map(function (n) { return loadPic(dir + n + v); }));
  for (let i = 0; i < names.length; i++) {
    if (!got[i]) return null;   // a missing sheet: this person keeps the old pictures
    sheets[names[i]] = got[i];
  }
  const degs = Object.keys(data.angles).map(Number).sort(function (a, b) { return a - b; });
  return { data: data, reload: rel, sheets: sheets, asked: {}, meta: {}, whites: {}, reds: {}, dyed: { whites: new WeakMap(), reds: new WeakMap() }, min: degs[0], max: degs[degs.length - 1], step: data.angle.step };
}

export async function loadSmall(base, v) {
  SMALL.on = false; SMALL.set = {};
  SMALL.guns = (await loadData(base.replace(/\/$/, '') + '-guns.json' + (v || ''))) || {};
  const folders = Object.keys(FOLDERS);
  const got = await Promise.all(folders.map(function (f) { return loadOne(base, f, FOLDERS[f], v || ''); }));   // all at once: over the internet one after another is slow
  folders.forEach(function (folder, i) { if (got[i]) { SMALL.set[folder] = got[i]; SMALL.on = true; } });
  if (SMALL.set.puncta) SMALL.set.puncta_long = lendWalk(SMALL.set.puncta, SMALL.set.puncta_hero);
}

export function hasArt(folder, kind, file) {
  const F = SMALL.guns[folder];
  return !!(F && F[kind] && F[kind].indexOf(file) >= 0);
}
export function loadGunArt(base, folder, p, look, kind, file, v, fallback) {
  if (!p || !p.data.guns[look] || !hasArt(folder, kind, file)) return Promise.resolve(null);
  const id = kind + '/' + file;
  return p.asked[id] || (p.asked[id] = readGunArt(base + folder + '/', p, look, look + ':' + file, id, v, fallback).catch(function () { return null; }));
}
function onSheet(j, sheet) {
  if (!j || typeof j !== 'object') return;
  if (typeof j.sheet === 'string') { j.sheet = sheet; return; }
  for (const x of Object.values(j)) onSheet(x, sheet);
}
async function readGunArt(dir, p, look, key, id, v, fallback) {
  const j = await loadData(dir + id + '.json' + v);
  const guns = j && (j.guns || (j.angles ? { one: { angles: j.angles } } : null));
  if (!guns) return null;
  const names = Object.keys(guns), main = names.find(function (n) { return !/_empty$/.test(n); });
  if (!main) return null;
  for (const n of names) for (let d = p.min; d <= p.max; d += p.step) {   // every drawn angle, or the gun stays as it was
    const a = guns[n].angles && guns[n].angles[String(d)];
    if (!a || !a.muzzle) return null;
  }
  const sheet = id + '.png', rid = id + '.reload';
  const rel = j.reload ? await loadData(dir + rid + '.json' + v) : null;   // the gun json says whether it has reload arms of its own
  const got = await Promise.all([loadPic(dir + sheet + v), rel ? loadPic(dir + rid + '.png' + v) : null]);
  if (!got[0]) return null;
  p.sheets[sheet] = got[0];
  const empty = names.find(function (n) { return n !== main && /_empty$/.test(n); });
  for (const n of [main, empty]) {
    if (!n) continue;
    const k = n === main ? key : key + '_empty', angles = guns[n].angles;
    onSheet(angles, sheet);
    p.data.guns[k] = { angles: angles };
    const steps = rel && got[1] && rel.guns && (rel.guns[n] || rel.guns[main]);
    if (steps) {
      onSheet(steps, rid + '.png');
      p.sheets[rid + '.png'] = got[1];
      p.reload = p.reload ? p.reload : { guns: {} };
      p.reload.guns[k] = steps;
      p.meta[k] = { angle: rel.angle, gaze: rel.gaze, at: rel.at };
    } else {
      const from = p.data.guns[fallback] ? fallback : look;
      if (p.reload && p.reload.guns[from]) { p.reload.guns[k] = p.reload.guns[from]; p.meta[k] = p.meta[from]; }
    }
  }
  return key;
}
function reloadMeta(p, gun) { return (p.meta && p.meta[gun]) || p.reload; }

export function lendWalk(p, from) {
  const poses = Object.assign({}, p.data.poses), sheets = Object.assign({}, p.sheets);
  for (const k of ['walk_fwd', 'walk_back']) {
    const P = from && from.data.poses[k]; if (!P) continue;
    poses[k] = Object.assign({}, P, { frames: P.frames.map(function (f) {
      const sheet = 'walk ' + f.legs.sheet; sheets[sheet] = from.sheets[f.legs.sheet];
      return Object.assign({}, f, { sway: f.sway - f.sway % 2, legs: Object.assign({}, f.legs, { sheet: sheet }) });
    }) });
  }
  const reload = p.reload && Object.assign({}, p.reload, { guns: Object.assign({}, p.reload.guns) });
  return Object.assign({}, p, { data: Object.assign({}, p.data, { poses: poses, guns: Object.assign({}, p.data.guns) }), reload: reload, sheets: sheets, asked: {}, meta: Object.assign({}, p.meta), whites: {}, reds: {}, dyed: { whites: new WeakMap(), reds: new WeakMap() } });
}

export function drivenSet(id, gun) {
  if (id !== 'puncta') return person(id);
  const p = person('puncta_hero');
  return hasGun(p, gun) ? p : person('puncta_long');
}

export function person(folder) { return SMALL.set[folder] || null; }
export function hasGun(p, gun) { return !!(p && p.data.guns[gun]); }

export function pick(p, deg) {
  const c = Math.max(p.min, Math.min(p.max, deg));
  const a = Math.round(c / p.step) * p.step;
  return { a: a, ex: deg - a };
}

function frameRec(p, pose, frame) {
  const P = p.data.poses[pose] || p.data.poses.stand;
  return P.frames[frame % P.frames.length];
}

export function geo(p, gun) {
  const fr = frameRec(p, 'stand', 0), dy = fr.upper_dy || 0, s = [], m = [];
  for (let d = p.min; d <= p.max; d += p.step) {
    const sh = p.data.angles[String(d)].shoulder, mz = p.data.guns[gun].angles[String(d)].muzzle;
    s.push([sh[0] * K, (sh[1] + dy) * K]); m.push([mz[0] * K, (mz[1] + dy) * K]);
  }
  return { min: p.min, step: p.step, s: s, m: m };
}

export function upperDy(p, pose, frame) { return (frameRec(p, pose, frame).upper_dy || 0) * K; }
export function frames(p, pose) { return p.data.poses[pose] ? p.data.poses[pose].frames.length : 0; }
const OLDER = { fire: 'brace', breathe: 'stand' };
export function poseFor(p, kind, t) {
  const P = p && p.data.poses[kind];
  if (!P) return { pose: OLDER[kind] || kind, frame: 0 };
  return { pose: kind, frame: P.ms ? Math.floor(t * 1000 / P.ms) % P.frames.length : 0 };
}

const WALK_STRIDE = 18.5 * K;
const stride = (P) => WALK_STRIDE * 8 / P.frames.length;   // per drawn frame: a 16 frame walk has a frame between every two
export function walkFrame(p, pose, dist) {
  const P = p.data.poses[pose]; if (!P) return 0;
  return Math.floor(dist / stride(P)) % P.frames.length;
}

const GAZE = ['up', 'half', 'aim'];
export function gazeStep(p, st, now, want) {
  const step = ((p.data.gaze && p.data.gaze.step_ms) || 50) / 1000, to = want ? 2 : 0;
  if (st.v == null || now < st.t) { st.v = 0; st.t = now; }
  if (st.v === to) st.t = now;
  else while (st.v !== to && now - st.t >= step) { st.v += st.v < to ? 1 : -1; st.t += step; }
  return GAZE[st.v];
}

export function reloadFrame(p, t, total, gun) {
  const R = reloadMeta(p, gun), at = R && R.at;   // where each step starts, as a share of the reload (uneven steps); none = 4 even frames
  if (!at) return Math.max(0, Math.min(3, Math.floor(t / total * 4)));
  let i = 0; while (i < at.length - 1 && t / total >= at[i + 1]) i++;
  return i;
}
const BLEND_S = 0.1, BLEND_MAX = 40;   // the arms swing from the aim to the reload picture and back over this long (s, degrees at most)
const GLIDE = 130;   // art px a second: how fast the body takes up the height of a new pose

export function glide(p, st, pose, frame, now, dist) {
  const a = frameRec(p, pose, frame), walking = dist != null && pose.indexOf('walk') === 0;
  const b = walking ? frameRec(p, pose, frame + 1) : a, f = walking ? dist / stride(p.data.poses[pose]) % 1 : 0;
  const want = {};
  for (const k of ['upper_dy', 'hip_dy', 'bend']) want[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * f;
  const dt = now - st.t, fresh = !(dt >= 0 && dt < 0.25);
  for (const k in want) {
    const most = (k === 'bend' ? GLIDE / 5 : GLIDE) * dt;
    st[k] = fresh ? want[k] : st[k] + Math.max(-most, Math.min(most, want[k] - st[k]));
  }
  st.t = now;
  return { upper: Math.round(st.upper_dy), hip: Math.round(st.hip_dy), lean: Math.round(st.bend * 4) / 4 };
}

const DROP_S = 0.4, DROP_G = 1900;   // the empty magazine or shell falls and is gone (art px / s²)
const HIP_UP = 128;   // art px above the feet: where a bow or lean (degrees) folds the figure

function piece(ctx, sheets, e, dy) { ctx.drawImage(sheets[e.sheet], e.x, e.y, e.w, e.h, e.ox, e.oy + dy, e.w, e.h); }

const LOOSE = { tail: 1, strap: 1, lock: 1, locks: 1 };
const HEADY = { head: 1, tail: 1, lock: 1, locks: 1 };   // what goes down with the head when it bows over the sights
function shearAt(y, tan) { return y < -HIP_UP ? Math.round((-HIP_UP - y) * tan) : 0; }
function sheared(ctx, sheets, e, dy, tan) {
  for (let i = 0, j = 1; i < e.h; i = j) {
    const d = shearAt(e.oy + dy + i, tan);
    while (j < e.h && shearAt(e.oy + dy + j, tan) === d) j++;
    ctx.drawImage(sheets[e.sheet], e.x, e.y + i, e.w, j - i, e.ox + d, e.oy + dy + i, e.w, j - i);
  }
}
const KNEE = 56;   // art px above the feet: below this the legs are untouched
function sunkY(y, s) { return y >= -KNEE ? y : y <= -HIP_UP ? y + s : Math.round(-KNEE + (y + KNEE) * (HIP_UP - KNEE - s) / (HIP_UP - KNEE)); }
function sunk(ctx, sheets, e, dy, s) {
  for (let i = 0; i < e.h; i++) {
    const a = sunkY(e.oy + dy + i, s), b = sunkY(e.oy + dy + i + 1, s);
    if (b > a) ctx.drawImage(sheets[e.sheet], e.x, e.y + i, e.w, 1, e.ox, a, e.w, b - a);
  }
}
function waving(ctx, sheets, e, dy, f) {
  const wide = e.w >= e.h, n = wide ? e.w : e.h;
  function off(i) {
    const far = (wide ? n - 1 - i : i) / Math.max(1, n - 1);
    return Math.round(f.amp * Math.pow(far, 1.5) * Math.sin(f.t * f.speed - far * 4));
  }
  for (let i = 0, j = 1; i < n; i = j) {
    const d = off(i);
    while (j < n && off(j) === d) j++;
    if (wide) ctx.drawImage(sheets[e.sheet], e.x + i, e.y, j - i, e.h, e.ox + i, e.oy + dy + d, j - i, e.h);
    else ctx.drawImage(sheets[e.sheet], e.x, e.y + i, e.w, j - i, e.ox + d, e.oy + dy + i, e.w, j - i);
  }
}

function shot(gun, recoil) {
  const rec = (recoil || 0) / K;                                       // art px: 7 at its strongest, 11.2 for the big guns
  const look = gun.split(':')[0];   // an upgrade picture kicks like its gun
  const most = look === 'sniper' || look === 'rifle' ? 2.5 : 10;
  const kick = look === 'lmg' || rec <= 0 ? 0 : Math.min(most, rec <= 7 ? rec * 5 / 7 : 5 + (rec - 7) * 1.2);
  return { rec: rec, kick: kick, give: Math.round(Math.min(4, rec > 0 ? rec * 2 / 7 : 0)) };
}

function ruleArt(p, gun) { const i = gun.indexOf(':'), look = i < 0 ? gun : gun.slice(0, i); return p.data.guns[look] ? look : gun; }
function tipFrom(p, gun, a, rec) {
  const sh = p.data.angles[String(a.a)].shoulder, mz = p.data.guns[gun].angles[String(a.a)].muzzle;
  const aim = a.a * Math.PI / 180, turn = a.ex * Math.PI / 180;
  const x = mz[0] - sh[0] - Math.cos(aim) * rec, y = mz[1] - sh[1] - Math.sin(aim) * rec;
  return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
}
export function muzzleShift(p, gun, deg) {
  const ref = ruleArt(p, gun);
  if (ref === gun) return { x: 0, y: 0 };
  const a = pick(p, deg), own = tipFrom(p, gun, a, 0), rule = tipFrom(p, ref, a, 0);
  return { x: (own[0] - rule[0]) * K, y: (own[1] - rule[1]) * K };
}

export function kickOffset(p, gun, deg, recoil) {
  const s = shot(gun, recoil);
  const still = tipFrom(p, ruleArt(p, gun), pick(p, deg), 0), now = tipFrom(p, gun, pick(p, deg - s.kick), s.rec);
  return { x: (now[0] - s.give - still[0]) * K, y: (now[1] - still[1]) * K };
}

export function muzzleAt(p, o) {
  const data = p.data, pose = data.poses[o.pose] ? o.pose : 'stand';
  const fr = frameRec(p, pose, o.frame || 0);
  const rl = o.reload != null && p.reload && p.reload.guns[o.gun] ? p.reload.guns[o.gun][o.reload] : null;
  const lean = o.lean != null ? o.lean : fr.bend || 0, deg = o.deg - lean, bend = (o.bend || 0) + lean;
  const follow = data.follows.front, upper = follow === 'upper_dy';
  const off = { upper_dy: o.upper != null ? o.upper : fr.upper_dy || 0, hip_dy: o.hip != null ? o.hip : fr.hip_dy || 0 };
  const dy = ((follow && off[follow]) || 0) + (upper && o.lift || 0) + (o.sink || 0);
  const s = shot(o.gun, rl ? 0 : o.recoil), R = rl ? reloadMeta(p, o.gun) : null;
  const at = pick(p, rl ? R.angle : deg), up = rl ? at : pick(p, deg - s.kick);
  const sh = data.angles[String(at.a)].shoulder, shUp = data.angles[String(up.a)].shoulder;
  const blend = rl ? Math.max(0, 1 - (o.dropT == null ? BLEND_S : o.dropT) / BLEND_S, 1 - (o.left == null ? BLEND_S : o.left) / BLEND_S) : 0;
  const swing = blend ? Math.max(-BLEND_MAX, Math.min(BLEND_MAX, deg - R.angle)) * blend : 0;
  const turnDeg = rl ? swing : up.ex, turn = turnDeg * Math.PI / 180, aim = up.a * Math.PI / 180;
  const tan = o.tilt ? Math.tan(o.tilt * Math.PI / 180) : 0;
  const mz = data.guns[o.gun].angles[String(up.a)].muzzle;
  const sx = shUp[0], sy = shUp[1] + dy;
  const vx = mz[0] - sx - Math.cos(aim) * s.rec, vy = mz[1] + dy - sy - Math.sin(aim) * s.rec;
  let x = sx + vx * Math.cos(turn) - vy * Math.sin(turn) + sh[0] - shUp[0] + (tan ? shearAt(sh[1] + dy, tan) : 0) - (upper ? s.give : 0);
  let y = sy + vx * Math.sin(turn) + vy * Math.cos(turn) + sh[1] - shUp[1];
  if (bend && (follow === 'upper_dy' || GUN_LAYERS.front)) {
    const b = bend * Math.PI / 180, rx = x, ry = y + HIP_UP;
    x = rx * Math.cos(b) - ry * Math.sin(b); y = rx * Math.sin(b) + ry * Math.cos(b) - HIP_UP;
  }
  return { x: o.x + (o.face < 0 ? -K : K) * x, y: o.y + K * y, deg: up.a + turnDeg + bend };
}

export const EYE_LINE = { hordea: [34, 34], puncta: [34, 35], ignea: [40, 37], ignea_pistol: [46, 40], natans: [36, 33], aparine: [36, 33] };
export const EYE_LINE_FROM = -4; // only when aiming up by more than this (degrees)
export function eyeRows(w, h, deg, at) {
  const m = Math.tan(deg * Math.PI / 180), rows = [];
  for (let r = 0; r < h; r++) rows.push(Math.max(0, Math.min(w, Math.round(at[0] + (r + 0.5 - at[1]) / m))));
  return rows;
}
function eyesOnTop(ctx, sheets, e, dy, tan, deg, at) {
  const rows = eyeRows(e.w, e.h, deg, at), top = e.oy + dy;
  const left = rows.map((n, r) => e.ox + (tan ? shearAt(top + r, tan) : 0));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0], top);
  rows.forEach((n, r) => { ctx.lineTo(left[r] + n, top + r); ctx.lineTo(left[r] + n, top + r + 1); });
  for (let r = rows.length - 1; r >= 0; r--) { ctx.lineTo(left[r], top + r + 1); ctx.lineTo(left[r], top + r); }
  ctx.closePath();
  ctx.clip();
  if (tan) sheared(ctx, sheets, e, dy, tan); else piece(ctx, sheets, e, dy);
  ctx.restore();
}

export const UNDER = { natans: [48, 40, 62], ignea: [56, 42, 47] };
export const UNDER_FROM = 30;   // only when aiming down at least this much (degrees)
const UNDER_BOX = { x: 0, y: -150, w: 76, h: 75, r: 3, m: 6 };
export function slits(solid, w, h, r, body) {
  const N = w * h, near = (i) => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w < N ? i + w : -1].filter((j) => j >= 0);
  const spread = (src, v) => { let s = src; for (let k = 0; k < r; k++) { const t = s.slice(); for (let i = 0; i < N; i++) if (s[i] !== v && near(i).some((j) => s[j] === v)) t[i] = v; s = t; } return s; };
  const closed = spread(spread(solid, 1), 0);
  const open = new Uint8Array(N), todo = [];
  for (let i = 0; i < N; i++) if (!closed[i] && (i < w || i >= N - w || i % w === 0 || i % w === w - 1)) { open[i] = 1; todo.push(i); }
  while (todo.length) for (const j of near(todo.pop())) if (!closed[j] && !open[j]) { open[j] = 1; todo.push(j); }
  const gap = solid.map((s, i) => (!s && (closed[i] || !open[i]) ? 1 : 0));
  if (!body) return gap;
  const keep = new Uint8Array(N), grow = [];
  const take = (i) => { keep[i] = 1; grow.push(i); };
  for (let i = 0; i < N; i++) if (gap[i] && near(i).some((j) => body[j])) take(i);
  while (grow.length) for (const j of near(grow.pop())) if (gap[j] && !keep[j]) take(j);
  return keep;
}
const made = new Map();   // the same pose is drawn several times a frame (outline, hit flash): worked out once
function underlay(ctx, layers, rgb, key) {
  if (typeof document === 'undefined') return;
  const B = UNDER_BOX, W = B.w + 2 * B.m, H = B.h + 2 * B.m;
  key += ' ' + rgb;
  const had = made.get(key);
  if (had) { ctx.drawImage(had, B.x - B.m, B.y - B.m); return; }
  const pad = document.createElement('canvas'); pad.width = W; pad.height = H;
  const g = pad.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.imageSmoothingEnabled = false;
  g.translate(B.m - B.x, B.m - B.y);
  const covered = () => { const d = g.getImageData(0, 0, W, H).data, s = new Uint8Array(W * H); for (let i = 0; i < s.length; i++) s[i] = d[i * 4 + 3] > 127 ? 1 : 0; return s; };
  layers(g, false); const body = covered();
  layers(g, true); const solid = covered();
  const fill = slits(solid, W, H, B.r, body), img = g.getImageData(0, 0, W, H), a = img.data;
  let on = fill;
  for (let k = 0; k < 2; k++) on = on.map((v, i) => (v || solid[i] && (on[i - 1] || on[i + 1] || on[i - W] || on[i + W]) ? 1 : 0));
  for (let i = 0; i < solid.length; i++) {
    const x = i % W, y = (i - x) / W, show = on[i] && x >= B.m && x < W - B.m && y >= B.m && y < H - B.m;
    a[i * 4] = rgb[0]; a[i * 4 + 1] = rgb[1]; a[i * 4 + 2] = rgb[2]; a[i * 4 + 3] = show ? 255 : 0;
  }
  g.putImageData(img, 0, 0);
  if (made.size >= 200) made.delete(made.keys().next().value);
  made.set(key, pad);
  ctx.drawImage(pad, B.x - B.m, B.y - B.m);
}

const INK = '#150c14';
const INK_BOX = { x: 110, up: 170, down: 30 };   // units round the feet that hold anybody with their gun
const INK_PADS = 12, inkPads = [];   // taken in turn: a canvas whose picture was just handed to the screen is slow to draw on again
let inkTurn = 0, inking = false;
export function inkRound(ctx, x, y, paint) {
  if (inking || typeof document === 'undefined' || !ctx.getTransform) return paint(ctx);
  const m = ctx.getTransform(), xs = [], ys = [];
  for (const cx of [x - INK_BOX.x, x + INK_BOX.x]) for (const cy of [y - INK_BOX.up, y + INK_BOX.down]) {
    xs.push(m.a * cx + m.c * cy + m.e); ys.push(m.b * cx + m.d * cy + m.f);
  }
  const line = Math.max(1, Math.floor(Math.hypot(m.a, m.b) / 2));   // canvas px: one art dot
  const left = Math.floor(Math.min.apply(null, xs)) - line, top = Math.floor(Math.min.apply(null, ys)) - line;
  const w = Math.ceil(Math.max.apply(null, xs)) + line - left, h = Math.ceil(Math.max.apply(null, ys)) + line - top;
  if (!(w > 0 && h > 0)) return paint(ctx);
  inkTurn = (inkTurn + 1) % INK_PADS;
  const pair = inkPads[inkTurn] || (inkPads[inkTurn] = [document.createElement('canvas'), document.createElement('canvas')]);
  const g = pair.map(function (pad) {
    if (pad.width < w) pad.width = w;
    if (pad.height < h) pad.height = h;
    const c = pad.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, pad.width, pad.height);
    return c;
  });
  const person = g[0], ink = g[1];
  person.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top);
  person.imageSmoothingEnabled = ctx.imageSmoothingEnabled;
  let out;
  inking = true;
  try { person.save(); out = paint(person); person.restore(); } finally { inking = false; }
  ink.imageSmoothingEnabled = false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) ink.drawImage(pair[0], 0, 0, w, h, dx * line, dy * line, w, h);
  ink.globalCompositeOperation = 'source-in'; ink.fillStyle = INK; ink.fillRect(0, 0, pair[1].width, pair[1].height);
  ink.globalCompositeOperation = 'source-over'; ink.drawImage(pair[0], 0, 0, w, h, 0, 0, w, h);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pair[1], 0, 0, w, h, left, top, w, h);   // person and line at once: fading them does not show the dark through them
  ctx.restore();
  return out;
}

export function draw(ctx, p, o) { inkRound(ctx, o.x, o.y, function (g) { drawBare(g, p, o); }); }
function drawBare(ctx, p, o) {
  const data = p.data, pose = data.poses[o.pose] ? o.pose : 'stand';
  const fr = frameRec(p, pose, o.frame || 0);
  const rl = o.reload != null && p.reload && p.reload.guns[o.gun] ? p.reload.guns[o.gun][o.reload] : null;
  const lean = o.lean != null ? o.lean : fr.bend || 0, deg = o.deg - lean, bend = (o.bend || 0) + lean;
  const off = { upper_dy: o.upper != null ? o.upper : fr.upper_dy || 0, hip_dy: o.hip != null ? o.hip : fr.hip_dy || 0 };
  const R = rl ? reloadMeta(p, o.gun) : null, at = pick(p, rl ? R.angle : deg);
  const gaze = o.gaze === 'hurt' ? 'hurt' : rl ? (rl.gaze || R.gaze) : (o.gaze || data.poses[pose].gaze);   // the hit face also shows during a reload
  const angle = data.angles[String(at.a)], held = data.guns[o.gun].angles[String(at.a)];
  const sway = String(o.sway == null ? fr.sway : o.sway), looks = data.gaze.layers, dye = o.flash ? 'whites' : o.hurt ? 'reds' : 'sheets', sheets = p[dye];
  const s = shot(o.gun, rl ? 0 : o.recoil), rec = s.rec, give = s.give;
  const up = rl ? at : pick(p, deg - s.kick);                          // the angle of the arms and the gun
  const angleUp = data.angles[String(up.a)], heldUp = data.guns[o.gun].angles[String(up.a)];
  const sh = angle.shoulder, shUp = angleUp.shoulder;
  const blend = rl ? Math.max(0, 1 - (o.dropT == null ? BLEND_S : o.dropT) / BLEND_S, 1 - (o.left == null ? BLEND_S : o.left) / BLEND_S) : 0;
  const swing = blend ? Math.max(-BLEND_MAX, Math.min(BLEND_MAX, deg - R.angle)) * blend : 0;
  const turn = (rl ? swing : up.ex) * Math.PI / 180, aim = up.a * Math.PI / 180;
  const tan = o.tilt ? Math.tan(o.tilt * Math.PI / 180) : 0, nod = o.tilt > 0 ? Math.round(o.tilt / 2) : 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(o.x, o.y);
  ctx.scale(o.face < 0 ? -K : K, K);
  let head = null;
  const layers = (ctx, arms) => { for (const name of data.layers) {   // arms: true = only arms and gun, false = only the body
    let e;
    const arm = !!GUN_LAYERS[name], A = arm ? angleUp : angle, H = arm ? heldUp : held;
    if (arms != null && arm !== arms) continue;
    if (rl && arm) e = rl[name];
    else if (fr[name]) e = fr[name];
    else if (H[name]) { e = H[name]; if (looks.indexOf(name) >= 0) e = e[gaze] || e.up; }
    else if (A[name]) {
      e = A[name];
      if (looks.indexOf(name) >= 0) e = e[gaze] || e.up;   // old pictures have no 'hurt' look: keep the normal head
      if (e && !e.sheet) e = e[sway];
    } else e = data[name] && data[name][sway];
    if (!e) continue;
    if (p.dyed && p.dyed[dye]) e = dyed(p, dye, e);
    const follow = data.follows[name], upper = follow === 'upper_dy';
    const dy = ((follow && off[follow]) || 0) + (upper && o.lift || 0) + (upper && HEADY[name] && nod || 0) + (name !== 'legs' && o.sink || 0);
    const bow = bend && (GUN_LAYERS[name] || follow === 'upper_dy');   // v0.9a: a bow turns everything above the hip
    if (bow) { ctx.save(); ctx.translate(0, -HIP_UP); ctx.rotate(bend * Math.PI / 180); ctx.translate(0, HIP_UP); }
    ctx.save();
    if (upper && give) ctx.translate(-give, 0);
    if (tan && arm) ctx.translate(shearAt(sh[1] + dy, tan), 0);   // the arms ride along with the shoulder, the gun keeps its aim
    if (arm && !rl) ctx.translate(sh[0] - shUp[0], sh[1] - shUp[1]);   // hang the raised arms from the body's shoulder
    if (arm && (turn || rec)) {
      const sx = shUp[0], sy = shUp[1] + dy;
      ctx.translate(sx, sy); ctx.rotate(turn); ctx.translate(-sx - Math.cos(aim) * rec, -sy - Math.sin(aim) * rec);
    }
    const leaning = tan && upper && !arm;
    if (o.flut && LOOSE[name]) { if (leaning) ctx.translate(shearAt(e.oy + dy, tan), 0); waving(ctx, sheets, e, dy, o.flut); }
    else if (leaning) sheared(ctx, sheets, e, dy, tan);
    else if (o.sink && name === 'legs') sunk(ctx, sheets, e, dy, o.sink);
    else piece(ctx, sheets, e, dy);
    ctx.restore();
    if (bow) ctx.restore();
    if (name === 'head') head = { e: e, dy: dy, give: upper ? give : 0, tan: leaning ? tan : 0, bow: bow };
  } };
  if (!rl && deg >= UNDER_FROM && UNDER[data.person]) {
    const key = JSON.stringify([data.person, pose, o.frame, o.gun, Math.round(deg), gaze, sway, Math.round(rec), give, o.lift, o.sink, bend, o.tilt, o.flut, off.upper_dy, off.hip_dy]);
    underlay(ctx, layers, o.flash ? [255, 255, 255] : o.hurt ? [255, 59, 47] : UNDER[data.person], key);
  }
  layers(ctx);
  const raised = rl ? R.angle + swing : deg;   // where the gun really points
  const under = (!rl || swing < 0) && head && raised < EYE_LINE_FROM && (EYE_LINE[data.person + '_' + o.gun.split(':')[0]] || EYE_LINE[data.person]);
  if (under) {
    ctx.save();
    if (head.bow) { ctx.translate(0, -HIP_UP); ctx.rotate(bend * Math.PI / 180); ctx.translate(0, HIP_UP); }
    ctx.translate(-head.give, 0);
    eyesOnTop(ctx, sheets, head.e, head.dy, head.tan, raised, under);
    ctx.restore();
  }
  const out = rl && o.dropT != null && o.dropT < DROP_S ? p.reload.guns[o.gun][0].drop : null;
  if (out) piece(ctx, sheets, p.dyed && p.dyed[dye] ? dyed(p, dye, out) : out, Math.min(Math.max(0, -out.oy - out.h), Math.round(DROP_G / 2 * o.dropT * o.dropT)));
  ctx.restore();
}
