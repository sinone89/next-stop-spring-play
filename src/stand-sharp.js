(function () {
  'use strict';
  const AMOUNT = 0.35;   // sharpen strength
  const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  const FRAG = [
    'precision highp float;',
    'uniform sampler2D pic;',
    'uniform vec2 size, step;',     // source pixels; source pixels for one screen dot
    'uniform float top, amount;',
    'vec4 at(vec2 o) {',
    '  vec2 u = o * step * 0.5, edge = floor(u + 0.5), wide = min(step * 0.5, 1.0);',
    '  vec2 t = clamp((u - edge) / wide + 0.5, 0.0, 1.0);',
    '  return texture2D(pic, (2.0 * edge - 0.5 + t) / size);',
    '}',
    'void main() {',
    '  vec2 o = vec2(gl_FragCoord.x, top - gl_FragCoord.y);',
    '  vec4 c = at(o);',
    '  if (c.a <= 0.0) { gl_FragColor = vec4(0.0); return; }',
    '  vec3 v = c.rgb / c.a, lo = v, hi = v, sum = vec3(0.0);',
    '  float m = 0.0;',
    '  vec4 q;',
    '  q = at(o + vec2(1.0, 0.0)); if (q.a > 0.5) { vec3 z = q.rgb / q.a; sum += z; m += 1.0; lo = min(lo, z); hi = max(hi, z); }',
    '  q = at(o - vec2(1.0, 0.0)); if (q.a > 0.5) { vec3 z = q.rgb / q.a; sum += z; m += 1.0; lo = min(lo, z); hi = max(hi, z); }',
    '  q = at(o + vec2(0.0, 1.0)); if (q.a > 0.5) { vec3 z = q.rgb / q.a; sum += z; m += 1.0; lo = min(lo, z); hi = max(hi, z); }',
    '  q = at(o - vec2(0.0, 1.0)); if (q.a > 0.5) { vec3 z = q.rgb / q.a; sum += z; m += 1.0; lo = min(lo, z); hi = max(hi, z); }',
    '  v = clamp(v + amount * (v * m - sum), lo, hi);',
    '  gl_FragColor = vec4(v * c.a, c.a);',
    '}'
  ].join('\n');

  let glc = null, gl = null, loc = null, dead = false;

  function setup() {
    glc = document.createElement('canvas');
    glc.width = 512; glc.height = 768;
    gl = glc.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false });   // read in the same turn it is drawn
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
    for (const n of ['size', 'step', 'top', 'amount']) loc[n] = gl.getUniformLocation(prog, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    glc.addEventListener('webglcontextlost', () => { gl = null; });   // made again at the next picture
    return true;
  }

  function shrink(source, out, w, h) {
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }   // a new size makes a new canvas inside: only then
    const x = out.getContext('2d');
    x.clearRect(0, 0, w, h);
    const W = source.naturalWidth || source.width, H = source.naturalHeight || source.height;
    try {
      if (!dead && !gl && !setup()) dead = true;
      if (!dead) {
        if (glc.width < w) glc.width = w;
        if (glc.height < h) glc.height = h;
        gl.viewport(0, glc.height - h, w, h);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.uniform2f(loc.size, W, H);
        gl.uniform2f(loc.step, W / w, H / h);
        gl.uniform1f(loc.top, glc.height);
        gl.uniform1f(loc.amount, AMOUNT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!gl.isContextLost()) { x.drawImage(glc, 0, 0, w, h, 0, 0, w, h); return; }
      }
    } catch (e) { dead = true; }
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'low';
    x.drawImage(source, 0, 0, w, h);
  }

  window.I4STAND_SHARP = { shrink: shrink };
})();
