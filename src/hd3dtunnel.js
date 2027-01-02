import * as ART from './hd3dart.js?v=0.20';
import { dress, lift } from './hd3dtunneldress.js?v=0.20';

export const BAY = 420, SHEET = 12, CY = -60, FLOOR = 600;
const SHEETS = {
  A: '1L 6a 6b 0L 4a 4b 2- 3- 3- 1D 7a 7b',
  N: '0L 4a 4b 1L 5a 5b 2- 7a 7b 3- 3- 2D',
  B: '1F 2C 2- 5a 5b 0L 7a 7b 4a 4b 1L 3-',
  M: '0D 5a 5b 1L 4a 4b 2- 3- 3- 7a 7b 1F',
  C: '0W 0- 2L 3- 3- 1L 5a 5b 4a 4b 2- 1D',
};
const ORDER = ['A', 'N', 'B', 'M', 'C', 'N'];
const CELLS = {};
for (const [n, s] of Object.entries(SHEETS)) CELLS[n] = s.split(' ').map((t, j) => ({
  sheet: n, j, kind: +t[0], lamp: t[1] === 'L' ? 1 : t[1] === 'D' ? 2 : t[1] === 'F' ? 3 : 0,
  part: t[1] === 'b' ? 1 : 0, open: t[1] === 'W' ? 'window' : t[1] === 'C' ? 'crack' : t[0] === '6' ? 'fan' : null,
}));
export const SHEET_NAMES = Object.keys(SHEETS);
export const blinkCells = () => SHEET_NAMES.flatMap((n) => CELLS[n].filter(blinks));
export function bayCut(j, W) { const a = j * W / SHEET, b = (j + 1) * W / SHEET, x0 = Math.floor(a), w = Math.ceil(b) - x0; return { x0, w, u0: (a - x0) / w, u1: (b - x0) / w }; }
export function unlitBay(name, j, W, H) {
  const cut = bayCut(j, W), P = ART.sheet(cut.w, H);
  P.x.drawImage(wallSheet(name, W, H, true, cut).canvas, -cut.x0, 0);
  return P.c;
}
export const CYCLE = ORDER.length * SHEET;
const imod = (k, n) => ((k % n) + n) % n;
export const cellAt = (k) => { const i = imod(k, CYCLE); return CELLS[ORDER[(i / SHEET) | 0]][i % SHEET]; };

let beat = null;
export const stamp = (ms) => { beat = ms; };
export const flicker = () => { const p = ((beat === null ? performance.now() : beat) / 1000) % 2.7; return !(p < 0.07 || (p > 0.15 && p < 0.21) || (p > 1.6 && p < 1.98)); };
export const blinks = (c) => c.kind === 4 && c.part === 1;
export const lampOn = (c) => {
  if (c.kind === 4) return c.part === 0 || flicker();
  if (c.kind === 5) return true;
  return c.lamp === 1 || (c.lamp === 3 && flicker());
};

export const guided = (c) => !c.open && c.kind !== 4 && c.kind !== 5 && c.lamp !== 1 && c.lamp !== 3 && !(c.kind === 7 && c.part === 0);

const rgb = (c, k = 1) => 'rgb(' + c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',') + ')';

