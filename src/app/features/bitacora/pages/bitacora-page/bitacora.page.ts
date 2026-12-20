import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { AgendaService } from '../../../../core/services/agenda.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import { BitacoraArchiveComponent } from '../../components/bitacora-archive/bitacora-archive.component';
import { BitacoraHeatmapComponent } from '../../components/bitacora-heatmap/bitacora-heatmap.component';
import { BitacoraInsightsComponent } from '../../components/bitacora-insights/bitacora-insights.component';
import { BitacoraFilterMode, BitacoraRangeDays } from '../../models/bitacora.model';
import { BitacoraStateService } from '../../services/bitacora-state.service';

@Component({
  selector: 'app-bitacora-page',
  standalone: true,
  imports: [
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SnackbarComponent,
    BitacoraInsightsComponent,
    BitacoraHeatmapComponent,
    BitacoraArchiveComponent,
  ],
  templateUrl: './bitacora.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BitacoraPage {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly agendaService = inject(AgendaService);
  private readonly profileService = inject(PracticanteProfileService);
  readonly state = inject(BitacoraStateService);

  private readonly bitacoraStage = viewChild<ElementRef<HTMLElement>>('bitacoraStage');

  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');

  readonly rangeOptions: M3ButtonGroupOption[] = [
    { id: '30', label: '30 días' },
    { id: '90', label: '90 días' },
    { id: '180', label: '6 meses' },
    { id: '365', label: '1 año' },
  ];

  constructor() {
    this.agendaService
      .loadAll(this.state.todayIso())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.state
      .loadRange(this.state.selectedRange())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  onRangeChange(ids: string[]): void {
    const parsed = Number(ids[0]) as BitacoraRangeDays;
    if (parsed !== 30 && parsed !== 90 && parsed !== 180 && parsed !== 365) {
      return;
    }
    const previous = this.state.selectedRange();
    if (parsed === previous) return;

    const direction = parsed > previous ? 'forward' : 'backward';
    this.stageOverlay.runPeerSlide(
      direction,
      () => {
        this.state.loadRange(parsed).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
      },
      this.bitacoraStage()?.nativeElement
    );
  }

  onSelectHeatmapDate(isoDate: string): void {
    this.state.selectDate(isoDate);
  }

  onClearDateSelection(): void {
    this.state.selectDate(null);
  }

  onFilterChange(mode: BitacoraFilterMode): void {
    this.state.setFilterMode(mode);
  }

  onSearchChange(query: string): void {
    this.state.setSearchQuery(query);
  }

  onOpenInAgenda(fecha: string): void {
    this.agendaService.changeDate(fecha).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    void this.router.navigate(['/agenda']);
  }

  retryLoad(): void {
    this.state
      .loadRange(this.state.selectedRange())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  exportMarkdown(): void {
    const markdown = this.state.buildMarkdownExport(this.profileService.displayName());
    const summary = this.state.periodSummary();
    const filename = `bitacora-${summary.endIso}-${summary.rangeDays}d.md`;

    const win = this.document.defaultView;
    if (!win || typeof Blob === 'undefined' || typeof win.URL?.createObjectURL !== 'function') {
      this.showNotice('La exportación no está disponible en este entorno.');
      return;
    }

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = win.URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    this.document.body?.appendChild(link);
    link.click();
    link.remove();
    win.URL.revokeObjectURL(url);

    this.showNotice(`Bitácora exportada (${filename})`);
  }

  printReview(): void {
    this.document.defaultView?.print?.();
  }

  private showNotice(message: string): void {
    this.snackbarMessage.set(message);
    this.snackbarOpen.set(true);
  }
}
