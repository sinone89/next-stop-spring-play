(function (root) {
  'use strict';
  const DIR = 'assets/bosses/raidtrain/';
  const CARS = ['end', 'howitzer', 'missile', 'engine'];
  const HEADS = [45, 20, 0, -25, -50, -75, 68, 58, 32, 8, -12, -38, -62];   // 미사일과 꼬리 불이 있는 방향
  const SHELLS = [40, 26, 12, -2, -16, -30, -44, -58];
  const BEDS = { end: [1330, 1600], howitzer: [1090, 1330], missile: [830, 1090], engine: [548, 830] };
  const LAND = 440, LAND_Y = 405;   // 큰 포가 떨어지는 자리
  const WEAK = ['turret', 'missile', 'gun', 'furnace'], visibleMarks = [];

  let meta = null, loading = null, artBytes = 0;
  let sheets = [];
  /** 29일째 준비 화면 무렵부터 미리 받는다 */
  function load() {
    if (loading) return loading;
    loading = fetch(DIR + 'raidtrain.json').then((r) => r.json()).then((j) => Promise.all(j.sheets.map((file) => new Promise((done, fail) => {
      const im = new Image();
      im.onload = () => done(im);
      im.onerror = fail;
      im.src = DIR + file;
    }))).then((ims) => {
      sheets = ims; meta = j;
      artBytes = ims.reduce((s, im) => s + im.width * im.height * 4, 0);
    })).catch(() => { loading = null; });
    return loading;
  }
  /** 싸움이 끝나면 놓아준다 */
  function release() { meta = null; loading = null; sheets = []; artBytes = 0; farArt = {}; }

  const R = () => root.I4RAID;
  const attack = (o, id) => R().attackOf(o, id);
  const G = () => root.I4DATA.RAIDTRAIN;
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  const nearest = (list, v) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);

  function baseOf(name) {
    const C = meta.cars;
    let m = /^(car|wh)_([a-z]+)/.exec(name);
    if (m) return C[m[2]].base;
    if (/^(door|fire|tur|tip)_/.test(name)) return C.engine.base;
    if (/^(mis|glow68)_/.test(name)) return C.missile.base;
    return C.howitzer.base;   // gun_*, charge*
  }
  function put(ctx, name, dx, dy) {
    const f = meta.frames[name];
    if (!f) return;
    const b = baseOf(name);
    ctx.drawImage(sheets[f[0]], f[1], f[2], f[3], f[4], Math.round(b[0] - f[5] + dx), Math.round(b[1] - f[6] + (dy || 0)), f[3], f[4]);
  }
  function at(ctx, name, x, y) {
    const f = meta.frames[name];
    if (!f) return;
    ctx.drawImage(sheets[f[0]], f[1], f[2], f[3], f[4], Math.round(x - f[5]), Math.round(y - f[6]), f[3], f[4]);
  }
  function flashed(ctx, k, name, dx, dy) {
    put(ctx, name, dx, dy);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.45 * k;
    put(ctx, name, dx, dy);
    ctx.restore();
  }
  const puffs = (ctx, list, pal) => root.I4DIGGERVIEW.puffs(ctx, list, pal);

  const STEP = 0.07, LIFE = 1.5;   // 덩어리 사이 시간, 한 덩어리가 보이는 시간(초)
  const PIPES = [{ dy: 16, size: 0.8, beat: 0.62, rise: 44, reach: 0.82 }, { dy: 18, size: 1, beat: 0.47, rise: 72, reach: 1 }];
  const SMOKE = { x: 816, y: 4, w: 464, h: 176 };   // 연기를 칠하는 네모 (게임 좌표)
  const KEYS = [[34, 22, 22], [52, 34, 30], [70, 48, 42], [88, 64, 52], [110, 82, 66], [134, 104, 86], [156, 128, 112]];
  const TONES = Array.from({ length: 49 }, (_, i) => {
    const at = i / 8, k = Math.min(KEYS.length - 2, Math.floor(at));
    return KEYS[k].map((v, j) => Math.round(v + (KEYS[k + 1][j] - v) * (at - k)));
  });
  const luck = (n, k) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  /** 지금 보이는 덩어리들 [x, y, r, 나이 0..1, 밝은 배가 있는지] 를 out 에 더한다 */
  function chimneyBalls(out, x, y, t, seed) {
    const P = PIPES[seed];
    for (let n = Math.ceil((t - LIFE) / STEP); n <= Math.floor(t / STEP); n++) {
      const born = n * STEP, u = (t - born) / LIFE, m = n * 2 + seed;
      if (!(u >= 0 && u < 1)) continue;
      const beat = born / P.beat + seed * 0.37, k = Math.floor(beat), at = beat - k, own = luck(k, seed + 20);
      const chuff = at < 0.5 ? Math.sin(at * 2 * Math.PI) : 0;
      const swell = Math.min(1, 0.2 + u * 5);   // 갓 나온 연기는 가늘고, 올라가면서 부푼다
      const r = (7.5 + 15 * Math.pow(u, 0.65)) * (0.77 + chuff * (0.22 + 0.42 * own) * swell + 0.22 * luck(m, 2)) * P.size;
      const bx = x + 290 * P.reach * Math.pow(u, 1.45) + (luck(m, 3) - 0.5) * 24 * u;
      const sway = own + (luck(k + 1, seed + 20) - own) * at * at * (3 - 2 * at);
      const by = y - r * 0.55 - (1 - Math.pow(1 - u, 1.9)) * P.rise + ((luck(m, 4) - 0.5) * 12 + (sway - 0.5) * 32) * Math.min(1, u * 1.6);
      const gone = Math.max(0, (u - 0.68) / 0.32) * (luck(m, 5) < 0.4 ? 1.35 : 1);
      if (gone < 1) out.push([bx, by, r * Math.pow(1 - gone, 1.3), u, chuff > 0.8 && m % 3 === 0]);
      if (gone > 0) {
        for (let j = 0; j < 2 && gone < 1.3; j++) {
          const way = luck(m, 7 + j) * Math.PI * 2, far = r * (0.4 + 0.5 * gone), small = r * (0.44 - 0.1 * j) * (1 - gone / 1.45);
          const fx = bx + Math.cos(way) * far * 1.3, fy = by + Math.sin(way) * far * 0.55;
          out.push([fx, fy, small, u, false]);
          for (let q = 1; q <= 2; q++) {   // 조각도 동그라미 하나가 아니라 울퉁불퉁한 작은 뭉치
            const turn = luck(m, 11 + j * 2 + q) * Math.PI * 2;
            out.push([fx + Math.cos(turn) * small * 0.95, fy + Math.sin(turn) * small * 0.6, small * (0.75 - 0.15 * q), u, false]);
          }
        }
      } else if (u > 0.07 && (r > 15 || luck(m, 6) < 0.34)) {   // 줄기 위아래로 불룩 나온 배. 큰 덩어리는 늘 붙여 동그랗지 않게
        const way = Math.PI * (luck(m, 8) < 0.68 ? -0.5 : 0.5) + (luck(m, 9) - 0.6) * (r > 15 ? 2.2 : 1.1);
        const out_ = r > 15 ? 0.92 : 0.82, size = r * (r > 15 ? 0.32 + 0.22 * luck(m, 10) : 0.44 + 0.26 * luck(m, 10));
        out.push([bx + Math.cos(way) * r * out_, by + Math.sin(way) * r * out_, size, u + 0.001, true]);
      }
    }
  }
  let smoke = null;
  function disc(lv, al, x, y, r, level, alpha) {
    const W = SMOKE.w, H = SMOKE.h;
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(H - 1, Math.floor(y + r)); j++) {
      const half = Math.sqrt(Math.max(0, r * r - (j - y) * (j - y)));
      const a = Math.max(0, Math.round(x - half)), b = Math.min(W, Math.round(x + half));
      if (b <= a) continue;
      lv.fill(level, j * W + a, j * W + b);
      if (alpha) al.fill(alpha, j * W + a, j * W + b);
    }
  }
  function chimneys(ctx, dx, bob, t, top) {   // top: the first row that shows (a phone cuts the rows above it)
    if (typeof document === 'undefined' || !meta.smoke) return;
    const W = SMOKE.w, H = SMOKE.h;
    if (!smoke) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), img = g.createImageData(W, H);
      smoke = { c, g, img, px: new Uint32Array(img.data.buffer), lv: new Uint8Array(W * H), al: new Uint8Array(W * H) };
    }
    const { lv, al, px } = smoke, balls = [];
    al.fill(0);
    for (let i = 0; i < 2; i++) chimneyBalls(balls, meta.smoke[i][0] - SMOKE.x, meta.smoke[i][1] + PIPES[i].dy + bob - SMOKE.y, t, i);
    if (top) for (const p of balls) {
      p[2] = Math.min(p[2], 22);
      p[1] = Math.max(p[1], top - SMOKE.y + p[2] * 0.7 + p[3] * 10 + Math.sin(p[3] * 14 - t * 3) * 4);
    }
    balls.sort((a, b) => b[3] - a[3]);   // 새 연기가 위
    for (const [x, y, r, u, lit] of balls) {
      if (r < 2.5) continue;
      const level = 7 + Math.round(Math.min(1, u / 0.8) * 30);                         // 뒤로 갈수록 밝고
      const alpha = 255 - Math.round(Math.max(0, Math.min(1, (u - 0.4) / 0.5)) * 12) * 8;   // 옅어진다
      disc(lv, al, x, y, r, level, alpha);
      if (lit && r > 6) {   // 앞으로 나온 덩어리: 왼쪽 위에 초승달 모양 빛
        disc(lv, al, x - r * 0.1, y - r * 0.13, r * 0.8, level + 5, 0);
        disc(lv, al, x + r * 0.05, y + r * 0.09, r * 0.74, level, 0);
      }
    }
    px.fill(0);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const a = al[i];
      if (!a) continue;
      let v = lv[i];
      if (x < 2 || y < 3 || !al[i - 3 * W - 2]) v += 12;                 // 위 테두리
      else if (x < 4 || y < 7 || !al[i - 7 * W - 4]) v += 6;
      else if (y + 6 >= H || !al[i + 6 * W + 2]) v -= 7;                 // 아래 그늘
      const c = TONES[v < 0 ? 0 : v > 48 ? 48 : v];
      px[i] = ((a << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
    }
    smoke.g.putImageData(smoke.img, 0, 0);
    ctx.drawImage(smoke.c, SMOKE.x + dx, SMOKE.y);
  }
  function wheelDust(ctx, t, dx) {
    const list = meta.wheel_dust_x, balls = [];
    for (let i = 0; i < list.length; i++) {
      const u = (t * 3 + i * 0.37) % 1;
      balls.push([list[i] + dx + u * 46, 458 - u * 6, 7 + u * 7, 0.2 + u * 0.5, i]);
    }
    puffs(ctx, balls, 'DB');
  }
  function shadow(ctx, x0, x1) {
    if (x0 > 1290 || x1 < -10) return;
    ctx.fillStyle = 'rgba(14,7,12,0.26)';
    for (const pad of [8, -6]) {
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2, 453, (x1 - x0) / 2 + pad, 11 + pad * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const FAR = { dx: 30, dy: -17, top: 400, tint: 'rgba(10,4,8,0.34)' };   // dy: 바퀴 바닥이 옆 선로의 뒤 레일(437)에 닿는 높이
  const UNDER = { end: [1262, 1508], howitzer: [1068, 1256], missile: [924, 1052], engine: [650, 888] };   // 바퀴가 놓인 폭
  let farArt = {};   // darkened wheel frames, made once per name
  function farWheel(name) {
    if (name in farArt) return farArt[name];
    const f = meta.frames[name], doc = root.document;
    if (!f || !doc) return null;
    const b = baseOf(name), cut = Math.max(0, FAR.top - (b[1] - f[6]));   // only the wheel rows, not the bits drawn over the car
    const c = doc.createElement('canvas'); c.width = f[3]; c.height = f[4] - cut;
    const g = c.getContext('2d');
    g.drawImage(sheets[f[0]], f[1], f[2] + cut, f[3], f[4] - cut, 0, 0, f[3], f[4] - cut);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = FAR.tint; g.fillRect(0, 0, c.width, c.height);
    return (farArt[name] = { c, x: b[0] - f[5], y: b[1] - f[6] + cut });
  }
  function underside(ctx, car, name, dx, dy) {
    const x = UNDER[car][0] + dx, w = UNDER[car][1] - UNDER[car][0];
    if (x > 1290) return;
    ctx.fillStyle = 'rgba(24,11,17,0.82)'; ctx.fillRect(x, 396 + dy, w, 32);
    ctx.fillStyle = 'rgba(24,11,17,0.42)'; ctx.fillRect(x, 428 + dy, w, 8);
    ctx.fillStyle = '#3b252c'; ctx.fillRect(x, 415 + dy, w, 6);
    ctx.fillStyle = '#6b474b'; ctx.fillRect(x, 415 + dy, w, 1);
    const f = farWheel(name);
    if (f) ctx.drawImage(f.c, f.x + dx + FAR.dx, f.y + dy + FAR.dy);
  }

  function brokenPose(o, p, head) {
    const since = o.clock - p.diedAt;
    return head + (since < 0.25 ? 1 : since < 0.55 ? 2 : 3);
  }
  function turretPose(o) {
    const p = o.parts.turret, a = attack(o, 'turret');
    if (p.dead) return brokenPose(o, p, 'tur_dead');
    if (!a || a.id !== 'turret') return 'tur_idle';
    if (a.canceled != null) { const s = a.t - a.canceled; return s < 0.15 ? 'tur_aim2' : s < 0.3 ? 'tur_aim1' : 'tur_idle'; }
    const c = G().turret;
    if (a.t < 0.4) return a.t < 0.15 ? 'tur_aim1' : a.t < 0.3 ? 'tur_aim2' : 'tur_aim3';
    for (let n = 0; n < c.shots.length; n++) {
      const s = a.t - (a.sec + n * 0.25);
      if (s >= 0 && s < 0.16) return 'tur_fire' + (n + 1) + (s < 0.08 ? 1 : 2);
    }
    const end = a.sec + 0.9;
    return a.t < end ? 'tur_aim3' : a.t < end + 0.15 ? 'tur_aim2' : a.t < end + 0.3 ? 'tur_aim1' : 'tur_idle';
  }
  const TILT = [[1.22, 52], [1.45, 60], [1.64, 71], [1.78, 68]];
  function missilePose(o) {
    const p = o.parts.missile, a = attack(o, 'missile'), c = G().missile;
    if (p.dead) return brokenPose(o, p, 'mis_dead');
    if (!a || a.id !== 'missile') return 'mis_n4';
    const left = Math.max(0, 4 - a.shot), t = a.t;
    if (a.canceled != null) {
      const s = t - a.canceled;
      if (!a.shot) return t < TILT[0][0] ? 'mis_n4' : s < 0.3 ? 'mis_a60_n4' : s < 0.6 ? 'mis_a52_n4' : 'mis_n4';
      return s < 0.3 ? 'mis_a68_n' + left : s < 0.6 ? 'mis_n0' : s < 0.9 ? 'mis_rise1' : s < 1.2 ? 'mis_rise2' : 'mis_n4';
    }
    if (t < TILT[0][0]) return 'mis_n4';
    if (t < c.shots[0]) { let ang = 52; for (const k of TILT) if (t >= k[0]) ang = k[1]; return 'mis_a' + ang + '_n4'; }
    if (t < 4.3) {
      if (!a.shot) return 'mis_a68_n4';
      return 'mis_a68_n' + left + (t - c.shots[a.shot - 1] < 0.13 ? 'b' : '');
    }
    return t < 4.6 ? 'mis_a68_n0' : t < 4.9 ? 'mis_a60_n0' : t < 5.2 ? 'mis_a52_n0' : t < 5.8 ? 'mis_n0' : t < 6.05 ? 'mis_rise1' : t < 6.3 ? 'mis_rise2' : 'mis_n4';
  }
  const RAISE = [[0, 'gun_rest'], [0.2, 'gun_a27'], [0.4, 'gun_a33'], [0.6, 'gun_a39'], [0.8, 'gun_a42'], [0.95, 'gun_a47'], [1.15, 'gun_a42'], [1.3, 'gun_a44']];
  const step = (list, t) => { let v = list[0][1]; for (const k of list) if (t >= k[0]) v = k[1]; return v; };
  function gunPose(o) {
    const p = o.parts.gun, a = o.atk, c = G().gun;
    if (p.dead) return { name: brokenPose(o, p, 'gun_dead'), gx: 0, charge: 0 };
    if (!a || a.id !== 'gun') return { name: 'gun_rest', gx: 0, charge: 0 };
    if (a.canceled != null) return { name: step([[0, 'gun_a39'], [0.08, 'gun_a33'], [0.16, 'gun_rest'], [0.34, 'gun_a27'], [0.48, 'gun_rest']], a.t - a.canceled), gx: 0, charge: 0 };
    if (!a.shot) {
      const s = a.t - 1.4;
      return { name: step(RAISE, a.t), gx: a.t >= 2 ? (Math.floor(a.t * 24) % 2) : 0, charge: s < 0 ? 0 : s < 0.45 ? 1 : s < 0.95 ? 2 : 3 };
    }
    const s = a.t - c.sec;
    const name = s < 0.8 ? 'gun_a44_r' + (s < 0.08 ? 1 : s < 0.2 ? 2 : s < 0.36 ? 3 : s < 0.56 ? 4 : 5)
      : step([[0, 'gun_a44'], [1.4, 'gun_a39'], [1.65, 'gun_a33'], [1.9, 'gun_a27'], [2.15, 'gun_rest']], s);
    return { name: name, gx: 0, charge: 0 };
  }
  const TUBE = [-33, -11, 11, 33], D68 = [-Math.cos(68 * Math.PI / 180), -Math.sin(68 * Math.PI / 180)], N68 = [Math.sin(68 * Math.PI / 180), -Math.cos(68 * Math.PI / 180)];
  function tube(i, s, dx) {
    const o = TUBE[i];
    return { x: 987.9 + D68[0] * (14 + s) + N68[0] * o + 0.34 * 8 + dx, y: 245.9 + D68[1] * (14 + s) + N68[1] * o + 0.2 * 8 - 4 };
  }
  function howitzerDip(a) {
    if (!a || a.id !== 'gun' || !a.shot) return 0;
    const s = a.t - G().gun.sec;
    return s < 0.08 ? 3 : s < 0.2 ? 2 : s < 0.34 ? 1 : 0;
  }

  function backblast(ctx, o) {
    const a = attack(o, 'missile');
    if (!a || a.id !== 'missile') return;
    for (const q of a.missiles) {
      const s = a.t - q.t0;
      if (s < 0 || s > 0.12) continue;
      const r = tube(3 - q.k % 4, -46, o.dx);
      at(ctx, 'tail_68_' + (Math.floor(a.t * 24) % 6), r.x, r.y);
    }
  }
  function draw(ctx, b, opt) {
    const o = b.boss;
    if (!o || !meta) { if (o && !o.dead) load(); return; }
    if (o.dead) { drawDead(ctx, b, o, opt); return; }
    const t = b.time, dx = Math.round(o.dx), a = o.atk, k = opt.flashK;
    if (dx > 760) return;
    const bob = CARS.map((c, i) => [0, 1, 0, -1][(Math.floor(t * 8) + i) % 4]);
    bob[1] += howitzerDip(a);
    if (a && a.id === 'missile' && a.t >= 1.78 && a.t < 1.86) bob[2] += 1;
    const wh = Math.floor(t * 24) % 6, F = o.parts.furnace;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    for (const c of CARS) shadow(ctx, BEDS[c][0] + dx, BEDS[c][1] + dx);
    for (const c of CARS) underside(ctx, c, 'wh_' + c + '_' + wh, dx, 0);   // all first, so no far wheel lands on a neighbour
    for (let i = 0; i < 4; i++) {
      const c = CARS[i];
      put(ctx, 'car_' + c, dx, bob[i]);
      if (c === 'engine' && o.door) {
        const open = o.state === 'open' ? o.t - G().open.doorAt : 1;
        const d = open < 0.3 ? 1 : Math.floor(open * 5) % 2 ? 2 : 3;
        flashed(ctx, F.flash > 0 ? k : 0, 'door_' + d, dx, bob[i]);
        put(ctx, 'fire_' + d + '_' + (Math.floor(t * 12) % 6), dx, bob[i]);
      }
      put(ctx, 'wh_' + c + '_' + wh, dx, 0);
    }
    flashed(ctx, o.parts.turret.flash > 0 ? k : 0, turretPose(o), Math.round(o.parts.turret.x - G().parts.turret.x), bob[3]);
    backblast(ctx, o);
    flashed(ctx, o.parts.missile.flash > 0 ? k : 0, missilePose(o), dx, bob[2]);
    const gp = gunPose(o);
    flashed(ctx, o.parts.gun.flash > 0 ? k : 0, gp.name, dx + gp.gx, bob[1]);
    if (a && a.id === 'missile' && a.canceled == null && a.t >= 1.9 && a.t < 3.5 && !o.parts.missile.dead) {
      const lv = a.t < 2.04 ? 1 : a.t < 2.18 ? 2 : 3;
      for (let i = 0; i < 4 - a.shot; i++) put(ctx, 'glow68_' + lv + '_tube' + i, dx, bob[2]);
    }
    if (gp.charge) put(ctx, 'charge44_' + gp.charge, dx + gp.gx, bob[1]);
    chimneys(ctx, dx, bob[3], t, b.viewTop || 0);
    for (const key of ['turret', 'missile', 'gun']) {   // 부서진 자리에서 새는 연기
      const p = o.parts[key];
      if (p.dead) puffs(ctx, [0, 1, 2, 3].map((i) => { const u = (t * 0.8 + i / 4) % 1; return [p.x + u * 90, p.y - 10 - u * 56, 7 + u * 12, u * 0.8, i]; }), 'DK');
    }
    wheelDust(ctx, t, dx);
    ctx.restore();
  }

  const OFF_AT = { end: 0, howitzer: 0.5, missile: 1.0 }, TIP_AT = 1.2, SLIDE = 1.3;
  const drift = (s, vg) => s <= 0 ? 0 : vg * (s - 0.3 * (1 - Math.exp(-s / 0.3)));
  function engineOff(d, vg) {
    const s = d - TIP_AT;
    if (s <= 0) return 0;
    return s < SLIDE ? 30 * s : 30 * SLIDE + drift(s - SLIDE, vg);
  }
  function fallOff(o, b, d, vg) {
    const f = o.fall || (o.fall = { t: o.diedAt || 0, end: 0, howitzer: 0, missile: 0, engine: 0 });
    const dt = Math.max(0, b.time - f.t);
    f.t = b.time;
    for (const c in OFF_AT) {
      const s = d - OFF_AT[c];
      if (s > 0) f[c] += vg * (1 - Math.exp(-s / 0.3)) * Math.min(dt, s);
    }
    const s = d - TIP_AT;
    if (s > 0) f.engine += (s < SLIDE ? 30 : vg * (1 - Math.exp(-(s - SLIDE) / 0.3))) * Math.min(dt, s);
    return f;
  }
  function drawDead(ctx, b, o, opt) {
    const d = b.time - (o.diedAt || 0), vg = opt.vg, t = b.time, dx = Math.round(o.dx);
    if (o.fallDx == null) o.fallDx = dx;
    const x0 = o.fallDx, moving = d < TIP_AT, wh = Math.floor(t * 24) % 6, gone = fallOff(o, b, d, vg);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    const ex = x0 + Math.round(gone.engine);
    CARS.forEach((c, i) => {
      if (c === 'engine' && d >= TIP_AT) return;
      const s = c === 'engine' ? 0 : d - OFF_AT[c];
      const off = x0 + Math.round(gone[c] || 0), bob = s > 0 ? 2 : [0, 1, 0, -1][(Math.floor(t * 8) + i) % 4];
      if (BEDS[c][0] + off > 1290) return;
      shadow(ctx, BEDS[c][0] + off, BEDS[c][1] + off);
      underside(ctx, c, 'wh_' + c + '_' + (s > 0 ? 0 : wh), off, s > 0 ? 2 : 0);
      put(ctx, 'car_' + c, off, bob);
      put(ctx, 'wh_' + c + '_' + (s > 0 ? 0 : wh), off, s > 0 ? 2 : 0);
      const weapon = c === 'howitzer' ? 'gun_dead3' : c === 'missile' ? 'mis_dead3' : c === 'engine' ? 'tur_dead3' : null;
      if (weapon) put(ctx, weapon, off, bob);
      if (s > 0) puffs(ctx, [0, 1, 2, 3, 4].map((j) => { const u = (t * 1.1 + j / 5 + i * 0.3) % 1; return [(BEDS[c][0] + BEDS[c][1]) / 2 + off + u * 80, 400 - u * 90, 9 + u * 16, u * 0.7, j + i * 7]; }), 'DK');
    });
    if (d >= TIP_AT && BEDS.engine[0] + ex < 1290) {
      const n = 1 + Math.min(4, Math.floor((d - TIP_AT) / 0.26));
      shadow(ctx, 540 + ex - n * 4, 900 + ex + n * 2);
      put(ctx, 'tip_' + n, ex, 0);
      if (d > TIP_AT + 0.8) puffs(ctx, [0, 1, 2, 3, 4, 5].map((j) => { const u = (t * 0.9 + j / 6) % 1; return [700 + ex + (j % 3) * 60 + u * 100, 420 - u * 120, 10 + u * 22, u * 0.75, j]; }), 'DK');
      const land = [600, 850, 720, 545, 905, 660, 800, 575, 760];
      const balls = [];
      land.forEach((x, j) => {
        const u = (d - TIP_AT - 0.25 - j * 0.11) / 1.0;
        if (u > 0 && u < 1) balls.push([x + ex + u * 30, 458 - u * 26 - (j % 3) * 4, 14 + u * 30, u * 0.9, j]);
      });
      puffs(ctx, balls, 'DP');
    }
    if (moving) wheelDust(ctx, t, x0);
    ctx.restore();
  }
  const DEATH = [[0.0, 813, 340, 90], [0.05, 1365, 400, 56], [0.5, 1140, 380, 56], [1.0, 960, 360, 56], [1.2, 640, 390, 56], [1.55, 760, 420, 70], [2.0, 700, 430, 56]];
  /** d0 < 시간 <= d1 사이에 터질 것. d = 무너지고 난 초 */
  function deathBooms(o, d0, d1, vg) {
    const x0 = o.fallDx == null ? o.dx : o.fallDx;
    return DEATH.filter((q) => q[0] > d0 && q[0] <= d1).map((q) => ({ x: q[1] + x0 + (q[0] > TIP_AT ? engineOff(q[0], vg) : 0), y: q[2], r: q[3] }));
  }

  function marks(ctx, b, list, k) {
    if (list.length) root.I4MARKVIEW.drawField(ctx, { marks: list, skillFx: [], enemies: [], drops: [], time: b.time }, { k: k });
  }
  const landing = (x, y, r, left, dur, fb) => ({ x: x, y: y, r: r, t: left, dur: dur, hp: 1, maxHp: 1, flash: 0, dead: false, id: fb });

  function missileTrail(ctx, q, age) {
    const balls = [];
    for (let j = 1; j <= 16; j++) {
      const a = age - j * 0.055;
      if (a < 0) break;
      const p = R().missilePos(q, a);
      balls.push([p.x, p.y + (j % 3) - 1, 5 + j * 0.45, j * 0.045, q.k * 16 + Math.floor(a * 18)]);
    }
    puffs(ctx, balls.reverse(), 'DS');
  }
  function missiles(ctx, o) {
    const a = attack(o, 'missile') || o.emberFx;
    if (!a) return;
    for (const q of a.missiles) {
      const age = a.t - q.t0;
      if (q.done != null) {   // 남은 연기는 흩어지며 사라진다
        const gone = a.t - q.doneAt;
        if (gone < 0.6) {
          const end = q.doneAt - q.t0, balls = [];
          for (let j = 2; j <= 12; j += 2) { const s = end - j * 0.06; if (s < 0) break; const p = R().missilePos(q, s); balls.push([p.x + gone * 60, p.y - gone * 20, 7 + j * 0.4 + gone * 8, 0.25 + gone, j + q.k]); }
          puffs(ctx, balls, 'DS');
        }
        continue;
      }
      missileTrail(ctx, q, age);
      const prev = R().missilePos(q, Math.max(0, age - 0.05)), next = R().missilePos(q, age + 0.05);
      const deg = Math.atan2(-(next.y - prev.y), -(next.x - prev.x)) * 180 / Math.PI;
      const head = nearest(HEADS, deg), rad = head * Math.PI / 180;
      at(ctx, 'tail_' + head + '_' + (Math.floor(a.t * 16) % 6), q.x + Math.cos(rad) * 21, q.y + Math.sin(rad) * 21);
      at(ctx, 'msl_' + head, q.x, q.y);
    }
  }
  function launchFx(ctx, o) {
    const a = attack(o, 'missile');
    if (!a || a.id !== 'missile') return;
    for (const q of a.missiles) {
      const s = a.t - q.t0;
      if (s < 0 || s > 0.8) continue;
      const balls = [];
      for (let j = 0; j < 10; j++) {
        const u = Math.min(0.99, s / 0.8 + (j % 5) * 0.045), side = j % 2 ? 1 : -0.75;
        balls.push([1002 + q.dx + side * (8 + (j % 5) * 9 + 62 * Math.sqrt(u)) + q.k * 3, 306 - (j % 3) * 7 - 34 * u * u, 5 + 10 * Math.sqrt(u) - (j % 3), u * 0.75, j + q.k * 10]);
      }
      puffs(ctx, balls, 'DS');
      if (s <= 0.16) { const m = tube(3 - q.k % 4, 46, q.dx); at(ctx, 'muzzle_tube68_' + Math.min(2, Math.floor(s * 18)), m.x, m.y); }
    }
  }
  function turretFx(ctx, o) {
    const a = attack(o, 'turret'), c = G().turret;
    if (!a || a.id !== 'turret' || a.canceled != null) return;
    for (let n = 0; n < a.shot; n++) {
      const s = a.t - (a.sec + n * 0.25), z = c.muzzle[n], x = z[0] + o.parts.turret.x - G().parts.turret.x, y = z[1];
      if (s < 0.15) at(ctx, 'muzzle_turret_' + Math.min(2, Math.floor(s * 20)), x, y);
      const u = s / c.fly, late = s - c.fly;
      if (late >= 0.1) continue;
      const lane = a.sweep === 1 ? 2 - n : a.sweep === 2 ? [1, 0, 2][n] : n;
      const tx = c.hit.x + (lane - 1) * 34, ty = c.hit.y + lane * c.hit.dy;
      const head = Math.min(1, u), tail = Math.max(0, Math.min(1, u - 0.2));
      const px = (w) => x + (tx - x) * w, py = (w) => y + (ty - y) * w;
      ctx.save(); ctx.lineCap = 'round';
      const seen = late > 0 ? 0.55 * (1 - late / 0.1) : 1;
      for (let k = 1; k <= 6; k++) {
        const f = k / 6, from = tail + (head - tail) * (k - 1) / 6, to = tail + (head - tail) * f;
        ctx.globalAlpha = seen * (0.1 + 0.75 * f * f);
        for (const line of [['#3a0a04', 10], ['#ff4a22', 6.5], ['#ffc2a0', 2]]) {
          ctx.strokeStyle = line[0]; ctx.lineWidth = line[1] * (0.2 + 0.8 * f);
          ctx.beginPath(); ctx.moveTo(px(from), py(from)); ctx.lineTo(px(to), py(to)); ctx.stroke();
        }
      }
      ctx.globalAlpha = seen;
      if (late <= 0) for (const dot of [['#3a0a04', 10], ['#ff4a22', 7.5], ['#ffe2c8', 3.5]]) {
        ctx.fillStyle = dot[0]; ctx.beginPath(); ctx.arc(px(head), py(head), dot[1], 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  function gunFx(ctx, b, o, k) {
    const a = attack(o, 'gun'), c = G().gun;
    if (!a || a.id !== 'gun') return;
    if (a.canceled != null) {   // 막힌 포신에서 연기만
      const s = a.t - a.canceled - 0.06;
      if (s < 0 || s > 1.44) return;
      const ang = R().gunAngle(Math.min(a.canceled, c.sec)) * Math.PI / 180;
      const q = { x: c.pivot[0] - Math.cos(ang) * 171 + o.dx, y: c.pivot[1] - Math.sin(ang) * 171 - 4 };
      const balls = [];
      for (let i = 0; i < 9; i++) {
        const u = (s * 1.1 + i / 9) % 1;
        if (s * 1.1 < 1 && u > s * 1.1) continue;
        balls.push([q.x - 6 + u * 38 + Math.sin(i * 5) * 5, q.y + 2 - u * 70, 5 + u * 9, s < 1 ? u * 0.6 : u * 0.6 + (s - 0.94), i]);
      }
      puffs(ctx, balls, 'DS');
      return;
    }
    const path = c.path, end = path[path.length - 1];
    if (!a.shot) {
      if (a.t < 1.4) return;
      const atk = { dx: o.dx };
      ctx.strokeStyle = 'rgba(255,90,70,0.75)'; ctx.lineWidth = 2;
      for (let i = 1; i < 30; i += 2) {
        const p = R().shellPos(atk, i / 30), q = R().shellPos(atk, (i + 1) / 30);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
      marks(ctx, b, [landing(end[0], end[1], 30, c.sec - a.t, c.sec - 1.4, -2)], k);
      return;
    }
    const s = a.t - c.sec, ang = 44 * Math.PI / 180;
    const mouth = (d) => ({ x: c.pivot[0] - Math.cos(ang) * d + a.dx, y: c.pivot[1] - Math.sin(ang) * d - 4 });
    if (s < 1.06) {
      const m = mouth(171), balls = [];
      for (let i = 0; i < 8; i++) {
        const u = Math.min(0.99, (s - 0.06) / 0.94 + i * 0.04);
        if (u <= 0) continue;
        balls.push([m.x - Math.cos(ang) * (14 + i * 6) + u * 50 + (i % 3) * 5, m.y - Math.sin(ang) * (14 + i * 6) - u * 24 + (i % 2) * 8, 7 + u * 12, u, i]);
      }
      puffs(ctx, balls, 'DS');
    }
    if (s < 0.2) { const m = mouth(151); at(ctx, 'muzzle_gun44_' + Math.min(2, Math.floor(s * 15)), m.x, m.y); }
    if (s >= c.flight + 0.2) return;
    const trail = [];
    for (let j = 9; j >= 1; j--) {
      const v = s - j * 0.025;
      if (v < 0 || v > c.flight) continue;
      const p = R().shellPos(a, v / c.flight);
      trail.push([p.x, p.y, 4 + j * 0.5, j * 0.08, j]);
    }
    puffs(ctx, trail, 'DS');
    if (s >= c.flight) return;
    const u = s / c.flight, p = R().shellPos(a, u), q = R().shellPos(a, Math.min(1, u + 0.02)), r = R().shellPos(a, Math.max(0, u - 0.02));
    const deg = Math.atan2(-(q.y - r.y), -(q.x - r.x)) * 180 / Math.PI;
    at(ctx, 'sh7_' + nearest(SHELLS, deg), p.x, p.y);
  }
  function crate(ctx, o) {
    if (o.state !== 'throw' || o.threw) return;
    const O = G().open, u = clamp01(o.t / O.crate), x0 = O.from[0] + o.throwDx;
    at(ctx, 'crate', x0 + (O.to[0] - x0) * u, O.from[1] + (O.to[1] - O.from[1]) * u - 200 * u * (1 - u));
  }
  function burns(ctx, b, o) {
    if (!root.I4FIRE) return;
    const list = [];
    for (const key of ['turret', 'missile', 'gun', 'furnace']) {
      const p = o.parts[key];
      if (!p.burn || p.dead) continue;
      for (let i = 0; i < 4; i++) list.push({ x: p.x - p.w * 0.3 + i * p.w * 0.2, y: p.y + p.h * 0.32 + (i % 2) * 6, s: i === 1 || i === 2 ? 2 : 1, v: i % 2, f: Math.floor(b.time * 17) + i * 5, pal: 0, lean: 0.3 });
    }
    if (list.length) root.I4FIRE.clumps(ctx, list);
  }
  function drums(ctx, b) {
    for (const q of b.skillFx || []) {
      if (q.kind !== 'drum' || q.done || !root.I4SKILLVIEW || !root.I4FIRE) continue;
      const u = Math.min(1, q.t / q.dur), at = (v) => ({ x: q.x0 + (q.x - q.x0) * v, y: q.y0 + (q.y - q.y0) * v - 520 * v * (1 - v) });
      const tail = [];
      for (let i = 4; i >= 1; i--) if (u > i * 0.06) { const p = at(u - i * 0.06); tail.push({ x: p.x, y: p.y + 10, s: i > 2 ? 1 : 2, v: i % 2, f: Math.floor(b.time * 19) + i * 5, pal: 0, lean: -0.6 }); }
      root.I4FIRE.clumps(ctx, tail);
      const p = at(u);
      root.I4SKILLVIEW.drum(ctx, p.x, p.y, 18, q.t * 14);
    }
  }
  const flames = [], RAIL_Y = 512;   // RAIL_Y: 우리 선로 바닥
  function addFlame(x, y, at, big) { flames.push({ x: x, y: y, at: at, big: !!big }); if (flames.length > 8) flames.shift(); }
  function trail(ctx, b, vg) {
    if (!root.I4FIRE) return;
    const list = [];
    for (const f of flames) {
      const dur = f.big ? 1.1 : 0.85, u = b.time - f.at;
      if (u < 0.12 || u >= dur) continue;
      f.go = (f.go || 0) + vg * Math.max(0, b.time - (f.last == null ? f.at : f.last));
      f.last = b.time;
      const k = 1 - u / dur, x = f.x + f.go;
      for (let i = k > 0.6 ? 2 : k > 0.3 ? 1 : 0; i >= 0; i--) {
        const v = Math.max(0, u - i * 0.04), y = Math.min(RAIL_Y, f.y + 16 + 700 * v * v);
        list.push({ x: x - i * 22, y: y + (i % 2) * 4, s: k > 0.55 && i === 0 ? (f.big ? 2 : 1) : k > 0.25 ? 1 : 0, v: i % 2, f: Math.floor(b.time * 17) + i * 5, pal: 0, lean: -0.5 });
      }
    }
    if (list.length) root.I4FIRE.clumps(ctx, list);
  }
  /** 가려지면 안 되는 것: 사람·작은 적·우리 열차보다 앞 */
  function drawOver(ctx, b, opt) {
    const o = b.boss;
    if (!o || o.dead || !meta) return;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    launchFx(ctx, o);
    burns(ctx, b, o);
    trail(ctx, b, opt.vg);
    gunFx(ctx, b, o, opt.flashK);
    turretFx(ctx, o);
    crate(ctx, o);
    drums(ctx, b);
    ctx.restore();
  }
  /** 표식은 장비의 폭발·날씨·어둠보다도 위에(지역 적 표식과 같게) */
  function drawMarks(ctx, b, opt) {
    const o = b.boss;
    if (!o || o.dead || !meta) return;
    const a = o.atk, c = G().missile;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    for (const id of WEAK) {
      const p = o.parts[id];
      if (p.dead || (id === 'furnace' && !o.door)) continue;
      const r = Math.max(id === 'gun' ? 48 : 43, b.markMinR || 0);
      if (p.x - r > 1280 || p.x + r < 0) continue;
      const x = Math.min(1270 - r, p.x), y = Math.max(p.y, b.viewTop ? b.viewTop + r + 8 : G().markTop + r);   // 쉬는 표식은 맞는 자리인 무기 위에 둔다(휴대폰도). 빨간 표식만 위쪽 정보판 아래로 내린다
      const crowded = o.marks.some((m) => !m.dead && m.active !== false && Math.hypot(m.x - x, m.y - y) < m.r + r + 10);
      ctx.save();
      if (crowded) { ctx.globalAlpha *= 0.28; ctx.setLineDash([5, 7]); }
      root.I4MARKVIEW.drawAmber(ctx, x, y, r, b.time, false);
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha *= 0.45;
    if (a && a.id === 'missile' && a.canceled == null && a.t >= 1.2 && a.t < c.shots[0]) marks(ctx, b, [landing(c.land[0][0], c.land[0][1], 18, c.shots[0] - a.t, c.shots[0] - 1.2, -3)], opt.flashK);
    marks(ctx, b, o.marks.filter((m) => m.active !== false && m.kind === 'missile'), opt.flashK);
    ctx.restore();
    visibleMarks.length = 0;
    for (const m of o.marks) if (m.active !== false && m.kind !== 'missile') visibleMarks.push(m);
    marks(ctx, b, visibleMarks, opt.flashK);
    missiles(ctx, o);   // 솟은 미사일은 작아서 표식 위에 그려야 보인다(고리는 그대로 두른다)
    ctx.restore();
  }

  root.I4RAIDVIEW = { load: load, release: release, draw: draw, drawOver: drawOver, drawMarks: drawMarks, deathBooms: deathBooms, addFlame: addFlame,
    stats: () => ({ ready: !!meta, artBytes: artBytes }) };
})(window);
