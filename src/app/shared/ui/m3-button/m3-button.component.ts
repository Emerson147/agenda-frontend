import {
  Component,
  input,
  output,
  computed,
  effect,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core';
import {
  M3StateLayerDirective,
  M3StateLayerColor,
} from '../m3-state-layer/m3-state-layer.directive';

export type M3ButtonVariant =
  | 'filled'
  | 'tonal'
  | 'outlined'
  | 'text'
  | 'elevated';

/**
 * Material Design 3 (M3) Button Component
 * Specifications: https://m3.material.io/components/buttons/specs
 *
 * Variants:
 * - 'filled': Highest emphasis. Primary container, onPrimary content.
 * - 'tonal': Medium-high emphasis. Secondary container, onSecondaryContainer content.
 * - 'outlined': Medium emphasis. Outline border, no fill, primary content.
 * - 'text': Low emphasis. No container, primary content.
 * - 'elevated': Medium emphasis with elevation-1 resting.
 *
 * M3 Physical Layer System:
 * - Layer 1: Container background + border
 * - Layer 2: State layer overlay (Hover 8%, Focus 12%, Pressed 12% + Ripple) via M3StateLayerDirective
 * - Layer 3: Content (Label + Icons) elevated above state layer (z-10)
 */
@Component({
  selector: 'button[m3-button], a[m3-button]',
  standalone: true,
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
      inputs: ['disabled'],
    },
  ],
  template: `
    @if (leadingIcon()) {
      <span class="material-symbols-rounded text-[18px] leading-none shrink-0 relative z-10" aria-hidden="true">
        {{ leadingIcon() }}
      </span>
    }
    <span class="relative z-10 inline-flex items-center gap-2">
      <ng-content />
    </span>
    @if (trailingIcon()) {
      <span class="material-symbols-rounded text-[18px] leading-none shrink-0 relative z-10" aria-hidden="true">
        {{ trailingIcon() }}
      </span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClasses()',
    '[attr.disabled]': '(disabled() || loading()) ? true : null',
    '[attr.aria-disabled]': 'disabled() || loading()',
    '[attr.aria-busy]': 'loading()',
    '(click)': 'handleClick($event)',
  },
})
export class M3ButtonComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  /** Visual variant */
  variant = input<M3ButtonVariant>('filled');

  /** Leading icon (Material Symbols name, e.g. 'add', 'send') */
  leadingIcon = input<string>('');

  /** Trailing icon (Material Symbols name) */
  trailingIcon = input<string>('');

  /** Whether the button is disabled */
  disabled = input<boolean>(false);

  /** Whether to show a loading state */
  loading = input<boolean>(false);

  /** Click event emitter */
  btnClick = output<MouseEvent>();

  constructor() {
    effect(() => {
      const v = this.variant();
      const colorMap: Record<M3ButtonVariant, M3StateLayerColor> = {
        filled: 'on-primary',
        tonal: 'on-secondary',
        outlined: 'primary',
        text: 'primary',
        elevated: 'primary',
      };
      this.stateLayer.setColor(colorMap[v] || 'on-primary');
    });
  }

  protected hostClasses = computed(() => {
    const hasLeading = !!this.leadingIcon();
    const hasTrailing = !!this.trailingIcon();

    // M3 spec: 16dp on the icon side, 24dp on the label side
    let padding: string;
    if (hasLeading && hasTrailing) {
      padding = 'px-4';
    } else if (hasLeading) {
      padding = 'pl-4 pr-6';
    } else if (hasTrailing) {
      padding = 'pl-6 pr-4';
    } else {
      padding = 'px-6';
    }

    const base = [
      'inline-flex items-center justify-center gap-2',
      'h-10 rounded-md-sys-corner-full',
      'm3-label-large',
      'transition-all duration-200 ease-md-sys-standard',
      'cursor-pointer select-none outline-none',
      'relative overflow-hidden',
      'focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60',
      'disabled:pointer-events-none disabled:opacity-38',
      padding,
    ].join(' ');

    const variantClasses: Record<M3ButtonVariant, string> = {
      filled:
        'bg-md-sys-primary text-md-sys-on-primary hover:shadow-md-sys-elevation-1 active:shadow-none',
      tonal:
        'bg-md-sys-secondary-container text-md-sys-on-secondary-container hover:shadow-md-sys-elevation-1 active:shadow-none',
      outlined:
        'bg-transparent text-md-sys-primary border border-md-sys-outline',
      text:
        'bg-transparent text-md-sys-primary px-3',
      elevated:
        'bg-md-sys-surface-container-low text-md-sys-primary shadow-md-sys-elevation-1 hover:shadow-md-sys-elevation-2 active:shadow-md-sys-elevation-1',
    };

    return `${base} ${variantClasses[this.variant()]}`.trim();
  });

  protected handleClick(event: Event): void {
    if (this.disabled() || this.loading()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.btnClick.emit(event as MouseEvent);
  }
}

