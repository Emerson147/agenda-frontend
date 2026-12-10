export type AuthHelpTopic = 'forgot' | 'privacy' | 'terms' | 'help';

export interface AuthHelpContent {
  readonly title: string;
  readonly icon: string;
  readonly body: string;
}

export const AUTH_HELP_CONTENT: Record<AuthHelpTopic, AuthHelpContent> = {
  forgot: {
    title: 'Recuperación de cuenta',
    icon: 'lock_reset',
    body: 'Los enlaces para restablecer la contraseña los gestiona tu servidor de autenticación. Asegúrate de que tu cuenta esté registrada o contacta al administrador de tu espacio de trabajo si tu sesión expiró.'
  },
  privacy: {
    title: 'Privacidad y enfoque local',
    icon: 'verified_user',
    body: 'Solo se almacena localmente tu token de autenticación para mantener activa la sesión. Tus intenciones y bloques Pomodoro permanecen dentro de tu espacio de trabajo.'
  },
  terms: {
    title: 'Términos de uso',
    icon: 'description',
    body: 'Santuario de Enfoque está pensado para sesiones de trabajo profundo sin distracciones. Mantén un uso respetuoso y ordenado en entornos de estudio o trabajo compartidos.'
  },
  help: {
    title: '¿Necesitas ayuda?',
    icon: 'help',
    body: 'Ingresa el correo electrónico y la contraseña creados en la pantalla de registro. Si tu API local no responde, verifica que el servidor esté encendido antes de iniciar sesión.'
  }
};
