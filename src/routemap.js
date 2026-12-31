/* The route map screen: where everything stands (model, layout) and the paper the game paints for it.
 * No DOM here: layout is plain numbers and paint() fills an RGBA buffer, so both run in the tests.
 * The paper is 640x360 and shown at 2x; layout numbers are screen pixels (1280x720).
 * Randomness comes from the run seed only, on its own streams: nothing of the run's dice is used. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  if (node) require('./map-pieces.js');                // in the page the tag before this one loads the terrain pieces
  const D = node ? require('./data.js') : root.I4DATA;
  const C = node ? require('./core.js') : root.I4CORE;

  const W = 640, H = 360, PH = 292;                    // PH: the sheet ends here, the bottom strip stands on the table below
  const ROW_Y = { 1: [157], 2: [116, 199], 3: [76, 157, 240] };
  const ICON = { tank: 0, market: 1, mine: 2, signal: 3, green: 4, vault: 5, valley: 6 };   // cells of assets/icons/icons_4.png
  const BODY_BIG = [[33, 13, 138, 121], [19, 39, 155, 121], [14, 32, 165, 121], [25, 14, 146, 121], [19, 12, 152, 121], [20, 16, 151, 121], [18, 19, 160, 121]];
  const BODY_SMALL = [[25, 12, 120, 107], [14, 35, 134, 107], [10, 28, 143, 107], [19, 13, 126, 107], [14, 11, 132, 107], [14, 15, 131, 107], [14, 17, 138, 107]];
  const FLAG_X = [43, 57, 62, 51, 57, 56, 57], FLAG_W = [29, 29, 26, 29, 29, 29, 29];

  function bezier(a, b, k, k2) {                       // points every half pixel along the way from a to b
    const p = [[a.x, a.y], [a.x + (b.x - a.x) * k, a.y], [b.x - (b.x - a.x) * k2, b.y], [b.x, b.y]];
    const N = 240, qx = [], qy = [], len = [0];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), s = 1 - t, c = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      qx.push(c[0] * p[0][0] + c[1] * p[1][0] + c[2] * p[2][0] + c[3] * p[3][0]);
      qy.push(c[0] * p[0][1] + c[1] * p[1][1] + c[2] * p[2][1] + c[3] * p[3][1]);
      if (i) len.push(len[i - 1] + Math.hypot(qx[i] - qx[i - 1], qy[i] - qy[i - 1]));
    }
    const total = len[N - 1], n = Math.ceil(total / 0.5), x = new Float64Array(n), y = new Float64Array(n);
    for (let i = 0, j = 0; i < n; i++) {
      const u = i * 0.5;
      while (j < N - 2 && len[j + 1] < u) j++;
      const f = len[j + 1] > len[j] ? (u - len[j]) / (len[j + 1] - len[j]) : 0;
      x[i] = qx[j] + (qx[j + 1] - qx[j]) * f;
      y[i] = qy[j] + (qy[j + 1] - qy[j]) * f;
    }
    return { x: x, y: y, n: n };
  }

  function rowOf(run) { return run.night ? run.night.seg - 1 : 0; }

  function model(run) {
    const rows = C.routeMap(run).rows, curRow = rowOf(run);
    const path = [rows[0][0].id];
    for (let r = 1; r <= curRow; r++) path.push(C.routeAt(Object.assign({}, run, { night: { seg: r + 1 }, record: null })).id);
    const legs = rows.length - 1, weight = [];
    for (let i = 0; i < legs; i++) weight.push(i < curRow ? 0.7 : i === curRow ? 1.4 : 1);
    const sum = weight.reduce(function (a, b) { return a + b; }, 0), X = [35];
    for (let i = 0; i < legs; i++) X.push(X[i] + weight[i] * 563 / sum);
    for (let i = 0; i < X.length; i++) X[i] = Math.round(X[i]);
    const nodes = {}, order = [];
    rows.forEach(function (row, r) {
      row.forEach(function (n, pos) {
        nodes[n.id] = { id: n.id, row: r, pos: pos, x: X[r], y: ROW_Y[row.length][pos], station: n.station, zone: n.zone || 'home', next: n.next.slice() };
        order.push(n.id);
      });
    });
    const edges = [], goal = rows[rows.length - 1][0].id;
    order.forEach(function (a) {
      nodes[a].next.forEach(function (b) {
        const to = b === goal;
        edges.push({ a: a, b: b, q: bezier(nodes[a], nodes[b], to ? 0.5 : 0.34, to ? 0.5 : 0.8) });
      });
    });
    const cur = path[curRow];
    return {
      seed: run.seed, curRow: curRow, cur: cur, path: path, rows: rows.map(function (r) { return r.map(function (n) { return n.id; }); }),
      X: X, nodes: nodes, order: order, edges: edges, goal: goal, start: rows[0][0].id, can: nodes[cur].next.slice(),
    };
  }
  function key(m) { return m.seed + '|' + m.path.join(',') + '|' + m.order.map(function (id) { return m.nodes[id].station + ':' + m.nodes[id].zone; }).join(','); }

  function states(m, sel) {
    const reach = {}, queue = sel ? [sel] : m.can.slice();
    queue.forEach(function (id) { reach[id] = true; });
    while (queue.length) {
      m.nodes[queue.pop()].next.forEach(function (j) { if (!reach[j]) { reach[j] = true; queue.push(j); } });
    }
    const state = {}, level = {};
    m.order.forEach(function (k) {
      const inPath = m.path.indexOf(k) >= 0, can = m.can.indexOf(k) >= 0;
      state[k] = k === m.cur ? 'here' : inPath ? 'past' : k === sel ? 'sel' : can ? 'can' : reach[k] ? 'far' : 'off';
      level[k] = inPath ? 0.85 : (k === sel || can) ? 1 : reach[k] ? 0.8 : 0;
    });
    const mode = function (a, b) {
      const i = m.path.indexOf(a);
      if (i >= 0 && m.path[i + 1] === b) return 'past';
      if (a === m.cur) return b === sel ? 'sel' : 'can';
      return reach[a] ? 'far' : 'off';
    };
    return { state: state, level: level, reach: reach, mode: mode };
  }

  function pathHit(m, sx, sy) {
    let best = null, bd = 16;
    m.edges.forEach(function (e) {
      if (e.a !== m.cur) return;
      for (let i = 0; i < e.q.n; i += 4) {
        const d = Math.hypot(e.q.x[i] * 2 - sx, e.q.y[i] * 2 - sy);
        if (d < bd && Math.hypot(e.q.x[i] * 2 - m.nodes[m.cur].x * 2, e.q.y[i] * 2 - m.nodes[m.cur].y * 2) > 50) { bd = d; best = e.b; }
      }
    });
    return best;
  }

  function textW(s, size) {
    let w = 0;
    for (const ch of String(s)) w += ch.charCodeAt(0) >= 0x1100 ? size : ch === ' ' ? size * 0.4 : size * 0.6;
    return Math.ceil(w);
  }
  function hits(a, b) { return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2; }
  function inScreen(r) { return r.x >= 0 && r.y >= 0 && r.x + r.w <= 1280 && r.y + r.h <= 720; }
  function free(r, taken) { return inScreen(r) && !taken.some(function (t) { return hits(r, t); }); }

  const BACK = { kind: 'back', x: 8, y: 8, w: 140, h: 50 };
  const STRIP = { kind: 'strip', x: 8, y: 588, w: 1080, h: 124 };
  const GO = { kind: 'go', x: 1096, y: 588, w: 176, h: 124 };

  function layout(m, sel, T) {
    const S = states(m, sel);
    const nodes = m.order.map(function (id) {
      const n = m.nodes[id], st = S.state[id], goal = id === m.goal;
      const cls = goal ? 'goal' : st, big = !(cls === 'far' || cls === 'off');
      const x = n.x * 2, y = n.y * 2;
      const icon = id === m.start ? ICON.vault : goal ? ICON.valley : ICON[n.station];
      const name = id === m.start ? T('eve.mapStart') : goal ? T('eve.mapEnd') : T('station.' + n.station);
      const pic = big ? { x: x - 88, y: y - 98, w: 176, h: 132 } : { x: x - 76, y: y - 84, w: 152, h: 116 };
      const b = (big ? BODY_BIG : BODY_SMALL)[icon], body = { x: pic.x + b[0], y: pic.y + b[1], w: b[2] - b[0], h: b[3] - b[1] };
      const core = big ? { x: x - 58, y: y - 86, w: 116, h: 104 } : { x: x - 46, y: y - 76, w: 92, h: 92 };
      let label = null;
      {
        const large = cls === 'can' || cls === 'sel' || cls === 'goal', size = large ? 24 : 20;
        const w = textW(name, size) + (large ? 18 : cls === 'off' ? 0 : 14);
        label = { x: x - Math.round(w / 2), y: y + 22, w: w, h: large ? 29 : 25, text: name };
      }
      return { id: id, cls: cls, state: st, x: x, y: y, big: big, icon: icon, name: name, pic: pic, body: body, core: core, label: label, zone: n.zone, station: n.station, row: n.row };
    });

    const bossDays = D.BOSS_DAYS, days = [];
    for (let i = 1; i < m.rows.length; i++) {
      const day = i * D.SEG_DAYS, boss = bossDays[day] || null;
      const top = day + T('hud.day'), under = i === m.curRow ? T('route.now') : boss ? T('boss.' + boss) : T('hud.elite');
      const w = 20 + (boss ? 78 : 0) + Math.max(textW(top, 20), textW(under, 20));
      const x = i === m.rows.length - 1 ? 1172 : m.X[i] * 2;
      days.push({ kind: 'day', row: i, cls: i < m.curRow ? 'past' : i === m.curRow ? 'now' : '', boss: boss, top: top, under: under, x: x - Math.round(w / 2), y: 8, w: w, h: 54 });
    }
    days.forEach(function (d, i) { d.x = Math.max(d.x, i ? days[i - 1].x + days[i - 1].w + 6 : BACK.x + BACK.w + 6); });
    for (let i = days.length - 1; i >= 0; i--) days[i].x = Math.min(days[i].x, i < days.length - 1 ? days[i + 1].x - days[i].w - 6 : 1280 - 4 - days[i].w);

    const legendText = [T('route.legend.past'), T('route.legend.sel'), T('route.legend.can')];
    const legend = { kind: 'legend', x: 8, y: 548, h: 28, text: legendText, w: 24 + 32 + legendText.reduce(function (a, s) { return a + 42 + textW(s, 20); }, 0) };

    const flags = nodes.filter(function (n) { return m.can.indexOf(n.id) >= 0; }).map(function (n) {
      return { kind: 'flag', id: n.id, x: n.x + FLAG_X[n.icon], y: n.y - 80, w: FLAG_W[n.icon], h: 96 };
    });

    const taken = [BACK, STRIP, GO, legend].concat(days, flags);
    nodes.forEach(function (n) { taken.push(n.body); if (n.label) taken.push(n.label); });

    const here = nodes.filter(function (n) { return n.id === m.cur; })[0];
    const others = taken.filter(function (t) { return t !== here.body; });
    const pins = [
      { side: 'top', x: here.x - 24, y: here.y - 154, w: 48, h: 68 },
      { side: 'left', x: here.x - 138, y: here.y - 62, w: 64, h: 48 },
      { side: 'right', x: here.x + 78, y: here.y - 62, w: 64, h: 48 },
      { side: 'bottom', x: here.x - 24, y: here.y + 54, w: 48, h: 68 },
    ];
    const pin = pins.filter(function (p) { return free(p, others); })[0] || pins[0];
    pin.kind = 'pin';
    taken.push(pin);

    const cur = m.nodes[m.cur], ribbons = [];
    nodes.forEach(function (n) {
      if (n.cls !== 'sel' && n.cls !== 'can') return;
      const text = T('zone.' + n.zone), w = textW(text, 20) + 20, h = 27, cy = cur.y * 2, cx = cur.x * 2;
      const x = (cx + n.x) / 2 + (n.y > cy ? -20 : 0);
      const y = n.y === cy ? n.y - 34 : n.y < cy ? n.y - 40 : n.y + 46;
      let got = null;
      [0, -30, 30, -60, 60, -90, 90].some(function (dy) {
        return [0, -30, 30, -60, 60, -90, 90].some(function (dx) {
          const r = { kind: 'ribbon', id: n.id, zone: n.zone, text: text, x: Math.round(x + dx - w / 2), y: Math.round(y + dy - h / 2), w: w, h: h };
          if (free(r, taken)) got = r;
          return !!got;
        });
      });
      if (got) { ribbons.push(got); taken.push(got); }
    });

    const rail = [];
    m.edges.forEach(function (e) { for (let i = 0; i < e.q.n; i += 8) rail.push({ x: e.q.x[i] * 2 - 5, y: e.q.y[i] * 2 - 5, w: 10, h: 10 }); });
    const small = [];
    nodes.forEach(function (n) {
      if (n.cls !== 'far') return;
      const text = T('zone.' + n.zone), w = textW(text, 20) + text.length, h = 24, i = n.row;
      const x = m.X[i - 1] + m.X[i] + 6 + (n.y !== 314 ? 0 : i === 4 ? 34 : i === 5 ? 24 : 14);
      const y = n.y < 200 ? n.y - 74 : n.y > 440 ? n.y + 74 : n.y + 62;
      let got = null;
      [[0, 0], [-24, 0], [24, 0], [0, -16], [0, 16], [-40, 0], [40, 0]].concat(n.y < 200 ? [[0, 135], [-24, 135], [24, 135], [-48, 135], [48, 135], [-72, 135], [72, 135], [88, 135], [-88, 135]] : []).some(function (o) {
        const r = { kind: 'small', id: n.id, zone: n.zone, text: text, x: Math.round(x + o[0] - w / 2), y: Math.round(y + o[1] - h / 2), w: w, h: h };
        if (r.y >= 66 && r.y + r.h <= 544 && free(r, taken) && !rail.some(function (q) { return hits(r, q); })) got = r;
        return !!got;
      });
      if (got) { small.push(got); taken.push(got); }
    });

    return { nodes: nodes, flags: flags, days: days, ribbons: ribbons, small: small, pin: pin, legend: legend, back: BACK, strip: STRIP, go: GO };
  }

  function overlaps(L) {
    const all = [], out = [];
    L.nodes.forEach(function (n) { all.push(['building ' + n.id, n.body, n.id, n.core]); if (n.label) all.push(['name ' + n.id, n.label, n.id]); });
    L.days.forEach(function (d) { all.push(['day ' + d.row, d]); });
    L.flags.forEach(function (f) { all.push(['flag ' + f.id, f, f.id]); });
    L.ribbons.forEach(function (r) { all.push(['ribbon ' + r.id, r]); });
    L.small.forEach(function (r) { all.push(['land ' + r.id, r]); });
    all.push(['pin', L.pin], ['legend', L.legend], ['back', L.back], ['strip', L.strip], ['go', L.go]);
    for (let i = 0; i < all.length; i++) {
      if (!inScreen(all[i][1])) out.push('out ' + all[i][0]);
      for (let j = i + 1; j < all.length; j++) {
        if (all[i][2] && all[i][2] === all[j][2]) continue;
        const both = all[i][3] && all[j][3];            // building against building: their middles
        if (hits(all[i][both ? 3 : 1], all[j][both ? 3 : 1])) out.push(all[i][0] + ' x ' + all[j][0]);
      }
    }
    return out;
  }

  function hx(s) { return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
  function hexes(o) { const out = {}; Object.keys(o).forEach(function (k) { out[k] = o[k].split(' ').map(hx); }); return out; }
  const RAMP = hexes({
    home: '3d332f 5b4d43 776655 92806a ab9880 c4b397 d8cab0', sand: '7a4a28 a06a36 c08a48 d6a55c e6bf78 f1d596 fae7b8',
    storm: '4a2c38 713f43 965249 b56a52 cd8662 e0a57c f0c69e', star: '252c44 3b4763 556482 7282a0 92a2bb b6c4d4 e3ecf2',
    warm: '2c5230 457438 5f9143 7fae50 9fc563 bdd87c d9e99c',
  });
  const TINT = hexes({ home: 'b5a88f bfb299 c8bca3', sand: 'e2b974 e9c582 efd092', storm: 'cf8f6b d89c78 e0a985', star: '8f9db4 9ba9be a8b5c7', warm: '93b95f a0c46b aecf79' });
  const BARE = hexes({ warm: 'a98d63 b4986d bea277' }).warm;   // the valley before anything is planted: soil that still lives
  function warmTint(green) {                                   // green 0..4, as the valley itself (m.green)
    const k = [0, 0.2, 0.48, 0.76, 1][green];
    return TINT.warm.map(function (c, i) { return c.map(function (v, j) { return Math.round(BARE[i][j] + (v - BARE[i][j]) * k); }); });
  }
  const ZONES = Object.keys(RAMP);
  const PAPERS = 'b1946a c5a97d d6bd92 e2cca4 ebd9b5'.split(' ').map(hx);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return v / 16; });
  const bay = function (x, y) { return B4[(y & 3) * 4 + (x & 3)]; };
  const INK = '2b1f22';
  const COLORS = {};
  function color(c) { return typeof c === 'string' ? COLORS[c] || (COLORS[c] = hx(c)) : c; }
  function clip(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dice(seed, tag) { return C.makeRng(C.hashSeed(seed, 'map', tag)); }

  function cubic(t) { const a = -0.75, x = Math.abs(t); return x <= 1 ? ((a + 2) * x - (a + 3)) * x * x + 1 : x < 2 ? ((a * x - 5 * a) * x + 8 * a) * x - 4 * a : 0; }
  function taps(size, cell, grid) {
    const at = new Int32Array(size * 4), wt = new Float64Array(size * 4);
    for (let i = 0; i < size; i++) {
      const s = (i + 0.5) / cell - 0.5, i0 = Math.floor(s);
      for (let k = 0; k < 4; k++) { at[i * 4 + k] = clip(i0 - 1 + k, 0, grid - 1); wt[i * 4 + k] = cubic(s - (i0 - 1 + k)); }
    }
    return { at: at, wt: wt };
  }
  function noise(rng, w, h, cell) {
    const gw = Math.floor(w / cell) + 4, gh = Math.floor(h / cell) + 4, g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    const tx = taps(w, cell, gw), ty = taps(h, cell, gh), mid = new Float32Array(gh * w), out = new Float32Array(w * h);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < w; x++) {
        const j = x * 4, r = y * gw;
        mid[y * w + x] = g[r + tx.at[j]] * tx.wt[j] + g[r + tx.at[j + 1]] * tx.wt[j + 1] + g[r + tx.at[j + 2]] * tx.wt[j + 2] + g[r + tx.at[j + 3]] * tx.wt[j + 3];
      }
    }
    for (let y = 0; y < h; y++) {
      const j = y * 4, a = ty.at[j] * w, b = ty.at[j + 1] * w, c = ty.at[j + 2] * w, d = ty.at[j + 3] * w;
      const wa = ty.wt[j], wb = ty.wt[j + 1], wc = ty.wt[j + 2], wd = ty.wt[j + 3];
      for (let x = 0; x < w; x++) out[y * w + x] = mid[a + x] * wa + mid[b + x] * wb + mid[c + x] * wc + mid[d + x] * wd;
    }
    return out;
  }
  function fbm(seed, tag, cell, octaves) {
    const s = new Float32Array(W * PH);
    let a = 1, t = 0;
    for (let i = 0; i < (octaves || 3); i++) {
      const n = noise(dice(seed, tag + i), W, PH, Math.max(1, Math.floor(cell / Math.pow(2, i))));
      for (let p = 0; p < s.length; p++) s[p] += a * n[p];
      t += a; a *= 0.5;
    }
    for (let p = 0; p < s.length; p++) s[p] /= t;
    return s;
  }

  function makePaper(seed) {
    const big = fbm(seed, 'paper', 90), grit = noise(dice(seed, 'grit'), W, PH, 2), rim = fbm(seed, 'rim', 12);
    const out = new Uint8Array(W * PH);                // which of the five paper shades
    const mean = [0, 0, 0];
    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let p = 0.5 + (big[i] - 0.5) * 0.9 + (grit[i] - 0.5) * 0.10;
        const edge = Math.min(x, W - 1 - x, y, PH - y) + (rim[i] - 0.5) * 14;
        p -= clip(1 - edge / 26, 0, 1) * 0.55;
        if (x === 213 || x === 427) p -= 0.16; else if (x === 214 || x === 428) p += 0.12;   // fold lines
        if (y === 146) p -= 0.12; else if (y === 147) p += 0.10;
        out[i] = clip(Math.floor(clip(p, 0, 0.999) * 5 + (bay(x, y) - 0.5) * 0.9), 0, 4);
        const c = PAPERS[out[i]];
        mean[0] += c[0]; mean[1] += c[1]; mean[2] += c[2];
      }
    }
    for (let k = 0; k < 3; k++) mean[k] /= W * PH;
    return { shade: out, mean: mean };
  }

  function makeOwn(m) {
    const nx = fbm(m.seed, 'wx', 44, 2), ny = fbm(m.seed, 'wy', 44, 2), own = new Uint8Array(W * PH);
    const at = m.rows.map(function (ids) { return ids.map(function (id) { return m.order.indexOf(id); }); });
    const cut = m.rows.map(function (ids) {             // the borders between the slots of one column
      const R = ROW_Y[ids.length], out = [];
      for (let r = 1; r < R.length; r++) out.push((R[r - 1] + R[r]) / 2 + 4);
      return out;
    });
    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, wx = x + (nx[i] - 0.5) * 40, wy = y + (ny[i] - 0.5) * 44;
        let c = 0;
        while (c < m.rows.length - 1 && wx >= m.X[c] + 27) c++;
        let r = 0;
        while (r < cut[c].length && wy >= cut[c][r]) r++;
        own[i] = at[c][r];
      }
    }
    return own;
  }

  const TILT = 0.62;
  function grid(w, d, fn) {
    const h = new Float32Array(w * d);
    for (let j = 0; j < d; j++) {
      const v = (j - (d - 1) / 2) / (d / 2);
      for (let i = 0; i < w; i++) h[j * w + i] = fn((i - (w - 1) / 2) / (w / 2), v, j * w + i);
    }
    return h;
  }
  const RELIEF = {
    star: function (rng, w, d, top) {                  // mountains
      const warp = noise(rng, w, d, 6), rag = noise(rng, w, d, 13), k = w / d;
      const spots = [[-0.52, -0.62, 0.74], [0.10, -0.70, 0.92], [0.62, -0.50, 0.66], [-0.22, -0.18, 0.84], [0.40, -0.06, 1.0],
        [-0.66, 0.16, 0.62], [0.02, 0.34, 0.78], [0.70, 0.40, 0.56], [-0.36, 0.60, 0.60], [0.36, 0.70, 0.50]]
        .map(function (s) { return [s[0] + (rng() - 0.5) * 0.14, s[1] + (rng() - 0.5) * 0.10, s[2], rng() * 6.28]; });
      return grid(w, d, function (u, v, i) {
        let h = 0;
        for (const s of spots) {
          const dx = (u - s[0]) * k, dy = v - s[1], an = Math.atan2(dy, dx);
          const q = Math.hypot(dx, dy) * (1 + 0.20 * Math.sin(an * 5 + s[3]) + 0.09 * Math.sin(an * 9 + s[3] * 2)) + (warp[i] - 0.5) * 0.16;
          h = Math.max(h, s[2] * Math.pow(clip(1 - q / (0.62 * (0.7 + 0.4 * s[2])), 0, 1), 1.12));
        }
        const r = Math.sqrt(Math.pow(Math.abs(u), 2.3) + Math.pow(Math.abs(v), 2.3)) + (rag[i] - 0.5) * 0.34;
        return top * Math.max(h - 0.06, 0) * Math.pow(clip((1.02 - r) * 3.2, 0, 1), 0.8);
      });
    },
    storm: function (rng, w, d, top) {                 // flat topped rocks
      const spots = [[-0.45, -0.35, 0.62], [0.34, -0.10, 0.78], [-0.18, 0.46, 0.58]]
        .map(function (s) { return [s[0] + (rng() - 0.5) * 0.16, s[1] + (rng() - 0.5) * 0.16, s[2]]; });
      const a = noise(rng, w, d, 6), b = noise(rng, w, d, 3);
      return grid(w, d, function (u, v, i) {
        let f = 0;
        for (const s of spots) f = Math.max(f, clip(1.25 - Math.hypot((u - s[0]) * w / d, v - s[1]) / (s[2] * 0.62), 0, 1));
        f += (a[i] - 0.5) * 0.26 + (b[i] - 0.5) * 0.10;
        return Math.hypot(u, v) < 1.05 ? top * (0.34 * clip((f - 0.30) / 0.10, 0, 1) + 0.66 * clip((f - 0.62) / 0.06, 0, 1)) : 0;
      });
    },
    sand: function (rng, w, d, top) {                  // dunes
      const phase = rng() * 6, a = noise(rng, w, d, 22), b = noise(rng, w, d, 15);
      return grid(w, d, function (u, v, i) {
        let env = clip((1.12 - Math.sqrt(Math.pow(Math.abs(u), 2.4) + Math.pow(Math.abs(v), 2.4))) * 1.6, 0, 1);
        env = env * env * (3 - 2 * env);
        const t = (v * d / 34 + u * 0.30 + 0.16 * Math.sin(u * 5 + phase) + (a[i] - 0.5) * 0.5 + 50.15) % 1;
        const prof = t < 0.70 ? Math.pow(Math.max(0, Math.sin(t / 0.70 * Math.PI / 2)), 1.5) : Math.max(0, Math.cos((t - 0.70) / 0.30 * Math.PI / 2));
        return top * env * prof * (0.60 + 0.7 * b[i]);
      });
    },
  };
  const LX = -0.62, LY = -0.34, LZ = 0.70, LN = Math.hypot(LX, LY, LZ);
  function shade(h, w, d, i, j) {
    const gx = (h[j * w + Math.min(w - 1, i + 1)] - h[j * w + Math.max(0, i - 1)]) / 2;
    const gy = (h[Math.min(d - 1, j + 1) * w + i] - h[Math.max(0, j - 1) * w + i]) / 2;
    return (-gx * LX - gy * LY + LZ) / LN / Math.sqrt(gx * gx + gy * gy + 1);
  }

  const ART = {};
  function art(name) {
    if (!ART[name]) {
      const p = root.I4PIECES[name], s = atob(p.px), d = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
      ART[name] = { w: p.w, h: p.h, d: d };
    }
    return ART[name];
  }
  const HEIGHT = { home: 0, warm: 0, sand: 1, storm: 2, star: 3 };   // how high each country lies
  const HAZE = [236, 224, 198];

  function painter(m) {
    const paper = makePaper(m.seed), own = makeOwn(m), soft = fbm(m.seed, 'soft', 40);
    const table = noise(dice(m.seed, 'table'), W, H - PH, 3);
    const img = new Uint8ClampedArray(W * H * 4);
    const mask = new Int32Array(W * PH), dist = new Float32Array(W * PH);
    let stamp = 0, S = null;

    function set(x, y, r, g, b) { const p = (y * W + x) * 4; img[p] = r; img[p + 1] = g; img[p + 2] = b; img[p + 3] = 255; }
    function ink(x, y, c, lv, floor, gain) {            // one pixel of ink at strength lv over the paper
      if (lv >= 0.99) { set(x, y, c[0], c[1], c[2]); return; }
      const P = PAPERS[paper.shade[y * W + x]];
      if (lv <= 0.01) {                                  // faded land: only a pale sketch is left
        const k = floor + gain * (c[0] * 0.30 + c[1] * 0.59 + c[2] * 0.11) / 255;
        set(x, y, P[0] * k, P[1] * k, P[2] * k); return;
      }
      set(x, y, P[0] * (1 - lv) + c[0] * lv, P[1] * (1 - lv) + c[1] * lv, P[2] * (1 - lv) + c[2] * lv);
    }
    function px(x, y, c, lv) {
      x |= 0; y |= 0;
      if (x >= 0 && x < W && y >= 0 && y < PH - 2) ink(x, y, color(c), lv, 0.80, 0.22);
    }
    function stroke(xs, ys, n, width, c, keep, dy) {    // a brush along the points, each pixel painted once
      const r = width >> 1, round = width >= 5, list = [];
      stamp++;
      for (let i = 0; i < n; i++) {
        if (keep && !keep(i)) continue;
        const cx = Math.round(xs[i]), cy = Math.round(ys[i] + (dy || 0));
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            if (round && ox * ox + oy * oy > r * r + r * 0.8) continue;
            const x = cx + ox, y = cy + oy;
            if (x < 0 || x >= W || y < 0 || y >= PH) continue;
            if (mask[y * W + x] !== stamp) { mask[y * W + x] = stamp; list.push(y * W + x); }
          }
        }
      }
      for (const p of list) px(p % W, (p / W) | 0, c, 1);
    }

    let queue = [];
    function piece(name, cx, by, lv) { queue.push({ name: name, cx: Math.round(cx), by: Math.round(by), lv: lv }); }
    function tone(x, y, k, far, near) {                  // multiply one painted pixel (cool shadows), then air
      const p = (y * W + x) * 4, cool = k < 1 ? 1 + (1 - k) * 0.25 : 1;
      let r = img[p] * k, g = img[p + 1] * k, b = img[p + 2] * k * cool;
      r += (HAZE[0] - r) * far; g += (HAZE[1] - g) * far; b += (HAZE[2] - b) * far;
      img[p] = r * (1 - near); img[p + 1] = g * (1 - near); img[p + 2] = b * (1 - near * 0.7);
    }
    function depth(look) {
      const hill = fbm(m.seed, 'hill', 34, 3);
      const zone = m.order.map(function (k) { return m.nodes[k].zone; });
      const high = zone.map(function (z) { return HEIGHT[z]; });
      const at = function (x, y) { return high[own[y * W + x]]; };
      for (let y = 0; y < PH; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x, L = look[own[i]], z = high[own[i]], s = 0.4 + 0.6 * L.lv;
          let k = 1;
          const g = hill[i] - hill[Math.max(0, i - 3 * W - 3)];
          const v = Math.round(clip(g * 13 + (bay(x, y) - 0.5) * 0.9, -1, 1));
          k *= v > 0 ? 1 + 0.070 * s : v < 0 ? 1 - 0.085 * s : 1;
          let face = 0, from = -1;
          for (let d = 1; d <= 9 && y - d >= 0; d++) if (at(x, y - d) > z) { face = d; from = own[i - d * W]; break; }
          const tall = face ? 2 + (high[from] - z > 1 ? 3 : 2) : 0;     // 4 or 5 dots of rock
          if (face && face <= tall) {
            const t = look[from].tint[0], crack = (x * 7 + (x >> 3)) % 11 === 0 ? 0.80 : (x * 5) % 9 < 3 ? 1.10 : 1;
            const f = (face === 1 ? 0.78 : face === tall ? 0.46 : 0.62) * crack;
            ink(x, y, [t[0] * f, t[1] * f, t[2] * f * 1.06], look[from].lv, 0.70, 0.25);
            continue;
          }
          if (face && face <= tall + 4) k *= 1 - (face <= tall + 2 ? 0.26 : 0.13) * s;
          for (let d = 1; d <= 6 && x - d >= 0; d++) if (at(x - d, y) > z) { k *= 1 - (d <= 3 ? 0.24 : 0.12) * s; break; }
          if (y > 0 && at(x, y - 1) < z) k *= 1 + 0.20 * s;
          else if (x > 0 && at(x - 1, y) < z) k *= 1 + 0.16 * s;
          if (x < W - 1 && at(x + 1, y) < z) k *= 1 - 0.20 * s;
          if (y < PH - 1 && at(x, y + 1) < z) k *= 1 + 0.16 * s;
          const t = y / (PH - 1), far = Math.max(0, 1 - t * 2) * 0.17, near = Math.max(0, t * 2 - 1) * 0.11;
          tone(x, y, k, far, near);
        }
      }
      const rng = dice(m.seed, 'pebble');                  // small stones: one lit dot, its shadow beside it
      for (let n = 0; n < 420; n++) {
        const x = 2 + Math.floor(rng() * (W - 6)), y = 2 + Math.floor(rng() * (PH - 8)), L = look[own[y * W + x]];
        if (L.lv <= 0.01) continue;
        const wide = rng() < 0.3 ? 2 : 1;
        for (let i = 0; i < wide; i++) { tone(x + i, y, 1.16, 0, 0); tone(x + i + 1, y + 1, 0.74, 0, 0); }
      }
    }
    function flush() {
      queue.sort(function (a, b) { return a.by - b.by; });
      const seen = new Uint8Array(W * PH);
      queue.forEach(function (q) {
        const A = art(q.name), x0 = q.cx - (A.w >> 1), y0 = q.by - A.h, lv = q.lv;
        const solid = function (i, j) { return i >= 0 && i < A.w && j >= 0 && j < A.h && A.d[(j * A.w + i) * 4 + 3] > 127; };
        const long = Math.round(3 + A.h * 0.09);
        seen.fill(0);
        for (let j = Math.floor(A.h * 0.35); j < A.h; j++) {            // the shadow lies to the lower right
          for (let i = 0; i < A.w; i++) {
            if (!solid(i, j)) continue;
            for (let s = 1; s <= long; s++) {
              const dy = Math.min(3, 1 + (s >> 1)), x = x0 + i + s, y = y0 + j + dy;
              if (solid(i + s, j + dy) || x < 0 || x >= W || y < 0 || y >= PH - 2 || seen[y * W + x]) continue;
              seen[y * W + x] = 1;
              tone(x, y, 1 - (s > long - 2 && bay(x, y) > 0.5 ? 0.16 : 0.32) * (0.3 + 0.7 * lv), 0, 0);
            }
          }
        }
        const far = Math.max(0, 1 - q.by / (PH * 0.55)) * 0.13;
        for (let j = 0; j < A.h; j++) {
          for (let i = 0; i < A.w; i++) {
            const x = x0 + i, y = y0 + j, o = (j * A.w + i) * 4;
            if (A.d[o + 3] < 128 || x < 0 || x >= W || y < 0 || y >= PH - 2) continue;
            const at = (y * W + x) * 4, under = [img[at], img[at + 1], img[at + 2]];
            ink(x, y, [A.d[o] + (HAZE[0] - A.d[o]) * far, A.d[o + 1] + (HAZE[1] - A.d[o + 1]) * far, A.d[o + 2] + (HAZE[2] - A.d[o + 2]) * far], lv, 0.80, 0.22);
            const sink = !solid(i, j + 1) ? 0.45 : !solid(i, j + 2) ? 0.20 : 0;   // the foot takes the ground's colour
            for (let c = 0; c < 3; c++) img[at + c] = img[at + c] * (1 - sink) + under[c] * sink;
          }
        }
      });
      queue = [];
    }

    function lands() {
      const ids = m.order, key = ids.map(function (k) { return ZONES.indexOf(m.nodes[k].zone) * 10 + Math.floor(S.level[k] * 8); });
      for (let i = 0; i < W * PH; i++) dist[i] = 99;
      for (let y = 0; y < PH; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x, k = key[own[i]];
          if ((y < PH - 1 && key[own[i + W]] !== k) || (x < W - 1 && key[own[i + 1]] !== k)) dist[i] = 0;
        }
      }
      for (let y = 0; y < PH; y++) {                     // how far each pixel is from a border (two sweeps)
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          let d = dist[i];
          if (x) d = Math.min(d, dist[i - 1] + 1);
          if (y) {
            d = Math.min(d, dist[i - W] + 1);
            if (x) d = Math.min(d, dist[i - W - 1] + 1.4);
            if (x < W - 1) d = Math.min(d, dist[i - W + 1] + 1.4);
          }
          dist[i] = d;
        }
      }
      for (let y = PH - 1; y >= 0; y--) {
        for (let x = W - 1; x >= 0; x--) {
          const i = y * W + x;
          let d = dist[i];
          if (x < W - 1) d = Math.min(d, dist[i + 1] + 1);
          if (y < PH - 1) {
            d = Math.min(d, dist[i + W] + 1);
            if (x) d = Math.min(d, dist[i + W - 1] + 1.4);
            if (x < W - 1) d = Math.min(d, dist[i + W + 1] + 1.4);
          }
          dist[i] = d;
        }
      }
      const look = ids.map(function (k) {
        const lv = S.level[k];
        const zone = m.nodes[k].zone;
        return { lv: lv, tint: zone === 'warm' && m.green !== undefined ? warmTint(m.green) : TINT[zone], a: lv === 0 ? 0.10 : 0.50 + 0.42 * lv };
      });
      for (let y = 0; y < PH; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x, L = look[own[i]], P = PAPERS[paper.shade[i]], d = dist[i];
          const v = 1.5 + (soft[i] - 0.5) * 3.4 - clip(1 - d / 7, 0, 1) * 1.1;   // a darker wet rim, as paint dries on paper
          const t = L.tint[clip(Math.floor(v + (bay(x, y) - 0.5) * 0.8), 0, 2)], a = L.a;
          const e = d < 1.2 ? (L.lv > 0.01 ? 0.70 : 0.90) : 1;
          set(x, y,
            (P[0] * (1 - a) + t[0] * (0.55 + 0.45 * P[0] / paper.mean[0]) * a) * e,
            (P[1] * (1 - a) + t[1] * (0.55 + 0.45 * P[1] / paper.mean[1]) * a) * e,
            (P[2] * (1 - a) + t[2] * (0.55 + 0.45 * P[2] / paper.mean[2]) * a) * e);
        }
      }
      depth(look);
    }

    const TRACKS = {
      sel:  { r: 5, g: 2, tie: 3, gap: 5, thick: 2, side: '8a5a1e', grit: ['ffd36b', 'ffe093', 'f2c052'], wood: 'b57624', lit: 'fffdf0', dark: '94601c', cast: 0.60 },
      can:  { r: 3, g: 2, tie: 3, gap: 5, thick: 2, side: 'a5916f', grit: ['fbeecb', 'fff8e4', 'e8d6b0'], wood: '93684a', lit: 'ffffff', dark: '453f52', cast: 0.62 },
      past: { r: 2, g: 2, tie: 2, gap: 5, thick: 2, side: '5c1a14', grit: ['b93e2d', 'c8452f', 'a53728'], wood: '6b1f17', lit: 'f6a284', dark: '54180f', cast: 0.66 },
      far:  { r: 0, g: 2, tie: 2, gap: 4, thick: 1, side: null,     grit: null,                           wood: '54392c', lit: 'f3e4c2', dark: '3a2a28', cast: 0.74 },
      off:  { r: 0, g: 0, tie: 2, gap: 4, thick: 1, side: null,     grit: null,                           wood: '93805f', lit: null,     dark: null,     cast: 1 },
    };
    function normal(q, i) {
      const a = Math.max(0, i - 4), b = Math.min(q.n - 1, i + 4), dx = q.x[b] - q.x[a], dy = q.y[b] - q.y[a], l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    }
    function band(q, keep, r, dx, dy) {                     // every pixel within r of the path, once
      const list = [];
      stamp++;
      for (let i = 0; i < q.n; i++) {
        if (keep && !keep(i)) continue;
        const cx = Math.round(q.x[i] + dx), cy = Math.round(q.y[i] + dy);
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            if (ox * ox + oy * oy > r * r + r * 0.8) continue;
            const x = cx + ox, y = cy + oy;
            if (x < 0 || x >= W || y < 0 || y >= PH - 2 || mask[y * W + x] === stamp) continue;
            mask[y * W + x] = stamp; list.push(y * W + x);
          }
        }
      }
      return list;
    }
    function cast(list, k) { for (const p of list) tone(p % W, (p / W) | 0, k, 0, 0); }
    function paintAll(list, c) { for (const p of list) px(p % W, (p / W) | 0, c, 1); }
    function across(q, keep, s, fn) {                       // the path moved s dots to the side
      for (let i = 0; i < q.n; i++) {
        if (keep && !keep(i)) continue;
        const n = normal(q, i);
        fn(Math.round(q.x[i] + n[0] * s), Math.round(q.y[i] + n[1] * s), i);
      }
    }
    function rail(e, keep) {
      const q = e.q, md = S.mode(e.a, e.b), T = TRACKS[md];
      if (T.r) {
        cast(band(q, keep, T.r + 1, 2, 3), T.cast);
        paintAll(band(q, keep, T.r + 1, 0, 0), INK);
        paintAll(band(q, keep, T.r, 0, 1), T.side);
        for (const p of band(q, keep, T.r, 0, 0)) {
          const x = p % W, y = (p / W) | 0, h = (x * 7 + y * 13 + ((x * y) % 5)) % 11;
          px(x, y, T.grit[h < 6 ? 0 : h < 8 ? 1 : 2], 1);
        }
      } else if (T.cast < 1) {
        cast(band(q, keep, T.g + 1, 1, 2), T.cast);
        paintAll(band(q, keep, T.g + 1, 0, 0), '6f5a47');     // a thin earth bed, so the fine line holds on any land
        paintAll(band(q, keep, T.g - 1, 0, 0), 'b39a74');
      }
      for (let i = 0; i < q.n; i++) {
        if ((keep && !keep(i)) || (i * 0.5) % T.gap >= T.thick) continue;
        const n = normal(q, i);
        for (let s = -T.tie; s <= T.tie; s += 0.5) px(Math.round(q.x[i] + n[0] * s), Math.round(q.y[i] + n[1] * s), T.wood, 1);
      }
      if (T.g) {
        [-T.g, T.g].forEach(function (s) { across(q, keep, s, function (x, y) { px(x, y + 1, T.dark, 1); }); });
        [-T.g, T.g].forEach(function (s) { across(q, keep, s, function (x, y) { px(x, y, T.lit, 1); }); });
      }
      if (md !== 'sel') return;
      for (let i = 14; i < q.n - 14; i += 36) {          // arrow heads along the chosen way
        if (keep && !keep(i)) continue;
        let dx = q.x[i + 4] - q.x[i - 4], dy = q.y[i + 4] - q.y[i - 4];
        const len = Math.hypot(dx, dy); dx /= len; dy /= len;
        for (let t = -3; t <= 3; t += 0.5) {
          const bx = q.x[i] - dx * Math.abs(t) - dy * t, by = q.y[i] - dy * Math.abs(t) + dx * t;
          px(Math.round(bx + dx * 2), Math.round(by + dy * 2), '8a2f14', 1); px(Math.round(bx + dx), Math.round(by + dy), '8a2f14', 1);
        }
      }
    }

    function relief(kind, rng, cx, cy, w, d, top, lv) {
      const h = RELIEF[kind](rng, w, d, top), R = RAMP[kind];
      let max = 1;
      for (let i = 0; i < h.length; i++) if (h[i] > max) max = h[i];
      const x0 = Math.floor(cx - w / 2), first = new Int32Array(w).fill(1e6), last = new Int32Array(w).fill(-1);
      const low = kind === 'sand' ? 1.1 : 0.7;
      const put = function (x, y, c) { ink(x, y, c, lv, 0.82, 0.20); };
      for (let j = 0; j < d; j++) {
        const gy = cy + (j - d / 2) * TILT;
        for (let i = 0; i < w; i++) {
          const k = j * w + i, x = x0 + i;
          if (h[k] < low || x < 0 || x >= W) continue;
          const s = shade(h, w, d, i, j), f = h[k] / max;
          let v;
          if (kind === 'star') { v = 2.9 + (s - 0.60) * 4.6 + f * 0.5; if (f > 0.60 + 0.10 * Math.sin(i * 1.3)) v += 1.6; }
          else if (kind === 'storm') v = f > 0.92 || (f > 0.30 && f < 0.37) ? 5.1 + (s - 0.7) * 2 : 3.1 + (s - 0.62) * 4;
          else v = clip(4 + (s - 0.72) * 4.6, 2, 6);
          const y0 = Math.round(gy - h[k]), y1 = Math.round(gy) + 1;
          first[i] = Math.min(first[i], y0); last[i] = Math.max(last[i], y1);
          for (let y = Math.max(0, y0); y < Math.min(PH - 2, y1); y++) {
            let q = v;
            if (kind === 'storm' && f > 0.4 && y > y0) q = 2.5 + (s - 0.6) * 2 + ((y + Math.trunc(1.5 * Math.sin(x * 0.35))) % 5 === 0 ? -0.9 : x % 5 === 1 ? 0.4 : 0);
            q += (bay(x, y) - 0.5) * 0.75;
            put(x, y, R[clip(Math.round(q), 0, 6)]);
          }
        }
      }
      if (kind === 'sand') return;
      for (let i = 0; i < w; i++) {
        const x = x0 + i;
        if (last[i] < 0 || x < 0 || x >= W) continue;
        if (first[i] - 1 >= 0 && first[i] - 1 < PH - 2) put(x, first[i] - 1, R[0]);
        if (last[i] >= 0 && last[i] < PH - 2) put(x, last[i], R[1]);
      }
    }

    function midOf(c) { return m.X[c - 1] + Math.trunc((m.X[c] - m.X[c - 1]) * (c - 1 === m.curRow ? 0.58 : 0.57)); }

    function gorge(rng, k, mid, y, HF, lv) {
      const at = m.order.indexOf(k), R = RAMP.storm;
      const span = [];                                   // for each line that has this land: first and last pixel
      let top = -1, bottom = -1;
      for (let j = 0; j < PH; j++) {
        let a = -1, b = -1;
        for (let i = 0; i < W; i++) if (own[j * W + i] === at) { if (a < 0) a = i; b = i; }
        span.push(a < 0 ? null : [a, b]);
        if (a >= 0) { if (top < 0) top = j; bottom = j; }
      }
      if (top < 0) return;
      for (let j = top; j < Math.min(PH - 2, bottom + 1); j++) {
        const c = mid + 5 * Math.sin(j * 0.085 + mid) + 1.6 * Math.sin(j * 0.31);
        const half = HF * Math.min(1, 0.35 + Math.min(j - top, bottom - j) / 22);
        for (let x = Math.trunc(c - half - 5); x < Math.trunc(c + half + 5); x++) {
          if (x < 0 || x >= W || own[j * W + x] !== at) continue;
          const d = x - c;
          let col;
          if (Math.abs(d) <= half - 3) col = d < -half + 6 ? (d < -half + 4.5 ? '2f5a70' : '457c92') : (j + Math.trunc(3 * Math.sin(x * 0.5))) % 6 ? '5f9db0' : 'a9d3d6';
          else if (d < 0) col = d < -half + 1 ? R[1] : R[0];               // the wall in the shade
          else if (d <= half + 1) col = R[2 + ((j + x) % 5 === 0 ? 1 : 0)];
          else if (d <= half + 3) col = R[3];
          else col = R[5];
          if (d < -half) col = d < -half - 2 ? R[5] : R[1];
          px(x, j, col, lv);
        }
      }
      const off = HF + 21, KINDS = ['mesa44', 'steps38', 'pillars30'], turn = (at + Math.floor(rng() * 3)) % 3;
      [[-1, -26, 38, 36, 15], [1, -22, 34, 32, 13], [-1, 26, 34, 32, 13], [1, 30, 40, 38, 16]].forEach(function (b, nth) {
        const sd = b[0], dy = b[1], d = b[3];
        let lo = -1, hi = W;
        for (let j = Math.max(0, y + dy - Math.floor(d / 3)); j < Math.min(PH, y + dy + Math.floor(d / 3)); j++) {
          if (!span[j]) continue;
          lo = Math.max(lo, span[j][0]); hi = Math.min(hi, span[j][1]);
        }
        if (lo < 0) return;
        const a0 = sd < 0 ? lo + 1 : mid + HF + 1, a1 = sd < 0 ? mid - HF - 1 : hi - 1, w = Math.trunc(Math.min(b[2], a1 - a0 + 5));
        if (w < 16) return;
        let name = KINDS[(turn + [0, 1, 2, 1][nth]) % 3];
        if (art(name).w > a1 - a0 + 10) name = 'pillars30';
        const pw = art(name).w, cx = Math.min(Math.max(mid + sd * off, a0 + pw / 2 - 2), a1 - pw / 2 + 2);
        piece(name, cx, y + dy + Math.floor(d * 0.31) + 2, lv);
      });
    }

    function features(k) {
      const n = m.nodes[k];
      if (!n.row) return;
      const lv = S.level[k], mid = midOf(n.row), wide = n.row - 1 === m.curRow, rng = dice(m.seed, 'land' + k);
      if (n.zone === 'star') {                            // neighbours in a row do not share one arrangement
        const side = n.row % 2 ? -1 : 1;
        piece(wide ? 'range96' : 'range70', mid - side * 2, n.y + (wide ? 18 : 13), lv);
        piece(wide ? 'peaks52' : 'peaks38', mid + side * (wide ? 20 : 14), n.y + (wide ? 40 : 31), lv);
        if (side > 0) piece('peaks38', mid - (wide ? 30 : 22), n.y - (wide ? 18 : 16), lv);
      }
      else if (n.zone === 'storm') gorge(rng, k, mid, n.y, wide ? 9 : 7, lv);
      else if (n.zone === 'sand') {
        const big = wide ? 'duneL96' : 'duneL68', two = wide ? 'duneS60' : 'duneS46', turn = (n.row + (n.y > 150 ? 1 : 0)) % 3;
        const set = turn === 0 ? [[big, 0, -9], [two, 8, 46]]
          : turn === 1 ? [[two, -14, -9], ['duneS30', 22, 4], [big, 3, 50]]
          : [[big, 7, -15], ['duneS30', -20, 36], [two, 12, 52]];
        set.forEach(function (p) { piece(p[0], mid + p[1], n.y + p[2], lv); });
      }
    }

    function ruins(cx, by, rng) {
      const R = RAMP.home, rand = function (a, b) { return a + Math.floor(rng() * (b - a)); };
      [[-19, 9, 15, -3], [-8, 10, 25, -4], [4, 8, 13, -2], [13, 11, 20, -3], [-14, 9, 8, 1], [7, 9, 7, 2]].forEach(function (b) {
        const ox = b[0], w = b[1], h = b[2], dy = b[3], cut = [];
        for (let i = 0; i < w; i++) cut.push(rand(0, 5));
        for (let i = 0; i < w + 3; i++) {
          const hh = h - cut[Math.min(i, w - 1)] - (i < w ? 0 : (i - w) >> 1);
          for (let j = 0; j < hh; j++) {
            let v = 1.2;
            if (i < w) {
              v = i < w * 0.6 ? 4.3 : 3.6;
              if (i % 3 === 1 && (j % 5 === 2 || j % 5 === 3) && j < hh - 2) v = 0.4;
              else if (j % 5 === 0) v -= 0.8;
              if (i === 0) v = 5.2;
            }
            px(cx + ox + i, by + dy - j, R[clip(Math.round(v), 0, 6)], 0.85);
          }
          px(cx + ox + i, by + dy - hh, '3d332f', 0.85);
        }
        for (let i = -1; i < w + 4; i++) px(cx + ox + i, by + dy + 1, R[1], 0.85);
      });
      for (let i = 0; i < 12; i++) px(cx + rand(-26, 26), by + rand(2, 6), R[rand(1, 3)], 0.85);
    }
    function dead(cx, by) {
      [[0, 0, 0, -8], [0, -4, -4, -8], [0, -5, 4, -10], [-3, -7, -3, -10], [3, -9, 6, -9]].forEach(function (l) {
        const n = Math.max(Math.abs(l[2] - l[0]), Math.abs(l[3] - l[1]));
        for (let i = 0; i <= n; i++) px(cx + Math.round(l[0] + (l[2] - l[0]) * i / n), by + Math.round(l[1] + (l[3] - l[1]) * i / n), '4a3c36', 0.85);
      });
      for (let i = -3; i < 5; i++) px(cx + i, by + 1, '92806a', 0.85);
    }
    function bloom(cx, by, q) {   // one spot of the flower field: low leaves with a few heads
      const C4 = ['d0573a', 'f2be48', 'f6e7c1', 'be82ce'];
      for (let i = -q; i <= q; i++) { px(cx + i, by + 1, '457438', 1); if ((cx + i) % 2 === 0) px(cx + i, by, '6a9c48', 1); }
      for (let k = 0; k < q - 1; k++) {
        const x = cx - q + 1 + ((k * 5 + cx) % (2 * q - 1)), y = by - 2 - ((k * 3 + by) % 4), c = C4[(cx + by + k) % 4];
        px(x, y + 1, '457438', 1); px(x, y - 1, c, 1); px(x - 1, y, c, 1); px(x + 1, y, c, 1); px(x, y, 'ffe896', 1);
      }
    }
    function clump(cx, cy, rx, ry, c) {   // a patch of the flower field: a low leaf mound, lit from the upper left, one colour of heads
      const HEAD = [['ff7a52', 'b23c2c'], ['ffdc52', 'c8861f'], ['fff6dc', 'bfa878'], ['d69aee', '87509c']];
      for (let j = -ry - 1; j <= ry + 2; j++) {
        for (let i = -rx - 1; i <= rx + 2; i++) {
          const wob = (bay(cx + i, cy + j) - 0.5) * 0.45;
          const d = Math.hypot(i / rx, j / ry) + wob, under = Math.hypot((i - 2) / rx, (j - 2) / ry) + wob;
          if (d < 1) { const side = i / rx + j / ry; px(cx + i, cy + j, side < -0.45 ? '8fbf58' : side < 0.45 ? '6d9e47' : '4f7f3a', 1); }
          else if (under < 1) px(cx + i, cy + j, '4a6e38', 0.55);
        }
      }
      for (let gy = -ry + 1, n = 0; gy <= ry - 1; gy += 2, n++) {
        for (let gx = -rx + 1 + ((n * 2 + cx) % 3), k = 0; gx <= rx - 1; gx += 4, k++) {
          if (Math.hypot(gx / rx, gy / ry) > 0.92) continue;
          const x = cx + gx + ((cx + n + k) % 2), y = cy + gy - 1;
          const pick = (cx * 3 + cy + n * 5 + k * 7) % 9 === 0 ? (c + 2) % 4 : c, H = HEAD[pick];
          px(x, y - 1, H[0], 1); px(x - 1, y, H[0], 1); px(x, y, 'fff0a0', 1); px(x + 1, y, H[1], 1);
          px(x, y + 1, H[1], 1); px(x + 1, y + 1, '35592b', 0.8);
        }
      }
    }
    function house(cx, by) {
      const A = ['...cc......', '..rrrrrr...', '.rrrrrrrs..', 'rrrrrrrsss.', '.wwwwwwtts.', '.wwyywwttt.', '.wwyywwtdt.', '.wwwwwwtdt.', 'gggggggggggg'];
      const P = { c: '5b3d34', r: 'd0573a', s: '93382f', w: 'f6e7c1', t: 'cdb083', y: '5f8fa0', d: '5a3c2e', g: '457438' };
      A.forEach(function (l, j) { for (let i = 0; i < l.length; i++) if (P[l[i]]) px(cx - 5 + i, by - 8 + j, P[l[i]], 1); });
    }
    function earth(cx, by, q) {   // a turned patch of soil with a sprout or two, where no tree stands yet
      for (let y = -2; y <= 1; y++) for (let x = -6; x <= 6; x++) if (Math.hypot(x / 6, y / 2) + (bay(cx + x, by + y) - 0.5) * 0.5 < 1) px(cx + x, by + y, y % 2 ? '92806a' : '7a6854', 0.85);
      if (q * 7 % 1 < 0.55) { px(cx - 2, by - 2, '457438', 1); px(cx + 3, by - 1, '6a9c48', 1); }
    }
    function scenery() {
      const x1 = m.X[1], rng = dice(m.seed, 'ruins');
      piece('cityA56', Math.trunc(35 + (x1 - 35) * 0.55) + 2, 84, 0.92);
      piece('cityB62', Math.trunc(35 + (x1 - 35) * 0.42) + 8, 260, 0.92);
      [[14, 100, 'tree21'], [24, 216, 'snag38'], [x1 > 120 ? 66 : 38, 280, 'tree21'], [13, 262, 'tree16'], [x1 - 4, 278, 'snag28']]
        .forEach(function (p) { piece(p[2], p[0], p[1], 0.92); });
      const gx = m.X[m.X.length - 1], at = m.order.indexOf(m.goal), t = dice(m.seed, 'wood');
      const green = m.green === undefined ? 4 : m.green, grown = [0.06, 0.24, 0.52, 0.8, 1][green], u = dice(m.seed, 'regrow');
      const into = m.edges.filter(function (e) { return e.b === m.goal; });
      const spots = [];
      for (let gy = 46, row = 0; gy < 286; gy += 13, row++) {
        for (let tx = gx - 56 + (row % 2) * 8; tx < gx + 42; tx += 17) {
          const x = tx + Math.floor(t() * 7) - 3, y = gy + Math.floor(t() * 5) - 2;
          if (y > 283 || x < 0 || x >= W || y < 0 || own[y * W + x] !== at || own[y * W + Math.max(0, x - 8)] !== at) continue;
          if (!(y < 104 || y > 208 || x > gx + 26)) continue;
          if (into.some(function (e) { for (let i = 0; i < e.q.n; i += 2) if (Math.hypot(e.q.x[i] - x, (e.q.y[i] - (y - 2)) * 1.3) < 14) return true; return false; })) continue;
          spots.push({ x: x, y: y, q: u(), c: Math.floor(u() * 4) });
        }
      }
      const open = spots.slice().sort(function (a, b) { return a.q - b.q; }).slice(0, Math.max(3, Math.round(spots.length * grown)));
      const rank = {};
      open.forEach(function (s, i) { rank[s.x + ',' + s.y] = i; });
      spots.forEach(function (s) {
        const i = rank[s.x + ',' + s.y];
        if (i === undefined) return;
        const age = Math.min(1, (open.length - i) / (spots.length * 0.3) + grown * 0.35);
        clump(s.x, s.y, Math.round(5 + 4 * age), Math.round(3 + 2 * age), s.c);
      });
      const lvg = S.level[m.goal];
      [[30, 60, 'grovelet36', 'tree21', 0.50], [-44, 62, 'grovelet36', 'snag38', 0.15],
       [34, 196, 'grovelet36', 'tree16', 0.75], [30, 284, 'forest56', 'snag38', 0.35]]
        .forEach(function (p) { piece(p[4] < grown ? p[2] : p[3], gx + p[0], p[1], lvg); });
      piece('hamlet56', gx - 6, 238, lvg);
      piece('house22', gx + 18, 112, lvg);
    }

    function mouth(x, y, g) {                              // a stone arch with a dark way in, lit from the upper left
      const inArch = function (i, j, r) { return j <= 4 && Math.hypot(i, Math.min(0, j) * 1.05) <= r; };
      for (let j = -g - 2; j <= 7; j++) {
        for (let i = -g - 2; i <= g + 7; i++) {
          if (inArch(i - 3, j - 2, g + 0.6) && !inArch(i, j, g + 0.6)) tone(clip(x + i, 0, W - 1), clip(y + j, 0, PH - 1), 0.60, 0, 0);
        }
      }
      for (let j = -g - 1; j <= 4; j++) {                   // the depth of the block: its right flank
        for (let i = -g; i <= g + 3; i++) if (inArch(i - 2, j, g + 0.6)) px(x + i, y + j, inArch(i - 3, j, g + 0.6) ? '6d6459' : INK, 1);
      }
      for (let j = -g - 1; j <= 4; j++) {
        for (let i = -g - 1; i <= g + 1; i++) {
          const up = Math.min(0, j) * 1.05, d = Math.hypot(i, up);
          if (d > g + 0.6) continue;
          const inner = g - 2.6;
          if (d > g - 0.4 || j === 4) { px(x + i, y + j, INK, 1); continue; }
          if (d > inner) {                                   // voussoirs on the arch, courses on the legs
            const step = Math.PI / 7, a = Math.atan2(-up, i) / step;
            const joint = j < 1 ? Math.abs(a - Math.round(a)) * step * d < 0.55 && a > 0.4 && a < 6.6 : j === 1;
            px(x + i, y + j, joint ? '6d6459' : i + j * 0.7 < -g * 0.45 ? 'efe5cd' : i < g * 0.35 ? 'c4b8a2' : '9b9081', 1);
          } else if (d > inner - 1.1) px(x + i, y + j, INK, 1);
          else px(x + i, y + j, j > 1 ? '2c2229' : j > -1 ? '1a121a' : '0c080f', 1);
        }
      }
      for (let j = 1; j <= 3; j++) { px(x - 2, y + j, '7d7788', 1); px(x + 2, y + j, '7d7788', 1); }   // rails going in
      for (let i = -1; i <= 1; i++) { px(x + i, y - g - 1, 'fff6dc', 1); px(x + i, y - g, 'efe5cd', 1); px(x + i, y - g + 1, 'c4b8a2', 1); }
      px(x - 2, y - g, INK, 1); px(x + 2, y - g, INK, 1);
    }
    function deck(e, mid, hw, w) {                          // what holds the track over the gorge: shadow, piers, the side of the deck
      const q = e.q, span = function (i) { return Math.abs(q.x[i] - mid) < hw + 2; };
      stamp++;
      for (let i = 0; i < q.n; i++) {
        if (!span(i)) continue;
        for (let oy = -w; oy <= w; oy++) {
          const x = Math.round(q.x[i]) + 5, y = Math.round(q.y[i]) + oy + 9;
          if (x < 0 || x >= W || y < 0 || y >= PH - 2 || mask[y * W + x] === stamp) continue;
          mask[y * W + x] = stamp; tone(x, y, 0.58, 0, 0);
        }
      }
      let last = -99;
      for (let i = 0; i < q.n; i++) {
        const x = Math.round(q.x[i]), y = Math.round(q.y[i]);
        if (Math.abs(x - mid) >= hw - 2 || x - last < 8) continue;
        last = x;
        for (let j = w + 3; j < w + 13; j++) {
          px(x - 2, y + j, INK, 1); px(x - 1, y + j, 'b3805a', 1); px(x, y + j, '855540', 1); px(x + 1, y + j, '4d3025', 1); px(x + 2, y + j, INK, 1);
        }
        for (let k = 0; k < 6; k++) { px(x + 3 + k, y + w + 5 + k, '3f2a22', 1); px(x + 3 + k, y + w + 11 - k, '5a3a2c', 1); }   // cross braces
        for (let k = -3; k <= 3; k++) px(x + k, y + w + 13 - (Math.abs(k) > 1 ? 1 : 0), Math.abs(k) > 1 ? 'a9d3d6' : INK, 1);       // foam at the foot
      }
      for (let i = 0; i < q.n; i++) {
        if (!span(i)) continue;
        const x = Math.round(q.x[i]), y = Math.round(q.y[i]);
        px(x, y - w - 2, INK, 1); px(x, y - w - 1, 'f4d3a8', 1); px(x, y - w, 'c99164', 1);
        px(x, y + w - 1, 'c99164', 1); px(x, y + w, 'e8bc8c', 1); px(x, y + w + 1, '9a6444', 1); px(x, y + w + 2, x % 4 ? '7a4c34' : '4d3025', 1);
        px(x, y + w + 3, '4d3025', 1); px(x, y + w + 4, INK, 1);
      }
    }
    function posts(e, mid, hw, w) {                         // the railing on the far edge
      const q = e.q;
      let last = -99;
      for (let i = 0; i < q.n; i++) {
        const x = Math.round(q.x[i]), y = Math.round(q.y[i]);
        if (Math.abs(x - mid) >= hw + 1) continue;
        px(x, y - w - 4, '8a5c42', 1);
        if (x - last < 7) continue;
        last = x;
        for (let j = 2; j <= 4; j++) { px(x, y - w - j, 'f4d3a8', 1); px(x + 1, y - w - j, INK, 1); }
      }
    }
    function over(e) {
      const n = m.nodes[e.b], md = S.mode(e.a, e.b), q = e.q, wide = e.a === m.cur;
      if (n.zone === 'star') {
        const mid = midOf(n.row), hw = wide ? 37 : 26;
        let i0 = 0, i1 = 0;
        for (let i = 1; i < q.n; i++) {
          if (Math.abs(q.x[i] - (mid - hw)) < Math.abs(q.x[i0] - (mid - hw))) i0 = i;
          if (Math.abs(q.x[i] - (mid + hw)) < Math.abs(q.x[i1] - (mid + hw))) i1 = i;
        }
        const g = md === 'sel' || md === 'can' ? 9 : 7;
        const HALF = { tank: 16, market: 24, mine: 29, signal: 21, green: 23, vault: 22, valley: 27 };
        const hidden = function (i) {
          return [m.nodes[e.a], m.nodes[e.b]].some(function (s) {
            const h = HALF[s.station] || 24;
            return q.x[i] + g > s.x - h && q.x[i] - g < s.x + h && q.y[i] + 6 > s.y - 34 && q.y[i] - g - 2 < s.y + 9;
          });
        };
        let k0 = i0, k1 = i1;
        while (k0 < i0 + 20 && k0 < q.n - 1 && hidden(k0)) k0++;
        while (k1 > i1 - 20 && k1 > 0 && hidden(k1)) k1--;
        if (k1 - k0 >= 44) { i0 = k0; i1 = k1; }
        rail(e, function (i) { return i <= i0 || i >= i1; });
        const look = { sel: ['ffd36b', 5, 14, 8], can: ['fbeecb', 3, 13, 6], far: ['f0dfba', 1, 8, 4], past: ['d9694c', 3, 10, 6] }[md];
        const dash = function (i) { return i >= i0 + 16 && i < i1 - 15 && (i * 0.5) % look[2] < look[3]; };
        cast(band(q, dash, (look[1] >> 1) + 1, 2, 3), 0.70);
        stroke(q.x, q.y, q.n, look[1] + 2, INK, dash);
        stroke(q.x, q.y, q.n, look[1], look[0], dash);
        [i0, i1].forEach(function (i) { mouth(Math.trunc(q.x[i]), Math.trunc(q.y[i]), g); });
        return;
      }
      if (n.zone !== 'storm') { rail(e); return; }
      const mid = midOf(n.row), hw = wide ? 15 : 12, w = TRACKS[md].r ? TRACKS[md].r + 1 : TRACKS[md].g + 1;
      deck(e, mid, hw, w);
      rail(e);
      posts(e, mid, hw, w);
    }

    function sheet() {
      const fill = function (x0, y0, x1, y1, c) { const v = color(c); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, v[0], v[1], v[2]); };
      const back = color('241a1b');
      for (let y = PH; y < H; y++) {
        for (let x = 0; x < W; x++) { const g = (table[(y - PH) * W + x] - 0.5) * 10; set(x, y, back[0] + g, back[1] + g, back[2] + g); }
      }
      fill(0, PH - 2, W, PH - 1, '5a4334'); fill(0, PH - 1, W, PH, '150f10');
      fill(0, 0, W, 1, '5a4334'); fill(0, 0, 1, PH - 2, '5a4334'); fill(W - 1, 0, W, PH - 2, '5a4334');
    }

    function paint(sel) {
      S = states(m, sel || null);
      lands();
      m.edges.forEach(function (e) { if (S.mode(e.a, e.b) === 'off') rail(e); });
      m.order.slice().sort(function (a, b) { return m.nodes[a].y - m.nodes[b].y; }).forEach(features);
      scenery();
      flush();
      const rank = { far: 0, past: 1, can: 2, sel: 3 };
      m.edges.filter(function (e) { return S.mode(e.a, e.b) !== 'off'; })
        .sort(function (a, b) { return rank[S.mode(a.a, a.b)] - rank[S.mode(b.a, b.b)]; }).forEach(over);
      sheet();
      return img;
    }
    return { paint: paint };
  }

  const api = { W: W, H: H, PH: PH, ICON: ICON, model: model, key: key, states: states, layout: layout, overlaps: overlaps, painter: painter, pathHit: pathHit, textW: textW, rowOf: rowOf };
  if (node) module.exports = api; else root.I4ROUTEMAP = api;
})(typeof window !== 'undefined' ? window : globalThis);
