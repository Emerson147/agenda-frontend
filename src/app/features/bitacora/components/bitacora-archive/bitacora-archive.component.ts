import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AgendaItem, TipoItemAgenda } from '../../../../core/models/agenda.model';
import { formatTimeDisplay, TimeFormat } from '../../../../core/utils/time-format.util';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3CardComponent,
  M3ChipComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';
import {
  BitacoraDayRecord,
  BitacoraFilterCounts,
  BitacoraFilterMode,
} from '../../models/bitacora.model';

const MAX_COLLAPSED_ITEMS = 4;

@Component({
  selector: 'app-bitacora-archive',
  standalone: true,
  imports: [RouterModule, M3CardComponent, M3ButtonComponent, M3ButtonAnchorComponent, M3ChipComponent, M3TextFieldComponent],
  templateUrl: './bitacora-archive.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BitacoraArchiveComponent {
  readonly entries = input.required<readonly BitacoraDayRecord[]>();
  readonly filterMode = input.required<BitacoraFilterMode>();
  readonly filterCounts = input.required<BitacoraFilterCounts>();
  readonly searchQuery = input.required<string>();
  readonly selectedDateIso = input<string | null>(null);
  readonly selectedDayLabel = input<string | null>(null);
  readonly timeFormat = input<TimeFormat>('24h');
  readonly totalActiveInWindow = input<number>(0);

  readonly filterChange = output<BitacoraFilterMode>();
  readonly searchChange = output<string>();
  readonly clearDateSelection = output<void>();
  readonly openInAgenda = output<string>();

  readonly expandedDates = signal<ReadonlySet<string>>(new Set());

  readonly filters: ReadonlyArray<{ id: BitacoraFilterMode; label: string; icon: string }> = [
    { id: 'all', label: 'Todas', icon: 'view_agenda' },
    { id: 'reflections', label: 'Con reflexiones', icon: 'edit_note' },
    { id: 'closed', label: 'Cerradas', icon: 'nights_stay' },
    { id: 'incomplete', label: 'Con pendientes', icon: 'pending_actions' },
  ];

  countFor(mode: BitacoraFilterMode): number {
    return this.filterCounts()[mode];
  }

  isExpanded(fecha: string): boolean {
    return this.expandedDates().has(fecha);
  }

  toggleExpanded(fecha: string): void {
    this.expandedDates.update((prev) => {
      const next = new Set(prev);
      if (next.has(fecha)) {
        next.delete(fecha);
      } else {
        next.add(fecha);
      }
      return next;
    });
  }

  visibleItems(day: BitacoraDayRecord): readonly AgendaItem[] {
    if (this.isExpanded(day.fecha) || day.items.length <= MAX_COLLAPSED_ITEMS) {
      return day.items;
    }
    return day.items.slice(0, MAX_COLLAPSED_ITEMS);
  }

  hiddenItemsCount(day: BitacoraDayRecord): number {
    if (this.isExpanded(day.fecha) || day.items.length <= MAX_COLLAPSED_ITEMS) {
      return 0;
    }
    return day.items.length - MAX_COLLAPSED_ITEMS;
  }

  itemTypeIcon(tipo: TipoItemAgenda): string {
    if (tipo === 'ENFOQUE') return 'psychology';
    if (tipo === 'RUTINA') return 'repeat';
    return 'task_alt';
  }

  formatItemTime(hora: string | null | undefined): string {
    if (!hora) return '';
    return formatTimeDisplay(hora, this.timeFormat());
  }

  resetAllFilters(): void {
    this.clearDateSelection.emit();
    this.filterChange.emit('all');
    this.searchChange.emit('');
  }
}
