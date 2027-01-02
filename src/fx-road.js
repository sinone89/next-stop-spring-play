(function () {
'use strict';

const hash = (n) => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
const wrap = (v, p) => ((v % p) + p) % p;
const W = 1280, H = 720;

const FLOOR_TOP = 650;
const LOOKS = {
  sand: { dust: 'rgba(232,208,160,0.5)', body: '#665238', face: '#8a7150', lit: '#c4a472', stones: 7 },
  star: { dust: 'rgba(170,170,196,0.34)', body: '#24222c', face: '#37343f', lit: '#6a667a', stones: 8 },
  home: { dust: 'rgba(206,190,168,0.3)', body: '#2c2426', face: '#43362f', lit: '#80695a', stones: 4 },
};
const SPAN = 1680;
const TAIL = [[0, 0.42, 0.3, 2], [0.36, 0.74, 0.6, 0], [0.68, 1, 0.9, -2]];   // [from, to, strength, rise] of a wisp that flies to the right

function rush(c, zid, camX, moving) {
  const L = LOOKS[zid];
  if (!L) return;
  const off = camX * 1.55;
  c.save();
  for (let i = 0; i < L.stones; i++) {
    const x = Math.round((wrap(i * (SPAN / L.stones) + hash(i + 3) * 150 + off, SPAN) - 200) / 2) * 2;
    const base = H - Math.floor(hash(i + 35) * 5) * 2;
    let dx = 0;
    for (let n = 0; n < 3; n++) {
      const s = i * 17 + n * 5;
      const w = Math.round((n ? 8 + hash(s + 11) * 12 : 20 + hash(s + 11) * 18) / 2) * 2, h = n ? 4 + hash(s + 23) * 5 : 8 + hash(s + 23) * 8;
      const peak = 0.3 + hash(s + 29) * 0.3;
      for (let k = 0; k < w; k += 2) {
        const u = (k + 1) / w, q = u < peak ? (peak - u) / peak : (u - peak) / (1 - peak);
        const hh = Math.max(2, Math.round((h * Math.sqrt(Math.max(0, 1 - q * q * 0.92)) + (hash(s + k * 3) - 0.5) * 2) / 2) * 2);
        c.fillStyle = L.body; c.fillRect(x + dx + k, base - hh, 2, hh);
        if (u < peak + 0.25 && hh >= 4) { c.fillStyle = L.face; c.fillRect(x + dx + k, base - hh, 2, Math.ceil(hh / 4) * 2); }
        if (u > peak * 0.4 && u < peak + 0.12) { c.fillStyle = L.lit; c.fillRect(x + dx + k, base - hh, 2, 2); }
      }
      dx += w + Math.round(hash(s + 31) * 9) * 2 - (n ? 0 : 4);
    }
  }
  if (moving > 0) {   // grit streaming by, thrown back to the right
    c.fillStyle = L.dust;
    for (let i = 0; i < 14; i++) {
      const y = FLOOR_TOP + 4 + Math.round(hash(i + 41) * (H - FLOOR_TOP - 10) / 2) * 2, len = Math.round((48 + hash(i + 83) * 94) * Math.min(1, moving) / 2) * 2;
      const x = Math.round(wrap(hash(i + 57) * SPAN + camX * (1.55 + hash(i + 71) * 0.35), SPAN) - 200);
      for (const [from, to, a, dy] of TAIL) { c.globalAlpha = a * (0.45 + hash(i + 93) * 0.4); c.fillRect(Math.round((x + len * from) / 2) * 2, y + dy, Math.max(2, Math.round(len * (to - from) / 2) * 2), 2); }
    }
  }
  c.restore();
}

const many = (n, phone) => phone ? Math.round(n / 2) : n;   // a phone draws half
const life = (t, i) => Math.min(1, 1.7 * Math.abs(Math.sin(t * (1.6 + hash(i + 211) * 3.2) + hash(i + 223) * 6.3)));
const even = (v) => Math.round(v / 2) * 2;
function gust(t) {
  const k = wrap(t, 7.3) / 2.2;
  return k < 1 ? Math.sin(Math.PI * k) ** 2 : 0;
}
function sandFar(c, t, x0, bottom, soft, phone) {
  const span = W - x0 + 320, n = many(soft ? 40 : 72, phone), base = c.globalAlpha === undefined ? 1 : c.globalAlpha;
  c.save();
  c.fillStyle = 'rgb(232,206,156)';
  for (let i = 0; i < n; i++) {
    const x = even(x0 - 160 + wrap(hash(i + 5) * span + t * (260 + hash(i + 9) * 240), span));
    const y = even(120 + hash(i + 13) * (bottom - 80) + Math.sin(t * 1.3 + i) * 10);
    const fade = Math.max(0, Math.min(1, (x - (x0 - 90)) / 180));
    c.globalAlpha = base * (soft ? 0.34 : 0.46) * fade * life(t, i);
    c.fillRect(x, y, 18 + Math.round(hash(i + 17) * 25) * 2, 2);
    if (hash(i + 19) > 0.45) c.fillRect(x - 8, y + 2, 12, 2);
  }
  c.restore();
}

const fadeIn = (x, x0) => Math.max(0, Math.min(1, (x - (x0 - 90)) / 240));
let puffs = null;
function puffPics() {
  if (puffs) return puffs;
  if (typeof document === 'undefined') return [];
  const SHADES = [['#f4dcae', '#cfa56c', '#9c7446'], ['#d9b276', '#b0834c', '#7c5630']];
  puffs = [[22, 12], [34, 17], [50, 23], [22, 12], [34, 17], [50, 23]].map(([w, h], v) => {
    const [lit, body, shade] = SHADES[v < 3 ? 0 : 1];
    const heads = Array.from({ length: 6 }, (_, j) => {
      const u = (j + 0.5) / 6, r = h * (0.22 + 0.22 * hash(v * 77 + j * 5)) * (0.7 + 0.5 * Math.sin(Math.PI * u));
      return [w * (0.14 + 0.72 * u), h - r - 1 - hash(v * 51 + j * 3) * h * 0.28 * Math.sin(Math.PI * u), r];
    });
    const pic = document.createElement('canvas'); pic.width = w * 2; pic.height = h * 2;
    const g = pic.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let q = 9, high = 0;
      for (const [hx, hy, r] of heads) { const d = Math.hypot(x + 0.5 - hx, y + 0.5 - hy) / r; if (d < q) { q = d; high = (hy - y - 0.5) / r; } }
      if (q > 1.25 || hash(v * 997 + x * 31 + y * 7) < (q - 0.75) * 2) continue;
      g.fillStyle = high > 0.3 ? lit : high > -0.35 ? body : shade;
      g.fillRect(x * 2, y * 2, 2, 2);
    }
    return pic;
  });
  return puffs;
}
function sandNear(c, t, x0, groundY, soft, phone) {
  const span = W - x0 + 320, g = gust(t) * (soft ? 0.4 : 1), base = c.globalAlpha * (soft ? 0.35 : 1);
  c.save();
  const pics = puffPics();
  if (pics.length) for (let i = 0, n = many(soft ? 10 : 34, phone); i < n; i++) {
    const pic = pics[i % 3];
    const x = even(x0 - 150 + wrap(hash(i + 301) * span + t * (190 + hash(i + 303) * 220), span));
    const y = even((i % 3 ? groundY - 80 + hash(i + 307) * 130 : 90 + hash(i + 309) * (groundY - 200)) + Math.sin(t * 1.9 + i * 2) * 10);
    c.globalAlpha = base * (i % 3 ? 0.55 + hash(i + 311) * 0.3 : 0.34) * fadeIn(x, x0) * life(t * 0.6, i + 300);
    c.drawImage(pic, x, y);
  }
  for (let i = 0, n = many(soft ? 24 : 90, phone); i < n; i++) {   // streaks of sand skimming past, every third one dark
    const x = even(x0 - 170 + wrap(hash(i + 31) * span + t * (500 + hash(i + 37) * 400), span));
    const y = even(70 + hash(i + 43) * (groundY + 40) + Math.sin(t * 1.7 + i) * 6);
    const len = 32 + Math.round(hash(i + 47) * 48) * 2, tail = even(len * 0.65), a = base * Math.max(0, Math.min(1, (x - (x0 - 170)) / 200)) * life(t, i + 30);
    c.fillStyle = i % 3 || y < 300 ? 'rgb(252,234,190)' : 'rgb(138,98,56)';   // no dark lines across the sky
    const thick = i % 5 ? 2 : 4; c.globalAlpha = a * 0.38; c.fillRect(x, y, tail, thick);
    c.globalAlpha = a * 0.86; c.fillRect(x + tail, y, len - tail, thick);   // the bright front leads, to the right
  }
  for (let i = 0, n = many(soft ? 54 : 250, phone); i < n; i++) {   // grit, a few sizes
    const x = even(x0 - 100 + wrap(hash(i + 101) * span + t * (300 + hash(i + 105) * 320), span));
    const y = even(30 + hash(i + 103) * (groundY + 60) + Math.sin(t * 2 + i) * 8);
    c.fillStyle = i % 4 ? 'rgb(248,226,182)' : 'rgb(124,86,48)';
    c.globalAlpha = base * 0.85 * fadeIn(x, x0) * life(t, i + 100);
    c.fillRect(x, y, i % 3 === 0 ? 6 : i % 7 === 0 ? 4 : 2, i % 7 === 0 ? 4 : 2);
  }
  if (g > 0.02) {
    c.fillStyle = 'rgb(252,232,188)';
    for (let i = 0, n = many(soft ? 30 : 64, phone); i < n; i++) {
      const low = i % 2, y = even(low ? groundY - 8 + hash(i + 3) * 90 : 60 + hash(i + 7) * 220);
      const x = even(x0 - 140 + wrap(hash(i + 19) * span + t * (700 + hash(i + 23) * 200), span));
      c.globalAlpha = base * 0.7 * g * fadeIn(x, x0);
      c.fillRect(x, y, 40 + Math.round(hash(i + 29) * 44) * 2, 2);
    }
  }
  c.restore();
}

const noise = (u) => { const i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f); return hash(i) * (1 - s) + hash(i + 1) * s; };

