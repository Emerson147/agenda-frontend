import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { StageOverlayService } from './stage-overlay.service';

describe('StageOverlayService', () => {
  let service: StageOverlayService;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StageOverlayService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.documentElement.classList.remove('vt-running', 'vt-dialog-open', 'vt-dialog-close', 'vt-exiting');
  });

  it('keeps vt-running active during exit when a superseded open transition aborts', async () => {
    let resolveFirst!: () => void;
    let rejectFirst!: (reason?: unknown) => void;
    let resolveSecond!: () => void;

    const firstFinished = new Promise<void>((resolve, reject) => {
      resolveFirst = resolve;
      rejectFirst = reject;
    });
    const secondFinished = new Promise<void>((resolve) => {
      resolveSecond = resolve;
    });

    let callCount = 0;
    const fakeStart = (cb: () => void) => {
      cb();
      callCount++;
      return {
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished: callCount === 1 ? firstFinished : secondFinished,
      };
    };

    const originalStart = (doc as unknown as { startViewTransition?: unknown }).startViewTransition;
    (doc as unknown as { startViewTransition?: unknown }).startViewTransition = fakeStart;

    try {
      const cleanupClose = jasmine.createSpy('cleanupClose');

      service.runViewTransition(() => {}, undefined, { rootClass: 'vt-dialog-open' });
      expect(doc.documentElement.classList.contains('vt-running')).toBeTrue();
      expect(doc.documentElement.classList.contains('vt-dialog-open')).toBeTrue();

      service.runViewTransition(() => {}, cleanupClose, {
        isExiting: true,
        rootClass: 'vt-dialog-close',
      });
      expect(doc.documentElement.classList.contains('vt-running')).toBeTrue();
      expect(doc.documentElement.classList.contains('vt-dialog-open')).toBeFalse();
      expect(doc.documentElement.classList.contains('vt-dialog-close')).toBeTrue();
      expect(doc.documentElement.classList.contains('vt-exiting')).toBeTrue();

      // Superseded open transition aborts while close is still in flight
      rejectFirst(new DOMException('Skipped', 'AbortError'));
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(doc.documentElement.classList.contains('vt-running')).toBeTrue();
      expect(doc.documentElement.classList.contains('vt-dialog-close')).toBeTrue();
      expect(doc.documentElement.classList.contains('vt-exiting')).toBeTrue();

      // Close finishes cleanly
      resolveSecond();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(doc.documentElement.classList.contains('vt-running')).toBeFalse();
      expect(doc.documentElement.classList.contains('vt-dialog-close')).toBeFalse();
      expect(doc.documentElement.classList.contains('vt-exiting')).toBeFalse();
      expect(cleanupClose).toHaveBeenCalledTimes(1);
    } finally {
      (doc as unknown as { startViewTransition?: unknown }).startViewTransition = originalStart;
      void resolveFirst;
    }
  });

  it('cancels the WAAPI border-radius/shadow fill animation when a dialog transition finishes so the next open stays 28px', async () => {
    let resolveFinished!: () => void;
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve;
    });
    const cancelSpy = jasmine.createSpy('cancel');
    const animateSpy = spyOn(doc.documentElement, 'animate').and.returnValue({
      cancel: cancelSpy,
    } as unknown as Animation);

    const originalStart = (doc as unknown as { startViewTransition?: unknown }).startViewTransition;
    (doc as unknown as { startViewTransition?: unknown }).startViewTransition = (cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished,
      };
    };

    try {
      service.runViewTransition(() => {}, undefined, {
        isExiting: true,
        rootClass: 'vt-dialog-close',
      });
      await Promise.resolve();
      expect(animateSpy).toHaveBeenCalled();
      const [, closeOptions] = animateSpy.calls.mostRecent().args as [
        Keyframe[],
        KeyframeAnimationOptions
      ];
      expect(closeOptions.duration).toBe(250);
      expect(cancelSpy).not.toHaveBeenCalled();

      resolveFinished();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(cancelSpy).toHaveBeenCalledTimes(1);
    } finally {
      (doc as unknown as { startViewTransition?: unknown }).startViewTransition = originalStart;
    }
  });

  it('captures the trigger button real backgroundColor and clamped borderRadius to drive OpenContainer WAAPI keyframes', async () => {
    let resolveFinished!: () => void;
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve;
    });
    const cancelSpy = jasmine.createSpy('cancel');
    const animateSpy = spyOn(doc.documentElement, 'animate').and.returnValue({
      cancel: cancelSpy,
    } as unknown as Animation);

    const triggerBtn = doc.createElement('button');
    triggerBtn.style.viewTransitionName = 'dialog-transform';
    triggerBtn.style.width = '40px';
    triggerBtn.style.height = '40px';
    triggerBtn.style.borderRadius = '9999px';
    triggerBtn.style.backgroundColor = 'rgb(22, 163, 74)';
    doc.body.appendChild(triggerBtn);

    const dialogEl = doc.createElement('dialog');
    dialogEl.style.width = '560px';
    dialogEl.style.height = '480px';
    dialogEl.style.borderRadius = '28px';
    dialogEl.style.backgroundColor = 'rgb(245, 244, 239)';
    doc.body.appendChild(dialogEl);

    const originalStart = (doc as unknown as { startViewTransition?: unknown }).startViewTransition;
    (doc as unknown as { startViewTransition?: unknown }).startViewTransition = (cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished,
      };
    };

    try {
      service.runViewTransition(
        () => {
          triggerBtn.style.viewTransitionName = '';
          dialogEl.style.viewTransitionName = 'dialog-transform';
        },
        undefined,
        { rootClass: 'vt-dialog-open' }
      );
      await Promise.resolve();

      expect(animateSpy).toHaveBeenCalled();
      const [keyframes, options] = animateSpy.calls.mostRecent().args as [
        Keyframe[],
        KeyframeAnimationOptions
      ];
      expect(options.pseudoElement).toBe('::view-transition-group(dialog-transform)');
      expect(options.duration).toBe(500);
      expect(keyframes[0]['backgroundColor']).toBe('rgb(22, 163, 74)');
      expect(keyframes[0]['borderRadius']).toBe('20px');
      expect(keyframes[keyframes.length - 1]['backgroundColor']).toBe('rgb(245, 244, 239)');
      expect(keyframes[keyframes.length - 1]['borderRadius']).toBe('28px');

      resolveFinished();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(cancelSpy).toHaveBeenCalledTimes(1);
    } finally {
      triggerBtn.remove();
      dialogEl.remove();
      (doc as unknown as { startViewTransition?: unknown }).startViewTransition = originalStart;
    }
  });
});
