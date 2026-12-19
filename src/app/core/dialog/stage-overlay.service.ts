import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  DestroyRef,
  Injector,
  Injectable,
  NgZone,
  TemplateRef,
  inject,
  signal,
} from '@angular/core';

export interface ViewTransitionOptions {
  readonly isExiting?: boolean;
  readonly rootClass?: string;
}

export type PeerSlideDirection = 'forward' | 'backward';

export interface DialogTransformHandle {
  readonly triggerEl: HTMLElement | null;
}

interface DialogSurfaceSnapshot {
  readonly backgroundColor: string;
  readonly borderRadius: string;
  readonly boxShadow: string;
}

const DIALOG_VT_NAME = 'dialog-transform';
const PEER_VT_NAME = 'peer-panel';
const TRIGGER_ACTIVE_CLASS = 'vt-dialog-trigger-active';
const TRIGGER_MAX_AGE_MS = 700;
const INTERACTIVE_TRIGGER_SELECTOR = 'button, a, [role="button"]';
const DEFAULT_DIALOG_RADIUS = '28px';
const DEFAULT_TRIGGER_RADIUS = '16px';

@Injectable({
  providedIn: 'root'
})
export class StageOverlayService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private transitionSeq = 0;
  private peerSlideSeq = 0;
  private activeGroupAnim: Animation | null = null;
  private lastTriggerEl: HTMLElement | null = null;
  private lastTriggerAt = 0;
  private activeHiddenTrigger: HTMLElement | null = null;
  private activePeerEl: HTMLElement | null = null;

  readonly isOverlayOpen = signal<boolean>(false);
  readonly hasExternalHost = signal<boolean>(false);
  readonly overlayTemplate = signal<TemplateRef<unknown> | null>(null);
  readonly overlayInjector = signal<Injector | null>(null);

  constructor() {
    this.installTriggerCaptureListeners();
  }

  private installTriggerCaptureListeners(): void {
    const doc = this.document;
    if (!doc || typeof doc.addEventListener !== 'function') return;

    const record = (event: Event) => {
      const el = this.extractInteractiveElement(event.target);
      if (el) {
        this.lastTriggerEl = el;
        this.lastTriggerAt = Date.now();
      }
    };

    this.ngZone.runOutsideAngular(() => {
      doc.addEventListener('pointerdown', record, { capture: true, passive: true });
      doc.addEventListener('click', record, { capture: true, passive: true });
      this.destroyRef.onDestroy(() => {
        doc.removeEventListener('pointerdown', record, true);
        doc.removeEventListener('click', record, true);
      });
    });
  }

  private extractInteractiveElement(node: EventTarget | null): HTMLElement | null {
    if (!(node instanceof Element)) return null;
    const match = node.closest(INTERACTIVE_TRIGGER_SELECTOR);
    if (!(match instanceof HTMLElement)) return null;
    // Ignore triggers inside an already-open dialog so closing buttons never overwrite openers
    if (match.closest('dialog[open]')) return null;
    return match;
  }

  resolveTriggerElement(explicit?: Event | HTMLElement | null): HTMLElement | null {
    if (explicit instanceof HTMLElement) {
      return explicit.isConnected ? explicit : null;
    }
    if (explicit && typeof explicit === 'object' && 'target' in explicit) {
      const current = (explicit as Event).currentTarget;
      if (current instanceof HTMLElement && current.isConnected) {
        return current;
      }
      const fromTarget = this.extractInteractiveElement((explicit as Event).target);
      if (fromTarget && fromTarget.isConnected) {
        return fromTarget;
      }
    }

    if (
      this.lastTriggerEl &&
      this.lastTriggerEl.isConnected &&
      Date.now() - this.lastTriggerAt <= TRIGGER_MAX_AGE_MS
    ) {
      return this.lastTriggerEl;
    }

    const active = this.document?.activeElement;
    if (
      active instanceof HTMLElement &&
      active.matches?.(INTERACTIVE_TRIGGER_SELECTOR) &&
      !active.closest('dialog[open]')
    ) {
      return active;
    }

    return null;
  }

  private isElementLayoutVisible(el: HTMLElement | null): el is HTMLElement {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  private restoreHiddenTrigger(el: HTMLElement | null): void {
    if (!el) return;
    el.style.visibility = '';
    el.style.viewTransitionName = '';
    el.classList.remove(TRIGGER_ACTIVE_CLASS);
    if (this.activeHiddenTrigger === el) {
      this.activeHiddenTrigger = null;
    }
  }

  /**
   * Opens a modal dialog with M3 Expressive OpenContainer Transform directly from
   * any clicked trigger button, without requiring per-button viewTransitionName signals.
   * When opened programmatically without a visible trigger element, updates directly.
   */
  openDialogFromTrigger(
    update: () => void,
    explicitTrigger?: Event | HTMLElement | null
  ): DialogTransformHandle {
    if (this.activeHiddenTrigger) {
      this.restoreHiddenTrigger(this.activeHiddenTrigger);
    }

    const useVt = this.hasViewTransitions() && !this.prefersReducedMotion();
    const candidate = useVt ? this.resolveTriggerElement(explicitTrigger) : null;
    const triggerEl = this.isElementLayoutVisible(candidate) ? candidate : null;

    if (!triggerEl) {
      update();
      return { triggerEl: null };
    }

    this.activeHiddenTrigger = triggerEl;
    triggerEl.classList.add(TRIGGER_ACTIVE_CLASS);
    triggerEl.style.viewTransitionName = DIALOG_VT_NAME;

    this.runViewTransition(
      () => {
        triggerEl.style.viewTransitionName = '';
        triggerEl.style.visibility = 'hidden';
        update();
      },
      undefined,
      { rootClass: 'vt-dialog-open' }
    );

    return { triggerEl };
  }

  /**
   * Closes a modal dialog and morphs it smoothly back into its originating trigger button.
   */
  closeDialogToTrigger(
    handle: DialogTransformHandle | null,
    update: () => void,
    cleanup?: () => void
  ): void {
    const triggerEl = handle?.triggerEl ?? null;
    const useVt = this.hasViewTransitions() && !this.prefersReducedMotion();

    if (!triggerEl || !useVt) {
      this.restoreHiddenTrigger(triggerEl);
      update();
      cleanup?.();
      return;
    }

    const canMorphBack = this.isElementLayoutVisible(triggerEl);

    this.runViewTransition(
      () => {
        update();
        if (canMorphBack) {
          triggerEl.classList.add(TRIGGER_ACTIVE_CLASS);
          triggerEl.style.visibility = '';
          triggerEl.style.viewTransitionName = DIALOG_VT_NAME;
        } else {
          this.restoreHiddenTrigger(triggerEl);
        }
      },
      () => {
        this.restoreHiddenTrigger(triggerEl);
        cleanup?.();
      },
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
  }

  /**
   * M3 Pattern 3 — Lateral Bidirectional Peer Slide (No Fade, 250ms medium1 + standard).
   * Slides outgoing and incoming peer tab panels in unison inside `targetEl`'s clipped box.
   */
  runPeerSlide(
    direction: PeerSlideDirection,
    update: () => void,
    targetEl?: HTMLElement | null
  ): void {
    const doc = this.document as unknown as {
      startViewTransition?: (cb: () => void) => {
        ready?: Promise<unknown>;
        updateCallbackDone?: Promise<unknown>;
        finished?: Promise<unknown>;
      };
      documentElement?: HTMLElement;
    };

    if (
      !targetEl ||
      !targetEl.isConnected ||
      typeof doc?.startViewTransition !== 'function' ||
      this.prefersReducedMotion()
    ) {
      update();
      this.safeTick();
      return;
    }

    const rootEl = doc.documentElement;
    const seq = ++this.peerSlideSeq;

    if (this.activePeerEl && this.activePeerEl !== targetEl) {
      this.activePeerEl.style.viewTransitionName = '';
    }
    this.activePeerEl = targetEl;
    targetEl.style.viewTransitionName = PEER_VT_NAME;

    rootEl?.classList.remove('vt-peer-forward', 'vt-peer-backward');
    rootEl?.classList.add(
      'vt-peer-slide',
      direction === 'backward' ? 'vt-peer-backward' : 'vt-peer-forward'
    );

    const transition = doc.startViewTransition(() => {
      update();
      this.safeTick();
    });

    transition?.ready?.catch(() => undefined);
    transition?.updateCallbackDone?.catch(() => undefined);

    const finalize = () => {
      if (this.peerSlideSeq !== seq) return;
      rootEl?.classList.remove('vt-peer-slide', 'vt-peer-forward', 'vt-peer-backward');
      if (this.activePeerEl) {
        this.activePeerEl.style.viewTransitionName = '';
        this.activePeerEl = null;
      }
    };

    if (transition?.finished) {
      transition.finished.catch(() => undefined).finally(finalize);
    } else {
      finalize();
    }
  }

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
