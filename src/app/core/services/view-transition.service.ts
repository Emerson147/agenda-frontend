import { Injectable } from '@angular/core';

export const PRETTY_MODAL_EASE = 'linear(0, 0.115 5%, 0.247 10%, 0.39 15%, 0.535 20%, 0.674 25%, 0.8 30%, 0.849 40%, 0.893 50%, 0.93 60%, 0.959 70%, 0.982 80%, 0.995 90%, 1)';
export const M3_SPATIAL_SPRING = PRETTY_MODAL_EASE;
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
  /** Spatial duration in ms (defaults to CSS --container-duration or 700ms) */
  spatialDuration?: number;
  /** Effect/color duration in ms (defaults to 400ms) */
  effectDuration?: number;
}

/**
 * Service to orchestrate native View Transitions with Material 3 Expressive motion physics.
 * Reusable across any component, dialog, menu or sheet in the application.
 */
@Injectable({
  providedIn: 'root'
})
export class ViewTransitionService {
  /**
   * Checks if native View Transitions are supported in the current environment
   * and the user does not prefer reduced motion.
   */
  get isSupported(): boolean {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return false;
    }
    const doc = document as any;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    return typeof doc.startViewTransition === 'function' && !prefersReducedMotion;
  }

  /**
   * Executes a standard view transition for general state or route changes.
   */
  start(action: () => void): any {
    if (!this.isSupported) {
      action();
      return null;
    }

    const doc = document as any;
    return doc.startViewTransition(action);
  }

  /**
   * Executes a Container Transform between elements sharing a view-transition-name.
   * Handles liquid easing for geometry/borderRadius and smooth color interpolation.
   */
  startContainerTransform(options: ContainerTransformOptions): any {
    const {
      action,
      transitionName,
      direction = 'morph',
      borderRadiusPair,
      backgroundColorPair,
      spatialDuration,
      effectDuration = 400,
    } = options;

    if (!this.isSupported) {
      action();
      return null;
    }

    const doc = document as any;
    const root = doc.documentElement as HTMLElement;
    const computed = typeof window !== 'undefined' ? window.getComputedStyle(root) : null;

    // Dynamically read CSS variables as Single Source of Truth (resolving nested var() chains safely for WAAPI)
    const resolveToken = (name: string, fallback: string): string => {
      let current = computed?.getPropertyValue(name).trim() || '';
      let depth = 0;
      while (current.startsWith('var(') && depth < 4) {
        const inner = current.slice(4, -1).split(',')[0].trim();
        current = computed?.getPropertyValue(inner).trim() || '';
        depth++;
      }
      return current || fallback;
    };

    const resolvedSpatialDuration = spatialDuration ?? (parseFloat(resolveToken('--container-duration', '600')) || 600);
    const resolvedSpatialEase = resolveToken('--container-ease', PRETTY_MODAL_EASE);
    const resolvedEffectEase = resolveToken('--md-sys-motion-spring-default-effects', M3_EFFECT_SPRING);

    // Set full, semantic attribute for CSS selectors
    root.setAttribute('data-view-transition', direction);

    const viewTransition = doc.startViewTransition(() => {
      action();
    });

    // 1. Elastic curvature morphing (fill: 'both' ensures no 90-degree square snapping occurs)
    if (borderRadiusPair) {
      viewTransition.ready.then(() => {
        root.animate(
          { borderRadius: borderRadiusPair },
          {
            duration: resolvedSpatialDuration,
            easing: resolvedSpatialEase,
            fill: 'both',
            pseudoElement: `::view-transition-group(${transitionName})`
          }
        );
      }).catch(() => { });
    }

    // 2. Smooth chromatic morphing upon opening without blinks or color breaks
    if (backgroundColorPair && direction === 'open') {
      viewTransition.ready.then(() => {
        root.animate(
          { backgroundColor: backgroundColorPair },
          {
            duration: effectDuration,
            easing: resolvedEffectEase,
            fill: 'both',
            pseudoElement: `::view-transition-group(${transitionName})`
          }
        );
      }).catch(() => { });
    }

    // 3. Guarantee full cleanup when the transition finishes
    viewTransition.finished.finally(() => {
      root.removeAttribute('data-view-transition');
    });

    return viewTransition;
  }
}
