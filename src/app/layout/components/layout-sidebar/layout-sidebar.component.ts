import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  Router,
  RouterModule,
} from '@angular/router';
import { StageOverlayService } from '../../../core/dialog/stage-overlay.service';
import { AgendaService } from '../../../core/services/agenda.service';
import { LayoutService } from '../../../core/services/layout.service';
import {
  SettingsCenterService,
  SettingsSection,
} from '../../../core/services/settings-center.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { SidebarFocusCardComponent } from './components/sidebar-focus-card.component';

export interface NavItem {
  readonly label: string;
  readonly icon: string;
  readonly path: string;
  readonly exact?: boolean;
  readonly isAgenda?: boolean;
  readonly isSanctuary?: boolean;
}

export interface RailTooltipState {
  readonly label: string;
  readonly shortcut?: string;
  readonly top: number;
  readonly left: number;
}

const CONTAINER_BASE =
  'fixed start-0 top-0 h-dvh flex flex-col bg-surface-low py-4 px-2.5 transition-[width,padding,background-color] duration-m3-medium2 ease-m3-emphasized z-50 ';
const NAV_BASE =
  'flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-1 py-2 transition-[padding,gap] duration-m3-medium2 ease-m3-emphasized ';
const FOOTER_BASE = 'relative shrink-0 pt-2 transition-[padding] duration-m3-medium2 ease-m3-emphasized ';
const TRIGGER_BASE =
  'group state-layer focus-ring-m3 relative flex items-center transition-[width,padding,background-color,color,border-radius,box-shadow,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer select-none overflow-hidden ';
const QUICK_THEME_BASE =
  'group state-layer focus-ring-m3 relative flex items-center justify-center shrink-0 transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer text-muted hover:text-main ';
const CLASSIC_NAV_ITEM_BASE =
  'group state-layer focus-ring-m3 relative flex items-center h-11 w-full ps-[17px] pe-3 text-[14px] transition-[background-color,color,border-radius,box-shadow,transform] duration-m3-medium1 ease-m3-spring-fast-spatial cursor-pointer select-none overflow-hidden ';
const BONITA_NAV_ITEM_BASE =
  'group state-layer focus-ring-m3 m3-elastic-pill relative inline-flex items-center gap-2 w-fit h-10 text-[14px] whitespace-nowrap cursor-pointer select-none overflow-hidden ';
const DOCK_QUICK_THEME_CLASS =
  QUICK_THEME_BASE +
  'w-9 h-10 min-[400px]:w-10 sm:w-12 sm:h-12 rounded-[24px] hover:scale-105 active:rounded-[12px] active:scale-95 hover:bg-surface-highest';
const BONITA_QUICK_THEME_CLASS =
  QUICK_THEME_BASE +
  'w-10 h-10 rounded-[20px] hover:scale-110 active:rounded-[12px] active:scale-95 bg-surface-high/70 hover:bg-surface-highest';

