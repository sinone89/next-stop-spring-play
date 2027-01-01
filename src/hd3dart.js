const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const seeded = (s) => { let i = 0; return () => hash(s, ++i); };

export function sheet(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  const P = {
    c, x, w, h,
    rect(px, py, pw, ph, col) { x.fillStyle = col; x.fillRect(Math.round(px), Math.round(py), Math.max(1, Math.round(pw)), Math.max(1, Math.round(ph))); },
    dot(px, py, col) { x.fillStyle = col; x.fillRect(Math.round(px), Math.round(py), 1, 1); },
    cut(px, py, pw, ph) { x.clearRect(Math.round(px), Math.round(py), Math.round(pw), Math.round(ph)); },
    line(x0, y0, x1, y1, col, th = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      x.fillStyle = col;
      for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th, th);
    },
  };
  return P;
}
const rgb = (c, k = 1) => 'rgb(' + c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',') + ')';

const HOLE = '#3b2c46', HOLE_DK = '#2b2136';
export function crack(P, r, px, py, len) {
  let x = px, y = py;
  for (let i = 0; i < len; i++) { P.dot(x, y, 'rgba(36,24,30,0.85)'); P.dot(x + 1, y, 'rgba(255,226,196,0.28)'); y += 1; if (r() < 0.5) x += r() < 0.5 ? -1 : 1; }
}
function stain(P, r, px, py, len) {
  P.rect(px, py, 2, len * 0.55, 'rgba(40,24,26,0.30)'); P.rect(px, py + len * 0.55, 1, len * 0.45, 'rgba(40,24,26,0.22)');
  if (r() < 0.5) P.rect(px + 3, py, 1, len * 0.4, 'rgba(40,24,26,0.22)');
}
function peel(P, r, px, py, s, wall) {   // flaked paint: a lighter patch with a shadowed lower lip
  for (let i = 0; i < 5; i++) {
    const x = px + Math.round((r() - 0.5) * s * 2), y = py + Math.round((r() - 0.5) * s), w = 2 + Math.round(r() * s), h = 1 + Math.round(r() * s * 0.6);
    P.rect(x, y, w, h, rgb(wall, 1.2)); P.rect(x, y + h, w, 1, rgb(wall, 0.72));
  }
}
function chunk(P, x, y, s, tone) {   // one broken stone: light top-left, mid body, dark foot
  P.rect(x, y, s, s * 0.75, rgb(tone, 1)); P.rect(x, y, Math.max(1, s - 1), 1, rgb(tone, 1.32)); P.rect(x, y, 1, Math.max(1, s * 0.6), rgb(tone, 1.2));
  P.rect(x + 1, y + s * 0.75 - 1, s - 1, 1, rgb(tone, 0.6)); P.rect(x + s - 1, y + 1, 1, s * 0.6, rgb(tone, 0.75));
}
export function rubble(P, r, x0, x1, base, high, tone) {
  const n = Math.round((x1 - x0) * high / 9);
  for (let i = 0; i < n; i++) {
    const t = r(), x = x0 + t * (x1 - x0), top = high * Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, t))), y = base - 2 - r() * top;
    chunk(P, x, y, 2 + Math.round(r() * 4), ((k) => tone.map((v) => v * k))(0.8 + r() * 0.35));
  }
  for (let x = x0; x < x1; x += 2) { const t = (x - x0) / (x1 - x0); P.rect(x, base - 1 - high * 0.45 * Math.sin(Math.PI * t), 2, high * 0.45 * Math.sin(Math.PI * t) + 1, rgb(tone, 0.72)); }
  for (let i = 0; i < n * 0.5; i++) { const t = r(), x = x0 + t * (x1 - x0); chunk(P, x, base - 2 - r() * high * 0.45 * Math.sin(Math.PI * t), 2 + Math.round(r() * 3), ((k) => tone.map((v) => v * k))(0.85 + r() * 0.3)); }
}
export function rebar(P, r, x, y, len) {
  const bend = r() < 0.5 ? -1 : 1, up = len * (0.6 + r() * 0.4);
  P.line(x, y, x, y - up, '#8d523c'); P.line(x, y - up, x + bend * (1 + r() * 4), y - up - 1 - r() * 3, '#a2604a');
}
function window_(P, r, x, y, w, h, wall, kind) {
  P.rect(x - 1, y - 1, w + 2, 1, rgb(wall, 0.62));
  if (kind === 0) {           // gone: a dark violet hole, inner wall catching light on the right
    P.rect(x, y, w, h, HOLE); P.rect(x, y, w, Math.max(1, h * 0.3), HOLE_DK); P.rect(x + w - 1, y, 1, h, rgb(wall, 0.9));
  } else if (kind === 1) {    // boarded up
    P.rect(x, y, w, h, HOLE_DK);
    const wood = [138, 98, 66];
    for (let j = 0; j < h; j += 3) { P.rect(x - 1, y + j + (hash(x, y + j) < 0.3 ? 1 : 0), w + 2, 2, rgb(wood, 0.85 + hash(x + j, y) * 0.35)); }
    P.line(x, y + h - 1, x + w - 1, y, rgb(wood, 1.3));
  } else if (kind === 2) {    // bare frame
    P.rect(x, y, w, h, HOLE); P.rect(x + (w >> 1), y, 1, h, rgb(wall, 1.15)); P.rect(x, y + (h >> 1), w, 1, rgb(wall, 1.15));
    P.cut(0, 0, 0, 0);
  } else {                    // torn blind
    P.rect(x, y, w, h, HOLE);
    for (let i = 0; i < w; i++) P.rect(x + i, y, 1, 1 + hash(x + i, y) * h * 0.7, i % 2 ? '#8a7466' : '#a08876');
  }
  P.rect(x - 1, y + h, w + 2, 1, rgb(wall, 1.35));   // sill
}

const WALLS = [[142, 128, 122], [128, 116, 118], [150, 130, 112], [120, 118, 124]];

function apartment(v, sc) {
  const r = seeded(9100 + v * 37), W = Math.max(30, Math.round((135 + r() * 70) * sc)), H = Math.max(36, Math.round((150 + r() * 100) * sc));
  const top = Math.round(34 * sc) + 6, P = sheet(W, H + top), wall = WALLS[v % WALLS.length], base = H + top;
  const fh = Math.max(9, Math.round(30 * sc)), left = v % 2 === 0, tw = Math.round(W * (0.3 + r() * 0.16));
  P.rect(0, top, W, H, rgb(wall));
  for (let f = 0; base - (f + 1) * fh > top; f++) {
    const y = base - (f + 1) * fh, ww = Math.max(3, Math.round((9 + r() * 8) * sc)), wh = Math.max(4, Math.min(fh - 3, Math.round((12 + r() * 6) * sc))), gap = ww + Math.max(3, Math.round((8 + r() * 9) * sc));
    P.rect(0, y + fh - 1, W, 1, rgb(wall, 0.7)); P.rect(0, y + fh, W, 1, rgb(wall, 1.16));
    for (let x = 3 + Math.round(r() * 3); x + ww < W - 3; x += gap) {
      const k = r() < 0.42 ? 0 : r() < 0.45 ? 1 : r() < 0.7 ? 2 : 3;
      window_(P, r, x, y + 2, ww, wh, wall, k);
      if (r() < 0.3) stain(P, r, x + 1, y + 3 + wh, fh * (0.5 + r()));
    }
    if (r() < 0.28) { const bx = r() * W * 0.5; P.rect(bx, y + fh - 2, W * 0.35, 2, rgb(wall, 1.3)); P.rect(bx, y + fh, W * 0.35, 1, rgb(wall, 0.55)); for (let x = bx; x < bx + W * 0.35; x += 3) P.rect(x, y + fh - 6, 1, 4, rgb(wall, 0.6)); }
  }
  for (let i = 0; i < 3; i++) peel(P, r, r() * W, top + r() * H, Math.max(2, 7 * sc), wall);
  for (let i = 0; i < 3; i++) crack(P, r, 3 + r() * (W - 6), top + r() * H * 0.6, H * (0.12 + r() * 0.2));
  const tx = left ? 0 : W - tw;
  for (let f = 0; base - (f + 1) * fh > top - fh; f++) {
    const y = base - (f + 1) * fh, reach = Math.round(tw * (0.55 + r() * 0.45)), x0 = left ? tw - reach : W - tw;
    P.rect(tx, y, tw, fh, f % 2 ? '#4a3850' : '#554058');
    P.rect(tx, y, tw, 2, HOLE_DK);
    if (r() < 0.75) { const wx = tx + 2 + r() * (tw - 6); P.rect(wx, y + 2, 2, fh - 4, rgb(wall, 0.82)); P.rect(wx, y + 2, 1, fh - 4, rgb(wall, 1.05)); }
    if (r() < 0.5) window_(P, r, tx + 3 + r() * Math.max(1, tw - 12), y + 3, Math.max(3, Math.round(8 * sc)), Math.max(3, Math.round(9 * sc)), [96, 74, 92], 0);
    P.rect(x0, y + fh - 2, reach, 2, rgb(wall, 1.42)); P.rect(x0, y + fh, reach, 1, rgb(wall, 0.5));
    if (r() < 0.6) P.line(left ? x0 : x0 + reach - 1, y + fh - 1, (left ? x0 - 3 : x0 + reach + 2), y + fh + 3 + r() * 4, '#8d523c');
    P.cut(left ? 0 : x0 + reach, y, left ? x0 : W - x0 - reach, fh - 2);
  }
  let cut = 0;
  for (let x = 0; x < W; x++) {
    if (x % 4 === 0) cut = Math.round((r() * 0.09 + (Math.max(0, (left ? tw - x : x - (W - tw)) / tw)) * 0.3) * H);
    P.cut(x, 0, 1, top + cut);
    P.rect(x, top + cut, 1, 1, rgb(wall, 1.4));
    if (x % 9 === 4 && r() < 0.6) rebar(P, r, x, top + cut, 6 + 14 * sc);
  }
  const rx = left ? W - 6 - Math.round(30 * sc) : 4, kind = v % 3;
  if (kind === 0) {
    const tw2 = Math.round(26 * sc) + 4, th = Math.round(20 * sc) + 3, y = top - th + 2;
    P.line(rx + 2, top + 4, rx + 2, y + th, '#3e3440', 2); P.line(rx + tw2 - 3, top + 4, rx + tw2 - 3, y + th, '#3e3440', 2);
    P.rect(rx, y, tw2, th - 3, '#97827a'); P.rect(rx, y, 2, th - 3, '#c3a58c'); P.rect(rx + tw2 - 3, y, 3, th - 3, '#6d5c60'); P.rect(rx + 1, y - 2, tw2 - 2, 2, '#a5604a'); P.rect(rx, y + th * 0.35, tw2, 1, '#8d523c');
  } else if (kind === 1) {
    const ax = rx + 6, y = top - Math.round(32 * sc) - 2;
    P.line(ax, top + 3, ax, y, '#4a4048'); for (let j = 0; j < 3; j++) P.rect(ax - 4 + j, y + 2 + j * 4, 9 - j * 2, 1, '#8a7c80'); P.line(ax, y + 8, ax + 9, top + 3, 'rgba(60,50,60,0.6)');
  }
  P.rect(0, top + H * 0.3, 1, H * 0.7, rgb(wall, 1.3)); P.rect(W - 2, top + H * 0.3, 2, H * 0.7, rgb(wall, 0.68));
  rubble(P, r, 0, W * 0.62, base, 6 + 18 * sc, wall);
  if (r() < 0.8) rubble(P, r, W * 0.55, W, base, 4 + 10 * sc, wall);
  return { c: P.c, depth: Math.round(34 * sc) + 4 };
}

function factory(v, sc) {
  const r = seeded(9400 + v * 41), W = Math.max(56, Math.round((250 + r() * 80) * sc)), H = Math.max(22, Math.round((68 + r() * 26) * sc)), th = Math.max(12, Math.round((46 + r() * 20) * sc));
  const P = sheet(W, H + th + 4), base = P.h, wt = base - H, brick = v % 2 ? [134, 92, 82] : [128, 108, 104];
  P.rect(0, wt, W, H, rgb(brick));
  for (let y = wt + 3; y < base; y += 3) { P.rect(0, y, W, 1, rgb(brick, 0.86)); for (let x = (y % 6) * 1.5; x < W; x += 9) P.rect(x, y - 2, 1, 2, rgb(brick, 0.86)); }
  P.rect(0, wt, W, 2, rgb(brick, 1.34)); P.rect(0, wt + 2, W, 1, rgb(brick, 0.6));
  const bay = Math.max(16, Math.round(62 * sc)), ww = Math.max(3, Math.round(14 * sc)), wh = Math.max(7, Math.round(H * 0.5));
  const door = 1 + (v % 2);
  for (let i = 0, x = 4; x + ww < W - 3; i++, x += bay) {
    P.rect(x - Math.round(bay * 0.22), wt, 3, H, rgb(brick, 1.16)); P.rect(x - Math.round(bay * 0.22) + 3, wt, 1, H, rgb(brick, 0.66));
    if (i === door) {   // a big door, one leaf hanging
      const dw = Math.round(bay * 0.6), dh = Math.round(H * 0.72);
      P.rect(x - 1, base - dh - 2, dw + 2, 2, rgb(brick, 1.4)); P.rect(x, base - dh, dw, dh, HOLE);
      for (let j = 0; j < dh - 2; j += 2) P.rect(x + j * 0.18, base - dh + j, dw * 0.42, 1, j % 4 ? '#7a6a70' : '#62545e');
      continue;
    }
    window_(P, r, x, wt + Math.round(H * 0.24), ww, wh, brick, r() < 0.4 ? 2 : r() < 0.6 ? 0 : 1);
    const wy = wt + Math.round(H * 0.24);   // a lintel above and a sill that casts a shadow
    P.rect(x - 2, wy - 3, ww + 4, 2, rgb(brick, 1.46)); P.rect(x - 2, wy + wh, ww + 4, 2, rgb(brick, 1.38)); P.rect(x - 1, wy + wh + 2, ww + 4, 2, rgb(brick, 0.56));
    if (r() < 0.5) stain(P, r, x + 2, wt + 3, H * 0.6);
  }
  const q = seeded(9401 + v * 47);   // its own dice, so the rest of the building stays as it was
  for (let i = 0; i < W * H / 190; i++) {   // patched and weathered brick
    const x = Math.round(q() * (W - 8)), y = wt + 3 + Math.floor(q() * (H - 6) / 3) * 3, door2 = 4 + door * bay;
    if (x > door2 - 8 && x < door2 + bay * 0.6) continue;
    P.rect(x, y, 3 + Math.round(q() * 6), 2, rgb(brick, q() < 0.5 ? 0.8 : 1.2));
  }
  P.rect(0, wt + Math.round(H * 0.13), W, 1, rgb(brick, 1.42)); P.rect(0, wt + Math.round(H * 0.13) + 1, W, 2, rgb(brick, 0.64));
  for (let x = Math.round(bay * 0.72); x < W - 8; x += bay * 2) {   // rain pipes
    P.rect(x, wt + 2, 2, H - 4, '#4e3f46'); P.rect(x, wt + 2, 1, H - 4, rgb(brick, 1.25));
    for (let y = wt + 8; y < base - 6; y += 9) P.rect(x - 1, y, 4, 1, '#3a2e36');
  }
  for (let i = 0; i < 2; i++) crack(P, r, r() * W, wt + 2, H * 0.7);
  peel(P, r, r() * W, wt + H * 0.5, 8 * sc, brick);
  const span = Math.max(20, Math.round(78 * sc)), steel = '#7c5c58', lit = '#c79a7c';
  for (let x = 0, i = 0; x < W - 6; x += span, i++) {
    const x1 = Math.min(W - 2, x + span), broken = i === (v % 3) + 1;
    P.line(x, wt, x, wt - th, steel, 2); P.line(x, wt - th, x, wt, lit);
    if (broken) { P.line(x, wt - th, x + (x1 - x) * 0.45, wt - th * 0.45, steel, 2); P.line(x + (x1 - x) * 0.45, wt - th * 0.45, x + (x1 - x) * 0.5, wt - th * 0.1, steel); continue; }
    P.line(x, wt - th, x1, wt - 1, steel, 2); P.line(x + 1, wt - th - 1, x1, wt - 2, lit);
    for (let k = 1; k < 4; k++) { const px = x + (x1 - x) * k / 4, py = wt - th + th * k / 4; P.line(px, py, px, wt, steel); P.line(px, wt, px - (x1 - x) / 4, py - th / 4, steel); }
    if (r() < 0.35) for (let k = 0; k < (x1 - x) * 0.55; k++) { const py = wt - th + th * k / (x1 - x); P.rect(x + k, py, 1, th * 0.22, k % 4 < 2 ? '#8e6258' : '#a7786a'); }
    for (let f = 0.36; f < 1; f += 0.3) P.line(x + 1, wt - th + th * f, x + (x1 - x) * f - 1, wt - th + th * f, '#5e444a');   // purlins across the bay
  }
  P.rect(0, wt - 1, W, 2, steel);
  P.rect(W - 2, wt, 2, H, rgb(brick, 0.66)); P.rect(0, wt, 1, H, rgb(brick, 1.3));
  rubble(P, r, W * (0.08 + r() * 0.5), W * (0.45 + r() * 0.5), base, 5 + 12 * sc, brick);
  return { c: P.c, depth: Math.round(42 * sc) + 4 };
}

function chimney(v, sc) {
  const r = seeded(9700 + v * 43), W = Math.max(26, Math.round(96 * sc)), H = Math.max(54, Math.round((240 + r() * 80) * sc));
  const P = sheet(W, H + 4), base = P.h, brick = v % 2 ? [150, 92, 76] : [136, 112, 104];
  const wb = Math.max(9, Math.round(36 * sc)), wt = Math.max(6, Math.round(23 * sc)), cx = Math.round(W * (v % 2 ? 0.34 : 0.66)), top = base - H + 2;
  for (let y = top; y < base; y++) {
    const w = Math.round(wt + (wb - wt) * (y - top) / H), x = cx - (w >> 1);
    P.rect(x, y, w, 1, rgb(brick)); P.rect(x, y, Math.max(2, w * 0.24), 1, rgb(brick, 1.28)); P.rect(x + w - Math.max(2, w * 0.3), y, Math.max(2, w * 0.3), 1, rgb(brick, 0.7));
    if ((y - top) % 4 === 3) P.rect(x, y, w, 1, 'rgba(40,24,28,0.24)');
  }
  for (let y = top + 7; y < base - 8; y += Math.max(12, Math.round(52 * sc))) {   // iron hoops
    const w = Math.round(wt + (wb - wt) * (y - top) / H) + 2;
    P.rect(cx - (w >> 1), y, w, 2, '#6d5058'); P.rect(cx - (w >> 1), y, w * 0.4, 1, '#c29078');
    stain(P, r, cx - (w >> 2), y + 2, 12);
  }
  const lx = cx - (wb >> 2);
  for (let y = top + 6; y < base - 4; y += 3) P.rect(lx, y, 3, 1, 'rgba(46,32,40,0.9)');
  crack(P, r, cx + 1, top + 4, H * 0.3);
  for (let x = cx - (wt >> 1) - 1; x <= cx + (wt >> 1) + 1; x += 3) { const d = Math.round(r() * 7); P.cut(x, top - 2, 3, d + 2); P.rect(x, top + d, 3, 2, rgb(brick, 1.42)); }
  rebar(P, r, cx - 2, top + 4, 9);
  const sw = Math.round(W * 0.46), sh = Math.max(10, Math.round(46 * sc)), sx = v % 2 ? W - sw : 0, shed = [126, 114, 112];
  P.rect(sx, base - sh, sw, sh, rgb(shed)); P.rect(sx, base - sh - 2, sw, 2, rgb([150, 92, 72])); P.rect(sx, base - sh, sw, 1, rgb(shed, 0.6));
  window_(P, r, sx + sw * 0.3, base - sh * 0.68, Math.max(3, sw * 0.35), Math.max(3, sh * 0.35), shed, 0);
  P.line(sx + sw * 0.5, base - sh - 2, cx, base - sh - Math.round(18 * sc), '#8a6a66', 2);
  rubble(P, r, 0, W, base, 4 + 9 * sc, brick);
  return { c: P.c, depth: Math.round(22 * sc) + 3 };
}

function shop(v, sc) {
  const r = seeded(9900 + v * 47), W = Math.max(36, Math.round((150 + r() * 60) * sc)), H = Math.max(22, Math.round((66 + r() * 16) * sc));
  const top = Math.round(20 * sc) + 4, P = sheet(W, H + top), base = P.h, wall = WALLS[(v + 2) % WALLS.length];
  P.rect(0, top, W, H, rgb(wall));
  P.rect(0, top, W, 3, rgb(wall, 1.34)); P.rect(0, top + 3, W, 1, rgb(wall, 0.6));
  const ay = top + Math.round(H * 0.36), split = Math.round(W * (0.5 + r() * 0.12));
  const sx = 3, sw = split - 5, sh = base - ay - 2;
  P.rect(sx, ay, sw, sh, HOLE); for (let y = ay; y < ay + sh * 0.55; y += 2) { P.rect(sx, y, sw, 1, '#9a8884'); P.rect(sx, y + 1, sw, 1, '#6e5e66'); }
  P.line(sx, ay + sh * 0.55, sx + sw, ay + sh * 0.68, '#b39c8e');
  window_(P, r, split + 3, ay + 3, Math.max(4, W - split - 8), Math.max(4, Math.round(sh * 0.5)), wall, v % 2 ? 2 : 0);
  for (let x = 0; x < sw + 4; x++) { const h = 3 + Math.round(hash(x >> 2, v) * 5) + (x % 4 === 0 ? 1 : 0); P.rect(x + 1, ay - 4, 1, h, (x >> 2) % 2 ? '#a5594c' : '#b9a28c'); P.rect(x + 1, ay - 4, 1, 1, '#d8bca0'); }
  const gw = Math.round(W * 0.55), gx = Math.round(W * (0.1 + r() * 0.25)), gh = Math.max(5, Math.round(16 * sc));
  for (let i = 0; i < gw; i++) { const d = i > gw * 0.55 ? (i - gw * 0.55) * 0.28 : 0; P.rect(gx + i, top - gh * 0.55 + d, 1, gh, i % 7 < 5 ? '#94503f' : '#a86450'); P.rect(gx + i, top - gh * 0.55 + d, 1, 1, '#d29070'); if (i % 5 === 1) P.rect(gx + i, top - gh * 0.1 + d, 3, 2, 'rgba(226,200,170,0.55)'); }
  P.rect(W - 11, top + 6, 8, 6, '#b7a99c'); P.rect(W - 11, top + 11, 8, 1, '#5c4c54'); for (let y = top + 7; y < top + 11; y += 2) P.rect(W - 9, y, 4, 1, '#6e5e66');
  for (let x = 0; x < W; x += 3) if (hash(x, v + 5) < 0.3) P.cut(x, top, 3, 1 + hash(x, v) * 3);
  if (r() < 0.7) rebar(P, r, W - 5, top + 2, 8);
  stain(P, r, W - 7, top + 13, H * 0.5); crack(P, r, split, top + 5, H * 0.45); peel(P, r, W * 0.8, top + H * 0.75, 7 * sc, wall);
  P.rect(0, top, 1, H, rgb(wall, 1.3)); P.rect(W - 2, top, 2, H, rgb(wall, 0.68));
  rubble(P, r, W * 0.5, W, base, 3 + 9 * sc, wall);
  return { c: P.c, depth: Math.round(30 * sc) + 4 };
}

