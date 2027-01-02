import * as FALLFX from './fxfall.js?v=0.20';   // the shot-down glider
import { drawDustCloud, dustSize } from './dustpic.js?v=0.20';
export function fallBegin(q, groundY, id) { FALLFX.begin(q, groundY, id); }
export function fallStep(q, dt, vx, u, gvx) { FALLFX.step(q, dt, vx, u, gvx); }


export const HIT = { knockT: 0.14, knockGap: 0.1, knock: [14, 10, 6], softKnock: 0.6, markT: 0.12, whiteGap: 0.16, whiteT: 0.045, whiteA: 0.28, bossWhiteA: 0.12, bossGap: 0.15, keep: 3, pull: 0.55, dots: 5, bigDots: 7 };
const hits = new WeakMap();   // enemy or boss -> { at, list, n }
let bossAt = -9;              // when the boss last got its faint white

export function onHit(target, ev, now) {
  if (!target) return;
  let h = hits.get(target);
  if (!h) hits.set(target, h = { at: -9, whiteAt: -9, list: [], n: 0 });
  if (age(now, h.at) >= HIT.knockGap) h.at = now;   // the push restarts in pulses: under a flame the body shakes, it does not stay shifted
  h.n++;
  if (age(now, h.whiteAt) >= HIT.whiteGap) h.whiteAt = now;   // under a flame every step is a hit: the white rests in between, or the body stays pale
  h.list = h.list.filter(function (m) { return age(now, m.at) < HIT.markT; }).slice(1 - HIT.keep);
  const cy = ev.boss || target.kind !== 'ground' ? 0 : -(target.h || 0) / 2, k = ev.boss ? 1 : HIT.pull;
  h.list.push({ at: now, dx: (ev.x - target.x) * k, dy: cy + (ev.y - target.y - cy) * k, n: h.n, crit: !!ev.crit, armored: !!ev.armored, big: !!ev.boss });
  if (ev.boss && (age(now, bossAt) >= HIT.bossGap || now < bossAt)) bossAt = now;
}
const age = (now, at) => (now >= at ? now - at : 99);   // a new battle starts its clock again
export function knock(target, now, soft) {   // soft: the player turned shaking down
  const h = hits.get(target); if (!h) return 0;
  const a = age(now, h.at); if (a >= HIT.knockT) return 0;
  const k = 1 - a / HIT.knockT, w = target.w || 40;
  return Math.round(k * k * HIT.knock[w < 40 ? 0 : w < 90 ? 1 : 2] * (soft ? HIT.softKnock : 1));
}
export function whiteAlpha(target, now) {
  const h = hits.get(target); return h && age(now, h.whiteAt) < HIT.whiteT ? HIT.whiteA : 0;
}
export function bossWhite(now) { return age(now, bossAt) < HIT.whiteT ? HIT.bossWhiteA : 0; }
export function marksOf(target, now) {
  const h = hits.get(target); return h ? h.list.filter(function (m) { return age(now, m.at) < HIT.markT; }) : [];
}

export const DEPTH = { front: 610, back: 562, tintA: 0.4, rimFront: 0.9, rimBack: 0.62,   // front/back = drawn foot y of the three lines
  tint: { home: '#2a1d20', sand: '#86663f', storm: '#372a2b', star: '#121a28', warm: '#35442a' },      // the haze of that zone
  rim: { home: '#ffd29a', sand: '#fff3cc', storm: '#ffd9b0', star: '#a8d8ff', warm: '#fff4b8' },      // a light the ground does not have
  zoneTintA: { sand: 0.16 } };   // 01-01 the sand haze is a bright colour, and with the sand veil on top 0.4 bleached the beetle see-through
export function tintOf(d, zone) { return (DEPTH.zoneTintA[zone] || DEPTH.tintA) * d; }   // how thick the haze lies on a body that far back
export function depthOf(footY) { return Math.max(0, Math.min(1, (DEPTH.front - footY) / (DEPTH.front - DEPTH.back))); }   // 0 front .. 1 back
const tints = new WeakMap(), rims = new WeakMap();   // sheet picture -> colour -> copy of the whole strip
function copyOf(map, img, color, paint) {
  let m = map.get(img); if (!m) map.set(img, m = {});
  if (!m[color]) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); paint(x);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    m[color] = c;
  }
  return m[color];
}
export function depthLayers(img, d, zone) {
  const out = [], a = tintOf(d, zone);
  if (a > 0.02) out.push({ img: copyOf(tints, img, DEPTH.tint[zone] || DEPTH.tint.home, function (x) { x.drawImage(img, 0, 0); }), a: a });
  out.push({ img: copyOf(rims, img, DEPTH.rim[zone] || DEPTH.rim.home, function (x) {
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'destination-out'; x.drawImage(img, 0, 2);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 1);
  }), a: DEPTH.rimFront + (DEPTH.rimBack - DEPTH.rimFront) * d });
  return out;
}

export const REACH = { windup: 0.24, recover: 0.28, contactY: 496, headAt: 0.62, maxHop: 92, press: 8, sparkT: 0.2, markT: 0.55 };   // contactY = lower part of the back plate
const smooth = (p) => { const q = Math.max(0, Math.min(1, p)); return q * q * (3 - 2 * q); };
export function lungeK(atkT, interval) {
  const since = interval - atkT;
  const up = atkT <= REACH.windup ? smooth((REACH.windup - Math.max(0, atkT)) / REACH.windup) : 0;
  const down = since >= 0 && since < REACH.recover ? smooth(1 - since / REACH.recover) : 0;
  return Math.max(up, down);
}
export function lunge(e, def, spread) {
  if (e.st !== 'cling' || e.kind !== 'ground' || !def || def.hook || def.boom || def.hitRun) return null;
  const k = lungeK(e.atkT, def.hitInterval), sc = e.scale > 1 ? e.scale : 1;
  const top = (def.top || e.h) * sc, reach = def.reach ? def.reach * sc : e.w / 2;
  const jitter = ((e.id + 3) % 4) * 7;                                // the rules stagger them this far off the rear face
  const face = e.x - reach - jitter;
  const heavy = e.w >= 240;                                           // the gate and the armoured truck stay on their wheels
  const dug = !!def.burrow;   // the burrowing worm's picture carries the mound it sits in: never tipped or lifted, its frames rear up by themselves
  const max = dug ? 0 : heavy ? 0.05 : e.w >= 200 ? 0.11 : e.w >= 130 ? 0.19 : 0.3;   // the big ones only tip their front up a little
  const front = e.w * 0.75, rise = front * Math.sin(max);
  const headY = e.y + spread.dy - top * REACH.headAt;
  const hop = heavy || dug ? 0 : Math.max(0, Math.min(REACH.maxHop, headY - REACH.contactY - rise));
  const tipped = top * REACH.headAt * Math.sin(max) + front * (1 - Math.cos(max));   // tipping pulls the head back: step in by as much
  return { k: k, dx: -(spread.dx + jitter + tipped + REACH.press) * k, dy: -hop * k, a: max * k, px: e.x + e.w * 0.35, py: e.y,
    bite: { x: face + 3, y: Math.round(Math.min(headY - hop - rise, REACH.contactY) + 6), since: def.hitInterval - e.atkT, who: e } };
}
const reached = new WeakMap();
export function reachSheet(pic, R) {
  if (!pic || !pic.img || !pic.img.width) return pic;
  let out = reached.get(pic);
  if (out) return out;
  const d = pic.d || 1, lift = R.lift * d, low = pic.ay - R.from * d, high = pic.ay - R.to * d, cw = pic.cw;
  const cv = document.createElement('canvas'); cv.width = pic.img.width; cv.height = pic.ch + lift;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  for (let k = 0; k * cw < cv.width; k++) {
    const cut = (sy, sh, dy, dh) => g.drawImage(pic.img, k * cw, sy, cw, sh, k * cw, dy, cw, dh);
    if (R.frames.indexOf(k) < 0) cut(0, pic.ch, lift, pic.ch);
    else { cut(0, high, 0, high); cut(high, low - high, high, low - high + lift); cut(low, pic.ch - low, low + lift, pic.ch - low); }
  }
  out = Object.assign({}, pic, { img: cv, ch: pic.ch + lift, ay: pic.ay + lift });
  reached.set(pic, out);
  return out;
}

