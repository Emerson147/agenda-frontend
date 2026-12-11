import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { TareaEnfoqueService } from '../../core/services/tarea-enfoque.service';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3TextFieldComponent,
  M3FabComponent,
  M3ChipComponent,
  M3SnackbarComponent
} from '../../shared/ui';

type CycleMode = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';

@Component({
  selector: 'app-focus-sanctuary',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3TextFieldComponent,
    M3FabComponent,
    M3ChipComponent,
    M3SnackbarComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-surface text-main antialiased min-h-full flex m3-anim-fade-through">
      <!-- Main Content -->
      <div class="flex-1 flex flex-col min-h-full">
        
        <header class="sticky top-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-6 lg:px-12 border-b border-outline/10">
          <div class="flex items-center gap-4 sm:gap-4">
            <span class="text-body-sm text-outline capitalize hidden sm:inline">lunes, 21 de octubre</span>
            <span class="w-1 h-1 rounded-full bg-outline-sub hidden sm:inline"></span>
            <span class="text-label-sm text-muted">otoño • silencio matutino</span>
          </div>
        </header>

        <main class="relative flex-1 bg-surface px-4 sm:px-6 lg:px-12 max-w-5xl mx-auto w-full pt-8 pb-12">
          <div class="flex flex-col w-full">
            
            <div class="relative w-full max-w-4xl mx-auto flex flex-col items-center">
              
              <!-- Mode Tabs -->
              <div class="w-full flex justify-start sm:justify-center py-2 sm:py-6 max-w-full overflow-x-auto scrollbar-none">
                <m3-button-group
                  variant="connected"
                  size="sm"
                  ariaLabel="Modo del ciclo Pomodoro"
                  [options]="cycleModeOptions"
                  [value]="[activeMode()]"
                  [disabled]="tareaService.isPomodoroActivo()"
                  (selectionChange)="onModeSelection($event)" />
              </div>

              <!-- Circle Timer -->
              <div class="relative my-10 flex flex-col items-center justify-center select-none m3-anim-spring-pop">
                <div class="absolute w-80 h-80 rounded-full bg-primary/10 blur-3xl pointer-events-none -z-10"></div>
                
                <div class="relative w-72 h-72 sm:w-88 sm:h-88 flex items-center justify-center">
                  <svg aria-hidden="true" class="w-full h-full -rotate-90 transform drop-shadow-sm" viewBox="0 0 260 260">
                    <circle class="text-surface-highest" cx="130" cy="130" fill="none" r="118" stroke="currentColor" stroke-width="2.5"></circle>
                    <circle
                      class="text-primary focus-timer-ring"
                      cx="130" cy="130" fill="none" r="118"
                      stroke="currentColor"
                      [attr.stroke-dasharray]="CIRCUMFERENCE"
                      [attr.stroke-dashoffset]="progressDashOffset()"
                      stroke-linecap="round"
                      stroke-width="4"></circle>
                  </svg>
                  
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="text-label-sm uppercase tracking-widest text-outline mb-2">respiración constante</span>
                    <div class="text-[64px] sm:text-[84px] leading-none text-main font-light tracking-tighter tabular-nums">
                      {{ formatTime(timeLeft()) }}
                    </div>
                    <div class="flex items-center gap-2 mt-4 text-muted">
                      <span class="material-symbols-rounded text-sm text-primary" aria-hidden="true">spa</span>
                      <span class="text-label-sm tracking-wider uppercase text-outline">fase 03 de 04</span>
                    </div>
                  </div>
                </div>

                <!-- Controls -->
                <div class="flex items-center gap-6 mt-10">
                  <m3-button
                    [iconOnly]="true"
                    variant="text"
                    icon="restart_alt"
                    ariaLabel="Reiniciar sesión"
                    (action)="resetTimer()" />

                  <m3-fab
                    size="lg"
                    [variant]="tareaService.isPomodoroActivo() ? 'secondary' : 'primary'"
                    [icon]="tareaService.isPomodoroActivo() ? 'pause' : 'play_arrow'"
                    [ariaLabel]="tareaService.isPomodoroActivo() ? 'Pausar sesión' : 'Iniciar sesión'"
                    (action)="handleStartStop()" />

                  <m3-button
                    variant="tonal"
                    ariaLabel="Ampliar 5 minutos"
                    (action)="addFiveMinutes()">
                    +5m
                  </m3-button>
                </div>
              </div>

              <!-- Zen Composition Columns -->
              <div class="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
                
                <!-- Focus Task Column -->
                <section class="lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 rounded-m3-xl bg-surface-low border border-outline/10 shadow-2xs">
                  <div>
                    <div class="flex items-center justify-between pb-4 mb-2">
                      <div class="flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full bg-primary"></span>
                        <span class="text-label-sm uppercase tracking-widest text-outline">foco único activo</span>
                      </div>
                      <div class="flex items-center gap-1.5 text-muted">
                        <span class="text-label-sm me-1 text-outline">ritmo</span>
                        <span class="w-2 h-2 rounded-full bg-primary"></span>
                        <span class="w-2 h-2 rounded-full bg-primary"></span>
                        <span class="w-2 h-2 rounded-full bg-primary"></span>
                        <span class="w-2 h-2 rounded-full bg-surface-highest"></span>
                      </div>
                    </div>
                    
                    <div class="mt-2 w-full">
                      <m3-text-field
                        [ngModel]="tituloTarea()"
                        (ngModelChange)="onFocusTitleChange($event)"
                        (keyup.enter)="handleStartStop()"
                        label="What is your single focus?"
                        variant="filled"
                        [disabled]="tareaService.isPomodoroActivo()"
                        [errorText]="focusValidationError() || tareaService.error() || null"
                        class="w-full block"
                      />
                    </div>
                  </div>
                  
                  <div class="mt-8 pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-outline/10">
                    <div class="flex items-center gap-2">
                      <m3-chip type="assist">Arquitectura</m3-chip>
                      <m3-chip type="assist">Caligrafía digital</m3-chip>
                    </div>
                    
                    <div class="flex items-center gap-3 bg-surface-highest/50 px-4 py-2 rounded-full shadow-sm border border-outline/10">
                      <span class="material-symbols-rounded text-[16px] text-primary" aria-hidden="true">eco</span>
                      <span class="text-label-sm text-main">Viento en bambú</span>
                      <div class="w-12 h-1 bg-surface-highest rounded-full overflow-hidden flex items-center">
                        <div class="h-full w-2/5 bg-primary rounded-full"></div>
                      </div>
                    </div>
                  </div>
                </section>

                <!-- Ephemeral Thoughts -->
                <section class="lg:col-span-5 flex flex-col p-6 sm:p-8 rounded-m3-xl bg-surface-low border border-outline/10 shadow-2xs justify-between">
                  <div>
                    <div class="flex items-center justify-between pb-3 mb-2">
                      <div class="flex items-center gap-2">
                        <span class="material-symbols-rounded text-[16px] text-outline" aria-hidden="true">history_edu</span>
                        <h3 class="text-label-sm uppercase tracking-widest text-outline">pensamientos fugaces</h3>
                      </div>
                      <span class="text-label-sm text-outline">depósito efímero</span>
                    </div>
                    <p class="text-body-sm text-muted mb-5 font-light">
                      Descargue distracciones sin romper la inmersión. Desaparecen al cerrar el ciclo.
                    </p>
                    
                    <div class="space-y-2 max-h-40 overflow-y-auto pe-2 m3-scrollbar">
                      @for (note of ephemeralNotes(); track note; let i = $index) {
                        <div class="flex items-start gap-3 p-3 rounded-m3-sm bg-surface-lowest text-main text-body-sm transition-colors m3-transition-standard border border-outline/10 hover:border-outline/20">
                          <span class="material-symbols-rounded text-[16px] text-outline mt-0.5" aria-hidden="true">remove</span>
                          <span class="flex-1 font-light leading-relaxed">{{ note }}</span>
                          <m3-button
                            [iconOnly]="true"
                            variant="text"
                            size="xs"
                            icon="done"
                            ariaLabel="Descartar pensamiento"
                            customClass="-mt-1 -me-1 opacity-60 hover:opacity-100"
                            (action)="removeEphemeralNote(i)" />
                        </div>
                      }
                      @if (ephemeralNotes().length === 0) {
                        <div class="text-center py-6 text-muted text-body-sm font-light italic opacity-70">
                          Mente despejada...
                        </div>
                      }
                    </div>
                  </div>
                  
                  <div class="mt-6 pt-4 flex items-center gap-3 border-t border-outline/10 w-full">
                    <div class="flex-1 min-w-0">
                      <m3-text-field
                        [ngModel]="newNote()"
                        (ngModelChange)="newNote.set($event)"
                        (keyup.enter)="addEphemeralNote()"
                        label="Pensamiento fugaz"
                        placeholder="Anotar idea y soltar..."
                        variant="filled"
                        class="w-full block"
                      />
                    </div>
                    <m3-fab
                      size="sm"
                      variant="secondary"
                      icon="arrow_upward"
                      ariaLabel="Agregar pensamiento"
                      (action)="addEphemeralNote()"
                      [disabled]="!newNote().trim()" />
                  </div>
                </section>
              </div>

              <!-- Footer -->
              <footer class="w-full mt-16 pt-8 flex flex-col sm:flex-row items-center justify-between text-outline text-body-sm gap-4 border-t border-outline/10">
                <div class="flex items-center gap-3">
                  <span class="w-1.5 h-1.5 rounded-full bg-primary/50"></span>
                  <span class="font-light italic">“La calma exterior cultiva la profundidad del pensamiento.”</span>
                </div>
                <div class="flex items-center gap-6 text-label-sm uppercase tracking-widest">
                  <span>total hoy • 1h 45m</span>
                  <span>té • sencha</span>
                </div>
              </footer>

            </div>
          </div>
        </main>
      </div>

      <div role="region" aria-label="Notificaciones del santuario">
        <m3-snackbar
          [(open)]="snackbarOpen"
          [message]="snackbarMessage()"
          [actionLabel]="snackbarActionLabel()"
          (action)="onSnackbarAction()" />
      </div>
    </div>
  `,
  styles: [`
    @media (prefers-reduced-motion: no-preference) {
      .focus-timer-ring {
        transition: stroke-dashoffset var(--md-sys-motion-duration-long4, 600ms) var(--md-sys-motion-easing-standard-decelerate);
      }
    }
  `]
})
export class FocusSanctuaryPage implements OnDestroy {
  public readonly tareaService = inject(TareaEnfoqueService);

  activeMode = signal<CycleMode>('FOCUS');

  readonly cycleModeOptions: M3ButtonGroupOption[] = [
    { id: 'FOCUS', label: 'Enfoque • 25m', icon: 'psychology' },
    { id: 'SHORT_BREAK', label: 'Pausa Corta • 5m', icon: 'coffee' },
    { id: 'LONG_BREAK', label: 'Pausa Larga • 15m', icon: 'bed' }
  ];

  onModeSelection(ids: string[]): void {
    const mode = ids[0] as CycleMode | undefined;
    if (mode) {
      this.setMode(mode);
    }
  }
  timeLeft = signal<number>(25 * 60);
  maxTime = signal<number>(25 * 60);
  tituloTarea = signal<string>('');
  
  ephemeralNotes = signal<string[]>([
    'Comprobar muestra de tipografía en monitor mate',
    'Escribir agradecimiento a Kengo por el prólogo'
  ]);
  newNote = signal<string>('');
  focusValidationError = signal<string | null>(null);

  snackbarOpen = signal<boolean>(false);
  snackbarMessage = signal<string>('');
  snackbarActionLabel = signal<string | null>(null);
  private deletedNotesSnapshot: string[] | null = null;

  private timerInterval: any;
  readonly CIRCUMFERENCE = 741.42;
  readonly progressDashOffset = computed(() => {
    const max = this.maxTime();
    if (max <= 0) return this.CIRCUMFERENCE;
    const remaining = Math.max(0, Math.min(max, this.timeLeft()));
    const percentage = remaining / max;
    return +(this.CIRCUMFERENCE - percentage * this.CIRCUMFERENCE).toFixed(2);
  });
  private readonly MOCK_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

  constructor() {
    // Cargar título guardado si existe tarea activa previa
    effect(() => {
      const activa = this.tareaService.tareaActiva();
      if (activa && !this.tituloTarea()) {
        this.tituloTarea.set(activa.titulo);
      }
    });
  }

  ngOnDestroy() {
    this.stopLocalTimer();
  }

  setMode(mode: CycleMode) {
    if (this.tareaService.isPomodoroActivo()) return;

    this.activeMode.set(mode);
    let duration = 25 * 60; // Default FOCUS time 25m as per HTML
    if (mode === 'SHORT_BREAK') duration = 5 * 60;
    if (mode === 'LONG_BREAK') duration = 15 * 60;

    this.maxTime.set(duration);
    this.timeLeft.set(duration);
  }

  onFocusTitleChange(value: string): void {
    this.tituloTarea.set(value);
    if (value.trim()) {
      this.focusValidationError.set(null);
    }
    this.tareaService.clearError();
  }

  handleStartStop() {
    if (this.tareaService.isPomodoroActivo()) {
      this.stopLocalTimer();
      this.tareaService.pausarCicloLocal();
      return;
    }

    const titulo = this.tituloTarea().trim();
    if (!titulo) {
      const msg = 'Definí tu único foco de atención antes de iniciar.';
      this.focusValidationError.set(msg);
      this.showNotice(msg);
      return;
    }

    this.focusValidationError.set(null);
    const tareaActual = this.tareaService.tareaActiva();
    if (!tareaActual || tareaActual.titulo !== titulo) {
      this.tareaService.crearTarea(this.MOCK_USER_ID, titulo, 1).subscribe({
        next: (nuevaTarea) => {
          this.dispararCiclo(nuevaTarea.id);
        },
        error: () => {
          this.showNotice('No pudimos guardar el foco en este momento.');
        }
      });
    } else {
      this.dispararCiclo(tareaActual.id);
    }
  }

  private dispararCiclo(tareaId: string) {
    const tipo = this.activeMode() === 'FOCUS' ? 'ENFOQUE' : 'RECESO';
    const duracionMinutos = Math.round(this.maxTime() / 60);

    this.tareaService.iniciarCiclo(tareaId, duracionMinutos, tipo).subscribe({
      next: () => {
        this.startLocalTimer();
      },
      error: () => {
        this.showNotice('Error al iniciar el ciclo. Reintentá.');
      }
    });
  }

  private startLocalTimer() {
    if (this.timeLeft() <= 0) return;
    this.stopLocalTimer();

    this.timerInterval = setInterval(() => {
      const current = this.timeLeft();
      if (current > 0) {
        this.timeLeft.set(current - 1);
      } else {
        this.stopLocalTimer();
        const tarea = this.tareaService.tareaActiva();
        if (tarea) {
          this.tareaService.completarCiclo(tarea.id).subscribe({
            next: () => {
              this.showNotice('Ciclo completado con serenidad.');
            },
            error: () => {
              this.showNotice('El ciclo terminó localmente, pero falló la sincronización.');
            }
          });
        }
      }
    }, 1000);
  }

  private stopLocalTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  resetTimer() {
    this.stopLocalTimer();
    this.tareaService.pausarCicloLocal();
    this.timeLeft.set(this.maxTime());
  }
  
  addFiveMinutes() {
    this.timeLeft.update(t => t + 5 * 60);
    this.maxTime.update(t => t + 5 * 60);
  }
  
  addEphemeralNote() {
    const note = this.newNote().trim();
    if (note) {
      this.ephemeralNotes.update(notes => [note, ...notes]);
      this.newNote.set('');
    }
  }

  removeEphemeralNote(index: number) {
    this.deletedNotesSnapshot = [...this.ephemeralNotes()];
    this.ephemeralNotes.update(notes => notes.filter((_, i) => i !== index));
    this.showNotice('Pensamiento descartado.', 'Deshacer');
  }

  onSnackbarAction(): void {
    if (this.deletedNotesSnapshot) {
      this.ephemeralNotes.set(this.deletedNotesSnapshot);
      this.deletedNotesSnapshot = null;
    }
  }

  private showNotice(message: string, actionLabel: string | null = null): void {
    if (!actionLabel) {
      this.deletedNotesSnapshot = null;
    }
    this.snackbarMessage.set(message);
    this.snackbarActionLabel.set(actionLabel);
    this.snackbarOpen.set(true);
  }

  formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
}