import * as THREE from "three";
import { KaleidoscopePass } from "./renderer/KaleidoscopePass";
import { SourceManager } from "./source/SourceManager";
import { createControls } from "./ui/controls";
import "./styles.css";

const app = document.getElementById("app");
const statusEl = document.getElementById("status");

function setStatus(message, timeoutMs = 2800) {
  if (!statusEl) {
    return;
  }
  statusEl.textContent = message;
  statusEl.classList.add("active");
  if (setStatus.timeout) {
    window.clearTimeout(setStatus.timeout);
  }
  setStatus.timeout = window.setTimeout(() => {
    statusEl.classList.remove("active");
  }, timeoutMs);
}

setStatus.timeout = null;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const kaleidoscope = new KaleidoscopePass(renderer);
const sourceManager = new SourceManager({
  onStatus: (message) => setStatus(message)
});
kaleidoscope.setSourceTexture(sourceManager.getCurrentTexture());

const params = {
  sectors: kaleidoscope.uniforms.uSectors.value,
  rotationSpeed: 0.03,
  zoom: kaleidoscope.uniforms.uZoom.value,
  panX: -0.4,
  panY: -0.25,
  sourceType: "particles",
  radius: kaleidoscope.uniforms.uRadius.value,
  vignetteStrength: kaleidoscope.uniforms.uVignetteStrength.value,
  lensDistortion: kaleidoscope.uniforms.uLensDistortion.value,
  diffusionBlur: kaleidoscope.uniforms.uDiffusionBlur.value,
  exposure: 1.24,
  gamma: 1.0,
  bloomStrength: 0.34,
  chromaticAberration: 0.0008,
  sparkleIntensity: 0.18,
  sparkleThreshold: kaleidoscope.uniforms.uSparkleThreshold.value,
  particleCount: 220,
  particleColorPreset: "seededEven",
  particlePaletteMode: "even",
  particleHueDistance: 30,
  particlePaletteCount: 12,
  particlePaletteSaturation: 0.82,
  particlePaletteLightness: 0.56,
  particleSpread: 0.85,
  particleBeadMix: 0.4,
  particleDiamondMix: 0.35,
  particleShardMix: 0.25,
  particleMinSize: 0.03,
  particleMaxSize: 0.13,
  particleRotation: 0,
  particleOffsetX: 0,
  particleOffsetY: 0,
  particleTransmission: 0.97,
  particleIor: 1.48,
  particleThickness: 2.0,
  particleRoughness: 0.06,
  particleFacetSharpness: 0.62,
  particleMicroRoughness: 0.14,
  particleClearcoatBoost: 1.0,
  particleScratchStrength: 0.12,
  particleLocalProbeMix: 0.72,
  particleProbeIntensity: 1.0,
  particleProbeUpdateRate: 3,
  particleAmbientLight: 1.35,
  particleHemiLight: 2.15,
  particleKeyLight: 3.6,
  particleFillLight: 2.55,
  particleChamberBackground: 0.42,
  particleEnvIntensity: 3.1
};

sourceManager.setParticleCount(params.particleCount);
sourceManager.setParticleControls({
  spread: params.particleSpread,
  beadMix: params.particleBeadMix,
  diamondMix: params.particleDiamondMix,
  shardMix: params.particleShardMix,
  minSize: params.particleMinSize,
  maxSize: params.particleMaxSize,
  rotation: params.particleRotation,
  offsetX: params.particleOffsetX,
  offsetY: params.particleOffsetY,
  transmission: params.particleTransmission,
  ior: params.particleIor,
  thickness: params.particleThickness,
  roughness: params.particleRoughness,
  facetSharpness: params.particleFacetSharpness,
  microRoughness: params.particleMicroRoughness,
  clearcoatBoost: params.particleClearcoatBoost,
  scratchStrength: params.particleScratchStrength,
  localProbeMix: params.particleLocalProbeMix,
  probeIntensity: params.particleProbeIntensity,
  probeUpdateRate: params.particleProbeUpdateRate,
  ambientLight: params.particleAmbientLight,
  hemiLight: params.particleHemiLight,
  keyLight: params.particleKeyLight,
  fillLight: params.particleFillLight,
  chamberBackground: params.particleChamberBackground,
  envIntensity: params.particleEnvIntensity
});
sourceManager.setParticleColorPreset(params.particleColorPreset);
sourceManager.setParticlePaletteControls({
  mode: params.particlePaletteMode,
  distance: params.particleHueDistance,
  count: params.particlePaletteCount,
  saturation: params.particlePaletteSaturation,
  lightness: params.particlePaletteLightness
});
kaleidoscope.uniforms.uExposure.value = params.exposure;
kaleidoscope.uniforms.uGamma.value = params.gamma;
kaleidoscope.uniforms.uPan.value.set(params.panX, params.panY);
kaleidoscope.uniforms.uBloomStrength.value = params.bloomStrength;
kaleidoscope.uniforms.uChromaticAberration.value = params.chromaticAberration;
kaleidoscope.uniforms.uSparkleIntensity.value = params.sparkleIntensity;
kaleidoscope.uniforms.uSparkleThreshold.value = params.sparkleThreshold;

