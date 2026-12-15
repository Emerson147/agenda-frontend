import { AgendaItem, FaseDia, TipoItemAgenda } from '../models/agenda.model';

export type TimeFormat = '12h' | '24h';

export interface ScheduleItemIdentity {
  readonly tipo: TipoItemAgenda;
  readonly itemId: string;
}

export interface ScheduleConflict {
  readonly severity: 'blocking' | 'advisory';
  readonly conflictsWith: readonly AgendaItem[];
  readonly blockingItems: readonly AgendaItem[];
}

const PHASE_CANDIDATE_SLOTS: Record<FaseDia, readonly string[]> = {
  MANANA: [
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '07:00',
    '06:00',
    '08:30',
    '09:30',
    '10:30',
    '11:30',
    '07:30',
    '06:30',
  ],
  TARDE: [
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
    '13:00',
    '12:00',
    '14:30',
    '15:30',
    '16:30',
    '17:30',
    '18:30',
    '13:30',
    '12:30',
  ],
  NOCHE: [
    '20:00',
    '21:00',
    '22:00',
    '19:30',
    '20:30',
    '21:30',
    '22:30',
    '19:00',
    '23:00',
    '23:30',
  ],
};

export function normalizeTimeHHmm(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatTimeDisplay(
  hhmm: string | null | undefined,
  format: TimeFormat
): string {
  const normalized = normalizeTimeHHmm(hhmm);
  if (!normalized) return '--:--';
  if (format === '24h') {
    return normalized;
  }

  const [hStr, mStr] = normalized.split(':');
  const hour24 = Number(hStr);
  const period = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${mStr} ${period}`;
}

export function formatPhaseRange(fase: FaseDia, format: TimeFormat): string {
  if (fase === 'MANANA') {
    return format === '12h' ? '6:00 am – 12:00 pm' : '06:00 – 12:00';
  }
  if (fase === 'TARDE') {
    return format === '12h' ? '12:00 pm – 7:00 pm' : '12:00 – 19:00';
  }
  return format === '12h' ? '7:00 pm – 11:59 pm' : '19:00 – 23:59';
}

export function isExclusiveAttentionBlock(tipo: TipoItemAgenda): boolean {
  return tipo === 'ENFOQUE' || tipo === 'RUTINA';
}

export function detectScheduleConflict(
  horaProgramada: string,
  candidateTipo: TipoItemAgenda,
  occupiedItems: readonly AgendaItem[],
  excludeItem?: ScheduleItemIdentity | null
): ScheduleConflict | null {
  const target = normalizeTimeHHmm(horaProgramada);
  if (!target) return null;

  const conflictsWith = occupiedItems.filter((item) => {
    if (excludeItem && item.tipo === excludeItem.tipo && item.itemId === excludeItem.itemId) {
      return false;
    }
    return normalizeTimeHHmm(item.horaProgramada) === target;
  });

  if (conflictsWith.length === 0) {
    return null;
  }

  const blockingItems = isExclusiveAttentionBlock(candidateTipo)
    ? conflictsWith.filter((item) => isExclusiveAttentionBlock(item.tipo))
    : [];

  return {
    severity: blockingItems.length > 0 ? 'blocking' : 'advisory',
    conflictsWith,
    blockingItems,
  };
}

export function findNextAvailableTimeInPhase(
  fase: FaseDia,
  occupiedItems: readonly AgendaItem[],
  candidateTipo: TipoItemAgenda,
  preferredHour?: string | null,
  excludeItem?: ScheduleItemIdentity | null
): string {
  const baseSlots = PHASE_CANDIDATE_SLOTS[fase];
  const normalizedPreferred = normalizeTimeHHmm(preferredHour);
  const candidates = normalizedPreferred
    ? [normalizedPreferred, ...baseSlots.filter((s) => s !== normalizedPreferred)]
    : [...baseSlots];

  // First prefer a completely free slot so blocks breathe cleanly.
  for (const slot of candidates) {
    if (!detectScheduleConflict(slot, candidateTipo, occupiedItems, excludeItem)) {
      return slot;
    }
  }

  // Fallback: any slot without a blocking exclusive-attention collision.
  for (const slot of candidates) {
    const conflict = detectScheduleConflict(slot, candidateTipo, occupiedItems, excludeItem);
    if (!conflict || conflict.severity !== 'blocking') {
      return slot;
    }
  }

  return normalizedPreferred ?? baseSlots[0];
}
