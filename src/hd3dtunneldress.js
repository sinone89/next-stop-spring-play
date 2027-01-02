import * as ART from './hd3dart.js?v=0.21';

const IRON = ['#55525f', '#a49eb8', '#25222d'], RUST = ['#6e4537', '#b0704c', '#34211f'], WOOD = ['#5f4a3b', '#9a7a5c', '#2b2120'];
const CONC = ['#7a7688', '#b4aec4', '#3c3948'], GREEN = ['#3f5a50', '#72977f', '#1f2f2c'];
const OUT = '#121018', SHADE = 'rgba(6,5,12,0.46)';

function tools(P, r) {
  const R = (x, y, w, h, c) => P.rect(x, y, w, h, c);
  const solid = (x, y, w, h, [base, hi, lo]) => {
    R(x + 5, y + 5, w, h, SHADE); R(x - 2, y - 2, w + 4, h + 4, OUT); R(x, y, w, h, base);
    R(x, y, w, 2, hi); R(x, y, 2, h - 2, hi); R(x + 2, y + h - 3, w - 2, 3, lo); R(x + w - 3, y + 2, 3, h - 2, lo);
  };
  const rivets = (x, y, w, h) => { for (const [dx, dy] of [[4, 4], [w - 6, 4], [4, h - 7], [w - 6, h - 7]]) { R(x + dx, y + dy, 2, 2, '#c8c2da'); R(x + dx, y + dy + 2, 2, 1, OUT); } };
  const pipeV = (x, y0, y1, d, col) => {
    const [base, hi, lo] = col;
    R(x + d, y0, 5, y1 - y0, SHADE); R(x - 2, y0, d + 4, y1 - y0, OUT); R(x, y0, d, y1 - y0, base); R(x + 2, y0, Math.max(2, d * 0.22), y1 - y0, hi); R(x + d * 0.68, y0, d * 0.32, y1 - y0, lo);
    for (let y = y0 + 26 + r() * 20; y < y1 - 14; y += 74) { solid(x - 4, y, d + 8, 7, col); if (r() < 0.5) for (let i = 0; i < 22; i++) R(x + 2 + r() * (d - 4), y + 9 + i * 2, 2, 2, 'rgba(150,78,42,' + (0.5 - i * 0.02).toFixed(2) + ')'); }
  };
  const cable = (x0, y0, x1, y1, sag, col) => {
    const n = Math.ceil(Math.abs(x1 - x0) + Math.abs(y1 - y0));
    for (let i = 0; i <= n; i += 2) { const t = i / n; R(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t), 2, 2, col); }
  };
  const light = (x, y, col, glow) => { ART.glowSpot(P, x + 3, y + 3, 16, 14, glow, 0.3); R(x - 2, y - 2, 10, 10, OUT); R(x, y, 6, 6, col); R(x, y, 2, 2, '#fff4d8'); };
  const board = (x, y, w, h, back, ink, text) => {
    R(x + 4, y + 4, w, h, SHADE); R(x - 2, y - 2, w + 4, h + 4, OUT); R(x, y, w, h, back); R(x, y, w, 2, 'rgba(255,255,255,0.35)');
    P.x.fillStyle = ink; P.x.font = 'bold 18px Galmuri11, sans-serif'; P.x.textAlign = 'center'; P.x.textBaseline = 'middle'; P.x.fillText(text, Math.round(x + w / 2), Math.round(y + h / 2 + 1));
    for (let i = 0; i < 14; i++) R(x + r() * (w - 3), y + r() * (h - 2), 2, 2, 'rgba(110,60,36,0.55)');
  };
  const stripes = (x, y, w, h) => { R(x - 2, y - 2, w + 4, h + 4, OUT); R(x, y, w, h, '#c99a32'); for (let i = 0; i < w; i += 2) if (((i / 12) | 0) % 2) R(x + i, y, 2, h, '#1c1a20'); R(x, y, w, 2, 'rgba(255,236,180,0.5)'); };
  return { R, solid, rivets, pipeV, cable, light, board, stripes };
}

