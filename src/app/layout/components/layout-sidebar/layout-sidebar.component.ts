import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  output,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { LayoutService, NavigationStyle } from '../../../core/services/layout.service';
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
  readonly isSanctuary?: boolean;
}

type SidebarDrawerStyle = Exclude<NavigationStyle, 'Dock'>;

interface SidebarStyleClasses {
  readonly container: string;
  readonly header: string;
  readonly brandBadge: string;
  readonly nav: string;
  readonly footer: string;
  readonly footerShell: string;
  readonly trigger: string;
  readonly quickTheme: string;
}

const CONTAINER_BASE =
  'fixed flex flex-col transition-[width,padding,background-color,border-radius,inset,box-shadow] duration-m3-medium2 ease-m3-emphasized z-50 ';
const NAV_BASE =
  'flex-1 overflow-y-auto overflow-x-hidden flex flex-col transition-[padding,gap] m3-transition-emphasized ';
const FOOTER_BASE = 'relative transition-[padding] m3-transition-emphasized shrink-0 ';
const TRIGGER_BASE =
  'group state-layer focus-ring-m3 relative flex items-center justify-between transition-[background-color,color,border-radius,box-shadow,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer select-none overflow-hidden flex-1 min-w-0 px-4 ';
const QUICK_THEME_BASE =
  'group state-layer focus-ring-m3 touch-target-48 relative flex items-center justify-center shrink-0 transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer text-muted hover:text-main ';

const SIDEBAR_STYLE_MAP: Record<SidebarDrawerStyle, SidebarStyleClasses> = {
  // Official M3 Expressive Collapsed Navigation Rail (96dp tonal bar)
  Rail: {
    container:
      CONTAINER_BASE + 'start-0 top-0 h-dvh w-24 items-center bg-surface-low border-e border-outline-sub/40 py-5 px-2',
    header: 'flex items-center justify-center h-14 w-full shrink-0',
    brandBadge:
      'focus-ring-m3 w-12 h-12 rounded-m3-lg hover:rounded-full active:rounded-m3-md bg-primary-box text-on-primary-box flex items-center justify-center shadow-m3-level1 transition-[border-radius,transform,box-shadow] duration-m3-short4 ease-m3-spring-fast-spatial hover:scale-105',
    nav: NAV_BASE + 'scrollbar-none w-full py-6 gap-5 items-center',
    footer: FOOTER_BASE + 'w-full flex flex-col items-center gap-3 pt-2',
    footerShell: '',
    trigger: '',
    quickTheme:
      QUICK_THEME_BASE +
      'w-12 h-12 rounded-full hover:rounded-m3-lg active:rounded-m3-md bg-surface-box hover:bg-surface-high',
  },
  // M3 Expressive Floating Island (sculpted ceramic panel detached from viewport edge)
  Bonita: {
    container:
      CONTAINER_BASE +
      'start-3 top-3 h-[calc(100dvh-1.5rem)] w-64 bg-surface-box m3-ceramic-surface rounded-m3-xl-inc border border-outline-sub/60 shadow-m3-level2 py-5 px-4',
    header: 'flex items-center justify-start px-1 pb-4 shrink-0',
    brandBadge:
      'w-10 h-10 shrink-0 rounded-full group-hover:rounded-m3-lg bg-tertiary-box text-on-tertiary-box flex items-center justify-center shadow-m3-level1 transition-[border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial group-hover:scale-105',
    nav: NAV_BASE + 'scrollbar-none py-4 gap-3 justify-center',
    footer: FOOTER_BASE + 'pt-3',
    footerShell: 'p-1.5 rounded-full bg-surface-low flex items-center gap-1.5',
    trigger:
      TRIGGER_BASE +
      'h-12 rounded-full hover:rounded-m3-lg active:rounded-m3-md bg-primary-box text-on-primary-box font-medium',
    quickTheme:
      QUICK_THEME_BASE +
      'w-11 h-11 rounded-full hover:rounded-m3-lg active:rounded-m3-md bg-surface-box hover:bg-surface-high',
  },
  // Official M3 Expressive Expanded Navigation Rail (anchored tonal surface, zero heavy dividers)
  Clásica: {
    container:
      CONTAINER_BASE +
      'start-0 top-0 h-dvh w-64 bg-surface-low rounded-e-m3-xl border-e border-outline-sub/40 py-5 px-3.5',
    header: 'flex items-center shrink-0 px-1 pb-5',
    brandBadge:
      'w-10 h-10 shrink-0 rounded-m3-lg group-hover:rounded-full bg-primary-box text-on-primary-box flex items-center justify-center transition-[border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial group-hover:scale-105',
    nav: NAV_BASE + 'm3-scrollbar py-2 gap-1.5',
    footer: FOOTER_BASE + 'pt-3',
    footerShell: 'flex items-center gap-2',
    trigger:
      TRIGGER_BASE +
      'h-13 rounded-m3-lg hover:rounded-m3-lg-inc active:rounded-m3-md bg-surface-box text-main hover:bg-surface-high',
    quickTheme:
      QUICK_THEME_BASE +
      'w-12 h-12 rounded-m3-lg hover:rounded-full active:rounded-m3-md bg-surface-box hover:bg-surface-high',
  },
};

