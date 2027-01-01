const BOX = { fuelcan: { box: 'fuelbox', item: 'fuel_can', anchor: [26, 49], at: [25, 13], floor: 37, drop: 24 },
              mine: { box: 'minebox', item: 'mine_one', anchor: [28, 50], at: [26, 24], floor: 37, drop: 13 } };
const LOOSE = { fuelcan: ['fuel_can_loose', 10, 13], mine: ['mine_one_loose', 12, 7] };
const CRATE_LOOK = { fuelcan: { top: [1, -8], mark: [8, 31] }, mine: { top: [1, -13], mark: [4, 32] } };
const CAN = { size: 48, band: 3, lit: 'rgba(255,212,160,0.34)', shade: 'rgba(38,4,22,0.42)' };   // fix-4 (8): the flying can's two tones
const LAMP = { pivot: [5, 20], min: -45, max: 35, lens: { u: 24, v: 0.5, rx: 6, ry: 15 } };
export const GEAR_PARTS = ['fuel_can', 'fuel_can_loose', 'fuelbox_back', 'fuelbox_front', 'mine_one', 'mine_one_loose', 'minebox_back', 'minebox_front',
  'grenade_shell', 'steel_plate_folded', 'marker_base', 'marker_front', 'marker_head', 'marker_head_off',
  'welder_base', 'welder_arm', 'barrier', 'barrier_dented', 'barrier_broken']
  .map(function (n) { return 'gear_parts/' + n; });

