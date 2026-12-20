import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthGatewayPort } from '../../../../core/ports/auth.gateway';
import { RegisterPageComponent } from './register-page.component';

describe('RegisterPageComponent (Minimalismo Zen)', () => {
  let component: RegisterPageComponent;
  let fixture: ComponentFixture<RegisterPageComponent>;
  let authGatewaySpy: jasmine.SpyObj<AuthGatewayPort>;
  let router: Router;
  let doc: Document;

  beforeEach(async () => {
    authGatewaySpy = jasmine.createSpyObj<AuthGatewayPort>('AuthGatewayPort', [
      'login',
      'register',
      'setToken',
      'logout',
      'isAuthenticated'
    ]);
    authGatewaySpy.isAuthenticated.and.returnValue(false);

    await TestBed.configureTestingModule({
      imports: [RegisterPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authGatewaySpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    doc = TestBed.inject(DOCUMENT);
    fixture.detectChanges();
  });

  afterEach(() => {
    doc.documentElement.classList.remove('dark', 'theme-transition', 'theme-transitioning');
    doc.documentElement.removeAttribute('data-theme');
  });

  it('renders 4 M3 text fields, link to /login, and hides initial errors', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('m3-text-field').length).toBe(4);
    expect(el.querySelector('a[m3-button]')?.getAttribute('href')).toBe('/login');
    expect(component.getFirstNameError()).toBeNull();
    expect(component.getPasswordError()).toBeNull();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('focuses first invalid input and shows field errors on empty submit', () => {
    const firstNameInput = fixture.nativeElement.querySelector('input[name="given-name"]') as HTMLInputElement;
    component.onSubmit();
    fixture.detectChanges();

    expect(authGatewaySpy.register).not.toHaveBeenCalled();
    expect(component.getFirstNameError()).toBe('Ingresa tu nombre.');
    expect(component.getLastNameError()).toBe('Ingresa tu apellido.');
    expect(component.getEmailError()).toBe('Ingresa tu correo electrónico.');
    expect(component.getPasswordError()).toBe('Elige una contraseña.');
    expect(doc.activeElement).toBe(firstNameInput);
  });

  it('registers user with combined full name and navigates to dashboard when token is returned', () => {
    authGatewaySpy.register.and.returnValue(of({ token: 'new-jwt' }));
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.registerForm.setValue({
      nombres: 'Sofía',
      apellidos: 'Navarro',
      email: 'sofia@sanctuary.dev',
      password: 'Password1!'
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(authGatewaySpy.register).toHaveBeenCalledWith({
      nombre: 'Sofía Navarro',
      email: 'sofia@sanctuary.dev',
      password: 'Password1!'
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('navigates to /login after registration when backend omits a session token', () => {
    authGatewaySpy.register.and.returnValue(of({ token: '' }));
    authGatewaySpy.isAuthenticated.and.returnValue(false);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.registerForm.setValue({
      nombres: 'Sofía',
      apellidos: 'Navarro',
      email: 'sofia@sanctuary.dev',
      password: 'Password1!'
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('surfaces accessible alert without clearing form inputs on registration error', () => {
    authGatewaySpy.register.and.returnValue(
      throwError(() => ({ error: { message: 'Email already registered.' } }))
    );

    component.registerForm.setValue({
      nombres: 'Sora',
      apellidos: 'Takahashi',
      email: 'sora@sanctuary.dev',
      password: 'Password1!'
    });
    component.onSubmit();
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alertEl?.textContent).toContain('Email already registered.');
    expect(component.registerForm.controls.email.value).toBe('sora@sanctuary.dev');
  });

  it('opens legal dialog cleanly in Top Layer', () => {
    expect(component.infoDialogOpen()).toBeFalse();
    component.openTopic('privacy');
    fixture.detectChanges();

    expect(component.infoDialogOpen()).toBeTrue();
    expect(fixture.nativeElement.querySelector('m3-dialog dialog')?.textContent).toContain('Privacidad');

    component.closeTopic();
    fixture.detectChanges();
    expect(component.infoDialogOpen()).toBeFalse();
  });

  it('reveals progressive M3 linear strength meter only once user enters password text', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('m3-linear-progress')).toBeNull();

    component.registerForm.controls.password.setValue('abc');
    fixture.detectChanges();
    expect(component.passwordStrength().label).toBe('Muy básica');
    expect(el.querySelector('m3-linear-progress')).not.toBeNull();
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('20');

    component.registerForm.controls.password.setValue('Password1!');
    fixture.detectChanges();
    expect(component.passwordStrength().label).toBe('Segura');
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('100');
  });

  it('shows clear duplicate account alert on 409 Conflict', () => {
    authGatewaySpy.register.and.returnValue(throwError(() => ({ status: 409 })));

    component.registerForm.setValue({
      nombres: 'Emerson',
      apellidos: 'Dev',
      email: 'emerson@test.com',
      password: 'Password1!'
    });
    component.onSubmit();
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alertEl?.textContent).toContain('Ya existe una cuenta registrada con este correo.');
  });

  it('trims whitespace around email and names before submitting registration', () => {
    authGatewaySpy.register.and.returnValue(of({ token: 'new-jwt' }));
    spyOn(router, 'navigate').and.resolveTo(true);

    component.registerForm.setValue({
      nombres: '  Sofía  ',
      apellidos: '  Navarro  ',
      email: '  sofia@sanctuary.dev  ',
      password: 'Password1!'
    });
    component.onSubmit();

    expect(authGatewaySpy.register).toHaveBeenCalledWith({
      nombre: 'Sofía Navarro',
      email: 'sofia@sanctuary.dev',
      password: 'Password1!'
    });
  });
});
