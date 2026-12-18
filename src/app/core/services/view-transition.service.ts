import { DOCUMENT } from '@angular/common';
import { ApplicationRef, Injectable, NgZone, inject } from '@angular/core';

export const PRETTY_MODAL_EASE =
  'linear(0, 0.115 5%, 0.247 10%, 0.39 15%, 0.535 20%, 0.674 25%, 0.8 30%, 0.849 40%, 0.893 50%, 0.93 60%, 0.959 70%, 0.982 80%, 0.995 90%, 1)';
export const M3_EFFECT_SPRING = 'cubic-bezier(0.16, 1, 0.3, 1)';

export type ViewTransitionDirection = 'open' | 'close' | 'morph';

export interface ContainerTransformOptions {
  /** The state mutation callback that alters the DOM */
  action: () => void;
  /** The view-transition-name assigned to the transforming elements */
  transitionName: string;
  /** Direction metadata used by CSS selectors (:root[data-view-transition="..."]) */
  direction?: ViewTransitionDirection;
  /** Start and end border radius [from, to] */
  borderRadiusPair?: [string, string];
  /** Start and end background color [from, to] */
  backgroundColorPair?: [string, string];
  /** Spatial duration in ms (defaults to --container-duration 500ms or --container-close-duration 250ms) */
  spatialDuration?: number;
  /** Effect/color duration in ms (defaults to 340ms on open/morph, 200ms on close) */
  effectDuration?: number;
}

/**
 * Orchestrates native View Transitions with Material 3 Expressive motion physics.
 */
@Injectable({
  providedIn: 'root',
})
export class ViewTransitionService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly ngZone = inject(NgZone);
  private transitionSeq = 0;

  /**
   * Checks if native View Transitions are supported and the user does not prefer reduced motion.
   */
  get isSupported(): boolean {
    const view = this.document.defaultView;
    if (!view) return false;
    const prefersReducedMotion = view.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    return typeof this.document.startViewTransition === 'function' && !prefersReducedMotion;
  }

  /**
   * Resolves a CSS custom property from `:root`, following nested `var()` chains for WAAPI.
   */
  resolveCssToken(name: string, fallback: string): string {
    const view = this.document.defaultView;
    const root = this.document.documentElement;
    if (!view || !root) return fallback;

    const computed = view.getComputedStyle(root);
    let current = computed.getPropertyValue(name).trim();
    let depth = 0;

    while (current.startsWith('var(') && depth < 4) {
      const inner = current.slice(4, -1).split(',')[0].trim();
      current = computed.getPropertyValue(inner).trim();
      depth++;
    }

    return current || fallback;
  }

  /**
   * Executes a Container Transform between elements sharing a view-transition-name.
   */
  startContainerTransform(options: ContainerTransformOptions): ViewTransition | null {
    const {
      action,
      transitionName,
      direction = 'morph',
      borderRadiusPair,
      backgroundColorPair,
      spatialDuration,
      effectDuration,
    } = options;

    if (!this.isSupported || typeof this.document.startViewTransition !== 'function') {
      action();
      return null;
    }

    const root = this.document.documentElement;
    const isClosing = direction === 'close';
    const defaultSpatialToken = isClosing ? '--container-close-duration' : '--container-duration';
    const defaultSpatialFallback = isClosing ? 250 : 500;
    const resolvedSpatialDuration =
      spatialDuration ??
      (parseFloat(this.resolveCssToken(defaultSpatialToken, String(defaultSpatialFallback))) ||
        defaultSpatialFallback);
    const resolvedEffectDuration = effectDuration ?? (isClosing ? 200 : 340);
    const resolvedSpatialEase = this.resolveCssToken('--container-ease', PRETTY_MODAL_EASE);
    const resolvedEffectEase = this.resolveCssToken('--md-sys-motion-spring-default-effects', M3_EFFECT_SPRING);

    const seq = ++this.transitionSeq;
    root.setAttribute('data-view-transition', direction);

    const viewTransition = this.document.startViewTransition(() => {
      action();
      this.flushDom();
    });

    const pseudoElement = `::view-transition-group(${transitionName})`;
    const activeAnims: Animation[] = [];

    if (borderRadiusPair) {
      viewTransition.ready
        .then(() => {
          if (this.transitionSeq !== seq) return;
          activeAnims.push(
            root.animate(
              { borderRadius: borderRadiusPair },
              { duration: resolvedSpatialDuration, easing: resolvedSpatialEase, fill: 'both', pseudoElement }
            )
          );
        })
        .catch(() => {});
    }

    if (backgroundColorPair) {
      viewTransition.ready
        .then(() => {
          if (this.transitionSeq !== seq) return;
          activeAnims.push(
            root.animate(
              { backgroundColor: backgroundColorPair },
              { duration: resolvedEffectDuration, easing: resolvedEffectEase, fill: 'both', pseudoElement }
            )
          );
        })
        .catch(() => {});
    }

    viewTransition.finished
      .catch(() => {})
      .finally(() => {
        for (const anim of activeAnims) {
          try {
            anim.cancel();
          } catch {
            // Safe when animation was already cleared.
          }
        }
        if (this.transitionSeq === seq) {
          root.removeAttribute('data-view-transition');
        }
      });

    return viewTransition;
  }

  private flushDom(): void {
    const appRefState = this.appRef as unknown as { _runningTick?: boolean };
    if (appRefState._runningTick) {
      return;
    }
    try {
      this.ngZone.run(() => {
        if (!appRefState._runningTick) {
          this.appRef.tick();
        }
      });
    } catch {
      // Safe when invoked inside an active tick or synchronous test spy.
    }
  }
}
