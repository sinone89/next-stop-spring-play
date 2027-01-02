const SOLID = 128;   // see-through dust does not count

export function topsOf(data, width, cw, ch, ay, d) {
  const out = [];
  for (let k = 0; (k + 1) * cw <= width; k++) {
    let top = ay;   // an empty frame: height 0
    rows: for (let y = 0; y < ch; y++) for (let x = k * cw; x < (k + 1) * cw; x++) {
      if (data[(y * width + x) * 4 + 3] >= SOLID) { top = y; break rows; }
    }
    out.push((ay - top) / d);
  }
  return out;
}

export function measureTops(D, items) {
  for (const set of [D.ART.enemySheet, D.ART.enemyAct]) for (const key in set) {
    const it = items[set[key]];
    if (!it || it.tops) continue;
    try {
      const c = document.createElement('canvas'); c.width = it.img.width; c.height = it.img.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(it.img, 0, 0);
      it.tops = topsOf(g.getImageData(0, 0, c.width, c.height).data, c.width, it.cw, it.ch, it.ay, it.d || 1);
    } catch (e) { /* unreadable picture: the fixed height stays */ }
  }
}
