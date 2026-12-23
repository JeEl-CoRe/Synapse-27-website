export const SCROLL_BLEND_VERTEX_SHADER = `#version 300 es
precision highp float;

const vec2 POSITIONS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);

out vec2 vScreenUv;

void main() {
  vec2 pos = POSITIONS[gl_VertexID];
  gl_Position = vec4(pos, 0.0, 1.0);
  vScreenUv = vec2(pos.x * 0.5 + 0.5, 0.5 - pos.y * 0.5);
}
`;

export const SCROLL_BLEND_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vScreenUv;
out vec4 fragColor;

uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform sampler2D uTexTrail;
uniform float uBlend;
uniform float uTrailWeight;
uniform float uViewportAspect;
uniform float uImageAspect;
uniform float uFinaleDim;

// Smooth 3-frame temporal crossfade (sub-frame Hermite interpolation + velocity motion trail)
vec3 sampleBlended(vec2 uv) {
  vec2 clampedUv = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 col = texture(uTexA, clampedUv).rgb;

  if (uBlend > 0.0001) {
    vec3 b = texture(uTexB, clampedUv).rgb;
    float smoothT = uBlend * uBlend * (3.0 - 2.0 * uBlend);
    float t = mix(uBlend, smoothT, 0.35);
    col = mix(col, b, t);
  }

  if (uTrailWeight > 0.001) {
    vec3 trail = texture(uTexTrail, clampedUv).rgb;
    col = mix(col, trail, uTrailWeight);
  }

  return col;
}

void main() {
  // Exact CSS object-fit: cover mapping so handoff from intro video is pixel-locked
  vec2 uv = vScreenUv;
  if (uViewportAspect > uImageAspect) {
    float scale = uImageAspect / uViewportAspect;
    uv.y = (uv.y - 0.5) * scale + 0.5;
  } else {
    float scale = uViewportAspect / uImageAspect;
    uv.x = (uv.x - 0.5) * scale + 0.5;
  }

  vec3 col = sampleBlended(uv);

  vec2 centered = vScreenUv - 0.5;
  float dist = length(centered * vec2(1.15, 1.0));
  float baseVignette = smoothstep(0.45, 1.05, dist) * 0.26;
  col *= (1.0 - baseVignette);

  if (uFinaleDim > 0.001) {
    vec3 abyssTint = vec3(0.025, 0.038, 0.052);
    col = mix(col, abyssTint, uFinaleDim * 0.76);
  }

  fragColor = vec4(col, 1.0);
}
`;
