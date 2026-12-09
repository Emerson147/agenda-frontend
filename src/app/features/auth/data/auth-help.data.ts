export type AuthHelpTopic = 'forgot' | 'privacy' | 'terms' | 'help';

export interface AuthHelpContent {
  readonly title: string;
  readonly icon: string;
  readonly body: string;
}

export const AUTH_HELP_CONTENT: Record<AuthHelpTopic, AuthHelpContent> = {
  forgot: {
    title: 'Account recovery',
    icon: 'lock_reset',
    body: 'Password recovery links are managed by your Sanctuary authentication server. Make sure your account is registered or contact your workspace administrator if your token expired.'
  },
  privacy: {
    title: 'Privacy & local-first focus',
    icon: 'verified_user',
    body: 'Only your authentication token is stored locally to keep your session active. Your Pomodoro focus intentions remain scoped to your workspace.'
  },
  terms: {
    title: 'Terms of Sanctuary',
    icon: 'description',
    body: 'Focus Sanctuary is designed for distraction-free deep work sessions. Use respectful, non-intrusive workflows across shared study environments.'
  },
  help: {
    title: 'Need a hand?',
    icon: 'help',
    body: 'Enter the email and password created on the registration screen. If your local backend API is offline, verify that your server is listening before signing in.'
  }
};
