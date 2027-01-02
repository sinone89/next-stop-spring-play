
export const CAM = { d: 900, groundY: 600, railY: 551, bankY: 560, railScreen: 520, deckScreen: 470, hz: 330 };
export const HZ_MIN = 230, HZ_MAX = 420;

export function geo(hz) {
  const d = CAM.d, s = (z) => d / (d + z);
  const zRail = d * ((CAM.railY - hz) / (CAM.railScreen - hz) - 1);   // the near rail top shows at screen y 520
  const zNear = zRail + 6, zPeople = zNear + 16, zFar = zNear + 130, zFarRail = zRail + 100;
  const deckY = hz + (CAM.deckScreen - hz) / s(zPeople);               // world height of the deck: feet at screen y 470
  const rowZ = (sy) => d * ((CAM.groundY - hz) / (sy - hz) - 1);       // depth of the ground point seen at screen y
  const scr = (X, Y, z) => [640 + (X - 640) * s(z), hz + (Y - hz) * s(z)];
  const world = (sx, sy, z) => [640 + (sx - 640) / s(z), hz + (sy - hz) / s(z), z];
  return { hz, d, s, zRail, zNear, zPeople, zFar, zFarRail, deckY, rowZ, scr, world };
}

import * as ART from './hd3dart.js?v=0.21';
import * as ST from './hd3dstation.js?v=0.21';
import * as TNM from './hd3dtunnelmesh.js?v=0.21';
import * as VA from './hd3dvault.js?v=0.21';
import * as HUBC from './hd3dhub.js?v=0.21';
import * as WM from './hd3dwarm.js?v=0.21';
import { SIDE } from './sidetrack.js';
import { A as PICS } from './art.js?v=0.21';
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const SUN = norm([-0.74, -0.46, 0.42]);   // towards the light: low, from the left and behind -> shadows run right and toward the viewer
const LOOK = {
  warm: { sunDir: norm([0.72, -0.50, -0.46]), rimRight: true, amb: [0.66, 0.70, 0.66], sun: [0.52, 0.43, 0.22], skyTop: [1, 1, 1], skyLow: [1, 1, 1], cool: [0.86, 0.94, 0.78], dusk: 0, side: 0.9, orb: [1.0, 0.86, 0.45], orbK: 0, dof: [1200, 5200, 0.6], deep: [0, 0, 0], deepK: 0,
    haze: [0.72, 0.70, 0.46], haze2: [0.82, 0.77, 0.52], fog: 0.5, fogR: [800, 5200, 0.62], far: 0.6,
    meadow: true, ground: [100, 102, 68], bank: [104, 94, 74], sky: { bands: false } },
  home: { sunDir: SUN, amb: [0.60, 0.57, 0.68], sun: [0.66, 0.46, 0.27], skyTop: [0.82, 0.82, 0.98], skyLow: [1.10, 0.80, 0.60], cool: [0.88, 0.80, 0.80], dusk: 1, side: 1, orb: [1.0, 0.62, 0.30], orbK: 0.22, orbR: 1.9, dof: [1000, 5200, 0.7], sky: { glow: true }, accent: 'ash', deep: [0, 0, 0], deepK: 0 },
  storm: { trainK: [0.84, 0.85, 0.87], sunDir: norm([-0.28, -0.80, -0.53]),amb: [0.64, 0.68, 0.78], sun: [0.64, 0.58, 0.46], skyTop: [0.90, 1.02, 1.18], skyLow: [1.02, 1.05, 1.08], cool: [0.80, 0.88, 1.16], dusk: 0, side: 0.6, orb: [1.0, 0.96, 0.86], orbK: 0, deep: [0.34, 0.40, 0.58], deepK: 0.6,
    haze: [0.56, 0.51, 0.62], haze2: [0.74, 0.64, 0.66], fog: 0.24, far: 0.36, canyon: true },
  sand: { sunDir: norm([-0.48, -0.82, -0.31]), amb: [0.70, 0.66, 0.63], sun: [0.52, 0.45, 0.32], skyTop: [1, 1, 1], skyLow: [1, 1, 1], cool: [0.90, 0.84, 0.80], dusk: 0, side: 0.5, orb: [1.0, 0.94, 0.74], orbK: 0, dof: [1000, 5200, 0.7], deep: [0, 0, 0], deepK: 0,
    haze: [0.60, 0.51, 0.35], haze2: [0.68, 0.59, 0.42], fog: 0.9, fogR: [240, 3600, 0.8], far: 0.8,
    sand: true, ground: [94, 88, 72], sky: { dust: ['#6d6046', '#b5a272'], bands: false, farAlpha: 0.28 } },
  star: { sunDir: norm([-0.22, -0.86, -0.46]), amb: [0.60, 0.62, 0.76], sun: [0.22, 0.27, 0.42], skyTop: [1, 1, 1], skyLow: [1, 1, 1], cool: [0.70, 0.74, 0.92], dusk: 0, side: 0.4, orb: [0.70, 0.76, 1.0], orbK: 0, dof: [1200, 5200, 0.5], deep: [0, 0, 0], deepK: 0,
    haze: [0.11, 0.12, 0.20], haze2: [0.13, 0.15, 0.25], fog: 0.55, fogR: [500, 3600, 0.8], far: 0.7,
    tunnel: true, ground: [70, 66, 70], sky: { bands: false } },
  vault: { ground: [92, 80, 78], slab: 1, sunDir: norm([-0.28, -0.62, -0.73]), amb: [0.66, 0.58, 0.60], sun: [0.24, 0.19, 0.17], skyTop: [1, 1, 1], skyLow: [1, 1, 1], cool: [0.82, 0.76, 0.84], dusk: 0, side: 0.5, orb: [1.0, 0.8, 0.5], orbK: 0, dof: [1400, 5200, 0.4], deep: [0, 0, 0], deepK: 0,
    haze: [0.10, 0.07, 0.08], haze2: [0.10, 0.07, 0.08], fog: 0.4, fogR: [700, 3600, 0.6], far: 0.7,
    ground: [62, 52, 48], sky: { bands: false } },
};
LOOK.dawn = Object.assign({}, LOOK.warm, { sunDir: norm([0.72, -0.50, -0.46]), rimRight: true, amb: [0.68, 0.68, 0.74], sun: [0.54, 0.38, 0.26], cool: [0.86, 0.90, 0.88], orb: [1.0, 0.78, 0.58], haze: [0.74, 0.66, 0.60], haze2: [0.86, 0.76, 0.66] });
export const zoneLook = (zid) => LOOK[zid] || LOOK.home;
export const canyonSky = (...a) => ART.canyonSky(...a);
const valleyMade = new Map();
const valleyKey = (p) => 'valley|' + p.lv + ':' + p.dry + ':' + (p.dawn ? 1 : 0);
export const valleyBackdrop = (p) => valleyMade.get(valleyKey(p)) || WM.valleyBackdrop(p);

const VS = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv; layout(location=3) in vec3 a_col;
uniform vec3 u_off, u_scl, u_rot, u_view, u_sway; uniform float u_d, u_hz; uniform vec2 u_zmap; uniform bool u_screen;
out vec3 v_world, v_nrm, v_col; out vec2 v_uv;
void main() {
  v_uv = a_uv; v_col = a_col;
  if (u_screen) {   // full-screen quad (sky): positions are screen px
    vec2 p = a_pos.xy * u_view.x + u_view.yz;
    v_world = vec3(a_pos.xy, 0.0); v_nrm = vec3(0.0);
    gl_Position = vec4(p.x / 640.0 - 1.0, 1.0 - p.y / 360.0, 0.0, 1.0); return;
  }
  vec3 p = a_pos;
  if (u_rot.x != 0.0) { vec2 q = p.xy - u_rot.yz; float c = cos(u_rot.x), s = sin(u_rot.x); p.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + u_rot.yz; }
  if (u_sway.x > 0.0) {   // wind: 0 = grass tips, 1 = rag tops, 2 = wires (a_uv.x holds how far from a pole)
    if (u_sway.z > 1.5) p.y += u_sway.x * a_uv.x * sin(u_sway.y + a_pos.x * 0.004 + a_pos.z * 0.013);
    else if (u_sway.z > 0.5 ? a_pos.y < 590.0 : a_uv.y == 0.0) p.x += floor(u_sway.x * sin(u_sway.y + a_pos.x * 0.045 + a_pos.z * 0.09) + 0.5);   // whole px
  }
  p = p * u_scl + u_off; v_world = p; v_nrm = a_nrm * sign(u_scl);
  float w = (u_d + p.z) / u_d;
  float cx = (p.x - 640.0) / 640.0, cy = w - (u_hz * w + p.y - u_hz) / 360.0;
  float a = u_view.x;
  gl_Position = vec4(a * cx + (a - 1.0 + u_view.y / 640.0) * w, a * cy + (1.0 - a - u_view.z / 360.0) * w, u_zmap.x * w + u_zmap.y, w);
}`;

const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 v_world, v_nrm, v_col; in vec2 v_uv;
uniform sampler2D u_tex; uniform sampler2DShadow u_shadow; uniform mat4 u_light;
uniform int u_mode; uniform bool u_useTex, u_ground; uniform vec3 u_haze, u_tint, u_sunDir, u_amb, u_sun, u_skyTop, u_skyLow;
uniform vec3 u_scroll, u_haze2; uniform vec2 u_texel; uniform float u_shadowK, u_hz, u_fogK;
uniform sampler2DShadow u_shadow2; uniform mat4 u_light2;
uniform vec3 u_cool, u_deep; uniform float u_dusk, u_side, u_flip, u_deepK, u_far;
uniform float u_sand, u_bare, u_calm; uniform vec3 u_fogR;
uniform vec4 u_rim;
uniform float u_mist;   // title screen: the one big ruin steps back into the dust
uniform float u_contrast; uniform vec4 u_lp[8]; uniform vec3 u_lc[8]; uniform int u_nl;   // point lights: xyz + reach, colour
out vec4 o;
uniform vec4 u_door;   // leaving the long tunnel: centre x, door x from the centre, door foot y, horizon y (canvas px from below); off when x == 0
void doorCut() {       // the inside ground starts at the door on a slant toward the viewer and comes in over four dot cells
  float c = u_door.x / 80.0, y = min(gl_FragCoord.y, u_door.z);
  float k = floor((gl_FragCoord.x - u_door.x - u_door.y * (y - u_door.w) / (u_door.z - u_door.w)) / c) + 1.0;
  vec2 q = floor(gl_FragCoord.xy / (c * 0.5));
  if (k < 4.0 && mod(q.x + 2.0 * q.y, 4.0) >= k) discard;
}
bool inside(vec3 q) { return q.x > 0.002 && q.x < 0.998 && q.y > 0.002 && q.y < 0.998; }
float pcf(sampler2DShadow m, vec3 q) {
  float t = 1.0 / float(textureSize(m, 0).x), s = 0.0; vec2 j0 = vec2(0.0);
  if (max(u_dusk, u_sand) > 0.5 && (u_ground || (v_nrm.y < -0.9 && v_world.y > 520.0))) {   // soft, dot-dithered shadow edges on the ground
    vec2 c = floor(vec2(v_world.x, v_world.z) / 3.0);
    j0 = (fract(sin(vec2(dot(c, vec2(12.9898, 78.233)), dot(c, vec2(39.346, 11.135)))) * 43758.5453) - 0.5) * 5.0 * t; t *= 6.0;
  }
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(m, vec3(q.xy + j0 + vec2(i, j) * t, q.z - 0.0022));
  return mix(1.0, s / 9.0, u_shadowK);
}
float shade() {   // a sharp map around the train, a second one for the far rows
  vec3 q = (u_light * vec4(v_world, 1.0)).xyz * 0.5 + 0.5;
  if (inside(q)) return pcf(u_shadow, q);
  q = (u_light2 * vec4(v_world, 1.0)).xyz * 0.5 + 0.5;
  return inside(q) ? pcf(u_shadow2, q) : 1.0;
}
float h2(vec2 p, float per) { p.x = mod(p.x, per); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i, per), h2(i + vec2(1, 0), per), f.x), mix(h2(i + vec2(0, 1), per), h2(i + vec2(1, 1), per), f.x), f.y);
}
vec3 patches(vec2 g) {   // x: wet earth, y: ash, z: dry grass (0 or 1, never two at once)
  vec2 q = floor((g + (vec2(vnoise(g / vec2(40.0, 30.0), 2560.0), vnoise(g / vec2(50.0, 36.0) + 5.1, 2048.0)) - 0.5) * 46.0) / 4.0) * 4.0;   // ragged, dot-sized edges
  float dz = u_dusk > 0.5 ? (h2(floor(g / vec2(3.0, 5.0)), 34133.0) - 0.5) * 0.17 : 0.0;   // ash field: the rim of a patch breaks up into dots
  float wet = step(0.60, vnoise(q / vec2(320.0, 170.0), 320.0) + dz);
  float ash = step(0.54, vnoise(q / vec2(256.0, 120.0) + 11.7, 400.0) + dz) * (1.0 - wet);
  float dry = step(0.52, vnoise(q / vec2(200.0, 100.0) + 23.1, 512.0) + dz) * (1.0 - wet) * (1.0 - ash);
  return vec3(wet, ash, dry);
}
vec3 soil(vec3 c, vec2 g) {   // g: ground-fixed x, depth
  float n1 = vnoise(g / vec2(640.0, 420.0), 160.0);
  float walk = smoothstep(-90.0, -40.0, g.y) * (1.0 - smoothstep(110.0, 170.0, g.y));
  vec3 base = c * mix(vec3(0.88, 0.82, 0.82), vec3(1.10, 1.06, 1.01), smoothstep(0.30, 0.70, n1));
  if (max(max(u_sand, u_calm), u_bare) > 0.5) return base;   // desert, valley and tunnel floors are painted whole: no wet earth, ash or straw patches
  vec3 m = patches(g) * vec3(1.0 - 0.6 * u_bare, 1.0 - 0.45 * u_bare, 1.0 - u_bare);   // bare: a tunnel floor grows nothing
  float lum = dot(base, vec3(0.3, 0.5, 0.2)), dot3 = h2(floor(g / vec2(3.0, 5.0)), 34133.0);
  vec3 r = base;
  r = mix(r, base * vec3(0.58, 0.56, 0.58), m.x);                                  // wet: dark
  r = mix(r, vec3(lum) * (u_dusk > 0.5 ? vec3(1.20, 1.18, 1.17) : vec3(1.42, 1.38, 1.32)) * (dot3 > 0.90 ? 1.25 : 1.0), m.y);   // ash: pale grey flecks
  r = mix(r, base * (u_dusk > 0.5 ? vec3(1.20, 1.10, 0.82) : vec3(1.42, 1.22, 0.70)) * (dot3 > 0.80 ? 1.30 : dot3 < 0.18 ? 0.70 : 1.0), m.z);   // dry grass
  float any = max(m.x, max(m.y, m.z)), sunward = dot(patches(g + vec2(-9.0, 9.0)), vec3(1.0));
  if (any > 0.5 && sunward < 0.5) r *= u_dusk > 0.5 ? 1.12 : 1.28;                       // one step brighter on the side facing the sun
  return mix(r, base, walk * 0.72);
}
void main() {
  if (u_door.x > 0.0) doorCut();
  if (u_mode == 3) { vec4 c = texture(u_tex, v_uv); o = vec4(c.rgb * mix(u_skyTop, u_skyLow, clamp(v_world.y / u_hz, 0.0, 1.0)), 1.0); return; }
  if (u_mode == 8) { o = texture(u_tex, v_uv) * v_col.r; return; }   // the place just left, melting into the new one (drawOldPlace)
  if (u_mode == 5) { vec4 c = texture(u_tex, v_uv); if (c.a < 0.5) discard; o = vec4(c.rgb / c.a * v_col, 1.0); return; }   // vault train cars: their own colours, shade per face
  if (u_mode == 6 || u_mode == 7) {   // title cars: the front takes the boards' colour (the same as the 2D car), roof and end walls a step darker
    if (u_mode == 7 && v_col.r >= 1.7) { o = vec4(v_col - (v_col.r >= 2.9 ? 3.0 : 1.0), 1.0); return; }   // lamp glass shines by itself
    vec4 c = texture(u_tex, v_uv); if (c.a < 0.5) discard;
    vec3 k = c.rgb / c.a * u_tint * (u_mode == 7 ? v_col : vec3(1.0));   // 7: the tail car, whose meshes carry their own colours
    float lu = dot(k, vec3(0.30, 0.55, 0.15));
    k = mix(k, k * vec3(1.14, 1.03, 0.90), u_dusk);
    k = mix(k, lu * vec3(1.24, 1.04, 0.88), 0.14 * u_dusk);
    if (u_mode == 7 && v_nrm.y < -0.9) k *= mix(0.66, 1.0, shade());   // the deck keeps the shadows the cargo and seat cast on it
    o = vec4(k * (v_nrm.z < -0.9 ? 1.0 : v_nrm.y < -0.5 ? 0.9 : 0.72), 1.0); return;
  }
  if (u_mode == 4) { o = texture(u_tex, v_uv) * (1.0 - 0.6 * smoothstep(900.0, 2600.0, v_world.z)); return; }   // soft contact shadows
  if (u_mode == 1 || u_mode == 2) {   // boards: premultiplied 2D drawings
    vec4 c = texture(u_tex, v_uv); if (c.a < 0.01) discard;
    if (u_mode == 1) {
      c.rgb *= u_tint;
      float lu = dot(c.rgb, vec3(0.30, 0.55, 0.15));
      c.rgb = mix(c.rgb, c.rgb * vec3(1.14, 1.03, 0.90), u_dusk);
      c.rgb = mix(c.rgb, lu * vec3(1.24, 1.04, 0.88), 0.14 * u_dusk);
      if (c.a > 0.9 && texture(u_tex, v_uv - u_texel).a < 0.3) c.rgb += u_rim.a > 0.5 ? u_rim.rgb : mix(vec3(0.20, 0.12, 0.05), vec3(0.46, 0.27, 0.10), u_dusk);   // 1 px rim on the sun side
      else if (c.a > 0.9 && u_dusk > 0.5 && texture(u_tex, v_uv + u_texel * vec2(0.8, 1.0)).a < 0.3) c.rgb *= 0.55;   // thin dark line on the other side
    }
    o = c; return;
  }
  vec4 base;
  if (u_ground) {   // world-mapped painting that flows with the train; far rows are shifted so it never lines up with itself
    vec2 uv = vec2((v_world.x - u_scroll.x) / u_scroll.y + floor(v_world.z / u_scroll.z) * 0.37, v_world.z / u_scroll.z);
    base = texture(u_tex, uv);
    float walk = smoothstep(-90.0, -40.0, v_world.z) * (1.0 - smoothstep(110.0, 170.0, v_world.z));   // enemies walk here: quieter
    base.rgb = mix(base.rgb, texture(u_tex, uv, 10.0).rgb, 0.5 * walk) * v_col;
    base.rgb = soil(base.rgb, vec2(v_world.x - u_scroll.x, v_world.z));
    base.a = 1.0;
  } else if (u_useTex) { vec4 c = texture(u_tex, v_uv); if (c.a < 0.5) discard; base = vec4(c.rgb / c.a * v_col, 1.0); }
  else base = vec4(v_col, 1.0);
  float ndl = max(dot(v_nrm, u_sunDir), 0.0);
  float sh = shade();
  if (u_deepK > 0.0 && v_world.y > 606.0) sh = 1.0;   // under the walkway: no stray cast shadows on the piers
  if (u_ground) base.rgb *= 1.3;   // the ground is lifted so dark enemies and their shadows read
  float up = step(0.9, -v_nrm.y);   // upward faces (deck, roofs) show cast shadows strongly
  float a = u_ground ? mix(0.62, 1.0, sh) : mix(1.12 - 0.44 * up, 1.12, sh);
  vec3 cool = mix(u_cool, vec3(1.0), ndl > 0.001 ? sh : max(-v_nrm.z, 0.0));
  a *= 1.0 - 0.18 * u_side * u_contrast * max(v_nrm.x * u_flip, 0.0);   // the side away from the low sun
  float back = u_dusk * u_contrast * (u_ground ? 0.0 : smoothstep(300.0, 400.0, v_world.z)), fr = max(-v_nrm.z, 0.0);
  a *= 1.0 - 0.34 * back * fr;
  cool *= mix(vec3(1.0), vec3(0.90, 0.97, 1.16), back * fr);   // and that shade stays a little blue-grey, so the screen is not all one brown
  vec3 sun = u_sun * mix(0.6, 1.0, u_contrast) * (1.0 + 0.75 * back * (1.0 - fr));
  vec3 rgb = base.rgb * u_tint * (u_amb * a * cool * mix(1.18, 1.0, u_contrast) + sun * (ndl * sh * 1.25 + fr * mix(0.28, 0.06, back)));
  if (!u_ground) rgb -= max(rgb - 0.74, vec3(0.0)) * (0.65 * u_dusk);   // dead branches and car roofs never burn out white
  rgb *= 1.0 - 0.10 * u_dusk * float(u_ground) * smoothstep(-90.0, -40.0, v_world.z) * (1.0 - smoothstep(110.0, 170.0, v_world.z));   // a shade darker where enemies walk
  vec3 dusk = dot(rgb, vec3(0.30, 0.55, 0.15)) * mix(vec3(1.20, 0.82, 0.60), vec3(1.00, 0.88, 0.84), back * fr) * (1.0 + 0.45 * ndl * sh - 0.14);
  rgb = mix(rgb, dusk, u_dusk * u_contrast * 0.75 * smoothstep(260.0, 560.0, v_world.z));
  float leaf = (u_useTex && !u_ground && base.g >= base.r * 0.97 && base.g > base.b * 1.35 && dot(base.rgb, vec3(0.30, 0.55, 0.15)) < 0.70) ? 1.0 : 0.0;
  for (int i = 0; i < u_nl; i++) {
    vec3 L = u_lp[i].xyz - v_world; float dist = max(length(L), 1.0), att = clamp(1.0 - dist / u_lp[i].w, 0.0, 1.0);
    vec3 lc = mix(u_lc[i], dot(u_lc[i], vec3(0.333)) * vec3(0.56, 0.90, 0.82), leaf);
    rgb += (base.rgb + 0.06 * (1.0 - leaf)) * lc * att * att * (0.45 + 0.55 * max(dot(v_nrm, L / dist), 0.0));
  }
  if (v_col.r >= 1.7) rgb = v_col - 1.0;   // lamp glass shines by itself (given as colour + 1)
  if (v_col.r >= 2.9) rgb = v_col - 3.0;   // colour + 3: self-lit too, for the dim ones (water, a dark shaft, leaves behind glass)
  if (v_col.r >= 4.9) rgb = base.rgb / max(v_col, vec3(0.001)) * (v_col - 5.0);   // colour + 5: a lit picture
  rgb = mix(rgb, u_deep, u_deepK * smoothstep(820.0, 1300.0, v_world.y));   // down in the gorge the air thickens
  float f = u_fogK * pow(clamp((v_world.z - u_fogR.x) / u_fogR.y, 0.0, 1.0), u_fogR.z);
  vec3 col = mix(mix(rgb, u_haze, f), u_haze2, u_far * smoothstep(2600.0, 14000.0, v_world.z));
  if (u_mist > 0.0) {   // more air in front of it, and a little low sun on the edges that face left
    col = mix(col, u_haze * 1.06, u_mist);
    if (u_useTex) {
      float dx = 1.0 / float(textureSize(u_tex, 0).x);
      float e = texture(u_tex, v_uv - vec2(3.0 * dx, 0.0)).a < 0.5 ? 1.0 : texture(u_tex, v_uv - vec2(8.0 * dx, 0.0)).a < 0.5 ? 0.45 : 0.0;
      col += vec3(0.19, 0.11, 0.045) * e;
    }
  }
  o = vec4(col, 1.0);
}`;

