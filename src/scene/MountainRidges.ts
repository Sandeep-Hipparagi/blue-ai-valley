import * as THREE from 'three';
import { PALETTE } from '../config/palette';

const RIDGE_VERTEX_SHADER = /* glsl */ `
varying float vElevation;
varying float vDist;
varying vec3 vWorldPos;
varying vec3 vNormalDir;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vElevation = position.y;
  vNormalDir = normalize(mat3(modelMatrix) * normal);
  vec4 mvPos = viewMatrix * worldPosition;
  vDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

const RIDGE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying float vElevation;
varying float vDist;
varying vec3 vWorldPos;
varying vec3 vNormalDir;

uniform float uLayerFactor;
uniform float uMaxHeight;
uniform vec3 uShadowTint;
uniform vec3 uMidTint;
uniform vec3 uCrestTint;
uniform vec3 uMistColor;
uniform vec3 uHorizonIce;
uniform vec3 uSunDir;

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  float hNorm = clamp(vElevation / max(uMaxHeight, 1.0), 0.0, 1.0);
  vec3 normalDir = normalize(vNormalDir);
  vec3 sunDir = normalize(uSunDir);

  float sunLight = clamp(dot(normalDir, sunDir) * 0.5 + 0.5, 0.0, 1.0);
  float rim = pow(clamp(1.0 - max(normalDir.z, 0.0), 0.0, 1.0), 2.2) * smoothstep(0.35, 1.0, hNorm);

  vec3 baseCol = mix(uShadowTint, uMidTint, smoothstep(0.12, 0.78, hNorm));
  baseCol = mix(baseCol, uCrestTint, sunLight * 0.34 * smoothstep(0.4, 1.0, hNorm));
  baseCol += uHorizonIce * rim * (0.24 * (1.0 - uLayerFactor * 0.45));

  // Progressive aerial perspective haze synchronized with terrain horizon mist
  float lowMist = 1.0 - smoothstep(0.0, 0.58, hNorm);
  float horizAngle = abs(vWorldPos.x) / max(vDist, 1.0);
  float centerMist = exp(-horizAngle * 3.2);
  float distFog = clamp(smoothstep(540.0, 1780.0, vDist) * 0.48 + uLayerFactor * 0.50, 0.24, 0.88);

  vec3 aerialColor = mix(uMistColor, uHorizonIce, clamp(0.38 + centerMist * 0.58 + lowMist * 0.20, 0.0, 1.0));
  vec3 finalColor = mix(baseCol, aerialColor, clamp(distFog + lowMist * 0.34, 0.0, 0.95));

  finalColor += (ign(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = vec4(finalColor, 1.0);
  #include <colorspace_fragment>
}
`;

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function smoothRidgeFbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;

  for (let i = 0; i < octaves; i++) {
    // Smooth organic mountain profile (gentle rolling peaks without jagged sharp diagonals)
    const n = valueNoise2D(x * freq, y * freq);
    const billow = 1.0 - Math.abs(n * 2.0 - 1.0);
    const smoothed = billow * billow * (0.65 + 0.35 * n);
    sum += smoothed * amp;
    freq *= 2.04;
    amp *= 0.48;
  }
  return sum;
}

interface RidgeLayerSpec {
  zOffset: number;
  width: number;
  depth: number;
  baseY: number;
  maxHeight: number;
  saddleHalfWidth: number;
  seedOffset: number;
  layerFactor: number;
}

// Far-field horizon mountain layers positioned 680..1580 units beyond the active loop
const FAR_RIDGE_LAYERS: RidgeLayerSpec[] = [
  {
    zOffset: -680,
    width: 2400,
    depth: 220,
    baseY: -22,
    maxHeight: 132,
    saddleHalfWidth: 230,
    seedOffset: 11.4,
    layerFactor: 0.14,
  },
  {
    zOffset: -940,
    width: 3000,
    depth: 260,
    baseY: -18,
    maxHeight: 175,
    saddleHalfWidth: 270,
    seedOffset: 29.7,
    layerFactor: 0.38,
  },
  {
    zOffset: -1240,
    width: 3600,
    depth: 300,
    baseY: -14,
    maxHeight: 225,
    saddleHalfWidth: 320,
    seedOffset: 53.1,
    layerFactor: 0.65,
  },
  {
    zOffset: -1580,
    width: 4400,
    depth: 360,
    baseY: -10,
    maxHeight: 280,
    saddleHalfWidth: 380,
    seedOffset: 84.9,
    layerFactor: 0.9,
  },
];

