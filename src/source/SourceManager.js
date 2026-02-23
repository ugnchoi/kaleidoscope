import * as THREE from "three";
import { CrystalChamberSource } from "./CrystalChamberSource";

export const SOURCE_TYPES = ["noise", "particles", "image", "camera"];

export class SourceManager {
  constructor({ onStatus } = {}) {
    this.onStatus = onStatus ?? (() => {});
    this.mode = "noise";
    this.size = 1024;

    this.noiseCanvas = document.createElement("canvas");
    this.noiseCanvas.width = this.size;
    this.noiseCanvas.height = this.size;
    this.noiseCtx = this.noiseCanvas.getContext("2d", { willReadFrequently: false });

    this.noiseTexture = new THREE.CanvasTexture(this.noiseCanvas);
    this.noiseTexture.colorSpace = THREE.SRGBColorSpace;
    this.noiseTexture.wrapS = THREE.RepeatWrapping;
    this.noiseTexture.wrapT = THREE.RepeatWrapping;

    this.crystalSource = new CrystalChamberSource(this.size);

    this.imageTexture = new THREE.TextureLoader().load("/sample-source.svg");
    this.imageTexture.colorSpace = THREE.SRGBColorSpace;
    this.imageTexture.wrapS = THREE.RepeatWrapping;
    this.imageTexture.wrapT = THREE.RepeatWrapping;

    this.video = null;
    this.videoTexture = null;
    this.cameraStream = null;

    this.particleConfig = {
      count: 220,
      spread: 0.85,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
      minSize: 0.03,
      maxSize: 0.13,
      colorPreset: "vibrant",
      beadMix: 0.4,
      diamondMix: 0.35,
      shardMix: 0.25,
      transmission: 0.97,
      ior: 1.48,
      thickness: 2.0,
      roughness: 0.06,
      ambientLight: 1.1,
      hemiLight: 1.7,
      keyLight: 3.2,
      fillLight: 2.1,
      chamberBackground: 0.1,
      envIntensity: 2.2
    };

    this.crystalSource.setParticleCount(this.particleConfig.count);
    this.crystalSource.setColorPreset(this.particleConfig.colorPreset);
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
    this.crystalSource.setLightingControls({
      ambient: this.particleConfig.ambientLight,
      hemi: this.particleConfig.hemiLight,
      key: this.particleConfig.keyLight,
      fill: this.particleConfig.fillLight,
      background: this.particleConfig.chamberBackground,
      envIntensity: this.particleConfig.envIntensity
    });
    this.updateNoise(0);
  }

  getCurrentTexture() {
    switch (this.mode) {
      case "image":
        return this.imageTexture;
      case "camera":
        return this.videoTexture ?? this.noiseTexture;
      case "particles":
        return this.crystalSource.getTexture();
      case "noise":
      default:
        return this.noiseTexture;
    }
  }

  async setMode(nextMode) {
    if (!SOURCE_TYPES.includes(nextMode)) {
      throw new Error(`Unsupported source mode: ${nextMode}`);
    }
    if (nextMode === this.mode) {
      return;
    }

    if (nextMode === "camera") {
      await this.enableCamera();
      this.mode = "camera";
      this.onStatus("Camera source enabled.");
      return;
    }

    if (this.mode === "camera") {
      this.disableCamera();
    }

    this.mode = nextMode;
    if (nextMode === "image") {
      this.onStatus("Using static image source.");
      return;
    }
    if (nextMode === "particles") {
      this.onStatus("Using particle chamber source.");
      return;
    }
    this.onStatus("Using animated noise source.");
  }

  update(timeSeconds, renderer) {
    if (this.mode === "noise") {
      this.updateNoise(timeSeconds);
    }
    if (this.mode === "particles" && renderer) {
      this.crystalSource.render(renderer);
    }
    if (this.mode === "camera" && this.videoTexture) {
      this.videoTexture.needsUpdate = true;
    }
  }

  updateNoise(timeSeconds) {
    const w = this.noiseCanvas.width;
    const h = this.noiseCanvas.height;
    const imageData = this.noiseCtx.createImageData(w, h);
    const data = imageData.data;

    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const nx = x / w;
        const ny = y / h;

        const a = Math.sin((nx * 15.0 + timeSeconds * 0.9) * Math.PI * 2.0);
        const b = Math.cos((ny * 18.0 - timeSeconds * 0.7) * Math.PI * 2.0);
        const c = Math.sin(((nx + ny) * 10.0 + timeSeconds * 0.3) * Math.PI * 2.0);

        const r = Math.floor((0.5 + 0.5 * a) * 255);
        const g = Math.floor((0.5 + 0.5 * b) * 255);
        const bl = Math.floor((0.5 + 0.5 * c) * 255);

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = bl;
        data[i + 3] = 255;
      }
    }

    this.noiseCtx.putImageData(imageData, 0, 0);
    this.noiseTexture.needsUpdate = true;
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
    this.particleConfig.colorPreset = preset;
    this.crystalSource.setColorPreset(preset);
  }

  shuffleParticleColors() {
    this.crystalSource.shuffleColors();
  }

  setViewportSize(width, height) {
    this.crystalSource.setViewportSize(width, height);
  }

  async enableCamera() {
    if (this.cameraStream && this.video && this.videoTexture) {
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera not supported by this browser.");
    }

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      this.video = document.createElement("video");
      this.video.autoplay = true;
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.cameraStream;

      await this.video.play();

      this.videoTexture = new THREE.VideoTexture(this.video);
      this.videoTexture.colorSpace = THREE.SRGBColorSpace;
      this.videoTexture.minFilter = THREE.LinearFilter;
      this.videoTexture.magFilter = THREE.LinearFilter;
      this.videoTexture.wrapS = THREE.RepeatWrapping;
      this.videoTexture.wrapT = THREE.RepeatWrapping;
    } catch (error) {
      this.disableCamera();
      throw new Error(`Could not access camera: ${error.message}`);
    }
  }

  disableCamera() {
    if (this.videoTexture) {
      this.videoTexture.dispose();
      this.videoTexture = null;
    }

    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video = null;
    }

    if (this.cameraStream) {
      for (const track of this.cameraStream.getTracks()) {
        track.stop();
      }
      this.cameraStream = null;
    }
  }

  dispose() {
    this.disableCamera();
    this.noiseTexture.dispose();
    this.crystalSource.dispose();
    this.imageTexture.dispose();
  }
}
