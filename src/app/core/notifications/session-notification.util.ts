export type DesktopNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface SessionNotificationExtras {
  readonly tag?: string;
  readonly requireInteraction?: boolean;
}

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

function spawnDesktopNotification(
  win: Window | null | undefined,
  ctor: NotificationConstructorLike,
  title: string,
  options: NotificationOptions
): void {
  const instance = new ctor(title, options);
  instance.onclick = () => {
    try {
      win?.focus();
      instance.close();
    } catch {
      // Ignore focus restriction errors.
    }
  };
}

/**
 * Displays a notification using ServiceWorkerRegistration.showNotification() first
 * (required on Android Chrome & iOS installed PWAs), falling back to window.Notification on desktop.
 * Uses a unique tag by default so consecutive alerts always pop a fresh OS toast instead of silently replacing.
 */
export function showSessionDesktopNotification(
  win: Window | null | undefined,
  title: string,
  body: string,
  extras?: SessionNotificationExtras
): boolean {
  const ctor = (win as NotificationWindow | null | undefined)?.Notification;
  if (typeof ctor !== 'function' || ctor.permission !== 'granted') {
    return false;
  }

  triggerGentleHaptic(win);

  const notificationOptions: NotificationOptions = {
    body,
    tag: extras?.tag ?? `santuario-alert-${Date.now()}`,
    silent: false,
    requireInteraction: extras?.requireInteraction ?? false,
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
          spawnDesktopNotification(win, ctor, title, notificationOptions);
          return undefined;
        })
        .catch(() => {
          try {
            spawnDesktopNotification(win, ctor, title, notificationOptions);
          } catch {
            // Mobile browsers reject direct Notification constructor when no SW is active.
          }
        });
      return true;
    }

    spawnDesktopNotification(win, ctor, title, notificationOptions);
    return true;
  } catch {
    return false;
  }
}