export const CLIMB = { sec: 0.24, up: 26, tilt: 0.42 };
const drawnAt = new WeakMap(), hops = new WeakMap();
export function climbHop(e, t, x, y) {
  if (e.kind !== 'ground') return null;
  const was = drawnAt.get(e);
  if (!was) drawnAt.set(e, { st: e.st, x: x, y: y });
  else {
    if (e.st === 'deck' && was.st !== 'deck') hops.set(e, { t: t, dx: was.x - x, dy: was.y - y });
    was.st = e.st; was.x = x; was.y = y;
  }
  const h = hops.get(e);
  if (!h) return null;
  const p = (t - h.t) / CLIMB.sec;
  if (e.st !== 'deck' || !(p >= 0 && p < 1)) { hops.delete(e); return null; }
  const arc = Math.sin(Math.PI * p), low = e.w > e.h ? 1 : 0.3;   // the tall ones lean less
  return { dx: h.dx * (1 - p), dy: h.dy * (1 - p) * (1 - p) - CLIMB.up * arc, a: CLIMB.tilt * low * arc, px: e.x, py: e.y - e.h * 0.4 };
}
const SCRATCHES = [
  ['#   #   ', '+   +   ', ' +   +  ', ' +   +  ', '  +   + ', '   +   +', '       +'],
  ['  #   #', ' +   + ', ' +   + ', '+   +  ', '+   +  ', '+   +  ', ' +   + '],
  ['#    #  ', '+    +  ', '+     + ', '+     + ', ' +    + ', '  +    +', '   +    '],
];
const marks = [], struckAt = new WeakMap(), live = [];   // live = the scratch sets still showing
export const SCAR = { most: 2, nearX: 48, nearY: 24, apart: 22 };   // one spot on the plate never shows more than two sets
function scratchAt(who, born, now, right, mid, pic) {
  for (let i = live.length - 1; i >= 0; i--) if (!(now - live[i].born < REACH.markT && live[i].born <= now + 0.05)) live.splice(i, 1);
  let old = null, count = 0;
  for (const c of live) {
    if (Math.abs(c.right - right) >= SCAR.nearX || Math.abs(c.mid - mid) >= SCAR.nearY) continue;
    count++; if (!old || c.born < old.born) old = c;
  }
  if (count >= SCAR.most) { old.who = who; old.born = born; return old; }
  if (old) { right = old.right > right - 11 ? old.right - SCAR.apart : old.right + SCAR.apart; mid = old.mid + 2; }
  const c = { who: who, born: born, made: born, right: right, mid: mid, pic: pic };
  live.push(c);
  return c;
}
function scratchPic(i) {
  if (marks[i]) return marks[i];
  const rows = SCRATCHES[i >> 1], flip = i & 1, w = Math.max(...rows.map((r) => r.length)) + 1, h = rows.length + 1;
  const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
  const g = cv.getContext('2d');
  for (const pass of [0, 1]) for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === ' ') continue;
    g.fillStyle = !pass ? '#1d100d' : ch === '#' ? '#cfdae6' : '#808a9a';   // stripped iron (cool: the evening light warms it), bright only where the tooth went in
    g.fillRect(((flip ? w - 2 - x : x) + (pass ? 0 : 1)) * 2, y * 2, 2, 2);   // the dark groove runs beside each line
  }
  marks[i] = cv;
  return cv;
}
export function drawBite(ctx, bite, mul, now = 0) {
  const s = bite.since, who = bite.who || bite;
  let m = struckAt.get(who);
  if (!m) struckAt.set(who, m = { s: s, n: 0, spot: null, fresh: true });
  if (s < m.s - 0.001) { m.n++; m.fresh = true; }
  m.s = s;
  if (!(s >= 0 && s < REACH.markT) || !(mul > 0)) return;
  const id = who.id | 0, n = m.n, seed = id * 7 + n * 5, x = Math.round(bite.x / 2) * 2, y = Math.round(bite.y / 2) * 2;
  if (m.fresh) {   // on the side plate of the car bed (bite.y is lower, about the wheel), just ahead of the nose
    m.fresh = false;
    m.spot = scratchAt(who, now - s, now, x + 4 - (seed % 3) * 2, y - 20, scratchPic(((id + n) % 3) * 2 + ((id + (n >> 1)) & 1)));
  }
  const c = m.spot, right = c.right, mid = c.mid;
  ctx.save(); ctx.shadowBlur = 0;
  const base = ctx.globalAlpha * mul, p = (now - c.born) / REACH.markT;
  if (c.who === who && p < 1) {   // a set taken over by a later strike is drawn by that one
    const pic = c.pic, sh = Math.max(2, Math.round(pic.height * Math.min(1, 0.4 + (now - c.made) / 0.08) / 2) * 2);   // dragged from the bright end down
    ctx.globalAlpha = base * (p < 0.65 ? 1 : 1 - (p - 0.65) * 2.4);
    ctx.drawImage(pic, 0, 0, pic.width, sh, right - pic.width, mid - (pic.height >> 1), pic.width, sh);
  }
  ctx.globalAlpha = base * Math.max(0, Math.min(1, (REACH.sparkT * 1.6 - s) / 0.1));
  for (let i = 0; i < 3; i++) {   // iron filings knocked off: they fly out and drop
    const a = (seed * (i + 3) + i * 37) % 17, b = (seed * (i + 5) + i * 23) % 13;
    const fx = right - 8 + (a - 11) * 7 * s, fy = mid + (i - 1) * 4 - (30 + b * 8) * s + 420 * s * s;
    ctx.fillStyle = i === 0 ? '#ffc45a' : i === 1 ? '#c9d0d4' : '#f2ead8';
    ctx.fillRect(Math.round(fx / 2) * 2, Math.round(fy / 2) * 2, (a + i) % 3 ? 2 : 4, 2);
  }
  ctx.restore();
}

export const LINE = { pace: 90, under: 0.22, spots: { glider: [[0, 0, 0], [84, -58, 0.4], [160, -6, 0.46], [232, -60, 0.5], [300, -10, 0.5]], truck: [[0, 0, 0], [116, -18, 0.42], [228, -30, 0.5], [66, -54, 0.5]] },
  pile: { beetle: [[49, 9, 0], [35, -4, 0.36], [21, -18, 0.56], [21, 4, 0.22]] } };
export function piles(e) { return !!LINE.pile[e.type] && !e.elite; }
export function pileOrder(a, b) { return (b.st === 'cling') - (a.st === 'cling') || b.x - a.x || a.id - b.id; }
export function lineSpot(type, rank) {
  const pile = LINE.pile[type];
  if (pile) { const p = pile[rank % pile.length]; return { dx: p[0], dy: p[1], dim: p[2] }; }
  const s = LINE.spots[type];
  if (!s) return null;
  const p = s[rank % s.length], wrap = Math.floor(rank / s.length);   // past the last place: round again, a little further back
  return { dx: p[0] + wrap * 24, dy: p[1] - wrap * 16, dim: p[2] };
}
export function lineEase(cur, goal, now) {
  if (!cur) return { dx: goal.dx, dy: goal.dy, dim: goal.dim, at: now };
  const dt = Math.max(0, now - cur.at), go = (a, b, v) => a + Math.max(-v * dt, Math.min(v * dt, b - a));
  return { dx: go(cur.dx, goal.dx, LINE.pace), dy: go(cur.dy, goal.dy, LINE.pace), dim: go(cur.dim, goal.dim, 0.8), at: now };
}
export function nearK(x, w, carRightX) { return Math.max(0, Math.min(1, 1 - (x - carRightX - w / 2 - 60) / 140)); }   // the same blend core crowdOffset uses
export function covers(f, x, w) { return Math.abs(f.x - x) < (f.w + w) * 0.3; }   // a flyer's picture over a truck's
export function linePlace(type, spread, q, k) {
  if (!q) return spread;
  if (type === 'glider') return { dx: Math.round((30 + q.dx) * k), dy: Math.round(spread.dy + q.dy * k) };
  if (LINE.pile[type]) return { dx: Math.round(spread.dx + (q.dx - spread.dx) * k), dy: Math.round(spread.dy + (q.dy - spread.dy) * k) };
  return { dx: Math.round(spread.dx + q.dx * k), dy: Math.round(spread.dy + q.dy * k) };
}
const dims = new WeakMap();
export function dimSheet(img) { return copyOf(dims, img, '#140d18', function (x) { x.drawImage(img, 0, 0); }); }