function wallBit(v, sc) {
  const r = seeded(9950 + v * 53), W = Math.max(24, Math.round((90 + r() * 80) * sc)), H = Math.max(14, Math.round((34 + r() * 40) * sc));
  const P = sheet(W, H + 12), base = P.h, wall = v % 2 ? [134, 96, 86] : [130, 118, 116], top = base - H;
  P.rect(0, top, W, H, rgb(wall));
  for (let y = top + 3; y < base; y += 4) { P.rect(0, y, W, 1, rgb(wall, 0.82)); for (let x = (y % 8); x < W; x += 9) P.rect(x, y - 3, 1, 3, rgb(wall, 0.82)); }
  if (H > 22) window_(P, r, W * 0.3, top + H * 0.35, Math.max(4, W * 0.16), Math.max(5, H * 0.34), wall, v % 3 === 0 ? 2 : 0);
  let cut = 0;
  for (let x = 0; x < W; x++) {
    if (x % 5 === 0) cut = Math.round(H * (0.05 + Math.abs(x / W - 0.25 - 0.1 * (v % 3)) * 0.75) + r() * 4);
    P.cut(x, 0, 1, top + cut); P.rect(x, top + cut, 1, 1, rgb(wall, 1.45));
  }
  rebar(P, r, W * 0.2, top + H * 0.2, 10); rebar(P, r, W * 0.72, top + H * 0.55, 8);
  crack(P, r, W * 0.6, top + H * 0.4, H * 0.4);
  rubble(P, r, 0, W, base, 4 + 10 * sc, wall);
  return { c: P.c, depth: Math.round(14 * sc) + 3 };
}

const CAR_BODY = [[122, 58, 50], [72, 92, 86], [68, 82, 102], [114, 98, 80], [84, 88, 64], [104, 99, 94], [74, 58, 54], [88, 80, 78]];
const INK = '#241a28';
function outline(P) {
  const d = P.x.getImageData(0, 0, P.w, P.h).data, on = (x, y) => x >= 0 && y >= 0 && x < P.w && y < P.h && d[(y * P.w + x) * 4 + 3] > 127;
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) P.dot(x, y, INK);
}
function carFlip(v) {   // on its roof: the same side view turned over, the roof resting on the ground
  const up = carPic(v - 1), P = sheet(116, 46), x = P.x;
  x.save(); x.translate(0, 49); x.scale(1, -1); x.drawImage(up.c, 0, 0); x.restore();
  P.line(14, 15, 102, 15, '#2b2136', 2); P.line(30, 12, 84, 13, '#7a5a4a', 1);
  return { c: P.c, depth: up.depth };
}
function carShell(v) {   // burnt out: only the frame, the sills and the bare rims are left
  const r = seeded(8100 + v * 29), P = sheet(116, 46), m = CAR_BODY[v % 8];
  const bar = (x0, y0, x1, y1) => { P.line(x0, y0, x1, y1, rgb(m), 3); P.line(x0, y0, x1, y1, rgb(m, 1.6), 1); };
  bar(32, 24, 46, 8); bar(46, 8, 66, 11); bar(66, 11, 82, 9); bar(82, 9, 95, 24); bar(62, 11, 62, 26);
  P.rect(1, 25, 114, 14, rgb(m)); P.rect(1, 25, 114, 1, rgb(m, 1.7)); P.rect(1, 35, 114, 4, rgb(m, 0.55));
  P.cut(38, 27, 20, 7); P.cut(65, 27, 17, 7); P.cut(100, 25, 15, 4); P.cut(1, 25, 6, 3);
  for (const cx of [23, 91]) {
    for (let y = -10; y <= 2; y++) { const half = Math.floor(Math.sqrt(100 - y * y)); P.rect(cx - half, 39 + y, half * 2 + 1, 1, '#2b2136'); }
    for (let y = -5; y <= 5; y++) { const half = Math.floor(Math.sqrt(27 - y * y)); P.rect(cx - half, 40 + y, half * 2 + 1, 1, y < -1 ? '#7a5e50' : '#4e3a36'); }
    P.rect(cx - 1, 39, 3, 3, '#2b2136');
  }
  for (let i = 0; i < 40; i++) { const px = 3 + r() * 108, py = 26 + r() * 11; P.rect(px, py, 2 + r() * 3, 1, r() < 0.5 ? '#80482e' : '#2e2024'); }
  outline(P);
  return { c: P.c, depth: 30 };
}
function carPic(v) {
  if (v === 5) return carFlip(v);
  if (v === 6) return carShell(v);
  const r = seeded(8100 + v * 29), W = 116, H = 46, P = sheet(W, H), body = CAR_BODY[v % 8], flat = v % 2 === 1, x = P.x;
  const poly = (pts, col) => { x.fillStyle = col; for (let y = 0; y < H; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + (bx - ax) * (y + 0.5 - ay) / (by - ay)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) x.fillRect(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1); } };
  const tilt = 2 + (v % 3);   // the roof is crushed lower at the back
  poly([[32, 22], [46, 4], [62, 6 + tilt], [80, 5 + tilt], [95, 22]], rgb(body, 0.82));
  poly([[80, 5 + tilt], [95, 22], [86, 22], [78, 8 + tilt]], rgb(body, 0.62));
  P.line(46, 4, 62, 6 + tilt, rgb(body, 1.5), 2); P.line(62, 6 + tilt, 80, 5 + tilt, rgb(body, 1.42), 2);
  poly([[37, 21], [48, 8], [58, 10 + tilt * 0.6], [58, 21]], '#526470');
  poly([[37, 21], [45, 12], [58, 14], [58, 21]], '#3c4a58');
  P.line(42, 20, 52, 9, '#93a6ae', 2); P.line(48, 21, 55, 13, '#73878f');
  poly([[63, 21], [63, 10 + tilt], [78, 9 + tilt], [89, 21]], HOLE_DK);
  for (const [ax, ay, len] of [[63, 21, 7], [68, 21, 4], [75, 21, 6], [82, 21, 4]]) poly([[ax, ay + 0.5], [ax + 2, ay - len], [ax + 5, ay + 0.5]], '#687c88');
  P.line(64, 11 + tilt, 70, 15 + tilt, '#687c88');
  poly([[1, 29], [5, 23], [32, 21], [96, 21], [112, 23], [115, 29], [115, 37], [1, 37]], rgb(body));
  P.rect(1, 29, 114, 4, rgb(body, 0.84)); P.rect(2, 28, 112, 1, rgb(body, 1.22));
  P.line(5, 23, 32, 21, rgb(body, 1.6), 2); P.line(95, 21, 112, 23, rgb(body, 1.5), 2); P.rect(32, 21, 63, 2, rgb(body, 1.34));
  P.rect(1, 33, 114, 2, rgb(body, 0.72)); P.rect(1, 35, 114, 3, rgb(body, 0.52));
  for (const dx of [36, 60, 84]) { P.rect(dx, 23, 1, 12, rgb(body, 0.45)); P.rect(dx + 1, 23, 1, 12, rgb(body, 1.16)); }
  for (const vx of [9, 13, 17]) P.rect(vx, 25, 2, 2, rgb(body, 0.55));
  P.rect(52, 26, 5, 2, '#8f857c'); P.rect(52, 28, 5, 1, INK); P.rect(76, 26, 5, 2, '#8f857c'); P.rect(76, 28, 5, 1, INK);
  P.rect(2, 26, 4, 4, '#a89c86'); P.rect(2, 30, 4, 1, '#3e3234'); P.rect(111, 25, 4, 5, '#94392e');
  P.rect(1, 33, 8, 4, '#5e5860'); P.rect(1, 33, 8, 1, '#837c82'); P.rect(108, 33, 7, 4, '#524d56'); P.rect(108, 33, 7, 1, '#746e76');
  P.rect(34, 37, 46, 2, INK); P.rect(40, 39, 34, 1, '#3a2c34');
  for (const [cx, gone] of [[23, false], [91, flat]]) {
    const cy = 36, well = 12;
    for (let y = -well; y <= 2; y++) { const half = Math.floor(Math.sqrt(Math.max(0, well * well - y * y))); P.rect(cx - half, cy + y, half * 2 + 1, 1, HOLE_DK); P.dot(cx - half - 1, cy + y, rgb(body, 1.35)); P.dot(cx + half + 1, cy + y, rgb(body, 0.6)); }
    P.cut(cx - well + 1, cy + 3, well * 2 - 1, H);
    if (gone) { P.rect(cx - 4, cy - 3, 8, 6, '#524240'); P.rect(cx - 2, cy - 1, 4, 3, '#80604e'); P.rect(cx - 8, cy + 3, 16, 3, '#6e5246'); P.rect(cx - 8, cy + 6, 16, 3, '#4e3c3a'); continue; }
    for (let y = -9; y <= 9; y++) { const half = Math.floor(Math.sqrt(81 - y * y + 4)); P.rect(cx - half, cy + y, half * 2 + 1, 1, '#211b26'); }
    for (let y = -5; y <= 5; y++) { const half = Math.floor(Math.sqrt(25 - y * y + 2)); P.rect(cx - half, cy + y, half * 2 + 1, 1, y < -1 ? '#948a86' : '#66606a'); }
    P.rect(cx - 1, cy - 1, 3, 3, '#2e2630'); P.dot(cx - 3, cy - 3, '#c4b8aa');
  }
  for (let i = 0; i < 9; i++) { const px = 4 + r() * 104, py = 22 + r() * 11, w = 2 + Math.round(r() * 5); if (Math.abs(px - 23) < 14 || Math.abs(px - 91) < 14) continue; P.rect(px, py, w, 2, '#7a4628'); P.rect(px + 1, py + 2, Math.max(1, w - 2), 1, '#4e2c20'); P.dot(px + w, py, '#9a6840'); }
  for (let i = 0; i < 3; i++) peel(P, r, 40 + r() * 36, 26 + r() * 5, 3, body);
  P.line(34, 29, 44, 32, rgb(body, 0.55)); P.line(34, 28, 44, 31, rgb(body, 1.3));
  outline(P);
  return { c: P.c, depth: 34 };
}
const carCache = new Map();
export function car(variant) {
  let c = carCache.get(variant);
  if (!c) { c = carPic(variant); carCache.set(variant, c); }
  return c;
}

function lowHouse(v, sc) {
  const r = seeded(10100 + v * 61), W = Math.round((122 + r() * 40) * sc), H = Math.round((40 + r() * 10) * sc), top = Math.round(30 * sc) + 6;
  const P = sheet(W, H + top), base = P.h, wall = v % 2 ? [150, 122, 100] : [124, 108, 106], wy = base - H;
  const side = v % 2 ? -1 : 1, px = W * (v % 2 ? 0.62 : 0.4), rise = top - 8;
  P.rect(0, wy, W, H, rgb(wall)); P.rect(0, wy, W, 2, rgb(wall, 1.36)); P.rect(W - 3, wy, 3, H, rgb(wall, 0.68));
  for (let x = 0; x < W; x++) {   // the gable: one slope still roofed, the other only rafters
    const d = (x - px) / (W * 0.42); if (Math.abs(d) >= 1) continue;
    const h = Math.round((1 - Math.abs(d)) * rise), y = wy - h;
    if (d * side <= 0) { P.rect(x, y, 1, h, rgb(wall, 0.9)); P.rect(x, y - 3, 1, 4, x % 6 < 4 ? '#8c5444' : '#a5644c'); P.dot(x, y - 3, '#cf9274'); }
    else { P.rect(x, y - 1, 1, 2, '#6c4a3a'); if (x % 9 === 0) P.rect(x, y, 2, h, '#7a5540'); }
  }
  window_(P, r, W * 0.14, wy + H * 0.28, Math.max(5, W * 0.11), Math.max(5, H * 0.36), wall, v % 2);
  window_(P, r, W * 0.7, wy + H * 0.28, Math.max(5, W * 0.11), Math.max(5, H * 0.36), wall, 2);
  P.rect(W * 0.42, base - H * 0.68, W * 0.11, H * 0.68, HOLE);
  for (let x = 0; x < W; x += 4) if ((side > 0 ? x > W * 0.78 : x < W * 0.22)) P.cut(x, wy, 4, 2 + hash(x, v) * H * 0.45);
  crack(P, r, W * 0.3, wy + 4, H * 0.5); stain(P, r, W * 0.6, wy + 3, H * 0.6);
  rubble(P, r, side > 0 ? W * 0.55 : 0, side > 0 ? W : W * 0.45, base, 6 + 10 * sc, wall);
  return { c: P.c, depth: Math.round(24 * sc) + 3 };
}
function bus(v, sc) {
  const W = Math.round(168 * sc), H = Math.round(54 * sc), P = sheet(W, H), r = seeded(10200 + v * 67), paint = v % 2 ? [156, 124, 76] : [100, 116, 122];
  const R = (x, y, w, h, col) => P.rect(x * sc, y * sc, Math.max(1, w * sc), Math.max(1, h * sc), col);
  for (let x = 4; x < 162; x += 2) { const sag = Math.round(5 * Math.max(0, 1 - Math.abs(x - (v % 2 ? 50 : 116)) / 42)); R(x, 4 + sag, 2, 6, rgb(paint, 0.95)); R(x, 4 + sag, 2, 1.4, rgb(paint, 1.42)); }
  for (let i = 0; i < 8; i++) { if (i === 3 + (v % 3)) continue; R(6 + i * 22, 9, 3, 22, rgb(paint, 0.82)); R(6 + i * 22, 9, 1, 22, rgb(paint, 1.28)); }
  R(2, 29, 164, 17, rgb(paint)); R(2, 29, 164, 2, rgb(paint, 1.4)); R(2, 42, 164, 4, rgb(paint, 0.55));
  for (let i = 0; i < 26; i++) { const x = 4 + r() * 152, y = 31 + r() * 9; R(x, y, 3 + r() * 9, 2, r() < 0.55 ? '#94583a' : rgb(paint, 0.68)); }
  for (const cx of [32, 134]) {
    for (let y = -11; y <= 1; y++) { const half = Math.sqrt(121 - y * y); R(cx - half, 46 + y, half * 2, 1.2, '#2b2136'); }
    for (let y = -6; y <= 6; y++) { const half = Math.sqrt(38 - y * y); R(cx - half, 47 + y, half * 2, 1.2, y < -2 ? '#8a7268' : '#453640'); }
  }
  return { c: P.c, depth: Math.round(30 * sc) + 3 };
}
function pole(v, sc) {
  const W = Math.round(52 * sc) + 6, H = Math.round(108 * sc), P = sheet(W, H), dir = v % 2 ? 1 : -1, lean = dir * (4 + (v % 3) * 3) * sc;
  const x0 = W / 2 - lean / 2, x1 = W / 2 + lean / 2;
  P.line(x0, H - 2, x1, 3, '#6c5044', 3); P.line(x0, H - 2, x1, 3, '#a07a66', 1);
  P.line(x1 - 18 * sc, 10 - dir * 3, x1 + 18 * sc, 10 + dir * 3, '#6c5044', 2); P.line(x1 - 14 * sc, 19, x1 + 14 * sc, 19 + dir * 2, '#5a423c', 2);
  for (const d of [-16, -7, 7, 16]) P.rect(x1 + d * sc, 6 - dir * 3 * (d < 0 ? 1 : -1), 2, 3, '#c8b8a8');
  const hx = x1 + dir * 17 * sc; for (let j = 0; j < 46 * sc; j++) P.dot(hx + dir * Math.sin(j * 0.07) * 5, 12 + j, '#3a2c34');
  return { c: P.c, depth: 5 };
}
function heap(P, r, W, base, v, grass) {
  rubble(P, r, 0, W * (0.62 + r() * 0.2), base, 10, v % 2 ? [102, 80, 66] : [94, 82, 76]);
  rubble(P, r, W * (0.3 + r() * 0.2), W, base, 7, v % 2 ? [92, 80, 74] : [104, 82, 66]);
  if (grass) for (let i = 0; i < W / 5; i++) { const x = 2 + r() * (W - 4), h = 3 + r() * 9; P.line(x, base - 2, x + (r() - 0.5) * 6, base - 2 - h, r() < 0.5 ? '#94804f' : '#76663f'); }
}
const HEAPED = ['apartment', 'factory', 'chimney', 'shop', 'wallBit', 'lowHouse', 'bus'];
function heaped(r, v) {   // the same picture, a little wider, with its own heap at the foot (no extra draw)
  const w = r.c.width, W = Math.round(w * 1.14), P = sheet(W, r.c.height);
  P.x.drawImage(r.c, Math.round((W - w) / 2), 0);
  heap(P, seeded(10300 + v * 71 + w), W, r.c.height, v, false);
  return { c: P.c, depth: r.depth };
}

export const RUINS = { apartment, factory, chimney, shop, wallBit, lowHouse, bus, pole };
const ruinCache = new Map();
export function ruin(kind, variant, sc) {
  const s = Math.round(sc * 50) / 50, key = kind + variant + '_' + s;
  let r = ruinCache.get(key);
  if (!r) { r = RUINS[kind](variant, s); if (HEAPED.includes(kind)) r = heaped(r, variant); ruinCache.set(key, r); }
  return r;
}

function bush(P, r, x, base, h) {
  const n = 7 + Math.round(r() * 5), wood = [];
  for (let i = 0; i < n; i++) {
    let px = x + (r() - 0.5) * h * 0.3, py = base, a = (i / (n - 1) - 0.5) * 2.1 + (r() - 0.5) * 0.4;
    const len = h * (0.55 + r() * 0.45);
    for (let k = 0; k < len; k++) {
      px += Math.sin(a) * 0.9; py -= Math.cos(a) * 0.9; a += 0.035 * Math.sign(a);
      wood.push([px, py, k > len * 0.7 ? '#8e6e54' : k > len * 0.35 ? '#664c42' : '#46323a']);
      if (k === Math.round(len * 0.55)) {
        const ex = px + (r() - 0.5) * 8, ey = py - 3 - r() * 5, m = Math.ceil(Math.max(Math.abs(ex - px), Math.abs(ey - py)));
        for (let j = 1; j <= m; j++) wood.push([px + (ex - px) * j / m, py + (ey - py) * j / m, j > m * 0.6 ? '#80624e' : '#664c42']);
      }
    }
  }
  for (const [px, py] of wood) { P.dot(px + 1, py, INK); P.dot(px, py + 1, INK); }
  for (const [px, py, col] of wood) P.dot(px, py, col);
}
function drum(P, x, base, w, h, col) {
  P.rect(x, base - h, w, h, rgb(col)); P.rect(x + 1, base - h, w * 0.3, h, rgb(col, 1.3)); P.rect(x + w * 0.68, base - h, w * 0.32, h, rgb(col, 0.66));
  for (const k of [0.04, 0.34, 0.68, 0.96]) { P.rect(x - 1, base - h * (1 - k), w + 2, 1, rgb(col, 1.45)); P.rect(x - 1, base - h * (1 - k) + 1, w + 2, 1, rgb(col, 0.55)); }
  P.rect(x + w * 0.45, base - h * 0.55, 4, 5, '#8a4c36'); P.rect(x + w * 0.5, base - h * 0.45, 2, h * 0.3, 'rgba(110,56,36,0.8)');
}
function tyre(P, cx, base, rad) {
  const cy = base - rad * 0.72;
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
    const d = Math.hypot(x, y); if (d > rad || d < rad * 0.46 || cy + y > base) continue;
    const lit = (-x - y) / (rad * 1.4);
    P.dot(cx + x, cy + y, lit > 0.45 ? '#6a6260' : lit > 0 ? '#464042' : '#2e2a30');
    if (d > rad - 2 && (x + y) % 4 === 0) P.dot(cx + x, cy + y, '#2b2330');
  }
}
function sign(P, r, x, base, h, lean) {
  P.line(x, base, x + lean, base - h, '#46363a', 2); P.line(x, base, x + lean, base - h, '#75605a');
  const bx = x + lean - 9, by = base - h - 2;
  for (let i = 0; i < 19; i++) { const d = i > 12 ? (i - 12) * 0.6 : 0; P.rect(bx + i, by + d, 1, 11, '#80705e'); P.rect(bx + i, by + d, 1, 2, '#9c8a72'); P.rect(bx + i, by + d + 8, 1, 3, '#5e5048'); if ((i + 2) % 8 < 4) { P.rect(bx + i, by + d + 3, 1, 4, '#7a3c30'); P.rect(bx + i, by + d + 6, 1, 1, '#572a28'); } }
  P.cut(bx + 14, by, 5, 3); P.dot(bx + 5, by + 7, '#35282e'); P.dot(bx + 6, by + 8, '#35282e');
  P.dot(bx + 2, by + 2, '#35282e'); P.dot(bx + 11, by + 2, '#35282e'); P.rect(bx + 9, by + 8, 2, 2, '#6e4030');
}
function cloth(P, r, x, base, h, col) {
  P.line(x, base, x, base - h, '#705c54', 2);
  for (let i = 0; i < 17; i++) {
    const top = base - h + 1 + Math.round(Math.sin(i * 0.5) * 2), len = Math.max(2, 12 - i * 0.45 + Math.round((r() - 0.5) * 6));
    P.rect(x + 2 + i, top, 1, len, i % 6 < 3 ? rgb(col, 1.12) : rgb(col, 0.82)); P.dot(x + 2 + i, top, rgb(col, 1.45));
    if (r() < 0.14) P.cut(x + 2 + i, top + len * 0.3, 1, len * 0.3);
  }
}
function barbed(P, r, x, base, w, h) {
  for (let px = x + 2; px < x + w; px += 24) { const l = Math.round((r() - 0.5) * 5); P.line(px, base, px + l, base - h, '#6c5048', 2); P.line(px, base, px + l, base - h, '#ad8a72'); }
  for (let k = 0; k < 3; k++) {
    const y = base - h + 2 + k * (h * 0.3);
    for (let i = 0; i < w - 4; i++) { const py = y + Math.round(Math.sin((i % 24) / 24 * Math.PI) * 2); P.dot(x + 2 + i, py, '#8a7a68'); if (i % 7 === 3) { P.dot(x + 2 + i, py - 1, '#c0ac8e'); P.dot(x + 2 + i, py + 1, '#564a44'); } }
  }
}
function beams(P, r, x, base) {   // sleepers thrown off the track
  const wood = [112, 78, 60];
  for (let i = 0; i < 3; i++) {
    const bx = x + i * 5 + r() * 6, by = base - 5 - i * 4, w = 30 - i * 3;
    P.rect(bx, by, w, 5, rgb(wood, 0.9)); P.rect(bx, by, w, 1, rgb(wood, 1.5)); P.rect(bx, by + 4, w, 1, rgb(wood, 0.55));
    P.rect(bx + w - 4, by + 1, 4, 3, rgb(wood, 1.3)); P.dot(bx + w - 3, by + 2, rgb(wood, 0.7)); P.rect(bx + 4, by + 2, w * 0.5, 1, rgb(wood, 0.65));
    P.dot(bx + 3, by + 2, '#d6b498'); P.dot(bx + 4, by + 3, '#3a2830');
  }
}
function railBit(P, x, base) {
  const col = '#8b5846';
  P.line(x, base - 4, x + 26, base - 4, col, 2); P.line(x + 26, base - 4, x + 40, base - 10, col, 2);
  P.line(x, base - 5, x + 26, base - 5, '#d6a084'); P.line(x + 26, base - 5, x + 40, base - 11, '#d6a084');
  P.line(x, base - 2, x + 28, base - 2, '#4e343a', 2);
  for (let i = 0; i < 4; i++) { const bx = x + 8 + i * 9; P.rect(bx, base - 2, 2, 2, '#b9a08e'); P.dot(bx + 1, base - 1, '#4a3238'); }
}
function stones(P, r, x, base, w) {
  const n = 5 + Math.round(r() * 4);
  for (let i = 0; i < n; i++) { const s = 3 + Math.round(r() * (i < 2 ? 7 : 3)); chunk(P, x + r() * (w - s), base - s * 0.75 - r() * 2, s, ((k) => [130, 114, 96].map((v) => v * k))(0.85 + r() * 0.3)); }
}

