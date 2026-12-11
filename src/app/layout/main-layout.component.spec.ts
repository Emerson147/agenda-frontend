import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdaptiveLayoutService } from '../core/layout/adaptive-layout.service';
import { AuthGatewayPort } from '../core/ports/auth.gateway';
import { FocusGatewayPort } from '../core/ports/focus.gateway';
import { LayoutService } from '../core/services/layout.service';
import { MainLayoutComponent } from './main-layout.component';

describe('MainLayoutComponent', () => {
  let fixture: ComponentFixture<MainLayoutComponent>;
  let component: MainLayoutComponent;
  let layoutService: LayoutService;
  let adaptiveLayout: AdaptiveLayoutService;

  beforeEach(async () => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
    const authSpy = jasmine.createSpyObj<AuthGatewayPort>('AuthGatewayPort', [
      'login',
      'register',
      'setToken',
      'logout',
      'isAuthenticated',
    ]);
    const focusSpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'createTask',
      'startCycle',
      'completeCycle',
    ]);
    focusSpy.loadCachedTask.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent],
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authSpy },
        { provide: FocusGatewayPort, useValue: focusSpy },
      ],
    }).compileComponents();

    adaptiveLayout = TestBed.inject(AdaptiveLayoutService);
    adaptiveLayout.windowWidth.set(1280);
    layoutService = TestBed.inject(LayoutService);

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('adjusts main horizontal offset to active navigation style', () => {
    layoutService.setNavigationStyle('Dock');
    expect(component.mainPaddingClass()).toBe('ps-0');

    layoutService.setNavigationStyle('Rail');
    expect(component.mainPaddingClass()).toBe('ps-24');

    layoutService.setNavigationStyle('Clásica');
    expect(component.mainPaddingClass()).toBe('ps-64');

    layoutService.setNavigationStyle('Bonita');
    expect(component.mainPaddingClass()).toBe('ps-68');
  });

  it('reserves bottom clearance on route-stage only when Dock mode is active', () => {
    const stage = (fixture.nativeElement as HTMLElement).querySelector('#route-stage');

    layoutService.setNavigationStyle('Dock');
    fixture.detectChanges();
    expect(stage?.classList.contains('pb-28')).toBeTrue();

    layoutService.setNavigationStyle('Rail');
    fixture.detectChanges();
    expect(stage?.classList.contains('pb-28')).toBeFalse();
  });

  it('opens Preferencias de sesión dialog and updates LayoutService timer values', () => {
    component.openSettings();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('m3-dialog dialog');
    expect(component.isSettingsOpen()).toBeTrue();
    expect(dialog?.textContent).toContain('Preferencias de sesión');

    component.onDurationChange('focus', ['45']);
    expect(layoutService.focusMinutes()).toBe(45);
  });
});
