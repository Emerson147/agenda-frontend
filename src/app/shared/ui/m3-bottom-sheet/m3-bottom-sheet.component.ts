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
 * Material Design 3 (M3) Bottom Sheet Component
 * Specs: https://m3.material.io/components/bottom-sheets/specs
 * 
 * Physical Model & Tokens:
 * - Container: surface-container-low
 * - Elevation: Level 1 (shadow-md-sys-elevation-1)
 * - Shape: corner-extra-large (28dp) on top corners only
 * - Scrim (backdrop): black 32% (or scrim/32)
 * - Drag Handle: 32x4dp, on-surface-variant/40, rounded-full
 * - Accessibility:
 *   - role="dialog" & aria-modal="true"
 *   - Escape key dismiss
 *   - Document body scroll lock while mounted/active
 */
@Component({
  selector: 'm3-bottom-sheet',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open()) {
      <!-- Scrim (Backdrop) -->
      <div
        class="fixed inset-0 z-40 bg-black/32 transition-opacity duration-200 animate-in fade-in"
        aria-hidden="true"
        (click)="onBackdropClick()">
      </div>

      <!-- Bottom Sheet Container -->
      <div
        role="dialog"
        aria-modal="true"
        class="fixed bottom-0 left-0 right-0 z-50 flex flex-col w-full max-w-[640px] mx-auto bg-md-sys-surface-container-low text-md-sys-on-surface rounded-t-md-sys-corner-extra-large shadow-md-sys-elevation-1 animate-in slide-in-from-bottom duration-300 ease-md-sys-emphasized-decelerate">
        
        <!-- Drag Handle Indicator -->
        <div class="flex justify-center pt-4 pb-2">
          <div class="w-8 h-1 bg-md-sys-on-surface-variant/40 rounded-full" aria-hidden="true"></div>
        </div>

        <!-- Content Area -->
        <div class="px-6 pb-6 overflow-y-auto max-h-[calc(100vh-72px)]">
          <ng-content />
        </div>

      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3BottomSheetComponent {
  private document = inject(DOCUMENT);
  private destroyRef = inject(DestroyRef);

  /** Controls visibility */
  open = input<boolean>(false);

  /** Emits when backdrop is clicked or escape is pressed */
  closed = output<void>();

  constructor() {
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