function whirl(c, t, cx, k, P, groundY, phone) {
  const half = P.half, top = P.top, h = groundY - top, base = c.globalAlpha * k;
  const wide = (u) => half * (0.6 + 0.84 * Math.pow(Math.max(0, Math.min(1, u)), 1.3) + 0.4 * Math.max(0, 1 - u * 7) ** 2);
  const mid = (u) => cx + (Math.sin(u * 5.2 - t * 5) * 11 + (noise((t * 70 - u * h) / 34) - 0.5) * 20) * Math.max(0, Math.min(1, u * 2.5));
  c.save();
  for (let y = even(top - 44); y < groundY; y += 4) {   // the body, row by row
    const u = (groundY - y) / h, over = Math.max(0, (top - y) / 48), m = mid(u), r = wide(u) * (1 - over * 0.6);
    const xl = even(m - r + (noise((y + t * 130) / 9) - 0.5) * 22 + (noise((y + t * 60) / 27 + 40) - 0.5) * 20 - Math.max(0, noise((y + t * 95) / 15 + 60) - 0.68) * 70);
    const xr = even(m + r + (noise((y + t * 120) / 9 + 80) - 0.5) * 22 + (noise((y + t * 70) / 27 + 120) - 0.5) * 20 + Math.max(0, noise((y + t * 105) / 15 + 140) - 0.68) * 70);
    const wd = xr - xl, a = base * (1 - over);
    if (wd < 24) continue;
    c.fillStyle = '#a2764a';
    c.globalAlpha = a * 0.87; c.fillRect(xl + 8, y, wd - 16, 4);
    c.globalAlpha = a * 0.52; c.fillRect(xl, y, 8, 4); c.fillRect(xr - 8, y, 8, 4);   // a thinner rim
    const e1 = even(wd * (0.12 + noise((y + t * 90) / 15 + 7) * 0.26)), e2 = even(wd * (0.08 + noise((y + t * 110) / 19 + 13) * 0.3));
    c.globalAlpha = a * 0.46; c.fillStyle = '#d4a96c'; c.fillRect(xl + 8, y, e1, 4);
    c.globalAlpha = a * 0.34; c.fillStyle = '#5e3e24'; c.fillRect(xr - 8 - e2, y, e2, 4);
  }
  const strands = many(78, phone), grains = many(240, phone);
  for (const front of [false, true]) {   // what is behind the column first, then what passes in front of it
    if (front) for (let j = 0; j < 7; j++) {   // the layers: broken bands wound round the front, lit on top and dark underneath
      const u = wrap(j / 7 + hash(j + 421) * 0.08 + t * 0.15, 1.08), r = wide(u), ry = 7 + r * 0.15, m = mid(u);
      const fade = base * Math.min(1, u * 8) * (u > 1 ? (1.08 - u) / 0.08 : 1);
      for (let s = 0; s < 20; s++) {
        const an = -1.6 + s * 0.168, thick = noise(an * 2.6 + j * 7.3 - t * 5);
        const x = even(m + Math.sin(an) * r), y = even(Math.min(groundY - 14, groundY - u * h + Math.cos(an) * ry - Math.sin(an) * r * 0.32 + (noise(an * 5 + j * 3 - t * 7) - 0.5) * 12));
        const a = fade * Math.max(0, Math.min(1, thick * 2.4 - 0.45)) * Math.min(1, 2.2 * (1 - Math.abs(an) / 1.75));
        c.globalAlpha = a * 0.72; c.fillStyle = '#56361c'; c.fillRect(x - 6, y + 4, 12, thick > 0.55 ? 8 : 4);
        c.globalAlpha = a * (an < 0.6 ? 0.9 : 0.55); c.fillStyle = '#f0cd8c'; c.fillRect(x - 6, y, 10, 4);
      }
    }
    for (let i = 0; i < strands; i++) {   // short curved strands wound round it on tilted ellipses; one in three flies loose past the edge
      const loose = i % 3 === 0, u = wrap(hash(i + 401) + t * (0.1 + hash(i + 403) * 0.2), 1.08);
      const a0 = hash(i + 405) * 6.283 + t * (5 + hash(i + 407) * 3), len = 1 + hash(i + 411) * 1.2;
      const r = wide(u) * (loose ? 1.08 + 0.38 * hash(i + 409) : 0.6 + 0.4 * hash(i + 409)), ry = 6 + r * 0.14;
      const fade = base * (u > 1 ? (1.08 - u) / 0.08 : 1), m = mid(u), dark = i % 2 === 0;
      for (let j = 0; j < 14; j++) {
        const an = a0 - len * j / 14, co = Math.cos(an), s = Math.sin(an);
        if ((co > 0) !== front) continue;
        const x = even(m + s * r), y = even(groundY - u * h + co * ry - s * r * 0.34 + (loose ? j * 1.4 : 0));
        if (y > groundY - 8) continue;
        const tall = j < 9 ? 4 : 2, wd = front ? 8 : 4;
        c.globalAlpha = fade * (front ? 0.92 : 0.6) * (1 - j / 18);
        if (!front) { c.fillStyle = loose ? '#6b4728' : '#50331c'; c.fillRect(x - 2, y, wd, 2); continue; }
        c.fillStyle = dark ? (loose ? '#84592f' : '#704a2a') : j < 4 ? '#fbe2ac' : '#d9b072';
        c.fillRect(x - 4, y, wd, tall);
        if (!dark && !loose && j > 1 && j < 11) { c.fillStyle = '#7a5230'; c.fillRect(x - 4, y + tall, wd, 2); }   // its shaded underside
      }
    }
    for (let i = 0; i < grains; i++) {   // single grains; the ones climbing over the head scatter
      const u = wrap(hash(i + 501) + t * (0.16 + hash(i + 503) * 0.26), 1.22), an = hash(i + 505) * 6.283 + t * (6 + hash(i + 507) * 4), co = Math.cos(an);
      if ((co > 0) !== front) continue;
      const fly = Math.max(0, u - 1) / 0.22, r = wide(u) * (0.25 + 0.93 * Math.sqrt(hash(i + 509))) + fly * fly * 70;
      const x = even(mid(Math.min(u, 1)) + Math.sin(an) * r + fly * 36), y = even(groundY - u * h + co * (6 + r * 0.14));
      if (y > groundY - 4) continue;
      const big = front && i % 3 === 0;
      c.globalAlpha = base * (front ? 0.95 : 0.65) * (1 - fly * 0.7);
      c.fillStyle = front ? (i % 4 === 0 ? '#fff0cc' : i % 4 === 1 ? '#8a6038' : '#eecb8c') : '#4e321c';
      c.fillRect(x, y, big ? 6 : front ? 4 : 2, big ? 4 : 2);
    }
  }
  const pics = puffPics();   // the cloud spreading round the foot, thrown on to the right
  if (pics.length) for (let i = 0, n = many(22, phone); i < n; i++) {
    const a = wrap(t * (0.6 + hash(i + 601) * 0.6) + hash(i + 603), 1), side = hash(i + 605) * 2 - 1, pic = pics[3 + i % 3];   // earthy ones
    c.globalAlpha = base * 0.82 * Math.min(1, 5 * a, 1.6 * (1 - a));
    c.drawImage(pic, even(cx + side * (half * 0.6 + a * 76) + a * 40 - pic.width / 2), even(groundY + 10 - pic.height - a * 16 * hash(i + 607)));
  }
  for (let i = 0, n = many(70, phone); i < n; i++) {
    const a = wrap(t * (1.1 + hash(i + 611)) + hash(i + 613), 1), side = hash(i + 615) * 2 - 1;
    c.globalAlpha = base * 0.85 * (1 - a); c.fillStyle = i % 3 === 0 ? '#f0cf96' : i % 3 === 1 ? '#c2955a' : '#6a4524';
    c.fillRect(even(cx + side * (half * 0.8 + a * 80) + a * 44), even(groundY - 2 - hash(i + 617) * 26 - a * 22), i % 4 ? 4 : 8, i % 5 ? 2 : 4);
  }
  c.restore();
}

