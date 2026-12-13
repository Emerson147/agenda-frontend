import { Observable } from 'rxjs';
import { ConvertirIdeaRequest, ConvertirIdeaResponse, Idea } from '../models/idea.model';

/**
 * Domain Port for the ephemeral thoughts / ideas inbox (/api/ideas).
 */
export abstract class IdeaGatewayPort {
  abstract listPending(): Observable<Idea[]>;
  abstract create(contenido: string): Observable<Idea>;
  abstract convert(ideaId: string, request: ConvertirIdeaRequest): Observable<ConvertirIdeaResponse>;
  abstract markProcessed(ideaId: string): Observable<void>;
  abstract delete(ideaId: string): Observable<void>;
}
