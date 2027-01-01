const TONES = ['#8c2116', '#d23f16', '#f4731a', '#ffab27', '#ffe063', '#2b1f1f', '#453634', '#2a1114', '#b4603c'];
const ALPHA = [255, 255, 255, 255, 255, 215, 150, 255, 255];
const pack = (hex, a) => (a << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
const INK = [0].concat(TONES.map((h, i) => pack(h, ALPHA[i])));

export const FIRE_CAPS = { embers: 24, smoke: 20, emberLow: 10, smokeLow: 8 };   // most particles one fire may have

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const frac = (v) => v - Math.floor(v);

const WIDE = [1, 0.76, 0.54, 0.34, 0.18], HIGH = [1, 0.82, 0.62, 0.43, 0.27];
const ORDER = [[0], [1, 0], [1, 0, 2], [1, 0, 2, 3]];   // which place each tongue takes; the tallest is in the middle
const PLACE = [-0.27, 0.02, 0.3, -0.44], TALL = [0.68, 1, 0.8, 0.46], BROAD = [0.56, 0.7, 0.52, 0.34];

let pic = null, ink = null, tone = new Uint8Array(0), W = 0, H = 0;

const span = (y, a, b, c) => {   // one row, dots a..b, the brighter tone stays
  if (y < 0 || y >= H) return;
  if (a < 0) a = 0;
  if (b > W - 1) b = W - 1;
  for (let p = y * W + a, end = y * W + b; p <= end; p++) if (tone[p] > 5 || tone[p] < c) tone[p] = c;
};

const shape = (u) => (u < 0.3 ? 0.44 + 0.56 * Math.sin(u / 0.3 * Math.PI / 2) : Math.pow(Math.max(0, 1 - (u - 0.3) / 0.7), 1.1));

function blaze(bx, by, wide, high, t, tag, hot, count) {
  let tip = null;
  for (const i of ORDER[count - 1]) {
    const a = hash(tag, i + 1), b = hash(tag, i + 11), c = hash(tag, i + 21);
    const breath = 0.84 + 0.13 * Math.sin(t * (2.6 + 2.2 * a) + 6.28 * b) + 0.07 * Math.sin(t * (6.1 + 2 * c) + 6.28 * a);
    const h = high * TALL[i] * breath, w = wide * BROAD[i] * (1.06 - 0.12 * (breath - 0.84) * 4);
    const x0 = bx + wide * PLACE[i], rate = 7.5 + 3 * c, lean = 0.3 + 0.2 * b, sway = Math.min(7, 2 + h * 0.07);
    const spine = (u) => x0 - wide * PLACE[i] * 0.35 * u + lean * h * Math.pow(u, 1.7) + sway * u * Math.sin(u * 5.2 - t * rate + 6.28 * a);
    for (let l = 0; l < hot; l++) {
      if (l > 2 && i > 1) break;   // the side tongues have no yellow of their own
      const hl = h * HIGH[l];
      for (let r = 0; r <= hl; r++) {
        const v = r / hl, u = r / h;
        const half = w * 0.5 * WIDE[l] * shape(v) * (1 + 0.17 * Math.sin(u * 10.5 - t * (rate + 2.5) + 6.28 * c) * Math.min(1, v * 2.5));
        if (half < 0.7) continue;
        const x = spine(u) - (1 - v) * l * 0.6;
        span(by - r, Math.round(x - half), Math.round(x + half) - 1, l + 1);
      }
    }
    const turn = frac(t * (0.9 + 0.6 * b) + c);
    const rx = w * 0.2 * (1 - turn / 0.75);
    if (rx >= 1.6 && h > 18) {
      const u = 0.92 + turn * 0.6, cx = spine(Math.min(1, u)) + (u > 1 ? (u - 1) * h * lean * 1.7 : 0), cy = by - u * h, ry = rx * 1.9;
      for (let y = Math.ceil(cy - ry); y <= cy + rx; y++) {
        const d = y - cy, half = d < 0 ? rx * (1 + d / ry) : rx * Math.sqrt(Math.max(0, 1 - d * d / (rx * rx)));
        if (half >= 0.7) span(y, Math.round(cx - half), Math.round(cx + half) - 1, 2);
        if (half >= 2.6 && hot > 2) span(y, Math.round(cx - half * 0.5), Math.round(cx + half * 0.5) - 1, 3);
      }
    }
    if (!tip) tip = [spine(0.9), by - h * 0.9];
  }
  return tip;
}

function seam(bx, by, wide, tag, front) {
  const half = Math.round(wide * 0.5);
  for (let d = -half; d <= half; d++) {
    const x = bx + d;
    if (x < 0 || x >= W) continue;
    const e = Math.sqrt(Math.max(0, 1 - (d / (half + 0.5)) * (d / (half + 0.5))));
    const q = (d + half) / 5, i = Math.floor(q), v = q - i;
    const tooth = (hash(i, tag) * (1 - v) + hash(i + 1, tag) * v) * 7 * e;           // uneven torn metal, not a ruler line
    const top = Math.round(by - 2 - e * 3 - tooth), edge = Math.round(by - tooth), low = Math.round(by + e * 2 + hash((d + half) >> 2, tag + 5) * 2);
    for (let y = front ? edge : top; y <= (front ? low : edge); y++) {
      if (y < 0 || y >= H) continue;
      const p = y * W + x;
      if (front) tone[p] = y === edge && e > 0.3 ? 9 : 8;
      else if (!tone[p] || tone[p] > 5) tone[p] = 8;
    }
  }
}

function puff(cx, cy, R, c, tag) {
  for (let m = 0; m < 3; m++) {
    const x = cx + (hash(tag, m) - 0.5) * R * 1.3, y = cy + (hash(tag, m + 3) - 0.5) * R * 0.9, r = R * (m ? 0.55 + 0.2 * hash(tag, m + 6) : 0.85);
    for (let j = Math.max(0, Math.ceil(y - r)), jn = Math.min(H - 1, y + r); j <= jn; j++) {
      const half = Math.sqrt(Math.max(0, r * r - (j - y) * (j - y)));
      for (let i = Math.max(0, Math.round(x - half)), iN = Math.min(W, Math.round(x + half)); i < iN; i++) {
        const p = j * W + i;
        if (!tone[p] || tone[p] === 7) tone[p] = c;
      }
    }
  }
}

function bakeFire(F, keep) {
  const k = F.k, t = F.clock, seed = F.seed || 0;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const f of F.fires) {
    x0 = Math.min(x0, f.x - f.w - 10); x1 = Math.max(x1, f.x + f.w * 1.2 + f.h * 1.4 + 90);
    y0 = Math.min(y0, f.y - f.h * 2 - 76); y1 = Math.max(y1, f.y + 14);
  }
  x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
  const w = x1 - x0, h = y1 - y0;
  if (!(w > 0 && h > 0)) return;
  if (tone.length < w * h) tone = new Uint8Array(Math.ceil(w * h * 1.2));
  tone.fill(0, 0, w * h);
  W = w; H = h;

  const lit = [], tips = [];
  for (let n = 0; n < F.fires.length; n++) {
    const f = F.fires[n], at = f.at || 0;
    if (k <= at) continue;                       // the fire spreads: later places catch as it grows
    const own = clamp((k - at) / 0.3, 0, 1), tag = (seed * 37 + n * 53) | 0;
    const high = 1.2 * f.h * (0.3 + 0.7 * k) * (0.45 + 0.55 * own), wide = 1.15 * f.w * (0.55 + 0.45 * k) * (0.55 + 0.45 * own);
    const bx = Math.round(f.x - x0), by = Math.round(f.y - y0);
    const hot = k < 0.35 ? 3 : k < 0.6 ? 4 : 5;
    let count = k < 0.35 ? 2 : f.w >= 40 && k > 0.75 ? 4 : 3;
    if (F.low && count > 3) count = 3;
    if (!f.pipe) seam(bx, by, wide * 0.82, tag, false);
    tips.push(blaze(bx, f.pipe ? by : by + 1, wide, high, t, tag, hot, count));
    if (!f.pipe) seam(bx, by, wide * 0.82, tag, true);
    lit.push(f.x, f.y - high * 0.3, Math.max(wide, high) * 1.05, own * (0.85 + 0.15 * Math.sin(t * 2.1 + n * 2.4)));
  }

  const thick = F.smoke > k ? F.smoke : Math.min(1, k * 1.2);
  const stems = Math.min(tips.length, F.low ? 2 : 3);
  const each = stems ? Math.floor((F.low ? FIRE_CAPS.smokeLow : FIRE_CAPS.smoke) / stems) : 0;
  for (let s = 0; s < stems && thick > 0.25; s++) {
    const tip = tips[s];
    for (let m = 0; m < each; m++) {
      const turn = t * 0.75 + m / each + hash(s, 3) + seed, ph = frac(turn), n = Math.floor(turn) * 31 + m + s * 97;
      const R = (3.5 + 8 * Math.sin(Math.PI * Math.min(1, ph * 0.8 + 0.08))) * (0.4 + 0.6 * thick);
      if (R < 3.2) continue;
      puff(tip[0] + ph * 44 + (hash(n, 9) - 0.5) * 5, tip[1] + 2 - ph * 40 - (hash(n, 10) - 0.5) * 5, R, ph < 0.5 ? 6 : 7, n);
    }
  }

  const sparks = tips.length ? Math.round((F.low ? FIRE_CAPS.emberLow : FIRE_CAPS.embers) * 0.34 * k) : 0;
  for (let m = 0; m < sparks; m++) {
    const tip = tips[(m * 3 + 1) % tips.length];
    const turn = t * (0.8 + 0.5 * hash(m, 13)) + m * 0.618 + seed, ph = frac(turn), n = Math.floor(turn) * 29 + m;
    if (ph > 0.7) continue;
    const i = Math.round(tip[0] + (hash(n, 18) - 0.5) * 18 + ph * (34 + 50 * hash(n, 19))), j = Math.round(tip[1] + 14 - ph * (34 + 46 * hash(n, 20)));
    const len = ph < 0.45 ? 7 : 5;
    for (let d = 0; d < len; d++) span(j - d, i + (d >> 1), i + (d >> 1) + 1, ph < 0.3 ? 4 : 3);
  }

  for (const o of F.holes || []) {
    const cx = o.x - x0, cy = o.y - y0, R = o.r;
    for (let j = Math.max(0, (cy - R) | 0), jn = Math.min(h, Math.ceil(cy + R)); j < jn; j++) for (let i = Math.max(0, (cx - R) | 0), iN = Math.min(w, Math.ceil(cx + R)); i < iN; i++) {
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) < R * R) tone[j * w + i] = 0;
    }
    for (let j = Math.max(1, (cy - R - 3) | 0), jn = Math.min(h - 1, Math.ceil(cy + R + 3)); j < jn; j++) for (let i = Math.max(1, (cx - R - 3) | 0), iN = Math.min(w - 1, Math.ceil(cx + R + 3)); i < iN; i++) {
      const p = j * w + i;
      if (tone[p] && !!tone[p - 1] + !!tone[p + 1] + !!tone[p - w] + !!tone[p + w] < 2) tone[p] = 0;
    }
  }

  if (!keep.pad) keep.pad = document.createElement('canvas');
  const pad = keep.pad;
  if (pad.width < w || pad.height < h) { pad.width = Math.max(pad.width, w); pad.height = Math.max(pad.height, h); }
  const pc = pad.getContext('2d');
  if (!pic || pic.width < w || pic.height < h) { pic = pc.createImageData(Math.max(pad.width, pic ? pic.width : 0), Math.max(pad.height, pic ? pic.height : 0)); ink = new Uint32Array(pic.data.buffer); }
  for (let j = 0, p = 0; j < h; j++) for (let i = 0, q = j * pic.width; i < w; i++, p++, q++) ink[q] = INK[tone[p]];
  pc.clearRect(0, 0, pad.width, pad.height);
  pc.putImageData(pic, 0, 0, 0, 0, w, h);
  keep.x0 = x0; keep.y0 = y0; keep.w = w; keep.h = h; keep.lit = lit;
}

let glow = null;   // a round soft light, made once
function bakeGlow() {
  glow = document.createElement('canvas'); glow.width = glow.height = 128;
  const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,128,36,0.85)'); r.addColorStop(0.45, 'rgba(230,90,20,0.38)'); r.addColorStop(1, 'rgba(200,60,10,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
}


export function drawBurn(ctx, ax, ay, F, keep) {
  if (!(F.k > 0.02)) return;
  const beat = Math.floor(F.clock * (F.low ? 16 : 24));
  if (keep.beat !== beat || keep.low !== F.low) { keep.beat = beat; keep.low = F.low; bakeFire(F, keep); }
  if (!keep.pad || !keep.w) return;
  const x = Math.round(ax), y = Math.round(ay), lit = keep.lit;
  ctx.save();
  if (!glow) bakeGlow();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lit.length; i += 4) {
    ctx.globalAlpha = 0.34 * lit[i + 3];
    ctx.drawImage(glow, x + lit[i] - lit[i + 2], y + lit[i + 1] - lit[i + 2] * 0.8, lit[i + 2] * 2, lit[i + 2] * 1.6);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(keep.pad, 0, 0, keep.w, keep.h, x + keep.x0, y + keep.y0, keep.w, keep.h);
  ctx.restore();
}