function lightRng(seed) { let s = (Math.abs(Math.round(seed)) % 2147483646) + 1; return () => ((s = s * 16807 % 2147483647) / 2147483647); }
function beam(P, q, y0, y1, midAt, halfAt, col, a) {
  for (const [len, wide, k] of [[1, 1, 0.44], [0.76, 0.64, 0.36], [0.46, 0.33, 0.40]]) {
    const style = 'rgba(' + col + ',' + (a * k).toFixed(3) + ')', knot = [];
    for (let i = 0; i < 64; i++) knot.push(q() - 0.5);
    const jit = (t, o) => { const i = t / 12 + o, j = Math.floor(i); return (knot[j & 63] + (knot[(j + 1) & 63] - knot[j & 63]) * (i - j)) * 8; };
    const end = y0 + (y1 - y0) * len;
    for (let y = y0; y < end; y += 2) {
      const t = (y + 1 - y0) / (end - y0);
      const cap = t < 0.12 ? 0.35 + 0.65 * Math.sqrt(t / 0.12) : t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1;
      const h = halfAt(y) * wide * cap, cx = midAt(y), x0 = Math.round(cx - h + jit(y - y0, 0)), x1 = Math.round(cx + h + jit(y - y0, 31));
      if (x1 <= x0) continue;
      P.rect(x0, y, x1 - x0, 2, style);
      for (const [edge, out] of [[x0, -1], [x1, 1]]) if (q() < 0.75) P.rect(edge + out * (1 + Math.floor(q() * 4)), y + (q() < 0.5 ? 0 : 1), 1, 1, style);
    }
  }
}
function glints(P, q, y0, y1, midAt, half, col, n) {
  for (let i = 0; i < n; i++) {
    const y = Math.round((y0 + q() * (y1 - y0)) / 8) * 8, w = 3 + Math.floor(q() * 9), x = Math.round(midAt(y) + (q() - 0.5) * 2 * half - w / 2);
    P.rect(x, y, w, 1, 'rgba(' + col + ',0.6)'); P.rect(x + 1, y + 1, w - 1, 1, 'rgba(' + col + ',0.26)');
  }
}
const paler = (col) => col.split(',').map((v) => Math.round(+v + (255 - v) * 0.45)).join(',');
function pool(P, cx, H, BW, col) {
  const ly = Math.round(H * 0.34 / 2) * 2, q = lightRng(cx * 131 + H), mid = () => cx, lit = paler(col);
  beam(P, q, ly - 26, ly + 28, mid, () => BW * 0.17, col, 0.4);
  beam(P, q, ly + 4, H - 6, mid, (y) => 14 + BW * 0.3 * (y - ly) / (H - ly), col, 0.3);
  glints(P, q, ly + 14, ly + (H - ly) * 0.55, mid, BW * 0.11, lit, 14);
  beam(P, q, H - 26, H - 2, mid, () => BW * 0.37, col, 0.34);
  glints(P, q, H - 20, H - 6, mid, BW * 0.26, lit, 10);
}
function shaft(P, r, x, y0, half, lean, H) {
  const q = lightRng(x * 71 + y0 * 13), top = Math.round(y0 / 2) * 2, low = () => x - lean, mid = (y) => x - (y - y0) / (H - y0) * lean;
  beam(P, q, top, H - 8, mid, (y) => half * (0.8 + 0.6 * (y - y0) / (H - y0)), '150,178,255', 0.24);
  glints(P, q, top + 16, H - 40, mid, half * 0.45, '214,228,255', 10);
  for (let i = 0; i < 40; i++) P.rect(x - lean * 0.5 + (r() - 0.5) * half * 2, y0 + r() * (H - y0 - 20), 1, 1, 'rgba(232,240,255,0.8)');
  beam(P, q, H - 28, H - 2, low, () => half * 1.7, '170,196,255', 0.34);
  glints(P, q, H - 22, H - 6, low, half * 1.2, '228,238,255', 12);
}
function sign(P, x, y, w, h, board, ink, text) {
  P.rect(x - 2, y - 2, w + 4, h + 4, '#16141c'); P.rect(x, y, w, h, board); P.rect(x, y + h - 3, w, 3, 'rgba(0,0,0,0.25)');
  P.x.fillStyle = ink; P.x.font = 'bold ' + Math.round(h * 0.62) + 'px Galmuri11, sans-serif'; P.x.textAlign = 'center'; P.x.textBaseline = 'middle';
  P.x.fillText(text, Math.round(x + w / 2), Math.round(y + h * 0.54));
  for (const [dx, dy] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) P.rect(x + dx, y + dy, 2, 2, '#57545f');
}