const SMALL = {
  bushL: [44, 30, (P, r) => bush(P, r, 22, 30, 27)], bushM: [30, 20, (P, r) => bush(P, r, 15, 20, 18)], bushS: [18, 12, (P, r) => bush(P, r, 9, 12, 10)],
  drum: [18, 25, (P) => { drum(P, 2, 25, 14, 23, [122, 80, 66]); outline(P); }], drum2: [18, 21, (P) => { drum(P, 2, 21, 14, 19, [104, 92, 74]); outline(P); }],
  tyre: [28, 22, (P) => { tyre(P, 14, 22, 12); outline(P); }], tyreS: [20, 16, (P) => { tyre(P, 10, 16, 8); outline(P); }],
  sign: [32, 40, (P, r) => { sign(P, r, 14, 40, 34, 3); outline(P); }], sign2: [32, 30, (P, r) => { sign(P, r, 18, 30, 24, -6); outline(P); }],
  cloth: [22, 36, (P, r) => { cloth(P, r, 1, 36, 34, [118, 80, 56]); outline(P); }], cloth2: [22, 28, (P, r) => { cloth(P, r, 1, 28, 26, [110, 100, 80]); outline(P); }],
  wire: [78, 24, (P, r) => barbed(P, r, 0, 24, 76, 20)],
  beams: [44, 17, (P, r) => beams(P, r, 0, 17)], rail: [44, 14, (P) => railBit(P, 0, 14)],
  heapL: [112, 20, (P, r) => heap(P, r, 112, 20, 0, true)], heapS: [68, 17, (P, r) => heap(P, r, 68, 17, 1, true)],
  stonesL: [34, 12, (P, r) => stones(P, r, 0, 12, 34)], stonesS: [18, 9, (P, r) => stones(P, r, 0, 9, 18)],
};
let atlas = null;
export function smallAtlas() {
  if (atlas) return atlas;
  const A = sheet(512, 256), cells = {};
  let x = 0, y = 0, row = 0;
  Object.entries(SMALL).forEach(([name, [w, h, paint]], i) => { for (let variant = 0; variant < 3; variant++) {
    if (x + w + 2 > 512) { x = 0; y += row + 2; row = 0; }
    const P = sheet(w, h), r = seeded(500 + i * 19 + variant * 197); paint(P, r);
    P.x.globalCompositeOperation = 'source-atop';
    for (let j = 0; j < w * h / 50; j++) P.rect(r() * w, r() * h, 1 + Math.floor(r() * 3), 1, j % 3 ? 'rgba(40,33,35,0.15)' : 'rgba(182,151,112,0.13)');
    P.x.globalCompositeOperation = 'source-over';
    A.x.drawImage(P.c, x, y);
    cells[name + (variant ? '_' + variant : '')] = { x, y, w, h, c: P.c };
    x += w + 2; row = Math.max(row, h);
  } });
  return (atlas = { c: A.c, cells });
}

export const GW = 2048, GH = 1024;
function litter(G, avg, kind, noPatch) {
  const r = seeded(kind === 'tunnel' ? 411 : 207), tone = (k) => rgb(avg, k), x = G.x;
  const at = (w, h) => [Math.round(r() * (GW - w - 16)) + 8, Math.round(r() * (GH - h - 24)) + 12];
  for (let n = 0; n < (noPatch ? 0 : 16); n++) {   // dark patches: broken into dots at the rim
    const rx = 50 + r() * 80, ry = 36 + r() * 44, [cx, cy] = at(rx * 2, ry * 2);
    x.fillStyle = tone(0.86);
    for (let j = 0; j < ry * 2; j += 3) for (let i = 0; i < rx * 2; i += 3) {
      const d = ((i - rx) / rx) ** 2 + ((j - ry) / ry) ** 2;
      if (d < 1 && (1 - d) * 0.9 > hash(i + n * 31, j)) x.fillRect(cx + i, cy + j, 3, 3);
    }
  }
  for (let n = 0; n < 22; n++) {   // old sleepers, half sunk: shadow on the near side, lit edge on the far side
    const w = 84 + Math.round(r() * 60), h = 30 + Math.round(r() * 12), [px, py] = at(w, h), skew = Math.round((r() - 0.5) * 18);
    for (let i = 0; i < w; i += 3) {
      const y = py + Math.round(skew * i / w), bite = i < 9 || i > w - 12 ? Math.round(hash(i, n + 7) * 9) : 0;
      G.rect(px + i, y - 9, 3, 9, tone(0.45));
      G.rect(px + i, y + bite, 3, h - bite * 2, '#4a372f');
      G.rect(px + i, y + h - 6 - bite, 3, 6, '#86685a');
      if (hash(n + i, 3) < 0.3) G.rect(px + i, y + 9 + Math.round(hash(i, n) * (h - 18)), 9, 3, '#33261f');
    }
    for (const bx of [12, w - 18]) G.rect(px + bx, py + Math.round(skew * bx / w) + (h >> 1) - 4, 6, 8, '#1d1a1e');
    for (let i = 0; i < 90; i++) {   // ground drifted over one end
      const sx = px + (r() * r()) * w * 0.45, sy = py - 4 + r() * (h + 6);
      G.rect(Math.round(sx), Math.round(sy), 4, 5, tone(0.96 + r() * 0.14));
    }
  }
  for (let n = 0; n < (kind === 'tunnel' ? 14 : 4); n++) {   // drain covers in the tunnel, a lost hatch or two in the sand
    const w = 66 + Math.round(r() * 24), h = 54 + Math.round(r() * 18), [px, py] = at(w, h);
    G.rect(px - 4, py - 9, w + 8, 9, tone(0.45)); G.rect(px - 4, py, w + 8, h + 6, tone(kind === 'tunnel' ? 1.55 : 0.62));
    G.rect(px, py + 3, w, h, '#23222a');
    for (let i = 6; i < w - 6; i += 14) { G.rect(px + i, py + 9, 7, h - 12, '#0e0d12'); G.rect(px + i + 7, py + 9, 2, h - 12, '#6a6470'); }
    G.rect(px, py + h - 3, w, 6, '#7a7480');
  }
  for (let n = 0; n < 24; n++) {   // heaps of broken stone: many small chunks read better on the flat floor than one big shape
    const [px, py] = at(150, 80), m = 9 + Math.round(r() * 9);
    for (let i = 0; i < m; i++) {
      const a = hash(n, i) * 6.283, d = hash(i, n + 5), w = 8 + Math.round(hash(n + 3, i) * 16), h = 9 + Math.round(hash(i + 9, n) * 9);
      const x = px + 75 + Math.round(Math.cos(a) * d * 70), y = py + 40 + Math.round(Math.sin(a) * d * 34);
      G.rect(x + 2, y - 5, w, 6, tone(0.62)); G.rect(x, y, w, h, tone(0.86 + hash(i, n) * 0.2)); G.rect(x, y + h - 4, w - 2, 4, tone(1.36));
    }
  }
}
function tunnelFloor(avg) {
  const r = seeded(137), G = sheet(GW, GH), tone = (k) => rgb(avg, k);
  const R = (px, py, w, h, c) => {   // wraps at both edges
    px = ((Math.round(px) % GW) + GW) % GW; py = ((Math.round(py) % GH) + GH) % GH; w = Math.round(w);
    for (const ox of px + w > GW ? [0, -GW] : [0]) for (const oy of py + h > GH ? [0, -GH] : [0]) G.rect(px + ox, py + oy, w, h, c);
  };
  const blob = (cx, cy, rx, ry, c, seed) => {   // ragged ellipse in rows of 6
    for (let j = -ry; j < ry; j += 6) {
      const half = rx * Math.sqrt(Math.max(0, 1 - ((j + 3) / ry) ** 2)), a = half * (0.82 + 0.36 * hash(seed, j + 999)), b = half * (0.82 + 0.36 * hash(j + 999, seed));
      if (a + b > 2) R(cx - a, cy + j, a + b, 6, c);
    }
  };
  G.rect(0, 0, GW, GH, tone(1));
  const rows = [];
  for (let y = 0; y < GH - 60;) { const h = 92 + Math.round(r() * 70); rows.push([y, Math.min(h, GH - y)]); y += h; }
  if (rows.length > 1 && rows[rows.length - 1][1] < 60) rows.pop();
  const slabs = rows.map(([y0, h]) => { const xs = []; for (let x = r() * 200; x < GW - 90; x += 170 + r() * 190) xs.push(Math.round(x)); return { y0, h, xs }; });
  slabs.forEach(({ y0, h, xs }) => xs.forEach((x0, i) => {
    const x1 = i + 1 < xs.length ? xs[i + 1] : xs[0] + GW, k = [0.9, 1, 1, 1.1][Math.floor(r() * 4)];
    R(x0, y0, x1 - x0, h, tone(k));
  }));
  for (let i = 0; i < 90; i++) blob(r() * GW, r() * GH, 30 + r() * 100, 18 + Math.round(r() * 40), tone(r() < 0.6 ? 0.88 : 1.13), i);
  for (let i = 0; i < 1500; i++) { const px = r() * GW, py = r() * GH, k = r(); R(px, py, 3, 6, tone(k < 0.5 ? 1.28 : 0.74)); }   // grit in the concrete
  slabs.forEach(({ y0, h, xs }, n) => {
    for (let x = 0; x < GW; x += 8) {
      if (hash(x >> 6, n + 31) < 0.1) continue;
      const y = y0 + Math.round((hash(x >> 4, n) - 0.5) * 5);
      R(x, y - 3, 8, 7, tone(0.48)); R(x, y + 4, 8, 6, tone(1.34));
    }
    xs.forEach((x0, i) => {
      const skew = (hash(i, n + 3) - 0.5) * 34;
      for (let y = 0; y < h; y += 6) { const x = x0 + skew * y / h + Math.round((hash(y, i + n) - 0.5) * 3); R(x, y0 + y, 3, 6, tone(0.48)); R(x + 3, y0 + y, 2, 6, tone(1.3)); }
      if (hash(i + 5, n) < 0.4) blob(x0, y0, 9 + hash(n, i) * 14, 12 + Math.round(hash(i, n) * 14), tone(0.55), i + n * 40);   // a broken corner
    });
  });
  for (let n = 0; n < 70; n++) {
    let px = r() * GW, py = r() * GH, dy = (r() - 0.5) * 16;
    const len = 8 + Math.round(r() * 22), dir = r() < 0.5 ? -1 : 1;
    for (let i = 0; i < len; i++) {
      R(px, py, 7, 6, tone(0.5)); R(px, py + 6, 7, 5, tone(1.24));
      px += 6 * dir; dy += (r() - 0.5) * 12; dy = Math.max(-11, Math.min(11, dy)); py += dy;
      if (i === len >> 1) { let bx = px, by = py; for (let j = 0; j < 7; j++) { bx += 4 * dir; by += 9; R(bx, by, 4, 9, tone(0.56)); } }
    }
  }
  for (let n = 0; n < 16; n++) { const cx = r() * GW, cy = r() * GH, rx = 26 + r() * 50, ry = 18 + Math.round(r() * 24); blob(cx, cy, rx, ry, tone(0.76), n + 300); blob(cx + 6, cy, rx * 0.55, Math.round(ry * 0.55), tone(0.64), n + 330); }   // oil stains
  litter(G, avg, 'tunnel', true);   // half-sunk sleepers, drain covers, broken stone
  const water = rgb([avg[0] * 0.42, avg[1] * 0.46, avg[2] * 0.56], 1);
  for (let n = 0; n < 30; n++) {
    const cx = (n * GW) / 30 + r() * 60, cy = r() * GH, rx = 44 + r() * 90, ry = 30 + Math.round(r() * 34);
    blob(cx, cy, rx + 14, ry + 12, tone(0.66), n + 500);   // wet rim
    blob(cx, cy, rx, ry, water, n + 560);
    blob(cx - rx * 0.2, cy - ry * 0.35, rx * 0.5, Math.round(ry * 0.4), rgb([avg[0] * 0.28, avg[1] * 0.31, avg[2] * 0.4], 1), n + 590);
    for (let i = -rx * 0.8; i < rx * 0.8; i += 8) {   // the lit far edge
      if (hash(n, Math.round(i) + 700) < 0.25) continue;
      const q = Math.sqrt(1 - (i / rx) ** 2);
      R(cx + i, cy + ry * q * 0.9 - 6, 8, 5, rgb([104, 108, 136], 1));
    }
    const warm = n % 3 !== 1, lit = warm ? ['#ffa232', '#b45e22', '#6e3c24'] : ['#8ea4cc', '#5c7096', '#424e6c'];
    for (let s = 0, m = 1 + (r() < 0.45 ? 1 : 0); s < m; s++) {
      const sx = cx + (r() - 0.5) * rx, top = ry * Math.sqrt(Math.max(0, 1 - ((sx - cx) / rx) ** 2)) * 0.8;
      for (let y = top - 8, i = 0; y > -top; y -= 11, i++) {
        if (i > 1 && hash(n + i, s + 40) < 0.25) continue;
        const w = Math.max(4, 14 - i * 2 + Math.round((hash(n + i, s) - 0.5) * 8));
        R(sx - w / 2 + Math.round((hash(i, n + s) - 0.5) * 9), cy + y, w, 6, lit[Math.min(2, i >> 1)]);
      }
    }
  }
  const stone = (px, py, w, h, k) => { R(px + 1, py - 5, w, 5, tone(0.48)); R(px, py, w, h, tone(k)); R(px, py + h - 4, w - 1, 4, tone(k * 1.38)); };
  for (let n = 0; n < 60; n++) {
    const cx = r() * GW, cy = r() * GH, m = 8 + Math.round(r() * 22);
    for (let i = 0; i < m; i++) { const a = r() * 6.28, d = r(); stone(cx + Math.cos(a) * d * 46, cy + Math.sin(a) * d * 30, 4 + Math.round(r() * 4), 9 + Math.round(r() * 8), 0.86 + Math.floor(r() * 3) * 0.2); }
  }
  for (let n = 0; n < 5; n++) {
    const x0 = r() * GW, y0 = (n * GH) / 5 + r() * 90, len = 380 + r() * 800, m = 2 + Math.floor(r() * 2), ph = r() * 6;
    const yAt = (i, s) => y0 + Math.sin(i * 0.009 + ph) * 26 + s * 11 + Math.sin(i * 0.031 + s * 2) * 4;
    for (let s = 0; s < m; s++) {
      const [body, top] = s === 1 && n % 2 ? ['#5a262a', '#a24e48'] : ['#131118', '#66647a'];
      for (let i = 0; i < len; i += 4) { const y = Math.round(yAt(i, s)); R(x0 + i, y - 6, 4, 6, tone(0.55)); R(x0 + i, y, 4, 7, body); R(x0 + i, y + 6, 4, 4, top); }
    }
    for (let i = 60; i < len; i += 190 + (n % 3) * 40) { const y = Math.round(yAt(i, 0)); R(x0 + i, y - 5, 9, m * 11 + 14, '#1c1a22'); R(x0 + i, y - 2, 7, m * 11 + 9, '#504e60'); R(x0 + i, y + m * 11 + 1, 7, 5, '#807e92'); }
  }
  return G.c;
}
export function ground(avg, kind) {
  if (kind === 'tunnel') return tunnelFloor(avg);
  const r = seeded(77), G = sheet(GW, GH), tone = (k) => rgb(avg, k);
  G.rect(0, 0, GW, GH, tone(1));
  const wrapped = (fn, x, y, w, h) => { for (const ox of [0, -GW]) for (const oy of [0, -GH]) { if ((ox && x + w <= GW) || (oy && y + h <= GH)) continue; fn(x + ox, y + oy); } };
  const blob = (x, y, rx, ry, col, seed) => wrapped((px, py) => {
    G.x.fillStyle = col;
    for (let j = -ry; j <= ry; j += 2) { const half = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); G.x.fillRect(Math.round(px - half + (hash(seed, j) - 0.5) * rx * 0.35), Math.round(py + j), Math.round(half * 2), 2); }
  }, x, y, rx * 2, ry * 2);
  for (let i = 0; i < 260; i++) blob(r() * GW, r() * GH, 24 + r() * 90, 20 + Math.round(r() * 30), tone(r() < 0.5 ? 0.88 : 1.12), i);
  for (let n = 0; n < 46; n++) {
    const w = 120 + Math.round(r() * 150), h = 90 + Math.round(r() * 120), x0 = Math.round(r() * (GW - w)), y0 = Math.round(r() * (GH - h));
    const cw = 30 + r() * 22, ch = cw * (1.1 + r() * 0.5), pts = [];
    for (let j = 0; j * ch < h + ch; j++) for (let i = 0; i * cw < w + cw; i++) pts.push([i * cw + (j % 2) * cw / 2 + (r() - 0.5) * cw * 1.1, j * ch + (r() - 0.5) * ch * 1.1, r()]);
    const img = G.x.getImageData(x0, y0, w, h), d = img.data;
    const np = pts.length, cx = Float64Array.from(pts, (p) => p[0]), cy = Float64Array.from(pts, (p) => p[1]);
    const wob = new Float64Array(h + 4 + np); for (let s = 0; s < wob.length; s++) wob[s] = 7 * Math.sin((s - 4) * 0.11);
    const rw = w + 3, gaps = new Float64Array(rw * (h + 4)).fill(NaN), slab = new Uint16Array(rw * (h + 4));
    let k = 0;
    const gapAt = (x, y) => {
      const at = (y + 4) * rw + x, seen = gaps[at];
      if (seen === seen) { k = slab[at]; return seen; }
      let a = 1e9, b = 1e9, best = 0;
      for (let i = 0, s = y + 4; i < np; i++, s++) {
        const dx = x - cx[i] + wob[s]; if (dx > 60 || dx < -60) continue;
        const dy = (y - cy[i]) / 1.5, q = dx * dx + dy * dy;
        if (q < a) { b = a; a = q; best = i; } else if (q < b) b = q;
      }
      k = best; slab[at] = best;
      return (gaps[at] = Math.sqrt(b) - Math.sqrt(a));
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = ((x / w - 0.5) * 2) ** 2 + ((y / h - 0.5) * 2) ** 2; if (e > 1 - hash(x >> 3, (y >> 3) + n) * 0.3) continue;
      const gap = gapAt(x, y), i = (y * w + x) * 4;
      let mul = 0.96 + Math.floor(pts[k][2] * 3) * 0.1;
      if (gap < 2.2) mul = 0.48; else if (gapAt(x, y - 4) < 2.2) mul = 1.55; else if (gapAt(x + 3, y) < 2.2) mul = 0.82;
      d[i] = Math.min(255, avg[0] * mul); d[i + 1] = Math.min(255, avg[1] * mul); d[i + 2] = Math.min(255, avg[2] * mul);
    }
    G.x.putImageData(img, x0, y0);
  }
  for (let i = 0; i < 90; i++) {
    const x = r() * GW, y = r() * GH, rx = 14 + r() * 34, ry = 14 + Math.round(r() * 22);
    blob(x, y - 7, rx, ry, tone(0.62), i + 900); blob(x - 3, y + 4, rx, ry, tone(1.36), i + 901); blob(x, y, rx - 3, ry - 3, tone(1.1), i + 902);
  }
  for (let n = 0; n < 7; n++) {
    const y0 = (n * 151 + 60) % GH, x0 = r() * GW, len = 380 + r() * 700;
    for (const gap of [0, 62]) for (let i = 0; i < len; i += 2) {
      const x = (x0 + i) % GW, y = y0 + gap + Math.round(Math.sin(i * 0.011 + n) * 16);
      G.rect(x, y - 2, 2, 5, tone(1.45)); G.rect(x, y + 3, 2, 11, tone(0.6)); G.rect(x, y + 14, 2, 4, tone(0.82));
      if (i % 14 < 4) G.rect(x, y + 4, 2, 9, tone(0.9));
    }
  }
  const pebble = (x, y, w, h, k) => wrapped((px, py) => {   // canvas y grows with depth, so the lit top goes at the far (large y) side
    G.rect(px + 1, py - 4, w, 4, tone(0.55));
    G.rect(px, py, w, h, tone(k)); G.rect(px, py + h - 4, w - 1, 4, tone(k * 1.4)); G.rect(px + w - 1, py, 1, h - 3, tone(k * 0.72)); G.rect(px + 1, py, w - 1, 3, tone(k * 0.7));
  }, x, y, w + 2, h + 4);
  for (let n = 0; n < 150; n++) {
    const cx = r() * GW, cy = r() * GH, m = 8 + Math.round(r() * 30);
    for (let i = 0; i < m; i++) { const a = r() * 6.28, d = Math.sqrt(r()); pebble(Math.round(cx + Math.cos(a) * d * 34), Math.round(cy + Math.sin(a) * d * 44), 3 + Math.round(r() * 2), 9 + Math.round(r() * 7), 1.02 + Math.floor(r() * 3) * 0.13); }
  }
  for (let i = 0; i < 2600; i++) pebble(Math.round(r() * GW), Math.round(r() * GH), 3 + Math.round(r() * 2), 8 + Math.round(r() * 6), 0.95 + Math.floor(r() * 3) * 0.14);
  return G.c;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;   // ordered dots for every transition
