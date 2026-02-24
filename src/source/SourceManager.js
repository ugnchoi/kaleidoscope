import * as THREE from "three";
import { CrystalChamberSource } from "./CrystalChamberSource";

export const SOURCE_TYPES = ["particles", "image"];

export class SourceManager {
  constructor({ onStatus } = {}) {
    this.onStatus = onStatus ?? (() => {});
    this.mode = "particles";
    this.size = 1024;

    this.crystalSource = new CrystalChamberSource(this.size);

    this.imageTexture = new THREE.TextureLoader().load("/sample-source.svg");
    this.imageTexture.colorSpace = THREE.SRGBColorSpace;
    this.imageTexture.wrapS = THREE.RepeatWrapping;
    this.imageTexture.wrapT = THREE.RepeatWrapping;

    this.particleConfig = {
      count: 220,
      spread: 0.85,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
      minSize: 0.03,
      maxSize: 0.13,
      colorPreset: "seededEven",
      paletteMode: "even",
      paletteDistance: 30,
      paletteCount: 12,
      paletteSaturation: 0.82,
      paletteLightness: 0.56,
      beadMix: 0.4,
      diamondMix: 0.35,
      shardMix: 0.25,
      transmission: 0.97,
      ior: 1.48,
      thickness: 2.0,
      roughness: 0.06,
      facetSharpness: 0.62,
      microRoughness: 0.14,
      clearcoatBoost: 1.0,
      scratchStrength: 0.12,
      localProbeMix: 0.72,
      probeIntensity: 1.0,
      probeUpdateRate: 3,
      ambientLight: 1.1,
      hemiLight: 1.7,
      keyLight: 3.2,
      fillLight: 2.1,
      chamberBackground: 0.1,
      envIntensity: 2.2
    };

    this.crystalSource.setParticleCount(this.particleConfig.count);
    this.crystalSource.setColorPreset(this.particleConfig.colorPreset);
    this.crystalSource.setGeneratedPaletteControls({
      mode: this.particleConfig.paletteMode,
      distance: this.particleConfig.paletteDistance,
      count: this.particleConfig.paletteCount,
      saturation: this.particleConfig.paletteSaturation,
      lightness: this.particleConfig.paletteLightness
    });
    this.crystalSource.setLayoutControls({
      spread: this.particleConfig.spread,
      rotation: this.particleConfig.rotation,
      offsetX: this.particleConfig.offsetX,
      offsetY: this.particleConfig.offsetY,
      minSize: this.particleConfig.minSize,
      maxSize: this.particleConfig.maxSize
    });
    this.crystalSource.setShapeMix({
      bead: this.particleConfig.beadMix,
      diamond: this.particleConfig.diamondMix,
      shard: this.particleConfig.shardMix
    });
    this.crystalSource.setMaterialControls({
      transmission: this.particleConfig.transmission,
      ior: this.particleConfig.ior,
      thickness: this.particleConfig.thickness,
      roughness: this.particleConfig.roughness
    });
    this.crystalSource.setRealismControls({
      facetSharpness: this.particleConfig.facetSharpness,
      microRoughness: this.particleConfig.microRoughness,
      clearcoatBoost: this.particleConfig.clearcoatBoost,
      scratchStrength: this.particleConfig.scratchStrength
    });
    this.crystalSource.setReflectionControls({
      localProbeMix: this.particleConfig.localProbeMix,
      probeIntensity: this.particleConfig.probeIntensity,
      probeUpdateRate: this.particleConfig.probeUpdateRate
    });
    this.crystalSource.setLightingControls({
      ambient: this.particleConfig.ambientLight,
      hemi: this.particleConfig.hemiLight,
      key: this.particleConfig.keyLight,
      fill: this.particleConfig.fillLight,
      background: this.particleConfig.chamberBackground,
      envIntensity: this.particleConfig.envIntensity
    });
  }

  getCurrentTexture() {
    if (this.mode === "image") {
      return this.imageTexture;
    }
    return this.crystalSource.getTexture();
  }

  async setMode(nextMode) {
    if (!SOURCE_TYPES.includes(nextMode)) {
      throw new Error(`Unsupported source: ${nextMode}`);
    }
    if (nextMode === this.mode) {
      return;
    }

    this.mode = nextMode;
    if (nextMode === "image") {
      this.onStatus("Source: image.");
      return;
    }
    this.onStatus("Source: particles.");
  }

  update(timeSeconds, renderer) {
    if (this.mode === "particles" && renderer) {
      this.crystalSource.render(renderer);
    }
  }

