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

function gust(t) {
  const k = wrap(t, 7.3) / 2.2;
  return k < 1 ? Math.sin(Math.PI * k) ** 2 : 0;
}
function sandFar(c, t, x0, bottom) {
  const span = W - x0 + 320;
  c.save();
  for (let i = 0; i < 40; i++) {
    const x = Math.round((x0 - 160 + wrap(hash(i + 5) * span + t * (260 + hash(i + 9) * 120), span)) / 2) * 2;
    const y = Math.round((120 + hash(i + 13) * (bottom - 80) + Math.sin(t * 1.3 + i) * 10) / 2) * 2;
    const fade = Math.max(0, Math.min(1, (x - (x0 - 90)) / 180));
    if (!fade) continue;
    c.fillStyle = 'rgba(232,206,156,' + (0.34 * fade).toFixed(3) + ')';
    c.fillRect(x, y, 18 + Math.round(hash(i + 17) * 25) * 2, 2);
    if (hash(i + 19) > 0.45) c.fillRect(x - 8, y + 2, 12, 2);
  }
  c.restore();
}

const fadeIn = (x, x0) => Math.max(0, Math.min(1, (x - (x0 - 90)) / 240));
let weave = null;   // the repeating pattern of the clouds, for the context it was made on
function weaveOf(c, mass) {
  if (weave && weave.c === c && weave.mass === mass) return weave.p;
  let from = weave && weave.mass === mass ? weave.from : null;
  if (!from) { from = document.createElement('canvas'); from.width = mass.width; from.height = mass.height; from.getContext('2d').drawImage(mass, 0, 0); }
  weave = { c, mass, from, p: c.createPattern(from, 'repeat') };
  return weave.p;
}
function sandNear(c, t, x0, groundY, soft, pics) {
  const span = W - x0 + 320, g = gust(t) * (soft ? 0.4 : 1), base = c.globalAlpha;
  const mass = pics && pics['fx/storm_mass'], front = pics && pics['fx/storm_front'];
  c.save();
  c.save();
  c.scale(0.5, 0.5);
  if (mass) c.fillStyle = weaveOf(c, mass);
  if (mass) for (const [speed, dy, a] of [[110, 0, 0.26], [230, 330, 0.17]]) {
    const off = Math.round(wrap(t * speed, 512) * 2);
    c.save(); c.translate(off, dy * 2);
    for (let x = x0, w = 30; x < W + 160; x += w) {
      w = x < x0 + 240 ? 30 : W + 160 - x;
      c.globalAlpha = base * a * fadeIn(x + w / 2, x0 + 90);
      c.fillRect(x * 2 - off, (-20 - dy) * 2, w * 2, (H + 40) * 2);
    }
    c.restore();
  }
  const fx = Math.round((x0 - 96 + Math.sin(t * 0.8) * 8) * 2), fy = Math.round(wrap(-t * 24, 512) * 2);
  if (front) for (let y = fy - 1024; y < H * 2; y += 1024) for (let k = 0; k < 1024; k += 128) {
    const at = y + k;
    if (at >= H * 2 || at + 128 <= 0) continue;
    c.globalAlpha = base * (0.28 + 0.26 * Math.max(0, Math.min(1, (at / 2 - 60) / 420)));
    c.drawImage(front, 0, k, 560, 128, fx, at, 560, 128);
  }
  c.restore();
  c.fillStyle = 'rgb(248,230,186)';
  for (let i = 0; i < 24; i++) {   // thin streaks of sand skimming past the front
    const x = Math.round((x0 - 170 + wrap(hash(i + 31) * span + t * (560 + hash(i + 37) * 260), span)) / 2) * 2;
    const y = Math.round((70 + hash(i + 43) * (groundY + 40) + Math.sin(t * 1.7 + i) * 6) / 2) * 2;
    const len = 32 + Math.round(hash(i + 47) * 44) * 2, tail = Math.round(len * 0.65 / 2) * 2, a = base * Math.max(0, Math.min(1, (x - (x0 - 170)) / 160));
    c.globalAlpha = a * 0.24; c.fillRect(x, y, tail, 2);
    c.globalAlpha = a * 0.55; c.fillRect(x + tail, y, len - tail, 2);   // the bright front leads, to the right
  }
  c.fillStyle = 'rgb(240,218,176)';
  for (let i = 0; i < 54; i++) {   // grit, two sizes
    const x = Math.round((x0 - 100 + wrap(hash(i + 101) * span + t * (i % 3 ? 300 : 400), span)) / 2) * 2;
    const y = Math.round((30 + hash(i + 103) * (groundY + 60) + Math.sin(t * 2 + i) * 8) / 2) * 2;
    c.globalAlpha = base * 0.6 * fadeIn(x, x0);
    c.fillRect(x, y, i % 3 ? 2 : 6, 2);
  }
  if (g > 0.02) {
    c.fillStyle = 'rgb(244,224,180)';
    for (let i = 0; i < 30; i++) {
      const low = i % 2, y = Math.round((low ? groundY - 8 + hash(i + 3) * 90 : 60 + hash(i + 7) * 220) / 2) * 2;
      const x = Math.round((x0 - 140 + wrap(hash(i + 19) * span + t * 760, span)) / 2) * 2;
      c.globalAlpha = base * 0.5 * g * fadeIn(x, x0);
      c.fillRect(x, y, 40 + Math.round(hash(i + 29) * 44) * 2, 2);
    }
  }
  c.restore();
}

function whirl(c, t, cx, k, P, groundY, pics) {
  const pic = pics && pics['fx/whirl'];
  c.save();
  c.globalAlpha *= k;
  c.imageSmoothingEnabled = false;
  if (pic) c.drawImage(pic, (Math.floor(t * 14) % 16) * 110, 0, 110, 216, Math.round(cx / 2) * 2 - 110, groundY - 412, 220, 432);
  else { c.fillStyle = 'rgba(171,126,76,0.6)'; c.fillRect(Math.round(cx) - P.half, P.top, P.half * 2, groundY - P.top); }   // pictures off
  c.restore();
}

window.I4ROAD = { rush, sandFar, sandNear, gust, FLOOR_TOP, whirl };
})();
