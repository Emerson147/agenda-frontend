import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs';
import { AuthGatewayPort } from '../../../core/ports/auth.gateway';
import { LayoutService, NavigationStyle } from '../../../core/services/layout.service';
import { PracticanteProfileService } from '../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { ViewTransitionService } from '../../../core/services/view-transition.service';
import { M3DividerComponent, M3MenuComponent, M3MenuItemComponent } from '../../../shared/ui';
import { getFirstFocusable, trapFocusWithin } from '../../../shared/ui/utils/focus-trap.util';
import { SidebarAppearancePanelComponent } from './components/sidebar-appearance-panel.component';
import { SidebarFocusCardComponent } from './components/sidebar-focus-card.component';

export interface NavItem {
  readonly label: string;
  readonly icon: string;
  readonly path: string;
  readonly exact?: boolean;
  readonly isSanctuary?: boolean;
}

type PopoverView = 'closed' | 'options' | 'appearance';
type PendingFocusTarget = 'trigger' | 'options' | 'appearance' | null;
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

const OPTIONS_PANEL_RADIUS = '28px';
const APPEARANCE_PANEL_RADIUS = '32px';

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
    M3MenuComponent,
    M3MenuItemComponent,
    M3DividerComponent,
    SidebarFocusCardComponent,
    SidebarAppearancePanelComponent,
  ],
  templateUrl: './layout-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class LayoutSidebarComponent {
  private readonly document = inject(DOCUMENT);
  private readonly authService = inject(AuthGatewayPort);
  private readonly profileService = inject(PracticanteProfileService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewTransitionService = inject(ViewTransitionService);

  readonly tareaService = inject(TareaEnfoqueService);
  readonly layoutService = inject(LayoutService);

  readonly openPreferences = output<void>();

  private readonly optionsTrigger = viewChild<ElementRef<HTMLButtonElement>>('optionsTrigger');
  private readonly activeDialogPanel = viewChild<ElementRef<HTMLElement>>('activeDialogPanel');
  private readonly pendingFocus = signal<PendingFocusTarget>(null);

  readonly popoverView = signal<PopoverView>('closed');
  readonly isOptionsOpen = computed(() => this.popoverView() !== 'closed');
  readonly isAppearanceOpen = computed(() => this.popoverView() === 'appearance');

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

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationStart => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        if (this.isOptionsOpen()) {
          this.resetPopoverState();
        }
      });

    let lastNavStyle = this.layoutService.effectiveNavigationStyle();
    effect(() => {
      const nextStyle = this.layoutService.effectiveNavigationStyle();
      if (nextStyle !== lastNavStyle) {
        lastNavStyle = nextStyle;
        const activeView = untracked(() => this.popoverView());
        if (activeView !== 'closed') {
          this.pendingFocus.set(activeView);
        }
      }
    });

    effect(() => {
      const target = this.pendingFocus();
      if (!target) return;

      const el = this.resolvePendingFocusElement(target);
      if (el) {
        queueMicrotask(() => {
          el.focus({ preventScroll: true });
          this.pendingFocus.set(null);
        });
      }
    });
  }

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

  onQuickThemeToggle(event: MouseEvent): void {
    if (this.isOptionsOpen()) {
      this.resetPopoverState();
    }
    this.layoutService.toggleDarkMode(event);
  }

  openPreferencesModal(): void {
    this.resetPopoverState();
    this.openPreferences.emit();
  }

  toggleOptionsMenu(): void {
    if (this.isOptionsOpen()) {
      this.closeOptionsMenu();
      return;
    }

    this.pendingFocus.set('options');
    this.viewTransitionService.startContainerTransform({
      action: () => this.popoverView.set('options'),
      transitionName: 'options-container',
      direction: 'open',
      borderRadiusPair: [this.getButtonRadius(), OPTIONS_PANEL_RADIUS],
      backgroundColorPair: [this.getButtonColor(), this.getSurfaceColor('options')],
    });
  }

  openAppearance(): void {
    this.pendingFocus.set('appearance');
    this.viewTransitionService.startContainerTransform({
      action: () => this.popoverView.set('appearance'),
      transitionName: 'options-container',
      direction: 'morph',
      borderRadiusPair: [OPTIONS_PANEL_RADIUS, APPEARANCE_PANEL_RADIUS],
      backgroundColorPair: [this.getSurfaceColor('options'), this.getSurfaceColor('appearance')],
    });
  }

  closeAppearance(): void {
    this.pendingFocus.set('options');
    this.viewTransitionService.startContainerTransform({
      action: () => this.popoverView.set('options'),
      transitionName: 'options-container',
      direction: 'morph',
      borderRadiusPair: [APPEARANCE_PANEL_RADIUS, OPTIONS_PANEL_RADIUS],
      backgroundColorPair: [this.getSurfaceColor('appearance'), this.getSurfaceColor('options')],
    });
  }

  closeOptionsMenu(restoreFocus = true): void {
    const view = this.popoverView();
    if (view === 'closed') return;

    this.pendingFocus.set(restoreFocus ? 'trigger' : null);
    this.viewTransitionService.startContainerTransform({
      action: () => this.popoverView.set('closed'),
      transitionName: 'options-container',
      direction: 'close',
      borderRadiusPair: [view === 'appearance' ? APPEARANCE_PANEL_RADIUS : OPTIONS_PANEL_RADIUS, this.getButtonRadius()],
      backgroundColorPair: [this.getSurfaceColor(view), this.getButtonColor()],
    });
  }

  onDialogKeydown(event: KeyboardEvent): void {
    const panel = this.activeDialogPanel()?.nativeElement;
    if (panel) {
      trapFocusWithin(panel, event, this.document);
    }
  }

  onDocumentPointerDown(event: PointerEvent): void {
    if (!this.isOptionsOpen()) return;
    const target = event.target as Node | null;
    if (!target) return;

    if (this.activeDialogPanel()?.nativeElement.contains(target)) {
      return;
    }

    if (target instanceof Element && target.closest('a[href]')) {
      this.resetPopoverState();
      return;
    }

    this.closeOptionsMenu(false);
  }

  onEscape(): void {
    this.closeOptionsMenu();
  }

  logout(): void {
    this.resetPopoverState();
    this.profileService.clearProfile();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private resetPopoverState(): void {
    this.popoverView.set('closed');
    this.pendingFocus.set(null);
  }

  private resolvePendingFocusElement(target: Exclude<PendingFocusTarget, null>): HTMLElement | null {
    if (target === 'trigger') {
      return this.optionsTrigger()?.nativeElement ?? null;
    }
    const panel = this.activeDialogPanel()?.nativeElement;
    if (!panel) return null;

    return target === 'options'
      ? getFirstFocusable(panel, '[role="menuitem"]:not(:disabled)')
      : getFirstFocusable(panel);
  }

  private getButtonRadius(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Bonita') return '24px';
    return '16px';
  }

  private resolveColor(token: string): string {
    return this.viewTransitionService.resolveCssToken(token, `var(${token})`);
  }

  private getButtonColor(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Dock') {
      return this.resolveColor('--md-sys-color-primary');
    }
    if (style === 'Rail' || style === 'Bonita') {
      return this.resolveColor('--md-sys-color-primary-container');
    }
    return this.resolveColor('--md-sys-color-surface-container');
  }

  private getSurfaceColor(role: 'options' | 'appearance'): string {
    return this.resolveColor(
      role === 'options' ? '--md-sys-color-surface-container' : '--md-sys-color-surface-container-high'
    );
  }
}
