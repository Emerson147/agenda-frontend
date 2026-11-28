import {
  Component,
  input,
  output,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

/**
 * Material Design 3 (M3) Radio Button Component
 * Specifications: https://m3.material.io/components/radio-button/specs
 *
 * Specs:
 * - Outer ring: 20dp diameter, 2dp stroke, corner-full
 * - Inner dot (selected): 10dp diameter
 * - Touch target: 48x48dp minimum
 * - State layer: 40dp circle with M3StateLayerDirective
 *
 * Usage: wrap multiple m3-radio inside a role="radiogroup" container.
 */
@Component({
  selector: 'm3-radio',
  standalone: true,
  imports: [M3StateLayerDirective],
  template: `
    <label class="inline-flex items-center gap-2 cursor-pointer select-none group">
      <!-- Hidden native input -->
      <input
        type="radio"
        class="sr-only"
        [value]="value()"
        [name]="name()"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-label]="label() ? null : ariaLabel()"
        (change)="onSelect()"
        (blur)="onBlur()"
      />

      <!-- 48x48dp Touch Target with 40x40dp State Layer -->
      <span class="inline-flex items-center justify-center min-w-12 min-h-12 shrink-0">
        <span
          m3StateLayer
          [color]="stateLayerColor()"
          [disabled]="disabled()"
          class="relative inline-flex items-center justify-center w-10 h-10 rounded-md-sys-corner-full">

          <!-- Outer ring (20x20dp) -->
          <span [class]="ringClasses()">
            <!-- Inner dot (10x10dp, M3 Expressive morph) -->
            <span [class]="dotClasses()"></span>
          </span>
        </span>
      </span>

      @if (label()) {
        <span
          class="m3-body-large text-md-sys-on-surface"
          [class.opacity-38]="disabled()">
          {{ label() }}
        </span>
      }
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block',
  },
})
export class M3RadioComponent {
  /** The value this radio represents */
  value = input<string>('');

  /** Radio group name — same across siblings */
  name = input<string>('m3-radio-group');

  /** Whether this radio is currently selected */
  checked = input<boolean>(false);

  /** Whether this radio is disabled */
  disabled = input<boolean>(false);

  /** Optional visible label */
  label = input<string>('');

  /** Accessible label when no visible label */
  ariaLabel = input<string>('');

  /** Emits this radio's value when selected */
  selected = output<string>();

  protected stateLayerColor = computed<'primary' | 'on-surface'>(() => {
    return this.checked() ? 'primary' : 'on-surface';
  });

  protected ringClasses = computed(() => {
    const on = this.checked();
    const disabled = this.disabled();

    let style = '';
    if (disabled) {
      style = on
        ? 'border-md-sys-on-surface/38'
        : 'border-md-sys-on-surface/38';
    } else {
      style = on
        ? 'border-md-sys-primary'
        : 'border-md-sys-on-surface-variant hover:border-md-sys-on-surface';
    }

    return [
      'inline-flex items-center justify-center relative z-10',
      'w-5 h-5 rounded-md-sys-corner-full border-2',
      'transition-all duration-150 ease-md-sys-standard',
      style,
    ].join(' ');
  });

  protected dotClasses = computed(() => {
    const on = this.checked();
    const disabled = this.disabled();
    const color = disabled ? 'bg-md-sys-on-surface/38' : 'bg-md-sys-primary';

    return [
      'rounded-md-sys-corner-full',
      color,
      'transition-all duration-200 ease-md-sys-emphasized',
      on ? 'w-2.5 h-2.5 scale-100 opacity-100' : 'w-2.5 h-2.5 scale-0 opacity-0',
    ].join(' ');
  });

  protected onSelect(): void {
    if (this.disabled()) return;
    this.selected.emit(this.value());
  }

  protected onBlur(): void {}
}

