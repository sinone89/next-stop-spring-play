export const DOT = 2;
const INK = '#0a0b0e';
const RIM = '#1d0f10';
const F = {};   // name -> { cv, sl: [left, top, right, bottom] }

export const UITEXT = {
  myTrain: '내 열차',
  wall: '꼬리칸',
  comps: '동료',
  charms: '주운 물건',
  none: '없음',
  price: '고철',
  short: '모자람',
  sold: '샀음',
  wallet: '고철',
  tokens: '기차표',
};
export function U(k) { return Object.prototype.hasOwnProperty.call(UITEXT, k) ? UITEXT[k] : k; }

function make(name, w, h, sl, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  draw(function (c, x, y, rw, rh) { g.fillStyle = c; g.fillRect(x, y, rw === undefined ? 1 : rw, rh === undefined ? 1 : rh); });
  F[name] = { cv: cv, sl: sl };
}
function outline(R, w, h) { R(RIM, 1, 0, w - 2, h); R(RIM, 0, 1, w, h - 2); }   // dark rim with the four corner dots cut off

function rivet(R, x, y, hi, face, lo) { R(lo, x, y, 2, 2); R(face, x, y, 2, 1); R(hi, x, y); }
function brass(R, x, y) { rivet(R, x, y, '#ffe3a8', '#dca25c', '#7d4a2c'); }

function button(name, face, hi, lo, pressed, stud) {
  make(name, 16, 16, [5, 5, 5, 5], function (R) {
    outline(R, 16, 16);
    R(face, 1, 1, 14, 14);
    if (!pressed) { R(hi, 1, 1, 14, 1); R(hi, 1, 1, 1, 13); R(lo, 1, 13, 14, 2); R(lo, 14, 2, 1, 11); }
    else { R(lo, 1, 1, 14, 2); R(lo, 1, 1, 1, 14); R(hi, 2, 14, 13, 1); }
    for (const p of [[2, 3], [12, 3], [2, 10], [12, 10]]) {
      if (stud) brass(R, p[0], p[1]); else { R(lo, p[0], p[1], 2, 2); R(hi, p[0], p[1]); }
    }
  });
}

function sign(name, stripe) {
  make(name, 24, 20, [8, 5, 8, 7], function (R) {
    outline(R, 24, 20);
    R('#74403c', 1, 1, 22, 18);
    R('#c98a57', 1, 1, 22, 1);
    R('#8c4c42', 1, 2, 22, 1);
    R('#5a2e30', 1, 12, 22, 1);
    R(RIM, 1, 13, 22, 1);
    R(stripe, 1, 14, 22, 3);
    R('#45242a', 1, 18, 22, 1);
    R('#a8443a', 1, 2, 5, 2); R('#a8443a', 2, 4, 2, 1); R('#8f3a34', 18, 2, 5, 2); R('#8f3a34', 21, 4, 2, 1);
    for (const x of [3, 19]) brass(R, x, 3);
  });
}

function ticket(name, paper, paperLo) {   // torn ticket: straight ink sides, toothed top and bottom (tiled, period 4)
  make(name, 24, 24, [8, 8, 8, 8], function (R) {
    R(paper, 1, 3, 22, 18);
    R(INK, 0, 3, 1, 18); R(INK, 23, 3, 1, 18);
    const tooth = [2, 1, 0, 1];
    for (let x = 0; x < 24; x++) {
      const t = tooth[x % 4], b = 23 - t, side = x === 0 || x === 23;
      R(INK, x, t); R(INK, x, b);
      if (t < 2) { R(side ? INK : paper, x, t + 1, 1, 2 - t); R(side ? INK : paper, x, 21, 1, b - 21); }
    }
    R(paperLo, 3, 5); R(paperLo, 19, 18); R(paperLo, 4, 18);
  });
}

