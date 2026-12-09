import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { TareaEnfoque } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';
import { readJsonStorage, writeJsonStorage } from './storage.helper';

/**
 * Shared local task cache persistence shared by FocusGatewayPort adapters.
 */
export abstract class CachedFocusGatewayBase extends FocusGatewayPort {
  private readonly CACHE_KEY = 'zen_tarea_activa';
  protected readonly document = inject(DOCUMENT);

  override loadCachedTask(): TareaEnfoque | null {
    return readJsonStorage<TareaEnfoque>(this.document, this.CACHE_KEY);
  }

  override saveCachedTask(task: TareaEnfoque | null): void {
    writeJsonStorage(this.document, this.CACHE_KEY, task);
  }
}