export const DEATH = {
  style: {
    rat: 'ash', grunt: 'ash', runner: 'ash', beetle: 'ash', swift: 'ash', bear: 'ash',
    ant: 'sand', locust: 'sand', digworm: 'sand', scorpion: 'sand',
    cart: 'wreck', bike: 'wreck', truck: 'wreck', hooktruck: 'wreck', glider: 'fall',
    flyer: 'spark', patrol: 'spark', lamp: 'spark', shield: 'spark', gate: 'spark',
  },
  run: { ash: 1.15, sand: 1.0, wreck: 1.8, spark: 1.7, fall: 2.6 },   // seconds after the style starts
  partCap: 380,   // no new death particles above this many on screen
  wreck: {
    cart: { tip: 0.9, hop: 18, back: 55, wheels: 2, wheel: 11, plates: 3, fire: 1 },
    bike: { tip: 1.25, hop: 26, back: 70, wheels: 1, wheel: 17, plates: 2, fire: 1 },
    truck: { tip: 0.13, hop: 7, back: 40, wheels: 2, wheel: 17, plates: 4, fire: 1.6 },
    hooktruck: { tip: 0.09, hop: 5, back: 34, wheels: 2, wheel: 24, plates: 4, fire: 2 },
  },
  riders: {
    bike: {
      cut: [[82, 28], [115, 30], [128, 48], [144, 60], [144, 78], [126, 82], [122, 98], [112, 102], [108, 86], [98, 74], [76, 66], [74, 50], [80, 40]],
      hole: [[96, 70], [124, 74], [126, 84], [120, 98], [106, 98], [100, 80]], mid: [106, 62],
    },
  },
};
export function deathStyle(type) { return DEATH.style[type] || null; }
export function deathPlan(type, seq) {
  const style = deathStyle(type); if (!style) return null;
  let last = 0; for (let i = 0; i < seq.length - 1; i++) last += seq[i][1];   // start of the lying frame
  const t0 = style === 'ash' ? last + 0.08 : style === 'sand' ? Math.min(last, 0.3) : style === 'wreck' ? 0.08 : style === 'fall' ? 0 : 0.1;
  return { style: style, t0: t0, len: t0 + DEATH.run[style] };
}
function unit(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function noise(a, b) { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }
export function bounceY(h0, v, g, u, e) {
  let h = Math.max(0, h0);
  for (let i = 0; i < 3; i++) {
    const T = (v + Math.sqrt(v * v + 2 * g * h)) / g;
    if (u < T) return Math.max(0, h + v * u - 0.5 * g * u * u);
    u -= T; v = e * (g * T - v); h = 0;
  }
  return 0;
}
export function deathPose(q) {
  const u = Math.max(0, q.t - q.t0), left = q.len - q.t;
  const P = { u: u, alpha: unit(left / 0.3), p: 0, grey: 0, sink: 0, mound: 0, rot: 0, hop: 0, back: 0, squash: 1, dark: 0, arc: 0 };
  if (q.style === 'ash') { P.p = unit(u / (DEATH.run.ash - 0.2)); P.grey = unit((q.t - 0.1) / 0.45) * 0.85; }
  else if (q.style === 'sand') { P.sink = unit(u / (DEATH.run.sand - 0.15)); P.mound = Math.sin(Math.PI * unit(u / DEATH.run.sand)); }
  else if (q.style === 'wreck') {
    const k = DEATH.wreck[q.type] || DEATH.wreck.cart, fade = Math.exp(-3 * u);
    P.rot = k.tip * (1 - fade); P.back = k.back * (1 - Math.exp(-2 * u));
    P.hop = -Math.abs(Math.sin(u * 9)) * k.hop * fade;
    P.dark = unit((u - 0.5) / 0.8) * 0.55;
  } else if (q.style === 'spark') {
    P.arc = u < 0.85 ? 1 : 0;
    P.squash = 1 - 0.16 * unit((u - 0.45) / 0.25);
    P.rot = 0.05 * unit((u - 0.45) / 0.25);
    P.dark = u < 0.25 ? 0 : u < 0.7 ? (Math.floor(u / 0.07) % 2 ? 0.8 : 0.15) : 0.8;
  }
  return P;
}
export function deathEmit(q, dt, vx, rnd) {
  const out = [], u = q.t - q.t0;
  if (u < 0) return out;
  const R = rnd || Math.random, sc = q.sc, w = q.w * sc, h = q.h * sc, x = q.x, foot = q.y;
  const wide = Math.max(0.4, Math.min(2.2, w / 100));
  const add = function (px, py, pvx, pvy, life, color, size, g) { out.push({ x: px, y: py, vx: pvx, vy: pvy, life: life, max: life, color: color, size: size, g: g }); };
  const often = function (key, rate, fn) { q[key] = (q[key] || 0) + dt * rate; while (q[key] >= 1) { q[key] -= 1; fn(); } };
  const P = deathPose(q);
  if (q.style === 'ash' && P.p > 0 && P.p < 1) {
    often('n1', 70 * wide, function () {
      const ember = R() < 0.14, line = foot - h * 0.85 * (1 - P.p);
      add(x + (R() - 0.5) * w * 0.95, line + R() * 8, vx + 25 + R() * 80, -15 - R() * 65, 0.45 + R() * 0.45,
        ember ? '#ff9a3c' : ['#9a948e', '#66615d', '#c4bbb0'][Math.floor(R() * 3)], ember ? 2 : 2 + Math.floor(R() * 3), ember ? -40 : -20);
    });
  } else if (q.style === 'sand' && P.sink < 1) {
    often('n1', 75 * wide, function () {
      add(x + (R() - 0.5) * w * 1.05, foot - R() * 5, vx + (R() - 0.5) * 110, -50 - R() * 110, 0.3 + R() * 0.3,
        ['#7d5c38', '#a07a48', '#f4e0b4'][Math.floor(R() * 3)], 3 + Math.floor(R() * 3), 520);
    });
  } else if (q.style === 'wreck') {
    if (!q.burst) {
      q.burst = 1;
      for (let i = 0; i < Math.round(16 * wide); i++) {
        const a = -Math.PI * (0.1 + R() * 0.8), s = 140 + R() * 260;
        add(x + (R() - 0.5) * w * 0.5, foot - h * 0.5, vx + Math.cos(a) * s, Math.sin(a) * s, 0.3 + R() * 0.3, R() < 0.5 ? '#ffe39a' : '#ff8a2a', 3, 650);
      }
    }
    if (u < 1.3) often('n1', 16 * wide, function () {
      add(x + P.back + (R() - 0.5) * w * 0.6, foot - h * (0.5 + R() * 0.3), vx * 0.7 + R() * 30, -35 - R() * 40, 0.6 + R() * 0.4,
        R() < 0.5 ? '#2c2523' : '#4a403c', 2 + Math.floor(R() * 3), -30);
    });
  } else if (q.style === 'spark') {
    if (P.arc) often('n1', 26 * wide, function () {
      const a = -Math.PI * R(), s = 80 + R() * 200;
      add(x + (R() - 0.5) * w * 0.7, foot - h * (0.25 + R() * 0.6), vx + Math.cos(a) * s, Math.sin(a) * s, 0.14 + R() * 0.18, R() < 0.5 ? '#bff8ff' : '#5fd8ff', 2, 700);
    });
    if (u > 0.5 && u < 1.4) often('n2', 9 * wide, function () {
      add(x + (R() - 0.5) * w * 0.5, foot - h * 0.75, vx * 0.7 + R() * 14, -25 - R() * 30, 0.6 + R() * 0.4, R() < 0.5 ? '#3a3a40' : '#57565c', 2 + Math.floor(R() * 3), -20);
    });
  }
  return out;
}
const bodyTints = new WeakMap();
const TINT = { ash: '#c9c0b6', dead: '#6a6b75' };
export function tintSheet(it, kind) {
  let m = bodyTints.get(it.img);
  if (!m) { m = {}; bodyTints.set(it.img, m); }
  if (m[kind]) return m[kind];
  const c = document.createElement('canvas'); c.width = it.img.width; c.height = it.img.height;
  const g = c.getContext('2d');
  g.drawImage(it.img, 0, 0);
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = TINT[kind]; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(it.img, 0, 0);
  m[kind] = { img: c, cw: it.cw, ch: it.ch, ax: it.ax, ay: it.ay };
  return m[kind];
}
function poly(ctx, pts, ox, oy, sc) {
  pts.forEach(function (p, i) { if (i) ctx.lineTo(ox + p[0] * sc, oy + p[1] * sc); else ctx.moveTo(ox + p[0] * sc, oy + p[1] * sc); });
  ctx.closePath();
}
export function drawDeath(ctx, q, s, draw, mul, flame) {   // flame: the game's pixel flame, for burning wrecks
  if (q.style === 'fall') return FALLFX.draw(ctx, q, q.dust || DUSTC.home);   // the shot-down glider draws itself (fxfall.js)
  const P = deathPose(q), sc = q.sc, it = q.it, o = { scale: sc };
  const rider = DEATH.riders[q.type], frame = rider ? q.seq[0][0] : s[0];
  const x = Math.round(q.x + (rider ? 0 : s[2] * sc) + P.back), foot = Math.round(q.y + (q.air || rider ? 0 : (s[3] || 0) * sc));
  const w = q.w * sc, h = q.h * sc, ox = x - it.ax * sc, oy = foot - it.ay * sc;
  ctx.save();
  ctx.globalAlpha *= P.alpha;
  const base = ctx.globalAlpha;
  if (q.style === 'ash') {
    if (P.p > 0) {   // eaten away from the top along a ragged line
      const line = foot - h * 0.85 * (1 - P.p), step = 6;
      ctx.beginPath(); ctx.moveTo(ox, foot + 40);
      for (let i = 0, px = ox; px < ox + it.cw * sc; i++, px += step) { const y = line + noise(i, q.seed) * 13; ctx.lineTo(px, y); ctx.lineTo(px + step, y); }
      ctx.lineTo(ox + it.cw * sc, foot + 40); ctx.closePath(); ctx.clip();
    }
    draw(ctx, it, frame, x, foot, o);
    if (P.grey > 0) { ctx.globalAlpha = base * P.grey; draw(ctx, tintSheet(it, 'ash'), frame, x, foot, o); }
  } else if (q.style === 'sand') {
    const ground = foot + 3;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 20, ground - 500, it.cw * sc + 40, 500); ctx.clip();
    draw(ctx, it, frame, x, foot + Math.round(P.sink * h * 0.95), o);
    ctx.restore();
    if (P.mound > 0) {   // the sand it throws up as it goes under
      ctx.fillStyle = '#86643c'; ctx.beginPath(); ctx.ellipse(x, ground + 1, w * 0.56, 2 + 9 * P.mound, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#d9bb82'; ctx.beginPath(); ctx.ellipse(x - w * 0.08, ground, w * 0.34, 1 + 4 * P.mound, 0, Math.PI, 0); ctx.fill();
    }
  } else if (q.style === 'wreck') {
    drawRig(ctx, q, P, draw, frame, x, foot, ox, oy, rider, flame);
  } else {
    ctx.save();
    ctx.translate(x, foot); ctx.rotate(P.rot); ctx.scale(1, P.squash); ctx.translate(-x, -foot);
    draw(ctx, it, frame, x, foot, o);
    if (P.dark > 0) { ctx.globalAlpha = base * P.dark; draw(ctx, tintSheet(it, 'dead'), frame, x, foot, o); ctx.globalAlpha = base; }
    ctx.restore();
    if (P.arc) drawArcs(ctx, q, x, foot, w, h, 0.45 + 0.55 * (mul == null ? 1 : mul));
  }
  ctx.restore();
  if (q.puffs) {
    ctx.save(); ctx.globalAlpha *= P.alpha;
    drawPuffs(ctx, q, x, foot, q.dust || DUSTC.other);
    ctx.restore();
  }
}
function drawArcs(ctx, q, x, foot, w, h, strength) {
  const tick = Math.floor(q.t / 0.06), path = [], big = Math.max(1, Math.min(2, w / 130)), n = Math.round(3 * big * big * 0.8 + 0.6);   // a big machine shorts out in more places
  for (let i = 0; i < n; i++) {
    if (noise(tick + i * 7, q.seed) < 0.25) continue;
    let px = x + (noise(tick, i + q.seed) - 0.5) * w * 0.7, py = foot - h * (0.25 + noise(tick + 3, i + q.seed) * 0.65);
    const line = [[px, py]];
    for (let k = 1; k <= 4; k++) { px += (noise(tick + k, i * 13 + q.seed) - 0.42) * 22 * big; py += (noise(tick + k * 5, i * 17 + q.seed) - 0.4) * 20 * big; line.push([px, py]); }
    path.push(line);
  }
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * strength; ctx.lineCap = 'butt';
  for (const pass of [[5, 'rgba(60,190,255,0.45)'], [2, '#e4fdff']]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0]; ctx.beginPath();
    for (const line of path) line.forEach(function (p, k) { if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.stroke();
  }
  ctx.globalAlpha = base;
}
const rigPictures = new WeakMap();
function rigPicture(q, draw, frame, rider, dark) {
  const it = q.it, sc = q.sc;
  let set = rigPictures.get(it); if (!set) { set = new Map(); rigPictures.set(it, set); }
  const key = frame + ':' + sc + ':' + q.type + ':' + dark;
  let part = set.get(key);
  if (!part) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(it.cw * sc); cv.height = Math.ceil(it.ch * sc);
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    if (rider) {
      if (rider.hole) { c.fillStyle = '#2b161b'; c.beginPath(); poly(c, rider.hole, 0, 0, sc); c.fill(); }
      c.beginPath(); c.rect(0, 0, cv.width, cv.height); poly(c, rider.cut, 0, 0, sc); c.clip('evenodd');
    }
    draw(c, dark ? tintSheet(it, 'dead') : it, frame, it.ax * sc, it.ay * sc, { scale: sc });
    part = { img: cv, ax: it.ax * sc, ay: it.ay * sc - q.h * sc * 0.4 }; set.set(key, part);
  }
  return part;
}
function drawRig(ctx, q, P, draw, frame, x, foot, ox, oy, rider, flame) {
  const sc = q.sc, it = q.it, o = { scale: sc }, w = q.w * sc, h = q.h * sc, k = DEATH.wreck[q.type] || DEATH.wreck.cart, base = ctx.globalAlpha;
  const cy = foot - h * 0.4;
  const lift = Math.max(0, Math.sin(P.rot) * w * 0.4 + Math.cos(P.rot) * h * 0.4 - h * 0.4);
  if (globalThis.I4PIXELFX) {
    globalThis.I4PIXELFX.turned(ctx, rigPicture(q, draw, frame, rider, false), x, cy - lift + P.hop, P.rot);
    if (P.dark > 0) {
      ctx.globalAlpha = base * P.dark;
      globalThis.I4PIXELFX.turned(ctx, rigPicture(q, draw, frame, rider, true), x, cy - lift + P.hop, P.rot); ctx.globalAlpha = base;
    }
  } else {
  ctx.save();
  ctx.translate(x, cy - lift + P.hop); ctx.rotate(P.rot); ctx.translate(-x, -cy);
  if (rider) {
    if (rider.hole) { ctx.fillStyle = '#2b161b'; ctx.beginPath(); poly(ctx, rider.hole, ox, oy, sc); ctx.fill(); }
    ctx.beginPath(); ctx.rect(ox - 10, oy - 10, it.cw * sc + 20, it.ch * sc + 20); poly(ctx, rider.cut, ox, oy, sc); ctx.clip('evenodd');
  }
  draw(ctx, it, frame, x, foot, o);
  if (P.dark > 0) { ctx.globalAlpha = base * P.dark; draw(ctx, tintSheet(it, 'dead'), frame, x, foot, o); ctx.globalAlpha = base; }
  ctx.restore();
  }
  if (P.u > 0) drawFire(ctx, q, x, foot, w, h, k.fire, { y: cy - lift + P.hop, rot: P.rot }, flame);
  if (rider) drawRider(ctx, q, P, draw, frame, x, foot, rider);
  drawPieces(ctx, q, P, x - P.back, foot, k);
}
function drawFire(ctx, q, x, foot, w, h, size, turn, flame) {
  if (!flame) return;
  const grow = unit((q.t - q.t0) / 0.2) * unit((q.len - q.t) / 0.5), c = Math.cos(turn.rot), s = Math.sin(turn.rot);
  const even4 = (v) => Math.round(v / 4) * 4, was = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const px = (i - 1) * w * 0.24, py = -h * (0.02 + 0.09 * (i % 2));   // from the wreck's middle
    const tall = even4((22 + (i % 2) * 10) * size * grow), wide = even4((i % 2 ? 20 : 16) * size * grow);
    if (tall >= 4) flame(x + px * c - py * s, turn.y + px * s + py * c + 4, tall, wide, q.t, (q.seed || 0) + i * 3, was);
    ctx.globalAlpha = was;
  }
}
const riderPictures = new WeakMap();
function drawRider(ctx, q, P, draw, frame, x, foot, rider) {
  const sc = q.sc, it = q.it, u = P.u;
  const midX = x - P.back - it.ax * sc + rider.mid[0] * sc, midY = foot - it.ay * sc + rider.mid[1] * sc;
  const rest = foot - 16 * sc, h0 = Math.max(0, rest - midY) + (q.air ? Math.max(0, q.floor - q.y) : 0);
  const up = bounceY(h0, 230, 800, u, 0.22);
  const px = midX + 135 * Math.min(u, 0.85), py = rest + (q.air ? q.floor - q.y : 0) - up, rot = Math.min(u * 4.5, 1.9);
  if (globalThis.I4PIXELFX) {
    let set = riderPictures.get(it); if (!set) { set = new Map(); riderPictures.set(it, set); }
    const key = frame + ':' + sc + ':' + q.type;
    let part = set.get(key);
    if (!part) {
      const cv = document.createElement('canvas'); cv.width = Math.ceil(it.cw * sc); cv.height = Math.ceil(it.ch * sc);
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      c.beginPath(); poly(c, rider.cut, 0, 0, sc); c.clip(); draw(c, it, frame, it.ax * sc, it.ay * sc, { scale: sc });
      part = { img: cv, ax: rider.mid[0] * sc, ay: rider.mid[1] * sc }; set.set(key, part);
    }
    if (globalThis.I4PIXELFX.turned(ctx, part, px, py, rot)) return;
  }
  ctx.save();
  ctx.translate(px, py); ctx.rotate(rot); ctx.translate(-midX, -midY);
  ctx.beginPath(); poly(ctx, rider.cut, midX - rider.mid[0] * sc, midY - rider.mid[1] * sc, sc); ctx.clip();
  draw(ctx, it, frame, midX - rider.mid[0] * sc + it.ax * sc, midY - rider.mid[1] * sc + it.ay * sc, { scale: sc });
  ctx.restore();
}
function drawPieces(ctx, q, P, x, foot, k) {
  const u = P.u, w = q.w * q.sc, h = q.h * q.sc, ground = foot + (q.air ? q.floor - q.y : 0);
  if (u <= 0) return;
  for (let i = 0; i < k.wheels; i++) {
    const r = k.wheel * q.sc, sx = x + (i ? 0.3 : -0.3) * w, vx = 90 + 90 * noise(i, q.seed);
    const up = bounceY(ground - foot + r, 190 + 120 * noise(i + 3, q.seed), 900, u, 0.45);
    const px = sx + vx * Math.min(u, 1.3), py = ground - r - Math.max(0, up - r);
    if (globalThis.I4PIXELFX) {
      const P = globalThis.I4PIXELFX;
      P.ring(ctx, px, py, r, r, '#30272b', 4); P.ring(ctx, px, py, Math.max(2, r - 3), Math.max(2, r - 3), '#78615c', 2);
      for (let j = 0; j < 3; j++) { const a = j * Math.PI / 3 + Math.min(u, 1.3) * vx / r; P.line(ctx, px - Math.cos(a) * (r - 3), py - Math.sin(a) * (r - 3), px + Math.cos(a) * (r - 3), py + Math.sin(a) * (r - 3), '#948078'); }
      continue;
    }
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.min(u, 1.3) * vx / r);
    ctx.strokeStyle = '#1c0f12'; ctx.lineWidth = Math.max(4, r * 0.42); ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = '#7a4038'; ctx.lineWidth = Math.max(2, r * 0.18); ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 6.2832); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath();
    for (let a = 0; a < 3; a++) { const c = Math.cos(a * 1.0472) * (r - 2), n = Math.sin(a * 1.0472) * (r - 2); ctx.moveTo(-c, -n); ctx.lineTo(c, n); }
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < k.plates; i++) {
    const size = (6 + 8 * noise(i, q.seed + 1)) * q.sc * (w > 200 ? 1.5 : 1), sx = x + (noise(i + 1, q.seed) - 0.5) * w * 0.7;
    const vx = -40 + 230 * noise(i + 2, q.seed), t = Math.min(u, 1.2);
    const up = bounceY(h * 0.55 + (ground - foot), 130 + 200 * noise(i + 5, q.seed), 900, u, 0.35);
    if (globalThis.I4PIXELFX) { globalThis.I4PIXELFX.chip(ctx, sx + vx * t, ground - 3 - up, ['#8a3a33', '#5b3438', '#b07a2a'][i % 3], size, t * (6 + 8 * noise(i + 7, q.seed))); continue; }
    ctx.save(); ctx.translate(sx + vx * t, ground - 3 - up); ctx.rotate(t * (6 + 8 * noise(i + 7, q.seed)));
    ctx.fillStyle = '#1c0f12'; ctx.fillRect(-size / 2 - 1, -size / 3 - 1, size + 2, size * 0.66 + 2);
    ctx.fillStyle = ['#8a3a33', '#5b3438', '#b07a2a'][i % 3]; ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
    ctx.restore();
  }
}

