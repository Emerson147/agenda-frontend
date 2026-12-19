export type TipoConversionIdea = 'ENFOQUE' | 'RECORDATORIO' | 'RUTINA';

export interface Idea {
  readonly id: string;
  readonly contenido: string;
  readonly procesada?: boolean;
  readonly fechaCreacion?: string;
}

export interface ConvertirIdeaRequest {
  readonly tipo: TipoConversionIdea;
  readonly pomodorosEstimados?: number;
  readonly seriesTotales?: number;
}

export interface ConvertirIdeaResponse {
  readonly id: string;
  readonly itemId?: string;
  readonly tipo: TipoConversionIdea;
  readonly titulo?: string;
  readonly pomodorosEstimados?: number;
}
