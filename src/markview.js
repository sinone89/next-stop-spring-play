(function (root) {
  'use strict';
  const D = root.I4DATA, C = root.I4CORE;
  const RED = '#ff3b30', DARK = 'rgba(10,8,12,0.85)', TAU = Math.PI * 2;
  const ICON = { hordea: 'sk_flash', puncta: 'sk_pierce', ignea: 'sk_oil', natans: 'sk_hook', aparine: 'sk_bomb' };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const readyAt = [-9, -9];

  function circle(c, x, y, r, color, width) {
    if (root.I4PIXELFX) { root.I4PIXELFX.ring(c, x, y, r, r, color, Math.max(2, Math.round(width / 2) * 2)); return; }
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  }

  function drawMark(c, m, k) {
    const left = clamp(m.t / m.dur, 0, 1), hurry = m.t < 0.4 && (Math.floor(m.t * 14) & 1) === 0;
    const x = m.x, y = m.y, r = m.r;
    const out = r + left * r * 1.6;
    circle(c, x, y, out, DARK, 7);
    circle(c, x, y, out, RED, 3.5);
    c.fillStyle = m.flash > 0 ? 'rgba(255,255,255,' + (0.65 * k).toFixed(2) + ')' : 'rgba(255,45,35,0.24)';
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    circle(c, x, y, r, DARK, hurry ? 11 : 8);
    circle(c, x, y, r, m.flash > 0 ? '#fff' : RED, hurry ? 7 : 4.5);
    c.lineCap = 'butt';
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4, cs = Math.cos(a), sn = Math.sin(a);
      c.strokeStyle = DARK; c.lineWidth = 8;
      c.beginPath(); c.moveTo(x + cs * (r - 11), y + sn * (r - 11)); c.lineTo(x + cs * (r + 9), y + sn * (r + 9)); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 3.5;
      c.beginPath(); c.moveTo(x + cs * (r - 9), y + sn * (r - 9)); c.lineTo(x + cs * (r + 7), y + sn * (r + 7)); c.stroke();
    }
    const n = Math.max(1, Math.ceil(m.maxHp - 1e-9)), lit = Math.ceil(Math.max(0, m.hp) - 1e-9), gap = 0.16;
    for (let i = 0; i < n; i++) {
      const a0 = -TAU / 4 + i * TAU / n + gap / 2, a1 = a0 + TAU / n - gap;
      c.strokeStyle = i < lit ? '#fff' : 'rgba(255,255,255,0.18)'; c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, r * 0.48, a0, a1); c.stroke();
    }
  }
  function drawAmber(c, x, y, r, t, stagger) {
    const pulse = stagger ? 0.72 + 0.28 * Math.sin(t * TAU / 1.6) : 0.86;
    c.save(); c.lineCap = 'butt';
    circle(c, x, y, r, DARK, 7);
    c.globalAlpha *= pulse;
    circle(c, x, y, r, '#fff3cf', 3.5);
    for (let i = 0; i < 4; i++) {
      const dx = i === 0 ? 1 : i === 2 ? -1 : 0, dy = i === 1 ? 1 : i === 3 ? -1 : 0;
      c.strokeStyle = DARK; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x + dx * (r - 5), y + dy * (r - 5)); c.lineTo(x + dx * (r + 8), y + dy * (r + 8)); c.stroke();
      c.strokeStyle = '#fff3cf'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x + dx * (r - 4), y + dy * (r - 4)); c.lineTo(x + dx * (r + 7), y + dy * (r + 7)); c.stroke();
    }
    c.restore();
  }
  function drawScrap(c, x, y, spin, img) {
    c.save(); c.translate(x, y); c.rotate(spin);
    if (img) c.drawImage(img, 0, 36, 66, 62, -19, -18, 38, 36);
    else {
      c.fillStyle = '#4b4f5a'; c.fillRect(-16, -13, 32, 26);
      c.fillStyle = '#d9a72c'; c.fillRect(-16, -2, 32, 7);
    }
    c.restore();
  }
  const FALL = { size: 1.5, grow: 0.12, rim: '#fff0a8', danger: '#ff5a48', edge: '#0a080c', glow: 'rgba(255,240,168,0.22)' };
  const cuts = new Map();   // the falling picture's own shape in one flat colour, made once
  function shape(t, color) {
    if (typeof document === 'undefined') return null;
    const id = t.key + color;
    let cv = cuts.get(id);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = t.sw; cv.height = t.sh;
      const g = cv.getContext('2d');
      g.drawImage(t.img, t.sx, t.sy, t.sw, t.sh, 0, 0, t.sw, t.sh);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, t.sw, t.sh);
      cuts.set(id, cv);
    }
    return cv;
  }
  function drawFalling(c, x, y, spin, size, t) {
    c.save(); c.translate(x, y);
    c.fillStyle = FALL.glow; c.beginPath(); c.arc(0, 0, 26 * size, 0, TAU); c.fill();
    c.rotate(spin); c.scale(size, size);
    if (t) {
      for (const rim of [[FALL.edge, 5], [FALL.rim, 3]]) {
        const cv = shape(t, rim[0]), off = rim[1] / size;
        if (cv) for (let i = 0; i < 8; i++) c.drawImage(cv, t.dx + Math.cos(i * TAU / 8) * off, t.dy + Math.sin(i * TAU / 8) * off, t.dw, t.dh);
      }
      c.drawImage(t.img, t.sx, t.sy, t.sw, t.sh, t.dx, t.dy, t.dw, t.dh);
    } else {
      c.fillStyle = FALL.rim; c.fillRect(-18, -15, 36, 30);
      c.fillStyle = '#4b4f5a'; c.fillRect(-16, -13, 32, 26);
      c.fillStyle = '#d9a72c'; c.fillRect(-16, -2, 32, 7);
    }
    c.restore();
  }
  function drawTrail(c, x, ys, color) {
    c.save(); c.fillStyle = color;
    for (let i = 1; i < ys.length; i++) {
      const h = Math.round(ys[i - 1] - ys[i]), w = 18 - i * 2;
      if (h < 1) break;
      c.globalAlpha = 0.7 - i * 0.11;
      c.fillRect(Math.round(x - w / 2), Math.round(ys[i]), w, h);
    }
    c.restore();
  }
  function drawLanding(c, x, y, rx, k, color) {
    const ry = Math.max(9, rx * 0.2), q = clamp(k, 0, 1);
    c.save();
    c.fillStyle = color; c.globalAlpha = 0.14 + 0.18 * q;
    c.beginPath(); c.ellipse(x, y, rx * q, ry * q, 0, 0, TAU); c.fill();
    c.globalAlpha = 1;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.strokeStyle = DARK; c.lineWidth = 7; c.stroke();
    c.strokeStyle = color; c.lineWidth = 3.5; c.stroke();
    c.restore();
  }
  function drawScraps(c, b, img, o) {
    const drone = o && o.art && o.art('flyer_mark'), load = o && o.art && o.art('flyer_load'), keg = o && o.barrel;
    for (const e of b.enemies) {
      const q = e.pat;
      if (!e.dead && q && (q.state === 'lift' || q.state === 'toss') && keg && keg.naturalWidth) {   // 강한 트럭이 던지는 통
        const off = C.crowdOffset(e), w = keg.naturalWidth, h = keg.naturalHeight;   // 그림 점 그대로, 통 한가운데를 축으로 돈다
        drawFalling(c, e.x + off.dx + q.bx, e.y + off.dy + q.by, q.spin, 1, { key: 'barrel', img: keg, sx: 0, sy: 0, sw: w, sh: h, dx: -w / 2, dy: -Math.floor(h / 2), dw: w, dh: h });
      }
      if (e.dead || !e.pat || (e.pat.state !== 'hold' && e.pat.state !== 'run') || (drone && e.type === 'flyer')) continue;
      c.strokeStyle = DARK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(e.x - 8, e.y + 4); c.lineTo(e.x, e.y + 22); c.lineTo(e.x + 8, e.y + 4); c.stroke();
      drawScrap(c, e.x, e.y + 28, Math.sin(b.time * 5 + e.id) * 0.18, img);
    }
    for (const d of b.drops) {
      if (d.dead) continue;
      const k = clamp(d.t / d.dur, 0, 1), deck = d.y1 + (d.mine ? 20 : 14);   // mine lands on the ground, the other on the car roof
      const color = d.mine ? FALL.rim : FALL.danger, reach = d.mine ? D.MARK[d.who].bounceR : D.MARK[d.who].stunR;
      drawLanding(c, d.x, deck, reach, k, color);
      if (!d.mine && d.y + 40 < deck) {   // 빨간 점선은 우리에게 떨어지는 것만
        c.save(); c.setLineDash([6, 7]);
        c.strokeStyle = 'rgba(255,59,48,0.65)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(d.x, d.y + 40); c.lineTo(d.x, deck); c.stroke();
        c.restore();
      }
      const ys = [];
      for (let i = 0; i <= 5; i++) { const q = Math.max(0, k - i * 0.07); ys.push(d.y0 + (d.y1 - d.y0) * q * q); }
      drawTrail(c, d.x, ys, color);
      const size = 1 + (FALL.size - 1) * Math.min(1, d.t / FALL.grow);   // it leaves the claws at the size it was held in
      if (load && d.who === 'drone') {
        const n = load.d || 1;
        drawFalling(c, d.x, d.y, (d.y - d.y0) * 0.012, size, { key: 'load', img: load.img, sx: 0, sy: 0, sw: load.cw, sh: load.ch, dx: -load.ax / n, dy: -load.ay / n, dw: load.cw / n, dh: load.ch / n });
      } else drawFalling(c, d.x, d.y, (d.y - d.y0) * 0.045, size, img ? { key: 'scrap', img: img, sx: 0, sy: 36, sw: 66, sh: 62, dx: -19, dy: -18, dw: 38, dh: 36 } : null);
    }
  }
  function sparkle(c, x, y, arm) {
    const u = 2, L = arm * u;
    c.fillStyle = DARK; c.fillRect(x - u, y - L - u, u * 2, L * 2 + u * 2); c.fillRect(x - L - u, y - u, L * 2 + u * 2, u * 2);
    c.fillStyle = '#ffd24a'; c.fillRect(x - u / 2, y - L, u, L * 2); c.fillRect(x - L, y - u / 2, L * 2, u);
    c.fillStyle = '#fff8d8'; c.fillRect(x - u, y - u, u * 2, u * 2);
  }
  function dizzy(c, x, y, t, seed, size) {
    const s = size || 1;
    for (let i = 0; i < 2; i++) {
      const a = t * 4 + seed + i * Math.PI;
      sparkle(c, Math.round(x + Math.cos(a) * 13 * s), Math.round(y + Math.sin(a) * 4 * s), (Math.floor(t * 8 + seed + i) & 1) ? 3 : 2);
    }
  }
  const DIZZY_MAX = 4;
  function drawStates(c, b) {
    const front = b.enemies.filter(function (e) { return !e.dead && e.frozen > 0 && !(e.weakT > 0); })
      .sort(function (p, q) { return p.x - q.x; }).slice(0, DIZZY_MAX);
    for (const e of b.enemies) {
      if (e.dead) continue;
      if (e.weakT > 0 || front.indexOf(e) >= 0) {
        const off = C.crowdOffset(e);
        dizzy(c, e.x + off.dx, e.y + off.dy - (e.kind === 'air' ? e.h / 2 : e.h) - 8, b.time, e.id, e.weakT > 0 ? 1 : 1.5);
      }
      if (e.pat && e.pat.state === 'charge') {   // 돌진: 뒤로 흐르는 선
        const off = C.crowdOffset(e), x = e.x + off.dx + e.w / 2, y = e.y + off.dy;
        c.strokeStyle = 'rgba(255,240,220,0.75)'; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const l = 30 + ((i * 23 + Math.floor(b.time * 30) * 11) % 40), yy = y - e.h * (0.18 + i * 0.2);
          c.beginPath(); c.moveTo(x + 6, yy); c.lineTo(x + 6 + l, yy); c.stroke();
        }
      }
    }
  }
  const BIG = { cart: 1, ant: 1, patrol: 1, flyer: 1 };   // 전용 그림이 이미 크게 그려져 있어 그릴 때 늘리지 않는다(맞는 범위만 size 배)
  function actName(p) {
    if (p.state === 'ride') return p.after > 0 ? 'shot' : 'aim';
    if (p.state === 'hold' || p.state === 'run') return 'approach';
    if (p.state === 'back') return p.mine ? 'hit' : 'release';
    if (p.state === 'paw') return 'wind';      // 큰곰: 일어서서 발 구르기
    if (p.state === 'bounce') return 'slam';   // 들이받고 튕겨 물러나기
    return p.state;
  }
  function slamFrame(p, meta, fps) {
    const acts = meta.acts, rule = D.MARK[p.kind];
    function once(act, loop, since) {
      const i = Math.floor(since * fps);
      return i < act[1] || !loop ? act[0] + Math.min(act[1] - 1, i) : loop[0] + (i - act[1]) % loop[1];
    }
    if (p.state === 'wind') return once(acts.wind, meta.windup_loop, p.mark ? p.mark.dur - p.mark.t : 0);
    if (p.state === 'slam') return acts.slam[0] + (1 - p.t / 0.18 < 0.55 ? 0 : 1);
    if (p.state === 'dive' || p.state === 'tunnel') return once(acts.wind, meta.windup_loop, p.state === 'dive' ? p.t : rule.dive + p.t);
    if (p.state === 'stab') return acts.slam[0] + (p.t < rule.hit * 0.6 ? 0 : 1);
    if (p.state === 'rest') return acts.slam[0] + (rule.rest - p.t < 0.08 ? 1 : 2);
    return once(acts.down, meta.down_loop, p.dur - p.t);
  }
  function markSheet(e, art, time) {
    const rise = e.intro > 0 ? D.ELITE.introSec - D.ELITE.introIn : 0;
    const p = e.pat || (e.intro > 0 && e.intro <= rise ? { state: 'wind', kind: e.type, mark: { dur: rise, t: e.intro } } : null), it = p ? art(e.type + '_mark') : null;
    const paw = p && p.state === 'paw' ? art(e.type + '_scratch') : null;   // 들이받기 전의 예고: 발로 땅 긁기
    if (paw) return { it: paw, fr: Math.floor(p.t * paw.fps) % paw.meta.frames, scale: 0 };
    if (it && (p.state === 'lift' || p.state === 'toss')) {   // 통 던지기: 크레인을 들어 올렸다가 휘두른다
      const a = it.meta.acts, w = a.wind, i = Math.floor(p.t * it.fps);
      const fr = p.state === 'toss' ? (p.t < 0.25 ? a.slam[0] : w[0]) : i < w[1] ? w[0] + i : it.meta.windup_loop[0] + (i - w[1]) % it.meta.windup_loop[1];
      return { it: it, fr: fr, scale: 0 };
    }
    if (it && it.meta.acts && it.meta.acts.slam && D.MARK[p.kind] && (D.MARK[p.kind].rule === 'bear' || D.MARK[p.kind].rule === 'burrow' || p.state === 'down')) {
      return { it: it, fr: slamFrame(p, it.meta, it.fps), scale: 0 };
    }
    let act = it && it.meta.acts && (it.meta.acts[actName(p)] || it.meta.acts.charge);
    if (!act) return null;
    const glow = it.meta.glow;   // 폭탄차: 박자(pat.blink)에 맞춰 밝은 장면과 어두운 장면
    if (glow && p.state === 'charge') {   // dim · bright 는 [시작, 개수]가 아니라 장면 번호 목록
      const list = (Math.floor(p.blink) & 1) === 0 ? glow.bright : glow.dim;
      return { it: it, fr: list[Math.floor(time * it.fps) % list.length], scale: BIG[e.type] ? 1 : 0 };
    }
    const since = p.state === 'skid' || p.state === 'back' ? p.t : p.state === 'open' ? p.dur - p.t : -1;
    const rate = (it.meta.actFps && it.meta.actFps[actName(p)]) || it.fps;   // one act can run at its own speed (the drone's rotors)
    const fr = since >= 0 ? Math.min(act[1] - 1, Math.floor(since * rate)) : Math.floor(time * rate) % act[1];
    return { it: it, fr: act[0] + fr, scale: BIG[e.type] ? 1 : 0 };
  }
  const EYES = { cart: { charge: [[-43, -71]] }, ant: { charge: [[-28, -17]] }, bike: { aim: [[-23, -83]] },
    bear: { wind: [[-33, -193]], paw: [[-102, -87]], slam: [[-100, -120]], rest: [[-100, -120]], down: [[115, -101]] },
    scorpion: { wind: [[-24, -72]], slam: [[-41, -71]], rest: [[-41, -71]], down: [[-26, -61]] },
    shield: { charge: [[-37, -116]], open: [[48, -134]] }, patrol: { aim: [[-28, -49]] }, flyer: { approach: [[-28, 1]] },
    gate: { wind: [[-55, -219], [9, -221]], slam: [[-72, -217], [-5, -222]], rest: [[-73, -218], [-6, -222]], down: [[-61, -222], [6, -225]] } };
  function eyes(e) {
    const set = e.pat && EYES[e.type];
    return set ? set[e.pat.state] || set[Object.keys(set)[0]] : null;
  }
  function pose(c, b, e, art) {
    const p = e.pat;
    if (!p || (art && D.MARK[p.kind] && D.MARK[p.kind].rule === 'bear' && art(e.type + '_mark'))) return;   // 전용 그림이 있으면 돌리고 누르지 않는다(점이 깨진다)
    const rear = e.x + e.w * 0.3;
    function turn(a, px, py) { c.translate(px, py); c.rotate(a); c.translate(-px, -py); }
    function squash(sx, sy) { c.translate(e.x, e.y); c.scale(sx, sy); c.translate(-e.x, -e.y); }
    if (p.kind === 'bear') {
      if (p.state === 'wind' && p.mark) turn(0.55 * clamp((p.mark.dur - p.mark.t) / 0.45, 0, 1), rear, e.y);
      else if (p.state === 'slam') turn(0.65 * clamp(p.t / 0.18, 0, 1) - 0.12, rear, e.y);
      else if (p.state === 'rest') squash(1.07, 0.9);
      else if (p.state === 'down') {   // 등을 땅에 대고 발이 하늘로 간다(머리 위의 별은 drawStates)
        const cy = e.y - e.h * 0.5;
        turn(0.16, e.x, cy); c.translate(e.x, cy); c.scale(1, -1); c.translate(-e.x, -cy);
      }
    } else if (p.kind === 'boar') {   // 크기는 처음부터 끝까지 그대로(e.scale). 달리는 박자로 몸이 앞뒤로 흔들리고, 표식을 맞으면 앞이 들리고, 닿기 직전에는 고개를 숙인다
      const near = p.mark ? clamp(1 - p.mark.t / 0.5, 0, 1) : 0, hit = p.stag > 0 ? 1 : 0;
      turn(-0.012 + 0.022 * Math.sin(b.time * Math.PI * 2 / 0.32) + 0.09 * hit - 0.05 * near * (1 - hit), rear, e.y);
    }
  }
  function hot(b, e) {
    const s = e.pat && !e.dead ? e.pat.state : null;
    if (s === 'wind' || s === 'hold' || s === 'charge' || s === 'run' || s === 'slam') return 0.7 + 0.3 * Math.sin(b.time * Math.PI * 2 / 0.5);
    return 0;
  }

  const FLASH = 0.2, RING = 0.3, DOT = 4;
  function dotDisc(c, cx, cy, r) {
    const x0 = Math.round(cx / DOT), y0 = Math.round(cy / DOT), n = Math.max(1, Math.round(r / DOT));
    for (let j = -n; j <= n; j++) {   // 왼쪽과 오른쪽을 따로 흔든다
      const half = Math.sqrt(n * n - j * j);
      const l = Math.max(0, Math.round(half + (rnd(j, 7) - 0.5) * 3.4)), rr = Math.max(0, Math.round(half + (rnd(j, 13) - 0.5) * 3.4));
      c.fillRect((x0 - l) * DOT, (y0 + j) * DOT, (l + rr + 1) * DOT, DOT);
    }
  }
  function fxFlash(c, f, k) {
    if (root.I4PIXELFX) {
      root.I4PIXELFX.flash(c, f.x, f.y, f.r, f.t / FLASH, k);
      if (f.t < RING) root.I4PIXELFX.ring(c, f.x, f.y, f.r, f.r, 'rgba(255,240,170,' + (0.8 * (1 - f.t / RING)).toFixed(3) + ')', 2);
      return;
    }
    const p = f.t / FLASH;
    if (p < 1 && k > 0) {
      const a = clamp((1 - p * p) * k, 0, 1), grow = Math.min(1, p * 2.5), rr = f.r * (0.5 + 0.4 * grow);
      const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr);
      g.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      g.addColorStop(0.3, 'rgba(255,255,245,' + (a * 0.85).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(255,244,190,' + (a * 0.4).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,236,160,0)');
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, rr, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      for (let i = 0; i < 8; i++) {   // 사방으로 뻗는 빛살
        const q = i * TAU / 8 + 0.2, len = f.r * (i % 2 ? 0.55 : 0.9) * (0.55 + 0.45 * grow), half = 3 + 7 * (1 - p);
        const nx = -Math.sin(q) * half, ny = Math.cos(q) * half;
        c.beginPath(); c.moveTo(f.x + nx, f.y + ny); c.lineTo(f.x + Math.cos(q) * len, f.y + Math.sin(q) * len); c.lineTo(f.x - nx, f.y - ny); c.closePath(); c.fill();
      }
      c.fillStyle = 'rgba(255,232,150,' + a.toFixed(3) + ')'; dotDisc(c, f.x, f.y, 34 + 14 * grow);
      c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; dotDisc(c, f.x, f.y, 23 + 10 * grow);
    }
    if (f.t < RING) {
      c.save(); c.setLineDash([10, 9]);
      circle(c, f.x, f.y, f.r, 'rgba(255,240,170,' + (0.8 * (1 - f.t / RING)).toFixed(3) + ')', 2.5);
      c.restore();
    }
  }
  function fxPierce(c, f) {
    const a = clamp(1 - f.t / f.dur, 0, 1);
    if (root.I4PIXELFX) { root.I4PIXELFX.ray(c, f.x0, f.y0, f.x1, f.y1, a); return; }
    c.lineCap = 'round';
    const line = function (color, width) {
      c.strokeStyle = color; c.lineWidth = width;
      c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(f.x1, f.y1); c.stroke();
    };
    line('rgba(90,200,255,' + (0.35 * a).toFixed(3) + ')', 30 * a + 6);
    line('rgba(150,230,255,' + (0.8 * a).toFixed(3) + ')', 14 * a + 2);
    line('rgba(255,255,255,' + a.toFixed(3) + ')', 6 * a + 1);
    c.lineCap = 'butt';
  }
  const rnd = function (i, n) { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  function fxFire(c, f, b, o) {
    const a = clamp((f.dur - f.t) / 0.8, 0, 1) * clamp(f.t / 0.15, 0, 1), y = D.FIELD.groundY;
    const rr = (f.x1 - f.x0) / 2 + 48, pulse = 0.9 + 0.1 * Math.sin(b.time * 11);
    c.save(); c.translate((f.x0 + f.x1) / 2, y + 4); c.scale(1, 0.18);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rr);
    g.addColorStop(0, 'rgba(255,200,80,' + (0.85 * a * pulse).toFixed(3) + ')');
    g.addColorStop(0.65, 'rgba(255,110,30,' + (0.6 * a * pulse).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(200,50,20,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.fill();
    c.restore();
    const list = [];
    for (let x = f.x0 + 6, i = 1; x < f.x1 - 4; i++) {
      const edge = clamp(Math.min(x - f.x0, f.x1 - x) / 60, 0.5, 1), swell = Math.max(0, Math.sin(x * 0.047 + 1.1));
      list.push({ x: x, y: y + 2 + rnd(i, 1) * 13, h: (20 + rnd(i, 2) * 24 + 24 * swell) * edge, w: 20 + rnd(i, 3) * 20, i: i });
      x += 7 + rnd(i, 4) * 15;
    }
    list.sort(function (p, q) { return p.y - q.y; });
    for (const q of list) o.flame(q.x, q.y, q.h, q.w, b.time, q.i * 2.39, a);
  }
  function fxDrag(c, f, o) {
    for (const it of f.list) {
      const e = it.e, off = it.boss ? { dx: 0, dy: 0 } : C.crowdOffset(e);
      const x = e.x + off.dx, y = e.y + off.dy - (e.kind === 'air' && !it.boss ? 0 : e.h / 2);
      const end = e.dead ? f.hitT + 0.1 : f.holdT, fade = clamp(1 - (f.t - end) / 0.15, 0, 1);
      const reach = clamp(f.t / f.throwT, 0, 1), tx = f.ax + (x - f.ax) * reach, ty = f.ay + (y - f.ay) * reach;
      if (fade > 0) {
        c.save(); c.globalAlpha = fade;
        c.strokeStyle = DARK; c.lineWidth = 6;
        c.beginPath(); c.moveTo(f.ax, f.ay); c.lineTo(tx, ty); c.stroke();
        c.strokeStyle = '#d9b37a'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(f.ax, f.ay); c.lineTo(tx, ty); c.stroke();
        o.head(tx, ty, Math.atan2(ty - f.ay, tx - f.ax));
        c.restore();
      }
      const q = (f.t - f.hitT) / 0.25;
      if (q >= 0 && q < 1) {   // 땅에 닿은 자리의 흙먼지
        c.strokeStyle = 'rgba(230,215,180,' + (0.85 * (1 - q)).toFixed(3) + ')'; c.lineWidth = 6;
        c.beginPath(); c.ellipse(it.x, D.FIELD.groundY, 18 + q * 56, (18 + q * 56) * 0.3, 0, 0, TAU); c.stroke();
      }
    }
  }
  function fxBomb(c, f, o) {
    if (f.done) return;
    const p = clamp(f.t / f.dur, 0, 1);
    const x = f.x0 + (f.x - f.x0) * p, y = f.y0 + (f.y - f.y0) * p - 150 * 4 * p * (1 - p);
    c.save(); c.translate(x, y); c.scale(2.2, 2.2);
    o.bomb(0, 0, true);
    c.restore();
    c.save(); c.setLineDash([8, 8]);
    circle(c, f.x, f.y, 26, 'rgba(255,210,120,0.8)', 3);
    c.restore();
  }

  function drawBombLamp(c, b) {
    for (const e of b.enemies) {
      if (e.dead || !e.pat || e.pat.kind !== 'cart') continue;
      const off = C.crowdOffset(e), x = e.x + off.dx + e.w * 0.36, y = e.y + off.dy - e.h * 0.56;
      const on = (Math.floor(e.pat.blink) & 1) === 0, ty = y - 58;
      c.save();
      c.strokeStyle = DARK; c.lineWidth = 4;
      for (let i = -1; i <= 1; i++) {
        c.fillStyle = on ? '#ff5a3c' : '#b4302a';
        c.beginPath(); c.rect(x + i * 15 - 7, y - 36 - (i === 0 ? 7 : 0), 14, 46); c.stroke(); c.fill();
      }
      c.fillStyle = '#d9a72c'; c.beginPath(); c.rect(x - 25, y - 17, 50, 11); c.stroke(); c.fill();
      c.strokeStyle = '#e8dcc0'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(x, y - 43); c.quadraticCurveTo(x + 2, ty + 2, x + 14, ty); c.stroke();
      const r = on ? 46 : 18;
      const g = c.createRadialGradient(x + 14, ty, 0, x + 14, ty, r);
      g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.3, 'rgba(255,120,40,0.85)'); g.addColorStop(1, 'rgba(255,40,20,0)');
      c.fillStyle = g; c.fillRect(x + 14 - r, ty - r, r * 2, r * 2);
      c.strokeStyle = '#ffe39a'; c.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + b.time * 7, d = on ? 24 : 12;
        c.beginPath(); c.moveTo(x + 14 + Math.cos(a) * 7, ty + Math.sin(a) * 7); c.lineTo(x + 14 + Math.cos(a) * d, ty + Math.sin(a) * d); c.stroke();
      }
      c.restore();
    }
  }
  function drawSlugs(c, b) {
    for (const h of b.slugs || []) {
      if (h.dead) continue;
      const k = Math.min(1, h.t / h.dur);
      const vx = h.x1 - h.x0, vy = h.y1 - h.y0 - Math.cos(Math.PI * k) * Math.PI * D.MARK.slug.arc;
      c.save(); c.translate(h.x, h.y); c.rotate(Math.atan2(vy, vx)); c.scale(1.25, 1.25);
      const len = 92 + 14 * Math.sin(b.time * 38);
      c.fillStyle = 'rgba(255,120,40,0.75)';
      c.beginPath(); c.moveTo(-8, -13); c.lineTo(-len, 0); c.lineTo(-8, 13); c.closePath(); c.fill();
      c.fillStyle = '#ffe39a';
      c.beginPath(); c.moveTo(-8, -7); c.lineTo(-len * 0.6, 0); c.lineTo(-8, 7); c.closePath(); c.fill();
      c.fillStyle = '#5a606e'; c.strokeStyle = DARK; c.lineWidth = 4;
      c.beginPath(); c.moveTo(19, 0); c.lineTo(6, -13); c.lineTo(-14, -13); c.lineTo(-9, 0); c.lineTo(-14, 13); c.lineTo(6, 13); c.closePath(); c.stroke(); c.fill();
      c.fillStyle = '#ff5a3c'; c.fillRect(-6, -13, 6, 26);
      c.fillStyle = '#c9d2e4'; c.fillRect(2, -9, 8, 4);
      c.restore();
    }
  }
  function fxTumble(c, f, o) {
    const it = o.art && (o.art(f.type + '_mark') || o.art(f.type));
    if (!it) return;
    const p = f.t / f.dur, fall = it.meta && it.meta.acts && it.meta.acts.fall;
    const x = f.x + (fall ? 250 : 430) * p * (1.5 - 0.5 * p), hop = Math.abs(Math.sin(p * Math.PI * 2.6)) * 90 * (1 - p);
    c.save();
    c.globalAlpha = p > 0.75 ? clamp((1 - p) * 4, 0, 1) : 1;
    if (fall) {   // 장면 자체가 구르는 그림이라 돌리지 않는다
      const fr = fall[0] + Math.min(fall[1] - 1, Math.floor(f.t * it.fps * 0.6));
      o.sheet(c, it, fr, x, f.y - hop * 0.4, { scale: f.type === 'bike' ? f.scale : 1 });
    } else {
      c.translate(x, f.y - 62 - hop); c.rotate(Math.min(1, p * 1.15) * TAU * 1.5);
      o.sheet(c, it, 6, 0, 62, null);
    }
    c.restore();
    for (let i = 0; i < 22; i++) {
      const q = (p * 2.4 + rnd(i, 4)) % 1, s = Math.max(3, Math.round(10 * (1 - q)));
      c.fillStyle = i % 3 ? '#b9a27a' : '#ffd27a';
      c.fillRect(Math.round(x - 40 + q * 150), Math.round(f.y - 4 - Math.sin(q * Math.PI) * 46 * rnd(i, 6)), s, s);
    }
  }
  function fxPlate(c, f) {
    const p = f.t / f.dur, w = f.w * 0.3, h = f.h * 0.56;
    const x = f.x + 300 * p * (2 - p), drop = Math.min(1, p * 3.5);
    c.save();
    c.globalAlpha = p > 0.75 ? clamp((1 - p) * 4, 0, 1) : 1;
    if (root.I4PIXELFX) root.I4PIXELFX.plate(c, x, f.y - 8 - (1 - drop) * f.h * 0.28, w, h, 1.38 * drop);
    else {
    c.translate(x, f.y - 8 - (1 - drop) * f.h * 0.28); c.rotate(1.38 * drop);
    c.fillStyle = '#4a505e'; c.strokeStyle = DARK; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-w / 2, -h); c.lineTo(w / 2, -h * 0.82); c.lineTo(w / 2, 0); c.lineTo(-w / 2, 0); c.closePath(); c.stroke(); c.fill();
    c.fillStyle = '#6c7385'; c.fillRect(-w / 2 + 6, -h * 0.72, w - 12, 10);
    c.fillStyle = '#d9a72c'; c.fillRect(-w / 2 + 6, -h * 0.34, w - 12, 12);
    c.fillStyle = '#c9d2e4';
    for (let i = 0; i < 4; i++) { c.fillRect(-w / 2 + 8 + i * (w - 20) / 3, -h * 0.55, 5, 5); c.fillRect(-w / 2 + 8 + i * (w - 20) / 3, -12, 5, 5); }
    }
    c.restore();
    if (p < 0.8) {   // 바닥을 긁는 불티는 오른쪽으로
      c.strokeStyle = '#ffd27a'; c.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        const q = (p * 4 + i * 0.37) % 1, sx = x + 10 + q * 90, sy = f.y - 3 - Math.sin(q * Math.PI) * (10 + (i % 3) * 9);
        if (root.I4PIXELFX) root.I4PIXELFX.line(c, sx, sy, sx + 14, sy + (q - 0.5) * 8, '#ffd27a', 2);
        else { c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 14, sy + (q - 0.5) * 8); c.stroke(); }
      }
    }
  }
  function fxWave(c, f, k) {
    const p = f.t / f.dur, R = f.r * (0.35 + 0.65 * (1 - (1 - p) * (1 - p)));
    c.save();
    c.globalAlpha = clamp((1 - p) * 1.4, 0, 1);
    const dust = ['#b9a27a', '#8a7458', '#d6c49c'];
    for (let i = 0; i < 90; i++) {   // 잘게 부서진 흙 조각(한 덩어리로 뭉치지 않게 점 단위)
      const a = i / 90 * TAU + rnd(i, 9) * 0.2, rr = R * (0.55 + 0.5 * rnd(i, 3));
      const x = f.x + Math.cos(a) * rr + 24 * p, y = f.y + Math.sin(a) * rr * 0.26 - Math.sin(Math.PI * p) * 46 * rnd(i, 11);
      const s = Math.max(3, Math.round((1 - p * 0.7) * (5 + 9 * rnd(i, 5))));
      c.fillStyle = dust[i % 3]; c.fillRect(Math.round(x - s / 2), Math.round(y - s), s, s);
    }
    if (k > 0 && p < 0.55) {   // 바깥으로 튀는 불티 줄(고리 선은 그리지 않는다)
      c.globalAlpha = (1 - p / 0.55) * k;
      c.strokeStyle = '#ffd27a'; c.lineWidth = 5;
      for (let i = 0; i < 16; i++) {
        const a = Math.PI + (i + 0.5) / 16 * Math.PI, d = R * (0.5 + 0.5 * rnd(i, 7)) * (0.6 + p);
        const cs = Math.cos(a), sn = Math.sin(a) * 0.7;
        c.beginPath(); c.moveTo(f.x + cs * d * 0.75, f.y - 30 + sn * d * 0.75); c.lineTo(f.x + cs * d + 20 * p, f.y - 30 + sn * d); c.stroke();
      }
    }
    c.restore();
  }
  function drawField(c, b, o) {
    for (const f of b.skillFx || []) if (f.kind === 'fire') fxFire(c, f, b, o);
    drawScraps(c, b, o.scrap, o);
    drawStates(c, b);
    for (const f of b.markFx || []) { if (f.kind === 'plate') fxPlate(c, f); else if (f.kind === 'wave') fxWave(c, f, o.k); else if (f.kind === 'tumble') fxTumble(c, f, o); }
    if (!(o.art && o.art('cart_mark'))) drawBombLamp(c, b);   // 전용 그림에는 폭탄이 그려져 있다
    for (const f of b.skillFx || []) {
      if (f.kind === 'flash') fxFlash(c, f, o.k);
      else if (f.kind === 'pierce') fxPierce(c, f);
      else if (f.kind === 'drag') fxDrag(c, f, o);
      else if (f.kind === 'bomb') fxBomb(c, f, o);
    }
    for (const m of b.marks || []) if (!m.dead) drawMark(c, m, o.k);
    drawSlugs(c, b);   // 날아오는 탄은 고리 위에: 고리에 가려 안 보이지 않게
  }

  function ready(now, n) { readyAt[n === 2 ? 1 : 0] = now; }
  function slot(b, n) {   // n = 2 면 2번 칸(아직 안 열렸으면 null)
    const s = b && !b.practice && (n === 2 ? b.skill2 : b.skill);
    if (!s) return null;
    const since = b.time - readyAt[n === 2 ? 1 : 0];
    return { left: Math.max(0, s.cd), name: s.name, desc: s.desc || '', icon: s.icon || ICON[s.hero], frac: s.max > 0 ? clamp(1 - s.cd / s.max, 0, 1) : 1, flash: since >= 0 && since < 0.6, since: since, cut: s.cut || 0 };
  }
  function drawSlot(c, s, x, y, w, h, o) {
    const full = s.frac >= 1;
    o.box(x, y, w, h, 12, 'rgba(17,19,26,0.95)');
    const r = 11, i = 2.5, len = 2 * (w + h - 4 * i - 4 * r) + TAU * r;
    function edge() {   // 위 가운데에서 시계 방향으로 도는 둥근 테두리
      const l = x + i, t = y + i, rr = x + w - i, bb = y + h - i;
      c.beginPath(); c.moveTo(x + w / 2, t);
      c.arcTo(rr, t, rr, bb, r); c.arcTo(rr, bb, l, bb, r); c.arcTo(l, bb, l, t, r); c.arcTo(l, t, rr, t, r); c.closePath();
    }
    c.save();
    edge(); c.strokeStyle = '#3a4260'; c.lineWidth = 4; c.stroke();
    edge(); c.strokeStyle = full ? '#ffd27a' : '#7be3b0'; c.setLineDash([Math.max(0.01, len * s.frac), len * 2]); c.stroke();
    c.setLineDash([]);
    if (s.flash) {
      const q = s.since / 0.6;
      c.strokeStyle = 'rgba(255,210,122,' + (1 - q).toFixed(3) + ')'; c.lineWidth = 5;
      c.strokeRect(x - q * 10, y - q * 10, w + q * 20, h + q * 20);
    }
    const sq = o.square && o.square(s.icon);   // a square framed tile fills the slot, one dot a point
    c.globalAlpha = full ? 1 : 0.4;
    if (sq) o.icon(s.icon, x + w / 2 - 40, y + 5, 80);
    else o.icon(s.icon, x + w / 2 - 28, y + 11, 40);
    c.restore();
    if (sq) {   // dark backing so the words stay readable over the picture
      o.box(x + 5, y + 55, w - 10, 30, 4, 'rgba(10,8,12,0.84)');
      if (!full) o.box(x + w / 2 - 27, y + 17, 54, 31, 8, 'rgba(10,8,12,0.72)');
    }
    o.text(s.name, x + w / 2, y + 68, 13, full ? '#fff' : '#8b91a5');
    if (full) {   // ready: a filled gold tag that says so, with how to use it
      o.box(x + 7, y + 72, w - 14, 16, 5, '#ffd27a');
      o.text(o.ready + ' · ' + o.key, x + w / 2, y + 84, 12, '#14161f');
    } else {      // filling: the seconds left, large, over the dimmed picture
      o.text(o.secs(Math.ceil(s.left)), x + w / 2, y + 40, 24, '#ffffff');
      o.text(o.key, x + w / 2, y + 83, 11, '#8b91a5');
    }
    if (s.cut > 0) {   // 충전칸: a yellow frame round the slot with its short name on the top edge
      o.box(x - 3, y - 3, w + 6, h + 6, 14, null, '#ffd23f', 2);
      o.box(x + w / 2 - 19, y - 12, 38, 17, 8, '#ffd23f');
      o.text(o.charged, x + w / 2, y + 1, 12, '#161925');
    }
  }

  root.I4MARKVIEW = { drawField: drawField, drawScraps: drawScraps, drawAmber: drawAmber,markSheet: markSheet, eyes: eyes, pose: pose, hot: hot,slot: slot, drawSlot: drawSlot, ready: ready, ICON: ICON };
})(typeof window !== 'undefined' ? window : globalThis);