function drawDots(ctx, x, y, m, u) {
  const n = m.big || m.crit ? HIT.bigDots : HIT.dots, t = u * HIT.markT;
  const color = m.armored ? (u < 0.5 ? '#ffffff' : '#a8d4f2') : (u < 0.5 ? '#fff0b8' : '#ff9c3c');
  const size = u < 0.55 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (((m.n * 37 + i * 61) % 100) / 99 - 0.5) * 2.4, v = 190 + ((m.n * 29 + i * 83) % 170);
    const px = Math.round(x + Math.cos(a) * (7 + v * t)) - (size >> 1), py = Math.round(y + Math.sin(a) * (5 + v * t) + 260 * t * t) - (size >> 1);
    ctx.fillStyle = '#2a120c'; ctx.fillRect(px - 1, py - 1, size + 2, size + 2);
    ctx.fillStyle = color; ctx.fillRect(px, py, size, size);
  }
}

export function drawMarks(ctx, target, now, mul) {
  const list = marksOf(target, now); if (!list.length) return;
  const blur = ctx.shadowBlur; ctx.shadowBlur = 0;
  for (const m of list) {
    const u = age(now, m.at) / HIT.markT, x = Math.round(target.x + m.dx), y = Math.round(target.y + m.dy);
    const size = (m.big ? 19 : 14) * (m.crit ? 1.3 : 1), turn = (m.n * 2.39996) % (Math.PI / 2);
    const inner = size * u * 0.7, outer = size * (0.55 + u * 0.6);
    ctx.globalAlpha = (1 - u * u) * (mul == null ? 1 : mul);
    if (globalThis.I4PIXELFX) { globalThis.I4PIXELFX.spark(ctx, x, y, u, m.armored, m.big || m.crit); drawDots(ctx, x, y, m, u); continue; }
    for (const pass of [[5, '#2a120c'], [3, m.armored ? '#dfe6ee' : '#ffa448']]) {
      ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0]; ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = turn + i * Math.PI / 2, far = i % 2 ? outer * 0.7 : outer;
        ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner); ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
      }
      ctx.stroke();
    }
    const core = Math.max(1, Math.round((1 - u) * (m.big ? 7 : 5)));
    ctx.fillStyle = m.crit ? '#ffe45a' : '#fff6d8'; ctx.fillRect(x - (core >> 1), y - (core >> 1), core, core);
    ctx.fillStyle = m.armored ? '#c9d0d8' : '#ffd27a';
    for (let i = 0; i < 2; i++) {
      const vx = 70 + ((m.n * 37 + i * 53) % 60), vy = -60 + ((m.n * 29 + i * 71) % 110), t = u * HIT.markT;
      ctx.fillRect(Math.round(x + vx * t), Math.round(y + vy * t + 500 * t * t), 2, 2);
    }
    drawDots(ctx, x, y, m, u);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = blur;
}

