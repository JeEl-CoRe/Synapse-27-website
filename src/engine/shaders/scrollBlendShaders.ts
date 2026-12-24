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

// Soft darkened ambient ocean/storm bleed for portrait screens above & below the 16:9 frame
vec3 sampleAmbientBleed(vec2 uv) {
  vec3 sum = vec3(0.0);
  const vec2 taps[5] = vec2[5](
    vec2( 0.0,   0.0),
    vec2( 0.04,  0.03),
    vec2(-0.04,  0.03),
    vec2( 0.04, -0.03),
    vec2(-0.04, -0.03)
  );
  for (int i = 0; i < 5; i++) {
    sum += sampleBlended(uv + taps[i]);
  }
  vec3 avg = sum * 0.2;
  // Deepen into dark stormy ocean atmosphere so the sharp 16:9 frame pops cleanly
  return mix(vec3(0.02, 0.045, 0.062), avg * 0.42, 0.65);
}

void main() {
  vec3 col;

  if (uViewportAspect < 1.0) {
    // Portrait mobile: keep full 16:9 width visible (object-fit: contain) so Synapse'27
    // is never clipped horizontally, softly melting top & bottom edges into ambient ocean bleed.
    float visibleHeightFrac = clamp(uViewportAspect / max(uImageAspect, 0.01), 0.2, 1.0);
    float yStart = 0.5 - visibleHeightFrac * 0.5;
    float localY = (vScreenUv.y - yStart) / max(visibleHeightFrac, 0.01);

    // Ambient backdrop using gentle stretched cover UV
    vec2 coverUv = vec2((vScreenUv.x - 0.5) * (uViewportAspect / uImageAspect) + 0.5, vScreenUv.y);
    vec3 ambientCol = sampleAmbientBleed(coverUv);

    if (localY >= 0.0 && localY <= 1.0) {
      vec3 crispFrame = sampleBlended(vec2(vScreenUv.x, localY));
      float feather = smoothstep(0.0, 0.075, localY) * (1.0 - smoothstep(0.925, 1.0, localY));
      col = mix(ambientCol, crispFrame, feather);
    } else {
      col = ambientCol;
    }
  } else {
    // Landscape / desktop: full edge-to-edge object-fit: cover framing
    vec2 uv = vScreenUv;
    if (uViewportAspect > uImageAspect) {
      float scale = uImageAspect / uViewportAspect;
      uv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = uViewportAspect / uImageAspect;
      uv.x = (uv.x - 0.5) * scale + 0.5;
    }
    col = sampleBlended(uv);
  }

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
