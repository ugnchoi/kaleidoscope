precision highp float;

varying vec2 vUv;

uniform sampler2D uSource;
uniform vec2 uResolution;
uniform float uTime;

uniform float uSectors;
uniform float uRotation;
uniform float uZoom;
uniform vec2 uPan;

uniform float uRadius;
uniform float uVignetteStrength;
uniform float uLensDistortion;
uniform float uDiffusionBlur;
uniform float uExposure;
uniform float uGamma;
uniform float uBloomStrength;
uniform float uChromaticAberration;
uniform float uSparkleIntensity;
uniform float uSparkleThreshold;
uniform vec3 uEdgeColor;

const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

float foldAngle(float theta, float sector) {
  float k = floor(theta / sector);
  float a = theta - k * sector;
  if (mod(k, 2.0) > 0.5) {
    a = sector - a;
  }
  return a;
}

vec2 remapUv(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  float r = length(p);
  float theta = atan(p.y, p.x);
  theta = mod(theta + TAU, TAU);
  theta = mod(theta + uRotation, TAU);

  float sector = TAU / max(uSectors, 1.0);
  float a = foldAngle(theta, sector);

  vec2 wedge = vec2(cos(a), sin(a)) * r;
  wedge *= uZoom;
  wedge += uPan;

  // Mild radial lens distortion in wedge space.
  float rr = dot(wedge, wedge);
  wedge *= (1.0 + uLensDistortion * rr);

  return wedge * 0.5 + 0.5;
}

vec3 sampleSourceWithDiffusion(vec2 uv, float blurAmount) {
  vec3 base = texture2D(uSource, uv).rgb;
  if (blurAmount <= 0.001) {
    return base;
  }

  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  vec2 b = px * blurAmount * 4.0;

  vec3 s1 = texture2D(uSource, uv + vec2( b.x, 0.0)).rgb;
  vec3 s2 = texture2D(uSource, uv + vec2(-b.x, 0.0)).rgb;
  vec3 s3 = texture2D(uSource, uv + vec2(0.0,  b.y)).rgb;
  vec3 s4 = texture2D(uSource, uv + vec2(0.0, -b.y)).rgb;
  vec3 s5 = texture2D(uSource, uv + vec2( b.x,  b.y)).rgb;
  vec3 s6 = texture2D(uSource, uv + vec2(-b.x,  b.y)).rgb;
  vec3 s7 = texture2D(uSource, uv + vec2( b.x, -b.y)).rgb;
  vec3 s8 = texture2D(uSource, uv + vec2(-b.x, -b.y)).rgb;

  vec3 blur = (s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8) / 8.0;
  return mix(base, blur, clamp(blurAmount, 0.0, 1.0));
}

vec3 sampleWithChromaticAberration(vec2 uv) {
  if (uChromaticAberration <= 0.00001) {
    return sampleSourceWithDiffusion(uv, uDiffusionBlur);
  }

  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  vec2 offset = normalize(uv - 0.5) * uChromaticAberration * max(px.x, px.y) * 1600.0;

  float r = sampleSourceWithDiffusion(uv + offset, uDiffusionBlur).r;
  float g = sampleSourceWithDiffusion(uv, uDiffusionBlur).g;
  float b = sampleSourceWithDiffusion(uv - offset, uDiffusionBlur).b;
  return vec3(r, g, b);
}

vec3 applyBloom(vec2 uv, vec3 baseColor) {
  if (uBloomStrength <= 0.0001) {
    return baseColor;
  }

  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  vec2 stepUv = px * 4.0;
  vec3 b0 = sampleWithChromaticAberration(uv + vec2(stepUv.x, 0.0));
  vec3 b1 = sampleWithChromaticAberration(uv - vec2(stepUv.x, 0.0));
  vec3 b2 = sampleWithChromaticAberration(uv + vec2(0.0, stepUv.y));
  vec3 b3 = sampleWithChromaticAberration(uv - vec2(0.0, stepUv.y));
  vec3 blur = (b0 + b1 + b2 + b3) * 0.25;
  vec3 thresholded = max(blur - vec3(0.65), vec3(0.0));
  return baseColor + thresholded * uBloomStrength * 1.35;
}

vec3 applySparkle(vec2 uv, vec3 baseColor) {
  if (uSparkleIntensity <= 0.0001) {
    return baseColor;
  }
  float seed = dot(uv * uResolution, vec2(12.9898, 78.233)) + uTime * 2.3;
  float n = fract(sin(seed) * 43758.5453);
  float gate = smoothstep(0.88, 1.0, n);
  float luminance = dot(baseColor, vec3(0.2126, 0.7152, 0.0722));
  float threshold = clamp(uSparkleThreshold, 0.0, 0.95);
  float sparkle = gate * smoothstep(threshold, 1.0, luminance) * uSparkleIntensity;
  return baseColor + vec3(1.0) * sparkle;
}

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  float radial = length(centered);

  if (radial > uRadius) {
    gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
    return;
  }

  vec2 sourceUv = remapUv(vUv);
  vec3 color = sampleWithChromaticAberration(sourceUv);
  color = applyBloom(sourceUv, color);
  color = applySparkle(sourceUv, color);

  float innerVignette = uRadius * (1.0 - clamp(uVignetteStrength, 0.0, 1.0));
  float vignetteMask = smoothstep(innerVignette, uRadius, radial);
  color = mix(color, uEdgeColor, vignetteMask * clamp(uVignetteStrength * 0.9, 0.0, 1.0));

  // Keep output in linear space and let renderer color management handle conversion.
  color *= uExposure;
  color = max(color, vec3(0.0));

  gl_FragColor = vec4(color, 1.0);
}