  setParticleControls({
    spread,
    rotation,
    offsetX,
    offsetY,
    minSize,
    maxSize,
    beadMix,
    diamondMix,
    shardMix,
    transmission,
    ior,
    thickness,
    roughness,
    facetSharpness,
    microRoughness,
    clearcoatBoost,
    scratchStrength,
    localProbeMix,
    probeIntensity,
    probeUpdateRate,
    ambientLight,
    hemiLight,
    keyLight,
    fillLight,
    chamberBackground,
    envIntensity
  } = {}) {
    if (typeof spread === "number") {
      this.particleConfig.spread = spread;
    }
    if (typeof rotation === "number") {
      this.particleConfig.rotation = rotation;
    }
    if (typeof offsetX === "number") {
      this.particleConfig.offsetX = offsetX;
    }
    if (typeof offsetY === "number") {
      this.particleConfig.offsetY = offsetY;
    }
    if (typeof minSize === "number") {
      this.particleConfig.minSize = minSize;
    }
    if (typeof maxSize === "number") {
      this.particleConfig.maxSize = maxSize;
    }
    if (typeof beadMix === "number") {
      this.particleConfig.beadMix = Math.max(0, beadMix);
    }
    if (typeof diamondMix === "number") {
      this.particleConfig.diamondMix = Math.max(0, diamondMix);
    }
    if (typeof shardMix === "number") {
      this.particleConfig.shardMix = Math.max(0, shardMix);
    }
    if (typeof transmission === "number") {
      this.particleConfig.transmission = transmission;
    }
    if (typeof ior === "number") {
      this.particleConfig.ior = ior;
    }
    if (typeof thickness === "number") {
      this.particleConfig.thickness = thickness;
    }
    if (typeof roughness === "number") {
      this.particleConfig.roughness = roughness;
    }
    if (typeof facetSharpness === "number") {
      this.particleConfig.facetSharpness = facetSharpness;
    }
    if (typeof microRoughness === "number") {
      this.particleConfig.microRoughness = microRoughness;
    }
    if (typeof clearcoatBoost === "number") {
      this.particleConfig.clearcoatBoost = clearcoatBoost;
    }
    if (typeof scratchStrength === "number") {
      this.particleConfig.scratchStrength = scratchStrength;
    }
    if (typeof localProbeMix === "number") {
      this.particleConfig.localProbeMix = localProbeMix;
    }
    if (typeof probeIntensity === "number") {
      this.particleConfig.probeIntensity = probeIntensity;
    }
    if (typeof probeUpdateRate === "number") {
      this.particleConfig.probeUpdateRate = probeUpdateRate;
    }
    if (typeof ambientLight === "number") {
      this.particleConfig.ambientLight = ambientLight;
    }
    if (typeof hemiLight === "number") {
      this.particleConfig.hemiLight = hemiLight;
    }
    if (typeof keyLight === "number") {
      this.particleConfig.keyLight = keyLight;
    }
    if (typeof fillLight === "number") {
      this.particleConfig.fillLight = fillLight;
    }
    if (typeof chamberBackground === "number") {
      this.particleConfig.chamberBackground = chamberBackground;
    }
    if (typeof envIntensity === "number") {
      this.particleConfig.envIntensity = envIntensity;
    }
    this.crystalSource.setLayoutControls({
      spread: this.particleConfig.spread,
      rotation: this.particleConfig.rotation,
      offsetX: this.particleConfig.offsetX,
      offsetY: this.particleConfig.offsetY,
      minSize: this.particleConfig.minSize,
      maxSize: this.particleConfig.maxSize
    });
    this.crystalSource.setShapeMix({
      bead: this.particleConfig.beadMix,
      diamond: this.particleConfig.diamondMix,
      shard: this.particleConfig.shardMix
    });
    this.crystalSource.setMaterialControls({
      transmission: this.particleConfig.transmission,
      ior: this.particleConfig.ior,
      thickness: this.particleConfig.thickness,
      roughness: this.particleConfig.roughness
    });
    this.crystalSource.setRealismControls({
      facetSharpness: this.particleConfig.facetSharpness,
      microRoughness: this.particleConfig.microRoughness,
      clearcoatBoost: this.particleConfig.clearcoatBoost,
      scratchStrength: this.particleConfig.scratchStrength
    });
    this.crystalSource.setReflectionControls({
      localProbeMix: this.particleConfig.localProbeMix,
      probeIntensity: this.particleConfig.probeIntensity,
      probeUpdateRate: this.particleConfig.probeUpdateRate
    });
    this.crystalSource.setLightingControls({
      ambient: this.particleConfig.ambientLight,
      hemi: this.particleConfig.hemiLight,
      key: this.particleConfig.keyLight,
      fill: this.particleConfig.fillLight,
      background: this.particleConfig.chamberBackground,
      envIntensity: this.particleConfig.envIntensity
    });
  }

  reseedParticles() {
    this.crystalSource.reseed();
  }

  setParticleCount(count) {
    const nextCount = Math.max(10, Math.min(1200, Math.floor(count)));
    this.particleConfig.count = nextCount;
    this.crystalSource.setParticleCount(nextCount);
  }

  setParticleColorPreset(preset) {
    this.particleConfig.colorPreset = "seededEven";
    this.crystalSource.setColorPreset("seededEven");
  }

  setParticlePaletteControls({ mode, distance, count, saturation, lightness } = {}) {
    if (typeof mode === "string") {
      this.particleConfig.paletteMode = mode;
    }
    if (typeof distance === "number") {
      this.particleConfig.paletteDistance = distance;
    }
    if (typeof count === "number") {
      this.particleConfig.paletteCount = count;
    }
    if (typeof saturation === "number") {
      this.particleConfig.paletteSaturation = saturation;
    }
    if (typeof lightness === "number") {
      this.particleConfig.paletteLightness = lightness;
    }
    this.crystalSource.setGeneratedPaletteControls({
      mode: this.particleConfig.paletteMode,
      distance: this.particleConfig.paletteDistance,
      count: this.particleConfig.paletteCount,
      saturation: this.particleConfig.paletteSaturation,
      lightness: this.particleConfig.paletteLightness
    });
  }

  shuffleParticleColors() {
    this.crystalSource.shuffleColors();
  }

  setViewportSize(width, height) {
    this.crystalSource.setViewportSize(width, height);
  }

  dispose() {
    this.crystalSource.dispose();
    this.imageTexture.dispose();
  }
}
