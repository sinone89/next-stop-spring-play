const TONES = ['#8c2a1c', '#d4421b', '#f36f1e', '#ffad30', '#ffdc5e', '#fff8dc', '#33221f', '#4a322b', '#6c574c', '#836d5f', '#5a1a16'];
const pack = (hex) => (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
const INK = [0].concat(TONES.map(pack));

let tex = null, texMax = 0;
function bake() {
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const oct = (x, y, cell) => {
    const n = 256 / cell, gx = x / cell, gy = y / cell, i = Math.floor(gx), j = Math.floor(gy);
    let fx = gx - i, fy = gy - j;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(i % n, j % n), b = hash((i + 1) % n, j % n), c = hash(i % n, (j + 1) % n), d = hash((i + 1) % n, (j + 1) % n);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  tex = new Float32Array(65536);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) tex[y << 8 | x] = oct(x, y, 16) * 0.68 + oct(x, y, 8) * 0.32 - 0.5;
  for (let i = 0; i < 65536; i++) if (tex[i] > texMax) texMax = tex[i];
}

let pad = null, img = null, ink = null, tone = new Uint8Array(0), warm = new Float32Array(0);
let lut = Array.from({ length: 4 }, () => new Float32Array(0));
let lo = new Int32Array(0), hi = new Int32Array(0);   // per row: from which dot to which dot the balls reach
let K = 2;   // dots per screen unit: 2, or 1 when the screen itself is drawn at one (a finer picture could not be seen there)

function fill(buf, w, h, x0, y0, pts, k) {
  const rows = new Map();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ax = (a[0] - x0) * K, ay = (a[1] - y0) * K, bx = (b[0] - x0) * K, by = (b[1] - y0) * K;
    if (ay === by) continue;
    const top = Math.min(ay, by), bot = Math.max(ay, by);
    for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= Math.min(h - 1, Math.ceil(bot - 0.5) - 1); y++) {
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(ax + (bx - ax) * ((y + 0.5 - ay) / (by - ay)));
    }
  }
  rows.forEach((xs, y) => {
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.round(xs[i])), e = Math.min(w, Math.round(xs[i + 1])); x < e; x++) {
      const p = y * w + x;
      if (k) { if (buf[p] < k) buf[p] = k; }
      else if (buf[p] > 2 && buf[p] < 6) buf[p]--;
    }
  });
}

function drop(x, y, dx, dy, r, len) {
  const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, pts = [[x + ux * len, y + uy * len]];
  const base = Math.atan2(uy, ux);
  for (let i = 0; i <= 8; i++) { const a = base + Math.PI * (0.42 + 1.16 * i / 8); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return pts;
}

function curl(x, y, r, from) {
  const outer = [], inner = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10, a = from - f * 2.5, at = r * (0.68 - 0.42 * f * f), half = 0.2 + r * 0.17 * (1 - f) * Math.min(1, 0.35 + f * 3);
    outer.push([x + Math.cos(a) * (at + half), y + Math.sin(a) * (at + half)]);
    inner.push([x + Math.cos(a) * (at - half), y + Math.sin(a) * (at - half)]);
  }
  return outer.concat(inner.reverse());
}

function smokePuff(w, h, x0, y0, f, floor, clock) {
  const G = 2 / K, bx = (f[0] - x0) * K, by = (f[1] - y0) * K, r = f[2] * K, rr = r * r, far = r * 1.2, age = f[3], seed = f[4] | 0;
  const top = Math.max(0, Math.floor(by - far)), bot = Math.min(h, Math.ceil(by + far), Math.ceil((floor - y0) * K));
  const left = Math.max(0, Math.floor(bx - far)), right = Math.min(w, Math.ceil(bx + far));
  for (let j = top; j < bot; j++) {
    const ly = j + 0.5 - by, row = ((ly * G * 1.7 + seed * 37 + 4096) & 255) << 8, row2 = ((ly * G * 2.6 + seed * 53 + 4096) & 255) << 8;
    for (let i = left, p = j * w + left; i < right; i++, p++) {
      if (tone[p]) continue;
      const lx = i + 0.5 - bx;
      const val = 1 - (lx * lx + ly * ly) / rr + tex[row | ((lx * G * 1.3 + seed * 91 + 4096) & 255)] * (0.55 + age * 1.1) - age * age * 0.85;
      if (val <= 0) continue;
      const shade = tex[row2 | ((lx * G * 1.5 + clock * 24 + 4096) & 255)] - ly / r * 0.2;
      let k = age < 0.42 ? 7 : age < 0.72 ? 8 : 9;
      if (shade > 0.13) k++;
      if (age < 0.26 && ly > r * 0.25 && val < 0.55) k = 11;
      tone[p] = k;
    }
  }
}

