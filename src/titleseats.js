
export function seatList(met) {
  const has = function (id) { return met.indexOf(id) >= 0; };
  return [has('natans') && 'natans', has('ignea') && 'ignea', has('puncta') ? 'pair' : 'hordea', has('aparine') && 'aparine'].filter(Boolean);
}

export function gunBox(T, gun) {
  const c = T.crop[gun[0]], s = gun[5] || T.gunScale, w = c[2] * s, h = c[3] * s, a = -gun[1] * Math.PI / 180;
  const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  return { x: gun[2], y: gun[3] === null ? T.deck - bh : gun[3], bw: bw, bh: bh, w: w, h: h, a: a, src: c };
}

export function motionState(groups, t) {
  return groups.map(function (g) {
    return [((t + g.lag) / g.every) % 1 > 0.55 ? 1 : 0, [0, 1, 0, 2][Math.floor((t + g.lag) * 5) % 4]];
  });
}

function shifted(src, cuts, make) {
  if (cuts.every(function (c) { return !c[0].length; })) return src;
  const out = make(src.width, src.height), x = out.getContext('2d');
  x.drawImage(src, 0, 0);
  for (const [rects, dy] of cuts) {
    if (!rects.length) continue;
    x.save(); x.beginPath();
    for (const r of rects) x.rect(r[0], r[1], r[2], r[3]);
    x.clip(); x.clearRect(0, 0, src.width, src.height); x.drawImage(src, 0, -dy);
    x.restore();
  }
  return out;
}

export function pose(still, groups, state, make) {
  const hair = shifted(still, groups.map(function (g, i) { return [state[i][1] ? g.hair : [], state[i][1] === 1 ? 2 : -2]; }), make);
  return shifted(hair, [].concat(...groups.map(function (g, i) {
    const lift = g.lift || 2, on = state[i][0];
    return [[on ? [g.chest] : [], lift], [on && g.ease ? g.ease : [], lift - 1]];
  })), make);
}

export async function loadCab(T, load) {
  const pics = {};
  await Promise.all(Object.keys(T.at).map(async function (n) { pics[n] = await load(T.dir + n + '.png'); }));
  return Object.values(pics).every(Boolean) ? { pics: pics, poses: {} } : null;
}

export function drawCab(ctx, T, art, o) {
  const k = o.d * T.dot * o.f, sharpen = o.sharpen || 0;
  if (!art.fit || art.fit.k !== k || art.fit.sharpen !== sharpen) art.fit = { k: k, sharpen: sharpen, map: {} };
  const map = art.fit.map;
  const X = function (v) { return o.x + v * o.d; }, Y = function (v) { return o.y + v * o.d; };
  const back = function (v, c) { return c + (v - c) * o.f; };
  const left = Math.round(Math.max(X(T.hole[0]), back(X(T.hole[0]), o.cx))), right = Math.round(Math.min(X(T.hole[2]), back(X(T.hole[2]), o.cx)));
  const top = Math.round(Math.max(Y(T.hole[1]), back(Y(T.hole[1]), o.cy))), bottom = Math.round(Math.min(Y(T.hole[3]), back(Y(T.hole[3]), o.cy)));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  for (const n of Object.keys(T.at)) {
    const still = art.pics[n], groups = (T.motion && T.motion[n]) || [], state = motionState(groups, o.t), key = n + ':' + state.join();
    if (!map[key]) {
      const im = groups.length ? art.poses[key] || (art.poses[key] = pose(still, groups, state, o.make)) : still;
      map[key] = atSize(im, k, sharpen, o.make);
    }
    ctx.drawImage(map[key], Math.round(back(X(T.at[n][0]), o.cx)), Math.round(back(Y(T.at[n][1]), o.cy)));
  }
  ctx.restore();
}

export async function loadSeats(T, load) {
  const pics = {}, icons = {};
  await Promise.all(Object.keys(T.at).map(async function (n) { pics[n] = await load(T.dir + n + '.png'); })
    .concat(Object.keys(T.crop).map(async function (g) { icons[g] = await load('assets/icons/gun_' + g + '.png'); })));
  return Object.values(pics).concat(Object.values(icons)).every(Boolean) ? { pics: pics, icons: icons, poses: {} } : null;
}

const lanczos = function (x) {
  if (x === 0) return 1;
  if (x <= -3 || x >= 3) return 0;
  const p = Math.PI * x;
  return 3 * Math.sin(p) * Math.sin(p / 3) / (p * p);
};

function weights(n, scale) {
  const f = Math.max(1, 1 / scale), out = [];
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) / scale - 0.5, from = Math.ceil(c - 3 * f), to = Math.floor(c + 3 * f), w = [];
    let sum = 0;
    for (let j = from; j <= to; j++) { const v = lanczos((j - c) / f); w.push(v); sum += v; }
    out.push([from, w.map(function (v) { return v / sum; })]);
  }
  return out;
}

