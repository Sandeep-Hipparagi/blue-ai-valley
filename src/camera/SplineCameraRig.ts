import * as THREE from 'three';
import { LOOP_LENGTH, getValleyCenterX, getValleyHeight } from '../terrain/ValleyTerrain';

export interface SplineCameraState {
  /** Unbounded cumulative loop progress (e.g. 2.4 = 2.4 full valley loops) */
  totalProgress: number;
  /** Normalized periodic progress in [0, 1) */
  progress: number;
  velocity: number;
  speed: number;
}

/**
 * Strictly periodic, infinite-loop spline camera rig.
 * - Longitudinal Z advances unboundedly (`z = -totalProgress * LOOP_LENGTH`).
 * - Lateral X and elevation Y are driven by closed CatmullRomCurve3 loops sampled over LOOP_LENGTH,
 *   guaranteeing C1/C2 continuity across every 0.999 -> 0.001 loop wrap with zero jump or flicker.
 */
export class SplineCameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly closedLateralCurve: THREE.CatmullRomCurve3;
  public readonly closedLookCurve: THREE.CatmullRomCurve3;

  private targetProgress = 0;
  private currentProgress = 0;
  private progressVelocity = 0;

  private pointerTargetX = 0;
  private pointerTargetY = 0;
  private pointerSmoothX = 0;
  private pointerSmoothY = 0;

  private hoverBoost = 0;
  private hoverTarget = 0;
  private ctaSurge = 0;

  private touchLastY: number | null = null;
  private baseFov = 48;
  private portraitLift = 0;
  private readonly minClearance = 3.2;
  private readonly lookAheadDist = 72.0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly tmpCurvePt = new THREE.Vector3();
  private readonly tmpLookPt = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    // Build closed periodic curves for lateral X and smoothed height Y across 16 samples of LOOP_LENGTH
    const sampleCount = 16;
    const lateralPts: THREE.Vector3[] = [];
    const lookPts: THREE.Vector3[] = [];

    for (let i = 0; i < sampleCount; i++) {
      const u = i / sampleCount;
      const z = -u * LOOP_LENGTH;
      const x = getValleyCenterX(z);
      const y = getValleyHeight(x, z) + 4.4;
      lateralPts.push(new THREE.Vector3(x, y, 0));

      const lz = z - this.lookAheadDist;
      const lx = getValleyCenterX(lz) * 0.72;
      const ly = getValleyHeight(lx, lz) + 3.6;
      lookPts.push(new THREE.Vector3(lx, ly, 0));
    }

    // closed = true guarantees identical position & tangent at u=0 and u=1
    this.closedLateralCurve = new THREE.CatmullRomCurve3(lateralPts, true, 'catmullrom', 0.5);
    this.closedLookCurve = new THREE.CatmullRomCurve3(lookPts, true, 'catmullrom', 0.5);

    this.bindInputs();
    this.setAspect(camera.aspect || 1440 / 900);
    this.applyPose(0, 0);
  }

  /**
   * Adapts vertical FOV and subtle horizon framing to the current viewport aspect ratio
   * so portrait phones retain flanking wildflower hillsides and ultrawide avoids distortion.
   */
  public setAspect(aspect: number): void {
    const safeAspect = Math.max(0.35, Math.min(3.5, aspect || 1.6));
    if (safeAspect < 1.0) {
      const halfRefRad = THREE.MathUtils.degToRad(48 * 0.5);
      const adaptedRad = Math.atan(Math.tan(halfRefRad) / Math.pow(safeAspect, 0.52));
      this.baseFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(adaptedRad * 2), 48, 70);
      this.portraitLift = THREE.MathUtils.clamp((1.0 - safeAspect) * 1.35, 0, 0.75);
    } else if (safeAspect > 2.05) {
      this.baseFov = THREE.MathUtils.clamp(48 - (safeAspect - 2.05) * 3.5, 43, 48);
      this.portraitLift = 0;
    } else {
      this.baseFov = 48;
      this.portraitLift = 0;
    }
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  private bindInputs(): void {
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
  }

  private onWheel = (e: WheelEvent): void => {
    if (document.body.dataset.harnessModalOpen === 'true') return;
    // Unbounded forward/backward scrolling across infinite valley loops
    this.targetProgress += e.deltaY * 0.00032;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (document.body.dataset.harnessModalOpen === 'true') return;
    if (e.touches.length > 0) {
      this.touchLastY = e.touches[0].clientY;
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (document.body.dataset.harnessModalOpen === 'true') return;
    if (e.touches.length > 0 && this.touchLastY !== null) {
      const dy = this.touchLastY - e.touches[0].clientY;
      this.touchLastY = e.touches[0].clientY;
      this.targetProgress += dy * 0.0011;
    }
  };

  private onTouchEnd = (): void => {
    this.touchLastY = null;
  };

  private onPointerMove = (e: PointerEvent): void => {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    this.pointerTargetX = (e.clientX / w) * 2 - 1;
    this.pointerTargetY = (e.clientY / h) * 2 - 1;
  };

  public setHoverAnticipation(active: boolean): void {
    this.hoverTarget = active ? 1 : 0;
  }

  public triggerCtaDive(): void {
    // Smooth continuous surge forward along the endless valley loop
    this.targetProgress += 0.55;
    this.ctaSurge = 1.0;
  }

  public setProgress(progress: number): void {
    this.targetProgress = progress;
  }

  public update(dt: number, elapsedTime: number): SplineCameraState {
    const safeDt = Math.min(dt, 0.05);

    // Gentle continuous idle forward glide down the endless valley (paused lightly on CTA hover)
    const idleRate = (1.0 - this.hoverBoost * 0.75) * 0.0042;
    this.targetProgress += idleRate * safeDt;
    this.ctaSurge = Math.max(0, this.ctaSurge - safeDt * 0.55);

    // Critically damped spring for unbounded progress (zero wrap clamping discontinuity)
    const omega = 5.4;
    const diff = this.currentProgress - this.targetProgress;
    const accel = -omega * omega * diff - 2 * omega * this.progressVelocity;
    this.progressVelocity += accel * safeDt;
    this.currentProgress += this.progressVelocity * safeDt;

    // Smooth pointer parallax
    const pRate = Math.min(1, safeDt * 6.5);
    this.pointerSmoothX += (this.pointerTargetX - this.pointerSmoothX) * pRate;
    this.pointerSmoothY += (this.pointerTargetY - this.pointerSmoothY) * pRate;

    // Smooth hover anticipation
    this.hoverBoost += (this.hoverTarget - this.hoverBoost) * Math.min(1, safeDt * 5.0);

    this.applyPose(elapsedTime, this.hoverBoost);

    const wrappedU = ((this.currentProgress % 1) + 1) % 1;
    return {
      totalProgress: this.currentProgress,
      progress: wrappedU,
      velocity: this.progressVelocity,
      speed: Math.abs(this.progressVelocity) * LOOP_LENGTH,
    };
  }

  private applyPose(elapsedTime: number, hoverBoost: number): void {
    const u = ((this.currentProgress % 1) + 1) % 1;
    const worldZ = -this.currentProgress * LOOP_LENGTH;

    this.closedLateralCurve.getPointAt(u, this.tmpCurvePt);
    this.closedLookCurve.getPointAt(u, this.tmpLookPt);

    this.tmpPos.set(this.tmpCurvePt.x, this.tmpCurvePt.y + this.portraitLift, worldZ);
    this.tmpLook.set(
      this.tmpLookPt.x,
      this.tmpLookPt.y + this.portraitLift * 0.45,
      worldZ - this.lookAheadDist
    );

    // Organic idle breathing / floating motion
    const breathY = Math.sin(elapsedTime * 0.65) * 0.14 + Math.cos(elapsedTime * 0.37) * 0.06;
    const breathX = Math.cos(elapsedTime * 0.42) * 0.16;
    const breathZ = Math.sin(elapsedTime * 0.55) * 0.1;

    this.tmpPos.x += breathX;
    this.tmpPos.y += breathY;
    this.tmpPos.z += breathZ - hoverBoost * 1.1;

    // Subtle pointer-driven lateral & vertical parallax
    this.tmpForward.subVectors(this.tmpLook, this.tmpPos).normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.tmpUp).normalize();

    this.tmpPos.addScaledVector(this.tmpRight, this.pointerSmoothX * 0.72);
    this.tmpPos.y += -this.pointerSmoothY * 0.35;

    // Guarantee safe clearance above periodic terrain heightfield at all times
    const terrainY = getValleyHeight(this.tmpPos.x, this.tmpPos.z);
    if (this.tmpPos.y < terrainY + this.minClearance) {
      this.tmpPos.y = terrainY + this.minClearance;
    }

    // Parallax look-at offset
    this.tmpLook.addScaledVector(this.tmpRight, this.pointerSmoothX * 4.2);
    this.tmpLook.y += -this.pointerSmoothY * 2.1 + Math.sin(elapsedTime * 0.5) * 0.1;

    this.camera.position.copy(this.tmpPos);
    this.camera.lookAt(this.tmpLook);
    this.camera.rotateZ(-this.pointerSmoothX * 0.012);

    const targetFov = this.baseFov - hoverBoost * 2.4 - this.ctaSurge * 1.5;
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
  }

  public dispose(): void {
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
    window.removeEventListener('pointermove', this.onPointerMove);
  }
}