export function warmStream() { if (!tex) bake(); }   // before the first jet, not during it
export function drawStream(ctx, S) {
  warmStream();
  K = S.coarse || Math.abs(ctx.getTransform().a) < 1.5 ? 1 : 2;
  const m = S.m, c = S.c, E = S.e, clock = S.clock, noise = S.noise, vnoise = S.vnoise, fade = S.fade;
  const L = Math.max(24, Math.hypot(E.x - m.x, E.y - m.y)), ex = (E.x - m.x) / L, ey = (E.y - m.y) / L;
  const bend = -(c.x - m.x) * ey + (c.y - m.y) * ex;   // how far the middle of the jet sags off the straight line
  const grow = Math.max(0.05, Math.min(1, S.grow)), len = L * grow;
  const cut = fade < 1 ? (1 - fade) * len * 0.9 : 0;   // letting go: the jet leaves the nozzle and flies off
  const floor = E.ground ? E.y + 14 : 1e9;   // where it hits, the fire rounds off instead of going under
  const wide = (u) => 3.6 + 24 * Math.pow(Math.min(1, Math.max(0, u)), 1.1);
  const at = (s) => {   // point on the jet, s screen units from the nozzle
    const u = Math.min(1, s / L), t = 2 * u * (1 - u) * bend;
    return { x: m.x + ex * s - ey * t, y: m.y + ey * s + ex * t };
  };

  const balls = [];
  const R = 32 * (0.4 + 0.6 * grow) * (0.7 + 0.3 * fade);
  const tip = at(len), back = at(Math.max(0, len - 8)), tl = Math.hypot(tip.x - back.x, tip.y - back.y) || 1;
  const dx = (tip.x - back.x) / tl, dy = (tip.y - back.y) / tl;
  const hx = tip.x - dx * R * 0.4, hy = Math.min(tip.y - dy * R * 0.4, floor - R * 0.62);
  balls.push([hx, hy, R * 0.9, null]);
  for (let k = 0; k < 5; k++) {   // rolling up over the front of the head and back
    const ph = (k / 5 + clock * 1.7) % 1, a = -0.8 + ph * 3.7, far = R * (0.56 + 0.16 * noise(k, 21));
    const x = hx + dx * Math.cos(a) * far, y = hy + dy * Math.cos(a) * far - Math.sin(a) * far;
    balls.push([x, y, R * (0.4 + 0.26 * Math.sin(Math.PI * ph)), -0.1 - ph * 1.6]);
  }
  for (let k = 0; k < 6; k++) {   // billows that swell as they are carried forward, mostly along the top
    const ph = (k / 6 + clock * 1.5) % 1, u = 0.3 + 0.62 * ph;
    if (u > grow * 0.96 || u * L < cut) continue;
    const p = at(u * L), side = k % 3 === 2 ? 0.55 : -1, out = wide(u) * (0.28 + 0.3 * noise(k, 22));
    const x = p.x - ey * side * out, y = p.y + ex * side * out - ph * 5;
    balls.push([x, y, wide(u) * (0.66 + 0.24 * noise(k, 23)), side < 0 && u > 0.42 ? -0.4 - ph * 1.2 : null]);
  }
  const smoke = [];
  if (S.grow > 0.55) for (let k = 0; k < 5; k++) {   // balls that break off the front, shrink, and go out as a wisp of black smoke
    const turn = clock * (2 + noise(k, 24) * 0.9) + noise(k, 25), ph = turn % 1, side = [0.75, -0.1, 0.45, 1.05, -0.45][k];
    const go = R * (0.75 + ph * 1.05), rise = R * (side + ph * ph * 0.9);
    const x = hx + dx * go, y = hy + dy * go - rise, r = R * (0.3 + 0.1 * noise(k, 26)) * (1 - ph * 0.8);
    if (ph > 0.55) smoke.push([x + (ph - 0.55) * 10, y - (ph - 0.55) * 22, R * (0.2 + 0.2 * (ph - 0.55)), 0.38 + (ph - 0.55) * 1.3, k + (turn | 0) * 7]);
    else if (r > 2.4 && y + r < floor) balls.push([x, y, r, null]);
  }
  if (S.grow >= 0.7) for (let k = 0; k < 9; k++) {   // smoke rolling off the top of the head, swept back and coming apart as it climbs
    const turn = clock * 1.3 + k / 9, ph = turn % 1;
    const x = hx - R * 0.15 + (noise(k, 14) - 0.5) * R * (0.6 + ph * 0.7) + ph * 16 + Math.min(S.drift || 0, 260) * ph * ph * 0.3;
    smoke.push([x, hy - R * 0.8 - ph * 50 + (noise(k, 12) - 0.5) * 8, 10 + ph * 11, ph, k * 11 + (turn | 0)]);
  }
  smoke.sort((p, q) => p[3] - q[3]);
  if (E.ground && S.grow >= 1) for (let k = 0; k < 3; k++) {   // fire spreading along the spot it hits
    const x = hx + (k - 1.2) * R * 0.85 + (vnoise(clock * 7 + k, k + 3) - 0.5) * 9;
    balls.push([x, floor - R * 0.5, R * (0.34 + 0.2 * vnoise(clock * 9 + k * 3.7, k)), null]);
  }
  for (let k = 0; k < balls.length; k++) balls[k][2] *= 0.9 + 0.2 * vnoise(clock * 8 + k * 3.3, k);

  const shapes = [];
  for (let k = 0; k < 9; k++) {
    const ph = (noise(k, 9) + clock * (1.5 + noise(k, 4))) % 1, u = 0.2 + ((noise(k, 2) + ph * 0.3) % 0.68);
    if (u > grow || ph > 0.84 || u * L < cut) continue;
    const p = at(u * L), side = k % 3 ? -1 : 1, out = wide(u) * (0.95 + ph * 0.8);
    const x = p.x - ey * side * out + ex * ph * 16, y = p.y + ex * side * out - ph * ph * 34;
    const r = (1.6 + 3.6 * u) * (1 - ph * 0.6), ax = ex * 0.6, ay = ey * 0.6 - 0.75;
    shapes.push([1, drop(x, y, ax, ay, r + 0.8, r * 2.6 + 2)], [3, drop(x, y, ax, ay, r, r * 2.1)]);
    if (ph < 0.46) shapes.push([4, drop(x, y, ax, ay, r * 0.5, r * 1.1)]);
  }
  if (!cut) {
    const rx = m.x + ex * 3, ry = m.y + ey * 3;
    shapes.push([5, drop(rx, ry, ex, ey, 3.8, 11)], [6, drop(rx, ry, ex, ey, 2.6, 7)]);
  }

  const reach = len + R * 2 + 10, margin = wide(1) * 2 + Math.abs(bend) + R * 1.4;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const take = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  take(m.x - 8, m.y - 8); take(m.x + 8, m.y + 8);
  for (let k = 0; k <= 4; k++) { const u = grow * k / 4, p = at(u * L), o = wide(u) * 1.5; take(p.x - o, p.y - o); take(p.x + o, p.y + o); }
  for (const b of balls) { take(b[0] - b[2] * 1.3, b[1] - b[2] * 1.3); take(b[0] + b[2] * 1.3, b[1] + b[2] * 1.3); }
  for (const s of shapes) for (const p of s[1]) take(p[0], p[1]);
  for (const f of smoke) { take(f[0] - f[2] * 1.2, f[1] - f[2] * 1.2); take(f[0] + f[2] * 1.2, f[1] + f[2] * 1.2); }
  x0 =Math.floor(Math.max(-64, x0)); y0 = Math.floor(Math.max(-64, y0)); x1 = Math.ceil(Math.min(S.W + 64, x1)); y1 = Math.ceil(Math.min(S.H + 64, y1));
  const w = (x1 - x0) * K, h = (y1 - y0) * K, G = 2 / K;
  if (!(w > 0 && h > 0)) return;
  if (tone.length < w * h) { tone = new Uint8Array(Math.ceil(w * h * 1.25)); warm = new Float32Array(tone.length); }
  tone.fill(0, 0, w * h); warm.fill(0, 0, w * h);
  if (lo.length < h) { lo = new Int32Array(h + 64); hi = new Int32Array(h + 64); }
  lo.fill(w, 0, h); hi.fill(0, 0, h);

  const flow = clock * 260, drift = flow | 0;
  for (let k = 0; k < balls.length; k++) {
    const bx = (balls[k][0] - x0) * K, by = (balls[k][1] - y0) * K, r = balls[k][2] * K, far = r * 1.3, rr = r * r;
    const top = Math.max(0, Math.floor(by - far)), bot = Math.min(h, Math.ceil(by + far), Math.ceil((floor + 6 - y0) * K));
    for (let j = top; j < bot; j++) {
      const oy = j + 0.5 - by, row = (((j * G + y0 * 2) * 0.9 + k * 31) & 255) << 8;
      const low = Math.max(0, y0 + (j + 0.5) / K - floor + 14) / 13;
      const room = (1 + texMax * 0.8 - low / 0.84) * rr - oy * oy;   // past this no dot of the row can be warm
      if (room <= 0) continue;
      const half = Math.min(far, Math.sqrt(room)), i0 = Math.max(0, Math.floor(bx - half - 0.5)), end = Math.min(w, Math.ceil(bx + half + 0.5));
      if (i0 >= end) continue;
      if (i0 < lo[j]) lo[j] = i0;
      if (end > hi[j]) hi[j] = end;
      for (let i = i0, p = j * w + i0; i < end; i++, p++) {
        const ox = i + 0.5 - bx, heat = (1 - (ox * ox + oy * oy) / rr + tex[row | (((i * G + x0 * 2 - drift) * 0.9) & 255)] * 0.8) * 0.84 - low;
        if (heat <= 0) continue;
        const was = warm[p];
        warm[p] = was > heat ? was + heat * 0.2 : heat + was * 0.2;
      }
    }
  }

  const N = ((reach + 4) * 4 | 0) + 2;
  if (lut[0].length < N) lut = lut.map(() => new Float32Array(N + 256));
  const [U, B, Wp, Wn] = lut;
  for (let n = 0; n < N; n++) {
    const s = n / 4 - 4, u = s <= 0 ? 0 : s >= L ? 1 : s / L, W = wide(u), a = (s - flow) * 0.05;
    U[n] = u; B[n] = 2 * u * (1 - u) * bend;
    Wp[n] = W * (1 + 0.22 * u * (Math.abs(Math.sin(a + 1.9)) - 0.45));   // rolling bulges along both edges
    Wn[n] = W * (1 + 0.34 * u * (Math.abs(Math.sin(a)) - 0.4));
  }
  let most = 0;
  for (let n = 0; n < N; n++) { if (Wp[n] > most) most = Wp[n]; if (Wn[n] > most) most = Wn[n]; }
  const jetR = most * 1.75 + Math.abs(bend) * 0.5 + 1;   // the farthest a dot of the jet can be from its straight line
  const step = ex / K, slip = ey / K, stop = len - R * 0.6;   // s grows by step from one dot to the next along a row
  const torn = len - R * 1.6, span = R * 2;   // from here on the fire comes apart
  for (let j = 0; j < h; j++) {
    const yy = y0 + (j + 0.5) / K;
    if (yy > floor + 6) break;
    const oy = yy - m.y, low = Math.max(0, yy - floor + 14) / 13;
    let from = 0, to = w;
    if (Math.abs(ey) > 0.02) {
      const a = (oy * ex - jetR) / ey + m.x, b = (oy * ex + jetR) / ey + m.x;
      from = Math.max(0, Math.floor((Math.min(a, b) - x0) * K) - 1); to = Math.min(w, Math.ceil((Math.max(a, b) - x0) * K) + 1);
    } else if (Math.abs(oy * ex) > jetR + 0.02 * reach) to = 0;
    if (to <= from) { from = lo[j]; to = hi[j]; }
    else { if (lo[j] < from) from = lo[j]; if (hi[j] > to) to = hi[j]; }
    const ox = x0 + (from + 0.5) / K - m.x;
    let s = ox * ex + oy * ey - step, t0 = oy * ex - ox * ey + slip;
    for (let i = from, p = j * w + from; i < to; i++, p++) {
      s += step; t0 -= slip;
      if (s < -4 || s > reach) continue;
      const n = (s + 4) * 4 | 0, u = U[n];
      let t = t0 - B[n];
      const W = t < 0 ? Wn[n] : Wp[n], near = t < W * 1.75 && t > -W * 1.75, ball = warm[p];
      if (!near && !ball) continue;
      const n1 = tex[((t * 2.1 + 40 * u) & 255) << 8 | (((s - flow) * 0.55) & 255)], n2 = tex[((t * 1.5 + 97) & 255) << 8 | (((s - flow * 0.6) * 1.3) & 255)];
      t += n2 * W * 0.3 * u;
      let jet = 0;
      if (near) {
        let d = (t < 0 ? -t : t) / W;
        if (s < cut) d = Math.sqrt(t * t + (cut - s) * (cut - s) * 1.6) / W;   // a round end at the nozzle, or where it let go
        else if (s > stop) d = Math.sqrt(t * t + (s - stop) * (s - stop)) / W;
        jet = 1 - d - (n1 * 0.8 + n2 * 0.55) * (u < 0.6 ? 0.2 + 1.1 * u : 0.86) - low;
        if (jet < 0) jet = 0;
      }
      let heat = jet > ball ? jet + ball * 0.25 : ball + jet * 0.25;
      if (heat <= 0) continue;
      const side = t > W ? 1 : t < -W ? -1 : t / W, top = 1.06 - u * 0.2;
      const q = 1 - (heat > top ? top : heat) - side * 0.16 * u + n1 * 0.22 * u;
      const late = u > 0.7 ? u - 0.7 : 0;
      let k = q < 0.25 - u * 0.52 ? 6 : q < 0.46 - u * 0.36 ? 5 : q < 0.6 - late ? 4 : q < 0.8 - late * 0.6 ? 3 : q < 0.93 ? 2 : 1;
      if (k > 2 && k < 6 && u > 0.22) {
        const n3 = tex[((t * 2.4 + 150) & 255) << 8 | (((s - flow * 0.8) * 1.7 + t * 0.7) & 255)];
        if (n3 > 0.2) k--;
        else if (n3 < -0.24 && k < 5) k++;
      }
      if (k === 1 && s > 36 && tex[((t * 1.1 + 97) & 255) << 8 | (((s - flow) * 1.6) & 255)] > -0.02) k = 2;
      if (s > torn) {
        const g = Math.min(1, (s - torn) / span) * (side < 0 ? 1.25 : 0.85);
        const n4 = tex[((t * 1.4 + 31) & 255) << 8 | (((s - flow * 0.7) * 1.3) & 255)], d = n4 - (0.34 - 0.42 * g);
        if (d > 0.06) k = 0;
        else if (d > 0) k = 1;
        else if (d > -0.06 && k > 2) k = 2;
        if (k && side < 0.15 && g + n4 * 0.9 > 0.6) k = k > 4 ? 3 : k === 4 ? 2 : k === 3 ? 11 : k === 2 ? 8 : 7;
      }
      tone[p] = k;
    }
  }
  for (const b of balls) if (b[3] !== null && b[2] > 9) fill(tone, w, h, x0, y0, curl(b[0], b[1], b[2], b[3]), 0);
  for (const s of shapes) fill(tone, w, h, x0, y0, s[1], s[0]);
  for (const f of smoke) smokePuff(w, h, x0, y0, f, floor, clock);

  if (!pad) pad = document.createElement('canvas');
  if (pad.width < w || pad.height < h) { pad.width = Math.max(pad.width, w); pad.height = Math.max(pad.height, h); }
  const pc = pad.getContext('2d');
  if (!img || img.width < w || img.height < h) { img = pc.createImageData(pad.width, pad.height); ink = new Uint32Array(img.data.buffer); }
  for (let j = 0, p = 0; j < h; j++) for (let i = 0, q = j * img.width; i < w; i++, p++, q++) ink[q] = INK[tone[p]];
  pc.putImageData(img, 0, 0, 0, 0, w, h);
  ctx.save();
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.min(1, fade * 2.5);
  ctx.drawImage(pad, 0, 0, w, h, x0, y0, w / K, h / K);
  ctx.restore();
}