export function sandGround(avg) {
  const G = sheet(GW, GH), img = G.x.createImageData(GW, GH), d = img.data, TAU = Math.PI * 2, LV = [0.84, 0.92, 1.0, 1.07, 1.15];
  const hgt = (x, y) => Math.sin(TAU * (x / GW + 3 * y / GH) + 2 * Math.sin(TAU * 2 * x / GW)) + 0.6 * Math.sin(TAU * (3 * x / GW - 2 * y / GH) + Math.sin(TAU * 4 * y / GH));
  const NW = GW / 32, NH = GH / 32, N = Float32Array.from({ length: NW * NH }, (_, i) => hash(i, 771));
  const noise = (x, y) => {
    const u = x / 32, v = y / 32, i = u | 0, j = v | 0, a = u - i, b = v - j, i1 = (i + 1) % NW, j1 = (j + 1) % NH;
    const top = N[j * NW + i] * (1 - a) + N[j * NW + i1] * a, bot = N[j1 * NW + i] * (1 - a) + N[j1 * NW + i1] * a;
    return top * (1 - b) + bot * b;
  };
  const cells = Math.ceil(GW / 3), TH = new Float64Array(cells), BASE = new Uint8Array(cells);
  const wave = Float64Array.from({ length: GW }, (_, x) => 15 * Math.sin(TAU * 5 * x / GW));
  let bend = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (x === 0) {
      bend = Math.sin(TAU * 3 * y / GH);
      if (y % 6 === 0) for (let c = 0; c < cells; c++) {
        const t = noise(c * 3, y), slope = hgt(c * 3, y + 40) - hgt(c * 3, y);
        TH[c] = t; BASE[c] = Math.max(1, Math.min(3, Math.floor(2 + slope * 2.6 + t - 0.5)));
      }
    }
    const c = (x / 3) | 0, th = TH[c];
    let lv = BASE[c];
    const field = Math.sin(TAU * (2 * x / GW + y / GH) + bend) + (th - 0.5) * 0.9;
    if (field > -0.35) {
      const w = y + wave[x] + 9 * Math.sin(TAU * 13 * x / GW + TAU * 2 * y / GH) + (th - 0.5) * 22;
      const f = (((w / 64) % 1) + 1) % 1, k = Math.min(1, (field + 0.35) * 1.6);
      if (f < 0.13 * k) lv = Math.min(4, lv + 2); else if (f < 0.13 * k + 0.17 * k) lv = Math.max(0, lv - 2);
    }
    const i = (y * GW + x) * 4, m = LV[lv];
    d[i] = Math.min(255, avg[0] * m); d[i + 1] = Math.min(255, avg[1] * m); d[i + 2] = Math.min(255, avg[2] * m); d[i + 3] = 255;
  }
  G.x.putImageData(img, 0, 0);
  const r = seeded(93);
  for (let i = 0; i < 620; i++) {   // small stones half sunk in the sand
    const x = Math.round(r() * (GW - 8)), y = Math.round(r() * (GH - 20)), w = 3 + Math.round(r() * 3), h = 7 + Math.round(r() * 8);
    const k = 0.9 + r() * 0.2;
    G.rect(x + 1, y - 2, Math.max(1, w - 1), 3, rgb(avg, 0.66));
    for (let j = 0; j < h; j++) {
      const cut = j < 2 || j > h - 3 ? 1 : 0, shift = j > h * 0.65 && i % 3 === 0 ? 1 : 0;
      G.rect(x + cut + shift, y + j, Math.max(1, w - cut * 2 - shift), 1, rgb(avg, j > h * 0.65 ? k * 1.25 : j < 3 ? k * 0.76 : k));
      if (!cut && w > 4) G.dot(x + w - 1, y + j, rgb(avg, k * 0.8));
    }
  }
  for (let i = 0; i < 34; i++) {   // bits of rusted rail and pipe
    const x = Math.round(r() * (GW - 40)), y = Math.round(r() * (GH - 16)), w = 12 + Math.round(r() * 24);
    G.rect(x + 2, y - 3, w, 4, rgb(avg, 0.6)); G.rect(x, y, w, 6, '#6e4a3a'); G.rect(x, y + 4, w, 2, '#99705a');
  }
  litter(G, avg, 'sand', true);
  buried(G, avg);
  return G.c;
}
function buried(G, avg) {
  const r = seeded(517), tone = (k) => rgb(avg, k);
  const drift = (px, py, len, h) => {   // a wedge of sand running downwind from the thing
    for (let i = 0; i < len; i += 4) {
      const q = 1 - i / len, t = Math.max(3, Math.round(h * q)), y = py + Math.round((hash(i, len) - 0.5) * 4);
      G.rect(px + i, y - (t >> 1), 4, t, tone(1.12)); G.rect(px + i, y - (t >> 1) - 3, 4, 3, tone(1.3)); G.rect(px + i, y + (t >> 1), 4, 5, tone(0.8));
    }
  };
  const oval = (cx, cy, rx, ry, c) => { for (let j = -ry; j < ry; j += 3) { const w = Math.round(rx * Math.sqrt(1 - ((j + 1.5) / ry) ** 2)); G.rect(cx - w, cy + j, w * 2, 3, c); } };
  for (let n = 0; n < 9; n++) {   // drums lying over, rim up
    const cx = Math.round((n + r() * 0.7) * GW / 9) % (GW - 120), cy = 60 + Math.round(r() * (GH - 130)), rust = n % 3 ? '#7a4a36' : '#4e5258';
    oval(cx + 4, cy + 5, 25, 30, tone(0.55)); oval(cx, cy, 25, 30, '#2e2428'); oval(cx, cy - 2, 21, 25, rust); oval(cx - 3, cy - 7, 13, 15, n % 3 ? '#a4684a' : '#70767e');
    G.rect(cx - 17, cy - 11, 34, 3, '#2e2428'); G.rect(cx - 17, cy + 8, 34, 3, '#2e2428'); G.rect(cx + 6, cy - 4, 7, 7, '#2e2428'); G.rect(cx - 9, cy - 19, 9, 4, n % 3 ? '#c08a6a' : '#8a929a');
    drift(cx + 6, cy + 14, 80 + Math.round(r() * 40), 30);
  }
  for (let n = 0; n < 8; n++) {   // tyres
    const cx = 70 + Math.round(((n + r() * 0.8) * GW / 8) % (GW - 200)), cy = 50 + Math.round(r() * (GH - 110));
    oval(cx, cy + 4, 28, 27, tone(0.55)); oval(cx, cy, 28, 27, '#26222a'); oval(cx - 1, cy - 4, 23, 21, '#4a4650'); oval(cx, cy, 13, 12, '#1a171c'); oval(cx, cy + 3, 10, 8, tone(0.9));
    for (let i = -20; i < 24; i += 9) G.rect(cx + i, cy - 24 + Math.round(i * i / 55), 4, 6, '#6c6874');
    drift(cx - 6, cy + 17, 70 + Math.round(r() * 30), 24);
  }
  for (let n = 0; n < 12; n++) {   // bent rail or pipe going under
    const x0 = Math.round(r() * (GW - 260)), y0 = 30 + Math.round(r() * (GH - 90)), len = 90 + Math.round(r() * 130), bend = (r() - 0.5) * 46;
    for (let i = 0; i < len; i += 4) {
      if (i > len * 0.55 && i < len * 0.68) continue;   // a stretch is under the sand
      const y = y0 + Math.round(bend * Math.sin(i / len * 3.14));
      G.rect(x0 + i + 3, y + 8, 4, 5, tone(0.6)); G.rect(x0 + i, y, 4, 9, '#5c3a30'); G.rect(x0 + i, y - 3, 4, 4, '#b4826a');
    }
    drift(x0 + len - 14, y0 + 4, 46, 18);
  }
}
export function dunes({ W, H, seed, n, c, ripple }) {
  const r = seeded(seed), G = sheet(W, H), img = G.x.createImageData(W, H), d = img.data, peaks = [];
  for (let i = 0; i < n; i++) {
    const cell = W / n;
    peaks.push({ x: (i + 0.1 + r() * 0.8) * cell, h: H * (i % 3 === 1 ? 0.3 + r() * 0.2 : 0.58 + r() * 0.36), wl: cell * (1.0 + r() * 0.9), wr: cell * (0.45 + r() * 0.45), k: 0.25 + r() * 0.35, ph: r() * 6 });
  }
  const put = (x, y, col) => { const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
  const deep = c.shade.map((v) => Math.round(v * 0.84));
  const soft = (x, y) => {   // smooth noise, -1..1: what makes the edges wander
    const u = x / 14, v = y / 7, i = u | 0, j = v | 0, fx = u - i, fy = v - j;
    const a = hash(i, j + seed), b = hash(i + 1, j + seed), e = hash(i, j + 1 + seed), f = hash(i + 1, j + 1 + seed);
    return (a + (b - a) * fx + (e - a + (a - b - e + f) * fx) * fy) * 2 - 1;
  };
  for (let x = 0; x < W; x++) {
    let top = H * 0.1, p = null, dx = 0;
    for (const q of peaks) for (const o of [-W, 0, W]) {
      const u = x - q.x - o, t = u < 0 ? -u / q.wl : u / q.wr;
      if (t >= 1) continue;
      const hh = q.h * (u < 0 ? 0.82 * (0.5 + 0.5 * Math.cos(Math.PI * t)) + 0.18 * (1 - t) : Math.pow(1 - t, 1.5) * 0.7 + 0.3 * (0.5 + 0.5 * Math.cos(Math.PI * t)));   // a long round back, a soft hollow lee
      if (hh > top) { top = hh; p = q; dx = u; }
    }
    const yTop = Math.max(0, Math.round(H - top - 1.6 * Math.sin(x * 0.061) - 1.2 * Math.sin(x * 0.173 + 2)));
    for (let y = yTop; y < H; y++) {
      const fall = y - yTop, down = fall / Math.max(1, H - yTop), wob = soft(x, y);
      let col = down + wob * 0.07 > 0.52 ? c.mid : c.lit, sd = -1e4;
      if (p) {
        const ridge = -(y - (H - p.h)) * p.k + Math.sin(y * 0.11 + p.ph) * 5 + Math.sin(y * 0.043 + p.ph * 2) * 9;   // the crest line runs down in an S toward the wind side
        sd = dx - ridge + wob * 3;
        if (sd > 0) col = down + wob * 0.1 > 0.74 ? c.mid : sd < 9 && down < 0.5 ? deep : c.shade;
      }
      const gap = ripple ? 7 : 11, wave = Math.round(y - yTop * 0.55 + 3 * Math.sin(x * 0.041 + y * 0.07) + 4 * Math.sin(x * 0.012 + y * 0.029)) + 4096;
      const dash = fall > 5 && hash((x + (wave / gap | 0) * 23) >> 4, (wave / gap | 0) + seed) > (sd > 0 ? 0.62 : 0.38);
      if (dash && wave % gap === 0) col = sd > 0 ? (col === c.mid ? c.lit : c.mid) : col === c.mid ? c.lit : c.rim;
      else if (dash && wave % gap < 3 && sd <= 0) col = col === c.lit ? c.mid : c.shade;
      else if (sd > 12 && down > 0.08 && down < 0.6 && (x - (y >> 1) + 8192) % 17 < 2 && hash((x - (y >> 1) + 8192) / 17 | 0, seed) > 0.55 && wob > -0.3) col = c.mid;   // sand slipping down the lee
      if (sd <= 0 && sd > -4 && down < 0.7 + wob * 0.1) col = c.rim;   // the lit edge of the ridge
      if (fall < 3 && sd <= 4) col = c.rim;
      put(x, y, col);
    }
  }
  G.x.putImageData(img, 0, 0);
  return G.c;
}
export function park(W, H, sand) {
  const P = sheet(W, H), r = seeded(808), TAU = Math.PI * 2;
  const DK = '#46362f', MD = '#66493a', LT = '#9a7156';
  const beam = (x0, y0, x1, y1, th = 3) => { P.line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, DK, th + 1); P.line(x0, y0, x1, y1, MD, th); P.line(x0, y0, x1, y1, LT, 1); };
  const track = (x) => H - 62 - 52 * Math.exp(-(((x - 420) / 50) ** 2)) - 74 * Math.exp(-(((x - 590) / 42) ** 2)) - 6 * Math.sin(x * 0.03);
  for (let x = 300; x < W - 6; x += 24) {
    const y = track(x), nx = x + 24, ny = track(nx);
    P.line(x, y, x, H, DK, 2);
    P.line(x - 1, y + 4, x - 1, H, MD, 1); P.rect(x - 2, y + 3, 4, 3, LT);
    for (let q = y + 4; q < H - 20; q += 26) { P.line(x, q, nx, Math.max(ny + 4, q + 22), DK, 1); P.line(x, q + 22, nx, Math.max(ny + 4, q), DK, 1); }
  }
  for (let x = 292; x < W - 4; x += 4) {
    if (x > 468 && x < 512) continue;
    const y = track(x);
    beam(x, y, x + 4, track(x + 4), 3); P.line(x, y - 9, x + 4, track(x + 4) - 9, DK, 2);
    if (x % 12 === 0) P.line(x, y - 9, x, y, DK, 2);
  }
  beam(468, track(468), 482, track(468) + 34, 3); P.line(476, track(468) + 12, 472, track(468) + 40, DK, 1);   // the hanging end
  for (let a = 0; a < TAU; a += 0.04) {   // the loop
    const x = 532 + Math.cos(a) * 36, y = H - 100 + Math.sin(a) * 46;
    P.rect(x, y, 3, 3, Math.cos(a) + Math.sin(a) < -0.3 ? LT : MD); P.rect(532 + Math.cos(a) * 29, H - 100 + Math.sin(a) * 39, 2, 2, DK);
  }
  const cx2 = 322, top2 = H - 92, base2 = H - 44;
  for (let y = top2; y < base2; y++) {
    const half = 4 + (y - top2) * 0.95;
    for (let x = -Math.floor(half); x <= half; x++) {
      const stripe = Math.floor((Math.atan2(x, half * 1.1) + 1.6) * 4.2) % 2;
      if (x > half * 0.45 && y > base2 - 14 && hash(x, y) < 0.3) continue;   // torn cloth
      P.dot(cx2 + x, y, stripe ? (x < 0 ? '#8d4c40' : '#673c36') : (x < 0 ? '#b7a181' : '#86755f'));
    }
  }
  for (let x = -46; x <= 46; x += 10) P.rect(cx2 + x, base2, 7, 5 + (Math.abs(x) % 20 ? 3 : 0), '#673c36');
  for (let y = top2 + 9; y < base2 - 3; y += 7) {
    const half = (y - top2) * 0.92;
    P.line(cx2 - half + 3, y, cx2 + half - 3, y + 3, 'rgba(58,37,35,0.20)');
    P.rect(cx2 - half + 4, y - 1, 4, 1, '#b3a088');
  }
  beam(cx2, top2, cx2, top2 - 20, 2); P.rect(cx2 + 2, top2 - 20, 12, 6, '#8d4c40');
  const cx = 168, cy = H - 92, R = 136;
  const at = (a, rad) => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  const gone = (a) => a > -0.55 && a < 0.05;   // a piece of the rim has come off
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * TAU + 0.1;
    if (i === 19 || i === 2) continue;
    const [x, y] = at(a, R - 14); P.line(cx, cy, x, y, DK, i % 2 ? 1 : 2);
  }
  for (let a = -Math.PI; a < Math.PI; a += 0.006) {
    if (gone(a)) continue;
    const lit = Math.cos(a) + Math.sin(a) < -0.2;
    const [x, y] = at(a, R); P.rect(x, y, 3, 3, lit ? LT : MD);
    const [x2, y2] = at(a, R - 14); P.rect(x2, y2, 2, 2, lit ? MD : DK);
  }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU - Math.PI; if (gone(a) || gone(a + TAU / 40)) continue; P.line(...at(a, i % 2 ? R : R - 14), ...at(a + TAU / 40, i % 2 ? R - 14 : R), DK, 1); }
  beam(...at(-0.55, R), cx + R + 8, cy - 28, 3);   // the loose rim piece hangs outward
  const cars = ['#8d4c40', '#a8916a', '#616773'];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + 0.26;
    if (gone(a > Math.PI ? a - TAU : a) || i === 7) continue;
    const [x, y] = at(a, R), col = cars[i % 3], tilt = i === 3 ? 4 : 0;
    P.line(x, y, x + tilt, y + 8, DK, 1);
    P.rect(x - 9 + tilt, y + 8, 19, 4, DK); P.rect(x - 7 + tilt, y + 12, 15, 9, DK); P.rect(x - 8 + tilt, y + 19, 17, 5, col); P.rect(x - 8 + tilt, y + 19, 8, 2, LT);
    P.rect(x + 5 + tilt, y + 19, 4, 5, MD); P.rect(x - 8 + tilt, y + 23, 17, 1, DK); P.rect(x - 5 + tilt, y + 12, 1, 6, MD);
  }
  beam(cx, cy, cx - 62, H, 5); beam(cx, cy, cx + 58, H, 5); beam(cx - 40, cy + 58, cx + 37, cy + 58, 3);
  for (let y = -9; y <= 9; y++) { const half = Math.round(Math.sqrt(81 - y * y)); P.rect(cx - half, cy + y, half * 2, 1, y < -2 ? LT : MD); }
  P.rect(cx - 3, cy - 3, 6, 6, DK);
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * TAU - Math.PI; if (gone(a)) continue;
    const [x, y] = at(a, i % 2 ? R : R - 14);
    P.rect(x - 1, y - 1, 4, 3, '#765140'); P.dot(x, y, '#b08a68');
    if (i % 3 === 0) P.line(x + 1, y + 2, x + 1, y + 5, '#5a3c32');
  }
  const drift = [[0, 10], [50, 44], [115, 86], [180, 62], [240, 48], [330, 58], [400, 34], [470, 48], [560, 26], [W, 6]];
  const level = (x) => { let i = 1; while (i < drift.length - 1 && drift[i][0] < x) i++; const [x0, h0] = drift[i - 1], [x1, h1] = drift[i], t = (x - x0) / (x1 - x0); return h0 + (h1 - h0) * t * t * (3 - 2 * t); };
  const lee = sand.shade.map((v, i) => Math.round((v + sand.mid[i]) / 2)), lip = sand.rim.map((v, i) => Math.round((v + sand.lit[i]) / 2));
  for (let x = 0; x < W; x++) {
    const top = Math.round(H - level(x) - (hash(x >> 3, 5) < 0.3 ? 1 : 0)), falling = level(x + 3) < level(x - 3);
    for (let y = top; y < H; y++) {
      const fall = y - top, edge = 3 * Math.sin(x * 0.047 + y * 0.11) + 2 * Math.sin(x * 0.019 - y * 0.05);
      let col = falling ? (fall + edge > 24 ? sand.mid : lee) : fall + edge > 17 ? sand.mid : sand.lit;
      const wave = Math.round(y - top * 0.5 + 2 * Math.sin(x * 0.05)) + 4096;
      if (fall > 4 && wave % 8 === 0 && hash((x + (wave >> 3) * 23) >> 4, wave >> 3) > 0.55) col = col === sand.mid ? sand.lit : sand.mid;
      if (fall < 2 && !falling) col = lip;
      P.dot(x, y, 'rgb(' + col.join(',') + ')');
    }
  }
  for (let i = 0; i < 26; i++) { const x = r() * (W - 20), y = H - level(x) + 4 + r() * 10; P.line(x, y, x + 8 + r() * 14, y - 3 + r() * 6, DK, 1); }
  return P.c;
}

export function ballast(dirt) {   // dirt: average ground colour for a ragged lower edge, or null for stones all the way
  const r = seeded(dirt ? 311 : 313), G = sheet(2048, 64), tones = [[76, 74, 70], [92, 89, 82], [62, 61, 59]];   // neutral and darker than the enemies
  G.rect(0, 0, 2048, 64, '#2f2d2b');
  for (let j = -1; j < 8; j++) for (let x = (j % 2) * 4; x < 2048; x += 7) {
    const px = x + Math.round((r() - 0.5) * 4), py = j * 8 + Math.round((r() - 0.5) * 5), w = 4 + Math.round(r() * 2), h = 7 + Math.round(r() * 4), t = tones[Math.floor(r() * 3)];
    G.rect(px, py, w, h, rgb(t)); G.rect(px, py, w - 1, 2, rgb(t, 1.22)); G.rect(px, py, 1, h - 3, rgb(t, 1.1)); G.rect(px + 1, py + h - 2, w - 1, 2, rgb(t, 0.6));
    if (r() < 0.012) { G.rect(px, py, 9, 3, '#8b5846'); G.rect(px, py, 9, 1, '#c6927a'); }   // a lost bolt, a rusty scrap
  }
  if (dirt) {
    for (let cx = 0; cx < 2048; cx += 3) {
      const top = 36 + Math.floor(hash(cx, 15) * 4) * 3 + (hash(Math.floor(cx / 21), 16) < 0.4 ? 6 : 0);
      G.rect(cx, top, 3, 64 - top, rgb(dirt, 1.12)); G.rect(cx, top, 3, 3, rgb(dirt, 0.78));
    }
    for (let i = 0; i < 420; i++) { const x = hash(i, 18) * 2040, y = 40 + hash(i, 19) * 18, t = tones[i % 3]; G.rect(x, y, 5, 5, rgb(t)); G.rect(x, y, 4, 1, rgb(t, 1.22)); G.rect(x + 1, y + 4, 4, 1, rgb(t, 0.6)); }
  }
  return G.c;
}

export function grass(avg) {
  const G = sheet(128, 24);
  const c = (k, g) => rgb([avg[0] * k * 1.16, avg[1] * k * g * 1.08, avg[2] * k * 0.82]);   // dry straw
  for (let t = 0; t < 4; t++) {
    const r = seeded(640 + t), n = 5 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const bx = t * 32 + 11 + r() * 10, h = 10 + r() * 13, lean = ((i / (n - 1)) - 0.5) * 2 * (7 + r() * 5);
      for (let k = 0; k <= h; k++) {
        const q = k / h, x = bx + lean * q * q, y = 23 - k + (q > 0.8 ? (q - 0.8) * Math.abs(lean) : 0);
        G.rect(x, y, q < 0.68 ? 2 : 1, 1, c(q < 0.22 ? 0.8 : q < 0.5 ? 1.55 : q < 0.8 ? 2.3 : 3.1, q < 0.6 ? 0.96 : 1));
      }
    }
  }
  return G.c;
}

export function deck() {
  const r = seeded(821), G = sheet(512, 64), wood = [86, 92, 102];   // cool grey floor plates, darker than the car's light side panels
  for (let j = 0; j < 4; j++) {
    const y = j * 16;
    for (let x = -Math.round(r() * 90); x < 512;) {
      const w = 70 + Math.round(r() * 70), k = 0.86 + r() * 0.3;
      G.rect(x, y, w, 15, rgb(wood, k)); G.rect(x, y, w, 2, rgb(wood, k * 1.42)); G.rect(x, y + 13, w, 2, rgb(wood, k * 0.72)); G.rect(x + w - 2, y, 2, 15, '#2c313b'); G.rect(x, y, 2, 13, rgb(wood, k * 1.3));
      for (const nx of [x + 5, x + w - 9]) for (const ny of [y + 4, y + 10]) { G.rect(nx, ny, 3, 2, '#30343e'); G.rect(nx, ny, 2, 1, '#a9b0b8'); }
      for (let i = 0; i < 3; i++) { const sx = x + 8 + r() * (w - 24), sy = y + 3 + r() * 9; G.line(sx, sy, sx + 6 + r() * 14, sy + (r() - 0.5) * 3, rgb(wood, k * (r() < 0.5 ? 1.5 : 0.62))); }
      x += w;
    }
    G.rect(0, y + 15, 512, 1, '#262b36');
  }
  for (let i = 0; i < 260; i++) G.rect(r() * 512, r() * 64, 2 + r() * 8, 1 + r() * 2, 'rgba(130,138,148,' + (0.18 + r() * 0.24).toFixed(2) + ')');
  return G.c;
}

export function calm(c, k) {
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height), d = img.data, sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; }
  if (n) for (let i = 0; i < d.length; i += 4) if (d[i + 3]) for (let j = 0; j < 3; j++) d[i + j] += (sum[j] / n - d[i + j]) * k;
  x.putImageData(img, 0, 0);
  return c;
}

