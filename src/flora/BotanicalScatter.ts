import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import {
  LOOP_LENGTH,
  fbmPeriodic,
  getValleyCenterX,
  getValleyHeight,
  getValleyNormal,
} from '../terrain/ValleyTerrain';
import { createBotanicalMaterial, createSharedWindUniforms, WindUniforms } from './WindShader';

interface GeometryBuilderState {
  positions: number[];
  normals: number[];
  heightRatios: number[];
  partTypes: number[];
  indices: number[];
}

function createBuilderState(): GeometryBuilderState {
  return {
    positions: [],
    normals: [],
    heightRatios: [],
    partTypes: [],
    indices: [],
  };
}

function finalizeGeometry(state: GeometryBuilderState): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(state.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(state.normals, 3));
  geo.setAttribute('aHeightRatio', new THREE.Float32BufferAttribute(state.heightRatios, 1));
  geo.setAttribute('aPartType', new THREE.Float32BufferAttribute(state.partTypes, 1));
  geo.setIndex(state.indices);
  geo.computeVertexNormals();
  return geo;
}

function pushTriangle(
  state: GeometryBuilderState,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  hA: number,
  hB: number,
  hC: number,
  partType: number
): void {
  const base = state.positions.length / 3;
  const edge1 = new THREE.Vector3().subVectors(b, a);
  const edge2 = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

  for (const [v, h] of [
    [a, hA],
    [b, hB],
    [c, hC],
  ] as const) {
    state.positions.push(v.x, v.y, v.z);
    state.normals.push(n.x, n.y, n.z);
    state.heightRatios.push(h);
    state.partTypes.push(partType);
  }
  state.indices.push(base, base + 1, base + 2);
}

/**
 * Layer A Geometry: A lush 3-blade arched grass/undergrowth tuft.
 */
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const state = createBuilderState();
  const bladeCount = 3;
  const segments = 3;

  for (let b = 0; b < bladeCount; b++) {
    const yaw = (b / bladeCount) * Math.PI * 2 + (b === 1 ? 0.35 : -0.2);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const height = 0.72 + (b % 2) * 0.24;
    const baseHalfW = 0.055;
    const lean = 0.22 + (b === 0 ? 0.08 : 0.0);

    const leftPts: THREE.Vector3[] = [];
    const rightPts: THREE.Vector3[] = [];
    const ratios: number[] = [];

    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const w = baseHalfW * (1.0 - t * 0.85);
      const y = t * height;
      const out = t * t * lean;

      const lx = -w;
      const rx = w;
      const pL = new THREE.Vector3(lx * cosY - out * sinY, y, lx * sinY + out * cosY);
      const pR = new THREE.Vector3(rx * cosY - out * sinY, y, rx * sinY + out * cosY);
      leftPts.push(pL);
      rightPts.push(pR);
      ratios.push(t);
    }

    for (let s = 0; s < segments; s++) {
      if (s === segments - 1) {
        const tip = new THREE.Vector3()
          .addVectors(leftPts[s + 1], rightPts[s + 1])
          .multiplyScalar(0.5);
        pushTriangle(state, leftPts[s], rightPts[s], tip, ratios[s], ratios[s], 1.0, 0.0);
      } else {
        pushTriangle(
          state,
          leftPts[s],
          rightPts[s],
          rightPts[s + 1],
          ratios[s],
          ratios[s],
          ratios[s + 1],
          0.0
        );
        pushTriangle(
          state,
          leftPts[s],
          rightPts[s + 1],
          leftPts[s + 1],
          ratios[s],
          ratios[s + 1],
          ratios[s + 1],
          0.0
        );
      }
    }
  }

  return finalizeGeometry(state);
}

/**
 * Layer B Geometry: 5-Petal Meadow Wildflower.
 */
