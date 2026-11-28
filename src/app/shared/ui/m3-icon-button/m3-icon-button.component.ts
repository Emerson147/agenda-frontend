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

export type M3IconButtonVariant =
  | 'standard'
  | 'filled'
  | 'tonal'
  | 'outlined';

/**
 * Material Design 3 (M3) Icon Button Component
 * Specifications: https://m3.material.io/components/icon-buttons/specs
 *
 * Variants:
 * - 'standard': No container, icon only.
 * - 'filled': Filled primary container, highest emphasis.
 * - 'tonal': Secondary container, medium-high emphasis.
 * - 'outlined': Outline border, no fill, medium emphasis.
 *
 * Specs:
 * - Container: 40x40dp
 * - Corner: full
 * - Icon: 24dp
 * - Toggle: selected state changes color/fill
 * - Physical layer: M3StateLayerDirective handles hover 8%, focus 12%, pressed 12% + ripple
 */
@Component({
  selector: 'button[m3-icon-button], a[m3-icon-button]',
  standalone: true,
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
      inputs: ['disabled'],
    },
  ],
  template: `
    <span class="material-symbols-rounded text-[24px] leading-none transition-all duration-150 relative z-10" aria-hidden="true">
      <ng-content />
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClasses()',
    '[attr.disabled]': 'disabled() ? true : null',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.aria-pressed]': 'toggle() ? selected() : null',
    '(click)': 'handleClick($event)',
  },
})
export class M3IconButtonComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  /** Visual variant */
  variant = input<M3IconButtonVariant>('standard');

  /** Whether the button is disabled */
  disabled = input<boolean>(false);

  /**
   * When true, the button behaves as a toggle.
   * Use with [selected] to control active state.
   */
  toggle = input<boolean>(false);

  /** Current selected state (only relevant when toggle=true) */
  selected = input<boolean>(false);

  /** Emits the new selected state when toggled */
  selectedChange = output<boolean>();

  /** Click event emitter */
  btnClick = output<MouseEvent>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    const isSelected = this.toggle() && this.selected();
    switch (this.variant()) {
      case 'standard':
        return isSelected ? 'primary' : 'on-surface-variant';
      case 'filled':
        return isSelected ? 'on-primary' : 'primary';
      case 'tonal':
        return isSelected ? 'on-secondary' : 'on-surface-variant';
      case 'outlined':
        return isSelected ? 'on-primary' : 'on-surface-variant';
      default:
        return 'on-surface-variant';
    }
  });

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.stateLayerColor());
    });
  }

  protected hostClasses = computed(() => {
    const base = [
      'inline-flex items-center justify-center',
      'w-10 h-10 rounded-md-sys-corner-full',
      'transition-all duration-200 ease-md-sys-standard',
      'cursor-pointer select-none outline-none',
      'relative overflow-hidden',
      'focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60',
      'disabled:pointer-events-none disabled:opacity-38',
    ].join(' ');

    const isSelected = this.toggle() && this.selected();

    const variantClasses: Record<M3IconButtonVariant, string> = {
      standard: isSelected
        ? 'bg-transparent text-md-sys-primary'
        : 'bg-transparent text-md-sys-on-surface-variant',

      filled: isSelected
        ? 'bg-md-sys-primary text-md-sys-on-primary'
        : 'bg-md-sys-surface-container-highest text-md-sys-primary',

      tonal: isSelected
        ? 'bg-md-sys-secondary-container text-md-sys-on-secondary-container'
        : 'bg-md-sys-surface-container-highest text-md-sys-on-surface-variant',

      outlined: isSelected
        ? 'bg-md-sys-inverse-surface text-md-sys-inverse-on-surface border border-md-sys-inverse-surface'
        : 'bg-transparent text-md-sys-on-surface-variant border border-md-sys-outline',
    };

    return `${base} ${variantClasses[this.variant()]}`.trim();
  });

  protected handleClick(event: Event): void {
    if (this.disabled()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (this.toggle()) {
      this.selectedChange.emit(!this.selected());
    }
    this.btnClick.emit(event as MouseEvent);
  }
}