const SVS = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv;
uniform vec3 u_off, u_scl, u_rot; uniform mat4 u_light; out vec2 v_uv;
void main() {
  vec3 p = a_pos; v_uv = a_uv;
  if (u_rot.x != 0.0) { vec2 q = p.xy - u_rot.yz; float c = cos(u_rot.x), s = sin(u_rot.x); p.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + u_rot.yz; }
  gl_Position = u_light * vec4(p * u_scl + u_off, 1.0);
}`;
const SFS = `#version 300 es
precision highp float; in vec2 v_uv; uniform sampler2D u_tex; uniform bool u_useTex;
void main() { if (u_useTex && texture(u_tex, v_uv).a < 0.5) discard; }`;

class Builder {
  constructor() { this.a = []; }
  quad(p, n, uv, col) {   // p: 4 corners in order, uv: 4 pairs or null
    const c = col || [1, 1, 1];
    for (const i of [0, 1, 2, 0, 2, 3]) this.a.push(p[i][0], p[i][1], p[i][2], n[0], n[1], n[2], uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, c[0], c[1], c[2]);
  }
  box(x0, x1, y0, y1, z0, z1, col, topCol) {   // faces the camera can see: front, top, left, right
    this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], null, col);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [0, -1, 0], null, topCol || col);
    this.quad([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [-1, 0, 0], null, col);
    this.quad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], null, col);
  }
}

let gl = null, cvs = null, prog = null, sprog = null, U = null, SU = null;
let shadowFb = null, shadowTex = null, anisoExt = null;
const cost = { smap: 2048, samples: 4, world: 1, front: true };
export function tune(o) {
  const was = cost.smap; Object.assign(cost, o);
  if (gl && cost.smap !== was) { for (const t of [shadowTex, shadowTex2]) gl.deleteTexture(t); for (const f of [shadowFb, shadowFb2]) gl.deleteFramebuffer(f); [shadowTex, shadowFb] = depthMap(); [shadowTex2, shadowFb2] = depthMap(); }
  return cost;
}
function depthMap() {
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, cost.smap, cost.smap, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return [tex, fb];
}
const texCache = new Map(), layerCache = new Map();
let modelCache = new WeakMap();
let shadowFb2 = null, shadowTex2 = null, bankFrontTex = null, groundAvg = [120, 105, 95];
let smallTex = null, white = null, built = { key: '' }, laneSet = 4, propsKey = '', propLanes = null, grassTex = null, bankTex = null, plankTex = null, groundTex = null, groundSrc = null, groundAsh = 0;
export const stats = { draws: 0, tris: 0, ms: 0 };
let lost = false;

const PVS = `#version 300 es
void main() { gl_Position = vec4(float((gl_VertexID << 1) & 2) * 2.0 - 1.0, float(gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

const BVS = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv;
uniform vec3 u_view; uniform float u_d, u_hz; out vec2 v_uv;
void main() {
  v_uv = a_uv;
  float w = (u_d + a_pos.z) / u_d, a = u_view.x;
  float cx = (a_pos.x - 640.0) / 640.0, cy = w - (u_hz * w + a_pos.y - u_hz) / 360.0;
  gl_Position = vec4(a * cx + (a - 1.0 + u_view.y / 640.0) * w, a * cy + (1.0 - a - u_view.z / 360.0) * w, 0.0, w);
}`;
const BFS = `#version 300 es
precision highp float;
in vec2 v_uv; uniform sampler2D u_tex; uniform bool u_lit; uniform vec3 u_tint; uniform vec2 u_texel; uniform float u_dusk, u_rimY; uniform vec4 u_rim; out vec4 o;
void main() {
  vec4 c = textureLod(u_tex, v_uv, 0.0); if (c.a < 0.01) discard;
  if (u_lit) {
    c.rgb *= u_tint;
    float lu = dot(c.rgb, vec3(0.30, 0.55, 0.15));
    c.rgb = mix(c.rgb, c.rgb * vec3(1.14, 1.03, 0.90), u_dusk);
    c.rgb = mix(c.rgb, lu * vec3(1.24, 1.04, 0.88), 0.14 * u_dusk);
    if (c.a > 0.9) {
      if (v_uv.y < u_rimY && textureLod(u_tex, v_uv - u_texel, 0.0).a < 0.3) c.rgb += u_rim.a > 0.5 ? u_rim.rgb : mix(vec3(0.20, 0.12, 0.05), vec3(0.46, 0.27, 0.10), u_dusk);
      else if (u_dusk > 0.5 && textureLod(u_tex, v_uv + u_texel * vec2(0.8, 1.0), 0.0).a < 0.3) c.rgb *= 0.55;
    }
  }
  o = c;
}`;
const PFS = `#version 300 es
precision highp float;
uniform sampler2D u_c, u_dz; uniform vec2 u_size, u_zmap; uniform float u_r, u_d, u_k, u_time, u_dof, u_dust; uniform vec3 u_dofR;
uniform int u_front, u_nb; uniform vec4 u_bp[10]; uniform vec3 u_bc[10];
out vec4 o;
float zAt(vec2 p) { float dz = texelFetch(u_dz, ivec2(p * u_r), 0).r; return dz > 0.99999 ? -1.0e9 : (u_zmap.y / (2.0 * dz - 1.0 - u_zmap.x) - 1.0) * u_d; }
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 blur(vec2 p, float r, float z) {
  vec4 sum = texture(u_c, p / u_size) * 2.0; float w = 2.0;
  for (int i = 0; i < 12; i++) {
    float an = float(i) * 0.5236, rr = r * (i % 2 == 0 ? 1.0 : 0.55);
    vec2 q = p + vec2(cos(an), sin(an)) * rr;
    if (u_front == 0 && zAt(q) < z * 0.7) continue;   // a sharp near thing does not bleed into the soft distance
    sum += texture(u_c, q / u_size); w += 1.0;
  }
  return sum / w;
}
void main() {
  vec2 p = gl_FragCoord.xy;
  if (u_front == 1) { o = blur(p, 1.7 * u_k, 0.0); return; }   // the props right in front of the lens
  float z = zAt(p), far = u_dof * u_dofR.z * smoothstep(u_dofR.x, u_dofR.y, z);
  vec3 c = far > 0.05 ? blur(p, 2.2 * u_k * far, z).rgb : texture(u_c, p / u_size).rgb;
  vec2 s = vec2(p.x, u_size.y - p.y) / u_k;   // logical screen px
  for (int i = 0; i < u_nb; i++) { float d = length(s - u_bp[i].xy) / u_bp[i].z; c += u_bc[i] * exp(-d * d * 3.5) * (1.0 - c * 0.6); }
  if (u_dust > 0.0) {   // a few motes drifting with the wind, one per cell at most
    vec2 q = s + vec2(u_time * 0.45, sin(u_time * 0.004 + s.x * 0.01) * 9.0), cell = floor(q / 74.0);
    float n = hh(cell);
    if (n > 0.55) {
      vec2 at = (cell + vec2(hh(cell + 7.1), hh(cell + 3.7))) * 74.0;
      vec2 dd = abs(floor(q) - floor(at));
      if (max(dd.x, dd.y) < (n > 0.93 ? 2.0 : 1.0)) c += vec3(0.42, 0.30, 0.18) * u_dust * smoothstep(120.0, 250.0, s.y);
    }
    vec2 v = (p / u_size - 0.5) * 2.0;
    c *= 1.0 - 0.26 * u_dust * smoothstep(0.75, 1.40, length(v));   // soft darkening at the edge
  }
  o = vec4(c, 1.0);
}`;

let pprog = null, PU = null, rt = null, bprog = null, BU = null;
function targets(w, h) {   // a multisampled target for the world, resolved into textures the finishing pass reads
  const n = Math.min(cost.samples, gl.getParameter(gl.MAX_SAMPLES));
  if (rt && rt.w === w && rt.h === h && rt.n === n) return rt;
  if (rt) { for (const fb of [rt.ms, rt.one]) gl.deleteFramebuffer(fb); for (const rb of rt.rb) gl.deleteRenderbuffer(rb); gl.deleteTexture(rt.color); gl.deleteTexture(rt.depth); }
  const rbuf = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
  const tbuf = (fmt, at, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0); return t;
  };
  gl.activeTexture(gl.TEXTURE0);
  const ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  const rb = [rbuf(gl.RGBA8, gl.COLOR_ATTACHMENT0), rbuf(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)];
  const one = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, one);
  const color = tbuf(gl.RGBA8, gl.COLOR_ATTACHMENT0, gl.LINEAR), depth = tbuf(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  rt = { w, h, n, ms, one, rb, color, depth };
  return rt;
}
function finish(T, front) {   // resolve the multisampled target and draw it on the screen through the finishing shader
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.one);
  gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, front ? gl.COLOR_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(pprog); gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.depth);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.color);
  gl.uniform1i(PU.u_c, 0); gl.uniform1i(PU.u_dz, 1); gl.uniform1i(PU.u_front, front ? 1 : 0); gl.uniform2f(PU.u_size, cvs.width, cvs.height); gl.uniform1f(PU.u_r, T.w / cvs.width); gl.viewport(0, 0, cvs.width, cvs.height);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  if (front) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
}

function compile(vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('hd3d shader: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('hd3d link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return [p, u];
}

export function init() {
  if (gl) return !lost;
  if (lost) return false;
  try {
    cvs = document.createElement('canvas'); cvs.width = 1280; cvs.height = 720;
    gl = cvs.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) { lost = true; return false; }
    cvs.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    cvs.addEventListener('webglcontextrestored', () => { try { forget(); setup(); lost = false; } catch (err) { console.error(err); } });
    setup();
    return true;
  } catch (err) { console.error(err); gl = null; lost = true; return false; }
}
function setup() {   // what every later picture leans on: the programs, the shadow maps, the white dot
  [prog, U] = compile(VS, FS); [sprog, SU] = compile(SVS, SFS); [bprog, BU] = compile(BVS, BFS); [pprog, PU] = compile(PVS, PFS);
  anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
  [shadowTex, shadowFb] = depthMap(); [shadowTex2, shadowFb2] = depthMap();
  white = canvasTex(canvas(1, 1, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 1, 1); }));
}
function forget() {
  rt = white = dyn = null;
  smallTex = bankTex = plankTex = groundTex = grassTex = bankFrontTex = groundSrc = null;
  floorTex = rockTex = dustTex = walkTex = roadTex = spanTex = mistTex = wreckTex = ragTex = hazeTex = null;
  gravel = parkTex = tunKit = contactTex = contactMesh = dockM = sigM = vaultKept = propLanes = oldPlace = null;
  built = { key: '' }; wires = { key: '' }; propsKey = '';
  for (const m of [texCache, ruinMeshes, boardMeshes, ledgeArt]) m.clear();
  modelCache = new WeakMap(); modelCacheR = new WeakMap();
  cliffTex.length = duneTex.length = boardSets.length = 0;
  for (const k of Object.keys(meadowTex)) delete meadowTex[k];
  for (const l of layerCache.values()) l.tex = l.sent = l.key = null;   // their canvases are painted again too
  HUBC.forgetSheets();
}

function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; if (paint) paint(c.getContext('2d')); return c; }
function canvasTex(src, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
  if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); if (anisoExt) gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  return t;
}
const imgTex = (img) => { let t = texCache.get(img); if (!t) { t = canvasTex(img); texCache.set(img, t); } return t; };

function mesh(b) {
  const n = b.a.length / 11; if (!n) return null;
  const vao = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.a), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 3, 8]].forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 44, off * 4); });
  gl.bindVertexArray(null);
  return { vao, buf, n };
}
const free = (m) => { if (Array.isArray(m)) m.forEach(free); else if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf); } };

const pixCache = new Map();
function pixels(img) {
  let p = pixCache.get(img);
  if (!p) { const c = canvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); p = x.getImageData(0, 0, img.width, img.height).data; pixCache.set(img, p); }
  return p;
}
const fitCache = new Map();
function fitCanvas(img, d) {
  let per = fitCache.get(img); if (!per) fitCache.set(img, per = new Map());
  let c = per.get(d); if (c) return c;
  const n = Math.max(1, Math.ceil(d - 1e-3)), big = canvas(img.width * n, img.height * n), b = big.getContext('2d');
  b.imageSmoothingEnabled = false; b.drawImage(img, 0, 0, big.width, big.height);
  c = canvas(Math.max(1, Math.round(img.width * d)), Math.max(1, Math.round(img.height * d)));
  const x = c.getContext('2d'); x.imageSmoothingEnabled = Math.abs(d - n) > 1e-3; x.imageSmoothingQuality = 'low';
  x.drawImage(big, 0, 0, c.width, c.height);
  per.set(d, c); return c;
}
function plate(g, img, sx, sy, z, depth, r0 = 0, r1 = img.height, deco = false, fit = null) {
  const px = pixels(img), W = img.width, H = img.height, k = 1 / g.s(z), q = fit ? fit.s : 1, front = new Builder(), side = new Builder();
  const P = (ix, iy, zz) => [640 + (sx + ix * q - 640) * k, g.hz + (sy + iy * q - g.hz) * k, zz];
  const solid = (x, y) => x >= 0 && y >= r0 && x < W && y < r1 && px[(y * W + x) * 4 + 3] > 127;
  const col = (x, y) => { const i = (y * W + x) * 4; return [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]; };
  const inner = (x, y, dx, dy) => { for (let k = 3; k > 0; k--) if (solid(x + dx * k, y + dy * k)) return col(x + dx * k, y + dy * k); return col(x, y); };
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 0.07;
  const z1 = z + depth;
  front.quad([P(0, r0, z), P(W, r0, z), P(W, r1, z), P(0, r1, z)], [0, 0, -1], [[0, r0 / H], [1, r0 / H], [1, r1 / H], [0, r1 / H]]);
  for (let y = r0; y < r1; y++) {   // top faces, merged along x
    for (let x = 0; x < W; x++) {
      if (!solid(x, y) || solid(x, y - 1)) continue;
      const c = inner(x, y, 0, 1); let e = x + 1; while (e < W && solid(e, y) && !solid(e, y - 1) && same(inner(e, y, 0, 1), c)) e++;
      const a = P(x, y, z), b = P(e, y, z);
      side.quad([[a[0], a[1], z1], [b[0], b[1], z1], b, a], [0, -1, 0], null, c);
      x = e - 1;
    }
  }
  for (const dir of [-1, 1]) for (let x = 0; x < W; x++) {   // left / right faces, merged along y
    for (let y = r0; y < r1; y++) {
      if (!solid(x, y) || solid(x + dir, y)) continue;
      const c = inner(x, y, -dir, 0); let e = y + 1; while (e < r1 && solid(x, e) && !solid(x + dir, e) && same(inner(x, e, -dir, 0), c)) e++;
      const ex = dir < 0 ? x : x + 1, a = P(ex, y, z), b = P(ex, e, z);
      side.quad([a, [a[0], a[1], z1], [b[0], b[1], z1], b], [dir, 0, 0], null, c);
      y = e - 1;
    }
  }
  if (deco) for (const dir of [-1, 1]) for (let x = 0; x < W; x++) {   // tall side walls of a building are not blank
    for (let y = r0; y < r1; y++) {
      if (!solid(x, y) || solid(x + dir, y)) continue;
      let e = y + 1; while (e < r1 && solid(x, e) && !solid(x + dir, e)) e++;
      if (e - y >= 14) sideWall(side, P, z, depth, x, dir, y, e, inner);
      y = e - 1;
    }
  }
  return { front: mesh(front), side: mesh(side), tex: imgTex(fit ? fitCanvas(img, fit.s * fit.pk) : img) };
}
const cutCache = new Map();
function bogieCut(img, rows) {
  const key = img.src + ':' + rows;
  let c = cutCache.get(key); if (c) return c;
  c = canvas(img.width, img.height, (x) => { x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0); x.clearRect(0, 0, img.width, rows); });
  cutCache.set(key, c); return c;
}
function tailCuts(img) {
  let c = cutCache.get(img); if (c) return c;
  const W = img.width, H = img.height;
  const cut = (paint) => canvas(W, H, (x) => { x.imageSmoothingEnabled = false; paint(x); });
  const rects = (list) => cut((x) => { for (const [x0, x1, y0, y1] of list) x.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); });
  c = {
    far: cut((x) => {
      x.drawImage(img, 0, 0, W, 83, 0, 0, W, 83);
      x.clearRect(34, 0, 162, 83);
      x.drawImage(img, 300, 0, 1, 83, 34, 0, 162, 83);   // bare rails where the cargo stood
    }),
    box: rects([[42, 106, 27, 55], [42, 99, 55, 83]]),
    top: rects([[78, 137, 2, 27], [106, 137, 27, 55], [72, 78, 22, 27]]),
    roll: rects([[99, 155, 55, 83]]),
    bag: rects([[155, 194, 55, 83], [160, 182, 46, 55]]),
    end: canvas(130, 18, (x) => { x.imageSmoothingEnabled = false; for (let i = 0; i < 130; i += 62) x.drawImage(img, 200, 91, 62, 18, i, 0, 62, 18); }),
  };
  cutCache.set(img, c);
  return c;
}
function tail3d(g, T, keep, opt) {
  const img = T.tail.img, c = tailCuts(img), H = img.height, fit = opt.fit || null, q = fit ? fit.s : 1, z0 = opt.z === undefined ? g.zNear : opt.z, zf = z0 + opt.depth;
  const wy = g.hz + (opt.y - g.hz) / g.s(z0);
  const at = (z) => Math.round(g.hz + (wy - g.hz) * g.s(z));   // screen y of the deck at depth z
  const P = (cv, sx, sy, z, d, r0, r1) => keep(plate(g, cv, sx, sy, z, d, r0, r1, false, fit));
  const body = P(img, T.x, opt.y - 91 * q, z0, opt.depth, 91, H);
  const farTop = at(zf - 6 * q);
  const upper = P(c.far, T.x, farTop - 83 * q, zf - 6 * q, 6 * q, 0, 83);
  let b = new Builder();
  const [xa] = g.world(T.x + 34 * q, opt.y, z0), [xb] = g.world(T.deckRight, opt.y, z0), dy = wy - 0.4;
  b.quad([[xa, dy, zf], [xb, dy, zf], [xb, dy, z0], [xa, dy, z0]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const deck = mesh(b);
  const zBox = z0 + opt.depth * 0.6, zRoll = z0 + opt.depth * 0.48, zBag = z0 + opt.depth * 0.4;
  const item = (cv, sy, z, d, r0, dx) => P(cv, T.x + (dx || 0) * q, sy, z, d * q, r0, 83);
  const cargo = [
    item(c.top, at(zBox) - 83 * q, zBox + 8 * q, 22, 2),   // stacked: it shares the lower box's screen offset
    item(c.box, at(zBox) - 83 * q, zBox, 32, 27),
    item(c.roll, at(zRoll) - 83 * q, zRoll, 28, 55),
    item(c.bag, at(zBag) - 83 * q, zBag, 16, 46, -34),
  ];
  b = new Builder();
  const wall = (x0, x1, h) => {   // a low end board across the deck; the face toward the camera's middle (+x) shows its length
    const y0 = wy - h, zw = z0 + q;
    b.quad([[x1, y0, zf], [x1, y0, zw], [x1, wy, zw], [x1, wy, zf]], [1, 0, 0], [[1, 0], [0, 0], [0, 1], [1, 1]]);
    b.quad([[x0, y0, zw], [x1, y0, zw], [x1, wy, zw], [x0, wy, zw]], [0, 0, -1], [[0.04, 0], [0.1, 0], [0.1, 1], [0.04, 1]]);
    b.quad([[x0, y0, zf], [x1, y0, zf], [x1, y0, zw], [x0, y0, zw]], [0, -1, 0], [[0.1, 0.1], [0.2, 0.1], [0.2, 0.18], [0.1, 0.18]]);
  };
  wall(g.world(T.x + 34 * q, opt.y, z0)[0], g.world(T.x + 41 * q, opt.y, z0)[0], 20 * q);
  wall(g.world(T.deckRight - 6 * q, opt.y, z0)[0], xb, 12 * q);
  const front = mesh(b);
  b = new Builder();
  const zn = z0 + 2 * q, zr = zf - 6 * q, W = img.width, p = 6 * q;
  const [xr, yTop] = g.world(T.x + 441 * q, opt.y - 56 * q, z0), yBar = g.world(T.x + 441 * q, opt.y - 50 * q, z0)[1];
  const uv = (u0, u1, v0, v1) => [[u1 / W, v0 / H], [u0 / W, v0 / H], [u0 / W, v1 / H], [u1 / W, v1 / H]];
  const side = (y0, y1, za, zb, t) => b.quad([[xr, y0, zb], [xr, y0, za], [xr, y1, za], [xr, y1, zb]], [1, 0, 0], t);
  side(yTop, yBar, zn, zr, uv(300, 440, 69, 72));
  side(yTop + (wy - yTop) * 0.45, yTop + (wy - yTop) * 0.45 + 5 * q, zn, zr, uv(300, 440, 69, 72));
  for (const z of [(zn + zr) / 2, zr]) side(yTop - 3 * q, wy, z - p, z + p, uv(249, 257, 51, 84));
  for (const z of [zn, (zn + zr) / 2, zr]) b.quad([[xr - p, yTop - 3 * q, z - p], [xr, yTop - 3 * q, z - p], [xr, wy, z - p], [xr - p, wy, z - p]], [0, 0, -1], uv(249, 257, 51, 84));
  const ends = { front, side: mesh(b), tex: imgTex(c.end), sideTex: imgTex(fit ? fitCanvas(img, q * fit.pk) : img) };
  keep(ends);   // freed with the other parts
  return { body, upper, deck, cargo, ends, wy, farY: farTop, y: opt.y };
}
function sideWall(b, P, z, depth, x, dir, y, e, inner) {
  const ex = dir < 0 ? x : x + 1, X = P(ex, y, z)[0] + dir * 0.5;
  const patch = (u0, u1, iy0, iy1, c) => {
    const Y0 = P(ex, iy0, z)[1], Y1 = P(ex, iy1, z)[1], za = z + depth * u0, zb = z + depth * u1;
    b.quad([[X, Y0, za], [X, Y0, zb], [X, Y1, zb], [X, Y1, za]], [dir, 0, 0], null, c);
  };
  for (let wy = Math.ceil((y + 2) / 12) * 12; wy + 8 <= e; wy += 12) {
    const c = inner(x, wy + 3, -dir, 0), mul = (k) => [c[0] * k, c[1] * k, c[2] * k];
    for (let n = 0; n < 2; n++) {
      const h = hash(x * 7 + wy, n + 3), u = n ? 0.60 : 0.16;
      patch(u - 0.03, u + 0.27, wy + 7, wy + 8, mul(1.30));                                   // sill
      patch(u, u + 0.24, wy, wy + 7, mul(h < 0.22 ? 0.72 : 0.34));                            // glass, or boarded up
      if (h < 0.22) patch(u, u + 0.24, wy + 3, wy + 4, mul(0.45));
      else if (h > 0.70) patch(u + 0.02, u + 0.10, wy + 1, wy + 4, mul(0.95));               // a shard still in the frame
      if (hash(x * 5 + wy, n + 11) < 0.45) patch(u + 0.06, u + 0.12, wy + 8, Math.min(e, wy + 12 + Math.floor(h * 6)), mul(0.70));   // water stain
    }
  }
  if (hash(x, y + 41) < 0.6) {   // a crack stepping down the wall
    const c = inner(x, y + 2, -dir, 0); let u = 0.2 + hash(x, y + 43) * 0.6;
    for (let cy = y + 1; cy + 3 <= e; cy += 3) { patch(u, u + 0.05, cy, cy + 3, [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42]); u = Math.min(0.92, Math.max(0.04, u + (hash(x, cy) - 0.5) * 0.14)); }
  }
}
const freePlate = (p) => { if (p) { free(p.front); free(p.side); free(p.pane); free(p.solid); free(p.dark); } };

const FRONT3D = [
  { x0: 24, x1: 440, wall: 58, bottom: 124, skin: [186, 74, 258, 104], leaf: [112, 55, 150, 58], lite: [396, 68, 402, 73], metal: [104, 53, 160, 59],
    holes: [[176, 70, 269, 107, 8]],   // [.., how deep it sits back]; the scrap car has no windows: only the door stands back
    proud: [[35, 62, 45, 107], [74, 62, 83, 107], [146, 62, 156, 107], [296, 62, 306, 107], [362, 62, 372, 107], [421, 62, 431, 107],
      [23, 51, 440, 62], [163, 62, 290, 69], [23, 107, 440, 124], [391, 64, 411, 80]],
    end: [352, 360],
    runs: [[[30, 53, 116, 59], [23, 52], [441, 52]]] },   // one run closes the deck under the scrap
  { x0: 24, x1: 440, wall: 48, bottom: 139, skin: [405, 62, 428, 106], leaf: [60, 56, 100, 58], lite: [186, 86, 190, 92], metal: [60, 49, 100, 56],
    holes: [[126, 68, 157, 96, 7], [182, 68, 213, 96, 7], [295, 68, 326, 96, 7], [356, 66, 398, 119, 9]],
    proud: [[64, 62, 107, 68], [64, 96, 107, 102], [120, 62, 126, 102], [157, 62, 163, 102], [126, 62, 157, 68], [126, 96, 157, 102],
      [176, 62, 182, 102], [213, 62, 219, 102], [182, 62, 213, 68], [182, 96, 213, 102], [233, 62, 276, 68], [233, 96, 276, 102],
      [289, 62, 295, 102], [326, 62, 332, 102], [295, 62, 326, 68], [295, 96, 326, 102],
      [349, 58, 356, 121], [398, 58, 405, 121], [356, 58, 398, 66], [20, 48, 442, 58], [36, 58, 51, 121], [23, 122, 440, 139]],
    end: [413, 420], runs: [[[120, 50, 215, 57], [20, 58], [20, 48], [22, 48]], [[120, 50, 215, 57], [428, 48], [442, 48], [442, 58]]],
    dome: { col: [345, 352], rows: [[48, 0, 22, 429], [37, 0.07, 23.5, 426.5], [28, 0.2, 31.5, 418.5], [23, 0.45, 40.5, 408.5]] } },   // [row, how deep, left end, right end], front half
];
const SEED3D = { x0: 24, x1: 440, wall: 58, bottom: 124, skin: [186, 74, 258, 104], leaf: [112, 55, 150, 58], lite: [296, 20, 300, 30], metal: [104, 11, 160, 17],
  holes: [[99, 17, 167, 49, 4], [182, 17, 268, 49, 4], [284, 17, 354, 49, 4], [176, 70, 269, 107, 8]],
  proud: [[35, 62, 45, 107], [74, 62, 83, 107], [146, 62, 156, 107], [296, 62, 306, 107], [362, 62, 372, 107], [421, 62, 431, 107],
    [23, 51, 440, 62], [163, 62, 290, 69], [23, 107, 440, 124], [391, 64, 411, 80], [438, 53, 452, 59]],   // the last: the red lamp's arm, level with the deck ledge it hangs on
  end: [352, 360],
  runs: [[[30, 53, 116, 59], [23, 62], [23, 51], [27, 51]], [[30, 53, 116, 59], [441, 58], [441, 62]]] };
const LOCO3D = { x0: 6, x1: 282, wall: 99, bottom: 190, skin: [141, 112, 152, 144], leaf: [10, 182, 56, 185], lite: [10, 181, 56, 183], metal: [10, 175, 56, 183],
  holes: [[46, 80, 114, 165, 34], [254, 103, 272, 165, 14]],
  proud: [[133, 108, 191, 158], [192, 108, 251, 158], [142, 81, 150, 97], [185, 81, 193, 97], [232, 81, 240, 97], [262, 81, 267, 97],
    [122, 97, 282, 103], [114, 80, 122, 170], [273, 102, 282, 170], [1, 173, 282, 192], [62, 178, 80, 195], [200, 178, 218, 195]],
  runs: [[[74, 60, 102, 78], [55, 58], [125, 58], [134, 69], [134, 86]], [[152, 84, 206, 95], [124, 82], [275, 82], [284, 90], [284, 99]]],   // cab roof, hood roof
  end: [188, 192, 102, 164], ends: [[283, 1]], fill: [254, 103, 273, 172] };   // fill: the picture is see-through behind the rear platform
function frontCar3d(g, img, sx, sy, spec, fit = null, size = null) {
  const q = fit ? fit.s : 1, [W, H] = size || [img.width, img.height], z0 = g.zNear, D = (g.zFar - g.zNear) * q, k = 1 / g.s(z0);
  const P = (ix, iy, z) => [640 + (sx + ix * q - 640) * k, g.hz + (sy + iy * q - g.hz) * k, z];
  const uvr = (u0, v0, u1, v1) => [[u0 / W, v0 / H], [u1 / W, v0 / H], [u1 / W, v1 / H], [u0 / W, v1 / H]];
  const few = (u0, u1, ix, za, zb) => {
    const n = Math.abs(sx + ix * q - 640) * Math.abs(g.s(za) - g.s(zb)) / g.s(z0) / q, w = Math.min(u1 - u0, Math.max(2, n)), c = (u0 + u1) / 2;
    return [c - w / 2, c + w / 2];
  };
  const front = new Builder(), pane = new Builder(), solid = new Builder(), dark = new Builder();
  const face = (b, [x0, y0, x1, y1], z) => b.quad([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], [0, 0, -1], uvr(x0, y0, x1, y1));
  const box = (r, za, zb, faceOn) => {
    const [x0, y0, x1, y1] = r;
    if (faceOn) face(faceOn, r, za);
    for (const [x, n, u0, u1] of [[x0, -1, x0 + 1, x0 + 4], [x1, 1, x1 - 4, x1 - 1]])
      dark.quad([P(x, y0, za), P(x, y0, zb), P(x, y1, zb), P(x, y1, za)], [n, 0, 0], uvr(u0, y0, u1, y1));
    solid.quad([P(x0, y0, zb), P(x1, y0, zb), P(x1, y0, za), P(x0, y0, za)], [0, -1, 0], uvr(x0, y0 + 1, x1, Math.min(y1, y0 + 4)));
  };
  const t = spec.skin;
  for (const [x0, y0, x1, y1, deep] of spec.holes) {
    const R = deep * q;
    face(pane, [x0, y0, x1, y1], z0 + R);
    for (const [x, n] of [[x0, 1], [x1, -1]]) solid.quad([P(x, y0, z0), P(x, y0, z0 + R), P(x, y1, z0 + R), P(x, y1, z0)], [n, 0, 0], uvr(t[0], t[1], t[0] + 8, t[3]));
    for (const [y, n] of [[y0, 1], [y1, -1]]) dark.quad([P(x0, y, z0 + R), P(x1, y, z0 + R), P(x1, y, z0), P(x0, y, z0)], [0, n, 0], uvr(t[0], t[1], t[2], t[1] + 6));
  }
  for (const r of spec.proud) box(r, z0 - 7 * q, z0, solid);
  for (const [[u0, v0, u1, v1], ...pts] of spec.runs || []) for (let i = 0; i + 1 < pts.length; i++) {   // clockwise corners: the normal points out
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]], l = Math.hypot(bx - ax, by - ay), up = ay === by;
    solid.quad([P(ax, ay, z0 + D), P(bx, by, z0 + D), P(bx, by, z0), P(ax, ay, z0)], [(by - ay) / l, (ax - bx) / l, 0],
      up ? uvr(u0, v0, u1, v1) : [[u0 / W, v0 / H], [u0 / W, v1 / H], [u1 / W, v1 / H], [u1 / W, v0 / H]]);
  }
  const bar = (x, n, ya, yb, za, zb, out) => {
    const m = spec.metal, [u0, u1] = few(m[0], m[2], x, za, zb), tall = yb - ya > (zb - za) / q;   // the metal runs along the post
    solid.quad([P(x + n * out, ya, za), P(x + n * out, ya, zb), P(x + n * out, yb, zb), P(x + n * out, yb, za)], [n, 0, 0],
      tall ? [[m[0] / W, m[1] / H], [m[0] / W, m[3] / H], [m[2] / W, m[3] / H], [m[2] / W, m[1] / H]] : uvr(u0, m[1], u1, m[3]));
    dark.quad([P(x, ya, za), P(x + n * out, ya, za), P(x + n * out, yb, za), P(x, yb, za)], [0, 0, -1], uvr(m[0], m[1] + 1, m[0] + 6, m[3]));
  };
  for (const [x, n] of spec.ends || [[spec.x0, -1], [spec.x1, 1]]) {
    const { wall, bottom } = spec, beam = bottom - 17, [e0, e1, r0 = wall, r1 = beam] = spec.end;
    for (const [ya, yb, va, vb] of [[wall, beam, r0, r1], [beam, bottom, beam, bottom]])
      solid.quad([P(x, ya, z0), P(x, ya, z0 + D), P(x, yb, z0 + D), P(x, yb, z0)], [n, 0, 0], uvr(e0, va, e1, vb));
    const [l0, l1, l2, l3] = spec.leaf, za = z0 + D * 0.3, zb = z0 + D * 0.7, top = wall + 6, leaf = uvr(l0, l1, l2, l3), [g0, g1, g2, g3] = spec.lite;
    solid.quad([P(x + n, top, za), P(x + n, top, zb), P(x + n, beam, zb), P(x + n, beam, za)], [n, 0, 0], leaf);
    solid.quad([P(x + n * 2, top + 6, za + 5 * q), P(x + n * 2, top + 6, zb - 5 * q), P(x + n * 2, top + 18, zb - 5 * q), P(x + n * 2, top + 18, za + 5 * q)], [n, 0, 0], uvr(g0, g1, g2, g3));
    if (!fit) {   // seen close up, on the fighting screen: the door's frame and its handle
      for (const z of [za - 4, zb]) bar(x, n, top - 4, beam, z, z + 4, 2);
      bar(x, n, top - 4, top, za, zb, 2);
      solid.quad([P(x + n * 3, top + 25, zb - 11), P(x + n * 3, top + 25, zb - 5), P(x + n * 3, top + 29, zb - 5), P(x + n * 3, top + 29, zb - 11)], [n, 0, 0], uvr(g0, g1, g2, g3));
    }
    bar(x, n, beam - 3, beam + 3, z0, z0 + D, 3);
    for (const z of [z0, z0 + D - 9 * q]) bar(x, n, wall - 4, bottom, z, z + 9 * q, 2);
  }
  if (spec.dome) {   // a roof rounded along the car and at both ends: rings of the picture's own outline, each one deeper
    const { col, rows } = spec.dome, zz = (f) => z0 + D * f, uv = (x, y) => [x / W, y / H];
    for (let i = 0; i + 1 < rows.length; i++) {
      const [ya, fa, la, ra] = rows[i], [yb, fb, lb, rb] = rows[i + 1];
      for (const [za, zb] of [[zz(fa), zz(fb)], [zz(1 - fa), zz(1 - fb)]])
        solid.quad([P(lb, yb, zb), P(rb, yb, zb), P(ra, ya, za), P(la, ya, za)], [0, -0.8, -0.6], [uv(lb, yb), uv(rb, yb), uv(ra, ya), uv(la, ya)]);
      for (const [xa, xb, n] of [[la, lb, -1], [ra, rb, 1]]) {   // the end of the roof, closed from front to back
        const h = ya - yb, w = Math.abs(xa - xb), l = Math.hypot(h, w);
        solid.quad([P(xb, yb, zz(fb)), P(xb, yb, zz(1 - fb)), P(xa, ya, zz(1 - fa)), P(xa, ya, zz(fa))], [n * h / l, -w / l, 0], uvr(col[0], yb + 1, col[1], ya - 1));
      }
    }
    const [ry, rf, rl, rr] = rows[rows.length - 1];   // the flat of the roof
    solid.quad([P(rl, ry, zz(1 - rf)), P(rr, ry, zz(1 - rf)), P(rr, ry, zz(rf)), P(rl, ry, zz(rf))], [0, -1, 0], uvr(rl, ry + 1, rr, ry + 9));
  }
  let base = img;
  if (fit) {
    const d = q * fit.pk, src = d <= 1 && img.width > W ? fitCanvas(img, W / img.width) : img;
    base = fitCanvas(src, d * W / src.width);
  }
  if (spec.fill) {   // what the picture leaves see-through is the dark inside of the car
    const b = canvas(base.width, base.height), y = b.getContext('2d'), [x0, y0, x1, y1] = spec.fill, fx = b.width / W, fy = b.height / H;
    y.drawImage(base, 0, 0); y.globalCompositeOperation = 'destination-over'; y.fillStyle = '#1a1c24';
    y.fillRect(Math.round(x0 * fx), Math.round(y0 * fy), Math.round((x1 - x0) * fx), Math.round((y1 - y0) * fy)); base = b;
  }
  const c = canvas(base.width, base.height), x = c.getContext('2d');
  x.drawImage(base, 0, 0);
  const kx = base.width / W, ky = base.height / H, cut = (x0, y0, x1, y1) => x.clearRect(Math.round(x0 * kx), Math.round(y0 * ky), Math.round(x1 * kx) - Math.round(x0 * kx), Math.round(y1 * ky) - Math.round(y0 * ky));
  for (const [x0, y0, x1, y1] of spec.holes) cut(x0, y0, x1, y1);
  if (spec.dome) { const r = spec.dome.rows; cut(r[0][2], r[r.length - 1][0], r[0][3], spec.wall); }
  face(front, [0, 0, W, H], z0);
  return { car: true, front: mesh(front), pane: mesh(pane), solid: mesh(solid), dark: mesh(dark), tex: imgTex(base), holeTex: imgTex(c) };
}

const PITCH = 471;
const FAR_DX = 28, FAR_TINT = [0.66, 0.66, 0.74];
const CLUTTER = 4800;
function clutterMesh(zBack, avg, grassy) {
  const b = new Builder(), gy = CAM.groundY, col = (k, r = 1, gr = 1, bl = 1) => [Math.min(1, avg[0] / 255 * k * r), Math.min(1, avg[1] / 255 * k * gr), Math.min(1, avg[2] / 255 * k * bl)];
  const reps = [-CLUTTER, 0, CLUTTER];
  const stone = (x, z, s, c) => {
    const h = s * (0.38 + hash(Math.round(x), Math.round(z)) * 0.3), shade = (k) => c.map((v) => Math.min(1, v * k));
    const rim = [[0, 0.1], [0.24, -0.45], [0.9, -0.38], [1.6, 0.02], [1.3, 0.48], [0.32, 0.42]];
    for (const r of reps) {
      const lo = rim.map(([px, pz]) => [x + r + px * s, gy, z + pz * s]);
      const hi = rim.map(([px, pz], i) => [x + r + (0.8 + (px - 0.8) * 0.72) * s, gy - h * (i === 3 ? 0.65 : 1), z + pz * s * 0.68]);
      b.quad([hi[0], hi[1], hi[2], hi[5]], [0, -1, 0], null, shade(1.22));
      b.quad([hi[5], hi[2], hi[3], hi[4]], norm([0.15, -1, -0.1]), null, shade(1.08));
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6, n = norm([lo[j][2] - lo[i][2], 0, lo[i][0] - lo[j][0]]);
        if (n[2] > 0) continue;   // rear faces are hidden by the cap from this fixed camera
        b.quad([hi[i], hi[j], lo[j], lo[i]], n, null, shade(i < 2 ? 0.88 : i < 4 ? 0.65 : 0.76));
      }
    }
  };
  const face = (p, c) => {   // p: a0, a1 (nearer), b1, b0 (farther)
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]];
    let n = norm(cross(e1, e2)); if (n[1] > 0) n = n.map((v) => -v);
    b.quad(p, n, null, c);
  };
  for (let i = 0; i < 46; i++) {   // mounds
    const x = hash(i, 71) * CLUTTER, z = 700 + Math.pow(hash(i, 72), 1.2) * 1700, w = 220 + hash(i, 73) * 480, h = 14 + hash(i, 74) * 30, d = 50 + hash(i, 75) * 90, k = 0.92 + hash(i, 76) * 0.3;
    const sec = [[-1, 0], [-0.55, 0.65], [0, 1], [0.6, 0.55], [1, 0]], N = 8;
    const at = (t, j, r) => { const env = Math.sin(Math.PI * t) ** 0.7 * (0.85 + hash(i * 9 + Math.round(t * N), j + 80) * 0.3); return [x + r + (t - 0.5) * w, gy - sec[j][1] * h * env, z + sec[j][0] * d * (0.4 + 0.6 * env)]; };
    for (const r of reps) for (let s = 0; s < N; s++) for (let j = 0; j < 4; j++) face([at(s / N, j, r), at((s + 1) / N, j, r), at((s + 1) / N, j + 1, r), at(s / N, j + 1, r)], col(k * (j < 2 ? 1.12 : 0.96), 1.04, 1, 0.96));
    if (grassy) {   // in the valley the mounds carry grass: flat polygons read as cut paper
      const n = Math.round(w / 9);
      for (let m = 0; m < n; m++) {
        const t = 0.06 + hash(i * 131 + m, 77) * 0.88, v = hash(i * 131 + m, 78) * 1.9, j = v | 0, f = v - j;   // only the two near sections face us
        const s = Math.min(N - 1, (t * N) | 0), u = t * N - s;
        const mix = (a, b2, q) => a.map((c, d2) => c + (b2[d2] - c) * q);
        const p = mix(mix(at(s / N, j, 0), at((s + 1) / N, j, 0), u), mix(at(s / N, j + 1, 0), at((s + 1) / N, j + 1, 0), u), f);
        const tone = hash(i * 131 + m, 79), lit = tone > 0.55, c = tone > 0.95 ? [0.86, 0.80, 0.46] : col(k * (lit ? 1.42 : 0.74), lit ? 1.08 : 0.94, 1.06, 0.86);
        for (const r of reps) for (let q = -1; q <= 1; q++) {
          const bx = p[0] + r + q * 3.6, th = (q ? 4 : 7.5) + hash(i * 131 + m + q, 80) * 5, lean = q * 2.2;
          b.quad([[bx + lean - 0.6, p[1] - th, p[2] - 2], [bx + lean + 0.8, p[1] - th, p[2] - 2], [bx + 2.2, p[1] + 1, p[2] - 2], [bx - 0.6, p[1] + 1, p[2] - 2]], [0, -0.55, -0.83], null, c);
        }
      }
    }
  }
  for (let i = 0; i < 110; i++) {   // stones and rubble heaps in the middle ground
    const x = hash(i, 81) * CLUTTER, z = 430 + Math.pow(hash(i, 82), 1.4) * 1900, n = hash(i, 83) < 0.25 ? 6 : 1, s = 5 + Math.pow(hash(i, 84), 3) * 20;
    for (let j = 0; j < n; j++) stone(x + (hash(i + j * 31, 85) - 0.5) * s * 4, z + (hash(i + j * 31, 86) - 0.5) * s * 3, s * (0.5 + hash(i + j * 7, 87) * 0.6), col(0.95 + hash(i + j, 88) * 0.55));
  }
  for (let i = 0; i < 24; i++) {   // planks, pipes, sleepers thrown out
    const x = hash(i, 91) * CLUTTER, z = 440 + hash(i, 92) * 1300, L = 30 + hash(i, 93) * 70, h = 3 + hash(i, 94) * 5, rust = hash(i, 95) < 0.4;
    for (const r of reps) b.box(x + r, x + r + L, gy - h, gy, z - 4, z + 4, rust ? [0.36, 0.20, 0.16] : [0.24, 0.17, 0.15], rust ? [0.56, 0.32, 0.22] : [0.40, 0.29, 0.23]);
  }
  for (let i = 0; i < 60; i++) {   // pebbles: in front (below the walking band) and just behind the track
    const x = hash(i, 111) * CLUTTER, front = i < 30, z = front ? -275 + hash(i, 112) * 225 : zBack + 6 + hash(i, 112) * 120, s = 2.5 + Math.pow(hash(i, 113), 3) * (front ? 9 : 6);
    stone(x, z, s, col(0.95 + hash(i, 114) * 0.6));
  }
  return mesh(b);
}
const SMALL_P = 4672;
const BIG = ['drum', 'tyre', 'sign', 'cloth', 'bushL', 'stonesL', 'beams', 'rail', 'wire', 'bushL', 'sign2', 'drum2', 'cloth2', 'stonesL'];
const FRONT = ['drum', 'tyre', 'stonesL', 'beams', 'rail', 'drum2', 'cloth', 'sign', 'bushL', 'cloth2', 'wire'];
const LITTLE = ['bushS', 'stonesS', 'tyreS', 'bushM', 'stonesS', 'bushS'];
function smallMesh(g, zBack, bare) {   // bare: underground, where nothing grows - stones lie in place of bushes and grassy soil
  const BARE = bare ? { bushL: 'stonesL', bushM: 'stonesS', bushS: 'stonesS', heapL: 'stonesL', heapS: 'stonesS' } : {};
  const b = new Builder(), rags = new Builder(), A = ART.smallAtlas(), n = norm([0, -0.6, -0.4]);
  const put = (name, x, z, c, mir) => {
    name = BARE[name] || name;
    if (/^(sign|tyre|bush|cloth|drum)/.test(name)) c *= z < 0 ? 0.98 : 0.88;   // roadside things stay a step under the train and the enemies
    const variant = Math.floor(hash(Math.round(x), Math.round(z)) * 3);
    const q = A.cells[name + (variant ? '_' + variant : '')], k = 1 / g.s(z), w = q.w * k, h = q.h * k, y = CAM.groundY;
    let u0 = q.x / A.c.width, u1 = (q.x + q.w) / A.c.width; const v0 = q.y / A.c.height, v1 = (q.y + q.h) / A.c.height;
    if (mir) [u0, u1] = [u1, u0];
    for (let rep = -1; rep <= 1; rep++) {
      const xx = x + rep * SMALL_P - w / 2;
      (name.startsWith('cloth') ? rags : b).quad([[xx, y - h, z], [xx + w, y - h, z], [xx + w, y, z], [xx, y, z]], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [c, c, c]);
    }
  };
  const group = (i, x, z, big) => {
    const k = 1 / g.s(z), pool = z < 0 ? FRONT : BIG, main = pool[Math.floor(hash(i, 201) * pool.length)];
    const dim = z < 0 ? 0.66 : 1;   // the nearest litter stays behind the enemies in tone
    if (big) put(main, x, z, (1.12 + hash(i, 202) * 0.2) * dim, hash(i, 203) < 0.5);
    for (let j = 0, m = 2 + Math.floor(hash(i, 204) * 3); j < m; j++) {
      const side = hash(i + j * 13, 205) < 0.5 ? -1 : 1;
      put(LITTLE[Math.floor(hash(i + j * 17, 206) * LITTLE.length)], x + side * (14 + hash(i + j, 207) * 34) * k, z - 4 - hash(i + j * 5, 208) * 26, (1.05 + hash(i + j, 209) * 0.25) * dim, side < 0);
    }
  };
  const CL = [130, 640, 1290, 1860, 2580, 3370, 4310], at = (i, sh, spread) => CL[(i * 3 + sh) % CL.length] + (hash(i, 210) - 0.5) * spread * 1.8;
  for (let i = 0; i < 26; i++) group(i, at(i, 0, 190), zBack + 45 + Math.pow(hash(i, 211), 1.3) * 520, true);
  for (let i = 26; i < 40; i++) group(i, at(i, 3, 230) + 260, 700 + hash(i, 211) * 900, hash(i, 212) < 0.6);
  for (let i = 40; i < 66; i++) group(i, at(i, 5, 150) - 120, -240 + hash(i, 211) * 130, i % 4 !== 3);
  for (let i = 0; i < 17; i++) {
    if (hash(i, 351) < 0.3) continue;
    const z = g.zRail - 96 + (hash(i, 352) - 0.5) * 16;
    put(hash(i, 353) < 0.6 ? 'heapL' : 'heapS', (i + (hash(i, 354) - 0.5) * 0.6) * SMALL_P / 17, z, 0.9 + hash(i, 356) * 0.35, hash(i, 355) < 0.5);
  }
  return { m: mesh(b), rags: mesh(rags) };
}
const SCENE_TONE = { ruin: [0.68, 0.84], road: [0.75, 0.8], near: [0.75, 0.84], pillar: [0.6, 0.6], rock: [0.55, 0.85, 0.42, [165, 122, 134]] };
const sceneCache = new Map();
function scenePic(name, tone, size = 1) {   // null while there is no such picture: the code drawing stands in
  const img = typeof PICS !== 'undefined' && PICS.img ? PICS.img['scene/' + name] : null;
  if (!img) return null;
  let c = sceneCache.get(name + tone + size);
  if (!c) {
    const [sat, lum, mix = 0, far] = SCENE_TONE[tone];
    c = canvas(Math.round(img.width * size), Math.round(img.height * size));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      for (let k = 0; k < 3; k++) { const v = (l + (d[i + k] - l) * sat) * lum; d[i + k] = mix ? v + (far[k] - v) * mix : v; }
    }
    x.putImageData(id, 0, 0);
    sceneCache.set(name + tone + size, c);
  }
  return c;
}
const ruinMeshes = new Map();
const PIC_DEPTH = { apartment: 42, factory: 60, chimney: 40, shop: 32, house: 36 };
function ruinMesh(it) {   // it.ruin = [kind, variant, size] (['car', n] is the abandoned car), it.pic = its drawn picture, if it has one
  const [kind, v, sc] = it.ruin, pic = it.pic ? scenePic('ruin/' + it.pic, 'ruin') : null;
  const r = pic ? null : kind === 'car' ? ART.car(v) : ART.ruin(kind, v, sc);
  let m = ruinMeshes.get(pic || r);
  if (!m) {
    const c = pic || r.c, depth = pic ? PIC_DEPTH[it.pic] : r.depth;
    m = plate({ s: () => 1, hz: 0 }, c, -Math.round(c.width / 2), -c.height, 0, depth, 0, c.height, !pic && (kind === 'apartment' || kind === 'factory' || kind === 'shop'));
    m.w = c.width; m.d = depth; ruinMeshes.set(pic || r, m);
  }
  return m;
}
const foot = new WeakMap();
function footOf(m) {
  let f = foot.get(m);
  if (!f) { f = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < m.vx.length; i++) if (m.vz[i] < 4) { f[0] = Math.min(f[0], m.vx[i]); f[1] = Math.max(f[1], m.vx[i]); f[2] = Math.min(f[2], -m.vy[i]); f[3] = Math.max(f[3], -m.vy[i]); } foot.set(m, f); }
  return f;
}
let contactTex = null, contactMesh = null;
function contacts(props) {
  if (!contactTex) contactTex = canvasTex(canvas(64, 64, (x) => {
    const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(34,22,20,0.72)'); gr.addColorStop(0.55, 'rgba(34,22,20,0.45)'); gr.addColorStop(1, 'rgba(34,22,20,0)');   // ash brown, not purple
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  }));
  const b = new Builder(), y = CAM.groundY - 0.6;
  for (const it of props) {
    if (it.ruin) {
      const m = ruinMesh(it), hw = m.w * it.k * 0.56, cz = it.z + m.d * it.k * 0.5, hd = m.d * it.k * 1.1;
      b.quad([[it.x - hw, y, cz + hd], [it.x + hw, y, cz + hd], [it.x + hw, y, cz - hd], [it.x - hw, y, cz - hd]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      continue;
    }
    const f = footOf(it.model); if (it.z < 0 || f[0] > f[1]) continue;
    const k = it.k, cx = it.x + (it.mir ? -1 : 1) * (f[0] + f[1]) / 2 * k, hw = ((f[1] - f[0]) / 2 + 2) * k * 1.45, cz = it.z + (f[2] + f[3]) / 2 * k, hd = ((f[3] - f[2]) / 2 + 3) * k * 1.6;
    const sx = cx + hw * 0.2;   // pushed away from the sun
    b.quad([[sx - hw, y, cz + hd], [sx + hw, y, cz + hd], [sx + hw, y, cz - hd], [sx - hw, y, cz - hd]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  if (contactMesh) free(contactMesh);
  contactMesh = mesh(b);
  return contactMesh;
}
const DOCK_W = 780;   // screen px the arrival platform covers once it has stopped
const NIGHT_STOP = { amb: [0.44, 0.45, 0.60], sun: [0.14, 0.17, 0.28], sunDir: norm([-0.22, -0.86, -0.46]), skyTop: [1, 1, 1], skyLow: [1, 1, 1], cool: [0.72, 0.76, 0.94], dusk: 0, side: 0.4, haze: null, haze2: null };
let dockM = null, sigM = null;
const WARM = [1.0, 0.72, 0.42];
const LOOP = 2.64, FRAMES = 40;
const frameOf = (t) => Math.floor((((t || 0) / LOOP) % 1) * FRAMES);
function animMesh(S, t) {
  if (!S.anim) return null;
  const i = frameOf(t);
  if (!S.frames[i]) { const r = new Builder(); S.anim(r, i / FRAMES); S.frames[i] = mesh(r); }
  return S.frames[i];
}
const freeStation = (S) => { free(S.m); for (const m of S.frames) if (m) free(m); if (S.ledge) { free(S.ledge.stone); free(S.ledge.rock); free(S.ledge.back); } };
const ledgeArt = new Map();
function ledgeMeshes(g, z, zb, left, right, ox = 0) {
  const s = g.s(z - 6), P = (px) => px / s, X = (px) => ox + px / s, G = CAM.groundY, WIDE = 100, H = 240, x0 = left - WIDE, x1 = right + WIDE, W = Math.round(x1 - x0);
  if (!ledgeArt.has(W)) {
    const u = WIDE / W;
    ledgeArt.set(W, canvasTex(ART.calm(ART.spur({ W, H, seed: 181, inset: 74, lit: [128, 86, 66], mid: [92, 63, 54], dark: [56, 40, 45], haze: [78, 66, 82],
      prof: [[0, 0.62], [u * 0.45, 0.36], [u * 0.95, 0.02], [1 - u * 0.95, 0.02], [1 - u * 0.5, 0.3], [1, 0.68]] }), 0.72)));
  }
  if (!ledgeArt.has('back' + W)) {   // the far rim of the yard: rock shoulders rising at both ends, low behind the house
    ledgeArt.set('back' + W, canvasTex(ART.calm(ART.spur({ W, H: 120, seed: 207, inset: 16, lit: [176, 116, 80], mid: [118, 76, 60], dark: [68, 44, 48], haze: [96, 66, 68],
      prof: [[0, 0.6], [0.05, 0.16], [0.12, 0.06], [0.2, 0.46], [0.42, 0.58], [0.6, 0.44], [0.72, 0.52], [0.82, 0.3], [0.91, 0.03], [1, 0.5]] }), 0.9)));
  }
  const rk = new Builder(), bk = new Builder(), zr = z - 6, yb = G + P(H), sb = g.s(zb), Xb = (px) => ox + px / sb;
  bk.quad([[Xb(x0 + 40), G - 120 / sb, zb], [Xb(x1 - 40), G - 120 / sb, zb], [Xb(x1 - 40), G + 2, zb], [Xb(x0 + 40), G + 2, zb]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  rk.quad([[X(x0), G, zr], [X(x1), G, zr], [X(x1), yb, zr], [X(x0), yb, zr]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  const b = new Builder(), R = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  face(b, X(x0 + 96), X(x1 - 96), yb - 1, GORGE, zr + 1, [0.17, 0.13, 0.17]);
  flat(b, X(left - 14), X(right + 14), G - 0.5, zr, zb, [0.46, 0.37, 0.31]);   // the yard on top of the spur
  for (let i = 0; i < 70; i++) { const px = left + R(i, 1) * (right - left), zz = z + R(i, 2) * (zb - z - 8), d = 2 + 4 * R(i, 3); b.box(X(px), X(px + d * 1.8), G - d, G, zz, zz + 6, [0.40, 0.31, 0.27], [0.58, 0.47, 0.38]); }
  face(b, X(left - 10), X(right + 10), G, G + P(40), zr - 3, [0.20, 0.15, 0.17]);
  const STONE = [[0.60, 0.48, 0.41], [0.52, 0.41, 0.37], [0.66, 0.54, 0.44], [0.47, 0.38, 0.36]];
  for (let row = 0; row < 2; row++) for (let px = left - 10, i = row * 50; px < right + 10; i++) {
    const w = Math.min(24 + 30 * R(i, 4), right + 10 - px), c = STONE[Math.floor(R(i, 5) * 4)], y = G + P(row * 19 + 3);
    b.box(X(px + 1), X(px + w - 1), y, y + P(row ? 17 - 5 * R(i, 6) : 17), zr - 6 - 2 * R(i, 7), zr - 3, c, c);
    px += w;
  }
  for (let px = left - 14, i = 0; px < right + 14; i++) { const w = Math.min(46 + 40 * R(i, 8), right + 14 - px); b.box(X(px), X(px + w - 2), G - P(3), G + P(3.5), zr - 11, zr, [0.66, 0.55, 0.46], [0.80, 0.68, 0.54]); px += w; }
  const span = right - left;
  for (const [at, wide, k] of [[0.035, 30, 0], [0.33, 24, 1], [0.60, 36, 2], [0.93, 28, 3]]) {
    const cx = left + span * at;
    b.box(X(cx - wide / 2 - 6), X(cx + wide / 2 + 6), G + P(38), G + P(50), zr - 14, zr - 2, [0.68, 0.56, 0.46], [0.74, 0.62, 0.50]);
    for (let n = 0, y = 50; n < 12; n++) {
      const h = 22 + 10 * R(n, k + 9), w = wide / 2 + n * 0.9 + 1.5 * R(n, k + 13), t = Math.max(0, 1 - n * 0.075), mix = (c) => c.map((v, j) => v * t + [0.22, 0.17, 0.23][j] * (1 - t));
      const c = STONE[(n + k) % 4].map((v) => v * 0.8), yy = G + P(y), y2 = G + P(y + h - 1.5);
      b.box(X(cx - w), X(cx - w + 4), yy, y2, zr - 11, zr - 2, mix(c.map((v) => v * 1.22)));
      b.box(X(cx - w + 4), X(cx + w * 0.45), yy, y2, zr - 10, zr - 2, mix(c));
      b.box(X(cx + w * 0.45), X(cx + w), yy, y2, zr - 9, zr - 2, mix(c.map((v) => v * 0.55)));
      y += h;
    }
    if (k % 2 === 0) beam(b, X(cx + wide / 2), G + P(104), X(cx + wide / 2 + 52), G + P(42), 6, zr - 8, [0.36, 0.24, 0.19]);
  }
  return { stone: mesh(b), rock: mesh(rk), tex: ledgeArt.get(W), back: mesh(bk), backTex: ledgeArt.get('back' + W) };
}
function dockMesh(g, id, zid, lv) {   // lv: how green the valley stop has grown
  const key = g.hz + '|' + id + '|' + zid + '|' + lv + '|' + ST.artReady();
  if (!dockM || dockM.key !== key) {
    if (dockM) freeStation(dockM);
    const b = new Builder(), d = ST.dockPlatform(b, g, CAM.groundY, DOCK_W, id, zid, lv);
    dockM = Object.assign({ key, m: mesh(b), frames: [] }, d);
    if (zid === 'storm' && id !== 'final') dockM.ledge = ledgeMeshes(g, d.z, d.z + 190, -DOCK_W / 2, Math.max(DOCK_W / 2, d.side ? d.side - 30 : 0));
  }
  return dockM;
}
function signalMesh(g, S, zid) {   // S = { x0, width, floor, id }: screen px at scroll 0
  const key = [g.hz, S.x0, S.width, S.floor, S.id, zid, groundAvg.join(','), ST.artReady()].join('|');
  if (!sigM || sigM.key !== key) {
    if (sigM) freeStation(sigM);
    const b = new Builder(), d = ST.nightStation(b, g, CAM.groundY, S.x0, S.width, S.floor, S.id, groundAvg, zid);
    sigM = Object.assign({ key, m: mesh(b), frames: [] }, d);
    sigM.z1 = d.z0 + 250;
    if (zid === 'storm') { sigM.ledge = ledgeMeshes(g, d.z0, sigM.z1, S.x0 - 640, S.x0 + S.width + 260 - 640, 640); }
  }
  return sigM;
}
const sceneKeyOf = (F) => (F.vault ? F.sceneKey + '|' + ST.artReady() : zoneLook(F.zid).meadow ? F.sceneKey + '|' + greenLevel(F.tree) : F.sceneKey);   // the vault wall takes its grain when the pieces arrive; the valley's mounds take their colour from its stage
const stTex = () => (ST.artReady() ? imgTex(ST.artAtlas()) : undefined);   // the station art pieces on one sheet
const stationLamps = (dk, x, power) => dk.lamps.map(([lx, y, z]) => ({ x: lx + x, y, z, reach: 250, c: WARM, power }));
const signalLamps = (sg, x, t) => sg.lamps.map(([lx, y, z]) => ({ x: lx + x, y, z, reach: 300, c: WARM, power: 1.15 }))
  .concat(sg.spill.map(([lx, y, z]) => ({ x: lx + x, y, z, reach: 190, c: WARM, power: 0.62, noGlow: true })))
  .concat(sg.red && frameOf(t) < FRAMES / 2 ? [{ x: sg.red[0] + x, y: sg.red[1], z: sg.red[2] - 30, reach: 210, c: [1.0, 0.14, 0.09], power: 1.3 }] : []);
const vaultLights = (g, vt, x, t) => vt.lamps.map((p, i) => ({ x: p[0] + x, y: p[1], z: p[2], reach: 640, c: WARM, power: 1.2 + 0.06 * Math.sin(t * 2.3 + i * 2.1), sx: g.scr(p[0] + x, p[1], p[2])[0] }))
  .filter((L) => L.sx > -260 && L.sx < 1540).sort((a, b) => Math.abs(a.sx - 640) - Math.abs(b.sx - 640)).slice(0, 8);
const KEEP_KIND = /^(pole|sign|signal)$/, KEEP_HALF = 50;   // half the width of the widest of them, screen px
function keptClear(keep, x, s) {   // x = world x now; true = it would stand in the patch once the ground stops
  const sx = 640 + (x - keep.rem - 640) * s;
  return sx > keep.x0 - KEEP_HALF && sx < keep.x1 + KEEP_HALF;
}
function keepSpot(g, props, keep) {
  for (let i = props.length - 1; i >= 0; i--) {
    const it = props[i];
    if (KEEP_KIND.test(it.kind) && keptClear(keep, it.x, g.s(it.z))) props.splice(i, 1);
  }
}
function clearYard(props, z0, z1, x0, x1) {
  for (let i = props.length - 1; i >= 0; i--) {
    const it = props[i];
    if (it.z >= z0 && it.z < z1 && it.x > x0 && it.x < x1) props.splice(i, 1);
  }
}

let wires = { key: '' };
function wireMesh(g, L, z, soft) {   // soft: the green valley, where dark wires at head height cut across the people
  const key = z + '|' + g.hz + (soft ? '|soft' : '');
  if (wires.key !== key) {
    free(wires.m);
    const s = g.s(z), cell = L.cell * L.s / s, k = 1 / s, model = L.models[L.kinds[0][0]][0], b = new Builder(), t = (soft ? 1 : 0.85) / s, col = soft ? [0.47, 0.47, 0.33] : [0.40, 0.35, 0.35];
    for (let i = Math.floor((-700 - 640) / s / cell) - 1; i <= Math.ceil((1980 - 640) / s / cell) + 1; i++) {
      for (const [v, h] of model.meta.wires) {
        const x0 = 640 + i * cell, y = CAM.groundY - h * k, zw = z - v * k;
        const at = (u) => [x0 + u * cell, y + 4 * u * (1 - u) * cell * 0.05, zw];
        for (let j = 0; j < 10; j++) { const p = at(j / 10), q = at((j + 1) / 10); const a = 4 * (j / 10) * (1 - j / 10), c = 4 * ((j + 1) / 10) * (1 - (j + 1) / 10); b.quad([p, q, [q[0], q[1] + t, q[2]], [p[0], p[1] + t, p[2]]], [0, 0, -1], [[a, 1], [c, 1], [c, 1], [a, 1]], col); }
      }
    }
    wires = { key, m: mesh(b), cell, amp: 2.2 / s };
  }
  return wires;
}
const EXTRA = [[1, 1850, 0.3], [3, 1220, 0.4], [4, 1850, 0.55], [4, 780, 0.45], [3, 1680, 0.35]];
const GORGE = 1300, GP = 4096, SPAN = 140, PIER = 560, ROAD = { cycle: 5600, len: 1680 };
function face(b, x0, x1, y0, y1, z, col) { b.quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], null, col); }
function flat(b, x0, x1, y, z0, z1, col) { b.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, -1, 0], null, col); }
function flank(b, x, y0, y1, z0, z1, nx, col) { b.quad([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [nx, 0, 0], null, col); }
function beam(b, x0, y0, x1, y1, w, z, col) {   // a flat iron bar in the plane facing the camera
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, px = -(y1 - y0) / len * w / 2, py = (x1 - x0) / len * w / 2;
  b.quad([[x0 + px, y0 + py, z], [x1 + px, y1 + py, z], [x1 - px, y1 - py, z], [x0 - px, y0 - py, z]], [0, 0, -1], null, col);
}
const CLIFF_ROWS = [
  { z: 7600, P: 16384, seed: 141, yTop: 60, art: { style: { gap: 0.2, needle: 0.08, gapW: [30, 90], wide: [60, 250] }, lit: [196, 160, 158], mid: [152, 128, 150], dark: [112, 100, 142], haze: [180, 166, 188] } },
  { z: 4400, P: 10240, seed: 151, yTop: 560, art: { style: { gap: 0.4, needle: 0.18, gapW: [60, 190], wide: [34, 160] }, lit: [206, 122, 76], mid: [134, 76, 70], dark: [68, 46, 84], haze: [150, 122, 146] } },
  { z: 2900, P: 6144, seed: 173, yTop: 720, art: { style: { gap: 0.66, needle: 0.2, gapW: [130, 420], wide: [30, 130] }, lit: [172, 88, 58], mid: [100, 56, 52], dark: [52, 34, 62], haze: [118, 94, 118] } },
];
const cliffTex = [];
const DUST_P = 5120, WALK_P = 1536;
const SPANS = { z: 4200, P: 20480, x: 2300, yTop: 114, w: 620, h: 209 }, MIST = { z: 7000, P: 12288, y0: 760 }, HAZE = { z: 3500, P: 8192, y0: 1040 }, WRECK = { z: 5100, P: 10240, x: 1500, w: 168, h: 54 }, RAGS = { P: 1540, w: 360, h: 46 };
let floorTex = null, rockTex = null, dustTex = null, walkTex = null, roadTex = null, spanTex = null, mistTex = null, wreckTex = null, ragTex = null, hazeTex = null;
function bridgeMesh(g) {
  const X0 = -1400, X1 = 2700, zf = -56, zr = g.zRail - 24, top = CAM.groundY, out = {};
  let b = new Builder();
  for (let x = X0; x < X1; x += 24) {
    const k = 0.88 + hash(Math.round((x - X0) / 24) % 4, 237) * 0.22;
    face(b, x, x + 24, top + 2, top + 10, zf, [0.30 * k, 0.24 * k, 0.21 * k]);
    face(b, x + 22, x + 24, top + 2, top + 10, zf - 0.2, [0.22, 0.20, 0.21]);
    face(b, x + 10, x + 13, top + 4, top + 7, zf - 0.3, [0.14, 0.11, 0.11]);   // bolt heads
  }
  face(b, X0, X1, top, top + 2.2, zf - 0.5, [0.74, 0.69, 0.58]);
  out.deck = mesh(b);
  b = new Builder();   // the boards themselves: one painted plate, holes cut out of it
  {
    const sc = g.s((zf + zr) / 2);
    if (!walkTex) walkTex = canvasTex(ART.walk(Math.round(WALK_P * sc), Math.round((CAM.groundY - 330) * (g.s(zf) - g.s(zr))), WALK_P / 24), { repeat: true });
    for (let x = X0 - WALK_P * 2; x < X1; x += WALK_P) b.quad([[x, top, zr], [x + WALK_P, top, zr], [x + WALK_P, top, zf], [x, top, zf]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  }
  out.walk = mesh(b);
  b = new Builder();
  const yA = CAM.bankY, yB = 712;
  const iron = (x0, y0, x1, y1, w, z, c, hi) => {
    beam(b, x0 + 3, y0 + 2, x1 + 3, y1 + 2, w, z + 6, c.map((v) => v * 0.56));
    beam(b, x0, y0, x1, y1, w, z, c);
    beam(b, x0 - 2, y0, x1 - 2, y1, 2, z - 0.3, hi);
    beam(b, x0 + 2, y0, x1 + 2, y1, 2, z - 0.4, c.map((v) => v * 0.62));
  };
  for (let x = X0; x < X1; x += SPAN) {
    b.quad([[x, top + 10, zf + 6], [x + 9, top + 10, zf + 6], [x + 9, top + 58, g.zRail - 26], [x, top + 58, g.zRail - 26]], norm([0, 0.6, -0.8]), null, [0.34, 0.28, 0.27]);
    for (const [z, k] of [[g.zFarRail + 16, 0.62], [g.zRail - 20, 1]]) {
      const c = [0.46 * k, 0.33 * k, 0.29 * k], hi = [0.66 * k, 0.50 * k, 0.40 * k];
      iron(x, yA + 14, x + SPAN / 2, yB - 6, 10, z, c, hi);
      iron(x + SPAN / 2, yB - 6, x + SPAN, yA + 14, 10, z, c, hi);
      iron(x, yA + 10, x, yB, 9, z - 0.4, c, hi);
      face(b, x - 7, x + 7, yA + 8, yA + 22, z - 0.8, hi);   // gusset plates
      face(b, x + SPAN / 2 - 8, x + SPAN / 2 + 8, yB - 14, yB - 2, z - 0.8, hi);
      const lit = hi.map((v) => v * 1.35), dk = c.map((v) => v * 0.5), rust = [0.60 * k, 0.30 * k, 0.13 * k], n = Math.round((x - X0) / SPAN) % 4;
      for (const [gx, gy] of [[x, yA + 15], [x + SPAN / 2, yB - 8]]) for (const [dx, dy] of [[-5, -4], [3, -4], [-5, 3], [3, 3]]) { face(b, gx + dx, gx + dx + 3, gy + dy, gy + dy + 3, z - 1.6, dk); face(b, gx + dx, gx + dx + 2, gy + dy - 1, gy + dy, z - 1.7, lit); }
      for (let i = 0; i < 4; i++) {   // rust blooms and their runs
        const u = hash(n, 71 + i), rx = x + (i % 2 ? SPAN - u * SPAN / 2 : u * SPAN / 2) - 2, ry = yA + 14 + u * (yB - yA - 20), w = 2 + hash(n, 75 + i) * 3;
        face(b, rx, rx + w, ry, ry + 3, z - 1.1, rust);
        face(b, rx + 1, rx + 3, ry + 3, ry + 5, z - 1.2, rust.map((v) => v * 0.8));
      }
    }
  }
  for (let x = X0, i = 0; x < X1; x += SPAN, i++) {   // a few walkway boards have sprung loose at the back edge
    const q = hash(i % 4, 93); if (q > 0.26) continue;
    const lift = 12 + q * 60, x0 = x + 20 + q * 200, z = zr - 3;
    beam(b, x0, top - 1, x0 + 46, top - lift, 7, z, [0.44, 0.33, 0.27]); beam(b, x0, top - 4, x0 + 46, top - lift - 3, 2, z - 0.6, [0.62, 0.48, 0.38]);
    face(b, x0 + 42, x0 + 45, top - lift - 1, top - lift + 2, z - 1, [0.16, 0.12, 0.12]);
  }
  for (const [z, k] of [[g.zFarRail + 16, 0.62], [g.zRail - 20, 1]]) {   // chords
    b.box(X0, X1, yA, yA + 12, z - 1, z + 6, [0.44 * k, 0.32 * k, 0.28 * k], [0.62 * k, 0.48 * k, 0.40 * k]);
    b.box(X0, X1, yB - 6, yB + 6, z - 1, z + 6, [0.40 * k, 0.29 * k, 0.26 * k], [0.56 * k, 0.43 * k, 0.36 * k]);
    for (const cy of [yA, yB - 6]) {
      face(b, X0, X1, cy, cy + 2, z - 1.4, [0.78 * k, 0.60 * k, 0.46 * k]);
      for (let x = X0, i = 0; x < X1; x += 28, i++) {
        face(b, x, x + 3, cy + 5, cy + 8, z - 1.5, [0.20 * k, 0.14 * k, 0.14 * k]); face(b, x, x + 2, cy + 4, cy + 5, z - 1.6, [0.74 * k, 0.58 * k, 0.46 * k]);
        const q = hash(i % 20, cy);
        if (q < 0.4) face(b, x + 6 + q * 20, x + 14 + q * 34, cy + 3 + q * 8, cy + 10, z - 1.3, [0.58 * k, 0.29 * k, 0.13 * k]);
      }
    }
  }
  out.truss = mesh(b);
  b = new Builder();
  for (let x = X0; x < X1; x += PIER) {
    const z0 = g.zRail - 14, z1 = g.zFarRail + 14, c = [0.36, 0.29, 0.29], lit = [0.50, 0.40, 0.35], air = [0.36, 0.38, 0.50];
    const fade = (col, y) => { const f = Math.max(0, Math.min(1, (y - 800) / 450)); return col.map((v, i) => v + (air[i] - v) * f); };
    b.box(x + 4, x + 56, yB + 4, yB + 18, z0 - 4, z1 + 4, lit, lit);
    for (let y = yB + 18, n = 0; y < GORGE; y += 44, n++) {
      const w = y < 930 ? 16 : 19, y1 = Math.min(GORGE, y + 44);
      const tone = 0.91 + hash(n, 313) * 0.15;
      b.box(x + 30 - w, x + 30 + w, y, y1, z0, z1, fade(c.map((v) => v * tone), y), fade(lit, y));
      flank(b, x + 30 - w - 0.1, y, y1, z0, z1, -1, fade([0.46, 0.37, 0.33], y));
      flank(b, x + 30 + w + 0.1, y, y1, z0, z1, 1, fade([0.25, 0.25, 0.31], y));
      face(b, x + 30 + w - 5, x + 30 + w, y, y1, z0 - 0.4, fade([0.29, 0.26, 0.29], y));
      for (let j = 0; j < 4; j++) {
        const px = x + 32 - w + hash(n * 11 + j, 315) * (w * 2 - 6), py = y + 4 + hash(n * 13 + j, 317) * 32;
        face(b, px, px + 2 + hash(n + j, 319) * 4, py, py + 2, z0 - 0.8, fade(j % 3 ? [0.40, 0.33, 0.32] : [0.29, 0.26, 0.29], y));
      }
      face(b, x + 30 - w, x + 30 - w + 3, y, y1, z0 - 0.5, fade(lit, y));
      face(b, x + 30 - w, x + 30 + w, y1 - 3, y1, z0 - 0.6, fade([0.24, 0.18, 0.19], y));
      face(b, x + (n % 2 ? 24 : 36), x + (n % 2 ? 26 : 38), y, y1 - 3, z0 - 0.6, fade([0.27, 0.21, 0.22], y));
      if (n % 3 === 1) face(b, x + 36 - w, x + 44 - w, y + 9, y + 30, z0 - 0.7, fade([0.48, 0.25, 0.14], y));
    }
    b.box(x + 6, x + 54, 930, 944, z0 - 6, z1 + 6, fade(lit, 930), fade(lit, 930));   // a ledge: it gives the height a scale
  }
  out.piers = mesh(b);
  b = new Builder();
  if (!floorTex) floorTex = canvasTex(ART.gorgeFloor(), { repeat: true, mip: true });
  {
    const x0 = -20480, x1 = 24576, z0 = -520, z1 = 8000, u = (v) => v / 1024;
    b.quad([[x0, GORGE, z1], [x1, GORGE, z1], [x1, GORGE, z0], [x0, GORGE, z0]], [0, -1, 0], [[u(x0), u(z1)], [u(x1), u(z1)], [u(x1), u(z0)], [u(x0), u(z0)]], null);
  }
  out.floor = mesh(b);
  if (!rockTex) rockTex = canvasTex(ART.gorgeRock());
  b = new Builder();
  const A = -6000 - GP, Z = 7400, at = (x) => ((Math.floor(x / 128) % (GP / 128)) + GP / 128) % (GP / 128);
  const bend = (x) => 5300 + 650 * Math.sin((x / GP) * Math.PI * 4) + 240 * Math.sin((x / GP) * Math.PI * 10 + 1);
  for (let x = A; x < Z; x += 128) {
    const z0 = bend(x), z1 = bend(x + 128);
    for (const [dy, a, w, c] of [[1.0, -220, 1500, [0.58, 0.42, 0.34]], [2.0, 0, 1060, [0.13, 0.36, 0.46]], [2.5, 90, 300, [0.30, 0.58, 0.66]], [3.0, 420, 100, [0.90, 0.96, 0.90]]]) {
      const y = GORGE - dy, wob = dy === 3.0 ? hash(at(x), 91) * 48 : 0, len = dy === 3.0 ? (hash(at(x), 93) < 0.6 ? 58 : 0) : 128;   // the glint comes in short pieces
      if (len) b.quad([[x, y, z0 + a + w + wob], [x + len, y, z0 + a + w + wob + (z1 - z0) * len / 128], [x + len, y, z0 + a + wob + (z1 - z0) * len / 128], [x, y, z0 + a + wob]], [0, -1, 0], null, c);
    }
    for (let j = 0; j < 4; j++) {   // small stones beside the water and on the floor
      const i = at(x), bx = x + hash(i, 101 + j) * 100, bz = 500 + hash(i, 111 + j) * 3000, w = 12 + hash(i, 121 + j) * 26, h = 6 + hash(i, 131 + j) * 16;
      if (bz > bend(bx) - 250 && bz < bend(bx) + 1300) continue;
      const l = bx + w * 0.18, r = bx + w * (0.55 + hash(i, 141 + j) * 0.3), t = GORGE - h;
      const u = 0.08 + hash(i, 151 + j) * 0.35, v = 0.08 + hash(i, 161 + j) * 0.35;
      const uv = [[u, v], [u + 0.45, v], [u + 0.45, v + 0.45], [u, v + 0.45]];
      const sl = GORGE - h * (0.35 + hash(i, 171 + j) * 0.35), sr = GORGE - h * (0.3 + hash(i, 181 + j) * 0.4), a0 = bx - w * 0.06, a1 = bx + w * 1.08;
      b.quad([[a0, sl, bz], [a1, sr, bz], [bx + w * 0.94, GORGE, bz], [bx + w * 0.04, GORGE, bz]], [0, 0, -1], uv, [0.28, 0.19, 0.20]);
      b.quad([[l, t, bz], [r, t + h * 0.18, bz], [a1, sr, bz], [a0, sl, bz]], [0, 0, -1], uv, [0.33, 0.23, 0.23]);
      b.quad([[l, t, bz + w * 0.5], [r, t + h * 0.18, bz + w * 0.5], [r, t + h * 0.18, bz], [l, t, bz]], [0, -1, 0], uv, [0.46, 0.32, 0.27]);
    }
  }
  out.rocks = mesh(b);
  b = new Builder();   // wind dust under the bridge
  {
    const z = 1500, y0 = 850, y1 = 960, sc = g.s(z), per = DUST_P;
    if (!dustTex) dustTex = canvasTex(ART.dust(Math.round(per * sc), Math.round((y1 - y0) * sc)), { repeat: true });
    for (let k = -2; k <= 1; k++) b.quad([[k * per, y0, z], [(k + 1) * per, y0, z], [(k + 1) * per, y1, z], [k * per, y1, z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  }
  out.dust = mesh(b);
  CLIFF_ROWS.forEach((row, r) => {   // painted plates, one screen px per texel
    b = new Builder();
    const sc = g.s(row.z), x1 = (k) => k * row.P;
    if (!cliffTex[r]) cliffTex[r] = canvasTex(ART.mesa({ W: Math.round(row.P * sc), H: Math.round((GORGE - row.yTop) * sc), seed: row.seed, ...row.art }), { repeat: true });
    for (let k = -2; k <= 0; k++) b.quad([[x1(k), row.yTop, row.z], [x1(k + 1), row.yTop, row.z], [x1(k + 1), GORGE, row.z], [x1(k), GORGE, row.z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
    out['cliff' + r] = mesh(b);
  });
  const card = (b, x0, x1, y0, y1, z) => b.quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  {
    const sc = g.s(SPANS.z), wide = SPANS.w / sc, tall = SPANS.h / sc;
    if (!spanTex) spanTex = canvasTex(ART.hangingBridge(SPANS.w, SPANS.h));
    b = new Builder();
    for (let k = -2; k <= 0; k++) card(b, SPANS.x + k * SPANS.P, SPANS.x + k * SPANS.P + wide, SPANS.yTop, SPANS.yTop + tall, SPANS.z);
    out.span = mesh(b);
    const sm = g.s(MIST.z);
    if (!mistTex) mistTex = canvasTex(ART.mist(Math.round(MIST.P * sm), Math.round((GORGE - MIST.y0) * sm), [150, 136, 164], [212, 190, 186], 3, 0.86), { repeat: true });
    b = new Builder();
    for (let k = -2; k <= 0; k++) card(b, k * MIST.P, (k + 1) * MIST.P, MIST.y0, GORGE, MIST.z);
    out.mist = mesh(b);
    const sh = g.s(HAZE.z);
    if (!hazeTex) hazeTex = canvasTex(ART.mist(Math.round(HAZE.P * sh), Math.round((GORGE - HAZE.y0) * sh), [120, 108, 140], [178, 160, 170], 11, 0.5), { repeat: true });
    b = new Builder();
    for (let k = -2; k <= 0; k++) card(b, k * HAZE.P, (k + 1) * HAZE.P, HAZE.y0, GORGE, HAZE.z);
    out.haze = mesh(b);
    const sw = g.s(WRECK.z);
    if (!wreckTex) wreckTex = canvasTex(ART.wreckCar(WRECK.w, WRECK.h));
    b = new Builder();
    for (let k = -2; k <= 0; k++) card(b, WRECK.x + k * WRECK.P, WRECK.x + k * WRECK.P + WRECK.w / sw, GORGE - 6 - WRECK.h / sw, GORGE - 6, WRECK.z);
    out.wreck = mesh(b);
    const zr2 = g.zRail - 22, sr = g.s(zr2), y0 = CAM.bankY + 8;
    if (!ragTex) ragTex = [0, 1, 2].map((f) => canvasTex(ART.tatters(RAGS.w, RAGS.h, f)));
    b = new Builder();
    for (let x = -1400 - RAGS.P; x < 2700 + RAGS.P; x += RAGS.P) card(b, x, x + RAGS.w / sr, y0, y0 + RAGS.h / sr, zr2);
    out.rags = mesh(b);
  }
  b = new Builder();
  const L = ROAD.len, ze = -74, zb = g.zFarRail + 46, zFace = ze - 5, back = zb + 130, yFace = top + 2, hFace = 230;
  const PIER_W = 84, SILL_W = 26;
  if (!roadTex) {
    const sc = g.s((ze + zr) / 2), sf = g.s(zFace), wall = { shape: 'face', lit: [124, 84, 66], mid: [90, 62, 54], dark: [56, 40, 44], haze: [70, 58, 70] };
    roadTex = {
      top: canvasTex(ART.roadTop(Math.round(L * sc), Math.round((CAM.groundY - 330) * (g.s(ze) - g.s(zr))))),
      face: canvasTex(ART.roadFace(Math.round(L * sf), Math.round(hFace * sf))),
      bed: canvasTex(ART.calm(ART.ballast(null), 0.55), { repeat: true, mip: true }),
      flank: canvasTex(ART.calm(ART.cliff({ W: Math.round((back - ze) * sf * 0.8), H: Math.round(hFace * sf), seed: 173, ...wall, lit: [96, 66, 56], mid: [72, 50, 46], dark: [46, 33, 38] }), 0.5)),
      ridge: [[124, 251, 142, 0.76], [90, 261, 84, 1]].map(([dz, seed, h, k]) => canvasTex(ART.tail(ART.cliff({ W: Math.round(L * g.s(zb + dz)), H: Math.round(h * g.s(zb + dz)), seed, shape: 'ridge', fade: 0,
        lit: [136, 94, 72].map((v) => v * k), mid: [100, 68, 58].map((v) => v * k), dark: [62, 43, 46].map((v) => v * k), haze: [96, 104, 130] })))),
      pier: canvasTex(ART.pier(Math.round(PIER_W * g.s(zFace - 5)), Math.round(hFace * g.s(zFace - 5)), true)),
      post: canvasTex(ART.pier(Math.round(46 * g.s(g.zRail - 42)), Math.round(42 * g.s(g.zRail - 42)), false)),
      sill: canvasTex(ART.sill(Math.round(SILL_W * sc), Math.round((CAM.groundY - 330) * (g.s(ze) - g.s(zr))))),
    };
  }
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], plateMesh = (p, n) => { const q = new Builder(); q.quad(p, n, UV, null); return mesh(q); };
  out.roadTop = plateMesh([[0, top - 0.6, zr], [L, top - 0.6, zr], [L, top - 0.6, ze], [0, top - 0.6, ze]], [0, -1, 0]);
  out.roadFace = plateMesh([[0, yFace, zFace], [L, yFace, zFace], [L, yFace + hFace, zFace], [0, yFace + hFace, zFace]], [0, 0, -1]);
  out.roadEnds = [[0, -1, ze, back], [L, 1, back, ze]].map(([x, nx, a, c]) => plateMesh([[x + nx * 2, yFace, a], [x + nx * 2, yFace, c], [x + nx * 2, yFace + hFace, c], [x + nx * 2, yFace + hFace, a]], [nx, 0, 0]));
  out.roadBed = (() => { const q = new Builder(), z = g.zRail - 40.5, k = L / 2048; q.quad([[0, CAM.bankY, z], [L, CAM.bankY, z], [L, top - 0.6, z], [0, top - 0.6, z]], [0, 0, -1], [[0, 0], [k, 0], [k, 0.8], [0, 0.8]], null); return mesh(q); })();
  out.ridge = [124, 90].map((dz, k) => { const h = k ? 84 : 142, z = zb + dz; return plateMesh([[0, top - h, z], [L, top - h, z], [L, top, z], [0, top, z]], [0, 0, -1]); });
  const stand = (x, w, y0, y1, z) => plateMesh([[x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z]], [0, 0, -1]);
  out.pier = [0, L].map((x) => stand(x, PIER_W, top - 0.6, top - 0.6 + hFace, zFace - 5));
  out.post = [0, L].map((x) => stand(x, 46, CAM.bankY - 3, top - 1, g.zRail - 42));
  out.sill = [0, L].map((x) => plateMesh([[x - SILL_W / 2, top - 1.4, zr], [x + SILL_W / 2, top - 1.4, zr], [x + SILL_W / 2, top - 1.4, zFace - 5], [x - SILL_W / 2, top - 1.4, zFace - 5]], [0, -1, 0]));
  face(b, 0, L, yFace + hFace, GORGE, zFace, [0.17, 0.13, 0.17]);   // below the painted face it is just dark
  face(b, 0, L, top - 0.6, yFace + 1, ze - 11, [0.76, 0.66, 0.52]);
  for (const [x, nx] of [[0, -1], [L, 1]]) flank(b, x + nx * 2, yFace + hFace, GORGE, nx < 0 ? ze : back, nx < 0 ? back : ze, nx, [0.17, 0.13, 0.17]);
  b.box(0, L, CAM.bankY, top, g.zRail - 40, zb, [0.34, 0.31, 0.30], [0.40, 0.36, 0.34]);   // the bed under the rails
  out.road = mesh(b);
  return out;
}
const TUNNEL_EARTH = [70, 66, 70];
const TUNNEL_BAND = [1.42, 1.46, 1.66];
let gravel = null;
const BAY = 420;   // one tunnel bay (hd3dtunnel.js)
const EXIT = { rem: 4500, end: 2200, span: 9 };   // bays [hallK - span, hallK) stand in the station's hall
let hallK = null, exitCut = null, allHall = false;   // exitCut: { key, k } - remembered for one day's arrival
const isHall = (k) => allHall || (hallK !== null && k < hallK && k >= hallK - EXIT.span);
const zWall = (g) => g.zFarRail + 420;
const imod = (k, n) => ((k % n) + n) % n;
let tunKit = null;
const tun = () => tunKit || (tunKit = TNM.make({ Builder, mesh, canvasTex, draw, free, face, beam, flat, norm, CAM }));
function bays(camX) {
  const out = [];
  for (let k = Math.floor((-1100 - camX) / BAY); k * BAY + camX < 2400; k++) out.push({ k, x: k * BAY + camX, hall: isHall(k), edge: isHall(k) !== isHall(k - 1) });
  return out;
}


const DUNE_ROWS = [
  { z: 4600, P: 9400, h: 520, n: 5, seed: 41, c: { rim: [190, 170, 122], lit: [160, 140, 100], mid: [136, 118, 86], shade: [90, 78, 66] } },
  { z: 2500, P: 6900, h: 390, n: 6, seed: 52, c: { rim: [234, 208, 144], lit: [170, 142, 92], mid: [112, 93, 66], shade: [44, 38, 40] } },   // far apart on purpose: the sand haze takes most of it back
  { z: 900, P: 3900, h: 84, n: 7, seed: 63, ripple: true, c: { rim: [182, 156, 106], lit: [140, 118, 80], mid: [110, 92, 64], shade: [68, 57, 48] } },
];
const PARK = { z: 1850, P: 5200, x: -260, w: 660, h: 236 };   // the big sight of the zone; w, h in screen px
const duneTex = [];
let parkTex = null;
function plateAt(x0, x1, y0, z, rep, P) {
  const b = new Builder(), y1 = CAM.groundY;
  for (let k = -2; k <= rep; k++) b.quad([[x0 + k * P, y0, z], [x1 + k * P, y0, z], [x1 + k * P, y1, z], [x0 + k * P, y1, z]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], null);
  return mesh(b);
}
const MEADOW_ROWS = [
  { z: 4600, P: 9400, h: 460, seed: 21, kind: 'far' },
  { z: 2500, P: 7300, h: 420, seed: 32, kind: 'hill' },
  { z: 1850, P: 5900, h: 300, seed: 43, kind: 'houses' },
  { z: 900, P: 3900, h: 84, seed: 54, kind: 'wall' },
];
const HEART = { z: 2150, P: 6400, x: -377, w: 440, h: 300 };   // the big sight of the valley: the great oak over its village; w, h in screen px
const HEART_GAP = 5;   // see meadowMeshes
const MEADOW_DULL = [0.74, 0.70, 0.66];
const meadowTex = {};
const GREEN_AT = [5, 12, 20, 30], DRY = [1, 0.7, 0.4, 0, 0];
const times = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const greenLevel = (days) => GREEN_AT.filter((n) => days >= n).length;
function meadowMeshes(g, green) {
  const rows = MEADOW_ROWS.map((row, i) => {
    const sc = g.s(row.z), key = i + ':' + green;
    if (!meadowTex[key]) meadowTex[key] = canvasTex(WM.meadow({ W: Math.round(row.P * sc), H: Math.round(row.h * sc), seed: row.seed, kind: row.kind, green }));
    return { m: plateAt(0, row.P, CAM.groundY - row.h, row.z, 0, row.P), tex: meadowTex[key], P: row.P };
  });
  const sc = g.s(HEART.z), pw = HEART.w / sc, ph = HEART.h / sc, key = 'heart:' + green;
  if (!meadowTex[key]) meadowTex[key] = canvasTex(WM.heart(HEART.w, HEART.h, green));
  const heart = { m: plateAt(HEART.x, HEART.x + pw, CAM.groundY - ph, HEART.z, 1, HEART.P), tex: meadowTex[key], P: HEART.P };
  const once = { m: plateAt(HEART.x, HEART.x + pw, CAM.groundY - ph, HEART.z, -2, HEART.P), tex: meadowTex[key], P: HEART.P * HEART_GAP, side: true };
  heart.side = false;
  return [rows[0], rows[1], heart, once, rows[2], rows[3]];
}
function desertMeshes(g) {
  const rows = DUNE_ROWS.map((row, i) => {
    const sc = g.s(row.z);
    if (!duneTex[i]) duneTex[i] = canvasTex(ART.dunes({ W: Math.round(row.P * sc), H: Math.round(row.h * sc), seed: row.seed, n: row.n, c: row.c, ripple: row.ripple }));
    return { m: plateAt(0, row.P, CAM.groundY - row.h, row.z, 0, row.P), tex: duneTex[i], P: row.P };
  });
  const sc = g.s(PARK.z), pw = PARK.w / sc, ph = PARK.h / sc;
  const pic = typeof PICS !== 'undefined' && PICS.img ? PICS.img['scene/desert/park'] : null;
  if (!pic && !parkTex) parkTex = canvasTex(ART.park(PARK.w, PARK.h, DUNE_ROWS[1].c));
  const park = { m: plateAt(PARK.x, PARK.x + pw, CAM.groundY - ph, PARK.z, 1, PARK.P), tex: pic ? imgTex(pic) : parkTex, P: PARK.P };
  return [rows[0], rows[1], park, rows[2]];
}
function dropScene(b) {
  for (const k of ['parts']) if (b[k]) for (const p of b[k]) freePlate(p);
  for (const k of ['ground', 'shoulder', 'bankTop', 'bankFront', 'clutter', 'small', 'sleepers', 'smear', 'rails', 'joints', 'grass', 'deck', 'puff', 'rags']) free(b[k]);
  for (const m of b.under || []) free(m);
  for (const m of b.gear || []) free(m);
  for (const it of b.pass || []) free(it.m);
  for (const m of Object.values(b.bridge || {})) free(m);
  for (const T of [b.tunnel, b.join]) if (T) tun().dispose(T);
  if (b.vault) { free(b.vault.m); free(b.vault.fan); free(b.vault.dust); }
  if (b.hub) { b.hub.meshes.forEach((v) => free(v.m)); if (b.hub.bogie) free(b.hub.bogie.m); if (b.hub.bridge) free(b.hub.bridge.m); }
}
let vaultKept = null;
export const SMEAR_V = 540;   // px/s of the lane: faster than this the sleepers are drawn blurred (30 pictures a second turns them backwards near 690)
const SMEAR_P = 1840;
export const SPIN_V = 220;   // faster than this the wheel holes would seem to turn backwards: the wheel is drawn blurred by its own turning
const spun = new Map();
export function spunWheel(img) {
  let c = spun.get(img); if (c) return c;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'), hw = img.width / 2, hh = img.height / 2;
  for (let i = 0; i < 24; i++) {
    x.save(); x.globalAlpha = 1 / (i + 1); x.translate(hw, hh); x.rotate((i * Math.PI) / 12); x.drawImage(img, -hw, -hh); x.restore();
  }
  const r = Math.min(hw, hh);
  x.globalCompositeOperation = 'source-atop'; x.lineWidth = Math.max(2, r * 0.16);
  x.strokeStyle = 'rgba(222,208,184,0.85)'; x.beginPath(); x.arc(hw, hh, r * 0.6, -0.45, 0.45); x.stroke();
  x.strokeStyle = 'rgba(20,16,14,0.55)'; x.beginPath(); x.arc(hw, hh, r * 0.6, 2.7, 3.6); x.stroke();
  spun.set(img, c);
  return c;
}
const PASS_P = 5200;
const PASS = {
  home: { back: [[0, 'pole'], [1500, 'signal'], [3350, 'sign']], front: [[700, 'stub'], [2900, 'drift'], [4100, 'sleepers']] },
  sand: { back: [[200, 'lean'], [1900, 'sign'], [3500, 'lean']], front: [[900, 'drift'], [3100, 'stub']] },
  storm: { back: [[100, 'lamp'], [1750, 'signal'], [3600, 'lamp']], front: [[800, 'rail'], [2600, 'rail'], [4300, 'rail']] },
  star: { back: [[0, 'pillar'], [1350, 'pillar'], [2900, 'pillar'], [4000, 'pillar']], front: [] },
  warm: { back: [[300, 'wood'], [2100, 'sign'], [3700, 'wood']], front: [[1100, 'fence'], [4000, 'fence']] },
};
const ROAD_PICS = { pole: ['pole'], signal: ['signal'], lamp: ['lamp'], pillar: ['pillar_concrete', 'pillar_steel'], sign: ['sign_warning', 'sign_arrow'], fence: ['fence'], rail: ['rail'], sleepers: ['sleepers'] };
const ROAD_COPIES = { rail: 6 };   // a short piece of rail alone reads as a table: it needs a long run
const boardMeshes = new Map();
function board(c, n) {   // the picture n times side by side, flat, its foot at 0 (one mesh, kept for good)
  let m = boardMeshes.get(c)?.[n];
  if (!m) {
    const b = new Builder(), W = c.width, H = c.height;
    for (let i = 0; i < n; i++) { const x = (i - n / 2) * W; b.quad([[x, -H, 0], [x + W, -H, 0], [x + W, 0, 0], [x, 0, 0]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    m = { m: mesh(b), tex: imgTex(c) };
    boardMeshes.set(c, Object.assign(boardMeshes.get(c) || {}, { [n]: m }));
  }
  return m;
}
const ROAD_SIZE = { signal: 0.6 };   // the drawn mast at full height stood out over the fight
function passPiece(g, x, kind, front, turn, zid) {
  const names = ROAD_PICS[kind] || [], tone = kind === 'pillar' ? 'pillar' : kind === 'signal' && zid === 'storm' ? 'rock' : front ? 'near' : 'road';
  const pics = names.map((n) => scenePic('road/' + n, tone, ROAD_SIZE[n] || 1));
  if (!pics.length || pics.includes(null)) return { x, front, m: passMesh(g, kind === 'sleepers' ? 'stub' : kind, front) };
  const z = front ? -262 : g.zFarRail + 60;
  return { x, front, z, k: 1 / g.s(z), turn, swap: kind === 'sign', boards: pics.map((c) => board(c, ROAD_COPIES[kind] || 1)) };
}
function passMesh(g, kind, front) {
  const b = new Builder(), G = CAM.groundY, z = front ? -262 : g.zFarRail + 60;
  const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * (k > 1 ? k * 0.94 : k * 1.08)];   // warm in the light, cool in the shade
  const rust = [0.40, 0.25, 0.18], grime = [0.19, 0.17, 0.18];
  const post = (x0, x1, top, col, lean) => {   // a standing post; lean = how far its head is pushed along
    const l = lean || 0, w = x1 - x0, t = Math.max(2, Math.round(w / 4));
    const strip = (a, c, dz, shade) => b.quad([[a + l, top, z - dz], [c + l, top, z - dz], [c, G, z - dz], [a, G, z - dz]], [0, 0, -1], null, shade);
    strip(x0, x1, 0, col); strip(x0, x0 + t, 0.3, tone(col, 1.28)); strip(x1 - t, x1, 0.3, tone(col, 0.72));
    for (let i = 0, y = top + 10; y < G - 8; i++, y += 34) {   // rust runs and grime, a different one each time
      const k = (G - y) / (G - top), px = x0 + l * k + Math.floor(hash(i, x0 + 700) * Math.max(1, w - 4));
      b.quad([[px, y, z - 0.6], [px + 4, y, z - 0.6], [px + 4, y + 6 + hash(i, 71) * 14, z - 0.6], [px, y + 6 + hash(i, 71) * 14, z - 0.6]], [0, 0, -1], null, i % 2 ? rust : grime);
    }
  };
  const worn = (x0, x1, y0, y1, dz, seed) => {
    for (let i = 0; i < 14; i++) {
      const px = x0 + hash(i, seed) * (x1 - x0 - 8), py = y0 + hash(i, seed + 1) * (y1 - y0 - 6), w = 3 + hash(i, seed + 2) * 6;
      b.quad([[px, py, z - dz], [px + w, py, z - dz], [px + w, py + 3 + (i % 3) * 2, z - dz], [px, py + 3 + (i % 3) * 2, z - dz]], [0, 0, -1], null, i % 3 ? rust : grime);
    }
  };
  const box = (x0, x1, y0, y1, col, top, dz) => b.box(x0, x1, y0, y1, z - (dz || 0), z + 8, col, top || col);
  const wood = [0.30, 0.20, 0.13], wood2 = [0.46, 0.32, 0.20], iron = [0.23, 0.21, 0.22], iron2 = [0.36, 0.33, 0.32], stone = [0.17, 0.16, 0.19], paint = [0.52, 0.43, 0.27];
  if (kind === 'pole' || kind === 'wood') {
    post(-7, 7, 232, wood); post(-7, -3, 232, wood2);
    box(-44, 44, 248, 257, wood, wood2); box(-30, 30, 276, 283, wood, wood2);
    for (const x of [-40, -22, 16, 36]) box(x, x + 5, 238, 248, iron2);
  } else if (kind === 'lean') {
    post(-7, 7, 268, wood, 46); box(10, 94, 282, 291, wood, wood2);
  } else if (kind === 'signal') {
    post(-5, 5, 300, iron); box(-17, 17, 282, 350, iron, iron2, 4);
    box(-17, -12, 282, 350, iron2, null, 5); worn(-17, 17, 284, 348, 5, 210);
    box(-6, 6, 292, 304, grime, null, 6); box(-3, 3, 295, 301, [1.74, 0.38, 0.3], null, 7); box(-6, 6, 326, 338, grime, null, 6);
    box(-8, 8, 290, 293, iron2, null, 9); box(-8, 8, 324, 327, iron2, null, 9);
    box(-13, 13, 420, 428, iron2);
  } else if (kind === 'sign') {
    post(-32, -24, 420, iron); post(26, 34, 420, iron); box(-48, 50, 372, 436, iron2, null, 2); box(-42, 44, 378, 430, paint, null, 4);
    for (let i = 0; i < 4; i++) b.quad([[-30 + i * 20, 384, z - 6], [-20 + i * 20, 384, z - 6], [-34 + i * 20, 424, z - 6], [-44 + i * 20, 424, z - 6]], [0, 0, -1], null, [0.30, 0.25, 0.24]);
    box(-42, 44, 378, 383, tone(paint, 1.2), null, 7); box(-42, 44, 425, 430, tone(paint, 0.7), null, 7); worn(-42, 44, 384, 424, 7.5, 230);
  } else if (kind === 'lamp') {
    post(-6, 6, 262, iron); box(-6, 44, 262, 271, iron, iron2); box(30, 52, 270, 288, iron2, null, 4); box(37, 45, 287, 292, [1.9, 1.38, 0.72], null, 5); worn(30, 52, 270, 286, 4.5, 250);
    box(-13, 13, 540, G, iron2);
  } else if (kind === 'pillar') {
    box(-20, 20, 120, G, stone, null, 4); box(-20, -12, 120, G, [0.26, 0.25, 0.29], null, 6);
    box(-27, 27, 250, 268, stone, [0.30, 0.29, 0.33], 8); box(-7, 7, 332, 352, [2.1, 1.35, 0.55], null, 9);
  } else if (kind === 'stub') {   // a distance post. The front things stay under the enemies' feet: 66 px of them at the very bottom of the picture
    post(-6, 6, G - 62, [0.50, 0.47, 0.42]); post(-6, -3, G - 62, [0.66, 0.62, 0.54]); box(-8, 8, G - 66, G - 60, iron2, null, 2); box(-7, 7, G - 50, G - 45, paint, null, 2);
  } else if (kind === 'drift') {   // a broken fence
    for (const [x, h, l] of [[-70, 60, 14], [-18, 46, -6], [34, 64, 18], [78, 30, 4]]) post(x - 6, x + 6, G - h, wood, l);
    box(-82, 58, G - 38, G - 31, wood2, null, 2);
  } else if (kind === 'fence') {
    for (const x of [-90, 0, 90]) post(x - 7, x + 7, G - 60, wood);
    box(-98, 98, G - 52, G - 43, wood2, null, 2); box(-98, 98, G - 28, G - 19, wood2, null, 2);
  } else if (kind === 'rail') {   // the bridge's side rail: a long run of it (a short piece read as a table)
    for (let x = -360; x <= 360; x += 90) post(x - 4, x + 4, G - 52, iron);
    box(-366, 366, G - 56, G - 51, iron2, [0.46, 0.44, 0.46], 2); box(-366, 366, G - 28, G - 25, iron, null, 2);
  }
  return mesh(b);
}

function buildScene(g, F) {
  if (built.vault) { if (vaultKept && vaultKept !== built) dropScene(vaultKept); vaultKept = built; }
  else dropScene(built);
  if (F.vault && vaultKept) {
    if (vaultKept.key === sceneKeyOf(F)) { built = vaultKept; return; }
    dropScene(vaultKept); vaultKept = null;
  }
  const T = F.train, out = { parts: [] };
  const keep = (p) => { out.parts.push(p); return p; };
  let b = new Builder();
  b.quad([[-9000, CAM.groundY, 60000], [10000, CAM.groundY, 60000], [10000, CAM.groundY, -520], [-9000, CAM.groundY, -520]], [0, -1, 0], null, [1, 1, 1]);
  out.ground = mesh(b);
  const X0 = -1400, X1 = 2700, z0 = g.zRail - 52, z1 = g.zRail - 18, z2 = g.zFarRail + 18, z3 = z2 + 34, zFoot = g.zRail - 92;
  const uv = (x, v) => [x / 2048, v], X2 = X1 + 2100;
  b = new Builder();
  const slope = norm([0, -22, -18]), zm = g.zRail - 40, ym = CAM.bankY + 18;
  b.quad([[X0, CAM.bankY, z1], [X2, CAM.bankY, z1], [X2, ym, zm], [X0, ym, zm]], slope, [uv(X0, 0), uv(X2, 0), uv(X2, 1), uv(X0, 1)], [0.82, 0.83, 0.82]);
  out.bankFront = mesh(b);
  b = new Builder();
  b.quad([[X0 - 4000, ym, zm], [X2 + 4000, ym, zm], [X2 + 4000, CAM.groundY, zFoot], [X0 - 4000, CAM.groundY, zFoot]], norm([0, -56, -22]), null, [0.9, 0.9, 0.9]);
  out.shoulder = mesh(b);
  b = new Builder();
  b.quad([[X0, CAM.bankY, z2], [X2, CAM.bankY, z2], [X2, CAM.bankY, z1], [X0, CAM.bankY, z1]], [0, -1, 0], [uv(X0, 0), uv(X2, 0), uv(X2, 1.6), uv(X0, 1.6)], [1, 1, 1]);
  b.quad([[X0, CAM.groundY, z3], [X2, CAM.groundY, z3], [X2, CAM.bankY, z2], [X0, CAM.bankY, z2]], norm([0, -34, 40]), [uv(X0, 0), uv(X2, 0), uv(X2, 0.8), uv(X0, 0.8)], [0.9, 0.9, 0.9]);
  out.bankTop = mesh(b);
  b = new Builder();
  for (let x = X0; x < X1; x += 46) b.box(x, x + 24, CAM.bankY - 5, CAM.bankY, g.zRail - 15, g.zFarRail + 15, [0.25, 0.19, 0.15], [0.45, 0.36, 0.28]);
  out.sleepers = mesh(b);
  b = new Builder();
  {
    const top = CAM.bankY - 5, z0s = g.zRail - 12, z1s = g.zFarRail + 12, depth = z1s - z0s;
    b.box(X0 - SMEAR_P, X1, top, CAM.bankY, z0s, z1s, [0.22, 0.175, 0.14], [0.36, 0.29, 0.23]);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let row = 0; row < 7; row++) {   // the streaks repeat every SMEAR_P, so the wrap shows no seam
      const za = z0s + (depth * row) / 7, list = [];
      for (let x = rnd() * 120; x < SMEAR_P - 60; ) { const len = 40 + rnd() * 110; list.push([x, Math.min(len, SMEAR_P - x), rnd() < 0.55]); x += len + 25 + rnd() * 130; }
      for (let base = X0 - SMEAR_P; base < X1; base += SMEAR_P) {
        for (const [x, len, dark] of list) if (base + x < X1) b.box(base + x, Math.min(X1, base + x + len), top - 0.3, top, za + 2, za + depth / 7 - 3, dark ? [0.24, 0.19, 0.15] : [0.47, 0.38, 0.30]);
      }
    }
  }
  out.smear = mesh(b);
  const PS = PASS[F.zid];
  if (PS) out.pass = ['back', 'front'].flatMap((row) => PS[row].map(([x, kind], i) => passPiece(g, x, kind, row === 'front', i, F.zid)));
  b = new Builder();
  for (const zr of [g.zRail, g.zFarRail]) {
    b.box(X0, X1, CAM.railY + 2.4, CAM.bankY - 4, zr - 1.5, zr + 3, [0.30, 0.31, 0.35]);          // web
    b.box(X0, X1, CAM.railY, CAM.railY + 2.6, zr - 3.5, zr + 4, [0.46, 0.47, 0.50], [0.63, 0.62, 0.61]);   // head (worn steel: the zone light tints it)
  }
  out.rails = mesh(b);
  b = new Builder();
  for (let x = X0; x < X1; x += 240) {
    b.box(x, x + 12, CAM.railY + 1.5, CAM.bankY - 3, g.zRail - 5, g.zRail - 1, [0.22, 0.20, 0.20]);
    b.box(x + 4, x + 7, CAM.railY - 0.3, CAM.railY + 2.8, g.zRail - 4, g.zRail + 4.4, [0.20, 0.18, 0.17]);   // the gap at the joint breaks the bright top
    for (const [dx, w] of [[71, 5], [152, 3], [189, 8]]) b.box(x + dx, x + dx + w, CAM.railY - 0.3, CAM.railY + 1.2, g.zRail - 4, g.zRail + 4.4, [0.34, 0.29, 0.25]);   // rust and dirt on the head
  }
  out.joints = mesh(b);
  b = new Builder();
  const P = 2200;
  for (let i = 0; i < 340; i++) {
    const clump = Math.floor(i / 5), near = clump < 22;
    const zc = near ? -265 + hash(clump, 2) * 165 : z3 + 30 + Math.pow(hash(clump, 2), 1.5) * 800;
    const z = zc + (hash(i, 6) - 0.5) * 24, k = 1 / g.s(z);
    const x = hash(clump, 1) * P + (hash(i, 1) - 0.5) * 70 * k;
    const size = (i % 5 === 0 ? 1.15 : i % 5 < 3 ? 0.85 : 0.6) * (near ? 1 : 0.9), h = 24 * size * k * (near ? 1.3 : 1), w = 32 * size * k * (near ? 1.3 : 1);
    const u0 = Math.floor(hash(i, 4) * 4) / 4, c = 0.85 + hash(i, 5) * 0.3;
    for (let rep = -1; rep <= 1; rep++) {
      const xx = x + rep * P;
      b.quad([[xx, CAM.groundY - h, z], [xx + w, CAM.groundY - h, z], [xx + w, CAM.groundY, z], [xx, CAM.groundY, z]], norm([0, -0.6, -0.4]), [[u0, 0], [u0 + 0.25, 0], [u0 + 0.25, 1], [u0, 1]], [c, c, c]);
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 61) * P, z = zFoot - 7 + hash(i, 62) * 8, h = 6 + hash(i, 63) * 7, w = h * 1.35, u0 = Math.floor(hash(i, 64) * 4) / 4;
    for (let rep = -1; rep <= 1; rep++) b.quad([[x + rep * P, CAM.groundY - h, z], [x + rep * P + w, CAM.groundY - h, z], [x + rep * P + w, CAM.groundY, z], [x + rep * P, CAM.groundY, z]], norm([0, -0.6, -0.4]), [[u0, 0], [u0 + 0.25, 0], [u0 + 0.25, 1], [u0, 1]]);
  }
  out.grass = mesh(b);
  out.clutter = clutterMesh(z3, groundAvg, !!zoneLook(F.zid).meadow);
  const sm = smallMesh(g, z3, zoneLook(F.zid).tunnel); out.small = sm.m; out.rags = sm.rags;
  out.bridge = F.bridge ? bridgeMesh(g) : null;
  out.meadow = !!zoneLook(F.zid).meadow;
  out.dunes = zoneLook(F.zid).sand ? desertMeshes(g) : out.meadow ? meadowMeshes(g, greenLevel(F.tree)) : null;   // painted rows (these two zones have no ruins)
  if (out.meadow) {
    const d = DRY[greenLevel(F.tree)] * (1 - 0.7 * (F.spring || 0)), dry = [1 + 0.07 * d, 1 - 0.02 * d, 1 - 0.1 * d];
    out.tint = { row: dry, ground: times([1.02, 1.0, 0.98], dry), leaf: times(MEADOW_DULL, dry) };
  }
  out.tunnel = zoneLook(F.zid).tunnel ? tun().meshes(g) : null;
  if (F.vault) {
    const vb = new Builder(), d = VA.vaultScene(vb, g, F.vault.camMax), fb = new Builder();
    VA.vaultFan(fb, d.fanR);
    const db = new Builder();
    VA.vaultDust(db, d.lamps);
    out.vault = Object.assign({ m: mesh(vb), fan: mesh(fb), dust: mesh(db) }, d);
  }
  out.hub = F.hubCars ? HUBC.buildHub(g, F.hubCars, { Builder, mesh, imgTex, canvas, pixels, railY: CAM.railY, bankY: CAM.bankY }) : null;
  if (T) {
    const tb = T.tail, oy = CAM.deckScreen - tb.meta.deck_y;
    const nearTop = Math.round(g.hz + (g.deckY - g.hz) * g.s(g.zNear));   // screen y of the deck's near edge: a whole px keeps the art on the pixel grid
    const farTop = Math.round(g.hz + (g.deckY - g.hz) * g.s(g.zFar - 6));   // ... and of its far edge
    out.body = keep(plate(g, tb.img, T.x, nearTop - tb.meta.deck_y, g.zNear, g.zFar - g.zNear, tb.meta.deck_y, tb.img.height));
    out.upper = keep(plate(g, tb.img, T.x, farTop - tb.meta.deck_y, g.zFar - 6, 6, 0, tb.meta.deck_y));   // rail posts and crates stand at the far edge
    b = new Builder();
    const [xa] = g.world(T.x + 34, nearTop, g.zNear), [xb] = g.world(T.deckRight, nearTop, g.zNear);
    const dy = g.deckY - 0.4;
    b.quad([[xa, dy, g.zFar], [xb, dy, g.zFar], [xb, dy, g.zNear], [xa, dy, g.zNear]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    out.deck = mesh(b);   // a hair above the body's own top faces

    out.nearTop = nearTop;
    out.fronts = [];
    for (let i = 1; i <= 3; i++) {
      const fb = T.fronts[(i - 1) % 2]; if (!fb) continue;
      const fx = T.x - PITCH * i, fy = oy + tb.meta.beam_bottom - fb.meta.beam_bottom + (nearTop - CAM.deckScreen);
      out.fronts.push(keep(F.train3d ? frontCar3d(g, fb.img, fx, fy, FRONT3D[(i - 1) % 2]) : plate(g, fb.img, fx, fy, g.zNear, g.zFar - g.zNear)));
    }
    const kR = 1 / g.s(g.zRail), R = T.wheelR;
    out.wheelCy = CAM.railScreen - R;                                   // screen y of an axle: the wheel stands on the rail
    const w = T.wheelImg;
    const wx = Math.round(640 - w.width / 2), wy = Math.round(out.wheelCy - w.height / 2);
    out.wheel = keep(plate(g, w, wx, wy, g.zRail, 5));
    out.wheelFast = keep(plate(g, spunWheel(w), wx, wy, g.zRail, 5));
    out.wheelAxle = g.world(640, out.wheelCy, g.zRail);
    out.farZ = 14;
    out.farK = 1 / g.s(g.zRail + out.farZ);
    const farShrink = g.s(g.zFarRail) / g.s(g.zRail), farRail = g.hz + (CAM.railY - g.hz) * g.s(g.zFarRail);
    out.farQ = g.s(g.zFarRail) * out.farK;
    out.farY = g.world(640, farRail - R * farShrink, g.zRail + out.farZ)[1] - out.wheelAxle[1] * out.farQ;
    out.farCut = nearTop - tb.meta.deck_y + tb.meta.beam_bottom - 4;   // screen row of the side sill: nothing of the far wheel above it
    const bg = T.bogieImg, zb = g.zNear + 3;
    out.bogie = keep(plate(g, bg, Math.round(640 - bg.width / 2), Math.round(out.wheelCy - T.bogieTopOff), zb, 8));
    out.kR = kR;
    out.coupler = T.couplerImg ? keep(plate(g, T.couplerImg, Math.round(640 - T.couplerImg.width / 2), -8, g.zRail + 50, 10)) : null;
    const bot = nearTop - tb.meta.deck_y + tb.meta.beam_bottom;
    out.under = [0, 1, 2, 3].map((i) => {
      const fb = i ? T.fronts[(i - 1) % 2] : tb;
      if (!fb) return null;
      const x = T.x - PITCH * i;
      return underMesh(g, bot, x + fb.meta.bogie_centres_x[0], x + fb.meta.bogie_centres_x[1], !!F.train3d);
    });
    out.gear = [0, 1, 2, 3].map((i) => {
      const fb = i ? T.fronts[(i - 1) % 2] : tb;
      if (!fb) return null;
      const x = T.x - PITCH * i, x0 = x + fb.meta.bogie_centres_x[0] - R - 22, x1 = x + fb.meta.bogie_centres_x[1] + R + 22;
      return gearMesh(g, x0, x1, out.wheelCy, R);
    });
    out.puff = (() => { const q = new Builder(); q.quad([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, -1], null); return mesh(q); })();
    if (F.train3d) {   // the tail car in real depth replaces the flat one's body, far rail and deck top
      free(out.deck);
      out.t3 = tail3d(g, T, keep, F.train3d);
      out.body = out.t3.body; out.upper = out.t3.upper; out.deck = out.t3.deck;
      const top = Math.round(out.wheelCy - T.bogieTopOff);
      const line = CAM.hz + (out.t3.y - CAM.hz) * g.s(zb) / g.s(g.zFarRail - 6);
      const rows = Math.max(0, Math.min(bg.height - 1, Math.ceil(line) - top));
      out.bogieCut = keep(plate(g, bogieCut(bg, rows), Math.round(640 - bg.width / 2), top, zb, 8));
    }
  }
  const H3 = F.title3d;
  if (H3) {
    const fit = { s: H3.s, pk: H3.pk }, depth = (g.zFar - g.zNear) * H3.s, snap = (v) => Math.round(v * H3.pk) / H3.pk;
    out.title = H3.cars.map((c) => {
      const x = snap(c.x), y = snap(c.y);
      if (c.kind !== 'tail') return { car: keep(frontCar3d(g, c.img, x, y, c.kind === 'loco' ? LOCO3D : c.spec === 'seed' ? SEED3D : FRONT3D[c.spec], fit, c.size)) };
      const t3 = tail3d(g, { tail: { img: c.img }, x, deckRight: x + c.deckW * H3.s }, keep, { y: y + 91 * H3.s, depth, z: g.zNear, fit });
      keep({ front: t3.deck });
      return { t3 };
    });
  }
  built = Object.assign(out, { key: sceneKeyOf(F) });
}

function gearMesh(g, x0, x1, cy, R) {
  const b = new Builder();
  const box = (sy0, sy1, z, col, top) => {
    const [X0, Y0] = g.world(x0, sy0, z), [X1, Y1] = g.world(x1, sy1, z);
    b.box(X0, X1, Y0, Y1, z, z + 2, col, top);
  };
  box(cy - R + 6, cy + R * 0.66, g.zRail + 30, [0.07, 0.07, 0.10], [0.07, 0.07, 0.10]);   // shade
  box(cy + 6, cy + 11, g.zRail + 11, [0.24, 0.26, 0.31], [0.40, 0.44, 0.50]);             // axle
  return mesh(b);
}

function underMesh(g, bot, c0, c1, tidy) {
  const b = new Builder(), cx = Math.round((c0 + c1) / 2);
  const box = (sx0, sx1, sy0, sy1, z, dz, col, top) => {
    const [X0, Y0] = g.world(sx0, sy0, z), [X1, Y1] = g.world(sx1, sy1, z);
    b.box(X0, X1, Y0, Y1, z, z + dz, col, top);
  };
  const iron = [0.30, 0.32, 0.36], lit = [0.52, 0.56, 0.62], dark = [0.13, 0.14, 0.18];   // dark steel, like the car pictures' frames
  box(c0, c1, bot + 21, bot + 24, 226, 4, dark, [0.34, 0.37, 0.43]);            // far brake pipe
  box(cx - 36, cx + 30, bot + 5, bot + 18, 178, 12, [0.26, 0.29, 0.34], lit);   // air tank
  box(cx - 33, cx + 27, bot + 6, bot + 8, 177, 1, lit);
  for (const x of [cx - 40, cx + 30]) box(x, x + 4, bot + 7, bot + 16, 180, 8, dark);
  for (const x of [cx - 22, cx + 14]) box(x, x + 3, bot, bot + 19, 175, 2, dark, iron);   // straps
  for (const [a, z] of [[c0 + 30, cx - 40], [cx + 34, c1 - 30]]) box(a, z, bot + 13, bot + 15, 166, 3, iron, lit);   // rods to the bogies
  if (!tidy) for (const x of [cx - 54, cx + 44]) box(x, x + 3, bot + 7, bot + 23, 164, 3, iron, lit);   // levers
  if (!tidy) for (const x of [cx - 66, cx + 60]) for (let k = 0; k < 6; k++) box(x - (k % 2 ? 0 : 1), x + (k % 2 ? 1 : 2), bot + k * 4, bot + k * 4 + 5, 170, 2, iron, lit);   // chains
  box(cx + 36, cx + 41, bot + 9, bot + 14, 165, 2, [0.66, 0.18, 0.12], [0.9, 0.4, 0.25]);   // valve
  return mesh(b);
}

const RIM = norm([-0.85, -0.5, -0.15]), RIM_R = norm([0.85, -0.5, -0.15]);
let modelCacheR = new WeakMap();
function modelMesh(m, right) {   // right: the low sun stands on the right (dawn), so the rim moves to that edge
  const cache = right ? modelCacheR : modelCache, edge = right ? 1 : -1;
  let r = cache.get(m); if (r !== undefined) return r;
  const { vx, vy, vz, vc } = m, n = vx.length, key = (x, y, z) => ((z + 8) * 4096 + Math.round(y * 2) + 2048) * 4096 + Math.round(x * 2) + 2048, set = new Set();
  for (let i = 0; i < n; i++) set.add(key(vx[i], vy[i], vz[i]));
  const b = new Builder();
  for (let i = 0; i < n; i++) {
    const x = vx[i], y = vy[i], z = vz[i], c = vc[i], col = [(c & 255) / 255, ((c >> 8) & 255) / 255, ((c >> 16) & 255) / 255];
    const x0 = x - 0.5, x1 = x + 0.5, y1 = -z, y0 = -z - 1, z0 = -y - 0.5, z1 = -y + 0.5;
    if (!set.has(key(x, y + 1, z))) b.quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], !set.has(key(x + edge, y, z)) || !set.has(key(x, y, z + 1)) ? (right ? RIM_R : RIM) : [0, 0, -1], null, col);
    if (!set.has(key(x, y, z + 1)))b.quad([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [0, -1, 0], null, col);
    if (!set.has(key(x - 1, y, z))) b.quad([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [-1, 0, 0], null, col);
    if (!set.has(key(x + 1, y, z))) b.quad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], null, col);
  }
  r = mesh(b); cache.set(m, r); return r;
}
export const laneDepths = (g) => [2300, 1500, 950, Math.max(660, g.zFar + 260), g.zFar + 130, -250];

const mod = (i, n) => ((i % n) + n) % n;
const RUIN_SEQ = ['apartment', 'factory', 'shop', 'wallBit', 'apartment', 'chimney', 'shop', 'factory', 'wallBit', 'apartment', 'shop', 'factory', 'wallBit', 'apartment', 'shop', 'chimney', 'wallBit', 'factory', 'apartment', 'wallBit'];
const RUIN_NAMES = ['apartment', 'factory', 'shop', 'chimney', 'wallBit'];
const ruinAt = (i, src) => [RUIN_SEQ[mod(i, 20)], src * 20 + mod(i, 20)];
function slotKind(L, i) {
  const li = L.li;
  if (hash(li * 7919 + 3, i) >= L.dens) return null;
  let r = hash(li * 131 + 7, i) * L.wsum;
  for (const [k, wt] of L.kinds) { if (r < wt) return k; r -= wt; }
  return L.kinds[0][0];
}
function carLook(L, i, src) {
  const first = i - mod(i, 64);
  let n = 0;
  for (let j = first; j < i; j++) if (slotKind(L, j) === 'car') n++;
  return mod(n + (first / 64) * 3 + src * 4, 8);
}
function laneItems(g, L, z, camX, out, src = 0) {
  const s = g.s(z), li = L.li, cell = L.cell * L.s / s, m = 200;
  const i0 = Math.floor(((-m - 640) / s - camX) / cell), i1 = Math.ceil(((1280 + m - 640) / s - camX) / cell);
  for (let i = i0; i <= i1; i++) {
    let kind = slotKind(L, i);
    if (!kind) continue;
    if (kind === 'tower' && mod(i, 15) !== 4) kind = 'building';   // one water tower at a time
    const arr = L.models[kind]; if (!arr || !arr.length) continue;
    const model = arr[Math.floor(hash(li * 17 + 11, i) * arr.length) % arr.length];
    const x = 640 + i * cell + (L.regular ? 0 : (hash(li * 29 + 5, i) - 0.5) * cell * 0.6) + camX;
    const k = L.regular ? 1 : 0.85 + hash(li * 71 + 13, i) * 0.35, mir = !L.regular && hash(li * 61 + 2, i) > 0.5;
    if (kind === 'building') {
      const [shape, v] = ruinAt(i, src);
      const zz = (z > 1200 && z < 2000 ? 840 : z) + (hash(li * 43 + 1, i) - 0.5) * 80;
      out.push({ ruin: [shape, v, L.s * 1.5 * [0.88, 1, 1.14][mod(i, 3)]], x, z: zz, k: 1 / g.s(zz), mir: false });
      continue;
    }
    if (kind === 'car') {   // the side picture with thickness instead of the box voxels
      const zz = z + (hash(li * 43 + 1, i) - 0.5) * 60;
      out.push({ ruin: ['car', carLook(L, i, src), 1], x, z: zz, k: (0.92 + (k - 0.85) * 0.4) / g.s(660), mir });   // one world size: a far car looks smaller
      continue;
    }
    out.push({ model, kind, x, z: z + (L.regular ? 0 : (hash(li * 43 + 1, i) - 0.5) * 60), k: k / s, mir });
  }
  return out;
}

function bigRow(g, camX, out) {
  const z = 840, s = g.s(z), cell = 2240 / s;
  for (let i = Math.floor((-1100 / s - camX) / cell), end = Math.ceil((1100 / s - camX) / cell); i <= end; i++) {
    const x = 640 + i * cell + (hash(i, 351) - 0.5) * 240 / s + camX, zz = z + (hash(i, 352) - 0.5) * 80;
    for (let j = out.length - 1; j >= 0; j--) { const it = out[j]; if (it.ruin && RUIN_NAMES.includes(it.ruin[0]) && it.z < 1100 && Math.abs(it.x - x) < 270 / s) out.splice(j, 1); }
    const fac = mod(i, 3) === 2, turn = Math.floor(i / 3), name = fac ? 'factory' : 'apartment';
    const pic = (fac ? mod(turn, 2) === 0 : mod(i, 3) === 0) ? name : null, mir = !!pic && mod(turn, fac ? 4 : 2) === (fac ? 2 : 1);
    out.push({ ruin: [name, 140 + mod(i, 9), 1.38], pic, x, z: zz, k: 1 / g.s(zz), mir, big: true });
  }
}

function ruinRow(g, camX, out, apartments) {
  const z = 840, s = g.s(z), cell = 390 / s;
  for (let i = Math.floor((-840 / s - camX) / cell), end = Math.ceil((840 / s - camX) / cell); i <= end; i++) {
    const x = 640 + i * cell + (hash(i, 331) - 0.5) * cell * 0.45 + camX;
    if (out.some((it) => it.ruin && RUIN_NAMES.includes(it.ruin[0]) && Math.abs(it.x - x) < 230 / s)) continue;
    const zz = z + (hash(i, 332) - 0.5) * 120;
    const [shape, v] = ruinAt(i, 6), step = mod(i, 5);
    const pic = step === 1 ? 'shop' : step === 4 ? 'chimney' : step === 3 && apartments ? 'apartment' : null;
    out.push({ ruin: [pic || shape, v, [0.9, 1.05, 1.2][Math.floor(hash(i, 334) * 3)]], pic, x, z: zz, k: 1 / g.s(zz), mir: !!pic && mod(Math.floor(i / 5), 2) === 1 });
  }
}

const MID = [['lowHouse', 0, 1], ['pole', 0, 1], ['bus', 0, 0.9], ['wallBit', 1, 0.8], ['lowHouse', 1, 0.9], ['pole', 1, 0.82], ['bus', 1, 0.82], ['wallBit', 2, 0.92]];
function midRow(g, camX, out) {
  const z = 1400, s = g.s(z), cell = 200 / s, big = out.filter((it) => it.big).map((it) => (it.x - camX - 640) * g.s(it.z));
  for (let i = Math.floor((-800 / s - camX) / cell), end = Math.ceil((800 / s - camX) / cell); i <= end; i++) {
    const zz = z + (hash(i, 341) - 0.5) * 140;
    const x = 640 + i * cell + (hash(i, 342) - 0.5) * cell * 0.35 + camX;
    if (big.some((u) => Math.abs(u - (x - camX - 640) * g.s(zz)) < 270)) continue;   // nothing stands shoulder to shoulder with a big one
    const house = mod(i, MID.length) === 0;   // the drawn fallen house: once in a round, which is wider than the screen
    out.push({ ruin: MID[mod(i, MID.length)], pic: house ? 'house' : null, x, z: zz, k: 1 / g.s(zz), mir: house && mod(Math.floor(i / MID.length), 2) === 1, far: true });
  }
}
let maxSize = 0;
export const maxTex = () => maxSize || (maxSize = (gl && +gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096);
export function layer(name, w, h) {
  let l = layerCache.get(name);
  if (!l) { const c = canvas(w, h); l = { c, x: c.getContext('2d'), tex: null }; layerCache.set(name, l); }
  if (l.c.width !== w || l.c.height !== h) { l.c.width = w; l.c.height = h; l.key = null; }
  return l;
}
const boardSets = [];
export function sendBoard(i, l) {
  const b = boardSets[i] || (boardSets[i] = { tex: null });
  b.c = l.c; b.key = l.key; b.up = false;
  if (b.key !== 'empty') { upload(b); b.up = true; }
  return b;
}
function upload(l) {
  if (l.up) return l.tex;   // sendBoard has sent it
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (l.tex && l.key && l.sent === l.key) return l.tex;   // a named picture the card already has (the tunnel night sky)
  l.sent = l.key;
  if (!l.tex) { l.tex = canvasTex(l.c); return l.tex; }
  gl.bindTexture(gl.TEXTURE_2D, l.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.c);
  return l.tex;
}

function lightMatrix(dir, xs, ys, zs) {
  const f = dir.map((v) => -v), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const x of xs) for (const y of ys) for (const z of zs) {
    const q = [dot([x, y, z], r), dot([x, y, z], u), dot([x, y, z], f)];
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); }
  }
  lo[2] -= 700; hi[2] += 300;
  const m = new Float32Array(16), axes = [r, u, f];
  for (let row = 0; row < 3; row++) {
    const k = 2 / (hi[row] - lo[row]);
    for (let c = 0; c < 3; c++) m[c * 4 + row] = axes[row][c] * k;
    m[12 + row] = -(hi[row] + lo[row]) / (hi[row] - lo[row]);
  }
  m[15] = 1; return m;
}

let dyn = null;   // one quad, rewritten for boards and the sky
function dynQuad(p, uv) {
  const b = new Builder(); b.quad(p, [0, 0, -1], uv);
  if (!dyn) dyn = mesh(b); else { gl.bindBuffer(gl.ARRAY_BUFFER, dyn.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(b.a)); }
  return dyn;
}

const ZERO = [0, 0, 0], ONE = [1, 1, 1];
const sent = new WeakMap();
function set3(loc, v) {
  if (!loc) return;
  let s = sent.get(loc);
  if (!s) sent.set(loc, s = [NaN, NaN, NaN]);
  else if (s[0] === v[0] && s[1] === v[1] && s[2] === v[2]) return;
  s[0] = v[0]; s[1] = v[1]; s[2] = v[2]; gl.uniform3fv(loc, v);
}
function set1(loc, v) { if (loc && sent.get(loc) !== v) { sent.set(loc, v); gl.uniform1i(loc, v); } }
const WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]];
function drawBoard(bd, lit) {
  const m = dynQuad(bd.corners, bd.uv || WHOLE);
  gl.uniform1i(BU.u_lit, lit ? 1 : 0); if (lit) gl.uniform3fv(BU.u_tint, bd.l.tint || ONE);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bd.tex);
  gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  stats.draws++; stats.tris += m.n / 3;
}
let trainDim = null;   // set while the battle train is drawn: a zone whose light would wash the light side panels out
function draw(P, m, o) {
  if (!m) return;
  const u = P;
  let off = o.off || ZERO;
  if (P === SU && o.view && o.view.shift) off = [off[0] + o.view.shift, off[1], off[2]];
  set3(u.u_off, off); set3(u.u_scl, o.scl || ONE); set3(u.u_rot, o.rot || ZERO);
  if (u.u_sway !== undefined) set3(u.u_sway, o.sway || ZERO);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.tex || white);
  if (u.u_useTex !== undefined) set1(u.u_useTex, o.tex ? 1 : 0);
  if (P === U) {
    set1(u.u_mode, o.mode || 0); set1(u.u_ground, o.ground ? 1 : 0); set1(u.u_screen, o.screen ? 1 : 0);
    const t = o.tint || ONE;
    set3(u.u_view, o.view); set3(u.u_tint, trainDim ? [t[0] * trainDim[0], t[1] * trainDim[1], t[2] * trainDim[2]] : t);
    if (o.ground) set3(u.u_scroll, o.ground);
    if (u.u_mist && sent.get(u.u_mist) !== (o.mist || 0)) { sent.set(u.u_mist, o.mist || 0); gl.uniform1f(u.u_mist, o.mist || 0); }
  }
  gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  stats.draws++; stats.tris += m.n / 3;
}

const OLD_FADE = 260;
let oldPlace = null;   // { key, tex, m }
function drawOldPlace(P, j, view) {
  if (j.edge - OLD_FADE >= 1280) return;
  if (!oldPlace) oldPlace = { key: null, tex: null, m: null };
  if (oldPlace.key !== j.key) {
    if (oldPlace.tex) gl.deleteTexture(oldPlace.tex);
    oldPlace.tex = canvasTex(j.pic); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); oldPlace.key = j.key;
  }
  const b = new Builder(), STEPS = 20;
  const vert = (x, y, al, off) => b.a.push(x, y, 0, 0, 0, -1, (x - off) / 1280, y / 720, al, al, al);
  const colX = (i, y) => i > STEPS ? 1600 : j.edge - OLD_FADE + i * 2 * OLD_FADE / STEPS + 38 * Math.sin(y / 83) + 20 * Math.sin(y / 37);
  const colA = (i) => { const q = Math.min(1, i / STEPS); return q * q * (3 - 2 * q); };
  for (let y = -24; y < 744; y += 24) {   // j.split falls on a row line
    const off = y < j.split ? j.far : j.near;
    for (let i = 0; i <= STEPS; i++) {
      const c = [[colX(i, y), y, colA(i)], [colX(i + 1, y), y, colA(i + 1)], [colX(i + 1, y + 24), y + 24, colA(i + 1)], [colX(i, y + 24), y + 24, colA(i)]];
      for (const k of [0, 1, 2, 0, 2, 3]) vert(c[k][0], c[k][1], c[k][2], off);
    }
  }
  if (!oldPlace.m) oldPlace.m = mesh(b);
  else { gl.bindBuffer(gl.ARRAY_BUFFER, oldPlace.m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.a), gl.DYNAMIC_DRAW); oldPlace.m.n = b.a.length / 11; }
  const blend = gl.isEnabled(gl.BLEND);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  draw(P, oldPlace.m, { view, tex: oldPlace.tex, mode: 8, screen: true });
  if (!blend) gl.disable(gl.BLEND);
  gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
}

let fallback = null;   // no ground art: speckled earth in the zone's colour
function fallbackGround(haze) {
  if (!fallback) fallback = canvas(1024, 512, (x) => {
    const c = (k) => 'rgb(' + haze.map((v) => Math.round(v * 255 * k)).join(',') + ')';
    x.fillStyle = c(0.7); x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 6000; i++) { x.fillStyle = c(0.55 + hash(i, 51) * 0.35); x.fillRect(Math.floor(hash(i, 52) * 1020), Math.floor(hash(i, 53) * 510), 4, 2); }
  });
  return fallback;
}
const ashOf = (ZL, spring) => ZL.meadow ? Math.round((1 - (spring || 0)) * 4) / 4 : 0;   // the valley floor greens day by day
const avgKept = new WeakMap();   // reading a colour back costs tens of ms: once a picture
const SOIL = [134, 104, 72], SOIL_GREEN = [0, 0.15, 0.5, 0.75, 1];   // the low mounds of the valley are soil until it greens
function avgOf(ZL, src, lv = 4) {
  if (ZL.ground) return ZL.meadow ? ZL.ground.map((v, k) => Math.round(SOIL[k] + (v - SOIL[k]) * SOIL_GREEN[lv])) : ZL.ground;
  let v = avgKept.get(src);
  if (!v) {
    const c = canvas(1, 1, (x) => x.drawImage(src, 0, 0, 1, 1)), a = c.getContext('2d').getImageData(0, 0, 1, 1).data;
    avgKept.set(src, v = [a[0], a[1], a[2]]);
  }
  return v;
}
const groundMade = new Map();
const floorKeys = new Set();   // which of them are floors (8 MB each)
function keepFloor(key, c) { groundMade.set(key, c); floorKeys.add(key); }
const once = (key, make) => { let c = groundMade.get(key); if (!c) { c = make(); groundMade.set(key, c); } return c; };
let painter = null;
function groundJob(ZL, avg, ash, lv = 4) {
  const kind = ZL.tunnel || ZL.slab ? 'tunnel' : ZL.accent || '';
  if (ZL.meadow) return { key: 'meadow|' + ash + '|' + lv, fn: 'meadowGround', args: [ash, lv] };
  return { key: [ZL.sand ? 'sand' : 'earth', kind, ...avg].join('|'), fn: ZL.sand ? 'sandGround' : 'ground', args: [avg, kind] };
}
function groundPaint(ZL, avg, ash, lv) {
  const j = groundJob(ZL, avg, ash, lv);
  let c = groundMade.get(j.key);
  if (!c) { c = (ART[j.fn] || WM[j.fn])(...j.args); keepFloor(j.key, c); }   // not there yet: painted here and now
  return c;
}
function painterOf() {
  if (painter !== null) return painter;
  painter = false;
  if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') return painter;
  try {
    painter = new Worker('src/floorpaint.js?v=0.21', { type: 'module' });
    painter.onmessage = (e) => {
      const { key, out } = e.data;
      if (key.startsWith('valley|')) { valleyMade.set(key, out); return; }   // bitmaps: drawn as they are
      if (!groundMade.has(key)) keepFloor(key, canvas(out.width, out.height, (x) => x.drawImage(out, 0, 0)));
      out.close();
    };
    painter.onerror = () => { painter = false; };
  } catch (e) { painter = false; }
  return painter;
}
const groundAsked = new Set();
export function prewarmGround(zid, art, spring, lv = 4) {
  const ZL = zoneLook(zid), src = ZL.ground ? ZL : art;
  if (!src || !painterOf()) return;
  const j = groundJob(ZL, avgOf(ZL, src, lv), ashOf(ZL, spring), lv);
  if (!groundMade.has(j.key) && !groundAsked.has(j.key)) { groundAsked.add(j.key); painterOf().postMessage(j); }
  return j.key;
}
export function warmHubCar(car, night) { if (init()) HUBC.warmCar(car, night, { imgTex, canvas, pixels }); }
export function wantFloors(list) {
  const keep = new Set(list.map((f) => prewarmGround(...f)));
  for (const k of floorKeys) if (!keep.has(k)) { floorKeys.delete(k); groundMade.delete(k); groundAsked.delete(k); }
}
const valleyAsked = new Set();
export function prewarmValley(p) {
  const key = valleyKey(p);
  if (valleyMade.has(key) || valleyAsked.has(key) || !painterOf()) return;
  valleyAsked.add(key); painterOf().postMessage({ key, fn: 'valleyBackdrop', args: [p] });
}
function groundTextures(F) {
  if (!bankTex) {
    bankTex = canvasTex(ART.ballast(null), { repeat: true, mip: true });
    plankTex = canvasTex(ART.deck(), { repeat: true, mip: true });
    smallTex = canvasTex(ART.smallAtlas().c);
  }
  const ZL = zoneLook(F.zid), src = ZL.ground ? ZL : F.ground || fallbackGround(F.haze);
  const ash = ashOf(ZL, F.spring), lv = ZL.meadow ? greenLevel(F.tree) : 4, coat = ash + ':' + lv;   // the valley greens tree by tree
  if (groundSrc !== src || groundAsh !== coat) {
    groundSrc = src; groundAsh = coat;
    if (groundTex) gl.deleteTexture(groundTex);
    if (grassTex) gl.deleteTexture(grassTex);
    groundAvg = avgOf(ZL, src, lv);
    groundTex = canvasTex(F.warmUp ? canvas(1, 1) : groundPaint(ZL, groundAvg, ash, lv), { repeat: true, mip: true });
    if (bankFrontTex) gl.deleteTexture(bankFrontTex);
    const dirt = ZL.bank || groundAvg;
    bankFrontTex = canvasTex(once('bed|' + dirt, () => ART.ballast(dirt)), { repeat: true, mip: true });   // the track bed stays stone even among grass
    grassTex = canvasTex(ZL.meadow ? once('mgrass|' + lv, () => WM.meadowGrass(lv)) : once('grass|' + groundAvg, () => ART.grass(groundAvg)));
  }
}

let hints = null;
export const darkHints = () => hints;
let joinLamps = [];   // screen spots of the wall lamps in a zone join through a tunnel; the 2D side adds a soft glow
export const joinGlow = () => joinLamps;
let doorAt = null;
export const joinDoor = () => doorAt;
function nightHints(g, run) {   // the lit lamps of the running bays, so the dark weather can leave them burning
  return { lamps: tun().spots(g, built.tunnel, run), open: [] };
}

export function warmUp(F) {
  if (!render(Object.assign({}, F, { warmUp: true }))) return;
  groundSrc = null; propsKey = '';
}
let tunWarm = null;
export function warmTunnel(hz) {
  if (!init()) return false;
  const T = tunWarm || (tunWarm = tun().meshes(geo(hz)));
  if (tun().warm(T)) return true;
  tun().dispose(T); tunWarm = null;
  return false;
}

export function render(F) {
  if (!init()) return null;
  const t0 = performance.now(), g = geo(F.hz);
  if (tunKit) tunKit.stamp(t0);   // wall, fixture and light of one frame agree on whether a stuttering lamp is lit
  const d0 = F.dock;
  if (d0 && d0.key && d0.rem > 0 && d0.rem <= EXIT.rem && (!exitCut || exitCut.key !== d0.key)) exitCut = { key: d0.key, k: Math.ceil((EXIT.end - F.camX - d0.rem) / BAY) };
  hallK = d0 && exitCut && exitCut.key === d0.key ? exitCut.k : null;
  allHall = !!F.night || !!(d0 && d0.rest && hallK === null);   // a night halt or a resumed day at rest: the hall all round
  if (cvs.width !== F.w || cvs.height !== F.h) { cvs.width = F.w; cvs.height = F.h; }
  const ww = Math.round(F.w * cost.world), wh = Math.round(F.h * cost.world);   // the world's own size
  stats.draws = 0; stats.tris = 0;
  gl.bindVertexArray(null);
  if ((F.vault || F.station) && ST.artPending()) {   // the station pieces are still being read: a dark frame, never the drawing without them
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, F.w, F.h); gl.clearColor(0.07, 0.055, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return cvs;
  }
  groundTextures(F);
  if (built.key !== sceneKeyOf(F)) buildScene(g, F);
  const lanesFor = zoneLook(F.zid).meadow ? F.zid + ':' + greenLevel(F.tree) : F.zid;
  if (propsKey !== lanesFor) {
    propsKey = lanesFor;
    const lane = zoneLook(F.zid).meadow ? greenLevel(F.tree) : 4;   // the lane trees grow with the valley
    if (lane !== laneSet) { laneSet = lane; WM.setLaneLevel(lane); }
    propLanes = F.props();
    if (zoneLook(F.zid).meadow) propLanes = propLanes.map((L) => {   // the painted rows carry the hills here
      const lush = [0.15, 0.35, 0.65, 1, 1.15][greenLevel(F.tree)];
      const kinds = L && L.kinds.filter((k) => k[0] !== 'hill').map((k) => (k[0] === 'ltree' ? [k[0], k[1] * lush] : k[0] === 'sign' ? [k[0], k[1] * 0.2] : k));
      const thin = L && L.kinds.some((k) => k[0] === 'ltree') ? 0.55 + 0.45 * lush : 1;
      return kinds && kinds.length ? Object.assign({}, L, { kinds, dens: L.dens * thin }) : null;
    });
  }
  const T = F.train;
  const [a, tx, ty] = F.view;
  const bgView = [a, tx, ty];
  const trView = (bob) => { const v = [a, tx + a * F.ox, ty + a * bob]; v.shift = F.ox / g.s(g.zNear); return v; };
  const wrap = (v, p) => ((v % p) + p) % p;
  const sleeperRow = (P, view, tint) => {
    const fast = (F.speed || 0) > SMEAR_V, p = fast ? SMEAR_P : 46;
    draw(P, fast ? built.smear : built.sleepers, { view, off: [wrap(F.camX, p) - (fast ? 0 : p), 0, 0], tint });
  };
  const props = [], zs = laneDepths(g);
  const br = built.bridge;   // over a gorge there is no ground to stand props on
  const vt = F.vault ? built.vault : null, vtX = vt ? -F.vault.cam / g.s(g.zPeople) : 0;   // inside the vault station: the cave stands still in the world
  const tn = built.tunnel, run = tn ? bays(F.camX) : null;
  const jn = !tn && F.join && !F.join.pic && F.join.edge < 1280 ? (built.join || (built.join = tun().meshes(g))) : null;
  const jrun = jn ? bays(F.camX).map((B) => ({ k: B.k, x: B.x, hall: false, edge: false })) : null;
  const now = performance.now() / 1000;
  const portalX = tn && F.join && F.join.portal && F.join.edge < 1360 ? 640 + (F.join.edge - 640) / g.s(tun().zWall(g)) : null;
  const mouthX = jn && F.join.mouth ? 640 + (F.join.edge - 640) / g.s(tun().zWall(g)) : null;
  doorAt = null;   // 2D px: the inner foot of the door pillar, for the shade and the sand veil on the 2D side
  if (mouthX !== null) { const p = tun().doorFoot(g, mouthX); doorAt = { x: a * p[0] + tx, y: a * p[1] + ty, hz: a * F.hz + ty }; }
  if (tn) tun().warm(tn);
  if (jn) tun().warm(jn);
  stats.camX = F.camX; stats.outdoor = tn ? tun().outdoors(g, tn, run) : null;
  const joinWall = (P, view) => {
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, Math.round(F.join.edge * ww / 1280)), 0, ww, wh);
    gl.clear(gl.DEPTH_BUFFER_BIT);   // whatever stood there is behind the wall now
    for (const B of jrun) {
      tun().drawBay(P, jn, B, view, false, now);
    }
    if (!gravel) gravel = { ground: canvasTex(ART.ground(TUNNEL_EARTH, 'tunnel'),{ repeat: true, mip: true }), bank: canvasTex(ART.ballast(TUNNEL_EARTH), { repeat: true, mip: true }) };
    const dim = [0.56, 0.56, 0.68], slide = [wrap(F.camX, 2048) - 2048, 0, 0];
    if (doorAt) {   // the floor and the track change at the foot of the door, not on a straight line down the pillar
      const k = ww / 1280, cx = ww / 2;
      gl.uniform4f(P.u_door, cx, doorAt.x * k - cx, wh - doorAt.y * k, wh - doorAt.hz * k);
    }
    for (const m of [built.ground, built.shoulder]) draw(P, m, { view, tex: gravel.ground, ground: gScroll, tint: dim });
    draw(P, built.bankTop, { view, tex: bankTex, off: slide, tint: dim });
    draw(P, built.bankFront, { view, tex: gravel.bank, off: slide, tint: dim });
    sleeperRow(P, view, dim);
    draw(P, built.rails, { view, tint: dim });
    draw(P, built.joints, { view, off: [wrap(F.camX, 240) - 240, 0, 0], tint: dim });
    if (doorAt) gl.uniform4f(P.u_door, 0, 0, 0, 0);
    gl.disable(gl.SCISSOR_TEST);
  };
  hints = tn ? nightHints(g, run) : null;
  if (hints && portalX !== null) hints.lamps = hints.lamps.filter((l) => l.x < F.join.edge - 40);   // no tunnel lamp out under the sky
  joinLamps = jn ? jrun.filter((B) => imod(B.k, 2) === 0).map((B) => { const p = g.scr(B.x + 216, 192, zWall(g) - 47); return { x: a * p[0] + tx, y: a * p[1] + ty, k: a }; }) : [];
  if (!br && !tn) propLanes.forEach((L, i) => { if (L) laneItems(g, L, zs[i], F.camX, props, i); });
  if (!br && !tn) EXTRA.forEach(([i, z, dens], n) => { const L = propLanes[i]; if (L) laneItems(g, Object.assign({}, L, { li: L.li + 50 + n * 7, dens, regular: false, kinds: L.kinds.filter((k) => k[0] !== 'sprout') }), z, F.camX, props, 5 + n); });
  if (!br && F.zid === 'home') bigRow(g, F.camX, props);
  if (!br && !built.dunes && !tn && !vt) ruinRow(g, F.camX, props, F.zid !== 'home');
  if (!br && F.zid === 'home') { midRow(g, F.camX, props); }
  const dk = F.dock ? dockMesh(g, F.dock.id, F.zid, F.dock.id === 'final' ? greenLevel(F.tree) : 4) : null, dockX = dk ? 640 + (F.dock.cx - 640) / g.s(dk.z) - F.dock.rem : 0;
  const sg = F.station ? signalMesh(g, F.station, F.zid) : null, sigX = sg ? -F.station.scroll / g.s(sg.zMid) : 0;
  if (dk) {   // the station yard is kept clear: nothing stands between the platform and the track
    const half = (DOCK_W / 2 + 80) / g.s(dk.z);
    clearYard(props, g.zFarRail, dk.z + 150, dockX - half, dockX + Math.max(half, (dk.side || 0) / g.s(dk.z)));
  }
  if (sg) clearYard(props, g.zFarRail, sg.z1 + 90, -1e5, 1e5);
  if (F.keep) keepSpot(g, props, F.keep);
  const side = typeof SIDE !== 'undefined' && SIDE.on && !br && !tn && !vt && !sg, sideZ = side ? g.rowZ(520 - SIDE.full - 6) : 0;
  const sideFrom = side && dk ? Math.max(0, a * g.scr(dockX + Math.max((DOCK_W / 2 + 80) / g.s(dk.z), (dk.side || 0) / g.s(dk.z)), 0, dk.z)[0] + tx) : 0;
  if (side) clearYard(props, g.zFarRail, sideZ, -1e5, 1e5);
  if (sg) window.I4NIGHT.openSky(props, g, F.camX, F.station.x0 - F.station.scroll);   // 12-24: no tall ruin stands behind the stop's big thing
  const poleRow = br || tn ? -1 : propLanes.findIndex((L) => L && L.wired), W = poleRow >= 0 && !(side && zs[poleRow] < sideZ) ? wireMesh(g, propLanes[poleRow], zs[poleRow], built.meadow) : null;
  const gScroll = [wrap(F.camX, 102400), ART.GW, ART.GH];
  const solid = (P, view) => {
    const sh = P === SU;
    if (br) {
      const at = (p) => ({ view: bgView, off: [wrap(F.camX, p) - p, 0, 0] });
      if (!sh) {
        draw(P, br.floor, { view: bgView, off: [wrap(F.camX, GP), 0, 0], tex: floorTex });
        draw(P, br.rocks, { view: bgView, off: [wrap(F.camX, GP), 0, 0], tex: rockTex });
        CLIFF_ROWS.forEach((row, r) => draw(P, br['cliff' + r], { view: bgView, off: [wrap(F.camX, row.P), 0, 0], tex: cliffTex[r] }));
        draw(P, br.span, { view: bgView, off: [wrap(F.camX, SPANS.P), 0, 0], tex: spanTex });
        draw(P, br.mist, { view: bgView, off: [wrap(F.camX * 1.25 + performance.now() * 0.02, MIST.P), 0, 0], tex: mistTex });
        draw(P, br.wreck, { view: bgView, off: [wrap(F.camX, WRECK.P), 0, 0], tex: wreckTex });
        draw(P, br.haze, { view: bgView, off: [wrap(F.camX * 1.4 + performance.now() * 0.03, HAZE.P), 0, 0], tex: hazeTex });
        draw(P, br.dust, { view: bgView, off: [wrap(F.camX * 1.5, DUST_P), 0, 0], tex: dustTex });
      }
      draw(P, br.piers, at(PIER));
      draw(P, br.truss, at(PIER));   // four spans of wear stay fixed to the moving iron
      draw(P, br.deck, at(96));
      draw(P, br.walk, { ...at(WALK_P), tex: walkTex });
      if (!sh) draw(P, br.rags, { ...at(RAGS.P), tex: ragTex[Math.floor(performance.now() / 150) % 3] });
      const w = wrap(F.camX, ROAD.cycle);
      for (const x of [w - ROAD.cycle, w]) if (x + ROAD.len > -1400 && x < 2700) {
        const off = [x, 0, 0], on = (m, tex) => draw(P, m, { view: bgView, off, tex });
        on(br.ridge[0], roadTex.ridge[0]); on(br.ridge[1], roadTex.ridge[1]);
        on(br.road); draw(P, br.roadBed, { view: bgView, off, tex: roadTex.bed, tint: [0.74, 0.62, 0.56] }); on(br.roadTop, roadTex.top); on(br.roadFace, roadTex.face); br.roadEnds.forEach((m) => on(m, roadTex.flank));
        for (const k of ['post', 'sill', 'pier']) br[k].forEach((m) => on(m, roadTex[k]));
      }
    } else if (tn) {
      if (!sh) {
        draw(P, built.ground, { view: bgView, tex: groundTex, ground: gScroll, tint: TUNNEL_BAND });
        draw(P, built.shoulder, { view: bgView, tex: groundTex, ground: gScroll, tint: TUNNEL_BAND });
        draw(P, built.bankTop, { view: bgView, tex: bankTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
        draw(P, built.bankFront, { view: bgView, tex: bankFrontTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
      }
      draw(P, built.small, { view: bgView, tex: smallTex, off: [wrap(F.camX, SMALL_P) - SMALL_P / 2, 0, 0] });
      if (!sh) draw(P, tn.far, { view: bgView });   // behind the wall inside the tunnel, so it can stay on
      if (portalX !== null && !sh) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, Math.max(0, Math.round(F.join.edge * ww / 1280)), wh); }
      for (const B of run) {
        if (portalX !== null && B.x >= portalX) continue;
        if (B.hall) tun().drawHall(P, tn, B, bgView, sh, (F.station || F.dock || {}).id); else tun().drawBay(P, tn, B, bgView, sh, now);
        if (B.edge) draw(P, tn.mouth, { view: bgView, off: [B.x, 0, 0], tex: tn.tex.grain });
      }
      if (portalX !== null) { gl.disable(gl.SCISSOR_TEST); draw(P, tn.mouth, { view: bgView, off: [portalX, 0, 0], tex: tn.tex.grain }); }
    } else if (vt) {
      if (!sh) {
        for (const m of [built.ground, built.shoulder]) draw(P, m, { view: bgView, tex: groundTex, ground: gScroll, tint: [1.06, 1.0, 0.98] });
        draw(P, built.bankTop, { view: bgView, tex: bankTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
        draw(P, built.bankFront, { view: bgView, tex: bankFrontTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
      }
      draw(P, vt.m, { view: bgView, tex: stTex(), off: [vtX, 0, 0] });
      if (!sh) {
        vt.fans.forEach((f, i) => {
          const rot = [F.vault.t * 0.55 + i * 0.9 + 0.001, 0, 0], scl = [f.k, f.k, 1];
            draw(P, vt.fan, { view: bgView, off: [f.at[0] + vtX, f.at[1], f.at[2]], scl, rot });
        });
        draw(P, vt.dust, { view: bgView, off: [vtX + 9 * Math.sin(F.vault.t * 0.21), 14 * Math.sin(F.vault.t * 0.13 + 1.7), 0] });
      }
    } else {
      if (!sh) {
        draw(P, built.ground, { view: bgView, tex: groundTex, ground: gScroll, tint: built.meadow ? built.tint.ground : [1.24, 1.18, 1.1] });
        draw(P, built.shoulder, { view: bgView, tex: groundTex, ground: gScroll, tint: built.meadow ? built.tint.ground : [1.24, 1.18, 1.1] });
        draw(P, built.bankTop, { view: bgView, tex: bankTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
        draw(P, built.bankFront, { view: bgView, tex: bankFrontTex, off: [wrap(F.camX, 2048) - 2048, 0, 0] });
        if (W && !F.keep) draw(P, W.m, { view: bgView, off: [wrap(F.camX, W.cell), 0, 0], sway: [W.amp, F.trainX * 0.014, 2] });
        if (built.dunes) for (const d of built.dunes) if (d.side === undefined || d.side === side) draw(P, d.m, { view: bgView, tex: d.tex, tint: built.meadow ? built.tint.row : undefined, off: [wrap(F.camX, d.P), 0, 0] });   // they cast no shadow: soft light
        if (!built.dunes || built.meadow) draw(P, built.grass, { view: bgView, tex: grassTex, tint: built.meadow ? built.tint.leaf : undefined, off: [wrap(F.camX, 2200) - 1100, 0, 0], sway: [built.meadow ? 3.4 : 1.6, F.trainX * 0.022, 0] });   // the meadow lies down in the wind
      }
      draw(P, built.clutter, { view: bgView, off: [wrap(F.camX, CLUTTER) - CLUTTER, 0, 0] });
      draw(P, built.small, { view: bgView, tex: smallTex, off: [wrap(F.camX, SMALL_P) - SMALL_P / 2, 0, 0] });
      draw(P, built.rags, { view: bgView, tex: smallTex, off: [wrap(F.camX, SMALL_P) - SMALL_P / 2, 0, 0], sway: [1.8, F.trainX * 0.031, 1] });
    }
    if (F.speed != null && !vt && built.pass && !sg) for (const it of built.pass) {
      const x = wrap(F.camX + it.x, PASS_P) - 1100;
      if (x < -500 || x > 1900 || (side && !it.front) || (dk && !it.front && Math.abs(x - dockX) < (DOCK_W / 2 + 260) / g.s(dk.z)) || (portalX !== null && x >= portalX - 40)) continue;
      if (F.keep && !it.front && keptClear(F.keep, wrap(F.camX - F.keep.rem + it.x, PASS_P) - 1100 + F.keep.rem, g.s(g.zFarRail + 60))) continue;
      if (!it.boards) { draw(P, it.m, { view: bgView, off: [x, 0, 0] }); continue; }
      const b = it.boards[mod(it.turn + (it.swap ? Math.floor((F.camX + it.x) / PASS_P) : 0), it.boards.length)];
      draw(P, b.m, { view: bgView, off: [x, CAM.groundY, it.z], scl: [it.k, it.k, it.k], tex: b.tex });
    }
    sleeperRow(P, bgView);
    draw(P, built.rails, { view: bgView });
    draw(P, built.joints, { view: bgView, off: [wrap(F.camX, 240) - 240, 0, 0] });
    if (side && !sh && sideFrom < 1280) {   // our own track and its bed again, SIDE.dy px higher on screen: same size, same speed; it casts no shadow
      const v2 = [a, tx, ty - a * SIDE.dy], dim = [0.86, 0.86, 0.9], slide = [wrap(F.camX, 2048) - 2048, 0, 0];
      gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(sideFrom * ww / 1280), 0, ww, wh);
      draw(P, built.bankTop, { view: v2, tex: bankTex, off: slide, tint: dim });
      draw(P, built.bankFront, { view: v2, tex: bankFrontTex, off: slide, tint: dim });
      sleeperRow(P, v2, dim);
      draw(P, built.rails, { view: v2, tint: dim });
      draw(P, built.joints, { view: v2, off: [wrap(F.camX, 240) - 240, 0, 0], tint: dim });
      gl.disable(gl.SCISSOR_TEST);
    }
    if (sh && !br && (!built.dunes || built.meadow) && !tn && !vt) draw(P, built.grass, { tex: grassTex, off: [wrap(F.camX, 2200) - 1100, 0, 0] });
    for (const [S, x] of [[dk, dockX], [sg, sigX]]) if (S && S.ledge) { const off = [x, 0, 0]; draw(P, S.ledge.stone, { view: bgView, off }); if (!sh) { draw(P, S.ledge.rock, { view: bgView, off, tex: S.ledge.tex }); draw(P, S.ledge.back, { view: bgView, off, tex: S.ledge.backTex }); } }
    if (dk) { draw(P, dk.m, { view: bgView, tex: stTex(), off: [dockX, 0, 0] }); const f = sh ? null : animMesh(dk, F.dock.t); if (f) draw(P, f, { view: bgView, tex: stTex(), off: [dockX, 0, 0] }); }
    if (sg) { draw(P, sg.m, { view: bgView, tex: stTex(), off: [sigX, 0, 0] }); const f = sh ? null : animMesh(sg, F.station.t); if (f) draw(P, f, { view: bgView, tex: stTex(), off: [sigX, 0, 0] }); }
    if (!sh && built.hub && F.hubCars) {   // the train in the vault and at a stop: built in the middle of the screen, carried to its place
      const h = built.hub, C = F.hubCars, s0 = g.s(h.z0), sm = g.s(h.z0 + 20), seen = (cx) => cx > -420 && cx < 1700;
      const put = (m, tex, cx, s1) => draw(P, m, { view: bgView, tex, mode: 5, off: [(cx - 640) / (s1 || s0), 0, 0] });
      if (h.wheel) for (const cx of C.bogies) put(h.wheel.m, h.wheel.tex, cx);
      if (h.bogie) for (const cx of C.bogies) put(h.bogie.m, h.bogie.tex, cx);
      for (const it of C.gangs) { const p = h.gangs.get(HUBC.gangKey(it)); if (p && seen(it.cx)) put(p.m, p.tex, it.cx, sm); }
      C.list.forEach((c, i) => {
        const p = h.meshes.get(c.id), u = h.belly[i];
        if (!p || !seen(c.cx)) return;
        put(p.m, p.tex(c.lit), c.cx);
        if (u) put(u.m, u.tex, c.cx);
      });
    }
    for (const it of props) {
      if (it.z < 0) continue;   // foreground props are drawn after the boards
      if (it.ruin) {
        const r = ruinMesh(it), o = { view: bgView, off: [it.x, CAM.groundY, it.z], scl: [it.mir ? -it.k : it.k, it.k, it.k] };
        if (it.far && P === SU) continue;   // half-way row: beyond where a cast shadow could be seen
        if (F.night && it.big) o.tint = [0.83, 0.83, 0.82];   // at night the tall walls floated in front of everything else
        if (F.bigMist && it.big) o.mist = F.bigMist;
        draw(P, r.front, Object.assign({ tex: r.tex }, o)); if (!it.far) draw(P, r.side, o);   // half way out the thickness is a pixel or two
        continue;
      }
      const m = modelMesh(it.model, ZL.rimRight);
      const po = { view: bgView, off: [it.x, CAM.groundY, it.z], scl: [it.mir ? -it.k : it.k, it.k, it.k] };
      if (built.meadow) po.tint = built.tint.leaf;   // the flat view's leaves are close to the sprout green: keep that one for sprouts
      draw(P, m, po);
    }
    if (jn && !sh) { joinWall(P, bgView); if (mouthX !== null) draw(P, jn.mouth, { view: bgView, off: [mouthX, 0, 0], tex: jn.tex.grain }); }
    if (F.join && F.join.pic && !sh) drawOldPlace(P, F.join, bgView);
    if (T && built.body) {
      const plateDraw = (p, o) => { draw(P, p.front, Object.assign({}, o, { tex: p.tex })); draw(P, p.side, o); };
      const k = 1 / g.s(g.zNear), bob = F.bob;
      const dust = (car, dips) => {
        const amt = F.wheelDust || 0; if (amt <= 0) return;
        const z = g.zRail - 6, k = 1 / g.s(z);
        for (let j = 0; j < car.wheelX.length; j++) {
          const sx = T.x + car.wheelX[j], dip = dips ? dips[j < 2 ? 0 : 1] : 0;
          for (let q = 0; q < 3; q++) {   // a low tail of it behind each wheel (the long dust behind the car is bg25d's)
            const u = F.trainX * 0.006 + q / 3 + j * 0.37, p = u % 1, r = Math.abs(Math.sin((Math.floor(u) + q * 3 + j * 7) * 12.9898)); if (amt < 0.35) continue;
            for (let n = 0; n < 2; n++) {   // two small grains, never the same path twice
              const size = n || p > 0.5 ? 1 : 2, [X, Y] = g.world(Math.round(sx + 10 + 64 * p + (n ? 9 * r - 6 : 8 * r)), Math.round(517 - (4 + 10 * r) * p + dip - size / 2 - (n ? 2 * r : 0)), z);
              draw(P, built.puff, { view: bgView, off: [X, Y, z], scl: [size * k, size * k, 1], tint: zoneLook(F.zid).tunnel ? [0.52 - 0.15 * p, 0.53 - 0.15 * p, 0.6 - 0.16 * p] : [0.72 - 0.2 * p, 0.56 - 0.17 * p, 0.45 - 0.14 * p] });
            }
          }
        }
      };
      const wheels = (car, dx, dips) => {
        const kR = built.kR, ax = built.wheelAxle, W = (F.speed || 0) > SPIN_V ? built.wheelFast : built.wheel;
        const fz = built.farZ, fy = built.farY, fk = built.farK, fq = built.farQ;
        if (built.gear[car.i]) draw(P, built.gear[car.i], { view: trView(0), off: [dx / g.s(g.zRail + 30), 0, 0] });
        for (let j = 0; j < car.wheelX.length; j++) {
          const sx = T.x + car.wheelX[j] - PITCH * car.i + dx, dip = dips ? dips[j < 2 ? 0 : 1] : 0;
          const rot = [-F.trainX / T.hubR, ax[0], ax[1]];
          if (!sh) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, ww, Math.round((720 - built.farCut) * wh / 720)); }
          plateDraw(W, { view: trView(dip), off: [640 + (sx + FAR_DX - 640) * fk - 640 * fq, fy, fz], scl: [fq, fq, 1], rot, tint: FAR_TINT });
          if (!sh) gl.disable(gl.SCISSOR_TEST);
          plateDraw(W, { view: trView(dip), off: [(sx - 640) * kR, 0, -1], rot, tint: ONE });
        }
      };
      const bogies = (car, dx, dips, sway) => {
        const zb = g.zNear + 3, frame = built.t3 && car === F.tail ? built.bogieCut : built.bogie;
        for (let j = 0; j < 2; j++) {
          const sx = T.x + car.bogieX[j] - PITCH * car.i + dx, d = dips ? dips[j] : 0;
          plateDraw(frame, { view: trView(d + sway), off: [(sx - 640) / g.s(g.zRail), 0, g.zFarRail - 6 - zb], tint: [0.45, 0.45, 0.5] });
          plateDraw(frame, { view: trView(d + sway), off: [(sx - 640) / g.s(zb), 0, 0] });
        }
      };
      trainDim = ZL.trainK || null;
      built.fronts.forEach((p, n) => {
        const c = F.fronts[n];
        bogies(c, c.dx, null, c.sway);
        const at = { view: trView(c.bob), off: [c.dx * k, 0, 0] };
        if (p.car) {
          draw(P, p.front, Object.assign({ tex: p.holeTex }, at));
          draw(P, p.pane, Object.assign({ tex: p.tex, tint: [0.78, 0.76, 0.78] }, at));
          draw(P, p.solid, Object.assign({ tex: p.tex }, at));
          draw(P, p.dark, Object.assign({ tex: p.tex, tint: [0.58, 0.54, 0.56] }, at));
        } else plateDraw(p, at);
        wheels(c, c.dx, null);
        draw(P, built.under[c.i], { view: trView(c.bob), off: [c.dx / g.s(178), 0, 0] });
      });
      if (built.coupler) for (const c of F.couplers) {
        const zc = g.zRail + 50, W0 = g.world(c.x, c.y + (built.nearTop - CAM.deckScreen), zc);
        plateDraw(built.coupler, { view: trView(0), off: [W0[0] - 640, W0[1] - g.world(640, 0, zc)[1], 0] });
      }
      bogies(F.tail, 0, F.dips, F.sway);
      plateDraw(built.upper, { view: trView(bob) });
      draw(P, built.deck, { view: trView(bob), tex: plankTex, tint: built.t3 ? [1.08, 1.10, 1.15] : null });   // the trial floor is lit a step up, so it reads as a floor
      plateDraw(built.body, { view: trView(bob) });
      draw(P, built.under[0], { view: trView(bob) });
      if (built.t3) {
        for (const p of built.t3.cargo) plateDraw(p, { view: trView(bob) });
        draw(P, built.t3.ends.front, { view: trView(bob), tex: built.t3.ends.tex });
        draw(P, built.t3.ends.side, { view: trView(bob), tex: built.t3.ends.sideTex });      }
      if (F.dmg) {   // broken planks and chains: the same split as the car picture (rows above the deck stand at the far edge, the rest on the near face)
        const dy = T.tail.meta.deck_y, part = (r0, r1, top, z) => {
          const q = [[T.x, top + r0], [T.x + F.dmg.width, top + r0], [T.x + F.dmg.width, top + r1], [T.x, top + r1]].map(([x, y]) => g.world(x, y, z));
          draw(P, dynQuad(q, [[0, r0 / F.dmg.height], [1, r0 / F.dmg.height], [1, r1 / F.dmg.height], [0, r1 / F.dmg.height]]), { view: trView(bob), tex: imgTex(F.dmg) });
        };
        const t3 = built.t3, zfar = t3 ? g.zNear + F.train3d.depth : g.zFar;
        part(0, dy, (t3 ? t3.farY : Math.round(g.hz + (g.deckY - g.hz) * g.s(g.zFar - 6))) - dy, zfar - 6.6);
        part(dy, F.dmg.height, t3 ? t3.y - 91 : built.nearTop - dy, g.zNear - 0.6);
      }
      wheels(F.tail, 0, F.dips);
      trainDim = null;
      if (!sh) dust(F.tail, F.dips);
    }
    if (built.title) built.title.forEach((c, n) => {   // the title train: cars only, each riding its own small bump
      const H3 = F.title3d, off = [0, -Math.round(H3.bob[n] * H3.s * H3.pk) / H3.pk / g.s(g.zNear), 0];
      const d = (m, tex, tint) => draw(P, m, { view: bgView, off, tex, tint, mode: 7 });   // unlit too, or the tail car changes colour by region next to the others
      const both = (p) => { d(p.front, p.tex); d(p.side); };
      if (c.car) {   // unlit (mode 6): the whole train keeps the 2D pictures' colours in every region
        const own = (m, tex, tint) => draw(P, m, { view: bgView, off, tex, tint, mode: 6 });
        own(c.car.front, c.car.holeTex);
        own(c.car.pane, c.car.tex);
        own(c.car.solid, c.car.tex);
        own(c.car.dark, c.car.tex, [0.66, 0.62, 0.64]);
        return;
      }
      both(c.t3.upper);
      d(c.t3.deck, plankTex, [1.00, 1.02, 1.07]);
      both(c.t3.body);
      for (const p of c.t3.cargo) both(p);
      d(c.t3.ends.front, c.t3.ends.tex);
      d(c.t3.ends.side, c.t3.ends.sideTex);    });
  };
  const sent = new Map();   // boards may share one canvas: it goes up once
  const boards = F.layers.filter((l) => l.canvas.key !== 'empty').map((l) => {
    const corners = [[0, 0], [1280, 0], [1280, 720], [0, 720]].map(([x, y]) => g.world((x - tx) / a, (y - ty) / a, l.z));
    if (!sent.has(l.canvas)) sent.set(l.canvas, upload(l.canvas));
    return { l, corners, tex: sent.get(l.canvas), uv: l.uv };
  });
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const ZL0 = zoneLook(F.lookZid || F.zid);
  const ZL = F.night ? Object.assign({}, ZL0, NIGHT_STOP) : ZL0;
  const LM = lightMatrix(ZL.sunDir, [-250, 1550], [300, 605], [-260, g.zFar + 520]);   // sharp, around the train
  const LM2 = lightMatrix(ZL.sunDir, [-1900, 3200], [330, 605], [g.zFar + 100, 2700]);   // the far rows
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  gl.useProgram(sprog); gl.uniform1i(SU.u_tex, 0);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
  for (const [fb, m] of [[shadowFb, LM], [shadowFb2, LM2]]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, cost.smap, cost.smap); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(SU.u_light, false, m);
    solid(SU);
    for (const bd of boards) if (bd.l.shadow) draw(SU, dynQuad(bd.corners, bd.uv || UV), { tex: bd.tex });
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  const RT = targets(ww, wh), on = F.fx || {};
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.viewport(0, 0, ww, wh);
  const tinted = (c, k) => c.map((v, i) => v * (ZL.skyTop[i] + (ZL.skyLow[i] - ZL.skyTop[i]) * k));
  const haze = tinted(ZL.haze || F.haze, 1), haze2 = tinted(ZL.haze2 || F.haze2 || F.haze, 1);
  gl.clearColor(haze2[0], haze2[1], haze2[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadowTex2);
  gl.uniform1i(U.u_shadow, 1); gl.uniform1i(U.u_shadow2, 2); gl.uniform1i(U.u_tex, 0);
  gl.uniformMatrix4fv(U.u_light2, false, LM2); gl.uniform3fv(U.u_haze2, haze2);
  const zn = -520, zf = 70000, wn = (g.d + zn) / g.d, wf = (g.d + zf) / g.d, B = -2 / (1 / wn - 1 / wf);
  gl.uniform2f(U.u_zmap, -1 - B / wn, B);
  gl.uniform1f(U.u_d, g.d); gl.uniform1f(U.u_hz, g.hz); gl.uniformMatrix4fv(U.u_light, false, LM);
  gl.uniform3fv(U.u_haze, haze); gl.uniform3fv(U.u_sunDir, ZL.sunDir); gl.uniform3fv(U.u_amb, ZL.amb); gl.uniform3fv(U.u_sun, ZL.sun);
  gl.uniform3fv(U.u_cool, ZL.cool); gl.uniform3fv(U.u_deep, ZL.deep); gl.uniform1f(U.u_dusk, ZL.dusk); gl.uniform1f(U.u_side, ZL.side); gl.uniform1f(U.u_flip, ZL.rimRight ? -1 : 1); gl.uniform1f(U.u_deepK, ZL.deepK); gl.uniform1f(U.u_far, ZL.far === undefined ? 1 : ZL.far);
  gl.uniform3fv(U.u_skyTop, ZL.skyTop); gl.uniform3fv(U.u_skyLow, ZL.skyLow);
  const mx = (a, b) => a + (b - a) * ZL.dusk;
  gl.uniform3fv(U.u_fogR, ZL.fogR || [mx(900, 300), mx(4200, 3800), mx(0.7, 0.85)]); gl.uniform1f(U.u_sand, ZL.sand ? 1 : 0); gl.uniform1f(U.u_calm, ZL.meadow ? 1 : 0); gl.uniform1f(U.u_bare, ZL.tunnel || ZL.slab ? 1 : 0);
  const cell = F.layers.length && F.layers[0].uv;   // boards on one shared canvas: the rim offsets are a slot's size, not the whole texture's
  gl.uniform2f(U.u_texel, 1.4 / 1280 * (cell ? cell[1][0] - cell[0][0] : 1), 1.4 / 720 * (cell ? cell[2][1] - cell[0][1] : 1)); gl.uniform1f(U.u_shadowK, F.shadowK); gl.uniform1f(U.u_fogK, F.fogK * (ZL.fog || 1));
  const lp = new Float32Array(32), lc = new Float32Array(24), bp = new Float32Array(40), bc = new Float32Array(30);
  const own = F.lights || [], lamps = dk ? stationLamps(dk, dockX, F.dock.lamp) : sg ? signalLamps(sg, sigX, F.station.t) : tn ? tun().lights(g, tn, run, now) : jn ? tun().lights(g, jn, jrun, now).filter((L) => !L.sweep && a * g.scr(L.x, L.y, L.z)[0] + tx > F.join.edge + 40) : vt ? vaultLights(g, vt, vtX, F.vault.t) : [];
  const lights = own.slice(0, 1).concat(F.red || [], lamps, own.slice(1)).slice(0, 8).map((L) => {
    if (!lamps.includes(L)) return L;
    const p = g.scr(L.x, L.y, L.z);   // lamps are placed in the world, the game's lights on the screen
    return { x: p[0] - F.ox, y: p[1], z: L.z, reach: L.reach, c: L.c, power: L.power, glow: L.sweep || L.noGlow ? 0 : 46 * g.s(L.z) + 30 };
  });
  if (on.lights !== false) lights.forEach((L, i) => {
    const w0 = g.world(L.x + F.ox, L.y, L.z);
    lp.set([w0[0], w0[1], w0[2], L.reach], i * 4); lc.set([L.c[0] * L.power, L.c[1] * L.power, L.c[2] * L.power], i * 3);
  });
  let nb = 0;
  const glow = (x, y, r, c, k) => { if (nb < 10) { bp.set([a * x + tx, a * y + ty, r * a, 0], nb * 4); bc.set([c[0] * k, c[1] * k, c[2] * k], nb * 3); nb++; } };
  if (on.bloom !== false) {
    if (F.orb && ZL.orbK) glow(F.orb.x, F.orb.y, F.orb.r * (ZL.orbR || 1), ZL.orb, ZL.orbK);
    for (const L of lights) if (L.glow) glow(L.x + F.ox, L.y, L.glow, L.c, Math.min(0.34, 0.2 * L.power));
  }
  gl.uniform4fv(U['u_lp[0]'], lp); gl.uniform3fv(U['u_lc[0]'], lc); gl.uniform1i(U.u_nl, on.lights === false ? 0 : lights.length);
  gl.uniform1f(U.u_contrast, on.sun === false ? 0 : 1);
  gl.activeTexture(gl.TEXTURE0);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  const skyTall = F.skyTall || 0, skyV = (y) => (y + skyTall) / (720 + skyTall);   // v0.8.6: a sky canvas may reach above the screen (the first screen's camera comes down from it)
  draw(U, dynQuad([[-20, -20 - skyTall, 0], [1300, -20 - skyTall, 0], [1300, 740, 0], [-20, 740, 0]], [[-20 / 1280, skyV(-20 - skyTall)], [1300 / 1280, skyV(-20 - skyTall)], [1300 / 1280, skyV(740)], [-20 / 1280, skyV(740)]]), { view: bgView, mode: 3, screen: true, tex: upload(F.sky) });
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  solid(U);
  gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  draw(U, contacts(props), { view: bgView, mode: 4, tex: contactTex });
  if (built.hub && F.hubCars) {   // under the train: the shade on the ground, a room's light falling out at a stop, the darker wall behind in the vault
    const h = built.hub, C = F.hubCars, s0 = g.s(h.z0), at = (p, cx) => draw(U, p.m, { view: bgView, tex: p.tex, mode: 4, off: [(cx - 640) / s0, 0, 0] });
    if (h.backShade) draw(U, h.backShade.m, { view: bgView, tex: h.backShade.tex, mode: 4 });
    for (const list of [h.shade, h.spill]) for (const p of list) {
      const c = C.list.find((o) => o.id === p.id);
      if (c && c.cx > -420 && c.cx < 1700 && (list === h.shade || c.lit)) at(p, c.cx);
    }
  }
  const carView = () => { const v = [a, tx + a * F.ox, ty + a * F.bob]; v.shift = F.ox / g.s(g.zNear); return v; };
  if (built.t3) for (const [x, footY, hw] of F.train3d.feet || []) {   // a small contact shade on the planks under each pair of feet
    const z = g.d * (built.t3.wy - g.hz) / (footY - g.hz) - g.d, w = 1.6 * hw / g.s(z), X = g.world(x, footY, z)[0], y = built.t3.wy - 0.8;
    const q = dynQuad([[X - w, y, z + 24], [X + w, y, z + 24], [X + w, y, z - 52], [X - w, y, z - 52]], [[0, 0], [1, 0], [1, 1], [0, 1]]);   // more of it in front of the sole, where it can be seen
    for (let k = 0; k < 3; k++) draw(U, q, { view: carView(), mode: 4, tex: contactTex });   // three times: it says how deep on the floor the sole stands
  }
  for (const bd of boards) if (bd.l.behind) { gl.depthMask(!!bd.l.solid); draw(U, dynQuad(bd.corners, bd.uv || UV), { view: bgView, mode: 1, tex: bd.tex, tint: bd.l.tint }); }
  gl.depthMask(false);
  gl.useProgram(pprog);
  gl.uniform2f(PU.u_zmap, -1 - B / wn, B); gl.uniform1f(PU.u_d, g.d); gl.uniform1f(PU.u_k, F.w / 1280); gl.uniform1f(PU.u_time, F.trainX);
  gl.uniform1f(PU.u_dof, on.dof === false ? 0 : 1); gl.uniform1f(PU.u_dust, on.dust === false ? 0 : 1); gl.uniform3fv(PU.u_dofR, ZL.dof || [900, 1700, 1]);
  gl.uniform1i(PU.u_nb, nb); gl.uniform4fv(PU['u_bp[0]'], bp); gl.uniform3fv(PU['u_bc[0]'], bc);
  finish(RT, false);
  gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  const peak = Math.max(0.01, ...ZL.sun), rim = built.t3 ? ZL.sun.map((v) => v / peak * (0.10 + 0.32 * ZL.dusk)) : null;
  gl.useProgram(bprog); gl.uniform1i(BU.u_tex, 0); gl.uniform3fv(BU.u_view, bgView); gl.uniform1f(BU.u_d, g.d); gl.uniform1f(BU.u_hz, g.hz); gl.uniform1f(BU.u_dusk, ZL.dusk);
  gl.uniform2f(BU.u_texel, 1.4 / 1280 * (cell ? cell[1][0] - cell[0][0] : 1), 1.4 / 720 * (cell ? cell[2][1] - cell[0][1] : 1));
  gl.uniform4f(BU.u_rim, 0, 0, 0, 0); gl.uniform1f(BU.u_rimY, 9);
  for (const bd of boards) if (!bd.l.fx && !bd.l.behind) {
    if (rim) gl.uniform4f(BU.u_rim, rim[0], rim[1], rim[2], bd.l.rim ? 1 : 0);
    gl.uniform1f(BU.u_rimY, bd.l.rimY ? bd.l.rimY / 720 : 9);   // below this screen line no rim: the running gear hangs in the cars' shade
    drawBoard(bd, !bd.l.own);   // own: its own light (a person's muzzle flash), in board order
  }
  gl.useProgram(prog);
  const soft = on.dof !== false && cost.front;
  if (soft) { gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.viewport(0, 0, ww, wh); gl.clearColor(0, 0, 0, 0); }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  gl.clear(soft ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.DEPTH_BUFFER_BIT);
  for (const it of props) if (it.z < 0 && !(jn && a * g.scr(it.x, CAM.groundY, it.z)[0] + tx > F.join.edge - 60)) draw(U, modelMesh(it.model, ZL.rimRight), { view: bgView, off: [it.x, CAM.groundY, it.z], scl: [it.mir ? -it.k : it.k, it.k, it.k], tint: ZL.sand ? [1.05, 0.88, 0.7] : [0.55, 0.5, 0.55] });
  if (soft) finish(RT, true);
  gl.useProgram(bprog);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND);
  for (const bd of boards) if (bd.l.fx) {   // glow (the lamp light) only adds: laid over, a faint light is lost on a bright sky
    gl.blendFunc(gl.ONE, bd.l.glow ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    drawBoard(bd, false);
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
  stats.ms = performance.now() - t0;
  return cvs;
}

export function info() { return Object.assign({ lanes: propLanes ? propLanes.length : 0 }, stats); }
