import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { LOOP_LENGTH } from '../terrain/ValleyTerrain';

export interface WindUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uCameraZ: THREE.IUniform<number>;
  uLoopLength: THREE.IUniform<number>;
  uWindStrength: THREE.IUniform<number>;
  uPointerWorld: THREE.IUniform<THREE.Vector3>;
  uPointerActive: THREE.IUniform<number>;
  uFoliageShadow: THREE.IUniform<THREE.Color>;
  uFoliageHighlight: THREE.IUniform<THREE.Color>;
  uHorizonIce: THREE.IUniform<THREE.Color>;
  uSoftSky: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
}

const WIND_VERTEX_SHADER = /* glsl */ `
attribute float aHeightRatio;
attribute float aPartType;
attribute float aPhase;
attribute vec3 aInstanceTint;

uniform float uTime;
uniform float uCameraZ;
uniform float uLoopLength;
uniform float uWindStrength;
uniform vec3 uPointerWorld;
uniform float uPointerActive;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vHeightRatio;
varying float vPartType;
varying float vPhase;
varying vec3 vTint;
varying float vDist;
varying float vPointerGlow;

// Fast 2D wave field for rolling meadow gusts
float gustNoise(vec2 p) {
  float a = sin(p.x * 0.85 + p.y * 0.42);
  float b = cos(p.x * 0.37 - p.y * 0.91);
  float c = sin((p.x + p.y) * 0.63 + 1.7);
  return (a + b * 0.75 + c * 0.5) / 2.25;
}

void main() {
  vec4 localPos = vec4(position, 1.0);
  vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec4 worldPos = instanceMatrix * localPos;

  // Seamless GPU modulo wrap along -Z around camera so flora streams endlessly
  // Active span: [-230.0, +30.0] relative to uCameraZ (exact multiple of uLoopLength)
  float wrapAhead = uLoopLength - 30.0;
  float relZ = worldBase.z - uCameraZ;
  float wrappedRelZ = mod(relZ + wrapAhead, uLoopLength) - wrapAhead;
  float zShift = wrappedRelZ - relZ;
  worldBase.z += zShift;
  worldPos.z += zShift;

  // Root-locked quadratic bend factor (0 at soil, 1 at flower head/blade tip)
  float bend = aHeightRatio * aHeightRatio;

  // Traveling wind waves across the valley floor & slopes
  vec2 gustCoord = worldBase.xz * 0.14 - vec2(uTime * 0.85, uTime * 0.55);
  float gust = gustNoise(gustCoord) * 0.65 + gustNoise(gustCoord * 2.1 + 4.3) * 0.35;
  float microFlutter = sin(uTime * (2.6 + aPhase * 1.4) + worldBase.x * 0.9 + worldBase.z * 0.7) * 0.22;

  float swayAmt = (0.16 + 0.26 * gust + microFlutter * 0.18) * uWindStrength * bend;
  worldPos.x += swayAmt * 1.15;
  worldPos.z += swayAmt * 0.65;
  worldPos.y -= abs(swayAmt) * 0.18 * bend;

  // Subtle pointer/cursor wind-ripple parting near hovered valley region
  float pDist = length(worldBase.xz - uPointerWorld.xz);
  float pRadius = 6.5;
  float pInfluence = (1.0 - smoothstep(0.0, pRadius, pDist)) * uPointerActive;
  if (pInfluence > 0.001) {
    vec2 away = worldBase.xz - uPointerWorld.xz;
    float len = max(length(away), 0.05);
    vec2 dir2 = away / len;
    float rippleWave = 0.75 + 0.25 * sin(pDist * 1.8 - uTime * 6.0);
    worldPos.xz += dir2 * pInfluence * bend * 0.85 * rippleWave;
    worldPos.y -= pInfluence * bend * 0.22;
  }

  vPointerGlow = pInfluence;
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(instanceMatrix) * normal);
  vHeightRatio = aHeightRatio;
  vPartType = aPartType;
  vPhase = aPhase;
  vTint = aInstanceTint;

  vec4 mvPos = viewMatrix * worldPos;
  vDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

const WIND_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vHeightRatio;
varying float vPartType;
varying float vPhase;
varying vec3 vTint;
varying float vDist;
varying float vPointerGlow;

uniform vec3 uFoliageShadow;
uniform vec3 uFoliageHighlight;
uniform vec3 uHorizonIce;
uniform vec3 uSoftSky;
uniform vec3 uSunDir;

void main() {
  vec3 n = normalize(vWorldNormal);
  if (!gl_FrontFacing) {
    n = -n;
  }

  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  vec3 sunDir = normalize(uSunDir);

  float ndotl = clamp(dot(n, sunDir) * 0.55 + 0.45, 0.0, 1.0);
  float skyFacing = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);

  float backLight = pow(clamp(dot(-viewDir, sunDir), 0.0, 1.0), 2.8);
  float rimFresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);

  vec3 col;
  if (vPartType < 0.5) {
    vec3 rootCol = uFoliageShadow * 0.85;
    vec3 tipCol = mix(vTint, uFoliageHighlight, 0.25 * skyFacing);
    col = mix(rootCol, tipCol, smoothstep(0.05, 0.92, vHeightRatio));
    col *= (0.62 + 0.48 * ndotl);
    col += uHorizonIce * (backLight * 0.14 + rimFresnel * 0.08) * smoothstep(0.45, 1.0, vHeightRatio);
  } else if (vPartType < 1.5) {
    vec3 petalBase = vTint;
    vec3 petalTip = mix(petalBase, uHorizonIce, 0.14 * smoothstep(0.45, 1.0, vHeightRatio));
    col = petalTip * (0.58 + 0.44 * ndotl + 0.12 * skyFacing);

    float sss = backLight * 0.24 + rimFresnel * 0.16;
    col += mix(uSoftSky, uHorizonIce, 0.55) * sss;
    col += uHorizonIce * vPointerGlow * 0.25;
  } else {
    col = mix(uSoftSky, uHorizonIce, 0.72) * (0.95 + 0.20 * backLight);
  }

  // Distance haze synchronized with ValleyTerrain so far loop boundary dissolves softly into mist
  float fogAmt = 1.0 - exp(-pow(max(vDist - 40.0, 0.0) * 0.0064, 1.35));
  float horizAngle = abs(vWorldPos.x) / max(vDist, 1.0);
  float centerMist = exp(-horizAngle * 3.2) * smoothstep(32.0, 190.0, vDist);
  vec3 fogColor = mix(uSoftSky, uHorizonIce, clamp(0.38 + centerMist * 0.60, 0.0, 1.0));

  col = mix(col, fogColor, clamp(fogAmt, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createSharedWindUniforms(): WindUniforms {
  return {
    uTime: { value: 0 },
    uCameraZ: { value: 0 },
    uLoopLength: { value: LOOP_LENGTH },
    uWindStrength: { value: 1.0 },
    uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
    uPointerActive: { value: 0 },
    uFoliageShadow: { value: new THREE.Color(PALETTE.foliage.foliageShadow) },
    uFoliageHighlight: { value: new THREE.Color(PALETTE.foliage.foliageHighlight) },
    uHorizonIce: { value: new THREE.Color(PALETTE.sky.horizonIce) },
    uSoftSky: { value: new THREE.Color(PALETTE.sky.softSky) },
    uSunDir: { value: new THREE.Vector3(0.08, 0.22, -1.0).normalize() },
  };
}

export function createBotanicalMaterial(uniforms: WindUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: WIND_VERTEX_SHADER,
    fragmentShader: WIND_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    fog: false,
    uniforms,
  });
}
