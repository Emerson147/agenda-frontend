import {
  Component,
  input,
  output,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import {
  M3StateLayerDirective,
  M3StateLayerColor,
} from '../m3-state-layer/m3-state-layer.directive';

/**
 * Material Design 3 (M3) Navigation Rail Component
 * Specifications: https://m3.material.io/components/navigation-rail/specs
 *
 * Container:
 * - Color: surface
 * - Width: 80dp (w-20)
 */
@Component({
  selector: 'm3-navigation-rail',
  standalone: true,
  template: `
    <nav
      role="tablist"
      aria-orientation="vertical"
      class="flex flex-col items-center w-20 h-full py-4 bg-md-sys-surface text-md-sys-on-surface select-none border-r border-md-sys-outline-variant/30">

      <!-- Top Section (FAB or Menu icon) -->
      <div class="mb-6 flex flex-col items-center">
        <ng-content select="[m3-rail-top]" />
      </div>

      <!-- Center Section (Destinations) -->
      <div class="flex flex-col items-center gap-2 flex-1 overflow-y-auto hide-scrollbar w-full">
        <ng-content />
      </div>

      <!-- Bottom Section -->
      <div class="mt-auto flex flex-col items-center">
        <ng-content select="[m3-rail-bottom]" />
      </div>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3NavigationRailComponent {}

/**
 * M3 Navigation Rail Item
 * Specs:
 * - Active indicator: 56x32dp (w-14 h-8) rounded-full pill
 * - Physical state layer on active indicator pill
 */
@Component({
  selector: 'm3-navigation-rail-item',
  standalone: true,
  imports: [M3StateLayerDirective],
  template: `
    <button
      type="button"
      role="tab"
      [attr.aria-selected]="selected()"
      [attr.aria-label]="label()"
      [attr.tabindex]="selected() ? 0 : -1"
      [disabled]="disabled()"
      (click)="onClick()"
      (keydown.enter)="onClick()"
      (keydown.space)="onClick(); $event.preventDefault()"
      class="relative flex flex-col items-center justify-center w-full min-h-14 py-1 outline-none group cursor-pointer select-none disabled:opacity-38 disabled:pointer-events-none">

      <!-- Active Indicator Pill (56x32dp) with M3StateLayer -->
      <span
        m3StateLayer
        [color]="stateLayerColor()"
        [disabled]="disabled()"
        class="relative inline-flex items-center justify-center w-14 h-8 rounded-full transition-all duration-200 ease-md-sys-emphasized"
        [class.bg-md-sys-secondary-container]="selected()"
        [class.text-md-sys-on-secondary-container]="selected()"
        [class.bg-transparent]="!selected()"
        [class.text-md-sys-on-surface-variant]="!selected()">

        <!-- Icon in Layer 3 -->
        <span
          class="material-symbols-rounded text-[24px] leading-none shrink-0 relative z-10 transition-all duration-200"
          [class.icon-filled]="selected()"
          aria-hidden="true">
          {{ icon() }}
        </span>
      </span>

      <!-- Label -->
      @if (label()) {
        <span
          class="mt-1 m3-label-medium transition-colors duration-200 select-none text-center px-1"
          [class.font-semibold]="selected()"
          [class.text-md-sys-on-surface]="selected()"
          [class.text-md-sys-on-surface-variant]="!selected()">
          {{ label() }}
        </span>
      }
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3NavigationRailItemComponent {
  label = input<string>('');
  icon = input<string>('');
  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  itemClick = output<void>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    return this.selected() ? 'on-secondary' : 'on-surface-variant';
  });

  protected onClick(): void {
    if (!this.disabled()) {
      this.itemClick.emit();
    }
  }
}

