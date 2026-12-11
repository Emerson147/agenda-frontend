import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ViewTransitionService } from './view-transition.service';

interface DeferredTransition {
  resolveFinished: () => void;
  rejectFinished: (reason?: unknown) => void;
  transition: ViewTransition;
}

function createDeferredTransition(): DeferredTransition {
  let resolveFinished!: () => void;
  let rejectFinished!: (reason?: unknown) => void;

  const finished = new Promise<void>((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });

  const transition = {
    ready: Promise.resolve(),
    finished,
    updateCallbackDone: Promise.resolve(),
    skipTransition: () => {},
    types: new Set<string>(),
  } as unknown as ViewTransition;

  return { resolveFinished, rejectFinished, transition };
}

describe('ViewTransitionService', () => {
  let service: ViewTransitionService;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ViewTransitionService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.documentElement.removeAttribute('data-view-transition');
    doc.documentElement.style.removeProperty('--test-vt-alias');
    doc.documentElement.style.removeProperty('--test-vt-value');
  });

  it('resolves nested CSS custom property chains and falls back when unset', () => {
    doc.documentElement.style.setProperty('--test-vt-value', '500ms');
    doc.documentElement.style.setProperty('--test-vt-alias', 'var(--test-vt-value)');

    expect(service.resolveCssToken('--test-vt-alias', '250ms')).toBe('500ms');
    expect(service.resolveCssToken('--test-vt-missing', '250ms')).toBe('250ms');
  });

  it('does not clear data-view-transition when an earlier superseded transition aborts', async () => {
    const first = createDeferredTransition();
    const second = createDeferredTransition();
    const queue = [first.transition, second.transition];

    spyOn(doc, 'startViewTransition').and.callFake(((cb: ViewTransitionUpdateCallback) => {
      cb();
      return queue.shift()!;
    }) as Document['startViewTransition']);

    let state = 'closed';
    service.startContainerTransform({
      action: () => {
        state = 'options';
      },
      transitionName: 'options-container',
      direction: 'open',
    });

    expect(state).toBe('options');
    expect(doc.documentElement.getAttribute('data-view-transition')).toBe('open');

    service.startContainerTransform({
      action: () => {
        state = 'appearance';
      },
      transitionName: 'options-container',
      direction: 'morph',
    });

    expect(state).toBe('appearance');
    expect(doc.documentElement.getAttribute('data-view-transition')).toBe('morph');

    // Simulate browser aborting transition #1 while transition #2 is still running.
    first.rejectFinished(new DOMException('Transition aborted', 'AbortError'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.getAttribute('data-view-transition')).toBe('morph');

    // Only when the active transition (#2) finishes should the attribute be removed.
    second.resolveFinished();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.getAttribute('data-view-transition')).toBeNull();
  });
});