function platformWall(P, r, x0, w, H, part) {
  P.rect(x0, 0, w, H, '#3e4350');
  const top = Math.round(H * 0.16), tw = 16, th = 11;
  for (let y = top, j = 0; y < H - 4; y += th, j++) for (let x = x0 - (j % 2) * 8; x < x0 + w; x += tw) {
    const a = Math.max(x0, x), b = Math.min(x0 + w, x + tw - 1), v = r(), dado = y > H * 0.66;
    if (b <= a) continue;
    if (v < 0.035) { P.rect(a, y, b - a, th - 1, '#2a2630'); P.rect(a + 2, y + 2, Math.max(1, b - a - 5), th - 5, '#4c4248'); continue; }   // a tile gone
    const c = dado ? [74, 110, 118] : [150, 160, 166];
    P.rect(a, y, b - a, th - 1, rgb(c, 0.82 + 0.22 * r())); P.rect(a, y, b - a, 1, rgb(c, 1.22));
    if (v > 0.93) P.line(a + 2, y + 2, b - 3, y + th - 3, rgb(c, 0.55));
  }
  P.rect(x0, top - 10, w, 10, '#24304a'); P.rect(x0, top - 10, w, 2, '#6f86b0');
  P.rect(x0, top, w, 3, 'rgba(10,10,20,0.45)');
  if (part === 0) {
    const px = x0 + Math.round(w * 0.14), py = Math.round(H * 0.23), pw = Math.round(w * 0.72), ph = 34;
    P.rect(px - 3, py - 3, pw + 6, ph + 6, '#141824'); P.rect(px, py, pw, ph, '#274a86'); P.rect(px, py + ph - 8, pw, 3, '#d8dce4');
    for (let i = 0; i < 4; i++) { const lx = px + pw * 0.22 + i * pw * 0.15; for (let n = 0; n < 26; n++) P.rect(lx + r() * 16, py + 6 + r() * 17, 2 + r() * 4, 2, r() < 0.55 ? '#c6ccda' : '#5a6c98'); }
    for (let i = 0; i < 9; i++) P.line(px + pw * 0.2 + r() * pw * 0.6, py + 3 + r() * 20, px + pw * 0.2 + r() * pw * 0.6, py + 6 + r() * 20, '#8894b4');
    const sx = x0 + Math.round(w * 0.56), sy = Math.round(H * 0.42);
    P.rect(sx + 30, top, 4, sy - top, '#1e1c26');
    P.rect(sx - 3, sy - 3, 76, 46, '#565a68'); P.rect(sx, sy, 70, 40, '#10131c'); P.rect(sx + 4, sy + 4, 30, 2, '#27303f');
    P.line(sx + 46, sy, sx + 30, sy + 20, '#9aa6c0'); P.line(sx + 30, sy + 20, sx + 52, sy + 39, '#6c7690'); P.line(sx + 30, sy + 20, sx + 8, sy + 28, '#6c7690');
    sign(P, x0 + 24, Math.round(H * 0.45), 44, 20, '#d9b23c', '#1c1a1e', '2번');
  } else {
    const sx = x0 + Math.round(w * 0.3), sw = Math.round(w * 0.52), foot = Math.round(H * 0.92), head = Math.round(H * 0.3);
    P.rect(sx - 8, head - 10, sw + 16, foot - head + 10, '#8a8d98'); P.rect(sx - 8, head - 10, sw + 16, 3, '#c4c8d4');
    P.rect(sx, head, sw, foot - head, '#12111a');
    for (let n = 0; n < 12; n++) {
      const y = foot - 12 - n * ((foot - head - 24) / 12), in_ = n * 4, c = 108 - n * 8;
      if (sw - in_ * 2 < 14) break;
      P.rect(sx + in_, y, sw - in_ * 2, 4, rgb([c, c, c + 14])); P.rect(sx + in_, y + 4, sw - in_ * 2, 6, rgb([c, c, c + 14], 0.45));
    }
    P.line(sx + 8, foot - 40, sx + sw * 0.42, head + 26, '#a8b0c0', 3);
    sign(P, sx + 6, head - 36, sw - 12, 22, '#2c7a52', '#e8f0e8', '나가는 곳');
    ART.rubble(P, r, sx + 4, sx + sw - 4, foot, 46, [96, 90, 104]);
  }
}
function quarantineWall(P, r, x0, w, H, part) {
  ART.slabs(P, r, x0, w, H, [74, 82, 82], false);
  const y0 = Math.round(H * 0.72), bh = 26;
  for (let y = 0; y < bh; y += 2) for (let x = 0; x < w; x += 2) P.rect(x0 + x, y0 + y, 2, 2, ((x + y) >> 4) & 1 ? '#23202a' : '#e0b22e');
  P.rect(x0, y0 - 3, w, 3, '#f0e0a0'); P.rect(x0, y0 + bh, w, 3, '#16141c');
  for (let i = 0; i < 50; i++) P.rect(x0 + r() * w, y0 + r() * bh, 2 + r() * 3, 2, 'rgba(60,44,40,0.55)');
  if (part === 0) {
    sign(P, x0 + 30, Math.round(H * 0.2), 130, 34, '#e8e4d6', '#8a2a24', '검 역 소');
    sign(P, x0 + 46, Math.round(H * 0.33), 98, 24, '#e0b22e', '#1c1a1e', '출입 통제');
    const cx = x0 + w - 44, cy = Math.round(H * 0.3);
    ART.ragged(P, r, cx, cy, 24, 24, '#c84438', 2); ART.ragged(P, r, cx, cy, 18, 18, '#e8e4d6', 2);
    for (let i = 0; i < 4; i++) P.rect(cx - 10 + i * 5, cy - 11 + (i === 0 || i === 3 ? 3 : 0), 4, 13, '#2a2630');
    P.rect(cx - 10, cy + 1, 19, 9, '#2a2630'); P.line(cx + 8, cy + 6, cx + 14, cy, '#2a2630', 3);
  } else {
    const fx = x0 + Math.round(w * 0.12), fw = Math.round(w * 0.5), fy = Math.round(H * 0.24);
    P.rect(fx, fy, fw, 10, '#9ca8a4'); P.rect(fx, fy, fw, 2, '#d4dedc'); for (const x of [fx, fx + fw - 8]) { P.rect(x, fy, 8, y0 - fy, '#7e8c88'); P.rect(x, fy, 2, y0 - fy, '#c0ccc8'); }
    for (let x = fx + 16; x < fx + fw - 12; x += 26) { P.rect(x, fy + 10, 6, 8, '#565e60'); P.rect(x - 1, fy + 18, 8, 3, '#c8a040'); for (let n = 0; n < 26; n++) P.rect(x + 3 + (r() - 0.5) * (4 + n), fy + 22 + n * 2.6, 2, 2, 'rgba(200,232,236,' + (0.6 - n * 0.02).toFixed(2) + ')'); }
    const tx = x0 + w - 56, ty = Math.round(H * 0.44);
    P.rect(tx, ty, 34, y0 - ty, '#4f7a62'); P.rect(tx + 4, ty, 6, y0 - ty, '#7fae90'); P.rect(tx + 26, ty, 8, y0 - ty, '#2f4c40'); P.rect(tx + 8, ty - 10, 18, 10, '#3a3c46'); P.line(tx + 16, ty - 10, fx + fw, fy + 4, '#22202a', 3);
    sign(P, x0 + w - 74, Math.round(H * 0.2), 62, 22, '#e8e4d6', '#2a5a86', '소 독');
  }
}
function fanWall(P, r, x0, w, H, part) {
  ART.slabs(P, r, x0, w, H, [62, 60, 76], false);
  const cx = part === 0 ? x0 + w : x0, cy = Math.round(H * 0.5), R = Math.round(H * 0.47);
  P.x.save(); P.x.beginPath(); P.x.rect(x0, 0, w, H); P.x.clip();
  const disc = (rad, col, oy = 0) => { for (let y = -rad; y <= rad; y += 2) { const h = Math.round(Math.sqrt(rad * rad - y * y) / 2) * 2; P.rect(cx - h, cy + oy + y, h * 2, 2, col); } };
  disc(R + 12, '#8c889a'); disc(R + 4, '#3a3646'); disc(R - 4, '#23202e'); disc(R * 0.86, '#1c1a28', -4); disc(R * 0.74, '#161522', -8); disc(R * 0.64, '#3b4058', -12);
  const hr = Math.round(R * 0.56);
  for (let y = -hr; y <= hr; y++) { const h = Math.round(Math.sqrt(hr * hr - y * y)); P.cut(cx - h, cy - 14 + y, h * 2, 1); }
  for (let a = 0; a < 16; a++) { const t = a / 16 * 6.2832; P.rect(cx + Math.cos(t) * (R + 8) - 2, cy + Math.sin(t) * (R + 8) - 2, 4, 4, '#c8c4d4'); }
  for (const dx of [-hr * 0.5, 0, hr * 0.5]) P.rect(cx + dx - 2, cy - 14 - hr, 3, hr * 2, '#2c2a38');   // the guard bars
  P.rect(cx - hr, cy - 14 - 2, hr * 2, 3, '#2c2a38');
  P.x.restore();
  if (part === 0) sign(P, x0 + 22, Math.round(H * 0.56), 74, 22, '#d9b23c', '#1c1a1e', '환풍실');
  else for (let i = 0; i < 3; i++) { const y = H * 0.3 + i * 30; P.rect(x0 + w - 66, y, 40, 20, '#4c4a56'); P.rect(x0 + w - 66, y, 40, 2, '#96929e'); P.rect(x0 + w - 56 + i * 6, y + 7, 5, 6, i === 1 ? '#c84438' : '#6aa870'); }
}
function drainWall(P, r, x0, w, H, part) {
  ART.bricks(P, r, x0, w, H);
  P.rect(x0, 0, w, H, 'rgba(30,54,66,0.34)');
  for (let i = 0; i < 26; i++) { const x = x0 + r() * w, len = 20 + r() * H * 0.4; P.rect(x, H * 0.3 + r() * H * 0.3, 2, len, r() < 0.5 ? 'rgba(96,150,150,0.30)' : 'rgba(160,96,50,0.30)'); }
  if (part === 0) {
    const cx = x0 + Math.round(w * 0.62), cy = Math.round(H * 0.5);
    const disc = (R, col, dy = 0) => { for (let y = -R; y < R; y += 3) { const hw = Math.round(Math.sqrt(R * R - (y + 1.5) * (y + 1.5)) / 3) * 3; P.rect(cx - hw, cy + dy + y, hw * 2, 3, col); } };
    disc(42, '#24222c'); disc(39, '#8a8898'); disc(33, '#57545f'); disc(27, '#a6a2b0'); disc(24, '#0e1018', 2);   // a round pipe mouth with a flange
    for (let a = 0; a < 8; a++) P.rect(Math.round(cx + Math.cos(a * Math.PI / 4) * 36) - 2, Math.round(cy + Math.sin(a * Math.PI / 4) * 36) - 2, 4, 4, '#2e2c36');   // bolts
    P.rect(cx - 15, cy + 12, 30, H - cy - 12, 'rgba(120,170,190,0.34)');
    sign(P, x0 + 22, Math.round(H * 0.3), 68, 22, '#e8e4d6', '#2a5a86', '배수로');
  } else {
    for (const [dx, col] of [[0.3, '#6c5248'], [0.58, '#56606c']]) { const x = x0 + Math.round(w * dx); P.rect(x, 0, 30, H - 26, col); P.rect(x + 4, 0, 6, H - 26, 'rgba(255,230,200,0.28)'); P.rect(x + 22, 0, 8, H - 26, 'rgba(0,0,0,0.35)'); for (let y = 30; y < H - 40; y += 74) { P.rect(x - 4, y, 38, 9, '#3a3640'); P.rect(x - 4, y, 38, 2, '#9a96a4'); } }
  }
}
function windowCut(P, r, x0, w, H) {
  const wx = x0 + Math.round(w * 0.26), wy = Math.round(H * 0.3), ww = 150, wh = 92;
  P.rect(wx - 12, wy - 12, ww + 24, wh + 24, '#8a869a'); P.rect(wx - 12, wy - 12, ww + 24, 3, '#c0bccc'); P.rect(wx - 6, wy - 6, ww + 12, wh + 12, '#17151f');
  P.cut(wx, wy, ww, wh);
  for (let x = wx + 24; x < wx + ww - 6; x += 26) { P.rect(x, wy, 5, wh, '#24212e'); P.rect(x, wy, 1, wh, '#6e6a80'); }
  P.rect(wx, wy + 42, ww, 5, '#24212e');
  P.rect(wx - 16, wy + wh + 12, ww + 32, 8, '#a8a2b4'); P.rect(wx - 16, wy + wh + 20, ww + 32, 4, '#16141c');
  shaft(P, r, wx + ww * 0.5, wy + wh + 14, ww * 0.34, 46, H);
}
function crackCut(P, r, x0, w, H) {
  let cx = x0 + w * 0.56, half = 26;
  const end = Math.round(H * 0.56), edge = [];
  for (let y = 0; y < end; y += 6) {
    cx += (r() - 0.62) * 15; half = Math.max(2, 30 * (1 - y / end) + (r() - 0.5) * 13);
    edge.push([cx, y, half]);
  }
  for (const [x, y, h] of edge) { P.rect(x - h - 9, y, h * 2 + 18, 7, '#4a4658'); P.rect(x - h - 4, y, h * 2 + 8, 7, '#8b88a6'); }
  for (const [x, y, h] of edge) P.cut(x - h, y, h * 2, 6);
  for (const [x, y, h] of edge) if (r() < 0.3) ART.rebar(P, r, x - h + r() * h, y, 12);
  let px = edge[edge.length - 1][0], py = end;
  for (let i = 0; i < 6; i++) { const nx = px + (r() - 0.6) * 18, ny = py + 14; P.line(px, py, nx, ny, '#17141f', 2); px = nx; py = ny; }
  shaft(P, r, edge[4][0], 30, 26, 70, H);
  ART.rubble(P, r, x0 + 20, x0 + w - 60, H, H * 0.2, [92, 82, 96]);
}
function galleryCut(P, r, x0, BW, H) {
  const cx = Math.round(x0 + BW * 0.56), rad = BW * 0.4, spring = H * 0.38, foot = Math.round(H * 0.84);
  const topAt = (x, R) => spring - R * 0.62 * Math.sqrt(Math.max(0, 1 - ((x - cx) / R) ** 2));
  for (let x = Math.round(cx - rad - 9); x < cx + rad + 9; x += 3) { const t = topAt(x, rad + 9); P.rect(x, t, 3, foot - t + 4, rgb([104, 98, 112], ((x / 9) | 0) % 2 ? 0.92 : 1.08)); P.rect(x, t, 3, 2, '#b4aebe'); }
  for (let x = Math.round(cx - rad); x < cx + rad; x++) { const t = Math.round(topAt(x, rad)); P.cut(x, t, 1, foot - t); }
  for (let x = Math.round(cx - rad); x < cx + rad; x++) P.rect(x, topAt(x, rad) - 1, 1, 3, '#1a1622');
  for (let y = spring + 14; y < foot; y += 16) for (const s of [-1, 1]) P.rect(cx + s * rad + (s < 0 ? -9 : 0), y, 9, 2, '#3a3444');
  P.rect(cx - rad - 9, foot, rad * 2 + 18, 4, '#b4aebe'); P.rect(cx - rad - 9, foot + 4, rad * 2 + 18, 3, '#1a1622');
  for (let x = cx - rad + 12, i = 0; x < cx + rad; x += 34, i++) { const lean = i === 2 ? 9 : 0; P.line(x + lean, H * 0.72, x, foot, '#7a4e3a', 3); P.line(x + lean, H * 0.72, x + lean, H * 0.72 + 2, '#c08862', 3); }
  P.line(cx - rad, H * 0.73, cx + rad * 0.3, H * 0.735, '#8a5a42', 3); P.line(cx + rad * 0.3, H * 0.735, cx + rad * 0.62, H * 0.82, '#6e4434', 3);
}

