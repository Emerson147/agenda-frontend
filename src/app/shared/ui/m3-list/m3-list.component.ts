import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

@Component({
  selector: 'm3-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ul
      role="list"
      class="flex flex-col w-full py-2 m-0 p-0 list-none bg-md-sys-surface text-md-sys-on-surface">
      <ng-content />
    </ul>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3ListComponent {}

/**
 * Material Design 3 (M3) List Item Component
 * Specifications: https://m3.material.io/components/lists/specs
 *
 * Physical Model & Tokens:
 * - 1-line: 56dp height (min-h-14)
 * - 2-line: 72dp height (min-h-[72px])
 * - 3-line: 88dp height (min-h-[88px])
 * - Background: surface
 * - Headline: body-large (text-md-sys-on-surface)
 * - Supporting text: body-medium (text-md-sys-on-surface-variant)
 * - State layer: M3StateLayerDirective (on-surface, 8% hover, 12% focus/pressed + ripple)
 */
@Component({
  selector: 'm3-list-item',
  standalone: true,
  imports: [CommonModule, M3StateLayerDirective],
  template: `
    <li
      [attr.role]="clickable() ? 'button' : null"
      [attr.tabindex]="clickable() && !disabled() ? 0 : null"
      (click)="onClick()"
      (keydown.enter)="onKeydown($event)"
      (keydown.space)="onKeydown($event)"
      m3StateLayer
      color="on-surface"
      [disabled]="disabled() || !clickable()"
      class="relative flex items-center justify-between w-full px-4 min-h-14 bg-md-sys-surface outline-none select-none overflow-hidden"
      [class.cursor-pointer]="clickable() && !disabled()"
      [class.opacity-38]="disabled()"
      [class.pointer-events-none]="disabled()"
      [class.min-h-[72px]]="supportingText()"
      [class.min-h-[88px]]="multiLineSupportingText()">
      
      <div class="flex items-center gap-4 flex-1 overflow-hidden z-10 pointer-events-none">
        
        <!-- Leading Icon / Graphic -->
        @if (leadingIcon()) {
          <span class="material-symbols-rounded text-[24px] text-md-sys-on-surface-variant shrink-0">
            {{ leadingIcon() }}
          </span>
        }

        <!-- Text Content Area -->
        <div class="flex flex-col flex-1 overflow-hidden justify-center py-2">
          <!-- Headline -->
          <span class="m3-body-large text-md-sys-on-surface truncate">
            <ng-content />
          </span>
          
          <!-- Supporting Text -->
          @if (supportingText()) {
            <span 
              class="m3-body-medium text-md-sys-on-surface-variant mt-0.5"
              [class.truncate]="!multiLineSupportingText()"
              [class.line-clamp-2]="multiLineSupportingText()">
              {{ supportingText() }}
            </span>
          }
        </div>
      </div>

      <!-- Trailing content -->
      <div class="flex items-center gap-4 ml-4 shrink-0 z-10">
        <ng-content select="[m3-list-trailing]"></ng-content>
      </div>
    </li>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3ListItemComponent {
  /** Leading icon material symbol name */
  leadingIcon = input<string>('');

  /** Supporting text displayed below the headline */
  supportingText = input<string>('');

  /** If true, supporting text wraps to up to 2 lines, increasing height to 88dp */
  multiLineSupportingText = input<boolean>(false);

  /** Whether the list item is interactive */
  clickable = input<boolean>(false);

  /** Whether the list item is disabled */
  disabled = input<boolean>(false);

  /** Emits when an interactive item is clicked or activated via keyboard */
  itemClick = output<void>();

  protected onClick(): void {
    if (this.clickable() && !this.disabled()) {
      this.itemClick.emit();
    }
  }

  protected onKeydown(event: Event): void {
    if (this.clickable() && !this.disabled()) {
      event.preventDefault();
      this.itemClick.emit();
    }
  }
}

