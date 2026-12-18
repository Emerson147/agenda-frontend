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

const SHELL_STEPS: readonly string[] = ['', 'agenda', 'calendar', 'sanctuary'];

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
    // Prevent unhandled AbortError rejections when a View Transition is skipped or superseded.
    info.transition.ready?.catch(() => undefined);
    info.transition.updateCallbackDone?.catch(() => undefined);
    info.transition.finished?.catch(() => undefined);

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