export const RIG = {
  cart: { wheels: [[-16, 11], [24, 11]] },
  bike: { wheels: [[-61, 22], [52, 22]] },
  truck: { wheels: [[-14, 20], [35, 20], [82, 20]] },
  hooktruck: { wheels: [[-56, 22], [17, 22], [89, 22]] },
};
export const DUSTC = { home: '#c4b8ae', sand: '#e6c48e', storm: '#cfb184', star: '#a4a6cc', warm: '#d2b384', other: '#c2ad90' };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function bob(e, now, mul) {
  const m = mul == null ? 1 : mul;
  if (e.type === 'glider') return Math.round(Math.sin(now * 2.4 + e.id * 1.9) * 3.4 * m) || 0;
  if (!RIG[e.type]) return 0;
  const k = Math.floor(now * 13 + e.id * 3.7), h = hash(k);
  const up = h < 0.16 ? 2 : h < 0.5 ? 1 : 0;
  return -Math.round(up * m) || 0;
}

export const LUMP = { low: 0.6, back: 0.15 };
export function lumpPixels(data, W, H, cw, ch) {
  const out = [], seen = new Uint8Array(W * H), stack = [];
  for (let c0 = 0; c0 + cw <= W; c0 += cw) {
    const blobs = [];
    for (let y = 0; y < ch; y++) for (let x = c0; x < c0 + cw; x++) {
      const i0 = y * W + x;
      if (seen[i0] || data[i0 * 4 + 3] <= 20) continue;
      const b = { px: [], minx: cw, maxx: 0, miny: ch };
      seen[i0] = 1; stack.push(i0);
      while (stack.length) {
        const i = stack.pop(), ix = i % W, iy = (i - ix) / W;
        b.px.push(i);
        b.minx = Math.min(b.minx, ix - c0); b.maxx = Math.max(b.maxx, ix - c0); b.miny = Math.min(b.miny, iy);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = ix + dx, ny = iy + dy, j = ny * W + nx;
          if (nx >= c0 && nx < c0 + cw && ny >= 0 && ny < ch && !seen[j] && data[j * 4 + 3] > 20) { seen[j] = 1; stack.push(j); }
        }
      }
      blobs.push(b);
    }
    let body = null;
    for (const b of blobs) if (!body || b.px.length > body.px.length) body = b;
    for (const b of blobs) if (b !== body && b.miny > ch * LUMP.low && b.minx >= body.maxx - cw * LUMP.back) for (const i of b.px) out.push(i);
  }
  return out;
}
const cleaned = new WeakMap();   // sheet -> the same sheet without the lumps and the painted effects (built once)
export function cleanSheet(it, type) {
  if (!it || typeof document === 'undefined') return it;
  const seq = it.meta && it.meta.death_seq;
  const dying = seq && PAINT.keep.indexOf(type) < 0 ? seq.map((s) => s[0]) : null;
  if (!RIG[type] && !dying) return it;
  let out = cleaned.get(it);
  if (out) return out;
  out = it;
  try {
    const c = document.createElement('canvas'); c.width = it.img.width; c.height = it.img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(it.img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const lumps = RIG[type] ? lumpPixels(d.data, c.width, c.height, it.cw, it.ch) : [];
    for (const i of lumps) d.data[i * 4 + 3] = 0;
    const paint = dying ? cleanPaint(d.data, c.width, it.cw, it.ch, it.ax, it.ay, dying) : null;
    if (lumps.length || paint) {
      g.putImageData(d, 0, 0);
      out = Object.assign({}, it, { img: c, copies: null, paint: paint });   // its own flash and burning copies
    }
  } catch (err) { /* keep the painted sheet */ }
  cleaned.set(it, out);
  return out;
}

export const PAINT = {
  star: [[214, 92, 40], [248, 166, 58], [255, 236, 168]],                        // the exact colours they were painted in
  puff: [[116, 100, 108], [139, 121, 126], [167, 148, 147], [118, 101, 107]],
  keep: ['glider'],   // its fall is made from these frames and stays as it is
  reach: 40,          // how far to look for the body around a painted dot
  least: 14,          // smaller patches (loose flecks) are only removed
};
function paintOf(data, i) {
  if (data[i * 4 + 3] <= 20) return 0;
  const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
  for (let k = 1; k <= 2; k++) for (const c of k === 1 ? PAINT.star : PAINT.puff) if (Math.abs(r - c[0]) < 2 && Math.abs(g - c[1]) < 2 && Math.abs(b - c[2]) < 2) return k;
  return 0;
}
function underPaint(data, W, cw, ch, f, list) {
  const out = new Int32Array(cw * ch).fill(-1), painted = new Uint8Array(cw * ch), seen = new Uint8Array(cw * ch);
  for (const p of list) painted[p] = 1;
  const count = Math.floor(W / cw), at = (g, x, y) => y * W + g * cw + x;
  for (const first of list) {
    if (seen[first]) continue;
    const patch = [first], ring = [];
    seen[first] = 1;
    const near = new Set();
    for (let i = 0; i < patch.length; i++) {
      const x = patch[i] % cw, y = (patch[i] - x) / cw;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * cw + nx;
        if (nx < 0 || nx >= cw || ny < 0 || ny >= ch) continue;
        if (painted[j]) { if (!seen[j] && Math.abs(dx) < 3 && Math.abs(dy) < 3) { seen[j] = 1; patch.push(j); } }
        else if (data[at(f, nx, ny) * 4 + 3] > 20) near.add(j);
      }
    }
    const every = Math.max(1, Math.floor(near.size / 90));
    let n = 0;
    for (const j of near) if (n++ % every === 0) ring.push(j);
    if (ring.length < 12) continue;
    let best = 0.7, from = -1, ox = 0, oy = 0;
    for (let g = 0; g < count && best < 0.86; g++) {
      if (g === f) continue;
      for (let sy = -4; sy <= 4; sy++) for (let sx = -4; sx <= 4; sx++) {
        let hit = 0, miss = 0;
        const most = ring.length * (1 - best);
        for (let i = 0; i < ring.length && miss <= most; i++) {
          const x = ring[i] % cw, y = (ring[i] - x) / cw, nx = x + sx, ny = y + sy;
          const a = at(f, x, y) * 4, b = at(g, nx, ny) * 4;
          if (nx >= 0 && nx < cw && ny >= 0 && ny < ch && data[b + 3] > 20 && Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]) < 36) hit++;
          else miss++;
        }
        if (hit / ring.length > best) { best = hit / ring.length; from = g; ox = sx; oy = sy; }
      }
    }
    if (from < 0) continue;
    for (const p of patch) {
      const x = p % cw + ox, y = Math.floor(p / cw) + oy;
      if (x >= 0 && x < cw && y >= 0 && y < ch && !paintOf(data, at(from, x, y))) out[p] = at(from, x, y);
    }
  }
  return out;
}

