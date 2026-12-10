import { AbstractControl } from '@angular/forms';
import { M3ProgressColor } from '../../../shared/ui';

export const EMAIL_REQUIRED_MESSAGE = 'Ingresa tu correo electrónico.';
export const EMAIL_INVALID_MESSAGE = 'Ingresa un correo válido con el formato nombre@ejemplo.com.';

export interface PasswordStrengthState {
  readonly percent: number;
  readonly label: string;
  readonly color: M3ProgressColor;
}

const PASSWORD_CHECKS: ReadonlyArray<RegExp> = [
  /.{8,}/,
  /[a-z]/,
  /[A-Z]/,
  /[0-9]/,
  /[@#$%^&+=_!]/
];

/**
 * Computes progressive password strength aligned with backend complexity requirements.
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthState {
  if (!password) {
    return { percent: 0, label: '', color: 'primary' };
  }

  const passed = PASSWORD_CHECKS.reduce((count, rule) => count + (rule.test(password) ? 1 : 0), 0);
  const percent = Math.round((passed / PASSWORD_CHECKS.length) * 100);

  if (passed <= 2) {
    return { percent, label: 'Muy básica', color: 'error' };
  }
  if (passed <= 4) {
    return { percent, label: 'Media', color: 'secondary' };
  }
  return { percent, label: 'Segura', color: 'tertiary' };
}

/**
 * Surfaces field errors only after touch or submit attempt to avoid premature alerts.
 */
export function resolveFieldError(
  control: AbstractControl,
  submitted: boolean,
  requiredMessage: string,
  invalidMessage?: string
): string | null {
  if (!control.invalid || (!control.touched && !submitted)) {
    return null;
  }
  if (control.hasError('required')) {
    return requiredMessage;
  }
  return invalidMessage ?? requiredMessage;
}
