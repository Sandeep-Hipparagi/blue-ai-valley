import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { LOOP_LENGTH, getValleyHeight } from '../terrain/ValleyTerrain';

const MOTES_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uCameraZ;
uniform float uLoopLength;
uniform float uPixelRatio;
uniform float uAudioPulse;

attribute float aScale;
attribute float aPhase;
attribute float aSpeed;
attribute float aColorMix;

varying float vAlpha;
varying float vColorMix;

void main() {
  vec3 pos = position;

  // Seamless modulo wrap along -Z around camera
  float wrapAhead = uLoopLength - 30.0;
  float relZ = pos.z - uCameraZ;
  float wrappedRelZ = mod(relZ + wrapAhead, uLoopLength) - wrapAhead;
  pos.z = uCameraZ + wrappedRelZ;

  // Slow upward buoyant drift with gentle harmonic sway across the hills
  float drift = mod(uTime * aSpeed + aPhase * 8.0, 7.5);
  pos.y += drift;
  pos.x += sin(uTime * 0.45 + aPhase * 6.2831) * 0.85;
  pos.z += cos(uTime * 0.38 + aPhase * 4.17) * 0.75;

  // Fade softly at start & end of vertical rise cycle
  float cycleFade = smoothstep(0.0, 1.2, drift) * (1.0 - smoothstep(5.5, 7.5, drift));

  vec4 mvPos = viewMatrix * vec4(pos, 1.0);
  float dist = max(-mvPos.z, 1.0);

  // Subtle twinkle + audio reactivity
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.6 + aSpeed * 2.0) + aPhase * 19.0);
  float distFade = smoothstep(2.0, 8.0, dist) * (1.0 - smoothstep(85.0, 165.0, dist));

  vAlpha = cycleFade * twinkle * distFade * (0.72 + uAudioPulse * 0.45);
  vColorMix = aColorMix;

  float size = aScale * (1.0 + uAudioPulse * 0.35) * uPixelRatio * (110.0 / dist);
  gl_PointSize = clamp(size, 1.5, 22.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const MOTES_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying float vAlpha;
varying float vColorMix;

uniform vec3 uHorizonIce;
uniform vec3 uSoftSky;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;

  float core = exp(-r * r * 5.5);
  float halo = smoothstep(1.0, 0.0, r) * 0.38;
  float strength = core + halo;

  vec3 col = mix(uSoftSky, uHorizonIce, vColorMix) * (1.15 + core * 0.45);
  gl_FragColor = vec4(col, strength * vAlpha);
  #include <colorspace_fragment>
}
`;

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class PollenMotes {
  public readonly points: THREE.Points;
  private readonly material: THREE.ShaderMaterial;

  constructor(count = 720) {
    const rand = seededRandom(20260417);
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colorMix = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Uniform Z distribution over LOOP_LENGTH so GPU wrap maintains steady density forever
      const z = -rand() * LOOP_LENGTH;
      const spreadX = 32.0;
      const x = (rand() * 2 - 1) * spreadX;
      const groundY = getValleyHeight(x, z);
      const y = groundY + 0.35 + rand() * 4.5;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      scales[i] = 0.85 + rand() * 1.65;
      phases[i] = rand();
      speeds[i] = 0.14 + rand() * 0.28;
      colorMix[i] = rand();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: MOTES_VERTEX_SHADER,
      fragmentShader: MOTES_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uCameraZ: { value: 0 },
        uLoopLength: { value: LOOP_LENGTH },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uAudioPulse: { value: 0 },
        uHorizonIce: { value: new THREE.Color(PALETTE.sky.horizonIce) },
        uSoftSky: { value: new THREE.Color(PALETTE.sky.softSky) },
      },
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'LuminousPollenMotes';
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }

  public update(elapsedTime: number, cameraZ: number, pixelRatio: number, audioPulse = 0): void {
    this.material.uniforms.uTime.value = elapsedTime;
    this.material.uniforms.uCameraZ.value = cameraZ;
    this.material.uniforms.uPixelRatio.value = pixelRatio;
    this.material.uniforms.uAudioPulse.value = audioPulse;
  }

  public dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
