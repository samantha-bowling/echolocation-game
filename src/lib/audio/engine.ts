import { Position } from '../game/coords';
import { getDirection } from '../game/distance';

export interface AudioTheme {
  id: string;
  name: string;
  baseFrequency: number;
  waveform: OscillatorType;
  description: string;
  // Enhancement properties
  filterEnabled?: boolean;
  filterFrequency?: number;
  filterSweep?: number;
  detuneAmount?: number;
  tremoloEnabled?: boolean;
  tremoloRate?: number;
  noiseAmount?: number;
  frequencySweepMultiplier?: number; // For dolphin chirp effect
}

export const AUDIO_THEMES: AudioTheme[] = [
  {
    id: 'sonar',
    name: 'Classic Sonar',
    baseFrequency: 440,
    waveform: 'sine',
    description: 'Clean underwater sweep',
    filterEnabled: true,
    filterFrequency: 800,
    filterSweep: 400,
  },
  {
    id: 'submarine',
    name: 'Submarine Sonar',
    baseFrequency: 220,
    waveform: 'sine',
    description: 'Deep bass pulse',
    filterEnabled: true,
    filterFrequency: 600,
    filterSweep: 300,
  },
  {
    id: 'biosonar',
    name: 'Bio Sonar',
    baseFrequency: 800,
    waveform: 'sine',
    description: 'Natural echolocation',
    filterEnabled: true,
    filterFrequency: 1200,
    filterSweep: 600,
    noiseAmount: 0.2,
  },
  {
    id: 'dolphin',
    name: 'Dolphin Chirp',
    baseFrequency: 800,
    waveform: 'sine',
    description: 'Natural frequency sweep',
    frequencySweepMultiplier: 1.5, // Sweeps from 800Hz to 1200Hz
  },
];

/** Half-width of the audio "stage" in panner units. */
const SPATIAL_RANGE = 10;
/** How far in front of the listener sources sit. */
const SOURCE_DEPTH = 2;

/**
 * How a decoy gives itself away when it answers a ping.
 * - dry: no echo tail at all
 * - clipped: the tail stops after one faint echo
 * - flat: full tail, pitched about 6% below the real echo of the same ping
 * - late: sounds right but lands at least 120 ms after the real echo
 *
 * Flat and late are measured against the real echo (see resolveReturns), so
 * where a decoy sits can never make it sound like a real contact: a decoy
 * above you is still flatter than the target, a near decoy still arrives
 * after it.
 */
export type EchoTell = 'dry' | 'clipped' | 'flat' | 'late';

/** A contact that answers a ping: the real target (no tell) or a decoy. */
export interface EchoSource {
  position: Position;
  tell?: EchoTell;
}

export interface ReturnShape {
  /** Seconds added on top of the normal travel time */
  extraDelay: number;
  pitchMultiplier: number;
  /** Echoes in the tail after the main return (the real target has 3) */
  tailCount: number;
}

export const REAL_RETURN: ReturnShape = { extraDelay: 0, pitchMultiplier: 1, tailCount: 3 };

export function getReturnShape(tell?: EchoTell): ReturnShape {
  switch (tell) {
    case 'dry': return { ...REAL_RETURN, tailCount: 0 };
    case 'clipped': return { ...REAL_RETURN, tailCount: 1 };
    case 'flat': return { ...REAL_RETURN, pitchMultiplier: 0.94 };
    case 'late': return { ...REAL_RETURN, extraDelay: 0.12 };
    default: return REAL_RETURN;
  }
}

/**
 * Seconds between the outgoing ping and a return, from 80 ms (on top of the
 * contact) to 400 ms (across the arena). Spreads the returns of several
 * contacts apart so each can be heard on its own.
 */
export function getTravelDelay(normalizedDistance: number): number {
  return 0.08 + Math.min(1, Math.max(0, normalizedDistance)) * 0.32;
}

