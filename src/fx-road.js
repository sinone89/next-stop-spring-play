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
const TAIL = [[0, 0.45, 0.35], [0.45, 0.8, 0.65], [0.8, 1, 1]];   // [from, to, strength] of a dash that flies to the right

function rush(c, zid, camX, moving) {
  const L = LOOKS[zid];
  if (!L) return;
  const off = camX * 1.55;
  c.save();
  for (let i = 0; i < L.stones; i++) {   // low mounds of stone on the very edge of the screen
    const x = Math.round(wrap(i * (SPAN / L.stones) + hash(i + 3) * 150 + off, SPAN) - 200);
    const w = 22 + Math.round(hash(i + 11) * 17) * 2, h = 10 + Math.round(hash(i + 23) * 8) * 2;
    for (const [dx, sw, sh] of [[0, 1, 1], [w * 0.85, 0.5, 0.6]]) {   // a rock and a smaller one beside it
      const hw = w * sw * 0.75, hh = h * sh;
      for (let k = 0; k < hh; k += 4) {
        const half = Math.round((hw * Math.sqrt(Math.max(0.04, 1 - (k / hh) ** 2)) + (hash(i * 31 + k + dx) - 0.5) * 8) / 2) * 2;
        const cx = Math.round(x + dx + (hash(i + k * 7) - 0.5) * 6), y = H - k - 4;
        c.fillStyle = L.body; c.fillRect(cx - half, y, half * 2, 4);
        c.fillStyle = L.face; c.fillRect(cx - half, y, Math.round(half * (1.3 - 0.4 * (k / hh))), 4);   // the face toward the light
        c.fillStyle = L.lit; c.fillRect(cx - half, y, Math.round(half * (k > hh * 0.5 ? 1.2 : 0.35)), 2);
      }
    }
  }
  if (moving > 0) {   // grit streaming by, thrown back to the right
    c.fillStyle = L.dust;
    for (let i = 0; i < 18; i++) {
      const y = FLOOR_TOP + Math.round(hash(i + 41) * (H - FLOOR_TOP - 4) / 2) * 2, len = Math.round((70 + hash(i + 83) * 60) * Math.min(1, moving) / 2) * 2;
      const x = Math.round(wrap(hash(i + 57) * SPAN + camX * (1.55 + hash(i + 71) * 0.35), SPAN) - 200);
      for (const [from, to, a] of TAIL) { c.globalAlpha = a; c.fillRect(x + Math.round(len * from), y, Math.round(len * (to - from)), 2); }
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
    const x = Math.round(x0 - 160 + wrap(hash(i + 5) * span + t * (260 + hash(i + 9) * 120), span));
    const y = Math.round((120 + hash(i + 13) * (bottom - 80) + Math.sin(t * 1.3 + i) * 10) / 2) * 2;
    const fade = Math.max(0, Math.min(1, (x - (x0 - 90)) / 180));
    if (!fade) continue;
    c.fillStyle = 'rgba(232,206,156,' + (0.34 * fade).toFixed(3) + ')';
    c.fillRect(x, y, 26 + Math.round(hash(i + 17) * 20) * 2, 1);
    c.fillRect(x + 18, y + 1.5, 22, 1);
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
    const x = Math.round((x0 - 170 + wrap(hash(i + 31) * span + t * (560 + hash(i + 37) * 260), span)) * 2) / 2;
    const y = Math.round((70 + hash(i + 43) * (groundY + 40) + Math.sin(t * 1.7 + i) * 6) * 2) / 2;
    const len = 50 + Math.round(hash(i + 47) * 70), a = base * Math.max(0, Math.min(1, (x - (x0 - 170)) / 160));
    c.globalAlpha = a * 0.45; c.fillRect(x, y + 0.5, len * 0.65, 1);
    c.globalAlpha = a * 0.8; c.fillRect(x + len * 0.65, y, len * 0.35, 1.5);   // the bright front leads, to the right
  }
  c.fillStyle = 'rgb(240,218,176)';
  for (let i = 0; i < 54; i++) {   // grit, two sizes
    const x = Math.round(x0 - 100 + wrap(i * 89 + t * (i % 3 ? 300 : 400), span));
    const y = Math.round(30 + (i * 53) % (groundY + 60) + Math.sin(t * 2 + i) * 8);
    c.globalAlpha = base * 0.6 * fadeIn(x, x0);
    c.fillRect(x, y, i % 3 ? 4 : 9, i % 3 ? 1.5 : 1);
  }
  if (g > 0.02) {
    c.fillStyle = 'rgb(244,224,180)';
    for (let i = 0; i < 30; i++) {
      const low = i % 2, y = Math.round((low ? groundY - 8 + hash(i + 3) * 90 : 60 + hash(i + 7) * 220) / 2) * 2;
      const x = Math.round(x0 - 140 + wrap(hash(i + 19) * span + t * 760, span));
      c.globalAlpha = base * 0.5 * g * fadeIn(x, x0);
      c.fillRect(x, y, 60 + Math.round(hash(i + 29) * 40) * 2, 1);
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
