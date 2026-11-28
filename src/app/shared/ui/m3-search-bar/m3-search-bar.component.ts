import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

/**
 * Material Design 3 (M3) Search Bar Component
 * Specs: https://m3.material.io/components/search/specs
 * 
 * Container:
 * - Color: surface-container-high
 * - Height: 56dp (h-14)
 * - Shape: corner-full
 * - Elevation: resting 0 (or 1), focus 1
 * - Buttons: 48x48dp touch target with M3StateLayerDirective
 */
@Component({
  selector: 'm3-search-bar',
  standalone: true,
  imports: [CommonModule, M3StateLayerDirective],
  template: `
    <div class="flex items-center w-full h-14 px-4 bg-md-sys-surface-container-high text-md-sys-on-surface rounded-md-sys-corner-full transition-shadow duration-200 focus-within:shadow-md-sys-elevation-1">
      
      <!-- Leading Icon Button -->
      <button 
        type="button" 
        m3StateLayer
        color="on-surface"
        aria-label="Search action"
        class="relative flex items-center justify-center w-12 h-12 -ml-2 rounded-full text-md-sys-on-surface outline-none cursor-pointer overflow-hidden shrink-0"
        (click)="leadingClick.emit()">
        <span class="material-symbols-rounded text-[24px] z-10 pointer-events-none">{{ leadingIcon() }}</span>
      </button>

      <!-- Input Field -->
      <input
        type="text"
        [placeholder]="placeholder()"
        [value]="value()"
        (input)="onInput($event)"
        class="flex-1 h-full px-2 bg-transparent outline-none m3-body-large text-md-sys-on-surface placeholder:text-md-sys-on-surface-variant" />

      <!-- Trailing Elements -->
      <div class="flex items-center shrink-0">
        <!-- Clear Button when query exists -->
        @if (value()) {
          <button 
            type="button" 
            m3StateLayer
            color="on-surface-variant"
            aria-label="Clear search"
            class="relative flex items-center justify-center w-12 h-12 rounded-full text-md-sys-on-surface-variant outline-none cursor-pointer overflow-hidden"
            (click)="onClear()">
            <span class="material-symbols-rounded text-[24px] z-10 pointer-events-none">close</span>
          </button>
        }
        
        <!-- Custom Trailing Actions (e.g. avatar, mic, filter) -->
        <ng-content select="[m3-search-trailing]"></ng-content>
      </div>

    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3SearchBarComponent {
  leadingIcon = input<string>('search');
  placeholder = input<string>('Search');
  value = input<string>('');
  
  leadingClick = output<void>();
  valueChange = output<string>();

  protected onInput(event: Event): void {
    const inputEle = event.target as HTMLInputElement;
    this.valueChange.emit(inputEle.value);
  }

  protected onClear(): void {
    this.valueChange.emit('');
  }
}