function weather(T, r, x0, w, H) {
  const { R } = T, sx = x0 + w * (0.14 + r() * 0.72), sy = H * (0.22 + r() * 0.2);
  for (let i = 0; i < 70; i++) { const dx = (r() - 0.5) * 34 * (0.3 + r()), len = 4 + r() * r() * 70; R(sx + dx, sy + r() * 8 - 4, 2, 2, 'rgba(188,188,208,0.42)'); if (i % 4 === 0) R(sx + dx, sy, 2, len, 'rgba(176,178,200,0.14)'); }
  for (let k = 0; k < 2; k++) {
    const mx = x0 + w * (0.08 + r() * 0.78), my = H * (0.8 + r() * 0.12);
    for (let i = 0; i < 90; i++) { const a = r() * 7, d = r() * r(); R(mx + Math.cos(a) * d * 46, my + Math.sin(a) * d * 20, 2, 2, ['#34503f', '#4a6a4c', '#6c8a5e'][(r() * 3) | 0]); }
  }
}

const ARCH = {
  door(T, r, cx, half, top, foot) {
    const { R, solid, rivets, light, board } = T;
    const w = half * 1.5, h = (foot - top) * 0.74, x = cx - w / 2, y = foot - h;
    solid(x - 10, y - 14, w + 20, 14, CONC);
    for (const s of [0, 1]) { const dx = x + s * (w / 2); solid(dx + 2, y + 2, w / 2 - 4, h - 4, s ? IRON : GREEN); for (let k = 1; k < 4; k++) { R(dx + 8, y + h * k / 4, w / 2 - 16, 3, OUT); R(dx + 8, y + h * k / 4 + 3, w / 2 - 16, 2, '#8d87a0'); } rivets(dx + 2, y + 2, w / 2 - 4, h - 4); }
    R(cx - 12, y + h * 0.56, 8, 20, '#c8a860'); R(cx + 5, y + h * 0.56, 8, 20, '#c8a860');
    light(cx - 3, y - 30, '#ff8a5a', '220,90,60'); board(cx - 26, y + h * 0.12, 52, 24, '#d9b23c', '#1c1a1e', '3-B');
  },
  grate(T, r, cx, half, top, foot) {
    const { R, cable } = T;
    for (let x = cx - half + 4; x < cx + half - 4; x += 2) { const t = top + half - Math.sqrt(Math.max(0, half * half - (x - cx) ** 2)) + 6; R(x, t, 2, foot - t, '#0d0b13'); }
    for (let x = cx - half + 14; x < cx + half - 10; x += 22) { const t = top + half - Math.sqrt(Math.max(0, half * half - (x - cx) ** 2)) + 6; R(x, t, 6, foot - t, IRON[0]); R(x, t, 2, foot - t, IRON[1]); R(x + 4, t, 2, foot - t, IRON[2]); }
    for (const y of [top + half * 0.72, foot - (foot - top) * 0.2]) { R(cx - half + 4, y, half * 2 - 8, 8, IRON[0]); R(cx - half + 4, y, half * 2 - 8, 2, IRON[1]); R(cx - half + 4, y + 8, half * 2 - 8, 3, OUT); }
    for (let i = 0; i < 3; i++) cable(cx - half * 0.6 + i * half * 0.5, top + 20, cx - half * 0.3 + i * half * 0.5, top + 70 + r() * 40, 8, '#7a4a38');
    R(cx - 9, foot - (foot - top) * 0.2 - 4, 18, 18, '#b08c3a'); R(cx - 3, foot - (foot - top) * 0.2 + 3, 6, 7, OUT);
  },
  brickup(T, r, cx, half, top, foot) {
    const { R, solid, board } = T, y0 = top + half * 0.6;
    for (let y = y0, j = 0; y < foot - 8; y += 10, j++) for (let x = cx - half * 0.82 - (j % 2) * 9; x < cx + half * 0.82; x += 20) {
      const a = Math.max(cx - half * 0.82, x), b = Math.min(cx + half * 0.82, x + 18), k = r();
      if (b - a > 4) { R(a, y, b - a, 8, ['#8a6a60', '#9c7a6a', '#77605c', '#8f857e'][(k * 4) | 0]); R(a, y, b - a, 2, '#c4a494'); R(a, y + 8, b - a, 2, OUT); }
    }
    const x1 = cx - half * 0.9, x2 = cx + half * 0.9;
    for (const [ya, yb] of [[y0 + 14, foot - 30], [foot - 26, y0 + 22]]) for (let i = 0; i <= 60; i++) { const t = i / 60, x = x1 + (x2 - x1) * t, y = ya + (yb - ya) * t; R(x, y + 14, 5, 5, SHADE); R(x, y, 5, 14, WOOD[0]); R(x, y, 5, 3, WOOD[1]); R(x, y + 11, 5, 3, WOOD[2]); }
    board(cx - 30, y0 + (foot - y0) * 0.36, 60, 26, '#b8463c', '#f4e8dc', '위험');
    solid(cx - half * 0.5, foot - 20, 26, 20, CONC);
  },
  cache(T, r, cx, half, top, foot) {
    const { R, solid, light } = T;
    for (const y of [foot - (foot - top) * 0.52, foot - (foot - top) * 0.26]) { solid(cx - half + 12, y, half * 2 - 24, 6, WOOD); for (let x = cx - half + 18; x < cx + half - 34;) { const w = 18 + r() * 18, h = 16 + r() * 22; solid(x, y - h - 2, w, h, [WOOD, IRON, GREEN, RUST][(r() * 4) | 0]); R(x + w / 2 - 1, y - h, 3, h - 4, OUT); x += w + 7; } }
    for (let x = cx - half + 16; x < cx + half - 40; x += 40) { solid(x, foot - 44, 28, 44, r() < 0.5 ? RUST : GREEN); R(x, foot - 32, 28, 3, OUT); R(x, foot - 14, 28, 3, OUT); R(x + 4, foot - 42, 3, 38, 'rgba(255,240,220,0.22)'); }
    light(cx - 3, top + half * 0.55, '#ffc070', '220,150,80'); R(cx, top + 4, 2, half * 0.55 - 6, OUT);
  },
  mouth(T, r, cx, half, top, foot) {
    const { R, solid } = T, cy = foot - half * 0.72, R0 = half * 0.66;
    for (let y = -R0; y <= R0; y += 2) { const o = Math.sqrt(Math.max(0, R0 * R0 - y * y)), i = Math.sqrt(Math.max(0, (R0 - 13) ** 2 - y * y)); R(cx - o - 2, cy + y, o * 2 + 4, 2, OUT); R(cx - o, cy + y, o * 2, 2, y < 0 ? '#8b86a0' : '#4d495a'); if (i > 0) R(cx - i, cy + y, i * 2, 2, y < -R0 * 0.35 ? '#05040a' : '#141220'); }
    for (let k = 0; k < 10; k++) { const an = k / 10 * Math.PI * 2; R(cx + Math.cos(an) * (R0 - 7) - 2, cy + Math.sin(an) * (R0 - 7) - 2, 4, 4, '#d2cce4'); }
    for (let i = 0; i < 220; i++) { const t = r(), x = cx - half * 0.3 + t * half * 0.6 + (r() - 0.5) * 12, y = cy + R0 - 16 + r() * (foot - cy - R0 + 14); R(x, y, 2 + r() * 3, 2, ['#3e5c62', '#5e868c', '#9cc0c2'][(r() * r() * 3) | 0]); }
    solid(cx - half + 8, foot - 16, 30, 16, CONC); solid(cx + half - 34, foot - 24, 24, 24, CONC);
  },
};

