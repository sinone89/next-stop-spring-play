
const W = 2048, H = 1024;   // the floor painting (GW x GH in hd3dart.js); it is tall: 3 dots in depth look like 1 across
const TONES = {
  ash: { drift: [1.07, 1.12, 1.17], shade: [0.84, 0.76, 0.68] },
  dune: { drift: [1.04, 1.08, 1.12], shade: [0.9, 0.84, 0.78] },
};
const BAYER = [0, 2, 3, 1];

function random(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function accent(c, avg, kind) {
  const t0 = TONES[kind];
  if (!t0) return c;
  const shade = (k) => 'rgb(' + avg.map((v) => Math.min(255, Math.round(v * k))).join(',') + ')';
  const T = { drift: t0.drift.map(shade), shade: t0.shade.map(shade) };
  const x = c.getContext('2d'), r = random(kind === 'ash' ? 8101 : 8207);
  const rect = (px, py, w, h, col) => {
    x.fillStyle = col;
    for (const ox of [0, -W]) for (const oy of [0, -H]) {
      if ((ox && px + w <= W) || (oy && py + h <= H)) continue;
      x.fillRect(px + ox, py + oy, w, h);
    }
  };
  for (let n = 0; n < 44; n++) {
    const tones = n % 2 ? T.shade : T.drift;
    const cx = Math.floor(r() * W), cy = Math.floor(r() * H), rx = 50 + Math.floor(r() * 110), ry = 22 + Math.floor(r() * 34);
    for (let j = -ry; j < ry; j += 4) {
      const half = Math.round(rx * Math.sqrt(1 - ((j + 2) / ry) ** 2)), lean = Math.round((r() - 0.5) * rx * 0.4);
      for (let i = -half; i < half; i += 4) {
        const edge = Math.min((half - Math.abs(i)) / rx, (ry - Math.abs(j)) / ry);
        const px = (Math.round((cx + lean + i) / 4) * 4 + W) % W, py = (Math.round((cy + j) / 4) * 4 + H) % H;
        if (edge < 0.3 && BAYER[(((py >> 2) & 1) << 1) | ((px >> 2) & 1)] > 0) continue;
        rect(px, py, 4, 4, tones[edge < 0.3 ? 0 : j > ry * 0.2 ? 2 : 1]);
      }
    }
  }
  return c;
}

const kept = new Map();
export function crispSky(img, w, h) {
  const key = img.width + 'x' + img.height + '>' + w + 'x' + h;
  let list = kept.get(img);
  if (!list) kept.set(img, (list = new Map()));
  let out = list.get(key);
  if (out) return out;
  const make = (mw, mh) => { const c = document.createElement('canvas'); c.width = mw; c.height = mh; return c; };
  const big = make(img.width * 4, img.height * 4), b = big.getContext('2d');
  b.imageSmoothingEnabled = false;
  b.drawImage(img, 0, 0, big.width, big.height);
  out = make(w, h);
  const o = out.getContext('2d');
  o.imageSmoothingEnabled = true;
  o.drawImage(big, 0, 0, w, h);
  if (list.size > 3) list.clear();
  list.set(key, out);
  return out;
}
