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
import { planBoom, drawBoom, prewarm, KINDS } from './fxboom.js';
import { drawLump } from './fxsheet.js?v=0.11a';
import { drawStream, warmStream } from './fxflame.js?v=0.11a';
import { dotsOf, widthOf, heightOf, put, putPart } from './dots.js';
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
  function drawMark(x, y, rw, rh, time, col) {
    const half = markHalf(rw, rh) + Math.round(Math.sin(time * 6) * 2), arm = Math.max(6, Math.round(half * 0.4));
    const cx = Math.round(x), cy = Math.round(y);
    [[1, 'rgba(30,20,24,0.7)'], [0, col]].forEach(function (k) {   // a dark 1px edge first, then the 3px bracket
      ctx.fillStyle = k[1];
      const o = k[0];
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
        const px = cx + d[0] * half, py = cy + d[1] * half;
        ctx.fillRect((d[0] < 0 ? px : px - arm) - o, (d[1] < 0 ? py : py - 3) - o, arm + 2 * o, 3 + 2 * o);
        ctx.fillRect((d[0] < 0 ? px : px - 3) - o, (d[1] < 0 ? py : py - arm) - o, 3 + 2 * o, arm + 2 * o);
      });
    });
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
    const at = function (u) { const v = 1 - u; return { x: v * v * m.x + 2 * v * u * c1x + u * u * E.x, y: v * v * m.y + 2 * v * u * c1y + u * u * E.y }; };
    const puffs = [];
    if (grow >= 0.7) {
      const vx = h.groundVx();
      for (let k = 0; k < 9; k++) {   // dark smoke rolling off the top of the fire ball, swept back and thinning as it climbs
        const ph = (clock * 1.1 + k / 9) % 1;
        puffs.push({ x: E.x - 24 + (noise(k, 14) - 0.5) * 40 * (0.5 + ph) + Math.min(vx, 260) * ph * ph * 0.34, y: E.y - 42 - ph * 64 + (noise(k, 12) - 0.5) * 10, r: 9 + ph * 13, ph: ph, v: k });
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 90);
    gr.addColorStop(0, 'rgba(255,160,60,' + (0.3 * fade).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = gr; ctx.fillRect(m.x - 90, m.y - 90, 180, 180);
    ctx.fillStyle = 'rgba(255,120,40,' + (0.12 * fade * grow).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(E.x - ux * reach * 0.25, D.FIELD.groundY - 3, reach * 0.42, 9, 0, 0, Math.PI * 2); ctx.fill();   // the floor below lights up
    ctx.restore();
    if (puffs.length) {
      ctx.save();
      puffs.sort(function (p, q) { return q.ph - p.ph; });
      for (const p of puffs) {
        ctx.globalAlpha = fade * 0.88 * Math.min(1, (1 - p.ph) * 1.6);
        drawLump(ctx, p.ph < 0.55 ? 'smoke1' : 'smoke0', p.v, p.x, p.y, p.r, false);
      }
      ctx.restore();
    }
    drawStream(ctx, { m: m, c: { x: c1x, y: c1y }, e: E, clock: clock, grow: grow, fade: fade, coarse: h.coarse, W: D.SCREEN.W, H: D.SCREEN.H, noise: noise, vnoise: vnoise });
    for (let i = 0; i < 16; i++) {   // sparks: short streaks thrown along the jet, falling away from it
      const sp = 1.4 + noise(i, 5), u = (noise(i, 3) + clock * sp) % 1, k = noise(i, Math.floor(clock * sp + noise(i, 3))) - 0.5;
      if (u > grow) continue;
      const p = at(u), side = k * (26 + u * 90), x = p.x - uy * side, y = p.y + ux * side - u * 12;
      ctx.globalAlpha = fade * (1 - u * 0.7);
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = j < 2 ? (i % 3 ? '#ffd45a' : '#fffbe2') : '#f36f1e';
        ctx.fillRect(Math.round((x - ux * j) * 2) / 2, Math.round((y - uy * j) * 2) / 2, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function ropeLine(x0, y0, x1, y1, sag, taut, run) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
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
  const HORN = { mouth: 18, max: 124, grow: 0.42, gap: 46 };   // half heights and the spacing of the three bows (px)
  function soundFront(x0, yc, half, bulge, wide, alpha) {
    const ground = D.FIELD.groundY;
    for (let y = snap(yc - half); y <= Math.min(ground - 4, yc + half); y += PX) {
      const u = (y - yc) / half;
      const x = snap(x0 - bulge * u * u), a = alpha * (1 - 0.55 * u * u * u * u);   // only the very ends fade
      ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#4a2c22'; ctx.fillRect(x - PX, y, PX, PX); ctx.fillRect(x + wide, y, PX, PX);
      ctx.globalAlpha = a; ctx.fillStyle = '#ffeec4'; ctx.fillRect(x, y, wide, PX);
    }
    ctx.globalAlpha = 1;
  }
  function drawKnocks() {
    for (const k of knocks) {
      const q = k.t / k.life, c = h.center(k.e), x = c.x - (k.e.w || 60) / 2, y = c.y;
      ctx.globalAlpha = 1 - q * q;
      const r = 10 + q * 20;
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass ? '#fff6d0' : '#2a1712';
        for (let a = -1; a <= 1; a += 2 / r) {
          const px = snap(x + 10 - Math.cos(a) * r), py = snap(y + Math.sin(a) * r), thick = Math.abs(a) < 0.55 ? PX * 3 : PX * 2;
          if (pass) ctx.fillRect(px, py, thick, PX); else ctx.fillRect(px - PX, py - PX, thick + PX * 2, PX * 3);
        }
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
        const hk = Math.min(HORN.max, HORN.mouth + rr * HORN.grow), thin = 1 - 0.4 * (hk - HORN.mouth) / (HORN.max - HORN.mouth);
        soundFront(g.x - k * HORN.gap, mouth, hk, Math.min(rr, hk * 0.5), k ? PX * 2 : PX * 3, (1 - k * 0.26) * thin * (0.45 + 0.55 * far));
      }
      if (r > 110 && r < 420) for (let k = 0; k < 3; k++) {   // ripples still leaving the trumpet mouth, after the bows are gone
        const at = (clock * 190 + k * 24) % 72;
        soundFront(g.x0 + 4 + at, mouth, HORN.mouth + at * 0.35, 4 + at * 0.14, PX, (1 - at / 80) * 0.75 * (1 - r / 900));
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
    if (kind === 'grenade') {
      let t = trails.get(key);
      if (!t) { t = []; trails.set(key, t); }
      if (!t.length || clock - t[t.length - 1].at >= 0.03) t.push({ x: x, y: y, at: clock, seed: t.length * 3 + Math.floor(x) });
      while (t.length && clock - t[0].at > TRAIL) t.shift();
      const vx = h.groundVx(), list = t.map(function (p) {
        const age = clock - p.at, k = age / TRAIL, r = 5 + k * 9;
        return [p.x - 6 + vx * age * 0.9, p.y - k * 6, r, r * 0.9, ramp01(k * 1.3 - 0.3), ramp01(k * 1.4 - 0.5), p.seed];
      });
      paintSmoke(list, 0.85, POWDER);
      heatGlow(x, y, 26, 0.6 + 0.2 * Math.sin(clock * 40), '255,150,60');   // the shell keeps its size; the hot light round it is what the eye follows
    }
    const sheet = img(kind === 'grenade' ? 'grenade_shell' : '');
    if (sheet) { const w = heightOf(sheet), f = Math.floor(clock * 10) % 4; putPart(ctx, lit(sheet), f * w, 0, w, w, Math.round(x - w / 2), Math.round(y - w / 2)); return true; }
    const L = LOOSE[kind], pic = L && img(L[0]);
    if (!pic) return false;
    if (kind === 'fuelcan') { drawTumblingCan(pic, L, x, y, u * 4.2); return true; }
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); put(ctx, pic, -L[1], -L[2]); ctx.restore();
    return true;
  }
  let canCv = null;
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
    put(ctx, Object.assign(canCv, { dots: n }), Math.round(x) - mid, Math.round(y) - mid);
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

  function boom(x, y, r, big, kind) {
    const k = KINDS[kind] ? kind : big ? 'fuel' : 'bomb', seed = ((x * 7 + y * 13) | 0) % 97 + (boomN = (boomN + 1) % 1000) * 31;
    booms.push({ x: x, y: y, r: r, big: !!big, t: 0, life: KINDS[k].stay, seed: seed, plan: planBoom(x, y, r, k, seed, D.FIELD.groundY) });
    if (booms.length > 14) booms.shift();
  }
  function drawScorch() {
    if (!booms.length) return;
    const ground = D.FIELD.groundY, vx = h.groundVx();
    for (const e of booms) {
      if (e.y < ground - 96 || e.plan.kind === 'mini') continue;
      const x = Math.round(e.x + vx * e.t), a = ramp01((e.life - e.t) / 0.5), rx = e.r * 0.52, ry = Math.max(6, Math.round(rx * 0.2));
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
    for (const e of booms) drawBoom(ctx, e.plan, e.t, o);
  }

  const CONTACT = { hit: { life: 0.16, r: 17 }, break: { life: 0.26, r: 30 }, up: { life: 0.3, r: 0, wait: 0.2 } };   // `wait`: a new plate slides in for 0.2 s first
  function contact(kind, x, y) {
    const c = CONTACT[kind];
    if (!c) return;
    if (kind === 'hit') {   // several mouths on one plate: one spark at a time, never twice on the same dot
      if (fenceQuiet > 0) return;
      fenceQuiet = 0.22; y += [-16, 8, -4, 18][fenceN++ % 4];
    }
    contacts.push({ kind: kind, x: x, y: y, t: -(c.wait || 0), life: c.life, r: c.r });
    if (contacts.length > 6) contacts.shift();
  }
  function star(x, y, r, col, width) {
    ctx.strokeStyle = col; ctx.lineWidth = width; ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = 0.3 + i * Math.PI / 4, L = i % 2 ? r * 0.6 : r;
      ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
    }
    ctx.stroke();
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
      } else {   // metal struck: a spark star on the outer face and the face ringing
        const r = c.r * (0.6 + 0.4 * k);
        ctx.globalAlpha = (1 - k * k) * soft;
        star(c.x, c.y, r, 'rgba(40,24,20,0.8)', 5);
        star(c.x, c.y, r, '#ffe39a', 2.5);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(snap(c.x) - PX * 2, snap(c.y) - PX * 2, PX * 4, PX * 4);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.5 + 8 * k, r + 16 * k, 0, -1.1, 1.1); ctx.stroke();
      }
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
    for (const e of booms) e.t += dt;
    booms = booms.filter(function (e) { return e.t < e.life; });
    for (const k of knocks) k.t += dt;
    knocks = knocks.filter(function (k) { return k.t < k.life && !k.e.dead; });
    if (puffs.length) { const vx = h.groundVx(); for (const p of puffs) { p.t += dt; p.x += vx * dt * 0.9; } puffs = puffs.filter(function (p) { return p.t < p.life; }); }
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

  const MUZZLE_T = { pistol: 0.11, shotgun: 0.3, rifle: 0.12, harpoon: 0.32, sniper: 0.15, comp: 0.09, turret: 0.1, grenade: 0.3 };
  const FIRE = ['#fff8e0', '#ffd24a', '#ff7a2a', '#b83c1c'], BURN = ['#fff0d0', '#ffa23a', '#e8421c', '#8a1d12'], COLD = ['#ffffff', '#d4ecff', '#8cc4ff', '#4a7fd0'];
  const MUZZLE_GLOW = { pistol: 40, shotgun: 74, rifle: 56, sniper: 60, comp: 32, turret: 44, grenade: 58 };   // reach of the light on the air round the muzzle (px)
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
  function dots(x, y, ang, u0, u1, vh, pick) {
    const ca = Math.cos(ang), sa = Math.sin(ang), xs = [x + ca * u0 + sa * vh, x + ca * u0 - sa * vh, x + ca * u1 + sa * vh, x + ca * u1 - sa * vh], ys = [y + sa * u0 - ca * vh, y + sa * u0 + ca * vh, y + sa * u1 - ca * vh, y + sa * u1 + ca * vh];
    const x0 = fsnap(Math.min(xs[0], xs[1], xs[2], xs[3])), x1 = Math.max(xs[0], xs[1], xs[2], xs[3]), y1 = Math.max(ys[0], ys[1], ys[2], ys[3]);
    for (let py = fsnap(Math.min(ys[0], ys[1], ys[2], ys[3])); py <= y1; py += MP) {
      let run = null, from = 0, n = 0;
      for (let px = x0; px <= x1 + MP; px += MP) {
        const dx = px + MP / 2 - x, dy = py + MP / 2 - y, col = px <= x1 ? pick(dx * ca + dy * sa, dy * ca - dx * sa) : null;
        if (col === run && n < MRUN) { n++; continue; }
        if (run) { ctx.fillStyle = run; ctx.fillRect(from, py, n * MP, MP); }
        run = col; from = px; n = 1;
      }
    }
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
  function smoke(x, y, r, alpha, seed, tone) {
    if (alpha <= 0.02 || r < 1) return;
    ctx.globalAlpha = alpha;
    const puffs = [[0, 0, 0.8], [-0.45, 0.2, 0.55], [0.5, 0.12 - 0.3 * noise(seed, 3), 0.55]];
    dots(x, y, 0, -r * 1.1, r * 1.1, r * 1.1, function (u, v) {
      let best = 9, lift = 0;
      for (let i = 0; i < puffs.length; i++) {
        const q = puffs[i], du = u - q[0] * r, dv = v - q[1] * r;
        let d = Math.sqrt(du * du + dv * dv) / (q[2] * r);
        if (d > 0.75 && d < 1.25) { const turn = Math.atan2(dv, du); d /= 1 + 0.13 * Math.sin(turn * 5 + seed + i * 2) + 0.08 * Math.sin(turn * 9 - seed); }   // a lumpy edge, not a disc
        if (d < best) { best = d; lift = dv / (q[2] * r) + du / (q[2] * r) * 0.4; }
      }
      return best > 1 ? null : best > 0.82 && lift > 0.2 ? SMOKE_EDGE : lift < -0.55 ? SMOKE_LIT : lift < 0.1 ? tone[0] : tone[1];
    });
    ctx.globalAlpha = 1;
  }
  const SMOKE_LIT = '#d6c8b0', SMOKE_EDGE = '#57484a';
  function drawMuzzle(kind, x, y, ang, k, seed, burning) {
    if (!(k < 1)) return;
    const f = h.flashMul(), dim = f >= 1 ? 1 : 0.7, pal = burning ? BURN : kind === 'sniper' ? COLD : FIRE;
    const ca = Math.cos(ang), sa = Math.sin(ang), at = function (u, v) { return { x: x + ca * u - sa * v, y: y + sa * u + ca * v }; };
    if (kind !== 'harpoon' && k < 0.6) { const p = at(MUZZLE_GLOW[kind] * 0.35 || 9, 0); heatGlow(p.x, p.y, (MUZZLE_GLOW[kind] || MUZZLE_GLOW.comp) * (1 - k * 0.5), 0.6 * (1 - k), kind === 'sniper' && !burning ? '140,196,255' : '255,160,70'); }
    ctx.save();
    if (kind === 'harpoon') {   // no fire: the line gun vents pressed gas sideways and back. fix-4 (6): round puffs that drift back with the ground
      const grow = Math.sqrt(k), drift = h.groundVx() * k * MUZZLE_T.harpoon * 0.9;
      paintSmoke([[-4, 8 + grow * 22, 7], [-4, -(8 + grow * 22), 7], [10 + grow * 24, 0, 6], [-10 - grow * 20, -4, 5]].map(function (p, i) {
        const q = at(p[0], p[1]), r = (p[2] + grow * 7) * dim;
        return [q.x + drift, q.y - k * 8, r, r * 0.9, ramp01(k * 1.4 - 0.4), ramp01(k * 1.5 - 0.6), seed + i * 5];
      }), 0.9 * (1 - k * k), VENT, 1);
      if (k < 0.22) tongue(x, y, ang, 20 * dim, 7, COLD, seed);
    } else if (kind === 'shotgun') {   // a wide fan with stray pellets of fire, then a fat cloud
      if (k < 0.42) {
        const reach = 74 * (0.78 + k * 0.7) * dim, hot = k < 0.2;
        const jag = []; for (let i = 0; i < 18; i++) jag.push(noise(i, seed));
        const far = reach * reach * 1.11;
        dots(x, y, ang, -4, reach + 8, reach * 0.8, function (u, v) {
          const r2 = u * u + v * v;
          if (r2 < 36) return hot ? pal[0] : pal[1];
          if (r2 > far || u <= 0 || v > u * 0.92 || -v > u * 0.92) return null;   // most of the box is empty: leave before the slow sums
          const r = Math.sqrt(r2), a = Math.atan2(v, u);
          if (Math.abs(a) > 0.74) return null;
          const n = (a + 1) * 9, i = Math.floor(n), f = n - i, end = reach * (0.5 + 0.55 * (jag[i] * (1 - f) + jag[i + 1] * f)) * (1 - Math.abs(a) * 0.35), t = r / end;
          return t > 1 ? null : (1 - t) * end < 1.4 ? pal[3] : hot && t < 0.45 && Math.abs(a) < 0.38 ? pal[0] : t < 0.7 && Math.abs(a) < 0.5 ? pal[1] : pal[2];
        });
      }
      if (k < 0.7) for (let i = 0; i < 9; i++) {
        const a = (noise(i, seed) - 0.5) * 1.15, r = 34 + noise(i + 7, seed) * 30 + k * 70, c = Math.cos(a) * r, s = Math.sin(a) * r, p = at(c, s);
        const n = k < 0.4 ? 5 : 3; for (let d = 0; d < n; d++) { ctx.fillStyle = d > n - 2 ? pal[0] : d > 1 ? pal[1] : pal[2]; ctx.fillRect(fsnap(p.x + Math.cos(a) * d), fsnap(p.y + Math.sin(a) * d), 1, 1); }
      }
      if (k > 0.22) for (let i = 0; i < 3; i++) { const p = at(14 + i * 13 + k * 12, (i - 1) * 8); smoke(p.x, p.y - (k - 0.22) * 20, 7 + i + k * 7, (1 - k) * 0.85, seed + i * 3, ['#b9a894', '#7d6e63']); }
    } else if (kind === 'rifle') {   // a long thin lance and two short jets out of the muzzle brake
      const s = k < 0.45 ? 1 : k < 0.75 ? 0.7 : 0;
      if (s) { if (k < 0.55) { tongue(x, y, ang - 1.4, 26 * s * dim, 4.6, pal, seed + 1); tongue(x, y, ang + 1.4, 26 * s * dim, 4.6, pal, seed + 2); } tongue(x, y, ang, 80 * s * dim, 7, pal, seed); if (k < 0.3) { fdisc(x, y, 6, pal[1]); fdisc(x, y, 4.5, pal[0]); } }
      else smoke(x + ca * 20, y + sa * 20 - 3, 7, 0.7 * (1 - k) * 3, seed, ['#b9a894', '#7d6e63']);
    } else if (kind === 'sniper') {   // cold white needle with a cross glint
      const s = k < 0.4 ? 1 : k < 0.7 ? 0.65 : 0.35;
      tongue(x, y, ang, 74 * s * dim, 4.6, pal, seed);
      if (k < 0.55) { const g = fsnap(24 * (1 - k) * dim), gx = fsnap(x), gy = fsnap(y); for (const q of [[pal[2], 1, 0.5], [pal[1], 0.66, 1], [pal[0], 0.36, 1.5]]) { const l = fsnap(g * q[1]); ctx.fillStyle = q[0]; ctx.fillRect(gx - q[2] / 2, gy - l, q[2], l * 2); ctx.fillRect(gx - l, gy - q[2] / 2, l * 2, q[2]); } fdisc(x, y, 4, pal[0]); }
    } else if (kind === 'grenade') {   // a launcher thumps: one short glow, then a round belch of smoke
      if (k < 0.4) { tongue(x, y, ang, 40 * (1 - k) * dim, 13, pal, seed); fdisc(x, y, 8 * (1 - k) * dim, pal[1]); fdisc(x, y, 5 * (1 - k) * dim, pal[0]); }
      const drift = h.groundVx() * k * MUZZLE_T.grenade * 0.7;
      paintSmoke([0, 1, 2].map(function (i) {
        const p = at(6 + i * 9 + k * 16, (i - 1) * (3 + k * 9)), r = 7 + k * 8 - i;
        return [p.x + drift, p.y - k * 24, r, r * 0.9, ramp01(k * 1.3 - 0.3), ramp01(k * 1.5 - 0.6), seed + i * 7];   // up and back, over the shooter's head rather than across the chest
      }), 0.95 * (1 - k * k), POWDER, 1);
    } else if (kind === 'turret') {   // two barrels taking turns
      const lead = seed % 2 ? 1 : -1, s = k < 0.5 ? 1 : 0.6;
      tongue(x - sa * 4 * lead, y + ca * 4 * lead, ang, 34 * s * dim, 7, pal, seed);
      tongue(x + sa * 4 * lead, y - ca * 4 * lead, ang, 18 * s * dim, 5, pal, seed + 3);
    } else {   // pistol and the companions' side arms: a small three-point star, then a wisp
      const s = (kind === 'pistol' ? 1 : 0.75) * (k < 0.4 ? 1 : k < 0.7 ? 0.7 : 0) * dim;
      if (s) { tongue(x, y, ang - 1.0, 13 * s, 4.4, pal, seed + 1); tongue(x, y, ang + 1.0, 13 * s, 4.4, pal, seed + 2); tongue(x, y, ang, 36 * s, 9, pal, seed); fdisc(x + Math.cos(ang) * 3, y + Math.sin(ang) * 3, 4 * s, pal[0]); }
      else if (kind === 'pistol') smoke(x + ca * 9, y + sa * 9 - (k - 0.7) * 14, 5, 0.6 * (1 - k) * 3, seed, ['#b9a894', '#7d6e63']);
    }
    ctx.restore();
  }
  function drawLeak(kind, x, y, k, burning, rise) {
    if (!(k < 0.5) || kind === 'harpoon') return;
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
                muzzleTime: muzzleTime, drawMuzzle: drawMuzzle, drawLeak: drawLeak, contact: contact, drawContacts: drawContacts };
  Object.keys(api).forEach(function (k) { const f = api[k]; api[k] = function () { ctx = h.ctx(); return f.apply(null, arguments); }; });
  return api;
}
