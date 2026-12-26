
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function walkVel(vel, dir, top, dt, feel, remaining = Infinity) {
  const a = Math.max(Math.abs(vel), top, feel.floor) / feel.accel;
  let want = dir * top;
  if (Number.isFinite(remaining)) want = dir * Math.min(top, Math.max(feel.creep, Math.sqrt(2 * a * remaining)));
  const d = want - vel, m = a * dt;
  return Math.abs(d) <= m ? want : vel + Math.sign(d) * m;
}

export function postZones(cars, artOf, post) {
  const zones = [];
  for (const c of cars) {
    if (post.none.includes(artOf(c.id))) continue;
    zones.push([c.x0 - post.face, c.x0 + post.width + post.face], [c.x1 - post.width - post.face, c.x1 + post.face]);
  }
  return zones;
}
export function clearOfPosts(x, zones, dir, lo, hi) {
  const z = zones.find((q) => x > q[0] && x < q[1]);
  if (!z) return x;
  let to = dir > 0 ? z[1] : dir < 0 ? z[0] : x - z[0] < z[1] - x ? z[0] : z[1];
  if (to < lo || to > hi) to = to === z[0] ? z[1] : z[0];
  return to;
}

export function moveSheet(img, j) {
  if (!img || !j || !j.cell || !j.anchor || !j.acts || !j.stride) return null;
  const { walk, run, stop } = j.acts;
  if (!walk || !walk[1] || !stop || !(j.stride.walk > 0)) return null;
  return { img, cw: j.cell[0], ch: j.cell[1], ax: j.anchor[0], ay: j.anchor[1], d: j.density || 1, acts: j.acts, stride: j.stride, contact: j.contact || {}, run: !!(run && run[1] && j.stride.run > 0) };
}

export function moveFrame(S, { moving, running, dist, settle }) {
  if (!moving && settle > 0 && S.acts.settle) { const [at, k] = S.acts.settle; return at + Math.min(k - 1, Math.floor(settle * k)); }
  if (!moving) return S.acts.stop[0];
  const name = running && S.run ? 'run' : 'walk', [from, n] = S.acts[name];
  return from + Math.floor(Math.max(0, dist) / S.stride[name] * n) % n;
}

export function footSpan(S, frame, face) {
  let c = null;
  for (const [name, list] of Object.entries(S.contact)) {
    const act = S.acts[name];
    if (act && frame >= act[0] && frame < act[0] + act[1]) c = list[frame - act[0]];
  }
  if (!c) return { dx: 0, w: 30 };
  const mid = ((c[0] + c[1]) / 2 - S.ax) / S.d;
  return { dx: face < 0 ? -mid : mid, w: clamp((c[1] - c[0]) / S.d + 8, 22, 72) };
}

export function drawMove(g, S, frame, x, y, face, snap) {   // x, y = the ground point between the feet; the sheet faces right
  const px = snap(x);
  g.save();
  if (face < 0) { g.translate(px, 0); g.scale(-1, 1); g.translate(-px, 0); }
  g.drawImage(S.img, frame * S.cw, 0, S.cw, S.ch, snap(px - S.ax / S.d), snap(y - (S.ay + 1) / S.d), S.cw / S.d, S.ch / S.d);
  g.restore();
}

export function footShadow(g, x, y, w) {   // a flat pixel ellipse on the floor, darker in the middle rows
  const cx = Math.round(x), cy = Math.round(y), half = w / 2;
  for (let dy = -3; dy <= 3; dy++) {
    const h = Math.round(half * Math.sqrt(1 - dy * dy / 16));
    g.fillStyle = Math.abs(dy) <= 1 ? 'rgba(12,8,12,0.55)' : 'rgba(12,8,12,0.34)';
    g.fillRect(cx - h, cy + dy, h * 2, 1);
  }
}

export function placeLight(table, x, cars, night, stop, open = (id) => id === 'yard' || id === 'tail', fine = () => false) {
  const c = cars.find((k) => x <= k.x1);
  if (!c) return night ? (stop === 'market' ? table.market : table.night) : table.dusk;
  const before = x < c.x0 && cars[cars.indexOf(c) - 1];
  if (before && !open(before.id) && !open(c.id)) return table.gang;
  if (before || open(c.id)) return night ? table.night : table.dusk;
  return (fine(c.id) && table.carNew) || table.car;
}
export function easeLight(cur, to, dt) {   // most of the way there within 0.2 s
  if (!cur) return to.slice();
  const k = Math.min(1, dt * 15);
  return cur.map((v, i) => v + (to[i] - v) * k);
}
export const lightStyle = (l) => `rgba(${Math.round(l[0])},${Math.round(l[1])},${Math.round(l[2])},${l[3].toFixed(3)})`;

let pad = null;
export function drawLit(ctx, scale, x, y, light, paint) {
  const W = 220, H = 200;
  if (!pad) pad = document.createElement('canvas');
  const cw = Math.ceil(W * scale), ch = Math.ceil(H * scale);
  if (pad.width !== cw || pad.height !== ch) { pad.width = cw; pad.height = ch; }
  const g = pad.getContext('2d', { willReadFrequently: true });
  const ox = Math.round((x - W / 2) * scale) / scale, oy = Math.round((y - 170) * scale) / scale;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  g.setTransform(scale, 0, 0, scale, -ox * scale, -oy * scale);
  g.imageSmoothingEnabled = ctx.imageSmoothingEnabled;
  g.save(); paint(g); g.restore();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lightStyle(light);
  g.fillRect(ox, oy, W, H);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(pad, ox, oy, cw / scale, ch / scale);
}

export function frontPosts(g, front, w, h, x, y, d = 1, end = 24) {
  g.drawImage(front, 0, 0, end * d, h * d, x, y, end, h);
  g.drawImage(front, (w - end) * d, 0, end * d, h * d, x + w - end, y, end, h);
}
export function frontChain(g, x0, x1, floor, h = 26) {
  const a = Math.round(x0), b = Math.round(x1), top = Math.round(floor - h);
  for (let x = a + 3; x < b - 3; x += 4) {
    const t = (x - a) / (b - a), y = top + 3 + Math.round(16 * t * (1 - t));
    g.fillStyle = '#15171d'; g.fillRect(x, y - 1, 3, 4);
    g.fillStyle = '#7d8494'; g.fillRect(x, y, 3, 2);
  }
  for (const x of [a, b - 4]) {
    g.fillStyle = '#15171d'; g.fillRect(x - 1, top - 1, 6, h + 2);
    g.fillStyle = '#4b5364'; g.fillRect(x, top, 4, h);
    g.fillStyle = '#7d8494'; g.fillRect(x, top, 4, 2);
  }
}
export function frontRail(g, posts, floor, h = 22) {
  if (posts.length < 2) return;
  const x0 = Math.round(posts[0]), x1 = Math.round(posts[posts.length - 1]), top = Math.round(floor - h);
  g.fillStyle = '#15171d'; g.fillRect(x0, top + 1, x1 - x0, 4);
  g.fillStyle = '#525a6b'; g.fillRect(x0, top + 2, x1 - x0, 2);
  for (const p of posts) {
    const x = Math.round(p);
    g.fillStyle = '#15171d'; g.fillRect(x - 3, top - 1, 7, h + 2);
    g.fillStyle = '#4b5364'; g.fillRect(x - 2, top, 5, h);
    g.fillStyle = '#7d8494'; g.fillRect(x - 2, top, 5, 2);
  }
}