export function cliff({ W, H, seed, lit, mid, dark, haze, shape = 'wall', fade = 1 }) {
  const P = sheet(W, H), r = seeded(seed), top = new Int16Array(W), blocks = [];
  const mod = (x) => ((x % W) + W) % W;
  const segs = [];
  if (shape === 'mix') {
    for (let x = 0, last = -1; x < W;) {
      let kind = Math.floor(r() * 4);
      if (kind === last) kind = (kind + 1 + Math.floor(r() * 3)) % 4;
      let w = [18 + Math.floor(r() * 30), 60 + Math.floor(r() * 90), 40 + Math.floor(r() * 60), 16 + Math.floor(r() * 34)][kind];
      if (W - x - w < 24) { w = W - x; kind = 1; }
      segs.push({ x0: x, x1: x + w, kind, h: kind === 0 ? r() * 0.16 : 0.46 + r() * 0.24, to: 0.64 + r() * 0.3, rise: r() < 0.5 });
      last = kind; x += w;
    }
  } else segs.push({ x0: 0, x1: W, kind: -1 });
  for (const S of segs) for (let x = S.x0; x < S.x1;) {   // vertical buttresses, each with a lit side and a shaded side
    let w;
    if (S.kind === 0) w = S.x1 - S.x0;
    else if (shape === 'wall') { const q = r(); w = q < 0.3 ? 8 + Math.floor(r() * 12) : q < 0.75 ? 22 + Math.floor(r() * 48) : 80 + Math.floor(r() * 90); }
    else w = r() < 0.3 ? 10 + Math.floor(r() * 12) : 24 + Math.floor(r() * 52);
    if (S.x1 - x - w < 14) w = S.x1 - x;
    const bands = [];
    for (let by = -24, n = Math.floor(r() * 3); by < H + 24; n++) { const th = r() < 0.55 ? 2 + Math.floor(r() * 4) : 8 + Math.floor(r() * 14); bands.push({ to: by + th, t: [0, 1, -1, 0, 1, -1, -1][(n + Math.floor(r() * 3)) % 7] }); by += th; }
    blocks.push({ x0: x, x1: x + w, bands, slope: (r() - 0.5) * 0.22, a: 0.28 + r() * 0.24, b: 0.64 + r() * 0.2 });
    x += w;
  }
  const jag = (every, amp) => { const a = new Int8Array(W); for (let x = 0, v = 0, run = 0; x < W; x++) { if (run-- <= 0) { run = 3 + Math.floor(r() * every); v = Math.floor(r() * amp) - 1; } a[x] = v; } return a; };
  const rough = jag(14, 4);
  if (shape === 'mix') {
    for (const S of segs) for (let x = S.x0; x < S.x1; x++) {
      const u = (x - S.x0) / Math.max(1, S.x1 - S.x0 - 1);
      let t = S.kind === 3 ? H * (0.36 + hash(S.x0, 3) * 0.1) : S.kind === 2 ? H * (S.h - 0.34 + (S.to - S.h + 0.34) * Math.min(1, (Math.floor((S.rise ? 1 - u : u) * 6) + hash(S.x0, Math.floor(u * 6)) * 0.7) / 5.5)) + rough[x] * 2 : H * S.h;
      if (S.kind === 0) t += (x - S.x0 < 3 || S.x1 - x < 4 ? 5 : 0) + rough[x] + (u < 0.3 ? H * 0.07 : u > 0.82 ? H * 0.035 : 0);
      top[x] = Math.max(0, Math.min(H, Math.round(t + rough[x])));
    }
  } else if (shape === 'ridge') {
    top.fill(H);
    for (let x = 0; x < W;) {
      const kind = r(), w = kind < 0.16 ? 8 + Math.floor(r() * 14) : kind < 0.55 ? 12 + Math.floor(r() * 24) : 34 + Math.floor(r() * 74);
      const h = kind < 0.16 ? 0 : H * (kind < 0.55 ? 0.12 + r() * 0.26 : 0.34 + r() * 0.64), tilt = (r() - 0.5) * h * 0.34, cl = 2 + r() * w * 0.34, cr = 2 + r() * w * 0.34;
      if (h) for (let i = -2; i < w + 2; i++) {
        const u = Math.max(0, Math.min(w, i)), cut = Math.max(0, 1 - u / cl) * h * 0.42 + Math.max(0, 1 - (w - u) / cr) * h * 0.5 + (i < 0 || i >= w ? h * 0.3 : 0);
        const X = (x + i + W) % W, t = Math.round(H - h - tilt * (u / w - 0.5) + cut) + rough[X];
        if (t < top[X]) top[X] = Math.max(0, t);
      }
      x += w;
    }
  } else if (shape === 'face') {
    for (let x = 0; x < W; x++) top[x] = 0;
  } else {
    for (let x = 0, y = H * 0.16; x < W;) {
      const len = 46 + Math.floor(r() * 130), d = (r() < 0.5 ? -1 : 1) * H * (0.05 + r() * 0.17), from = y;
      y = Math.max(2, Math.min(H * 0.27, y + d < 2 || y + d > H * 0.27 ? y - d : y + d));
      const ramp = 2 + Math.floor(r() * 9);
      for (let i = 0; i < len && x < W; i++, x++) {
        const t = i < ramp ? from + (y - from) * i / ramp : y;
        top[x] = Math.max(0, Math.round((x > W - 24 ? t + (H * 0.16 - t) * (x - W + 24) / 24 : t) + rough[x]));
      }
    }
  }
  if (shape === 'wall') for (const B of blocks) {   // some buttresses stand lower, a few poke up: no even row
    const q = r(), dh = q < 0.3 ? H * (0.05 + r() * 0.2) : q > 0.88 ? -H * (0.04 + r() * 0.06) : 0;
    if (dh) for (let x = B.x0; x < B.x1; x++) top[mod(x)] = Math.max(2, Math.min(Math.round(H * 0.27), Math.round(top[mod(x)] + dh)));
  }
  const wander = (amp) => { const a = new Int8Array(H); for (let y = 0, v = 0; y < H; y++) { if (r() < 0.28) v = Math.max(-amp, Math.min(amp, v + (r() < 0.5 ? -1 : 1))); a[y] = v; } return a; };
  for (const B of blocks) {
    B.j0 = wander(4); B.j1 = wander(5); B.j2 = wander(4);
  }
  const img = P.x.createImageData(W, H), d = img.data;
  const tones = [lit, mid, dark].map((c) => [c.map((v) => v * 0.82), c, c.map((v) => v * 1.16)]);
  const put = (x, y, c, k = 1) => { const i = (y * W + x) * 4; d[i] = c[0] * k; d[i + 1] = c[1] * k; d[i + 2] = c[2] * k; d[i + 3] = 255; };
  for (let n = 0; n < blocks.length; n++) {
    const B = blocks[n], w = B.x1 - B.x0;
    for (let y = 0; y < H; y++) {
      const e0 = B.x0 + B.j0[y], e1 = B.x1 + blocks[(n + 1) % blocks.length].j0[y];
      const la = B.x0 + w * B.a + B.j1[y], sh = B.x0 + w * B.b + B.j2[y];
      for (let x = e0; x < e1; x++) {
        const X = mod(x);
        if (y < top[X]) continue;
        const face = x < la ? 0 : x < sh ? 1 : 2, yy = y + Math.round((x - B.x0) * B.slope);
        let k = 0; while (k < B.bands.length - 1 && B.bands[k].to <= yy) k++;
        let t = B.bands[k].t + 1;
        const under = k > 0 && B.bands[k - 1].to === yy && B.bands[k].t > B.bands[k - 1].t;
        const g = hash(((X + (y >> 1)) >> 1) * 3 + seed, y * 7), fine = hash(X * 11 + 5, y * 13 + seed);
        if (g < 0.11) t = Math.max(0, t - 1); else if (g > 0.91) t = Math.min(2, t + 1);
        let c = tones[face][t];
        if (under) c = tones[2][0];
        if (x === e0) c = tones[2][0];
        const speck = fine < 0.07 ? 0.84 : fine > 0.95 ? 1.14 : 1;
        if (speck !== 1) c = c.map((v) => v * speck);
        if (y === top[X] || top[mod(X - 1)] > y || top[mod(X + 1)] > y) c = dark.map((v) => v * 0.7);
        const low = fade * (y / H - 0.5) * 2.2, f = low <= 0 ? 0 : Math.min(2, Math.floor(low * 2 + BAYER[(y & 3) * 4 + (X & 3)] / 16)) * 0.27;
        put(X, y, f ? c.map((v, i) => v + (haze[i] - v) * f) : c);
      }
    }
  }
  P.x.putImageData(img, 0, 0);
  const wrapped = (fn, x) => { fn(x); if (x > W - 90) fn(x - W); if (x < 90) fn(x + W); };
  for (let x = 0; x < W; x++) { const B = blocks.find((b) => x >= b.x0 && x < b.x1), sun = x - B.x0 < (B.x1 - B.x0) * B.b; P.rect(x, top[x] + 1, 1, sun ? 2 : 1, rgb(lit, sun ? 1.3 : 1.02)); }
  for (let i = 0, n = Math.round(W / 26); i < n; i++) {
    const x = Math.floor(r() * W), y = top[x] + 2 + Math.floor(r() * H * 0.35);
    let px = x;
    for (let j = 0, len = 6 + Math.floor(r() * H * 0.45); j < len && y + j < H * 0.86; j++) { P.dot(mod(px), y + j, rgb(dark, 0.62)); if (j < len * 0.5) P.dot(mod(px + 1), y + j, rgb(mid, 1.18)); if (r() < 0.45) px += r() < 0.5 ? -1 : 1; }
  }
  for (let i = 0, n = Math.round(W / 58); i < n; i++) {
    const x = Math.floor(r() * W), w = 5 + Math.floor(r() * 17), y = Math.max(top[x], top[mod(x + w)]) + 7 + Math.floor(r() * H * 0.4), deep = 2 + Math.floor(r() * 5);
    if (y > H * 0.7) continue;
    wrapped((ox) => {
      P.rect(ox, y, w, 1, rgb(lit, 1.28)); P.rect(ox - 1, y + 1, w + 1, 2, rgb(lit, 0.98));
      for (let j = 0; j < w; j += 2) P.rect(ox + 1 + j, y + 3, 2, Math.max(1, deep * (0.35 + 0.65 * j / w) + (hash(j, i) - 0.5) * 2), rgb(dark, 0.72));
    }, x);
    if (r() < 0.35) wrapped((ox) => brush(P, r, ox + w * r(), y - 1), x);
  }
  for (let x = Math.floor(r() * 90); x < W && !fade; x += 80 + Math.floor(r() * 170)) {
    const h = H * (0.14 + r() * 0.24), half = h * (1.1 + r() * 0.9);
    wrapped((ox) => {
      for (let j = 0; j < h; j++) { const hw = half * j / h, y = H - h + j; P.rect(ox - hw, y, hw * 1.1, 1, rgb(mid, 1.04)); P.rect(ox + hw * 0.1, y, hw * 0.9, 1, rgb(mid, 0.82)); }
      for (let k = 0, n = Math.round(h * half / 26); k < n; k++) { const j = hash(k, x) * h, u = hash(x, k) * 2 - 1; chunk(P, ox + u * half * j / h, H - h + j, 2 + Math.floor(hash(k, 9) * 3), u < 0 ? lit.map((v) => v * 0.9) : mid.map((v) => v * 0.9)); }
    }, x);
    if (r() < 0.6) wrapped((ox) => brush(P, r, ox + half * (r() - 0.5), H - h * 0.35), x);
  }
  return P.c;
}
export function spur({ W, H, prof, inset, ...art }) {
  const c = cliff({ W, H, ...art, shape: 'face' }), x = c.getContext('2d'), r = seeded(art.seed + 7);
  const top = new Int16Array(W);
  for (let px = 0, i = 0, step = 0, v = 0; px < W; px++) {
    const u = px / (W - 1);
    while (i < prof.length - 2 && u > prof[i + 1][0]) i++;
    const [u0, a] = prof[i], [u1, b] = prof[i + 1];
    if (step-- <= 0) { step = 8 + Math.floor(r() * 30); v = a + (b - a) * Math.max(0, Math.min(1, (u - u0) / (u1 - u0 || 1))) + (r() - 0.5) * 0.045; }
    top[px] = Math.max(1, Math.min(H - 1, Math.round(v * H + hash(px >> 2, art.seed) * 4)));
  }
  const side = [0, 0], edge = [new Int16Array(H), new Int16Array(H)];
  for (let y = 0; y < H; y++) for (let s = 0; s < 2; s++) {
    if (r() < 0.22) side[s] = Math.max(-6, Math.min(14, side[s] + Math.floor(r() * 9) - 4));
    edge[s][y] = Math.max(1, Math.round(inset * Math.pow(y / H, 0.7) + 8 + side[s]));
  }
  for (let px = 0; px < W; px++) x.clearRect(px, 0, 1, top[px]);
  for (let y = 0; y < H; y++) { x.clearRect(0, y, edge[0][y], 1); x.clearRect(W - edge[1][y], y, edge[1][y], 1); }
  for (let px = edge[0][0]; px < W - edge[1][0]; px++) {   // the sunlit lip, and a dark drop where one step ends
    x.fillStyle = rgb(art.lit, 1.3); x.fillRect(px, top[px], 1, 2);
    if (px && top[px] > top[px - 1] + 3) { x.fillStyle = rgb(art.dark, 0.7); x.fillRect(px, top[px], 2, top[px] - top[px - 1]); }
    if (px < W - 1 && top[px] > top[px + 1] + 3) { x.fillStyle = rgb(art.lit, 1.12); x.fillRect(px - 1, top[px], 2, top[px] - top[px + 1]); }
  }
  for (let y = 0; y < H; y++) {   // the left side catches the sun, the right side turns away
    if (y >= top[Math.min(W - 1, edge[0][y])]) { x.fillStyle = rgb(art.lit, 1.12); x.fillRect(edge[0][y], y, 2, 1); }
    if (y >= top[Math.max(0, W - 1 - edge[1][y])]) { x.fillStyle = rgb(art.dark, 0.72); x.fillRect(W - edge[1][y] - 4, y, 4, 1); }
  }
  return c;
}

function brush(P, r, x, y) {   // a dry bush: a few brown-grey twigs (nothing green lives here)
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.12 + 0.76 * r()), l = 3 + r() * 4; P.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, i % 3 ? '#5a463c' : '#8d7860'); }
}

export function gorgeRock() {
  const P = sheet(64, 64), r = seeded(219);
  P.rect(0, 0, 64, 64, '#ededed');
  for (let i = 0; i < 28; i++) {
    const x = 4 + r() * 54, y = 4 + r() * 54, w = 3 + r() * 12;
    P.rect(x, y, w, 2, i % 3 ? '#c8c8c8' : '#f8f8f8');
    P.rect(x + 2, y + 2, Math.max(2, w - 3), 2, '#b8b8b8');
  }
  for (let i = 0; i < 90; i++) {
    const x = 4 + r() * 56, y = 4 + r() * 56;
    P.rect(x, y, 1 + Math.floor(r() * 2), 1, i % 3 ? '#d5d5d5' : '#a8a8a8');
  }
  P.rect(0, 0, 3, 3, '#ffffff');   // untextured faces in the same mesh sample (0, 0)
  return P.c;
}
export function gorgeFloor() {
  const P = sheet(256, 256), r = seeded(211), base = [86, 58, 56];
  P.rect(0, 0, 256, 256, rgb(base));
  const tile = (x, y, fn) => { for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) fn(x + ox, y + oy); };
  for (let i = 0; i < 70; i++) {   // washes with ragged, rounded outlines (12-31: plain rectangles showed as square rocks)
    const x = r() * 256, y = r() * 256, w = 8 + r() * 40, h = 3 + r() * 10, k = [0.82, 0.9, 1.1][i % 3];
    const rows = [];
    for (let j = 0; j < h; j++) { const half = w * 0.5 * Math.sqrt(Math.max(0.05, 1 - ((j + 0.5) / h * 2 - 1) ** 2)); rows.push([w * 0.5 - half + (r() - 0.5) * 5, half * 2]); }
    tile(x, y, (a, b) => rows.forEach(([dx, len], j) => P.rect(a + dx, b + j, len, 1, rgb(base, k))));
  }
  for (let i = 0; i < 5; i++) { let x = r() * 256, y = r() * 256; for (let j = 0; j < 40; j++) { const a = x, b = y; tile(a, b, (u, v) => P.rect(u, v, 5, 2, rgb(base, 0.66))); x += 4; y += (r() - 0.5) * 6; } }
  for (let i = 0; i < 520; i++) { const x = r() * 256, y = r() * 256, s = 1 + Math.floor(r() * 3); tile(x, y, (a, b) => { P.rect(a, b, s + 1, s, rgb(base, 1.24)); P.rect(a, b + s, s + 1, 1, rgb(base, 0.68)); }); }
  return P.c;
}
export function dust(W, H) {
  const P = sheet(W, H), r = seeded(223);
  for (let i = 0; i < W / 14; i++) {
    const x = Math.floor(r() * W), y = 2 + Math.floor(r() * (H - 6)), len = 20 + Math.floor(r() * 80), th = 1 + Math.floor(r() * 3);
    for (let j = 0; j < len; j++) for (let k = 0; k < th; k++) {
      const edge = Math.min(j, len - j) / (len * 0.5);
      if ((j + k * 2 + i) % 4 === 0 && r() < edge + 0.25) P.dot((x + j) % W, y + k + (j >> 5), k ? '#8f7f80' : '#b7a49a');
    }
  }
  return P.c;
}

export function walk(W, H, n) {
  const P = sheet(W, H), r = seeded(233), bw = W / n;
  const tones = [[119, 107, 91], [102, 99, 94], [128, 113, 92], [110, 99, 89], [119, 114, 103], [99, 94, 88]];
  for (let i = 0; i < n; i++) {
    const x = Math.round(i * bw), w = Math.round((i + 1) * bw) - x, c = tones[Math.floor(r() * tones.length)];
    P.rect(x, 0, w, H, rgb(c));
    P.rect(x, 0, 1, H, rgb(c, 1.16));
    for (let j = 0; j < 3; j++) {
      const gx = x + 2 + Math.floor(r() * Math.max(1, w - 6)), gy = Math.floor(r() * H * 0.6), len = Math.min(H - gy, 8 + Math.floor(r() * H * 0.7));
      P.rect(gx, gy, 2 + Math.floor(r() * 3), len, rgb(c, 0.92 + r() * 0.18));
      P.rect(gx, gy + 2, 1, Math.max(2, len - 5), rgb(c, 0.78));
      P.rect(gx + 1, gy + 4, 1, Math.max(1, len - 9), rgb(c, 1.16));
    }
    P.rect(x + 1, H - 3, w - 3, 2, rgb(c, 0.78));
    for (let k = 0; k < 4; k++) { const gx = x + 2 + Math.floor(r() * (w - 5)), gy = Math.floor(r() * H), len = 6 + Math.floor(r() * H * 0.6); P.rect(gx, gy, 1, len, rgb(c, k % 2 ? 0.84 : 1.09)); }
    for (let k = 0; k < w * H / 26; k++) P.dot(x + Math.floor(r() * w), Math.floor(r() * H), rgb(c, r() < 0.6 ? 0.86 : 1.1));
    for (const top of [true, false]) if (r() < 0.3) { let px = x + 3 + Math.floor(r() * (w - 6)); for (let j = 0, len = 4 + Math.floor(r() * H * 0.28); j < len; j++) { P.dot(px, top ? j : H - 1 - j, rgb(c, 0.55)); if (r() < 0.3) px += r() < 0.5 ? -1 : 1; } }
    if (r() < 0.32) { const kx = x + 3 + Math.floor(r() * (w - 8)), ky = 4 + Math.floor(r() * (H - 10)); P.rect(kx - 1, ky - 2, 4, 8, rgb(c, 0.88)); P.rect(kx, ky, 3, 5, rgb(c, 0.66)); P.dot(kx + 1, ky + 2, rgb(c, 0.5)); P.rect(kx + 3, ky, 1, 5, rgb(c, 1.16)); }
    if (r() < 0.14) P.rect(x, 0, w, Math.floor(H * (0.2 + r() * 0.2)), 'rgba(90,46,28,0.26)');
    for (const ny of [3, H - 6]) for (const nx of [x + 3, x + w - 5]) { P.rect(nx, ny, 2, 2, '#33282a'); P.dot(nx, ny - 1, rgb(c, 1.36)); P.rect(nx, ny + 2, 1, 3, 'rgba(120,58,30,0.45)'); }
    P.rect(x + w - 2, 0, 2, H, '#3c3532');
  }
  for (const [i, far, f] of [[3, true, 0.34], [11, false, 0.2], [18, true, 0.24], [19, true, 0.12], [27, false, 0.14]]) {
    const x = Math.round((i % n) * bw) + 1, w = Math.round(bw) - 3, deep = Math.round(H * f);
    for (let j = 0; j < w; j++) {
      const d = Math.max(2, deep + Math.round((hash(i, j >> 1) - 0.5) * 7));
      P.cut(x + j, far ? 0 : H - d, 1, d);
      P.dot(x + j, far ? d : H - d - 1, '#2e2224');
      P.dot(x + j, far ? d + 1 : H - d - 2, '#a8977f');
    }
  }
  return P.c;
}