const PX = 2;   // flame and explosion blocks snap to this so they read as dot art
function snap(v) { return Math.round(v / PX) * PX; }
function disc(c, x, y, r, col) {   // a blocky disc
  c.fillStyle = col;
  const R = Math.max(PX, snap(r));
  for (let dy = -R; dy < R; dy += PX) { const w = snap(Math.sqrt(Math.max(0, R * R - (dy + PX / 2) * (dy + PX / 2)))); if (w > 0) c.fillRect(snap(x) - w, snap(y) + dy, w * 2, PX); }
}
function noise(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
import { planBoom, drawBoom, prewarm, ride, KINDS } from './fxboom.js';
import { airWave } from './fxstatus.js?v=0.19';
import { drawStream, warmStream } from './fxflame.js?v=0.19';
import './fxfire.js?v=0.19';   // 이그네아의 바닥 불(window.I4FIRE, skillview.js 가 쓴다)
import './fxburn.js?v=0.19';   // 보스 몸에 붙은 불(window.I4BURN, game.js 가 쓴다)
import { dotsOf, widthOf, heightOf, put, putPart } from './dots.js';
import { SHOT_SCALE, ringed, ringedPic, shotStreak } from './shotlook.js?v=0.19';
export function markHalf(rw, rh) { return Math.max(14, Math.min(40, Math.round(Math.max(rw, rh)) + 4)); }

export function createGearFx(h) {
  const D = h.D, A = h.A, cache = new Map();
  prewarm(D.FIELD.groundY);
  warmStream();
  let ctx = null;   // game.js switches its draw target (layers on the 3D path), so it is read again at every draw call
  let booms = [], boomN = 0, clock = 0, flame = null, lampA = 0, rope = null, trails = new Map(), sparkT = 0, armA = 0, welding = false;
  let puffs = [], knocks = [];
  const gustSeen = new WeakMap();   // per horn gust: how far its dust is laid and how many enemies it has reached

  let contacts = [], fenceQuiet = 0, fenceN = 0, weldAt = null;
  function reset() { booms = []; puffs = []; knocks = []; flame = null; lampA = 0; rope = null; trails = new Map(); sparkT = 0; armA = 0; welding = false; contacts = []; fenceQuiet = 0; fenceN = 0; weldAt = null; }
  function img(name) { return A.img['gear_parts/' + name] || null; }
  function look() { const b = h.battle(), L = D.ART.gearLight; return (b && L[b.zone]) || L.home; }

  function variant(pic, kind, col) {
    let m = cache.get(pic);
    if (!m) { m = {}; cache.set(pic, m); }
    const key = kind + col;
    if (m[key]) return m[key];
    const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.dots = dotsOf(pic);
    const x = c.getContext('2d');
    x.drawImage(pic, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    m[key] = c;
    return c;
  }
  function lit(pic) { return variant(pic, 't', look().tint); }
  function rim(pic) { return variant(pic, 'r', look().rim); }
  function drawLit(pic, x, y) {
    if (!pic) return;
    put(ctx, rim(pic), Math.round(x) - 1, Math.round(y) - 1);
    put(ctx, lit(pic), Math.round(x), Math.round(y));
  }

  function drawMount(id, s) {
    const lift = s.lift || 0, deck = Math.round(s.y + lift + D.ART.v76.gearBaseDy), x = Math.round(s.x);
    const steel = function (bx, by, bw, bh) {
      ctx.fillStyle = '#1f1016'; ctx.fillRect(bx - PX, by - PX, bw + PX * 2, bh + PX * 2);
      ctx.fillStyle = '#5e3634'; ctx.fillRect(bx, by, bw, bh);
    };
    steel(x - 26, deck, 52, 4);                                             // the ledge
    steel(x - 22, deck + 6, 4, 6); steel(x + 18, deck + 6, 4, 6);           // its two brackets
    ctx.fillStyle = '#8a5348'; ctx.fillRect(x - 26, deck, 52, PX);
    if (lift <= 0) return;
    const half = id === 'flame' ? 15 : 13;
    steel(x - half, deck - lift, 4, lift); steel(x + half - 4, deck - lift, 4, lift);
    ctx.strokeStyle = '#3c2226'; ctx.lineWidth = 2; ctx.beginPath();       // one cross brace, thin
    ctx.moveTo(x - half + 4, deck - 2); ctx.lineTo(x + half - 4, deck - lift + 6); ctx.stroke();
    steel(x - 20, deck - lift, 40, 4);                                      // top plate under the base
  }

  const DARK = '#1d1a22', FLAME = ['...o....', '..oo....', '..ooo.o.', '.oooooo.', '.ooyyoo.', 'oooyyooo', 'ooyyyyoo', '.oyyyyo.', '..oooo..'];
  const crateArt = {};
  function sheet(w, h, paint) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    paint(function (px, py, pw, ph, col) { x.fillStyle = col; x.fillRect(px, py, pw, ph); });
    return c;
  }
  function crateLook(id) {
    if (crateArt[id]) return crateArt[id];
    let top, mark;
    if (id === 'fuelcan') {
      top = sheet(30, 13, function (r) {   // a drum lid seen from a little above: rolled rim, sunken plate, two painted bands, wear
        const RED = ['#f0907c', '#d8584c', '#bf443e', '#a03638', '#7a2a30', '#561f2a'], BAND = ['#ffcf74', '#f0a03c', '#d8842c', '#b06424', '#864a22', '#5c3220'];
        for (let y = 3; y < 13; y++) for (let x = 0; x < 30; x++) {
          const dx = (x - 14.5) / 15, dy = (y - 7.5) / 5, d = dx * dx + dy * dy; if (d > 1) continue;
          let k;
          if (d > 0.86) { r(x, y, 1, 1, DARK); continue; }
          if (d > 0.62) k = dy < -0.2 ? (dx < 0.35 ? 0 : 1) : dy > 0.35 ? 4 : dx < 0 ? 1 : 3;              // the rolled rim
          else if (d > 0.5) k = dy < 0 ? 5 : 3;                                                              // the groove inside it
          else { const v = dx * 0.7 + dy * 0.9; k = v < -0.32 ? 1 : v < 0.2 ? 2 : 3; if ((x * 7 + y * 13) % 11 === 0) k++; }   // the plate
          r(x, y, 1, 1, (x === 7 || x === 8 || x === 21 || x === 22 ? BAND : RED)[k]);
        }
        r(5, 8, 1, 1, '#4a2a24'); r(17, 9, 3, 1, '#7a2a30'); r(18, 8, 2, 1, '#e8a08c'); r(24, 6, 2, 1, '#4a2a24'); r(24, 7, 1, 1, '#6e4030');   // chips and rust
        r(11, 0, 9, 6, DARK); r(12, 1, 7, 4, '#6d7484'); r(12, 1, 7, 1, '#d5dbe6'); r(12, 2, 2, 2, '#aeb6c4'); r(17, 2, 2, 3, '#464c5c');   // filler cap
        r(14, 2, 1, 3, '#8a92a2'); r(16, 2, 1, 3, '#565d6e'); r(12, 6, 8, 1, '#561f2a');
      });
      mark = sheet(8, 9, function (r) {
        for (let y = 0; y < FLAME.length; y++) for (let x = 0; x < 8; x++) if (FLAME[y][x] !== '.') r(x, y, 1, 1, FLAME[y][x] === 'y' ? '#ffd860' : '#f0742c');
      });
    } else {
      top = sheet(24, 18, function (r) {   // a stack of plate mines: each lid is lit from the upper left, bolts on its edge, the red cap on top
        const M = ['#e4e9f0', '#b6bfcd', '#8b94a5', '#666e80', '#454b5a'];
        for (let n = 2; n >= 0; n--) {
          const y = 6 + n * 4, w = 12 + n * 5, x = 12 - Math.floor(w / 2);
          r(x, y, w, 4, DARK); r(x - 1, y + 1, w + 2, 2, DARK);
          for (let i = 1; i < w - 1; i++) { const t = i / (w - 1); r(x + i, y, 1, 1, M[t < 0.12 ? 2 : t < 0.55 ? 0 : t < 0.8 ? 1 : 2]); r(x + i, y + 1, 1, 1, M[t < 0.4 ? 1 : t < 0.75 ? 2 : 3]); r(x + i, y + 2, 1, 1, M[t < 0.3 ? 3 : 4]); }
          for (let i = 2; i < w - 2; i += 4) if (Math.abs(x + i - 11.5) > 2) { r(x + i, y + 1, 1, 1, DARK); r(x + i, y, 1, 1, '#ffffff'); }   // bolts
          if (n) { r(x + 1, y + 2, 1, 1, '#8a5a3c'); r(x + w - 4, y + 2, 2, 1, '#7a4c36'); }   // rust at the rim
          r(10, y, 4, 3, DARK); r(11, y, 2, 1, '#ff9a80'); r(11, y + 1, 2, 1, '#e5483c'); r(11, y + 2, 2, 1, '#8e2a30');
        }
        r(9, 0, 6, 4, DARK); r(10, 1, 4, 2, '#e5483c'); r(10, 1, 2, 1, '#ff9a80'); r(13, 2, 1, 1, '#8e2a30'); r(10, 3, 4, 3, DARK); r(11, 3, 1, 3, '#d5dbe6'); r(12, 3, 1, 3, '#666e80');   // the arming prong
      });
      mark = sheet(16, 8, function (r) {
        r(0, 0, 16, 8, DARK);
        for (let y = 1; y < 7; y++) for (let x = 1; x < 15; x++) if ((x + y) % 6 < 3) r(x, y, 1, 1, '#f2c530');
      });
    }
    return (crateArt[id] = { top: top, mark: mark });
  }

  function drawBox(q, s) {
    const B = BOX[q.id];
    if (!B) return false;
    const back = img(B.box + '_back'), item = img(B.item), front = img(B.box + '_front');
    if (!back || !item || !front) return false;
    const x = Math.round(s.x) - B.anchor[0], y = Math.round(s.y) - B.anchor[1];
    drawLit(back, x, y);
    const up = q.interval === null ? 1 : Math.max(0, Math.min(1, ((q.frac || 0) - 0.45) / 0.4)), dy = Math.round(B.drop * (1 - up));
    const vis = Math.min(heightOf(item), B.floor - B.at[1] - dy);
    if (vis > 0) putPart(ctx, lit(item), 0, 0, widthOf(item), vis, x + B.at[0], y + B.at[1] + dy);
    put(ctx, lit(front), x, y);
    const C = CRATE_LOOK[q.id], P = crateLook(q.id);
    drawLit(P.top, x + C.top[0], y + C.top[1]);
    ctx.drawImage(lit(P.mark), x + C.mark[0], y + C.mark[1]);
    return true;
  }

  const ARM = { pivotUp: 36, len: 59, pivot: [7, 10], weld: 40 };
  function armTip(s) { const a = armA + (welding ? Math.sin(clock * 34) * 0.025 : 0); return { a: a, x: Math.round(s.x) + Math.cos(a) * ARM.len, y: Math.round(s.y) - ARM.pivotUp + Math.sin(a) * ARM.len }; }
  function drawWelder(s) {
    const base = img('welder_base'), arm = img('welder_arm');
    if (!base || !arm) return;
    const x = Math.round(s.x), y = Math.round(s.y), t = armTip(s);
    drawLit(base, x - 25, y - 30);
    ctx.save(); ctx.translate(x, y - ARM.pivotUp); ctx.rotate(t.a); put(ctx, lit(arm), -ARM.pivot[0], -ARM.pivot[1]); ctx.restore();
  }   // the arc itself is drawn with the other contacts, over every gear (drawContacts)

  function lampFrame(s) { const px0 = Math.round(s.x) - 28, py0 = Math.round(s.y) - 75; return { px0: px0, py0: py0, x: px0 + 21, y: py0 + 20 }; }
  function marked() {   // the beam goes to the newest mark (most time left); an older one keeps only its ring
    const b = h.battle(); if (!b) return null;
    let best = null;
    for (const e of (b.boss ? [b.boss].concat(b.enemies) : b.enemies)) if (!e.dead && e.mark && e.mark.t > 0 && (!best || e.mark.t > best.mark.t)) best = e;
    return best;
  }
  function drawLamp(s) {
    const base = img('marker_base'), head = img(marked() ? 'marker_head' : 'marker_head_off'), front = img('marker_front');
    if (!base || !head || !front) return false;
    const f = lampFrame(s);
    drawLit(base, f.px0, f.py0 + 36);
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(lampA);
    put(ctx, rim(head), -LAMP.pivot[0] - 1, -LAMP.pivot[1] - 1);
    put(ctx, marked() ? head : lit(head), -LAMP.pivot[0], -LAMP.pivot[1]);
    if (marked()) put(ctx, lensLit(head), -LAMP.pivot[0], -LAMP.pivot[1]);
    ctx.restore();
    put(ctx, lit(front), f.px0, f.py0 + 12);
    return true;
  }
  function lensLit(pic) {
    let m = cache.get(pic);
    if (!m) { m = {}; cache.set(pic, m); }
    if (m.lens) return m.lens;
    const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.dots = dotsOf(pic);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(pic, 0, 0);
    const src = x.getImageData(0, 0, c.width, c.height).data, out = x.createImageData(c.width, c.height);
    const cx = LAMP.pivot[0] + LAMP.lens.u, cy = LAMP.pivot[1] + LAMP.lens.v, n = dotsOf(pic);
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] < 200 || Math.abs(src[i] - 250) > 6 || Math.abs(src[i + 1] - 207) > 6 || Math.abs(src[i + 2] - 216) > 6) continue;
      const px = i / 4 % c.width, py = Math.floor(i / 4 / c.width);
      const r = Math.hypot(((px + 0.5) / n - cx) / LAMP.lens.rx, ((py + 0.5) / n - cy) / LAMP.lens.ry);
      out.data.set(r < 0.42 ? [255, 253, 240, 255] : r < 0.8 ? [255, 226, 148, 255] : [226, 146, 74, 255], i);
    }
    x.clearRect(0, 0, c.width, c.height); x.putImageData(out, 0, 0);
    m.lens = c;
    return c;
  }
  function bearing(s, t) { const f = lampFrame(s), c = h.center(t); return Math.atan2(c.y - f.y - h.bob(), c.x - f.x); }
  function headPoint(f, u, v) { const c = Math.cos(lampA), s = Math.sin(lampA); return [f.x + c * u - s * v, f.y + h.bob() + s * u + c * v]; }
  function oval(f, u, v, ru, rv) {
    const out = [];
    for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; out.push(headPoint(f, u + Math.cos(t) * ru, v + Math.sin(t) * rv)); }
    return out;
  }
  function blocks(g, pts) {   // a convex shape filled column by column, so that its edges keep the dot grain
    let x0 = Infinity, x1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
    for (let x = Math.floor(x0 / PX) * PX; x < x1; x += PX) {
      const mid = x + PX / 2; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (a[0] === b[0] || (a[0] - mid) * (b[0] - mid) > 0) continue;
        const y = a[1] + (b[1] - a[1]) * (mid - a[0]) / (b[0] - a[0]);
        lo = Math.min(lo, y); hi = Math.max(hi, y);
      }
      if (hi > lo) g.fillRect(x, snap(lo), PX, snap(hi) - snap(lo));
    }
  }
  let beamPad = null, gearPad = null, peoplePad = null;
  function sized(c, w, hh) { if (!c) c = document.createElement('canvas'); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } return c; }
  function drawBeam(cover, farLift) {   // farLift: the 3D grounds are brighter and busier, so the far part of the beam is laid on thicker there
    const t = marked(), s = h.spot('marker');
    if (!t || !s) return;
    const f = lampFrame(s), L = LAMP.lens, c = h.center(t);
    const reach = Math.max(L.u + 30, Math.hypot(c.x - f.x, c.y - f.y - h.bob()));
    const half = L.ry + Math.min(24, (reach - L.u) * 0.04) + Math.sin(clock * 9) * 0.8;
    const cone = function (k) { return [headPoint(f, L.u, L.v - L.ry * k), headPoint(f, reach, -half * k), headPoint(f, reach, half * k), headPoint(f, L.u, L.v + L.ry * k)]; };
    const bloom = oval(f, L.u, L.v, L.rx + 5, L.ry + 4);
    const spot = Math.abs(lampA - bearing(s, t)) < 0.06 ? oval(f, reach, 0, half * 0.45, half) : null;
    const all = cone(1).concat(bloom, spot || []);
    const x0 = Math.floor(Math.min.apply(null, all.map(function (p) { return p[0]; })) - 4), y0 = Math.floor(Math.min.apply(null, all.map(function (p) { return p[1]; })) - 4);
    const w = Math.ceil((Math.max.apply(null, all.map(function (p) { return p[0]; })) + 4 - x0) / 64) * 64;
    const hh = Math.ceil((Math.max.apply(null, all.map(function (p) { return p[1]; })) + 4 - y0) / 64) * 64;
    const k = Math.abs(ctx.getTransform().a) || 1;
    beamPad = sized(beamPad, Math.ceil(w * k), Math.ceil(hh * k));
    const fresh = function (pad) {   // an empty sheet set to screen coordinates
      const g = pad.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, pad.width, pad.height);
      g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.imageSmoothingEnabled = false;
      return g;
    };
    const g = fresh(beamPad), near = headPoint(f, L.u, 0), far = headPoint(f, reach, 0);
    g.globalCompositeOperation = 'lighter';
    const len = reach - L.u, at = function (px, most) { return Math.min(most, px / len); };
    [[1, 0.13, 0.045], [0.68, 0.11, 0.045], [0.36, 0.15, 0.055]].forEach(function (n) {   // width share, alpha at the lamp, alpha far out
      const grad = g.createLinearGradient(near[0], near[1], far[0], far[1]), tone = function (a) { return 'rgba(255,224,152,' + a.toFixed(3) + ')'; };
      grad.addColorStop(0, tone(n[1]));   // the light thins out soon after the lens: a long beam must not lie over the car as a flat pale band
      grad.addColorStop(at(110, 0.5), tone(n[1] * 0.6));
      grad.addColorStop(at(300, 0.8), tone(n[2] * (farLift || 1)));
      grad.addColorStop(1, tone(n[2] * (farLift || 1)));
      g.fillStyle = grad; blocks(g, cone(n[0]));
    });
    g.fillStyle = 'rgba(255,214,130,0.14)'; blocks(g, bloom);
    g.fillStyle = 'rgba(255,236,190,0.2)'; blocks(g, oval(f, L.u + 1, L.v, L.rx, L.ry * 0.7));
    if (spot) { g.fillStyle = 'rgba(255,232,170,0.13)'; blocks(g, spot); blocks(g, oval(f, reach, 0, half * 0.25, half * 0.6)); }
    for (let i = 0; i < 9; i++) {   // dust drifting through the light
      const n = (noise(i, 1) + clock * (0.05 + 0.04 * noise(i, 2))) % 1, u = L.u + 6 + n * (reach - L.u - 12);
      const wide = L.ry + (half - L.ry) * (u - L.u) / (reach - L.u);
      const p = headPoint(f, u, (noise(i, 3) - 0.5) * 1.5 * wide + Math.sin(clock * 1.3 + i * 2) * 3);
      g.fillStyle = 'rgba(255,244,206,' + (0.5 * (1 - n * 0.6)).toFixed(2) + ')';
      g.fillRect(snap(p[0]), snap(p[1]), PX, PX);
    }
    if (cover) {
      gearPad = sized(gearPad, beamPad.width, beamPad.height);
      peoplePad = sized(peoplePad, beamPad.width, beamPad.height);
      const gg = fresh(gearPad), pg = fresh(peoplePad);
      cover(gg, 'gear'); cover(pg, 'people');
      ctx = h.ctx();   // painting the gear goes through this module again and leaves ctx on the sheet
      pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalAlpha = 1; pg.globalCompositeOperation = 'destination-out';
      pg.drawImage(gearPad, 0, 0);   // what is left is the part of the people that can be seen
      gg.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); gg.globalAlpha = 1; gg.globalCompositeOperation = 'destination-out'; gg.fillStyle = '#000';
      blocks(gg, [headPoint(f, 0, -L.ry - 6), headPoint(f, L.u + 18, -L.ry - 6), headPoint(f, L.u + 18, L.ry + 6), headPoint(f, 0, L.ry + 6)]);   // the lamp does not dim itself
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
      g.drawImage(peoplePad, 0, 0);
      g.globalAlpha = 0.65; g.drawImage(gearPad, 0, 0); g.globalAlpha = 1;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(beamPad, x0, y0, beamPad.width / k, beamPad.height / k); ctx.restore();
  }
  function lamplit() { return h.spot('marker') ? marked() : null; }   // the enemy the light falls on
  function drawMark(x, y, time, col) {
    const cx = Math.round(x), cy = Math.round(y - 6 - Math.abs(Math.sin(time * 4)) * 3);
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 11); ctx.lineTo(cx + 8, cy - 11); ctx.lineTo(cx, cy); ctx.closePath();
    ctx.lineJoin = 'miter'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,20,24,0.85)'; ctx.stroke();
    ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 4, cy - 10, 8, 2);
  }

  let pad = null;
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = noise(xi, yi), b = noise(xi + 1, yi), c = noise(xi, yi + 1), d = noise(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function spray(a, range) { const live = flame && flame.t > 0; flame = { t: 0.62, a: a, range: range, on: live ? flame.on : clock, end: live ? flame.end : null }; }
  function flameEnd(m, ux, uy, len) {
    const b = h.battle(), ground = D.FIELD.groundY;
    let end = null, far = 40;
    if (b) for (const e of (b.boss ? [b.boss].concat(b.enemies) : b.enemies)) {
      if (e.dead || e.hp <= 0) continue;
      const c = h.center(e), dx = c.x - m.x, dy = c.y - m.y, along = dx * ux + dy * uy, off = Math.abs(dy * ux - dx * uy);
      if (along > far && along <= len * 1.06 && off < 24 + along * 0.16) { far = along; end = { x: c.x, y: c.y, ground: false }; }
    }
    if (end) return end;
    const L = uy > 0.05 ? Math.min(len, (ground - m.y) / uy + 36) : len * 0.94;
    return { x: m.x + ux * L, y: ground - 5, ground: true };
  }
  function drawFlame() {
    if (!flame || flame.t <= 0) return;
    const m = h.muzzle('flame');
    if (!m) return;
    const a = h.headAngle('flame', flame.a), ux = Math.cos(a), uy = Math.sin(a);
    const grow = Math.min(1, (clock - flame.on) / 0.12), fade = Math.min(1, flame.t / 0.12), len = flame.range * 0.92;
    const aim = flameEnd(m, ux, uy, len);
    if (!flame.end) flame.end = aim;
    else flame.end = { x: flame.end.x + (aim.x - flame.end.x) * 0.3, y: flame.end.y + (aim.y - flame.end.y) * 0.3, ground: aim.ground };
    const E = flame.end, reach = Math.hypot(E.x - m.x, E.y - m.y), c1x = m.x + ux * reach * 0.55, c1y = m.y + uy * reach * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 90);
    gr.addColorStop(0, 'rgba(255,160,60,' + (0.3 * fade).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = gr; ctx.fillRect(m.x - 90, m.y - 90, 180, 180);
    ctx.fillStyle = 'rgba(255,120,40,' + (0.12 * fade * grow).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(E.x - ux * reach * 0.25, D.FIELD.groundY - 3, reach * 0.42, 9, 0, 0, Math.PI * 2); ctx.fill();   // the floor below lights up
    ctx.restore();
    drawStream(ctx, { m: m, c: { x: c1x, y: c1y }, e: E, clock: clock, grow: grow, fade: fade, drift: h.groundVx(), coarse: h.coarse, W: D.SCREEN.W, H: D.SCREEN.H, noise: noise, vnoise: vnoise });
  }

  function ropeLine(x0, y0, x1, y1, sag, taut, run) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
    if (globalThis.I4PIXELFX) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let i = 0; i <= n; i++) {
        const u = i / n, v = 1 - u, x = snap(v * v * x0 + 2 * v * u * mx + u * u * x1), y = snap(v * v * y0 + 2 * v * u * my + u * u * y1);
        ctx.fillStyle = '#3b302a'; ctx.fillRect(x, y, 4, 4);
        ctx.fillStyle = i % 5 ? (taut ? '#c6bc9b' : '#ac9b79') : '#7a6a53'; ctx.fillRect(x, y, 2, 2);
      }
      return;
    }
    ctx.lineCap = 'round';
    [[6, '#231813'], [3, taut ? '#f3e2b4' : '#d9c08a']].forEach(function (k) { ctx.lineWidth = k[0]; ctx.strokeStyle = k[1]; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); });
    const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 9), phase = (run || 0) % 1;
    ctx.fillStyle = '#7a5c34';
    for (let i = 0; i < n; i++) {
      const u = 1 - (i + phase + 0.5) / n, v = 1 - u;
      if (u <= 0) break;
      ctx.fillRect(snap(v * v * x0 + 2 * v * u * mx + u * u * x1), snap(v * v * y0 + 2 * v * u * my + u * u * y1), PX, PX);
    }
  }
  function ropeStart() {
    const p = h.headPivot('harpoonL');
    if (!p) return null;
    const a = h.headState('harpoonL').a, k = h.kick('harpoonL');
    return { x: p.x + Math.cos(a) * 48 - Math.sin(a) * -6.5 + k.x, y: p.y + Math.sin(a) * 48 + Math.cos(a) * -6.5 + k.y };
  }
  function updateRope(dt) {
    const b = h.battle(), st = h.headState('harpoonL');
    if (!b) { rope = null; return; }
    const bu = b.bullets.find(function (x) { return x.harpoon && x.owner === 'eq:harpoonL'; });
    if (bu) {
      const a = Math.atan2(bu.vy, bu.vx);
      rope = { x: bu.x + Math.cos(a) * -81 - Math.sin(a) * 11, y: bu.y + Math.sin(a) * -81 + Math.cos(a) * 11, taut: false, reel: 0 };
      return;
    }
    const held = b.enemies.find(function (e) { return e.hold > 0; }) || (b.boss && b.boss.hold > 0 ? b.boss : null);
    if (held && rope) { const c = h.center(held); rope = { x: c.x, y: c.y, taut: true, reel: 0, since: rope.taut ? rope.since : clock }; return; }
    if (!rope) return;
    rope.taut = false; rope.reel += dt / 0.35;
    if (rope.reel >= 1 || !st.fired) rope = null;
  }
  function hasRope() { return !!rope; }
  function ropeEnds() {
    const s = rope && ropeStart();
    if (!s) return null;
    const u = 1 - Math.min(1, rope.reel);
    return { s: s, x: s.x + (rope.x - s.x) * u, y: s.y + (rope.y - s.y) * u, u: u };
  }
  function drawRope() {
    const e = ropeEnds();
    if (!e) return;
    ropeLine(e.s.x, e.s.y, e.x, e.y, rope.taut ? Math.sin(clock * 42) * 2.5 : 10 * e.u, rope.taut, rope.reel * 9);
  }
  function drawRopeFront() {
    const e = ropeEnds();
    if (!e) return;
    const edge = h.D.FIELD.carRightX;
    ctx.save();
    ctx.beginPath(); ctx.rect(edge, 0, h.D.SCREEN.W - edge, h.D.SCREEN.H); ctx.clip();
    drawRope();
    if ((rope.taut || rope.reel > 0) && e.x > edge) {
      const ang = Math.atan2(e.y - e.s.y, e.x - e.s.x), tx = e.x + Math.cos(ang) * 30, ty = e.y + Math.sin(ang) * 30;
      h.spear(tx, ty, ang);
      const age = rope.taut ? clock - rope.since : 1;
      if (age < 0.18) {
        ctx.fillStyle = age < 0.08 ? '#fffdf0' : '#ffd45a';
        for (let i = 0; i < 6; i++) { const a = ang + Math.PI + (i - 2.5) * 0.5, r = 8 + age * 150 + (i % 2) * 6; ctx.fillRect(snap(e.x + Math.cos(a) * r), snap(e.y + Math.sin(a) * r), PX * 2, PX * 2); }
      }
    }
    ctx.restore();
  }
  function drawDart(x, y, ang, tint) {
    const head = tint || '#eef4f6', flight = tint || '#6fd3e8';
    const body = function (u, v) {
      const a = Math.abs(v);
      if (u <= 1 && u >= -10 && a <= -u * 0.55 + 1) return head;
      if (u < -7 && u >= -13 && a >= 2.5 && a <= -u * 0.55) return head;   // the two barbs
      if (u < -9 && u >= -30 && a <= 2) return v < 0 ? '#cfdde3' : '#8ea3ad';
      if (u < -23 && u >= -32 && a <= (-23 - u) * 0.6 + 2) return flight;
      return null;
    };
    cells(x, y, ang, -54, 4, 10, function (u, v) {
      const c = body(u, v);
      if (c) return c;
      if (body(u, v - PX) || body(u, v + PX) || body(u - PX, v) || body(u + PX, v)) return '#1c1512';
      return u < -34 && u > -52 && Math.abs(v) <= 1 && Math.floor(u / 5) % 2 ? flight : null;
    });
  }

  function puff(x, s) { puffs.push({ x: x, t: 0, life: 0.6, s: s, seed: puffs.length * 7 + Math.floor(x) }); if (puffs.length > 90) puffs.shift(); }
  function drawPuffs() {
    const ground = D.FIELD.groundY;
    for (const p of puffs) {
      const q = p.t / p.life, grow = p.s * (0.45 + 0.75 * Math.sqrt(q));
      ctx.globalAlpha = 0.85 * (1 - q * q);
      for (let i = 0; i < 26; i++) {   // loose grains, thick at the ground and thinning upward
        const up = noise(i, p.seed + 1), s = noise(i, p.seed + 2) < 0.3 ? PX * 2 : PX;
        const x = p.x + (noise(i, p.seed) - 0.5) * grow * 4.6 * (1 - up * 0.5), y = ground - 2 - up * up * grow * 2.6 - q * 14 * up;
        ctx.fillStyle = i % 3 === 0 ? '#c4a68a' : i % 3 === 1 ? '#9c7e68' : '#7d6254';
        ctx.fillRect(snap(x), snap(y), s * 2, s);
      }
    }
    ctx.globalAlpha = 1;
  }
  const HORN = { mouth: 18, max: 250, gap: 40 };   // half height at the mouth and fully open, and the spacing of the echoes (px)
  function drawKnocks() {
    for (const k of knocks) {
      const q = k.t / k.life, c = h.center(k.e), x = c.x - (k.e.w || 60) / 2, y = c.y, tall = Math.min(70, (k.e.h || 50) * 0.8);
      ctx.globalAlpha = 1 - q * q;
      for (let i = 0; i < 7; i++) {
        const px = snap(x + 6 + noise(i, k.e.id + 5) * 16 + q * (26 + noise(i, k.e.id) * 34)), py = snap(y + (noise(i, k.e.id + 9) - 0.5) * tall);
        const len = PX * (2 + Math.floor(noise(i, k.e.id + 2) * 4 * (1 - q)));
        ctx.fillStyle = i % 3 ? '#f1ddb4' : '#fff6d0';
        ctx.fillRect(px - len, py, len, PX);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawDazed(b) {
    if (b.result || !b.slow || !(b.slow.t > 0)) return;   // the fight is over: no marks behind the day log
    const marked = [], fade = Math.min(1, b.slow.t / 0.6);
    const who = b.boss && b.boss.hp > 0 && !b.boss.dead ? [b.boss].concat(b.enemies) : b.enemies;
    for (const e of who) {
      if (e.dead || e.st === 'deck') continue;
      const c = h.center(e), y = c.y - (e.h || 60) / 2 - 14;
      if (c.x < 0 || c.x > D.SCREEN.W) continue;
      if (marked.some(function (m) { return Math.abs(m.x - c.x) < 90 && Math.abs(m.y - y) < 44; })) continue;
      marked.push({ x: c.x, y: y });
      const u = PX / 2, px = snap(c.x), py = snap(y + 3 + (clock * 6 + c.x * 0.05) % 4);
      ctx.globalAlpha = fade;
      for (let pass = 0; pass < 2; pass++) for (let n = 0; n < 2; n++) for (let i = -4; i <= 4; i++) {
        const qx = px + i * u, qy = py + n * u * 4 - Math.abs(i) * u;
        ctx.fillStyle = pass ? (n ? '#ffffff' : '#8fe6ff') : '#10202c';
        if (pass) ctx.fillRect(qx, qy, u, u * 2); else ctx.fillRect(qx - u, qy - u, u * 3, u * 4);
      }
      if (c.y + (e.h || 60) / 2 < D.FIELD.groundY - 30) continue;
      ctx.globalAlpha = fade * 0.85; ctx.fillStyle = '#8fe6ff';   // drag lines under its wheels
      for (let i = 0; i < 3; i++) ctx.fillRect(snap(c.x + 8 + i * 12 + (clock * 40) % 12), snap(D.FIELD.groundY - 3 - i * 3), PX * 4, PX);
    }
    ctx.globalAlpha = 1;
  }
  function drawGusts() {
    const b = h.battle();
    if (!b) return;
    drawPuffs();
    const ground = D.FIELD.groundY;
    for (const g of b.gusts || []) {
      const r = g.x - g.x0;
      if (r <= 0) continue;
      let seen = gustSeen.get(g);
      if (!seen) gustSeen.set(g, seen = { n: 0, x: g.x0 + 40 });
      for (; seen.x <= Math.min(g.x, D.SCREEN.W); seen.x += 56) puff(seen.x, 5 + noise(seen.x, 3) * 4);
      for (; seen.n < g.hit.length; seen.n++) {   // the enemy the front has just reached kicks up its own cloud
        const e = b.enemies.find(function (q) { return q.id === g.hit[seen.n]; });
        if (e) { puff(e.x - e.w / 2, 11); puff(e.x + e.w / 3, 8); knocks.push({ e: e, t: 0, life: 0.32 }); if (knocks.length > 40) knocks.shift(); }
      }
      const far = Math.max(0, Math.min(1, 1 - (g.x - D.SCREEN.W * 0.6) / (D.SCREEN.W * 0.55)));
      const mouth = g.y + h.bob();   // every bow keeps the mouth's height as its middle
      for (let k = 0; k < 3; k++) {
        const rr = r - k * HORN.gap;
        if (rr <= 0) break;
        const open = Math.min(1, rr / 420), up = Math.min(HORN.mouth + open * (HORN.max - HORN.mouth), ground - 4 - mouth);   // same height above and below the mouth
        airWave(ctx, g.x - k * HORN.gap, mouth, up, up, Math.min(rr, up * 0.3), k ? 26 : 56, (k ? 0.55 - k * 0.14 : 1) * (1 - 0.4 * open) * (0.45 + 0.55 * far), clock + k);
      }
      if (r > 110 && r < 420) for (let k = 0; k < 2; k++) {   // ripples still leaving the trumpet mouth, after the front is gone
        const at = (clock * 190 + k * 36) % 72;
        airWave(ctx, g.x0 + 6 + at, mouth, HORN.mouth + at * 0.35, HORN.mouth + at * 0.35, 4 + at * 0.14, 14, (1 - at / 80) * 0.6 * (1 - r / 500), clock);
      }
    }
    drawKnocks();
    drawDazed(b);
  }

  function heatGlow(x, y, r, a, rgb) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r), k = a * h.flashMul();
    g.addColorStop(0, 'rgba(' + rgb + ',' + k.toFixed(3) + ')'); g.addColorStop(0.45, 'rgba(' + rgb + ',' + (k * 0.4).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function drawLob(kind, key, x, y, u) {
    if (kind === 'barrier') return true;   // fix-4 (5): the wall does not fly; it is drawn coming out of the press (game.js drawIncomingPlate)
    if (kind === 'grenade' || kind === 'fuelcan') {
      let t = trails.get(key);
      if (!t) { t = []; trails.set(key, t); }
      if (!t.length || clock - t[t.length - 1].at >= 0.03) t.push({ x: x, y: y, at: clock, seed: t.length * 3 + Math.floor(x) });
      while (t.length && clock - t[0].at > TRAIL) t.shift();
      const vx = h.groundVx(), list = t.map(function (p) {
        const age = clock - p.at, k = age / TRAIL, r = 5 + k * 9;
        return [p.x - 6 + vx * age * 0.9, p.y - k * 6, r, r * 0.9, ramp01(k * 1.3 - 0.3), ramp01(k * 1.4 - 0.5), p.seed];
      });
      if (kind === 'grenade') paintSmoke(list, 0.85, POWDER);
      shotStreak(ctx, t, clock, 0.2, kind === 'grenade' ? 9 : 12);
      heatGlow(x, y, kind === 'grenade' ? 30 : 36, 0.55, '255,190,80');
    }
    const sheet = img(kind === 'grenade' ? 'grenade_shell' : '');
    if (sheet) { const w = heightOf(sheet), f = Math.floor(clock * 10) % 4, big = ringedPic(lit(sheet), SHOT_SCALE.grenade, f * w, 0, w, w); put(ctx, big, Math.round(x - widthOf(big) / 2), Math.round(y - heightOf(big) / 2)); return true; }
    const L = LOOSE[kind], pic = L && img(L[0]);
    if (!pic) return false;
    if (kind === 'fuelcan') { drawTumblingCan(pic, L, x, y, u * 4.2); return true; }
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); put(ctx, pic, -L[1], -L[2]); ctx.restore();
    return true;
  }
  let canCv = null, canBig = null;
  function drawTumblingCan(pic, L, x, y, turn) {
    const n = dotsOf(pic);
    if (!canCv || canCv.width !== CAN.size * n) { canCv = document.createElement('canvas'); canCv.width = canCv.height = CAN.size * n; }
    const c = canCv.getContext('2d'), mid = CAN.size / 2;
    c.save(); if (n > 1) c.scale(n, n);   // the little canvas keeps the picture's own dots; everything below is in screen points
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, CAN.size, CAN.size);
    c.imageSmoothingEnabled = false;
    c.save(); c.translate(mid, mid); c.rotate(turn); put(c, pic, -L[1], -L[2]); c.restore();
    c.globalCompositeOperation = 'source-atop';
    const ox = widthOf(pic) / 2 - L[1], oy = heightOf(pic) / 2 - L[2], co = Math.cos(turn), si = Math.sin(turn);
    const split = Math.round(mid + ox * co - oy * si) + Math.round(mid + ox * si + oy * co);
    for (let row = 0; row < CAN.size; row += PX) {
      const edge = split - row;   // the row's point on the 45° line through the middle
      c.fillStyle = CAN.lit; c.fillRect(0, row, Math.max(0, edge - CAN.band), PX);
      c.fillStyle = CAN.shade; c.fillRect(Math.max(0, edge + CAN.band), row, CAN.size, PX);
    }
    c.restore();
    canBig = ringed(canBig, Object.assign(canCv, { dots: n }), SHOT_SCALE.fuelcan, 0, 0, CAN.size, CAN.size);
    put(ctx, canBig, Math.round(x - widthOf(canBig) / 2), Math.round(y - heightOf(canBig) / 2));
  }

  const VENT = [[[242, 247, 248], [198, 212, 219], [142, 158, 172]], [[196, 206, 212], [156, 168, 178], [112, 122, 138]]];
  const POWDER = [[[212, 205, 192], [172, 163, 150], [126, 115, 108]], [[164, 154, 144], [128, 118, 110], [94, 86, 84]]];
  const TRAIL = 0.4;   // how long a flying grenade's smoke stays (s)
  function paintSmoke(list, alpha, pal, dot) {
    const q = dot || PX;   // the puffs at a muzzle are painted finer, with a dark line round them
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of list) { x0 = Math.min(x0, s[0] - s[2] * 1.3); y0 = Math.min(y0, s[1] - s[3] * 1.3); x1 = Math.max(x1, s[0] + s[2] * 1.3); y1 = Math.max(y1, s[1] + s[3] * 1.3); }
    x0 = Math.max(-64, snap(x0)); y0 = Math.max(-64, snap(y0)); x1 = Math.min(D.SCREEN.W + 64, x1); y1 = Math.min(D.SCREEN.H + 64, y1);
    const w = Math.ceil((x1 - x0) / q), ht = Math.ceil((y1 - y0) / q);
    if (!(w > 0 && ht > 0)) return;
    if (!pad) pad = document.createElement('canvas');
    if (pad.width < w || pad.height < ht) { pad.width = Math.max(pad.width, w); pad.height = Math.max(pad.height, ht); }
    const pc = pad.getContext('2d'), im = pc.createImageData(w, ht), d = im.data;
    for (const s of list.slice().sort(function (a, b) { return a[1] - b[1]; })) {   // the lower puffs sit in front
      const cx = (s[0] - x0) / q, cy = (s[1] - y0) / q, rx = s[2] / q, ry = s[3] / q, dark = s[4], gone = s[5], seed = s[6];
      const tone = [0, 1, 2].map(function (i) { return [0, 1, 2].map(function (c) { return Math.round(pal[0][i][c] + (pal[1][i][c] - pal[0][i][c]) * dark); }); });
      for (let y = Math.max(0, Math.floor(cy - ry * 1.3)); y < Math.min(ht, Math.ceil(cy + ry * 1.3)); y++) for (let x = Math.max(0, Math.floor(cx - rx * 1.3)); x < Math.min(w, Math.ceil(cx + rx * 1.3)); x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, raw = u * u + v * v;
        if (raw > 1.7) continue;
        const dist = Math.sqrt(raw) + (vnoise(u * 2.6 + seed, v * 2.6 - seed) - 0.5) * 0.6;   // lumpy outline
        if (dist >= 1) continue;
        const edge = dot && dist > 1 - 1.6 / Math.min(rx, ry) && v > -0.35;
        if (gone > 0 && vnoise(u * 2.1 - seed * 3, v * 2.1 + seed) + (1 - dist) * 0.3 < gone) continue;   // holes open from the edge inward
        const lit = -u * 0.45 - v * 0.9 + (vnoise(u * 4 + seed * 5, v * 4) - 0.5) * 0.5, base = tone[lit > 0.36 ? 0 : lit < -0.34 ? 2 : 1], c = edge ? [base[0] * 0.55 | 0, base[1] * 0.52 | 0, base[2] * 0.55 | 0] : base, p = (y * w + x) * 4;
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
      }
    }
    pc.clearRect(0, 0, pad.width, pad.height);
    pc.putImageData(im, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha;
    ctx.drawImage(pad, 0, 0, w, ht, x0, y0, w * q, ht * q);
    ctx.restore();
  }
  function ramp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function boom(x, y, r, big, kind, floor, slide) {   // floor: what it burst on, when that is not the ground. slide: that floor goes by too (side track)
    const k = KINDS[kind] ? kind : big ? 'fuel' : 'bomb', seed = ((x * 7 + y * 13) | 0) % 97 + (boomN = (boomN + 1) % 1000) * 31;
    booms.push({ x: x, y: y, r: r, big: !!big, t: 0, life: KINDS[k].stay, seed: seed, plan: planBoom(x, y, r, k, seed, floor || D.FIELD.groundY) });
    if (floor) { booms[booms.length - 1].plan.floor = floor; booms[booms.length - 1].plan.slide = slide; }
    if (booms.length > 14) booms.shift();
    if (k === 'skillFuel') for (const side of [[-0.58, 0.14], [0.62, 0.24]]) {
      boom(x + side[0] * r, y - 6, r * 0.42, false, 'mini');
      booms[booms.length - 1].t = -side[1];
    }
  }
  function drawScorch() {
    if (!booms.length) return;
    const ground = D.FIELD.groundY;
    for (const e of booms) {
      if (e.y < ground - 96 || e.plan.kind === 'mini') continue;
      const x = Math.round(e.x + (e.plan.flow || 0)), a = ramp01((e.life - e.t) / 0.5), rx = e.r * 0.52, ry = Math.max(6, Math.round(rx * 0.2));
      if (x - rx * 1.3 > D.SCREEN.W) continue;
      for (let dy = -ry; dy <= ry; dy++) {
        let from = 0, tone = 0;
        for (let dx = -Math.round(rx * 1.2); dx <= rx * 1.2 + 1; dx++) {
          const q = Math.hypot(dx / rx, dy / ry) + (vnoise(dx / 11 + e.seed, dy / 3) - 0.5) * 0.7;
          const t = dx > rx * 1.2 ? 0 : q < 0.5 ? 2 : q < 1 && vnoise(dx / 5 + e.seed, dy / 2 + 9) > q * 0.62 ? 1 : 0;
          if (t === tone) continue;
          if (tone) { ctx.globalAlpha = (tone === 2 ? 0.6 : 0.42) * a; ctx.fillStyle = tone === 2 ? '#1d1113' : '#35231f'; ctx.fillRect(x + from, ground - 3 + dy, dx - from, 1); }
          from = dx; tone = t;
        }
      }
      if (e.t < 0.9) for (let i = 0; i < 9; i++) {   // a few embers in it
        if (noise(i, Math.floor(clock * 9) + e.seed) < 0.35) continue;
        ctx.globalAlpha = 1 - e.t / 0.9; ctx.fillStyle = i % 3 ? '#ff8a2a' : '#ffd45a';
        ctx.fillRect(Math.round(x + (noise(i, e.seed + 4) - 0.5) * rx * 1.3), Math.round(ground - 3 + (noise(i, e.seed + 6) - 0.5) * ry * 1.4), 2, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawBooms() {
    if (!booms.length) return;
    const o = { vx: h.groundVx(), ground: D.FIELD.groundY, flash: h.flashMul(), sand: h.sand };
    for (const e of booms) if (e.t >= 0) drawBoom(ctx, e.plan, e.t, o);
  }

  const CONTACT = { hit: { life: 0.5 }, break: { life: 0.62 }, up: { life: 0.3, wait: 0.2 } };   // `wait`: a new plate slides in for 0.2 s first
  function contact(kind, x, y) {
    const c = CONTACT[kind];
    if (!c) return;
    if (kind === 'hit') {   // several mouths on one plate: one spark at a time, never twice on the same dot
      if (fenceQuiet > 0) return;
      fenceQuiet = 0.22; y += [-16, 8, -4, 18][fenceN++ % 4] + rand(-5, 5);
    }
    contacts.push({ kind: kind, x: x, y: y, t: -(c.wait || 0), life: c.life, bits: kind === 'up' ? null : hitBits(kind === 'break') });
    if (contacts.length > 6) contacts.shift();
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  const CHIPS = [[[-2, -1], [-1, -1], [0, -1], [-1, 0], [0, 0], [1, 0]], [[0, -2], [0, -1], [-1, 0], [0, 0], [1, 0], [1, 1]], [[-1, -1], [0, -1], [-1, 0], [0, 0], [0, 1], [1, 1]], [[-2, 0], [-1, 0], [0, 0], [1, 0], [0, -1], [1, -1], [1, -2]]];
  function hitBits(big) {
    const sparks = [], chips = [], aim = rand(-0.7, 0.1);   // each blow's spray leans its own way (0 = toward the enemy, minus = up)
    for (let i = 0, n = (big ? 12 : 6) + (Math.random() * 3 | 0); i < n; i++) {
      const a = aim + rand(-0.85, 0.85), v = rand(100, big ? 320 : 260);
      sparks.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, y0: rand(-4, 4), life: rand(0.12, 0.3), fat: i % 3 === 0 });
    }
    for (let i = 0, n = (big ? 4 : 2) + (Math.random() * 2 | 0); i < n; i++) {
      chips.push({ vx: rand(14, 105), vy: rand(-140, -30), y0: rand(-9, 9), shape: CHIPS[Math.random() * CHIPS.length | 0], spin: Math.random() * 4 | 0, turn: rand(9, 16), life: rand(0.34, big ? 0.6 : 0.48) });
    }
    return { sparks: sparks, chips: chips };
  }
  function jolt() {
    let d = 0;
    for (const c of contacts) {
      if (c.kind === 'hit' && c.t >= 0 && c.t < 0.05) d = Math.min(d, -PX);
      if (c.kind === 'break' && c.t >= 0 && c.t < 0.1) return c.t < 0.05 ? -2 * PX : PX;
    }
    return d;
  }
  function struck(c, soft) {
    const t = c.t;
    for (const q of c.bits.chips) {
      if (t >= q.life) continue;
      const x = snap(c.x + q.vx * t), y = snap(c.y + q.y0 + q.vy * t + 450 * t * t);
      const turn = (q.spin + Math.floor(t * q.turn)) % 4;   // it tumbles a quarter turn at a time, so it stays on the dot grid
      const cells = q.shape.map(function (p) { return turn === 0 ? p : turn === 1 ? [-p[1], p[0]] : turn === 2 ? [-p[0], -p[1]] : [p[1], -p[0]]; });
      let top = cells[0];
      for (const p of cells) if (p[1] < top[1] || (p[1] === top[1] && p[0] < top[0])) top = p;
      ctx.globalAlpha = Math.min(1, (q.life - t) / 0.1);
      ctx.fillStyle = '#241a16';   // a dark edge below and to the right only: a solid bit, not a framed box
      for (const p of cells) ctx.fillRect(x + p[0] * PX + PX, y + p[1] * PX + PX, PX, PX);
      ctx.fillStyle = '#9c967e';
      for (const p of cells) ctx.fillRect(x + p[0] * PX, y + p[1] * PX, PX, PX);
      ctx.fillStyle = '#efe8c6';   // the upper face catches the light
      for (const p of cells) if (p[1] === top[1]) ctx.fillRect(x + p[0] * PX, y + p[1] * PX, PX, PX);
    }
    for (const s of c.bits.sparks) {
      const k = t / s.life;
      if (k >= 1) continue;
      ctx.globalAlpha = (k < 0.7 ? 1 : 0.65) * soft;
      for (let i = 3; i >= 0; i--) {   // the tail first, the hot head on top: a short streak along its own path
        const u = Math.max(0, t - i * 0.015), x = snap(c.x + s.vx * u), y = snap(c.y + s.y0 + s.vy * u + 260 * u * u), size = i === 0 && s.fat && k < 0.45 ? PX * 2 : PX;
        if (i === 0) { ctx.fillStyle = '#3a1c14'; ctx.fillRect(x + PX, y + PX, size, size); }
        ctx.fillStyle = i === 0 ? (k < 0.45 ? '#fff6d0' : '#ffd24a') : i === 1 ? '#ffb23c' : i === 2 ? '#f07c2a' : '#b8461f';
        ctx.fillRect(x, y, size, size);
      }
    }
    if (t < 0.05) {   // the bite of the blow: a ragged hot fleck where it landed
      const x = snap(c.x), y = snap(c.y);
      ctx.globalAlpha = soft;
      ctx.fillStyle = '#ff9a3c'; ctx.fillRect(x - PX * 2, y - PX, PX * 4, PX * 2); ctx.fillRect(x, y - PX * 3, PX, PX * 2); ctx.fillRect(x - PX, y + PX, PX * 2, PX);
      ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - PX, y - PX, PX * 2, PX * 2);
    }
  }
  function drawContacts() {
    const f = h.flashMul(), soft = f >= 1 ? 1 : 0.65;
    for (const c of contacts) {
      if (c.t < 0) continue;
      const k = c.t / c.life;
      ctx.save();
      if (c.kind === 'up') {   // the plate drops into its catch: dust kicked out at its foot, one glint running along its top
        ctx.globalAlpha = 1 - k;
        for (let i = 0; i < 6; i++) {
          const dir = i % 2 ? 1 : -1, size = i < 2 ? PX * 3 : PX * 2;
          const x = c.x - 16 + dir * (12 + k * (14 + i * 5)), y = c.y + 36 - k * (3 + i * 2);
          ctx.fillStyle = '#4a3b30'; ctx.fillRect(snap(x) - PX, snap(y) - PX, size + PX * 2, size + PX * 2);
          ctx.fillStyle = '#d8cbb0'; ctx.fillRect(snap(x), snap(y), size, size);
        }
        ctx.globalAlpha = (1 - k) * soft; ctx.fillStyle = '#fff6d0'; ctx.fillRect(snap(c.x - 32 + 24 * k), snap(c.y - 37), 12, PX);
      } else struck(c, soft);
      ctx.restore();
    }
    if (welding && weldAt) {   // the arc where the welder touches: a flickering blue-white point and the hot seam beside it
      const x = snap(weldAt.x), y = snap(weldAt.y), on = Math.floor(clock * 18) % 4 !== 3;
      ctx.save();
      ctx.fillStyle = '#3a1c14'; ctx.fillRect(x - 14, y + PX, 20, PX * 3);
      ctx.fillStyle = '#ff9a3c'; ctx.fillRect(x - 12, y + PX * 2, 16, PX);
      if (on) {
        const g = ctx.createRadialGradient(x, y, 2, x, y, 58);
        g.addColorStop(0, 'rgba(190,230,255,' + (0.8 * f).toFixed(3) + ')'); g.addColorStop(0.3, 'rgba(140,200,255,' + (0.34 * f).toFixed(3) + ')'); g.addColorStop(1, 'rgba(110,180,255,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 58, y - 58, 116, 116);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = soft;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - PX * 3, y - PX / 2, PX * 6, PX); ctx.fillRect(x - PX / 2, y - PX * 3, PX, PX * 6); ctx.fillRect(x - PX, y - PX, PX * 2, PX * 2);
      }
      ctx.restore();
    }
  }

  function update(dt) {
    clock += dt;
    for (const c of contacts) c.t += dt;
    contacts = contacts.filter(function (c) { return c.t < c.life; });
    if (fenceQuiet > 0) fenceQuiet -= dt;
    if (booms.length) { const vx = h.groundVx(); for (const e of booms) { const was = Math.max(0, e.t); e.t += dt; ride(e.plan, was, Math.max(0, e.t), vx, D.FIELD.groundY); } }
    booms = booms.filter(function (e) { return e.t < e.life; });
    for (const k of knocks) k.t += dt;
    knocks = knocks.filter(function (k) { return k.t < k.life && !k.e.dead; });
    if (puffs.length) { const vx = h.groundVx(); for (const p of puffs) { p.t += dt; p.x += vx * dt * 0.9 + 70 * Math.max(0, 1 - p.t / p.life) * dt; } puffs = puffs.filter(function (p) { return p.t < p.life; }); }
    if (flame) { flame.t -= dt; if (flame.t <= 0) flame = null; }
    const b = h.battle();
    if (!b) return;
    for (const k of trails.keys()) if (!b.lobs || b.lobs.indexOf(k) < 0) trails.delete(k);
    const s = h.spot('marker'), t = marked() || h.strongest();
    let tar = 0;
    if (s && t) tar = Math.max(LAMP.min * Math.PI / 180, Math.min(LAMP.max * Math.PI / 180, bearing(s, t)));
    const step = D.ART.v76.gearTurn * Math.PI / 180 * dt;
    lampA += Math.max(-step, Math.min(step, tar - lampA));
    updateRope(dt);
    const w = h.spot('welder');
    weldAt = null;
    if (w) {
      welding = !!h.mendSpot();
      const over = b.equip.some(function (q) { const o = q && q.id !== 'welder' && h.spot(q.id); return !!o && o.x > w.x && o.x - w.x < 120; });
      const goal = (welding ? ARM.weld : over ? -68 : 0) * Math.PI / 180;
      armA += Math.max(-step, Math.min(step, goal - armA));
      if (welding && Math.abs(goal - armA) < 0.1) {   // no spark until the tip has reached the plate
        const t = armTip(w);
        weldAt = { x: t.x, y: t.y + h.bob() };
        sparkT -= dt;
        if (sparkT <= 0) {
          sparkT = 0.22;
          h.burst(weldAt.x, weldAt.y, 1, '#e6f6ff', 0, 0.1, 0, 9); h.burst(weldAt.x, weldAt.y, 8, '#ffe39a', 170, 0.3, 520, 3); h.burst(weldAt.x, weldAt.y, 3, '#ffffff', 50, 0.1, 0, 4); h.burst(weldAt.x, weldAt.y, 2, '#9fd8ff', 60, 0.14, 0, 3);
        }
      }
    } else welding = false;
  }

  const MUZZLE_T = { pistol: 0.2, shotgun: 0.32, rifle: 0.26, harpoon: 0.3, sniper: 0.15, comp: 0.09, turret: 0.14, grenade: 0.3,
                     gunner: 0.14, hordea: 0.2, natans: 0.3, aparine: 0.3, linegun: 0.32 };   // gunner .. aparine: the companions' own guns; linegun: the side gear's line launcher
  const FIRE = ['#fff8e0', '#ffd24a', '#ff7a2a', '#b83c1c'], BURN = ['#fff0d0', '#ffa23a', '#e8421c', '#8a1d12'], COLD = ['#ffffff', '#d4ecff', '#8cc4ff', '#4a7fd0'];
  const MUZZLE_GLOW = { pistol: 40, shotgun: 74, rifle: 56, sniper: 60, comp: 32, turret: 44, grenade: 58, gunner: 36, hordea: 42, aparine: 34 };   // reach of the light on the air round the muzzle (px)
  function muzzleTime(kind) { return MUZZLE_T[kind] || MUZZLE_T.comp; }
  function cells(x, y, ang, u0, u1, vh, pick) {
    const ca = Math.cos(ang), sa = Math.sin(ang), xs = [x + ca * u0 - sa * -vh, x + ca * u0 - sa * vh, x + ca * u1 - sa * -vh, x + ca * u1 - sa * vh], ys = [y + sa * u0 + ca * -vh, y + sa * u0 + ca * vh, y + sa * u1 + ca * -vh, y + sa * u1 + ca * vh];
    const x1 = Math.max(xs[0], xs[1], xs[2], xs[3]), y1 = Math.max(ys[0], ys[1], ys[2], ys[3]);
    for (let py = snap(Math.min(ys[0], ys[1], ys[2], ys[3])); py <= y1; py += PX) for (let px = snap(Math.min(xs[0], xs[1], xs[2], xs[3])); px <= x1; px += PX) {
      const dx = px + PX / 2 - x, dy = py + PX / 2 - y, col = pick(dx * ca + dy * sa, dy * ca - dx * sa);
      if (col) { ctx.fillStyle = col; ctx.fillRect(px, py, PX, PX); }
    }
  }
  const MP = h.coarse ? 1 : 0.5, MRUN = 8;
  function fsnap(v) { return Math.round(v / MP) * MP; }
  function dots(x, y, ang, u0, u1, vh, pick, size) {
    const d = size || MP, on = function (v) { return Math.round(v / d) * d; };
    const ca = Math.cos(ang), sa = Math.sin(ang), xs = [x + ca * u0 + sa * vh, x + ca * u0 - sa * vh, x + ca * u1 + sa * vh, x + ca * u1 - sa * vh], ys = [y + sa * u0 - ca * vh, y + sa * u0 + ca * vh, y + sa * u1 - ca * vh, y + sa * u1 + ca * vh];
    const x0 = on(Math.min(xs[0], xs[1], xs[2], xs[3])), x1 = Math.max(xs[0], xs[1], xs[2], xs[3]), y1 = Math.max(ys[0], ys[1], ys[2], ys[3]);
    for (let py = on(Math.min(ys[0], ys[1], ys[2], ys[3])); py <= y1; py += d) {
      let run = null, from = 0, n = 0;
      for (let px = x0; px <= x1 + d; px += d) {
        const dx = px + d / 2 - x, dy = py + d / 2 - y, col = px <= x1 ? pick(dx * ca + dy * sa, dy * ca - dx * sa, px, py) : null;
        if (col === run && n < MRUN) { n++; continue; }
        if (run) { ctx.fillStyle = run; ctx.fillRect(from, py, n * d, d); }
        run = col; from = px; n = 1;
      }
    }
  }
  const DOT = 1, BARREL = 1.8, LIT_UP = { rifle: 0.12, shotgun: 0.3, pistol: 0.1, hordea: 0.1, gunner: 0.1, aparine: 0.1, turret: 0.1 };
  const AIR = ['#ffffff', '#e4eef2', '#bccdd8', '#8797a8'], VAPOUR = ['#f4f9fb', '#c2d3dc', '#8797a8'], POWDER_WISP = ['#d6c8b0', '#b9a894', '#7d6e63'];
  const NO_FIRE = { harpoon: 1, natans: 1, linegun: 1 };   // the line guns throw with pressed gas
  function lightAge(kind, k) { return LIT_UP[kind] ? k * MUZZLE_T[kind] / LIT_UP[kind] : k; }   // the light round the muzzle goes out with the fire, not with the smoke
  function ragged(u, side, seed) { const a = u / 4, i = Math.floor(a), f = a - i; return noise(i, side + seed) * (1 - f) + noise(i + 1, side + seed) * f; }
  function flameTone(pal, heat, px, py) {
    const t = heat + ((px + py) & 1 ? 0.045 : -0.045);   // neighbouring tones are mixed dot by dot
    return t > 0.66 ? pal[0] : t > 0.46 ? pal[1] : t > 0.2 ? pal[2] : pal[3];
  }
  function blade(x, y, ang, len, peak, swell, pal, seed, step) {
    const root = Math.min(BARREL, peak);
    dots(x, y, ang, 0, len, peak * 1.4 + 2, function (u, v, px, py) {
      if (u < 0 || u > len) return null;
      let w = u < swell ? root + (peak - root) * u / swell : peak * Math.pow((len - u) / (len - swell), 0.75);
      if (u > 2.5) w *= 0.6 + 0.8 * ragged(u, v > 0 ? 1 : 2, seed);
      const av = Math.abs(v), e = Math.max(0.55, w);
      if (av > e || (step && u > len * 0.34 && ragged(u * 1.7, 5, seed) < 0.16 + 0.17 * step)) return null;   // it breaks into flecks
      return flameTone(pal, (1 - av / e * 0.66) * (1 - u / len * 0.6) + 0.04 - step * 0.2, px, py);
    }, DOT);
  }
  function fan(x, y, ang, reach, pal, seed, step) {
    const APEX = -2.6, HALF = 0.76, tongues = [];
    for (let i = 0; i < 7; i++) tongues.push([(i - 3) * 0.22 + (noise(i, seed) - 0.5) * 0.14, reach * (1 - Math.abs(i - 3) * 0.06) * (0.62 + 0.55 * noise(i + 11, seed)), (0.16 + 0.1 * noise(i + 23, seed)) * (1 - step * 0.22)]);
    dots(x, y, ang, 0, reach * 1.2, reach * 0.86, function (u, v, px, py) {
      if (u < 0) return null;
      const du = u - APEX, a = Math.atan2(v, du);
      if (a > HALF || a < -HALF) return null;
      const r = Math.sqrt(du * du + v * v);
      let end = step ? 0 : reach * 0.34 * (1 - Math.abs(a) * 0.6);
      for (let i = 0; i < 7; i++) { const q = tongues[i], o = Math.abs(a - q[0]) / q[2]; if (o < 1) end = Math.max(end, q[1] * Math.pow(1 - o, 0.6)); }
      if (r > end) return null;
      const t = r / end;
      if (step && Math.abs(a) > (step === 1 ? 0.13 : 0.07) && t < (step === 1 ? 0.3 : 0.6) + 0.2 * ragged(r + a * 20, 7, seed)) return null;
      if (step === 2 && ragged(r * 2.2 + a * 31, 9, seed) < 0.62) return null;
      return flameTone(pal, (1 - t * 0.82) * (1 - Math.abs(a) * 0.72) + 0.04 - step * 0.09, px, py);
    }, DOT);
  }
  function wisp(x, y, ang, g, reach, wide, seed, drift, tones, rise) {   // g = 0..1 through the smoke's life
    const ca = Math.cos(ang), sa = Math.sin(ang), list = [], run = reach * (0.4 + 0.6 * Math.sqrt(g)), tone = tones || POWDER_WISP, up0 = rise == null ? 15 : rise;
    let x0 = 0, x1 = 0, up = 0, down = 0;
    for (let i = 0; i <= 11; i++) {
      const s = i / 11, r = BARREL + (wide - BARREL) * s * (0.45 + 0.55 * g) * (0.35 + 1.15 * noise(i, seed + 5));
      const cx = ca * run * s + drift * s * s, cy = sa * run * s - up0 * g * s * s + Math.sin(s * 6 + seed) * 2.4 * s;
      list.push([cx, cy, r, s]);
      const e = r * 1.15; x0 = Math.min(x0, cx - e); x1 = Math.max(x1, cx + e); up = Math.min(up, cy - e); down = Math.max(down, cy + e);   // the torn edge reaches a little past the circle
    }
    ctx.globalAlpha = g > 0.7 ? 0.55 : 0.78;
    dots(x, y, 0, x0, x1, Math.max(-up, down), function (u, v, px, py) {
      let best = 1.3, at = null;
      for (let i = 0; i < list.length; i++) { const q = list[i], du = u - q[0], dv = v - q[1], d = (du * du + dv * dv) / (q[2] * q[2]); if (d < best) { best = d; at = q; } }
      if (!at) return null;
      const grain = ragged(u * 1.6 + v * 0.7, Math.floor((v - u * 0.3) / 3) + 40, seed);
      if (at[3] > 0.12 && (best > 0.45 + grain * 0.85 || grain < (g * 1.15 - 0.16) * (0.4 + at[3]))) return null;   // torn edge from the start, holes as it thins
      const lift = (v - at[1]) / at[2] + (ragged(u * 2.3 - v, Math.floor((v + u * 0.4) / 4) + 70, seed) - 0.5) * 1.1 + ((px + py) & 1 ? 0.09 : -0.09);
      return lift < -0.35 ? tone[0] : lift > 0.4 ? tone[2] : tone[1];
    }, DOT);
    ctx.globalAlpha = 1;
  }
  function burst(x, y, ang, step, len, side, turn, peak, swell, pal, seed) {
    if (side[step]) for (const way of [-1, 1]) blade(x, y, ang + way * turn, side[step] * (0.85 + 0.3 * noise(way + 3, seed)), 2.4, 3.5, pal, seed + way * 7, step);
    blade(x, y, ang, len[step] * (0.9 + 0.2 * noise(1, seed)), step < 2 ? peak : peak * 0.6, step < 2 ? swell : swell * 0.5, pal, seed, Math.min(step, 1));
  }
  function vent(x, y, ang, k, T, seed, size) {
    const step = Math.floor(k * T * 30 + 1e-6);
    wisp(x, y, ang, ramp01(k * 1.1), 52 * size, 9, seed, h.groundVx() * k * T * 0.5, VAPOUR, 9);
    if (step < 3) burst(x, y, ang, step, [44 * size, 30 * size, 13 * size], [14 * size, 10 * size, 0], 0.95, 3.6, 10, AIR, seed);
  }
  function fdisc(x, y, r, col) {
    ctx.fillStyle = col;
    const R = fsnap(r);
    for (let dy = -R; dy < R; dy += MP) { const w = fsnap(Math.sqrt(Math.max(0, R * R - (dy + MP / 2) * (dy + MP / 2)))); if (w > 0) ctx.fillRect(fsnap(x) - w, fsnap(y) + dy, w * 2, MP); }
  }
  function tongue(x, y, ang, len, half, pal, seed) {
    if (len < 4) return;
    const lick = function (u, side) { const a = u / 5, i = Math.floor(a), f = a - i; return noise(i, side + seed) * (1 - f) + noise(i + 1, side + seed) * f; };
    dots(x, y, ang, -2, len, half * 1.3 + 2, function (u, v) {
      const t = u / len;
      if (t < -0.1 || t > 1) return null;
      const w = half * Math.sqrt(Math.max(0, 1 - t)) * Math.min(1, (u + 4) / 7) * (0.7 + 0.62 * lick(u, v > 0 ? 1 : 2));
      const e = Math.max(0.6, w), av = Math.abs(v), d = av / e;
      if (d > 1) return null;
      if (e - av < 0.75 || t > 0.94) return pal[3];
      return d < 0.4 && t < 0.55 ? pal[0] : d < 0.68 && t < 0.78 ? pal[1] : pal[2];
    });
  }
  function drawMuzzle(kind, x, y, ang, k, seed, burning) {
    if (!(k < 1)) return;
    const f = h.flashMul(), dim = f >= 1 ? 1 : 0.7, pal = burning ? BURN : kind === 'sniper' ? COLD : FIRE;
    const ca = Math.cos(ang), sa = Math.sin(ang), at = function (u, v) { return { x: x + ca * u - sa * v, y: y + sa * u + ca * v }; };
    const lit = lightAge(kind, k), T = MUZZLE_T[kind] || MUZZLE_T.comp, t = k * T, step = Math.floor(t * 30 + 1e-6);
    const smokeAfter = function (from, reach, wide) { if (t > from) wisp(x, y, ang, ramp01((t - from) / (T - from)), reach * dim, wide, seed, h.groundVx() * k * 0.05); };
    if (!NO_FIRE[kind] && lit < 0.6) { const p = at(MUZZLE_GLOW[kind] * 0.35 || 9, 0); heatGlow(p.x, p.y, (MUZZLE_GLOW[kind] || MUZZLE_GLOW.comp) * (1 - lit * 0.5), 0.6 * (1 - lit), kind === 'sniper' && !burning ? '140,196,255' : '255,160,70'); }
    ctx.save();
    if (kind === 'harpoon' || kind === 'natans') {
      vent(x, y, ang, k, T, seed, (kind === 'natans' ? 0.85 : 1) * dim);
    } else if (kind === 'linegun') {   // the side gear's launcher vents pressed gas sideways and back. fix-4 (6): round puffs that drift back with the ground
      const grow = Math.sqrt(k), drift = h.groundVx() * k * T * 0.9;
      paintSmoke([[-4, 8 + grow * 22, 7], [-4, -(8 + grow * 22), 7], [10 + grow * 24, 0, 6], [-10 - grow * 20, -4, 5]].map(function (p, i) {
        const q = at(p[0], p[1]), r = (p[2] + grow * 7) * dim;
        return [q.x + drift, q.y - k * 8, r, r * 0.9, ramp01(k * 1.4 - 0.4), ramp01(k * 1.5 - 0.6), seed + i * 5];
      }), 0.9 * (1 - k * k), VENT, 1);
      if (k < 0.22) tongue(x, y, ang, 20 * dim, 7, COLD, seed);
    } else if (kind === 'shotgun') {   // v0.11d: a wide torn fan for two or three steps, a few burning grains, then smoke out of the same muzzle
      if (t > 0.05) wisp(x, y, ang, ramp01((t - 0.05) / (T - 0.05)), 62 * dim, 12, seed, h.groundVx() * k * 0.06);
      if (step < 3) fan(x, y, ang, [72, 74, 52][step] * dim, pal, seed, step);
      if (t < 0.17) for (let i = 0; i < 9; i++) {
        const a = (noise(i, seed + 2) - 0.5) * 1.2, r = 30 + noise(i + 7, seed) * 34 + t * 260, p = at(Math.cos(a) * r, Math.sin(a) * r);
        const n = t < 0.07 ? 4 : t < 0.12 ? 3 : 1;
        for (let d = 0; d < n; d++) { ctx.fillStyle = d === n - 1 ? pal[0] : d ? pal[1] : pal[2]; ctx.fillRect(Math.round(p.x + Math.cos(ang + a) * d), Math.round(p.y + Math.sin(ang + a) * d + t * t * 90), DOT, DOT); }
      }
    } else if (kind === 'rifle') {   // v0.11d: a thin long lance and two short side branches, both from the muzzle brake; then a thread of smoke
      smokeAfter(0.05, 40, 6.5);
      if (step < 3) {
        const len = [78, 60, 17][step] * dim * (0.92 + 0.16 * noise(1, seed)), side = [21, 15, 0][step] * dim;
        if (side) for (const way of [-1, 1]) blade(x, y, ang + way * 1.25, side * (0.85 + 0.3 * noise(way + 3, seed)), 2.6, 5, pal, seed + way * 7, step);
        blade(x, y, ang, len, step < 2 ? 4.4 : 2.6, step < 2 ? 13 : 5, pal, seed, Math.min(step, 1));
      }
    } else if (kind === 'sniper') {   // puncta: a cold blue needle with a cross glint, and the grain of the beam dotted along the barrel line
      const s = k < 0.4 ? 1 : k < 0.7 ? 0.65 : 0.35, len = 74 * s * dim;
      blade(x, y, ang, len, 3.8, 9, pal, seed, step > 1 ? 1 : 0);
      for (let i = 0; i < 12; i++) {
        if (noise(i, seed + 9) < k * 1.1 - 0.1) continue;
        const p = at(20 + i * 8 + noise(i + 5, seed) * 4 + k * 30, (i & 1 ? 1 : -1) * (2.4 + 2.6 * noise(i + 3, seed) * (1 + k)));
        ctx.fillStyle = i % 3 ? pal[2] : pal[1];
        ctx.fillRect(Math.round(p.x), Math.round(p.y), i % 3 ? DOT : DOT * 2, DOT);
      }
      if (k < 0.55) { const g = fsnap(24 * (1 - k) * dim), gx = fsnap(x), gy = fsnap(y); for (const q of [[pal[2], 1, 0.5], [pal[1], 0.66, 1], [pal[0], 0.36, 1.5]]) { const l = fsnap(g * q[1]); ctx.fillStyle = q[0]; ctx.fillRect(gx - q[2] / 2, gy - l, q[2], l * 2); ctx.fillRect(gx - l, gy - q[2] / 2, l * 2, q[2]); } }
    } else if (kind === 'grenade') {   // a launcher thumps: one short glow, then a round belch of smoke
      if (k < 0.4) { tongue(x, y, ang, 40 * (1 - k) * dim, 13, pal, seed); fdisc(x, y, 8 * (1 - k) * dim, pal[1]); fdisc(x, y, 5 * (1 - k) * dim, pal[0]); }
      const drift = h.groundVx() * k * MUZZLE_T.grenade * 0.7;
      paintSmoke([0, 1, 2].map(function (i) {
        const p = at(6 + i * 9 + k * 16, (i - 1) * (3 + k * 9)), r = 7 + k * 8 - i;
        return [p.x + drift, p.y - k * 24, r, r * 0.9, ramp01(k * 1.3 - 0.3), ramp01(k * 1.5 - 0.6), seed + i * 7];   // up and back, over the shooter's head rather than across the chest
      }), 0.95 * (1 - k * k), POWDER, 1);
    } else if (kind === 'gunner') {   // ignea's belt-fed gun: a short flame, three different pictures that change from step to step
      const set = seed % 3, s2 = seed + step * 13, cool = Math.min(step, 1);
      smokeAfter(0.05, 24, 4.2);
      if (step < 3) {
        const m = [1, 0.72, 0.3][step] * dim, peak = step < 2 ? 3.4 : 2.2;
        if (set === 0) for (const way of [-1, 1]) blade(x, y, ang + way * 0.22, 30 * m * (0.85 + 0.3 * noise(way + 3, s2)), peak, 7, pal, s2 + way * 5, cool);
        else if (set === 1) { blade(x, y, ang, 37 * m, peak + 1, 9, pal, s2, cool); if (step < 2) blade(x, y, ang - 1.0, 16 * m, 2.6, 4, pal, s2 + 1, cool); }
        else { blade(x, y, ang, 24 * m, peak + 1.6, 7, pal, s2, cool); if (step < 2) for (const way of [-1, 1]) blade(x, y, ang + way * 0.75, 17 * m, 2.6, 5, pal, s2 + way * 7, cool); }
      }
    } else if (kind === 'hordea') {   // the rifle's shape, smaller and tighter
      smokeAfter(0.05, 28, 4.6);
      if (step < 3) burst(x, y, ang, step, [46 * dim, 34 * dim, 12 * dim], [11 * dim, 8 * dim, 0], 1.2, 3.2, 9, pal, seed);
    } else if (kind === 'aparine') {   // a small flame and a lot of smoke
      smokeAfter(0.03, 36, 5 + 6.5 * ramp01(t / 0.16));   // starts thin at the muzzle and swells, never a ball
      if (step < 2) burst(x, y, ang, step, [19 * dim, 13 * dim], [9 * dim, 6 * dim], 1.1, 4.8, 6, pal, seed);
    } else if (kind === 'turret') {   // two barrels of the cluster taking turns
      const lead = seed % 2 ? 1 : -1;
      smokeAfter(0.06, 20, 4.2);
      if (step < 3) burst(x - sa * lead, y + ca * lead, ang, step, [30 * dim, 21 * dim, 9 * dim], [10 * dim, 7 * dim, 0], 1.25, 3.2, 7, pal, seed);
    } else {   // pistol (and any gun without its own): a short three-point star, then a wisp out of the muzzle
      const m = (kind === 'pistol' ? 1 : 0.75) * dim;
      smokeAfter(0.04, 24, 5);
      if (step < 3) burst(x, y, ang, step, [30 * m, 22 * m, 9 * m], [14 * m, 9 * m, 0], 0.95, 4.2, 8, pal, seed);
    }
    ctx.restore();
  }
  function drawLeak(kind, x, y, k, burning, rise) {
    if (kind !== 'rifle' && kind !== 'shotgun') k = lightAge(kind, k);
    if (!(k < 0.5) || NO_FIRE[kind]) return;
    const pal = burning ? BURN : kind === 'sniper' ? COLD : FIRE, s = (1 - k * 2) * (h.flashMul() >= 1 ? 1 : 0.6);
    const big = (kind === 'shotgun' ? 1.25 : kind === 'rifle' || kind === 'sniper' ? 1.1 : 1) * Math.max(0.45, Math.min(1.25, rise / 42));
    ctx.save();
    ctx.globalAlpha = 0.22 * s; fdisc(x + 12 * big, y - 14, 30 * big, pal[1]);
    ctx.globalAlpha = 0.36 * s; fdisc(x + 10 * big, y - 14, 18 * big, pal[0]);
    ctx.globalAlpha = Math.min(1, 1.8 * s);
    for (const [col, fat, reach] of [[pal[2], 4, 1], [pal[1], 0, 0.82], [pal[0], -4, 0.6]]) {
      ctx.fillStyle = col;
      for (const t of [[0.05, 46, 12], [0.6, 40, 10], [1.1, 36, 8]]) {
        const dx = Math.sin(t[0]), dy = -Math.cos(t[0]), len = t[1] * big * reach;
        for (let d = 0; d < len; d += 1) {
          const w = Math.max(1, fsnap((t[2] * big + fat) * (1 - d / len)));
          ctx.fillRect(fsnap(x + dx * d - w / 2), fsnap(y + dy * d - w / 2), w, w);
        }
      }
    }
    ctx.restore();
  }

  const api = { reset: reset, update: update, drawLit: drawLit, rim: rim, lit: lit, drawMount: drawMount, drawBox: drawBox, drawWelder: drawWelder, drawLamp: drawLamp,
                drawBeam: drawBeam, lamplit: lamplit, drawMark: drawMark, spray: spray, drawFlame: drawFlame, drawRope: drawRope, drawRopeFront: drawRopeFront, drawDart: drawDart, hasRope: hasRope, drawGusts: drawGusts, drawLob: drawLob, boom: boom, drawScorch: drawScorch, drawBooms: drawBooms,
                muzzleTime: muzzleTime, drawMuzzle: drawMuzzle, drawLeak: drawLeak, contact: contact, drawContacts: drawContacts, jolt: jolt };
  Object.keys(api).forEach(function (k) { const f = api[k]; api[k] = function () { ctx = h.ctx(); return f.apply(null, arguments); }; });
  return api;
}
