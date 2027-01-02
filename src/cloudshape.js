const hash = (i, j, s) => { let n = (i * 374761393 + j * 668265263 + s * 982451653) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t);
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
}

const SHAPES = {
  bank: { base: 0.86, wob: 0.34, lobes: [[0.5, 0.8, 0.48, 0.17], [0.25, 0.55, 0.12, 0.42], [0.36, 0.64, 0.11, 0.27], [0.57, 0.62, 0.08, 0.23], [0.7, 0.75, 0.14, 0.15], [0.13, 0.73, 0.09, 0.17]] },
  tower: { base: 0.9, heads: [[0.47, 0.37, 0.31], [0.66, 0.31, 0.19], [0.24, 0.61, 0.23], [0.78, 0.55, 0.22], [0.11, 0.78, 0.13], [0.9, 0.77, 0.13], [0.23, 0.77, 0.17], [0.39, 0.72, 0.23], [0.6, 0.74, 0.22], [0.76, 0.76, 0.18]] },
  crest: { base: 0.9, wob: 0.34, lobes: [[0.44, 0.82, 0.43, 0.13], [0.27, 0.69, 0.2, 0.19], [0.44, 0.54, 0.23, 0.24], [0.56, 0.33, 0.21, 0.23], [0.67, 0.18, 0.17, 0.16], [0.8, 0.15, 0.14, 0.08], [0.66, 0.69, 0.18, 0.15], [0.66, 0.46, 0.15, 0.13]] },
  hump: { base: 0.86, wob: 0.34, lobes: [[0.5, 0.78, 0.48, 0.17], [0.31, 0.52, 0.16, 0.38], [0.73, 0.65, 0.13, 0.24], [0.17, 0.7, 0.1, 0.2]] },
  flat: { base: 0.82, wob: 0.5, lobes: [[0.5, 0.66, 0.49, 0.24], [0.36, 0.5, 0.2, 0.36], [0.71, 0.62, 0.17, 0.24]] },
  puff: { base: 0.84, wob: 0.34, lobes: [[0.5, 0.68, 0.48, 0.28], [0.38, 0.48, 0.24, 0.44]] },
  wisp: { base: 0.86, wob: 0.62, lobes: [[0.34, 0.6, 0.33, 0.34], [0.62, 0.66, 0.3, 0.2], [0.86, 0.56, 0.13, 0.14]] },
  torn: { base: null, wob: 1.3, lobes: [[0.2, 0.62, 0.18, 0.32], [0.43, 0.46, 0.15, 0.28], [0.66, 0.58, 0.11, 0.2], [0.85, 0.32, 0.11, 0.17], [0.56, 0.84, 0.07, 0.11]] },
  streak: null,
};
export const CLOUD_TYPES = Object.keys(SHAPES).filter((k) => k !== 'crest');

export function cloudShape(type, w, h, seed, lx = -0.75, ly = -0.65, faces = false) {
  const mask = new Uint8Array(w * h), own = new Int8Array(w * h).fill(-1), S = SHAPES[type];
  const len = Math.hypot(lx, ly) || 1; lx /= len; ly /= len;
  if (S && S.heads) return heads(S, w, h, seed, lx, ly);
  if (!S) {   // thin torn strands, slanting, each its own length
    for (let k = 0; k < 3; k++) {
      const from = hash(k, 1, seed) * 0.34, to = 0.62 + hash(k, 2, seed) * 0.38, y0 = h * (0.24 + k * 0.24), slope = (hash(k, 3, seed) - 0.5) * h * 0.4;
      for (let x = Math.floor(w * from); x < w * to; x++) {
        const u = (x / w - from) / (to - from), mid = y0 + slope * (u - 0.5) + Math.sin(u * 4 + k * 2) * h * 0.06, th = Math.max(0.5, h * 0.13 * Math.sin(u * Math.PI));
        for (let y = Math.max(0, Math.floor(mid - th)); y <= Math.min(h - 1, Math.ceil(mid + th)); y++) {
          if (Math.abs(y + 0.5 - mid) <= th && noise(x / 11, y / 1.6, seed + k) > 0.24) mask[y * w + x] = 1;
        }
      }
    }
  } else {
    const lobes = S.lobes.map(([cx, cy, rx, ry]) => [cx * w, cy * h, rx * w, ry * h]).sort((a, b) => a[1] - b[1]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (S.base !== null && y > S.base * h + (noise(x / 13, 3, seed + 7) - 0.5) * 2.4) continue;
      const wob = ((noise(x / 9, y / 6, seed) - 0.5) + (noise(x / 4, y / 3, seed + 1) - 0.5) * 0.55) * S.wob;
      for (let i = 0; i < lobes.length; i++) {
        const [cx, cy, rx, ry] = lobes[i], dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy < 1 + wob) { mask[y * w + x] = 1; own[y * w + x] = i; }
      }
    }
    dropSpecks(mask, w, h, 7);
  }
  fillHoles(mask, w, h);
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : 0);
  const tone = new Uint8Array(w * h);
  const k1 = Math.max(2, Math.min(9, h * 0.12)), k2 = Math.max(2, Math.min(15, h * 0.22));
  const lobes = S ? S.lobes.map(([cx, cy, rx, ry]) => [cx * w, cy * h, rx * w, ry * h]).sort((a, b) => a[1] - b[1]) : [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (!mask[p]) continue;
    const wx = (noise(x / 7, y / 5, seed + 3) - 0.5) * 5, wy = (noise(x / 7, y / 5, seed + 4) - 0.5) * 3;
    const sunk = !at(Math.round(x - lx * k2 + wx), Math.round(y - ly * k2 + wy));
    let t = !at(Math.round(x + lx * k1 + wx * 0.5), Math.round(y + ly * k1 + wy * 0.5)) ? 3 : sunk ? 1 : 2;
    if (own[p] >= 0) {   // the big lobes keep one broad lit face and one broad shaded face, so the inside is not flat
      const [cx, cy, rx, ry] = lobes[own[p]], dx = (x + wx - cx) / rx, dy = (y + wy - cy) / ry, q = dx * dx + dy * dy, side = dx * lx + dy * ly;
      if (ry > h * 0.2 && q > 0.3) { if (faces && side > 0.55) t = 3; else if (side < -0.6 && t === 2) t = 1; }
    }
    tone[p] = t;
  }
  return { w, h, tone };
}