function buildFrames() {
  button('btn', '#74433f', '#bd7a58', '#45242a', false, true);
  button('btnHover', '#8b5147', '#ffd9a0', '#522b2e', false, true);
  button('btnPress', '#5c3434', '#a06a4e', '#33191d', true, true);
  button('btnOff', '#3a2e30', '#544346', '#261e20');
  button('main', '#86c96b', '#d2f5b8', '#45763a');
  button('mainHover', '#a2e086', '#f6ffee', '#56904a');
  button('mainPress', '#72b358', '#c2eaa8', '#3a6531', true);
  button('red', '#a8342a', '#f08a72', '#5e1712');
  button('redHover', '#c03f33', '#ffc0b0', '#701d17');
  button('redPress', '#8c2a22', '#d8705c', '#4a120e', true);
  make('panel', 24, 24, [8, 8, 8, 8], function (R) {   // rusty iron plate: copper edge, rust rim, riveted corner patches
    outline(R, 24, 24);
    R('#c98a57', 1, 1, 22, 1); R('#c98a57', 1, 1, 1, 22);
    R('#7c443c', 2, 2, 21, 21);
    R('#4c272b', 2, 22, 21, 1); R('#4c272b', 22, 2, 1, 21);
    R(RIM, 4, 4, 16, 16);
    R('#2a1d20', 5, 5, 14, 14);
    const corner = function (x, y, face) {
      R(RIM, x, y, 7, 7); R(face, x + 1, y + 1, 5, 5);
      R('#d79a62', x + 1, y + 1, 5, 1); R('#55292c', x + 1, y + 5, 5, 1);
      brass(R, x + 2, y + 2);
    };
    corner(0, 0, '#a2614a'); corner(17, 0, '#a8443a'); corner(0, 17, '#a8443a'); corner(17, 17, '#a2614a');
  });
  make('plate', 12, 12, [4, 4, 4, 4], function (R) {   // small HUD / wallet plate
    outline(R, 12, 12);
    R('#a8684a', 1, 1, 10, 1); R('#a8684a', 1, 1, 1, 10);
    R('#55292c', 1, 10, 10, 1); R('#55292c', 10, 1, 1, 10);
    R('rgba(30,19,22,0.94)', 2, 2, 8, 8);
    R('#ffd9a0', 2, 2); R('#ffd9a0', 9, 2);
  });
  make('slot', 12, 12, [4, 4, 4, 4], function (R) {   // a recessed seat for an icon
    outline(R, 12, 12);
    R('#1a1013', 1, 1, 10, 10);
    R('#0a0506', 1, 1, 10, 1); R('#0a0506', 1, 1, 1, 10);
    R('#7a4a42', 1, 10, 10, 1); R('#7a4a42', 10, 1, 1, 10);
  });
  make('card', 12, 12, [4, 4, 4, 4], function (R) {   // a raised iron card
    outline(R, 12, 12);
    R('#3b292b', 1, 1, 10, 10);
    R('#8e5a48', 1, 1, 10, 1); R('#8e5a48', 1, 1, 1, 10);
    R('#1f1315', 1, 10, 10, 1); R('#1f1315', 10, 1, 1, 10);
  });
  sign('signSteel', '#c99a5a');
  sign('signGreen', '#63ac4f');
  sign('signAmber', '#e2a63a');
  sign('signRed', '#c0463c');
  ticket('ticket', '#e9e1ca', '#cdc3a4');
}

function hatch() {   // disabled face: a sparse diagonal dot pattern
  const cv = document.createElement('canvas'); cv.width = 8; cv.height = 8;
  const g = cv.getContext('2d'); g.fillStyle = '#4d3b3d';
  for (let i = 0; i < 4; i++) { g.fillRect(i * 2, 6 - i * 2, 2, 2); }
  return cv.toDataURL();
}

export function installUi() {
  if (F.btn) return;
  buildFrames();
  const st = document.documentElement.style;
  Object.keys(F).forEach(function (n) {   // scaled here: border-image would blur a tiny picture at fractional window sizes less when the dots are already 2 px
    const src = F[n].cv, cv = document.createElement('canvas'); cv.width = src.width * DOT; cv.height = src.height * DOT;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, cv.width, cv.height);
    st.setProperty('--uik-' + n, 'url(' + cv.toDataURL() + ')');
  });
  st.setProperty('--uik-hatch', 'url(' + hatch() + ')');
}

export function gauge(ctx, x, y, w, h, ratio, color) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = INK; ctx.fillRect(x, y + DOT, w, h - 2 * DOT); ctx.fillRect(x + DOT, y, w - 2 * DOT, h);
  const ix = x + DOT, iy = y + DOT, iw = w - 2 * DOT, ih = h - 2 * DOT;
  ctx.fillStyle = '#3d2b2d'; ctx.fillRect(ix, iy, iw, ih);
  ctx.fillStyle = '#1f1315'; ctx.fillRect(ix, iy, iw, DOT);
  const k = Math.max(0, Math.min(1, ratio || 0)), fw = k > 0 ? Math.max(DOT, Math.round(iw * k / DOT) * DOT) : 0;
  if (fw > 0) {
    ctx.fillStyle = color; ctx.fillRect(ix, iy, fw, ih);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(ix, iy, fw, DOT);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(ix, iy + ih - DOT, fw, DOT);
  }
  ctx.fillStyle = 'rgba(10,11,14,0.6)';
  for (let i = 1; i < 10; i++) ctx.fillRect(ix + Math.round(iw * i / 10 / DOT) * DOT, iy, DOT, ih);
}

export function plate(ctx, name, x, y, w, h) {
  if (!F.btn) installUi();
  const f = F[name], im = f.cv, sl = f.sl;
  const sL = sl[0], sT = sl[1], sR = sl[2], sB = sl[3], L = sL * DOT, T = sT * DOT, R = sR * DOT, B = sB * DOT;
  const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  const xs = [0, L, w - R, w], ys = [0, T, h - B, h], us = [0, sL, im.width - sR, im.width], vs = [0, sT, im.height - sB, im.height];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const dw = xs[i + 1] - xs[i], dh = ys[j + 1] - ys[j], sw = us[i + 1] - us[i], sh = vs[j + 1] - vs[j];
    if (dw > 0 && dh > 0 && sw > 0 && sh > 0) ctx.drawImage(im, us[i], vs[j], sw, sh, x + xs[i], y + ys[j], dw, dh);
  }
  ctx.imageSmoothingEnabled = smooth;
}
