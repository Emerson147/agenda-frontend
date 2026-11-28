import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

/**
 * Material Design 3 (M3) Menu Component
 * Specs: https://m3.material.io/components/menus/specs
 * 
 * Physical Model & Tokens:
 * - Container: surface-container
 * - Elevation: Level 2 (shadow-md-sys-elevation-2)
 * - Shape: corner-medium (12dp Expressive) or corner-small (8dp)
 * - Padding: 8dp top & bottom (py-2)
 * - Min width: 112dp, Max width: 280dp
 */
@Component({
  selector: 'm3-menu',
  standalone: true,
  imports: [CommonModule],
  host: {
    class: 'block',
    role: 'menu',
  },
  template: `
    <div class="flex flex-col py-2 bg-md-sys-surface-container text-md-sys-on-surface rounded-md-sys-corner-medium shadow-md-sys-elevation-2 overflow-hidden min-w-[112px] max-w-[280px]">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3MenuComponent {}

/**
 * M3 Menu Item Component
 * 
 * Anatomy:
 * - Height: 48dp (WCAG accessible touch target)
 * - Horizontal padding: 12dp (px-3)
 * - Leading icon: 24dp (text-md-sys-on-surface-variant)
 * - Label: label-large (text-md-sys-on-surface)
 * - Trailing text/shortcut: label-medium
 * - Layer 2: M3StateLayerDirective (on-surface, 8% hover, 12% focus/pressed + ripple)
 */
@Component({
  selector: 'm3-menu-item',
  standalone: true,
  imports: [CommonModule, M3StateLayerDirective],
  host: {
    class: 'block w-full',
    role: 'none',
  },
  template: `
    <button
      type="button"
      role="menuitem"
      [disabled]="disabled()"
      (click)="onClick()"
      m3StateLayer
      color="on-surface"
      class="relative flex items-center justify-between w-full h-12 px-3 outline-none disabled:opacity-38 disabled:pointer-events-none cursor-pointer bg-transparent text-left overflow-hidden">
      
      <!-- Leading section (Icon + Label) -->
      <div class="flex items-center z-10 pointer-events-none">
        @if (leadingIcon()) {
          <span class="material-symbols-rounded text-[24px] text-md-sys-on-surface-variant mr-3 shrink-0">
            {{ leadingIcon() }}
          </span>
        }
        <span class="m3-label-large text-md-sys-on-surface truncate">
          <ng-content />
        </span>
      </div>

      <!-- Trailing section (Icon or shortcut text) -->
      @if (trailingIcon() || trailingText()) {
        <div class="flex items-center ml-4 z-10 text-md-sys-on-surface-variant pointer-events-none shrink-0">
          @if (trailingText()) {
            <span class="m3-label-medium mr-2">{{ trailingText() }}</span>
          }
          @if (trailingIcon()) {
            <span class="material-symbols-rounded text-[24px]">{{ trailingIcon() }}</span>
          }
        </div>
      }
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3MenuItemComponent {
  leadingIcon = input<string>('');
  trailingIcon = input<string>('');
  trailingText = input<string>('');
  disabled = input<boolean>(false);
  itemClick = output<void>();

  protected onClick(): void {
    if (!this.disabled()) {
      this.itemClick.emit();
    }
  }
}

