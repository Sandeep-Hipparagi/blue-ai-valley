import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PALETTE } from '../config/palette';

const BOKEH_DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uNear: { value: 0.5 },
    uFar: { value: 3500.0 },
    uFocusNear: { value: 19.5 },
    uNearRange: { value: 13.5 },
    uFocusFar: { value: 90.0 },
    uFarRange: { value: 420.0 },
    uMaxBlur: { value: 9.5 },
    uSampleCount: { value: 22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusNear;
    uniform float uNearRange;
    uniform float uFocusFar;
    uniform float uFarRange;
    uniform float uMaxBlur;
    uniform int uSampleCount;

    varying vec2 vUv;

    const float GOLDEN_ANGLE = 2.39996323;

    float getLinearDepth(vec2 uv) {
      float fragCoordZ = texture2D(tDepth, uv).x;
      float viewZ = (uNear * uFar) / ((uFar - uNear) * fragCoordZ - uFar);
      return -viewZ;
    }

    float computeCoC(float depth) {
      float nearCoc = clamp((uFocusNear - depth) / max(uNearRange, 0.001), 0.0, 1.0);
      nearCoc = smoothstep(0.0, 1.0, nearCoc);
      // Keep distant mountains gently atmospheric without blurring out ridge silhouettes
      float farCoc = clamp((depth - uFocusFar) / max(uFarRange, 0.001), 0.0, 1.0) * 0.22;
      return max(nearCoc, farCoc);
    }

    void main() {
      vec4 centerCol = texture2D(tColor, vUv);
      float centerDepth = getLinearDepth(vUv);
      float centerCoc = computeCoC(centerDepth);

      if (centerCoc < 0.015 || uSampleCount <= 1) {
        gl_FragColor = centerCol;
        return;
      }

      vec2 texel = 1.0 / uResolution;
      float radius = centerCoc * uMaxBlur;

      vec3 accum = centerCol.rgb;
      float totalWeight = 1.0;

      for (int i = 1; i < 24; i++) {
        if (i >= uSampleCount) break;
        float fi = float(i);
        float rNorm = sqrt(fi / float(uSampleCount));
        float theta = fi * GOLDEN_ANGLE;
        vec2 offset = vec2(cos(theta), sin(theta)) * rNorm * radius * texel;
        vec2 sampleUv = clamp(vUv + offset, 0.001, 0.999);

        vec3 sCol = texture2D(tColor, sampleUv).rgb;
        float sDepth = getLinearDepth(sampleUv);
        float sCoc = computeCoC(sDepth);

        // Prevent sharp background pixels from bleeding harshly over close foreground bokeh
        float depthWeight = sDepth < centerDepth ? 1.0 : clamp(sCoc + 0.35, 0.35, 1.0);
        // Optical highlight boost for luminous blue/ice foreground bokeh discs
        float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
        float bokehHighlight = 1.0 + luma * luma * centerCoc * 1.85;
        float w = depthWeight * bokehHighlight;

        accum += sCol * w;
        totalWeight += w;
      }

      gl_FragColor = vec4(accum / totalWeight, centerCol.a);
    }
  `,
};

const VIGNETTE_GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignetteColor: { value: new THREE.Color(PALETTE.sky.zenithDeep) },
    uVignetteStrength: { value: 0.30 },
    uGrainAmount: { value: 0.011 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uVignetteColor;
    uniform float uVignetteStrength;
    uniform float uGrainAmount;

    varying vec2 vUv;

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);

      // Subtle #03195b tinted vignette at extreme frame corners to cradle typography
      vec2 centered = (vUv - 0.5) * vec2(1.0, 0.92);
      float dist = length(centered) * 1.414;
      float vig = smoothstep(0.62, 1.38, dist) * uVignetteStrength;
      vec3 col = mix(texel.rgb, uVignetteColor * 0.42, vig);

      // Micro-dithered subtle film grain to prevent gradient banding
      float grain = ign(gl_FragCoord.xy + fract(uTime * 17.3) * 128.0) - 0.5;
      col += grain * uGrainAmount;

      gl_FragColor = vec4(max(col, vec3(0.0)), texel.a);
    }
  `,
};

export type QualityTier = 0 | 1 | 2;

export class ValleyPostProcessing {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private sceneTarget: THREE.WebGLRenderTarget;
  private composer: EffectComposer;
  private bokehPass: ShaderPass;
  private bloomPass: UnrealBloomPass;
  private vignettePass: ShaderPass;
  private outputPass: OutputPass;

  private qualityTier: QualityTier = 0;
  private width = 1440;
  private height = 900;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.width = width;
    this.height = height;

    const dpr = renderer.getPixelRatio();
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));

    const depthTexture = new THREE.DepthTexture(pw, ph);
    depthTexture.type = THREE.UnsignedIntType;

    this.sceneTarget = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      depthTexture,
    });

    const composerTarget = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.composer = new EffectComposer(renderer, composerTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    this.bokehPass = new ShaderPass(BOKEH_DOF_SHADER);
    this.bokehPass.uniforms.tColor.value = this.sceneTarget.texture;
    this.bokehPass.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this.bokehPass.uniforms.uResolution.value.set(pw, ph);
    this.bokehPass.uniforms.uNear.value = camera.near;
    this.bokehPass.uniforms.uFar.value = camera.far;
    this.composer.addPass(this.bokehPass);

    // Selective subtle bloom: high threshold (~0.85), low intensity (~0.32), wide soft radius
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.32,
      0.65,
      0.85
    );
    this.composer.addPass(this.bloomPass);

    this.vignettePass = new ShaderPass(VIGNETTE_GRAIN_SHADER);
    this.composer.addPass(this.vignettePass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  public getQualityTier(): QualityTier {
    return this.qualityTier;
  }

  public setQualityTier(tier: QualityTier): void {
    if (this.qualityTier === tier) return;
    this.qualityTier = tier;

    const baseDpr = window.devicePixelRatio || 1;
    const nextDpr =
      tier === 0 ? Math.min(baseDpr, 2) : tier === 1 ? Math.min(baseDpr, 1.5) : 1.0;

    this.renderer.setPixelRatio(nextDpr);
    this.bokehPass.uniforms.uSampleCount.value = tier === 0 ? 22 : tier === 1 ? 12 : 6;
    this.bloomPass.enabled = tier < 2;
    this.setSize(this.width, this.height);
  }

  public setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const dpr = this.renderer.getPixelRatio();
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));

    this.sceneTarget.setSize(pw, ph);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.bokehPass.uniforms.uResolution.value.set(pw, ph);
    this.bokehPass.uniforms.uNear.value = this.camera.near;
    this.bokehPass.uniforms.uFar.value = this.camera.far;
    this.bloomPass.resolution.set(width, height);
  }

  public render(dt: number, elapsedTime: number): void {
    this.vignettePass.uniforms.uTime.value = elapsedTime;

    // 1. Render main scene once into HDR + DepthTexture target
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);

    // 2. Run Bokeh DoF -> Selective Bloom -> Vignette/Grain -> ACES/sRGB OutputPass
    this.composer.render(dt);
  }

  public dispose(): void {
    this.sceneTarget.depthTexture?.dispose();
    this.sceneTarget.dispose();
    this.bokehPass.dispose();
    this.bloomPass.dispose();
    this.vignettePass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