function applyLightingPreset(presetName) {
  if (presetName === "studioBright") {
    params.particleAmbientLight = 1.5;
    params.particleHemiLight = 2.25;
    params.particleKeyLight = 3.8;
    params.particleFillLight = 2.7;
    params.particleChamberBackground = 0.55;
    params.particleEnvIntensity = 3.4;
    params.exposure = 1.32;
    params.vignetteStrength = 0.05;
    params.bloomStrength = 0.42;
    params.chromaticAberration = 0.0006;
    params.sparkleIntensity = 0.2;
    params.sparkleThreshold = 0.5;
  } else if (presetName === "dramatic") {
    params.particleAmbientLight = 0.45;
    params.particleHemiLight = 0.7;
    params.particleKeyLight = 3.3;
    params.particleFillLight = 0.7;
    params.particleChamberBackground = 0.035;
    params.particleEnvIntensity = 1.9;
    params.exposure = 1.0;
    params.bloomStrength = 0.2;
    params.chromaticAberration = 0.0006;
    params.sparkleIntensity = 0.22;
    params.sparkleThreshold = 0.6;
  } else if (presetName === "neon") {
    params.particleAmbientLight = 1.0;
    params.particleHemiLight = 1.35;
    params.particleKeyLight = 2.6;
    params.particleFillLight = 2.0;
    params.particleChamberBackground = 0.11;
    params.particleEnvIntensity = 2.9;
    params.exposure = 1.22;
    params.bloomStrength = 0.52;
    params.chromaticAberration = 0.0018;
    params.sparkleIntensity = 0.38;
    params.sparkleThreshold = 0.46;
  }

  kaleidoscope.uniforms.uExposure.value = params.exposure;
  kaleidoscope.uniforms.uVignetteStrength.value = params.vignetteStrength;
  kaleidoscope.uniforms.uBloomStrength.value = params.bloomStrength;
  kaleidoscope.uniforms.uChromaticAberration.value = params.chromaticAberration;
  kaleidoscope.uniforms.uSparkleIntensity.value = params.sparkleIntensity;
  kaleidoscope.uniforms.uSparkleThreshold.value = params.sparkleThreshold;

  sourceManager.setParticleControls({
    ambientLight: params.particleAmbientLight,
    hemiLight: params.particleHemiLight,
    keyLight: params.particleKeyLight,
    fillLight: params.particleFillLight,
    chamberBackground: params.particleChamberBackground,
    envIntensity: params.particleEnvIntensity
  });
}

const gui = createControls({
  params,
  uniforms: kaleidoscope.uniforms,
  onApplyLightingPreset: (presetName) => {
    applyLightingPreset(presetName);
  },
  onParticleControlsChange: () => {
    if (params.particleMinSize > params.particleMaxSize) {
      const t = params.particleMinSize;
      params.particleMinSize = params.particleMaxSize;
      params.particleMaxSize = t;
    }
    sourceManager.setParticleControls({
      spread: params.particleSpread,
      beadMix: params.particleBeadMix,
      diamondMix: params.particleDiamondMix,
      shardMix: params.particleShardMix,
      minSize: params.particleMinSize,
      maxSize: params.particleMaxSize,
      rotation: params.particleRotation,
      offsetX: params.particleOffsetX,
      offsetY: params.particleOffsetY,
      transmission: params.particleTransmission,
      ior: params.particleIor,
      thickness: params.particleThickness,
      roughness: params.particleRoughness,
      facetSharpness: params.particleFacetSharpness,
      microRoughness: params.particleMicroRoughness,
      clearcoatBoost: params.particleClearcoatBoost,
      scratchStrength: params.particleScratchStrength,
      localProbeMix: params.particleLocalProbeMix,
      probeIntensity: params.particleProbeIntensity,
      probeUpdateRate: params.particleProbeUpdateRate,
      ambientLight: params.particleAmbientLight,
      hemiLight: params.particleHemiLight,
      keyLight: params.particleKeyLight,
      fillLight: params.particleFillLight,
      chamberBackground: params.particleChamberBackground,
      envIntensity: params.particleEnvIntensity
    });
  },
  onParticleCountChange: (count) => {
    sourceManager.setParticleCount(count);
  },
  onParticlePaletteChange: () => {
    sourceManager.setParticlePaletteControls({
      mode: params.particlePaletteMode,
      distance: params.particleHueDistance,
      count: params.particlePaletteCount,
      saturation: params.particlePaletteSaturation,
      lightness: params.particlePaletteLightness
    });
  },
  onReseedParticles: () => {
    sourceManager.reseedParticles();
  },
  onShuffleParticleColors: () => {
    sourceManager.shuffleParticleColors();
  },
  onSourceChange: async (nextMode) => {
    try {
      await sourceManager.setMode(nextMode);
      kaleidoscope.setSourceTexture(sourceManager.getCurrentTexture());
    } catch (error) {
      params.sourceType = "particles";
      setStatus(error.message ?? "Could not switch source.");
      await sourceManager.setMode("particles");
      kaleidoscope.setSourceTexture(sourceManager.getCurrentTexture());
    }
  }
});

const clock = new THREE.Clock();

function handleResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height);
  kaleidoscope.setSize(width, height);
  sourceManager.setViewportSize(width, height);
}

handleResize();
window.addEventListener("resize", handleResize);

let rafId = 0;
function animate() {
  const elapsed = clock.getElapsedTime();

  sourceManager.update(elapsed, renderer);
  kaleidoscope.setSourceTexture(sourceManager.getCurrentTexture());
  kaleidoscope.uniforms.uRotation.value = elapsed * params.rotationSpeed;
  kaleidoscope.render(elapsed);

  rafId = window.requestAnimationFrame(animate);
}

async function initSourceAndAnimate() {
  try {
    await sourceManager.setMode(params.sourceType);
  } catch (error) {
    params.sourceType = "particles";
    setStatus(error.message ?? "Could not set initial source.");
    await sourceManager.setMode("particles");
  }
  kaleidoscope.setSourceTexture(sourceManager.getCurrentTexture());
  animate();
}
initSourceAndAnimate();

function cleanup() {
  window.cancelAnimationFrame(rafId);
  window.removeEventListener("resize", handleResize);
  gui.destroy();
  sourceManager.dispose();
  kaleidoscope.dispose();
  renderer.dispose();
}

window.addEventListener("beforeunload", cleanup);