function canyonWind(c, t, d, k, x0, groundY, soft, phone, streak) {
  const fw = W - x0, was = c.globalAlpha, ux = 0.894, uy = 0.447 * d;
  const calm = soft ? 2 : 3, n = calm + Math.round((soft ? 1 : 7) * k);   // few gusts, each a tight bundle, with clear air between
  const lines = many(soft ? 4 : 9, phone), grains = soft ? 0 : many(30, phone), pics = soft ? [] : puffPics();
  for (let i = 0; i < n; i++) {
    const L = 0.9 + hash(i + 701) * 0.5, own = t / L + i * 0.618, a = own - Math.floor(own), seed = i * 7.13 + (Math.floor(own) % 977) * 1.71;
    const v = soft ? 380 : 520 + hash(i + 705) * 220, run = v * (a - 0.5) * L;
    const hx = x0 + (0.18 + 0.66 * wrap(i * 0.618 + hash(seed) * 0.3, 1)) * fw + run * ux, hy = 40 + wrap(i * 0.382 + hash(seed + 3.3) * 0.3, 1) * (groundY - 100) + run * uy;
    const show = was * Math.min(1, 3 * Math.min(a, 1 - a)) * (i < calm ? 0.75 + 0.25 * k : k);
    const at = (back, off) => {
      const x = hx - back * ux - off * uy, y = hy - back * uy + off * ux;
      return [x, y, show * Math.max(0, Math.min(1, (x - x0) / 140))];
    };
    if (pics.length) for (let m = 0; m < 3; m++) {
      const [x, y, al] = at(50 + hash(seed + m + 9) * 170, (hash(seed + m + 11) - 0.5) * 100), pic = pics[(i + m) % 3];
      c.globalAlpha = al * 0.42; c.drawImage(pic, even(x - pic.width / 2), even(y - pic.height / 2));
    }
    for (let m = 0; m < lines; m++) {
      const off = m - (lines - 1) / 2, [x, y, al] = at(Math.abs(off) * 22 + hash(seed + m * 1.37) * 60, off * 13 + (hash(seed + m * 2.11) - 0.5) * 8);   // the middle leads
      const s = streak(4 - Math.min(4, Math.floor(Math.abs(off))), d, !soft && m % 3 === 1);   // longest in the middle
      c.globalAlpha = al * (0.72 + 0.09 * (m % 4));
      c.drawImage(s.pic, even(x - s.hx), even(y - s.hy + Math.sin(a * 7 + m) * 5));
    }
    for (let m = 0; m < grains; m++) {
      const [x, y, al] = at(hash(seed + m * 3.17) * 250 - 30, (hash(seed + m * 4.31) - 0.5) * 130);
      const gx = even(x), gy = even(y), big = m % 4 === 0;
      c.fillStyle = m % 3 ? '#f4fbff' : '#f0d4a0';
      c.globalAlpha = al * 0.9; c.fillRect(gx, gy, big ? 4 : 2, big ? 4 : 2);
      c.globalAlpha = al * 0.45; c.fillRect(gx - 8, gy - d * 4, 6, 2);
    }
  }
  c.globalAlpha = was;
}

window.I4ROAD = { rush, sandFar, sandNear, gust, FLOOR_TOP, whirl, canyonWind };
})();
