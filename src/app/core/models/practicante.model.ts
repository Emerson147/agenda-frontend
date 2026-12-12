export interface PracticanteProfile {
  readonly id?: string;
  readonly nombre: string;
  readonly email: string;
  readonly zonaHoraria?: string;
}

export interface UpdatePracticanteRequest {
  readonly nombre?: string;
  readonly zonaHoraria?: string;
}
