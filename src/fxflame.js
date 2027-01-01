const TONES = ['#7a2118', '#bc351a', '#e85f1b', '#ff9826', '#ffcf46', '#ffee9a', '#fffbe9', '#4a342c', '#6a564b', '#8a7669'];
const ALPHA = [255, 255, 255, 255, 255, 255, 255, 120, 96, 66];
const pack = (hex, a) => (a << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
const INK = [0].concat(TONES.map((h, i) => pack(h, ALPHA[i])));

let tex = null;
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
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) tex[y << 8 | x] = oct(x, y, 16) * 0.6 + oct(x, y, 8) * 0.4 - 0.5;
}

let pad = null, img = null, ink = null;
let heat = new Float32Array(0), tone = new Uint8Array(0), lo = new Int32Array(0), hi = new Int32Array(0);
let K = 2;   // dots per screen unit
const wide = new Float32Array(129), mid = new Float32Array(129);   // per step along the jet: width and sag

export function warmStream() { if (!tex) bake(); }   // before the first jet, not during it
export function drawStream(ctx, S) {
  warmStream();
  K = S.coarse || Math.abs(ctx.getTransform().a) < 1.5 ? 1 : 2;
  const m = S.m, c = S.c, E = S.e, clock = S.clock, noise = S.noise, vnoise = S.vnoise, fade = S.fade;
  const L = Math.max(24, Math.hypot(E.x - m.x, E.y - m.y)), ex = (E.x - m.x) / L, ey = (E.y - m.y) / L;
  const bend = -(c.x - m.x) * ey + (c.y - m.y) * ex;   // how far the middle of the jet sags off the straight line
  const grow = Math.max(0.05, Math.min(1, S.grow));
  const cut = fade < 1 ? (1 - fade) * grow * 0.9 : 0;   // letting go: the fire leaves the nozzle and flies off
  const floor = E.ground ? E.y + 9 : 1e9;               // nothing goes under the ground it hits
  const ux = ex >= 0 ? ey : -ey, uy = ex >= 0 ? -ex : ex;   // "up" across the jet
  const spot = (u, v) => {   // point u (0..1) along the jet, v units to its upper side
    const t = 2 * u * (1 - u) * bend;
    return { x: m.x + ex * u * L - ey * t + ux * v, y: m.y + ey * u * L + ex * t + uy * v };
  };
  const heading = (u) => {   // direction of travel there
    const t = 2 * (1 - 2 * u) * bend, dx = ex * L - ey * t, dy = ey * L + ex * t, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  };

  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k <= 6; k++) {
    const p = spot(k / 6, 0), o = 16 + 40 * (k / 6);
    x0 = Math.min(x0, p.x - o); x1 = Math.max(x1, p.x + o); y0 = Math.min(y0, p.y - o - 46 * (k / 6)); y1 = Math.max(y1, p.y + o);
  }
  x0 = Math.floor(Math.max(-64, x0)); y0 = Math.floor(Math.max(-64, y0));
  x1 = Math.ceil(Math.min(S.W + 64, x1)); y1 = Math.ceil(Math.min(S.H + 64, y1, floor + 1));
  const w = (x1 - x0) * K, h = (y1 - y0) * K, G = 2 / K;
  if (!(w > 0 && h > 0)) return;
  if (heat.length < w * h) { heat = new Float32Array(Math.ceil(w * h * 1.25)); tone = new Uint8Array(heat.length); }
  if (lo.length < h) { lo = new Int32Array(h + 64); hi = new Int32Array(h + 64); }
  heat.fill(0, 0, w * h); tone.fill(0, 0, w * h); lo.fill(w, 0, h); hi.fill(0, 0, h);

  const lick = (x, y, dx, dy, r, len, hot) => {
    const hx = (x - x0) * K, hy = (y - y0) * K, R = r * K, len2 = len * K, tx = hx - dx * len2, ty = hy - dy * len2;
    const top = Math.max(0, Math.floor(Math.min(hy, ty) - R)), bot = Math.min(h, Math.ceil(Math.max(hy, ty) + R));
    const left = Math.max(0, Math.floor(Math.min(hx, tx) - R)), right = Math.min(w, Math.ceil(Math.max(hx, tx) + R));
    if (left >= right) return;
    for (let j = top; j < bot; j++) {
      const py = j + 0.5 - hy;
      if (left < lo[j]) lo[j] = left;
      if (right > hi[j]) hi[j] = right;
      for (let i = left, p = j * w + left; i < right; i++, p++) {
        const px = i + 0.5 - hx;
        let a = -(px * dx + py * dy);                  // how far back from the head
        a = a < 0 ? 0 : a > len2 ? len2 : a;
        const qx = px + dx * a, qy = py + dy * a, back = a / (len2 || 1), rr = R * (1 - 0.82 * back), d2 = qx * qx + qy * qy;
        if (d2 >= rr * rr) continue;
        const v = hot * (1 - 0.3 * back) * (1 - 0.55 * d2 / (rr * rr)), was = heat[p];
        heat[p] = v > was ? v + was * 0.16 : was + v * 0.16;
      }
    }
  };

  const flick = 0.9 + 0.2 * vnoise(clock * 13, 4);
  const sag = (-ux * ey + uy * ex) * bend;
  for (let k = 0; k <= 128; k++) {
    const u = k / 128;
    wide[k] = 3 + 31 * Math.pow(u, 1.1);
    mid[k] = 2 * u * (1 - u) * sag + 20 * u * u * u;   // the line of the jet; the far end turns upward
  }
  const s0 = clock * 330, fall = clock * 90;
  for (let j = 0; j < h; j++) {
    const oy = y0 + (j + 0.5) / K - m.y, row = j * w;
    for (let i = 0; i < w; i++) {
      const ox = x0 + (i + 0.5) / K - m.x, s = ox * ex + oy * ey, u = s / L;
      if (s < 0 || u < cut || u > grow + 0.1) continue;
      const n = Math.min(128, (u * 128 + 0.5) | 0), W = wide[n];
      let t = ox * ux + oy * uy - mid[n];
      if (t > W * 4 + 4 || t < -W * 2.7 - 30 * u) continue;
      const a = tex[((t * 2.6 - fall) & 255) << 8 | (((s - s0) * 0.9) & 255)], b = tex[((t * 1.4 + 90) & 255) << 8 | (((s - s0 * 0.6) * 1.7) & 255)];
      t += b * 26 * u;
      const d = Math.abs(t) / (W * (t > 0 && a > 0 ? 1 + a * 2.4 * u : 1));
      let v = 1.38 - d * 0.95 - 0.55 * u + (a + b * 0.6) * (0.3 + 1.5 * u) - Math.max(0, u - 0.84) * 2.2;
      const over = u - (grow - 0.14 + a * 0.22 + b * 0.18);
      if (over > 0) v -= over * 7;
      v *= flick;
      if (v <= 0) continue;
      heat[row + i] = v; if (i < lo[j]) lo[j] = i; if (i + 1 > hi[j]) hi[j] = i + 1;
    }
  }
  if (!cut) {   // the thin white-hot core at the nozzle, its length never the same twice
    const reach = Math.min(grow, 0.24 + 0.14 * vnoise(clock * 17, 1));
    for (let k = 0; k < 5; k++) {
      const u = reach * (k + 1) / 5, p = spot(u, Math.sin(clock * 31 + k * 2.1) * 1.1 * k / 4), d = heading(u);
      lick(p.x, p.y, d.x, d.y, 2.1 + k * 0.45, reach * L / 4.2, 1.42 - k * 0.14);
    }
  }
  if (E.ground && grow >= 1 && !cut) for (let k = 0; k < 11; k++) {   // where it lands, fire licks up and runs along the ground
    const turn = clock * (2.3 + noise(k, 31)) + noise(k, 32), ph = turn - Math.floor(turn), n = (Math.floor(turn) % 53) + k * 5;
    const x = E.x + (noise(n, 33) - 0.55) * 62 + ph * 7, y = floor - 5 - ph * (8 + 19 * noise(n, 34));
    const r = (5.6 - 4 * ph) * (0.7 + 0.5 * noise(n, 35));
    lick(x, y, (noise(n, 36) - 0.5) * 0.7, -1, r, r * 2.6, (0.98 - 0.7 * ph) * flick);
  }

  const flow = (clock * 300) | 0, rise = (clock * 130) | 0, far = 1 / L;
  for (let j = 0; j < h; j++) {
    const a = lo[j], b = hi[j];
    if (b <= a) continue;
    const yy = y0 + (j + 0.5) / K, row = ((((yy * 2.1) | 0) + rise) & 255) << 8;
    for (let i = a, p = j * w + a; i < b; i++, p++) {
      let v = heat[p];
      if (!v) continue;
      const xx = x0 + (i + 0.5) / K;
      let u = ((xx - m.x) * ex + (yy - m.y) * ey) * far;
      u = u < 0 ? 0 : u > 1.1 ? 1.1 : u;
      v += tex[row | (((xx * 1.7 - flow) | 0) & 255)] * (0.14 + 0.92 * u);
      if (v <= 0.13) continue;
      tone[p] = v > 1.24 ? 7 : v > 1.04 ? 6 : v > 0.83 ? 5 : v > 0.62 ? 4 : v > 0.43 ? 3 : v > 0.27 ? 2 : 1;
    }
  }

  if (grow > 0.6) for (let k = 0; k < 7; k++) {
    const turn = clock * (1.15 + 0.3 * noise(k, 41)) + k / 7, ph = turn - Math.floor(turn), n = (Math.floor(turn) % 47) + k * 9;
    const p = spot(Math.min(grow, 0.68 + 0.3 * noise(n, 42)), (noise(n, 43) - 0.35) * 22);
    const x = p.x + ph * 12 + Math.min(S.drift || 0, 260) * ph * ph * 0.14, y = p.y - 14 - ph * (34 + 20 * noise(n, 44));
    const r = (6 + 9 * ph) * K, bx = (x - x0) * K, by = (y - y0) * K, tint = ph < 0.3 ? 8 : ph < 0.65 ? 9 : 10;
    const top = Math.max(0, Math.floor(by - r)), bot = Math.min(h, Math.ceil(by + r)), left = Math.max(0, Math.floor(bx - r)), right = Math.min(w, Math.ceil(bx + r));
    for (let j = top; j < bot; j++) {
      const oy = j + 0.5 - by, row = ((((oy * G * 2.4) | 0) + n * 37) & 255) << 8;
      for (let i = left, p2 = j * w + left; i < right; i++, p2++) {
        if (tone[p2]) continue;
        const ox = i + 0.5 - bx;
        if (1 - (ox * ox + oy * oy) / (r * r) + tex[row | (((ox * G * 2.2 + n * 61) | 0) & 255)] * 1.7 - ph * 0.55 > 0.2) tone[p2] = tint;
      }
    }
  }

  for (let k = 0; k < 22; k++) {
    const turn = clock * (1.05 + 0.75 * noise(k, 51)) + noise(k, 52), ph = turn - Math.floor(turn), n = (Math.floor(turn) % 59) + k * 11;
    const u0 = 0.28 + 0.72 * noise(n, 53);
    if (u0 > grow || u0 < cut || ph > 0.82 || noise(k, Math.floor(clock * 22)) < 0.2) continue;   // they blink
    const p = spot(u0, (noise(n, 54) - 0.4) * 26 * u0);
    const x = p.x + ph * (14 + 26 * noise(n, 55)) + Math.sin(ph * 9 + n) * 4, y = p.y - ph * (30 + 46 * noise(n, 56)) - 4;
    const i = Math.round((x - x0) * K), j = Math.round((y - y0) * K), big = noise(n, 57) > 0.6 && ph < 0.45 ? K : Math.max(1, K >> 1);
    const tint = ph < 0.25 ? 6 : ph < 0.5 ? 4 : ph < 0.68 ? 3 : 2;
    for (let dy = 0; dy < big; dy++) for (let dx = 0; dx < big; dx++) if (i + dx >= 0 && i + dx < w && j + dy >= 0 && j + dy < h) tone[(j + dy) * w + i + dx] = tint;
  }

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
