export type TipoCiclo = 'ENFOQUE' | 'RECESO' | 'POMODORO' | 'DESCANSO_CORTO' | 'DESCANSO_LARGO';
export type EstadoCiclo = 'PENDIENTE' | 'EN_PROGRESO' | 'PAUSADO' | 'COMPLETADO';

export interface CrearTareaEnfoqueRequest {
  readonly titulo: string;
  readonly pomodorosEstimados: number;
  readonly practicanteId?: string;
}

export interface ActualizarTareaEnfoqueRequest {
  readonly titulo: string;
  readonly pomodorosEstimados: number;
}

export interface IniciarCicloRequest {
  readonly duracionMinutos: number;
  readonly tipo: TipoCiclo;
}

export interface TareaEnfoque {
  readonly id: string;
  readonly practicanteId?: string;
  readonly titulo: string;
  readonly pomodorosEstimados: number;
  readonly pomodorosCompletados?: number;
  readonly fechaCreacion?: string;
  readonly completada?: boolean;
}

export interface CicloActivoResponse {
  readonly tareaId?: string;
  readonly tareaEnfoqueId?: string;
  readonly tituloTarea?: string;
  readonly titulo?: string;
  readonly tipo?: TipoCiclo;
  readonly duracionMinutos?: number;
  readonly segundosRestantes: number;
}

export interface CicloEnfoque {
  readonly id: string;
  readonly tareaId: string;
  readonly tipo: TipoCiclo;
  readonly estado: EstadoCiclo;
  readonly duracionMinutos: number;
  readonly minutosCompletados: number;
  readonly fechaInicio?: Date | string;
  readonly fechaFin?: Date | string;
}
