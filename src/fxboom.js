import { drawLump, drawTongue, drawFlash, takePicture } from './fxsheet.js?v=0.10z';

const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const easeOut = (u) => 1 - (1 - u) * (1 - u);

export const KINDS = {
  bomb: { R: 1.3, life: 1.05, stay: 1.3, rate: 1, lumps: 6, core: 3, dust: 10, bits: 7, tongues: 5 },
  fuel: { R: 1.14, life: 1.3, stay: 1.7, rate: 1, lumps: 8, core: 4, dust: 14, bits: 10, tongues: 7 },
  cart: { R: 1.26, life: 1.05, stay: 1.3, rate: 1, lumps: 6, core: 3, dust: 10, bits: 9, tongues: 5 },
  mini: { R: 1.1, life: 0.7, stay: 0.7, rate: 1.7, lumps: 5, core: 2, dust: 0, bits: 4, tongues: 3 },
};

const SIZES = [0.5, 0.22, 0.45, 0.28, 0.41, 0.19, 0.35];   // round the ball, big and small by turns

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function planBoom(x, y, r, kind, seed, ground) {
  const K = KINDS[kind] || KINDS.bomb, rnd = rng(seed + 1), R = r * K.R;
  const cy = Math.min(y, ground - R * 0.4);   // the ball sits on the ground, not half under it
  const lumps = [{ dx: 0, dy: -0.06, f: 0.56 }];
  const n = K.lumps - 1, turn = rnd() * 6.283;
  for (let i = 0; i < n; i++) {
    const a = turn + (i + (rnd() - 0.5) * 0.6) / n * 6.283, f = SIZES[i % SIZES.length] * (0.92 + rnd() * 0.16);
    const d = Math.max(0.42, Math.min(0.82, 0.94 - f + rnd() * 0.12));   // the small ones sit further out: a ragged edge
    lumps.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.74 - 0.1, f: f });
  }
  for (const l of lumps) {
    if (cy + (l.dy + l.f * 0.8) * R > ground + 4) l.dy = (ground + 4 - cy) / R - l.f * 0.8;
    l.v = (rnd() * 4) | 0; l.j = rnd(); l.k = rnd();
    l.heat = clamp01(1 - Math.hypot(l.dx * 0.9, (l.dy - 0.3) * (l.dy > 0.3 ? 1.4 : 0.85)) / 0.95);
  }
  lumps.sort((p, q) => p.dy - q.dy);
  for (const l of lumps) l.ts = 0.16 + 0.15 * l.heat + l.j * 0.03;   // the cool outside and top turn to smoke first
  const core = [];
  for (let i = 0; i < K.core; i++) core.push({ dx: (rnd() - 0.5) * 0.55, dy: (rnd() - 0.4) * 0.45, f: 0.28 + rnd() * 0.12, v: (rnd() * 4) | 0 });
  const tongues = [];
  for (let i = 0; i < K.tongues; i++) {   // flames curling out between the lumps, at the sides and above
    const a = -Math.PI * (-0.06 + 1.12 * (i + 0.15 + rnd() * 0.7) / K.tongues), dx = Math.cos(a);
    tongues.push({ dx: dx * (0.46 + rnd() * 0.12), dy: Math.sin(a) * (0.42 + rnd() * 0.12) - 0.08, len: (i % 2 ? 0.26 : 0.4) + rnd() * 0.12,
      dir: ((Math.round(a / (Math.PI / 6)) % 12) + 12) % 12, curl: dx > 0.15 ? -1 : dx < -0.15 ? 1 : rnd() < 0.5 ? -1 : 1 });   // the tip turns upwards
  }
  const dust = [];
  if (y > ground - r) {
    for (let i = 0; i < K.dust; i++) {
      const far = 0.35 + 0.95 * ((i >> 1) + rnd() * 0.7) / (K.dust / 2);
      dust.push({ side: i % 2 ? 1 : -1, far, f: 0.23 - far * 0.115 + rnd() * 0.035, up: rnd(), v: (rnd() * 4) | 0 });   // heaped near the blast, thin at the rim
    }
  }
  const bits = [];
  for (let i = 0; i < K.bits; i++) {
    const a = -Math.PI * (0.1 + 0.8 * (i + rnd() * 0.8) / K.bits), s = (170 + r * 2.1) * (0.75 + rnd() * 0.6);
    bits.push({ vx: Math.cos(a) * s, vy: Math.sin(a) * s * 1.15, size: 4 + ((rnd() * 3) | 0), plank: kind === 'cart' && i % 2 === 0, spin: rnd() });
  }
  return { kind: KINDS[kind] ? kind : 'bomb', R, cx: x, cy, lumps, core, tongues, dust, bits, v: (rnd() * 4) | 0 };
}

