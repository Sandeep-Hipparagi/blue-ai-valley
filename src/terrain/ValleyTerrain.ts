import * as THREE from 'three';
import { PALETTE } from '../config/palette';

/**
 * Master loop length along the forward valley axis (-Z).
 * All terrain contours, centerlines, and procedural scatter wrap seamlessly over this period.
 */
export const LOOP_LENGTH = 260;
const NOISE_RADIUS = 18.0;

// ---------------------------------------------------------------------------
// Deterministic 3D Simplex Noise (for strictly periodic longitudinal Z sampling)
// ---------------------------------------------------------------------------
const F3 = 1 / 3;
const G3 = 1 / 6;

const GRAD3: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
];

function hash3(ix: number, iy: number, iz: number): number {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return (((h ^ (h >> 16)) >>> 0) % 12) | 0;
}

export function simplex3D(xin: number, yin: number, zin: number): number {
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);
  const z0 = zin - (k - t);

  let i1 = 0,
    j1 = 0,
    k1 = 0;
  let i2 = 0,
    j2 = 0,
    k2 = 0;

  if (x0 >= y0) {
    if (y0 >= z0) {
      i1 = 1;
      i2 = 1;
      j2 = 1;
    } else if (x0 >= z0) {
      i1 = 1;
      i2 = 1;
      k2 = 1;
    } else {
      k1 = 1;
      i2 = 1;
      k2 = 1;
    }
  } else {
    if (y0 < z0) {
      k1 = 1;
      j2 = 1;
      k2 = 1;
    } else if (x0 < z0) {
      j1 = 1;
      j2 = 1;
      k2 = 1;
    } else {
      j1 = 1;
      i2 = 1;
      j2 = 1;
    }
  }

  const x1 = x0 - i1 + G3;
  const y1 = y0 - j1 + G3;
  const z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3;
  const y2 = y0 - j2 + 2 * G3;
  const z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3;
  const y3 = y0 - 1 + 3 * G3;
  const z3 = z0 - 1 + 3 * G3;

  const corners: Array<[number, number, number, number]> = [
    [x0, y0, z0, hash3(i, j, k)],
    [x1, y1, z1, hash3(i + i1, j + j1, k + k1)],
    [x2, y2, z2, hash3(i + i2, j + j2, k + k2)],
    [x3, y3, z3, hash3(i + 1, j + 1, k + 1)],
  ];

  let n = 0;
  for (const [cx, cy, cz, gi] of corners) {
    let t0 = 0.6 - cx * cx - cy * cy - cz * cz;
    if (t0 > 0) {
      t0 *= t0;
      const g = GRAD3[gi];
      n += t0 * t0 * (g[0] * cx + g[1] * cy + g[2] * cz);
    }
  }
  return 32 * n;
}

export function fbm3D(x: number, y: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * simplex3D(x * freq, y * freq, z * freq);
    freq *= 2.03;
    amp *= 0.48;
  }
  return value;
}

/**
 * Periodic 2D FBM over (x, z) by projecting z onto a circle in 3D noise space.
 * Guarantees fbmPeriodic(x, z) === fbmPeriodic(x, z + k * LOOP_LENGTH).
 */
export function fbmPeriodic(x: number, z: number, freq = 0.025, octaves = 4, seed = 0): number {
  const theta = (z / LOOP_LENGTH) * Math.PI * 2;
  const nz1 = Math.cos(theta) * NOISE_RADIUS;
  const nz2 = Math.sin(theta) * NOISE_RADIUS;
  return fbm3D((x + seed * 17.3) * freq, nz1 * freq, nz2 * freq + seed * 3.1, octaves);
}

/**
 * Strictly periodic valley centerline X as a function of world Z.
 */
export function getValleyCenterX(z: number): number {
  const theta = (z / LOOP_LENGTH) * Math.PI * 2;
  return Math.sin(theta) * 4.6 + Math.sin(theta * 2 + 1.15) * 2.2;
}

/**
 * Deterministic, strictly periodic valley heightfield over LOOP_LENGTH.
 * Guarantees C1 continuity across every loop wrap boundary:
 * getValleyHeight(x, z) === getValleyHeight(x, z + LOOP_LENGTH).
 */
export function getValleyHeight(x: number, z: number): number {
  const theta = (z / LOOP_LENGTH) * Math.PI * 2;
  const centerX = getValleyCenterX(z);
  const dx = x - centerX;
  const absDx = Math.abs(dx);

  // Analytical U-shaped valley trough with gentle flanking hillsides
  // Keeps central sky behind hero words clear while framing viewport edges cleanly
  const halfWidth = 24.5;
  const u = Math.min(absDx / halfWidth, 2.15);
  const uWall = Math.pow(u, 1.8);
  const outerShoulder = Math.max(0, u - 0.9);
  const hillside = uWall * 4.9 + outerShoulder * outerShoulder * 1.15;

  // Periodic gentle longitudinal floor undulation (zero linear ramp so it loops seamlessly)
  const floorRoll = Math.cos(theta) * 0.72 + Math.sin(theta * 2 + 0.6) * 0.42;

  // Strictly periodic 3D noise projected onto a circle of radius NOISE_RADIUS
  const macroNoise = fbmPeriodic(x, z, 0.024, 4, 1.7);
  const mesoNoise = fbmPeriodic(x, z, 0.068, 3, -4.3);
  const microUndulation = fbmPeriodic(x, z, 0.16, 1, 9.1) * 0.22;

  const hillMask = 0.24 + 0.76 * Math.min(1.0, absDx / 11.0);
  const relief = (macroNoise * 2.6 + mesoNoise * 0.85) * hillMask + microUndulation;

  return floorRoll + hillside + relief;
}