const DOCK_QUICK_THEME_CLASS =
  QUICK_THEME_BASE + 'w-12 h-12 rounded-full hover:rounded-m3-lg active:rounded-m3-md hover:bg-surface-highest';

const NAV_ITEM_BASE =
  'group state-layer focus-ring-m3 relative flex items-center transition-[background-color,color,border-radius,box-shadow,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer select-none overflow-hidden ';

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
})
export class LayoutSidebarComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  readonly settingsCenter = inject(SettingsCenterService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly layoutService = inject(LayoutService);

  readonly openPreferences = output<void>();

  readonly navItems: ReadonlyArray<NavItem> = [
    { path: '/', icon: 'space_dashboard', label: 'Dashboard', exact: true },
    { path: '/agenda', icon: 'calendar_today', label: 'Agenda' },
    { path: '/calendar', icon: 'calendar_month', label: 'Calendario' },
    { path: '/sanctuary', icon: 'timer', label: 'Santuario', isSanctuary: true },
  ];

  readonly isDock = computed(() => this.layoutService.effectiveNavigationStyle() === 'Dock');
  readonly isRail = computed(() => this.layoutService.effectiveNavigationStyle() === 'Rail');
  readonly isBonita = computed(() => this.layoutService.effectiveNavigationStyle() === 'Bonita');

  readonly styleClasses = computed<SidebarStyleClasses>(() => {
    const style = this.layoutService.effectiveNavigationStyle();
    return style === 'Dock' ? SIDEBAR_STYLE_MAP.Clásica : SIDEBAR_STYLE_MAP[style];
  });

  readonly dockQuickThemeClass = DOCK_QUICK_THEME_CLASS;

  readonly pomodoroCadenceLabel = computed(
    () => `${this.layoutService.focusMinutes()}/${this.layoutService.shortBreakMinutes()}m`
  );

  readonly themeToggleAriaLabel = computed(() =>
    this.layoutService.isDarkMode() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
  );

  readonly settingsTriggerVtName = computed(() =>
    this.settingsCenter.vtSource() === 'sidebar-options' && !this.settingsCenter.isOpen()
      ? 'dialog-transform'
      : null
  );

  readonly settingsTriggerInvisible = computed(
    () => this.settingsCenter.vtSource() === 'sidebar-options' && this.settingsCenter.isOpen()
  );

  getDockItemClass(isActive: boolean): string {
    return isActive
      ? 'px-4 sm:px-5 gap-2 min-w-26 sm:min-w-30 rounded-full active:rounded-m3-lg bg-sec-box text-on-sec-box font-semibold'
      : 'w-12 justify-center rounded-full hover:rounded-m3-lg active:rounded-m3-md text-muted hover:bg-surface-highest hover:text-main';
  }

  getItemClass(isActive: boolean): string {
    if (this.isBonita()) {
      return (
        NAV_ITEM_BASE +
        'gap-3.5 h-13 px-4 text-body-md ' +
        (isActive
          ? 'rounded-m3-lg-inc active:rounded-m3-md bg-primary text-on-primary shadow-m3-level2 font-semibold'
          : 'rounded-full hover:rounded-m3-lg-inc active:rounded-m3-md bg-surface-low text-main hover:bg-surface-high font-medium')
      );
    }

    return (
      NAV_ITEM_BASE +
      'gap-3.5 h-14 w-full px-4 text-body-md ' +
      (isActive
        ? 'rounded-full active:rounded-m3-lg bg-sec-box text-on-sec-box font-semibold'
        : 'rounded-m3-lg hover:rounded-full active:rounded-m3-md text-muted hover:text-main hover:bg-surface-high font-medium')
    );
  }

  getDrawerSettingsTriggerClass(): string {
    const parts = [this.styleClasses().trigger];
    if (this.settingsTriggerInvisible()) {
      parts.push('invisible');
    }
    return parts.filter(Boolean).join(' ');
  }

  onQuickThemeToggle(event: MouseEvent): void {
    this.layoutService.toggleDarkMode(event);
  }

  openSettingsCenter(section: SettingsSection = 'profile'): void {
    this.openPreferences.emit();
    this.settingsCenter.open(section, 'sidebar-options', () => this.cdr.detectChanges());
  }
}
