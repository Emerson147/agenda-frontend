import { DOCUMENT } from '@angular/common';
import { ApplicationRef, Injector, NgZone, TemplateRef, inject, Injectable, signal } from '@angular/core';

export interface ViewTransitionOptions {
  readonly isExiting?: boolean;
  readonly rootClass?: string;
}

interface DialogSurfaceSnapshot {
  readonly backgroundColor: string;
  readonly borderRadius: string;
  readonly boxShadow: string;
}

const DIALOG_VT_NAME = 'dialog-transform';
const DEFAULT_DIALOG_RADIUS = '28px';
const DEFAULT_TRIGGER_RADIUS = '16px';

@Injectable({
  providedIn: 'root'
})
export class StageOverlayService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly ngZone = inject(NgZone);
  private transitionSeq = 0;
  private activeGroupAnim: Animation | null = null;

  readonly isOverlayOpen = signal<boolean>(false);
  readonly hasExternalHost = signal<boolean>(false);
  readonly overlayTemplate = signal<TemplateRef<unknown> | null>(null);
  readonly overlayInjector = signal<Injector | null>(null);

  registerHost(): void {
    this.hasExternalHost.set(true);
  }

  unregisterHost(): void {
    this.hasExternalHost.set(false);
    this.overlayTemplate.set(null);
    this.overlayInjector.set(null);
    this.isOverlayOpen.set(false);
  }

  mountOverlayTemplate(template: TemplateRef<unknown>, injector: Injector): void {
    this.overlayTemplate.set(template);
    this.overlayInjector.set(injector);
  }

  unmountOverlayTemplate(template: TemplateRef<unknown>): void {
    if (this.overlayTemplate() === template) {
      this.overlayTemplate.set(null);
      this.overlayInjector.set(null);
    }
    this.isOverlayOpen.set(false);
  }

  setOverlayOpen(open: boolean): void {
    this.isOverlayOpen.set(open);
  }

  hasViewTransitions(): boolean {
    const doc = this.document as unknown as { startViewTransition?: unknown };
    return typeof doc?.startViewTransition === 'function';
  }

  private prefersReducedMotion(): boolean {
    return !!this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  }

  runViewTransition(
    update: () => void,
    cleanup?: () => void,
    options: ViewTransitionOptions = {}
  ): void {
    const doc = this.document as unknown as {
      startViewTransition?: (cb: () => void) => {
        ready?: Promise<unknown>;
        updateCallbackDone?: Promise<unknown>;
        finished?: Promise<unknown>;
      };
      documentElement?: HTMLElement;
    };

    if (typeof doc?.startViewTransition === 'function' && !this.prefersReducedMotion()) {
      const rootEl = doc.documentElement;
      const seq = ++this.transitionSeq;
      this.cancelActiveGroupAnim();

      const isDialogVt =
        options.isExiting ||
        options.rootClass === 'vt-dialog-open' ||
        options.rootClass === 'vt-dialog-close';

      // Capture the source element's real color, clamped radius, and shadow BEFORE DOM mutation.
      const sourceEl = isDialogVt ? this.findDialogTransformElement() : null;
      const sourceState = sourceEl ? this.captureSurfaceSnapshot(sourceEl, rootEl) : null;
      let targetState: DialogSurfaceSnapshot | null = null;

      const classes = ['vt-running'];
      if (options.rootClass) classes.push(options.rootClass);
      if (options.isExiting) classes.push('vt-exiting');

      rootEl?.classList.remove('vt-dialog-open', 'vt-dialog-close', 'vt-exiting');
      rootEl?.classList.add(...classes);
      const transition = doc.startViewTransition(() => {
        update();
        this.safeTick();
        if (isDialogVt) {
          const targetEl = this.findDialogTransformElement();
          if (targetEl) {
            targetState = this.captureSurfaceSnapshot(targetEl, rootEl);
          }
        }
      });

      if (isDialogVt && rootEl && typeof rootEl.animate === 'function' && transition?.ready) {
        const isZen = rootEl.getAttribute('data-motion-scheme') === 'standard';
        const duration = options.isExiting ? (isZen ? 200 : 250) : (isZen ? 300 : 500);
        const easing = options.isExiting
          ? 'cubic-bezier(0.2, 0, 0, 1)'
          : isZen
            ? 'cubic-bezier(0.2, 0, 0, 1)'
            : 'cubic-bezier(0.05, 0.7, 0.1, 1)';

        transition.ready
          .then(() => {
            if (this.transitionSeq !== seq) return;
            const keyframes = this.buildDialogMorphKeyframes(
              sourceState,
              targetState,
              !!options.isExiting,
              rootEl
            );
            try {
              this.activeGroupAnim = rootEl.animate(keyframes, {
                duration,
                easing,
                fill: 'both',
                pseudoElement: `::view-transition-group(${DIALOG_VT_NAME})`,
              });
            } catch {
              // Safe when browser/test runtime does not support WAAPI pseudoElement targeting.
            }
          })
          .catch(() => undefined);
      } else {
        transition?.ready?.catch(() => undefined);
      }
      transition?.updateCallbackDone?.catch(() => undefined);

      const finalize = () => {
        if (this.transitionSeq === seq) {
          this.cancelActiveGroupAnim();
          rootEl?.classList.remove('vt-running', 'vt-dialog-open', 'vt-dialog-close', 'vt-exiting');
          if (options.rootClass) {
            rootEl?.classList.remove(options.rootClass);
          }
        }
        cleanup?.();
      };

      if (transition?.finished) {
        transition.finished.catch(() => undefined).finally(finalize);
      } else {
        finalize();
      }
      return;
    }

    update();
    this.safeTick();
    cleanup?.();
  }

  private findDialogTransformElement(): HTMLElement | null {
    return this.document.querySelector<HTMLElement>(`[style*="${DIALOG_VT_NAME}"]`);
  }

  private captureSurfaceSnapshot(el: HTMLElement, rootEl: HTMLElement | undefined): DialogSurfaceSnapshot {
    const view = this.document.defaultView;
    const isDialog = el.tagName === 'DIALOG';
    const fallbackSurface = this.resolveRootToken(
      rootEl,
      '--md-sys-color-surface-container',
      'var(--md-sys-color-surface-container)'
    );
    const fallbackDialogShadow = this.resolveRootToken(
      rootEl,
      '--md-sys-elevation-level-4',
      'none'
    );

    if (!view || typeof view.getComputedStyle !== 'function') {
      return {
        backgroundColor: fallbackSurface,
        borderRadius: isDialog ? DEFAULT_DIALOG_RADIUS : DEFAULT_TRIGGER_RADIUS,
        boxShadow: isDialog ? fallbackDialogShadow : 'none',
      };
    }

    const cs = view.getComputedStyle(el);
    const backgroundColor = this.resolveVisibleBackground(el, cs.backgroundColor, fallbackSurface, view);
    const rect = el.getBoundingClientRect();
    const borderRadius = this.clampBorderRadius(
      cs.borderTopLeftRadius,
      rect,
      isDialog ? DEFAULT_DIALOG_RADIUS : DEFAULT_TRIGGER_RADIUS
    );
    // Dialog shadow is suppressed during html.vt-running so the snapshot doesn't double-paint it.
    const boxShadow = isDialog ? fallbackDialogShadow : (cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : 'none');

    return { backgroundColor, borderRadius, boxShadow };
  }

  private resolveVisibleBackground(
    el: HTMLElement,
    initialColor: string,
    fallback: string,
    view: Window
  ): string {
    if (!this.isNearlyTransparent(initialColor)) {
      return initialColor;
    }
    let parent = el.parentElement;
    let depth = 0;
    while (parent && depth < 6) {
      const candidate = view.getComputedStyle(parent).backgroundColor;
      if (!this.isNearlyTransparent(candidate)) {
        return candidate;
      }
      parent = parent.parentElement;
      depth++;
    }
    return fallback;
  }

  private isNearlyTransparent(color: string | null | undefined): boolean {
    if (!color) return true;
    const trimmed = color.trim().toLowerCase();
    if (trimmed === '' || trimmed === 'transparent') return true;
    const slashAlpha = /\/\s*([0-9.]+%?)\s*\)$/.exec(trimmed);
    if (slashAlpha) {
      const raw = slashAlpha[1];
      const value = raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw);
      return Number.isFinite(value) && value < 0.15;
    }
    const rgbaAlpha = /^rgba\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([0-9.]+)\s*\)$/.exec(trimmed);
    if (rgbaAlpha) {
      const value = parseFloat(rgbaAlpha[1]);
      return Number.isFinite(value) && value < 0.15;
    }
    return false;
  }

  private clampBorderRadius(rawRadius: string, rect: DOMRect, fallback: string): string {
    const parsed = parseFloat(rawRadius);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return fallback;
    }
    const minSide = Math.min(rect.width, rect.height);
    if (minSide > 0) {
      const clamped = Math.min(parsed, minSide / 2);
      return `${Number(clamped.toFixed(1))}px`;
    }
    return parsed > 999 ? fallback : `${Number(parsed.toFixed(1))}px`;
  }

  private resolveRootToken(
    rootEl: HTMLElement | undefined,
    token: string,
    fallback: string
  ): string {
    const view = this.document.defaultView;
    if (!view || !rootEl || typeof view.getComputedStyle !== 'function') {
      return fallback;
    }
    const value = view.getComputedStyle(rootEl).getPropertyValue(token).trim();
    return value || fallback;
  }

  private buildDialogMorphKeyframes(
    source: DialogSurfaceSnapshot | null,
    target: DialogSurfaceSnapshot | null,
    isExiting: boolean,
    rootEl: HTMLElement
  ): Keyframe[] {
    const fallbackSurface = this.resolveRootToken(
      rootEl,
      '--md-sys-color-surface-container',
      'var(--md-sys-color-surface-container)'
    );
    const fallbackShadow = this.resolveRootToken(rootEl, '--md-sys-elevation-level-4', 'none');

    const fromBg = source?.backgroundColor ?? fallbackSurface;
    const toBg = target?.backgroundColor ?? fallbackSurface;
    const fromRadius = source?.borderRadius ?? (isExiting ? DEFAULT_DIALOG_RADIUS : DEFAULT_TRIGGER_RADIUS);
    const toRadius = target?.borderRadius ?? (isExiting ? DEFAULT_TRIGGER_RADIUS : DEFAULT_DIALOG_RADIUS);
    const fromShadow = source?.boxShadow ?? (isExiting ? fallbackShadow : 'none');
    const toShadow = target?.boxShadow ?? (isExiting ? 'none' : fallbackShadow);

    if (isExiting) {
      // M3 OpenContainer close: keep dialog's 28px corners while dialog fades (0–34%),
      // then morph color, radius, and shadow back into the real trigger button (34–100%).
      return [
        {
          backgroundColor: fromBg,
          borderRadius: fromRadius,
          boxShadow: fromShadow,
          offset: 0,
        },
        {
          borderRadius: fromRadius,
          offset: 0.34,
        },
        {
          backgroundColor: toBg,
          borderRadius: toRadius,
          boxShadow: toShadow,
          offset: 0.8,
        },
        {
          backgroundColor: toBg,
          borderRadius: toRadius,
          boxShadow: toShadow,
          offset: 1,
        },
      ];
    }

    // M3 OpenContainer open: start from the trigger's real color & clamped radius (blob phase 0–18%),
    // settle onto the dialog's 28px corners before content becomes prominent (38%),
    // and finish blending into the dialog's surface & elevation (72–100%).
    return [
      {
        backgroundColor: fromBg,
        borderRadius: fromRadius,
        boxShadow: fromShadow,
        offset: 0,
      },
      {
        backgroundColor: fromBg,
        borderRadius: fromRadius,
        offset: 0.16,
      },
      {
        borderRadius: toRadius,
        offset: 0.38,
      },
      {
        backgroundColor: toBg,
        borderRadius: toRadius,
        boxShadow: toShadow,
        offset: 0.72,
      },
      {
        backgroundColor: toBg,
        borderRadius: toRadius,
        boxShadow: toShadow,
        offset: 1,
      },
    ];
  }

  private cancelActiveGroupAnim(): void {
    if (this.activeGroupAnim) {
      try {
        this.activeGroupAnim.cancel();
      } catch {
        // Safe when animation was already discarded by browser.
      }
      this.activeGroupAnim = null;
    }
  }

  private safeTick(): void {
    const appRefState = this.appRef as unknown as { _runningTick?: boolean };
    if (appRefState._runningTick) {
      return;
    }
    try {
      // Run inside NgZone so nested DOM blur/focus events (e.g. dialog.showModal())
      // keep Zone nesting > 0 and never re-trigger ApplicationRef.tick() mid-tick (NG0101).
      this.ngZone.run(() => {
        if (!appRefState._runningTick) {
          this.appRef.tick();
        }
      });
    } catch {
      // Safe when invoked during active change detection or isolated tests.
    }
  }
}