function heads(S, w, h, seed, lx, ly) {
  const H = S.heads.map(([cx, cy, r]) => [cx * w, cy * h, r * h]).sort((a, b) => a[1] - b[1]);   // lower heads stand in front
  ly = Math.min(ly, -0.35); const len = Math.hypot(lx, ly); lx /= len; ly /= len;
  const mask = new Uint8Array(w * h), front = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y > S.base * h) continue;
    const rag = (noise(x / 5, y / 5, seed) - 0.5) * 2.2;
    for (let i = 0; i < H.length; i++) if (Math.hypot(x + 0.5 - H[i][0], y + 0.5 - H[i][1]) < H[i][2] + rag) { mask[y * w + x] = 1; front[y * w + x] = i; }
  }
  fillHoles(mask, w, h);
  const tone = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (!mask[p]) continue;
    let t = 2;
    if (front[p] >= 0) {
      const [cx, cy, r] = H[front[p]], far = (k) => Math.hypot(x + 0.5 - cx - lx * r * k, y + 0.5 - cy - ly * r * k) > r;
      if (y + 0.5 - cy < -0.3 * r && far(-0.22)) t = 3; else if (far(0.42)) t = 1;   // lit on the crown only: long lit arcs inside read as stacked balls
    }
    const floor = h * (0.74 + 0.05 * Math.sin(x / w * 17 + seed) - 0.1 * (lx < 0 ? x / w - 0.5 : 0.5 - x / w));   // deeper away from the light
    if (y > floor) t = 1;
    tone[p] = t;
  }
  return { w, h, tone };
}

function fillHoles(m, w, h) {
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || m[s]) continue;
    const gap = [s]; seen[s] = 1; let open = false;
    for (let n = 0; n < gap.length; n++) {
      const x = gap[n] % w, y = (gap[n] / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) open = true;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + ox, b = y + oy, q = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && !m[q] && !seen[q]) { seen[q] = 1; gap.push(q); }
      }
    }
    if (!open) for (const q of gap) m[q] = 1;
  }
}

export function paintCloud(c, type, w, h, seed, x, foot, tones, lx, ly) {
  const P = cloudShape(type, w, h, seed, lx, ly, true);
  for (let p = 0; p < P.tone.length; p++) {
    if (!P.tone[p]) continue;
    c.fillStyle = tones[P.tone[p] - 1];
    c.fillRect(x + (p % w) * 2, foot - h * 2 + Math.floor(p / w) * 2, 2, 2);
  }
}

function dropSpecks(m, w, h, min) {   // loose dots round a cloud read as noise, not as cloud
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !m[s]) continue;
    const isle = [s]; seen[s] = 1;
    for (let n = 0; n < isle.length; n++) {
      const x = isle[n] % w, y = (isle[n] / w) | 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + ox, b = y + oy, q = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && m[q] && !seen[q]) { seen[q] = 1; isle.push(q); }
      }
    }
    if (isle.length < min) for (const q of isle) m[q] = 0;
  }
}
