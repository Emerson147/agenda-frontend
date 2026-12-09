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
import { AuthGatewayPort, RegisterPayload } from '../../../../core/ports/auth.gateway';
import { ThemeService } from '../../../../core/theme/theme.service';
import {
  AUTH_HELP_CONTENT,
  AuthHelpContent,
  AuthHelpTopic
} from '../../data/auth-help.data';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3CardComponent,
  M3DialogComponent,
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
    M3CardComponent
  ],
  templateUrl: './register-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authGateway = inject(AuthGatewayPort);
  private readonly router = inject(Router);
  public readonly themeService = inject(ThemeService);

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

  getFirstNameError(): string | null {
    const control = this.registerForm.controls.nombres;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    return 'Please enter your first name.';
  }

  getLastNameError(): string | null {
    const control = this.registerForm.controls.apellidos;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    return 'Please enter your last name.';
  }

  getEmailError(): string | null {
    const control = this.registerForm.controls.email;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Please enter your email address.';
    }
    return 'Enter an email address in the format you@example.com.';
  }

  getPasswordError(): string | null {
    const control = this.registerForm.controls.password;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Please choose a password.';
    }
    return 'Use 8+ chars with uppercase, lowercase, number, and symbol.';
  }

  openTopic(topic: AuthHelpTopic): void {
    this.activeTopic.set(topic);
  }

  closeTopic(): void {
    this.activeTopic.set(null);
  }

  onSubmit(): void {
    this.submitAttempted.set(true);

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
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.message || 'Registration failed. Please try again.');
        this.isLoading.set(false);
      }
    });
  }
}