/**
 * Computes the periodic terrain surface normal at (x, z) via central finite differences.
 */
export function getValleyNormal(
  x: number,
  z: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const eps = 0.35;
  const hL = getValleyHeight(x - eps, z);
  const hR = getValleyHeight(x + eps, z);
  const hD = getValleyHeight(x, z - eps);
  const hU = getValleyHeight(x, z + eps);
  return target.set(hL - hR, 2 * eps, hD - hU).normalize();
}

const TERRAIN_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vDist;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPos = viewMatrix * worldPosition;
  vDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

const TERRAIN_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vDist;

uniform vec3 uFoliageShadow;
uniform vec3 uFoliageMid;
uniform vec3 uFoliageHighlight;
uniform vec3 uHorizonIce;
uniform vec3 uSoftSky;
uniform vec3 uSunDir;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec3 n = normalize(vWorldNormal);
  vec3 sunDir = normalize(uSunDir);

  float mossPatch = noise2(vWorldPos.xz * 0.14) * 0.65 + noise2(vWorldPos.xz * 0.45) * 0.35;
  vec3 baseGreen = mix(uFoliageShadow, uFoliageMid, smoothstep(0.25, 0.80, mossPatch));

  float ndotl = clamp(dot(n, sunDir) * 0.5 + 0.5, 0.0, 1.0);
  float crest = smoothstep(0.45, 0.92, ndotl) * smoothstep(2.0, 12.0, vWorldPos.y);
  baseGreen = mix(baseGreen, uFoliageHighlight, crest * 0.55);

  float troughAo = smoothstep(-2.0, 12.0, abs(vWorldPos.x));
  baseGreen *= mix(0.68, 1.0, troughAo);

  // Smooth distance haze dissolving far edge of looping valley into unified horizon mist
  float fogAmt = 1.0 - exp(-pow(max(vDist - 40.0, 0.0) * 0.0064, 1.35));
  float horizAngle = abs(vWorldPos.x) / max(vDist, 1.0);
  float centerMist = exp(-horizAngle * 3.2) * smoothstep(32.0, 190.0, vDist);
  vec3 fogColor = mix(uSoftSky, uHorizonIce, clamp(0.38 + centerMist * 0.60, 0.0, 1.0));

  vec3 col = mix(baseGreen, fogColor, clamp(fogAmt, 0.0, 1.0));
  col += (ign(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Endless 4-chunk seamless valley ring sharing 1 periodic geometry and 1 material.
 */
export class ValleyTerrain {
  public readonly group = new THREE.Group();
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly chunks: THREE.Mesh[] = [];

  constructor() {
    this.group.name = 'EndlessValleyTerrainRing';

    const width = 180;
    const depth = LOOP_LENGTH;
    const segX = 160;
    const segZ = 180;

    this.geometry = new THREE.PlaneGeometry(width, depth, segX, segZ);
    this.geometry.rotateX(-Math.PI / 2);

    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getValleyHeight(vx, vz));
    }
    this.geometry.computeVertexNormals();

    this.material = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERTEX_SHADER,
      fragmentShader: TERRAIN_FRAGMENT_SHADER,
      fog: false,
      uniforms: {
        uFoliageShadow: { value: new THREE.Color(PALETTE.foliage.foliageShadow) },
        uFoliageMid: { value: new THREE.Color(PALETTE.foliage.foliageMid) },
        uFoliageHighlight: { value: new THREE.Color(PALETTE.foliage.foliageHighlight) },
        uHorizonIce: { value: new THREE.Color(PALETTE.sky.horizonIce) },
        uSoftSky: { value: new THREE.Color(PALETTE.sky.softSky) },
        uSunDir: { value: new THREE.Vector3(0.08, 0.22, -1.0).normalize() },
      },
    });

    // 4 linked chunks spanning > 2.5 * LOOP_LENGTH ahead of the camera
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.name = `ValleyTerrainChunk_${i}`;
      mesh.frustumCulled = false;
      this.chunks.push(mesh);
      this.group.add(mesh);
    }

    this.update(0);
  }

  public update(cameraZ: number): void {
    const baseIndex = Math.floor((-cameraZ + LOOP_LENGTH * 0.5) / LOOP_LENGTH);
    // Chunk 0 sits slightly behind/under camera, Chunks 1..3 tile seamlessly far forward (-Z)
    for (let i = 0; i < this.chunks.length; i++) {
      const chunkIdx = baseIndex - 1 + i;
      this.chunks[i].position.set(0, 0, -chunkIdx * LOOP_LENGTH);
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
