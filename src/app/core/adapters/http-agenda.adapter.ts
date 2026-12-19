import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AgendaDia,
  AgendaItem,
  CerrarDiaRequest,
  DiaSemana,
  FaseDia,
  HistorialDia,
  PlanificarItemRequest,
  Recordatorio,
  ReflexionDiaria,
  ReprogramarItemRequest,
  RutinaDiaria,
  TipoItemAgenda,
  normalizeDiasSemana,
} from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';

interface RecordatorioDto {
  readonly id: string;
  readonly titulo: string;
  readonly completado?: boolean;
  readonly completada?: boolean;
  readonly fechaCreacion?: string;
}

interface RutinaDto {
  readonly id: string;
  readonly titulo: string;
  readonly seriesTotales?: number;
  readonly seriesCompletadasHoy?: number;
  readonly seriesCompletadas?: number;
  readonly diasSemana?: readonly string[];
}

interface RawAgendaItemDto {
  readonly itemId?: string;
  readonly id?: string;
  readonly tipo?: string;
  readonly tipoItem?: string;
  readonly titulo?: string;
  readonly faseDia?: string;
  readonly fase?: string;
  readonly horaProgramada?: string | null;
  readonly hora?: string | null;
  readonly completado?: boolean;
  readonly completada?: boolean;
  readonly seriesCompletadas?: number;
  readonly seriesTotales?: number;
  readonly pomodorosCompletados?: number;
  readonly pomodorosReales?: number;
  readonly pomodorosEstimados?: number;
  readonly cicloEnCurso?: boolean;
}

interface RawAgendaDiaDto {
  readonly fecha?: string;
  readonly diaCerrado?: boolean;
  readonly cerrado?: boolean;
  readonly items?: readonly RawAgendaItemDto[];
  readonly itemsPlanificados?: readonly RawAgendaItemDto[];
  readonly bloques?: readonly RawAgendaItemDto[];
  readonly manana?: readonly RawAgendaItemDto[];
  readonly tarde?: readonly RawAgendaItemDto[];
  readonly noche?: readonly RawAgendaItemDto[];
  readonly recordatorios?: readonly RawAgendaItemDto[];
  readonly tareasEnfoque?: readonly RawAgendaItemDto[];
  readonly enfoques?: readonly RawAgendaItemDto[];
  readonly rutinas?: readonly RawAgendaItemDto[];
  readonly reflexiones?: readonly ReflexionDiaria[];
}

