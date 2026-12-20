import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { AdaptiveLayoutService } from '../../../../core/layout/adaptive-layout.service';
import {
  ContrastLevel,
  LayoutService,
  MotionScheme,
  NavigationStyle,
} from '../../../../core/services/layout.service';
import { M3ButtonGroupComponent, M3ButtonGroupOption } from '../../../../shared/ui';

@Component({
  selector: 'app-sidebar-appearance-panel',
  standalone: true,
  imports: [M3ButtonGroupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col gap-5',
  },
  template: `
    @if (showHeader()) {
      <!-- Cabecera -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="back.emit()"
            aria-label="Volver a opciones"
            class="state-layer focus-ring-m3 touch-target-48 relative w-9 h-9 flex items-center justify-center rounded-full text-muted hover:text-main transition-colors cursor-pointer">
            <span class="material-symbols-rounded text-[20px] z-10 pointer-events-none" aria-hidden="true">arrow_back</span>
          </button>
          <span class="vt-title-appearance font-serif text-title-lg font-medium text-main">
            Apariencia
          </span>
        </div>

        <button
          type="button"
          (click)="closePanel.emit()"
          aria-label="Cerrar opciones"
          class="state-layer focus-ring-m3 touch-target-48 relative w-9 h-9 flex items-center justify-center rounded-full text-muted hover:text-main transition-colors cursor-pointer">
          <span class="material-symbols-rounded text-lg z-10 pointer-events-none" aria-hidden="true">close</span>
        </button>
      </div>
    }

    <!-- 1. Tema con View Transition radial desde puntero -->
    <div class="relative flex p-1 bg-surface-highest rounded-2xl h-12 select-none overflow-hidden">
      <div
        class="absolute start-1 top-1 bottom-1 w-[calc(50%-4px)] bg-surface rounded-xl shadow-m3-level1 transition-transform duration-m3-short4 ease-m3-spring-fast-spatial"
        [class.translate-x-0]="!layoutService.isDarkMode()"
        [class.ltr:translate-x-full]="layoutService.isDarkMode()"
        [class.rtl:-translate-x-full]="layoutService.isDarkMode()">
      </div>

      <button
        type="button"
        (click)="layoutService.setDarkMode(false, $event)"
        [attr.aria-pressed]="!layoutService.isDarkMode()"
        aria-label="Modo claro"
        class="focus-ring-m3 relative z-10 flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-medium transition-colors m3-transition-fast cursor-pointer"
        [class.text-main]="!layoutService.isDarkMode()"
        [class.text-muted]="layoutService.isDarkMode()">
        <span
          class="material-symbols-rounded text-[20px] transition-transform m3-transition-emphasized"
          [class.rotate-90]="layoutService.isDarkMode()"
          [class.icon-filled]="!layoutService.isDarkMode()"
          aria-hidden="true">
          light_mode
        </span>
        Claro
      </button>

      <button
        type="button"
        (click)="layoutService.setDarkMode(true, $event)"
        [attr.aria-pressed]="layoutService.isDarkMode()"
        aria-label="Modo oscuro"
        class="focus-ring-m3 relative z-10 flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-medium transition-colors m3-transition-fast cursor-pointer"
        [class.text-main]="layoutService.isDarkMode()"
        [class.text-muted]="!layoutService.isDarkMode()">
        <span
          class="material-symbols-rounded text-[20px] transition-transform m3-transition-emphasized"
          [class.-rotate-12]="!layoutService.isDarkMode()"
          [class.icon-filled]="layoutService.isDarkMode()"
          aria-hidden="true">
          dark_mode
        </span>
        Oscuro
      </button>
    </div>

    <!-- 2. Paleta cromática -->
    <div class="flex flex-col gap-2.5">
      <div class="flex items-center justify-between gap-2 ms-1">
        <span class="text-[13px] font-medium text-muted">Paleta de color</span>
        <span class="text-[13px] font-medium text-main truncate">{{ activeThemeLabel() }}</span>
      </div>
      <div class="grid grid-cols-5 gap-3 py-1">
        @for (color of colors; track color.id) {
          <button
            type="button"
            (click)="layoutService.setThemeColor(color.id)"
            [attr.aria-label]="'Paleta ' + color.label"
            [attr.aria-pressed]="layoutService.themeColor() === color.id"
            [title]="color.label"
            class="m3-color-swatch focus-ring-m3 touch-target-48 relative w-11 h-11 flex items-center justify-center mx-auto cursor-pointer"
            [class.is-selected]="layoutService.themeColor() === color.id"
            [style.background]="color.previewBg">
            <span
              class="m3-color-swatch-check material-symbols-rounded relative z-10 text-[19px] leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)] pointer-events-none select-none"
              aria-hidden="true">
              check
            </span>
          </button>
        }
      </div>
    </div>

    <!-- 3. Navegación (M3 Connected Button Group de 3 estilos) -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2 ms-1">
        <span class="text-[13px] font-medium text-muted">Navegación</span>
        @if (adaptiveHint(); as hint) {
          <span class="text-[12.5px] font-medium text-tertiary">{{ hint }}</span>
        }
      </div>
      <m3-button-group
        class="block w-full"
        variant="connected"
        size="sm"
        customClass="w-full [&>.m3-btn]:flex-1 [&>.m3-btn]:!px-2.5 [&>.m3-btn]:min-w-0"
        ariaLabel="Estilo de navegación"
        [options]="navStyleOptions()"
        [value]="[layoutService.effectiveNavigationStyle()]"
        (selectionChange)="onNavigationStyleSelect($event)" />
    </div>

    <!-- 4. Contraste (M3 Connected Button Group) -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2 ms-1">
        <span class="text-[13px] font-medium text-muted">Contraste</span>
        <span class="text-[12px] text-muted truncate">{{ contrastHint() }}</span>
      </div>
      <m3-button-group
        class="block w-full"
        variant="connected"
        size="sm"
        customClass="w-full [&>.m3-btn]:flex-1 [&>.m3-btn]:!px-2.5 [&>.m3-btn]:min-w-0"
        ariaLabel="Nivel de contraste"
        [options]="contrastOptions"
        [value]="[layoutService.contrastLevel()]"
        (selectionChange)="onContrastSelect($event)" />
    </div>

    <!-- 5. Movimiento (M3 Connected Button Group) -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2 ms-1">
        <span class="text-[13px] font-medium text-muted">Movimiento</span>
        <span class="text-[12px] text-muted truncate">{{ motionHint() }}</span>
      </div>
      <m3-button-group
        class="block w-full"
        variant="connected"
        size="sm"
        customClass="w-full [&>.m3-btn]:flex-1 [&>.m3-btn]:!px-2.5 [&>.m3-btn]:min-w-0"
        ariaLabel="Esquema de movimiento"
        [options]="motionOptions"
        [value]="[layoutService.motionScheme()]"
        (selectionChange)="onMotionSelect($event)" />
    </div>
  `,
})
export class SidebarAppearancePanelComponent {
  readonly layoutService = inject(LayoutService);
  private readonly adaptiveLayout = inject(AdaptiveLayoutService);