function dusk(P, q, cx, BW, H) {
  for (const [half, a] of [[0.47, 0.20], [0.40, 0.17], [0.29, 0.15]]) {
    const style = 'rgba(7,7,20,' + a + ')', knot = [];
    for (let i = 0; i < 64; i++) knot.push(q() - 0.5);
    const jit = (y, o) => { const i = y / 14 + o, j = Math.floor(i); return (knot[j & 63] + (knot[(j + 1) & 63] - knot[j & 63]) * (i - j)) * BW * 0.05; };
    for (let y = 0; y < H; y += 2) {
      const x0 = Math.round(cx - BW * half + jit(y, 0)), x1 = Math.round(cx + BW * half + jit(y, 31));
      P.rect(x0, y, x1 - x0, 2, style);
      for (const [edge, out] of [[x0, -1], [x1, 1]]) if (q() < 0.6) P.rect(edge + out * (1 + Math.floor(q() * 3)), y + (q() < 0.5 ? 0 : 1), 1, 1, style);
    }
  }
}

export function wallSheet(name, W, H, off, cut) {
  const P = ART.sheet(W, H), r = ART.seeded(311 + SHEET_NAMES.indexOf(name) * 97), BW = W / SHEET, cells = CELLS[name];
  const X = (j) => Math.round(j * BW);
  if (cut) { P.x.beginPath(); P.x.rect(cut.x0, 0, cut.w, H); P.x.clip(); }
  for (const c of cells) {
    const x0 = X(c.j), w = X(c.j + 1) - x0;
    if (c.kind === 1) ART.bricks(P, r, x0, w, H);
    else if (c.kind === 2) ART.bareRock(P, r, x0, w, H);
    else if (c.kind === 4) platformWall(P, r, x0, w, H, c.part);
    else if (c.kind === 5) quarantineWall(P, r, x0, w, H, c.part);
    else if (c.kind === 6) fanWall(P, r, x0, w, H, c.part);
    else if (c.kind === 7) drainWall(P, r, x0, w, H, c.part);
    else ART.slabs(P, r, x0, w, H, c.kind === 3 ? [66, 66, 82] : [72, 70, 84], c.kind === 0 && c.j % 3 === 0 && c.open !== 'window');
    if (c.kind === 2) {
      if (cells[imod(c.j - 1, SHEET)].kind !== 2) ART.brokenEdge(P, r, x0, H, 1);
      if (cells[imod(c.j + 1, SHEET)].kind !== 2) ART.brokenEdge(P, r, x0 + w, H, -1);
      if (c.open !== 'crack') ART.rubble(P, r, x0 + 4, x0 + w - 4, H, H * 0.3, [92, 82, 96]);
    }
  }
  const plain = (j) => cells[j].kind <= 2 && !cells[j].open;
  for (let i = 0; i < SHEET * 5; i++) {
    const x = r() * W, len = 30 + r() * r() * H * 0.7, rust = r() < 0.38;
    if (!plain(Math.min(SHEET - 1, (x / BW) | 0))) continue;
    for (let y = 0, px = x; y < len; y += 3) { px += r() < 0.3 ? (r() < 0.5 ? 1 : -1) : 0; P.rect(px, y, 2 + (y < len * 0.5 ? 2 : 0), 3, rust ? 'rgba(132,66,36,0.30)' : 'rgba(10,10,22,0.30)'); }
    if (rust) P.rect(x, len, 2, 8, 'rgba(132,66,36,0.22)');
  }
  for (let i = 0; i < SHEET * 2; i++) { const x = Math.round(r() * W); if (plain(Math.min(SHEET - 1, (x / BW) | 0))) ART.crack(P, r, x, Math.round(20 + r() * H * 0.6), 20 + Math.floor(r() * 56)); }
  dress(P, CELLS, name, W, H);   // each plain bay gets its own door, pipe, cabinet or timber (hd3dtunneldress.js)
  for (const c of cells) {
    if (off && blinks(c)) continue;
    if (c.kind === 4) pool(P, c.j * BW + BW * 0.5, H, BW, '170,204,255');
    else if (c.kind === 5) pool(P, c.j * BW + BW * 0.5, H, BW, c.part ? '235,240,255' : '255,204,70');
    else if (c.lamp === 1) pool(P, c.j * BW + BW * 0.52, H, BW, '255,160,76');
    if (guided(c)) pool(P, c.j * BW + BW * 48 / BAY, H, BW * 0.72, '255,170,86');
  }
  const dado = Math.round(H * 0.86);
  for (const c of cells) {
    const x0 = X(c.j), w = X(c.j + 1) - x0;
    if (c.kind === 2) continue;
    P.rect(x0, dado, w, H - dado, 'rgba(10,9,18,0.42)'); P.rect(x0, dado, w, 2, 'rgba(190,180,196,0.55)');
    if (c.kind <= 1 && c.j % 3 !== 1) for (let x = x0 + 6; x < x0 + w - 20; x += 34) { P.rect(x, dado + 10, 20, 4, '#96743e'); P.rect(x, dado + 14, 20, 1, '#3e3226'); if (r() < 0.35) P.rect(x + r() * 14, dado + 10, 5, 4, '#3a3440'); }
  }
  for (let i = 0; i < W / 2; i++) { const x = r() * W; P.rect(x, H - 2 - r() * r() * 30, 2, 2, r() < 0.5 ? '#24202c' : '#6c5a56'); }
  for (const c of cells) {
    if (c.kind >= 4 || c.open) continue;
    const x0 = X(c.j), x1 = X(c.j + 1);
    for (const [y0, sag, col, th, off] of [[0.07, 9, '#141119', 2, 0], [0.1, 13, '#2c1f22', 2, 0.37], [0.125, 7, '#1b1a26', 1, 0.6]]) {
      for (let x = x0; x < x1; x++) { const u = (x / (BW * 0.8) + off) % 1; P.rect(x, H * y0 + Math.sin(Math.PI * u) * sag, 1, th, col); if (u < 1 / (BW * 0.8)) { P.rect(x - 2, H * y0 - 3, 5, 6, '#4c4a58'); P.rect(x - 2, H * y0 - 3, 5, 2, '#8a8896'); } }
    }
    if (c.j % 3 === 0) {   // a junction box, one hanging open
      const x = Math.round((c.j + 0.76) * BW), y = Math.round(H * 0.52);
      P.rect(x + 6, H * 0.12, 3, y - H * 0.12, '#232029'); P.rect(x, y, 20, 26, '#4c4a52'); P.rect(x, y, 20, 2, '#908c96'); P.rect(x + 18, y, 2, 26, '#201e24'); P.rect(x + 5, y + 8, 3, 3, '#c09a50');
      if (c.j % 6 === 0) { P.rect(x + 2, y + 4, 16, 20, '#14111a'); for (let k = 0; k < 4; k++) P.line(x + 4 + k * 4, y + 6, x + 2 + k * 5 + r() * 6, y + 30 + r() * 16, k % 2 ? '#a05040' : '#2a2a36'); }
    }
  }
  for (const c of cells) {
    const x0 = X(c.j), w = X(c.j + 1) - x0;
    if (c.open === 'window') windowCut(P, r, x0, w, H);
    else if (c.open === 'crack') crackCut(P, r, x0, w, H);
    else if (c.kind === 3) galleryCut(P, r, x0, BW, H);
  }
  if (off) for (const c of cells) if (blinks(c)) dusk(P, lightRng(c.j * 977 + 13), (c.j + 0.5) * BW, BW, H);
  lift(P, cut && cut.x0, cut && cut.w);
  if (cut) return { canvas: P.c };
  const a = P.x.getImageData(0, 0, W, H).data, open = new Int32Array(W + 1);
  for (let x = 0; x < W; x++) {
    let n = 0;
    if (cells[Math.min(SHEET - 1, (x / BW) | 0)].open) for (let y = 0; y < H; y++) if (a[(y * W + x) * 4 + 3] < 128) n++;
    open[x + 1] = open[x] + n;
  }
  return { canvas: P.c, open };
}