function normalizeFaseDia(raw: string | undefined, fallback: FaseDia = 'MANANA'): FaseDia {
  const upper = (raw ?? '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (upper === 'TARDE') return 'TARDE';
  if (upper === 'NOCHE') return 'NOCHE';
  if (upper === 'MANANA') return 'MANANA';
  return fallback;
}

function normalizeTipoItem(raw: string | undefined, fallback: TipoItemAgenda = 'RECORDATORIO'): TipoItemAgenda {
  const upper = (raw ?? '').toUpperCase();
  if (upper.includes('ENFOQUE') || upper.includes('TAREA')) return 'ENFOQUE';
  if (upper.includes('RUTINA')) return 'RUTINA';
  if (upper.includes('RECORDATORIO')) return 'RECORDATORIO';
  return fallback;
}

function normalizeRecordatorio(dto: RecordatorioDto): Recordatorio {
  return {
    id: dto.id,
    titulo: dto.titulo,
    completado: Boolean(dto.completado ?? dto.completada ?? false),
    fechaCreacion: dto.fechaCreacion,
  };
}

function normalizeRutina(dto: RutinaDto): RutinaDiaria {
  return {
    id: dto.id,
    titulo: dto.titulo,
    seriesTotales: Math.max(1, dto.seriesTotales ?? 1),
    seriesCompletadasHoy: dto.seriesCompletadasHoy ?? dto.seriesCompletadas ?? 0,
    diasSemana: normalizeDiasSemana(dto.diasSemana),
  };
}

function normalizeAgendaItem(
  raw: RawAgendaItemDto,
  fallbackFase: FaseDia = 'MANANA',
  fallbackTipo: TipoItemAgenda = 'RECORDATORIO'
): AgendaItem {
  return {
    itemId: raw.itemId ?? raw.id ?? '',
    tipo: normalizeTipoItem(raw.tipo ?? raw.tipoItem, fallbackTipo),
    titulo: raw.titulo ?? 'Bloque planificado',
    faseDia: normalizeFaseDia(raw.faseDia ?? raw.fase, fallbackFase),
    horaProgramada: raw.horaProgramada ?? raw.hora ?? null,
    completado: Boolean(raw.completado ?? raw.completada ?? false),
    seriesCompletadas: raw.seriesCompletadas,
    seriesTotales: raw.seriesTotales,
    pomodorosCompletados: raw.pomodorosCompletados ?? raw.pomodorosReales,
    pomodorosEstimados: raw.pomodorosEstimados,
    ...(typeof raw.cicloEnCurso === 'boolean' ? { cicloEnCurso: raw.cicloEnCurso } : {}),
  };
}

function normalizeAgendaDia(fecha: string, dto: RawAgendaDiaDto | null | undefined): AgendaDia {
  if (!dto) {
    return { fecha, diaCerrado: false, items: [], reflexiones: [] };
  }

  const collected: AgendaItem[] = [];
  const flatSource = dto.items ?? dto.itemsPlanificados ?? dto.bloques;
  if (Array.isArray(flatSource)) {
    for (const raw of flatSource) {
      collected.push(normalizeAgendaItem(raw));
    }
  } else {
    if (Array.isArray(dto.manana)) {
      collected.push(...dto.manana.map((raw) => normalizeAgendaItem(raw, 'MANANA')));
    }
    if (Array.isArray(dto.tarde)) {
      collected.push(...dto.tarde.map((raw) => normalizeAgendaItem(raw, 'TARDE')));
    }
    if (Array.isArray(dto.noche)) {
      collected.push(...dto.noche.map((raw) => normalizeAgendaItem(raw, 'NOCHE')));
    }
    if (Array.isArray(dto.recordatorios)) {
      collected.push(...dto.recordatorios.map((raw) => normalizeAgendaItem(raw, 'MANANA', 'RECORDATORIO')));
    }
    const focusList = dto.tareasEnfoque ?? dto.enfoques;
    if (Array.isArray(focusList)) {
      collected.push(...focusList.map((raw) => normalizeAgendaItem(raw, 'TARDE', 'ENFOQUE')));
    }
    if (Array.isArray(dto.rutinas)) {
      collected.push(...dto.rutinas.map((raw) => normalizeAgendaItem(raw, 'NOCHE', 'RUTINA')));
    }
  }

  const sorted = [...collected].sort((a, b) =>
    (a.horaProgramada ?? '99:99').localeCompare(b.horaProgramada ?? '99:99')
  );

  return {
    fecha: dto.fecha ?? fecha,
    diaCerrado: Boolean(dto.diaCerrado ?? dto.cerrado ?? false),
    items: sorted,
    reflexiones: Array.isArray(dto.reflexiones) ? dto.reflexiones : [],
  };
}

interface RawHistorialDiaDto extends RawAgendaDiaDto {
  readonly itemsCompletados?: number;
  readonly itemsTotales?: number;
  readonly totalItems?: number;
  readonly completados?: number;
}

function normalizeHistorialDia(raw: RawHistorialDiaDto): HistorialDia {
  const fecha = raw.fecha ?? '';
  const agenda = normalizeAgendaDia(fecha, raw);
  const itemsTotales =
    typeof raw.itemsTotales === 'number'
      ? raw.itemsTotales
      : typeof raw.totalItems === 'number'
        ? raw.totalItems
        : agenda.items.length;
  const itemsCompletados =
    typeof raw.itemsCompletados === 'number'
      ? raw.itemsCompletados
      : typeof raw.completados === 'number'
        ? raw.completados
        : agenda.items.filter((i) => Boolean(i.completado)).length;
  const reflexiones = agenda.reflexiones ?? [];
  const diaCerrado = Boolean(raw.diaCerrado ?? raw.cerrado ?? reflexiones.length > 0);

  return {
    fecha,
    diaCerrado,
    itemsCompletados,
    itemsTotales,
    reflexiones,
    items: agenda.items,
  };
}

function normalizePreguntas(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (typeof entry === 'string') return entry;
      if (entry && typeof entry === 'object' && 'pregunta' in entry) {
        const text = (entry as { pregunta?: unknown }).pregunta;
        return typeof text === 'string' ? text : '';
      }
      return '';
    })
    .filter((q) => q.trim().length > 0);
}

const PLANIFICACION_SEGMENT: Record<TipoItemAgenda, string> = {
  RECORDATORIO: 'recordatorio',
  ENFOQUE: 'enfoque',
  RUTINA: 'rutina',
};