const BIT_G = 980;
const CHUNK = [[-0.62, -0.3], [-0.05, -0.68], [0.6, -0.34], [0.44, 0.42], [-0.34, 0.6]];
function chunk(c, x, y, s, turn, grow, fill) {
  const ca = Math.cos(turn), sa = Math.sin(turn);
  c.fillStyle = fill; c.beginPath();
  for (let i = 0; i < CHUNK.length; i++) {
    const px = CHUNK[i][0] * (s + grow), py = CHUNK[i][1] * (s + grow);
    c[i ? 'lineTo' : 'moveTo'](x + px * ca - py * sa, y + px * sa + py * ca);
  }
  c.closePath(); c.fill();
}
function drawBits(c, P, t, life, vx, ground) {
  const x0 = P.cx, y0 = Math.min(P.cy, ground - 12), floor = ground - 3;
  const mini = P.kind === 'mini';
  for (const b of P.bits) {
    const land = (-b.vy + Math.sqrt(b.vy * b.vy + 2 * BIT_G * Math.max(0, floor - y0))) / BIT_G;
    const at = (u) => u < land ? [x0 + b.vx * u, y0 + b.vy * u + BIT_G / 2 * u * u] : [x0 + b.vx * land + vx * (u - land), floor];   // once down it rides the ground
    const p = at(t);
    if (t < land) {
      const head = mini || t > life * (0.7 + b.spin * 0.3) ? 2.6 : b.size * 0.62;
      const tail = [[0.014, head, 1, '#ffd860'], [0.032, head * 0.6, 0.85, '#ff8c22'], [0.056, head * 0.36, 0.6, '#e0501a'], [0.09, 0.7, 0.35, '#a8321a']];
      c.lineCap = 'butt';
      let from = 0;
      for (const s of tail) {
        const u = t - from, u1 = Math.max(0, t - s[0]);
        from = s[0];
        if (u <= 0) break;
        const q = at(u), a = at(u1);
        c.globalAlpha = s[2]; c.strokeStyle = s[3]; c.lineWidth = s[1];
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(a[0], a[1]); c.stroke();
      }
      c.globalAlpha = 1;
    } else if (t - land < 0.14) {   // a little spray of sparks where it hits
      const u = (t - land) / 0.14;
      c.fillStyle = u < 0.5 ? '#ffd860' : '#ff7a20';
      for (let k = -2; k <= 2; k++) if (k) c.fillRect(Math.round(p[0] + k * 6 * (0.4 + u)), Math.round(floor - (3 - Math.abs(k)) * 5 * (1 - u) - 2), 2, 2);
    }
    if (mini || t > life * (0.7 + b.spin * 0.3)) continue;
    const s = b.size, turn = b.spin * 6 + Math.floor(Math.min(t, land) * 14) * 0.8;
    const px = p[0], py = p[1] - (t < land ? 0 : s * 0.4);
    if (b.plank) {
      const dx = Math.cos(turn) * (s * 0.5 + 3), dy = Math.sin(turn) * (t < land ? s * 0.5 + 3 : 0);
      for (const l of [['#1d0f10', 4.5], ['#7a4e32', 2.5], ['#b07a4c', 1]]) {
        c.strokeStyle = l[0]; c.lineWidth = l[1]; c.lineCap = 'butt';
        c.beginPath(); c.moveTo(px - dx, py - dy); c.lineTo(px + dx, py + dy); c.stroke();
      }
    } else {
      chunk(c, px, py, s, turn, 1.2, '#1d0f10');
      chunk(c, px, py, s, turn, 0, '#4a3236');
      chunk(c, px - 0.8, py - 0.8, s * 0.5, turn, 0, t < land + 0.2 ? '#ff9c34' : '#8a6a66');
    }
  }
}

