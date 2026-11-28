import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
  HostListener,
  effect,
  inject,
  DestroyRef,
} from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';

/**
 * Material Design 3 (M3) Dialog Component
 * Specifications: https://m3.material.io/components/dialogs/specs
 *
 * Physical Model & Tokens:
 * - Container: surface-container-high
 * - Corner: corner-extra-large (28dp)
 * - Elevation: Level 3 (shadow-md-sys-elevation-3)
 * - Scrim (backdrop): black 32% (or scrim/32)
 * - Layout:
 *   - Icon: 24dp, secondary color, centered or leading
 *   - Headline: 24sp (headline-small), on-surface
 *   - Content: 14sp (body-medium), on-surface-variant, scrollable
 *   - Actions: 8dp gap, right-aligned, 24dp margins
 * - Accessibility:
 *   - role="dialog" & aria-modal="true"
 *   - Escape key dismiss
 *   - Document body scroll lock while mounted/active
 */
@Component({
  selector: 'm3-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open()) {
      <!-- Scrim (Backdrop) -->
      <div
        class="fixed inset-0 z-50 bg-black/32 transition-opacity duration-200 animate-in fade-in"
        aria-hidden="true"
        (click)="onBackdropClick()">
      </div>

      <!-- Dialog Container & Positioning -->
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="headline() ? dialogId + '-title' : null"
          class="pointer-events-auto bg-md-sys-surface-container-high text-md-sys-on-surface rounded-md-sys-corner-extra-large shadow-md-sys-elevation-3 flex flex-col overflow-hidden min-w-[280px] max-w-[560px] max-h-[calc(100vh-48px)] animate-in fade-in zoom-in-95 duration-200 ease-md-sys-emphasized-decelerate"
          [class.w-full]="fullscreen()">
          
          <!-- Optional Top Icon -->
          @if (icon()) {
            <div class="pt-6 pb-4 flex justify-center text-md-sys-secondary">
              <span class="material-symbols-rounded text-[24px]">{{ icon() }}</span>
            </div>
          }

          <!-- Headline (Title) -->
          @if (headline()) {
            <h2
              [id]="dialogId + '-title'"
              class="px-6 pb-4 m3-headline-small text-center text-md-sys-on-surface"
              [class.pt-6]="!icon()">
              {{ headline() }}
            </h2>
          }

          <!-- Content Scrollable Area -->
          <div
            class="px-6 m3-body-medium text-md-sys-on-surface-variant overflow-y-auto"
            [class.pt-6]="!headline() && !icon()"
            [class.pb-6]="!hasActions">
            <ng-content />
          </div>

          <!-- Actions Area -->
          @if (hasActions) {
            <div class="px-6 pb-6 pt-4 flex flex-wrap justify-end items-center gap-2">
              <ng-content select="[m3-dialog-actions]"></ng-content>
            </div>
          }
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3DialogComponent {
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);

  /** Whether the dialog is open */
  open = input<boolean>(false);

  /** Dialog headline (title) */
  headline = input<string>('');

  /** Optional icon at the top center */
  icon = input<string>('');

  /** If true, makes the dialog stretch to full width on mobile */
  fullscreen = input<boolean>(false);

  /** Emits when the user requests to close the dialog */
  closed = output<void>();

  /** Whether the dialog has custom actions projected */
  hasActions = true;

  protected dialogId = `m3-dialog-${Math.random().toString(36).slice(2, 7)}`;

  constructor() {
    // Body scroll lock effect
    effect(() => {
      const isOpen = this.open();
      if (isOpen) {
        this.document.body.style.overflow = 'hidden';
      } else {
        this.document.body.style.overflow = '';
      }
    });

    this.destroyRef.onDestroy(() => {
      this.document.body.style.overflow = '';
    });
  }

  @HostListener('document:keydown.escape', ['$event'])
  protected onEscape(event: KeyboardEvent): void {
    if (this.open()) {
      event.preventDefault();
      this.closed.emit();
    }
  }

  protected onBackdropClick(): void {
    this.closed.emit();
  }
}
