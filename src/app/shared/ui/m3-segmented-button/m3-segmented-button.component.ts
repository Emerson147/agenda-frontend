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

/**
 * Material Design 3 (M3) Segmented Button Component
 * Specifications: https://m3.material.io/components/segmented-buttons/specs
 *
 * Container:
 * - Height: 40dp (h-10)
 * - Corner: corner-full (rounded-full)
 * - Border: outline color
 */
@Component({
  selector: 'm3-segmented-button',
  standalone: true,
  template: `
    <div
      role="group"
      class="inline-flex h-10 rounded-md-sys-corner-full border border-md-sys-outline overflow-hidden select-none">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3SegmentedButtonComponent {}

/**
 * M3 Segmented Button Segment
 * Single segment with physical state layer and ripple.
 */
@Component({
  selector: 'm3-segmented-button-segment',
  standalone: true,
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
      inputs: ['disabled'],
    },
  ],
  template: `
    <button
      type="button"
      role="radio"
      [attr.aria-checked]="selected()"
      [attr.tabindex]="selected() ? 0 : -1"
      [disabled]="disabled()"
      (click)="onClick()"
      (keydown.enter)="onClick()"
      (keydown.space)="onClick(); $event.preventDefault()"
      [class]="segmentClasses()">

      <!-- Checked Icon Container (M3 Expressive Morph) -->
      @if (selected()) {
        <span
          class="material-symbols-rounded text-[18px] mr-2 shrink-0 animate-in fade-in zoom-in-75 duration-200 ease-md-sys-emphasized relative z-10"
          aria-hidden="true">
          check
        </span>
      } @else if (icon()) {
        <span
          class="material-symbols-rounded text-[18px] mr-2 shrink-0 relative z-10"
          aria-hidden="true">
          {{ icon() }}
        </span>
      }

      <!-- Label -->
      <span class="relative z-10 whitespace-nowrap">
        <ng-content />
      </span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex h-full border-r last:border-r-0 border-md-sys-outline',
  },
})
export class M3SegmentedButtonSegmentComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  icon = input<string>('');
  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  segmentClick = output<void>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    return this.selected() ? 'on-secondary' : 'on-surface';
  });

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.stateLayerColor());
    });
  }

  protected segmentClasses = computed(() => {
    const isSelected = this.selected();

    const base = [
      'relative flex items-center justify-center h-full px-4 m3-label-large outline-none',
      'cursor-pointer select-none transition-colors duration-200 ease-md-sys-standard',
      'focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60',
      'disabled:opacity-38 disabled:pointer-events-none',
    ];

    const variantStyle = isSelected
      ? 'bg-md-sys-secondary-container text-md-sys-on-secondary-container font-semibold'
      : 'bg-transparent text-md-sys-on-surface hover:text-md-sys-on-surface';

    return `${base.join(' ')} ${variantStyle}`.trim();
  });

  protected onClick(): void {
    if (!this.disabled()) {
      this.segmentClick.emit();
    }
  }
}

