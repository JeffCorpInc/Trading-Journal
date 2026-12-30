// ALADIN AI — Tab-Isolated Calming Ambient Soundscape Engine
// Features:
//  - 3 built-in offline Web Audio API soundscapes (Midnight Piano & Pad, Soft Night Rain, Deep Sanctuary)
//  - Custom uploaded .mp3 / .wav song playback routed through the exact same smooth gain envelope
//  - Silky 1.8s exponential fade-in on entering ALADIN AI tab, 1.2s fade-out + clean suspend on leave
//  - Browser tab visibility fade-out/in + graceful Chrome autoplay gesture handling

export const ALADIN_SOUNDSCAPES = [
  {
    id: 'midnight-piano',
    name: 'Midnight Piano & Pad',
    desc: 'Warm ambient Rhodes chords over a velvety twilight pad',
  },
  {
    id: 'soft-rain',
    name: 'Soft Night Rain',
    desc: 'Gentle filtered night rainfall with a warm low horizon drone',
  },
  {
    id: 'deep-sanctuary',
    name: 'Deep Sanctuary Pads',
    desc: 'Slow-breathing ethereal harmonic chords for mental reset',
  },
];

// Lush ambient pentatonic/maj9 voicings (Hz)
const PIANO_CHORDS = [
  [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
  [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
  [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj9
  [196.0, 246.94, 293.66, 392.0, 440.0],   // G6/9
];

const SANCTUARY_CHORDS = [
  [146.83, 220.0, 329.63, 369.99], // Dmaj9
  [123.47, 185.0, 293.66, 440.0],  // Bm7
  [98.0, 146.83, 220.0, 246.94],   // Gmaj9
  [110.0, 164.81, 246.94, 329.63], // Asus2
];

class AladinSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.trackBus = null;
    this.activeNodes = [];
    this.timers = [];
    this.customAudioEl = null;
    this.customSourceNode = null;
    this.fadeOutTimer = null;

    this.isInTab = false;
    this.enabled = true;
    this.track = 'midnight-piano';
    this.customUrl = '';
    this.volume = 0.28;
    this.isPlaying = false;
    this.awaitingGesture = false;
    this.listeners = new Set();

    this._onVisibility = this._handleVisibilityChange.bind(this);
    this._onGesture = this._handleGestureUnlock.bind(this);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibility);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  getState() {
    return {
      isInTab: this.isInTab,
      enabled: this.enabled,
      track: this.track,
      customUrl: this.customUrl,
      volume: this.volume,
      isPlaying: this.isPlaying,
      awaitingGesture: this.awaitingGesture,
    };
  }

  _emit() {
    const snap = this.getState();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // ignore listener errors
      }
    }
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

      // Gentle master warm filter so nothing ever sounds piercing
      const masterLpf = this.ctx.createBiquadFilter();
      masterLpf.type = 'lowpass';
      masterLpf.frequency.setValueAtTime(2600, this.ctx.currentTime);
      masterLpf.Q.setValueAtTime(0.4, this.ctx.currentTime);

      // Subtle stereo hall delay for lush ambient space
      const delayL = this.ctx.createDelay(1.0);
      const delayR = this.ctx.createDelay(1.0);
      delayL.delayTime.setValueAtTime(0.36, this.ctx.currentTime);
      delayR.delayTime.setValueAtTime(0.51, this.ctx.currentTime);

      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.setValueAtTime(0.34, this.ctx.currentTime);
      fbR.gain.setValueAtTime(0.32, this.ctx.currentTime);

      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.setValueAtTime(1150, this.ctx.currentTime);

      const wetGain = this.ctx.createGain();
      wetGain.gain.setValueAtTime(0.34, this.ctx.currentTime);

      const dryGain = this.ctx.createGain();
      dryGain.gain.setValueAtTime(0.82, this.ctx.currentTime);

      this.trackBus = this.ctx.createGain();
      this.trackBus.gain.setValueAtTime(1, this.ctx.currentTime);

      // Dry path
      this.trackBus.connect(dryGain);
      dryGain.connect(masterLpf);

      // Wet hall delay path
      this.trackBus.connect(wetFilter);
      wetFilter.connect(delayL);
      wetFilter.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(masterLpf);

      masterLpf.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  _clearTrackNodes() {
    for (const id of this.timers) {
      clearInterval(id);
      clearTimeout(id);
    }
    this.timers = [];

    for (const node of this.activeNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
      } catch {
        // already stopped
      }
      try {
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];

    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
      } catch {
        // ignore
      }
    }
  }

  _buildMidnightPiano(ctx) {
    // 1. Ultra-warm low drone pad (C3 + G3 + subtle shimmer)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(360, ctx.currentTime);
    padFilter.Q.setValueAtTime(0.5, ctx.currentTime);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.15, ctx.currentTime);
    padFilter.connect(padGain);
    padGain.connect(this.trackBus);
    this.activeNodes.push(padFilter, padGain);

    const padFreqs = [130.81, 196.0, 261.63, 130.81 * 1.003];
    for (const f of padFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      this.activeNodes.push(osc);
    }

    // Slow breathing filter LFO on pad
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.06, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(110, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();
    this.activeNodes.push(lfo, lfoGain);

    // 2. Gentle ambient Rhodes/electric-piano arpeggio notes
    let chordIdx = 0;
    const playSoftNote = (freq, delaySec = 0, vel = 0.12) => {
      if (!this.ctx || !this.isPlaying) return;
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const env = ctx.createGain();
      const lpf = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, now);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.12, now);

      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1250, now);
      lpf.frequency.exponentialRampToValueAtTime(380, now + 4.4);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vel, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);

      osc.connect(lpf);
      overtone.connect(overGain);
      overGain.connect(lpf);
      lpf.connect(env);
      env.connect(this.trackBus);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 5.4);
      overtone.stop(now + 5.4);
    };

    const triggerPhrase = () => {
      if (!this.isPlaying || !this.isInTab) return;
      const chord = PIANO_CHORDS[chordIdx % PIANO_CHORDS.length];
      chordIdx++;
      // Play 3 softly staggered notes from the current chord
      const picks = [
        chord[0],
        chord[Math.floor(Math.random() * 2) + 1],
        chord[Math.floor(Math.random() * 2) + 3],
      ];
      picks.forEach((freq, i) => {
        playSoftNote(freq, i * 0.72 + Math.random() * 0.18, 0.1 - i * 0.014);
      });
    };

    triggerPhrase();
    const timer = setInterval(triggerPhrase, 5400);
    this.timers.push(timer);
  }

  _buildSoftRain(ctx) {
    // 1. Seamless 4-second pink noise buffer (gentle night rainfall)
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(190, ctx.currentTime);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1350, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.45, ctx.currentTime);

    // Gentle wind swell LFO
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0.09, ctx.currentTime);
    lfo.connect(lfoDepth);
    lfoDepth.connect(rainGain.gain);

    noise.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(rainGain);
    rainGain.connect(this.trackBus);

    noise.start();
    lfo.start();
    this.activeNodes.push(noise, hpf, lpf, rainGain, lfo, lfoDepth);

    // 2. Warm distant horizon drone (F2 + C3 + A3)
    const droneLpf = ctx.createBiquadFilter();
    droneLpf.type = 'lowpass';
    droneLpf.frequency.setValueAtTime(290, ctx.currentTime);
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.11, ctx.currentTime);
    droneLpf.connect(droneGain);
    droneGain.connect(this.trackBus);
    this.activeNodes.push(droneLpf, droneGain);

    for (const freq of [87.31, 130.81, 220.0]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(droneLpf);
      osc.start();
      this.activeNodes.push(osc);
    }
  }

  _buildDeepSanctuary(ctx) {
    const padLpf = ctx.createBiquadFilter();
    padLpf.type = 'lowpass';
    padLpf.frequency.setValueAtTime(480, ctx.currentTime);
    padLpf.Q.setValueAtTime(0.6, ctx.currentTime);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.13, ctx.currentTime);
    padLpf.connect(padGain);
    padGain.connect(this.trackBus);
    this.activeNodes.push(padLpf, padGain);

    // Slow breathing filter sweep
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.055, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(180, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(padLpf.frequency);
    lfo.start();
    this.activeNodes.push(lfo, lfoGain);

    const oscs = SANCTUARY_CHORDS[0].map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(padLpf);
      osc.start();
      this.activeNodes.push(osc);
      return osc;
    });

    let step = 1;
    const timer = setInterval(() => {
      if (!this.ctx || !this.isPlaying) return;
      const chord = SANCTUARY_CHORDS[step % SANCTUARY_CHORDS.length];
      step++;
      const now = ctx.currentTime;
      oscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(chord[i], now, 1.4);
      });
    }, 10500);
    this.timers.push(timer);
  }

  _buildCustomTrack(ctx) {
    if (!this.customUrl) {
      this._buildMidnightPiano(ctx);
      return;
    }
    if (!this.customAudioEl) {
      const el = new Audio();
      el.loop = true;
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      this.customAudioEl = el;
      try {
        this.customSourceNode = ctx.createMediaElementSource(el);
        this.customSourceNode.connect(this.masterGain);
      } catch {
        // fallback if already connected
      }
    }
    if (this.customAudioEl.src !== new URL(this.customUrl, window.location.origin).href) {
      this.customAudioEl.src = this.customUrl;
    }
    this.customAudioEl.play().catch(() => {
      this.awaitingGesture = true;
      this._attachGestureUnlock();
      this._emit();
    });
  }

  _startCurrentTrack() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    this._clearTrackNodes();
    if (this.track === 'custom' && this.customUrl) {
      this._buildCustomTrack(ctx);
    } else if (this.track === 'soft-rain') {
      this._buildSoftRain(ctx);
    } else if (this.track === 'deep-sanctuary') {
      this._buildDeepSanctuary(ctx);
    } else {
      this._buildMidnightPiano(ctx);
    }
  }

  _fadeGainTo(target, timeConstantSec = 0.48) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const safeTarget = Math.max(0.0001, Math.min(1, target));
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(
      Math.max(0.0001, this.masterGain.gain.value),
      now
    );
    this.masterGain.gain.setTargetAtTime(safeTarget, now, timeConstantSec);
  }

  _attachGestureUnlock() {
    if (typeof window === 'undefined') return;
    window.addEventListener('pointerdown', this._onGesture, { once: true });
    window.addEventListener('keydown', this._onGesture, { once: true });
  }

  _detachGestureUnlock() {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this._onGesture);
    window.removeEventListener('keydown', this._onGesture);
  }

  _handleGestureUnlock() {
    if (!this.isInTab || !this.enabled || !this.awaitingGesture) return;
    this.awaitingGesture = false;
    this._startAndFadeIn();
  }

  async _startAndFadeIn() {
    if (this.fadeOutTimer) {
      clearTimeout(this.fadeOutTimer);
      this.fadeOutTimer = null;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        this.awaitingGesture = true;
        this._attachGestureUnlock();
        this._emit();
        return;
      }
    }

    if (ctx.state !== 'running') {
      this.awaitingGesture = true;
      this._attachGestureUnlock();
      this._emit();
      return;
    }

    this.awaitingGesture = false;
    this.isPlaying = true;
    this._startCurrentTrack();
    // Smooth 1.8s natural fade-in (tau = 0.48s reaches ~97% in 1.8s)
    this._fadeGainTo(this.volume, 0.48);
    this._emit();
  }

  _fadeOutAndStop(keepInTabState = false) {
    if (this.fadeOutTimer) {
      clearTimeout(this.fadeOutTimer);
      this.fadeOutTimer = null;
    }
    this._detachGestureUnlock();
    this.awaitingGesture = false;

    if (!this.ctx || !this.isPlaying) {
      this.isPlaying = false;
      this._clearTrackNodes();
      if (!keepInTabState) this._emit();
      return;
    }

    // Smooth 1.2s natural fade-out (tau = 0.28s drops to silence in ~1.2s)
    this._fadeGainTo(0.0001, 0.28);
    this.isPlaying = false;
    this._emit();

    this.fadeOutTimer = setTimeout(() => {
      if (this.isPlaying) return;
      this._clearTrackNodes();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      this.fadeOutTimer = null;
    }, 1250);
  }

  _handleVisibilityChange() {
    if (!this.isInTab || !this.enabled) return;
    if (document.hidden) {
      this._fadeOutAndStop(true);
    } else {
      this._startAndFadeIn();
    }
  }

  enterTab({ enabled, track, volume, customUrl } = {}) {
    this.isInTab = true;
    if (typeof enabled === 'boolean') this.enabled = enabled;
    if (typeof track === 'string' && track) this.track = track;
    if (typeof customUrl === 'string') this.customUrl = customUrl;
    if (Number.isFinite(Number(volume))) this.volume = Math.max(0.02, Math.min(1, Number(volume)));

    if (this.enabled) {
      this._startAndFadeIn();
    } else {
      this._emit();
    }
  }

  leaveTab() {
    this.isInTab = false;
    this._fadeOutAndStop(false);
  }

  setEnabled(nextEnabled) {
    this.enabled = Boolean(nextEnabled);
    if (!this.isInTab) {
      this._emit();
      return;
    }
    if (this.enabled) {
      this._startAndFadeIn();
    } else {
      this._fadeOutAndStop(false);
    }
  }

  setVolume(vol) {
    const clean = Math.max(0.02, Math.min(1, Number(vol) || 0.28));
    this.volume = clean;
    if (this.isPlaying && this.ctx) {
      this._fadeGainTo(clean, 0.08);
    }
    this._emit();
  }

  setTrack(trackId, customUrl = '') {
    this.track = trackId || 'midnight-piano';
    if (customUrl) this.customUrl = customUrl;
    if (this.isInTab && this.enabled) {
      if (this.isPlaying && this.ctx) {
        // Gentle 0.35s crossfade swap
        this._fadeGainTo(0.0001, 0.12);
        setTimeout(() => {
          if (!this.isInTab || !this.enabled) return;
          this._startCurrentTrack();
          this._fadeGainTo(this.volume, 0.35);
          this._emit();
        }, 380);
      } else {
        this._startAndFadeIn();
      }
    } else {
      this._emit();
    }
  }
}

export const aladinAudio = new AladinSoundEngine();
