import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import {
  AgendaItem,
  HistorialDia,
  TipoItemAgenda,
} from '../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { LayoutService } from '../../../core/services/layout.service';
import { formatTimeDisplay, TimeFormat } from '../../../core/utils/time-format.util';
import {
  BitacoraDayRecord,
  BitacoraFilterCounts,
  BitacoraFilterMode,
  BitacoraMonthMetric,
  BitacoraPeriodSummary,
  BitacoraRangeDays,
  BitacoraTypeMetric,
  BitacoraWeekdayMetric,
  HeatmapCell,
  HeatmapIntensity,
  HeatmapWeekColumn,
} from '../models/bitacora.model';

const MONDAY_FIRST_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const MONDAY_FIRST_FULL = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

const TYPE_META: ReadonlyArray<{ id: TipoItemAgenda; label: string; icon: string }> = [
  { id: 'ENFOQUE', label: 'Enfoques', icon: 'psychology' },
  { id: 'RUTINA', label: 'Hábitos', icon: 'repeat' },
  { id: 'RECORDATORIO', label: 'Recordatorios', icon: 'task_alt' },
];

function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getMondayIso(iso: string): string {
  const date = parseLocalIso(iso);
  const jsDay = date.getDay();
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  return shiftIsoDate(iso, diffToMonday);
}