function buildWildflowerGeometry(): THREE.BufferGeometry {
  const state = createBuilderState();
  const stemHeight = 0.85;

  const rBottom = 0.018;
  const rTop = 0.011;
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    const a1 = ((i + 1) / 3) * Math.PI * 2;
    const b0 = new THREE.Vector3(Math.cos(a0) * rBottom, 0, Math.sin(a0) * rBottom);
    const b1 = new THREE.Vector3(Math.cos(a1) * rBottom, 0, Math.sin(a1) * rBottom);
    const t0 = new THREE.Vector3(Math.cos(a0) * rTop, stemHeight, Math.sin(a0) * rTop);
    const t1 = new THREE.Vector3(Math.cos(a1) * rTop, stemHeight, Math.sin(a1) * rTop);
    pushTriangle(state, b0, b1, t1, 0.0, 0.0, 0.9, 0.0);
    pushTriangle(state, b0, t1, t0, 0.0, 0.9, 0.9, 0.0);
  }

  for (let l = 0; l < 2; l++) {
    const angle = l * Math.PI + 0.4;
    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const root = new THREE.Vector3(0, 0.06, 0);
    const midL = root.clone().addScaledVector(dir, 0.14).addScaledVector(side, 0.05).add(new THREE.Vector3(0, 0.14, 0));
    const midR = root.clone().addScaledVector(dir, 0.14).addScaledVector(side, -0.05).add(new THREE.Vector3(0, 0.14, 0));
    const tip = root.clone().addScaledVector(dir, 0.3).add(new THREE.Vector3(0, 0.2, 0));
    pushTriangle(state, root, midL, midR, 0.08, 0.25, 0.25, 0.0);
    pushTriangle(state, midL, tip, midR, 0.25, 0.36, 0.25, 0.0);
  }

  const headOrigin = new THREE.Vector3(0, stemHeight, 0);
  const headTilt = new THREE.Euler(0.32, 0, 0);
  const petalCount = 5;

  for (let p = 0; p < petalCount; p++) {
    const a = (p / petalCount) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyEuler(headTilt);
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).applyEuler(headTilt);
    const up = new THREE.Vector3(0, 1, 0).applyEuler(headTilt);

    const pBase = headOrigin.clone().addScaledVector(dir, 0.015);
    const pMidL = headOrigin
      .clone()
      .addScaledVector(dir, 0.12)
      .addScaledVector(side, 0.072)
      .addScaledVector(up, 0.042);
    const pMidR = headOrigin
      .clone()
      .addScaledVector(dir, 0.12)
      .addScaledVector(side, -0.072)
      .addScaledVector(up, 0.042);
    const pTip = headOrigin
      .clone()
      .addScaledVector(dir, 0.215)
      .addScaledVector(up, 0.072);

    pushTriangle(state, pBase, pMidL, pMidR, 0.88, 0.96, 0.96, 1.0);
    pushTriangle(state, pMidL, pTip, pMidR, 0.96, 1.0, 0.96, 1.0);
  }

  const up = new THREE.Vector3(0, 1, 0).applyEuler(headTilt);
  const centerApex = headOrigin.clone().addScaledVector(up, 0.048);
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    const a1 = ((i + 1) / 3) * Math.PI * 2;
    const c0 = headOrigin
      .clone()
      .add(new THREE.Vector3(Math.cos(a0) * 0.036, 0.015, Math.sin(a0) * 0.036).applyEuler(headTilt));
    const c1 = headOrigin
      .clone()
      .add(new THREE.Vector3(Math.cos(a1) * 0.036, 0.015, Math.sin(a1) * 0.036).applyEuler(headTilt));
    pushTriangle(state, c0, c1, centerApex, 0.94, 0.94, 0.98, 2.0);
  }

  return finalizeGeometry(state);
}

/**
 * Layer C Geometry: Tall Lupine / Delphinium Spire.
 */
