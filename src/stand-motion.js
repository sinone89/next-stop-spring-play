(function () {
  'use strict';
  const LOOP = 6;              // seconds; every wave fits it, so the loop has no jump
  const PAD = 22;              // room around the picture for the sway (picture pixels)
  const RISE = 4.8, LEAN = 2.4;
  const AMP_MAX = 8;           // sway weights are stored as amp / AMP_MAX
  const GREEN = [235, 255, 160], VIOLET = [224, 180, 255], CYAN = [190, 250, 255], AMBER = [255, 214, 150];

  const WHO = {
    hordea: {
      off: 0, breath: [190, 335],
      pony: { root: [172, 38], reach: 150, swing: 9, lift: 5.5,
        area: [[-16, 80], [20, 40], [86, 36], [118, -12], [172, -16], [178, 34], [168, 84], [160, 108], [154, 136], [138, 160], [104, 208], [46, 208], [14, 184], [-16, 160]],
        keep: [[155, 105], [215, 104], [215, 220], [110, 220], [123, 172], [134, 150], [148, 139], [154, 126]] },
      strap: { from: 296, to: 392, swing: 2.4, lift: 9,
        area: [[282, 270], [316, 262], [338, 236], [380, 236], [434, 280], [434, 346], [378, 346], [360, 304], [342, 286], [302, 300], [282, 296]] },
      sway: [
        { g: 1, area: [[192, 116], [216, 108], [232, 150], [232, 169], [210, 166], [193, 142]], from: 112, to: 160, amp: 2.4 },
        { g: 1, area: [[254, 94], [278, 96], [268, 134], [251, 131]], from: 94, to: 128, amp: 1.5 }
      ],
      lamp: { rect: [84, 416, 33, 17], color: GREEN, halo: [200, 255, 120], glow: 46 }
    },
    puncta: {
      off: 1.1, breath: [215, 380],
      sway: [
        { g: 1, area: [[84, 150], [104, 150], [94, 200], [74, 250], [54, 302], [42, 334], [26, 320], [36, 282], [58, 240], [74, 196]], from: 165, to: 310, amp: 3 },
        { g: 2, area: [[192, 292], [214, 298], [220, 340], [202, 356], [194, 330]], from: 295, to: 345, amp: 3 },
        { g: 2, area: [[-4, 262], [34, 270], [46, 320], [42, 366], [8, 366], [-4, 320]], from: 268, to: 330, amp: 1.4 }
      ],
      lamp: { rect: [42, 73, 8, 11], color: VIOLET, glow: 22 }
    },
    ignea: {
      off: 2.3, breath: [170, 320],
      sway: [
        { g: 1, area: [[124, 34], [152, 32], [160, 62], [163, 96], [150, 114], [132, 106], [122, 70]], axis: 'x', from: 166, to: 130, amp: 2.6 },
        { g: 2, area: [[170, 8], [220, 8], [220, 36], [194, 42], [170, 30]], from: 40, to: 14, amp: 3 },
        { g: 2, area: [[143, 326], [157, 326], [157, 346], [143, 346]], from: 328, to: 342, amp: 1.8 }
      ],
      lamp: { rect: [182, 192, 10, 12], color: AMBER, glow: 24 }
    },
    natans: {
      off: 3.4, breath: [190, 340],
      sway: [
        { g: 1, area: [[140, 140], [160, 140], [172, 176], [186, 200], [186, 224], [168, 224], [154, 192], [142, 162]], from: 140, to: 216, amp: 3 },
        { g: 2, area: [[192, 134], [208, 130], [224, 166], [234, 190], [234, 214], [218, 214], [204, 182], [194, 160]], from: 140, to: 208, amp: 2.6 },
        { g: 1, area: [[168, 292], [196, 292], [208, 312], [216, 382], [214, 412], [182, 414], [168, 382], [166, 322]], from: 292, to: 400, amp: 3.4 },
        { g: 2, area: [[262, 196], [306, 214], [314, 262], [302, 332], [270, 332], [258, 290], [256, 244]], from: 210, to: 325, amp: 2 }
      ],
      lamp: { rect: [251, 341, 13, 13], color: CYAN, glow: 24 }
    },
    aparine: {
      off: 4.6, breath: [170, 330],
      sway: [
        { g: 1, area: [[105, 106], [130, 106], [146, 142], [152, 176], [136, 182], [118, 162], [108, 136]], from: 112, to: 176, amp: 2.4 },
        { g: 2, area: [[156, 116], [180, 112], [200, 150], [210, 186], [196, 192], [178, 170], [164, 142]], from: 120, to: 186, amp: 2.4 },
        { g: 2, area: [[228, 176], [300, 150], [338, 440], [262, 446], [240, 340]], from: 165, to: 420, amp: 2.2 },
        { g: 1, area: [[224, 198], [242, 198], [242, 229], [224, 229]], from: 200, to: 225, amp: 3 },
        { g: 1, area: [[227, 284], [245, 284], [245, 311], [227, 311]], from: 286, to: 308, amp: 3 },
        { g: 1, area: [[279, 286], [297, 286], [297, 312], [279, 312]], from: 288, to: 309, amp: 3 },
        { g: 1, area: [[249, 346], [265, 346], [265, 379], [249, 379]], from: 348, to: 376, amp: 2.6 },
        { g: 1, area: [[280, 346], [297, 346], [297, 379], [280, 379]], from: 348, to: 376, amp: 2.6 }
      ]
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
    let pony = null, keep = null, strap = null;
    if (def.pony) { pony = areaMap(W, H, def.pony.area, 5); keep = areaMap(W, H, def.pony.keep, 3); }   // collar and shoulder: the hair must not drag them
    if (def.strap) strap = areaMap(W, H, def.strap.area, 4);
    const sway = (def.sway || []).map((s) => areaMap(W, H, s.area, 3));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, j = i * 4, px = x - PAD, py = y - PAD;
        w1[j] = Math.round(255 * smooth((still - py) / (still - full)));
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
    '  vec2 b = vec2(q.x - lean * sin(TAU * t / 6.0) * br, q.y + rise * (0.5 - 0.5 * cos(a3)) * br);',
    '  vec4 m = at(w1, b), n = at(w2, b);',
    '  vec2 d = vec2(0.0);',
    '  float h = m.g, s = m.b;',
    '  d.x += pony.x * h * (sin(a3 - 2.2 * h - 0.9) + 0.35 * sin(a2 - 3.0 * h));',
    '  d.y += pony.y * h * sin(a3 - 2.2 * h - 2.2);',
    '  d.x += pony.z * s * sin(a3 - 2.5 * s + 1.0);',
    '  d.y += pony.w * s * sin(a3 - 2.5 * s - 0.5);',
    '  d.x += ampMax * (n.r * sin(a3 - 1.5) + n.g * sin(a3 - 3.4));',
    '  vec2 from = b - d;',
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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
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

  let shown = [], raf = 0;

  function paint(item, now) {
    const img = item.img, w = img.offsetWidth, box = img.offsetParent;
    if (!w || !box) return;
    const m = made[item.id], s = w / img.naturalWidth, cw = m.W * s, ch = m.H * s;
    const dense = (box.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth : 1) * (window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(cw * dense)), ph = Math.max(1, Math.round(ch * dense));
    const c = item.cv, st = c.style;
    if (Math.abs(c.width - pw) > 2 || Math.abs(c.height - ph) > 2) { c.width = pw; c.height = ph; }
    st.left = (img.offsetLeft - PAD * s) + 'px'; st.top = (img.offsetTop - PAD * s) + 'px';
    st.width = cw + 'px'; st.height = ch + 'px';
    const t = (now / 1000 + WHO[item.id].off) % LOOP, x = c.getContext('2d'), k = c.width / m.W;
    warp(item.id, t);
    x.clearRect(0, 0, c.width, c.height);
    if (item.dust) dust(x, m, k, t, false);
    x.imageSmoothingQuality = 'high';   // the same soft shrink the still picture gets
    x.drawImage(glc, 0, 0, m.W, m.H, 0, 0, c.width, c.height);
    if (item.dust) dust(x, m, k, t, true);
    img.classList.add('swayed');
  }

  function give(item) {   // this one stays still
    item.cv.remove();
    item.img.classList.remove('swayed');
  }
  function stop() {
    shown.forEach(give);
    shown = [];
  }

  function tick() {
    raf = 0;
    const now = performance.now();
    let built = false;   // making the maps takes a moment: one person a frame
    shown = shown.filter((item) => {
      if (!item.img.isConnected) return false;
      if (!item.img.complete || !item.img.naturalWidth) return true;
      try {
        if (!made[item.id]) {
          if (built) return true;
          built = true;
          make(item.id, item.img);
        }
        paint(item, now);
      } catch (e) { dead = true; give(item); return false; }
      return true;
    });
    if (shown.length && !raf) raf = requestAnimationFrame(tick);
  }

  function attach(ui) {
    if (dead) return;
    let added = false;
    for (const img of ui.querySelectorAll('.v5-hero img, .p5-stand img')) {
      if (img.closest('.ghost') || shown.some((i) => i.img === img)) continue;
      const found = /assets\/stand\/(\w+)\.png/.exec(img.getAttribute('src') || '');
      if (!found || !WHO[found[1]]) continue;
      if (!gl && !setup()) { dead = true; return; }
      const cv = canvas(1, 1);
      cv.className = 'sway';
      cv.setAttribute('aria-hidden', 'true');
      img.parentNode.appendChild(cv);
      shown.push({ id: found[1], img: img, cv: cv, dust: !!img.closest('.v5-hero') });
      added = true;
    }
    if (added) { if (raf) cancelAnimationFrame(raf); tick(); }   // drawn before the next paint: no blink when the screen is redrawn
  }

  const ui = document.getElementById('ui');
  if (!ui || !window.MutationObserver) return;
  new MutationObserver(() => attach(ui)).observe(ui, { childList: true, subtree: true });
  attach(ui);
})();
