import { Observable } from 'rxjs';
import {
  AgendaDia,
  CerrarDiaRequest,
  DiaSemana,
  HistorialDia,
  PlanificarItemRequest,
  Recordatorio,
  ReprogramarItemRequest,
  RutinaDiaria,
  TipoItemAgenda,
} from '../models/agenda.model';

/**
 * Hexagonal output port covering Recordatorios (/api/v1/recordatorios),
 * Rutinas Diarias (/api/v1/rutinas), and Planificación / Agenda (/api/v1/planificacion).
 */
export abstract class AgendaGatewayPort {
  // Recordatorios (Section 3)
  abstract listRecordatorios(): Observable<Recordatorio[]>;
  abstract createRecordatorio(titulo: string): Observable<Recordatorio>;
  abstract updateRecordatorio(id: string, titulo: string): Observable<Recordatorio>;
  abstract completeRecordatorio(id: string): Observable<Recordatorio | void>;
  abstract reopenRecordatorio(id: string): Observable<Recordatorio>;
  abstract deleteRecordatorio(id: string): Observable<void>;

  // Rutinas Diarias (Section 5)
  abstract listRutinas(fecha?: string): Observable<RutinaDiaria[]>;
  abstract createRutina(
    titulo: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria>;
  abstract updateRutina(
    id: string,
    titulo: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria>;
  abstract markRutinaSeries(id: string, fecha: string): Observable<RutinaDiaria | void>;
  abstract unmarkRutinaSeries(id: string, fecha: string): Observable<void>;
  abstract deleteRutina(id: string): Observable<void>;

  // Planificación, Agenda y Cierre (Section 6)
  abstract getAgendaDia(fecha: string): Observable<AgendaDia>;
  abstract planificarItem(tipo: TipoItemAgenda, request: PlanificarItemRequest): Observable<void>;
  abstract reprogramarItem(request: ReprogramarItemRequest): Observable<void>;
  abstract desplanificarItem(fecha: string, tipo: TipoItemAgenda, itemId: string): Observable<void>;
  abstract getPreguntasCierre(): Observable<string[]>;
  abstract cerrarDia(request: CerrarDiaRequest): Observable<void>;
  abstract getHistorial(desde: string, hasta: string): Observable<HistorialDia[]>;
}
