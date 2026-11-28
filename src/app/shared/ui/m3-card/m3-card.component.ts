import {
  Component,
  input,
  output,
  computed,
  effect,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

export type M3CardVariant = 'filled' | 'elevated' | 'outlined';
export type M3CardShape = 'md' | 'lg';

/**
 * Material Design 3 (M3) Card Component
 * Specifications: https://m3.material.io/components/cards/specs
 *
 * Variants:
 * - 'filled': Surface container highest with no border.
 * - 'elevated': Surface container low with elevation-1 resting shadow.
 * - 'outlined': Base surface with outline-variant border.
 *
 * Specs:
 * - Shape: corner-md (12dp) canonical M3 geometry (or corner-lg 16dp).
 * - Interactive: M3StateLayerDirective (hover 8%, focus 12%, pressed 12% + ripple)
 *   plus keyboard accessibility (role="button", tabindex="0", Enter/Space).
 */
@Component({
  selector: 'm3-card, [m3-card], section[m3-card]',
  standalone: true,
  imports: [CommonModule],
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
    },
  ],
  template: `
    <div class="relative z-10 w-full h-full">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClasses()',
    '[attr.role]': 'interactive() ? "button" : null',
    '[attr.tabindex]': 'interactive() ? 0 : null',
    '(click)': 'handleClick($event)',
    '(keydown.enter)': 'handleKeyDown($event)',
    '(keydown.space)': 'handleKeyDown($event)',
  },
})
export class M3CardComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  /** Card visual variant: 'filled' | 'elevated' | 'outlined' */
  variant = input<M3CardVariant>('elevated');

  /** Corner geometry: 'md' (12dp, canonical M3) | 'lg' (16dp) */
  shape = input<M3CardShape>('md');

  /** Whether the card responds to user hover, touch, and keyboard navigation */
  interactive = input<boolean>(false);

  /** Custom padding override: 'none' | 'sm' | 'md' | 'lg' */
  padding = input<'none' | 'sm' | 'md' | 'lg'>('lg');

  /** Emits when interactive card is clicked or triggered via keyboard */
  cardClick = output<MouseEvent | KeyboardEvent>();

  constructor() {
    effect(() => {
      this.stateLayer.setColor('on-surface');
      this.stateLayer.setDisabled(!this.interactive());
    });
  }

  protected hostClasses = computed(() => {
    const isInteractive = this.interactive();
    const cornerClass =
      this.shape() === 'lg' ? 'rounded-md-sys-corner-lg' : 'rounded-md-sys-corner-md';

    const base = [
      'block text-md-sys-on-surface select-none overflow-hidden relative',
      'transition-all duration-200 ease-md-sys-emphasized',
      cornerClass,
    ];

    if (isInteractive) {
      base.push(
        'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60'
      );
    }

    const paddingClasses: Record<string, string> = {
      none: '',
      sm: 'p-4',
      md: 'p-6',
      lg: 'p-6 sm:p-8',
    };

    const variantClasses: Record<M3CardVariant, string> = {
      filled: isInteractive
        ? 'bg-md-sys-surface-container-highest border-0 hover:shadow-md-sys-elevation-1 active:shadow-none'
        : 'bg-md-sys-surface-container-highest border-0',

      elevated: isInteractive
        ? 'bg-md-sys-surface-container-low border-0 shadow-md-sys-elevation-1 hover:shadow-md-sys-elevation-2 active:shadow-md-sys-elevation-1'
        : 'bg-md-sys-surface-container-low border-0 shadow-md-sys-elevation-1',

      outlined: isInteractive
        ? 'bg-md-sys-surface border border-md-sys-outline-variant hover:shadow-md-sys-elevation-1 active:shadow-none'
        : 'bg-md-sys-surface border border-md-sys-outline-variant',
    };

    return `${base.join(' ')} ${variantClasses[this.variant()]} ${paddingClasses[this.padding()]}`.trim();
  });

  protected handleClick(event: MouseEvent): void {
    if (!this.interactive()) return;
    this.cardClick.emit(event);
  }

  protected handleKeyDown(event: Event): void {
    if (!this.interactive()) return;
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.key === ' ' || keyEvent.key === 'Enter') {
      event.preventDefault();
      this.cardClick.emit(keyEvent);
    }
  }
}

