import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationCancel, NavigationStart, provideRouter, Router, ViewTransitionInfo } from '@angular/router';
import { Subject } from 'rxjs';
import { RouteTransitionCoordinator } from './app.config';

function buildNestedSnapshot(path: string): unknown {
  const clean = path.split('?')[0].split('#')[0].replace(/^\/+/, '').replace(/\/+$/, '');
  const leafUrl = clean ? clean.split('/').map((segment) => ({ path: segment })) : [];
  return {
    url: [],
    firstChild: {
      url: [],
      firstChild: {
        url: leafUrl,
        firstChild: null,
      },
    },
  };
}

function createTransitionInfo(fromPath: string, toPath: string): {
  info: ViewTransitionInfo;
  skipSpy: jasmine.Spy;
  resolveFinished: () => void;
  rejectFinished: (reason?: unknown) => void;
} {
  let resolveFinished!: () => void;
  let rejectFinished!: (reason?: unknown) => void;
  const finished = new Promise<void>((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });
  const skipSpy = jasmine.createSpy('skipTransition');

  const info = {
    from: buildNestedSnapshot(fromPath),
    to: buildNestedSnapshot(toPath),
    transition: {
      finished,
      skipTransition: skipSpy,
    },
  } as unknown as ViewTransitionInfo;

  return { info, skipSpy, resolveFinished, rejectFinished };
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
    doc.documentElement.classList.remove(
      'vt-route-nav',
      'vt-auth-swap',
      'vt-auth-boundary',
      'vt-nav-forward',
      'vt-nav-backward'
    );
  });

  it('uses M3 Pattern 4 fade-through (vt-route-nav without lateral direction classes) and stays active if a superseded transition aborts', async () => {
    const first = createTransitionInfo('', 'sanctuary');
    const second = createTransitionInfo('sanctuary', 'calendar');

    coordinator.onViewTransitionCreated(first.info);
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-nav-forward')).toBeFalse();
    expect(doc.documentElement.classList.contains('vt-nav-backward')).toBeFalse();

    coordinator.onViewTransitionCreated(second.info);
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-nav-backward')).toBeFalse();
    expect(doc.documentElement.classList.contains('vt-nav-forward')).toBeFalse();

    first.rejectFinished(new DOMException('Aborted', 'AbortError'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();

    second.resolveFinished();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
  });

  it('does not skip view transitions when navigating out of Dashboard root into a child module', () => {
    const fromDashboard = createTransitionInfo('/', '/agenda');

    coordinator.onViewTransitionCreated(fromDashboard.info);

    expect(fromDashboard.skipSpy).not.toHaveBeenCalled();
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
  });

  it('classifies navigation into /bitacora as vt-route-nav', () => {
    const toBitacora = createTransitionInfo('/agenda', '/bitacora');

    coordinator.onViewTransitionCreated(toBitacora.info);

    expect(toBitacora.skipSpy).not.toHaveBeenCalled();
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
  });

  it('skips view transitions when navigating to the same top-level module', () => {
    const same = createTransitionInfo('/agenda', '/agenda?day=today');

    coordinator.onViewTransitionCreated(same.info);

    expect(same.skipSpy).toHaveBeenCalled();
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
  });

  it('pre-tags vt-route-nav on shell NavigationStart before snapshot and cleans up on NavigationCancel', () => {
    const events$ = new Subject<unknown>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Router,
          useValue: { url: '/agenda', events: events$.asObservable() },
        },
      ],
    });
    TestBed.inject(RouteTransitionCoordinator);
    const testDoc = TestBed.inject(DOCUMENT);

    events$.next(new NavigationStart(1, '/calendar'));
    expect(testDoc.documentElement.classList.contains('vt-route-nav')).toBeTrue();
    expect(testDoc.documentElement.classList.contains('vt-nav-forward')).toBeFalse();

    events$.next(new NavigationCancel(1, '/calendar', 'guard'));
    expect(testDoc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
  });

  it('tags /login <-> /register with vt-auth-swap (isolated from shell fade-through) and suppresses stagger once', async () => {
    const authNav = createTransitionInfo('/login', '/register');

    coordinator.onViewTransitionCreated(authNav.info);

    expect(authNav.skipSpy).not.toHaveBeenCalled();
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
    expect(doc.documentElement.classList.contains('vt-auth-swap')).toBeTrue();
    expect(coordinator.consumeAuthSwapFlag()).toBeTrue();
    expect(coordinator.consumeAuthSwapFlag()).toBeFalse();

    authNav.resolveFinished();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(doc.documentElement.classList.contains('vt-auth-swap')).toBeFalse();
  });

  it('tags /login <-> / boundary transitions with vt-auth-boundary and cleans up on finish', async () => {
    const enterShell = createTransitionInfo('/login', '/');

    coordinator.onViewTransitionCreated(enterShell.info);
    expect(doc.documentElement.classList.contains('vt-auth-boundary')).toBeTrue();
    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();

    enterShell.resolveFinished();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(doc.documentElement.classList.contains('vt-auth-boundary')).toBeFalse();
  });
});
