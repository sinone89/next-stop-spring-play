import * as ART from './hd3dart.js?v=0.21';
import * as K from './hd3dstkit.js?v=0.21';
import { lift } from './hd3dtunneldress.js?v=0.21';

export const BAYS = 8;
export const artReady = K.ready;   // the station pieces: without them the insides are painted bare

const OUT = '#121018';
const WALL = ['#322f3c', '#36323f', '#2e2b37'], W_HI = '#443f50', MORTAR = '#1f1d28';
const STONE = ['#4b4655', '#524c5c', '#454050'], ST_HI = '#6d667a', ST_LO = '#2b2833';
const TILE = ['#3b464d', '#435057', '#374148'], TILE_HI = '#566469', GROUT = '#22252c';
const IRON = ['#45414e', '#6b6576', '#282530'], RUST = ['#57403a', '#765849', '#35272a'], WOOD = ['#4b3d35', '#665247', '#2e2625'];
const RED = ['#5c3438', '#7c4a4a', '#3a242b'], TEAL = ['#34494c', '#4a6466', '#233135'], OLIVE = ['#45473a', '#60614c', '#2c2e28'];
const NIGHT = '#0f0e16', FAR = ['#1a1924', '#262533', '#343244'], WARM = '#b98c4e', PALE = '#8fa6bd';

const LAYOUT = {
  tank:    ['shutter', 'pipes', 'freight', 'brick', 'cistern', 'luggage', 'stairs', 'collapse'],
  market:  ['shutter', 'stall', 'luggage', 'brick', 'tent', 'freight', 'stairs', 'goods'],
  mine:    ['freight', 'adit', 'brick', 'timber', 'shutter', 'orecart', 'luggage', 'collapse'],
  signal:  ['switch', 'shutter', 'luggage', 'radio', 'brick', 'freight', 'stairs', 'relay'],
  green:   ['garden', 'brick', 'freight', 'roots', 'shutter', 'luggage', 'glass', 'stairs'],
};
const PLAIN = ['shutter', 'collapse', 'freight', 'brick', 'pipes', 'luggage', 'stairs', 'goods'];

