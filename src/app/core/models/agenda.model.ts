export type FaseDia = 'MANANA' | 'TARDE' | 'NOCHE';
export type TipoItemAgenda = 'RECORDATORIO' | 'ENFOQUE' | 'RUTINA';
export type DiaSemana = 'LUN' | 'MAR' | 'MIE' | 'JUE' | 'VIE' | 'SAB' | 'DOM';

export const TODOS_LOS_DIAS: readonly DiaSemana[] = [
  'LUN',
  'MAR',
  'MIE',
  'JUE',
  'VIE',
  'SAB',
  'DOM',
];

export const DIAS_LABORALES: readonly DiaSemana[] = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'];

const JS_DAY_TO_DIA_SEMANA: readonly DiaSemana[] = [
  'DOM',
  'LUN',
  'MAR',
  'MIE',
  'JUE',
  'VIE',
  'SAB',
];

export const DIA_SEMANA_SHORT: Record<DiaSemana, string> = {
  LUN: 'L',
  MAR: 'M',
  MIE: 'X',
  JUE: 'J',
  VIE: 'V',
  SAB: 'S',
  DOM: 'D',
};

export const DIA_SEMANA_FULL: Record<DiaSemana, string> = {
  LUN: 'Lunes',
  MAR: 'Martes',
  MIE: 'Miércoles',
  JUE: 'Jueves',
  VIE: 'Viernes',
  SAB: 'Sábado',
  DOM: 'Domingo',
};

export function normalizeDiasSemana(raw: readonly string[] | null | undefined): DiaSemana[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...TODOS_LOS_DIAS];
  }
  const allowed = new Set<string>(TODOS_LOS_DIAS);
  const picked = new Set<DiaSemana>();
  for (const entry of raw) {
    const clean = String(entry ?? '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .slice(0, 3);
    if (allowed.has(clean)) {
      picked.add(clean as DiaSemana);
    }
  }
  if (picked.size === 0) {
    return [...TODOS_LOS_DIAS];
  }
  return TODOS_LOS_DIAS.filter((d) => picked.has(d));
}

export function getDiaSemanaFromIsoDate(isoDate: string): DiaSemana {
  const [y, m, d] = isoDate.split('-').map(Number);
  const local = new Date(y, (m || 1) - 1, d || 1);
  return JS_DAY_TO_DIA_SEMANA[local.getDay()] ?? 'LUN';
}

export function routineAppliesOnDate(rutina: RutinaDiaria, isoDate: string): boolean {
  const dias = rutina.diasSemana;
  if (!dias || dias.length === 0 || dias.length === 7) {
    return true;
  }
  return dias.includes(getDiaSemanaFromIsoDate(isoDate));
}

export function formatDiasSemanaSummary(dias: readonly DiaSemana[] | undefined): string {
  const normalized = normalizeDiasSemana(dias);
  if (normalized.length === 7) return 'Todos los días';
  if (
    normalized.length === 5 &&
    DIAS_LABORALES.every((d) => normalized.includes(d))
  ) {
    return 'L–V';
  }
  if (normalized.length === 2 && normalized.includes('SAB') && normalized.includes('DOM')) {
    return 'Fin de semana';
  }
  return normalized.map((d) => DIA_SEMANA_SHORT[d]).join(' · ');
}

export interface Recordatorio {
  readonly id: string;
  readonly titulo: string;
  readonly completado: boolean;
  readonly fechaCreacion?: string;
}

export interface RutinaDiaria {
  readonly id: string;
  readonly titulo: string;
  readonly seriesTotales: number;
  readonly seriesCompletadasHoy?: number;
  readonly diasSemana?: readonly DiaSemana[];
}

export interface AgendaItem {
  readonly itemId: string;
  readonly tipo: TipoItemAgenda;
  readonly titulo: string;
  readonly faseDia: FaseDia;
  readonly horaProgramada?: string | null;
  readonly completado?: boolean;
  readonly seriesCompletadas?: number;
  readonly seriesTotales?: number;
  readonly pomodorosCompletados?: number;
  readonly pomodorosEstimados?: number;
  readonly cicloEnCurso?: boolean;
}

export interface ReflexionDiaria {
  readonly pregunta: string;
  readonly respuesta: string;
}

export interface AgendaDia {
  readonly fecha: string;
  readonly diaCerrado: boolean;
  readonly items: readonly AgendaItem[];
  readonly reflexiones?: readonly ReflexionDiaria[];
}

export interface PlanificarItemRequest {
  readonly itemId: string;
  readonly fecha: string;
  readonly faseDia: FaseDia;
  readonly horaProgramada: string;
}

export interface ReprogramarItemRequest {
  readonly tipo: TipoItemAgenda;
  readonly itemId: string;
  readonly fechaOrigen: string;
  readonly fechaDestino: string;
  readonly faseDia: FaseDia;
  readonly horaProgramada: string;
}

export interface CerrarDiaRequest {
  readonly fecha: string;
  readonly reflexiones: readonly ReflexionDiaria[];
}

export interface HistorialDia {
  readonly fecha: string;
  readonly diaCerrado: boolean;
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
  readonly reflexiones: readonly ReflexionDiaria[];
  readonly items?: readonly AgendaItem[];
}
