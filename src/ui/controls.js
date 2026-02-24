import GUI from "lil-gui";
import { SOURCE_TYPES } from "../source/SourceManager";

export function createControls({
  params,
  onSourceChange,
  onParticleControlsChange,
  onApplyLightingPreset,
  onParticleCountChange,
  onParticlePaletteChange,
  onReseedParticles,
  onShuffleParticleColors,
  uniforms
}) {
  const gui = new GUI({ title: "Kaleidoscope Controls" });

  const mirror = gui.addFolder("Mirror");
  mirror.add(params, "sectors", 2, 24, 1).name("N sectors").onChange((v) => {
    uniforms.uSectors.value = v;
  });
  mirror.add(params, "rotationSpeed", -2.0, 2.0, 0.001).name("rotation speed");
  mirror.add(params, "zoom", 0.2, 2.5, 0.001).name("zoom").onChange((v) => {
    uniforms.uZoom.value = v;
  });
  mirror.add(params, "panX", -1.0, 1.0, 0.001).name("pan X").onChange((v) => {
    uniforms.uPan.value.x = v;
  });
  mirror.add(params, "panY", -1.0, 1.0, 0.001).name("pan Y").onChange((v) => {
    uniforms.uPan.value.y = v;
  });
  mirror.open();

  const source = gui.addFolder("Source");
  source.add(params, "sourceType", SOURCE_TYPES).name("mode").onChange(async (nextMode) => {
    await onSourceChange(nextMode);
  });

  const particles = source.addFolder("Particles");
  particles.add(params, "particleCount", 20, 600, 1).name("count").onChange((v) => {
    onParticleCountChange(v);
  });
  particles.add(
    params,
    "particlePaletteMode",
    ["even", "analogous", "complementary", "splitComplementary", "triadic", "tetradic", "square"]
  ).name("palette").onChange(() => {
    onParticlePaletteChange();
  });
  particles.add(params, "particleHueDistance", 5, 180, 1).name("hue distance").onChange(() => {
    onParticlePaletteChange();
  });
  particles.add(params, "particlePaletteCount", 2, 24, 1).name("palette count").onChange(() => {
    onParticlePaletteChange();
  });
  particles.add(params, "particlePaletteSaturation", 0.0, 1.0, 0.001).name("palette sat").onChange(() => {
    onParticlePaletteChange();
  });
  particles.add(params, "particlePaletteLightness", 0.0, 1.0, 0.001).name("palette light").onChange(() => {
    onParticlePaletteChange();
  });
  particles.add(params, "particleBeadMix", 0.0, 1.0, 0.001).name("bead mix").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleDiamondMix", 0.0, 1.0, 0.001).name("diamond mix").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleShardMix", 0.0, 1.0, 0.001).name("shard mix").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleSpread", 0.2, 1.2, 0.001).name("spread").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleMinSize", 0.01, 0.15, 0.001).name("min size").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleMaxSize", 0.02, 0.24, 0.001).name("max size").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleRotation", -3.1416, 3.1416, 0.001).name("rotation").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleOffsetX", -0.8, 0.8, 0.001).name("offset X").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleOffsetY", -0.8, 0.8, 0.001).name("offset Y").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleTransmission", 0.0, 1.0, 0.001).name("transmission").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleIor", 1.0, 2.3, 0.001).name("ior").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleThickness", 0.05, 4.0, 0.001).name("thickness").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleRoughness", 0.0, 1.0, 0.001).name("roughness").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleFacetSharpness", 0.0, 1.0, 0.001).name("facet sharpness").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleMicroRoughness", 0.0, 1.0, 0.001).name("micro roughness").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleClearcoatBoost", 0.2, 2.0, 0.001).name("clearcoat boost").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleScratchStrength", 0.0, 1.0, 0.001).name("scratch").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleLocalProbeMix", 0.0, 1.0, 0.001).name("local probe mix").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleProbeIntensity", 0.0, 4.0, 0.001).name("probe intensity").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleProbeUpdateRate", 1, 20, 1).name("probe update rate").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleAmbientLight", 0.0, 4.0, 0.001).name("ambient light").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleHemiLight", 0.0, 4.0, 0.001).name("hemi light").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleKeyLight", 0.0, 6.0, 0.001).name("key light").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleFillLight", 0.0, 6.0, 0.001).name("fill light").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleChamberBackground", 0.0, 1.0, 0.001).name("chamber bg").onChange(() => {
    onParticleControlsChange();
  });
  particles.add(params, "particleEnvIntensity", 0.0, 6.0, 0.001).name("env intensity").onChange(() => {
    onParticleControlsChange();
  });
  const syncControllers = [];
  for (const c of particles.controllers) {
    syncControllers.push(c);
  }
  particles.add(
    {
      studioBright: () => {
        onApplyLightingPreset("studioBright");
        for (const c of syncControllers) {
          c.updateDisplay();
        }
      }
    },
    "studioBright"
  ).name("preset: studio bright");
  particles.add(
    {
      dramatic: () => {
        onApplyLightingPreset("dramatic");
        for (const c of syncControllers) {
          c.updateDisplay();
        }
      }
    },
    "dramatic"
  ).name("preset: dramatic");
  particles.add(
    {
      neon: () => {
        onApplyLightingPreset("neon");
        for (const c of syncControllers) {
          c.updateDisplay();
        }
      }
    },
    "neon"
  ).name("preset: neon");
  particles.add({ reseed: onReseedParticles }, "reseed").name("randomize positions");
  particles.add({ shuffle: onShuffleParticleColors }, "shuffle").name("shuffle colors");
  particles.close();
  source.open();

  const optical = gui.addFolder("Optical");
  optical.add(params, "radius", 0.3, 1.0, 0.001).onChange((v) => {
    uniforms.uRadius.value = v;
  });
  optical.add(params, "vignetteStrength", 0.0, 1.0, 0.001).onChange((v) => {
    uniforms.uVignetteStrength.value = v;
  });
  optical.add(params, "lensDistortion", -0.6, 0.6, 0.001).onChange((v) => {
    uniforms.uLensDistortion.value = v;
  });
  optical.add(params, "diffusionBlur", 0.0, 1.0, 0.001).onChange((v) => {
    uniforms.uDiffusionBlur.value = v;
  });
  optical.add(params, "exposure", 0.1, 3.0, 0.001).onChange((v) => {
    uniforms.uExposure.value = v;
  });
  optical.add(params, "gamma", 0.4, 3.0, 0.001).onChange((v) => {
    uniforms.uGamma.value = v;
  });
  optical.add(params, "bloomStrength", 0.0, 1.5, 0.001).name("bloom").onChange((v) => {
    uniforms.uBloomStrength.value = v;
  });
  optical.add(params, "chromaticAberration", 0.0, 0.01, 0.0001).name("chromatic").onChange((v) => {
    uniforms.uChromaticAberration.value = v;
  });
  optical.add(params, "sparkleIntensity", 0.0, 1.5, 0.001).name("sparkle").onChange((v) => {
    uniforms.uSparkleIntensity.value = v;
  });
  optical.add(params, "sparkleThreshold", 0.0, 0.95, 0.001).name("sparkle threshold").onChange((v) => {
    uniforms.uSparkleThreshold.value = v;
  });
  optical.open();

  return gui;
}