const SLAB = {
  hatch(T, r, x0, w, H) {
    const { R, solid, rivets, light, stripes } = T, bx = x0 + w * 0.5, bw = w * 0.28, top = H * 0.46, foot = H * 0.86;
    solid(bx - 12, top - 12, bw + 24, foot - top + 12, CONC); R(bx, top, bw, foot - top, OUT);
    solid(bx + 3, top + 3, bw - 6, foot - top - 6, IRON); rivets(bx + 3, top + 3, bw - 6, foot - top - 6);
    R(bx + bw * 0.5 - 14, top + 26, 28, 20, OUT); R(bx + bw * 0.5 - 11, top + 29, 22, 14, '#31485a'); R(bx + bw * 0.5 - 9, top + 31, 8, 3, '#9cc4d4');
    R(bx + 12, top + (foot - top) * 0.55, 24, 6, '#c8c2da'); stripes(bx - 12, top - 28, bw + 24, 12); light(bx + bw * 0.5 - 3, top - 50, '#7fe0a8', '90,200,140');
  },
  cabinet(T, r, x0, w, H) {
    const { R, solid, rivets, cable, light } = T, ty = H * 0.27;
    solid(x0 + w * 0.14, ty, w * 0.74, 8, IRON);
    for (let i = 0; i < 4; i++) cable(x0 + w * (0.14 + i * 0.18), ty + 10, x0 + w * (0.32 + i * 0.18), ty + 10, 10 + r() * 22, ['#17141d', '#6e3c34', '#2f4d5c', '#17141d'][i]);
    for (const [fx, fy, fw, fh, col] of [[0.18, 0.5, 0.18, 0.26, GREEN], [0.6, 0.44, 0.24, 0.34, IRON]]) {
      const x = x0 + w * fx, y = H * fy, bw = w * fw, bh = H * fh;
      cable(x + bw * 0.4, ty + 8, x + bw * 0.4, y, 0, '#17141d'); cable(x + bw * 0.7, ty + 8, x + bw * 0.7, y, 0, '#6e3c34');
      solid(x, y, bw, bh, col); rivets(x, y, bw, bh); for (let k = 0; k < 5; k++) { R(x + 10, y + bh * 0.5 + k * 8, bw - 20, 3, OUT); R(x + 10, y + bh * 0.5 + k * 8 + 3, bw - 20, 1, '#b8b2cc'); }
      light(x + 10, y + 12, '#7fe0a8', '90,200,140'); light(x + 26, y + 12, '#ff7a5a', '220,90,60');
      R(x + bw - 24, y + 12, 14, 12, '#e0b83c'); R(x + bw - 19, y + 15, 3, 6, OUT);
    }
  },
  spall(T, r, x0, w, H) {
    const { R } = T, cx = x0 + w * 0.6, cy = H * 0.52, rx = w * 0.2, ry = H * 0.19;
    const edge = []; for (let y = -ry; y < ry; y += 4) edge.push([y, rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)) * (0.7 + r() * 0.5), (r() - 0.5) * 16]);
    for (const [y, h, d] of edge) R(cx - h + d - 5, cy + y - 3, h * 2 + 10, 10, '#a8a2b8');
    for (const [y, h, d] of edge) R(cx - h + d, cy + y, h * 2, 4, y < -ry * 0.4 ? '#14111c' : '#262130');
    for (let x = -rx * 0.72; x < rx * 0.72; x += 20) { R(cx + x, cy - ry * 0.66 - r() * 8, 4, ry * 1.3 + r() * 12, '#6a4034'); R(cx + x, cy - ry * 0.66, 2, ry * 1.2, '#8c5a46'); }
    for (let y = -ry * 0.4; y < ry * 0.6; y += 24) { R(cx - rx * 0.78, cy + y, rx * 1.56, 4, '#6a4034'); R(cx - rx * 0.78, cy + y, rx * 1.56, 2, '#84523f'); }
    ART.rubble(P0, r, cx - rx, cx + rx, H * 0.9, H * 0.1, [112, 106, 124]);
  },
  ladder(T, r, x0, w, H) {
    const { R, solid, board } = T, x = x0 + w * 0.56, lw = 36;
    for (const s of [0, lw]) { R(x + s + 7, H * 0.16, 4, H * 0.72, SHADE); R(x + s - 2, H * 0.15, 9, H * 0.72, OUT); R(x + s, H * 0.15, 5, H * 0.72, RUST[0]); R(x + s, H * 0.15, 2, H * 0.72, RUST[1]); }
    for (let y = H * 0.19; y < H * 0.86; y += 22) { R(x + 5, y + 6, lw - 5, 3, SHADE); R(x + 5, y, lw - 5, 5, IRON[0]); R(x + 5, y, lw - 5, 2, IRON[1]); }
    solid(x - 14, H * 0.14, lw + 34, 9, CONC);
    board(x0 + w * 0.22, H * 0.46, 64, 28, '#2f5a46', '#e6f0dc', '비상');
  },
  vent(T, r, x0, w, H) {
    const { R, solid, rivets, cable } = T, x = x0 + w * 0.46, y = H * 0.38, vw = w * 0.36, vh = H * 0.3;
    solid(x - 8, y - 8, vw + 16, vh + 16, CONC); R(x, y, vw, vh, '#0d0b13');
    for (let k = 4; k < vh - 6; k += 13) { R(x + 2, y + k, vw - 4, 6, IRON[0]); R(x + 2, y + k, vw - 4, 2, IRON[1]); }
    rivets(x - 8, y - 8, vw + 16, vh + 16);
    for (let i = 0; i < 70; i++) R(x + r() * vw, y + vh + 8 + r() * r() * H * 0.18, 2, 4 + r() * 10, 'rgba(8,6,14,0.35)');
    cable(x0 + w * 0.12, H * 0.34, x - 8, y + 20, 22, '#17141d'); cable(x0 + w * 0.12, H * 0.31, x - 8, y + 6, 16, '#6e3c34');
  },
};

