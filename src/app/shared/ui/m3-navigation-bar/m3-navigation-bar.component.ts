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
 * Material Design 3 (M3) Navigation Bar Component
 * Specifications: https://m3.material.io/components/navigation-bar/specs
 *
 * Container:
 * - Color: surface-container
 * - Height: 80dp (h-20)
 * - Elevation: level 2
 */
@Component({
  selector: 'm3-navigation-bar',
  standalone: true,
  template: `
    <nav
      role="tablist"
      class="flex items-center justify-around w-full h-20 px-2 bg-md-sys-surface-container text-md-sys-on-surface select-none border-t border-md-sys-outline-variant/30">
      <ng-content />
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3NavigationBarComponent {}

/**
 * M3 Navigation Bar Item (Tab)
 * Specs:
 * - Active indicator: 64x32dp (w-16 h-8) rounded-full pill in secondary-container
 * - Icon: 24dp (fills when selected)
 * - Physical state layer on active indicator pill
 */
@Component({
  selector: 'm3-navigation-tab',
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
      class="relative flex flex-col items-center justify-center flex-1 h-full min-w-12 max-w-20 outline-none group cursor-pointer select-none disabled:opacity-38 disabled:pointer-events-none">

      <!-- Active Indicator Pill (64x32dp) with M3StateLayer -->
      <span
        m3StateLayer
        [color]="stateLayerColor()"
        [disabled]="disabled()"
        class="relative inline-flex items-center justify-center w-16 h-8 rounded-full transition-all duration-200 ease-md-sys-emphasized"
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
      <span
        class="mt-1 m3-label-medium transition-colors duration-200 select-none"
        [class.font-semibold]="selected()"
        [class.text-md-sys-on-surface]="selected()"
        [class.text-md-sys-on-surface-variant]="!selected()">
        {{ label() }}
      </span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3NavigationTabComponent {
  label = input<string>('');
  icon = input<string>('');
  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  tabClick = output<void>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    return this.selected() ? 'on-secondary' : 'on-surface-variant';
  });

  protected onClick(): void {
    if (!this.disabled()) {
      this.tabClick.emit();
    }
  }
}

