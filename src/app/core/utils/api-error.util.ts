export interface ApiErrorOptions {
  readonly includeErrorMessage?: boolean;
}

interface ErrorBodyShape {
  readonly error?: unknown;
  readonly message?: unknown;
  readonly detalles?: unknown;
}

interface HttpErrorShape {
  readonly error?: unknown;
  readonly message?: unknown;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractValidationDetails(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const messages = Object.values(raw as Record<string, unknown>)
    .map(asNonEmptyString)
    .filter((msg): msg is string => msg !== null);
  return messages.length > 0 ? messages.join(' · ') : null;
}

/**
 * Extracts user-facing error text from Spring Boot GlobalExceptionHandler payloads
 * (`{ error, detalles }` or `{ message }`) without leaking raw Angular HttpErrorResponse strings.
 */
export function extractApiErrorMessage(
  err: unknown,
  fallback: string,
  options?: ApiErrorOptions
): string {
  if (!err || typeof err !== 'object') {
    return fallback;
  }

  const candidate = err as HttpErrorShape;
  const body = candidate.error;

  if (body && typeof body === 'object') {
    const payload = body as ErrorBodyShape;
    const detailMsg = extractValidationDetails(payload.detalles);
    if (detailMsg) return detailMsg;

    const domainError = asNonEmptyString(payload.error);
    if (domainError) return domainError;

    const legacyMessage = asNonEmptyString(payload.message);
    if (legacyMessage) return legacyMessage;
  } else {
    const rawBodyText = asNonEmptyString(body);
    if (rawBodyText) return rawBodyText;
  }

  if (options?.includeErrorMessage) {
    const topMessage = asNonEmptyString(candidate.message);
    if (topMessage && !topMessage.startsWith('Http failure response for ')) {
      return topMessage;
    }
  }

  return fallback;
}
