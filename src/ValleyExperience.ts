import * as THREE from 'three';
import { SkyDome } from './scene/SkyDome';
import { MountainRidges } from './scene/MountainRidges';
import {
  configureRendererColorAndFog,
  createLightingRig,
  LightingRigHandles,
} from './scene/LightingRig';
import {
  ValleyTerrain,
  getValleyHeight,
  getValleyNormal,
} from './terrain/ValleyTerrain';
import { ValleyMist } from './scene/ValleyMist';
import { PollenMotes } from './scene/PollenMotes';
import { BotanicalScatter } from './flora/BotanicalScatter';
import { SplineCameraRig } from './camera/SplineCameraRig';
import { SpatialValleyAudio } from './audio/SpatialValleyAudio';
import { QualityTier, ValleyPostProcessing } from './postprocessing/ValleyPostProcessing';
import { HarnessPartnerOverlay } from './ui/HarnessPartnerOverlay';

export interface GladeyeExperienceCallbacks {
  onLoaded?: () => void;
  onIntroDone?: () => void;
}

export class ValleyExperience {
  private readonly container: HTMLElement;
  private readonly canvasContainer: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new THREE.Clock();

  private readonly skyDome: SkyDome;
  private readonly mountainRidges: MountainRidges;
  private readonly valleyTerrain: ValleyTerrain;
  private readonly valleyMist: ValleyMist;
  private readonly pollenMotes: PollenMotes;
  private readonly botanicalScatter: BotanicalScatter;
  private readonly cameraRig: SplineCameraRig;
  private readonly spatialAudio: SpatialValleyAudio;
  private readonly postProcessing: ValleyPostProcessing;
  private readonly lightingRig: LightingRigHandles;
  private readonly harnessOverlay: HarnessPartnerOverlay;

  private readonly pointerNdc = new THREE.Vector2(0, 0);
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerWorld = new THREE.Vector3(0, -100, 0);
  private pointerActive = 0;

  private audioButton: HTMLButtonElement | null = null;
  private audioBars: SVGLineElement[] = [];
  private stackObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private viewportWidth = 1440;
  private viewportHeight = 900;

  private rafId: number | null = null;
  private isDestroyed = false;
  private scrollCallback: ((progress: number) => void) | null = null;

  private frameCount = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private lowFpsTimer = 0;

