export const UP_IS_DOWN_VERTEX_SHADER = `#version 300 es
precision highp float;

const vec2 POSITIONS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);

out vec2 vUv;

void main() {
  vec2 pos = POSITIONS[gl_VertexID];
  gl_Position = vec4(pos, 0.0, 1.0);
  vUv = vec2(pos.x * 0.5 + 0.5, 0.5 - pos.y * 0.5);
}
`;

export const UP_IS_DOWN_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform float uAspect;
uniform float uAngle;      // 0.0 (upside down) -> PI (right-side up: "Up Is Down")
uniform float uTime;
uniform float uWaterlineY; // Normalized Y of waterline in the 1:1 master texture
uniform float uHoverWaves; // 0.0 -> 1.0 when hovering "Join the Crew" button
uniform float uImageReady; // 0.0 -> 1.0 smooth fade-in once texture loads

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.04;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);

  // Inverse of clockwise rotation by uAngle:
  //   0 deg   -> Sky on top, ship hanging upside-down below waterline
  //   90 deg  -> Sky on right, ship vertical on left
  //   180 deg -> Sky on bottom, ship right-side up in deep teal ocean
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 rotP = vec2(p.x * c + p.y * s, -p.x * s + p.y * c);

  // Angle-invariant constant scale guarantees zero zoom shift and zero clipped corners
  float maxRadius = length(vec2(uAspect * 0.5, 0.5));
  float uvScale = 0.492 / max(maxRadius, 0.5);
  vec2 texUv = vec2(0.5, 0.5) + rotP * uvScale;

  // Dynamic rippling waterline boundary in texture space
  float waveBase =
    sin(texUv.x * 22.0 + uTime * 1.8) * 0.0022 +
    sin(texUv.x * 46.0 - uTime * 2.7) * 0.0011 +
    cos(texUv.x * 11.0 + uTime * 0.9) * 0.0024;

  // Surge waves dynamically when hovering "Join the Crew"
  float hoverSurge = uHoverWaves * (
    sin(texUv.x * 26.0 - uTime * 5.2) * 0.0085 +
    sin(texUv.x * 54.0 + uTime * 6.8) * 0.0042 +
    cos(texUv.x * 14.0 - uTime * 3.1) * 0.0065
  );

  float localWaterline = uWaterlineY + waveBase + hoverSurge;
  float depthBelow = texUv.y - localWaterline;
  float waterMask = smoothstep(-0.012, 0.022, depthBelow);

  // Subtle organic underwater current refraction
  vec2 sampleUv = texUv;
  float rippleStrength = (0.0022 + uHoverWaves * 0.0075) * waterMask;
  float rippleX = sin(texUv.y * 34.0 + uTime * (1.7 + uHoverWaves * 2.4) + texUv.x * 8.0) * rippleStrength;
  float rippleY = cos(texUv.x * 28.0 - uTime * (1.3 + uHoverWaves * 2.2) + texUv.y * 6.0) * rippleStrength * 0.7;

  float crestBand = exp(-abs(depthBelow) * 28.0);
  sampleUv.x += rippleX + sin(texUv.x * 38.0 - uTime * 4.5) * crestBand * (0.0018 + uHoverWaves * 0.009);
  sampleUv.y += rippleY + cos(texUv.x * 24.0 + uTime * 3.8) * crestBand * (0.0015 + uHoverWaves * 0.007);

  vec3 col = texture(uTex, clamp(sampleUv, vec2(0.002), vec2(0.998))).rgb;

  // Volumetric turquoise caustic shafts piercing into the underwater ocean
  float rayPattern = fbm(vec2(texUv.x * 7.5 + uTime * 0.08, texUv.y * 2.4 - uTime * 0.14));
  float rayPattern2 = fbm(vec2(texUv.x * 13.0 - uTime * 0.12, texUv.y * 4.2 + uTime * 0.09));
  float caustics = smoothstep(0.42, 0.85, rayPattern * 0.65 + rayPattern2 * 0.45);
  float depthFade = exp(-max(0.0, depthBelow) * 3.2) * waterMask;
  col += vec3(0.08, 0.28, 0.30) * caustics * depthFade * (0.28 + uHoverWaves * 0.48);

  // Luminous shimmering waterline ribbon
  float surfaceGlow = exp(-abs(depthBelow) * 46.0);
  float surfaceShimmer = 0.65 + 0.35 * sin(texUv.x * 42.0 - uTime * 4.6 + rayPattern * 4.0);
  col += vec3(0.24, 0.58, 0.56) * surfaceGlow * surfaceShimmer * (0.22 + uHoverWaves * 0.55);

  // Surging ocean wave crests sweeping horizontally across the scene on hover
  if (uHoverWaves > 0.005) {
    float waveBand1 = exp(-pow((vUv.y - 0.72 + sin(vUv.x * 7.5 - uTime * 3.6) * 0.045) * 15.0, 2.0));
    float waveBand2 = exp(-pow((vUv.y - 0.80 + sin(vUv.x * 11.0 + uTime * 4.4) * 0.035) * 18.0, 2.0));
    float waveBand3 = exp(-pow((vUv.y - 0.64 + cos(vUv.x * 5.8 - uTime * 2.9) * 0.05) * 13.0, 2.0));
    float foamNoise = fbm(vec2(vUv.x * 16.0 - uTime * 1.4, vUv.y * 12.0));

    vec3 tealCrest = vec3(0.18, 0.62, 0.64) * (waveBand1 * 0.55 + waveBand3 * 0.42);
    vec3 goldFoam  = vec3(0.92, 0.72, 0.34) * waveBand2 * (0.35 + 0.45 * foamNoise);
    col += (tealCrest + goldFoam) * uHoverWaves * 0.55;
  }

  // Drifting underwater bubbles & marine dust
  vec2 bubbleGrid = vec2(texUv.x * 26.0, texUv.y * 26.0 + uTime * 0.55);
  vec2 bCell = floor(bubbleGrid);
  vec2 bLocal = fract(bubbleGrid) - 0.5;
  float bSeed = hash21(bCell);
  if (bSeed > 0.86) {
    vec2 bOffset = vec2(sin(uTime * 1.6 + bSeed * 40.0) * 0.22, (hash21(bCell + 9.2) - 0.5) * 0.35);
    float bDist = length(bLocal - bOffset);
    float bRadius = 0.04 + (bSeed - 0.86) * 0.45;
    float bubble = smoothstep(bRadius, bRadius * 0.25, bDist);
    col += vec3(0.35, 0.72, 0.75) * bubble * waterMask * (0.28 + uHoverWaves * 0.35);
  }

  vec2 centered = vUv - 0.5;
  float vig = smoothstep(0.42, 1.08, length(centered * vec2(1.12, 1.0))) * 0.42;
  col *= (1.0 - vig);

  vec3 abyssBase = vec3(0.02, 0.06, 0.08);
  col = mix(abyssBase, col, uImageReady);

  fragColor = vec4(col, 1.0);
}
`;
