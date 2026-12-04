import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./landing/landing').then((m) => m.Landing) },
  {
    path: 'applicant',
    loadComponent: () => import('./applicant/upload/upload').then((m) => m.Upload),
  },
  {
    path: 'applicant/analysis/:id',
    loadComponent: () => import('./applicant/gap-analysis/gap-analysis').then((m) => m.GapAnalysis),
  },
  {
    path: 'applicant/analysis/:id/roadmap',
    loadComponent: () => import('./applicant/roadmap/roadmap').then((m) => m.Roadmap),
  },
  {
    path: 'recruiter',
    loadComponent: () => import('./recruiter/setup/setup').then((m) => m.Setup),
  },
  {
    path: 'recruiter/evaluations/:id',
    loadComponent: () => import('./recruiter/results/results').then((m) => m.Results),
  },
  { path: '**', redirectTo: '' },
];