export function cleanPaint(data, W, cw, ch, ax, ay, frames) {
  let found = null;
  for (const f of new Set(frames)) {
    const x0 = f * cw, at = (x, y) => y * W + x0 + x, mark = new Uint8Array(cw * ch), list = [];
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const k = paintOf(data, at(x, y)); if (k) { mark[y * cw + x] = k; list.push(y * cw + x); } }
    if (!list.length) continue;
    const spots = { star: [], puff: [] }, seen = new Uint8Array(cw * ch);
    for (const first of list) {
      if (seen[first]) continue;
      const k = mark[first], stack = [first]; let n = 0, lx = cw, hx = 0, ly = ch, hy = 0;
      seen[first] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % cw, y = (p - x) / cw;
        n++; lx = Math.min(lx, x); hx = Math.max(hx, x); ly = Math.min(ly, y); hy = Math.max(hy, y);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy, j = ny * cw + nx;
          if (nx >= 0 && nx < cw && ny >= 0 && ny < ch && !seen[j] && mark[j] === k) { seen[j] = 1; stack.push(j); }
        }
      }
      if (n >= PAINT.least) spots[k === 1 ? 'star' : 'puff'].push({ x: Math.round((lx + hx) / 2) - ax, y: hy - ay, w: hx - lx + 1, h: hy - ly + 1, n: n });
    }
    spots.star.sort((a, b) => b.n - a.n); spots.puff.sort((a, b) => b.n - a.n);
    const body = (x, y) => x >= 0 && x < cw && y >= 0 && y < ch && !mark[y * cw + x] && data[at(x, y) * 4 + 3] > 20;
    const ray = (x, y, dx, dy) => { for (let s = 1; s <= PAINT.reach; s++) if (body(x + dx * s, y + dy * s)) return 1; return 0; };
    const inside = new Uint8Array(cw * ch);
    for (const p of list) { const x = p % cw, y = (p - x) / cw; inside[p] = ray(x, y, -1, 0) + ray(x, y, 1, 0) + ray(x, y, 0, -1) + ray(x, y, 0, 1) >= 3 ? 1 : 0; }
    const src = new Int32Array(cw * ch).fill(-1);
    let front = [];
    for (const p of list) {
      if (!inside[p]) continue;
      const x = p % cw, y = (p - x) / cw;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (body(x + dx, y + dy)) { src[p] = (y + dy) * cw + x + dx; front.push(p); break; }
    }
    for (let i = 0; i < front.length; i++) {
      const p = front[i], x = p % cw, y = (p - x) / cw;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
        const nx = x + dx, ny = y + dy, j = ny * cw + nx;
        if (nx >= 0 && nx < cw && ny >= 0 && ny < ch && inside[j] && src[j] < 0) { src[j] = src[p]; front.push(j); }
      }
    }
    const real = underPaint(data, W, cw, ch, f, list);
    const burnt = (x, y, p) => mark[p] === 1 && vnoise(x / 4 + f, y / 4) > 0.55;
    for (const p of list) {
      const x = p % cw, y = (p - x) / cw, i = at(x, y) * 4;
      if (real[p] >= 0) {
        const j = real[p] * 4, shade = burnt(x, y, p) ? 0.68 : 1;
        data[i] = data[j] * shade; data[i + 1] = data[j + 1] * shade; data[i + 2] = data[j + 2] * shade; data[i + 3] = data[j + 3];
        continue;
      }
      if (src[p] < 0) { data[i + 3] = 0; continue; }
      const sx = src[p] % cw, j = at(sx, (src[p] - sx) / cw) * 4, shade = burnt(x, y, p) ? 0.6 : 0.86;
      data[i] = data[j] * shade; data[i + 1] = data[j + 1] * shade; data[i + 2] = data[j + 2] * shade; data[i + 3] = 255;
    }
    (found || (found = {}))[f] = spots;
  }
  return found;
}

export const PUFF = { sizes: [24, 40, 60, 84], sets: 3, frames: 10, life: 0.8 };
function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = noise(i, j), b = noise(i + 1, j), c = noise(i, j + 1), d = noise(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function puffPixels(size, set, frame) {
  const w = size, h = Math.round(size * 0.62), tone = new Uint8Array(w * h), age = frame / (PUFF.frames - 1), seed = set * 17.3 + 3.1;
  const rx = w * (0.16 + 0.04 * age), ry = h * (0.27 + 0.1 * age);
  const lobes = [-1, 0, 1].map((s) => [w / 2 + s * w * (0.19 + 0.15 * age) + (noise(seed, s) - 0.5) * w * 0.14,
    h - ry * (s ? 0.6 : 0.9) - age * h * (0.1 + 0.22 * noise(s, seed)), 0.66 + 0.42 * noise(seed + 5, s)]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = (x >> 1) * 2 + 1, cy = (y >> 1) * 2 + 1;   // worked out in clumps of two dots, cut in single ones
    let val = -9, top = 0;
    for (const l of lobes) {
      const dx = (cx - l[0]) / (rx * l[2]), dy = (cy - l[1]) / (ry * l[2]), v = 1 - dx * dx - dy * dy;
      if (v > val) { val = v; top = dy; }
    }
    val += (vnoise(cx / 6 + seed, cy / 6 + age * 1.6) - 0.5) * (2.1 + age) + (vnoise(x / 2.5 - seed, y / 2.5) - 0.5) * 0.8 - age * age * 0.7;
    if (val <= 0.12) continue;
    if (val < 0.34 + age * 0.3 && ((x >> 1) + (y >> 1)) % 2) continue;   // a ragged, dotted edge
    if (vnoise(cx / 4.5 - seed * 2, cy / 4.5 + age * 2.2) > 0.76 - age * 0.34) continue;   // holes open from inside
    const lit = -top + (vnoise(cx / 5 + 9, cy / 5 + seed) - 0.5) * 1.7;
    tone[y * w + x] = lit > 0.62 ? 3 : lit > -0.1 ? 2 : 1;
  }
  return { w: w, h: h, tone: tone };
}
const puffs = new Map();
function puffSprite(color, si, set, frame) {
  const key = color + si + '.' + set + '.' + frame;
  let c = puffs.get(key);
  if (c) return c;
  const P = puffPixels(PUFF.sizes[si], set, frame), n = parseInt(color.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255];
  c = document.createElement('canvas'); c.width = P.w; c.height = P.h;
  const g = c.getContext('2d'), img = g.createImageData(P.w, P.h), ink = [42, 34, 38], mix = [0.68, 0.56, 0.44];
  for (let p = 0; p < P.tone.length; p++) {
    const t = P.tone[p];
    if (!t) continue;
    for (let k = 0; k < 3; k++) img.data[p * 4 + k] = rgb[k] + (ink[k] - rgb[k]) * mix[t - 1];
    img.data[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  puffs.set(key, c);
  return c;
}

export function paintedStep(q, s) {
  const paint = q.it && q.it.paint, out = [];
  if (!paint || !s || q.seen === s[0] || (q.t0 != null && q.t < q.t0)) return out;
  q.seen = s[0];
  const here = paint[s[0]];
  if (!here) return out;
  const sc = q.sc, rider = DEATH.riders[q.type], big = q.type === 'truck' || q.type === 'hooktruck';
  const x = q.x + (rider ? 0 : s[2] * sc) + (q.style ? deathPose(q).back : 0), foot = q.y + (q.air || rider ? 0 : (s[3] || 0) * sc);
  const star = here.star[0];
  if (star && q.type !== 'cart') {
    if (!q.booms) { q.booms = 1; q.boomAt = q.t; out.push({ x: x + star.x * sc, y: foot + (star.y - star.h / 2) * sc, r: big ? 60 : 40, kind: big ? 'cart' : 'shell' }); }
    else if (big && q.booms < 2 && q.t - q.boomAt > 0.2) { q.booms = 2; out.push({ x: x + star.x * sc, y: foot + (star.y - star.h / 2) * sc, r: 40, kind: 'shell' }); }
  }
  const list = q.puffs || (q.puffs = []);
  for (const p of here.puff.slice(0, 4)) {
    const wide = p.w * sc;
    if (list.length >= 10 || list.some((o) => q.t - o.t0 < 0.3 && Math.abs(o.dx - p.x * sc) < wide * 0.6)) continue;
    let si = 0;
    while (si < PUFF.sizes.length - 1 && PUFF.sizes[si] < wide) si++;
    list.push({ dx: p.x * sc, dy: p.y * sc + 1, t0: q.t, si: si, set: ((q.seed || 0) + list.length) % PUFF.sets });
  }
  return out;
}
function drawPuffs(ctx, q, x, foot, color) {
  if (!q.puffs || typeof document === 'undefined') return;
  for (const p of q.puffs) {
    const age = (q.t - p.t0) / PUFF.life;
    if (age < 0 || age >= 1) continue;
    const c = puffSprite(color, p.si, p.set, Math.floor(age * PUFF.frames)), was = ctx.globalAlpha;
    ctx.globalAlpha = was * 0.8;   // dust, not a solid lump: the ground shows through
    ctx.drawImage(c, Math.round(x + p.dx - c.width / 2), Math.round(foot + p.dy - c.height));
    ctx.globalAlpha = was;
  }
}

export function dustPuffs(e, now, vx) {
  const rig = RIG[e.type];
  if (!rig) return [];
  const sc = e.scale > 1 ? e.scale : 1, out = [], speed = Math.max(90, vx);
  rig.wheels.forEach(function (wh, w) {
    const rear = w === rig.wheels.length - 1, n = rear ? 7 : 3, life = rear ? 0.55 : 0.3;
    for (let i = 0; i < n; i++) {
      const t = now / life + i / n + hash(e.id + w * 5.3), u = t - Math.floor(t), r0 = hash(Math.floor(t) * 3 + i + w * 11 + e.id);
      const size = (rear ? 1 : 0.55) * (wh[1] * 0.35 + u * wh[1] * (0.7 + r0 * 0.5));
      out.push({
        x: e.x + (wh[0] + wh[1] * 0.7) * sc + speed * life * u * (0.55 + r0 * 0.2),
        y: e.y - size * sc * 0.6 - u * (rear ? 16 + r0 * 14 : 6) * sc,
        r: Math.max(2, Math.round(size * sc / 2) * 2), a: (rear ? 0.62 : 0.42) * (1 - u) * Math.min(1, u * 7 + 0.35), u: u, r0: r0, rear: rear,
      });
    }
  });
  return out;
}
export function drawDust(ctx, e, now, vx, zone) {
  const list = dustPuffs(e, now, vx);
  if (!list.length) return;
  const a0 = ctx.globalAlpha, col = DUSTC[zone] || DUSTC.other;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    ctx.globalAlpha = a0 * Math.min(0.85, p.a * 1.6);   // the frames thin themselves out, so the alpha stays higher
    drawDustCloud(ctx, col, dustSize(p.r * 3), i, p.u, p.x + p.r * 0.5, p.y + p.r);
    if (p.rear && p.r0 > 0.45) {   // a pebble thrown in a low arc
      ctx.globalAlpha = a0 * (1 - p.u); ctx.fillStyle = '#4a382c';
      ctx.fillRect(Math.round(p.x + 14 * p.u), Math.round(e.y - 4 - Math.sin(p.u * Math.PI) * (14 + p.r0 * 18)), 3, 3);
    }
  }
  ctx.globalAlpha = a0;
}

export function keyScale(ctx) { const m = ctx.getTransform(); return Math.max(0.01, Math.round(Math.hypot(m.a, m.b) * 100) / 100); }

export function shadowSize(w) { return { rx: Math.max(10, Math.round(w * 0.54)), ry: Math.max(4, Math.min(15, Math.round(w * 0.085))) }; }
const shades = new Map();
function shadeImage(rx, ry, k) {
  const key = rx + '|' + ry + '|' + k;
  let c = shades.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.ceil((rx + 1) * 2 * k); c.height = Math.ceil((ry + 1) * 2 * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k * ry / rx, c.width / 2, c.height / 2);   // a round gradient squashed flat
  const soft = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  soft.addColorStop(0, 'rgba(22,13,16,0.60)'); soft.addColorStop(0.6, 'rgba(22,13,16,0.44)'); soft.addColorStop(1, 'rgba(22,13,16,0)');
  g.fillStyle = soft; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  g.fillStyle = 'rgba(18,10,12,0.30)'; g.beginPath(); g.ellipse(0, 0, rx * 0.66, Math.max(1.5, ry * 0.4), 0, 0, Math.PI * 2); g.fill();
  shades.set(key, c);
  return c;
}
export function drawShadow(ctx, x, y, w, strength) {
  const s = shadowSize(w), k = keyScale(ctx), c = shadeImage(s.rx, s.ry, k), a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (strength == null ? 1 : strength);
  ctx.drawImage(c, x - c.width / 2 / k, y - c.height / 2 / k, c.width / k, c.height / k);
  ctx.globalAlpha = a0;
}

const farRow = (e) => e.kind === 'ground' && e.st === 'walk' ? (e.row >= 2 ? 2 : e.row >= 1 ? 1 : 0) : 0;
const rank = (e) => e.kind === 'ground' && e.st === 'walk' ? (e.pat ? 0.5 : -farRow(e)) : 1;   // 큰 공격을 하는 몸은 떼보다 앞
export function darkOrder(enemies) { return enemies.slice().sort((a, b) => rank(a) - rank(b)); }
export function rimmed(e) { return farRow(e) === 0; }
export function darkBody(ctx, draw, p, x, y, alpha) {   // rub out whatever is behind, then lay the faint body
  const a0 = ctx.globalAlpha, o = { scale: p.sc };
  ctx.globalCompositeOperation = 'destination-out';
  draw(ctx, p.sh, p.fr, x, y, o);
  ctx.globalCompositeOperation = 'source-over';
  if (alpha > 0) { ctx.globalAlpha = a0 * alpha; draw(ctx, p.sh, p.fr, x, y, o); ctx.globalAlpha = a0; }
}
let pane = null;
export function darkLayer(ctx) {   // an empty sheet the size of the screen, with the same transform
  const c = ctx.canvas;
  if (!pane) pane = document.createElement('canvas');
  if (pane.width !== c.width || pane.height !== c.height) { pane.width = c.width; pane.height = c.height; }
  const g = pane.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, pane.width, pane.height);
  g.imageSmoothingEnabled = false; g.setTransform(ctx.getTransform());
  return g;
}
export function blitLayer(ctx, g) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(g.canvas, 0, 0); ctx.restore(); }

