import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RouteTransitionCoordinator } from '../../../../app.config';
import {
  DialogTransformHandle,
  StageOverlayService,
} from '../../../../core/dialog/stage-overlay.service';
import { AuthGatewayPort, LoginCredentials } from '../../../../core/ports/auth.gateway';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { ThemeService } from '../../../../core/theme/theme.service';
import { extractApiErrorMessage } from '../../../../core/utils/api-error.util';
import {
  AUTH_HELP_CONTENT,
  AuthHelpContent,
  AuthHelpTopic
} from '../../data/auth-help.data';
import {
  EMAIL_INVALID_MESSAGE,
  EMAIL_REQUIRED_MESSAGE,
  resolveFieldError
} from '../../utils/auth-validation';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3CardComponent,
  M3DialogComponent,
  M3SwitchComponent,
  M3TextFieldComponent
} from '../../../../shared/ui';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterModule,
    M3ButtonComponent,
    M3ButtonAnchorComponent,
    M3TextFieldComponent,
    M3DialogComponent,
    M3CardComponent,
    M3SwitchComponent
  ],
  templateUrl: './login-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authGateway = inject(AuthGatewayPort);
  private readonly profileService = inject(PracticanteProfileService);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly routeTransitions = inject(RouteTransitionCoordinator, { optional: true });
  public readonly themeService = inject(ThemeService);
  private infoDialogHandle: DialogTransformHandle | null = null;
  readonly animateEntrance = !(this.routeTransitions?.consumeAuthSwapFlag() ?? false);

  private readonly emailField = viewChild<M3TextFieldComponent>('emailField');
  private readonly passwordField = viewChild<M3TextFieldComponent>('passwordField');

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  readonly isLoading = signal(false);
  readonly errorMessage = signal('');
  readonly submitAttempted = signal(false);
  readonly rememberMe = signal(true);
  readonly activeTopic = signal<AuthHelpTopic | null>(null);
  readonly infoDialogOpen = computed(() => this.activeTopic() !== null);
  readonly activeTopicContent = computed<AuthHelpContent>(() => {
    const topic = this.activeTopic();
    return topic ? AUTH_HELP_CONTENT[topic] : AUTH_HELP_CONTENT.help;
  });

  getEmailError(): string | null {
    return resolveFieldError(
      this.loginForm.controls.email,
      this.submitAttempted(),
      EMAIL_REQUIRED_MESSAGE,
      EMAIL_INVALID_MESSAGE
    );
  }

  getPasswordError(): string | null {
    return resolveFieldError(
      this.loginForm.controls.password,
      this.submitAttempted(),
      'Ingresa tu contraseña.'
    );
  }

  openTopic(topic: AuthHelpTopic, trigger?: Event | HTMLElement | null): void {
    this.infoDialogHandle = this.stageOverlay.openDialogFromTrigger(() => {
      this.activeTopic.set(topic);
    }, trigger);
  }

  closeTopic(): void {
    if (!this.infoDialogOpen()) return;
    const handle = this.infoDialogHandle;
    this.infoDialogHandle = null;
    this.stageOverlay.closeDialogToTrigger(handle, () => {
      this.activeTopic.set(null);
    });
  }

  onSubmit(): void {
    this.submitAttempted.set(true);

    const rawEmail = this.loginForm.controls.email.value;
    const trimmedEmail = rawEmail.trim();
    if (trimmedEmail !== rawEmail) {
      this.loginForm.controls.email.setValue(trimmedEmail);
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      if (this.loginForm.controls.email.invalid) {
        this.emailField()?.focus();
      } else {
        this.passwordField()?.focus();
      }
      return;
    }

    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    const credentials: LoginCredentials = this.loginForm.getRawValue();
    const request$ = this.rememberMe()
      ? this.authGateway.login(credentials)
      : this.authGateway.login(credentials, false);

    request$.subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response?.practicante) {
          this.profileService.setProfile(response.practicante);
        } else {
          this.profileService.loadProfile().subscribe();
        }
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.isLoading.set(false);
        if (err?.status === 401) {
          this.errorMessage.set('Correo o contraseña incorrectos. Verifica tus datos.');
        } else if (err?.status === 0) {
          this.errorMessage.set('No se pudo conectar con el servidor. Verifica que la API esté activa.');
        } else {
          this.errorMessage.set(
            extractApiErrorMessage(err, 'Credenciales inválidas o error de conexión. Inténtalo nuevamente.')
          );
        }
      }
    });
  }
}
