import { Pane } from '../vendor/tweakpane/tweakpane-4.0.5.min.js';
import { frostSheet, drawChillAir, drawStars } from './fxstatus.js?v=0.21';
import { A, loadArt, frameOf, frameCopy, drawSheet, drawSingle, drawTip, drawArm } from './art.js?v=0.21';
import { SHOT_SCALE, ringedPic, shotStreak } from './shotlook.js?v=0.21';
import { markDots, dotsOf, widthOf, heightOf, put, putPart, cssPic } from './dots.js';   // pictures with more than one dot a screen point (D.ART.dense)
import { attackPose, stepAt, seqLen } from './foeanim.js?v=0.21';   // dev-brief-5: attack / death timing of the new enemy art
import * as FXF from './fx-foe.js?v=0.21';   // quality pass A: how enemies look when hit, packed, against the car, dying
import { drawDustCloud, dustSize } from './dustpic.js?v=0.21';
import { createGearFx, GEAR_PARTS } from './gearfx.js?v=0.21';   // v0.10: how the gear looks and moves on the car (looks only)
import * as BG from './bg25d.js?v=0.21';   // v0.7.3: the 2.5D ground (looks only; ?bg=flat = the v0.7.2 flat background)
import * as HD from './hd3d.js?v=0.21';
import { paintCloud } from './cloudshape.js?v=0.21';
import { drawStationGuest, stationDress, drawStationPerson, seenFor } from './stationguest.js?v=0.21';
import { loadSmall, person, drivenSet, hasGun,geo, upperDy, walkFrame, gazeStep, reloadFrame, kickOffset, poseFor, glide, muzzleAt, muzzleShift, loadGunArt, hasArt, draw as drawSmall, inkRound } from './small.js?v=0.21';   // the new layered small sprites (assets/small)
import { loadSeats, drawSeats, loadCab, drawCab } from './titleseats.js?v=0.21';   // the first screen's resting poses and the driver
import * as UI from './ui.js?v=0.21';   // dev/ui: the pixel frames and the labels of the reworked screens (ui.css)
import { createBossFx, BOSSFX } from './bossfx.js?v=0.21';   // boss entrance / death / elite tag (looks only)
import * as HW from './hubwalk.js';   // the hub's people: walking, foot shadows, the light of the place
import { sheetFront } from './hd3dhub.js?v=0.21';
import { createPresent, createPace } from './present.js?v=0.21';   // the one shrink onto the screen, sharper than the browser's
import { stepLose } from './fxlose.js?v=0.21';   // the defeat screen's fire, smoke and rain (looks only)

const D = window.I4DATA;
const C = window.I4CORE;
const B = window.I4BATTLE;
const Cheat = window.I4CHEAT;   // v0.7.5: admin cheat window (F2)
const Music = window.I4MUSIC || { unlock() {}, heard() {}, frame() {} };   // background music (src/music.js): told what is on screen once a frame, in frame(); the game runs without it
const I4NOTE = window.I4NOTE || { sentence() { return ''; }, show() {}, clear() {}, tick() {}, draw() {}, last() { return ''; } };   // the night notes (src/nightnote.js); without the file only the notes are missing
const Sound = window.I4SOUND || { setup() {}, play() { return false; }, event() {}, frame() {}, press() {} };   // sound effects from files (src/sound.js); without it, or without a file, the code sounds below
const F = D.FIELD;
const W = D.SCREEN.W, H = D.SCREEN.H;
const FEEL = D.FEEL;

function T(k) { return Object.prototype.hasOwnProperty.call(D.TEXT, k) ? D.TEXT[k] : k; }
function Tk(prefix, k) { return T(prefix + '.' + k); }   // dynamic keys (the key scan in the test skips these on purpose)
function charmDesc(id) { return id === 'piercer' && run && run.hero && run.hero.gun === 'ricochet' ? T('charm.piercer.ricochet') : Tk('charm', id + '.desc'); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
const DEG = Math.PI / 180;

const stage = document.getElementById('stage');
const cv = document.getElementById('cv');
const mainCtx = cv.getContext('2d');
const cvTop = document.getElementById('cvTop'), topCtx = cvTop.getContext('2d');   // v0.7.7.7b: the layer above the HTML HUD (tag tickets)
let ctx = mainCtx;   // every draw helper writes to this; draw() switches it to topCtx for the day cut-in
const MV = window.I4MARKVIEW || null;   // 들판 시험판 12-29: 표식 · 새 움직임 · 스킬의 그림 (markview.js)
const SV = window.I4SKILLVIEW || null;   // 이그네아 · 나탄스 스킬의 그림 (skillview.js)
const KIT = window.I4KIT;   // 총 · 스킬 · 패시브 · 새 장비의 등록 (kit.js)
const ui = document.getElementById('ui');
const tuneBox = document.getElementById('tune');
let pixelK = 1;
const present = createPresent(cv, document.getElementById('cvOut'), () => fit(), () => reloadBlank());
function reloadBlank() {
  try {
    const now = Date.now(), last = +window.sessionStorage.getItem('i4.redraw') || 0;
    if (now - last < 60000) return;
    window.sessionStorage.setItem('i4.redraw', String(now));
    window.location.reload();
  } catch (e) { /* no storage, so no way to tell it has already tried: leave it to the player */ }
}

let exactK = false;
const asPhone = /[?&]phone=([01])/.exec(window.location.search);
const PHONE = asPhone ? asPhone[1] === '1' : !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches === true;
if (PHONE) stage.classList.add('phoneui');   // ui.css: the few small words and pictures a phone needs bigger
let paceK = 0, fullK = 0, pace = null, paceRetried = false;
function paceStep(ms) {
  if (QS.get('pace') === '0' || (PHONE ? fullK <= 1 : fullK < 2)) return;
  if (!pace) pace = PHONE ? createPace(fullK, Object.assign({ steps: D.PHONE.steps }, D.PHONE.pace)) : createPace(fullK);
  const k = pace.push(ms);
  if (k) { paceK = k >= fullK ? 0 : k; fit(); }
}
function paceRetry() { if (paceK && !paceRetried) { paceRetried = true; paceK = 0; pace = null; fit(); } }
let fitDpr = 0;   // the ratio the last fit used: it can change without a resize event
const fill = { on: false, wide: false, top: 0, k: 1, left: 0, right: W, bottom: H, stickRight: 0, pauseLeft: W };
let pad = null, padView = null, padShown = false, padTap = false, safeNow = null, wasTall = false, eqLeft = '';
let cssK = 1;   // CSS px per game unit, as the picture stands now
function phoneFight() { return PHONE && scene === 'battle' && (overlay === 'settings' ? settingsBack : overlay) !== 'lose'; }   // the lost screen shows the whole picture
function fightWide(dpr) { return phoneFight() ? C.battleFit(window.innerWidth * dpr, window.innerHeight * dpr, W, H, D.PHONE.maxCrop) : null; }
function fit() {
  const dpr = fitDpr = window.devicePixelRatio || 1;
  let v = C.fitView(window.innerWidth * dpr, window.innerHeight * dpr, W, H, D.SCREEN.minK, D.SCREEN.maxK);
  pixelK = v.k;
  if (exactK && v.s <= D.SCREEN.maxK) pixelK = v.s;   // the first screen
  fullK = v.k;
  if (PHONE) fullK = pixelK = Math.max(1, Math.min(v.s, D.PHONE.maxK));
  if (paceK) pixelK = Math.min(pixelK, paceK);
  if (PHONE) HD.tune(Object.assign({ world: D.PHONE.world / pixelK }, D.PHONE.cost));
  const cw = Math.round(W * pixelK), ch = Math.round(H * pixelK);
  for (const c of [cv, cvTop]) if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const drawn = v, wide = fightWide(dpr);
  if (wide) v = wide;
  stage.style.left = v.x / dpr + 'px'; stage.style.top = v.y / dpr + 'px';
  stage.style.transform = 'scale(' + v.s / dpr + ')';
  cssK = v.s / dpr;
  present.size(v.w, v.h, QS.get('q') === 'low');
  if (PHONE) { phoneFit(dpr, drawn, v, !!wide); shopWide(); }
}
let shopSafe = null;
function shopWide() {
  if (!shopSafe && window.I4TOUCH) shopSafe = window.I4TOUCH.safeArea(document);
  const s = shopSafe ? shopSafe() : { l: 0, r: 0 };
  const w = Math.round(clamp((window.innerWidth - 2 * Math.max(s.l, s.r)) / cssK, W, 1600));
  stage.style.setProperty('--shop-w', w + 'px');
  stage.classList.toggle('shopnarrow', w < 1450);   // a 16:9 phone: nothing to widen into, so the shop's words step down a size
}
function phoneFit(dpr, v, at, wide) {
  fill.on = phoneFight(); fill.wide = wide;
  Object.assign(fill, { top: 0, k: 1, left: 0, right: W, bottom: H, stickRight: 0, pauseLeft: W });
  const tall = window.innerHeight > window.innerWidth;
  if (tall !== wasTall) { wasTall = tall; padDrop(); }   // the phone was turned: every finger counts as lifted
  if (fill.on && window.I4TOUCH) {
    if (!pad) {
      pad = window.I4TOUCH.newPad();
      padView = window.I4TOUCH.createView(document, { move: T('pad.move'), fire: T('pad.fire'), load: T('pad.load'), pause: T('pad.pause'), charged: T('battle.charged'),
        ready: T('battle.skillReady'), secs: function (n) { return T('battle.sec').replace('{n}', n); } });
      safeNow = window.I4TOUCH.safeArea(document);
    }
    const L = window.I4TOUCH.layout({ left: at.x / dpr, top: at.y / dpr, width: at.w / dpr, height: at.h / dpr },
      { w: window.innerWidth, h: window.innerHeight }, safeNow(), D.PHONE.pad);
    pad.setLayout(L); padView.place(L);
    Object.assign(fill, L.hud);
    if (wide) fill.k = clamp(v.s / at.s, D.PHONE.minHudK, 1);
  }
  stage.classList.toggle('fill', fill.on);
  stage.style.setProperty('--view-top', fill.top + 'px');
  stage.style.setProperty('--view-k', String((H - fill.top) / H));
  stage.style.setProperty('--hud-k', String(fill.k));
  stage.style.setProperty('--eq-bottom', (H - fill.bottom + 6) + 'px');
  if (!eqLeft) stage.style.setProperty('--eq-left', Math.round(fill.stickRight + 190) + 'px');   // until the gun plate is measured
}
function snapPx(v) { return Math.round(v * pixelK) / pixelK; }   // onto a whole canvas pixel: a picture moved by a fraction gets soft edges
window.addEventListener('resize', fit);

function store() { try { return window.localStorage; } catch (e) { return null; } }

const tune = Object.assign({}, D.TUNE_DEFAULT);
let prevWallBase = tune.wallBaseHp;
const migrated = C.migrateSaves(store());   // v0.8b: a version 3 save is converted once (a copy stays under another name)
let village = C.loadVillage(store()) || C.newVillage();   // meta save (철도 증표, built facilities, records)
let villageBefore = null;   // village copy from just before the run ended (tweak "그날 다시" after the end)
let run = null;             // the run state (core.newRun)
let snapshot = null;        // day-start copy, for the tweak "그날 다시"
let battle = null;          // battle.createBattle
let scene = 'loading';
let overlay = null;
let lastSettle = null;      // settleDay result + .day + .next ('shop' | 'charm' | 'final')
let charmChoices = [];
let charmMsg = '';
let finalResult = null;     // core.endRun result ({ shells, lines, village, final })
let shopNotes = {};         // card id -> what buying it did (which cards are sold is in run.shop, core.shopSold)
let shopMsg = '';
let shopRepairMsg = '';
let pendingReplace = null;
let pendingSeed = null;
let startOpts = null;       // { hero, comp, boxes } chosen in the departure-prep overlay ('start')
let tweakSel = { card: 'grenade', lv: 1, loadout: D.HERO_DEFAULT, treeDays: 0, boxes: 1, station: 'tank' };   // tweak panel pickers
let facPanel = null;        // facility id of the open night / eve panel
let swapGive = null;        // 무기칸: the passive picked to give up
let skillWho = null;        // 금고역 스킬: whose skills are on show
let roomsBack = false;      // 12-24: the open room panel came from the 시설 list, so closing it goes back there
let routeView = null;       // 0.10n: the route map while it is open (overlay 'route'): { run, from: 'night' | 'eve', m, sel, painter, sheets, warming }
const ROUTE_PICS = typeof Image === 'undefined' ? [] : ['z_home', 'z_sand', 'z_star', 'z_storm', 'b_worm', 'b_loco'].map(function (n) {
  return picTries(new Image(), 'assets/route/' + n + '.png');
});
let nightMsg = '', nightOk = false;
let eveMsg = '', eveOk = false;
let titleMsg = '';
let bannerT = 0, bannerText = '', bannerSub = '', bannerMax = 0, bannerKind = '', bannerDest = '', bannerBoss = '';
const portrait = { img: null, ok: false };
(function () { const im = new Image(); im.onload = function () { portrait.ok = true; }; picTries(im, 'assets/portraits/hordea.png'); portrait.img = im; })();
const silCache = {};
function bossSilhouette(name) {   // a black copy of a boss picture, built once
  if (silCache[name] !== undefined) return silCache[name];
  const im = name === 'worm' ? (BG.slots().bosses.worm || {}).img : BG.partImg(name);
  if (!im) return null;   // not loaded yet: try again next frame
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d');
  const meta = name === 'worm' ? BG.slots().bosses.worm.meta : null;
  if (meta && meta.sil) {
    const [cw] = meta.cell; c.width = cw * meta.sil.length;
    meta.sil.forEach((f, i) => x.drawImage(im, f * cw, 0, cw, im.height, i * cw, 0, cw, im.height));
  } else x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = '#07090c'; x.fillRect(0, 0, c.width, c.height);
  return (silCache[name] = c);
}
function nextStopName(day) {
  const k = Math.ceil(day / D.SEG_DAYS);
  if (k * D.SEG_DAYS >= D.DAYS_TOTAL) return T('eve.mapEnd');
  const sid = C.stationOfStop(run, k);
  return sid ? Tk('station', sid) : T('eve.mapEnd');
}
let winT = 0, loseT = 0;
let heroWalk = 0;
let weldT = 0;   // looks only: welder tick timer
const street = { x: D.STREET.heroStart, target: null, targetId: null, dir: 1 };
const PLAY_SCENES = ['battle', 'settle', 'shop', 'charm', 'night'];
let plantT = 0;   // v0.7: seconds into the planting scene

const keys = { left: false, right: false, shift: false };
const input = { moveX: 0, aimX: 900, aimY: 380, fire: false, reload: false, skill: false, skill2: false };
const mouse = { x: 900, y: 380 };

const gearFx = createGearFx({
  D: D, A: A, coarse: PHONE, ctx: function () { return ctx; }, battle: function () { return battle; },
  flashMul: function () { return flashMul(); },
  burst: function (x, y, n, color, speed, life, grav, size) { burst(x, y, n, color, speed, life, grav, size); },
  spot: function (id) { const i = slotOfGear(id); return i < 0 ? null : gearSpotOf(id, i); },
  muzzle: function (id) { return gearMuzzlePos(id); },
  headAngle: function (id, fallback) { return aimGearOf(id) ? headState(id).a : fallback; },
  headPivot: function (id) { return headPivot(id, true); },
  headState: function (id) { return headState(id); },
  spear: function (x, y, ang) { const it = artOf('proj/harpoon'); if (it) drawTip(ctx, it, x, y, ang); },
  kick: function (id) { return gearKickOf(id); },
  bob: function () { return carBob(0); }, groundVx: function () { return groundVx(); }, sand: function (x) { return sandK(x, 1); },
  center: function (t) { return B.centerOf(t); },
  strongest: function () { let best = null; if (battle) for (const e of battle.enemies) if (e.hp > 0 && (!best || e.hp > best.hp)) best = e; return best; },
  mendSpot: function () { return mendSpot(); },
  fenceX: function () { const n = battle && battle.fence && battle.fence.layers ? battle.fence.layers.length : 0; if (!n) return 0; const p = artOf('proj/barrier'); return plateLeftOf(n, 0) + ((p && p.w) || D.EQUIP_FX.fencePlateW) / 2; },
});
const bossFx = createBossFx({
  boom: function (x, y, r, big) { gearFx.boom(x, y, r, big); },
  shake: function (v) { addShake(v); },
  sfx: function (name) { sfx(name); },
  spot: function (boss, along, up) { return bossSpot(boss, along, up); },
  stamp: function () { bannerText = T('hud.bossDown'); bannerSub = ''; bannerKind = 'down'; bannerT = bannerMax = BOSSFX.stampT; },
});
let welderIconImg = null;
function gearIcon(x, y, size) {
  if (!welderIconImg) { welderIconImg = markDots(D, 'icons/icons_1', new Image()); welderIconImg.src = 'assets/icons/icons_1.png'; }
  if (welderIconImg.complete && welderIconImg.naturalWidth) putPart(ctx, welderIconImg, 2 * D.ICONS.cell[0], 3 * D.ICONS.cell[1], D.ICONS.cell[0], D.ICONS.cell[1], Math.round(x + size / 2 - 28), Math.round(y + size / 2 - 16));
}

let zz = null, zzLoading = false;
const lastPlay = {};
function initAudio() {
  Music.unlock(D);
  if (zz) { if (zz.ZZFX.x && zz.ZZFX.x.state === 'suspended') zz.ZZFX.x.resume(); return; }
  if (zzLoading) return;
  zzLoading = true;
  import('../vendor/zzfx/ZzFX.js').then(function (m) {
    zz = m;
    m.ZZFX.volume = sfxVolume();
    if (m.ZZFX.x && m.ZZFX.x.state === 'suspended') m.ZZFX.x.resume();
    Sound.setup(D, m.ZZFX.x);   // the files play through the same audio context
    sfxAhead();
  }).catch(function () { zzLoading = false; });
}
const sfxTakes = new Map();   // name -> { bufs, next }
let sfxTakesVol = -1;
function sfxTake(name) {
  const z = zz.ZZFX;
  if (z.volume !== sfxTakesVol) { sfxTakes.clear(); sfxTakesVol = z.volume; }
  let t = sfxTakes.get(name);
  if (!t) sfxTakes.set(name, t = { bufs: [], next: 0 });
  if (t.bufs.length >= D.SFX_TAKES) return t.bufs[t.next++ % t.bufs.length];
  const s = z.buildSamples.apply(z, D.SFX[name]), b = z.x.createBuffer(1, s.length, z.sampleRate);
  b.getChannelData(0).set(s);
  t.bufs.push(b);
  return b;
}
function playTake(name) {
  const z = zz.ZZFX, src = z.x.createBufferSource();
  src.buffer = sfxTake(name);
  src.connect(z.x.destination);
  src.start();
}
function sfxAhead() {
  if (typeof window.requestIdleCallback !== 'function') return;
  const names = Object.keys(D.SFX);
  const go = function (idle) {
    try {
      while (idle.timeRemaining() > 6) {
        const n = names.find(function (k) { const t = sfxTakes.get(k); return zz.ZZFX.volume !== sfxTakesVol || !t || t.bufs.length < D.SFX_TAKES; });
        if (!n || !settings.volume) return;
        sfxTake(n);
      }
    } catch (e) { return; }   // audio is optional
    window.requestIdleCallback(go);
  };
  window.requestIdleCallback(go);
}
function sfx(name) {
  Music.heard(D, name);   // the music steps back for a big bang
  if (Cheat.state.speed > 1 || !settings.volume) return;   // (fast forward is silent; volume 0 = off)
  if (Sound.play(name, settings.volume) || !zz) return;   // the file of this name; false = the code sound
  const p = D.SFX[name];
  if (!p) return;
  const now = performance.now() / 1000;
  if (now - (lastPlay[name] || -9) < D.SFX_MIN_GAP) return;
  lastPlay[name] = now;
  try { playTake(name); } catch (e) { /* audio is optional */ }
}
const GUN_SOUND = { pistol: 'shoot', shotgun: 'shotgun', rifle: 'rifle', harpoon: 'harpoon', lmg: 'compShot', sniper: 'sniperShot', launcher: 'compShot' };   // lmg: with ignea driven, src/sound.js gives it their own recording (the companion's)
const COMP_SOUND = { sniper: 'sniperShot', gunner: 'compShot' };

let settings = C.loadSettings(store());
let settingsBack = null;   // the overlay that was open before the settings window
let fsTried = false;
function sfxVolume() { return D.SFX_VOLUME * settings.volume / D.SETTINGS.volumeNow; }
function shakeMul() { return D.SETTINGS.shakeMul[settings.shake]; }
function flashMul() { return D.SETTINGS.flashMul[settings.shake]; }
function keepSettings() { C.saveSettings(store(), settings); }
function setVolume(v) {
  settings.volume = Math.max(0, Math.min(D.SETTINGS.volumeMax, v));
  keepSettings();
  if (zz) zz.ZZFX.volume = sfxVolume();
  lastPlay[D.SETTINGS.volumeSample] = -9;
  sfx(D.SETTINGS.volumeSample);
}
function setFullscreen(on) {   // a refusal leaves the switch off and the buttons working
  settings.fullscreen = on; keepSettings();
  const refused = function () { settings.fullscreen = false; keepSettings(); renderUI(); };
  try {
    let p = null;
    if (on && !document.fullscreenElement) p = document.documentElement.requestFullscreen();
    else if (!on && document.fullscreenElement) p = document.exitFullscreen();
    if (p && p.catch) p.catch(refused);
  } catch (e) { refused(); }
}
document.addEventListener('fullscreenchange', function () {
  settings.fullscreen = !!document.fullscreenElement; keepSettings();
  if (overlay === 'settings') renderUI();
});
function firstGesture(ev) {
  if (fsTried || ev.key === 'Escape') return;
  fsTried = true;
  initAudio();   // the title music starts on a click anywhere, not only on a button
  if (settings.fullscreen && !document.fullscreenElement) setFullscreen(true);
}
window.addEventListener('pointerdown', firstGesture, true);
window.addEventListener('keydown', firstGesture, true);
function paused() { return overlay === 'pause' || overlay === 'settings'; }

const guideEl = document.createElement('div');
guideEl.id = 'guide';
stage.appendChild(guideEl);
let guideTrack = C.newGuideTrack();
let guideShown = '';
function newGuideEv() { return { hits: [], walked: 0, reloadEmpty: false, gear: false }; }
let guideEv = newGuideEv();   // what happened since the last guide frame
function guideFrame(dt) {
  const inBattle = scene === 'battle' && !!battle;
  if (practicing()) { guideEv = newGuideEv(); if (guideShown) { guideShown = ''; guideEl.className = ''; } return; }   // the practice has its own lines
  const deck = inBattle ? battle.enemies.filter(function (e) { return e.st === 'deck' && !e.dead; }).length : 0;
  const info = {
    scene: scene, dt: dt, walked: guideEv.walked, hits: guideEv.hits, reloadEmpty: guideEv.reloadEmpty, gearFired: guideEv.gear, climbed: deck > 0,
    hidden: !!overlay || !!talk || (inBattle && (!!faceCut || bannerT > 0 || winT > 0 || loseT > 0 || sweepActive())),   // no firing during the start sweep, so no hint yet
    reloading: inBattle && battle.hero.reloadT > 0,
    deck: deck,
  };
  guideEv = newGuideEv();
  const r = C.guideStep(village, guideTrack, info);
  if (r.changed) C.saveVillage(store(), village);
  const line = r.id === 'shop' && run && run.comps && run.comps.length ? 'shopPals' : r.id;   // companions are only spoken of when there are some
  const key = r.id ? line + (inBattle ? '' : ' low') : '';
  if (key === guideShown) return;
  guideShown = key;
  guideEl.className = r.id ? (inBattle ? 'on' : 'on low') : '';
  stage.classList.toggle('guidelow', !!r.id && !inBattle);   // the panel makes room for the line under it
  if (r.id) guideEl.textContent = Tk('guide', PHONE && (line === 'aim' || line === 'walk' || line === 'reload') ? line + 'Touch' : line);   // thumbs, not a mouse
}
function guideDid(id) { if (C.guideDone(village, id)) C.saveVillage(store(), village); }

function facBuilt(id) {
  const f = D.FACILITIES[id];
  return !!f && (!!f.base || ((run && run.fac && run.fac[id]) || 0) >= 1);
}
function openStartOrBegin() {
  const f = village.fac;
  lockedSeen = null;
  if (!hubOpen()) { startOpts = { hero: D.HERO_DEFAULT, comp: null, boxes: 1 }; leaveVault(); return; }
  const hero = C.heroPickable(village, village.lastHero) ? village.lastHero : D.HERO_DEFAULT;
  startOpts = { hero: hero, comp: (f.fire || 0) >= 2 ? C.crewFor(village, hero)[0] || null : null,
    boxes: clamp(village.lastBoxes || 1, 1, C.maxBoxes(village.treeDays)) };   // v0.7: default = the last run's box count (inside what is unlocked)
  overlay = 'start';
  renderUI();
}
function fixStartComp() {   // the person driving cannot also ride as the companion
  const crew = C.crewFor(village, startOpts.hero);
  if (startOpts.comp && crew.indexOf(startOpts.comp) < 0) startOpts.comp = crew[0] || null;
}
function nextSeed() {
  if (pendingSeed !== null) return pendingSeed;
  if (typeof village.nextSeed !== 'number') { village.nextSeed = C.newSeed(); C.saveVillage(store(), village); }
  return village.nextSeed;
}
function leaveVault() {
  const look = C.newRun(nextSeed(), tune, village, startOpts || {});
  if (C.routeNext(look).length > 1) openRoute('eve', look);
  else beginRun();
}
function beginRun(way) {
  C.clearRun(store());   // an unfinished run is dropped without 철도 증표
  run = C.newRun(nextSeed(), tune, village, startOpts || {});
  if (way) C.routePick(run, way);   // the station picked on the route map
  delete village.nextSeed;
  village.lastHero = run.heroId;
  C.guideBegin(village, settings.guideReplay);   // v0.9c: the first run of a save, or "show it again" from the settings
  if (settings.guideReplay) { settings.guideReplay = false; keepSettings(); }
  guideTrack = C.newGuideTrack(); guideEv = newGuideEv();
  C.saveVillage(store(), village);
  pendingSeed = null; startOpts = null;
  villageBefore = null; finalResult = null; lastSettle = null;
  startDay();
}
const DAYBAND = { y: 100, h: 116, x0: 200, x1: 1080, shift: 150, ticketX: 798, zoneStay: 2.2 };
let bannerTop = '';   // the small line over the zone name; '' = an ordinary day
function zoneLine(z) {
  const zd = D.ZONES[z];
  return zd.pearlMul > 1 ? Tk('route.zone', z) + ' \u00b7 ' + T('route.scrap').replace('{n}', Math.round((zd.pearlMul - 1) * 100)) : zd.desc.split('.')[0];
}
function dayBandUp() { return bannerKind === 'day' && bannerT > 0; }
function practicing() { return scene === 'battle' && !!battle && !!battle.practice; }
function practiceDue() { const g = village.guide; return TALK_ON && !!window.I4PRACTICE && run.day === 1 && !!g && g.run && !g.done.aim; }
function startPractice() {
  battle.practice = true;
  scene = 'battle'; overlay = null; pendingReplace = null;
  faceReset(); bannerT = 0; winT = 0; loseT = 0;
  resetInput(); resetFx(); renderUI();
  window.I4PRACTICE.start(battle, stage, function () { window.I4PRACTICE.GUIDE_IDS.forEach(guideDid); startDay(); });
}
function startDay() {
  snapshot = C.daySnapshot(run);
  C.saveRun(store(), run, 'day');
  if (C.markRoad(village, run)) C.saveVillage(store(), village);
  paceRetry();
  smallRulePoints(); battle = B.createBattle(run, tune);
  if (practiceDue()) { startPractice(); return; }
  scene = 'battle';
  overlay = null;
  pendingReplace = null;
  faceReset();
  const parts = [];
  if (run.day === 1) parts.push(run.day + T('hud.day') + ' / ' + D.DAYS_TOTAL + T('hud.ofDays'));
  const zoneNew = (run.day - 1) % D.SEG_DAYS === 0 ? C.zoneOf(run, run.day) : '';
  const kind = C.dayKind(run.day, C.boxesOf(run));
  if (kind === 'elite') parts.push(T('hud.eliteDay'));
  if (kind === 'boss') parts.push(T('hud.bossDay'));
  bannerText = run.day === 1 ? run.runNo + T('run.migration') : run.day + T('hud.day') + ' / ' + D.DAYS_TOTAL + T('hud.ofDays');
  bannerSub = parts.join(' · ');
  bannerTop = '';
  if (zoneNew) { bannerTop = [bannerText].concat(parts).join(' · '); bannerText = Tk('zone', zoneNew); bannerSub = zoneLine(zoneNew); }
  bannerKind = 'day'; bannerDest = nextStopName(run.day);
  bannerT = bannerMax = D.CUTIN.inT + (zoneNew ? DAYBAND.zoneStay : D.CUTIN.stay) + D.CUTIN.outT;
  const heard = I4RADIO.start(D, { day: run.day, runNo: run.runNo, zone: C.zoneOf(run, run.day), heroId: run.heroId, comps: (run.comps || []).map((c) => c.type), boxes: run.boxes, station: bannerDest, seen: village.seenTalk });   // 12-24: one radio line a day, under the band
  if (heard && heard.why) { village.seenTalk.push('why_' + heard.why); C.saveVillage(store(), village); }   // the reason is told once per land
  if (heard && heard.story) { village.seenTalk.push(heard.story); C.saveVillage(store(), village); }
  winT = 0; loseT = 0;
  resetInput();
  resetFx();
  prepJoin();
  renderUI();
  if (run.day === 1) talkOnce('depart', null);   // the fight stands still until it is read or skipped
}
function finishWin() {
  const sum = B.summary(battle);
  const day = run.day;
  battle.bullets.length = 0;   // nothing frozen mid-air behind the panels
  if (battle.bombs) battle.bombs.length = 0;
  if (battle.bolts) battle.bolts.length = 0;
  resetFx();
  winT = 0;
  for (const e of battle.enemies) {   // nobody stays standing behind the settlement panel
    const c = B.centerOf(e);
    if (fx.ghosts.length < GHOST_MAX) fx.ghosts.push({ x: c.x, y: c.y, type: e.type, t: GHOST_LIFE });
  }
  battle.enemies = [];
  battle.settled = true;   // the money now holds the kills: the screen figure stops adding them
  lastSettle = C.settleDay(run, sum, tune);
  lastSettle.day = day;
  lastSettle.next = C.afterSettle(run);
  if (lastSettle.next === 'shop') {
    C.openShop(run, tune);
    shopNotes = {}; shopMsg = ''; shopRepairMsg = '';
    C.saveRun(store(), run, 'shop');
  } else if (lastSettle.next === 'charm') {
    charmChoices = C.drawLoot(run); charmMsg = '';
    C.saveRun(store(), run, 'charm');
  } else {
    const pals = (run.comps || []).map((c) => D.COMP_WHO[c.type]);   // who came along (read before the run record is dropped)
    doEnd('arrive');
    bannerT = 0;   // the arrival band is over: it would stay frozen behind the talk
    const tr = finalResult && finalResult.tree;
    talkChain(['boss30b', 'firstArrive'].concat(pals.map((w) => 'withArrive_' + w)).filter((id) => D.TALK[id]), function () {
      if (tr && tr.gain > 0) startPlant(); else { scene = 'final'; overlay = null; renderUI(); }
    });
    return;
  }
  scene = 'settle';
  overlay = null;
  renderUI();
  if (lastSettle.slotGain) sfx('build');   // a gear seat was added
  if (day === 15) talkOnce('boss15b', null);   // the digger is gone
}
function cancelSaved(state) {
  const counted = state.record.daysWon > 0;
  run = null; battle = null; snapshot = null; lastSettle = null; villageBefore = null;
  finalResult = C.cancelRun(store(), village, state);
  finalResult.cancelled = true; finalResult.whoLine = 'final_fail_1'; finalResult.stopDay = state.day;
  if (counted) { C.guideEnd(village, false); C.saveVillage(store(), village); }   // no day won: the tutorial lines stay for the next run
  scene = 'final'; overlay = null;
  resetInput(); resetFx();
  renderUI();
}
function doEnd(outcome) {
  villageBefore = C.clone(village);
  finalResult = C.endRun(store(), village, run, outcome);
  if (outcome === 'lose') village.loseDue = C.zoneOf(run, run.day);
  C.guideEnd(village, outcome === 'lose'); C.saveVillage(store(), village);
}
function goShop() {
  if (!run.shop) C.openShop(run, tune);
  shopNotes = {}; shopMsg = ''; shopRepairMsg = '';
  C.saveRun(store(), run, 'shop');
  scene = 'shop'; overlay = null;
  renderUI();
}
function afterCharmGo() {
  if (C.afterCharm(run) === 'night') { C.enterNight(run); enterNightScene(); }
  else { run.shop = null; goShop(); }
}
function enterNightScene() {
  if (!run.night) C.enterNight(run);
  C.saveRun(store(), run, 'night');
  battle = null;
  scene = 'night'; overlay = null;
  hubSnap();
  nightMsg = ''; nightOk = false; facPanel = null; swapGive = null;
  I4NOTE.clear();
  resetInput(); resetFx();
  renderUI();
  if (run.day % D.SEG_DAYS === 0) talkOnce('station' + run.day, null);   // the stations of day 5 ... 25
}
function resumePhase(phase) {
  if (phase === 'night') { snapshot = null; enterNightScene(); return; }
  if (phase === 'shop') { snapshot = null; battle = null; goShop(); return; }
  if (phase === 'charm') {
    snapshot = null; battle = null;
    charmChoices = C.drawLoot(run); charmMsg = '';
    scene = 'charm'; overlay = null; renderUI();
    return;
  }
  startDay();
}
const TITA = { on: false, ui: false, scene: null, nine: {} };   // v0.7.7b: the title picture (pre-scaled x3 once) and whether the UI pieces are there
async function loadTitleArt() {
  const names = ['plate', 'btn_normal', 'btn_hover', 'btn_pressed', 'btn_disabled'];
  await Promise.all([
    hubImgP('assets/title/scene.png').then(function (im) {
      if (!im) return;
      const off = document.createElement('canvas'); off.width = im.width * 3; off.height = im.height * 3;
      const g = off.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, off.width, off.height);
      TITA.scene = off; TITA.on = true;
    }),
    Promise.all(names.map(function (n) { return hubImgP('assets/title/ui_' + n + '.png'); })).then(function (got) {
      TITA.ui = got.every(function (x) { return !!x; });
      if (TITA.ui) document.body.classList.add('art-title-ui');
    })
  ].concat(['dialog', 'nameplate', 'mark_small'].map(function (n) {   // the dialogue pieces (9-slice from their JSON; missing = the old rectangles)
    return Promise.all([hubImgP('assets/title/ui_' + n + '.png'), hubJsonP('assets/title/ui_' + n + '.json')]).then(function (p) {
      if (p[0] && p[1]) TITA.nine[n] = { img: p[0], meta: p[1] };
    });
  }), [
    loadSeats(D.TITLE.seats, function (url) { return hubImgP(url).then(function (im) { return im && markDots(D, url.replace(/^assets\/|\.png$/g, ''), im); }); }).then(function (s) { TITA.seats = s; }),
    loadCab(D.TITLE.cab, hubImgP).then(function (c) { TITA.cab = c; })
  ]));
}
let titleT = 0;   // v0.7.7: seconds on the title screen (slow zoom, smoke, dust motes)
const titleFx = { smoke: [], motes: [] };
function titleUpdate(dt) {
  titleT += dt;
  titleHDUpdate(dt);
  const TT = D.TITLE, sm = titleFx.smoke;
  if (sm.length < TT.smoke && Math.random() < dt * 6) sm.push({ x: TITA.on ? 185 + Math.random() * 8 - 4 : 120 + Math.random() * 360, y: TITA.on ? 377 : 470 + Math.random() * 40, r: 4 + Math.random() * 4, a: 0.42, vx: 14 + Math.random() * 12, vy: -(16 + Math.random() * 12), life: 0 });
  for (let i = sm.length - 1; i >= 0; i--) { const q = sm[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += 2.6 * dt; if (q.life > 4) sm.splice(i, 1); }
  const mo = titleFx.motes;
  while (mo.length < TT.motes) mo.push({ x: Math.random() * W, y: 200 + Math.random() * 300, ph: Math.random() * 6.28 });
  for (const m of mo) { m.x += 14 * dt; m.y += Math.sin(titleT * 0.7 + m.ph) * 6 * dt; if (m.x > W + 10) { m.x = -10; m.y = 200 + Math.random() * 300; } }
}
const titleHD = { t: 0, cam: 0, frames: 0, smoke: [], ash: [], sparks: [], art: null, dt: 0 };
function titleHDReady() {
  if (!hd.on || !newCarOn() || !S3ART.rooms.loco || !A.img['train/coupler_g'] || D.TITLE.hd.cars.some((k) => !A.it[k])) return false;
  if (hd.ready === null) hd.ready = HD.init();
  if (!hd.ready) hd.on = false;
  return hd.ready;
}
function titleDrop() {   // how far the picture still sits under its place: the camera comes down from the sky once, a click or a key ends it
  const TH = D.TITLE.hd, k = Math.min(1, titleHD.t / TH.descendSec);
  return Math.round(TH.descendPx * (1 - k * k * (3 - 2 * k)));
}
function titleSkip() { if (scene === 'title' && titleHD.frames > 1) titleHD.t = Math.max(titleHD.t, D.TITLE.hd.descendSec); }
window.addEventListener('pointerdown', titleSkip, true);
window.addEventListener('keydown', titleSkip, true);
const titlePt = (x, y) => [D.TITLE.hd.left + x * D.TITLE.hd.scale, D.TITLE.hd.railY + (y - titleWheelBottom()) * D.TITLE.hd.scale];   // train picture px -> screen
const titleWheelBottom = () => { const m = A.it['train/tail_body'].meta; return Math.round(GEO.deckY - m.deck_y) + m.wheel_centre_y + m.wheel_radius; };
function titleHDUpdate(dt) {
  const TH = D.TITLE.hd;
  titleHD.dt = dt;
  if (titleHD.frames > 1) titleHD.t += dt;   // the clock starts once the scene is really on screen (the first 3D build takes a moment)
  titleHD.cam += TH.scroll * dt;
  if (!newCarOn() || !S3ART.rooms.loco) return;
  const sm = titleHD.smoke, chim = titlePt(TH.chimney[0], TH.chimney[1]);
  if (sm.length < TH.smoke && Math.random() < dt * 9) sm.push({ x: chim[0] + Math.random() * 4 - 2, y: chim[1], r: 3 + Math.random() * 3, a: 0.6, vx: 34 + Math.random() * 20, vy: -(20 + Math.random() * 14), life: 0 });
  for (let i = sm.length - 1; i >= 0; i--) { const q = sm[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx += 14 * dt; q.vy *= 1 - 0.35 * dt; q.r += 4.2 * dt; if (q.life > 3.6) sm.splice(i, 1); }
  const ash = titleHD.ash;
  while (ash.length < TH.ash) ash.push({ x: Math.random() * W, y: 90 + Math.random() * 540, v: 30 + Math.random() * 55, ph: Math.random() * 6.28, s: Math.random() < 0.8 ? 2 : 3 });
  for (const m of ash) { m.x += m.v * dt; m.y += Math.sin(titleHD.t * 1.3 + m.ph) * 9 * dt + 4 * dt; if (m.x > W + 8 || m.y > H) { m.x = -8 - Math.random() * 60; m.y = 90 + Math.random() * 500; } }
  const sp = titleHD.sparks;
  if (Math.random() < dt * TH.sparks) {
    const w = TH.sparkAt[Math.floor(Math.random() * TH.sparkAt.length)], p = titlePt(w, titleWheelBottom() - 2);
    for (let i = 0; i < 3; i++) sp.push({ x: p[0], y: p[1], vx: 50 + Math.random() * 90, vy: -(12 + Math.random() * 46), life: 0.22 + Math.random() * 0.2 });
  }
  for (let i = sp.length - 1; i >= 0; i--) { const q = sp[i]; q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 190 * dt; if (q.life <= 0) sp.splice(i, 1); }
}
function titleSkyAbove(x) {   // the sky over the usual top edge: it grows out of the sky picture's own top colour, with thin streaks of cloud on the art's dot grid
  const tall = D.TITLE.hd.descendPx, drift = titleHD.cam * 0.05, seam = 28;
  if (!titleHD.topCol) {   // read once: the average of a row just under the seam
    const d = x.getImageData(0, tall + 6, W, 1).data, sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
    titleHD.topCol = sum.map((v) => Math.round(v / W));
  }
  const c = titleHD.topCol, rgb = (k, a) => 'rgba(' + c.map((v) => Math.round(v * k)).join(',') + ',' + a + ')';
  const gr = ctx.createLinearGradient(0, -tall, 0, seam);
  gr.addColorStop(0, rgb(0.62, 1)); gr.addColorStop(tall / (tall + seam), rgb(1, 1)); gr.addColorStop(1, rgb(1, 0));
  ctx.fillStyle = gr; ctx.fillRect(0, -tall, W, tall + seam);
  const streak = (x, y, w, h, c) => { const gx = ((x + drift) % (W + 420) + W + 420) % (W + 420) - 210; rect(Math.round(gx / 3) * 3, y, w, h, c); rect(Math.round(gx / 3) * 3 + w * 0.18, y - h, w * 0.55, h, c); rect(Math.round(gx / 3) * 3 + w * 0.34, y + h, w * 0.5, h, c); };
  for (let i = 0; i < 7; i++) streak(i * 263, -tall + 44 + ((i * 97) % Math.max(60, tall - 70)), 90 + (i * 61) % 170, 3 + 3 * (i % 2), 'rgba(255,190,150,' + (0.07 + 0.03 * (i % 3)).toFixed(2) + ')');
}
function titleBirds() {   // now and then a small flock crosses far off (drawn into the sky, so it stays behind everything on the ground)
  const TH = D.TITLE.hd, k = (titleHD.t + TH.birdEvery - TH.birdFirst) % TH.birdEvery;
  if (k > TH.birdCross) return;
  const x0 = -60 + (W + 160) * (k / TH.birdCross), flap = Math.floor(titleHD.t * 5);
  for (let i = 0; i < 6; i++) {
    const x = Math.round((x0 - i * 17 - (i % 2) * 6) / 2) * 2, y = Math.round((TH.birdY + Math.abs(i - 2) * 7 + Math.sin(k * 1.7 + i) * 3) / 2) * 2, up = (flap + i) % 2 ? -2 : 2;
    rect(x, y, 4, 2, '#2a1a20'); rect(x - 4, y + up, 4, 2, '#2a1a20'); rect(x + 4, y + up, 4, 2, '#2a1a20');
  }
}
function blankCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function titleSeats(t) {   // everyone met so far rests on the tail car: drawn after the train, in the board's own pixels (ctx carries the board's transform)
  if (!TITA.seats) return;
  const TH = D.TITLE.hd, m = ctx.getTransform();
  const bob = Math.floor(t * 5 + 3 * 1.7) % 3 === 0 ? 1 : 0, top = Math.round(GEO.deckY - A.it['train/tail_body'].meta.deck_y) - bob;   // rides with the tail car (car 3)
  const p = titlePt(TH.tailX, top);
  drawSeats(ctx, D.TITLE.seats, TITA.seats, { met: D.HERO_ORDER.filter((id) => C.heroOpen(village, id)), x: m.a * p[0] + m.e, y: m.d * p[1] + m.f, d: m.a * TH.scale, t: t, make: blankCanvas, sharpen: D.TITLE.seats.sharpen });
}
function titleCab(t, cut) {   // the driver at the engine's controls, on the back wall of the cab (cut: the engine stands in 3D behind this board)
  if (!TITA.cab) return;
  const T = D.TITLE.cab, TH = D.TITLE.hd, m = ctx.getTransform(), c = titleCars().cars[0], snap = (v) => Math.round(v * pixelK) / pixelK;
  let [x, y] = titlePt(c.x, c.y), f = 1;
  if (cut) { const g = HD.geo(hd.hz); x = snap(x); y = snap(y); f = g.s(g.zNear + T.deep * TH.scale) / g.s(g.zNear); }
  y -= snap(titleBob(t, 0) * TH.scale);   // rides with the engine (car 0)
  drawCab(ctx, T, TITA.cab, { x: m.a * x + m.e, y: m.d * y + m.f, d: m.a * TH.scale, f: f, cx: m.a * W / 2 + m.e, cy: m.d * hd.hz + m.f, t: t, make: blankCanvas, sharpen: D.TITLE.seats.sharpen });
}
function titlePeople(t) {   // only without the seat pictures: the last person picked stands at the back of the tail car with up to two friends
  if (TITA.seats) return;
  const TH = D.TITLE.hd, hero = C.heroPickable(village, village.lastHero) ? village.lastHero : D.HERO_DEFAULT;
  const tailX = TH.tailX, y = GEO.deckY + D.HERO.art.footDropCombat;
  const stand = (p, gun, x, i) => drawSmall(ctx, p, { x: tailX + x, y: y, face: 1, gun: gun, deg: REST_DEG, pose: 'stand', frame: 0, sway: WIND_SWAY[(Math.floor(t * 7) + i) % 4] });
  C.crewFor(village, hero).slice(0, TH.friendAt.length).forEach((type, i) => { const c = compSmall(type); if (c) stand(c.p, c.gun, TH.friendAt[i], i + 1); });
  const gun = D.HEROES[hero].gun, p = drivenSet(hero, gun);
  if (p && hasGun(p, KIT.lookOf(gun))) stand(p, gunArt(p, hero, gun), TH.heroAt, 0);
}
const titleBob = (t, i) => (Math.floor(t * 5 + i * 1.7) % 3 === 0 ? 1 : 0);
function titleCars() {   // left to right: loco, the cars in running order, the tail car (train px)
  const TH = D.TITLE.hd, tb = A.it['train/tail_body'], loco = S3ART.rooms.loco, HA = D.HUB.art;
  const oyT = Math.round(GEO.deckY - tb.meta.deck_y), wcy = oyT + tb.meta.wheel_centre_y;
  const cars = [{ kind: 'loco', x: 0, y: wcy - HA.wheelCentreDy - loco.anchorY, img: loco.img, w: loco.w, h: loco.h, meta: { bogie_centres_x: loco.bogieX, wheel_centres_x: loco.bogieX.reduce((a, x) => a.concat(x - HA.wheelDx, x + HA.wheelDx), []) } }];
  TH.cars.forEach((key, i) => {
    const it = A.it[key], seed = i === 0 && A.img[TH.seedArt];   // the glass seed car has the scrap car's measures
    cars.push({ kind: 'front', spec: seed ? 'seed' : i % 2, x: TH.carX[i], y: oyT + tb.meta.beam_bottom - it.meta.beam_bottom, img: seed || it.img, meta: it.meta.wheel_centres_x ? it.meta : tb.meta });
  });
  cars.push({ kind: 'tail', x: TH.tailX, y: oyT, img: tb.img, meta: tb.meta });
  return { cars, oyT, wcy };
}
function titleTrain(t, cut) {   // the whole train at 1:1 on a side canvas (loco, the two cars, the tail car), then scaled down once: every car keeps the same dots and colours
  const TH = D.TITLE.hd;
  if (!titleHD.art) { titleHD.art = document.createElement('canvas'); titleHD.art.width = TH.artW; titleHD.art.height = TH.artH; }
  const k = titleHD.art.getContext('2d'), main = ctx, keepX = trainX;
  k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, TH.artW, TH.artH); k.imageSmoothingEnabled = false;
  k.translate(TH.artPad, -TH.artTop);
  ctx = k; trainX = titleHD.cam;
  try {
    const { cars, oyT, wcy } = titleCars(), cp = A.img['train/coupler_g'];
    for (let i = 1; i < cars.length; i++) ctx.drawImage(cp, Math.round(cars[i].x - TH.gap / 2 - cp.width / 2), oyT + 98);
    cars.forEach((c, i) => {
      drawBogiesG(c.meta, c.x, wcy, [0, 0], 0);
      drawWheelsG(c.meta, c.x, wcy, [0, 0]);
      if (cut) ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(c.img, c.x, c.y - titleBob(t, i), c.w || c.img.width, c.h || c.img.height);
      ctx.globalCompositeOperation = 'source-over';
    });
    titlePeople(t);
  } finally { ctx = main; trainX = keepX; }
  return titleHD.art;
}
function title3d(t) {
  const { cars } = titleCars();
  return { s: D.TITLE.hd.scale, pk: pixelK, bob: cars.map((c, i) => titleBob(t, i)),
    cars: cars.map((c) => { const [x, y] = titlePt(c.x, c.y); return { kind: c.kind, spec: c.spec, img: c.img, size: c.w ? [c.w, c.h] : null, x, y, deckW: D.ART.tailcarRearX }; }) };
}
let titleBg = D.TITLE.zones[0];   // the region behind the first screen (set where that screen is written)
const titleZone = () => titleBg;
function titleTrainDown(art, x, y, s) {
  const m = ctx.getTransform(), d = m.a * s, n = Math.max(1, Math.ceil(d - 1e-3));
  let src = art;
  if (n > 1) {
    const big = titleHD.big || (titleHD.big = document.createElement('canvas'));
    if (big.width !== art.width * n || big.height !== art.height * n) { big.width = art.width * n; big.height = art.height * n; }
    const k = big.getContext('2d');
    k.clearRect(0, 0, big.width, big.height); k.imageSmoothingEnabled = false; k.drawImage(art, 0, 0, big.width, big.height);
    src = big;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = Math.abs(d - n) > 1e-3; ctx.imageSmoothingQuality = 'low';
  ctx.drawImage(src, Math.round(m.a * x + m.e), Math.round(m.d * y + m.f), art.width * d, art.height * d);
  ctx.restore();
}
function drawHDTitle() {
  if (!titleHDReady()) return false;
  const TH = D.TITLE.hd, zid = titleZone(), keepX = trainX, t = titleHD.t + titleHD.cam * 0.001, drop = titleDrop();
  const still = titleHD.t >= TH.descendSec, swayX = still ? Math.sin((titleHD.t - TH.descendSec) * 0.21) * TH.sway : 0, swayY = still ? Math.sin((titleHD.t - TH.descendSec) * 0.29) * TH.sway * 0.5 : 0;
  const vx = Math.round(swayX * pixelK) / pixelK, vy = Math.round((drop + swayY) * pixelK) / pixelK;
  const g = HD.geo(hd.hz);
  BG.setZone(zid, D.ZONES[zid]);
  trainX = titleHD.cam;
  let sky, haze;
  try {
    sky = hdSky(zid, false, TH.descendPx);
    sky.x.setTransform(1, 0, 0, 1, 0, TH.descendPx); const main = ctx; ctx = sky.x; try { titleSkyAbove(sky.x); titleBirds(); } finally { ctx = main; }
    haze = hdFogColor(zid, sky, TH.descendPx);
  } finally { trainX = keepX; }
  titleHD.frames++;
  if (titleHD.frames === 1) {   // the very first picture is the sky alone (cheap), so the screen is never blank while the 3D is built
    ctx.drawImage(sky.c, 0, TH.descendPx - drop, W, H, 0, 0, W, H);
    return true;
  }
  const t3 = train3dOn('title');
  const board = hdBoard('titletrain', cv.width, cv.height, new DOMMatrix([pixelK, 0, 0, pixelK, vx * pixelK, vy * pixelK]), () => {
    const art = titleTrain(t, t3), s = TH.scale, wb = titleWheelBottom();
    for (const x of TH.sparkAt) { const p = titlePt(x, wb); const gr = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], 74); gr.addColorStop(0, 'rgba(24,12,10,0.42)'); gr.addColorStop(1, 'rgba(24,12,10,0)'); ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, 0.16); ctx.translate(-p[0], -p[1]); ctx.fillStyle = gr; ctx.fillRect(p[0] - 80, p[1] - 80, 160, 160); ctx.restore(); }
    titleTrainDown(art, TH.left - TH.artPad * s, TH.railY - (wb - TH.artTop) * s, s);
    titleCab(t, t3);
    titleSeats(t);
  });
  const flame = Math.sin(titleHD.t * 7.3) + 0.6 * Math.sin(titleHD.t * 19.1), lamp = titlePt(TH.tailX + TH.lamp[0], Math.round(GEO.deckY - A.it['train/tail_body'].meta.deck_y) + TH.lamp[1]), head = titlePt(TH.headlight[0], TH.headlight[1]);
  const out = HD.render({
    hz: hd.hz, w: cv.width, h: cv.height, view: [1, vx, vy], skyTall: TH.descendPx, ox: 0, bob: 0, zid, night: false,
    bridge: !!(D.BG && D.BG.zones[zid] && D.BG.zones[zid].bridge), sceneKey: [hd.hz, zid, 'title', BG.groundArt(zid) ? 1 : 0, treeNow(), springNow(), t3 ? pixelK : 0].join('|'), tree: treeNow(), spring: springNow(), title3d: t3 ? title3d(t) : null,
    camX: titleHD.cam, trainX: titleHD.cam, dips: [0, 0], wheelDust: 0, sway: 0, dmg: null, haze, haze2: hdFar[hdKey(zid)], shadowK: hd.shadowK, fogK: 0.7, bigMist: TH.ruinMist, sky,
    ground: BG.groundArt(zid), props: () => BG.propLanes(zid), train: null, tail: null, fronts: [], couplers: [], dock: null, station: null,
    layers: [{ canvas: board, z: g.zRail - 2, shadow: true, rimY: titlePt(0, titleCars().oyT + 96)[1] + vy }], fx: hd.fx,
    lights: [{ x: lamp[0], y: lamp[1], z: g.zRail - 12, reach: 220, glow: 40 + 3 * flame, c: [1, 0.36, 0.16], power: 1 + 0.12 * flame },
      { x: head[0] - 6, y: head[1], z: g.zRail - 12, reach: 240, glow: 46 + 2 * flame, c: [1, 0.74, 0.34], power: 0.9 + 0.05 * flame }],
    orb: BG.skyArtOn(zid) ? { x: W * HD_SKY.orbX, y: hd.hz * HD_SKY.orbY, r: 150 } : null,
  });
  if (!out) return false;
  ctx.drawImage(out, 0, 0, W, H);
  ctx.save();
  ctx.translate(vx, vy);
  for (const q of titleHD.smoke) {
    const al = Math.max(0, q.a * (1 - q.life / 3.6) * Math.min(1, q.life * 4)); if (al <= 0.01) continue;
    const px = Math.round(q.x / 2) * 2, py = Math.round(q.y / 2) * 2, gr = ctx.createRadialGradient(px, py, 0, px, py, q.r * 1.5);
    gr.addColorStop(0, 'rgba(96,78,82,' + al.toFixed(3) + ')'); gr.addColorStop(0.6, 'rgba(120,96,96,' + (al * 0.6).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(120,96,96,0)');
    ctx.fillStyle = gr; ctx.fillRect(px - q.r * 1.5, py - q.r * 1.5, q.r * 3, q.r * 3);
  }
  for (const q of titleHD.sparks) rect(Math.round(q.x / 2) * 2, Math.round(q.y / 2) * 2, 4, 2, q.life > 0.18 ? '#ffd98a' : '#ff8a3c');
  ctx.restore();
  for (const m of titleHD.ash) rect(Math.round(m.x / 2) * 2, Math.round((m.y + vy) / 2) * 2, m.s, m.s, m.s > 2 ? 'rgba(232,214,196,0.5)' : 'rgba(216,196,180,0.42)');
  const shade = ctx.createLinearGradient(0, TH.shadeY + vy, 0, H);   // the ground behind the buttons sits a little darker: the letters come first
  shade.addColorStop(0, 'rgba(14,8,10,0)'); shade.addColorStop(0.35, 'rgba(14,8,10,0.42)'); shade.addColorStop(1, 'rgba(14,8,10,0.62)');
  rect(0, TH.shadeY + vy, W, H - TH.shadeY, shade);
  return true;
}
function titleZoom() { return 1 + (D.TITLE.zoomTo - 1) * Math.min(1, titleT / D.TITLE.zoomSec); }
function drawTitleScene() {   // the x3 picture drawn smooth down to the screen (zoom is the caller's transform)
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(TITA.scene, 0, 0, W, H);
  ctx.imageSmoothingEnabled = prev;
}
function drawTitleFx() {
  for (const q of titleFx.smoke) {   // soft puffs (radial fade, no hard edge)
    const al = Math.max(0, q.a * (1 - q.life / 4)); if (al <= 0.01) continue;
    const px = Math.round(q.x / 3) * 3, py = Math.round(q.y / 3) * 3;   // v0.7.7.1: small, soft, snapped to the art's pixel grid
    const g = ctx.createRadialGradient(px, py, 0, px, py, q.r * 1.5);
    g.addColorStop(0, 'rgba(176,180,190,' + al.toFixed(3) + ')'); g.addColorStop(1, 'rgba(176,180,190,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, q.r * 1.5, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 0.55; ctx.fillStyle = '#f2e6c4';
  for (const m of titleFx.motes) ctx.fillRect(Math.round(m.x), Math.round(m.y), 3, 3);
  ctx.globalAlpha = 1;
}
function migratedLine(m) {
  return [m.run ? T('save.oldRun').replace('{n}', m.run.shells) : '', m.refund ? T('save.refund').replace('{n}', m.refund) : ''].filter(Boolean).join(' · ');
}

function goTitle() {
  scene = 'title';
  overlay = null;
  battle = null;
  run = null;
  snapshot = null;
  villageBefore = null;
  finalResult = null;
  titleMsg = ''; titleT = 0; talk = null;
  resetInput();
  renderUI();
}
let plantBattle = null;   // the won battle is put aside so the figures are drawn over the same stopped train
const plantView = { result: null, travel: 0, pan: 0, skip: null, count: -1 };
function startPlant() {
  plantBattle = battle; dock.on = false; dock.brake = null;
  plantT = 0; plantX0 = trainX; scene = 'plant'; overlay = null; snapshot = null;
  plantView.result = finalResult; plantView.travel = D.PLANT.travel(finalResult.tree.before);
  plantView.pan = 0; plantView.skip = null; plantView.count = -1;
  trainV = 0; wheelDust = 0; bannerT = 0;
  resetInput(); resetFx();
  renderUI(); draw();
}
function endPlant() {
  battle = plantBattle; plantBattle = null;
  scene = 'final'; overlay = null;
  resetInput(); resetFx();
  renderUI();
}
let standWarmed = false, pressedAt = 0;
for (const k of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(k, () => { pressedAt = performance.now(); }, true);
function warmStand() {
  if (standWarmed || !window.I4STAND_SHARP) return;
  const quiet = function () {
    if (standWarmed || scene !== 'eve') return;   // left: the next visit asks again
    if (document.hidden || performance.now() - pressedAt < 700 || keys.left || keys.right || street.target !== null) { setTimeout(quiet, 300); return; }
    standWarmed = true;
    try {
      const blank = document.createElement('canvas');
      blank.width = blank.height = 4;
      window.I4STAND_SHARP.shrink(blank, document.createElement('canvas'), 2, 2);
    } catch (e) { /* the departure screen does it itself, as before */ }
  };
  setTimeout(function () { if (window.requestIdleCallback) window.requestIdleCallback(quiet, { timeout: 1000 }); else quiet(); }, 600);
}
function goEve(fromArrive) {
  run = null; battle = null; snapshot = null; villageBefore = null;
  scene = 'eve'; overlay = null; facPanel = null; roomsBack = false;
  hubSnap(); talk = null; hubPend = null; hubHover = null;
  eveMsg = ''; eveOk = false;
  resetInput(); resetFx();
  renderUI();
  warmStand();
  if (fromArrive) homeTalk();
  else if (village.loseDue && !C.loadRun(store())) loseTalk();
  else if (!(village.runs > 0) && !C.loadRun(store())) talkOnce('firstEve', null);   // 12-24: not for a save whose first departure is behind it
}
function homeTalk() {
  const trees = village.endingSeen ? [] : [6, 12, 20].filter((n) => village.treeDays >= n && village.seenTalk.indexOf('trees' + n) < 0).map((n) => 'trees' + n);
  if (trees.length && TALK_ON) { talkChain(trees, null); return; }
  if (village.seenTalk.indexOf('firstArrive') < 0 || (village.best.arrivals || 0) <= 1) return;
  const id = I4S3.pickChat(D.TALK_POOL.finalDrosera, lastChat.finalDrosera, Math.random);
  lastChat.finalDrosera = id;
  if (id && !talk) startTalk(id, null);
}

function resetInput() {
  keys.left = keys.right = keys.shift = false;
  input.fire = false; input.reload = false; input.skill = false; input.skill2 = false;
  if (pad) pad.releaseAll();
}

function tryBuy(id) {
  const card = C.cardById(id);
  if (!card || !run.shop) return;
  if (C.shopSold(run, id)) { shopMsg = T('shop.bought'); sfx('deny'); renderUI(); return; }
  const note = cardModeText(card);   // what this purchase does, read before the state changes
  const r = C.buyCard(run, id, tune);
  if (!r.ok && r.reason === 'needReplace') {   // slots (or companion seats) are full: ask which one goes
    pendingReplace = id; overlay = 'replace'; shopMsg = ''; renderUI(); return;
  }
  finishBuy(r, id, note);
}
function finishBuy(r, id, note) {
  if (r.ok) { shopNotes[id] = note || ''; shopMsg = ''; sfx('buy'); C.saveRun(store(), run, 'shop'); guideDid('shop'); }
  else { shopMsg = r.reason === 'noMoney' ? T('shop.noMoney') : Tk('reason', r.reason); sfx('deny'); }
  renderUI();
}
function doReplace(idx) {
  const id = pendingReplace;
  const card = id ? C.cardById(id) : null;
  if (!card || !run || !run.shop) { overlay = null; pendingReplace = null; renderUI(); return; }
  const note = cardModeText(card);
  const r = C.buyReplace(run, id, idx, tune);
  if (r.ok) { overlay = null; pendingReplace = null; finishBuy(r, id, note); }
  else { shopMsg = r.reason === 'noMoney' ? T('shop.noMoney') : Tk('reason', r.reason); sfx('deny'); overlay = null; pendingReplace = null; renderUI(); }
}
function doBuyPassive() {
  if (!run) return;
  const r = C.buyPassive(run, tune);
  if (r.ok) { shopMsg = ''; shopRepairMsg = ''; sfx('buy'); C.saveRun(store(), run, 'shop'); guideDid('shop'); }
  else { shopMsg = r.reason === 'noMoney' ? T('shop.noMoney') : Tk('reason', r.reason); sfx('deny'); }
  renderUI();
}
function doSupply(id) {
  if (!run) return;
  const r = C.buySupply(run, id);
  if (r.ok) { shopMsg = ''; shopRepairMsg = ''; sfx('buy'); C.saveRun(store(), run, 'shop'); }
  else { shopMsg = r.reason === 'noMoney' ? T('shop.noMoney') : Tk('reason', r.reason); sfx('deny'); }
  renderUI();
}
function supplyHtml(phone) {
  if (!C.supplyOpen(run)) return '';
  const over = phone ? T('supply.next') : '';
  let h = phone ? '' : '<div class="supplybox"><span class="s">' + esc(T('supply.title')) + '</span>';
  D.SUPPLY.order.forEach(function (id) {
    const price = C.supplyPrice(run, id), on = C.supplyOn(run, id), lack = !on && run.money < price;
    const loaded = Tk('supply', id) + ' · ' + T('supply.on');
    h += '<div class="sup"' + tipAttr(Tk('supply', id + '.desc')) + '>' + (!on
      ? shopBtn('supply', id, Tk('supply', id), price, lack ? 'lack' : '', lack, true, over)
      : phone ? '<button data-act="supply" data-arg="' + esc(id) + '" class="on" disabled><span class="sp-do"><small>' + esc(over) + '</small>' + esc(loaded) + '</span></button>'
        : btn('supply', loaded, 'on', id, true)) + '</div>';
  });
  return phone ? h : h + '</div>';
}
function doRepair() {
  if (!run) return;
  const r = C.repair(run, tune);
  if (r.ok) { shopMsg = ''; shopRepairMsg = T('shop.repairDone') + ' (+' + r.healed + ')'; sfx('buy'); C.saveRun(store(), run, 'shop'); }
  else {
    shopRepairMsg = r.reason === 'noMoney' ? T('shop.noMoney') : r.reason === 'used' ? T('reason.repairUsed') : T('reason.repairFull');
    sfx('deny');
  }
  renderUI();
}

const S3ART = { rooms: {} };   // v0.7.7b: filled by loadHubArt() from assets/hub (room pictures + json, sizes never hard-coded); empty = the grey stand-in rooms
const STOP_FOLK = { tank: 'waterman', market: 'vendor', mine: 'miner', signal: 'signal', green: 'greenhouse', final: 'traveller' };
const HUBA = { on: false, bridge: null, far: null, near: null, farTop: '#222', nearDark: '#15151a', props: {}, ppl: {}, folk: {}, guest: {}, arm: {}, move: {} };   // hub pictures (all optional but the rooms + bridge)
let HUB_RAIL = D.HUB.floorY + 51;   // top of the rail head; the ground below it (art mode: D.HUB.art.railTop)
function hubBuilt(id) { return id === 'loco' || id === 'tail' || !D.FACILITIES[id] || hubFacLv(id) > 0; }
function hubArtId(id) { return hubBuilt(id) ? id : 'empty'; }   // an unbuilt facility is the covered empty car
function hubOpenCar(id) { return D.HUB.openCars.includes(hubArtId(id)); }   // no roof: the passages beside it are footbridges
function hubGap() { return HUBA.on && HUBA.bridge ? HUBA.bridge.width : D.HUB.gap; }
function hubRoomInfo(id) {
  const j = S3ART.rooms[hubArtId(id)], s = D.HUB.stand;
  if (j) return { w: j.w, floorY: j.floorY, useX: j.useX, h: j.h };
  return id === 'loco' ? { w: s.locoW, floorY: s.floorY, useX: Math.round(s.locoW * 0.55), h: s.h } : { w: s.w, floorY: s.floorY, useX: s.useX, h: s.h };
}
let hubLayCache = null, hubLayKey = '';
function hubLay() {
  const key = HUBA.on ? scene + ':' + D.HUB.order.map(function (id) { return hubBuilt(id) ? 1 : 0; }).join('') : '';   // an eve build changes the car widths
  if (!hubLayCache || key !== hubLayKey) { hubLayKey = key; hubLayCache = I4S3.layout(D.HUB.order, hubRoomInfo, hubGap()); }
  return hubLayCache;
}
function hubCarTop(c) { return HUBA.on ? D.HUB.floorY - S3ART.rooms[hubArtId(c.id)].anchorY : D.HUB.floorY - c.floorY; }   // top edge of the car picture
function hubCarFeet(c) { return HUBA.on ? hubCarTop(c) + c.floorY : D.HUB.floorY; }                                       // where feet stand in this car
function hubFeetY(x) {   // the walk line: the car's own floor, a ramp across the bridge between two cars (yard flatcar is lower)
  if (!HUBA.on) return D.HUB.floorY;
  const cars = hubLay().cars;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (x <= c.x1 || i === cars.length - 1) return hubCarFeet(c);
    const n = cars[i + 1];
    if (x < n.x0) return hubCarFeet(c) + (hubCarFeet(n) - hubCarFeet(c)) * (x - c.x1) / (n.x0 - c.x1);
  }
  return D.HUB.floorY;
}
const HUB_IMG_RETRY = [300, 1000];   // 12-24: one failed picture must not leave the whole station as grey boxes
function hubImgP(url) { return new Promise(function (res) { const im = new Image(); im.onload = function () { res(im); }; let tries = 0; im.onerror = function () { const wait = HUB_IMG_RETRY[tries++]; if (wait === undefined) { res(null); return; } setTimeout(function () { im.src = ''; im.src = url; }, wait); }; im.src = url; }); }
function hubJsonP(url) { return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
function hubEdgeColour(im, row, scale) {   // average colour of one picture row (the strips' fill colours); null when the canvas can't read it
  try {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, row < 0 ? im.height - 1 : row, im.width, 1).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    if (!n) return null;
    return 'rgb(' + Math.round(r / n * scale) + ',' + Math.round(gg / n * scale) + ',' + Math.round(b / n * scale) + ')';
  } catch (e) { return null; }
}
function picTries(im, url) { let n = 0; im.onerror = function () { const wait = HUB_IMG_RETRY[n++]; if (wait !== undefined) setTimeout(function () { im.src = ''; im.src = url; }, wait); }; im.src = url; return im; }   // map and portrait pictures: a lost request is asked for again
function hubImgOnce(url) { return new Promise(function (res) { const im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = url; }); }   // a picture that may well not exist: no retries
function hubSized(im, j) { return im ? { img: im, w: j && j.size ? j.size[0] : im.width, h: j && j.size ? j.size[1] : im.height } : null; }
async function hubRoomExtra(room, base, j) {
  room.d = room.img.width / room.w || 1; room.deep = j.deep || null; room.bare = room.cuts = null;   // dots per point, as the picture really is
  if (!room.deep) return;
  const cut = (room.deep.items || []).some(function (it) { return it.cut; });
  const res = await Promise.all([hubImgOnce(base + '_bare.png'), cut ? hubImgP(base + '_items.png') : null]);
  room.bare = res[0]; room.cuts = res[1];
}
const hubNewRoom = (r) => !!(r && (r.deep || r.d > 1));
async function loadHubArt() {   // v0.7.7b: rooms + bridge are needed together (else the grey stand-in stays); everything else only turns its own item back to the code drawing
  const HA = D.HUB.art, rooms = {};
  let ok = true;
  await Promise.all(HA.rooms.map(async function (id) {
    const res = await Promise.all([hubImgP(HA.dir + 'room_' + id + '.png'), hubJsonP(HA.dir + 'room_' + id + '.json')]), im = res[0], j = res[1];
    if (!im || !j || !j.size || j.floor_y == null || j.anchor_y == null || j.use_x == null || !j.bogie_x) { ok = false; console.warn('[hub] room ' + id + ' missing or incomplete'); return; }
    rooms[id] = { w: j.size[0], h: j.size[1], floorY: j.floor_y, anchorY: j.anchor_y, useX: j.use_x, workX: j.work_x, bogieX: j.bogie_x, img: im };
    await hubRoomExtra(rooms[id], HA.dir + 'room_' + id, j);
  }));
  const [bimg, bj] = await Promise.all([hubImgP(HA.dir + 'room_bridge.png'), hubJsonP(HA.dir + 'room_bridge.json')]);
  if (!ok || !bimg) { console.warn('[hub] pictures not complete: grey stand-in cars stay'); return; }
  const rest = [];
  rest.push(Promise.all([hubImgP(HA.dir + 'room_slot.png'), hubJsonP(HA.dir + 'room_slot.json')]).then(function (r) { HUBA.slot = hubSized(r[0], r[1]); }));   // v0.7.7.1: the covered flatcar drawn over a car that is not built yet (optional)
  const tb = A.on ? A.it['train/tail_body'] : null;   // v0.7.7.1: the hub's tail car is the battle tail car (body only: the hub draws its own bogies and wheels), 1:1 = the same size as the hero in battle
  if (tb && tb.img && tb.meta && tb.meta.size && tb.meta.deck_y != null && tb.meta.bogie_centres_x) {
    const wcy = tb.meta.wheel_centre_y;   // wheel centre row of the picture; the hub puts it wheelCentreDy under the floor line, so the deck line sits (wcy - wheelCentreDy - deck_y) rows above it
    rooms.tail = { w: tb.meta.size[0], h: tb.meta.size[1], floorY: tb.meta.deck_y, anchorY: wcy - HA.wheelCentreDy, useX: Math.round((tb.meta.deck_free[0] + tb.meta.deck_free[1]) / 2), workX: null, bogieX: tb.meta.bogie_centres_x, img: tb.img, body: true };
  }
  rest.push(hubImgP(HA.dir + 'station_far.png').then(function (im) { HUBA.far = im; if (im) HUBA.farTop = hubEdgeColour(im, 0, 1) || HUBA.farTop; }));
  rest.push(hubImgP(HA.dir + 'station_near.png').then(function (im) { HUBA.near = im; if (im) HUBA.nearDark = hubEdgeColour(im, -1, 0.7) || HUBA.nearDark; }));
  for (const id of HA.propIds) for (const k of [1, 2]) {   // only a redrawn room's things can be finer: they say their size in prop_<id>_<k>.json
    const base = HA.dir + 'prop_' + id + '_' + k;
    rest.push(Promise.all([hubImgP(base + '.png'), rooms[id] && rooms[id].d > 1 ? hubJsonP(base + '.json') : null]).then(function (r) { const p = hubSized(r[0], r[1]); if (p) HUBA.props[id + '_' + k] = p; }));
  }
  for (const who of Object.keys(D.GUESTS)) {   // the night customer of a stop
    rest.push(Promise.all([hubImgP(HA.guestDir + who + '.png'), hubJsonP(HA.guestDir + who + '.json')]).then(function (r) {
      const im = r[0], j = r[1];
      if (im && j && j.cell && j.anchor && j.acts) HUBA.guest[who] = { img: im, cw: j.cell[0], ch: j.cell[1], ax: j.anchor[0], ay: j.anchor[1], d: j.density || 1, breathe: j.acts.breathe };
    }));
  }
  for (const who of Object.values(STOP_FOLK)) {   // the stop's own person on the platform (and the traveller at Green Valley): draw-only
    rest.push(Promise.all([hubImgP(HA.guestDir + who + '.png'), hubJsonP(HA.guestDir + who + '.json')]).then(function (r) {
      const im = r[0], j = r[1];
      if (im && j && j.cell && j.anchor && j.acts) HUBA.folk[who] = { img: im, cw: j.cell[0], ch: j.cell[1], ax: j.anchor[0], ay: j.anchor[1], d: j.density || 1, acts: j.acts, shift: [] };
    }));
  }
  for (const who of Object.keys(STATION_AT)) {   // the station pose sheets (no gun in hand)
    rest.push(Promise.all([hubImgP(HA.peopleDir + who + '_station.png'), hubJsonP(HA.peopleDir + who + '_station.json')]).then(function (r) {
      const im = r[0], j = r[1];
      if (im && j && j.cell && j.anchor && j.acts && j.routine) HUBA.ppl[who] = stationSheet(im, j);
    }));
    if (D.HERO_ORDER.indexOf(who) >= 0) rest.push(Promise.all([hubImgP(HA.peopleDir + who + '_move.png'), hubJsonP(HA.peopleDir + who + '_move.json')]).then(function (r) {   // unarmed walk / run: only the ones who walk the train have it
      const S = HW.moveSheet(r[0], r[1]);
      if (S) HUBA.move[who] = S;
    }));
  }
  for (const nm of ['down', 'fwd']) {
    rest.push(Promise.all([hubImgP(HA.peopleDir + 'hordea_bare_arm_' + nm + '.png'), hubJsonP(HA.peopleDir + 'hordea_bare_arm_' + nm + '.json')]).then(function (r) {
      if (r[0] && r[1] && r[1].pivot) HUBA.arm[nm] = { img: r[0], px: r[1].pivot[0], py: r[1].pivot[1] };
    }));
  }
  await Promise.all(rest);
  const bs = hubSized(bimg, bj);
  HUBA.bridge = { img: bimg, width: bs.w, height: bs.h };
  S3ART.rooms = rooms; HUBA.on = true; HUB_RAIL = HA.railTop; hubLayCache = null;
}
let hubCam = 0, hubT = 0;
function hubWorldW() { return scene === 'night' ? hubLay().total + D.HUB.platform.len : hubLay().total; }
function hubMinX() { return 40; }
function hubMaxX() { return scene === 'night' ? hubLay().total + D.HUB.platform.endDx : hubLay().total - 40; }
function hubStartX() { const c = hubLay().byId[D.HUB.startCar]; return c.x0 + c.useX; }
function hubSnap() { street.x = hubStartX(); street.target = null; street.targetId = null; hubHalt();hubCam = I4S3.camTarget(street.x, W, hubWorldW()); }
function hubRiders() {   // companions riding in the tail car: night = the ones in the run, eve = the pick of the departure prep (if any)
  const out = [];
  const types = scene === 'night' && run ? run.comps.map(function (c) { return c.type; }) : startOpts && startOpts.comp ? [startOpts.comp] : [];
  const tail = hubLay().byId.tail, rdx = S3ART.rooms.tail && S3ART.rooms.tail.body ? D.HUB.people.rideDxBody : D.HUB.people.rideDx;
  const me = walkerId();   // whoever walks about is not also sitting in the tail car
  types.filter(function (tp) { return D.COMP_WHO[tp] !== me; }).forEach(function (tp, i) { const who = D.COMP_WHO[tp]; if (who) out.push({ id: 'p_' + who, who: who, type: tp, x: tail.x0 + rdx[Math.min(i, rdx.length - 1)] }); });
  return out;
}
function hubPeople() {
  const L = hubLay(), P = D.HUB.people, out = [];
  const bc = L.byId[P.bicola.car], bw = HUBA.on ? S3ART.rooms[hubArtId(P.bicola.car)].workX : null;   // art: she works at the picture's work_x (use_x stays free for the hero)
  out.push({ id: 'p_bicola', who: 'bicola', x: bc.x0 + (bw != null ? bw : bc.useX + P.bicola.dx) });
  if (scene === 'eve') out.push({ id: 'p_arguta', who: 'arguta', x: L.byId[P.arguta.car].x0 + L.byId[P.arguta.car].useX + P.arguta.dx });
  return out.concat(hubRiders());
}
function streetObjects() {
  const L = hubLay();
  const list = D.FAC_ORDER.map(function (id) { return { id: id, x: I4S3.useX(L, id) }; });
  if (scene === 'night') {
    list.push({ id: 'dock', x: L.total + D.HUB.platform.dockDx });
    if (run && C.stationNow(run)) list.push({ id: 'station', x: L.total + D.HUB.platform.stationDx });   // v0.7: the stop's station
  }
  for (const p of hubPeople()) list.push({ id: p.id, x: p.x });
  return list;
}
function objX(id) {
  const L = hubLay();
  if (id === 'dock') return scene === 'night' ? L.total + D.HUB.platform.dockDx : undefined;
  if (id === 'station') return scene === 'night' && run && C.stationNow(run) ? L.total + D.HUB.platform.stationDx : undefined;
  if (id.indexOf('p_') === 0) { const p = hubPeople().find(function (q) { return q.id === id; }); return p ? p.x : undefined; }
  return I4S3.useX(L, id);
}
function nearestObject(x, range) {
  const o = I4S3.nearest(streetObjects(), x, range === undefined ? D.STREET.interactRange : range);
  if (o || range !== undefined || (scene !== 'eve' && scene !== 'night')) return o;
  const c = hubLay().cars.find(function (q) { return x >= q.x0 && x <= q.x1; });   // the vault station and the stops: [E] works anywhere inside the car, as its sign and button show
  return c ? streetObjects().find(function (q) { return q.id === c.id; }) || null : null;
}
function streetCam() { return hubCam; }
const lastChat = {};
function chatWith(who) {   // hub chatter: rotate through the pool, never the same line twice in a row
  const other = walkerId() !== 'hordea';   // some lines are said to Hordea only
  const id = I4S3.pickChat((D.TALK_POOL[who] || []).filter(function (t) { return !other || D.TALK_HORDEA_ONLY.indexOf(t) < 0; }), lastChat[who], Math.random);
  if (!id) return;
  lastChat[who] = id;
  startTalk(id, null);
}
const TALK_GAP = 60, TALK_MIN = 46;
function personX(id) {   // where the person behind this object stands; undefined = nobody there (a room, an empty platform)
  if (id === 'station') return run && C.stationNow(run) ? objX(id) : undefined;
  if (id === 'dock') return run && run.night && !run.night.guestDone ? objX(id) + 20 : undefined;   // the guest is drawn 20px along
  return id.indexOf('p_') === 0 ? objX(id) : undefined;
}
function standX(id) {
  const px = personX(id);
  if (px === undefined) return objX(id);
  const avoid = [];
  for (const o of streetObjects()) { const q = o.id !== id ? personX(o.id) : undefined; if (q !== undefined) avoid.push({ x: q, r: 44 }); }
  for (const c of hubLay().cars) avoid.push({ x: c.x0, r: 24 }, { x: c.x1, r: 24 });
  const x = I4S3.beside(px, street.x, hubMinX(), hubMaxX(), avoid, TALK_GAP);
  return HUBA.on ? HW.clearOfPosts(x, HW.postZones(hubLay().cars, hubArtId, D.HUB.post), x > px ? 1 : -1, hubMinX(), hubMaxX()) : x;   // never behind a post, and never back toward the person
}
function interact(id) {
  const who = personX(id);
  if (who !== undefined) {
    const to = standX(id);
    if (Math.abs(street.x - who) < TALK_MIN && Math.abs(to - street.x) > 1) { street.target = to; street.targetId = id; return; }   // step aside first, then talk
    if (street.x !== who) street.dir = who > street.x ? 1 : -1;
  }
  if (id.indexOf('p_') === 0) { chatWith(id.slice(2)); return; }
  if (scene === 'night') openStop(id);
  else if (scene === 'eve') {
    if (!D.FACILITIES[id]) return;
    if (!hubOpen()) { eveMsg = T('eve.locked'); eveOk = false; sfx('deny'); renderUI(); return; }   // the first day: only 출발
    eveMsg = ''; roomsBack = false;
    facPanel = id; overlay = 'build'; renderUI();
  }
}
function stopHas(id) { return id === 'dock' ? !!run.night.guest : id === 'station' ? !!C.stationNow(run) : facBuilt(id); }
function openStop(id) {
  nightMsg = '';
  if (id === 'dock') { if (run.night.guest) { facPanel = null; overlay = 'guest'; renderUI(); } return; }
  if (id === 'station') { if (C.stationNow(run)) { facPanel = 'station'; overlay = 'fac'; renderUI(); } return; }
  if (!D.FACILITIES[id]) return;
  if (!facBuilt(id)) { nightOk = false; nightMsg = Tk('fac', id) + ' — ' + T('reason.notBuilt'); sfx('deny'); renderUI(); return; }
  facPanel = id;
  overlay = 'fac';
  renderUI();
}
function interactNearest() {
  const o = nearestObject(street.x);
  if (o) interact(o.id);
}
let hubPend = null, hubHover = null;
const HUB_TILES = ['training', 'fire', 'workshop', 'yard', 'farm', 'sail'];
const HUB_GO = { pan: 0.3, open: 0.34 };   // seconds: the view arrives, then the window opens (never later than 0.5)
function hubCarAt(x) {   // the car she stands in (between two cars: the closer one)
  let best = null, bd = 1e9;
  for (const c of hubLay().cars) { const d = x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0; if (d < bd) { bd = d; best = c; } }
  return best && best.id;
}
function hubGo(id) {
  const to = standX(id);
  const here = (hubCarAt(street.x) === id && street.x <= hubLay().total) || Math.abs(to - street.x) < 1;
  if (overlay) { overlay = null; facPanel = null; roomsBack = false; renderUI(); }
  eveMsg = ''; nightMsg = '';
  street.x = to; street.target = null; street.targetId = null; street.fast = false; hubHalt();
  if (here) { interact(id); return; }   // the window opens straight away
  hubPend = { id: id, t: 0, from: hubCam, scene: scene };
}
function hubGoStep(dt) {   // true = still on the way (or just arrived): nothing else moves this frame
  const g = hubPend;
  if (!g) return false;
  if (scene !== g.scene || overlay || talk || keys.left || keys.right || street.target !== null) { hubPend = null; return false; }   // she was told something else
  g.t += dt;
  const k = Math.min(1, g.t / HUB_GO.pan), e = k * k * (3 - 2 * k);
  hubCam = g.from + (I4S3.camTarget(street.x, W, hubWorldW()) - g.from) * e;
  if (g.t >= HUB_GO.open) { hubPend = null; interact(g.id); }
  return true;
}
function hubHalt() { street.vel = 0; street.stopT = 0; street.turnT = 0; street.running = false; }
function updateStreet(dt) {
  hubT += dt;
  if (hubGoStep(dt)) { hubHalt(); return; }
  hubCam = I4S3.camStep(hubCam, I4S3.camTarget(street.x, W, hubWorldW()), dt, D.HUB.camRate);
  if (overlay || talk) { hubHalt(); return; }
  const feel = D.HUB.walkFeel;
  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const fast = keys.shift || street.fast, spd = fast ? D.HUB.run : 1;   // hold Shift = run; a click on a car's name plate = she runs there by herself
  street.stopT = Math.max(0, (street.stopT || 0) - dt); street.turnT = Math.max(0, (street.turnT || 0) - dt);
  if (dir) { street.target = null; street.targetId = null; street.fast = false; }
  if (HUBA.on && !street.targetId && (!dir || street.target !== null)) {   // she never comes to rest behind a car's end post: she walks on a few steps
    const zones = HW.postZones(hubLay().cars, hubArtId, D.HUB.post), v = street.vel || 0;
    const rest = street.target !== null ? street.target : street.x + v * feel.accel / 2;   // the clicked spot, or where braking would leave her
    const to = HW.clearOfPosts(rest, zones, Math.sign(street.target !== null ? street.target - street.x : v), hubMinX(), hubMaxX());
    if (to !== rest) street.target = to;
  }
  if (!dir && street.target !== null) dir = street.target > street.x ? 1 : -1;
  const was = street.vel || 0, left = street.target !== null ? Math.abs(street.target - street.x) : Infinity;
  let vel = HW.walkVel(was, dir, D.HUB.speed * spd, dt, feel, left);
  if (dir && dir !== street.dir) { if (was) street.turnT = feel.turnPose; street.dir = dir; }
  if (!was && vel) street.walk0 = heroWalk;   // steps are counted from where she set off
  if (street.target !== null && Math.abs(vel * dt) >= left - 0.5) {
    heroWalk += left; heroAnimT += left / D.HUB.speed;
    street.x = street.target; street.target = null; street.fast = false; hubHalt(); street.stopT = feel.stopPose + feel.settlePose;
    const id = street.targetId; street.targetId = null;
    if (id) interact(id);
    return;
  }
  const nx = clamp(street.x + vel * dt, hubMinX(), hubMaxX()), moved = Math.abs(nx - street.x);
  if (nx !== street.x + vel * dt) vel = 0;   // the end of the train / platform (not "did not move": a frame of no length keeps her speed)
  heroWalk += moved; heroAnimT += moved / D.HUB.speed;
  const from = street.walk0 || 0;   // one footfall sound per D.SOUND.stepPx walked
  if (moved && Math.floor((heroWalk - from) / D.SOUND.stepPx) > Math.floor((heroWalk - moved - from) / D.SOUND.stepPx)) sfx('step');
  street.x = nx; street.vel = vel; street.running = Math.abs(vel) > D.HUB.speed * 1.25;
  if (was && !vel) street.stopT = feel.stopPose + feel.settlePose;
}

const QS = new URLSearchParams(location.search);
const SHARED = document.documentElement.dataset.share === '1' && QS.get('cheat') !== '1';   // the build shown to people outside (tool/share_build.py): developer keys are off unless ?cheat=1
const SMALL_ON = QS.get('small') !== '0';
let heroForce = D.HEROES[QS.get('hero')] ? QS.get('hero') : null;   // ?hero= / F2 'picture' buttons: looks only (null = the driven person)
let compPic = null;   // F2: one picture for whoever rides along (null = their own)
const COMP_PIC = { puncta: 'sniper', ignea: 'lmg', natans: 'harpoon', aparine: 'launcher' };   // each person's drawn gun
Cheat.state.pic = { hero: heroForce || '', comp: '' };
const COMP_SMALL = { sniper: { who: 'puncta', gun: 'sniper' }, gunner: { who: 'ignea', gun: 'lmg' }, hordea: { who: 'hordea', gun: 'rifle' },
  natans: { who: 'natans', gun: 'harpoon' }, aparine: { who: 'aparine', gun: 'launcher' } };
const SMALL_TOP = 116;   // screen units above the feet where the bars and rank marks sit over the people now drawn (heads reach 113 standing, about 108 firing): one height for all five
const TALK_ON = QS.get('talk') !== '0';      // ?talk=0: no dialogue scenes (the bots and the browser checks use it)
let talk = null;                              // { s: I4S3 talk state, after: fn|null, t: seconds, enter: {who: t0} }
const portraitOfWho = {};                     // who -> { img, ok }
const exprJson = {};                          // who -> { base, face:[x,y,w,h], expr:{name:file} } | null (missing)
const exprImgs = {};                          // file -> { img, ok }
function whoPortrait(who) {
  let p = portraitOfWho[who];
  if (!p) {
    p = portraitOfWho[who] = { img: new Image(), ok: false };
    p.img.onload = function () { p.ok = true; };
    picTries(p.img, 'assets/portraits/' + who + '.png');
  }
  return p;
}
for (const w of Object.keys(D.WHO)) { whoPortrait(w); whoJson(w); }   // preload: a cut-in must not open with an empty window or before the face box is known
function whoJson(who) {   // the portrait's face box + expression list (null while loading / missing)
  if (exprJson[who] === undefined) {
    exprJson[who] = null;
    try {
      fetch('assets/portrait_expr/' + who + '.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { exprJson[who] = j; }).catch(function () { exprJson[who] = null; });
    } catch (e) { exprJson[who] = null; }
  }
  return exprJson[who];
}
function whoFace(who) { const j = whoJson(who); return j && j.face ? j.face : null; }
const bustInfo = {};                          // who -> { face: [x, y, w, h] inside a cell, img, ok }
(function () {
  try {
    fetch('assets/bust/index.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      for (const w of Object.keys((j && j.who) || {})) {
        const b = bustInfo[w] = { face: j.who[w].face, img: new Image(), ok: false };
        b.img.onload = function () { b.ok = true; };
        picTries(b.img, 'assets/bust/' + w + '.png');
      }
    }).catch(function () {});
  } catch (e) { /* no list: everyone keeps the portrait */ }
})();
function bustOf(who, expr) {   // { img, sx, sy, face } of one cell; null = this person has no sheet
  const b = bustInfo[who]; if (!b || !b.ok) return null;
  const c = I4S3.bustCell(expr);
  return { img: b.img, sx: c.sx, sy: c.sy, face: b.face };
}
function bustCrop(b, k, size, style, cls, down) {   // a square window of `size` css px onto one bust cell at zoom k, centred on the face and never outside the cell
  const C0 = I4S3.BUST.cell, f = b.face;
  const at = function (from, centre) { return Math.round(-Math.max(from * k, Math.min((from + C0) * k - size, (from + centre) * k - size / 2))); };
  const box = cls === 'face' ? '' : 'width:' + size + 'px;height:' + size + 'px;';   // a .face takes its size from the style sheet
  return '<div' + (cls ? ' class="' + cls + '"' : '') + ' style="' + box + 'background-image:url(' + b.img.src + ');background-repeat:no-repeat;background-size:' + Math.round(b.img.naturalWidth * k) + 'px auto;background-position:' +
    at(b.sx, f[0] + f[2] / 2) + 'px ' + at(b.sy, f[1] + f[3] / 2 + (down || 0) * Math.max(f[2], f[3])) + 'px;image-rendering:pixelated' + (style ? ';' + style : '') + '"></div>';
}
function whoExpr(who, name) {   // the expression overlay picture of a portrait (null = draw the portrait as it is)
  if (name === 'neutral' || !name) return null;
  name = I4S3.patchExpr(name);
  const j = whoJson(who);
  if (!j || !j.expr || !j.expr[name] || !j.face) return null;
  let e = exprImgs[j.expr[name]];
  if (!e) {
    e = exprImgs[j.expr[name]] = { img: new Image(), ok: false };
    e.img.onload = function () { e.ok = true; };
    e.img.src = 'assets/portrait_expr/' + j.expr[name];
  }
  return e.ok ? { img: e.img, face: j.face } : null;
}
function talkLines(id) {
  const me = walkerId(), land = (D.ZONES[village.loseDue] || D.ZONES.home).name;
  const eun = (land.charCodeAt(land.length - 1) - 0xac00) % 28 ? '은' : '는';
  return (D.TALK[id] || []).map((l) => {
    const who = l.hero ? me : l.who;
    const text = (l.hero ? I4S3.lineFor(l, me) : l.text).replace('{zone}', land).replace('{eun}', eun);
    return who === l.who && text === l.text ? l : Object.assign({}, l, { who: who, text: text });
  });
}
function loseTalk() {   // back from a lost run: the next of the four scenes, each once
  const id = [1, 2, 3, 4].map((n) => 'lose' + n).find((x) => village.seenTalk.indexOf(x) < 0);
  if (id) talkOnce(id, null);
  delete village.loseDue; C.saveVillage(store(), village);
}
function startTalk(id, after) {   // false = nothing shown (talk off / unknown id): `after` runs at once
  const lines = talkLines(id);
  if (!TALK_ON || !lines || !lines.length) { if (after) after(); return false; }
  talk = { s: I4S3.makeTalk(id, lines), after: after || null, t: 0, enter: {} };
  ui.classList.add('talking');   // the DOM panels hide while the scene runs
  resetInput();
  return true;
}
function talkOnce(id, after) {   // a one-time scene: saved as seen at the start, a reload never repeats it
  if (village.seenTalk.indexOf(id) >= 0) { if (after) after(); return false; }
  if (!TALK_ON) { if (after) after(); return false; }
  village.seenTalk.push(id); C.saveVillage(store(), village);
  return startTalk(id, after);
}
function talkChain(ids, then) {   // one-time scenes one after another, then `then`
  if (!ids.length) { if (then) then(); return; }
  talkOnce(ids[0], function () { talkChain(ids.slice(1), then); });
}
function endTalk() {
  const a = talk && talk.after;
  talk = null; ui.classList.remove('talking');
  if (a) a();
}
function talkPress() {
  if (!talk) return;
  sfx('talk');
  if (I4S3.talkAdvance(talk.s) === 'end') endTalk();
}
function talkSkipAll() {
  if (!talk) return;
  I4S3.talkSkip(talk.s); endTalk();
}
const TALK_SKIP_RECT = { x: W - 150, y: 24, w: 126, h: 46 };
function talkSkipRect() { const R = TALK_SKIP_RECT; return fill.on ? { x: Math.min(R.x, fill.right - R.w), y: R.y + fill.top, w: R.w, h: R.h } : R; }
const V5C = { panel: 'rgba(17,19,26,0.95)', card: '#1d2232', mint: '#7be3b0', ink: '#0d1a14', sub: '#8b91a5', gold: '#ffd27a', warm: '#ff8d6b', rule: '#3a4260', off: '#2b3148' };
function stFont(size, weight) { return (weight || 700) + ' ' + size + "px 'Noto Sans KR', Galmuri11, sans-serif"; }
function stText(str, x, y, size, color, align, weight) {
  ctx.font = stFont(size, weight); ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function stWidth(str, size, weight) { ctx.font = stFont(size, weight); return ctx.measureText(str).width; }
function stBox(x, y, w, h, r, fill, line, lw) {
  ctx.beginPath();
  if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw || 2; ctx.stroke(); }
}
function sayPlate(x, y, w, h, bar) {
  stBox(x, y, w, h, 10, V5C.panel);
  if (bar) stBox(x + 8, y + 9, 4, h - 18, 2, bar);
}
function updateTalk(dt) {
  if (!talk) return;
  talk.t += dt;
  I4S3.talkTick(talk.s, dt, D.TALKFX.cps);
  const s = talk.s;
  if (s.exprChangeT >= 0) { s.exprChangeT += dt; if (s.exprChangeT > D.TALKFX.jiggleT) s.exprChangeT = -1; }
}
function bustTop() { const F = D.TALKFX, y = H - F.boxBottom - F.boxH + F.bustSink - I4S3.BUST.cell * F.bustK; return fill.on ? Math.max(y, fill.top) : y; }   // screen y of a bust cell's top edge (a phone's fight: never above the cut)
function drawBust(b, x, drop, dim, k, jig, flip) {   // the whole above-chest picture; drop = how far the listener sinks
  const F = D.TALKFX, C0 = I4S3.BUST.cell, S = F.bustK, sl = F.slideIn * (1 - k);
  ctx.save(); ctx.globalAlpha = k;
  ctx.beginPath(); ctx.rect(0, 0, W, H - F.boxBottom); ctx.clip();
  if (dim) ctx.filter = 'brightness(' + F.listenerBright + ')';
  ctx.translate(x - sl * (x < W / 2 ? 1 : -1), Math.round(bustTop() + drop + jig)); ctx.scale(S, S); ctx.imageSmoothingEnabled = false;
  if (flip) { ctx.translate(C0, 0); ctx.scale(-1, 1); }
  ctx.drawImage(b.img, b.sx, b.sy, C0, C0, 0, 0, C0, C0);
  ctx.restore();
}
function portraitTop(who, imgH, bottomY) {   // screen y of the portrait file's top row, for a picture standing on bottomY
  const F = D.TALKFX, low = D.PORTRAIT_LOW[who];
  return low ? bottomY - F.boxBottom - F.boxH + F.bustSink - low * F.portraitK : bottomY - imgH * F.portraitK;
}
function drawPortraitOf(who, expr, x, bottomY, dim, k, jig, flip) {   // draws a portrait standing on bottomY; k = 0..1 slide-in; flip = mirrored left to right
  const b = bustOf(who, expr);
  if (b) { drawBust(b, x, bottomY - H, dim, k, jig, flip); return; }
  const p = whoPortrait(who);
  const sl = D.TALKFX.slideIn * (1 - k);
  if (!p.ok) {   // stand-in: a grey figure with the name
    const w = 190, h = 430;
    ctx.save(); ctx.globalAlpha = k;
    ctx.beginPath(); ctx.rect(0, 0, W, H - D.TALKFX.boxBottom); ctx.clip();   // nothing peeks out under the box
    rect(x - sl * (x < W / 2 ? 1 : -1), bottomY - h + jig, w, h, dim ? '#3a3d45' : '#58606d');
    text(Tk('who', who), x + w / 2 - sl * (x < W / 2 ? 1 : -1), bottomY - h / 2, 24, '#ffffff', 'center', true);
    ctx.restore(); return;
  }
  const S = D.TALKFX.portraitK, iw = p.img.width * S, dx = x - sl * (x < W / 2 ? 1 : -1), dy = portraitTop(who, p.img.height, bottomY) + jig;
  ctx.save(); ctx.globalAlpha = k;
  ctx.beginPath(); ctx.rect(0, 0, W, H - D.TALKFX.boxBottom); ctx.clip();   // v0.7.7: feet stop at the bottom edge of the dialogue box
  if (dim) ctx.filter = 'brightness(' + D.TALKFX.listenerBright + ')';
  ctx.translate(dx, dy); ctx.scale(S, S); ctx.imageSmoothingEnabled = false;
  if (flip) { ctx.translate(p.img.width, 0); ctx.scale(-1, 1); }   // v0.7.7.7b: mirrored in place; the expression piece below is mirrored with it
  ctx.drawImage(p.img, 0, 0);
  const ex = whoExpr(who, expr);
  if (ex) ctx.drawImage(ex.img, ex.face[0], ex.face[1]);
  ctx.restore();
}
function nineT(name, x, y, w, h) {   // the dialogue pieces at 1x: corners from the JSON slice, never stretched; false when the picture is missing
  const f = TITA.nine[name]; if (!f) return false;
  const im = f.img, sl = f.meta.slice || [0, 0, 0, 0], iw = im.width, ih = im.height;
  const xs = [0, sl[0], w - sl[2], w], ys = [0, sl[1], h - sl[3], h], us = [0, sl[0], iw - sl[2], iw], vs = [0, sl[1], ih - sl[3], ih];
  ctx.imageSmoothingEnabled = false;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const dw = xs[i + 1] - xs[i], dh = ys[j + 1] - ys[j], sw = us[i + 1] - us[i], sh = vs[j + 1] - vs[j];
    if (dw > 0 && dh > 0 && sw > 0 && sh > 0) ctx.drawImage(im, us[i], vs[j], sw, sh, x + xs[i], y + ys[j], dw, dh);
  }
  return true;
}
function talkFaces() {   // [speaker, listener] of the big portraits on screen; none outside a talk
  if (!talk) return [];
  const cast = I4S3.talkCast(talk.s), me = walkerId();
  const alone = cast.speaker === me || (cast.speaker === 'hordea' && talk.s.id.indexOf('chat_') !== 0);   // a story line Hordea says to nobody keeps one portrait
  return [cast.speaker, cast.listener || (alone ? null : me)];   // a one-line chat: the person walking listens on the right
}
function drawTalk() {
  if (!talk) return;
  const s = talk.s, ln = I4S3.talkLine(s), F = D.TALKFX;
  rect(0, 0, W, H, 'rgba(0,0,0,' + F.darkA + ')');
  const jig = s.exprChangeT >= 0 ? Math.round(Math.sin(s.exprChangeT / F.jiggleT * Math.PI * 3) * F.jigglePx) : 0;
  const place = function (who, other) {
    const b = bustOf(who), p = whoPortrait(who);
    const w = b ? Math.round(I4S3.BUST.cell * F.bustK) : p.ok ? p.img.width * F.portraitK : 190;
    return I4S3.talkSide(who, other, me) === 'left' ? 60 : W - 60 - w;   // the person walking (else Hordea) stands right, the other speaker left
  };
  const flipOf = function (who, other) { return I4S3.talkSide(who, other, me) === 'right'; };   // v0.7.7.7b: on the right = turned towards the other one
  const me = walkerId();
  const [sp, li] = talkFaces();
  const enterK = function (who) { if (talk.enter[who] === undefined) talk.enter[who] = talk.t; return clamp((talk.t - talk.enter[who]) / F.slideT, 0, 1); };
  if (talk.heard !== ln) { talk.heard = ln; talk.heardAt = talk.t; }
  if (li) {
    const mixed = !!(bustOf(sp) || bustOf(li));   // a bust beside a full portrait: both eye lines in screen px
    const eyeY = function (who) {
      const b = bustOf(who); if (b) return bustTop() + b.face[1] * F.bustK;
      const p = whoPortrait(who), f = whoFace(who), z = mixed ? F.portraitK : 1;
      return !p.ok || !f ? null : D.PORTRAIT_LOW[who] ? portraitTop(who, p.img.height, H) + f[1] * F.portraitK : H - (p.img.height - f[1]) * z;
    };
    const aside = I4S3.talkSide(li, sp, me) === 'left' ? -PPL().ASIDE : PPL().ASIDE;
    drawPortraitOf(li, PPL().listenFace(ln, talk.t - talk.heardAt), place(li, sp) + aside, H, true, enterK(li), PPL().listenDrop(eyeY(sp), eyeY(li), F.listenerDropPx), flipOf(li, sp));
  }
  const spx = place(sp, li);
  drawPortraitOf(sp, I4S3.exprOf(ln.expr), spx, H, false, enterK(sp), jig, flipOf(sp, li));
  const bw = li ? W - F.boxMargin * 2 : 876, bh = F.boxH, by = H - F.boxBottom - bh;
  const left = spx < W / 2, bx = li ? F.boxMargin : left ? W - 42 - bw : 42;
  stBox(bx, by, bw, bh, 14, V5C.panel, V5C.mint, 2);
  const nm = (ln.radio ? D.RADIO.label + ' · ' : '') + Tk('who', sp);   // a voice from far away: the plate says so
  const nw = Math.round(Math.max(140, stWidth(nm, 22, 900) + 48)), nh = 42, nx = left ? bx + 32 : bx + bw - 32 - nw, ny = by - 22;
  stBox(nx, ny, nw, nh, 8, V5C.mint);
  stText(nm, nx + nw / 2, ny + 29, 22, V5C.ink, 'center', 900);
  ctx.font = stFont(F.textSize, 700);
  const full = bw + ' ' + ctx.measureText(ln.text).width;
  if (talk.wrapped !== ln || talk.wrapFull !== full) {
    talk.wrapped = ln; talk.wrapFull = full;
    talk.rows = I4S3.talkWrap(ln.text, bw - 100, function (str) { return ctx.measureText(str).width; });
  }
  const typed = I4S3.talkShown(s).length;
  talk.rows.forEach(function (r, i) {
    if (typed > r[0]) stText(ln.text.slice(r[0], Math.min(r[1], typed)), bx + 40, by + 58 + i * F.textStep, F.textSize, '#ffffff', 'left', 700);
  });
  if (s.done) {
    const bob = Math.round(Math.sin(talk.t * 5) * F.markBob);
    stText('▼', bx + bw - 40, by + bh - 20 + bob, 20, V5C.mint, 'center', 900);
  }
  const R = talkSkipRect(), over = mouse.x >= R.x && mouse.x <= R.x + R.w && mouse.y >= R.y && mouse.y <= R.y + R.h;
  stBox(R.x, R.y, R.w, R.h, 10, over ? V5C.mint : V5C.panel, over ? '' : V5C.rule, 2);
  stText(T('talk.skip'), R.x + R.w / 2, R.y + 30, 19, over ? V5C.ink : '#ffffff', 'center', 800);
}

const faceL = I4S3.makeLimiter(D.FACE);
let faceCut = null;          // { type, who, expr, text, t }
let storyT = 0, storyText = '';   // 12-23: the announcement strip (departure, mid boss)
let faceClock = 0, faceHist = [], faceBossSeen = false, faceKills = [], faceArrivePending = false;
function faceReset() {
  I4S3.limiterReset(faceL); faceCut = null; faceClock = 0; faceHist = []; faceBossSeen = false; faceKills = []; faceArrivePending = false; storyT = 0;
  I4RADIO.clear();
}
function faceBlocked() { return bannerT > 0 && (bannerKind === 'boss' || bannerKind === 'arrive' || bannerKind === 'elite'); }
function drivenWho() { return (run && run.heroId) || D.HERO_DEFAULT; }
function faceOffer(type, line, onceKey) {   // line = D.CUTLINE key (defaults to the type)
  if (!TALK_ON || practicing()) return false;
  if (!I4S3.limiterOffer(faceL, type, faceClock, faceBlocked(), onceKey)) return false;
  const c = D.CUTLINE[line || type];
  if (!c) return false;
  const own = ['surprise', 'worry', 'gritted', 'arrive'].indexOf(line || type) >= 0;   // v0.8c: these four are the driven person's lines
  const who = own ? drivenWho() : c.who;
  faceCut = { type: type, who: who, expr: c.expr, text: String(own ? I4S3.lineFor(c, who) : c.text).slice(0, D.FACE.maxChars), t: 0 };
  return true;
}
function faceDepart() {   // the driven person answers the radio line at once (skips the 6 s gap on purpose)
  const who = drivenWho(), c = D.CUTLINE['depart_' + who];
  if (!c || !TALK_ON) return;
  faceL.last = faceClock;
  faceCut = { type: 'depart', who: who, expr: c.expr, text: String(c.text).slice(0, D.FACE.maxChars), t: 0 };
}
function showStory(key) { storyText = T(key); storyT = D.STORY.show; }
function storyHeld() { return (bannerT > 0 && bannerKind !== 'arrive') || fx.dust > 0; }   // it waits for the day and boss bands and for the wave warning (one notice at a time)
function drawStory() {
  if (storyT <= 0 || storyHeld()) return;
  const S = D.STORY, y = bannerT > 0 ? S.yArrive : S.y;
  ctx.save();
  ctx.globalAlpha = clamp(Math.min((S.show - storyT) / S.fade, storyT / S.fade), 0, 1);
  const w = Math.round(stWidth(storyText, S.size, 700)) + S.pad * 2, x = Math.round((W - w) / 2);
  sayPlate(x, y, w, S.h, V5C.mint);
  stText(storyText, W / 2, y + S.h / 2 + 7, S.size, '#ffffff', 'center', 700);
  ctx.restore();
}
function updateFace(dt) {
  if (faceCut && !dayBandUp()) { faceCut.t += dt; if (faceCut.t >= D.FACE.inT + D.FACE.stay + D.FACE.outT) { const was = faceCut.type; faceCut = null; if (was === 'radio') faceDepart(); } }
  if (scene !== 'battle' || !battle || !run || overlay) return;
  faceClock += dt;
  const F = D.FACE, wl = battle.wall;
  if (wl && wl.max > 0) {
    faceHist.push({ t: faceClock, hp: wl.hp });
    while (faceHist.length && faceClock - faceHist[0].t > F.hitWindow) faceHist.shift();
    let top = 0; for (const h of faceHist) if (h.hp > top) top = h.hp;
    if (top - wl.hp > F.hitFrac * wl.max) faceOffer('surprise');
    if (wl.hp < F.lowFrac * wl.max && wl.hp > 0) faceOffer('worry', 'worry', 'low' + run.day);
  }
  if (bannerKind === 'boss') { if (bannerT > 0) faceBossSeen = true; else if (faceBossSeen) { faceBossSeen = false; faceOffer('gritted'); } }
  if (faceArrivePending && bannerT <= 0) { faceArrivePending = false; faceOffer('smile', 'arrive'); }
}
function faceOnKill(owner) {   // a companion's kills: 10 within 4 s = that companion smiles
  const who = D.COMP_WHO[owner];
  if (!who) return;
  faceKills.push({ t: faceClock, who: who });
  const F = D.FACE;
  while (faceKills.length && faceClock - faceKills[0].t > F.killWindow) faceKills.shift();
  let n = 0; for (const k of faceKills) if (k.who === who) n++;
  if (n >= F.killsNeeded && faceOffer('smile', who)) faceKills = [];
}
function drawFaceCut() {
  if (!faceCut) return;
  const F = D.FACE, c = faceCut, tot = F.inT + F.stay + F.outT;
  const k = c.t < F.inT ? c.t / F.inT : c.t > F.inT + F.stay ? 1 - (c.t - F.inT - F.stay) / F.outT : 1;
  const e = 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const ox = Math.round(-(F.size + F.x + 40) * (1 - e));
  const x = F.x + ox, y = F.y, S = F.size;
  sayPlate(x - 6, y - 6, S + 12, S + 12);
  const p = whoPortrait(c.who), b = bustOf(c.who, c.expr);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, S, S); ctx.clip();
  if (b) {   // FACE_ZOOM, centred on the face of that expression's picture
    const q = Math.round(S / D.FACE_ZOOM), o = C.faceCrop(I4S3.BUST.cell, I4S3.BUST.cell, b.face, q);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b.img, b.sx + o.x, b.sy + o.y, q, q, x, y, S, S);
  } else if (p.ok) {
    const ex = whoExpr(c.who, c.expr), fc = whoFace(c.who), o = C.faceCrop(p.img.width, p.img.height, fc, S);
    ctx.imageSmoothingEnabled = false;   // v0.7.7.7: 1:1 and centred on the face (was stretched 1.2x around the picture's middle: soft, and Puncta's face was cut off)
    ctx.drawImage(p.img, x - o.x, y - o.y);
    if (ex) ctx.drawImage(ex.img, x - o.x + ex.face[0], y - o.y + ex.face[1], ex.face[2], ex.face[3]);
  } else { rect(x, y, S, S, '#3a3d45'); text20(Tk('who', c.who), x + S / 2, y + S / 2 + 6, '#ffffff', 'center'); }
  ctx.restore();
  rect(x, y + S - 4, S, 4, D.WHO[c.who].color);   // whose voice it is
  const bw = Math.ceil(stWidth(c.text, 22, 700)) + 40, bh = 48, bx = x + S + 14, by = y + S / 2 - bh / 2;
  sayPlate(bx, by, bw, bh);
  stText(c.text, bx + 20, by + 32, 22, '#ffffff', 'left', 700);
  void tot;
}

function parseNightArg(arg) {
  if (arg && typeof arg === 'object') return { fac: arg.fac, act: arg.act, arg: arg.arg };
  const p = String(arg || '').split('|');
  let x = p.length > 2 ? p.slice(2).join('|') : undefined;
  if (x === '') x = undefined;
  if (p[0] === 'fire' && x !== undefined) x = Number(x);
  return { fac: p[0], act: p[1], arg: x };
}
function doNightAct(fac, actId, a) {
  if (!run || !run.night) return;
  const stId = fac === 'station' ? C.stationNow(run) : null;   // before the act (the message names the station)
  const before = { hp: run.wall.hp, bonus: run.wall.bonus };   // 12-24: for the result sentence (nightnote.js)
  const r = C.nightAct(run, fac, actId, a, tune);
  if (r.ok) {
    const free = !!(D.FACILITIES[fac] && D.FACILITIES[fac].acts[actId] && D.FACILITIES[fac].acts[actId].free);
    sfx(free ? 'place' : 'lantern');
    nightOk = true;
    if (fac === 'station') {
      const num = r.scrap !== undefined ? r.scrap : r.days !== undefined ? r.days : '';
      nightMsg = Tk('station', stId) + ' — ' + Tk('station.msg', stId === 'green' ? 'green.' + (r.choice || a) : stId).replace('{n}', num);
      run.night.stationSaid = nightMsg;   // the panel stays open and says it too
      I4NOTE.show(nightMsg);
      C.saveRun(store(), run, 'night');
      renderUI();
      return;   // the station panel stays open: it now shows "done"
    }
    else {
      const said = I4NOTE.sentence(D, { fac: fac, act: actId, arg: a, run: run, before: before, r: r });
      I4NOTE.show(said);
      nightMsg = said || Tk('fac', fac) + ' — ' + Tk('night', fac + '.' + actId);
    }
    C.saveRun(store(), run, 'night');
    if (!free) { overlay = null; facPanel = null; }
  } else {
    nightOk = false;
    nightMsg = Tk('reason', r.reason);
    I4NOTE.show(nightMsg);
    sfx('deny');
  }
  renderUI();
}
function doGuest(arg) {
  if (!run || !run.night) return;
  const p = String(arg || 'accept').split('|');
  const g = run.night.guest;
  const slotArg = p[1] === undefined || p[1] === '' ? undefined : Number(p[1]);   // whaleTown: slot index of the card that goes
  const before = { bonus: run.wall.bonus };
  const r = C.guestAct(run, p[0], slotArg, tune);
  if (r.ok) {
    sfx(r.declined ? 'place' : 'buy');
    nightOk = true;
    nightMsg = I4NOTE.sentence(D, { guest: g, declined: r.declined, run: run, before: before, r: r, card: r.card ? Tk('card', r.card) : '' });
    I4NOTE.show(nightMsg);
    C.saveRun(store(), run, 'night');
    overlay = null;
  } else {
    nightOk = false;
    nightMsg = Tk('reason', r.reason);
    I4NOTE.show(nightMsg);
    sfx('deny');
  }
  renderUI();
}

function cheatLive() { return !!(run && !run.ended && ['battle', 'settle', 'shop', 'charm', 'night'].indexOf(scene) >= 0); }
function rebuildBattle() {
  if (scene === 'battle' && battle && !battle.result) {
    smallRulePoints(); battle = B.createBattle(run, tune);   // the day restarts so the slot bar and effects match the new equipment
    winT = 0; loseT = 0; resetFx();
  }
  C.saveRun(store(), run, scene === 'shop' ? 'shop' : scene === 'night' ? 'night' : scene === 'charm' ? 'charm' : 'day');
}
function equipAdd(id, lv) {
  if (!run || !C.cardById(id)) return false;
  const card = C.cardById(id);
  if (card.kind === 'companion') return false;
  lv = clamp(Math.floor(Number(lv) || 1), 1, D.EQUIP.levelMax);
  const e = C.slotOf(run, id);
  if (e) { e.lv = lv; }
  else if (run.equip.length < run.slotCount) run.equip.push({ id: id, lv: lv, paid: 0 });
  else run.equip[run.equip.length - 1] = { id: id, lv: lv, paid: 0 };   // all slots taken: the last one is overwritten
  rebuildBattle(); renderUI();
  return true;
}
function slotsDelta(n) {
  if (!run) return 0;
  run.slotCount = clamp(run.slotCount + Math.floor(Number(n) || 0), 1, D.EQUIP.slotMax);
  if (run.equip.length > run.slotCount) run.equip.length = run.slotCount;
  rebuildBattle(); renderUI();
  return run.slotCount;
}
function setHero(id) {   // tweak: swap the driven person (gun + start card) of the running run
  const who = D.HEROES[id];
  if (!run || !who) return false;
  run.heroId = id; run.crew = C.crewFor(village, id);
  run.comps = run.comps.filter(function (c) { return c.type !== who.comp; });
  run.hero.guns = [who.gun]; run.hero.gun = who.gun;
  if (!C.slotOf(run, who.card)) {
    if (run.equip.length < run.slotCount) run.equip.push({ id: who.card, lv: 1, paid: 0 });
    else run.equip[0] = { id: who.card, lv: 1, paid: 0 };
  }
  rebuildBattle(); renderUI();
  return true;
}
function retryDayTool() {
  if (!snapshot) return;
  if (villageBefore) { village = villageBefore; villageBefore = null; C.saveVillage(store(), village); }
  run = C.retryDay(snapshot);
  finalResult = null; lastSettle = null;
  startDay();
}

function act(name, arg) {
  initAudio();
  if (talk) { talk = null; ui.classList.remove('talking'); }   // any panel action (scripted or not) ends a scene that is still open
  const inBattle = scene === 'battle' && battle && !battle.result && !winT && !loseT;
  switch (name) {
    case 'new': {   // 취소하고 새로 시작 in the confirm window of the vault station: settle the unfinished run and show its result
      overlay = null;
      const s = scene === 'eve' ? C.loadRun(store()) : null;
      if (s) { cancelSaved(s.state); break; }
      pendingSeed = null;
      openStartOrBegin();
      break;
    }
    case 'continue': {
      const s = C.loadRun(store());
      if (!s) { renderUI(); break; }
      run = s.state;
      villageBefore = null; finalResult = null; lastSettle = null;
      resumePhase(s.phase);
      break;
    }
    case 'enter': if (scene === 'title') { titleMsg = ''; goEve(); } break;   // 12-24: 게임 시작 always opens the vault station
    case 'hubRoom': if (scene === 'eve' && D.FACILITIES[arg] && hubOpen()) { roomsBack = overlay === 'rooms'; eveMsg = ''; facPanel = arg; overlay = 'build'; renderUI(); } break;
    case 'hubGo': if (scene === 'eve' && HUB_TILES.indexOf(arg) >= 0 && hubOpen()) hubGo(arg); break;
    case 'eveSkills': if (scene === 'eve' && hubOpen()) { eveMsg = ''; facPanel = null; skillWho = village.lastHero; overlay = 'skills'; renderUI(); } break;
    case 'skillWho': if (overlay === 'skills' && C.heroOpen(village, arg)) { eveMsg = ''; skillWho = arg; renderUI(); } break;
    case 'buySkill': {
      if (scene !== 'eve') break;
      const r = C.buySkill(village, arg);
      eveOk = r.ok;
      if (r.ok) { C.saveVillage(store(), village); sfx('build'); eveMsg = T('skill.bought').replace('{name}', D.HEROES[arg].name).replace('{step}', Tk('skill', 'step' + r.level)); }
      else { eveMsg = Tk('reason', r.reason); sfx('deny'); }
      renderUI();
      break;
    }
    case 'eveGoods': if (scene === 'eve' && hubOpen()) { eveMsg = ''; facPanel = null; overlay = 'goods'; renderUI(); } break;
    case 'buyBundle': {
      if (scene !== 'eve') break;
      const r = C.buyBundle(village, arg);
      eveOk = r.ok;
      if (r.ok) { C.saveVillage(store(), village); sfx('build'); eveMsg = T('goods.bought').replace('{name}', D.BUNDLES[arg].name); }
      else { eveMsg = Tk('reason', r.reason); sfx('deny'); }
      renderUI();
      break;
    }
    case 'hubLog': if (scene === 'eve') { hubPend = null; overlay = 'log'; renderUI(); } break;
    case 'hubRooms': if (scene === 'eve' && hubOpen()) { roomsBack = false; eveMsg = ''; facPanel = null; overlay = 'rooms'; renderUI(); } break;
    case 'newAsk': if (scene === 'eve') { overlay = 'newAsk'; renderUI(); } break;
    case 'newCancel': if (overlay === 'newAsk') { overlay = null; renderUI(); } break;
    case 'wipe': overlay = 'wipe1'; renderUI(); break;
    case 'wipe2': overlay = 'wipe2'; renderUI(); break;
    case 'wipeYes':
      C.clearVillage(store());
      village = C.newVillage();
      titleMsg = T('title.wipeDone');
      overlay = null; settingsBack = null; renderUI();
      break;
    case 'wipeCancel': overlay = 'settings'; renderUI(); break;   // wipe is opened from the settings window
    case 'pickLoadout': if (startOpts && C.heroPickable(village, arg)) { startOpts.hero = arg; lockedSeen = null; fixStartComp(); renderUI(); } break;
    case 'lockedHero': if (startOpts && D.HEROES[arg] && !C.heroPickable(village, arg)) { lockedSeen = arg; sfx('deny'); renderUI(); } break;
    case 'pickBoxes': {
      const n = Math.floor(Number(arg) || 0);
      if (startOpts && n >= 1 && n <= C.maxBoxes(village.treeDays)) { startOpts.boxes = n; renderUI(); }
      break;
    }
    case 'startComp': if (startOpts) { startOpts.comp = arg && D.COMPANIONS[arg] ? arg : null; renderUI(); } break;
    case 'startGo': if (overlay === 'start' && startOpts) {
      if (!C.heroPickable(village, startOpts.hero)) startOpts.hero = D.HERO_DEFAULT;
      fixStartComp();
      startOpts.boxes = clamp(startOpts.boxes || 1, 1, C.maxBoxes(village.treeDays));
      overlay = null; leaveVault();
    } break;
    case 'startCancel': overlay = null; startOpts = null; pendingSeed = null; renderUI(); break;
    case 'resume': if (overlay === 'pause') { overlay = null; renderUI(); } break;
    case 'settings': if (overlay !== 'settings') { settingsBack = overlay; overlay = 'settings'; resetInput(); renderUI(); } break;
    case 'settingsClose': if (overlay === 'settings') { overlay = settingsBack; settingsBack = null; renderUI(); } break;
    case 'setVolume': if (overlay === 'settings') { setVolume(settings.volume + (arg === 'up' ? 1 : -1)); renderUI(); } break;
    case 'setMusic': if (overlay === 'settings') { settings.music = Math.max(0, Math.min(D.SETTINGS.volumeMax, settings.music + (arg === 'up' ? 1 : -1))); keepSettings(); renderUI(); } break;
    case 'setShake': if (overlay === 'settings' && D.SETTINGS.shakeModes.indexOf(arg) >= 0) { settings.shake = arg; keepSettings(); renderUI(); } break;
    case 'setFull': if (overlay === 'settings') { fsTried = true; setFullscreen(arg === 'on'); renderUI(); } break;
    case 'guideAgain': if (overlay === 'settings') { settings.guideReplay = true; keepSettings(); renderUI(); } break;
    case 'toFinal': if (finalResult) { scene = 'final'; overlay = null; renderUI(); } break;
    case 'afterSettle': {
      if (!lastSettle) break;
      if (lastSettle.next === 'shop') { scene = 'shop'; overlay = null; renderUI(); }
      else if (lastSettle.next === 'charm') { scene = 'charm'; overlay = null; renderUI(); }
      else if (finalResult) { scene = 'final'; overlay = null; renderUI(); }
      break;
    }
    case 'buy': if (scene === 'shop') tryBuy(arg); break;
    case 'buyPassive': if (scene === 'shop') doBuyPassive(); break;
    case 'reroll': {
      if (scene !== 'shop') break;
      const r = C.reroll(run, tune);
      if (r.ok) { shopNotes = {}; shopMsg = ''; sfx('place'); C.saveRun(store(), run, 'shop'); }
      else { shopMsg = r.reason === 'noMoney' ? T('shop.noMoney') : ''; sfx('deny'); }
      renderUI();
      break;
    }
    case 'skip':
    case 'next':
      if (scene !== 'shop') break;
      C.advanceDay(run);
      startDay();
      break;
    case 'repair': if (scene === 'shop') doRepair(); break;
    case 'supply': if (scene === 'shop') doSupply(arg); break;
    case 'replace': if (scene === 'shop' && overlay === 'replace') doReplace(Number(arg)); break;
    case 'replaceCancel':
      pendingReplace = null; overlay = null; renderUI();
      break;
    case 'charm': {
      if (scene !== 'charm') break;
      const r = C.pickLoot(run, arg, tune);
      if (!r.ok) { charmMsg = Tk('reason', r.reason); sfx('deny'); renderUI(); break; }
      sfx('charm');
      afterCharmGo();
      break;
    }
    case 'charmSkip': if (scene === 'charm') afterCharmGo(); break;
    case 'interact':
      if ((scene === 'night' || scene === 'eve') && objX(arg) !== undefined) {
        overlay = null;
        street.x = standX(arg); street.target = null; street.targetId = null;
        interact(arg);
      }
      break;
    case 'walk':
      if (scene === 'night' || scene === 'eve') { street.target = clamp(Number(arg) || 0, hubMinX(), hubMaxX()); street.targetId = null; }
      break;
    case 'use': if ((scene === 'night' || scene === 'eve') && !overlay) interactNearest(); break;
    case 'closeOv':
      if (overlay === 'route') {   // "back" on the map: nothing has been decided yet, so nothing has to be undone
        if (routeView && routeView.from !== 'night') { startOpts = null; pendingSeed = null; }
        closeRoute(); renderUI(); break;
      }
      overlay = overlay === 'build' && roomsBack ? 'rooms' : null; roomsBack = false; facPanel = null; renderUI(); break;
    case 'nightAct': {
      if (scene !== 'night') break;
      const p = parseNightArg(arg);
      doNightAct(p.fac, p.act, p.arg);
      break;
    }
    case 'swapGive': if (scene === 'night') { swapGive = arg; renderUI(); } break;
    case 'guest': if (scene === 'night') doGuest(arg); break;
    case 'nstop': {
      if (scene !== 'night') break;
      const same = arg === 'guest' ? overlay === 'guest' : overlay === 'fac' && facPanel === arg;
      if (same) { act('closeOv'); break; }
      const id = arg === 'guest' ? 'dock' : arg;
      if (stopHas(id)) hubGo(id); else openStop(id);   // nothing to walk to (not built, nobody waiting): openStop says so
      break;
    }
    case 'depart':
      if (scene !== 'night' || !run) break;
      if (C.routeNext(run).length > 1) { premakeShot(); openRoute('night', run); break; }
      C.departNight(run);
      startDay();
      break;
    case 'routePick':
      if (overlay === 'route' && routeView && routeView.sel !== arg && routeView.m.can.indexOf(arg) >= 0) { routeView.sel = arg; renderUI(); }
      break;
    case 'routeGo': {
      const v = routeView;
      if (overlay !== 'route' || !v || !v.sel) break;   // a second press finds the map already gone
      if (v.from === 'night') {
        if (scene !== 'night' || !run || !C.routePick(run, v.sel).ok) break;
        closeRoute();
        C.departNight(run);
        startDay();
      } else {
        closeRoute();
        beginRun(v.sel);
      }
      break;
    }
    case 'unlockHero': {
      if (scene !== 'eve') break;
      const r = C.unlockHero(village, arg);
      if (r.ok) {
        C.saveVillage(store(), village);
        sfx('build');
        eveOk = true; eveMsg = T('eve.heroOpened').replace('{name}', D.HEROES[arg].name);
      } else { eveOk = false; eveMsg = r.reason === 'noShells' ? T('eve.heroShort').replace('{n}', r.cost - village.shells) : ''; }
      renderUI();
      break;
    }
    case 'build': {
      if (scene !== 'eve') break;
      const r = C.build(village, arg);
      if (r.ok) {
        C.saveVillage(store(), village);
        sfx('build');
        eveOk = true; eveMsg = Tk('fac', arg) + ' ' + T('shop.level') + r.level + ' — ' + T('eve.built');
      } else {
        eveOk = false; eveMsg = Tk('reason', r.reason);
        sfx('deny');
      }
      renderUI();
      break;
    }
    case 'buyStat': {
      if (scene !== 'eve') break;
      const r = C.buyStat(village, arg);
      eveOk = r.ok;
      if (r.ok) { C.saveVillage(store(), village); sfx('build'); eveMsg = Tk('stat', arg) + ' ' + T('shop.level') + r.level; guideDid('eve'); }
      else { eveMsg = Tk('reason', r.reason); sfx('deny'); }
      renderUI();
      break;
    }
    case 'evedepart':
      if (scene !== 'eve') break;
      overlay = null;
      pendingSeed = null;
      openStartOrBegin();
      break;
    case 'toDepot': if (overlay === 'pause' && scene !== 'eve') goEve(); break;   // the run is saved: 이어 가기 replays the day (battle) or returns to this screen
    case 'toEve': {
      const arrived = scene === 'final' && !!finalResult && finalResult.final.outcome === 'arrive';
      const ending = arrived && !!(finalResult.tree && finalResult.tree.ending);
      goEve(arrived && !ending);
      if (ending) {   // the one-time ending: the last scene, then the ending page (saved as seen at once: a reload never repeats it)
        village.endingSeen = true; C.saveVillage(store(), village);
        talkChain(['trees30'], function () { overlay = 'ending'; renderUI(); });
      }
      break;
    }
    case 'plantSkip':
      if (scene === 'plant') {
        if (plantT >= D.PLANT.growEnd && !plantView.skip) endPlant();
        else if (!plantView.skip) plantView.skip = { t: 0, from: plantT, pan: plantView.pan };
      }
      break;
    case 'endingOk': if (overlay === 'ending') { overlay = null; renderUI(); } break;
    case 'setTree': {
      const n = clamp(Math.floor(Number(arg)), 0, D.TREE.max);
      if (isFinite(n)) { village.treeDays = n; village.lastBoxes = clamp(village.lastBoxes || 1, 1, C.maxBoxes(n)); C.saveVillage(store(), village); if (startOpts) startOpts.boxes = clamp(startOpts.boxes || 1, 1, C.maxBoxes(n)); renderUI(); }
      break;
    }
    case 'setBoxes': {
      const n = clamp(Math.floor(Number(arg)), D.BOX.min, D.BOX.max);
      if (isFinite(n)) { village.lastBoxes = n; if (startOpts) startOpts.boxes = n; if (run && !run.ended && scene !== 'final') run.boxes = n; renderUI(); }
      break;
    }
    case 'forceStation': {
      if (run && !run.ended && D.STATION_STOPS.length) {
        const k = run.night ? run.night.seg - 1 : C.nextStopIndex(run);   // at a stop: this stop; otherwise the stop at the end of this segment
        if (k) { C.forceStation(run, k, arg); if (scene === 'night') C.saveRun(store(), run, 'night'); renderUI(); }
      }
      break;
    }
    case 'instantArrive': {
      if (run && !run.ended && ['battle', 'settle', 'shop', 'charm', 'night'].indexOf(scene) >= 0) {
        Cheat.mark(run);
        C.jumpToDay(run, D.DAYS_TOTAL);
        startDay();
        if (battle) { B.killAll(battle); finishWin(); }
      }
      break;
    }
    case 'title': goTitle(); break;
    case 'cheatWin': if (inBattle) { Cheat.mark(run); B.killAll(battle); finishWin(); } break;
    case 'cheatNear': if (inBattle && !battle.trip.arrived) { Cheat.mark(run); B.killAll(battle); battle.trip.t = Math.max(battle.trip.t, battle.trip.sec - 5); } break;
    case 'cheatBoss': if (run && !run.ended && run.day < D.DAYS_TOTAL) cheatJump(C.nextKeyDay(run.day)); break;
    case 'cheatScrap': if (run && !run.ended) { Cheat.addScrap(run); C.saveRun(store(), run, scene === 'shop' ? 'shop' : 'day'); renderUI(); } break;
    case 'cheatShells': village.shells += D.CHEAT.shells; if (run) Cheat.mark(run); C.saveVillage(store(), village); renderUI(); break;
    case 'cheatStat': {   // arg: a stat id (+1, back to 0 after the top) or a number (all five)
      if (D.STATS.list[arg]) village.stats[arg] = village.stats[arg] >= D.STATS.costs.length ? 0 : village.stats[arg] + 1;
      else for (const id of D.STATS.order) village.stats[id] = Number(arg) || 0;
      C.saveVillage(store(), village);
      if (run && !run.ended) { run.hero.stats = C.cleanStats(village.stats); Cheat.mark(run); rebuildBattle(); }
      renderUI();
      break;
    }
    case 'cheatPic': {   // arg 'hero:<who>' or 'comp:<who>' ('' = own): pictures and barrel points only, no rule, save or cheat mark
      const at = String(arg).split(':'), who = at[1] || '';
      if (at[0] === 'hero') heroForce = who || null; else compPic = who || null;
      Cheat.state.pic[at[0]] = who; smallRulePoints(); break; }
    case 'cheatRoadReset': village.road = { rank: 0, arrivals: 0 }; C.saveVillage(store(), village); renderUI(); break;
    case 'cheatUnlock': village.unlocked = D.CHEAT.unlock.slice(); if (run) Cheat.mark(run); C.saveVillage(store(), village); renderUI(); break;
    case 'cheatTree': {   // the village value (next runs) AND the run on the screen
      act('setTree', arg);
      if (run && !run.ended) { run.treeDays = clamp(Math.floor(Number(arg)), 0, D.TREE.max); Cheat.mark(run); rebuildBattle(); renderUI(); }
      break;
    }
    case 'cheatMaxEq': if (run && !run.ended) { Cheat.maxEquip(run); rebuildBattle(); renderUI(); } break;
    case 'cheatGun': if (cheatLive() && D.GUNS[arg]) { C.takeGun(run, arg); Cheat.mark(run); rebuildBattle(); renderUI(); } break;
    case 'cheatUp': if (cheatLive()) { run.hero.up = Number(arg) || 0; Cheat.mark(run); rebuildBattle(); renderUI(); } break;
    case 'cheatPassive': if (cheatLive() && D.CHARMS[arg]) {
      if (run.charms.indexOf(arg) >= 0) C.dropCharm(run, arg, tune); else C.giveCharm(run, arg, tune);
      Cheat.mark(run); rebuildBattle(); renderUI();
    } break;
    case 'cheatSkill': {   // arg 0..3: the village value (next runs) and the run on the screen
      const who = cheatLive() ? run.heroId : village.lastHero, lv = clamp(Math.floor(Number(arg)) || 0, 0, 3);
      village.skillLv = Object.assign({}, village.skillLv); village.skillLv[who] = lv; C.saveVillage(store(), village);
      if (cheatLive()) { run.hero.skillLv = lv; Cheat.mark(run); rebuildBattle(); }
      renderUI(); break;
    }
    case 'cheatBundle': if (D.BUNDLES[arg]) {
      village.bundles = village.bundles.indexOf(arg) >= 0 ? village.bundles.filter(function (id) { return id !== arg; }) : village.bundles.concat(arg);
      C.saveVillage(store(), village);
      if (cheatLive()) { run.bundles = village.bundles.slice(); Cheat.mark(run); rebuildBattle(); }
      renderUI(); break;
    } break;
    case 'killAll': if (inBattle) { Cheat.mark(run); B.killAll(battle); } break;
    case 'skipDay':
      if (inBattle) { Cheat.mark(run); B.killAll(battle); finishWin(); }
      break;
    case 'jumpKey':
      if (run && !run.ended && ['battle', 'settle', 'shop', 'charm', 'night'].indexOf(scene) >= 0) {
        Cheat.mark(run);
        C.jumpToDay(run, C.nextKeyDay(run.day));
        startDay();
      }
      break;
    case 'shells': village.shells += 100; C.saveVillage(store(), village); renderUI(); break;
    case 'money': if (run) { run.money += 50; renderUI(); } break;
    case 'equipAdd': {
      const p = String(arg === undefined ? tweakSel.card + '|' + tweakSel.lv : arg).split('|');
      equipAdd(p[0], p[1]);
      break;
    }
    case 'slotPlus': slotsDelta(1); break;
    case 'slotMinus': slotsDelta(-1); break;
    case 'slotsDelta': slotsDelta(Number(arg)); break;
    case 'loadout': setHero(arg === undefined ? tweakSel.loadout : arg); break;
    case 'openPrep': if (scene === 'title' || scene === 'eve') { pendingSeed = C.newSeed(); openStartOrBegin(); } break;
    case 'breakWall': if (inBattle) B.breakWall(battle); break;
    case 'retryDay': retryDayTool(); break;
    case 'reset':
      Object.assign(tune, D.TUNE_DEFAULT);
      if (pane) pane.refresh();
      onTuneChange();
      break;
    default: break;
  }
}

let artUiOn = false;
const iconPos = {};
let gunBarrelUrl = '';
function gunBarrelIcon() {
  if (gunBarrelUrl) return gunBarrelUrl;
  const cv = document.createElement('canvas'); cv.width = 56; cv.height = 40;
  const g = cv.getContext('2d'), ax = 14, ay = 33, bx = 43, by = 7;
  const len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len, px = new Map();
  for (let y = 0; y < 40; y++) for (let x = 0; x < 56; x++) {
    const t = (x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy, q = (x + 0.5 - ax) * dy - (y + 0.5 - ay) * dx;   // q > 0 = lit side
    const breech = t >= -3 && t < 10, ring = (t >= 20 && t < 23) || (t >= len - 4 && t <= len);
    const r = breech ? 6.4 : ring ? 5.2 : 3.2;
    let col = '';
    if (t >= -3 && t <= len && Math.abs(q) <= r) {
      col = q > r * 0.35 ? (breech || ring ? '#aab6c4' : '#99a5b3') : q > -r * 0.3 ? (breech || ring ? '#76818f' : '#6b7684') : (breech || ring ? '#39414d' : '#4a535f');   // steel, not copper
      if (!breech && !ring && q > 1 && q <= 2) col = '#dbe3ee';
      if (t > len - 3 && Math.abs(q) < 2.6) col = '#10141a';
      if (breech && t > 1 && t < 5 && Math.abs(q) < 1.8) col = q > 0 ? '#c7be10' : '#8a8410';
      if (breech && t >= 7 && t < 8.2) col = '#22272f';
    } else if (t >= len - 6 && t < len - 3 && q > r && q <= r + 3) col = '#76818f';   // front sight
    if (col) px.set(x + ',' + y, col);
  }
  for (const [k, col] of px) {
    const [x, y] = k.split(',').map(Number);
    g.fillStyle = '#22272f';
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!px.has((x + ox) + ',' + (y + oy))) g.fillRect(x + ox, y + oy, 1, 1);
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  return (gunBarrelUrl = cv.toDataURL());
}
const GEAR_THUMB_IDS = ['turret', 'grenade', 'harpoonL', 'flame', 'barrier', 'mine', 'fuelcan', 'horn', 'marker', 'welder',
  'casingToss', 'heatRocket', 'linkMortar', 'nailGun', 'aidRifle'], gearThumbs = {};
function gearThumb(id, big) {
  const key = id + (big ? '*' : '');
  if (gearThumbs[key]) return gearThumbs[key];
  const P = function (n) { return A.img['gear_parts/' + n] || null; }, full = artOf('gear/' + id);
  const layers = id === 'welder' ? [[P('welder_base'), -25, -30], [P('welder_arm'), 0, -36, -0.52, 7, 10]]
    : [[full && full.img, 0, 0]];
  if (layers.some(function (l) { return !l[0]; })) return null;
  const n = Math.max.apply(null, layers.map(function (l) { return dotsOf(l[0]); }));
  const c = document.createElement('canvas'); c.width = 240 * n; c.height = 200 * n;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const l of layers) {
    g.save(); g.scale(n, n); g.translate(90 + l[1], 110 + l[2]);
    g.imageSmoothingEnabled = dotsOf(l[0]) === n;
    if (l[3]) { g.rotate(l[3]); put(g, l[0], -l[4], -l[5]); } else put(g, l[0], 0, 0);
    g.restore();
  }
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  if (x1 <= x0) return null;
  x0 = Math.floor(x0 / n); y0 = Math.floor(y0 / n); x1 = Math.ceil(x1 / n); y1 = Math.ceil(y1 / n);
  const w = x1 - x0, h = y1 - y0, k = big || (w <= 56 && h <= 40) ? 1 : 2;
  const tw = big ? w : Math.max(56, Math.ceil(w / k)), th = big ? h : Math.max(40, Math.ceil(h / k));
  const o = document.createElement('canvas'); o.width = tw * n; o.height = th * n;
  const q = o.getContext('2d'); q.imageSmoothingEnabled = false;
  q.drawImage(c, x0 * n, y0 * n, w * n, h * n, Math.floor((tw - w / k) / 2) * n, Math.floor((th - h / k) / 2) * n, w * n / k, h * n / k);
  return (gearThumbs[key] = { url: o.toDataURL(), w: tw, h: th });
}
const FLOWER_URI = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" shape-rendering="crispEdges">' +
  [[1, 13, 12, 1, '#457438'], [3, 7, 1, 6, '#68a854'], [7, 5, 1, 8, '#68a854'], [11, 8, 1, 5, '#68a854'],
    [2, 4, 3, 1, '#de5446'], [1, 5, 5, 1, '#de5446'], [2, 6, 3, 1, '#de5446'], [3, 5, 1, 1, '#ffe896'],
    [6, 2, 3, 1, '#f2be48'], [5, 3, 5, 1, '#f2be48'], [6, 4, 3, 1, '#f2be48'], [7, 3, 1, 1, '#ffffff'],
    [10, 5, 3, 1, '#eee4d0'], [9, 6, 5, 1, '#eee4d0'], [10, 7, 3, 1, '#eee4d0'], [11, 6, 1, 1, '#f2be48']]
    .map((r) => '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" fill="' + r[4] + '"/>').join('') + '</svg>');
function iconHtml(kind, id) {
  if (!artUiOn) return '';
  if (kind === 'misc' && id === 'tree') {   // 12-30: the flower field (drawn here; the icon sheet only has a tree)
    const k = D.ICONS.scale;
    return '<i class="ic" style="width:' + D.ICONS.cell[0] * k + 'px;height:' + D.ICONS.cell[1] * k + 'px;background:url(&quot;' + FLOWER_URI + '&quot;) center/contain no-repeat"></i>';
  }
  const t = kind === 'card' && GEAR_THUMB_IDS.indexOf(id) >= 0 ? gearThumb(id, true) : null;
  if (t) {
    const s = Math.min(1, 52 / t.w, 44 / t.h);
    return '<i class="ic" style="width:52px;height:44px;image-rendering:pixelated;background:url(' + t.url + ') center/' + Math.round(t.w * s) + 'px ' + Math.round(t.h * s) + 'px no-repeat"></i>';
  }
  if (kind === 'card' && id === 'hordea') {
    const b = bustOf(id); if (b) return '<i class="ic" style="width:56px;height:40px">' + bustCrop(b, 40 / Math.max(b.face[2], b.face[3]), 40, 'display:block;margin:0 auto') + '</i>';
    const j = whoJson(id), p = whoPortrait(id); if (!p.ok || !j || !j.face) return '';
    const f = j.face, k = 40 / (Math.max(f[2], f[3]) * 1.3);
    return '<i class="ic" style="width:56px;height:40px"><i style="display:block;width:40px;height:40px;margin:0 auto;background:url(assets/portraits/' + id + '.png) no-repeat;background-size:' + Math.round(p.img.naturalWidth * k) + 'px auto;background-position:' +
      Math.round(20 - (f[0] + f[2] / 2) * k) + 'px ' + Math.round(20 - (f[1] + f[3] / 2) * k) + 'px"></i></i>';
  }
  const nm = D.ICONS[kind] && D.ICONS[kind][id]; if (!nm) return '';
  if (tileOf(nm)) return tileHtml(nm);
  if (nm === 'barrel') return '<i class="ic" style="width:56px;height:40px;background-image:url(' + gunBarrelIcon() + ')"></i>';
  if (!iconPos[nm]) {
    for (let sh = 0; sh < D.ICONS.sheets.length; sh++) { const ix = D.ICONS.sheets[sh].indexOf(nm); if (ix >= 0) { iconPos[nm] = { sh: sh + 1, x: (ix % 4) * D.ICONS.cell[0], y: Math.floor(ix / 4) * D.ICONS.cell[1] }; break; } }
  }
  const p = iconPos[nm]; if (!p || !BG.slots().icons['icons_' + p.sh]) return '';
  const k = D.ICONS.scale;
  return '<i class="ic" style="width:' + D.ICONS.cell[0] * k + 'px;height:' + D.ICONS.cell[1] * k + 'px;background-image:url(assets/icons/icons_' + p.sh + '.png);background-size:' + D.ICONS.cell[0] * 4 * k + 'px auto;background-position:-' + p.x * k + 'px -' + p.y * k + 'px"></i>';
}
function tileOf(name) {
  const t = D.ICONS.tiles;
  for (const sheet in t.sheets) {
    const ix = t.sheets[sheet].indexOf(name);
    if (ix >= 0) return { sheet: sheet, col: ix % t.cols, row: Math.floor(ix / t.cols), rows: Math.ceil(t.sheets[sheet].length / t.cols) };
  }
  return null;
}
function tileHtml(name) {
  const p = artUiOn && tileOf(name); if (!p || !BG.slots().icons[p.sheet]) return '';
  const cols = D.ICONS.tiles.cols, at = function (i, n) { return (n > 1 ? +(i * 100 / (n - 1)).toFixed(4) : 0) + '%'; };
  return '<i class="ic sq" style="width:40px;height:40px;background-image:url(assets/icons/' + p.sheet + '.png);background-size:' + cols * 100 + '% ' + p.rows * 100 + '%;background-position:' + at(p.col, cols) + ' ' + at(p.row, p.rows) + '"></i>';
}
function frameCss(sel, name, kk, extra, noFill, side) {
  const f = BG.slots().ui[name]; if (!f) return '';
  const sl = f.meta.slice, L = sl[0], T_ = sl[1], R = sl[2], B = sl[3];   // slice order = left, top, right, bottom (as in the art json)
  const dL = side || L, dR = side || R;
  return sel + '{border-style:solid;border-color:transparent;border-width:' + T_ * kk + 'px ' + R * kk + 'px ' + B * kk + 'px ' + L * kk + 'px;border-image-source:url(assets/ui/frame_' + name + '.png);' +
    'border-image-slice:' + T_ + ' ' + dR + ' ' + B + ' ' + dL + (noFill ? '' : ' fill') + ';border-image-width:' + T_ * kk + 'px ' + dR * kk + 'px ' + B * kk + 'px ' + dL * kk + 'px;border-image-repeat:stretch;image-rendering:pixelated;' + (extra || '') + '}\n';
}
function applyArtUi() {
  if (!BG.slots().ui.btn_normal) return;
  const U = D.BG.art.ui;
  let c = '.ic{display:inline-block;flex:none;vertical-align:middle;background-repeat:no-repeat;image-rendering:pixelated}\n.icrow{display:flex;align-items:center;gap:8px}\n';
  c += frameCss('.artui #ui button', 'btn_normal', 1, 'background:none;padding:' + U.btnPad + ';', false, D.FEEL.rivetSide);
  c += '.artui #ui button:active:not(:disabled){border-image-source:url(assets/ui/frame_btn_pressed.png)}\n';
  c += '.artui #ui button:disabled{border-image-source:url(assets/ui/frame_btn_disabled.png);opacity:1}\n';
  c += '.artui #ui button:hover:not(:disabled){background:none;filter:brightness(1.12)}\n.artui #ui button.main{background:none;filter:' + U.mainFilter + '}\n.artui #ui button.warn{background:none;filter:' + U.warnFilter + '}\n.artui #ui button.sel{background:none;filter:brightness(1.35)}\n';
  c += frameCss('.artui .panel', 'plank', 2, 'background:' + U.panelBg + ';box-shadow:none;padding:' + U.panelPad + ';', true);
  c += frameCss('.artui .card', 'ticket', 1, 'background:' + U.cardBg + ';padding:' + U.cardPad + ';', true);
  c += frameCss('.artui .kit', 'ticket', 1, 'background:' + U.cardBg + ';padding:' + U.cardPad + ';', true);
  c += frameCss('.artui .slotbox', 'plank', 1, 'background:rgba(40,30,26,0.9);padding:4px 10px;', true, D.FEEL.rivetSide);
  c += frameCss('.artui .chip', 'tag', 1, 'background:none;padding:1px 4px;color:#2e1713;');   // v0.7.7.5: dark ink on the tan tag (was pale grey on tan)
  c += '.artui .chip.t1,.artui .chip.t2{color:#2e1713;filter:brightness(1.12)}\n.artui .chip.t2{filter:brightness(1.25)}\n.artui .card .rar::before{content:"";display:inline-block;width:10px;height:10px;margin-right:6px;background:currentColor}\n';
  const st = document.createElement('style'); st.id = 'artui'; st.textContent = c; document.head.appendChild(st);
  document.body.classList.add('artui'); artUiOn = true;
}
function nine(name, x, y, w, h, kk, side) {
  const f = BG.slots().ui[name]; if (!f) return false;
  const im = f.img, sl = f.meta.slice, sL = side || sl[0], sT = sl[1], sR = side || sl[2], sB = sl[3];
  const L = sL * kk, T_ = sT * kk, R = sR * kk, B = sB * kk, iw = im.width, ih = im.height;
  ctx.imageSmoothingEnabled = false;
  const xs = [0, L, w - R, w], ys = [0, T_, h - B, h], us = [0, sL, iw - sR, iw], vs = [0, sT, ih - sB, ih];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const dw = xs[i + 1] - xs[i], dh = ys[j + 1] - ys[j], sw = us[i + 1] - us[i], sh = vs[j + 1] - vs[j];
    if (dw > 0 && dh > 0 && sw > 0 && sh > 0) ctx.drawImage(im, us[i], vs[j], sw, sh, x + xs[i], y + ys[j], dw, dh);
  }
  return true;
}
function artBar(frame, fill, x, y, w, h, ratio, tint) {
  const fr = BG.slots().ui[frame], fi = BG.slots().ui[fill]; if (!fr || !fi || !nine(frame, x, y, w, h, 1)) return false;
  const sl = fr.meta.slice, ix = x + sl[0], iy = y + sl[1], iw = w - sl[0] - sl[2], ih = h - sl[1] - sl[3];
  if (ratio > 0 && iw > 0 && ih > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw * clamp(ratio, 0, 1), ih); ctx.clip();
    ctx.imageSmoothingEnabled = false; ctx.drawImage(fi.img, ix, iy, iw, ih);
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(ix, iy, iw, ih); }
    ctx.restore();
  }
  return true;
}
function btn(actName, label, cls, arg, disabled) {
  return '<button data-act="' + actName + '"' + (arg !== undefined ? ' data-arg="' + esc(arg) + '"' : '') +
    (cls ? ' class="' + cls + '"' : '') + (disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
}
function howMany(n) { return n <= 5 ? n + T('settle.count') : T(n < 30 ? 'settle.few' : n < 80 ? 'settle.many' : 'settle.horde'); }
function pct(x) { return Math.round(x * 100); }
function mmss(sec) { const s = Math.max(0, Math.round(sec || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function kv(label, val, cls) { return '<span>' + esc(label) + ' <b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(val) + '</b></span>'; }
function charmNames(list) { return list && list.length ? list.map(function (c) { return Tk('charm', c); }).join(', ') : T('shop.none'); }

let uiSig = '';
function rollNumbers() {   // v0.7.5 (5-4): the settlement numbers count up in 0.6 s and the last step bumps
  const els = ui.querySelectorAll('.panel .total .money, .panel .line .plus');
  const items = [];
  els.forEach(function (el) { const m = /\d+/.exec(el.textContent); if (m) items.push({ el: el, pre: el.textContent.slice(0, m.index), post: el.textContent.slice(m.index + m[0].length), to: +m[0] }); });
  if (!items.length) return;
  const t0 = performance.now(), dur = 600;
  (function step(now) {
    const k = clamp((now - t0) / dur, 0, 1), e = 1 - (1 - k) * (1 - k);
    items.forEach(function (it) {
      if (!it.el.isConnected) return;
      it.el.textContent = it.pre + Math.round(it.to * e) + it.post;
      it.el.style.transform = k >= 1 && (now - t0) < dur + 120 ? 'scale(1.12)' : '';
      it.el.style.display = 'inline-block';
    });
    if (k < 1 || now - t0 < dur + 120) requestAnimationFrame(step);
    else items.forEach(function (it) { it.el.style.transform = ''; });
  })(t0);
}
const TURN_MS = { full: 320, still: 120 };
let leaving = null;   // { el, at, ms } while the screen before is fading out
function lastFrame() {
  const c = document.createElement('canvas'), g = c.getContext && c.getContext('2d');
  if (!g || !cv.width) return null;
  c.width = cv.width; c.height = cv.height; c.className = 'shot';
  try { g.drawImage(cv, 0, 0); g.drawImage(cvTop, 0, 0, c.width, c.height); } catch (e) { return null; }
  return c;
}
function renderUI() {
  cv.classList.toggle('aim', scene === 'battle' && !overlay && !loseT);
  let h = '';
  if (scene === 'title') h = viewTitle();
  else if (scene === 'battle') {
    if (overlay === 'pause') h = viewPause();
    else if (overlay === 'lose') h = viewLose();
  }
  else if (scene === 'settle') h = viewSettle();
  else if (scene === 'shop') h = viewShop() + (overlay === 'replace' ? viewReplace() : '');
  else if (scene === 'charm') h = viewCharm();
  else if (scene === 'night') h = viewNightBar() + (overlay === 'fac' ? viewFac() : overlay === 'guest' ? viewGuest() : '');
  else if (scene === 'eve') h = viewEveBar() + (overlay === 'build' ? viewBuild() : overlay === 'rooms' ? viewRooms() : overlay === 'newAsk' ? viewNewAsk() : overlay === 'log' ? viewLog() : overlay === 'skills' ? viewSkills() : overlay === 'goods' ? viewGoods() : '');
  else if (scene === 'final') h = viewFinal();
  else if (scene === 'plant') h = viewPlant();
  if (overlay === 'pause' && scene !== 'battle') h += viewPause();
  if (overlay === 'ending') h = viewEnding();   // 12-26: the ending page stands alone; the depot bar waits behind it
  if (overlay === 'start') h += viewStart();
  if (overlay === 'wipe1' || overlay === 'wipe2') h += viewWipe();
  if (overlay === 'settings') h += viewSettings();
  if (overlay === 'route' && routeView) h = viewRoute();   // the map covers the whole screen: nothing behind it stays clickable
  const continuous = scene === 'plant' || scene === 'final' && uiSig.indexOf('plant|') === 0;
  if (continuous && leaving) { leaving.el.remove(); leaving = null; }
  const sig = scene + '|' + (overlay || '') + '|' + facPanel, fresh = !continuous && sig !== uiSig && h !== '';
  const resized = PHONE && !!fightWide(window.devicePixelRatio || 1) !== fill.wide;
  const turn = !!uiSig && (uiSig.split('|')[0] !== scene || resized) && uiSig.indexOf('loading|') !== 0;   // another place, not just another window
  let ghost = null;
  if (!continuous && sig !== uiSig && uiSig && (turn || ui.querySelector('.panel'))) {   // what is leaving fades out as a ghost copy
    ghost = document.createElement('div'); ghost.className = turn ? 'ghost turn' : 'ghost'; ghost.innerHTML = ui.innerHTML;
    ghost.querySelectorAll('.ghost').forEach(function (e) { e.remove(); });
    ghost.querySelectorAll('[id]').forEach(function (e) { e.removeAttribute('id'); });
    if (turn) {
      ghost.setAttribute('inert', '');   // the buttons keep their look while they fade, and cannot be reached
      const shot = lastFrame();
      if (shot) ghost.insertBefore(shot, ghost.firstChild);
    } else ghost.querySelectorAll('button').forEach(function (e) { e.disabled = true; });
  }
  uiSig = sig;
  ui.innerHTML = h;
  ui.classList.toggle('pop', fresh);
  let was = null;   // where the picture stood, if this change moves it
  if (PHONE && (resized || phoneFight() !== fill.on)) { was = stage.getBoundingClientRect(); fit(); }
  if (ghost && turn) {
    if (was) keepPlace(ghost, was);
    leaving = { el: ghost, at: performance.now(), ms: settings.shake === 'off' ? TURN_MS.still : TURN_MS.full };
    ghost.style.animationDuration = leaving.ms + 'ms';
    ui.appendChild(ghost);
    const mine = leaving, gone = function () { mine.el.remove(); if (leaving === mine) leaving = null; };
    ghost.addEventListener('animationend', function (e) { if (e.target === mine.el) gone(); });
    setTimeout(gone, leaving.ms + 1000);
  } else {
    if (leaving) {   // the same place was drawn again while it was still fading: put the old frame back where it was
      leaving.el.style.animationDelay = -(performance.now() - leaving.at) + 'ms';
      ui.appendChild(leaving.el);
    }
    if (ghost) { ui.appendChild(ghost); setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 200); }
  }
  if (fresh && scene === 'settle') rollNumbers();
  fitShopPics();
  padSync();
}
function keepPlace(el, was) {
  const now = stage.getBoundingClientRect(), s = now.width / W;
  el.style.transformOrigin = '0 0';
  el.style.transform = 'translate(' + (was.left - now.left) / s + 'px,' + (was.top - now.top) / s + 'px) scale(' + was.width / now.width + ')';
}
function fitShopPics() {
  ui.querySelectorAll('.tk .pic > .ic[style], .v5p .v5-gear .pic > .ic[style], .v5p .v5-new .pic > .ic[style]').forEach(function (i) {
    const p = i.parentNode, phone = PHONE && !!p.closest('.shop4.phone');
    const tilt = phone && !i.classList.contains('gunpic') ? Math.abs(parseFloat(getComputedStyle(i).rotate) || 0) * Math.PI / 180 : 0;
    const tall = i.offsetWidth * Math.sin(tilt) + i.offsetHeight * Math.cos(tilt);
    if (p.closest('#replaceWin')) {   // the swap window's gear fills its box (the big art is dense enough for eighth steps, down as well as up)
      i.style.transform = 'scale(' + Math.max(0.5, Math.min(2.5, Math.floor(Math.min((p.clientWidth - 2) / i.offsetWidth, (p.clientHeight - 6) / tall) * 8) / 8)) + ')';
      return;
    }
    const fit = Math.min((p.clientWidth - (phone ? 12 : 40)) / i.offsetWidth, (p.clientHeight - (phone ? 4 : 24)) / tall);
    const k = phone ? Math.max(1, Math.min(4, Math.floor(fit * 2) / 2))
      : fit >= 1.5 && fit < 2 ? 1.5 : Math.max(1, Math.min(4, Math.floor(fit)));
    i.style.transform = 'scale(' + k + ')';
  });
}

function titleNameHTML(name) {
  return esc(name).replace(/\uBD04$/, '<span class="bom">\uBD04</span><span class="sprout"></span>');
}

function viewTitle() {   // 12-26: the name stands in the sky, the start button is a train ticket
  const saved = C.loadRun(store());
  titleBg = C.titleZone(village, saved && saved.state);
  return '<div class="ov title-ov t4' + (TITA.ui ? ' art' : '') + '">' +
    '<div class="t4-plate"><i></i><span>' + esc(T('title.plate')) + '</span><i></i></div>' +
    '<div class="t4-name">' + titleNameHTML(T('title.name')) + '</div>' +
    '<button class="main t4-go" data-act="enter"><span class="go">' + esc(T('title.enter')) + ' \u25b8</span>' +
    '<span class="stub"><b>' + esc(T('title.village')) + '</b><i>\u25bc</i><b>' + esc(T('title.to')) + '</b></span></button>' +
    '<div class="t4-set"><button data-act="settings">' + GEAR_ICO + '<span>' + esc(T('pause.settings')) + '</span></button></div>' +
    '<div class="msg ok">' + esc(titleMsg) + '</div>' +
    '<div class="title-ver tiny">' + esc(D.VERSION) + '</div>' +
    '</div>';
}
function viewWipe() {
  const first = overlay === 'wipe1';
  return winHtml('ask', esc(T('title.wipe')),
    '<div class="m4-note">' + esc(first ? T('title.wipeConfirm1') : T('title.wipeConfirm2')) + '</div>' +
    '<div class="m4-two">' + btn(first ? 'wipe2' : 'wipeYes', T('title.wipe'), 'warn') + btn('wipeCancel', T('title.wipeCancel'), 'main') + '</div>');
}

function boxPickerHtml() {
  const td = C.treeDaysOf(village), mx = C.maxBoxes(td), farm = (village.fac.farm || 0) >= 1 ? D.FACILITIES.farm.startMoney : 0;
  const note = startOpts.boxes > 1 ? '<em>' + esc(startOpts.boxes === 2 ? T('eve.diffNote2') : T('eve.diffNote3')) + '</em>' : '';   // what the picked difficulty does beyond the figures below
  let h = '<div class="p5-cap"><span' + tipAttr(T('eve.boxHint')) + '>' + esc(T('eve.diff')) + note + '</span>' +
    (farm ? '<span' + tipAttr(T('loadout.startMoney') + ' ' + farm) + '>' + esc(T('loadout.startMoney.short')) + ' <b>' + farm + '</b></span>' : '') + '</div><div class="p5-row">';
  for (let n = 1; n <= D.BOX.max; n++) {
    const name = esc(T('eve.diff' + n));
    if (n <= mx) h += '<button class="p5-lv' + (startOpts.boxes === n ? ' sel' : '') + '" data-act="pickBoxes" data-arg="' + n + '">' + name + '</button>';
    else h += '<button class="p5-lv shut" disabled>' + name + '<small>' + hubGlyph('lock', 12) + esc(T(PHONE ? 'eve.diffShutShort' : 'eve.diffShut').replace('{n}', D.TREE_UNLOCK.box[n])) + '</small></button>';
  }
  const m = C.boxMul(startOpts.boxes);
  const cell = function (key, val, up) { return '<div>' + esc(T(key)) + '<b' + (up ? ' class="up"' : '') + '>' + esc(val) + '</b></div>'; };
  h += '</div><div class="p5-stat"' + tipAttr(T('eve.boxHint')) + '>' + cell('eve.statHp', '\u00d7' + m.hp, m.hp > 1) + cell('eve.statCount', '\u00d7' + m.count, m.count > 1) +
    cell('eve.statToken', '\u00d7' + m.token) + cell('eve.statTree', T('eve.statPlaces').replace('{n}', D.TREE.perBox * startOpts.boxes)) + '</div>';
  return h;
}
function faceThumb(who, size, crop) {   // the face box of a portrait as a square picture (departure cards); crop {k, down}: fixed zoom, centre moved down
  const b = bustOf(who);   // a bust cell has twice the face dots of a portrait, so a fixed card zoom is halved
  if (b) return bustCrop(b, crop ? crop.k / 2 : size / Math.max(b.face[2], b.face[3]), size, '', 'face', crop ? crop.down : 0);
  const p = whoPortrait(who), j = whoJson(who), src = 'assets/portraits/' + who + '.png';
  if (!p.ok || !j || !j.face) return '<div class="face"><img src="' + src + '" alt="" style="width:100%;height:100%;object-fit:cover;object-position:top"></div>';
  const f = j.face, k = crop ? crop.k : size / Math.max(f[2], f[3]), cy = f[1] + f[3] / 2 + (crop ? crop.down * Math.max(f[2], f[3]) : 0);
  return '<div class="face" style="background-image:url(' + src + ');background-size:' + Math.round(p.img.naturalWidth * k) + 'px auto;background-position:' +
    Math.round(-(f[0] + f[2] / 2) * k + size / 2) + 'px ' + Math.min(crop ? 0 : Infinity, Math.round(-cy * k + size / 2)) + 'px"></div>';
}
function cardDesc(c, lv, text) {   // text: another wording of the same card (the shop's short line)
  const desc = text || c.desc;
  if (!desc || desc.indexOf('{') < 0) return desc;
  const s = C.equipEffect(c, lv), num = function (v) { return String(Math.round(v * 10) / 10); };
  return desc.replace(/\{(\w+)\}/g, function (all, k) {
    const v = k === 'interval' ? s.interval : s.eff[k];
    return v === undefined || v === null ? all : num(k === 'mark' ? v * 100 : v);
  });
}
function pairLineHtml(cardId, state, brief) {   // brief: a shop ticket names the partner, the effect is under the mouse
  const type = D.PAIRS[cardId];
  if (!type) return '';
  const on = !!state && C.pairOn(state, cardId);
  const full = T('pair.line').replace('{who}', D.COMPANIONS[type].name).replace('{what}', D.PAIR_TEXT[cardId]);
  return '<div class="taglines"><span class="tagline' + (on ? ' pairon' : '') + '"' + (brief ? tipAttr(full) : '') + '>' +
    esc(brief ? T('pair.short').replace('{who}', D.COMPANIONS[type].name) : full) + '</span></div>';
}
let lockedSeen = null;   // v0.9c: the locked person last clicked (the prep window says where to open them)
function heroSkillsHtml(id) {
  let h = '';
  for (let n = 1; n <= 2; n++) {
    const s = KIT.skillOf(id, n);
    if (!s) continue;
    const shut = n === 2 && !(village.skillLv && village.skillLv[id] >= 1);
    h += '<span class="p5-sk' + (shut ? ' shut' : '') + '"' + tipAttr(shut ? s.desc + '\n' + T('skill.shut') : s.desc) + '>' +
      tileHtml(s.icon) + (shut ? hubGlyph('lock', 14) : '') + esc(s.name) + '</span>';
  }
  return h;
}
function heroPairLine(who) {   // the gear in this window is the person's own: say what they do better, not 'a pair with (themselves)'
  const what = D.PAIR_TEXT[who.card];
  return what ? '<div class="taglines"><span class="tagline pairon">' + esc(what) + '</span></div>' : '';
}
function prepGearHtml(cardId) {
  const t = artUiOn && GEAR_THUMB_IDS.indexOf(cardId) >= 0 ? gearThumb(cardId, true) : null;
  if (!t) return '<div class="gearpic">' + iconHtml('card', cardId) + '</div>';
  let k = 2;
  while (t.w * k > 84 || t.h * k > 36) k /= 2;   // the chip on the departure screen
  return '<div class="gearpic"><i style="width:' + Math.round(t.w * k) + 'px;height:' + Math.round(t.h * k) + 'px;background-image:url(' + t.url + ')"></i></div>';
}
const STAND_ART = { hordea: [486, 704, 26, 176], puncta: [458, 704, 32, 212], ignea: [444, 678, 0, 180], natans: [480, 714, 76, 160], aparine: [476, 708, 0, 190] };
function standStyle(id) {
  const a = STAND_ART[id];
  return '--stand-w:' + a[0] + 'px;--stand-h:' + a[1] + 'px;--head-top:' + a[2] + 'px;--head-scale:' + (100 / a[3]);
}
function prepPayHtml(id, open) {
  if (!open) return '<div class="p5-btn p5-lock"' + tipAttr(T('start.heroLocked').replace('{n}', C.heroPrice(village))) + '><span>' + hubGlyph('lock', 16) + esc(T('eve.hireAt')) +
    '</span><span>' + TICKET_ICO + '<b>' + C.heroPrice(village) + '</b></span></div>';
  if (startOpts.hero === id) return '<div class="p5-btn p5-me">' + hubGlyph('check', 18) + esc(T('eve.iGo')) + '</div>';
  if ((village.fac.fire || 0) < 2) return '';
  const comp = D.HEROES[id].comp;
  if (startOpts.comp === comp) return '<button class="p5-btn p5-with" data-act="startComp" data-arg="">' + hubGlyph('check', 20) + esc(T('eve.compOn')) + '</button>';
  return '<button class="p5-btn p5-ask" data-act="startComp" data-arg="' + comp + '">' + esc(T('eve.compGo')) + '</button>';
}
function viewStart() {
  const f = village.fac;
  let h = '<div class="ov solid uik" id="prepWin"><div class="prep5"><div class="p5-heroes">';
  for (const id of D.HERO_ORDER) {
    const who = D.HEROES[id];
    const sel = startOpts.hero === id;
    const open = C.heroPickable(village, id);
    const gear = C.cardById(who.card);
    h += '<div class="p5-hero' + (sel ? ' sel' : '') + (open ? '' : ' locked') + '" data-act="' + (open ? 'pickLoadout' : 'lockedHero') + '" data-arg="' + id + '">' +
      '<i class="p5-bg"></i><div class="p5-stand" style="' + standStyle(id) + '"><img src="assets/stand/' + id + '.png" alt=""></div>' +
      '<div class="p5-name">' + esc(who.name) + '</div>' +
      '<div class="p5-gun"' + tipAttr(D.GUNS[who.gun].desc || '') + '>' + esc(D.GUNS[who.gun].name) + '</div>' +
      '<div class="p5-gear"' + tipAttr(gear ? cardDesc(gear, 1) : '') + '>' + prepGearHtml(who.card) + '<span>' + esc(Tk('card', who.card)) + '</span></div>' +
      '<div class="p5-pay">' + prepPayHtml(id, open) + '</div></div>';
  }
  h += '</div><h2' + tipAttr(T('loadout.title') + '\n' + T('loadout.sub')) + '><span>' + esc(T('loadout.title.short')) + '</span></h2>';
  h += '<div class="p5-foot"><div class="p5-boxes">' + boxPickerHtml() + '</div>';
  const seenId = lockedSeen || startOpts.hero, seen = D.HEROES[seenId];
  h += '<div class="p5-info"><div class="p5-desc"><b>' + esc(seen.name) + '</b>' + heroSkillsHtml(seenId) + '</div>' +
    (lockedSeen ? '<div class="msg">' + esc(T('start.heroLockedHint').replace('{name}', seen.name).replace('{n}', C.heroPrice(village))) + '</div>'
      : heroPairLine(seen));
  if ((f.fire || 0) >= 2) {   // one companion at most: who it is, in words
    const mate = startOpts.comp ? T('eve.compWith').replace('{name}', D.COMPANIONS[startOpts.comp].name) : T('eve.noComp');
    h += '<div class="p5-mate"><b>' + esc(mate) + '</b><small>' + esc(T('eve.oneComp')) + '</small></div>';
  }
  h += '</div>' + btn('startCancel', T('ui.back'), 'p5-back') + btn('startGo', T('start.go'), 'p5-go') + '</div>';
  return h + '</div></div>';
}

function keyRowsHtml(line) {
  return '<div class="keys">' + String(line).split(' · ').map(function (part) {
    const m = /^(A\/D|마우스|R|E|Esc)\s+(.*)$/.exec(part);
    const caps = m ? m[1].split('/').map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join('') : '';
    return '<div class="keyrow"><span class="keycol">' + caps + '</span><span class="small">' + esc(m ? m[2] : part) + '</span></div>';
  }).join('') + '</div>';
}

const PAUSE_SCENES = ['settle', 'shop', 'charm', 'night', 'eve'];
function canPause() {
  if (overlay !== null && overlay !== 'pause') return false;   // another window is open: Esc closes that one first
  return scene === 'battle' ? !!battle && !battle.result : PAUSE_SCENES.indexOf(scene) >= 0;
}
const GEAR_ICO = '<svg class="gear-ico" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 0h3v1H4zM1 1h2v1H1zM4 1h3v1H4zM8 1h2v1H8zM1 2h9v1H1zM2 3h3v1H2zM6 3h3v1H6zM0 4h4v1H0zM7 4h4v1H7zM0 5h3v1H0zM8 5h3v1H8zM0 6h4v1H0zM7 6h4v1H7zM2 7h3v1H2zM6 7h3v1H6zM1 8h9v1H1zM1 9h2v1H1zM4 9h3v1H4zM8 9h2v1H8zM4 10h3v1H4z"/></svg>';
const TICKET_ICO = '<img class="tk-ico" src="assets/icons/ticket_small.png" alt="">';   // 01-01: the chosen ticket picture, two dots per screen point
const TICKET_ICO_BIG = '<img class="tk-ico" src="assets/icons/ticket.png" alt="">';
function winHtml(cls, title, body, right, tip) {
  return '<div class="ov uik m4ov"><div class="panel m4 ' + cls + '"><div class="m4-head"><h2' + (tip ? tipAttr(tip) : '') + '>' + title + '</h2>' + (right || '') + '</div>' +
    '<div class="m4-body">' + body + '</div></div></div>';
}
function tokenChip() { return '<div class="m4-chip"' + tipAttr(T('eve.shells')) + '>' + TICKET_ICO + '<b>' + (village.shells || 0) + '</b></div>'; }   // the picture says it; the name is on the tip
function viewPause() {
  const fight = scene === 'battle', walk = scene === 'night' || scene === 'eve';
  const keysLine = fight ? T(PHONE ? 'pause.controlsTouch' : 'pause.controls') : walk ? T(PHONE ? 'pause.streetControlsTouch' : 'pause.streetControls') : '';
  const out = scene === 'eve' ? btn('title', T('title.back'), '') : btn('toDepot', T('title.toEve'), fight ? 'warn' : '');
  return winHtml('pausew', esc(T('pause.title')),
    (keysLine ? keyRowsHtml(keysLine) : '') +
    '<button class="main m4-go" data-act="resume">' + esc(T('pause.resume').replace(/\s*\(Esc\)$/, '')) + '<kbd>Esc</kbd></button>' +
    '<div class="m4-two">' + btn('settings', T('pause.settings'), '') + out + '</div>');
}
function viewSettings() {
  const vol = settings.volume, full = !!document.fullscreenElement;
  const row = function (label, inner) { return '<div class="setrow"><div class="lab">' + esc(label) + '</div><div class="row">' + inner + '</div></div>'; };
  const volume = function (act, v) {
    let cells = '';
    for (let i = 1; i <= D.SETTINGS.volumeMax; i++) cells += '<i class="' + (i <= v ? 'on' : '') + '"></i>';
    return btn(act, '−', '', 'down', v <= 0) + '<span class="val" aria-label="' + esc(v ? String(v) : T('set.volumeOff')) + '">' + cells +
      (v ? '' : '<em>' + esc(T('set.volumeOff')) + '</em>') + '</span>' + btn(act, '+', '', 'up', v >= D.SETTINGS.volumeMax);
  };
  const seg = function (inner) { return '<span class="m4-seg">' + inner + '</span>'; };
  let shake = '';
  for (const m of D.SETTINGS.shakeModes) shake += btn('setShake', Tk('set.shake', m), settings.shake === m ? 'sel' : '', m);
  return winHtml('settings', esc(T('set.title')),
    row(T('set.volume'), volume('setVolume', vol)) +
    row(T('set.music'), volume('setMusic', settings.music)) +
    row(T('set.shake'), seg(shake)) +
    row(T('set.fullscreen'), seg(btn('setFull', T('set.on'), full ? 'sel' : '', 'on') + btn('setFull', T('set.no'), full ? '' : 'sel', 'off'))) +
    row(T('set.guide'), settings.guideReplay ? '<span class="small">' + esc(T('set.guideOn')) + '</span>' : btn('guideAgain', T('set.guideAgain'), '')) +
    '<div class="m4-foot">' + (scene === 'title' ? '<div class="setwipe">' + btn('wipe', T('title.wipe'), 'warn') + '</div>' : '<span></span>') +
    '<button class="main m4-close" data-act="settingsClose">' + esc(T('ui.close')) + '<kbd>Esc</kbd></button></div>');
}

function viewLose() {   // 12-26: the train stopped in the rain; the line to the far end breaks where it stopped
  const top = battle && B.topHurt(battle);
  const who = top && (D.ENEMIES[top.type] || D.BOSSES[top.type]);
  const tip = top && D.ENEMIES[top.type] ? C.loseTip(run, top.type) : null;
  const tipCard = tip ? C.cardById(tip) : null;
  const tipHtml = tipCard ? '<b class="losetip"' + tipAttr(T('lose.next').replace('{name}', tipCard.name).replace('{why}', Tk('lose.why', top.type))) + '>' +
    esc(T('lose.next.short').replace('{name}', tipCard.name)) + '</b>' : '';
  const n = D.DAYS_TOTAL, x0 = 340, x1 = 940, xs = Math.round(x1 - (x1 - x0) * Math.min(run.day, n) / n);   // 1-01 (83): 푸른골 left, 금고역 right
  return'<div class="ov uik lose4">' +
    '<i class="l4-glow"></i><canvas class="l4-fx" width="1280" height="720"></canvas><i class="l4-debris"></i>' +
    '<div class="l4-top"></div><div class="l4-bottom"></div>' +
    '<h1>' + esc(T('lose.title')) + '</h1>' +
    '<div class="l4-route">' +
    '<i class="done" style="left:' + (xs + 18) + 'px;width:' + Math.max(0, x1 - xs - 18) + 'px"></i>' +
    '<i class="rest" style="left:' + x0 + 'px;width:' + Math.max(0, xs - 22 - x0) + 'px"></i>' +
    '<i class="from" style="left:' + (x1 - 8) + 'px"></i><i class="to" style="left:' + (x0 - 8) + 'px"></i>' +
    '<i class="cross" style="left:' + (xs - 24) + 'px"></i>' +
    '<b class="day" style="left:' + (xs - 100) + 'px">' + run.day + esc(T('hud.day')) + '</b>' +
    '<span class="a" style="left:' + (x1 - 60) + 'px">' + esc(T('title.village')) + '</span>' +
    '<span class="b" style="left:' + (x0 - 110) + 'px">' + esc(T('lose.far').replace('{n}', n)) + '</span>' +
    '</div>' +
    '<div class="l4-why">' + (who ? '<span class="losecause">' + esc(T('lose.cause')) + ': ' + esc(who.name) + ' (' + top.pct + '%)</span>' : '') + tipHtml + '</div>' +
    '<div class="l4-go">' + btn('toFinal', T('lose.toFinal') + ' \u25b8', 'main') + '</div>' +
    '</div>';
}

function settleLineHtml(l) {
  if (!l.amount && !((l.key === 'settle.repair' || l.key === 'settle.patchKit') && l.healed)) return '';   // v0.9c: a line worth nothing is not shown
  let label = T(l.key), short = D.TEXT[l.key + '.short'] || T(l.key), note = '';
  if (l.key === 'settle.kills') { const nm = D.ENEMIES[l.type] ? D.ENEMIES[l.type].name : l.type; label += ' — ' + nm + ' ×' + l.count; short = nm + ' ×' + l.count; }
  if ((l.key === 'settle.eliteKills' || l.key === 'settle.swarmKills' || l.key === 'settle.fellAway' || l.key === 'settle.folk') && l.count) { label += ' ×' + l.count; short += ' ×' + l.count; }   // not the sack: its count is every kill and reads as that many sacks
  if (l.key === 'settle.killShare') { label += ' — ' + l.count + T('settle.count') + ' (' + l.pct + '%)'; short += ' ' + l.count + T('settle.count'); }
  if (l.key === 'settle.bossKill' && l.boss) label += ' — ' + Tk('boss', l.boss);
  if (l.key === 'settle.zone' && l.zone) label += ' — ' + Tk('zone', l.zone);
  if (l.key === 'settle.repair') {
    label += '\n' + T('settle.repairNote') + ' ' + l.missing + ' · ' + T('settle.repairDone') + ' ' + l.healed;
    if (l.short) { label += '\n' + T('settle.repairShort'); note = T('settle.repairShort.short'); }
  }
  const mend = l.key === 'settle.patchKit';   // 고철이 아니라 고쳐진 내구도를 적는다
  if (mend) label += ' — ' + T('settle.wall') + ' +' + l.healed;
  const muted = l.key === 'settle.fellAway';
  const cls = muted || mend ? '' : l.amount >= 0 ? 'plus' : 'minus';
  const amt = mend ? '+' + l.healed : (l.amount >= 0 ? '+' : '−') + Math.abs(l.amount);
  return '<div class="line"' + (muted ? ' style="opacity:0.5"' : '') + tipAttr(label === short ? '' : label) + '><span>' + lineIcon(SETTLE_ICON[l.key]) + esc(short) + (note ? '<span class="note">' + esc(note) + '</span>' : '') + '</span>' +
    '<span class="amtw">' + (cls ? iconHtml('misc', 'scrap') : '') + '<span class="' + cls + '">' + esc(amt) + '</span></span></div>';
}

const foeThumbs = {};
function foeThumb(type) {
  if (foeThumbs[type]) return foeThumbs[type];
  const sh = artOf(D.ART.enemySheet[type]);
  if (!sh || !sh.img) return null;
  const c = document.createElement('canvas'); c.width = sh.cw; c.height = sh.ch;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(sh.img, 0, 0, sh.cw, sh.ch, 0, 0, sh.cw, sh.ch);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  if (x1 <= x0) return null;
  const w = x1 - x0, h = y1 - y0;
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
  let k = w <= 60 && h <= 36 ? 2 : 1;
  while (w * k > 120 || h * k > 72) k /= 2;
  return (foeThumbs[type] = { url: o.toDataURL(), w: Math.round(w * k), h: Math.round(h * k) });
}
const FOE_SEATS = 7;
function foePic(t, maxW, maxH) {
  const p = foeThumb(t);
  if (!p) return '';
  const k = Math.min(1, maxW / p.w, maxH / p.h);
  return '<i style="width:' + Math.round(p.w * k) + 'px;height:' + Math.round(p.h * k) + 'px;background-image:url(' + p.url + ')' + (k < 1 ? ';image-rendering:auto' : '') + '"></i>';   // made smaller: smooth, or every second dot is lost
}
function foeCount(n) { return '<span class="n' + (n >= 80 ? ' horde' : n >= 30 ? ' many' : '') + '">' + esc(howMany(n)) + '</span>'; }
function nextDayPreviewHtml() {
  const prev = C.previewDay(run, run.day + 1);
  let types = D.ENEMY_ORDER.filter(function (t) { return prev[t]; });
  let rest = [];
  if (types.length > FOE_SEATS) {
    const today = C.previewDay(run, run.day);
    const weight = function (t) { return (today[t] ? 0 : 2) + (D.ENEMIES[t].role === 'tough' ? 1 : 0); };
    const shown = types.slice().sort(function (a, b) { return weight(b) - weight(a) || D.ENEMIES[b].cost - D.ENEMIES[a].cost || prev[b] - prev[a]; }).slice(0, FOE_SEATS - 1);
    rest = types.filter(function (t) { return shown.indexOf(t) < 0; });
    types = types.filter(function (t) { return shown.indexOf(t) >= 0; });
  }
  let h = '';
  for (const t of types) h += '<div class="foe"><div class="pic">' + foePic(t, 108, 72) + '</div><span>' + esc(D.ENEMIES[t].name) + '</span>' + foeCount(prev[t]) + '</div>';
  if (rest.length) {
    let pics = '';
    for (const t of rest.slice(0, 4)) pics += foePic(t, 52, 34);
    h += '<div class="foe rest"><div class="pic">' + pics + '</div><span>' + esc(T('settle.others') + ' ' + rest.length + T('settle.kinds')) + '</span>' +
      foeCount(rest.reduce(function (s, t) { return s + prev[t]; }, 0)) + '</div>';
  }
  return '<div class="next"><div class="cap">' + esc(T('settle.next.short')) + '</div><div class="foes">' + h + '</div></div>';
}

const SETTLE_ICON = { 'settle.win': 'distance', 'settle.killShare': 'kills', 'settle.swarmKills': 'kills', 'settle.kills': 'kills', 'settle.eliteKills': 'kills', 'settle.bossKill': 'kills',
  'settle.eliteDay': 'kills', 'settle.bossDay': 'kills',   // 12-24 run check (12)
  'settle.fellAway': 'kills', 'settle.pearlKill': 'scrap', 'settle.noDamage': 'durability', 'settle.zone': 'distance', 'settle.treeRoad': 'tree', 'settle.folk': 'scrap', 'settle.patchKit': 'durability', 'settle.repair': 'durability' };
function lineIcon(name) { return '<span class="lico">' + (name ? iconHtml('misc', name) : '') + '</span>'; }

const SETTLE_RANK = { 'settle.win': 0, 'settle.killShare': 0.5, 'settle.swarmKills': 1, 'settle.kills': 2, 'settle.eliteKills': 3, 'settle.bossKill': 4, 'settle.fellAway': 5,
  'settle.eliteDay': 6, 'settle.bossDay': 7, 'settle.pearlKill': 8, 'settle.noDamage': 9, 'settle.zone': 10, 'settle.treeRoad': 10.5, 'settle.folk': 10.7, 'settle.patchKit': 10.9, 'settle.repair': 11 };
function slotBandHtml(s) {
  let seats = '';
  for (let i = 0; i < s.slotCount; i++) {
    const e = run.equip[i];
    if (e) { const c = C.cardById(e.id); seats += '<i class="st">' + (iconHtml('card', e.id) || esc((c ? c.name : e.id).slice(0, 2))) + '</i>'; }
    else if (i === s.slotCount - 1) seats += '<i class="st new"><b>' + esc(T('equip.newSeat')) + '</b></i>';
    else seats += '<i class="st empty"></i>';
  }
  return '<div class="v5-slots" id="slotGainBand"><div class="say"><b>' + esc(T('settle.slot.short')) + ' +1</b><span>' + (s.slotCount - 1) + ' → ' + s.slotCount + '</span></div><div class="sts">' + seats + '</div></div>';
}
function newSeat(i) { return i >= D.EQUIP.slotStart; }
function v5Head(title, sub, chip, tip) {
  return '<div class="v5-band"></div><h1 class="v5-title"' + tipAttr(tip || '') + '>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</h1>' +
    (chip ? '<div class="v5-chip">' + chip + '</div>' : '');
}
function signed(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
function gainOf(s) { return s.lines.reduce(function (n, l) { return n + (l.amount || 0); }, 0); }
function viewSettle() {
  const s = lastSettle;
  const id = run.heroId, who = D.HEROES[id];   // a hero id is a portrait's name
  const won = gainOf(s);
  const coin = iconHtml('misc', 'scrap');
  const ordered = s.lines.map(function (l, i) { return { l: l, i: i }; });
  ordered.sort(function (a, b) { const ra = SETTLE_RANK[a.l.key] != null ? SETTLE_RANK[a.l.key] : 99, rb = SETTLE_RANK[b.l.key] != null ? SETTLE_RANK[b.l.key] : 99; return ra - rb || a.i - b.i; });
  const rows = ordered.map(function (o) { return settleLineHtml(o.l); }).filter(Boolean);
  const rowH = Math.min(56, Math.floor(232 / Math.max(1, rows.length)));
  const max = C.wallMax(run, tune), lit = Math.max(run.wall.hp > 0 ? 1 : 0, Math.round(14 * clamp(run.wall.hp / max, 0, 1)));
  let segs = '';
  for (let i = 0; i < 14; i++) segs += i < lit ? '<i class="on"></i>' : '<i></i>';
  let h = '<div class="ov uik v5 v5-settle' + (s.next === 'shop' ? '' : ' nonext') + '"><div class="panel uik-screen v5p">' +
    v5Head(s.day + T('hud.day'), '/ ' + D.DAYS_TOTAL + T('hud.ofDays'), '', s.day + T('settle.title')) +
    (who ? '<div class="v5-hero" style="' + standStyle(id) + '"><img src="assets/stand/' + id + '.png" alt="" onerror="this.style.display=\'none\'"></div>' : '') +
    '<div class="v5-rows' + (rowH < 40 ? ' tight' : '') + '" style="--row:' + rowH + 'px">' + rows.join('');
  h += '<div class="total"><div class="gain"><span>' + esc(T('settle.gain.short')) + '</span><b class="' + (won < 0 ? 'minus' : '') + '">' + signed(won) + '</b></div>' +
    '<div class="have"><span>' + esc(T('settle.total')) + '</span><span class="amtw">' + coin + '<span class="money">' + run.money + '</span></span></div></div>';
  h += '<div class="line v5-wall"' + tipAttr(T('settle.wall')) + '><span>' + esc(T('settle.wall.short')) + '</span><span class="v5-seg">' + segs + '</span><span class="hp">' + run.wall.hp + ' / ' + max + '</span></div>';
  h += '</div>';
  if (s.slotGain) h += slotBandHtml(s);
  if (s.next === 'shop') h += nextDayPreviewHtml();
  const label = s.next === 'shop' ? T('settle.toShop') : s.next === 'charm' ? T('settle.toCharm') : T('settle.toFinal');
  h += '<div class="v5-go">' + btn('afterSettle', label, 'main') + '</div>';
  return h + '</div></div>';
}

function cardModeText(card) {
  if (card.kind === 'companion') {
    const m = C.companionBuyMode(run, card);
    if (m === 'hire') return T('shop.hire') + ' (' + T('shop.level') + '1)';
    if (m === 'levelUp') {
      const c = run.comps.find(function (x) { return x.type === card.comp; });
      return T('shop.levelUp') + ' ' + T('shop.level') + c.level + ' → ' + (c.level + 1);
    }
    if (m === 'replace') return T('shop.replaceHint');
    return T('shop.maxed');
  }
  const m = C.buyMode(run, card);
  if (m === 'equip') return T('equip.newSlot');
  if (m === 'levelUp') {
    const e = C.slotOf(run, card.id);
    return T('equip.levelUp') + ' ' + T('equip.lv') + e.lv + ' → ' + (e.lv + 1);
  }
  if (m === 'replace') return T('equip.replace');
  return T('equip.maxLv');
}

const upArt = {};
function upArtOf(id, up) {
  const K = KIT.guns[id];
  if (!K || !up) return null;
  const file = id + '_u' + up, a = upArt[file] || (upArt[file] = { icon: '', held: '', askedIcon: false, askedHeld: false });
  if (!a.askedIcon && artUiOn) {
    a.askedIcon = true;
    const nm = 'icons/gun_' + file;
    hubImgOnce('assets/' + nm + '.png').then(function (im) { if (!im) return; D.ART.dense[nm] = 2; a.icon = nm; renderUI(); });
  }
  const look = KIT.lookOf(id), p = a.askedHeld ? null : drivenSet(K.hero, look);   // null until the people pictures are in
  if (p) {
    a.askedHeld = true;
    loadGunArt('assets/small/', K.hero, p, look, 'gun', id, SMALL_V).then(function (own) {
      return loadGunArt('assets/small/', K.hero, p, look, 'up', file, SMALL_V, own);
    }).then(function (key) { if (key) a.held = key; });
  }
  return a;
}
function upIcon(id, up) { const a = upArtOf(id, up); return a ? a.icon : ''; }
const SMALL_V = '?v=pose4';
function gunArt(p, who, id) {
  const look = KIT.lookOf(id), key = look + ':' + id;
  if (p && p.data.guns[key]) return key;
  if (p && hasArt(who, 'gun', id)) loadGunArt('assets/small/', who, p, look, 'gun', id, SMALL_V);
  return look;
}
function heldKey(b, base) {
  if (base !== KIT.lookOf(b.hero.gun)) return base;
  const a = upArtOf(b.hero.gun, b.gunUp);
  if (a && a.held && heroSmall(a.held)) return a.held;
  return gunArt(heroSmall(base), heroPicId(), b.hero.gun);
}
function gunPicHtml(gun, own) {
  const icon = D.ART.gunIcon[gun], nm = icon || D.ART.armOf[gun];
  const pic = own || nm;   // own = 강화 그림(있을 때만)
  if (!artUiOn || !pic) return '';
  return '<i class="ic gunpic" style="width:96px;height:40px;background-image:' + cssPic(D, pic) + ';background-position:' + (own || icon ? '50%' : '0') + ' 50%"></i>';
}
function nb(t) { return String(t).replace(/ /g, '\u00a0'); }
function priceBtn(actName, arg, lead, price, tail, cls, disabled) {
  return '<button data-act="' + actName + '"' + (arg !== undefined ? ' data-arg="' + esc(arg) + '"' : '') +
    (cls ? ' class="' + cls + '"' : '') + (disabled ? ' disabled' : '') + '>' + esc(lead) + ' <b class="amt">' + price + '</b>' + (tail ? ' · ' + esc(tail) : '') + '</button>';
}
function shopBtn(actName, arg, label, price, cls, disabled, labelFirst, over) {   // over: a small line above the label
  const parts = ['<span class="sp-price">' + (iconHtml('misc', 'scrap') || '<span>' + esc(UI.U('price')) + '</span>') + '<b class="amt">' + price + '</b></span>',
    '<span class="sp-do">' + (over ? '<small>' + esc(over) + '</small>' : '') + esc(label) + '</span>'];
  if (labelFirst) parts.reverse();
  return '<button data-act="' + actName + '"' + (arg !== undefined ? ' data-arg="' + esc(arg) + '"' : '') +
    (cls ? ' class="' + cls + '"' : '') + (disabled ? ' disabled' : '') + '>' + parts.join('<i class="sp-sep"></i>') + '</button>';
}
function headHtml(title, sub, cls, walletLabel, amount, tip) {
  return '<div class="uik-head"><h1 class="uik-sign ' + cls + '"' + tipAttr(tip) + '>' + esc(title) + (sub ? '<span class="s">' + esc(sub) + '</span>' : '') + '</h1>' +
    '<div class="uik-wallet"><span class="s">' + esc(walletLabel) + '</span><b>' + amount + '</b></div></div>';
}
function meterHtml(ratio) {
  return '<div class="meter' + (ratio < 0.3 ? ' low' : ratio < 0.6 ? ' mid' : '') + '"><i style="width:' + Math.round(clamp(ratio, 0, 1) * 100) + '%"></i></div>';
}
function shopWhoHtml(who) {   // a person on a ticket: the whole bust cell at FACE_ZOOM, about as wide as the window; the style sheet sets how high the face sits
  const b = bustOf(who), k = D.FACE_ZOOM, w = I4S3.BUST.cell * k;
  if (!b) return '';
  return '<div class="bust" style="--fy:' + (b.face[1] + b.face[3] / 2) * k + 'px;width:' + w + 'px;height:' + w + 'px;margin-left:' + (-w / 2) + 'px;background:url(' + b.img.src + ') ' + (-b.sx * k) + 'px ' + (-b.sy * k) + 'px/' + b.img.width * k + 'px ' + b.img.height * k + 'px no-repeat"></div>';
}
function shopPicHtml(c) {
  if (c.kind === 'companion') return shopWhoHtml(D.COMP_WHO[c.comp]) || faceThumb(D.COMP_WHO[c.comp], 80);   // a companion type (sniper, gunner) is not a portrait's name
  const t = artUiOn && GEAR_THUMB_IDS.indexOf(c.id) >= 0 ? gearThumb(c.id, true) : null;
  if (t) return '<i class="ic" style="width:' + t.w + 'px;height:' + t.h + 'px;background:url(' + t.url + ') center/' + t.w + 'px ' + t.h + 'px no-repeat"></i>';
  const small = iconHtml('card', c.id);
  return small ? '<span class="x2">' + small + '</span>' : '';
}
function shopCardHtml(shop, id, place) {
  const c = C.cardById(id);
  const col = D.RARITY[c.rarity].color;
  const sold = C.shopSold(run, id);
  const own = c.kind === 'companion' ? null : C.slotOf(run, id);
  const lvShown = own ? own.lv : 1;
  const price = C.cardPrice(run, c);
  const can = !sold && (run.money >= price || C.buyMode(run, c) === 'replace');
  const short = !sold && !can;
  const mode = sold ? shopNotes[id] : cardModeText(c);
  return '<div class="tk k-' + c.kind + (sold ? ' sold' : '') + '" data-card="' + id + '" style="' + place + '">' +
    '<div class="pic">' + shopPicHtml(c) + '</div>' +
    '<div class="info"><div class="name">' + esc(c.name) + '</div>' +
    '<div class="about"><i class="pill" style="background:' + col + '">' + esc(D.RARITY[c.rarity].name) + ' · ' + esc(T('equip.lv')) + lvShown + '</i>' +
    '<span class="desc"' + tipAttr(cardDesc(c, lvShown)) + '>' + esc(cardDesc(c, lvShown, D.TEXT['card.' + id + '.short'])) + '</span></div>' +
    pairLineHtml(id, run, true) +
    (own ? '<div class="own">' + esc(T('equip.have')) + ' ' + esc(T('equip.lv')) + own.lv + '</div>' : '') +
    (mode ? '<div class="mode">' + esc(mode.replace(/\S+ → \S+/, nb)) + '</div>' : '') +   // "Lv2 → 3" never breaks apart
    '</div><div class="tk-foot">' +
    (sold ? '<div class="done">' + esc(T('shop.soldOut')) + '</div>'
      : shopBtn('buy', id, short ? T('shop.lack').replace('{n}', price - run.money) : T('shop.buy'), price, can ? 'main' : short ? 'lack' : '', !can)) +
    '</div></div>';
}
function passiveCardHtml(shop, place) {
  const id = shop.passive, price = D.SHOP.passivePrice;
  const sold = shop.passiveSold === true || C.hasCharm(run, id), can = !sold && run.money >= price;
  const pic = iconHtml('charm', id);
  return '<div class="tk k-passive' + (sold ? ' sold' : '') + '" data-passive="' + id + '" style="' + place + '">' +
    '<div class="pic">' + famRingHtml(id, pic ? '<span class="x2">' + pic + '</span>' : '') + '</div>' +
    '<div class="info"><div class="name">' + esc(Tk('charm', id)) + '</div>' +
    '<div class="about"><i class="pill" style="background:#e9e2cf">' + esc(T('shop.passive')) + '</i>' +
    '<span class="desc">' + esc(charmDesc(id)) + '</span></div>' + famLineHtml(id) +
    '</div><div class="tk-foot">' +
    (sold ? '<div class="done">' + esc(T('shop.soldOut')) + '</div>'
      : shopBtn('buyPassive', id, can ? T('shop.buy') : T('shop.lack').replace('{n}', price - run.money), price, can ? 'main' : 'lack', !can)) +
    '</div></div>';
}
function repairBtnHtml() {
  const used = run.repairDay === run.day, cost = C.repairCostOf(run), full = run.wall.hp >= C.wallMax(run, tune);
  return full ? btn('repair', T('shop.repairFull'), '', undefined, true)
    : shopBtn('repair', undefined, T('shop.repair'), cost, !used && run.money < cost ? 'lack' : '', used || run.money < cost, true);
}
function seatCol(seat, name, none) {
  return '<div class="sp-col">' + seat + '<span class="sp-nm' + (none ? ' none' : '') + '">' + esc(name) + '</span></div>';
}
function myGunHtml() {
  const g = C.gunInfo(run), up = run.hero.up;
  return '<div class="mygun" id="shopGun">' + gunPicHtml(g.id, upIcon(g.id, up)) +
    '<div class="txt"><span class="s">' + esc(T('shop.myGun')) + '</span><b>' + esc(KIT.gunName(g.id, up)) + '</b></div></div>';
}
function trainBandHtml(phone) {
  let h = '<div class="train' + (run.slotCount > 5 ? ' six' : '') + '">' + myGunHtml() + '<div class="group"><span class="s">' + esc(T('equip.title')) + ' ' + run.equip.length + '/' + run.slotCount + '</span><div class="seats" id="shopSlots">';
  for (let i = 0; i < run.slotCount; i++) {
    const e = run.equip[i];
    if (!e) {
      h += seatCol(newSeat(i) ? '<div class="seat empty new" title="' + esc(T('equip.slotAdded')) + '"><b>' + esc(T('equip.newSeat')) + '</b></div>'
        : '<div class="seat empty" title="' + esc(T('equip.empty')) + '"></div>', T('equip.empty'), true);
      continue;
    }
    const c = C.cardById(e.id), name = c ? c.name : e.id;
    h += seatCol('<div class="seat" title="' + esc(name) + '">' + (iconHtml('card', e.id) || '<span class="s">' + esc(name.slice(0, 2)) + '</span>') + '<i class="lv">' + esc(T('equip.lv')) + e.lv + '</i></div>',
      HUD_SHORT[e.id] || name.split(' ')[0]);
  }
  h += '</div></div><div class="group"><span class="s">' + esc(T('shop.comps')) + ' ' + run.comps.length + '/' + D.COMPANION_MAX + '</span><div class="seats">';
  for (let i = 0; i < D.COMPANION_MAX; i++) {
    const m = run.comps[i];
    if (!m) { h += seatCol('<div class="seat empty who" title="' + esc(T('shop.none')) + '"></div>', T('shop.none'), true); continue; }
    const who = D.COMPANIONS[m.type].name;
    h += seatCol('<div class="seat" title="' + esc(who) + '">' + faceThumb(D.COMP_WHO[m.type], 48) + '<i class="lv">' + esc(T('equip.lv')) + m.level + '</i></div>', who.split(' ')[0]);
  }
  h += '</div></div>';
  const max = C.wallMax(run, tune);
  const wallrow = '<div class="wallrow"><span class="s">' + esc(T('hud.wall')) + ' ' + run.wall.hp + '/' + max + '</span>' + meterHtml(run.wall.hp / max) + '</div>';
  if (phone) return h + wallrow + '</div>';   // the repair button stands in the row of large buttons below
  h += '<div class="wallbox" id="repairRow">' + wallrow + repairBtnHtml();
  return h + '<div class="s note"' + tipAttr(T('shop.repairDesc')) + '>' + esc(T('shop.repairShort')) + '</div></div></div>';
}

function viewShop() {
  const shop = run.shop;
  const odds = C.rarityOdds(run).map(function (o) {
    return '<span style="color:' + D.RARITY[o.rarity].color + '">' + esc(o.name) + ' ' + o.pct + '%</span>';
  }).join(' · ');
  const n = shop.cards.length + (shop.passive ? 1 : 0), pitch = n > 4 ? 240 : n > 3 ? 308 : 410, x0 = Math.round((1280 - (pitch * n + 80)) / 2);
  const per = '((var(--shop-w, 1280px) - 52px) / ' + Math.max(n, 3) + ')';
  const place = function (i) {
    return PHONE ? 'left:calc(var(--shop-w, 1280px) / 2 - ' + per + ' * ' + (n / 2 - i) + ' - 26px);width:calc(' + per + ' + 52px)'
      : 'left:' + (x0 + i * pitch) + 'px;width:' + (pitch + 80) + 'px';
  };
  const sold = shop.cards.filter(function (id) { return C.shopSold(run, id); }).length + (shop.passive && (shop.passiveSold || C.hasCharm(run, shop.passive)) ? 1 : 0);
  let h = '<div class="ov uik' + (PHONE ? ' sp-over' : '') + '"><div class="panel uik-screen shop4' + (n > 3 ? ' n4' : '') + (n > 4 ? ' n5' : '') + (PHONE ? ' phone' : '') + '">';
  h += '<div class="tk-row' + (n && sold === n ? ' closed' : '') + '">';
  if (!n) h += '<div class="sp-none">' + esc(T('shop.empty')) + '</div>';
  shop.cards.forEach(function (id, i) { h += shopCardHtml(shop, id, place(i)); });
  if (shop.passive) h += passiveCardHtml(shop, place(shop.cards.length));
  h += '</div>';
  h += '<h1 class="sp-title">' + esc(T('shop.title')) + '<span>' + esc(run.day + T('shop.night') + ' · ' + T('shop.rule')) + '</span></h1>';
  h += '<div class="sp-wallet">' + (lastSettle ? '<div class="gain"><span>' + esc(T('settle.gain.short')) + '</span><b>' + signed(gainOf(lastSettle)) + '</b></div>' : '') +
    '<div class="have"><span>' + esc(T('settle.total')) + '</span>' + iconHtml('misc', 'scrap') + '<b>' + run.money + '</b></div>' +
    '<div class="sp-odds"' + tipAttr(T('shop.odds')) + '>' + esc(T('shop.oddsShort')) + ' · ' + odds + '</div></div>';
  if (shopMsg || shopRepairMsg) h += '<div class="sp-msg">' + esc(shopMsg || shopRepairMsg) + '</div>';
  const sup = supplyHtml(PHONE);   // from its day on the two ways on stand one above the other, to make room
  const cost = C.rerollCost(run);
  const took = shop.bought || D.SUPPLY.order.some(function (id) { return C.supplyOn(run, id); });
  const foot = '<div class="uik-foot">' + shopBtn('reroll', undefined, T('shop.reroll'), cost, run.money < cost ? 'lack' : '', run.money < cost, true) +
    (took ? btn('next', T('shop.next'), 'main big') : btn('skip', T('shop.skip'), 'weak')) + '</div>';
  h += PHONE ? '<div class="sp-floor">' + trainBandHtml(true) + '<div class="sp-row"><div class="sup" id="repairRow"' + tipAttr(T('shop.repairDesc')) + '>' + repairBtnHtml() + '</div>' + sup + foot + '</div>'
    : '<div class="sp-floor' + (sup ? ' withsup' : '') + '">' + trainBandHtml() + sup + foot;
  return h + '</div></div></div>';
}

function gearDoes(c, lv) {
  return c ? '<span class="does">' + esc(cardDesc(c, lv, D.TEXT['card.' + c.id + '.short'])) + '</span>' : '';
}
function viewReplace() {
  const card = C.cardById(pendingReplace);
  const coin = iconHtml('misc', 'scrap');
  const isComp = !!(card && card.kind === 'companion');
  const price = card && run.shop ? C.cardPrice(run, card) : null;
  let cards = '';
  if (isComp) {
    run.comps.forEach(function (c, i) {
      cards += '<button data-act="replace" data-arg="' + i + '" class="v5-gear"><span class="pic">' + faceThumb(D.COMP_WHO[c.type], 112) + '</span><span class="nm">' + esc(D.COMPANIONS[c.type].name) + '</span>' +
        '<span class="lv">' + esc(T('shop.level')) + c.level + '</span><span class="go">' + esc(T('replace.swapThis')) + '</span></button>';
    });
  } else {
    run.equip.forEach(function (e, i) {
      const c = C.cardById(e.id);
      cards += '<button data-act="replace" data-arg="' + i + '" class="v5-gear"><span class="pic">' + (c ? shopPicHtml(c) : '') + '</span><span class="nm">' + esc(c ? c.name : e.id) + '</span>' +
        '<span class="lv">' + esc(T('equip.lv')) + e.lv + '</span>' + gearDoes(c, e.lv) + '<span class="ref"><span class="rl">' + esc(T('equip.refund')) + '</span>' + coin + '<b>+' + C.refundOf(e) + '</b></span>' +
        '<span class="go">' + esc(T('equip.swapThis')) + '</span></button>';
    });
  }
  const n = isComp ? run.comps.length : run.equip.length;
  let h = '<div class="ov uik v5 v5-replace' + (PHONE ? ' ph' : '') + '"' + (isComp ? '' : ' id="replaceWin"') + '><div class="panel uik-screen v5p">' +
    v5Head(isComp ? T('replace.swapTitle') : T('equip.swapTitle'), '', '<span>' + esc(T('settle.total')) + '</span>' + coin + '<b>' + run.money + '</b>', isComp ? T('replace.title') : T('equip.replaceTitle')) +
    '<div class="v5-new"><span class="cap">' + esc(T(isComp ? 'replace.newItem' : 'equip.newItem')) + '</span>' +
    '<span class="pic">' + (card ? (isComp ? faceThumb(D.COMP_WHO[card.comp], 144) : shopPicHtml(card)) : '') + '</span>' +
    '<span class="nm">' + esc(card ? card.name : '') + '</span>' + (isComp ? '' : gearDoes(card, 1)) +
    (price === null ? '' : '<span class="pr">' + coin + '<b>' + price + '</b></span>') + '</div>' +
    '<div class="v5-swap">⇄</div>' +
    '<div class="v5-gears' + (n > 4 ? ' many' : '') + '">' + cards + '</div>' +
    '<div class="v5-floor">' + (isComp ? '<span></span>' : '<span class="note">' + esc(T('equip.replaceInfo')) + '</span>') +
    btn('replaceCancel', T(isComp ? 'replace.cancel' : 'equip.replaceCancel')) + '</div>';
  return h + '</div></div>';
}

function famOf(id) { const c = D.CHARMS[id]; return c && D.FAMILIES[c.fam] ? c.fam : null; }
function famCount(fam) { return Math.min(D.FAMILY_NEED, KIT.familyCount(run.charms)[fam] || 0); }
function famRingHtml(id, pic) {
  const fam = famOf(id); if (!fam) return pic;
  return '<span class="famring" style="--fc:' + D.FAMILIES[fam].color + ';--fa:' + Math.round(famCount(fam) * 360 / D.FAMILY_NEED) + 'deg">' + pic + '</span>';
}
function famLineHtml(id) {
  const fam = famOf(id); if (!fam) return '';
  return '<div class="famline" style="color:' + D.FAMILIES[fam].color + '">' + esc(D.FAMILIES[fam].name + ' ' + famCount(fam) + '/' + D.FAMILY_NEED) + '</div>';
}
function famChipsHtml(list) {
  const n = KIT.familyCount(list);
  return D.FAMILY_ORDER.filter(function (f) { return n[f]; }).map(function (f) {
    const names = list.filter(function (id) { return famOf(id) === f; });
    return '<i class="famchip" style="--fc:' + D.FAMILIES[f].color + '"' + tipAttr(charmNames(names)) + '>' + esc(D.FAMILIES[f].name + ' ' + Math.min(n[f], D.FAMILY_NEED) + '/' + D.FAMILY_NEED) + '</i>';
  }).join('');
}

function lootCardHtml(kind, id) {
  let pic = iconHtml('charm', id), name = '', desc = '', more = '';
  if (kind === 'gun') {
    const K = KIT.guns[id];
    pic = gunPicHtml(id); name = D.GUNS[id].name; desc = K.desc;
    more = '<div class="desc"' + tipAttr(K.ups.map(function (u) { return u.name + ': ' + u.desc; }).join('\n')) + '>' +
      esc(T('charm.gun.ups').replace('{day}', D.LOOT.upDay) + ' ' + K.ups.map(function (u) { return u.name; }).join(' · ')) + '</div>';
  } else if (kind === 'up') {
    const n = id === 'up2' ? 2 : 1, u = KIT.guns[run.hero.gun].ups[n - 1];
    pic = gunPicHtml(run.hero.gun, upIcon(run.hero.gun, n)); name = u.name; desc = u.desc;
  } else { name = Tk('charm', id); desc = charmDesc(id); pic = famRingHtml(id, pic); more = famLineHtml(id); }
  return '<div class="charmcard"><div class="chpic">' + pic + '</div><div class="name">' + esc(name) + '</div><div class="desc">' + esc(desc) + '</div>' +
    more + btn('charm', T('charm.pick'), '', id) + '</div>';
}
function viewCharm() {
  const kind = C.lootKind(run), head = kind === 'gun' ? 'charm.gun.' : kind === 'up' ? 'charm.up.' : 'charm.';
  let h = '<div class="ov uik v5 v5-charm"><div class="panel uik-screen v5p">' +
    v5Head(T('hud.charms'), '', '', T(head + 'title'));
  if (charmChoices.length) h += '<div class="v5-one">' + esc(T('charm.one')) + '</div>';
  h += '<div class="v5-picks">';
  for (const id of charmChoices) h += lootCardHtml(kind, id);
  h += '</div>';
  if (kind === 'gun' && run) for (const id of charmChoices) gunArt(heroSmall(KIT.lookOf(id)), heroPicId(), id);   // 고르기 전에 손에 든 그림을 미리 읽는다
  if (!charmChoices.length) {
    const label = C.afterCharm(run) === 'night' ? T('charm.toNight') : T('settle.toShop');
    h += '<div class="v5-none"><p>' + esc(T('charm.none')) + '</p>' + btn('charmSkip', label, 'main') + '</div>';
  }
  h += '<div class="msg">' + esc(charmMsg) + '</div>';
  const have = run.charms || [];
  h += '<div class="v5-floor"><span class="owned"><span>' + esc(T('charm.have') + ' ' + have.length) + '</span>' + famChipsHtml(have) + '</span><span class="note">' + esc(T(head + 'sub')) + '</span></div>';
  return h + '</div></div>';
}

const NS = { barX: 24, edge: 1, barW: 1012, tileW: 180, tight: 150, tipW: 300 };   // the tiles share the bar; under `tight` px the picture goes over the name
function nsIds() { return D.HUB.order.filter(function (id) { return id !== 'training' && !!D.FACILITIES[id] && facBuilt(id); }); }   // train order, built cars only
function nsW() { return Math.min(NS.tileW, Math.floor(NS.barW / Math.max(1, nsIds().length))); }
function nsMid(i) { return NS.barX + NS.edge + (i + 0.5) * nsW(); }   // middle of tile i on the stage
function nsHp(hp, max, plus) {
  const at = function (v) { return clamp(Math.round(v / max * 1000) / 10, 0, 100); };
  return '<span class="nhp"><i style="width:' + at(hp) + '%"></i>' + (plus > 0 ? '<i class="plus" style="left:' + at(hp) + '%;width:' + (at(hp + plus) - at(hp)) + '%"></i>' : '') +
    '<s>' + hp + '/' + max + '</s></span>';
}
function farmScrap() { return D.FACILITIES.farm.acts.harvest.scrap[Math.max(1, (run.fac && run.fac.farm) || 0) - 1]; }
function fireable() { return run.comps.filter(function (c) { return c.level < D.COMPANION_MAX_LEVEL; }); }
function nsTileText(id) {
  const p = function (key, v) { return T(key).replace('{p}', v).replace('{n}', v); };
  if (id === 'blow') return [esc(p('night.tile.blow', pct(D.EQUIP.fuelCut))), Tk('night', 'blow.fuel'), D.TEXT['night.blow.fuel.short']];
  if (id === 'tower') return [esc(run.segBuff && run.segBuff.ammo ? D.AMMO[run.segBuff.ammo].name : T('night.tile.tower')), Tk('night', 'tower.ammo'), D.TEXT['night.tower.ammo.short']];
  if (id === 'hut') return [esc(p('night.tile.hut', pct(D.FACILITIES.hut.acts.sleep.reloadCut))), Tk('night', 'hut.sleep'), D.TEXT['night.hut.sleep.short']];
  if (id === 'fire') return [esc(T(fireable().length ? 'night.tile.fire' : run.comps.length ? 'night.tile.compMax' : 'night.tile.noComp')), Tk('night', 'fire.talk'), T('night.tip.fire')];
  if (id === 'farm') return [esc(p('night.tile.farm', farmScrap())), T('night.farm.harvest.scrap'), p('night.tip.farm', farmScrap())];
  if (id === 'sail') return [nsHp(run.wall.hp, C.wallMax(run, tune), 0), Tk('fac', 'sail'), T('night.tip.sail')];
  if (id === 'workshop') return [esc(T('night.tile.workshop')), Tk('night', 'workshop.swap'), T('night.tip.workshop')];
  return [esc(p('night.tile.yard', pct(C.heroChargeCut(Math.max(1, (run.fac && run.fac.yard) || 0), run.heroId)))),Tk('night', 'yard.charge'), D.TEXT['night.yard.charge.short']];
}
function nsTile(id, i) {
  const n = run.night, done = !!n.used[id], open = overlay === 'fac' && facPanel === id;
  const none = !done && (n.lanterns <= 0 || (id === 'fire' && !fireable().length));
  const t = nsTileText(id);
  const w = nsW(), tx = clamp(Math.round(nsMid(i) - NS.tipW / 2), 8, 1272 - NS.tipW), x = nsMid(i) - w / 2;
  let h = '<button class="nt' + (done ? ' ok' : none ? ' no' : '') + (open ? ' on' : '') + '" data-act="nstop" data-arg="' + id + '">' +
    '<span class="ic3">' + iconHtml('fac', id) + '</span><span class="tx"><b>' + esc(Tk('fac', id)) + '</b><u>' + t[0] + '</u></span>';
  if (done) h += '<i class="chk">✓ ' + esc(T('night.usedShort')) + '</i>';
  else h += '<i class="sq' + (n.lanterns <= 0 ? ' off' : '') + '"></i>';
  if (!overlay) {
    h += '<span class="ntip" style="left:' + (tx - x) + 'px;width:' + NS.tipW + 'px"><b>' + esc(t[1]) + '</b><span>' +
      esc(done ? Tk('reason', 'used') : n.lanterns <= 0 ? Tk('reason', 'noLanterns') : t[2]) + '</span><i style="left:' + Math.round(nsMid(i) - tx - NS.edge) + 'px"></i></span>';
  }
  return h + '</button>';
}
function nsPanel() {
  const st = C.stationNow(run), max = C.wallMax(run, tune);
  const row = function (cls, label, body) { return '<div class="sb-row ' + cls + '"><span class="k">' + esc(label) + '</span>' + body + '</div>'; };
  let h = '<div class="sbox"><div class="sb-head"' + tipAttr(T('night.title')) + '><b>' + esc(st ? Tk('station', st) : T('night.title')) + '</b><span>' +
    run.day + esc(T('hud.day')) + ' / ' + D.DAYS_TOTAL + esc(T('hud.ofDays')) + '</span></div>';
  h += row('wall', T('hud.wall'), '<span class="gl"><i style="width:' + Math.round(clamp(run.wall.hp / max, 0, 1) * 100) + '%"></i></span><b>' + run.wall.hp + ' / ' + max + '</b>');
  let seats = '';
  for (let i = 0; i < run.slotCount; i++) {
    const e = run.equip[i], c = e && C.cardById(e.id), name = c ? c.name : e ? e.id : '';
    seats += e ? '<span class="seat"' + tipAttr(name + ' ' + T('equip.lv') + e.lv) + '>' + (iconHtml('card', e.id) || esc(name.slice(0, 2))) + '<em>' + e.lv + '</em></span>'
      : '<span class="seat empty"' + tipAttr(T('equip.empty')) + '></span>';
  }
  h += row('gear' + (run.slotCount > 4 ? ' many' : ''), T('night.gearShort'), seats);
  let mates = '';
  for (const c of run.comps) mates += '<span class="mate">' + faceThumb(D.COMP_WHO[c.type], 34) + '<b>' + esc(D.COMPANIONS[c.type].name.split(' ')[0] + ' ' + T('shop.level') + c.level) + '</b></span>';
  h += row('comp', T('night.compShort'), mates || '<span class="none">' + esc(T('night.none')) + '</span>');
  const charms = run.charms || [], folk = run.villagers || 0;
  if (charms.length || folk) {
    h += '<div class="sb-row more">';
    if (charms.length) h += '<span class="chm"' + tipAttr(charms.map(function (id) { return Tk('charm', id) + (D.CHARMS[id] ? ' · ' + D.CHARMS[id].desc : ''); }).join('\n')) + '><span class="k">' +
      esc(T('night.charmShort')) + ' ' + charms.length + '</span><span class="names">' + esc(charmNames(charms)) + '</span></span>';
    if (folk) h += '<span class="folk"' + tipAttr(T('night.villagers') + ' ' + folk + '\n' + T('night.folkPay').replace('{n}', D.GUESTS.raft.pay * folk)) + '>' + esc(T('night.folkShort')) + ' ' + folk + '</span>';
    h += '</div>';
  }
  return h + '</div>';
}
function nsTopBar() {
  const total = D.DAYS_TOTAL, day = clamp(run.day, 0, total);
  const at = function (d) { return Math.round(d / total * 1000) / 10 + '%'; };
  let h = nsPanel() + '<div class="vline"><em>' + esc(T('eve.mapStart')) + '</em><span class="vrail"><i class="done" style="width:' + at(day) + '"></i>';
  for (const d of [0].concat(D.STATION_STOPS, [total])) h += '<i class="stop' + (d < day ? ' past' : '') + '" style="left:' + at(d) + '"></i>';
  h += '<i class="vtrain" style="left:' + at(day) + '"><i></i></i></span><em>' + esc(T('eve.mapEnd')) + '</em></div>';
  h += '<div class="vwallet"><span>' + esc(T('hud.money')) + '</span>' + iconHtml('misc', 'scrap') + '<b>' + run.money + '</b></div>';
  return h;
}
function nsCards() {
  const n = run.night, st = C.stationNow(run), g = n.guest;
  let h = '<div class="ncards">';
  const card = function (arg, pic, title, line, done, dim, mark, tip) {
    return '<button class="ncard' + (done ? ' ok' : dim ? ' no' : '') + '" data-act="nstop" data-arg="' + arg + '"' + tipAttr(tip) + '>' + pic +
      '<span class="tx"><b' + (title.length > 8 ? ' class="long"' : '') + '>' + esc(title) + '</b><u>' + esc(line) + '</u></span>' + (done ? '<em>' + esc(T('night.usedShort')) + '</em>' : mark) + '</button>';
  };
  if (st) {
    const chips = stationChips(st), done = !!n.used.station;
    h += card('station', iconHtml('station', st), Tk('station', st + '.act'), chips.length ? chips[0][0] : T('night.tile.green'), done, n.lanterns <= 0,
      '<i class="sq' + (n.lanterns <= 0 ? ' off' : '') + '"></i>', Tk('station', st + '.desc'));
  }
  if (g) {
    const pic = guestThumb(g), num = g === 'raft' ? D.GUESTS.raft.cost : g === 'merchant' ? D.GUESTS.merchant.pearls : '';
    const face = '<i class="face"' + (pic ? ' style="background-image:url(' + pic.url + ')"' : '') + '></i>';
    const spent = (g === 'kite' && n.lanterns <= 0) || (g === 'merchant' && C.merchantLoss(run, tune) <= 0);   // cannot be taken: dim like the station card
    h += card('guest', face, T('night.guestShort'), Tk('night.guest', g).replace('{n}', num), !!n.guestDone, spent, '<i class="bang">!</i>', Tk('guest', g));
  }
  return h + '</div>';
}
function viewNightBar() {
  const n = run.night, ids = nsIds();
  let h = '<div class="uik vhub nstop">' + nsTopBar() + nsCards();
  const max = Math.max(D.NIGHT.lanterns, n.lanterns);
  let boxes = '';
  for (let i = 0; i < max; i++) boxes += '<i' + (i < n.lanterns ? '' : ' class="off"') + '></i>';
  h += '<div class="ntime"' + tipAttr(T('night.timeTip')) + '><span>' + esc(T('night.lanterns')) + '</span><span class="boxes">' + boxes + '</span><span class="num' + (n.lanterns > 0 ? ' left' : '') + '"><b>' +
    Math.max(0, n.lanterns) + '</b> / ' + max + '</span></div>';
  h += '<div class="nbar' + (nsW() < NS.tight ? ' tight' : '') + '" style="width:' + (NS.edge * 2 + ids.length * nsW()) + 'px;--nt:' + nsW() + 'px">';
  h += ids.map(nsTile).join('') + '</div>';
  const under = C.routeNext(run).length > 1 ? T('night.go.route') : T('night.go.end');
  h += '<button data-act="depart" class="main ngo' + (n.lanterns <= 0 ? ' hot' : '') + '"><b>' + esc(T('night.depart')) + '</b><span>' + esc(under) + '</span></button>';
  if (n.lanterns <= 0) h += '<i class="narrow"></i>';
  if (nightMsg && nightMsg !== I4NOTE.last() && !overlay) h += '<div class="nmsg' + (nightOk ? ' ok' : '') + '">' + esc(nightMsg) + '</div>';
  return h + '</div>';
}

function nsOps(list, cls) {
  let first = true;
  return '<div class="ops' + (cls ? ' ' + cls : '') + '">' + list.map(function (o) {
    const def = first && !o.off && !o.alt;
    if (def) first = false;
    return '<button class="nop' + (def ? ' def' : '') + (o.alt ? ' alt' : '') + (o.cost ? ' one' : '') + '" data-act="' + o.act + '"' + (o.arg !== undefined ? ' data-arg="' + esc(o.arg) + '"' : '') + (o.off ? ' disabled' : '') + tipAttr(o.tip) + '>' +
      (o.bar ? '<em style="position:absolute;left:12px;right:24px;top:5px;height:3px;border-radius:2px;background:' + o.bar + '"></em>' : '') +
      '<b>' + esc(o.name) + '</b>' + (o.line ? '<u>' + esc(o.line) + '</u>' : '') + (o.cost ? '<s>' + esc(T('night.lanterns')) + ' 1</s>' : o.off || o.free ? '' : '<i class="sq"></i>') + '</button>';
  }).join('') + '</div>';
}
function nsWin(o) {
  const w = o.w || 680, i = o.tile ? nsIds().indexOf(o.tile) : -1;
  const left = o.right ? 1272 - w : i < 0 ? Math.round((1280 - w) / 2) : clamp(Math.round(nsMid(i) - w / 2), 8, 1272 - w);
  const card = !/\bwide\b/.test(o.cls || '');
  const head = '<h3' + tipAttr(o.tip) + '>' + (o.icon || '') + '<span>' + esc(o.title) + '</span></h3>' + (o.sub || '');
  const big = o.big ? '<p class="big' + (o.bigCls ? ' ' + o.bigCls : '') + '">' + [].concat(o.big).map(function (t) { return '<b>' + esc(t) + '</b>'; }).join('') +
    (o.bigSub ? '<span>' + esc(o.bigSub) + '</span>' : '') + '</p>' : '';
  return '<div class="uik nwin"><div class="npop' + (card ? ' card' : '') + (o.cls ? ' ' + o.cls : '') + '" style="left:' + left + 'px;width:' + w + 'px">' +
    (card ? head + big : '<div class="lf">' + head + '</div>') + (o.body || '') +
    (i < 0 ? '' : '<i class="arr" style="left:' + Math.round(nsMid(i) - left - NS.edge) + 'px"></i>') + '</div></div>';
}
function nsSub(text, cls) { return '<span class="sub' + (cls ? ' ' + cls : '') + '">' + esc(text) + '</span>'; }

function stationDayKind(k) { return k === 'boss' ? T('hud.bossDay') : k === 'elite' ? T('hud.eliteDay') : ''; }
function scoutWay(z, keyKind) {
  const zone = D.ZONES[z.zone], extra = [];
  if (zone.pearlMul > 1) extra.push(T('station.way.scrap').replace('{p}', Math.round((zone.pearlMul - 1) * 100)));
  if (zone.rarityAdd && Object.keys(zone.rarityAdd).length) extra.push(T('station.way.rare'));
  let good = '';
  if (keyKind === 'elite' && zone.big) {
    const names = (D.LOSE_TIPS[zone.big] || []).map(function (id) { const c = C.cardById(id); return c ? c.name : ''; }).filter(Boolean).join('·');
    good = '<i>' + esc(D.ENEMIES[zone.big].name) + (names ? ' · ' + esc(T('station.way.good').replace('{names}', names)) : '') + '</i>';
  }
  return '<b class="chip way"><span>' + esc(Tk('zone', z.zone)) + (z.station ? ' → ' + esc(Tk('station', z.station)) : '') + '</span>' +
    (extra.length ? '<small>' + esc(extra.join(' · ')) + '</small>' : '') + good + '</b>';
}
function scoutRows() {
  return C.scoutInfo(run).map(function (s) {
    const big = s.keyKind === 'boss' ? '♛' : s.keyKind === 'elite' ? '☠' : '';
    const name = s.boss ? Tk('boss', s.boss) : T('hud.elite');
    return '<div class="scrow"><b class="days"' + tipAttr(s.seg + T('station.segUnit')) + '>' + ((s.seg - 1) * D.SEG_DAYS + 1) + '~' + s.seg * D.SEG_DAYS + esc(T('hud.day')) + '</b><span class="chips">' +
      s.zones.map(function (z) { return scoutWay(z, s.keyKind); }).join('') + '</span>' +
      (big ? '<b class="keyday"' + tipAttr(stationDayKind(s.keyKind)) + '>' + big + ' ' + s.keyDay + esc(T('hud.day')) + ' ' + esc(name) +
        (s.boss ? '<small>' + esc(Tk('station.weak', s.boss)) + '</small>' : '') + '</b>' : '') + '</div>';
  }).join('');
}
function viewStation() {
  const n = run.night, id = C.stationNow(run);
  const used = !!n.used.station, off = used || n.lanterns <= 0;
  const o = { right: true, w: 440, title: Tk('station', id), tip: Tk('station', id + '.desc') };
  if (used) {
    o.sub = nsSub(T('night.stationDone'));
    if (id === 'signal' && Array.isArray((run.stBuff || {}).scout)) { o.w = 1100; o.cls = 'wide'; o.body = '<div class="scout"' + tipAttr(T('station.scout')) + '>' + scoutRows() + '</div>'; }
    else o.body = '<div class="said">' + esc(n.stationSaid || '') + '</div>';
    return nsWin(o);
  }
  o.sub = n.lanterns <= 0 ? nsSub(Tk('reason', 'noLanterns'), 'no') : nsSub('“' + Tk('station.hello', id) + '”');
  if (id === D.STATION_GREEN) {
    const full = run.wall.hp >= C.wallMax(run, tune);   // nothing to mend: the repair is not offered
    o.body = nsOps(D.STATION_GREEN_CHOICES.map(function (c) {
      const sound = c === 'heal' && full;
      return { act: 'nightAct', arg: 'station|act|' + c, name: Tk('station.green', c), line: sound ? Tk('reason', 'fullHp') : '', off: off || sound };
    }), 'col');
  } else {
    o.big = stationChips(id).map(function (c) { return c[0]; });
    o.body = nsOps([{ act: 'nightAct', arg: 'station|act', name: Tk('station', id + '.act'), off: off, cost: true }]);
  }
  return nsWin(o);
}
function chipHtml(inner, tip) { return '<b class="chip"' + tipAttr(tip) + '>' + inner + '</b>'; }
function stationChips(id) {
  const S = D.STATION[id];
  if (id === 'tank') return [[T('station.chip.tank').replace('{p}', Math.round((1 - S.repairMul) * 100)).replace('{n}', S.days), '']];
  if (id === 'market') return [[T('station.chip.market').replace('{c}', S.extraCards).replace('{n}', S.days), '']];
  if (id === 'mine') return [[T('station.chip.scrap').replace('{n}', S.scrapBase + S.scrapPerDay * run.day), ''],
    [T('station.chip.foes').replace('{p}', Math.round((S.countMul - 1) * 100)).replace('{n}', S.days), '']];
  if (id === 'signal') return [[T('station.chip.key').replace('{p}', Math.round(S.keyMul * 100)), T('station.keyBuff')],   // the reason to do it comes first
    [T('station.chip.ahead').replace('{n}', C.signalAhead(run.day)), '']];
  return [];   // the green house says it on its three buttons
}

function viewFac() {
  if (facPanel === 'station') return viewStation();
  const id = facPanel, n = run.night;
  const acts = C.nightActions(run, tune).filter(function (a) { return a.fac === id && !a.free; });   // the road is chosen on the way out, not here
  const lvDesc = D.FACILITIES[id].lvDesc || [];
  const lv = (run.fac && run.fac[id]) || 0;
  const about = [Tk('fac', id + '.desc')];
  for (let i = 0; i < Math.min(lv, lvDesc.length); i++) about.push(T('shop.level') + (i + 1) + ': ' + fillCut(id, i + 1, Tk('fac', id + '.lv' + (i + 1))));
  if (statIds(id).length) about.push(T('stat.vaultOnly'));
  const o = { tile: id, w: 340, icon: iconHtml('fac', id), title: Tk('fac', id) + (D.FACILITIES[id].base ? '' : ' ' + T('shop.level') + lv), tip: about.join('\n') };
  if (!acts.length) { o.w = 400; o.sub = nsSub(T('stat.vaultOnly')); return nsWin(o); }
  const act = function (name) { return acts.find(function (a) { return a.act === name; }) || { enabled: false, reason: 'unknown' }; };
  const first = acts[0], spent = first.reason === 'used' || first.reason === 'noLanterns';
  const why = !first.enabled && first.reason && first.reason !== 'fullHp' ? nsSub(Tk('reason', first.reason), 'no') : '';
  const fill = function (key, v) { return T(key).replace('{p}', v).replace('{n}', v); };
  const one = function (name, label, line, sub) {
    const a = act(name);
    o.sub = why;
    o.big = line;
    o.bigSub = sub;
    o.body = nsOps([{ act: 'nightAct', arg: id + '|' + name, name: label, cost: true, off: !a.enabled, tip: Tk('night', id + '.' + name + '.desc') }]);
  };
  if (id === 'blow') one('fuel', Tk('night', 'blow.fuel'), fill('night.op.blow', pct(D.EQUIP.fuelCut)), fill('night.sub.days', D.SEG_DAYS));
  else if (id === 'hut') one('sleep', Tk('night', 'hut.sleep'), fill('night.op.hut', pct(D.FACILITIES.hut.acts.sleep.reloadCut)), fill('night.sub.days', D.SEG_DAYS));
  else if (id === 'farm') one('harvest', T('night.farm.harvest.scrap'), fill('night.tile.farm', farmScrap()), '');
  else if (id === 'tower') {   // the ammo car: three special rounds, one of them until the next station
    const loaded = run.segBuff && D.AMMO[run.segBuff.ammo];
    o.w = 470;
    o.sub = loaded ? nsSub(fill('night.sub.ammo', loaded.name)) : why || nsSub(fill('night.op.tower', D.SEG_DAYS));
    o.body = nsOps(D.AMMO_ORDER.map(function (k) {
      const a = D.AMMO[k];
      return { act: 'nightAct', arg: 'tower|ammo|' + k, name: a.name, line: a.short, bar: a.color, off: !first.enabled, tip: a.desc };
    }));
  } else if (id === 'fire') {
    const list = [];
    run.comps.forEach(function (c, i) {
      if (c.level < D.COMPANION_MAX_LEVEL) list.push({ act: 'nightAct', arg: 'fire|talk|' + i, name: D.COMPANIONS[c.type].name, line: T('shop.level') + c.level + ' → ' + (c.level + 1), off: !first.enabled });
    });
    o.sub = why || nsSub(list.length ? T('night.fire.pick') : T('night.tile.compMax'), list.length ? '' : 'no');
    o.w = Math.max(340, list.length * 140);
    if (list.length) o.body = nsOps(list);
  } else if (id === 'sail') {
    const H = D.FACILITIES.sail.acts, max = C.wallMax(run, tune), gain = Math.max(0, Math.min(Math.round(max * H.heal.healFrac), max - run.wall.hp));
    o.w = 420;
    o.sub = nsHp(run.wall.hp, max, first.enabled ? gain : 0) + why;
    o.body = nsOps([
      { act: 'nightAct', arg: 'sail|heal', name: T('night.op.heal'), line: act('heal').reason === 'fullHp' ? Tk('reason', 'fullHp') : fill('night.op.hp', gain), off: !act('heal').enabled, tip: Tk('night', 'sail.heal.desc') },
      { act: 'nightAct', arg: 'sail|max', name: T('night.op.max'), line: fill('night.op.maxHp', H.max.maxAdd), off: !act('max').enabled, tip: Tk('night', 'sail.max.desc') },
    ]);
  } else if (id === 'workshop') {
    const a = act('swap'), give = run.charms.indexOf(swapGive) >= 0 ? swapGive : null;
    o.w = 820;
    o.cls = 'swap';
    o.sub = why || nsSub(T(give ? 'night.swap.take' : 'night.swap.give'));
    if (a.enabled) o.body = '<div class="swhave">' + run.charms.map(function (c) {
      return '<button class="swchip' + (c === give ? ' on' : '') + '" data-act="swapGive" data-arg="' + c + '"' + tipAttr(Tk('charm', c + '.desc')) + '>' + iconHtml('charm', c) + '<span>' + esc(Tk('charm', c)) + '</span></button>';
    }).join('') + '</div>' + nsOps(C.swapOffer(run).map(function (c) {
      return { act: 'nightAct', arg: 'workshop|swap|' + give + ',' + c, name: Tk('charm', c), line: Tk('charm', c + '.desc').replace(/\n/g, ' '), off: !give };
    }));
  } else if (id === 'yard') {   // 충전칸: one button, the number is what this level cuts off the skill's recharge
    one('charge', Tk('night', 'yard.charge'), fill('night.op.charge', pct(C.heroChargeCut(Math.max(1, lv), run.heroId))), fill('night.sub.days', D.SEG_DAYS));
  }
  return nsWin(o);
}

const guestThumbs = {};
function guestThumb(g) {
  const key = g + '|' + C.stationNow(run);
  if (guestThumbs[key]) return guestThumbs[key];
  const S = HUBA.guest[g];
  if (!S) return null;
  const c = document.createElement('canvas'); c.width = S.cw; c.height = S.ch;
  const cx = c.getContext('2d');
  cx.drawImage(stationDress(S.img, g, C.stationNow(run), S.ch), S.breathe[0] * S.cw, 0, S.cw, S.ch, 0, 0, S.cw, S.ch);
  const px = cx.getImageData(0, 0, S.cw, S.ch).data;
  let x0 = S.cw, y0 = S.ch, x1 = 0, y1 = 0;
  for (let y = 0; y < S.ch; y++) for (let x = 0; x < S.cw; x++) {
    if (px[(y * S.cw + x) * 4 + 3] < 8) continue;
    if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (y < y0) y0 = y; if (y + 1 > y1) y1 = y + 1;
  }
  if (x1 <= x0 || y1 <= y0) return null;
  let hx0 = S.cw, hx1 = 0;
  for (let y = y0; y < Math.min(y1, y0 + 30); y++) for (let x = x0; x < x1; x++) {
    if (px[(y * S.cw + x) * 4 + 3] < 8) continue;
    if (x < hx0) hx0 = x; if (x + 1 > hx1) hx1 = x + 1;
  }
  const o = document.createElement('canvas'); o.width = 52; o.height = 44;
  o.getContext('2d').drawImage(c, Math.round((hx0 + hx1) / 2) - 26, y0, 52, 44, 0, 0, 52, 44);
  return (guestThumbs[key] = { url: o.toDataURL() });
}
function viewGuest() {
  const n = run.night, g = n.guest;
  const o = { right: true, w: 440, title: T('night.guestShort'), tip: Tk('guest', g + '.desc'), sub: nsSub(Tk('guest', g)) };
  const no = { act: 'guest', arg: 'decline', name: T('guest.decline'), free: true, alt: true };
  if (n.guestDone) {
    o.body = '<div class="said">' + esc(T('guest.gone')) + '</div>';
  } else if (g === 'whaleTown') {
    const own = [];
    run.equip.forEach(function (e, i) { if (e) own.push({ e: e, i: i, c: C.cardById(e.id) }); });
    const piece = function (p) { return iconHtml('card', p.e.id) + '<span>' + esc((p.c ? p.c.name : p.e.id) + ' ' + T('equip.lv') + p.e.lv) + '</span>'; };
    let mine = '';
    own.forEach(function (p) {
      mine += own.length === 1 ? '<div class="it">' + piece(p) + '</div>'
        : '<button class="it" data-act="guest" data-arg="accept|' + p.i + '">' + piece(p) + '</button>';
    });
    if (!own.length) mine = '<div class="it none"><span>' + esc(T('guest.noCard')) + '</span></div>';
    o.w = Math.max(440, own.length * 108 + 200); o.cls = 'swap';
    o.body = '<div class="trade"' + tipAttr(T('guest.pickCard')) + '><div class="mine">' + mine + '</div><i class="sw">⇄</i>' +
      '<div class="q"><b>?</b><span>' + esc(T('guest.found')) + '</span></div></div>' +
      (own.length ? '<p class="warn">' + esc(T('guest.noRefund')) + '</p>' : '') +
      nsOps((own.length === 1 ? [{ act: 'guest', arg: 'accept|' + own[0].i, name: T('guest.swap'), free: true }] : []).concat([no]));
  } else {
    const G = D.GUESTS[g];
    const why = g === 'raft' && run.money < G.cost ? 'noMoney' : g === 'kite' && n.lanterns <= 0 ? 'noLanterns'
      : g === 'merchant' && C.merchantLoss(run, tune) <= 0 ? 'wallFloor' : '';
    o.big = why ? Tk('reason', why) : g === 'raft' ? T('night.deal.raft.line').replace('{n}', G.cost).replace('{p}', G.pay).split(' · ')
      : g === 'merchant' ? T('night.deal.merchant.line').replace('{n}', G.pearls).replace('{m}', C.merchantLoss(run, tune)).split(' · ') : T('night.deal.kite.line');
    if (why) o.bigCls = 'no';
    o.body = nsOps([{ act: 'guest', arg: 'accept', name: T(g === 'raft' ? 'night.deal.raft' : g === 'merchant' ? 'night.deal.merchant' : 'night.deal.kite'), off: !!why, free: g !== 'kite', cost: g === 'kite', tip: Tk('guest', g + '.accept') }, no]);
  }
  return nsWin(o);
}
function openRoute(from, r) {
  routeView = { run: r, from: from, sel: null, m: window.I4ROUTEMAP.model(r), painter: null, sheets: {}, warming: false };
  if (HD.greenLevel) routeView.m.green = HD.greenLevel(treeNow());   // the valley corner of the map is as green as the valley
  overlay = 'route'; facPanel = null;
  renderUI();
}
function closeRoute() { overlay = null; routeView = null; }
function routeSheet(v, sel) {   // the 640x360 paper for one choice, painted once
  const k = sel || '';
  if (!v.sheets[k]) {
    if (!v.painter) v.painter = window.I4ROUTEMAP.painter(v.m);
    const c = document.createElement('canvas');
    c.width = 640; c.height = 360;
    c.getContext('2d').putImageData(new ImageData(v.painter.paint(sel), 640, 360), 0, 0);
    v.sheets[k] = c;
  }
  return v.sheets[k];
}
function warmRoute(v) {
  const left = v.m.can.filter(function (id) { return !v.sheets[id]; });
  if (left.length) setTimeout(function () { if (routeView === v) { routeSheet(v, left[0]); warmRoute(v); } }, 60);
}
function drawRoute() {
  const v = routeView;
  if (typeof ImageData !== 'function') return;   // a window with no pixels (the tests)
  ctx.drawImage(routeSheet(v, v.sel), 0, 0, W, H);
  if (!v.warming) { v.warming = true; warmRoute(v); }
}
function routeAtPx(r) { return 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'; }
function routeIconCss(cell, k) {   // one station picture of the icons_4 sheet (4 cells of 56x40 in a row) at k times
  return 'background-size:' + 224 * k + 'px auto;background-position:' + -(cell % 4) * 56 * k + 'px ' + -Math.floor(cell / 4) * 40 * k + 'px';
}
function routeTo(s) {   // "toward s": the short form after a vowel or a final rieul
  const c = s.charCodeAt(s.length - 1) - 0xAC00, last = c >= 0 && c < 11172 ? c % 28 : 0;
  return T(last === 0 || last === 8 ? 'route.toRo' : 'route.toEuro').replace('{s}', s);
}
function routeStationTip(m, n) {
  if (n.id === m.start) return T('eve.mapStart');
  if (n.id === m.goal) return T('eve.mapEnd');
  return Tk('station', n.station) + ' · ' + Tk('station', n.station + '.desc') + '\n' + Tk('zone', n.zone) + ' · ' + Tk('zone', n.zone + '.desc');
}
function routeStopLines(id, day) {   // the two short lines of a station in the bottom strip
  const S = D.STATION[id];
  if (id === 'tank') return [T('route.tank.a'), T(S.repairMul === 0.5 ? 'route.tank.half' : 'route.tank.off').replace('{n}', S.days).replace('{p}', Math.round((1 - S.repairMul) * 100))];
  if (id === 'market') return [T('route.market.a'), T('route.market.b').replace('{n}', S.days).replace('{a}', D.SHOP.cardsPerDay).replace('{b}', D.SHOP.cardsPerDay + S.extraCards)];
  if (id === 'mine') return [T('route.mine.a').replace('{n}', S.scrapBase + S.scrapPerDay * day), T('route.mine.b').replace('{n}', S.days).replace('{p}', Math.round((S.countMul - 1) * 100))];
  if (id === 'signal') return [T('route.signal.a').replace('{p}', Math.round(S.keyMul * 100)), T('route.signal.b').replace('{n}', C.signalAhead(day))];
  return [T('route.green.a'), T('route.green.b')];
}
function routeStrip(v) {
  const m = v.m, n = v.sel ? m.nodes[v.sel] : null;
  const today = m.curRow * D.SEG_DAYS;
  const bossDay = Object.keys(D.BOSS_DAYS).map(Number).sort(function (a, b) { return a - b; }).filter(function (d) { return d > today; })[0];
  let h = '';
  if (n) {
    const pct = Math.round((D.ZONES[n.zone].pearlMul - 1) * 100), lines = routeStopLines(n.station, n.row * D.SEG_DAYS);
    h += '<div class="rpic" style="background-image:url(assets/route/z_' + n.zone + '.png)"' + tipAttr(Tk('zone', n.zone + '.desc')) + '></div>' +
      '<div class="rtxt rzone"' + tipAttr(Tk('zone', n.zone + '.desc')) + '><b>' + esc(Tk('zone', n.zone)) + '</b><span>' + esc(Tk('route.zone', n.zone)) + '</span>' +
      (pct > 0 ? '<span class="g">' + esc(T('route.scrap').replace('{n}', pct)) + '</span>' : '') + '</div><i class="sep"></i>' +
      '<i class="rsico" style="' + routeIconCss(window.I4ROUTEMAP.ICON[n.station], 2) + ';--st:' + window.I4ROUTEMAP.ICON[n.station] + '"></i>' +
      '<div class="rtxt rstop"' + tipAttr(Tk('station', n.station + '.desc')) + '><b>' + esc(Tk('station', n.station)) + '</b><span>' + esc(lines[0]) + '</span><span class="g">' + esc(lines[1]) + '</span></div><i class="sep"></i>';
  } else h += '<div class="rask">' + esc(T('route.pick')) + '</div><i class="sep"></i>';
  if (bossDay) {
    const boss = D.BOSS_DAYS[bossDay];
    h += '<i class="rboss ' + boss + '"></i>' +
      '<div class="rtxt rbossname"><b>' + esc(Tk('boss', boss)) + '</b><span>' + esc(T('route.boss').replace('{n}', bossDay)) + '</span></div>';
  }
  return h;
}
function routeBarHtml(L) {
  const first = L.days[0], last = L.days[L.days.length - 1];
  let h = '<div class="rband" style="' + routeAtPx({ x: first.x, y: first.y, w: last.x + last.w - first.x, h: first.h }) + '"></div>';
  const unit = (last.x + last.w - first.x) / L.days.length, bosses = L.days.filter(function (d) { return d.boss; }).length;
  let x = first.x;
  for (const d of L.days) {
    const w = !PHONE || !bosses ? d.w : unit * (d.boss ? 1.2 : (L.days.length - 1.2 * bosses) / (L.days.length - bosses));
    h += '<div class="rday ' + d.cls + (d.boss ? ' boss' : '') + '" style="' + routeAtPx({ x: x, y: d.y, w: w, h: d.h }) + '"><b>' + esc(d.span) + ' <span>' + esc(d.tag) + '</span></b>' +
      '<em>' + '<i></i>'.repeat(D.SEG_DAYS) + '</em></div>';
    x += w;
  }
  return h;
}
function viewRoute() {
  const v = routeView, m = v.m, L = window.I4ROUTEMAP.layout(m, v.sel, T);
  let h = '<div class="rmap' + (v.sel ? '' : ' waiting') + '">';
  h += routeBarHtml(L);
  for (const r of L.small) h += '<div class="rland z-' + r.zone + '" style="' + routeAtPx(r) + '">' + esc(r.text) + '</div>';
  for (const r of L.ribbons) h += '<div class="rrib z-' + r.zone + '" data-act="routePick" data-arg="' + r.id + '"' + tipAttr(Tk('zone', r.zone + '.desc')) + ' style="' + routeAtPx(r) + '">' + esc(r.text) + '</div>';
  for (const n of L.nodes) {
    const pick = m.can.indexOf(n.id) >= 0 ? ' data-act="routePick" data-arg="' + n.id + '"' : '';
    const at = pick + tipAttr(routeStationTip(m, n)) + ' style="';
    h += '<div class="ric ' + n.cls + ' s-' + n.state + (n.big ? ' big' : '') + '"' + at + routeAtPx(n.pic) + ';' + routeIconCss(n.icon, n.big ? 2 : 1) + ';--st:' + n.icon + '"></div>';
    if (n.label) h += '<div class="rname ' + n.cls + '"' + at + routeAtPx(n.label) + '">' + esc(n.label.text) + '</div>';
  }
  const id = v.run.heroId;
  h += '<div class="rpin" style="' + routeAtPx(L.pin) + '">' + faceThumb(id, 44) + '<s></s></div>';
  h += '<div class="rlegend" style="left:' + L.legend.x + 'px;top:' + L.legend.y + 'px">' + L.legend.text.map(function (s, i) {
    return '<span><i class="' + ['past', 'sel', 'can'][i] + '"></i>' + esc(s) + '</span>';
  }).join('') + '</div>';
  h += '<div class="rstrip" style="' + routeAtPx(L.strip) + '">' + routeStrip(v) + '</div>';
  const to = v.sel ? '<span>' + esc(routeTo(v.sel === m.goal ? T('eve.mapEnd') : Tk('station', m.nodes[v.sel].station))) + '</span>' : '';
  h += '<div class="uik">' + btn('closeOv', T('night.go.back'), 'rback') +
    '<button class="main rgo" data-act="routeGo"' + (v.sel ? '' : ' disabled') + '><b>' + esc(v.sel ? T('route.goDays').replace('{n}', D.SEG_DAYS) : T('night.depart')) + '</b>' + to + '</button></div>';
  return h + '</div>';
}

function treeMapHtml(td, from, arrived) {
  const max = D.TREE.max, pc = function (n) { return Math.round(n / max * 1000) / 10; };
  const nu = C.nextUnlock(td);
  let h = '<div class="tmap garden"><div class="gd-head"><span>' + esc(T('eve.treeOf')) + ' <b>' + td + '</b> / ' + max + esc(T('eve.treeDay')) + '</span>' +
    (arrived ? '' : '<em>' + esc(T('garden.arriveOnly')) + '</em>') + '</div><div class="gd-bar"><i class="gd-fill" style="width:' + pc(td) + '%"></i>' +
    (from < td ? '<i class="gd-new" style="left:' + pc(from) + '%;width:' + pc(td - from) + '%"></i>' : '');
  for (const f of D.TREE_UNLOCK_LIST) {
    h += '<span class="gd-flag' + (f[0] <= td ? ' on' : '') + (f[0] >= max ? ' end' : '') + '" style="left:' + pc(f[0]) + '%"><i></i><b>' + esc(Tk('garden.flag', f[1])) + '</b></span>';
  }
  const next = nu ? Tk('garden.next', nu.keys[0]).replace('{n}', nu.at - td) : T('eve.treeAll');
  return h + '</div><div class="gd-next">' + esc(next) + '</div></div>';
}

function hubOpen() { return C.hubOpen(village); }
const HUB_GLYPH = {
  log: ['.######.', '.#....#.', '.#.##.#.', '.#....#.', '.#.##.#.', '.#....#.', '.######.', '........'],
  gear: ['...##...', '.#.##.#.', '..####..', '###..###', '###..###', '..####..', '.#.##.#.', '...##...'],
  home: ['...##...', '..####..', '.######.', '########', '.##..##.', '.##..##.', '.##..##.', '........'],
  lock: ['..####..', '.##..##.', '.##..##.', '########', '###..###', '###..###', '########', '........'],
  check: ['........', '.......#', '......##', '#....##.', '##..##..', '.####...', '..##....', '........'],
};
function hubGlyph(id, size) {
  let d = '';
  HUB_GLYPH[id].forEach(function (row, y) { for (let x = 0; x < 8; x++) if (row[x] === '#') d += 'M' + x + ' ' + y + 'h1v1h-1z'; });
  return '<svg class="vglyph" viewBox="0 0 8 8" width="' + size + '" height="' + size + '" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
}
function eveButtons() {
  const saved = C.loadRun(store());
  let h = '<div class="vmini"><button data-act="hubLog">' + hubGlyph('log', 20) + '<span>' + esc(T('eve.log')) + '</span></button>' +
    '<button data-act="settings">' + hubGlyph('gear', 20) + '<span>' + esc(T('pause.settings')) + '</span></button>' +
    '<button data-act="title">' + hubGlyph('home', 20) + '<span>' + esc(T('eve.home')) + '</span></button></div>';
  if (saved) {
    const s = saved.state;
    h += '<button class="vgo" data-act="continue"><span><b>' + esc(T('eve.continue')) + '</b><span class="sub">' +
      esc(T('eve.continueAt').replace('{d}', s.day).replace('{z}', Tk('zone', C.zoneOf(s, s.day)))) + '</span></span></button>';
    h += btn('newAsk', T('title.new'), 'vnew');
  } else {
    const trip = T('eve.trip').replace('{n}', (village.runs || 0) + 1).replace('{days}', D.DAYS_TOTAL).replace('{k}', D.STATION_STOPS.length);
    h += '<button class="vgo" data-act="evedepart"><span><b>' + esc(T('eve.depart')) + '</b><span class="sub">' + esc(trip) + '</span></span></button>';
  }
  return h + eveBuyHtml();
}
function eveBuyHtml() {
  if (!hubOpen()) return '';
  const sh = village.shells || 0;
  const one = function (act, label, can) { return '<button data-act="' + act + '">' + esc(label) + (can ? '<i class="vdot"></i>' : '') + '</button>'; };
  const skill = sh >= D.SKILL_PRICE && D.HERO_ORDER.some(function (id) { return C.heroOpen(village, id) && !((village.skillLv || {})[id] >= 3); });
  const goods = D.BUNDLE_ORDER.some(function (k) { return (village.bundles || []).indexOf(k) < 0 && (village.freeBundle > 0 || sh >= D.BUNDLE_PRICE); });
  return '<div class="vbuy">' + one('eveSkills', T('eve.skills'), skill) + one('eveGoods', T('eve.goods'), goods) + '</div>';
}
function hubCanBuy(id) {
  const sh = village.shells || 0;
  if (statIds(id).some(function (s) { const c = C.statCost(village, s); return c !== null && c <= sh; })) return true;
  if (hubCanHire(id)) return true;
  if (D.FACILITIES[id].base) return false;
  const cost = C.buildCost(village, id);
  return cost !== null && cost <= sh;
}
function hubCanHire(id) { return id === 'fire' && D.HERO_PAID.some(function (h) { return !C.heroOpen(village, h) && C.heroPrice(village) <= (village.shells || 0); }); }
function hubBare(id) { return !D.FACILITIES[id].base && !(village.fac[id] > 0); }   // not built yet
function hubButton(id, open, here) {
  const bare = hubBare(id), cost = bare && open ? C.buildCost(village, id) : null, lv = D.FACILITIES[id].base ? 0 : (village.fac[id] || 0);
  return '<button class="vtile' + (bare ? ' bare' : '') + (here ? ' here' : '') + '" data-act="hubGo" data-arg="' + id + '" data-hub="' + id + '"' + (open ? '' : ' disabled') + '>' +
    '<span class="vwin"><span class="vic">' + iconHtml('fac', id) + '</span>' + (open ? '' : '<i class="vlock">' + hubGlyph('lock', 24) + '</i>') +
    (open && hubCanBuy(id) ? '<i class="vsprout"></i>' : '') + '</span>' +   // a red dot at the picture's corner: something here can be bought (built, raised, hired)
    '<span class="vname">' + esc(Tk('eve.tile', id)) + '</span>' +
    (open ? '' : '<span class="vwhen">' + esc(T('eve.afterFirst')) + '</span>') +
    (cost !== null ? '<span class="vcost' + (cost > (village.shells || 0) ? ' far' : '') + '"' + tipAttr(T('eve.cost') + ' ' + cost) + '><span>' + esc(T('eve.build')) + '</span>' + TICKET_ICO + '<b>' + cost + '</b></span>' : '') +
    (open && lv > 0 ? '<i class="vlv">' + lv + esc(T('eve.level')) + '</i>' : '') + '</button>';
}
function eveNote() {
  if (eveMsg) return '<div class="vnote' + (eveOk ? ' on' : '') + '">' + esc(eveMsg) + '</div>';
  return village.runs === 1 ? '<div class="vnote on">' + esc(T('eve.opened')) + '</div>' : '';
}
function hubLineHtml() {
  const saved = C.loadRun(store()), total = D.DAYS_TOTAL, td = C.treeDaysOf(village);
  const day = saved ? clamp(saved.state.day, 1, total) : 1;
  const at = function (d) { return Math.round((total - d) / (total - 1) * 1000) / 10 + '%'; };   // 1-01 (83): 푸른골 left, 금고역 right
  const gone = Math.round((day - 1) / (total - 1) * 1000) / 10 + '%';
  let h = '<div class="vline" title="' + esc(T('eve.treeOf') + ' ' + td + T('eve.treeDay') + ' / ' + D.TREE.max + T('eve.treeDay')) + '"><em>' + esc(T('eve.mapEnd')) + '</em><span class="vrail">' +
    '<i class="done" style="width:' + gone + '"></i>' + (td > 0 ? '<i class="tree" style="width:' + Math.round(td / D.TREE.max * 1000) / 10 + '%"></i>' : '');
  for (const d of D.STATION_STOPS) h += '<i class="stop' + (d < day ? ' past' : '') + '" style="left:' + at(d) + '"></i>';
  return h + '<i class="vtrain" style="left:' + at(day) + '"><i></i></i></span><em>' + esc(T('eve.mapStart')) + '</em></div>';
}
const HUB_ROOMS = ['workshop', 'yard', 'farm', 'sail'];   // the rooms that change something (the sleeping car, signal post and engine room only tell)
function viewRooms() {
  let h = '';
  for (const id of HUB_ROOMS) {
    const base = !!D.FACILITIES[id].base, lv = village.fac[id] || 0, cost = base ? null : C.buildCost(village, id);
    let pips = '';
    if (!base) for (let i = 1; i <= D.FAC_MAX_LEVEL; i++) pips += '<i class="' + (i <= lv ? 'on' : '') + '"></i>';
    h += '<div class="room"><span class="m4-ic">' + iconHtml('fac', id) + '</span>' +
      '<span class="m4-name"><b>' + esc(Tk('fac', id)) + '</b><small>' + esc(base ? T('eve.roomWall') : Tk('fac', id + '.desc')) + '</small></span>' +
      '<span class="m4-pips"' + (base ? '' : ' aria-label="' + esc(T('shop.level') + lv + ' / ' + D.FAC_MAX_LEVEL) + '"') + '>' + pips + '</span>' +
      (cost === null ? '<span class="m4-price"></span>' : '<span class="m4-price' + (village.shells < cost ? ' short' : '') + '"' + tipAttr(T('eve.shells')) + '>' + TICKET_ICO + '<b>' + cost + '</b></span>') +
      btn('hubRoom', T('eve.roomOpen'), cost === null || village.shells < cost ? '' : 'main', id) + '</div>';
  }
  return winHtml('rooms', esc(T('eve.rooms')), h + '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>', tokenChip(), T('eve.roomsDesc'));
}
function viewNewAsk() {
  return winHtml('ask', esc(T('eve.newAsk')),
    '<div class="m4-note">' + esc(T('eve.newAskNote')) + '</div>' +
    '<div class="m4-two"><button class="warn" data-act="new">' + esc(T('eve.newYes')) + '</button>' + btn('newCancel', T('eve.newNo'), 'main') + '</div>');
}
function viewEveBar() {
  const open = hubOpen(), here = hubCarAt(street.x);
  let h = '<div class="uik vhub"><div class="vtop"></div><div class="vsign">' + esc(T('eve.title')) + '</div>' + hubLineHtml() +
    '<div class="vwallet"' + tipAttr(T('eve.shells')) + '>' + TICKET_ICO + '<b>' + (village.shells || 0) + '</b></div>';
  h += eveNote() + '<div class="vrow">' + HUB_TILES.map(function (id) { return hubButton(id, open, here === id); }).join('') + '</div>';
  return h + eveButtons() + '</div>';
}
function viewLog() {
  const td = C.treeDaysOf(village), nu = C.nextUnlock(td), max = D.TREE.max;
  const tile = function (label, val, unit) { return '<div class="m4-tile"><span>' + esc(label) + '</span><b>' + esc(val) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</b></div>'; };
  const next = nu ? '<span>' + esc(T('eve.treeNext')) + '</span>' + iconHtml('misc', 'tree') + '<b>' + nu.at + esc(T('eve.treeDay')) + '</b><em>▸</em>' +
      iconHtml('misc', 'seedbox') + '<b>' + esc(nu.keys.map(function (k) { return T(k); }).join(', ')) + '</b>'
    : '<span>' + esc(T('eve.treeNext')) + '</span><b>' + esc(T('eve.treeAll')) + '</b>';
  return winHtml('log', esc(T('eve.logTitle')),
    '<div class="m4-tiles">' + tile(T('eve.runs'), village.runs || 0, '') + tile(T('eve.best'), Math.min(village.best.day || 0, D.DAYS_TOTAL), T('hud.day')) +
      tile(T('eve.arrivals'), village.best.arrivals || 0, '') + '</div>' +
    '<div class="m4-tree"><div class="top">' + iconHtml('misc', 'tree') + '<span>' + esc(T('eve.treeOf')) + '</span><b>' + td + '<small> / ' + max + esc(T('eve.treeDay')) + '</small></b></div>' +
      '<div class="m4-bar"><i style="width:' + Math.round(Math.min(td, max) / max * 100) + '%"></i>' + (nu ? '<u style="left:' + Math.round(nu.at / max * 100) + '%"></u>' : '') + '</div></div>' +
    '<div class="m4-next">' + next + '</div>' +
    '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>');
}

function statIds(room) { return D.STATS.order.filter(function (id) { return D.STATS.list[id].room === room; }); }
function statShow(id, lv) {
  if (id === 'wall') {
    const st = C.newRun(1, tune, village);
    st.hero.stats = C.cleanStats(village.stats); st.hero.stats.wall = lv;
    return String(C.wallMax(st));
  }
  const d = Math.round(D.STATS.list[id].step * lv * 100);
  return (id === 'reload' ? 100 - d : 100 + d) + '%';
}
const STAT_PIC = { dmg: 'rifle', rate: 'pistol', reload: 'shotgun', mag: 'harpoon' };
function statCardsHtml(room) {
  const ids = statIds(room);
  const stats = C.cleanStats(village.stats), at = D.STATS.bonusAt, max = D.STATS.costs.length;
  let h = '<div class="st-grid' + (ids.length === 1 ? ' one' : '') + '">';
  for (const id of ids) {
    const lv = stats[id], cost = C.statCost(village, id), short = cost !== null && village.shells < cost;
    let cells = '';
    for (let i = 1; i <= max; i++) cells += '<b class="' + (i <= lv ? 'on' : '') + (i === at ? ' mark' : '') + '"></b>';
    const gun = artUiOn && STAT_PIC[id];
    const pic = iconHtml('stat', id) || (gun ? '<i class="spic" style="background-image:' + cssPic(D, D.ART.gunIcon[gun]) + '"></i>' : '');
    h += '<div class="st-card"><div class="body"><div class="top"><span class="name">' + esc(Tk('stat', id)) + '</span><span class="s">' + esc(T('equip.lv')) + lv + ' / ' + max + '</span></div>' +
      '<div class="mid"><div class="val">' + statShow(id, lv) + (cost === null ? '' : '<small>→</small><em>' + statShow(id, lv + 1) + '</em>') + '</div>' +
      pic + '</div>' +
      '<div class="cells">' + cells + '</div>' +
      '<div class="s bonus' + (lv >= at ? ' plus' : '') + '"' + tipAttr(Tk('stat', id + '.bonus')) + '>' +
        esc(statBonusLine(id, lv >= at)) + '</div>' +
      (cost === null ? '<div class="maxed">' + esc(T('stat.max')) + '</div>'
        : '<button data-act="buyStat" data-arg="' + id + '" class="' + (short ? 'lack' : 'main') + '"' + (short ? ' disabled' : '') + '>' + esc(T('stat.up')) + TICKET_ICO + '<b>' + cost + '</b></button>') +
      '</div>' + (ids.length === 1 && artUiOn ? '<i class="sroom" style="background-image:url(assets/hub/room_' + room + '.png)"></i>' : '') + '</div>';
  }
  return h + '</div>';
}
function statBonusLine(id, on) {
  const own = D.TEXT['stat.' + id + '.bonus.short'] || Tk('stat', id + '.bonus'), br = own.indexOf('\n');
  if (br >= 0) return on ? T('stat.bonusOn') + own.slice(br) : own;
  return T(on ? 'stat.bonusOn' : 'stat.bonus') + ': ' + own;
}
function viewStats(id) {
  return winHtml('stats' + (statIds(id).length === 1 ? ' one' : ''), esc(Tk('fac', id)),
    statCardsHtml(id) +
    '<div class="msg' + (eveOk ? ' ok' : '') + '">' + esc(eveMsg) + '</div>' +
    '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>', tokenChip(), T('stat.sub'));
}

function heroUnlockHtml() {
  const price = C.heroPrice(village);
  let h = '<div class="m4-sub"' + tipAttr(T('eve.heroUnlock')) + '>' + esc(T('eve.heroUnlock.short')) + '</div>';
  for (const id of ['puncta'].concat(D.HERO_PAID)) {   // puncta costs nothing: she is here from the day the cars open
    const who = D.HEROES[id], open = C.heroOpen(village, id), short = price - village.shells;
    h += '<div class="line who hrow">' + faceThumb(id, 48) + '<span>' + esc(who.name) + '<span class="note">' + heroSkillsHtml(id) + '</span></span>' +
      (open ? '<span class="small plus">' + esc(T('eve.heroDone')) + '</span>'
        : '<span' + tipAttr(short > 0 ? T('eve.heroShort').replace('{n}', short) : '') + '>' +
          '<button data-act="unlockHero" data-arg="' + id + '"' + (short > 0 ? ' class="lack" disabled' : '') + '>' + esc(T('eve.heroOpen.short')) + TICKET_ICO +
          '<b>' + price + '</b></button></span>') + '</div>';
  }
  return h;
}

function viewSkills() {
  const who = C.heroOpen(village, skillWho) ? skillWho : D.HERO_DEFAULT;
  const lv = (village.skillLv && village.skillLv[who]) || 0, one = KIT.skillOf(who, 1), two = KIT.skillOf(who, 2);
  const short = D.SKILL_PRICE - (village.shells || 0);
  let h = '<div class="sh-tabs">' + D.HERO_ORDER.map(function (id) {
    return '<button class="sh-tab' + (id === who ? ' on' : '') + '" data-act="skillWho" data-arg="' + id + '"' + (C.heroOpen(village, id) ? '' : ' disabled') + '>' +
      faceThumb(id, 44) + '<span>' + esc(D.HEROES[id].name) + '</span></button>';
  }).join('') + '</div><div class="sh-cards">';
  [[two.name, '', two.desc, two.icon], [one.name, one.desc, one.up.desc, one.icon], [two.name, '', two.up.desc, two.icon]].forEach(function (c, i) {
    const foot = lv > i ? '<span class="built">' + esc(T('skill.done')) + '</span>'
      : lv === i ? '<button class="' + (short > 0 ? 'lack' : 'main') + '" data-act="buySkill" data-arg="' + who + '"' + (short > 0 ? ' disabled' : '') + '>' + esc(T('skill.buy')) + TICKET_ICO + '<b>' + D.SKILL_PRICE + '</b></button>'
      : '<span class="later">' + esc(T('skill.later')) + '</span>';
    h += '<div class="sh-card' + (lv === i ? ' next' : lv > i ? ' done' : ' far') + '"><em>' + esc(Tk('skill', 'step' + (i + 1))) + '</em>' + tileHtml(c[3]) + '<h3>' + esc(c[0]) + '</h3>' +
      (c[1] ? '<p class="base">' + esc(c[1]) + '</p>' : '') + '<p>' + esc(c[2]) + '</p><div class="sh-foot">' + foot + '</div></div>';
  });
  return winHtml('shopw skills', esc(T('eve.skills')), h + '</div><div class="msg' + (eveOk ? ' ok' : '') + '">' + esc(eveMsg) + '</div>' +
    '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>', tokenChip());
}

function viewGoods() {
  const have = village.bundles || [], free = village.freeBundle > 0, short = free ? 0 : D.BUNDLE_PRICE - (village.shells || 0);
  let h = '<div class="m4-note">' + esc(T(free ? 'goods.free' : 'goods.note')) + '</div><div class="sh-cards">';
  D.BUNDLE_ORDER.forEach(function (k) {
    const b = D.BUNDLES[k], got = have.indexOf(k) >= 0;
    const part = function (label, names) { return names.length ? '<em>' + esc(T(label)) + '</em><p>' + names.map(esc).join('<br>') + '</p>' : ''; };
    const foot = got ? '<span class="built">' + esc(T('goods.have')) + '</span>'
      : '<button class="' + (short > 0 ? 'lack' : 'main') + '" data-act="buyBundle" data-arg="' + k + '"' + (short > 0 ? ' disabled' : '') + '>' +
        (free ? esc(T('goods.pick')) : esc(T('goods.buy')) + TICKET_ICO + '<b>' + D.BUNDLE_PRICE + '</b>') + '</button>';
    h += '<div class="sh-card' + (got ? ' done' : ' next') + '"><h3>' + esc(b.name.replace(' 묶음', '')) + '</h3>' +
      part('goods.gear', b.names) + part('goods.passive', b.passives.map(function (id) { return D.CHARMS[id].name; })) + '<div class="sh-foot">' + foot + '</div></div>';
  });
  return winHtml('shopw goods', esc(T('eve.goods')), h + '</div><div class="msg' + (eveOk ? ' ok' : '') + '">' + esc(eveMsg) + '</div>' +
    '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>', tokenChip());
}

function fillCut(id, lv, text) {
  if (id !== 'yard') return text;
  const who = scene !== 'eve' && run && run.heroId ? run.heroId : startOpts ? startOpts.hero : village.lastHero;
  return text.replace('{p}', pct(C.heroChargeCut(lv, C.heroPickable(village, who) ? who : D.HERO_DEFAULT)));
}
function lvLinesHtml(id, text) {
  return text.split(' · ').map(function (part, i, all) {
    const head = i === 0 && all.length > 1 ? ' head' : '';
    let body = esc(part);
    if (id === 'farm') body = body.replace(/고철 \+\d+/g, function (m) { return '<b>' + iconHtml('misc', 'scrap') + m + '</b>'; });
    return '<span class="one' + head + '">' + body + '</span>';
  }).join('');
}
function viewBuild() {
  const id = facPanel;
  const f = D.FACILITIES[id];
  if (f.base && statIds(id).length) return viewStats(id);
  let h = '';
  if (f.base) {
    h += '<div class="m4-note">' + esc(T('eve.base')) + '</div>';
  } else {
    const lv = village.fac[id] || 0, cost = C.buildCost(village, id);
    h += '<div class="m4-lvs">';
    (f.lvDesc || []).forEach(function (d, i) {
      const full = fillCut(id, i + 1, Tk('fac', id + '.lv' + (i + 1)));
      let foot;
      if (lv > i) foot = '<span class="built">' + esc(T('eve.built')) + '</span>';
      else if (lv === i && cost !== null) {
        const lack = village.shells < cost;
        foot = '<span class="buy"' + tipAttr(lack ? T('eve.heroShort').replace('{n}', cost - village.shells) : '') + '>' +
          '<button class="' + (lack ? 'lack' : 'main') + '" data-act="build" data-arg="' + id + '"' + (lack ? ' disabled' : '') + '>' +
          esc(T('eve.build')) + TICKET_ICO + '<b>' + cost + '</b></button></span>';
      } else foot = '<span class="later">' + esc(T('shop.level') + i + ' →') + '</span>';
      h += '<div class="m4-lv' + (lv === i ? ' next' : lv > i ? ' done' : ' far') + '"' + tipAttr(full) + '><h3>' + esc(T('shop.level') + (i + 1)) + '</h3>' +
        '<span class="pic">' + iconHtml('fac', id) + '</span><div class="what">' + lvLinesHtml(id, fillCut(id, i + 1, D.TEXT['fac.' + id + '.lv' + (i + 1) + '.short'] || full)) + '</div>' + foot + '</div>';
    });
    h += '</div>';
  }
  if (id === 'fire') h += heroUnlockHtml();
  h += '<div class="msg' + (eveOk ? ' ok' : '') + '">' + esc(eveMsg) + '</div>';
  h += '<div class="m4-foot mid">' + btn('closeOv', T('ui.close')) + '</div>';
  return winHtml('build' + (id === 'fire' ? ' fire' : ''), esc(Tk('fac', id)), h, tokenChip(), Tk('fac', id + '.desc'));
}

function viewPlant() {   // 12-26: nothing covers the field; the trees are counted on a row of places beside the line
  const tr = finalResult && finalResult.tree; if (!tr) return '';
  const max = D.TREE.max, x0 = 148, step = 33, shown = D.PLANT.count(plantT, tr);
  let row = '';
  for (let i = 0; i < max; i++) {   // 1-01 (83): planted from the far end, 푸른골 (left), towards the depot (right)
    const x = x0 + i * step, planted = i < shown, fresh = planted && i >= tr.before;
    row += planted ? (fresh ? '<i class="glow" style="left:' + (x - 24) + 'px"></i>' : '') + '<i class="tree" style="left:' + (x - 10) + 'px"></i>' :
      '<i class="hole" style="left:' + (x + 10) + 'px"></i>';
  }
  let open = '';
  for (const k of tr.unlocks || []) {
    if (k === 'unlock.ending') continue;
    open += '<div class="money"><b>' + esc(T('plant.unlock')) + '</b>' + (k.indexOf('box') > 0 ? iconHtml('misc', 'seedbox') : '') + '<span>' + esc(T(k)) + '</span></div>';
  }
  return '<div class="plant uik plant4" data-act="plantSkip">' +
    '<h1><i class="p4-sprout"></i>' + esc(T('plant.title')) + '<i class="p4-sprout flip"></i></h1>' +
    '<div class="p4-count"' + tipAttr(T('plant.why') + '\n' + T('plant.skip')) + '>' + esc(T('plant.gain')) + '<b>' + D.PLANT.count(plantT, tr) + '</b><span>/ ' + max + ' ' + esc(T('eve.treeDay')) + '</span></div>' +
    '<div class="p4-row"><i class="p4-bar" style="left:' + (x0 - 6) + 'px;width:' + (step * max + 6) + 'px"></i>' + row +
    '<span class="a">' + esc(T('title.to')) + '</span><span class="b" style="left:' + (x0 + step * max + 22) + 'px">' + esc(T('title.village')) + '</span></div>' +
    (open ? '<div class="p4-open">' + open + '</div>' : '') +
    '<div class="p4-skip">' + esc(T('plant.skip')) + '</div>' +
    '</div>';
}
const END_PAL = { g: '#4f9e4a', G: '#8fd46a', d: '#2f6b3a', y: '#ffe27a', w: '#fff6e0', p: '#ffb7c9' };
const END_TUFT = ['..g...G..', '.gg.g.Gg.', 'ggdggdggg'];
const END_FLOWER = ['.p.', 'pyp', '.p.', '.g.', '.g.'];
const END_DAISY = ['.w.', 'wyw', '.w.', '.g.'];
function endPx(x, y, k, rows) {
  const w = rows[0].length, h = rows.length;
  let r = '';
  rows.forEach((line, j) => { for (let i = 0; i < w; i++) if (END_PAL[line[i]]) r += '<rect x="' + i + '" y="' + j + '" width="1.02" height="1.02" fill="' + END_PAL[line[i]] + '"/>'; });
  return '<svg class="px" style="left:' + x + 'px;top:' + y + 'px" width="' + w * k + '" height="' + h * k + '" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges">' + r + '</svg>';
}
const END_PICS = {
  pot: ['assets/station3d/pot_broadleaf.png', 54, 62], vineA: ['assets/station3d/vine_hang_a.png', 19, 84], vineB: ['assets/station3d/vine_hang_b.png', 32, 72], vineC: ['assets/station3d/vine_hang_c.png', 31, 64] };
function endPic(name, x, foot, k, flip) {   // placed by the middle of the foot
  const p = END_PICS[name];
  return '<img class="pic" alt="" src="' + p[0] + '" width="' + p[1] * k + '" height="' + p[2] * k + '" style="left:' + Math.round(x - p[1] * k / 2) + 'px;top:' + (foot - p[2] * k) + 'px' + (flip ? ';transform:scaleX(-1)' : '') + '">';
}
function endBed(x, foot, k, n, rnd) {   // a bed of the flower field: n flowers over tufts, the foot at the bottom middle
  const at = [];
  for (let i = 0; i < n; i++) at.push([Math.round(x + (rnd() - 0.5) * n * 3.2 * k), Math.round(foot - 5 * k - rnd() * 9 * k), rnd() < 0.55 ? END_FLOWER : END_DAISY]);
  let h = at.sort((a, b) => a[1] - b[1]).map((f) => endPx(f[0], f[1], k, f[2])).join('');
  for (let dx = -n * 1.6 * k; dx < n * 1.6 * k; dx += 8 * k) h += endPx(Math.round(x + dx), foot - 3 * k, k, END_TUFT);
  return h;
}
function endSceneHTML() {
  let seed = 7, h = '';
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) h += endPx(Math.round(rnd() * 1260), 546 + Math.round(rnd() * 12), 3, END_TUFT);
  for (let i = 0; i < 64; i++) {
    const x = Math.round(rnd() * 1260), y = 570 + Math.round(rnd() * 132);
    h += endPx(x, y, 3, rnd() < 0.5 ? END_FLOWER : END_DAISY);
  }
  [8, 70, 150, 232, 318, 356, 906, 950, 1030, 1122, 1196, 1240].forEach((x, i) => {
    h += endPic(['vineA', 'vineB', 'vineC'][i % 3], x, 70 + [84, 72, 64][i % 3] * 2 - (i % 4) * 14, 2, i % 2 === 1);
  });
  [[74, 668, 4, 16], [214, 692, 4, 12], [330, 682, 3, 9], [420, 708, 3, 7], [868, 704, 3, 7], [964, 674, 3, 10], [1086, 702, 3, 10], [1204, 664, 4, 16]].forEach((b) => { h += endBed(b[0], b[1], b[2], b[3], rnd); });
  h += endPic('pot', 368, 512, 1.5) + endPic('pot', 800, 512, 1.5);
  for (let i = 0; i < 46; i++) h += '<i class="petal' + (i % 3 ? '' : ' cream') + '" style="left:' + (i * 173) % 1260 + 'px;top:' + (60 + (i * 89) % 470) + 'px;transform:rotate(' + (i * 37) % 180 + 'deg)"></i>';
  return h;
}

function viewEnding() {   // 12-26: spring has reached the underground station; its name hangs as a station sign
  const title = T('ending.title').split(', ');
  const lines = T('ending.text').split('. ').map((s) => (/[.!]$/.test(s) ? s : s + '.'));
  return '<div class="ov uik end4">' +
    '<svg class="e4-light" viewBox="0 0 1280 720" fill="#ffe7a8"><path opacity=".15" d="M120 0H250L601 720H380zM860 0H950L1153 720H1000z"/>' +
    '<path opacity=".11" d="M330 0H400L639 720H520zM1080 0H1220L1348 720H1110z"/></svg><div class="e4-meadow"></div>' + endSceneHTML() +
    '<i class="e4-chain c1"></i><i class="e4-chain c2"></i>' +
    '<div class="e4-sign"><span>' + esc(title[0]) + '</span><h1>' + esc(title[1] || '') + '</h1><i class="p4-sprout"></i><i class="e4-line"></i></div>' +
    '<div class="e4-text">' + lines.map((s) => '<p>' + esc(s) + '</p>').join('') + '</div>' +
    '<div class="e4-go">' + btn('endingOk', T('ending.ok') + ' \u25b8', 'main') + '</div>' +
    '</div>';
}

function finalDrop(who) {   // 1-01: a chest-up portrait is pushed down so its lower edge is the screen's edge, like the above-chest picture
  const p = whoPortrait(who), low = D.PORTRAIT_LOW[who];
  return p.ok && low ? 'margin-bottom:-' + (p.img.height - low) + 'px' : '';
}
function finalWhoHtml(fin) {   // v0.7.7: Arguta's portrait + one line left of the result window (not a dialogue scene)
  if (!TALK_ON) return '';
  const first = fin.outcome === 'arrive' && (village.best.arrivals || 0) <= 1;
  if (!finalResult.whoLine) finalResult.whoLine = first ? D.TALK_POOL.finalArrive[0] : I4S3.pickChat(D.TALK_POOL[fin.outcome === 'arrive' ? 'finalArrive' : 'finalFail'], lastChat.finalWho, Math.random);
  lastChat.finalWho = finalResult.whoLine;
  const ln = (D.TALK[finalResult.whoLine] || [])[0];
  if (!ln) return '';
  const b = bustOf(ln.who, I4S3.exprOf(ln.expr));
  const pt = b ? bustCrop(b, D.TALKFX.bustK, Math.floor(I4S3.BUST.cell * D.TALKFX.bustK), '', 'fw-bust')
    : '<img class="fw-img" src="assets/portraits/' + ln.who + '.png" alt="" style="' + finalDrop(ln.who) + '" onerror="this.style.display=\'none\'"><img class="fw-ex" alt="" style="display:none">';
  return '<div class="final-who" data-who="' + ln.who + '"><div class="fw-pt">' + pt + '</div>' +
    '<div class="fw-plate"><span>' + esc(Tk('who', ln.who)) + '</span></div><div class="fw-box">' + esc(ln.text) + '</div></div>';
}
function syncFinalWho() {   // the expression picture loads on its own: lay it on the portrait's face once it is there
  const w = ui.querySelector('.final-who'); if (!w) return;
  const ex = whoExpr(w.dataset.who, 'smile'), el = w.querySelector('.fw-ex'), im = w.querySelector('.fw-img');
  if (!ex || !el || !im || el.dataset.done) return;
  const k = im.naturalWidth ? im.clientWidth / im.naturalWidth : 1, f = ex.face;
  el.src = ex.img.src; el.style.cssText = 'display:block;left:' + (f[0] * k) + 'px;top:' + (f[1] * k) + 'px;width:' + (f[2] * k) + 'px;height:' + (f[3] * k) + 'px'; el.dataset.done = '1';
}
function viewFinal() {
  const fin = finalResult.final;
  const title = fin.outcome === 'arrive' ? T('final.titleArrive') : T('final.titleLose');
  const whoH = finalWhoHtml(fin);   // v0.7.7.1: while Arguta's line is up the placeholder summary text stays hidden (one text only)
  let h = '<div class="ov uik v5 v5-final' + (whoH ? ' fin-who' : '') + (fin.outcome === 'arrive' ? ' fin-arrive' : '') + '"><div class="panel uik-screen lines final"' + (fin.outcome === 'arrive' && !PHONE ? ' style="left:500px"' : '') + '>' +
    (artUiOn && fin.outcome === 'arrive' && BG.slots().ui.stamp ? '<i class="ic arrive-stamp" style="position:absolute;right:190px;top:2px;pointer-events:none;width:68px;height:70px;background:url(assets/ui/frame_stamp.png) 0 0/68px 70px;display:flex;align-items:center;justify-content:center"><b class="stamp-word" style="display:block;color:#a1111d;font-size:15px;line-height:1;font-weight:900;letter-spacing:0;white-space:nowrap;transform:rotate(-12deg)">' + esc(T('final.arrival')) + '</b></i>' : '') +
    '<h1>' + esc(title) + '</h1>' + (whoH ? '' : '<div class="small">' + esc(T(fin.text)) + '</div>') +
    (whoH && fin.outcome === 'arrive' ? '<div class="arrive-say">' + esc(T(fin.text)) + '</div>' : '<div class="gap"></div>');
  let reached = 0, chips = '';
  for (const l of fin.lines) {
    const shownN = l.key === 'final.days' ? Math.min(l.n, D.DAYS_TOTAL) : l.n;   // a day jump can count one day twice: never show more days than the road has
    if (l.key === 'final.days') reached = shownN;
    if (l.shells <= 0) continue;
    const full = T(l.key) + (l.key === 'final.arrival' || l.key === 'final.midBoss' || l.key === 'final.boxes' ? '' : ' ' + shownN) + '\n' + T('final.shells') + ' +' + l.shells;
    chips += '<span class="chip"' + tipAttr(full) + '><span>' + esc(D.TEXT[l.key + '.short'] || T(l.key)) + (l.mul ? ' \u00d7' + l.mul : '') + '</span>' + TICKET_ICO + '<b class="plus">+' + l.shells + '</b></span>';
  }
  h += '<div class="figs"><div class="fig"><span>' + esc(T('final.days')) + '</span><b>' + esc(T('final.daysN').replace('{n}', reached)) + '</b></div>' +
    '<div class="fig got"' + tipAttr(T('final.total')) + '><span>' + esc(T('final.total.short')) + '</span><em>' + TICKET_ICO_BIG + '<b class="money">+' + fin.shells + '</b></em></div></div>';
  const mins = Math.max(1, Math.round((fin.playSec || fin.battleSec || 0) / 60));   // v0.9a (15): one figure in minutes, not the two test clocks
  const given = !!finalResult.cancelled;   // 1-01 (18): kills and time stand in the facts row then
  if (given) h += stopFactsHtml(fin, mins);
  if (chips) h += '<div class="chips">' + chips + '</div>';
  h += '<div class="line havel"><span' + tipAttr(T('final.kills')) + '>' + (fin.kills && !given ? esc(T('final.kills.short')) + ' ' + fin.kills : '') + '</span>' +
    '<span class="have"' + tipAttr(T('final.have')) + '>' + esc(T('final.have.short')) + ' ' + TICKET_ICO + '<b class="money">' + village.shells + '</b></span></div>';
  const td = C.treeDaysOf(village), tree = finalResult.tree || { before: td, after: td };   // a run given up on day one has no tree
  h += treeMapHtml(tree.after, tree.before, fin.outcome === 'arrive');
  h += '<div class="row finfoot"><span class="small"' + tipAttr(T('final.time').replace('{n}', mins)) + '>' + (given ? '' : esc(T('final.time.short').replace('{n}', mins))) + '</span>' +
    btn('toEve', T('final.toEve'), 'main') + '</div>';
  return h + '</div>' + whoH + '</div>';
}
function stopFactsHtml(fin, mins) {
  const one = function (k, v) { return '<div><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; };
  return '<div class="stopfacts">' + one(T('final.stopDay'), finalResult.stopDay + T('hud.day')) + one(T('eve.diff'), Tk('eve', 'diff' + fin.boxes)) +
    one(T('final.kills.short'), String(fin.kills || 0)) + one(T('final.spent'), T('final.time.short').replace('{n}', mins)) + '</div>';
}

ui.addEventListener('click', function (e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  b.blur();
  Sound.press(b.dataset.act);   // a click, unless the button makes a sound of its own
  act(b.dataset.act, b.dataset.arg);
});
ui.addEventListener('pointerover', function (e) { const b = e.target.closest && e.target.closest('[data-hub]'); hubHover = b ? b.dataset.hub : null; });
ui.addEventListener('pointerleave', function () { hubHover = null; });

const tipBox = document.getElementById('tagtip');
let tipAt = null, tipText = '';   // the mouse in client coords (null = outside the window)
const hudTips = [];   // this frame's explained areas of the picture (stage coords)
function tipAttr(s) { return s ? ' data-tip="' + esc(s) + '"' : ''; }
function tipFor() {
  if (!tipAt || talk || !document.elementFromPoint) return '';
  const el = document.elementFromPoint(tipAt.clientX, tipAt.clientY);
  if (!el || !el.closest) return '';
  if (el === cv) {
    const p = toStage(tipAt);
    const t = hudTips.find(function (q) { return p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h; });
    return t ? t.s : '';
  }
  const d = el.closest('[data-tip]');
  return d ? d.getAttribute('data-tip') : '';
}
let tipWait = 0;
function tipShow() {   // once a frame: the screen under a still mouse can change too
  if (PHONE && tipWait-- > 0) return;
  tipWait = D.PHONE.tipEvery;
  const s = tipFor();
  if (s !== tipText) { tipText = s; tipBox.textContent = s; tipBox.style.display = s ? 'block' : 'none'; }
  if (!s) return;
  const p = toStage(tipAt), w = tipBox.offsetWidth || 0, h = tipBox.offsetHeight || 0;
  tipBox.style.left = Math.round(clamp(p.x + 16, 8, W - w - 8)) + 'px';
  tipBox.style.top = Math.round(p.y + 24 + h > H - 8 ? Math.max(8, p.y - h - 12) : p.y + 24) + 'px';
}

function toStage(ev) {
  const r = cv.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
const PAD_SKIP = '#ui, #tagtip, #pcard, #pskip, button, #cheat, #tune';   // a press on these is theirs
function cardUp() { const p = practicing() && window.I4PRACTICE.phase; return p === 'intro' || p === 'end'; }   // the practice card has the screen
function padOn() { return !!pad && fill.on && scene === 'battle' && !!battle && !battle.result && !overlay && !talk && !arriving() && !cardUp(); }
function phoneSpots() {
  if (!fill.on || !pad) return null;
  const s = pad.layout().spot, k = fill.k;
  return { top: fill.top, left: fill.left, k: k, load: s.load, stick: s.stick, gear: { x: (parseFloat(eqLeft) || fill.stickRight + 150) + 48 * k, y: fill.bottom - 6 - 44 * k } };
}
function padDrop() { if (pad) { pad.releaseAll(); input.fire = false; } }   // every finger counts as lifted
function padSync() {
  if (!pad) return;
  const on = padOn();
  if (on !== padShown) { padShown = on; if (!on) padDrop(); padView.show(on); document.body.classList.toggle('padfight', on); }
  if (!on) return;
  const h = battle.hero, reloading = h.reloadT > 0 && h.reloadTotal > 0;
  const sk = padSkill(1), sk2 = padSkill(2);
  pad.second(!!sk2);
  const L = pad.layout();
  padView.paint(pad.read(), { ammo: h.ammo[h.gun], mag: B.gunStats(battle).mag, reload: reloading ? 1 - h.reloadT / h.reloadTotal : -1 }, sk,
    L && window.I4TOUCH.covered(L.spot, battle.marks || [], bossPan()), sk2);
}
function padSkill(n) {
  const s = MV && MV.slot(battle, n);
  if (s) s.pic = function (c) { const keep = ctx; ctx = c; const ok = stIcon(s.icon, 0, 0, 80); ctx = keep; return ok; };
  return s;
}
function padAct(a) {
  if (!a) return;
  if (a.type === 'aim') { mouse.x = a.at.x; mouse.y = a.at.y; }
  else if (a.type === 'nudge') { mouse.x = clamp(mouse.x + a.dx, 0, W); mouse.y = clamp(mouse.y + a.dy, fill.top, H); }
  else if (a.type === 'reload') input.reload = true;
  else if (a.type === 'skill') input.skill = true;
  else if (a.type === 'skill2') input.skill2 = true;
  else if (a.type === 'pause' && canPause()) { overlay = 'pause'; resetInput(); renderUI(); }
}
window.addEventListener('pointerdown', function (ev) {
  padTap = false;
  if (!padOn() || ev.button !== 0 || (ev.target.closest && ev.target.closest(PAD_SKIP))) return;
  padTap = true; initAudio();
  padAct(pad.down(ev.pointerId, ev.clientX, ev.clientY));
}, true);
window.addEventListener('pointermove', function (ev) { if (pad && pad.owns(ev.pointerId)) padAct(pad.move(ev.pointerId, ev.clientX, ev.clientY)); }, true);
window.addEventListener('pointerup', function (ev) { if (pad && pad.owns(ev.pointerId)) padAct(pad.up(ev.pointerId, ev.clientX, ev.clientY)); }, true);
window.addEventListener('pointercancel', function (ev) { if (pad) pad.cancel(ev.pointerId); }, true);
if (PHONE) {
  window.addEventListener('touchstart', function (ev) { if (padOn() && !(ev.target.closest && ev.target.closest(PAD_SKIP))) ev.preventDefault(); }, { passive: false, capture: true });
  window.addEventListener('contextmenu', function (ev) { if (padOn()) ev.preventDefault(); });
  window.addEventListener('orientationchange', padDrop);
}
window.addEventListener('pointermove', function (ev) {
  if (padOn()) return;   // the thumbs aim for themselves
  const p = toStage(ev);
  mouse.x = p.x; mouse.y = p.y;
  tipAt = { clientX: ev.clientX, clientY: ev.clientY };
});
document.addEventListener('pointerleave', function () { tipAt = null; });
cv.addEventListener('pointerdown', function (ev) {
  initAudio();
  if (padTap) return;   // the pad already took this press
  const p = toStage(ev);
  mouse.x = p.x; mouse.y = p.y;
  if (ev.button !== 0) return;
  if (arriving()) { skipArrive(); return; }
  if (talk) {   // v0.7.7: a dialogue scene eats the click (skip button or advance)
    const R = talkSkipRect();
    if (p.x >= R.x && p.x <= R.x + R.w && p.y >= R.y && p.y <= R.y + R.h) talkSkipAll(); else talkPress();
    return;
  }
  if (overlay === 'route' && routeView) {   // the rails themselves are drawn on the canvas
    const id = window.I4ROUTEMAP.pathHit(routeView.m, p.x, p.y);
    if (id) act('routePick', id);
    return;
  }
  if (scene === 'battle' && !overlay) input.fire = true;
  else if (scene === 'night' && (overlay === 'fac' || overlay === 'guest')) act('closeOv');   // a press beside the low window closes it
  else if ((scene === 'night' || scene === 'eve') && !overlay) {
    const wx = p.x + streetCam();
    const pl = hubPlates.find(function (q) { return wx >= q.x && wx <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h; });
    if (pl) { street.target = clamp(pl.id ? standX(pl.id) : pl.tx, hubMinX(), hubMaxX()); street.targetId = pl.id || null; street.fast = true; return; }   // v0.7.7b: a name plate = she runs there by herself (the station's: to its person, and talks)
    street.fast = false;
    const o = nearestObject(wx, 80);
    street.target = clamp(o ? standX(o.id) : wx, hubMinX(), hubMaxX());
    street.targetId = o ? o.id : null;
  }
});
window.addEventListener('pointerup', function (ev) { if (ev.button === 0 && !padOn()) input.fire = false; });
cv.addEventListener('mousedown', function (ev) { if (ev.button === 2 && scene === 'battle' && !overlay && !talk) input.skill = true; });   // 오른쪽 버튼 = 스킬
window.addEventListener('mouseup', function (ev) { if (ev.button === 0 && !padOn()) input.fire = false; });
stage.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
window.addEventListener('blur', function () { resetInput(); });
document.addEventListener('visibilitychange', function () {
  if (document.hidden && scene === 'battle' && !overlay && battle && !battle.result) { overlay = 'pause'; resetInput(); renderUI(); }
});

const KEY_FALLBACK = {
  '`': 'Backquote', '~': 'Backquote', '₩': 'Backquote',
  'a': 'KeyA', 'A': 'KeyA', 'ㅁ': 'KeyA', 'd': 'KeyD', 'D': 'KeyD', 'ㅇ': 'KeyD', 'r': 'KeyR', 'R': 'KeyR', 'ㄱ': 'KeyR',
  'e': 'KeyE', 'E': 'KeyE', 'ㄷ': 'KeyE',
  'w': 'KeyW', 'W': 'KeyW', 'ㅈ': 'KeyW', 's': 'KeyS', 'S': 'KeyS', 'ㄴ': 'KeyS',
  'Escape': 'Escape', 'Enter': 'Enter', 'ArrowLeft': 'ArrowLeft', 'ArrowRight': 'ArrowRight', 'ArrowUp': 'ArrowUp', 'ArrowDown': 'ArrowDown',
};
function keyCode(ev) { return ev.code || KEY_FALLBACK[ev.key] || ''; }

window.addEventListener('keydown', function (ev) {
  const tag = ev.target && ev.target.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  const code = keyCode(ev);
  if (SHARED && (code === 'Backquote' || code === 'F2' || code === 'F3')) return;
  if (code === 'Backquote') { ev.preventDefault(); tuneBox.classList.toggle('open'); return; }
  if (code === 'F2') { ev.preventDefault(); if (cheatPanel) cheatPanel.toggle(); return; }
  if (code === 'F3') { ev.preventDefault(); hd.on = !hd.on; return; }   // hd3d trial: flat <-> 3D at the same instant
  if (typing) { if ((code === 'Enter' || code === 'Escape') && overlay === 'settings') act('settingsClose'); return; }   // the only text box is the seed in the settings
  initAudio();
  if (arriving() && (code === 'Space' || code === 'Enter')) { skipArrive(); return; }
  if (talk) {   // v0.7.7: Space / E / Enter advance, Esc skips the whole scene
    ev.preventDefault();
    if (ev.repeat) return;
    if (code === 'Escape') talkSkipAll();
    else if (code === 'Space' || code === 'KeyE' || code === 'Enter') talkPress();
    return;
  }
  if (code === 'Escape') {
    if (overlay === 'settings') act('settingsClose');
    else if (overlay === 'replace') act('replaceCancel');
    else if (overlay === 'start') act('startCancel');
    else if (overlay === 'wipe1' || overlay === 'wipe2') act('wipeCancel');
    else if (overlay === 'fac' || overlay === 'guest' || overlay === 'build' || overlay === 'rooms' || overlay === 'log' || overlay === 'skills' || overlay === 'goods' || overlay === 'route') act('closeOv');
    else if (overlay === 'newAsk') act('newCancel');
    else if (canPause()) {
      overlay = overlay === 'pause' ? null : 'pause';
      resetInput(); renderUI();
    }
    return;
  }
  if (overlay === 'route' && routeView) {
    const up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS';
    if (up || down) {
      const can = routeView.m.can.slice().sort(function (a, b) { return routeView.m.nodes[a].y - routeView.m.nodes[b].y; });
      const i = can.indexOf(routeView.sel);
      act('routePick', can[i < 0 ? (up ? 0 : can.length - 1) : (i + (up ? can.length - 1 : 1)) % can.length]);
      ev.preventDefault();
      return;
    }
    if (code === 'Enter') { ev.preventDefault(); if (!ev.repeat) act('routeGo'); return; }
  }
  if (scene === 'night' || scene === 'eve') {
    if (code === 'KeyE') {
      if (ev.repeat) return;
      if (overlay === 'fac' || overlay === 'guest' || overlay === 'build' || overlay === 'rooms' || overlay === 'log' || overlay === 'skills' || overlay === 'goods' || overlay === 'route') act('closeOv');
      else if (!overlay) interactNearest();
      return;
    }
    if (overlay) return;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
    return;
  }
  if (scene !== 'battle' || overlay) return;
  switch (code) {
    case 'KeyA': case 'ArrowLeft': keys.left = true; break;
    case 'KeyD': case 'ArrowRight': keys.right = true; break;
    case 'KeyR': input.reload = true; break;
    case 'Space': if (ev.preventDefault) ev.preventDefault(); if (!ev.repeat) input.skill = true; break;
    case 'KeyE': if (!ev.repeat) input.skill2 = true; break;   // 2번 스킬(정차역의 E 는 위에서 먼저 쓰고 돌아간다)
    default: break;
  }
});
window.addEventListener('keydown', function (ev) { keys.shift = !!ev.shiftKey; });   // v0.7.7b: hold Shift = run in the train
window.addEventListener('keyup', function (ev) {
  keys.shift = !!ev.shiftKey;
  switch (keyCode(ev)) {
    case 'KeyA': case 'ArrowLeft': keys.left = false; break;
    case 'KeyD': case 'ArrowRight': keys.right = false; break;
    default: break;
  }
});

let pane = null;
function onTuneChange() {
  const d = tune.wallBaseHp - prevWallBase;
  prevWallBase = tune.wallBaseHp;
  if (d && run) {
    const max = C.wallMax(run, tune);
    run.wall.hp = clamp(run.wall.hp + d, 1, max);
    if (battle && !battle.result) {
      battle.wall.max = max;
      battle.wall.hp = clamp(battle.wall.hp + d, 1, max);
      battle.wall.start = clamp(battle.wall.start + d, 1, max);
    }
  }
}
let cheatPanel = null, cheatBusy = false;
function cheatJump(target) {
  if (cheatBusy || !run || run.ended || ['battle', 'settle', 'shop', 'charm', 'night'].indexOf(scene) < 0) { if (cheatPanel) cheatPanel.say(T('cheat.noRun')); return; }
  const job = Cheat.startJump(run, target, village, tune);
  cheatBusy = true; resetInput(); overlay = null;
  const tick = function () {
    cheatPanel.showBusy(job.st.day);
    let more = false;
    try { more = job.step(); } catch (e) { console.error('[cheat] jump failed', e); }
    if (more) { setTimeout(tick, 0); return; }
    cheatPanel.showBusy(0);
    job.st.shop = null; job.st.night = null;
    run = job.st; run.cheat = true;
    cheatBusy = false;
    startDay();
  };
  setTimeout(tick, 0);
}
function setupCheat() {
  cheatPanel = Cheat.buildPanel(stage, { act: act, jump: cheatJump, getRun: function () { return run; }, getVillage: function () { return village; } });
}
function setupPane() {
  pane = new Pane({ container: tuneBox, title: T('tune.title') });
  for (const k of Object.keys(D.TUNE_DEFAULT)) {
    const r = D.TUNE_RANGE[k];
    if (typeof D.TUNE_DEFAULT[k] === 'boolean' || !r) pane.addBinding(tune, k, { label: Tk('tune', k) });   // on/off checkbox
    else pane.addBinding(tune, k, { label: Tk('tune', k), min: r[0], max: r[1], step: r[2] });
  }
  pane.on('change', onTuneChange);
  pane.addBlade({ view: 'separator' });
  const tools = [
    ['killAll', T('tune.killAll')], ['skipDay', T('tune.skipDay')], ['jumpKey', T('tune.jumpKey')],
    ['shells', T('tune.shells')], ['money', T('tune.money')],
    ['breakWall', T('tune.breakWall')], ['retryDay', T('tune.retryDay')], ['reset', T('tune.reset')],
  ];
  for (const t of tools) pane.addButton({ title: t[1] }).on('click', function () { act(t[0]); });
  pane.addBlade({ view: 'separator' });
  pane.addBinding(VIEW, 'bgSpeed', { label: LBL.speed, min: 0, max: 3, step: 0.1 });
  pane.addBinding(VIEW, 'shakeOff', { label: LBL.shakeOff });
  pane.addBinding(hd, 'on', { label: '3D 배경 (F3)' });
  pane.addBinding(hd, 'hz', { label: '3D 눈높이', min: HD.HZ_MIN, max: HD.HZ_MAX, step: 5 });
  for (const [k, label] of [['sun', '3D 해 명암'], ['lights', '3D 점 조명'], ['bloom', '3D 번짐'], ['dof', '3D 먼 곳 흐림'], ['dust', '3D 먼지·가장자리']]) pane.addBinding(hd.fx, k, { label });
  pane.addButton({ title: LBL.attach }).on('click', function () {
    if (!(scene === 'battle' && battle && !battle.result)) return;
    if (typeof B.debugAttach === 'function') B.debugAttach(battle, 'grunt'); else console.warn(LBL.attachFail);
  });
  pane.addBlade({ view: 'separator' });
  const cardOpts = {};
  for (const c of D.EQUIP_CARDS) cardOpts[Tk('card', c.id)] = c.id;
  const loOpts = {};
  for (const id of D.HERO_ORDER) loOpts[D.HEROES[id].name] = id;
  pane.addBinding(tweakSel, 'card', { label: T('tune.card'), options: cardOpts });
  pane.addBinding(tweakSel, 'lv', { label: T('tune.cardLv'), min: 1, max: D.EQUIP.levelMax, step: 1 });
  pane.addButton({ title: T('tune.equipAdd') }).on('click', function () { act('equipAdd'); });
  pane.addButton({ title: T('tune.slotPlus') }).on('click', function () { act('slotPlus'); });
  pane.addButton({ title: T('tune.slotMinus') }).on('click', function () { act('slotMinus'); });
  pane.addBinding(tweakSel, 'loadout', { label: T('tune.loadoutPick'), options: loOpts });
  pane.addButton({ title: T('tune.loadoutSet') }).on('click', function () { act('loadout'); });
  pane.addButton({ title: T('tune.openPrep') }).on('click', function () { act('openPrep'); });
  pane.addBlade({ view: 'separator' });
  const stOpts = {};
  for (const id of Object.keys(D.STATION)) stOpts[Tk('station', id)] = id;
  pane.addBinding(tweakSel, 'treeDays', { label: T('tune.treeDays'), min: 0, max: D.TREE.max, step: 1 }).on('change', function () { act('setTree', tweakSel.treeDays); });
  pane.addBinding(tweakSel, 'boxes', { label: T('tune.boxes'), min: D.BOX.min, max: D.BOX.max, step: 1 }).on('change', function () { act('setBoxes', tweakSel.boxes); });
  pane.addBinding(tweakSel, 'station', { label: T('tune.forceStation'), options: stOpts }).on('change', function () { act('forceStation', tweakSel.station); });
  pane.addButton({ title: T('tune.instantArrive') }).on('click', function () { act('instantArrive'); });
}

const fx = { parts: [], nums: [], flashes: [], rings: [], bolts: [], lobs: [], beams: [], cones: [], blasts: [], later: [], spr: [], muzzle: null, aim: 0,
  shake: 0, wallFlash: 0, brace: 0, braceDust: 0, heroPush: 0, heroFlash: 0, stunText: 0, skyFlash: 0, tired: 0, zoomCool: 0, hitstop: 0, hsCool: 0, killCool: 0, slow: 0, zoom: null, debris: [], corpses: [], fencePcs: [], oilScroll: 0,
  cases: [], kick: {}, gfx: { horn: 0, marker: 0, scope: 0, barrier: 0 },
  dust: 0, dustOff: 0, ghosts: [], blink: 0, warnY: 0, lurch: 0, lurchIn: 0, stopDone: false, stopSnd: 0 };
const GHOST_MAX = 80, GHOST_LIFE = 0.4;
const impact = FXF.createImpact(D.HITFEEL.impact);   // 01-01: kill burst, hit light, killing streak, gun kick (drawing only)
const IMPACT_ROUNDS = { hero: 1, sniper: 1, gunner: 1, 'eq:turret': 1 };   // whose hits get a light: rounds, not fire or blasts
const shooterComp = (owner) => owner === 'hero' ? null : battle.comps.find((k) => k.type === owner);   // about where a shot came from: the shooter on the car
function impactHit(e) {
  const c = shooterComp(e.owner);
  impact.hit(e.x, e.y, c ? c.x : battle.hero.x, (c ? B.compFeetY() : B.heroFeetY()) - 60, e.crit);
}
function impactKill(e) {   // true = a killing streak
  const at = e.knocked || e, c = shooterComp(e.owner), fy = (c ? B.compFeetY() : B.heroFeetY()) - 60;
  if (D.ENEMIES[e.type] && D.ENEMIES[e.type].boom) impact.boom(battle.time);   // a bomb cart goes off right after
  return impact.kill(at.x, at.y, battle.time, Math.atan2(at.y - fy, at.x - (c ? c.x : battle.hero.x)), e.air ? null : e.foot);
}
function resetFx() {
  impact.reset();
  fx.parts.length = 0; fx.nums.length = 0; fx.flashes.length = 0; fx.rings.length = 0; fx.bolts.length = 0;
  fx.lobs.length = 0; fx.beams.length = 0; fx.cones.length = 0; fx.blasts.length = 0; fx.later.length = 0; fx.spr.length = 0; fx.muzzle = null; fx.aim = 0;
  gearFx.reset();
  bossFx.reset(); warmWorm(); if (run && D.BOSS_DAYS[run.day] === 'digger') I4DIGGERVIEW.load(PHONE);
  if (window.I4RAIDVIEW) { if (run && (D.BOSS_DAYS[run.day] === 'raid' || D.BOSS_DAYS[run.day + 1] === 'raid')) window.I4RAIDVIEW.load(); else window.I4RAIDVIEW.release(); }
  fx.shake = 0; fx.wallFlash = 0; fx.brace = 0; fx.braceDust = 0; fx.heroPush = 0; fx.heroFlash = 0; fx.stunText = 0; fx.skyFlash = 0; fx.warmFlash = 0; fx.tired = 0; fx.zoomCool = 0; fx.hitstop = 0; fx.hsCool = 0; fx.killCool = 0;fx.slow = 0; fx.zoom = null; fx.debris.length = 0; fx.corpses.length = 0; fx.fencePcs.length = 0; fx.oilScroll = 0;
  fx.cases.length = 0; fx.kick = {}; fx.head = {}; fx.mags = []; fx.reloadWas = false; fx.heroShotAt = -9; fx.compShotAt = {}; fx.gfx.horn = fx.gfx.marker = fx.gfx.scope = fx.gfx.barrier = 0;
  fx.dust = 0; fx.dustOff = 0; fx.dustWait = 0; fx.ghosts.length = 0; fx.blink = 0; fx.lurch = 0; fx.lurchIn = 0; fx.stopDone = false; fx.stopSnd = 0;
  climbMsg.t = 0; climbMsg.shown = false;
}
const LBL = { climb: '올라탔다!', climbLife: 1.1, speed: '배경 속도', shakeOff: '흔들림 끄기', attach: '뒤쪽에 적 하나 붙이기', attachFail: '붙이기 기능이 아직 없다', seedCar: '씨앗 칸' };
const climbMsg = { t: 0, x: 0, y: 0, shown: false };
function addShake(v) {   // 12-24: never adds up (the strongest counts), and blows in a row get weaker (numbers: the shake rows of the FEEL table)
  const px = Math.min(FEEL.shakeCap, v * FEEL.shakeK) * (1 - FEEL.shakeTireK * fx.tired);
  if (px >= FEEL.shakeTireAt) fx.tired = Math.min(1, fx.tired + FEEL.shakeTire);
  fx.shake = Math.max(fx.shake, px);
}
function hitStop(t) { if (fx.hsCool > 0) return; fx.hitstop = Math.max(fx.hitstop, t); fx.hsCool = D.HITFEEL.stopGap; }
function killStop() { if (fx.killCool > 0) return; fx.hitstop = Math.max(fx.hitstop, D.HITFEEL.killStop); fx.killCool = D.HITFEEL.killStopGap; }
function startZoom(x, y) { if (fx.zoom || fx.zoomCool > 0) return; fx.zoom = { x: x, y: y, t: 0 }; fx.zoomCool = D.HITFEEL.zoomGap; }
const BOSS_CAM = { in: 0.6, hold: 0.6, out: 0.7, zoom: 1.05, pan: 40, panAt: 880, puff: 0.11 };
function bossPan() {
  const z = fx.zoom; if (!z || !z.boss || !z.pan || scene !== 'battle') return 0;
  return Math.round(z.pan * (zoomScale() - 1) / (BOSS_CAM.zoom - 1));
}
function zoomDur(z) { return z.boss ? BOSS_CAM.in + BOSS_CAM.hold + BOSS_CAM.out : D.HITFEEL.zoomIn + D.HITFEEL.zoomOut; }
function zoomScale() {
  const z = fx.zoom, H2 = D.HITFEEL; if (!z) return 1;
  if (z.boss) {
    const u = clamp(Math.min(z.t / BOSS_CAM.in, (zoomDur(z) - z.t) / BOSS_CAM.out), 0, 1);
    return 1 + (BOSS_CAM.zoom - 1) * shakeMul() * u * u * (3 - 2 * u);
  }
  const k = clamp(z.t < H2.zoomIn ? z.t / H2.zoomIn : 1 - (z.t - H2.zoomIn) / H2.zoomOut, 0, 1);
  return 1 + (H2.zoom - 1) * shakeMul() * k * k * (3 - 2 * k);
}
function wreckVx(y) { return groundAtY(y); }
function groundAtY(y) { return bgOn() ? Math.max(0, BG.groundSpeed()) * groundShare(y) : RUN_LOOK.speed * trainV; }
function groundShare(y) { return hd3dOn() ? (y - HD.CAM.hz) / (HD.CAM.groundY - HD.CAM.hz) : BG.sAtY(y); }
function sideSlide() { return bgOn() ? groundShare(454) / groundShare(F.groundY) : 1; }   // the side track's ground against ours
function veilK(b) { const o = b && b.boss; return o && bossKind(o) === 'digger' ? 1 - 0.65 * Math.min(1, (o.clock || 0) / 1.5) : 1; }
function sandK(x, weight) { return battle && battle.weather && battle.weather.type === 'sand' ? 1 - C.sandCover(x, D.WEATHER.sandX) * (weight == null ? 1 : weight) * veilK(battle) : 1; }
function drawDebrisPiece(q) {
  if (window.I4PIXELFX) {
    const a = ctx.globalAlpha; ctx.globalAlpha = clamp(q.life / 0.3, 0, 1) * (q.row == null ? sandK(q.x) : 1);
    window.I4PIXELFX.chip(ctx, q.x, q.y, q.color, q.s, q.r); ctx.globalAlpha = a; return;
  }
  ctx.save(); ctx.globalAlpha = clamp(q.life / 0.3, 0, 1) * (q.row == null ? sandK(q.x) : 1); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(q.r);
  ctx.fillStyle = q.color; ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s); ctx.restore();
}
function hasWreck(r) { return fx.spr.some((q) => q.row === r) || fx.debris.some((q) => q.row === r) || fx.corpses.some((q) => q.row === r); }
const TOSS_G = 1400;   // px/s^2 on a thrown body
function addCorpse(ev) {
  const act = enemyAct(ev);
  if (!act || !act.meta.death_seq) return false;
  if (battle && battle.skillPrey === ev.id) { battle.skillCorpse = ev; return true; }   // 작살에 들린 몸은 마지막 내리침 뒤에 눕힌다
  const def = D.ENEMIES[ev.type];
  if (def.burrow && ev.h <= def.burrow.moundH) return true;   // killed under ground: the mound just stops
  const seq = act.meta.death_seq, row = C.wreckSpot({ air: false, row: ev.row, x: ev.x, foot: ev.foot }, D.FIELD.rowY).row;
  const deck = !ev.air && ev.st === 'deck';
  if (fx.corpses.length >= D.HITFEEL.corpseCap) fx.corpses.shift();
  const q = { it: act, seq: seq, x: ev.x, y: ev.air ? ev.foot : deck ? ev.foot : D.FIELD.rowY[row], row: ev.air || deck ? null : row,
    land: row, floor: D.FIELD.rowY[row] - ev.h * 0.4, air: ev.air, vy: 0, t: 0, len: seqLen(seq), sc: ev.scale > 1 ? ev.scale : 1 };
  const plan = FXF.deathPlan(ev.type, seq);
  if (plan) Object.assign(q, { type: ev.type, style: plan.style, t0: plan.t0, len: plan.len, w: ev.w ? ev.w / q.sc : def.w, h: ev.h ? ev.h / q.sc : def.h, seed: Math.abs(Math.round(ev.x)) % 97 });
  const was = lineById.get(ev.id);   // fix-2: the wreck starts where the picture stood in its line, no jump
  if (was) { q.x += was.dx; q.y += was.dy; lineById.delete(ev.id); }
  if (q.style === 'fall') { FXF.fallBegin(q, D.FIELD.rowY[row] + 6, ev.id); q.dust = FXF.DUSTC[battle.zone]; }   // the glider has its own way down (fxfall.js)
  else if (q.style) q.dust = FXF.DUSTC[battle && battle.zone] || FXF.DUSTC.other;
  if (ev.toss && q.style !== 'fall') q.toss = { vx: ev.toss.vx, vy: ev.toss.vy };   // 스킬에 튕겨 나간 몸
  const knock = C.knockOf(ev, def, q.style, D.HITFEEL.knock);
  if (knock) {   // an ordinary kill: thrown back, leaning over in the air, then down on its own row
    const air = -2 * knock.vy / TOSS_G;
    q.toss = knock; q.knock = { air: air, h: ev.h || def.h };
    if (q.style === 'sand' && q.t0 < air) { q.len += air - q.t0; q.t0 = air; }   // it goes under the sand only after it has landed
    ev.knocked = { x: q.x, y: q.y - q.knock.h / 2 };   // where the picture is (a line moves it off the rules rect): the burst goes there
  }
  fx.corpses.push(q);
  return true;
}
function updateCorpses(dt) {
  for (const q of fx.corpses) {
    q.t += dt;
    if (q.style === 'fall') {
      FXF.fallStep(q, dt, wreckVx(q.floor), q.t - q.t0, wreckVx(D.FIELD.rowY[q.land]));   // 뒤 값 = 내려앉은 줄의 땅 속도
      if (q.fall.hit && q.row == null) q.row = q.land;
      continue;
    }
    if (q.toss) {   // 떠올랐다가 제 줄의 땅에 떨어진다
      const ground = q.air ? q.floor : D.FIELD.rowY[q.land];
      q.toss.vy += TOSS_G * dt; q.x += q.toss.vx * dt; q.y += q.toss.vy * dt;
      if (q.toss.vy > 0 && q.y >= ground) {
        q.y = ground; q.row = q.land; q.toss = null;
        if (q.knock && fx.parts.length < D.HITFEEL.knock.burst.crowd) dustBurst(q.x, ground, 2, 40, 0.35);   // it hits the ground
      }
    } else if (q.air && q.y < q.floor) {
      q.vy += 900 * dt; q.y = Math.min(q.floor, q.y + q.vy * dt);
      if (q.y >= q.floor) q.row = q.land;
    }
    if (q.row != null || q.air) q.x += wreckVx(q.row != null && !q.toss ? D.FIELD.rowY[q.land] : q.floor) * dt;   // 땅에 닿은 뒤에는 그 줄의 땅 속도
    if (q.style && fx.parts.length < FXF.DEATH.partCap) for (const p of FXF.deathEmit(q, dt, q.row != null || q.air ? wreckVx(q.row != null && !q.toss ? D.FIELD.rowY[q.land] : q.floor) : 0)) fx.parts.push(p);
    for (const b of FXF.paintedStep(q, stepAt(q.seq, q.t))) gearFx.boom(b.x, b.y, b.r, false, b.kind);
  }
  fx.corpses = fx.corpses.filter(function (q) { return q.t < q.len; });
}
function drawCorpses(r) {
  for (const q of fx.corpses) if (q.row === r) {
    const s = stepAt(q.seq, q.t);
    const lean = q.knock && q.toss ? D.HITFEEL.knock.tilt * Math.sin(Math.PI * Math.min(1, q.t / q.knock.air)) : 0;   // back to level as it lands
    if (lean) { const cy = q.y - q.knock.h / 2; ctx.save(); ctx.translate(q.x, cy); ctx.rotate(lean); ctx.translate(-q.x, -cy); }
    if (q.style) FXF.drawDeath(ctx, q, s, drawSheet, flashMul(), drawFlame);
    else drawSheet(ctx, q.it, s[0], q.x + s[2] * q.sc, q.y + (q.air ? 0 : (s[3] || 0) * q.sc), { scale: q.sc, alpha: clamp((q.len - q.t) / 0.6, 0, 1) });
    if (lean) ctx.restore();
  }
}
function drawWrecks(r) {
  for (const q of fx.spr) if (q.row === r) drawSheet(ctx, q.it, sprFrame(q), q.x, q.y, q.o);
  for (const q of fx.debris) if (q.row === r) drawDebrisPiece(q);
  drawCorpses(r);
}
function addDebris(x, y, color, flyer, row) {
  const H2 = D.HITFEEL, n = H2.debrisMin + Math.floor(Math.random() * (H2.debrisMax - H2.debrisMin + 1));
  for (let i = 0; i < n && fx.debris.length < H2.debrisCap; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, s = 90 + Math.random() * 170;
    fx.debris.push({ x: x + (Math.random() - 0.5) * 8, y: y - 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * (flyer ? 0.3 : 1), r: Math.random() * 6, vr: (Math.random() - 0.5) * 18, life: 0.7 + Math.random() * 0.3, max: 1, color: color, s: 3 + Math.floor(Math.random() * 3), smoke: flyer && i === 0, row: row == null ? null : row, floor: row == null ? F.groundY : D.FIELD.rowY[row], down: false });
  }
  burst(x, y, 4, '#8b8576', 70, 0.5, -60, 5);   // dust
}
function dustBurst(x, y, n, wide, life, color) {
  const col = color || FXF.DUSTC[battle && battle.zone] || FXF.DUSTC.other, ground = groundAtY(y);
  for (let i = 0; i < n && fx.parts.length < 500; i++) {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0, l = life * (0.75 + Math.random() * 0.35);
    fx.parts.push({ x: x + u * wide + (Math.random() - 0.5) * 8, y: y + 2 + Math.random() * 4, vx: ground + u * wide * 0.7, vy: -(8 + Math.random() * 18), life: l, max: l,
      color: col, size: dustSize(wide / Math.sqrt(n) * (0.9 + Math.random() * 0.7)), g: 0, cloud: i + (Math.random() * 3 | 0) });
  }
}
function burst(x, y, n, color, speed, life, grav, size) {
  for (let i = 0; i < n && fx.parts.length < 500; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.65);
    fx.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25, life: life * (0.6 + Math.random() * 0.4), max: life, color: color, size: size || 3, g: grav });
  }
}
function knockBurst(x, y, color) {
  const K = D.HITFEEL.knock.burst;
  if (fx.parts.length >= K.crowd) { burst(x, y, 5, color, 220, 0.4, 700, 3); return; }
  for (let i = 0; i < K.n && fx.parts.length < 500; i++) {
    const a = -Math.random() * 1.4, s = K.speed * (0.35 + Math.random() * 0.65);
    fx.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: K.life * (0.6 + Math.random() * 0.4), max: K.life, color: i % 3 ? color : '#d8b48c', size: 4 + (i % 3), g: 700 });
  }
  burst(x, y, K.dark, '#2a2a2a', 200, 0.45, 600, 4);
  burst(x, y, 3, '#fff1c8', 260, 0.14, 0, 3);
}
function sparks(x, y, a, n, color) {
  for (let i = 0; i < n && fx.parts.length < 500; i++) {
    const aa = a + Math.PI + (Math.random() - 0.5) * 1.6, s = 120 + Math.random() * 220;
    fx.parts.push({ x: x, y: y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: 0.2, max: 0.2, color: color, size: 3, g: 300 });
  }
}
function dmgNumber(x, y, v, color, big, id, crit) {
  C.pushDmgNum(fx.nums, { id: id, x: x + (Math.random() - 0.5) * 8, y: y - 8, v: Math.round(v), color: color, big: big, crit: crit }, D.DMGNUM);
}
const bossNoAt = { block: -9, hide: -9 };
function bossNoWord(e) {
  const t = battle.time;
  if (t >= bossNoAt[e.why] && t - bossNoAt[e.why] < 0.8) return;
  bossNoAt[e.why] = t;
  fx.nums.push({ x: e.x, y: e.y - 14, v: e.why === 'hide' ? T('hit.hide') : T('hit.block'), color: e.why === 'hide' ? '#e8cd92' : '#dfe6ee', word: true, life: 0.7, total: 0.7 });
}
function slamBurst(e) {
  if (e.by === 'hooktruck') { burst(e.x, e.y, 16, '#ffd27a', 340, 0.35, 500, 3); burst(e.x, e.y, 6, '#ffffff', 220, 0.2, 300, 3); dustBurst(e.x, e.y, 3, 80, 0.6); }
  else if (e.by === 'scorpion') { dustBurst(e.x, e.y, 4, 120, 0.7, '#d9bd7a'); burst(e.x, e.y, 10, '#b89358', 270, 0.55, 650, 3); }
  else if (e.by === 'gate') { dustBurst(e.x, e.y, 4, 120, 0.7, '#aaa398'); burst(e.x, e.y, 10, '#9a958c', 280, 0.6, 760, 6); burst(e.x, e.y, 10, '#6f6b66', 200, 0.5, 700, 4); }
  else { dustBurst(e.x, e.y, 4, 120, 0.7); burst(e.x, e.y, 6, '#8a7050', 260, 0.55, 600, 3); }
}
const OWNER_COLOR = { hero: '#fff2a8', sniper: '#bfe6ff', gunner: '#ffcf9a', turret: '#d6e2ee', mine: '#ffb070', burst: '#ffd27a', debug: '#ffffff' };
const ENEMY_COLOR = { grunt: '#b85a4c', runner: '#d4913c', flyer: '#8f74cf', beetle: '#6f7f4a', swift: '#5a6f8f', rat: '#8a7a64' };
const ROW_DARK = [0, 0.14, 0.28], ROW_SHADOW = ['rgba(0,0,0,0.34)', 'rgba(0,0,0,0.26)', 'rgba(0,0,0,0.18)'], ROW_MIX = [16, 18, 22];
const rowColCache = {};
function mixHex(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - k) + ROW_MIX[0] * k), g = Math.round(((n >> 8) & 255) * (1 - k) + ROW_MIX[1] * k), b = Math.round((n & 255) * (1 - k) + ROW_MIX[2] * k);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
function rowColor(type, row) {
  let c = rowColCache[type];
  if (!c) {
    const base = ENEMY_COLOR[type] || ENEMY_COLOR.grunt;
    c = rowColCache[type] = [base, mixHex(base, ROW_DARK[1]), mixHex(base, ROW_DARK[2])];
  }
  return c[row > 2 ? 2 : row < 0 ? 0 : row | 0];
}
function rowIdx(e) { return e.row >= 2 ? 2 : e.row >= 1 ? 1 : 0; }
function drawArriveGhosts() {
  const gl = fx.ghosts;
  for (let i = 0; i < gl.length; i++) {
    const g = gl[i], en = D.ENEMIES[g.type];
    if (!en) continue;
    const left = clamp(g.t / GHOST_LIFE, 0, 1), k = 1 - left, w = en.w || 30, h = en.h || 30;
    for (let j = 0; j < 14; j++) {   // fixed spread from the index: no random in the draw
      const a = j * 2.4, d = 0.18 + ((j * 7) % 10) / 22, sz = 2 * Math.max(1, Math.round((2 + j % 3) * left + 0.5));
      ctx.globalAlpha = left * (j % 3 ? 0.75 : 0.95);
      rect(Math.round(g.x + Math.cos(a) * w * d * (0.6 + k) - sz / 2), Math.round(g.y + Math.sin(a) * h * d * (0.6 + k) - k * 16 - sz / 2), sz, sz, j % 3 === 0 ? '#d8b48c' : j % 3 === 1 ? '#a9825f' : '#6e553f');
    }
  }
  ctx.globalAlpha = 1;
}
function drawWaveBand(a, tt, jx, jy) {
  const y = 222 + lineDrop(), h = 66, half = 260, g = ctx.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
  g.addColorStop(0, 'rgba(120,22,22,0)'); g.addColorStop(0.22, 'rgba(120,22,22,0.86)'); g.addColorStop(0.78, 'rgba(120,22,22,0.86)'); g.addColorStop(1, 'rgba(120,22,22,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g; ctx.fillRect(W / 2 - half, y, half * 2, h);
  const e = ctx.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
  e.addColorStop(0, 'rgba(255,138,108,0)'); e.addColorStop(0.5, 'rgba(255,138,108,1)'); e.addColorStop(1, 'rgba(255,138,108,0)');
  ctx.fillStyle = e; ctx.fillRect(W / 2 - half, y, half * 2, 3); ctx.fillRect(W / 2 - half, y + h - 3, half * 2, 3);
  text(T('battle.waveWarn'), W / 2 + jx, y + 50 + jy, 48, '#ffcf8a', 'center', true);
}
function drawWaveDust() {
  if (fx.dust <= 0 || zoneJoin() || dayBandUp()) return;   // the call waits until a zone join is over (or the tunnel mouth cuts it in half) and until the day strip is gone
  { // v0.7.5 (4-4): no dust pillar any more
    const Wn = D.WARN, a0 = fx.dustOff > 0 ? clamp(fx.dustOff / 0.5, 0, 1) : clamp(fx.dust / 0.25, 0, 1), tt = fx.blink;
    const pulse = 0.7 + 0.3 * Math.sin(tt * Math.PI * 2 * Wn.glowHz);
    const gw = Math.round(Wn.glowPx * 1.35);   // 12-31: a wider edge and bigger arrows; the shake stays as it was
    const gg = ctx.createLinearGradient(W - gw, 0, W, 0);
    gg.addColorStop(0, 'rgba(200,30,24,0)'); gg.addColorStop(1, 'rgba(200,30,24,' + (Wn.glowA * a0 * pulse).toFixed(3) + ')');
    ctx.fillStyle = gg; ctx.fillRect(W - gw, 0, gw, H);
    const ty = fx.warnY || Wn.midY;
    for (let i = 0; i < Wn.arrows; i++) {   // three arrows pointing left, lit one after the other
      const on = Math.floor((tt % Wn.arrowCycle) / Wn.arrowStep) % (Wn.arrows + 1) > (Wn.arrows - 1 - i) ? 1 : 0.25;
      const ax = W - 84 - i * 38;
      ctx.globalAlpha = a0 * (on === 1 ? 1 : 0.25); ctx.fillStyle = '#ffb03a';
      ctx.beginPath(); ctx.moveTo(ax - 18, ty + 52); ctx.lineTo(ax + 9, ty + 31); ctx.lineTo(ax + 9, ty + 73); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = a0;
    const j = Wn.shakePx * shakeMul(), jx = Math.round(Math.sin(tt * 61) * j), jy = Math.round(Math.cos(tt * 53) * j);
    if (I4S3.waveRibbon(bannerKind === 'boss' && bannerT > 0, climbMsg.t)) drawWaveBand(a0, tt, jx, jy);
    ctx.globalAlpha = 1;
    return;
  }
  const a = fx.dustOff > 0 ? clamp(fx.dustOff / 0.5, 0, 1) : clamp(fx.dust / 0.25, 0, 1);
  const pulse = 0.75 + 0.25 * Math.sin(fx.blink * 14);
  ctx.globalAlpha = a * 0.28 * pulse;
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(W - 170, 150, 170, 460);
  ctx.globalAlpha = a * 0.5;
  ctx.fillStyle = '#b08a58';
  for (let i = 0; i < 9; i++) {
    const yy = 170 + i * 48 + ((i * 37) % 17), len = 70 + (i * 53) % 80, xx = W - ((fx.blink * 520 + i * 97) % 220);
    ctx.fillRect(xx, yy, len, 3);
  }
  ctx.globalAlpha = a;
  if (!(bannerKind === 'boss' && bannerT > 0)) text(T('battle.waveWarn'), W - 150, 330, 40, '#ffcf8a', 'center', true);
  ctx.globalAlpha = 1;
}
const EQ_COLOR = { turret: '#deaa3c', harpoonL: '#9fe3ff', harpoonS: '#9fe3ff', flame: '#ff9a3c', burn: '#ff8a2c', scope: '#bfe6ff', sniper: '#bfe6ff',
  grenade: '#ffcf6a', mine: '#ffb070', fuelcan: '#ff7a3c', oil: '#be9632', status: '#e0c8ff', marker: '#ff6a8a', horn: '#de9e48' };   // v0.9a (3): turret, oil and horn = the accent colour of their picture
function ownerColor(o) {
  if (OWNER_COLOR[o]) return OWNER_COLOR[o];
  if (typeof o === 'string' && o.indexOf('eq:') === 0) return EQ_COLOR[o.slice(3)] || '#fff2a8';
  return '#fff';
}
const MUZZLE = { get x() { return tailMuzzle('default').x; }, get y() { return tailMuzzle('default').y; } };   // default machine muzzle (looks only)
const CRIT_COLOR = '#ffe14a';
const FIRE_COLOR = '#ff8a2c';
function addSpr(name, x, y, ang, gear) {
  const it = artOf(name);
  if (!it || fx.spr.length >= 90) return;
  const q = { it: it, name: name, row: null, x: x, y: y, a: ang || 0, t: 0, dur: it.frames / it.fps, rate: 1, o: null, gear: !!gear };
  fx.spr.push(q);
  return q;
}
function sprFrame(q) { return Math.min(q.it.frames - 1, Math.floor(q.t * q.it.fps * q.rate)); }
const hueSheets = new WeakMap();
function hueSheet(it, color) {
  let m = hueSheets.get(it.img);
  if (!m) { m = new Map(); hueSheets.set(it.img, m); }
  let out = m.get(color);
  if (out) return out;
  const c = document.createElement('canvas'); c.width = it.img.width; c.height = it.img.height;
  const g = c.getContext('2d');
  g.drawImage(it.img, 0, 0);
  g.globalCompositeOperation = 'color'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(it.img, 0, 0);
  out = { img: c, frames: it.frames, cw: it.cw, ch: it.ch, ax: it.ax, ay: it.ay, fps: it.fps, d: it.d };
  m.set(color, out);
  return out;
}
function gearOrigin(id, x, y) {
  const m = gearMuzzlePos(id);
  return m ? m : { x: x, y: y };
}
function gearKickOf(id) { const k = fx.kick[id]; if (!k || k.t <= 0) return { x: 0, y: 0 }; const u = k.t / (k.T || D.ART.gearKick.t); return { x: k.dx * u, y: k.dy * u }; }
const HEAD_REST = -8 * Math.PI / 180;
function aimGearOf(id) { return A.on && A.gear[id] ? A.gear[id] : null; }
function slotOfGear(id) { if (!battle || !battle.equip) return -1; for (let i = 0; i < battle.equip.length; i++) { const q = battle.equip[i]; if (q && q.id === id) return i; } return -1; }
function headPivot(id, world) {
  const g = aimGearOf(id), i = slotOfGear(id);
  if (!g || i < 0) return null;
  const sp = gearSpotOf(id, i), bx = Math.round(sp.x - g.bw / 2), by = Math.round(sp.y - g.bh + D.ART.v76.gearBaseDy);
  return { bx: bx, by: by, x: bx + g.mount[0], y: by + g.mount[1] + (world ? Math.round(carBob(0)) : 0), g: g };
}
function headState(id) { fx.head = fx.head || {}; return fx.head[id] || (fx.head[id] = { a: HEAD_REST, fired: false, slideAt: -9 }); }
function headMuzzle(id) {   // the muzzle tip on screen along the head's current angle (+ the 2 px kick)
  const p = headPivot(id, true);
  if (!p) return null;
  const a = headState(id).a, g = p.g, dx = g.muzzle[0] - g.pivot[0], dy = g.muzzle[1] - g.pivot[1], k = gearKickOf(id);
  return { x: p.x + Math.cos(a) * dx - Math.sin(a) * dy + k.x, y: p.y + Math.sin(a) * dx + Math.cos(a) * dy + k.y };
}
function headFlash(id) {
  const p = headPivot(id, true);
  if (!p) return null;
  const g = p.g, mm = D.ART.gearMouth[id], m = mm || [g.muzzle[0] - g.pivot[0], g.muzzle[1] - g.pivot[1]], a = headState(id).a, k = gearKickOf(id);
  return { x: p.x + Math.cos(a) * m[0] - Math.sin(a) * m[1] + k.x, y: p.y + Math.sin(a) * m[0] + Math.cos(a) * m[1] + k.y, a: a + (id === 'grenade' ? Math.atan2(m[1], m[0]) : 0) };
}
function addGearFlash(id, x, y, ang) {
  const q = ownMuzzle(addSpr('fx/muzzle', x, y, ang, true), id === 'harpoonL' ? 'linegun' : id === 'grenade' ? 'grenade' : 'turret');
  if (q && headFlash(id)) q.head = id;
}
function ownMuzzle(q, kind) { if (q) { q.muzzle = kind; q.seed = Math.random() * 97 | 0; q.dur = gearFx.muzzleTime(kind); q.rate = 1; } return q; }
function updateHeads(dt) {   // between shots each head follows what the rules will shoot at next, so it is already there when it fires
  if (!battle || !battle.equip || !A.on) return;
  const now = performance.now() / 1000;
  for (const q of battle.equip) {
    if (!q || !A.gear[q.id]) continue;
    const p = headPivot(q.id, true), st = headState(q.id);
    if (!p) continue;
    if (q.id === 'flame') {   // the rules own the flame nozzle (turn speed, hold, upward limit): the head only shows it
      const a = clamp(q.aimA || 0, -D.EQUIP_FX.flameUpMax * Math.PI / 180, p.g.aimMax * Math.PI / 180);
      st.a = C.turnToward(st.a, a, D.EQUIP_FX.flameTurn, dt);
      continue;
    }
    let tar = HEAD_REST, best = null;
    for (const e of battle.enemies) {
      if (e.hp <= 0 || e.dead || e.mode === 'leave' || e.x - e.w / 2 >= D.SCREEN.W) continue;   // the rules only shoot what is on screen
      const c = B.centerOf(e), d = Math.hypot(c.x - p.x, c.y - p.y);
      const score = (e.spotUntil > battle.time ? -1e12 : 0) + (q.id === 'nailGun' && !(e.hold > 0 || e.chillT > 0) ? 1e6 : 0) + (q.id === 'harpoonL' ? -e.hp * 10000 + c.x : q.id === 'turret' && e.kind === 'ground' ? 1e6 + d : d);   // spotUntil: hit by my gun just now (aparine)
      if (best === null || score < best) { best = score; tar = C.gearAimRad(p.x, p.y, c.x, c.y, p.g.aimMin, p.g.aimMax); }
    }
    if (st.lockT > 0) { st.lockT -= dt; st.a = C.turnToward(st.a, st.lockA, D.ART.v76.gearSnap, dt); }   // just fired: stay on the shot's line
    else st.a = C.turnToward(st.a, tar, D.ART.v76.gearTurn, dt);
    if (q.id === 'harpoonL' && st.fired && q.frac >= 0.999) { st.fired = false; st.slideAt = now; }   // the next harpoon is loaded: the head slides back to the full picture
  }
}
function drawAimGear(q, noseFrom) {   // noseFrom: draw only the head right of that pivot-relative x (the nozzle), nothing else
  const p = headPivot(q.id, false), g = p.g, st = headState(q.id), k = gearKickOf(q.id);
  if (noseFrom == null) gearFx.drawLit(g.base, p.bx, p.by);
  let img = g.head, back = 0;
  if (q.id === 'harpoonL') {
    const he = A.img['gear_aim/harpoonL_head_empty'];
    if (st.fired && he) img = he;
    else { const u = 1 - (performance.now() / 1000 - st.slideAt) / D.ART.harpSlide.t; if (u > 0) back = D.ART.harpSlide.px * u; }
  }
  ctx.save(); ctx.translate(Math.round(p.x + k.x), Math.round(p.y + k.y)); ctx.rotate(st.a);
  if (noseFrom != null) { ctx.beginPath(); ctx.rect(noseFrom, -g.pivot[1], widthOf(img), heightOf(img)); ctx.clip(); }
  gearFx.drawLit(img, Math.round(-g.pivot[0] - back), -g.pivot[1]);
  ctx.restore();
}
function gearMuzzlePos(id) {
  if (aimGearOf(id)) return headMuzzle(id);
  const g = artOf('gear/' + id), mz = D.ART.gearMuzzle[id];
  if (!g || !mz || !battle || !battle.equip) return null;
  for (let i = 0; i < battle.equip.length; i++) {
    const q = battle.equip[i];
    if (q && q.id === id) { const sp = gearSpotOf(id, i), k = gearKickOf(id); return { x: Math.round(sp.x) - g.ax + mz[0] + Math.round(k.x), y: Math.round(sp.y) - g.ay + mz[1] + carBob(0) + Math.round(k.y) }; }
  }
  return null;
}
function gearKick(id, ang) {   // small and quick for the turret, big and slow for the launcher and the harpoon
  const K = D.ART.gearKick, R = D.ART.gearRecoil[id] || [K.px, K.t];
  fx.kick[id] = { t: R[1], T: R[1], dx: -Math.cos(ang) * R[0], dy: -Math.sin(ang) * R[0] };
}
function addCasing(gun) {
  if (fx.cases.length >= D.ART.casing.max || !battle) return;
  if (gun === 'lmg' && (fx.beltShots = (fx.beltShots || 0) + 1) % 3) return;   // 14 shots a second: one shell in three, or they pile up over the face
  const a = B.heroArm(battle);
  fx.cases.push({ x: a.sx + Math.cos(a.picAng) * 20, y: a.sy + Math.sin(a.picAng) * 20 - 2, vx: -30 - Math.random() * 40, vy: -110 - Math.random() * 60, t: 0, hit: 0, red: gun === 'shotgun', man: true });
}
function updateCases(dt) {
  const deck = GEO.deckY + D.HERO.art.footDropCombat + 2 + (bgOn() ? crewBob() : 0);   // v0.7.7.2 (14): lands on the plank (deckY+6)
  for (let i = fx.cases.length - 1; i >= 0; i--) {
    const c = fx.cases[i];
    c.t += dt;
    if (c.t > D.ART.casing.life) { fx.cases[i] = fx.cases[fx.cases.length - 1]; fx.cases.pop(); continue; }
    if (c.hit < 2) {
      c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.y >= (c.floor || deck)) { c.y = c.floor || deck; if (c.hit === 0) { c.vy = -c.vy * 0.3; c.vx *= 0.4; c.hit = 1; } else c.hit = 2; }
    }
  }
}
function addMag(gun) {
  const pose = artOf('pose/hordea_pose'), r = pose && pose.items && pose.items[gun], img = A.img['pose/hordea_items'];
  if (!r || !img || gun === 'harpoon' || !battle) return;
  fx.mags = fx.mags || [];
  const a = B.heroArm(battle);
  fx.mags.push({ x: a.sx + Math.cos(a.picAng) * 14, y: a.sy + Math.sin(a.picAng) * 14 + 6, vx: (Math.cos(a.ang) < 0 ? -1 : 1) * (26 + Math.random() * 16), vy: -50, rot: 0, vr: -3 - Math.random() * 3, t: 0, hit: false, r: r, img: img, k: C.magScale(gun, r[2], r[3]) });
}
function updateMags(dt) {
  if (!fx.mags) return;
  const deck = GEO.deckY + D.HERO.art.footDropCombat + 1 + (bgOn() ? crewBob() : 0);   // v0.7.7.2 (14): lands on the plank (deckY+5)
  for (let i = fx.mags.length - 1; i >= 0; i--) {
    const m = fx.mags[i]; m.t += dt;
    if (m.t > D.ART.v761.magLife) { fx.mags.splice(i, 1); continue; }
    if (!m.hit) { m.vy += 900 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.vr * dt; if (m.y >= deck) { m.y = deck; m.hit = true; m.rot = Math.PI / 2; } }
  }
}
function drawMags() {
  if (!fx.mags) return;
  for (const m of fx.mags) {
    const w = Math.round(m.r[2] * m.k), h = Math.round(m.r[3] * m.k);
    ctx.save(); ctx.globalAlpha = clamp((D.ART.v761.magLife - m.t) / 0.15, 0, 1);
    ctx.translate(Math.round(m.x), Math.round(m.y)); ctx.rotate(m.rot);
    ctx.drawImage(m.img, m.r[0], m.r[1], m.r[2], m.r[3], -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
function drawCases(man) {   // man = the shells of a person's gun (drawn with the people); otherwise the gear's own
  for (const c of fx.cases) {
    if (!!c.man !== !!man) continue;
    ctx.globalAlpha = clamp((D.ART.casing.life - c.t) / 0.15, 0, 1);
    const lying = c.hit >= 2 || c.hit === 1 && Math.abs(c.vy) < 40, x = Math.round(c.x), y = Math.round(c.y), l = c.red ? 6 : 4;
    ctx.fillStyle = '#231813'; if (lying) ctx.fillRect(x - 1, y - 1, l + 2, 4); else ctx.fillRect(x - 1, y - 1, 4, l + 2);
    ctx.fillStyle = c.red ? D.TRACER.shotgunCasing : D.TRACER.brassCasing;
    if (lying) ctx.fillRect(x, y, l, 2); else ctx.fillRect(x, y, 2, l);
    if (c.red) { ctx.fillStyle = D.TRACER.brassCasing; ctx.fillRect(x, y, 2, 2); }   // a shotgun shell shows its brass base
  }
  ctx.globalAlpha = 1;
}
function drawTracer(x, y, ux, uy, len, color, big, thin) {
  const T3 = D.TRACER, k = thin ? T3.thinK : big ? T3.bigK : 1, glow = T3.glow[color] || T3.glowDef;
  ctx.lineCap = 'butt';
  for (let i = 0; i < T3.layers.length; i++) {   // wide soft light -> body: each layer is bright near the head and fades out along its own share of the tail
    const L = T3.layers[i], n = len * L[2];
    ctx.strokeStyle = i < T3.layers.length - 1 ? glow : color; ctx.lineWidth = L[0] * k;
    ctx.globalAlpha = L[1]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * n * 0.5, y - uy * n * 0.5); ctx.stroke();
    ctx.globalAlpha = L[1] * 0.5; ctx.beginPath(); ctx.moveTo(x - ux * n * 0.5, y - uy * n * 0.5); ctx.lineTo(x - ux * n, y - uy * n); ctx.stroke();
  }
  ctx.fillStyle = glow; ctx.globalAlpha = T3.haloA; ctx.beginPath(); ctx.arc(x, y, T3.halo * k, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = T3.color; ctx.lineWidth = big ? 2 : 1.5;   // the white-hot core just behind the head
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * len * T3.core, y - uy * len * T3.core); ctx.stroke();
  const hd = big ? T3.headBig : T3.head;
  ctx.fillStyle = T3.color; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, hd[0], hd[1]);
}
function tracerTail(bu, x, y, full) {
  if (bu._tx == null) { bu._tx = x; bu._ty = y; }
  return Math.min(full, D.TRACER.lead + Math.hypot(x - bu._tx, y - bu._ty));
}
function addLater(t, fn) { if (fx.later.length < 60) fx.later.push({ t: t, fn: fn }); }
function addLob(x0, y0, x1, y1, t, color, size, done) {
  fx.lobs.push({ x0: x0, y0: y0, x1: x1, y1: y1, t: 0, dur: t, color: color, size: size, arc: Math.min(120, 30 + Math.abs(x1 - x0) * 0.18), done: done });
}
function kicked(m, p, gun, deg, recoil, face) {   // the muzzle point moved with the drawn barrel
  const k = kickOffset(p, gun, deg, recoil);
  return { x: m.x + (face < 0 ? -k.x : k.x), y: m.y + k.y };
}
function visibleShotMuzzle(e) {
  if (!battle) return undefined;
  if (e.who === 'hero') {
    const gn = e.gun || KIT.lookOf(battle.hero.gun), key = heldKey(battle, gn), hs = heroSmall(key);
    if (hs) {   // layered art: the rule point is the drawn barrel tip; while the shot kicks, the flash follows the barrel
      const ha = B.heroArm(battle), big = gn === 'rifle' || gn === 'shotgun' || gn === 'sniper' ? D.ART.recoil.big : 1;
      const frac = clamp(battle.hero.recoil / FEEL.recoilKick, 0, 1), m = kicked(B.muzzleOfHero(battle), hs, key, ha.pic / DEG, frac * D.ART.recoil.px * big, ha.face);
      if (!battle.trip.arrived) m.x += (ha.face < 0 ? -1 : 1) * leanShift(hs, key, ha.pic / DEG, frac);
      return m;
    }
    const arm = artOf(D.ART.armOf[e.gun || KIT.lookOf(battle.hero.gun)]), hw = artOf('hordea/hordea_walk');
    if (!arm || !hw) return undefined;
    const a = B.heroArm(battle), h = battle.hero, hf = a.face < 0 ? -1 : 1, asx = h.x + hf * (a.sx - h.x);
    const t = C.armTip(arm, asx, a.sy, a.pic, 1, e.gun === 'rifle' || e.gun === 'shotgun' || e.gun === 'sniper' ? D.ART.recoil.big : 1, D.ART.recoil);
    return { x: h.x + hf * (t.x - h.x), y: t.y };
  }
  const c = battle.comps.find(function (k) { return k.type === e.who; });
  if (!c) return null;
  return compVisibleMuzzle(c);
}
function shooterOf(e) {
  if (e.who === 'hero') return 'hero';
  return battle.comps.find(function (k) { return k.type === e.who; }) || null;
}
function barrelTip(w) { return (w && drawnTip.get(w)) || null; }
function tagRounds(e, shown) {
  const mine = battle.bullets.filter(function (bu) { return bu.owner === e.who && bu._ox == null; });
  let sx = 0, sy = 0;
  for (const bu of mine) { sx += bu.vx; sy += bu.vy; }
  const way = Math.atan2(sy, sx), by = shown ? shooterOf(e) : null;   // way = the middle of the spread
  for (const bu of mine) { bu._ox = e.x; bu._oy = e.y; bu._way = way; bu._by = by; bu._t = battle.time; }
}
function roundSlide(bu) {   // how far the round still is from the rules' line, and how far its streak is still turned
  if (bu._dx == null) {
    const m = barrelTip(bu._by);
    bu._dx = m ? m.x - bu._ox : 0; bu._dy = m ? m.y - bu._oy : 0;
    bu._da = m ? clamp(Math.atan2(Math.sin(m.a - bu._way), Math.cos(m.a - bu._way)), -0.35, 0.35) : 0;
  }
  let s = Math.hypot(bu.x - bu._ox, bu.y - bu._oy), L = Math.max(D.TRACER.blend, 2 * Math.hypot(bu._dx, bu._dy)), k = Math.max(0, 1 - s / L);
  if (bu.noDraw || bu.shell) {   // 총이 제 그림으로 그리는 탄(쇠공 · 불씨 · 통)은 느리거나 휘므로 거리 대신 시간으로 따라붙는다
    const sec = 0.12;
    k = s < D.TRACER.blend * 2 ? Math.max(0, 1 - (battle.time - bu._t) / sec) : 0;
    L = Math.max(1, Math.hypot(bu.vx, bu.vy) * sec); s = (1 - k) * L;
  }
  return { x: bu._dx * k, y: bu._dy * k, a: bu._da * k, flown: s, over: L };
}
function roundStreak(bu, slide, full) {
  const len = Math.min(full, slide.flown), v = Math.hypot(bu.vx, bu.vy) || 1;
  const back = Math.max(0, 1 - (slide.flown - len) / slide.over) - Math.max(0, 1 - slide.flown / slide.over);   // how much more of the slide the tail end still had
  const rate = len > 0 ? back / len : 1 / slide.over, x = bu.vx / v - bu._dx * rate, y = bu.vy / v - bu._dy * rate, m = Math.hypot(x, y) || 1;
  return { ux: x / m, uy: y / m, len: len * m };
}
function gearBoxes(b) {   // v0.7.7.2 (16): the drawn side gear as screen boxes (the same spots and pictures drawGearArt uses, car bob included)
  const out = [];
  if (!b || !b.equip) return out;
  const bob = carBob(0);
  for (let i = 0; i < b.equip.length; i++) {
    const q = b.equip[i];
    if (!q || !q.id) continue;
    if (aimGearOf(q.id)) { const p = headPivot(q.id, false); if (p) out.push({ x0: p.bx, x1: p.bx + p.g.bw, y0: p.by + bob, y1: p.by + p.g.bh + bob }); continue; }
    const g = artOf('gear/' + q.id);
    if (!g) continue;
    const sp = gearSpotOf(q.id, i);
    out.push({ x0: Math.round(sp.x) - g.ax, x1: Math.round(sp.x) - g.ax + g.w, y0: Math.round(sp.y) - g.ay + bob, y1: Math.round(sp.y) - g.ay + g.h + bob });
  }
  return out;
}
function personBoxes(b) {   // the roof people as screen boxes (hero + companions), from D.ART.v761.person
  const P = D.ART.v761.person, out = [{ x0: b.hero.x - P.halfW, x1: b.hero.x + P.halfW, y0: B.heroFeetY() - P.heroH, y1: B.heroFeetY() + P.footPad }];
  for (const c of b.comps) out.push({ x0: c.x - P.halfW, x1: c.x + P.halfW, y0: B.compFeetY() - P.compH, y1: B.compFeetY() + P.footPad });
  return out;
}
function onEvents(evs) {
  { let kn = 0, kx = 0, ky = 0;   // several kills in one tick: a short zoom toward them
    for (const e of evs) if (e.t === 'kill') { kn++; kx += e.x; ky += e.y; }
    if (kn >= D.HITFEEL.zoomKills) startZoom(kx / kn, ky / kn); }
  for (const e of evs) {
    Sound.event(e, battle);   // which sound a name stands for, and the sounds that have no name here (src/sound.js)
    switch (e.t) {
      case 'shot': {
        let noFlash = false;
        { const vm = visibleShotMuzzle(e); tagRounds(e, !!vm); if (vm) { e.x = vm.x; e.y = vm.y; } else if (vm === null) break;   // v0.7.6.1: the flash sits on the barrel tip as drawn (null = that shooter is hidden: no flash)
          if (vm && e.who !== 'hero') {   // a companion's barrel tip hidden behind another person (art is wider than the box): no flash through that body
            const P = D.ART.v761.person, others = personBoxes(battle).filter(function (bx, i) { return i === 0 || battle.comps[i - 1].type !== e.who; }).map(function (bx) { return { x0: bx.x0 - P.tipPad, x1: bx.x1 + P.tipPad, y0: bx.y0, y1: bx.y1 }; });
            noFlash = C.pointCovered(vm.x, vm.y, others); } }
        const man = e.who === 'hero' || battle.comps.some(function (k) { return k.type === e.who; });   // fix-3 E3: a person's flash and smoke are drawn at their depth (drawManFx), so the side gear covers them
        if (!noFlash) {
          const q = ownMuzzle(addSpr('fx/muzzle', e.x, e.y, e.a), e.who === 'hero' ? (e.gun === 'lmg' ? 'gunner' : e.gun === 'launcher' ? 'aparine' : e.gun || KIT.lookOf(battle.hero.gun)) : e.who), f = { x: e.x, y: e.y, a: e.a, life: 0.05, big: e.who === 'hero' ? (e.gun === 'shotgun' ? 1.6 : e.gun === 'rifle' ? 1.3 : e.gun === 'sniper' ? 1.5 : e.gun === 'harpoon' || e.gun === 'lmg' ? 0.6 : 1) : e.who === 'sniper' ? 1.2 : 0.6, color: e.burning ? FIRE_COLOR : null };
          if (q) { q.burn = !!e.burning; q.man = man; }
          fx.flashes.push(f);
          const hold = e.who === 'hero' ? e.gun || KIT.lookOf(battle.hero.gun) : shooterOf(e);
          if (hold) { f.follow = hold; if (q) q.follow = hold; }
        }
        if (e.who === 'hero') {
          sfx(GUN_SOUND[e.gun] || 'shoot');
          addShake(FEEL.shakeShot[e.gun] || 0);
          impact.shot(e.gun, e.a);
          addCasing(e.gun);
          if (battle.time - (fx.heroShotAt || -9) >= POSE_HOLD) fx.heroShotStart = battle.time;   // a new burst restarts the recoil frames; shots inside one burst only keep holding the last frame
          fx.heroShotAt = battle.time;
        } else { sfx(COMP_SOUND[e.who] || 'compShot'); fx.compShotAt = fx.compShotAt || {}; fx.compShotAt[e.who] = battle.time; }
        break;
      }
      case 'hit':
        if (e.boss ? e.dmg >= D.HITFEEL.bossBig * (battle.boss ? battle.boss.maxHp || battle.boss.max || 1e9 : 1e9) : (e.owner === 'hero' && (e.crit || KIT.lookOf(battle.hero.gun) === 'harpoon')) || (e.kill && e.elite)) hitStop(e.boss ? D.HITFEEL.stopBoss : D.HITFEEL.stop);
        sparks(e.x, e.y, 0, e.armored ? 7 : 5, e.crit ? CRIT_COLOR : e.kill ? '#ffffff' : e.armored ? '#c9d0d8' : '#ffe08a');
        FXF.onHit(e.boss ? battle.boss : I4BATTLE.enemyById(battle, e.id), e, battle.time);
        if (IMPACT_ROUNDS[e.owner]) impactHit(e);
        if (e.owner !== 'gunner' && !e.noNum) dmgNumber(e.x, e.boss && diggerUp(battle) ? aboveLight(e) : e.y, e.dmg, e.crit ? CRIT_COLOR : ownerColor(e.owner), e.kill || e.crit, e.id, e.crit);
        if (e.crit) {   // crit: a yellow flash ring + star burst
          fx.rings.push({ x: e.x, y: e.y, r: 4, max: 30, life: 0.16, total: 0.16, color: CRIT_COLOR, hit: true });
          burst(e.x, e.y, 6, CRIT_COLOR, 220, 0.25, 200, 3);
        }
        if (e.owner === 'hero' || e.owner === 'sniper') sfx('hit');
        break;
      case 'eqFire': (function (e0) {
        let headAng = null, aimClamped = false;   // v0.7.6: an aimable gear turns its head to the target (held inside the head's range) BEFORE the shot leaves, and the shot uses that exact angle
        const hp0 = e0.tx != null ? aimGearOf(e0.id) && headPivot(e0.id, true) : null;
        if (hp0) {
          headAng = C.gearAimRad(hp0.x, hp0.y, e0.tx, e0.ty, hp0.g.aimMin, hp0.g.aimMax);
          if (e0.aim != null) headAng = clamp(e0.aim, -D.EQUIP_FX.flameUpMax * Math.PI / 180, hp0.g.aimMax * Math.PI / 180);   // flame: the nozzle's own angle
          aimClamped = Math.abs(Math.atan2(e0.ty - hp0.y, e0.tx - hp0.x) - headAng) > 1e-6;
          if (e0.id === 'harpoonL') headState(e0.id).fired = true;
        }
        const st0 = hp0 ? headState(e0.id) : null, was = st0 ? st0.a : 0;
        if (st0) st0.a = headAng;   // where the muzzle will be once the head is on the line
        const go0 = gearOrigin(e0.id, e0.x, e0.y);
        if (st0) { st0.a = was; st0.lockA = headAng; st0.lockT = e0.aim != null ? 0 : D.ART.v76.gearHold; }   // the head swings the last bit, it does not jump
        const e = Object.assign({}, e0, { x: go0.x, y: go0.y });   // looks only: the shot starts at the gear picture
        const mz = tailMuzzle(e.id);
        fx.muzzle = { t: 0.16, total: 0.16, id: e.id };
        const ang = headAng != null ? headAng : Math.atan2((e.ty != null ? e.ty : mz.y) - e.y, (e.tx != null ? e.tx : mz.x + 100) - e.x);
        fx.aim = clamp(ang, -1.1, 0.6);
        const col = EQ_COLOR[e.id] || '#fff2a8';
        if (e.id === 'barrier') fx.gfx.barrier = 0.35;
        else if (e.id !== 'horn' && e.id !== 'marker') { gearKick(e.id, ang); if (e.id === 'grenade') addGearFlash(e.id, e.x, e.y, ang); }
        if (e.id === 'grenade') sfx('launch');   // thrown things are drawn from the rules' list (battle.lobs / towMines)
        else if (e.id === 'fuelcan' || e.id === 'mine') sfx('crate');
        else if (e.id === 'barrier') sfx('place');
        else if (e.id === 'turret') {
          const q = ownMuzzle(addSpr('fx/muzzle', e.x, e.y, ang, false), 'turret'); sfx('compShot');
          if (q && headFlash('turret')) q.head = 'turret';   // v0.11d: it stays on the head while the head swings the last bit
          const tp = headPivot('turret', true);
          if (tp && fx.cases.length < D.ART.casing.max) fx.cases.push({ x: tp.x - 6, y: tp.y - 6, vx: -40 - Math.random() * 50, vy: -110 - Math.random() * 60, t: 0, hit: 0, red: false, floor: tp.y + 22 });
        }
        else if (e.id === 'harpoonL') { addGearFlash(e.id, e.x, e.y, ang); sfx('harpoon'); }   // the line itself is drawn from the rules' shot (gearfx.drawRope)
        else if (e.id === 'flame') sfx('flame');
        else if (e.id === 'horn') sfx('charm');
      })(e);
        break;
      case 'explosion': {
        if (e.src === 'cart') impact.boom(battle.time);
        const piled = e.src === 'cart' && impact.pile(battle.time);   // 01-01: a cart blast on top of another: small, no light, no shake
        const big = e.src === 'fuelcan';
        const gearBoom = e.src === 'fuelcan' || e.src === 'mine' || e.src === 'grenade';
        const col = e.src === 'fuelcan' ? '#ff7a3c' : e.src === 'mine' ? '#ffb070' : e.src === 'killblast' ? '#ffd27a' : e.src === 'frag' ? D.AMMO.frag.color : '#ffcf6a';
        const life = big ? 0.5 : 0.32;   // the rules send this when the thing lands: show it at once
        if (!piled) fx.blasts.push({ x: e.x, y: e.y, r: e.r, life: life, total: life, color: col });   // the light of the place reads this list
        if (!piled && e.src !== 'skill' && e.src !== 'frag') addShake(gearBoom ? (big ? 9 : 4) : Math.min(10, 2 + e.r / 30));   // 스킬은 새 흔들림을 넣지 않는다
        if (e.look === 'barrel') gearFx.boom(e.x, e.y, e.r, false, 'skillFuel');
        else gearFx.boom(e.x, e.y, e.r, big, gearBoom ? (e.src === 'mine' ? 'mine' : null) : e.src === 'cart' && !piled ? 'cart' : 'mini');
        if (big) startZoom(e.x, e.y);   // 12-24: grenades and mines go off all the time, no zoom for them
        if (big) fx.warmFlash = 0.08;   // a short warm blink, the screen never greys out
        if (e.src !== 'frag') sfx(e.src === 'mine' ? 'mine' : 'bomb');
        else {   // 파편탄: 닿는 넓이를 보이는 고리와 튀는 조각
          fx.rings.push({ x: e.x, y: e.y, r: 8, max: e.r, life: 0.28, total: 0.28, color: col, pixel: true });
          burst(e.x, e.y, 10, col, 240, 0.32, 500, 4);
        }
        break;
      }
      case 'mineDrop': burst(e.x, e.y - 4, 4, '#c9c1a8', 90, 0.3, 400, 2); break;
      case 'mineBlast': break;   // the matching 'explosion' (src mine) draws the blast
      case 'oilDrop': if (!e.refresh) burst(Math.max(GEO.carR + 10, e.x - e.w / 2 + 6), F.groundY - 3, 5, '#6b4a1e', 60, 0.3, 200, 3); break;
      case 'oilIgnite':
        fx.rings.push({ x: e.x, y: F.groundY - 6, r: 10, max: e.w * 0.6, life: 0.3, total: 0.3, color: FIRE_COLOR });
        burst(e.x, F.groundY - 8, 12, FIRE_COLOR, 160, 0.5, -200, 4);
        sfx('bomb');
        break;
      case 'oilEnd': burst(e.x, F.groundY - 6, 6, '#6e6a62', 50, 0.7, -120, 4); break;
      case 'flame':
        const fg = gearOrigin('flame', e.x, e.y);
        fx.cones.push({ x: fg.x, y: fg.y, a: e.a, range: e.range, half: e.half, life: 0.28, total: 0.28 });   // (lights the 3D scene)
        gearFx.spray(e.a, e.range);
        break;
      case 'snipe': {
        const so = gearOrigin('scope', e.x, e.y), sa = Math.atan2(e.ty - so.y, e.tx - so.x);
        gearKick('scope', sa); fx.gfx.scope = 0.25; ownMuzzle(addSpr('fx/muzzle', so.x, so.y, sa), 'sniper');
        fx.beams.push({ x: so.x, y: so.y, tx: e.tx, ty: e.ty, life: 0.22, total: 0.22, color: '#e8f6ff', w: 3, tracer: 1, fly: 3 });
        fx.rings.push({ x: e.tx, y: e.ty, r: 4, max: 30, life: 0.25, total: 0.25, color: '#bfe6ff', pixel: true });
        sfx('sniperShot'); addShake(2);
        break;
      }
      case 'mark':
        fx.gfx.marker = 0.5;
        fx.rings.push({ x: e.x, y: e.y, r: 40, max: 12, life: 0.3, total: 0.3, color: EQ_COLOR.marker, pixel: true });
        sfx('lantern');
        break;
      case 'markEnd': break;
      case 'hornOn':
        fx.gfx.horn = 0.5;   // the wave is drawn from the rules' gusts (gearfx.drawGusts)
        addShake(FEEL.shakeHorn);
        break;
      case 'hornOff': break;
      case 'barricadeDrop':
        addLater(0.34, function () { burst(e.x, F.groundY - 4, 8, '#9b7a4e', 140, 0.4, 500, 3); });
        break;
      case 'ignite': burst(e.x, e.y - 6, 5, FIRE_COLOR, 110, 0.35, -120, 3); break;
      case 'burnTick':
        if (e.dmg >= 0.5) dmgNumber(e.x, e.y - 14, e.dmg, FIRE_COLOR, false, e.id);
        break;
      case 'rush':
        fx.rings.push({ x: MUZZLE.x, y: MUZZLE.y, r: 6, max: 26, life: 0.2, total: 0.2, color: CRIT_COLOR });
        break;
      case 'kill':
        if (e.owner) faceOnKill(e.owner);
        {
          const H = D.HITFEEL, hide = H.wreckColor[e.type] || H.wreckColor.other;
          if (e.tumble || addCorpse(e)) {   // new art: it falls in its own death frames (tumble: 큰 공격 오토바이 - markview 가 구르게 그린다)
            if (e.knocked) knockBurst(e.knocked.x, e.knocked.y, hide); else burst(e.x, e.y, 5, hide, 220, 0.4, 700, 3);
          }
          else {
          const w = C.wreckSpot(e, D.FIELD.rowY), q = addSpr('fx/collapse', w.x, w.y, 0);
          if (q) {
            q.row = w.row;
            q.it = hueSheet(q.it, hide);
            q.o = { scale: clamp((e.w || H.wreckBaseW) / H.wreckBaseW, H.wreckScale[0], H.wreckScale[1]) };
          }
          burst(e.x, e.y, FEEL.particleCount, hide, 260, 0.55, 700, 4);
          burst(e.x, e.y, 4, '#2a2a2a', 160, 0.7, 500, 3);
          addDebris(e.x, e.y, hide, !!e.air, w.row);
          }
        }
        addShake(FEEL.shakeKill);
        if (impactKill(e)) addShake(FEEL.shakeStreak);
        killStop();
        sfx('kill');
        if (e.knocked) sfx('killThud');
        break;
      case 'shotHit':   // a bike's shot or a crow's stone landing: chips and a knock, no screen shake
        burst(e.x, e.y - 4, 6, '#c9a27a', 160, 0.4, 500, 3);
        sfx('wallHit');
        break;
      case 'bombPop':
        fx.rings.push({ x: e.x, y: e.y, r: 4, max: 26, life: 0.2, total: 0.2, color: '#ffd27a' });
        burst(e.x, e.y, 5, '#ffcf6a', 180, 0.3, 300, 2);
        sfx('hit');
        break;
      case 'sandBlock':   // a bullet lost in the whirl: a spray of sand thrown back
        for (let i = 0; i < 20 && fx.parts.length < 500; i++) {
          const life = i < 12 ? 0.32 : 0.45;
          fx.parts.push({ x: e.x - 4, y: e.y, vx: 60 + Math.random() * 170, vy: -120 + Math.random() * 240, life, max: life, color: i < 12 ? '#d9bd7a' : '#99754c', size: i % 2 ? 4 : 6, g: 300, grit: true });
        }
        break;
      case 'dust':
        burst(e.x, e.y, 2, '#7d705c', 60, 0.35, 200, 2);
        break;
      case 'wallHit':
        fx.wallFlash = battle && e.dmg >= battle.wall.max * D.HIT5.bigFrac ? 0.12 : 0.05;
        if (battle) { const st = personState('hit'), since = battle.time - st.at; if (!(since >= 0 && since < PPL().FLINCH_GAP)) st.at = battle.time; }
        if (battle && e.dmg >= battle.wall.max * D.HIT5.bigFrac) { fx.heroPush = D.HIT5.pushT; fx.heroFlash = D.HIT5.flashT; }   // 5-6 / check 34: a big hit leans the hero back and tints them red
        burst(e.x + 4, e.y, 3, '#9aa0a8', 120, 0.4, 600, 3);
        if (e.why !== 'bomb' && e.why !== 'dive') { addShake(FEEL.shakeWallHit); sfx('wallHit'); }
        break;
      case 'barricadeHit':
        burst(e.x, e.y, 2, '#9b7a4e', 100, 0.35, 600, 3);
        break;
      case 'markShow':
        sfx('lantern');
        if (e.say) fx.nums.push({ x: e.side ? e.x - e.r * 2.7 - 75 : e.x, y: e.side ? e.y + 8 : e.y - e.r * 3.6, still: e.side, v: T(e.say), color: '#ffd27a', word: true, life: 1.8, total: 1.8 });
        break;
      case 'markHit': burst(e.x, e.y, 4, '#ffffff', 140, 0.25, 300, 3); sfx('hit'); break;
      case 'markBreak': burst(e.x, e.y, 18, '#ff5a48', 280, 0.55, 500, 4); burst(e.x, e.y, 8, '#ffffff', 200, 0.3, 300, 3); sfx('charm'); break;
      case 'markMiss': sfx('wallHit'); break;
      case 'raidMark': sfx('lantern'); break;
      case 'raidShot': sfx(e.weapon === 'missile' ? 'launch' : 'raiderCannon'); if (e.weapon === 'gun') addShake(FEEL.shakeWallHit); break;
      case 'raidBoom': {   // 땅·우리 열차에 떨어진 것은 그 높이에, 옆 철로의 것은 그 철로 바닥에 터진다
        const floor = !e.ground && e.y < 440 && !e.air && e.x > 540 ? 454 : undefined;
        if (e.ground && window.I4RAIDVIEW) I4RAIDVIEW.addFlame(e.x, e.y, battle.time, e.big);   // 우리 열차에 떨어진 불길은 땅과 같이 뒤로 흐른다
        fx.blasts.push({ x: e.x, y: e.y, r: e.r, life: 0.32, total: 0.32, color: '#ffb070' });
        gearFx.boom(e.x, e.y, e.r, !!e.big, e.big ? null : e.air ? 'mini' : 'cart', floor, floor && sideSlide());
        addShake(e.big ? FEEL.shakeBomb : 4); sfx(e.big ? 'bolt' : 'bomb');
        break;
      }
      case 'raidCancel': burst(e.x, e.y, 14, '#ffe08a', 260, 0.5, 400, 4); sfx('charm'); break;
      case 'raidBreak': gearFx.boom(e.x, e.y, 62, false, 'cart', 454, sideSlide()); addShake(FEEL.shakeBomb); sfx('bomb'); break;
      case 'raidPing': sparks(e.x, e.y, Math.PI, 5, '#ffe9a8'); break;
      case 'bossNo': bossNoWord(e); break;
      case 'raidOpen': sfx('raiderHorn'); break;
      case 'raidThrow': sfx('launch'); break;
      case 'boarRoll': dustBurst(e.x, e.y, 4, 110, 0.7); burst(e.x, e.y - 10, 7, '#8a7050', 240, 0.6, 500, 3); sfx('bump'); break;
      case 'scrapBounce': fx.rings.push({ x: e.x, y: e.y, r: 10, max: e.r, life: 0.32, total: 0.32, color: '#fff0a8', pixel: true }); burst(e.x, e.y, 14, '#c9b06a', 260, 0.55, 600, 4); sfx('bolt'); break;   // 착지 고리(흔들림 없음)
      case 'bearDown': dustBurst(e.x, e.y, 6, 170, 0.85); burst(e.x, e.y - 8, 9, '#8a7050', 260, 0.7, 500, 4); sfx('frontHit'); break;
      case 'boarCharge': sfx('bump'); break;
      case 'boarPaw': dustBurst(e.x + 10, e.y, 1, 44, 0.6); burst(e.x, e.y - 4, 2, '#8a7050', 130, 0.4, 420, 3); break;
      case 'scrapDrop': sfx('launch'); break;
      case 'scrapHit': if (e.fall) fx.rings.push({ x: e.x, y: e.y, r: 8, max: 64, life: 0.3, total: 0.3, color: '#ff8a5c', pixel: true }); burst(e.x, e.y, 10, '#8b91a5', 220, 0.5, 600, 4); sfx('bump'); break;
      case 'boarCrash': dustBurst(e.x, e.y + 18, 5, 120, 0.7); burst(e.x, e.y, 7, '#8a7050', 260, 0.55, 600, 3); sfx('wallHit'); break;
      case 'bearSlam': slamBurst(e); sfx('wallHit'); break;
      case 'gateOut': dustBurst(e.x, e.y, 6, 150, 0.7); sfx('weld'); break;
      case 'skillReady': if (MV && battle) MV.ready(battle.time, e.slot); sfx('place'); break;
      case 'skillFlash': sfx('bomb'); break;
      case 'skillPierce': sfx('sniperShot'); break;
      case 'skillFire': sfx('flame'); break;
      case 'skillHit': hitStop(e.big ? 0.06 : 0.04); break;   // 맞는 순간 짧게 멈춘다
      case 'kitSfx': sfx(e.name); if (e.shake) addShake(e.shake); break;   // kit 자리: kit 파일이 소리·흔들림을 낼 때
      case 'skillDrag': sfx('harpoon'); break;
      case 'skillBomb': sfx('launch'); break;
      case 'skillSlam': addShake(FEEL.shakeKill * 2); sfx('wallHit'); if (e.last) sfx('bomb'); if (e.corpse) addCorpse(e.corpse); break;
      case 'barricadeBreak':
        burst(e.x, e.y, 12, '#9b7a4e', 240, 0.7, 700, 4);
        addShake(FEEL.shakeKill * 2);
        sfx('wallHit');
        break;
      case 'bomb':
        gearFx.boom(e.x, e.y, D.BOMB.warnR, false, 'shell', e.y);   // bursts on the deck like any blast, only small
        addShake(FEEL.shakeBomb);
        sfx('bomb');
        if (e.hitHero) fx.stunText = D.HERO.stunTime + 0.3;
        break;
      case 'bump':
        burst(e.x - e.dir * 10, F.groundY - 4, 6, '#b9ad94', 160, 0.35, 500, 3);
        addSpr('fx/dust', e.x - e.dir * 10, F.groundY, 0);
        addShake(FEEL.shakeBump);
        sfx('bump');
        fx.stunText = Math.max(fx.stunText, tune.contactStun + 0.2);
        break;
      case 'crash':
        fx.rings.push({ x: e.x, y: e.y, r: 8, max: 60, life: 0.35, total: 0.35, color: '#ff8a5c' });
        burst(e.x, e.y, 16, '#8f74cf', 300, 0.6, 700, 4);
        if (!e.soft) addShake(FEEL.shakeBomb);   // soft: 큰 공격 폭탄차 - 흔들림은 뒤따르는 explosion 것만(멧돼지 충돌과 같은 세기)
        sfx('bomb');
        break;
      case 'cling':
        sfx('cling'); burst(e.x != null ? e.x : GEO.carR, e.y != null ? e.y : GEO.deckY + 30, 4, '#9a9a9a', 100, 0.3, 400, 2);
        break;
      case 'climb': {
        sfx('climb');
        const cx = e.x != null ? e.x : GEO.carR, cy = e.y != null ? e.y : GEO.deckY;
        burst(cx, cy, 6, '#ff9c8f', 140, 0.35, 400, 3);
        addSpr('fx/dust', cx, F.groundY, 0);
        if (!climbMsg.shown) { climbMsg.shown = true; climbMsg.t = LBL.climbLife; climbMsg.x = cx; climbMsg.y = cy - 190; }   // v0.9a (25): up in the sky, clear of the car and the day band
        break;
      }
      case 'frontHit':
        sfx('frontHit'); addShake(FEEL.shakeBomb); fx.wallFlash = 0.2;
        fx.rings.push({ x: e.x != null ? e.x : GEO.carL, y: e.y != null ? e.y : GEO.deckY, r: 8, max: 70, life: 0.35, total: 0.35, color: '#ff8a5c' });
        break;
      case 'fenceUp': gearFx.contact('up', e.x, e.y); break;
      case 'fenceHit': case 'fenceBreak':
        gearFx.contact(e.t === 'fenceBreak' ? 'break' : 'hit', e.x != null ? e.x : GEO.carR + 20, e.y != null ? e.y : GEO.deckY + 40);
        if (e.t === 'fenceBreak') { sfx('bump'); spawnPlatePiece(e.x != null ? e.x : GEO.carR + 29, carBob(0)); }
        break;
      case 'wormWarn':
        fx.rings.push({ x: e.x != null ? e.x : 600, y: e.y != null ? e.y : F.groundY, r: 50, max: 18, life: 0.5, total: 0.5, color: '#ff6a5c' });
        break;
      case 'wormErupt':
        sfx('bomb'); addShake(FEEL.shakeBomb);
        burst(e.x != null ? e.x : 600, (e.y != null ? e.y : F.groundY) - 4, 16, '#6e5c48', 280, 0.55, 700, 4);
        break;
      case 'wormRam':
        sfx('bomb'); addShake(FEEL.shakeBomb); fx.wallFlash = 0.2;
        burst(GEO.carR + 6, (e.y != null ? e.y + 10 : F.groundY - 20), 12, '#8a7a66', 260, 0.5, 700, 4);
        break;
      case 'wormDig':
        burst(e.x != null ? e.x : GEO.carR + 60, (e.y != null ? e.y : F.groundY) - 4, 8, '#6e5c48', 180, 0.4, 500, 3);
        break;
      case 'shellMark':
        fx.rings.push({ x: e.x != null ? e.x : GEO.carR - 100, y: e.y != null ? e.y : GEO.deckY, r: 40, max: 12, life: 0.3, total: 0.3, color: '#ff6a5c' });
        break;
      case 'shellBoom':
        sfx('bolt'); addShake(FEEL.shakeBomb);
        fx.rings.push({ x: e.x != null ? e.x : GEO.carR - 100, y: e.y != null ? e.y : GEO.deckY, r: 6, max: (e.r || 44) + 16, life: 0.3, total: 0.3, color: '#ffb36a' });
        burst(e.x != null ? e.x : GEO.carR - 100, e.y != null ? e.y : GEO.deckY, 12, '#ffb36a', 260, 0.4, 600, 3);
        break;
      case 'jump': {
        const jx0 = e.fromX != null ? e.fromX : e.x, jy0 = e.fromY != null ? e.fromY : e.y;
        addLob(jx0, jy0, e.x, e.y, 0.35, '#c27a6a', 6, null);
        break;
      }
      case 'bossWarn':
        fx.rings.push({ x: e.x, y: e.y, r: 40, max: 120, life: 0.45, total: 0.45, color: '#ff6a5c' });
        break;
      case 'bossDive': burst(e.x, e.y, 8, '#9fb4c8', 220, 0.35, 0, 3); break;
      case 'bossCrash':
        sfx('bomb'); addShake(FEEL.shakeBomb); fx.wallFlash = 0.2; startZoom(e.x, e.y);
        fx.rings.push({ x: e.x, y: e.y, r: 10, max: 90, life: 0.4, total: 0.4, color: '#ff8a5c' });
        burst(e.x + 6, e.y, 18, '#9aa0a8', 300, 0.6, 700, 4);
        break;
      case 'bossSpawn':
        bannerText = Tk('boss', e.boss); bannerSub = T('hud.bossDay'); bannerKind = 'boss'; bannerBoss = e.boss;
        bannerT = bannerMax = D.CUTIN.bossWait + D.CUTIN.inT + D.CUTIN.bossStay + D.CUTIN.outT;   // the camera shows the boss first, the band after
        if (e.boss === 'raid') break;   // 약탈단 열차: 확대도 느려짐도 없이 옆에 따라붙는다
        if (battle && battle.boss) fx.zoom = { x: clamp(battle.boss.x, 640, 820), y: clamp(battle.boss.y, 240, 520), t: 0, boss: true, puff: 0, pan: e.boss === 'shark' ? clamp(battle.boss.x - BOSS_CAM.panAt, 0, BOSS_CAM.pan) : 0 };
        fx.slow = fx.slowTotal = BOSSFX.inSlow; bossFx.appear();   // a short slow motion while the camera goes over
        break;
      case 'spotHit':    // digger.js: a shot into the light (the star on the light is diggerview's; the body takes nothing)
        sparks(e.x, e.y, 0, e.shut ? 4 : 6, e.shut ? '#c9d0d8' : '#ffe08a');
        if (KIT.lookOf(battle.hero.gun) === 'harpoon') hitStop(D.HITFEEL.stop);
        sfx('hit');
        break;
      case 'bossPush':   // digger.js: the machine is thrown back
        sfx('wallHit'); addShake(3);
        break;
      case 'bossBite':   // the teeth come down on the tail car: a short shake, not above the game's own big hits
        sfx('bomb'); addShake(FEEL.shakeWallHit); fx.wallFlash = 0.2;
        break;
      case 'bossCrack':   // below half: the plates come off (the picture is diggerview's)
        sfx('bomb'); addShake(3);
        break;
      case 'rockThrow':
        sfx('launch'); burst(e.x, e.y, 10, '#8a6046', 200, 0.5, 700, 4);
        break;
      case 'bossStun':
        sfx('bolt'); fx.rings.push({ x: e.x, y: e.y, r: 20, max: 110, life: 0.4, total: 0.4, color: '#ffe8a0' });
        break;
      case 'eliteSpawn':
        bossFx.eliteIn(e.id);
        if (e.intro > 0) {   // 강한 적 등장: 이름 띠는 조금 뒤에, 이어서 그 적의 소리
          bannerText = D.ENEMIES[e.type].name; bannerSub = T('hud.eliteIn'); bannerKind = 'elite'; bannerT = bannerMax = e.intro;
          sfx('packHowl');
          addLater(D.ELITE.introIn, function () { sfx(D.ELITE.sounds[e.type] || 'bolt'); });
        }
        break;
      case 'bossDead':
        if (e.boss === 'digger') addLater(BOSSFX.stampAt + BOSSFX.stampT, function () { showStory('story.midboss'); });   // after the stamp, not under it
        if (e.boss === 'raid') {   // 무너지는 장면은 raidtrainview 가 그린다: 멈춤·느려짐 없이, 도장만
          bannerT = 0; sfx('kill'); addShake(FEEL.shakeBomb);
          addLater(BOSSFX.stampAt, function () { bannerText = T('hud.bossDown'); bannerSub = ''; bannerKind = 'down'; bannerT = bannerMax = BOSSFX.stampT; });
          break;
        }
        if (battle && battle.boss) { bossFx.die(battle.boss, bossKind(battle.boss)); fx.hitstop = BOSSFX.stop; bannerT = 0; }
        sfx('kill'); addShake(FEEL.shakeBomb); fx.slow = D.HITFEEL.slowT; fx.slowTotal = D.HITFEEL.slowT;
        burst(e.x, e.y, FEEL.particleCount * 3, '#c9b8ff', 340, 0.8, 600, 5);
        fx.rings.push({ x: e.x, y: e.y, r: 20, max: 200, life: 0.6, total: 0.6, color: '#e0c8ff' });
        break;
      case 'summon':
        raiderOpenUntil = (battle ? battle.time : 0) + D.BG.art.train.openT; raiderOpenIdx = 1 + (raiderSummons++ % 2);   // v0.7.4: a car door opens
        burst(e.x, e.y, 10 + e.n * 4, '#7a6fa0', 200, 0.5, 300, 4);
        fx.rings.push({ x: e.x, y: e.y, r: 10, max: 70, life: 0.35, total: 0.35, color: '#b9a8e8' });
        break;
      case 'crash': addCorpse(e); break;   // a cart that hit the car: its wreck falls in the death frames
      case 'hook': burst(e.x, e.y, 8, '#c9c1a8', 160, 0.35, 400, 3); addShake(6); break;
      case 'chainHit': burst(e.x, e.y, 3, '#ffd27a', 140, 0.25, 300, 2); break;
      case 'unhook': burst(e.x, e.y, 12, '#ffd27a', 260, 0.5, 500, 3); addShake(4); break;
      case 'peck': burst(e.x + 6, e.y, 5, '#a9b8cc', 120, 0.5, 300, 2); break;
      case 'burst':
        fx.rings.push({ x: e.x, y: e.y, r: 6, max: e.r, life: 0.25, total: 0.25, color: OWNER_COLOR.burst });
        burst(e.x, e.y, 8, '#ffcf6a', 200, 0.3, 300, 2);
        break;
      case 'windPush':
        fx.rings.push({ x: e.x, y: e.y, r: 12, max: e.r, life: 0.3, total: 0.3, color: '#bfe6ff' });
        break;
      case 'reload': if (e.who === 'hero') sfx('reload'); break;
      case 'reloadEnd': sfx('reloadEnd'); break;
      case 'switch': sfx('reloadEnd'); break;
      case 'place': sfx('place'); burst(e.x, F.groundY - 6, 6, '#c9c1a8', 120, 0.4, 500, 2); break;
      case 'waveWarn':   // a swarm is coming: dust band at the right edge until waveStart (the rules give the 1.5 s lead)
        if (battle.practice) break;   // nothing is coming in the practice
        if (battle.boss && battle.boss.type === 'digger' && (!battle.boss.dead || battle.time - battle.boss.diedAt < 3.6)) break;
        if (battle.boss && battle.boss.type === 'raid') break;   // 열차 싸움에는 떼가 따로 몰려오지 않는다
        fx.dust = 0.0001; fx.dustOff = 0;
        { let air = 0, tot = 0;   // the warning sits high when most of this wave flies, low when it walks
          for (const sp of battle.spawns) if (sp.wave === e.wave) { tot++; if (D.ENEMIES[sp.type] && D.ENEMIES[sp.type].kind === 'air') air++; }
          fx.warnY = tot && air / tot > 0.5 ? D.WARN.airY : tot && air === 0 ? D.WARN.groundY - 30 : D.WARN.midY; }
        break;
      case 'waveStart':
        if (fx.dust > 0 && !fx.dustWait) { fx.dustOff = 0.5; }
        if (run && run.day === 1) faceOffer('radio', 'radio', 'radio1');   // v0.7.7: the first wave of day 1: Bicola on the radio
        break;
      case 'arrive':     // arrival: the scenery eases down (trainTarget), ghosts of the shaken-off enemies fade, banner "도착!"
        fx.dust = 0; fx.dustOff = 0;
        bannerT = 0;   // the "도착!" band waits for the arrival scene itself ('win')
        input.fire = false;
        break;
      case 'fellAway':
        if (fx.ghosts.length < GHOST_MAX) fx.ghosts.push({ x: e.x, y: e.y, type: e.type, t: GHOST_LIFE });
        break;
      case 'win':
        {
          const bo = battle && battle.boss;
          const wait = bo && bo.dead && bo.type === 'raid' ? Math.max(0, D.RAIDTRAIN.fallSec - (battle.time - bo.diedAt)) : bossFx.left();   // 마지막 보스가 다 쓰러진 뒤에
          winT = D.BG.arrive.hold + wait;   // the arrival scene, whole, before the settlement screen (a click skips it)
          const arrive = function () { bannerText = T('hud.arrive'); bannerSub = ''; bannerKind = 'arrive'; bannerT = bannerMax = FEEL.winDelay + 0.6; faceArrivePending = true; };
          if (wait > 0) addLater(wait, arrive); else arrive();   // the last boss gets its "down" stamp first
        }
        input.fire = false;
        break;
      case 'lose':
        loseT = FEEL.loseDelay + 0.8;   // long enough to see the people go down
        fx.ppl = fx.ppl || {}; fx.ppl.down = { b: battle, t0: performance.now() };
        input.fire = false;
        addShake(10);
        renderUI();
        break;
      default: break;
    }
  }
}

function lurchOff() {   // 4-7: the car jerks forward then back when the train stops
  const S = D.STOPFEEL; if (!(fx.lurch > 0)) return 0;
  return Math.round(Math.sin(Math.min(1, fx.lurch / S.lurchT) * Math.PI) * S.lurchPx);
}
function updateFx(dt) {
  fx.oilScroll = ((fx.oilScroll || 0) + groundVx() * dt) % 1e5;   // ground distance travelled: the oil pattern and its flames slide with it
  fx.hsCool = Math.max(0, fx.hsCool - dt);
  const bo = battle && battle.boss;   // v0.8.1: the wrecked raider train stays on the track, so it slides back as we drive on
  if (bo && bo.dead && bossKind(bo) === 'storm') bo.driftX = (bo.driftX || 0) + wreckVx(raiderBottom(bo)) * dt;
  if (battle && battle.trip && battle.trip.arrived && !fx.stopDone && battle.trip.arriveT >= D.TRIP.arriveSlowSec * D.STOPFEEL.stopAt) { fx.stopDone = true; fx.stopSnd = D.STOPFEEL.soundLag + (hd.on && scene === 'battle' ? D.STOPFEEL.hdLag : 0);fx.lurchIn = fx.stopSnd + D.STOPFEEL.clunkAt; }
  if (fx.stopSnd > 0 && (fx.stopSnd -= dt) <= 0) sfx('trainStop');
  if (fx.lurchIn > 0 && (fx.lurchIn -= dt) <= 0) fx.lurch = 0.0001;   // the jerk comes with the clunk, where the train stands
  if (fx.lurch > 0) { fx.lurch += dt; if (fx.lurch >= D.STOPFEEL.lurchT) fx.lurch = 0; }
  if (fx.zoom) { fx.zoom.t += dt; if (fx.zoom.t >= zoomDur(fx.zoom)) fx.zoom = null; }
  if (fx.zoom && fx.zoom.pan && battle && battle.boss && (fx.zoom.puff -= dt) <= 0) {   // sand bursting up where the worm runs under the ground
    const bx = battle.boss.x, gy = F.groundY - 6;
    fx.zoom.puff = BOSS_CAM.puff;
    for (let i = 0; i < 16 && fx.parts.length < 500; i++) {   // a column going up, then falling back
      const life = 0.5 + Math.random() * 0.35;
      fx.parts.push({ x: bx - 45 + Math.random() * 110, y: gy, vx: (Math.random() - 0.5) * 170, vy: -(320 + Math.random() * 340), life: life, max: life, color: onBridge() ? (i % 3 ? '#b28a56' : '#4a3019') : (i % 3 ? '#cdb487' : '#5e4c38'), size: i % 4 ? 6 : 10, g: 950 });
    }
  }
  for (const q of fx.debris) {
    q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; q.life -= dt;
    if (q.y > q.floor - 2 && q.vy > 0) { q.y = q.floor - 2; q.vy *= -0.3; q.vx *= 0.5; q.vr *= 0.4; q.down = true; }
    if (q.down && q.row != null) q.x += wreckVx(q.floor) * dt;
    if (q.smoke && Math.random() < dt * 30) fx.parts.push({ x: q.x, y: q.y, vx: -20, vy: -20, life: 0.5, max: 0.5, color: '#5a5750', size: 4, g: -30 });
  }
  fx.debris = fx.debris.filter(function (q) { return q.life > 0; });
  updatePlatePieces(dt);
  for (const p of fx.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  fx.parts = fx.parts.filter(function (p) { return p.life > 0; });
  for (const n of fx.nums) { if (!n.still) n.y -= 46 * dt; n.life -= dt; if (n.since != null) n.since += dt; if (n.pop > 0) n.pop = Math.max(0, n.pop - dt / D.DMGNUM.popT); }
  fx.nums = fx.nums.filter(function (n) { return n.life > 0; });
  for (const k in fx.kick) { fx.kick[k].t -= dt; if (fx.kick[k].t <= 0) delete fx.kick[k]; }
  updateHeads(dt);
  bossFx.update(dt, function (id) { const en = enemyById(id); return en ? B.centerOf(en).x < W - 40 : null; });
  if (bo && bo.dead && bo.type === 'raid' && window.I4RAIDVIEW) {   // 쓰러지는 열차의 잇단 폭발
    const d = battle.time - bo.diedAt;
    for (const q of I4RAIDVIEW.deathBooms(bo, bo.boomAt == null ? -1 : bo.boomAt, d, groundAtY(454))) { gearFx.boom(q.x, q.y, q.r, q.r >= 80, q.r >= 80 ? null : 'cart', 454, sideSlide()); sfx('bomb'); addShake(4); }
    bo.boomAt = d;
  }
  gearFx.update(dt);
  updateMags(dt);
  for (const k in fx.gfx) fx.gfx[k] = Math.max(0, fx.gfx[k] - dt);
  updateCases(dt);
  updateCorpses(dt);
  for (const q of fx.spr) { q.t += dt; if (q.row != null) q.x += wreckVx(q.y) * dt; }
  fx.spr = fx.spr.filter(function (q) { return q.t < q.dur; });
  for (const f of fx.flashes) f.life -= dt;
  fx.flashes = fx.flashes.filter(function (f) { return f.life > 0; });
  for (const r of fx.rings) r.life -= dt;
  fx.rings = fx.rings.filter(function (r) { return r.life > 0; });
  impact.update(dt);
  if (climbMsg.t > 0) climbMsg.t = Math.max(0, climbMsg.t - dt);
  for (const lb of fx.lobs) { lb.t += dt; }
  for (let i = fx.lobs.length - 1; i >= 0; i--) if (fx.lobs[i].t >= fx.lobs[i].dur) { const d = fx.lobs[i].done; fx.lobs.splice(i, 1); if (d) d(); }
  for (const bm of fx.beams) bm.life -= dt;
  fx.beams = fx.beams.filter(function (x) { return x.life > 0; });
  for (const c of fx.cones) c.life -= dt;
  fx.cones = fx.cones.filter(function (x) { return x.life > 0; });
  for (const bl of fx.blasts) bl.life -= dt;
  fx.blasts = fx.blasts.filter(function (x) { return x.life > 0; });
  for (const l of fx.later) l.t -= dt;
  for (let i = fx.later.length - 1; i >= 0; i--) if (fx.later[i].t <= 0) { const f = fx.later[i].fn; fx.later.splice(i, 1); f(); }
  if (fx.muzzle) { fx.muzzle.t -= dt; if (fx.muzzle.t <= 0) fx.muzzle = null; }
  fx.skyFlash = Math.max(0, fx.skyFlash - dt); fx.warmFlash = Math.max(0, (fx.warmFlash || 0) - dt);
  if (fx.dust > 0 && (zoneJoin() || dayBandUp())) fx.dustWait = 1.5;                                    // held back by a zone join or the day strip: show it for 1.5 s afterwards
  else if (fx.dustWait > 0 && (fx.dustWait -= dt) <= 0 && fx.dust > 0) fx.dustOff = 0.5;
  if (fx.dustWait > 0) fx.dust = Math.min(1, fx.dust + dt);
  else if (fx.dustOff > 0) { fx.dustOff -= dt; if (fx.dustOff <= 0) { fx.dustOff = 0; fx.dust = 0; } }
  else if (fx.dust > 0) { fx.dust += dt; if (fx.dust > 4) fx.dust = 0; }   // safety: never stays on if waveStart is missed
  for (let i = fx.ghosts.length - 1; i >= 0; i--) { fx.ghosts[i].t -= dt; if (fx.ghosts[i].t <= 0) { fx.ghosts[i] = fx.ghosts[fx.ghosts.length - 1]; fx.ghosts.pop(); } }
  fx.blink += dt;
  fx.shake = Math.max(0, fx.shake - FEEL.shakeDecay * dt); fx.tired = Math.max(0, fx.tired - FEEL.shakeRest * dt); fx.zoomCool = Math.max(0, fx.zoomCool - dt);
  fx.wallFlash = Math.max(0, fx.wallFlash - dt);
  fx.heroPush = Math.max(0, fx.heroPush - dt); fx.heroFlash = Math.max(0, fx.heroFlash - dt);
  fx.stunText = Math.max(0, fx.stunText - dt);
  const shoved = !!battle && battle.enemies.some((e) => e.st === 'deck' && e.deckPush);
  fx.brace = shoved ? D.HIT5.braceHold : Math.max(0, fx.brace - dt);
  fx.braceDust = Math.max(0, fx.braceDust - dt);
  if (shoved && fx.braceDust <= 0) { fx.braceDust = D.HIT5.braceDustT; const bx = battle.hero.x - D.HIT5.braceFoot; if (!gearUnder(bx)) addSpr('fx/dust', bx, B.heroFeetY() + D.HERO.art.footDropCombat, 0); }   // (brief 4 #16: no puff on top of a machine)
}

const STEP = 1 / 60;
function stepBattle(dt) {
  input.moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (padOn()) { const thumbs = pad.read(); input.moveX = thumbs.moveX || input.moveX; input.fire = thumbs.fire; }
  input.aimX = mouse.x + BG.lag() + bossPan(); input.aimY = mouse.y;   // v0.7.3: the camera lag shifts the picture only, never the aim
  if (sweepActive()) { input.fire = false; input.reload = false; }   // v0.7.5: no firing while the camera sweeps (the first wave time is unchanged)
  const hx = battle.hero.x;
  if (input.moveX !== 0) heroAnimT += dt;
  const sp = heroSmall(KIT.lookOf(battle.hero.gun));
  if (sp) { const q = heroSmallPose(battle); battle.hero.artDy = bodyGlide(sp, 'hero', q, battle.time, heroWalk).upper / 2; battle.hero.artDx = 0; }
  else { battle.hero.artDy = heroArtDy(artOf('hordea/hordea_walk')); battle.hero.artDx = heroArtDx(artOf('hordea/hordea_walk')); }
  battle.god = Cheat.state.god;   // v0.7.5 cheat window: invincible
  battle.phone = PHONE;   // the canyon wind pushes a thumb aim less far (C.windPush)
  if (battle.god) Cheat.mark(run);
  battle.markMinR = PHONE ? Math.ceil(D.PHONE.markPx / 2 / cssK) : 0;   // phone only: the mark and its hit range grow together
  const S = PHONE && fill.on && pad && pad.layout() ? pad.layout().spot : null;   // phone only: no mark comes up under a thumb button or a top plate
  battle.markPads = S ? [S.fire, S.load, S.skill].filter(Boolean) : null;
  const bar = battle.boss && !battle.boss.dead && battle.boss.type === 'raid';   // the train's fight draws only its own bar up there (94: under the pause button too; the ring is drawn half again as wide as its hit range)
  battle.markMinY = S ? (bar ? fill.top + 94 * fill.k + Math.ceil(battle.markMinR * 0.5) : Math.max(hudLow.trip || 0, hudLow.wallet || 0)) + battle.markMinR + 6 : 0;
  battle.viewTop = S ? fill.top : 0;   // the first picture row that shows (the digging machine sizes its red ring by it)
  battle.skyMinY = PHONE && fill.on ? Math.max(hudLow.trip || 0, hudLow.wallet || 0) : 0;   // phone: gliders keep below the top plates
  if (battle.practice) window.I4PRACTICE.step(battle, input, dt); else B.step(battle, input, dt);
  heroWalk += Math.abs(battle.hero.x - hx);
  guideEv.walked += Math.abs(battle.hero.x - hx);
  for (const e of battle.events) {
    if (e.t === 'hit' && e.owner === 'hero') guideEv.hits.push(e.id);
    else if (e.t === 'reload' && e.who === 'hero' && !(battle.hero.ammo[battle.hero.gun] > 0)) guideEv.reloadEmpty = true;
    else if (e.t === 'eqFire') guideEv.gear = true;
  }
  fx.smMove = battle.hero.x - hx;
  { const rl = battle.hero.reloadT > 0 && battle.hero.reloadTotal > 0; if (rl && !fx.reloadWas) addMag(KIT.lookOf(battle.hero.gun)); fx.reloadWas = rl; }
  input.reload = false; input.skill = false; input.skill2 = false;
  onEvents(battle.events);
  const at = mendSpot();
  if (at) {
    weldT += dt;
    if (weldT >= 1.5) { weldT = 0; sfx('weld'); if (fx.nums.length < 80) fx.nums.push({ x: at.x, y: at.y - 8, v: '+', life: FEEL.dmgNumberLife, color: '#7fe38f', big: true }); }
  } else weldT = 0;
}
function update(dt) {
  if (cheatBusy) return;   // v0.7.5: a day jump is building the state
  const guideDt = dt;
  if (Cheat.state.speed > 1) { fx.hitstop = 0; fx.slow = 0; fx.zoom = null; }   // fast forward: no freeze / slow-motion / zoom
  if (scene === 'battle' && battle && !overlay) {   // v0.7.5: hit stop freezes the picture for a few frames, a boss kill runs 0.4 s at 0.3x (real time stays real for the win/lose timers)
    const real = dt;
    if (fx.hitstop > 0) { fx.hitstop -= real; dt = 0; }
    else if (fx.slow > 0) { fx.slow -= real; dt = real * D.HITFEEL.slowK; }
    fx.hsCool = Math.max(0, fx.hsCool - real);   // (updateFx ages it again with the scaled dt; harmless)
    fx.killCool = Math.max(0, fx.killCool - real);
  }
  if (scene === 'battle' && battle && !overlay && !talk) {   // a talk in a battle scene is the arrival one: the won battle stands still
    const n = Math.min(6, Math.ceil(dt / STEP - 0.05));
    for (let i = 0; i < n && scene === 'battle'; i++) stepBattle(Math.min(STEP * 1.05, dt / n));
    bannerT = Math.max(0, bannerT - dt);
    if (storyT > 0 && !storyHeld()) storyT -= dt;
    I4RADIO.tick(D, dt);
    if (winT > 0) { winT -= dt; if (winT <= 0) { winT = 0; finishWin(); } }
    if (loseT > 0) { loseT -= dt; if (loseT <= 0) { loseT = 0; doEnd('lose'); overlay = 'lose'; renderUI(); } }
  } else if (scene === 'night' || scene === 'eve') {
    I4NOTE.tick(D, dt);
    updateStreet(dt);
  } else if (scene === 'plant') {
    plantT += dt;
    const sk = plantView.skip;
    if (sk) {
      sk.t += dt; const k = D.PLANT.smooth(sk.t / 0.55);
      plantT = lerp(sk.from, D.PLANT.growEnd, k); plantView.pan = lerp(sk.pan, plantView.travel, k);
      if (k >= 1) { plantT = D.PLANT.growEnd; plantView.skip = null; }
    } else plantView.pan = plantView.travel * D.PLANT.smooth((plantT - D.PLANT.hold) / (D.PLANT.panEnd - D.PLANT.hold));
    const count = D.PLANT.count(plantT, finalResult.tree);
    if (count !== plantView.count) { plantView.count = count; renderUI(); }
    if (plantT >= D.PLANT.sec) endPlant();
  }
  if (run && !run.ended && !paused() && !practicing() && PLAY_SCENES.indexOf(scene) >= 0) run.record.playSec += dt;
  if (!paused()) {
    updateTrain(dt);
    wheelDust = trainV > 0.08 ? 1 : Math.max(0, wheelDust - dt / 0.5);   // wheel puffs: none are made while standing, what is left is gone in 0.5 s
    if (bg25.ready) BG.update(dt, { V: RUN_LOOK.speed * trainV * VIEW.bgSpeed, trainX, wheels: D.ART.wheelX.map(function (w) { return D.ART.tailcarX + w; }), carRight: GEO.carR });
  }
  updateFx(dt);
  if (!paused()) bossFx.age(guideDt);
  updateTalk(dt);
  updateFace(dt);
  guideFrame(guideDt);
  if (window.I4PRACTICE) window.I4PRACTICE.frame(guideDt, practicing() && !overlay && !talk, phoneSpots());
  if (scene === 'title') titleUpdate(dt);
}
let lastT = performance.now(), valleyAt = 0;
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastT) / 1000));
  if (scene === 'battle' && !overlay && !document.hidden && Cheat.state.speed === 1) paceStep(now - lastT);
  lastT = now;
  if ((window.devicePixelRatio || 1) !== fitDpr) fit();
  if (now - valleyAt > 1000) { valleyAt = now; prewarmValleys(); }
  const reps = (scene === 'battle' && !overlay && !cheatBusy) ? Cheat.state.speed : 1;   // v0.7.5: fast forward = several updates per picture
  for (let i = 0; i < reps; i++) update(dt);
  if (cheatPanel) cheatPanel.refresh(run, scene);
  Sound.frame({ scene: scene, overlay: overlay, battle: battle, speed: Cheat.state.speed, gliding: hd.on && dock.on && dock.b === battle && dock.rem > 40 }, settings.volume);   // gliding: still rolling in to the platform
  Music.frame(D, { scene: scene, overlay: overlay, talk: !!talk, battle: battle, zone: zoneKey(), next: run && !run.ended ? C.zoneOf(run, run.day) : 'home', speed: Cheat.state.speed, final: finalResult && finalResult.final && finalResult.final.outcome }, settings.music);
  draw();
  stepLose(overlay === 'lose' ? ui : null, now);
  padSync();
  tipShow();
  requestAnimationFrame(frame);
}

function font(size, bold, small) { return (bold ? 'bold ' : '') + size + 'px ' + (small ? 'Galmuri9' : 'Galmuri11') + ', sans-serif'; }
function text(str, x, y, size, color, align, bold, small) {
  ctx.font = font(size, bold, small);
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = 'rgba(8,10,14,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || '#ece9df';
  ctx.fillText(str, x, y);
}
const numPics = new Map();
function numPic(str, size, color) {
  const key = str + '|' + size + '|' + color;
  let s = numPics.get(key);
  if (s !== undefined) return s;
  try {
    const face = size >= 19 ? { px: 36, fam: 'Galmuri11', bold: true } : size >= 14 ? { px: 30, fam: 'Galmuri9', bold: false } : { px: 24, fam: 'Galmuri11', bold: true };
    const px = face.px, pad = 4, base = pad + Math.round(px * 0.83), f = (face.bold ? 'bold ' : '') + px + 'px ' + face.fam + ', sans-serif';
    const glyph = document.createElement('canvas'), gc = glyph.getContext('2d', { willReadFrequently: true });
    gc.font = f;
    glyph.width = Math.ceil(gc.measureText(str).width) + pad * 2 + 4; glyph.height = px + pad * 2;
    gc.font = f; gc.fillStyle = color;
    gc.fillText(str, pad, base);
    if (px === 30) gc.fillText(str, pad + 3, base);   // this face has no bold of its own: one dot wider
    const d = gc.getImageData(0, 0, glyph.width, glyph.height), a = d.data;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] >= 120 ? 255 : 0;
    gc.putImageData(d, 0, 0);
    const edge = document.createElement('canvas'), ec = edge.getContext('2d');
    edge.width = glyph.width; edge.height = glyph.height;
    ec.drawImage(glyph, 0, 0);
    ec.globalCompositeOperation = 'source-in'; ec.fillStyle = '#0c0a10'; ec.fillRect(0, 0, edge.width, edge.height);
    s = document.createElement('canvas'); s.width = glyph.width; s.height = glyph.height;
    const sc = s.getContext('2d');
    for (const o of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2], [0, 3]]) sc.drawImage(edge, o[0], o[1]);
    sc.drawImage(glyph, 0, 0);
    s.base = base / 2; s.mid = (pad + gc.measureText(str).width / 2 + (px === 30 ? 1.5 : 0)) / 2;
  } catch (err) { s = null; }
  if (numPics.size > 400) numPics.clear();
  numPics.set(key, s);
  return s;
}
function dmgText(str, x, y, size, pop, color) {
  const s = numPic(str, size, color || '#ece9df');
  if (!s) { text(str, x, y, Math.round(size * pop), color, 'center', true); return; }
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s, Math.round((x - s.mid * pop) * 2) / 2, Math.round((y - s.base * pop) * 2) / 2, s.width / 2 * pop, s.height / 2 * pop);
  ctx.imageSmoothingEnabled = sm;
}
function textPlain(str, x, y, size, color, align, bold) {   // no outline: dark text on the light art plates
  ctx.font = font(size, bold); ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function bar(x, y, w, h, ratio, col, back) {
  rect(x, y, w, h, back || 'rgba(0,0,0,0.55)');
  rect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(ratio, 0, 1)), h - 2, col);
}
function hpBar(x, y, w, ratio, elite) {
  rect(x, y - 1, w, 7, '#14090c');
  rect(x + 1, y, w - 2, 5, '#3f2a2e');
  const f = Math.max(0, (w - 2) * clamp(ratio, 0, 1));
  rect(x + 1, y, f, 2.5, elite ? '#ffe48a' : '#ff9377');
  rect(x + 1, y + 2.5, f, 2.5, elite ? '#cf8a1f' : '#c02f3a');
}

const STATION_LOOK = {   // [wall color, roof color, tall?]
  tank: ['#5d7f95', '#3d566a', 'tank'], market: ['#9a7b4f', '#6e5535', 'awning'], mine: ['#6b645a', '#443f38', 'frame'],
  signal: ['#7d7f88', '#4b4d56', 'tower'], green: ['#6f9a62', '#46703c', 'glass'],
};
function drawStationBuilding(x, id, fresh, gy) {
  const L = STATION_LOOK[id] || STATION_LOOK.tank;
  const base = gy - 4;
  rect(x - 90, base - 90, 180, 90, L[0]);
  rect(x - 96, base - 102, 192, 14, L[1]);
  rect(x - 22, base - 56, 44, 56, '#2a2d35');
  if (L[2] === 'tank') { ctx.fillStyle = '#7ea0b6'; ctx.beginPath(); ctx.ellipse(x + 50, base - 140, 36, 40, 0, 0, Math.PI * 2); ctx.fill(); rect(x + 30, base - 104, 4, 20, L[1]); rect(x + 66, base - 104, 4, 20, L[1]); }
  else if (L[2] === 'awning') { for (let i = 0; i < 6; i++) rect(x - 90 + i * 30, base - 70, 30, 14, i % 2 ? '#d9c8a0' : '#b0553f'); }
  else if (L[2] === 'frame') { ctx.strokeStyle = L[1]; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 30, base - 102); ctx.lineTo(x + 56, base - 170); ctx.lineTo(x + 82, base - 102); ctx.stroke(); }
  else if (L[2] === 'tower') { rect(x + 40, base - 190, 24, 90, L[1]); rect(x + 32, base - 200, 40, 12, L[0]); rect(x + 50, base - 224, 4, 26, '#c0c2c9'); }
  else if (L[2] === 'glass') { for (let i = 0; i < 4; i++) rect(x - 80 + i * 40, base - 140, 30, 40, '#a5d09a'); }
  text20(Tk('station', id), x, base - 112, '#ffffff', 'center');
  rect(x - 5, base - 46, 10, 10, fresh ? '#ffe7a8' : '#3a3d45');
}
const hubSignRects = [];   // every name plate / plank sign drawn this frame: the 'E ...' prompt steps under them
const hubPlates = [];   // this frame's clickable car name plates (world x/y/w/h + the car's door spot): a click = she walks there by herself
function hubTagW(label, key) { return Math.ceil(stWidth(label, 18, 700)) + 28 + (key && !PHONE ? 28 : 0); }
function hubTag(label, x, y, w, h, col, key, down) {   // key: the one she can use (mint edge); the E cap only where there is a keyboard
  const line = key ? V5C.mint : V5C.rule;
  if (down != null) {
    const px = Math.round(clamp(down, x + 14, x + w - 14));
    ctx.fillStyle = line; ctx.beginPath(); ctx.moveTo(px - 8, y + h); ctx.lineTo(px + 8, y + h); ctx.lineTo(px, y + h + 8); ctx.fill();
  }
  stBox(x + 1, y + 1, w - 2, h - 2, 8, V5C.panel, line, 2);
  let tx = x + w / 2;
  if (key && !PHONE) {
    stBox(x + 8, y + h / 2 - 11, 22, 22, 5, V5C.mint);
    stText('E', x + 19, y + h / 2 + 6, 15, V5C.ink, 'center', 900);
    tx += 14;
  }
  stText(label, tx, y + h / 2 + 6.5, 18, col || '#ffffff', 'center', 700);
}
const BOARD_PAINT = { tank: [58, 88, 98], market: [138, 58, 50], mine: [92, 70, 52], signal: [58, 68, 104], green: [62, 94, 60] };
const boardPics = {};
function boardPic(name, id, w, h) {
  const key = name + id + w;
  if (boardPics[key]) return boardPics[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), base = BOARD_PAINT[id] || BOARD_PAINT.market, wood = [150, 112, 74];
  let sd = 7; for (const ch of name) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const px = function (rgb, k, x, y, ww, hh, a) { g.globalAlpha = a == null ? 1 : a; g.fillStyle = 'rgb(' + rgb.map(function (v) { return Math.round(clamp(v * k, 0, 255)); }).join(',') + ')'; g.fillRect(x, y, ww, hh || 1); g.globalAlpha = 1; };
  px([24, 18, 20], 1, 0, 0, w, h);
  const seam = Math.round(h / 2);
  for (let y = 5; y < h - 5; y++) {   // the planks: lit from above, darker towards the seam and the foot
    const t = y < seam ? (y - 5) / (seam - 5) : (y - seam) / (h - 5 - seam);
    px(base, 1.16 - 0.34 * t - (y < seam ? 0 : 0.07), 5, y, w - 10);
  }
  for (let i = 0; i < w * 0.9; i++) {   // the grain runs along the plank
    const y = 6 + Math.floor(rnd() * (h - 12)), x = 5 + Math.floor(rnd() * (w - 34)), l = 6 + Math.floor(rnd() * 24);
    px(base, rnd() < 0.5 ? 0.72 : 1.28, x, y, Math.min(l, w - 6 - x), 1, 0.35 + 0.3 * rnd());
  }
  for (let i = 0; i < 26; i++) {   // bare wood where the paint has come off: mostly at the ends and along the seam
    const end = rnd() < 0.7, x = end ? (rnd() < 0.5 ? 5 + Math.floor(rnd() * 12) : w - 18 + Math.floor(rnd() * 10)) : 8 + Math.floor(rnd() * (w - 24));
    const y = end ? 6 + Math.floor(rnd() * (h - 13)) : seam - 2 + Math.floor(rnd() * 4), l = 2 + Math.floor(rnd() * 6);
    px(wood, 0.95 + 0.25 * rnd(), x, y, Math.min(l, w - 6 - x), 1 + (rnd() < 0.35 ? 1 : 0), 0.9);
    px(wood, 0.55, x, y + 2, Math.min(l, w - 6 - x), 1, 0.4);
  }
  px([20, 14, 16], 1, 5, seam, w - 10, 1); px(base, 1.42, 5, seam + 1, w - 10, 1, 0.7);
  for (let i = 0; i < 4; i++) { const f = [0, 0, w, 0][i], v = i < 2; if (v) { const y = i ? h - 6 : 1; for (let k = 0; k < 5; k++) px(wood, [1.3, 1.02, 0.86, 0.72, 0.5][k], 1, y + k, w - 2); } else { const x = f ? w - 6 : 1; for (let k = 0; k < 5; k++) px(wood, [1.12, 0.94, 0.84, 0.7, 0.52][k], x + k, 6, 1, h - 12); } }
  for (let i = 0; i < w / 5; i++) { const y = rnd() < 0.5 ? 2 + Math.floor(rnd() * 3) : h - 5 + Math.floor(rnd() * 3), x = 3 + Math.floor(rnd() * (w - 20)); px(wood, rnd() < 0.6 ? 0.55 : 1.45, x, y, 3 + Math.floor(rnd() * 10), 1, 0.55); }
  for (const x of [2, w - 12]) for (const y of [2, h - 12]) {   // iron corner straps with a bolt
    px([70, 74, 84], 1, x, y, 10, 10); px([70, 74, 84], 1.6, x, y, 10, 1); px([70, 74, 84], 1.3, x, y, 1, 10); px([70, 74, 84], 0.5, x, y + 9, 10, 1); px([70, 74, 84], 0.6, x + 9, y, 1, 10);
    px([26, 26, 32], 1, x + 3, y + 3, 5, 5); px([176, 180, 190], 1, x + 3, y + 3, 4, 4); px([236, 238, 242], 1, x + 4, y + 3, 2, 1); px([120, 74, 48], 1, x + 3, y + 8, 2, 1, 0.8);
  }
  g.font = 'bold 24px Galmuri11, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const ty = Math.round(h / 2) + 9, tx = Math.round(w / 2);
  g.fillStyle = 'rgba(18,10,12,0.75)'; g.fillText(name, tx + 2, ty + 2);
  g.fillStyle = '#f3e6c6'; g.fillText(name, tx, ty);
  g.save(); g.globalCompositeOperation = 'source-atop';   // the letters are painted on: the grain and the wear go through them a little
  for (let i = 0; i < 60; i++) { const y = ty - 21 + Math.floor(rnd() * 24), x = tx - w / 3 + Math.floor(rnd() * w * 0.62); px(base, 0.8, x, y, 2 + Math.floor(rnd() * 6), 1, 0.3); }
  g.restore();
  return (boardPics[key] = c);
}
function drawGuestTag(label, cx, y) {   // somebody here has something to say: the same tag with a warm mark in front
  const w = hubTagW(label) + 28, x = Math.round(cx - w / 2), px = Math.round(cx);   // 28 = the "!" mark, on a phone too
  ctx.fillStyle = V5C.warm; ctx.beginPath(); ctx.moveTo(px - 8, y + 32); ctx.lineTo(px + 8, y + 32); ctx.lineTo(px, y + 40); ctx.fill();
  stBox(x + 1, y + 1, w - 2, 30, 8, V5C.panel, V5C.warm, 2);
  stBox(x + 8, y + 5, 22, 22, 11, V5C.warm);
  stText('!', x + 19, y + 22, 16, V5C.ink, 'center', 900);
  stText(label, x + w / 2 + 14, y + 22.5, 18, '#ffffff', 'center', 700);
}
function hubPlate(label, cx, y, col, car) {   // a car name plate
  const w = hubTagW(label), h = 32;
  if (car) hubPlates.push({ x: cx - w / 2, y: y, w: w, h: h, tx: car.x0 + car.useX });
  hubSignRects.push({ x: cx - w / 2, y: y, w: w, h: h });
  ctx.save(); if (talk) ctx.globalAlpha *= 0.3;   // v0.7.7.1 (item 8): while a dialogue box is open the car plates fade to 30%
  hubTag(label, cx - w / 2, y, w, h, col);
  ctx.restore();
}
let hubNearId = null;   // v0.7.7.1: the car (or person) she stands next to this frame (null while a window or a talk is open)
function hubLocked() { return scene === 'eve' && !hubOpen(); }   // the vault station before the first run ends
function hubDone(c, y) {   // a car whose work is done at this stop: a drawn check mark and one short word
  const x = c.x0 + c.w / 2;
  ctx.save(); ctx.strokeStyle = 'rgba(220,225,235,0.8)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 5, y + 13); ctx.lineTo(x + 20, y - 15); ctx.stroke();
  ctx.restore();
  text20(T('night.usedShort'), x, y + 44, 'rgba(220,225,235,0.9)', 'center');
  hudTips.push({ x: x - 40 - hubCam, y: y - 34, w: 80, h: 90, s: T('night.used') });
}
function hubSignOf(c, nearId) {   // the words of that sign
  const id = c.id, f = D.FACILITIES[id];
  let s;
  if (id === 'loco') s = T('hub.loco');
  else if (id === 'tail') s = T('hub.tail');
  else if (id === 'sail') s = f.name + ' \u00b7 ' + T('eve.tile.sail');
  else if (f && !f.base && !village.fac[id]) { const cost = C.buildCost(village, id); s = f.name + (cost === null ? '' : ' \u00b7 ' + T('eve.cost') + ' ' + cost); }
  else s = Tk('fac', id) + (HUB_TILES.indexOf(id) >= 0 ? ' \u00b7 ' + Tk('eve.tile', id) : '');
  return { s: s, key: id === nearId && !hubLocked() };
}
function hubMarkTiles() {   // the button of the car she stands in is lit; follows her as she walks
  if (!ui.querySelectorAll) return;
  const here = hubCarAt(street.x);
  for (const b of ui.querySelectorAll('.vtile')) b.classList.toggle('here', b.dataset.hub === here);
}
function drawHubEveSigns(L) {
  if (talk || overlay) return;
  const here = hubCarAt(street.x), near = hubLocked() ? null : nearestObject(street.x), ids = [here];
  if (hubHover && hubHover !== here) ids.push(hubHover);
  for (const id of ids) {
    const c = L.byId[id];
    if (!c || c.x1 < hubCam + 40 || c.x0 > hubCam + W - 40) continue;
    const sign = hubSignOf(c, near ? near.id : null), w = hubTagW(sign.s, sign.key), lo = hubCam + 8, hi = hubCam + W - 8 - w;
    const x = Math.round(clamp(c.x0 + c.w / 2 - w / 2, lo, hi)), y = Math.round(hubCarTop(c) - 40 - (id === 'tail' ? D.HUB.art.tailPlateLift : 0));
    hubSignRects.push({ x: x, y: y, w: w, h: 32 });
    hubTag(sign.s, x, y, w, 32, '#ffffff', sign.key, c.x0 + c.w / 2);
    hubPlates.push({ x: x, y: y, w: w, h: 32, tx: c.x0 + c.useX });
  }
}
function hubSign(label, cx, y, col) {   // a small sign (the "value N" sign on a cover)
  const w = hubTagW(label), h = 30;
  hubSignRects.push({ x: cx - w / 2, y: y, w: w, h: h });
  ctx.save(); if (talk) ctx.globalAlpha *= 0.3;
  hubTag(label, cx - w / 2, y, w, h, col);
  ctx.restore();
}
function hubFacLv(id) { const f = D.FACILITIES[id]; return f.base ? 1 : (scene === 'night' ? ((run && run.fac[id]) || 0) : (village.fac[id] || 0)); }
function hubWheels(c, top, h) {   // underframe + two bogies; still pictures (the train stands at the stop)
  const x0 = c.x0, w = c.w, wy = top + h + 6;
  rect(x0, top + h - 4, w, 6, '#1d2026');
  for (const bx of [90, w - 90]) { drawWheel(x0 + bx - 13, wy, 13, 0); drawWheel(x0 + bx + 13, wy, 13, 0); }
}
function hubActSlot(t) {   // which work act is on now: each lasts 4-6 s (D.HUB.people.actEvery), a fixed pseudo-random order
  const E = D.HUB.people.actEvery, d = [];
  let per = 0;
  for (let k = 0; k < 5; k++) { d[k] = E[0] + (E[1] - E[0]) * (((k * 7) % 5) / 4); per += d[k]; }
  const n = Math.floor(t / per) * 5;
  let r = t % per, k = 0;
  while (k < 4 && r >= d[k]) { r -= d[k]; k++; }
  return n + k;
}
let hubDeep = false;   // this frame the vault train is drawn in 3D
function drawHubCarArt(c, night) {   // one car of the cross-section from the art: bogies behind, the room picture, still wheels in front, props of level 2+, name plate
  const id = c.id, r = S3ART.rooms[hubArtId(id)], HA = D.HUB.art, CH = D.HUB.floorY;
  const top = hubCarTop(c), feet = hubCarFeet(c), wcy = CH + HA.wheelCentreDy, fac = D.FACILITIES[id];
  const lv = fac ? hubFacLv(id) : 1, used = night && run && run.night && run.night.used[id];
  const bg = A.img['train/bogie_g'], wh = A.img['train/wheel_g'];
  if (!hubDeep) {   // in 3D the bogies and the car itself are already there behind (hd3dhub.js)
    if (bg) for (const bx of r.bogieX) ctx.drawImage(bg, Math.round(c.x0 + bx - bg.width / 2), wcy - HA.bogieTopOff);
    ctx.drawImage(r.img, c.x0, top, r.w, r.h);
  }
  for (const bx of r.bogieX) for (const sd of [-1, 1]) {
    const wx = c.x0 + bx + sd * HA.wheelDx;
    if (wh) ctx.drawImage(wh, Math.round(wx - wh.width / 2), Math.round(wcy - wh.height / 2)); else drawWheel(wx, wcy, 22, 0);
  }
  const plateY = top - HA.plateGap - 30;
  if (id === 'loco') { if (night) hubPlate(T('hub.loco'), c.x0 + c.w / 2, plateY, null, c); return; }   // 12-24: in the vault station drawHubEveSigns names the cars
  if (id === 'tail') { if (night) hubPlate(T('hub.tail'), c.x0 + c.w / 2, plateY - D.HUB.art.tailPlateLift, null, c); return; }
  if (lv <= 0) {   // the covered empty car (eve: E opens the build window as before)
    const cx = c.x0 + c.w / 2, sl = HUBA.slot, slotTop = sl ? top + r.h - sl.h : top + 92;   // v0.7.7.1: the cover sits on the car's own bottom edge (same wheel row + chassis as every other car)
    if (sl) ctx.drawImage(sl.img, c.x0 + Math.round((c.w - sl.w) / 2), slotTop, sl.w, sl.h);
    if (night) {
      hubPlate(Tk('fac', id), cx, plateY, 'rgba(220,225,235,0.7)', c);
      if (hubNearId === id) hubSign(T('hub.empty'), cx, slotTop - 40, '#f4f1e8');   // only when she stands at the car
    }
    return;
  }
  if (lv >= HA.propLv) {   // level 2+: two extra props on the floor
    const p1 = HUBA.props[id + '_1'], p2 = HUBA.props[id + '_2'];
    if (p1) ctx.drawImage(p1.img, c.x0 + HA.propInset, feet - p1.h, p1.w, p1.h);
    if (p2) ctx.drawImage(p2.img, c.x0 + c.w - HA.propInset - p2.w, feet - p2.h, p2.w, p2.h);
  }
  if (used) {
    rect(c.x0 + 16, top + 34, c.w - 32, feet - top - 34, 'rgba(8,10,20,0.4)');
    hubDone(c, top + 110);
  }
  if (night) hubPlate(Tk('fac', id) + (fac.base ? '' : ' ' + T('shop.level') + lv), c.x0 + c.w / 2, plateY, used ? 'rgba(220,225,235,0.6)' : '#ffffff', c);
}
function drawHubLoco(c, night) {
  if (HUBA.on) { drawHubCarArt(c, night); return; }
  const x0 = c.x0, w = c.w, fy = D.HUB.floorY, h = hubRoomInfo('loco').h, top = fy - c.floorY;
  rect(x0, top + 70, w, h - 70, night ? '#464b58' : '#7e7a6c');
  rect(x0, top + 120, 92, h - 120, night ? '#383c47' : '#6d6a5d');
  rect(x0 + 120, top, w - 120, h, night ? '#505666' : '#8c8777');
  rect(x0 + 120, top, w - 120, 20, '#8a4a3a');
  rect(x0 + 190, top + 40, 80, 56, night ? '#2a2f3a' : '#cfe0ea');
  rect(x0 + 60, top + 36, 16, 36, '#2a2d35');                               // exhaust pipe
  rect(x0, fy - 3, w, 6, '#1c1e24');
  hubWheels(c, top, h);
  if (night) hubPlate(T('hub.loco'), x0 + w / 2, top - D.HUB.roofGap - 30);
}
function drawHubTail(c, night) {
  if (HUBA.on) { drawHubCarArt(c, night); return; }
  const x0 = c.x0, w = c.w, fy = D.HUB.floorY, h = hubRoomInfo('tail').h, top = fy - c.floorY;
  rect(x0, fy, w, top + h - fy, night ? '#4a4f5a' : '#9b957f');             // an open flatcar: deck, rail and two machine boxes
  rect(x0, fy - 3, w, 5, '#1c1e24');
  ctx.strokeStyle = night ? '#6c717c' : '#76705e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0 + 6, fy); ctx.lineTo(x0 + 6, fy - 64); ctx.lineTo(x0 + w - 6, fy - 64); ctx.lineTo(x0 + w - 6, fy); ctx.stroke();
  rect(x0 + 40, fy - 30, 36, 28, MACH_COLOR); rect(x0 + w - 90, fy - 30, 36, 28, MACH_COLOR);
  hubWheels(c, top, h);
  if (night) hubPlate(T('hub.tail'), x0 + w / 2, fy - 64 - D.HUB.roofGap - 30 - D.HUB.art.tailPlateLift);
}
function drawHubRoom(c, night) {
  if (HUBA.on) { drawHubCarArt(c, night); return; }
  const id = c.id, x0 = c.x0, w = c.w, fy = D.HUB.floorY, h = hubRoomInfo(id).h, top = fy - c.floorY;
  const lv = hubFacLv(id), used = night && run && run.night && run.night.used[id];
  const plateY = top - D.HUB.roofGap - 30;
  hubWheels(c, top, h);
  if (lv <= 0) {   // the covered empty car: nothing built here yet (eve: the E key opens the build window as before)
    rect(x0, top, w, h, night ? '#262a32' : '#58554b');
    ctx.save(); ctx.beginPath(); ctx.rect(x0, top, w, h); ctx.clip();
    ctx.strokeStyle = night ? 'rgba(120,128,142,0.22)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 10;
    for (let k = -h; k < w; k += 44) { ctx.beginPath(); ctx.moveTo(x0 + k, top + h); ctx.lineTo(x0 + k + h, top); ctx.stroke(); }
    ctx.restore();
    rect(x0, fy - 3, w, 5, '#15171c');
    if (night) {
      hubPlate(Tk('fac', id), x0 + w / 2, plateY, 'rgba(220,225,235,0.7)');
      text(T('hub.empty'), x0 + w / 2, top + 100, 14, '#e9eef2', 'center', true);
    }
    return;
  }
  const B_ = D.HUB.bright;
  rect(x0, top, w, h, night ? '#3b404b' : '#7b7767');                          // car body
  rect(x0, top, w, 22, FAC_ROOF[id] || '#7d705c');                              // roof band: a colour per car kind
  rect(x0 + 8, top + 26, w - 16, fy - top - 26, night ? (used ? '#2c3038' : '#555b69') : '#8f8a7a');   // the lit room (inner height ~180)
  rect(x0 + 8, fy - 26, w - 16, 26, 'rgba(0,0,0,0.16)');                         // wainscot
  rect(x0, fy - 3, w, 5, '#15171c');                                            // the common floor line
  const win = night ? (used ? '#20242c' : '#3d4352') : '#d9e6ee';
  rect(x0 + 28, top + 46, 56, 46, win); rect(x0 + w - 84, top + 46, 56, 46, win);
  const dx = x0 + c.useX;
  rect(dx - 18, fy - 76, 36, 76, used ? (night ? '#262a31' : '#6a604e') : (night ? '#6c6f79' : '#c9bfa6'));   // the door spot: E works here
  rect(dx - 18, fy - 76, 36, 4, 'rgba(255,255,255,0.18)');
  rect(dx - 70, fy - 34, 30, 34, MACH_COLOR); rect(dx + 44, fy - 24, 34, 24, MACH_COLOR);   // two small machine boxes (stand-in for the stage-2 props)
  if (night) hubPlate(Tk('fac', id) + (D.FACILITIES[id].base ? '' : ' ' + T('shop.level') + lv), x0 + w / 2, plateY, used ? 'rgba(220,225,235,0.6)' : '#ffffff');
  if (used) hubDone(c, top + 110);
}
const STATION_AT = { hordea: 0, puncta: 6.3, ignea: 1.7, natans: 9.1, aparine: 4.9, arguta: 2.2, bicola: 0, drosera: 4.1 };
function stationSheet(img, j) {   // calm = the opening breathing steps (ms); sigAt = where the signature pose begins (ms)
  const a = j.acts.breathe, s = j.acts.signature || a;
  let total = 0, calm = 0, sigAt = null, open = true;
  for (const st of j.routine) {
    if (st[0] < a[0] || st[0] >= a[0] + a[1]) open = false;
    if (sigAt === null && st[0] >= s[0] && st[0] < s[0] + s[1]) sigAt = total;
    if (open) calm += st[1];
    total += st[1];
  }
  return { img: img, cw: j.cell[0], ch: j.cell[1], ax: j.anchor[0], ay: j.anchor[1], d: j.density || 1, routine: j.routine, total: total, calm: calm || total, sigAt: sigAt || 0 };
}
function drawStation(S, x, fy, face, sec, g = ctx) {   // the sheet faces right; its routine is [frame, ms] steps, played round and round
  let left = (sec * 1000) % S.total, f = S.routine[0][0];
  for (const st of S.routine) { f = st[0]; if (left < st[1]) break; left -= st[1]; }
  const px = snapPx(x);
  g.save();
  if (face < 0) { g.translate(px, 0); g.scale(-1, 1); g.translate(-px, 0); }
  g.drawImage(S.img, f * S.cw, 0, S.cw, S.ch, snapPx(px - S.ax / S.d), snapPx(fy - (S.ay + 1) / S.d), S.cw / S.d, S.ch / S.d);
  g.restore();
}
function placeTint(x) { return HW.placeLight(D.HUB.light, x, hubLay().cars, scene === 'night', run && run.night ? C.stationNow(run) : '', hubOpenCar, function (id) { return HUBA.on && hubNewRoom(S3ART.rooms[hubArtId(id)]); }); }
function withEdge(x, fy, paint, span, tint) {   // somebody on the hub: the shadow under the feet, the thin light round them at night, then the person in the light of the place
  const inked = function (g) { inkRound(g, x, fy, paint); };
  if (!HUBA.on) { PPL().edge(ctx, inked, x, fy, darkPlace(), false); inked(ctx); return; }
  HW.footShadow(ctx, x + (span ? span.dx : 0), fy, span ? span.w : 30);
  PPL().edge(ctx, inked, x, fy, darkPlace(), false);
  inkRound(ctx, x, fy, function (g) { HW.drawLit(g, pixelK, x, fy, tint || placeTint(x), paint); });   // round the lit person, so the line stays dark
}
function drawHubWorker(S, who, x, fy, now = hubT, g = ctx) {   // the stop folk: breathing turns slowly; every few seconds their other act for a moment
  const work = Object.keys(S.acts).find(function (n) { return n !== 'breathe'; });
  const u = now % 6.5, busy = work && u < 2;
  const a = S.acts[busy ? work : 'breathe'];
  const f = a[0] + Math.floor(busy ? u * D.HUB.art.actFps : now * 2) % a[1];
  g.drawImage(S.img, f * S.cw, 0, S.cw, S.ch, snapPx(x - (S.ax + (S.shift[f] || 0)) / S.d), snapPx(fy - (S.ay + 1) / S.d), S.cw / S.d, S.ch / S.d);
}
function hubDrop(x) {   // where the soles are, from the floor line (+ = lower): on the train D.HUB.foot.up above the floor's near edge, eased down onto the platform
  if (!HUBA.on) return D.HERO.art.footDrop;
  const F = D.HUB.foot;
  if (scene !== 'night') return -F.up;
  const t = Math.max(0, Math.min(1, (x - (hubLay().total - 30)) / 50));
  return -F.up + (F.ground + F.up) * t;
}
function drawHubPersonArt(p, fy) {   // art: everyone's station pose; a rider's standing picture if the sheet is missing; false = the code drawing
  const S = HUBA.ppl[p.who];
  if (S) {
    const tl = hubLay().byId.tail, sec = hubT + (STATION_AT[p.who] || 0);
    const feet = fy + (HUBA.on ? hubDrop(p.x) : 0), face = p.type && p.x >= tl.x0 + tl.w / 2 ? -1 : 1;   // riders look toward the car's middle
    withEdge(p.x, feet, function (g) { drawStation(S, p.x, feet, face, sec, g); });
    return true;
  }
  const cn = p.type ? D.ART.compDir[p.type] : null, body = cn ? artOf(cn + '/body') : null;
  const sm = p.type ? compSmall(p.type) : null;
  if (sm) {
    const tl = hubLay().byId.tail;
    const o = { x: snapPx(p.x), y: snapPx(fy + hubDrop(p.x)), face: p.x < tl.x0 + tl.w / 2 ? 1 : -1, gun: sm.gun, deg: 40, pose: 'stand', gaze: 'up' };
    withEdge(o.x, o.y, function (g) { drawSmall(g, sm.p, o); });
    return true;
  }
  if (!body) return false;
  const tail = hubLay().byId.tail, look = p.x < tail.x0 + tail.w / 2 ? 1 : -1, x = Math.round(p.x), y = Math.round(fy + hubDrop(p.x));
  ctx.save();
  if (look < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
  ctx.drawImage(body.img, x - body.ax, y - body.ay);
  const arm = artOf(cn + '/arm'), a = D.HERO.art.comp[p.type] || D.HERO.art.comp.gunner;
  if (arm) drawArmArt(arm, x + a.dx, y - a.up, D.HUB.art.restAim || 0, 0, 1, null);
  ctx.restore();
  return true;
}
function drawHubPerson(p) {
  const fy = Math.round(hubFeetY(p.x)), col = D.WHO[p.who].color;
  if (HUBA.on && drawHubPersonArt(p, fy)) return;
  if (p.id === 'p_bicola' || p.id === 'p_arguta') {
    drawPerson(p.x, fy, 46, col, '#e7c9a3', false, 0, false);
    if (p.who === 'bicola') {   // at work: radio / wrench, switching every few seconds
      const radio = Math.floor((hubT + 1.3) / 5) % 2 === 0;
      if (radio) { rect(p.x + 14, fy - 34, 18, 12, '#8a929e'); rect(p.x + 28, fy - 48, 2, 14, '#c0c4cc'); }
      else { ctx.strokeStyle = '#c0c4cc'; ctx.lineWidth = 3; const a = Math.sin(hubT * 7) * 0.5; ctx.beginPath(); ctx.moveTo(p.x + 12, fy - 22); ctx.lineTo(p.x + 12 + Math.cos(a) * 18, fy - 22 + Math.sin(a) * 18); ctx.stroke(); }
    } else { rect(p.x + 12, fy - 34, 16, 20, '#c9b27a'); rect(p.x + 12, fy - 34, 16, 3, '#8a7648'); }   // the ledger
  } else {   // a companion riding in the tail car looks at the car's middle
    const tail = hubLay().byId.tail, look = p.x < tail.x0 + tail.w / 2 ? 1 : -1;
    const cl = COMP_LOOK[p.type] || COMP_LOOK.sniper;
    drawPerson(p.x, fy, 46, col, '#e7c9a3', false, 0, false);
    drawGun(p.x + look * 6, fy - 26, look > 0 ? 0 : Math.PI, cl[1], cl[2], cl[3], 0);
  }
}
let heroStillFrom = 0;   // hubT of the last step: the station pose starts from its calm breathing when the hero stops
let heroTint = null, heroTintT = 0;   // the walker's light eases between places
function drawHubHero() {
  const fy = Math.round(hubFeetY(street.x)), hw = artOf('hordea/hordea_walk'), x = Math.round(street.x);
  const moving = (Math.abs(street.vel || 0) > 1 || street.turnT > 0) && !overlay && !talk;
  const me = walkerId(), sp = hubSmall(), S = HUBA.on ? HUBA.ppl[me] : null, M = HUBA.on ? HUBA.move[me] : null;
  const face = street.dir < 0 ? -1 : 1, y = fy + hubDrop(street.x);
  let tint = null;
  if (HUBA.on) { tint = heroTint = HW.easeLight(heroTint, placeTint(street.x), Math.max(0, hubT - heroTintT)); heroTintT = hubT; }
  if (M && (moving || street.stopT > 0)) {   // their own unarmed walk / run; feet together when stopping or turning
    heroStillFrom = hubT;
    const f = HW.moveFrame(M, { moving: moving && !(street.turnT > 0), running: street.running, dist: heroWalk - (street.walk0 || 0),
                                settle: moving ? 0 : 1 - street.stopT / D.HUB.walkFeel.settlePose });
    withEdge(street.x, y, function (g) { HW.drawMove(g, M, f, street.x, y, face, snapPx); }, HW.footSpan(M, f, face), tint);
    return;
  }
  if (moving) heroStillFrom = hubT;
  if (S && (!moving || (!sp && me !== 'hordea'))) {   // standing = their own station pose (also the stand-in if a walking set is missing)
    withEdge(street.x, y, function (g) { drawStation(S, street.x, y, face, hubT - heroStillFrom, g); }, null, tint);
    return;
  }
  const frame = hw ? (moving ? frameOf(hw, heroAnimT, hw.meta.fps) : D.ART.standFrame) : 0;
  const stepW = HUBA.on && moving ? { dx: 0, w: 26 + 14 * Math.abs(Math.sin(heroWalk / 46 * Math.PI)) } : null;   // no contact data: the shadow breathes with the step
  if (sp) {
    const o = { x: snapPx(street.x), y: snapPx(y), face: face, gun: gunArt(sp, me, 'pistol'), deg: 55,
                pose: moving ? 'walk_fwd' : 'stand', frame: moving ? walkFrame(sp, 'walk_fwd', heroWalk) : 0, gaze: 'up' };
    withEdge(o.x, o.y, function (g) { drawSmall(g, sp, o); }, stepW, tint);
    return;
  }
  if (HUBA.on) HW.footShadow(ctx, street.x, Math.round(y), stepW ? stepW.w : 30);
  if (street.dir < 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
  if (hw) {
    const y = Math.round(fy + hubDrop(street.x));
    drawSheet(ctx, hw, frame, x, y, null);
    const sh = hw.meta.shoulder && hw.meta.shoulder[frame], run_ = moving && street.running;
    const ar = run_ ? HUBA.arm.fwd : HUBA.arm.down;
    if (sh && ar) {   // v0.7.7b: bare arms hung on the walk sheet's shoulder point (swing in code; standing = hanging + 1 px breathing)
      const ph = heroAnimT * hw.meta.fps / hw.meta.frames * Math.PI * 2;
      const ang = moving ? (run_ ? Math.sin(ph) * 0.12 : Math.sin(ph) * 0.55) : 0;
      const bx = x - hw.ax + sh[0], by = y - hw.ay + sh[1] + (moving ? 0 : (Math.sin(hubT * 2.2) > 0 ? 1 : 0));
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang); ctx.drawImage(ar.img, -ar.px, -ar.py); ctx.restore();
    }
  } else drawPerson(x, fy + 6, 46, '#5fae9f', '#e7c9a3', false, heroWalk / 9, false);
  if (street.dir < 0) ctx.restore();
}
function hubTile(im, k, cam, yTop) {   // a strip that repeats left-right and scrolls at k x the camera
  const w = im.width, off = -(((cam * k) % w) + w) % w;
  for (let x = off; x < W; x += w) ctx.drawImage(im, Math.round(x), Math.round(yTop));
}
let hubGroundCol = null;
const HUBG_TILE = 640;
let hubGroundTile = null, hubGroundTileH = 0;
function hubGroundTileOf(h) {
  if (hubGroundTile && hubGroundTileH === h) return hubGroundTile;
  const c = document.createElement('canvas'); c.width = HUBG_TILE; c.height = h; const x = c.getContext('2d');
  const hs = function (a, b) { let n = (a * 374761393 + b * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const wrap = function (v) { return ((Math.round(v) % HUBG_TILE) + HUBG_TILE) % HUBG_TILE; };
  for (let i = 0; i < 760; i++) {   // gravel specks: light and dark, a little bigger lower down (nearer)
    const u = hs(1, i), v = hs(2, i), k = hs(3, i), y = Math.floor(v * (h - 4)), near = v > 0.5 ? 1 : 0;
    x.fillStyle = k < 0.45 ? 'rgba(190,160,128,' + (0.40 + 0.3 * hs(4, i)).toFixed(2) + ')' : k < 0.8 ? 'rgba(8,5,4,' + (0.55 + 0.3 * hs(4, i)).toFixed(2) + ')' : 'rgba(128,106,86,0.6)';
    x.fillRect(wrap(u * HUBG_TILE), y, 2 + near + (k > 0.85 ? 2 : 0), 2 + near);
  }
  x.fillStyle = 'rgba(104,122,66,0.95)';   // dry-grass tufts: three 2px stems
  for (let i = 0; i < 70; i++) {
    const a = wrap(hs(5, i) * HUBG_TILE), y = 8 + Math.floor(hs(6, i) * (h - 22)), hg = hs(7, i) > 0.5 ? 6 : 4;
    x.fillRect(a, y - hg, 2, hg); x.fillRect(wrap(a - 3), y - hg + 2, 2, hg - 2); x.fillRect(wrap(a + 3), y - hg + 2, 2, hg - 2);
  }
  const g = x.createLinearGradient(0, 0, 0, h);   // darker toward the bottom
  g.addColorStop(0, 'rgba(4,3,3,0)'); g.addColorStop(0.2, 'rgba(4,3,3,0.05)'); g.addColorStop(1, 'rgba(4,3,3,0.62)');
  x.fillStyle = g; x.fillRect(0, 0, HUBG_TILE, h);
  hubGroundTile = c; hubGroundTileH = h; return c;
}
function hubTrack(cam, night) {   // v0.7.7.1: the battle track strip under the wheels (its top row = the rail head, as in battle) + the ground below it; code rail when the picture is missing
  const tr = A.on ? A.img['train/track_strip_dry'] : null;
  if (!tr) { rect(0, HUB_RAIL, W, H - HUB_RAIL, night ? '#1a1c20' : '#121317'); rect(0, HUB_RAIL, W, 4, '#3a3d45'); return; }
  if (!hubGroundCol) hubGroundCol = hubEdgeColour(tr, tr.height - 1, 0.7) || '#2a2320';
  const y0 = HUB_RAIL - 1;
  rect(0, y0 + tr.height - 1, W, H - (y0 + tr.height - 1), hubGroundCol);
  ctx.imageSmoothingEnabled = false;
  const w = tr.width, off = -(((cam % w) + w) % w);
  for (let x = off; x < W; x += w) ctx.drawImage(tr, Math.round(x), y0);
  if (night) {   // v0.7.7.3 (28)
    const gy = y0 + tr.height - 1, gh = H - gy;
    if (gh > 8) { const gt = hubGroundTileOf(gh), go = -(((cam % HUBG_TILE) + HUBG_TILE) % HUBG_TILE); for (let x = go; x < W; x += HUBG_TILE) ctx.drawImage(gt, Math.round(x), gy); }
    rect(0, y0, W, H - y0, 'rgba(6,8,14,0.4)');
  }
}
function drawHubBgArt(cam) {   // vault station: far strip (0.2), near strip (0.5), the dark ground; heights measured up from the common chassis line
  const CH = D.HUB.floorY, HA = D.HUB.art, farY = CH - HA.farBottom - HUBA.far.height, nearY = CH - HA.nearBottom - HUBA.near.height;
  rect(0, 0, W, HUB_RAIL, HUBA.farTop);
  hubTile(HUBA.far, D.HUB.farK, cam, farY);
  rect(0, nearY + HUBA.near.height, W, HUB_RAIL - nearY - HUBA.near.height, HUBA.nearDark);
  hubTile(HUBA.near, D.HUB.nearK, cam, nearY);
  hubTrack(cam, false);                                                          // the track under the wheels
}
function drawHubBg(night, cam) {   // sky + two far station layers (0.2x / 0.5x of the camera), darker than the rooms
  if (HUBA.on && !night && HUBA.far && HUBA.near) { drawHubBgArt(cam); return; }
  if (HUBA.on && night && run) {   // v0.7.7b: the stop's own zone sky (bands + sun / moon) and far hills, darker than the rooms
    const zid = (D.ZONES[C.zoneOf(run, run.day)] && C.zoneOf(run, run.day)) || 'home';
    if (BG.skyArtOn(zid) && BG.drawSkyArtTo(zid, HUB_RAIL)) {
      const HN = D.HUB.art;   // v0.7.7.2b: night = darker and bluer than before, the moon on top of the tint (the rooms keep their own light)
      rect(0, 0, W, HUB_RAIL, 'rgba(' + HN.nightSkyTint + ',' + HN.nightSkyDim + ')');
      BG.drawSkyBands(zid, -cam * D.HUB.farK, D.ZTINT[zid] || '#ffffff', true, D.SKYBANDS);
      rect(0, 0, W, HUB_RAIL, 'rgba(' + HN.nightSkyTint + ',' + HN.nightFarDim + ')');
      BG.drawSkyOrb(zid, true, D.SKYBANDS, HN.moonAlpha, HN.moonCy);
      BG.drawFarArtAt(zid, -cam * D.HUB.farK, HUB_RAIL - HN.nightFarDy);
      rect(0, 0, W, HUB_RAIL, 'rgba(6,8,12,' + HN.nightDim + ')');
      if (HUBA.near) {   // v0.7.7.1: the station's near layer (shed + lit lanterns) in front of the night sky, as at the vault station
        const CH = D.HUB.floorY, nearY = CH - D.HUB.art.nearBottom - HUBA.near.height;
        rect(0, nearY + HUBA.near.height, W, HUB_RAIL - nearY - HUBA.near.height, HUBA.nearDark);
        hubTile(HUBA.near, D.HUB.nearK, cam, nearY);
      }
      hubTrack(cam, true);
      return;
    }
  }
  const sky = night ? D.STREET.nightSky : D.STREET.daySky;
  rect(0, 0, W, HUB_RAIL, streetSky(sky, HUB_RAIL));
  if (night) {
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 197) % (W + 400)) - (cam * 0.1) % 400;
      const sy = (i * 83) % (HUB_RAIL - 260);
      rect((sx + W + 400) % (W + 400) - 200, sy, 2, 2, i % 5 === 0 ? '#ffffff' : 'rgba(220,230,255,0.6)');
    }
  }
  ctx.fillStyle = night ? '#1b1e25' : '#8c9097';   // far layer: low hills
  const fk = cam * D.HUB.farK;
  for (let i = -1; i < 7; i++) { const cx = i * 330 - fk % 330; ctx.beginPath(); ctx.ellipse(cx + 165, HUB_RAIL - 40, 210, 70 + (i & 1) * 26, 0, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = night ? '#15171c' : '#6d7077';   // near layer: roof lines and posts of the stop
  const nk = cam * D.HUB.nearK;
  for (let i = -1; i < 5; i++) { const px = i * 560 - nk % 560; rect(px + 40, HUB_RAIL - 190, 300, 12, ctx.fillStyle); rect(px + 70, HUB_RAIL - 178, 8, 178, ctx.fillStyle); rect(px + 300, HUB_RAIL - 178, 8, 178, ctx.fillStyle); }
  rect(0, 0, W, HUB_RAIL, night ? 'rgba(6,8,12,0.30)' : 'rgba(8,10,14,0.30)');
  hubTrack(cam, night);                                                            // ground + rail
}
function drawNightGuest(x, feetY) {   // returns the top of the figure: the guest's picture (faces left, towards the train), else painted in code (stationguest.js)
  const S = HUBA.guest[run.night.guest];
  if (S) {   // breathing, nodding, turning round when they come into view (stationguest.js)
    const now = performance.now() / 1000, kind = run.night.guest;
    const dressedS = Object.assign({}, S, { img: stationDress(S.img, kind, C.stationNow(run), S.ch) });
    const sole = feetY + D.HERO.art.footDrop;
    return inkRound(ctx, x, sole, function (g) { return drawStationPerson(g, dressedS, kind, x, sole, now + 3, seenFor(run.night, x - streetCam() < W - 40, now)); });
  }
  return drawStationGuest(ctx, run.night.guest, x, feetY + D.HERO.art.footDrop, -1, performance.now() / 1000);
}
function drawStreet() {
  const night = scene === 'night';
  const cam = Math.round(streetCam());
  const L = hubLay(), fy = D.HUB.floorY;
  hubPlates.length = 0; hubSignRects.length = 0;
  const deep = night ? hdNightOn() && drawHDNight(cam) : hdVaultOn() && drawHDVault(cam);   // 3D station / vault behind the same street
  if (!deep) drawHubBg(night, cam);
  hubDeep = deep && hubCarsOn();
  ctx.save();
  ctx.translate(-cam, 0);
  if (deep && night && run && run.night) window.I4NIGHT.stationHalo(ctx, C.stationNow(run), L.total, fy);
  if (night) {   // behind the tail car: the rear door opens onto a short platform with the customer and the stop's station building
    const px = L.total;
    const pst = A.on ? stImg('station_strip') : null;   // v0.7.7b: the battle platform's edge strip tiled as the platform top
    if (!deep) rect(px, fy, D.HUB.platform.len, HUB_RAIL - fy, '#34363c');   // v0.7.7.1: the platform face stops at the rail (the track runs on under it)
    if (deep) ;   // the 3D platform is already there
    else if (pst) { ctx.imageSmoothingEnabled = false; for (let x = px; x < px + D.HUB.platform.len; x += pst.width) ctx.drawImage(pst, 0, 0, Math.min(pst.width, px + D.HUB.platform.len - x), pst.height, x, fy, Math.min(pst.width, px + D.HUB.platform.len - x), pst.height); }
    else { rect(px, fy, D.HUB.platform.len, 4, '#4b4e57'); ctx.fillStyle = '#8a7a3a'; for (let x = px + 6; x < px + D.HUB.platform.len; x += 36) ctx.fillRect(x, fy + 14, 22, 4); }
    const bayI = A.on ? stImg('station_bay') : null, plateI = A.on ? stImg('station_plate') : null;   // v0.7.7.2b: with the bay picture the name plate carries the name: the code building would show it twice
    if (!bayI && run && run.night && C.stationNow(run)) drawStationBuilding(px + D.HUB.platform.stationDx, C.stationNow(run), !run.night.used.station, fy + 4);
    if (bayI) {   // v0.7.7.1: two station bays over the platform (the battle stop's look), lantern glow, the name plate on its own post at the car end
      const SA = D.BG.arrive, by = fy + SA.bayDy - bayI.height;
      ctx.imageSmoothingEnabled = false;
      for (let k = 0; !deep && k < 2; k++) {
        const bx = px + D.HUB.platform.bayDx + k * SA.bayPitch;
        ctx.drawImage(bayI, bx, by);
        const g = ctx.createRadialGradient(bx + 121, by + 62, 2, bx + 121, by + 62, 70);   // the lit lantern under the roof
        g.addColorStop(0, 'rgba(255,214,130,0.42)'); g.addColorStop(1, 'rgba(255,214,130,0)');
        ctx.fillStyle = g; ctx.fillRect(bx + 51, by - 8, 140, 140);
        ctx.save();   // v0.7.7.3 (28): a faint warm pool of the same lantern on the ground band under the track (squashed radial gradient)
        const gx = bx + 121, gyc = HUB_RAIL + 62;
        ctx.translate(gx, gyc); ctx.scale(1, 0.28);
        const gg = ctx.createRadialGradient(0, 0, 4, 0, 0, 230);
        gg.addColorStop(0, 'rgba(255,200,110,0.28)'); gg.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = gg; ctx.fillRect(-230, -230, 460, 460);
        ctx.restore();
      }
      if (plateI && run && run.night) {
        const HP = D.HUB.platform, pcx = px + (deep ? HP.plateDxDeep : HP.plateDx), legs = deep ? [-44, 44] : [0];   // v0.8.2: at the 3D stop the board stands on the waiting roof (two short legs), clear of the guest and of the roof's end post
        const foot = deep ? fy - HP.plateRoof : fy + 4, py = deep ? foot - HP.plateLeg - plateI.height : fy - plateI.height - 58;
        for (const lx of legs) {
          ctx.fillStyle = '#3a342f'; ctx.fillRect(Math.round(pcx + lx) - 3, py + plateI.height - 2, 6, foot - (py + plateI.height) + 2);
          ctx.fillStyle = '#5a5047'; ctx.fillRect(Math.round(pcx + lx) - 3, py + plateI.height - 2, 2, foot - (py + plateI.height) + 2);
        }
        const cut = D.HUB.platform.plateChainCut;   // the picture's top rows are hanging chains: on a post there is nothing to hang from
        const here = C.stationNow(run) ? Tk('station', C.stationNow(run)) : T('hub.platform');
        const bw = Math.max(plateI.width, hudWidth(here, 24) + 40);
        const by = py + plateI.height - 48;   // the sign needs 48px for its band and a 24px name
        ctx.drawImage(boardPic(here, C.stationNow(run) || 'market', Math.ceil(bw), 48), Math.round(pcx - bw / 2), by);
        hubSignRects.push({ x: Math.round(pcx - bw / 2), y: by, w: bw, h: 48, over: true });   // the 'E ...' prompt goes over this board (under it stand the station people)
        if (C.stationNow(run)) hubPlates.push({ x: Math.round(pcx - bw / 2), y: by, w: bw, h: 48, tx: px + D.HUB.platform.stationDx, id: 'station' });   // 12-24 run check (1): the board leads to its person
      }
    }
    const dx = px + D.HUB.platform.dockDx;
    if (!deep) rect(dx - 60, fy + 2, 150, 8, '#6b5238');
    if (!bayI) text20(T('night.dock'), dx + 10, fy + 60, '#c5ccd6', 'center');   // v0.7.7.2b: the stand-in texts only when there is no art
    const folk = run && run.night && HUBA.folk[STOP_FOLK[C.stationNow(run)]];   // waits where the stop's own act is done
    const ground = HUBA.on ? fy + D.HUB.foot.ground : (deep ? fy - 6 : fy + 2) + D.HERO.art.footDrop;   // one foot line on the platform
    if (folk) { const now = performance.now() / 1000, sx = px + D.HUB.platform.stationDx, seen = seenFor(run.night.used, sx - cam < W - 40, now), paint = function (g) { drawStationPerson(g, folk, STOP_FOLK[C.stationNow(run)], sx, ground, now, seen); }; if (HUBA.on) { HW.footShadow(ctx, sx, ground, 30); inkRound(ctx, sx, ground, function (g) { HW.drawLit(g, pixelK, sx, ground, placeTint(sx), paint); }); } else inkRound(ctx, sx, ground, paint); }
    if (run && run.night && !run.night.guestDone) { if (HUBA.on) HW.footShadow(ctx, dx + 20, ground, 30); const gt = drawNightGuest(dx + 20, ground - D.HERO.art.footDrop), lift = 50 + Math.round(Math.sin(performance.now() / 320) * 3); drawGuestTag(T('night.guestShort'), dx + 20, gt - lift + 2); hudTips.push({ x: dx - 20 - cam, y: gt - lift, w: 80, h: fy - gt + lift, s: T('night.guestHere') }); }   // the mark floats clear of the head
    if (!bayI) text20(T('hub.platform'), px + 40, fy + 60, '#c5ccd6', 'center');
    if (!HUBA.on) rect(px - 2, fy - 90, 6, 90, '#23262d');   // the rear door frame (stand-in only)
  }
  if (HUBA.on && !hubDeep) {   // the bridges between the cars
    const bi = HUBA.bridge.img, by = fy + D.HUB.art.bridgeBottomDy - HUBA.bridge.height;
    for (let i = 0; i < L.cars.length - 1; i++) { const bx = L.cars[i].x1; if (bx + HUBA.bridge.width >= cam - 60 && bx <= cam + W + 60) ctx.drawImage(bi, bx, by, HUBA.bridge.width, HUBA.bridge.height); }
  }
  { const o0 = !overlay && !talk && !hubLocked() ? nearestObject(street.x) : null; hubNearId = o0 ? o0.id : null; }
  for (const c of L.cars) {
    if (c.x1 < cam - 60 || c.x0 > cam + W + 60) continue;
    if (c.id === 'loco') drawHubLoco(c, night);
    else if (c.id === 'tail') drawHubTail(c, night);
    else drawHubRoom(c, night);
    if (!HUBA.on) rect(c.x1, fy + 4, D.HUB.gap, 8, '#14161a');   // the coupling to the next car
  }
  if (deep && night && run && run.night) window.I4NIGHT.stationSpill(ctx, C.stationNow(run), L.total, fy, HUB_RAIL, performance.now() / 1000, settings.shake !== 'normal');
  const shown = talkFaces();   // v0.7.7.7c: whoever stands there as a big portrait is not also in the train
  for (const p of hubPeople()) if (shown.indexOf(p.who) < 0 && p.x > cam - 60 && p.x < cam + W + 60) drawHubPerson(p);
  if (shown.indexOf(walkerId()) < 0) drawHubHero();
  if (HUBA.on && hubDeep) drawHubFronts(L, cam);
  if (scene === 'eve') drawHubEveSigns(L);
  if (!overlay && !talk) {
    const o = nearestObject(street.x);
    const person = !!o && (o.id.indexOf('p_') === 0 || o.id === 'station' || o.id === 'dock');
    if (o && (night || person) && !(o.id === 'dock' && run && run.night && run.night.guestDone)) {   // nobody stands there any more: no prompt
      const oc = I4S3.carAt(L, o.x), label = (person ? T('night.talkShort') : T('night.enterShort')).replace(/^E /, '');   // the key cap and one word (12-24)
      const half = hubTagW(label, true) / 2;
      let py = oc ? hubCarTop(oc) - 44 : fy - 160;   // on the platform: just above the person's head
      for (const r of hubSignRects) if (o.x + half > r.x && o.x - half < r.x + r.w && py + 10 > r.y && py - 22 < r.y + r.h) py = r.over || o.id.indexOf('p_') === 0 ? r.y - 18 : r.y + r.h + 26;
      hubTag(label, Math.round(o.x - half), py - 22, Math.round(half * 2), 32, '#ffffff', true, o.x);
    }
  }
  ctx.restore();
  if (scene === 'eve') { hubMarkTiles(); return; }   // 12-24: the vault station's sign, progress line, wallet and buttons are DOM (viewEveBar)
  if (firstStop() && !talk) drawKeys();
}
function drawHubFronts(L, cam) {   // what stands between the people and us: the cars' end posts, the gangway chains, the flat car's open rail
  L.cars.forEach(function (c, i) {
    const n = L.cars[i + 1];
    if (c.x0 > cam + W + 60 || (n ? n.x0 : c.x1) < cam - 60) return;
    const r = S3ART.rooms[hubArtId(c.id)], front = c.id === 'tail' ? null : sheetFront(r.img);
    if (front) HW.frontPosts(ctx, front, r.w, r.h, snapPx(c.x0), hubCarTop(c), r.d);
    if (c.id === 'tail') HW.frontRail(ctx, D.HUB.tailRail.map(function (x) { return c.x0 + x; }), hubCarFeet(c));
    if (n) HW.frontChain(ctx, c.x1, n.x0, hubCarFeet(c));
  });
}
function firstStop() { return !(village.runs > 0) && !!(run && run.night && run.night.seg === 2); }   // the very first stop (night.seg is the segment ahead): the only one that shows keys and the hint sentence
function drawKeys() {   // 12-24 quiet stop: key shapes with one word each (the sentence is under the mouse)
  if (PHONE) {   // no keyboard: a press on a place, a car or a person walks her there (and goes in / talks)
    const s = T('night.walkTouch'), w = Math.ceil(stWidth(s, 20, 700)) + 32;
    stBox(24, 573, w, 36, 8, V5C.panel, V5C.mint, 2);
    stText(s, 24 + w / 2, 598, 20, '#ffffff', 'center', 700);
    hudTips.push({ x: 23, y: 572, w: w + 2, h: 38, s: T('street.controlsTouch') });
    return;
  }
  const walk = T('night.walkShort'), use = T('night.useShort');
  let x = 23;
  [[T('key.a'), ''], [T('key.d'), walk], [T('key.e'), use]].forEach(function (kv) {
    stBox(x + 1, 573, 34, 34, 8, V5C.panel, V5C.mint, 2);   // over the car tiles (the state box takes the top left)
    stText(kv[0], x + 18, 597, 18, '#ffffff', 'center', 900);
    x += 42;
    if (kv[1]) {
      const w = hubTagW(kv[1]) - 8;
      stBox(x + 1, 573, w - 2, 34, 8, V5C.panel, V5C.rule, 2);
      stText(kv[1], x + w / 2, 597, 18, '#ffffff', 'center', 700);
      x += w + 18;
    }
  });
  hudTips.push({ x: 23, y: 572, w: x - 41, h: 36, s: T('street.controls') });
}
let streetSkyKey = '', streetSkyG = null;
function streetSky(sky, gy) {   // one cached gradient per sky pair
  const key = sky[0] + sky[1];
  if (key !== streetSkyKey) { streetSkyKey = key; streetSkyG = ctx.createLinearGradient(0, 0, 0, gy); streetSkyG.addColorStop(0, sky[0]); streetSkyG.addColorStop(1, sky[1]); }
  return streetSkyG;
}

const VIEW = { bgSpeed: 1, shakeOff: false };   // draw-only controls (tweak panel)
const hdWanted = (QS.get('view') || (QS.get('bg') === 'flat' || QS.get('art') === '0' || QS.get('q') === 'low' ? 'flat' : D.VIEW)) === 'hd3d';
const hd = { on: hdWanted, hz: HD.CAM.hz, ready: null, boards: false, shadowK: 0.85, fx: { sun: true, lights: true, bloom: true, dof: true, dust: true } };   // trial view (draw only); boards = drawing into a 3D board, no painted foot shadows
function train3dOn(part) {
  const all = QS.get('train3d'), one = QS.get('t3' + part);
  if (all === '0' || one === '0' || (all !== '1' && !D.HUB.train3d)) return false;
  return one === '1' || D.HUB.train3dParts[part] !== false;
}
function hdCar3d(g) {   // deck numbers for this frame; standZ = the depth at which the people's feet line lies on the planks
  if (!train3dOn('battle') || !newCarOn()) return null;
  const y = D.HUB.train3dDeck.y, depth = +QS.get('t3d') || D.HUB.train3dDeck.depth;
  const wy = g.hz + (y - g.hz) / g.s(g.zNear), feetY = GEO.deckY + D.HERO.art.footDropCombat;
  return { y, depth, standZ: g.d * (wy - g.hz) / (feetY - g.hz) - g.d, lampDrop: Math.round(g.hz + (wy - g.hz) * g.s(g.zNear + depth - 6)) - Math.round(g.hz + (g.deckY - g.hz) * g.s(g.zFar - 6)) };
}
const GEO = {   // stage geometry (D.FIELD v0.5, with plain fallbacks so the screen still draws while the data is being changed)
  deckY: F.deckY != null ? F.deckY : 470,        // top of the tail-car deck = where the hero stands
  carL: F.carLeftX != null ? F.carLeftX : 80,
  carR: F.carRightX != null ? F.carRightX : 480,
};
const RUN_LOOK = {
  get speed() { return D.GROUND.px * (D.GROUND.boost || 1); },   // px/s the sleepers slide by at full train speed (v0.7.7.2: the same number the rules use, D.GROUND)
  slow: D.GROUND.slow,        // share of that speed in settlement / shop / charm / title
  ease: D.GROUND.ease,        // how fast the speed follows the target (1/s)
  layer: { far: 0.03, ruin: 0.08, mid: 0.2, prop: 0.5, near: 1 },   // parallax share of the sleeper speed
  dim: 0.26,                  // dark veil over the whole background so enemies and bullets stand out
  wheelR: 14, railDrop: 50,   // wheel radius; rail top = deckY + railDrop
  bobAmp: 1.2, bobBeat: 0.012,   // a car bobs this many px, beat per px of travel (each car has its own phase and beat)
  tile: 480,                  // width of one prop slot
};
let RAIL_Y = GEO.deckY + RUN_LOOK.railDrop;   // top of the rails (v0.7.5: with the car picture it is computed from the wheel rims, see boot)

let trainX = 0;   // distance the scenery has slid past (px, grows while the train runs)
let plantX0 = 0;  // trainX when the planting scene opened: the new trees are placed from there
const PLANT_FOOT = 492, PLANT_NEW_X = 1300;   // trees stand on the grass behind the far rail; the first new one starts right of the tail car (v0.9a: further, so they stay clear of the car longer)
let trainV = 0;   // 0..1 train speed share (eased)
let wheelDust = 0;
function trainTarget() {
  if (scene === 'night' || scene === 'eve') return 0;                    // stopped at the station
  if (scene === 'plant') return 0;
  if (scene === 'battle') {                                              // always running while fighting; after the arrival it eases down to 35 %
    if (battle && battle.trip && battle.trip.arrived) { const u = clamp(battle.trip.arriveT / D.TRIP.arriveSlowSec, 0, 1); return lerp(1, D.STOPFEEL.endK, 1 - (1 - u) * (1 - u)); }
    return 1;
  }
  if (hd.on && (dockRest() || scene === 'final' && hdValley())) return 0;   // 3D: stopped beside the platform, also after a resume
  return RUN_LOOK.slow;                                                 // settlement, shop, charm, title: rolling slowly
}
const DOCK = { cx: 600, lamp: 1.1, from: 1850, roll: 3.2, far: 900, sec: 1.8 };   // cx: screen x of the platform centre at the stop (right end = 520, as in the flat view)
const dock = { b: null, on: false, rem: 0, brake: null };
const dockRest = () => scene === 'settle' || scene === 'shop' || scene === 'charm';
function dockView(b) {   // the platform the 3D view draws at the end of a day; on a station day it carries that station's big thing
  const end = scene === 'final' && hdValley(), rest = dockRest() || end, moving = dock.on && dock.b === b;   // b = the battle being drawn (null after a resume)
  if (hdValley() && plantView.result === finalResult)
    return { cx: DOCK.cx - plantView.pan, off: plantView.pan, rem: 0, lamp: DOCK.lamp, id: 'final', t: performance.now() / 1000, key: dock.b, rest: true };
  if (!rest && !moving) return null;
  const id = end ? 'final' : dock.b ? arriveSign(dock.b.day) : null;
  return { cx: DOCK.cx - finPan(), rem: moving && !end ? dock.rem : 0, lamp: DOCK.lamp, id, t: performance.now() / 1000, key: dock.b, rest: !!rest };
}
function dockTrack() {   // while the train fights: the platform waits out there, off the screen (the arrival brings it in: dockBrake)
  if (!hd.on || scene !== 'battle' || !battle || !battle.trip) return;
  if (dock.b !== battle) { dock.b = battle; dock.on = false; dock.brake = null; }
  if (!battle.trip.arrived) { dock.rem = DOCK.from; dock.on = true; }
}
const FARSTOP = { grow: 14, x: [50, 170], s: [0.6, 1.15], fade: [400, 1300] };
let farStop = null;   // { b, t0 }
function farStopView() {
  const b = battle, tr = b && b.trip;
  if (scene !== 'battle' || !tr || !arriveSign(b.day)) return null;
  if (!tr.arrived && !(b.bossDay ? b.bossKilled : b.waves.length && b.waveStarted[b.waves.length - 1])) return null;
  if (!farStop || farStop.b !== b) farStop = { b, t0: b.time };
  const k = clamp((b.time - farStop.t0) / FARSTOP.grow, 0, 1);
  const a = tr.arrived && dock.on && dock.b === b ? clamp((dock.rem - FARSTOP.fade[0]) / (FARSTOP.fade[1] - FARSTOP.fade[0]), 0, 1) : 1;
  return a > 0 ? { x: lerp(FARSTOP.x[0], FARSTOP.x[1], k), s: lerp(FARSTOP.s[0], FARSTOP.s[1], k), a } : null;
}
function dockBrake(dt) {   // from the arrival: on for a moment, then constant braking, zero exactly at the platform
  if (!hd.on || !dock.on) return false;
  const inBattle = scene === 'battle';
  if (!(inBattle ? battle && battle === dock.b && battle.trip.arrived : dockRest() || scene === 'final')) return false;
  if (!dock.brake) {
    const v = Math.max(0.2, trainV) * RUN_LOOK.speed * VIEW.bgSpeed;
    if (inBattle) {   // d px in about DOCK.roll s: first `hold` s at the speed it has, then `sec` s of braking
      const sec = clamp(2 * (DOCK.roll - dock.rem / v), 1.2, DOCK.roll);
      dock.brake = { d: dock.rem, t: 0, hold: Math.max(0, dock.rem / v - sec / 2), sec };
    } else {
      dock.rem = Math.min(dock.rem, DOCK.far);
      dock.brake = { d: dock.rem, t: 0, hold: 0, sec: Math.max(0.05, Math.min(DOCK.sec, 2 * dock.rem / v)) };
    }
  }
  const br = dock.brake; br.t += dt;
  const u = clamp(br.t - br.hold, 0, br.sec), gone = br.d / (br.hold + br.sec / 2) * (Math.min(br.t, br.hold) + u - u * u / (2 * br.sec));
  const move = Math.max(0, dock.rem - Math.max(0, br.d - gone));
  dock.rem -= move; trainV = dt > 0 ? move / (RUN_LOOK.speed * VIEW.bgSpeed * dt) : 0; trainX += move;
  return true;
}
function updateTrain(dt) {
  if (scene === 'plant' || scene === 'final' && hdValley()) { trainV = 0; return; }
  if (dockBrake(dt)) return;
  if (scene === 'battle' && battle && battle.gv != null) trainV = battle.gv;
  else {
    const tg = trainTarget();
    trainV += (tg - trainV) * Math.min(1, RUN_LOOK.ease * dt);
    if (Math.abs(tg - trainV) < 0.003) trainV = tg;
  }
  trainX += RUN_LOOK.speed * trainV * VIEW.bgSpeed * dt;
  dockTrack();
}
function hash01(n) {
  n = Math.imul(n | 0, 0x27d4eb2d) ^ (n >>> 15);
  n = Math.imul(n ^ (n >>> 13), 0x85ebca6b);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function swayPace() { return (D.GROUND.ref || D.GROUND.px) / D.GROUND.px; }
function farPace() { const m = RUN_LOOK.speed / (D.GROUND.ref || D.GROUND.px); return (1 + (m - 1) * 0.3) / m; }
function carBob(idx, lagSec) {
  const on = bgOn(), tx = trainX - (lagSec || 0) * RUN_LOOK.speed * trainV * VIEW.bgSpeed;
  const amp = RUN_LOOK.bobAmp * Math.min(1, trainV * 1.6) * (on ? D.BG.clack.bobMul : 1);   // v0.7.3: the seam clack carries the bounce, the slow sway is smaller
  return snapPx(Math.sin(tx * swayPace() * (RUN_LOOK.bobBeat + idx * 0.0031) + idx * 2.1) * amp + (on ? BG.carDy() : 0));
}
function crewBob() { return snapPx(carBob(0) - (bgOn() ? BG.carDy() - BG.crewDy() : 0)); }
function drawWheel(cx, cy, r, ang, iron) {   // iron: the raiders' dark wheels
  ctx.fillStyle = iron ? '#17120f' : '#1b1f24'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = iron ? '#4d4039' : '#59616d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k < 4; k++) { const a = ang + k * Math.PI / 2; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); }
  ctx.stroke();
  ctx.fillStyle = iron ? '#7d6a5a' : '#8a94a1'; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
}
function wheelAngle() { return -trainX / RUN_LOOK.wheelR; }

const ZONE_LOOK = {
  home:  { far: ['ruins', '#2d2f33', 120, 60, 170], mid: ['stumps', '#26282b', 90, 14, 46], props: ['pole', 4, 'tree', 2, 'signal', 1, 'marker', 1, 'hulk', 1], pc: '#3c3a36', density: 0.6 },
  sand:  { far: ['dunes', '#6a655b', 260, 40, 120], mid: ['dunes', '#5d584d', 180, 14, 52], props: ['marker', 2, 'tree', 3, 'pole', 2, 'hulk', 1], pc: '#6a5f50', density: 0.55 },
  storm: { far: ['mesa', '#2a2f36', 210, 120, 300], mid: ['mesa', '#242930', 150, 40, 110], props: ['girder', 6, 'signal', 1], pc: '#454b54', density: 0.9, bridge: true },
  star:  { far: null, mid: null, props: ['lamp', 1], pc: '#2a2d33', density: 1, tunnel: true },
  warm:  { far: ['hills', '#3b5563', 300, 70, 170], mid: ['hills', '#35503f', 210, 24, 80], props: ['tree', 4, 'pole', 2, 'marker', 1, 'sign', 1], pc: '#3f5a3c', density: 0.7, live: true },
};
const skyCache = {};
function skyGradient(zid, z) {
  if (!skyCache[zid]) {
    const g = ctx.createLinearGradient(0, 0, 0, F.groundY);
    g.addColorStop(0, z.sky[0]); g.addColorStop(1, z.sky[1]);
    skyCache[zid] = g;
  }
  return skyCache[zid];
}
function drawSil(look, off, baseY, seed) {
  const kind = look[0], col = look[1], step = look[2], hMin = look[3], hMax = look[4];
  ctx.fillStyle = col;
  const i0 = Math.floor(-off / step) - 1, i1 = Math.ceil((W - off) / step) + 1;
  if (kind === 'dunes' || kind === 'hills') {
    ctx.beginPath(); ctx.moveTo(i0 * step + off, baseY + 2);
    for (let i = i0; i <= i1; i++) ctx.lineTo(i * step + off + step / 2, baseY - (hMin + (hMax - hMin) * hash01(i * 31 + seed)));
    ctx.lineTo(i1 * step + off + step, baseY + 2); ctx.closePath(); ctx.fill();
    return;
  }
  for (let i = i0; i <= i1; i++) {
    const r = hash01(i * 31 + seed), r2 = hash01(i * 17 + seed + 5), x = i * step + off;
    if (kind === 'mesa') {
      const bh = hMin + (hMax - hMin) * r, bw = step * (0.55 + r2 * 0.3);
      ctx.fillRect(x, baseY - bh, bw, bh + 2);
      ctx.fillRect(x + bw * 0.12, baseY - bh - 14 - 20 * r2, bw * 0.55, 16 + 20 * r2);
    } else {
      if (r < 0.2) continue;
      const bw = step * (0.42 + r2 * 0.4), bh = hMin + (hMax - hMin) * r;
      ctx.fillRect(x, baseY - bh, bw, bh + 2);
      if (kind === 'ruins' && r2 > 0.55) ctx.fillRect(x + bw * 0.15, baseY - bh - 6 - 16 * r, bw * 0.3, 8 + 16 * r);
    }
  }
}
function propAt(type, x, y, pc, live) {
  switch (type) {
    case 'tree':
      rect(x - 3, y - 64, 6, 64, '#2e2a24');
      ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y - 40); ctx.lineTo(x - 22, y - 70); ctx.moveTo(x, y - 52); ctx.lineTo(x + 20, y - 80); ctx.moveTo(x, y - 30); ctx.lineTo(x + 18, y - 50); ctx.stroke();
      if (live) { ctx.fillStyle = pc; for (const o of [[-22, -76, 16], [20, -86, 18], [0, -92, 22]]) { ctx.beginPath(); ctx.arc(x + o[0], y + o[1], o[2], 0, Math.PI * 2); ctx.fill(); } }
      break;
    case 'signal':
      rect(x - 2, y - 96, 4, 96, '#4a4035');
      ctx.save(); ctx.translate(x, y - 92); ctx.rotate(0.35); rect(0, -2, 34, 4, '#5a4a3a'); ctx.restore();
      rect(x + 22, y - 88, 11, 15, '#3a2420'); rect(x + 25, y - 84, 5, 5, '#7a2a22');
      break;
    case 'marker':
      rect(x - 6, y - 24, 12, 24, '#6f6b60'); rect(x - 6, y - 24, 12, 5, '#a8a396');
      break;
    case 'hulk':
      rect(x, y - 54, 160, 42, '#4a3c32'); rect(x, y - 58, 160, 6, '#5d4a3c');
      for (let k = 0; k < 4; k++) rect(x + 14 + k * 36, y - 44, 18, 14, '#15171a');
      ctx.fillStyle = '#1b1f24'; ctx.beginPath(); ctx.arc(x + 32, y - 8, 8, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 128, y - 8, 8, 0, Math.PI * 2); ctx.fill();
      break;
    case 'girder':
      ctx.strokeStyle = pc; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x - 46, y); ctx.lineTo(x - 22, y - 300); ctx.moveTo(x + 46, y); ctx.lineTo(x + 22, y - 300); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const yy = y - k * 50, yy2 = y - (k + 1) * 50, hw = 46 - k * 4, hw2 = 46 - (k + 1) * 4; ctx.moveTo(x - hw, yy); ctx.lineTo(x + hw2, yy2); ctx.moveTo(x + hw, yy); ctx.lineTo(x - hw2, yy2); ctx.moveTo(x - hw2, yy2); ctx.lineTo(x + hw2, yy2); }
      ctx.stroke();
      break;
    case 'sign':
      rect(x - 28, y - 30, 3, 30, '#3a3a34'); rect(x + 25, y - 30, 3, 30, '#3a3a34'); rect(x - 32, y - 58, 64, 26, '#2f4538'); rect(x - 28, y - 54, 56, 3, '#8fae96');
      rect(x - 16, y - 45, 30, 3, '#8fae96'); for (let k = 0; k < 4; k++) rect(x - 20 + k * 3, y - 45 - k * 2, 3, 3 + k * 4, '#8fae96');   // a worn arrow, no letters
      break;
    case 'lamp':
      rect(x - 3, 40, 6, 12, '#2a2d33'); rect(x - 12, 50, 24, 6, '#6b6350');
      ctx.fillStyle = 'rgba(255,214,140,0.10)'; ctx.beginPath(); ctx.ellipse(x, 66, 40, 14, 0, 0, Math.PI * 2); ctx.fill();
      break;
    default: break;
  }
}
function pickProp(look, r) {
  const p = look.props; let tot = 0;
  for (let i = 1; i < p.length; i += 2) tot += p[i];
  let a = r * tot;
  for (let i = 0; i < p.length; i += 2) { a -= p[i + 1]; if (a <= 0) return p[i]; }
  return p[0];
}
function drawProps(look, off, baseY, zseed) {
  const T0 = RUN_LOOK.tile, i0 = Math.floor(-off / T0) - 1, i1 = Math.ceil((W - off) / T0) + 1;
  for (let i = i0; i <= i1; i++) {
    const r = hash01(i * 7919 + zseed);
    if (r > look.density) continue;
    const type = pickProp(look, hash01(i * 104729 + zseed));
    const x = i * T0 + off + hash01(i * 31337 + zseed) * (T0 - 170);
    propAt(type, x, baseY, look.pc, look.live);
  }
}
function drawPoleLine(off, baseY, col) {
  const sp = 300, i0 = Math.floor(-off / sp) - 1, i1 = Math.ceil((W - off) / sp) + 1;
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) {
    const x = i * sp + off;
    ctx.moveTo(x, baseY - 122); ctx.quadraticCurveTo(x + sp / 2, baseY - 100, x + sp, baseY - 122);
    ctx.moveTo(x, baseY - 112); ctx.quadraticCurveTo(x + sp / 2, baseY - 90, x + sp, baseY - 112);
  }
  ctx.stroke();
  for (let i = i0; i <= i1; i++) { const x = i * sp + off; ctx.fillRect(x - 2, baseY - 124, 4, 124); ctx.fillRect(x - 16, baseY - 120, 32, 3); }
}

function zoneKey() { return battle && D.ZONES[battle.zone] ? battle.zone : 'home'; }
const bg25 = { ready: false };   // v0.7.3: true once BG.init has run; ?bg=flat keeps everything below on the v0.7.2 flat path
function bgOn() { return bg25.ready && !BG.isFlat(); }
const skyCacheH = {};
function skyGradientH(zid, z, hz) {
  if (!skyCacheH[zid]) {
    const g = ctx.createLinearGradient(0, 0, 0, hz + 10);
    g.addColorStop(0, z.sky[0]); g.addColorStop(1, z.sky[1]);
    skyCacheH[zid] = g;
  }
  return skyCacheH[zid];
}
const stImg = (n) => { const it = A.it['station/' + n]; return it && it.img ? it.img : null; };
function arriveSign(day) {
  if (day % D.SEG_DAYS !== 0) return null;
  if (day >= D.DAYS_TOTAL) return 'final';
  return C.stationOfStop(run, day / D.SEG_DAYS) || 'final';
}
function drawBackground25() {
  const zid = zoneKey(), z = D.ZONES[zid], look = ZONE_LOOK[zid] || ZONE_LOOK.home;
  const t = battle ? battle.time : 0, L = RUN_LOOK.layer, hz = D.BG.hz;
  const zseed = zid.length * 977 + zid.charCodeAt(0) * 13;
  const cam = trainX - BG.lag() - (plantSceneOn() ? plantView.pan / D.BG.plant.s : 0);
  const skyArt = BG.skyArtOn(zid);   // v0.7.4: zone sky / far band from art (darkened copies built at load); no art = the code sky below
  if (look.tunnel) BG.drawWall(zid);
  else if (skyArt) { BG.drawSkyArt(zid); if (!BG.drawSkyBands(zid, cam * L.far * D.BG.art.farParallax, D.ZTINT[zid] || '#ffffff', zid === 'star', D.SKYBANDS)) BG.drawSkyDrift(zid, cam, t); BG.drawFarArt(zid, cam * L.far * D.BG.art.farParallax); }
  else {
    rect(0, 0, W, hz + 10, skyGradientH(zid, z, hz));
    if (zid === 'warm') {
      const sg = ctx.createRadialGradient(1010, 330, 10, 1010, 330, 230);
      sg.addColorStop(0, 'rgba(255,226,160,0.7)'); sg.addColorStop(0.25, 'rgba(255,190,120,0.35)'); sg.addColorStop(1, 'rgba(255,160,110,0)');
      rect(780, 100, 460, 330, sg);
      ctx.fillStyle = '#f2d9a0'; ctx.beginPath(); ctx.arc(1010, 330, 40, 0, Math.PI * 2); ctx.fill();
    } else if (zid === 'storm') {
      ctx.fillStyle = 'rgba(10,12,18,0.4)';
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 260 + cam * L.far * 0.5 + t * 14) % 1560) + 1560) % 1560 - 140;
        ctx.beginPath(); ctx.ellipse(cx, 70 + (i % 3) * 50, 170, 34, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (zid === 'sand') {
      const dg = ctx.createLinearGradient(0, 200, 0, hz + 10);
      dg.addColorStop(0, 'rgba(220,190,140,0)'); dg.addColorStop(1, 'rgba(220,190,140,0.2)');
      rect(0, 200, W, hz - 190, dg);
    }
    if (look.far) drawSil(look.far, cam * L.far, hz + 2, zseed);
    if (look.mid) drawSil(look.mid, cam * L.ruin, hz + 6, zseed + 11);
  }
  BG.setZone(zid, z);
  const onTree = scene === 'battle' && run && battle && C.inTreeRoad(run, battle.day);
  const tr = battle && battle.trip;
  const arrive = plantSceneOn() ? { u: 1, sid: 'final', off: plantView.pan } : scene === 'battle' && run && tr && tr.arrived ? { u: clamp(tr.arriveT / D.BG.arrive.dur, 0, 1), sid: arriveSign(battle.day) } : null;
  BG.setStationArt(A.on && stImg('station_strip') && stImg('station_bay') && stImg('station_plate') ? { strip: stImg('station_strip'), bay: stImg('station_bay'), plate: stImg('station_plate'),
    label: (sid, cx, cy) => text(sid === 'final' ? T('hud.finalStop') : D.STATION[sid].name, cx, cy, 15, '#f1d9a6', 'center', true) } : null);   // v0.7.6
  BG.setTrackArt(A.on ? (A.img[onTree ? 'train/track_strip_green' : 'train/track_strip_dry'] || null) : null);   // v0.7.6: dry strip on ordinary days, green strip inside the tree road
  BG.drawScene(cam, { tree: !!onTree, arrive });
  if (plantSceneOn()) {
    const tre = finalResult && finalResult.tree;
    if (tre) {
      ctx.save(); ctx.translate(0, Math.min(0, PLANT_FOOT - BG.plantY()));
      const x0 = plantSpot().first + plantView.travel - plantView.pan - tre.before * D.PLANT.treeGap;
      drawPlantRow(0, tre.after - 1, (i) => x0 + i * D.PLANT.treeGap);
      ctx.restore();
    }
  }
  rect(0, 0, W, H, 'rgba(8,10,14,' + RUN_LOOK.dim + ')');
}
function drawPlantRow(i0, i1, xOf, noTag) {   // the trees of the tree road, the new ones growing; xOf = screen x of tile i
  const tre = finalResult.tree, n = D.PLANT.treeTiles, per = Math.ceil(D.TREE.max / n), cnt = Math.ceil(tre.after / per);
  const old = Math.min(Math.ceil(tre.before / per), cnt - (tre.gain > 0 ? 1 : 0)), M = D.PLANT.mark;
  let tagX = null;
  for (let i = i0; i <= i1; i++) {
    const c = i;
    if (c < 0 || c >= cnt) continue;
    const grow = c < old ? 1 : D.PLANT.grow(plantTime(), c - old, tre.gain);
    if (grow <= 0) continue;
    if (c >= old) { ctx.save(); ctx.filter = M.rim; }   // v0.9a (10): the ones planted now stand in a bright rim
    BG.drawPlantTree(xOf(i), c < old ? 1 : 0.15 + 0.85 * grow, c);
    if (c >= old) {
      ctx.restore();
      const mid = xOf(i) + (cnt - old - 1) * (xOf(i + 1) - xOf(i)) / 2;
      if (c === old && tagX === null && mid > GEO.carR + M.edge && mid < W - M.edge) tagX = mid;   // not behind the car: the tag would be cut
    }
    if (c % D.BG.art.markerEvery === 0) BG.drawMarker(xOf(i) + D.BG.art.markerDx);   // v0.7.4: a road marker beside every few trees
  }
  if (tagX !== null && !noTag) drawPlantTag(Math.round(tagX), Math.round(BG.plantY()) - M.tagUp);
  return tagX;
}
function drawPlantTag(x, y) {   // v0.9a (10): one small name tag over the new trees
  const s = T('plant.tag');
  ctx.font = font(15, true);
  const w = Math.ceil(ctx.measureText(s).width);
  rect(x - w / 2 - 8, y - 17, w + 16, 24, 'rgba(10,13,18,0.82)');
  rect(x - 3, y + 7, 6, 4, 'rgba(10,13,18,0.82)');
  text(s, x, y, 15, '#fff2b0', 'center', true);
}
function plantSceneOn() { return hdValley() && plantView.result === finalResult; }
function plantTime() { return scene === 'final' ? D.PLANT.sec : plantT; }
let plantPropsFrom = null, plantProps = null;
function plantPropLanes(zid) {
  const lanes = BG.propLanes(zid);
  if (lanes !== plantPropsFrom) { plantPropsFrom = lanes; plantProps = lanes.map((lane, i) => i >= 3 ? null : lane); }
  return plantProps;
}
function plantSpot() {
  const saved = plantBattle || battle;
  return D.PLANT.layout(saved ? saved.comps.length : 0, finalResult.tree.gain);
}
const plantKeep = { x0: 0, x1: 0, rem: 0 };   // the 3D view's clear patch: screen x once stopped, and how far the ground still has to go
function hdPlantKeep() {
  const keep = plantSpot().keep;
  plantKeep.x0 = keep[0]; plantKeep.x1 = keep[1]; plantKeep.rem = (plantView.travel - plantView.pan) / groundShare(PLANT_FOOT);
  return plantKeep;
}
function drawPlantHero() {
  if (!plantSceneOn() || plantTime() < D.PLANT.panEnd) return;
  const saved = plantBattle || battle, who = saved && saved.heroId || walkerId();
  const at = plantView.travel + plantSpot().hero, fy = PLANT_FOOT + 2, now = performance.now() / 1000;
  const stand = (id, x, seed) => {
    const S = HUBA.ppl[id];
    if (PPL()) PPL().shadow(ctx, x, fy);
    if (S) drawStation(S, x, fy, 1, (now * 0.55 + seed) % (Math.max(1, S.calm) / 1000));
    else { const p = person(id); if (p && hasGun(p, 'pistol')) drawSmall(ctx, p, { x, y: fy, gun: gunArt(p, id, 'pistol'), deg: REST_DEG, pose: 'stand', gaze: 'up', bend: 0 }); }
  };
  stand(who, at, 0);
  if (saved) saved.comps.forEach((c, i) => stand(D.COMP_WHO[c.type] || c.type, at - 70 - i * 62, i + 1));
}
function hdPlantLayers(m, g) {
  const gy = PLANT_FOOT, z = g.rowZ(gy), gap = D.PLANT.treeGap;
  const trees = () => {
    const tr = finalResult.tree, first = plantSpot().first + plantView.travel, t = plantTime();
    ctx.save(); ctx.translate(0, gy - BG.plantY());
    for (let i = 0; i < tr.after; i++) {
      const x = first + (i - tr.before) * gap;
      if (x - plantView.pan < -100 || x - plantView.pan > W + 100) continue;
      const grow = i < tr.before ? 1 : D.PLANT.grow(t, i - tr.before, tr.gain);
      if (grow <= 0) continue;
      const sway = grow >= 1 ? Math.round(Math.sin(performance.now() / 1400 + i * 1.7)) : 0;
      BG.drawPlantTree(x + sway, grow, i);
      if (i >= tr.before && grow < 1) {
        for (let j = 0; j < 6; j++) {
          const u = grow, dx = (j - 2.5) * 13 * u;
          ctx.fillStyle = j % 2 ? '#789a48' : '#a17c50';
          ctx.fillRect(Math.round(x + dx), Math.round(BG.plantY() - Math.sin(u * Math.PI) * (12 + j * 3)), 2, 2);
        }
      }
    }
    ctx.restore();
  };
  const layer = (name, fn) => ({ canvas: hdBoard(name, cv.width, cv.height, m, fn), z, shadow: true, fx: false, behind: true });
  return [layer('planted', trees), layer('plantpeople', drawPlantHero), Object.assign(layer('planttag', () => {
    if (plantTime() >= D.PLANT.panEnd && finalResult.tree.gain > 0) drawPlantTag(plantView.travel + plantSpot().tag, gy - D.PLANT.mark.tagUp);
  }), { shadow: false })];
}
const GREET = { dx: 40, k: 0.82 };   // 12-24: 40, so the coat clears the painted name behind
const GREET_Z = 34.5;
let greetAt = null;   // when the platform came to rest
function hdEndLayers(m, g, dk) {
  const S = HUBA.ppl.drosera;
  if (!dk || dk.id !== 'final' || !S) { greetAt = null; return []; }
  const z0 = g.zFar + 34, z = z0 + GREET_Z, top = g.hz + (455 - g.hz) / g.s(z0), fy = g.hz + (top - g.hz) * g.s(z);
  const t = performance.now() / 1000;
  if (dk.rem > 0) greetAt = null; else if (greetAt === null) greetAt = t;
  const sec = greetAt === null ? (t * 1000 % S.calm) / 1000 : S.sigAt / 1000 + (t - greetAt);   // calm breathing on the way in, the signature pose as the stop is made
  const draw = () => {
    const x = DOCK.cx + GREET.dx - (dk.off || 0) - dk.rem * g.s(z);   // the matrix already carries the camera, so not dk.cx
    ctx.save(); ctx.translate(x, fy); ctx.scale(GREET.k, GREET.k); ctx.translate(-x, -fy);
    inkRound(ctx, x, fy, function (g) { drawStation(S, x, fy, -1, sec, g); });   // looking back at the train coming in from the left
    ctx.restore();
    const R = HUBA.folk[STOP_FOLK.final];   // someone who got here before us, sitting on the luggage
    if (R) { const tx = x + 170; ctx.save(); ctx.translate(tx, fy); ctx.scale(GREET.k, GREET.k); ctx.translate(-tx, -fy); inkRound(ctx, tx, fy, function (g) { drawHubWorker(R, '', tx, fy, t, g); }); ctx.restore(); }
    const B = HUBA.ppl.bicola;   // someone else from the valley comes out at the far end of the deck
    if (B) { const bx2 = x + 300; ctx.save(); ctx.translate(bx2, fy); ctx.scale(GREET.k * 0.94, GREET.k * 0.94); ctx.translate(-bx2, -fy); inkRound(ctx, bx2, fy, function (g) { drawStation(B, bx2, fy, -1, t + 2.3, g); }); ctx.restore(); }
  };
  return [{ canvas: hdBoard('greeter', cv.width, cv.height, m, draw), z, shadow: true, fx: false, behind: true, solid: true }];
}
function drawBackground() {
  if (bgOn()) { drawBackground25(); return; }
  const zid = zoneKey();
  const z = D.ZONES[zid];
  const look = ZONE_LOOK[zid] || ZONE_LOOK.home;
  const t = battle ? battle.time : 0;
  const L = RUN_LOOK.layer;
  const zseed = zid.length * 977 + zid.charCodeAt(0) * 13;
  if (look.tunnel) drawTunnel(z, zseed);
  else {
    rect(0, 0, W, F.groundY, skyGradient(zid, z));
    if (zid === 'warm') {
      const sg = ctx.createRadialGradient(1010, 400, 10, 1010, 400, 230);
      sg.addColorStop(0, 'rgba(255,226,160,0.7)'); sg.addColorStop(0.25, 'rgba(255,190,120,0.35)'); sg.addColorStop(1, 'rgba(255,160,110,0)');
      rect(780, 170, 460, 360, sg);
      ctx.fillStyle = '#f2d9a0'; ctx.beginPath(); ctx.arc(1010, 400, 40, 0, Math.PI * 2); ctx.fill();
    } else if (zid === 'storm') {
      ctx.fillStyle = 'rgba(10,12,18,0.4)';
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 260 + trainX * L.far * 0.5 + t * 14) % 1560) + 1560) % 1560 - 140;
        ctx.beginPath(); ctx.ellipse(cx, 70 + (i % 3) * 50, 170, 34, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (zid === 'sand') {
      const dg = ctx.createLinearGradient(0, 240, 0, F.groundY);
      dg.addColorStop(0, 'rgba(220,190,140,0)'); dg.addColorStop(1, 'rgba(220,190,140,0.2)');
      rect(0, 240, W, F.groundY - 240, dg);
    }
    if (look.far) drawSil(look.far, trainX * L.far, RAIL_Y - 10, zseed);
    if (look.mid) drawSil(look.mid, trainX * L.ruin, RAIL_Y + 2, zseed + 11);
    if (zid === 'home' || zid === 'warm' || zid === 'sand') drawPoleLine(trainX * L.mid, RAIL_Y - 4, '#2c2b28');
    drawProps(look, trainX * L.prop, RAIL_Y - 6, zseed + 3);
    if (scene === 'battle' && run && battle && C.inTreeRoad(run, battle.day)) drawTreeRow(trainX * L.prop, RAIL_Y - 4, zseed + 29);   // v0.7: inside the tree road
    else if (scene === 'plant') drawPlantTrees();
  }
  drawTrackBed(z, look, zseed);
  rect(0, 0, W, H, 'rgba(8,10,14,' + RUN_LOOK.dim + ')');   // the veil: the background stays darker than anything that matters
}
function drawTreeRow(off, baseY, zseed) {
  const gap = 80, i0 = Math.floor(-off / gap) - 1, i1 = Math.ceil((W - off) / gap) + 1;
  for (let i = i0; i <= i1; i++) {
    if (hash01(i * 4421 + zseed) < 0.2) continue;
    const x = i * gap + off + hash01(i * 977 + zseed) * 40;
    BG.drawBloomPatch(ctx, x, baseY, 0.75 + hash01(i * 3119 + zseed) * 0.25, i);
  }
}
function drawPlantTrees() {
  const tr = finalResult && finalResult.tree;
  if (!tr) return;
  const n = D.PLANT.treeTiles, gap = D.PLANT.treeGap, per = Math.ceil(D.TREE.max / n);
  const cnt = Math.ceil(tr.after / per);
  const old = Math.min(Math.ceil(tr.before / per), cnt - (tr.gain > 0 ? 1 : 0));
  const off = trainX * RUN_LOOK.layer.prop, i0 = Math.floor(-off / gap) - 1, i1 = Math.ceil((W - off) / gap) + 1;
  for (let i = i0; i <= i1; i++) {
    const c = ((i % n) + n) % n;
    if (c >= cnt) continue;
    const grow = c < old ? 1 : clamp((plantT - 1 - (c - old) * 0.4) / 2.5, 0, 1);
    if (grow <= 0) continue;
    BG.drawBloomPatch(ctx, i * gap + off + 30, RAIL_Y - 4, c < old ? 1 : 0.15 + 0.85 * grow, c);
  }
}
function drawTunnel(z, zseed) {
  const L = RUN_LOOK.layer;
  rect(0, 0, W, RAIL_Y, '#0c0d10');
  const sp = 200, off = trainX * L.mid, i0 = Math.floor(-off / sp) - 1, i1 = Math.ceil((W - off) / sp) + 1;
  ctx.fillStyle = '#16181d';
  for (let i = i0; i <= i1; i++) ctx.fillRect(i * sp + off - 6, 40, 12, RAIL_Y - 40);
  rect(0, 150, W, 5, '#14161a'); rect(0, 168, W, 3, '#14161a'); rect(0, 330, W, 4, '#14161a');
  rect(0, 0, W, 42, '#16181d');
  drawProps(ZONE_LOOK.star, trainX * L.prop, RAIL_Y, zseed);
}
function drawTrackBed(z, look, zseed) {
  const L = RUN_LOOK.layer, gy = F.groundY;
  const off = trainX * L.near;
  if (look.bridge) {
    rect(0, RAIL_Y, W, H - RAIL_Y, '#14171b');
    rect(0, RAIL_Y, W, gy - RAIL_Y, '#2a2d33');
    const g = ctx.createLinearGradient(0, gy, 0, H); g.addColorStop(0, '#16191e'); g.addColorStop(1, '#07080a');
    rect(0, gy, W, H - gy, g);
    drawSil(['mesa', '#0e1014', 240, 30, 90], trainX * L.far * 2, H + 4, zseed + 91);   // canyon floor far below
    ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 4; ctx.beginPath();
    const sp = 140, i0 = Math.floor(-off / sp) - 1, i1 = Math.ceil((W - off) / sp) + 1;
    for (let i = i0; i <= i1; i++) { const x = i * sp + off; ctx.moveTo(x, gy); ctx.lineTo(x + sp / 2, H); ctx.moveTo(x + sp, gy); ctx.lineTo(x + sp / 2, H); }
    ctx.stroke();
    rect(0, gy, W, 6, '#4a4f58');
  } else {
    rect(0, RAIL_Y, W, gy - RAIL_Y, look.tunnel ? '#1d1c1b' : z.ground);          // the bank under the rails
    rect(0, RAIL_Y, W, gy - RAIL_Y, 'rgba(0,0,0,0.22)');
    rect(0, gy, W, H - gy, z.ground);
    rect(0, gy, W, 3, z.groundLine);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const gs = 47, g0 = Math.floor(-off / gs) - 1, g1 = Math.ceil((W - off) / gs) + 1;
    for (let i = g0; i <= g1; i++) ctx.fillRect(i * gs + off, gy + 18 + (i * 7 & 63), 18, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = g0; i <= g1; i++) ctx.fillRect(i * gs * 1.3 + off * 1.3, gy + 50 + (i * 13 & 31), 10, 2);
  }
  const sl = 46, s0 = Math.floor(-off / sl) - 1, s1 = Math.ceil((W - off) / sl) + 1;
  ctx.fillStyle = '#3a2f26';
  for (let i = s0; i <= s1; i++) ctx.fillRect(i * sl + off, RAIL_Y + 2, 26, 9);
  rect(0, RAIL_Y, W, 4, '#79818d');
  rect(0, RAIL_Y + 4, W, 2, '#2a2e35');
}

function drawSandHaze(b) {
  const d = mouthDoor();
  if (!d) { paintSandHaze(b); return; }
  for (const [a, z, k] of [[-4000, 0, 1], [0, 32, 0.6], [32, 64, 0.4], [64, 4000, 0.25]]) {
    ctx.save(); ctx.clip(mouthBand(d, a, z)); ctx.globalAlpha *= k; paintSandHaze(b); ctx.restore();
  }
}
function paintSandHaze(b) {
  const x0 = D.WEATHER.sandX;
  const g = ctx.createLinearGradient(x0 - 90, 0, x0 + 150, 0);
  g.addColorStop(0, 'rgba(190,160,112,0)'); g.addColorStop(1, 'rgba(190,160,112,0.1)');
  rect(x0 - 90, -20, W - x0 + 110 + bossPan(), H + 40, g);
  if (window.I4ROAD) window.I4ROAD.sandNear(ctx, b.time, x0, F.groundY, settings.shake !== 'normal', b.phone);   // 01-01: dust clumps, streaks, grit and gusts, all grains (fx-road.js)
}
function drawSandBehind(b) {
  if (window.I4ROAD && b.weather && b.weather.type === 'sand' && !mouthDoor()) window.I4ROAD.sandFar(ctx, b.time, D.WEATHER.sandX, F.groundY, settings.shake !== 'normal', b.phone);
}
function drawWindStreaks(b) {
  const d = b.weather.windDir > 0 ? 1 : -1, t = b.time;
  const g = C.gustAt(t);
  if (b.weather.hinder && !g.show && !g.k) return;   // only while the wind is up (and the moment before, and while it dies down)
  const fw = W - GEO.carR, was = ctx.globalAlpha;
  const k = b.weather.hinder ? g.k : 0, G = D.WEATHER.gust, lean = g.show && !g.k ? (t % (G.calm + G.blow) - G.calm + G.warn) / G.warn : 0;
  if (window.I4ROAD) window.I4ROAD.canyonWind(ctx, t, d, k, GEO.carR, F.groundY, settings.shake !== 'normal' || !b.weather.hinder, b.phone, windStreak);   // 01-01 (fx-road.js)
  if (lean > 0) {
    for (let i = 0; i < 13; i++) {
      const x = GEO.carR + ((i * 173 + (i % 3) * 41 + t * 260) % fw), reach = 30 + 80 * lean * (0.4 + (i % 5) * 0.15);
      const low = F.groundY - ((i * 29) % 37);   // uneven feet, so the puffs do not line up into a pattern
      for (let j = 0; j < 6; j++) {
        const u = j / 5, y = d > 0 ? low - reach * (1 - u) : low - reach * u;
        const gx = Math.round((x + u * reach * 0.8 + ((i * 7 + j * 5) % 9) - 4) / 2) * 2, gy = Math.round(y / 2) * 2, gw = 10 - j;
        ctx.globalAlpha = was * 0.85 * Math.min(1, lean * 2) * (1 - j * 0.12);
        rect(gx + 2, gy + 2, gw, 4, '#4a3826'); rect(gx, gy, gw, 4, i % 2 ? '#f3dcae' : '#d9bd8e');
      }
    }
  }
  ctx.globalAlpha = was;
}
const windPics = new Map();
function windStreak(v, d, warm) {
  const key = v * 2 + (d > 0 ? 1 : 0) + (warm ? 100 : 0);
  let s = windPics.get(key);
  if (s) return s;
  const len = [64, 86, 110, 136, 168][v], bend = [4, 5, 6, 7, 8][v], ux = 0.894, uy = 0.447;   // about 27 degrees off level
  const cells = [];
  for (let k = 0; k < len; k += 2) {
    const u = k / len, c = Math.sin(u * Math.PI * 1.7) * bend;   // all wave the same way, so a bundle flows together
    if (u > 0.55 && (k * 7 + v * 3) % 22 < (u - 0.55) * 30) continue;   // grains
    const x = Math.round((-ux * k - uy * c) / 2), y = Math.round(d * (-uy * k + ux * c) / 2);
    const fade = u < 0.07 ? 0.5 : u < 0.4 ? 1 : u < 0.62 ? 0.72 : u < 0.8 ? 0.46 : 0.24;   // both ends thin out
    cells.push([x, y, u < 0.35 ? (warm ? '#fff0cc' : '#f4fbff') : u < 0.65 ? (warm ? '#e8c692' : '#d3e2ee') : (warm ? '#bd9668' : '#a9bdd0'), fade]);
    if (u > 0.08 && u < 0.52 && v > 0) cells.push([x, y + 1, warm ? '#96714a' : '#8ea4bc', 0.9]);   // the shaded side of the thick head
  }
  const xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const pic = document.createElement('canvas');
  pic.width = (Math.max(...xs) - x0 + 1) * 2; pic.height = (Math.max(...ys) - y0 + 1) * 2;
  const g = pic.getContext('2d');
  for (const [x, y, col, al] of cells) { g.globalAlpha = al; g.fillStyle = col; g.fillRect((x - x0) * 2, (y - y0) * 2, 2, 2); }
  s = { pic, hx: -x0 * 2, hy: -y0 * 2 };
  windPics.set(key, s);
  return s;
}
let nightOff = 0;
function drawNightHints(faint) {
  const hint = hd.on && HD && HD.darkHints ? HD.darkHints() : null;
  if (!hint) return;
  const hz = hd.hz, farO = Math.floor(nightOff * 0.35), nearO = Math.floor(nightOff * 0.7);
  for (const [x0, x1] of hint.open) {
    for (let x = Math.max(0, Math.floor(x0 / 4) * 4); x < Math.min(W, x1); x += 4) {
      const far = nightRidge(x, farO, 0.35, hz - 34, 62), near = nightRidge(x, nearO, 0.7, hz - 6, 44);
      if (far < near) {
        const next = nightRidge(x + 4, farO, 0.35, hz - 34, 62), f = faint(x, far);
        if (f <= 0) continue;
        rect(x, Math.min(far, next), 4, 2 + Math.abs(next - far), 'rgba(112,126,182,' + (0.26 * f).toFixed(3) + ')');
        const low = Math.max(far, next) + 2;   // a little body under the rim, so it reads as a slope and not as a wire
        for (let i = 0; i < 3; i++) { const h = Math.min(7, near - low - i * 7); if (h > 0) rect(x, low + i * 7, 4, h, 'rgba(112,126,182,' + ((0.10 - i * 0.03) * f).toFixed(3) + ')'); }
      }
    }
  }
  for (const l of hint.lamps) {
    const f = faint(l.x, l.y);
    if (f <= 0 || l.x < -40 || l.x > W + 40) continue;
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 34), c = (l.c || [255, 160, 72]).join(',');
    g.addColorStop(0, 'rgba(' + c + ',' + (0.30 * f).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
    rect(l.x - 34, l.y - 34, 68, 68, g);
    rect(Math.round(l.x) - 3, Math.round(l.y) - 2, 6, 4, 'rgba(' + c + ',' + (0.60 * f).toFixed(3) + ')');
  }
}
function drawLampBeams(b) {
  if (!b.lampLit) return;
  const tx = F.carRightX;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const e of b.enemies) {
    const l = !e.dead && D.ENEMIES[e.type].lamp;
    if (!l || e.x > l.from) continue;
    const p = enemyPose.get(e), x = e.x + (p ? p.dx : 0) + l.lens[0], y = e.y + (p ? p.dy : 0) + l.lens[1];
    if (x <= tx) continue;
    const end = tx - 60, n = 9;
    const g = ctx.createLinearGradient(x, 0, end, 0);
    g.addColorStop(0, 'rgba(255,238,176,0.048)'); g.addColorStop(0.7, 'rgba(255,238,176,0.024)'); g.addColorStop(1, 'rgba(255,238,176,0)');
    ctx.fillStyle = g;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      ctx.beginPath();
      ctx.moveTo(x, y - 4 - 10 * k); ctx.lineTo(end, y - 68 * k); ctx.lineTo(end, y + 90 * k); ctx.lineTo(x, y + 4 + 10 * k); ctx.closePath(); ctx.fill();
    }
    const bloom = ctx.createRadialGradient(x, y, 4, x, y, 34);
    bloom.addColorStop(0, 'rgba(255,238,176,0.4)'); bloom.addColorStop(1, 'rgba(255,238,176,0)');
    ctx.fillStyle = bloom; ctx.fillRect(x - 34, y - 34, 68, 68);
  }
  ctx.restore();
}

let darkPad = null, fanPad = null;
function darkBeam(b) {
  const h = b.hero, K = D.WEATHER.dark, tip = drawnTip.get('hero');
  const m = tip ? { x: tip.x, y: tip.y + crewBob() } : B.muzzleOfHero(b);
  const aim = Math.atan2(h.aimY - m.y, h.aimX - m.x);
  const off = tip ? Math.atan2(Math.sin(tip.a - aim), Math.cos(tip.a - aim)) : 0;
  const w = h.reloadT > 0 ? 1 : clamp((Math.abs(off) / DEG - K.follow[0]) / (K.follow[1] - K.follow[0]), 0, 1);
  const ang = aim + off * w, lx = m.x + Math.cos(ang) * 400, ly = m.y + Math.sin(ang) * 400;
  const spot = (x, y) => w * clamp((K.aimR + K.aimSoft - Math.hypot(x - h.aimX, y - h.aimY)) / (K.aimSoft * 2), 0, 1);
  const unlit = (x, y) => C.dimAt(x) * (1 - Math.max(C.fanAt(m.x, m.y, lx, ly, x, y), spot(x, y)));   // 0 = seen as by day, 1 = the darkest
  return { m: m, ang: ang, w: w, unlit: unlit };
}
function drawDarkness(b) {
  const h = b.hero, K = D.WEATHER.dark;
  const { m, ang, w, unlit } = darkBeam(b);
  const sl = sweepActive() ? SWEEP.off : 0;   // the day-start sweep shows that much more on the left: the dark reaches there too, else its edge is a line down the screen
  const ox = snapPx(-(bgOn() ? BG.lag() : 0) + camSweepOff() + lurchOff());
  const hint = hd.on && HD && HD.darkHints ? HD.darkHints() : null;
  const lamps = hint ? hint.lamps.filter((l) => l.c).map((l) => ({ x: l.x - ox, c: l.c.join(','), k: l.k || 1 })) : [];
  const pool = (c2, x, rgb, a) => {
    c2.save(); c2.translate(x, 430); c2.scale(80, 210);
    const g = c2.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.55, 'rgba(' + rgb + ',' + (a * 0.6).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c2.fillStyle = g; c2.fillRect(-1, -1, 2, 2); c2.restore();
  };
  const pw = Math.ceil((W + 40 + sl + bossPan()) / 4), ph = Math.ceil((H + 40) / 4);
  const sheet = (c) => {   // a quarter-size sheet over the whole field, in world coordinates
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, pw, ph);
    g.setTransform(0.25, 0, 0, 0.25, 5 + sl / 4, 5);
    return g;
  };
  const pad = darkPad || (darkPad = document.createElement('canvas'));
  const p = sheet(pad), wide = () => [-20 - sl, -20, pw * 4, ph * 4];
  const night = p.createLinearGradient(K.x0, 0, K.x1, 0);
  for (let i = 0; i <= 8; i++) { const k = i / 8; night.addColorStop(k, 'rgba(3,4,10,' + (K.max * C.dimAt(K.x0 + (K.x1 - K.x0) * k)).toFixed(3) + ')'); }
  p.fillStyle = night; p.fillRect(...wide());
  const f = sheet(fanPad || (fanPad = document.createElement('canvas')));
  const cone = f.createConicGradient(ang - Math.PI, m.x, m.y), a0 = (K.half - K.soft) / 360, a1 = (K.half + K.soft) / 360;
  cone.addColorStop(0, 'rgba(0,0,0,0)'); cone.addColorStop(0.5 - a1, 'rgba(0,0,0,0)'); cone.addColorStop(0.5 - a0, '#000');
  cone.addColorStop(0.5 + a0, '#000'); cone.addColorStop(0.5 + a1, 'rgba(0,0,0,0)'); cone.addColorStop(1, 'rgba(0,0,0,0)');
  f.fillStyle = cone; f.fillRect(...wide());
  const reach = f.createRadialGradient(m.x, m.y, 0, m.x, m.y, K.far);
  reach.addColorStop(0, '#000'); reach.addColorStop(1, 'rgba(0,0,0,' + (1 - K.farFade) + ')');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = reach; f.fillRect(...wide());
  if (w > 0) {   // the spot round the aim
    const s = f.createRadialGradient(h.aimX, h.aimY, K.aimR - K.aimSoft, h.aimX, h.aimY, K.aimR + K.aimSoft);
    s.addColorStop(0, 'rgba(0,0,0,' + w.toFixed(3) + ')'); s.addColorStop(1, 'rgba(0,0,0,0)');
    f.globalCompositeOperation = 'source-over'; f.fillStyle = s; f.fillRect(...wide());
  }
  p.globalCompositeOperation = 'destination-out';
  p.save(); p.setTransform(1, 0, 0, 1, 0, 0); p.drawImage(fanPad, 0, 0); p.restore();
  for (const l of lamps) pool(p, l.x, '0,0,0', 0.36 * l.k);
  const mark = gearFx.lamplit();   // the lamp gear's target stands in its beam
  if (mark) {
    const c = B.centerOf(mark), r = Math.max(70, mark.h * 0.9);
    const g = p.createRadialGradient(c.x, c.y, r * 0.35, c.x, c.y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    p.fillStyle = g; p.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  }
  const roof = p.createLinearGradient(0, -20, 0, 190);   // the ceiling lamps keep the roof readable
  roof.addColorStop(0, 'rgba(0,0,0,0.2)'); roof.addColorStop(1, 'rgba(0,0,0,0)');
  p.fillStyle = roof; p.fillRect(-20 - sl, -20, pw * 4, 210);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(pad, -20 - sl, -20, pw * 4, ph * 4);
  ctx.globalCompositeOperation = 'lighter';   // and its colour falls on whatever passes under it
  for (const l of lamps) pool(ctx, l.x, l.c, 0.1 * l.k);
  const warm = f.createLinearGradient(K.x0, 0, K.x1, 0);   // a little of the lamp's colour, only where it is the dark it lights
  warm.addColorStop(0, 'rgba(255,224,168,0.04)'); warm.addColorStop(1, 'rgba(255,224,168,0.24)');
  f.globalCompositeOperation = 'source-in'; f.fillStyle = warm; f.fillRect(...wide());
  ctx.drawImage(fanPad, -20 - sl, -20, pw * 4, ph * 4);
  ctx.restore();
  ctx.save(); ctx.translate(-ox, 0); drawNightHints((x, y) => unlit(x - ox, y)); ctx.restore();
  if (b.boss && !b.boss.dead && ((fx.zoom && fx.zoom.boss) || bossFx.rear() > 0)) { ctx.save(); ctx.globalAlpha *= 0.55 + 0.4 * bossFx.rear(); drawBoss(b); ctx.restore(); }   // the push shows its head even in the dark
  const DK = D.WEATHER;
  const main = ctx, layer = FXF.darkLayer(main);
  ctx = layer;
  for (const e of FXF.darkOrder(b.enemies)) {
    const c = B.centerOf(e), deep = unlit(c.x, c.y), p = enemyPose.get(e);
    if (p) {
      ctx.save();
      const x = e.x + p.dx, y = e.y + p.dy;
      if (p.ang) { ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(p.ang); }
      const sx = p.ang ? 0 : x, sy = p.ang ? 0 : y;
      if (DK.darkBodyA > 0) FXF.darkBody(ctx, drawSheet, p, sx, sy, DK.darkBodyA * Math.max(0, deep));
      if (DK.darkRimA > 0 && deep > 0 && FXF.rimmed(e)) {   // the moonlit edge is for the front row only
        ctx.globalAlpha *= DK.darkRimA * deep * clamp(80 / Math.max(e.w, e.h), 0.35, 1);
        stampEdge(p.sh, p.fr, sx, sy, p.sc, DK.darkRim);
      }
      ctx.restore();
    }
    if (deep < DK.eyeAt || e.under) continue;   // under ground there is only the mound
    const eyes = (p && p.eyes) || (p && p.big && MV.eyes(e)) || D.ENEMIES[e.type].eyes;   // 큰 공격 전용 그림과 웅크린 그림은 렌즈 자리가 다르다
    const sc = p ? p.sc : 1, ang = p && p.ang ? p.ang : 0, cos = Math.cos(ang), sin = Math.sin(ang);
    const ex = e.x + (p ? p.dx + (ang ? 0 : p.ox || 0) : 0), fy = e.y + (p ? p.dy + (ang ? 0 : p.oy || 0) : 0);
    for (const o of eyes) {
      const x = Math.round(ex + (o[0] * cos - o[1] * sin) * sc), y = Math.round(fy + (o[0] * sin + o[1] * cos) * sc);
      rect(x - 4, y - 4, 9, 9, 'rgba(255,60,40,0.22)');
      rect(x - 2, y - 2, 5, 4, 'rgba(255,96,70,0.95)');
    }
  }
  ctx = main;
  FXF.blitLayer(main, layer);
  drawDarkThreats(b);
  drawDarkBars(b);
  drawNums(2);   // and the damage numbers, which drawFx left for here
}
const darkBarAt = new WeakMap();
let barBase = null;   // the transform before this enemy's own moves (dark only)
function darkSpot(e, y) {
  const p = barBase.inverse().multiply(ctx.getTransform()).transformPoint({ x: e.x, y: y });
  return { dx: p.x - e.x, dy: p.y - e.y };
}
function noteDarkBar(e, top) { darkBarAt.set(e, darkSpot(e, top)); }
function drawDarkBars(b) {
  for (const e of b.enemies) {
    const q = !e.dead && darkBarAt.get(e);
    if (!q) continue;
    const x = Math.round(e.x + q.dx - e.w / 2 - 2), y = Math.round(e.y + q.dy);
    hpBar(x, y, e.w + 4, e.hp / e.maxHp, e.elite);
    if (e.guard) rect(Math.round(e.x + q.dx), y - 2, 2, 9, '#ffffff');
    if (q.mark) paintEliteMark(e.x + q.mark.dx, e.y + q.mark.dy);   // the word goes over the dark only with its bar
  }
}
function drawDarkThreats(b) {
  const bobY = carBob(0);
  ctx.save(); ctx.translate(0, bobY);
  for (const bo of b.bombs) {
    const ty = bo.ty != null ? bo.ty : GEO.deckY, r = bo.r || D.BOMB.warnR;
    ctx.globalAlpha = C.dimAt(bo.tx + r);   // the lit tail already shows the first drawing
    drawWarnRing(bo.tx, ty, r, clamp(bo.shot ? bo.age / bo.flight : bo.y / ty, 0, 1), b.time);
  }
  for (const s of (b.shells || [])) { ctx.globalAlpha = C.dimAt(s.tx + (s.r || D.BOMB.warnR)); drawShells({ shells: [s], time: b.time }); }
  ctx.restore();
  for (const bo of b.bombs) drawFlyingBomb(b, bo, bobY);
}

const FAC_ROOF = { hut: '#8a6a4a', sail: '#c9c1a8', tower: '#6a7a8a', blow: '#5f8fae', workshop: '#9a7a52',
  yard: '#7d705c', farm: '#6f9a5a', fire: '#c27b4a', training: '#8a5a6a' };

const MACH_COLOR = '#59616d';
function machineSpot(id, slot) {
  const ms = D.EQUIP_FX.machineSpots;
  if (ms && ms[id]) return ms[id];
  if (ms && ms.default) return { x: ms.default.x - 40 + (slot || 0) * 26, y: ms.default.y };
  return { x: 150 + (slot || 0) * 34, y: GEO.deckY - 30 };
}
function tailMuzzle(id) {
  if (id && id !== 'default' && battle) return B.muzzleOfTail(id, battle);   // the same place the rules shoot from
  const s = machineSpot(id || 'default', 0);
  return { x: s.x + (D.EQUIP_FX.muzzleDx || 0), y: s.y };
}
function artOf(name) { return A.on ? (A.it[name] || null) : null; }
const BOGIE_Y = 108;   // v0.7.5: first picture row of the bogies (below the car body's lowest beam)
function drawCarWheels(ox, oy, dips) {
  const AR = D.ART, wc = AR.wheelColor, wa = -trainX / AR.wheelHubR;
  for (const wx of AR.wheelX) {
    const cx = ox + wx, cy = Math.round(oy) + AR.wheelY + (wx < 240 ? dips[0] : dips[1]);
    ctx.fillStyle = wc.disc; ctx.beginPath(); ctx.arc(cx, cy, AR.wheelInnerR - 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wc.spoke; ctx.lineWidth = 2; ctx.beginPath();
    for (let k = 0; k < 4; k++) { const a = wa + k * Math.PI / 2; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (AR.wheelInnerR - 2), cy + Math.sin(a) * (AR.wheelInnerR - 2)); }
    ctx.stroke();
    ctx.fillStyle = wc.hub; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  }
}
function newCarOn() { return A.on && !!A.it['train/tail_body'] && !!A.img['train/bogie_g'] && !!A.img['train/wheel_g']; }
function swayOf(bob) { const s = D.ART.v76.swayPx; return bob > 0.35 ? -s : bob < -0.35 ? s : 0; }   // the bogie moves 1 px against the body
function drawBogiesG(meta, x, wcy, dips, bob) {
  const bg = A.img['train/bogie_g'], top = Math.round(wcy - D.ART.v76.bogieTopOff) + swayOf(bob);
  for (let g = 0; g < meta.bogie_centres_x.length; g++) ctx.drawImage(bg, Math.round(x + meta.bogie_centres_x[g] - bg.width / 2), top + (dips[g] || 0));
}
function drawWheelsG(meta, x, wcy, dips) {
  const src = A.img['train/wheel_g'], wa = -trainX / D.ART.wheelHubR, wh = groundVx() > HD.SPIN_V ? HD.spunWheel(src) : src, hw = wh.width / 2, hh = wh.height / 2;
  for (let i = 0; i < meta.wheel_centres_x.length; i++) {
    const cx = Math.round(x + meta.wheel_centres_x[i] - hw) + hw, cy = wcy + (dips[i < 2 ? 0 : 1] || 0);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(wa); ctx.drawImage(wh, -hw, -hh); ctx.restore();
  }
}
function drawCarArt(car, b, b0) {
  const AR = D.ART, ox = AR.tailcarX, oy = GEO.deckY - car.deckY;
  if (newCarOn()) {
    const tb = A.it['train/tail_body'], wcy = Math.round(oy) + tb.meta.wheel_centre_y;
    const dipsN = [bgOn() ? Math.max(BG.dip(0), BG.dip(1)) : 0, bgOn() ? Math.max(BG.dip(2), BG.dip(3)) : 0];
    drawBogiesG(tb.meta, ox, wcy, dipsN, b0);
    ctx.drawImage(tb.img, ox, Math.round(oy));
    const ratio2 = b ? clamp(b.wall.hp / b.wall.max, 0, 1) : 1;
    let stage2 = 0;
    for (let i = 0; i < AR.damageAt.length; i++) if (ratio2 < AR.damageAt[i]) stage2 = i + 1;
    if (stage2 > 0 && A.dmg && A.dmg[stage2]) for (const d of A.dmg[stage2]) { const im = A.pieces[d.piece]; if (im) ctx.drawImage(im, ox + d.x, Math.round(oy) + d.y); }
    drawWheelsG(tb.meta, ox, wcy, dipsN);
    if (fx.wallFlash > 0) { ctx.fillStyle = 'rgba(255,80,60,' + (fx.wallFlash * 2.5 * flashMul()).toFixed(3) + ')'; ctx.fillRect(ox + 8, GEO.deckY, AR.tailcarRearX - 8, 30); }
    return;
  }
  ctx.drawImage(car.img, ox, Math.round(oy));
  const bogie = [[0, 240, 0, 1], [240, car.img.width - 240, 2, 3]];
  const dips = [];
  for (const g of bogie) {
    const d = Math.max(bgOn() ? BG.dip(g[2]) : 0, bgOn() ? BG.dip(g[3]) : 0); dips.push(d);
    if (d > 0) ctx.drawImage(car.img, g[0], BOGIE_Y, g[1], car.img.height - BOGIE_Y, ox + g[0], Math.round(oy) + BOGIE_Y + d, g[1], car.img.height - BOGIE_Y);
  }
  const ratio = b ? clamp(b.wall.hp / b.wall.max, 0, 1) : 1;
  let stage = 0;
  for (let i = 0; i < AR.damageAt.length; i++) if (ratio < AR.damageAt[i]) stage = i + 1;
  if (stage > 0 && A.dmg && A.dmg[stage]) {
    for (const d of A.dmg[stage]) { const im = A.pieces[d.piece]; if (im) ctx.drawImage(im, ox + d.x, Math.round(oy) + d.y); }
  }
  drawCarWheels(ox, oy, dips);
  if (fx.wallFlash > 0) { ctx.fillStyle = 'rgba(255,80,60,' + (fx.wallFlash * 2.5 * flashMul()).toFixed(3) + ')'; ctx.fillRect(ox + 8, GEO.deckY, AR.tailcarRearX - 8, 30); }
}
function gearSpotOf(id, slot) {   // v0.10: C.gearLayout places the gear for the rules and the screen alike
  let ids = ((battle && battle.equip) || []).map(function (q) { return q.id; });
  let i = ids[slot] === id ? slot : ids.indexOf(id);
  if (i < 0) { ids = [id]; i = 0; }
  const s = C.gearLayout(ids)[i], dx = C.gearPictureDx(id, s.x);   // 12-24 (13): the picture may give way to a rider's boots
  return { x: s.x + dx, y: s.y, lift: s.lift, dx: dx };
}
function gearUnder(x) {
  return !!(battle && battle.equip && battle.equip.some(function (q, i) { return q && q.id && Math.abs(gearSpotOf(q.id, i).x - x) < 50; }));
}
const KIT_GEARS = ['casingToss', 'aidRifle', 'heatRocket', 'nailGun', 'linkMortar'];
function drawKitMarks(q, s0) {
  if (KIT_GEARS.indexOf(q.id) < 0) return;
  if (q.id === 'casingToss') {
    const x = Math.round(s0.x) - 13, y = Math.round(s0.y) + 2;
    ctx.fillStyle = '#1d1b19'; ctx.fillRect(x, y, 26, 5);
    ctx.fillStyle = '#d2a24a'; ctx.fillRect(x + 1, y + 1, Math.round(24 * (q.fill || 0)), 3);
  }
  if (!(q.flash > 0)) return;
  let x, y;
  if (aimGearOf(q.id)) {
    const p = headPivot(q.id, false), g = p.g, a = headState(q.id).a, dx = g.muzzle[0] - g.pivot[0], dy = g.muzzle[1] - g.pivot[1];
    x = p.x + Math.cos(a) * dx - Math.sin(a) * dy; y = p.y + Math.sin(a) * dx + Math.cos(a) * dy;
  } else {
    const g = artOf('gear/' + q.id), mz = D.ART.gearMuzzle[q.id];
    if (!g) return;
    x = Math.round(s0.x) - g.ax + mz[0]; y = Math.round(s0.y) - g.ay + mz[1];
  }
  const k = gearKickOf(q.id);
  const fx = Math.round(x + k.x), fy = Math.round(y + k.y), r = Math.round(3 + q.flash * 30);
  ctx.fillStyle = '#ffb13d'; ctx.fillRect(fx - 2, fy - 1, r + 2, 2); ctx.fillRect(fx - 1, fy - r + 2, 2, r * 2 - 4);
  ctx.fillStyle = '#fff1c0'; ctx.fillRect(fx - 2, fy - 2, 4, 4);
}
function drawGearArt(b) {
  if (!b || !b.equip) return;
  const back = b.equip.map(function (q, i) { return i; }).sort(function (a, c) { return gearSpotOf((b.equip[c] || {}).id, c).x - gearSpotOf((b.equip[a] || {}).id, a).x || a - c; });
  const rope = back.indexOf(slotOfGear('harpoonL'));
  if (rope >= 0) back.push(back.splice(rope, 1)[0]);
  for (let n = 0; n < back.length; n++) {
    const i = back[n], q = b.equip[i];
    if (!q || !q.id) continue;
    const s0 = gearSpotOf(q.id, i);
    gearFx.drawMount(q.id, s0);   // the steel shelf that holds it to the car side
    if ((q.id === 'fuelcan' || q.id === 'mine') && gearFx.drawBox(q, s0)) continue;
    if (q.id === 'welder') { gearFx.drawWelder(s0); continue; }
    if (q.id === 'marker' && gearFx.drawLamp(s0)) continue;
    if (q.id === 'linkMortar' && gearFx.drawMortar(q, s0)) { drawKitMarks(q, s0); continue; }
    if (aimGearOf(q.id)) { drawAimGear(q); drawKitMarks(q, s0); continue; }
    const g = artOf('gear/' + q.id);
    if (!g) continue;
    const k = gearKickOf(q.id);
    let gx = s0.x + k.x, gy = s0.y + k.y;
    if (q.id === 'horn' && fx.gfx.horn > 0) gx += Math.floor(fx.gfx.horn * 50) % 2 ? 1 : -1;   // 1 px shake while it sounds
    gearFx.drawLit(g.img, Math.round(gx) - g.ax, Math.round(gy) - g.ay);
    if (q.flash > 0) { ctx.globalAlpha = 0.4; put(ctx, g.img, Math.round(gx) - g.ax, Math.round(gy) - g.ay); ctx.globalAlpha = 1; }
    if (q.id === 'barrier' && fx.gfx.barrier > 0) {   // wall edge glow on activation
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fx.gfx.barrier / 0.35 * 0.45;
      put(ctx, g.img, Math.round(gx) - g.ax, Math.round(gy) - g.ay); ctx.restore();
    }
    drawKitMarks(q, s0);
  }
  const fl = b.equip.find(function (q) { return q.id === 'flame'; });
  if (fl && aimGearOf('flame')) drawAimGear(fl, D.ART.v76.flameNose);
}
function paintLampCover(b, c, what) {
  const main = ctx;
  ctx = c;
  try {
    BG.paintWith(c, D.BG.hz, function () {
      c.save();
      if (what === 'gear') {
        c.translate(0, carBob(0));
        drawRearShield(b); if (artOf(D.ART.tailcar)) drawGearArt(b);
      } else {
        c.translate(0, crewBob());
        for (const m of b.comps) { const sm = compSmall(m.type); if (sm) drawCompSmall(m, sm, B.compFeetY() + D.HERO.art.footDropCombat); }
        const hs = heroSmall(KIT.lookOf(b.hero.gun));
        if (hs) drawHeroSmall(b, hs); else drawHero(b);
      }
      c.restore();
    });
  } finally { ctx = main; }
}
function drawLampLight(b, farLift) { gearFx.drawBeam(function (c, what) { paintLampCover(b, c, what); }, farLift); }
const FRONT = { n: 3, pitch: 471, buf: 14 };   // car i sits at tailcarX - pitch * i; its rear end is at screen x = buf (visible 0..buf beside the coupler)
function frontCarX(i) { return D.ART.tailcarX - FRONT.pitch * i; }
function drawCoupler(x0, y0, x1, y1) {   // x0,y0: rear buffer of the car in front; x1,y1: front buffer of the car behind
  const steel = '#232830', edge = '#7b8591', dark = '#14171b';
  rect(x0 - 6, y0 - 8, 7, 16, dark); rect(x0 - 6, y0 - 8, 7, 1, edge);       // rear buffer (front car)
  rect(x0 + 1, y0 - 3, 5, 6, steel);
  rect(x1 - 1, y1 - 3, 4, 6, steel);                                          // drawbar stub at the tail car's buffer
  const mx = (x0 + x1) / 2, sag = 7;
  ctx.strokeStyle = steel; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + 4); ctx.quadraticCurveTo(mx, Math.max(y0, y1) + 4 + sag, x1 - 1, y1 + 4); ctx.stroke();
  ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + 3); ctx.quadraticCurveTo(mx, Math.max(y0, y1) + 3 + sag, x1 - 1, y1 + 3); ctx.stroke();
  ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, (y0 + y1) / 2 + 1, 3, 0, Math.PI * 2); ctx.stroke();   // ring
}
function drawCouplerG(gx, cy) {   // gx = gap centre x, cy = world y of the buffers' middle
  const cp = A.img['train/coupler_g'], ch = A.img['train/chain_g'];
  ctx.drawImage(cp, Math.round(gx - cp.width / 2), Math.round(cy - 8));
  if (ch) ctx.drawImage(ch, Math.round(gx - ch.width / 2), Math.round(cy + 14));
}
function drawFrontCarsG(car, b0) {
  const AR = D.ART, V = AR.v76, tb = A.it['train/tail_body'], oyT = Math.round(GEO.deckY - car.deckY), stretch = Math.sin(trainX * swayPace() * 0.011) * 2 * Math.min(1, trainV * 1.4);
  const camX = camSweepOff();
  let prevBob = b0, prevX = AR.tailcarX;
  for (let i = 1; i <= FRONT.n; i++) {
    const fb = A.it[V.fronts[(i - 1) % V.fronts.length]], bob = carBob(i, 0.05 * i), x = Math.round(frontCarX(i) - (i === 1 ? stretch : stretch * 1.4)), w = fb.w;
    const visible = x + w + 30 > -camX && x < W - camX + 10;
    if (visible) {
      const oy = oyT + tb.meta.beam_bottom - fb.meta.beam_bottom, wcy = oyT + tb.meta.wheel_centre_y;
      ctx.save(); ctx.translate(0, bob);
      drawBogiesG(fb.meta, x, wcy, [0, 0], bob);
      ctx.drawImage(fb.img, x, oy);
      drawWheelsG(fb.meta, x, wcy, [0, 0]);
      ctx.restore();
      const gl = x + w, gr = prevX;   // rear edge of this car, front edge of the one behind (the tail car's picture starts 2 px in)
      drawCouplerG((gl + gr) / 2 + 3, oyT + 98 + (bob + prevBob) / 2);
    }
    prevBob = bob; prevX = x;
  }
}
function drawFrontCars(car, b0) {
  if (newCarOn() && A.it['train/front_seed'] && A.it['train/front_passenger']) return drawFrontCarsG(car, b0);
  const oy0 = GEO.deckY - car.deckY, AR = D.ART, w = car.img.width, stretch = Math.sin(trainX * swayPace() * 0.011) * 2 * Math.min(1, trainV * 1.4);
  const camX = camSweepOff();
  let prevBob = b0, prevX = AR.tailcarX;
  for (let i = 1; i <= FRONT.n; i++) {
    const bob = carBob(i, 0.05 * i), x = Math.round(frontCarX(i) - (i === 1 ? stretch : stretch * 1.4));
    const visible = x + w + 30 > -camX && x < W - camX + 10;
    if (visible) {
      ctx.save(); ctx.translate(0, bob);
      ctx.drawImage(car.img, x, Math.round(oy0));
      drawCarWheels(x, oy0, [0, 0]);
      ctx.restore();
      const hookY = Math.round(oy0) + 99, rx = x + w - 5;   // rear end of this car is at x + w - 5 (picture margin)
      drawCoupler(rx, hookY + bob, prevX + 6, hookY + prevBob);
    }
    prevBob = bob; prevX = x;
  }
}
const SWEEP = { delay: 0.15, sec: 1.8, off: 560 };
function sweepActive() { return scene === 'battle' && battle && !battle.result && battle.trip && battle.trip.t < SWEEP.delay + SWEEP.sec && !battle.trip.arrived; }
function finPan() {
  return plantSceneOn() ? plantView.pan : 0;
}
function camSweepOff() {
  if (!sweepActive()) return -bossPan() - finPan();
  const u = clamp((battle.trip.t - SWEEP.delay) / SWEEP.sec, 0, 1), e = u * u * (3 - 2 * u);
  return Math.round(SWEEP.off * (1 - e)) - bossPan();
}
function drawTrain(b) {
  const gy = GEO.deckY, L = GEO.carL, R = GEO.carR, wr = RUN_LOOK.wheelR, wy = RAIL_Y - wr, wa = wheelAngle();
  const b0 = carBob(0), b2 = carBob(2);
  const car = artOf(D.ART.tailcar);
  const cp = car ? D.ART.cargoCar : null;
  const Lc = car ? D.ART.tailcarX + 2 : L;   // with the picture the front coupler is the car's front end
  if (car) drawFrontCars(car, b0);
  if (!car) {
  ctx.save(); ctx.translate(0, b2);
  const sx1 = Lc - 26;
  rect(-320, gy - 62, sx1 + 320, 92, cp ? cp.body : '#363b44');
  rect(-320, gy - 62, sx1 + 320, 7, cp ? cp.top : '#59606b');
  ctx.strokeStyle = cp ? cp.line : '#2b3037'; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = sx1 - 22; x > -320; x -= 44) { ctx.moveTo(x, gy - 55); ctx.lineTo(x, gy + 22); }
  ctx.stroke();
  rect(sx1 - 60, gy - 40, 26, 18, cp ? cp.door : '#1a1d22');
  rect(sx1 - 6, gy - 62, 6, 92, cp ? cp.post : '#2b3037');
  for (const wx of [sx1 - 40, sx1 - 76]) drawWheel(wx, wy - b2, wr, wa);
  ctx.restore();
  const gap = 26 + Math.sin(trainX * swayPace() * 0.011) * 3.5 * Math.min(1, trainV * 1.4);
  rect(Lc - gap, gy + 8 + (b2 + b0) / 2, gap, 5, '#1c1f24');
  rect(Lc - gap, gy + 8 + (b2 + b0) / 2 - 3, 4, 11, '#59616d');
  }
  if (car) {
    ctx.save(); ctx.translate(0, b0);
    drawCarArt(car, b, b0);
    ctx.restore();   // v0.7.3: the gear pictures are drawn by drawWorld, after the car and before the people (car -> gear -> companions -> hero)
    return;
  }
  ctx.save(); ctx.translate(0, b0);
  rect(L, gy, R - L, 14, '#555b66');                                  // deck plate
  rect(L, gy, R - L, 3, '#8b93a0');
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = L + 40; x < R; x += 40) { ctx.moveTo(x, gy + 3); ctx.lineTo(x, gy + 14); }
  ctx.stroke();
  rect(L + 4, gy + 14, R - L - 8, 16, '#2e333b');                      // frame under the deck
  rect(L + 4, gy + 28, R - L - 8, 3, '#1d2025');
  rect(L, gy, 5, 31, '#3c424b'); rect(R - 5, gy, 5, 31, '#3c424b');    // end plates (the rear one is what the enemies hold on to)
  const ratio = b ? clamp(b.wall.hp / b.wall.max, 0, 1) : 1;
  const cracks = Math.floor((1 - ratio) * 8);
  ctx.strokeStyle = '#15171b'; ctx.lineWidth = 2;
  for (let i = 0; i < cracks; i++) {
    const cx = R - 30 - (i * 47) % (R - L - 60);
    ctx.beginPath(); ctx.moveTo(cx, gy + 14); ctx.lineTo(cx + 7, gy + 21); ctx.lineTo(cx + 2, gy + 26); ctx.lineTo(cx + 9, gy + 31); ctx.stroke();
  }
  if (fx.wallFlash > 0) rect(L, gy, R - L, 31, 'rgba(255,80,60,' + (fx.wallFlash * 2.5 * flashMul()).toFixed(3) + ')');
  for (const cx of [L + 70, R - 70]) { drawWheel(cx - 18, wy - b0, wr, wa); drawWheel(cx + 18, wy - b0, wr, wa); }
  ctx.strokeStyle = 'rgba(120,128,140,0.6)'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(R + 2, gy + 14); ctx.lineTo(R + 2, F.groundY - 4); ctx.moveTo(R + 12, gy + 14); ctx.lineTo(R + 12, F.groundY - 4);
  for (let y = gy + 28; y < F.groundY - 6; y += 16) { ctx.moveTo(R + 2, y); ctx.lineTo(R + 12, y); }
  ctx.stroke();
  ctx.globalAlpha = 0.8; ctx.fillStyle = '#6b7380';
  ctx.fillRect(L + 6, gy - 14, R - L - 12, 2);
  for (let x = L + 8; x <= R - 8; x += 52) ctx.fillRect(x - 1, gy - 14, 3, 14);
  ctx.globalAlpha = 1;
  if (b && b.equip) {
    for (let i = 0; i < b.equip.length; i++) {
      const q = b.equip[i];
      if (!q || !q.id) continue;
      const s = machineSpot(q.id, i);
      const col = EQ_COLOR[q.id] || '#fff2a8';
      const onEdge = s.y >= gy - 6;
      const by = onEdge ? gy - 16 : s.y - 8;
      if (!onEdge) rect(s.x - 3, by + 16, 6, gy - (by + 16), '#3a4049');
      rect(s.x - 13, by, 26, 16, MACH_COLOR);
      rect(s.x - 13, by, 26, 3, '#8b93a0');
      rect(s.x - 10, by + 6, 20, 7, q.flash > 0 ? col : '#2a2e35');
      if (q.flash > 0) { ctx.globalAlpha = 0.35; rect(s.x - 18, by - 5, 36, 26, col); ctx.globalAlpha = 1; }
      if (q.id === 'turret') {
        ctx.save(); ctx.translate(s.x + 4, s.y - 2); ctx.rotate(fx.aim);
        rect(0, -3, 22, 6, '#2a2e35'); rect(18, -4, 5, 8, '#1d2127');
        ctx.restore();
      }
      const card = C.cardById(q.id);
      if (card && card.name) text(card.name.charAt(0), s.x, by + 12, 10, '#e8ecf2', 'center', true, true);
    }
  }
  ctx.restore();
}

function drawPerson(x, feetY, height, body, head, flash, walkPhase, stun) {
  const wob = stun ? Math.sin(performance.now() / 40) * 3 : 0;
  const legH = height * 0.32, torsoH = height * 0.45, headR = height * 0.12;
  const lx = Math.sin(walkPhase) * 4;
  ctx.fillStyle = flash ? '#fff' : '#2c2f36';
  ctx.fillRect(x - 6 + lx, feetY - legH, 5, legH);
  ctx.fillRect(x + 1 - lx, feetY - legH, 5, legH);
  ctx.fillStyle = flash ? '#fff' : body;
  ctx.fillRect(x - 9 + wob, feetY - legH - torsoH, 18, torsoH);
  ctx.fillStyle = flash ? '#fff' : head;
  ctx.beginPath(); ctx.arc(x + wob, feetY - legH - torsoH - headR, headR, 0, Math.PI * 2); ctx.fill();
}

function drawGun(x, y, a, len, w, color, recoil) {
  const bx = x - Math.cos(a) * recoil, by = y - Math.sin(a) * recoil;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(bx - Math.cos(a) * 6, by - Math.sin(a) * 6); ctx.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len); ctx.stroke();
}

const GUN_LOOK = { pistol: [16, 5, '#22262c'], shotgun: [26, 7, '#4a3524'], rifle: [32, 5, '#1c2a22'], harpoon: [30, 6, '#3a3f46'], lmg: [34, 7, '#2b3038'], sniper: [36, 5, '#3a2a36'], launcher: [28, 9, '#2b2e3a'] };
let heroAnimT = 0;   // seconds spent walking (picks the walk frame; the idle frame when standing)
const POSE_HOLD = 0.22;
function heroPicId() { return heroForce || (run && run.heroId) || D.HERO_DEFAULT; }
function heroSmall(gun) { const p = drivenSet(heroPicId(), gun); return p && hasGun(p, gun) ? p : null; }
function walkerId() {   // who walks about the hub: the person driving this run; at the vault station the pick of the departure prep, else the last run's person
  if (heroForce) return heroForce;
  if (scene !== 'eve' && run && run.heroId) return run.heroId;
  const id = startOpts ? startOpts.hero : village.lastHero;
  return C.heroPickable(village, id) ? id : D.HERO_DEFAULT;
}
function hubSmall() { const id = walkerId(), p = person(id === 'puncta' ? 'puncta_hero' : id); return p && hasGun(p, 'pistol') ? p : null; }   // puncta's companion set has the rifle only and cannot walk
function compBase(type) { const c0 = COMP_SMALL[type], c = c0 && compPic ? { who: compPic, gun: COMP_PIC[compPic] } : c0, p = c ? person(c.who) : null; return p && hasGun(p, c.gun) ? { p: p, who: c.who, gun: c.gun } : null; }
function compSmall(type) { const c = compBase(type); return c ? { p: c.p, gun: gunArt(c.p, c.who, c.gun), base: c.gun } : null; }   // gun = the picture drawn, base = the gun's look
function smallRulePoints() {   // the shoulder and barrel points of the looks' art: bullets leave from there. A gun's own picture never moves them
  const g = { hero: {}, comp: {} };
  for (const gun of Object.keys(D.GUNS)) { const p = heroSmall(gun); if (p) g.hero[gun] = geo(p, gun); }
  for (const type of Object.keys(COMP_SMALL)) { const c = compBase(type); if (c) g.comp[type] = geo(c.p, c.gun); }
  D.SMALL_GEO = g;
}
function heroSmallPose(b) {   // the figure this moment: walking forward or back, braced while reloading, firing, else standing with the gun on the aim (older art: brace / stand)
  const h = b.hero, p = heroSmall(KIT.lookOf(h.gun)), face = h.face === -1 ? -1 : 1, move = h.stunT > 0 ? 0 : (fx.smMove || 0);
  if (Math.abs(move) > 0.01) {
    const pose = move * face > 0 ? 'walk_fwd' : 'walk_back';
    return { pose: pose, frame: walkFrame(p, pose, heroWalk) };
  }
  if (h.reloadT > 0) return { pose: 'brace', frame: 0 };
  return poseFor(p, b.time - (fx.heroShotAt || -9) < POSE_HOLD ? 'fire' : 'breathe', b.time);
}
function bodyGlide(p, key, q, now, dist) {   // the body moves smoothly from frame to frame and pose to pose (looks only)
  const st = personState(key);
  return glide(p, st.body || (st.body = {}), q.pose, q.frame, now, dist);
}
function smallGaze(p, key, now, shooting, reloading) {   // up -> half -> aim while shooting; after a reload it comes back through half
  const G = fx.smG || (fx.smG = {});
  const st = G[key] || (G[key] = {});
  if (st.wasReload && !reloading) { st.v = 1; st.t = now; st.afterT = now; }
  st.wasReload = reloading;
  return gazeStep(p, st, now, shooting || reloading || now - (st.afterT == null ? -9 : st.afterT) < 0.15);
}
const REST_DEG = 60;   // arrived: the muzzle points down
const WIND_SWAY = [0, 4, 6, 4];   // hair and strap flutter while standing on the running car (blown toward the right of the screen)
const GALE_SWAY = [6, -4, 6, 0];   // v0.9b (check 40): in the canyon crosswind the same flaps whip over their whole range, faster
function windSway(face, now) {
  const gale = !!(battle && battle.weather && battle.weather.type === 'wind');
  return bgOn() ? face * (gale ? GALE_SWAY : WIND_SWAY)[Math.floor(now * (gale ? 12 : 7)) % 4] : 0;
}
const PPL = () => globalThis.I4PEOPLE;   // src/fx-people.js: breath, wind, lowered gun
function darkPlace() {   // where people sink into the backdrop: a night stop, a tunnel, the dark weather
  return scene === 'night' ? !!(run && run.night) : !!(battle && ((ZONE_LOOK[zoneKey()] || {}).tunnel || (battle.weather && battle.weather.type === 'dark')));
}
function personState(key) { const S = fx.ppl || (fx.ppl = {}); return S[key] || (S[key] = {}); }
function enemiesInSight(b) { return b.enemies.some(function (e) { return !e.dead && e.x < W + 40; }); }
function downedFor() { const st = fx.ppl && fx.ppl.down; return st && st.b === battle ? (performance.now() - st.t0) / 1000 : -1; }   // seconds since the wall fell, -1 = it stands
function hitPose(o, b) {   // a hit on the car: shoulders and head give for a moment
  const k = PPL().flinch(b.time - personState('hit').at);
  if (k) o.tilt -= 4 * k;
}
function downPose(o, t) {   // the wall is down: onto the knees, head and gun down
  const d = PPL().down(t);
  o.sink = d.sink; o.tilt = d.tilt; o.deg += (d.deg - o.deg) * d.k; o.gaze = 'hurt';
  o.recoil = 0; o.reload = null; o.dropT = null; o.lift = 0;
}
function leanShift(p, gun, deg, frac) {   // the lean moves the shoulder: how far the muzzle flash goes with it (screen units, facing right)
  return PPL().shoulderShift(p.data.angles['0'].shoulder[1], PPL().tilt(deg, null, PPL().punch(gun.split(':')[0], frac)));
}
let calmOf = null, calmT0 = 0;   // the arrival whose people have put their guns away, and when they began to
function calmStand(who, x, fy, face, seed, armed) {   // arrived at Green Valley (planting and the result): everybody on the tail car stands easy with empty hands, in their own station picture; armed() = the picture with the gun, which fades out first
  const S = hdValley() && HUBA.on ? HUBA.ppl[who] : null;
  if (!S) return false;
  const now = performance.now() / 1000;
  if (calmOf !== finalResult) { calmOf = finalResult; calmT0 = -9; }
  const k = clamp((now - calmT0) / 0.45, 0, 1), px = snapPx(x), y = snapPx(fy);
  if (k < 1) { ctx.save(); ctx.globalAlpha *= 1 - k * k; armed(); ctx.restore(); }
  else PPL().shadow(ctx, px, y);
  ctx.save(); ctx.globalAlpha *= k;
  const still = function (g) { inkRound(g, px, y, function (h) { drawStation(S, px, y, face, (now * 0.55 + seed) % (Math.max(1, S.calm) / 1000), h); }); };
  if (k === 1) PPL().edge(ctx, still, px, y, false, false);
  still(ctx);
  ctx.restore();
  return true;
}
const drawnTip = new Map();   // who ('hero', a companion, a turret) -> the barrel tip where it was last painted
function noteTip(who, p, o, lean) {
  const m = muzzleAt(p, o);
  if (lean) m.x += lean / D.HIT5.leanH * (m.y - o.y);   // the shove lean drawn round the person
  drawnTip.set(who, { x: m.x, y: m.y, a: (o.face < 0 ? 180 - m.deg : m.deg) * DEG });
}
function drawHeroSmall(b, p, armed) {
  if (!armed && calmStand(walkerId(), b.hero.x, B.heroFeetY() + D.HERO.art.footDropCombat, b.hero.face === -1 ? -1 : 1, 0, function () { drawHeroSmall(b, p, true); })) return;
  const h = b.hero, now = b.time, a = B.heroArm(b), face = a.face;
  const look = KIT.lookOf(h.gun), held = heldKey(b, look);
  const empty = held + '_empty';   // 빈 총 그림이 묶음에 있는 총이면 쏜 뒤·장전 중에 그것을 든다
  const gun = look === 'harpoon' && (h.cd > 0 || h.reloadT > 0) && p.data.guns[empty] ? empty : held;
  const reloading = !b.trip.arrived && h.reloadT > 0 && h.reloadTotal > 0 && !!(p.reload && p.reload.guns[gun]);
  const q = b.trip.arrived ? { pose: 'stand', frame: 0 } : heroSmallPose(b);
  const gaze = smallGaze(p, 'hero', now, now - (fx.heroShotAt || -9) < POSE_HOLD || q.pose === 'breathe', reloading);   // breathing = the eyes stay on the sights
  const big = KIT.lookOf(h.gun) === 'rifle' || KIT.lookOf(h.gun) === 'shotgun' || KIT.lookOf(h.gun) === 'sniper' ? D.ART.recoil.big : 1;
  const rest = b.trip.arrived, restPose = rest ? p.data.poses.rest : null;   // arrived: gun lowered, breathing
  const o = { x: snapPx(h.x), y: snapPx(B.heroFeetY() + D.HERO.art.footDropCombat), face: face, gun: gun, deg: restPose ? restPose.deg : rest ? REST_DEG : a.pic / DEG,
              pose: restPose ? 'rest' : q.pose, frame: restPose ? Math.floor(performance.now() / restPose.ms) : q.frame,
              gaze: fx.heroFlash > 0 ? 'hurt' : restPose ? restPose.gaze : gaze, sway: q.pose.indexOf('walk') === 0 ? null : windSway(face, now),
              recoil: clamp(h.recoil / FEEL.recoilKick, 0, 1) * D.ART.recoil.px * big,
              reload: reloading ? reloadFrame(p, h.reloadTotal - h.reloadT, h.reloadTotal, gun) : null,
              dropT: reloading ? h.reloadTotal - h.reloadT : null, left: reloading ? h.reloadT : null };
  if (!rest) {   // alive while nothing happens: moving the mouse counts as doing something (the eyes follow the aim)
    const st = personState('hero'), moved = Math.abs(mouse.x - st.mx) + Math.abs(mouse.y - st.my) > 2;
    st.mx = mouse.x; st.my = mouse.y;
    const k = PPL().lowered(st, now, moved || reloading || q.pose !== 'breathe' || enemiesInSight(b));
    o.deg = PPL().aimDeg(o.deg, k);
    if (k > 0.5 && o.gaze !== 'hurt') o.gaze = 'up';
    if (q.pose === 'breathe') o.lift = PPL().breath(p, q.frame);
    if (bgOn()) o.flut = PPL().flutter(now, !!(b.weather && b.weather.type === 'wind'), 0);
    o.tilt = PPL().tilt(o.deg, reloading ? o.dropT / h.reloadTotal : null, PPL().punch(gun.split(':')[0], clamp(h.recoil / FEEL.recoilKick, 0, 1)));
    hitPose(o, b);
    if (h.stunT > 0) {   // knocked silly (cannot shoot): thrown back, the gun sags and comes back as it wears off (no blinking)
      const k = PPL().reel(h.stunT);
      o.gaze = 'hurt'; o.tilt = -8 * k; o.deg += (PPL().LOW_DEG - o.deg) * 0.7 * k;
    }
    const gone = downedFor();
    if (gone >= 0) downPose(o, gone);
  }
  const lean = (fx.heroPush > 0 ? face * D.HIT5.lean : 0) - (fx.brace > 0 ? D.HIT5.brace : 0);
  const body = bodyGlide(p, 'hero', o, now, heroWalk);
  o.upper = body.upper; o.hip = body.hip; o.lean = body.lean;
  noteTip('hero', p, o, lean);
  const vs = muzzleShift(p, gun, a.pic / DEG);   // looks only: kit effects that sit on the barrel move with this gun's own tip
  if (!b.view) b.view = { x: 0, y: 0 };
  b.view.x = face < 0 ? -vs.x : vs.x; b.view.y = vs.y;
  PPL().shadow(ctx, o.x, o.y);
  if (lean) { ctx.save(); ctx.translate(o.x, o.y); ctx.transform(1, 0, lean / D.HIT5.leanH, 1, 0, 0); ctx.translate(-o.x, -o.y); }
  PPL().edge(ctx, function (g) { drawSmall(g, p, o); }, o.x, o.y, darkPlace(), b.comps.length > 0);
  drawSmall(ctx, p, o);
  if (fx.heroFlash > 0) { o.hurt = true; PPL().wash(ctx, function (g) { drawSmall(g, p, o); }, o.x, o.y, D.HIT5.tintA * flashMul()); }
  if (lean) ctx.restore();
  ctx.globalAlpha = 1;
}
function compSmallPose(c, p) {   // a companion stands where it was put: reloading, firing (it has a target) or breathing (older art: brace / stand)
  if (battle.trip.arrived) return { pose: 'stand', frame: 0 };
  if (c.reloadT > 0) return { pose: 'brace', frame: 0 };
  return poseFor(p, c.targetId ? 'fire' : 'breathe', battle.time + PPL().beat(1 + battle.comps.filter(function (q) { return q.x < c.x; }).length));   // no two breathe in step
}
function drawCompSmall(c, sm, fy, armed) {
  if (!armed && calmStand(compPic || COMP_SMALL[c.type].who, c.x, fy, 1, 2.3 + c.x % 7, function () { drawCompSmall(c, sm, fy, true); })) return;
  const now = battle.time, p = sm.p;
  const reloading = !battle.trip.arrived && c.reloadT > 0 && c.reloadTotal > 0 && !!(p.reload && p.reload.guns[sm.gun]);
  const q = compSmallPose(c, p);
  const gaze = smallGaze(p, c.type, now, !!c.targetId || q.pose === 'breathe', reloading);
  const rest = battle.trip.arrived, restPose = rest ? p.data.poses.rest : null;
  const o = { x: snapPx(c.x), y: snapPx(fy), gun: sm.gun, deg: restPose ? restPose.deg : rest ? REST_DEG : c.targetId ? B.compArmAngle(c) / DEG : 0, pose: restPose ? 'rest' : q.pose, gaze: restPose ? restPose.gaze : gaze,
              frame: restPose ? Math.floor(performance.now() / restPose.ms + c.x * 0.01) : q.frame,
              sway: windSway(1, now + c.x * 0.013), recoil: clamp(c.recoil / 4, 0, 1) * D.ART.recoil.px * (c.type === 'sniper' ? D.ART.recoil.big : 1),
              reload: reloading ? reloadFrame(p, c.reloadTotal - c.reloadT, c.reloadTotal, sm.gun) : null,
              dropT: reloading ? c.reloadTotal - c.reloadT : null, left: reloading ? c.reloadT : null };
  let walked = null;   // the distance behind a walking frame
  if (!rest) {
    const st = personState(c.type), seed = (c.x % 97) / 10;
    const k = PPL().lowered(st, now, !!c.targetId || reloading || enemiesInSight(battle));
    o.deg = PPL().aimDeg(o.deg, k, PPL().lowFor(c.type));
    if (k > 0.5) o.gaze = 'up';
    if (q.pose === 'breathe') o.lift = PPL().breath(p, q.frame);
    if (bgOn()) o.flut = PPL().flutter(now, !!(battle.weather && battle.weather.type === 'wind'), seed);
    o.tilt = PPL().tilt(o.deg, reloading ? o.dropT / c.reloadTotal : null, PPL().punch(sm.base, clamp(c.recoil / 4, 0, 1)));
    if (fx.heroFlash > 0) { o.tilt -= 3; o.gaze = 'hurt'; } else hitPose(o, battle);
    const gone = downedFor();
    if (gone >= 0) {   // they stop shooting and come over, guns down
      const walks = function (q) { const s = compSmall(q.type); return !!(s && s.p.data.poses.walk_fwd); };   // puncta's rifle set has no walking frames: she stays put instead of sliding
      const ahead = battle.comps.filter(function (q) { return q.x > c.x; });
      const stop = walks(c) ? Math.min.apply(null, [Infinity].concat(ahead.filter(function (q) { return !walks(q); }).map(function (q) { return q.x - 62; }))) : c.x;
      const a = PPL().approach(c.x, battle.hero.x, ahead.length, gone, stop);
      o.x = snapPx(a.x); o.deg = -35; o.recoil = 0; o.reload = null; o.dropT = null; o.tilt = 3; o.lift = 0; o.gaze = 'up';   // muzzle up: never at the fallen one
      walked = a.walking ? a.dist : null;
      o.pose = a.walking ? 'walk_fwd' : 'stand'; o.frame = a.walking ? walkFrame(p, 'walk_fwd', a.dist) : 0; o.sway = a.walking ? null : o.sway;
    }
  }
  const body = bodyGlide(p, c.type, o, now, walked);
  o.upper = body.upper; o.hip = body.hip; o.lean = body.lean;
  noteTip(c, p, o, 0);
  PPL().shadow(ctx, o.x, o.y);
  PPL().edge(ctx, function (g) { drawSmall(g, p, o); }, o.x, o.y, darkPlace(), battle.comps.some(function (q) { return q.x < c.x; }));
  drawSmall(ctx, p, o);
}
function heroBody(b, walk) {
  const pose = artOf('pose/hordea_pose');
  if (!pose || input.moveX !== 0 || !b) { const f = heroFrame(walk); return { it: walk, f: f, sx: walk.meta.shoulder[f][0], sy: walk.meta.shoulder[f][1], pose: false }; }
  const h = b.hero, now = b.time, n = pose.acts.reload[1];
  let f;
  if (h.reloadT > 0 && h.reloadTotal > 0) f = C.poseFrame(pose.acts, 'reload', h.reloadTotal - h.reloadT, n / h.reloadTotal, false);   // the 4 reload frames stretched over the real reload time
  else if (now - (fx.heroShotAt || -9) < POSE_HOLD) f = C.poseFrame(pose.acts, 'recoil', now - (fx.heroShotStart || 0), 12, false);   // the last recoil frame holds while shots keep coming
  else f = pose.acts.idle[0] + [0, 1, 2, 1][Math.floor(now * 2.5) % 4] % pose.acts.idle[1];
  return { it: pose, f: f, sx: pose.shoulder[f][0], sy: pose.shoulder[f][1], pose: true };
}
function heroReloadPose(b, bd) { return !!(bd.pose && b.hero.reloadT > 0 && b.hero.reloadTotal > 0); }
function heroFrame(walk) {
  if (!walk) return 0;
  return input.moveX !== 0 ? frameOf(walk, heroAnimT, walk.meta.fps) : D.ART.standFrame;
}
function breathOff() {
  if (input.moveX !== 0 || !battle || artOf('pose/hordea_pose')) return 0;   // v0.7.6: the pose sheet breathes by itself
  return Math.round(Math.sin(battle.time * Math.PI * 2 / D.ART.breath.period) * D.ART.breath.amp);
}
function heroArtDy(walk) {   // the body picture's shoulder bobs: tell the rules so the muzzle follows (looks only; 0 when idle)
  if (!walk) return 0;
  const bd = heroBody(battle, walk);
  return D.HERO.art.shoulderUp - (bd.it.ay - bd.sy) + breathOff();
}
function heroArtDx(walk) { if (!walk) return 0; const bd = heroBody(battle, walk); return bd.pose ? bd.sx - walk.ax : 0; }   // the pose frames' shoulder sits a few px left of the walk strip's
function drawArmArt(arm, sx, sy, ang, rec, big, cutX) {
  const AR = D.ART.recoil;
  const bx = -Math.cos(ang) * AR.px * (big || 1) * rec, by = -Math.sin(ang) * AR.px * (big || 1) * rec;
  drawArm(ctx, arm, sx + bx, sy + by, ang - AR.deg * DEG * (big || 1) * rec, cutX);
}
let harpWas = false, harpSlideAt = -9;
function drawHeroArt(b, walk) {
  const h = b.hero, AR = D.ART;
  const arm = artOf(AR.armOf[KIT.lookOf(h.gun)]);
  const bd = heroBody(b, walk), f = bd.f, body = bd.it;
  const fy = B.heroFeetY() + D.HERO.art.footDropCombat;
  if (h.stunT > 0 && Math.floor(performance.now() / 70) % 2) ctx.globalAlpha = 0.55;
  const hf = B.heroFace(b);
  if (hf < 0) { ctx.save(); ctx.translate(Math.round(h.x), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(h.x), 0); }   // turned around: everything below is drawn mirrored about the body
  const bo = breathOff();
  const pushed = fx.heroPush > 0;
  if (pushed) { ctx.save(); ctx.translate(-hf * D.HIT5.lean, 0); }   // 5-6: shoved away from the hit
  const brace = fx.brace > 0 ? hf * D.HIT5.brace : 0;   // check 35: braced into a deck shove (same lean as the small sprites)
  if (brace) { ctx.save(); ctx.translate(h.x, fy); ctx.transform(1, 0, -brace / D.HIT5.leanH, 1, 0, 0); ctx.translate(-h.x, -fy); }
  if (bo) { ctx.save(); ctx.translate(0, bo); }   // the arm already follows through artDy; only the body picture moves here
  if (bgOn()) {   // v0.7.3 hair wind: the top rows of the hero lean with the train speed (the first opaque row of this frame = the hair tip)
    const sx = f * body.cw;
    BG.drawWindy(body.img, sx, 0, body.cw, body.ch, Math.round(h.x) - body.ax, Math.round(fy) - body.ay, 1.7, BG.topRow(body.img, sx, 0, body.cw, body.ch));
  } else drawSheet(ctx, body, f, h.x, fy, null);
  if (fx.heroFlash > 0 && body.white) { ctx.save(); ctx.globalAlpha *= flashMul(); drawSheet(ctx, body, f, h.x, fy, { flash: true }); ctx.restore(); }
  if (bo) ctx.restore();
  if (arm && !heroReloadPose(b, bd)) {   // v0.7.6.1: while the reload frames show (the whole reload), the aimed weapon arm is not drawn on top of them
    const a = B.heroArm(b);
    const rec = clamp(h.recoil / FEEL.recoilKick, 0, 1);
    const hide = KIT.lookOf(h.gun) === 'harpoon' && (h.cd > 0 || h.reloadT > 0) && arm.headX != null;   // the harpoon head is out until the next one is loaded
    const now = b.time;
    if (harpWas && !hide) harpSlideAt = now;
    harpWas = hide;
    const asx = h.x + hf * (a.sx - h.x);
    const sl = KIT.lookOf(h.gun) === 'harpoon' && arm.headX != null && !hide ? 1 - (now - harpSlideAt) / AR.harpSlide.t : 0;
    const sliding = sl > 0 && sl <= 1;
    drawArmArt(arm, asx, a.sy, a.pic, rec, KIT.lookOf(h.gun) === 'rifle' || KIT.lookOf(h.gun) === 'shotgun' || KIT.lookOf(h.gun) === 'sniper' ? AR.recoil.big : 1, hide || sliding ? arm.headX : null);
    if (sliding) {   // the loaded harpoon (the part right of headX) sits back by up to harpSlide.px and slides forward into place
      ctx.save(); ctx.translate(Math.round(asx), Math.round(a.sy)); ctx.rotate(a.pic);
      ctx.drawImage(arm.img, arm.headX, 0, arm.w - arm.headX, arm.h, arm.headX - arm.px - AR.harpSlide.px * sl, -arm.py, arm.w - arm.headX, arm.h);
      ctx.restore();
    }
  }
  if (arm && heroReloadPose(b, bd)) {   // v0.7.7 (7-1): the reload frames show no gun, so the current weapon picture is held low (about 50 degrees) in front of the body, and the new magazine piece goes from the waist to the gun at ~60% of the reload
    const a = B.heroArm(b), asx = h.x + hf * (a.sx - h.x), RP = D.ART.v777;
    const p = 1 - h.reloadT / h.reloadTotal, ang = RP.holdDeg * DEG;
    drawArmArt(arm, asx, a.sy, ang, 0, 1, null);
    const q = clamp((p - RP.magFrom) / (RP.magTo - RP.magFrom), 0, 1);
    if (q > 0 && q < 1) {
      const wx = asx - 4, wy = a.sy + RP.waistDy, gx = asx + Math.cos(ang) * arm.w * RP.gunAt, gy = a.sy + Math.sin(ang) * arm.w * RP.gunAt;
      ctx.fillStyle = RP.magColor; ctx.fillRect(Math.round(wx + (gx - wx) * q) - 1, Math.round(wy + (gy - wy) * q) - 3, 3, 6);
    }
  }
  if (brace) ctx.restore();
  if (pushed) ctx.restore();
  if (hf < 0) ctx.restore();
  ctx.globalAlpha = 1;
}
function drawHero(b) {
  const h = b.hero;
  const feet = B.heroFeetY();
  const hw = artOf('hordea/hordea_walk'), sp = heroSmall(KIT.lookOf(h.gun));
  if (sp || (hw && artOf(D.ART.armOf[KIT.lookOf(h.gun)]))) {
    const dazed = (h.stunT > 0 || fx.stunText > 0) && downedFor() < 0, headY = feet + D.HERO.art.footDropCombat - 115, headX = h.x - (h.face === -1 ? -1 : 1) * 4;
    if (dazed) drawStars(ctx, headX, headY, b.time, false, 24, 8);
    if (sp) drawHeroSmall(b, sp); else drawHeroArt(b, hw);
    if (dazed) drawStars(ctx, headX, headY, b.time, true, 24, 8);
    const top = feet + D.HERO.art.footDropCombat - (sp ? SMALL_TOP : hw ? hw.ay - 20 : SMALL_TOP);
    if (downedFor() >= 0) return;
    if (h.reloadT > 0 && h.reloadTotal > 0) bar(h.x - 20, top - 12, 40, 6, 1 - h.reloadT / h.reloadTotal, '#ffd36b');
    if (h.stunT > 0 || fx.stunText > 0) text(T('hud.stun'), h.x, top - 18, 24, '#ff9c8f', 'center', true);
    return;
  }
  drawPerson(h.x, feet, 46, '#5fae9f', '#e7c9a3', false, heroWalk / 9, h.stunT > 0);
  const m = B.muzzleOfHero(b);
  const a = Math.atan2(h.aimY - m.y, h.aimX - m.x);
  const look = GUN_LOOK[KIT.lookOf(h.gun)] || GUN_LOOK.pistol;
  drawGun(h.x, feet - D.HERO.muzzleY, a, look[0], look[1], look[2], h.recoil);
  if (h.reloadT > 0 && h.reloadTotal > 0) bar(h.x - 20, feet - 66, 40, 6, 1 - h.reloadT / h.reloadTotal, '#ffd36b');
  if (h.stunT > 0 || fx.stunText > 0) text(T('hud.stun'), h.x, feet - 72, 24, '#ff9c8f', 'center', true);
}

const COMP_LOOK = { sniper: ['#c9c26a', 34, 4, '#2a2a20'], gunner: ['#df8f5c', 26, 7, '#2c2420'], hordea: ['#e9c96a', 30, 5, '#2a2620'],
  natans: ['#7fd0d6', 30, 6, '#3a3f46'], aparine: ['#c9a4e0', 24, 8, '#332c38'] };
function lvDots(x, y, lv) {
  const n = clamp(lv | 0, 1, 5), gap = 8, w = n * gap + 6, x0 = Math.round(x - w / 2), y0 = Math.round(y - 6);
  rect(x0, y0, w, 13, '#e0b95a');
  rect(x0 + 1, y0 + 1, w - 2, 11, '#1c160c');
  ctx.fillStyle = '#ffd36b';
  for (let i = 0; i < n; i++) {
    const cx = x0 + 3 + i * gap + gap / 2;
    ctx.beginPath(); ctx.moveTo(cx, y0 + 3); ctx.lineTo(cx + 3.5, y0 + 10); ctx.lineTo(cx - 3.5, y0 + 10); ctx.closePath(); ctx.fill();
  }
}
function compDrawnShoulder(c, pf, fy, cpose) { return pf >= 0 ? { x: c.x + cpose.shoulder[pf][0] - cpose.ax, y: fy - (cpose.ay - cpose.shoulder[pf][1]) } : B.compShoulder(c); }
function compVisibleMuzzle(c) {
  const cs = compSmall(c.type);
  if (cs) {
    const q = compSmallPose(c, cs.p), m = kicked(B.muzzleOfComp(c), cs.p, cs.gun, c.targetId ? B.compArmAngle(c) / DEG : 0, clamp(c.recoil / 4, 0, 1) * D.ART.recoil.px * (c.type === 'sniper' ? D.ART.recoil.big : 1), 1);
    const lean = battle.trip.arrived ? 0 : leanShift(cs.p, cs.gun, c.targetId ? B.compArmAngle(c) / DEG : 0, clamp(c.recoil / 4, 0, 1));
    return { x: m.x + lean, y: m.y + bodyGlide(cs.p, c.type, q, battle.time, null).upper / 2 };   // the rule point is the standing muzzle: the flash sits on the barrel as this pose holds it
  }
  const cn = D.ART.compDir[c.type], carm = cn ? artOf(cn + '/arm') : null, cpose = artOf(D.ART.v76.compPose[c.type]);
  if (!carm || !artOf(cn + '/body')) return B.muzzleOfComp(c);   // no pictures (art off): the drawn gun is the rule muzzle itself
  const fy = B.compFeetY() + D.HERO.art.footDropCombat;
  const pf = cpose && c.targetId ? cpose.acts.fire[0] : -1;
  const sh = compDrawnShoulder(c, pf, fy, cpose), ang = c.targetId ? B.compArmAngle(c) : 0;
  return C.armTip(carm, sh.x, sh.y, ang, 1, c.type === 'sniper' ? D.ART.recoil.big : 1, D.ART.recoil);
}
function drawComps(b) {
  for (const c of b.comps) {
    const look = COMP_LOOK[c.type];
    const feet = B.compFeetY();   // back row: a little higher and smaller than the hero, drawn before them
    const cn = D.ART.compDir[c.type];
    const cbody = cn ? artOf(cn + '/body') : null, carm = cn ? artOf(cn + '/arm') : null;
    const cpose = artOf(D.ART.v76.compPose[c.type]);
    const sm = compSmall(c.type);
    if (sm || (cbody && carm)) {
      const fy = feet + D.HERO.art.footDropCombat;
      if (sm) drawCompSmall(c, sm, fy);
      else {
      const pf = cpose && c.targetId ? ((battle.time - ((fx.compShotAt || {})[c.type] || -9)) < 0.1 ? cpose.acts.recoil[0] : cpose.acts.fire[0]) : -1;
      if (pf >= 0) {
        if (bgOn()) BG.drawWindy(cpose.img, pf * cpose.cw, 0, cpose.cw, cpose.ch, Math.round(c.x) - cpose.ax, Math.round(fy) - cpose.ay, c.x * 0.013, BG.topRow(cpose.img, pf * cpose.cw, 0, cpose.cw, cpose.ch));
        else drawSheet(ctx, cpose, pf, c.x, fy, null);
      } else if (bgOn()) {   // v0.7.3 hair wind (a companion body is one whole picture)
        const cw2 = cbody.img.naturalWidth || cbody.img.width, ch2 = cbody.img.naturalHeight || cbody.img.height;
        BG.drawWindy(cbody.img, 0, 0, cw2, ch2, Math.round(c.x) - cbody.ax, Math.round(fy) - cbody.ay, c.x * 0.013, BG.topRow(cbody.img, 0, 0, cw2, ch2));
      } else ctx.drawImage(cbody.img, Math.round(c.x) - cbody.ax, Math.round(fy) - cbody.ay);
      const sh = compDrawnShoulder(c, pf, fy, cpose);
      const ang = c.targetId ? B.compArmAngle(c) : 0;
      drawArmArt(carm, sh.x, sh.y, ang, clamp(c.recoil / 4, 0, 1), c.type === 'sniper' ? D.ART.recoil.big : 1, null);
      }
      if (downedFor() >= 0 || b.trip.arrived) continue;   // 12-24 run check (11): no battle marks in the arrival scene
      const top = fy - (sm ? SMALL_TOP : cbody ? cbody.ay - 20 : SMALL_TOP);
      lvDots(c.x, top - 8, c.level);
      if (c.reloadT > 0 && c.reloadTotal > 0) bar(c.x - 16, top - 21, 32, 5, 1 - c.reloadT / c.reloadTotal, '#8fd0ff');
      const st2 = B.compStats(c);
      const rx2 = c.x + st2.range;
      if (rx2 < W) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(rx2 - 1, F.groundY + 4, 2, 10); }
      continue;
    }
    if (!hd.boards) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(c.x, feet + 1, 12, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    drawPerson(c.x, feet, 40, look[0], '#e0c19c', false, 0, false);
    const m = B.muzzleOfComp(c);
    drawGun(c.x, m.y, c.targetId ? B.compArmAngle(c) : 0, look[1], look[2], look[3], c.recoil);
    if (b.trip.arrived) continue;
    lvDots(c.x, feet - 56, c.level);
    if (c.reloadT > 0 && c.reloadTotal > 0) bar(c.x - 16, feet - 64, 32, 5, 1 - c.reloadT / c.reloadTotal, '#8fd0ff');
    const st = B.compStats(c);
    const rx = c.x + st.range;
    if (rx < W) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(rx - 1, F.groundY + 4, 2, 10); }
  }
}

function bossKind(o) { const known = (v) => v === 'shark' || v === 'storm' || v === 'digger' || v === 'raid'; return known(o.type) ? o.type : known(o.kind) ? o.kind : 'shark'; }
const behindPeople = (o) => bossKind(o) === 'storm' || bossKind(o) === 'digger' || bossKind(o) === 'raid';

function drawWarnRing(x, y, r, p, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 22);
  if (window.I4PIXELFX) {
    const P = window.I4PIXELFX;
    P.disc(ctx, x, y, r, r * 0.28, 'rgba(255,70,50,' + (0.10 + p * 0.22).toFixed(3) + ')');
    P.ring(ctx, x, y, r, r * 0.28, 'rgba(255,90,70,' + (0.55 + pulse * 0.4).toFixed(2) + ')', 2);
    if (p > 0.02) P.disc(ctx, x, y, Math.max(1, r * p), Math.max(1, r * 0.28 * p), 'rgba(255,120,90,' + (0.25 + p * 0.4).toFixed(2) + ')');
    return;
  }
  ctx.fillStyle = 'rgba(255,70,50,' + (0.10 + p * 0.22).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,90,70,' + (0.55 + pulse * 0.4).toFixed(2) + ')'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
  if (p > 0.02) {
    ctx.fillStyle = 'rgba(255,120,90,' + (0.25 + p * 0.4).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r * p), Math.max(1, r * 0.28 * p), 0, 0, Math.PI * 2); ctx.fill();
  }
}

const whiteCache = new Map();
function whiteOf(img) {
  let c = whiteCache.get(img); if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  whiteCache.set(img, c); return c;
}
function drawImgAt(img, flash, sx, sy, sw, sh, dx, dy, dw, dh) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, Math.round(dx), Math.round(dy), dw, dh);
  const fa = flash && battle ? FXF.bossWhite(battle.time) * flashMul() : 0;   // quality pass A: faint, short, at most once per 0.15 s
  if (fa > 0) { ctx.globalAlpha *= fa; ctx.drawImage(whiteOf(img), sx, sy, sw, sh, Math.round(dx), Math.round(dy), dw, dh); ctx.globalAlpha /= fa; }
}
const onBridge = () => !!(D.BG && D.BG.zones[zoneKey()] && D.BG.zones[zoneKey()].bridge);
const WORM_SOIL = {   // ramp: source lightness -> rgb
  plank: { ramp: [[24, 28, 18, 12], [52, 62, 42, 25], [84, 106, 74, 44], [103, 132, 94, 54], [145, 178, 138, 86], [255, 232, 204, 150]],
    heap: BOSSFX.planks, line: 'rgba(132,94,54,0.95)' },
  sand: { ramp: [[24, 44, 28, 20], [52, 88, 58, 36], [84, 138, 96, 56], [103, 166, 120, 72], [145, 206, 162, 102], [255, 246, 220, 166]],
    heap: BOSSFX.sand, line: 'rgba(140,100,60,0.95)' },
};
const wormSoil = () => (onBridge() ? 'plank' : zoneKey() === 'sand' ? 'sand' : null);   // null: the picture's own dark soil
const soilSheets = {};   // soil -> { src, canvas }: the worm sheet with its soil recoloured, built once
function warmWorm() {
  if (!battle || !run || D.BOSS_DAYS[run.day] !== 'shark') return;
  const W0 = BG.slots().bosses.worm; if (!W0 || !W0.img) return;
  const soil = wormSoil(), img = soil ? wormSoilImg(W0, soil) : W0.img, cell = W0.meta.cell;
  bossFx.rim(whiteOf(img)); bossFx.span(img, 0, cell[0], cell[1]);
}
function wormSoilImg(W0, soil) {
  const had = soilSheets[soil], ramp = WORM_SOIL[soil].ramp;
  if (had && had.src === W0.img) return had.canvas;
  const a = W0.meta.acts, [cw, ch] = W0.meta.cell, c = document.createElement('canvas');
  c.width = W0.img.width; c.height = W0.img.height;
  const x = c.getContext('2d'); x.drawImage(W0.img, 0, 0);
  const tint = (rx, ry, w, h) => {
    const im = x.getImageData(rx, ry, w, h), px = im.data;
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      let k = 1; while (k < ramp.length - 1 && l > ramp[k][0]) k++;
      const p = ramp[k - 1], q = ramp[k], u = clamp((l - p[0]) / (q[0] - p[0]), 0, 1);
      for (let j = 0; j < 3; j++) px[i + j] = p[j + 1] + (q[j + 1] - p[j + 1]) * u;
    }
    x.putImageData(im, rx, ry);
  };
  tint(a.ridge[0] * cw, 0, a.ridge[1] * cw, ch);                    // the travelling mound, whole
  tint(a.erupt[0] * cw, ch - 27, a.erupt[1] * cw, 27);              // the rubble round the body as it comes up or goes down
  if (W0.meta.flow) tint(W0.meta.flow.mound * cw, 0, 2 * cw, ch);   // the moving mound's rocks and loose pieces
  soilSheets[soil] = { src: W0.img, canvas: c };
  return c;
}
const wormGy = (o) => F.groundY - (o.lift || 0) + (onBridge() ? 16 : 0);
function wormFrame(b, o) {
  const W0 = BG.slots().bosses.worm; if (!W0) return null;
  const a = W0.meta.acts, d = D.BOSSES.shark, t = b.time, st = o.state;
  const up = bossFx.rear();   // first show: it rears up and stays while the name band comes in
  if (st === 'chase' && up > 0) return a.erupt[0] + Math.min(a.erupt[1] - 1, Math.floor(up * a.erupt[1]));
  if (st === 'chase' || st === 'warn') return a.ridge[0] + (W0.meta.flow ? 0 : Math.floor(t * 6) % a.ridge[1]);   // with "flow" the code moves the dirt
  if (st === 'erupt') return a.erupt[0] + Math.min(a.erupt[1] - 1, Math.floor((1 - Math.max(0, o.t) / d.eruptT) * a.erupt[1]));
  const rate = (k) => (W0.meta.actFps && W0.meta.actFps[k]) || W0.meta.fps;
  if (st === 'ram') return a.ram[0] + (Math.floor(t * rate('ram')) % a.ram[1]);
  if (st === 'stuck') return a.stuck[0] + (Math.floor(t * rate('stuck')) % a.stuck[1]);
  if (st === 'dig') return a.erupt[0] + (a.erupt[1] - 1) - Math.min(a.erupt[1] - 1, Math.floor((1 - Math.max(0, o.t) / d.digT) * a.erupt[1]));   // re-burrow = erupt reversed
  return null;
}
function drawWormArt(b, o) {
  const fi = wormFrame(b, o); if (fi == null) return false;
  const W0 = BG.slots().bosses.worm;
  const travelling = W0.meta.flow && fi === W0.meta.acts.ridge[0];
  wormBody(W0, fi, o.x, wormGy(o), o.flash > 0, 0, 1, travelling ? b.time : null);
  return true;
}
let flowPics = null;   // { pic, rim, dust }: three cell-sized canvases the mound is put together on at every paint
function wormFlowPics(W0, img, t) {
  const f = W0.meta.flow, [cw, ch] = W0.meta.cell, ground = ch - 3;
  if (!flowPics) {
    const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
    flowPics = { pic: mk(), rim: mk(), dust: mk() };
  }
  const x = flowPics.pic.getContext('2d'), dx = flowPics.dust.getContext('2d');
  x.clearRect(0, 0, cw, ch); dx.clearRect(0, 0, cw, ch);
  const piece = (r, cx, cy, to = x) => to.drawImage(img, f.parts * cw + r[0], r[1], r[2], r[3], Math.round(cx - r[2] / 2), Math.round(cy - r[3] / 2), r[2], r[3]);
  for (let i = 0; i < 9; i++) {   // dust, behind the rocks and without their rim: born near the front, drifts back, swells, then thins out
    const u = (t * 0.9 + i / 9 + 0.07 * hash01(i * 7)) % 1, r = f.puffs[u < 0.2 || u > 0.93 ? 0 : u < 0.55 || u > 0.8 ? 1 : 2];
    dx.globalAlpha = 0.85 * Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.6);
    piece(r, 92 + u * 150, ground - 11 - 17 * Math.sin(u * Math.PI * 0.75) - 9 * hash01(i * 13), dx);
  }
  dx.globalAlpha = 1;
  x.drawImage(img, f.mound * cw, 0, cw, ch, 0, 0, cw, ch);
  for (let sx = 0; sx < cw; sx += 5) {   // the heave, higher at the front
    const up = Math.round(Math.max(0, Math.sin((sx / 60 - t * 2.4) * Math.PI * 2)) * (3.6 - 2 * sx / cw));
    if (up) x.drawImage(img, f.mound * cw + sx, 0, 5, ch, sx, -up, 5, ch);
  }
  for (let i = 0; i < 7; i++) {   // thrown clods, each throw with its own height and length
    const at = t * 1.5 + i / 7, n = Math.floor(at), u = at - n;
    const from = 36 + 30 * hash01(n * 13 + i), far = 90 + 80 * hash01(n * 7 + i * 3), high = 22 + 26 * hash01(n * 31 + i * 17);
    piece(f.clods[(i + n) % f.clods.length], from + far * u, ground - 22 + 16 * u - 4 * high * u * (1 - u));
  }
  const y = flowPics.rim.getContext('2d');
  y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, cw, ch); y.drawImage(flowPics.pic, 0, 0);
  y.globalCompositeOperation = 'source-in'; y.fillStyle = BOSSFX.rimColor; y.fillRect(0, 0, cw, ch);
  return flowPics;
}
function wormBody(W0, fi, x, gy, flash, sunk, alpha, flowT) {
  const [cw, ch] = W0.meta.cell, [ax, ay] = W0.meta.anchor, k = D.BG.art.wormK || 1;
  const soil = wormSoil(), img = soil ? wormSoilImg(W0, soil) : W0.img, dx = x - ax * k, dy = gy + 3 - ay * k + sunk;
  const flow = flowT != null ? wormFlowPics(W0, img, flowT) : null;
  const src = flow ? flow.pic : img, sx = flow ? 0 : fi * cw;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.save();
  ctx.beginPath(); ctx.rect(-40, -80, W + 80, gy + 80 + 3); ctx.clip();
  const rimImg = flow ? flow.rim : bossFx.rim(whiteOf(img)), a0 = ctx.globalAlpha;
  if (flow) drawImgAt(flow.dust, false, 0, 0, cw, ch, dx, dy, cw * k, ch * k);
  ctx.globalAlpha = a0 * BOSSFX.rimA;
  for (const o of [[0, -3], [-3, 0], [3, 0]]) drawImgAt(rimImg, false, sx, 0, cw, ch, dx + o[0], dy + o[1], cw * k, ch * k);
  ctx.globalAlpha = a0;
  drawImgAt(src, flash && !flow, sx, 0, cw, ch, dx, dy, cw * k, ch * k);   // the hit flash is cached per picture, the mound changes; it is not hit underground
  ctx.restore();
  const sp = bossFx.span(img, fi, cw, ch);
  bossFx.dirt(ctx, dx + sp[0] * k, dx + sp[1] * k, gy + 2, soil ? WORM_SOIL[soil].heap : null);
  ctx.restore();
}
function drawWormDying(b, o, u) {
  const W0 = BG.slots().bosses.worm; if (!W0) return;
  const a = W0.meta.acts, down = clamp((u - 0.35) / 0.65, 0, 1);
  const fi = down > 0 ? a.erupt[0] + Math.max(0, a.erupt[1] - 1 - Math.floor(down * a.erupt[1])) : a.stuck[0] + (Math.floor(u * 24) % a.stuck[1]);
  const jolt = Math.round(Math.sin(u * 90) * 6 * (1 - u));
  wormBody(W0, fi, o.x + jolt, wormGy(o), u < 0.3 && Math.floor(u * 40) % 2 === 0, down * down * 60, u > 0.85 ? (1 - u) / 0.15 : 1);
}
function bossSpot(boss, along, up) {
  if (bossKind(boss) === 'shark') return { x: boss.x + along * 230, y: wormGy(boss) - 16 - up * 96 };
  if (bossKind(boss) === 'digger') return { x: boss.x + 40 + along * 260, y: 440 - up * 210 };   // the drum behind its head, over the track
  return { x: boss.x + (boss.driftX || 0) + along * boss.w, y: raiderBottom(boss) - 12 - up * boss.h };
}
function enemyById(id) { if (battle) for (const e of battle.enemies) if (e.id === id && !e.dead) return e; return null; }
function drawWorm(b, o) {
  const gy = wormGy(o), fl = o.flash > 0, t = b.time, st = o.state;
  const hide = st === 'chase' || st === 'warn' || (st === 'dig' && !o.exposed);
  const carEnd = GEO.carR + 16;
  if (st === 'chase' || st === 'warn' || st === 'dig') {
    ctx.fillStyle = wormSoil() ? WORM_SOIL[wormSoil()].line : 'rgba(88,72,56,0.95)';
    const x0 = Math.max(o.x, carEnd);
    for (let x = carEnd + ((x0 - carEnd) % 24); x < x0; x += 24) {
      const k = Math.floor(x / 24);
      const hh = 2 + 3 * hash01(k * 13) + 2 * Math.abs(Math.sin(t * 9 + k));
      ctx.beginPath(); ctx.ellipse(x, gy + 1, 9, hh, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
    if (hide && !BG.slots().bosses.worm) {
      ctx.fillStyle = '#5a4a3a';
      ctx.beginPath(); ctx.ellipse(o.x, gy + 1, 52, 15 + 3 * Math.sin(t * 8), 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d3228';
      ctx.beginPath(); ctx.ellipse(o.x - 8, gy + 1, 30, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
  }
  if (st === 'warn') {
    const mx = o.markX < GEO.carR ? GEO.carR + o.markX : o.markX;
    drawWarnRing(mx, gy + 3, 58, 0.5 + 0.5 * Math.sin(t * 8), t);
    ctx.strokeStyle = 'rgba(255,120,90,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = -3; i <= 3; i++) { ctx.moveTo(mx + i * 14, gy + 2); ctx.lineTo(mx + i * 17 + 3, gy + 9 + (i & 1) * 4); }
    ctx.stroke();
    text('!', mx, gy - 28, 48, '#ff6a5c', 'center', true);
    text(T('hud.sharkWarn'), mx, gy - 74, 24, '#ffb0a6', 'center', true);
  }
  if (BG.slots().bosses.worm && drawWormArt(b, o)) return;
  if (hide) return;
  const sp = Math.hypot(o.vx || 0, o.vy || 0);
  const ang = sp > 5 ? Math.atan2(o.vy, o.vx) - Math.PI : 0;
  const w = o.w, h = o.h;
  ctx.save();
  ctx.beginPath(); ctx.rect(-40, -60, W + 80, gy + 60 + 1); ctx.clip();
  ctx.translate(o.x, o.y); ctx.rotate(ang);
  const segs = 5;
  for (let i = segs - 1; i >= 0; i--) {
    const sx = -w * 0.34 + i * (w * 0.2), rr = h * (0.5 - i * 0.03);
    ctx.fillStyle = fl ? '#ffffff' : (i % 2 ? '#6d6256' : '#7d7164');
    ctx.beginPath(); ctx.ellipse(sx, 0, w * 0.13, rr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fl ? '#ffffff' : '#3d342b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, 0, w * 0.13, rr, 0, -1.2, 1.2); ctx.stroke();
  }
  ctx.fillStyle = fl ? '#ffffff' : '#8b7e6c';
  ctx.beginPath(); ctx.ellipse(-w * 0.44, 0, w * 0.15, h * 0.54, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fl ? '#ffffff' : '#3a1d1a';
  ctx.beginPath(); ctx.ellipse(-w * 0.56, 0, w * 0.06, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fl ? '#ffffff' : '#e8dcc6';
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(-w * 0.58, k * h * 0.12 - 3); ctx.lineTo(-w * 0.5, k * h * 0.12); ctx.lineTo(-w * 0.58, k * h * 0.12 + 3); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(-w * 0.4, -h * 0.28, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

let raiderOpenUntil = 0, raiderOpenIdx = 1, raiderSummons = 0;
function trainPartsReady() { const P = BG.slots().parts; return !!(P.loco && P.car && P.car_open && P.turret_idle && P.turret_fire); }
function drawTrainPart(name, cx, bottom, fl) {
  const im = BG.partImg(name); if (!im) return null;
  drawImgAt(im, fl, 0, 0, im.width, im.height, cx - im.width / 2, bottom - im.height, im.width, im.height);
  return im;
}
function drawRaidersArt(b, o, bottom, fl, t) {
  const AR = D.BG.art.train, cars = o.cars || [], P = BG.slots().parts;
  const hurt = o.hp < o.maxHp * AR.hurtFrac;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], cx = o.x + c.dx, engine = c.role === 'engine';
    const open = !engine && t < raiderOpenUntil && i === raiderOpenIdx;
    const nm = engine ? (hurt && P.loco_dmg ? 'loco_dmg' : 'loco') : open ? 'car_open' : (hurt && P.car_dmg ? 'car_dmg' : 'car');
    const im = drawTrainPart(nm, cx, bottom, fl); if (!im) continue;
    for (const w of AR.wheels[engine ? 'loco' : 'car']) drawWheel(cx + w[0], bottom + w[1], w[2], -trainX / w[2], true);
    if (engine) {
      for (let k = 0; k < 3; k++) {                                                          // faint black soot puffs drifting back (right)
        const pk = ((t * 0.9 + k * 0.33) % 1);
        ctx.fillStyle = 'rgba(8,8,10,' + (0.28 * (1 - pk)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(cx + AR.sootDx + pk * 36, bottom - im.height - 4 - pk * 14, 3 + pk * 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const mi = Math.min(1, cars.length - 1), mid = cars[mi];
  if (mid) {
    const sh = (b.shells || []).filter(function (q) { return q.state !== 'boom'; })[0];
    const car = P.car, sx = o.x + mid.dx + AR.turretDx, sy = bottom - (car ? car.height : mid.h) + AR.turretDy;
    const ax = sh ? sh.tx : GEO.carR - 60, ay = sh ? (sh.ty != null ? sh.ty : GEO.deckY) : GEO.deckY;
    const th = clamp(Math.atan2(60 * Math.PI - (ay - sy), Math.abs(ax - sx)), 0, AR.aimMax);
    const fire = sh && sh.state === 'mark' && sh.warn - sh.t < AR.fireT;
    const im = P[fire ? 'turret_fire' : 'turret_idle'];
    if (im) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(th);
      drawImgAt(im, fl, 0, 0, im.width, im.height, -AR.pivot[0], -AR.pivot[1], im.width, im.height);
      ctx.restore();
    }
  }
}
function drawRaiderWrecks(b, o) {
  const P = BG.slots().parts; if (!P.wreck_loco || !P.wreck_car) return;
  const bottom = raiderBottom(o), cars = o.cars || [];
  const fade = b.trip && b.trip.arrived ? clamp(1 - b.trip.arriveT / D.BG.arrive.dur, 0, 1) : 1;   // left behind: no wreck over the station
  if (fade <= 0) return;
  ctx.save(); ctx.globalAlpha *= fade;
  const dx = o.x + (o.driftX || 0);   // the dead train falls behind with the track (updateFx)
  for (let i = 0; i < cars.length; i++) drawTrainPart(cars[i].role === 'engine' ? 'wreck_loco' : 'wreck_car', dx + cars[i].dx, bottom + 2, false);
  ctx.restore();
}
function raiderBottom(o) { return o.y + o.h / 2 + (hd3dOn() ? 0 : RAIL_Y - (D.BOSSES.storm.y + D.BOSSES.storm.h / 2)); }
function drawRaiders(b, o) {
  const fl = o.flash > 0, t = b.time;
  const bottom = raiderBottom(o);
  if (trainPartsReady()) { drawRaidersArt(b, o, bottom, fl, t); return; }
  const cars = o.cars || [];
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], cx = o.x + c.dx, x0 = cx - c.w / 2, y0 = bottom - c.h;
    const engine = c.role === 'engine';
    rect(x0, y0, c.w, c.h, fl ? '#ffffff' : engine ? '#3d2a2a' : '#4a3a38');
    rect(x0, y0, c.w, 8, fl ? '#ffffff' : engine ? '#5a3a36' : '#6a504a');
    ctx.strokeStyle = fl ? '#ffffff' : '#241a19'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, c.w - 2, c.h - 2);
    if (engine) {
      rect(x0 + c.w * 0.25, y0 - 10, 8, 12, fl ? '#fff' : '#2a1f1e');                       // diesel exhaust pipe: short, on the roof
      rect(x0 + c.w * 0.25 - 2, y0 - 12, 12, 3, fl ? '#fff' : '#14100f');                    // pipe cap
      rect(x0 - 8, bottom - 26, 10, 26, fl ? '#fff' : '#2a1f1e');                            // plow at the front (left)
      rect(x0 + 8, y0 + 22, 18, 12, '#e8c46a');                                              // head lamp
      for (let k = 0; k < 3; k++) {                                                          // faint black soot puffs drifting back (right)
        const pk = ((t * 0.9 + k * 0.33) % 1);
        ctx.fillStyle = 'rgba(8,8,10,' + (0.28 * (1 - pk)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x0 + c.w * 0.25 + 4 + pk * 36, y0 - 16 - pk * 14, 3 + pk * 7, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let k = 0; k < 3; k++) rect(x0 + 10 + k * (c.w - 26) / 2, y0 + 20, 12, 14, '#14100f');
      for (let x = x0; x < x0 + c.w - 6; x += 14) rect(x, y0 - 5, 8, 5, fl ? '#fff' : '#4a3a38');   // crenellations
      rect(x0 + c.w / 2 - 6, y0 + c.h * 0.55, 12, 4, '#14100f');
    }
    rect(x0 + 4, bottom - 3, c.w - 8, 3, '#14100f');
    const nw = Math.max(2, Math.round(c.w / 34));
    for (let k = 0; k < nw; k++) drawWheel(x0 + 14 + k * ((c.w - 28) / (nw - 1)), bottom + 2, 8, -trainX / 8, true);
    if (i < cars.length - 1) rect(cx + c.w / 2, bottom - 14, 10, 4, '#14100f');
  }
  const mid = cars[Math.min(1, cars.length - 1)];
  if (mid) {
    const sx = o.x + mid.dx, sy = bottom - mid.h - 4;
    const sh = (b.shells || []).filter(function (q) { return q.state !== 'boom'; })[0];
    const ax = sh ? sh.tx : GEO.carR - 60, ay = sh ? (sh.ty != null ? sh.ty : GEO.deckY) : GEO.deckY;
    const a = Math.atan2(ay - sy, ax - sx);
    rect(sx - 10, sy - 2, 20, 8, '#2a1f1e');
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); rect(0, -4, 40, 8, fl ? '#fff' : '#1c1413'); rect(36, -5, 6, 10, '#0f0b0a'); ctx.restore();
  }
  ctx.globalAlpha = 1;
}
const BOMB_PX = ['.oo...oo.', '.ofo.ofo.', '..offfo..', '..ooooo..', '.obbbbbo.', 'obhhbbbbo', 'obhbbbbdo', 'obbbbbddo', '.obbbddo.', '..obddo..', '...ooo...'];
const BOMB_COL = { o: '#14100d', f: '#8a6a48', b: '#4a4540', h: '#b8ab94', d: '#2a2622' };
function drawBomb(x, y, lit) {
  const x0 = Math.round(x) - 9, y0 = Math.round(y) - 13;
  BOMB_PX.forEach(function (row, j) {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') rect(x0 + i * 2, y0 + j * 2, 2, 2, BOMB_COL[row[i]]);
  });
  if (lit) rect(x0 + 8, y0 + 12, 4, 4, '#ff6a4a');
}
function drawLobbed(bo, bobY, t) {
  const v = Math.hypot(bo.vx, bo.vy) || 1, ux = bo.vx / v, uy = bo.vy / v;
  for (let i = 3; i >= 1; i--) {
    const d = 10 + i * 11, s = 10 - i * 2;
    rect(Math.round(bo.x - ux * d - s / 2), Math.round(bo.y - uy * d + bobY - s / 2), s, s, i === 1 ? '#ffc46a' : '#ff7a3c');
  }
  ctx.save(); ctx.translate(Math.round(bo.x), Math.round(bo.y + bobY)); ctx.scale(2, 2);
  drawBomb(0, 0, Math.floor(t * 12) % 2 === 0);
  ctx.restore();
}
function drawShells(b) {
  for (const s of (b.shells || [])) {
    if (s.state === 'boom') continue;
    const ty = s.ty != null ? s.ty : GEO.deckY;
    const p = s.state === 'fall' ? 1 : (s.warn > 0 ? clamp(1 - s.t / s.warn, 0, 1) : 0.5);
    drawWarnRing(s.tx, ty, s.r || D.BOMB.warnR, p, b.time);
    if (s.state === 'fall') {
      const y = s.y != null ? s.y : ty - 80;
      const sa = BG.partImg(Math.floor(b.time * 12) % 2 ? 'shell_a' : 'shell_b');
      if (sa) {   // art shell, tip toward where it is heading
        const q = clamp(1 - s.t / D.BOSSES.storm.shellFall, 0, 1);   // nose along the arc battle.js flies (60 px high)
        const ph = Math.atan2(ty - (s.sy != null ? s.sy : ty - 80) - Math.PI * 60 * Math.cos(Math.PI * q), s.tx - (s.sx != null ? s.sx : s.tx));
        ctx.save(); ctx.translate(s.x != null ? s.x : s.tx, y); ctx.rotate(ph - Math.PI / 2);
        ctx.imageSmoothingEnabled = false; ctx.drawImage(sa, -sa.width / 2, -sa.height / 2); ctx.restore();
        continue;
      }
      ctx.fillStyle = '#26282c'; ctx.beginPath(); ctx.arc(s.tx, y, 7, 0, Math.PI * 2); ctx.fill();
      rect(s.tx - 1.5, y - 16, 3, 10, 'rgba(255,170,90,0.7)');
    }
  }
}
const wormRising = (b) => !!b.boss && !b.boss.dead && bossKind(b.boss) === 'shark' && ['erupt', 'ram', 'stuck', 'dig'].includes(b.boss.state);
function drawBoss(b) {
  const o = b.boss;
  if (o && bossKind(o) === 'raid') { if (window.I4RAIDVIEW) I4RAIDVIEW.draw(ctx, b, { flashK: flashMul(), vg: groundAtY(454) }); return; }
  if (o && o.dead && bossKind(o) === 'storm') { drawRaiderWrecks(b, o); return; }   // v0.7.4: the defeated train stays as wrecks (art only)
  if (o && o.dead && bossKind(o) === 'shark') { const u = bossFx.sink(); if (u != null) drawWormDying(b, o, u); return; }
  if (o && o.dead && bossKind(o) === 'digger') { I4DIGGERVIEW.draw(ctx, b, groundAtY(500)); return; }   // it keels over into the sand
  if (!o || o.dead) return;
  if (bossKind(o) === 'digger') I4DIGGERVIEW.draw(ctx, b, groundAtY(500));
  else if (bossKind(o) === 'shark') drawWorm(b, o);
  else drawRaiders(b, o);
  FXF.drawMarks(ctx, o, b.time, flashMul());
}

function drawBossThroughSand(b) {
  if (!b.boss || b.boss.dead) return;
  ctx.save(); ctx.globalAlpha *= 0.5; drawBoss(b); ctx.restore();
}

function drawElitesThroughSand(b) {
  ctx.save(); ctx.globalAlpha *= 0.65;
  for (const e of b.enemies) if (e.elite) drawEnemy(b, e);
  ctx.restore();
}
function drawFoesThroughWhirl(b, wh) {
  const P = D.WEATHER.whirl;
  ctx.save(); ctx.globalAlpha *= P.see * wh.k;
  for (const e of b.enemies) if (!e.dead && !e.elite && Math.abs(e.x - wh.x) < P.half + e.w / 2 && e.y > F.groundY - P.top) drawEnemy(b, e);
  ctx.restore();
}
function drawAntThroughSand(b) {
  const S = D.WEATHER.antSee;
  for (const e of b.enemies) {
    const p = !e.dead && e.pat && e.pat.kind === 'ant' && enemyPose.get(e);
    if (!p) continue;
    const k = C.sandCover(e.x, D.WEATHER.sandX) / C.SAND_A * veilK(b);   // nothing to add where the veil is thin (the digger thins it)
    if (k <= 0) continue;
    const s = p.sc, x = e.x + p.dx, y = e.y + p.dy, bright = p.fr >= 2;
    ctx.save();
    drawSheet(ctx, p.sh, p.fr, x, y, { scale: s, alpha: S.body * k });
    const gx = x + 22 * s, gy = y - 25 * s;
    softDot(gx, gy, 26 * s, '255,86,40', S.glow * k * (bright ? 1 : 0.6));
    softDot(gx, gy, 11 * s, '255,156,84', S.glow * k * (bright ? 0.9 : 0.45));
    for (let i = 0; i < 9; i++) {
      const f = (b.time * 1.7 + i * 0.618) % 1;
      softDot(x + 26 * s + f * 96, y - 4 - ((i * 37) % 30) * s - f * 10, 6 + f * 11, '214,186,134', S.dust * k * (1 - f));
    }
    ctx.restore();
  }
}
function softDot(x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function drawVeils(b) {
  const w = b.weather && b.weather.type;
  if (w === 'sand') {
    ctx.save(); ctx.globalAlpha *= veilK(b); drawSandHaze(b); ctx.restore();
    const wh = C.whirl(b);
    if (wh && window.I4ROAD) window.I4ROAD.whirl(ctx, b.time, wh.x, wh.k, D.WEATHER.whirl, F.groundY, b.phone);
    if (wh) drawFoesThroughWhirl(b, wh);
    if (!(b.boss && (bossKind(b.boss) === 'digger' || bossKind(b.boss) === 'raid'))) drawBossThroughSand(b);
    drawElitesThroughSand(b); drawAntThroughSand(b); return;
  }
  if (w !== 'dark' && fx.zoom && fx.zoom.boss && b.boss && bossKind(b.boss) === 'shark') drawBossThroughSand(b);
}

function drawBeetle(b, e, flash, col) {
  const t = b.time, w = e.w, h = e.h, x = e.x, y = e.y;
  const walk = e.mode === 'walk' ? t * 10 + e.id : 0;
  ctx.strokeStyle = flash ? '#fff' : '#2c2f24'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const lx = x - w * 0.3 + i * w * 0.3, sw = Math.sin(walk + i * 2) * 4;
    ctx.moveTo(lx, y - h * 0.3); ctx.lineTo(lx - 5 + sw, y);
  }
  ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : col;
  ctx.beginPath(); ctx.ellipse(x + w * 0.06, y - h * 0.36, w * 0.48, h * 0.5, 0, Math.PI, Math.PI * 2); ctx.fill();
  rect(x - w * 0.42, y - h * 0.38, w * 0.96, h * 0.14, flash ? '#fff' : '#4f5a34');
  ctx.strokeStyle = flash ? '#fff' : 'rgba(30,36,20,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + w * 0.06, y - h * 0.86); ctx.lineTo(x + w * 0.06, y - h * 0.38); ctx.stroke();
  const bob = e.mode === 'attack' ? Math.sin(t * 14 + e.id) * 4 : 0;
  ctx.fillStyle = flash ? '#fff' : '#3c4428';
  ctx.beginPath(); ctx.arc(x - w * 0.46 + bob, y - h * 0.3, h * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#a8b07a';
  ctx.beginPath(); ctx.ellipse(x - w * 0.4, y - h * 0.5, w * 0.12, h * 0.42, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
  rect(x - w * 0.42, y - h * 0.88, 4, h * 0.76, flash ? '#fff' : '#cfd6a4');
}
function drawSwift(b, e, flash, col) {
  const t = b.time, w = e.w, h = e.h;
  const sp = Math.hypot(e.vx || 0, e.vy || 0);
  const ang = sp > 1 ? Math.atan2(e.vy, e.vx) - Math.PI : 0;
  const fold = e.mode === 'swoop';
  const flap = fold ? -0.2 : Math.sin(t * 26 + e.id);
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(ang);
  ctx.fillStyle = flash ? '#fff' : col;
  ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * 0.4, 0); ctx.lineTo(w * 0.8, -h * 0.4); ctx.lineTo(w * 0.62, 0); ctx.lineTo(w * 0.8, h * 0.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : '#3c4a62'; ctx.lineWidth = 3;
  const wy = fold ? -h * 0.3 : -h * 1.1 * flap;
  ctx.beginPath(); ctx.moveTo(-w * 0.05, 0); ctx.lineTo(w * (fold ? 0.45 : 0.25), wy - h * 0.5); ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : '#ffd36b';
  ctx.beginPath(); ctx.moveTo(-w / 2 - 5, 0); ctx.lineTo(-w / 2 + 1, -2); ctx.lineTo(-w / 2 + 1, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawRat(b, e, flash, col) {
  const x = e.x, y = e.y, w = e.w, h = e.h;
  const rr = enemyMoving(e) ? Math.sin(b.time * 22 + e.id) : 0;
  ctx.strokeStyle = flash ? '#fff' : '#4a3f34'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + w / 2 - 2, y - h * 0.5); ctx.lineTo(x + w / 2 + 7, y - h * 0.8 + rr * 2); ctx.lineTo(x + w / 2 + 12, y - h * 0.45); ctx.stroke();   // tail
  rect(x - w * 0.5, y - h * 0.72, w * 0.78, h * 0.58, flash ? '#fff' : col);                                // body
  rect(x - w * 0.5 - 1, y - h * 0.62, w * 0.34, h * 0.42, flash ? '#fff' : col);                             // head
  rect(x - w * 0.5 - 3, y - h * 0.5, 3, 3, flash ? '#fff' : '#3a322a');                                       // nose
  rect(x - w * 0.34, y - h * 0.6, 2, 2, flash ? '#fff' : '#ff6a5c');                                          // eye
  rect(x - w * 0.3 + rr * 2, y - h * 0.16, 3, h * 0.16, flash ? '#fff' : '#4a3f34');                         // legs
  rect(x + w * 0.1 - rr * 2, y - h * 0.16, 3, h * 0.16, flash ? '#fff' : '#4a3f34');
}
function bearUp(e) { return e.type === 'bear' && (e.pat ? e.pat.state === 'paw' || e.pat.state === 'wind' : e.intro > 0 && e.intro <= D.ELITE.introSec - D.ELITE.introIn); }
function drawEliteMark(b, e) {
  if (e.pat && (e.under || e.pat.state === 'dive')) return;   // 모래 속: 흙무더기의 표식과 글만 보인다
  if (bearUp(e)) return;
  const top = headTop(b, e);
  const y = top - (e.hp < e.maxHp ? 20 : 8) + Math.sin(b.time * 5 + e.id) * 2;   // the tip of the marker
  paintEliteMark(e.x, y);
  const q = barBase && darkBarAt.get(e);   // in the tunnel: kept only beside a bar noted this time
  if (q) q.mark = darkSpot(e, y);
}
function paintEliteMark(x, y) {
  ctx.fillStyle = '#ffcf5a';
  ctx.beginPath(); ctx.moveTo(x - 7, y - 10); ctx.lineTo(x + 7, y - 10); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  text(T('hud.elite'), x, y - 14, 12, '#ffcf5a', 'center', true);
}
function drawEliteGlow(e) {
  const c = B.centerOf(e);
  const r = Math.max(e.w, e.h) * 0.8;
  const g = ctx.createRadialGradient(c.x, c.y, r * 0.3, c.x, c.y, r);
  g.addColorStop(0, 'rgba(255,207,90,0.28)'); g.addColorStop(1, 'rgba(255,207,90,0)');
  rect(c.x - r, c.y - r, r * 2, r * 2, g);
}

function enemyMoving(e) { return !(e.halt && e.st === 'walk' && e.mode === 'walk') && (e.mode === 'walk' || (e.st === 'deck' && !e.deckPush)); }
let deckGlowA = 0;
const footShades = new Map(), glowCache = new WeakMap();
function stampOval(x, y, rx, ry, col, inner) {   // one oval (plus a smaller one on top when inner) at (x, y)
  const k = FXF.keyScale(ctx), qx = Math.round(rx * 2) / 2, key = qx + '|' + ry + '|' + col + '|' + inner + '|' + k;
  let c = footShades.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil((qx + 1) * 2 * k); c.height = Math.ceil((ry + 1) * 2 * k);
    const cx = c.getContext('2d');
    cx.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
    cx.fillStyle = col; cx.beginPath(); cx.ellipse(0, 0, qx, ry, 0, 0, Math.PI * 2); cx.fill();
    if (inner) { cx.beginPath(); cx.ellipse(0, 0, qx * 0.65, ry * 0.6, 0, 0, Math.PI * 2); cx.fill(); }
    footShades.set(key, c);
  }
  ctx.drawImage(c, x - c.width / 2 / k, y - c.height / 2 / k, c.width / k, c.height / k);
}
function stampGlow(sh, fr, x, y, sc, flip, a) {   // the red glow of one sheet frame (the picture's blurred shadow without the picture)
  const k = FXF.keyScale(ctx), key = fr + '|' + sc + '|' + flip + '|' + k, pad = 14, far = 4000;
  let m = glowCache.get(sh.img);
  if (!m) glowCache.set(sh.img, m = new Map());
  let c = m.get(key);
  if (!c) {
    c = document.createElement('canvas');
    const w = sh.cw * sc + pad * 2, h = sh.ch * sc + pad * 2;
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false; cx.setTransform(k, 0, 0, k, 0, 0);
    cx.shadowColor = 'rgb(255,60,40)'; cx.shadowBlur = 7; cx.shadowOffsetX = far;
    cx.translate(pad + (flip ? sh.cw - sh.ax : sh.ax) * sc - far / k, pad + sh.ay * sc); cx.scale(flip ? -sc : sc, sc);
    cx.drawImage(sh.img, fr * sh.cw, 0, sh.cw, sh.ch, -sh.ax, -sh.ay, sh.cw, sh.ch);
    m.set(key, c);
  }
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a;
  ctx.drawImage(c, Math.round(x) - (flip ? sh.cw - sh.ax : sh.ax) * sc - pad, Math.round(y) - sh.ay * sc - pad, c.width / k, c.height / k);
  ctx.globalAlpha = was;
}
const edgeCache = new WeakMap();
function stampEdge(sh, fr, x, y, sc, rim) {
  const k = FXF.keyScale(ctx), d0 = rim ? rim.d : 2, pad = 4;
  const key = fr + '|' + sc + '|' + k + (rim ? '|' + rim.color + d0 + !!rim.hollow : '');
  let m = edgeCache.get(sh.img);
  if (!m) edgeCache.set(sh.img, m = new Map());
  let c = m.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil((sh.cw * sc + pad * 2) * k); c.height = Math.ceil((sh.ch * sc + pad * 2) * k);
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false; cx.setTransform(k, 0, 0, k, 0, 0);
    for (const d of [[d0, 0], [-d0, 0], [0, d0], [0, -d0]]) cx.drawImage(sh.img, fr * sh.cw, 0, sh.cw, sh.ch, pad + d[0], pad + d[1], sh.cw * sc, sh.ch * sc);
    cx.globalCompositeOperation = 'source-in'; cx.fillStyle = rim ? rim.color : '#1c0f08'; cx.fillRect(0, 0, c.width / k, c.height / k);
    if (rim && rim.hollow) { cx.globalCompositeOperation = 'destination-out'; cx.drawImage(sh.img, fr * sh.cw, 0, sh.cw, sh.ch, pad, pad, sh.cw * sc, sh.ch * sc); }
    m.set(key, c);
  }
  ctx.drawImage(c, Math.round(x) - sh.ax * sc - pad, Math.round(y) - sh.ay * sc - pad, c.width / k, c.height / k);
}
function drawWalkers(b, r) {
  for (let k = 0; k < 2; k++) for (const e of b.enemies) if (e.kind === 'ground' && e.st === 'walk' && rowIdx(e) === r && !!e.pat === (k === 1)) drawEnemy(b, e);
}
let lateBar = null;
function enemyBar(e, top) {
  hpBar(e.x - e.w / 2 - 2, top, e.w + 4, e.hp / e.maxHp, e.elite);
  if (e.guard) rect(Math.round(e.x), top - 2, 2, 9, '#ffffff');   // 첫 공격 전에는 여기까지만 깎인다
}
function drawEnemy(b, e) {
  lateBar = null;
  drawEnemyPosed(b, e);
  if (!(e.under && e.pat)) drawBurnOn(b, e);
  if (!lateBar) return;
  ctx.save(); ctx.setTransform(lateBar.m); enemyBar(e, lateBar.top); if (lateBar.mark) drawEliteMark(b, e); ctx.restore();   // same place and tilt as on the body pass
  lateBar = null;
}
function dugOf(e) {
  if (e.type !== 'scorpion') return 0;
  if (e.intro > 0) return Math.max(0, Math.min(1, (e.intro - (D.ELITE.introSec - D.ELITE.introIn)) / D.ELITE.introIn));
  const p = e.pat;
  if (!p || p.kind !== 'burrow') return 0;
  const c = D.MARK.burrow;
  if (p.state === 'dive') return Math.min(1, p.t / c.dive);
  if (p.state === 'tunnel') return 1;
  return Math.max(0, 1 - (p.state === 'down' ? p.dur - p.t : p.state === 'stab' ? p.t : c.rise) / c.rise);
}
const BITE_MOUTH = { 2: [-46, -42], 10: [-45, -50] };
let biteFrame = null, hungBar = null;   // set while the biting dog being drawn needs its bite frame / its bar by the hit box
function hangPose(b, e, k, tx, ty) {
  const sc = e.scale > 1 ? e.scale : 1, tug = e.st === 'cling' ? FXF.lungeK(e.atkT, D.ENEMIES[e.type].hitInterval) : 0;
  const fr = tug > 0.55 ? 10 : 2, m = enemyArt(e) ? BITE_MOUTH[fr] : [-e.w / 2 / sc, -e.h * 0.6 / sc];
  const x = e.x + m[0] * sc, y = e.y + m[1] * sc, sway = Math.sin(b.time * 5.3 + e.id * 1.7);
  return { fr: fr, x: x, y: y, a: (e.hangA + sway * 0.09 - tug * 0.12) * k,
    tx: lerp(tx, e.hangMx - x, k), ty: lerp(ty, e.hangMy + carBob(0) - y, k) - Math.sin(Math.PI * k) * 14 };
}
function drawGrip(mx, my, sc) {
  const x = Math.round(mx), y = Math.round(my + 4 * sc), x0 = GEO.carR - 5, w = x + Math.round(2 * sc) - x0;
  ctx.fillStyle = '#17121a'; ctx.fillRect(x0, y - 3, w + 1, 6);
  ctx.fillStyle = '#5f5055'; ctx.fillRect(x0, y - 2, w, 4);
  ctx.fillStyle = '#a8928a'; ctx.fillRect(x0, y - 2, w, 1);
  ctx.fillStyle = '#f2e6cf';
  ctx.fillRect(x - Math.round(3 * sc), y - 4, 2, 4); ctx.fillRect(x - Math.round(1 * sc), y, 2, 3);
}
function drawEnemyPosed(b, e) {
  const deck = e.st === 'deck', cling = e.st === 'cling';
  const ground = e.kind === 'ground' && e.type !== 'beetle';
  const hop = ground && !enemyArt(e) && enemyMoving(e) ? -Math.abs(Math.sin(b.time * (e.type === 'runner' ? 16 : 9) + e.id)) * 1.8 : 0;
  ctx.save();
  barBase = b.weather && b.weather.type === 'dark' && b.weather.hinder && ctx.getTransform ? ctx.getTransform() : null;
  const spread = spreadOf(e);   // v0.9a: looks only
  const lift = snapPx((deck ? crewBob() : 0) + hop) + spread.dy + FXF.bob(e, b.time, shakeMul());
  const push = FXF.knock(e, b.time, settings.shake !== 'normal');   // quality pass A: shoved a little by the shot (looks only)
  const hk = (cling || e.st === 'walk') && e.hangK > 0 && !e.spin ? e.hangK : 0;   // a dog biting the rear end (or coming off it)
  const bite = hk ? null : FXF.lunge(e, D.ENEMIES[e.type], FXF.LINE.pile[e.type] ? spread : C.crowdOffset(e));   // quality pass A: rear up and hit the back plate (looks only; one in a line strikes from its place)
  if (bite) FXF.drawBite(ctx, bite.bite, flashMul(), b.time);   // the teeth marks first: on the plate, under the body
  let tx = spread.dx + push + (bite ? bite.dx : 0), ty = lift + (bite ? bite.dy : 0);
  const hang = hk ? hangPose(b, e, hk, tx, ty) : null;
  if (hang) {
    tx = hang.tx; ty = hang.ty;
    if (hk === 1) FXF.drawBite(ctx, { x: e.hangMx - 7, y: e.hangMy + 16 + carBob(0), since: D.ENEMIES[e.type].hitInterval - e.atkT, who: e }, flashMul(), b.time);
  }
  let ax = e.x + tx, ay = e.y + ty;   // where the foot anchor is drawn
  if (hang) {
    const c = Math.cos(hang.a), s = Math.sin(hang.a), rx = e.x - hang.x, ry = e.y - hang.y;
    ax = hang.x + rx * c - ry * s + tx; ay = hang.y + rx * s + ry * c + ty;
  }
  const leap = FXF.climbHop(e, b.time, ax, ay);   // from the ground up to the deck in a short arc (looks only)
  if (leap) { tx += leap.dx; ty += leap.dy; }
  const turn = e.spin ? { a: e.spin, px: e.x, py: e.y - e.h / 2 } : bite && bite.a ? bite : leap && leap.a ? leap : null;   // spin: 작살에 낚여 도는 몸
  if (!deck && FXF.RIG[e.type]) {   // quality pass A: wheel dust stays on the ground while the body jolts
    ctx.save(); ctx.translate(spread.dx, spread.dy); FXF.drawDust(ctx, e, b.time, wreckVx(e.y), b.zone); ctx.restore();
  }
  if (e.kind === 'ground' && e.st === 'walk' && !e.under) FXF.drawShadow(ctx, e.x + tx, e.y + spread.dy + 1 + (e.lift || 0), e.w, 1 - rowIdx(e) * 0.14);
  const base = hang && ctx.getTransform ? ctx.getTransform() : null;
  ctx.translate(tx, ty);
  const swing = hang ? { x: hang.x, y: hang.y, a: hang.a, tx: tx, ty: ty } : null;
  if (hang) { ctx.translate(swing.x, swing.y); ctx.rotate(swing.a); ctx.translate(-swing.x, -swing.y); }
  else if (turn) { ctx.translate(turn.px, turn.py); ctx.rotate(turn.a); ctx.translate(-turn.px, -turn.py); }
  const curled = e.curlT > 0 && e.st === 'walk' && !e.pat;
  const flat = base || ((curled || (MV && e.pat)) && ctx.getTransform ? ctx.getTransform() : null);   // 체력 줄·표시는 자세를 따라 눕지 않는다
  if (curled && !enemyAct({ type: e.type + '_curl' })) { ctx.translate(e.x, e.y); ctx.scale(1.05, 0.82); ctx.translate(-e.x, -e.y); }   // no curl picture yet: pressed down
  if (MV && e.pat) MV.pose(ctx, b, e, function (n) { return enemyAct({ type: n }); });   // 들판 시험판: 일어서기 · 웅크리기 · 넘어짐(전용 그림이 없을 때)
  if (deck && !leap) {
    if (hd.boards) stampOval(e.x, e.y, e.w * 0.8, 5, 'rgba(255,90,60,0.22)', false);
    else { ctx.fillStyle = 'rgba(255,90,60,0.22)'; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.w * 0.8, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  const hot = MV && e.pat ? MV.hot(b, e) : 0;   // 큰 공격을 준비하는 몸
  if (deck || hot) {   // v0.7.5: a red glow hugs the body (blinks every 0.6 s) instead of a red rectangle
    const a = hot || 0.65 + 0.35 * Math.sin(b.time * Math.PI * 2 / 0.6);
    if (hd.boards && enemyArt(e)) deckGlowA = a;   // the sprite takes the cached glow (drawEnemyArt)
    ctx.shadowColor = 'rgba(255,60,40,' + a.toFixed(2) + ')'; ctx.shadowBlur = 7;
  }
  if (hang) {   // the health bar stays level over the hit box, which went with the picture
    const c = B.centerOf(e);
    biteFrame = cling ? hang.fr : null;
    hungBar = { x: c.x - e.x, y: c.y - e.h / 2 - 12 + carBob(0) * hk - (headTop(b, e) - 11) };
  }
  drawEnemyBody(b, e, turn ? turn.a : 0, flat);
  biteFrame = null; hungBar = null;
  const seen = enemyPose.get(e);
  if (seen) {
    seen.hang = swing;
    seen.dx = tx + (seen.ox || 0); seen.dy = ty + (seen.oy || 0);
    if (turn && !swing) {   // the same turn told as "anchor moved + picture turned", for the redraw over the dark (a hanging body only swings)
      const rx = e.x + (seen.ox || 0) - turn.px, ry = e.y + (seen.oy || 0) - turn.py, c = Math.cos(turn.a), s = Math.sin(turn.a);
      seen.dx = turn.px + rx * c - ry * s - e.x + tx; seen.dy = turn.py + rx * s + ry * c - e.y + ty; seen.ang += turn.a;
    }
  }
  if (deck || hot) { ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)'; deckGlowA = 0; }
  if (cling && e.kind === 'ground' && !enemyArt(e) && !hang) {
    ctx.strokeStyle = e.flash > 0 ? '#fff' : '#2c2f36'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e.x - 4, e.y - e.h * 0.68); ctx.lineTo(GEO.carR + 10, e.y - e.h * 1.02); ctx.stroke();
    ctx.lineCap = 'butt';
    if (e.climbWait) text('...', e.x, e.y - e.h - 22, 12, '#ffb0a6', 'center', true);
  }
  if (e.chillT > 0) drawChill(e, b.time);
  if (hang) ctx.restore();   // the shot marks are kept where the bullet struck: not turned with the swinging body
  if (hang && hk === 1 && cling) drawGrip(e.hangMx, e.hangMy + carBob(0), e.scale > 1 ? e.scale : 1);
  FXF.drawMarks(ctx, e, b.time, flashMul());
  if (!hang) ctx.restore();
}
function drawChill(e, t) {
  const air = e.kind === 'air';
  drawChillAir(ctx, e, t, air ? e.y - e.h / 2 : picTop(e), air, chilledNow);
}
let chilledNow = 0;   // counted once a frame by lineUp: a crowd gets thinner mist

function enemyArt(e) { return A.on ? FXF.cleanSheet(artOf(D.ART.enemySheet[e.type]), e.type) : null; }
function enemyAct(e) { return A.on ? FXF.cleanSheet(artOf(D.ART.enemyAct[e.type]), e.type) : null; }
const topHeld = new WeakMap();
function holdTop(key, h, t) {
  let s = topHeld.get(key);
  if (!s || t < s.at) topHeld.set(key, s = { h: h, at: t, low: 0 });
  else if (h >= s.h - 3) { s.h = Math.max(h, s.h); s.at = t; s.low = 0; }   // dips of 3 px are ignored
  else {
    s.low = Math.max(s.low, h);
    if (t - s.at > 0.8) { s.h = s.low; s.at = t; s.low = 0; }
  }
  return s.h;
}
const glided = new WeakMap(), GLIDE = 320;   // game px a second on the way down
function glideTop(key, h, t) {
  let s = glided.get(key);
  if (!s || t < s.at || h >= s.h) glided.set(key, s = { h: h, at: t });
  else { s.h = Math.max(h, s.h - (t - s.at) * GLIDE); s.at = t; }
  return s.h;
}
function headTop(b, e) {
  const p = enemyPose.get(e), tops = p && p.sh && p.sh.tops;
  const d = D.ENEMIES[e.type], cling = p && e.st === 'cling' && d && d.clingTop && d.clingTop[p.fr];   // the drawn-out neck: not in the measured picture
  if (cling && enemyArt(e)) return e.y - glideTop(e, cling * (e.scale > 1 ? e.scale : 1), b.time);
  if (!tops || !tops[p.fr] || !enemyArt(e)) return picTop(e);
  const h = tops[p.fr] * p.sc - p.oy;
  return e.y - (p.vis ? Math.min(h, p.vis) : holdTop(e, h, b.time));   // a burrower half in the ground: no higher than what shows
}
function picTop(e) {
  const d = D.ENEMIES[e.type];
  if (d && d.top && enemyArt(e)) return e.y - d.top * (e.scale > 1 ? e.scale : 1);
  return e.kind === 'air' ? e.y - e.h / 2 : e.y - e.h;
}
const FOOT_GAIT = {
  rat: { stride: 210, maxHz: 3.4, foot: [-12, 12] }, ant: { stride: 230, maxHz: 3.0, foot: [-12, 15] }, locust: { stride: 270, maxHz: 2.8, foot: [-13, 24] },
  grunt: { stride: 300, maxHz: 2.6, foot: [-28, 34] }, runner: { stride: 320, maxHz: 2.5, foot: [-28, 30] }, patrol: { stride: 300, maxHz: 2.4, foot: [-13, 14] },
  digworm: { stride: 480, maxHz: 1.6, foot: [-30, 30] }, beetle: { stride: 480, maxHz: 1.6, foot: [-54, 55] }, lamp: { stride: 480, maxHz: 1.6, foot: [-40, 60] },
  bear: { stride: 520, maxHz: 1.6, foot: [-76, 50] }, shield: { stride: 540, maxHz: 1.4, foot: [-12, 60] }, scorpion: { stride: 560, maxHz: 1.4, foot: [0, 114] },
};
const footPh = new WeakMap(), hpSeen = new WeakMap();
const enemyPose = new WeakMap();   // how each enemy picture was last drawn, so the dark zone can draw it again over the darkness
const lined = new WeakMap(), lineById = new Map();   // enemy -> eased place; id -> what was last drawn (for its wreck)
const nearRear = (e) => FXF.nearK(e.x, (D.ENEMIES[e.type] && D.ENEMIES[e.type].w) || e.w, D.FIELD.carRightX);
const FLY_LANES = [[0, 0], [48, -42], [-34, 38], [58, 6], [6, -44], [-42, -4]], flyLane = new WeakMap();
let flySeq = 0;
function laneOf(e) {
  let n = flyLane.get(e);
  if (n === undefined) { n = flySeq++ % FLY_LANES.length; flyLane.set(e, n); }
  return FLY_LANES[n];
}
function spreadOf(e) {
  const s = C.crowdOffset(e), q = lined.get(e);
  if (e.pat) return s;   // 표식이 붙은 적은 줄 세우지 않는다: 표식(mark.js)과 그림이 같은 자리에 있게
  if (!q && e.type === 'flyer' && s.dy === 0) { const l = laneOf(e); return { dx: s.dx + Math.round(l[0] * 0.6), dy: Math.round(l[1] * 0.6) }; }   // drones hang in the air as a tight stack too
  if (!q) return s;
  return FXF.linePlace(e.type, s, q, nearRear(e));
}
const rankOf = (e) => { const q = lined.get(e); return q ? q.rank : 0; };
function lineUp(b) {
  chilledNow = 0; for (const e of b.enemies) if (!e.dead && e.chillT > 0) chilledNow++;
  const count = {}, flyers = [];
  lineById.clear();
  const piled = new Map(), seats = {};   // fix-3: piles are ranked by where they stand, not by list order
  b.enemies.filter((e) => !e.dead && e.st !== 'deck' && FXF.piles(e)).sort(FXF.pileOrder)
    .forEach((e) => { const n = seats[e.type] | 0; piled.set(e, n); seats[e.type] = n + 1; });
  for (const e of b.enemies) {
    if (e.dead || e.st === 'deck' || !FXF.lineSpot(e.type, 0) || (FXF.LINE.pile[e.type] && !FXF.piles(e))) { lined.delete(e); continue; }
    const rank = piled.has(e) ? piled.get(e) : count[e.type] | 0, goal = FXF.lineSpot(e.type, rank);
    count[e.type] = (count[e.type] | 0) + 1;
    if (FXF.LINE.pile[e.type]) goal.dim *= nearRear(e);   // fix-3: the shade comes on only as they pile up
    if (e.kind === 'ground' && flyers.some((f) => FXF.covers(f, e.x + goal.dx * nearRear(e), e.w))) goal.dim = Math.max(goal.dim, FXF.LINE.under);
    const q = FXF.lineEase(lined.get(e), goal, b.time);
    q.rank = rank; lined.set(e, q);
    const off = spreadOf(e);
    lineById.set(e.id, off);
    if (e.type === 'glider') flyers.push({ x: e.x + off.dx, w: e.w });
  }
  for (const e of b.enemies) {
    const q = lined.get(e);
    if (!q || e.kind !== 'ground' || q.dim >= FXF.LINE.under) continue;
    if (flyers.some((f) => FXF.covers(f, e.x + q.dx * nearRear(e), e.w))) q.dim = FXF.LINE.under;
  }
}
function footStep(b, e, dust, pitch) {
  let r = footPh.get(e);
  if (!r) {
    const ph = (e.id * 0.61803398875) % 1;
    r = { ph: ph, d: (e.id * 7) % 25, t: b.time, n: Math.floor(ph * 2), rate: 0.94 + ((e.id * 0.754877666) % 1) * 0.12 };
    footPh.set(e, r);
  }
  const dt = b.time - r.t; r.t = b.time;
  if (dt > 0 && dt < 0.2) {
    const ground = groundAtY(e.y), rel = ground > 0 ? ground + Math.abs(e.vx || 0) : 0;
    const gait = FOOT_GAIT[e.type], scale = e.scale > 1 ? e.scale : 1;
    const charge = gait && e.pat && e.pat.state === 'charge' ? 1.2 : 1;
    const run = e.runK > 0 && D.FIELD.runIn ? 1 + D.FIELD.runIn.cadence * e.runK : 1;
    const hz = gait ? Math.min(rel / (gait.stride * scale), gait.maxHz * charge / 1.06) * r.rate * run : 0;
    r.ph += dt * hz;
    if (pitch) r.d += Math.min(dt * rel * run / (e.scale > 1 ? e.scale : 1), pitch * 0.38);
    const n = Math.floor(r.ph * 2);   // two foot contacts per cycle
    if (n !== r.n) {
      r.n = n;
      if (dust && gait && !e.under && !e.riseT && ground > D.BG.foot.dustMinV && e.x > 0 && e.x < W && (b.enemies.length < 40 || rowIdx(e) === 0)) {
        const off = spreadOf(e), y = e.y + off.dy;
        BG.footDust(e.x + off.dx + gait.foot[n & 1] * scale, y, rowIdx(e), groundShare(y));
      }
    }
  }
  return r;
}
function footFrame(b, e, sh) { return Math.floor(footStep(b, e, true).ph * sh.frames) % sh.frames; }
const ROOF_STRIDE = { rat: 58, ant: 36, locust: 16, grunt: 68, runner: 72, patrol: 28 };
const roofPh = new WeakMap();
function roofFrame(b, e, sh) {
  const gait = FOOT_GAIT[e.type], scale = e.scale > 1 ? e.scale : 1;
  let r = roofPh.get(e);
  if (!r) { r = { ph: (e.id * 0.61803398875) % 1, x: e.x, t: b.time, n: -1 }; roofPh.set(e, r); }
  const dt = b.time - r.t, went = r.x - e.x; r.t = b.time; r.x = e.x;
  if (dt > 0 && dt < 0.2 && went > 0) {
    r.ph += Math.min(went / (ROOF_STRIDE[e.type] * scale), gait.maxHz * dt);
    const n = Math.floor(r.ph * 2);
    if (n !== r.n) {
      r.n = n;
      if (BG.roofDust) { const off = spreadOf(e); BG.roofDust(e.x + off.dx + gait.foot[n & 1] * scale, e.y + off.dy); }
    }
  }
  return Math.floor(r.ph * sh.frames) % sh.frames;
}
function rollCell(b, e, roll, pose, dust) {
  const block = roll.poses[pose];
  if (!block) return pose;
  const d = e.st === 'deck' ? -e.x : footStep(b, e, dust, roll.period).d;
  const k = ((Math.floor(d / (roll.period / roll.n)) % roll.n) + roll.n) % roll.n;
  return block[0] + k + (block[1] > 1 ? roll.n * (Math.floor((b.time + e.id * 0.7) * roll.lampFps) & 1) : 0);
}
let tossKeg = null;
function tossBarrel() { if (!tossKeg) { tossKeg = new Image(); tossKeg.src = 'assets/enemies/drum.png'; } return tossKeg; }
function drawGateDoor(b, e, act, sx, sy, sc) {
  const c = D.MARK.gatecall, p = e.pat, k = p.state === 'call' ? Math.min(1, p.t / c.open) : 1;
  const cx = sx - 60 * sc, half = 95 * sc * k;
  if (half >= 1) {
    ctx.save(); ctx.beginPath(); ctx.rect(cx - half, sy - 162 * sc, half * 2, 108 * sc); ctx.clip();
    drawSheet(ctx, act, 0, sx, sy, { scale: sc });
    ctx.restore();
  }
  if (p.state !== 'call' || (Math.floor(b.time * 6) & 1)) return;
  ctx.save(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter';
  for (const q of [[-65, -221], [0, -226]]) {
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#ff2a1a'; ctx.beginPath(); ctx.arc(sx + q[0] * sc, sy + q[1] * sc, 15 * sc, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawEnemyArt(b, e, sh, flash) {
  const t = b.time, air = e.kind === 'air';
  const act = enemyAct(e), step = !act ? null : biteFrame != null ? [biteFrame, 0, 0] : attackPose(t, e, D.ENEMIES[e.type], act.meta);
  const anim = air || enemyMoving(e) || e.mode === 'attack';
  const synced = anim && bgOn() && e.kind === 'ground' && e.st === 'walk' && e.mode === 'walk';
  const meta = (step ? act : sh).meta, roll = meta && meta.roll;
  const mp = MV && (e.pat || e.intro > 0) ? MV.markSheet(e, function (n) { return enemyAct({ type: n }); }, t) : null;   // 큰 공격 전용 그림이 있으면 그걸로
  if (mp && e.pat && synced && FOOT_GAIT[e.type] && e.pat.state === 'charge') {
    const m = mp.it.meta, run = m.acts.charge, glow = m.glow;
    const ph = footStep(b, e, true).ph;
    const list = glow ? ((Math.floor(e.pat.blink) & 1) === 0 ? glow.bright : glow.dim) : null;
    mp.fr = list ? list[Math.floor(ph * list.length) % list.length] : run[0] + Math.floor(ph * run[1]) % run[1];
  }
  const curl = e.curlT > 0 && e.st === 'walk' && !mp && !step ? enemyAct({ type: e.type + '_curl' }) : null;
  const curlAt = curl ? C.curlFrame(D.ENEMIES[e.type].curl, e.curlT) : 0;
  const fr = curl ? curlAt : mp ? mp.fr : roll ? rollCell(b, e, roll, step ? step[0] : 0, synced)
    : step ? step[0] : synced && FOOT_GAIT[e.type] ? footFrame(b, e, sh)
    : anim && e.st === 'deck' && e.mode === 'walk' && ROOF_STRIDE[e.type] ? roofFrame(b, e, sh) : anim ? Math.floor((t + e.id * 0.137) * sh.fps) % sh.frames : 0;
  let ang = 0;
  if (e.type === 'swift' && !step) {
    const sp = Math.hypot(e.vx || 0, e.vy || 0);
    if (sp > 1) { ang = Math.atan2(e.vy, e.vx) - Math.PI; while (ang < -Math.PI) ang += Math.PI * 2; ang = clamp(ang, -0.6, 0.6); }
  } else if (e.mode === 'dive' && !step) ang = -0.5;
  const burning = e.burn && e.burn.t > 0;
  const o = { flash: false, scale: mp && mp.scale ? mp.scale : e.scale > 1 ? e.scale : 1, fire: burning ? 0.62 + 0.16 * Math.sin(t * 11 + e.id) : 0 };
  const glow = deckGlowA, blur = ctx.shadowBlur;
  if (ang) { ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y)); ctx.rotate(ang); }
  const dug = dugOf(e);
  const pic = curl ? curl : mp ? (e.under ? FXF.earthPic(mp.it) : mp.it) : e.under ? FXF.earthPic(step ? act : sh) : !step ? sh : e.st === 'cling' && D.ENEMIES[e.type].reachUp ? FXF.reachSheet(act, D.ENEMIES[e.type].reachUp) : act, ox = step && !mp ? step[2] * o.scale : 0, oy = step && !mp ? (step[3] || 0) * o.scale : 0;
  const sink = dug > 0 && !e.under ? Math.round(dug * pic.ay * o.scale) : 0;
  const sx = ang ? 0 : e.x + ox, sy = ang ? 0 : e.y + oy + sink;
  if (glow && !sink) { ctx.shadowBlur = 0; stampGlow(pic, fr, sx, sy, o.scale, false, glow); }
  if (e.elite && !dug && b.weather && b.weather.type === 'sand') stampEdge(pic, fr, sx, sy, o.scale);
  const rising = e.riseT > 0 ? e.riseT / D.ENEMIES[e.type].burrow.riseSec : 0;
  const cut = e.under || rising > 0 || dug > 0;
  let shows = 0;   // height of a picture cut off by the ground
  let cutAt = 0;   // height the ground clip really leaves: a flame above it would float
  if (dug > 0) {
    ctx.save(); FXF.clipMound(ctx, e, o.scale, D.MARK.burrow.moundH, e.under ? 290 : null, dug, b.time);
    if (e.under) cutAt = D.MARK.burrow.moundH;   // tunnelling: only what is inside the ridge shows
  } else if (cut) {
    const def = D.ENEMIES[e.type], low = def.burrow.moundH;
    const vis = e.under ? low : low + (def.top - low) * (1 - rising), k = e.under ? 1 : rising;
    ctx.save(); FXF.clipMound(ctx, e, o.scale, low, vis, k, b.time);   // a humped ridge, not a flat cut
    shows = vis * o.scale;
    cutAt = vis * (1 - k) + low * k;
  }
  drawSheet(ctx, pic, fr, sx, sy, o);
  const layers = !air && e.st !== 'deck' ? FXF.depthLayers(pic.img, e.elite ? 0 : FXF.depthOf(e.y + C.crowdOffset(e).dy), b.zone) : [];
  const layer = function (l) {
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha *= l.a;
    drawSheet(ctx, { img: l.img, cw: pic.cw, ch: pic.ch, ax: pic.ax, ay: pic.ay }, fr, sx, sy, { scale: o.scale });
    ctx.restore();
  };
  layers.forEach(function (l, i) { if (i < layers.length - 1) layer(l); });
  const behind = lined.get(e);   // fix-2: the ones further back in a line stand in the shade, so front and back read apart
  if (behind && behind.dim > 0.01) {
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha *= behind.dim;
    drawSheet(ctx, { img: FXF.dimSheet(pic.img), cw: pic.cw, ch: pic.ch, ax: pic.ax, ay: pic.ay }, fr, sx, sy, { scale: o.scale });
    ctx.restore();
  }
  if (layers.length) layer(layers[layers.length - 1]);
  if (e.chillT > 0) {   // frost on the body itself: it thaws away with the last of the chill
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha *= 0.48 * Math.min(1, e.chillT / 0.5);
    drawSheet(ctx, { img: frostSheet(pic.img), cw: pic.cw, ch: pic.ch, ax: pic.ax, ay: pic.ay, d: pic.d }, fr, sx, sy, { scale: o.scale });
    ctx.restore();
  }
  if (e.mark && e.mark.t > 0 && gearFx.lamplit() === e) {   // 12-24 E-r2: the lamp's light brightens the body it falls on
    ctx.save(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.28;
    drawSheet(ctx, pic, fr, sx, sy, { scale: o.scale });
    ctx.restore();
  }
  const wa = FXF.whiteAlpha(e, t) * flashMul();   // quality pass A: only a breath of white, the mark carries the hit
  if (wa > 0 && pic.white) {
    ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha *= wa;
    drawSheet(ctx, { img: frameCopy(pic, 'white', fr), cw: pic.cw, ch: pic.ch, ax: pic.ax, ay: pic.ay }, 0, sx, sy, { scale: o.scale });
    ctx.restore();
  }
  if (e.pat && e.pat.kind === 'gatecall' && act && !e.dead) drawGateDoor(b, e, act, sx, sy, o.scale);
  if (cut) ctx.restore();
  if (e.type === 'digworm' || dug > 0.4) FXF.drawMound(ctx, e, o.scale, b.time, wreckVx(e.y));
  enemyPose.set(e, { sh: pic, fr: fr, ang: ang, sc: o.scale, dx: 0, dy: sink, ox: ox, oy: oy, big: !!mp, vis: shows, cutAt: cutAt, eyes: curl ? D.ENEMIES[e.type].curl.eyes[curlAt] : null });
  if (glow) ctx.shadowBlur = blur;
  if (ang) ctx.restore();
  if (air && e.mode === 'hover') for (let i = 0; i < (e.bombsLeft || 0); i++) rect(Math.round(e.x - 8 + i * 7), Math.round(e.y + e.h / 2 + 3), 4, 4, '#2a2a2a');
  if (e.stone) drawRock(Math.round(e.x), Math.round(e.y + e.h / 2 + 8), { hr: D.ENEMIES[e.type].stone.hr, tx: 0 }, 0);   // the crow's stone, seen before it falls
}
function drawEnemyBody(b, e, tilt, flat) {
  const t = b.time;
  const flash = e.flash > 0;
  const esh = enemyArt(e);
  const walker = e.kind === 'ground' && e.st === 'walk';
  const col = walker ? rowColor(e.type, rowIdx(e)) : (ENEMY_COLOR[e.type] || ENEMY_COLOR.grunt);
  if (e.elite) drawEliteGlow(e);
  if (esh) {
    drawEnemyArt(b, e, esh, flash);
  } else if (e.type === 'rat') {
    drawRat(b, e, flash, col);
  } else if (e.type === 'beetle') {
    drawBeetle(b, e, flash, col);
  } else if (e.type === 'swift') {
    drawSwift(b, e, flash, col);
  } else if (e.kind === 'ground') {
    const phase = enemyMoving(e) ? t * (e.type === 'runner' ? 16 : 9) + e.id : 0;
    if (e.type === 'runner') {
      ctx.save(); ctx.translate(e.x, e.y); ctx.transform(1, 0, -0.18, 1, 0, 0);
      drawPerson(0, 0, e.h, flash ? '#fff' : col, flash ? '#fff' : '#7b4a25', flash, phase, false);
      ctx.restore();
    } else {
      drawPerson(e.x, e.y, e.h, flash ? '#fff' : col, flash ? '#fff' : '#6d332b', flash, phase, false);
      rect(e.x - e.w / 2 - 3, e.y - e.h * 0.75, 5, e.h * 0.42, flash ? '#fff' : '#7c3b33');
    }
    if (e.mode === 'attack') {
      const sw = Math.sin(t * 14 + e.id) * 6;
      rect(e.x - e.w / 2 - 8 + sw, e.y - e.h * 0.62, 10, 4, flash ? '#fff' : '#d9d2c4');
    }
  } else {
    const dive = e.mode === 'dive';
    ctx.save(); ctx.translate(e.x, e.y);
    if (dive) ctx.rotate(-0.5);
    ctx.fillStyle = flash ? '#fff' : dive ? '#c85a5a' : col;
    ctx.beginPath(); ctx.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#ffe48a';
    ctx.fillRect(-e.w / 2 + 4, -2, 6, 4);
    ctx.strokeStyle = 'rgba(230,230,240,0.8)'; ctx.lineWidth = 2;
    const rw = Math.abs(Math.sin(t * 40 + e.id)) * 18 + 4;
    ctx.beginPath(); ctx.moveTo(-rw, -e.h / 2 - 5); ctx.lineTo(rw, -e.h / 2 - 5); ctx.stroke();
    ctx.restore();
    if (e.mode === 'hover') for (let i = 0; i < (e.bombsLeft || 0); i++) rect(e.x - 8 + i * 7, e.y + e.h / 2 + 14, 4, 4, '#2a2a2a');
  }
  let st = hpSeen.get(e);   // v0.9a: when was it last hit (draw side only)
  if (!st) hpSeen.set(e, st = { hp: e.maxHp, at: -9 });
  if (e.hp < st.hp) st.at = b.time;
  st.hp = e.hp;
  if (flat) { ctx.save(); ctx.setTransform(flat); }
  if (tilt) {   // the body is drawn turned: the bar and the mark over it stay level, clear of the raised side
    const cy = picTop(e);
    ctx.save(); ctx.translate(e.x, cy); ctx.rotate(-tilt); ctx.translate(-e.x, -cy - Math.round(e.w * 0.35 * Math.abs(Math.sin(tilt))));
  }
  if (hungBar) { ctx.save(); ctx.translate(Math.round(hungBar.x), Math.round(hungBar.y)); }
  if (C.hpBarOn(e, b.time - st.at) && !(e.intro > 0) && !(e.under && e.pat)) {
    const top = headTop(b, e) - 11;   // the 5 px bar ends 6 px above the picture
    if (e.burn && e.burn.t > 0 && ctx.getTransform) lateBar = { top: top, m: ctx.getTransform() };
    else enemyBar(e, top);
    if (barBase) noteDarkBar(e, top);
  } else darkBarAt.delete(e);
  if (e.hooked) {   // the chain that can be shot, over the hook
    const r = D.ENEMIES[e.type].hook.rect;
    bar(e.x + r[0], e.y + r[2] - 8, r[1] - r[0], 5, e.chainHp / e.chainMax, '#ffd27a');
  }
  if (e.elite) { if (lateBar) lateBar.mark = true; else drawEliteMark(b, e); }   // burning: after the flames, with the bar
  if (hungBar) ctx.restore();
  if (tilt) ctx.restore();
  if (flat) ctx.restore();
}

const plateSt = new WeakMap(), plateVar = new WeakMap();
function plateVariant(pic, kind) {   // 'd1'|'d2' darker, 'w' white flash: a copy of the picture with only its own pixels tinted
  let m = plateVar.get(pic);
  if (!m) { m = {}; plateVar.set(pic, m); }
  let c = m[kind];
  if (c) return c;
  const n = dotsOf(pic.img);
  c = document.createElement('canvas'); c.width = pic.w * n; c.height = pic.h * n; c.dots = n;
  const cx = c.getContext('2d');
  cx.drawImage(pic.img, 0, 0);
  cx.globalCompositeOperation = 'source-atop';
  cx.fillStyle = kind === 'w' ? '#ffffff' : kind === 'd1' ? 'rgba(10,12,16,0.18)' : 'rgba(10,12,16,0.32)';
  cx.fillRect(0, 0, c.width, c.height);
  m[kind] = c;
  return c;
}
function mendSpot() {
  const b = battle;
  if (!b || !b.wall || b.wall.hp <= 0) return null;
  let j = -1, worst = 1;
  if (b.fenceRegen > 0 && b.fence) b.fence.layers.forEach(function (l, i) { if (l.hp > 0 && l.hp < l.max && l.hp / l.max < worst) { worst = l.hp / l.max; j = i; } });
  if (j >= 0) return { x: plateLeftOf(b.fence.layers.length, j) + 16, y: plateTop() + 26 + Math.round(carBob(0)), plate: true };
  if (b.regen > 0 && b.wall.hp < b.wall.max) return { x: GEO.carR - 14, y: GEO.deckY + 24 + Math.round(carBob(0)), plate: false };
  return null;
}
function plateTop() { return GEO.deckY + (D.EQUIP_FX.fencePlateTopDy != null ? D.EQUIP_FX.fencePlateTopDy : -34); }   // railing top line
function plateLeftOf(n, i) {   // left edge of the plate i of n (0 = outermost)
  const FXX = D.EQUIP_FX, step = n <= 1 ? 0 : Math.min(FXX.fenceStep, FXX.fenceSpread / (n - 1));
  return GEO.carR + FXX.fencePlateDx + step * (n - 1 - i);
}
const platePics = new WeakMap();
function platePic(r, base) {
  const im = A.img['gear_parts/barrier' + (r >= 2 / 3 ? '' : r >= 1 / 3 ? '_dented' : '_broken')];
  if (!base || !im) return base;
  let p = platePics.get(im);
  if (!p) { p = Object.assign({}, base, { img: im }); platePics.set(im, p); }
  return p;
}
const PLATE_IN = 0.3, PLATE_NEAR = 60;
function drawIncomingPlate(b) {
  const f = b.fence, base = artOf('proj/barrier');
  if (!f || !base) return;
  let yardN = 0;
  for (const l of f.layers) if (l.yard) yardN++;
  const n = f.layers.length, tx = plateLeftOf(n + 1, yardN), top = plateTop(), out = n - yardN;
  for (const lb of b.lobs || []) {
    if (lb.kind !== 'barrier') continue;
    const k = 1 - lb.t / Math.min(PLATE_IN, lb.dur);
    if (!(k > 0)) continue;
    const e = k >= 1 ? 1 : k * (2 - k), pic = platePic(1, base);
    let x = tx, y = top;
    ctx.save(); ctx.beginPath();
    if (tx - lb.x0 <= PLATE_NEAR) {          // out of the press face (lb.x0: the machine's mouth)
      x = lerp(lb.x0 - base.w, tx, e);
      ctx.rect(lb.x0, top - 4, tx + base.w - lb.x0 + 4, base.h + 8);
    } else {                                 // up from below, its foot stays where it will stand
      y = top + (1 - e) * base.h;
      ctx.rect(tx - 2, top - 4, base.w + 4, base.h + 4);
    }
    ctx.clip();
    put(ctx, out > 0 ? plateVariant(pic, out > 1 ? 'd2' : 'd1') : pic.img, Math.round(x), Math.round(y));
    ctx.restore();
  }
}
function drawRearShield(b) {
  const f = b.fence;
  if (f) drawIncomingPlate(b);
  if (!f || !f.layers || !f.layers.length) return;
  const FXX = D.EQUIP_FX, base = artOf('proj/barrier'), n = f.layers.length, top = plateTop(), now = b.time;
  const pw = base ? base.w : FXX.fencePlateW, ph = base ? base.h : 73, jolt = gearFx.jolt();   // a blow moves the wall a dot or two
  for (let i = 0; i < n; i++) {
    const ly = f.layers[i];
    if (!ly || !(ly.hp > 0)) continue;
    let st = plateSt.get(ly);
    const tx = plateLeftOf(n, i);
    if (!st) { st = { born: now < 0.1 ? -9 : now, x: tx, hp: ly.hp, hitT: -9, flT: -9, last: now }; plateSt.set(ly, st); }   // it has already slid in (drawIncomingPlate)
    const age = now - st.born, dtp = Math.max(0, now - st.last); st.last = now;
    if (ly.hp < st.hp - 0.01) { st.hitT = now; if (now - st.flT > 0.3) st.flT = now; }   // flash at most every 0.3 s: a plate under steady scraping would stay white otherwise
    st.hp = ly.hp;
    st.x += (tx - st.x) * Math.min(1, dtp / 0.08);                          // others glide to their new place
    const shakeY = age < 0.04 ? 2 : age < 0.1 ? 1 : 0;                      // "clank": 2 px, then 1 px, as it arrives
    const x0 = Math.round(st.x), x = x0 + jolt, y = top + shakeY, r = clamp(ly.hp / (ly.max || ly.hp), 0, 1), out = n - 1 - i;
    const pic = platePic(r, base);
    if (pic) {
      put(ctx, out > 0 ? plateVariant(pic, out > 1 ? 'd2' : 'd1') : pic.img, x, y);
      if (now - st.flT < 0.06) { ctx.globalAlpha = 0.65; put(ctx, plateVariant(pic, 'w'), x, y); ctx.globalAlpha = 1; }
    } else {
      rect(x, y, pw, ph, now - st.flT < 0.06 ? '#fff' : (r > 0.5 ? '#8c93a0' : '#b3856a'));
      rect(x, y, 4, ph, '#3d424c'); rect(x, y + 28, pw, 14, '#c9a83a');
    }
    if (now - st.hitT < (FXX.fenceHpBarSec || 1.5)) bar(x0 - 1, y - 9, pw + 2, 4, r, '#d9b46a');   // hp bar only just after a hit
  }
}
function spawnPlatePiece(px, bobY) {
  const top = plateTop() + bobY;
  fx.fencePcs.push({ x: px - 16, y: top + 72, vy: 40, vx: 20, ang: 0, vang: 2.2, t: 0, landed: false });
  if (fx.fencePcs.length > 8) fx.fencePcs.shift();
}
function groundVx() { return groundAtY(F.groundY); }
function updatePlatePieces(dt) {
  const gv = groundVx();
  for (const q of fx.fencePcs) {
    q.t += dt;
    if (!q.landed) {
      q.vy += 1500 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.ang = Math.min(1.45, q.ang + q.vang * dt);
      if (q.y >= F.groundY) { q.y = F.groundY; q.landed = true; q.ang = 1.45; sfx('bump'); }
    } else { q.x += gv * dt; q.ang = 1.45 + Math.sin(q.t * 9) * 0.06 * Math.min(1, gv / 200); }
  }
  fx.fencePcs = fx.fencePcs.filter(function (q) { return q.t < 2.4 && q.x < W + 40; });
}
function drawPlatePieces() {
  const pic = platePic(0, artOf('proj/barrier'));   // what broke off is the wrecked plate
  for (const q of fx.fencePcs) {
    const al = q.t > 1.9 ? clamp(1 - (q.t - 1.9) / 0.5, 0, 1) : 1;
    ctx.globalAlpha = al;
    if (pic && window.I4PIXELFX && window.I4PIXELFX.turned(ctx, pic, q.x + 16, q.y, q.ang)) { /* cached dot orientation */ }
    else if (pic) drawSingle(ctx, pic, q.x + 16, q.y, q.ang);
    else { ctx.save(); ctx.translate(q.x + 16, q.y); ctx.rotate(q.ang); rect(-16, -72, 33, 73, '#8c93a0'); ctx.restore(); }
    ctx.globalAlpha = 1;
  }
}
const MINE_DROP = { hop: 0.08, hopH: 6, arcH: 48, shade: 1.3 };   // the flight time itself comes from the rules (mi.fly)
function drawTowMines(b) {
  const list = b.towMines;
  if (!list || !list.length) return;
  for (const mi of list) {
    if (!mi || mi.dead) continue;
    const my = (mi.y != null && mi.y <= F.groundY + 2 && mi.y > GEO.deckY) ? mi.y : F.groundY;
    const age = mi.age != null ? mi.age : 9;   // rules: below 0 while in the air (-fly..0), 0 = touches the ground and starts arming
    let px = mi.x, py = my;   // py = the mine's bottom
    if (age < 0) {            // thrown from the dropper: a parabola that lands where the rules put it (which keeps drifting)
      const u = clamp(1 + age / (mi.fly || 0.35), 0, 1), mz = B.muzzleOfTail('mine', b), sx = mz.x, sy = mz.y;
      px = sx + (mi.x - sx) * u; py = sy + (my - sy) * u - 4 * MINE_DROP.arcH * u * (1 - u);
    } else if (age < MINE_DROP.hop) {           // one bounce, then it lies
      const u = age / MINE_DROP.hop;
      py = my - 4 * MINE_DROP.hopH * u * (1 - u);
    }
    const minePic = artOf('proj/mine');   // the mine picture; boxes stay as the no-art fallback
    const up = clamp((my - py) / 90, 0, 1);   // how far off the ground it is drawn right now
    const S = SHOT_SCALE.mine, armed = age >= (mi.arm != null ? mi.arm : 0.25);
    FXF.drawShadow(ctx, Math.round(px), my + 1, (minePic ? minePic.w : 26) * S * MINE_DROP.shade * (1 - 0.45 * up), 1 - 0.55 * up);
    if (age >= MINE_DROP.hop) {   // our yellow ring on the gravel round it
      ctx.save(); ctx.globalAlpha = armed ? 0.85 : 0.45;
      ctx.lineWidth = 4; ctx.strokeStyle = '#3a2410'; ctx.beginPath(); ctx.ellipse(px, my + 1, 47, 11, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffd94a'; ctx.stroke(); ctx.restore();
    }
    if (age < 0) {   // still flying: the same yellow streak as the other thrown things
      const u = clamp(1 + age / (mi.fly || 0.35), 0, 1), mz = B.muzzleOfTail('mine', b), pts = [];
      for (let k = 6; k >= 0; k--) { const v = Math.max(0, u - k * 0.05); pts.push({ x: mz.x + (mi.x - mz.x) * v, y: mz.y + (my - mz.y) * v - 4 * MINE_DROP.arcH * v * (1 - v) - 10, at: -k * 0.03 }); }
      shotStreak(ctx, pts, 0, 0.21, 9);
    }
    if (minePic) { const big = ringedPic(minePic.img, S, 0, 0, widthOf(minePic.img), heightOf(minePic.img), age >= 0); put(ctx, big, Math.round(px - minePic.ax * S - 3), Math.round(py - minePic.ay * S - 3)); }
    else {
      rect(px - 13, py - 9, 26, 9, '#5a5446');
      rect(px - 9, py - 13, 18, 4, '#6e6656');
      rect(px - 13, py - 9, 26, 1, '#7a725e');
    }
    if (age >= MINE_DROP.hop) {   // the small red light (on the top of the mine)
      const arming = age < (mi.arm != null ? mi.arm : 0.25);
      const on = arming ? Math.floor(b.time * 14) % 2 === 0 : Math.floor(b.time * 1.6) % 2 === 0;
      const ly = Math.round(py - (minePic ? minePic.h * S : 13) - 1);
      if (on) { ctx.fillStyle = '#ffd94a'; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(px, ly + 2, 12, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#3a2410'; ctx.beginPath(); ctx.arc(px, ly + 2, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffe36a'; ctx.beginPath(); ctx.arc(px, ly + 2, 4.5, 0, Math.PI * 2); ctx.fill(); rect(px - 2, ly, 2, 2, '#ffffff'); }
    }
  }
}

function drawDeckMarks(b, bobY) {
  ctx.save(); ctx.translate(0, bobY);
  for (const bo of b.bombs) {
    const ty = bo.ty != null ? bo.ty : GEO.deckY;
    drawWarnRing(bo.tx, ty, bo.r || D.BOMB.warnR, clamp(bo.shot ? bo.age / bo.flight : bo.y / ty, 0, 1), b.time);
  }
  drawShells(b);
  ctx.restore();
  if (b.drag > 0.001) text(T('hud.drag').replace('{n}', Math.round(b.drag * 100)), GEO.carR + 66, GEO.deckY - 40 + bobY, 20, '#ff9c8f', 'center', true);   // above the dogs biting the rear end and their bars
}
function drawRock(x, y, bo, t) {
  const r = bo.hr || 16, a = t * 5 + bo.tx;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const pic = A.img['proj/rock_' + (r <= 12 ? 1 : 1 + Math.abs(Math.floor(bo.tx)) % 3)];
  if (pic) {
    const s = r / 16; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pic, -pic.width * s / 2, -pic.height * s / 2, pic.width * s, pic.height * s);
    ctx.restore(); return;
  }
  for (const [k, color] of [[1.18, '#1c1214'], [1, '#8a6046'], [0.55, '#b4865c']]) {
    ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const q = i / 7 * Math.PI * 2, d = r * k * (i % 2 ? 0.78 : 1), ox = k < 1 ? -r * 0.2 : 0, oy = k < 1 ? -r * 0.2 : 0;
      ctx[i ? 'lineTo' : 'moveTo'](ox + Math.cos(q) * d, oy + Math.sin(q) * d);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawFlyingBomb(b, bo, bobY) {
  const ty = bo.ty != null ? bo.ty : GEO.deckY;
  if (bo.shot) { drawLobbed(bo, bobY, b.time); return; }   // a bike's lobbed shot: drawn where the bullets find it
  const g = bo.g || D.BOMB.gravity, dyLeft = Math.max(0, ty - bo.y);
  const tLeft = (Math.sqrt(bo.vy * bo.vy + 2 * g * dyLeft) - bo.vy) / g;
  const bx = bo.tx != null ? bo.tx - bo.vx * tLeft : bo.x, by = bo.y - D.BOMB.r + bobY;
  if (bo.rock) drawRock(bx, by, bo, b.time); else drawBomb(bx, by, Math.floor(b.time * 12) % 2 === 0);
}
function drawShots(b, bobY) {
  for (const bo of b.bombs) drawFlyingBomb(b, bo, bobY);
  gearFx.drawRopeFront();   // the harpoon line over the crowd, and the spear on its end
  drawBullets(b, false);
  ctx.save(); ctx.beginPath(); ctx.rect(GEO.carR, 0, W - GEO.carR, H); ctx.clip(); drawBullets(b, true); ctx.restore();
  if (climbMsg.t > 0) {
    const a = clamp(climbMsg.t / 0.5, 0, 1);
    ctx.globalAlpha = a;
    const y = climbMsg.y - (1 - climbMsg.t / LBL.climbLife) * 24;
    text(LBL.climb, clamp(climbMsg.x, 90, W - 90), y, 32, '#ff9c8f', 'center', true);
    ctx.globalAlpha = 1;
  }
}

function manShot(bu) { const o = bu.owner; return o !== 'boss' && !(typeof o === 'string' && o.indexOf('eq:') === 0); }
function drawManShots(b) {   // the half inside the car: called before the gear layer
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, GEO.carR, H); ctx.clip(); drawBullets(b, true); ctx.restore();
}

function drawBullets(b, people) {
  const bH = artOf('proj/harpoon'), TR = D.TRACER;
  for (const bu of b.bullets) {
    if (manShot(bu) !== people) continue;
    if (bu.noDraw) continue;   // kit 자리: 총이 제 그림(drawFront)으로 그리는 탄(불줄기 · 쇠공 따위)
    let px = bu.x, py = bu.y, way = Math.atan2(bu.vy, bu.vx), slide = null;
    if (bu._by) { slide = roundSlide(bu); px += slide.x; py += slide.y; way += slide.a; }
    if (bu.harpoon && bH) {
      let hx = px;
      if (bu.owner === 'eq:harpoonL') {   // 12-24 (13): the launcher's picture may stand aside: its shot leaves the drawn mouth and joins the rules' line
        if (bu._ox == null) {
          const gi = b.equip.findIndex(function (q) { return q && q.id === 'harpoonL'; });
          bu._ox = bu.x; bu._oy = bu.y; bu._dx = gi < 0 ? 0 : gearSpotOf('harpoonL', gi).dx;
        }
        hx += bu._dx * Math.max(0, 1 - Math.hypot(bu.x - bu._ox, bu.y - bu._oy) / TR.blend);
      }
      drawTip(ctx, bH, hx, py, way, null); continue;
    }
    if (A.on && bu.gun === 'harpoon' && bu.owner === 'hero') { gearFx.drawDart(px, py, way, bu.burn ? FIRE_COLOR : bu.crit ? CRIT_COLOR : bu.ammo ? D.AMMO[bu.ammo].color : null); continue; }
    if (A.on) {   // v0.7.5: bullets are drawn in code (art off = the old lines below)
      const ux = Math.cos(way), uy = Math.sin(way);
      let bx = px, by = py;
      if (bu.owner === 'eq:turret') {   // the rules start it at the machine spot: slide it from the real gear muzzle onto its line over the first TR.blend px
        if (bu._ox == null) { const gm = gearMuzzlePos('turret'); bu._ox = bu.x; bu._oy = bu.y; bu._dx = gm ? gm.x - bu.x : 0; bu._dy = gm ? gm.y - bu.y : 0; }
        const kk = Math.max(0, 1 - Math.hypot(bu.x - bu._ox, bu.y - bu._oy) / TR.blend); bx += bu._dx * kk; by += bu._dy * kk;
      }
      const big = bu.owner === 'sniper' || bu.gun === 'rifle' || bu.gun === 'sniper' || bu.gun === 'launcher' || bu.owner === 'boss';
      const col = bu.burn ? FIRE_COLOR : bu.crit ? CRIT_COLOR : bu.ammo ? D.AMMO[bu.ammo].color : bu.owner === 'boss' ? '#ff9a7a' : ownerColor(bu.owner);
      const full = big ? TR.tailLong : bu.gun === 'shotgun' ? TR.tailShort : TR.tailMid;
      const st = slide ? roundStreak(bu, slide, full) : { ux: ux, uy: uy, len: tracerTail(bu, bx, by, full) };
      drawTracer(bx, by, st.ux, st.uy, st.len, col, big, bu.gun === 'shotgun' || bu.owner === 'gunner');
      continue;
    }
    const tail = FEEL.tracer * (bu.owner === 'sniper' ? 1.6 : bu.harpoon ? 0.5 : 1);
    ctx.strokeStyle = bu.burn ? FIRE_COLOR : bu.crit ? CRIT_COLOR : bu.ammo ? D.AMMO[bu.ammo].color : ownerColor(bu.owner);
    ctx.lineWidth = bu.harpoon ? 5 : bu.owner === 'sniper' ? 3 : bu.owner === 'gunner' ? 1.5 : bu.gun === 'rifle' || bu.gun === 'sniper' || bu.gun === 'harpoon' ? 3 : 2;
    ctx.beginPath(); ctx.moveTo(bu.x - bu.vx * tail, bu.y - bu.vy * tail); ctx.lineTo(bu.x, bu.y); ctx.stroke();
    if (bu.harpoon) { ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.arc(bu.x, bu.y, 4, 0, Math.PI * 2); ctx.fill(); }
  }
}
function drawWorld(b) {
  const bobY = carBob(0), crewY = crewBob();
  drawPuddles(b);
  drawTowMines(b);
  drawDeckMarks(b, bobY);
  gearFx.drawScorch();   // burnt ground under a fresh blast
  const raid = !!b.boss && behindPeople(b.boss);
  if (raid) drawBoss(b);
  gearFx.drawRope();   // 12-23: the harpoon line runs behind the people, never across a face (the harpoon head itself is a shot, drawn in front)
  ctx.save(); ctx.translate(0, crewY); drawComps(b); ctx.restore();
  const rising = wormRising(b);
  if (!raid && !rising) drawBoss(b);
  const en = b.enemies;
  lineUp(b);
  if (SV) SV.drawGround(ctx, b, groundVx());   // 그을음 · 내리쳐 패인 땅
  drawKit('drawBack', b);
  for (let r = 2; r >= 0; r--) {
    if (r === 1) drawSandBehind(b);   // the far streaks pass between the walking rows
    drawWrecks(r);
    drawWalkers(b, r);
  }
  en.filter((e) => e.kind === 'ground' && e.st === 'cling').sort((p, q) => rankOf(q) - rankOf(p) || spreadOf(p).dy - spreadOf(q).dy || p.id - q.id).forEach((e) => drawEnemy(b, e));
  if (bgOn()) BG.drawFootDust('roof', b.zone === 'home');
  en.filter((e) => !(e.kind === 'ground' && (e.st === 'walk' || e.st === 'cling'))).sort((p, q) => rankOf(q) - rankOf(p)).forEach((e) => drawEnemy(b, e));   // the back of a line first
  if (rising) drawBoss(b);
  drawArriveGhosts();
  drawStatusMarks(b); drawLampMarks(b);
  drawVeils(b);
  drawMags();   // v0.7.6.1: the dropped magazine / shell falls BEHIND her (it used to be drawn over her legs)
  ctx.save(); ctx.translate(0, crewY); drawHero(b); ctx.restore();
  drawManShots(b); drawManFx();   // fix-3 E3 / fix-4 (7): their shots, muzzle flash and shells, under the gear like them
  ctx.save(); ctx.translate(0, bobY); drawRearShield(b); if (artOf(D.ART.tailcar)) drawGearArt(b); ctx.restore();
  drawLampLight(b);   // one piece, in front of the gear (paintLampCover thins it over the gear and keeps it off the people)
  drawPlatePieces();
  drawShots(b, bobY);
  drawBossSign(b, bobY);
}
function drawBossSign(b, bobY) {
  if (!b.boss) return;
  if (bossKind(b.boss) === 'digger') I4DIGGERVIEW.drawOver(ctx, b, bobY, flashMul());
  else if (bossKind(b.boss) === 'raid') window.I4RAIDVIEW && I4RAIDVIEW.drawOver(ctx, b, { flashK: flashMul(), vg: groundAtY(480) });   // 표식·미사일·포탄·포구 불·흘러가는 불길
}

const FLAME_SHAPES = [
  { w: [1.00, 0.95, 0.82, 0.64, 0.44, 0.24, 0.08], lean: [0, 0, 0, 1, 1, 2, 2] },
  { w: [1.00, 0.90, 0.80, 0.70, 0.52, 0.30, 0.10], lean: [0, 0, -1, -1, -2, -2, -2] },
  { w: [1.00, 0.96, 0.86, 0.60, 0.46, 0.28, 0.12], lean: [0, 1, 1, 0, -1, -1, 0] },
  { w: [0.96, 1.00, 0.80, 0.66, 0.40, 0.26, 0.06], lean: [0, 0, 1, 2, 2, 3, 3] },
  { w: [1.00, 0.88, 0.84, 0.56, 0.50, 0.22, 0.10], lean: [0, -1, -1, -2, -1, 0, 1] },
];
const FLAME_COLORS = ['#9c2418', '#f0802a', '#ffd75a'];   // outer dark red / orange / yellow core
const FLAME_HOT = '#fff1bd';
const flameCache = new Map();
function flameSprite(shape, h, w) {
  const key = shape * 100000 + h * 100 + w;
  let c = flameCache.get(key); if (c) return c;
  const pad = 6, cw = (w + pad * 2) * 2, rows = h * 2;
  c = document.createElement('canvas'); c.width = cw; c.height = rows + 2;
  const x = c.getContext('2d'), sh = FLAME_SHAPES[shape], side = shape % 2 ? 1 : -1;
  const interp = function (arr, t) { const f = t * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f)); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); };
  const row = function (mid, half, r) { const x0 = Math.round(mid - half); x.fillRect(x0, c.height - 1 - r, Math.max(1, Math.round(mid + half) - x0), 1); };
  const LAY = [{ ws: 1, hs: 1 }, { ws: 0.8, hs: 0.86 }, { ws: 0.54, hs: 0.62 }, { ws: 0.24, hs: 0.34 }];
  for (let li = 0; li < 4; li++) {
    x.fillStyle = li < 3 ? FLAME_COLORS[li] : FLAME_HOT;
    const nr = Math.max(2, Math.round(rows * LAY[li].hs));
    const mid = function (t) { return cw / 2 + interp(sh.lean, t) * (1 + li * 0.2) * 2 + Math.sin(t * 6.3 + shape * 1.9) * t * 3; };
    for (let r = 0; r < nr; r++) {
      const t = r / (nr - 1), foot = r < 3 ? 0.7 + r * 0.1 : 1;
      row(mid(t), interp(sh.w, t) * LAY[li].ws * w * foot * (1 - t * t * t * 0.6) * (1 + 0.13 * Math.sin(t * 13 + shape * 2.1)), r);
    }
    if (li > 1) continue;
    const r0 = Math.round(rows * 0.22), r1 = Math.round(rows * (0.7 + 0.04 * (shape % 3)));
    for (let r = r0; r < r1 - li * 4; r++) {
      const u = (r - r0) / (r1 - r0), t = r / (rows - 1);
      row(mid(Math.min(1, t)) + side * w * (0.45 + 0.75 * u * u), w * 0.34 * LAY[li].ws * Math.pow(1 - u, 0.8), r);
    }
  }
  if (shape % 2 === 0) { x.fillStyle = FLAME_COLORS[1]; x.fillRect(Math.round(cw / 2 - side * w * 0.6), Math.round(c.height * 0.18), 2, 3); }   // a bit of fire that came loose
  flameCache.set(key, c); return c;
}
function drawFlame(x, yb, h, w, t, seed, a) {
  const hh = Math.max(4, Math.round(h / 2) * 2), ww = Math.max(4, Math.round(w / 2) * 2);
  const shape = Math.floor(t * 9 + seed * 1.7) % FLAME_SHAPES.length;
  const sp = flameSprite(shape < 0 ? shape + FLAME_SHAPES.length : shape, hh, ww);
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.drawImage(sp, Math.round((x - sp.width / 4) * 2) / 2, Math.round((yb - sp.height / 2) * 2) / 2, sp.width / 2, sp.height / 2);
  ctx.globalAlpha = 1;
}
function drawEmbers(x, yb, span, rise, t, seed, n, a) {
  for (let i = 0; i < n * 2; i++) {
    const u = (t * 0.9 + i / (n * 2) + seed * 0.37) % 1;
    const ex = Math.round((x + Math.sin((seed + i) * 2.3 + u * 5) * span * 0.5) * 2) / 2, ey = Math.round((yb - u * rise) * 2) / 2;
    ctx.globalAlpha = clamp(a * (1 - u) * 1.3, 0, 1);
    ctx.fillStyle = u < 0.5 ? '#ffd75a' : '#f0802a';
    ctx.fillRect(ex, ey, 1, 1);
    ctx.fillStyle = u < 0.5 ? '#f0802a' : '#9c2418';
    ctx.fillRect(ex, ey + 1, 0.5, 1.5);
  }
  ctx.globalAlpha = 1;
}
function drawFlameGlow(x, y, rx, a) {
  ctx.fillStyle = 'rgba(255,140,40,' + (0.10 * a).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(Math.round(x), y, rx, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,60,' + (0.12 * a).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(Math.round(x), y, rx * 0.6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
}

const OIL_TAIL = 0.5;
function drawOilStrip(b, p) {
  const tail = p.t < OIL_TAIL;                                   // spraying stopped: only the leftover trail
  const ft = tail ? clamp(p.t / OIL_TAIL, 0, 1) : 1;             // 1 -> 0 over the last half second
  const drift = tail ? p.drift || 0 : 0;   // the leftover trail moves away with the ground (battle.js adds up the distance and burns in the same place)
  const x0 = p.x - p.half + drift, x1 = p.x + p.half + drift, W2 = p.half * 2;
  const opic = artOf('proj/oil_puddle');
  const scroll = fx.oilScroll || 0;
  const envAt = function (u) { return (u < 0.06 ? u / 0.06 : 1) * (u < 0.5 ? 1 : 1 - 0.85 * (u - 0.5) / 0.5); };   // soft near edge, fading far end
  const clipL = Math.max(x0, GEO.carR + 2);
  if (opic) {
    const tw = opic.w, ty = F.groundY - opic.ay, SL = 6;
    for (let sx = Math.floor(clipL / SL) * SL; sx < x1; sx += SL) {
      const xa = Math.max(sx, x0, clipL), xb = Math.min(sx + SL, x1);
      if (xb <= xa) continue;
      const u = ((xa + xb) / 2 - x0) / W2, al = envAt(clamp(u, 0, 1)) * ft;
      if (al <= 0.01) continue;
      const src = (((xa - scroll) % tw) + tw) % tw, wdt = Math.min(xb - xa, tw - src);   // pattern coordinate (moves right with the ground)
      ctx.globalAlpha = al;
      putPart(ctx, opic.img, src, 0, wdt, opic.h, Math.round(xa), ty);
      if (wdt < xb - xa) putPart(ctx, opic.img, 0, 0, xb - xa - wdt, opic.h, Math.round(xa + wdt), ty);
    }
  } else {
    ctx.globalAlpha = 0.85 * ft;
    ctx.fillStyle = p.lit ? '#4a2a14' : '#2c2a22';
    ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, F.groundY, p.half, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (p.lit) {   // flames: fixed spacing along the pattern, so they slide with the ground and come out new at the near end
    const n = 7, sp = W2 / n;
    for (let i = 0; i < 26; i++) {   // 12-23: soot marks and dying coals stuck to the ground (dots, no box), sliding with it
      const pos = ((i * W2 / 26 + (i * 37) % 9 + scroll) % W2 + W2) % W2, sx = Math.round(x0 + pos), al = envAt(pos / W2) * ft;
      if (sx < clipL + 6 || al <= 0.02) continue;
      const w = 6 + 2 * ((i * 5) % 5), y = F.groundY - 3 + ((i * 7) % 8);
      ctx.globalAlpha = 0.8 * al; ctx.fillStyle = '#1c120e';
      for (let r = 0; r < 6; r++) {   // a flat ragged blot, rows one dot high
        const rw = Math.max(2, Math.round(w * [0.4, 0.72, 0.96, 1, 0.82, 0.5][r]) + ((i + r * 3) % 3) - 1);
        ctx.fillRect(sx - rw / 2 + (((i + 1) * (r + 2)) % 5 - 2) * 0.5, y - 1.5 + r * 0.5, rw, 0.5);
      }
      if (i % 3 === 0) {
        ctx.globalAlpha = al * (0.6 + 0.4 * Math.sin(b.time * 7 + i));
        ctx.fillStyle = '#c4421c'; ctx.fillRect(sx - 1.5, y - 0.5, 3, 1);
        ctx.fillStyle = '#ffb347'; ctx.fillRect(sx - 0.5, y - 0.5, 1.5, 0.5);
      }
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < n + 1; i++) {   // glow first (under the flames), then the flames, then a few embers
      const pos = ((i * sp + scroll) % W2 + W2) % W2, fx0 = x0 + pos, u = pos / W2;
      if (fx0 < clipL + 4) continue;
      drawFlameGlow(fx0, F.groundY - 1, 22, envAt(u) * ft);
    }
    const L = window.I4LICK, KIND = [1, 0, 0, 2, 0, 1, 0, 0, 2, 0, 1, 0, 0];
    for (let front = 0; L && front < 2; front++) {
      for (let i = 0; i < KIND.length; i++) {
        if ((KIND[i] === 0) !== (front === 1)) continue;
        const pos = ((i * W2 / KIND.length + (i * 53) % 11 + scroll) % W2 + W2) % W2, fx0 = x0 + pos, u = pos / W2;
        if (fx0 < clipL + 4 || fx0 > x1 - 3) continue;
        const al = envAt(u) * ft, size = Math.max(0, KIND[i] - (u > 0.72 ? 1 : 0) - (ft < 0.5 ? 1 : 0));
        ctx.globalAlpha = Math.min(1, Math.max(0.75, al) * ft);
        L.draw(ctx, fx0, F.groundY + (front ? 3 : 0) + (i * 7) % 3, size, i, b.time, i * 11, u > 0.84 ? 3 : 5);
        if (i % 4 === 0) { drawEmbers(fx0, F.groundY - 14, 12, 26, b.time, i, 2, al); }
      }
    }
  }
  ctx.globalAlpha = 1;
  if (!tail) {   // v0.9a (13): no line (it read as a wire) — separate drops leave the nozzle, stretch as they fall and splash on the ground
    const mz = gearMuzzlePos('flame') || { x: GEO.carR - 4, y: GEO.deckY + 6 + carBob(0) };
    const front = Math.max(x0, GEO.carR + 6), ty = F.groundY - 2;
    for (let i = 0; i < 9; i++) {
      const u = (b.time * 1.9 + i / 9) % 1, tx = front + 6 + (i % 3) * 11 + ((i * 37) % 5);
      if (u < 0.86) {
        const v = u / 0.86, dx = mz.x + (tx - mz.x) * v, dy = mz.y + (ty - mz.y) * v * v - 12 * Math.sin(Math.PI * v) * (1 - v);
        const h = 5 + Math.round(v * 5), px = Math.round(dx * 2) / 2, py = Math.round(dy * 2) / 2, rows = (h + 4) * 2;
        for (let r = 0; r < rows; r++) {   // a drop: thin tail, round head, dark rim, rows one dot high
          const s = r / (rows - 1), hw = s < 0.72 ? 0.5 + 2 * Math.pow(s / 0.72, 1.7) : 2.5 * Math.sqrt(1 - 0.85 * Math.pow((s - 0.72) / 0.28, 2));
          const w = Math.round(hw * 2) / 2, yy = py - h + 2 + r * 0.5;
          ctx.fillStyle = '#1a1008'; ctx.fillRect(px - w - 0.5, yy, w * 2 + 1, 0.5);
          if (w > 0.5 && r < rows - 1) { ctx.fillStyle = '#c4893a'; ctx.fillRect(px - w + 0.5, yy, w * 2 - 1, 0.5); }
        }
        ctx.fillStyle = '#ffdf9a'; ctx.fillRect(px - 1, py + 0.5, 1, 1.5);
      } else {   // splash: a flat blot that widens, two drops thrown up
        const s = (u - 0.86) / 0.14, rw = 4 + Math.round(s * 9), px = Math.round(tx), up = Math.round(3 * (1 - s));
        ctx.fillStyle = '#c4893a'; ctx.fillRect(px - rw + 2, ty, rw * 2 - 4, 0.5); ctx.fillRect(px - rw, ty + 0.5, rw * 2, 1.5); ctx.fillRect(px - rw + 1.5, ty + 2, rw * 2 - 3, 0.5);
        for (const dx2 of [-rw - 1, rw]) { ctx.fillRect(dx2 + px, ty - 3 - up, 1.5, 2); ctx.fillRect(dx2 + px + 0.5, ty - 4 - up, 0.5, 1); }
      }
    }
  }
}
function drawPuddles(b) {
  for (const p of (b.puddles || [])) { if (!p.dead) drawOilStrip(b, p); }
}
function seenBody(b, e) {
  const c = B.centerOf(e), o = { x: c.x, y: c.y, rw: (e.w || 30) / 2, rh: (e.h || 30) / 2 };
  if (e !== b.boss) { const s = spreadOf(e); o.x += s.dx; o.y += s.dy; return o; }
  const low = bossKind(e) === 'shark' ? wormGy(e) - 20 : Infinity;
  if (o.y > low) { o.rh = Math.max(16, o.rh - (o.y - low) * 0.5); o.y = low; }
  return o;
}
function drawStatusMarks(b) {
  if (b.boss && !b.boss.dead) drawBossBurn(b, b.boss);
}
function drawBurnOn(b, e) {
  const L = window.I4LICK;   // fxlick.js
  if (e.dead || !L || !e.burn || !(e.burn.t > 0)) return;
  const p = enemyArt(e) && enemyPose.get(e);   // how the body was just drawn
  if (!p) return;
  const rh = seenBody(b, e).rh, id = e.id | 0, sc = p.sc || 1;
  let size = 0;
  while (size < 3 && L.SIZES[size + 1][1] <= rh * 1.2) size++;
  if (e.burn.t < 0.7 && size > 0) size--;   // about to go out
  const spots = L.roots(p.sh, p.fr, rh < 20 ? [0.6, 0.34] : [0.54, 0.3, 0.72]);
  if (!spots) return;
  const ca = Math.cos(p.ang || 0), sa = Math.sin(p.ang || 0), h = p.hang;
  for (let i = spots.length - 1; i >= 0; i--) {   // the big one on the back last, each fire on its own frames
    const rx = spots[i][0] * sc, ry = spots[i][1] * sc;
    if (p.cutAt && -ry > p.cutAt) continue;   // that part is still under the ground
    if (p.dy > 0 && -ry < p.dy) continue;   // coming out of the ground, the whole picture sunk by dy: these spots are not out yet
    let x = e.x + p.dx + rx * ca - ry * sa, y = e.y + p.dy + rx * sa + ry * ca;
    if (h) {   // a dog hanging by its teeth: the same swing as the picture
      const ux = x - h.tx - h.x, uy = y - h.ty - h.y, c = Math.cos(h.a), s = Math.sin(h.a);
      x = h.tx + h.x + ux * c - uy * s; y = h.ty + h.y + ux * s + uy * c;
    }
    L.draw(ctx, x, y + 2, i === 0 ? 4 + size : Math.max(0, size - 1), id + i, b.time, id * 7 + i * 9, 5, 0.22);   // the one on the back a notch bigger
  }
}
const fire = (x, y, w, h, at, pipe) => ({ x: x, y: y, w: w, h: h, at: at, pipe: !!pipe });
const from = (ax, ay, list) => list.map((q) => fire(q.x - ax, q.y - ay, q.w, q.h, q.at, q.pipe));
const RAID_FIRES = from(798, 220, [
  fire(654, 286, 42, 70, 0), fire(890, 300, 42, 62, 0.05), fire(1215, 263, 46, 78, 0.15),
  fire(883, 143, 28, 58, 0.2, true), fire(1052, 336, 38, 66, 0.3), fire(716, 356, 32, 40, 0.45)]);
const DIGGER_FIRES = from(970, 312, [
  fire(1205, 196, 44, 80, 0), fire(1180, 392, 48, 84, 0.02), fire(1102, 264, 38, 68, 0.1),
  fire(1139, 86, 30, 56, 0.2, true), fire(1034, 134, 32, 48, 0.35), fire(1189, 103, 26, 44, 0.55, true)]);
function bodyFires(c) {   // 그 밖의 보스: 몸 상자 안의 몇 군데
  const at = (x, y, w, h, k) => fire(x * c.rw, y * c.rh, w, h, k);
  return [at(-0.55, -0.35, 38, 62, 0), at(0.02, -0.6, 44, 70, 0.1), at(0.5, -0.3, 34, 56, 0.25), at(-0.15, 0.3, 36, 48, 0.4), at(0.4, 0.45, 30, 42, 0.55)];
}
const bossFire = new WeakMap();   // 보스마다: 붙은 때와 구워 둔 그림
function drawBossBurn(b, e) {
  if (!window.I4BURN || !e.burn || !(e.burn.t > 0)) return;
  const kind = bossKind(e);
  let st = bossFire.get(e);
  if (!st) bossFire.set(e, st = { born: b.time, last: b.time, keep: {} });
  if (b.time - st.last > 0.25 || b.time < st.born) st.born = b.time;   // 새로 붙었다: 작게 시작한다
  st.last = b.time;
  if (kind === 'digger' && e.sink > 0) return;   // 모래 밑으로 들어간 동안은 몸이 안 보인다
  const k = Math.min(1, 0.1 + (b.time - st.born) / 2) * Math.min(1, 0.08 + e.burn.t / 1.6);   // 작게 붙어 커지고, 끝날 때 사그라든다
  let ax, ay, fires, holes;
  if (kind === 'raid') {
    const P = e.parts;
    ax = 798 + Math.round(e.dx || 0); ay = P.turret.y; fires = RAID_FIRES;   // 열차 그림과 같은 밀림(dx)을 따른다(등장할 때)
    if (e.dx > 760) return;
    holes = ['turret', 'missile', 'gun', 'furnace'].filter((id) => !P[id].dead && (id !== 'furnace' || e.door))
      .map((id) => ({ x: P[id].x - ax, y: P[id].y - ay, r: id === 'gun' ? 56 : 51 }));
  } else if (kind === 'digger') {
    const spot = I4DIGGER.spotOf(e);   // 머리가 젖혀지고 무는 동작을 약점 불빛 자리로 따라간다
    ax = spot.x; ay = spot.y; fires = DIGGER_FIRES; holes = [{ x: 0, y: 0, r: spot.r + 16 }];
  } else {
    const c = seenBody(b, e);
    ax = c.x; ay = c.y; fires = bodyFires(c); holes = [];
  }
  const low = PHONE || Math.abs(ctx.getTransform().a) < 1.5;
  window.I4BURN.drawBurn(ctx, ax, ay, { fires: fires, holes: holes, clock: b.time, k: k, seed: (e.id || 0) % 97, low: low,
    smoke: 0.9 * Math.max(0, 1 - e.burn.t / 1.6) * Math.min(1, (b.time - st.born) / 2) }, st.keep);   // 꺼질 때는 연기가 남는다
}
function drawLampMarks(b) {
  if (b.result) return;
  const list = b.enemies.slice();
  if (b.boss && !b.boss.dead) list.push(b.boss);
  const placed = [];
  for (const e of list) {
    if (e.dead || !e.mark || !(e.mark.t > 0)) continue;
    const c = seenBody(b, e), y = c.y - c.rh;
    let a = list.some(function (o) { return o !== e && !o.dead && o.mark && o.mark.t > e.mark.t + 0.05; }) ? clamp(e.mark.t / 5, 0.15, 0.6) : 1;
    if (placed.some(function (q) { return Math.abs(q.x - c.x) < 56 && Math.abs(q.y - y) < 30; })) a = Math.min(a, 0.35);   // a crowd: paler
    placed.push({ x: c.x, y: y });
    ctx.globalAlpha = a;
    gearFx.drawMark(c.x, y, b.time, '#ffe39a');
    ctx.globalAlpha = 1;
  }
}
function drawSlowMarks(b) {
  if (b.result || !b.slow || !(b.slow.t > 0)) return;
  const list = b.enemies.slice();
  if (b.boss && !b.boss.dead) list.push(b.boss);
  ctx.strokeStyle = 'rgba(170,230,160,' + (0.5 + 0.2 * Math.sin(b.time * 5)).toFixed(3) + ')';
  ctx.lineWidth = 1;
  const ringed = [];
  for (const e of list) {
    if (e.dead || e.chillT > 0) continue;   // chilled ones already show it at their feet
    const c = seenBody(b, e), x = c.x, y = c.y + c.rh, r = (e.w || 30) * 0.45;
    if (ringed.some(function (q) { return Math.abs(q.x - x) < q.r + r && Math.abs(q.y - y) < 30; })) continue;   // a herd shares rings
    ringed.push({ x: x, y: y, r: r });
    ctx.beginPath();
    ctx.ellipse(x, y, r, 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function followHeroFlash() {
  let hero = null;
  for (const list of [fx.spr, fx.flashes]) for (const f of list) {
    if (!f.follow) continue;
    let m;
    if (typeof f.follow === 'string') {
      if (!hero) { const v = visibleShotMuzzle({ who: 'hero', gun: f.follow }); if (!v) continue; hero = drawnTip.get('hero') || { x: v.x, y: v.y, a: B.heroArm(battle).picAng }; }   // v0.11d: the barrel of the frame just painted
      m = hero;
    } else m = barrelTip(f.follow);
    if (m) { f.x = m.x; f.y = m.y; }   // the place only: the flash keeps the way of the shot, not the barrel thrown up by the kick
  }
}

function drawManFx() {
  followHeroFlash();
  const boxes = fx.spr.some(function (q) { return q.man; }) ? gearBoxes(battle) : [];
  for (const q of fx.spr) {
    if (!q.man) continue;
    let top = Infinity;
    for (const bx of boxes) if (q.x >= bx.x0 - 20 && q.x <= bx.x1 + 20 && q.y >= bx.y0 - 26 && q.y <= bx.y1 && bx.y0 < top) top = bx.y0;
    if (top < Infinity) gearFx.drawLeak(q.muzzle, q.x, q.y, q.t / q.dur, q.burn, q.y - top + 32);
    gearFx.drawMuzzle(q.muzzle, q.x, q.y, q.a, q.t / q.dur, q.seed, q.burn);
  }
  drawCases(true);
}

function drawFx() {
  followHeroFlash();
  const haveMuzzle = !!artOf('fx/muzzle');
  for (const f of fx.flashes) {
    if (haveMuzzle) break;
    const s = 10 * f.big;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a);
    ctx.fillStyle = f.color || '#fff6c0';
    ctx.beginPath(); ctx.moveTo(0, -s * 0.45); ctx.lineTo(s * 1.8, 0); ctx.lineTo(0, s * 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = f.color ? 'rgba(255,120,40,0.5)' : 'rgba(255,200,90,0.5)';
    ctx.beginPath(); ctx.arc(2, 0, s * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  gearFx.drawFlame(); gearFx.drawGusts();
  if (SV && SV.drawFire && battle) SV.drawFire(ctx, battle, { vx: groundVx(), ground: D.FIELD.groundY, flash: flashMul(), sand: (x) => sandK(x, 1), glow: drawFlameGlow, embers: drawEmbers });   // 이그네아의 불은 장비의 불·폭발과 같은 겹
  gearFx.drawBooms(); gearFx.drawContacts();
  ctx.globalAlpha = 1;
  for (const bm of fx.beams) {
    const a = clamp(bm.life / bm.total, 0, 1);
    if (bm.tracer) {
      const k = 1 - a, ang = Math.atan2(bm.ty - bm.y, bm.tx - bm.x), p = Math.min(1, k * (bm.fly || 1));
      ctx.globalAlpha = a * 0.35; ctx.strokeStyle = bm.color; ctx.lineWidth = 2;
        if (window.I4PIXELFX) window.I4PIXELFX.line(ctx, bm.x, bm.y, bm.x + (bm.tx - bm.x) * p, bm.y + (bm.ty - bm.y) * p, bm.color);
        else { ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(bm.x + (bm.tx - bm.x) * p, bm.y + (bm.ty - bm.y) * p); ctx.stroke(); }
      ctx.globalAlpha = 1;
      drawTracer(bm.x + (bm.tx - bm.x) * p, bm.y + (bm.ty - bm.y) * p, Math.cos(ang), Math.sin(ang), D.TRACER.tailLong, bm.color, true, false);
      continue;
    }
    const bpic = bm.art ? artOf(bm.art) : null;
    if (bpic) {
      const k = 1 - a, ang = Math.atan2(bm.ty - bm.y, bm.tx - bm.x), len = Math.hypot(bm.tx - bm.x, bm.ty - bm.y);
      ctx.globalAlpha = a * 0.35; ctx.strokeStyle = bm.color; ctx.lineWidth = 1;
        if (!bm.tile) {
          if (window.I4PIXELFX) window.I4PIXELFX.line(ctx, bm.x, bm.y, bm.tx, bm.ty, bm.color);
          else { ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(bm.tx, bm.ty); ctx.stroke(); }
        }
      ctx.globalAlpha = 1;
      if (bm.tile) {
        ctx.globalAlpha = a;
        const step = bpic.tip ? bpic.tip[0] : bpic.w;
        for (let d = 0; d < len; d += step) drawTip(ctx, bpic, bm.x + Math.cos(ang) * (d + step), bm.y + Math.sin(ang) * (d + step), ang);
      } else {
        const p = Math.min(1, k * (bm.fly || 1));
        drawTip(ctx, bpic, bm.x + (bm.tx - bm.x) * p, bm.y + (bm.ty - bm.y) * p, ang);
      }
      continue;
    }
    ctx.globalAlpha = a; ctx.strokeStyle = bm.color; ctx.lineWidth = bm.w * (0.5 + a * 0.5);
      if (window.I4PIXELFX) window.I4PIXELFX.line(ctx, bm.x, bm.y, bm.tx, bm.ty, bm.color, Math.max(2, Math.round(ctx.lineWidth / 2) * 2));
      else { ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(bm.tx, bm.ty); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const lb of (battle && battle.lobs) || []) {
    const k = clamp(1 - lb.t / lb.dur, 0, 1), arc = Math.min(120, 30 + Math.abs(lb.x - lb.x0) * 0.18);
    const x = lerp(lb.x0, lb.x, k), y = lerp(lb.y0, lb.y, k) - Math.sin(k * Math.PI) * arc;
    const head = Math.atan2(lb.y - lb.y0 - Math.PI * Math.cos(k * Math.PI) * arc, lb.x - lb.x0);   // the slope of the arc as seen on screen
    if (gearFx.drawLob(lb.kind, lb, x, y, k, head)) continue;
    const pic = lb.kind === 'barrier' ? null : artOf('proj/' + lb.kind);
    if (pic) { drawSingle(ctx, pic, x, y, k * Math.PI * 4); continue; }
    ctx.fillStyle = EQ_COLOR[lb.kind] || '#9b7a4e';
    ctx.fillRect(x - 5, y - 5, 10, 10);
  }
  for (const lb of fx.lobs) {
    const k = clamp(lb.t / lb.dur, 0, 1);
    const x = lerp(lb.x0, lb.x1, k), y = lerp(lb.y0, lb.y1, k) - Math.sin(k * Math.PI) * lb.arc;
    const lpic = lb.art ? artOf(lb.art) : null;
    if (lpic) { drawSingle(ctx, lpic, x, y, lb.art === 'proj/mine' ? 0 : k * Math.PI * 4); continue; }
    ctx.fillStyle = lb.color;
    ctx.fillRect(x - lb.size / 2, y - lb.size / 2, lb.size, lb.size);
  }
  for (const q of fx.spr) {
    if (q.row != null) continue;   // ground wrecks are drawn with their row
    if (q.man) continue;   // fix-3 E3: drawn with the people (drawManFx)
    const it = q.it, k = sprFrame(q);
    ctx.globalAlpha = q.name === 'fx/collapse' || q.name === 'fx/dust' ? sandK(q.x) : 1;
    if (q.head) { const m = headFlash(q.head); if (m) { q.x = m.x; q.y = m.y; q.a = m.a; } }
    if (q.muzzle) { gearFx.drawMuzzle(q.muzzle, q.x, q.y, q.a, q.t / q.dur, q.seed, q.burn); continue; }
    if (q.a) { ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(q.a); drawSheet(ctx, it, k, 0, 0, q.o); ctx.restore(); }
    else drawSheet(ctx, it, k, q.x, q.y, q.o);
  }
  ctx.globalAlpha = 1;
  drawCases();
  for (const q of fx.debris) if (q.row == null) drawDebrisPiece(q);
  drawCorpses(null);
  ctx.globalAlpha = 1;
  for (const p of fx.parts) {
    if (p.cloud !== undefined) {
      ctx.globalAlpha = Math.min(0.85, (p.life / p.max) * 1.6) * sandK(p.x);
      drawDustCloud(ctx, p.color, p.size, p.cloud, 1 - p.life / p.max, p.x, p.y);
      continue;
    }
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * sandK(p.x);
      if (p.grit && window.I4PIXELFX) window.I4PIXELFX.chip(ctx, p.x, p.y, p.color, p.size, 0);
      else rect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  for (const r of fx.rings) {
    const k = 1 - r.life / r.total;
      if (r.hit && window.I4PIXELFX) { ctx.globalAlpha = 1 - k; window.I4PIXELFX.spark(ctx, r.x, r.y, k, true, true); continue; }
      if (r.pixel && window.I4PIXELFX) { ctx.globalAlpha = 1 - k; const rr = lerp(r.r, r.max, k); window.I4PIXELFX.ring(ctx, r.x, r.y, rr, rr, r.color, 2); continue; }
    if (r.wave) {
      const wp = artOf('proj/wave' + r.wave);
      if (wp) {
        ctx.globalAlpha = (1 - k) * 0.25; ctx.strokeStyle = r.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r, r.max, k), -0.5, 0.5); ctx.stroke();
        ctx.globalAlpha = 1 - k;
        drawSingle(ctx, wp, r.x + lerp(r.r, r.max, k), r.y, 0);
        continue;
      }
    }
    ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r, r.max, k), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  impact.draw(ctx);
  drawNums(tunnelDark(battle) ? 1 : 0);
}
function tunnelDark(b) { return !!(b && b.weather && b.weather.type === 'dark' && b.weather.hinder); }
function drawNums(pick) {
  for (const n of fx.nums) {
    if (pick && (pick === 1) !== !!n.word) continue;
    ctx.globalAlpha = clamp(n.life / (n.total || FEEL.dmgNumberLife) * 2, 0, 1) * sandK(n.x, 0.5);   // half as buried: still readable
    if (n.word) text(String(n.v), Math.round(n.x), Math.round(n.y), 24, n.color, 'center', true);   // 낱말은 숫자 글씨로는 안 읽힌다
    else dmgText(String(n.v), Math.round(n.x), Math.round(n.y), n.group ? D.DMGNUM.huge : n.big ? D.DMGNUM.big : D.DMGNUM.size, 1 + (n.pop || 0) * D.DMGNUM.pop, n.color);
  }
  ctx.globalAlpha = 1;
}
const kitO = { flame: null, glow: null, embers: null, head: null, sheet: null, flash: 1, vx: 0, hasArt: gearHasArt };
function gearHasArt(id) { return A.on && !!artOf(D.ART.tailcar) && !!(A.gear[id] || artOf('gear/' + id)); }
function slideKitRounds(b) {
  const moved = [];
  for (const bu of b.bullets) {
    if (bu.flare && !bu.flare.small && bu._ox == null) {   // 플레어는 'shot' 알림 없이 나가므로 여기서 출발점을 적는다
      const m = B.muzzleOfHero(b);
      bu._ox = m.x; bu._oy = m.y; bu._way = Math.atan2(bu.vy, bu.vx); bu._by = 'hero'; bu._t = b.time - bu.flare.age;
    }
    if (!bu._by || bu.dead) continue;
    const sl = roundSlide(bu);
    if (!sl.x && !sl.y) continue;
    const f = bu.flare, trail = f && f.trail;
    moved.push({ bu: bu, x: bu.x, y: bu.y, trail: trail });
    if (trail) {   // 연기 꼬리의 점마다 그때의 어긋남
      const n = trail.length / 2, age = b.time - bu._t;
      f.trail = trail.map(function (v, i) { const k = Math.max(0, 1 - Math.max(0, age - (n - 1 - (i >> 1)) / 60) / 0.12); return v + (i & 1 ? bu._dy : bu._dx) * k; });
    }
    bu.x += sl.x; bu.y += sl.y;
  }
  return function () { for (const q of moved) { q.bu.x = q.x; q.bu.y = q.y; if (q.trail) q.bu.flare.trail = q.trail; } };
}
function drawKit(which, b) {
  kitO.flame = drawFlame; kitO.glow = drawFlameGlow; kitO.embers = drawEmbers; kitO.head = drawSpearHead; kitO.sheet = drawSheet;
  kitO.flash = flashMul(); kitO.vx = groundVx();
  const back = which === 'drawFront' ? slideKitRounds(b) : null;
  KIT.draw(which, ctx, b, kitO);
  if (back) back();
}
function drawOverlays(b) {
  const wt = b.weather ? b.weather.type : 'none';
  if (wt === 'wind') drawWindStreaks(b);
  if (wt === 'dark' && b.weather.hinder) drawDarkness(b);
  drawLampBeams(b);
  drawSlowMarks(b);
  bossFx.drawElite(ctx, W, function (id) { const en = enemyById(id); if (!en || bearUp(en)) return null; const c = B.centerOf(en); return { x: c.x, top: c.y - en.h / 2 }; },
    function (x, y) { text(T('hud.elite'), x, y, 18, '#ffffff', 'center', true); });
  ctx.save(); ctx.translate(bossPan(), 0);   // screen-wide tints stay on the screen while the camera pans to a boss
  drawWaveDust();
  if (fx.warmFlash > 0) rect(-20, -20, W + 40, H + 40, 'rgba(255,160,70,' + (0.14 * fx.warmFlash / 0.08 * flashMul()).toFixed(3) + ')');
  if (fx.skyFlash > 0) rect(-20, -20, W + 40, H + 40, 'rgba(255,255,240,' + (clamp(fx.skyFlash * 3, 0, 0.6) * flashMul()).toFixed(2) + ')');
  if (bossFx.flash() > 0) rect(-20, -20, W + 40, H + 40, 'rgba(255,246,228,' + (bossFx.flash() * flashMul()).toFixed(3) + ')');   // the killing blow
  ctx.restore();
  if (b.boss && bossKind(b.boss) === 'raid' && window.I4RAIDVIEW) I4RAIDVIEW.drawMarks(ctx, b, { flashK: flashMul() });
  if (MV) MV.drawField(ctx, b, { k: flashMul(), barrel: tossBarrel(), scrap: A.img['gear_parts/barrier_broken'], flame: drawFlame, glow: drawFlameGlow, bomb: drawBomb, head: drawSpearHead, art: function (t) { return enemyAct({ type: t }); }, sheet: drawSheet });
  if (SV) SV.draw(ctx, b, { vx: groundVx(), flame: drawFlame, glow: drawFlameGlow, embers: drawEmbers, head: drawSpearHead, body: (e) => drawEnemy(b, e) });
  drawKit('drawFront', b);
}
function drawSpearHead(x, y, ang) {
  const it = artOf('proj/harpoon');
  if (!it) return;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang);
  putPart(ctx, it.img, 60, 0, it.w - 60, it.h, 60 - it.w + 1, -it.ay);
  ctx.restore();
}

function drawCrosshair(b) {
  const h = b.hero;
  const g = B.gunStats(b);
  const m = B.muzzleOfHero(b);
  const push = C.windPush(b), ay = mouse.y + push;   // the ring sits where the shots will go
  const dist = Math.hypot(mouse.x + BG.lag() + bossPan() - m.x, ay - m.y);
  const spreadDeg = g.spread + h.bloom + (g.pellets > 1 ? g.pelletSpread / 2 : 0);
  const r = clamp(dist * Math.tan(spreadDeg * DEG), 6, 160);
  const empty = h.reloadT > 0 || h.ammo[h.gun] <= 0 || h.stunT > 0;
  const col = empty ? 'rgba(255,130,110,0.95)' : 'rgba(255,255,255,0.95)';
  const gust = b.weather.type === 'wind' && b.weather.hinder ? C.gustAt(b.time) : null, windy = !!gust && (gust.show || gust.k > 0);
  if (windy) {
    const at = function (w, c) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      if (push) { ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(mouse.x, ay); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, padShown ? 7 : 12, 0, Math.PI * 2); ctx.stroke();
    };
    at(padShown ? 8 : 4, 'rgba(0,0,0,0.45)'); at(padShown ? 4 : 2, padShown ? 'rgba(207,232,255,0.85)' : 'rgba(207,232,255,0.85)');   // the white ring stays the one that aims
    if (padShown) { ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(mouse.x, ay, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mouse.x, ay, r, 0, Math.PI * 2); ctx.stroke();
  const tick = padShown ? Math.max(r, D.PHONE.sight) : r, reach = padShown ? 20 : 10;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(mouse.x + Math.cos(a) * (tick + 3), ay + Math.sin(a) * (tick + 3));
    ctx.lineTo(mouse.x + Math.cos(a) * (tick + reach), ay + Math.sin(a) * (tick + reach)); ctx.stroke();
  }
  rect(mouse.x - 1.5, ay - 1.5, 3, 3, col);
  if (windy) {   // which way the wind shoves the ring (blinks during the warning)
    const d = b.weather.windDir, x = mouse.x - Math.max(r, 14) - 24, k = gust.k ? 0.45 + 0.55 * gust.k : Math.floor(b.time * 8) % 2 ? 0.95 : 0.4;
    const tri = function (w, h0, h1, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - w, ay + d * h0); ctx.lineTo(x + w, ay + d * h0); ctx.lineTo(x, ay + d * h1); ctx.closePath(); ctx.fill(); };
    ctx.globalAlpha = k;
    rect(x - 5, ay - 13, 10, 26, 'rgba(0,0,0,0.6)'); tri(13, -1, 19, 'rgba(0,0,0,0.6)');
    rect(x - 3, ay - (d > 0 ? 11 : -1), 6, 10, '#cfe8ff'); tri(10, 1, 15, '#cfe8ff');
    ctx.globalAlpha = 1;
  }
  if (h.reloadT > 0 && h.reloadTotal > 0) {
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(mouse.x, ay, r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - h.reloadT / h.reloadTotal)); ctx.stroke();
  }
  drawAmmoNote(h, g.mag, ay, r);
}
function drawAmmoNote(h, mag, ay, r) {
  const loading = h.reloadT > 0, left = h.ammo[h.gun];
  if (!loading && left > Math.ceil(mag * 0.3)) return;
  const word = loading ? T('hud.reloadNote') : T('hud.ammoLeft').replace('{n}', left);
  ctx.font = stFont(padShown ? 24 : 18, 900); ctx.textBaseline = 'alphabetic';
  let x, y;
  if (padShown) {
    const up = Math.max(r, D.PHONE.sight) + 20 + 10;
    ctx.textAlign = 'center';
    x = mouse.x; y = ay - up;
    if (y - 22 < fill.top) y = ay + up + 20;
  } else {
    const off = (r + 18) * 0.72;
    ctx.textAlign = 'left';
    x = mouse.x + off + 4; y = ay + off + 14;
    if (x + ctx.measureText(word).width > W - 4) { ctx.textAlign = 'right'; x = mouse.x - off - 4; }
    if (y > H - 4) y = ay - off - 4;
  }
  ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(word, x, y);
  ctx.fillStyle = loading ? '#ffd36b' : '#ff8d6b'; ctx.fillText(word, x, y);
}

function hudWidth(str, size, small) { ctx.font = font(size, !small, small); return Math.ceil(ctx.measureText(str).width); }
function text20(str, x, y, color, align) { text(str, x, y, 20, color, align, false, true); }

function drawWindArrow(d, x, cy, words) {
  stBox(x - 30, cy - 40, 60, 80, 14, V5C.panel, V5C.mint, 2);
  ctx.fillStyle = V5C.mint;
  ctx.fillRect(x - 5, cy - 24 * d, 10, 26 * d);
  ctx.beginPath(); ctx.moveTo(x - 16, cy + 2 * d); ctx.lineTo(x + 16, cy + 2 * d); ctx.lineTo(x, cy + 26 * d); ctx.closePath(); ctx.fill();
  if (words) {
    const s = d > 0 ? T('hud.windDown') : T('hud.windUp'), w = stWidth(s, 14) + 24;
    stBox(W - 14 - w, cy + 48, w, 28, 8, V5C.panel);
    stText(s, W - 26, cy + 67, 14, '#ffffff', 'right');
  }
}
const TRIP_BAR = { x0: W / 2 - 178, x1: W / 2 + 178, y: 66, h: 14 };
let tripMarkB = null, tripMarks = null;
function tripDestName(day) {   // 1-01 (24): the next station and the days left to it, today included; the day number itself stays top right
  const stop = Math.ceil(day / 5);
  const name = stop * 5 >= D.DAYS_TOTAL ? T('hud.finalStop') : Tk('station', C.stationOfStop(run, stop));
  return day % 5 === 0 || day >= D.DAYS_TOTAL ? name : name + T('hud.signalPost').replace('{n}', stop * 5 - day + 1);
}
function triPath(x, y, s) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y + s * 0.8); ctx.lineTo(x - s, y + s * 0.8); ctx.closePath(); ctx.fill(); }
function starPath(x, y, s) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
}
function drawTripBar(b) {
  const tr = b.trip, bar0 = TRIP_BAR, len = bar0.x1 - bar0.x0, ty = bar0.y;
  if (tripMarkB !== b) { tripMarkB = b; tripMarks = C.dayMarkers(run, tune, b.day); }
  hudPlate('trip', b, bar0.x0 - 22, 10, len + 44, 72);
  stText(tripDestName(b.day), bar0.x0, 36, 16, '#ffffff', 'left', 800);
  let frac = tr.frac;
  if (tr.arrived && tr.fromFrac < 1) { const k = Math.min(1, tr.arriveT / D.TRIP.arriveSlowSec); frac = tr.fromFrac + (1 - tr.fromFrac) * k * (2 - k); }
  const kmLeft = Math.max(0, (1 - frac) * tr.sec * D.TRIP.kmPerSec);
  stText(kmLeft.toFixed(1) + 'km', bar0.x1, 36, 15, HUD_SUB, 'right', 700);
  stBar(bar0.x0, ty - bar0.h / 2, len, bar0.h, frac, V5C.mint);
  ctx.fillStyle = '#ffb36b';
  for (let i = 0; i < tripMarks.waves.length; i++) triPath(bar0.x0 + len * tripMarks.waves[i], ty - 14, 4);
  ctx.fillStyle = V5C.warm;
  for (let i = 0; i < tripMarks.elites.length; i++) {   // v0.9a: a star that would sit on a wave triangle goes beside it
    const f = tripMarks.elites[i], near = tripMarks.waves.some(function (w) { return Math.abs(w - f) * len < 11; });
    starPath(bar0.x0 + len * f + (near ? 9 : 0), ty - 14, 5);
  }
  if (b.kind === 'boss') {
    const bx = bar0.x0 + len * D.TRIP.bossStopFrac;
    stBox(bx - 4, ty - 10, 8, 20, 2, '#b07ae0');
  }
  const px = bar0.x0 + len * frac;
  ctx.fillStyle = V5C.mint;
  ctx.beginPath(); ctx.moveTo(px, ty - 11); ctx.lineTo(px + 11, ty); ctx.lineTo(px, ty + 11); ctx.lineTo(px - 11, ty); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = V5C.ink; ctx.lineWidth = 2; ctx.stroke();
}
function stBar(x, y, w, h, frac, color) {
  stBox(x, y, w, h, h / 2, V5C.off);
  const fw = w * clamp(frac, 0, 1);
  if (fw > 0) stBox(x, y, Math.max(h, fw), h, h / 2, color);
}
function stIcon(name, x, y, h) {
  if (!artUiOn) return false;
  const tile = tileOf(name);
  if (tile) {   // a square one: `h` x `h`
    const s = BG.slots().icons[tile.sheet]; if (!s) return false;
    const c = D.ICONS.tiles.cell, n = s.img.width / (c * D.ICONS.tiles.cols);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s.img, tile.col * c * n, tile.row * c * n, c * n, c * n, x, y, h, h);
    return true;
  }
  for (let sh = 0; sh < D.ICONS.sheets.length; sh++) {
    const ix = D.ICONS.sheets[sh].indexOf(name); if (ix < 0) continue;
    const s = BG.slots().icons['icons_' + (sh + 1)]; if (!s) return false;
    const cw = D.ICONS.cell[0], ch = D.ICONS.cell[1];
    ctx.imageSmoothingEnabled = false;
    const n = s.img.width / (cw * 4);   // the sheet is baked at more than one dot a point (D.ART.dense)
    ctx.drawImage(s.img, (ix % 4) * cw * n, Math.floor(ix / 4) * ch * n, cw * n, ch * n, x, y, h * cw / ch, h);
    return true;
  }
  return false;
}
const hudSee = {}, hudLow = {};   // hudLow: where each plate's lower edge stands on the picture (stepBattle keeps the marks below it on a phone)
const HUD_SUB = '#c3c8d8';   // small text on these plates: still readable while the plate is faded
const hudT = { x: 0, y: 0, k: 1 };
function hudGroup(ax, bx, draw) {
  if (!fill.on) { draw(); return; }
  hudT.k = fill.k; hudT.x = bx - ax * fill.k; hudT.y = fill.top;
  ctx.save(); ctx.translate(hudT.x, hudT.y); ctx.scale(hudT.k, hudT.k); draw(); ctx.restore();
  hudT.x = 0; hudT.y = 0; hudT.k = 1;
}
function hudPlate(key, b, x, y, w, h, floor) {
  const T0 = hudT, x0 = T0.x + x * T0.k, y0 = T0.y + y * T0.k, x1 = x0 + w * T0.k, y1 = y0 + h * T0.k;   // where it stands on the picture
  const inside = function (px, py) { return px > x0 - 24 && px < x1 + 24 && py > y0 - 24 && py < y1 + 24; };
  let under = inside(mouse.x, mouse.y);
  for (let i = 0; !under && i < b.enemies.length; i++) { const e = b.enemies[i]; under = !e.dead && inside(e.x, e.y - 30); }
  const a = lerp(hudSee[key] === undefined ? 0.92 : hudSee[key], under ? floor || 0.34 : 0.92, 0.2);
  hudSee[key] = a; hudLow[key] = y1;
  ctx.globalAlpha = a; stBox(x, y, w, h, 12, V5C.panel); ctx.globalAlpha = 1;
}
let charmSeen = { b: null, n: 0, at: 0, open: false };
function drawCharmList(b, charms) {
  if (charmSeen.b !== b || charmSeen.n !== charms.length) charmSeen = { b: b, n: charms.length, at: b.time, open: true };
  const head = T('hud.charms') + ' ' + charms.length, names = charms.map(function (id) { return Tk('charm', id); });
  const headW = stWidth(head, 14, 800) + 28, listW = Math.max.apply(null, [stWidth(head, 14, 800)].concat(names.map(function (s) { return stWidth(s, 14); }))) + 28;
  const y = 142, fullH = 36 + names.length * 23, overW = charmSeen.open ? listW : headW, overH = charmSeen.open ? fullH : 30;
  const mx = (mouse.x - hudT.x) / hudT.k, my = (mouse.y - hudT.y) / hudT.k, over = mx >= 20 && mx <= 20 + overW && my >= y && my <= y + overH;
  charmSeen.open = b.time - charmSeen.at < 3 || over;
  if (!charmSeen.open) { hudPlate('charms', b, 20, y, headW, 30); stText(head, 34, y + 21, 14, V5C.gold, 'left', 800); return; }
  hudPlate('charms', b, 20, y, listW, fullH);
  stText(head, 34, y + 23, 14, V5C.gold, 'left', 800);
  names.forEach(function (s, i) { stText(s, 34, y + 48 + i * 23, 14, '#ffffff', 'left'); });
}
function drawTailHud(b) {
  const x = 20, y = 10, w = 320, ratio = clamp(b.wall.hp / b.wall.max, 0, 1);
  hudPlate('tail', b, x, y, w, 88);
  stText(T('hud.wall'), x + 16, y + 28, 15, HUD_SUB);
  const max = '/ ' + b.wall.max;
  stText(max, x + w - 16, y + 48, 18, HUD_SUB, 'right', 800);
  stText(String(Math.ceil(b.wall.hp)), x + w - 23 - stWidth(max, 18, 800), y + 48, 42, ratio > 0.25 ? '#ffffff' : V5C.warm, 'right', 900);
  const n = 14, gap = 4, cw = (w - 32 - gap * (n - 1)) / n, color = ratio > 0.5 ? V5C.mint : ratio > 0.25 ? V5C.gold : V5C.warm;
  for (let i = 0; i < n; i++) {
    const cx = x + 16 + i * (cw + gap), f = clamp(ratio * n - i, 0, 1);
    stBox(cx, y + 62, cw, 14, 3, V5C.off);
    if (f > 0) stBox(cx, y + 62, Math.max(3, cw * f), 14, 3, color);
  }
}
let walletSeen = { b: null, gain: 0, at: 0 };
function drawWalletHud(b) {
  if (walletSeen.b !== b) walletSeen = { b: b, gain: 0, at: -1000 };
  const live = b.settled || b.practice ? 0 : C.fightScrap(run, b), now = performance.now();
  if (live > walletSeen.gain) { walletSeen.gain = live; walletSeen.at = now; }
  const pop = Math.max(0, 1 - (now - walletSeen.at) / 220);
  const day = b.day + T('hud.day'), total = ' / ' + D.DAYS_TOTAL + T('hud.ofDays'), sum = String(run.money + (b.settled ? 0 : walletSeen.gain));
  const boxes = C.boxesOf(run);   // v0.7: seed boxes on this run; 1-01 (23): shown as the difficulty's name
  const w = Math.max(224, stWidth(sum, 40, 900) + 96, stWidth('000000', 40, 900) + 96), x = W - 20 - w, y = 10, right = x + w - 16;
  hudPlate('wallet', b, x, y, w, 88, 0.6);   // round 2 (C-r4): big flyers pass behind this one, so it fades less
  stText(day, x + 16, y + 28, 18, '#ffffff', 'left', 900);
  stText(total, x + 16 + stWidth(day, 18, 900), y + 28, 14, HUD_SUB);
  if (boxes > 0) stText(Tk('eve', 'diff' + boxes), right, y + 28, 16, '#ffffff', 'right', 900);   // on the day line
  const size = Math.round(40 * (1 + 0.22 * pop)), half = stWidth(sum, 40, 900) / 2;   // it swells about its own middle
  stText(sum, right - half, y + 74 + Math.round((size - 40) * 0.35), size, V5C.mint, 'center', 900);
  const left = right - stWidth(sum, 40, 900) - 8;
  if (!stIcon('scrap', left - 48, y + 40, 34)) stText(T('hud.money'), left, y + 70, 15, V5C.mint, 'right', 800);
}
const diggerUp = (b) => !!b.boss && !b.boss.dead && bossKind(b.boss) === 'digger';
function aboveLight(e) {
  const s = window.I4DIGGER.spotOf(battle.boss);
  return Math.hypot(e.x - s.x, e.y - s.y) < s.r + 12 ? s.y - s.r - 16 : e.y;
}
const ownsTop = (b) => !!b.boss && !b.boss.dead && (bossKind(b.boss) === 'digger' || bossKind(b.boss) === 'raid');
function drawRaidBar(o, top) {
  const R = window.I4RAID, x = W / 2 - 230;
  stBox(x, top, 460, 60, 12, V5C.panel, '#8d55c4', 2);
  const live = R.alive(o);
  if (live.length) {
    ['turret', 'missile', 'gun'].forEach(function (k, i) {
      const p = o.parts[k], px = x + 14 + i * 148;
      stText(Tk('raid', k), px + 68, top + 26, 15, p.dead ? '#5f6478' : '#ffffff', 'center', 800);
      stBar(px, top + 36, 136, 14, p.dead ? 0 : p.hp / p.max, p.flash > 0 ? '#ffffff' : '#b07ae0');
    });
  } else {
    const p = o.parts.furnace;
    stText(Tk('raid', 'furnace'), W / 2, top + 26, 16, '#ffffff', 'center', 800);
    stBar(x + 14, top + 36, 432, 14, p.hp / p.max, p.flash > 0 ? '#ffd9b0' : o.door ? '#ff8a3c' : '#8a5a48');
  }
  const say = live.length ? (o.clock < 6 ? 'hint' : '') : (o.door && o.opens === 1 && o.t < 6 ? 'hintOpen' : '');
  if (say) {
    const hint = Tk('raid', say), w = stWidth(hint, 14) + 32;
    stBox(W / 2 - w / 2, top + 66, w, 28, 14, V5C.panel);
    stText(hint, W / 2, top + 85, 14, V5C.warm, 'center', 800);
  }
}
function drawNotice(b, wt) {
  if (b.boss && !b.boss.dead) {
    const up = fill.on || ownsTop(b) ? 82 : 0;
    if (bossKind(b.boss) === 'raid') { drawRaidBar(b.boss, 92 - up); return; }
    stBox(W / 2 - 192, 92 - up, 384, 60, 12, V5C.panel, '#8d55c4', 2);
    stText(Tk('boss', bossKind(b.boss)), W / 2, 118 - up, 16, '#ffffff', 'center', 800);
    stBar(W / 2 - 176, 128 - up, 352, 14, b.boss.hp / b.boss.maxHp, b.boss.flash > 0 ? '#ffffff' : '#b07ae0');
    return;
  }
  const day = b.kind === 'elite' && !b.eliteBand ? T('hud.eliteDay') : b.kind === 'boss' && !(b.boss && b.boss.dead) ? T('hud.bossDay') : '';
  const down = b.weather && b.weather.windDir > 0;
  const head = day || (wt === 'wind' ? (down ? '↓ ' : '↑ ') + T('hud.wind') : '');
  if (!head || dayBandUp() || (b.enemies || []).some((x) => x.intro > 0)) return;   // the day strip or the strong-enemy band covers this spot
  const words = day ? '' : down ? T('hud.windDown') : T('hud.windUp');
  const sub = b.time >= D.WIND_HINT_SEC ? '' : words;   // the words at the start of the day, then the short name
  const hw = stWidth(head, 16, 900), sw = sub ? stWidth(sub, 14) + 12 : 0;
  const w = Math.max(220, hw + (words ? stWidth(words, 14) + 12 : 0) + 56), x = W / 2 - w / 2;   // one width, words or not
  stBox(x, 92, w, 40, 20, V5C.panel, day ? V5C.warm : V5C.mint, 2);
  const tx = W / 2 - (hw + sw) / 2;
  stText(head, tx, 118, 16, day ? V5C.warm : '#ffffff', 'left', 900);
  if (sub) stText(sub, tx + hw + 12, 118, 14, V5C.sub);
}
function drawGunHud(b) {
  const h = b.hero, g = B.gunStats(b), ammo = h.ammo[h.gun], name = KIT.gunName(h.gun, b.gunUp);
  const x = 20, y = 528, reloading = h.reloadT > 0, pips = g.mag <= 24;
  const nameW = stWidth(name, 15), cur = String(ammo), of = '/ ' + g.mag;
  const numW = stWidth(String(g.mag), 40, 900), ofW = stWidth(of, 16);   // the room for a full magazine: nothing moves while firing
  const blocks = x + 16 + Math.max(114, numW + 8 + ofW + 16);
  const w = Math.max(270, nameW + 32, blocks - x + 16 + (pips ? g.mag * 12 - 3 : 0));
  stBox(x, y, w, 90, 12, V5C.panel);   // ends above the slot bar
  stText(name, x + 16, y + 26, 15, V5C.sub);
  drawSkillSlot(b, x + w + 10, y);
  stText(cur, x + 16, y + 72, 40, reloading ? V5C.sub : ammo > 0 ? '#ffffff' : V5C.warm, 'left', 900);
  stText(of, x + 24 + stWidth(cur, 40, 900), y + 72, 16, V5C.sub);
  const done = reloading ? 1 - h.reloadT / h.reloadTotal : 0;
  if (pips) {
    const full = reloading ? Math.floor(done * g.mag) : ammo;
    for (let i = 0; i < g.mag; i++) stBox(blocks + i * 12, y + 46, 9, 26, 2, i < full ? (reloading ? V5C.gold : V5C.mint) : V5C.off);
  } else if (reloading) stBar(blocks, y + 53, x + w - 16 - blocks, 12, done, V5C.gold);
  if (reloading) stText(T('hud.reloading'), blocks, y + 42, 13, V5C.gold, 'left', 800);
}

function drawSkillSlot(b, x, y) {
  for (let n = 1; n <= 2; n++) {
    const s = MV && MV.slot(b, n);
    if (!s) continue;
    const sx = x + (n - 1) * 100;
    MV.drawSlot(ctx, s, sx, y, 90, 90, { box: stBox, icon: stIcon, square: tileOf, key: n === 1 ? '우클릭' : 'E', charged: T('battle.charged'),
      ready: T('battle.skillReady'), secs: function (k) { return T('battle.sec').replace('{n}', k); },
      text: function (str, tx, ty, size, color) { stText(str, tx, ty, size, color, 'center', 800); } });
    const tip = [s.desc, s.cut > 0 ? T('battle.chargedTip').replace('{p}', pct(s.cut)) : ''].filter(Boolean).join('\n');
    if (tip) hudTips.push({ x: sx - 3, y: y - 12, w: 96, h: 105, s: tip });
  }
}

function drawGunCard(b) {
  const name = KIT.gunName(b.hero.gun, b.gunUp);
  const w = Math.ceil(Math.max(150, stWidth(name, 16, 800) + 32));
  const x = fill.stickRight + 14, y = fill.bottom - 6 - 58 * fill.k;
  hudT.k = fill.k; hudT.x = x; hudT.y = y;
  ctx.save(); ctx.translate(x, y); ctx.scale(fill.k, fill.k);
  stBox(0, 0, w, 58, 12, V5C.panel);
  stText(name, 16, 36, 20, '#ffffff', 'left', 800);
  ctx.restore();
  hudT.x = 0; hudT.y = 0; hudT.k = 1;
  const left = Math.round(x + w * fill.k + 8) + 'px';
  if (left !== eqLeft) { eqLeft = left; stage.style.setProperty('--eq-left', left); }
}

function lineDrop() { return fill.on ? Math.round(fill.top * 0.34) : 0; }
function underCut(c, dx, draw) {
  if (!fill.on) { draw(); return; }
  c.save(); c.translate(dx, fill.top); draw(); c.restore();
}

function zoneTail(b, wt) {
  return ' · ' + Tk('zone.weather', wt) + (C.inTreeRoad(run, b.day) ? ' · ' + T('hud.treeRoad') : '');
}
function drawHud(b) {
  hudGroup(20, fill.left, function () { drawTailHud(b); });
  if (!ownsTop(b)) hudGroup(W - 20, fill.pauseLeft, function () { drawWalletHud(b); });   // the machine's teeth and its light are up there (and the train's big gun)
  const bossUp = (fill.on || ownsTop(b)) && b.boss && !b.boss.dead && !talk;   // a phone's low picture (and these two fights): the boss bar takes the route bar's place
  if (!bossUp) hudGroup(W / 2, W / 2, function () { drawTripBar(b); });
  const wt = b.weather ? b.weather.type : 'none';
  if (!talk) {   // v0.7.7.3 (26): no zone line or notice while a dialogue is open (same rule as the night bar, item 23)
    if (!dayBandUp()) {   // round 2 (C-r3): the day strip lies over the zone chip; it comes back when the strip is gone
      const zone = Tk('zone', b.zone), rest = zoneTail(b, wt).replace(/^ · /, '');
      const zw = stWidth(zone, 14, 900);
      hudGroup(20, fill.left, function () {
        hudPlate('sky', b, 20, 106, zw + stWidth(rest, 14) + 34, 28);
        stText(zone, 32, 125, 14, V5C.warm, 'left', 900);
        stText(rest, 42 + zw, 125, 14, '#c3c8d8');
      });
    }
    hudGroup(W / 2, W / 2, function () { drawNotice(b, wt); });
  }
  if (wt === 'wind') {   // round 2 (C-r5): three wind signs covered the top right, where enemies come from
    const early = b.time < D.WIND_HINT_SEC, centreTaken = b.kind === 'elite' || (b.kind === 'boss' && !(b.boss && b.boss.dead));
    if (centreTaken) hudGroup(W - 20, fill.right, function () { drawWindArrow(b.weather.windDir > 0 ? 1 : -1, W - 44, 180, early); });   // other days the pill at the top says it
  }
  const charms = talk ? [] : run.charms || [];   // the dialogue box's skip button sits here
  if (charms.length && !faceCut && !(bannerKind === 'day' && bannerT > 0)) hudGroup(20, fill.left, function () { drawCharmList(b, charms); });   // not under the day / zone name band, nor under the face window (v0.9a)
  if (charms.length && !charmSeen.open && !faceCut && !(bannerKind === 'day' && bannerT > 0)) hudGroup(20, fill.left, function () { I4PASSIVES.drawCounts(ctx, b, 178, stText, stBox, fill.on ? 1.5 : 1); });   // 셈이 차는 패시브 (접힌 목록 아래)
  if (!talk) (fill.on ? drawGunCard : drawGunHud)(b);   // v0.7.7.2 (13): a dialogue box is open: the gun / ammo block stays off the box
  if (tuneBox.classList.contains('open') || (cheatPanel && cheatPanel.open)) text20('v' + D.VER_TAG, W - 12, 712, '#aab0b8', 'right');
}

const hudEl = document.getElementById('hud');
let hudSig = '';
function updateHudDom() {
  const on = !!(battle && run && scene === 'battle');
  hudEl.classList.add('uik');
  hudEl.classList.toggle('on', on);
  hudEl.style.visibility = talk || arriving() ? 'hidden' : '';   // v0.7.7.2 (13): the slot bar hides while a dialogue box is open
  if (!on) { hudSig = ''; return; }
  const eq = battle.equip || [];
  let h = '<div id="eqbar"><div class="eqrow">';
  for (let i = 0; i < run.slotCount; i++) {
    const e = eq[i];
    if (!e) {
      h += newSeat(i) ? '<div class="eq empty new" id="eq' + i + '" title="' + esc(T('equip.slotAdded')) + '"><b class="eqnew">' + esc(T('equip.newSeat')) + '</b></div>'
        : '<div class="eq empty" id="eq' + i + '"><span class="eqnm">' + esc(T('equip.empty')) + '</span></div>';
      continue;
    }
    const card = C.cardById(e.id), name = card ? card.name : e.id;
    h += '<div class="eq" id="eq' + i + '" title="' + esc(name) + '"><span class="eqseat">' + (hudGearIcon(e.id) || '<span class="tx">' + esc(name.slice(0, 2)) + '</span>') +
      '<i class="cd"></i><b class="eqsec"></b>' + (e.interval ? '<i class="eqfill"><i></i></i>' : '') + '</span>' +
      '<span class="eqnm">' + esc(HUD_SHORT[e.id] || name.split(' ')[0]) + '</span><span class="lv">' + esc(T('equip.lv')) + e.lv + '</span></div>';
  }
  h += '</div></div>';
  if (h !== hudSig) { hudSig = h; hudEl.innerHTML = h; }
  for (let i = 0; i < eq.length; i++) {
    const el = document.getElementById('eq' + i);
    if (!el) continue;
    const e = eq[i];
    el.classList.toggle('flash', e.flash > 0);
    if (e.interval) {
      const left = clamp(e.timer / e.interval, 0, 1);
      const shade = el.querySelector('.cd'), fill = el.querySelector('.eqfill i'), sec = el.querySelector('.eqsec');
      if (shade) shade.style.height = (left * 100).toFixed(1) + '%';
      if (fill) fill.style.width = ((1 - left) * 100).toFixed(1) + '%';
      const n = e.interval >= 3 && e.timer > 0.4 ? T('battle.sec').replace('{n}', Math.ceil(e.timer)) : '';
      if (sec && sec.textContent !== n) sec.textContent = n;
    }
  }
}
const HUD_SHORT = { turret: '포탑', marker: '조명', welder: '용접' };
function hudGearIcon(id) {
  const t = artUiOn && GEAR_THUMB_IDS.indexOf(id) >= 0 ? gearThumb(id, true) : null;
  if (t) return '<i class="ic big" style="background-image:url(' + t.url + ')"></i>';
  return iconHtml('card', id);
}

function drawLowVignette(b) {
  const H5 = D.HIT5, r = b.wall.hp / b.wall.max;
  if (!(r < H5.vigHp) || b.wall.hp <= 0) return;
  const p = 0.5 + 0.5 * Math.sin(b.time * Math.PI * 2 * H5.vigHz), a = H5.vigA * (0.35 + 0.65 * p);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.0);
  g.addColorStop(0, 'rgba(190,20,20,0)'); g.addColorStop(1, 'rgba(190,20,20,' + a.toFixed(3) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function plain(str, x, y, size, color, align, bold) {   // fill-only text (for dark letters on a light plate)
  ctx.font = font(size, bold); ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function drawNextTicket(cx, cy, name) {
  const w = Math.max(188, Math.ceil(stWidth(name, 26, 900)) + 56), h = 74, r = 8, n = 9;
  const shape = function (dy) {
    const x0 = -w / 2, x1 = w / 2, y0 = -h / 2 + dy, y1 = h / 2 + dy;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.arc(x1 - r, y0 + r, r, -Math.PI / 2, 0);
    ctx.lineTo(x1, dy - n); ctx.arc(x1, dy, n, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(x1, y1 - r); ctx.arc(x1 - r, y1 - r, r, 0, Math.PI / 2);
    ctx.lineTo(x0 + r, y1); ctx.arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI); ctx.lineTo(x0, dy + n); ctx.arc(x0, dy, n, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(x0, y0 + r); ctx.arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5); ctx.closePath(); ctx.fill();
  };
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.035);
  ctx.fillStyle = '#4aa883'; shape(4); ctx.fillStyle = V5C.mint; shape(0);
  stText(T('hud.nextStop'), 0, -11, 15, 'rgba(13,26,20,0.72)', 'center', 700);
  stText(name, 0, 20, 26, V5C.ink, 'center', 900);
  ctx.restore();
}
function drawBanner() {
  if (bannerT <= 0) return;
  const K = D.CUTIN, kind = bannerKind, wait = kind === 'boss' ? K.bossWait : kind === 'elite' ? D.ELITE.bandAt : 0, el = Math.max(0, bannerMax - bannerT) - wait;
  if (el < 0) return;
  if (!bannerMax || (kind !== 'day' && kind !== 'boss' && kind !== 'arrive' && kind !== 'down' && kind !== 'elite')) {   // plain fallback band
    const a0 = clamp(bannerT / 0.5, 0, 1);
    ctx.globalAlpha = a0; rect(0, 250, W, bannerSub ? 110 : 90, 'rgba(10,13,18,0.55)');
    text(bannerText, W / 2, 310, 48, '#ffffff', 'center', true);
    if (bannerSub) text(bannerSub, W / 2, 344, 24, '#ffe7a8', 'center');
    ctx.globalAlpha = 1; return;
  }
  if (kind === 'elite') {   // 화면 위쪽의 낮은 이름 띠: 선로와 적을 가리지 않는다
    const a = clamp(el / 0.2, 0, 1) * clamp(bannerT / 0.3, 0, 1), ey = D.ELITE.bandY, eh = 80;
    ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(300, 0, W - 300, 0);
    g.addColorStop(0, 'rgba(120,22,22,0)'); g.addColorStop(0.25, 'rgba(120,22,22,0.9)'); g.addColorStop(0.75, 'rgba(120,22,22,0.9)'); g.addColorStop(1, 'rgba(120,22,22,0)');
    ctx.fillStyle = g; ctx.fillRect(300, ey, W - 600, eh);
    rect(450, ey, W - 900, 2, '#ff8a6c'); rect(450, ey + eh - 2, W - 900, 2, '#ff8a6c');
    stText(bannerSub, W / 2, ey + 24, 16, '#ffd0c0', 'center', 500);
    stText(bannerText, W / 2, ey + 64, 36, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1; return;
  }
  const total = bannerMax - wait, ease = function (u) { return u * u * (3 - 2 * u); };
  if (kind === 'arrive' || kind === 'down') {   // the band is short so the station can be seen: it holds, fades and leaves the picture clear
    const a = clamp(1 - (el - K.arriveStay) / K.arriveFade, 0, 1) * clamp(bannerT / 0.5, 0, 1);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    const ay = 98, ah = 84, mid = ay + ah / 2, band = ctx.createLinearGradient(220, 0, W - 220, 0);
    band.addColorStop(0, 'rgba(17,19,26,0)'); band.addColorStop(0.3, 'rgba(17,19,26,0.86)'); band.addColorStop(0.7, 'rgba(17,19,26,0.86)'); band.addColorStop(1, 'rgba(17,19,26,0)');
    ctx.fillStyle = band; ctx.fillRect(220, ay, W - 440, ah);
    const edge = ctx.createLinearGradient(220, 0, W - 220, 0);
    edge.addColorStop(0, 'rgba(123,227,176,0)'); edge.addColorStop(0.5, 'rgba(123,227,176,1)'); edge.addColorStop(1, 'rgba(123,227,176,0)');
    ctx.fillStyle = edge; ctx.fillRect(220, ay, W - 440, 2); ctx.fillRect(220, ay + ah - 2, W - 440, 2);
    const big = el < K.stampBig, shk = !big && el < K.stampBig + K.stampShake ? (Math.floor(el * 60) % 2 ? 1 : -1) : 0;
    const sw = Math.ceil(stWidth(bannerText, 32, 900)) + 44, sh = 58;
    ctx.save(); ctx.translate(W / 2 + shk, mid + shk); ctx.rotate(-0.05); if (big) ctx.scale(1.4, 1.4);
    ctx.globalAlpha = a * (big ? 0.7 : 1);
    stBox(-sw / 2, -sh / 2, sw, sh, 10, null, V5C.mint, 4); stBox(-sw / 2 + 6, -sh / 2 + 6, sw - 12, sh - 12, 6, null, V5C.mint, 1.5);
    stText(bannerText, 0, 12, 32, V5C.mint, 'center', 900);
    ctx.restore();
    ctx.globalAlpha = 1; return;
  }
  const stay = kind === 'boss' ? K.bossStay : kind === 'day' && bannerTop ? DAYBAND.zoneStay : K.stay;
  const inU = clamp(el / K.inT, 0, 1), outU = clamp((el - K.inT - stay) / K.outT, 0, 1);
  const off = Math.round(-W * (1 - ease(inU)) + W * ease(outU) * (kind === 'boss' ? -1 : 1));   // day: in from the left, out to the right; boss: in from the right, out to the left
  const sgn = kind === 'boss' ? -1 : 1, ox = kind === 'boss' ? -off : off;
  if (kind === 'boss') {   // the screen darkens for 0.3 s
    const dk = Math.sin(clamp(el / K.darkT, 0, 1) * Math.PI);
    if (dk > 0) rect(0, 0, W, H, 'rgba(0,0,0,' + (K.darkA * dk).toFixed(3) + ')');
  }
  const y0 = kind === 'boss' ? K.bossBandY : DAYBAND.y, bh = kind === 'boss' ? K.bandH : DAYBAND.h;
  ctx.save(); ctx.translate(ox, 0);
  if (kind === 'day') {
    const fade = function (rgb, a) {
      const g = ctx.createLinearGradient(DAYBAND.x0, 0, DAYBAND.x1, 0);
      g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(0.12, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.88, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      return g;
    };
    const bw = DAYBAND.x1 - DAYBAND.x0;
    rect(DAYBAND.x0, y0, bw, bh, fade('17,19,26', 0.92)); rect(DAYBAND.x0, y0, bw, 3, fade('123,227,176', 1)); rect(DAYBAND.x0, y0 + bh - 2, bw, 2, fade('58,66,96', 1));
    ctx.translate(DAYBAND.shift, 0);
    const dp = whoPortrait(drivenWho()), db = bustOf(drivenWho());
    const sy = I4S3.bandFaceSy(whoFace(drivenWho()), K.faceH);   // 12-24 run check (7): eyes to chin stay inside the band
    if (db) {   // a bust cell at FACE_ZOOM: the window is centred on the face and stays inside the cell
      const C0 = I4S3.BUST.cell, f = db.face, vw = K.faceW / D.FACE_ZOOM, vh = K.faceH / D.FACE_ZOOM, bx = Math.round(clamp(f[0] + f[2] / 2 - vw / 2, 0, C0 - vw)), byy = Math.round(clamp(f[1] + f[3] / 2 - vh / 2, 0, C0 - vh));
      ctx.imageSmoothingEnabled = false; ctx.drawImage(db.img, db.sx + bx, db.sy + byy, vw, vh, K.faceX, y0 + bh - K.faceH, K.faceW, K.faceH);
    } else if (dp.ok) {ctx.imageSmoothingEnabled = false; ctx.drawImage(dp.img, K.faceSx, sy, K.faceW, K.faceH, K.faceX, y0 + bh - K.faceH, K.faceW, K.faceH); }   // v0.7.7.7b: whole from the left edge, ends on the band's bottom
    if (bannerTop) stText(bannerTop, K.faceX + 230, y0 + 32, 17, V5C.mint, 'left', 700);
    stText(bannerText, K.faceX + 230, y0 + (bannerTop ? 72 : bannerSub ? 60 : 72), bannerTop ? 36 : 40, '#ffffff', 'left', 900);
    if (bannerSub) stText(bannerSub, K.faceX + 230, y0 + (bannerTop ? 99 : 92), 17, '#c3c8d6', 'left', 500);
    drawNextTicket(DAYBAND.ticketX - DAYBAND.shift + 106, y0 + bh / 2, bannerDest);
  } else {
    rect(0, y0, W, bh, 'rgba(120,22,22,0.88)'); rect(0, y0, W, 3, '#ff8a6c'); rect(0, y0 + bh - 3, W, 3, '#4a0e0e');
    const sil = bannerBoss === 'digger' ? null : bossSilhouette(bannerBoss === 'shark' ? 'worm' : 'loco');
    if (sil) { const k = sil.height > bh - 8 ? 0.5 : 1, sw = sil.width * k, sh = sil.height * k, u = clamp(el / total, 0, 1), sx = Math.round(W + 40 - (W + sw + 80) * u); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.8; ctx.drawImage(sil, sx, Math.round(y0 + bh - sh - 4), sw, sh); ctx.globalAlpha = 1; }
    stText(bannerText, W / 2, y0 + 50, 40, '#ffffff', 'center', 900);
    if (bannerSub) stText(bannerSub, W / 2, y0 + 77, 18, '#ffd0c0', 'center', 500);
  }
  ctx.restore();
}

const JOIN = { sec: 2.6, melt: 260, kind: (from, to) => from === to ? null : from === 'star' ? 'tunnel' : to === 'star' ? 'portal' : 'prev' };   // melt = OLD_FADE in hd3d.js
function zoneJoin() {   // { kind, t, edge, from } while a join is on screen; edge = where the old place ends, 2D px
  if (scene !== 'battle' || !battle || !battle.trip || battle.result) return null;
  const t = battle.trip.t, day = battle.day;
  if (day <= 1 || (day - 1) % D.SEG_DAYS || t >= JOIN.sec) return null;
  const from = run ? C.zoneOf(run, day - 1) : null;
  const kind = from && JOIN.kind(from, zoneKey()); if (!kind) return null;
  const v = clamp((t / JOIN.sec - 0.2) / 0.8, 0, 1);
  const pad = kind === 'prev' ? JOIN.melt : 160, run2 = kind === 'prev' ? W + 2 * JOIN.melt : W + 340;   // 'prev': the whole blend starts and ends off screen
  return { kind, t, from, out: from === 'star', edge: Math.round((-pad + run2 * v * v) / 4) * 4 };
}
let oldShot = null;   // { key, pic }: one 3D picture of the place just left
function takeOldShot(from, day) {   // day = the first day in the new place
  const key = run.seed + ':' + run.runNo + ':' + day + ':' + from + ':' + cv.width;
  if (!oldShot || oldShot.key !== key) oldShot = { key, pic: zonePicture(from) };
  return oldShot;
}
function premakeShot() {   // the route map stands still: picture the place we are about to leave here, not as the day starts
  if (!run || run.day % D.SEG_DAYS || !hd.on || !hd.ready) return;   // not hd3dOn() (the night street is drawn flat); no battle here either
  const from = C.zoneOf(run, run.day);
  if (from === 'star') return;
  takeOldShot(from, run.day + 1); BG.setZone(zoneKey(), D.ZONES[zoneKey()]);
}
function prepJoin() {   // a road with no map (the last stretch): take it as the day starts
  if (run.day <= 1 || (run.day - 1) % D.SEG_DAYS || !hd3dOn()) return;
  const from = C.zoneOf(run, run.day - 1);
  if (JOIN.kind(from, zoneKey()) !== 'prev') return;
  takeOldShot(from, run.day); BG.setZone(zoneKey(), D.ZONES[zoneKey()]);
}
function hdJoin() {
  const j = zoneJoin(); if (!j) return null;
  if (j.kind !== 'prev') return { edge: j.edge, portal: j.kind === 'portal', mouth: j.out };
  const shot = takeOldShot(j.from, battle.day); if (!shot.pic) return null;
  const moved = j.edge + JOIN.melt;   // the old place goes with the edge, and its near ground keeps running past
  return { edge: j.edge, pic: shot.pic, key: shot.key, far: moved + j.t * 40, near: moved + j.t * groundVx(), split: 600 };
}
function zonePicture(zid) {   // the backdrop of a zone alone: no train, no people
  BG.setZone(zid, D.ZONES[zid]);
  const sky = hdSky(zid), haze = hdFogColor(zid, sky);
  const out = HD.render({
    hz: hd.hz, w: cv.width, h: cv.height, view: [1, 0, 0], ox: 0, speed: groundVx(), bob: 0, zid, bridge: !!(D.BG && D.BG.zones[zid] && D.BG.zones[zid].bridge),
    train3d: null, sceneKey: [hd.hz, zid, 0, bgOn() && BG.groundArt(zid) ? 1 : 0, treeNow(), springNow()].join('|'), tree: treeNow(), spring: springNow(), lookZid: null,
    camX: trainX, trainX, dips: [0, 0], wheelDust: 0, sway: 0, dmg: null, haze, haze2: hdFar[hdKey(zid)], shadowK: hd.shadowK, fogK: 0.7, sky, ground: BG.groundArt(zid),
    props: () => BG.propLanes(zid), train: null, tail: null, fronts: [], couplers: [], layers: [], dock: null, keep: null, join: null, fx: hd.fx, lights: [], red: [],
    orb: BG.skyArtOn(zid) && (HD.zoneLook ? (HD.zoneLook(zid).sky || {}).bands !== false : true) ? { x: W * HD_SKY.orbX, y: hd.hz * HD_SKY.orbY, r: 150 } : null,
  });
  if (!out) return null;
  const pic = document.createElement('canvas'); pic.width = out.width; pic.height = out.height; pic.getContext('2d').drawImage(out, 0, 0);
  return pic;
}
const DUST_R = [8, 12, 16, 22], DUST_DOT = 3;   // puff radii in dots
const DUST_RGB = { home: [166, 136, 108], sand: [186, 144, 96], storm: [148, 124, 116], star: [116, 114, 150], warm: [170, 132, 90] };
let dustKit = null;   // { key, tone: [ [shaded, sunlit] per zone, each [puffs] ] }
function dustPuff(rgb, r, seed) {
  const rnd = (i) => { const n = Math.sin((seed * 31 + i) * 127.1) * 43758.5453; return n - Math.floor(n); };
  const size = r * 2 + 2, s = document.createElement('canvas'); s.width = s.height = size;
  const x = s.getContext('2d'), img = x.createImageData(size, size), discs = [[0, 0, 0.66]];
  for (let k = 0; k < 7; k++) { const a = (k + rnd(k)) / 7 * Math.PI * 2, d = 0.42 + 0.22 * rnd(k + 9); discs.push([Math.cos(a) * d, Math.sin(a) * d, 0.22 + 0.2 * rnd(k + 20)]); }
  for (let y = 0; y < size; y++) for (let i = 0; i < size; i++) {
    const px = (i + 0.5 - size / 2) / r, py = (y + 0.5 - size / 2) / r; let a = 0;
    for (const q of discs) { const d = Math.hypot(px - q[0], py - q[1]) / q[2]; if (d < 1) a = Math.max(a, Math.min(1, (1 - d) * 2.6)); }
    const step = Math.floor(a * 6 + [0.1, 0.6, 0.85, 0.35][(i & 1) + (y & 1) * 2]) / 6; if (step <= 0) continue;
    const lit = 1 - py * 0.16 + (rnd(100 + i * 53 + y) - 0.5) * 0.07, o = (y * size + i) * 4;
    img.data[o] = rgb[0] * lit; img.data[o + 1] = rgb[1] * lit; img.data[o + 2] = rgb[2] * lit; img.data[o + 3] = Math.round(step * 255);
  }
  x.putImageData(img, 0, 0); return s;
}
function joinDust(t, edge, rnd, from, to) {
  const key = from + '>' + to;
  if (!dustKit || dustKit.key !== key) dustKit = { key, tone: [from, to].map((z, n) => [1, 1.2].map((lit, m) =>
    DUST_R.map((r, k) => dustPuff((DUST_RGB[z] || DUST_RGB.home).map((v) => Math.min(255, v * lit)), r, n * 17 + m * 7 + k + 1)))) };
  const left = clamp((JOIN.sec - t) / 0.45, 0, 1);
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 150; i++) {
    const high = Math.pow(rnd(i + 1), 2.2), life = (t * (0.55 + 0.35 * rnd(i + 2)) + rnd(i + 3)) % 1;
    const x = edge + (rnd(i + 4) + rnd(i + 5) - 1) * (340 - 230 * high) + (life - 0.5) * 150;
    const y = 728 - high * 320 - life * (24 + 60 * rnd(i + 6)) + (rnd(i + 7) - 0.5) * 60;
    const al = (0.9 - 0.68 * high) * (0.6 + 0.4 * rnd(i + 8)) * Math.min(1, 1.7 * Math.sin(Math.PI * life)) * left; if (al < 0.02) continue;
    const size = Math.min(3, Math.floor((1 - high) * 2.4 + rnd(i + 9) * 1.8));
    const puff = dustKit.tone[x - edge + (rnd(i + 10) - 0.5) * 260 > 0 ? 0 : 1][rnd(i + 11) < 0.35 + 0.4 * high ? 1 : 0][size];
    const w = puff.width * DUST_DOT * (0.8 + 0.45 * life);
    ctx.globalAlpha = al;
    ctx.drawImage(puff, Math.round((x - w / 2) / DUST_DOT) * DUST_DOT, Math.round((y - w / 2) / DUST_DOT) * DUST_DOT, Math.round(w), Math.round(w));
  }
  ctx.globalAlpha = 1;
}
function mouthDoor() {
  const jn = zoneJoin();
  if (!jn || jn.kind !== 'tunnel' || !jn.out) return null;
  return (hd.on && HD && HD.joinDoor && HD.joinDoor()) || { x: jn.edge + 44, y: H, hz: 0 };
}
function mouthBand(d, a, b) {
  const p = new Path2D();
  for (let y = -40, i = 0; y < H + 40; y += 8, i++) {
    const x = y + 4 <= d.y ? d.x : 640 + (d.x - 640) * (y + 4 - d.hz) / (d.y - d.hz);
    p.rect(Math.round(x / 4) * 4 + (i % 2) * 4 + a, y, b - a, 8);
  }
  return p;
}
function drawZoneJoin(hd3) {
  const jn = zoneJoin(); if (!jn) return;
  const { kind, t, edge, out: leaving } = jn;
  const rnd = (i) => { const n = Math.sin(i * 127.1) * 43758.5453; return n - Math.floor(n); };
  ctx.save();
  if (kind === 'tunnel') {
    const door = leaving && hd3 ? mouthDoor() : null;
    if (door) for (const [a, z, f] of [[0, 8, 0.25], [8, 16, 0.5], [16, 24, 0.75], [24, 4000, 1]]) { ctx.fillStyle = 'rgba(9,8,11,' + (0.3 * f).toFixed(3) + ')'; ctx.fill(mouthBand(door, a, z)); }
    else { ctx.fillStyle = 'rgba(9,8,11,' + (hd3 ? 0.3 : 0.62) + ')'; ctx.fillRect(edge, -8, Math.max(0, W - edge + 8), H + 16); }
    if (hd3 && HD && HD.joinGlow) {   // a round, weak light around each tunnel lamp
      ctx.globalCompositeOperation = 'lighter';
      for (const l of HD.joinGlow()) {
        if (l.x < edge + 40 || l.x > W + 60) continue;
        const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, 62 * l.k);
        g.addColorStop(0, 'rgba(255,160,72,0.34)'); g.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = g; ctx.fillRect(l.x - 62 * l.k, l.y - 62 * l.k, 124 * l.k, 124 * l.k);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!hd3) for (let x = edge + 180; x < W; x += 280) {   // the lamps on the tunnel wall
      const g = ctx.createRadialGradient(x, 168, 2, x, 168, 70);
      g.addColorStop(0, 'rgba(255,184,96,0.55)'); g.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 70, 98, 140, 140);
      ctx.fillStyle = 'rgba(255,208,140,0.95)'; ctx.fillRect(x - 4, 164, 8, 8);
    }
    for (let y = -8, i = 0; y < H && !(leaving && hd3); y += 28, i++) {   // the stone face of the mouth (leaving the long tunnel in 3D: hd3d's stone arch)
      const out = Math.round(rnd(i) * 3) * 4, wide = 44 + Math.round(rnd(i + 7) * 3) * 4;
      ctx.fillStyle = i % 2 ? '#453f41' : '#534c4b'; ctx.fillRect(edge - 32 - out, y, wide, 28);
      ctx.fillStyle = '#6f6661'; ctx.fillRect(edge - 32 - out, y, wide, 4);
      ctx.fillStyle = '#2a2628'; ctx.fillRect(edge - 32 - out, y + 24, wide, 4);
    }
  } else if (kind === 'prev') {
    joinDust(t, edge, rnd, jn.from, zoneKey());
  } else if (!(kind === 'portal' && hd3)) {   // in 3D the portal is the stone mouth itself (hd3d)
    const rgb = '66,78,102';
    ctx.fillStyle = 'rgba(' + rgb + ',0.24)';
    for (let k = 0; k < 3; k++) {   // three ragged sheets, each a little further back
      for (let y = -8, i = 0; y < H; y += 24, i++) {
        const x = edge - 100 + k * 56 + Math.round((rnd(i + k * 31) * 70 + Math.sin(t * 5 + i + k) * 12) / 4) * 4;
        ctx.fillRect(x, y, Math.max(0, W - x + 8), 24);
      }
    }
    ctx.fillStyle = 'rgba(' + rgb + ',0.85)';
    for (let i = 0; i < 90; i++) {
      const x = edge - 80 + ((rnd(i) * (W + 160) + t * (260 + 200 * rnd(i + 3))) % (W + 160)), y = rnd(i + 11) * H, s = rnd(i + 5) < 0.5 ? 4 : 8;
      if (x < W) ctx.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, s * 2, s);
    }
  }
  ctx.restore();
}
let topInk = true, topShown = true;   // the upper canvas: drawn on in this frame / in the page. An empty one still costs the browser a full screen of mixing
let sideTrackBattle = null, sideTrackRun = null;
function syncSideTrack() {
  const b = scene === 'battle' ? battle : null, o = b && b.boss;
  if (!b || !(o && bossKind(o) === 'raid' || b.bossPending === 'raid')) { BG.setSideTrack(false); return; }
  const share = groundShare(454), distance = trainX * share;
  if (sideTrackBattle !== b) { sideTrackBattle = b; sideTrackRun = null; }
  const lead = 2 + (W + 180) / Math.max(1, RUN_LOOK.speed * VIEW.bgSpeed * share);
  if (!sideTrackRun && (o || b.trip.t >= b.trip.sec * D.TRIP.bossAppearFrac - lead))
    sideTrackRun = { start: o ? distance - W - 180 : distance, end: null };
  if (!sideTrackRun) { BG.setSideTrack(false); return; }
  const gone = o && o.dead && o.fall && (o.fall.engine || 0) + (o.fallDx || 0) + 540 > W + 20;
  const range = BG.trackRange(sideTrackRun, distance, gone);
  BG.setSideTrack(range.from < W + 100, range, hd3dOn());
}
function draw() {
  drawPicture(); present.show();
  if (topInk !== topShown) { topShown = topInk; cvTop.style.display = topShown ? 'block' : 'none'; }
}
function drawPicture() {
  const wantExact = scene === 'title' && titleHDReady();
  if (wantExact !== exactK) { exactK = wantExact; fit(); }
  ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0);
  ctx.imageSmoothingEnabled = false;   // v0.7.2: pictures are drawn 1:1 (a canvas resize resets this flag)
  hudTips.length = 0;
  ctx.clearRect(0, 0, W, H);
  if (topInk) { topCtx.setTransform(pixelK, 0, 0, pixelK, 0, 0); topCtx.clearRect(0, 0, W, H); topInk = false; }
  updateHudDom();
  syncSideTrack();
  if (scene === 'final') syncFinalWho();
  if (overlay === 'route' && routeView) { drawRoute(); return; }   // 0.10n: the map covers the station (and the title on the very first run)
  if (scene === 'night' || scene === 'eve' || scene === 'final' && !!finalResult && !!finalResult.cancelled) {
    drawStreet();
    if (scene === 'night' && !talk && run && run.night) I4NOTE.draw(D, { ctx: ctx, W: W, quiet: !!overlay, noHint: !firstStop(),
      font: function (size) { return stFont(size, 800); }, text: function (s, x, y, size, col, al) { stText(s, x, y, size, col, al, 800); },
      rect: function (x, y, w, h, big) { stBox(x + 1, y + 1, w - 2, h - 2, big ? 10 : 8, V5C.panel, big ? V5C.mint : V5C.rule, 2); } });
    drawTalk(); return;
  }
  const titleScene = scene === 'title';
  if (titleScene && drawHDTitle()) return;   // v0.8.6: the ash field in 3D with the whole train on it
  if (titleScene) { const k = titleZoom(); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2); }
  if (titleScene && TITA.on) { drawTitleScene(); drawTitleFx(); ctx.restore(); return; }   // v0.7.7b: the picture instead of the stand-in train
  const shk = VIEW.shakeOff ? 0 : fx.shake * shakeMul();
  const sw = performance.now() / 1000 * Math.PI * 2 * FEEL.shakeHz;   // 12-24: one short up-and-down shiver instead of a random jump every frame
  const sx = shk > 0 ? Math.sin(sw * 0.7) * shk * FEEL.shakeSide : 0;
  const sy = shk > 0 ? Math.sin(sw) * shk : 0;
  ctx.save();
  const kk = VIEW.shakeOff || scene !== 'battle' ? 0 : shakeMul();   // the gun kick follows the shake setting; the crosshair is drawn after the restore
  ctx.translate(snapPx(sx + impact.kickX(kk)), snapPx(sy + impact.kickY(kk)));
  const zs = scene === 'battle' ? zoomScale() : 1;
  if (zs !== 1) { const zx = fx.zoom.x - BG.lag() + camSweepOff(), zy = fx.zoom.y; ctx.translate(zx, zy); ctx.scale(zs, zs); ctx.translate(-zx, -zy); }
  const bgx = bgOn(), hd3 = hd3dOn();
  if (hd3) drawHD(battle);
  else {
  drawBackground();
  const lagX = bgx ? BG.lag() : 0;
  ctx.save();
  ctx.translate(snapPx(-lagX + camSweepOff() + lurchOff()), 0);   // v0.7.3: the camera lag moves the picture of the train and the fight (draw only; aim and hitboxes are untouched)
  if (bgx) BG.drawPuffs();
  drawTrain(battle);
  if (plantSceneOn()) { drawPlantHero(); if (plantTime() < D.PLANT.panEnd) { drawComps(battle); drawHero(battle); } }
  else if (battle) { drawWorld(battle); drawFx(); drawOverlays(battle); }
  ctx.restore();   // end of the camera-lag shift
  if (bgx) BG.drawFG(trainX - BG.lag());   // the foreground props sit on the bottom screen edge, below every enemy's foot line
  }   // end of the flat view
  if (window.I4ROAD && battle && scene === 'battle') window.I4ROAD.rush(ctx, hdValley() ? 'warm' : zoneKey(), trainX - (bgx ? BG.lag() : 0), trainV);
  ctx.restore();
  if (bgx) BG.drawLinesAsh();
  drawZoneJoin(hd3);
  drawArriveCam();
  if (battle && run && scene === 'battle') {
    drawLowVignette(battle);
    if (!arriving() && !talk && overlay !== 'lose') drawHud(battle);   // 12-26: the lost screen stands on a clean scene
    const above = !talk && bannerT > 0 && bannerKind === 'day' ? topCtx : mainCtx;   // v0.7.7.7b: the day band and the face cover the tag tickets
    if (above === topCtx) { topInk = true; topCtx.setTransform(pixelK, 0, 0, pixelK, 0, 0); }
    const lost = battle.result === 'lose', bossBand = bannerKind === 'boss' && bannerT > 0;   // v0.9a (25): nothing over the lose screen, no face over the boss band
    if (!lost) underCut(above, 0, function () { ctx = above; drawBanner(); ctx = mainCtx; });
    if (!talk && !lost && !bossBand && !dayBandUp()) underCut(mainCtx, fill.left - D.FACE.x, drawFaceCut);   // v0.7.7.2 (13): no battle speech bubble over a dialogue box
    const drop = lineDrop();
    if (drop) { ctx.save(); ctx.translate(0, drop); }
    if (!talk && !lost && !overlay) { drawStory(); if (storyT <= 0 || storyHeld()) I4RADIO.draw(D, { ctx: ctx, W: W, font: function (s) { return stFont(s, 700); }, text: function (str, x, y, s, color, align) { stText(str, x, y, s, color, align, 700); }, rect: rect, plate: function (x, y, w, h) { sayPlate(x, y, w, h); } }); }
    if (drop) ctx.restore();
    if (!overlay && !battle.result && !sweepActive()) { ctx = above; drawCrosshair(battle); ctx = mainCtx; }   // the crosshair stays on top of the band
  }
  drawTalk();
  if (titleScene) { drawTitleFx(); ctx.restore(); }
  if (scene === 'loading') text('...', W / 2, H / 2, 24, '#fff', 'center');
}

function arriving() { return scene === 'battle' && winT > 0 && !talk; }
function skipArrive() { if (D.BG.arrive.hold - winT >= D.BG.arrive.skipAfter) winT = 0.001; }
function drawArriveCam() {
  const held = scene === 'battle' && !!talk;   // the arrival talk: the camera stays where the arrival left it
  if (!arriving() && !held) return;
  const A = D.BG.arrive, C2 = A.cam, el = held ? A.hold : A.hold - winT;
  const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const s = 1 + (C2.s - 1) * ease(el / C2.inT), x = C2.fromX + (C2.toX - C2.fromX) * ease((el - C2.panAt) / C2.panT);
  const k = cv.width / W, sw = W / s, sh = H / s;   // the focus stays inside the picture, so no edge is ever uncovered
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, (x - x / s) * k, (C2.y - C2.y / s) * k, sw * k, sh * k, 0, 0, cv.width, cv.height);
  ctx.restore();
}

const hdValley = () => (scene === 'final' || scene === 'plant') && !!finalResult && finalResult.final.outcome === 'arrive';   // at 푸른골
function hd3dOn() {
  if (!hd.on || !(hdValley() || (run && (scene === 'battle' || scene === 'final' ? battle : dockRest())))) return false;   // the panels after a day (and after a loss) keep the 3D behind them
  if (hd.ready === null) hd.ready = HD.init();
  if (!hd.ready) hd.on = false;   // no WebGL: the whole game behaves as the old screen (no platform stop offset)
  return hd.ready;
}
const INKS = ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'putImageData'];
function inkWatch(l) {
  l.watched = true;
  for (const n of INKS) { const f = l.x[n]; if (typeof f === 'function') l.x[n] = function () { l.inked = true; return f.apply(this, arguments); }; }
}
function hdCanvas(name, w, h, m, fn) {   // run normal draw code into its own layer canvas
  const l = HD.layer(name, w, h), main = ctx;
  if (!l.watched) inkWatch(l);
  l.x.setTransform(1, 0, 0, 1, 0, 0); l.x.clearRect(0, 0, l.c.width, l.c.height); l.x.setTransform(m);
  l.x.imageSmoothingEnabled = false;
  l.inked = false;
  ctx = l.x; hd.boards = true;
  try { BG.paintWith(l.x, D.BG.hz, fn); } finally { ctx = main; hd.boards = false; }   // bg25d draws with its own ctx (the hero's wind rows), so swap that too
  l.key = l.inked ? null : 'empty';
  return l;
}
const hdBoard = (i, w, h, m, fn) => HD.sendBoard(i, hdCanvas('board', w, h, m, fn));
let hdSlots = 9;   // only grows, so the canvas is not reallocated when a row of enemies comes and goes
function hdAtlas(list, m) {
  if (cv.width > 1280) return list.map((it, i) => ({ canvas: hdBoard(i, cv.width, cv.height, m, it.fn), z: it.z, shadow: it.shadow, fx: it.fx, own: it.own, glow: it.glow, rim: it.rim }));
  const w = cv.width, h = cv.height, pw = w + 2, ph = h + 2;   // 2 px of empty gutter so no board samples its neighbour
  hdSlots = Math.max(hdSlots, list.length);
  const cols = Math.min(hdSlots, Math.floor(HD.maxTex() / pw), Math.ceil(Math.sqrt(hdSlots * ph / pw))), rows = Math.ceil(hdSlots / cols);
  const AW = pw * cols, AH = ph * rows, l = HD.layer('atlas', AW, AH), main = ctx;
  l.x.setTransform(1, 0, 0, 1, 0, 0); l.x.clearRect(0, 0, l.c.width, l.c.height);
  return list.map((it, i) => {
    const cx = i % cols, cy = Math.floor(i / cols);
    l.x.save();
    l.x.setTransform(1, 0, 0, 1, 0, 0); l.x.beginPath(); l.x.rect(cx * pw, cy * ph, w, h); l.x.clip();
    l.x.setTransform(m.a, m.b, m.c, m.d, m.e + cx * pw, m.f + cy * ph);
    l.x.imageSmoothingEnabled = false;
    ctx = l.x; hd.boards = true;
    try { BG.paintWith(l.x, D.BG.hz, it.fn); } finally { ctx = main; hd.boards = false; l.x.restore(); }
    const u0 = cx * pw / AW, u1 = (cx * pw + w) / AW, v0 = cy * ph / AH, v1 = (cy * ph + h) / AH;
    return { canvas: l, uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], z: it.z, shadow: it.shadow, fx: it.fx, own: it.own, glow: it.glow, rim: it.rim };
  });
}
function hdLayers(b, m, g) {   // the same draw order as drawWorld
  const out = [], bobY = carBob(0), crewY = crewBob(), zP = g.zPeople, rowY = D.FIELD.rowY;
  const add = (z, shadow, fn, fxl, own) => out.push({ z, shadow, fn, fx: !!fxl, own: !!own });
  const moved = (dy, fn) => { ctx.save(); ctx.translate(0, dy); fn(); ctx.restore(); };
  if (BG.sideTrack().active) add(g.rowZ(455), false, () => {
    BG.setTrackArt(A.img[treeNow() ? 'train/track_strip_green' : 'train/track_strip_dry']);
    BG.drawSideTrack(BG.sideTrack().distance);
  });
  const calm = (scene === 'final' || scene === 'plant') && hdValley();   // arrived at 푸른골: the fight's leftovers are not part of the picture
  const swept = calm || hdValley() || dockRest() || (!!b.trip && b.trip.arrived && !!run && run.day >= D.DAYS_TOTAL);
  const walker = (e) => e.kind === 'ground' && e.st === 'walk', en = calm ? [] : b.enemies;
  if (!swept) add(zP, false, () => { if (bgOn()) BG.drawPuffs('roll'); drawPuddles(b); drawTowMines(b); drawDeckMarks(b, bobY); gearFx.drawScorch(); if (SV) SV.drawGround(ctx, b, groundVx()); drawKit('drawBack', b); });
  if (gearFx.hasRope()) add(zP, false, () => gearFx.drawRope());   // the harpoon line: behind the people, as in drawWorld
  const t3 = hdCar3d(g), zC = t3 ? t3.standZ : zP;   // on the 3D car the people and gear stand on the planks, not at its edge
  const person = () => { if (t3) out[out.length - 1].rim = true; };
  const train = !!b.boss && bossKind(b.boss) === 'raid';
  const raid = !!b.boss && behindPeople(b.boss) && (train ? !calm && !hdValley() && !dockRest() : !swept);
  if (raid) add(train ? g.rowZ(468) : g.zRail, train || bossKind(b.boss) === 'storm', () => drawBoss(b));   // the machine's layer is mostly dust: no shadow
  if (b.comps.length) { add(zC, true, () => moved(crewY, () => drawComps(b))); person(); }   // an empty layer is not worth a canvas and an upload
  const rising = !swept && wormRising(b);
  const zW = b.boss && !raid ? g.rowZ(wormGy(b.boss) + 3) : 0;
  if (b.boss && !swept && !raid && !rising) add(zW, true, () => drawBoss(b));
  lineUp(b);
  for (let r = 2; r >= 0; r--) {
    if (r === 1 && !calm) add(g.rowZ(rowY[1]), false, () => drawSandBehind(b));
    const wr = !swept && hasWreck(r);
    if (!wr && !en.some((e) => walker(e) && rowIdx(e) === r)) continue;
    add(g.rowZ(rowY[r]), true, () => { BG.drawFootDust(r, b.zone === 'home'); if (wr) drawWrecks(r); drawWalkers(b, r); });
  }
  if (en.some((e) => !walker(e))) add(zP, true, () => {   // hanging ones back line first, as in drawWorld
    const hang = (e) => e.kind === 'ground' && e.st === 'cling';
    BG.drawFootDust('roof', b.zone === 'home');
    en.filter(hang).sort((p, q) => rankOf(q) - rankOf(p) || spreadOf(p).dy - spreadOf(q).dy || p.id - q.id).forEach((e) => drawEnemy(b, e));
    en.filter((e) => !walker(e) && !hang(e)).sort((p, q) => rankOf(q) - rankOf(p)).forEach((e) => drawEnemy(b, e));
  });
  if (rising) add(zW, true, () => drawBoss(b));
  if (!calm) add(zP, false, () => { drawArriveGhosts(); drawStatusMarks(b); drawVeils(b); drawMags(); });
  add(zC, true, () => moved(crewY, () => drawHero(b))); person();
  if (fx.spr.some((q) => q.man) || fx.cases.some((c) => c.man) || (!calm && b.bullets.some(manShot))) add(zC, false, () => { if (!calm) drawManShots(b); drawManFx(); }, false, true);   // own light (no tint), still under the gear
  add(t3 ? zC : g.zNear + 1, true, () => { moved(bobY, () => { drawRearShield(b); if (artOf(D.ART.tailcar)) drawGearArt(b); }); drawPlatePieces(); });
  if (!calm && gearFx.lamplit()) { add(zP, false, () => drawLampLight(b, 2), true); out[out.length - 1].glow = true; }
  if (!calm) add(zP, false, () => {
    if (fx.wallFlash > 0) rect(D.ART.tailcarX + 8, GEO.deckY + bobY, D.ART.tailcarRearX - 8, 30, 'rgba(255,80,60,' + (fx.wallFlash * 2.5 * flashMul()).toFixed(3) + ')');
    drawLampMarks(b); drawShots(b, bobY); drawBossSign(b, bobY); drawFx(); drawOverlays(b);
  }, true);
  return hdAtlas(out, m);
}
function hdSunGlow(hz) {   // warm light spilling round the sun: it breaks up the disc's hard ring and tints the cloud bellies near it
  const x = W * HD_SKY.orbX, y = hz * HD_SKY.orbY, gr = ctx.createRadialGradient(x, y, 30, x, y, 330);
  gr.addColorStop(0, 'rgba(255,170,96,0.34)'); gr.addColorStop(0.28, 'rgba(255,146,86,0.26)'); gr.addColorStop(0.6, 'rgba(230,120,90,0.11)'); gr.addColorStop(1, 'rgba(200,110,100,0)');
  const rim = ctx.createRadialGradient(x, y, 78, x, y, 196);   // brightest just outside the disc's own edge
  rim.addColorStop(0, 'rgba(255,176,96,0)'); rim.addColorStop(0.23, 'rgba(255,176,96,0.34)'); rim.addColorStop(0.5, 'rgba(255,160,90,0.14)'); rim.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gr; ctx.fillRect(x - 330, y - 330, 660, 660); ctx.fillStyle = rim; ctx.fillRect(x - 196, y - 196, 392, 392); ctx.restore();
}
function nightRidge(x, o, par, base, amp) {   // the top of one layer of night mountains at screen x
  const u = (x - o) * 0.004, h = Math.abs(Math.sin(u * 1.7 + par * 9)) * 0.6 + Math.abs(Math.sin(u * 4.3 + par * 4)) * 0.28 + Math.sin(u * 13.1) * 0.06;
  return Math.round((base - amp * h) / 2) * 2;
}
let nightParts = null;
function nightArt(hz) {
  if (nightParts && nightParts.hz === hz) return nightParts;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [stars, s] = sheet(W, hz), [moon, m] = sheet(200, 200), [clouds, c] = sheet(W, 170);
  const dot = (x, y, w, h, col) => { s.fillStyle = col; s.fillRect((x + W) % W, y, w, h); };
  const band = (x) => hz * 0.30 + Math.sin(x / W * Math.PI * 2) * hz * 0.17;
  for (let i = 0; i < 2600; i++) {
    const x = Math.floor(hash01(i * 5 + 11) * W), d = (hash01(i * 5 + 12) + hash01(i * 5 + 13) - 1) * 62, y = Math.round((band(x) + d) / 2) * 2;
    if (y < 0 || y > hz - 40) continue;
    const near = 1 - Math.abs(d) / 62, dust = Math.sin(x * 0.031) + Math.sin(x * 0.083 + d * 0.11) > 1.0;   // dark dust lanes cut the band
    if (near > 0.55 && !dust && i % 3 === 0) dot(x, y, 6, 4, 'rgba(120,136,196,0.10)');
    dot(x, y, 2, 2, dust ? 'rgba(9,11,24,0.55)' : 'rgba(174,186,232,' + (0.10 + 0.34 * near).toFixed(2) + ')');
  }
  for (let i = 0; i < 230; i++) {
    const x = Math.floor(hash01(i * 3 + 1) * W), y = Math.floor(hash01(i * 3 + 2) * (hz - 40)), mid = i % 9 === 0;
    dot(x, y, mid ? 2 : 1, mid ? 2 : 1, mid ? '#b9c2e8' : hash01(i * 3 + 3) > 0.5 ? '#7c86b4' : '#565f86');
  }
  const halo = m.createRadialGradient(100, 100, 24, 100, 100, 98);
  halo.addColorStop(0, 'rgba(176,192,246,0.34)'); halo.addColorStop(0.35, 'rgba(150,168,230,0.13)'); halo.addColorStop(1, 'rgba(140,160,220,0)');
  m.fillStyle = halo; m.fillRect(0, 0, 200, 200);
  for (let dy = -28; dy < 28; dy += 2) {
    const w = Math.round(Math.sqrt(28 * 28 - (dy + 1) * (dy + 1)) / 2) * 2;
    for (let dx = -w; dx < w; dx += 2) {   // craters, the dark seas and a shaded left rim
      const sea = Math.hypot((dx + 9) / 1.3, dy + 7) < 9 || Math.hypot(dx - 8, (dy - 10) * 1.4) < 8 || Math.hypot(dx + 2, dy - 2) < 5;
      const rim = dx < -w + 6 + (((dx + dy) >> 1) & 1) * 4;
      m.fillStyle = sea ? '#a9b1d2' : rim ? '#bcc4e0' : hash01(dx * 31 + dy * 7 + 900) > 0.88 ? '#cdd3ea' : '#e4e8f8';
      m.fillRect(100 + dx, 100 + dy, 2, 2);
    }
  }
  for (const [cx, cy, r] of [[14, -10, 5], [-4, 16, 4], [19, 6, 3], [4, -19, 2]]) { m.fillStyle = '#9ea6c8'; m.fillRect(100 + cx - r, 100 + cy - r, r * 2, r * 2); m.fillStyle = '#f6f8ff'; m.fillRect(100 + cx - r, 100 + cy + r, r * 2, 2); }
  for (const [type, w, h, x, foot, seed] of [['bank', 176, 22, 40, 128, 611], ['puff', 30, 13, 382, 138, 617], ['streak', 130, 12, 640, 58, 619], ['torn', 66, 17, 1140, 104, 631]]) {
    for (const shift of [0, -W]) paintCloud(c, type, w, h, seed, x + shift, foot, ['rgba(30,36,70,0.55)', 'rgba(46,56,98,0.62)', 'rgba(104,120,172,0.62)'], -0.35, -0.94);
  }
  nightParts = { hz, stars, moon, clouds };
  return nightParts;
}
const RIDGE_W = 256, RIDGE_KEEP = 24, ridgePieces = new Map();
function ridgePiece(i, hz, par, base, amp, col, litCol, edge, deep) {
  const key = hz + ',' + par + ',' + i;
  let c = ridgePieces.get(key);
  if (c) return c;
  if (ridgePieces.size >= RIDGE_KEEP) { const k = ridgePieces.keys().next().value; c = ridgePieces.get(k); ridgePieces.delete(k); }   // the oldest one is painted over
  else { c = document.createElement('canvas'); }
  c.width = RIDGE_W; c.height = hz + 2;   // (setting the size also empties it)
  const g = c.getContext('2d'), box = (x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); }, from = i * RIDGE_W;
  let prev = nightRidge(from - 204, 0, par, base, amp), slope = 0;   // slope: columns gone down since the last crest
  for (let x = -200; x < RIDGE_W; x += 4) {
    const top = nightRidge(from + x, 0, par, base, amp);
    slope = top > prev ? slope + 1 : top < prev ? 0 : slope;
    prev = top;
    if (x < 0) continue;
    box(x, top, 4, hz + 2 - top, col);
    if (slope) {   // a wedge of light that widens down the slope, broken into dots at its lower edge
      const d = Math.round(Math.min(deep, 2 + slope * 0.9) / 2) * 2;
      box(x, top, 4, d, litCol);
      if ((x >> 2) & 1) box(x, top + d + 2, 2, 2, litCol);
      box(x, top, 4, 2, edge);
    }
  }
  ridgePieces.set(key, c);
  return c;
}
function hdNightSky(hz, off, t) {
  nightOff = off;
  const gr = ctx.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, '#0a0c1c'); gr.addColorStop(0.55, '#181d38'); gr.addColorStop(0.85, '#2c3560'); gr.addColorStop(1, '#41486c');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, hz + 2);
  const art = nightArt(hz), wrapAt = (v) => Math.floor(((v % W) + W) % W);
  const sx = wrapAt(off * 0.06);
  ctx.drawImage(art.stars, sx, 0); ctx.drawImage(art.stars, sx - W, 0);
  for (let i = 0; i < 14; i++) {   // the few big ones twinkle
    const x = wrapAt(hash01(i * 3 + 401) * W + off * 0.06), y = Math.floor(8 + hash01(i * 3 + 402) * (hz - 90)), on = Math.sin(t * 1.7 + i * 2.3) > -0.3;
    rect(x, y, 3, 3, on ? '#f2f5ff' : '#9aa4cc');
    if (on && i % 3 === 0) { rect(x - 3, y + 1, 9, 1, 'rgba(210,220,255,0.55)'); rect(x + 1, y - 3, 1, 9, 'rgba(210,220,255,0.55)'); }
  }
  const mx = 1070, my = Math.round(hz * 0.50);
  if (!skyNoSun) ctx.drawImage(art.moon, mx - 100, my - 100);   // the night stop brings its own small moon
  const cx = wrapAt(off * 0.2);
  ctx.drawImage(art.clouds, cx, 20); ctx.drawImage(art.clouds, cx - W, 20);
  for (const [par, base, amp, col, litCol, edge, deep] of [[0.35, hz - 34, 62, '#232a49', '#36416a', '#56659a', 22], [0.7, hz - 6, 44, '#141829', '#222b49', '#3c4a78', 14]]) {
    const o = Math.floor(off * par);
    for (let i = Math.floor(-o / RIDGE_W); i * RIDGE_W + o < W; i++) ctx.drawImage(ridgePiece(i, hz, par, base, amp, col, litCol, edge, deep), i * RIDGE_W + o, 0);
    const mist = ctx.createLinearGradient(0, hz - (par > 0.5 ? 26 : 52), 0, hz + 2);
    mist.addColorStop(0, 'rgba(92,108,160,0)'); mist.addColorStop(1, par > 0.5 ? 'rgba(92,108,160,0.42)' : 'rgba(92,108,160,0.30)');
    ctx.fillStyle = mist; ctx.fillRect(0, hz - 52, W, 54);
    if (par > 0.5) {   // a few windows still lit under the near ridge
      const gap = 430;
      for (let n = Math.floor((-o - 60) / gap); n * gap + o < W; n++) {
        const x = n * gap + o + Math.floor(hash01(n * 13 + 77) * 200), y = hz - 14 - Math.floor(hash01(n * 13 + 78) * 3) * 4;
        if (hash01(n * 13 + 79) < 0.3) continue;
        for (const [dx, dy] of [[0, 0], [9, 2], [26, 0]]) { rect(x + dx - 2, y + dy - 2, 7, 6, 'rgba(255,170,80,0.18)'); rect(x + dx, y + dy, 3, 2, '#ffc878'); }
      }
    }
  }
}
let skyNoSun = false;   // the night stop dims this sky: a sun left in it shows as a dark disc beside the moon
function nightSkyKey(zl, zid, hz, off, t, noSun) {
  const wrapAt = (v) => Math.floor(((v % W) + W) % W), far = zl.haze2 || hdFar[hdKey(zid)];
  const k = [zid, hz, noSun ? 1 : 0, wrapAt(off * 0.06), wrapAt(off * 0.2), Math.floor(off * 0.35), Math.floor(off * 0.7), far ? far.join() : ''];
  for (let i = 0; i < 14; i++) k.push(wrapAt(hash01(i * 3 + 401) * W + off * 0.06), Math.sin(t * 1.7 + i * 2.3) > -0.3 ? 1 : 0);
  return k.join();
}
let skyRowC = null;
function skyRow(src, y) {
  if (!skyRowC) { const c = document.createElement('canvas'); c.width = W; c.height = 1; skyRowC = c.getContext('2d'); }
  skyRowC.clearRect(0, 0, W, 1);
  skyRowC.drawImage(src, 0, y, W, 1, 0, 0, W, 1);
  return skyRowC.canvas;
}
function hdSky(zid, noSun, tall = 0) {   // the current sky and far mountains, painted for this eye height (tall: rows painted above the screen)
  const z = D.ZONES[zid], L = RUN_LOOK.layer, hz = hd.hz, t = battle ? battle.time : 0;
  const cam = (trainX - BG.lag()) * farPace(), off = cam * L.far * D.BG.art.farParallax;
  const zl = HD.zoneLook ? HD.zoneLook(zid) : {}, sk = zl.sky || {};
  const name = tall ? 'sky_tall' : noSun ? 'sky_nosun' : 'sky';
  const stop = tall ? null : farStopView();
  const key = zl.tunnel && !tall ? nightSkyKey(zl, zid, hz, off, t, noSun) + (stop ? '|' + Math.round(stop.x) + ':' + stop.a.toFixed(2) : '') : null;   // the title draws more onto its tall sky: always painted anew
  if (key) {
    const kept = HD.layer(name, W, H);
    if (kept.key === key) { nightOff = off; skyNoSun = !!noSun; return kept; }
  }
  const made = hdCanvas(name, W, H + tall, new DOMMatrix().translate(0, tall), () => BG.paintWith(ctx, hz, () => {
    skyNoSun = !!noSun;
    rect(0, -tall, W, H + tall, skyGradientH(zid, z, hz));
    if (zl.tunnel) hdNightSky(hz, off, t);
    else if (zl.meadow) hdWarmSky(hz, off, t);
      else if (zl.canyon) HD.canyonSky(ctx, W, hz, off, t, skyNoSun);
    else if (BG.skyArtOn(zid)) { BG.drawSkyArt(zid); if (sk.dust) hdDustSky(sk.dust, hz, t); if (sk.bands !== false && !BG.drawSkyBands(zid, off, D.ZTINT[zid] || '#ffffff', zid === 'star', Object.assign({}, D.SKYBANDS, HD_SKY, { noOrb: skyNoSun }))) BG.drawSkyDrift(zid, cam, t); ctx.globalAlpha = sk.farAlpha || 1; BG.drawFarArt(zid, off, 24); ctx.globalAlpha = 1; if (sk.glow && !skyNoSun) hdSunGlow(hz); }
    const zoneArt = window.I4ZONE && !tall && !noSun && run && scene !== 'title' && !hdValley();
    if (zoneArt) window.I4ZONE.sky(ctx, W, hz, zid, zoneNth(zid), t);
    ctx.drawImage(skyRow(ctx.canvas, hz - 3 + tall), 0, 0, W, 1, 0, hz - 1, W, 16);
    const far = zl.haze2 || hdFar[hdKey(zid)];
    if (far) {   // the feet of the far hills melt into the same colour as the far end of the ground
      const c = far.map((v) => Math.round(v * 255)).join(','), gr = ctx.createLinearGradient(0, hz - 46, 0, hz + 2);
      gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(1, 'rgba(' + c + ',1)');
      ctx.fillStyle = gr; ctx.fillRect(0, hz - 46, W, 62);
    }   // carry the foot of the far art down to where the ground plane ends: no bright line at the horizon
    if (zoneArt) window.I4ZONE.landmark(ctx, W, hz, zid, zoneDay(), zoneNth(zid), off, t, far || [0.55, 0.46, 0.4], run.seed + ':' + zoneDay(), !!hdFog[hdKey(zid)], hdFog[hdKey(zid)]);
    if (zoneArt && stop) window.I4ZONE.farTower(ctx, hz, stop, t, far || [0.55, 0.46, 0.4], hdFog[hdKey(zid)]);
  }));
  made.key = key;
  return made;
}
function treeNow() { return C.treeDaysOf(run && !run.ended ? run : village); }
const hdDawn = () => scene === 'plant' || scene === 'final' ? !!(finalResult && finalResult.final.outcome === 'arrive') : !!(run && run.day >= D.DAYS_TOTAL);
const springNow = () => hdDawn() || !run || run.ended || (scene === 'title' && titleZone() === 'warm') ? 1 : Math.max(0, Math.min(1, (run.day - D.DAYS_TOTAL + 4) / 4));
const DAWN_SUN = { x: 1081, up: 140 };   // the single sun over 푸른골, on the valley side, approach to planting (the 3D light comes from there)
function hdWarmSky(hz, off, t) {
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  const dawn = hdDawn();
  (dawn ? ['#6f8cc0', '#9aa6cc', '#d8aec0', '#f6c4ac', '#ffe2b8'] : ['#6a98bc', '#8fb4c8', '#bcc8bc', '#ecc8a4', '#f9deaa']).forEach((c, i) => g.addColorStop([0, 0.3, 0.55, 0.77, 1][i], c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 2);
  const sx = DAWN_SUN.x, sy = hz - DAWN_SUN.up, lv = HD.greenLevel(treeNow()), art = HD.valleyBackdrop({ lv, dry: [1, 0.7, 0.4, 0, 0][lv] * (1 - 0.7 * springNow()), dawn });
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 260);
  halo.addColorStop(0, dawn ? 'rgba(255,236,206,0.95)' : 'rgba(255,244,196,0.95)'); halo.addColorStop(0.2, dawn ? 'rgba(255,200,170,0.5)' : 'rgba(255,220,150,0.5)'); halo.addColorStop(1, 'rgba(255,214,150,0)');
  if (!skyNoSun) { ctx.fillStyle = halo; ctx.fillRect(sx - 270, sy - 270, 540, 540); }
  const disc = (cx, cy, r, col) => { ctx.fillStyle = col; for (let j = -r; j < r; j += 2) { const half = Math.round(Math.sqrt(Math.max(0, r * r - (j + 1) ** 2))); ctx.fillRect(cx - half, cy + j, half * 2, 2); } };
  if (!skyNoSun) { disc(Math.round(sx), Math.round(sy), 26, dawn ? '#ffe4c2' : '#fff2bc'); disc(Math.round(sx), Math.round(sy), 22, dawn ? '#fff2e2' : '#fff9da'); }
  const drift = (set, list, P, speed, alpha = 1) => {
    ctx.globalAlpha = alpha;
    for (const [k, at, y] of list) { const im = set[k], x = Math.round((((at + off * 0.06 + t * speed) % P) + P) % P) - im.width; if (x < W) ctx.drawImage(im, x, Math.round(hz * y) - (im.height >> 1)); }
    ctx.globalAlpha = 1;
  };
  drift(art.small, [[0, 420, 0.54], [1, 1560, 0.3], [2, 2450, 0.16]], 2900, 2.2, 0.85);
  drift(art.big, [[0, 470, 0.25], [1, 1500, 0.34], [2, 2600, 0.22]], 3200, 4.6);
  const strip = (im, par, y) => { const x = -Math.round((((-off * par) % im.width) + im.width) % im.width); ctx.drawImage(im, x, y); ctx.drawImage(im, x + im.width, y); };
  strip(art.far, 0.1, hz + 2 - art.far.height);
  strip(art.mid, 0.2, hz + 2 - art.mid.height);
  strip(art.floor, 0.34, hz + 2 - art.floor.height);
  if (!skyNoSun) {   // shafts of light falling from the sun across the hills: bright at the sun, gone before the horizon
    const c = dawn ? '255,224,200' : '255,240,186', sh = ctx.createLinearGradient(0, sy, 0, hz + 2);
    sh.addColorStop(0, `rgba(${c},0.2)`); sh.addColorStop(0.7, `rgba(${c},0.12)`); sh.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = sh;
    for (const [dx, w, sway] of [[-430, 90, 0], [-240, 46, 2], [-90, 70, 4], [120, 58, 1]]) {
      const x = sx + dx + Math.sin(t * 0.23 + sway) * 14;
      ctx.beginPath(); ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy); ctx.lineTo(x + w, hz + 2); ctx.lineTo(x, hz + 2); ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(70,82,88,0.75)';
  for (let i = 0; i < 5; i++) {
    const x = Math.round((((760 + i * 34 + (i % 2) * 19 - t * 9 + off * 0.2) % 1700) + 1700) % 1700) - 200, y = Math.round(hz * 0.3 + (i % 3) * 13), f = Math.sin(t * 5 + i) > 0 ? 2 : 0;
    ctx.fillRect(x - 6, y - f, 4, 2); ctx.fillRect(x - 2, y, 4, 2); ctx.fillRect(x + 2, y - f, 4, 2);
  }
}
function hdDustSky(d, hz, t) {
  const gr = ctx.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, d[0]); gr.addColorStop(1, d[1]);
  ctx.globalAlpha = 0.88; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, hz + 2); ctx.globalAlpha = 1;
  const cx = Math.round(W * HD_SKY.orbX), cy = Math.round(hz * 0.44);
  if (!skyNoSun) {
    if (!hdDustSky.sun) {   // one fixed dot mask: the same 30 px disc and 84 px reach, without rings
      const c = document.createElement('canvas'); c.width = c.height = 168;
      const x = c.getContext('2d');
      for (let py = 0; py < 168; py += 2) for (let px = 0; px < 168; px += 2) {
        const r = Math.hypot(px + 1 - 84, py + 1 - 84); if (r >= 84) continue;
        const u = Math.max(0, Math.min(1, (r - 22) / 16)), core = 0.94 * (1 - u * u * (3 - 2 * u));
        const halo = 0.3 * Math.pow(1 - r * r / (84 * 84), 2), grain = ((px >> 1) * 13 + (py >> 1) * 7) % 17 / 17;
        const a = Math.floor((core + halo * (1 - core)) * 64 + grain) / 64;
        if (a > 0) { x.fillStyle = 'rgba(248,236,196,' + a + ')'; x.fillRect(px, py, 2, 2); }
      }
      hdDustSky.sun = c;
    }
    ctx.drawImage(hdDustSky.sun, cx - 84, cy - 84);
  }
  ctx.fillStyle = 'rgba(214,190,138,0.16)';
  for (let i = 0; i < 16; i++) {
    const len = 90 + (i * 53) % 190, x = ((i * 397 + t * (14 + (i % 5) * 6)) % (W + 300)) - 300, y = 18 + (i * 71) % Math.max(1, hz - 60);
    ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(len / 2) * 2, 2); ctx.fillRect(Math.round((x + len * 0.3) / 2) * 2, Math.round(y / 2) * 2 + 2, Math.round(len * 0.25) * 2, 2);
  }
}
const hdDmg = new WeakMap();
function hdDamage(tb) {
  const ratio = battle ? clamp(battle.wall.hp / battle.wall.max, 0, 1) : 1;
  let stage = 0;
  for (const at of D.ART.damageAt) if (ratio < at) stage++;
  if (!(stage > 0 && A.dmg && A.dmg[stage])) return null;
  let byStage = hdDmg.get(tb.img);
  if (!byStage) hdDmg.set(tb.img, byStage = []);
  if (!byStage[stage]) {
    const c = byStage[stage] = document.createElement('canvas'); c.width = tb.img.width; c.height = tb.img.height;
    const x = c.getContext('2d');
    for (const d of A.dmg[stage]) { const im = A.pieces[d.piece]; if (im) x.drawImage(im, d.x, d.y); }
  }
  return byStage[stage];
}
const hdFog = {}, hdFar = {};
const HD_SKY = { feather: 40, puffs: true, orbX: 0.17, orbY: 0.84, orbTint: '#ffb066' };   // the sun sinks behind the far hills, on the side the 3D light comes from
const HD_LAMP = { x: 478, y: 408 };   // the red lamp on the tail car picture (logical px)
function hdLights(g, t3) {
  const flame = Math.sin(trainX * 0.07) + 0.6 * Math.sin(trainX * 0.191);   // the oil lamp is not quite steady
  const out = [{ x: HD_LAMP.x, y: HD_LAMP.y + (t3 ? t3.lampDrop : 0) + carBob(0), z: g.zNear - 14, reach: 300, glow: 56 + 4 * flame, c: [1.0, 0.36, 0.16], power: 1.0 + 0.1 * flame }];
  for (const e of fx.blasts) { const k = clamp(e.life / e.total, 0, 1); out.push({ x: e.x, y: e.y - 10, z: 30, reach: 160 + e.r * 3, glow: 40 + e.r, c: [1.0, 0.62, 0.26], power: 1.8 * k }); }
  for (const f of fx.flashes) out.push({ x: f.x, y: f.y, z: g.zNear - 30, reach: f.big ? 360 : 260, glow: f.big ? 54 : 36, c: [1.0, 0.76, 0.40], power: f.big ? 1.7 : 1.2 });
  for (const c of fx.cones) out.push({ x: c.x + Math.cos(c.a) * c.range * 0.5, y: c.y + Math.sin(c.a) * c.range * 0.5, z: 0, reach: 140 + c.range, glow: 70, c: [1.0, 0.50, 0.16], power: 1.3 * clamp(c.life / c.total, 0, 1) });
  return out.slice(0, 8);
}
const zoneDay = () => battle ? battle.day : run ? run.day : 0;
const zoneNth = (zid) => window.I4ZONE && run && !run.ended && scene !== 'title' && !hdValley() ? window.I4ZONE.visit((d) => C.zoneOf(run, d), D.SEG_DAYS, zoneDay(), zid) : 1;
const hdKey = (zid) => zid + '|' + hd.hz + '|' + (BG.skyArtOn(zid) ? 1 : 0) + (hdDawn() ? '|dawn' : '') + (zoneNth(zid) > 1 ? '|again' + zoneNth(zid) : '');
let hdProbe = null;
function hdRow(src, y) {   // read one row through a side canvas: reading the sky canvas itself makes the browser draw it on the CPU from then on
  if (!hdProbe) { const c = document.createElement('canvas'); c.width = W; c.height = 1; hdProbe = c.getContext('2d', { willReadFrequently: true }); }
  hdProbe.clearRect(0, 0, W, 1); hdProbe.drawImage(src, 0, y, W, 1, 0, 0, W, 1);
  return hdProbe.getImageData(0, 0, W, 1).data;
}
function hdFogColor(zid, sky, tall = 0) {   // distance fog = the sky just above the far hills, so the far ground turns lighter, not darker
  const key = hdKey(zid);
  if (!hdFog[key]) {
    const px = hdRow(sky.c, Math.max(0, hd.hz - 85 + tall)), c = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) { c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; }
    hdFog[key] = c.map((v) => v / (W * 255) * 0.86);
    const low = hdRow(sky.c, Math.max(0, hd.hz - 6 + tall)), f = [0, 0, 0];
    for (let i = 0; i < low.length; i += 4) { f[0] += low[i]; f[1] += low[i + 1]; f[2] += low[i + 2]; }
    hdFar[key] = f.map((v) => v / (W * 255) * 0.9);
  }
  return hdFog[key];
}
const hdTrainOf = (tb) => ({ tail: tb, fronts: D.ART.v76.fronts.map((k) => A.it[k]), x: D.ART.tailcarX, deckRight: D.ART.tailcarX + D.ART.tailcarRearX,
  wheelImg: A.img['train/wheel_g'], wheelR: tb.meta.wheel_radius, hubR: D.ART.wheelHubR, bogieImg: A.img['train/bogie_g'], bogieTopOff: D.ART.v76.bogieTopOff, couplerImg: A.img['train/coupler_g'] });
function drawHD(b) {
  if (scene === 'plant') b = plantBattle;
  const bgx = bgOn(), ox = snapPx(-(bgx ? BG.lag() : 0) + camSweepOff() + lurchOff());   // whole canvas pixels, as the flat view does
  const cur = ctx.getTransform();   // shake and zoom are already on it
  const view = [cur.a / pixelK, cur.e / pixelK, cur.f / pixelK];
  const m = ctx.getTransform().translate(ox, 0);
  const zid = hdValley() ? 'warm' : b ? zoneKey() : D.ZONES[C.zoneOf(run, run.day)] ? C.zoneOf(run, run.day) : 'home', g = HD.geo(hd.hz);   // b is null after a resume
  const join = hdJoin();
  BG.setZone(zid, D.ZONES[zid]);
  const sky = hdSky(zid), haze = hdFogColor(zid, sky);
  let train = null, tail = null;
  const fronts = [], couplers = [];
  let dips = [0, 0];
  const tb = A.it['train/tail_body'];
  if (newCarOn()) {
    const AR = D.ART, V6 = AR.v76;
    train = hdTrainOf(tb);
    tail = { i: 0, wheelX: tb.meta.wheel_centres_x, bogieX: tb.meta.bogie_centres_x };
    if (bgx) dips = [snapPx(Math.max(BG.dip(0), BG.dip(1))), snapPx(Math.max(BG.dip(2), BG.dip(3)))];
    const stretch = Math.sin(trainX * swayPace() * 0.011) * 2 * Math.min(1, trainV * 1.4), oyT = Math.round(GEO.deckY - tb.meta.deck_y);
    let prevX = AR.tailcarX, prevBob = carBob(0);
    for (let i = 1; i <= 3; i++) {
      const fb = A.it[V6.fronts[(i - 1) % 2]]; if (!fb) continue;
      const bob = carBob(i, 0.05 * i), x = Math.round(frontCarX(i) - (i === 1 ? stretch : stretch * 1.4));
      fronts.push({ i, wheelX: fb.meta.wheel_centres_x, bogieX: fb.meta.bogie_centres_x, dx: x - frontCarX(i), bob, sway: swayOf(bob) });
      couplers.push({ x: snapPx((x + fb.w + prevX) / 2 + 3), y: snapPx(oyT + 98 + (bob + prevBob) / 2) });
      prevX = x; prevBob = bob;
    }
  }
  const dk = dockView(b);
  const red = window.I4ZONE ? window.I4ZONE.lamps(zid, zoneNth(zid), trainX, performance.now() / 1000, g.zFarRail + 320, settings.shake !== 'normal') : [];
  const t3 = train && hdCar3d(g);
  if (t3) t3.feet = !b || scene === 'plant' ? [] : (downedFor() >= 0 ? [] : [[b.hero.x, B.heroFeetY() + D.HERO.art.footDropCombat, 17]]).concat(b.comps.map((c) => [c.x, B.compFeetY() + D.HERO.art.footDropCombat, 19]));
  const out = HD.render({
    hz: hd.hz, w: cv.width, h: cv.height, view, ox, speed: groundVx(), bob: carBob(0), zid, bridge: !!(D.BG && D.BG.zones[zid] && D.BG.zones[zid].bridge),
    train3d: t3 || null,
    sceneKey: [hd.hz, zid, newCarOn() ? 1 : 0, bgx && BG.groundArt(zid) ? 1 : 0, treeNow(), springNow()].concat(t3 ? [t3.y, t3.depth] : []).join('|'), tree: treeNow(), spring: springNow(), lookZid: hdDawn() ? 'dawn' : null,
    camX: trainX - (bgx ? BG.lag() : 0) - (plantSceneOn() ? plantView.pan / groundShare(PLANT_FOOT) : 0), trainX, dips, wheelDust, sway: swayOf(carBob(0)), dmg: train ? hdDamage(tb) : null,
    haze, haze2: hdFar[hdKey(zid)], shadowK: hd.shadowK, fogK: 0.7, sky, ground: BG.groundArt(zid), props: () => plantSceneOn() ? plantPropLanes(zid) : BG.propLanes(zid),
    train, tail, fronts, couplers, layers: (b ? hdLayers(b, m, g) : []).concat(plantSceneOn() ? hdPlantLayers(m, g) : [], hdEndLayers(m, g, dk)),
    dock: dk, keep: plantSceneOn() ? hdPlantKeep() : null, join,
    fx: hd.fx, lights: train ? hdLights(g, t3) : [], red, orb: BG.skyArtOn(zid) && (HD.zoneLook ? (HD.zoneLook(zid).sky || {}).bands !== false : true) ? { x: W * HD_SKY.orbX, y: hd.hz * HD_SKY.orbY, r: 150 } : null,
  });
  if (!out) return;
  ctx.save(); ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0); ctx.drawImage(out, 0, 0, W, H); ctx.restore();
  if (red.length) window.I4ZONE.fixtures(ctx, red);
}

const NIGHT3D = { width: 660, floor: 465, drop: 15 };   // floor - drop = the 2D platform top (450)
function hdNightOn() {
  if (!hd.on || scene !== 'night' || !run || !C.stationNow(run)) return false;
  if (hd.ready === null) hd.ready = HD.init();
  return hd.ready;
}
function dotMoon(mx, my) {   // a moon of 2 px blocks; the halo thins out by an ordered dither, with no ring edges
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], R = 18, HR = 60, STEP = 0.035;
  for (let y = -HR; y < HR; y += 2) for (let x = -HR; x < HR; x += 2) {
    const d = Math.hypot(x + 1, y + 1);
    if (d >= HR) continue;
    let col;
    if (d < R) {
      const sea = Math.hypot((x + 7) / 1.3, y + 5) < 6 || Math.hypot(x - 5, (y - 7) * 1.4) < 5 || Math.hypot(x + 2, y - 2) < 3;
      const rim = Math.hypot(x + 7, y + 5) > R - 1 + (((x + y) >> 1) & 1) * 3;   // the shaded side
      col = rim ? '#a7b0cc' : sea ? '#b4bbd6' : hash01(x * 31 + y * 7 + 900) > 0.86 ? '#ccd3e6' : '#e2e6f2';
    } else {
      const k = 1 - (d - R) / (HR - R), a = Math.floor(0.26 * k * k / STEP + (B4[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16) * STEP;
      if (a <= 0) continue;
      col = 'rgba(180,196,246,' + a.toFixed(3) + ')';
    }
    ctx.fillStyle = col; ctx.fillRect(mx + x, my + y, 2, 2);
  }
}
function nightStopKey(zid) {
  const far = hdFar[hdKey(zid)];
  return ['stop', hdKey(zid), Math.round(trainX - BG.lag()), battle ? battle.time : 0, HD.greenLevel(treeNow()), springNow(), far ? far.join() : ''].join('|');
}
function hdNightSkyOf(zid) {   // the night light of the zone just passed: its own sky dimmed to deep blue, stars and a small moon
  const key = nightStopKey(zid), kept = HD.layer('nightsky', W, H);
  if (kept.key === key) return kept;
  const day = hdSky(zid, true);
  const made = hdCanvas('nightsky', W, H, new DOMMatrix(), () => {
    const hz = hd.hz;
    ctx.drawImage(day.c, 0, 0, W, H);
    const gr = ctx.createLinearGradient(0, 0, 0, hz + 16);
    gr.addColorStop(0, 'rgba(8,11,28,0.90)'); gr.addColorStop(0.65, 'rgba(14,20,44,0.82)'); gr.addColorStop(1, 'rgba(52,48,70,0.70)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    window.I4NIGHT.nightSky(ctx, W, hz, paintCloud);   // 12-24: stars, moonlit clouds, far lights (fx-night.js)
    dotMoon(Math.round(W * 0.19) * 2, 112);   // left of the middle: the stop's big thing has the right half
  });
  const low = hdRow(made.c, Math.max(0, hd.hz - 30)), c = [0, 0, 0];
  for (let i = 0; i < low.length; i += 4) { c[0] += low[i]; c[1] += low[i + 1]; c[2] += low[i + 2]; }
  made.haze = c.map((v) => v / (W * 255));
  made.key = key;
  return made;
}
function hdVaultOn() {   // the vault station behind the departure / return street, in 3D
  if (!hd.on || scene !== 'eve') return false;
  if (hd.ready === null) hd.ready = HD.init();
  return hd.ready;
}
let vaultSky = null;
const hubCarsOn = () => HUBA.on && (scene === 'eve' || scene === 'night') && train3dOn('hub');
function hubCars(cam) {   // the train in the vault and at a stop as boxes (hd3dhub.js): where each car, bogie and gangway stands now
  const L = hubLay(), HA = D.HUB.art, bg = A.img['train/bogie_g'], wh = A.img['train/wheel_g'], drop = NIGHT3D.drop, gap = hubGap();
  const night = scene === 'night', used = (id) => !!(night && run && run.night && run.night.used[id]);
  const list = [], bogies = [], gangs = [];
  L.cars.forEach((c, i) => {
    const art = hubArtId(c.id), r = S3ART.rooms[art], cx = c.x0 + r.w / 2 - cam, row = hubCarFeet(c) + drop, next = L.cars[i + 1];
    list.push({ id: c.id, art, img: r.img, w: r.w, h: r.h, d: r.d, deep: r.deep, bare: r.bare, cuts: r.cuts, x0: 640 - r.w / 2, y0: hubCarTop(c) + drop, cx, row, bx: r.bogieX,
      deck: art === 'tail' ? r.floorY : null, lit: art !== 'empty' && !used(c.id) });
    if (bg) for (const bx of r.bogieX) bogies.push(c.x0 + bx - cam);
    if (next) gangs.push({ cx: c.x1 + gap / 2 - cam, fl: row, fr: hubCarFeet(next) + drop, open: hubOpenCar(c.id) || hubOpenCar(next.id), reach: hubArtId(next.id) === 'tail' ? HA.tailReach : 0 });
  });
  return { night, gap, list, bogies, gangs,
    wheel: wh && { img: wh, dx: HA.wheelDx, y: D.HUB.floorY + HA.wheelCentreDy + drop },
    bogie: bg && { img: bg, y0: D.HUB.floorY + HA.wheelCentreDy - HA.bogieTopOff + drop } };
}
function drawHDVault(cam) {
  const g = HD.geo(hd.hz), cur = ctx.getTransform(), camX = -cam / g.s(g.zPeople);
  if (!vaultSky) { const k = document.createElement('canvas'); k.width = k.height = 4; const c = k.getContext('2d'); c.fillStyle = '#140f12'; c.fillRect(0, 0, 4, 4); vaultSky = { c: k }; }   // the sky pass wants a layer; the cave covers it
  const camMax = Math.max(0, hubWorldW() - W), haze = [0.10, 0.07, 0.08];
  const cars = HUBA.on && train3dOn('hub') ? hubCars(cam) : null;   // also behind the loading bar (warmHub), before there is a scene
  const out = HD.render({
    hz: hd.hz, w: cv.width, h: cv.height, view: [cur.a / pixelK, cur.e / pixelK, cur.f / pixelK - NIGHT3D.drop], ox: 0, bob: 0, zid: 'vault', night: false,
    bridge: false, sceneKey: [hd.hz, 'vault', camMax].concat(cars ? cars.list.map((c) => c.art) : []).join('|'), hubCars: cars, tree: 0, camX, trainX: 0, dips: [0, 0], sway: 0, dmg: null, haze, haze2: haze, shadowK: hd.shadowK, fogK: 0.7, sky: vaultSky,
    ground: null, props: () => [], train: null, tail: null, fronts: [], couplers: [], layers: [], dock: null, station: null,
    vault: { camMax, cam, t: performance.now() / 1000 }, fx: hd.fx, lights: [], orb: null,
  });
  if (!out) return false;
  ctx.save(); ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0); ctx.drawImage(out, 0, 0, W, H); ctx.restore();
  return true;
}
function drawHDNight(cam) {
  const zid = D.ZONES[C.zoneOf(run, (run.night.seg - 2) * D.SEG_DAYS + 1)] ? C.zoneOf(run, (run.night.seg - 2) * D.SEG_DAYS + 1) : 'home';
  const g = HD.geo(hd.hz);
  BG.setZone(zid, D.ZONES[zid]);
  const sky = hdNightSkyOf(zid), haze = sky.haze;
  const cur = ctx.getTransform(), camX = trainX - Math.round(cam) / g.s(g.zPeople);
  const camEnd = Math.max(0, hubWorldW() - W);   // the station is laid out for the right end of the walk, where the whole stop is in view
  const cars = hubCarsOn() ? hubCars(cam) : null;
  const out = HD.render({
    hz: hd.hz, w: cv.width, h: cv.height, view: [cur.a / pixelK, cur.e / pixelK, cur.f / pixelK - NIGHT3D.drop], ox: 0, bob: 0, zid, night: true,
    bridge: !!(D.BG && D.BG.zones[zid] && D.BG.zones[zid].bridge), sceneKey: [hd.hz, zid, 'night', BG.groundArt(zid) ? 1 : 0, treeNow(), springNow()].concat(cars ? cars.list.map((c) => c.art) : []).join('|'), hubCars: cars, tree: treeNow(), spring: springNow(),
    camX, trainX, dips: [0, 0], sway: 0, dmg: null, haze, haze2: haze, shadowK: hd.shadowK, fogK: 0.7, sky,
    ground: BG.groundArt(zid), props: () => BG.propLanes(zid), train: null, tail: null, fronts: [], couplers: [], layers: [], dock: null,
    station: { x0: hubLay().total - camEnd, width: NIGHT3D.width, floor: NIGHT3D.floor, scroll: Math.round(cam) - camEnd, id: C.stationNow(run), t: performance.now() / 1000 },
    fx: hd.fx, lights: [], orb: null,
  });
  if (!out) return false;
  ctx.save(); ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0); ctx.drawImage(out, 0, 0, W, H); ctx.restore();
  return true;
}

window.I4GAME = {
  events: function (evs) { onEvents(evs); },   // for tests and captures: play battle events without the battle
  muzzles: function () {   // for tests: the living muzzle flashes and where the barrel tips were last painted
    const tip = function (who) { const t = drawnTip.get(who); return t ? { x: t.x, y: t.y, a: t.a } : null; };
    return { flashes: fx.spr.filter(function (q) { return q.muzzle; }).map(function (q) { return { kind: q.muzzle, x: q.x, y: q.y, a: q.a, t: q.t }; }),
      hero: tip('hero'), comps: battle ? battle.comps.map(function (c) { return { type: c.type, tip: tip(c) }; }) : [],
      rounds: battle ? battle.bullets.filter(function (u) { return u._by && u._dx != null; }).map(function (u) { return { who: u.owner, x: u._ox + u._dx, y: u._oy + u._dy, a: u._way + u._da }; }) : [] };
  },
  headAngle: function (id) { return Math.round(headState(id).a * 180 / Math.PI); },   // read-only, for checking that gun heads do not shake
  get scene() { return scene; },
  get overlay() { return overlay; },
  get run() { return run; },
  get route() { return overlay === 'route' && routeView ? { seed: routeView.m.seed, can: routeView.m.can.slice(), sel: routeView.sel, from: routeView.from } : null; },
  dockState: () => { const v = dockView(battle); return { rem: dock.rem, on: dock.on, v: trainV, id: v && v.id }; },   // check jobs: where the platform is
  get battle() { return battle; },
  get village() { return village; },
  get tune() { return tune; },
  get street() { return street; },
  get finalResult() { return finalResult; },
  get lastSettle() { return lastSettle; },
  get charmChoices() { return charmChoices; },
  get snapshot() { return snapshot; },
  get cheatBusy() { return cheatBusy; },
  cheat: Cheat,
  cheatJump: cheatJump,
  get cheatPanel() { return cheatPanel; },
  act: act,
  equipAdd: function (id, lv) { act('equipAdd', id + '|' + (lv || 1)); },
  slotsDelta: function (n) { act('slotsDelta', String(n)); },
  loadout: function (id) { act('loadout', id); },
  repair: function () { act('repair'); },
  buy: function (id) { act('buy', id); },
  replace: function (slot) { act('replace', String(slot)); },
  replaceCancel: function () { act('replaceCancel'); },
  pickLoadout: function (id) { act('pickLoadout', id); },
  get talk() { return talk; },
  talkStart: function (id, lines) { if (lines) D.TALK[id] = lines; return startTalk(id, null); },   // test hook: a talk by id (or an ad hoc one for the screenshots)
  talkAdvance: function () { talkPress(); },
  faceOffer: function (type, line, onceKey) { return faceOffer(type, line, onceKey); },   // test hook: the cut-in limiter still decides
  tick: function (sec) { let t = sec; while (t > 0) { const d = Math.min(0.05, t); update(d); t -= d; } draw(); },
  step: function (dt) { update(dt); },   // timing jobs: one frame's update and one picture, measured apart (tool/perf.js)
  prewarm: function () { prewarmValleys(); },   // what frame() does once a second (timing jobs run without frames)
  paint: function () { draw(); },
  input: input,
  mouse: mouse,
  HD: HD, fit: fit, present: present,
  view: function (on, hz, k, light) { if (on != null) hd.on = !!on; if (hz) hd.hz = hz; if (k != null) hd.shadowK = k; if (light != null) for (const n in hd.fx) hd.fx[n] = !!light; draw();return { on: hd.on, hz: hd.hz, info: hd.ready ? HD.info() : null }; },
};

const BOOT_FILES = 400;   // about how many files the first load asks for (only the bar uses it)
const BOOT_PICS_WAIT = 60000;   // how long the title, station and small-people pictures are waited for before the game starts without them
function bootBar(k) {
  const el = document.getElementById('bootBar');
  if (el && el.style) el.style.width = Math.round(Math.min(1, k) * 100) + '%';
  return new Promise(function (r) { if (el && typeof el.offsetWidth === 'number') setTimeout(r, 0); else r(); });
}
function bootWatch() {   // the bar follows the files as they arrive
  if (typeof PerformanceObserver !== 'function') return null;
  let got = 0;
  const po = new PerformanceObserver(function (l) { got += l.getEntries().length; bootBar(Math.min(0.7, got / BOOT_FILES * 0.7)); });
  try { po.observe({ type: 'resource', buffered: true }); } catch (e) { return null; }
  return po;
}
function zonesSoon() {
  const out = [scene === 'title' && titleBg, 'vault'];
  if (!run || run.ended) return out.concat(C.zoneOf(null, 1)).filter(Boolean);
  out.push(C.zoneOf(run, run.day));
  const left = D.SEG_DAYS - 1 - (run.day - 1) % D.SEG_DAYS;
  if (run.day >= D.DAYS_TOTAL - 1) out.push('warm');
  else if (left < 2) out.push(...C.routeCandidates(run, C.segOf(run.day) + 1));
  return [...new Set(out.filter(Boolean))];
}
function prewarmValleys() {
  if (!hd.on || !HD.prewarmValley) return;
  if (PHONE) {
    const zones = zonesSoon();
    HD.wantFloors(zones.flatMap((z) => (z === 'warm' ? [0, 0.25] : [0]).map((k) => [z, BG.groundArt(z), z === 'warm' ? Math.min(1, springNow() + k) : 0, z === 'warm' ? HD.greenLevel(treeNow()) : 4])));
    if (!zones.includes('warm')) return;
  }
  const lv = HD.greenLevel(treeNow()), s = springNow(), dawn = hdDawn(), dry = [1, 0.7, 0.4, 0, 0];
  for (const l of [lv, Math.min(4, lv + 1)]) {
    for (const k of [s, Math.min(1, s + 0.25)]) { HD.prewarmValley({ lv: l, dry: dry[l] * (1 - 0.7 * k), dawn }); HD.prewarmGround('warm', BG.groundArt('warm'), k, l); }
    if (!dawn && run && run.day >= D.DAYS_TOTAL - 1) HD.prewarmValley({ lv: l, dry: dry[l] * (1 - 0.7), dawn: true });
  }
}
async function prewarmZones() {
  if (PHONE) prewarmValleys();
  else if (hd.on && HD.prewarmGround) {
    try {
      for (const zid of ['home', 'sand', 'storm', 'star', 'vault']) HD.prewarmGround(zid, BG.groundArt(zid), 0);
      for (const spring of [1, 0, 0.75, 0.5, 0.25]) HD.prewarmGround('warm', BG.groundArt('warm'), spring, HD.greenLevel(treeNow()));   // the valley floor greens day by day
    } catch (e) { console.warn('[boot] floors are painted later: ' + e); }
  }
  const zids = bg25.ready ? D.ZONE_ORDER : [];
  for (let i = 0; i < zids.length; i++) {
    try {
      BG.ensureZone(zids[i], D.ZONES[zids[i]]); BG.propLanes(zids[i]);
      if (!hd.on) BG.groundRows(zids[i]);
      warmZone(zids[i], i === 0);
    } catch (e) { console.warn('[boot] region ' + zids[i] + ' is made later: ' + e); }
    await bootBar(0.75 + 0.18 * (i + 1) / zids.length);
  }
  if (hd.on && hd.ready && HD.warmTunnel) {   // the long tunnel's walls, one per turn of the bar (23 MB kept; painted on first entry they froze phones)
    try { for (let i = 0; i < 20 && HD.warmTunnel(hd.hz); i++) await bootBar(0.93); } catch (e) { console.warn('[boot] tunnel walls are painted later: ' + e); }
  }
  await warmHub();
  if (Music.prepare) Music.prepare(D);
}
async function warmHub() {   // the vault behind the title: its cars' pictures one per turn of the bar, then one look along the whole train (the card reads pictures and scenery on first sight)
  if (!hd.on || !HD.warmHubCar || !HUBA.on || !train3dOn('hub')) return;
  if (hd.ready === null) hd.ready = HD.init();
  if (!hd.ready) return;
  const list = hubCars(0).list, end = Math.max(0, hubWorldW() - W);
  for (let i = 0; i < list.length; i++) { try { HD.warmHubCar(list[i], false); } catch (e) { console.warn('[boot] car ' + list[i].id + ' is made later: ' + e); } await bootBar(0.93 + 0.04 * (i + 1) / list.length); }
  ctx.setTransform(pixelK, 0, 0, pixelK, 0, 0);
  for (let i = 0; i < 40; i++) { let ok = true; try { ok = drawHDVault(0); } catch (e) { /* told below */ } if (ok) break; await new Promise((r) => setTimeout(r, 50)); }   // the wall's stone pieces are still being read
  for (let cam = 0; cam < end;) { cam = Math.min(end, cam + W); try { drawHDVault(cam); } catch (e) { console.warn('[boot] the vault is made later: ' + e); return; } await bootBar(0.97 + 0.03 * cam / end); }
}
function warmZone(zid, cars) {   // the 3D scenery of one region (and, asked for, the train), built once without being shown (HD.warmUp)
  if (!hd.on || !HD.warmUp) return;
  if (hd.ready === null) hd.ready = HD.init();
  if (!hd.ready) return;
  const sky = hdSky(zid), haze = hdFogColor(zid, sky);
  const tb = cars && newCarOn() ? A.it['train/tail_body'] : null, g = tb && HD.geo(hd.hz);
  const fronts = !tb ? [] : [1, 2, 3].map((i) => { const fb = A.it[D.ART.v76.fronts[(i - 1) % 2]]; return fb && { i, wheelX: fb.meta.wheel_centres_x, bogieX: fb.meta.bogie_centres_x, dx: 0, bob: 0, sway: 0 }; }).filter(Boolean);
  HD.warmUp({
    hz: hd.hz, w: cv.width, h: cv.height, view: [1, 0, 0], ox: 0, bob: 0, zid, bridge: !!(D.BG.zones[zid] && D.BG.zones[zid].bridge),
    train3d: (tb && hdCar3d(g)) || null, sceneKey: 'boot|' + zid, tree: treeNow(), spring: 1, lookZid: null, camX: 0, trainX: 0, dips: [0, 0], wheelDust: [], sway: 0, dmg: null,
    haze, haze2: hdFar[hdKey(zid)], shadowK: hd.shadowK, fogK: 0.7, sky, ground: BG.groundArt(zid), props: () => BG.propLanes(zid),
    train: tb ? hdTrainOf(tb) : null, tail: tb ? { i: 0, wheelX: tb.meta.wheel_centres_x, bogieX: tb.meta.bogie_centres_x } : null, fronts, couplers: [], layers: [], dock: null, join: null, fx: hd.fx, lights: [], red: [], orb: null,
  });
}
function bootDone() {   // taken away after the first frames are on screen
  const el = document.getElementById('boot');
  if (!el || !el.remove) return;
  let n = 0;
  const step = function () { if (++n < 3) requestAnimationFrame(step); else el.remove(); };
  requestAnimationFrame(step);
  setTimeout(function () { el.remove(); }, 1500);
}
async function boot() {
  fit();
  const watch = bootWatch();
  try {
    await Promise.race([
      Promise.all([document.fonts.load('12px Galmuri11'), document.fonts.load('bold 12px Galmuri11'), document.fonts.load('10px Galmuri9'), document.fonts.load("700 12px 'Noto Sans KR'", '\uac00')]),
      new Promise(function (r) { setTimeout(r, 2500); }),
    ]);
  } catch (e) { /* fall back to the default font */ }
  const artOn = new URLSearchParams(location.search).get('art') !== '0';
  D.ART.v76.plain = D.ART.v76.plain.concat(GEAR_PARTS);
  try { await loadArt(D, artOn); } catch (e) { console.warn('[art] loader failed: ' + e); A.on = false; }
  const sets = [];
  if (A.on && SMALL_ON) sets.push((async function () { try { await loadSmall('assets/small/', SMALL_V); smallRulePoints(); } catch (e) { console.warn('[small] pictures failed, older ones stay: ' + e); } })());
  if (artOn) sets.push((async function () { try { await loadTitleArt(); } catch (e) { console.warn('[title] pictures failed: ' + e); TITA.on = false; TITA.ui = false; } })());
  if (artOn) sets.push((async function () { try { await loadHubArt(); } catch (e) { console.warn('[hub] pictures failed, grey stand-in stays: ' + e); S3ART.rooms = {}; HUBA.on = false; HUB_RAIL = D.HUB.floorY + 51; } })());   // v0.7.7b
  let giveUp = 0;
  await Promise.race([Promise.all(sets), new Promise(function (r) { giveUp = setTimeout(r, BOOT_PICS_WAIT); })]);
  clearTimeout(giveUp);
  try {
    if (artOn && A.on && artOf(D.ART.tailcar)) RAIL_Y = D.railTopY();   // v0.7.5: the rail head touches the wheel rims of the car picture
    BG.init(ctx, D, RAIL_Y);
    BG.setJointHook(function () { sfx('railJoint'); });
    BG.setBase(RUN_LOOK.speed);
    BG.setFlat(new URLSearchParams(location.search).get('bg') === 'flat');
    BG.setLow(new URLSearchParams(location.search).get('q') === 'low');   // v0.7.4: lighter mode (no far prop lanes / front lane)
    bg25.ready = true;
    await BG.loadSlots(D, artOn);
    applyArtUi();
  } catch (e) { console.warn('[bg] 2.5D background failed, flat one used: ' + e); BG.setFlat(true); }
  if (watch) watch.disconnect();
  for (const id of artUiOn ? GEAR_THUMB_IDS : []) { try { gearThumb(id, true); } catch (e) { console.warn('[boot] gear picture ' + id + ' is made later: ' + e); } }
  await prewarmZones();
  setupPane();
  setupCheat();
  UI.installUi();   // dev/ui: frame pictures for ui.css and the HUD plates
  scene = 'title';
  if (migrated && (migrated.run || migrated.refund)) { goEve(); eveOk = true; eveMsg = migratedLine(migrated); }
  renderUI();
  requestAnimationFrame(frame);
  bootDone();
}
boot();