function buildLupineSpireGeometry(): THREE.BufferGeometry {
  const state = createBuilderState();
  const totalHeight = 1.85;

  const rBottom = 0.028;
  const rTop = 0.01;
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    const a1 = ((i + 1) / 3) * Math.PI * 2;
    const b0 = new THREE.Vector3(Math.cos(a0) * rBottom, 0, Math.sin(a0) * rBottom);
    const b1 = new THREE.Vector3(Math.cos(a1) * rBottom, 0, Math.sin(a1) * rBottom);
    const t0 = new THREE.Vector3(Math.cos(a0) * rTop, totalHeight * 0.95, Math.sin(a0) * rTop);
    const t1 = new THREE.Vector3(Math.cos(a1) * rTop, totalHeight * 0.95, Math.sin(a1) * rTop);
    pushTriangle(state, b0, b1, t1, 0.0, 0.0, 0.95, 0.0);
    pushTriangle(state, b0, t1, t0, 0.0, 0.95, 0.95, 0.0);
  }

  const floretCount = 14;
  for (let f = 0; f < floretCount; f++) {
    const t = f / (floretCount - 1);
    const y = 0.72 + t * 1.13;
    const hRatio = y / totalHeight;
    const angle = f * 2.39996;
    const taper = 1.0 - t * 0.62;

    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const stemAnchor = new THREE.Vector3(0, y, 0).addScaledVector(dir, 0.025);

    const w = 0.085 * taper;
    const len = 0.145 * taper;
    const hoodUp = 0.075 * taper;

    const left = stemAnchor.clone().addScaledVector(dir, len * 0.55).addScaledVector(side, w).add(new THREE.Vector3(0, hoodUp * 0.35, 0));
    const right = stemAnchor.clone().addScaledVector(dir, len * 0.55).addScaledVector(side, -w).add(new THREE.Vector3(0, hoodUp * 0.35, 0));
    const tip = stemAnchor.clone().addScaledVector(dir, len).add(new THREE.Vector3(0, hoodUp, 0));
    const lowerLip = stemAnchor.clone().addScaledVector(dir, len * 0.75).add(new THREE.Vector3(0, -hoodUp * 0.45, 0));

    pushTriangle(state, stemAnchor, left, tip, hRatio, Math.min(1, hRatio + 0.03), Math.min(1, hRatio + 0.05), 1.0);
    pushTriangle(state, stemAnchor, tip, right, hRatio, Math.min(1, hRatio + 0.05), Math.min(1, hRatio + 0.03), 1.0);
    pushTriangle(state, stemAnchor, lowerLip, left, hRatio, Math.min(1, hRatio + 0.02), Math.min(1, hRatio + 0.03), 1.0);
    pushTriangle(state, stemAnchor, right, lowerLip, hRatio, Math.min(1, hRatio + 0.03), Math.min(1, hRatio + 0.02), 1.0);
  }

  return finalizeGeometry(state);
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickWeightedColor(
  noiseVal: number,
  jitter: number,
  paletteEntries: ReadonlyArray<{ color: THREE.Color; weight: number }>
): THREE.Color {
  const t = Math.max(0, Math.min(0.9999, noiseVal * 0.78 + jitter * 0.22));
  let acc = 0;
  for (const entry of paletteEntries) {
    acc += entry.weight;
    if (t <= acc) return entry.color;
  }
  return paletteEntries[paletteEntries.length - 1].color;
}

export interface BotanicalScatterStats {
  grassCount: number;
  wildflowerCount: number;
  lupineCount: number;
  totalInstances: number;
}

/**
 * Endless-loop GPU-instanced botanical meadow.
 * Instances are scattered uniformly over [0, LOOP_LENGTH) using strictly periodic noise
 * and wrapped seamlessly in the vertex shader around the camera Z position.
 */
export class BotanicalScatter {
  public readonly group = new THREE.Group();
  public readonly uniforms: WindUniforms;
  public readonly stats: BotanicalScatterStats;

  private readonly grassMesh: THREE.InstancedMesh;
  private readonly wildflowerMesh: THREE.InstancedMesh;
  private readonly lupineMesh: THREE.InstancedMesh;
  private readonly material: THREE.ShaderMaterial;

  constructor(densityScale = 1.0) {
    this.group.name = 'BotanicalEcosystem';
    this.uniforms = createSharedWindUniforms();
    this.material = createBotanicalMaterial(this.uniforms);

    const grassCount = Math.round(40000 * densityScale);
    const wildflowerCount = Math.round(25000 * densityScale);
    const lupineCount = Math.round(2800 * densityScale);

    this.grassMesh = this.createGrassLayer(grassCount);
    this.wildflowerMesh = this.createWildflowerLayer(wildflowerCount);
    this.lupineMesh = this.createLupineLayer(lupineCount);

    this.group.add(this.grassMesh);
    this.group.add(this.wildflowerMesh);
    this.group.add(this.lupineMesh);

    this.stats = {
      grassCount,
      wildflowerCount,
      lupineCount,
      totalInstances: grassCount + wildflowerCount + lupineCount,
    };
  }

