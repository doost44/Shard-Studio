// Hand-made damage: saw-tooth outlines along the picture's own edges, torn
// paper gaps, and grain / photo grime so nothing reads as clean vector.
import { P } from '../params';
import type { EffectDef } from '../nodes';

export const saw: EffectDef = {
  id: 'saw',
  name: 'Saw outline',
  category: 'line',
  description: 'Jagged white zig-zag strokes with a dark shadow, cut along one luminance edge of the picture (ref 02 "lightning").',
  live: true,
  params: [
    P.float('level', 0.5, 0.02, 0.98, { description: 'Which brightness edge the saw follows.' }),
    P.px('tooth', 16, 3, 80, { description: 'Tooth length along the edge.' }),
    P.px('depth', 10, 1, 60, { description: 'How far teeth swing either side.' }),
    P.px('width', 3, 1, 14),
    P.color('color', '#F0F0EC'),
    P.color('shadow', '#06070C'),
    P.px('shadowOffset', 3, 0, 14),
    P.px('smoothing', 10, 1, 60, { description: 'Blur before finding the edge: bigger = longer, calmer strokes.' }),
    P.float('irregular', 0.6, 0, 1, { description: 'Uneven teeth, like a hand-cut edge.' }),
    P.float('broken', 0.35, 0, 1, { description: 'Gaps in the stroke.' }),
  ],
  glsl: /* glsl */ `
float L(vec2 p) {
  float r = u_smoothing * u_unit, l = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) l += lum(src(p + vec2(x, y) * r).rgb);
  return l / 9.0;
}
// distance (px) from the saw stroke at p, or a big number
float sawDist(vec2 p) {
  float e = 2.0 * u_unit;
  float l = L(p);
  vec2 g = vec2(L(p + vec2(e, 0)) - L(p - vec2(e, 0)), L(p + vec2(0, e)) - L(p - vec2(0, e))) / (2.0 * e);
  float gm = length(g);
  if (gm < 1e-4) return 1e4;
  float d = (l - u_level) / gm;                 // signed px from the iso-line
  vec2 t = vec2(-g.y, g.x) / gm;
  float tooth = u_tooth * u_unit;
  float s = dot(p, t) / tooth;
  int k = int(floor(s));
  float f = fract(s);
  // uneven teeth: each tooth gets its own peak position and height
  float peak = mix(0.5, 0.2 + 0.6 * hash1(k, u_seed), u_irregular);
  float tri = f < peak ? f / peak : (1.0 - f) / (1.0 - peak);
  float h = u_depth * u_unit * mix(1.0, 0.4 + 1.2 * hash1(k, u_seed ^ 9u), u_irregular);
  float target = (tri - 0.5) * 2.0 * h;
  // gaps along the stroke
  if (hash1(k / 3, u_seed ^ 77u) < u_broken) return 1e4;
  return abs(d - target);
}
vec4 effect(vec2 p) {
  vec4 c = src(p);
  float w = u_width * u_unit * 0.5;
  if (u_shadowOffset > 0.0 && sawDist(p - vec2(u_shadowOffset * u_unit)) < w + u_unit) c = vec4(u_shadow.rgb, 1.0);
  if (sawDist(p) < w) c = vec4(u_color.rgb, 1.0);
  return c;
}`,
};

