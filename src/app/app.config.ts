import { DOCUMENT } from '@angular/common';
import {
  ApplicationConfig,
  Injectable,
  inject,
  isDevMode,
  provideZoneChangeDetection
} from '@angular/core';
import {
  NavigationEnd,
  PreloadAllModules,
  Router,
  ViewTransitionInfo,
  provideRouter,
  withPreloading,
  withViewTransitions
} from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';

import { HttpAuthAdapter } from './core/adapters/http-auth.adapter';
import { HttpPracticanteAdapter } from './core/adapters/http-practicante.adapter';
import { LocalFocusAdapter } from './core/adapters/local-focus.adapter';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AuthGatewayPort } from './core/ports/auth.gateway';
import { FocusGatewayPort } from './core/ports/focus.gateway';
import { PracticanteGatewayPort } from './core/ports/practicante.gateway';
import { routes } from './app.routes';

const SHELL_STEPS: readonly string[] = ['', 'sanctuary'];

@Injectable({
  providedIn: 'root'
})
export class RouteTransitionCoordinator {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private currentUrl = '';
  private transitionSeq = 0;

  constructor() {
    this.currentUrl = this.router.url;
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.currentUrl = event.urlAfterRedirects;
      }
    });
  }

  onViewTransitionCreated(info: ViewTransitionInfo): void {
    const fromPath = this.extractStepPath(info.from.url.toString() || this.currentUrl);
    const toPath = this.extractStepPath(info.to.url.toString());

    const fromStep = SHELL_STEPS.indexOf(fromPath);
    const toStep = SHELL_STEPS.indexOf(toPath);

    // Keep /login <-> /register View Transitions (.vt-media / .vt-form) completely isolated.
    if (fromStep === -1 || toStep === -1) {
      return;
    }

    if (fromStep === toStep) {
      info.transition.skipTransition();
      return;
    }

    const seq = ++this.transitionSeq;
    const directionClass = toStep > fromStep ? 'vt-nav-forward' : 'vt-nav-backward';
    const root = this.document.documentElement;
    root.classList.remove('vt-nav-forward', 'vt-nav-backward');
    root.classList.add('vt-route-nav', directionClass);

    void info.transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (this.transitionSeq !== seq) {
          return;
        }
        root.classList.remove('vt-route-nav', directionClass);
        const stage = this.document.getElementById('route-stage');
        if (stage instanceof HTMLElement) {
          stage.focus({ preventScroll: true });
        }
      });
  }

  private extractStepPath(rawUrl: string): string {
    return rawUrl.split('?')[0].split('#')[0].replace(/^\/+/, '');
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
    { provide: FocusGatewayPort, useClass: LocalFocusAdapter },
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
};