export function resample(src, sw, sh, dw, dh, scale, sharpen) {
  const wx = weights(dw, scale), wy = weights(dh, scale), mid = new Float32Array(dw * sh * 4), sm = new Float32Array(dw * dh * 4);
  const pre = new Float32Array(sw * sh * 4);
  for (let i = 0; i < pre.length; i += 4) { const a = src[i + 3] / 255; pre[i] = src[i] * a; pre[i + 1] = src[i + 1] * a; pre[i + 2] = src[i + 2] * a; pre[i + 3] = src[i + 3]; }
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < dw; x++) {
      const from = wx[x][0], w = wx[x][1], o = (y * dw + x) * 4;
      for (let k = Math.max(0, -from); k < w.length && from + k < sw; k++) {
        const s = (y * sw + from + k) * 4, v = w[k];
        mid[o] += pre[s] * v; mid[o + 1] += pre[s + 1] * v; mid[o + 2] += pre[s + 2] * v; mid[o + 3] += pre[s + 3] * v;
      }
    }
  }
  for (let y = 0; y < dh; y++) {
    const from = wy[y][0], w = wy[y][1];
    for (let k = Math.max(0, -from); k < w.length && from + k < sh; k++) {
      const v = w[k], s0 = (from + k) * dw * 4, o0 = y * dw * 4;
      for (let i = 0; i < dw * 4; i++) sm[o0 + i] += mid[s0 + i] * v;
    }
  }
  const amt = scale < 0.999 ? sharpen || 0 : 0, out = new Uint8ClampedArray(dw * dh * 4);
  const near = [1, 2, 1];
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const o = (y * dw + x) * 4, a = Math.max(0, Math.min(255, sm[o + 3]));
      if (a < 0.5) continue;
      for (let c = 0; c < 3; c++) {
        let v = sm[o + c];
        if (amt) {
          let blur = 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) blur += sm[(Math.max(0, Math.min(dh - 1, y + j)) * dw + Math.max(0, Math.min(dw - 1, x + i))) * 4 + c] * near[i + 1] * near[j + 1];
          v += amt * (v - blur / 16);
        }
        out[o + c] = Math.max(0, Math.min(a, v)) * 255 / a;
      }
      out[o + 3] = a;
    }
  }
  return out;
}

function atSize(im, scale, sharpen, make) {
  const full = make(im.width, im.height), fx = full.getContext('2d', { willReadFrequently: true });
  fx.drawImage(im, 0, 0);
  const w = Math.ceil(im.width * scale - 1e-6), h = Math.ceil(im.height * scale - 1e-6), out = make(w, h), x = out.getContext('2d'), px = x.createImageData(w, h);
  px.data.set(resample(fx.getImageData(0, 0, im.width, im.height).data, im.width, im.height, w, h, scale, sharpen));
  x.putImageData(px, 0, 0);
  return out;
}

function gunAt(b, icon, d, sharpen, make) {
  const big = make(Math.ceil(b.bw * d - 1e-6) * 4, Math.ceil(b.bh * d - 1e-6) * 4), x = big.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.translate(b.bw * d * 2, b.bh * d * 2); x.rotate(b.a);
  const n = icon.dots || 1;   // dots a point of a denser icon picture (the crop box is in points)
  x.drawImage(icon, b.src[0] * n, b.src[1] * n, b.src[2] * n, b.src[3] * n, -b.w * d * 2, -b.h * d * 2, b.w * d * 4, b.h * d * 4);
  return atSize(big, 0.25, sharpen, make);
}

export function drawSeats(ctx, T, art, o) {
  const list = seatList(o.met), d = o.d, sharpen = o.sharpen || 0;
  if (!art.fit || art.fit.d !== d || art.fit.sharpen !== sharpen) art.fit = { d: d, sharpen: sharpen, map: {} };
  const map = art.fit.map, ox = Math.round(o.x), oy = Math.round(o.y);
  const put = function (im, x, y) { ctx.drawImage(im, ox + Math.round(x * d), oy + Math.round(y * d)); };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  const guns = function (front) {   // a gun stands behind the people unless it is set down in front of them (gun[4])
    for (const n of list) {
      T.gun[n].forEach(function (gun, i) {
        if (!!gun[4] !== front) return;
        const b = gunBox(T, gun), key = 'gun:' + n + i;
        put(map[key] || (map[key] = gunAt(b, art.icons[gun[0]], d, sharpen, o.make)), b.x, b.y);
      });
    }
  };
  guns(false);
  for (const n of list) {
    const still = art.pics[n], at = T.at[n], groups = (T.motion && T.motion[n]) || [];
    const state = motionState(groups, o.t), key = n + ':' + state.join();
    if (!map[key]) {
      const im = groups.length ? art.poses[key] || (art.poses[key] = pose(still, groups, state, o.make)) : still;
      map[key] = atSize(im, d / 2, sharpen, o.make);
    }
    put(map[key], at[0], at[1]);
  }
  guns(true);
  const dot = Math.max(1, Math.round(2 * d));
  for (const n of list) {
    for (const s of T.steam[n] || []) {
      for (let i = 0; i < 3; i++) {
        const p = (o.t * 0.45 + i / 3) % 1, a = 0.75 * (1 - p) * Math.min(1, p * 5);
        ctx.fillStyle = 'rgba(255,236,214,' + a.toFixed(3) + ')';
        ctx.fillRect(ox + Math.round((s[0] + Math.round(Math.sin(p * 6.28 + i * 2) * 2)) * d), oy + Math.round((s[1] - 2 - Math.round(p * 16)) * d), dot, dot);
      }
    }
  }
  ctx.restore();
}
