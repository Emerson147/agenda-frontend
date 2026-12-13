import { playSessionSound } from './session-sound.util';

describe('session-sound.util', () => {
  it('returns false safely when window is null, volume is 0, or AudioContext is unavailable', () => {
    expect(playSessionSound(null, 'focus_start', { profile: 'bowl', volume: 70 })).toBeFalse();
    expect(playSessionSound({} as Window, 'focus_start', { profile: 'bowl', volume: 0 })).toBeFalse();
    expect(
      playSessionSound({ setTimeout: window.setTimeout.bind(window) } as unknown as Window, 'focus_start', {
        profile: 'orbit',
        volume: 80,
      })
    ).toBeFalse();
  });

  it('synthesizes all four ritual cues across bowl, orbit, crystal, and drop profiles', () => {
    const startedFrequencies: number[] = [];

    class MockAudioContext {
      currentTime = 0;
      destination = {};

      createOscillator() {
        return {
          type: 'sine',
          frequency: {
            setValueAtTime: (freq: number) => startedFrequencies.push(freq),
            exponentialRampToValueAtTime: jasmine.createSpy('exponentialRampToValueAtTime'),
          },
          connect: jasmine.createSpy('connect'),
          start: jasmine.createSpy('start'),
          stop: jasmine.createSpy('stop'),
        };
      }

      createGain() {
        return {
          gain: {
            setValueAtTime: jasmine.createSpy('setValueAtTime'),
            exponentialRampToValueAtTime: jasmine.createSpy('exponentialRampToValueAtTime'),
          },
          connect: jasmine.createSpy('connect'),
        };
      }

      close() {
        return Promise.resolve();
      }
    }

    const mockWindow = {
      AudioContext: MockAudioContext,
      setTimeout: jasmine.createSpy('setTimeout'),
    } as unknown as Window;

    expect(playSessionSound(mockWindow, 'focus_start', { profile: 'bowl', volume: 70 })).toBeTrue();
    expect(playSessionSound(mockWindow, 'focus_complete', { profile: 'orbit', volume: 85 })).toBeTrue();
    expect(playSessionSound(mockWindow, 'break_start', { profile: 'crystal', volume: 60 })).toBeTrue();
    expect(playSessionSound(mockWindow, 'break_complete', { profile: 'drop', volume: 50 })).toBeTrue();
    expect(startedFrequencies.length).toBeGreaterThanOrEqual(20);
  });
});
