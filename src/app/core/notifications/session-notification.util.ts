export type DesktopNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

interface NotificationConstructorLike {
  readonly permission: NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  new (title: string, options?: NotificationOptions): Notification;
}

type NotificationWindow = Window & {
  Notification?: NotificationConstructorLike;
};

export function getDesktopNotificationPermission(
  win: Window | null | undefined
): DesktopNotificationPermission {
  const ctor = (win as NotificationWindow | null | undefined)?.Notification;
  if (typeof ctor !== 'function') return 'unsupported';
  return ctor.permission;
}

export async function requestDesktopNotificationPermission(
  win: Window | null | undefined
): Promise<DesktopNotificationPermission> {
  const ctor = (win as NotificationWindow | null | undefined)?.Notification;
  if (typeof ctor !== 'function') return 'unsupported';
  if (ctor.permission === 'granted' || ctor.permission === 'denied') {
    return ctor.permission;
  }
  try {
    return await ctor.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Triggers a gentle haptic pulse on mobile devices supporting Vibration API.
 */
export function triggerGentleHaptic(win: Window | null | undefined): void {
  try {
    const nav = win?.navigator;
    if (nav && typeof nav.vibrate === 'function') {
      nav.vibrate([90, 60, 120]);
    }
  } catch {
    // Ignore unsupported or restricted haptic calls.
  }
}

/**
 * Displays a notification using ServiceWorkerRegistration.showNotification() first
 * (required on Android Chrome & iOS installed PWAs), falling back to window.Notification on desktop.
 */
export function showSessionDesktopNotification(
  win: Window | null | undefined,
  title: string,
  body: string
): boolean {
  const ctor = (win as NotificationWindow | null | undefined)?.Notification;
  if (typeof ctor !== 'function' || ctor.permission !== 'granted') {
    return false;
  }

  triggerGentleHaptic(win);

  const notificationOptions: NotificationOptions = {
    body,
    tag: 'santuario-pomodoro-cycle',
    silent: false,
  };

  try {
    const sw = win?.navigator?.serviceWorker;
    if (sw && typeof sw.getRegistration === 'function') {
      void sw
        .getRegistration()
        .then((registration) => {
          if (registration && typeof registration.showNotification === 'function') {
            return registration.showNotification(title, notificationOptions);
          }
          new ctor(title, notificationOptions);
          return undefined;
        })
        .catch(() => {
          try {
            new ctor(title, notificationOptions);
          } catch {
            // Mobile browsers reject direct Notification constructor when no SW is active.
          }
        });
      return true;
    }

    new ctor(title, notificationOptions);
    return true;
  } catch {
    return false;
  }
}