@Injectable()
export class HttpAgendaAdapter extends AgendaGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly recordatoriosUrl = `${environment.apiUrl}/v1/recordatorios`;
  private readonly rutinasUrl = `${environment.apiUrl}/v1/rutinas`;
  private readonly planificacionUrl = `${environment.apiUrl}/v1/planificacion`;

  override listRecordatorios(): Observable<Recordatorio[]> {
    return this.http
      .get<RecordatorioDto[]>(this.recordatoriosUrl)
      .pipe(map((items) => (Array.isArray(items) ? items.map(normalizeRecordatorio) : [])));
  }

  override createRecordatorio(titulo: string): Observable<Recordatorio> {
    return this.http
      .post<RecordatorioDto>(this.recordatoriosUrl, { titulo })
      .pipe(map(normalizeRecordatorio));
  }

  override updateRecordatorio(id: string, titulo: string): Observable<Recordatorio> {
    return this.http
      .put<RecordatorioDto>(`${this.recordatoriosUrl}/${id}`, { titulo })
      .pipe(map(normalizeRecordatorio));
  }

  override completeRecordatorio(id: string): Observable<Recordatorio | void> {
    return this.http
      .post<RecordatorioDto | null>(`${this.recordatoriosUrl}/${id}/completar`, {})
      .pipe(map((res) => (res && 'id' in res ? normalizeRecordatorio(res) : undefined)));
  }

  override reopenRecordatorio(id: string): Observable<Recordatorio> {
    return this.http
      .post<RecordatorioDto>(`${this.recordatoriosUrl}/${id}/reabrir`, {})
      .pipe(map(normalizeRecordatorio));
  }

  override deleteRecordatorio(id: string): Observable<void> {
    return this.http.delete<void>(`${this.recordatoriosUrl}/${id}`);
  }

  override listRutinas(fecha?: string): Observable<RutinaDiaria[]> {
    const options = fecha ? { params: new HttpParams().set('fecha', fecha) } : {};
    return this.http
      .get<RutinaDto[]>(this.rutinasUrl, options)
      .pipe(map((items) => (Array.isArray(items) ? items.map(normalizeRutina) : [])));
  }

  override createRutina(
    titulo: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria> {
    const body = diasSemana?.length
      ? { titulo, seriesTotales, diasSemana }
      : { titulo, seriesTotales };
    return this.http.post<RutinaDto>(this.rutinasUrl, body).pipe(map(normalizeRutina));
  }

  override updateRutina(
    id: string,
    titulo: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria> {
    const body = diasSemana?.length
      ? { titulo, seriesTotales, diasSemana }
      : { titulo, seriesTotales };
    return this.http.put<RutinaDto>(`${this.rutinasUrl}/${id}`, body).pipe(map(normalizeRutina));
  }

  override markRutinaSeries(id: string, fecha: string): Observable<RutinaDiaria | void> {
    const params = new HttpParams().set('fecha', fecha);
    return this.http
      .post<RutinaDto | null>(`${this.rutinasUrl}/${id}/marcar-serie`, {}, { params })
      .pipe(map((res) => (res && 'id' in res ? normalizeRutina(res) : undefined)));
  }

  override unmarkRutinaSeries(id: string, fecha: string): Observable<void> {
    const params = new HttpParams().set('fecha', fecha);
    return this.http.post<void>(`${this.rutinasUrl}/${id}/desmarcar-serie`, {}, { params });
  }

  override deleteRutina(id: string): Observable<void> {
    return this.http.delete<void>(`${this.rutinasUrl}/${id}`);
  }

  override getAgendaDia(fecha: string): Observable<AgendaDia> {
    return this.http
      .get<RawAgendaDiaDto>(`${this.planificacionUrl}/agenda/${fecha}`)
      .pipe(map((dto) => normalizeAgendaDia(fecha, dto)));
  }

  override planificarItem(tipo: TipoItemAgenda, request: PlanificarItemRequest): Observable<void> {
    const segment = PLANIFICACION_SEGMENT[tipo];
    return this.http.post<void>(`${this.planificacionUrl}/${segment}`, request);
  }

  override reprogramarItem(request: ReprogramarItemRequest): Observable<void> {
    return this.http.patch<void>(`${this.planificacionUrl}/reprogramar`, request);
  }

  override desplanificarItem(fecha: string, tipo: TipoItemAgenda, itemId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.planificacionUrl}/agenda/${fecha}/items/${tipo}/${itemId}`
    );
  }

  override getPreguntasCierre(): Observable<string[]> {
    return this.http
      .get<unknown>(`${this.planificacionUrl}/preguntas-cierre`)
      .pipe(map(normalizePreguntas));
  }

  override cerrarDia(request: CerrarDiaRequest): Observable<void> {
    return this.http.post<void>(`${this.planificacionUrl}/cerrar-dia`, request);
  }

  override getHistorial(desde: string, hasta: string): Observable<HistorialDia[]> {
    const params = new HttpParams().set('desde', desde).set('hasta', hasta);
    return this.http
      .get<RawHistorialDiaDto[]>(`${this.planificacionUrl}/historial`, { params })
      .pipe(
        map((items) =>
          Array.isArray(items)
            ? items.map(normalizeHistorialDia).filter((entry) => entry.fecha.length > 0)
            : []
        )
      );
  }
}
