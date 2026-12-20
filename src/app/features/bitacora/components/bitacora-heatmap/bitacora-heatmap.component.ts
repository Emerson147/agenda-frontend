import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { M3ButtonComponent, M3CardComponent } from '../../../../shared/ui';
import { HeatmapCell, HeatmapIntensity, HeatmapWeekColumn } from '../../models/bitacora.model';

const HEATMAP_CELL_TONE: Record<HeatmapIntensity, string> = {
  0: 'bg-surface-high/75 hover:bg-surface-highest',
  1: 'bg-primary/25 hover:bg-primary/40',
  2: 'bg-primary/55 hover:bg-primary/70',
  3: 'bg-primary hover:bg-primary/90',
  4: 'bg-tertiary hover:bg-tertiary/90',
};

@Component({
  selector: 'app-bitacora-heatmap',
  standalone: true,
  imports: [M3CardComponent, M3ButtonComponent],
  templateUrl: './bitacora-heatmap.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BitacoraHeatmapComponent {
  readonly weeks = input.required<readonly HeatmapWeekColumn[]>();
  readonly rangeLabel = input.required<string>();
  readonly rangeDays = input.required<number>();
  readonly activeDays = input.required<number>();
  readonly closedDays = input.required<number>();
  readonly selectedDateIso = input<string | null>(null);
  readonly isLoading = input<boolean>(false);

  readonly dateSelected = output<string>();
  readonly clearSelection = output<void>();
  readonly openInAgenda = output<string>();

  readonly hoveredCell = signal<HeatmapCell | null>(null);

  readonly rowLabels: ReadonlyArray<string> = ['L', '', 'X', '', 'V', '', 'D'];

  readonly selectedCell = computed<HeatmapCell | null>(() => {
    const selected = this.selectedDateIso();
    if (!selected) return null;
    for (const week of this.weeks()) {
      const match = week.days.find((d) => !d.isOutsideWindow && d.fecha === selected);
      if (match) return match;
    }
    return null;
  });

  readonly spotlightCell = computed<HeatmapCell | null>(
    () => this.hoveredCell() ?? this.selectedCell()
  );

  cellClass(cell: HeatmapCell): string {
    if (cell.isOutsideWindow) {
      return 'w-3.5 h-3.5 sm:w-[15px] sm:h-[15px] rounded-[4px] bg-transparent pointer-events-none';
    }
    const base =
      'w-3.5 h-3.5 sm:w-[15px] sm:h-[15px] rounded-[4px] transition-[transform,background-color,box-shadow] duration-m3-short3 ease-m3-spring-fast-spatial cursor-pointer focus-ring-m3 hover:scale-125 ';
    const tone = HEATMAP_CELL_TONE[cell.intensity];
    const selectedRing = cell.isSelected
      ? ' ring-2 ring-primary ring-offset-2 ring-offset-surface-box scale-110'
      : cell.isToday
        ? ' ring-1 ring-main/65 ring-offset-1 ring-offset-surface-box'
        : '';
    return base + tone + selectedRing;
  }

  cellAriaLabel(cell: HeatmapCell): string {
    const status = cell.diaCerrado
      ? 'Día cerrado con ritual'
      : cell.itemsTotales > 0
        ? `${cell.itemsCompletados} de ${cell.itemsTotales} bloques`
        : 'Sin actividad';
    const refPart =
      cell.reflexionesCount > 0
        ? ` · ${cell.reflexionesCount} ${cell.reflexionesCount === 1 ? 'reflexión' : 'reflexiones'}`
        : '';
    return `${cell.formattedDate}: ${status}${refPart}`;
  }

  spotlightStatusLabel(cell: HeatmapCell): string {
    if (cell.diaCerrado) {
      return cell.itemsTotales > 0
        ? `Jornada sellada · ${cell.itemsCompletados}/${cell.itemsTotales} bloques`
        : 'Jornada sellada con cierre';
    }
    if (cell.itemsTotales > 0) {
      return `${cell.itemsCompletados}/${cell.itemsTotales} bloques (${cell.completionPercent}%)`;
    }
    return 'Sin bloques registrados';
  }

  spotlightDotClass(cell: HeatmapCell): string {
    if (cell.intensity === 4) return 'w-2.5 h-2.5 rounded-full shrink-0 bg-tertiary';
    if (cell.intensity === 2 || cell.intensity === 3) {
      return 'w-2.5 h-2.5 rounded-full shrink-0 bg-primary';
    }
    if (cell.intensity === 1) return 'w-2.5 h-2.5 rounded-full shrink-0 bg-primary/40';
    return 'w-2.5 h-2.5 rounded-full shrink-0 bg-outline-sub';
  }

  onCellClick(cell: HeatmapCell): void {
    if (cell.isOutsideWindow) return;
    this.dateSelected.emit(cell.fecha);
  }
}
