
import { markDots, put } from './dots.js';

export const A = { on: false, it: {}, dmg: null, pieces: {}, fail: [], count: 0, img: {}, gear: {} };   // img: plain pictures (v0.7.6), gear: aimable gear heads

function ver(url) { return url + '?v=' + window.I4DATA.VER_TAG; }
function loadImg(url) {
  return new Promise(function (res) {
    const im = new Image();
    im.onload = function () { res(im); };
    im.onerror = function () { res(null); };
    im.src = ver(url);
  });
}
function loadJson(url) {
  return fetch(ver(url)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
}
const WAIT_MS = 60000;
function withTimeout(p, ms) {
  return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]);
}
function hasAll(o, keys) {
  if (!o) return false;
  for (const k of keys) if (o[k] == null) return false;
  return true;
}
function tint(img, x, w, h, color) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, x, 0, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  return c;
}

function heat(img, x, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, x, 0, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'color'; g.fillStyle = '#ff7a24'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'overlay'; g.fillStyle = 'rgba(255,138,44,0.55)'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(img, x, 0, w, h, 0, 0, w, h);
  return c;
}

const COPY_DOTS = 8e6, copies = [];
let copyDots = 0;
export function frameCopy(it, kind, k) {
  const all = it.copies || (it.copies = { white: new Map(), fire: new Map() });
  let c = all[kind].get(k);
  if (c) return c;
  const x = k * it.cw;
  c = kind === 'fire' ? heat(it.img, x, it.cw, it.ch) : tint(it.img, x, it.cw, it.ch, '#ffffff');
  all[kind].set(k, c); copies.push([all[kind], k, it.cw * it.ch]); copyDots += it.cw * it.ch;
  while (copyDots > COPY_DOTS && copies.length > 1) { const o = copies.shift(); o[0].delete(o[1]); copyDots -= o[2]; }
  return c;
}

function warn(name, why) {
  A.fail.push(name);
  console.warn('[art] ' + name + ': ' + why + ' - using the old drawing for it');
}

async function loadItem(D, kind, name) {
  const base = D.ART.dir + name;
  const r = await Promise.all([withTimeout(loadImg(base + '.png'), WAIT_MS), withTimeout(loadJson(base + '.json'), WAIT_MS)]);
  const img = r[0], meta = r[1];
  if (!img) return warn(name, 'picture did not load');
  if (!hasAll(meta, D.ART.need[kind])) return warn(name, 'json fields missing');
  markDots(D, name, img);
  const it = { img: img, meta: meta, kind: kind };
  if (kind === 'sheet') {
    it.frames = meta.frames; it.cw = meta.cell[0]; it.ch = meta.cell[1]; it.ax = meta.anchor[0]; it.ay = meta.anchor[1]; it.fps = meta.fps; it.d = meta.density || 1;
    if (name.indexOf('enemies/') === 0) { it.white = true; it.fire = true; }   // may flash, may burn
  } else if (kind === 'single') {
    it.w = meta.size[0]; it.h = meta.size[1]; it.ax = meta.anchor[0]; it.ay = meta.anchor[1];
    it.tip = meta.tip || null; it.tail = meta.tail || null;
  } else if (kind === 'arm') {
    it.w = meta.size[0]; it.h = meta.size[1]; it.px = meta.pivot[0]; it.py = meta.pivot[1]; it.mx = meta.muzzle[0]; it.my = meta.muzzle[1];
    it.headX = meta.head_x != null ? meta.head_x : null;
  } else if (kind === 'body') {
    it.cw = meta.cell[0]; it.ch = meta.cell[1]; it.ax = meta.anchor[0]; it.ay = meta.anchor[1]; it.sx = meta.shoulder[0]; it.sy = meta.shoulder[1];
  } else if (kind === 'tailcar') {
    it.w = meta.size[0]; it.h = meta.size[1]; it.deckY = meta.deck_y;
  } else if (kind === 'meta') {   // v0.7.6: a picture with a json that has at least size (train bodies, station parts)
    it.w = meta.size[0]; it.h = meta.size[1];
  } else if (kind === 'pose') {   // v0.7.6: a pose sheet: frames x cell, anchor, a shoulder per frame, named act ranges [start, count]
    it.frames = meta.frames; it.cw = meta.cell[0]; it.ch = meta.cell[1]; it.ax = meta.anchor[0]; it.ay = meta.anchor[1]; it.fps = meta.fps || 12;
    it.shoulder = meta.shoulder; it.acts = meta.acts; it.items = meta.items || null;
    it.white = true;
  }
  A.it[name] = it;
  A.count++;
}

async function loadGearAim(D, id) {
  const base = D.ART.dir + 'gear_aim/' + id;
  const r = await Promise.all([withTimeout(loadImg(base + '_base.png'), WAIT_MS), withTimeout(loadImg(base + '_head.png'), WAIT_MS), withTimeout(loadJson(base + '.json'), WAIT_MS)]);
  if (!r[0] || !r[1]) return warn('gear_aim/' + id, 'picture did not load');
  if (!hasAll(r[2], D.ART.v76.need.gearAim)) return warn('gear_aim/' + id, 'json fields missing');
  const m = r[2];
  markDots(D, 'gear_aim/' + id + '_base', r[0]); markDots(D, 'gear_aim/' + id + '_head', r[1]);
  A.gear[id] = { id: id, base: r[0], head: r[1], bw: m.base[0], bh: m.base[1], hw: m.head[0], hh: m.head[1], mount: m.mount, pivot: m.pivot, muzzle: m.muzzle, aimMin: m.aimMin, aimMax: Math.min(m.aimMax, D.ART.gearAimDown) };
}