export const tear: EffectDef = {
  id: 'tear',
  name: 'Torn gaps',
  category: 'collage',
  description: 'Tears holes through the picture to paper, with a white fibre rim and a soft shadow, like torn magazine stock.',
  live: true,
  params: [
    P.float('coverage', 0.25, 0, 1),
    P.px('scale', 260, 20, 1500),
    P.float('stretch', 1.5, 0.2, 6, { description: 'Long, horizontal tears above 1; tall ones below.' }),
    P.px('rim', 6, 0, 30, { description: 'White paper fibre along the tear.' }),
    P.px('rough', 5, 0, 30, { description: 'Fine raggedness of the edge.' }),
    P.color('paper', '#F0F0EC'),
    P.px('shadow', 5, 0, 30),
    P.bool('transparent', false, { description: 'Cut holes to transparent instead of paper.' }),
  ],
  glsl: /* glsl */ `
float field(vec2 p) {
  vec2 q = p / (u_scale * u_unit); q.x /= u_stretch;
  float n = fbm(q + vec2(fbm(q * 1.7, 3, u_seed ^ 3u), 0.0) * 0.6, 4, u_seed) * 0.5 + 0.5;
  // fine fibres: high-frequency value noise, scaled to px
  n += (vnoise(p / max(1.0, u_rough * u_unit * 0.7), u_seed ^ 5u) - 0.5) * u_rough * 0.006;
  return n;
}
vec4 effect(vec2 p) {
  vec4 c = src(p);
  float th = mix(0.95, 0.45, u_coverage);
  float n = field(p);
  // approx px distance to the tear edge from the field's slope
  float e = u_unit * 2.0;
  float gm = length(vec2(field(p + vec2(e, 0)) - n, field(p + vec2(0, e)) - n)) / e + 1e-5;
  float d = (n - th) / gm;                      // >0 inside the hole
  if (d > 0.0) {
    if (u_transparent) return vec4(0);
    vec3 paper = u_paper.rgb * (0.97 + 0.03 * vnoise(p / (3.0 * u_unit), u_seed ^ 8u));
    float sh = u_shadow > 0.0 ? smoothstep(u_shadow * u_unit, 0.0, d) * 0.35 : 0.0;
    return vec4(paper * (1.0 - sh), 1.0);
  }
  float rim = u_rim * u_unit * (0.5 + vnoise(p / (9.0 * u_unit), u_seed ^ 11u));
  if (-d < rim) return vec4(mix(u_paper.rgb, vec3(1.0), 0.4) * (0.92 + 0.08 * hashf(ivec2(p), u_seed)), 1.0);
  return c;
}`,
};

export const grain: EffectDef = {
  id: 'grain',
  name: 'Grain and grime',
  category: 'texture',
  description: 'Sensor grain, a little lens softness, lifted blacks and muted colour, so clean renders stop looking like vector art.',
  live: true,
  params: [
    P.float('amount', 0.35, 0, 1),
    P.px('size', 1.4, 0.5, 6),
    P.float('chroma', 0.3, 0, 1, { description: 'Coloured noise share.' }),
    P.px('soften', 0.8, 0, 6, { description: 'Lens softness.' }),
    P.float('lift', 0.04, 0, 0.3, { description: 'Lift the blacks.' }),
    P.float('mute', 0.12, 0, 1, { description: 'Pull saturation down.' }),
    P.float('uneven', 0.25, 0, 1, { description: 'Uneven exposure across the frame.' }),
    P.bool('animate', false),
  ],
  animated: (v) => !!v.animate,
  glsl: /* glsl */ `
vec4 effect(vec2 p) {
  float r = u_soften * u_unit;
  vec4 c = src(p);
  if (r > 0.0) c = (c * 4.0 + src(p + vec2(r, 0)) + src(p - vec2(r, 0)) + src(p + vec2(0, r)) + src(p - vec2(0, r))) / 8.0;
  float l = lum(c.rgb);
  c.rgb = mix(c.rgb, vec3(l), u_mute);
  c.rgb = u_lift + c.rgb * (1.0 - u_lift);
  c.rgb *= 1.0 + (fbm(p / (500.0 * u_unit), 2, u_seed ^ 4u)) * u_uneven * 0.35;
  uint s = u_seed + (u_animate ? uint(u_time * 24.0) * 131u : 0u);
  ivec2 cell = ivec2(floor(p / max(0.5, u_size * u_unit)));
  float n = hashf(cell, s) - 0.5;
  vec3 cn = vec3(hashf(cell, s ^ 1u), hashf(cell, s ^ 2u), hashf(cell, s ^ 3u)) - 0.5;
  // grain is strongest in the mid-tones, like film
  float w = u_amount * 0.32 * (0.35 + 4.0 * l * (1.0 - l));
  c.rgb += mix(vec3(n), cn, u_chroma) * w;
  return vec4(clamp(c.rgb, 0.0, 1.0), c.a);
}`,
};
