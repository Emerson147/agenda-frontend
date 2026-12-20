import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import {
  DesktopNotificationPermission,
  getDesktopNotificationPermission,
  requestDesktopNotificationPermission,
  showSessionDesktopNotification,
} from '../notifications/session-notification.util';
import { PushDeviceSubscription, PushGatewayPort } from '../ports/push.gateway';
import { extractApiErrorMessage } from '../utils/api-error.util';
import { LayoutService } from './layout.service';

@Injectable({
  providedIn: 'root',
})
export class PushNotificationService {
  private readonly document = inject(DOCUMENT);
  private readonly swPush = inject(SwPush, { optional: true });
  private readonly pushGateway = inject(PushGatewayPort, { optional: true });
  private readonly layoutService = inject(LayoutService);

  readonly permission = signal<DesktopNotificationPermission>(
    getDesktopNotificationPermission(this.document.defaultView)
  );
  readonly isPushSubscribed = signal<boolean>(false);
  readonly isBusy = signal<boolean>(false);
  readonly statusMessage = signal<string | null>(null);
  readonly devices = signal<readonly PushDeviceSubscription[]>([]);
  readonly isLoadingDevices = signal<boolean>(false);

  readonly isSwPushEnabled = computed(() => Boolean(this.swPush?.isEnabled));

  constructor() {
    this.syncSubscriptionState();
  }

  refreshPermission(): void {
    this.permission.set(getDesktopNotificationPermission(this.document.defaultView));
    this.syncSubscriptionState();
  }

  syncSubscriptionState(): void {
    if (!this.swPush?.isEnabled) {
      this.isPushSubscribed.set(false);
      return;
    }
    this.swPush.subscription.subscribe((sub) => {
      this.isPushSubscribed.set(Boolean(sub));
    });
  }

  async enableNotifications(): Promise<boolean> {
    if (this.isBusy()) return false;
    this.isBusy.set(true);
    this.statusMessage.set(null);

    try {
      const perm = await requestDesktopNotificationPermission(this.document.defaultView);
      this.permission.set(perm);

      if (perm !== 'granted') {
        this.layoutService.setDesktopNotifications(false);
        this.statusMessage.set(
          perm === 'denied'
            ? 'Permiso bloqueado en el navegador. Habilítalo desde la configuración del sitio.'
            : 'No se concedió permiso para mostrar notificaciones.'
        );
        return false;
      }

      this.layoutService.setDesktopNotifications(true);

      if (!this.swPush?.isEnabled || !this.pushGateway) {
        this.isPushSubscribed.set(false);
        this.statusMessage.set(
          'Notificaciones activas con la app abierta. El push en segundo plano se activa al desplegar la PWA por HTTPS.'
        );
        return true;
      }

      const vapid = await firstValueFrom(this.pushGateway.getVapidPublicKey());
      if (!vapid.enabled || !vapid.publicKey) {
        this.statusMessage.set('Notificaciones locales activas (Web Push no habilitado en el servidor).');
        return true;
      }

      const subscription = await this.swPush.requestSubscription({
        serverPublicKey: vapid.publicKey,
      });

      const json = subscription.toJSON();
      const p256dh = json.keys?.['p256dh'] ?? '';
      const auth = json.keys?.['auth'] ?? '';
      if (!subscription.endpoint || !p256dh || !auth) {
        this.statusMessage.set('No se pudieron obtener las claves push del navegador.');
        return true;
      }

      await firstValueFrom(
        this.pushGateway.subscribe({
          endpoint: subscription.endpoint,
          p256dh,
          auth,
        })
      );

      this.isPushSubscribed.set(true);
      this.statusMessage.set('Web Push activo: recibirás notificaciones incluso con el celular bloqueado.');
      void this.loadDevices();
      return true;
    } catch {
      this.isPushSubscribed.set(false);
      this.statusMessage.set(
        'Notificaciones locales activas. Para push con pantalla bloqueada abre la app instalada por HTTPS.'
      );
      return this.permission() === 'granted';
    } finally {
      this.isBusy.set(false);
    }
  }

  async disableNotifications(): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.statusMessage.set(null);

    try {
      this.layoutService.setDesktopNotifications(false);
      if (this.swPush?.isEnabled) {
        const currentSub = await firstValueFrom(this.swPush.subscription);
        if (currentSub) {
          if (this.pushGateway) {
            await firstValueFrom(this.pushGateway.unsubscribe(currentSub.endpoint)).catch(() => undefined);
          }
          await this.swPush.unsubscribe().catch(() => undefined);
        }
      }
      this.isPushSubscribed.set(false);
      this.statusMessage.set('Notificaciones desactivadas en este dispositivo.');
      void this.loadDevices();
    } finally {
      this.isBusy.set(false);
    }
  }

  async loadDevices(): Promise<void> {
    if (!this.pushGateway || typeof this.pushGateway.listSubscriptions !== 'function') {
      return;
    }
    this.isLoadingDevices.set(true);
    try {
      const list = await firstValueFrom(this.pushGateway.listSubscriptions());
      this.devices.set(Array.isArray(list) ? list : []);
    } catch {
      // Keep previous list if offline
    } finally {
      this.isLoadingDevices.set(false);
    }
  }

  async revokeDevice(id: string): Promise<boolean> {
    if (!this.pushGateway || typeof this.pushGateway.revokeSubscription !== 'function') {
      return false;
    }
    const previous = this.devices();
    this.devices.update((list) => list.filter((d) => d.id !== id));
    this.statusMessage.set(null);

    try {
      await firstValueFrom(this.pushGateway.revokeSubscription(id));
      this.statusMessage.set('Dispositivo desvinculado de las notificaciones.');
      return true;
    } catch (err) {
      this.devices.set(previous);
      this.statusMessage.set(extractApiErrorMessage(err, 'No se pudo desvincular el dispositivo.'));
      return false;
    }
  }

  async sendTestNotification(): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.statusMessage.set(null);

    try {
      if (this.isPushSubscribed() && this.pushGateway) {
        const res = await firstValueFrom(this.pushGateway.sendTest());
        this.statusMessage.set(
          res.sent > 0
            ? 'Notificación push de prueba enviada desde el servidor.'
            : 'No se pudo entregar la notificación push de prueba.'
        );
        return;
      }

      const shown = showSessionDesktopNotification(
        this.document.defaultView,
        'Santuario de Enfoque',
        'Así recibirás tus notificaciones cuando llegue la hora de un bloque o recordatorio.',
        { tag: `santuario-test-${Date.now()}` }
      );
      this.statusMessage.set(
        shown
          ? 'Notificación de prueba enviada a tu dispositivo.'
          : 'Activa primero los permisos de notificaciones para probar.'
      );
    } catch {
      this.statusMessage.set('No se pudo enviar la notificación de prueba.');
    } finally {
      this.isBusy.set(false);
    }
  }
}
