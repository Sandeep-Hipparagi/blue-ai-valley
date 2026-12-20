import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { LOOP_LENGTH, getValleyCenterX, getValleyHeight } from '../terrain/ValleyTerrain';

const MIST_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
varying float vDist;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec4 mvPos = viewMatrix * worldPos;
  vDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

const MIST_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec2 vUv;
varying float vDist;

uniform float uTime;
uniform float uSeed;
uniform float uOpacity;
uniform vec3 uMistColor;
uniform vec3 uSoftSky;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 41.3);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(11.3, 5.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 centered = (vUv - 0.5) * vec2(2.0, 2.0);
  float radial = exp(-dot(centered * vec2(0.95, 1.35), centered * vec2(0.95, 1.35)) * 2.1);

  vec2 uvDrift = vUv * vec2(2.6, 1.4) + vec2(uTime * 0.025 + uSeed, -uTime * 0.008);
  float wisp = fbm(uvDrift);
  float alpha = radial * smoothstep(0.22, 0.85, wisp) * uOpacity;

  // Fade gently near camera and far boundary so wrapping never pops
  float nearFade = smoothstep(14.0, 36.0, vDist);
  float farFade = 1.0 - smoothstep(185.0, 240.0, vDist);
  alpha *= nearFade * farFade;

  if (alpha < 0.003) discard;

  vec3 col = mix(uSoftSky, uMistColor, 0.72 + wisp * 0.28);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

export class ValleyMist {
  public readonly group = new THREE.Group();
  private readonly materials: THREE.ShaderMaterial[] = [];
  private readonly meshes: THREE.Mesh[] = [];
  private readonly basePositions: THREE.Vector3[] = [];
  private readonly phases: number[] = [];

  constructor() {
    this.group.name = 'ValleyMistLayer';

    // Periodically spaced mist ribbons across one full LOOP_LENGTH
    const ribbonCount = 7;
    const sharedGeo = new THREE.PlaneGeometry(1, 1);

    for (let idx = 0; idx < ribbonCount; idx++) {
      const baseZ = -((idx + 0.5) / ribbonCount) * LOOP_LENGTH;
      const xOffset = Math.sin(idx * 2.1) * 4.2;
      const cx = getValleyCenterX(baseZ) + xOffset;
      const groundY = getValleyHeight(cx, baseZ);
      const width = 46 + (idx % 3) * 14;
      const height = 9.0 + (idx % 3) * 2.5;
      const opacity = 0.22 + (idx % 3) * 0.05;

      const mat = new THREE.ShaderMaterial({
        vertexShader: MIST_VERTEX_SHADER,
        fragmentShader: MIST_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: idx * 3.71 },
          uOpacity: { value: opacity },
          uMistColor: { value: new THREE.Color(PALETTE.sky.horizonIce) },
          uSoftSky: { value: new THREE.Color(PALETTE.sky.softSky) },
        },
      });

      const mesh = new THREE.Mesh(sharedGeo, mat);
      mesh.scale.set(width, height, 1);
      const pos = new THREE.Vector3(cx, groundY + height * 0.32, baseZ);
      mesh.position.copy(pos);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;

      this.group.add(mesh);
      this.meshes.push(mesh);
      this.materials.push(mat);
      this.basePositions.push(pos);
      this.phases.push(idx * 1.37);
    }
  }

  public update(elapsedTime: number, cameraZ: number): void {
    const wrapAhead = LOOP_LENGTH - 25;
    for (let i = 0; i < this.meshes.length; i++) {
      this.materials[i].uniforms.uTime.value = elapsedTime;
      const base = this.basePositions[i];
      const phase = this.phases[i];

      // Wrap ribbon Z seamlessly around camera Z in exact multiples of LOOP_LENGTH
      const relZ = base.z - cameraZ;
      const wrappedRelZ = (((relZ + wrapAhead) % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH - wrapAhead;

      this.meshes[i].position.x = base.x + Math.sin(elapsedTime * 0.14 + phase) * 2.4;
      this.meshes[i].position.y = base.y + Math.cos(elapsedTime * 0.18 + phase) * 0.35;
      this.meshes[i].position.z = cameraZ + wrappedRelZ;
    }
  }

  public dispose(): void {
    if (this.meshes.length > 0) {
      this.meshes[0].geometry.dispose();
    }
    for (const mat of this.materials) {
      mat.dispose();
    }
  }
}
