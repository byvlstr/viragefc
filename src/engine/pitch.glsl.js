/** Shared by the pitch and its blades of grass: noise, distance to the white lines, mowing. */
export const PITCH_GLSL = /* glsl */ `
float pitchHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pitchNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(pitchHash(i), pitchHash(i + vec2(1, 0)), f.x),
    mix(pitchHash(i + vec2(0, 1)), pitchHash(i + vec2(1, 1)), f.x),
    f.y
  );
}

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.));
}

float boxDistance(vec2 p, vec2 centre, vec2 halfSize) {
  vec2 d = abs(p - centre) - halfSize;
  return abs(length(max(d, 0.)) + min(max(d.x, d.y), 0.));
}

float lineDistance(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y);
  float d = boxDistance(p, vec2(0.), vec2(52.5, 34.));
  d = min(d, segmentDistance(p, vec2(0., -34.), vec2(0., 34.)));
  d = min(d, abs(length(p) - 9.15));
  d = min(d, length(p) - .1);
  d = min(d, boxDistance(q, vec2(44.25, 0.), vec2(8.25, 20.16)));
  d = min(d, boxDistance(q, vec2(49.75, 0.), vec2(2.75, 9.16)));
  d = min(d, length(q - vec2(41.5, 0.)) - .1);
  if (q.x < 36.) d = min(d, abs(length(q - vec2(41.5, 0.)) - 9.15));
  vec2 corner = abs(p) - vec2(52.5, 34.);
  if (corner.x < 0. && corner.y < 0.) d = min(d, abs(length(corner) - 1.));
  return d;
}

vec3 grassColor(vec2 p) {
  vec2 square = vec2(p.x + 52.5, p.y + 34.) / vec2(5.25, 5.6667);
  float a = mod(floor(square.x), 2.), b = mod(floor(square.y), 2.);
  vec3 color = mix(vec3(.050, .135, .022), vec3(.088, .205, .034), a * .62 + b * .38);
  float n = pitchNoise(p * .35) * .5 + pitchNoise(p * 1.7) * .3 + pitchNoise(p * 9.) * .2;
  color *= .72 + .56 * n;
  float dry = smoothstep(.62, .9, pitchNoise(p * .6 + 7.)) * .22;
  return mix(color, vec3(.13, .17, .045), dry);
}
`;
