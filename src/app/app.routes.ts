import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/pages/login-page/login-page.component').then(m => m.LoginPageComponent)
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/pages/register-page/register-page.component').then(m => m.RegisterPageComponent)
  },

  {
    path: '',
    loadComponent: () => import('./layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./features/dashboard/pages/dashboard-page/dashboard-page.component').then(m => m.DashboardPageComponent)
      },
      {
        path: 'agenda',
        loadComponent: () => import('./features/agenda/pages/agenda-page/agenda.page').then(m => m.AgendaPage)
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/pages/calendar-page/calendar.page').then(m => m.CalendarPage)
      },
      {
        path: 'sanctuary',
        loadComponent: () => import('./features/tarea-enfoque/pages/focus-sanctuary/focus-sanctuary.page').then(m => m.FocusSanctuaryPage)
      },
      {
        path: 'bitacora',
        loadComponent: () => import('./features/bitacora/pages/bitacora-page/bitacora.page').then(m => m.BitacoraPage)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
