import { Injectable, inject, signal } from '@angular/core';
import { StageOverlayService } from '../dialog/stage-overlay.service';

export type SettingsSection = 'profile' | 'pomodoro' | 'notifications' | 'appearance';
export type SettingsVtSource = 'sidebar-options' | 'dashboard-profile' | null;

/**
 * Coordinates the unified M3 Expressive Settings Center dialog across routes
 * (Sidebar options menu, Dashboard profile rail, and MainLayout shell) with
 * View Transitions Container Transform support.
 */
@Injectable({
  providedIn: 'root',
})
export class SettingsCenterService {
  private readonly stageOverlay = inject(StageOverlayService);

  readonly isOpen = signal<boolean>(false);
  readonly activeSection = signal<SettingsSection>('profile');
  readonly vtSource = signal<SettingsVtSource>(null);
  private hostCount = 0;

  registerHost(): void {
    this.hostCount++;
  }

  unregisterHost(): void {
    this.hostCount = Math.max(0, this.hostCount - 1);
    if (this.hostCount === 0) {
      this.isOpen.set(false);
      this.vtSource.set(null);
    }
  }

  open(
    section: SettingsSection = 'profile',
    source: SettingsVtSource = null,
    beforeTransition?: () => void,
    insideTransition?: () => void
  ): void {
    this.activeSection.set(section);
    const useContainerTransform = source !== null && this.hostCount > 0;
    this.vtSource.set(useContainerTransform ? source : null);
    beforeTransition?.();

    if (useContainerTransform) {
      this.stageOverlay.runViewTransition(
        () => {
          insideTransition?.();
          this.isOpen.set(true);
        },
        undefined,
        { rootClass: 'vt-dialog-open' }
      );
      return;
    }

    insideTransition?.();
    this.isOpen.set(true);
  }

  close(): void {
    if (!this.isOpen()) return;

    if (this.vtSource() && this.hostCount > 0) {
      this.stageOverlay.runViewTransition(
        () => {
          this.isOpen.set(false);
        },
        () => {
          this.vtSource.set(null);
        },
        { isExiting: true, rootClass: 'vt-dialog-close' }
      );
      return;
    }

    this.isOpen.set(false);
    this.vtSource.set(null);
  }

  selectSection(section: SettingsSection): void {
    this.activeSection.set(section);
  }
}
