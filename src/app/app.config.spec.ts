import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ViewTransitionInfo } from '@angular/router';
import { RouteTransitionCoordinator } from './app.config';

function createTransitionInfo(fromPath: string, toPath: string): {
  info: ViewTransitionInfo;
  resolveFinished: () => void;
  rejectFinished: (reason?: unknown) => void;
} {
  let resolveFinished!: () => void;
  let rejectFinished!: (reason?: unknown) => void;
  const finished = new Promise<void>((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });

  const info = {
    from: { url: { toString: () => fromPath } },
    to: { url: { toString: () => toPath } },
    transition: {
      finished,
      skipTransition: () => {},
    },
  } as unknown as ViewTransitionInfo;

  return { info, resolveFinished, rejectFinished };
}

describe('RouteTransitionCoordinator', () => {
  let coordinator: RouteTransitionCoordinator;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    coordinator = TestBed.inject(RouteTransitionCoordinator);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.documentElement.classList.remove('vt-route-nav', 'vt-nav-forward', 'vt-nav-backward');
  });

  it('keeps vt-route-nav active when an earlier superseded route transition aborts', async () => {
    const first = createTransitionInfo('', 'sanctuary');
    const second = createTransitionInfo('sanctuary', '');

    coordinator.onViewTransitionCreated(first.info);
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-nav-forward')).toBeTrue();

    coordinator.onViewTransitionCreated(second.info);
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-nav-forward')).toBeFalse();
    expect(doc.documentElement.classList.contains('vt-nav-backward')).toBeTrue();

    first.rejectFinished(new DOMException('Aborted', 'AbortError'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-nav-backward')).toBeTrue();

    second.resolveFinished();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
    expect(doc.documentElement.classList.contains('vt-nav-backward')).toBeFalse();
  });
});
