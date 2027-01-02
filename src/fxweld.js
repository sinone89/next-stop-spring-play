const PX = 2, G = 350;   // G: half of the sparks' gravity
const snap = (v) => Math.round(v / PX) * PX;
const rand = (a, b) => a + Math.random() * (b - a);
const POINTS = [
  [[-1, -1], [0, -1], [-1, 0], [0, 0], [1, 0], [0, -2]],
  [[0, -1], [1, -1], [-1, 0], [0, 0], [0, 1], [-2, 0]],
  [[-1, -1], [0, -1], [0, 0], [1, 0], [1, -2], [-1, 1]],
  [[-2, -1], [-1, 0], [0, 0], [1, 0], [0, -1], [1, 1]],
];
let light = null;   // the blue flash on the welder's body and the side plate
function bakeLight() {
  light = document.createElement('canvas'); light.width = light.height = 116;
  const c = light.getContext('2d'), g = c.createRadialGradient(58, 58, 2, 58, 58, 58);
  g.addColorStop(0, 'rgba(190,230,255,0.8)'); g.addColorStop(0.3, 'rgba(140,200,255,0.34)'); g.addColorStop(1, 'rgba(110,180,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 116, 116);
}

export function makeWeld() {
  let sparks = [], level = 0, left = 0, shape = 0, smoke = 0, clock = 0, foot = null;
  function reset() { sparks = []; level = 0; left = 0; smoke = 0; foot = null; }
  function throwOff(at, n, long) {
    for (let i = 0; i < n; i++) {
      const far = long && i < 2;
      const s = { x: at.x, y: at.y, vx: far ? rand(50, 180) : rand(-55, 120), vy: far ? rand(-210, -70) : rand(-150, 30), t: 0, life: far ? rand(0.6, 0.95) : rand(0.22, 0.6), floor: at.y + rand(30, 54) };
      s.land = (-s.vy + Math.sqrt(s.vy * s.vy + 4 * G * (s.floor - s.y))) / (2 * G);
      sparks.push(s);
    }
    if (sparks.length > 40) sparks.splice(0, sparks.length - 40);
  }
  function update(dt, at, drift) {
    clock += dt;
    for (const s of sparks) s.t += dt;
    sparks = sparks.filter((s) => s.t < s.life);
    for (const s of sparks) if (s.t > s.land) s.drift = drift || 0;
    if (!at) { level = 0; smoke = Math.max(0, smoke - dt / 0.6); return; }
    foot = { x: at.x, y: at.y };
    smoke = Math.min(1, smoke + dt / 0.7);
    left -= dt;
    if (left > 0) return;
    left = rand(0.035, 0.13);   // the arc catches and breaks off on no beat
    const r = Math.random();
    level = r < 0.14 ? 0 : r < 0.32 ? 1.25 : rand(0.5, 1);
    shape = Math.random() * POINTS.length | 0;
    if (level > 1) throwOff(at, 4 + (Math.random() * 4 | 0), true);
    else if (level > 0 && Math.random() < 0.55) throwOff(at, 1 + (Math.random() * 3 | 0), false);
  }
  function where(s, u) {
    if (u <= s.land) return [s.x + s.vx * u, s.y + s.vy * u + G * u * u];
    const a = u - s.land, up = (s.vy + 2 * G * s.land) * 0.28;   // one low hop off the iron
    return [s.x + s.vx * s.land + (s.vx * 0.45 + (s.drift || 0) * 0.5) * a, Math.min(s.floor, s.floor - up * a + G * a * a)];
  }
  function line(ctx, a, b, size) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / PX));
    for (let i = 0; i <= n; i++) ctx.fillRect(snap(a[0] + (b[0] - a[0]) * i / n), snap(a[1] + (b[1] - a[1]) * i / n), size, size);
  }
  function drawSmoke(ctx) {
    if (!foot || smoke <= 0.02) return;
    const H = 84, top = H * (0.3 + 0.7 * smoke);
    let last = null;
    ctx.fillStyle = '#d3cbbd';
    for (let h = 8; h < top; h += PX) {
      const u = h / H, wob = (Math.sin(h * 0.17 - clock * 8) * 0.7 + Math.sin(h * 0.061 - clock * 3.4 + 1.7)) * (1 + 7.5 * u);
      const x = snap(foot.x + 4 + h * 0.07 + 20 * u * u + wob), y = snap(foot.y - h);
      if (Math.sin(h * 0.19 - clock * 9.5) + Math.sin(h * 0.077 - clock * 5.3 + 2) > 1.85 - u * 2.1) { last = null; continue; }
      const w = u > 0.18 && u < 0.72 && Math.sin(h * 0.11 - clock * 6) > -0.2 ? PX * 2 : PX;
      const x0 = last == null ? x : Math.min(x, last), x1 = last == null ? x : Math.max(x, last);
      ctx.globalAlpha = (u < 0.36 ? 0.55 : u < 0.68 ? 0.4 : 0.24) * Math.min(1, smoke * 1.4);
      ctx.fillRect(x0, y, x1 - x0 + w, PX);
      last = x;
    }
    ctx.globalAlpha = 1;
  }
  function draw(ctx, at, f) {
    const soft = f >= 1 ? 1 : 0.65;
    if (!at && !sparks.length && (!foot || smoke <= 0.02)) return;   // at rest
    ctx.save();
    drawSmoke(ctx);
    if (at) {
      const x = snap(at.x), y = snap(at.y);
      ctx.fillStyle = '#3a1c14'; ctx.fillRect(x - 14, y + PX, 20, PX * 3);
      ctx.fillStyle = '#d4621c'; ctx.fillRect(x - 12, y + PX * 2, 16, PX);
      ctx.fillStyle = level > 0 ? '#ffd27a' : '#ff9a3c'; ctx.fillRect(x - 6 - shape * 2, y + PX * 2, 6 + shape * 2 + (level > 1 ? 4 : 0), PX);
      if (level > 0) {
        if (!light) bakeLight();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, level * f);
        ctx.drawImage(light, x - 58, y - 58);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = soft;
        const cells = POINTS[shape];
        ctx.fillStyle = '#9fd8ff';
        for (const c of cells) ctx.fillRect(x + c[0] * PX - 1, y + c[1] * PX - 1, PX + 2, PX + 2);
        ctx.fillStyle = '#ffffff';
        for (const c of cells) ctx.fillRect(x + c[0] * PX, y + c[1] * PX, PX, PX);
        if (level > 1) { ctx.fillRect(x + (shape % 2 ? PX * 2 : -PX * 4), y - PX * (2 + shape % 3), PX * 2, PX); ctx.fillRect(x + (shape % 2 ? -PX * 3 : PX), y - PX * 4, PX, PX); }
      }
    }
    for (const s of sparks) {
      const k = s.t / s.life;
      ctx.globalAlpha = (k < 0.75 ? 1 : 0.65) * soft;
      let prev = where(s, Math.max(0, s.t - 0.065));
      for (let i = 3; i >= 0; i--) {   // the tail first, the hot head on top: one unbroken streak along its own path
        const next = where(s, Math.max(0, s.t - i * 0.016));
        ctx.fillStyle = i === 0 ? (k < 0.4 ? '#fff6d0' : k < 0.75 ? '#ffd24a' : '#f07c2a') : i === 1 ? '#ffb23c' : i === 2 ? '#f07c2a' : '#b8461f';
        line(ctx, prev, next, PX);
        prev = next;
      }
    }
    ctx.restore();
  }
  return { reset: reset, update: update, draw: draw, count: () => sparks.length };
}
