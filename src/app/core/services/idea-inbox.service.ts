import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { ConvertirIdeaRequest, ConvertirIdeaResponse, Idea } from '../models/idea.model';
import { IdeaGatewayPort } from '../ports/idea.gateway';
import { extractApiErrorMessage } from '../utils/api-error.util';

/**
 * Signal-based store for ephemeral thoughts / ideas inbox backed by IdeaGatewayPort (/api/ideas).
 */
@Injectable({
  providedIn: 'root',
})
export class IdeaInboxService {
  private readonly gateway = inject(IdeaGatewayPort, { optional: true });

  private readonly ideasSignal = signal<Idea[]>([]);
  private readonly isLoadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly ideas = computed(() => this.ideasSignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly error = computed(() => this.errorSignal());

  loadPending(): Observable<Idea[]> {
    if (!this.gateway) return EMPTY;

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.listPending().pipe(
      tap((items) => {
        this.ideasSignal.set(Array.isArray(items) ? items : []);
        this.isLoadingSignal.set(false);
      }),
      catchError(() => {
        this.isLoadingSignal.set(false);
        return EMPTY;
      })
    );
  }

  captureIdea(rawContent: string): Observable<Idea> {
    const contenido = rawContent.trim();
    if (!contenido) {
      return EMPTY;
    }

    const optimistic: Idea = {
      id: `idea-local-${Date.now()}`,
      contenido,
      procesada: false,
      fechaCreacion: new Date().toISOString(),
    };

    const previous = this.ideasSignal();
    this.ideasSignal.update((list) => [optimistic, ...list]);
    this.errorSignal.set(null);

    if (!this.gateway) {
      return EMPTY;
    }

    return this.gateway.create(contenido).pipe(
      tap((saved) => {
        this.ideasSignal.update((list) =>
          list.map((item) => (item.id === optimistic.id ? saved : item))
        );
      }),
      catchError((err) => {
        this.ideasSignal.set(previous);
        this.errorSignal.set(extractApiErrorMessage(err, 'No se pudo guardar el pensamiento.'));
        return throwError(() => err);
      })
    );
  }

  convertIdea(ideaId: string, request: ConvertirIdeaRequest): Observable<ConvertirIdeaResponse> {
    if (!this.gateway) {
      return throwError(() => new Error('IdeaGatewayPort is not configured'));
    }

    const previous = this.ideasSignal();
    this.ideasSignal.update((list) => list.filter((item) => item.id !== ideaId));
    this.errorSignal.set(null);

    const fallbackByType =
      request.tipo === 'RECORDATORIO'
        ? 'No se pudo convertir el pensamiento en recordatorio.'
        : request.tipo === 'RUTINA'
          ? 'No se pudo convertir el pensamiento en hábito.'
          : 'No se pudo convertir el pensamiento en tarea de enfoque.';

    return this.gateway.convert(ideaId, request).pipe(
      catchError((err) => {
        this.ideasSignal.set(previous);
        this.errorSignal.set(extractApiErrorMessage(err, fallbackByType));
        return throwError(() => err);
      })
    );
  }

  convertToFocusTask(ideaId: string, pomodorosEstimados = 2): Observable<ConvertirIdeaResponse> {
    return this.convertIdea(ideaId, { tipo: 'ENFOQUE', pomodorosEstimados });
  }

  dismissIdea(ideaId: string): Observable<void> {
    const previous = this.ideasSignal();
    this.ideasSignal.update((list) => list.filter((item) => item.id !== ideaId));
    this.errorSignal.set(null);

    if (!this.gateway) {
      return EMPTY;
    }

    return this.gateway.markProcessed(ideaId).pipe(
      catchError((err) => {
        this.ideasSignal.set(previous);
        this.errorSignal.set(extractApiErrorMessage(err, 'No se pudo descartar el pensamiento.'));
        return throwError(() => err);
      })
    );
  }

  deleteIdea(ideaId: string): Observable<void> {
    const previous = this.ideasSignal();
    this.ideasSignal.update((list) => list.filter((item) => item.id !== ideaId));
    this.errorSignal.set(null);

    if (!this.gateway) {
      return EMPTY;
    }

    return this.gateway.delete(ideaId).pipe(
      catchError((err) => {
        this.ideasSignal.set(previous);
        this.errorSignal.set(extractApiErrorMessage(err, 'No se pudo eliminar el pensamiento.'));
        return throwError(() => err);
      })
    );
  }
}
