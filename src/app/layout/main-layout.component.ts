import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule } from '@angular/router';
import { LayoutSidebarComponent } from './components/layout-sidebar/layout-sidebar.component';
import { LayoutService } from '../core/services/layout.service';
import { StageOverlayService } from '../core/dialog/stage-overlay.service';
import {
  M3DialogComponent,
  M3ButtonComponent,
  M3SwitchComponent,
} from '../shared/ui';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterModule,
    LayoutSidebarComponent,
    M3DialogComponent,
    M3ButtonComponent,
    M3SwitchComponent,
  ],
  templateUrl: './main-layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
      }

      .dock-label {
        max-width: 0;
        opacity: 0;
        overflow: hidden;
        white-space: nowrap;
        display: inline-block;
        transition: max-width 0.4s cubic-bezier(0.25, 1, 0.5, 1),
                    opacity 0.25s ease,
                    margin-left 0.3s ease;
      }

      @media (min-width: 768px) {
        .group:hover .dock-label,
        .group:focus-within .dock-label {
          max-width: 110px;
          opacity: 1;
          margin-left: 6px;
        }
      }
    `
  ]
})
export class MainLayoutComponent {
  public layoutService = inject(LayoutService);
  public readonly stageOverlay = inject(StageOverlayService);

  isSettingsOpen = signal<boolean>(false);

  toggleSettings(): void {
    this.isSettingsOpen.update(v => !v);
  }
}
