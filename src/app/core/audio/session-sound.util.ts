export type SoundProfile = 'bowl' | 'orbit' | 'crystal' | 'drop';

export type SessionSoundCue =
  | 'focus_start'
  | 'focus_complete'
  | 'break_start'
  | 'break_complete';

export interface SessionSoundOptions {
  readonly profile: SoundProfile;
  readonly volume: number;
}

interface NoteStep {
  readonly freq: number;
  readonly delaySec: number;
  readonly durationSec: number;
  readonly slideRatio?: number;
}

interface ProfileVoiceConfig {
  readonly oscillatorType: OscillatorType;
  readonly overtoneType: OscillatorType;
  readonly harmonicRatio: number;
  readonly harmonicGainFactor: number;
  readonly attackSec: number;
  readonly decayMultiplier: number;
  readonly maxGain: number;
  readonly defaultSlideRatio?: number;
  readonly echoDelaySec?: number;
  readonly echoGainFactor?: number;
}

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

const PROFILE_VOICES: Record<SoundProfile, ProfileVoiceConfig> = {
  // Warm harmonic singing bowl
  bowl: {
    oscillatorType: 'sine',
    overtoneType: 'sine',
    harmonicRatio: 2,
    harmonicGainFactor: 0.34,
    attackSec: 0.045,
    decayMultiplier: 1.35,
    maxGain: 0.16,
  },
  // Modern Pixel / Android "Orbit"-inspired airy synth pulse with gentle shimmer echo
  orbit: {
    oscillatorType: 'sine',
    overtoneType: 'triangle',
    harmonicRatio: 1.5,
    harmonicGainFactor: 0.3,
    attackSec: 0.015,
    decayMultiplier: 0.85,
    maxGain: 0.15,
    defaultSlideRatio: 1.015,
    echoDelaySec: 0.14,
    echoGainFactor: 0.28,
  },
  // Clean iOS-inspired glass marimba / tri-tone chime
  crystal: {
    oscillatorType: 'triangle',
    overtoneType: 'sine',
    harmonicRatio: 2.756,
    harmonicGainFactor: 0.38,
    attackSec: 0.008,
    decayMultiplier: 0.72,
    maxGain: 0.14,
  },
  // Organic bamboo water-drop pitch bend
  drop: {
    oscillatorType: 'sine',
    overtoneType: 'sine',
    harmonicRatio: 2.0,
    harmonicGainFactor: 0.18,
    attackSec: 0.006,
    decayMultiplier: 0.42,
    maxGain: 0.17,
    defaultSlideRatio: 1.28,
  },
};

const CUE_MELODIES: Record<SessionSoundCue, readonly NoteStep[]> = {
  // Gentle upward fifth signaling entry into deep focus
  focus_start: [
    { freq: 440.0, delaySec: 0, durationSec: 0.45 },
    { freq: 659.25, delaySec: 0.14, durationSec: 0.65 },
  ],
  // Resonant triad signaling completed focus block
  focus_complete: [
    { freq: 523.25, delaySec: 0, durationSec: 0.72 },
    { freq: 659.25, delaySec: 0.13, durationSec: 0.82 },
    { freq: 783.99, delaySec: 0.26, durationSec: 1.1 },
  ],
  // Warm downward release signaling start of rest
  break_start: [
    { freq: 659.25, delaySec: 0, durationSec: 0.52 },
    { freq: 440.0, delaySec: 0.16, durationSec: 0.78 },
  ],
  // Bright double pulse signaling return from rest to focus
  break_complete: [
    { freq: 523.25, delaySec: 0, durationSec: 0.42 },
    { freq: 698.46, delaySec: 0.16, durationSec: 0.68 },
  ],
};

function scheduleVoiceNote(
  ctx: AudioContext,
  start: number,
  duration: number,
  freq: number,
  peakGain: number,
  voice: ProfileVoiceConfig,
  slideRatio?: number
): void {
  const stop = start + duration;
  const effectiveSlide = slideRatio ?? voice.defaultSlideRatio;

  const mainOsc = ctx.createOscillator();
  const overtoneOsc = ctx.createOscillator();
  const mainGain = ctx.createGain();
  const overtoneGain = ctx.createGain();

  mainOsc.type = voice.oscillatorType;
  mainOsc.frequency.setValueAtTime(freq, start);
  if (effectiveSlide && effectiveSlide !== 1) {
    mainOsc.frequency.exponentialRampToValueAtTime(
      freq * effectiveSlide,
      start + Math.min(0.14, duration * 0.45)
    );
  }

  overtoneOsc.type = voice.overtoneType;
  overtoneOsc.frequency.setValueAtTime(freq * voice.harmonicRatio, start);

  mainGain.gain.setValueAtTime(0.0001, start);
  mainGain.gain.exponentialRampToValueAtTime(peakGain, start + voice.attackSec);
  mainGain.gain.exponentialRampToValueAtTime(0.0001, stop);

  overtoneGain.gain.setValueAtTime(0.0001, start);
  overtoneGain.gain.exponentialRampToValueAtTime(
    Math.max(0.0005, peakGain * voice.harmonicGainFactor),
    start + voice.attackSec
  );
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.72);

  mainOsc.connect(mainGain);
  overtoneOsc.connect(overtoneGain);
  mainGain.connect(ctx.destination);
  overtoneGain.connect(ctx.destination);

  mainOsc.start(start);
  overtoneOsc.start(start);
  mainOsc.stop(stop + 0.03);
  overtoneOsc.stop(stop + 0.03);
}

/**
 * Synthesizes one of four ritual Pomodoro cues in the chosen acoustic profile
 * (bowl, orbit, crystal, drop) using native Web Audio API.
 */
export function playSessionSound(
  win: Window | null | undefined,
  cue: SessionSoundCue,
  options: SessionSoundOptions
): boolean {
  if (!win) return false;

  const clampedVol = Math.min(100, Math.max(0, Number.isFinite(options.volume) ? options.volume : 70));
  if (clampedVol <= 0) return false;

  const audioWin = win as AudioWindow;
  const AudioCtx = audioWin.AudioContext ?? audioWin.webkitAudioContext;
  if (typeof AudioCtx !== 'function') return false;

  const voice = PROFILE_VOICES[options.profile] ?? PROFILE_VOICES.bowl;
  const notes = CUE_MELODIES[cue];
  const peakGain = Math.max(0.001, (clampedVol / 100) * voice.maxGain);

  try {
    const ctx = new AudioCtx();
    const baseTime = ctx.currentTime + 0.01;
    let lastStop = baseTime;

    for (const note of notes) {
      const start = baseTime + note.delaySec;
      const duration = Math.max(0.16, note.durationSec * voice.decayMultiplier);
      scheduleVoiceNote(ctx, start, duration, note.freq, peakGain, voice, note.slideRatio);
      if (start + duration > lastStop) {
        lastStop = start + duration;
      }

      if (voice.echoDelaySec && voice.echoGainFactor) {
        const echoStart = start + voice.echoDelaySec;
        const echoDuration = Math.max(0.14, duration * 0.65);
        scheduleVoiceNote(
          ctx,
          echoStart,
          echoDuration,
          note.freq,
          Math.max(0.0008, peakGain * voice.echoGainFactor),
          voice,
          1
        );
        if (echoStart + echoDuration > lastStop) {
          lastStop = echoStart + echoDuration;
        }
      }
    }

    const closeDelayMs = Math.ceil((lastStop - baseTime + 0.16) * 1000);
    win.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, closeDelayMs);

    return true;
  } catch {
    return false;
  }
}
