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
import { AuthGatewayPort, LoginCredentials } from '../../../../core/ports/auth.gateway';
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
    M3CardComponent
  ],
  templateUrl: './login-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authGateway = inject(AuthGatewayPort);
  private readonly router = inject(Router);
  public readonly themeService = inject(ThemeService);

  private readonly emailField = viewChild<M3TextFieldComponent>('emailField');
  private readonly passwordField = viewChild<M3TextFieldComponent>('passwordField');

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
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

  getEmailError(): string | null {
    const control = this.loginForm.controls.email;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Please enter your email address.';
    }
    return 'Enter an email address in the format you@example.com.';
  }

  getPasswordError(): string | null {
    const control = this.loginForm.controls.password;
    if (!control.invalid || (!control.touched && !this.submitAttempted())) {
      return null;
    }
    return 'Please enter your password.';
  }

  openTopic(topic: AuthHelpTopic): void {
    this.activeTopic.set(topic);
  }

  closeTopic(): void {
    this.activeTopic.set(null);
  }

  onSubmit(): void {
    this.submitAttempted.set(true);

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
    this.authGateway.login(credentials).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/']);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Invalid credentials or connection error. Please try again.');
      }
    });
  }
}
