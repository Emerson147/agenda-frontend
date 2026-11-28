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

export type M3TabVariant = 'primary' | 'secondary';

/**
 * Material Design 3 (M3) Tabs Component
 * Specifications: https://m3.material.io/components/tabs/specs
 */
@Component({
  selector: 'm3-tabs',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Tab list container -->
    <div
      role="tablist"
      class="flex flex-row relative select-none"
      [class]="containerClasses()">

      <!-- Container divider (for secondary tabs) -->
      @if (variant() === 'secondary') {
        <div class="absolute bottom-0 left-0 right-0 h-px bg-md-sys-surface-variant" aria-hidden="true"></div>
      }

      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full overflow-x-auto overflow-y-hidden hide-scrollbar',
  },
})
export class M3TabsComponent {
  /** 'primary' (with floating pill indicator) or 'secondary' (with full-width divider) */
  variant = input<M3TabVariant>('primary');

  protected containerClasses = computed(() => {
    return 'h-12'; // 48dp canonical tab height
  });
}

/**
 * Individual Tab with physical State Layer and Ripple
 */
@Component({
  selector: 'm3-tab',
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
      role="tab"
      [attr.aria-selected]="selected()"
      [attr.tabindex]="selected() ? 0 : -1"
      [disabled]="disabled()"
      [class]="tabClasses()"
      (click)="onClick()"
      (keydown.enter)="onClick()"
      (keydown.space)="onClick(); $event.preventDefault()">

      <!-- Content wrapper (centers text/icon in Layer 3) -->
      <span class="relative z-10 flex flex-col items-center justify-center h-full px-4 w-full m3-title-small">
        <!-- Icon -->
        @if (icon()) {
          <span class="material-symbols-rounded text-[24px] mb-1 leading-none shrink-0" aria-hidden="true">
            {{ icon() }}
          </span>
        }

        <!-- Text -->
        <span class="whitespace-nowrap">
          <ng-content />
        </span>

        <!-- Indicator (Primary: bottom, pill shape. Secondary: bottom, full width) -->
        @if (selected()) {
          <span [class]="indicatorClasses()" aria-hidden="true"></span>
        }
      </span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex-1 inline-flex h-full min-w-[90px]',
  },
})
export class M3TabComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  icon = input<string>('');

  /** Must match the parent group variant */
  variant = input<M3TabVariant>('primary');

  tabClick = output<void>();

  protected stateLayerColor = computed<M3StateLayerColor>(() => {
    return this.selected() ? 'primary' : 'on-surface-variant';
  });

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.stateLayerColor());
    });
  }

  protected tabClasses = computed(() => {
    const active = this.selected();
    const color = active ? 'text-md-sys-primary font-semibold' : 'text-md-sys-on-surface-variant';

    return [
      'relative flex-1 w-full h-full cursor-pointer outline-none select-none',
      'transition-colors duration-200 ease-md-sys-standard',
      'focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60',
      'disabled:pointer-events-none disabled:opacity-38',
      color,
    ].join(' ');
  });

  protected indicatorClasses = computed(() => {
    const isPrimary = this.variant() === 'primary';
    const base = 'absolute bottom-0 bg-md-sys-primary animate-in fade-in slide-in-from-bottom-1 duration-200 ease-md-sys-emphasized';

    // Primary: 3dp height, rounded top, matches content width
    // Secondary: 2dp height, full width
    if (isPrimary) {
      return `${base} h-[3px] rounded-t-md-sys-corner-full w-[calc(100%-32px)]`;
    }
    return `${base} h-[2px] w-full`;
  });

  protected onClick(): void {
    if (!this.disabled()) {
      this.tabClick.emit();
    }
  }
}