const GLOWS = [0.95, 0.75, 0.4, 0.1, 0, 0];   // how far each step of fire is hidden by sand, from the last embers to white heat
function group(c, list, tongues, sand) {   // silhouettes first, bodies after: one dark line round the whole mass
  const seen = (l) => sand ? 1 - (1 - sand(l.x)) * (l.kind[0] === 'f' ? GLOWS[+l.kind[1]] : l.kind === 'heart' ? 0 : 1) : 1, a0 = c.globalAlpha;
  for (const t of tongues || []) drawTongue(c, t.level, t.dir, t.curl, t.x, t.y, t.len, true);
  for (const l of list) if (!l.bare && seen(l) > 0.7) drawLump(c, l.kind, l.v, l.x, l.y, l.r, true);
  for (const t of tongues || []) drawTongue(c, t.level, t.dir, t.curl, t.x, t.y, t.len, false);
  for (const l of list) { c.globalAlpha = a0 * seen(l); drawLump(c, l.kind, l.v, l.x, l.y, l.r, false); }
  c.globalAlpha = a0;
}

const fire = (step) => 'f' + Math.max(0, Math.min(5, Math.round(step)));

export function drawBoom(c, P, time, o) {
  const K = KINDS[P.kind], T = time * K.rate, life = K.life * K.rate, R = P.R, vx = o.vx || 0, G = o.ground;
  if (time >= K.life) return;
  const x0 = P.cx, y0 = P.cy;
  c.save(); c.imageSmoothingEnabled = false;
  if (T < 0.24 && P.kind !== 'mini' && o.flash !== 0) {   // the light it throws, added to the scene
    const a = 0.34 * (1 - T / 0.24) * (o.flash == null ? 1 : o.flash), rad = R * 1.8;
    const g = c.createRadialGradient(x0, y0, R * 0.2, x0, y0, rad);
    g.addColorStop(0, 'rgba(255,190,90,' + a + ')'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x0 - rad, y0 - rad, rad * 2, rad * 2);
    if (T < 0.07) {   // a faint white bloom round the first flash
      const w = c.createRadialGradient(x0, y0, 0, x0, y0, R * 1.15);
      w.addColorStop(0, 'rgba(255,236,190,' + 0.42 * (1 - T / 0.07) * (o.flash == null ? 1 : o.flash) + ')'); w.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = w; c.fillRect(x0 - R * 1.15, y0 - R * 1.15, R * 2.3, R * 2.3);
    }
    c.globalCompositeOperation = 'source-over';
  }
  if (P.dust.length && T > 0.05) {
    const spread = easeOut(clamp01((T - 0.05) / 0.55)), die = clamp01((T - 0.4) / 0.45);
    const list = [];
    for (const d of P.dust) {
      const rad = R * d.f * (0.55 + 0.45 * spread) * (1 - die * (0.7 + d.up * 0.5));
      if (rad < 4) continue;
      list.push({ kind: 'dust', v: d.v, x: x0 + d.side * d.far * R * (0.25 + 0.95 * spread) + vx * T, y: G - 1 - rad * 0.42 - die * d.up * 12, r: rad });
    }
    group(c, list, null, o.sand);
  }
  const rise = R * 0.16 * clamp01(T / 0.45), up = Math.max(0, T - 0.18);
  const back = vx * 0.5 * up;   // the smoke hangs in the air while the train goes on
  if (T < 0.045) {
    const s = 0.55 + T * 9;
    drawFlash(c, P.v, x0, y0, R * s);
  } else {
    const grow = 0.55 + 0.45 * easeOut(clamp01((T - 0.04) / 0.15)), swell = 1 + 0.08 * clamp01(up / 0.6);
    const dis = clamp01((T - 0.4) / (life - 0.4));
    const list = [];
    if (T >= 0.17 && T < 0.4) {   // fire left in the gaps of the smoke
      const u = clamp01((T - 0.17) / 0.23);
      for (const k of P.core) list.push({ kind: fire(2.8 - u * 3), v: k.v, x: x0 + k.dx * R + back * 0.75, y: y0 + (k.dy - 0.2) * R - rise - R * 0.34 * up, r: k.f * R * (1.2 - u * u) });
      group(c, list, null, o.sand);
      list.length = 0;
    }
    if (T > 0.085 && T < 0.2) drawBits(c, P, T, life, vx, G);   // at first the debris is still inside the ball
    const tongues = [], out = clamp01(1 - (T - 0.17) / 0.14);
    if (out > 0) for (const t of P.tongues) {
      tongues.push({ level: +fire(3.8 - Math.max(0, T - 0.09) * 12)[1], dir: t.dir, curl: t.curl, x: x0 + t.dx * R * grow * swell, y: y0 + t.dy * R * grow * swell - rise, len: t.len * R * grow * (0.4 + 0.6 * out) });
    }
    for (const l of P.lumps) {
      const smoke = T >= l.ts;
      let kind = fire(T < 0.095 ? 3.4 + l.heat * 2 : 1.8 + l.heat * 4.4 - (T - 0.1) * 9);
      let x = x0 + l.dx * R * grow * swell, y = y0 + l.dy * R * grow * swell - rise, r = l.f * R * grow;
      if (smoke) {
        kind = T < l.ts + 0.08 ? 'crack2' : T < 0.3 ? 'smoke2' : T < 0.46 ? (T < l.ts + 0.13 ? 'crack1' : 'smoke1') : 'smoke0';
        r *= (0.78 + 0.08 * clamp01(up / 0.4)) * (1 - 0.22 * dis);   // the cloud is no wider than the fire was
        x = x0 + (x - x0) * 0.86; y = y0 - rise + (y - y0 + rise) * 0.86;
        x += back * (0.75 + l.k * 0.5);
        y -= R * (0.22 + l.k * 0.3) * up;
      }
      const q = clamp01(dis * (1.05 + l.j * 0.55));
      if (q <= 0.3) list.push({ kind, v: l.v, x, y, r: r * (1 - q * 0.5) });
      else {   // it tears into three scraps that shrink and drift apart: nothing fades
        const e = (q - 0.3) / 0.7;
        for (let k = 0; k < 3; k++) {
          const a = l.k * 6.283 + k * 2.1, d = r * (0.3 + e * 0.7), small = r * (k ? 0.55 : 0.7) * (1 - e * e);
          if (small > R * 0.08) list.push({ kind, v: l.v + k, x: x + Math.cos(a) * d * 1.2, y: y + Math.sin(a) * d * 0.6 - e * R * 0.14, r: small, bare: e > 0.3 });   // late scraps lose their line: smoke, not stones
        }
      }
    }
    group(c, list, tongues, o.sand);
    const heart = clamp01(1 - (T - 0.12) / 0.15);   // the hottest part: one pale heart low in the middle
    if (heart > 0) drawLump(c, 'heart', P.v, x0, y0 - rise + R * 0.18, R * 0.5 * grow * (0.4 + 0.6 * heart), false);
  }
  if (T >= 0.2) drawBits(c, P, T, life, vx, G);
  c.restore();
}