  private scatterPeriodicPositions(
    count: number,
    seed: number,
    filter: (x: number, z: number, slopeY: number, rand: () => number) => boolean
  ): Array<{ x: number; y: number; z: number; normal: THREE.Vector3 }> {
    const rand = seededRandom(seed);
    const out: Array<{ x: number; y: number; z: number; normal: THREE.Vector3 }> = [];
    const maxAttempts = count * 6;
    let attempts = 0;

    while (out.length < count && attempts < maxAttempts) {
      attempts++;

      // Uniformly distribute Z across one full LOOP_LENGTH period so GPU wrap produces even density everywhere
      const z = -rand() * LOOP_LENGTH;
      const cx = getValleyCenterX(z);
      const maxSpan = 42.0;
      const x = cx + (rand() * 2 - 1) * maxSpan;

      const normal = getValleyNormal(x, z);
      if (!filter(x, z, normal.y, rand)) continue;

      const y = getValleyHeight(x, z) - 0.03;
      out.push({ x, y, z, normal });
    }

    return out;
  }

  private populateMeshAttributes(
    geo: THREE.BufferGeometry,
    mesh: THREE.InstancedMesh,
    samples: Array<{ x: number; y: number; z: number; normal: THREE.Vector3 }>,
    rand: () => number,
    options: {
      scaleMin: number;
      scaleMax: number;
      normalAlign: number;
      tiltJitter: number;
      colorPicker: (x: number, z: number, r: number) => THREE.Color;
    }
  ): void {
    const count = samples.length;
    const tints = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const targetUp = new THREE.Vector3();
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const tiltQuat = new THREE.Quaternion();
    const tiltEuler = new THREE.Euler();

    for (let i = 0; i < count; i++) {
      const s = samples[i];
      dummy.position.set(s.x, s.y, s.z);

      targetUp.lerpVectors(up, s.normal, options.normalAlign).normalize();
      alignQuat.setFromUnitVectors(up, targetUp);
      yawQuat.setFromAxisAngle(up, rand() * Math.PI * 2);
      tiltEuler.set(
        (rand() - 0.5) * options.tiltJitter,
        0,
        (rand() - 0.5) * options.tiltJitter
      );
      tiltQuat.setFromEuler(tiltEuler);

      dummy.quaternion.copy(alignQuat).multiply(yawQuat).multiply(tiltQuat);

      const scaleBase = options.scaleMin + rand() * (options.scaleMax - options.scaleMin);
      const xzStretch = 0.85 + rand() * 0.3;
      dummy.scale.set(scaleBase * xzStretch, scaleBase, scaleBase * xzStretch);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const c = options.colorPicker(s.x, s.z, rand());
      tints[i * 3] = c.r;
      tints[i * 3 + 1] = c.g;
      tints[i * 3 + 2] = c.b;
      phases[i] = rand();
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;

    geo.setAttribute('aInstanceTint', new THREE.InstancedBufferAttribute(tints, 3));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  }

  private createGrassLayer(count: number): THREE.InstancedMesh {
    const geo = buildGrassTuftGeometry();
    const mesh = new THREE.InstancedMesh(geo, this.material, count);
    mesh.name = 'MeadowGrassLayer';
    mesh.frustumCulled = false;

    const foliagePalette = [
      { color: new THREE.Color(PALETTE.foliage.foliageShadow), weight: 0.34 },
      { color: new THREE.Color(PALETTE.foliage.foliageMid), weight: 0.44 },
      { color: new THREE.Color(PALETTE.foliage.foliageHighlight), weight: 0.22 },
    ];

    const samples = this.scatterPeriodicPositions(count, 104729, (x, z, slopeY, rand) => {
      if (slopeY < 0.45) return false;
      const density = 0.5 + 0.5 * fbmPeriodic(x, z, 0.055, 2, 1.0);
      return rand() < 0.5 + density * 0.5;
    });

    const rand = seededRandom(104743);
    this.populateMeshAttributes(geo, mesh, samples, rand, {
      scaleMin: 0.8,
      scaleMax: 1.75,
      normalAlign: 0.35,
      tiltJitter: 0.28,
      colorPicker: (x, z, r) => {
        const n = 0.5 + 0.5 * fbmPeriodic(x, z, 0.09, 2, 7.1);
        return pickWeightedColor(n, r, foliagePalette);
      },
    });

    return mesh;
  }

  private createWildflowerLayer(count: number): THREE.InstancedMesh {
    const geo = buildWildflowerGeometry();
    const mesh = new THREE.InstancedMesh(geo, this.material, count);
    mesh.name = 'BlueWildflowerLayer';
    mesh.frustumCulled = false;

    const bluePalette = [
      { color: new THREE.Color(PALETTE.sky.midElectric), weight: 0.2 },
      { color: new THREE.Color(PALETTE.sky.lowerAzure), weight: 0.3 },
      { color: new THREE.Color(PALETTE.sky.softSky), weight: 0.3 },
      { color: new THREE.Color(PALETTE.sky.horizonIce), weight: 0.2 },
    ];

    const samples = this.scatterPeriodicPositions(count, 309121, (x, z, slopeY, rand) => {
      if (slopeY < 0.52) return false;
      const driftMask = 0.5 + 0.5 * fbmPeriodic(x, z, 0.075, 3, -2.2);
      return rand() < 0.25 + Math.pow(driftMask, 1.3) * 0.75;
    });

    const rand = seededRandom(309137);
    this.populateMeshAttributes(geo, mesh, samples, rand, {
      scaleMin: 0.75,
      scaleMax: 1.55,
      normalAlign: 0.32,
      tiltJitter: 0.32,
      colorPicker: (x, z, r) => {
        const cluster = 0.5 + 0.5 * fbmPeriodic(x, z, 0.085, 3, 14.2);
        return pickWeightedColor(cluster, r, bluePalette);
      },
    });

    return mesh;
  }

  private createLupineLayer(count: number): THREE.InstancedMesh {
    const geo = buildLupineSpireGeometry();
    const mesh = new THREE.InstancedMesh(geo, this.material, count);
    mesh.name = 'TallBlueLupineLayer';
    mesh.frustumCulled = false;

    const lupinePalette = [
      { color: new THREE.Color(PALETTE.sky.upperRoyal), weight: 0.3 },
      { color: new THREE.Color(PALETTE.sky.midElectric), weight: 0.42 },
      { color: new THREE.Color(PALETTE.sky.lowerAzure), weight: 0.28 },
    ];

    const samples = this.scatterPeriodicPositions(count, 502841, (x, z, slopeY, rand) => {
      if (slopeY < 0.48) return false;
      const absDx = Math.abs(x - getValleyCenterX(z));
      const flankWeight = absDx > 6.0 ? 1.0 : absDx > 3.0 ? 0.55 : 0.14;
      const cluster = 0.5 + 0.5 * fbmPeriodic(x, z, 0.09, 2, 21.5);
      return rand() < flankWeight * (0.28 + cluster * 0.72);
    });

    const rand = seededRandom(502859);
    this.populateMeshAttributes(geo, mesh, samples, rand, {
      scaleMin: 0.8,
      scaleMax: 1.5,
      normalAlign: 0.16,
      tiltJitter: 0.16,
      colorPicker: (x, z, r) => {
        const cluster = 0.5 + 0.5 * fbmPeriodic(x, z, 0.07, 2, -5.1);
        return pickWeightedColor(cluster, r, lupinePalette);
      },
    });

    return mesh;
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.45, Math.min(1.0, scale));
    this.grassMesh.count = Math.round(this.stats.grassCount * clamped);
    this.wildflowerMesh.count = Math.round(this.stats.wildflowerCount * clamped);
    this.lupineMesh.count = Math.round(this.stats.lupineCount * clamped);
  }

  public update(
    elapsedTime: number,
    cameraZ: number,
    pointerWorld: THREE.Vector3,
    pointerActive: number
  ): void {
    this.uniforms.uTime.value = elapsedTime;
    this.uniforms.uCameraZ.value = cameraZ;
    this.uniforms.uPointerWorld.value.copy(pointerWorld);
    this.uniforms.uPointerActive.value += (pointerActive - this.uniforms.uPointerActive.value) * 0.08;
  }

  public dispose(): void {
    this.grassMesh.geometry.dispose();
    this.wildflowerMesh.geometry.dispose();
    this.lupineMesh.geometry.dispose();
    this.material.dispose();
  }
}
