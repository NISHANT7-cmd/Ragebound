import { GameSettings } from '../types';

/**
 * Procedural Web Audio API sound & minimalist ambient music engine.
 * Initializes strictly after the first user gesture to respect browser autoplay policies.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private muted = false;
  private externalMuted = false;

  private musicTimer: number | null = null;
  private musicActive = false;
  private musicStep = 0;
  private musicTempoMs = 150;

  // 32-step funny cartoon-prankster BGM (frequencies in Hz, null = rest)
  // Bouncy oom-pah tuba bass with cheeky chromatic walk-ups
  private readonly bassPattern: (number | null)[] = [
    130.81, null, 98.0, null, 130.81, null, 98.0, 123.47,
    130.81, null, 82.41, 98.0, 87.31, null, 92.5, 98.0,
    110.0, null, 87.31, null, 98.0, null, 82.41, 65.41,
    73.42, null, 98.0, null, 98.0, 110.0, 123.47, 98.0,
  ];

  // Sneaky comedic ragtime/cartoon lead melody with playful chromatic turns
  private readonly leadPattern: (number | null)[] = [
    659.25, 622.25, 659.25, 523.25, null, 392.0, 440.0, 523.25,
    587.33, 554.37, 587.33, 493.88, null, 392.0, 440.0, 493.88,
    523.25, null, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0,
    392.0, 440.0, 493.88, 587.33, 523.25, null, 659.25, null,
  ];

  // Bouncy off-beat banjo/ukulele chord chops
  private readonly pluckPattern: (number | null)[] = [
    null, null, 329.63, null, null, null, 392.0, null,
    null, null, 329.63, null, null, null, 349.23, null,
    null, null, 349.23, null, null, null, 329.63, null,
    null, null, 293.66, null, null, null, 392.0, null,
  ];

  public applySettings(settings: GameSettings): void {
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.muted = settings.muted;
    this.syncMusicLoop();
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.syncMusicLoop();
  }

  public setMusicPlaying(active: boolean): void {
    this.musicActive = active;
    this.syncMusicLoop();
  }

  public setMusicTempo(intervalMs: number): void {
    const clamped = Math.max(96, Math.min(200, Math.round(intervalMs)));
    if (clamped === this.musicTempoMs) return;
    this.musicTempoMs = clamped;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
      this.syncMusicLoop();
    }
  }

  private isEffectivelyMuted(): boolean {
    return this.muted || this.externalMuted;
  }

  public setExternalMute(muted: boolean): void {
    if (this.externalMuted === muted) return;
    this.externalMuted = muted;
    if (this.ctx) {
      if (this.isEffectivelyMuted() && this.ctx.state === 'running') {
        void this.ctx.suspend();
      } else if (!this.isEffectivelyMuted() && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
    this.syncMusicLoop();
  }

  private syncMusicLoop(): void {
    const shouldPlay =
      this.musicActive && !this.isEffectivelyMuted() && this.musicVolume > 0.01 && this.ctx !== null;

    if (shouldPlay && this.musicTimer === null) {
      this.musicTimer = window.setInterval(() => {
        this.playMusicBeat();
      }, this.musicTempoMs);
    } else if (!shouldPlay && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.isEffectivelyMuted() || this.musicVolume <= 0.01) {
      return;
    }
    const now = this.ctx.currentTime;
    const idx = this.musicStep % this.bassPattern.length;
    const barCycle = Math.floor(this.musicStep / this.bassPattern.length);
    this.musicStep += 1;

    // 1. Bouncy cartoon tuba oom-pah bass
    const bassFreq = this.bassPattern[idx];
    if (bassFreq) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq * 1.04, now);
      osc.frequency.exponentialRampToValueAtTime(bassFreq, now + 0.035);
      const vol = 0.13 * this.musicVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.135);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.145);
    }

    // 2. Cheeky warm-filtered cartoon lead melody
    const leadFreq = this.leadPattern[idx];
    if (leadFreq) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(leadFreq, now);
      // Tiny cheeky slide-up on chromatic turn steps
      if (idx === 1 || idx === 9) {
        osc.frequency.exponentialRampToValueAtTime(leadFreq * 1.035, now + 0.07);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(barCycle % 2 === 1 ? 2050 : 1650, now);
      filter.Q.setValueAtTime(1.8, now);

      const vol = 0.048 * this.musicVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.125);
    }

    // 3. Off-beat bouncy banjo/ukulele pluck
    const pluckFreq = this.pluckPattern[idx];
    if (pluckFreq) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pluckFreq, now);
      const vol = 0.055 * this.musicVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    // 4. Playful woodblock pop percussion on off-beats
    if (idx % 4 === 2) {
      const pop = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      pop.type = 'sine';
      const highPop = idx % 8 === 6;
      pop.frequency.setValueAtTime(highPop ? 960 : 740, now);
      pop.frequency.exponentialRampToValueAtTime(highPop ? 540 : 410, now + 0.032);
      const vol = 0.042 * this.musicVolume;
      popGain.gain.setValueAtTime(vol, now);
      popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
      pop.connect(popGain);
      popGain.connect(this.ctx.destination);
      pop.start(now);
      pop.stop(now + 0.042);
    }

    // 5. Occasional funny cartoon "boing" accent at phrase turnarounds
    if (idx === 31 || (barCycle % 2 === 1 && idx === 15)) {
      const boing = this.ctx.createOscillator();
      const boingGain = this.ctx.createGain();
      boing.type = 'sine';
      boing.frequency.setValueAtTime(idx === 15 ? 310 : 260, now);
      boing.frequency.exponentialRampToValueAtTime(idx === 15 ? 640 : 590, now + 0.065);
      boing.frequency.exponentialRampToValueAtTime(420, now + 0.11);
      boing.frequency.exponentialRampToValueAtTime(520, now + 0.145);
      const vol = 0.062 * this.musicVolume;
      boingGain.gain.setValueAtTime(0.0001, now);
      boingGain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      boingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      boing.connect(boingGain);
      boingGain.connect(this.ctx.destination);
      boing.start(now);
      boing.stop(now + 0.17);
    }
  }

  private canPlaySfx(): boolean {
    return Boolean(
      this.ctx && this.ctx.state === 'running' && !this.isEffectivelyMuted() && this.sfxVolume > 0.01
    );
  }

  public playJump(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.11);

    const vol = 0.16 * this.sfxVolume;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLand(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.075);

    const vol = 0.15 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playFootstep(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const pitch = 115 + Math.random() * 25;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.035);

    const vol = 0.055 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playTrapActivate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);

    const vol = 0.1 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playSpikeActivate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.095);

    const vol = 0.12 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playPlatformCollapse(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Sharp structural crack followed by low falling thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);

    const vol = 0.16 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    const crack = this.ctx.createOscillator();
    const crackGain = this.ctx.createGain();
    crack.type = 'square';
    crack.frequency.setValueAtTime(420, now);
    crack.frequency.exponentialRampToValueAtTime(110, now + 0.055);
    crackGain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    crack.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crack.start(now);
    crack.stop(now + 0.065);
  }

  public playFakeExit(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 311.13, 207.65];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.08);
      const vol = 0.11 * this.sfxVolume;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playChainReaction(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [280, 520];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.05);
      const vol = 0.085 * this.sfxVolume;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  public playMechanicalEmerge(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Metallic latch snap + rising mechanical servo slide
    const latch = this.ctx.createOscillator();
    const latchGain = this.ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(190, now);
    latch.frequency.exponentialRampToValueAtTime(420, now + 0.075);
    latchGain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    latch.connect(latchGain);
    latchGain.connect(this.ctx.destination);
    latch.start(now);
    latch.stop(now + 0.1);

    const slide = this.ctx.createOscillator();
    const slideFilter = this.ctx.createBiquadFilter();
    const slideGain = this.ctx.createGain();
    slide.type = 'sawtooth';
    slide.frequency.setValueAtTime(140, now + 0.03);
    slide.frequency.exponentialRampToValueAtTime(340, now + 0.17);
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(950, now + 0.03);
    slideFilter.Q.setValueAtTime(2.4, now + 0.03);
    slideGain.gain.setValueAtTime(0.001, now + 0.03);
    slideGain.gain.exponentialRampToValueAtTime(0.095 * this.sfxVolume, now + 0.06);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    slide.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(this.ctx.destination);
    slide.start(now + 0.03);
    slide.stop(now + 0.19);
  }

  public playCutterSpin(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Crisp metallic blade spin-up whirr
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.24);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(520, now);

    const vol = 0.085 * this.sfxVolume;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  private lastCutterMoveTime = 0;

  public playCutterMove(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCutterMoveTime < 0.18) return;
    this.lastCutterMoveTime = now;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.09);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.Q.setValueAtTime(3.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.038 * this.sfxVolume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playDecoyClick(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.055);
    gain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExitReveal(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 440, 659.25];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.13 * this.sfxVolume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playTeleportBlink(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    gain.gain.setValueAtTime(0.09 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.135);
  }

  public playChaosDash(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.8, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11 * this.sfxVolume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playWorldComplete(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i >= 5 ? 'sine' : 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.16 * this.sfxVolume, t + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (i === notes.length - 1 ? 0.65 : 0.28));
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + (i === notes.length - 1 ? 0.68 : 0.3));
    });
  }

  private lastBlockMoveTime = 0;
  private lastBlockRotateTime = 0;

  public playBlockMove(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBlockMoveTime < 0.2) return;
    this.lastBlockMoveTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.055 * this.sfxVolume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBlockLand(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.15);
    gain.gain.setValueAtTime(0.18 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playBlockCollapse(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [360, 250, 140];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.032;
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.065);
      gain.gain.setValueAtTime(0.08 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playCrusherActivate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.2);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    gain.gain.setValueAtTime(0.15 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playBlockTeleport(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    gain.gain.setValueAtTime(0.095 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.165);
  }

  public playBlockDuplicate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 659.25].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.05;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.08);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.105 * this.sfxVolume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playBlockRotate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBlockRotateTime < 0.24) return;
    this.lastBlockRotateTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
    gain.gain.setValueAtTime(0.05 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBlockWallEmerge(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.19);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    gain.gain.setValueAtTime(0.12 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playBlockDestroy(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [520, 290, 145].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.025;
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.055);
      gain.gain.setValueAtTime(0.085 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  public playDeath(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Punchy comic buzz-thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);

    const vol = 0.16 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Quick sarcastic cartoon "wah-waaah" slide tail
    const wah = this.ctx.createOscillator();
    const wahFilter = this.ctx.createBiquadFilter();
    const wahGain = this.ctx.createGain();
    wah.type = 'sawtooth';
    wah.frequency.setValueAtTime(370, now + 0.06);
    wah.frequency.setValueAtTime(349.23, now + 0.16);
    wah.frequency.exponentialRampToValueAtTime(215, now + 0.44);

    wahFilter.type = 'lowpass';
    wahFilter.frequency.setValueAtTime(1100, now + 0.06);
    wahFilter.frequency.exponentialRampToValueAtTime(480, now + 0.44);

    const wahVol = 0.11 * this.sfxVolume;
    wahGain.gain.setValueAtTime(0.0001, now + 0.06);
    wahGain.gain.exponentialRampToValueAtTime(wahVol, now + 0.09);
    wahGain.gain.setValueAtTime(wahVol * 0.85, now + 0.18);
    wahGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    wah.connect(wahFilter);
    wahFilter.connect(wahGain);
    wahGain.connect(this.ctx.destination);
    wah.start(now + 0.06);
    wah.stop(now + 0.48);
  }

  public playRespawn(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 495];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      const vol = 0.11 * this.sfxVolume;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playLevelComplete(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      const vol = 0.16 * this.sfxVolume;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playUiClick(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
    const vol = 0.08 * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  private lastRumbleTime = 0;

  public playGroundRumble(intensity = 0.7): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRumbleTime < 0.25) return;
    this.lastRumbleTime = now;

    const dur = 0.42;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(110 + intensity * 70, now);

    const gain = this.ctx.createGain();
    const vol = Math.min(0.24, 0.14 * intensity) * this.sfxVolume;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.002, vol), now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + dur);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(52, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + dur);
    subGain.gain.setValueAtTime(vol * 0.7, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + dur);
  }

  public playBoulderRoll(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.24);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    gain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playRockImpact(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
    this.playGroundRumble(0.8);
  }

  public playShockwave(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.36);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.36);
    gain.gain.setValueAtTime(0.18 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBossRoar(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [68, 92, 51].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.72);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.72);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11 * this.sfxVolume, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.78);
    });
    this.playGroundRumble(1.0);
  }

  public playBossPhaseTransition(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playBossRoar();
    [196, 233.08, 293.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.11;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, t + 0.35);
      gain.gain.setValueAtTime(0.12 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playWeakPointActivate(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [330, 440, 659.25, 880].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
    this.playRockImpact();
  }

  public playBossDefeat(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playBossRoar();
    // Cascading tectonic collapse rumbles followed by triumphant chord
    [0.25, 0.55, 0.88].forEach((delay) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + delay;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110 - delay * 40, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.3);
      gain.gain.setValueAtTime(0.14 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
    [392, 493.88, 587.33, 783.99, 987.77].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + 1.05 + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playCheckpoint(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 659.25].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + i * 0.07;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playGravitySwitch(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp stone-pad click + resonant chime
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(340, now);
    click.frequency.exponentialRampToValueAtTime(620, now + 0.065);
    clickGain.gain.setValueAtTime(0.13 * this.sfxVolume, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    click.connect(clickGain);
    clickGain.connect(this.ctx.destination);
    click.start(now);
    click.stop(now + 0.09);

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(523.25, now + 0.03);
    chime.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
    chimeGain.gain.setValueAtTime(0.09 * this.sfxVolume, now + 0.03);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    chime.connect(chimeGain);
    chimeGain.connect(this.ctx.destination);
    chime.start(now + 0.03);
    chime.stop(now + 0.17);
  }

  public playGravityInvert(inverted: boolean): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Low-pitched dimensional inversion whoosh (sweeps up when inverting to ceiling, down when restoring floor)
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    if (inverted) {
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(245, now + 0.22);
    } else {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.22);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(inverted ? 260 : 620, now);
    filter.frequency.exponentialRampToValueAtTime(inverted ? 720 : 220, now + 0.22);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16 * this.sfxVolume, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // Subtle sub-bass pull
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(inverted ? 64 : 110, now);
    sub.frequency.exponentialRampToValueAtTime(inverted ? 124 : 56, now + 0.19);
    subGain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.22);
  }

  public playCeilingLand(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Slightly hollow earthy ceiling thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(66, now + 0.085);
    gain.gain.setValueAtTime(0.16 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playWallPush(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Heavy mud-stone scraping slide
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(76, now);
    osc.frequency.linearRampToValueAtTime(118, now + 0.24);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.Q.setValueAtTime(2.2, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14 * this.sfxVolume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playBetrayalTrigger(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp mechanical stone-click cue alerting player to imminent surprise emergence
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.075);
    gain.gain.setValueAtTime(0.12 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playFinalEscapeCollapse(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playGroundRumble(1.0);
    // Dramatic collapsing cavern impacts followed by triumphant World 02 completion chord
    [0.18, 0.42].forEach((delay) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + delay;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118 - delay * 30, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.28);
      gain.gain.setValueAtTime(0.15 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
    const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66];
    fanfare.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + 0.52 + i * 0.075;
      osc.type = i >= 5 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.16 * this.sfxVolume, t + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (i === fanfare.length - 1 ? 0.72 : 0.3));
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + (i === fanfare.length - 1 ? 0.75 : 0.32));
    });
  }

  public destroy(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngine();
