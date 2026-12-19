import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { AgendaItem, FaseDia } from '../../../../core/models/agenda.model';
import { TimeFormat, formatTimeDisplay } from '../../../../core/utils/time-format.util';
import { M3ButtonComponent, M3CardComponent } from '../../../../shared/ui';
import {
  CALENDAR_PHASES,
  CalendarWeekDay,
  formatFocusMinutes,
} from '../../services/calendar-week-state.service';

export interface CalendarAddBlockEvent {
  readonly fecha: string;
  readonly faseDia?: FaseDia;
}

export interface CalendarEditBlockEvent {
  readonly fecha: string;
  readonly item: AgendaItem;
}

export interface CalendarMoveBlockEvent {
  readonly sourceFecha: string;
  readonly targetFecha: string;
  readonly targetFase: FaseDia;
  readonly item: AgendaItem;
  readonly mode: 'move' | 'duplicate';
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
    '(document:keydown.escape)': 'onEscapeKey()',
    '(document:keydown)': 'onModifierKeyChange($event)',
    '(document:keyup)': 'onModifierKeyChange($event)',
  },
})
export class CalendarWeekGridComponent {
  private readonly document = inject(DOCUMENT);
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly mobileDayStage = viewChild<ElementRef<HTMLElement>>('mobileDayStage');
  readonly phases = CALENDAR_PHASES;

  readonly days = input.required<readonly CalendarWeekDay[]>();
  readonly selectedDay = input.required<CalendarWeekDay>();
  readonly isLoading = input<boolean>(false);
  readonly isMutating = input<boolean>(false);
  readonly timeFormat = input<TimeFormat>('12h');
  readonly activeAddCellVtKey = input<string | null>(null);
  readonly isPlanDialogOpen = input<boolean>(false);

  readonly daySelected = output<string>();
  readonly addForDay = output<CalendarAddBlockEvent>();
  readonly editBlock = output<CalendarEditBlockEvent>();
  readonly openInAgenda = output<string>();
  readonly focusBlock = output<AgendaItem>();
  readonly moveBlock = output<CalendarMoveBlockEvent>();
  readonly unscheduleBlock = output<{ fecha: string; item: AgendaItem }>();

  readonly draggedItem = signal<ActiveDragPayload | null>(null);
  readonly dropTargetKey = signal<string | null>(null);
  readonly isCopyDrag = signal<boolean>(false);
  private readonly modifierCopyHeld = signal<boolean>(false);

  getAddCellVtName(fecha: string, fase: FaseDia): string | null {
    const key = `${fecha}:${fase}`;
    return this.activeAddCellVtKey() === key && !this.isPlanDialogOpen()
      ? 'dialog-transform'
      : null;
  }

  isAddCellInvisible(fecha: string, fase: FaseDia): boolean {
    return this.activeAddCellVtKey() === `${fecha}:${fase}` && this.isPlanDialogOpen();
  }

  getAddCellButtonClass(fecha: string, fase: FaseDia): string {
    const key = `${fecha}:${fase}`;
    const isVtTarget = this.activeAddCellVtKey() === key;
    const visibility = isVtTarget
      ? 'opacity-100'
      : 'opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100';
    return [
      'state-layer focus-ring-m3 mt-auto py-1.5 rounded-m3-md border border-dashed border-outline-sub/55',
      'text-muted hover:text-main hover:border-tertiary/55 hover:bg-surface-box/80',
      'flex items-center justify-center gap-1 text-[11px] font-medium transition-opacity m3-transition-fast cursor-pointer',
      visibility,
    ].join(' ');
  }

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

  isCellDropTarget(day: CalendarWeekDay, fase: FaseDia): boolean {
    return !day.diaCerrado && this.dropTargetKey() === `${day.iso}:${fase}`;
  }

  getLaneCellClass(day: CalendarWeekDay, fase: FaseDia): string {
    const isDropOver = this.isCellDropTarget(day, fase);
    const base =
      'group/cell p-1.5 flex flex-col gap-1.5 min-w-0 min-h-[120px] transition-colors m3-transition-fast';

    if (isDropOver) {
      return `${base} bg-tertiary-box/45 ring-2 ring-inset ring-tertiary/60 rounded-m3-md`;
    }
    if (day.diaCerrado) {
      return `${base} bg-surface-box/35 opacity-80`;
    }
    if (day.isSelected) {
      return `${base} bg-surface-box/55`;
    }
    return base;
  }

