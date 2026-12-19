import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConvertirIdeaRequest, ConvertirIdeaResponse, Idea } from '../models/idea.model';
import { IdeaGatewayPort } from '../ports/idea.gateway';

type IdeaDto = Idea & {
  readonly fechaCaptura?: string;
};

type ConvertirIdeaDto = Omit<ConvertirIdeaResponse, 'id'> & {
  readonly id?: string;
  readonly itemId?: string;
};

function normalizeIdea(dto: IdeaDto): Idea {
  const { fechaCaptura, ...rest } = dto;
  const fechaCreacion = dto.fechaCreacion ?? fechaCaptura;
  return fechaCreacion !== undefined ? { ...rest, fechaCreacion } : rest;
}

function normalizeConvertResponse(dto: ConvertirIdeaDto): ConvertirIdeaResponse {
  const resolvedId = dto.id ?? dto.itemId ?? '';
  return {
    ...dto,
    id: resolvedId,
    itemId: dto.itemId ?? resolvedId,
  };
}

@Injectable()
export class HttpIdeaAdapter extends IdeaGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/ideas`;

  override listPending(): Observable<Idea[]> {
    return this.http
      .get<IdeaDto[]>(`${this.apiUrl}/pendientes`)
      .pipe(map((items) => (Array.isArray(items) ? items.map(normalizeIdea) : [])));
  }

  override create(contenido: string): Observable<Idea> {
    return this.http.post<IdeaDto>(this.apiUrl, { contenido }).pipe(map(normalizeIdea));
  }

  override convert(ideaId: string, request: ConvertirIdeaRequest): Observable<ConvertirIdeaResponse> {
    return this.http
      .post<ConvertirIdeaDto>(`${this.apiUrl}/${ideaId}/convertir`, request)
      .pipe(map(normalizeConvertResponse));
  }

  override markProcessed(ideaId: string): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${ideaId}/procesar`, {});
  }

  override delete(ideaId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${ideaId}`);
  }
}