function getMondayBasedWeekdayIndex(iso: string): number {
  const jsDay = parseLocalIso(iso).getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

function formatEditorialDate(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatShortDate(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
  return raw.replace('.', '');
}

function formatMonthShort(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatMonthLong(iso: string, includeYear: boolean): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    month: 'long',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function computeIntensity(
  closed: boolean,
  completed: number,
  total: number,
  percent: number,
  reflectionsCount: number
): HeatmapIntensity {
  if (closed) return 4;
  if (total === 0 && completed === 0 && reflectionsCount === 0) return 0;
  if (total > 0 && completed >= total) return 3;
  if (percent >= 50) return 2;
  return 1;
}

/**
 * Generates a clean, Hobonichi-inspired Markdown review for the active period and filtered entries.
 */
export function buildBitacoraMarkdownReport(
  summary: BitacoraPeriodSummary,
  typeBreakdown: readonly BitacoraTypeMetric[],
  monthlyEvolution: readonly BitacoraMonthMetric[],
  entries: readonly BitacoraDayRecord[],
  timeFormat: TimeFormat = '24h',
  authorName?: string
): string {
  const lines: string[] = [];
  const headingSuffix = authorName?.trim() ? ` — ${authorName.trim()}` : '';
  lines.push(`# Bitácora de Enfoque${headingSuffix}`);
  lines.push(`> Periodo: **${summary.rangeLabel}** (${summary.rangeDays} días)`);
  lines.push('');
  lines.push('## Resumen del periodo');
  lines.push(`- **Días cerrados con ritual:** ${summary.closedDays} de ${summary.rangeDays}`);
  lines.push(`- **Días con actividad:** ${summary.activeDays}`);
  lines.push(`- **Racha actual:** ${summary.currentStreakDays} ${summary.currentStreakDays === 1 ? 'día' : 'días'}`);
  lines.push(`- **Mejor racha del periodo:** ${summary.bestStreakDays} ${summary.bestStreakDays === 1 ? 'día' : 'días'}`);
  lines.push(
    `- **Bloques completados:** ${summary.totalBlocksCompleted}/${summary.totalBlocksScheduled} (${summary.averageCompletionPercent}% promedio)`
  );
  lines.push(`- **Jornadas con reflexión:** ${summary.reflectionsDaysCount}`);
  if (summary.peakMonthLabel) {
    lines.push(`- **Mes más sólido:** ${summary.peakMonthLabel}`);
  }
  if (summary.peakWeekdayLabel) {
    lines.push(`- **Día más constante:** ${summary.peakWeekdayLabel}`);
  }
  lines.push('');

  const hasTypes = typeBreakdown.some((t) => t.total > 0);
  if (hasTypes) {
    lines.push('## Balance por tipo');
    for (const metric of typeBreakdown) {
      lines.push(`- **${metric.label}:** ${metric.completed}/${metric.total} (${metric.percent}%)`);
    }
    lines.push('');
  }

  const hasMonths = monthlyEvolution.some((m) => m.activeDays > 0);
  if (hasMonths) {
    lines.push('## Evolución mensual');
    for (const month of monthlyEvolution) {
      const peakTag = month.isPeak ? ' · Mejor mes' : '';
      lines.push(
        `- **${month.label}:** ${month.averagePercent}% promedio · ${month.closedDays} cerrados (${month.activeDays} activos)${peakTag}`
      );
    }
    lines.push('');
  }

  lines.push('## Archivo de jornadas y reflexiones');
  lines.push('');

  if (entries.length === 0) {
    lines.push('_Sin jornadas registradas para el filtro seleccionado._');
    return lines.join('\n');
  }

  for (const day of entries) {
    const statusLabel = day.diaCerrado ? 'Cerrado' : 'En curso';
    const progressLabel =
      day.itemsTotales > 0 ? ` · ${day.itemsCompletados}/${day.itemsTotales} bloques` : '';
    lines.push(`### ${day.formattedDate} (${statusLabel}${progressLabel})`);

    if (day.reflexiones.length > 0) {
      lines.push('');
      for (const ref of day.reflexiones) {
        lines.push(`- **${ref.pregunta}**`);
        lines.push(`  > ${ref.respuesta}`);
      }
    }

    if (day.items.length > 0) {
      lines.push('');
      for (const item of day.items) {
        const mark = item.completado ? 'x' : ' ';
        const timeText = item.horaProgramada
          ? `${formatTimeDisplay(item.horaProgramada, timeFormat)} · `
          : '';
        lines.push(`- [${mark}] ${timeText}${item.titulo}`);
      }
    }

    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

@Injectable({
  providedIn: 'root',
})
export class BitacoraStateService {
  private readonly agendaGateway = inject(AgendaGatewayPort, { optional: true });
  private readonly agendaService = inject(AgendaService);
  private readonly layoutService = inject(LayoutService);

  private loadSeq = 0;
  private readonly historialByDateSignal = signal<Record<string, HistorialDia>>({});
  private readonly maxLoadedRangeSignal = signal<number>(0);

  readonly selectedRange = signal<BitacoraRangeDays>(90);
  readonly filterMode = signal<BitacoraFilterMode>('all');
  readonly searchQuery = signal<string>('');
  readonly selectedDateIso = signal<string | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly timeFormat = this.layoutService.timeFormat;
  readonly todayIso = computed(() => formatLocalIsoDate(new Date()));

  readonly windowBounds = computed(() => {
    const endIso = this.todayIso();
    const rangeDays = this.selectedRange();
    const startIso = shiftIsoDate(endIso, -(rangeDays - 1));
    return { startIso, endIso, rangeDays };
  });

  /** All chronological days inside the selected window (oldest -> newest), merged live with today's agenda. */
  readonly windowDays = computed<readonly BitacoraDayRecord[]>(() => {
    const { startIso, rangeDays } = this.windowBounds();
    const today = this.todayIso();
    const historyMap = this.historialByDateSignal();
    const todayAgenda = this.agendaService.todayAgenda();

    const records: BitacoraDayRecord[] = [];
    for (let i = 0; i < rangeDays; i++) {
      const fecha = shiftIsoDate(startIso, i);
      const isToday = fecha === today;
      const entry = historyMap[fecha];

      let diaCerrado = Boolean(entry?.diaCerrado);
      let items: readonly AgendaItem[] = entry?.items ?? [];
      let itemsTotales = entry?.itemsTotales ?? items.length;
      let itemsCompletados = entry?.itemsCompletados ?? items.filter((it) => Boolean(it.completado)).length;
      let reflexiones = entry?.reflexiones ?? [];

      if (isToday && todayAgenda && todayAgenda.fecha === today) {
        diaCerrado = diaCerrado || todayAgenda.diaCerrado;
        if (todayAgenda.items.length >= items.length) {
          items = todayAgenda.items;
        }
        if (todayAgenda.items.length >= itemsTotales) {
          itemsTotales = todayAgenda.items.length;
          itemsCompletados = Math.max(
            itemsCompletados,
            todayAgenda.items.filter((it) => Boolean(it.completado)).length
          );
        }
        if ((todayAgenda.reflexiones?.length ?? 0) >= reflexiones.length) {
          reflexiones = todayAgenda.reflexiones ?? [];
        }
      }

      let completionPercent = 0;
      if (itemsTotales > 0) {
        completionPercent = Math.min(100, Math.round((itemsCompletados / itemsTotales) * 100));
      } else if (diaCerrado) {
        completionPercent = 100;
      }

      const intensity = computeIntensity(
        diaCerrado,
        itemsCompletados,
        itemsTotales,
        completionPercent,
        reflexiones.length
      );

      records.push({
        fecha,
        formattedDate: formatEditorialDate(fecha),
        shortDate: formatShortDate(fecha),
        weekdayLabel: MONDAY_FIRST_FULL[getMondayBasedWeekdayIndex(fecha)],
        isToday,
        diaCerrado,
        itemsCompletados,
        itemsTotales,
        completionPercent,
        reflexiones,
        items,
        intensity,
      });
    }

    return records;
  });

  readonly dayRecordByDate = computed<ReadonlyMap<string, BitacoraDayRecord>>(() => {
    const map = new Map<string, BitacoraDayRecord>();
    for (const day of this.windowDays()) {
      map.set(day.fecha, day);
    }
    return map;
  });

  /** Monday-to-Sunday week columns formatted like a Hobonichi Yearly/Quarterly Index heatmap. */
  readonly heatmapWeeks = computed<readonly HeatmapWeekColumn[]>(() => {
    const { startIso, endIso } = this.windowBounds();
    const recordMap = this.dayRecordByDate();
    const selected = this.selectedDateIso();
    const today = this.todayIso();

    const gridStartMonday = getMondayIso(startIso);
    const gridEndMonday = getMondayIso(endIso);
    const weeks: HeatmapWeekColumn[] = [];

    let cursorMonday = gridStartMonday;
    let lastLabeledMonthKey = '';
    let guard = 0;

    while (cursorMonday <= gridEndMonday && guard < 60) {
      guard++;
      const days: HeatmapCell[] = [];
      let firstInWindowIso: string | null = null;
      let monthChangeIso: string | null = null;

      for (let offset = 0; offset < 7; offset++) {
        const fecha = shiftIsoDate(cursorMonday, offset);
        const isOutsideWindow = fecha < startIso || fecha > endIso;
        const record = isOutsideWindow ? undefined : recordMap.get(fecha);

        if (!isOutsideWindow) {
          if (!firstInWindowIso) firstInWindowIso = fecha;
          if (fecha.endsWith('-01')) monthChangeIso = fecha;
        }

        days.push({
          fecha,
          dayNumber: parseLocalIso(fecha).getDate(),
          formattedDate: record?.formattedDate ?? formatEditorialDate(fecha),
          shortDate: record?.shortDate ?? formatShortDate(fecha),
          isToday: fecha === today,
          isOutsideWindow,
          isSelected: !isOutsideWindow && selected === fecha,
          diaCerrado: record?.diaCerrado ?? false,
          itemsCompletados: record?.itemsCompletados ?? 0,
          itemsTotales: record?.itemsTotales ?? 0,
          completionPercent: record?.completionPercent ?? 0,
          reflexionesCount: record?.reflexiones.length ?? 0,
          intensity: isOutsideWindow ? 0 : (record?.intensity ?? 0),
        });
      }

      const labelAnchor = monthChangeIso ?? (weeks.length === 0 ? firstInWindowIso : null);
      let monthLabel: string | null = null;
      if (labelAnchor) {
        const monthKey = labelAnchor.slice(0, 7);
        if (monthKey !== lastLabeledMonthKey) {
          monthLabel = formatMonthShort(labelAnchor);
          lastLabeledMonthKey = monthKey;
        }
      }

      weeks.push({
        mondayIso: cursorMonday,
        monthLabel,
        days,
      });

      cursorMonday = shiftIsoDate(cursorMonday, 7);
    }

    return weeks;
  });

  readonly typeBreakdown = computed<readonly BitacoraTypeMetric[]>(() => {
    const totals: Record<TipoItemAgenda, { completed: number; total: number }> = {
      ENFOQUE: { completed: 0, total: 0 },
      RUTINA: { completed: 0, total: 0 },
      RECORDATORIO: { completed: 0, total: 0 },
    };

    for (const day of this.windowDays()) {
      for (const item of day.items) {
        const bucket = totals[item.tipo];
        if (!bucket) continue;
        bucket.total++;
        if (item.completado) bucket.completed++;
      }
    }

    return TYPE_META.map((meta) => {
      const { completed, total } = totals[meta.id];
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        tipo: meta.id,
        label: meta.label,
        icon: meta.icon,
        completed,
        total,
        percent,
      };
    });
  });

  readonly monthlyEvolution = computed<readonly BitacoraMonthMetric[]>(() => {
    const { startIso, endIso } = this.windowBounds();
    const spansMultipleYears = startIso.slice(0, 4) !== endIso.slice(0, 4);

    const orderedKeys: string[] = [];
    const buckets = new Map<
      string,
      {
        anchorIso: string;
        activeDays: number;
        closedDays: number;
        totalDays: number;
        percentSum: number;
      }
    >();

    for (const day of this.windowDays()) {
      const monthKey = day.fecha.slice(0, 7);
      let bucket = buckets.get(monthKey);
      if (!bucket) {
        bucket = {
          anchorIso: day.fecha,
          activeDays: 0,
          closedDays: 0,
          totalDays: 0,
          percentSum: 0,
        };
        buckets.set(monthKey, bucket);
        orderedKeys.push(monthKey);
      }
      bucket.totalDays++;
      if (day.intensity > 0) {
        bucket.activeDays++;
        bucket.percentSum += day.completionPercent;
      }
      if (day.diaCerrado) {
        bucket.closedDays++;
      }
    }

    const raw = orderedKeys.map((monthKey) => {
      const b = buckets.get(monthKey)!;
      const averagePercent = b.activeDays > 0 ? Math.round(b.percentSum / b.activeDays) : 0;
      return {
        monthKey,
        label: formatMonthLong(b.anchorIso, spansMultipleYears),
        shortLabel: formatMonthShort(b.anchorIso),
        activeDays: b.activeDays,
        closedDays: b.closedDays,
        totalDays: b.totalDays,
        averagePercent,
      };
    });

    const activeMonths = raw.filter((m) => m.activeDays > 0);
    const best =
      activeMonths.length > 0
        ? [...activeMonths].sort(
            (a, b) =>
              b.averagePercent - a.averagePercent ||
              b.closedDays - a.closedDays ||
              b.activeDays - a.activeDays
          )[0]
        : null;

    return raw.map((m) => ({
      ...m,
      isPeak:
        best !== null &&
        m.activeDays > 0 &&
        m.averagePercent === best.averagePercent &&
        m.closedDays === best.closedDays,
    }));
  });

  readonly weekdayConsistency = computed<readonly BitacoraWeekdayMetric[]>(() => {
    const buckets = Array.from({ length: 7 }, () => ({
      activeDays: 0,
      closedDays: 0,
      totalDays: 0,
    }));

    for (const day of this.windowDays()) {
      const idx = getMondayBasedWeekdayIndex(day.fecha);
      const bucket = buckets[idx];
      bucket.totalDays++;
      if (day.intensity > 0) bucket.activeDays++;
      if (day.diaCerrado) bucket.closedDays++;
    }

    const raw = buckets.map((b, index) => ({
      index,
      shortLabel: MONDAY_FIRST_SHORT[index],
      fullLabel: MONDAY_FIRST_FULL[index],
      activeDays: b.activeDays,
      closedDays: b.closedDays,
      totalDays: b.totalDays,
      percent: b.totalDays > 0 ? Math.round((b.activeDays / b.totalDays) * 100) : 0,
    }));

    const active = raw.filter((w) => w.activeDays > 0);
    const best =
      active.length > 0
        ? [...active].sort((a, b) => b.percent - a.percent || b.closedDays - a.closedDays)[0]
        : null;

    return raw.map((w) => ({
      ...w,
      isPeak:
        best !== null &&
        w.activeDays > 0 &&
        w.percent === best.percent &&
        w.closedDays === best.closedDays,
    }));
  });

  readonly periodSummary = computed<BitacoraPeriodSummary>(() => {
    const { startIso, endIso, rangeDays } = this.windowBounds();
    const days = this.windowDays();

    let closedDays = 0;
    let activeDays = 0;
    let totalBlocksCompleted = 0;
    let totalBlocksScheduled = 0;
    let completionSum = 0;
    let reflectionsDaysCount = 0;
    let totalReflectionsCount = 0;
    let bestStreakDays = 0;
    let run = 0;

    for (const day of days) {
      if (day.diaCerrado) closedDays++;
      if (day.intensity > 0) {
        activeDays++;
        completionSum += day.completionPercent;
        run++;
        if (run > bestStreakDays) bestStreakDays = run;
      } else {
        run = 0;
      }
      totalBlocksCompleted += day.itemsCompletados;
      totalBlocksScheduled += day.itemsTotales;
      if (day.reflexiones.length > 0) {
        reflectionsDaysCount++;
        totalReflectionsCount += day.reflexiones.length;
      }
    }

    let currentStreakDays = 0;
    let idx = days.length - 1;
    if (idx >= 0 && days[idx].isToday && days[idx].intensity === 0) {
      idx--;
    }
    while (idx >= 0 && days[idx].intensity > 0) {
      currentStreakDays++;
      idx--;
    }

    const averageCompletionPercent = activeDays > 0 ? Math.round(completionSum / activeDays) : 0;
    const months = this.monthlyEvolution();
    const peakMonth = months.find((m) => m.isPeak)?.label ?? null;
    const activeMonths = months.filter((m) => m.activeDays > 0);
    let monthlyTrendLabel: string | null = null;
    if (activeMonths.length >= 2) {
      const latest = activeMonths[activeMonths.length - 1];
      const prev = activeMonths[activeMonths.length - 2];
      const delta = latest.averagePercent - prev.averagePercent;
      if (delta > 0) {
        monthlyTrendLabel = `+${delta}% frente a ${prev.shortLabel}`;
      } else if (delta < 0) {
        monthlyTrendLabel = `${delta}% frente a ${prev.shortLabel}`;
      } else {
        monthlyTrendLabel = `Ritmo estable frente a ${prev.shortLabel}`;
      }
    } else if (peakMonth) {
      monthlyTrendLabel = `Mejor mes: ${peakMonth}`;
    }
    const peakWeekday = this.weekdayConsistency().find((w) => w.isPeak)?.fullLabel ?? null;

    const startYear = startIso.slice(0, 4);
    const endYear = endIso.slice(0, 4);
    const rangeLabel =
      startYear === endYear
        ? `${formatShortDate(startIso)} – ${formatShortDate(endIso)} ${endYear}`
        : `${formatShortDate(startIso)} ${startYear} – ${formatShortDate(endIso)} ${endYear}`;

    return {
      rangeDays,
      rangeLabel,
      startIso,
      endIso,
      closedDays,
      activeDays,
      currentStreakDays,
      bestStreakDays,
      totalBlocksCompleted,
      totalBlocksScheduled,
      averageCompletionPercent,
      reflectionsDaysCount,
      totalReflectionsCount,
      peakMonthLabel: peakMonth,
      monthlyTrendLabel,
      peakWeekdayLabel: peakWeekday,
    };
  });

  /** Active days in the selected window, sorted newest first. */
  readonly archiveDays = computed<readonly BitacoraDayRecord[]>(() =>
    this.windowDays()
      .filter((day) => day.intensity > 0)
      .slice()
      .reverse()
  );

  readonly filterCounts = computed<BitacoraFilterCounts>(() => {
    const all = this.archiveDays();
    return {
      all: all.length,
      reflections: all.filter((d) => d.reflexiones.length > 0).length,
      closed: all.filter((d) => d.diaCerrado).length,
      incomplete: all.filter((d) => d.itemsTotales > d.itemsCompletados).length,
    };
  });

  readonly selectedDayDetail = computed<BitacoraDayRecord | null>(() => {
    const iso = this.selectedDateIso();
    if (!iso) return null;
    return this.dayRecordByDate().get(iso) ?? null;
  });

  readonly filteredArchiveDays = computed<readonly BitacoraDayRecord[]>(() => {
    const mode = this.filterMode();
    const query = normalizeSearchText(this.searchQuery());
    const selectedDate = this.selectedDateIso();

    let list = this.archiveDays();

    if (selectedDate) {
      const exact = this.dayRecordByDate().get(selectedDate);
      return exact ? [exact] : [];
    }

    if (mode === 'reflections') {
      list = list.filter((d) => d.reflexiones.length > 0);
    } else if (mode === 'closed') {
      list = list.filter((d) => d.diaCerrado);
    } else if (mode === 'incomplete') {
      list = list.filter((d) => d.itemsTotales > d.itemsCompletados);
    }

    if (!query) {
      return list;
    }

    return list.filter((day) => {
      if (normalizeSearchText(day.formattedDate).includes(query)) return true;
      if (day.fecha.includes(query)) return true;
      if (
        day.reflexiones.some(
          (r) =>
            normalizeSearchText(r.pregunta).includes(query) ||
            normalizeSearchText(r.respuesta).includes(query)
        )
      ) {
        return true;
      }
      if (day.items.some((item) => normalizeSearchText(item.titulo).includes(query))) {
        return true;
      }
      return false;
    });
  });

  selectDate(isoDate: string | null): void {
    if (!isoDate || this.selectedDateIso() === isoDate) {
      this.selectedDateIso.set(null);
      return;
    }
    this.selectedDateIso.set(isoDate);
  }

  setFilterMode(mode: BitacoraFilterMode): void {
    this.selectedDateIso.set(null);
    this.filterMode.set(mode);
  }

  setSearchQuery(query: string): void {
    if (query.trim().length > 0 && this.selectedDateIso() !== null) {
      this.selectedDateIso.set(null);
    }
    this.searchQuery.set(query);
  }

  loadRange(rangeDays: BitacoraRangeDays = this.selectedRange()): Observable<HistorialDia[]> {
    this.selectedRange.set(rangeDays);
    const currentSelected = this.selectedDateIso();
    const endIso = this.todayIso();
    const startIso = shiftIsoDate(endIso, -(rangeDays - 1));
    if (currentSelected && (currentSelected < startIso || currentSelected > endIso)) {
      this.selectedDateIso.set(null);
    }

    if (!this.agendaGateway) {
      return of([]);
    }

    const seq = ++this.loadSeq;
    const isCoveredByCache = this.maxLoadedRangeSignal() >= rangeDays;
    if (!isCoveredByCache) {
      this.isLoading.set(true);
    }
    this.error.set(null);

    return this.agendaGateway.getHistorial(startIso, endIso).pipe(
      tap((entries) => {
        if (seq !== this.loadSeq) return;
        this.historialByDateSignal.update((prev) => {
          const next: Record<string, HistorialDia> = {};
          for (const [fecha, existing] of Object.entries(prev)) {
            if (fecha < startIso || fecha > endIso) {
              next[fecha] = existing;
            }
          }
          for (const entry of entries) {
            next[entry.fecha] = entry;
          }
          return next;
        });
        if (rangeDays > this.maxLoadedRangeSignal()) {
          this.maxLoadedRangeSignal.set(rangeDays);
        }
        this.isLoading.set(false);
      }),
      catchError(() => {
        if (seq !== this.loadSeq) return of([]);
        this.isLoading.set(false);
        this.error.set('No se pudo cargar el historial del periodo.');
        return of([]);
      })
    );
  }

  buildMarkdownExport(authorName?: string): string {
    return buildBitacoraMarkdownReport(
      this.periodSummary(),
      this.typeBreakdown(),
      this.monthlyEvolution(),
      this.filteredArchiveDays(),
      this.timeFormat(),
      authorName
    );
  }
}
