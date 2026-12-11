import { CommonModule, DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  inject,
  input,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';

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
    '(keydown)': 'onKeydown($event)',
  },
  template: `
    <div
      [class]="embedded()
        ? 'flex flex-col py-1.5 text-main'
        : 'flex flex-col py-2 bg-surface-box text-main rounded-m3-md shadow-m3-level2 overflow-hidden min-w-[112px] max-w-[280px]'">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3MenuComponent {
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);

  readonly embedded = input<boolean>(false);

  protected onKeydown(event: KeyboardEvent): void {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;

    const items = Array.from(
      this.hostEl.nativeElement.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    );
    if (items.length === 0) return;

    event.preventDefault();
    const activeIndex = items.findIndex((el) => el === this.document.activeElement);

    if (event.key === 'Home') {
      items[0].focus();
      return;
    }
    if (event.key === 'End') {
      items[items.length - 1].focus();
      return;
    }

    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = activeIndex === -1
      ? (delta > 0 ? 0 : items.length - 1)
      : (activeIndex + delta + items.length) % items.length;

    items[nextIndex].focus();
  }
}

/**
 * M3 Menu Item Component
 *
 * Anatomy:
 * - Height: 48dp (WCAG accessible touch target)
 * - Horizontal padding: 12dp (px-3)
 * - Leading icon: 24dp (text-muted or text-error for danger tone)
 * - Label: text-label-lg (text-main or text-error for danger tone)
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
      class="state-layer focus-ring-m3 relative flex items-center justify-between w-full h-12 px-3.5 disabled:opacity-[0.38] disabled:pointer-events-none cursor-pointer bg-transparent text-start overflow-hidden"
      [class.text-error]="tone() === 'danger'"
      [class.text-main]="tone() !== 'danger'">

      <!-- Leading section (Icon + Label) -->
      <div class="flex items-center min-w-0 z-10 pointer-events-none">
        @if (leadingIcon()) {
          <span
            class="material-symbols-rounded text-[22px] me-3 shrink-0"
            [class.text-error]="tone() === 'danger'"
            [class.text-muted]="tone() !== 'danger'"
            aria-hidden="true">
            {{ leadingIcon() }}
          </span>
        }
        <span
          class="text-label-lg truncate"
          [class.text-error]="tone() === 'danger'"
          [class.text-main]="tone() !== 'danger'">
          <ng-content />
        </span>
      </div>

      <!-- Trailing section (Icon or shortcut text) -->
      @if (trailingIcon() || trailingText()) {
        <div class="flex items-center ms-3 z-10 text-muted pointer-events-none shrink-0">
          @if (trailingText()) {
            <span class="text-label-md tabular-nums" [class.me-1.5]="!!trailingIcon()">{{ trailingText() }}</span>
          }
          @if (trailingIcon()) {
            <span class="material-symbols-rounded text-[20px]" aria-hidden="true">{{ trailingIcon() }}</span>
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
  tone = input<'default' | 'danger'>('default');
  disabled = input<boolean>(false);
  itemClick = output<void>();

  protected onClick(): void {
    if (!this.disabled()) {
      this.itemClick.emit();
    }
  }
}