export function roadFace(W, H) {
  const base = cliff({ W, H, seed: 171, shape: 'face', lit: [148, 98, 76], mid: [102, 68, 60], dark: [58, 38, 44], haze: [70, 58, 70], fade: 0.7 });
  const G = base.getContext('2d'), r = seeded(911);
  const R = (x, y, w, h, c) => { G.fillStyle = c; G.fillRect(x, y, w, h); if (x + w > W) G.fillRect(x - W, y, w, h); if (x < 0) G.fillRect(x + W, y, w, h); };
  {
    const nx = Math.round(W / 40), cw = W / nx, ch = 25, ny = Math.ceil(H / ch) + 2, pts = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push({ x: (i + (j % 2) * 0.5 + 0.1 + r() * 0.8) * cw, y: (j - 0.5 + 0.05 + r() * 0.9) * ch, k: 0.7 + r() * 0.75, t: r() });
    const cols = W >> 1, rows = H >> 1, own = new Int16Array(cols * rows), edge = new Uint8Array(cols * rows);
    for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
      const x = u * 2 + (hash(u >> 2, v >> 1) - 0.5) * 6, y = v * 2 + (hash(u >> 1, (v >> 2) + 71) - 0.5) * 5;   // rough outlines
      const gj = Math.floor(y / ch + 0.5), gi = Math.floor(x / cw);
      let a = -1, da = 1e9, b = -1, db = 1e9;
      for (let j = gj - 2; j <= gj + 2; j++) {
        if (j < 0 || j >= ny) continue;
        for (let i = gi - 2; i <= gi + 2; i++) {
          const id = j * nx + ((i % nx) + nx) % nx, p = pts[id];
          let dx = x - p.x; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
          const d = Math.hypot(dx * 0.62, y - p.y) * p.k;
          if (d < da) { b = a; db = da; a = id; da = d; } else if (d < db) { b = id; db = d; }
        }
      }
      own[v * cols + u] = a;
      if (b >= 0 && db - da < 1.9 && hash(Math.min(a, b), Math.max(a, b)) > 0.24) edge[v * cols + u] = 1;
    }
    const at = (u, v) => (v < 0 || v >= rows ? 0 : edge[v * cols + (u + cols) % cols]);
    for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
      const i = v * cols + u, p = pts[own[i]], x = u * 2, y = v * 2;
      if (edge[i]) { R(x, y, 2, 2, 'rgba(24,9,20,0.66)'); continue; }
      R(x, y, 2, 2, p.t < 0.34 ? 'rgba(40,16,32,0.24)' : p.t < 0.7 ? 'rgba(232,166,112,0.16)' : 'rgba(150,90,96,0.1)');
      if (at(u, v - 1) || at(u, v - 2)) R(x, y, 2, 2, 'rgba(255,196,148,0.42)');   // lit rim under a crack
      else if (at(u - 1, v)) R(x, y, 2, 2, 'rgba(255,196,148,0.2)');
      else if (at(u, v + 1) || at(u, v + 2) || at(u, v + 3)) R(x, y, 2, 2, 'rgba(30,12,28,0.34)');   // the belly in shade
      else if (hash(u, v + 5) < 0.04) R(x, y, 2, 2, hash(v, u) < 0.5 ? 'rgba(28,10,22,0.45)' : 'rgba(255,200,150,0.35)');   // pitting
    }
  }
  for (let n = 0, m = Math.round(W / 430); n < m; n++) {
    const x = 2 * Math.floor((n + r() * 0.8) * W / m / 2), y = 24 + Math.floor(r() * 58), w = 46 + 2 * Math.floor(r() * 62), h = 7 + Math.floor(r() * 13);
    for (let i = 0; i < w; i += 2) {
      const d = Math.max(2, Math.round(h * Math.sqrt(Math.sin(Math.PI * (i + 1) / w)) + hash(i >> 2, n + 31) * 4 - 2)), top = y + Math.floor(hash(i >> 3, n + 2) * 3);
      R(x + i, top, 2, d, '#80564a'); R(x + i, top, 2, 2, '#d0a080'); R(x + i, top + 2, 2, 2, '#a6765c');
      R(x + i, top + d - 2, 2, 2, '#4a2e32');
      if (hash(i >> 1, n + 57) < 0.1) R(x + i, top + 3, 2, d - 3, '#3a2228');
      R(x + i, top + d, 2, 4 + Math.round(d * 0.5), 'rgba(20,8,18,0.62)'); R(x + i, top + d + 4 + Math.round(d * 0.5), 2, 3, 'rgba(20,8,18,0.3)');
    }
    for (let i = 0; i < 7; i++) { const sx = x + Math.floor(r() * w * 0.8), s = 2 + Math.floor(r() * 4); R(sx, y - s + 1, s + 2, s, '#946652'); R(sx, y - s + 1, s + 2, 1, '#d0a080'); }
  }
  const timber = (x0, y0, x1, y1, t) => {   // a lit, grained beam from one point to another, splintered at the far end
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2)), flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    for (let i = 0; i <= n; i++) {
      const sx = Math.round((x0 + (x1 - x0) * i / n) / 2) * 2, sy = Math.round((y0 + (y1 - y0) * i / n) / 2) * 2, g = hash(i >> 2, t + (x0 | 0)) < 0.3;
      if (flat) { R(sx, sy + t, 2, 4, 'rgba(20,8,18,0.55)'); R(sx, sy - 1, 2, t + 2, '#24161a'); R(sx, sy, 2, t, g ? '#6c4630' : '#83593c'); R(sx, sy, 2, 2, '#cf9e70'); }
      else { R(sx + t, sy + 2, 4, 2, 'rgba(20,8,18,0.55)'); R(sx - 1, sy, t + 2, 2, '#24161a'); R(sx, sy, t, 2, g ? '#6c4630' : '#83593c'); R(sx, sy, 2, 2, '#cf9e70'); R(sx + t - 2, sy, 2, 2, '#4a2e24'); }
    }
    const ex = Math.round(x1 / 2) * 2, ey = Math.round(y1 / 2) * 2;
    if (!flat) { R(ex, ey + 2, 2, 7, '#e0b284'); R(ex + Math.round(t / 2), ey + 2, 2, 3, '#a2764e'); R(ex + t - 2, ey + 2, 2, 9, '#cf9e70'); }
  };
  const plate = (x, y) => { R(x - 3, y - 3, 14, 12, '#1f151a'); R(x - 1, y - 1, 10, 8, '#6a443a'); R(x - 1, y - 1, 10, 2, '#b88266'); R(x + 3, y + 2, 2, 2, '#1f151a'); };
  for (let x = 90, n = 0; x < W - 150; n++, x += 330 + Math.floor(r() * 300)) {
    const y = 14 + Math.floor(r() * 14), kind = n % 3;
    if (kind === 0) {   // two posts still standing under a sagging cap beam, one cross brace left
      const w = 46 + Math.floor(r() * 22);
      timber(x, y + 6, x + 2, y + 92, 9); timber(x + w, y + 9, x + w - 3, y + 38 + Math.floor(r() * 18), 9);
      timber(x + 2, y + 62, x + w - 2, y + 14, 5);
      timber(x - 12, y, x + w + 16, y + 6, 8); R(x + w + 16, y + 6, 3, 10, '#e0b284'); plate(x - 6, y - 6);
    } else if (kind === 1) {   // one brace hanging from its plate
      plate(x, y); timber(x + 2, y + 6, x + (r() < 0.5 ? -1 : 1) * (22 + Math.floor(r() * 24)), y + 40 + Math.floor(r() * 26), 7);
    } else {   // a rusted plate with the rope still tied to it, and a stump of beam
      plate(x, y); plate(x + 34, y + 9); timber(x + 40, y + 10, x + 66, y + 14, 7);
      for (let i = 0; i < 52; i += 2) { const sx = x + 4 + Math.round(Math.sin(i * 0.09) * 5); R(sx - 1, y + 9 + i, 4, 2, '#24161a'); R(sx, y + 9 + i, 2, 2, i % 6 < 3 ? '#a87252' : '#5e3c30'); }
    }
  }
  for (let x = 0; x < W; x += 4) { const d = 7 + Math.floor(hash(x >> 4, 7) * 6); R(x, 0, 4, d, 'rgba(22,10,20,0.6)'); R(x, d, 4, 4, 'rgba(26,14,24,0.3)'); }
  R(0, 0, W, 2, '#3a2628'); for (let x = 0; x < W; x += 5) if (hash(x, 3) < 0.6) R(x, 2, 4, 2, '#c9a083');
  return base;
}

export function pier(W, H, shoe) {
  const P = sheet(W, H), r = seeded(1307), R = (x, y, w, h, c) => P.rect(2 * Math.round(x / 2), 2 * Math.round(y / 2), 2 * Math.round(w / 2), 2 * Math.round(h / 2), c);
  const tones = [[132, 104, 88], [116, 90, 78], [146, 117, 97], [104, 80, 72]], cap = shoe ? 14 : 8, inset = 8;
  const side = (y) => Math.max(0, inset - 2 * Math.floor((y - cap) / 44));   // the body stands back under its cap and widens in steps
  for (let y = cap, n = 0; y < H; n++) {
    const h = Math.min(H - y, 14 + 2 * Math.floor(r() * 3)), a = side(y), b = W - a, long = n % 2 ? 30 : 20;
    R(a, y, b - a, h, '#2c1c20');
    for (let x = a, k = 0; x < b; k++) {
      let w = k === 0 ? long : 20 + 2 * Math.floor(r() * 7);
      if (b - x - w < 14) w = b - x;
      const lit = 1.06 - 0.34 * Math.max(0, (x + w / 2 - a) / (b - a) - 0.45) / 0.55 - y / H * 0.22, c = tones[Math.floor(r() * 4)].map((v) => v * lit);
      R(x + 2, y + 2, w - 2, h - 2, rgb(c)); R(x + 2, y + 2, w - 4, 2, rgb(c, 1.32)); R(x + 2, y + 4, 2, h - 6, rgb(c, 1.18)); R(x + 4, y + h - 2, w - 4, 2, rgb(c, 0.66)); R(x + w - 2, y + 4, 2, h - 4, rgb(c, 0.72));
      for (let i = 0; i < w * h / 60; i++) R(x + 4 + r() * (w - 10), y + 4 + r() * (h - 8), 2, 2, rgb(c, r() < 0.6 ? 0.8 : 1.2));
      if (r() < 0.24) R(x + w - 8, y + 2, 6, 4, '#3a262a');   // a corner has broken away
      if (r() < 0.2) { let px = x + 6 + r() * (w - 14); for (let j = 2; j < h - 2; j += 2) { R(px, y + j, 2, 2, rgb(c, 0.56)); px += r() < 0.5 ? 2 : 0; } }
      x += w;
    }
    y += h;
  }
  R(inset, cap, W - 2 * inset, 4, 'rgba(24,12,20,0.62)'); R(inset, cap + 4, W - 2 * inset, 2, 'rgba(24,12,20,0.34)');
  R(0, 0, W, cap, '#2a1a1e'); R(0, 2, W, cap - 4, '#a4866f'); R(0, 0, W, 2, '#e6c9a4'); R(0, cap - 4, W, 2, '#6e5449');   // the cap: two long slabs
  for (let i = 0; i < W / 5; i++) R(r() * W, 2 + r() * (cap - 6), 2, 2, r() < 0.5 ? '#8c705d' : '#bb9c82');
  R(W * 0.56, 2, 2, cap - 4, '#4a3330');
  if (shoe) {
    const x = W / 2 - 14, y = cap + 8;
    R(x - 2, y - 2, 32, 20, '#1d1418'); R(x, y, 28, 16, '#6d4a40'); R(x, y, 28, 2, '#bf8a6c'); R(x, y + 14, 28, 2, '#432c2b');
    for (const dx of [4, 22]) for (const dy of [4, 10]) { R(x + dx, y + dy, 2, 2, '#e0b08a'); R(x + dx, y + dy + 2, 2, 2, '#2a1b1e'); }
    for (const dx of [2, 12, 22]) R(x + dx, y + 18, 2, 10 + 2 * Math.floor(r() * 9), 'rgba(140,72,36,0.55)');
  }
  return P.c;
}
export function sill(W, H) {
  const P = sheet(W, H), r = seeded(1409);
  P.rect(0, 0, W, H, '#33242a');
  for (let y = 0; y < H;) {
    const h = Math.min(H - y, 15 + Math.floor(r() * 9)), c = [[158, 136, 117], [144, 122, 106], [168, 147, 126]][Math.floor(r() * 3)];
    P.rect(2, y + 1, W - 4, h - 2, rgb(c)); P.rect(2, y + 1, W - 4, 1, rgb(c, 1.24)); P.rect(2, y + 1, 2, h - 2, rgb(c, 1.18)); P.rect(W - 4, y + 1, 2, h - 2, rgb(c, 0.7)); P.rect(2, y + h - 2, W - 4, 1, rgb(c, 0.7));
    for (let k = 0; k < W * h / 26; k++) P.dot(4 + Math.floor(r() * (W - 8)), y + 2 + Math.floor(r() * (h - 4)), rgb(c, r() < 0.6 ? 0.83 : 1.15));
    if (y) { P.rect(W / 2 - 2, y - 4, 4, 8, '#2a1c20'); P.rect(W / 2 - 1, y - 4, 2, 7, '#8a5a44'); }
    y += h;
  }
  return P.c;
}
export function tail(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height, S = [[9, 10, 0.2], [27, 15, 0.36], [54, 24, 0.6], [92, 34, 0.86]], end = 104;
  for (const flip of [0, 1]) for (let i = 0; i < end; i += 2) {
    let h = 0;
    for (const [cx, rad, k] of S) { const u = (i - cx) / rad; if (Math.abs(u) < 1) h = Math.max(h, H * k * Math.pow(1 - u * u * u * u, 0.5)); }
    const y = 2 * Math.round((H - h) / 2) + 2 * Math.floor(hash(i >> 2, 23 + flip) * 2), x = flip ? W - i - 2 : i;
    g.clearRect(x, 0, 2, y);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#2a1a1e'; g.fillRect(x, y, 2, 2); g.fillStyle = flip ? '#8a6452' : '#d8a684'; g.fillRect(x, y + 2, 2, 2); g.globalCompositeOperation = 'source-over';
  }
  return c;
}

