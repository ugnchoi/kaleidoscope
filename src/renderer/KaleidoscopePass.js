import * as THREE from "three";
import vertexShader from "../shaders/kaleidoscope.vert.glsl?raw";
import fragmentShader from "../shaders/kaleidoscope.frag.glsl?raw";

export class KaleidoscopePass {
  constructor(renderer, initialUniforms = {}) {
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.uniforms = {
      uSource: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uSectors: { value: 6 },
      uRotation: { value: 0 },
      uZoom: { value: 1 },
      uPan: { value: new THREE.Vector2(0, 0) },
      uRadius: { value: 0.98 },
      uVignetteStrength: { value: 0.12 },
      uLensDistortion: { value: 0.12 },
      uDiffusionBlur: { value: 0.15 },
      uExposure: { value: 1.18 },
      uGamma: { value: 2.2 },
      uBloomStrength: { value: 0.35 },
      uChromaticAberration: { value: 0.0015 },
      uSparkleIntensity: { value: 0.3 },
      uSparkleThreshold: { value: 0.5 },
      uEdgeColor: { value: new THREE.Color(0.97, 0.97, 0.97) },
      ...initialUniforms
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader
    });

    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene.add(this.mesh);
  }

  setSourceTexture(texture) {
    this.uniforms.uSource.value = texture;
  }

  setSize(width, height) {
    this.uniforms.uResolution.value.set(width, height);
  }

  render(timeSeconds) {
    this.uniforms.uTime.value = timeSeconds;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
