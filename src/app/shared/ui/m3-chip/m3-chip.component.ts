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
import {
  M3StateLayerDirective,
  M3StateLayerColor,
} from '../m3-state-layer/m3-state-layer.directive';

export type M3ChipVariant = 'assist' | 'filter' | 'input' | 'suggestion';
export type M3ChipIconColor = 'primary' | 'secondary' | 'tertiary' | 'error' | 'muted';

/**
 * Material Design 3 (M3) Chip Component
 * Specifications: https://m3.material.io/components/chips/specs
 *
 * Variants:
 * - 'assist': Informational metrics, guidance, and actions.
 * - 'filter': Selected/unselected state toggling.
 * - 'input': User data entries, attributes, and tags.
 * - 'suggestion': Proactive suggestions.
 *
 * Specs:
 * - Height: 32dp (h-8)
 * - Corner: corner-small (8dp)
 * - Typography: Label Medium (12sp, weight 500)
 * - State Layer: M3StateLayerDirective active when clickable=true
 * - Accessible roles: role="checkbox" for filter, role="button" for actions
 */
@Component({
  selector: 'm3-chip, [m3-chip], button[m3-chip]',
  standalone: true,
  imports: [CommonModule],
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
    },
  ],
  template: `
    <span class="relative z-10 inline-flex items-center gap-2">
      @if (icon()) {
        <span
          class="material-symbols-rounded text-[18px] shrink-0"
          [class.icon-filled]="iconFilled()"
          [class.text-md-sys-primary]="iconColor() === 'primary'"
          [class.text-md-sys-secondary]="iconColor() === 'secondary'"
          [class.text-md-sys-tertiary]="iconColor() === 'tertiary'"
          [class.text-md-sys-error]="iconColor() === 'error'"
          [class.text-md-sys-on-surface-variant]="!iconColor() || iconColor() === 'muted'"
          aria-hidden="true">
          {{ icon() }}
        </span>
      }
      <span class="m3-label-medium font-medium tracking-tight">
        <ng-content />
      </span>
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClasses()',
    '[attr.role]': 'resolvedRole()',
    '[attr.aria-checked]': 'variant() === "filter" ? selected() : null',
    '[attr.tabindex]': 'clickable() ? 0 : null',
    '(click)': 'handleClick($event)',
    '(keydown.enter)': 'handleKeyDown($event)',
    '(keydown.space)': 'handleKeyDown($event)',
  },
})
export class M3ChipComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  variant = input<M3ChipVariant>('assist');
  selected = input<boolean>(false);
  clickable = input<boolean>(false);
  icon = input<string | null>(null);
  iconFilled = input<boolean>(false);
  iconColor = input<M3ChipIconColor | null>(null);

  chipClick = output<MouseEvent | KeyboardEvent>();

  protected resolvedRole = computed(() => {
    if (!this.clickable()) return null;
    return this.variant() === 'filter' ? 'checkbox' : 'button';
  });

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    if (this.variant() === 'filter' && this.selected()) {
      return 'on-secondary';
    }
    return 'on-surface-variant';
  });

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.stateLayerColor());
      this.stateLayer.setDisabled(!this.clickable());
    });
  }

  protected hostClasses = computed(() => {
    const isClickable = this.clickable();
    const isFilterSelected = this.variant() === 'filter' && this.selected();

    const base = [
      'inline-flex items-center h-8 px-3.5 rounded-md-sys-corner-sm select-none relative overflow-hidden',
      'transition-all duration-200 ease-md-sys-standard',
    ];

    if (isClickable) {
      base.push(
        'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60',
        'hover:shadow-md-sys-elevation-1'
      );
    }

    let variantStyle = '';
    if (isFilterSelected) {
      variantStyle =
        'bg-md-sys-secondary-container text-md-sys-on-secondary-container font-semibold border border-transparent';
    } else if (this.variant() === 'assist') {
      variantStyle =
        'bg-md-sys-surface-container-low text-md-sys-on-surface border border-md-sys-outline';
    } else {
      variantStyle =
        'bg-md-sys-surface-container text-md-sys-on-surface-variant border border-transparent';
    }

    return `${base.join(' ')} ${variantStyle}`.trim();
  });

  protected handleClick(event: MouseEvent): void {
    if (!this.clickable()) return;
    this.chipClick.emit(event);
  }

  protected handleKeyDown(event: Event): void {
    if (!this.clickable()) return;
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.key === ' ' || keyEvent.key === 'Enter') {
      event.preventDefault();
      this.chipClick.emit(keyEvent);
    }
  }
}

