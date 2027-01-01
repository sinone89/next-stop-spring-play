
export const PRESENT = { sharp: 0.72, minW: 0.8 };   // kernel unit in picture pixels: sharp / ratio, never under minW

export function ratioOf(shown, drawn) { return drawn > 0 ? shown / drawn : 1; }
export function wanted(shown, drawn, low) { const r = ratioOf(shown, drawn); return !low && r > 0.25 && r < 0.999; }
export function kernelFor(ratio) { const w = Math.max(PRESENT.minW, PRESENT.sharp / ratio); return { w: w, n: Math.ceil(2 * w) }; }

export const PACE = { frames: 90, slowMs: 24, windows: 3, gain: 0.85, gapMs: 400 };
export function createPace(k, opt) {
  const P = Object.assign({}, PACE, opt), sizes = [k];
  if (P.steps) sizes.push(...P.steps.filter((s) => s < k)); else for (let n = Math.ceil(k) - 1; n >= 1; n--) sizes.push(n);
  let at = 0, win = [], slow = 0, before = 0, done = false;
  return {
    push(ms) {
      if (done || !(ms > 0) || ms > P.gapMs) return 0;
      if (win.push(ms) < P.frames) return 0;
      const mid = win.sort((a, b) => a - b)[P.frames >> 1]; win = [];
      if (before) {
        slow++;
        if (slow < 2) return 0;   // the first window after a step holds the rebuild
        const helped = mid < before * P.gain; slow = 0;
        if (!helped && P.steps && at < sizes.length - 1) return sizes[++at];
        before = 0;
        if (!helped) { done = true; at = P.steps ? 0 : at - 1; return sizes[at]; }
      }
      if (mid <= P.slowMs) { slow = 0; return 0; }
      if (++slow < P.windows || at >= sizes.length - 1) return 0;
      before = mid; slow = 0;
      return sizes[++at];
    },
  };
}

const VS = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D u;
uniform vec2 stepPx;   // picture pixels per screen pixel
uniform float outH;    // screen canvas height
uniform float w;
uniform int n;
out vec4 o;
float k(float x) {
  x = abs(x) / w;
  if (x < 1.0) return (1.5 * x - 2.5) * x * x + 1.0;
  if (x < 2.0) return ((-0.5 * x + 2.5) * x - 4.0) * x + 2.0;
  return 0.0;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, outH - gl_FragCoord.y) * stepPx - 0.5;
  ivec2 b = ivec2(floor(p)), lim = textureSize(u, 0) - 1;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int j = 1 - n; j <= n; j++) {
    float wy = k(p.y - float(b.y + j));
    for (int i = 1 - n; i <= n; i++) {
      float wt = wy * k(p.x - float(b.x + i));
      sum += wt * texelFetch(u, clamp(b + ivec2(i, j), ivec2(0), lim), 0);
      total += wt;
    }
  }
  vec4 c = clamp(sum / total, 0.0, 1.0);
  o = vec4(min(c.rgb, c.a), c.a);   // premultiplied
}`;

export function createPresent(src, out, onBack, onBlank) {
  let gl = null, loc = null, broken = false, on = false, dw = 0, dh = 0;

  function init() {
    const g = out && out.getContext && out.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!g) return false;
    const prog = g.createProgram();
    for (const [type, code] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const s = g.createShader(type);
      g.shaderSource(s, code); g.compileShader(s); g.attachShader(prog, s);
    }
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
    g.useProgram(prog);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    loc = {};
    for (const name of ['stepPx', 'outH', 'w', 'n']) loc[name] = g.getUniformLocation(prog, name);
    gl = g;
    return true;
  }

  function off() {
    if (!on) return;
    on = false;
    out.style.display = 'none';
    src.style.opacity = '';
  }

  if (src && src.addEventListener && onBlank) src.addEventListener('contextrestored', function () { onBlank(); });

  if (out && out.addEventListener) {
    out.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); off(); gl = null; broken = true; });
    out.addEventListener('webglcontextrestored', function () { broken = false; if (onBack) onBack(); });
  }

  return {
    size(shownW, shownH, low) {
      dw = Math.round(shownW); dh = Math.round(shownH);
      const need = wanted(dw, src.width, low);
      if (need && !gl && !broken) broken = !init();   // tried once
      if (!need || !gl) { off(); return false; }
      if (out.width !== dw || out.height !== dh) { out.width = dw; out.height = dh; }
      on = true;
      out.style.display = 'block';
      src.style.opacity = '0';   // still there for the pointer and the cursor, only not shown
      return true;
    },
    show() {
      if (!on) return;
      const k = kernelFor(ratioOf(dw, src.width));
      gl.viewport(0, 0, dw, dh);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(loc.stepPx, src.width / dw, src.height / dh);
      gl.uniform1f(loc.outH, dh);
      gl.uniform1f(loc.w, k.w);
      gl.uniform1i(loc.n, k.n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    get on() { return on; },
  };
}
