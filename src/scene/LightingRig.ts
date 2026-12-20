import * as THREE from 'three';
import { PALETTE } from '../config/palette';

export interface LightingRigHandles {
  hemisphereLight: THREE.HemisphereLight;
  horizonDirectionalLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  dispose: () => void;
}

export function configureRendererColorAndFog(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): void {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(PALETTE.sky.zenithDeep), 1);

  scene.fog = new THREE.FogExp2(PALETTE.sky.softSky, 0.0052);
}

export function createLightingRig(scene: THREE.Scene): LightingRigHandles {
  // Sky-to-ground ambient bounce: soft sky blue overhead, deep mossy shadow below
  const hemisphereLight = new THREE.HemisphereLight(
    PALETTE.sky.softSky,
    PALETTE.foliage.foliageShadow,
    0.95
  );
  hemisphereLight.position.set(0, 60, 0);
  scene.add(hemisphereLight);

  // Cool horizon-aligned directional light casting crisp rim highlights across petals & slopes
  const horizonDirectionalLight = new THREE.DirectionalLight(PALETTE.sky.horizonIce, 1.45);
  horizonDirectionalLight.position.set(12, 22, -95);
  scene.add(horizonDirectionalLight);

  // Subtle azure upper-front fill so foreground botanical details stay legible
  const fillLight = new THREE.DirectionalLight(PALETTE.sky.lowerAzure, 0.45);
  fillLight.position.set(-18, 28, 36);
  scene.add(fillLight);

  // Deep royal-blue ambient fill
  const ambientLight = new THREE.AmbientLight(PALETTE.sky.upperRoyal, 0.35);
  scene.add(ambientLight);

  return {
    hemisphereLight,
    horizonDirectionalLight,
    fillLight,
    ambientLight,
    dispose: () => {
      scene.remove(hemisphereLight);
      scene.remove(horizonDirectionalLight);
      scene.remove(fillLight);
      scene.remove(ambientLight);
    },
  };
}
