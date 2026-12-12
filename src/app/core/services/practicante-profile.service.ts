import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, tap, throwError } from 'rxjs';
import { getSafeStorage, readJsonStorage, writeJsonStorage } from '../adapters/storage.helper';
import { PracticanteProfile, UpdatePracticanteRequest } from '../models/practicante.model';
import { PracticanteGatewayPort } from '../ports/practicante.gateway';

const PROFILE_STORAGE_KEY = 'santuario:practicante-profile';

@Injectable({
  providedIn: 'root',
})
export class PracticanteProfileService {
  private readonly document = inject(DOCUMENT);
  private readonly gateway = inject(PracticanteGatewayPort, { optional: true });

  private readonly profileSignal = signal<PracticanteProfile | null>(this.readCachedProfile());
  private readonly isLoadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly profile = computed(() => this.profileSignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly error = computed(() => this.errorSignal());

  readonly displayName = computed(() => this.profileSignal()?.nombre?.trim() ?? '');

  readonly firstName = computed(() => {
    const full = this.displayName();
    return full ? full.split(/\s+/)[0] : '';
  });

  readonly zonaHoraria = computed(() => {
    const tz = this.profileSignal()?.zonaHoraria?.trim();
    if (tz) return tz;
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });

  loadProfile(): Observable<PracticanteProfile> {
    if (!this.gateway) return EMPTY;

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.getProfile().pipe(
      tap((profile) => {
        this.profileSignal.set(profile);
        this.saveCachedProfile(profile);
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.isLoadingSignal.set(false);
        this.errorSignal.set(err?.error?.message || 'No se pudo cargar tu perfil.');
        return EMPTY;
      })
    );
  }

  updateProfile(payload: UpdatePracticanteRequest): Observable<PracticanteProfile> {
    if (!this.gateway) {
      return throwError(() => new Error('PracticanteGatewayPort is not configured'));
    }

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.updateProfile(payload).pipe(
      tap((updated) => {
        this.profileSignal.set(updated);
        this.saveCachedProfile(updated);
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.isLoadingSignal.set(false);
        this.errorSignal.set(
          err?.error?.message || 'No se pudo actualizar el perfil. Verifica la zona horaria.'
        );
        return throwError(() => err);
      })
    );
  }

  clearProfile(): void {
    this.profileSignal.set(null);
    this.errorSignal.set(null);
    getSafeStorage(this.document)?.removeItem(PROFILE_STORAGE_KEY);
  }

  private readCachedProfile(): PracticanteProfile | null {
    const cached = readJsonStorage<PracticanteProfile>(this.document, PROFILE_STORAGE_KEY);
    if (!cached || typeof cached.nombre !== 'string' || typeof cached.email !== 'string') {
      return null;
    }
    return cached;
  }

  private saveCachedProfile(profile: PracticanteProfile): void {
    writeJsonStorage<PracticanteProfile>(this.document, PROFILE_STORAGE_KEY, profile);
  }
}
