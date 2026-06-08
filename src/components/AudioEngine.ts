/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class AudioEngine {
  private ctx: AudioContext | null = null;
  private mainGain: GainNode | null = null;
  
  // Real-time violin drone ensemble variables
  private stringOsc1: OscillatorNode | null = null;
  private stringOsc2: OscillatorNode | null = null;
  private stringOsc3: OscillatorNode | null = null;
  private stringGain: GainNode | null = null;
  private stringFilter: BiquadFilterNode | null = null;
  private vibratoLfo: OscillatorNode | null = null;
  private vibratoGain: GainNode | null = null;

  // Active violin solo voice (for expressively gliding melodies)
  private soloOsc1: OscillatorNode | null = null;
  private soloOsc2: OscillatorNode | null = null;
  private soloGain: GainNode | null = null;
  private soloFilter: BiquadFilterNode | null = null;
  private soloVibratoLfo: OscillatorNode | null = null;

  // Left & Right spatial nodes
  private leftPan: StereoPannerNode | null = null;
  private rightPan: StereoPannerNode | null = null;

  private isMuted: boolean = false;
  private initialized: boolean = false;

  constructor() {}

  public init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.mainGain = this.ctx.createGain();
      this.mainGain.gain.setValueAtTime(0.32, this.ctx.currentTime);
      this.mainGain.connect(this.ctx.destination);

      // 1. Setup the backing Violin String Ensemble
      this.setupBackingStrings();
      
      // 2. Setup Solo Violin Voice for melodic responsiveness
      this.setupSoloStringVoice();

      // 3. Setup spatial stereophonic nodes
      this.setupOrbPanNodes();

      this.initialized = true;

      // Start background ensemble
      this.startBackingStrings();
    } catch (e) {
      console.warn("Web Audio API not supported or blocked: ", e);
    }
  }

  private setupBackingStrings() {
    if (!this.ctx || !this.mainGain) return;

    this.stringGain = this.ctx.createGain();
    this.stringGain.gain.setValueAtTime(0, this.ctx.currentTime);

    // Warm resonant wood filter
    this.stringFilter = this.ctx.createBiquadFilter();
    this.stringFilter.type = 'lowpass';
    this.stringFilter.frequency.setValueAtTime(450, this.ctx.currentTime);
    this.stringFilter.Q.setValueAtTime(1.8, this.ctx.currentTime);

    this.stringGain.connect(this.stringFilter);
    this.stringFilter.connect(this.mainGain);

    // Detuned rich string oscillators (classic ensemble formula)
    // Low root (G2)
    this.stringOsc1 = this.ctx.createOscillator();
    this.stringOsc1.type = 'sawtooth';
    this.stringOsc1.frequency.setValueAtTime(98.00, this.ctx.currentTime);

    // Detuned fifth (D3)
    this.stringOsc2 = this.ctx.createOscillator();
    this.stringOsc2.type = 'sawtooth';
    this.stringOsc2.frequency.setValueAtTime(146.83 + 0.4, this.ctx.currentTime);

    // Sweet octave (G3)
    this.stringOsc3 = this.ctx.createOscillator();
    this.stringOsc3.type = 'triangle';
    this.stringOsc3.frequency.setValueAtTime(196.00 - 0.5, this.ctx.currentTime);

    // Connect to string channel
    this.stringOsc1.connect(this.stringGain);
    this.stringOsc2.connect(this.stringGain);
    this.stringOsc3.connect(this.stringGain);

    // Setup Vibrato LFO for beautiful string warmth
    this.vibratoLfo = this.ctx.createOscillator();
    this.vibratoLfo.frequency.setValueAtTime(5.8, this.ctx.currentTime); // 5.8Hz natural viol vibrato
    
    this.vibratoGain = this.ctx.createGain();
    this.vibratoGain.gain.setValueAtTime(1.5, this.ctx.currentTime); // depth in Hz

    this.vibratoLfo.connect(this.vibratoGain);
    this.vibratoGain.connect(this.stringOsc1.frequency);
    this.vibratoGain.connect(this.stringOsc2.frequency);
    this.vibratoGain.connect(this.stringOsc3.frequency);
  }

  private startBackingStrings() {
    if (!this.ctx || !this.stringOsc1 || !this.stringOsc2 || !this.stringOsc3 || !this.vibratoLfo || !this.stringGain) return;

    this.stringOsc1.start();
    this.stringOsc2.start();
    this.stringOsc3.start();
    this.vibratoLfo.start();

    // Bowing fade-in
    this.stringGain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 3.0);
  }

  private setupSoloStringVoice() {
    if (!this.ctx || !this.mainGain) return;

    this.soloGain = this.ctx.createGain();
    this.soloGain.gain.setValueAtTime(0, this.ctx.currentTime);

    this.soloFilter = this.ctx.createBiquadFilter();
    this.soloFilter.type = 'lowpass';
    this.soloFilter.frequency.setValueAtTime(650, this.ctx.currentTime);
    this.soloFilter.Q.setValueAtTime(2.2, this.ctx.currentTime);

    this.soloGain.connect(this.soloFilter);
    this.soloFilter.connect(this.mainGain);

    // Symmetrical chorused solo oscillators representing the two stars in alignment
    this.soloOsc1 = this.ctx.createOscillator();
    this.soloOsc1.type = 'sawtooth';
    this.soloOsc1.frequency.setValueAtTime(293.66, this.ctx.currentTime); // D4 starting note

    this.soloOsc2 = this.ctx.createOscillator();
    this.soloOsc2.type = 'triangle';
    this.soloOsc2.frequency.setValueAtTime(293.66 + 0.8, this.ctx.currentTime);

    this.soloOsc1.connect(this.soloGain);
    this.soloOsc2.connect(this.soloGain);

    // Vibrant Solo Vibrato LFO
    this.soloVibratoLfo = this.ctx.createOscillator();
    this.soloVibratoLfo.frequency.setValueAtTime(6.2, this.ctx.currentTime); // Faster, more intense vibrato for solos

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(2.2, this.ctx.currentTime);

    this.soloVibratoLfo.connect(lfoGain);
    lfoGain.connect(this.soloOsc1.frequency);
    lfoGain.connect(this.soloOsc2.frequency);

    this.soloOsc1.start();
    this.soloOsc2.start();
    this.soloVibratoLfo.start();
  }

  private setupOrbPanNodes() {
    if (!this.ctx || !this.mainGain) return;

    try {
      this.leftPan = this.ctx.createStereoPanner();
      this.leftPan.pan.setValueAtTime(0, this.ctx.currentTime);
      this.leftPan.connect(this.mainGain);
    } catch (e) {
      this.leftPan = null;
    }

    try {
      this.rightPan = this.ctx.createStereoPanner();
      this.rightPan.pan.setValueAtTime(0, this.ctx.currentTime);
      this.rightPan.connect(this.mainGain);
    } catch (e) {
      this.rightPan = null;
    }
  }

  /**
   * Expressively slides the string chord or plays an elegant solo violin phrase.
   * Fades in gently like a bowed stroke, slides pitch, and sustains.
   */
  public playStringLegato(orb: 'left' | 'right', frequency: number, duration: number = 3.0) {
    if (!this.ctx || !this.soloOsc1 || !this.soloOsc2 || !this.soloGain || !this.soloFilter || this.isMuted) return;
    this.resume();

    // Portamento glide to next frequency representing the physical movement of the stars
    const nowCtx = this.ctx.currentTime;
    this.soloOsc1.frequency.setTargetAtTime(frequency, nowCtx, 0.45);
    this.soloOsc2.frequency.setTargetAtTime(frequency * 1.5, nowCtx, 0.45); // Harmony fifth

    // Adjust warmth filter dynamically with pitch (higher pitch = brighter)
    const filterFreq = Math.max(400, Math.min(1200, frequency * 2));
    this.soloFilter.frequency.setTargetAtTime(filterFreq, nowCtx, 0.3);

    // Delicate bowed volume envelope
    this.soloGain.gain.cancelScheduledValues(nowCtx);
    this.soloGain.gain.setValueAtTime(0.01, nowCtx);
    this.soloGain.gain.linearRampToValueAtTime(0.12, nowCtx + 0.35); // Bowing entry attack
    this.soloGain.gain.setValueAtTime(0.12, nowCtx + duration - 0.7);
    this.soloGain.gain.exponentialRampToValueAtTime(0.0001, nowCtx + duration);
  }

  /**
   * Play simple sparkling violin accents/plucks (pizzicato or bell chimes)
   */
  public playTinkle(orb: 'left' | 'right', frequency: number, duration: number = 2.0) {
    if (!this.ctx || !this.mainGain || this.isMuted) return;
    this.resume();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Use beautiful gentle triangle wave for delicate acoustic warm plucks
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);

    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.06, this.ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

    osc.connect(gain);
    
    if (orb === 'left' && this.leftPan) {
      gain.connect(this.leftPan);
    } else if (orb === 'right' && this.rightPan) {
      gain.connect(this.rightPan);
    } else {
      gain.connect(this.mainGain);
    }

    osc.start();
    osc.stop(this.ctx.currentTime + duration + 0.2);
  }

  /**
   * Adjust backing strings in real-time according to star dynamics or user vertical movement
   * speedPct ranges from 0 to 1 which represents the speed of vertical drag
   */
  public modulateViolinCore(speedPct: number) {
    if (!this.ctx || !this.stringFilter || !this.vibratoGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    
    // As things move faster or follow user mouse, make the string ensemble brighter (opening filter)
    const targetFilterHz = 350 + (speedPct * 450);
    this.stringFilter.frequency.setTargetAtTime(targetFilterHz, now, 0.4);

    // Increase natural vibrato velocity slightly with higher activity
    const lfoDepth = 1.0 + (speedPct * 3.5);
    this.vibratoGain.gain.setTargetAtTime(lfoDepth, now, 0.2);
  }

  /**
   * Update stereophonic space representation as they split
   */
  public updateStereoSeparation(separation: number) {
    if (!this.ctx || this.isMuted) return;
    const clamped = Math.max(0, Math.min(1, separation));
    
    if (this.leftPan) {
      this.leftPan.pan.setTargetAtTime(-clamped, this.ctx.currentTime, 0.4);
    }
    if (this.rightPan) {
      this.rightPan.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.4);
    }

    // Adapt background chord to minor major contrast as separation stretches
    if (this.stringOsc2 && this.stringOsc3) {
      const targetOsc2 = clamped > 0.1 ? 146.83 : 146.83;  // D3
      const targetOsc3 = clamped > 0.1 ? 220.00 : 196.00;  // G3 (root/minor) transition to A3 (major/open)
      
      this.stringOsc2.frequency.setTargetAtTime(targetOsc2, this.ctx.currentTime, 1.2);
      this.stringOsc3.frequency.setTargetAtTime(targetOsc3, this.ctx.currentTime, 1.2);
    }
  }

  public resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolume(vol: number) {
    if (this.mainGain && this.ctx) {
      this.mainGain.gain.setTargetAtTime(vol * 0.35, this.ctx.currentTime, 0.1);
    }
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.mainGain && this.ctx) {
      this.mainGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.32, this.ctx.currentTime, 0.1);
    }
    return this.isMuted;
  }

  public getIsMuted() {
    return this.isMuted;
  }
}

export const ambientAudio = new AudioEngine();
