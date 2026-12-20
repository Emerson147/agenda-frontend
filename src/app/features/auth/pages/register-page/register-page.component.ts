import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RouteTransitionCoordinator } from '../../../../app.config';
import {
  DialogTransformHandle,
  StageOverlayService,
} from '../../../../core/dialog/stage-overlay.service';
import { AuthGatewayPort, RegisterPayload } from '../../../../core/ports/auth.gateway';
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
  evaluatePasswordStrength,
  resolveFieldError
} from '../../utils/auth-validation';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3CardComponent,
  M3DialogComponent,
  M3LinearProgressComponent,
  M3TextFieldComponent
} from '../../../../shared/ui';

const PASSWORD_PATTERN = '^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=_!]).{8,}$';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterModule,
    M3ButtonComponent,
    M3ButtonAnchorComponent,
    M3TextFieldComponent,
    M3DialogComponent,
    M3CardComponent,
    M3LinearProgressComponent
  ],
  templateUrl: './register-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authGateway = inject(AuthGatewayPort);
  private readonly profileService = inject(PracticanteProfileService);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly routeTransitions = inject(RouteTransitionCoordinator, { optional: true });
  public readonly themeService = inject(ThemeService);
  private infoDialogHandle: DialogTransformHandle | null = null;
  readonly animateEntrance = !(this.routeTransitions?.consumeAuthSwapFlag() ?? false);

  private readonly firstNameField = viewChild<M3TextFieldComponent>('firstNameField');
  private readonly lastNameField = viewChild<M3TextFieldComponent>('lastNameField');
  private readonly emailField = viewChild<M3TextFieldComponent>('emailField');
  private readonly passwordField = viewChild<M3TextFieldComponent>('passwordField');

  readonly registerForm = this.fb.nonNullable.group({
    nombres: ['', Validators.required],
    apellidos: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]]
  });

  readonly isLoading = signal(false);
  readonly errorMessage = signal('');
  readonly submitAttempted = signal(false);
  readonly activeTopic = signal<AuthHelpTopic | null>(null);
  readonly infoDialogOpen = computed(() => this.activeTopic() !== null);
  readonly activeTopicContent = computed<AuthHelpContent>(() => {
    const topic = this.activeTopic();
    return topic ? AUTH_HELP_CONTENT[topic] : AUTH_HELP_CONTENT.help;
  });
  private readonly passwordValue = toSignal(
    this.registerForm.controls.password.valueChanges,
    { initialValue: this.registerForm.controls.password.value }
  );
  readonly passwordStrength = computed(() => evaluatePasswordStrength(this.passwordValue()));

  getFirstNameError(): string | null {
    return resolveFieldError(
      this.registerForm.controls.nombres,
      this.submitAttempted(),
      'Ingresa tu nombre.'
    );
  }

  getLastNameError(): string | null {
    return resolveFieldError(
      this.registerForm.controls.apellidos,
      this.submitAttempted(),
      'Ingresa tu apellido.'
    );
  }

  getEmailError(): string | null {
    return resolveFieldError(
      this.registerForm.controls.email,
      this.submitAttempted(),
      EMAIL_REQUIRED_MESSAGE,
      EMAIL_INVALID_MESSAGE
    );
  }

  getPasswordError(): string | null {
    return resolveFieldError(
      this.registerForm.controls.password,
      this.submitAttempted(),
      'Elige una contraseña.',
      'Usa 8+ caracteres con mayúscula, minúscula, número y símbolo (@#$%^&+=_!).'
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

    const rawEmail = this.registerForm.controls.email.value;
    const trimmedEmail = rawEmail.trim();
    if (trimmedEmail !== rawEmail) {
      this.registerForm.controls.email.setValue(trimmedEmail);
    }

    const rawFirst = this.registerForm.controls.nombres.value;
    const trimmedFirst = rawFirst.trim();
    if (trimmedFirst !== rawFirst) {
      this.registerForm.controls.nombres.setValue(trimmedFirst);
    }

    const rawLast = this.registerForm.controls.apellidos.value;
    const trimmedLast = rawLast.trim();
    if (trimmedLast !== rawLast) {
      this.registerForm.controls.apellidos.setValue(trimmedLast);
    }

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      if (this.registerForm.controls.nombres.invalid) {
        this.firstNameField()?.focus();
      } else if (this.registerForm.controls.apellidos.invalid) {
        this.lastNameField()?.focus();
      } else if (this.registerForm.controls.email.invalid) {
        this.emailField()?.focus();
      } else {
        this.passwordField()?.focus();
      }
      return;
    }

    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    const formValues = this.registerForm.getRawValue();
    const payload: RegisterPayload = {
      nombre: `${formValues.nombres.trim()} ${formValues.apellidos.trim()}`,
      email: formValues.email,
      password: formValues.password
    };

    this.authGateway.register(payload).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        // Enter dashboard directly when registration returns a session token.
        if (response?.token || this.authGateway.isAuthenticated()) {
          if (response?.practicante) {
            this.profileService.setProfile(response.practicante);
          } else {
            this.profileService.loadProfile().subscribe();
          }
          this.router.navigate(['/']);
          return;
        }
        this.router.navigate(['/login']);
      },
      error: (err) => {
        if (err?.status === 409) {
          this.errorMessage.set('Ya existe una cuenta registrada con este correo.');
        } else if (err?.status === 0) {
          this.errorMessage.set('No se pudo conectar con el servidor. Verifica que la API esté activa.');
        } else {
          this.errorMessage.set(
            extractApiErrorMessage(err, 'No se pudo completar el registro. Inténtalo nuevamente.')
          );
        }
        this.isLoading.set(false);
      }
    });
  }
}
