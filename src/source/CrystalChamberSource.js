import * as THREE from "three";

const MAX_INSTANCES = 1600;
const DEFAULT_RT_SIZE = 1024;

const COLOR_PRESETS = {
  vibrant: ["#22d3ee", "#f97316", "#e879f9", "#22c55e", "#fde047"],
  cool: ["#60a5fa", "#22d3ee", "#a78bfa", "#2dd4bf", "#c4b5fd"],
  warm: ["#fb7185", "#f97316", "#f59e0b", "#f43f5e", "#fca5a5"],
  mono: ["#f8fafc", "#e2e8f0", "#cbd5e1", "#94a3b8", "#64748b"]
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

    this.paletteName = "vibrant";
    this.palette = COLOR_PRESETS[this.paletteName].map((c) => new THREE.Color(c));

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

    this.familyCounts = {
      bead: 0,
      diamond: 0,
      shard: 0
    };

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.addLighting();
    this.createMeshes();
    this.reseed();
    this.needsRender = true;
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

    for (const material of Object.values(this.materials)) {
      material.transmission = this.materialControls.transmission;
      material.ior = this.materialControls.ior;
      material.thickness = this.materialControls.thickness;
      material.roughness = this.materialControls.roughness;
      material.needsUpdate = true;
    }
    this.needsRender = true;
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
    for (const material of Object.values(this.materials)) {
      material.envMapIntensity = this.lightingControls.envIntensity;
      material.needsUpdate = true;
    }
    this.updateBackgroundColor();
    this.needsRender = true;
  }

  setColorPreset(name) {
    const next = COLOR_PRESETS[name] ? name : "vibrant";
    this.paletteName = next;
    this.palette = COLOR_PRESETS[next].map((c) => new THREE.Color(c));
    this.shuffleColors();
  }

  shuffleColors() {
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
  }

  render(renderer) {
    if (!this.needsRender) {
      return;
    }
    this.ensureEnvironment(renderer);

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
    this.renderTarget.dispose();
  }
}
