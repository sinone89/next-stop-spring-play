(function () {
  'use strict';
  const D = window.I4DATA, B = window.I4BATTLE;
  const AMBER = '#ffd27a', RED = '#ff8d6b', INK = '#0d1a14', PAPER = '#ffffff', GREEN = '#7be3b0', PANEL = 'rgba(17,19,26,.95)', RULE = '#3a4260', FACE = "'Noto Sans KR', Galmuri11, sans-serif";
  const TEXT = {
    head: '출발 전 연습', sub: '적이 몰려오기 전에 손에 익혀 둡니다.', begin: '연습 시작', pass: '건너뛰기', skip: '연습 건너뛰기 ≫',
    endHead: '연습 끝', endSub: '이제부터는 진짜입니다.', go: '첫날 출발',
    aim: '표적을 꾹 누르면 총이 나갑니다',
    reload: 'R 키를 눌러 탄을 채우세요',
    walk: 'A · D 키로 빛나는 곳까지 가세요',
    reloadTouch: '장전 단추를 눌러 탄을 채우세요', walkTouch: '조이패드를 밀어 빛나는 곳까지 가세요',
    gear: '장비는 알아서 나갑니다. 지켜보세요', gearSub: '아래 칸이 다 차면 저절로 또 나갑니다',
    climb: '올라탄 적부터 쏘세요!', wall: '← 꼬리칸이 부서지면 끝',
    good: '좋아요!', tag: '연습',
  };
  const GUIDE_IDS = ['aim', 'walk', 'reload', 'gear', 'climb'];   // the first-day lines the practice stands in for

  const P = { b: null, steps: [], i: 0, phase: 'intro', stepT: 0, okT: 0, flash: 0, t: 0, onDone: null, dummies: [] };

  function kindOf(b) { const z = D.ZONES[b.zone] || D.ZONES.home; return z.roster[1] || z.filler; }   // a man-sized one, easy to see
  function dmgOf(b) { return B.gunStats(b, b.hero.gun).dmg; }
  function dummy(b, x, hp, held) {
    const e = B.debugAttach(b, kindOf(b));
    b.events.pop();                                          // no "climbed on" notice for a target
    e.x = x; e.st = 'walk'; e.mode = 'walk'; e.clung = false; e.hp = e.maxHp = hp;
    if (held) P.dummies.push({ e: e, x: x });
    return e;
  }
  function clearField(b) {
    P.dummies.length = 0;
    b.enemies.forEach(function (e) { e.dead = true; });
    b.fence.layers = [];                                     // a standing barrier would keep the last step's climber off
  }

  const STEPS = [
    { id: 'aim', fire: true,
      setup: function (b) { this.e = dummy(b, 800, dmgOf(b) * 8, true); },
      done: function () { return this.e.dead; } },
    { id: 'reload', reload: true,
      setup: function (b) { b.hero.ammo[b.hero.gun] = 1; this.started = false; },
      done: function (b) { if (b.hero.reloadT > 0) this.started = true; return this.started && b.hero.reloadT <= 0; } },
    { id: 'walk', move: true,
      setup: function (b) {
        const r = B.heroRange(b);
        this.tx = b.hero.x > (r.lo + r.hi) / 2 ? r.lo + 12 : r.hi - 12;
        this.on = 0;
      },
      done: function (b, dt) { this.on = Math.abs(b.hero.x - this.tx) < 20 ? this.on + dt : 0; return this.on > 0.2; } },
    { id: 'gear', gear: true,
      setup: function (b) {
        const hp = dmgOf(b) * 8;                             // these are not held: they walk up and the gear stops them
        [700, 765, 830].forEach(function (x) { dummy(b, x, hp, false); });
        b.equip.forEach(function (q) { if (q.interval !== null) q.timer = 1.2; });
        this.at = -1;
      },
      done: function (b) {
        if (this.at < 0 && b.events.some(function (v) { return v.t === 'eqFire'; })) this.at = P.stepT;
        return (this.at >= 0 && P.stepT - this.at > 4) || P.stepT > 10;
      } },
    { id: 'climb', fire: true, move: true, reload: true,
      setup: function (b) {
        this.e = B.debugAttach(b, kindOf(b));
        this.e.hp = this.e.maxHp = dmgOf(b) * 3;
        b.hero.ammo[b.hero.gun] = B.gunStats(b, b.hero.gun).mag;
      },
      done: function () { return this.e.dead; } },
  ];

  function enter(i) {
    clearField(P.b);
    P.i = i; P.phase = 'step'; P.stepT = 0;
    P.steps[i].setup(P.b);
    ui();
  }
  function hold(b) {                                         // the world waits: no new enemies, no arrival, the car does not break
    b.spawnIdx = b.total; b.nextPull = 1e9; b.wall.hp = b.wall.max;
    b.trip.t = 2;                                            // past the start sweep, before the first wave warning
  }

  function step(b, input, dt) {
    const S = P.steps[P.i], live = P.phase === 'step';
    const inp = Object.assign({}, input, {
      fire: live && !!S.fire && input.fire,
      reload: live && !!S.reload && input.reload,
      moveX: live && S.move ? input.moveX : 0,
    });
    hold(b);
    if (!(live && S.gear)) b.equip.forEach(function (q) { if (q.interval !== null) q.timer = Math.max(q.timer, 1); });
    B.step(b, inp, dt);
    b.trip.t = 2;
    P.dummies.forEach(function (d) { if (!d.e.dead) { d.e.x = d.x; d.e.kb = 0; d.e.st = 'walk'; d.e.mode = 'walk'; } });
    if (P.phase === 'step') {
      P.stepT += dt;
      if (S.done(b, dt)) { P.phase = 'ok'; P.okT = 0; }
    } else if (P.phase === 'ok') {
      P.okT += dt;
      if (P.okT > 1) {
        if (P.i + 1 < P.steps.length) enter(P.i + 1);
        else { clearField(b); P.phase = 'end'; ui(); }
      }
    }
  }

  let stage = null, cv = null, g = null, card = null, skipBtn = null, shown = false;

  function mount(el) {
    if (stage) return;
    stage = el;
    cv = document.createElement('canvas');
    cv.id = 'pcv'; cv.width = 2560; cv.height = 1440;
    g = cv.getContext('2d');
    const css = document.createElement('style');
    css.textContent = '#pcv{position:absolute;left:0;top:0;width:1280px;height:720px;pointer-events:none;z-index:50;display:none}' +
      '#pcard{position:absolute;left:50%;top:236px;transform:translateX(-50%);z-index:60;display:none;text-align:center;white-space:nowrap;box-sizing:border-box;min-width:560px;background:rgba(17,19,26,.96);border:2px solid #3a4260;border-radius:14px;padding:30px 40px 34px;font-family:\'Noto Sans KR\',Galmuri11,sans-serif;color:#fff}' +
      '#pcard h2{margin:0 0 12px;padding:0;border:0;background:none;font:900 30px/38px \'Noto Sans KR\',Galmuri11,sans-serif;color:#fff;text-shadow:none}' +
      '#pcard p{margin:0 0 26px;font-size:20px;font-weight:500;line-height:30px;color:#c9cede}' +
      '#pcard button,#pskip{font-family:\'Noto Sans KR\',Galmuri11,sans-serif;cursor:pointer;color:#fff;background:#1d2232;border:2px solid #3a4260;border-image:none;border-radius:10px;text-shadow:none;white-space:nowrap}' +
      '#pcard button:hover,#pskip:hover{background:#2b3148;border-color:#7be3b0}' +
      '#pcard button{font-size:22px;font-weight:700;line-height:24px;height:58px;min-width:180px;padding:0 18px;margin:0 8px}' +
      '#pcard button.main{color:#0d1a14;background:#7be3b0;border-color:#7be3b0;font-weight:900}#pcard button.main:hover{background:#a4f0cb;border-color:#a4f0cb}' +
      '#pskip{position:absolute;right:16px;top:142px;z-index:60;display:none;font-size:18px;font-weight:700;line-height:20px;height:40px;padding:0 16px}';
    document.head.appendChild(css);
    card = document.createElement('div'); card.id = 'pcard';
    skipBtn = document.createElement('button'); skipBtn.id = 'pskip'; skipBtn.textContent = TEXT.skip;
    skipBtn.onclick = function () { skipBtn.blur(); finish(); };
    stage.appendChild(cv); stage.appendChild(card); stage.appendChild(skipBtn);
    stage.addEventListener('pointerdown', function (ev) {
      if (shown && P.phase === 'step' && ev.target.tagName === 'CANVAS' && !P.steps[P.i].fire) P.flash = 0.5;
    }, true);
    window.addEventListener('keydown', function (ev) {      // Enter / Space press the card's main button
      if (!shown || ev.repeat || (ev.code !== 'Enter' && ev.code !== 'Space')) return;
      const main = card.style.display === 'block' && card.querySelector('button.main');
      if (main) { ev.preventDefault(); main.click(); }
    });
  }

  function button(label, main, fn) {
    const el = document.createElement('button'); el.textContent = label; if (main) el.className = 'main';
    el.onclick = function () { el.blur(); fn(); };
    card.appendChild(el);
  }
  function words(head, sub) {
    const h = document.createElement('h2'); h.textContent = head;
    const p = document.createElement('p'); p.textContent = sub;
    card.appendChild(h); card.appendChild(p);
  }
  function ui() {
    card.textContent = '';
    if (P.phase === 'intro') {
      words(TEXT.head, TEXT.sub);
      button(TEXT.begin, true, function () { enter(0); });
      button(TEXT.pass, false, finish);
    } else if (P.phase === 'end') {
      words(TEXT.endHead, TEXT.endSub);
      button(TEXT.go, true, finish);
    }
    card.style.display = shown && (P.phase === 'intro' || P.phase === 'end') ? 'block' : 'none';
    skipBtn.style.display = shown && (P.phase === 'step' || P.phase === 'ok') ? 'block' : 'none';
  }
  function show(on) {
    if (on === shown) return;
    shown = on;
    cv.style.display = on ? 'block' : 'none';
    ui();
  }

  function start(b, el, onDone) {
    mount(el);
    P.b = b; P.onDone = onDone; P.i = 0; P.phase = 'intro'; P.stepT = 0; P.flash = 0; P.t = 0; P.dummies.length = 0;
    P.steps = STEPS.filter(function (s) { return !s.gear || b.equip.some(function (q) { return q.interval !== null; }); });
    hold(b);
    shown = false; show(true);
  }
  function finish() {                                        // done or skipped: the game marks it and starts the real day
    const done = P.onDone;
    P.onDone = null; P.b = null;
    show(false);
    if (done) done();
  }

  function box(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function keycap(x, y, ch, down) {
    const d = down ? 4 : 0;
    g.fillStyle = 'rgba(0,0,0,.45)'; box(x - 24, y - 18, 48, 48, 8); g.fill();
    g.fillStyle = down ? GREEN : PANEL; box(x - 24, y - 24 + d, 48, 46, 8); g.fill();
    g.lineWidth = 3; g.strokeStyle = GREEN; g.stroke();
    g.fillStyle = down ? INK : PAPER; g.font = '900 26px ' + FACE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, x, y + d);
  }
  function mouseIcon(x, y, down) {
    g.fillStyle = PANEL; box(x - 17, y - 24, 34, 48, 17); g.fill();
    g.save(); box(x - 17, y - 24, 34, 48, 17); g.clip();
    g.fillStyle = down ? GREEN : '#2f6f57'; g.fillRect(x - 17, y - 24, 17, 21);
    g.restore();
    g.lineWidth = 3; g.strokeStyle = GREEN; box(x - 17, y - 24, 34, 48, 17); g.stroke();
    g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x, y - 3); g.moveTo(x - 17, y - 3); g.lineTo(x + 17, y - 3); g.stroke();
  }
  function ring(x, y, r, color) {
    const p = (P.t * 1.3) % 1;
    g.strokeStyle = color; g.lineWidth = 4;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1 - p; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r + p * 26, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
  function dim(alpha, holes) {                               // everything but the thing to do goes dark
    g.fillStyle = 'rgba(5,7,11,' + alpha + ')'; g.fillRect(0, 0, 1280, 720);
    g.globalCompositeOperation = 'destination-out';
    holes.forEach(function (o) {
      const gr = g.createRadialGradient(o[0], o[1], o[2] * 0.75, o[0], o[1], o[2] * 1.15);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(o[0], o[1], o[2] * 1.15, 0, Math.PI * 2); g.fill();
    });
    g.globalCompositeOperation = 'source-over';
  }
  function say(x, y, text, color) {                          // one line right beside the lit thing
    g.font = '900 26px ' + FACE; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + 44;
    x = Math.max(w / 2 + 16, Math.min(1264 - w / 2, x));
    g.fillStyle = PANEL; box(x - w / 2, y - 28, w, 56, 10); g.fill();
    g.lineWidth = 2; g.strokeStyle = color || AMBER; g.stroke();
    g.fillStyle = PAPER; g.fillText(text, x, y + 1);
  }
  function tapIcon(x, y, down) {
    g.fillStyle = down ? 'rgba(123,227,176,.75)' : 'rgba(123,227,176,.3)'; g.beginPath(); g.arc(x, y, down ? 20 : 24, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = GREEN; g.stroke();
  }
  function progress() {
    const n = P.steps.length;
    g.font = '700 18px ' + FACE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = PANEL; box(520, 660, 90 + n * 30, 40, 10); g.fill(); g.lineWidth = 2; g.strokeStyle = RULE; g.stroke();
    g.fillStyle = AMBER; g.fillText(TEXT.tag, 556, 681);
    P.steps.forEach(function (s, k) {
      const done = k < P.i || (k === P.i && P.phase === 'ok');
      g.fillStyle = done ? GREEN : k === P.i ? AMBER : '#4b5667';
      g.beginPath(); g.arc(612 + k * 30, 680, k === P.i && !done ? 10 : 7, 0, Math.PI * 2); g.fill();
    });
  }

  function drawStep(at) {
    const b = P.b, S = P.steps[P.i], h = b.hero, deck = D.FIELD.deckY, t = P.t, hero = [h.x, deck - 45, 68];
    const down = (t % 1) < 0.5, boost = P.flash > 0 ? 14 : 0, line = TEXT[at && TEXT[S.id + 'Touch'] ? S.id + 'Touch' : S.id];
    const pointer = at ? tapIcon : mouseIcon;
    if (S.id === 'aim') {
      const ex = S.e.x, ey = S.e.y - S.e.h / 2, r = Math.max(44, S.e.h * 0.8);
      dim(0.7, [hero, [ex, ey, r + 34]]);
      ring(ex, ey, r, AMBER);
      const k = Math.min(1, ((t % 2.2) / 2.2) * 2.2);        // show how: the mouse goes to the target and presses
      const mx = h.x + 90 + (ex + 72 - h.x - 90) * k, my = deck - 40 + (ey + 16 - deck + 40) * k;
      pointer(mx, my, k >= 1);
      say(ex, ey - r - 54, line);
    } else if (S.id === 'reload') {
      if (at) {                                              // the load button itself is drawn over this canvas
        dim(0.7, [hero, [at.load.x, at.load.y, at.load.r + 30]]);
        ring(at.load.x, at.load.y, at.load.r + 8, GREEN);
      } else {
        dim(0.7, [hero, [110, 566, 140], [318, 570, 50]]);   // the ammo card, bottom left
        keycap(h.x + 74, deck - 100, 'R', down);
        keycap(318, 570, 'R', down);
      }
      if (h.reloadT > 0 && h.reloadTotal > 0) {
        g.strokeStyle = AMBER; g.lineWidth = 6; g.beginPath();
        g.arc(h.x + 74, deck - 100, 40 + boost, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - h.reloadT / h.reloadTotal)); g.stroke();
      } else if (boost) ring(h.x + 74, deck - 100, 46, '#fff');
      say(h.x + 190, deck - 180, line);
    } else if (S.id === 'walk') {
      const tx = S.tx, dir = tx < h.x ? -1 : 1;
      dim(0.7, at ? [hero, [tx, deck - 30, 58], [at.stick.x, at.stick.y, at.stick.r + 30]] : [hero, [tx, deck - 30, 58]]);
      ring(tx, deck - 6, 30 + boost, GREEN);
      for (let n = 0; n < 3; n++) {
        const x = h.x + dir * (44 + n * 24);
        if ((tx - x) * dir < 30) break;
        g.globalAlpha = 0.35 + 0.65 * (((t * 2.5 - n * 0.4) % 1 + 1) % 1);
        g.fillStyle = GREEN; g.beginPath(); g.moveTo(x + dir * 10, deck - 30); g.lineTo(x - dir * 6, deck - 42); g.lineTo(x - dir * 6, deck - 18); g.fill();
        g.globalAlpha = 1;
      }
      if (at) ring(at.stick.x, at.stick.y, at.stick.r + 8, GREEN);
      else {
        keycap(h.x - 30, deck + 70, 'A', dir < 0 && down);
        keycap(h.x + 30, deck + 70, 'D', dir > 0 && down);
      }
      say(h.x + 120, deck - 170, line);
    } else if (S.id === 'gear') {
      const slot = at ? [at.gear.x, at.gear.y] : [60, 668];  // the first gear slot
      dim(0.55, [hero, [slot[0], slot[1], 70], [500, 530, 100], [720, 560, 170]]);
      ring(slot[0], slot[1], at ? 56 * at.k : 56, AMBER);
      g.strokeStyle = AMBER; g.lineWidth = 3; g.setLineDash([10, 10]); g.lineDashOffset = -t * 40;
      g.beginPath();
      if (at) { g.moveTo(slot[0], slot[1] - 56 * at.k); g.lineTo(482, 540); } else { g.moveTo(110, 650); g.lineTo(360, 625); g.lineTo(482, 540); }
      g.stroke(); g.setLineDash([]);
      say(640, 300, line);
      g.font = '500 20px ' + FACE; g.fillStyle = PAPER; g.textAlign = 'center';
      g.fillText(TEXT.gearSub, 640, 350);
    } else if (S.id === 'climb') {
      const e = S.e, ex = e.x, ey = e.y - e.h / 2;
      const k = at ? at.k : 1, wx = at ? at.left - 20 * k : 0, wy = at ? at.top : 0;   // where the tail car plate stands
      dim(0.7, [hero, [ex, ey, 74], [wx + 196 * k, wy + 50 * k, 190 * k]]);
      ring(ex, ey, 40, RED);
      pointer(ex + 64, ey - 16, down);
      say(ex + 160, ey - 130, line, RED);
      g.strokeStyle = RED; g.lineWidth = 4; box(wx + 13 * k, wy + 9 * k, 366 * k, 82 * k, 8); g.stroke();
      g.font = '700 20px ' + FACE; g.fillStyle = PAPER; g.textAlign = 'left';
      g.fillText(TEXT.wall, wx + 394 * k, wy + 50 * k);
    }
    pips(at);
  }
  function pips(at) {
    g.save();
    if (at) g.translate(0, at.top + 76 - 660);   // under the distance bar
    progress();
    g.restore();
  }

  function frame(dt, visible, at) {
    if (!stage || !P.b) { if (stage) show(false); return; }
    show(!!visible);
    if (!shown) return;
    P.t += dt;
    P.flash = Math.max(0, P.flash - dt);
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 1280, 720);
    if (P.phase === 'intro' || P.phase === 'end') dim(0.6, []);
    else if (P.phase === 'step') drawStep(at);
    else { say(640, 300, TEXT.good, GREEN); pips(at); }
  }

  window.I4PRACTICE = { GUIDE_IDS: GUIDE_IDS, start: start, step: step, frame: frame,
    get phase() { return P.b ? P.phase : null; }, get stepId() { return P.b && P.steps[P.i] ? P.steps[P.i].id : null; } };
})();
