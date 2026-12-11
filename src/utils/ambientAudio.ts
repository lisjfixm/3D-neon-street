import { isHorrorInteriorSceneId } from '../scene/horrorSpecs';
import { SceneId } from '../scene/types';

export type AudioProfile = 'neon_city' | 'horror_facility';

export function selectAudioProfile(sceneId: SceneId): AudioProfile {
  return isHorrorInteriorSceneId(sceneId) ? 'horror_facility' : 'neon_city';
}

/**
 * Zero-dependency Web Audio API procedural soundscape & subtle UI SFX synthesizer.
 * Muted by default to respect autoplay policies; safely degrades in headless environments.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;

  private enabled = false;
  private volume = 0.45;
  private profile: AudioProfile = 'neon_city';
  private rainIntensity = 0.2;

  private ensureContext(): boolean {
    if (this.ctx) return true;
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      // Pink-ish noise buffer for rain / air breeze
      const length = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.04) * 0.85;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.65;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.08;

      noise.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      noise.start();

      // Subtle dual oscillator neon hum / horror room-tone drone
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.value = 60;
      oscB.frequency.value = 120.5;

      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 220;

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.05;

      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(master);
      oscA.start();
      oscB.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.rainGain = rainGain;
      this.droneGain = droneGain;
      this.rainFilter = rainFilter;
      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.noiseSource = noise;
      this.applyParams();
      return true;
    } catch {
      return false;
    }
  }

  private applyParams(): void {
    if (!this.ctx || !this.masterGain || !this.rainGain || !this.droneGain || !this.rainFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const targetMaster = this.enabled ? this.volume * 0.35 : 0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.15);

    if (this.profile === 'horror_facility') {
      this.droneOscA?.frequency.setTargetAtTime(48, now, 0.25);
      this.droneOscB?.frequency.setTargetAtTime(97.5, now, 0.25);
      this.droneGain.gain.setTargetAtTime(0.11, now, 0.25);
      this.rainFilter.frequency.setTargetAtTime(420, now, 0.25);
      this.rainGain.gain.setTargetAtTime(0.05, now, 0.25);
    } else {
      this.droneOscA?.frequency.setTargetAtTime(60, now, 0.25);
      this.droneOscB?.frequency.setTargetAtTime(120.4, now, 0.25);
      this.droneGain.gain.setTargetAtTime(0.045, now, 0.25);
      this.rainFilter.frequency.setTargetAtTime(950 + this.rainIntensity * 1200, now, 0.25);
      this.rainGain.gain.setTargetAtTime(0.05 + this.rainIntensity * 0.22, now, 0.25);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      if (!this.ensureContext()) return;
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
    this.applyParams();
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyParams();
  }

  setSceneProfile(sceneId: SceneId): void {
    this.profile = selectAudioProfile(sceneId);
    this.applyParams();
  }

  setRainIntensity(rain: number): void {
    this.rainIntensity = Math.max(0, Math.min(1, rain));
    this.applyParams();
  }

  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    } else if (!hidden && this.enabled && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  playDiscoverChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      g.gain.setValueAtTime(0.001, now + idx * 0.065);
      g.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.065 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.36);
    });
  }

  playShutterClick(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.055);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playChallengeCompleteFanfare(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.45);
    });
  }

  dispose(): void {
    try {
      this.noiseSource?.stop();
      this.droneOscA?.stop();
      this.droneOscB?.stop();
      void this.ctx?.close().catch(() => {});
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.rainGain = null;
    this.droneGain = null;
    this.rainFilter = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.noiseSource = null;
  }
}
