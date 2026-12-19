import { HttpErrorResponse } from '@angular/common/http';
import { extractApiErrorMessage } from './api-error.util';

describe('extractApiErrorMessage', () => {
  it('extracts Spring Boot GlobalExceptionHandler { error } payload', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: {
        error: 'Regla Anti-Burnout: Solo puedes tener 2 tareas de enfoque por día.',
      },
    });

    expect(extractApiErrorMessage(err, 'Fallback')).toBe(
      'Regla Anti-Burnout: Solo puedes tener 2 tareas de enfoque por día.'
    );
  });

  it('prefers joined field validation messages from { detalles } over generic validation header', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: {
        error: 'Validación fallida en los campos de entrada',
        detalles: {
          email: 'Formato de email inválido',
          password: 'La contraseña debe tener entre 8 y 72 caracteres',
        },
      },
    });

    expect(extractApiErrorMessage(err, 'Fallback')).toBe(
      'Formato de email inválido · La contraseña debe tener entre 8 y 72 caracteres'
    );
  });

  it('supports legacy { message } payloads and plain string error bodies', () => {
    expect(extractApiErrorMessage({ error: { message: 'Zona horaria inválida' } }, 'Fallback')).toBe(
      'Zona horaria inválida'
    );
    expect(extractApiErrorMessage({ error: 'Servicio temporalmente no disponible' }, 'Fallback')).toBe(
      'Servicio temporalmente no disponible'
    );
  });

  it('never leaks raw Angular HttpErrorResponse message when body is empty', () => {
    const err = new HttpErrorResponse({
      status: 409,
      statusText: 'Conflict',
      url: 'http://localhost:8080/api/v1/planificacion/enfoque',
      error: null,
    });

    expect(
      extractApiErrorMessage(err, 'No se pudo planificar.', { includeErrorMessage: true })
    ).toBe('No se pudo planificar.');
  });

  it('returns plain Error.message only when includeErrorMessage is enabled', () => {
    const plain = new Error('HTTP 503');
    expect(extractApiErrorMessage(plain, 'Fallback')).toBe('Fallback');
    expect(extractApiErrorMessage(plain, 'Fallback', { includeErrorMessage: true })).toBe(
      'HTTP 503'
    );
  });
});