export function hallArt(W, H, id) {
  const P = ART.sheet(W, H), x = P.x, r = ART.seeded(1203), BW = W / BAYS;
  const u = H / 432, a = Math.round(BW * 0.39), top = Math.round(46 * u), ys = Math.round(122 * u), ry = ys - top, yf = Math.round(360 * u);
  const R = (px, py, w, h, c) => P.rect(px, py, w, h, c);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const solid = (px, py, w, h, [base, hi, lo], out = OUT) => {
    R(px - 1, py - 1, w + 2, h + 2, out); R(px, py, w, h, base);
    R(px, py, w, 1, hi); R(px, py, 1, h - 1, hi); R(px + 1, py + h - 2, w - 1, 2, lo); R(px + w - 2, py + 1, 2, h - 1, lo);
  };
  const piece = (name, px, foot, dim = 0.5, flip = false) => {   // a station piece standing on 'foot', pushed back into the dark
    if (!K.ready()) return;
    const q = K.rect(name); if (!q) return;
    const c = document.createElement('canvas'); c.width = q.w; c.height = q.h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (flip) { g.translate(q.w, 0); g.scale(-1, 1); }
    g.drawImage(K.canvas(), q.x, q.y, q.w, q.h, 0, 0, q.w, q.h);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(17,16,30,' + dim + ')'; g.fillRect(0, 0, q.w, q.h);
    x.drawImage(c, Math.round(px), Math.round(foot - q.h));
  };
  const cable = (x0, y0, x1, y1, sag, col = OUT, th = 2) => {
    const n = Math.ceil(Math.abs(x1 - x0) + Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) { const t = i / n; R(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t), th, th, col); }
  };
  const pipeH = (x0, x1, y, d, [base, hi, lo], joint = 96) => {
    R(x0, y - 1, x1 - x0, d + 2, OUT); R(x0, y, x1 - x0, d, base);
    R(x0, y + Math.round(d * 0.18), x1 - x0, Math.max(1, d * 0.2), hi); R(x0, y + Math.round(d * 0.66), x1 - x0, d - Math.round(d * 0.66), lo);
    for (let j = x0 + joint * 0.4; j < x1 - 8; j += joint) { solid(j, y - 3, 8, d + 6, [base, hi, lo]); R(j + 2, y - 1, 2, 2, hi); R(j + 2, y + d - 1, 2, 2, hi); }
  };
  const pipeV = (px, y0, y1, d, [base, hi, lo]) => {
    R(px - 1, y0, d + 2, y1 - y0, OUT); R(px, y0, d, y1 - y0, base);
    R(px + Math.round(d * 0.18), y0, Math.max(1, d * 0.2), y1 - y0, hi); R(px + Math.round(d * 0.66), y0, d - Math.round(d * 0.66), y1 - y0, lo);
    for (let j = y0 + 30; j < y1 - 6; j += 72) solid(px - 3, j, d + 6, 6, [base, hi, lo]);
  };
  const lamp = (px, py, col, glow, rx = 30, gy = 24) => {   // a small shaded bulb and its round pool
    ART.glowSpot(P, px, py + 8, rx, gy, glow, 0.2);
    R(px - 5, py - 3, 11, 4, OUT); R(px - 3, py - 2, 7, 2, IRON[1]); R(px - 2, py + 1, 5, 4, col); R(px - 1, py + 1, 2, 2, '#f0dcb0');
  };
  const suitcase = (px, foot, w, h, col) => {
    solid(px, foot - h, w, h, col);
    R(px + w * 0.22, foot - h, 2, h - 2, col[2]); R(px + w * 0.74, foot - h, 2, h - 2, col[2]);
    R(px + w / 2 - 5, foot - h - 4, 10, 1, OUT); R(px + w / 2 - 5, foot - h - 3, 2, 3, OUT); R(px + w / 2 + 3, foot - h - 3, 2, 3, OUT);
    R(px + w / 2 - 2, foot - h + 3, 4, 3, '#9a8660');
  };
  const floorAt = (x0, x1, y) => {   // the floor inside a side room: a lit lip and a few stones
    R(x0, y, x1 - x0, yf - y, '#1d1b26'); R(x0, y, x1 - x0, 2, FAR[2]);
    for (let i = 0; i < (x1 - x0) / 7; i++) R(x0 + r() * (x1 - x0 - 3), y + 4 + r() * (yf - y - 6), 2 + r() * 4, 2, r() < 0.5 ? FAR[0] : FAR[1]);
  };
  const shape = (pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); };
  const stone = (px, py, s, [base, hi, lo]) => {   // one broken stone: outline, body, a lit top and a shaded foot
    const pts = [], turn = r() * 3;
    for (let k = 0; k < 6; k++) { const an = turn + (k / 6) * Math.PI * 2, rr = s * (0.7 + r() * 0.55); pts.push([Math.round(px + Math.cos(an) * rr), Math.round(py + Math.sin(an) * rr * 0.72)]); }
    shape(pts.map((p) => [px + (p[0] - px) * 1.14 + Math.sign(p[0] - px), py + (p[1] - py) * 1.14 + Math.sign(p[1] - py)]), OUT);
    shape(pts, base);
    x.save(); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.clip();
    R(px - s * 1.4, py - s * 1.2, s * 2.8, s * 0.8, hi); R(px - s * 1.4, py + s * 0.25, s * 2.8, s, lo); x.restore();
  };
  const backWall = (l, w) => {   // the far layer: courses of a dim wall
    R(l, top, w, yf - top, '#181721');
    for (let y = top + 6, j = 0; y < yf; y += 11, j++) { R(l, y, w, 1, NIGHT); for (let px = l + (j % 2 ? 9 : 0); px < l + w; px += 19) { R(px, y - 10, 1, 10, NIGHT); if (r() < 0.22) R(px + 2, y - 9, 15, 8, pick([FAR[0], '#1d1c28'])); } }
  };
  const door = (px, foot, w, h, lit) => {   // a doorway in the far wall
    R(px - 3, foot - h - 3, w + 6, h + 3, OUT); R(px - 2, foot - h - 2, w + 4, h + 2, FAR[2]); R(px, foot - h, w, h, NIGHT);
    if (lit) { R(px + 3, foot - h + 4, w - 9, h - 4, '#2b2630'); R(px + 3, foot - h + 4, 4, h - 4, '#54453a'); R(px + 7, foot - h + 4, 3, h - 4, '#3c3236'); }
  };

  const INSIDE = {
    shutter(cx, l, w) {
      R(l, top, w, yf - top, NIGHT);
      floorAt(l, l + w, yf - 30 * u);
      piece('crate_stack', cx + a - 52, yf - 14, 0.62); piece('barrel', cx - a + 14, yf - 18, 0.68);
      const low = Math.round(yf - 76 * u);
      R(l, low, w, 6, '#4a3a2c'); R(l, low + 6, w, 3, 'rgba(185,140,78,0.22)');
      for (let y = top, j = 0; y < low - 4; y += 9, j++) {
        R(l, y, w, 9, j % 5 === 3 ? '#3a3f49' : '#41464f'); R(l, y, w, 2, '#585e68'); R(l, y + 7, w, 2, '#22242c');
        if (r() < 0.5) R(l + r() * w * 0.8, y + 2, 8 + r() * 26, 5, r() < 0.5 ? RUST[0] : '#353942');
      }
      solid(l, low - 8, w, 8, IRON); solid(cx - 9, low - 6, 18, 4, [IRON[1], '#8a8496', IRON[2]]);
      for (const sx of [l + 4, l + w - 10]) pipeV(sx, top, low + 4, 6, IRON);
      R(cx + 14, low - 46 * u, 26, 2, OUT); R(cx + 16, low - 44 * u, 24, 2, '#5a606a');
    },
    brick(cx, l, w) {
      R(l, top, w, yf - top, '#2a2229');
      for (let y = top, j = 0; y < yf; y += 9, j++) for (let px = l - (j % 2 ? 10 : 0); px < l + w; px += 20) {
        const c = pick(['#4d383b', '#56403f', '#463339', '#503a3c']);
        R(px + 1, y + 1, 18, 7, c); R(px + 1, y + 1, 18, 1, '#6a5151'); R(px + 1, y + 7, 18, 1, '#34262c');
        if (r() < 0.07) R(px + 1, y + 1, 18, 7, '#5d585f');
      }
      const hx = cx + a * 0.34, hy = yf - 44 * u;
      ART.ragged(P, r, hx, hy, 30, 40 * u, OUT, 4); ART.ragged(P, r, hx, hy + 4, 23, 31 * u, NIGHT, 4);
      cable(hx - 16, hy - 8, hx + 14, hy + 22, 3, FAR[1], 4);
      for (let i = 0; i < 12; i++) solid(hx - 34 + r() * 62, yf - 8 - r() * 9, 8 + r() * 9, 6, ['#4d383b', '#6a5151', '#34262c']);
      for (const [y0, y1] of [[ys + 6 * u, ys + 50 * u], [ys + 52 * u, ys + 14 * u]]) { cable(l + 6, y0, cx - 4, y1, 0, OUT, 9); cable(l + 7, y0 + 1, cx - 5, y1 + 1, 0, WOOD[0], 6); cable(l + 7, y0 + 1, cx - 5, y1 + 1, 0, WOOD[1], 2); }
    },
    luggage(cx, l, w) {
      backWall(l, w); door(cx + 8, yf - 40 * u, 40, 92 * u, true); floorAt(l, l + w, yf - 40 * u);
      const sx = l + 8, sw = Math.round(w * 0.48), cases = [RED, OLIVE, WOOD, TEAL, IRON];
      for (const px of [sx, sx + sw - 4]) pipeV(px, ys - 20 * u, yf - 12, 4, IRON);
      for (let k = 0; k < 4; k++) {
        const sy = Math.round(ys + (14 + k * 56) * u);
        let px = sx + 7;
        while (px < sx + sw - 24) { const cw = 18 + Math.round(r() * 16), ch = 13 + Math.round(r() * 17); if (px + cw > sx + sw - 6) break; suitcase(px, sy, cw, ch * u, pick(cases)); px += cw + 3; }
        solid(sx - 2, sy, sw + 4, 4, IRON);
      }
      suitcase(cx + 20, yf - 6, 46, 30 * u, RED); suitcase(cx + 26, yf - 37 * u, 32, 20 * u, OLIVE); suitcase(cx + 68, yf - 4, 16, 34 * u, WOOD);
      lamp(cx - 2, ys - 34 * u, WARM, '214,160,90', 46, 40);
    },
    freight(cx, l, w) {
      R(l, top, w, yf - top, NIGHT);
      for (const [k, c] of [[0.82, FAR[0]], [0.56, NIGHT], [0.4, '#161521']]) for (let px = -a * k; px < a * k; px += 3) { const t = ys + (1 - k) * 90 * u - Math.sqrt(1 - (px / (a * k)) ** 2) * ry * k; R(cx + px, t, 3, yf - t, c); }
      const water = Math.round(yf - 52 * u), cl = l + 16, cw = w - 8, ct = Math.round(water - 128 * u), ch = Math.round(108 * u);
      solid(cl, ct, cw, ch, RUST);
      for (let px = cl + 8; px < cl + cw; px += 11) { R(px, ct + 3, 1, ch - 6, RUST[2]); R(px + 1, ct + 3, 1, ch - 6, '#684b40'); }
      for (let i = 0; i < 9; i++) R(cl + r() * cw, ct + r() * ch, 3 + r() * 9, 2 + r() * 4, pick(['#3f2d2e', '#6e4a3a', '#4a3b3c']));
      for (const px of [cl + 2, cl + Math.round(cw * 0.27), cl + Math.round(cw * 0.76), cl + cw - 8]) {   // iron straps with their bolts
        solid(px, ct + 1, 6, ch - 2, IRON);
        for (let y = ct + 6; y < ct + ch - 6; y += 16) { R(px + 2, y, 2, 2, '#9a94a8'); R(px + 2, y + 2, 2, 1, OUT); R(px + 2, y + 3, 1, 4 + r() * 7, '#7a4c38'); }
      }
      cable(cl + Math.round(cw * 0.78), ct + 6, cl + cw - 9, ct + ch - 8, 0, OUT, 5); cable(cl + Math.round(cw * 0.78) + 1, ct + 7, cl + cw - 8, ct + ch - 7, 0, IRON[0], 3);
      solid(cl - 2, ct - 8, cw + 4, 8, IRON); solid(cl, ct + ch, cw, 7, IRON);
      const dx = cl + Math.round(cw * 0.34);
      R(dx - 2, ct + 4, 42, ch - 6, OUT); R(dx, ct + 6, 38, ch - 10, NIGHT); solid(dx + 24, ct + 6, 36, ch - 10, [RUST[0], RUST[1], RUST[2]]);
      cable(dx + 27, ct + 10, dx + 56, ct + ch - 10, 0, RUST[2], 3); piece('sack_big', dx + 2, ct + ch - 4, 0.6);
      solid(cl + 4, ct + ch + 8, cw - 8, 5, IRON);
      for (const wx of [cl + 16, cl + 44, cl + cw - 44, cl + cw - 16]) {
        const wy = water - 6 * u;
        for (const [rad, c] of [[14, OUT], [12, '#6b6576'], [9, '#2f2b37'], [4, '#57505f'], [2, '#9a94a8']]) { x.fillStyle = c; x.beginPath(); x.arc(wx, wy, rad, 0, 7); x.fill(); }
      }
      R(l, water, w, yf - water, '#141c2a'); R(l, water, w, 2, '#3b5266');
      for (let i = 0; i < 46; i++) { const py = water + 4 + r() * (yf - water - 8), px = l + r() * (w - 12); R(px, py, 4 + r() * 16, 1, r() < 0.3 ? '#47657c' : r() < 0.6 ? '#2a3b50' : '#3b2b34'); }
      for (const wx of [cl + 14, cl + 38, cl + cw - 52, cl + cw - 28]) for (let k = 0; k < 4; k++) R(wx - 8 + k, water + 6 + k * 7, 16 - k * 2, 3, '#0d1019');
    },
    stairs(cx, l, w) {
      backWall(l, w);
      const n = 10, sw = Math.round((w - 40) / n), sh = Math.round(16 * u), x0 = l + 12, f = yf - 6, top2 = f - n * sh;
      door(x0 + n * sw + 4, top2, 22, 62 * u, true);   // the way up ends at a door with a little light behind it
      ART.glowSpot(P, x0 + n * sw + 14, top2 - 28 * u, 34, 40 * u, '214,160,90', 0.26);
      for (let i = 0; i < n; i++) {   // stone steps: a pale tread, a dark nose under it, joints in the side
        const px = x0 + i * sw, py = f - (i + 1) * sh;
        R(px, py, l + w - px, sh, ['#34313f', '#3a3746'][i % 2]); R(px - 1, py - 1, l + w - px, 1, OUT);
        R(px, py, sw + 3, 4, '#817a92'); R(px, py, sw + 3, 1, '#a49db4'); R(px, py + 4, sw + 2, 3, '#17161f'); R(px - 1, py, 1, sh, OUT);
        for (let j = px + sw + 6 + (i % 2) * 9; j < l + w - 4; j += 24) { R(j, py + 1, 1, sh - 1, '#1f1d28'); R(j + 1, py + 1, 1, sh - 1, '#484454'); }
        R(px + sw + 3, py, l + w - px - sw - 3, 1, '#4d4859');
      }
      for (let i = 1; i < n; i += 3) pipeV(x0 + i * sw + 3, f - (i + 1) * sh - 44 * u, f - (i + 1) * sh, 4, IRON);
      cable(x0 + sw, f - 2 * sh - 40 * u, x0 + n * sw, f - n * sh - 48 * u, 0, OUT, 6); cable(x0 + sw, f - 2 * sh - 40 * u + 1, x0 + n * sw, f - n * sh - 47 * u, 0, '#8d879c', 3);
      R(l + 4, yf - 6, w - 8, 6, '#1d1b26');
    },
    pipes(cx, l, w) {
      backWall(l, w); piece('water_tank', cx - 56, yf - 36, 0.66); floorAt(l, l + w, yf - 30 * u);
      pipeV(l + 14, top, yf - 8, 13, IRON); pipeV(l + 36, top, yf - 8, 7, RUST); pipeV(l + w - 30, top, yf - 8, 17, TEAL);
      pipeH(l, l + w, Math.round(ys + 30 * u), 11, RUST, 70); pipeH(l + 20, l + w, Math.round(ys + 62 * u), 7, IRON, 60);
      pipeH(l, l + w - 24, Math.round(yf - 56 * u), 15, IRON, 84);
      piece('valve_wheel', l + w - 37, ys + 118 * u, 0.3); piece('valve_wheel', l + 6, ys + 62 * u, 0.3); piece('pipe_elbow', l + 34, yf - 6, 0.45);
      for (const [px, py] of [[cx + 26, ys + 6 * u], [l + 44, ys + 92 * u]]) { x.fillStyle = OUT; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); x.fillStyle = '#8a8e90'; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); R(px, py - 4, 2, 5, RED[0]); }
    },
    cistern(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 26 * u);
      const tl = l + 22, tw = w - 56, tt = Math.round(ys - 26 * u), tb = Math.round(yf - 40 * u);
      for (const px of [tl + 10, tl + tw - 18]) solid(px, tb, 8, yf - tb - 8, IRON);
      cable(tl + 18, tb + 4, tl + tw - 18, yf - 16, 0, IRON[2], 3); cable(tl + tw - 18, tb + 4, tl + 18, yf - 16, 0, IRON[2], 3);
      const BANDS = [[0, '#22333a'], [0.07, '#34494c'], [0.18, '#557074'], [0.3, '#4a6466'], [0.46, '#3d5457'], [0.72, '#2f4247'], [0.9, '#233135']];
      const band = (t) => { let c = BANDS[0][1]; for (const [at, col] of BANDS) if (t >= at) c = col; return c; };
      for (let i = 0; i < 14; i++) { const half = Math.round((tw / 2) * (0.2 + 0.8 * Math.sqrt((i + 1) / 14))); R(tl + tw / 2 - half - 1, tt - 15 + i, half * 2 + 2, 1, OUT); for (let px = -half; px < half; px++) R(tl + tw / 2 + px, tt - 14 + i, 1, 1, band((px + tw / 2) / tw * 0.9)); }
      solid(tl + tw / 2 - 9, tt - 20, 18, 6, IRON);
      R(tl - 1, tt - 1, tw + 2, tb - tt + 2, OUT);
      for (let px = 0; px < tw; px++) R(tl + px, tt, 1, tb - tt, band(px / tw));
      const hoop = 40 * u;
      for (let y = tt, k = 0; y < tb - 12; y += hoop, k++) {
        for (let px = tl + 12 + (k % 2) * 17; px < tl + tw - 6; px += 34) { R(px, y + 6, 1, hoop - 6, '#1d2a2e'); R(px + 1, y + 6, 1, hoop - 6, 'rgba(150,190,200,0.22)'); }
        R(tl - 3, y - 1, tw + 6, 8, OUT); for (let px = -2; px < tw + 2; px++) { const t = Math.max(0, Math.min(1, px / tw)); R(tl + px, y, 1, 2, t < 0.45 ? '#8b869a' : '#4a4556'); R(tl + px, y + 2, 1, 4, t < 0.45 ? '#57505f' : '#37323f'); }
        for (let px = tl + 5; px < tl + tw - 4; px += 11) { R(px, y + 2, 2, 2, '#a7a0b4'); R(px, y + 4, 2, 1, OUT); if (r() < 0.4) { const len = 6 + r() * 20; R(px, y + 6, 2, len, '#6e4a3a'); R(px, y + 6 + len, 1, 3, '#57403a'); } }
      }
      for (let i = 0; i < 26; i++) { const px = tl + r() * (tw - 6), y = tb - 4 - r() * r() * 34; R(px, y, 2 + r() * 5, tb - y, r() < 0.5 ? '#35483a' : '#41573f'); }   // moss at the foot
      solid(tl - 4, tb - 4, tw + 8, 7, IRON);
      R(tl + tw * 0.62 - 1, tt + 14, 9, tb - tt - 34, OUT); R(tl + tw * 0.62, tt + 15, 7, tb - tt - 36, '#22333c'); R(tl + tw * 0.62, tt + (tb - tt) * 0.55, 7, (tb - tt) * 0.45 - 21, '#4d7f96'); R(tl + tw * 0.62, tt + (tb - tt) * 0.55, 7, 2, '#9cc4d4'); R(tl + tw * 0.62 + 1, tt + 17, 1, tb - tt - 40, 'rgba(220,240,250,0.3)');
      const lx = l + w - 24;
      pipeV(lx, tt - 10, yf - 14, 3, IRON); pipeV(lx + 14, tt - 10, yf - 14, 3, IRON);
      for (let y = tt; y < yf - 20; y += 12) R(lx, y, 17, 2, IRON[1]);
      R(cx - 30, yf - 12, 56, 3, '#23374a'); R(cx - 18, yf - 11, 22, 1, '#5c7e96');
    },
    collapse(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 22 * u);
      shape([[l, yf - 6], [l, yf - 176 * u], [l + 26, yf - 158 * u], [l + 48, yf - 120 * u], [l + 86, yf - 92 * u], [l + 122, yf - 50 * u], [l + w - 14, yf - 6]], '#24212c');
      const stones = [];
      for (let i = 0; i < 64; i++) { const t = r() * r() * 0.5 + r() * 0.5, high = (1 - t) * 170 * u + 8; stones.push([l + 6 + t * (w - 12), yf - 8 - r() * high, 5 + r() * 9]); }
      stones.sort((p, q) => p[1] - q[1]);
      for (const [px, py, s] of stones) stone(px, py, s, pick([['#4a4653', '#726b83', '#2b2833'], ['#3d3a47', '#5d576c', '#24212c'], ['#544e55', '#7c737a', '#322d36'], ['#4d383b', '#6f5555', '#2f2226']]));
      for (let i = 0; i < 5; i++) { const px = l + 8 + r() * w * 0.6, py = yf - 80 * u - r() * 80 * u; cable(px, py + 30, px + 10 + r() * 20, py, 5, OUT, 4); cable(px, py + 30, px + 10 + r() * 20, py, 5, RUST[0], 2); }
      cable(l, top + 14, cx + 10, ys + 28 * u, 0, OUT, 14); cable(l, top + 15, cx + 9, ys + 28 * u, 0, IRON[0], 10); cable(l, top + 15, cx + 9, ys + 28 * u, 0, IRON[1], 2);
      piece('rubble_big', cx - 36, yf - 2, 0.4);
    },
    stall(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 30 * u);
      for (let k = 0; k < 2; k++) {
        const sy = Math.round(ys + (34 + k * 46) * u);
        solid(l + 8, sy, w - 16, 4, WOOD);
        let px = l + 12;
        for (const name of (k ? ['preserves_row', 'bottle_row', 'sack_open', 'fruit_basket'] : ['bottle_row', 'preserves_row', 'cloth_bolts', 'scale'])) { if (!K.ready() || px + K.rect(name).w > l + w - 8) break; piece(name, px, sy, 0.45); px += K.rect(name).w + 4; }
      }
      const cy = Math.round(yf - 70 * u);
      solid(l + 6, cy, w - 12, 8, WOOD);
      for (let px = l + 10; px < l + w - 10; px += 17) { R(px, cy + 9, 15, yf - cy - 18, '#33292a'); R(px, cy + 9, 1, yf - cy - 18, WOOD[1]); }
      piece('fruit_crate', cx - 58, cy, 0.4); piece('veg_tray', cx - 16, cy, 0.4); piece('crate_stack', cx + 30, yf - 4, 0.4);
      awning(l, w, ys - 8 * u, ['#5a3c40', '#6c6458']);
      lamp(cx - 26, ys + 2 * u, WARM, '214,160,90', 40, 34); lamp(cx + 34, ys + 2 * u, WARM, '214,160,90', 34, 30);
    },
    tent(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 28 * u);
      const peak = Math.round(ys - 30 * u), eave = Math.round(ys + 78 * u), foot = yf - 8, half = a - 12;
      const CLOTH = [['#765051', '#5e3f43', '#47303a', '#35242e'], ['#8a7d70', '#6f645f', '#534b4d', '#3d3840']];   // lit, body, shaded, fold
      for (let y = peak; y < eave; y++) {
        const hw = Math.round(3 + (half + 3) * Math.pow((y - peak) / (eave - peak), 1.45));
        for (let k = 0; k < 6; k++) {
          const x0 = Math.round(cx - hw + (k / 6) * hw * 2), pw = Math.round(cx - hw + ((k + 1) / 6) * hw * 2) - x0, c = CLOTH[k % 2], dim = k > 3 ? 1 : 0;
          R(x0, y, pw, 1, c[1 + dim]); R(x0, y, Math.ceil(pw * 0.28), 1, c[dim]); R(x0 + Math.round(pw * 0.74), y, pw - Math.round(pw * 0.74), 1, c[2 + dim]); R(x0, y, 1, 1, c[3]);
        }
        R(cx - hw - 2, y, 2, 1, OUT); R(cx + hw, y, 2, 1, OUT);
      }
      for (let px = -half; px < half; px++) {
        const m = (px + half) % 23, c = CLOTH[1], tone = m < 4 ? c[1] : m < 14 ? c[2] : m < 19 ? c[3] : c[2];
        R(cx + px, eave, 1, foot - eave, tone); if (m === 4) R(cx + px, eave + 12, 1, foot - eave - 16, c[0]);
      }
      R(cx - half - 2, eave, 2, foot - eave, OUT); R(cx + half, eave, 2, foot - eave, OUT); R(cx - half, foot - 3, half * 2, 3, '#2b2530');
      R(cx - half - 5, eave - 2, half * 2 + 10, 1, OUT);
      for (let px = -half - 4, k = 0; px < half + 4; px += 13, k++) {
        const c = CLOTH[k % 2], pw = Math.min(13, half + 4 - px);
        R(cx + px, eave - 1, pw, 9, c[1]); R(cx + px, eave - 1, pw, 2, c[0]); R(cx + px, eave + 7, pw, 1, c[2]);
        R(cx + px + 2, eave + 8, pw - 4, 3, c[2]); R(cx + px + 4, eave + 11, pw - 8, 2, c[2]); R(cx + px + 2, eave + 11, 2, 1, OUT); R(cx + px + pw - 4, eave + 11, 2, 1, OUT);
      }
      const dt = eave + 16;
      for (let y = dt; y < foot; y++) {
        const t = (y - dt) / (foot - dt), hw = Math.round(8 + 30 * Math.pow(t, 0.8));
        R(cx - hw, y, hw * 2, 1, '#2c2029'); if (t > 0.16) R(cx - hw * 0.62, y, hw * 1.24, 1, '#46302d'); if (t > 0.42) R(cx - hw * 0.3, y, hw * 0.6, 1, '#634332');
        const fl = Math.round(5 + 9 * Math.abs(t - 0.45));
        R(cx - hw - fl, y, fl, 1, CLOTH[0][1]); R(cx - hw - fl, y, 2, 1, CLOTH[0][0]); R(cx - hw - 2, y, 2, 1, CLOTH[0][3]); R(cx - hw, y, 1, 1, OUT);
        R(cx + hw, y, fl, 1, CLOTH[0][2]); R(cx + hw, y, 2, 1, CLOTH[0][1]); R(cx + hw + fl - 2, y, 2, 1, CLOTH[0][3]); R(cx + hw - 1, y, 1, 1, OUT);
      }
      const ty = Math.round(dt + (foot - dt) * 0.45);
      for (const s of [-1, 1]) { const hx = cx + s * Math.round(8 + 30 * Math.pow(0.45, 0.8)); solid(hx - 6, ty - 2, 12, 4, [WOOD[0], '#9a8660', WOOD[2]]); }
      R(cx, dt, 1, 20 * u, OUT); lamp(cx, dt + 20 * u, WARM, '214,150,84', 30, 30);
      solid(cx - 22, foot - 26 * u, 44, 5, WOOD); solid(cx - 18, foot - 21 * u, 4, 18 * u, WOOD); solid(cx + 14, foot - 21 * u, 4, 18 * u, WOOD);
      for (const [dx, cw, ch, c] of [[-17, 9, 9, TEAL], [-5, 7, 12, RUST], [7, 11, 7, OLIVE]]) solid(cx + dx, foot - 26 * u - ch, cw, ch, c);
      for (const [dx, dy, pw, ph] of [[-half + 16, eave + 34, 15, 13], [half - 34, eave + 66, 18, 12], [-14, peak + 58, 11, 10]]) {
        solid(cx + dx, dy, pw, ph, [CLOTH[0][2], CLOTH[0][0], CLOTH[0][3]]);
        for (let i = 2; i < pw - 2; i += 4) { R(cx + dx + i, dy - 2, 1, 3, '#a09278'); R(cx + dx + i, dy + ph - 1, 1, 3, '#a09278'); }
      }
      solid(cx - 2, peak - 20, 4, 20, WOOD); for (let i = 0; i < 9; i++) R(cx + 3, peak - 19 + i, 20 - Math.abs(i - 4) * 4, 1, i < 4 ? '#8a4a48' : RED[0]);
      for (const s of [-1, 1]) { cable(cx + s * half, eave + 2, cx + s * (a - 1), foot - 22 * u, 0, '#8a7c60', 1); solid(cx + s * (a - 3) - 2, foot - 24 * u, 4, 7, WOOD); }
      piece('sack_big', cx - a + 6, yf - 2, 0.45); piece('barrel', cx + a - 34, yf - 2, 0.45);
    },
    goods(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 34 * u);
      const sy = Math.round(ys + 56 * u);
      for (const px of [l + 10, l + w - 16]) pipeV(px, ys - 10 * u, yf - 10, 5, WOOD);
      for (const y of [sy, sy + 62 * u]) { solid(l + 8, y, w - 16, 5, WOOD); }
      piece('sack_big', l + 18, sy, 0.48); piece('sack_open', l + 48, sy, 0.48); piece('barrel', cx + 8, sy, 0.5); piece('lantern_box', cx + 46, sy, 0.35);
      piece('crate_stack', l + 18, sy + 62 * u, 0.48); piece('cable_coil', cx - 12, sy + 62 * u, 0.48); piece('bucket_wood', cx + 20, sy + 62 * u, 0.48); piece('sack_big', cx + 50, sy + 62 * u, 0.48, true);
      piece('crate_stack', cx - a + 12, yf - 3, 0.38); piece('barrel', cx - 8, yf - 3, 0.38); piece('barrel', cx + 22, yf - 5, 0.42); piece('sack_big', cx + 54, yf - 3, 0.38);
    },
    adit(cx, l, w) {
      R(l, top, w, yf - top, '#231e22');
      for (let i = 0; i < 46; i++) ART.ragged(P, r, l + r() * w, top + r() * (yf - top), 8 + r() * 18, 6 + r() * 12, pick(['#2d262a', '#1b171c', '#362d2e']), 3);
      piece('mine_mouth', cx - 85, yf - 8, 0.4); floorAt(l, l + w, yf - 10);
      for (const dx of [-30, 26]) cable(cx + dx * 0.6, yf - 10, cx + dx * 1.5, yf, 0, IRON[1], 2);
      piece('shovel', cx + a - 20, yf - 8, 0.4); piece('pickaxe', cx - a + 2, yf - 8, 0.4);
      lamp(cx + 2, ys - 30 * u, WARM, '214,150,80', 50, 44);
    },
    timber(cx, l, w) {
      R(l, top, w, yf - top, NIGHT);
      for (let y = top + 4, j = 0; y < ys + 6 * u; y += 13, j++) for (let px = l + (j % 2) * 11; px < l + w + 8; px += 21) stone(px + r() * 6, y + r() * 5, 10 + r() * 5, j < 3 ? ['#3b343a', '#5a4f54', '#262126'] : ['#322c33', '#4a4147', '#201c22']);
      for (let y = Math.round(ys + 10 * u); y < yf - 16; y += 15) for (const s of [-1, 1]) stone(cx + s * (a - 6 - r() * 6), y + r() * 6, 8 + r() * 5, ['#322c33', '#4a4147', '#201c22']);
      for (const [k, dim] of [[0.34, 2], [0.58, 1], [0.84, 0]]) {
        const hw = a * k, t = Math.round(ys + 60 * u - 70 * u * k), foot = Math.round(yf - (1 - k) * 74 * u), d = Math.round(12 * k) + 3;
        const col = [WOOD, ['#3b302d', '#51423b', '#251f20'], ['#2b2425', '#3a302f', '#1c181b']][dim];
        for (const px of [cx - hw, cx + hw - d]) solid(px, t, d, foot - t, col);
        solid(cx - hw - 4, t - d, hw * 2 + 8, d, col);
        cable(cx - hw + d, t + 16 * k, cx - hw + 26 * k + d, t, 0, col[0], 4); cable(cx + hw - d - 2, t + 16 * k, cx + hw - 26 * k - d, t, 0, col[0], 4);
        R(cx - hw, foot, hw * 2, 2, col[2]);
        if (dim === 1) { R(cx - 3, t - 2, 2, 10, OUT); lamp(cx - 2, t + 9, WARM, '214,150,80', 34, 30); }
      }
      for (const s of [-1, 1]) cable(cx + s * 12, yf - 56 * u, cx + s * 44, yf, 0, IRON[1], 2);
      for (let y = yf - 50 * u; y < yf; y += 11) { const hw = 14 + (y - yf + 56 * u) * 0.66; R(cx - hw, y, hw * 2, 3, '#2e2625'); }
    },
    orecart(cx, l, w) {
      backWall(l, w);
      for (let i = 0; i < 30; i++) ART.ragged(P, r, l + r() * w, yf - 40 * u - r() * 60 * u, 10 + r() * 16, 8 + r() * 14, pick(['#27222a', '#322a2e', '#1f1b22']), 3);
      floorAt(l, l + w, yf - 34 * u);
      for (const y of [yf - 22 * u, yf - 72 * u]) { R(l, y, w, 2, IRON[1]); R(l, y + 2, w, 2, OUT); for (let px = l + 4; px < l + w; px += 18) solid(px, y + 4, 10, 4, WOOD); }
      piece('ore_cart', l + 10, yf - 72 * u, 0.55); piece('ore_cart', cx + 16, yf - 72 * u, 0.55, true);
      piece('ore_cart', cx - 40, yf - 21 * u, 0.3); piece('rubble_mid', cx + 22, yf - 2, 0.4);
      piece('hoist_wheel_a', cx - 36, ys + 62 * u, 0.55); cable(cx - 24, ys + 26 * u, cx - 24, yf - 66 * u, 0, OUT, 2); cable(cx + 24, ys + 24 * u, cx + 40, top, 0, OUT, 2);
    },
    switch(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 26 * u);
      const cw = Math.floor((w - 20) / 3), t = Math.round(ys - 4 * u), b = yf - 14;
      for (let k = 0; k < 3; k++) {
        const px = l + 8 + k * (cw + 3);
        solid(px, t + (k === 1 ? -20 * u : 0), cw, b - t + (k === 1 ? 20 * u : 0), k === 1 ? TEAL : IRON);
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const lx = px + 7 + i * 10, ly = t + 10 * u + j * 11 * u; R(lx, ly, 5, 5, OUT); R(lx + 1, ly + 1, 3, 3, r() < 0.14 ? '#c9a45a' : r() < 0.1 ? '#b05248' : '#3a3f46'); }
        for (let i = 0; i < 2; i++) { const gx = px + 14 + i * 22, gy = t + 66 * u; x.fillStyle = OUT; x.beginPath(); x.arc(gx, gy, 9, 0, 7); x.fill(); x.fillStyle = '#777c7e'; x.beginPath(); x.arc(gx, gy, 6, 0, 7); x.fill(); cable(gx, gy, gx + (r() - 0.5) * 9, gy - 5, 0, OUT, 1); }
        solid(px + 4, t + 86 * u, cw - 8, 24 * u, ['#33303b', '#575163', '#201e27']);
        for (let i = 0; i < 4; i++) { const lx = px + 9 + i * 11; R(lx, t + 90 * u, 3, 16 * u, OUT); const up = r() < 0.5; solid(lx - 2, t + (up ? 90 : 101) * u, 6, 5, RUST); }
        for (let y = t + 122 * u; y < b - 10; y += 6) R(px + 8, y, cw - 16, 2, OUT);
      }
      for (let i = 0; i < 6; i++) cable(l + 12 + r() * (w - 30), t - 4, l + 12 + r() * (w - 30), top, 10 + r() * 16, pick([OUT, '#3b2d33', '#2c3b44']), 2);
    },
    relay(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 26 * u);
      for (const [px, t, cw] of [[l + 10, ys - 12 * u, 52], [l + w - 64, ys + 8 * u, 54]]) {
        solid(px, t, cw, yf - 14 - t, IRON); R(px + 6, t + 7, cw - 12, yf - 30 - t, NIGHT);
        for (let y = t + 14; y < yf - 30; y += 15) { R(px + 7, y + 9, cw - 14, 2, IRON[0]); for (let lx = px + 9; lx < px + cw - 12; lx += 9) { R(lx, y, 6, 8, '#3f4650'); R(lx, y, 6, 2, '#5f6872'); if (r() < 0.14) R(lx + 2, y + 4, 2, 2, pick(['#c9a45a', '#6fae8a'])); } }
      }
      for (let i = 0; i < 9; i++) cable(l + 56 + r() * 12, ys + 20 * u + i * 14 * u, l + w - 62 - r() * 10, ys + 30 * u + r() * 130 * u, 14 + r() * 24, pick([OUT, '#4a3238', '#31434c', '#514a33']), 2);
      piece('cable_coil', cx - 12, yf - 8, 0.35);
    },
    radio(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 30 * u);
      solid(cx - 62, ys - 16 * u, 124, 54 * u, ['#2c343c', '#4d5a64', '#1b2027']);
      for (let i = 0; i < 6; i++) cable(cx - 54, ys - 8 * u + i * 8 * u, cx + 54, ys - 8 * u + i * 8 * u, (r() - 0.5) * 8, '#44545f', 1);
      for (let i = 0; i < 5; i++) { const px = cx - 48 + r() * 92, py = ys - 10 * u + r() * 40 * u; R(px - 1, py - 1, 5, 5, OUT); R(px, py, 3, 3, pick(['#b05248', '#c9a45a'])); }
      const t = Math.round(yf - 62 * u);
      solid(l + 14, t, w - 28, 7, WOOD); for (const px of [l + 20, l + w - 28]) solid(px, t + 7, 6, yf - t - 10, WOOD);
      piece('radio_set', cx - 46, t, 0.28); piece('radio_set', cx - 8, t, 0.4, true); piece('power_box', cx + 30, yf - 6, 0.42);
      cable(cx - 30, t - 52, cx - 74, top + 20, 12, OUT, 2); cable(cx + 8, t - 50, cx + 60, ys + 10 * u, 22, OUT, 2); cable(cx + 46, yf - 50, cx + a, yf - 8, 10, OUT, 2);
      lamp(cx + 34, ys + 56 * u, WARM, '214,160,90', 38, 34);
    },
    garden(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 30 * u);
      ART.glowSpot(P, cx, ys + 40 * u, a - 8, 110 * u, '170,196,150', 0.14);
      for (const [name, y] of [['seed_shelf_a', ys + 66 * u], ['seed_shelf_b', ys + 138 * u]]) { piece(name, cx - 46, y, 0.42); solid(l + 10, y, w - 20, 4, WOOD); }
      piece('pot_broadleaf', l + 6, yf - 3, 0.38); piece('pot_moss', cx - 30, yf - 4, 0.38); piece('watering_can', cx + 6, yf - 3, 0.38); piece('bucket_tomato', l + w - 48, yf - 3, 0.38);
      piece('vine_hang_a', cx - a + 8, ys + 60 * u, 0.35); piece('vine_hang_b', cx + a - 40, ys + 48 * u, 0.35); piece('vine_hang_c', cx - 16, ys + 10 * u, 0.45);
    },
    roots(cx, l, w) {
      R(l, top, w, yf - top, '#1c181d');
      for (let i = 0; i < 60; i++) ART.ragged(P, r, l + r() * w, top + r() * (yf - top), 6 + r() * 14, 5 + r() * 10, pick(['#262025', '#171419', '#2f272a']), 3);
      const root = (px, py, len, th) => {
        for (let i = 0; i < len && py < yf - 4 && th > 1; i++) { px += (r() - 0.5) * 5; py += 3; R(px - 1, py, th + 2, 3, OUT); R(px, py, th, 3, '#53443a'); R(px, py, Math.max(1, th * 0.34), 3, '#766253'); if (i % 9 === 8) { th -= 1; if (r() < 0.5) root(px, py, len - i - 4, th * 0.6); } }
      };
      for (let i = 0; i < 26; i++) stone(l + 6 + r() * (w - 12), top + 30 + r() * (yf - top - 40), 4 + r() * 8, ['#342c30', '#4c4044', '#211c21']);   // stones held in the soil
      for (const [px, th] of [[cx - 46, 13], [cx + 6, 9], [cx + 52, 11]]) root(px, top, 98 * u, th);
      for (let i = 0; i < 40; i++) { const px = l + r() * w, py = yf - 6 - r() * 18; R(px, py, 5, 3, pick(['#3f5242', '#55704f', '#2c3a32'])); }
      piece('vine_hang_b', cx - 60, ys + 40 * u, 0.3); piece('vine_hang_a', cx + 30, ys + 56 * u, 0.3);
    },
    glass(cx, l, w) {
      backWall(l, w); floorAt(l, l + w, yf - 28 * u);
      const t = Math.round(ys + 4 * u), b = Math.round(yf - 40 * u), cols = 4, rows = 4, pw = (w - 24) / cols, ph = (b - t) / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const px = l + 12 + i * pw, py = t + j * ph, broken = r() < 0.28;
        R(px, py, pw, ph, broken ? NIGHT : pick(['#2b4244', '#324c4a', '#28393f']));
        if (!broken) { cable(px + 5, py + ph - 8, px + pw - 10, py + 5, 0, 'rgba(160,200,190,0.20)', 2); if (r() < 0.4) ART.ragged(P, r, px + pw / 2, py + ph * 0.7, pw * 0.3, ph * 0.24, '#3a5540', 2); }
      }
      for (let i = 0; i <= cols; i++) solid(l + 10 + i * pw, t, 4, b - t, IRON);
      for (let j = 0; j <= rows; j++) solid(l + 10, t + j * ph - 2, w - 20, 4, IRON);
      piece('vine_hang_a', cx - 40, t + 84 * u, 0.3); piece('vine_hang_c', cx + 24, t + 50 * u, 0.3);
      piece('seedling_box', l + 18, yf - 4, 0.4); piece('seedling_jug', cx - 14, yf - 4, 0.4); piece('pot_broadleaf', cx + 28, yf - 4, 0.4);
    },
  };
  function awning(l, w, y, [c0, c1]) {   // a sagging cloth with a scalloped edge
    for (let px = 0, i = 0; px < w; px += 12, i++) {
      const sag = Math.round(Math.sin(Math.PI * (px + 6) / w) * 8), c = i % 2 ? c1 : c0;
      R(l + px, y - 18 + sag * 0.4, 12, 18 + sag * 0.6, c); R(l + px, y - 18 + sag * 0.4, 12, 2, '#7d7268');
      R(l + px + 2, y + sag, 8, 4, c); R(l + px + 4, y + sag + 4, 4, 2, c); R(l + px, y + sag - 1, 12, 1, '#2a2226');
    }
    R(l, y - 22, w, 3, OUT);
  }

  const kinds = LAYOUT[id] || PLAIN;
  for (let i = 0; i < BAYS; i++) {
    const cx = Math.round((i + 0.5) * BW), l = cx - a;
    x.save(); x.beginPath(); x.rect(l, top, a * 2, yf - top); x.clip();
    INSIDE[kinds[i]](cx, l, a * 2);
    for (let px = -a; px < a; px += 2) { const t = ys - Math.sqrt(1 - (px / a) ** 2) * ry; R(cx + px, t, 2, 16 * u, 'rgba(8,7,14,0.55)'); R(cx + px, t + 16 * u, 2, 12 * u, 'rgba(8,7,14,0.28)'); }
    R(l, top, 8, yf - top, 'rgba(8,7,14,0.5)'); R(cx + a - 4, top, 4, yf - top, 'rgba(8,7,14,0.3)');
    x.restore();
  }

  const front = ART.sheet(W, H), F = (px, py, w, h, c) => front.rect(px, py, w, h, c);
  F(0, 0, W, H, MORTAR);
  for (let y = 0, j = 0; y < yf; y += 11, j++) for (let px = j % 2 ? -13 : 0; px < W; px += 26) {
    F(px + 1, y + 1, 25, 10, pick(WALL));
    if (r() < 0.3) F(px + 1, y + 1, 25, 1, W_HI);
    if (r() < 0.06) { F(px + 3, y + 3, 6 + r() * 12, 4, '#272430'); }
  }
  for (let i = 0; i < BAYS; i++) {
    const cx = Math.round((i + 0.5) * BW);
    for (let y = top; y < yf; y++) { const t = y >= ys ? 1 : Math.sqrt(Math.max(0, 1 - ((ys - y) / ry) ** 2)), hw = Math.round(a * t); if (hw > 0) front.cut(cx - hw, y, hw * 2, 1); }
  }
  x.drawImage(front.c, 0, 0);

  const RING = 13;
  for (let i = 0; i < BAYS; i++) {
    const cx = Math.round((i + 0.5) * BW);
    for (let y = top - RING; y < ys; y++) for (let px = -a - RING; px <= a + RING; px++) {
      const dy = ys - y, inner = (px / a) ** 2 + (dy / ry) ** 2, outer = (px / (a + RING)) ** 2 + (dy / (ry + RING)) ** 2;
      if (inner < 1 || outer >= 1) continue;
      const th = Math.atan2(dy / ry, px / a) / Math.PI * 13, k = Math.floor(th), f = th - k;
      const lip = (px / (a + 3)) ** 2 + (dy / (ry + 3)) ** 2 < 1, rim = (px / (a + RING - 2)) ** 2 + (dy / (ry + RING - 2)) ** 2 >= 1;
      R(cx + px, y, 1, 1, f < 0.07 ? OUT : rim ? OUT : lip ? ST_LO : (px / (a + RING - 5)) ** 2 + (dy / (ry + RING - 5)) ** 2 >= 1 ? ST_HI : k === 6 ? '#5a5364' : STONE[(k + i) % 3]);
    }
    for (const s of [-1, 1]) for (let y = ys, j = 0; y < yf; y += 24, j++) {
      const w = j % 2 ? 11 : 14, px = s < 0 ? cx - a - w : cx + a;
      solid(px + 1, y + 1, w - 2, Math.min(22, yf - y - 2), [STONE[(j + i) % 3], ST_HI, ST_LO]);
    }
    solid(cx - 7, top - RING - 4, 14, RING + 8, [STONE[1], ST_HI, ST_LO]);
  }

  const pierW = Math.floor(BW - a * 2 - 26);
  for (let i = 0; i <= BAYS; i++) {
    const px = Math.round(i * BW - pierW / 2), pt = Math.round(ys - 8 * u);
    solid(px - 3, pt - 10, pierW + 6, 9, [STONE[1], ST_HI, ST_LO]);
    R(px, pt, pierW, yf - pt, GROUT);
    for (let y = pt + 1, j = 0; y < yf - 2; y += 9, j++) for (let tx = 0; tx < pierW; tx += 12) {
      const w = Math.min(11, pierW - tx), lost = ((i % BAYS) * 7 + j * 3 + tx) % 41 === 5;
      R(px + tx, y, w, 8, lost ? '#1a1920' : TILE[(j * 5 + tx + (i % BAYS) * 3) % 3]); R(px + tx, y, w, 1, lost ? OUT : TILE_HI);
    }
    R(px - 1, pt, 1, yf - pt, OUT); R(px + pierW, pt, 1, yf - pt, OUT);
  }

  for (let y = yf, j = 0; y < H - 14; y += 11, j++) for (let px = j % 2 ? -8 : 0; px < W; px += 16) {
    const v = r();
    R(px, y, 16, 11, GROUT); R(px + 1, y + 1, 14, 9, v < 0.05 ? '#1a1920' : TILE[Math.floor(v * 17) % 3]); if (v >= 0.05) R(px + 1, y + 1, 14, 1, TILE_HI);
  }
  solid(0, yf, W, 7, ['#585361', '#7b7488', '#2f2b37']);
  for (let px = 40; px < W; px += 61 + Math.floor(r() * 90)) R(px, yf, 1 + r() * 3, 7, OUT);
  pipeH(0, W, Math.round(yf + 26 * u), 9, IRON, 130);
  for (let i = 0; i < 9; i++) {
    const px = (i + r() * 0.7) * W / 9, py = yf + 12 + r() * 18, w = 22 + r() * 30, h = 16 + r() * 16;
    solid(px, py, w, h, i % 3 ? IRON : RUST);
    for (const [dx, dy] of [[3, 3], [w - 5, 3], [3, h - 6], [w - 5, h - 6]]) R(px + dx, py + dy, 2, 2, '#8d8798');
  }

  for (let i = 0; i < 70; i++) {
    const px = Math.round(r() * W), py = Math.round(r() * (ys - 20 * u)), len = 16 + r() * 56;
    R(px, py, 3, len * 0.5, 'rgba(12,14,22,0.34)'); R(px + 1, py + len * 0.5, 1, len * 0.5, 'rgba(12,14,22,0.3)');
    if (r() < 0.4) R(px + 5, py, 2, len * 0.3, 'rgba(12,14,22,0.24)');
  }
  for (let i = 0; i < 28; i++) {
    const bx = Math.round(r() * W), by = r() < 0.5 ? Math.round(r() * top) : yf + Math.round(r() * 40);
    ART.crack(P, r, bx, by, 10 + Math.floor(r() * 26));
  }
  for (let i = 0; i <= BAYS; i++) if (i % 3 !== 2) ART.crack(P, r, Math.round(i * BW - 6 + (i % BAYS) * 2), Math.round(ys + (30 + (i % BAYS) * 23) * u), 24);

  const sign = (px, py, kind) => {
    solid(px - 12, py - 12, 24, 24, ['#2b3d4c', '#5d7488', '#1a242e']);
    const c = '#b4c2cc';
    if (kind === 'left' || kind === 'right') { const s = kind === 'left' ? -1 : 1; R(px - 7, py - 2, 14, 4, c); for (let k = 0; k < 6; k++) R(px + s * (8 - k) - 1, py - k - 1, 2, k * 2 + 2, c); }
    else if (kind === 'stairs') for (let k = 0; k < 4; k++) R(px - 8 + k * 4, py + 4 - k * 4, 4, 4 + k * 4, c);
    else { for (let k = 0; k < 7; k++) R(px - k / 2 - 1, py - 8 + k, k + 2, 1, c); x.fillStyle = c; x.beginPath(); x.arc(px, py + 2, 5, 0, 7); x.fill(); }
  };
  for (const [i, kind] of [[0, 'right'], [8, 'right'], [3, 'stairs'], [5, 'drop'], [6, 'left']]) sign(Math.round(i * BW), Math.round(ys + 34 * u), kind);
  for (const i of [1, 4, 7]) {
    const px = Math.round(i * BW), py = Math.round(ys + 4 * u);
    ART.glowSpot(P, px, py + 4, 34, 30, '200,80,60', 0.22);
    solid(px - 8, py - 4, 16, 9, IRON); R(px - 5, py - 2, 10, 5, '#a4483c'); R(px - 3, py - 1, 4, 2, '#e8a890'); for (let k = -4; k < 6; k += 4) R(px + k, py - 3, 1, 7, OUT);
  }

  const roofY = Math.round(14 * u);
  solid(0, 0, W, roofY, ['#2b2835', '#4a4558', '#1b1923']);
  for (let px = 9; px < W; px += 27) { R(px, roofY - 6, 3, 3, IRON[1]); R(px, roofY - 3, 3, 1, OUT); }
  for (let px = 0; px < W; px += BW / 2) cable(px, roofY + 2, px + BW / 2, roofY + 2, 5 + (Math.round(px / (BW / 2)) % 3) * 4, OUT, 2);

  EXTRA(id);

  for (let i = 0; i < BAYS; i++) if (['collapse', 'brick', 'stairs'].includes(kinds[i])) { const px = Math.round((i + 0.5) * BW) + 20; cable(px, top, px, ys - 24 * u, 0, OUT, 2); lamp(px, ys - 22 * u, WARM, '214,150,80', 70, 66); }

  R(0, H - 14, W, 14, '#1b1923'); R(0, H - 14, W, 2, '#6c667a');
  for (let i = 0; i < W / 9; i++) { const px = r() * W, s = 3 + r() * 7; solid(px, H - 14 - s * 0.6, s, s * 0.6, ['#47424e', '#625c6c', '#2a2631']); }
  lift(P);
  return P.c;

  function EXTRA(kind) {
    if (kind === 'tank') {   // thick water mains, drops
      const y = Math.round(20 * u), main = ['#3f5459', '#62808a', '#27363c'];
      pipeH(0, W, y, Math.round(17 * u), main, 150);
      for (const [i, d] of [[1, 12], [2, 9], [5, 14], [7, 9]]) {
        const px = Math.round(i * BW) + (i % 2 ? 9 : -18);
        pipeV(px, y + 17 * u, yf + 26 * u, d, main); solid(px - 4, y + 14 * u, d + 8, 9, main);
        piece('valve_wheel', px + d / 2 - 15, ys + (i % 2 ? 96 : 168) * u, 0.3);
        R(px - 6, yf - 4, d + 14, 3, '#23374a'); R(px - 2, yf - 3, d, 1, '#6a90a8');
      }
      for (let i = 0; i < 34; i++) {
        const px = Math.round(r() * W), py = y + 20 * u + r() * 30 * u;
        R(px, py, 2, 12 + r() * 30, 'rgba(92,130,156,0.20)'); R(px, py + 18 + r() * 40, 2, 4, '#7ea6c0'); R(px, py + 17, 1, 1, '#b8d4e4');
      }
    } else if (kind === 'market') {   // cloth and bulb strings
      for (const i of [0, 3, 5]) awning(Math.round((i + 0.5) * BW) - a + 4, a * 2 - 8, Math.round(ys - 34 * u + (i % 2) * 10), [['#4c3b48', '#635a52'], ['#3c4c4c', '#645c54'], ['#5a453a', '#6a6256']][i % 3]);
      for (let i = 0; i < BAYS * 2; i++) {
        const x0 = i * BW / 2, x1 = x0 + BW / 2, y0 = (i % 2 ? 40 : 28) * u, y1 = (i % 2 ? 28 : 40) * u, sag = (10 + (i % 3) * 4) * u;
        cable(x0, y0, x1, y1, sag, OUT, 1);
        for (let k = 1; k < 5; k++) { const t = k / 5, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) + 2; if ((i + k) % 7 === 3) { R(px - 1, py, 4, 5, '#4a4048'); continue; } ART.glowSpot(P, px, py + 2, 9, 9, '220,170,100', 0.22); R(px - 1, py, 4, 5, '#c99a58'); R(px, py + 1, 2, 2, '#f2dcac'); }
      }
    } else if (kind === 'mine') {   // timber holding the roof
      for (let i = 0; i < BAYS; i += 1) {
        const px = Math.round(i * BW), t = Math.round(30 * u);
        if (i % 2 === 0) { solid(px - 8, t, 16, yf - t + 6, WOOD); for (let y = t + 20; y < yf; y += 37) { R(px - 4, y, 1, 18, WOOD[2]); R(px + 3, y + 9, 1, 12, WOOD[1]); } solid(px - 11, ys + 40 * u, 22, 6, RUST); solid(px - 11, yf - 34 * u, 22, 6, RUST); }
        solid(px + 2, t - 6, BW - 4, 12, WOOD); R(px + 12, t - 1, BW * 0.4, 1, WOOD[2]);
        if (i % 2 === 0) { cable(px + 8, t + 46 * u, px + 42, t + 6, 0, OUT, 8); cable(px + 9, t + 46 * u, px + 42, t + 7, 0, WOOD[0], 5); cable(px - 16, t + 46 * u, px - 48, t + 6, 0, OUT, 8); cable(px - 17, t + 46 * u, px - 48, t + 7, 0, WOOD[0], 5); }
      }
      for (const i of [2, 6]) { const px = Math.round(i * BW) + 14; cable(px, 34 * u, px, ys - 16 * u, 0, OUT, 1); lamp(px, ys - 14 * u, WARM, '214,150,80', 36, 34); }
    } else if (kind === 'signal') {   // cable bundles and insulators
      for (let i = 0; i < BAYS; i++) {
        const x0 = Math.round(i * BW), x1 = Math.round((i + 1) * BW);
        for (const [y, sag, c] of [[30, 16, OUT], [34, 22, '#4a2f36'], [40, 14, '#2d4250']]) cable(x0, y * u, x1, y * u, (sag + (i % 3) * 7) * u, c, 3);
        for (const y of [30, 40]) { solid(x0 - 6, y * u - 3, 12, 7, ['#5d7478', '#8fb0b4', '#334449']); }
        if (i % 3 === 1) { solid(x0 - 13, ys + 76 * u, 26, 36 * u, IRON); R(x0 - 8, ys + 82 * u, 16, 6, NIGHT); R(x0 - 6, ys + 83 * u, 3, 3, '#c9a45a'); R(x0 + 2, ys + 83 * u, 3, 3, '#6fae8a'); cable(x0 - 6, ys + 112 * u, x0 - 18, yf, 6, OUT, 2); cable(x0 + 4, ys + 112 * u, x0 + 12, yf, 4, '#4a2f36', 2); }
        cable(x0 + 3, 42 * u, x0 + 8, ys + 74 * u, 6, OUT, 2);
      }
    } else if (kind === 'green') {   // light through gaps in the roof, vines
      for (const [i, off] of [[0.7, 0], [3.4, 14], [6.1, -10]]) {
        const sx = Math.round(i * BW) + off;
        R(sx - 14, 0, 30, roofY, '#8fa890'); R(sx - 14, 0, 30, 3, '#c2d4b4'); R(sx - 3, 0, 4, roofY, IRON[2]);
        for (let y = roofY; y < yf + 20; y += 2) { const d = (y - roofY) * 0.3, w = 28 + (y - roofY) * 0.12; R(sx - 14 + d, y, w, 2, 'rgba(170,200,160,0.075)'); R(sx - 14 + d + w * 0.25, y, w * 0.45, 2, 'rgba(190,214,170,0.06)'); }
        for (let k = 0; k < 24; k++) R(sx + r() * 110 - 20, roofY + r() * yf * 0.9, 1, 1, '#b8ccaa');
      }
      const vine = (px, len) => {
        let vx = px;
        for (let y = roofY; y < roofY + len; y += 4) { vx += (r() - 0.5) * 3; R(vx, y, 2, 4, '#2a3a2e'); if (r() < 0.75) { const s = r() < 0.5 ? -1 : 1, c = pick(['#415c42', '#54724c', '#354c3a']); R(vx + s * 2, y, 4, 3, c); R(vx + s * 3, y - 1, 2, 1, '#6c8a5c'); } }
      };
      for (let i = 0; i < 26; i++) vine(r() * W, (30 + r() * r() * 190) * u);
      for (const i of [0, 2, 5, 7]) { const px = Math.round(i * BW); for (let k = 0; k < 60; k++) R(px - 20 + r() * 40, yf - 6 - r() * r() * 90 * u, 4, 3, pick(['#3a5240', '#4d6b48', '#2c3c30'])); }
    }
  }
}
