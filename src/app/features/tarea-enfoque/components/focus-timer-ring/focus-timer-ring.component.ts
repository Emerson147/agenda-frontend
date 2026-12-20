import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { M3ButtonComponent } from '../../../../shared/ui';

@Component({
  selector: 'app-focus-timer-ring',
  standalone: true,
  imports: [M3ButtonComponent],
  templateUrl: './focus-timer-ring.component.html',
  styleUrl: './focus-timer-ring.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusTimerRingComponent {
  readonly timeLeftSeconds = input.required<number>();
  readonly maxTimeSeconds = input.required<number>();
  readonly modeCaption = input.required<string>();
  readonly phaseLabel = input.required<string>();
  readonly estimatedEndLabel = input<string | null>(null);
  readonly focusTitle = input<string>('');
  readonly startLabel = input<string>('Iniciar enfoque');
  readonly completedCycles = input<number>(0);
  readonly estimatedCycles = input<number>(0);
  readonly isRunning = input<boolean>(false);
  readonly isLoading = input<boolean>(false);
  readonly hasCustomDuration = input<boolean>(false);

  readonly toggleStartStop = output<void>();
  readonly reset = output<void>();
  readonly addFiveMinutes = output<void>();

  readonly circumference = 741.42;

  readonly dashOffset = computed(() => {
    const max = this.maxTimeSeconds();
    if (max <= 0) return this.circumference;
    const clamped = Math.max(0, Math.min(max, this.timeLeftSeconds()));
    const progress = clamped / max;
    return +(this.circumference - progress * this.circumference).toFixed(2);
  });

  readonly canReset = computed(
    () =>
      !this.isRunning() &&
      (this.hasCustomDuration() || this.timeLeftSeconds() !== this.maxTimeSeconds())
  );

  readonly formattedTime = computed(() => {
    const total = Math.max(0, Math.floor(this.timeLeftSeconds()));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  });

  readonly rhythmDots = computed(() => {
    const total = Math.max(0, Math.min(8, this.estimatedCycles()));
    if (total === 0) return [];
    const done = Math.max(0, Math.min(total, this.completedCycles()));
    return Array.from({ length: total }, (_, idx) => idx < done);
  });
}
