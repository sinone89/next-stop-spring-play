export const BOSSFX = {
  inSlow: 0.45,                     // real s of slow motion when the boss shows
  stop: 0.14,                       // real s the picture freezes on the killing hit
  flashT: 0.22, flashA: 0.55,   // real seconds: the flash does not stretch with the hit stop and slow motion
  blasts: [[0.02, -0.1, 0.6, 52], [0.2, -0.42, 0.45, 40], [0.36, 0.3, 0.7, 46], [0.54, -0.22, 0.25, 44], [0.72, 0.44, 0.5, 40], [0.98, 0.04, 0.5, 92]],
  sinkT: 1.5,                       // the worm thrashes and goes under
  stampAt: 1.2, stampT: 1.4,        // the "down" stamp: when, and how long it keeps an arrival waiting
  introT: 1.9,                      // s the worm rears up when it first shows (the name band comes in meanwhile)
  end: 2.6,
  eliteT: 2.2, eliteMax: 12,        // elite tag: s it stays once the enemy is on screen; hard cap (the slowest one needs 8 s to walk in)
  rimColor: '#f0b48c', rimA: 0.6,
  dirt: ['#3a2a33', '#4f3842', '#6b4c56'],
  planks: ['#3a2a1d', '#57432d', '#7d6445'],   // the same heap where the ground is a wooden deck
  sand: ['#5c4029', '#8a643d', '#b48852'],     // and in the desert
};

