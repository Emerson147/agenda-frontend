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

export type M3ButtonGroupVariant = 'capsule' | 'connected';

/**
 * Material Design 3 (M3) Button Group Component
 * Specifications: https://m3.material.io/components/button-groups/specs
 */
@Component({
  selector: 'm3-button-group',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      role="group"
      [class]="containerClasses()">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3ButtonGroupComponent {
  /** Visual variant: 'capsule' (floating pill track) or 'connected' (joined borders) */
  variant = input<M3ButtonGroupVariant>('capsule');

  protected containerClasses = computed(() => {
    if (this.variant() === 'connected') {
      return 'inline-flex h-10 rounded-md-sys-corner-full border border-md-sys-outline/30 overflow-hidden divide-x divide-md-sys-outline/20';
    }
    // 'capsule' variant (Modern M3 Expressive track)
    return 'inline-flex p-1.5 rounded-full bg-md-sys-surface-container/80 border border-md-sys-outline/25 backdrop-blur-md gap-1 shadow-xs';
  });
}

/**
 * Material Design 3 (M3) Button Group Item
 */
@Component({
  selector: 'button[m3-button-group-item]',
  standalone: true,
  imports: [CommonModule],
  hostDirectives: [M3StateLayerDirective],
  template: `
    @if (leadingIcon()) {
      <span class="material-symbols-rounded text-[18px] leading-none shrink-0 z-10 pointer-events-none transition-transform duration-300 ease-(--ease-md-sys-emphasized) group-hover:scale-110">
        {{ leadingIcon() }}
      </span>
    }
    <span class="z-10 leading-none pointer-events-none transition-transform duration-300 ease-(--ease-md-sys-emphasized)"><ng-content /></span>
    @if (trailingIcon()) {
      <span class="material-symbols-rounded text-[18px] leading-none shrink-0 z-10 pointer-events-none transition-transform duration-300 ease-(--ease-md-sys-emphasized) group-hover:scale-110">
        {{ trailingIcon() }}
      </span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClasses()',
    '[attr.aria-pressed]': 'selected()',
    '[attr.disabled]': 'disabled() ? true : null',
    '(click)': 'handleClick($event)',
  },
})
export class M3ButtonGroupItemComponent {
  private stateLayer = inject(M3StateLayerDirective, { host: true });

  selected = input<boolean>(false);
  disabled = input<boolean>(false);
  leadingIcon = input<string>('');
  trailingIcon = input<string>('');
  itemClick = output<MouseEvent>();

  constructor() {
    effect(() => {
      this.stateLayer.setColor(this.selected() ? 'on-primary' : 'on-surface');
      this.stateLayer.setDisabled(this.disabled());
    });
  }

  protected hostClasses = computed(() => {
    const isSel = this.selected();

    const base = [
      'group relative inline-flex items-center justify-center gap-2',
      'h-9 px-4 text-xs font-medium',
      'transition-all duration-300 ease-(--ease-md-sys-emphasized)',
      'cursor-pointer select-none outline-none overflow-hidden',
      'disabled:pointer-events-none disabled:opacity-38',
    ];

    if (isSel) {
      base.push(
        'rounded-full bg-md-sys-primary text-md-sys-on-primary shadow-xs font-semibold hover:shadow-sm hover:brightness-110 active:scale-[0.97]'
      );
    } else {
      base.push(
        'rounded-full bg-transparent text-md-sys-on-surface-variant hover:bg-md-sys-surface-container-highest hover:text-md-sys-on-surface hover:shadow-xs hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]'
      );
    }

    return base.join(' ');
  });

  protected handleClick(event: MouseEvent): void {
    if (!this.disabled()) {
      this.itemClick.emit(event);
    }
  }
}

