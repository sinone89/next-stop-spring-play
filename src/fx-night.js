(function () {
'use strict';

const hash = (n) => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y) => (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16;
const MAST_FOOT = 44;   // how far below the horizon row the night sky's far signal masts are carried

function blob(c, cx, cy, rx, ry, col, k = 1) {
  c.fillStyle = col;
  for (let y = Math.floor((cy - ry) / 2) * 2; y < cy + ry; y += 2) for (let x = Math.floor((cx - rx) / 2) * 2; x < cx + rx; x += 2) {
    const dx = (x + 1 - cx) / rx, dy = (y + 1 - cy) / ry, d = dx * dx + dy * dy;
    if (d < 1 && (1 - d) * k > dith(x, y)) c.fillRect(x, y, 2, 2);
  }
}

function nightSky(c, W, hz) {
  for (let i = 0; i < 1500; i++) {
    const u = hash(i * 1.7 + 5), x = u * W, y = 40 + (1 - u) * (hz * 0.42) + (hash(i * 2.3 + 9) - 0.5) * 90 * (0.4 + hash(i + 2));
    if (y < 0 || y > hz - 100) continue;
    c.fillStyle = 'rgba(170,184,236,' + (0.06 + 0.16 * hash(i * 3.1)).toFixed(3) + ')';
    c.fillRect(x & ~1, y & ~1, 2, 2);
  }
  for (let i = 0; i < 16; i++) blob(c, 60 + i * 84 + 30 * hash(i), 40 + (1 - i / 16) * hz * 0.42, 90, 26, 'rgba(110,122,190,0.07)', 0.8);
  for (let i = 0; i < 280; i++) {
    const x = Math.floor(hash(i * 3.3 + 11) * W), y = Math.floor(hash(i * 5.9 + 4) * (hz - 70));
    c.fillStyle = (i % 9 === 0 ? 'rgba(255,224,190,' : 'rgba(214,226,255,') + (0.16 + 0.5 * hash(i * 7.7)).toFixed(2) + ')';
    c.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(30 + hash(i * 41 + 7) * (W - 60)), y = Math.floor(16 + hash(i * 29 + 3) * (hz * 0.55));
    c.fillStyle = 'rgba(190,206,255,0.34)'; c.fillRect(x - 3, y, 8, 2); c.fillRect(x, y - 3, 2, 8);
    c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(x, y, 2, 2);
  }
  const bank = (cx, cy, len, seed) => {
    for (let i = 0; i < 9; i++) {
      const x = cx + (i / 8 - 0.5) * len + 24 * (hash(seed + i) - 0.5), thick = Math.sin((i + 0.6) / 9.2 * Math.PI);
      const rx = len * 0.13 + 26 * hash(seed + i * 3), ry = 6 + 15 * thick * (0.6 + hash(seed + i * 5));
      blob(c, x, cy - ry * 0.55, rx * 0.9, ry * 0.8, 'rgba(122,136,190,0.34)', 1.3);
      blob(c, x + 4, cy, rx, ry * 0.85, 'rgba(34,40,70,0.80)', 1.5);
      blob(c, x, cy + ry * 0.4, rx * 1.2, ry * 0.5, 'rgba(20,24,46,0.62)', 1.2);
    }
  };
  bank(230, hz * 0.50, 300, 10); bank(690, hz * 0.34, 250, 40); bank(1010, hz * 0.58, 330, 70); bank(520, hz * 0.70, 420, 90);
  const gr = c.createLinearGradient(0, hz - 110, 0, hz + 6);
  gr.addColorStop(0, 'rgba(150,104,90,0)'); gr.addColorStop(1, 'rgba(176,122,96,0.20)');
  c.fillStyle = gr; c.fillRect(0, hz - 110, W, 116);
  [[96, 0.9], [388, 0.7], [610, 1], [905, 0.8], [1180, 0.95]].forEach(([cx, k], n) => {
    blob(c, cx, hz - 26, 76 * k, 26, 'rgba(255,170,96,0.13)', 0.9);
    for (let i = 0; i < 46 * k; i++) {
      const s = n * 100 + i, x = cx + (hash(s * 1.9) - 0.5) * (hash(s + 8) * 190), y = hz - 8 - hash(s * 2.7) * hash(s * 4.1) * 52;
      const near = hash(s * 6.1) > 0.82;
      c.fillStyle = hash(s * 8.3) > 0.8 ? 'rgba(170,210,255,0.85)' : 'rgba(255,196,112,' + (near ? 0.95 : 0.6) + ')';
      c.fillRect(x & ~1, y & ~1, near ? 2 : 1, near ? 2 : 1);
    }
  });
  for (const [x, h] of [[318, 86], [1096, 70]]) {   // two far signal masts with a red lamp
    c.fillStyle = 'rgba(20,22,40,0.9)'; c.fillRect(x, hz - h, 2, h + MAST_FOOT); c.fillRect(x - 5, hz - h + 16, 12, 1); c.fillRect(x - 7, hz - h + 34, 16, 1);
    const from = hz - h + 34;
    for (let y = from; y < hz + MAST_FOOT; y += 2) { const w = Math.round((y - from) * 0.16); c.fillRect(x - w, y, 1, 2); c.fillRect(x + 1 + w, y, 1, 2); }
    for (let y = from + 16; y < hz + MAST_FOOT; y += 14) { const w = Math.round((y - from) * 0.16); c.fillRect(x - w, y, w * 2 + 2, 1); }
    blob(c, x + 1, hz - h - 1, 9, 9, 'rgba(255,70,54,0.5)', 1);
    c.fillStyle = '#ff6a52'; c.fillRect(x, hz - h - 2, 2, 3);
  }
}

const STOP_LIGHT = {
  tank: { c: '255,178,96', at: 190 }, market: { c: '255,150,100', at: 204 }, mine: { c: '255,162,74', at: 184 },
  signal: { c: '170,204,255', at: 176 }, green: { c: '196,240,150', at: 190 },
};
const stopLight = (id) => STOP_LIGHT[id] || STOP_LIGHT.tank;

const cache = {};
function pool(rgb) {   // a round pool of light, 256 px across, drawn once per colour
  if (!cache[rgb]) {
    const k = document.createElement('canvas'); k.width = k.height = 256;
    const c = k.getContext('2d'), g = c.createRadialGradient(128, 128, 4, 128, 128, 127);
    g.addColorStop(0, 'rgba(' + rgb + ',0.62)'); g.addColorStop(0.45, 'rgba(' + rgb + ',0.24)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    cache[rgb] = k;
  }
  return cache[rgb];
}
function light(c, rgb, x, y, rx, ry, a) {
  c.globalAlpha = a;
  c.drawImage(pool(rgb), x - rx, y - ry, rx * 2, ry * 2);
}

function stationHalo(c, id, px, floor) {
  const L = stopLight(id);
  c.save(); c.globalCompositeOperation = 'lighter';
  light(c, L.c, px + L.at, floor - 200, 190, 170, 0.20);
  light(c, L.c, px + L.at, floor - 250, 80, 80, 0.18);
  c.restore();
}

function stationSpill(c, id, px, floor, rail, t, calm) {
  const L = stopLight(id), f = calm ? 1 : 1 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 13.1);
  c.save(); c.globalCompositeOperation = 'lighter';
  light(c, L.c, px + 70, rail + 58, 330, 74, 0.34 * f);              // the yard under the near lamp
  light(c, L.c, px + L.at - 40, rail + 46, 270, 62, 0.24 * f);       // and under the big thing
  light(c, L.c, px + 18, rail + 4, 190, 20, 0.34 * f);               // along the rail head
  light(c, L.c, px - 6, floor - 34, 150, 92, 0.22 * f);              // the car end that faces the platform
  light(c, L.c, px + L.at, floor - 150, 120, 150, 0.10);             // the big thing itself
  c.restore();
}

function openSky(props, g, camX, left) {
  for (let i = props.length - 1; i >= 0; i--) {
    const it = props[i];
    if (!it.ruin || it.far) continue;
    const sx = 640 + (it.x - camX - 640) * g.s(it.z);
    if (sx > left - (it.big ? 190 : 90)) props.splice(i, 1);
  }
}

window.I4NIGHT = { openSky, nightSky, stopLight, stationHalo, stationSpill };
})();
