(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.I4DATA;
  const KIT = (typeof module !== 'undefined' && module.exports) ? require('./kit.js') : root.I4KIT;   // 끼어드는 자리 (kit.js)
  if (typeof module !== 'undefined' && module.exports) { require('./kit-hordea.js'); require('./kit-puncta.js'); require('./kit-ignea.js'); require('./kit-natans.js'); require('./kit-aparine.js'); require('./passives.js'); require('./gear-new.js'); }

  function hashSeed() {
    let h = 2166136261 >>> 0;
    for (let a = 0; a < arguments.length; a++) {
      const s = String(arguments[a]);
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      h ^= 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
    }
    return h >>> 0;
  }
  function makeRng(seed) {
    let a = seed >>> 0;
    const f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = function (lo, hi) { return lo + (hi - lo) * f(); };
    return f;
  }
  function newSeed() { return ((Math.random() * 0x7fffffff) ^ (Date.now() & 0x7fffffff)) >>> 0; }
  function weightedPick(rng, entries) {
    let total = 0;
    for (const e of entries) total += e[1];
    let r = rng() * total;
    for (const e of entries) { r -= e[1]; if (r < 0) return e[0]; }
    return entries[entries.length - 1][0];
  }
  function shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function round3(x) { return Math.round(x * 1000) / 1000; }
  function round6(x) { return Math.round(x * 1e6) / 1e6; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function gearAimRad(px, py, tx, ty, minDeg, maxDeg) { return clamp(Math.atan2(ty - py, tx - px) * 180 / Math.PI, minDeg, maxDeg) * Math.PI / 180; }
  function fitView(dw, dh, W, H, minK, maxK) {
    let g = W, r = H; while (r) { const t = g % r; g = r; r = t; }
    const ux = W / g, uy = H / g, n = Math.max(1, Math.floor(Math.min(dw / ux, dh / uy) + 1e-6));
    const w = n * ux, h = n * uy, s = w / W;
    const k = s === Math.floor(s) && s <= maxK ? s : Math.min(maxK, Math.max(minK, Math.ceil(s)));
    return { x: Math.floor((dw - w) / 2), y: Math.floor((dh - h) / 2), w: w, h: h, s: s, k: k };
  }
  function battleFit(dw, dh, W, H, maxCrop) {
    if (!(dw * H > dh * W)) return null;
    let s = dw / W, top = H - dh / s;
    if (top > maxCrop) { s = dh / (H - maxCrop); top = maxCrop; }
    const w = s * W, h = s * H;
    return { x: Math.floor((dw - w) / 2), y: Math.floor(dh - h), w: w, h: h, s: s, top: top };
  }
  function faceCrop(iw, ih, face, S) {
    const cx = face ? face[0] + face[2] / 2 : iw / 2, cy = face ? face[1] + face[3] / 2 : 0;
    return { x: Math.max(0, Math.min(iw - S, Math.round(cx - S / 2))), y: Math.max(0, Math.min(ih - S, Math.round(cy - S * 0.56))) };
  }
  function turnToward(cur, tar, degPerSec, dt) { const st = degPerSec * Math.PI / 180 * dt, d = tar - cur; return Math.abs(d) <= st ? tar : cur + Math.sign(d) * st; }
  function poseFrame(acts, name, t, fps, loop) {
    const a = acts[name]; if (!a) return 0;
    const n = a[1], k = Math.max(0, Math.floor(t * fps));
    return a[0] + (loop ? k % n : Math.min(k, n - 1));
  }
  function magScale(gun, w, h) { const cap = D.ART.v761.magCap[gun]; return cap ? Math.min(1, cap / Math.max(1, w, h)) : 1; }
  function armTip(arm, sx, sy, ang, rec, big, AR) {
    const k = (big || 1) * rec, x0 = sx - Math.cos(ang) * AR.px * k, y0 = sy - Math.sin(ang) * AR.px * k, a = ang - AR.deg * Math.PI / 180 * k;
    const vx = arm.mx - arm.px, vy = arm.my - arm.py, co = Math.cos(a), si = Math.sin(a);
    return { x: x0 + vx * co - vy * si, y: y0 + vx * si + vy * co, a: a };
  }
  function pointCovered(x, y, boxes) { for (const r of boxes) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true; return false; }
  function clampDay(day) { return clamp(Math.floor(day) || 1, 1, D.DAYS_TOTAL); }
  function segCount() { return Math.ceil(D.DAYS_TOTAL / D.SEG_DAYS); }
  function segOf(day) { return Math.ceil(clampDay(day) / D.SEG_DAYS); }
  function segDays(seg) {
    const out = [];
    for (let d = (seg - 1) * D.SEG_DAYS + 1; d <= Math.min(D.DAYS_TOTAL, seg * D.SEG_DAYS); d++) out.push(d);
    return out;
  }
  function dayKind(day, boxes) {
    day = clampDay(day);
    if (D.BOSS_DAYS[day]) return 'boss';
    if (D.ELITE_DAYS.indexOf(day) >= 0 || (boxMul(boxes).eliteDays || []).indexOf(day) >= 0) return 'elite';
    return 'normal';
  }
  function isNightAfter(day) { return day % D.SEG_DAYS === 0 && day < D.DAYS_TOTAL; }
  function nextKeyDay(day) {
    for (let d = Math.floor(day) + 1; d <= D.DAYS_TOTAL; d++) if (dayKind(d) !== 'normal') return d;
    return D.DAYS_TOTAL;
  }

  let mapMemo = { key: null, rows: null };
  function linksFor(a, b, rng) {   // for every node of a row the positions it reaches in the next one (neighbours, one crossing at most)
    if (b === 1) return Array.from({ length: a }, function () { return [0]; });
    if (a === 1) return [[0, 1]];
    if (a === 2) return [[0, 1], [1, 2]];
    return [[0, 1], rng() < 0.5 ? [0, 1] : [1, 2], [1, 2]];
  }
  function stationPicks(pool, n, from) {
    const out = [];
    (function add(pick) {
      if (pick.length === n) { out.push(pick); return; }
      for (const s of pool) if (pick.indexOf(s) < 0 && from[pick.length].indexOf(s) < 0) add(pick.concat([s]));
    })([]);
    return out;
  }
  function fixedZone(seg) {
    for (const day in D.BOSS_DAYS) {
      const def = D.BOSSES[D.BOSS_DAYS[day]];
      if (def.zone && segOf(+day) === seg) return def.zone;
    }
    return null;
  }
  function buildMap(seed, pool) {
    const width = D.ROUTE.width;
    const last = width.length - 1;
    const rows = width.map(function (w, r) {
      const fixed = fixedZone(r);
      const zones = fixed ? new Array(w).fill(fixed) : (r > 1 && r < last) ? shuffle(makeRng(hashSeed(seed, 'mapZone', r)), D.ZONE_POOL.slice()) : null;
      const out = [];
      for (let p = 0; p < w; p++) {
        out.push({ id: r + '-' + p, row: r, pos: p, day: r * D.SEG_DAYS, station: null,
                   zone: r === 0 ? null : zones ? zones[p] : r === 1 ? 'home' : 'warm', next: [] });
      }
      return out;
    });
    for (let r = 0; r < last; r++) {
      const links = linksFor(width[r], width[r + 1], makeRng(hashSeed(seed, 'mapLink', r)));
      rows[r].forEach(function (n, p) { n.next = links[p].map(function (q) { return rows[r + 1][q].id; }); });
    }
    for (let r = 1; r < last; r++) {
      const from = rows[r].map(function (n) {
        return rows[r - 1].filter(function (m) { return m.next.indexOf(n.id) >= 0; }).map(function (m) { return m.station; });
      });
      const picks = stationPicks(pool, width[r], from);
      const pick = picks[Math.floor(makeRng(hashSeed(seed, 'mapStation', r))() * picks.length)];
      rows[r].forEach(function (n, p) { n.station = pick[p]; });
    }
    return rows;
  }
  function mapRows(state) {
    const pool = stationPool(state);
    const key = state.seed + '|' + pool.join(',');
    if (mapMemo.key !== key) mapMemo = { key: key, rows: buildMap(state.seed, pool) };
    return mapMemo.rows;
  }
  let boundRun = null;
  function bindRun(state) { boundRun = state; return state; }
  function runOf(x) {
    if (x && typeof x === 'object') return x;
    return boundRun && boundRun.seed === x ? boundRun : { seed: x };
  }
  function nextNodes(rows, node) {
    return node.row + 1 < rows.length ? node.next.map(function (id) { return rows[node.row + 1].filter(function (m) { return m.id === id; })[0]; }) : [];
  }
  function inZone(list, zone) { return list.filter(function (m) { return m.zone === zone; })[0]; }
  function pathNode(state, row) {
    const rows = mapRows(state);
    let node = rows[0][0];
    for (let r = 1; r <= row && r < rows.length; r++) {
      const zone = state.zones ? state.zones[r - 1] : null;
      const picked = state.trail ? rows[r].filter(function (m) { return m.id === state.trail[r - 1]; })[0] : null;
      const next = nextNodes(rows, node);
      node = (picked && (!zone || picked.zone === zone)) ? picked : (zone && (inZone(next, zone) || inZone(rows[r], zone))) || picked || next[0];
    }
    return node;
  }
  function trailOf(state) {
    if (!Array.isArray(state.trail) || state.trail.length !== segCount()) state.trail = new Array(segCount()).fill(null);
    return state.trail;
  }
  function settleRoute(state, seg) {
    if (!state.zones) return;
    const trail = trailOf(state);
    for (let r = 1; r <= seg; r++) {
      const node = pathNode(state, r);
      if (!state.zones[r - 1]) state.zones[r - 1] = node.zone;
      if (!trail[r - 1]) trail[r - 1] = node.id;
    }
  }
  function setStop(state, node) {
    settleRoute(state, node.row - 1);
    const trail = trailOf(state);
    trail[node.row - 1] = node.id;
    state.zones[node.row - 1] = node.zone;
    const rows = mapRows(state);
    let from = node;
    for (let r = node.row + 1; r <= segCount(); r++) {
      const kept = from ? inZone(nextNodes(rows, from).filter(function (m) { return m.id === trail[r - 1]; }), rows[r].length > 1 ? state.zones[r - 1] : 'warm') : null;
      if (!kept && trail[r - 1]) { trail[r - 1] = null; if (r < segCount()) state.zones[r - 1] = null; }
      from = kept || null;
    }
  }
  function stopRow(state) {
    if (state.record && state.record.arrived) return segCount();
    return state.night ? state.night.seg - 1 : segOf(state.day) - 1;
  }
  function pickRow(state) { return state.night ? state.night.seg : (state.day === 1 ? 1 : 0); }
  function viewNode(state, node) {
    const out = Object.assign({}, node, { next: node.next.slice() });
    const forced = node.station && state.stationOver ? state.stationOver[node.row] : null;
    if (forced && (node.row > stopRow(state) || pathNode(state, node.row).id === node.id)) out.station = forced;
    return out;
  }
  function routeMap(state) {
    return { rows: mapRows(state).map(function (row) { return row.map(function (n) { return viewNode(state, n); }); }) };
  }
  function routeAt(state) { return viewNode(state, pathNode(state, stopRow(state))); }
  function routeNext(state) {
    return nextNodes(mapRows(state), pathNode(state, stopRow(state))).map(function (n) { return viewNode(state, n); });
  }
  function routeOpen(state, nodeId) {
    const rows = mapRows(state);
    const row = stopRow(state);
    const moving = !pickRow(state);
    let front = [pathNode(state, moving ? row + 1 : row)];
    let r = front[0].row;
    if (moving && r > row && front[0].id === nodeId) return true;
    while (r < rows.length - 1) {
      const ids = {};
      front.forEach(function (n) { nextNodes(rows, n).forEach(function (m) { ids[m.id] = m; }); });
      if (ids[nodeId]) return true;
      front = Object.keys(ids).map(function (id) { return ids[id]; });
      r += 1;
    }
    return false;
  }
  function routePick(state, nodeId) {
    const row = pickRow(state);
    if (!row || (state.record && state.record.arrived)) return { ok: false, reason: 'moving' };
    const node = nextNodes(mapRows(state), pathNode(state, row - 1)).filter(function (m) { return m.id === nodeId; })[0];
    if (!node) return { ok: false, reason: 'badArg' };
    setStop(state, node);
    if (state.night) state.night.route = node.zone;
    bindRun(state);
    return { ok: true, node: node.id, zone: node.zone, station: stationForZone(state, row, node.zone) };
  }

  function routeCandidates(run, seg) {
    if (seg <= 1) return ['home'];
    if (seg >= segCount()) return ['warm'];
    const state = runOf(run);
    return nextNodes(mapRows(state), pathNode(state, seg - 1)).map(function (n) { return n.zone; });
  }
  function zoneOf(state, day) {
    const seg = segOf(day);
    const fixed = fixedZone(seg);
    if (fixed) return fixed;   // also for a save that had picked another way there before
    const z = state && state.zones ? state.zones[seg - 1] : null;
    return (z && D.ZONES[z]) ? z : routeCandidates(state || 0, seg)[0];
  }
  function chooseRoute(state, seg, zone) {
    if (routeCandidates(state, seg).indexOf(zone) < 0) return { ok: false, reason: 'badArg' };
    bindRun(state);
    if (seg <= 1 || seg >= segCount()) state.zones[seg - 1] = zone;
    else setStop(state, inZone(nextNodes(mapRows(state), pathNode(state, seg - 1)), zone));
    return { ok: true, zone: zone };
  }
  function windDir(seed, seg) { return (hashSeed(seed, 'wind', seg) & 1) ? 1 : -1; }

  function treeDaysOf(state) { return clamp(Math.floor((state && state.treeDays) || 0), 0, D.TREE.max); }
  function boxesOf(state) { return clamp(Math.floor((state && state.boxes) || 1), D.BOX.min, D.BOX.max); }
  function boxMul(boxes) { return D.BOX.table[clamp(Math.floor(boxes) || 1, D.BOX.min, D.BOX.max)]; }
  function maxBoxes(treeDays) {
    let m = D.BOX.min;
    for (let b = D.BOX.min; b <= D.BOX.max; b++) if (treeDays >= D.TREE_UNLOCK.box[b]) m = b;
    return m;
  }
  function nextUnlock(treeDays) {
    let at = null;
    for (const e of D.TREE_UNLOCK_LIST) if (e[0] > treeDays) { at = e[0]; break; }
    if (at === null) return null;
    return { at: at, keys: D.TREE_UNLOCK_LIST.filter(function (e) { return e[0] === at; }).map(function (e) { return e[1]; }) };
  }
  function unlocksBetween(before, after) {
    return D.TREE_UNLOCK_LIST.filter(function (e) { return e[0] > before && e[0] <= after; }).map(function (e) { return e[1]; });
  }
  function inTreeRoad(state, day) { return day > D.DAYS_TOTAL - treeDaysOf(state); }
  function stActive(state, key, day) {
    const b = state && state.stBuff && state.stBuff[key];
    return !!b && Array.isArray(b) && day >= b[0] && day <= b[1];
  }
  function earlyDays(day) { return !!D.TRIP.early && day <= D.TRIP.early[0]; }
  function earlyOf(day, boxes) { return (earlyDays(day) && boxMul(boxes).early) || null; }
  function dayHpMul(state, day) { return earlyDays(day || state.day) ? 1 : boxMul(boxesOf(state)).hp; }
  function dayCountMul(state, day) { return (earlyDays(day || state.day) ? 1 : boxMul(boxesOf(state)).count) * (stActive(state, 'mine', day) ? D.STATION.mine.countMul : 1); }
  function keyDmgMul(state, day) { return (state && state.stBuff && state.stBuff.keyDay === day) ? 1 + D.STATION.signal.keyMul : 1; }

  function stationPool(state) {
    const p = D.STATION_BASE.slice();
    if (treeDaysOf(state) >= D.TREE_UNLOCK.station.green) p.push(D.STATION_GREEN);
    return p;
  }
  function stopCount() { return D.STATION_STOPS.length; }
  function stationForZone(state, k, zone) {
    if (k < 1 || k > stopCount()) return null;
    if (state.stationOver && state.stationOver[k]) return state.stationOver[k];
    const here = pathNode(state, k);
    if (here.zone === zone) return here.station;
    const rows = mapRows(state);
    return (inZone(nextNodes(rows, pathNode(state, k - 1)), zone) || inZone(rows[k], zone) || here).station;
  }
  function stationOfStop(state, k) {
    if (k < 1 || k > stopCount()) return null;
    return stationForZone(state, k, zoneOf(state, (k - 1) * D.SEG_DAYS + 1));
  }
  function stationEndOf(state, seg, zone) { return stationForZone(state, seg, zone); }
  function nextStopIndex(state) { return state.night ? state.night.seg : segOf(state.day); }
  function forceStation(state, k, id) {
    if (!D.STATION[id] || k < 1 || k > stopCount()) return false;
    if (id === D.STATION_GREEN && treeDaysOf(state) < D.TREE_UNLOCK.station.green) return false;
    state.stationOver = state.stationOver || {};
    state.stationOver[k] = id;
    return true;
  }
  function stationNow(state) { return state.night ? stationOfStop(state, state.night.seg - 1) : null; }
  function stBuffOf(state) { if (!state.stBuff) state.stBuff = {}; return state.stBuff; }
  function scoutInfo(state) {
    const sc = state.stBuff && state.stBuff.scout;
    if (!Array.isArray(sc)) return [];
    return sc.map(function (seg) {
      const days = segDays(seg);
      const last = days[days.length - 1];
      let nodes = mapRows(state)[seg].filter(function (n) { return routeOpen(state, n.id); });
      if (!nodes.length) nodes = [pathNode(state, seg)];
      return { seg: seg, zones: nodes.map(function (n) {
                 return { node: n.id, zone: n.zone, station: viewNode(state, n).station, preview: previewSegment(state.seed, seg, n.zone, state) };
               }),
               keyDay: last, keyKind: dayKind(last), boss: D.BOSS_DAYS[last] || null };
    });
  }
  function repairCostOf(state) {
    return Math.max(1, Math.round(D.EQUIP.repairCost * (stActive(state, 'tank', state.day) ? D.STATION.tank.repairMul : 1)));
  }
  function repairHpPerCoin(state) {
    return D.ECON.repairHpPerCoin / (stActive(state, 'tank', state.day) ? D.STATION.tank.repairMul : 1);
  }
  function shopCardCount(state) { return D.SHOP.cardsPerDay + (stActive(state, 'market', state.day) ? D.STATION.market.extraCards : 0); }
  function cardPrice(state, card) {
    if (state.stBuff && state.stBuff.freeCard) return 0;
    if (card.kind === 'companion') {   // v0.10: only the first companion (and its level-ups) is cheap
      const comps = state.comps || [];
      const i = comps.findIndex(function (x) { return x.type === card.comp; });
      if (i === 0) return D.SHOP.firstComp.again;
      if (i > 0) return card.againPrice;
      return comps.length ? card.price : D.SHOP.firstComp.price;
    }
    return card.price;
  }
  function signalAhead(day) { return Math.max(0, Math.min(D.STATION.signal.scoutSegs * D.SEG_DAYS, D.DAYS_TOTAL - day)); }
  function stationAct(state, arg, tune) {
    const n = state.night;
    if (!n) return { ok: false, reason: 'noNight' };
    if (n.used.station) return { ok: false, reason: 'used' };
    if (n.lanterns <= 0) return { ok: false, reason: 'noLanterns' };
    const id = stationNow(state);
    if (!id) return { ok: false, reason: 'unknown' };
    const S = D.STATION[id];
    const bf = stBuffOf(state);
    const from = state.day + 1, to = state.day + (S.days || D.SEG_DAYS);
    const out = { ok: true, station: id };
    if (id === 'tank') bf.tank = [from, to];
    else if (id === 'market') bf.market = [from, to];
    else if (id === 'mine') {
      const g = S.scrapBase + S.scrapPerDay * state.day;
      state.money += g; out.scrap = g;
      bf.mine = [from, to];
    } else if (id === 'signal') {
      const segs = [];
      for (let i = 0; i < S.scoutSegs; i++) if (n.seg + i <= segCount()) segs.push(n.seg + i);
      bf.scout = segs;
      bf.keyDay = Math.min(D.DAYS_TOTAL, n.seg * D.SEG_DAYS);
      out.scout = segs; out.days = signalAhead(state.day);
    } else if (id === 'green') {
      if (D.STATION_GREEN_CHOICES.indexOf(arg) < 0) return { ok: false, reason: 'badArg' };
      if (arg === 'heal') {
        const max = wallMax(state, tune);
        if (state.wall.hp >= max) return { ok: false, reason: 'fullHp' };   // nothing to mend: keep the lantern
        const h = Math.min(max - state.wall.hp, Math.round(max * S.healFrac));
        state.wall.hp += h; out.healed = h;
      } else if (arg === 'scrap') { state.money += S.scrap; out.scrap = S.scrap; }
      else bf.freeCard = true;
      out.choice = arg;
    } else return { ok: false, reason: 'unknown' };
    n.lanterns -= 1;
    n.used.station = true;
    return out;
  }

  function zoneRoster(zone, passed) {
    const z = D.ZONES[zone] || D.ZONES.home;
    if (!z.mixPassed) return z.roster;
    const out = z.roster.slice();
    for (const id of passed || []) for (const t of (D.ZONES[id] || z).roster) if (out.indexOf(t) < 0) out.push(t);
    return out;
  }
  function passedZones(state) { return [1, 6, 11, 16, 21].map(function (d) { return zoneOf(state, d); }); }
  function unlockedTypes(day) { return D.ENEMY_ORDER.filter(function (t) { return (D.UNLOCK[t] || 1) <= day; }); }
  function tripSec(day, tune, boxes) {
    day = clampDay(day);
    const T = D.TRIP;
    let s = Math.min(T.maxSec, T.baseSec + T.perDay * (day - 1));
    if (dayKind(day, boxes) === 'elite') s += T.eliteExtra;
    const e = earlyOf(day, boxes);
    if (earlyDays(day)) s *= e ? e.trip : T.early[1];   // 01-01 the first days are a little shorter, so they are fuller
    const m = tune && typeof tune.tripMul === 'number' && tune.tripMul > 0 ? tune.tripMul : 1;
    return round3(s * m);
  }
  function baseCount(day) {
    const k = D.SWARM.counts;
    day = clampDay(day);
    if (day <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) {
      if (day <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (day - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
    }
    return k[k.length - 1][1];
  }
  function countCut(day, boxes) {
    const e = earlyOf(day, boxes);
    let m = 1;
    for (const k of (e ? e.cut : D.SWARM.countMul) || []) if (day >= k[0]) m = k[1];
    return m;
  }
  function dayConfig(day, zone, passed, boxes) {
    day = clampDay(day);
    const soon = day > 1 ? boxMul(boxes).soon || 0 : 0;   // hard: newcomers of the region come a day early
    const z = D.ZONES[zone] ? zone : 'home';
    const P = D.DIFF;
    const seg = segOf(day);
    const roster = zoneRoster(z, passed);
    const types = unlockedTypes(day + soon).filter(function (t) { return roster.indexOf(t) >= 0; });
    const add = D.ZONES[z].mixAdd || {};
    const mix = {};
    for (const t of types) {
      const u = D.UNLOCK[t] || 1;
      const ramp = u <= 1 ? 1 : Math.min(1, (day + soon - u) / Math.max(1, P.rampDays || 1));
      mix[t] = round3((D.SWARM.weights[t] || 0) * ramp + (add[t] || 0));
    }
    const boss = D.BOSS_DAYS[day] || null;
    const hpMulTough = round3(1 + P.hpPerDayTough * (day - 1));
    return {
      day: day, seg: seg, zone: z, kind: dayKind(day, boxes), types: types, mix: mix,
      soon: soon, count: Math.round(baseCount(day) * countCut(day, boxes)), toughShare: round3((D.SWARM.toughShareBase + D.SWARM.toughSharePerDay * (day - 1)) * (boxMul(boxes).tough || 1)),
      hpMul: hpMulTough, hpMulTough: hpMulTough, hpMulSwarm: round3(1 + P.hpPerDaySwarm * (day - 1)),
      trip: tripSec(day, undefined, boxes), elites: D.ELITE.count[day] || (dayKind(day, boxes) === 'elite' ? 1 : 0), boss: boss, waveMul: boss ? D.BOSSES[boss].waveMul : 1,
    };
  }
  function roleOf(t) { return D.ENEMIES[t].role === 'tough' ? 'tough' : 'swarm'; }

  function dayPlanOf(cfg, passed) {
    const P = D.DAYPLAN;
    if (!P || cfg.boss) return null;
    const k = (cfg.day - 1) % D.SEG_DAYS, seg = segOf(cfg.day) - 1;
    const visit = (passed || []).slice(0, seg + 1).filter(function (z) { return z === cfg.zone; }).length;
    const table = (visit >= 2 && P.again[cfg.zone]) || P[cfg.zone];
    const at = visit < 2 && (k === 1 || k === 2) ? k + (cfg.soon || 0) : k;
    const row = table && table[at];
    if (!row) return null;
    let lead = row.lead || [];
    if (row.zones) {
      const seen = [];
      for (const z of (passed || []).slice(1)) if (P.sig[z] && seen.indexOf(z) < 0) seen.push(z);
      if (seen.indexOf('home') < 0) seen.push('home');
      lead = [];
      for (const i of row.zones) for (const t of P.sig[seen[i % seen.length]]) if (lead.indexOf(t) < 0) lead.push(t);
    }
    const can = function (t) { return cfg.types.indexOf(t) >= 0; };
    lead = lead.filter(can);
    const side = (row.side || []).filter(function (t) { return can(t) && lead.indexOf(t) < 0; });
    const filler = D.ZONES[cfg.zone].filler;
    const base = can(filler) ? filler : cfg.types.filter(function (t) { return roleOf(t) === 'swarm'; })[0];
    const later = {};
    if (visit < 2) for (const r of table.slice(at + 1)) if (r.intro) later[r.intro] = true;
    const others = cfg.types.filter(function (t) { return lead.indexOf(t) < 0 && side.indexOf(t) < 0 && !later[t]; });
    const most = {};
    for (const t in P.heads) most[t] = Math.round((P.heads[t][0] + P.heads[t][1] * seg) * (lead.indexOf(t) >= 0 ? 1 : 0.5));
    return {
      lead: lead, side: side, base: base, others: others, most: most, visit: Math.max(1, visit),
      mixed: P.mixed.indexOf(cfg.zone) >= 0, plainShare: P.mixed.indexOf(cfg.zone) >= 0 ? P.mixedShare : P.plainShare,
      intro: visit < 2 && row.intro && lead.indexOf(row.intro) >= 0 ? row.intro : null,
      leadShare: row.leadShare || P.leadShare, sideShare: row.sideShare || P.sideShare, mul: row.mul || 1, surge: row.surge || null, tough: row.tough || 1,
      heavy: row.heavy || null,
    };
  }

  function buildDayLayout(runSeed, day, zone, opts) {
    opts = opts || {};
    const cfg = dayConfig(day, zone, opts.passed, opts.boxes);
    const W = D.WAVES, Sw = D.SWARM;
    const pos = function (x) { return (typeof x === 'number' && x > 0) ? x : 1; };
    const sec = tripSec(cfg.day, { tripMul: opts.tripMul }, opts.boxes);
    const span = cfg.boss ? sec * D.TRIP.bossStopFrac : sec;     // a boss day's bar stops here: everything must have spawned
    const lastSpawn = Math.max(W.firstSpawn + 2, span - W.endMargin);
    const dp = dayPlanOf(cfg, opts.passed);
    const N = Math.max(1, Math.round(cfg.count * pos(opts.swarmMul) * Math.min(1, pos(opts.waveMul)) * (dp ? dp.mul : 1)));
    const rng = makeRng(hashSeed(runSeed, 'day', cfg.day, cfg.zone));
    const lr = makeRng(hashSeed(runSeed, 'waves', cfg.day, cfg.zone));

    const units = [];
    const gsize = function (t) { const g = Sw.groups[t] || [1, 1]; return g[0] + Math.floor(rng() * (g[1] - g[0] + 1)); };
    function fill(n, t) { const a = []; for (let i = 0; i < n; i++) a.push(t); return a; }
    function groupsOf(t, n) { while (n > 0) { const m = Math.min(n, gsize(t)); units.push(fill(m, t)); n -= m; } }
    const partOf = {};   // type -> 'lead' | 'side' (the rest is the plain enemy of the day)
    let heavyOut = null;   // 01-01 the row's heavy: what one of them stands for today, and its field limit
    if (dp) {
      for (const t of dp.side) if (t !== dp.base) partOf[t] = 'side';   // the same goes for a side role that is the plain enemy
      for (const t of dp.lead) if (t !== dp.base) partOf[t] = 'lead';   // a protagonist that is the plain enemy fills every beat
      const isTough = function (t) { return roleOf(t) === 'tough'; };
      const leadT = dp.lead.filter(isTough), sideT = dp.side.filter(isTough);
      const nTough = leadT.length || sideT.length
        ? Math.min(Math.round(N * cfg.toughShare * (leadT.length ? 1 : 0.5) * dp.tough), Math.floor(N / 2)) : 0;
      const got = {};
      const shownPart = W.waveShare + (1 - W.waveShare) * W.trickleKeep;   // the beats thin the list: head counts are what is seen
      const room = function (t) { return (dp.most[t] === undefined ? Infinity : Math.round(dp.most[t] / shownPart)) - (got[t] || 0); };
      const one = function (t) { units.push([t]); got[t] = (got[t] || 0) + 1; };
      const heavy = function (types, n) {   // turns among the types; returns how many found no room
        for (let i = 0; n > 0; i++) {
          const open = types.filter(function (t) { return room(t) > 0; });
          if (!open.length) break;
          one(open[i % open.length]); n--;
        }
        return n;
      };
      const nSide = !sideT.length ? 0 : !leadT.length ? nTough : Math.round(nTough * 0.3);
      let over = heavy(leadT, nTough - nSide) + heavy(sideT, nSide);
      const back = dp.others.filter(isTough);
      if (dp.mixed) for (const t of back) if (over > 0 && room(t) > 0) { one(t); over--; }
      while (over > 0) {
        const open = back.filter(function (t) { return room(t) > 0; });
        if (!open.length) break;
        one(weightedPick(rng, open.map(function (t) { return [t, cfg.mix[t] || 1]; }))); over--;
      }
      const nSwarm = N - units.length;
      const H = dp.heavy;
      if (H && got[H.type]) {
        const keep = Math.max(1, Math.round(got[H.type] / H.stand));
        let left = keep;
        for (let i = units.length - 1; i >= 0; i--) if (units[i][0] === H.type) { if (left > 0) left--; else units.splice(i, 1); }
        heavyOut = { type: H.type, share: got[H.type] / keep, cap: H.cap, gap: H.gap, hp: H.hp, dmg: H.dmg };
      }
      let plain = nSwarm;
      const small = function (t, n) { n = Math.max(0, Math.min(plain, n, room(t))); groupsOf(t, n); plain -= n; got[t] = (got[t] || 0) + n; };
      const share = function (types, part) {
        for (const t of types) if (t !== dp.base && !isTough(t)) small(t, Math.round(nSwarm * part / types.length));
      };
      share(dp.lead, dp.leadShare);
      share(dp.side, dp.sideShare);
      const mixT = dp.others.filter(function (t) { return !isTough(t) && t !== dp.base; });
      let part = mixT.length ? Math.round(plain * dp.plainShare) : 0;
      for (const t of mixT) { const n = (Sw.groups[t] || [1, 1])[0]; small(t, n); part -= n; }   // at least one group of each
      while (part > 0 && plain > 0) {
        const open = mixT.filter(function (t) { return room(t) > 0; });
        if (!open.length) break;
        const t = weightedPick(rng, open.map(function (x) { return [x, cfg.mix[x] || 1]; }));
        const n = Math.min(part, gsize(t));
        small(t, n); part -= n;
      }
      groupsOf(dp.base, plain);
    } else {
      const swarmT = cfg.types.filter(function (t) { return roleOf(t) === 'swarm'; });
      const toughT = cfg.types.filter(function (t) { return roleOf(t) === 'tough'; });
      let nTough = toughT.length ? Math.round(N * cfg.toughShare) : 0;
      nTough = Math.min(Math.max(nTough, Math.min(toughT.length, Math.floor(N / 2))), N);
      let left = N - nTough;
      for (const t of swarmT) { if (left <= 0) break; const n = Math.min(left, (Sw.groups[t] || [1, 1])[0]); units.push(fill(n, t)); left -= n; }   // one of each unlocked type first
      const swarmOpts = swarmT.filter(function (t) { return (cfg.mix[t] || 0) > 0; }).map(function (t) { return [t, cfg.mix[t]]; });
      while (left > 0) {
        const t = swarmOpts.length ? weightedPick(rng, swarmOpts) : swarmT[0];
        const n = Math.min(left, gsize(t));
        units.push(fill(n, t)); left -= n;
      }
      left = nTough;
      for (const t of toughT) { if (left <= 0) break; units.push([t]); left--; }
      const toughOpts = toughT.filter(function (t) { return (cfg.mix[t] || 0) > 0; }).map(function (t) { return [t, cfg.mix[t]]; });
      while (left > 0) { units.push([toughOpts.length ? weightedPick(rng, toughOpts) : toughT[0]]); left--; }
    }
    shuffle(rng, units);

    let list = [];
    let order = 0, unit = 0;
    function place(u, t0, waveIdx) {
      let fileRow = null;
      unit++;
      const e0 = D.ENEMIES[u[0]];
      const flockAlt = (u[0] === 'swift') ? lr.range(e0.altMin + 12, e0.altMax - 12) : 0;
      let t = t0;
      u.forEach(function (type, k) {
        const e = D.ENEMIES[type];
        if (k > 0) t += lr.range(Sw.memberGap[0], Sw.memberGap[1]);
        const s = { seq: 0, type: type, t: round3(Math.min(t, lastSpawn + 1)), alt: 0, hoverX: 0, wave: waveIdx, _o: order++ };
        if (type === 'swift') {
          s.alt = Math.round(clamp(flockAlt + lr.range(-12, 12), e.altMin, e.altMax));
          s.hoverX = Math.round(lr.range(e.hoverMin, e.hoverMax));
        } else if (e.kind === 'air') {
          s.alt = Math.round(lr.range(e.altMin, e.altMax));
          s.hoverX = Math.round(lr.range(e.hoverMin, e.hoverMax));
        } else {
          s.row = Math.min(2, Math.floor(lr() * 3));
          if (e.file) {   // 01-02 a file: the spawner queues them up by `unit` (battle.js)
            if (fileRow === null) fileRow = s.row;
            s.row = e.file.rows ? e.file.rows[k % e.file.rows.length] : fileRow;
            s.unit = unit;
          }
        }
        list.push(s);
      });
    }
    const Lw = Math.min(W.waveLenMax, W.waveLenBase + W.waveLenPerDay * (cfg.day - 1));
    const breathe = !cfg.boss;   // a boss day keeps its own gaps
    const plan = breathe ? layBeats() : layBossDay();
    const waves = plan.waves, rests = plan.rests, lastEnd = plan.lastEnd;
    list.sort(function (a, b) { return a.t - b.t || a._o - b._o; });

    function inWindows(wins, u) {
      let x = u * wins.reduce(function (a, w) { return a + (w[1] - w[0]); }, 0);
      for (const w of wins) { const l = w[1] - w[0]; if (x < l) return { t: w[0] + x, to: w[1] }; x -= l; }
      return { t: wins[wins.length - 1][1], to: wins[wins.length - 1][1] };
    }
    function deal(pool, quota) {
      const slots = quota.map(function () { return []; });
      const got = quota.map(function () { return 0; });
      for (const u of pool) {
        let best = 0;
        for (let s = 1; s < quota.length; s++) if (quota[s] - got[s] > quota[best] - got[best]) best = s;
        slots[best].push(u); got[best] += u.length;
      }
      return slots;
    }

    function layBeats() {
      const B = W.beats;
      const keep = W.waveShare + (1 - W.waveShare) * W.trickleKeep;
      let seen = 0, kept = 0;
      const has = {};
      const pool = units.filter(function (u) {
        seen += u.length;
        if (has[u[0]] && kept + u.length / 2 > seen * keep) return false;
        has[u[0]] = true; kept += u.length;
        return true;
      });
      const total = kept;

      const warmEnd = sec * B.warm.to, surgeEnd = sec * B.surge.to;
      const finalStart = round3(sec * (B.rest.to + lr.range(-W.beatJitter, W.beatJitter)));
      const finalEnd = Math.min(sec * B.final.to, lastSpawn);
      const nS = surgeEnd - warmEnd > W.surgeThree ? 3 : 2;
      const gap = (surgeEnd - warmEnd) / nS;
      const waves = [];
      for (let i = 0; i < nS; i++) waves.push({ i: i, start: round3(warmEnd + gap * i), len: round3(Math.max(1, Math.min(Lw, gap - W.beatGap))), count: 0 });
      waves.push({ i: nS, start: finalStart, len: round3(finalEnd - finalStart), count: 0 });
      const rests = [];
      for (let i = 1; i < waves.length; i++) rests.push([round3(waves[i].start - W.beatGap), waves[i].start]);

      const part = function (u) { return partOf[u[0]] || 'plain'; };
      const size = function (us) { return us.reduce(function (a, u) { return a + u.length; }, 0); };
      const weak = function (u) { return W.weak.indexOf(u[0]) >= 0; };
      const plainSmall = pool.filter(function (u) { return part(u) === 'plain' && roleOf(u[0]) === 'swarm'; });
      const small = plainSmall.filter(weak).concat(plainSmall.filter(function (u) { return !weak(u); }));
      const used = new Set();
      function take(from, n) {
        const out = [];
        let c = 0;
        for (const u of from) {
          if (c + u.length / 2 >= n) break;
          if (used.has(u)) continue;
          used.add(u); out.push(u); c += u.length;
        }
        return out;
      }
      const surgeN = total * B.surge.share * (dp && dp.surge ? dp.surge / B.surge.share : 1);
      const restUnits = take(small, total * B.rest.share);
      const leads = pool.filter(function (u) { return part(u) === 'lead'; });
      const intro = dp && dp.intro ? pool.filter(function (u) { return u[0] === dp.intro && !used.has(u); })[0] : null;
      if (intro) used.add(intro);
      const shown = take(leads, total * B.warm.share * 0.3);
      const calm = take(small, total * B.warm.share - size(shown) - (intro ? intro.length : 0));
      const warmUnits = [];
      for (let i = 0; i < Math.max(shown.length, calm.length); i++) {
        if (shown[i]) warmUnits.push(shown[i]);
        if (calm[i]) warmUnits.push(calm[i]);
      }
      const leadRest = leads.filter(function (u) { return !used.has(u); });
      const surgeUnits = take(leadRest, Math.min(size(leadRest) * 0.6, surgeN * 0.75));
      const fillSurge = pool.filter(function (u) { return !used.has(u) && part(u) === 'plain'; });
      surgeUnits.push.apply(surgeUnits, take(fillSurge, surgeN - size(surgeUnits)));
      shuffle(lr, surgeUnits);
      const finalUnits = pool.filter(function (u) { return !used.has(u); });
      const bundles = [];
      for (let i = 0; i < nS; i++) bundles.push(1 + 0.15 * i);
      const bSum = bundles.reduce(function (a, b) { return a + b; }, 0);
      const n = size(surgeUnits);
      const quota = bundles.map(function (x) { return n * (1 - W.surgeTrickle) * x / bSum; });
      quota.push(n * W.surgeTrickle);
      const slots = deal(surgeUnits, quota);
      const fit = function (u, t, from, to) { return Math.max(from, Math.min(t, to - (u.length - 1) * Sw.memberGap[1])); };

      const trickle = function (us, wins) {
        us.forEach(function (u, j) { const p = inWindows(wins, (j + lr()) / us.length); place(u, fit(u, p.t, wins[0][0], p.to), -1); });
      };
      if (intro) place(intro, W.firstSpawn, -1);
      trickle(warmUnits, [[W.firstSpawn + (intro ? W.introGap : 0), waves[0].start]]);
      for (let s = 0; s < nS; s++) {
        const to = s < nS - 1 ? rests[s][0] : surgeEnd;
        slots[s].forEach(function (u, j) { place(u, fit(u, waves[s].start + waves[s].len * (j + lr()) / slots[s].length, waves[s].start, to), s); });
      }
      const surgeWins = [];
      for (let s = 0; s < nS; s++) surgeWins.push([waves[s].start, s < nS - 1 ? rests[s][0] : surgeEnd]);
      trickle(slots[nS], surgeWins);
      trickle(restUnits, [[surgeEnd, rests[nS - 1][0]]]);
      const fin = waves[nS];
      finalUnits.forEach(function (u, j) {
        const x = (j + lr()) / finalUnits.length;
        let k = 0;
        while (k < W.finalCurve.length - 1 && x > W.finalCurve[k][0]) k++;
        const c = W.finalCurve[k], x0 = k ? W.finalCurve[k - 1][0] : 0;
        const at = c[1] + (c[2] - c[1]) * Math.min(1, (x - x0) / (c[0] - x0));
        place(u, fit(u, fin.start + fin.len * at, fin.start, finalEnd), nS);
      });
      return {
        waves: waves, rests: rests, lastEnd: finalEnd,
        beats: [{ id: 'warm', to: round3(warmEnd) }, { id: 'surge', to: round3(surgeEnd) }, { id: 'rest', to: finalStart }, { id: 'final', to: round3(sec) }],
      };
    }

    function layBossDay() {
      const lastMin = sec * 0.75;
      let lastStart = sec * (W.lastStartFrac + lr.range(-W.lastStartJitter, W.lastStartJitter));
      lastStart = clamp(lastStart, lastMin, Math.max(lastMin, Math.min(sec * 0.9, lastSpawn - Math.min(Lw, 5))));
      const nW = Math.max(2, Math.round((lastStart - W.trickleSec) / W.waveEvery) + 1);
      const gap = (lastStart - W.trickleSec) / (nW - 1);
      const waves = [];
      for (let i = 0; i < nW; i++) {
        const start = W.trickleSec + (lastStart - W.trickleSec) * i / (nW - 1);
        const len = (i === nW - 1) ? Math.min(Lw, lastSpawn - start) : Math.min(Lw, 0.6 * gap);
        waves.push({ i: i, start: round3(start), len: round3(Math.max(1, len)), count: 0 });
      }
      const wts = waves.map(function (w, i) { return (1 + W.weightGrow * i) * (i === nW - 1 ? W.lastWeight : 1); });
      const wSum = wts.reduce(function (a, b) { return a + b; }, 0);
      const waveTotal = Math.round(N * W.waveShare);
      const quota = wts.map(function (w) { return Math.floor(waveTotal * w / wSum); });
      let rest = waveTotal - quota.reduce(function (a, b) { return a + b; }, 0);
      for (let i = nW - 1; rest > 0; i = (i + nW - 1) % nW, rest--) quota[i]++;
      quota.push(N - waveTotal);                                   // last slot = the trickle
      const slots = deal(units, quota);
      const wins = [[W.firstSpawn, Math.max(W.firstSpawn + 0.5, W.trickleSec)]];
      const lastEnd = waves[nW - 1].start + waves[nW - 1].len;
      for (let i = 0; i < nW - 1; i++) { const a = waves[i].start + waves[i].len; if (waves[i + 1].start > a) wins.push([a, waves[i + 1].start]); }
      if (lastSpawn > lastEnd) wins.push([lastEnd, lastSpawn]);
      for (let s = 0; s < nW; s++) {
        slots[s].forEach(function (u, j) { place(u, waves[s].start + waves[s].len * (j + lr()) / slots[s].length, s); });
      }
      slots[nW].forEach(function (u, j) { place(u, inWindows(wins, (j + lr()) / slots[nW].length).t, -1); });
      return { waves: waves, rests: null, lastEnd: lastEnd, beats: null };
    }

    if (opts.fewerAir) {
      let airIdx = 0;
      list = list.filter(function (s) {
        if (D.ENEMIES[s.type].kind !== 'air') return true;
        return (airIdx++ % 2) === 0;
      });
    }
    const nElite = Math.max(0, Math.floor(opts.elites || 0));
    if (nElite > 0) {
      const er = makeRng(hashSeed(runSeed, 'elite', cfg.day));
      const free = [];
      for (let i = 0; i < list.length; i++) if (list[i].type !== 'swift' && list[i].type !== 'rat') free.push(i);
      const cand = [];
      const big = D.ZONES[cfg.zone].big;
      for (let k = 0; k < nElite && free.length; k++) {
        const want = (big && k === 0 && breathe ? D.ELITE.bigAt : D.ELITE.at[Math.min(k, D.ELITE.at.length - 1)]) * sec;
        const off = function (i) { return Math.abs(list[i].t - want); };
        let near = free.filter(function (i) { return off(i) <= D.ELITE.spread * sec; });
        if (!near.length) near = [free.reduce(function (a, i) { return off(i) < off(a) ? i : a; }, free[0])];
        const pick = near[Math.floor(er() * near.length)];
        cand.push(pick); free.splice(free.indexOf(pick), 1);
      }
      if (big && cand.length) {
        const s = list[cand[0]];
        let t = s.t, wave = s.wave;
        if (breathe) {   // 12-31: it comes as the final push opens, however thin the road is right there
          t = round3(Math.min(Math.max(D.ELITE.bigAt * sec, waves[waves.length - 1].start), lastSpawn));
          wave = waves.length - 1;
        }
        list[cand[0]] = { seq: 0, type: big, t: t, alt: 0, hoverX: 0, wave: wave, _o: s._o, row: 1, elite: true, scale: 1,
          hpx: nElite > 1 ? D.BIG.twoHp : 1 };
        list.sort(function (a, b) { return a.t - b.t || a._o - b._o; });
      } else {
        for (let k = 0; k < Math.min(nElite, cand.length); k++) list[cand[k]].elite = true;
      }
    }
    escort(list, rests);
    list.forEach(function (s, i) { s.seq = i; delete s._o; if (s.wave >= 0) waves[s.wave].count++; });
    list.forEach(function (s) { if (s.leader) { s.lead = s.leader.seq; s.leadType = s.leader.type; delete s.leader; } });
    return { list: list, waves: waves, sec: sec, span: round3(span), count: list.length, rests: rests, endAt: breathe ? round3(lastEnd) : null, beats: plan.beats, heavy: heavyOut };
  }
  function escort(list, rests) {
    const E = D.ESCORT, taken = new Set();
    let moved = false;
    for (const g of list) {
      if (g.elite || E.guards.indexOf(g.type) < 0) continue;
      const near = list.filter(function (s) {
        return !taken.has(s) && !s.elite && E.with.indexOf(s.type) >= 0 && s.t > g.t && s.t <= g.t + E.window &&
          !(rests || []).some(function (r) { return r[0] <= s.t && r[1] > g.t; });   // never across a breathing gap
      }).slice(0, E.n[1]);
      if (near.length < E.n[0]) continue;
      const speed = D.ENEMIES[g.type].speed;
      near.forEach(function (s, i) {
        taken.add(s);
        s.t = round3(Math.min(s.t, g.t + (E.lead + i * E.gap) / speed));
        s.wave = g.wave;
        s.leader = g;
      });
      moved = true;
    }
    if (moved) list.sort(function (a, b) { return a.t - b.t || a._o - b._o; });
  }
  function buildDayEnemies(runSeed, day, zone, opts) { return buildDayLayout(runSeed, day, zone, opts).list; }
  function layoutOpts(state, cfg, tune) {
    return {
      elites: cfg.elites, waveMul: cfg.waveMul, fewerAir: !!(state.dayBuff && state.dayBuff.fewerAir),
      swarmMul: ((tune && typeof tune.swarmMul === 'number' && tune.swarmMul > 0) ? tune.swarmMul : 1) * dayCountMul(state, cfg.day),
      tripMul: tune && tune.tripMul,
      passed: passedZones(state), boxes: boxesOf(state),
    };
  }
  function dayLayoutFor(state, day, tune) {
    const cfg = dayConfig(day, zoneOf(state, day), undefined, boxesOf(state));
    return buildDayLayout(state.seed, cfg.day, cfg.zone, layoutOpts(state, cfg, tune));
  }
  function spawnsFor(state, day, tune) { return dayLayoutFor(state, day, tune).list; }
  function daySpawns(state, tune) { return spawnsFor(state, state.day, tune); }
  function dayMarkers(state, tune, day) {
    const lay = dayLayoutFor(state, day || state.day, tune);
    const cfg = dayConfig(day || state.day, zoneOf(state, day || state.day), undefined, boxesOf(state));
    return {
      waves: lay.waves.map(function (w) { return round3(w.start / lay.sec); }),
      elites: lay.list.filter(function (s) { return s.elite; }).map(function (s) { return round3(s.t / lay.sec); }),
      boss: cfg.boss ? D.TRIP.bossAppearFrac : null,
    };
  }
  function countByType(list) {
    const out = {};
    for (const s of list) out[s.type] = (out[s.type] || 0) + 1;
    return out;
  }
  function compositionCost(list) {
    let c = 0;
    for (const s of list) c += D.ENEMIES[s.type].cost;
    return c;
  }
  function previewDay(state, day) { return countByType(spawnsFor(state, day)); }
  function previewSegment(seed, seg, zone, state) {   // state: the last segment's mix depends on the regions passed
    const z = D.ZONES[zone] ? zone : routeCandidates(seed, seg)[0];
    const counts = {};
    let elites = 0, boss = null;
    const days = segDays(seg), passed = state ? passedZones(state) : null, boxes = boxesOf(state);
    for (const d of days) {
      const cfg = dayConfig(d, z, passed, boxes);
      const list = buildDayEnemies(seed, d, z, { elites: cfg.elites, waveMul: cfg.waveMul, passed: passed, boxes: boxes });
      for (const s of list) { counts[s.type] = (counts[s.type] || 0) + 1; if (s.elite) elites++; }
      if (cfg.boss) boss = cfg.boss;
    }
    const types = D.ENEMY_ORDER.filter(function (t) { return counts[t] > 0; });
    const rough = {};
    for (const t of types) rough[t] = Math.max(5, Math.round(counts[t] / 5) * 5);
    return { seg: seg, zone: z, days: days, types: types, counts: counts, rough: rough, elites: elites, boss: boss };
  }

  function hasCharm(state, id) { return !!(state.charms && state.charms.indexOf(id) >= 0); }

  function emptyFac() {
    const f = {};
    for (const k of D.BUILD_FAC) f[k] = 0;
    return f;
  }
  function skillLvOf(n) { return clamp(Math.floor(n) || 0, 0, 3); }   // 1 = 2번 스킬 열림, 2 = 1번 강화, 3 = 2번 강화
  function newVillage() {
    return { v: D.SAVE_VERSION, shells: D.VILLAGE_START.shells, fac: emptyFac(), stats: emptyStats(), unlocked: [], runs: 0,
             guns: D.VILLAGE_START.guns.slice(), best: { day: 0, arrivals: 0 }, road: { rank: 0, arrivals: 0 }, last: null, lastHero: D.HERO_DEFAULT,
             skillLv: {}, bundles: [], freeBundle: 0, freeGiven: false, treeDays: 0, delivered: 0, endingSeen: false, seenTalk: [] };   // v0.7 (+ v0.7.7 seenTalk: one-time dialogues already shown)
  }
  function buildCost(village, facId) {
    const f = D.FACILITIES[facId];
    if (!f || D.BUILD_FAC.indexOf(facId) < 0) return null;
    const lv = (village.fac && village.fac[facId]) || 0;
    if (lv >= D.FAC_MAX_LEVEL) return null;
    return f.costs[lv];
  }
  function build(village, facId) {
    if (!D.FACILITIES[facId] || D.BUILD_FAC.indexOf(facId) < 0) return { ok: false, reason: 'unknown' };
    const lv = village.fac[facId] || 0;
    if (lv >= D.FAC_MAX_LEVEL) return { ok: false, reason: 'maxed' };
    const cost = D.FACILITIES[facId].costs[lv];
    if (village.shells < cost) return { ok: false, reason: 'noShells', cost: cost };
    village.shells -= cost;
    village.fac[facId] = lv + 1;
    return { ok: true, level: lv + 1, cost: cost };
  }
  function emptyStats() { const o = {}; for (const k of D.STATS.order) o[k] = 0; return o; }
  function cleanStats(src) {
    const o = emptyStats();
    if (src && typeof src === 'object') for (const k of D.STATS.order) o[k] = clamp(Math.floor(src[k]) || 0, 0, D.STATS.costs.length);
    return o;
  }
  function statLv(stats, id) { return (stats && stats[id]) || 0; }
  function statMul(stats, id) { return 1 + D.STATS.list[id].step * statLv(stats, id); }   // dmg, rate, mag, wall
  function statReloadMul(stats) { return 1 - D.STATS.list.reload.step * statLv(stats, 'reload'); }   // time factor
  function statBonus(stats, id) { return statLv(stats, id) >= D.STATS.bonusAt; }
  function statTotal(stats) { let n = 0; for (const k of D.STATS.order) n += statLv(stats, k); return n; }
  function statCost(village, id) {
    if (!D.STATS.list[id]) return null;
    const lv = statLv(village.stats, id);
    return lv < D.STATS.costs.length ? D.STATS.costs[lv] : null;
  }
  function buyStat(village, id) {
    if (!D.STATS.list[id]) return { ok: false, reason: 'unknown' };
    const cost = statCost(village, id);
    if (cost === null) return { ok: false, reason: 'maxed' };
    if (village.shells < cost) return { ok: false, reason: 'noShells', cost: cost };
    village.shells -= cost;
    if (!village.stats) village.stats = emptyStats();
    village.stats[id] = statLv(village.stats, id) + 1;
    return { ok: true, level: village.stats[id], cost: cost };
  }

  function tuneOf(tune) { return tune || D.TUNE_DEFAULT; }
  function baseMods() { return { dmgMul: 0, rateMul: 0, magMul: 0, reloadMul: 0, pierceAdd: 0, moveMul: 0 }; }
  function hubOpen(village) {
    if (!village) return false;
    const stats = cleanStats(village.stats);
    return (village.runs || 0) > 0 || (village.shells || 0) > 0 || (village.unlocked || []).length > 0 ||
      D.STATS.order.some(function (id) { return stats[id] > 0; }) || D.BUILD_FAC.some(function (id) { return ((village.fac || {})[id] || 0) > 0; }) ||
      D.HERO_ORDER.some(function (id) { return skillLvOf((village.skillLv || {})[id]) > 0; }) ||
      (village.bundles || []).length > 0;
  }
  function heroOpen(village, id) {
    if (id === D.HERO_DEFAULT) return true;
    if (id === 'puncta') return hubOpen(village);
    return !!village && (village.unlocked || []).indexOf(id) >= 0;
  }
  function heroPickable(village, id) { return !!(D.HEROES[id] && heroOpen(village, id)); }
  function crewFor(village, heroId) {
    return D.HERO_ORDER.filter(function (h) { return h !== heroId && (h === 'puncta' || heroOpen(village, h)); })
      .map(function (h) { return D.HEROES[h].comp; });
  }
  function crewOf(state) { return state.crew || ['sniper', 'gunner']; }   // a v0.8b run save had these two
  function heroPrice(village) {
    return D.HERO_PAID.some(function (h) { return !heroOpen(village, h); }) ? D.HERO_PRICE : null;
  }
  function unlockHero(village, id) {
    if (D.HERO_PAID.indexOf(id) < 0) return { ok: false, reason: 'unknown' };
    if (heroOpen(village, id)) return { ok: false, reason: 'open' };
    const cost = heroPrice(village);
    if (village.shells < cost) return { ok: false, reason: 'noShells', cost: cost };
    village.shells -= cost;
    village.unlocked = (village.unlocked || []).concat([id]);
    return { ok: true, cost: cost };
  }
  function buySkill(village, id) {
    if (!D.HEROES[id]) return { ok: false, reason: 'unknown' };
    if (!heroOpen(village, id)) return { ok: false, reason: 'shut' };
    const lv = skillLvOf((village.skillLv || {})[id]);
    if (lv >= 3) return { ok: false, reason: 'maxed' };
    if (village.shells < D.SKILL_PRICE) return { ok: false, reason: 'noShells', cost: D.SKILL_PRICE };
    village.shells -= D.SKILL_PRICE;
    village.skillLv = Object.assign({}, village.skillLv);
    village.skillLv[id] = lv + 1;
    return { ok: true, level: lv + 1, cost: D.SKILL_PRICE };
  }

  function bundleOf(id) {
    return D.BUNDLE_ORDER.filter(function (k) { return D.BUNDLES[k].passives.indexOf(id) >= 0 || D.BUNDLES[k].gears.indexOf(id) >= 0; })[0] || null;
  }
  function inStock(state, id) { const k = bundleOf(id); return !k || (state.bundles || []).indexOf(k) >= 0; }
  function buyBundle(village, id) {
    if (!D.BUNDLES[id]) return { ok: false, reason: 'unknown' };
    const have = village.bundles || [];
    if (have.indexOf(id) >= 0) return { ok: false, reason: 'open' };
    const cost = village.freeBundle > 0 ? 0 : D.BUNDLE_PRICE;
    if (village.shells < cost) return { ok: false, reason: 'noShells', cost: cost };
    village.shells -= cost;
    if (!cost) village.freeBundle--;
    village.bundles = have.concat([id]);
    return { ok: true, cost: cost };
  }

  function startScrap(fac, who) {
    return (fac && fac.farm >= 1 ? D.FACILITIES.farm.startMoney : 0) + (who && who.gun === 'pistol' ? D.HERO_START_SCRAP : 0);
  }
  function newRun(seed, tune, village, start) {
    start = start || {};
    const heroId = D.HEROES[start.hero] ? start.hero : D.HERO_DEFAULT;
    const who = D.HEROES[heroId];
    const fac = emptyFac();
    if (village && village.fac) for (const k of D.BUILD_FAC) fac[k] = village.fac[k] || 0;
    const zones = [];
    for (let i = 0; i < segCount(); i++) zones.push(null);
    zones[0] = 'home'; zones[zones.length - 1] = 'warm';
    const s = {
      v: D.SAVE_VERSION,
      seed: (seed === undefined || seed === null ? newSeed() : seed) >>> 0,
      runNo: village ? (village.runs || 0) + 1 : 1,
      day: 1,
      money: D.ECON.startMoney + startScrap(fac, who),
      wall: { bonus: 0, hp: 0 },
      hero: { guns: [who.gun], gun: who.gun, mods: baseMods(), up: 0 },   // up: see 'the held gun' below
      comps: [],
      equip: [{ id: who.card, lv: 1, paid: 0 }],
      slotCount: D.EQUIP.slotStart,
      heroId: heroId,
      crew: crewFor(village, heroId),
      repairDay: 0,
      shop: null,
      zones: zones,
      trail: new Array(segCount()).fill(null),   // the map node ids taken at rows 1..6
      charms: [],
      villagers: 0,
      fac: fac,
      segBuff: { reloadMul: 0, skillCut: 0, equipCut: 0, ammo: null },
      dayBuff: { fewerAir: false },
      night: null,
      ended: null,
      cheat: false,   // v0.7.5: true once the admin cheat window touched the run (never in bot / balance numbers)
      boxes: clamp(Math.floor(start.boxes) || 1, D.BOX.min, D.BOX.max),
      treeDays: clamp(Math.floor(start.treeDays !== undefined ? start.treeDays : ((village && village.treeDays) || 0)) || 0, 0, D.TREE.max),
      stBuff: {},
      stationOver: {},
      record: { kills: 0, earned: 0, retries: 0, killsByType: {}, elitesWon: 0, midBoss: false, arrived: false,
                daysWon: 0, battleSec: [], playSec: 0 },
    };
    s.hero.stats = cleanStats(village && village.stats);
    s.hero.skillLv = skillLvOf(village && village.skillLv && village.skillLv[heroId]);
    s.bundles = ((village && village.bundles) || []).slice();
    if (fac.fire >= 2 && s.crew.indexOf(start.comp) >= 0) s.comps = [{ type: start.comp, level: 1 }];
    s.wall.hp = wallMax(s, tune);
    return bindRun(s);
  }
  function wallMax(state, tune) {
    const base = tuneOf(tune).wallBaseHp;
    return Math.round(Math.max(Math.min(D.WALL.minMax, base), base + state.wall.bonus) * statMul(state.hero && state.hero.stats, 'wall'));
  }
  function heroMoveSpeed(state, tune) {
    const m = (state.hero && state.hero.mods) || {};
    return tuneOf(tune).heroSpeed * (1 + (m.moveMul || 0));
  }
  function heroGun(state, tune, gunId) {
    const id = gunId || state.hero.gun;
    const g = D.GUNS[id];
    const m = Object.assign(baseMods(), state.hero.mods);
    const sm = supportMods(state);   // passives count even with no equipment
    const tn = tuneOf(tune);
    const sleepCut = (state.segBuff && state.segBuff.reloadMul) || 0;
    const quickCut = hasCharm(state, 'quickHands') ? D.CHARMS.quickHands.reloadCut : 0;
    const st = state.hero.stats;   // v0.8b: vault stats (the driven person only)
    const mag = Math.ceil(g.mag * (1 + m.magMul + sm.magMul) - 1e-9);
    const dmgK = (1 + m.dmgMul + sm.dmgMul) * tn.bulletDmgMul * statMul(st, 'dmg');
    return KIT.gunStats(Object.assign({}, g, {
      id: id,
      dmg: g.dmg * dmgK,
      skillDmg: (g.skillDmg || g.dmg) * dmgK,   // what the skills are reckoned from (a slow heavy gun would multiply them)
      interval: g.interval / (1 + m.rateMul) * tn.fireIntervalMul / statMul(st, 'rate'),
      mag: statLv(st, 'mag') ? Math.max(1, Math.round(mag * statMul(st, 'mag') + 1e-9)) : mag,
      reload: Math.max(g.reload * D.RELOAD_FLOOR, g.reload / (1 + m.reloadMul + sm.reloadMul) * Math.max(0.3, 1 - sleepCut) * (1 - quickCut) * statReloadMul(st)),
      pierce: g.pierce + (m.pierceAdd || 0) + sm.pierceAdd + (statBonus(st, 'dmg') ? D.STATS.bonus.pierce : 0),
      crit: sm.crit, critMul: sm.critMul,
    }), state);
  }
  function companionStats(type, level) {
    const c = D.COMPANIONS[type];
    const lv = Math.max(1, Math.min(D.COMPANION_MAX_LEVEL, level));
    return Object.assign({ type: type, level: lv, name: c.name, who: c.who, aim: c.aim, range: c.range, spread: c.spread, speed: c.speed, pierce: c.pierce, push: c.push,
                           blast: c.blast || 0, burnTime: c.burnTime || 0 }, c.levels[lv - 1]);
  }
  function chargeCut(lv) {
    const cut = D.FACILITIES.yard.acts.charge.cdCut;
    return lv >= 1 ? cut[Math.min(lv, cut.length) - 1] : 0;
  }
  function heroChargeCut(lv, heroId) {
    const c = D.SKILL && D.SKILL[heroId];
    return chargeCut(lv) * (c && c.chargeK != null ? c.chargeK : 1);
  }

  function gunInfo(state) { return { id: state.hero.gun }; }
  function takeGun(state, id) {
    const h = state.hero;
    h.gun = id; h.guns = [id]; h.up = 0;
  }
  function cardById(id) {
    for (const c of D.CARDS) if (c.id === id) return c;
    return null;
  }

  function cardEligible(state, card, tune) {
    if (!inStock(state, card.id)) return false;
    if (card.needFac) for (const k in card.needFac) if (((state.fac && state.fac[k]) || 0) < card.needFac[k]) return false;
    if (card.kind === 'companion') {
      const c = state.comps.find(function (x) { return x.type === card.comp; });
      if (c) return c.level < D.COMPANION_MAX_LEVEL;
      return state.comps.length < D.COMPANION_MAX && crewOf(state).indexOf(card.comp) >= 0;   // both seats taken: only those two
    }
    if (card.kind === 'attack' || card.kind === 'support') {   // equipment: a level-3 card in a slot is never offered again
      const e = slotOf(state, card.id);
      return !e || e.lv < D.EQUIP.levelMax;
    }
    return false;
  }
  function rarityWeights(state) {
    const add = (state && state.seed !== undefined) ? (D.ZONES[zoneOf(state, state.day)].rarityAdd || {}) : {};
    const wl = (state && state.fac && state.fac.workshop) || 0;
    const wsAdd = (wl > 0 && D.FACILITIES.workshop.rarityAdd && D.FACILITIES.workshop.rarityAdd[wl - 1]) || {};
    const w = {};
    for (const r of D.RARITY_ORDER) w[r] = D.RARITY[r].weight + (add[r] || 0) + (wsAdd[r] || 0);
    return w;
  }

  function drawShop(state, tune) {
    const rerolls = state.shop ? state.shop.rerolls : 0;
    const rng = makeRng(hashSeed(state.seed, 'shop', state.day, rerolls));
    const w = rarityWeights(state);
    const n = shopCardCount(state);
    const picks = new Array(n).fill(null);
    function open(filter) {
      return D.CARDS.filter(function (c) { return filter(c) && picks.indexOf(c.id) < 0 && cardEligible(state, c, tune); });
    }
    function any(list) { return list.length ? list[Math.floor(rng() * list.length)].id : null; }
    const compDays = D.SHOP.companionDays[state.comps.length];
    if (n > 2 && compDays && compDays.indexOf(state.day) >= 0) {
      const comps = open(function (c) { return c.kind === 'companion'; });
      const fresh = comps.filter(function (c) { return !state.comps.some(function (x) { return x.type === c.comp; }); });
      picks[2] = any(fresh.length ? fresh : comps);
    }
    for (let i = 0; i < n; i++) {
      if (picks[i]) continue;
      const pool = open(function () { return true; });
      if (!pool.length) continue;
      const rar = D.RARITY_ORDER
        .filter(function (r) { return pool.some(function (c) { return c.rarity === r; }); })
        .map(function (r) { return [r, w[r]]; });
      const r = weightedPick(rng, rar);
      picks[i] = any(pool.filter(function (c) { return c.rarity === r; }));
    }
    return picks.filter(Boolean);
  }
  function openShop(state, tune) {
    state.shop = { cards: [], rerolls: 0, bought: false };
    state.shop.cards = drawShop(state, tune);
    state.shop.passive = drawShopPassive(state);
    return state.shop;
  }
  function drawShopPassive(state) {
    const pool = D.CHARM_ORDER.filter(function (id) { return !hasCharm(state, id) && inStock(state, id); });
    return pool.length ? shuffle(makeRng(hashSeed(state.seed, 'shopPassive', state.day)), pool)[0] : null;
  }
  function buyPassive(state, tune) {
    const s = state.shop;
    if (!s || !s.passive) return { ok: false, reason: 'notOffered' };
    if (s.passiveSold || hasCharm(state, s.passive)) return { ok: false, reason: 'bought' };
    if (state.money < D.SHOP.passivePrice) return { ok: false, reason: 'noMoney' };
    state.money -= D.SHOP.passivePrice;
    giveCharm(state, s.passive, tune);
    s.passiveSold = true;
    s.sold = s.sold || (s.bought ? s.cards.slice() : []);   // ought with no list means every card is taken
    s.bought = true;
    return { ok: true, cost: D.SHOP.passivePrice, charm: s.passive };
  }
  function rerollCost(state) {
    const n = state.shop ? state.shop.rerolls : 0;
    return D.SHOP.rerollBase + D.SHOP.rerollStep * n;
  }
  function reroll(state, tune) {
    if (!state.shop) return { ok: false, reason: 'noShop' };
    const cost = rerollCost(state);
    if (state.money < cost) return { ok: false, reason: 'noMoney' };
    state.money -= cost;
    state.shop.rerolls += 1;
    state.shop.cards = drawShop(state, tune);
    state.shop.sold = [];   // the new cards are all on sale
    return { ok: true, cost: cost };
  }
  function shopSold(state, cardId) {
    const s = state.shop;
    if (!s) return false;
    return (s.sold || (s.bought ? s.cards : [])).indexOf(cardId) >= 0;
  }
  function supplyOpen(state) { return state.day >= D.SUPPLY.fromDay && state.day < D.DAYS_TOTAL; }
  function supplyOn(state, id) { return !!(state.supply && state.supply.on[id]); }
  function supplyPrice(state, id) {
    return D.SUPPLY.priceBase + D.SUPPLY.priceStep * ((state.supply && state.supply.count[id]) || 0);
  }
  function buySupply(state, id) {
    if (!state.shop) return { ok: false, reason: 'noShop' };
    if (D.SUPPLY.order.indexOf(id) < 0 || !supplyOpen(state)) return { ok: false, reason: 'notOffered' };
    if (supplyOn(state, id)) return { ok: false, reason: 'supplyOn' };
    const price = supplyPrice(state, id);
    if (state.money < price) return { ok: false, reason: 'noMoney' };
    const s = state.supply || (state.supply = { on: {}, count: {} });
    state.money -= price;
    s.on[id] = true;
    s.count[id] = (s.count[id] || 0) + 1;
    return { ok: true, cost: price };
  }
  function rarityOdds(state) {
    const w = rarityWeights(state);
    let total = 0;
    for (const r of D.RARITY_ORDER) total += w[r];
    return D.RARITY_ORDER.map(function (r) { return { rarity: r, name: D.RARITY[r].name, pct: Math.round(w[r] / total * 100) }; });
  }

  function companionBuyMode(state, card) {
    const c = state.comps.find(function (x) { return x.type === card.comp; });
    if (c) return c.level < D.COMPANION_MAX_LEVEL ? 'levelUp' : 'maxed';
    return state.comps.length < D.COMPANION_MAX ? 'hire' : 'replace';
  }

  function addMods(mods, add, sign) {
    for (const k in add) mods[k] = round6((mods[k] || 0) + sign * add[k]);
  }

  function buyCard(state, cardId, tune, opts) {
    opts = opts || {};
    const shop = state.shop;
    if (!shop) return { ok: false, reason: 'noShop' };
    if (shopSold(state, cardId)) return { ok: false, reason: 'bought' };
    if (shop.cards.indexOf(cardId) < 0) return { ok: false, reason: 'notOffered' };
    const card = cardById(cardId);
    if (!card) return { ok: false, reason: 'notOffered' };
    if (!cardEligible(state, card, tune)) return { ok: false, reason: 'ineligible' };
    const mode = buyMode(state, card);
    if (mode === 'maxed') return { ok: false, reason: 'ineligible' };
    const price = cardPrice(state, card);   // v0.7: the greenhouse's free card makes the next buy 0
    const idx = opts.replaceIndex;
    let refund = 0, removed = null;
    if (mode === 'replace') {
      const list = card.kind === 'companion' ? state.comps : state.equip;
      if (typeof idx !== 'number' || idx < 0 || idx >= list.length) {
        let best = 0;
        if (card.kind !== 'companion') for (const e of state.equip) best = Math.max(best, refundOf(e));
        if (state.money + best < price) return { ok: false, reason: 'noMoney' };
        return { ok: false, reason: 'needReplace', needReplace: true };
      }
      if (card.kind !== 'companion') refund = refundOf(state.equip[idx]);
      if (state.money + refund < price) return { ok: false, reason: 'noMoney' };
    } else if (state.money < price) {
      return { ok: false, reason: 'noMoney' };
    }

    if (card.kind === 'companion') {
      if (mode === 'replace') { removed = state.comps[idx].type; state.comps[idx] = { type: card.comp, level: 1 }; }
      else if (mode === 'levelUp') {
        const c = state.comps.find(function (x) { return x.type === card.comp; });
        c.level = Math.min(D.COMPANION_MAX_LEVEL, c.level + 1);
      } else state.comps.push({ type: card.comp, level: 1 });   // hire
    } else if (mode === 'levelUp') {
      const e = slotOf(state, card.id);
      e.lv = Math.min(D.EQUIP.levelMax, e.lv + 1);
      e.paid += price;
    } else if (mode === 'replace') {
      removed = state.equip[idx].id;
      state.equip[idx] = { id: card.id, lv: 1, paid: price };
    } else {   // 'equip' (a free slot)
      state.equip.push({ id: card.id, lv: 1, paid: price });
    }
    state.money += refund - price;
    if (state.stBuff && state.stBuff.freeCard) state.stBuff.freeCard = false;
    shop.sold = (shop.sold || []).concat(cardId);
    shop.bought = true;
    const out = { ok: true, mode: mode, card: card };
    if (mode === 'replace') { out.refund = refund; out.removed = removed; }   // removed = card id (equipment) or companion type
    return out;
  }
  function buyReplace(state, cardId, slotIndex, tune) { return buyCard(state, cardId, tune, { replaceIndex: slotIndex }); }
  function buyMode(state, card) {
    if (card.kind === 'companion') return companionBuyMode(state, card);
    const e = slotOf(state, card.id);
    if (e) return e.lv < D.EQUIP.levelMax ? 'levelUp' : 'maxed';
    return state.equip.length < state.slotCount ? 'equip' : 'replace';
  }

  function slotOf(state, cardId) {
    if (!state.equip) return null;
    for (const e of state.equip) if (e.id === cardId) return e;
    return null;
  }
  function refundOf(entry) { return Math.floor((entry.paid || 0) * D.EQUIP.refundFrac); }
  function slotCountFor(lastWonDay) {
    let n = D.EQUIP.slotStart;
    for (const d of D.EQUIP.slotAddDays) if (d <= lastWonDay) n += 1;
    return Math.min(D.EQUIP.slotMax, n);
  }
  function equipEffect(card, lv) {
    lv = Math.max(1, Math.min(D.EQUIP.levelMax, Math.floor(lv || 1)));
    const eff = Object.assign({}, card.eff);
    let interval = card.interval === undefined ? null : card.interval;
    if (card.scale === 'mul') {
      for (const k of (card.scaleKeys || [])) {
        if (typeof eff[k] !== 'number') continue;
        eff[k] = round6(eff[k] * D.EQUIP.levelMul[lv - 1]);
        if ((card.intKeys || []).indexOf(k) >= 0) eff[k] = Math.round(eff[k]);
      }
    } else if (card.scale === 'faster' && interval !== null) {
      interval = round6(interval * D.EQUIP.levelFaster[lv - 1]);
    }
    return { interval: interval, eff: eff, lv: lv };
  }
  function equipIntervalMul(state) {
    const fuel = (state.segBuff && state.segBuff.equipCut) || 0;
    const charm = hasCharm(state, 'tuneUp') ? D.CHARMS.tuneUp.intervalCut : 0;
    return Math.max(D.EQUIP.intervalMulMin, round6(1 - fuel - charm));
  }
  function equipStats(state) {
    const mul = equipIntervalMul(state);
    const out = [];
    (state.equip || []).forEach(function (e, i) {
      const card = cardById(e.id);
      if (!card) return;
      const x = equipEffect(card, e.lv);
      const pair = pairOn(state, e.id);
      out.push({ slot: i, id: e.id, lv: x.lv, card: card, kind: card.kind, tags: card.tags || [], pair: pair,
                 interval: x.interval === null ? null : round6(x.interval * mul * (pair ? D.PAIR_MUL[e.id] : 1)), eff: x.eff });
    });
    return out;
  }
  function pairOn(state, cardId) {
    const type = D.PAIRS[cardId];
    if (!type) return false;
    return state.heroId === D.COMPANIONS[type].who || (state.comps || []).some(function (m) { return m.type === type; });
  }
  function supportMods(state) {
    const m = { dmgMul: 0, magMul: 0, reloadMul: 0, pierceAdd: 0, crit: 0, critMul: 1, regen: 0, fenceRegen: 0 };
    const add = function (eff) {
      m.dmgMul += eff.dmgMul || 0; m.magMul += eff.magMul || 0; m.reloadMul += eff.reloadMul || 0;
      m.pierceAdd += eff.pierce || 0;
      m.crit += eff.crit || 0; if (eff.critMul) m.critMul = Math.max(m.critMul, eff.critMul);
      m.regen += eff.regen || 0; m.fenceRegen += eff.fenceRegen || 0;
    };
    for (const id of state.charms || []) { const c = D.CHARMS[id]; if (c && c.eff) add(c.eff); }
    for (const e of (state.equip || [])) {
      const card = cardById(e.id);
      if (card && card.kind === 'support') add(equipEffect(card, e.lv).eff);
    }
    for (const k in m) m[k] = round6(m[k]);
    return m;
  }
  function gearLayout(ids) {
    const AR = D.ART, n = ids.length;
    const row = ids.indexOf('harpoonL') >= 0 ? D.GEAR_ROPE_ROW : D.GEAR_STRAIGHT;
    const straight = function (id) { return row.indexOf(id) >= 0; };
    const rank = function (id) { return straight(id) ? row.indexOf(id) : id === 'grenade' ? 5 : 10; };
    const order = ids.map(function (id, i) { return i; }).sort(function (a, b) { return rank(ids[a]) - rank(ids[b]) || a - b; });
    const gun = n > 0 && straight(ids[order[0]]);   // only a gun goes out to the very end; other gear stays clear of the end plate
    const x0 = D.FIELD.carRightX - (gun ? AR.gearGunRear : AR.gearRear);
    const body = function (id) { return D.GEAR_BODY[id] || D.GEAR_BODY.default; };
    const want = [], open = [];
    let total = 0, nOpen = 0;
    for (let k = 1; k < n; k++) {
      const front = ids[order[k - 1]], next = ids[order[k]];
      want.push(body(front)[0] + body(next)[1]);
      open.push(!(straight(front) && straight(next)));
      total += want[k - 1];
      if (open[k - 1]) nOpen++;
    }
    const avail = x0 - AR.gearMinX, scale = total > avail ? avail / total : 1, share = nOpen ? Math.max(0, avail - total) / nOpen : 0;
    const back = [0];
    for (let k = 1; k < n; k++) {
      const w = want[k - 1], gap = open[k - 1] ? Math.min(Math.max(w, AR.gearStep), w + share) : w;
      back.push(back[k - 1] + gap * scale);
    }
    const out = [];
    order.forEach(function (i, k) {
      const id = ids[i], off = D.GEAR_OFF[id] || D.GEAR_OFF.default;
      const x = x0 - back[k], lift = 0, y = D.FIELD.deckY + AR.gearBottom;
      out[i] = { x: x, y: y, lift: lift, muzzle: { x: Math.round(x + off[0]), y: Math.round(y + off[1]) } };
    });
    return out;
  }
  function gearPictureDx(id, x) {
    const L = D.ART.gearLegRoom[id];
    let dx = 0;
    if (!L) return dx;
    for (const slot of D.FIELD.companionSlotsX) {
      const edge = slot - L.boot;
      if (x - L.half < edge && x + L.half > slot) dx = Math.max(dx, Math.round(edge - (x - L.half)));
    }
    return dx;
  }
  function repair(state, tune) {
    if (state.repairDay === state.day) return { ok: false, reason: 'used' };
    const max = wallMax(state, tune);
    if (state.wall.hp >= max) return { ok: false, reason: 'full' };
    const cost = repairCostOf(state);
    if (state.money < cost) return { ok: false, reason: 'noMoney' };
    const healed = Math.min(max - state.wall.hp, Math.round(max * D.EQUIP.repairFrac));
    state.money -= cost;
    state.wall.hp += healed;
    state.repairDay = state.day;
    return { ok: true, cost: cost, healed: healed };
  }

  function judgeDay(s) {
    if (s.wallHp <= 0) return 'lose';
    if (s.tripFrac >= 1 && !s.bossAlive && (s.arriveT || 0) >= D.TRIP.arriveSlowSec) return 'win';
    return null;
  }

  function killValueOf(type) { return roleOf(type) === 'swarm' ? D.ECON.killValue.swarm : D.ECON.killValue.tough; }
  function fightScrap(state, b) {
    let all = b.spawnedValue;
    for (let i = b.spawnIdx; i < b.total; i++) if (!b.pulled[i]) all += killValueOf(b.spawns[i].type) * (b.heavy && b.spawns[i].type === b.heavy.type ? b.heavy.share : 1);
    let n = all > 0 ? Math.round(D.ECON.killShareMax * Math.max(0, Math.min(1, b.killedValue / all))) : 0;
    if (hasCharm(state, 'pearlKill')) n += Math.min(D.CHARMS.pearlKill.cap, Math.floor(b.kills / D.CHARMS.pearlKill.every));
    return n;
  }
  function settleDay(state, result, tune) {
    const lines = [];
    const rec = state.record;
    const day = state.day;
    const kind = dayKind(day, boxesOf(state));
    let gained = 0;
    function add(line) { lines.push(line); gained += line.amount; }
    let killCount = 0, countedValue = 0;
    for (const t of D.ENEMY_ORDER) {
      const n = (result.killsByType && result.killsByType[t]) || 0;
      if (!n) continue;
      killCount += n;
      rec.killsByType[t] = (rec.killsByType[t] || 0) + n;
      countedValue += n * killValueOf(t);
    }
    let killedValue = result.killedValue, spawnedValue = result.spawnedValue;
    if (typeof killedValue !== 'number') killedValue = countedValue;
    if (typeof spawnedValue !== 'number') {
      spawnedValue = 0;
      for (const sp of spawnsFor(state, day, tune)) spawnedValue += killValueOf(sp.type);
    }
    const ratio = spawnedValue > 0 ? Math.max(0, Math.min(1, killedValue / spawnedValue)) : 0;
    add({ key: 'settle.win', amount: D.ECON.fare });
    add({ key: 'settle.killShare', count: killCount, pct: Math.round(ratio * 100), amount: Math.round(D.ECON.killShareMax * ratio) });
    const boss = D.BOSS_DAYS[day];
    if (kind === 'elite') add({ key: 'settle.eliteDay', amount: D.ECON.eliteBonus });
    if (kind === 'boss') add({ key: 'settle.bossDay', amount: D.ECON.bossBonus });
    const sack = Math.min(D.CHARMS.pearlKill.cap, Math.floor(killCount / D.CHARMS.pearlKill.every));
    if (hasCharm(state, 'pearlKill') && sack > 0) add({ key: 'settle.pearlKill', count: killCount, amount: sack });
    const fellAway = Math.max(0, Math.floor(result.fellAway || 0));
    if (fellAway) lines.push({ key: 'settle.fellAway', count: fellAway, amount: 0 });
    const damage = Math.max(0, Math.round(result.wallHpStart - result.wallHpEnd));
    if (damage === 0) add({ key: 'settle.noDamage', amount: D.ECON.noDamageBonus });
    const zone = zoneOf(state, day);
    const pm = D.ZONES[zone].pearlMul || 1;
    if (pm > 1) {
      const zb = Math.round(lines.reduce((sum, l) => sum + (l.key === 'settle.win' || l.key === 'settle.killShare' ? l.amount : 0), 0) * (pm - 1));
      if (zb > 0) add({ key: 'settle.zone', zone: zone, amount: zb });
    }
    if (inTreeRoad(state, day)) {
      const tb = Math.round(gained * (D.TREE.scrapMul - 1));
      if (tb > 0) add({ key: 'settle.treeRoad', amount: tb });
    }
    const folk = state.villagers || 0;
    if (folk > 0) add({ key: 'settle.folk', count: folk, amount: D.GUESTS.raft.pay * folk });
    state.money += gained;
    rec.earned += gained;
    rec.kills += killCount;

    const max = wallMax(state, tune);
    let hp = Math.max(0, Math.min(max, Math.round(result.wallHpEnd)));
    const hpEnd = hp;
    hp = KIT.mend(state, tune, hp, max);   // 정차할 때, 돈 받는 수리 전에 (패시브)
    if (hp > hpEnd) lines.push({ key: 'settle.patchKit', amount: 0, healed: hp - hpEnd });   // 값 없이 고쳐진 몫도 정산에 보인다
    const missing = max - hp;
    const hpPer = repairHpPerCoin(state);
    const need = Math.ceil(missing / hpPer);
    const cap = Math.round(D.ECON.repairCapPerDay * (stActive(state, 'tank', day) ? D.STATION.tank.repairMul : 1));
    const pay = Math.max(0, Math.min(need, cap, state.money));
    const healed = Math.min(missing, pay * hpPer);
    state.money -= pay;
    hp += healed;
    if (missing > 0) lines.push({ key: 'settle.repair', amount: -pay, missing: missing, healed: healed, short: pay < Math.min(need, cap) });
    state.wall.hp = hp;
    KIT.stop(state, tune);   // 정차할 때 (패시브)

    let slotGain = 0;
    if (D.EQUIP.slotAddDays.indexOf(day) >= 0 && state.slotCount < D.EQUIP.slotMax) { state.slotCount += 1; slotGain = 1; }

    rec.daysWon = (rec.daysWon || 0) + 1;
    if (kind === 'elite') rec.elitesWon = (rec.elitesWon || 0) + 1;
    if (boss === 'digger' || (kind === 'boss' && day < D.DAYS_TOTAL)) rec.midBoss = true;
    if (day >= D.DAYS_TOTAL) rec.arrived = true;
    if (typeof result.timeSec === 'number' && isFinite(result.timeSec)) {
      if (!rec.battleSec) rec.battleSec = [];
      rec.battleSec.push(Math.round(result.timeSec * 10) / 10);
    }
    state.dayBuff = { fewerAir: false };
    if (state.supply) state.supply.on = {};   // the loaded supplies were for this fight
    return { lines: lines, gained: gained, paid: pay, damage: damage, money: state.money,
             slotGain: slotGain, slotCount: state.slotCount };
  }

  function afterSettle(state) {
    if (state.day >= D.DAYS_TOTAL) return 'final';
    return dayKind(state.day, boxesOf(state)) === 'normal' ? 'shop' : 'charm';
  }
  function afterCharm(state) { return isNightAfter(state.day) ? 'night' : 'shop'; }
  function afterLose() { return 'final'; }

  function isFinalDay(state) { return state.day >= D.DAYS_TOTAL; }
  function advanceDay(state) {
    state.day = Math.min(D.DAYS_TOTAL, state.day + 1);
    state.shop = null;
    settleRoute(state, segOf(state.day));
    return state;
  }
  function jumpToDay(state, target) {
    target = clampDay(target);
    if (target <= state.day) return state;
    state.record.daysWon = (state.record.daysWon || 0) + (target - state.day);
    state.day = target;
    settleRoute(state, segOf(target));
    state.shop = null; state.night = null; state.dayBuff = { fewerAir: false };
    state.slotCount = Math.max(state.slotCount || D.EQUIP.slotStart, slotCountFor(target - 1));
    return state;
  }

  function daySnapshot(state) { const s = clone(state); s.shop = null; return s; }
  function retryDay(snapshot) {
    snapshot.record.retries += 1;
    return clone(snapshot);
  }

  function drawCharms(state) {
    const pool = D.CHARM_ORDER.filter(function (id) { return !hasCharm(state, id) && inStock(state, id); });
    const rng = makeRng(hashSeed(state.seed, 'charm', state.day));
    return shuffle(rng, pool).slice(0, D.CHARM_PICKS);
  }
  function giveCharm(state, id, tune) {
    state.charms.push(id);
    if (id === 'thickWall') {
      state.wall.bonus += D.CHARMS.thickWall.maxAdd;
      state.wall.hp = Math.min(wallMax(state, tune), state.wall.hp + D.CHARMS.thickWall.heal);
    }
  }
  function pickCharm(state, id, tune) {
    if (!D.CHARMS[id]) return { ok: false, reason: 'unknown' };
    if (hasCharm(state, id)) return { ok: false, reason: 'owned' };
    if (drawCharms(state).indexOf(id) < 0) return { ok: false, reason: 'notOffered' };
    giveCharm(state, id, tune);
    return { ok: true, charm: id };
  }

  function swapOffer(state) {
    const seg = state.night ? state.night.seg : segOf(state.day);
    return shuffle(makeRng(hashSeed(state.seed, 'swap', seg)), D.CHARM_ORDER.slice())
      .filter(function (id) { return !hasCharm(state, id) && inStock(state, id); }).slice(0, D.CHARM_PICKS);
  }
  function dropCharm(state, id, tune) {
    state.charms.splice(state.charms.indexOf(id), 1);
    if (id === 'thickWall') {
      state.wall.bonus -= D.CHARMS.thickWall.maxAdd;
      state.wall.hp = Math.min(wallMax(state, tune), state.wall.hp);
    }
  }

  function lootKind(state) {
    const K = KIT.guns[state.hero.gun];
    if (state.day === D.LOOT.gunDay && KIT.gunsOf(state.heroId || D.HERO_DEFAULT).length) return 'gun';
    if (state.day === D.LOOT.upDay && K && K.ups && !state.hero.up) return 'up';
    return 'passive';
  }
  function drawLoot(state) {
    const kind = lootKind(state);
    if (kind === 'gun') return KIT.gunsOf(state.heroId || D.HERO_DEFAULT).slice();
    if (kind === 'up') return ['up1', 'up2'];
    return drawCharms(state);
  }
  function pickLoot(state, id, tune) {
    const kind = lootKind(state);
    if (kind === 'passive') return pickCharm(state, id, tune);
    if (drawLoot(state).indexOf(id) < 0) return { ok: false, reason: 'notOffered' };
    if (kind === 'gun') takeGun(state, id);
    else state.hero.up = id === 'up2' ? 2 : 1;
    return { ok: true, kind: kind, id: id };
  }

  function facBuilt(state, facId) {
    const f = D.FACILITIES[facId];
    if (!f) return false;
    return !!f.base || ((state.fac && state.fac[facId]) || 0) >= 1;
  }
  function guestFor(seed, seg) {
    const order = shuffle(makeRng(hashSeed(seed, 'guestOrder')), D.GUEST_ORDER.slice());
    const k = order.length;
    return order[(((seg - 2) % k) + k) % k];   // the first stop opens segment 2
  }
  function merchantLoss(state, tune) {
    const floor = Math.min(0, D.WALL.minMax - tuneOf(tune).wallBaseHp);
    return Math.max(0, state.wall.bonus - Math.max(state.wall.bonus - D.GUESTS.merchant.wallMaxLoss, floor));
  }
  function enterNight(state) {
    const seg = segOf(state.day) + 1;
    state.night = { seg: seg, lanterns: D.NIGHT.lanterns, used: {}, guest: guestFor(state.seed, seg), guestDone: false,
                    scouted: false, route: null };
    state.segBuff = { reloadMul: 0, skillCut: 0, equipCut: 0, ammo: null };
    bindRun(state);
    return state.night;
  }
  function nightActions(state, tune) {
    const out = [];
    const n = state.night;
    for (const f of D.FAC_ORDER) {
      if (!facBuilt(state, f)) continue;
      const acts = D.FACILITIES[f].acts || {};
      for (const a in acts) {
        const free = !!acts[a].free;
        let reason = null;
        if (!n) reason = 'noNight';
        else if (!free && n.used[f]) reason = 'used';
        else if (!free && n.lanterns <= 0) reason = 'noLanterns';
        else if (f === 'sail' && a === 'heal' && state.wall.hp >= wallMax(state, tune)) reason = 'fullHp';
        else if (f === 'fire' && !state.comps.some(function (c) { return c.level < D.COMPANION_MAX_LEVEL; })) reason = 'noComp';
        else if (f === 'workshop' && !state.charms.length) reason = 'noPassive';
        out.push({ fac: f, act: a, free: free, enabled: !reason, reason: reason });
      }
    }
    return out;
  }
  function nightAct(state, facId, actId, arg, tune) {
    const n = state.night;
    if (!n) return { ok: false, reason: 'noNight' };
    if (facId === 'station') return stationAct(state, arg, tune);   // v0.7: the stop's own building (1 lantern, once per stop)
    const f = D.FACILITIES[facId];
    if (!f || !f.acts || !f.acts[actId]) return { ok: false, reason: 'unknown' };
    if (!facBuilt(state, facId)) return { ok: false, reason: 'notBuilt' };
    const act = f.acts[actId];
    if (n.used[facId]) return { ok: false, reason: 'used' };
    if (n.lanterns <= 0) return { ok: false, reason: 'noLanterns' };
    const out = { ok: true };
    const lv = (state.fac && state.fac[facId]) || 0;
    if (facId === 'hut') {
      state.segBuff.reloadMul = round6((state.segBuff.reloadMul || 0) + act.reloadCut);
    } else if (facId === 'sail') {
      const max = wallMax(state, tune);
      if (actId === 'heal' && state.wall.hp >= max) return { ok: false, reason: 'fullHp' };
      if (actId === 'heal') state.wall.hp = Math.min(max, state.wall.hp + Math.round(max * act.healFrac));
      else { state.wall.bonus += act.maxAdd; state.wall.hp = Math.min(wallMax(state, tune), state.wall.hp + act.maxAdd); }
    } else if (facId === 'tower') {   // the ammo car: the hero's bullets until the next station
      if (D.AMMO_ORDER.indexOf(arg) < 0) return { ok: false, reason: 'badArg' };
      state.segBuff.ammo = arg;
      out.ammo = arg;
    } else if (facId === 'blow') {
      state.segBuff.equipCut = D.EQUIP.fuelCut;   // 'fuel': equipment intervals -15% for the next segment
      out.cut = D.EQUIP.fuelCut;
    } else if (facId === 'workshop') {
      const p = String(arg || '').split(',');
      if (!hasCharm(state, p[0]) || swapOffer(state).indexOf(p[1]) < 0) return { ok: false, reason: 'badArg' };
      dropCharm(state, p[0], tune);
      giveCharm(state, p[1], tune);
      out.give = p[0]; out.take = p[1];
    } else if (facId === 'yard') {   // 충전칸: the driven person's skill comes back sooner until the next station
      state.segBuff.skillCut = chargeCut(lv);
      out.cut = state.segBuff.skillCut;
    } else if (facId === 'farm') {
      const g = act.scrap[Math.max(1, lv) - 1];   // the argument is ignored since v0.4 (only scrap now)
      state.money += g; out.scrap = g;
    } else if (facId === 'fire') {
      if (!state.comps.some(function (c) { return c.level < D.COMPANION_MAX_LEVEL; })) return { ok: false, reason: 'noComp' };
      const c = state.comps[arg];
      if (typeof arg !== 'number' || !c || c.level >= D.COMPANION_MAX_LEVEL) return { ok: false, reason: 'badArg' };
      c.level += 1;
    } else {
      return { ok: false, reason: 'unknown' };
    }
    n.lanterns -= 1;
    n.used[facId] = true;
    return out;
  }
  function guestAct(state, choice, arg, tune) {
    const n = state.night;
    if (!n) return { ok: false, reason: 'noNight' };
    if (n.guestDone) return { ok: false, reason: 'done' };
    if (choice !== 'accept') { n.guestDone = true; return { ok: true, declined: true }; }
    const g = n.guest;
    const G = D.GUESTS[g];
    const out = { ok: true, guest: g };
    if (g === 'raft') {
      if (state.money < G.cost) return { ok: false, reason: 'noMoney' };
      state.money -= G.cost;
      state.villagers = (state.villagers || 0) + G.villagers;
    } else if (g === 'whaleTown') {
      if (!state.equip || !state.equip.length) return { ok: false, reason: 'noCard' };
      let idx = 0;
      if (typeof arg === 'number') {
        if (arg < 0 || arg >= state.equip.length) return { ok: false, reason: 'noCard' };
        idx = arg;
      } else {
        for (let i = 1; i < state.equip.length; i++) if (state.equip[i].paid < state.equip[idx].paid) idx = i;
      }
      const pool = D.CHARM_ORDER.filter(function (id) { return !hasCharm(state, id) && inStock(state, id); });
      if (!pool.length) return { ok: false, reason: 'noCharm' };
      const charm = pool[hashSeed(state.seed, 'guestCharm', n.seg) % pool.length];
      const removed = state.equip.splice(idx, 1)[0];   // no refund
      giveCharm(state, charm, tune);
      out.card = removed.id; out.slot = idx; out.charm = charm;
    } else if (g === 'kite') {
      if (n.lanterns <= 0) return { ok: false, reason: 'noLanterns' };   // looking for it takes stop time
      n.lanterns -= 1;
      state.dayBuff = { fewerAir: true };
    } else if (g === 'merchant') {
      if (merchantLoss(state, tune) <= 0) return { ok: false, reason: 'wallFloor' };
      state.money += G.pearls;
      const base = tuneOf(tune).wallBaseHp;
      state.wall.bonus = Math.max(state.wall.bonus - G.wallMaxLoss, Math.min(0, D.WALL.minMax - base));
      state.wall.hp = Math.min(wallMax(state, tune), state.wall.hp);
    } else {
      return { ok: false, reason: 'unknown' };
    }
    n.guestDone = true;
    return out;
  }
  function departNight(state) {
    const n = state.night;
    if (n) settleRoute(state, n.seg);
    state.night = null;
    advanceDay(state);
    return state;
  }

  function starShells(o) {
    const S = D.SHELLS;
    return Math.max(0, S.perDay * Math.max(0, o.daysSurvived || 0) + S.perElite * Math.max(0, o.elitesWon || 0) +
      (o.midBoss ? S.midBoss : 0) + (o.arrived ? S.arrival : 0) + Math.floor(Math.max(0, o.pearls || 0) / S.pearlDiv));
  }
  function finalSettle(state, outcome) {
    const rec = state.record;
    const S = D.SHELLS;
    const arrived = outcome === 'arrive' && !!rec.arrived;
    const o = { daysSurvived: rec.daysWon || 0, elitesWon: rec.elitesWon || 0, midBoss: !!rec.midBoss, arrived: arrived, pearls: state.money };
    const lines = [
      { key: 'final.days', n: o.daysSurvived, shells: S.perDay * o.daysSurvived },
      { key: 'final.elites', n: o.elitesWon, shells: S.perElite * o.elitesWon },
      { key: 'final.midBoss', n: o.midBoss ? 1 : 0, shells: o.midBoss ? S.midBoss : 0 },
      { key: 'final.arrival', n: arrived ? 1 : 0, shells: arrived ? S.arrival : 0 },
      { key: 'final.pearls', n: Math.max(0, state.money), shells: Math.floor(Math.max(0, state.money) / S.pearlDiv) },
    ];
    let battleSec = 0;
    for (const t of (rec.battleSec || [])) battleSec += t;
    let shells = starShells(o);
    const boxes = boxesOf(state);
    const tokMul = boxMul(boxes).token;
    if (tokMul !== 1) {
      const total = Math.round(shells * tokMul);
      lines.push({ key: 'final.boxes', n: boxes, mul: tokMul, shells: total - shells });
      shells = total;
    }
    return { outcome: arrived ? 'arrive' : 'lose', lines: lines, shells: shells, kills: rec.kills || 0, boxes: boxes,
             daysWon: o.daysSurvived, day: state.day, battleSec: Math.round(battleSec * 10) / 10, playSec: rec.playSec || 0,
             text: arrived ? 'final.arriveText' : 'final.loseText' };
  }
  const ROAD_RANK = { home: 0, sand: 1, storm: 2, star: 2, warm: 2 };
  function roadFromBest(best) {   // an old save knows the furthest day only, so count the stretches
    const won = (best && best.day) || 0;
    return { rank: won > 0 ? Math.min(2, segOf(Math.min(D.DAYS_TOTAL, won + 1)) - 1) : 0, arrivals: (best && best.arrivals) || 0 };
  }
  function runRank(state) {
    if (!state || state.cheat) return 0;
    let rank = 0;
    for (let s = 1; s <= segOf(state.day); s++) rank = Math.max(rank, ROAD_RANK[zoneOf(state, (s - 1) * D.SEG_DAYS + 1)] || 0);
    return rank;
  }
  function markRoad(village, state) {
    const road = village.road || (village.road = roadFromBest(village.best)), rank = runRank(state);
    if (rank <= road.rank) return false;
    road.rank = rank;
    return true;
  }
  function titleZone(village, saved) {
    const road = village.road || roadFromBest(village.best);
    return road.arrivals > 0 ? D.TITLE.zoneReached : D.TITLE.zones[Math.max(road.rank, runRank(saved))];
  }
  function finishRun(village, state, outcome) {
    const fin = finalSettle(state, outcome);
    if (state.ended) return { shells: 0, lines: fin.lines, village: village, final: fin, already: true };
    state.ended = fin.outcome;
    village.shells += fin.shells;
    village.runs = (village.runs || 0) + 1;
    for (const g of state.hero.guns) if (D.GUNS[g] && village.guns.indexOf(g) < 0) village.guns.push(g);
    if (!state.cheat) {   // 12-24: a run that used a cheat leaves no record (and no new background)
      markRoad(village, state);
      village.best.day = Math.max(village.best.day || 0, fin.daysWon);
      if (fin.outcome === 'arrive') { village.best.arrivals = (village.best.arrivals || 0) + 1; village.road.arrivals++; }
    }
    if (!state.cheat && state.record.midBoss && !village.freeGiven) { village.freeGiven = true; village.freeBundle = 1; }
    const before = Math.max(0, Math.min(D.TREE.max, Math.floor(village.treeDays || 0)));
    let after = before;
    if (fin.outcome === 'arrive') {
      after = Math.min(D.TREE.max, before + D.TREE.perBox * fin.boxes);
      village.delivered = Math.max(0, Math.floor(village.delivered || 0)) + fin.boxes;
    }
    village.treeDays = after;
    village.lastBoxes = fin.boxes;
    const tree = { before: before, after: after, gain: after - before, boxes: fin.boxes, unlocks: unlocksBetween(before, after),
                   ending: before < D.TREE.max && after >= D.TREE.max && !village.endingSeen };
    village.last = { runNo: state.runNo, outcome: fin.outcome, day: state.day, daysWon: fin.daysWon, shells: fin.shells, boxes: fin.boxes,
                     treeBefore: before, treeAfter: after };
    fin.tree = tree;
    return { shells: fin.shells, lines: fin.lines, village: village, final: fin, tree: tree };
  }
  function cancelRun(store, village, state) {
    const rec = state.record;
    if (!(rec.daysWon > 0)) {
      clearRun(store);
      return { shells: 0, lines: [], village: village, final: { outcome: 'lose', lines: [], shells: 0, kills: rec.kills || 0,
        boxes: boxesOf(state), daysWon: 0, day: state.day, battleSec: 0, playSec: rec.playSec || 0, text: 'final.loseText' } };
    }
    state.money = Math.max(0, state.money - D.ECON.startMoney - startScrap(state.fac, D.HEROES[state.heroId]));
    return endRun(store, village, state, 'lose');
  }
  function endRun(store, village, state, outcome) {
    const r = finishRun(village, state, outcome);
    saveVillage(store, village);
    clearRun(store);
    return r;
  }

  function validRun(s) {
    if (!s || s.v !== D.SAVE_VERSION) return false;
    if (typeof s.seed !== 'number' || typeof s.day !== 'number' || s.day < 1 || s.day > D.DAYS_TOTAL) return false;
    if (!s.hero || !Array.isArray(s.comps) || !s.wall || !s.record) return false;
    if (typeof s.money !== 'number' || s.money < 0) return false;
    if (!Array.isArray(s.zones) || s.zones.length !== segCount()) return false;
    if (!Array.isArray(s.equip) || typeof s.slotCount !== 'number') return false;
    if (s.slotCount < D.EQUIP.slotStart || s.slotCount > D.EQUIP.slotMax || s.equip.length > s.slotCount) return false;
    if (!D.HEROES[s.heroId]) { s.heroId = D.HERO_DEFAULT; delete s.loadout; }   // no person written: hordea
    if (!D.GUNS[s.hero.gun]) return false;
    const seen = {};
    for (const e of s.equip) {
      if (!e || !cardById(e.id) || cardById(e.id).kind === 'companion' || seen[e.id]) return false;
      if (typeof e.lv !== 'number' || e.lv < 1 || e.lv > D.EQUIP.levelMax || Math.floor(e.lv) !== e.lv) return false;
      if (typeof e.paid !== 'number' || e.paid < 0) return false;
      seen[e.id] = true;
    }
    return true;
  }
  function fillRunDefaults(s) {
    s.hero.stats = cleanStats(s.hero.stats);
    s.cheat = s.cheat === true;   // v0.7.5: a run that used the cheat window (old saves have none)
    s.boxes = clamp(Math.floor(s.boxes) || 1, D.BOX.min, D.BOX.max);
    s.treeDays = clamp(Math.floor(s.treeDays) || 0, 0, D.TREE.max);
    if (!s.stBuff || typeof s.stBuff !== 'object') s.stBuff = {};
    if (!s.stationOver || typeof s.stationOver !== 'object') s.stationOver = {};
    if (Array.isArray(s.comps)) s.comps.forEach(function (c) { if (c && !(c.level >= 1)) c.level = 1; });
    delete s.hero.lv; delete s.hero.pistolLv; delete s.hero.life; delete s.hero.part;   // gun parts are passives now
    s.charms = (Array.isArray(s.charms) ? s.charms : []).filter(function (id) { return !!D.CHARMS[id]; });
    if (!(s.hero.up === 1 || s.hero.up === 2)) s.hero.up = 0;
    s.hero.skillLv = skillLvOf(s.hero.skillLv);
    s.bundles = (Array.isArray(s.bundles) ? s.bundles : []).filter(function (k) { return !!D.BUNDLES[k]; });
    if (s.shop && Array.isArray(s.shop.cards)) { s.shop.cards = s.shop.cards.filter(cardById); delete s.shop.parts; }
    const sb = s.segBuff;
    if (sb && Array.isArray(sb.yard)) {
      if (sb.yard.some(function (k) { return k; })) sb.skillCut = chargeCut((s.fac && s.fac.yard) || 1);
      delete sb.yard;
    }
    if (!Array.isArray(s.trail) || s.trail.length !== segCount()) adoptOldRoute(s);
    return s;
  }
  function adoptOldRoute(s) {
    const done = s.night ? s.night.seg - 1 : segOf(s.day);
    const pool = stationPool(s);
    for (let seg = done + 1; seg < segCount(); seg++) s.zones[seg - 1] = null;
    settleRoute(s, done);
    for (let k = 1; k <= Math.min(done, stopCount()); k++) {
      if (s.stationOver[k]) continue;
      if (k === 1) { s.stationOver[k] = pool[Math.floor(makeRng(hashSeed(s.seed, 'station', 1))() * pool.length)]; continue; }
      const cands = shuffle(makeRng(hashSeed(s.seed, 'route', k)), D.ZONE_POOL.slice()).slice(0, 2);
      const list = shuffle(makeRng(hashSeed(s.seed, 'station', k)), pool.filter(function (x) { return x !== s.stationOver[k - 1]; }));
      s.stationOver[k] = list[Math.max(0, cands.indexOf(s.zones[k - 1])) % list.length];
    }
    if (s.night && s.night.scouted && !Array.isArray(s.night.scouted)) s.night.scouted = [s.night.scouted];
  }
  function dropRemovedCards(s) {
    if (!s || !Array.isArray(s.equip)) return;
    s.equip = s.equip.filter(function (e) {
      if (!e || !D.REMOVED_CARDS.hasOwnProperty(e.id)) return true;
      s.money = (s.money || 0) + (e.paid > 0 ? e.paid : D.REMOVED_CARDS[e.id]);
      return false;
    });
    if (s.shop && Array.isArray(s.shop.cards)) s.shop.cards = s.shop.cards.filter(function (id) { return !D.REMOVED_CARDS.hasOwnProperty(id); });
  }
  function serialize(state, phase) { return JSON.stringify({ v: D.SAVE_VERSION, phase: phase || 'day', state: state }); }
  function deserialize(str) {
    try {
      const o = JSON.parse(str);
      if (!o || o.v !== D.SAVE_VERSION) return null;
      dropRemovedCards(o.state);
      if (!validRun(o.state)) return null;
      return bindRun(fillRunDefaults(o.state));
    } catch (e) { return null; }
  }
  function storeGet(store, key) { try { return store ? store.getItem(key) : null; } catch (e) { return null; } }
  function storeSet(store, key, val) { try { store.setItem(key, val); return true; } catch (e) { return false; } }
  function saveRun(store, state, phase) { bindRun(state); return storeSet(store, D.SAVE.run, serialize(state, phase)); }
  function loadRun(store) {
    const str = storeGet(store, D.SAVE.run);
    if (!str) return null;
    const s = deserialize(str);
    if (!s) return null;
    let phase = 'day';
    try { const o = JSON.parse(str); if (typeof o.phase === 'string') phase = o.phase; } catch (e) { /* kept 'day' */ }
    return { state: s, phase: phase };
  }
  function clearRun(store) { try { if (store) store.removeItem(D.SAVE.run); return true; } catch (e) { return false; } }
  function saveVillage(store, village) { return storeSet(store, D.SAVE.village, JSON.stringify(village)); }
  function loadVillage(store) {
    const str = storeGet(store, D.SAVE.village);
    if (!str) return null;
    try {
      const v = JSON.parse(str);
      if (!v || (v.v !== D.SAVE_VERSION && v.v !== 3) || typeof v.shells !== 'number' || v.shells < 0 || !v.fac || typeof v.fac !== 'object') return null;
      const out = newVillage();
      out.shells = v.shells + rangeRefund(v);
      out.stats = cleanStats(v.stats);
      for (const h in D.HEROES) if (v.skillLv && skillLvOf(v.skillLv[h])) out.skillLv[h] = skillLvOf(v.skillLv[h]);
      if (Array.isArray(v.bundles)) out.bundles = D.BUNDLE_ORDER.filter(function (k) { return v.bundles.indexOf(k) >= 0; });
      out.freeBundle = v.freeBundle === 1 ? 1 : 0;
      out.freeGiven = !!v.freeGiven;
      if (Array.isArray(v.unlocked)) out.unlocked = ['puncta'].concat(D.HERO_PAID).filter(function (h) { return v.unlocked.indexOf(h) >= 0; });
      if (D.HEROES[v.lastHero]) out.lastHero = v.lastHero;
      for (const k of D.BUILD_FAC) out.fac[k] = clamp(Math.floor(v.fac[k] || 0), 0, D.FAC_MAX_LEVEL);
      out.runs = Math.max(0, Math.floor(v.runs || 0));
      if (Array.isArray(v.guns)) out.guns = ['pistol'].concat(v.guns.filter(function (g) { return D.GUNS[g] && g !== 'pistol'; }));
      if (v.best) out.best = { day: Math.max(0, v.best.day || 0), arrivals: Math.max(0, v.best.arrivals || 0) };
      out.road = v.road ? { rank: clamp(Math.floor(v.road.rank) || 0, 0, 2), arrivals: Math.max(0, Math.floor(v.road.arrivals) || 0) } : roadFromBest(out.best);   // 12-24
      out.last = v.last || null;
      out.treeDays = clamp(Math.floor(v.treeDays) || 0, 0, D.TREE.max);        // v0.7 (a v0.6.1 village has none: 0 / 0 / false)
      out.delivered = Math.max(0, Math.floor(v.delivered) || 0);
      out.endingSeen = !!v.endingSeen;
      if (Array.isArray(v.seenTalk)) out.seenTalk = v.seenTalk.filter(function (t) { return typeof t === 'string' && t.length < 40; }).slice(0, 80);   // v0.7.7 (80: the scenes and the reasons told per land)
      if (typeof v.loseDue === 'string' && D.ZONES[v.loseDue]) out.loseDue = v.loseDue;   // a lost run whose scene at the vault station has not played yet
      if (typeof v.lastBoxes === 'number') out.lastBoxes = clamp(Math.floor(v.lastBoxes) || 1, D.BOX.min, D.BOX.max);
      if (typeof v.nextSeed === 'number' && v.nextSeed >= 0) out.nextSeed = v.nextSeed >>> 0;   // the map of the run that has not left yet
      const guide = cleanGuide(v.guide);
      if (guide) out.guide = guide;   // v0.9c
      return out;
    } catch (e) { return null; }
  }
  function rangeRefund(v) {
    if (!v || v.v !== 3 || !v.fac) return 0;
    const lv = clamp(Math.floor(v.fac.training) || 0, 0, 2);
    return lv === 2 ? 180 : lv === 1 ? 60 : 0;
  }
  function migrateSaves(store) {
    const vStr = storeGet(store, D.SAVE.village), rStr = storeGet(store, D.SAVE.run);
    let oldV = null, oldR = null;
    try { const o = JSON.parse(vStr); if (o && o.v === 3) oldV = o; } catch (e) { /* not a village */ }
    try { const o = JSON.parse(rStr); if (o && o.v === 3 && o.state) oldR = o; } catch (e) { /* not a run */ }
    if (!oldV && !oldR) return null;
    if (oldV && storeGet(store, D.SAVE.village + '_v3') === null && !storeSet(store, D.SAVE.village + '_v3', vStr)) return null;
    if (oldR && storeGet(store, D.SAVE.run + '_v3') === null && !storeSet(store, D.SAVE.run + '_v3', rStr)) return null;
    const village = loadVillage(store) || newVillage();
    const out = { refund: rangeRefund(oldV), run: null };
    if (oldR) {
      const st = Object.assign({}, oldR.state, { v: D.SAVE_VERSION });
      let ok = false;
      try { ok = validRun(st); } catch (e) { ok = false; }
      if (ok && !st.ended) out.run = finishRun(village, fillRunDefaults(st), 'lose').final;
      clearRun(store);
    }
    saveVillage(store, village);
    return out;
  }
  function clearVillage(store) { try { if (store) store.removeItem(D.SAVE.village); return true; } catch (e) { return false; } }

  function newSettings() { return Object.assign({}, D.SETTINGS.defaults); }
  function cleanSettings(s) {
    const out = newSettings();
    if (!s || typeof s !== 'object') return out;
    for (const k of ['volume', 'music']) if (typeof s[k] === 'number' && isFinite(s[k])) out[k] = clamp(Math.round(s[k]), 0, D.SETTINGS.volumeMax);
    if (D.SETTINGS.shakeModes.indexOf(s.shake) >= 0) out.shake = s.shake;
    if (typeof s.fullscreen === 'boolean') out.fullscreen = s.fullscreen;
    if (typeof s.guideReplay === 'boolean') out.guideReplay = s.guideReplay;
    return out;
  }
  function loadSettings(store) { try { return cleanSettings(JSON.parse(storeGet(store, D.SAVE.settings))); } catch (e) { return newSettings(); } }
  function saveSettings(store, s) { return storeSet(store, D.SAVE.settings, JSON.stringify(cleanSettings(s))); }

  function cleanGuide(g) {
    if (!g || typeof g !== 'object') return null;
    const done = {};
    for (const id of D.GUIDE.order) if (g.done && g.done[id] === true) done[id] = true;
    return { run: g.run === true, eve: g.eve === true, done: done };
  }
  function guideBegin(village, replay) {
    if (replay || (!village.guide && !village.runs)) village.guide = { run: true, eve: false, done: {} };
  }
  function guideEnd(village, lost) {
    const g = village.guide;
    if (!g || !g.run) return;
    g.run = false;
    g.eve = !!lost && !g.done.eve;
  }
  function guideDone(village, id) {
    const g = village.guide;
    if (!g || g.done[id]) return false;
    g.done[id] = true;
    if (id === 'eve') g.eve = false;
    return true;
  }
  function newGuideTrack() { return { hits: [], walked: 0, shown: {}, on: {}, panel: null }; }
  function guideStep(village, track, info) {
    const out = { id: null, changed: false };
    const g = village && village.guide;
    if (!g) return out;
    function finish(id) { if (guideDone(village, id)) out.changed = true; track.on[id] = false; }
    if (track.panel && info.scene !== track.panel) { finish(track.panel); track.panel = null; }
    if (info.scene === 'battle') {
      if (!g.run) return out;
      for (const id of (info.hits || [])) if (track.hits.indexOf(id) < 0) track.hits.push(id);
      if (!g.done.aim && track.hits.length >= D.GUIDE.aimHits) finish('aim');
      if (info.reloadEmpty && !g.done.reload) track.on.reload = true;
      if (info.gearFired && !g.done.gear) track.on.gear = true;
      if (info.climbed && !g.done.climb) track.on.climb = true;
      if (track.on.climb && !info.deck) {                      // cleared: done only if the player saw the line
        if (track.shown.climb > 0) finish('climb'); else track.on.climb = false;
      }
      if (track.on.reload && !info.reloading && track.shown.reload >= D.GUIDE.reloadMinS) finish('reload');
      if (track.on.gear && track.shown.gear >= D.GUIDE.gearS) finish('gear');
      let id = null;
      for (const k of ['climb', 'reload']) if (!id && track.on[k] && !g.done[k]) id = k;
      if (!id && !g.done.aim) id = 'aim';
      if (!g.done.walk) {
        track.walked += info.walked || 0;
        if (track.walked >= D.GUIDE.walkPx) { finish('walk'); if (id === null) return out; }
      }
      if (!id && !g.done.walk && ((track.shown.walk || 0) < D.GUIDE.walkFoldS || info.deck > 0)) id = 'walk';
      if (!id && track.on.gear && !g.done.gear) id = 'gear';   // gear fires from the first second: it waits for the two basics
      if (!id || info.hidden) return out;
      track.shown[id] = (track.shown[id] || 0) + info.dt;
      out.id = id;
      return out;
    }
    const want = info.scene === 'settle' || info.scene === 'shop' ? (g.run ? info.scene : null)
      : info.scene === 'eve' ? (g.eve ? 'eve' : null) : null;
    if (!want || g.done[want] || info.hidden) return out;
    track.panel = want;
    out.id = want;
    return out;
  }

  function loseTip(state, enemyType) {
    const list = D.LOSE_TIPS[enemyType];
    if (!list) return null;
    const own = (state.equip || []).map(function (e) { return e.id; });
    for (const m of (state.comps || [])) own.push(m.type);
    for (const id of list) if (own.indexOf(id) < 0) return id;
    return null;
  }

  function wreckSpot(ev, rowY) {
    if (ev.air) return { x: ev.x, y: ev.y + ev.h / 2, ground: false, row: null };
    if (ev.st === 'deck') return { x: ev.x, y: ev.foot, ground: false, row: null };
    const row = ev.row >= 2 ? 2 : ev.row >= 1 ? 1 : 0;
    return { x: ev.x, y: rowY[row], ground: true, row: row };
  }
  function knockOf(ev, def, style, k) {
    if (!k || !def || ev.toss || ev.air || ev.st === 'deck' || ev.elite || def.big || style === 'wreck' || style === 'fall') return null;
    const id = Math.abs(ev.id | 0), share = def.role === 'tough' ? k.heavy : 1;
    return { vx: (k.vx + (id % 5) * k.vxStep) * share, vy: -(k.vy + (id % 4) * k.vyStep) * share };
  }
  function crowdOffset(e) {
    if (e.st && e.st !== 'walk' && e.st !== 'cling') return { dx: 0, dy: 0 };
    const def = D.ENEMIES[e.type], w = (def && def.w) || e.w || 0;
    const k = typeof e.x === 'number' ? Math.max(0, Math.min(1, 1 - (e.x - D.FIELD.carRightX - w / 2 - 60) / 140)) : 0;
    const id = e.id || 0;
    if (e.kind !== 'ground') return { dx: def && def.glide ? Math.round(k * (30 + (id % 3) * 20)) : 0, dy: 0 };
    const row = e.row >= 2 ? 2 : e.row >= 1 ? 1 : 0;
    const farDx = e.elite ? 0 : ((id * 7) % 5 - 1) * D.FEEL.crowdDx, farDy = e.elite ? 0 : D.FEEL.crowdRowDy[row];
    const c = D.FEEL.cling, size = w >= c.bigW || e.elite ? 'big' : w >= c.midW ? 'mid' : 'small', s = c[size];
    const nearDx = def && def.hook ? 0 : s.dx[0] + (id * 3) % 5 * (s.dx[1] - s.dx[0]) / 4, nearDy = s.dy[id % s.dy.length];
    const dx = Math.round(farDx + (nearDx - farDx) * k), dy = Math.round(farDy + (nearDy - farDy) * k);
    return { dx: e.slamK > 0 ? Math.round(dx + (e.slamDx - dx) * e.slamK) : dx, dy: dy };
  }
  function hpBarOn(e, sinceHit) { return e.hp < e.maxHp && e.hp > 0 && !e.dead && (!!e.elite || sinceHit < D.FEEL.hpBarSec); }
  function curlFrame(c, left) { return c.sec - left < c.in ? 0 : left <= c.out ? 2 : 1; }

  const SAND_A = 0.22, SAND_LEAD = 90, SAND_TAIL = 150;
  function sandCover(x, x0) { return SAND_A * Math.max(0, Math.min(1, (x - (x0 - SAND_LEAD)) / (SAND_LEAD + SAND_TAIL))); }

  const smooth = function (k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  function dimAt(x) { const K = D.WEATHER.dark; return clamp((x - K.x0) / (K.x1 - K.x0), 0, 1); }
  function fanAt(mx, my, ax, ay, x, y) {
    const K = D.WEATHER.dark;
    let a = Math.abs(Math.atan2(y - my, x - mx) - Math.atan2(ay - my, ax - mx));
    if (a > Math.PI) a = Math.PI * 2 - a;
    const edge = smooth((K.half + K.soft - a * 180 / Math.PI) / (K.soft * 2));
    return edge * (1 - K.farFade * Math.min(1, Math.hypot(x - mx, y - my) / K.far));
  }

function gustAt(t) {
  const G = D.WEATHER.gust, len = G.calm + G.blow, p = t % len;
  const k = p >= G.calm ? Math.min(1, (p - G.calm) / G.rise) : t >= len ? Math.max(0, 1 - p / G.fall) : 0;
  return { k: k, show: p >= G.calm - G.warn };
}
function windPush(b) {
  const w = b.weather;
  return w && w.type === 'wind' && w.hinder ? w.windDir * (b.phone ? D.WEATHER.gust.phoneMax : D.WEATHER.gust.max) * gustAt(b.time).k : 0;
}
function whirlAt(t) {
  const P = D.WEATHER.whirl;
  if (t < P.first) return null;
  const p = (t - P.first) % (P.life + P.rest);
  return p < P.life ? { x: P.x0 - P.speed * p, k: Math.min(1, p / P.grow, (P.life - p) / P.fade) } : null;
}
function whirl(b) {
  const w = b.weather;
  if (!(w && w.type === 'sand' && w.hinder)) return null;
  if (!(b.trip && b.trip.arrived)) return whirlAt(b.time);
  const o = b.whirlOut;   // 도착한 뒤: 뒤로 흘러가며 꺼지는 중 (battle.js updateWhirlOut)
  return o ? { x: o.x + o.dx, k: o.k * Math.max(0, 1 - o.t / D.WEATHER.whirl.out) } : null;
}
  function pushDmgNum(list, n, cfg) {
    if (n.id != null) {
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        if (o.id === n.id && o.since != null && o.since <= cfg.merge) {
          o.v += n.v; o.big = o.big || n.big; o.crit = o.crit || n.crit; if (n.color && (n.crit || n.v * 2 >= o.v)) o.color = n.color;   // a small add (a burn tick) keeps the colour
          o.since = 0; o.life = Math.max(o.life, cfg.life); o.pop = 1; o.y = Math.min(o.y, n.y);
          return o;
        }
      }
    }
    if (list.length >= cfg.max) list.shift();
    const q = { id: n.id == null ? null : n.id, x: n.x, y: n.y, v: n.v, color: n.color, big: !!n.big, crit: !!n.crit, life: cfg.life, max: cfg.life, since: 0, pop: 1 };
    if (cfg.group && n.id != null) {
      const fresh = function (o) { return o.id !== undefined && typeof o.v === 'number' && cfg.life - o.life <= cfg.groupT && Math.abs(o.x - q.x) < cfg.groupX && Math.abs(o.y - q.y) < cfg.groupY; };
      const host = list.find(function (o) { return o.group && fresh(o); });
      if (host) { host.v += q.v; host.crit = host.crit || q.crit; host.since = 0; host.pop = 1; return host; }
      const near = list.filter(fresh);
      if (near.length + 1 >= cfg.group) {
        for (let i = 0; i < near.length; i++) { q.v += near[i].v; q.crit = q.crit || near[i].crit; q.x += near[i].x; q.y = Math.min(q.y, near[i].y); list.splice(list.indexOf(near[i]), 1); }
        q.x = q.x / (near.length + 1);
        q.id = null; q.big = true; q.group = true;   // 01-01: then moved off the others below, like any number
      }
    }
    if (cfg.nearX) {
      const x0 = q.x, y0 = q.y;
      const wide = function (o) { return String(o.v).length * (o.group ? cfg.huge : o.big ? cfg.big : cfg.size) * 0.62; };   // wide numbers need more room
      const row = function (o) { return o.group ? cfg.nearY * cfg.huge / cfg.big : cfg.nearY; };   // a huge number is taller
      for (let k = 0; k < cfg.spots.length; k++) {
        q.x = x0 + cfg.spots[k][0] * cfg.nearX; q.y = y0 + cfg.spots[k][1] * row(q);
        if (!list.some(function (o) { return Math.abs(o.x - q.x) < Math.max(cfg.nearX, (wide(o) + wide(q)) / 2 + 2) && Math.abs(o.y - q.y) < Math.max(row(o), row(q)); })) break;
      }
    }
    list.push(q);
    return q;
  }

  const api = {
    D: D,
    hashSeed: hashSeed, makeRng: makeRng, newSeed: newSeed, weightedPick: weightedPick, clone: clone,
    segOf: segOf, segCount: segCount, segDays: segDays, dayKind: dayKind, isNightAfter: isNightAfter, nextKeyDay: nextKeyDay,
    routeCandidates: routeCandidates, chooseRoute: chooseRoute, zoneOf: zoneOf, windDir: windDir,
    routeMap: routeMap, routeAt: routeAt, routeNext: routeNext, routeOpen: routeOpen, routePick: routePick,
    dayConfig: dayConfig, dayPlanOf: dayPlanOf, buildDayEnemies: buildDayEnemies, daySpawns: daySpawns, spawnsFor: spawnsFor,
    tripSec: tripSec, baseCount: baseCount, buildDayLayout: buildDayLayout, dayLayoutFor: dayLayoutFor, dayMarkers: dayMarkers,
    roleOf: roleOf,
    countByType: countByType, compositionCost: compositionCost, previewDay: previewDay, previewSegment: previewSegment,
    hasCharm: hasCharm,
    newRun: newRun, wallMax: wallMax, heroGun: heroGun, heroMoveSpeed: heroMoveSpeed, companionStats: companionStats, chargeCut: chargeCut, heroChargeCut: heroChargeCut,
    cardById: cardById, cardEligible: cardEligible, drawShop: drawShop, openShop: openShop, rerollCost: rerollCost, reroll: reroll, shopSold: shopSold,
    supplyOpen: supplyOpen, supplyOn: supplyOn, supplyPrice: supplyPrice, buySupply: buySupply,
    rarityOdds: rarityOdds, companionBuyMode: companionBuyMode, buyCard: buyCard,
    validRun: validRun, shopBuy: buyCard, buyReplace: buyReplace, buyMode: buyMode, repair: repair, slotOf: slotOf, refundOf: refundOf,
    slotCountFor: slotCountFor, equipEffect: equipEffect, equipIntervalMul: equipIntervalMul, equipStats: equipStats,
    pairOn: pairOn, supportMods: supportMods, gearLayout: gearLayout, gearPictureDx: gearPictureDx,
    judgeDay: judgeDay, settleDay: settleDay, fightScrap: fightScrap, afterSettle: afterSettle, afterCharm: afterCharm, afterLose: afterLose,
    pushDmgNum: pushDmgNum, crowdOffset: crowdOffset, hpBarOn: hpBarOn, curlFrame: curlFrame, wreckSpot: wreckSpot, knockOf: knockOf, sandCover: sandCover, dimAt: dimAt, fanAt: fanAt, gustAt: gustAt, windPush: windPush, whirlAt: whirlAt, whirl: whirl, SAND_A: SAND_A, SAND_LEAD: SAND_LEAD, SAND_TAIL: SAND_TAIL,
    isFinalDay: isFinalDay, advanceDay: advanceDay, jumpToDay: jumpToDay,
    daySnapshot: daySnapshot, retryDay: retryDay,
    drawCharms: drawCharms, pickCharm: pickCharm, swapOffer: swapOffer, buyPassive: buyPassive, lootKind: lootKind, drawLoot: drawLoot, pickLoot: pickLoot,
    enterNight: enterNight, nightActions: nightActions, nightAct: nightAct, guestFor: guestFor, guestAct: guestAct, merchantLoss: merchantLoss, departNight: departNight,
    treeDaysOf: treeDaysOf, boxesOf: boxesOf, boxMul: boxMul, maxBoxes: maxBoxes,
    hubOpen: hubOpen, heroOpen: heroOpen, heroPickable: heroPickable, heroPrice: heroPrice, unlockHero: unlockHero, buySkill: buySkill, buyBundle: buyBundle, bundleOf: bundleOf, crewFor: crewFor,
    nextUnlock: nextUnlock, unlocksBetween: unlocksBetween, inTreeRoad: inTreeRoad, stActive: stActive,
    dayHpMul: dayHpMul, dayCountMul: dayCountMul, keyDmgMul: keyDmgMul,
    stationPool: stationPool, stationOfStop: stationOfStop, stationEndOf: stationEndOf, stationNow: stationNow, stopCount: stopCount,
    nextStopIndex: nextStopIndex, forceStation: forceStation, scoutInfo: scoutInfo, signalAhead: signalAhead, stationAct: stationAct,
    killValueOf: killValueOf, gunInfo: gunInfo, takeGun: takeGun, giveCharm: giveCharm, dropCharm: dropCharm,
    repairCostOf: repairCostOf, repairHpPerCoin: repairHpPerCoin, shopCardCount: shopCardCount, cardPrice: cardPrice,
    fillRunDefaults: fillRunDefaults,
    starShells: starShells, finalSettle: finalSettle, finishRun: finishRun, endRun: endRun, cancelRun: cancelRun, markRoad: markRoad, titleZone: titleZone,
    newVillage: newVillage, buildCost: buildCost, build: build, statCost: statCost, buyStat: buyStat, statTotal: statTotal, statBonus: statBonus, emptyStats: emptyStats, cleanStats: cleanStats, migrateSaves: migrateSaves,
    serialize: serialize, deserialize: deserialize, saveRun: saveRun, loadRun: loadRun, clearRun: clearRun,
    fitView: fitView, battleFit: battleFit, faceCrop: faceCrop, gearAimRad: gearAimRad, turnToward: turnToward, poseFrame: poseFrame, magScale: magScale, armTip: armTip, pointCovered: pointCovered,
    saveVillage: saveVillage, loadVillage: loadVillage, clearVillage: clearVillage,
    newSettings: newSettings, loadSettings: loadSettings, saveSettings: saveSettings,
    guideBegin: guideBegin, guideEnd: guideEnd, guideDone: guideDone, newGuideTrack: newGuideTrack, guideStep: guideStep,
    loseTip: loseTip,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I4CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