  isItemDragged(fecha: string, item: AgendaItem): boolean {
    const active = this.draggedItem();
    return (
      active !== null &&
      active.sourceFecha === fecha &&
      active.item.tipo === item.tipo &&
      active.item.itemId === item.itemId
    );
  }

  getBlockCardClass(item: AgendaItem, fecha: string, diaCerrado = false): string {
    const classes = [
      'group relative w-full rounded-m3-md p-2.5 flex flex-col gap-1',
      'transition-[background-color,box-shadow,transform,opacity] duration-m3-short4 ease-m3-spring-fast-spatial',
    ];

    if (item.tipo === 'ENFOQUE') {
      classes.push('bg-tertiary-box/85 text-on-tertiary-box');
      if (!diaCerrado) classes.push('hover:bg-tertiary-box');
    } else if (item.tipo === 'RUTINA') {
      classes.push('bg-sec-box/80 text-on-sec-box');
      if (!diaCerrado) classes.push('hover:bg-sec-box');
    } else {
      classes.push('bg-surface-high/90 text-main');
      if (!diaCerrado) classes.push('hover:bg-surface-highest');
    }

    if (!diaCerrado) {
      classes.push(
        'cursor-grab active:cursor-grabbing hover:-translate-y-0.5 hover:shadow-m3-level2 motion-reduce:hover:translate-y-0'
      );
    }

    if (this.isItemDragged(fecha, item)) {
      classes.push('opacity-40 scale-[0.98]');
    } else if (item.completado) {
      classes.push('opacity-60');
    }

    return classes.join(' ');
  }

  formatFocusLoad(minutes: number): string {
    return formatFocusMinutes(minutes);
  }

  formatTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.timeFormat());
  }

  formatPhaseHint(fase: FaseDia): string {
    if (this.timeFormat() === '24h') {
      if (fase === 'MANANA') return '06 – 12h';
      if (fase === 'TARDE') return '12 – 19h';
      return '19 – 24h';
    }
    if (fase === 'MANANA') return '6am – 12pm';
    if (fase === 'TARDE') return '12 – 7pm';
    return '7pm – 12am';
  }

  selectMobileDay(iso: string): void {
    const list = this.days();
    const currentIdx = list.findIndex((d) => d.isSelected);
    const nextIdx = list.findIndex((d) => d.iso === iso);
    if (nextIdx < 0 || nextIdx === currentIdx) return;

    const direction = nextIdx < currentIdx ? 'backward' : 'forward';
    this.stageOverlay.runPeerSlide(
      direction,
      () => {
        this.daySelected.emit(iso);
      },
      this.mobileDayStage()?.nativeElement
    );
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

  moveBlockInDirection(
    sourceIso: string,
    item: AgendaItem,
    direction: -1 | 1,
    mode: 'move' | 'duplicate' = 'move'
  ): void {
    const target = this.getAdjacentOpenDay(sourceIso, direction);
    if (!target) return;

    this.moveBlock.emit({
      sourceFecha: sourceIso,
      targetFecha: target.iso,
      targetFase: item.faseDia,
      item,
      mode,
    });
  }

  duplicateBlockToNextOpenDay(sourceIso: string, item: AgendaItem): void {
    const target =
      this.getAdjacentOpenDay(sourceIso, 1) ?? this.getAdjacentOpenDay(sourceIso, -1);
    if (!target) return;

    this.moveBlock.emit({
      sourceFecha: sourceIso,
      targetFecha: target.iso,
      targetFase: item.faseDia,
      item,
      mode: 'duplicate',
    });
  }

  onModifierKeyChange(event: KeyboardEvent): void {
    const held = Boolean(event.shiftKey || event.ctrlKey || event.altKey);
    this.modifierCopyHeld.set(held);
    if (this.draggedItem()) {
      this.isCopyDrag.set(held);
    }
  }

  onMobileTabKeydown(event: KeyboardEvent, index: number): void {
    const list = this.days();
    if (list.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % list.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + list.length) % list.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = list.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      this.selectMobileDay(list[nextIndex].iso);
    }
  }

  onEscapeKey(): void {
    if (this.draggedItem() || this.dropTargetKey()) {
      this.draggedItem.set(null);
      this.dropTargetKey.set(null);
      this.isCopyDrag.set(false);
    }
  }

  onDragStart(event: DragEvent, sourceFecha: string, item: AgendaItem): void {
    this.draggedItem.set({ sourceFecha, item });
    const copy = Boolean(
      this.modifierCopyHeld() || event.shiftKey || event.ctrlKey || event.altKey
    );
    this.isCopyDrag.set(copy);

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copyMove';
      event.dataTransfer.setData('text/plain', `${sourceFecha}|${item.tipo}|${item.itemId}`);
      this.attachCleanDragGhost(event, item);
    }
  }

  onDragEnd(): void {
    this.draggedItem.set(null);
    this.dropTargetKey.set(null);
    this.isCopyDrag.set(false);
  }

  onCellDragOver(event: DragEvent, day: CalendarWeekDay, fase: FaseDia): void {
    if (day.diaCerrado || !this.draggedItem()) return;
    event.preventDefault();
    const copy = Boolean(
      this.modifierCopyHeld() || event.shiftKey || event.ctrlKey || event.altKey
    );
    if (this.isCopyDrag() !== copy) {
      this.isCopyDrag.set(copy);
    }
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = copy ? 'copy' : 'move';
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
    const isDuplicate = Boolean(
      this.modifierCopyHeld() || event.shiftKey || event.ctrlKey || event.altKey || this.isCopyDrag()
    );
    this.draggedItem.set(null);
    this.dropTargetKey.set(null);
    this.isCopyDrag.set(false);

    if (!payload || day.diaCerrado) return;
    if (!isDuplicate && payload.sourceFecha === day.iso && payload.item.faseDia === fase) return;
    if (isDuplicate && payload.sourceFecha === day.iso) return;

    this.moveBlock.emit({
      sourceFecha: payload.sourceFecha,
      targetFecha: day.iso,
      targetFase: fase,
      item: payload.item,
      mode: isDuplicate ? 'duplicate' : 'move',
    });
  }

  private attachCleanDragGhost(event: DragEvent, item: AgendaItem): void {
    const dt = event.dataTransfer;
    const sourceEl = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    if (!dt || !sourceEl || typeof dt.setDragImage !== 'function' || !this.document.body) {
      return;
    }

    const win = this.document.defaultView;
    const computedStyle = win?.getComputedStyle(sourceEl);
    const rect = sourceEl.getBoundingClientRect();

    const ghost = this.document.createElement('div');
    ghost.style.position = 'fixed';
    ghost.style.top = '-9999px';
    ghost.style.left = '-9999px';
    ghost.style.width = `${Math.max(120, Math.round(rect.width))}px`;
    ghost.style.padding = '10px 12px';
    ghost.style.borderRadius = '12px';
    ghost.style.backgroundColor = computedStyle?.backgroundColor || 'var(--md-sys-color-surface-container-high)';
    ghost.style.color = computedStyle?.color || 'var(--md-sys-color-on-surface)';
    ghost.style.fontFamily = computedStyle?.fontFamily || 'inherit';
    ghost.style.fontSize = '13px';
    ghost.style.fontWeight = '500';
    ghost.style.lineHeight = '1.3';
    ghost.style.pointerEvents = 'none';
    ghost.style.boxSizing = 'border-box';

    const timeLine = this.document.createElement('div');
    timeLine.textContent = this.formatTime(item.horaProgramada);
    timeLine.style.fontSize = '11px';
    timeLine.style.fontWeight = '600';
    timeLine.style.opacity = '0.8';
    timeLine.style.marginBottom = '2px';

    const titleLine = this.document.createElement('div');
    titleLine.textContent = item.titulo;
    titleLine.style.whiteSpace = 'nowrap';
    titleLine.style.overflow = 'hidden';
    titleLine.style.textOverflow = 'ellipsis';

    ghost.appendChild(timeLine);
    ghost.appendChild(titleLine);
    this.document.body.appendChild(ghost);

    dt.setDragImage(ghost, Math.round(rect.width / 2), 20);

    const cleanup = () => ghost.remove();
    if (win && typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(cleanup);
    } else {
      setTimeout(cleanup, 0);
    }
  }
}