function props(T, r, x0, w, H) {
  const { R, solid, cable, light } = T, t = H * 0.24;
  for (const fx of [0.2, 0.76]) {
    const x = x0 + w * fx; solid(x, t, 18, H * 0.9 - t, WOOD);
    for (let y = t + 20; y < H * 0.86; y += 31) { R(x + 5, y, 2, 16, WOOD[2]); R(x + 11, y + 9, 2, 11, WOOD[1]); }
    solid(x - 3, t + 34, 24, 7, IRON); solid(x - 3, H * 0.72, 24, 7, IRON); solid(x - 6, H * 0.88, 30, 12, CONC);
  }
  solid(x0 + w * 0.13, t - 16, w * 0.76, 16, WOOD); R(x0 + w * 0.2, t - 9, w * 0.5, 2, WOOD[2]);
  for (const [a, b] of [[0.26, 0.4], [0.76, 0.62]]) for (let i = 0; i <= 26; i++) { const u = i / 26, x = x0 + w * (a + (b - a) * u), y = t + 58 * (1 - u); R(x, y, 7, 7, WOOD[0]); R(x, y, 7, 2, WOOD[1]); R(x, y + 7, 7, 2, OUT); }
  cable(x0 + w * 0.6, t, x0 + w * 0.6, t + 40, 0, OUT); light(x0 + w * 0.6 - 3, t + 40, '#ffc070', '220,150,80');
}