export function moundRidge(u, now) {
  if (u <= 0 || u >= 1) return 0;
  const base = u < 0.22 ? 0.35 + 0.65 * Math.sin(u / 0.22 * Math.PI / 2) : 1 - 0.65 * Math.pow((u - 0.22) / 0.78, 1.4);
  return Math.max(0, base + 0.16 * Math.sin(u * 17 - now * 10) * (1 - u * 0.5)) * Math.min(1, u * 9, (1 - u) * 6);
}
export function clipMound(ctx, e, sc, low, vis, k, now) {
  const span = 140 * sc, x0 = e.x - span / 2, h = (x) => low * 1.1 * k * moundRidge((x - x0) / span, now);
  const hump = (top, a, b, foot) => {
    ctx.beginPath(); ctx.moveTo(a, foot);
    for (let x = a; x < b; x += 5) ctx.lineTo(Math.round(x), Math.round(top(x)));
    ctx.lineTo(b, Math.round(top(b))); ctx.lineTo(b, foot); ctx.closePath();
  };
  if (k > 0) {
    hump((x) => e.y - h(x) - 2, x0, x0 + span, e.y + 3); ctx.fillStyle = EARTH[0]; ctx.fill();
    hump((x) => e.y - h(x), x0 + 2, x0 + span - 2, e.y + 2); ctx.fillStyle = EARTH[2]; ctx.fill();
    for (let x = x0 + 5; x < x0 + span - 5; x += 3) {   // the sky lights the back of the ridge
      const t = h(x); if (t < 3) continue;
      ctx.fillStyle = EARTH[3]; ctx.fillRect(Math.round(x), Math.round(e.y - t), 3, 1.5);
      ctx.fillStyle = EARTH[1]; ctx.fillRect(Math.round(x), Math.round(e.y - t * 0.3), 3, Math.round(t * 0.3) + 1);
    }
  }
  if (vis === null) hump((x) => e.y + 6 * (1 - k) - h(x), e.x - e.w * 2, e.x + e.w * 2, e.y - 2000);
  else hump((x) => e.y - vis * (1 - k) - h(x), e.x - e.w, e.x + e.w, e.y + 6);
  ctx.clip();
}
export function moundClods(e, sc, now, vx) {
  const out = [], span = 140 * sc, pace = Math.max(0.8, Math.min(2.2, (vx || 0) / span));
  const n = Math.round(16 * sc);
  for (let i = 0; i < n; i++) {
    const t = now * pace + i / n + hash(e.id * 3 + i) * 0.4, u = t - Math.floor(t);   // 0 front .. 1 back
    const r = hash(Math.floor(t) * 7 + i * 13 + e.id), lift = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
    const w = Math.round((5 + r * 7) * sc), h = Math.round((2 + lift * (4 + r * 7)) * sc);
    const up = i % 2 ? 18 * sc * moundRidge(u, now) : 0;   // every other one rides the ridge
    out.push({ x: Math.round(e.x - span / 2 + u * span - w / 2), y: Math.round(e.y + 2 - h + u * 3 - up), w: w, h: h, c: r, a: u > 0.82 ? (1 - u) / 0.18 : 1 });
  }
  for (let i = 0; i < 5; i++) {   // loose lumps tossed over the front
    const t = now * 2.1 + i / 5 + e.id * 0.37, u = t - Math.floor(t), r = hash(Math.floor(t) * 5 + i + e.id);
    const s = Math.round((3 + r * 4) * sc);
    out.push({ x: Math.round(e.x - span / 2 + 8 * sc + u * (30 + r * 50) * sc), y: Math.round(e.y - 4 - Math.sin(u * Math.PI) * (10 + r * 22) * sc), w: s, h: s, c: r, a: 1 - u * 0.5 });
  }
  return out;
}
const EARTH = ['#35210f', '#59391e', '#76502b', '#c29559', '#e2bd7e'];   // a step darker than the desert floor, lit from above
const clods = new Map();
function clodSprite(w, h, v) {
  const key = w + 'x' + h + ':' + v;
  let s = clods.get(key);
  if (s) return s;
  const W = w * 2 + 2, H = h * 2 + 2, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), rgb = EARTH.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const img = g.createImageData(W, H), rx = W / 2, ry = H / 2;
  const inside = (x, y) => {
    const dx = (x + 0.5 - rx) / rx, dy = (y + 0.5 - ry) / ry, a = Math.atan2(dy, dx);
    return Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dy), 2.2) <= 1 + 0.22 * Math.sin(a * 3 + v * 2.1) + 0.12 * Math.sin(a * 7 + v);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    const u = (y + 0.5) / H, slant = u + 0.1 * (x / W - 0.5) + 0.07 * Math.sin(x * 0.9 + v * 3);
    let t = slant < 0.2 ? 4 : slant < 0.42 ? 3 : slant < 0.74 ? 2 : 1;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1) || !inside(x, y - 1) || x === 0 || y === 0 || x === W - 1 || y === H - 1) t = 0;
    const i = (y * W + x) * 4;
    img.data[i] = rgb[t][0]; img.data[i + 1] = rgb[t][1]; img.data[i + 2] = rgb[t][2]; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  clods.set(key, cv);
  return cv;
}
const earthed = new WeakMap(), SOIL = [[50, '#35210f'], [86, '#4c3119'], [112, '#654425'], [140, '#7f5b32'], [168, '#a57e49'], [256, '#c8a066']];
export function earthPic(pic) {
  let out = earthed.get(pic);
  if (out) return out;
  if (!pic || !pic.img || !pic.img.width) return pic;
  const cv = document.createElement('canvas');
  cv.width = pic.img.width; cv.height = pic.img.height;
  const g = cv.getContext('2d');
  g.drawImage(pic.img, 0, 0);
  const img = g.getImageData(0, 0, cv.width, cv.height), d = img.data, ramp = SOIL.map((s) => [1, 3, 5].map((i) => parseInt(s[1].slice(i, i + 2), 16)));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], k = SOIL.findIndex((s) => l < s[0]);
    d[i] = ramp[k][0]; d[i + 1] = ramp[k][1]; d[i + 2] = ramp[k][2];
  }
  g.putImageData(img, 0, 0);
  out = Object.assign({}, pic, { img: cv });
  earthed.set(pic, out);
  return out;
}
export function drawMound(ctx, e, sc, now, vx) {
  const a0 = ctx.globalAlpha, smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  for (const m of moundClods(e, sc, now, vx)) {
    ctx.globalAlpha = a0 * m.a;
    ctx.drawImage(clodSprite(m.w, m.h, Math.floor(m.c * 4)), m.x - 0.5, m.y - 0.5, m.w + 1, m.h + 1);
  }
  ctx.globalAlpha = a0; ctx.imageSmoothingEnabled = smooth;
}