/** Timing and pitch of one return, before any giveaway is applied. */
export function getNaturalReturn(userPosition: Position, targetPosition: Position, maxDistance: number) {
  const direction = getDirection(userPosition, targetPosition);
  const normalizedDistance = Math.min(direction.distance / Math.max(1, maxDistance), 1);
  return {
    normalizedDistance,
    delay: getTravelDelay(normalizedDistance),
    // Slightly lower when the contact is below, slightly higher when far
    pitchModifier: 1 - (direction.verticalRatio * 0.1) + (normalizedDistance * 0.05),
  };
}

export interface ResolvedReturn {
  position: Position;
  normalizedDistance: number;
  /** Seconds after the ping */
  delay: number;
  /** Multiplies the theme's base frequency */
  pitchModifier: number;
  tailCount: number;
}

/**
 * Work out when and at what pitch every contact answers a ping. The first
 * source without a giveaway is the real echo; flat and late decoys are
 * shaped relative to it.
 */
export function resolveReturns(userPosition: Position, sources: EchoSource[], maxDistance: number): ResolvedReturn[] {
  const real = sources.find(s => !s.tell);
  const reference = real ? getNaturalReturn(userPosition, real.position, maxDistance) : null;
  return sources.map(source => {
    const natural = getNaturalReturn(userPosition, source.position, maxDistance);
    const shape = getReturnShape(source.tell);
    let delay = natural.delay;
    let pitchModifier = natural.pitchModifier;
    if (source.tell === 'flat') {
      pitchModifier = Math.min(pitchModifier, reference?.pitchModifier ?? pitchModifier) * shape.pitchMultiplier;
    }
    if (source.tell === 'late') {
      delay = Math.max(delay, reference?.delay ?? delay) + shape.extraDelay;
    }
    return { position: source.position, normalizedDistance: natural.normalizedDistance, delay, pitchModifier, tailCount: shape.tailCount };
  });
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private currentTheme: AudioTheme = AUDIO_THEMES[0];
  private volume: number = 0.7;
  private canvasWidth: number = 1000;
  private canvasHeight: number = 1000;
  private noiseBufferCache: Map<string, AudioBuffer> = new Map();

  initialize(canvasWidth: number = this.canvasWidth, canvasHeight: number = this.canvasHeight) {
    // Store canvas dimensions even when the context already exists
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;

    if (this.context) {
      this.resume();
      return;
    }
    
    // iPhones treat web audio as "ambient" by default, so the silent switch
    // mutes the whole game. Declaring it as playback (Safari 17+) keeps the
    // pings audible; older versions ignore this and still follow the switch.
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
    } catch {
      /* not supported: nothing to do */
    }

    this.context = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    this.masterGain = this.context.createGain();
    this.masterGain.connect(this.context.destination);
    this.masterGain.gain.value = this.volume;
    
    // Listener ("ears") sits at the origin, facing into the screen.
    // Each ping places the sound relative to this listener (see playPing).
    const listener = this.context.listener;
    if (listener.positionX) {
      listener.positionX.value = 0;
      listener.positionY.value = 0;
      listener.positionZ.value = 0;
      listener.forwardX.value = 0;
      listener.forwardY.value = 0;
      listener.forwardZ.value = -1;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    } else {
      listener.setPosition(0, 0, 0);
      listener.setOrientation(0, 0, -1, 0, 1, 0);
    }
    
    // Pre-generate common noise buffers for performance
    this.preGenerateNoiseBuffers();
  }

  /**
   * Make sure a context exists and is running.
   * Browsers create AudioContexts "suspended" until a user gesture; calling
   * resume() from inside the click that triggers a ping unlocks audio on
   * page refreshes and deep links (e.g. loading /classic directly).
   */
  private ensureRunning(): boolean {
    if (!this.context || !this.masterGain) {
      this.initialize();
    }
    if (!this.context || !this.masterGain) return false;
    this.resume();
    return true;
  }

  private resume() {
    if (this.context && this.context.state === 'suspended') {
      this.context.resume().catch(() => {
        /* resume can reject outside a user gesture; the next ping retries */
      });
    }
  }

  /**
   * Pause audio processing without tearing down the context.
   * Game screens call this on unmount instead of closing the context, so
   * navigating between screens doesn't create a new AudioContext each time.
   */
  suspend() {
    if (this.context && this.context.state === 'running') {
      this.context.suspend().catch(() => {});
    }
  }

  /**
   * Pre-generate common noise buffer durations for performance
   * Avoids regenerating buffers on every ping
   */
  private preGenerateNoiseBuffers() {
    if (!this.context) return;
    
    const commonDurations = [0.05, 0.1, 0.15, 0.2]; // Common noise durations in seconds
    const noiseAmounts = [0.1, 0.15, 0.2]; // Common noise levels
    
    for (const duration of commonDurations) {
      for (const amount of noiseAmounts) {
        const key = `${duration}_${amount}`;
        if (!this.noiseBufferCache.has(key)) {
          const buffer = this.createNoiseBuffer(duration, amount);
          if (buffer) {
            this.noiseBufferCache.set(key, buffer);
          }
        }
      }
    }
  }

  /**
   * Get or create a cached noise buffer
   * Returns cached buffer if available, creates and caches if not
   */
  private getNoiseBuffer(duration: number, amount: number): AudioBuffer | null {
    if (!this.context) return null;
    
    const key = `${duration}_${amount}`;
    
    // Return cached buffer if available
    if (this.noiseBufferCache.has(key)) {
      return this.noiseBufferCache.get(key)!;
    }
    
    // Create, cache, and return new buffer
    const buffer = this.createNoiseBuffer(duration, amount);
    if (buffer) {
      this.noiseBufferCache.set(key, buffer);
    }
    return buffer;
  }

  /**
   * Create a noise buffer with given duration and amount
   */
  private createNoiseBuffer(duration: number, amount: number): AudioBuffer | null {
    if (!this.context) return null;
    
    const bufferSize = this.context.sampleRate * duration;
    const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * amount;
    }
    
    return buffer;
  }

  setTheme(themeId: string) {
    const theme = AUDIO_THEMES.find(t => t.id === themeId);
    if (theme) {
      this.currentTheme = theme;
    }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  /**
   * Update canvas dimensions without re-initializing the audio context
   */
  updateDimensions(canvasWidth: number, canvasHeight: number) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
  }

  /**
   * Map a ping to a 3D position relative to the listener.
   *
   * The listener stands where the player clicked. The sound comes from the
   * direction of the target as heard from that spot, so every ping carries
   * both direction (stereo/HRTF) and distance (loudness, depth, pitch), and
   * pinging from different spots lets the player triangulate.
   */
  static getRelativeSourcePosition(
    userPosition: Position,
    targetPosition: Position,
    maxDistance: number
  ): { x: number; y: number; z: number } {
    const scale = SPATIAL_RANGE / Math.max(1, maxDistance);
    return {
      x: (targetPosition.x - userPosition.x) * scale,
      // Screen Y grows downward; audio Y grows upward
      y: -(targetPosition.y - userPosition.y) * scale,
      // Keep sources slightly in front of the listener for a stable HRTF image
      z: -SOURCE_DEPTH,
    };
  }

  private createSpatialPanner(position: { x: number; y: number; z: number }): PannerNode {
    const panner = this.context!.createPanner();
    panner.panningModel = 'HRTF';
    // Loudness is controlled explicitly from game distance (see playPing),
    // so the panner only handles direction and doesn't double-attenuate.
    panner.distanceModel = 'linear';
    panner.rolloffFactor = 0;
    panner.refDistance = 1;
    panner.maxDistance = 10000;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;
    panner.coneOuterGain = 0;

    if (panner.positionX) {
      panner.positionX.value = position.x;
      panner.positionY.value = position.y;
      panner.positionZ.value = position.z;
    } else {
      panner.setPosition(position.x, position.y, position.z);
    }
    return panner;
  }

  /**
   * Play a ping and its return from one contact.
   */
  playPing(userPosition: Position, targetPosition: Position, maxDistance: number) {
    this.playPingWithReturns(userPosition, [{ position: targetPosition }], maxDistance);
  }

  /**
   * Play a ping and the returns from every contact that answers it: the real
   * target plus any decoys, each shaped by its giveaway (see getReturnShape).
   */
  playPingWithReturns(userPosition: Position, sources: EchoSource[], maxDistance: number) {
    if (!this.ensureRunning()) return;
    const pingTime = this.context!.currentTime;
    this.playOutgoingTick(pingTime);
    for (const ret of resolveReturns(userPosition, sources, maxDistance)) {
      this.scheduleReturn(userPosition, ret, maxDistance, pingTime);
    }
  }

  /** Short, quiet, centered tick marking the moment the ping goes out. */
  private playOutgoingTick(at: number) {
    const ctx = this.context!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.08, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(at);
    osc.stop(at + 0.04);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  /**
   * Schedule one return (the echo of a single contact) with binaural 3D audio,
   * positioned relative to the spot the player pinged from.
   */
  private scheduleReturn(
    userPosition: Position,
    ret: ResolvedReturn,
    maxDistance: number,
    pingTime: number
  ) {
    const ctx = this.context!;
    const master = this.masterGain!;
    const theme = this.currentTheme;

    const { normalizedDistance } = ret;
    const sourcePosition = AudioEngine.getRelativeSourcePosition(userPosition, ret.position, maxDistance);
    const shape = { tailCount: ret.tailCount };

    // The return arrives after a travel time that grows with distance
    // (late decoys arrive after the real echo; see resolveReturns).
    const now = pingTime + ret.delay;
    const baseDuration = 0.6;
    const volumeByDistance = Math.max(0.1, 1 - normalizedDistance * 0.7);
    const peakGain = volumeByDistance * 0.6;

    const baseFreq = theme.baseFrequency * ret.pitchModifier;

    const oscillator = ctx.createOscillator();
    oscillator.type = theme.waveform;
    oscillator.frequency.setValueAtTime(baseFreq, now);
    if (theme.frequencySweepMultiplier) {
      oscillator.frequency.exponentialRampToValueAtTime(baseFreq * theme.frequencySweepMultiplier, now + 0.5);
    }
    if (theme.detuneAmount) {
      oscillator.detune.value = theme.detuneAmount;
    }

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(peakGain, now);
    gainNode.gain.exponentialRampToValueAtTime(Math.min(0.15, peakGain), now + baseDuration * 0.3);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + baseDuration);

    // Optional tremolo
    let tremolo: OscillatorNode | null = null;
    let tremoloGain: GainNode | null = null;
    if (theme.tremoloEnabled && theme.tremoloRate) {
      tremolo = ctx.createOscillator();
      tremoloGain = ctx.createGain();
      tremolo.frequency.value = theme.tremoloRate;
      tremoloGain.gain.value = 0.3;
      tremolo.connect(tremoloGain);
      tremoloGain.connect(gainNode.gain);
      tremolo.start(now);
      tremolo.stop(now + baseDuration);
    }

    // Optional lowpass filter with sweep
    let filterNode: BiquadFilterNode | null = null;
    if (theme.filterEnabled && theme.filterFrequency) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.Q.value = 5;
      filterNode.frequency.setValueAtTime(theme.filterFrequency, now);
      if (theme.filterSweep) {
        filterNode.frequency.exponentialRampToValueAtTime(
          Math.max(20, theme.filterFrequency - theme.filterSweep),
          now + baseDuration
        );
      }
    }

    const panner = this.createSpatialPanner(sourcePosition);

    // Optional noise burst (cached buffers)
    let noiseSource: AudioBufferSourceNode | null = null;
    let noiseGain: GainNode | null = null;
    if (theme.noiseAmount) {
      const buffer = this.getNoiseBuffer(0.05, theme.noiseAmount);
      if (buffer) {
        noiseSource = ctx.createBufferSource();
        noiseSource.buffer = buffer;
        noiseGain = ctx.createGain();
        noiseGain.gain.value = volumeByDistance * 0.5;
        noiseSource.connect(noiseGain);
        noiseGain.connect(panner);
        noiseSource.start(now);
        noiseSource.stop(now + 0.05);
      }
    }

    // oscillator → gain → filter (optional) → panner → master
    oscillator.connect(gainNode);
    if (filterNode) {
      gainNode.connect(filterNode);
      filterNode.connect(panner);
    } else {
      gainNode.connect(panner);
    }
    panner.connect(master);

    oscillator.start(now);
    oscillator.stop(now + baseDuration);

    oscillator.onended = () => {
      oscillator.disconnect();
      gainNode.disconnect();
      panner.disconnect();
      filterNode?.disconnect();
      noiseSource?.disconnect();
      noiseGain?.disconnect();
      tremolo?.disconnect();
      tremoloGain?.disconnect();
    };

    // Echo tail: same direction, progressively deeper, quieter and lower.
    // Farther targets get longer gaps between echoes.
    if (shape.tailCount > 0) {
      const echoCount = shape.tailCount;
      const echoDelay = 0.12 * (0.5 + normalizedDistance * 0.5);
      const echoDecay = 0.6;
      const echoDuration = baseDuration * 0.6;

      for (let i = 1; i <= echoCount; i++) {
        const echoStart = now + echoDelay * i;
        const echoVolume = volumeByDistance * Math.pow(echoDecay, i) * 0.4;

        const echoOsc = ctx.createOscillator();
        echoOsc.type = theme.waveform;
        echoOsc.frequency.setValueAtTime(baseFreq * (1 - i * 0.02), echoStart);

        const echoGain = ctx.createGain();
        // Start each echo at full volume at its own start time, then decay.
        echoGain.gain.setValueAtTime(0, now);
        echoGain.gain.setValueAtTime(echoVolume, echoStart);
        echoGain.gain.exponentialRampToValueAtTime(0.001, echoStart + echoDuration);

        const echoPanner = this.createSpatialPanner({
          ...sourcePosition,
          z: sourcePosition.z - i * 0.3,
        });

        echoOsc.connect(echoGain);
        echoGain.connect(echoPanner);
        echoPanner.connect(master);

        echoOsc.start(echoStart);
        echoOsc.stop(echoStart + echoDuration);
        echoOsc.onended = () => {
          echoOsc.disconnect();
          echoGain.disconnect();
          echoPanner.disconnect();
        };
      }
    }
  }

  /**
   * Play preview of current theme
   */
  playPreview(themeId?: string) {
    if (!this.ensureRunning()) return;
    const ctx = this.context!;
    const master = this.masterGain!;

    const theme = themeId 
      ? AUDIO_THEMES.find(t => t.id === themeId) || this.currentTheme
      : this.currentTheme;
    
    const baseDuration = 0.8; // Extended from 0.4s
    const now = ctx.currentTime;
    
    // Create main oscillator
    const oscillator = ctx.createOscillator();
    oscillator.type = theme.waveform;
    oscillator.frequency.value = theme.baseFrequency;
    
    // Apply frequency sweep for dolphin theme
    if (theme.frequencySweepMultiplier) {
      oscillator.frequency.setValueAtTime(theme.baseFrequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(
        theme.baseFrequency * theme.frequencySweepMultiplier,
        now + baseDuration * 0.6
      );
    }
    
    // Apply detune if theme supports it
    if (theme.detuneAmount) {
      oscillator.detune.value = theme.detuneAmount;
    }
    
    const gainNode = ctx.createGain();
    
    // Create filter if theme supports it
    let filterNode: BiquadFilterNode | null = null;
    if (theme.filterEnabled && theme.filterFrequency) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.frequency.value = theme.filterFrequency;
      filterNode.Q.value = 5;
      
      // Apply filter sweep if theme supports it
      if (theme.filterSweep) {
        filterNode.frequency.setValueAtTime(theme.filterFrequency, now);
        filterNode.frequency.exponentialRampToValueAtTime(
          theme.filterFrequency - theme.filterSweep,
          now + baseDuration
        );
      }
    }
    
    // Multi-stage decay envelope for more natural reverb tail
    gainNode.gain.setValueAtTime(0.5, now);
    gainNode.gain.exponentialRampToValueAtTime(0.2, now + baseDuration * 0.4);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + baseDuration);
    
    // Connect nodes
    oscillator.connect(gainNode);
    if (filterNode) {
      gainNode.connect(filterNode);
      filterNode.connect(master);
    } else {
      gainNode.connect(master);
    }
    
    oscillator.start(now);
    oscillator.stop(now + baseDuration);
    
    // Add echo repetitions for more realistic sonar feel
    const echoCount = 3;
    const echoDelay = 0.15;
    const echoDecay = 0.6;
    
    for (let i = 1; i <= echoCount; i++) {
      const echoOsc = ctx.createOscillator();
      const echoGain = ctx.createGain();
      
      echoOsc.type = theme.waveform;
      // Slightly lower pitch for each echo (Doppler effect)
      const echoFreq = theme.baseFrequency * (1 - i * 0.02);
      echoOsc.frequency.value = echoFreq;
      
      // Apply frequency sweep to echo if dolphin theme
      if (theme.frequencySweepMultiplier) {
        const echoStart = now + (echoDelay * i);
        echoOsc.frequency.setValueAtTime(echoFreq, echoStart);
        echoOsc.frequency.exponentialRampToValueAtTime(
          echoFreq * theme.frequencySweepMultiplier,
          echoStart + baseDuration * 0.5
        );
      }
      
      const echoVolume = 0.5 * Math.pow(echoDecay, i);
      echoGain.gain.setValueAtTime(echoVolume, now + (echoDelay * i));
      
      // Echo filter
      let echoFilter: BiquadFilterNode | null = null;
      if (theme.filterEnabled && theme.filterFrequency) {
        echoFilter = ctx.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = theme.filterFrequency;
        echoFilter.Q.value = 5;
      }
      
      echoOsc.connect(echoGain);
      if (echoFilter) {
        echoGain.connect(echoFilter);
        echoFilter.connect(master);
      } else {
        echoGain.connect(master);
      }
      
      const echoStart = now + (echoDelay * i);
      const echoDuration = baseDuration * 0.7;
      
      echoOsc.start(echoStart);
      echoGain.gain.exponentialRampToValueAtTime(0.01, echoStart + echoDuration);
      echoOsc.stop(echoStart + echoDuration);
      
      // Cleanup echo nodes
      echoOsc.onended = () => {
        echoOsc.disconnect();
        echoGain.disconnect();
        if (echoFilter) echoFilter.disconnect();
      };
    }
    
    // Cleanup main nodes
    oscillator.onended = () => {
      oscillator.disconnect();
      gainNode.disconnect();
      if (filterNode) filterNode.disconnect();
    };
  }

  /**
   * Play success sound
   */
  playSuccess() {
    if (!this.ensureRunning()) return;
    const ctx = this.context!;
    const master = this.masterGain!;

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, now); // C5
    oscillator.frequency.exponentialRampToValueAtTime(783.99, now + 0.2); // G5
    
    gainNode.gain.setValueAtTime(0.4, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    
    oscillator.connect(gainNode);
    gainNode.connect(master);
    
    oscillator.start(now);
    oscillator.stop(now + 0.4);
    
    oscillator.onended = () => {
      oscillator.disconnect();
      gainNode.disconnect();
    };
  }

  /**
   * Play failure sound
   */
  playFailure() {
    if (!this.ensureRunning()) return;
    const ctx = this.context!;
    const master = this.masterGain!;

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(200, now);
    oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.3);
    
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    
    oscillator.connect(gainNode);
    gainNode.connect(master);
    
    oscillator.start(now);
    oscillator.stop(now + 0.3);
    
    oscillator.onended = () => {
      oscillator.disconnect();
      gainNode.disconnect();
    };
  }

  cleanup() {
    if (this.context) {
      this.context.close();
      this.context = null;
      this.masterGain = null;
    }
    // Clear buffer cache
    this.noiseBufferCache.clear();
  }
}

// Singleton instance
export const audioEngine = new AudioEngine();
