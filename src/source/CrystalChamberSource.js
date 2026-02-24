import * as THREE from "three";

const MAX_INSTANCES = 1600;
const DEFAULT_RT_SIZE = 1024;

const GENERATED_PALETTE_PRESET = "seededEven";
const PALETTE_MODES = {
  EVEN: "even",
  ANALOGOUS: "analogous",
  COMPLEMENTARY: "complementary",
  SPLIT_COMPLEMENTARY: "splitComplementary",
  TRIADIC: "triadic",
  TETRADIC: "tetradic",
  SQUARE: "square"
};

function mulberry32(seed) {
  let t = seed >>> 0;
  return function random() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(weights, random) {
  const total = Math.max(0.0001, weights.bead + weights.diamond + weights.shard);
  const t = random() * total;
  if (t < weights.bead) return "bead";
  if (t < weights.bead + weights.diamond) return "diamond";
  return "shard";
}

function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

export class CrystalChamberSource {
  constructor(size = DEFAULT_RT_SIZE) {
    this.rtSize = size;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 25);
    this.camera.position.set(0, 0, 4.4);
    this.camera.lookAt(0, 0, 0);

    this.renderTarget = new THREE.WebGLRenderTarget(this.rtSize, this.rtSize, {
      depthBuffer: true,
      stencilBuffer: false,
      samples: 0
    });
    this.renderTarget.texture.colorSpace = THREE.SRGBColorSpace;
    this.renderTarget.texture.wrapS = THREE.RepeatWrapping;
    this.renderTarget.texture.wrapT = THREE.RepeatWrapping;

    this.paletteName = GENERATED_PALETTE_PRESET;
    this.generatedPaletteConfig = {
      mode: PALETTE_MODES.EVEN,
      distance: 30,
      count: 12,
      saturation: 0.82,
      lightness: 0.56,
      baseHue: Math.random() * 360
    };
    this.palette = this.buildGeneratedPalette();

    this.layout = {
      count: 220,
      spread: 0.85,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
      minSize: 0.03,
      maxSize: 0.13
    };

    this.shapeMix = {
      bead: 0.4,
      diamond: 0.35,
      shard: 0.25
    };

    this.materialControls = {
      transmission: 0.97,
      ior: 1.48,
      thickness: 2.0,
      roughness: 0.06
    };
    this.realismControls = {
      facetSharpness: 0.62,
      microRoughness: 0.14,
      clearcoatBoost: 1.0,
      scratchStrength: 0.12
    };
    this.reflectionControls = {
      localProbeMix: 0.72,
      probeIntensity: 1.0,
      probeUpdateRate: 3,
      probeResolution: 192
    };
    this.lightingControls = {
      ambient: 1.35,
      hemi: 2.15,
      key: 3.6,
      fill: 2.55,
      background: 0.42,
      envIntensity: 3.1
    };

    this.seed = 1337;
    this._matrix = new THREE.Matrix4();
    this._position = new THREE.Vector3();
    this._rotation = new THREE.Euler();
    this._quaternion = new THREE.Quaternion();
    this._scale = new THREE.Vector3();
    this._color = new THREE.Color();
    this._clearColor = new THREE.Color(0x02030a);
    this.pmremGenerator = null;
    this.envSourceTexture = null;
    this.pmremRenderTarget = null;
    this.localProbeRenderTarget = null;
    this.localProbeCamera = null;
    this.frameIndex = 0;
    this.forceProbeUpdate = true;

    this.familyCounts = {
      bead: 0,
      diamond: 0,
      shard: 0
    };

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.addLighting();
    this.createLocalProbe();
    this.createMeshes();
    this.reseed();
    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  addLighting() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, this.lightingControls.ambient);
    this.hemiLight = new THREE.HemisphereLight(0xf6f9ff, 0x1f1b24, this.lightingControls.hemi);
    this.keyLight = new THREE.DirectionalLight(0xffffff, this.lightingControls.key);
    this.keyLight.position.set(2.8, 2.2, 2.8);
    this.fillLight = new THREE.DirectionalLight(0xfff4e6, this.lightingControls.fill);
    this.fillLight.position.set(-2.2, -1.4, 2.0);

    this.scene.add(this.ambientLight);
    this.scene.add(this.hemiLight);
    this.scene.add(this.keyLight);
    this.scene.add(this.fillLight);
    this.updateBackgroundColor();
  }

  updateBackgroundColor() {
    const b = clamp01(this.lightingControls.background);
    const v = 0.02 + b * 0.98;
    this._clearColor.setRGB(v, v, v);
  }

  buildEnvironmentTexture() {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.26, "#f6f7fb");
    grad.addColorStop(0.62, "#4a4551");
    grad.addColorStop(1, "#110f16");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.22, h * 0.2, 4, w * 0.22, h * 0.2, h * 0.42);
    sun.addColorStop(0, "rgba(255,255,255,0.96)");
    sun.addColorStop(0.35, "rgba(255,235,210,0.78)");
    sun.addColorStop(1, "rgba(255,235,210,0.0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    const rim = ctx.createRadialGradient(w * 0.8, h * 0.28, 4, w * 0.8, h * 0.28, h * 0.35);
    rim.addColorStop(0, "rgba(255,224,204,0.82)");
    rim.addColorStop(1, "rgba(255,224,204,0.0)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.needsUpdate = true;
    return texture;
  }

  ensureEnvironment(renderer) {
    if (this.pmremRenderTarget) {
      return;
    }
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this.envSourceTexture = this.buildEnvironmentTexture();
    this.pmremRenderTarget = this.pmremGenerator.fromEquirectangular(this.envSourceTexture);
    this.scene.environment = this.pmremRenderTarget.texture;
  }

  createMaterial(baseColor, overrides = {}) {
    return new THREE.MeshPhysicalMaterial({
      color: baseColor,
      metalness: 0.0,
      roughness: this.materialControls.roughness,
      transmission: this.materialControls.transmission,
      ior: this.materialControls.ior,
      thickness: this.materialControls.thickness,
      attenuationColor: new THREE.Color("#ffffff"),
      attenuationDistance: 1.15,
      clearcoat: 0.75,
      clearcoatRoughness: 0.05,
      reflectivity: 0.95,
      envMapIntensity: this.lightingControls.envIntensity,
      ...overrides
    });
  }

  createLocalProbe() {
    const res = Math.max(64, Math.min(256, Math.floor(this.reflectionControls.probeResolution)));
    this.localProbeRenderTarget = new THREE.WebGLCubeRenderTarget(res, {
      type: THREE.HalfFloatType,
      colorSpace: THREE.SRGBColorSpace
    });
    this.localProbeCamera = new THREE.CubeCamera(0.05, 25, this.localProbeRenderTarget);
    this.localProbeCamera.position.set(0, 0, 0);
    this.scene.add(this.localProbeCamera);
  }

  updateMaterialLook() {
    const baseRough = clamp01(this.materialControls.roughness);
    const facet = clamp01(this.realismControls.facetSharpness);
    const micro = clamp01(this.realismControls.microRoughness);
    const clearBoost = Math.max(0.2, Math.min(2.0, this.realismControls.clearcoatBoost));
    const scratch = clamp01(this.realismControls.scratchStrength);
    const probeMix = clamp01(this.reflectionControls.localProbeMix);
    const probeIntensity = Math.max(0.0, Math.min(4.0, this.reflectionControls.probeIntensity));
    const envIntensity = this.lightingControls.envIntensity;
    const reflectionIntensity = envIntensity * probeIntensity * probeMix;

    const familySettings = {
      bead: { roughMul: 1.05 - 0.22 * facet, clearMul: 0.78 },
      diamond: { roughMul: 0.82 - 0.42 * facet, clearMul: 1.0 },
      shard: { roughMul: 0.92 - 0.28 * facet, clearMul: 0.92 }
    };

    for (const [family, material] of Object.entries(this.materials)) {
      const settings = familySettings[family];
      material.transmission = this.materialControls.transmission;
      material.ior = this.materialControls.ior;
      material.thickness = this.materialControls.thickness;
      material.roughness = clamp01(baseRough * settings.roughMul + micro * 0.22 + scratch * 0.12);
      material.clearcoat = clamp01((0.62 + 0.3 * facet) * clearBoost * settings.clearMul);
      material.clearcoatRoughness = clamp01(0.03 + micro * 0.08 + scratch * 0.28);
      material.envMap = probeMix > 0.001 && this.localProbeRenderTarget ? this.localProbeRenderTarget.texture : null;
      material.envMapIntensity = probeMix > 0.001 ? reflectionIntensity : envIntensity;
      material.needsUpdate = true;
    }
  }

  createMeshes() {
    const beadGeo = new THREE.SphereGeometry(1, 20, 20);
    const diamondGeo = new THREE.OctahedronGeometry(1, 0);
    const shardGeo = new THREE.CylinderGeometry(0.45, 0.8, 1.8, 6, 1);

    this.materials = {
      bead: this.createMaterial(new THREE.Color("#ffffff"), { roughness: 0.07 }),
      diamond: this.createMaterial(new THREE.Color("#ffffff"), { roughness: 0.05 }),
      shard: this.createMaterial(new THREE.Color("#ffffff"), { roughness: 0.1, clearcoat: 0.95 })
    };

    this.meshes = {
      bead: new THREE.InstancedMesh(beadGeo, this.materials.bead, MAX_INSTANCES),
      diamond: new THREE.InstancedMesh(diamondGeo, this.materials.diamond, MAX_INSTANCES),
      shard: new THREE.InstancedMesh(shardGeo, this.materials.shard, MAX_INSTANCES)
    };

    for (const mesh of Object.values(this.meshes)) {
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.updateMaterialLook();
  }

  getTexture() {
    return this.renderTarget.texture;
  }

  setViewportSize(width, height) {
    const maxDim = Math.max(width, height);
    const next = Math.max(512, Math.min(1536, Math.floor(maxDim * Math.min(window.devicePixelRatio || 1, 1.5))));
    if (next === this.rtSize) {
      return;
    }
    this.rtSize = next;
    this.renderTarget.setSize(next, next);
    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  setParticleCount(count) {
    this.layout.count = Math.max(10, Math.min(MAX_INSTANCES, Math.floor(count)));
    this.reseed();
  }

  setLayoutControls({
    spread,
    rotation,
    offsetX,
    offsetY,
    minSize,
    maxSize
  } = {}) {
    if (typeof spread === "number") this.layout.spread = spread;
    if (typeof rotation === "number") this.layout.rotation = rotation;
    if (typeof offsetX === "number") this.layout.offsetX = offsetX;
    if (typeof offsetY === "number") this.layout.offsetY = offsetY;
    if (typeof minSize === "number") this.layout.minSize = minSize;
    if (typeof maxSize === "number") this.layout.maxSize = maxSize;
    this.rebuildInstances();
  }

  setShapeMix({ bead, diamond, shard } = {}) {
    if (typeof bead === "number") this.shapeMix.bead = Math.max(0, bead);
    if (typeof diamond === "number") this.shapeMix.diamond = Math.max(0, diamond);
    if (typeof shard === "number") this.shapeMix.shard = Math.max(0, shard);
    this.rebuildInstances();
  }

  setMaterialControls({ transmission, ior, thickness, roughness } = {}) {
    if (typeof transmission === "number") this.materialControls.transmission = clamp01(transmission);
    if (typeof ior === "number") this.materialControls.ior = Math.max(1.0, Math.min(2.5, ior));
    if (typeof thickness === "number") this.materialControls.thickness = Math.max(0.01, Math.min(5.0, thickness));
    if (typeof roughness === "number") this.materialControls.roughness = clamp01(roughness);

    this.updateMaterialLook();
    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  setRealismControls({ facetSharpness, microRoughness, clearcoatBoost, scratchStrength } = {}) {
    if (typeof facetSharpness === "number") this.realismControls.facetSharpness = clamp01(facetSharpness);
    if (typeof microRoughness === "number") this.realismControls.microRoughness = clamp01(microRoughness);
    if (typeof clearcoatBoost === "number") this.realismControls.clearcoatBoost = Math.max(0.2, Math.min(2.0, clearcoatBoost));
    if (typeof scratchStrength === "number") this.realismControls.scratchStrength = clamp01(scratchStrength);
    this.updateMaterialLook();
    this.needsRender = true;
  }

  setReflectionControls({ localProbeMix, probeIntensity, probeUpdateRate } = {}) {
    if (typeof localProbeMix === "number") this.reflectionControls.localProbeMix = clamp01(localProbeMix);
    if (typeof probeIntensity === "number") this.reflectionControls.probeIntensity = Math.max(0.0, Math.min(4.0, probeIntensity));
    if (typeof probeUpdateRate === "number") this.reflectionControls.probeUpdateRate = Math.max(1, Math.min(20, Math.floor(probeUpdateRate)));
    this.updateMaterialLook();
    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  setLightingControls({ ambient, hemi, key, fill, background, envIntensity } = {}) {
    if (typeof ambient === "number") this.lightingControls.ambient = Math.max(0, Math.min(4, ambient));
    if (typeof hemi === "number") this.lightingControls.hemi = Math.max(0, Math.min(4, hemi));
    if (typeof key === "number") this.lightingControls.key = Math.max(0, Math.min(6, key));
    if (typeof fill === "number") this.lightingControls.fill = Math.max(0, Math.min(6, fill));
    if (typeof background === "number") this.lightingControls.background = clamp01(background);
    if (typeof envIntensity === "number") this.lightingControls.envIntensity = Math.max(0, Math.min(6, envIntensity));

    this.ambientLight.intensity = this.lightingControls.ambient;
    this.hemiLight.intensity = this.lightingControls.hemi;
    this.keyLight.intensity = this.lightingControls.key;
    this.fillLight.intensity = this.lightingControls.fill;
    this.updateMaterialLook();
    this.updateBackgroundColor();
    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  setColorPreset(name) {
    this.paletteName = GENERATED_PALETTE_PRESET;
    if (name !== GENERATED_PALETTE_PRESET) {
      // Backward-compat: ignore removed static presets and keep generated mode.
    }
    this.shuffleColors();
  }

  setGeneratedPaletteControls({ mode, distance, count, saturation, lightness } = {}) {
    if (typeof mode === "string") {
      this.generatedPaletteConfig.mode = mode;
    }
    if (typeof distance === "number") {
      this.generatedPaletteConfig.distance = Math.max(5, Math.min(180, distance));
    }
    if (typeof count === "number") {
      this.generatedPaletteConfig.count = Math.max(2, Math.min(24, Math.floor(count)));
    }
    if (typeof saturation === "number") {
      this.generatedPaletteConfig.saturation = clamp01(saturation);
    }
    if (typeof lightness === "number") {
      this.generatedPaletteConfig.lightness = clamp01(lightness);
    }
    this.palette = this.buildGeneratedPalette();
    this.recolorFromPalette();
  }

  shuffleColors() {
    if (this.paletteName === GENERATED_PALETTE_PRESET) {
      // Pick a new random seed hue and regenerate evenly spaced hues.
      this.generatedPaletteConfig.baseHue = Math.random() * 360;
      this.palette = this.buildGeneratedPalette();
    }
    this.recolorFromPalette();
  }

  buildGeneratedPalette() {
    const colors = [];
    const { mode, distance, count, saturation, lightness, baseHue } = this.generatedPaletteConfig;
    const safeDistance = Math.max(5, Math.min(180, distance));
    const safeCount = Math.max(2, Math.floor(count));
    let hueOffsets = [];

    switch (mode) {
      case PALETTE_MODES.ANALOGOUS:
        hueOffsets = [-safeDistance, 0, safeDistance];
        break;
      case PALETTE_MODES.COMPLEMENTARY:
        hueOffsets = [0, 180];
        break;
      case PALETTE_MODES.SPLIT_COMPLEMENTARY:
        hueOffsets = [0, 180 - safeDistance, 180 + safeDistance];
        break;
      case PALETTE_MODES.TRIADIC:
        hueOffsets = [0, 120, 240];
        break;
      case PALETTE_MODES.TETRADIC:
        hueOffsets = [0, safeDistance, 180, 180 + safeDistance];
        break;
      case PALETTE_MODES.SQUARE:
        hueOffsets = [0, 90, 180, 270];
        break;
      case PALETTE_MODES.EVEN:
      default:
        for (let i = 0; i < safeCount; i += 1) {
          hueOffsets.push((360 / safeCount) * i);
        }
        break;
    }

    for (const offset of hueOffsets) {
      const h = (((baseHue + offset) % 360 + 360) % 360) / 360;
      const c = new THREE.Color();
      c.setHSL(h, saturation, lightness);
      colors.push(c);
    }
    return colors;
  }

  recolorFromPalette() {
    if (!this.baseParticles) {
      return;
    }
    const random = mulberry32(this.seed ^ 0x9e3779b1);
    for (const p of this.baseParticles) {
      p.color = this.sampleColor(random);
    }
    this.rebuildInstances();
  }

  reseed() {
    this.seed = (this.seed + 2654435761) >>> 0;
    const random = mulberry32(this.seed);
    this.baseParticles = [];

    for (let i = 0; i < this.layout.count; i += 1) {
      const family = weightedPick(this.shapeMix, random);
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 0.94;
      const z = (random() * 2 - 1) * 0.45;
      const spin = random() * Math.PI * 2;
      const tilt = (random() - 0.5) * 0.7;
      const sizeRand = Math.pow(random(), 0.85);

      this.baseParticles.push({
        family,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z,
        spin,
        tilt,
        sizeRand,
        color: this.sampleColor(random)
      });
    }

    this.rebuildInstances();
  }

  sampleColor(random) {
    const base = this.palette[(random() * this.palette.length) | 0].clone();
    const satScale = 0.9 + random() * 0.2;
    const lightScale = 0.95 + random() * 0.1;
    const hsl = {};
    base.getHSL(hsl);
    base.setHSL(hsl.h, clamp01(hsl.s * satScale), clamp01(hsl.l * lightScale));
    return base;
  }

  rebuildInstances() {
    const minSize = Math.max(0.01, this.layout.minSize);
    const maxSize = Math.max(minSize + 0.005, this.layout.maxSize);
    const spread = this.layout.spread;
    const rot = this.layout.rotation;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);

    this.familyCounts.bead = 0;
    this.familyCounts.diamond = 0;
    this.familyCounts.shard = 0;

    for (const p of this.baseParticles) {
      const family = p.family;
      const mesh = this.meshes[family];
      const idx = this.familyCounts[family];
      if (idx >= MAX_INSTANCES) {
        continue;
      }

      const sx = p.x * spread;
      const sy = p.y * spread;
      let tx = sx * cosR - sy * sinR + this.layout.offsetX;
      let ty = sx * sinR + sy * cosR + this.layout.offsetY;
      const tz = p.z * spread;

      const rxy = Math.hypot(tx, ty);
      if (rxy > 0.95) {
        const factor = 0.95 / rxy;
        tx *= factor;
        ty *= factor;
      }

      const baseScale = THREE.MathUtils.lerp(minSize, maxSize, p.sizeRand);
      const familyScale = family === "bead" ? 1.0 : family === "diamond" ? 1.15 : 1.25;
      this._scale.setScalar(baseScale * familyScale);
      if (family === "shard") {
        this._scale.y *= 1.5;
      }

      this._position.set(tx, ty, tz);
      this._rotation.set(p.tilt, p.spin + rot * 0.3, family === "diamond" ? p.spin * 0.37 : p.spin * 0.12);
      this._quaternion.setFromEuler(this._rotation);
      this._matrix.compose(this._position, this._quaternion, this._scale);

      mesh.setMatrixAt(idx, this._matrix);
      mesh.setColorAt(idx, p.color);
      this.familyCounts[family] += 1;
    }

    for (const [family, mesh] of Object.entries(this.meshes)) {
      mesh.count = this.familyCounts[family];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }

    this.needsRender = true;
    this.forceProbeUpdate = true;
  }

  render(renderer) {
    if (!this.needsRender && !this.forceProbeUpdate) {
      return;
    }
    this.ensureEnvironment(renderer);

    this.frameIndex += 1;
    const shouldRefreshProbe = this.forceProbeUpdate || this.frameIndex % this.reflectionControls.probeUpdateRate === 0;
    if (shouldRefreshProbe && this.localProbeCamera) {
      this.localProbeCamera.position.set(this.layout.offsetX, this.layout.offsetY, 0.0);
      this.localProbeCamera.update(renderer, this.scene);
      this.forceProbeUpdate = false;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    const prevClearAlpha = renderer.getClearAlpha();
    const prevClearColor = renderer.getClearColor(this._color).clone();

    renderer.autoClear = true;
    renderer.setRenderTarget(this.renderTarget);
    renderer.setClearColor(this._clearColor, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.autoClear = prevAutoClear;

    this.needsRender = false;
  }

  dispose() {
    for (const mesh of Object.values(this.meshes)) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    if (this.envSourceTexture) {
      this.envSourceTexture.dispose();
      this.envSourceTexture = null;
    }
    if (this.pmremRenderTarget) {
      this.pmremRenderTarget.dispose();
      this.pmremRenderTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
    if (this.localProbeRenderTarget) {
      this.localProbeRenderTarget.dispose();
      this.localProbeRenderTarget = null;
    }
    this.renderTarget.dispose();
  }
}
