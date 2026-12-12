import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { StageOverlayService } from '../core/dialog/stage-overlay.service';
import { AuthGatewayPort } from '../core/ports/auth.gateway';
import { LayoutService } from '../core/services/layout.service';
import { PracticanteProfileService } from '../core/services/practicante-profile.service';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3SwitchComponent,
} from '../shared/ui';
import { LayoutSidebarComponent } from './components/layout-sidebar/layout-sidebar.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    LayoutSidebarComponent,
    M3DialogComponent,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SwitchComponent,
  ],
  templateUrl: './main-layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
      }
    `
  ]
})
export class MainLayoutComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authGateway = inject(AuthGatewayPort, { optional: true });
  private readonly profileService = inject(PracticanteProfileService);
  public readonly layoutService = inject(LayoutService);
  public readonly stageOverlay = inject(StageOverlayService);

  constructor() {
    if (this.authGateway?.isAuthenticated()) {
      this.profileService
        .loadProfile()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe();
    }
  }

  readonly isSettingsOpen = signal<boolean>(false);

  readonly isDockMode = computed(
    () => this.layoutService.effectiveNavigationStyle() === 'Dock'
  );

  readonly mainPaddingClass = computed(() => {
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Bonita') {
      return 'ps-68';
    }
    if (style === 'Clásica') {
      return 'ps-64';
    }
    if (style === 'Rail') {
      return 'ps-24';
    }
    return 'ps-0';
  });

  readonly focusOptions: M3ButtonGroupOption[] = [
    { id: '25', label: '25 m' },
    { id: '45', label: '45 m' },
    { id: '50', label: '50 m' },
  ];

  readonly shortBreakOptions: M3ButtonGroupOption[] = [
    { id: '5', label: '5 m' },
    { id: '10', label: '10 m' },
  ];

  readonly longBreakOptions: M3ButtonGroupOption[] = [
    { id: '15', label: '15 m' },
    { id: '20', label: '20 m' },
  ];

  openSettings(): void {
    this.isSettingsOpen.set(true);
  }

  toggleSettings(): void {
    this.isSettingsOpen.update((v) => !v);
  }

  skipToMain(event: Event): void {
    event.preventDefault();
    this.document.getElementById('route-stage')?.focus();
  }

  onDurationChange(kind: 'focus' | 'short' | 'long', ids: string[]): void {
    const minutes = Number(ids[0]);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return;
    }
    if (kind === 'focus') {
      this.layoutService.setFocusMinutes(minutes);
    } else if (kind === 'short') {
      this.layoutService.setShortBreakMinutes(minutes);
    } else {
      this.layoutService.setLongBreakMinutes(minutes);
    }
  }
}