let P0 = null;   // the sheet being dressed, for the one helper that wants the whole of it
const ARCHES = Object.keys(ARCH), SLABS = Object.keys(SLAB);
export function dress(P, sheets, name, W, H) {
  const BW = W / sheets[name].length;
  let brick = 0, slab = 0;
  for (const [n, cells] of Object.entries(sheets)) for (const c of cells) {
    const mine = n === name && c.kind <= 2 && !c.open;
    const turn = c.kind === 1 ? brick : slab;
    if (c.kind <= 2 && !c.open) { if (c.kind === 1) brick++; else if (c.kind === 0) slab++; }
    if (!mine) continue;
    const r = ART.seeded(5003 + c.j * 131 + name.charCodeAt(0) * 17), T = tools(P, r), x0 = Math.round(c.j * BW), w = Math.round((c.j + 1) * BW) - x0;
    P0 = P;
    weather(T, r, x0, w, H);
    if (c.kind === 2) { props(T, r, x0, w, H); continue; }
    if (c.kind === 1) ARCH[ARCHES[turn % ARCHES.length]](T, r, x0 + w * 0.54, w * 0.29, H * 0.46 - w * 0.29, H * 0.86);
    else SLAB[SLABS[turn % SLABS.length]](T, r, x0, w, H);
    const left = turn % 2 === 0;
    T.pipeV(x0 + w * (c.kind === 1 ? (left ? 0.13 : 0.88) : left ? 0.34 : 0.9), 0, H * 0.86, c.kind === 1 ? 13 : 16, turn % 3 ? IRON : RUST);
    if (turn % 2) T.board(x0 + w * (c.kind === 1 ? 0.1 : 0.12), H * 0.6, 42, 24, '#d6d2c4', '#26232c', String(31 + (c.j * 7 + name.charCodeAt(0)) % 60));
  }
}

export function lift(P, x0 = 0, w = P.w) {
  x0 = Math.max(0, Math.floor(x0)); w = Math.min(P.w - x0, Math.ceil(w));
  if (w <= 0) return;
  const img = P.x.getImageData(x0, 0, w, P.h), a = img.data, lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = (v - 44) * 1.2 + 48;
  for (let i = 0; i < a.length; i += 4) { a[i] = lut[a[i]]; a[i + 1] = lut[a[i + 1]]; a[i + 2] = lut[a[i + 2]]; }
  P.x.putImageData(img, x0, 0);
}