const ARCS = 5, CHIPS = 6;
export function createImpact(K) {
  const slots = (n, make) => Array.from({ length: n }, make);
  const burstSlot = () => ({ life: 0, total: 1, x: 0, y: 0, r: 0, w: 0, dir: 0, n: 0, wave: false, a: new Float32Array(ARCS * 4), c: new Float32Array(CHIPS * 3) });
  const bursts = slots(K.ringCap, burstSlot), big = burstSlot(), streaks = slots(K.streakCap, () => ({ life: 0, total: 1, x: 0, y: 0, dx: 0, dy: 0, crit: false }));
  const at = [-9, -9], ax = [0, 0], ag = [null, null];   // the last two kills: time, x, foot line (null = in the air)
  let nBurst = 0, nStreak = 0, lastBig = -9, hush = -9, kx = 0, ky = 0, kt = 0;   // n... = how many were added since the last update (one picture)
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;   // its own numbers: every burst a little different
  const free = (list) => list.find((q) => q.life <= 0);
  let piled = -9;   // when the last bomb cart blast went off
  const reset = () => { for (const q of bursts) q.life = 0; for (const q of streaks) q.life = 0; big.life = 0; at[0] = at[1] = lastBig = hush = piled = -9; nBurst = nStreak = kt = 0; };
  const pile = (now) => { const over = now >= piled && now - piled < K.boomPile; piled = now; return over; };
  const update = (dt) => {
    for (const q of bursts) q.life -= dt;
    for (const q of streaks) q.life -= dt;
    big.life -= dt; kt = Math.max(0, kt - dt); nBurst = nStreak = 0;
  };
  const boom = (now) => { hush = now; big.life = 0; };
  const burst = (q, x, y, R, w, t, dir) => {
    q.x = x; q.y = y; q.r = R; q.w = w; q.dir = dir; q.wave = false; q.life = q.total = t;
    q.n = 3 + Math.floor(rnd() * (ARCS - 2));
    for (let i = 0; i < q.n; i++) {
      const th = dir + i * Math.PI * 2 / q.n + (rnd() - 0.5) * (i ? 0.9 : 0.4), ahead = Math.max(0, Math.cos(th - dir));
      q.a[i * 4] = th; q.a[i * 4 + 1] = 0.22 + rnd() * 0.26 + 0.12 * ahead; q.a[i * 4 + 2] = 0.68 + rnd() * 0.3 + 0.4 * ahead; q.a[i * 4 + 3] = 0.65 + rnd() * 0.55;
    }
    for (let i = 0; i < CHIPS; i++) {
      q.c[i * 3] = dir + (rnd() - 0.5) * (i < 4 ? 1.7 : 6.2); q.c[i * 3 + 1] = 0.95 + rnd() * 0.35; q.c[i * 3 + 2] = (i < 4 ? 0.45 : 0.25) + rnd() * 0.3;
    }
  };
  const wave = (q, x, gy, t, dir) => {
    q.x = x; q.y = gy; q.dir = dir; q.wave = true; q.w = K.bigW; q.life = q.total = t;
    for (let i = 0; i < CHIPS * 3; i++) q.c[i] = rnd();
  };
  const kill = (x, y, now, dir = 0, foot = null) => {
    const streak = now - at[0] <= K.streakT && now - at[0] >= 0 && (now - lastBig >= K.streakRest || now < lastBig);
    let wx = x, gy = foot;   // the wave starts on the ground of the last of the three that stood on it
    if (gy == null) for (let i = 1; i >= 0 && gy == null; i--) { gy = ag[i]; wx = ax[i]; }
    at[0] = at[1]; at[1] = now; ax[0] = ax[1]; ax[1] = x; ag[0] = ag[1]; ag[1] = foot;
    const quiet = now >= hush && now - hush < K.boomHush;
    if (streak) lastBig = now;
    if (streak && !quiet) {
      if (gy != null) wave(big, wx, gy, K.bigT, dir);
      else burst(big, x, y, K.bigR, K.bigW, K.bigT, dir);
      if (gy == null) return true;   // the big one is this kill's burst: a small one inside it would make rings again
    }
    if (nBurst < K.ringPerFrame && !bursts.some((q) => q.life > q.total - 0.05 && Math.abs(q.x - x) < 44 && Math.abs(q.y - y) < 36)) {
      const q = free(bursts); if (q) { burst(q, x, y, K.ringR, K.ringW, K.ringT, dir); nBurst++; }
    }
    return streak;
  };
  const hit = (x, y, fx, fy, crit) => {
    if (nStreak >= K.streakPerFrame) return;
    const q = free(streaks); if (!q) return;
    const dx = fx - x, dy = fy - y, n = Math.hypot(dx, dy) || 1;
    q.x = x; q.y = y; q.dx = dx / n; q.dy = dy / n; q.crit = !!crit; q.life = q.total = K.lightT; nStreak++;
  };
  const shot = (gun, a) => {
    const amp = K.kick[gun] || 0;
    if (amp < Math.hypot(kx, ky) * kt / K.kickT) return;
    kx = -Math.cos(a) * amp; ky = -Math.sin(a) * amp; kt = K.kickT;
  };
  const kickX = (mul) => kx * mul * kt / K.kickT;
  const kickY = (mul) => ky * mul * kt / K.kickT;
  const line = (ctx, x0, y0, x1, y1, color, w) => {
    const P = window.I4PIXELFX;
    if (P) { P.line(ctx, x0, y0, x1, y1, color, w); return; }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const dot = (ctx, x, y, w) => { const s = Math.max(1, Math.round(w / 2)) * 2; ctx.fillRect(Math.round((x - s / 2) / 2) * 2, Math.round((y - s / 2) / 2) * 2, s, s); };
  const taper = (ctx, x0, y0, x1, y1, w0, w1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2));
    for (let i = 0; i <= n; i++) dot(ctx, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w0 + (w1 - w0) * i / n);
  };
  const drawBurst = (ctx, q, k, w, ox, oy) => {
    const grow = k * (2 - k), r = q.r * (0.62 + 0.5 * grow);
    for (let i = 0; i < q.n; i++) {
      const th = q.a[i * 4], half = q.a[i * 4 + 1] * (1 - 0.35 * k), rr = r * q.a[i * 4 + 2], tw = w * q.a[i * 4 + 3];
      const n = Math.max(3, Math.ceil(rr * half));
      for (let j = 0; j <= n; j++) {
        const u = j / n, a = th - half + 2 * half * u;
        dot(ctx, q.x + ox + Math.cos(a) * rr, q.y + oy + Math.sin(a) * rr, tw * (0.25 + 0.75 * Math.sin(Math.PI * u)));
      }
    }
    for (let i = 0; i < CHIPS; i++) {
      const a = q.c[i * 3], from = q.r * q.c[i * 3 + 1] * (0.6 + 0.75 * grow), len = q.r * q.c[i * 3 + 2] * (1 - 0.7 * k), co = Math.cos(a), si = Math.sin(a);
      taper(ctx, q.x + ox + co * (from + len), q.y + oy + si * (from + len), q.x + ox + co * from, q.y + oy + si * from, w * 0.7, 2);
    }
  };
  const drawWave = (ctx, q, k, w, ox, oy) => {
    const grow = k * (2 - k), reach = 22 + (K.waveW - 22) * grow, h = K.waveH * (1 - 0.65 * k), gy = q.y + oy - 2;
    for (let s = -1; s <= 1; s += 2) {
      const far = reach * (s * Math.cos(q.dir) >= 0 ? 1.15 : 0.9), front = q.x + ox + s * far;
      let px = front, py = gy;
      for (let i = 1; i <= 5; i++) {
        const u = i / 5, nx = front - s * u * u * h * 1.1, ny = gy - Math.sin(u * 1.5) * h;
        taper(ctx, px, py, nx, ny, w * (1.2 - u * 0.8), w * (1 - u * 0.8)); px = nx; py = ny;
      }
      taper(ctx, front - s * 4, gy, front - s * far * 0.34, gy, w * 0.9, 2);
      taper(ctx, q.x + ox + s * far * 0.44, gy, q.x + ox + s * far * 0.22, gy, w * 0.55, 2);
    }
    for (let i = 0; i < CHIPS; i++) {
      const s = i % 2 ? 1 : -1, x = q.x + ox + s * reach * (0.55 + 0.6 * q.c[i * 3]), y = gy - h * (0.4 + 1.3 * q.c[i * 3 + 1]) * Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.75));
      taper(ctx, x, y, x - s * 5 - s * 8 * q.c[i * 3 + 2], y + 3, w * 0.6, 2);
    }
  };
  const blast = (ctx, q) => {
    const k = 1 - q.life / q.total, w = Math.max(2, q.w * (1 - k) * (1 - 0.35 * k)), one = q.wave ? drawWave : drawBurst;
    ctx.globalAlpha = k < 0.5 ? 1 : 1 - (k - 0.5) * 1.7;
    if (k < 0.6) { ctx.fillStyle = '#d9702e'; one(ctx, q, k, w, 2, 2); }   // a warm shade under the light: it holds on pale sand and sky
    ctx.fillStyle = k < 0.3 ? '#ffffff' : k < 0.6 ? '#ffe4bd' : '#ffbc76';
    one(ctx, q, k, w, 0, 0);
  };
  const draw = (ctx) => {
    const a0 = ctx.globalAlpha;
    for (const q of streaks) {
      if (q.life <= 0) continue;
      const k = q.life / q.total, len = K.lightLen * (q.crit ? 1.4 : 1) * (0.55 + 0.45 * k);
      ctx.globalAlpha = 0.35 + 0.65 * k;
      line(ctx, q.x - q.dx * 5, q.y - q.dy * 5, q.x + q.dx * len, q.y + q.dy * len, '#ffc65a', 2);
      line(ctx, q.x - q.dx * 5, q.y - q.dy * 5, q.x + q.dx * len * 0.5, q.y + q.dy * len * 0.5, '#ffffff', 4);
    }
    if (big.life > 0) blast(ctx, big);
    for (const q of bursts) if (q.life > 0) blast(ctx, q);
    ctx.globalAlpha = a0;
  };
  const live = () => ({ rings: bursts.filter((q) => q.life > 0).length, streaks: streaks.filter((q) => q.life > 0).length, big: big.life <= 0 ? '' : big.wave ? 'wave' : 'burst' });   // (tests)
  return { reset, update, kill, hit, boom, pile, shot, kickX, kickY, draw, live };
}