@Component({
  selector: 'app-layout-sidebar',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterModule,
    SidebarFocusCardComponent,
  ],
  templateUrl: './layout-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onGlobalKeydown($event)',
  },
})
export class LayoutSidebarComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  readonly agendaService = inject(AgendaService);
  readonly settingsCenter = inject(SettingsCenterService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly layoutService = inject(LayoutService);

  readonly openPreferences = output<void>();
  readonly pendingNavPath = signal<string | null>(null);

  readonly navItems: ReadonlyArray<NavItem> = [
    { path: '/', icon: 'space_dashboard', label: 'Dashboard', exact: true },
    { path: '/agenda', icon: 'calendar_today', label: 'Agenda', isAgenda: true },
    { path: '/calendar', icon: 'calendar_month', label: 'Calendario' },
    { path: '/sanctuary', icon: 'timer', label: 'Santuario', isSanctuary: true },
    { path: '/bitacora', icon: 'menu_book', label: 'Bitácora' },
  ];

  readonly todayAgendaClosed = computed(() => Boolean(this.agendaService.todayAgenda()?.diaCerrado));

  readonly todayPendingCount = computed(() => {
    const today = this.agendaService.todayAgenda();
    if (!today || today.diaCerrado) {
      return 0;
    }
    return today.items.filter((item) => !item.completado).length;
  });

  readonly isDock = computed(() => this.layoutService.effectiveNavigationStyle() === 'Dock');
  readonly isBonita = computed(() => this.layoutService.effectiveNavigationStyle() === 'Bonita');
  readonly isCollapsed = computed(() => this.layoutService.isSidebarCollapsed());
  readonly canToggleCollapse = computed(() => this.layoutService.canToggleSidebarCollapse());

  readonly railTooltip = signal<RailTooltipState | null>(null);
  private hideTooltipTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearTooltipTimer());
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.pendingNavPath.set(null);
      }
    });
  }

  readonly containerClass = computed(
    () => CONTAINER_BASE + (this.isCollapsed() ? 'w-[76px]' : 'w-64')
  );

  readonly headerClass = computed(() =>
    this.isCollapsed()
      ? 'flex flex-col items-center gap-2 shrink-0 pb-3'
      : 'flex items-center justify-between gap-2 shrink-0 pb-4'
  );

  readonly brandBadgeClass =
    'w-9 h-9 shrink-0 rounded-[12px] active:rounded-[10px] bg-primary-box text-on-primary-box flex items-center justify-center transition-[border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial group-hover:scale-105';

  readonly brandTextClass = computed(() =>
    this.isCollapsed()
      ? 'min-w-0 max-w-0 opacity-0 ms-0 overflow-hidden pointer-events-none transition-[opacity,max-width,margin] duration-m3-short3 ease-m3-emphasized'
      : 'min-w-0 max-w-[172px] opacity-100 ms-2 overflow-hidden transition-[opacity,max-width,margin] duration-m3-medium1 ease-m3-emphasized'
  );

  readonly navClass = computed(
    () => `${NAV_BASE} ${this.isCollapsed() ? 'scrollbar-none' : 'm3-scrollbar'}`
  );

  readonly navLabelClass = computed(() =>
    this.isCollapsed()
      ? 'z-10 pointer-events-none whitespace-nowrap overflow-hidden ms-0 max-w-0 opacity-0 transition-[opacity,max-width,margin] duration-m3-short3 ease-m3-emphasized'
      : 'z-10 pointer-events-none whitespace-nowrap overflow-hidden ms-3.5 max-w-[160px] opacity-100 transition-[opacity,max-width,margin] duration-m3-medium1 ease-m3-emphasized'
  );

  readonly footerClass = FOOTER_BASE;

  readonly footerShellClass = computed(() =>
    this.isCollapsed()
      ? 'w-full flex flex-col-reverse items-center gap-2'
      : 'w-full flex items-center gap-2'
  );

  readonly quickThemeClass = computed(() =>
    this.isCollapsed()
      ? QUICK_THEME_BASE +
        'w-11 h-11 rounded-[22px] hover:scale-105 active:rounded-[12px] active:scale-95 bg-surface-box/80 hover:bg-surface-high'
      : QUICK_THEME_BASE +
        'w-11 h-11 rounded-[14px] hover:scale-105 active:rounded-[10px] active:scale-95 bg-surface-box hover:bg-surface-high'
  );

  readonly dockQuickThemeClass = DOCK_QUICK_THEME_CLASS;
  readonly bonitaQuickThemeClass = BONITA_QUICK_THEME_CLASS;

  readonly pomodoroCadenceLabel = computed(
    () => `${this.layoutService.focusMinutes()}/${this.layoutService.shortBreakMinutes()}m`
  );

  readonly focusTooltipLabel = computed(() => {
    const active = this.tareaService.tareaActiva();
    if (this.tareaService.isPomodoroActivo() && active) {
      return `Enfoque activo: ${active.titulo} (${active.pomodorosCompletados ?? 0}/${active.pomodorosEstimados})`;
    }
    if (active) {
      return `Próximo foco: ${active.titulo} (${active.pomodorosCompletados ?? 0}/${active.pomodorosEstimados})`;
    }
    return `Ritmo Pomodoro · ${this.pomodoroCadenceLabel()}`;
  });

  getNavTooltipLabel(item: NavItem): string {
    if (item.isAgenda) {
      if (this.todayAgendaClosed()) {
        return 'Agenda · Día cerrado';
      }
      const pending = this.todayPendingCount();
      if (pending > 0) {
        return `Agenda · ${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`;
      }
    }
    return item.label;
  }

  readonly collapsedFocusPillClass = computed(() => {
    const base =
      'state-layer focus-ring-m3 relative w-11 h-11 rounded-[22px] hover:scale-105 active:rounded-[12px] active:scale-95 flex items-center justify-center transition-[border-radius,background-color,color,transform] duration-m3-short4 ease-m3-spring-fast-spatial shrink-0 ';
    if (this.tareaService.isPomodoroActivo()) {
      return base + 'bg-tertiary-box text-on-tertiary-box';
    }
    const textTone = this.tareaService.tareaActiva() ? 'text-tertiary' : 'text-muted';
    return base + `bg-surface-box/80 hover:bg-surface-high ${textTone}`;
  });

  readonly themeToggleAriaLabel = computed(() =>
    this.layoutService.isDarkMode() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
  );

  readonly collapseToggleLabel = computed(() =>
    this.isCollapsed() ? 'Expandir barra lateral' : 'Contraer barra lateral'
  );

  readonly settingsTriggerVtName = computed(() =>
    this.settingsCenter.vtSource() === 'sidebar-options' && !this.settingsCenter.isOpen()
      ? 'dialog-transform'
      : null
  );

  readonly settingsTriggerInvisible = computed(
    () => this.settingsCenter.vtSource() === 'sidebar-options' && this.settingsCenter.isOpen()
  );

  onNavItemClick(path: string, isRouterActive: boolean): void {
    this.hideRailTooltipImmediate();
    if (!isRouterActive) {
      this.pendingNavPath.set(path);
    }
  }

  isNavItemActive(isRouterActive: boolean, path: string): boolean {
    const pending = this.pendingNavPath();
    return pending !== null ? pending === path : isRouterActive;
  }

  getDockItemClass(isActive: boolean): string {
    return isActive
      ? 'px-2.5 sm:px-5 gap-1.5 sm:gap-2 min-w-0 sm:min-w-30 rounded-[24px] active:rounded-[12px] bg-sec-box text-on-sec-box font-semibold'
      : 'w-8 min-[400px]:w-10 sm:w-12 justify-center rounded-[24px] hover:scale-105 active:rounded-[12px] active:scale-95 text-muted hover:bg-surface-highest hover:text-main';
  }

  getBonitaItemClass(isActive: boolean): string {
    return (
      BONITA_NAV_ITEM_BASE +
      (isActive
        ? 'rounded-[12px] active:rounded-[10px] bg-sec-box text-on-sec-box font-semibold shadow-m3-level1'
        : 'rounded-[20px] active:rounded-[12px] bg-surface-high/65 hover:bg-surface-highest/90 text-muted hover:text-main font-medium')
    );
  }

  getBonitaSettingsTriggerClass(): string {
    const parts = [
      'state-layer focus-ring-m3 m3-elastic-pill relative inline-flex items-center justify-center shrink-0 w-fit h-10 rounded-[20px] active:rounded-[12px] bg-surface-high/70 hover:bg-surface-highest text-muted hover:text-main text-[13.5px] font-medium whitespace-nowrap cursor-pointer overflow-hidden',
    ];
    if (this.settingsTriggerInvisible()) {
      parts.push('invisible');
    }
    return parts.join(' ');
  }

  getClassicItemClass(isActive: boolean): string {
    return (
      CLASSIC_NAV_ITEM_BASE +
      (isActive
        ? 'rounded-[12px] active:rounded-[10px] bg-sec-box text-on-sec-box font-semibold'
        : 'rounded-[22px] hover:scale-[1.015] active:rounded-[16px] active:scale-[0.985] text-muted hover:text-main hover:bg-surface-high/90 font-medium')
    );
  }

  getDrawerSettingsTriggerClass(): string {
    const collapsed = this.isCollapsed();
    const parts = [TRIGGER_BASE];

    if (collapsed) {
      parts.push(
        'w-11 h-11 justify-center px-0 rounded-[14px] hover:scale-105 active:rounded-[10px] active:scale-95 bg-primary-box text-on-primary-box shadow-m3-level1 hover:shadow-m3-level2'
      );
    } else {
      parts.push(
        'flex-1 min-w-0 h-11 ps-[17px] pe-3 rounded-[14px] hover:scale-[1.015] active:rounded-[10px] active:scale-[0.985] bg-surface-box text-main hover:bg-surface-high font-medium'
      );
    }

    if (this.settingsTriggerInvisible()) {
      parts.push('invisible');
    }

    return parts.join(' ');
  }

  toggleCollapse(): void {
    this.hideRailTooltipImmediate();
    this.layoutService.toggleSidebarCollapsed();
  }

  onQuickThemeToggle(event: MouseEvent): void {
    this.hideRailTooltipImmediate();
    this.layoutService.toggleDarkMode(event);
  }

  openSettingsCenter(section: SettingsSection = 'profile'): void {
    this.hideRailTooltipImmediate();
    this.openPreferences.emit();
    this.settingsCenter.open(section, 'sidebar-options', () => this.cdr.detectChanges());
  }

  showRailTooltip(event: Event, label: string, shortcut?: string): void {
    if (!this.isCollapsed()) {
      return;
    }
    const target = event.currentTarget as HTMLElement | null;
    if (!target) {
      return;
    }
    this.clearTooltipTimer();
    const rect = target.getBoundingClientRect();
    this.railTooltip.set({
      label,
      shortcut,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  }

  cancelHideRailTooltip(): void {
    this.clearTooltipTimer();
  }

  scheduleHideRailTooltip(): void {
    this.clearTooltipTimer();
    this.hideTooltipTimer = setTimeout(() => {
      this.railTooltip.set(null);
      this.hideTooltipTimer = null;
    }, 90);
  }

  hideRailTooltipImmediate(): void {
    this.clearTooltipTimer();
    if (this.railTooltip() !== null) {
      this.railTooltip.set(null);
    }
  }

  onGlobalKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.railTooltip() !== null) {
      this.hideRailTooltipImmediate();
      return;
    }

    if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key === ','
    ) {
      if (this.stageOverlay.isOverlayOpen() || this.isEditableTarget(event.target)) {
        return;
      }
      event.preventDefault();
      if (this.settingsCenter.isOpen()) {
        this.settingsCenter.close();
      } else {
        this.openSettingsCenter('profile');
      }
      return;
    }

    if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === 'b'
    ) {
      if (
        !this.canToggleCollapse() ||
        this.settingsCenter.isOpen() ||
        this.stageOverlay.isOverlayOpen() ||
        this.isEditableTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      this.toggleCollapse();
    }
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }

  private clearTooltipTimer(): void {
    if (this.hideTooltipTimer !== null) {
      clearTimeout(this.hideTooltipTimer);
      this.hideTooltipTimer = null;
    }
  }
}
