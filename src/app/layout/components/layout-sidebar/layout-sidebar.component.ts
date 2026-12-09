import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  HostListener,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthGatewayPort } from '../../../core/ports/auth.gateway';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { AdaptiveLayoutService } from '../../../core/layout/adaptive-layout.service';
import {
  ContrastLevel,
  LayoutService,
  MotionScheme,
  NavigationStyle,
} from '../../../core/services/layout.service';
import { ViewTransitionService } from '../../../core/services/view-transition.service';
import {
  M3MenuComponent,
  M3MenuItemComponent,
  M3DividerComponent,
} from '../../../shared/ui';

export interface NavItem {
  readonly label: string;
  readonly icon: string;
  readonly path?: string;
  readonly exact?: boolean;
  readonly isSanctuary?: boolean;
}

type PendingFocusTarget = 'trigger' | 'menu' | 'appearance' | null;

@Component({
  selector: 'app-layout-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    M3MenuComponent,
    M3MenuItemComponent,
    M3DividerComponent,
  ],
  templateUrl: './layout-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutSidebarComponent {
  private readonly authService = inject(AuthGatewayPort);
  private readonly router = inject(Router);
  public readonly tareaService = inject(TareaEnfoqueService);
  public readonly layoutService = inject(LayoutService);
  public readonly adaptiveLayout = inject(AdaptiveLayoutService);
  private readonly viewTransitionService = inject(ViewTransitionService);

  private readonly optionsTrigger = viewChild<ElementRef<HTMLButtonElement>>('optionsTrigger');
  private readonly optionsCloseBtn = viewChild<ElementRef<HTMLButtonElement>>('optionsCloseBtn');
  private readonly appearanceBackBtn = viewChild<ElementRef<HTMLButtonElement>>('appearanceBackBtn');
  private readonly pendingFocus = signal<PendingFocusTarget>(null);

  readonly isOptionsOpen = signal(false);
  readonly isAppearanceOpen = signal(false);

  readonly navItems: ReadonlyArray<NavItem> = [
    { path: '/', icon: 'home', label: 'Dashboard', exact: true },
    { path: '/sanctuary', icon: 'timer', label: 'Sanctuary', isSanctuary: true },
    { icon: 'task_alt', label: 'Focus Intentions' },
    { icon: 'analytics', label: 'Metrics & Insights' },
    { icon: 'graphic_eq', label: 'Soundscapes' },
    { icon: 'event_note', label: 'Weekly Review' },
  ];

  readonly colors = this.layoutService.themePresets;

  readonly navStyles: ReadonlyArray<NavigationStyle> = ['Clásica', 'Bonita', 'Dock', 'Guapa', 'Tasks', 'Melon', 'Tunnel'];

  readonly contrastOptions: ReadonlyArray<{ id: ContrastLevel; label: string }> = [
    { id: 'standard', label: 'Estándar' },
    { id: 'medium', label: 'Medio' },
    { id: 'high', label: 'Alto' },
  ];

  readonly motionOptions: ReadonlyArray<{ id: MotionScheme; label: string }> = [
    { id: 'standard', label: 'Zen' },
    { id: 'expressive', label: 'Expressive' },
  ];

  constructor() {
    effect(() => {
      const target = this.pendingFocus();
      if (!target) return;

      const el =
        target === 'trigger'
          ? this.optionsTrigger()?.nativeElement
          : target === 'menu'
            ? this.optionsCloseBtn()?.nativeElement
            : this.appearanceBackBtn()?.nativeElement;

      if (el) {
        queueMicrotask(() => {
          el.focus();
          this.pendingFocus.set(null);
        });
      }
    });
  }

  get isDock(): boolean {
    return this.layoutService.effectiveNavigationStyle() === 'Dock';
  }

  get isTasksStyle(): boolean {
    return this.layoutService.effectiveNavigationStyle() === 'Tasks';
  }

  get hideIcons(): boolean {
    const style = this.layoutService.effectiveNavigationStyle();
    return style === 'Tunnel' || style === 'Bonita';
  }

  get hideDividers(): boolean {
    return this.layoutService.effectiveNavigationStyle() === 'Bonita';
  }

  get showLabels(): boolean {
    return this.layoutService.effectiveNavigationStyle() !== 'Tasks';
  }

  get sidebarContainerClass(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    const base = 'fixed start-0 top-0 h-screen flex flex-col transition-[width,padding,background-color] duration-m3-medium2 ease-m3-emphasized z-50 ';
    switch (style) {
      case 'Tasks':
        return base + 'w-24 bg-transparent py-4 px-2';
      case 'Bonita':
        return base + 'w-64 bg-transparent py-4 px-4';
      case 'Guapa':
      case 'Melon':
      case 'Tunnel':
        return base + 'w-64 bg-transparent py-4';
      case 'Clásica':
      default:
        return base + 'w-64 bg-surface/85 backdrop-blur-xl border-e border-outline-sub shadow-m3-level3';
    }
  }

  get headerClass(): string {
    const style = this.layoutService.effectiveNavigationStyle();

    if (style === 'Bonita') {
      return 'hidden';
    }

    const base = 'flex items-center shrink-0 transition-[height,padding] m3-transition-emphasized ';
    switch (style) {
      case 'Tasks':
        return base + 'h-16 justify-center w-full';
      case 'Guapa':
        return base + 'h-20 px-4';
      default:
        return base + 'h-20 px-6 border-b border-outline-sub';
    }
  }

  get navContainerClass(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    let base = 'flex-1 overflow-y-auto overflow-x-hidden flex flex-col transition-[padding,gap] m3-transition-emphasized ';

    if (style === 'Guapa' || style === 'Tasks') {
      base += 'scrollbar-none ';
    } else {
      base += 'm3-scrollbar ';
    }

    switch (style) {
      case 'Bonita':
        return base + 'py-4 gap-3 justify-center';
      case 'Tasks':
        return base + 'py-6 gap-4 items-center';
      case 'Guapa':
      case 'Melon':
        return base + 'py-4 gap-1 px-4';
      case 'Tunnel':
        return base + 'py-4 gap-2 px-6';
      default:
        return base + 'py-4 gap-2 px-3';
    }
  }

  get footerClass(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    const base = 'relative transition-[padding] m3-transition-emphasized ';
    switch (style) {
      case 'Tasks':
        return base + 'flex justify-center p-0 pb-4';
      case 'Bonita':
      case 'Guapa':
        return base + 'px-0';
      default:
        return base + 'p-4 border-t border-outline-sub';
    }
  }

  getDockItemClass(isActive: boolean): string {
    return isActive
      ? 'w-20 bg-primary text-on-primary'
      : 'w-12 hover:w-16 text-muted hover:bg-surface-highest hover:text-main';
  }

  getItemClass(isActive: boolean): string {
    const style = this.layoutService.effectiveNavigationStyle();
    const base = 'group state-layer focus-ring-m3 relative flex items-center transition-[width,padding,background-color,color,box-shadow] m3-transition-emphasized cursor-pointer font-medium select-none overflow-hidden ';

    let shapeAndLayout = '';
    let activeState = '';
    let inactiveState = 'text-muted hover:text-main ';

    switch (style) {
      case 'Tasks':
        shapeAndLayout = 'justify-center h-12 rounded-2xl text-sm ';
        activeState = 'bg-primary text-on-primary shadow-m3-level2 w-16 ';
        inactiveState += 'w-12 hover:w-16 bg-surface-low shadow-m3-level1 ';
        break;
      case 'Bonita':
        shapeAndLayout = 'py-2.5 rounded-full w-fit text-sm justify-center ';
        activeState = 'bg-surface-highest text-main shadow-m3-level1 px-8 ';
        inactiveState += 'px-5 hover:px-8 bg-surface-low ';
        break;
      case 'Guapa':
        shapeAndLayout = 'gap-3 py-3 rounded-2xl w-full text-sm ';
        activeState = 'text-primary font-bold px-6 bg-primary-box/40 ';
        inactiveState += 'px-4 hover:px-6 hover:bg-surface-low ';
        break;
      case 'Melon':
        shapeAndLayout = 'gap-3 py-3 rounded-xl w-full text-sm ';
        activeState = 'bg-surface-high text-primary font-bold shadow-m3-level1 px-6 ';
        inactiveState += 'px-4 hover:px-6 hover:bg-surface-low ';
        break;
      case 'Tunnel':
        shapeAndLayout = 'gap-3 py-2 w-full justify-start text-base ';
        activeState = 'text-primary font-bold px-4 ';
        inactiveState += 'px-2 hover:px-4 ';
        break;
      case 'Clásica':
      default:
        shapeAndLayout = 'gap-3 h-14 rounded-full w-full text-sm ';
        activeState = 'bg-sec-box text-on-sec-box font-semibold px-6 ';
        inactiveState += 'px-4 hover:px-6 ';
        break;
    }

    return base + shapeAndLayout + (isActive ? activeState : inactiveState);
  }

  private getButtonRadius(): string {
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Dock') return '20px';
    if (style === 'Bonita') return '24px';
    return '16px';
  }

  private resolveCssToken(token: string, fallback: string): string {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return fallback;
    }
    return window.getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  }

  private getButtonColor(): string {
    const isDock = this.layoutService.effectiveNavigationStyle() === 'Dock';
    return isDock
      ? this.resolveCssToken('--md-sys-color-primary', 'var(--md-sys-color-primary)')
      : this.resolveCssToken('--md-sys-color-surface-container-low', 'var(--md-sys-color-surface-container-low)');
  }

  private getSurfaceColor(role: 'menu' | 'appearance'): string {
    return role === 'menu'
      ? this.resolveCssToken('--md-sys-color-surface-container', 'var(--md-sys-color-surface-container)')
      : this.resolveCssToken('--md-sys-color-surface-container-high', 'var(--md-sys-color-surface-container-high)');
  }

  toggleOptionsMenu(): void {
    if (this.isOptionsOpen()) {
      this.closeOptionsMenu();
      return;
    }

    this.pendingFocus.set('menu');
    this.viewTransitionService.startContainerTransform({
      action: () => this.isOptionsOpen.set(true),
      transitionName: 'options-container',
      direction: 'open',
      borderRadiusPair: [this.getButtonRadius(), '28px'],
      backgroundColorPair: [this.getButtonColor(), this.getSurfaceColor('menu')],
    });
  }

  openAppearance(): void {
    this.pendingFocus.set('appearance');
    this.viewTransitionService.startContainerTransform({
      action: () => this.isAppearanceOpen.set(true),
      transitionName: 'options-container',
      direction: 'morph',
      borderRadiusPair: ['28px', '32px'],
      backgroundColorPair: [this.getSurfaceColor('menu'), this.getSurfaceColor('appearance')],
    });
  }

  closeAppearance(): void {
    this.pendingFocus.set('menu');
    this.viewTransitionService.startContainerTransform({
      action: () => this.isAppearanceOpen.set(false),
      transitionName: 'options-container',
      direction: 'morph',
      borderRadiusPair: ['32px', '28px'],
      backgroundColorPair: [this.getSurfaceColor('appearance'), this.getSurfaceColor('menu')],
    });
  }

  closeOptionsMenu(): void {
    if (!this.isOptionsOpen()) return;
    const isApp = this.isAppearanceOpen();

    this.pendingFocus.set('trigger');
    this.viewTransitionService.startContainerTransform({
      action: () => {
        this.isOptionsOpen.set(false);
        this.isAppearanceOpen.set(false);
      },
      transitionName: 'options-container',
      direction: 'close',
      borderRadiusPair: [isApp ? '32px' : '28px', this.getButtonRadius()],
      backgroundColorPair: [
        this.getSurfaceColor(isApp ? 'appearance' : 'menu'),
        this.getButtonColor()
      ],
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeOptionsMenu();
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
