class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterVolume = 0.65;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public setConfig(volume: number, muted: boolean, musicVolume = 0.45, sfxVolume = 0.75) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.muted = muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    isMusic = false
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const channelVol = this.masterVolume * (isMusic ? this.musicVolume : this.sfxVolume);
    if (channelVol <= 0.001) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * channelVol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playSwing(heavy = false) {
    this.playTone(heavy ? 180 : 280, heavy ? 65 : 95, heavy ? 0.24 : 0.14, 'triangle', heavy ? 0.22 : 0.15);
  }

  public playHit(heavy = false) {
    this.playTone(heavy ? 130 : 190, 40, heavy ? 0.22 : 0.14, 'sawtooth', heavy ? 0.28 : 0.2);
  }

  public playBlock() {
    this.playTone(320, 120, 0.14, 'square', 0.22);
  }

  public playParry() {
    this.playTone(880, 1320, 0.28, 'sine', 0.3);
    this.playTone(1480, 740, 0.22, 'triangle', 0.22);
  }

  public playDodge() {
    this.playTone(220, 80, 0.15, 'sine', 0.12);
  }

  public playSpell() {
    this.playTone(440, 780, 0.26, 'sine', 0.18);
  }

  public playFootstep() {
    this.playTone(95, 55, 0.06, 'triangle', 0.05);
  }

  public playShrine() {
    this.playTone(330, 660, 0.55, 'sine', 0.22);
    this.playTone(495, 990, 0.65, 'triangle', 0.14);
  }

  public playBossRoar() {
    this.playTone(92, 34, 0.95, 'sawtooth', 0.35);
    this.playTone(62, 28, 1.1, 'square', 0.22);
  }

  public playBossSlam() {
    this.playTone(110, 28, 0.45, 'sawtooth', 0.36);
  }

  public playDeath() {
    this.playTone(165, 48, 1.2, 'sawtooth', 0.28);
  }

  public playAnvilClang() {
    this.playTone(1240, 860, 0.18, 'triangle', 0.12);
    this.playTone(1860, 1320, 0.12, 'sine', 0.07);
  }

  public playCrankCreak() {
    this.playTone(150, 95, 0.22, 'sawtooth', 0.16);
    this.playTone(210, 140, 0.16, 'triangle', 0.1);
  }

  public playGateImpact() {
    this.playTone(95, 28, 0.52, 'sawtooth', 0.42);
    this.playTone(190, 42, 0.32, 'square', 0.24);
  }

  public playSlimeSquash() {
    this.playTone(260, 75, 0.22, 'sine', 0.22);
  }

  public playAmbientNote(freq: number) {
    this.playTone(freq, freq * 0.98, 1.8, 'sine', 0.07, true);
  }
}

export const soundEngine = new SoundEngine();