const hash = function (n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export function createBossFx(h) {
  let death = null, elite = null, intro = null;

  function reset() { death = null; elite = null; intro = null; }
  function appear() { intro = 0; }
  function rear() { if (intro == null) return 0; const u = intro / BOSSFX.introT; return Math.max(0, Math.min(1, Math.min(u, 1 - u) / 0.2)); }
  function die(boss, type) { death = { boss: boss, type: type, t: 0, i: 0, stamped: false }; }
  function eliteIn(id) { elite = { id: id, t: 0, seen: 0 }; }

  function update(dt, onScreen) {
    if (intro != null && (intro += dt) >= BOSSFX.introT) intro = null;
    if (elite) {
      const s = onScreen(elite.id);
      elite.t += dt; if (s) elite.seen += dt;
      if (s == null || elite.seen >= BOSSFX.eliteT || elite.t >= BOSSFX.eliteMax) elite = null;
    }
    if (!death) return;
    death.t += dt;
    const list = BOSSFX.blasts;
    while (death.i < list.length && death.t >= list[death.i][0]) {
      const b = list[death.i], p = h.spot(death.boss, b[1], b[2]), last = death.i === list.length - 1;
      h.boom(p.x, p.y, b[3], last);
      h.shake(last ? 14 : 6);
      h.sfx(last ? 'mine' : 'bomb');
      death.i++;
    }
    if (!death.stamped && death.t >= BOSSFX.stampAt) { death.stamped = true; h.stamp(); }
    if (death.t >= BOSSFX.end) death = null;
  }

  function left() { return death ? Math.max(0, BOSSFX.stampAt + BOSSFX.stampT - death.t) : 0; }
  function age(real) { if (death) death.real = (death.real || 0) + real; }
  function flash() {
    if (!death || (death.real || 0) >= BOSSFX.flashT) return 0;
    const u = 1 - (death.real || 0) / BOSSFX.flashT;
    return BOSSFX.flashA * u * u;
  }
  function sink() { return death && death.type === 'shark' && death.t < BOSSFX.sinkT ? death.t / BOSSFX.sinkT : null; }

  const rims = new Map(), spans = new Map();
  function rim(white) {                       // white: a white silhouette of the sheet
    let c = rims.get(white);
    if (!c) {
      c = document.createElement('canvas'); c.width = white.width; c.height = white.height;
      const x = c.getContext('2d');
      x.drawImage(white, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = BOSSFX.rimColor; x.fillRect(0, 0, c.width, c.height);
      rims.set(white, c);
    }
    return c;
  }
  function span(img, fi, cw, ch) {
    let all = spans.get(img.width);
    if (!all) {
      const n = Math.max(1, Math.floor(img.width / cw)), c = document.createElement('canvas'); c.width = n * cw; c.height = 6;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, ch - 6, n * cw, 6, 0, 0, n * cw, 6);
      const d = x.getImageData(0, 0, n * cw, 6).data;
      all = [];
      for (let f = 0; f < n; f++) {
        let a = cw, z = 0;
        for (let y = 0; y < 6; y++) for (let px = 0; px < cw; px++) if (d[(y * n * cw + f * cw + px) * 4 + 3] > 40) { if (px < a) a = px; if (px > z) z = px; }
        all.push(a <= z ? [a, z] : [0, cw]);
      }
      spans.set(img.width, all);
    }
    return all[fi] || [0, cw];
  }
  function dirt(c, x0, x1, y, tones) {   // tones: another ground's three colours, dark to light (broken planks on the bridge)
    const col = tones || BOSSFX.dirt, snap = function (v) { return Math.round(v / 2) * 2; };
    const mid = (x0 + x1) / 2, half = (x1 - x0) / 2 + 20;
    for (let pass = 0; pass < 3; pass++) {
      c.fillStyle = col[pass];
      for (let x = x0 - 14 + pass * 5, k = pass * 31; x < x1 + 14; x += 10 + pass * 4 + 6 * hash(k + 4), k++) {
        const e = Math.max(0, 1 - Math.pow((x - mid) / half, 2));
        const r = 4 + (10 - pass * 2) * hash(k + 1) * (0.4 + e), up = (2 + (16 - pass * 5) * hash(k + 2)) * e;
        c.beginPath(); c.ellipse(snap(x), snap(y - up * 0.5), snap(r), snap(Math.max(3, up * 0.6 + 2)), 0, 0, Math.PI * 2); c.fill();
      }
    }
    c.fillStyle = col[2];
    for (let k = 0; k < 7; k++) {
      const sx = x0 - 30 + hash(k + 40) * (x1 - x0 + 60), s = hash(k + 50) > 0.6 ? 6 : 4;
      c.fillRect(snap(sx), snap(y + 2 + 7 * hash(k + 60)), s, s - 2);
    }
  }

  function drawElite(c, W, at, label) {
    if (!elite) return;
    const p = at(elite.id); if (!p) return;
    const off = p.x > W - 24;
    const x = Math.round(Math.max(70, Math.min(W - 70, p.x)));
    const bob = Math.round(Math.abs(Math.sin(elite.t * 6)) * 6);
    const y = Math.round(Math.max(190, p.top - 40)) - bob;
    const pop = elite.t < 0.15 ? 1 + (0.15 - elite.t) * 3 : 1;
    const fade = Math.min(1, (BOSSFX.eliteT - elite.seen) / 0.35, (BOSSFX.eliteMax - elite.t) / 0.35);
    c.save();
    c.globalAlpha = Math.max(0, fade);
    c.translate(x, y); c.scale(pop, pop);
    c.fillStyle = 'rgba(40,10,12,0.86)'; c.fillRect(-52, -16, 104, 30);
    c.fillStyle = '#ff6a5c'; c.fillRect(-52, -16, 104, 3); c.fillRect(-52, 11, 104, 3);
    c.beginPath();
    if (off) { c.moveTo(54, -12); c.lineTo(68, -1); c.lineTo(54, 10); } else { c.moveTo(-10, 16); c.lineTo(10, 16); c.lineTo(0, 30); }
    c.closePath(); c.fill();
    label(0, 6);
    c.restore();
  }

  return { reset: reset, appear: appear, rear: rear, die: die, eliteIn: eliteIn, update: update, age: age, left: left, flash: flash, sink: sink,
    rim: rim, span: span, dirt: dirt, drawElite: drawElite,
    state: function () { return { death: death && { t: death.t, blasts: death.i, type: death.type }, elite: elite && { id: elite.id, t: elite.t, seen: elite.seen } }; } };
}
