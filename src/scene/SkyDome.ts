import * as THREE from 'three';
import { PALETTE } from '../config/palette';

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldPosition;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vWorldPosition;

uniform float uTime;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uZenithDeep;
uniform vec3 uUpperRoyal;
uniform vec3 uMidElectric;
uniform vec3 uLowerAzure;
uniform vec3 uSoftSky;
uniform vec3 uHorizonIce;

// Interleaved Gradient Noise for band-free 8-bit dithering
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    value += amp * valueNoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec3 dir = normalize(vWorldPosition - uCameraPos);
  float elev = clamp(dir.y, -0.25, 1.0);

  // Multi-stop vertical gradient matching master tokens:
  // Map camera-visible elevation smoothly so zenithDeep crowns the upper viewport
  // while keeping exact atmospheric transitions from horizonIce -> softSky -> lowerAzure -> midElectric -> upperRoyal -> zenithDeep
  float skyElev = elev >= 0.0 ? clamp(pow(elev, 0.72) * 1.48, 0.0, 1.0) : elev;
  vec3 col = uHorizonIce;
  col = mix(col, uSoftSky,    smoothstep(0.04, 0.16, skyElev));
  col = mix(col, uLowerAzure, smoothstep(0.14, 0.34, skyElev));
  col = mix(col, uMidElectric,smoothstep(0.32, 0.52, skyElev));
  col = mix(col, uUpperRoyal, smoothstep(0.48, 0.70, skyElev));
  col = mix(col, uZenithDeep, smoothstep(0.62, 0.92, skyElev));

  // Below horizon gently deepens so no bright leak occurs beneath terrain
  if (elev < 0.0) {
    float below = smoothstep(0.0, -0.22, elev);
    col = mix(col, uUpperRoyal * 0.65, below);
  }

  // Luminous valley-center azimuth scatter concentrated near central trough (-Z)
  vec3 sunDir = normalize(uSunDir);
  float centerAzimuth = max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
  float horizonBand = exp(-abs(elev - 0.025) * 9.5);
  float centralGlow = pow(centerAzimuth, 2.8) * horizonBand;
  col = mix(col, uHorizonIce * 1.08, centralGlow * 0.68);

  // Subtle upper-horizon atmospheric halo
  float wideBloom = pow(centerAzimuth, 1.4) * exp(-max(elev, 0.0) * 4.2);
  col += uSoftSky * wideBloom * 0.16;

  // Animated 2D FBM wispy cloud streaks in mid/lower sky
  if (elev > 0.01) {
    vec2 skyUv = dir.xz / (elev + 0.22);
    vec2 drift = vec2(uTime * 0.012, uTime * 0.005);
    float n1 = fbm(skyUv * vec2(0.42, 0.95) + drift);
    float n2 = fbm(skyUv * vec2(0.85, 1.75) - drift * 0.7 + vec2(n1 * 0.8));
    float wisp = smoothstep(0.48, 0.82, n1 * 0.55 + n2 * 0.45);
    float cloudMask = smoothstep(0.02, 0.14, elev) * (1.0 - smoothstep(0.28, 0.60, elev));
    vec3 cloudColor = mix(uSoftSky, uHorizonIce, 0.65);
    col = mix(col, cloudColor, wisp * cloudMask * 0.22);
  }

  // Faint high-altitude atmospheric starlight / shimmer specks
  if (elev > 0.34) {
    vec2 starCell = floor(dir.xz / (dir.y + 0.1) * 185.0);
    vec2 starLocal = fract(dir.xz / (dir.y + 0.1) * 185.0) - 0.5;
    float rnd = hash21(starCell);
    if (rnd > 0.986) {
      float d = length(starLocal);
      float twinkle = 0.55 + 0.45 * sin(uTime * (1.4 + rnd * 3.0) + rnd * 62.8);
      float star = smoothstep(0.24, 0.0, d) * twinkle;
      float altMask = smoothstep(0.34, 0.68, elev);
      col += uHorizonIce * star * altMask * 0.52;
    }
  }

  // Subtle screen-space IGN dithering to eliminate gradient banding
  float dither = (ign(gl_FragCoord.xy) - 0.5) / 255.0;
  col += dither;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export class SkyDome {
  public readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    const geometry = new THREE.SphereGeometry(2600, 64, 48);
    this.material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uCameraPos: { value: new THREE.Vector3() },
        uSunDir: { value: new THREE.Vector3(0.0, 0.06, -1.0).normalize() },
        uZenithDeep: { value: new THREE.Color(PALETTE.sky.zenithDeep) },
        uUpperRoyal: { value: new THREE.Color(PALETTE.sky.upperRoyal) },
        uMidElectric: { value: new THREE.Color(PALETTE.sky.midElectric) },
        uLowerAzure: { value: new THREE.Color(PALETTE.sky.lowerAzure) },
        uSoftSky: { value: new THREE.Color(PALETTE.sky.softSky) },
        uHorizonIce: { value: new THREE.Color(PALETTE.sky.horizonIce) },
      },
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'ProceduralSkyDome';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  public update(elapsedTime: number, camera: THREE.Camera): void {
    this.material.uniforms.uTime.value = elapsedTime;
    this.material.uniforms.uCameraPos.value.copy(camera.position);
    this.mesh.position.copy(camera.position);
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