/**
 * Far-field horizon mountain ring decoupled from the endless valley loop.
 * Locked horizontally/longitudinally to the camera so the hills remain miles away on the horizon forever.
 */
export class MountainRidges {
  public readonly group = new THREE.Group();
  private readonly meshes: THREE.Mesh[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];

  constructor() {
    this.group.name = 'FarFieldHorizonMountains';

    FAR_RIDGE_LAYERS.forEach((spec, idx) => {
      // High segment count (280x28) for silky-smooth organic horizon silhouettes
      const segX = 280;
      const segZ = 28;
      const geo = new THREE.PlaneGeometry(spec.width, spec.depth, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);

        const zNorm = (vz + spec.depth * 0.5) / spec.depth;
        const crestEnvelope = Math.sin(zNorm * Math.PI);

        // Wide, gentle central valley saddle keeping sky behind "Creative innovation" completely clear
        const absX = Math.abs(vx);
        const t = Math.min(1, absX / spec.saddleHalfWidth);
        const smoothSaddle = t * t * (3 - 2 * t);
        const corridorFloor = 0.14 + 0.86 * Math.pow(smoothSaddle, 1.5);

        const ridgeNoise = smoothRidgeFbm(
          vx * 0.0026 + spec.seedOffset,
          vz * 0.0038 + spec.seedOffset * 0.6,
          5
        );
        const broadMass = valueNoise2D(vx * 0.0012 - spec.seedOffset, spec.seedOffset * 0.3);

        const height =
          crestEnvelope *
          corridorFloor *
          spec.maxHeight *
          (0.36 + 0.64 * ridgeNoise * (0.72 + 0.4 * broadMass));

        pos.setY(i, height);
      }

      geo.computeVertexNormals();

      const mat = new THREE.ShaderMaterial({
        vertexShader: RIDGE_VERTEX_SHADER,
        fragmentShader: RIDGE_FRAGMENT_SHADER,
        fog: false,
        uniforms: {
          uLayerFactor: { value: spec.layerFactor },
          uMaxHeight: { value: spec.maxHeight },
          uShadowTint: {
            value: new THREE.Color(PALETTE.sky.upperRoyal).lerp(
              new THREE.Color(PALETTE.sky.midElectric),
              0.25 + spec.layerFactor * 0.45
            ),
          },
          uMidTint: {
            value: new THREE.Color(PALETTE.sky.midElectric).lerp(
              new THREE.Color(PALETTE.sky.lowerAzure),
              0.3 + spec.layerFactor * 0.5
            ),
          },
          uCrestTint: { value: new THREE.Color(PALETTE.sky.softSky) },
          uMistColor: { value: new THREE.Color(PALETTE.sky.softSky) },
          uHorizonIce: { value: new THREE.Color(PALETTE.sky.horizonIce) },
          uSunDir: { value: new THREE.Vector3(0.08, 0.22, -1.0).normalize() },
        },
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, spec.baseY, spec.zOffset);
      mesh.frustumCulled = false;
      mesh.name = `FarHorizonRidgeLayer_${idx}`;
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.materials.push(mat);
    });
  }

  public update(camera: THREE.Camera): void {
    // Camera-locked endless horizon anchor with tiny 0.03 lateral parallax feel
    this.group.position.set(camera.position.x * 0.97, 0, camera.position.z);
  }

  public dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
    }
    for (const mat of this.materials) {
      mat.dispose();
    }
  }
}
