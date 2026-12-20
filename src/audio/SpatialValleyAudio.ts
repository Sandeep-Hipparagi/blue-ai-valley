import * as THREE from 'three';
import { LOOP_LENGTH, getValleyCenterX, getValleyHeight } from '../terrain/ValleyTerrain';

interface BotanicalClusterNode {
  panner: PannerNode;
  chimeFilter: BiquadFilterNode;
  chimeGain: GainNode;
  rustleGain: GainNode;
  nextChimeTime: number;
  baseFreq: number;
  baseZ: number;
  sideOffset: number;
  phase: number;
}

/**
 * Procedural Web Audio API + HRTF 3D Spatial Acoustics Engine.
 * Synthesizes dynamic valley wind, 3D HRTF-spatialized botanical chime/rustle clusters,
 * and a serene sub-horizon harmonic drone, driven by camera position, orientation, and speed.
 */
export class SpatialValleyAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  // Ambient wind layer
  private windSource: AudioBufferSourceNode | null = null;
  private windBandpass: BiquadFilterNode | null = null;
  private windLowpass: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windLfo: OscillatorNode | null = null;

  // Deep sub-horizon harmonic drone
  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;

  // Spatialized botanical clusters (PannerNode panningModel = 'HRTF')
  private clusters: BotanicalClusterNode[] = [];
  private rustleSources: AudioBufferSourceNode[] = [];

  private isPlaying = false;
  private isDisposed = false;
  private currentEnergy = 0;

  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();

  // Serene open-ninth D Lydian/pentatonic frequencies for airy botanical chimes
  private static readonly CHIME_FREQS = [293.66, 329.63, 440.0, 493.88, 587.33, 659.25, 880.0];

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public async toggle(): Promise<boolean> {
    if (this.isDisposed) return false;
    if (!this.ctx) {
      this.initialize();
    }
    if (!this.ctx || !this.masterGain) return false;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    if (this.isPlaying) {
      this.isPlaying = false;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.45);
    } else {
      this.isPlaying = true;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.82, now + 0.85);
    }

    return this.isPlaying;
  }

  private initialize(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0, ctx.currentTime);

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    // Gentle master compressor to keep layers lush and click-free
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(3, ctx.currentTime);

    this.masterGain.connect(compressor);
    compressor.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    const pinkNoiseBuffer = this.createPinkNoiseBuffer(ctx, 4.0);

    this.setupWindLayer(ctx, pinkNoiseBuffer);
    this.setupDroneLayer(ctx);
    this.setupBotanicalClusters(ctx, pinkNoiseBuffer);
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      // Smooth crossfade loop seam over last 2048 samples
      const fade = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        data[i] = data[i] * t + data[length - fade + i] * (1 - t);
      }
    }
    return buffer;
  }

  private setupWindLayer(ctx: AudioContext, noiseBuffer: AudioBuffer): void {
    if (!this.masterGain) return;

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(340, ctx.currentTime);
    bandpass.Q.setValueAtTime(1.1, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(920, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, ctx.currentTime);

    // Slow organic wind gust LFO modulating bandpass cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(135, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    source.connect(bandpass);
    bandpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.masterGain);

    source.start();
    lfo.start();

    this.windSource = source;
    this.windBandpass = bandpass;
    this.windLowpass = lowpass;
    this.windGain = gain;
    this.windLfo = lfo;
  }

  private setupDroneLayer(ctx: AudioContext): void {
    if (!this.masterGain) return;

    // Warm open-fifth / ninth pad (D2, A2, E3, F#3)
    const freqs = [73.42, 110.0, 164.81, 185.0];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.085, ctx.currentTime);

    filter.connect(gain);
    gain.connect(this.masterGain);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 3.5, ctx.currentTime);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(idx === 0 ? 0.42 : 0.18, ctx.currentTime);

      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    });

    this.droneFilter = filter;
    this.droneGain = gain;
  }

  private setupBotanicalClusters(ctx: AudioContext, noiseBuffer: AudioBuffer): void {
    if (!this.masterGain) return;

    // 4 spatialized botanical clusters spaced evenly along LOOP_LENGTH and wrapped endlessly with camera
    const clusterSpecs: Array<{ sideOffset: number; baseZ: number }> = [
      { sideOffset: -13, baseZ: -25 },
      { sideOffset: 14, baseZ: -90 },
      { sideOffset: -15, baseZ: -155 },
      { sideOffset: 13, baseZ: -220 },
    ];

    clusterSpecs.forEach(({ sideOffset, baseZ }, idx) => {
      const x = getValleyCenterX(baseZ) + sideOffset;
      const y = getValleyHeight(x, baseZ) + 1.2;

      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 10;
      panner.maxDistance = 135;
      panner.rolloffFactor = 0.85;
      panner.positionX.setValueAtTime(x, ctx.currentTime);
      panner.positionY.setValueAtTime(y, ctx.currentTime);
      panner.positionZ.setValueAtTime(baseZ, ctx.currentTime);

      // Gentle rustling leaves texture localized to each slope cluster
      const rustleSrc = ctx.createBufferSource();
      rustleSrc.buffer = noiseBuffer;
      rustleSrc.loop = true;

      const rustleFilter = ctx.createBiquadFilter();
      rustleFilter.type = 'highpass';
      rustleFilter.frequency.setValueAtTime(2200 + idx * 350, ctx.currentTime);

      const rustleGain = ctx.createGain();
      rustleGain.gain.setValueAtTime(0.05, ctx.currentTime);

      rustleSrc.connect(rustleFilter);
      rustleFilter.connect(rustleGain);
      rustleGain.connect(panner);

      // Airy harmonic chime filter/gain bus into HRTF panner
      const chimeFilter = ctx.createBiquadFilter();
      chimeFilter.type = 'lowpass';
      chimeFilter.frequency.setValueAtTime(2400, ctx.currentTime);

      const chimeGain = ctx.createGain();
      chimeGain.gain.setValueAtTime(0.22, ctx.currentTime);

      chimeFilter.connect(chimeGain);
      chimeGain.connect(panner);

      panner.connect(this.masterGain!);
      rustleSrc.start(0, (idx * 0.85) % 3.5);
      this.rustleSources.push(rustleSrc);

      this.clusters.push({
        panner,
        chimeFilter,
        chimeGain,
        rustleGain,
        nextChimeTime: ctx.currentTime + 0.6 + idx * 1.1,
        baseFreq: SpatialValleyAudio.CHIME_FREQS[idx % SpatialValleyAudio.CHIME_FREQS.length],
        baseZ,
        sideOffset,
        phase: idx * 1.43,
      });
    });
  }

  private triggerClusterChime(ctx: AudioContext, cluster: BotanicalClusterNode, now: number): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    const freqIdx = Math.floor(Math.random() * SpatialValleyAudio.CHIME_FREQS.length);
    const freq = SpatialValleyAudio.CHIME_FREQS[freqIdx];

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.003, now + 2.4);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.055, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    osc.connect(env);
    env.connect(cluster.chimeFilter);

    osc.start(now);
    osc.stop(now + 3.3);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  public update(camera: THREE.Camera, cameraSpeed: number, elapsedTime: number): void {
    if (!this.ctx || this.isDisposed) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const listener = ctx.listener;

    // Bind Web Audio AudioListener position & orientation vectors to Three.js camera
    camera.getWorldDirection(this.tmpForward);
    this.tmpUp.copy(camera.up).applyQuaternion(camera.quaternion).normalize();

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(camera.position.x, now, 0.04);
      listener.positionY.setTargetAtTime(camera.position.y, now, 0.04);
      listener.positionZ.setTargetAtTime(camera.position.z, now, 0.04);

      listener.forwardX.setTargetAtTime(this.tmpForward.x, now, 0.04);
      listener.forwardY.setTargetAtTime(this.tmpForward.y, now, 0.04);
      listener.forwardZ.setTargetAtTime(this.tmpForward.z, now, 0.04);

      listener.upX.setTargetAtTime(this.tmpUp.x, now, 0.04);
      listener.upY.setTargetAtTime(this.tmpUp.y, now, 0.04);
      listener.upZ.setTargetAtTime(this.tmpUp.z, now, 0.04);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(camera.position.x, camera.position.y, camera.position.z);
      listener.setOrientation(
        this.tmpForward.x,
        this.tmpForward.y,
        this.tmpForward.z,
        this.tmpUp.x,
        this.tmpUp.y,
        this.tmpUp.z
      );
    }

    // Dynamic valley wind modulation coupled to camera spline velocity & gust cycles
    const speedFactor = Math.min(1, cameraSpeed / 22.0);
    const gust = 0.5 + 0.5 * Math.sin(elapsedTime * 0.42);
    if (this.windBandpass && this.windLowpass && this.windGain) {
      const targetBand = 300 + speedFactor * 380 + gust * 90;
      const targetLow = 820 + speedFactor * 1100;
      const targetWindGain = 0.22 + speedFactor * 0.24 + gust * 0.06;
      this.windBandpass.frequency.setTargetAtTime(targetBand, now, 0.12);
      this.windLowpass.frequency.setTargetAtTime(targetLow, now, 0.12);
      this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.12);
    }

    // Subtle drone breathing
    if (this.droneFilter) {
      this.droneFilter.frequency.setTargetAtTime(300 + gust * 95 + speedFactor * 80, now, 0.25);
    }

    // Wrap spatialized botanical clusters seamlessly along the endless LOOP_LENGTH around camera Z
    const wrapAhead = LOOP_LENGTH * 0.65;
    for (const cluster of this.clusters) {
      const relZ = cluster.baseZ - camera.position.z;
      const wrappedRelZ =
        (((relZ + wrapAhead) % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH - wrapAhead;
      const worldZ = camera.position.z + wrappedRelZ;
      const worldX = getValleyCenterX(worldZ) + cluster.sideOffset;
      const worldY = getValleyHeight(worldX, worldZ) + 1.2;

      if (cluster.panner.positionX) {
        cluster.panner.positionX.setValueAtTime(worldX, now);
        cluster.panner.positionY.setValueAtTime(worldY, now);
        cluster.panner.positionZ.setValueAtTime(worldZ, now);
      }

      if (this.isPlaying) {
        const rustle =
          0.04 + 0.035 * Math.sin(elapsedTime * 0.7 + cluster.phase) + speedFactor * 0.04;
        cluster.rustleGain.gain.setTargetAtTime(Math.max(0.01, rustle), now, 0.15);

        if (now >= cluster.nextChimeTime) {
          this.triggerClusterChime(ctx, cluster, now);
          cluster.nextChimeTime = now + 2.2 + Math.random() * 3.4;
        }
      }
    }

    // Update audio energy from AnalyserNode
    if (this.analyser && this.freqData && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      for (let i = 0; i < this.freqData.length; i++) {
        sum += this.freqData[i];
      }
      const raw = sum / (this.freqData.length * 255);
      this.currentEnergy += (raw - this.currentEnergy) * 0.25;
    } else {
      this.currentEnergy += (0 - this.currentEnergy) * 0.12;
    }
  }

  public getEnergy(): number {
    return this.currentEnergy;
  }

  /**
   * Returns 5 normalized symmetric band heights in [0.28, 1.0] for UI waveform visualization.
   */
  public getWaveformBars(elapsedTime: number): [number, number, number, number, number] {
    if (!this.isPlaying || !this.analyser || !this.freqData) {
      // Balanced symmetric idle waveform centered inside the 44x44 circle
      const baseHeights = [0.42, 0.72, 1.0, 0.68, 0.42];
      return [
        baseHeights[0] + 0.06 * Math.sin(elapsedTime * 1.6),
        baseHeights[1] + 0.08 * Math.sin(elapsedTime * 1.6 + 1.0),
        baseHeights[2] - 0.06 * Math.abs(Math.sin(elapsedTime * 1.3)),
        baseHeights[3] + 0.08 * Math.sin(elapsedTime * 1.6 + 2.0),
        baseHeights[4] + 0.06 * Math.sin(elapsedTime * 1.6 + 3.0),
      ];
    }

    const bins = this.freqData.length;
    const result: [number, number, number, number, number] = [0.4, 0.6, 0.8, 0.6, 0.4];
    for (let i = 0; i < 5; i++) {
      const binIdx = Math.min(bins - 1, Math.floor((i / 5) * (bins * 0.65)));
      const level = this.freqData[binIdx] / 255;
      const organic = 0.08 * Math.sin(elapsedTime * (4.2 + i * 0.7) + i);
      result[i] = Math.max(0.28, Math.min(1.0, 0.34 + level * 0.92 + organic));
    }
    return result;
  }

  public dispose(): void {
    this.isDisposed = true;
    this.isPlaying = false;
    try {
      this.windSource?.stop();
      this.windLfo?.stop();
      this.droneOscs.forEach((o) => o.stop());
      this.rustleSources.forEach((s) => s.stop());
      this.windSource?.disconnect();
      this.windLfo?.disconnect();
      this.droneGain?.disconnect();
      this.masterGain?.disconnect();
      this.analyser?.disconnect();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors on already-stopped audio nodes
    }
    this.ctx = null;
  }
}
