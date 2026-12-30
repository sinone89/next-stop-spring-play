(function (root) {
  'use strict';
  const DIR = 'assets/bosses/digger/';
  const GY = 506;            // 기계가 땅을 무는 화면 높이
  const RAIL_TOP = 503;      // 우리 철길 윗선: 보스의 그림과 먼지는 여기 위에만 (철길과 열차가 앞)
  const R2 = 226.8;          // 먼지 크기의 기준(크기는 늘 같고 거리만 달라진다)
  const SHIFT = { c: 30, r: 170, h: 230, s: 60, g: -130, e: -60, k: 120 };   // 자세마다 몸이 땅에 닿는 곳

  const PAL = {
    DP: [[104, 76, 58], [139, 106, 76], [170, 135, 95], [198, 165, 118], [220, 191, 143], [237, 217, 174]],     // 앞 모래
    DB: [[139, 118, 86], [152, 131, 96], [166, 144, 107], [180, 158, 119], [193, 171, 131], [205, 184, 144]],   // 뒤 모래
    DS: [[43, 32, 40], [62, 49, 54], [84, 70, 70], [108, 93, 88], [133, 118, 107], [158, 144, 128]],           // 배기 연기
    DK: [[22, 18, 26], [32, 26, 34], [46, 38, 46], [62, 52, 58], [82, 70, 72], [106, 92, 90]],                 // 검은 연기
    RS: [[34, 22, 22], [52, 34, 30], [70, 48, 42], [88, 64, 52], [110, 82, 66], [134, 104, 86]],          // 약탈단 열차 굴뚝(갈색)
    FR: [[92, 30, 30], [168, 58, 30], [226, 104, 34], [250, 160, 52], [255, 214, 110], [255, 246, 214]],       // 불
  };
  const LOOK = { DP: [0.14, 2.5, 1.5], DB: [0.36, 1.8, 2.0], DS: [0.22, 2.3, 1.2], DK: [0.3, 2.2, 1.3], RS: [0.24, 2.3, 1.3], FR: [0.2, 2.4, 1.8] };
  const STONE = ['#221a1c', '#3a2a28', '#584236', '#7c604a', '#a08262', '#c4a67e', '#e2caa0'];

  function rnd(a, b, c) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul((b | 0) + 7919, 668265263) + Math.imul((c | 0) + 104729, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const sm = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
  /** n balls on an endless belt: [how far along 0..1, own number] */
  function flow(n, ph) {
    const f = ph - Math.floor(ph), k = Math.floor(ph), o = [];
    for (let j = 0; j < n; j++) o.push([(j + f) / n, j - k]);
    return o;
  }
  function belt(x0, x1, y, r0, r1, gap, seed, wob, ph) {
    const s = (r0 + r1) / 2 * gap, n = Math.max(2, Math.floor((x1 - x0) / s));
    const o = flow(n, ph / gap).map(function (p) {
      const u = p[0], m = p[1], r = (r0 + (r1 - r0) * Math.pow(rnd(seed, m, 1), 1.4)) * (0.45 + 0.55 * sm(u * n / 2.5));
      return [x0 + u * n * s + s * 0.4 * rnd(seed, m, 2), y - r * (0.30 + wob * rnd(seed, m, 3)), r, 0, m];
    });
    return mixed(o);
  }
  const mixed = (o) => o.sort(function (a, b) { return ((a[4] * 7919 % 101) + 101) % 101 - ((b[4] * 7919 % 101) + 101) % 101; });

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const SIZES = [10, 14, 20, 28, 38, 52, 70, 96, 130];
  const VARS = 4;
  const sprites = new Map();
  let spriteBytes = 0;
  function sprite(pal, size, v, thin) {
    const key = pal + size + ':' + v + ':' + thin;
    let c = sprites.get(key);
    if (c) return c;
    const r = SIZES[size], cols = PAL[pal], look = LOOK[pal], soft = look[0], gain = look[1], base = look[2];
    const side = Math.ceil(r * 1.35) * 2, mid = side / 2;
    const knobs = [[mid, mid, r * 0.8]];
    for (let m = 0; m < 7; m++) {
      const a = Math.PI * (1.06 - 1.12 * (m + 0.25 * rnd(v, m, 4)) / 6), s = r * (0.24 + 0.20 * rnd(v, m, 5));
      knobs.push([mid + Math.cos(a) * r * 0.72, mid - Math.sin(a) * r * 0.70, s]);
    }
    c = document.createElement('canvas'); c.width = c.height = side;
    const g = c.getContext('2d'), img = g.createImageData(side, side), px = img.data;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const X = x + 0.5, Y = y + 0.5;
      let best = -1, t = 0;
      for (let n = 0; n < knobs.length; n++) {
        const k = knobs[n], dx = X - k[0], dy = Y - k[1], d = Math.sqrt(dx * dx + dy * dy) / k[2];
        if (d >= 1) continue;
        const q = (-0.52 * dx - 0.85 * dy) / k[2];
        const tone = q * (n ? 1 : 0.55) + (n ? 0.18 : 0) - Math.max(0, Math.min(1, (Y - mid) / r)) * 0.35;
        t = n === 0 ? tone : Math.max(tone, t * 0.55);
        best = Math.max(best, (1 - d) * k[2] / r);
      }
      if (best <= 0) continue;
      const by = BAYER[(y & 3) * 4 + (x & 3)];
      if (Math.min(1, best / (soft * 0.5)) * (1 - thin / 5) <= by * 0.98) continue;
      const lv = Math.max(0, Math.min(5, Math.floor(base + gain * t + (by - 0.5) * 0.22 + 0.5)));
      const i = (y * side + x) * 4;
      px[i] = cols[lv][0]; px[i + 1] = cols[lv][1]; px[i + 2] = cols[lv][2]; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    spriteBytes += side * side * 4;
    sprites.set(key, c);
    return c;
  }
  /** balls: [x, y, r, thinness 0..1, own number] */
  function puffs(ctx, list, pal) {
    for (const p of list) {
      const x = p[0], y = p[1], r = p[2], thin = Math.round((p[3] || 0) * 5);
      if (r < 4 || thin > 3 || x + r * 1.35 < 0 || x - r * 1.35 > 1280) continue;
      let k = 0;
      while (k < SIZES.length - 1 && r > (SIZES[k] + SIZES[k + 1]) / 2) k++;
      const c = sprite(pal, k, (((p[4] | 0) % VARS) + VARS) % VARS, thin);
      const side = c.width * r / SIZES[k];
      ctx.drawImage(c, Math.round(x - side / 2), Math.round(y - side / 2), Math.round(side), Math.round(side));
    }
  }

  let meta = null, loading = null, shrink = 1;
  const imgs = {};
  let artBytes = 0;
  function keep(im) {
    if (shrink === 1) return im;
    const c = document.createElement('canvas'); c.width = Math.round(im.width / shrink); c.height = Math.round(im.height / shrink);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, c.width, c.height);
    return c;
  }
  /** asked for on the boss day only; small = a phone */
  function load(small) {
    if (loading) return loading;
    shrink = small ? 2 : 1;
    loading = fetch(DIR + 'digger.json').then((r) => r.json()).then((j) => {
      meta = j;
      return Promise.all(Object.keys(j.frames).map((name) => new Promise((done) => {
        const im = new Image();
        im.onload = () => { const p = imgs[name] = keep(im); artBytes += p.width * p.height * 4; done(); };
        im.onerror = () => done();
        im.src = DIR + name + '.png';
      }))).then(() => {
        for (let s = 1; s <= 4; s++) for (let v = 0; v < VARS; v++) for (let thin = 0; thin < 4; thin++) sprite('DP', s, v, thin);
      });
    }).catch(() => { loading = null; });
    return loading;
  }

  function poseOf(b, o) {
    const t = b.time, back = o.state === 'back';
    const pose = root.I4DIGGER.poseOf(o);
    const spin = Math.floor(t * 20 * (back ? (o.t < 2 ? 0.28 : 0.6) : 1)) % 6;
    const teeth = root.I4DIGGER.teethOf(o);
    const a = back && o.t >= 2 ? 0.6 : 1;
    let x = o.x + a * 1.2 * Math.sin(t * 17.3), y = o.y + a * (2.6 * Math.sin(t * 21) + 1.9 * Math.sin(t * 13.7 + 1));
    if (back && !pose) y += 9 * Math.sin(o.t * 9) * Math.exp(-o.t * 1.1);
    return { name: pose || 'run_' + spin + '_' + teeth, pose: pose, x: x, y: y, teeth: teeth };
  }

  function star(ctx, x, y, r, seed, bright, far, n) {
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + rnd(seed, i, 6) * 0.8) / n, len = r * (0.55 + 0.6 * rnd(seed, i, 7)), w = r > 26 ? 4 : 2;
      for (let j = Math.floor(len * 0.35 / w); j < Math.floor(len / w); j++) {
        ctx.fillStyle = j * w < len * 0.6 ? bright : far;
        ctx.fillRect((x + Math.cos(a) * j * w) & ~1, (y + Math.sin(a) * j * w) & ~1, w, w);
      }
    }
  }

  function ring(ctx, o, x, y, t) {
    const r = root.I4DIGGER.spotOf(o).r + 4;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(24,12,16,0.85)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    if (o.prog > 0) {
      ctx.strokeStyle = o.spotT > 0 ? '#fffae4' : '#ffbe4a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, o.prog)); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd66e'; ctx.lineWidth = 3;
    for (let j = 0; j < 4; j++) {
      const a = t * 0.8 + j * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7)); ctx.lineTo(x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r + 14)); ctx.stroke();
    }
    ctx.restore();
  }

  const LOW_TOP = 260, TEAR_W = 640, TEAR_H = 32;
  let low = null, tear = null;
  function tearStrip() {
    const c = document.createElement('canvas'); c.width = TEAR_W; c.height = TEAR_H;
    const g = c.getContext('2d'), top = RAIL_TOP + 4 - TEAR_H;
    g.fillStyle = '#000';
    for (let x = 0; x < TEAR_W; x += 2) {
      let bulge = 0;
      for (let i = 0; i < 22; i++) {
        const r = 16 + 34 * rnd(51, i, 1), mid = (i + rnd(51, i, 2)) * TEAR_W / 22;
        let d = Math.abs(x - mid); d = Math.min(d, TEAR_W - d) / r;
        if (d < 1) bulge = Math.max(bulge, (6 + 12 * rnd(51, i, 3)) * Math.sqrt(1 - d * d));
      }
      const edge = RAIL_TOP - 18 + bulge;
      for (let y = top; y < RAIL_TOP + 4; y += 2) {
        const thin = 1 - (edge - y) / 10;
        if (y >= edge || y >= RAIL_TOP - 1 || thin * 0.9 > BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)]) g.fillRect(x, y - top, 2, 2);
      }
    }
    return c;
  }
  function frontDust(ctx, lists, t) {
    if (!low) { low = document.createElement('canvas'); low.width = 1280; low.height = RAIL_TOP + 4 - LOW_TOP; tear = tearStrip(); }
    const g = low.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, low.width, low.height);
    g.imageSmoothingEnabled = false; g.translate(0, -LOW_TOP);
    for (const l of lists) puffs(g, l, 'DP');
    g.globalCompositeOperation = 'destination-out';
    for (let x = Math.round((t * 240) % TEAR_W) - TEAR_W; x < 1280; x += TEAR_W) g.drawImage(tear, x, RAIL_TOP + 4 - TEAR_H);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(low, 0, LOW_TOP);
  }

  const HIT_X = 512, HIT_Y = 420;   // where the jaws reach the end of the car
  /** seconds since the teeth came down on the car (a little below 0 just before), null when it is not biting */
  function sinceBite(o) {
    const G = root.I4DATA.DIGGER;
    if (o.state === 'strike') return o.t - G.strikeSec;
    if (o.state === 'grind') return o.t;
    if (o.state === 'letgo') return G.grindSec + o.t;
    if (o.state === 'leave') return G.grindSec + G.letGoSec + o.t;
    return null;
  }
  const SPARK = ['#fff6d6', '#ffc458', '#e8702c'];
  const dot = (ctx, x, y, w, color) => { ctx.fillStyle = color; ctx.fillRect(x & ~1, y & ~1, w, w); };

  const FIRE = [['#9c2a1c', 1], ['#ee7a26', 0.68], ['#ffd25e', 0.36]];
  function flame(ctx, x, y, s, t, seed) {
    for (const [color, k] of FIRE) {
      ctx.fillStyle = color;
      for (let j = 0; j < 4; j++) {
        const lick = 0.5 + 0.5 * Math.sin(t * (11 + j * 2.7) + seed + j * 1.9);
        const h = s * (22 + 26 * lick) * (j === 1 || j === 2 ? 1 : 0.65) * k, w = s * 15 * k, bx = x + (j - 1.5) * 9 * s;
        for (let i = 0; i < h; i += 2) {
          const u = i / h, half = w * 0.5 * (1 - u * u);
          ctx.fillRect((bx + 16 * s * lick * u * u - half) & ~1, (y - i) & ~1, Math.max(2, (half * 2) & ~1), 2);
        }
      }
    }
  }

  const WOUNDS = [[170, -95], [330, 30], [236, -200]];
  function damage(ctx, o, p, t, ph) {
    const age = o.clock - (o.lowAt || 0);
    for (let n = 0; n < WOUNDS.length; n++) {
      const x = p.x + WOUNDS[n][0], y = p.y + WOUNDS[n][1];
      puffs(ctx, flow(9, ph * 1.7 + n * 0.37).map(function (v) {
        const u = v[0], m = v[1];
        return [x + R2 * (0.05 + 1.1 * u * u), y - R2 * (0.08 + 0.62 * u + 0.04 * Math.sin(m * 2.1 + n)), R2 * (0.05 + 0.11 * u), 0.1 + 0.55 * u, m];
      }).reverse(), 'DK');
      flame(ctx, x, y + 6, n === 1 ? 1.3 : 1, t, n * 2.1);
    }
    if (age < 1.3) {   // the plates falling off, and a shower of sparks
      for (let j = 0; j < 7; j++) {
        const at = WOUNDS[j % 3], g = age - 0.12 * rnd(61, j, 1);
        if (g <= 0) continue;
        const x = p.x + at[0] + (rnd(61, j, 2) * 220 - 60) * g, y = p.y + at[1] - (120 + 160 * rnd(61, j, 3)) * g + 620 * g * g, w = 22 + 18 * rnd(61, j, 4), h = 14 + 10 * rnd(61, j, 5);
        if (y > RAIL_TOP + 10) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate((rnd(61, j, 6) * 8 - 4) * g);
        ctx.fillStyle = '#221a1c'; ctx.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
        ctx.fillStyle = j % 3 === 0 ? '#c9962c' : '#6b3a32'; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = j % 3 === 0 ? '#f0c456' : '#94564a'; ctx.fillRect(-w / 2, -h / 2, w, 4);
        ctx.restore();
      }
      for (let n = 0; n < 2; n++) for (let j = 0; j < 14; j++) {
        const g = age - 0.3 * rnd(62, j, n);
        if (g <= 0 || g >= 0.7) continue;
        const a = rnd(63, j, n) * 6.28, v = 90 + 240 * rnd(64, j, n);
        dot(ctx, p.x + WOUNDS[n][0] + Math.cos(a) * v * g, p.y + WOUNDS[n][1] - Math.sin(a) * v * g + 320 * g * g, rnd(65, j, n) > 0.5 ? 4 : 2, SPARK[Math.min(2, Math.floor(g * 4))]);
      }
    }
  }

  const DEAD_SEC = 4;
  const BLASTS = [[0.15, 1], [0.55, 0], [0.95, 2], [1.45, 1]];   // [when, which wound]
  let deadOwner = null, deadAt = 0, deadTravel = 0;
  function drawDead(ctx, b, o, groundV) {
    const d = b.time - (o.diedAt || 0);
    if (deadOwner !== o) { deadOwner = o; deadAt = o.diedAt; deadTravel = 0; }
    if (b.time > deadAt) {
      deadTravel += Math.max(0, groundV || 0) * Math.max(0, b.time - Math.max(deadAt, o.diedAt + 1.8));
      deadAt = b.time;
    }
    const t = b.time, ph = t * 3.1;
    const tip = sm((d - 0.7) / 1.1), sink = 0;
    const name = d < 0.7 ? 'run_0_0' : d < 1.05 ? 's1' : d < 1.4 ? 's2' : 'g0';
    const f = meta.frames[name] || meta.frames['run_0_1'], img = imgs[name] || imgs['run_0_1'];
    const px = o.x + deadTravel, pivot = px + 250;
    if (px - f.ax > 1320) return;
    const py = o.y + (268 - o.y) * sm(d / 0.7) + (d < 0.7 ? 12 * Math.sin(d * 22) * Math.sin(d / 0.7 * Math.PI) : 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath(); ctx.rect(-200, -200, 1800, 200 + RAIL_TOP); ctx.clip();
    const smoke = [];
    for (let j = 0; j < 12; j++) {
      const u = flow(12, ph * 1.3)[j];
      smoke.push([pivot + R2 * (0.2 + 1.6 * u[0]), 400 - R2 * (0.2 + 1.3 * u[0] + 0.05 * Math.sin(u[1] * 2.3)), R2 * (0.12 + 0.28 * u[0]), 0.15 + 0.6 * u[0], u[1]]);
    }
    puffs(ctx, smoke.reverse(), 'DK');
    if (img) {
      ctx.save();
      ctx.drawImage(img, Math.round(px - f.ax), Math.round(py - f.ay), img.width * shrink, img.height * shrink);
      for (let n = 0; n < WOUNDS.length; n++) if (d > BLASTS[n][0]) flame(ctx, px + WOUNDS[n][0], py + WOUNDS[n][1] + 6, 1, t, n * 2.1);
      ctx.restore();
    }
    for (let n = 0; n < BLASTS.length; n++) {
      const e = d - BLASTS[n][0], w = WOUNDS[BLASTS[n][1]];
      if (e >= 0 && e < 0.3) star(ctx, n === 0 ? px + 20 : px + w[0] - 40, n === 0 ? py - 14 : py + w[1] + 90 * tip, 46 + 200 * e, n + 2, '#fff6d6', '#ffb042', 11);
    }
    const thin = 0;
    frontDust(ctx, [belt(px - R2 * 0.9 - 60 * tip, Math.min(1340, px + R2 * 3), 500, R2 * (0.20 + 0.12 * tip), R2 * (0.36 + 0.14 * tip), 0.66, 4, 0.55, ph * 1.25)
      .map((q) => [q[0], q[1], q[2], thin, q[4]]),
      belt(px - R2, 1330, 503, R2 * 0.10, R2 * 0.20, 0.7, 5, 0.40, ph * 1.25).map((q) => [q[0], q[1], q[2], thin, q[4]])], t);
    ctx.restore();
  }

  let gsBody = 0, gsY = 268, gsAt = -1, gsOwner = null;
  const soilTrail = Array.from({ length: 48 }, (_, i) => ({ x: 0, age: 2, seed: i, ball: [0, 0, 0, 0, i] }));
  const soilBalls = [], frontBall = [[0, 0, 0, 0, 0]], soilCols = ['#43332e', '#6f4d35', '#a77d52', '#d2ae78'];
  let soilOwner = null, soilAt = -1, soilNext = 0, soilGap = 0, soilLive = false;
  function soil(ctx, b, o, vg) {
    if (soilOwner !== o) { soilOwner = o; soilAt = b.time; soilNext = 0; soilGap = 0; soilLive = false; for (const p of soilTrail) p.age = 2; }
    if (!soilLive && o.sink <= 0.08) { soilAt = b.time; return; }
    const dt = Math.max(0, Math.min(0.1, b.time - soilAt));
    if (dt > 0) {
      for (const p of soilTrail) { p.age += dt; p.x += Math.max(0, vg || 0) * dt; }
      if (o.sink > 0.08) {
        soilGap += dt;
        if (soilGap >= 0.045) {
          soilGap %= 0.045;
          const p = soilTrail[soilNext++ % soilTrail.length];
          p.age = 0; p.x = o.x + 20; p.seed = soilNext + o.charge * 37; soilLive = true;
        }
      } else soilGap = 0;
      soilAt = b.time;
    }
    soilBalls.length = 0; soilLive = false;
    ctx.save();
    for (const p of soilTrail) {
      if (p.age > 1.6 || p.x > 1400) continue;
      soilLive = true;
      const fade = 1 - sm((p.age - 0.8) / 0.8), w = 38 + Math.floor(rnd(p.seed, 1, 2) * 10) * 2, x = p.x & ~1;
      ctx.globalAlpha = fade;
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = soilCols[j]; ctx.fillRect(x - w / 2 + j * 2, 496 - j * 2, w - j * 6, 2);
      }
      const q = p.ball;
      q[0] = p.x; q[1] = 490 - p.age * 18 - rnd(p.seed, 2, 1) * 12;
      q[2] = 14 + 14 * rnd(p.seed, 3, 1) + p.age * 9; q[3] = sm((p.age - 0.25) / 1.1) * 0.8; q[4] = p.seed;
      soilBalls.push(q);
    }
    ctx.globalAlpha = 1; puffs(ctx, soilBalls, 'DP');
    if (o.sink > 0.08) {
      const q = frontBall[0];
      q[0] = o.x + 20; q[1] = 490; q[2] = (32 + 6 * Math.sin(o.t * 12)) * Math.min(1, o.sink * 3); q[3] = 0; q[4] = o.charge;
      puffs(ctx, frontBall, 'DP');
    }
    ctx.restore();
  }
  function draw(ctx, b, groundV) {
    const o = b.boss;
    if (!o) return;
    if (!meta) { if (!o.dead) load(); return; }
    if (o.dead) { drawDead(ctx, b, o, groundV); return; }
    const t = b.time, ph = t * 3.1, DG = root.I4DIGGER;
    const p = poseOf(b, o);
    const f = meta.frames[p.name] || meta.frames['run_0_1'], img = imgs[p.name] || imgs['run_0_1'];
    const want = p.pose ? (SHIFT[p.pose[0]] || 0) : 0;
    if (gsOwner !== o) { gsOwner = o; gsAt = -1; gsY = p.y; }
    if (t !== gsAt) { const k = gsAt < 0 || t - gsAt > 0.5 || t < gsAt ? 1 : 1 - Math.exp(-(t - gsAt) / 0.1); gsBody += (want - gsBody) * k; gsY += (p.y - gsY) * k; gsAt = t; }
    const cx = p.x + gsBody, cy = p.y;
    const lx = p.x + f.spot[0], ly = p.y + f.spot[1];
    const back = o.state === 'back', e = back ? o.t : 0, hot = back || o.low || (o.state === 'rest' && o.restFor === root.I4DATA.DIGGER.restBack);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.beginPath(); ctx.rect(-200, -200, 1800, 200 + RAIL_TOP); ctx.clip();
    soil(ctx, b, o, groundV);
    if (o.sink >= 0.98) { ctx.restore(); ctx.restore(); return; }
    const contact = Math.min(500, gsY + f.h - f.ay + 12), depth = sm((gsY - 210) / 145);
    puffs(ctx, mixed(flow(34, ph * 1.6).map(function (v) {
      const u = v[0], m = v[1];
      return [cx - R2 * 0.25 + u * R2 * 4.2, contact - R2 * (0.12 + 0.10 * rnd(11, m, 1)), R2 * (0.26 + 0.20 * rnd(11, m, 2)) * (0.5 + 0.5 * sm(u * 9)) * (0.85 + depth * 0.35), 0.10 + 0.35 * u * rnd(11, m, 3), m];
    })), 'DB');
    const smoke = [];
    for (let n = 0; n < f.pipes.length; n++) {
      const sx = p.x + f.pipes[n][0], sy = cy + f.pipes[n][1];
      for (const v of flow(15, ph * 1.5 + n * 0.5)) {
        const d = v[0] * 15, m = v[1];
        smoke.push([sx + R2 * (0.02 + 0.15 * d + 0.008 * d * d), sy - 6 - R2 * (0.13 * Math.sqrt(d) + 0.05 * Math.sin(m * 2.1 + n)), R2 * (0.060 + 0.019 * d), Math.max(0, 0.06 * (d - 6)), m]);
      }
    }
    puffs(ctx, smoke.sort((a, c) => c[0] - a[0]), hot ? 'DK' : 'DS');
    if (img) {
      ctx.save();
      const ix = Math.round(p.x - f.ax), iy = Math.round(p.y - f.ay), iw = img.width * shrink, ih = img.height * shrink;
      ctx.drawImage(img, ix, iy, iw, ih);
      if (o.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22; ctx.drawImage(img, ix, iy, iw, ih); }
      ctx.restore();
    }
    if (o.low) damage(ctx, o, p, t, ph);
    puffs(ctx, flow(8, ph * 0.9).map(function (v) {
      const u = v[0], m = v[1];
      return [cx + R2 * (1.45 + 4.0 * u), cy - R2 * (0.92 + 0.10 * Math.sin(m * 1.9)), R2 * (0.13 + 0.05 * Math.sin(m * 2.7 + 1)) * sm(u * 6), 0.25 + 0.4 * u, m];
    }), 'DB');
    if (o.spotT > 0) {
      const h = Math.floor(t * 15), c = Math.floor(t * 60) % 3, shut = p.teeth >= 3;
      const x = lx - R2 * (shut ? 0.42 : 0) + R2 * 0.16 * (rnd(31, h, 1) - 0.5), y = ly + R2 * 0.22 * (rnd(31, h, 2) - 0.5);
      if (shut) star(ctx, x, y, 9 + 5 * c, h, '#d6cec4', '#968a86', 5);
      else star(ctx, x, y, 16 + 11 * c, h, '#fff6d6', '#ffb042', 9);
    }
    if (back && e < 0.55) {
      const burst = [];
      for (let j = 0; j < 9; j++) {
        const k = 0.5 + 0.6 * rnd(77, j, o.push);
        burst.push([lx + Math.cos(j * 0.7) * R2 * (0.12 + 0.75 * sm(e / 0.5)) * k, ly - Math.sin(j * 0.7) * R2 * (0.12 + 0.7 * sm(e / 0.5)) * k,
                    R2 * (0.30 - 0.20 * e / 0.55) * (0.7 + 0.5 * rnd(77, j, 9)), Math.max(0, (e - 0.3) * 2.5), j]);
      }
      puffs(ctx, burst, 'FR');
      star(ctx, lx, ly, 60 + 190 * e, 3, '#fff6d6', '#ffb042', 13);
    }
    if (back) {
      for (let j = 0; j < 26; j++) {
        const g = e - 0.5 * rnd(78, j, 1);
        if (g <= 0 || g >= 0.8) continue;
        const x = lx - R2 * (1.9 * rnd(78, j, 2) - 0.7) * g * 1.6, y = ly - R2 * (1.4 * rnd(78, j, 3) + 0.2) * g * 1.8 + 460 * g * g, w = rnd(78, j, 4) > 0.5 ? 4 : 2;
        ctx.fillStyle = ['#fff6d6', '#ffc458', '#e8702c'][Math.min(2, Math.floor(g * 3.6))];
        ctx.fillRect(x & ~1, y & ~1, w, w);
      }
      const k = Math.min(1, (e - 0.2) / 0.5) * (1 - sm((e - DG_STAGGER() + 0.1) / 0.7));
      if (k > 0.05) puffs(ctx, flow(9, ph * 1.1).map(function (v) {
        const u = v[0], m = v[1];
        return [lx - R2 * 0.1 + R2 * 1.5 * u, ly - R2 * (0.25 + 0.95 * Math.sqrt(u) + 0.06 * Math.sin(m * 2.3)), R2 * (0.09 + 0.20 * u) * k, 0.1 + 0.55 * u, m];
      }).reverse(), 'DK');
    }
    const fx = cx - R2 * 0.62, front = belt(fx, 1330, 500, R2 * 0.09, R2 * 0.165, 0.60, 4, 0.55, ph * 1.25);
    for (const b of front) b[1] -= b[2] * 0.3 * sm((b[0] - fx) / (1330 - fx));
    for (let j = 0; j < 4; j++) front.push([cx - R2 * (1.02 - 0.14 * j), 500 - R2 * (0.05 + 0.018 * j + 0.012 * Math.sin(t * 17 + j * 2)), R2 * (0.085 + 0.012 * j), 0, j]);
    frontDust(ctx, [front.concat(belt(cx - R2 * 1.04, 1330, 503, R2 * 0.07, R2 * 0.13, 0.66, 5, 0.40, ph * 1.25)),
                    belt(cx - R2 * 1.08, 1320, 500, R2 * 0.045 + 3, R2 * 0.085 + 4, 0.98, 6, 0.5, ph * 2.6)], t);
    const since = sinceBite(o);
    if (since !== null && since >= -0.05 && since < 0.7) {
      const q = since + 0.05, g = sm(q / 0.45), hit = [];
      for (let j = 0; j < 22; j++) {
        const s = rnd(95, j, 1) * 2 - 0.9;
        hit.push([640 + s * 190 * (0.35 + 0.65 * g), 500 - (30 + 120 * rnd(95, j, 2)) * (1 - Math.abs(s) * 0.5) * g + 60 * q * q, R2 * (0.07 + 0.08 * rnd(95, j, 3)) * (1.1 - 0.5 * q), Math.max(0, (q - 0.25) * 1.7), j]);
      }
      puffs(ctx, hit, 'DP');
    }
    const raised = !!p.pose && (p.pose[0] === 'r' || p.pose[0] === 'h');
    for (let j = 0; j < 110; j++) {
      const T = t * (1.5 + rnd(41, j, 1)) + rnd(41, j, 2), c = Math.floor(T), u = T - c, w = 2 + 2 * Math.floor(rnd(42, j, c) * 2.6), z = rnd(43, j, c);
      let x, y;
      if (raised && j % 5 < 3) { x = lx - R2 * 0.55 + R2 * 1.3 * z; y = ly + R2 * 0.62 + 40 * u + 300 * u * u; }
      else if (j % 5 < 3) { x = cx - R2 * (0.30 + 1.05 * u * (0.5 + 0.6 * z)); y = GY - R2 * (0.05 + (1.1 + 0.8 * z) * u * (1 - u) * 1.7); }
      else { x = cx + R2 * (0.1 + 3.2 * u); y = cy - R2 * (0.72 + 0.36 * z); }
      if (x < 548 || y > 498 || y < 60 || x > 1284) continue;
      ctx.fillStyle = STONE[2 + Math.floor(rnd(44, j, c) * 3)];
      ctx.fillRect(x & ~1, y & ~1, w + (j % 5 > 2 ? 4 : 0), w);
    }
    ctx.restore();
    ctx.restore();
  }
  const DG_STAGGER = () => root.I4DATA.DIGGER.staggerSec;

  function redSign(ctx, x, y, size, q, t) {
    const r = size * (1.02 - 0.36 * q), i = Math.floor(t * 20), color = i % 4 < 2 || q < 0.6 ? '#ff4a3a' : '#ffceb4';
    const pts = [];
    for (let j = 0; j < 144; j++) {
      if (j % 36 >= 25) continue;
      const a = 2 * Math.PI * (j / 144 + t * 0.06);
      pts.push([Math.floor(x + Math.cos(a) * r) & ~1, Math.floor(y + Math.sin(a) * r) & ~1]);
    }
    for (const [z, c] of [[8, '#220a10'], [5, color], [1, '#ffd6c4']]) {
      ctx.fillStyle = c;
      for (const p of pts) ctx.fillRect(p[0] - z, p[1] - z, z * 2, z * 2);
    }
    for (let j = 0; j < 3; j++) {
      const ax = 566 + j * 22;
      ctx.fillStyle = 2 - Math.floor(i / 3) % 3 === j ? color : '#962826';
      ctx.beginPath(); ctx.moveTo(ax, 470); ctx.lineTo(ax + 12, 460); ctx.lineTo(ax + 12, 480); ctx.closePath(); ctx.fill();
    }
  }

  function drawOver(ctx, b, bobY, flashK) {
    const o = b.boss;
    if (!o || o.dead || !meta) return;
    const DG = root.I4DIGGER, G = root.I4DATA.DIGGER, t = b.time, p = poseOf(b, o);
    const f = meta.frames[p.name] || meta.frames['run_0_1'];
    const s = DG.spotOf(o), underground = o.sink > 0 && s.y === o.moundY;
    const lx = underground ? s.x : p.x + f.spot[0], ly = underground ? s.y : p.y + f.spot[1];
    ctx.save();
    const size = Math.min(R2, (Math.max(o.by - 80, b.markMinY || 0) - (b.viewTop || 0) - 10) / 1.02);
    if (o.state === 'mark') redSign(ctx, lx, ly, size, Math.min(1, o.t / G.markSec), t);
    if (DG.lit(o)) ring(ctx, o, lx, ly, t);
    else root.I4MARKVIEW.drawAmber(ctx, lx, ly, s.r + 20, t, o.state === 'back');
    if (o.stunT > 0) {   // 섬광탄: little stars going round the head
      for (let j = 0; j < 3; j++) {
        const a = t * 5 + j * 2.094, x = lx + Math.cos(a) * 66, y = ly - 62 + Math.sin(a) * 16;
        star(ctx, x, y, 13, j + 3 * Math.floor(t * 10), '#fff6d6', '#ffd66e', 5);
      }
    }
    const e = sinceBite(o);
    if (e !== null && e >= 0 && e < G.grindSec + 0.2) {
      const hx = HIT_X, hy = HIT_Y + (bobY || 0), i = Math.floor(t * 20);
      if (e < 0.35) star(ctx, hx, hy, 70 + 170 * e, 12, '#fff6d6', '#ffb042', 14);
      if (i % 2 && e < G.grindSec) star(ctx, hx + Math.round(10 * Math.sin(i)), hy + Math.round(14 * Math.cos(i * 1.7)), 26, i, '#fff6d6', '#ffb042', 7);
      for (let j = 0; j < 46; j++) {
        const T = t * 2.6 + rnd(91, j, 1), c = Math.floor(T), g = T - c;
        if (T / 2.6 - (t - e) < -0.1) continue;   // nothing that left before the teeth landed
        const a = Math.PI * (0.55 + 0.75 * rnd(92, j, c)), v = 120 + 260 * rnd(93, j, c);
        dot(ctx, hx + Math.cos(a) * v * g, hy - Math.sin(a) * v * g + 260 * g * g, rnd(94, j, c) > 0.6 ? 4 : 2, SPARK[Math.min(2, Math.floor(g * 3.2))]);
      }
      if (e < 0.10 && flashK > 0) { ctx.fillStyle = 'rgba(255,236,214,' + (0.24 * flashK).toFixed(3) + ')'; ctx.fillRect(0, 0, 1280, 720); }
    }
    ctx.restore();
  }

  root.I4DIGGERVIEW = { load: load, draw: draw, drawOver: drawOver, puffs: puffs,stats: () => ({ artBytes: artBytes, spriteBytes: spriteBytes, sprites: sprites.size, ready: !!meta && Object.keys(imgs).length }) };
})(window);