  readonly showHeader = input<boolean>(true);
  readonly back = output<void>();
  readonly closePanel = output<void>();

  readonly colors = this.layoutService.themePresets;

  readonly navStyleOptions = computed<M3ButtonGroupOption[]>(() => {
    const isCompact = this.adaptiveLayout.isCompact();
    const isMedium = this.adaptiveLayout.isMedium();
    return [
      { id: 'Clásica', label: 'Clásica', disabled: isCompact },
      { id: 'Bonita', label: 'Bonita', disabled: isCompact || isMedium },
      { id: 'Dock', label: 'Dock' },
    ];
  });

  readonly contrastOptions: M3ButtonGroupOption[] = [
    { id: 'standard', label: 'Estándar' },
    { id: 'medium', label: 'Medio' },
    { id: 'high', label: 'Alto' },
  ];

  readonly motionOptions: M3ButtonGroupOption[] = [
    { id: 'standard', label: 'Zen' },
    { id: 'expressive', label: 'Expressive' },
  ];

  readonly activeThemeLabel = computed(() => {
    const activeId = this.layoutService.themeColor();
    return this.colors.find((c) => c.id === activeId)?.label ?? '';
  });

  readonly contrastHint = computed(() => {
    const level = this.layoutService.contrastLevel();
    if (level === 'high') return 'Máxima legibilidad';
    if (level === 'medium') return 'Bordes y textos reforzados';
    return 'Balance editorial';
  });

  readonly motionHint = computed(() =>
    this.layoutService.motionScheme() === 'standard'
      ? 'Transiciones serenas y mínimas'
      : 'Resortes elásticos y morphs fluidos'
  );

  readonly adaptiveHint = computed<string | null>(() => {
    if (this.adaptiveLayout.isCompact()) {
      return 'Dock activo (< 600dp)';
    }
    if (this.adaptiveLayout.isMedium()) {
      if (this.layoutService.navigationStyle() === 'Bonita') {
        return 'Adaptado a barra compacta';
      }
      if (this.layoutService.effectiveNavigationStyle() === 'Clásica') {
        return 'Barra compacta en tablet';
      }
      return null;
    }
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Clásica') {
      return 'Ctrl+B para contraer';
    }
    if (style === 'Bonita') {
      return 'Flotante sin marco';
    }
    return null;
  });

  onNavigationStyleSelect(ids: string[]): void {
    const chosen = ids[0] as NavigationStyle | undefined;
    if (chosen) {
      this.layoutService.setNavigationStyle(chosen);
    }
  }

  onContrastSelect(ids: string[]): void {
    const chosen = ids[0] as ContrastLevel | undefined;
    if (chosen) {
      this.layoutService.setContrastLevel(chosen);
    }
  }

  onMotionSelect(ids: string[]): void {
    const chosen = ids[0] as MotionScheme | undefined;
    if (chosen) {
      this.layoutService.setMotionScheme(chosen);
    }
  }
}