export function roadTop(W, H) {
  const P = sheet(W, H), r = seeded(241);
  const tones = [[134, 118, 104], [120, 106, 96], [146, 129, 110], [112, 96, 88]];
  P.rect(0, 0, W, H, '#544440');
  for (let y = 0; y < H;) {
    const h = Math.min(H - y, 9 + Math.floor(r() * 17));
    for (let x = -Math.floor(r() * 30); x < W;) {
      const w = r() < 0.3 ? 9 + Math.floor(r() * 14) : 24 + Math.floor(r() * 58), c = tones[Math.floor(r() * 4)];
      const a = Math.floor(r() * 3), b = Math.floor(r() * 3);
      P.rect(x + 1 + a, y + 1, w - 3 - a, h - 2, rgb(c)); P.rect(x + 1, y + 2 + b, w - 2, h - 4 - b, rgb(c));
      P.rect(x + 2 + a, y + 1, w - 5 - a, 1, rgb(c, 1.24)); P.rect(x + 2, y + h - 2, w - 4, 1, rgb(c, 0.72));
      for (let k = 0; k < w * h / 22; k++) P.dot(x + 2 + Math.floor(r() * (w - 4)), y + 2 + Math.floor(r() * (h - 4)), rgb(c, r() < 0.6 ? 0.82 : 1.16));
      if (r() < 0.22) { let px = x + 4 + r() * (w - 8); for (let j = 1; j < h - 1; j++) { P.dot(px, y + j, rgb(c, 0.6)); px += r() < 0.5 ? 1 : 0; } }
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < W / 120; i++) {   // dirt drifted over the stones
    const x = r() * W, y = r() * H, w = 24 + r() * 70, c = [112, 82, 64];
    for (let k = 0; k < w * 5; k++) { const u = r() * 2 - 1, v = r() * 2 - 1; if (u * u + v * v < 1) P.rect(x + u * w / 2, y + v * 9, 2, 1, rgb(c, 0.85 + r() * 0.3)); }
    if (r() < 0.7) for (let k = 0; k < 9; k++) { const gx = x + (r() - 0.5) * w * 0.6, len = 3 + Math.floor(r() * 6); for (let j = 0; j < len; j++) P.dot(gx + (k % 3 - 1) * j * 0.4, y - j, k % 2 ? '#8d7860' : '#5a463c'); }
  }
  for (let i = 0; i < W / 9; i++) { const x = r() * W, y = r() * H, s = 1 + Math.floor(r() * 3); P.rect(x, y, s + 1, s, '#9a8674'); P.rect(x, y + s, s + 1, 1, '#3e3030'); }
  return P.c;
}

export const WALL_KIND = [0, 1, 3, 3, 1, 0, 1, 2, 2, 0, 1, 0];
export const WALL_LAMP = [1, 2, 0, 0, 2, 1, 0, 0, 0, 3, 0, 1];   // 1 lit, 2 dead, 3 flickering
export const MOON_BAY = 7;
export const DEEP_WIN = [];
for (let i = 0, x = 1.62; i < 9; i++, x += 0.3) DEEP_WIN.push([x, x + 0.19, 268, 352, i === 3 || i === 4 || i === 7]);

export function glowSpot(P, cx, cy, rx, ry, rgbStr, a) {   // a dithered round pool of light: three steps, broken edge
  for (let y = Math.round(cy - ry); y < cy + ry; y += 2) for (let x = Math.round(cx - rx); x < cx + rx; x += 2) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d >= 1) continue;
    if ((d > 0.72 || (d > 0.38 && d < 0.46) || (d > 0.13 && d < 0.17)) && (((x + y) >> 1) & 1)) continue;
    P.rect(x, y, 2, 2, 'rgba(' + rgbStr + ',' + (d < 0.15 ? a : d < 0.42 ? a * 0.62 : a * 0.3).toFixed(3) + ')');
  }
}
export function ragged(P, r, cx, cy, rx, ry, col, step = 3) {   // a blob with a broken outline, painted in rows
  for (let y = Math.round(cy - ry); y < cy + ry; y += step) {
    const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) + (r() - 0.5) * rx * 0.45;
    if (half > 1) P.rect(cx - half + (r() - 0.5) * 6, y, half * 2, step, col);
  }
}
export function slabs(P, r, x0, w, H, base, tiled) {
  P.rect(x0, 0, w, H, rgb(base));
  for (let y = 0, n = 0; y < H; y += 46, n++) for (let x = x0 - (n % 2) * w / 4; x < x0 + w; x += w / 2) {
    const a = Math.max(x0, x), b = Math.min(x0 + w, x + w / 2);
    if (b - a < 3) continue;
    P.rect(a, y, b - a, 46, rgb(base, [0.93, 1.05, 1.0, 0.88][Math.floor(r() * 4)]));
    P.rect(a, y, b - a, 2, rgb(base, 0.62)); P.rect(a, y + 2, b - a, 1, rgb(base, 1.3));
    P.rect(a, y, 2, 46, rgb(base, 0.66)); P.rect(a + 2, y + 2, 1, 44, rgb(base, 1.18));
    for (const bx of [a + 7, b - 10]) { P.rect(bx, y + 9, 3, 3, rgb(base, 0.52)); P.dot(bx, y + 12, rgb(base, 1.4)); }
  }
  for (let i = 0; i < w * H / 900; i++) P.rect(x0 + r() * (w - 3), r() * H, 1 + r() * 3, 1 + r() * 2, rgb(base, r() < 0.5 ? 0.74 : 1.2));
  if (tiled) {   // an old tile band, many of them gone
    const tile = [138, 130, 116], top = Math.round(H * 0.45);
    for (let y = top; y < H * 0.68; y += 10) for (let x = x0; x < x0 + w - 9; x += 10) {
      const gone = r() < 0.16 + 0.6 * Math.max(0, Math.sin((x - x0) / w * 7 + y * 0.05)) * 0.5;
      if (gone) { P.rect(x, y, 10, 10, rgb(base, 0.76)); P.rect(x, y, 10, 1, rgb(base, 0.55)); continue; }
      P.rect(x, y, 9, 9, rgb(tile, 0.86 + Math.floor(r() * 3) * 0.1)); P.rect(x, y, 9, 1, rgb(tile, 1.25)); P.rect(x + 9, y, 1, 10, '#2a2630'); P.rect(x, y + 9, 9, 1, '#2a2630');
    }
    P.rect(x0, top - 5, w, 3, '#5c3b34'); P.rect(x0, top - 2, w, 1, '#24181c');
    for (let i = 0; i < 22; i++) { const x = x0 + r() * w, y = H - 4 - r() * 16; P.rect(x, y, 4 + r() * 5, 2 + r() * 3, rgb(tile, 0.55 + r() * 0.4)); }
  }
}
export function bricks(P, r, x0, w, H) {
  const c = [98, 68, 66];
  P.rect(x0, 0, w, H, '#2e222b');
  for (let y = 0, n = 0; y < H; y += 8, n++) for (let x = x0 - (n % 2) * 9; x < x0 + w; x += 18) {
    const a = Math.max(x0, x), b = Math.min(x0 + w, x + 16);
    if (b - a < 2 || r() < 0.035) continue;
    const k = [0.8, 0.95, 1.05, 1.18, 0.9][Math.floor(r() * 5)];
    P.rect(a, y, b - a, 6, rgb(c, k)); P.rect(a, y, b - a, 1, rgb(c, k * 1.3)); P.rect(a, y + 5, b - a, 1, rgb(c, k * 0.7));
  }
  const cx = x0 + w * 0.54, rad = w * 0.29, spring = H * 0.46, foot = H * 0.86;
  for (let x = Math.round(cx - rad); x < cx + rad; x += 2) {
    const top = spring - Math.sqrt(Math.max(0, rad * rad - (x - cx) ** 2));
    P.rect(x, top, 2, foot - top, 'rgba(14,10,22,0.52)'); P.rect(x, top, 2, 7, 'rgba(6,4,12,0.4)');
  }
  const stone = (px, py, k) => { const s = [118, 104, 100]; P.rect(px - 5, py - 5, 11, 11, rgb(s, k)); P.rect(px - 5, py - 5, 11, 2, rgb(s, k * 1.3)); P.rect(px - 5, py + 4, 11, 2, rgb(s, k * 0.66)); };
  for (let a = 0, i = 0; a <= Math.PI + 0.01; a += Math.PI / Math.max(8, Math.round(rad * Math.PI / 12)), i++) stone(cx - Math.cos(a) * (rad + 5), spring - Math.sin(a) * (rad + 5), i % 2 ? 0.86 : 1.02);
  for (let y = spring + 10, i = 0; y < foot; y += 12, i++) for (const s of [-1, 1]) stone(cx + s * (rad + 5), y, i % 2 ? 0.82 : 0.96);
  for (let i = 0; i < 9; i++) ragged(P, r, x0 + r() * w, r() * H, 6 + r() * 16, 4 + r() * 14, 'rgba(16,10,20,0.28)');
}
export function bareRock(P, r, x0, w, H) {
  const c = [70, 60, 70];
  P.rect(x0, 0, w, H, rgb(c, 0.62));
  for (let i = 0; i < w * H / 420; i++) {   // facets: lit upper left, shaded lower right
    const x = x0 + r() * w, y = r() * H, s = 7 + r() * 22, k = [0.66, 0.85, 1.0, 1.15][Math.floor(r() * 4)];
    for (let j = 0; j < s; j += 2) { const half = s * 0.7 * Math.sin(Math.PI * (j + 1) / (s + 1)) + r() * 3; const a = Math.max(x0, x - half), b = Math.min(x0 + w, x + half * 0.9 + j * 0.25); if (b > a) P.rect(a, y + j, b - a, 2, rgb(c, k)); }
    const a = Math.max(x0, x - s * 0.4); P.rect(a, y, Math.min(s * 0.7, x0 + w - a), 2, rgb(c, k * 1.34)); P.rect(a, y + s, Math.min(s * 0.6, x0 + w - a), 2, rgb(c, 0.45));
  }
}
export function brokenEdge(P, r, x, H, side) {   // what is left of the concrete lining beside a fall, with bent bars in it
  const c = [78, 75, 88];
  let reach = 16 + r() * 16;
  for (let y = 0; y < H; y += 7) {
    reach = Math.max(6, Math.min(52, reach + (r() - 0.5) * 16));
    const a = side > 0 ? x : x - reach;
    P.rect(a, y, reach, 7, rgb(c, y % 46 < 7 ? 0.66 : 0.95)); P.rect(side > 0 ? x + reach - 2 : a, y, 2, 7, rgb(c, 1.34)); P.rect(side > 0 ? x + reach : a - 3, y + 2, 3, 7, 'rgba(8,6,14,0.55)');
    if (r() < 0.09) rebar(P, r, side > 0 ? x + reach + 4 : x - reach - 4, y + 6, 14);
  }
}
export function tunnelWall(W, H, bays = 12) {
  const P = sheet(W, H), r = seeded(311), BW = W / bays, base = [72, 70, 84];
  for (let b = 0; b < bays; b++) {
    const x0 = Math.round(b * BW), w = Math.round((b + 1) * BW) - x0, kind = WALL_KIND[b % 12];
    if (kind === 1) bricks(P, r, x0, w, H);
    else if (kind === 2) bareRock(P, r, x0, w, H);
    else slabs(P, r, x0, w, H, kind === 3 ? [66, 66, 82] : base, b === 0 || b === 9);
    if (kind === 2) {
      if (WALL_KIND[(b + 11) % 12] !== 2) brokenEdge(P, r, x0, H, 1);
      if (WALL_KIND[(b + 1) % 12] !== 2) brokenEdge(P, r, x0 + w, H, -1);
      rubble(P, r, x0 + 4, x0 + w - 4, H, H * (b === MOON_BAY ? 0.22 : 0.3), [92, 82, 96]);
    }
  }
  for (let i = 0; i < bays * 5; i++) {
    const x = r() * W, len = 30 + r() * r() * H * 0.7, rust = r() < 0.38;
    for (let y = 0, px = x; y < len; y += 3) { px += r() < 0.3 ? (r() < 0.5 ? 1 : -1) : 0; P.rect(px, y, 2 + (y < len * 0.5 ? 2 : 0), 3, rust ? 'rgba(132,66,36,0.30)' : 'rgba(10,10,22,0.30)'); }
    if (rust) P.rect(x, len, 2, 8, 'rgba(132,66,36,0.22)');
  }
  for (let i = 0; i < bays * 2; i++) crack(P, r, Math.round(r() * W), Math.round(20 + r() * H * 0.6), 20 + Math.floor(r() * 56));
  for (let b = 0; b < bays; b++) if (WALL_LAMP[b % 12] === 1) {
    const cx = b * BW + BW * 0.52, ly = Math.round(H * 0.34 / 2) * 2;
    glowSpot(P, cx, ly, BW * 0.2, H * 0.17, '255,160,76', 0.42);
    for (let y = ly + 6; y < H; y += 2) {
      const f = (y - ly) / (H - ly), half = Math.round((12 + BW * 0.3 * f) / 2) * 2, a = 0.3 - 0.17 * f, lip = 4 + Math.round(16 * f);
      P.rect(cx - half + lip, y, (half - lip) * 2, 2, 'rgba(255,148,62,' + a.toFixed(3) + ')');
      for (let x = (y >> 1) % 2 * 2; x < lip; x += 4) for (const ex of [cx - half + x, cx + half - x - 2]) P.rect(ex, y, 2, 2, 'rgba(255,148,62,' + (a * 0.8).toFixed(3) + ')');
    }
  }
  const dado = Math.round(H * 0.86);
  for (let b = 0; b < bays; b++) {
    const x0 = Math.round(b * BW), w = Math.round((b + 1) * BW) - x0, kind = WALL_KIND[b % 12];
    if (kind === 2) continue;
    P.rect(x0, dado, w, H - dado, 'rgba(10,9,18,0.42)'); P.rect(x0, dado, w, 2, 'rgba(190,180,196,0.55)');
    if (b % 3 !== 1) for (let x = x0 + 6; x < x0 + w - 20; x += 34) { P.rect(x, dado + 10, 20, 4, '#96743e'); P.rect(x, dado + 14, 20, 1, '#3e3226'); if (r() < 0.35) P.rect(x + r() * 14, dado + 10, 5, 4, '#3a3440'); }
  }
  for (let i = 0; i < W / 2; i++) P.rect(r() * W, H - 2 - r() * r() * 30, 2, 2, r() < 0.5 ? '#24202c' : '#6c5a56');
  for (const [y0, sag, col, th, off] of [[0.13, 9, '#141119', 2, 0], [0.16, 13, '#2c1f22', 2, 0.37], [0.185, 7, '#1b1a26', 1, 0.6]]) {
    for (let x = 0; x < W; x++) { const u = (x / (BW * 0.8) + off) % 1; P.rect(x, H * y0 + Math.sin(Math.PI * u) * sag, 1, th, col); if (u < 1 / (BW * 0.8)) { P.rect(x - 2, H * y0 - 3, 5, 6, '#4c4a58'); P.rect(x - 2, H * y0 - 3, 5, 1, '#8c8a98'); } }
  }
  for (const b of [0, 4, 6, 9, 11]) {   // junction boxes, one hanging open
    const x = Math.round(b * BW + BW * 0.76), y = Math.round(H * 0.52);
    P.rect(x + 6, H * 0.18, 3, y - H * 0.18, '#232029'); P.rect(x, y, 20, 26, '#4c4a52'); P.rect(x, y, 20, 2, '#908c96'); P.rect(x + 18, y, 2, 26, '#201e24'); P.rect(x + 5, y + 8, 3, 3, '#c09a50');
    if (b === 6) { P.rect(x + 2, y + 4, 16, 20, '#14111a'); for (let k = 0; k < 4; k++) P.line(x + 4 + k * 4, y + 6, x + 2 + k * 5 + r() * 6, y + 30 + r() * 16, k % 2 ? '#a05040' : '#2a2a36'); }
  }
  const mx0 = MOON_BAY * BW, hx = mx0 + BW * 0.56, hr = BW * 0.3;
  ragged(P, r, hx, H * 0.09, hr + 9, H * 0.22 + 7, '#6a6680');
  ragged(P, r, hx, H * 0.085, hr, H * 0.2, '#1a2040');
  ragged(P, r, hx - hr * 0.1, H * 0.06, hr * 0.7, H * 0.13, '#27305a');
  for (let i = 0; i < 16; i++) P.rect(hx + (r() - 0.5) * hr * 1.4, H * 0.02 + r() * H * 0.2, i % 5 ? 1 : 2, i % 5 ? 1 : 2, '#dfe6ff');
  ragged(P, r, hx + hr * 0.34, H * 0.08, 11, 11, '#dde4f8', 2); ragged(P, r, hx + hr * 0.34 - 3, H * 0.08 - 2, 4, 3, '#aeb8d8', 2);
  for (let i = 0; i < 6; i++) rebar(P, r, hx - hr + r() * hr * 2, H * 0.27 + r() * 8, 16);
  for (let y = Math.round(H * 0.2); y < H - 20; y += 2) {
    const u = (y - H * 0.2) / (H * 0.8), half = hr * (0.6 + 0.55 * u), cx = hx - u * BW * 0.2;
    for (let x = Math.round(cx - half); x < cx + half; x += 2) {
      const e = Math.abs(x - cx) / half;
      if ((e > 0.7 || u > 0.82) && (((x + y) >> 1) & 1)) continue;
      P.rect(x, y, 2, 2, 'rgba(150,178,255,' + (e < 0.45 ? 0.22 : 0.13) + ')');
    }
  }
  for (let i = 0; i < 70; i++) P.rect(hx - BW * 0.2 + (r() - 0.5) * hr * 1.6, H * 0.25 + r() * H * 0.66, 1, 1, 'rgba(232,240,255,0.8)');
  glowSpot(P, hx - BW * 0.2, H - 14, hr * 1.2, 34, '170,196,255', 0.42);
  for (let b = 0; b < bays; b++) {
    if (WALL_KIND[b % 12] !== 3) continue;
    const x0 = b * BW, cx = Math.round(x0 + BW * 0.56), rad = BW * 0.4, spring = H * 0.38, foot = Math.round(H * 0.84);
    const topAt = (x, R) => spring - R * 0.62 * Math.sqrt(Math.max(0, 1 - ((x - cx) / R) ** 2));
    for (let x = Math.round(cx - rad - 9); x < cx + rad + 9; x += 3) { const t = topAt(x, rad + 9); P.rect(x, t, 3, foot - t + 4, rgb([104, 98, 112], ((x / 9) | 0) % 2 ? 0.92 : 1.08)); P.rect(x, t, 3, 2, '#b4aebe'); }
    for (let x = Math.round(cx - rad); x < cx + rad; x++) { const t = Math.round(topAt(x, rad)); P.cut(x, t, 1, foot - t); }
    for (let x = Math.round(cx - rad); x < cx + rad; x++) P.rect(x, topAt(x, rad) - 1, 1, 3, '#1a1622');
    for (let y = spring + 14; y < foot; y += 16) for (const s of [-1, 1]) P.rect(cx + s * rad + (s < 0 ? -9 : 0), y, 9, 2, '#3a3444');
    P.rect(cx - rad - 9, foot, rad * 2 + 18, 4, '#b4aebe'); P.rect(cx - rad - 9, foot + 4, rad * 2 + 18, 3, '#1a1622');
    for (let x = cx - rad + 12, i = 0; x < cx + rad; x += 34, i++) { const lean = i === 2 ? 9 : 0; P.line(x + lean, H * 0.72, x, foot, '#7a4e3a', 3); P.line(x + lean, H * 0.72, x + lean, H * 0.72 + 2, '#c08862', 3); }
    P.line(cx - rad, H * 0.73, cx + rad * 0.3, H * 0.735, '#8a5a42', 3); P.line(cx + rad * 0.3, H * 0.735, cx + rad * 0.62, H * 0.82, '#6e4434', 3);
  }
  return P.c;
}
export function tunnelDeep(W, H, y0, y1, bays = 12) {
  const P = sheet(W, H), r = seeded(523), BW = W / bays, Y = (y) => Math.round((y - y0) / (y1 - y0) * H);
  P.rect(0, 0, W, H, '#232944');
  P.rect(0, Y(150), W, Y(470) - Y(150), '#2e3552');   // the far wall catches a cold haze
  for (let x = 10; x < W; x += BW * 0.5) {
    for (let px = 0; px < BW * 0.34; px += 2) { const t = Y(190) - Math.sin(Math.PI * px / (BW * 0.34)) * 22; P.rect(x + px, t, 2, Y(470) - t, '#1b2036'); P.rect(x + px, t - 3, 2, 3, '#4a5478'); }
  }
  for (const y of [110, 128]) { P.rect(0, Y(y), W, 3, '#4c5676'); P.rect(0, Y(y) + 3, W, 1, '#151a2c'); }
  for (let i = 0; i < W * H / 800; i++) P.rect(r() * W, r() * H, 2, 1, r() < 0.5 ? '#1a1f34' : '#3b4362');
  for (let x = BW * 0.3; x < W; x += BW * 1.7) { glowSpot(P, x, Y(165), 26, 30, '255,170,90', 0.4); P.rect(x - 2, Y(160), 5, 7, '#ffd9a0'); }
  P.rect(0, Y(520), W, H - Y(520), '#2a2a3c');
  for (let i = 0; i < W / 3; i++) P.rect(r() * W, Y(522) + r() * (H - Y(522)), 3, 2, r() < 0.5 ? '#45435a' : '#1a1a28');
  for (const y of [522, 558]) { P.rect(0, Y(y), W, 2, '#9aa2c0'); P.rect(0, Y(y) + 2, W, 3, '#3c3c52'); }
  const a = Math.round(1.4 * BW), b = Math.round(4.55 * BW), top = Y(216), bot = Y(474), body = [88, 112, 116];
  for (let x = a; x < b; x += 2) {
    const e = Math.min(x - a, b - x), drop = e < 26 ? Math.round((26 - e) * (26 - e) / 34) : 0;
    P.rect(x, top + drop, 2, bot - top - drop, rgb(body)); P.rect(x, top + drop, 2, 4, '#a9bcc4'); P.rect(x, top + drop + 4, 2, 8, '#5e6a7c'); P.rect(x, top + drop + 12, 2, 2, '#2a3040');
  }
  P.rect(a, Y(386), b - a, Y(412) - Y(386), '#a67c46'); P.rect(a, Y(386), b - a, 2, '#d2aa6a'); P.rect(a, Y(412) - 2, b - a, 2, '#5e4630');
  P.rect(a, Y(432), b - a, bot - Y(432), rgb(body, 0.68));
  for (let x = a + 30; x < b; x += 26 + r() * 34) stain(P, r, x, Y(250) + r() * 40, 30 + r() * 80);
  for (let i = 0; i < 46; i++) ragged(P, r, a + r() * (b - a), Y(380) + r() * (bot - Y(380)), 3 + r() * 10, 2 + r() * 6, i % 3 ? 'rgba(128,64,36,0.6)' : 'rgba(70,36,28,0.6)', 2);
  for (const [bx0, bx1, wy0, wy1] of DEEP_WIN) {
    const x = Math.round(bx0 * BW), w = Math.round((bx1 - bx0) * BW), y = Y(wy0), h = Y(wy1) - y;
    P.rect(x - 3, y - 3, w + 6, h + 6, '#2b3244'); P.rect(x - 3, y + h + 3, w + 6, 2, '#b4c4cc'); P.rect(x, y, w, h, '#10141f');
    P.line(x + 4, y + h * 0.7, x + w * 0.55, y + 4, '#39435e', 2); P.line(x + 9, y + h * 0.8, x + w * 0.4, y + h * 0.45, '#2a3248', 2);
  }
  for (let bx = 1.83; bx < 4.3; bx += 0.6) {   // doors, one stuck half open
    const x = Math.round(bx * BW), w = Math.round(0.08 * BW);
    P.rect(x, Y(262), w, bot - Y(262), rgb(body, 1.12)); P.rect(x, Y(262), 2, bot - Y(262), '#242b3c'); P.rect(x + w - 2, Y(262), 2, bot - Y(262), '#242b3c'); P.rect(x + w / 2, Y(262), 1, bot - Y(262), '#242b3c');
    if (bx > 2.9 && bx < 3.2) P.rect(x + w / 2 - 5, Y(268), 10, bot - Y(268), '#090b14');
    P.rect(x + 3, Y(280), w - 6, Y(340) - Y(280), '#151a28');
  }
  const nx = Math.round(1.56 * BW); P.rect(nx, Y(366), 30, 11, '#cfc8b0'); for (let i = 0; i < 4; i++) P.rect(nx + 4 + i * 6, Y(366) + 3, 3, 5, '#3a3a44');
  for (const bx of [1.75, 2.15, 3.75, 4.15]) { const x = Math.round(bx * BW); ragged(P, r, x, Y(496), 19, 19, '#10121c', 2); ragged(P, r, x, Y(496), 7, 7, '#59607a', 2); }
  P.rect(a + 20, bot, b - a - 40, Y(490) - bot, '#1a1e2c');
  return P.c;
}
export function floorSpots() {
  const P = sheet(256, 96), r = seeded(87);
  for (let y = 0; y < 96; y += 2) for (let x = 0; x < 128; x += 2) {
    const d = ((x - 64) / 62) ** 2 + ((y - 48) / 46) ** 2;
    if (d >= 1 || r() > (1 - d) * 1.05) continue;
    P.rect(x, y, 2, 2, d < 0.2 ? '#e8a868' : d < 0.5 ? '#c08458' : '#8e6650');
  }
  ragged(P, r, 192, 48, 56, 40, '#6a6478', 3); ragged(P, r, 192, 49, 50, 33, '#1c2038', 3); ragged(P, r, 186, 52, 30, 18, '#252b4a', 2);
  for (let y = 16; y < 80; y += 5) { const w = 4 + r() * 16; P.rect(196 - w / 2 + (r() - 0.5) * 6, y, w, 2, y < 50 ? '#ffc878' : '#d08a4c'); }
  for (let i = 0; i < 14; i++) P.rect(150 + r() * 80, 20 + r() * 56, 6 + r() * 14, 1, '#7d8ac0');
  return P.c;
}
export function mountain(W, H, seed = 77) {   // a rock hillside: full height at the left edge, broken ledges down to the ground at the right
  const P = sheet(W, H), r = seeded(seed), top = new Int16Array(W);
  for (let x = 0, y = H * 0.03, run = 0, step = 0; x < W; x++) {
    if (run-- <= 0) { run = 3 + Math.floor(r() * 26); step = r() < 0.22 ? -(4 + r() * 22) : r() < 0.4 ? 8 + r() * 34 : (r() - 0.45) * 8; y += step * 0.5; }
    const want = H * (0.04 + 0.92 * Math.pow(x / W, 1.35));
    y += (want - y) * 0.035 + (r() - 0.5) * 3.4;
    top[x] = Math.max(0, Math.min(H - 6, Math.round(y)));
    P.rect(x, top[x], 1, H - top[x], '#211f2d');
    P.rect(x, top[x], 1, 2, '#5a5e7a');
    P.rect(x, top[x] + 2, 1, 3 + (x % 7 === 0 ? 4 : 0), '#343449');
  }
  const inside = (x, y) => x >= 0 && x < W && y > top[x] + 5 && y < H;
  for (let k = 0; k < W * H / 3200; k++) {   // slanted strata: a lit edge with shade under it, broken into short runs
    let x = Math.floor(r() * W), y = Math.floor(r() * H); const slope = 0.25 + r() * 0.5, len = 16 + r() * 70;
    for (let i = 0; i < len; i++, x++) {
      if (r() < 0.2) y += r() < 0.7 ? 1 : -2;
      const yy = Math.round(y + i * slope);
      if (!inside(x, yy)) continue;
      P.rect(x, yy, 1, 1, i % 11 < 8 ? '#3b3b52' : '#2c2b3c'); P.rect(x, yy + 1, 1, 3 + (k % 3) * 2, '#17161f');
    }
  }
  for (let k = 0; k < W * H / 5200; k++) {   // crevices running down
    let x = Math.floor(r() * W), y = Math.floor(r() * H);
    for (let i = 0, n = 10 + r() * 48; i < n; i++, y++) { if (r() < 0.3) x += r() < 0.5 ? 1 : -1; if (inside(x, y)) P.rect(x, y, 2, 1, '#14131c'); }
  }
  for (let i = 0; i < W * H / 300; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); if (inside(x, y)) P.rect(x, y, 2 + Math.floor(r() * 3), 2, r() < 0.5 ? '#2b2a3a' : '#1b1a25'); }
  for (let i = 0; i < W * H / 700; i++) {   // fallen rock heaped at the foot, the moon on its upper edges
    const x = Math.floor(r() * W), y = Math.floor(H - r() * r() * H * 0.34);
    if (inside(x, y)) chunk(P, x, y - 4, 3 + Math.floor(r() * 9), ((k) => [62, 62, 86].map((v) => v * k))(0.7 + r() * 0.6));
  }
  for (let x = 8; x < W; x += 9 + Math.floor(r() * 34)) {   // dry scrub on the skyline
    const y = top[x];
    for (let i = 0, n = 3 + r() * 5; i < n; i++) { const dx = Math.round((r() - 0.5) * 12), h = 3 + Math.round(r() * 9); for (let t = 0; t < h; t++) P.dot(x + Math.round(dx * t / h), y - t + 1, '#2a2836'); }
  }
  return P.c;
}

