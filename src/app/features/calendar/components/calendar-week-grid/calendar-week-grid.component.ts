import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { AgendaItem, FaseDia } from '../../../../core/models/agenda.model';
import {
  TimeFormat,
  formatPhaseRange,
  formatTimeDisplay,
} from '../../../../core/utils/time-format.util';
import { M3ButtonComponent, M3CardComponent } from '../../../../shared/ui';
import {
  CALENDAR_PHASES,
  CalendarWeekDay,
} from '../../services/calendar-week-state.service';

export interface CalendarAddBlockEvent {
  readonly fecha: string;
  readonly faseDia?: FaseDia;
}

export interface CalendarMoveBlockEvent {
  readonly sourceFecha: string;
  readonly targetFecha: string;
  readonly targetFase: FaseDia;
  readonly item: AgendaItem;
}

interface ActiveDragPayload {
  readonly sourceFecha: string;
  readonly item: AgendaItem;
}

@Component({
  selector: 'app-calendar-week-grid',
  standalone: true,
  imports: [M3CardComponent, M3ButtonComponent],
  templateUrl: './calendar-week-grid.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col flex-1',
  },
})
export class CalendarWeekGridComponent {
  readonly phases = CALENDAR_PHASES;

  readonly days = input.required<readonly CalendarWeekDay[]>();
  readonly selectedDay = input.required<CalendarWeekDay>();
  readonly isLoading = input<boolean>(false);
  readonly isMutating = input<boolean>(false);
  readonly timeFormat = input<TimeFormat>('12h');

  readonly daySelected = output<string>();
  readonly addForDay = output<CalendarAddBlockEvent>();
  readonly openInAgenda = output<string>();
  readonly focusBlock = output<AgendaItem>();
  readonly moveBlock = output<CalendarMoveBlockEvent>();
  readonly unscheduleBlock = output<{ fecha: string; item: AgendaItem }>();

  readonly draggedItem = signal<ActiveDragPayload | null>(null);
  readonly dropTargetKey = signal<string | null>(null);

  getMobileDayTabClass(day: CalendarWeekDay): string {
    const base =
      'state-layer focus-ring-m3 py-2 px-1 flex flex-col items-center gap-1 transition-[background-color,color,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer';
    if (day.isToday) {
      return `${base} rounded-full bg-tertiary text-on-tertiary`;
    }
    if (day.isSelected) {
      return `${base} rounded-full bg-primary-box text-on-primary-box`;
    }
    return `${base} rounded-m3-lg bg-surface-box text-main`;
  }

  getDesktopDayHeaderClass(day: CalendarWeekDay): string {
    const base =
      'state-layer focus-ring-m3 w-full max-w-20 py-2 px-2 flex flex-col items-center gap-0.5 transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer';
    if (day.isToday) {
      return `${base} rounded-full bg-tertiary text-on-tertiary shadow-m3-level1`;
    }
    if (day.isSelected) {
      return `${base} rounded-full bg-primary-box text-on-primary-box`;
    }
    return `${base} rounded-m3-lg hover:bg-surface-box`;
  }

  getLaneCellClass(day: CalendarWeekDay, fase: FaseDia): string {
    const key = `${day.iso}:${fase}`;
    const isDropOver = this.dropTargetKey() === key && !day.diaCerrado;
    const base =
      'group/cell p-2 flex flex-col gap-2 min-w-0 min-h-[124px] transition-colors m3-transition-fast';

    if (isDropOver) {
      return `${base} bg-tertiary-box/45 ring-2 ring-inset ring-tertiary/60 rounded-m3-lg`;
    }
    if (day.isSelected) {
      return `${base} bg-surface-box/45`;
    }
    return base;
  }

  getBlockPillClass(item: AgendaItem, diaCerrado = false): string {
    const base =
      'group relative w-full text-start p-2.5 rounded-m3-lg hover:rounded-m3-xl transition-[background-color,border-radius,transform,opacity] duration-m3-short4 ease-m3-spring-fast-spatial flex flex-col gap-1 border';
    const done = item.completado ? ' opacity-60' : '';
    const dragCursor = diaCerrado ? '' : ' cursor-grab active:cursor-grabbing';

    if (item.tipo === 'ENFOQUE') {
      return `${base} bg-tertiary-box text-on-tertiary-box border-tertiary/30${done}${dragCursor}`;
    }
    if (item.tipo === 'RUTINA') {
      return `${base} bg-sec-box/85 text-on-sec-box border-outline-sub/35${done}${dragCursor}`;
    }
    return `${base} bg-surface-high text-main border-outline-sub/45${done}${dragCursor}`;
  }

  formatTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.timeFormat());
  }

  formatPhaseHint(fase: FaseDia): string {
    return formatPhaseRange(fase, this.timeFormat());
  }

  getBlockMeta(item: AgendaItem): string {
    if (item.tipo === 'ENFOQUE') {
      return item.pomodorosEstimados
        ? `${item.pomodorosCompletados ?? 0}/${item.pomodorosEstimados} ciclos`
        : 'Enfoque';
    }
    if (item.tipo === 'RUTINA') {
      return item.seriesTotales && item.seriesTotales > 1
        ? `${item.seriesCompletadas ?? 0}/${item.seriesTotales} series`
        : 'Hábito';
    }
    return 'Recordatorio';
  }

  getAdjacentOpenDay(sourceIso: string, direction: -1 | 1): CalendarWeekDay | null {
    const list = this.days();
    const currentIndex = list.findIndex((d) => d.iso === sourceIso);
    if (currentIndex < 0) return null;

    for (let i = currentIndex + direction; i >= 0 && i < list.length; i += direction) {
      if (!list[i].diaCerrado) {
        return list[i];
      }
    }
    return null;
  }

  moveBlockInDirection(sourceIso: string, item: AgendaItem, direction: -1 | 1): void {
    const target = this.getAdjacentOpenDay(sourceIso, direction);
    if (!target) return;

    this.moveBlock.emit({
      sourceFecha: sourceIso,
      targetFecha: target.iso,
      targetFase: item.faseDia,
      item,
    });
  }

  onDragStart(event: DragEvent, sourceFecha: string, item: AgendaItem): void {
    this.draggedItem.set({ sourceFecha, item });
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', `${sourceFecha}|${item.tipo}|${item.itemId}`);
    }
  }

  onDragEnd(): void {
    this.draggedItem.set(null);
    this.dropTargetKey.set(null);
  }

  onCellDragOver(event: DragEvent, day: CalendarWeekDay, fase: FaseDia): void {
    if (day.diaCerrado || !this.draggedItem()) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    const key = `${day.iso}:${fase}`;
    if (this.dropTargetKey() !== key) {
      this.dropTargetKey.set(key);
    }
  }

  onCellDragLeave(day: CalendarWeekDay, fase: FaseDia): void {
    const key = `${day.iso}:${fase}`;
    if (this.dropTargetKey() === key) {
      this.dropTargetKey.set(null);
    }
  }

  onCellDrop(event: DragEvent, day: CalendarWeekDay, fase: FaseDia): void {
    event.preventDefault();
    const payload = this.draggedItem();
    this.draggedItem.set(null);
    this.dropTargetKey.set(null);

    if (!payload || day.diaCerrado) return;
    if (payload.sourceFecha === day.iso && payload.item.faseDia === fase) return;

    this.moveBlock.emit({
      sourceFecha: payload.sourceFecha,
      targetFecha: day.iso,
      targetFase: fase,
      item: payload.item,
    });
  }
}
