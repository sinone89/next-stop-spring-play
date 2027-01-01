
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const dot = (v) => Math.round(v / 2) * 2;

const frosted = new WeakMap();
export function frostSheet(img) {
  let c = frosted.get(img);
  if (c) return c;
  const w = img.width, h = img.height;
  c = canvasOf(w, h);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'color'; g.fillStyle = '#6fc4f0'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'screen'; g.fillStyle = '#2c4a66'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0);
  const rim = canvasOf(w, h), r = rim.getContext('2d');   // what is left of the body after taking itself away from 3 dots lower
  r.drawImage(img, 0, 0);
  r.globalCompositeOperation = 'destination-out'; r.drawImage(img, 0, 3);
  r.globalCompositeOperation = 'source-in'; r.fillStyle = '#f2fbff'; r.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over'; g.drawImage(rim, 0, 0);
  frosted.set(img, c);
  return c;
}

let mists = null;
function makeMists() {
  mists = [0, 1, 2].map((n) => {
    const c = canvasOf(64, 16), g = c.getContext('2d');
    for (let y = 0; y < 16; y += 2) for (let x = 0; x < 64; x += 2) {
      const u = (x - 31) / 32, v = (y - 11) / (y < 11 ? 11 : 5);
      const lump = rnd((x >> 3) + n * 17, (y >> 2) + 3) * 0.55;
      const d = 1 - u * u - v * v + lump - 0.35;
      if (d <= 0 || (d < 0.25 && ((x + y) >> 1) & 1)) continue;
      g.fillStyle = d > 0.7 ? '#eefaff' : d > 0.4 ? '#c2e6f6' : '#93c3dc';
      g.fillRect(x, y, 2, 2);
    }
    return c;
  });
}

export function drawChillAir(ctx, e, t, top, air, many) {
  if (!mists) makeMists();
  const w = e.w || 40, feet = air ? e.y + e.h / 2 : e.y, id = e.id || 0, was = ctx.globalAlpha;
  const n = many > 24 ? 1 : many > 10 ? 2 : 3, thin = many > 24 ? 0.7 : 1;
  for (let i = 0; i < n; i++) {
    const q = (t * 0.55 + i / n + rnd(id, i)) % 1, side = (i + id) & 1 ? 1 : -1;
    const big = Math.max(34, Math.min(120, w * (0.7 + 0.5 * q)));
    const x = dot(e.x + side * (w * 0.1 + w * 0.42 * q) - big / 2);
    const y = air ? dot(feet - 10 + q * 26) : dot(feet - 11);
    ctx.globalAlpha = was * thin * 0.62 * Math.sin(Math.PI * q) * (air ? 0.7 : 1);
    ctx.drawImage(mists[(id + i) % 3], x, y, dot(big), 14);
  }
  const h = Math.max(20, feet - top);
  for (let i = 0; i < (many > 24 ? 2 : 4); i++) {
    const beat = t * 1.3 + rnd(id, i + 7), turn = Math.floor(beat), q = beat - turn;
    const x = dot(e.x + (rnd(id + turn, i) - 0.5) * w * 1.05), y = dot(top + rnd(id + turn, i + 3) * h * 0.85 + q * 9);
    const lit = Math.sin(Math.PI * q);
    ctx.globalAlpha = was * lit;
    ctx.fillStyle = '#eafaff'; ctx.fillRect(x, y, 2, 2);
    if (lit > 0.86) { ctx.fillRect(x - 3, y, 8, 2); ctx.fillRect(x, y - 3, 2, 8); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2); }
  }
  ctx.globalAlpha = was;
}

const STAR = ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'];
let stars = null;
function makeStar(fill, edge) {
  const c = canvasOf(18, 18), g = c.getContext('2d');
  for (const [col, grow] of [[edge, 2], [fill, 0]]) {
    g.fillStyle = col;
    STAR.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === 'X') g.fillRect(2 + x * 2 - grow, 2 + y * 2 - grow, 2 + grow * 2, 2 + grow * 2); });
  }
  return c;
}

export function drawStars(ctx, x, y, t, front, rx, ry) {
  if (!stars) stars = [makeStar('#ffe37a', '#3a2410'), makeStar('#b99a4e', '#2a1a10')];
  const was = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const a = t * 5.2 + i * 2.094, s = Math.sin(a);
    if (front !== (s >= 0)) continue;
    const big = front ? 18 : 14, px = dot(x + Math.cos(a) * rx), py = dot(y + s * ry);
    ctx.globalAlpha = was * (front ? 1 : 0.7);
    ctx.drawImage(stars[front ? 0 : 1], px - big / 2, py - big / 2, big, big);
  }
  ctx.globalAlpha = was;
}

export function airWave(ctx, x0, yc, up, down, bulge, tail, alpha, t) {
  if (alpha <= 0.02) return;
  const was = ctx.globalAlpha, span = up + down;
  const cols = [[], [], [], []];   // by strength, so the canvas state changes only four times
  for (let y = dot(yc - up); y <= yc + down; y += 2) {
    const u = y < yc ? (yc - y) / (up || 1) : (y - yc) / (down || 1);
    const x = dot(x0 - bulge * u * u + Math.sin(y * 0.11 + t * 30) * 1.6);
    const end = 1 - u * u * u * u;   // the ends thin out into nothing
    if (end <= 0.04 || (end < 0.4 && rnd(y, 3) > end * 2.2)) continue;
    cols[0].push(x, y, 6); cols[3].push(x + 6, y, 2);
    for (let d = 8; d < tail * end; d += 4) {   // the wake: fewer and fainter dots the farther behind
      const q = d / tail;
      if (rnd(y * 0.5 + d, Math.floor(t * 18)) < q * 0.9 + 0.12) continue;
      cols[q < 0.34 ? 1 : 2].push(x - d, y, 2);
    }
  }
  const looks = [['#ffeec4', 0.95], ['#f1ddb4', 0.6], ['#cbb08a', 0.38], ['#4a2c22', 0.55]];
  for (let k = 3; k >= 0; k--) {
    const list = cols[k];
    ctx.fillStyle = looks[k][0]; ctx.globalAlpha = was * alpha * looks[k][1];
    for (let i = 0; i < list.length; i += 3) ctx.fillRect(list[i], list[i + 1], list[i + 2], 2);
  }
  ctx.globalAlpha = was;
  return span;
}
