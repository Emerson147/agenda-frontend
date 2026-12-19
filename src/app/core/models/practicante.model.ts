export interface PracticantePreferencias {
  readonly formatoHora?: '12h' | '24h';
  readonly duracionEnfoqueMin?: number;
  readonly pausaCortaMin?: number;
  readonly pausaLargaMin?: number;
  readonly intervaloPausaLarga?: number;
  readonly temaOscuro?: boolean;
  readonly semillaTema?: string;
  readonly estiloNavegacion?: string;
  readonly esquemaMovimiento?: string;
  readonly nivelContraste?: string;
  readonly sonidoActivo?: boolean;
  readonly perfilSonido?: string;
  readonly volumenSonido?: number;
  readonly mostrarRelojPestana?: boolean;
}

export interface PracticanteProfile {
  readonly id?: string;
  readonly nombre: string;
  readonly email: string;
  readonly zonaHoraria?: string;
  readonly preferencias?: PracticantePreferencias;
}

export interface UpdatePracticanteRequest {
  readonly nombre?: string;
  readonly zonaHoraria?: string;
  readonly preferencias?: PracticantePreferencias;
}