export function grainArt() {
  const P = ART.sheet(128, 128), r = ART.seeded(71);
  P.rect(0, 0, 128, 128, '#ececec');
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const v = r(); if (v < 0.34) { const c = v < 0.05 ? 160 : v < 0.14 ? 204 : v < 0.24 ? 222 : 255; P.rect(x, y, 2, 2, rgb([c, c, c])); } }
  for (let y = 20; y < 128; y += 34) for (let x = 0; x < 128; x += 2) if (r() < 0.8) P.rect(x, y + (r() < 0.2 ? 2 : 0), 2, 2, '#b4b4b4');
  for (let i = 0; i < 12; i++) { let x = r() * 128, y = r() * 128; for (let k = 0; k < 9; k++) { P.rect(x, y, 2, 2, '#a8a8a8'); x += r() * 4 - 2; y += 2; } }
  return P.c;
}
export function ceilingArt() {   // twelve cells wide; the bottom row of the picture is the wall end
  const W = 2048, H = 256, P = ART.sheet(W, H), r = ART.seeded(907);
  P.rect(0, 0, W, H, '#2b2938');
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const v = r(); if (v < 0.22) P.rect(x, y, 2, 2, v < 0.06 ? '#17151f' : v < 0.13 ? '#22202d' : '#3a3749'); }
  for (let y = 14; y < H; y += 30 + r() * 14) { P.rect(0, y, W, 2, '#1a1824'); P.rect(0, y + 2, W, 2, '#3e3b4e'); }
  for (let x = 30; x < W; x += 120 + r() * 80) {   // arch ribs, unevenly spaced
    const w = 18 + r() * 8;
    P.rect(x, 0, w, H, '#3d3a4c'); P.rect(x, 0, 4, H, '#5e5a70'); P.rect(x + w - 6, 0, 6, H, '#17151f');
    for (let y = 8; y < H; y += 26) { P.rect(x + 6, y, 3, 3, '#8a8698'); P.rect(x + w - 11, y, 3, 3, '#8a8698'); }
  }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, len = 10 + r() * 50; P.rect(x, y, 3 + r() * 6, len, r() < 0.4 ? 'rgba(130,74,42,0.35)' : 'rgba(6,6,14,0.4)'); }
  for (const [y0, sag, col] of [[60, 8, '#0f0d15'], [68, 11, '#2c1f22'], [150, 6, '#14121c']]) for (let x = 0; x < W; x++) P.rect(x, y0 + Math.abs(Math.sin(x / 67 + sag)) * sag, 1, 3, col);
  return P.c;
}
