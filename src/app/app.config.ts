import { DOCUMENT } from '@angular/common';
import {
  ApplicationConfig,
  Injectable,
  inject,
  isDevMode,
  provideZoneChangeDetection
} from '@angular/core';
import {
  ActivatedRouteSnapshot,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  PreloadAllModules,
  Router,
  ViewTransitionInfo,
  provideRouter,
  withPreloading,
  withViewTransitions
} from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';

import { HttpAgendaAdapter } from './core/adapters/http-agenda.adapter';
import { HttpAuthAdapter } from './core/adapters/http-auth.adapter';
import { HttpFocusAdapter } from './core/adapters/http-focus.adapter';
import { HttpIdeaAdapter } from './core/adapters/http-idea.adapter';
import { HttpPracticanteAdapter } from './core/adapters/http-practicante.adapter';
import { HttpPushAdapter } from './core/adapters/http-push.adapter';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AgendaGatewayPort } from './core/ports/agenda.gateway';
import { AuthGatewayPort } from './core/ports/auth.gateway';
import { FocusGatewayPort } from './core/ports/focus.gateway';
import { IdeaGatewayPort } from './core/ports/idea.gateway';
import { PracticanteGatewayPort } from './core/ports/practicante.gateway';
import { PushGatewayPort } from './core/ports/push.gateway';
import { routes } from './app.routes';

const SHELL_ROUTES = new Set<string>(['', 'agenda', 'calendar', 'sanctuary', 'bitacora']);
const AUTH_ROUTES = new Set<string>(['login', 'register']);
const ROUTE_VT_CLASSES = ['vt-route-nav', 'vt-auth-swap', 'vt-auth-boundary'] as const;
type RouteVtClass = (typeof ROUTE_VT_CLASSES)[number];

@Injectable({
  providedIn: 'root'
})
export class RouteTransitionCoordinator {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private currentUrl = '';
  private transitionSeq = 0;
  private activeTransitions = 0;
  private preTaggedClass: RouteVtClass | null = null;
  private authSwapPending = false;

  constructor() {
    this.currentUrl = this.router.url;
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        const fromPath = this.normalizePath(this.currentUrl);
        const toPath = this.normalizePath(event.url);
        const vtClass = this.classifyTransition(fromPath, toPath);
        this.authSwapPending = vtClass === 'vt-auth-swap';
        if (vtClass) {
          this.setPreTag(vtClass);
        } else {
          this.clearPreTagIfIdle();
        }
        return;
      }

      if (event instanceof NavigationEnd) {
        this.currentUrl = event.urlAfterRedirects;
        this.authSwapPending = false;
        this.clearPreTagIfIdle();
        return;
      }

      if (event instanceof NavigationCancel || event instanceof NavigationError) {
        this.authSwapPending = false;
        this.clearPreTagIfIdle();
      }
    });
  }

  /**
   * Consumes whether the current auth page was mounted via an in-place /login <-> /register
   * View Transition so entrance CSS staggers do not render the new snapshot at opacity 0.
   */
  consumeAuthSwapFlag(): boolean {
    if (!this.authSwapPending) {
      return false;
    }
    this.authSwapPending = false;
    return true;
  }

  onViewTransitionCreated(info: ViewTransitionInfo): void {
    // Prevent unhandled AbortError rejections when a View Transition is skipped or superseded.
    info.transition.ready?.catch(() => undefined);
    info.transition.updateCallbackDone?.catch(() => undefined);
    info.transition.finished?.catch(() => undefined);

    const fromPath = info.from ? this.extractSnapshotPath(info.from) : this.normalizePath(this.currentUrl);
    const toPath = this.extractSnapshotPath(info.to);

    if (fromPath === toPath) {
      this.authSwapPending = false;
      this.clearPreTagIfIdle();
      info.transition.skipTransition();
      return;
    }

    const vtClass = this.classifyTransition(fromPath, toPath);
    if (!vtClass) {
      this.authSwapPending = false;
      this.clearPreTagIfIdle();
      return;
    }

    if (vtClass === 'vt-auth-swap') {
      this.authSwapPending = true;
    }

    this.preTaggedClass = null;
    this.activeTransitions++;
    const seq = ++this.transitionSeq;
    const root = this.document.documentElement;
    root.classList.remove(...ROUTE_VT_CLASSES);
    root.classList.add(vtClass);

    void info.transition.finished
      .catch(() => undefined)
      .finally(() => {
        this.activeTransitions = Math.max(0, this.activeTransitions - 1);
        if (this.transitionSeq !== seq) {
          return;
        }
        root.classList.remove(...ROUTE_VT_CLASSES);
        this.authSwapPending = false;
        if (SHELL_ROUTES.has(toPath)) {
          const stage = this.document.getElementById('route-stage');
          if (stage instanceof HTMLElement) {
            stage.focus({ preventScroll: true });
          }
        }
      });
  }

  private classifyTransition(fromPath: string, toPath: string): RouteVtClass | null {
    if (fromPath === toPath) {
      return null;
    }
    const fromShell = SHELL_ROUTES.has(fromPath);
    const toShell = SHELL_ROUTES.has(toPath);
    if (fromShell && toShell) {
      return 'vt-route-nav';
    }
    const fromAuth = AUTH_ROUTES.has(fromPath);
    const toAuth = AUTH_ROUTES.has(toPath);
    if (fromAuth && toAuth) {
      return 'vt-auth-swap';
    }
    if ((fromAuth && toShell) || (fromShell && toAuth)) {
      return 'vt-auth-boundary';
    }
    return null;
  }

  private setPreTag(vtClass: RouteVtClass): void {
    const root = this.document.documentElement;
    if (!root) return;
    if (this.activeTransitions === 0) {
      root.classList.remove(...ROUTE_VT_CLASSES);
    }
    root.classList.add(vtClass);
    this.preTaggedClass = vtClass;
  }

  private clearPreTagIfIdle(): void {
    if (this.preTaggedClass && this.activeTransitions === 0) {
      this.document.documentElement?.classList.remove(this.preTaggedClass);
      this.preTaggedClass = null;
    }
  }

  private extractSnapshotPath(snapshot: ActivatedRouteSnapshot | null | undefined): string {
    const segments: string[] = [];
    let current = snapshot ?? null;
    while (current) {
      const url = current.url as unknown;
      if (Array.isArray(url)) {
        for (const segment of url) {
          const part = typeof segment === 'string' ? segment : segment?.path;
          if (part) {
            segments.push(part);
          }
        }
      } else if (url && typeof url.toString === 'function') {
        const raw = this.normalizePath(url.toString());
        if (raw) {
          segments.push(raw);
        }
      }
      current = current.firstChild ?? null;
    }
    return this.normalizePath(segments.join('/'));
  }

  private normalizePath(rawUrl: string): string {
    return rawUrl.split('?')[0].split('#')[0].replace(/^\/+/, '').replace(/\/+$/, '');
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withPreloading(PreloadAllModules),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: (info) =>
          inject(RouteTransitionCoordinator).onViewTransitionCreated(info)
      })
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: AuthGatewayPort, useClass: HttpAuthAdapter },
    { provide: PracticanteGatewayPort, useClass: HttpPracticanteAdapter },
    { provide: FocusGatewayPort, useClass: HttpFocusAdapter },
    { provide: IdeaGatewayPort, useClass: HttpIdeaAdapter },
    { provide: AgendaGatewayPort, useClass: HttpAgendaAdapter },
    { provide: PushGatewayPort, useClass: HttpPushAdapter },
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
};
