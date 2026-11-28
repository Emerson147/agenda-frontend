import {
  Directive,
  ElementRef,
  inject,
  input,
  signal,
  computed,
  effect,
  NgZone,
  OnDestroy,
  OnInit,
} from '@angular/core';

export type M3StateLayerColor =
  | 'primary'
  | 'on-primary'
  | 'secondary'
  | 'on-secondary'
  | 'on-surface'
  | 'on-surface-variant'
  | 'error';

/**
 * Material Design 3 (M3) State Layer & Ripple Directive
 * Specifications: https://m3.material.io/foundations/interaction-states
 *
 * Implements M3 physical interaction layers:
 * - Hover: 8% opacity
 * - Focus: 12% opacity
 * - Pressed: 12% opacity + circular wave originating from pointer coordinates
 */
@Directive({
  selector: '[m3StateLayer]',
  standalone: true,
  host: {
    '[class.relative]': 'true',
    '[class.overflow-hidden]': 'true',
  },
})
export class M3StateLayerDirective implements OnInit, OnDestroy {
  private readonly hostEl = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly zone = inject(NgZone);

  /** Color role of the state layer (matches the content color) */
  color = input<M3StateLayerColor>('on-primary');

  /** Whether interactions are disabled */
  disabled = input<boolean>(false);

  private manualDisabled = signal<boolean | null>(null);
  protected effectiveDisabled = computed(() => this.manualDisabled() ?? this.disabled());

  private manualColor = signal<M3StateLayerColor | null>(null);
  protected effectiveColor = computed(() => this.manualColor() ?? this.color());

  private stateOverlay: HTMLSpanElement | null = null;
  private unlistenPointerDown?: () => void;

  constructor() {
    effect(() => {
      this.effectiveColor();
      this.effectiveDisabled();
      this.updateOverlayColor();
    });
  }

  /** Programmatic override for hostDirectives composition */
  setColor(color: M3StateLayerColor): void {
    this.manualColor.set(color);
  }

  /** Programmatic override for hostDirectives composition */
  setDisabled(disabled: boolean): void {
    this.manualDisabled.set(disabled);
  }

  ngOnInit(): void {
    this.createStateOverlay();
    this.attachEvents();
  }

  ngOnDestroy(): void {
    this.unlistenPointerDown?.();
    this.stateOverlay?.remove();
  }

  private createStateOverlay(): void {
    // Layer 2: The State Layer overlay matching container bounds
    this.stateOverlay = document.createElement('span');
    this.stateOverlay.setAttribute('aria-hidden', 'true');
    this.stateOverlay.className =
      'pointer-events-none absolute inset-0 rounded-[inherit] transition-colors duration-150 ease-md-sys-standard';
    this.updateOverlayColor();
    this.hostEl.appendChild(this.stateOverlay);
  }

  private updateOverlayColor(): void {
    if (!this.stateOverlay) return;

    if (this.effectiveDisabled()) {
      this.stateOverlay.style.display = 'none';
      return;
    }
    this.stateOverlay.style.display = 'block';

    // Map M3 color roles to background utility classes
    const colorMap: Record<M3StateLayerColor, string> = {
      primary: 'hover:bg-md-sys-primary/8 focus-visible:bg-md-sys-primary/12',
      'on-primary': 'hover:bg-md-sys-on-primary/8 focus-visible:bg-md-sys-on-primary/12',
      secondary: 'hover:bg-md-sys-secondary/8 focus-visible:bg-md-sys-secondary/12',
      'on-secondary': 'hover:bg-md-sys-on-secondary/8 focus-visible:bg-md-sys-on-secondary/12',
      'on-surface': 'hover:bg-md-sys-on-surface/8 focus-visible:bg-md-sys-on-surface/12',
      'on-surface-variant':
        'hover:bg-md-sys-on-surface-variant/8 focus-visible:bg-md-sys-on-surface-variant/12',
      error: 'hover:bg-md-sys-error/8 focus-visible:bg-md-sys-error/12',
    };

    this.stateOverlay.className = `pointer-events-none absolute inset-0 rounded-[inherit] transition-colors duration-150 ease-md-sys-standard ${
      colorMap[this.effectiveColor()] || colorMap['on-primary']
    }`;
  }

  private attachEvents(): void {
    // Run outside Angular zone to avoid triggering change detection on raw pointer events
    this.zone.runOutsideAngular(() => {
      const onPointerDown = (event: PointerEvent) => {
        if (this.effectiveDisabled()) return;
        // Don't trigger ripple if reduced motion is requested
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        this.createRipple(event);
      };

      this.hostEl.addEventListener('pointerdown', onPointerDown);
      this.unlistenPointerDown = () => {
        this.hostEl.removeEventListener('pointerdown', onPointerDown);
      };
    });
  }

  private createRipple(event: PointerEvent): void {
    const rect = this.hostEl.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    // Calculate maximum radius to ensure circle covers the entire component bounds
    const maxDistX = Math.max(x, rect.width - x);
    const maxDistY = Math.max(y, rect.height - y);
    const radius = Math.hypot(maxDistX, maxDistY);

    const ripple = document.createElement('span');
    ripple.setAttribute('aria-hidden', 'true');

    // M3 Pressed color class mapping
    const pressedBgMap: Record<M3StateLayerColor, string> = {
      primary: 'bg-md-sys-primary/12',
      'on-primary': 'bg-md-sys-on-primary/12',
      secondary: 'bg-md-sys-secondary/12',
      'on-secondary': 'bg-md-sys-on-secondary/12',
      'on-surface': 'bg-md-sys-on-surface/12',
      'on-surface-variant': 'bg-md-sys-on-surface-variant/12',
      error: 'bg-md-sys-error/12',
    };

    const bgClass = pressedBgMap[this.effectiveColor()] || pressedBgMap['on-primary'];

    ripple.className = `pointer-events-none absolute rounded-full ${bgClass}`;
    ripple.style.width = `${radius * 2}px`;
    ripple.style.height = `${radius * 2}px`;
    ripple.style.left = `${x - radius}px`;
    ripple.style.top = `${y - radius}px`;
    ripple.style.transform = 'scale(0)';
    ripple.style.opacity = '1';
    ripple.style.transition =
      'transform 350ms cubic-bezier(0.2, 0, 0, 1), opacity 300ms cubic-bezier(0.2, 0, 0, 1)';

    this.hostEl.appendChild(ripple);

    // Force layout reflow before triggering animation
    requestAnimationFrame(() => {
      ripple.style.transform = 'scale(1)';
    });

    const releaseRipple = () => {
      ripple.style.opacity = '0';
      setTimeout(() => ripple.remove(), 300);
      window.removeEventListener('pointerup', releaseRipple);
      window.removeEventListener('pointercancel', releaseRipple);
    };

    window.addEventListener('pointerup', releaseRipple, { once: true });
    window.addEventListener('pointercancel', releaseRipple, { once: true });
  }
}
