(function (root) {
  'use strict';
  const D = {};

  D.VER_TAG = '0.21';                     // v0.7: the one place to bump per release; index.html's ?v= tags must match (a test checks it)
  D.VERSION = 'v' + D.VER_TAG;

  D.SAVE_VERSION = 4;   // v0.8b: village.stats / village.unlocked (version 3 saves are migrated once, see core.migrateSaves)
  D.SAVE = { run: 'i0004_gb04_run', village: 'i0004_gb04_village', settings: 'i0004_settings' };   // settings survive "wipe the save"
  D.SAVE_KEY = D.SAVE.run;   // old name still read by game.js (v0.2 code path); same key as the run save

  D.SETTINGS = {
    volumeMax: 10,
    volumeNow: 7,                                   // level 7 = the loudness before v0.9c (D.SFX_VOLUME)
    volumeSample: 'charm',                          // the short sound played when the level changes
    shakeModes: ['normal', 'low', 'off'],
    defaults: { volume: 7, music: 7, shake: 'normal', fullscreen: false, guideReplay: false },
    shakeMul: { normal: 1, low: 0.4, off: 0 },      // also scales the camera zooms
    flashMul: { normal: 1, low: 1, off: 0.35 },     // shake off also softens the flashes
  };

  D.GUIDE = {
    order: ['aim', 'walk', 'reload', 'gear', 'climb', 'settle', 'shop', 'eve'],
    aimHits: 3,        // different enemies hit by the hero
    walkPx: 80,        // two steps
    walkFoldS: 12,     // 12-24: an ignored walk line folds after this long on screen
    reloadMinS: 2.5,   // the line stays at least this long even though the empty gun reloads by itself
    gearS: 6,
  };

  D.LOSE_TIPS = {
    rat:    ['grenade', 'flame'],
    cart:   ['grenade', 'turret'],
    bike:   ['mine', 'turret'],
    glider: ['turret', 'harpoonL'],
    truck:  ['fuelcan', 'harpoonL'],
    hooktruck: ['harpoonL', 'turret'],
    patrol: ['grenade', 'flame'],
    lamp: ['harpoonL', 'turret'],
    shield: ['mine', 'grenade'],
    gate: ['mine', 'fuelcan'],
    grunt:  ['flame', 'grenade'],
    runner: ['mine', 'turret'],
    flyer:  ['turret', 'harpoonL'],
    beetle: ['harpoonL', 'fuelcan'],
    swift:  ['turret', 'mine'],
    ant:    ['grenade', 'flame'],
    locust: ['mine', 'turret'],
    digworm: ['mine', 'flame'],
    scorpion: ['harpoonL', 'fuelcan'],
    bear: ['turret', 'grenade'],
  };

  D.SCREEN = { W: 1280, H: 720, minK: 2, maxK: 3 };   // v0.7.7.5: the canvas is drawn at a whole multiple between minK and maxK (1 only in an exactly 1280x720 window)
  D.PHONE = { maxK: 1.7, steps: [1.3, 1], tipEvery: 8, pace: { frames: 45, windows: 2 }, world: 1, cost: { smap: 1024, samples: 2, front: false },
    maxCrop: 144, minHudK: 0.75, sight: 34,
    markPx: 48,   // 12-29: the least size of a red mark on screen (diameter, CSS px). A finger must find it
    pad: { edge: 22, stick: { x: 70, y: 78, r: 60, grab: 90, dead: 8, knob: 24 }, fire: { x: 44, y: 66, r: 46 }, load: { x: 26, y: 152, r: 30 }, pause: { y: 10, r: 23 } } };
  D.FIELD = {
    groundY: 600,          // feet line of ground enemies
    deckY: 470,            // feet line of the hero, companions, deck enemies (top of the tail car)
    carLeftX: 56,          // v0.7.2: front end of the tail car art (an enemy that gets here hits big and vanishes); was 80
    carRightX: 480,        // rear end of the tail car (ground enemies stop here and cling)
    wallX: 480,            // alias of carRightX (old code path)
    rampartTopY: 470,      // alias of deckY (old code path)
    heroMinX: 232,         // v0.7.2: hero walk range on the deck = the art's deck_free (image x 198..433) + the car origin 30, minus the body; was 110..460
    heroMaxX: 458,
    spawnX: 1340,          // enemies appear just off the right edge
    companionSlotsX: [228, 340],   // v0.9a: the harpoon gun is 65 px long, so the second spot moved right (was 330; v0.7.7.4 240, 322; v0.7.3 244, 312; v0.7.2 135, 190)
    heroStartX: 428,               // v0.9a: was 410, moved with the second companion spot (v0.7.3: where the hero stands at the start of a day, clamped into heroMinX..heroMaxX)
    companionRowLift: 6,   // v0.7.2: companions stand one row behind the hero (feet 6 px higher)
    bulletKillX: 1320,     // bullets past this are removed
    walkMul: 0.85,         // ground-walk speed factor: the walk is 860 px now (was 1020), so time-to-contact stays the same
    runIn: { mul: 1.9, max: 130, toX: 640, ease: 160, gap: 40, cadence: 0.45, bossDays: false, days: [[1, 1], [6, 1.9]] },
    climbDelay: 1.8,       // s a clinging enemy needs before it climbs onto the deck (ENEMIES[kind].climbDelay overrides; null = never)
    hang: { sec: 0.22, body: [50, 6], spots: [[5, 486, 30], [3, 496, 54], [10, 476, 8], [4, 491, 42], [8, 481, 18]] },
    rowY: [600, 588, 576], // v0.6: feet y of the three depth rows of ground enemies (row 0 = front, drawn last; same x = same place)
    deckCap: 6,            // at most this many enemies on the deck at once (others keep clinging) (v0.6: 4 -> 6, the swarm)
    deckSpeedMul: 1.0,     // deck walk speed = def.speed * enemySpeedMul * this
    deckHitMul: 1.5,       // a deck enemy hits the car for def.wallDmg * this
    deckPushSpeed: 40,     // px/s the hero is pushed back by a deck enemy that touches him
    deckBodyGap: 26,       // v0.9a: a deck enemy stops this far (px, hero centre to its front edge) from the hero, so its picture no longer sits on his legs (was HERO.bodyHalfW 10)
    compGap: 52,           // v0.9a: the shove never pushes the hero closer than this to a companion standing behind him, so both faces stay visible
    compStepSpeed: 140,    // v0.9b: px/s of the companion's step aside when the hero comes to stand next to them (check 50)
    headClearY: 110, headClearHalf: 42, headClearSlope: 1.4,   // v0.9b (check 39): the bird flock flies this high above the deck over a companion's head, ramping down at this slope
    airGapX: 70, airGapY: 56, airSpreadV: 90,   // v0.9a: a drone closer than this to another flyer drifts up or down at airSpreadV px/s
    frontReach: 14,        // a deck enemy whose x <= carLeftX + frontReach has reached the front end
    frontHitMul: 4,        // the front-end big hit = def.wallDmg * this, then the enemy vanishes (no kill credit)
  };

  D.DAYS_TOTAL = 30;
  D.SEG_DAYS = 5;
  D.ELITE_DAYS = [5, 10, 13, 20, 25];
  D.BOSS_DAYS = { 15: 'digger', 30: 'raid' };

  D.DIFF = {
    budgetBase: 16, budgetPerDay: 3.5, budgetPerSeg: 16,
    hpEarly: { to: 4, mul: 5.2 },   // days 1..to use mul instead of hpAll: a softer start (12-24, overhaul-measure-v1 0-6 "ba"). 01-02: 6.4 -> 5.8 -> 5.2
    hpLate: [[6, 1.02], [16, 1.31], [21, 1.76]],   // 01-01: from that day, hpAll times this (every enemy and elite; 01-02: not the bosses). 01-02: 1.34 · 1.85 · 2.8 -> 1.02 · 1.31 · 1.76 (arrival targets raised to 60 / 40 / 20)
    hpLateElite: 1.25,     // 01-02: an elite never takes a later step above this, so a strong build can still bring it down before arrival
    hpAll: 7.6,            // 12-24: 8 -> 7.2 -> 7.6 (0-6 "ba", with hpEarly 6.4), together with the late swarm x1.25 (overhaul-measure-v1 0-5). 12-23 23:04: 5.8 -> 8 with boss storm 3200 -> 1600 (overhaul-measure-v1). Before: 3.6 -> 5.8 (planner, 90 runs at f1ad84b: first run arrives 27.8 %, target 25~28 %). v0.10 (balance v0.2): 3.3 -> 3.6.one multiplier on every enemy / elite / boss hp. v0.8c: 1.7 -> 3.3 with the stronger guns. v0.8a: 1.2 -> 1.7 (arrival 20~30% with stats 0, one box) gave away
    hpPerDay: 0.46,        // v0.6: kept for compatibility (old tools); the battle uses the two role values below
    hpPerDaySwarm: 0.253,  // v0.6: a swarm enemy's hp grows slowly (many bodies, each one weak)
    hpPerDayTough: 0.46,   // v0.6: a tough enemy's hp grows as before
    swarmHp: 0.3, toughHp: 0.85,
    windowBase: 66, windowPerDay: 1.0, windowMax: 96,
    clusterBase: 0.15, clusterPerDay: 0.007, clusterMax: 0.35,
    gapJitter: 0.3,
    mix: { grunt: 3, runner: 2, flyer: 2, beetle: 1, swift: 3.5 },
    rampDays: 4,   // a newly unlocked type shows up once on its first day, then its weight grows to full over 4 days
  };
  D.UNLOCK = { rat: 1, grunt: 1, runner: 1, flyer: 3, beetle: 6, swift: 3, locust: 3 };   // first day a type can appear (v0.6: rat = the day-1 swarm filler). 01-01 초반 난이도: 멧돼지는 1일부터, 메뚜기 떼는 들판에도 3일부터

  D.TRIP = { baseSec: 60, perDay: 0.6, maxSec: 75, eliteExtra: 10, kmPerSec: 0.1, bossStopFrac: 0.92, bossAppearFrac: 0.10, arriveSlowSec: 1.2,
             clearSec: 0.8, diggerFallSec: 3.6, early: [5, 0.9] };   // 01-01 초반 난이도: early = [며칠까지, 하루 길이 배]
  D.SWARM = {
    counts: [[1, 280], [3, 400], [4, 470], [5, 676], [10, 876], [20, 1000], [29, 1126]],   // 12-28: all x2 (weak swarms, D.DIFF.swarmHp). 12-24: x1.25 from day 5. v0.6.1: 60/260/300 -> 140/350/450, the added share is mostly rats
    toughShareBase: 0.07, toughSharePerDay: 0.0075,     // tough (flyer, beetle) share of the day's count
    groups: { rat: [10, 16], swift: [4, 7], grunt: [2, 4], runner: [2, 4], ant: [14, 22], locust: [2, 4], digworm: [1, 1], cart: [3, 5], bike: [2, 3], patrol: [5, 8] },   // swarm enemies come in groups (min, max)
    memberGap: [0.08, 0.12],                            // s between the members of a group
    weights: { rat: 3, grunt: 8, runner: 4, swift: 1.0, flyer: 2.5, beetle: 2, ant: 6, locust: 5, digworm: 3, cart: 6, bike: 4, glider: 2.5, truck: 1.2, patrol: 6, lamp: 0.7, shield: 1.2 },   // per group / per single pick (groups differ in size, so the head count share differs)
    aliveCap: 100,                                      // spawning is held while this many enemies are alive
    aliveNormal: [35, 55], aliveWave: [70, 100],        // design targets for the bot report (not enforced)
    floor: { from: 0.5, day1: 22, day10: 30, day20: 36, zoneX: 1030, maxMul: 4, gap: 0.3, lead: 3.5, minSpeed: 80, drip1: 1.2, drip20: 0.6, warm: 3, warmMinX: 1150, lateFrom: 5, lateMul: 1.25 },
  };
  D.SWARM.countMul = [[1, 0.95], [4, 0.8], [6, 1.2], [10, 1.33], [15, 0.88], [16, 1.48]];   // 01-01 초반 난이도(뛰어 들어오기 위에 맞춤): 1~3일 0.95배, 4~5일 0.8배 (12-29 에는 0.9·0.75). 01-01 전체 난이도: 6~9일 1.2배, 10~14일 1.33배, 16일부터 1.48배, 15일(굴착 기계 날)은 함께 나오는 적 0.88배. 줄을 지우면 모두 예전 수
  D.WAVES = {
    firstSpawn: 0.5, endMargin: 3,                      // v0.6.1: first spawn at 0.5 s (was 1.0); no spawn in the last 3 s before the bar is full (they would only fall away)
    trickleSec: 1.5, waveEvery: 10, waveLenBase: 5, waveLenPerDay: 0.08, waveLenMax: 10,   // v0.6.1: 5 / 15 / 7 -> 1.5 / 10 / 5
    lastStartFrac: 0.82, lastStartJitter: 0.04,         // the biggest wave starts at 75-90% of the run
    lastWeight: 2.0, weightGrow: 0.12, waveShare: 0.45, // the last wave counts x2.0, 45% of the day's enemies come inside waves (v0.6: 75%)
    warnSec: 1.5,                                       // waveWarn event this many seconds before a wave starts
    restSec: 3.5, trickleKeep: 0.6,
    beats: {
      warm: { to: 0.18, share: 0.12, floor: 0.5 },
      surge: { to: 0.45, share: 0.35, floor: 1 },
      rest: { to: 0.58, share: 0.08, floor: 0.35 },     // to = 마지막 고비가 시작하는 때
      final: { to: 0.80, share: 0.45, floor: 1.15 },
    },
    beatJitter: 0.015,        // 마지막 고비가 시작하는 때는 날마다 조금 다르다
    surgeTrickle: 0.25,       // 몰아치기 몫 가운데 묶음 사이에 드문드문 나오는 것
    surgeThree: 20,           // 몰아치기 구간이 이 초보다 길면 묶음이 셋
    beatGap: 1.5,             // 네 박자 날에 묶음·마지막 고비 앞의 빈틈(초). 보스 날은 위의 restSec 그대로
    weak: ['rat', 'ant', 'patrol'],   // 몸풀기와 숨 고르기에 먼저 쓰는 약한 적
    introGap: 3.5,            // 처음 나오는 적이 혼자 걸어오는 시간(초)
    finalCurve: [[0.25, 0, 0.3], [0.75, 0.34, 0.62], [1, 0.66, 1]],
  };
  D.SPAWN = { startDelay: 2.0, clusterGap: 0.35, flockGap: 0.12, flockMin: 4, flockMax: 7 };

  D.HERO = {
    moveSpeed: 230,        // px/s (tweakable)
    stunTime: 0.6,         // s, after a bomb lands on the hero (cannot shoot)
    muzzleY: 34,           // muzzle height above the feet (graybox value; the art pass uses D.HERO.art below)
    bodyHalfW: 10,         // half width of the hero's body for ground-enemy contact
    startGun: 'pistol',
  };

  D.HERO.art = {
    footDrop: 14, shoulderDx: 0.5, shoulderUp: 86,
    footDropCombat: 4,   // v0.7.7.2 (14): on the tail car the sole sits 4 px under the deck line (plank rows 81-89, deck_y 83): the people stand ON the plank, not in front of the side beam. footDrop (14) stays for the hub floor / cut-ins
    aimMin: -88, aimMax: 70, minDx: 4, faceHys: 8, steepDeg: -50, steepShift: 2,
    drawMin: -55, drawMax: 55, drawReach: 120,   // v0.9a: the PICTURE of the arm and gun turns no further than this (the gun crossed the face and the legs). Aim and hits keep aimMin..aimMax; a bullet from the narrowed barrel still goes to the aimed point (at least drawReach px out)
    arms: {
      pistol:  { pivot: [6.2, 9.2],  muzzle: [51, 2.5] },
      shotgun: { pivot: [6.1, 10.3], muzzle: [77, 2.5] },
      rifle:   { pivot: [6.2, 14.8], muzzle: [94, 9.5] },
      harpoon: { pivot: [6.2, 10.5], muzzle: [91, 6.0] },
      lmg:     { pivot: [6.4, 14.1], muzzle: [115, 10.5] },   // ignea's belt gun: the same picture as comp.gunner
      sniper:  { pivot: [6.6, 17],   muzzle: [112, 12] },     // puncta's long gun: the same picture as comp.sniper
      launcher: { pivot: [6.3, 15.4], muzzle: [83, 14.5] },   // aparine's grenade gun: the arm they hold it with as a companion
    },
    comp: {
      sniper: { dx: -9, up: 79, pivot: [6.6, 17],  muzzle: [112, 12] },     // puncta
      gunner: { dx: -5, up: 77, pivot: [6.4, 14.1], muzzle: [115, 10.5] },  // ignea (v0.7.7.4: the belt-fed machine gun picture)
    },
  };

  D.ART = {
    dir: 'assets/',
    sheet: ['hordea/hordea_walk', /* enemies: D.FOE_ART below */
            'fx/muzzle', 'fx/explosion', 'fx/flame', 'fx/dust', 'fx/collapse'],
    single: ['proj/bullet_s', 'proj/bullet_l', 'proj/harpoon', 'proj/grenade', 'proj/mine', 'proj/fuelcan', 'proj/oil_puddle', 'proj/barrier', 'proj/beam',
             'proj/wave1', 'proj/wave2', 'proj/wave3',
             'gear/grenade', 'gear/mine', 'gear/fuelcan', 'gear/flame', 'gear/oil', 'gear/turret', 'gear/harpoonL', 'gear/scope', 'gear/marker', 'gear/horn', 'gear/barrier',
             'gear/casingToss', 'gear/aidRifle', 'gear/heatRocket', 'gear/nailGun', 'gear/linkMortar'],
    arm: ['hordea/hordea_arm_pistol', 'hordea/hordea_arm_shotgun', 'hordea/hordea_arm_rifle', 'hordea/hordea_arm_harpoon', 'companions/puncta/arm', 'companions/ignea/arm', 'companions/aparine/arm'],
    body: ['companions/puncta/body', 'companions/ignea/body'],
    tailcar: 'tailcar/tailcar',                    // json: size, deck_y, deck_free
    damage: 'tailcar/tailcar_damage',              // json only: {"1":[{piece,x,y}..],"2":..,"3":..}
    pieces: ['dmg_chain', 'dmg_cloth_torn', 'dmg_crate_broken', 'dmg_panel_dent', 'dmg_plank_crack_a', 'dmg_plank_crack_b', 'dmg_plank_hole',
             'dmg_rail_bent_a', 'dmg_rail_bent_b', 'dmg_stain'],   // png only, tailcar/<name>.png
    need: { sheet: ['frames', 'cell', 'anchor', 'fps'], single: ['size', 'anchor'], arm: ['size', 'pivot', 'muzzle'], body: ['cell', 'anchor', 'shoulder'],
            tailcar: ['size', 'deck_y', 'deck_free'] },
    enemySheet: {}, enemyAct: {},   // filled from D.FOE_ART below: <name>_run while it moves, <name>_act while it attacks / dies
    compDir: { sniper: 'companions/puncta', gunner: 'companions/ignea' },   // body.png/json + arm.png/json
    armOf: { pistol: 'hordea/hordea_arm_pistol', shotgun: 'hordea/hordea_arm_shotgun', rifle: 'hordea/hordea_arm_rifle', harpoon: 'hordea/hordea_arm_harpoon', lmg: 'companions/ignea/arm', sniper: 'companions/puncta/arm', launcher: 'companions/aparine/arm' },
    gunIcon: { harpoon: 'icons/gun_harpoon', pistol: 'icons/gun_pistol', rifle: 'icons/gun_rifle', shotgun: 'icons/gun_shotgun', lmg: 'icons/gun_lmg', sniper: 'icons/gun_sniper', launcher: 'icons/gun_launcher',   // v0.9a (29): the shop picture of a gun without the arm (a gun not listed here still shows its arm picture)
      smg: 'icons/gun_smg', coil: 'icons/gun_coil', bouncer: 'icons/gun_bouncer', focus: 'icons/gun_focus', rocket: 'icons/gun_rocket', hunter: 'icons/gun_hunter', flamer: 'icons/gun_flamer',
      emberg: 'icons/gun_emberg', cracker: 'icons/gun_cracker', antimat: 'icons/gun_antimat', ricochet: 'icons/gun_ricochet', capacitor: 'icons/gun_capacitor', chaingun: 'icons/gun_chaingun' },   // 강화 그림은 icons/gun_<총>_u<n> 파일이 있으면 쓴다(game.js upArtOf)
    dense: {
      'gear/barrier': 2, 'gear/flame': 2, 'gear/fuelcan': 2, 'gear/grenade': 2, 'gear/harpoonL': 2, 'gear/horn': 2, 'gear/marker': 2, 'gear/mine': 2,
      'gear/oil': 2, 'gear/scope': 2, 'gear/turret': 2, 'gear_aim/flame_base': 2, 'gear_aim/flame_head': 2, 'gear_aim/grenade_base': 2,
      'gear_aim/grenade_head': 2, 'gear_aim/harpoonL_base': 2, 'gear_aim/harpoonL_head': 2, 'gear_aim/harpoonL_head_empty': 2, 'gear_aim/oil_base': 2,
      'gear_aim/oil_head': 2, 'gear_aim/turret_base': 2, 'gear_aim/turret_head': 2, 'gear_parts/barrier': 2, 'gear_parts/barrier_broken': 2,
      'gear_parts/barrier_dented': 2, 'gear_parts/fuel_can': 2, 'gear_parts/fuel_can_loose': 2, 'gear_parts/fuelbox_back': 2,
      'gear_parts/fuelbox_front': 2, 'gear_parts/grenade_shell': 2, 'gear_parts/marker_base': 2, 'gear_parts/marker_front': 2, 'gear_parts/marker_head': 2,
      'gear_parts/marker_head_off': 2, 'gear_parts/mine_one': 2, 'gear_parts/mine_one_loose': 2, 'gear_parts/minebox_back': 2,
      'gear_parts/minebox_front': 2, 'gear_parts/post_narrow': 2, 'gear_parts/post_wide': 2, 'gear_parts/shelf_136': 2, 'gear_parts/shelf_136_shadow': 2,
      'gear_parts/shelf_64': 2, 'gear_parts/shelf_64_shadow': 2, 'gear_parts/shelf_96': 2, 'gear_parts/shelf_96_shadow': 2, 'gear_parts/shelf_barrier': 2,
      'gear_parts/shelf_barrier_shadow': 2, 'gear_parts/shelf_flame': 2, 'gear_parts/shelf_flame_shadow': 2, 'gear_parts/shelf_fuelcan': 2,
      'gear_parts/shelf_fuelcan_shadow': 2, 'gear_parts/shelf_grenade': 2, 'gear_parts/shelf_grenade_shadow': 2, 'gear_parts/shelf_harpoonL': 2,
      'gear_parts/shelf_harpoonL_shadow': 2, 'gear_parts/shelf_horn': 2, 'gear_parts/shelf_horn_shadow': 2, 'gear_parts/shelf_marker': 2,
      'gear_parts/shelf_marker_shadow': 2, 'gear_parts/shelf_mine': 2, 'gear_parts/shelf_mine_shadow': 2, 'gear_parts/shelf_turret': 2,
      'gear_parts/shelf_turret_shadow': 2, 'gear_parts/steel_plate_folded': 2, 'gear_parts/welder_arm': 2, 'gear_parts/welder_base': 2, 'proj/barrier': 2,
      'proj/bullet_l': 2, 'proj/bullet_s': 2, 'proj/fuelcan': 2, 'proj/grenade': 2, 'proj/harpoon': 2, 'proj/mine': 2, 'proj/oil_puddle': 2,
      'icons/gun_harpoon': 2, 'icons/gun_lmg': 2, 'icons/gun_pistol': 2, 'icons/gun_rifle': 2, 'icons/gun_shotgun': 2, 'icons/gun_sniper': 2, 'icons/gun_launcher': 2, 'icons/gun_smg': 2, 'icons/gun_coil': 2, 'icons/gun_bouncer': 2,
      'icons/gun_focus': 2, 'icons/gun_rocket': 2, 'icons/gun_hunter': 2, 'icons/gun_flamer': 2, 'icons/gun_emberg': 2, 'icons/gun_cracker': 2,
      'icons/gun_antimat': 2, 'icons/gun_ricochet': 2, 'icons/gun_capacitor': 2, 'icons/gun_chaingun': 2, 'icons/icons_1': 2,'icons/icons_2': 2,
      'icons/icons_3': 2, 'icons/icons_4': 2, 'icons/icons_5': 2, 'gear_parts/barrier_b': 2,
      'gear/casingToss': 2, 'gear/aidRifle': 2, 'gear/heatRocket': 2, 'gear/nailGun': 2, 'gear/linkMortar': 2, 'gear_aim/aidRifle_base': 2, 'gear_aim/aidRifle_head': 2,
      'gear_aim/nailGun_base': 2, 'gear_aim/nailGun_head': 2, 'gear_parts/mortar_base': 2, 'gear_parts/mortar_shell': 2,
    },
    gearBottom: 23, gearRear: 62, gearGunRear: 18, gearStep: 104, gearMinX: 68,   // v0.9a: gearMinX = the front-most gear centre never goes left of this (half the widest gear picture).v0.7.3: gearBottom 34 -> 28 (gear drawn before companions/hero, so it no longer hides planks/feet). gear pictures hang on the car's side: bottom edge = deckY + gearBottom, slot 0 centre = carRightX - gearRear, each next slot gearStep to the left
    gearLegRoom: { harpoonL: { half: 31, boot: 2 } },
    cargoCar: { body: '#4a2f2c', top: '#6b4140', line: '#2e1b20', door: '#1f1218', post: '#2e1b20' },   // the closed car in front, tuned to the picture's brown
    wheelColor: { disc: '#562f36', spoke: '#a66e59', hub: '#a66e59' },   // drawn over the picture's still wheels: inner disc, spokes, hub
    tailcarX: 30,         // the car picture's left edge in world x (= carRightX 480 minus the picture's rear end 450)
    tailcarRearX: 450,      // measured: image x of the deck's rear end
    damageAt: [0.75, 0.5, 0.25],   // car hp ratio below which damage stage 1 / 2 / 3 shows
    wheelX: [84.5, 170.5, 309.5, 398.5], wheelY: 123, wheelHubR: 22, wheelInnerR: 17,   // measured wheel hub centres in the car picture (the rotating spokes go on top)
    tailcarDeckY: 83,       // v0.7.5: tailcar.json deck_y (the car picture's deck line row); the car is drawn at deckY - this
    wheelBottomY: 144,      // v0.7.6: last row of wheel_g (centre row 123, 44 tall = rows 101..144); the rail head top = this row - 1 (railTopY()). (v0.7.5 picture had it at 148)
    harpoonHeadX: 76,       // art json head_x: the arm is drawn only up to this x while the harpoon head is "in flight"
    recoil: { t: 0.08, px: 3.5, deg: 5, big: 2.2 },   // arm kick: seconds, px back, degrees up; big = shotgun / rifle multiplier
  };
  D.ART.gearMuzzle = {
    flame: [137, 34], harpoonL: [122, 8], turret: [80, 13], scope: [110, 20], grenade: [65, 15], mine: [54, 28],
    fuelcan: [46, 12], oil: [82, 28], barrier: [104, 12], horn: [68, 18], marker: [53, 20],
    casingToss: [59, 26], heatRocket: [58, 8], linkMortar: [51, 4], nailGun: [73, 24], aidRifle: [89, 22],
  };
  D.GEAR_STRAIGHT = ['turret', 'flame'];              // order from the rear end
  D.GEAR_ROPE_ROW = ['harpoonL', 'flame', 'turret'];  // the same with a harpoon launcher aboard: its cord leaves from the end
  D.GEAR_BODY = { default: [30, 30], harpoonL: [30, 55], flame: [55, 34], turret: [30, 35], grenade: [30, 35], barrier: [55, 55],
                  horn: [35, 35], mine: [30, 30], fuelcan: [30, 30], welder: [25, 50], marker: [30, 30],
                  casingToss: [22, 22], heatRocket: [22, 22], linkMortar: [22, 22], nailGun: [20, 22], aidRifle: [20, 22] };
  D.GEAR_OFF = { default: [0, -50], flame: [81, -46], turret: [52, -45], harpoonL: [90, -54], grenade: [36, -65],
                 fuelcan: [20, -37], mine: [26, -22], barrier: [51, -46], horn: [33, -55], marker: [24, -57], welder: [20, -40],
                 casingToss: [29, -24], heatRocket: [27, -41], linkMortar: [21, -52], nailGun: [45, -50], aidRifle: [58, -52] };
  D.GEAR_ARM = { nailGun: [44.5, -3.5], aidRifle: [50, 0] };
  D.ART.gearAimMin = -60; D.ART.gearAimDown = 10;
D.ART.gearMouth = { grenade: [28, -25], harpoonL: [52, -5] };
  D.GEAR_TOPS = {
    turret: [0, 0, 0, 0, 0, 0, 37, 40, 52, 55, 55, 58, 58, 58, 53, 53, 55, 55, 54, 57, 57, 58, 56, 0, 0, 0, 0, 0, 0, 0],
    flame: [46, 60, 75, 79, 80, 80, 80, 78, 67, 62, 64, 78, 78, 77, 63, 60, 60, 40, 46, 51, 53, 53, 50, 53, 53, 53, 53, 52, 0, 0],
    harpoonL: [0, 0, 0, 0, 0, 54, 57, 57, 61, 62, 62, 63, 63, 63, 64, 64, 64, 65, 66, 68, 69, 66, 66, 67, 67, 71, 72, 72, 70, 68],
    grenade: [0, 0, 0, 0, 0, 0, 53, 54, 52, 51, 63, 63, 65, 70, 77, 81, 81, 78, 74, 65, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    barrier: [0, 6, 33, 50, 50, 58, 58, 58, 49, 42, 42, 48, 48, 48, 48, 42, 42, 42, 42, 42, 42, 25, 13, 0, 0, 0, 0, 0, 0, 0],
    horn: [0, 0, 0, 0, 0, 57, 62, 62, 62, 60, 60, 60, 61, 63, 66, 69, 71, 73, 72, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    mine: [0, 0, 0, 0, 0, 0, 44, 46, 49, 50, 50, 50, 49, 46, 46, 46, 28, 26, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    fuelcan: [0, 0, 0, 0, 0, 0, 4, 45, 48, 49, 49, 49, 47, 45, 45, 45, 28, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    welder: [0, 0, 0, 0, 0, 0, 0, 23, 30, 30, 40, 43, 43, 42, 43, 43, 44, 46, 46, 44, 45, 46, 46, 44, 38, 0, 0, 0, 0, 0],
    marker: [0, 0, 0, 0, 0, 0, 54, 61, 63, 68, 72, 75, 75, 72, 75, 75, 73, 66, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    casingToss: [0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 46, 42, 42, 42, 38, 35, 32, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    heatRocket: [0, 0, 0, 0, 0, 5, 30, 31, 33, 44, 46, 48, 49, 42, 44, 45, 45, 45, 45, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    linkMortar: [0, 0, 0, 0, 0, 0, 26, 28, 32, 33, 37, 38, 43, 43, 55, 56, 56, 55, 53, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    nailGun: [0, 0, 0, 0, 0, 0, 65, 70, 73, 73, 73, 71, 69, 70, 70, 69, 66, 66, 65, 65, 64, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    aidRifle: [0, 0, 0, 0, 0, 49, 59, 64, 64, 64, 64, 64, 73, 74, 74, 75, 73, 64, 65, 63, 64, 65, 66, 65, 0, 0, 0, 0, 0, 0],
  };
  D.ART.gearAim = {};
  Object.keys(D.ART.gearMuzzle).forEach(function (id) { var m = D.ART.gearMuzzle[id]; D.ART.gearAim[id] = { pivot: [Math.max(0, m[0] - 24), m[1]], aimMin: 0, aimMax: 0 }; });
  D.ART.harpSlide = { px: 3, t: 0.14 };   // v0.7.5 (3-6): after the next harpoon is loaded it slides 3 px forward into place
  D.ART.standFrame = 1;   // v0.7.5 (3-9): the standing hero uses walk frame 1 (both boots on the deck); the sheet's own "idle" frame 2 has one foot raised
  D.ART.breath = { period: 1.6, amp: 1 };   // standing: the whole body (and the arm) moves +-1 px on this period
  D.HITFEEL = { stop: 0.04, stopBoss: 0.06, stopGap: 0.25, bossBig: 0.04,   // hit stop (s); bossBig = a boss hit of this share of its max hp counts as big
                killStop: 0.03, killStopGap: 0.35,                            // a tiny stop on any kill, its own rest time so a killing streak does not slow the game
                zoom: 1.012, zoomIn: 0.22, zoomOut: 0.5, zoomKills: 6, zoomGap: 8,   // zoom on big explosions only, at most once per zoomGap s (12-24: was 3 % on every blast)
                slowT: 0.4, slowK: 0.3,                                       // boss kill slow motion
                debrisMin: 5, debrisMax: 8, debrisCap: 60, corpseCap: 40,
                impact: { boomPile: 0.15, ringR: 34, ringW: 8, ringT: 0.16, ringCap: 12, ringPerFrame: 5, streakT: 0.4, streakRest: 0.6,
                          bigR: 66, bigW: 9, bigT: 0.22, waveW: 118, waveH: 26, boomHush: 0.35,
                          lightLen: 34, lightT: 0.08, streakCap: 20, streakPerFrame: 8,
                          kickT: 0.09, kick: { pistol: 1.4, shotgun: 2, rifle: 1.6, harpoon: 2, lmg: 0.7, sniper: 2, launcher: 2 } },
                knock: { vx: 170, vxStep: 30, vy: 230, vyStep: 35, heavy: 0.6, tilt: 0.55,
                         burst: { n: 14, dark: 4, speed: 360, life: 0.5, crowd: 300 } },
                wreckBaseW: 64, wreckScale: [0.5, 1.6],
                wreckColor: { rat: '#6b5f5c', grunt: '#5e5a66', runner: '#6e625f', swift: '#423d48', flyer: '#857a80', beetle: '#58495a', patrol: '#9a827a', lamp: '#9a827a', shield: '#9a827a', gate: '#9a827a', bear: '#6e625f', other: '#6a6268' },
                boomBaseW: 72, boomScale: [0.8, 3.5], boomRate: { fuelcan: 0.62, mine: 0.9, grenade: 1.45 } };
  D.SETTLE_FACE = { k: 2, down: 0.12 };   // round 2 (D-r1): the result window face: zoom 2, centre 0.12 face-heights lower, so the chin shows
  D.WIND_HINT_SEC = 6;   // round 2 (C-r5): how long the wind arrow card and its words stay at the start of a windy day
  D.WARN = { glowPx: 60, glowA: 0.45, glowHz: 2, arrows: 3, arrowStep: 0.16, arrowCycle: 0.6, shakePx: 2, airY: 250, groundY: 560, midY: 400 };
  D.CUTIN = { inT: 0.25, stay: 1.4, outT: 0.25, bossStay: 1.7, bossWait: 1.1, bossBandY: 150, darkT: 0.3, darkA: 0.45, stampBig: 0.08, stampShake: 0.14, faceSx: 0, faceSy: 0, faceW: 222, faceH: 112, faceX: 128, bandY: 280, bandH: 84, arriveStay: 0.8, arriveFade: 0.4 };
  D.HIT5 = { bigFrac: 0.04, pushT: 0.12, flashT: 0.12, lean: 3, leanH: 100, tintA: 0.45, brace: 7, braceHold: 0.12, braceDustT: 0.22, braceFoot: 10, vigHp: 0.25, vigHz: 1, vigA: 0.55 };
  D.STOPFEEL = { endK: 0.1, lurchPx: 2, lurchT: 0.28, stopAt: 0.92, soundLag: 0.4, hdLag: 0.75, clunkAt: 0.92 };   // clunkAt: s into the stop sound where the car jerks, with the clunk   // soundLag: s from the jolt to the start of the stop sound, whose clunk (0.92-0.98 s into the file) then falls 2.4-2.55 s after the arrival (the flat view, as before); hdLag: added in the 3D view, where the stop rolls in from off the screen and the train stands about 3.2 s after the arrival
  D.GROUND = { px: 760, ref: 380, boost: 1, laneK: 1, slow: 0.22, ease: 1.6 };
  D.ART.gearKick = { px: 2, t: 0.08 };
  D.ART.gearRecoil = { turret: [1, 0.05], grenade: [6, 0.22], harpoonL: [7, 0.25], flame: [1, 0.06], fuelcan: [4, 0.18], mine: [4, 0.18] };
  D.ART.gearLight = {
    home: { tint: 'rgba(70,34,30,0.24)', rim: 'rgba(255,196,140,0.11)' },
    sand: { tint: 'rgba(110,68,36,0.24)', rim: 'rgba(255,214,150,0.12)' },
    storm: { tint: 'rgba(30,56,72,0.25)', rim: 'rgba(190,230,240,0.11)' },
    star: { tint: 'rgba(36,36,82,0.28)', rim: 'rgba(170,190,255,0.14)' },
    warm: { tint: 'rgba(112,66,40,0.22)', rim: 'rgba(255,220,160,0.11)' },
  };
  D.ART.v76 = {
    meta: ['train/tail_body', 'train/front_seed', 'train/front_passenger', 'station/station_strip', 'station/station_bay', 'station/station_plate'],
    plain: ['train/title_seed', 'train/bogie_g', 'train/wheel_g', 'train/coupler_g','train/chain_g', 'train/track_strip_dry', 'train/track_strip_green', 'pose/hordea_items', 'gear_aim/harpoonL_head_empty',
      'scene/road/pole', 'scene/road/signal', 'scene/road/lamp', 'scene/road/pillar_concrete', 'scene/road/pillar_steel', 'scene/road/sign_warning', 'scene/road/sign_arrow', 'scene/road/fence', 'scene/road/rail', 'scene/road/sleepers',
      'scene/ruin/apartment', 'scene/ruin/factory', 'scene/ruin/chimney', 'scene/ruin/shop', 'scene/ruin/house',
      'proj/rock_1', 'proj/rock_2', 'proj/rock_3', 'scene/desert/park'],
    pose: ['pose/hordea_pose', 'pose/aparine_pose', 'pose/ignea_pose', 'pose/puncta_pose', 'pose/natans_pose'],
    gearAim: ['turret', 'grenade', 'flame', 'oil', 'harpoonL', 'nailGun', 'aidRifle'],   // gear_aim/<id>_base.png + _head.png + <id>.json
    need: { meta: ['size'], pose: ['frames', 'cell', 'anchor', 'shoulder', 'acts'], gearAim: ['base', 'head', 'mount', 'pivot', 'muzzle', 'aimMin', 'aimMax'] },
    fronts: ['train/front_seed', 'train/front_passenger'],   // car i (1..) in front of the tail car: odd = seed car, even = passenger car
    bogieTopOff: 34,        // the bogie picture's own hub row: its top = wheel centre row - this (so the bogie sits just under the body's lowest beam)
    swayPx: 1,              // the bogie moves 1 px out of phase with the body
    poseOf: { hordea: 'pose/hordea_pose', aparine: 'pose/aparine_pose', ignea: 'pose/ignea_pose', puncta: 'pose/puncta_pose', natans: 'pose/natans_pose' },
    gearBaseDy: -11,   // the base picture's bottom sits this far above the old gear anchor (deckY + gearBottom), i.e. on the deck planks
  compPose: { sniper: 'pose/puncta_pose', gunner: 'pose/ignea_pose' },   // the two companion types in play -> their firing-pose sheets
  gearSnap: 900,          // deg per second for the last swing when a shot leaves before the head is on the line
  flameNose: 28,          // the flame head right of this (pivot-relative px) is drawn once more over the gun in front of it
  gearHold: 0.5,          // seconds the head stays on the line of its last shot before it looks for the next one (turret, harpoon)
  gearTurn: 240,          // deg per second the gear head turns to its target (no jitter: it eases at a fixed speed)
    stripPitch: 184,        // track_strip width (4 sleepers of 46)
  };
  D.ART.need.meta = D.ART.v76.need.meta; D.ART.need.pose = D.ART.v76.need.pose;
  D.ART.casing = { max: 30, life: 0.6 };
  D.ART.v761 = { magCap: { pistol: 15, rifle: 30, shotgun: 11 }, magLife: 0.5, gunLen: { pistol: 51, rifle: 94, shotgun: 77 }, shellMaxBarrels: 2, barrelThick: 6,
    person: { tipPad: 4, halfW: 18, heroH: 92, compH: 84, footPad: 4 } };   // a roof person as a screen box (a gear flash inside it is hidden)
  D.ART.v777 = { holdDeg: 50, magFrom: 0.45, magTo: 0.7, gunAt: 0.4, waistDy: 34, magColor: '#2a2e36' };   // v0.7.7: reload hold pose of the weapon picture + the new magazine piece (waist -> gun)
  D.TRACER = { head: [3, 3], headBig: [4, 3], tailShort: 38, tailMid: 56, tailLong: 88, lead: 16, blend: 150, color: '#fffbe8',
    layers: [[9, 0.34, 0.6], [5, 0.8, 0.85], [2, 1, 1]], thinK: 0.8, bigK: 1.2, core: 0.45, halo: 7, haloA: 0.5, glowDef: '#ff9a2e',
    glow: { '#fff2a8': '#ff9626', '#bfe6ff': '#3f9dff', '#ffcf9a': '#ff7030', '#d6e2ee': '#ffae3c', '#ffe14a': '#ff7a10', '#ff8a2c': '#ff3f14', '#ff9a7a': '#ff2f22', '#8fd8ff': '#2f8fff', '#b8e06a': '#5cc21a', '#d9a0ff': '#9a3cf0' }, shotgunCasing: '#c8402e', brassCasing: '#d9b45a' };
  D.CHEAT = { unlock: ['puncta', 'ignea', 'natans', 'aparine'], scrap: 500, shells: 100, speeds: [1, 2, 4], treeSteps: [0, 10, 20, 30], botAimErr: 8, botRange: 600, botRetarget: 0.3, botMaxT: 400, botDt: 1 / 60, jumpGoalSec: 10 };
  D.DMGNUM = { size: 11, big: 14, life: 0.45, merge: 0.03, max: 40, pop: 0.3, popT: 0.1, nearX: 28, nearY: 13, spots: [[0, 0], [1, 0], [-1, 0], [0.5, -1], [-0.5, -1], [1.5, -1], [-1.5, -1], [0, -2]], group: 4, groupT: 0.06, groupX: 90, groupY: 70, huge: 19 };
  D.railTopY = function () { return D.FIELD.deckY - D.ART.tailcarDeckY + D.ART.wheelBottomY - 1; };

  D.SMALL_GEO = null;   // shoulder and barrel points of the layered small sprites; the screen fills it once the pictures are loaded (tests and bots keep the numbers above)
  D.VIEW = 'hd3d';   // the screen the game starts with: 'hd3d' = real-3D ground, track, train and stations; 'flat' = the old 2.5D screen
  D.BG = {
    hz: 410, turnK: 1.0, sqx: 2.0, f: 900, stageBot: 640, joint: 240, sleeper: 46, ballast: [0.89, 1.06],
    cacheMax: 96,
    lag: { gain: 0.05, max: 26, rate: 4 },
    clack: { kick: 22, kickSp: 14, spring: 900, damp: 20, minV: 20, bobMul: 0.35, hist: 0.3, crewDelay: 0.04 },
    wake: { rate: 46, cap: 60, roll: 30, rollV: 420, rollCap: 36 },   // roll = low dust puffs a second dragged behind the car at full speed (none below rollV px/s)
    lines: { count: 18, minV: 300, span: 400, maxLen: 150, ash: 70 },   // wind streaks: none under 300 px/s, about 20 at full speed (so a slowed train is plain to see)
    wind: { amp: 3.2, rows: 34, hz: 11 },
    arrive: { sw: 560, signDx: 70, signSc: 1.0, lane: 0.9, stopFrac: 0.35, stopX: 240, dur: 1.2, hold: 3.6, skipAfter: 0.7, cam: { s: 1.2, inT: 0.7, fromX: 260, toX: 900, y: 430, panAt: 0.5, panT: 2.9 }, plateDx: 320, plateChainCut: 20,   // v0.7.7: platform right end = stopX+sw/2 = 520 = tail rear (480) + 40; the name plate is moved clear of the hero (plateDx), the platform is not
      bayPitch: 212, stripDy: -22, bayDy: 4, plateDy: 30, plateTextDy: 42 },   // v0.7.6 art: bays overlap by 30 px so the shared pillar lines up; plate hangs under the roof between them
    drift: { tileW: 1280, n: 6, h: 110, ry: [14, 30], y1: 60, y2: 170, sp1: 0.12, sp2: 0.22, a1: 0.5, a2: 0.55, wind: 6, hiMix: 0.5, loMix: 0.45, veilMix: 0.45, veilH: 130, veilA: 0.25 },   // v0.7.6 code sky haze (no sky art needed)
    foot: { stride: 150, dustMinV: 150, maxHz: 4.4 },   // ground-beast run: px of ground that pass under the feet in one run cycle (at most maxHz cycles a second); dust only above this ground speed
    bridgeDrop: 44,
    rail: { front: 5, back: 4, gravel: 9, dipPx: 1, dipT: 0.06, sparkMin: 0.5, sparkMax: 1.5, sparkBrake: 6, sparkLife: 0.1, hitV: 540, hitChance: 0.1, smearV: 540 },
    plant: { s: 0.86, gap: 100 },
    ground: { rutS: [1.14, 1.34], rutCell: 260, rutA: 0.3, grassS: [1.22, 1.45], grassCell: 56, grassDens: 0.55, grassCol: 'rgba(150,128,84,0.6)' },
    vary: { kMin: 0.8, kMax: 1.2, treeKMax: 1.25, aMin: 0.92 },   // v0.7.5 (4-5/4-6): per-prop scale, mirror and a little see-through (about -8% brightness) by the lane seed
    horizon: { fogPx: 40, fogA: 0.85 },
    mountains: [ { k: 0.05, h: 62, mix: 0.12, base: 6 }, { k: 0.11, h: 44, mix: 0.4, base: 2 } ],   // k = share of the camera move; mix = how far toward the dark (0 = fog colour)
    speedLine: { minLen: 110, maxLen: 200, pace: 1.5, tail: [[0, 0.5, 0.07], [0.5, 0.82, 0.14], [0.82, 1, 0.26]], topPad: 10 },
    treeLanes: [ { s: 0.64, cell: 60, dens: 0.85, fog: 0.22, kinds: [['flowers', 1]] }, { s: 0.84, cell: 56, dens: 0.95, fog: 0.05, kinds: [['flowers', 1]] } ],
    art: {
      mul: { sky: 0.9, far: 0.6, ground: 0.85 },   // the zone art is brighter than the look we want: one darkened copy per layer at load (tuned by eye)
      zoneMul: { star: { sky: 1, far: 1, ground: 1 } },   // the tunnel zone art is already dark
      farScale: 2, farDy: 2, farParallax: 1,         // far band: integer scale, bottom edge farDy px below the horizon, scroll = camera * layer far * farParallax
      wormK: 1,                                      // ash worm art scale (1 = native pixels)
      stackK: 1,                                     // layer-sheet scale = lane scale * stackK
      props: { tgreen: ['young', 'tree'], ltree: ['tree'] },
      grownFlat: { tree: 'tree_full' },              // roadside props drawn from a painted front picture instead of the layer sheet
      plantStages: ['sapling', 'young', 'tree'], plantCut: [0.45, 0.85],   // planting scene: growth < cut[0] sapling, < cut[1] young, else tree
      stationSheet: { green: 'greenhouse', mine: 'mine' },                // station id -> layer sheet
      stationFlat: { tank: 'tank', market: 'market', signal: 'tower', final: 'valley' },   // station id (or 'final') -> flat front board
      stationUnused: ['vault'],                      // vault_front: the game has no vault station
      flatK: 1, marker: 'marker', markerEvery: 4,
      seedbox: { name: 'seedbox', k: 0.5, ang: 0.45, q: 0.5, dx: 26, dy: 0 },   // the run's seed boxes in the top HUD (display only, count = this run's boxes; the freight car is off screen)
      lowQ: true,
      markerDx: 40,
      ui: { cardBg: 'rgba(40,30,26,0.94)', panelBg: 'rgb(22,18,18)', btnPad: '4px 14px', panelPad: '4px 14px 8px', cardPad: '4px 6px', mainFilter: 'brightness(1.1) saturate(1.5) hue-rotate(60deg)', warnFilter: 'saturate(1.6) hue-rotate(-35deg)' },
      train: {
        wheels: { loco: [[8.5, -10, 9], [37.5, -10, 10]], car: [[-27.5, -10, 11], [0.5, -10, 11], [28.5, -10, 11]] },
        hurtFrac: 0.5, openT: 0.6, fireT: 0.3, sootDx: 2,
        turretDx: 0, turretDy: 10, pivot: [42, 36], aimMax: 0.45,   // cannon: pivot inside turret_idle, mounted on the middle car's roof
      },
    },
    signCol: { tank: 36, market: 37, mine: 38, signal: 39, green: 40, final: 41 },   // palette ids of the station sign board
    zones: {
      home: { bridge: false, tunnel: false,
        lanes: [ { s: 0.32, cell: 300, dens: 0.6, fog: 0.5, kinds: [['building', 5], ['tower', 1], ['rock', 1]] },
                 { s: 0.45, cell: 200, dens: 0.6, fog: 0.38, kinds: [['tree', 3], ['building', 2], ['rock', 2]] },
                 { s: 0.6, cell: 260, dens: 1.0, fog: 0.26, kinds: [['pole', 1]], regular: true },
                 { s: 0.75, cell: 170, dens: 0.55, fog: 0.14, kinds: [['car', 2], ['tree', 2], ['rock', 2]] },
                 { s: 0.88, cell: 140, dens: 0.42, fog: 0.05, kinds: [['signal', 1], ['km', 1], ['sprout', 1], ['rock', 1]] } ],
        fg: { s: 1.7, cell: 3200, dens: 0.85, fog: 0, dark: 0.55, ghost: true, kinds: [['rock', 2], ['post', 1], ['stump', 1]] } },
      sand: { bridge: false, tunnel: false,
        lanes: [ { s: 0.32, cell: 260, dens: 0.7, fog: 0.5, kinds: [['dune', 5], ['rock', 1]] },
                 { s: 0.45, cell: 200, dens: 0.6, fog: 0.38, kinds: [['dune', 3], ['tree', 2], ['rock', 1]] },
                 { s: 0.6, cell: 260, dens: 1.0, fog: 0.26, kinds: [['pole', 1]], regular: true },
                 { s: 0.75, cell: 170, dens: 0.5, fog: 0.14, kinds: [['car', 2], ['tree', 2], ['stake', 2]] },
                 { s: 0.88, cell: 140, dens: 0.45, fog: 0.05, kinds: [['stake', 2], ['signal', 1], ['rock', 1], ['km', 1]] } ],
        fg: { s: 1.7, cell: 3200, dens: 0.85, fog: 0, dark: 0.45, ghost: true, kinds: [['rock', 2], ['post', 1], ['stump', 1]] } },
      storm: { bridge: true, tunnel: false,
        lanes: [ { s: 0.32, cell: 300, dens: 0.5, fog: 0.5, kinds: [['rock', 3], ['tower', 1]] },
                 { s: 0.45, cell: 220, dens: 0.55, fog: 0.38, kinds: [['rock', 2], ['truss', 3]] },
                 { s: 0.6, cell: 240, dens: 0.8, fog: 0.26, kinds: [['signal', 1]], regular: true },
                 { s: 0.75, cell: 150, dens: 0.8, fog: 0.14, kinds: [['truss', 2], ['rock', 1]] },
                 { s: 0.88, cell: 130, dens: 0.9, fog: 0.05, kinds: [['truss', 3], ['signal', 1]] } ],
        fg: { s: 1.7, cell: 3200, dens: 0.85, fog: 0, dark: 0.55, ghost: true, kinds: [['rock', 2], ['post', 1], ['stump', 1]] } },
      star: { bridge: false, tunnel: true,
        lanes: [ { s: 0.32, cell: 150, dens: 1.0, fog: 0.5, kinds: [['rib', 1]], regular: true },
                 { s: 0.45, cell: 240, dens: 0.7, fog: 0.38, kinds: [['pipe', 1]] },
                 { s: 0.6, cell: 200, dens: 1.0, fog: 0.26, kinds: [['lamp', 1]], regular: true },
                 { s: 0.75, cell: 150, dens: 1.0, fog: 0.14, kinds: [['rib', 1]], regular: true },
                 { s: 0.88, cell: 180, dens: 0.6, fog: 0.05, kinds: [['lamp', 1], ['post', 1], ['rock', 1]] } ],
        fg: { s: 1.7, cell: 3200, dens: 0.85, fog: 0, dark: 0.65, ghost: true, kinds: [['rock', 2], ['post', 1], ['stump', 1]] } },
      warm: { bridge: false, tunnel: false,
        lanes: [ { s: 0.32, cell: 260, dens: 0.8, fog: 0.5, kinds: [['hill', 5], ['ltree', 2]] },
                 { s: 0.45, cell: 200, dens: 0.7, fog: 0.38, kinds: [['ltree', 4], ['hill', 1]] },
                 { s: 0.6, cell: 260, dens: 1.0, fog: 0.26, kinds: [['pole', 1]], regular: true },
                 { s: 0.75, cell: 160, dens: 0.6, fog: 0.14, kinds: [['ltree', 3], ['rock', 1], ['sign', 1]] },
                 { s: 0.88, cell: 130, dens: 0.55, fog: 0.05, kinds: [['sprout', 2], ['sign', 1], ['ltree', 1], ['rock', 1]] } ],
        fg: { s: 1.7, cell: 3200, dens: 0.85, fog: 0, dark: 0.45, ghost: true, kinds: [['rock', 2], ['post', 1], ['stump', 1]] } },
    },
  };

  D.GUNS = {
    pistol:  { name: '권총',   dmg: 44, interval: 0.12, mag: 10, reload: 1.0, spread: 1.2, bloom: 1.6, bloomMax: 9,  bloomRecover: 20, pellets: 1, pelletSpread: 0,  speed: 1500, pierce: 1, push: 3 },
    shotgun: { name: '산탄총', dmg: 59, interval: 0.55, mag: 6,  reload: 1.5, spread: 1.5, bloom: 2.5, bloomMax: 6,  bloomRecover: 14, pellets: 6, pelletSpread: 13, speed: 1300, pierce: 1, push: 4 },
    rifle:   { name: '소총',   dmg: 104, interval: 0.24, mag: 14, reload: 1.3, spread: 0.5, bloom: 1.0, bloomMax: 4,  bloomRecover: 12, pellets: 1, pelletSpread: 0,  speed: 2300, pierce: 3, push: 6 },
    harpoon: { name: '하푼 건', dmg: 138, interval: 0.45,  mag: 5,  reload: 1.3, spread: 0.4, bloom: 0.6, bloomMax: 3,  bloomRecover: 10, pellets: 1, pelletSpread: 0,  speed: 1900, pierce: 5, push: 10, chainAdd: 0.4 },
    lmg:     { name: '기관총', dmg: 31, interval: 0.07, mag: 60, reload: 2.0, spread: 3,   bloom: 0.4, bloomMax: 8,  bloomRecover: 14, pellets: 1, pelletSpread: 0,  speed: 1500, pierce: 2, push: 1,
               desc: '가까이서 맞히면 불이 붙는다', closeBurn: { reach: 427, burn: 4, burnTime: 2 } },   // 01-01: 이그네아의 특성이던 것이 총의 것
    sniper:  { name: '저격총', dmg: 305, interval: 0.75, mag: 10, reload: 1.85, spread: 0.3, bloom: 0.5, bloomMax: 2,  bloomRecover: 10, pellets: 1, pelletSpread: 0,  speed: 2600, pierce: 10, push: 24, skillDmg: 104 },
    launcher: { name: '그레네이드 런처', dmg: 200, interval: 0.6, mag: 6,  reload: 1.6, spread: 1,   bloom: 0.5, bloomMax: 3,  bloomRecover: 10, pellets: 1, pelletSpread: 0,  speed: 1100, pierce: 0, push: 40, blast: 80, skillDmg: 44 },
  };
  D.GUN_ORDER = ['pistol', 'shotgun', 'rifle', 'harpoon', 'lmg', 'sniper', 'launcher'];

  D.ENEMIES = {
    rat:    { name: '쥐 떼',   kind: 'ground', role: 'swarm', hp: 10, speed: 135, speedVar: 0.25, scatter: 120, w: 55, h: 26, top: 28, reach: 28, wallDmg: 3, hitInterval: 0.8, reward: 0, cost: 0.4, pushMul: 1.8, climbDelay: 1.0, eyes: [[-20, -13]] },
    grunt:  { name: '들개 떼', kind: 'ground', role: 'swarm', hp: 38, speed: 70, pounce: { dist: 150, height: 70, sec: 0.45 }, w: 101, h: 53, top: 63, reach: 74, wallDmg: 10, hitInterval: 1.0, reward: 0, cost: 1, pushMul: 1.0, climbDelay: 1.0,
              drag: { each: 0.05, max: 0.15 }, eyes: [[-44, -43]] },   // 12-31: each dog hanging on the rear end (or on the roof) slows the train by `each`, `max` at most
    runner: { name: '멧돼지', kind: 'ground', role: 'swarm', hp: 26, speed: 118, w: 91, h: 56, top: 62, reach: 51, wallDmg: 7, hitInterval: 0.5, reward: 0, cost: 1, pushMul: 1.6, climbDelay: 0.6, eyes: [[-31, -30]] },
    flyer:  { name: '감시 드론', kind: 'air',    role: 'tough', hp: 14, speed: 80,  w: 74, h: 76, top: 35, reward: 2, cost: 2, pushMul: 0.6,
              altMin: 180, altMax: 290, hoverMin: 400, hoverMax: 640,   // v0.9a: 176 = the drone and its HP bar stay below the distance bar at the top
              bombEvery: 2.2, firstBomb: 0.8, bombs: 3, bombDmg: 7, diveSpeed: 270, diveDmg: 12, eyes: [[-19, 2]] },
    beetle: { curl: { sec: 0.8, rest: 2.5, armor: 0.5, grace: 0.06, in: 0.14, out: 0.18, eyes: [[[-50, -22]], [], [[-57, -19]]] }, name: '딱정벌레', kind: 'ground', role: 'tough', hp: 54, speed: 28, w: 172, h: 97, top: 108, reach: 76, wallDmg: 14, hitInterval: 1.2, reward: 1, cost: 3, pushMul: 0.3,
              frontArmor: 0.5, climbDelay: null, eyes: [[-66, -33]] },   // climbDelay null = a beetle never climbs (it clings and keeps hitting the rear end)
    swift:  { name: '까마귀 떼', kind: 'air',    role: 'swarm', hp: 8, speed: 240, w: 82, h: 59, top: 26, reward: 0, cost: 1, pushMul: 0.8,
              altMin: 170, altMax: 300, hoverMin: 0, hoverMax: 0,   // swift never hover (hoverX is always 0)
              peckDmg: 10,
              stone: { every: 2, ahead: 36, hr: 12, g: 380 }, eyes: [[-34, -9]] },   // 12-31: every 2nd crow (by id) drops a stone from above (dmg peckDmg, can be shot) instead of pecking
    ant:     { name: '개미 떼', kind: 'ground', role: 'swarm', hp: 10, speed: 120, file: { px: 42 }, w: 56, h: 30, top: 32, reach: 15, wallDmg: 3, hitInterval: 0.8, reward: 0, cost: 0.4, pushMul: 1.8, climbDelay: 1.0, eyes: [[-15, -17]] },
    locust:  { name: '메뚜기 떼', kind: 'ground', role: 'swarm', hp: 24, speed: 122, w: 71, h: 34, top: 37, reach: 30, wallDmg: 7, hitInterval: 0.8, reward: 0, cost: 1, pushMul: 1.6, climbDelay: 0.6,   // like runner
              leap: { from: 1250, pause: 0.25, last: 1.4, hops: [{ dist: 70, height: 34, sec: 0.4 }, { dist: 70, height: 34, sec: 0.4 }, { dist: 130, height: 112, sec: 0.62 }] }, eyes: [[-26, -17]] },
    digworm: { name: '땅굴 벌레', kind: 'ground', role: 'swarm', hp: 32, speed: 55, w: 121, h: 41, top: 45, reach: 89, wallDmg: 14, hitInterval: 1.2, reward: 0, cost: 1, pushMul: 0.8, climbDelay: null,
               burrow: { moundH: 18, emergeAt: 120, riseSec: 0.35 }, eyes: [[-29, -33]], reachUp: { frames: [2, 3], from: 16, to: 46, lift: 18 }, clingTop: [45, 47, 101, 98, 42] },   // like grunt; reachUp: the neck of the strike frames is drawn out up to the car; clingTop: the height of each attack frame, the hp bar sits above it while clinging
    scorpion: { name: '큰 전갈', kind: 'ground', role: 'tough', big: true, hp: 210, speed: 24, w: 231, h: 159, top: 176, reach: 108, wallDmg: 24, hitInterval: 2.0, reward: 3, cost: 6, pushMul: 0.15,
                climbDelay: null, frontArmor: 0.6, openOnAttack: true, eyes: [[-40, -73], [-27, -71]] },   // like an elite beetle
    bear:    { name: '큰 곰', kind: 'ground', role: 'tough', big: true, hp: 90, speed: 36, w: 223, h: 146, top: 163, reach: 145, wallDmg: 22, hitInterval: 1.8, reward: 3, cost: 6, pushMul: 0.15,
               climbDelay: null, eyes: [[-104, -87]] },
    cart:    { name: '폭탄차', kind: 'ground', role: 'swarm', hp: 52, speed: 105, w: 100, h: 63, top: 69, reach: 45, wallDmg: 14, hitInterval: 0.8, reward: 0, cost: 1, pushMul: 1.4, climbDelay: null,
               boom: { r: 40, eliteMul: 0.2 }, eyes: [[-30, -50]] },   // eliteMul: the share of the blast an elite takes (else a pile of carts kills the hook truck)
    bike:    { name: '오토바이', kind: 'ground', role: 'swarm', hp: 26, speed: 150, w: 161, h: 105, top: 116, reach: 75, wallDmg: 7, hitInterval: 0.8, reward: 0, cost: 1, pushMul: 1.0, climbDelay: null,
               hitRun: { shots: 2, back: 140 }, ranged: { x: [780, 880], every: 1.2, flight: 1.6, g: 420 }, eyes: [[-19, -95]] },
    glider:  { name: '글라이더', kind: 'air', role: 'tough', hp: 18, speed: 95, w: 156, h: 132, top: 74, reach: 96, wallDmg: 14, hitInterval: 1.2, reward: 2, cost: 2, pushMul: 2.0,
               glide: { lanes: [185, 305, 425, 225, 345, 265, 385], stagger: 48, run: 260, dy: 6, minY: 180, lift: 0.5,
                        slots: [[0, 476, 425], [170, 366, 305], [0, 246, 185], [320, 466, 385], [400, 226, 245], [200, 226, 345]] }, eyes: [[-23, 36]] },
    truck:   { drop: { at: 940, type: 'patrol', n: 3, first: 0.3, every: 0.45, after: 0.3 }, name: '장갑 트럭', kind: 'ground', role: 'tough', hp: 67, speed: 36, w: 246, h: 126, top: 139, reach: 118, wallDmg: 14, hitInterval: 1.2, reward: 1, cost: 3, pushMul: 0.2, climbDelay: null,
               plate: { mul: 0.2, top: 0.24, wheel: 0.3 }, eyes: [[-12, -91]] },
    patrol: { name: '순찰 로봇', kind: 'ground', role: 'swarm', hp: 10, speed: 90, file: { px: 34, rows: [0, 2] }, squad: { haltX: 900, march: 60, halt: 0.6, dash: 200 },
              w: 58, h: 66, top: 72, reach: 34, wallDmg: 4, hitInterval: 0.8, reward: 0, cost: 0.4, pushMul: 1.8, climbDelay: 1.0, eyes: [[-18, -38]] },
    lamp:   { name: '조명 로봇', kind: 'ground', role: 'tough', hp: 28, speed: 34, w: 142, h: 125, top: 138, reach: 103, wallDmg: 10, hitInterval: 1.4, reward: 1, cost: 2, pushMul: 0.5, climbDelay: null,
              lamp: { mul: 1.15, from: 1180, lens: [-54, -102] }, eyes: [[43, -83]] },
    shield: { name: '방패 로봇', kind: 'ground', role: 'tough', hp: 36, speed: 32, w: 146, h: 137, top: 152, reach: 102, wallDmg: 14, hitInterval: 1.4, reward: 1, cost: 3, pushMul: 0.25, climbDelay: null,
              plate: { mul: 0.2, top: 0.3, wheel: 0 }, eyes: [[-19, -133]] },
    gate:   { name: '문지기 로봇', kind: 'ground', role: 'tough', big: true, hp: 44, speed: 30, w: 291, h: 210, top: 232, reach: 179, wallDmg: 22, hitInterval: 2.6, reward: 3, cost: 6, pushMul: 0.12, climbDelay: null,
              door: { mul: 0.2, every: 4.5, open: 1.6, before: 0.45, after: 0.34 }, eyes: [[-65, -222], [1, -226]] },
    hooktruck: { name: '갈고리 트럭', kind: 'ground', role: 'tough', big: true, hp: 300, speed: 30, w: 341, h: 158, top: 175, reach: 267, wallDmg: 14, hitInterval: 1.4, reward: 3, cost: 6, pushMul: 0.12,
               climbDelay: null, hook: { slow: 0.5, rethrow: 5, chainHp: 0.15, tug: 0.4, rect: [-267, -170, -150, -80] }, eyes: [[-101, -161], [-54, -152]] },
  };
  D.BIG = { twoHp: 1.0 };   // 12-28: 1.5 -> 1.0, the gate and the scorpion of days 20 / 25 were never shot down before arrival
  D.RANGED = { max: 3 };    // 12-31: how many enemies shoot from afar at once (drones over the train + bikes at their spot)
  D.ESCORT = { guards: ['beetle', 'truck', 'shield'], with: ['rat', 'ant', 'patrol'], n: [4, 8], lead: 80, gap: 26, window: 10 };
  D.ENEMY_ORDER = ['rat', 'grunt', 'runner', 'flyer', 'beetle', 'swift', 'ant', 'locust', 'digworm', 'scorpion', 'cart', 'bike', 'glider', 'truck', 'hooktruck', 'patrol', 'lamp', 'shield', 'gate', 'bear'];
  D.FOE_ART = { rat: 'rat', grunt: 'dog', runner: 'boar', swift: 'crow', flyer: 'drone', beetle: 'beetle',
    ant: 'ant', locust: 'locust', digworm: 'digworm', scorpion: 'scorpion',
    cart: 'cart', bike: 'bike', glider: 'glider', truck: 'truck', hooktruck: 'hooktruck',
    patrol: 'patrol', lamp: 'lamp', shield: 'shield', gate: 'gate', bear: 'bear' };
  Object.keys(D.FOE_ART).forEach(function (k) {
    const run = 'enemies/' + D.FOE_ART[k] + '_run', act = 'enemies/' + D.FOE_ART[k] + '_act';
    D.ART.enemySheet[k] = run; D.ART.enemyAct[k] = act;
    if (D.ART.sheet.indexOf(run) < 0) D.ART.sheet.push(run, act);
  });
  ['truck', 'cart', 'bike', 'ant', 'shield', 'patrol', 'flyer', 'bear', 'gate', 'hooktruck', 'scorpion'].forEach(function (k) {
    const file = 'enemies/' + (k === 'flyer' ? 'drone' : k) + '_mark';
    D.ART.enemyAct[k + '_mark'] = file; D.ART.sheet.push(file);
  });
  D.FOE_CURL = ['beetle'];
  D.FOE_CURL.forEach(function (k) { const file = 'enemies/' + D.FOE_ART[k] + '_curl'; D.ART.enemyAct[k + '_curl'] = file; D.ART.sheet.push(file); });
  D.ART.enemyAct.flyer_load = 'enemies/drone_load'; D.ART.sheet.push('enemies/drone_load');   // 감시 드론이 떨어뜨리는 짐
  D.ART.enemyAct.bear_scratch = 'enemies/bear_scratch'; D.ART.sheet.push('enemies/bear_scratch');   // 큰곰: 들이받기 전에 발로 땅을 긁는다

  D.ELITE = { scale: 1.4, hpMul: 4, reward: 15, count: { 5: 1, 10: 1, 13: 1, 20: 2, 25: 2 }, at: [0.20, 0.45], bigAt: 0.59, alt: { gate: 'gatecall', bear: 'bearcharge', hooktruck: 'barrel', scorpion: 'burrow' }, introSec: 2.5, introIn: 1.6, introGap: 70, phoneGap: { bear: 190, scorpion: 190 }, floor: 0.5, bandAt: 0.6, bandY: 98, gap: [6, 8],
    sounds: { bear: 'bear', scorpion: 'scorpion', hooktruck: 'horn', gate: 'weld' }, spread: 0.05 };
  D.BOSSES = {
    shark: { name: '거대 지렁이', hp: 350, w: 160, h: 56, alt: 210, xMin: 640, xMax: 1160, speed: 150,
             chaseSpeed: 150, chaseT: 1.2, markMin: 100, markMax: 260,
             lift: 40,   // v0.9a: it comes up this far behind the walking rows (px above groundY), so more of the body shows over the swarm
             diveWarn: 0.7, eruptT: 0.6, ramSpeed: 460, stuckT: 2.6, digT: 0.8,
             diveEvery: 6.5, diveSpeed: 460, diveDmg: 9, reward: 30, waveMul: 0.45 },
    digger: { name: '굴착 기계', hp: 2185, x: 1190, y: 268, w: 420, h: 360, reward: 30, waveMul: 0.45, zone: 'sand' },
    storm: { name: '약탈단 열차', hp: 1100, x: 1080, y: 464, w: 326, h: 108, xFar: 1080, xNear: 760, moveSpeed: 30, holdNear: 6, holdFar: 3,
             cars: [{ dx: -105, w: 115, h: 108, role: 'engine' }, { dx: 5, w: 105, h: 85, role: 'car' }, { dx: 110, w: 106, h: 85, role: 'car' }],
             summonEvery: 4.0, summonTypes: ['grunt', 'runner', 'swift', 'flyer'], summonCount: [1, 3],
             shellEvery: 3.2, shellWarn: 1.2, shellFall: 0.5, shellRadius: 44, shellStun: 0.8, shellDmg: 10, reward: 60, waveMul: 0.25 },
    raid: { name: '약탈단 열차', hp: 500, x: 920, y: 360, w: 714, h: 184, reward: 60, waveMul: 0.33 },
  };

  D.BOMB = { gravity: 650, heroHitRadius: 26, r: 7, warnR: 40, nearHero: 0.6 };

  D.ZONES = {
    home:  { name: '잿빛 들판',   desc: '늘 다니던 들판이다. 날씨는 맑다.', weather: 'none', pearlMul: 1, rarityAdd: {}, mixAdd: {},
             roster: ['rat', 'grunt', 'runner', 'swift', 'locust'], big: 'bear', filler: 'rat',
             sky: ['#22252a', '#4a4640'], hills: '#34312d', ground: '#3b362e', groundLine: '#544c3f' },
    sand:  { name: '모래사막',   desc: '모래 회오리가 총알을 막는다.\n도착·획득 고철 +15%.', weather: 'sand', pearlMul: 1.15, rarityAdd: {}, mixAdd: { beetle: 2 },
             roster: ['ant', 'beetle', 'locust', 'digworm'], big: 'scorpion', filler: 'ant',
             sky: ['#3a3631', '#8a8478'], hills: '#5f5a50', ground: '#5a5246', groundLine: '#7a6f5e' },
    storm: { name: '협곡 철교',      desc: '강한 바람에 조준이 밀린다.\n도착·획득 고철 +20%.', weather: 'wind', pearlMul: 1.2, rarityAdd: {}, mixAdd: { glider: 1 },
             roster: ['cart', 'bike', 'glider', 'truck'], big: 'hooktruck', filler: 'cart',
             sky: ['#16191d', '#363b42'], hills: '#23282e', ground: '#3a2f28', groundLine: '#5a4034' },
    star:  { name: '긴 터널',   desc: '터널 내부가 어두워 겨눈 쪽만 밝게 보인다.\n상점에 귀한 카드가 잘 나온다.\n도착·획득 고철 +30%.', weather: 'dark', pearlMul: 1.3, rarityAdd: { rare: 8, epic: 6 }, mixAdd: { flyer: 0.3 },
             roster: ['patrol', 'flyer', 'lamp', 'shield'], big: 'gate', filler: 'patrol',
             sky: ['#06070a', '#1a1d22'], hills: '#101216', ground: '#1f1d1b', groundLine: '#34302b' },
    warm:  { name: '푸른골 입구', desc: '마지막 구간이다. 푸른골 앞에서 약탈단 열차가 기다린다.', weather: 'none', pearlMul: 1, rarityAdd: {}, mixAdd: {},
             roster: ['rat', 'grunt', 'runner', 'swift'], mixPassed: true, filler: 'rat',
             sky: ['#2d3a34', '#b49a68'], hills: '#44574a', ground: '#4a3f30', groundLine: '#6b5a42' },
  };
  D.DAYPLAN = {
    leadShare: 0.3, sideShare: 0.12,
    heads: { beetle: [12, 4], truck: [10, 3], shield: [10, 3], lamp: [8, 2], bike: [24, 6] },
    plainShare: 0.45, mixedShare: 0.65, mixed: ['warm'],   // mixed = a bit of everything, heavy ones too
    home: [
      { side: ['grunt', 'runner'], sideShare: 0.3 },
      { lead: ['runner'], side: ['grunt'], intro: 'runner' },
      { lead: ['swift'], side: ['locust'], sideShare: 0.06, intro: 'swift' },   // 01-01 the first locust day brings only a few
      { lead: ['locust'], side: ['swift'], intro: 'locust' },
      { side: ['locust', 'grunt'], sideShare: 0.2 },                    // the big bear
    ],
    sand: [
      { lead: ['locust'], intro: 'locust' },
      { lead: ['digworm'], side: ['locust'], intro: 'digworm' },
      { lead: ['beetle'], side: ['digworm'], intro: 'beetle' },
      { lead: ['locust'], side: ['beetle'], leadShare: 0.45 },
      { side: ['beetle', 'locust'], sideShare: 0.24 },                  // the big scorpion
    ],
    storm: [
      { lead: ['glider', 'cart'], side: ['bike'], intro: 'cart', mul: 0.72, tough: 5, heavy: { type: 'glider', stand: 6, cap: 5, gap: 1.2, hp: 0.5, dmg: 0.12 } },
      { lead: ['bike'], side: ['cart'] },
      { lead: ['glider'], side: ['bike'] },
      { lead: ['truck'], side: ['bike'], intro: 'truck' },
      { side: ['bike', 'truck'], sideShare: 0.24 },                     // the hook truck
    ],
    star: [
      { lead: ['patrol'] },
      { lead: ['flyer'], intro: 'flyer' },
      { lead: ['lamp'], side: ['flyer'], intro: 'lamp' },
      { lead: ['shield'], side: ['lamp'], intro: 'shield' },
      { lead: ['lamp'], side: ['shield'] },                             // the gate keeper
    ],
    warm: [
      { zones: [0, 1] },                                                // the protagonists of two regions passed
      { zones: [2, 1] },                                                // another pair
      { lead: ['grunt', 'runner'], side: ['swift'], leadShare: 0.4, mul: 1.15 },   // the biggest swarm
      { lead: ['runner', 'grunt'], side: ['swift'], surge: 0.45 },      // three short fierce surges
      {},                                                               // day 30: the raid, as it is
    ],
    sig: { home: ['grunt'], sand: ['locust', 'beetle'], storm: ['bike', 'truck'], star: ['shield', 'flyer'] },
    again: {
      sand: [
        { lead: ['beetle', 'locust'], side: ['digworm'] },
        { lead: ['digworm', 'locust'], side: ['beetle'] },
        { lead: ['beetle', 'digworm'], side: ['locust'] },
        { lead: ['locust', 'beetle'], side: ['digworm'], leadShare: 0.45 },
        { side: ['beetle', 'digworm'], sideShare: 0.24 },
      ],
      storm: [
        { lead: ['truck', 'bike'], side: ['cart'] },
        { lead: ['glider', 'cart'], side: ['truck'] },
        { lead: ['truck', 'cart'], side: ['glider'] },
        { lead: ['bike', 'glider'], side: ['truck'] },
        { side: ['truck', 'bike'], sideShare: 0.24 },
      ],
      star: [
        { lead: ['shield', 'flyer'], side: ['lamp'] },
        { lead: ['lamp', 'flyer'], side: ['shield'] },
        { lead: ['shield', 'lamp'], side: ['flyer'] },
        { lead: ['flyer', 'shield'], side: ['lamp'] },
        { lead: ['lamp'], side: ['shield', 'flyer'] },
      ],
    },
  };
  D.ZONE_ORDER = ['home', 'sand', 'storm', 'star', 'warm'];
  D.ZONE_POOL = ['sand', 'storm', 'star'];
  D.ROUTE = { width: [1, 2, 3, 3, 3, 3, 1] };
  D.WEATHER = { sandX: 900, whirl: { first: 8, life: 6, rest: 6, x0: 1180, speed: 80, half: 50, top: 200, grow: 0.7, fade: 1.0, out: 0.9, see: 0.18 }, gust: { calm: 4, blow: 3, max: 65, phoneMax: 48, rise: 1.2, fall: 1.0, warn: 0.8 },
    dark: { x0: 380, x1: 820, max: 0.95, half: 9, soft: 2, far: 900, farFade: 0.25, follow: [6, 14], aimR: 100, aimSoft: 15 },
    darkBodyA: 0, darkRimA: 0, eyeAt: 0.25, darkRim: { color: '#b9c8e6', d: 1, hollow: true },
    antSee: { body: 0.34, glow: 0.5, dust: 0.32 } };

  D.CHARMS = {
    windReload: { name: '송풍기', desc: '장전을 시작하면\n가까운 땅 위의 적이 조금 밀려난다', radius: 160, push: 50 },
    pearlKill:  { name: '고철 자루', desc: '적 8마리 처치 시 고철 +1 (하루 최대 4)', every: 8, cap: 4 },
    lastShot:   { name: '철갑탄', desc: '탄창 마지막 한 발의 피해 x3', mul: 3 },
    tuneUp:     { name: '스패너',   desc: '장비 대기 시간 -10%', intervalCut: 0.10 },
    luckyWall:  { name: '말발굽', desc: '전투마다 꼬리칸이 처음 맞는\n세 번은 피해 0', hits: 3 },
    thickWall:  { name: '두꺼운 철판', desc: '꼬리칸 최대 내구도 +100\n바로 100 수리', maxAdd: 100, heal: 100 },
    quickHands: { name: '작업 장갑',   desc: '장전 시간 -15%', reloadCut: 0.15 },
    sharpEye:   { name: '돋보기',     desc: '정예와 보스에게 주는 피해 +25%', mul: 0.25 },
  };
  Object.assign(D.CHARMS, {
    sight:   { name: '조준경', desc: '아직 다치지 않은 적에게\n맞는 첫 발은 피해 1.5배', mul: 1.5 },
    piercer: { name: '관통탄', desc: '총알이 적 1마리를 더 뚫는다', eff: { pierce: 1 } },
    incend:  { name: '소이탄', desc: '3발마다 불붙는 탄이 나간다', every: 3, burn: 24, burnTime: 3 },
    barrel:  { name: '새 총열', desc: '총알 피해 +20%', eff: { dmgMul: 0.20 } },
    belt:    { name: '탄띠', desc: '탄창 +30%, 장전도 빨라진다', eff: { magMul: 0.30, reloadMul: 1 / 3 } },   // reload time x0.75
  });
  D.CHARM_ORDER = ['sight', 'piercer', 'incend', 'barrel', 'belt', 'windReload', 'pearlKill', 'lastShot', 'tuneUp', 'luckyWall', 'thickWall', 'quickHands', 'sharpEye'];
  D.CHARM_PICKS = 3;

  D.WALL = { maxHp: 400, minMax: 100 };   // minMax: max hp never drops below this (merchant guest)

  D.ECON = {
    startMoney: 0,
    fare: 6,                            // 'settle.win', every arrival. v0.8a: tuned from the brief's starting 9 so a day nets about 23
    killShareMax: 13,                   // 'settle.killShare'
    killValue: { swarm: 1, tough: 6 },  // weight of one enemy in the kill share
    noDamageBonus: 3,                   // wall took no damage that day
    repairHpPerCoin: 40,                // automatic repair after each day: 1 scrap per 40 hp, pay what you can
    repairCapPerDay: 6,                 // at most this much scrap for repair in one day (the tank station halves it too)
    eliteBonus: 6,                      // elite day won
    bossBonus: 12,                      // boss day won
  };

  D.RELOAD_FLOOR = 0.45;   // reload never gets shorter than this share of the gun's own
  D.LOOT = { gunDay: 5, upDay: 15 };

  D.SHELLS = { perDay: 1, perElite: 3, midBoss: 10, arrival: 20, pearlDiv: 20 };   // v0.8a: day 5/10/15/20/arrival ~ 10/18/33/41/74

  D.SHOP = {
    passivePrice: 30,       // the shop's one passive a day (D.CHARMS, scrap)
    cardsPerDay: 3,         // each card on the counter can be bought once; a reroll lays new ones
    rerollBase: 4,          // reroll cost = base + step * rerolls already done today
    rerollStep: 2,
    equipPrice: { common: 16, rare: 26, epic: 40 },        // v0.8: by rarity
    companionDays: { 0: [3, 4, 6, 7, 11, 12], 1: [16, 17, 21, 22] },  // v0.8: days on which the third card is a companion (by companions held)
    firstComp: { price: 30, again: 20 },   // v0.10: only the first companion is cheap (hire, and its level-ups)
  };
  D.SUPPLY = {
    fromDay: 10, priceBase: 20, priceStep: 10, order: ['ammo', 'plate'],
    ammo: { dmgMul: 0.25 },
    plate: { hp: 220 },
  };
  D.RARITY = {
    common: { name: '일반', weight: 77, color: '#b9c0c8' },
    rare:   { name: '희귀', weight: 15, color: '#6fb6ff' },
    epic:   { name: '최고급', weight: 8, color: '#e0a3ff' },
    gun:    { name: '총', weight: 0, color: '#ffd27a' },   // v0.8: not in RARITY_ORDER
  };
  D.RARITY_ORDER = ['common', 'rare', 'epic'];

  D.EQUIP = {
    slotStart: 4, slotMax: 6, slotAddDays: [10, 20],
    levelMax: 3, levelMul: [1, 1.5, 2], levelFaster: [1, 0.75, 0.5],
    refundFrac: 0.5,
    repairCost: 8, repairFrac: 0.25,   // shop tail-repair button: scrap cost, share of the wall's max hp healed, once a day
    fuelCut: 0.15,                     // engine-room 'fuel' night act: equipment intervals -15% for the next segment
    intervalMulMin: 0.4,               // fuel + charms never shorten an interval below this share
    tagMax: 6,
  };
  D.EQUIP_FX = {
    machineSpots: {
      default:  { x: 300, y: 440 },
      grenade:  { x: 255, y: 440 },
      mine:     { x: 470, y: 470 },   // towed behind the rear end
      fuelcan:  { x: 470, y: 440 },   // rolled backward off the rear end
      flame:    { x: 430, y: 448 },
      oil:      { x: 470, y: 470 },
      turret:   { x: 370, y: 440 },
      harpoonL: { x: 468, y: 584 },   // under the rear end, near the ground, so the bolt flies along the line of ground enemies
      scope:    { x: 240, y: 440 },
      marker:   { x: 200, y: 436 },
      horn:     { x: 300, y: 430 },
      barrier:  { x: 470, y: 470 },
    },
    tailX: 300, tailY: 440, muzzleDx: 12,
    startFrac: 0.5, startMin: 0.8, slotStagger: 0.1,   // first cast after max(startMin, interval x startFrac) + slot x slotStagger seconds
    burnTick: 0.5,                      // a burnTick event every this many seconds (the damage itself is continuous)
    flameHalfAngle: 32, flameTurn: 120, flameHold: 0.5, flameUpMax: 35,                 // degrees, flame cone half angle
    turretSpeed: 1800, harpoonSpeed: 2600,
    mineTrigger: 18, minePush: 30,      // a ground enemy within w/2 + trigger sets a mine off (swept check every step, no tunnelling)
    mineFly: 0.3,                       // the throw takes this long (draw: arc + one hop); no contact, but the ground already carries it
    lob: { near: 0.35, far: 0.8 },      // v0.10 thrown things: flight seconds (short throw / far end of the screen)
    floorFireEvery: 6,                  // flame level 2+: one patch of burning floor every this many seconds while it sprays
    floorFire: { 2: { dur: 3, dps: 6 }, 3: { dur: 4, dps: 9 } },
    holdBossSlow: 0.3, holdCool: 1.5,   // harpoon: a boss is only slowed; a freed enemy cannot be pinned again for this long
    hornWaveSpeed: 1600,                // px/s the horn's gust travels, pushing enemies in the order it reaches them
    mineArm: 0.25,                      // seconds after landing before a mine can go off (small red light blinks)
    mineRange: 500,                     // a mine is only dropped when a ground enemy is within this many px behind the rear end
    mineLead: 20,                       // it lands this far in FRONT of the nearest enemy (plus the way the ground carries it while arming), never nearer than the rear end + mineMinDx
    mineMinDx: 30,
    blastPush: 12,                      // knock-back of grenade / fuel can blasts (ground enemies)
    oilDx: 140, oilStripHalf: 100,      // oil strip centre = carRightX + oilDx, half length oilStripHalf (one strip at a time)
    oilBurnMin: 3, oilIgniteT: 1,       // a lit puddle burns at least this long; enemies on it burn this long after each touch
    fenceGap: 29, fencePlateDx: -4, fencePlateTopDy: -34, fenceStep: 8, fenceSpread: 24, fencePlateW: 33,
    fenceHpBarSec: 1.5,                 // the plate's hp bar shows this long after a hit (draw side)
    critRushCap: 3,                     // a kill never speeds the equipment timers by more than this many seconds
  };

  D.EQUIP_CARDS = [
    { id: 'grenade',  name: '유탄 발사기',    kind: 'attack',  tags: ['explosion'], rarity: 'common', interval: 3.5,  scale: 'mul', scaleKeys: ['dmg'],
      eff: { dmg: 42, radius: 100 },
      desc: '{interval}초마다 적이 가장 몰린 곳을 터뜨린다' },
    { id: 'mine',     name: '지뢰 투하기',    kind: 'attack',  tags: ['explosion'], rarity: 'common', interval: 7,    scale: 'mul', scaleKeys: ['dmg'],   // 12-29: 5 -> 7 with the faster ground (GROUND.px 760): a mine now sweeps back over more enemies
      eff: { dmg: 221, radius: 95, max: 2 },
      desc: '지뢰를 {max}개까지 깔아 둔다. 밟은 적은 터진다' },
    { id: 'fuelcan',  name: '연료통 투하기',  kind: 'attack',  tags: ['explosion'], rarity: 'epic',   interval: 14,   scale: 'mul', scaleKeys: ['dmg'],
      eff: { dmg: 182, radius: 170 },
      desc: '{interval}초마다 연료통을 던져 크게 터뜨린다' },
    { id: 'flame',    name: '버너',    kind: 'attack',  tags: ['fire'],      rarity: 'common', interval: 0.5,  scale: 'mul', scaleKeys: ['dmg', 'burn'],
      eff: { dmg: 18, range: 360, burn: 13, burnTime: 3 },
      desc: '가까이 온 떼에 불길을 뿜는다. 2단계부터 바닥에 불이 남는다' },
    { id: 'turret',   name: '자동 포탑',      kind: 'attack',  tags: ['pierce'],    rarity: 'common', interval: 0.2,  scale: 'mul', scaleKeys: ['dmg'],
      eff: { dmg: 13, pierce: 1 },
      desc: '날아다니는 적부터 쉬지 않고 쏜다' },
    { id: 'harpoonL', name: '작살 발사기',    kind: 'attack',  tags: ['pierce'],    rarity: 'common', interval: 2.2,  scale: 'mul', scaleKeys: ['dmg', 'hold'],
      eff: { dmg: 78, pierce: 4, band: 60, hold: 0.6 },
      desc: '체력이 가장 많은 적을 꿰어 {hold}초 붙잡는다' },
    { id: 'marker',   name: '조명등',      kind: 'support', tags: ['precision'], rarity: 'common', interval: 6,    scale: 'mul', scaleKeys: ['mark'],
      eff: { mark: 0.5, dur: 6 },
      desc: '체력이 가장 많은 적에게 빛을 비춘다. 빛을 받은 적은 피해를 {mark}% 더 입는다' },
    { id: 'horn',     name: '경적',           kind: 'support', tags: ['explosion'], rarity: 'common', interval: 14,   scale: 'faster',
      eff: { slow: 0.5, dur: 4, push: 80 },
      desc: '{interval}초마다 적을 밀어내고 느리게 만든다' },
    { id: 'welder',   name: '용접기',         kind: 'support', tags: ['fire'],      rarity: 'common', interval: null, scale: 'mul', scaleKeys: ['regen', 'fenceRegen'],
      eff: { regen: 3, fenceRegen: 30 },
      desc: '싸우는 동안 꼬리칸과 방어벽을 수리한다' },
    { id: 'barrier',  name: '방어벽',  kind: 'support', tags: [],            rarity: 'common', interval: 6,    scale: 'faster',
      eff: { hp: 500, w: 26, h: 70, max: 2 },   // 12-28 (manager: far too strong): 800 x3 -> 500 x2
      desc: '방어벽을 {max}겹까지 세워 땅으로 오는 적이 꼬리칸에 붙지 못하게 막는다' },
  ];
  D.COMPANION_CARDS = [
    { id: 'sniper', name: '풍크타', rarity: 'rare', price: 50, againPrice: 28, kind: 'companion', comp: 'sniper', tags: ['precision'], desc: '멀리서 여러 마리를 한 번에 꿰뚫는다' },
    { id: 'gunner', name: '이그네아', rarity: 'rare', price: 50, againPrice: 28, kind: 'companion', comp: 'gunner', tags: ['fire'], desc: '붙어 오는 떼를 불로 밀어낸다' },
    { id: 'hordea', name: '호르데아', rarity: 'rare', price: 50, againPrice: 28, kind: 'companion', comp: 'hordea', tags: ['precision'], desc: '내가 겨눈 적을 같이 쏜다' },
    { id: 'natans', name: '나탄스', rarity: 'rare', price: 50, againPrice: 28, kind: 'companion', comp: 'natans', tags: ['pierce'], desc: '날아다니는 적부터 꿰어 떨어뜨린다' },
    { id: 'aparine', name: '아파리네', rarity: 'rare', price: 50, againPrice: 28, kind: 'companion', comp: 'aparine', tags: ['explosion'], desc: '올라탄 적을 밀어내고 꼬리칸을 수리한다' },
  ];
  D.PAIRS = { marker: 'sniper', flame: 'gunner', barrier: 'hordea', harpoonL: 'natans', grenade: 'aparine' };
  D.PAIR_MUL = { marker: 0.7, flame: 0.7, barrier: 0.7, harpoonL: 0.7, grenade: 0.7 };
  D.PAIR_TEXT = { marker: '더 자주 비춘다', flame: '불길을 더 자주 뿜는다', barrier: '벽을 더 빨리 세운다', harpoonL: '작살을 더 자주 쏜다', grenade: '유탄을 더 자주 쏜다' };
  D.AMMO_ORDER = ['chill', 'frag', 'stop'];
  D.AMMO = {
    chill: { name: '냉각탄', short: '느리게', desc: '맞은 적이 잠시 느려진다', color: '#8fd8ff', slow: 0.5, slowBig: 0.8, t: 2.5 },
    frag:  { name: '파편탄', short: '주위까지', desc: '총알이 터져 주위까지 친다', color: '#b8e06a', frac: 0.25, r: 60 },
    stop:  { name: '저지탄', short: '표식·큰 적', desc: '빨간 표식을 빨리 부수고 큰 적을 세게 친다', color: '#d9a0ff', markMul: 3, bigMul: 1.5 },
  };
  D.REMOVED_CARDS = { oil: 20, scope: 20, sight: 10, piercer: 10, incend: 18, barrel: 10, belt: 10 };
  for (const c of D.EQUIP_CARDS) c.price = D.SHOP.equipPrice[c.rarity];
  D.GUN_TAGS = { pistol: [], shotgun: ['fire'], rifle: ['precision'], harpoon: ['pierce'], lmg: ['fire'], sniper: ['precision'], launcher: ['explosion'] };
  D.CARDS = D.EQUIP_CARDS.concat(D.COMPANION_CARDS);
  D.ICONS = {
    cell: [56, 40], scale: 1,   // 1 or 2 only (integer)
    sheets: [
      ['grenade', 'mine', 'fuelcan', 'flame', 'oil', 'turret', 'harpoon', 'scope', 'marker', 'sight', 'piercer', 'incend', 'barrel', 'belt', 'welder', 'horn'],
      ['barrier', 'aparine', 'ignea', 'puncta', 'natans', 'wind', 'scrapsack', 'lastshot', 'tuneup', 'horseshoe', 'ironplate', 'quickhands', 'sharpeye', 'tag_explosion', 'tag_fire', 'tag_pierce'],
      ['tag_precision', 'room_sleep', 'room_workshop', 'room_signal', 'room_engine', 'room_weapon', 'room_gun', 'room_green', 'room_dining', 'room_range', 'prep_repair', 'prep_fire', 'prep_sniper', 'prep_harpoon', 'scrap', 'seedbox'],
      ['st_tank', 'st_market', 'st_mine', 'st_tower', 'st_green', 'st_vault', 'st_valley', 'tree', 'durability', 'kills', 'distance', '', '', '', '', ''],
      ['stat_dmg', 'stat_rate', 'stat_reload', 'stat_mag', 'sk_flash', 'sk_pierce', 'sk_oil', 'sk_hook', 'sk_bomb'],   // 12-31: the four abilities of the shooting range; 01-01: the five people's skills
    ],
    stat: { dmg: 'stat_dmg', rate: 'stat_rate', reload: 'stat_reload', mag: 'stat_mag' },
    card: { grenade: 'grenade', mine: 'mine', fuelcan: 'fuelcan', flame: 'flame', oil: 'oil', turret: 'turret', harpoonL: 'harpoon', scope: 'scope', marker: 'marker', sight: 'sight',
            piercer: 'piercer', incend: 'incend', barrel: 'barrel', belt: 'belt', welder: 'welder', horn: 'horn', barrier: 'barrier', sniper: 'puncta', gunner: 'ignea', natans: 'natans', aparine: 'aparine' },
    charm: { windReload: 'p_wind', pearlKill: 'p_scrapsack', lastShot: 'p_lastshot', tuneUp: 'p_tuneup', luckyWall: 'p_horseshoe', sight: 'p_sight', piercer: 'p_piercer', incend: 'p_incend', barrel: 'p_barrel', belt: 'p_belt', thickWall: 'p_ironplate', quickHands: 'p_quickhands', sharpEye: 'p_sharpeye',
      hotplate: 'griddle', spark: 'spark', powder: 'powder', sticky: 'sticky', heavyShot: 'heavy', lasso: 'lasso', doubleLoad: 'gears', grease: 'oilcan', wire: 'wire', clock: 'watch', spareMag: 'magazine', afterglow: 'bell', momentum: 'gauge', patchKit: 'iron' },
    tiles: { cell: 80, cols: 6, sheets: {
      tiles: ['griddle', 'spark', 'powder', 'sticky', 'heavy', 'lasso', 'gears', 'oilcan', 'wire', 'watch', 'magazine', 'bell', 'gauge', 'iron', 'burst', 'overheat', 'breath', 'weakspot', 'oilspread', 'detonate', 'net', 'rodspear', 'maxpower', 'droneraid'],
      tiles_old: ['p_sight', 'p_piercer', 'p_incend', 'p_barrel', 'p_belt', 'p_wind', 'p_scrapsack', 'p_lastshot', 'p_tuneup', 'p_horseshoe', 'p_ironplate', 'p_quickhands', 'p_sharpeye'],
    } },
    tag: { explosion: 'tag_explosion', fire: 'tag_fire', pierce: 'tag_pierce', precision: 'tag_precision' },
    fac: { hut: 'room_sleep', sail: 'room_workshop', tower: 'room_signal', blow: 'room_engine', workshop: 'room_weapon', yard: 'room_gun', farm: 'room_green', fire: 'room_dining', training: 'room_range' },
    prep: { repair: 'prep_repair', fire: 'prep_fire', sniper: 'prep_sniper', harpoon: 'prep_harpoon' },
    station: { tank: 'st_tank', market: 'st_market', mine: 'st_mine', signal: 'st_tower', green: 'st_green', final: 'st_valley' },
    misc: { scrap: 'scrap', seedbox: 'seedbox', tree: 'tree', durability: 'durability', kills: 'kills', distance: 'distance' },
    unused: ['st_vault', 'wind', 'scrapsack', 'lastshot', 'tuneup', 'horseshoe', 'ironplate', 'quickhands', 'sharpeye'],   // art icons with no game id (reported, not drawn)
  };

  D.TAG_ORDER = ['explosion', 'fire', 'pierce', 'precision'];
  D.HEROES = {
    hordea:  { name: '호르데아', gun: 'pistol',  card: 'barrier',  comp: 'hordea',  tag: 'precision' },
    puncta:  { name: '풍크타',   gun: 'sniper',  card: 'mine',     comp: 'sniper',  tag: 'precision' },
    ignea:   { name: '이그네아', gun: 'lmg',    card: 'flame',     comp: 'gunner',  tag: 'fire' },
    natans:  { name: '나탄스',   gun: 'harpoon', card: 'harpoonL', comp: 'natans',  tag: 'pierce' },
    aparine: { name: '아파리네', gun: 'launcher', card: 'turret',  comp: 'aparine', tag: 'explosion' },
  };
  D.HERO_ORDER = ['hordea', 'puncta', 'ignea', 'natans', 'aparine'];
  D.HERO_DEFAULT = 'hordea';
  D.HERO_PAID = ['ignea', 'natans', 'aparine'];   // opened in the dining car with rail tokens, in any order
  D.HERO_PRICE = 60;                  // each one costs the same
D.SKILL_PRICE = 30;                 // one skill step (2번 열기 → 1번 강화 → 2번 강화, each person)
D.BUNDLE_PRICE = 35;
D.BUNDLE_ORDER = ['gun', 'fire', 'slow', 'gear', 'skill'];
D.BUNDLES = {
  gun:   { name: '총 묶음', passives: [], gears: ['casingToss', 'aidRifle'], names: ['탄피 투척기', '지원 소총'] },
  fire:  { name: '불 묶음', passives: ['hotplate', 'spark', 'powder'], gears: ['heatRocket'], names: ['열추적 로켓'] },
  slow:  { name: '발 묶기 묶음', passives: ['sticky', 'heavyShot', 'lasso'], gears: ['nailGun'], names: ['못 발사기'] },
  gear:  { name: '장비 묶음', passives: ['doubleLoad', 'grease', 'wire'], gears: ['linkMortar'], names: ['연동 박격포'] },
  skill: { name: '스킬 묶음', passives: ['clock', 'spareMag', 'afterglow', 'momentum'], gears: [], names: [] },
};
  D.HERO_START_SCRAP = 20;                        // extra start scrap for those who leave with the pistol

  D.COMPANION_MAX = 2;
  D.COMPANION_MAX_LEVEL = 3;
  D.COMPANIONS = {
    sniper: { who: 'puncta', name: '풍크타', aim: 'near', range: 1200, spread: 0.3, speed: 2600, pierce: 4, push: 8,
              levels: [ { dmg: 75, interval: 0.9, mag: 6, reload: 1.6 },
                        { dmg: 105, interval: 0.83, mag: 7, reload: 1.47 },
                        { dmg: 142, interval: 0.77, mag: 8, reload: 1.36 } ] },
    gunner: { who: 'ignea', name: '이그네아', aim: 'near', range: 1200, spread: 5, speed: 1500, pierce: 3, push: 1, burnTime: 2,
              levels: [ { dmg: 7.7, interval: 0.07, mag: 60, reload: 1.6, burn: 5.7 },
                        { dmg: 10.7, interval: 0.064, mag: 69, reload: 1.47, burn: 7.8 },
                        { dmg: 14.5, interval: 0.06, mag: 78, reload: 1.36, burn: 10.6 } ] },
    hordea: { who: 'hordea', name: '호르데아', aim: 'hero', range: 1200, spread: 0.8, speed: 2400, pierce: 0, push: 4,
              levels: [ { dmg: 27, interval: 0.16, mag: 20, reload: 1.4 },
                        { dmg: 39, interval: 0.15, mag: 23, reload: 1.3 },
                        { dmg: 52, interval: 0.14, mag: 26, reload: 1.2 } ] },
    natans: { who: 'natans', name: '나탄스', aim: 'air', range: 1200, spread: 0.8, speed: 1800, pierce: 2, push: 6,
              levels: [ { dmg: 53.1, interval: 0.45, mag: 8, reload: 1.4 },
                        { dmg: 74.4, interval: 0.41, mag: 9, reload: 1.3 },
                        { dmg: 101.3, interval: 0.38, mag: 10, reload: 1.2 } ] },
    aparine: { who: 'aparine', name: '아파리네', aim: 'climb', range: 1000, spread: 1, speed: 1100, pierce: 0, push: 40, blast: 60,
               levels: [ { dmg: 16, interval: 0.91, mag: 6, reload: 1.6, repair: 0.2 },
                         { dmg: 22, interval: 0.84, mag: 7, reload: 1.47, repair: 0.3 },
                         { dmg: 30, interval: 0.77, mag: 8, reload: 1.36, repair: 0.4 } ] },
  };
  D.COMPANION_ORDER = ['sniper', 'gunner', 'hordea', 'natans', 'aparine'];

  D.FACILITIES = {
    hut:      { name: '침대칸', desc: '지친 몸을 눕히는 칸', base: true,
                acts: { sleep: { name: '푹 자기', desc: '5일 동안 장전 시간 -20%', reloadCut: 0.2 } } },
    sail:     { name: '정비칸', desc: '꼬리칸을 수리하는 칸', base: true,
                acts: { heal: { name: '꼬리칸 수리', desc: '꼬리칸 내구도 40% 수리', healFrac: 0.4 },
                        max:  { name: '철판 보강', desc: '꼬리칸 최대 내구도 +80 (바로 80 수리)', maxAdd: 80 } } },
    tower:    { name: '탄약칸', desc: '특수탄을 골라 싣는 칸', base: true,
                acts: { ammo: { name: '특수탄 고르기', desc: '다음 역까지 내 총알을 특수탄으로 바꾼다' } } },
    blow:     { name: '기관실', desc: '디젤 기관이 도는 칸. 장비 연료를 채운다', base: true,
                acts: { fuel: { name: '연료 채우기', desc: '5일 동안 장비 대기 시간 -15%' } } },   // the number is D.EQUIP.fuelCut
    workshop: { name: '무기칸', desc: '패시브를 바꾸고 좋은 장비를 들이는 칸', costs: [45, 45],
                lvDesc: ['정차 중 "패시브 바꾸기"를 할 수 있다', '상점에 희귀·최고급 장비가 더 자주 나온다'],
                rarityAdd: [{}, { rare: 8, epic: 4 }],   // added to D.RARITY weights at workshop level 2
                acts: { swap: { name: '패시브 바꾸기', desc: '가진 패시브 하나를 내놓고 새로 나온 셋 중 하나를 고른다' } } },   // once each stop: nightAct arg = 'given,taken'
    yard:     { name: '충전칸', desc: '내 스킬을 빨리 다시 채우는 칸', costs: [60, 60],
                lvDesc: ['정차 중 "충전하기", 스킬이 다시 차는 시간 -{p}%', '스킬이 다시 차는 시간 -{p}%'],   // {p}: the person's own cut (game.js fillCut)
                acts: { charge: { name: '충전하기', desc: '다음 5일 동안 내 스킬이 빨리 다시 찬다', cdCut: [0.30, 0.45] } } },
    farm:     { name: '고물칸', desc: '주워 온 고물을 분해해 고철을 얻는 칸', costs: [45, 45],
                lvDesc: ['정차 중 "고물 분해" (고철 10), 출발할 때 고철 +20', '"고물 분해"로 고철 16'],
                startMoney: 20,   // lv1 (and lv2): scrap added at run start
                acts: { harvest: { name: '고물 분해', desc: '주워 온 고물을 분해해 고철을 얻는다', scrap: [10, 16] } } },
    fire:     { name: '식당칸', desc: '동료를 영입하고 강화하는 칸', costs: [75, 75],
                lvDesc: ['정차 중 "동료 강화" (동료 단계 +1)', '출발할 때 동료 1명을 골라 함께 간다'],
                acts: { talk: { name: '동료 강화', desc: '동료 1명의 단계 +1 (최대 3). 동료가 있어야 한다' } } },
    training: { name: '사격장', desc: '총과 꼬리칸의 능력치를 올리는 곳', base: true, acts: {} },
  };
  D.FAC_ORDER = ['hut', 'sail', 'tower', 'blow', 'workshop', 'yard', 'farm', 'fire', 'training'];
  D.BASE_FAC = ['hut', 'sail', 'tower', 'blow', 'training'];
  D.BUILD_FAC = ['workshop', 'yard', 'farm', 'fire'];
  D.FAC_MAX_LEVEL = 2;
  D.STATS = {
    costs: [8, 8, 8, 8, 8, 8, 8, 8, 8, 8],   // cost of level 1..10 (80 for one stat, 400 for all five)
    bonusAt: 5,
    order: ['dmg', 'rate', 'reload', 'mag', 'wall'],
    list: {
      dmg:    { room: 'training', step: 0.04 },
      rate:   { room: 'training', step: 0.03 },
      reload: { room: 'training', step: 0.03 },   // reload TIME -3% per level
      mag:    { room: 'training', step: 0.05 },   // rounded
      wall:   { room: 'sail', step: 0.06 },
    },
    bonus: { pierce: 1, rateCut: 0.15, rateSec: 0.6, equipHaste: 0.25, magCastGap: 3, wallSafeSec: 1.5 },
  };
  D.NIGHT = { lanterns: 3 };   // lanterns = stop time (3 slots) at a station stop
  D.STATION = {
    tank:   { name: '물탱크역', act: '물 채우기', days: 5, repairMul: 0.5,
              desc: '다음 5일 동안 꼬리칸 수리비가 반값이다 (수리 버튼 고철 8 → 4)' },
    market: { name: '장터역', act: '장 보기', days: 5, extraCards: 1,
              desc: '다음 5일 동안 상점 카드가 3장에서 4장으로 늘어난다' },
    mine:   { name: '폐광역', act: '고철 캐기', days: 5, scrapBase: 14, scrapPerDay: 0, countMul: 1.1,
              desc: '지금 고철 14를 얻는다. 대신 다음 5일 동안 적이 10% 더 온다' },
    signal: { name: '신호탑역', act: '무전 듣기', scoutSegs: 2, keyMul: 0.25,
              desc: '다음 정예·보스에게 주는 피해 +25%.\n앞길의 덤과 약점도 알려 준다' },
    green:  { name: '온실역', act: '온실 일 돕기', healFrac: 0.4, scrap: 14,
              desc: '셋 중 하나: 꼬리칸 40% 수리 / 고철 +14 / 다음 상점 카드 한 장 공짜' },
  };
  D.STATION_BASE = ['tank', 'market', 'mine', 'signal'];   // the pool of every run; 'green' joins when the tree road reaches D.TREE_UNLOCK.station.green
  D.STATION_GREEN = 'green';
  D.STATIONS = D.STATION_BASE.map(function (id) { return D.STATION[id].name; });   // names of the base four (kept for old tests / the trip bar)
  D.STATION_STOPS = [5, 10, 15, 20, 25];   // the day after which each stop happens (stop k = STATION_STOPS[k-1])
  D.STATION_GREEN_CHOICES = ['heal', 'scrap', 'card'];

  D.TREE = {
    perBox: 2,           // tree road days gained per box on an arrival
    max: 30,             // = D.DAYS_TOTAL; at 30 the ending placeholder shows once
    scrapMul: 1.1,       // settlement scrap x this on a day inside the tree road (before the repair is subtracted)
  };
  D.PLANT = { sec: 13, speed: 0, treeTiles: 30, treeGap: 70,
    hold: 1.5, panEnd: 5.5, growEnd: 10, interval: 0.35, growSec: 0.65,
    smooth: function (u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); },
    travel: function (before) { return 1100 + Math.min(30, before) * 40; },
    layout: function (comps, gain) {
      const last = this._spot;
      if (last && last.comps === comps && last.gain === gain) return last;
      const hero = Math.max(170, 130 + 62 * (comps - 1)), first = Math.max(300, hero + 90);
      const tail = comps > 0 ? hero - 70 - (comps - 1) * 62 : hero, mid = Math.max(0, gain - 1) * this.treeGap / 2;
      return (this._spot = { comps, gain, hero, first, tag: first + mid,
        keep: [Math.min(hero - 60, tail - 30), first + mid * 2 + 60] });
    },
    grow: function (t, index, gain) { const gap = Math.min(this.interval, 3.7 / Math.max(1, gain - 1)); return this.smooth((t - this.panEnd - index * gap) / this.growSec); },
    count: function (t, tr) { let n = tr.before; for (let i = 0; i < tr.gain; i++) if (this.grow(t, i, tr.gain) > 0) n++; return Math.min(tr.after, n); },
    mark: { rim: 'drop-shadow(2px 0 0 #fff2b0) drop-shadow(-2px 0 0 #fff2b0) drop-shadow(0 -2px 0 #fff2b0)', tagUp: 62, edge: 70 } };
  D.BOX = {
    min: 1, max: 3,
    table: {
      1: { hp: 1.0,  count: 1.0, token: 1.0 },
      2: { hp: 1.35, count: 1.12, token: 2, tough: 1.3, early: { trip: 0.85, cut: [[1, 1.05], [4, 0.9]], floor1: 25 } },
      3: { hp: 2.8, count: 1.2, token: 4, tough: 1.3, eliteDays: [8, 18], early: { trip: 0.8, cut: [[1, 1.1], [4, 1.0]], floor1: 28 }, soon: 1 },
    },
  };
  D.TREE_UNLOCK = {
    box:   { 1: 0, 2: 2, 3: 12 },
    station: { green: 6 },
    ending: 30,
  };
  D.TREE_UNLOCK_LIST = [[2, 'unlock.box2'], [6, 'unlock.green'], [12, 'unlock.box3'], [30, 'unlock.ending']];

  D.STREET = {
    width: 2700, heroStart: 140, interactRange: 70,
    x: { hut: 240, sail: 480, tower: 720, blow: 960, workshop: 1200, yard: 1440, farm: 1680, fire: 1920, training: 2140, station: 2540 },
    dock: 2320,
    nightSky: ['#0d0f12', '#252a30'], daySky: ['#7f8286', '#c8c3b6'],
  };

  D.GUESTS = {
    raft:      { name: '길 잃은 피난민', desc: '지친 사람들이 철길 옆에 서 있다. 고철을 내면 열차에 태울 수 있다.\n태운 사람은 도착할 때마다 일을 거든다.', cost: 20, villagers: 1, pay: 2 },
    whaleTown: { name: '스쳐 가는 다른 열차', desc: '다른 열차가 옆 철길을 지나간다. 가진 장비 하나를 전리품 하나와 바꿔 준다 (고철은 돌려받지 못한다).' },
    kite:      { name: '아이가 잃어버린 연', desc: '승강장 아이가 연을 잃어버렸다. 행동력 1을 써서 찾아 주면 내일 날아오는 적이 줄어든다.' },
    merchant:  { name: '수상한 상인', desc: '고철을 듬뿍 준다고 한다. 대신 꼬리칸 철판을 떼어 가 최대 내구도가 줄어든다.', pearls: 40, wallMaxLoss: 60 },
  };
  D.GUEST_ORDER = ['raft', 'whaleTown', 'kite', 'merchant'];

  D.NIGHT_RESULT = {
    show: 3.2, extraLine: 1.6, fade: 0.25, y: 170, yHint: 206, size: 28, lineH: 38, pad: 32, hintY: 164, hintSize: 17,   // all under the action box (its lower edge is 156)
    hint: '일 하나에 행동력 한 칸',
    lines: {
      'hut.sleep': '푹 잤다. 5일 동안 총알을 더 빨리 채운다.',
      'sail.heal': '꼬리칸을 수리했다. 내구도 +{n}',
      'sail.full': '수리할 곳이 없다. 내구도가 이미 가득하다.',
      'sail.max': '철판을 보강했다. 꼬리칸 최대 내구도 +{n}',
      'tower.ammo': '{name}을 실었다. 다음 역까지 쓴다',
      'blow.fuel': '연료를 채웠다. 5일 동안 장비 대기 시간이 짧아진다.',
      'workshop.swap': '패시브를 바꿨다: {give} → {take}',
      'yard.charge': '충전했다. 5일 동안 내 스킬이 빨리 다시 찬다.',
      'farm.harvest': '고물을 분해했다. 고철 +{n}',
      'fire.talk': '둘러앉아 이야기했다. {who} 단계 +1 (지금 {n}단계)',
      raft: '지친 사람들을 태웠다. 고맙다며 손을 흔든다. (고철 -{n})',
      kite: '아이가 웃었다. 내일은 날아오는 적이 줄어든다.',
      merchant: '거래했다. 고철 +{n}, 대신 꼬리칸 최대 내구도 -{m}',
      swap: '{card}{eul} 내주고 전리품 하나를 받았다: 「{charm}」\n{desc}',
      decline: '그냥 보냈다. 역 사람이 손을 흔든다.',
    },
  };

  D.VILLAGE_START = { shells: 0, guns: ['pistol'] };

  D.TUNE_DEFAULT = {
    heroSpeed: 230,        // px/s
    fireIntervalMul: 1,    // x hero fire interval
    bulletDmgMul: 1,       // x hero bullet damage
    enemySpeedMul: 1,
    enemyHpMul: 1,
    wallBaseHp: 700,       // base max hp of the wall (cards add on top)
    spawnGapMul: 1,        // x spawn gap
    heroMinX: D.FIELD.heroMinX,   // walk range on the deck: left end
    heroMaxX: D.FIELD.heroMaxX,   // walk range on the deck: right end (kept >= the left end)
    climbOff: 0,           // 1 = ground enemies never climb (they cling and hit the rear end); for tests / the tweak panel
    climbDelay: 0,         // s a clinging enemy needs before it climbs (0 = use D.FIELD.climbDelay / the enemy's own value)
    deckCap: D.FIELD.deckCap,   // most enemies on the deck at once
    tripMul: 1,            // v0.6: x trip length (seconds of a day)
    swarmMul: 1,           // v0.6: x number of enemies in a day
    aliveCap: D.SWARM.aliveCap,   // v0.6: spawning waits while this many enemies are alive
    floorMul: 1,           // v0.6.1: x the on-screen floor (D.SWARM.floor); 0 = no floor, no bonus rats
  };
  D.TUNE_RANGE = {
    heroSpeed: [60, 600, 5],
    fireIntervalMul: [0.2, 3, 0.05],
    bulletDmgMul: [0.2, 5, 0.05],
    enemySpeedMul: [0.2, 3, 0.05],
    enemyHpMul: [0.2, 5, 0.05],
    wallBaseHp: [50, 3000, 10],
    spawnGapMul: [0.2, 3, 0.05],
    heroMinX: [60, 470, 5],
    heroMaxX: [70, 470, 5],
    climbOff: [0, 1, 1],
    climbDelay: [0, 20, 0.5],
    deckCap: [0, 12, 1],
    tripMul: [0.2, 3, 0.05],
    swarmMul: [0.1, 4, 0.05],
    aliveCap: [5, 150, 1],
    floorMul: [0, 3, 0.05],
  };

  D.FEEL = {
    shakeWallHit: 5, shakeKill: 2, shakeStreak: 3.5, shakeBomb: 7, shakeMine: 10, shakeBump: 4, shakeHorn: 3, shakeDecay: 20,
    shakeK: 1, shakeCap: 7, shakeTireAt: 2.8, shakeTire: 0.3, shakeRest: 0.4, shakeTireK: 0.7, shakeSide: 0.5, shakeHz: 11,
    hitFlash: 0.05, hitFlashRest: 0.13, hitFlashAlpha: 0.65, recoilKick: 6, dmgNumberLife: 0.7, particleCount: 8,
    shakeShot: { pistol: 0.6, shotgun: 2.4, rifle: 1.2, harpoon: 2, lmg: 0.5, sniper: 2, launcher: 2 },   // small kick per hero shot
    tracer: 0.018,          // s of travel drawn behind each bullet
    bannerTime: 2.2,        // s the "day N" banner stays
    winDelay: 1.4,          // s between the last kill and the settlement screen
    loseDelay: 0.9,         // s between the wall falling and the lose dialog
    hpBarSec: 1.2,          // v0.9a: a swarm enemy's hp bar shows this long after a hit (an elite keeps its bar while wounded)
    crowdRowDy: [10, -2, -14], // v0.9a: drawn-only feet offset per depth row, so the three rows read apart (hit rects unchanged)
    crowdDx: 7,             // v0.9a: drawn-only side step (px) between ground enemies standing on the same spot
    cling: { bigW: 200, midW: 120,   // 12-23: drawn-only places at the rear end by body width: dx from..to, dy = foot lines (minus = behind)
      big: { dx: [40, 70], dy: [-14, -11] }, mid: { dx: [20, 50], dy: [-5, -1, -8] }, small: { dx: [0, 40], dy: [11, 5, 9, 2, 7] } },
    rivetSide: 18,          // v0.9a (item 2): drawn width (art px) of the left/right edge of the riveted button and plank pictures
    platePad: 21,           // v0.9a: side padding of a canvas name plate, past the rivets
  };

  D.SFX = {
    shoot:     [0.30, 0.05, 260, 0, 0.01, 0.07, 4, 2.2, -10, 0, 0, 0, 0, 1.5, 0, 0, 0, 0.6, 0.02],
    shotgun:   [0.40, 0.05, 140, 0, 0.02, 0.16, 4, 2.0, -6, 0, 0, 0, 0, 3, 0, 0, 0, 0.6, 0.03],
    rifle:     [0.40, 0.03, 190, 0, 0.01, 0.12, 4, 2.6, -14, 0, 0, 0, 0, 2.2, 0, 0, 0, 0.5, 0.03],
    harpoon:   [0.50, 0.03, 90, 0, 0.04, 0.24, 3, 1.6, -3, 0, 0, 0, 0, 4, 0, 0, 0.05, 0.55, 0.05],   // a gas thunk and the line running out
    launch:    [0.42, 0.04, 80, 0.01, 0.03, 0.14, 1, 1.2, -4, 0, 0, 0, 0, 0.8],   // the grenade tube: a hollow thump, not a gunshot
    compShot:  [0.12, 0.08, 320, 0, 0.01, 0.05, 4, 2.0, -10, 0, 0, 0, 0, 1.2],
    sniperShot:[0.25, 0.03, 120, 0, 0.02, 0.2, 4, 2.5, -4, 0, 0, 0, 0, 2.5],
    hit:       [0.22, 0.15, 520, 0, 0.01, 0.03, 2, 1, -25],
    kill:      [0.38, 0.05, 170, 0, 0.03, 0.17, 4, 1.4, -6, 0, 0, 0, 0, 3],
    wallHit:   [0.40, 0.05, 75, 0, 0.04, 0.18, 3, 1, -2, 0, 0, 0, 0, 4],
    reload:    [0.28, 0, 620, 0, 0.02, 0.05, 1, 1, 0, 0, 280, 0.05],
    reloadEnd: [0.25, 0, 880, 0, 0.01, 0.04, 1, 1, 0, 0, 0, 0],
    buy:       [0.40, 0, 660, 0, 0.06, 0.25, 0, 1, 0, 0, 440, 0.07],
    deny:      [0.30, 0, 160, 0, 0.04, 0.12, 2, 1, -3],
    bomb:      [0.45, 0.05, 60, 0.01, 0.09, 0.4, 4, 1, -1, 0, 0, 0, 0, 5],
    mine:      [0.60, 0.05, 50, 0.01, 0.12, 0.55, 4, 1, -1, 0, 0, 0, 0, 6],
    place:     [0.30, 0, 300, 0, 0.03, 0.08, 1, 1, 4],
    crate:     [0.28, 0.05, 130, 0, 0.02, 0.1, 2, 1.4, -6, 0, 0, 0, 0, 0.6],   // a box pushed off the shelf
    flame:     [0.22, 0.05, 90, 0.04, 0.22, 0.2, 4, 1.2, 0.5, 0, 0, 0, 0, 1.8, 0, 0.1],   // a soft roar, not a gun
    bump:      [0.35, 0.05, 110, 0, 0.02, 0.1, 3, 1, -4, 0, 0, 0, 0, 2],
    win:       [0.40, 0, 520, 0.02, 0.15, 0.35, 0, 1, 0, 0, 260, 0.12],
    lose:      [0.40, 0, 200, 0.02, 0.2, 0.6, 2, 1, -2, 0, 0, 0, 0.2],
    song:      [0.35, 0, 330, 0.08, 0.5, 0.6, 0, 1, 0, 0, 110, 0.2, 0.15],
    bolt:      [0.55, 0.05, 90, 0, 0.05, 0.45, 4, 1, -2, 0, 0, 0, 0, 6],   // shell boom (v0.5 reuses the old bolt sound)
    cling:     [0.25, 0.05, 130, 0, 0.01, 0.08, 3, 1, -3, 0, 0, 0, 0, 2],   // v0.5: an enemy grabs the rear end
    climb:     [0.30, 0.05, 210, 0, 0.02, 0.12, 3, 1, 6, 0, 0, 0, 0, 1],    // v0.5: an enemy climbs onto the deck
    frontHit:  [0.55, 0.05, 55, 0.01, 0.1, 0.5, 4, 1, -2, 0, 0, 0, 0, 6],   // v0.5: an enemy reaches the front end
    lantern:   [0.30, 0, 740, 0, 0.04, 0.2, 0, 1, 0, 0, 370, 0.06],
    build:     [0.40, 0, 220, 0.01, 0.1, 0.3, 3, 1, 0, 0, 110, 0.1],
    charm:     [0.35, 0, 880, 0.02, 0.12, 0.3, 0, 1, 0, 0, 220, 0.08],
    railJoint: [0.10, 0, 90, 0, 0.005, 0.03, 3, 1, 0, 0, 0, 0, 0, 1.2],      // v0.7.5: a wheel crosses a rail seam (tiny tick)
    trainStop: [0.22, 0.05, 70, 0.01, 0.06, 0.3, 4, 1, -2, 0, 0, 0, 0, 3],   // v0.7.5: the train stops at the station (brake thud)
  };
  D.SFX_TAKES = 4;   // ready-made versions of each sound
  D.SFX_VOLUME = 0.35;
  D.SFX_MIN_GAP = 0.035;   // s, the same sound is not played twice within this gap

  D.SOUND = {
    level: 0.27, cap: 0.7,   // gain of a file at the default effects setting (7); never above cap, whatever the setting
    jitter: 0.03,            // ± pitch and size, so that repeats do not sound stamped
    max: 3,
    metal: ['flyer', 'cart', 'bike', 'glider', 'truck', 'patrol', 'lamp', 'shield', 'gate', 'hooktruck', 'storm'],
    names: {
      shoot:      { src: 'E3_pistol', max: 4 },
      shotgun:    { src: 'E3_shotgun', max: 4 },
      rifle:      { src: 'E3_rifle', max: 4 },
      harpoon:    { src: 'E3_harpoon', max: 4 },
      reload:     { src: 'E3_reload' },
      reloadEnd:  { src: 'E3_reloadEnd' },
      sniperShot: { src: 'E3_puncta', max: 4 },
      launch:     { src: 'E4_launch' },
      bomb:       { src: 'E4_bomb' },
      mine:       { src: 'E4_mine' },
      crate:      { src: 'E4_crate' },
      flame:      { src: 'E4_flame' },
      compShot:   { src: 'E4_turret' },
      hordea:     { src: 'E3_hordea', max: 4 },
      ignea:      { src: 'E3_ignea', max: 4 },
      natans:     { src: 'E3_natans', max: 4 },
      aparine:    { src: 'E3_aparine', max: 4 },
      igneaBurn:  { src: 'E3_igneaBurn', max: 2 },
      aparineBlast: { src: 'E3_aparineBlast' },
      turret:     { src: 'E4_turret', max: 4 },
      harpoonLauncher: { src: 'E4_harpoonLauncher' },
      horn:       { src: 'E4_horn', max: 1 },
      lamp:       { src: 'E4_lamp', max: 2 },
      weld:       { src: 'E4_weld', max: 1, vol: 0.7 },
      hit:        { src: 'E5_hitFlesh', metal: 'E5_hitMetal' },
      kill:       { src: 'E5_killFlesh', metal: 'E5_killMetal', vol: 1.35, jitter: 0.01, streak: { gap: 1.2, step: 0.04, max: 6 } },
      killThud:   { src: 'E5_bump', vol: 1.1, rate: 0.72, jitter: 0.05, max: 2 },   // under a kill that throws the body: the low knock, slowed down
      wallHit:    { src: 'E5_wallHit' },
      frontHit:   { src: 'E5_frontHit' },
      cling:      { src: 'E5_cling' },
      climb:      { src: 'E5_climb' },
      bump:       { src: 'E5_bump' },
      bolt:       { src: 'E5_shell' },
      barricadeHit:   { src: 'E4_barricadeHit' },
      barricadeBreak: { src: 'E4_barricadeBreak' },
      bigBlast:   { src: 'E5_bigBlast', max: 2 },
      packHowl:   { src: 'E5_packHowl', max: 1 },
      bear:       { src: 'E5_bear', max: 1 },
      scorpion:   { src: 'E5_scorpion', max: 1 },
      hookTruck:  { src: 'E5_hookTruck', max: 1 },
      gatekeeper: { src: 'E5_gatekeeper', max: 1 },
      wormArrive: { src: 'E5_wormArrive', max: 1 },
      wormAttack: { src: 'E5_wormAttack', max: 1 },
      raiderHorn: { src: 'E5_raiderHorn', max: 1 },
      raiderCannon: { src: 'E5_raiderCannon', max: 2 },
      railJoint:  { src: 'E2_railJoint' },
      trainStop:  { src: 'E2_trainStop' },
      whistle:    { src: 'E2_whistle', max: 1, ui: true },
      door:       { src: 'E2_door', max: 1, ui: true },
      step:       { src: 'E2_step', max: 2, vol: 0.5 },
      buy:        { src: 'E6_buy', ui: true },
      deny:       { src: 'E6_deny', ui: true },
      place:      { src: 'E6_place', ui: true },
      build:      { src: 'E6_build', ui: true },
      lantern:    { src: 'E6_lantern', ui: true },
      charm:      { src: 'E6_charm', ui: true },
      button:     { src: 'E6_button', ui: true, vol: 0.7 },
      open:       { src: 'E6_open', ui: true },
      close:      { src: 'E6_close', ui: true },
      map:        { src: 'E6_map', ui: true },
      stamp:      { src: 'E6_stamp', ui: true },
      talk:       { src: 'E6_talk', ui: true },
      grow:       { src: 'E6_grow', ui: true },
      win:        { src: 'E6_win', max: 1, ui: true },
      lose:       { src: 'E6_lose', max: 1, ui: true },
      song:       { src: 'E6_song', max: 1, ui: true },
      trainRoll:  { src: 'E1_trainRoll', loop: true, vol: 0.5 },
      tunnel:     { src: 'E1_tunnel', loop: true, vol: 0.5 },
      windField:  { src: 'E1_windField', loop: true, vol: 0.45 },
      windSand:   { src: 'E1_windSand', loop: true, vol: 0.45 },
      windCanyon: { src: 'E1_windCanyon', loop: true, vol: 0.45 },
      greenValley: { src: 'E1_greenValley', loop: true, vol: 0.8 },
      vault:      { src: 'E1_vault', loop: true, vol: 0.8 },
      station:    { src: 'E1_station', loop: true, vol: 0.7 },
      flameLoop:  { src: 'E4_flameLoop', loop: true, vol: 0.5 },
      packLoop:   { src: 'E5_packLoop', loop: true, vol: 0.5 },
      wingsLoop:  { src: 'E5_wingsLoop', loop: true, vol: 0.5 },
      bikeLoop:   { src: 'E5_bikeLoop', loop: true, vol: 0.5 },
      robotLoop:  { src: 'E5_robotLoop', loop: true, vol: 0.5 },
    },
    person: { hordea: 'hordea', ignea: 'ignea', natans: 'natans', aparine: 'aparine' },
    guns: ['shoot', 'shotgun', 'rifle', 'harpoon', 'sniperShot', 'compShot'],
    swarm: {
      packLoop:  { types: ['rat', 'grunt', 'runner'], at: 3 },
      wingsLoop: { types: ['locust', 'swift'], at: 3 },
      bikeLoop:  { types: ['bike'], at: 2 },
      robotLoop: { types: ['patrol', 'shield', 'lamp'], at: 2 },
    },
    howl: { types: ['grunt', 'runner'], at: 4, max: 2 },   // a wave with this many beasts is called out; at most `max` times a day
    first: { bear: 'bear', scorpion: 'scorpion', hooktruck: 'hookTruck', gate: 'gatekeeper' },   // once, when it first comes on screen
    boss: { shark: { come: 'wormArrive', hit: 'wormAttack' }, digger: { come: 'wormArrive', hit: 'wormAttack' }, storm: { come: 'raiderHorn', hit: 'raiderCannon' }, raid: { come: 'raiderHorn', hit: 'raiderCannon' } },
    zone: { home: ['trainRoll', 'windField'], sand: ['trainRoll', 'windSand'], storm: ['trainRoll', 'windCanyon'], star: ['tunnel'], warm: ['trainRoll', 'greenValley'] },
    scene: { eve: ['vault'], night: ['station'], final: ['greenValley'], plant: ['greenValley'] },
    windows: ['settings', 'rooms', 'log', 'build', 'fac', 'guest', 'route', 'pause', 'replace', 'start'],   // open / close (route: map)
    press: { enter: 'stamp' },          // a button with a sound of its own instead of the click: the title's train ticket
    swap: { buyStat: { build: 'grow' } },   // while this button acts, this name plays that one
    fade: 0.3,             // loops come and go over this long (s)
    underRadio: 0.5,       // loops while a radio line is on
    flameHold: 0.8,        // a spray that pauses longer than this (battle s) starts anew
    screenW: 1280,
    stepPx: 42,            // one footfall per this much walking
  };

  const THEME = ['F#4:1 A4:1 E5:1.5 D5:.5', 'B4:3 r:1', 'F#4:1 B4:1 D5:1.5 A4:.5', 'B4:1.5 A4:.5 G4:1 r:1',
    'G4:1 B4:1 E5:1.5 D5:.5', 'B4:1 A4:.5 F#4:2.5', 'D4:1 G4:1 B4:1.5 A4:.5', 'A4:2 E4:1 r:1'];
  const THEME_CH = ['D', 'G', 'Bm', 'G', 'Em', 'Bm', 'G', 'Asus'];
  const THEME_END = ['G4:1 B4:1 E5:2', 'D5:1 B4:1 A4:2', 'C#5:1 B4:1 A4:2', 'D4:3 r:1'];
  const END_CH = ['Em', 'G', 'A', 'D'];
  const BRIDGE = ['r:1 D5:1 B4:2', 'r:1 E5:1 C#5:2', 'A4:1 F#4:1 D4:2', 'E4:3 r:1'];
  const BRIDGE_CH = ['G', 'A', 'D', 'Asus'];
  const RUN = ['F#4:.5 B4:.5 r:.5 D5:.5 B4:1 r:1', 'B4:1.5 A4:.5 G4:1 r:1', 'F#4:.5 A4:.5 r:.5 E5:.5 D5:1.5 r:.5', 'C#5:1 B4:.5 A4:1.5 r:1',
    'F#4:.5 B4:.5 r:.5 D5:.5 F#5:1.5 r:.5', 'E5:1 D5:1 B4:1.5 r:.5', 'G4:.5 B4:.5 E5:1 D5:1 B4:1', 'A4:2 E4:1 r:1'];
  const RUN_CH = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A'];
  const WHEELS = [[0, 1], [0.34, 0.65], [2, 0.8], [2.34, 0.55]];

  D.MUSIC = {
    files: {
      resume: 30,
      song: { title: 'title', vault: 'rest', stop: 'rest', spring: 'home', boss: 'big' },
      zone: { home: 'field', sand: 'desert', storm: 'canyon', star: 'tunnel', warm: 'gate' },
      boss: { digger: 'digger', raid: 'raid' },
      list: {
        title: { src: 'assets/music/title_v2.mp3', loopStart: 29.816, loopEnd: 124.416, gain: 0.6 },
        rest: { src: 'assets/music/rest_v2.mp3', loopStart: 23.907, loopEnd: 85.840646, gain: 0.555 },
        field: { src: 'assets/music/field_v2.mp3', loopStart: 10.047, loopEnd: 87.987, gain: 0.6 },
        desert: { src: 'assets/music/desert_v2.mp3', loopStart: 11.167, loopEnd: 105.009, gain: 0.615 },
        canyon: { src: 'assets/music/canyon_v2.mp3', loopStart: 23.797, loopEnd: 118.204, gain: 0.6 },
        tunnel: { src: 'assets/music/tunnel_v2.mp3', loopStart: 25.267, loopEnd: 134.743, gain: 0.585 },
        gate: { src: 'assets/music/gate_v2.mp3', loopStart: 9.497146, loopEnd: 83.062729, gain: 0.6 },
        big: { src: 'assets/music/big_v2.mp3', loopStart: 31.716, loopEnd: 126.231, gain: 0.63, skipIn: true, fadeIn: 0.6 },
        digger: { src: 'assets/music/digger_v2.mp3', loopStart: 33.857, loopEnd: 76.672, gain: 0.95 },
        raid: { src: 'assets/music/raid_v2.mp3', loopStart: 20.797, loopEnd: 70.81, gain: 1.0 },
        home: { src: 'assets/music/home_v1.mp3', once: true, gain: 0.6 },
      },
    },
    volume: 0.40,       // master gain at the default setting (12-26: 0.15 -> 0.25; 12-29: 0.25 -> 0.40: from 9-10 dB to about 5 dB under a busy battle)
    levelNow: 7,
    voices: 24,         // notes that may sound at once
    fade: 1.2,          // s, one song into the next
    debounce: 0.2,      // s a screen must stay before its song starts (skipping scenes does not stack songs)
    lookahead: 0.4,     // s of notes laid down ahead
    screenW: 1280,
    layerAt: [0, 2, 7], // enemies on screen: the tune joins at 2, the crowd layer at 7
    layerDrop: 2,       // a layer leaves only when this many fewer are left
    duck: { talk: 0.55, pause: 0.6, boom: 0.75, boomSec: 0.7, boomQuiet: 4, sounds: ['bomb', 'mine', 'bolt', 'frontHit', 'bump'] },
    moments: { arriveOut: 1.5, bossOut: 1, bossGap: 0.5, loseSec: 2, loseRate: 0.7 },
    reverb: { sec: 2.4, fall: 2.6 },
    chords: {
      D: { bass: 38, tones: [57, 62, 66] }, Dadd9: { bass: 38, tones: [57, 64, 66] }, G: { bass: 43, tones: [55, 59, 62] },
      A: { bass: 45, tones: [57, 61, 64] }, Asus: { bass: 45, tones: [57, 62, 64] }, Bm: { bass: 47, tones: [54, 59, 62] },
      Em: { bass: 40, tones: [55, 59, 64] }, Fsm: { bass: 42, tones: [54, 57, 61] },
    },
    inst: {
      keys:   { wave: [['sine', 1, 1], ['triangle', 2, 0.22], ['sine', 3, 0.06]], a: 0.012, d: 0.9, s: 0.28, r: 0.5, cut: 3200, gain: 0.17 },
      pad:    { wave: [['sawtooth', 1, 0.5, -7], ['sawtooth', 1, 0.5, 8], ['sine', 0.5, 0.35]], a: 0.7, d: 1.5, s: 0.8, r: 1.1, cut: 750, gain: 0.045 },
      pluck:  { wave: [['triangle', 1, 1], ['square', 2, 0.07]], a: 0.005, d: 0.35, s: 0.08, r: 0.25, cut: 2600, gain: 0.17 },
      bass:   { wave: [['sine', 1, 1], ['triangle', 2, 0.18]], a: 0.015, d: 0.6, s: 0.45, r: 0.18, cut: 600, gain: 0.2 },
      reed:   { wave: [['square', 1, 0.5], ['sawtooth', 1, 0.25, 6]], a: 0.05, d: 0.5, s: 0.6, r: 0.25, cut: 1500, vib: [5, 9], gain: 0.1 },
      flute:  { wave: [['sine', 1, 1], ['triangle', 1, 0.2], ['sine', 2, 0.1]], a: 0.07, d: 0.6, s: 0.75, r: 0.3, cut: 3500, vib: [4.5, 11], gain: 0.13 },
      bell:   { wave: [['sine', 1, 1]], fm: [3.5, 1.4, 0.12], a: 0.004, d: 1.4, s: 0.05, r: 0.9, cut: 6000, gain: 0.12 },
      kick:   { kind: 'kick', f0: 120, f1: 45, len: 0.22, gain: 0.3 },
      tom:    { kind: 'kick', f0: 170, f1: 70, len: 0.28, gain: 0.2 },
      brush:  { kind: 'noise', filter: 'bandpass', freq: 2200, q: 0.8, a: 0.008, d: 0.12, r: 0.08, gain: 0.07 },
      shaker: { kind: 'noise', filter: 'highpass', freq: 6000, q: 0.7, a: 0.01, d: 0.05, r: 0.04, gain: 0.035 },
      rail:   { kind: 'noise', filter: 'bandpass', freq: 900, q: 3, a: 0.003, d: 0.05, r: 0.05, gain: 0.16 },
      wind:   { kind: 'noise', filter: 'bandpass', freq: 520, q: 2.5, a: 0.9, d: 1, s: 0.8, r: 0.9, long: true, gain: 0.03 },
    },
    zones: {
      home: { lead: 'pluck' },
      sand: { lead: 'reed', grace: true, extra: [{ p: 'drum', inst: 'shaker', at: [[0.75, 1], [1.5, 0.6], [2.75, 1], [3.5, 0.6]] }] },
      storm: { lead: 'bell', gain: 0.9, extra: [{ p: 'pad', inst: 'wind', oct: 0, vel: 0.4 }] },
      star: { lead: 'keys', oct: -12, rev: 0.75, gain: 0.72, extra: [{ p: 'drip', inst: 'bell', vel: 0.45 }] },
      warm: { lead: 'flute', arpOct: 12, rev: 0.35, gain: 0.78 },
    },
    songs: {
      title: { bpm: 72, gain: 1.14, rev: 0.32, breathe: true, chords: THEME_CH.concat(THEME_CH.slice(0, 4), END_CH), mel: THEME.concat(THEME.slice(0, 4), THEME_END), parts: [
        { p: 'mel', inst: 'keys', alt: 'flute', grace: true },
        { p: 'pad', inst: 'pad' },
        { p: 'bass', inst: 'bass', pat: [[0, 3.4, 0]], vel: 0.6 },
        { p: 'arp', inst: 'pluck', at: [1, 2.5, 3], idx: [0, 2, 1], vel: 0.4 },
        { p: 'drum', inst: 'rail', at: [[0, 0.3], [0.34, 0.2]] },
      ] },
      vault: { bpm: 60, gain: 1.16, rev: 0.8, chords: THEME_CH.concat(END_CH), mel: THEME.concat(THEME_END), parts: [
        { p: 'mel', inst: 'keys', alt: 'flute', oct: -12, vel: 0.85 },
        { p: 'pad', inst: 'pad', oct: -12 },
        { p: 'bass', inst: 'bass', pat: [[0, 3.6, 0]], vel: 0.6 },
        { p: 'drip', inst: 'bell', vel: 0.35 },
      ] },
      battle: { bpm: 95, gain: 0.94, rev: 0.18, zoned: true, chords: RUN_CH.concat(BRIDGE_CH.map((c, i) => ['D', 'Fsm', 'G', 'A'][i]), RUN_CH),
        mel: RUN.concat(['r:1 A4:.5 D5:.5 F#5:2', 'E5:1 C#5:1 A4:2', 'r:1 B4:.5 D5:.5 G5:2', 'E5:2 C#5:1 r:1'], RUN.slice(0, 6), ['G4:.5 B4:.5 E5:1.5 D5:1.5', 'C#5:1 B4:1 A4:2']), parts: [
          { p: 'drum', inst: 'rail', at: WHEELS },
          { p: 'drum', inst: 'kick', at: [[0, 1], [2, 0.75]], fill: [[3.5, 0.6]] },
          { p: 'drum', inst: 'brush', at: [[1, 0.7], [3, 0.8]], fill: [[3.75, 0.6]] },
          { p: 'bass', inst: 'bass', pat: [[0, 0.9, 0], [1.5, 0.4, 0], [2, 0.9, 1], [3.5, 0.4, 0]] },
          { p: 'pad', inst: 'pad', vel: 0.6 },
          { p: 'mel', inst: 'pluck', layer: 1, grace: true },
          { p: 'drum', inst: 'shaker', layer: 2, at: [[0, 0.5], [0.5, 1], [1, 0.5], [1.5, 1], [2, 0.5], [2.5, 1], [3, 0.5], [3.5, 1]] },
          { p: 'arp', inst: 'keys', layer: 2, at: [0.5, 1, 1.5, 2.5, 3, 3.5], idx: [0, 1, 2, 3, 2, 1], vel: 0.45 },
          { p: 'drum', inst: 'kick', layer: 2, at: [[2.5, 0.55]] },
        ] },
      boss: { bpm: 104, gain: 0.88, rev: 0.25,
        chords: ['Bm', 'Bm', 'G', 'A', 'Bm', 'Bm', 'Em', 'Fsm', 'G', 'G', 'A', 'A', 'Bm', 'Bm', 'G', 'A', 'Em', 'Em', 'Fsm', 'Fsm'],
        mel: ['r:4', 'r:4', 'D4:2 B3:2', 'C#4:3 r:1', 'F#4:1 B3:1 D4:2', 'r:4', 'E4:1 G4:1 B4:2', 'A4:2 F#4:2',
          'D4:.5 G4:.5 B4:3', 'r:4', 'E4:.5 A4:.5 C#5:3', 'B4:2 A4:2', 'F#4:1 B4:1 D5:2', 'B4:4', 'D5:2 B4:2', 'C#5:2 E4:2',
          'G4:2 B4:2', 'E4:4', 'C#4:2 F#4:2', 'A4:3 r:1'],
        parts: [
          { p: 'drum', inst: 'kick', at: [[0, 1], [0.75, 0.55], [2, 0.9], [2.5, 0.55]] },
          { p: 'drum', inst: 'tom', at: [[3, 0.6], [3.5, 0.8]], fill: [[3.25, 0.6], [3.75, 0.9]] },
          { p: 'drum', inst: 'rail', at: WHEELS },
          { p: 'bass', inst: 'bass', pat: [[0, 0.45, 0], [0.75, 0.2, 0], [1, 0.45, 0], [2, 0.45, 0], [2.5, 0.45, 1], [3, 0.6, 0]] },
          { p: 'pad', inst: 'pad', oct: -12 },
          { p: 'mel', inst: 'reed', alt: 'pluck' },
        ] },
      bossEnd: { bpm: 100, gain: 1.12, rev: 0.45, once: true, beats: 4, chords: ['D'], mel: ['B4:.5 D5:.5 E5:.5 D5:2.5'], parts: [
        { p: 'mel', inst: 'bell' }, { p: 'pad', inst: 'pad' }, { p: 'bass', inst: 'bass', pat: [[1.5, 2.5, 0]] }, { p: 'drum', inst: 'tom', at: [[0, 0.8]] },
      ] },
      stop: { bpm: 66, gain: 1.44, rev: 0.4, chords: ['D', 'G', 'Em', 'A', 'Bm', 'G', 'Em', 'Asus', 'D', 'Fsm', 'G', 'D', 'Em', 'Bm', 'G', 'Asus'],
        mel: ['r:4', 'r:2 D4:1 G4:1', 'B4:3 r:1', 'r:2 C#5:1 A4:1', 'F#4:3 r:1', 'r:4', 'r:1 G4:1 E4:2', 'A4:3 r:1',
          'F#4:1 A4:1 E5:2', 'C#5:3 r:1', 'r:2 B4:1 A4:1', 'F#4:3 r:1', 'r:4', 'D5:2 B4:2', 'G4:3 r:1', 'E4:2 r:2'],
        parts: [
          { p: 'arp', inst: 'keys', at: [0, 0.5, 1, 1.5, 2.5, 3], idx: [0, 1, 2, 3, 2, 1], len: 0.9, vel: 0.4 },
          { p: 'pad', inst: 'pad' },
          { p: 'bass', inst: 'bass', pat: [[0, 3.2, 0]], vel: 0.55 },
          { p: 'mel', inst: 'pluck', alt: 'flute' },
        ] },
      spring: { bpm: 92, gain: 0.96, rev: 0.3, chords: THEME_CH.concat(BRIDGE_CH, THEME_CH.slice(0, 4), END_CH), mel: THEME.concat(BRIDGE, THEME.slice(0, 4), THEME_END), parts: [
        { p: 'mel', inst: 'keys', alt: 'flute', grace: true },
        { p: 'mel', inst: 'bell', oct: 12, vel: 0.35 },
        { p: 'arp', inst: 'pluck', at: [0.5, 1, 1.5, 2.5, 3, 3.5], idx: [0, 1, 2, 3, 2, 1], vel: 0.35 },
        { p: 'pad', inst: 'pad' },
        { p: 'bass', inst: 'bass', pat: [[0, 1.8, 0], [2, 1.6, 1]], vel: 0.8 },
        { p: 'drum', inst: 'kick', at: [[0, 0.6], [2, 0.4]] },
        { p: 'drum', inst: 'shaker', at: [[0.5, 0.7], [1.5, 0.7], [2.5, 0.7], [3.5, 0.7]] },
      ] },
      win: { bpm: 100, gain: 1, rev: 0.4, once: true, beats: 6, chords: ['D', 'D'], mel: ['F#4:1 A4:1 E5:1.5 D5:.5', 'D5:2 r:2'], parts: [
        { p: 'mel', inst: 'keys' }, { p: 'pad', inst: 'pad' }, { p: 'bass', inst: 'bass', pat: [[0, 3.5, 0]] },
      ] },
      loss: { bpm: 96, gain: 1.12, rev: 0.5, once: true, beats: 6, chords: ['Bm', 'D'], mel: ['F#4:2 E4:2', 'D4:2 r:2'], parts: [
        { p: 'mel', inst: 'keys', vel: 0.8 }, { p: 'pad', inst: 'pad', oct: -12 }, { p: 'bass', inst: 'bass', pat: [[0, 3.8, 0]], vel: 0.7 },
      ] },
    },
  };

  D.TEXT = {
    'title.name': '다음 역은, 봄',
    'title.plate': '씨앗 열차',
    'title.en': 'Next Stop: Spring',
    'title.sub': '꼬리칸을 지켜, 푸른골까지',
    'title.new': '새로 떠나기',
    'title.continue': '이어 하기',
    'title.controls': 'A/D 걷기 · 마우스 조준 · 누르고 있으면 연사 · R 장전 · 장비는 자동 사용 · Esc 멈춤',   // the line wraps on the title: a key stays with its word
    'title.saved': '저장된 운행',
    'title.start': '일차 시작',
    'title.wipe': '진행 초기화',
    'title.wipeConfirm1': '기차표, 시설, 기록이 모두 지워집니다.\n처음부터 다시 시작할까요?',
    'title.wipeConfirm2': '정말 초기화할까요? 되돌릴 수 없습니다.',
    'title.wipeDone': '진행 상황을 초기화했다',
    'title.village': '금고역',
    'title.toEve': '금고역으로',

    'hud.day': '일차',
    'route.day': '일', 'route.done': '지남', 'route.goDays': '출발 · {n}일',   // the map's date bar
    'hud.ofDays': '일',
    'hud.left': '남은 적',
    'hud.money': '고철',
    'hud.wall': '꼬리칸',
    'hud.reloading': '장전 중',
    'hud.reloadNote': '장전', 'hud.ammoLeft': '탄 {n}',
    'hud.stun': '휘청!',
    'hud.drag': '속도 −{n}%',
    'hud.dayStart': '일차 — 도착하면 하루 끝',
    'hud.win': '막아냈다!',
    'hud.ammo': '탄',
    'hud.charms': '전리품',
    'hud.elite': '정예',
    'hud.eliteIn': '정예가 온다',
    'hud.eliteDay': '정예가 온다',
    'hud.bossDay': '보스가 온다',
    'hit.block': '막힘',
    'hit.hide': '숨음',
    'hint.door': '문 안쪽!',
    'hint.legs': '다리를 쏴!',
    'hint.barrel': '통을 쏴!',
    'hint.burrow': '흙을 쏴!',
    'hud.bossDown': '격파',
    'raid.turret': '앞 포탑',
    'raid.missile': '미사일',
    'raid.gun': '큰 포',
    'raid.furnace': '화로',
    'raid.hint': '무기를 하나씩 부수세요.',
    'raid.hintOpen': '열린 화로를 쏘세요.',
    'hud.wind': '옆바람',

    'run.migration': '번째 운행',
    'run.seg': '구간',
    'run.dayOf': '일차',

    'pause.title': '멈춤',
    'pause.resume': '계속 (Esc)',
    'pause.settings': '설정',
    'pause.controls': 'A/D 걷기 · 마우스 조준 · 누르고 있으면 연사 · R 장전 · 장비는 자동 사용 · Esc 멈춤',
    'pause.controlsTouch': '왼쪽 조이패드 걷기 · 화면 눌러 조준·사격 · 누르고 있으면 연사 · 장전 단추 · 장비는 자동 사용',
    'pause.streetControls':'A/D 걷기 · E 들어가기·말 걸기 · 마우스 눌러서 가기 · Esc 멈춤',
    'pause.streetControlsTouch': '누른 곳으로 걷기 · 칸이나 사람을 누르면 들어가기·말 걸기',

    'set.title': '설정',
    'set.volume': '효과음',
    'set.music': '배경음악',
    'set.volumeOff': '꺼짐',
    'set.shake': '화면 흔들림',
    'set.shake.normal': '보통',
    'set.shake.low': '약하게',
    'set.shake.off': '끔',
    'set.fullscreen': '전체 화면',
    'set.on': '켬',
    'set.no': '끔',
    'set.guide': '튜토리얼',
    'set.guideAgain': '다시 보기',
    'set.guideOn': '다음에 출발하면 다시 나온다',
    'set.close': '닫기 (Esc)',

    'guide.aim': '마우스로 겨누고, 누르고 있으면 계속 쏩니다.',
    'guide.walk': 'A · D 로 걸으세요.',
    'guide.reload': 'R 로 장전하세요. 다 쓰면 저절로 됩니다.',
    'guide.aimTouch': '화면을 눌러 겨누세요. 누르고 있으면 계속 쏩니다.',
    'guide.walkTouch': '왼쪽 조이패드를 밀어서 걸으세요.',
    'guide.reloadTouch': '장전 단추를 누르세요. 다 쓰면 저절로 됩니다.',
    'pad.move': '이동', 'pad.fire': '사격', 'pad.load': '장전', 'pad.pause': '멈춤',
    'guide.gear': '장비는 저절로 움직입니다. 아래 칸이 차면 다시 나갑니다.',
    'guide.climb': '올라탄 적부터 쏘세요! 꼬리칸이 부서지면 끝납니다.',
    'guide.settle': '고철로 상점에서 카드를 사세요. 적을 잡을수록 더 받습니다.',
    'guide.shop': '보유 고철만큼 살 수 있습니다.',
    'guide.shopPals': '보유 고철만큼 살 수 있습니다. 동료와 짝이 맞는 장비가 더 잘 나옵니다.',
    'guide.eve': '져도 기차표는 남습니다. 기차표로 더 강해지세요.',

    'start.heroLockedHint': '{name} — 금고역 식당칸에서 기차표 {n}장으로 영입할 수 있다',
    'shop.repairFull': '수리할 곳이 없다',
    'lose.next': '다음에 써 볼 카드: {name} — {why}',
    'lose.why.rat': '몰려오는 떼를 한꺼번에 잡는다',
    'lose.why.grunt': '몰려오는 떼를 한꺼번에 잡는다',
    'lose.why.runner': '달려드는 적이 꼬리칸에 닿기 전에 잡는다',
    'lose.why.flyer': '하늘에 뜬 적을 알아서 겨눈다',
    'lose.why.beetle': '단단한 적이 붙기 전에 막는다',
    'lose.why.swift': '빠르게 나는 떼를 놓치지 않는다',
    'lose.why.ant': '몰려오는 떼를 한꺼번에 잡는다',
    'lose.why.locust': '달려드는 적이 꼬리칸에 닿기 전에 잡는다',
    'lose.why.digworm': '땅에서 나오는 적을 바로 잡는다',
    'lose.why.scorpion': '단단한 적이 붙기 전에 막는다',
    'lose.why.cart': '폭탄차를 멀리서 터뜨린다',
    'lose.why.bike': '빠르게 붙었다 빠지는 적을 잡는다',
    'lose.why.glider': '하늘에 뜬 적을 알아서 겨눈다',
    'lose.why.truck': '트럭이 밀고 들어오기 전에 막는다',
    'lose.why.hooktruck': '갈고리를 걸기 전에 막는다',
    'lose.why.patrol': '몰려오는 로봇을 한꺼번에 잡는다',
    'lose.why.lamp': '들이받으러 오는 적을 먼저 막는다',
    'lose.why.shield': '방패를 앞세운 적을 폭발로 잡는다',
    'lose.why.gate': '단단한 적을 큰 폭발로 잡는다',
    'lose.why.bear': '큰 곰이 붙기 전에 피해를 쌓는다',

    'lose.title': '꼬리칸이 부서졌다',
    'lose.text': '봄이 연착되고 있습니다. 구조 기관차가 금고역까지 데려왔습니다.',
    'lose.cause': '가장 큰 피해',
    'lose.toFinal': '운행 결과',

    'settle.title': '일차 결과',
    'settle.kills': '처치 보상',
    'settle.swarmKills': '떼를 잡은 보상',
    'settle.fellAway': '떨어뜨린 적',
    'settle.eliteKills': '정예 처치 보상',
    'settle.bossKill': '보스 처치 보상',
    'settle.win': '도착 보상',
    'settle.killShare': '처치 보상',
    'shop.lack': '{n} 모자람',
    'stat.dmg': '피해', 'stat.rate': '연사', 'stat.reload': '장전 시간', 'stat.mag': '탄창', 'stat.wall': '꼬리칸 최대 내구도',
    'stat.dmg.bonus': '총알이 적 하나를 더 뚫는다',
    'stat.rate.bonus': '적을 잡으면 0.6초 동안 더 빨리 쏜다',
    'stat.reload.bonus': '장전하는 동안 장비 대기 시간이 빨리 줄어든다',
    'stat.mag.bonus': '탄창을 비우면 장비 하나가 바로 한 번 더 나간다 (3초에 한 번)',
    'stat.wall.bonus': '하루 1번, 부서질 공격을 받아도 내구도 1로 버티고 1.5초 동안 무적',
    'stat.bonus': '5단계 추가 효과',
    'stat.bonusOn': '5단계 추가 효과 켜짐',
    'stat.max': '다 올렸다',
    'stat.up': '올리기',
    'stat.sub': '고른 주인공의 총과 꼬리칸만 강해진다. 한 번 올리면 되돌릴 수 없다',
    'stat.vaultOnly': '능력치는 금고역에서 올린다',
    'cheat.stats': '능력치 (누르면 +1)',
    'cheat.statShort.dmg': '피해',
    'cheat.statShort.rate': '연사',
    'cheat.statShort.reload': '장전',
    'cheat.statShort.mag': '탄창',
    'cheat.statShort.wall': '꼬리칸',
    'cheat.statAll': '모두',
    'cheat.unlock': '사람 모두 열기',
    'cheat.pic.hero': '주인공 그림 바꿔 보기',
    'cheat.pic.comp': '동료 그림 바꿔 보기',
    'cheat.pic.own': '원래대로',
    'save.oldRun': '예전에 하던 운행은 끝내고 기차표 {n}장을 받았다',
    'save.refund': '사격장에 쓴 기차표 {n}장을 돌려받았다',
    'hud.waveWarn': '떼가 몰려온다!',
    'hud.arrive': '도착!',
    'hud.nextStop': '다음 역',
    'hud.trip': '운행',
    'hud.tripFrom': '출발',
    'hud.signalPost': '까지 {n}일',
    'hud.finalStop': '푸른골',
    'battle.waveWarn': '몰려온다!',
    'battle.charged': '충전', 'battle.chargedTip': '충전: 내 스킬이 다시 차는 시간 -{p}%',
    'battle.skillReady': '준비', 'battle.sec': '{n}',
    'settle.eliteDay': '정예가 온 날 보상',
    'settle.bossDay': '보스를 물리친 보상',
    'settle.pearlKill': '고철 자루 (적 8마리 처치마다 +1, 하루 최대 4)',
    'settle.zone': '구간 보너스',
    'settle.noDamage': '꼬리칸 무피해 보너스',
    'settle.repair': '꼬리칸 수리비',
    'settle.patchKit': '수리 공구',
    'settle.repairNote': '피해',
    'settle.repairDone': '수리',
    'settle.repairShort': '고철이 모자라 일부만 수리',
    'settle.total': '보유 고철',
    'settle.next': '다음 날 나올 적',
    'settle.few': '조금',
    'settle.many': '많이',
    'settle.horde': '떼로',
    'settle.count': '마리',
    'settle.others': '그 밖에',
    'settle.kinds': '종',
    'settle.toShop': '상점으로',
    'settle.toCharm': '전리품 고르기',
    'settle.toFinal': '운행 결과',
    'settle.wall': '꼬리칸 내구도',

    'shop.title': '상점',
    'shop.rule': '같은 카드는 한 번',
    'shop.reroll': '다시 뽑기',
    'shop.skip': '안 사고 넘기기',
    'shop.next': '다음 날로',
    'shop.bought': '이미 산 카드다',
    'shop.noMoney': '고철이 모자란다',
    'shop.odds': '카드가 나올 확률',
    'shop.owned': '지금 가진 것',
    'shop.comps': '동료',
    'shop.myGun': '내 총',
        'shop.none': '없음',
    'shop.level': 'Lv',
    'shop.levelUp': '단계 +1',
    'shop.hire': '함께 가기',
    'shop.maxed': '최고 단계',
    'shop.empty': '살 수 있는 카드가 없다',
    'shop.night': '일차 정차',
    'shop.buy': '사기',
    'shop.replaceHint': '자리가 차서 한 명과 바꾼다',
    'shop.soldOut': '샀음',
    'supply.title': '다음 전투 보급',
    'supply.next': '다음 전투',
    'supply.ammo': '피해 +25%',
    'supply.ammo.desc': '다음 전투 한 번, 모든 공격의 피해 +25%. 살 때마다 값이 오른다',
    'supply.plate': '철판 한 겹',
    'supply.plate.desc': '다음 전투 한 번, 꼬리칸 뒤에 철판을 한 겹 더 댄다. 살 때마다 값이 오른다',
    'supply.on': '실음',


    'replace.title': '동료 자리가 다 찼다. 누구와 바꿀까요?',
    'replace.cancel': '사지 않기',

    'charm.title': '전리품 하나를 고르세요',
    'charm.sub': '고른 전리품은 이번 운행 동안 유지된다',
    'charm.none': '더 고를 전리품이 없다',
    'charm.gun.title': '총 하나를 고르세요',
    'charm.gun.sub': '고른 총은 이번 운행 끝까지 쓴다',
    'charm.up.title': '총 강화 하나를 고르세요',
    'charm.up.sub': '고른 강화는 이번 운행 동안 유지된다',
    'charm.gun.ups': '{day}일 강화',
    'charm.toNight': '역 정차로',

    'night.title': '역 정차',
    'night.lanterns': '행동력',
    'night.depart': '출발',
    'night.departHint': '행동력을 다 썼다. 출발할 수 있다',
    'night.press': 'E 로 들어가기',
    'key.a': 'A',
    'key.d': 'D',
    'key.e': 'E',
    'night.used': '이번 정차에 이미 했다',
    'night.free': '행동력 없이',
    'night.have': '가진 것',
    'night.villagers': '역에서 태운 사람',
    'night.folkPay': '도착할 때마다 고철 +{n}',
    'night.guestHere': '승강장에 역 사람이 서 있다',
    'night.swap.give': '내놓을 패시브를 고른다',
    'night.swap.take': '새로 받을 하나를 고른다',
    'night.workshop.swap': '패시브 바꾸기',
    'reason.noPassive': '가진 패시브가 없다',
    'night.farm.harvest.scrap': '고물 분해',

    'guest.accept': '받아들인다',
    'guest.decline': '그냥 보내기',
    'guest.raft.accept': '고철 20 내고 태우기.\n도착할 때마다 고철 +2 (도착 10번이면 본전)',
    'guest.whaleTown.accept': '장비 하나를 전리품과 바꾸기',
    'guest.kite.accept': '연 찾아 주기 (행동력 1)',
    'guest.merchant.accept': '거래하기 (고철 +40, 꼬리칸 최대 내구도 -60)',
    'guest.gone': '역 사람이 떠났다',

    'reason.noNight': '역에 정차했을 때만 할 수 있다',
    'reason.noLanterns': '행동력이 없다',
    'reason.used': '이번 정차에 이미 했다',
    'reason.notBuilt': '아직 짓지 않은 칸이다',
    'reason.unknown': '지금은 할 수 없습니다',
    'reason.badArg': '다시 골라 주세요',
    'reason.noComp': '단계를 올릴 동료가 없다',
    'reason.noMoney': '고철이 모자란다',
    'reason.noCard': '바꿀 장비가 없다',
    'reason.needReplace': '칸이 다 찼다. 바꿀 장비를 고르세요',
    'reason.noSlot': '그 칸에는 장비가 없다',
    'reason.bought': '이미 산 카드다',
    'reason.supplyOn': '이미 사 두었다',
    'reason.ineligible': '지금은 살 수 없는 카드입니다',
    'reason.repairUsed': '꼬리칸 수리는 하루 한 번이다',
    'reason.repairFull': '꼬리칸이 가득 차 있다',
    'reason.fullHp': '멀쩡함',
    'reason.wallFloor': '뗄 철판이 없다',
    'reason.badLoadout': '이 조합으로는 떠날 수 없습니다',
    'reason.noCharm': '받을 전리품이 없다',
    'reason.done': '이미 끝난 일이다',
    'reason.noShells': '기차표가 모자란다',
    'reason.maxed': '이미 모두 완료했다',
    'reason.owned': '이미 가진 전리품이다',
    'reason.notOffered': '지금은 고를 수 없는 전리품이다',

    'final.titleLose': '금고역으로 돌아왔다',
    'final.titleArrive': '다음 역은, 봄',
    'final.loseText': '봄이 연착되고 있습니다. 구조 기관차가 금고역까지 데려왔습니다.',
    'final.arriveText': '이번 역은 푸른골입니다. 씨앗 상자를 모두 내려 주세요.',
    'final.days': '버틴 날',
    'final.elites': '정예 처치',
    'final.midBoss': '굴착 기계',
    'final.arrival': '도착',
    'final.boxes': '난이도 보너스',
    'final.pearls': '남은 고철 보너스',
    'final.kills': '처치 수',
    'final.total': '획득 기차표',
    'final.shells': '기차표',
    'final.have': '보유 기차표', 'final.have.short': '보유',
    'final.time': '걸린 시간 {n}분',
    'final.toEve': '금고역으로',

    'eve.title': '금고역',
    'eve.home': '처음 화면', 'eve.afterFirst': '첫 출발 뒤', 'eve.canUp': '강화', 'eve.trip': '{n}번째 · {days}일 여정 · 역 {k}곳',
    'eve.sub': '기차표로 칸을 짓고 능력치를 올린다 · 총은 사격장, 꼬리칸은 왼쪽 정비칸',
    'eve.shells': '기차표',
    'eve.canBuild': '지을 수 있음',
    'eve.build': '짓기',
    'eve.cost': '기차표',
    'eve.level': '단계',
    'eve.heroUnlock': '동료 영입 (영입하면 주인공이나 동료로 데려갈 수 있다)',
    'eve.heroDone': '영입 완료',
    'eve.heroOpen': '기차표 {n}장으로 영입',
    'eve.heroShort': '기차표 {n}장 모자람',
    'eve.heroOpened': '{name} 영입! 이제 함께 갈 수 있다',
    'eve.maxed': '모두 완료',
    'eve.built': '완료',
    'eve.depart': '출발',
    'eve.noComp': '혼자 출발',
    'eve.iGo': '주인공', 'eve.compGo': '데려가기', 'eve.compOn': '동행 중', 'eve.compWith': '{name} 동행', 'eve.oneComp': '한 명까지 데려갈 수 있다', 'eve.hireAt': '식당칸에서 영입',
    'eve.runs': '지금까지 운행',
    'eve.best': '가장 멀리 간 날',
    'eve.arrivals': '도착한 횟수',

    'zone.weather.none': '맑음',
    'zone.weather.sand': '모래 회오리',
    'zone.weather.wind': '옆바람',
    'zone.weather.dark': '어둠',

    'tune.title': '숫자 조절판 ( ` 로 닫기)',
    'tune.heroSpeed': '이동 속도',
    'tune.fireIntervalMul': '연사 간격 ×',
    'tune.bulletDmgMul': '탄 피해 ×',
    'tune.enemySpeedMul': '적 속도 ×',
    'tune.enemyHpMul': '적 체력 ×',
    'tune.wallBaseHp': '꼬리칸 기본 내구도',
    'tune.spawnGapMul': '출현 간격 ×',
    'tune.heroMinX': '걷는 범위 왼쪽 끝',
    'tune.heroMaxX': '걷는 범위 오른쪽 끝',
    'tune.climbOff': '적이 오르지 않게 (1 = 켬)',
    'tune.climbDelay': '오르기 전 매달리는 시간 (0 = 기본)',
    'tune.deckCap': '지붕 위 적 최대 수',
    'tune.tripMul': '운행 시간 ×',
    'tune.swarmMul': '떼 수 ×',
    'tune.aliveCap': '화면 상한 (살아 있는 적 수)',
    'tune.floorMul': '화면 바닥 수 ×',
    'tune.killAll': '적 전멸 (시험용)',
    'tune.money': '고철 +50 (시험용)',
    'tune.breakWall': '꼬리칸 0 (시험용)',
    'tune.skipDay': '이 날 건너뛰기 (이긴 것으로)',
    'tune.jumpKey': '다음 정예·보스 날로 건너뛰기',
    'tune.shells': '기차표 +100 (시험용)',
    'tune.retryDay': '그날 다시 (시험용)',
    'tune.reset': '기본값으로',

    'title.look': '금고역 둘러보기',
    'title.wipeCancel': '그만두기',
    'title.back': '처음 화면으로',
    'title.newNote': '새로 떠나면 하던 운행은 끝나고, 진행한 만큼 기차표를 받는다',
    'title.enter': '게임 시작',
    'title.to': '푸른골',   // 12-26: the far end of the line (title ticket, lost and planting screens)
    'lose.far': '푸른골 · {n}일',
    'eve.continue': '이어 하기',
    'eve.continueAt': '{d}일차 · {z}',
    'eve.growth': '성장',
    'eve.allies': '동료',
    'eve.rooms': '시설',
    'eve.roomsDesc': '한번 지은 칸은 다음 운행에도 그대로 있다',
    'eve.roomOpen': '보기',
    'eve.tile.training': '성장', 'eve.tile.fire': '동료', 'eve.tile.workshop': '무기', 'eve.tile.yard': '충전','eve.tile.farm': '고물', 'eve.tile.sail': '꼬리칸',
    'eve.log': '기록', 'eve.logTitle': '운행 기록',
    'eve.roomWall': '꼬리칸 최대 내구도',
    'eve.newAsk': '지금 운행을 취소할까요?',
    'eve.newAskNote': '새로 시작합니다. 기차표는 지금까지 진행한 만큼 받습니다.',
    'eve.newYes': '취소하고 새로 시작',
    'eve.newNo': '돌아가기',
    'eve.locked': '첫 운행에서 돌아오면 성장·동료·시설이 열린다',
    'eve.opened': '성장·동료·시설이 열렸습니다. 받은 기차표를 써 보세요.',
    'start.title': '떠나기 전에 고르세요',
    'start.go': '떠난다',
    'ui.close': '닫기',
    'ui.back': '돌아가기',
    'phase.day': '아침',
    'phase.shop': '상점',
    'phase.charm': '전리품 고르기',
    'phase.night': '역 정차',
    'night.cost': '정차 1칸',
    'night.fire.pick': '누구와 이야기할까요?',
    'night.dock': '승강장',
    'eve.press': 'E 로 보기',
    'eve.base': '처음부터 있는 칸이다',
    'street.controls': 'A/D 걷기 · E 또는 클릭 들어가기 · Esc 닫기·멈춤',
    'street.hub': 'A/D 걷기 · E 또는 클릭 들어가기',
    'street.walk': 'A/D 걷기',
    'charm.pick': '이걸로 고르기',
    'hud.sec': '초',
    'hud.windDown': '조준이 아래로 밀린다',
    'hud.windUp': '조준이 위로 밀린다',
    'hud.sharkWarn': '돌진!',
    'hud.village': '열차 칸',
    'equip.title': '장비 칸',
    'equip.slot': '칸',
    'equip.slots': '장비 칸',
    'equip.empty': '빈 칸',
    'equip.lv': 'Lv',
    'equip.attack': '공격',
    'equip.support': '보조',
    'equip.companion': '동료',
    'equip.interval': '대기 시간',
    'equip.every': '마다',
    'equip.sec': '초',
    'equip.passive': '항상',
    'equip.slotAdded': '장비 칸이 하나 늘었다',
    'equip.newSeat': '새 칸',
    'equip.slotNow': '지금 칸 수',
    'equip.maxLv': '최고 단계 (더 나오지 않는다)',
    'equip.levelUp': '한 단계 올림 (칸은 그대로)',
    'equip.newSlot': '빈 칸에 장착',
    'equip.replace': '칸 하나와 바꾼다',
    'equip.refund': '돌려받음',
    'equip.replaceTitle': '칸이 다 찼다. 어느 장비와 바꿀까요?',
    'equip.replaceCancel': '사지 않기',
    'equip.replaceInfo': '빠지는 장비 값의 절반을 돌려받는다',
    'equip.paid': '낸 값',
    'shop.repair': '꼬리칸 수리',
    'shop.repairDesc': '꼬리칸 최대 내구도의 25% 수리 (하루 한 번)',
    'shop.repairDone': '오늘 이미 수리했다',
    'shop.repairCost': '고철',
    'loadout.title': '이번 운행을 맡을 사람을 고르세요',
    'loadout.sub': '총과 장비 하나를 들고 떠난다. 장비는 1단계로 시작한다',
    'loadout.gun': '총',
    'loadout.card': '시작 장비',
    'pair.line': '{who}와 짝: {what}',
    'equip.have': '장착 중',
    'equip.next': '단계 올라감',
    'equip.noSlot': '빈 칸 없음',
    'equip.kitTag': '묶음',
    'equip.cooldown': '다음 사용까지',
    'equip.keep': '그대로',
    'shop.tailTitle': '꼬리칸 수리',
    'shop.tags': '묶음 효과',
    'guest.pickCard': '전리품과 바꿀 장비를 고르세요 (고철은 돌려받지 못한다)',
    'guest.noCard': '바꿀 장비가 없다',
    'loadout.compPick': '식당칸 동료',
    'loadout.go': '이 사람으로 출발',
    'loadout.startMoney': '고물칸 덕에 시작 고철',
    'tune.equipAdd': '장비 넣기 (아래 카드·단계)',
    'tune.card': '넣을 카드',
    'tune.cardLv': '넣을 단계',
    'tune.slotPlus': '장비 칸 +1',
    'tune.slotMinus': '장비 칸 -1',
    'tune.loadoutPick': '주인공',
    'tune.loadoutSet': '주인공 바꾸기 (총 + 시작 장비)',
    'tune.tagPick': '묶음',
    'tune.tagBundle': '묶음 4장 켜기 (칸을 채운다)',
    'tune.openPrep': '출발 준비 열기',
    'hud.treeRoad': '꽃길',
    'cheat.hint': 'F2 치트',
    'cheat.mark': '치트',
    'cheat.title': '치트 창 (F2 로 닫기)',
    'cheat.day': '날짜 바로 가기',
    'cheat.go': '가기',
    'cheat.dayUnit': '일',
    'cheat.busyA': '봇이 ',
    'cheat.busyB': '일째 달리는 중',
    'cheat.win': '오늘 이기기',
    'cheat.boss': '정예·보스 날로',
    'cheat.speed': '빨리 감기',
    'cheat.godOff': '무적 켜기',
    'cheat.godOn': '무적 끄기 (켜짐)',
    'cheat.scrap': '고철 +500',
    'cheat.shells': '기차표 +100',
    'cheat.roadReset': '처음 화면 배경 처음부터',
    'cheat.maxEq': '장비 전부 최고 단계',
    'cheat.near': '도착 직전으로',
    'cheat.arrive': '바로 도착 (엔딩 보기)',
    'cheat.tree': '꽃밭 수',
    'cheat.boxes': '난이도',
    'cheat.noRun': '운행을 시작한 뒤에 쓸 수 있어요',
    'cheat.gun': '총', 'cheat.up': '15일 강화', 'cheat.upStep0': '없음', 'cheat.upStep1': '강화 ①', 'cheat.upStep2': '강화 ②',
    'cheat.skill': '스킬', 'cheat.skillShut': '잠김', 'cheat.passive': '패시브 넣고 빼기', 'cheat.bundle': '새 물건 묶음',
    'cheat.pick': '고르기', 'cheat.have': '(가짐)', 'cheat.noEffect': '(효과 없음)',
    'settle.treeRoad': '꽃길 보너스 (×1.1)',
    'settle.folk': '태운 사람이 거든 몫',
    'unlock.box2': '노멀 난이도',
    'unlock.green': '씨앗이 퍼져 온실역이 생김',
    'unlock.box3': '하드 난이도',
    'unlock.ending': '엔딩',
    'eve.treeTitle': '꽃길',
    'eve.treeOf': '꽃밭',
    'eve.treeDay': '곳',
    'eve.treeNext': '다음 열림',
    'eve.treeAll': '모두 열렸다',
    'eve.diff': '난이도', 'eve.diff1': '이지', 'eve.diff2': '노멀', 'eve.diff3': '하드', 'eve.diffShut': '꽃밭 {n}곳이면 열림', 'eve.diffShutShort': '꽃밭 {n}곳',
    'eve.diffNote2': '튼튼한 적이 더 자주', 'eve.diffNote3': '튼튼한 적이 더 자주 · 정예 날 +2',
    'eve.boxHint': '높을수록 적이 세지고 기차표를 더 받는다(져도). 꽃밭은 도착해야 늘어난다',
    'eve.boxLocked': '꽃밭이 {n}곳이 되면 열림',
    'eve.statHp': '적 체력', 'eve.statCount': '적 수', 'eve.statToken': '기차표', 'eve.statTree': '꽃밭', 'eve.statPlaces': '+{n}곳',
    'eve.mapStart': '금고역',
    'eve.mapEnd': '푸른골',
    'route.pick': '갈 곳을 고르세요',
    'route.toRo': '{s}로',
    'route.toEuro': '{s}으로',
    'route.legend.past': '지나온 길',
    'route.legend.sel': '고른 길',
    'route.legend.can': '고를 수 있는 길',
    'route.zone.home': '날씨가 맑음',
    'route.zone.sand': '모래 회오리가 총알을 막음',
    'route.zone.storm': '강한 바람에 조준이 밀림',
    'route.zone.star': '겨눈 쪽만 밝게 보임',
    'route.zone.warm': '날씨가 맑음',
    'route.scrap': '고철 +{n}%',
    'route.tank.a': '꼬리칸 수리비',
    'route.tank.half': '{n}일 동안 절반',
    'route.tank.off': '{n}일 동안 -{p}%',
    'route.market.a': '상점 카드',
    'route.market.b': '{n}일 동안 {a}장 → {b}장',
    'route.mine.a': '고철 +{n}',
    'route.mine.b': '{n}일 동안 적 +{p}%',
    'route.signal.a': '정예·보스 피해 +{p}%',
    'route.signal.b': '앞길 {n}일의 덤·약점',
    'route.green.a': '셋 중 하나 고르기',
    'route.green.b': '수리 · 고철 · 카드',
    'route.boss': '{n}일차에 등장',
    'start.locked': '꽃밭이 {n}곳이 되면 열림',
    'start.heroLocked': '식당칸 · 기차표 {n}장',
    'night.stationTitle': '이 역',
    'night.stationAct': '이 역에서 할 일',
    'night.stationNext': '다음 역',
    'night.stationDone': '이번 정차에 했다',
    'night.routeStation': '구간 끝 역',
    'story.midboss': '굴착 기계를 물리쳤습니다. 이제 푸른골까지 절반 남았습니다.',
    'station.hello.tank': '물은 넉넉해요. 열차도 한 모금 해요.',
    'station.hello.market': '어서 와요! 오늘은 볼 게 많아요.',
    'station.hello.mine': '캐는 건 좋은데, 소리가 멀리 가.',
    'station.hello.signal': '무전 켜 봐. 앞길 소식이 들릴 거야.',
    'station.hello.green': '당신들이 나른 씨앗이에요. 여기도 싹이 텄어요.',
    'station.msg.tank': '물을 채웠다. 다음 5일 동안 수리가 반값이다',
    'station.msg.market': '장을 봤다. 다음 5일 동안 상점 카드가 4장이다',
    'station.msg.mine': '고철을 캤다 (+{n}). 다음 5일 동안 적이 늘어난다',
    'station.msg.signal': '무전을 들었다. 앞으로 {n}일의 덤과 약점을 알게 됐다',
    'station.way.scrap': '고철 +{p}%',
    'station.way.rare': '귀한 카드',
    'station.way.good': '잘 듣는 장비: {names}',
    'station.weak.digger': '약점: 머리 불빛 (직접 쏜다)',
    'station.weak.raid': '약점: 무기를 부순 뒤 화로',
    'station.msg.green.heal': '온실 사람들이 꼬리칸을 수리해 줬다',
    'station.msg.green.scrap': '온실 일을 돕고 고철을 받았다 (+14)',
    'station.msg.green.card': '다음 상점 카드 한 장이 공짜다',
    'station.green.heal': '꼬리칸 40% 수리',
    'station.green.scrap': '고철 +14',
    'station.green.card': '다음 상점 카드 한 장 공짜',
    'station.active': '이 역의 효과',
    'station.scout': '무전으로 미리 본 길',
    'station.chip.tank': '수리비 -{p}% · {n}일',
    'station.chip.market': '상점 카드 +{c} · {n}일',
    'station.chip.scrap': '고철 +{n}',
    'station.chip.foes': '적 +{p}% · {n}일',
    'station.chip.ahead': '앞길 {n}일 덤·약점',
    'station.chip.key': '정예·보스 피해 +{p}%',
    'station.segUnit': '구간',
    'station.keyBuff': '다음 정예·보스에게 주는 피해 +25%',
    'night.folkShort': '태운 사람',
    'night.nextShort': '다음',
    'night.talkShort': 'E 말 걸기',
    'night.enterShort': 'E 들어가기',
    'night.walkShort': '걷기',
    'night.walkTouch': '누른 곳으로 걷기',
    'street.controlsTouch': '칸이나 사람을 누르면 걸어가서 들어가거나 말을 겁니다',
    'night.useShort': '들어가기',
    'night.guestShort': '역 사람',
    'night.usedShort': '완료',
    'night.bossShort': '보스',
    'night.hut.sleep.short': '5일 동안 장전 시간 -20%',
    'night.sail.heal.short': '꼬리칸 40% 수리',
    'night.sail.max.short': '최대 내구도 +80',
    'night.tower.ammo.short': '특수탄 고르기',
      'night.sub.ammo': '실은 탄: {n}',
    'night.blow.fuel.short': '5일 동안 장비 대기 -15%',
    'night.yard.charge.short': '5일 동안 내 스킬이 빨리 찬다',
    'night.timeLeft': '{n}칸 남음',
    'night.timeOut': '다 썼음',
    'night.timeTip': '할 일 하나에 행동력 한 칸',
    'night.none': '없음',
    'night.gearShort': '장비',
    'night.charmShort': '전리품',
    'night.compShort': '동료',
    'night.tile.blow': '장비 -{p}%',
    'night.tile.tower': '특수탄',
    'night.tile.hut': '장전 -{p}%',
    'night.tile.fire': '동료 +1',
    'night.tile.compMax': '모두 최고',
    'night.tile.noComp': '동료 없음',
    'night.tile.farm': '고철 +{n}',
    'night.tile.yard': '스킬 -{p}%',
    'night.tile.green': '셋 중 하나',
    'night.tip.fire': '동료 한 명의 단계를 올린다',
    'night.tip.farm': '고물을 분해해 고철 +{n}',
    'night.tip.sail': '꼬리칸을 수리하거나 철판을 보강한다',
    'night.tip.workshop': '패시브 하나를 새것과 바꾼다',
    'night.tile.workshop': '패시브 바꾸기',
    'night.op.blow': '장비 대기 -{p}%',
    'night.op.charge': '스킬 대기 -{p}%',
    'night.op.hut': '장전 시간 -{p}%',
    'night.op.tower': '다음 {n}일 특수탄',
    'night.op.heal': '수리',
    'night.op.max': '철판 보강',
    'night.op.hp': '내구도 +{n}',
    'night.op.maxHp': '최대 내구도 +{n}',
    'night.sub.days': '{n}일 동안',
    'night.sub.next': '다음 {n}일',
    'night.pickShort': '장비 하나를 주고 전리품 받기',
    'guest.swap': '맞바꾸기',
    'guest.found': '전리품',
    'guest.noRefund': '넘긴 장비의 고철은 돌려받지 못한다',
    'night.guest.raft': '고철 {n}에 태우기',
    'night.guest.whaleTown': '장비를 전리품과 바꾸기',
    'night.guest.kite': '연 찾아 주기',
    'night.guest.merchant': '고철 +{n} 거래',
    'night.deal.raft': '태운다',
    'night.deal.raft.line': '고철 {n} 내기 · 도착마다 고철 +{p}',
    'night.deal.merchant': '거래한다',
    'night.deal.merchant.line': '고철 +{n} · 최대 내구도 -{m}',
    'night.deal.kite': '찾아 준다',
    'night.deal.kite.line': '내일 날아오는 적 감소',
    'night.go.route': '길 고르기',
    'night.go.end': '푸른골로',
    'night.go.back': '돌아가기',
    'shop.repairShort': '25% 수리 · 하루 한 번',
    'shop.oddsShort': '확률',
    'card.grenade.short': '{interval}초마다 유탄 발사',
    'card.mine.short': '지뢰 {max}개 깔기',
    'card.fuelcan.short': '{interval}초마다 큰 폭발',
    'card.flame.short': '가까운 떼 태우기',
    'card.turret.short': '하늘 적부터 연사',
    'card.harpoonL.short': '정예 {hold}초 붙잡기',
    'card.marker.short': '빛 받은 적 피해 +{mark}%',
    'card.horn.short': '{interval}초마다 밀고 느리게',
    'card.welder.short': '싸우면서 수리',
    'card.barrier.short': '방어벽 {max}겹 세우기',
    'card.sniper.short': '멀리서 여럿 꿰뚫기',
    'card.gunner.short': '붙는 떼를 불로 밀기',
    'card.hordea.short': '내가 겨눈 적 같이 쏘기',
    'card.natans.short': '하늘 적부터 떨어뜨리기',
    'card.aparine.short': '올라탄 적 밀고 수리',
    'card.gun_shotgun.short': '가까운 적 넓게 쏘기',
    'card.gun_rifle.short': '멀리 3마리 관통',
    'card.gun_harpoon.short': '꿰뚫을수록 피해 증가',
    'card.gun_lmg.short': '쉬지 않고 연사',
    'card.gun_sniper.short': '느리고 아주 센 한 발',
    'card.gun_launcher.short': '터져서 주위까지',
    'pair.short': '{who}와 짝',
    'loadout.title.short': '출발 준비',
    'loadout.startMoney.short': '시작 고철',
    'stat.dmg.bonus.short': '관통 +1',
    'stat.rate.bonus.short': '처치하면 잠깐 연사 증가',
    'stat.reload.bonus.short': '장전 중 장비 대기 단축',
    'stat.mag.bonus.short': '탄창을 비우면 장비 추가 발동',
    'stat.wall.bonus.short': '5단계 효과\n하루 한 번은 부서지지 않는다(1.5초)',
    'fac.workshop.lv1.short': '패시브 바꾸기 · 정차역에서 패시브\n하나를 새것과 바꾼다',
    'fac.workshop.lv2.short': '총포상 · 늘 상점에 희귀·최고급 장비가\n더 자주 나온다',
    'fac.yard.lv1.short': '충전하기 · 정차역에서 쓰면 5일 동안\n스킬 대기 시간 -{p}%',
    'fac.yard.lv2.short': '충전하기 · 정차역에서 쓰면 5일 동안\n스킬 대기 시간 -{p}%',
    'fac.farm.lv1.short': '고물 분해 · 정차역에서 고철 +10\n출발할 때 고철 +20',
    'fac.farm.lv2.short': '고물 분해 · 정차역에서 고철 +16',
    'fac.fire.lv1.short': '동료 강화 · 정차역에서 동료 1명의\n단계를 올린다',
    'fac.fire.lv2.short': '함께 출발 · 출발할 때 동료 1명을 데려간다',
    'eve.heroUnlock.short': '동료 영입',
    'eve.heroOpen.short': '영입',
    'settle.gain.short': '획득 고철',
    'equip.swapTitle': '장비 바꾸기',
    'equip.newItem': '새 장비',
    'equip.swapThis': '이것과 바꾸기',
    'replace.swapTitle': '동료 바꾸기',
    'replace.newItem': '새 동료',
    'replace.swapThis': '이 동료와 바꾸기',
    'charm.one': '1개 선택',
    'shop.passive': '패시브', 'skill.shut': '금고역에서 연다', 'eve.skills': '스킬', 'skill.step1': '2번 열기', 'skill.step2': '1번 강화', 'skill.step3': '2번 강화',
  'skill.buy': '배우기', 'skill.done': '배움', 'skill.later': '앞 단계 먼저', 'skill.bought': '{name} {step} 완료',
  'eve.goods': '새 물건', 'goods.note': '산 묶음은 다음 운행부터 상점과 전리품에 나온다', 'goods.free': '15일 보스를 잡았다. 묶음 하나를 그냥 고른다',
  'goods.buy': '사기', 'goods.pick': '고르기', 'goods.have': '샀음', 'goods.bought': '{name} 추가', 'goods.passive': '패시브', 'goods.gear': '장비',
    'charm.have': '보유 전리품',
    'charm.piercer.ricochet': '탄이 한 번 더 튕긴다',
    'settle.win.short': '도착',
    'settle.killShare.short': '처치',
    'settle.kills.short': '처치',
    'settle.swarmKills.short': '떼 처치',
    'settle.eliteKills.short': '정예',
    'settle.eliteDay.short': '정예',
    'settle.bossKill.short': '보스',
    'settle.bossDay.short': '보스',
    'settle.pearlKill.short': '고철 자루',
    'settle.zone.short': '구간',
    'settle.treeRoad.short': '꽃길',
    'settle.folk.short': '태운 사람',
    'settle.noDamage.short': '무피해',
    'settle.repair.short': '수리비',
    'settle.repairShort.short': '일부만',
    'settle.fellAway.short': '떨어뜨림',
    'settle.wall.short': '꼬리칸',
    'settle.slot.short': '장비 칸',
    'settle.next.short': '내일 나올 적',
    'lose.next.short': '다음엔 {name}',
    'final.daysN': '{n}일',
    'final.elites.short': '정예 처치',
    'final.boxes.short': '난이도',
    'final.pearls.short': '남은 고철',
    'final.total.short': '획득 기차표',
    'final.kills.short': '처치',
    'final.time.short': '{n}분',
    'final.stopDay': '멈춘 날', 'final.spent': '걸린 시간',
    'garden.arriveOnly': '도착하면 늘어요',
    'garden.flag.unlock.box2': '노멀', 'garden.flag.unlock.green': '온실역', 'garden.flag.unlock.box3': '하드', 'garden.flag.unlock.ending': '끝',
    'garden.next.unlock.box2': '{n}곳 더 심으면 노멀이 열려요', 'garden.next.unlock.green': '{n}곳 더 심으면 온실역이 생겨요',
    'garden.next.unlock.box3': '{n}곳 더 심으면 하드가 열려요', 'garden.next.unlock.ending': '{n}곳 더 심으면 끝까지 닿아요',
    'plant.title': '씨앗을 푸른골에 심었다',
    'plant.tag': '새 꽃밭',
    'plant.gain': '꽃밭',
    'plant.unlock': '열림',
    'plant.skip': '누르면 넘어갑니다',
    'plant.why': '꽃밭이 금고역까지 이어지면 마당에도 봄이 온다',
    'ending.title': '이번 역은, 봄',
    'ending.text': '푸른골 꽃밭이 금고역까지 이어졌습니다. 마당에 심은 씨앗에서도 싹이 났습니다.',
    'ending.ok': '금고역으로',
    'tune.treeDays': '꽃밭 수',
    'tune.boxes': '난이도',
    'tune.forceStation': '다음 역 고르기',
    'tune.instantArrive': '바로 도착 (도착 장면 보기)',
  };

  for (const h in D.HEROES) {
    D.TEXT['hero.' + h] = D.HEROES[h].name;
  }
  for (const c of D.CARDS) {
    D.TEXT['card.' + c.id] = c.name;
    D.TEXT['card.' + c.id + '.desc'] = c.desc;
  }

  D.HUB = {
    order: ['loco', 'blow', 'tower', 'hut', 'fire', 'farm', 'sail', 'workshop', 'training', 'yard', 'tail'],   // front -> back = screen left -> right
    gap: 4,
    train3d: true,   // the train in real depth (3D view only; ?train3d=0 gives the flat picture train back)
    train3dParts: { battle: true, title: true, hub: true },   // each part can be switched off alone (?t3battle=0, ?t3title=0, ?t3hub=0)
    train3dDeck: { y: 480, depth: 180 },   // screen y of the deck's near edge, how deep the car goes (world units); the near side is open floor
    stand: { w: 400, locoW: 300, h: 230, floorY: 205, useX: 200 },   // the grey stand-in room (art json replaces it): inner height 180 above the floor line
    floorY: 450,            // the one floor line on screen (v0.7.7.1: 505 -> 450 so the rail + track strip end above the route panel, top 554)
    roofGap: 26,            // name plate sits this far above the roof
    speed: 150,             // px/s on the hub only (slower than in battle: a walk on the spot you live in); hold Shift = run x`run`
    run: 2,
    walkFeel: { accel: 0.12, floor: 150, creep: 60, stopPose: 0.1, settlePose: 0.16, turnPose: 0.08 },   // seconds / px/s: speeding up, braking, the feet-together frame on stop and turn, the arms going to the standing pose
    tailRail: [31, 253, 351, 447],   // x of the flat car's front rail posts (picture px, under the back rail's posts)
    openCars: ['yard', 'tail'],   // flat cars without a roof
    post: { width: 24, face: 18, none: ['loco', 'yard', 'tail'] },   // end posts drawn over people: she never stops with her middle within `face` px of one (those cars have none)
    foot: { up: 7, ground: 4 },   // the one foot height: px up from a car floor's near edge (a third of the way in); px under floorY on the station platform
    light: { car: [255, 150, 64, 0.11], carNew: [255, 182, 122, 0.07], gang: [16, 16, 32, 0.2], dusk: [34, 30, 54, 0.1], night: [34, 52, 108, 0.22], market: [255, 164, 66, 0.13] },   // the wash on people: r, g, b, strength
    art: { dir: 'assets/hub/', peopleDir: 'assets/hub_people/', guestDir: 'assets/station_people/', rooms: ['loco', 'blow', 'tower', 'hut', 'fire', 'farm', 'sail', 'workshop', 'training', 'yard', 'tail', 'empty'],
           propIds: ['blow', 'farm', 'fire', 'hut', 'sail', 'tower', 'training', 'workshop', 'yard'], propLv: 2, propInset: 30,
           railTop: 505, wheelCentreDy: 33, bogieTopOff: 34, wheelDx: 43, bridgeBottomDy: 17, plateGap: 4, tailPlateLift: 40, tailReach: 22,   // measured from the common chassis line (floorY): rail head, wheel centre, bogie top, bridge bottom
           farBottom: 270, nearBottom: 145, nightLevel: 0.55, nightFarDy: 60, nightDim: 0.3, nightSkyTint: '10,22,66', nightSkyDim: 0.5, nightFarDim: 0.3, moonAlpha: 0.95, moonCy: 96, actFps: 4, restAim: 0.75,   // restAim (v0.7.7.4): at a stop the companions hold the gun low (radians down), not at the hero
           guestRim: '#ffcf7a', guestBody: 'rgba(14,20,44,0.85)' },   // v0.7.7.2b: the night stop's sky = darker and bluer with the moon on top; the guest = a navy silhouette with a lantern-side rim
    camRate: 5,             // camera follow smoothing (1/s): slightly late
    platform: { len: 660, dockDx: 150, stationDx: 380, endDx: 520, bayDx: 90, plateDx: 56, plateDxDeep: 246, plateRoof: 137, plateLeg: 32, plateChainCut: 20 },   // behind the tail car, night stop only (plateRoof = the 3D waiting roof's top above the platform)
    farK: 0.2, nearK: 0.5,  // station layers scroll at this share of the camera
    people: { bicola: { car: 'blow', dx: -120 }, arguta: { car: 'tower', dx: -120 }, rideDx: [110, 300], rideDxBody: [250, 390], actEvery: [4, 6] },
    startCar: 'tail',
    bright: { wall: 0.62, dark: 0.45 },
  };
  D.STORY = { show: 4.5, fade: 0.4, y: 276, yArrive: 376, h: 40, pad: 28, size: 22 };   // the announcement strip in battle
  D.FACE = {   // battle face cut-ins (5 s style limits)
    gap: 6, stay: 1.4, inT: 0.2, outT: 0.2, size: 120, x: 140, y: 140, maxChars: 14,
    cool: { surprise: 20, worry: 45, gritted: 60, smile: 12, radio: 60, arrive: 60 },
    hitFrac: 0.08, hitWindow: 1.0, lowFrac: 0.3, killsNeeded: 10, killWindow: 4,
  };
  D.TALKFX = { cps: 40, slideIn: 24, slideT: 0.18, jiggleT: 0.12, jigglePx: 2, darkA: 0.45, boxH: 170, boxMargin: 40, boxBottom: 24, textSize: 30, textStep: 42, markBob: 2, listenerBright: 0.6, listenerDropPx: 6, portraitK: 4 / 3,   // 4/3: exactly 2x on a 1920x1080 screen
    bustK: 2, bustSink: 16 };   // 12-24 expressions: the above-chest picture (256 cell) stands behind the box, its cut edge `bustSink` px below the box's top
  D.FACE_ZOOM = 4 / 3;   // 12-31: the new sheets draw heads about 3/4 as big; places that cut a cell dot for dot zoom by this (exactly 2x on a 1920x1080 screen)
  D.WHO = {   // portrait file, symbol colour (nameplate text)
    hordea: { color: '#e9c96a' }, arguta: { color: '#9ec7e8' }, bicola: { color: '#e59a6c' }, drosera: { color: '#8fd4a0' },
    aparine: { color: '#c9a4e0' }, ignea: { color: '#ff8f5a' }, puncta: { color: '#b98cf0' }, natans: { color: '#7fd0d6' },
  };
  D.COMP_WHO = { sniper: 'puncta', gunner: 'ignea', hordea: 'hordea', natans: 'natans', aparine: 'aparine' };
  D.PORTRAIT_LOW = { hordea: 181, natans: 170, arguta: 182, bicola: 200, drosera: 184, aparine: 181, ignea: 186, puncta: 202 };
  D.SKYBANDS = { high: 0.15, cumulus: 0.35, dust: 0.7, bandY: { high: 30, cumulus: 70, dust: 150 }, highGap: [120, 420], highCopies: 6, orbTint: '#cccccc' };   // speeds = factor against the far hills (JSON speed_hint wins)
  D.ZTINT = { home: '#bfd7eb', sand: '#ebcd9b', storm: '#968caf', star: '#646eaa', warm: '#f0b48c' };
  D.TITLE = { zoomTo: 1.02, zoomSec: 20, smoke: 14, motes: 3, dropT: 0.35, floatGap: 0.08,
    zones: ['home', 'sand', 'storm'], zoneReached: 'warm',   // behind the first screen (3D): the furthest region been to (core.titleZone), the Green Valley only after an arrival; zoomTo..motes belong to the flat picture kept for computers without 3D
    hd: {   // train positions are picture px at 1:1 (loco at x 0); scale/left/railY place the whole train on the screen
      cars: ['train/front_seed', 'train/front_passenger'], carX: [311, 782], tailX: 1253, gap: 11,
      seedArt: 'train/title_seed',   // the first car as the glass seed house, on this screen only (fights and stops keep the scrap car)
      scale: 2 / 3, left: 50, railY: 522, artW: 1760, artH: 270, artPad: 20, artTop: 290,
      heroAt: 340, friendAt: [262, 412], chimney: [215, 356], headlight: [13, 418], lamp: [448, 21],
      sparkAt: [70, 209, 438, 610, 909, 1081, 1380, 1607],
      scroll: 46, descendSec: 2.6, descendPx: 300, sway: 3, smoke: 22, ash: 34, sparks: 1.6, shadeY: 532, ruinMist: 0.4,
      birdFirst: 6, birdEvery: 17, birdCross: 9, birdY: 214,
    } };
  D.TITLE.cab = {
    dir: 'assets/title/cab_', at: { stand: [41.4, 115.7], driver: [53.8, 86.1] }, dot: 0.4, hole: [46, 80, 114, 165], deep: 34,
    motion: { driver: [   // chest = [x, y, width, height] in picture dots; the reaching arm rises less towards the fist, so it only tilts
      { every: 3.3, lag: 0.7, lift: 3, chest: [56, 0, 69, 100], hair: [] },
      { every: 3.3, lag: 0.7, lift: 2, chest: [40, 70, 16, 26], hair: [] },
      { every: 3.3, lag: 0.7, lift: 1, chest: [26, 70, 14, 26], hair: [] },
    ] },
  };
  D.TITLE.seats = {
    dir: 'assets/title/seat_', deck: 83, gunScale: 0.85,
    sharpen: 0.35,   // after bringing a picture down to its size on screen (0 = none)
    at: { natans: [17, -33], ignea: [99, -13], pair: [212, -19], hordea: [224, -20], aparine: [385, 3] },
    gun: {   // no gun may end up at a hand. aparine has none: every free spot by them was hidden or read as held
      natans: [['harpoon', 80, 82, null]], ignea: [['lmg', 0, 122, null, 1, 1]],   // on its bipod in front of her roll and boots, so the body and the box show
      pair: [['sniper', 82, 357, null], ['pistol', -90, 197, 48]], hordea: [['pistol', -90, 197, 48]], aparine: [],
    },
    crop: { harpoon: [6, 4, 82, 24], shotgun: [0, 5, 82, 22], rifle: [1, 4, 80, 26], pistol: [29, 2, 35, 28], lmg: [1, 1, 92, 29], sniper: [1, 5, 92, 22] },
    steam: { pair: [[289, 34]] },
    motion: {
      natans: [{ every: 3.4, lag: 0.3, chest: [0, 0, 168, 46], hair: [[138, 22, 30, 28]] }],
      ignea: [{ every: 2.8, lag: 1.9, chest: [0, 0, 222, 83], hair: [[94, 14, 18, 26], [50, 0, 8, 11]] }],
      pair: [{ every: 3.2, lag: 0, chest: [0, 0, 176, 80], hair: [[140, 10, 30, 45]] },
        { every: 3.7, lag: 1.4, chest: [176, 0, 161, 123], ease: [[176, 123, 161, 10]], hair: [[261, 90, 33, 44]] }],   // the top of her knee is at 134: the rise ends above it
      hordea: [{ every: 3.2, lag: 0, chest: [0, 0, 167, 82], hair: [[135, 10, 32, 54]] }],
      aparine: [{ every: 3.0, lag: 2.3, chest: [0, 0, 144, 71], hair: [[120, 36, 22, 30]] }],
    },
  };
  D.TALK = {
    depart: [
      { who: 'arguta', expr: 'soft', radio: true, text: '출발했구나. 금고역에서도 무전이 잘 들려.' },
      { who: 'bicola', expr: 'neutral', text: '푸른골까지 30일이야. 쉬지 말고 가 보자.' },
      { who: 'arguta', expr: 'worry', radio: true, text: '적은 뒤에서 따라붙을 거야. 꼬리칸을 잘 부탁해.' },
      { who: 'drosera', expr: 'smile', radio: true, text: '무전은 계속 켜 둘게요. 푸른골에서 만나요!' },
    ],
    firstEve: [
      { who: 'drosera', expr: 'neutral', radio: true, text: '금고역, 들리시나요? 여기는 푸른골이에요. 얼마 전에 땅에서 싹이 자라났어요.\n금고역의 씨앗을 가져와 주실 수 있나요?' },
      { who: 'arguta', expr: 'surprise', text: '여기는 금고역. 하늘에서 잿빛 눈이 내린 뒤로 50년 동안 한 번도 없던 일인데…' },
      { who: 'hordea', expr: 'surprise', text: '그럼 밖의 땅들이 살아난 거예요?' },
      { who: 'arguta', expr: 'soft', text: '확실하진 않지만 믿어 보자. 푸른골로 씨앗을 가져가 보는 거야.' },
      { who: 'bicola', expr: 'neutral', text: '푸른골이면 금고역에서 멀리 있어. 30일 정도 걸릴 거고,\n가는 길에 여러 역을 거쳐야 할 거야.' },
      { who: 'arguta', expr: 'worry', text: '씨앗은 기차에 실어 둘게. 씨앗을 노리고 오는 무리가 있을 거야. 호르데아! 씨앗을 지켜 줄 수 있을까?' },
      { who: 'hordea', expr: 'smile', text: '맡겨 주세요! 기차와 씨앗 모두 지켜 내고 푸른골에 무사히 전하고 올게요.' },
    ],
    station5: [
      { who: 'drosera', expr: 'smile', radio: true, text: '무사히 오고 계신가요? 싹이 그새 손가락 한 마디만큼 컸어요.' },
      { who: 'bicola', expr: 'neutral', text: '아직은 순항 중이야. 푸른골에는 사람이 몇 명이나 살아?' },
      { who: 'drosera', expr: 'soft', radio: true, text: '저 혼자예요. 그래서 요즘은 하루 종일 무전을 켜 둬요.' },
      { who: 'hordea', hero: true, expr: 'smile', text: '조금만 더 기다려 주세요. 꼭 갈게요!', plain: '조금만 더 기다려. 꼭 갈게.',
        by: { puncta: '무전은 나도 계속 듣고 있어. 곧 갈게.', ignea: '금방 갈게! 가서 실컷 떠들자!', natans: '늦어도 꼭 갈게. 물 잘 챙기고.', aparine: '꼭 갈게. 대신 가면 밥 한 끼 사.' } },
    ],
    station10: [
      { who: 'arguta', expr: 'neutral', radio: true, text: '옛 기록에서 잿빛 눈이 내린 날의 기록을 찾았어. 아마 금고역으로 피난 온 사람 같아.' },
      { who: 'hordea', hero: true, expr: 'surprise', text: '뭐라고 적혀 있어요?', plain: '뭐라고 적혀 있는데?',
        by: { puncta: '읽어 줘. 잘 듣고 있어.', ignea: '진짜? 얼른 읽어 줘!', natans: '그래? 천천히 읽어 줘.', aparine: '혹시 보물 얘기라도 있어?' } },
      { who: 'arguta', expr: 'soft', radio: true, text: '"세상이 어두워지고, 사람들은 미래를 위해 씨앗부터 금고에 넣었다." 그래서 우리 역에 씨앗이 남아 있던 거야.' },
      { who: 'bicola', expr: 'smile', text: '그 사람들이 아껴 둔 씨앗이네. 꼭 푸른골까지 무사히 가져가자.' },
    ],
    boss15a: [
      { who: 'bicola', expr: 'surprise', text: '굴착 기계야. 우리 기차를 광맥으로 인식한 거 같아!' },
    ],
    boss15b: [
      { who: 'bicola', expr: 'soft', text: '굴착 기계가 물러났어. 이제 앞으로 나아갈 수 있어.' },
      { who: 'bicola', expr: 'smile', text: '이제 15일째네. 푸른골까지 15일 남았어!' },
    ],
    station15: [
      { who: 'bicola', expr: 'neutral', text: '사실 나도 여기서부터는 처음 가 보는 길이야.' },
      { who: 'hordea', hero: true, expr: 'surprise', text: '기관사인데도요?', plain: '기관사인데도?',
        by: { puncta: '의외네. 이유가 있어?', ignea: '처음이라고? 신난다!', natans: '그랬구나. 왜 못 가 봤어?', aparine: '초행길? 헤매면 손해인데!' } },
      { who: 'bicola', expr: 'soft', text: '늘 굴착 기계 때문에 돌아가야 했거든. 이 앞은 어떤 역이 있는지 늘 궁금했어.' },
      { who: 'drosera', expr: 'smile', radio: true, text: '이 앞부터는 모두 처음 가는 길인 거네요!' },
    ],
    station20: [
      { who: 'drosera', expr: 'worry', radio: true, text: '얼마 전부터 푸른골 근처에서 낯선 무리가 큰 기계들을 옮기는 걸 봤어요.' },
      { who: 'bicola', expr: 'gritted', text: '약탈단이야. 푸른골의 땅에 눈독 들이고 있나 보네.' },
      { who: 'drosera', expr: 'worry', radio: true, text: '위험한 무리군요. 주의할게요. 오는 길에 여러분을 방해할 거 같은데 조심하세요!' },
      { who: 'hordea', hero: true, expr: 'smile', text: '알려 줘서 고마워요. 씨앗은 꼭 지킬게요.', plain: '알려 줘서 고마워. 씨앗은 꼭 지킬게.',
        by: { puncta: '고마워. 오면 내가 먼저 찾아낼게.', ignea: '걱정 마! 오면 다 태워 버릴게!', natans: '알았어. 조심해서 갈게. 너도 조심해.', aparine: '좋은 소식통이네. 씨앗은 한 알도 안 줘!' } },
    ],
    station25: [
      { who: 'bicola', expr: 'neutral', text: '5일 남았어. 내일부터는 푸른골로 가는 마지막 철길이야.' },
      { who: 'arguta', expr: 'smile', radio: true, text: '도착하면 제일 먼저 뭐 할 거야?' },
      { who: 'hordea', hero: true, expr: 'smile', text: '땅에 난 싹부터 볼 거예요. 진짜인지 계속 궁금했거든요.', plain: '땅에 난 싹부터 봐야지. 진짜인지 계속 궁금했거든.',
        by: { puncta: '싹부터 볼 거야. 그 옆에 잠깐 앉아 있고 싶어.', ignea: '싹부터 보러 뛰어갈 거야!', natans: '흙부터 만져 볼래. 촉촉한지 궁금해.', aparine: '싹부터 세어 볼 거야. 몇 개나 났는지!' } },
      { who: 'arguta', expr: 'soft', radio: true, text: '보고 나면 꼭 말해 줘. 땅이 정말 살아난 건지 궁금해.' },
    ],
    boss30a: [
      { who: 'bicola', expr: 'gritted', text: '옆 철길에서 거대한 뭔가가 다가오고 있어!! 드로세라가 말해 준 약탈단인 거 같아!' },
    ],
    boss30b: [
      { who: 'bicola', expr: 'smile', text: '이제 쫓아오는 건 없어. 앞에 푸른골이 보여!' },
    ],
    firstArrive: [
      { who: 'drosera', expr: 'smile', text: '정말 와 주셨네요! 계속 기다리고 있었어요.' },
      { who: 'hordea', expr: 'surprise', text: '씨앗 상자, 무사히 가져왔어요! 싹이 튼 건 푸른골뿐인가요?' },
      { who: 'drosera', expr: 'neutral', text: '잿빛 눈이 내리지 않은 곳이 푸른골뿐인 거 같아요. 가져오신 씨앗은 제가 심어 둘게요!' },
      { who: 'drosera', expr: 'soft', text: '식물들이 자라면 땅도 다시 살아나요. 그럼 다른 곳에도 봄이 올 거예요.' },
    ],
    lose1: [
      { who: 'arguta', expr: 'worry', text: '씨앗은 무사해. 다들 다친 데는 없지?' },
      { who: 'hordea', expr: 'worry', text: '다행히 무사해요. 푸른골에 빨리 씨앗을 가져다줘야 하는데…' },
      { who: 'drosera', expr: 'soft', radio: true, text: '천천히 오세요. 싹은 제가 잘 돌보고 있을게요.' },
    ],
    lose2: [
      { who: 'bicola', expr: 'neutral', text: '꼬리칸 철판, 새로 달아 놨어. 이번 건 더 두꺼워.' },
      { who: 'hordea', expr: 'surprise', text: '설마 밤새 한 거예요?' },
      { who: 'bicola', expr: 'smile', text: '잠은 푸른골에 가서 실컷 자면 돼.' },
    ],
    lose3: [
      { who: 'arguta', expr: 'neutral', text: '푸른골까지의 경로를 다시 정해 보고 있어.' },
      { who: 'hordea', expr: 'gritted', text: '으… {zone}{eun} 최악이었어요.' },
      { who: 'arguta', expr: 'soft', text: '미안해. 이번에는 안전한 경로로 정해 볼게.' },
    ],
    lose4: [
      { who: 'hordea', expr: 'worry', text: '꼬리칸이 또 부서졌어요. 제가 더 잘 막았어야 했는데…' },
      { who: 'bicola', expr: 'soft', text: '꼬리칸은 고치면 돼. 네가 지켜 준 덕분에 씨앗은 그대로잖아.' },
      { who: 'arguta', expr: 'soft', text: '고치는 동안 푹 쉬어. 따뜻한 밥 차려 놓을게.' },
      { who: 'hordea', expr: 'smile', text: '고마워요. 다 고치면 바로 떠나요. 드로세라가 기다리잖아요.' },
    ],
    trees6: [
      { who: 'bicola', expr: 'soft', text: '오는 길에 봤어? 푸른골 꽃밭이 철길 옆까지 넓어졌어.' },
      { who: 'hordea', expr: 'surprise', text: '봤어요! 이번엔 그 앞에서 조금만 천천히 가면 안 돼요?' },
      { who: 'bicola', expr: 'neutral', text: '늦으면 안 되는데. 알았어, 조금만이야.' },
    ],
    trees12: [
      { who: 'hordea', expr: 'surprise', text: '오는 길에 들개를 봤는데, 꽃밭에서 자고 있었어요. 쫓아오지도 않고요.' },
      { who: 'arguta', expr: 'soft', text: '먹을 게 생겼나 보네. 여태 배가 고파서 쫓아왔던 거잖아.' },
      { who: 'hordea', expr: 'smile', text: '그럼 씨앗을 더 많이 가져가야겠어요.' },
    ],
    trees20: [
      { who: 'hordea', expr: 'smile', text: '오는 길 내내 꽃밭이었어요! 꽃밭 끝에서 금고역까지 이제 얼마 안 남았어요.' },
      { who: 'arguta', expr: 'soft', text: '어쩐지. 아침에 나비 한 마리가 창문에 앉아 있었어. 여기서 나비를 본 건 처음이야.' },
      { who: 'hordea', expr: 'surprise', text: '꽃밭에서 여기까지 날아왔나 봐요!' },
      { who: 'arguta', expr: 'smile', text: '그래서 창문을 닦고 있었어. 꽃밭이 여기까지 오면 활짝 열어 보려고.' },
    ],
    trees30: [
      { who: 'bicola', expr: 'soft', text: '이번 역은 봄, 봄입니다.' },
      { who: 'arguta', expr: 'soft', text: '꽃밭이 금고역까지 왔어. 이제 창문 열어도 되겠다.' },
      { who: 'hordea', expr: 'soft', text: '꽃향기가 나요. 봄 냄새가 이런 거였네요.' },
      { who: 'drosera', expr: 'neutral', radio: true, text: '여기는 푸른골. 날씨가 아주 화창해요. 금고역은 어떤가요?' },
      { who: 'hordea', expr: 'smile', text: '여기는 금고역! 마치 봄이 온 것처럼 따뜻해요!' },
    ],
    withArrive_puncta: [{ who: 'puncta', expr: 'soft', text: '그 무전, 내가 제일 먼저 들었어. 직접 와 보고 싶었는데, 진짜 왔네.' }],
    withArrive_ignea: [{ who: 'ignea', expr: 'surprise', text: '여긴 불 안 피워도 따뜻하네. 거짓말인 줄 알았는데!' }],
    withArrive_natans: [{ who: 'natans', expr: 'soft', text: '여기는 빗물이 맑네. 조금만 맞고 갈게.' }],
    withArrive_aparine: [{ who: 'aparine', expr: 'neutral', text: '나중에 여기다 가게나 낼까. 이제 그만 돌아다니고.' }],
    chat_arguta_1: [{ who: 'arguta', expr: 'soft', text: '이건 금고에 넣어 둔 보리야. 네 이름도 보리라는 뜻이잖아.' }],
    chat_arguta_2: [{ who: 'arguta', expr: 'neutral', text: '고철 쓴 건 장부에 꼭 적어 둬. 나중에 헷갈리니까.' }],
    chat_arguta_3: [{ who: 'arguta', expr: 'worry', text: '무리하지 마. 씨앗도 중요하지만 네가 안 다치는 게 먼저야.' }],
    chat_bicola_1: [{ who: 'bicola', expr: 'neutral', text: '엔진은 멀쩡해. 너만 안 떨어지면 돼.' }],
    chat_bicola_2: [{ who: 'bicola', expr: 'soft', text: '오늘은 엔진 소리가 좋네. 들어 봐, 부드럽게 돌잖아.' }],
    chat_bicola_3: [{ who: 'bicola', expr: 'gritted', text: '연료관이 또 새네. 괜찮아, 금방 고쳐.' }],
    chat_puncta_1: [{ who: 'puncta', expr: 'neutral', text: '북쪽에서 약탈단 무전이 잡혔어. 내일은 조심하자.' }],
    chat_puncta_2: [{ who: 'puncta', expr: 'soft', text: '오늘은 바람이 약해. 조준하기 편하겠어.' }],
    chat_ignea_1: [{ who: 'ignea', expr: 'smile', text: '짐승이 몰려와도 내가 불로 막을게. 걱정 마!' }],
    chat_ignea_2: [{ who: 'ignea', expr: 'surprise', text: '어, 벌써 저녁이야? 어쩐지 배고프더라.' }],
    chat_aparine_1: [{ who: 'aparine', expr: 'smile', text: '포탑 나사를 장터에서 반값에 샀어. 잘 샀지?' }],
    chat_aparine_2: [{ who: 'aparine', expr: 'neutral', text: '고장 난 거 있으면 가져와. 수리비는 조금 받을게.' }],
    chat_natans_1: [{ who: 'natans', expr: 'neutral', text: '물은 미리 채워 둬. 가다 보면 구하기 힘들어.' }],
    chat_natans_2: [{ who: 'natans', expr: 'worry', text: '비가 올 때가 됐는데 안 오네. 좀 이상해.' }],
    chat_hordea_1: [{ who: 'hordea', expr: 'smile', text: '오늘은 뒤에서 도울게요. 씨앗 상자, 같이 지켜요!' }],
    chat_hordea_2: [{ who: 'hordea', expr: 'neutral', text: '철길 소리 들려요? 푸른골에 조금씩 가까워지고 있어요.' }],
    final_arrive_1: [{ who: 'arguta', expr: 'soft', text: '씨앗 상자가 푸른골에 잘 도착했다고 장부에 적어 둘게.' }],
    final_arrive_2: [{ who: 'arguta', expr: 'soft', text: '꽃밭이 또 넓어졌대. 네가 씨앗을 잘 지켜 준 덕분이야.' }],
    final_fail_1: [{ who: 'arguta', expr: 'worry', text: '씨앗은 무사해. 다시 가면 돼.' }],
    final_fail_2: [{ who: 'arguta', expr: 'worry', text: '꼬리칸은 고치면 돼. 너만 안 다쳤으면 됐어.' }],
    final_drosera_1: [{ who: 'drosera', expr: 'soft', radio: true, text: '가져다주신 씨앗은 잘 심었어요. 다음에 오실 때는 꽃밭이 더 넓어져 있을 거예요.' }],
    final_drosera_2: [{ who: 'drosera', expr: 'neutral', radio: true, text: '무전 켜 놓고 기다렸어요. 무사히 도착하셨다니 다행이에요.' }],
  };
  D.TALK_HORDEA_ONLY = ['chat_arguta_1'];   // "the same as your name": only said to Hordea
  D.TALK_POOL = {   // who -> talk ids the hub rotates through
    arguta: ['chat_arguta_1', 'chat_arguta_2', 'chat_arguta_3'], bicola: ['chat_bicola_1', 'chat_bicola_2', 'chat_bicola_3'],
    puncta: ['chat_puncta_1', 'chat_puncta_2'], ignea: ['chat_ignea_1', 'chat_ignea_2'],
    aparine: ['chat_aparine_1', 'chat_aparine_2'], natans: ['chat_natans_1', 'chat_natans_2'],
    hordea: ['chat_hordea_1', 'chat_hordea_2'],   // Hordea rides in the tail car when somebody else drives
    finalArrive: ['final_arrive_1', 'final_arrive_2'], finalFail: ['final_fail_1', 'final_fail_2'], finalDrosera: ['final_drosera_1', 'final_drosera_2'],
  };
  D.CUTLINE = {   // face cut-in lines (<= D.FACE.maxChars)
    surprise: { who: 'hordea', expr: 'surprise', text: '으앗, 꼬리칸이!', by: { puncta: '뒤쪽이 맞았어.', ignea: '어, 뒤가 뚫린다!', natans: '어, 많이 맞았네.', aparine: '고치려면 비싼데!' } },
    worry: { who: 'hordea', expr: 'worry', text: '조금만 더 버텨 줘!', by: { puncta: '뒤가 위험해.', ignea: '이러다 부서지겠어!', natans: '오래 못 버티겠어.', aparine: '이러다 손해 보겠어.' } },
    gritted: { who: 'hordea', expr: 'gritted', text: '여긴 못 지나가!', by: { puncta: '가까이 못 오게 할게.', ignea: '좋아, 한판 붙자!', natans: '크네. 천천히 해 보자.', aparine: '여기서 지면 헛일이야!' } },
    arrive: { who: 'hordea', expr: 'smile', text: '도착! 씨앗도 무사해요!', by: { puncta: '도착했어. 씨앗은 멀쩡해.', ignea: '도착! 밥부터 먹자!', natans: '역이네. 물 채우자.', aparine: '도착! 손해 없이 왔네!' } },
    puncta: { who: 'puncta', expr: 'soft', text: '명중이야.' }, ignea: { who: 'ignea', expr: 'smile', text: '싹 태웠어!' },
    aparine: { who: 'aparine', expr: 'smile', text: '이거 남는 장사네!' }, natans: { who: 'natans', expr: 'soft', text: '하나 떨어뜨렸어.' },
    hordea: { who: 'hordea', expr: 'smile', text: '맡겨 주세요!' },
    radio: { who: 'bicola', expr: 'neutral', text: '엔진 괜찮아. 출발한다.' },
    depart_hordea: { who: 'hordea', expr: 'smile', text: '봄까지 다녀올게요!' }, depart_puncta: { who: 'puncta', expr: 'neutral', text: '북쪽은 조용해. 가자.' },
    depart_ignea: { who: 'ignea', expr: 'smile', text: '가자! 봄 보러 가야지!' }, depart_natans: { who: 'natans', expr: 'neutral', text: '물은 챙겼어. 가자.' },
    depart_aparine: { who: 'aparine', expr: 'soft', text: '수고비는 도착해서 받을게!' },
  };
  D.RADIO = {
    show: 2.8, fade: 0.3, gap: 8, h: 36, size: 20, pad: 20, cx: 792, label: '무전',
    why: {
      home: { who: 'arguta', text: '짐승들은 배가 고파서 따라오는 거야. 뒤를 조심해.' },
      sand: { who: 'arguta', text: '여기 짐승들도 굶었어. 먹을 걸 찾아 쫓아오는 거야.' },
      storm: { who: 'puncta', text: '약탈단 무전이야. 씨앗이 비싸게 팔린대.' },
      star: { who: 'bicola', text: '저 로봇들은 옛날 명령대로 먼지 묻은 건 다 태워 버려.' },
      warm: { who: 'puncta', text: '약탈단이 앞에서 기다려. 씨앗을 뺏으려는 거야.' },
    },
    lines: {
      hordea: {
        home: ['잿빛 들판이에요. 몸부터 풀어요!', '뒤쪽은 아직 조용해요.', '오늘도 씨앗은 무사해요!', '연기 너머에 뭐가 보여요.'],
        sand: ['모래바람이 불어요. 눈 조심하세요!', '모래 회오리가 총알을 막아요. 작살은 뚫고 가요!', '입에 모래가 다 들어가요.'],
        storm: ['옆바람이에요. 조준이 밀려요!', '다리 위예요. 꽉 잡으세요!', '바람 소리가 엄청 커요!'],
        star: ['터널이에요. 불빛 잘 보세요.', '어두워도 철길은 이어져 있어요.', '뭐가 움직이는 것 같아요.', '터널이에요. 겨눈 쪽만 보여요.'],
        warm: ['풀 냄새! 푸른골이 가까워요.', '날이 따뜻해졌어요.', '여기까지 왔어요. 조금만 더!'],
        station: ['하루만 더 가면 {s}이에요!', '{s}이 코앞이에요. 힘내요!'],
        elite: ['정예가 와요. 조심해요!', '뭔가 큰 게 와요. 긴장해요!'],
        boss: ['엄청 큰 게 와요!', '오늘이 고비예요. 버텨요!'],
        boxes: ['이번 길은 적이 더 많아요.', '짐이 많네요. 제가 지킬게요!'],
        party: ['같이 있으니까 든든해요!', '뒤는 맡길게요!'],
        last: ['마지막 날이에요! 조금만 더!', '푸른골이 보여요. 가요!'],
      },
      puncta: {
        home: ['잡음이 적어. 오늘은 괜찮겠어.', '들판 쪽에서 뭔가 다가와.', '철길 뒤쪽 소리를 듣고 있어.', '새소리는 안 들리네.'],
        sand: ['모래 때문에 무전이 지직거려.', '회오리가 지나간 뒤에 쏴.', '무전에 바람 소리가 섞여.'],
        storm: ['바람에 조준이 밀려. 조금 반대로 겨눠.', '다리가 흔들려. 발밑 조심해.', '바람 너머에 뭔가 있어.'],
        star: ['터널은 소리가 두 번 울려.', '어둠 속에서 뭐가 움직여.', '안 보여도 내가 소리로 찾을게.'],
        warm: ['푸른골 무전이 잡혔어.', '바람이 따뜻해졌어.', '거의 다 왔대. 방금 들었어.'],
        station: ['{s}에서 신호가 잡혀.', '하루 더 가면 {s}이야. 쉴 수 있어.'],
        elite: ['정예가 하나 오고 있어.', '큰 게 다가오고 있어. 조심해.', '소리가 무거워. 큰 게 오고 있어.'],
        boss: ['뭔가 아주 큰 게 오고 있어.', '무전이 끊겼어. 느낌이 안 좋아.'],
        boxes: ['이번 길은 적이 더 몰려와.', '험한 길이야. 적이 많아.'],
        party: ['옆은 내가 볼게.', '여럿이 있으니까 좀 낫네.'],
        last: ['마지막 날이야. 거의 다 왔어.', '푸른골에서 부르고 있어.'],
      },
      ignea: {
        home: ['들판이다! 불 붙이기 딱 좋아!', '밥 먹었더니 힘 난다!', '덤벼 봐, 다 태워 줄게!', '연료도 꽉 채웠어!'],
        sand: ['모래 먹기 싫으면 빨리 끝내자!', '모래바람? 불로 뚫어 버려!', '눈 비비지 말고 쏴!'],
        storm: ['바람 세다! 불도 옆으로 가!', '다리 위에서 뛰지 마!', '바람에 머리가 다 날리네!'],
        star: ['캄캄해? 내가 밝혀 줄게!', '터널은 소리가 왕왕 울리네!', '불빛 보고 따라와!'],
        warm: ['덥다! 진짜 봄이 오나 봐!', '풀밭이다! 불조심해야지.', '푸른골 냄새가 나!'],
        station: ['{s}에서 밥 먹자!', '내일이면 {s}이야! 신난다!'],
        elite: ['센 놈이다! 아끼지 말고 쏴!', '큰 놈이다! 제대로 태우자!'],
        boss: ['저게 뭐야! 엄청 커!', '대장이다! 다 쏟아부어!'],
        boxes: ['와, 적이 엄청 많네!', '많이 실었으니까 잘 지켜!', '많이도 실었네! 다 심으면 꽃밭이 되겠다!'],
        party: ['같이 하니까 재밌다!', '내 옆에 꼭 붙어 있어!'],
        last: ['마지막이다! 힘내서 가자!', '봄 보러 가자!'],
      },
      natans: {
        home: ['아직은 별일 없어.', '땅이 바짝 말랐네. 비가 안 왔어.', '서두르지 말고 천천히 하자.', '흙먼지가 날려. 눈에 안 들어가게 조심해.'],
        sand: ['모래땅이야. 물 아껴 마셔.', '모래가 날려. 입 가려.', '총알이 막히네. 침착하게 기다리자.', '회오리가 지나간 다음에 쏴도 돼.'],
        storm: ['바람이 세. 짐부터 묶자.', '다리가 높아. 아래 보지 마.', '바람 때문에 조준이 밀릴 거야.'],
        star: ['벽에 물방울이 맺혔네.', '터널 안은 서늘해서 좋아.', '어두우니까 천천히 살펴.'],
        warm: ['비 냄새가 나.', '개울 소리가 들려.', '이제 조금만 더 가면 돼.'],
        station: ['{s}에서 물 채우자.', '내일이면 {s}이야. 좀 쉬자.'],
        elite: ['큰 놈이 온다. 당황하지 마.', '흔들리지 말고 하나씩 잡자.'],
        boss: ['아주 큰 게 온다. 침착해.', '오늘은 아끼지 말고 쏴.'],
        boxes: ['적이 많은 날이야. 조심해.', '짐이 많으니 적이 꼬이겠어.', '열차가 천천히 흔들리네.'],
        party: ['힘들면 말해.', '혼자보다 낫네.'],
        last: ['마지막 날이야. 아낄 거 없어.', '푸른골 물은 맛있겠지.'],
      },
      aparine: {
        home: ['오늘은 고철 좀 벌어 보자!', '총알은 넉넉해. 마음껏 쏴!', '들판에도 주울 게 많아.', '나사 하나도 버리지 마!'],
        sand: ['모래 묻은 고철도 돈은 돼.', '모래 들어가면 기계부터 망가져.', '고철은 털어서 팔아야지.'],
        storm: ['바람에 고철 날아간다!', '다리 위에서 고장 나면 큰일이야.', '날아간 건 못 주워.'],
        star: ['어두운 데에 귀한 게 있어.', '터널 장터는 값이 좋대.', '반짝이는 건 내 거야!'],
        warm: ['푸른골에선 뭐가 비쌀까?', '날이 좋으니 장사도 잘되겠다.', '거의 다 왔어. 계산 준비!'],
        station: ['{s}에서 흥정은 나한테 맡겨!', '내일이면 {s}이야. 뭐 살지 생각해 둬.'],
        elite: ['큰 놈은 고철도 많이 나와!', '비싼 게 온다!'],
        boss: ['저 덩치면 고철이 한가득이겠네!', '오늘은 아끼지 마. 버텨!'],
        boxes: ['손님이 많이도 몰리네.', '오늘 몫은 벌어야지!'],
        party: ['같이 하면 더 많이 벌지.', '수리는 나한테 맡겨.'],
        last: ['마지막 계산이 기대되는데!', '다 왔어! 조금만 힘내!'],
      },
    },
  };
  Object.assign(D.TEXT, {
    'who.hordea': '호르데아', 'who.arguta': '아르구타', 'who.bicola': '비콜라', 'who.drosera': '드로세라',
    'who.aparine': '아파리네', 'who.ignea': '이그네아', 'who.puncta': '풍크타', 'who.natans': '나탄스',
    'hub.empty': '아직 없음 · 출발 전날 지을 수 있음', 'hub.talk': 'E 로 말 걸기', 'hub.tail': '꼬리칸', 'hub.loco': '기관차',
    'hub.platform': '승강장', 'hub.rear': '꼬리칸 뒷문', 'talk.skip': '건너뛰기', 'talk.next': '다음',
  });

  function addNames(prefix, table) {
    for (const id in table) {
      if (table[id].name) D.TEXT[prefix + id] = table[id].name;
      if (table[id].desc) D.TEXT[prefix + id + '.desc'] = table[id].desc;
    }
  }
  addNames('zone.', D.ZONES);
  addNames('charm.', D.CHARMS);
  addNames('fac.', D.FACILITIES);
  addNames('guest.', D.GUESTS);
  addNames('boss.', D.BOSSES);
  for (const s in D.STATION) {
    D.TEXT['station.' + s] = D.STATION[s].name;
    D.TEXT['station.' + s + '.act'] = D.STATION[s].act;
    D.TEXT['station.' + s + '.desc'] = D.STATION[s].desc;
  }
  D.TEXT['station.final'] = D.TEXT['hud.finalStop'];   // the end of the road (no night stop there: only a forced test state asks for it)
  for (const f in D.FACILITIES) {
    const acts = D.FACILITIES[f].acts || {};
    for (const a in acts) {
      D.TEXT['night.' + f + '.' + a] = acts[a].name;
      D.TEXT['night.' + f + '.' + a + '.desc'] = acts[a].desc;
    }
    const lv = D.FACILITIES[f].lvDesc || [];
    for (let i = 0; i < lv.length; i++) D.TEXT['fac.' + f + '.lv' + (i + 1)] = lv[i];
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.I4DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
