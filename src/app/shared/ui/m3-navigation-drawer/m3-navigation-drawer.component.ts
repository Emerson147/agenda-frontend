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
 * Material Design 3 (M3) Navigation Drawer Component
 * Specifications: https://m3.material.io/components/navigation-drawer/specs
 *
 * Container:
 * - Color: surface-container-low
 * - Width: 360dp (w-90)
 * - Corner: extra-large (28dp) on right side
 */
@Component({
  selector: 'm3-navigation-drawer',
  standalone: true,
  template: `
    <aside
      class="flex flex-col w-90 h-full px-3 py-4 bg-md-sys-surface-container-low text-md-sys-on-surface rounded-r-md-sys-corner-extra-large select-none border-r border-md-sys-outline-variant/30">

      <!-- Headline / Title area -->
      @if (headline()) {
        <div class="px-4 mb-4 m3-title-small text-md-sys-on-surface-variant">
          {{ headline() }}
        </div>
      }

      <!-- Content (List of destinations) -->
      <nav class="flex flex-col gap-1 overflow-y-auto hide-scrollbar">
        <ng-content />
      </nav>
    </aside>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3NavigationDrawerComponent {
  headline = input<string>('');
}

/**
 * M3 Navigation Drawer Item
 * Active: Secondary container, shape full
 */
@Component({
  selector: 'm3-navigation-drawer-item',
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
      role="link"
      [attr.aria-current]="selected() ? 'page' : null"
      [disabled]="disabled()"
      (click)="onClick()"
      (keydown.enter)="onClick()"
      (keydown.space)="onClick(); $event.preventDefault()"
      class="relative flex items-center w-full h-14 px-4 rounded-md-sys-corner-full outline-none group cursor-pointer select-none disabled:opacity-38 disabled:pointer-events-none transition-colors duration-200 ease-md-sys-standard focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60"
      [class.bg-md-sys-secondary-container]="selected()"
      [class.bg-transparent]="!selected()">

      <!-- Leading Icon (Layer 3) -->
      @if (icon()) {
        <span
          class="material-symbols-rounded text-[24px] mr-3 shrink-0 relative z-10 transition-all duration-200"
          [class.icon-filled]="selected()"
          [class.text-md-sys-on-secondary-container]="selected()"
          [class.text-md-sys-on-surface-variant]="!selected()"
          aria-hidden="true">
          {{ icon() }}
        </span>
      }

      <!-- Label (Layer 3) -->
      <span
        class="m3-label-large relative z-10 transition-colors duration-200"
        [class.font-semibold]="selected()"
        [class.text-md-sys-on-secondary-container]="selected()"
        [class.text-md-sys-on-surface]="!selected()">
        <ng-content />
      </span>

      <!-- Badge or Trailing Element (Layer 3) -->
      <div class="ml-auto relative z-10 text-md-sys-on-surface-variant">
        <ng-content select="[m3-drawer-trailing]" />
      </div>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
})
export class M3NavigationDrawerItemComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  icon = input<string>('');
  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  itemClick = output<void>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    return this.selected() ? 'on-secondary' : 'on-surface-variant';
  });

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.stateLayerColor());
    });
  }

  protected onClick(): void {
    if (!this.disabled()) {
      this.itemClick.emit();
    }
  }
}