export async function loadArt(D, enabled) {
  A.on = false; A.it = {}; A.img = {}; A.gear = {}; A.dmg = null; A.pieces = {}; A.fail = []; A.count = 0;
  if (!enabled) return A;
  const M = D.ART, jobs = [];
  for (const n of M.sheet) jobs.push(loadItem(D, 'sheet', n));
  for (const n of M.single) jobs.push(loadItem(D, 'single', n));
  for (const n of M.arm) jobs.push(loadItem(D, 'arm', n));
  for (const n of M.body) jobs.push(loadItem(D, 'body', n));
  jobs.push(loadItem(D, 'tailcar', M.tailcar));
  const V = M.v76;
  if (V) {
    for (const n of V.meta) jobs.push(loadItem(D, 'meta', n));
    for (const n of V.pose) jobs.push(loadItem(D, 'pose', n));
    for (const n of V.plain) jobs.push(withTimeout(loadImg(M.dir + n + '.png'), WAIT_MS).then(function (im) { if (im) A.img[n] = markDots(D, n, im); else warn(n, 'picture did not load'); }));
    for (const id of V.gearAim) jobs.push(loadGearAim(D, id));
  }
  jobs.push(withTimeout(loadJson(M.dir + M.damage + '.json'), WAIT_MS).then(function (j) { if (j) A.dmg = j; else warn(M.damage, 'json did not load'); }));
  for (const n of M.pieces) {
    jobs.push(withTimeout(loadImg(M.dir + 'tailcar/' + n + '.png'), WAIT_MS).then(function (im) { if (im) A.pieces[n + '.png'] = im; else warn(n, 'picture did not load'); }));
  }
  await Promise.all(jobs);
  A.on = true;
  return A;
}

export function frameOf(it, t, fps) { return Math.floor(t * (fps || it.fps)) % it.frames; }

export function drawSheet(ctx, it, k, x, y, o) {
  const src = it.img, hot = o && o.fire && it.fire ? frameCopy(it, 'fire', k) : null, wh = o && o.flash && it.white ? frameCopy(it, 'white', k) : null;   // v0.7.7.1: the hit flash is white at D.FEEL.hitFlashAlpha laid over the picture, not a solid white copy
  const sc = o && o.scale ? o.scale : 1, fa = window.I4DATA.FEEL.hitFlashAlpha;
  const d = it.d || 1, ax = it.ax / d, ay = it.ay / d, w = it.cw / d, h = it.ch / d;   // a sheet baked at d dots per px
  const px = Math.round(x), py = Math.round(y);
  const was = ctx.globalAlpha, base = was * (o && o.alpha != null ? Math.max(0, Math.min(1, o.alpha)) : 1);
  if (base !== was) ctx.globalAlpha = base;
  if (sc === 1 && !(o && o.flip)) {
    ctx.drawImage(src, k * it.cw, 0, it.cw, it.ch, px - ax, py - ay, w, h);
    if (wh) { ctx.globalAlpha = base * fa; ctx.drawImage(wh, px - ax, py - ay, w, h); ctx.globalAlpha = base; }
    if (hot) { ctx.globalAlpha = base * o.fire; ctx.drawImage(hot, px - ax, py - ay, w, h); ctx.globalAlpha = base; }
    if (base !== was) ctx.globalAlpha = was;
    return;
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale((o.flip ? -1 : 1) * sc, sc);
  ctx.drawImage(src, k * it.cw, 0, it.cw, it.ch, -ax, -ay, w, h);
  if (wh) { ctx.globalAlpha = base * fa; ctx.drawImage(wh, -ax, -ay, w, h); ctx.globalAlpha = base; }
  if (hot) { ctx.globalAlpha = base * o.fire; ctx.drawImage(hot, -ax, -ay, w, h); ctx.globalAlpha = base; }
  ctx.restore();
  if (base !== was) ctx.globalAlpha = was;
}

export function drawSingle(ctx, it, x, y, ang, alpha) {
  const px = Math.round(x), py = Math.round(y);
  if (alpha != null && alpha < 1) ctx.globalAlpha = alpha;
  if (!ang) put(ctx, it.img, px - it.ax, py - it.ay);
  else { ctx.save(); ctx.translate(px, py); ctx.rotate(ang); put(ctx, it.img, -it.ax, -it.ay); ctx.restore(); }
  if (alpha != null && alpha < 1) ctx.globalAlpha = 1;
}

export function drawTip(ctx, it, x, y, ang) {
  const tx = it.tip ? it.tip[0] : it.ax, ty = it.tip ? it.tip[1] : it.ay;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(ang);
  put(ctx, it.img, -tx, -ty);
  ctx.restore();
}

export function drawArm(ctx, arm, sx, sy, ang, cutX) {
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  ctx.rotate(ang);
  if (cutX != null) ctx.drawImage(arm.img, 0, 0, cutX, arm.h, -arm.px, -arm.py, cutX, arm.h);
  else ctx.drawImage(arm.img, -arm.px, -arm.py);
  ctx.restore();
}
