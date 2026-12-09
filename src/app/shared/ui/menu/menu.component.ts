import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Material Design 3 (M3) Menu Component
 * Specs: https://m3.material.io/components/menus/specs
 *
 * Physical Model & Tokens:
 * - Container: surface-container (--color-surface-box)
 * - Elevation: Level 2 (shadow-m3-level2)
 * - Shape: corner-medium (rounded-m3-md)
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
    <div class="flex flex-col py-2 bg-surface-box text-main rounded-m3-md shadow-m3-level2 overflow-hidden min-w-[112px] max-w-[280px]">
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
 * - Leading icon: 24dp (text-muted)
 * - Label: text-label-lg (text-main)
 * - Trailing text/shortcut: text-label-md
 * - Layer 2: CSS .state-layer + .focus-ring-m3
 */
@Component({
  selector: 'm3-menu-item',
  standalone: true,
  imports: [CommonModule],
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
      class="state-layer focus-ring-m3 relative flex items-center justify-between w-full h-12 px-3 disabled:opacity-[0.38] disabled:pointer-events-none cursor-pointer bg-transparent text-start overflow-hidden">

      <!-- Leading section (Icon + Label) -->
      <div class="flex items-center z-10 pointer-events-none">
        @if (leadingIcon()) {
          <span class="material-symbols-rounded text-[24px] text-muted me-3 shrink-0" aria-hidden="true">
            {{ leadingIcon() }}
          </span>
        }
        <span class="text-label-lg text-main truncate">
          <ng-content />
        </span>
      </div>

      <!-- Trailing section (Icon or shortcut text) -->
      @if (trailingIcon() || trailingText()) {
        <div class="flex items-center ms-4 z-10 text-muted pointer-events-none shrink-0">
          @if (trailingText()) {
            <span class="text-label-md me-2">{{ trailingText() }}</span>
          }
          @if (trailingIcon()) {
            <span class="material-symbols-rounded text-[24px]" aria-hidden="true">{{ trailingIcon() }}</span>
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

