export type FaseDia = 'MANANA' | 'TARDE' | 'NOCHE';
export type TipoItemAgenda = 'RECORDATORIO' | 'ENFOQUE' | 'RUTINA';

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

export interface CerrarDiaRequest {
  readonly fecha: string;
  readonly reflexiones: readonly ReflexionDiaria[];
}

export interface HistorialDia {
  readonly fecha: string;
  readonly diaCerrado?: boolean;
  readonly itemsCompletados?: number;
  readonly itemsTotales?: number;
  readonly reflexiones?: readonly ReflexionDiaria[];
}
