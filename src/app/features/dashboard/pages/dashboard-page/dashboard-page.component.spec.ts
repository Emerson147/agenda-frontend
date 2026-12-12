import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent (M3 Expressive Operational Bento)', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let component: DashboardPageComponent;
  let router: Router;
  let focusSpy: jasmine.SpyObj<FocusGatewayPort>;

  beforeEach(async () => {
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

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: FocusGatewayPort, useValue: focusSpy },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    window.localStorage.removeItem('santuario:dashboard-prefs');
  });

  it('renders clean heading hierarchy and zero wireframe placeholder slots', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')).not.toBeNull();
    expect(el.querySelectorAll('h2').length).toBeGreaterThanOrEqual(2);
    expect(el.textContent).toContain('Foco de hoy');
    expect(el.textContent).toContain('Armonía circadiana');
    expect(el.textContent).not.toContain('Slot 4');
    expect(el.textContent).not.toContain('Sello Washi');
  });

  it('reactively updates harmony caption when switching period selector', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Equilibrio semanal');

    component.onCicloChange(['lunar']);
    fixture.detectChanges();
    expect(el.textContent).toContain('últimos 28 días');

    component.onCicloChange(['anual']);
    fixture.detectChanges();
    expect(el.textContent).toContain('Panorama anual');
  });

  it('adds tasks from the focus planner and launches tasks into Sanctuary', () => {
    const created: TareaEnfoque = {
      id: 'srv-1',
      practicanteId: 'practicante-1',
      titulo: 'Preparar arquitectura del tablero',
      pomodorosEstimados: 2,
      pomodorosCompletados: 0,
      completada: false,
    };
    focusSpy.createTask.and.returnValue(of(created));
    const navSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.onAddTask({ title: 'Preparar arquitectura del tablero', pomodoros: 2 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Preparar arquitectura del tablero');

    component.onLaunchTask(component.state.tasks()[0]);
    expect(focusSpy.createTask).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/sanctuary']);
  });

  it('shows neutral Spanish snackbar feedback if launching focus session fails', () => {
    focusSpy.createTask.and.returnValue(throwError(() => new Error('network error')));

    component.onLaunchTask(component.state.tasks()[0]);
    fixture.detectChanges();

    expect(component.snackbarOpen()).toBeTrue();
    expect(component.snackbarMessage()).toContain('Intenta nuevamente');
  });
});