  constructor(container: HTMLElement, callbacks: GladeyeExperienceCallbacks = {}) {
    this.container = container;

    const canvasTarget =
      container.querySelector<HTMLElement>('.js-canvas-container') ||
      document.querySelector<HTMLElement>('.js-canvas-container') ||
      container;
    this.canvasContainer = canvasTarget;

    const rect = canvasTarget.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth || 1440));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight || 900));
    this.viewportWidth = width;
    this.viewportHeight = height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Post-processing handles full-screen passes
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.computeTargetDpr(width, 0));
    this.renderer.setSize(width, height, false);

    canvasTarget.innerHTML = '';
    canvasTarget.prepend(this.renderer.domElement);
    document.documentElement.classList.add('homepage');

    this.scene = new THREE.Scene();
    configureRendererColorAndFog(this.renderer, this.scene);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 3500);
    this.cameraRig = new SplineCameraRig(this.camera);

    this.lightingRig = createLightingRig(this.scene);

    this.skyDome = new SkyDome();
    this.scene.add(this.skyDome.mesh);

    this.mountainRidges = new MountainRidges();
    this.scene.add(this.mountainRidges.group);

    this.valleyTerrain = new ValleyTerrain();
    this.scene.add(this.valleyTerrain.group);

    this.botanicalScatter = new BotanicalScatter(1.0);
    this.scene.add(this.botanicalScatter.group);

    this.valleyMist = new ValleyMist();
    this.scene.add(this.valleyMist.group);

    this.pollenMotes = new PollenMotes(620);
    this.scene.add(this.pollenMotes.points);

    this.postProcessing = new ValleyPostProcessing(
      this.renderer,
      this.scene,
      this.camera,
      width,
      height
    );

    this.spatialAudio = new SpatialValleyAudio();
    this.harnessOverlay = new HarnessPartnerOverlay();
    this.bindAudioButton();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('click', this.handleDocumentClick, true);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        this.applyViewportSize(w, h);
      });
      this.resizeObserver.observe(this.canvasContainer);
    }

    (window as unknown as Record<string, unknown>).__gladeyeDebug = {
      phase: 6,
      floraStats: this.botanicalScatter.stats,
      audioPlaying: () => this.spatialAudio.getIsPlaying(),
      toggleAudio: () => this.handleAudioToggle(),
      qualityTier: () => this.postProcessing.getQualityTier(),
      setQualityTier: (tier: QualityTier) => this.applyQualityTier(tier),
      setSplineProgress: (p: number) => this.cameraRig.setProgress(p),
      triggerCtaDive: () => this.cameraRig.triggerCtaDive(),
      getCameraState: () => ({
        position: this.camera.position.toArray(),
        terrainBelow: getValleyHeight(this.camera.position.x, this.camera.position.z),
        clearance:
          this.camera.position.y -
          getValleyHeight(this.camera.position.x, this.camera.position.z),
      }),
      sampleValley: (x: number, z: number) => ({
        height: getValleyHeight(x, z),
        normal: getValleyNormal(x, z).toArray(),
      }),
      getMetrics: () => ({
        fps: Math.round(this.currentFps),
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        dpr: this.renderer.getPixelRatio(),
        qualityTier: this.postProcessing.getQualityTier(),
      }),
    };

    (window as unknown as Record<string, unknown>).__valleySceneReady = true;
    window.dispatchEvent(new CustomEvent('valleySceneReady', { detail: this }));

    // Mount hero UI immediately beneath the opaque #03195b preloader curtain
    // so all coordinates settle before the curtain fades out (zero layout shift).
    callbacks.onIntroDone?.();

    const holdPreloader = window.location.search.includes('holdPreloader=1');
    if (!holdPreloader) {
      const fontsReady =
        document.fonts && typeof document.fonts.ready?.then === 'function'
          ? document.fonts.ready
          : Promise.resolve();
      const firstFrameReady = new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
      });
      void Promise.all([fontsReady, firstFrameReady]).then(() => {
        if (!this.isDestroyed) {
          callbacks.onLoaded?.();
        }
      });
    }

    // Clean up raw HTML tags in SSR/CSR hero h2 aria-label for screen readers
    requestAnimationFrame(() => {
      const heroH2 = document.querySelector<HTMLElement>('.FlowerValley_textContainer__PZdtA h2[aria-label]');
      const rawLabel = heroH2?.getAttribute('aria-label');
      if (heroH2 && rawLabel && rawLabel.includes('<')) {
        const cleaned = rawLabel.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        heroH2.setAttribute('aria-label', cleaned);
      }
    });

    this.startLoop();
  }

  private applyQualityTier(tier: QualityTier): void {
    this.postProcessing.setQualityTier(tier);
    const floraScale = tier === 0 ? 1.0 : tier === 1 ? 0.85 : 0.65;
    this.botanicalScatter.setDensityScale(floraScale);
  }

  private updateAdaptiveQuality(dt: number, elapsed: number): void {
    this.frameCount++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = this.frameCount / this.fpsAccum;
      this.frameCount = 0;
      this.fpsAccum = 0;

      if (elapsed > 2.5 && this.currentFps < 45) {
        this.lowFpsTimer += 0.5;
        if (this.lowFpsTimer >= 1.5) {
          const current = this.postProcessing.getQualityTier();
          if (current < 2) {
            this.applyQualityTier((current + 1) as QualityTier);
          }
          this.lowFpsTimer = 0;
        }
      } else {
        this.lowFpsTimer = Math.max(0, this.lowFpsTimer - 0.25);
      }
    }
  }

  private bindAudioButton(): void {
    const btn = document.getElementById('gladeye-audio-btn') as HTMLButtonElement | null;
    if (!btn) return;
    this.audioButton = btn;
    this.audioBars = Array.from(btn.querySelectorAll<SVGLineElement>('.audio-bar'));
    btn.addEventListener('click', this.onAudioBtnClick);
    this.syncAudioButtonState(false);

    // Mount audio toggle above "Explore our work" and partner harness footer cleanly below CTA
    const mountInBottomStack = (): boolean => {
      const stack = document.querySelector<HTMLElement>('.FlowerValleyText_cta__3mukC');
      if (stack) {
        if (btn.parentElement !== stack) {
          stack.prepend(btn);
        }
        this.harnessOverlay.mountIntoStack(stack);
        return true;
      }
      return false;
    };

    if (!mountInBottomStack()) {
      this.stackObserver = new MutationObserver(() => {
        if (mountInBottomStack()) {
          this.stackObserver?.disconnect();
          this.stackObserver = null;
        }
      });
      this.stackObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  private onAudioBtnClick = (e: MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    void this.handleAudioToggle();
  };

  private async handleAudioToggle(): Promise<void> {
    const playing = await this.spatialAudio.toggle();
    this.syncAudioButtonState(playing);
  }

  private syncAudioButtonState(playing: boolean): void {
    const btn = this.audioButton;
    if (!btn) return;
    btn.classList.toggle('is-playing', playing);
    btn.classList.toggle('is-paused', !playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute(
      'aria-label',
      playing ? 'Mute spatial valley audio' : 'Play spatial valley audio'
    );
    btn.setAttribute(
      'title',
      playing ? 'Mute spatial valley audio' : 'Play spatial valley audio'
    );
  }

  private handleDocumentClick = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const ctaAnchor = target.closest('a[href*="/work"], [data-valley-cta="true"]');
    if (ctaAnchor) {
      e.preventDefault();
      e.stopPropagation();
      this.cameraRig.triggerCtaDive();
    }
  };

  private computeTargetDpr(width: number, tier: QualityTier): number {
    const raw = window.devicePixelRatio || 1;
    const isMobile =
      width < 768 ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && width < 1024);
    const maxTier0 = isMobile ? 1.75 : 2;
    return tier === 0 ? Math.min(raw, maxTier0) : tier === 1 ? Math.min(raw, 1.5) : 1.0;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const w = this.viewportWidth || window.innerWidth || 1440;
    const h = this.viewportHeight || window.innerHeight || 900;
    this.pointerNdc.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const dir = this.raycaster.ray.direction;
    if (dir.y < -0.02) {
      const t = Math.min(38, Math.max(4, (this.camera.position.y - 1.0) / -dir.y));
      this.pointerWorld.copy(this.raycaster.ray.origin).addScaledVector(dir, t);
      this.pointerWorld.y = getValleyHeight(this.pointerWorld.x, this.pointerWorld.z);
      this.pointerActive = 1.0;
    } else {
      this.pointerActive = 0.0;
    }
  };

  private handleResize = (): void => {
    const rect = this.canvasContainer.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth || 1440));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight || 900));
    this.applyViewportSize(width, height);
  };

  private applyViewportSize(width: number, height: number): void {
    this.viewportWidth = width;
    this.viewportHeight = height;
    const tier = this.postProcessing.getQualityTier();
    const dpr = this.computeTargetDpr(width, tier);

    this.camera.aspect = width / height;
    this.cameraRig.setAspect(this.camera.aspect);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.postProcessing.setSize(width, height);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.isDestroyed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.elapsedTime;

      this.updateAdaptiveQuality(dt, elapsed);

      const camState = this.cameraRig.update(dt, elapsed);
      const camZ = this.camera.position.z;
      this.spatialAudio.update(this.camera, camState.speed, elapsed);

      const audioEnergy = this.spatialAudio.getEnergy();
      const bars = this.spatialAudio.getWaveformBars(elapsed);
      for (let i = 0; i < this.audioBars.length && i < 5; i++) {
        this.audioBars[i].style.transform = `scaleY(${bars[i].toFixed(3)})`;
      }

      this.skyDome.update(elapsed, this.camera);
      this.mountainRidges.update(this.camera);
      this.valleyTerrain.update(camZ);
      this.botanicalScatter.update(elapsed, camZ, this.pointerWorld, this.pointerActive);
      this.valleyMist.update(elapsed, camZ);
      this.pollenMotes.update(elapsed, camZ, this.renderer.getPixelRatio(), audioEnergy * 2.2);

      if (this.scrollCallback) {
        this.scrollCallback(camState.progress);
      }

      this.postProcessing.render(dt, elapsed);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public setScrollEventCallback(cb: (progress: number) => void): void {
    this.scrollCallback = cb;
    cb(0);
  }

  public startHoverTransition(): void {
    this.cameraRig.setHoverAnticipation(true);
  }

  public stopHoverTransition(): void {
    this.cameraRig.setHoverAnticipation(false);
  }

  public startExitTransition(): void {
    this.cameraRig.triggerCtaDive();
  }

  public stopExitTransition(): void {
    this.cameraRig.setProgress(0);
  }

  public getMuteState(): boolean {
    return !this.spatialAudio.getIsPlaying();
  }

  public destroy(): void {
    this.isDestroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audioButton?.removeEventListener('click', this.onAudioBtnClick);
    this.stackObserver?.disconnect();
    this.stackObserver = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('click', this.handleDocumentClick, true);
    document.documentElement.classList.remove('homepage');
    this.postProcessing.dispose();
    this.spatialAudio.dispose();
    this.cameraRig.dispose();
    this.skyDome.dispose();
    this.mountainRidges.dispose();
    this.valleyTerrain.dispose();
    this.botanicalScatter.dispose();
    this.valleyMist.dispose();
    this.pollenMotes.dispose();
    this.lightingRig.dispose();
    this.harnessOverlay.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
