import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { playSessionSound } from '../audio/session-sound.util';
import { AgendaItem } from '../models/agenda.model';
import { showSessionDesktopNotification } from '../notifications/session-notification.util';
import { AgendaService, formatLocalIsoDate } from './agenda.service';
import { LayoutService } from './layout.service';
import { formatTimeDisplay } from '../utils/time-format.util';

export function formatCurrentLocalHHmm(now: Date): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildAlarmKey(fecha: string, item: AgendaItem): string {
  return `santuario:alarm:${fecha}:${item.tipo}:${item.itemId}:${item.horaProgramada ?? ''}`;
}

@Injectable({
  providedIn: 'root',
})
export class AgendaAlarmService {
  private readonly document = inject(DOCUMENT);
  private readonly agendaService = inject(AgendaService);
  private readonly layoutService = inject(LayoutService);

  readonly activeAlarm = signal<AgendaItem | null>(null);

  private timerId: number | null = null;
  private visibilityListener: (() => void) | null = null;
  private firedKeys = new Set<string>();

  start(): void {
    const win = this.document.defaultView;
    if (!win || this.timerId !== null) return;

    this.checkNow();
    this.timerId = win.setInterval(() => this.checkNow(), 15_000);

    this.visibilityListener = () => {
      if (this.document.visibilityState === 'visible') {
        this.checkNow();
      }
    };
    this.document.addEventListener('visibilitychange', this.visibilityListener);
  }

  stop(): void {
    const win = this.document.defaultView;
    if (this.timerId !== null && win) {
      win.clearInterval(this.timerId);
    }
    this.timerId = null;

    if (this.visibilityListener) {
      this.document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }
  }

  dismissAlarm(): void {
    this.activeAlarm.set(null);
  }

  checkNow(now = new Date()): AgendaItem | null {
    const todayIso = formatLocalIsoDate(now);
    const todayAgenda = this.agendaService.todayAgenda();
    if (!todayAgenda || todayAgenda.fecha !== todayIso || todayAgenda.diaCerrado) {
      return null;
    }

    const currentHHmm = formatCurrentLocalHHmm(now);
    const dueItem = todayAgenda.items.find((item) => {
      if (item.completado || !item.horaProgramada) return false;
      const itemTime = item.horaProgramada.trim().slice(0, 5);
      if (itemTime !== currentHHmm) return false;
      return !this.hasAlreadyFired(todayIso, item);
    });

    if (!dueItem) return null;

    this.markFired(todayIso, dueItem);
    this.activeAlarm.set(dueItem);
    this.triggerAlertFeedback(todayIso, dueItem);
    return dueItem;
  }

  private triggerAlertFeedback(fecha: string, item: AgendaItem): void {
    const win = this.document.defaultView;
    if (this.layoutService.chimeEnabled()) {
      playSessionSound(win, 'focus_start', {
        profile: this.layoutService.soundProfile(),
        volume: this.layoutService.soundVolume(),
      });
    }

    if (this.layoutService.desktopNotifications()) {
      const subtitle =
        item.tipo === 'ENFOQUE'
          ? 'Enfoque profundo · Toca para iniciar en tu Santuario'
          : item.tipo === 'RUTINA'
            ? 'Hábito programado · Toca para marcar tu avance'
            : 'Recordatorio · Toca para completarlo en tu Agenda';
      const formattedTime = item.horaProgramada
        ? formatTimeDisplay(item.horaProgramada, this.layoutService.timeFormat())
        : '';
      const titlePrefix = formattedTime ? `${formattedTime} · ` : '';
      showSessionDesktopNotification(
        win,
        `${titlePrefix}${item.titulo}`,
        subtitle,
        {
          tag: buildAlarmKey(fecha, item),
          requireInteraction: true,
        }
      );
    }
  }

  private hasAlreadyFired(fecha: string, item: AgendaItem): boolean {
    const key = buildAlarmKey(fecha, item);
    if (this.firedKeys.has(key)) return true;
    try {
      return this.document.defaultView?.sessionStorage?.getItem(key) === '1';
    } catch {
      return false;
    }
  }

  private markFired(fecha: string, item: AgendaItem): void {
    const key = buildAlarmKey(fecha, item);
    this.firedKeys.add(key);
    try {
      this.document.defaultView?.sessionStorage?.setItem(key, '1');
    } catch {
      // Ignore restricted sessionStorage contexts.
    }
  }
}
