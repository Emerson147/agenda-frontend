import { TestBed } from '@angular/core/testing';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import { LayoutService } from '../../../core/services/layout.service';
import { DashboardStateService } from './dashboard-state.service';

describe('DashboardStateService', () => {
  let service: DashboardStateService;
  let layoutService: LayoutService;
  let focusSpy: jasmine.SpyObj<FocusGatewayPort>;

  beforeEach(() => {
    window.localStorage.removeItem('santuario:dashboard-prefs');
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');

    focusSpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'createTask',
      'startCycle',
      'completeCycle',
    ]);
    focusSpy.loadCachedTask.and.returnValue(null);

    TestBed.configureTestingModule({
      providers: [{ provide: FocusGatewayPort, useValue: focusSpy }],
    });

    layoutService = TestBed.inject(LayoutService);
    service = TestBed.inject(DashboardStateService);
  });

  afterEach(() => {
    window.localStorage.removeItem('santuario:dashboard-prefs');
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
  });

  it('recomputes period analytics dynamically when switching cycles', () => {
    const weekly = service.periodSnapshot();
    expect(weekly.periodo).toBe('semana');
    expect(weekly.studySeries.length).toBe(7);

    service.setCiclo('lunar');
    const lunar = service.periodSnapshot();
    expect(lunar.periodo).toBe('lunar');
    expect(lunar.studySeries.length).toBe(4);
    expect(lunar.harmonyCaption).not.toBe(weekly.harmonyCaption);
    expect(lunar.totalBlocks).toBeGreaterThan(weekly.totalBlocks);

    service.setCiclo('anual');
    expect(service.periodSnapshot().protectedHours).toBeGreaterThan(lunar.protectedHours);
  });

  it('adds, filters, toggles, removes tasks and computes minutes from LayoutService.focusMinutes', () => {
    layoutService.setFocusMinutes(45);
    const initialCount = service.tasks().length;

    expect(service.addTask('   ', 2)).toBeFalse();
    expect(service.addTask('Escribir documentación técnica', 3)).toBeTrue();
    expect(service.tasks().length).toBe(initialCount + 1);

    const added = service.tasks()[0];
    expect(added.pomodoros).toBe(3);

    service.setFilter('pending');
    expect(service.filteredTasks().every((t) => !t.completed)).toBeTrue();

    const minutesBefore = service.completedMinutesToday();
    service.toggleTask(added.id);
    expect(service.completedMinutesToday()).toBe(minutesBefore + 3 * 45);

    service.setFilter('completed');
    expect(service.filteredTasks().some((t) => t.id === added.id)).toBeTrue();

    service.removeTask(added.id);
    expect(service.tasks().some((t) => t.id === added.id)).toBeFalse();
  });

  it('updates rituals, live harmony score, and persists changes to localStorage', () => {
    const scoreBefore = service.periodSnapshot().harmonyScore;
    const completedBefore = service.completedRitualsToday();

    service.toggleRitualToday('ocaso');
    expect(service.completedRitualsToday()).toBe(completedBefore + 1);
    expect(service.periodSnapshot().harmonyScore).toBeGreaterThanOrEqual(scoreBefore);

    service.addTask('Persistencia verificada', 2);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: FocusGatewayPort, useValue: focusSpy }],
    });
    const restored = TestBed.inject(DashboardStateService);

    expect(restored.tasks().some((t) => t.title === 'Persistencia verificada')).toBeTrue();
    expect(restored.solarRituals().find((r) => r.id === 'ocaso')?.completedToday).toBeTrue();
  });
});
