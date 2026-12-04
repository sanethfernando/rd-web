import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth/auth.store';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./landing/landing').then((m) => m.Landing) },
  {
    path: 'applicant',
    canActivate: [roleGuard('APPLICANT')],
    loadComponent: () => import('./applicant/upload/upload').then((m) => m.Upload),
  },
  {
    path: 'applicant/analysis/:id',
    canActivate: [roleGuard('APPLICANT')],
    loadComponent: () => import('./applicant/gap-analysis/gap-analysis').then((m) => m.GapAnalysis),
  },
  {
    path: 'applicant/analysis/:id/roadmap',
    canActivate: [roleGuard('APPLICANT')],
    loadComponent: () => import('./applicant/roadmap/roadmap').then((m) => m.Roadmap),
  },
  {
    path: 'recruiter',
    canActivate: [roleGuard('RECRUITER')],
    loadComponent: () => import('./recruiter/setup/setup').then((m) => m.Setup),
  },
  {
    path: 'recruiter/evaluations/:id',
    canActivate: [roleGuard('RECRUITER')],
    loadComponent: () => import('./recruiter/results/results').then((m) => m.Results),
  },
  { path: 'login', loadComponent: () => import('./auth/login').then((m) => m.Login) },
  { path: 'register', loadComponent: () => import('./auth/register').then((m) => m.Register) },
  {
    path: 'forgot-password',
    loadComponent: () => import('./auth/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./auth/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./account/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'history',
    canActivate: [authGuard],
    loadComponent: () => import('./account/history').then((m) => m.History),
  },
  { path: '**', redirectTo: '' },
];
