import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthGatewayPort } from '../../../../core/ports/auth.gateway';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent (M3 Expressive)', () => {
  let fixture: ComponentFixture<LoginPageComponent>;
  let component: LoginPageComponent;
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
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authGatewaySpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    doc = TestBed.inject(DOCUMENT);
    fixture.detectChanges();
  });

  afterEach(() => {
    doc.documentElement.classList.remove('dark', 'theme-transition', 'theme-transitioning');
    doc.documentElement.removeAttribute('data-theme');
  });

  it('renders M3 inputs, submit button, and semantic link to /register without initial errors', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('m3-text-field').length).toBe(2);
    expect(el.querySelector('a[m3-button]')?.getAttribute('href')).toBe('/register');
    expect(component.getEmailError()).toBeNull();
    expect(component.getPasswordError()).toBeNull();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('focuses invalid email field and surfaces validation error on empty submit', () => {
    const emailInput = fixture.nativeElement.querySelector('input[type="email"]') as HTMLInputElement;
    component.onSubmit();
    fixture.detectChanges();

    expect(authGatewaySpy.login).not.toHaveBeenCalled();
    expect(component.getEmailError()).toBe('Ingresa tu correo electrónico.');
    expect(component.getPasswordError()).toBe('Ingresa tu contraseña.');
    expect(doc.activeElement).toBe(emailInput);
  });

  it('submits valid credentials via AuthGatewayPort and navigates to root', () => {
    authGatewaySpy.login.and.returnValue(of({ token: 'jwt-ok' }));
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.loginForm.setValue({
      email: 'zen@sanctuary.dev',
      password: 'Password1!'
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(authGatewaySpy.login).toHaveBeenCalledWith({
      email: 'zen@sanctuary.dev',
      password: 'Password1!'
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('renders an accessible alert card when authentication fails without wiping typed values', () => {
    authGatewaySpy.login.and.returnValue(throwError(() => new Error('401')));

    component.loginForm.setValue({
      email: 'zen@sanctuary.dev',
      password: 'wrong'
    });
    component.onSubmit();
    fixture.detectChanges();

    const alertEl = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alertEl?.textContent).toContain('Credenciales inválidas o error de conexión');
    expect(component.loginForm.controls.email.value).toBe('zen@sanctuary.dev');
  });

  it('opens the recovery info dialog cleanly in Top Layer', () => {
    expect(component.infoDialogOpen()).toBeFalse();

    component.openTopic('forgot');
    fixture.detectChanges();

    expect(component.infoDialogOpen()).toBeTrue();
    const dialog = fixture.nativeElement.querySelector('m3-dialog dialog') as HTMLDialogElement | null;
    expect(dialog?.textContent).toContain('Recuperación de cuenta');

    component.closeTopic();
    fixture.detectChanges();
    expect(component.infoDialogOpen()).toBeFalse();
  });

  it('passes rememberMe=false when user disables persistent session switch', () => {
    authGatewaySpy.login.and.returnValue(of({ token: 'sess-jwt' }));
    spyOn(router, 'navigate').and.resolveTo(true);

    component.rememberMe.set(false);
    component.loginForm.setValue({
      email: 'zen@sanctuary.dev',
      password: 'Password1!'
    });
    component.onSubmit();

    expect(authGatewaySpy.login).toHaveBeenCalledWith(
      { email: 'zen@sanctuary.dev', password: 'Password1!' },
      false
    );
  });

  it('trims accidental whitespace around email before validating and binds clickable label to switch', () => {
    authGatewaySpy.login.and.returnValue(of({ token: 'jwt-ok' }));
    spyOn(router, 'navigate').and.resolveTo(true);

    component.loginForm.setValue({
      email: '  zen@sanctuary.dev  ',
      password: 'Password1!'
    });
    component.onSubmit();

    expect(authGatewaySpy.login).toHaveBeenCalledWith({
      email: 'zen@sanctuary.dev',
      password: 'Password1!'
    });

    const rememberLabel = fixture.nativeElement.querySelector('label[for="login-remember-switch"]');
    const rememberSwitch = fixture.nativeElement.querySelector('#login-remember-switch');
    expect(rememberLabel).not.toBeNull();
    expect(rememberSwitch).not.toBeNull();
  });
});