const WARM = [['bomb', 100], ['bomb', 95], ['fuel', 170], ['cart', 90], ['cart', 60], ['mini', 90]];
let warmed = false;

export function playWarm(ground) {
  const none = {};
  for (const k of ['save', 'restore', 'drawImage', 'fillRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'fill', 'stroke']) none[k] = () => {};
  const todo = [];
  for (const [kind, r] of WARM) for (let n = 0; n < 6; n++) {
    const P = planBoom(0, ground - 30, r, kind, n * 17, ground);
    for (let t = 0.01; t < KINDS[kind].life; t += 1 / 30) todo.push([P, t]);
  }
  return todo.map(([P, t]) => () => drawBoom(none, P, t, { vx: 220, ground: ground, flash: 0 }));
}

function warmHere(ground) {
  if (typeof requestIdleCallback !== 'function') return;
  const todo = playWarm(ground);
  let i = 0;
  const step = () => {
    const end = performance.now() + 6;
    while (i < todo.length && performance.now() < end) todo[i++]();
    if (i < todo.length) requestIdleCallback(step, { timeout: 300 });
  };
  requestIdleCallback(step, { timeout: 300 });
}

export function prewarm(ground) {
  if (warmed || typeof window === 'undefined') return;
  warmed = true;
  if (typeof Worker !== 'function') return warmHere(ground);
  try {
    const helper = new Worker('src/fxbake.js?v=0.10z', { type: 'module' });
    helper.onmessage = (e) => {
      const m = e.data;
      if (!m) return helper.terminate();
      takePicture(m.key, m.ox === undefined ? m.img : { img: m.img, ox: m.ox, oy: m.oy });
    };
    helper.onerror = () => { helper.terminate(); warmHere(ground); };   // no module workers here
    helper.postMessage(ground);
  } catch (e) { warmHere(ground); }
}
