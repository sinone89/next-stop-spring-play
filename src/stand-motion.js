(function () {
  'use strict';
  const LOOP = 6;              // seconds; every wave fits it, so the loop has no jump
  const PAD = 22;              // room around the picture for the sway (picture pixels)
  const WAIT = 2500;           // ms the still picture stays hidden while the pieces are on their way
  const RISE = 2, LEAN = 0;
  const AMP_MAX = 8;           // sway weights are stored as amp / AMP_MAX
  const VIOLET = [224, 180, 255], CYAN = [190, 250, 255], AMBER = [255, 214, 150];

  const WHO = {
    puncta: {
      off: 1.1, breath: [330, 470],
      sway: [
        { g: 1, area: [[122, 170], [153, 190], [140, 246], [119, 280], [96, 306], [82, 290], [104, 250]], from: 190, to: 294, amp: 2 }
      ],
      lamp: { rect: [76, 45, 14, 18], color: VIOLET, glow: 18 }
    },
    ignea: {
      off: 2.3, breath: [510, 640],
      sway: [
        { g: 1, area: [[111, 68], [151, 61], [165, 83], [146, 112], [116, 120], [102, 110]], axis: 'x', from: 165, to: 110, amp: 2 },
        { g: 2, area: [[148, 3], [198, 0], [211, 15], [188, 32], [157, 34]], from: 34, to: 8, amp: 1.4 }
      ],
      lamp: { rect: [202, 320, 18, 18], color: AMBER, glow: 18 }
    },
    natans: {
      off: 3.4, breath: [460, 650],
      fixed: [[0, 714], [60, 714], [90, 438], [112, 288], [148, 138], [178, 72], [158, 0], [100, 62], [80, 112], [108, 108], [82, 154], [74, 234], [42, 380]],
      sway: [
        { g: 1, area: [[185, 250], [209, 248], [225, 290], [243, 336], [232, 382], [210, 392], [213, 345], [198, 302]], from: 260, to: 380, amp: 2 },
        { g: 2, area: [[281, 215], [300, 218], [313, 274], [321, 316], [306, 350], [289, 349], [297, 311]], from: 230, to: 342, amp: 2 },
        { g: 2, area: [[225, 514], [250, 510], [251, 568], [272, 624], [290, 657], [280, 680], [257, 657], [233, 589]], from: 518, to: 638, amp: 2 }
      ],
      lamp: { rect: [368, 598, 22, 22], color: CYAN, glow: 24 }
    },
    aparine: {
      off: 4.6, breath: [280, 440],
      sway: [
        { g: 1, area: [[184, 206], [209, 204], [231, 246], [241, 283], [225, 302], [200, 274]], from: 212, to: 292, amp: 2 },
        { g: 2, area: [[273, 224], [293, 222], [313, 254], [329, 295], [321, 318], [300, 300]], from: 228, to: 308, amp: 2 },
        { g: 1, area: [[327, 334], [349, 334], [349, 401], [327, 401]], from: 340, to: 394, amp: 1.6 },
        { g: 2, area: [[386, 328], [407, 328], [407, 393], [381, 393]], from: 334, to: 386, amp: 1.6 }
      ],
      lamp: { rect: [340, 467, 14, 18], color: AMBER, glow: 18 }
    }
  };

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function areaMap(W, H, pts, r) {
    const c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    x.beginPath();
    pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0] + PAD, p[1] + PAD));
    x.closePath();
    x.fill();
    const xs = pts.map((p) => p[0] + PAD), ys = pts.map((p) => p[1] + PAD), m = r * 3 + 2;
    const x0 = Math.max(0, Math.floor(Math.min.apply(null, xs)) - m), x1 = Math.min(W, Math.ceil(Math.max.apply(null, xs)) + m);
    const y0 = Math.max(0, Math.floor(Math.min.apply(null, ys)) - m), y1 = Math.min(H, Math.ceil(Math.max.apply(null, ys)) + m);
    const out = new Float32Array(W * H), w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return out;
    const d = x.getImageData(x0, y0, w, h).data;
    let a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    for (let pass = 0; pass < 3; pass++) {
      box(a, b, w, h, 1, w, r);   // along the rows
      box(b, a, h, w, w, 1, r);   // down the columns
    }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) out[(y + y0) * W + i + x0] = a[y * w + i];
    return out;
  }
  function box(src, dst, len, lines, step, next, r) {
    for (let l = 0; l < lines; l++) {
      const o = l * next;
      let sum = 0;
      for (let i = 0; i <= r && i < len; i++) sum += src[o + i * step];
      for (let i = 0; i < len; i++) {
        dst[o + i * step] = sum / (2 * r + 1);
        if (i + r + 1 < len) sum += src[o + (i + r + 1) * step];
        if (i - r >= 0) sum -= src[o + (i - r) * step];
      }
    }
  }

  function weights(def, W, H) {
    const N = W * H, w1 = new Uint8Array(N * 4), w2 = new Uint8Array(N * 4);
    const full = def.breath[0], still = def.breath[1];
    const fixed = def.fixed ? areaMap(W, H, def.fixed, 2) : null;
    let pony = null, keep = null, strap = null;
    if (def.pony) { pony = areaMap(W, H, def.pony.area, 5); keep = areaMap(W, H, def.pony.keep, 3); }   // collar and shoulder: the hair must not drag them
    if (def.strap) strap = areaMap(W, H, def.strap.area, 4);
    const sway = (def.sway || []).map((s) => areaMap(W, H, s.area, 3));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, j = i * 4, px = x - PAD, py = y - PAD;
        w1[j] = Math.round(255 * smooth((still - py) / (still - full)) * (fixed ? 1 - fixed[i] : 1));
        if (pony && pony[i] > 0) {
          const d = Math.hypot(px - def.pony.root[0], py - def.pony.root[1]) / def.pony.reach;
          w1[j + 1] = Math.round(255 * pony[i] * (1 - keep[i]) * Math.pow(clamp01(d), 1.5));
        }
        if (strap && strap[i] > 0) w1[j + 2] = Math.round(255 * strap[i] * clamp01((px - def.strap.from) / (def.strap.to - def.strap.from)));
        w1[j + 3] = 255;
        w2[j + 3] = 255;
        for (let k = 0; k < sway.length; k++) {
          if (!(sway[k][i] > 0)) continue;
          const s = def.sway[k], at = s.axis === 'x' ? px : py;
          const v = Math.round(255 * sway[k][i] * smooth((at - s.from) / (s.to - s.from)) * s.amp / AMP_MAX);
          if (v > w2[j + s.g - 1]) w2[j + s.g - 1] = v;
        }
      }
    }
    return [w1, w2];
  }

  const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = [
    'precision highp float;',
    'uniform sampler2D pic, w1, w2;',
    'uniform vec2 size; uniform float top, t;',
    'uniform vec4 pony, lamp; uniform vec3 lampColor, haloColor; uniform float glow, ampMax, rise, lean;',   // pony: swing, lift, strap swing, strap lift
    'const float TAU = 6.2831853;',
    'vec4 at(sampler2D s, vec2 p) { return texture2D(s, (p + 0.5) / size); }',
    'void main() {',
    '  vec2 q = vec2(gl_FragCoord.x - 0.5, top - gl_FragCoord.y - 0.5);',
    '  float a3 = TAU * t / 3.0, a2 = TAU * t / 2.0;',
    '  float br = at(w1, q).r;',
    '  vec2 body = vec2(-lean * sin(TAU * t / 6.0) * br, rise * (0.5 - 0.5 * cos(a3)) * br);',
    '  vec2 b = q + 2.0 * floor(body / 2.0 + 0.5);',
    '  vec4 m = at(w1, b), n = at(w2, b);',
    '  vec2 d = vec2(0.0);',
    '  float h = m.g, s = m.b;',
    '  d.x += pony.x * h * (sin(a3 - 2.2 * h - 0.9) + 0.35 * sin(a2 - 3.0 * h));',
    '  d.y += pony.y * h * sin(a3 - 2.2 * h - 2.2);',
    '  d.x += pony.z * s * sin(a3 - 2.5 * s + 1.0);',
    '  d.y += pony.w * s * sin(a3 - 2.5 * s - 0.5);',
    '  d.x += ampMax * (n.r * sin(a3 - 1.5) + n.g * sin(a3 - 3.4));',
    '  vec2 from = b - 2.0 * floor(d / 2.0 + 0.5);',
    '  vec4 c = at(pic, from);',
    '  if (lamp.z > 0.0) {',
    '    float beat = 0.5 - 0.5 * cos(a2);',
    '    vec2 o = from - lamp.xy;',
    '    if (o.x >= -0.5 && o.y >= -0.5 && o.x < lamp.z - 0.5 && o.y < lamp.w - 0.5) c.rgb = mix(c.rgb, lampColor * c.a, 0.12 + 0.55 * beat);',
    '    float g = clamp(1.0 - (length(from - (lamp.xy + lamp.zw * 0.5)) - 4.0) / (glow - 4.0), 0.0, 1.0);',
    '    c.rgb = mix(c.rgb, haloColor * c.a, 0.34 * beat * g);',
    '  }',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');

  let glc = null, gl = null, loc = null, dead = false;
  const made = {};   // hero id -> textures

  function setup() {
    glc = canvas(512, 800);
    gl = glc.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) return false;
    const prog = gl.createProgram();
    for (const pair of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const sh = gl.createShader(pair[0]);
      gl.shaderSource(sh, pair[1]);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return false;
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of ['pic', 'w1', 'w2', 'size', 'top', 't', 'pony', 'lamp', 'lampColor', 'haloColor', 'glow', 'ampMax', 'rise', 'lean']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(loc.pic, 0); gl.uniform1i(loc.w1, 1); gl.uniform1i(loc.w2, 2);
    gl.uniform1f(loc.ampMax, AMP_MAX); gl.uniform1f(loc.rise, RISE); gl.uniform1f(loc.lean, LEAN);
    glc.addEventListener('webglcontextlost', () => { for (const k in made) delete made[k]; gl = null; stop(); });
    return true;
  }

  function texture(source, W, H, premultiply) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    if (source instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const filter = premultiply ? gl.NEAREST : gl.LINEAR;   // colour dots stay crisp; weight maps stay soft
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function make(id, img) {
    const def = WHO[id], W = img.naturalWidth + PAD * 2, H = img.naturalHeight + PAD * 2;
    const pad = canvas(W, H);
    pad.getContext('2d').drawImage(img, PAD, PAD);
    const pic = texture(pad, W, H, true);   // throws on a picture that may not be read
    const w = weights(def, W, H);
    made[id] = { W: W, H: H, tex: [pic, texture(w[0], W, H, false), texture(w[1], W, H, false)] };
  }

  function warp(id, t) {
    const def = WHO[id], m = made[id];
    if (glc.width < m.W) glc.width = m.W;
    if (glc.height < m.H) glc.height = m.H;
    gl.viewport(0, glc.height - m.H, m.W, m.H);   // the top left corner of the shared canvas
    m.tex.forEach((tex, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); });
    gl.uniform2f(loc.size, m.W, m.H);
    gl.uniform1f(loc.top, glc.height);
    gl.uniform1f(loc.t, t);
    const p = def.pony, s = def.strap, l = def.lamp;
    gl.uniform4f(loc.pony, p ? p.swing : 0, p ? p.lift : 0, s ? s.swing : 0, s ? s.lift : 0);
    if (l) {
      gl.uniform4f(loc.lamp, l.rect[0] + PAD, l.rect[1] + PAD, l.rect[2], l.rect[3]);
      gl.uniform3f(loc.lampColor, l.color[0] / 255, l.color[1] / 255, l.color[2] / 255);
      const halo = l.halo || l.color;
      gl.uniform3f(loc.haloColor, halo[0] / 255, halo[1] / 255, halo[2] / 255);
      gl.uniform1f(loc.glow, l.glow);
    } else gl.uniform4f(loc.lamp, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const DUST = (function () {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 22 }, () => ({ x: rnd(), y: 0.1 + 0.9 * rnd(), r: 1.2 + 2.6 * rnd(), rise: 45 + 85 * rnd(), sway: 8 + 18 * rnd(), at: rnd(), front: rnd() < 0.4 }));
  })();
  function dust(x, m, k, t, front) {
    for (const d of DUST) {
      if (d.front !== front) continue;
      const f = (t / LOOP + d.at) % 1, a = Math.sin(Math.PI * f) * (front ? 0.55 : 0.35);
      const px = (d.x * m.W + Math.sin(2 * Math.PI * (f + d.at)) * d.sway) * k, py = (d.y * m.H - f * d.rise) * k;
      x.fillStyle = 'rgba(255,224,160,' + (a * 0.25) + ')';
      x.beginPath(); x.arc(px, py, d.r * 2.6 * k, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,238,200,' + a + ')';
      x.beginPath(); x.arc(px, py, d.r * k, 0, 7); x.fill();
    }
  }

  const IDLE = window.I4STAND_IDLE || {};
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const sets = {};   // hero id -> pictures and the two canvases they are put together on
  const at = (line, t) => { let v = -1; for (const s of line) { if (t < s[0]) break; v = s[1]; } return v; };

  function load(id) {
    if (sets[id]) return sets[id];
    const def = IDLE[id], set = sets[id] = { ready: false, bad: false, img: {}, key: '' };
    const names = Object.keys(def.layers).concat(Object.keys(def.parts));
    let left = names.length;
    for (const n of names) {
      const im = new Image();
      im.onload = () => { if (--left > 0) return; set.frame = canvas(def.canvas[0], def.canvas[1]); set.up = canvas(def.layers.upper[2], def.layers.upper[3]); set.ready = true; };
      im.onerror = () => { set.bad = true; };
      im.src = 'assets/stand/idle/' + id + '-' + n + '.png';
      set.img[n] = im;
    }
    return set;
  }

  function compose(id, t) {
    const def = IDLE[id], set = sets[id], names = Object.keys(def.parts);
    const state = names.map((n) => at(def.parts[n].line, t)), sink = Math.max(0, at(def.sink, t));
    const key = state.join() + ':' + sink;
    if (key === set.key) return key;
    const L = def.layers, u = set.up.getContext('2d'), f = set.frame.getContext('2d');
    u.clearRect(0, 0, set.up.width, set.up.height);
    u.drawImage(set.img.upper, 0, 0);
    names.forEach((n, i) => {
      if (state[i] < 0) return;
      const r = def.parts[n].rect, x = r[0] - L.upper[0], y = r[1] - L.upper[1];
      u.clearRect(x, y, r[2], r[3]);
      u.drawImage(set.img[n], state[i] * r[2], 0, r[2], r[3], x, y, r[2], r[3]);
    });
    f.clearRect(0, 0, set.frame.width, set.frame.height);
    f.drawImage(set.img.under, L.under[0], L.under[1]);
    f.drawImage(set.up, L.upper[0], L.upper[1] + 2 * sink);
    f.drawImage(set.img.over, L.over[0], L.over[1]);
    set.key = key;
    return key;
  }

  let shown = [], raf = 0;

  function place(item, m, left) {
    const img = item.img, box = img.offsetParent, rect = img.getBoundingClientRect();
    if (!rect.width || !box) return null;
    const bounds = box.getBoundingClientRect(), fit = bounds.width / box.offsetWidth;
    const ratio = window.devicePixelRatio || 1, dense = fit * ratio, k = rect.width * ratio / img.naturalWidth;
    const ox = Math.round(left * k), oy = Math.round(PAD * k);
    const pw = ox + Math.ceil((m.W - left) * k), ph = oy + Math.ceil((m.H - PAD) * k);
    const c = item.cv, st = c.style;
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; item.key = ''; }
    st.left = (((Math.round(rect.left * ratio) - ox) / ratio - bounds.left) / fit) + 'px';
    st.top = (((Math.round(rect.top * ratio) - oy) / ratio - bounds.top) / fit) + 'px';
    st.width = pw / dense + 'px'; st.height = ph / dense + 'px';
    return { c: c, x: c.getContext('2d'), k: k, ox: ox, oy: oy, rect: rect };
  }

  function small(item, source, key, w, h) {
    const id = key + ':' + w + 'x' + h;
    if (item.smallId !== id) {
      if (!item.small) item.small = canvas(1, 1);
      window.I4STAND_SHARP.shrink(source, item.small, w, h);
      item.smallId = id;
    }
    return item.small;
  }

  function paintStill(item) {
    const img = item.img, W = img.naturalWidth, H = img.naturalHeight;
    const p = place(item, { W: W + PAD * 2, H: H + PAD * 2 }, PAD);
    if (!p || item.key === 'still') return;
    p.x.clearRect(0, 0, p.c.width, p.c.height);
    p.x.drawImage(small(item, img, 'still', Math.round(W * p.k), Math.round(H * p.k)), p.ox, p.oy);
    item.key = 'still';
    img.classList.add('swayed');
  }

  function paint(item, now) {
    const m = made[item.id], p = place(item, m, PAD);
    if (!p) return;
    const t = (now / 1000 + WHO[item.id].off) % LOOP, c = p.c, x = p.x, k = p.k;
    warp(item.id, t);
    x.clearRect(0, 0, c.width, c.height);
    if (item.dust) dust(x, m, k, t, false);
    x.imageSmoothingEnabled = Math.abs(k - Math.round(k)) > 0.001;
    x.imageSmoothingQuality = 'high';   // the same soft shrink the still picture gets
    x.drawImage(glc, 0, 0, m.W, m.H, p.ox - PAD * k, p.oy - PAD * k, m.W * k, m.H * k);
    if (item.dust) dust(x, m, k, t, true);
    item.img.classList.add('swayed');
  }

  function paintIdle(item, now) {
    const def = IDLE[item.id], W = def.canvas[0], H = def.canvas[1], m = { W: W + PAD * 2, H: H + PAD * 2 };
    const p = place(item, m, def.at[0] + PAD);
    if (!p) return;
    const r = p.rect;   // out of sight: nothing is drawn
    if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return;
    const key = compose(item.id, now % def.loop), c = p.c, x = p.x, k = p.k;
    if (!item.dust && key === item.key) return;   // the same picture is already there
    x.clearRect(0, 0, c.width, c.height);
    if (item.dust) dust(x, m, k, now / 1000 % LOOP, false);
    x.drawImage(small(item, sets[item.id].frame, key, Math.round(W * k), Math.round(H * k)), p.ox - Math.round(def.at[0] * k), p.oy);
    if (item.dust) dust(x, m, k, now / 1000 % LOOP, true);
    item.key = key;
    item.img.classList.add('swayed');
  }

  function give(item) {   // this one stays still
    item.cv.remove();
    item.img.classList.remove('swayed');
  }
  function stop() {   // the warped ones only: the pieces do not use the drawing context
    shown.filter((i) => !i.idle).forEach(give);
    shown = shown.filter((i) => i.idle);
  }

  function tick() {
    raf = 0;
    const now = performance.now();
    let built = false;   // making the maps takes a moment: one person a frame
    shown = shown.filter((item) => {
      if (!item.img.isConnected) return false;
      if (!item.img.complete || !item.img.naturalWidth) return true;
      try {
        if (item.idle) {
          if (calm && calm.matches) { paintStill(item); return true; }
          const set = load(item.id);
          if (set.bad) { give(item); return false; }
          if (set.ready) paintIdle(item, now);
          else if (now - item.since > WAIT) item.img.classList.remove('swayed');   // a very slow line: the still one is better than nobody
          return true;
        }
        if (!made[item.id]) {
          if (built) return true;
          built = true;
          make(item.id, item.img);
        }
        paint(item, now);
      } catch (e) { if (item.idle) sets[item.id].bad = true; else dead = true; give(item); return false; }
      return true;
    });
    if (shown.length && !raf) raf = requestAnimationFrame(tick);
  }

  function attach(ui) {
    let added = false;
    for (const img of ui.querySelectorAll('.v5-hero img, .p5-stand img')) {
      if (img.closest('.ghost') || shown.some((i) => i.img === img)) continue;
      const found = /assets\/stand\/(\w+)\.png/.exec(img.getAttribute('src') || '');
      const idle = !!found && !!IDLE[found[1]];
      if (!found || (!idle && !WHO[found[1]])) continue;
      if (idle) { if (!(calm && calm.matches) && load(found[1]).bad) continue; }
      else {
        if (dead) continue;
        if (!gl && !setup()) { dead = true; continue; }
      }
      const cv = canvas(1, 1);
      cv.className = 'sway';
      cv.setAttribute('aria-hidden', 'true');
      img.parentNode.appendChild(cv);
      if (idle) img.classList.add('swayed');   // the still one would be the browser's soft shrink: hidden from the first frame
      shown.push({ id: found[1], img: img, cv: cv, idle: idle, key: '', dust: !!img.closest('.v5-hero'), since: performance.now() });
      added = true;
    }
    if (added) { if (raf) cancelAnimationFrame(raf); tick(); }   // drawn before the next paint: no blink when the screen is redrawn
  }

  window.I4STAND = { frame: (id, t) => { if (!IDLE[id]) return null; const set = load(id); if (!set.ready) return null; compose(id, t % IDLE[id].loop); return set.frame; } };

  window.I4STAND.stills = Object.keys(IDLE).map((id) => { load(id); const im = new Image(); im.src = 'assets/stand/' + id + '.png'; return im; });

  const ui = document.getElementById('ui');
  if (!ui || !window.MutationObserver) return;
  new MutationObserver(() => attach(ui)).observe(ui, { childList: true, subtree: true });
  if (calm && calm.addEventListener) calm.addEventListener('change', () => attach(ui));
  attach(ui);
})();
