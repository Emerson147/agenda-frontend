import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-dashboard-secondary-bento',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
      <!-- SLOT 3: CADENCIA DE HÁBITOS & MOMENTOS SOLARES (6 cols) — M3 Ceramic Island -->
      <section class="md:col-span-12 lg:col-span-6 rounded-[2.5rem] bg-surface-lowest/85 p-7 sm:p-8 border border-outline-sub m3-ceramic-surface flex flex-col justify-between gap-6 shadow-xs relative overflow-hidden">
        <div class="flex flex-col gap-5">
          <!-- Capa 1: Header con Badge de Racha Zen -->
          <div class="flex items-center justify-between">
            <div class="flex flex-col gap-0.5">
              <span class="text-label-sm uppercase tracking-widest text-muted font-bold">
                Solares &amp; Rituales
              </span>
              <h3 class="text-headline-sm text-main font-normal tracking-tight">
                Cadencia de Hábitos Diarios
              </h3>
            </div>
            <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-low text-muted text-xs font-semibold border border-outline-sub shadow-2xs">
              <span class="material-symbols-rounded text-sm text-tertiary" aria-hidden="true">local_fire_department</span>
              <span>12d racha</span>
            </div>
          </div>

          <p class="text-body-sm text-muted leading-relaxed">
            Cumplimiento armónico distribuido en los tres momentos solares del día sin exigencia punitiva.
          </p>

          <!-- Capa 2: Matriz de Momentos Solares (Alba, Meridiano, Ocaso) -->
          <div class="flex flex-col gap-3">
            <!-- Momento 1: Alba (06:00 – 09:00) -->
            <div class="m3-spring-card p-4 rounded-2xl bg-surface-low/60 border border-outline-sub/80 hover:bg-surface-low flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-rounded text-lg text-tertiary" aria-hidden="true">wb_twilight</span>
                  <span class="text-xs font-semibold text-main">Alba (06:00 – 09:00)</span>
                </div>
                <span class="text-label-sm font-semibold text-tertiary">92%</span>
              </div>
              <div class="flex items-center gap-2 text-muted text-xs">
                <span class="w-1 h-1 rounded-full bg-outline"></span>
                <span class="truncate">Despertar sosegado, cepillado consciente, infusión tibia</span>
              </div>
              <div class="flex items-center gap-1.5 mt-1" aria-label="Registro semanal Alba: 6 de 7 días">
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Lunes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Martes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Miércoles: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Jueves: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Viernes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Sábado: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-surface-highest" title="Domingo: Reposo"></span>
              </div>
            </div>

            <!-- Momento 2: Meridiano (12:00 – 15:00) -->
            <div class="m3-spring-card p-4 rounded-2xl bg-surface-low/60 border border-outline-sub/80 hover:bg-surface-low flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-rounded text-lg text-secondary" aria-hidden="true">wb_sunny</span>
                  <span class="text-xs font-semibold text-main">Meridiano (12:00 – 15:00)</span>
                </div>
                <span class="text-label-sm font-semibold text-secondary">78%</span>
              </div>
              <div class="flex items-center gap-2 text-muted text-xs">
                <span class="w-1 h-1 rounded-full bg-outline"></span>
                <span class="truncate">Pausa de té Matcha, mesa despejada, estiramiento de columna</span>
              </div>
              <div class="flex items-center gap-1.5 mt-1" aria-label="Registro semanal Meridiano: 5 de 7 días">
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Lunes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Martes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-surface-highest" title="Miércoles: Reposo"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Jueves: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Viernes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-surface-highest" title="Sábado: Reposo"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Domingo: Cumplido"></span>
              </div>
            </div>

            <!-- Momento 3: Ocaso (19:30 – 21:30) -->
            <div class="m3-spring-card p-4 rounded-2xl bg-surface-low/60 border border-outline-sub/80 hover:bg-surface-low flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-rounded text-lg text-tertiary" aria-hidden="true">nights_stay</span>
                  <span class="text-xs font-semibold text-main">Ocaso (19:30 – 21:30)</span>
                </div>
                <span class="text-label-sm font-semibold text-tertiary">85%</span>
              </div>
              <div class="flex items-center gap-2 text-muted text-xs">
                <span class="w-1 h-1 rounded-full bg-outline"></span>
                <span class="truncate">Lectura en papel, reposo óptico, santuario apagado</span>
              </div>
              <div class="flex items-center gap-1.5 mt-1" aria-label="Registro semanal Ocaso: 6 de 7 días">
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Lunes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Martes: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Miércoles: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Jueves: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-surface-highest" title="Viernes: Reposo"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Sábado: Cumplido"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-tertiary" title="Domingo: Cumplido"></span>
              </div>
            </div>
          </div>
        </div>

        <!-- Capa 3: Footer Zen de Consistencia -->
        <div class="pt-3 border-t border-outline-sub flex items-center justify-between">
          <span class="text-label-sm text-muted font-medium">12 días continuos de presencia matutina impecable</span>
          <span class="material-symbols-rounded text-tertiary text-lg" aria-hidden="true">verified</span>
        </div>
      </section>

      <!-- SLOT 4: ESTUDIO POMODORO (6 cols) -->
      <section class="md:col-span-12 lg:col-span-6 rounded-m3-xl bg-surface-lowest p-7 border border-outline-sub shadow-2xs flex flex-col justify-between min-h-64">
        <span class="text-label-sm font-bold uppercase tracking-wider text-muted">Slot 4 · Estudio Pomodoro (6 cols)</span>
        <p class="text-sm text-muted py-4 text-center italic">Gráfico de Barras Semanal + Proyectos</p>
      </section>

      <!-- SLOT 5: SANTUARIO DE TÉ & ESPACIO MA (6 cols) -->
      <section class="md:col-span-12 lg:col-span-6 rounded-m3-xl bg-surface-lowest p-7 border border-outline-sub shadow-2xs flex flex-col justify-between min-h-64">
        <span class="text-label-sm font-bold uppercase tracking-wider text-muted">Slot 5 · Santuario de Té (6 cols)</span>
        <p class="text-sm text-muted py-4 text-center italic">Minutos de Silencio + Acústica de Kioto</p>
      </section>

      <!-- SLOT 6: SEMILLERO DE IDEAS (6 cols) -->
      <section class="md:col-span-12 lg:col-span-6 rounded-m3-xl bg-surface-lowest p-7 border border-outline-sub shadow-2xs flex flex-col justify-between min-h-64">
        <span class="text-label-sm font-bold uppercase tracking-wider text-muted">Slot 6 · Semillero de Ideas (6 cols)</span>
        <p class="text-sm text-muted py-4 text-center italic">Capturadas, Germinadas, En Reposo</p>
      </section>

      <!-- SLOT 7: SÍNTESIS DEL GUARDIÁN (12 cols) -->
      <section class="md:col-span-12 rounded-m3-xl bg-surface-low p-7 border border-outline-sub shadow-2xs flex flex-col justify-between min-h-48">
        <span class="text-label-sm font-bold uppercase tracking-wider text-muted">Slot 7 · Síntesis Estacional (12 cols Full-Width)</span>
        <p class="text-sm text-muted py-4 text-center italic">Banner de Cierre y Reflexión Semanal</p>
      </section>
    </div>
  `
})
export class DashboardSecondaryBentoComponent {}