const STRATA = [[1.15, 1.1, 0.98], [1.0, 0.84, 0.76], [0.84, 0.78, 0.84], [1.1, 0.95, 0.8], [0.74, 0.68, 0.76]];
export function mesa({ W, H, seed, lit, mid, dark, haze, style }) {
  const P = sheet(W, H), r = seeded(seed), top = new Int16Array(W).fill(H - 1);
  const mod = (x) => ((x % W) + W) % W;
  for (let x = 0; x < W;) {   // the skyline
    const q = r(); let w, t;
    if (q < style.gap) { w = style.gapW[0] + r() * (style.gapW[1] - style.gapW[0]); t = H * (0.62 + r() * 0.3); }
    else if (q < style.gap + style.needle) { w = 9 + r() * 22; t = H * r() * 0.3; }
    else { w = style.wide[0] + r() * r() * (style.wide[1] - style.wide[0]); t = H * (0.04 + r() * 0.42); }
    w = Math.round(w); if (W - x - w < 30) w = W - x;
    const sl = 2 + r() * Math.min(18, w * 0.2), sr = 2 + r() * Math.min(24, w * 0.3), drop = H * (0.05 + r() * 0.18);
    for (let i = 0, v = 0, run = 0; i < w; i++) {
      if (run-- <= 0) { run = 4 + Math.floor(r() * 24); v = Math.floor(r() * 5) - 2 + (r() < 0.14 ? 4 + Math.floor(r() * 8) : 0); }
      const edge = i < sl ? drop * (1 - i / sl) : w - i < sr ? drop * (1 - (w - i) / sr) : 0;
      top[x + i] = Math.max(1, Math.min(H - 1, Math.round(t + edge + v)));
    }
    x += w;
  }
  const cols = [], bands = [];
  for (let x = 0; x < W;) {
    const q = r(); let w = Math.round(q < 0.35 ? 7 + r() * 12 : q < 0.82 ? 20 + r() * 34 : 58 + r() * 70);
    if (W - x - w < 12) w = W - x;
    const j = new Int8Array(H); for (let y = 0, v = 0; y < H; y++) { if (r() < 0.3) v = Math.max(-4, Math.min(4, v + (r() < 0.5 ? -1 : 1))); j[y] = v; }
    cols.push({ x0: x, w, j, a: 0.26 + r() * 0.24, b: 0.62 + r() * 0.2, k: r() < 0.25 ? 0.86 : 1, dy: Math.floor(r() * 8) });   // the strata step up and down from block to block
    x += w;
  }
  for (let y = -12, n = 0, last = -1; y < H + 16; n++) {
    let c = Math.floor(r() * 5); if (c === last) c = (c + 2) % 5;
    const th = 4 + Math.floor(r() * r() * H * 0.2);
    bands.push({ to: y + th, c, ledge: th > 7 && r() < 0.42 }); y += th; last = c;
  }
  const img = P.x.createImageData(W, H), d = img.data, TAU = Math.PI * 2;
  const put = (X, y, c, k = 1) => {
    if (y < 0 || y >= H) return;
    const low = (y / H - 0.42) * 1.9, f = low <= 0 ? 0 : Math.min(3, Math.floor(low * 3 + BAYER[(y & 3) * 4 + (X & 3)] / 16)) * 0.24;
    const i = (y * W + X) * 4;
    d[i] = c[0] * k * (1 - f) + haze[0] * f; d[i + 1] = c[1] * k * (1 - f) + haze[1] * f; d[i + 2] = c[2] * k * (1 - f) + haze[2] * f; d[i + 3] = 255;
  };
  for (let n = 0; n < cols.length; n++) {
    const C = cols[n], N = cols[(n + 1) % cols.length];
    for (let y = 0; y < H; y++) {
      const e0 = C.x0 + C.j[y], e1 = C.x0 + C.w + N.j[y], la = C.x0 + C.w * C.a + C.j[(y + 9) % H], sh = C.x0 + C.w * C.b + C.j[(y + 23) % H];
      for (let x = e0; x < e1; x++) {
        const X = mod(x);
        if (y < top[X]) continue;
        const face = x < la ? 0 : x < sh ? 1 : 2, yy = y + C.dy + Math.round(3 * Math.sin(TAU * 3 * X / W + 1) + 2 * Math.sin(TAU * 7 * X / W));
        let k = 0; while (k < bands.length - 1 && bands[k].to <= yy) k++;
        const B = bands[k], tint = STRATA[B.c], base = [lit, mid, dark][face], soft = face === 2 ? 0.45 : 1;
        let c = base.map((v, i) => v * (1 + (tint[i] - 1) * soft)), m = C.k;
        const above = k > 0 ? bands[k - 1] : null;
        if (above && above.ledge && hash(X >> 4, k + seed) > 0.24) {   // a hard ledge: bright tread, shadow under it
          const under = yy - above.to;
          if (under === 0) { c = face === 2 ? mid : lit; m *= 1.18; } else if (under <= 3) { c = dark; m *= 0.86; }
        }
        const g = hash(((X + (y >> 1)) >> 1) * 3 + seed, y * 7);
        if (g < 0.09) m *= 0.86; else if (g > 0.93) m *= 1.1;
        if (x === e0) { c = dark; m *= 0.92; }
        const L = top[mod(x - 10)];
        if (L < top[X] - 6 && y < top[X] + 14 && y > L + 6) m *= 0.76;   // the taller block to the sunward side throws its shadow
        if (y === top[X] || y === top[X] + 1) { c = face === 2 ? mid : lit; m = face === 2 ? 1.08 : 1.3; }
        else if (top[mod(X - 1)] > y) { c = lit; m = 1.2; } else if (top[mod(X + 1)] > y) { c = dark; m = 0.85; }
        put(X, y, c, m);
      }
    }
  }
  for (let i = 0, n = Math.round(W / 34); i < n; i++) {   // splits running down the face, the far wall of each one lit
    let px = Math.floor(r() * W); const y0 = top[px] + 1;
    for (let j = 0, len = 10 + Math.floor(r() * H * 0.55); j < len && y0 + j < H * 0.9; j++) {
      put(mod(px), y0 + j, dark, 0.66); if (j < len * 0.4) put(mod(px - 1), y0 + j, dark, 0.66);
      put(mod(px + 1), y0 + j, mid, 1.2); if (r() < 0.4) px += r() < 0.5 ? -1 : 1;
    }
  }
  for (let x = Math.floor(r() * 80); x < W; x += 90 + Math.floor(r() * 210)) {   // collapsed slopes leaning on the wall
    const apex = Math.max(top[x] + 8, Math.round(H * (0.34 + r() * 0.3))), lh = H - apex, spread = 0.7 + r() * 0.9;
    for (let j = 0; j < lh; j++) {
      const hw = Math.round(3 + j * spread + (hash(j >> 2, x) - 0.5) * 6);
      for (let i = -hw; i <= hw; i++) {
        const u = i / hw, rock = hash((x + i) >> 2, (apex + j) >> 2);
        put(mod(x + i), apex + j, u < 0.1 ? mid : dark, (u < -0.8 ? 1.24 : u < 0.1 ? 1.06 : 1.14) * (rock < 0.2 ? 0.8 : rock > 0.84 ? 1.18 : 1));
      }
    }
  }
  const painted = (x, y) => y >= top[mod(x)];
  for (let x = 4; x < W; x += 6 + Math.floor(r() * 11)) {   // flutes under the rim, so a wall behind the haze is not one flat colour
    const y0 = top[mod(x)] + 3, len = 10 + Math.floor(r() * r() * H * 0.3);
    for (let y = y0; y < y0 + len && y < H * 0.9; y++) {
      if (painted(x, y)) put(mod(x), y, dark, 0.72);
      if (painted(x + 1, y)) put(mod(x + 1), y, dark, 0.92);
      if (y < y0 + len * 0.7 && painted(x + 2, y)) put(mod(x + 2), y, lit, 1.14);
    }
  }
  const foot = new Float32Array(W);   // talus: broken rock heaped against every tall block, spreading out into the gaps
  for (let x = 0; x < W; x++) if (top[x] < H * 0.62) foot[x] = Math.min(H * 0.24, (H - top[x]) * 0.28);
  for (let k = 0; k < 2; k++) {
    for (let x = 1; x < W * 2; x++) foot[mod(x)] = Math.max(foot[mod(x)], foot[mod(x - 1)] - 0.6);
    for (let x = W * 2 - 2; x >= 0; x--) foot[mod(x)] = Math.max(foot[mod(x)], foot[mod(x + 1)] - 0.6);
  }
  for (let x = 0; x < W; x++) {
    const th = Math.round(foot[x] + (hash(x >> 3, seed + 21) - 0.5) * 7);
    for (let j = 0; j < th; j++) {
      const rock = hash((x + (j >> 1)) >> 2, (j >> 2) + seed), y = H - th + j;
      put(x, y, j < 2 ? lit : rock < 0.3 ? dark : mid, j < 2 ? 1.12 : rock < 0.3 ? 1.1 : rock > 0.82 ? 1.2 : 0.98);
    }
  }
  P.x.putImageData(img, 0, 0);
  return P.c;
}
export function hangingBridge(W, H) {
  const P = sheet(W, H), x = P.x, r = seeded(311);
  const LIT = [178, 116, 86], MID = [134, 86, 80], DRK = [86, 66, 92], yd = Math.round(H * 0.45), ax = Math.round(W * 0.22), bx = Math.round(W * 0.77), ty = 6;
  const butte = (cx, y0, w) => {
    for (let y = y0; y < H; y += 3) {
      const hw = w / 2 + (y - y0) * 0.09 + Math.round((hash(y >> 3, cx) - 0.5) * 8), band = hash(y >> 4, cx + 5);
      P.rect(cx - hw, y, hw * 0.8, 3, rgb([150, 106, 92], 0.92 + band * 0.22));
      P.rect(cx - hw * 0.2, y, hw * 0.6, 3, rgb([108, 80, 86], 0.92 + band * 0.2));
      P.rect(cx + hw * 0.4, y, hw * 0.6, 3, rgb([74, 60, 88], 0.94 + band * 0.14));
      if (band > 0.76) P.rect(cx - hw - 2, y, hw * 1.1, 1, rgb([192, 140, 112]));
    }
    P.rect(cx - w / 2 - 2, y0 - 2, w + 4, 3, rgb([196, 148, 118]));
  };
  butte(ax, yd + 22, 58); butte(bx, yd + 30, 46); butte(Math.round(W * 0.02) + 6, yd + 4, 26); butte(Math.round(W * 0.98) - 6, yd + 4, 30);
  const curve = (x0, y0, x1, y1, sag, col, th, hang) => {
    let px = x0, py = y0;
    for (let i = 1; i <= 48; i++) {
      const u = i / 48, nx = x0 + (x1 - x0) * u, ny = y0 + (y1 - y0) * u + sag * 4 * u * (1 - u);
      P.line(px, py, nx, ny, col, th);
      if (hang && i % 3 === 0 && ny < yd - 3) { const cut = hash(i, x0) < 0.28; P.line(nx, ny, nx, cut ? ny + (yd - ny) * 0.35 : yd, rgb(DRK, 1.05)); }
      px = nx; py = ny;
    }
  };
  curve(ax, ty + 3, bx, ty + 3, yd - ty - 16, rgb(DRK, 0.95), 2, true);
  curve(Math.round(W * 0.02) + 6, yd, ax, ty + 3, 14, rgb(DRK, 0.95), 2, true);
  curve(bx, ty + 3, Math.round(W * 0.98) - 6, yd, 14, rgb(DRK, 0.95), 2, true);
  curve(bx - 3, ty + 8, Math.round(W * 0.63), yd + 74, 26, rgb(MID, 0.8), 1, false);   // the snapped cable
  const deck = (x0, x1, droop0, droop1) => {
    for (let px = x0; px < x1; px++) {
      const u = (px - x0) / (x1 - x0), dy = Math.round(droop0 * Math.max(0, 1 - u * (x1 - x0) / 60) + droop1 * Math.max(0, 1 - (1 - u) * (x1 - x0) / 60)), y = yd + dy;
      P.rect(px, y, 1, 2, rgb(LIT, 1.18)); P.rect(px, y + 2, 1, 4, rgb(MID)); P.rect(px, y + 6, 1, 2, rgb(DRK, 0.86));
      const z = px % 16, zz = z < 8 ? z : 16 - z;
      P.rect(px, y + 8 + zz, 1, 2, rgb(DRK)); if (z === 0) P.rect(px, y + 6, 2, 12, rgb(DRK));
      if ((px & 15) < 9) P.rect(px, y + 16, 1, 2, rgb(DRK, 0.9));
    }
  };
  const gap0 = Math.round(W * 0.54), gap1 = Math.round(W * 0.68);
  deck(Math.round(W * 0.02), gap0, 0, 22); deck(gap1, Math.round(W * 0.98), 13, 0);
  for (const [ex, ey] of [[gap0, yd + 22], [gap1, yd + 13]]) for (let i = 0; i < 7; i++) { const dx = (ex === gap0 ? 1 : -1) * (2 + r() * 12); P.line(ex, ey + i, ex + dx, ey + i + 3 + r() * 18, rgb(DRK, 0.82)); }
  for (const tx of [ax, bx]) {   // towers: two legs leaning in, crossed braces, a lintel
    const bot = yd + (tx === ax ? 24 : 32);
    for (let y = ty; y < bot; y++) {
      const off = 7 + Math.round((y - ty) / (bot - ty) * 9);
      P.rect(tx - off - 5, y, 3, 1, rgb(LIT, 1.16)); P.rect(tx - off - 2, y, 4, 1, rgb(MID));
      P.rect(tx + off - 3, y, 3, 1, rgb(MID, 1.1)); P.rect(tx + off, y, 4, 1, rgb(DRK));
      if (hash(y >> 2, tx) < 0.14) P.rect(tx - off - 4, y, 4, 1, rgb([112, 66, 52]));
    }
    for (let y = ty + 6; y < bot - 20; y += 26) { const o = 7 + Math.round((y - ty) / (bot - ty) * 9); P.line(tx - o, y, tx + o + 2, y + 24, rgb(DRK, 1.02), 2); P.line(tx + o, y, tx - o - 2, y + 24, rgb(MID, 1.04), 2); P.rect(tx - o - 3, y - 1, o * 2 + 6, 3, rgb(LIT, 0.98)); }
    P.rect(tx - 16, ty - 5, 32, 4, rgb(LIT, 1.22)); P.rect(tx - 14, ty - 1, 28, 4, rgb(MID)); P.rect(tx - 2, ty - 6, 4, 2, rgb(LIT, 1.3));
  }
  x.save(); x.translate(gap0 + 4, yd + 26); x.rotate(1.22);
  P.line(-10, -3, 4, 8, rgb(DRK, 0.8), 2);
  P.rect(4, 0, 62, 22, rgb([156, 92, 70])); P.rect(4, 0, 62, 5, rgb([196, 140, 108])); P.rect(4, 17, 62, 5, rgb(DRK, 0.9));
  for (let i = 0; i < 6; i++) { P.rect(9 + i * 9, 7, 6, 7, rgb([52, 44, 66])); if (i % 3 === 1) P.rect(9 + i * 9, 7, 3, 3, rgb([210, 190, 160])); }
  for (const wx of [12, 24, 50, 60]) P.rect(wx, 22, 6, 5, rgb([44, 34, 48]));
  x.restore();
  x.globalCompositeOperation = 'source-atop';
  const top = Math.round(H * 0.56);
  for (let y = top; y < H; y += 3) { x.fillStyle = `rgba(176,156,174,${Math.min(0.94, (y - top) / (H - top) * 1.15).toFixed(3)})`; x.fillRect(0, y, W, 3); }
  x.globalCompositeOperation = 'source-over';
  return P.c;
}
export function mist(W, H, lo, hi, seed, most = 0.8) {
  const P = sheet(W, H), img = P.x.createImageData(W, H), d = img.data, TAU = Math.PI * 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = TAU * x / W, edge = H * (0.3 + 0.13 * Math.sin(u * 3 + seed) + 0.08 * Math.sin(u * 7 + seed * 2) + 0.05 * Math.sin(u * 17));
    const a = Math.min(most, Math.max(0, (y - edge) / (H * 0.5)));
    if (a <= (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16) continue;
    const k = Math.min(1, Math.max(0, (y - edge) / (H - edge))), i = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) d[i + c] = hi[c] + (lo[c] - hi[c]) * k;
    d[i + 3] = 255;
  }
  P.x.putImageData(img, 0, 0);
  return P.c;
}
export function wreckCar(W, H) {
  const P = sheet(W, H), x = P.x, r = seeded(331), k = W / 330;
  x.save(); x.scale(k, H / 100);
  x.save(); x.translate(40, 34); x.rotate(0.13);
  P.rect(0, 0, 236, 46, rgb([146, 86, 66])); P.rect(0, 0, 236, 10, rgb([188, 134, 102])); P.rect(0, 10, 236, 3, rgb([96, 58, 60])); P.rect(0, 38, 236, 8, rgb([78, 56, 72]));
  for (let i = 0; i < 11; i++) { const wx = 12 + i * 20; if (i === 6) { P.rect(wx - 4, 8, 30, 38, rgb([44, 34, 50])); continue; } if (i === 7) continue; P.rect(wx, 16, 13, 16, rgb([50, 46, 72])); P.rect(wx, 16, 13, 2, rgb([210, 176, 140])); if (i % 3 === 0) P.rect(wx + 2, 19, 4, 6, rgb([112, 136, 150])); }
  for (let i = 0; i < 260; i++) P.rect(r() * 232, r() * 44, 2 + r() * 3, 2, r() < 0.6 ? rgb([96, 52, 42]) : rgb([182, 110, 70]));
  for (let i = 0; i < 16; i++) P.rect(6 + i * 14, -2, 8, 2, rgb([212, 164, 128]));
  for (const wx of [22, 48, 186, 214]) { x.fillStyle = rgb([50, 38, 52]); x.beginPath(); x.arc(wx, 48, 10, 0, 7); x.fill(); P.rect(wx - 3, 45, 6, 6, rgb([140, 96, 78])); }
  x.restore();
  for (let i = 0; i < 26; i++) { const px = 10 + r() * 300, s = 5 + r() * 14, y = 84 + r() * 8; P.rect(px, y, s * 1.6, s * 0.6, rgb([92, 68, 72])); P.rect(px, y, s * 1.2, 2, rgb([164, 122, 100])); }
  for (let i = 0; i < 90; i++) { const px = 4 + r() * 312, y = 88 + r() * 10; P.rect(px, y, 4 + r() * 12, 2, r() < 0.5 ? rgb([196, 214, 208]) : rgb([118, 156, 162])); }
  x.restore();
  return P.c;
}
export function tatters(W, H, frame) {
  const P = sheet(W, H), r = seeded(347), sway = frame * Math.PI * 2 / 3;
  const CL = [[168, 82, 70], [176, 142, 88], [122, 124, 138], [150, 96, 80]];
  for (let i = 0; i < 7; i++) {
    const x0 = 10 + Math.floor((i + r() * 0.6) * (W - 30) / 7), len = Math.floor(H * (0.35 + r() * 0.6));
    if (i % 3 === 2) { let px = x0; for (let j = 0; j < len; j++) { px = x0 + Math.sin(sway + j * 0.11 + i) * j * 0.16 + j * 0.3; P.rect(px, j, 2, 1, '#352a38'); } P.rect(px - 1, len, 4, 3, '#b08060'); continue; }
    const wd = 6 + Math.floor(r() * 9), c = CL[i % 4];
    for (let j = 0; j < len; j++) {
      const dx = Math.round(j * 0.42 + Math.sin(sway + j * 0.16 + i * 2) * Math.min(6, j * 0.22)), ww = Math.max(2, Math.round(wd * (1 - j / len * 0.6) - (hash(j >> 1, i) * 3)));
      P.rect(x0 + dx, j, ww, 1, rgb(c, Math.sin(sway + j * 0.2 + i * 2) > 0 ? 1.12 : 0.84)); P.rect(x0 + dx, j, 2, 1, rgb(c, 1.34));
    }
  }
  return P.c;
}
const SKY_SUN = { x: 392, y: 172 };
let skyPlates = null;
let canyonSun = null;
function softSun() {   // fine fixed dots across the limb, cached with the sky
  if (canyonSun) return canyonSun;
  const P = sheet(80, 80);
  for (let y = 0; y < 80; y += 2) for (let x = 0; x < 80; x += 2) {
    const d = Math.hypot(x + 1 - 40, y + 1 - 40), u = Math.max(0, Math.min(1, (d - 14) / 23));
    const a = Math.round((1 - u * u * (3 - 2 * u)) * 48) / 48;
    if (a > 0) P.rect(x, y, 2, 2, 'rgba(255,240,209,' + a + ')');
  }
  return (canyonSun = P.c);
}
function noise(x, y, px) {   // smooth value noise that repeats every px cells across
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a) => ((a % px) + px) % px;
  const a = hash(m(xi), yi), b = hash(m(xi + 1), yi), c = hash(m(xi), yi + 1), d = hash(m(xi + 1), yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function cloudPlate(cw, ch, seed, blobs, lit, body, belly) {   // wind-torn cloud: lumps smeared sideways, lit from the upper left
  const scale = 1.5, W = Math.round(cw * scale), H = Math.round(ch * scale);
  const P = sheet(W, H), img = P.x.createImageData(W, H), d = img.data, r = seeded(seed), L = [];
  for (let i = 0; i < blobs; i++) { const rx = 26 + r() * r() * 74, ry = ch * (0.1 + r() * 0.17); L.push({ x: (i + r() * 0.7) * cw / blobs, y: ry + 2 + r() * (ch - ry * 2 - 4), rx, ry }); }
  const dens = (x, y) => {
    let best = -1;
    for (const B of L) { let dx = x - B.x; dx -= Math.round(dx / cw) * cw; dx -= (y - B.y) * 1.5; const q = 1 - (dx / B.rx) ** 2 - ((y - B.y) / B.ry) ** 2; if (q > best) best = q; }
    return best + (noise((x - y * 1.6) / 16, y / 4, cw / 16) - 0.5) * 1.35 + (noise(x / 5, y / 3, cw / 5) - 0.5) * 0.55 - 0.12;
  };
  const under = belly.map((v, i) => Math.round(v * [0.86, 0.85, 0.92][i])), soft = body.map((v, i) => Math.round((v + belly[i]) / 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x / scale, py = y / scale, q = dens(px, py) + (hash(x, y + seed) - 0.5) * 0.08;
    if (q <= 0 || (q < 0.07 && hash(x + seed, y) < 0.35)) continue;
    const c = dens(px - 0.7, py - 1.2) <= 0.02 ? lit : dens(px + 0.5, py + 1.2) <= 0.02 ? under : dens(px + 0.5, py + 4) <= 0.02 ? belly : dens(px + 0.5, py + 7) <= 0.02 && hash(x, y + seed) > 0.5 ? soft : body, i = (y * W + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  dropCrumbs(d, W, H, 80);   // the loose specks round a cloud read as noise, not as cloud
  P.x.putImageData(img, 0, 0);
  return P.c;
}
function dropCrumbs(d, w, h, min) {   // clear every painted island smaller than `min` pixels (the picture repeats sideways)
  const seen = new Uint8Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !d[start * 4 + 3]) continue;
    const isle = [start]; seen[start] = 1;
    for (let n = 0; n < isle.length; n++) {
      const px = isle[n] % w, py = (isle[n] / w) | 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const y = py + oy, at = y * w + ((px + ox + w) % w);
        if (y >= 0 && y < h && !seen[at] && d[at * 4 + 3]) { seen[at] = 1; isle.push(at); }
      }
    }
    if (isle.length < min) for (const at of isle) d[at * 4 + 3] = 0;
  }
}
function farMesas(W, H, seed, body, lit, line, lo, shade) {   // one pale range of table mountains far away
  const P = sheet(W, H), r = seeded(seed), rf = seeded(seed + 5), tops = new Int16Array(W).fill(H);
  for (let x = 0; x < W;) {
    const gap = r() < 0.3, w = Math.round(gap ? 30 + r() * 120 : 22 + r() * r() * 260), h = Math.round(gap ? H * (lo + r() * 0.12) : H * (0.45 + r() * 0.55));
    const sl = 4 + r() * 22, sr = 4 + r() * 30;
    for (let i = 0; i < w && x + i < W; i++) {
      const cut = i < sl ? (1 - i / sl) * h * 0.4 : w - i < sr ? (1 - (w - i) / sr) * h * 0.45 : 0, y = Math.round((H - h + cut + (hash((x + i) >> 3, seed) - 0.5) * 4) / 2) * 2;
      P.rect(x + i, y, 1, H - y, body); P.rect(x + i, y, 1, 2, lit); tops[x + i] = y;
      if (i < sl) P.rect(x + i, y + 2, 1, 6, lit);
      for (const f of [0.34, 0.62]) if (H - h * (1 - f) > y + 4 && hash((x + i) >> 4, f * 100) > 0.3) P.rect(x + i, H - h * (1 - f) + 2 * Math.round(2 * hash((x + i) >> 5, seed + 3)), 1, 2, line);
    }
    x += w;
  }
  for (let x = 6; x < W - 8; x += 10 + Math.floor(rf() * 22)) {
    const y0 = tops[x] + 3, wide = 3 + Math.floor(rf() * 8), len = Math.round((H - y0) * (0.45 + rf() * 0.55));
    for (let i = 0; i < wide; i++) { const y = Math.max(y0, tops[x + i] + 3); if (y0 + len > y) P.rect(x + i, y, 1, y0 + len - y, shade); }
    if (tops[x - 1] < H - 6 && y0 + len * 0.7 > tops[x - 1] + 3) P.rect(x - 1, Math.max(y0, tops[x - 1] + 3), 1, Math.round(len * 0.7), lit);
  }
  for (let x = 0, pile = 0; x < W; x++) {
    pile = Math.max(pile - 0.55, tops[x] < H * 0.7 ? (H - tops[x]) * 0.3 : 0);
    let back = 0; for (let k = 1; k < 26 && x + k < W; k++) if (tops[x + k] < H * 0.7) back = Math.max(back, (H - tops[x + k]) * 0.3 - k * 0.55);
    const th = Math.round(Math.max(pile, back) + 2 * hash(x >> 2, seed + 9));
    if (th > 2) { P.rect(x, H - th, 1, th, body); P.rect(x, H - th, 1, 2, hash(x >> 3, seed + 11) > 0.45 ? lit : shade); if (hash(x >> 1, seed + 13) > 0.7) P.rect(x, H - th + 4, 1, 2, shade); }
  }
  return P.c;
}
export function canyonSky(x, W, hz, off, t, noSun) {
  if (!skyPlates) skyPlates = {
    high: cloudPlate(640, 46, 401, 9, [222, 206, 204], [168, 160, 186], [130, 132, 170]),
    low: cloudPlate(640, 56, 419, 6, [255, 230, 196], [188, 162, 170], [120, 110, 144]),
    far: farMesas(2048, 76, 431, '#a99db4', '#cdb8b4', '#b4a6b8', 0.14, '#9a8fab'),
    near: farMesas(2048, 54, 447, '#94859f', '#d0a994', '#a3909f', 0.1, '#83748f'),
  };
  const g = x.createLinearGradient(0, 0, 0, hz);
  [[0, '#405486'], [0.4, '#6c81a9'], [0.68, '#a9a2b0'], [0.84, '#d8b7a2'], [1, '#c9aaa6']].forEach(([p, c]) => g.addColorStop(p, c));
  x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
  x.fillStyle = '#bda3a8'; x.fillRect(0, hz + 2, W, 720 - hz);
  const { x: sx, y: sy } = SKY_SUN;
  const tile = (c, o, y, k) => { const w = c.width * k; for (let px = -(((-o % w) + w) % w); px < W; px += w) x.drawImage(c, Math.round(px), y, w, c.height * k); };
  if (!noSun) {
    const halo = x.createRadialGradient(sx, sy, 10, sx, sy, 300);
    halo.addColorStop(0, 'rgba(255,236,200,0.95)'); halo.addColorStop(0.2, 'rgba(255,208,158,0.5)'); halo.addColorStop(1, 'rgba(255,200,150,0)');
    x.fillStyle = halo; x.fillRect(sx - 310, sy - 310, 620, 620);
    x.drawImage(softSun(), sx - 40, sy - 40);
  }
  tile(skyPlates.high, off * 0.05 + t * 3, 4, 2);
  tile(skyPlates.far, off * 0.09, hz - 74, 1);
  tile(skyPlates.low, off * 0.1 + t * 8 - 260, Math.round(hz * 0.2), 2);
  if (!noSun) {   // shafts of light breaking through the torn cloud
    x.save(); x.globalCompositeOperation = 'screen';
    for (const [slope, wide, a] of [[0.42, 34, 0.13], [0.92, 58, 0.1], [1.7, 40, 0.085]]) {
      x.fillStyle = 'rgba(255,214,160,' + a + ')';
      for (let y = sy + 24; y < hz + 2; y += 4) { const u = (y - sy) / (hz - sy), w = 8 + wide * u * 1.6; x.fillRect(Math.round((sx + (y - sy) * slope - w / 2) / 4) * 4, y, Math.round(w / 4) * 4, 4); }
    }
    x.restore();
  }
  tile(skyPlates.near, off * 0.17 - 700, hz - 40, 1);
}
