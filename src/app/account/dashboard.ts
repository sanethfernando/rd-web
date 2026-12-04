import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthApi } from '../core/api/auth.api';
import { AuthStore } from '../core/auth/auth.store';
import { ApiError } from '../core/error.interceptor';
import { HistoryEntry } from '../core/models/api.models';

/** The landing page after login; its content depends on the account's role. */
@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="d-flex flex-column gap-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 class="h3 fw-bold mb-1">{{ view().title }}</h1>
          <p class="text-secondary mb-0">Welcome, {{ auth.user()?.name }}.</p>
        </div>
        <a class="btn btn-primary" [routerLink]="view().start">{{ view().action }}</a>
      </div>

      @if (error(); as message) {
        <div class="alert alert-gap mb-0" role="alert">{{ message }}</div>
      }

      <div class="row g-3">
        @for (stat of stats(); track stat.label) {
          <div class="col-sm-4">
            <div class="app-card p-3 h-100">
              <div class="small text-secondary">{{ stat.label }}</div>
              <div class="h3 fw-bold mb-0">{{ stat.value }}</div>
            </div>
          </div>
        }
      </div>

      <section class="app-card p-4">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h2 class="h5 fw-semibold mb-0">Recent {{ view().noun }}</h2>
          <a class="small" routerLink="/history">View all</a>
        </div>
        <ul class="list-group list-group-flush">
          @for (item of items().slice(0, 5); track item.id) {
            <li class="list-group-item px-0 d-flex justify-content-between gap-3">
              <div>
                <a class="fw-semibold" [routerLink]="[view().open, item.id]">{{ item.title }}</a>
                <div class="small text-secondary">
                  {{ item.detail }} · {{ item.createdAt | date: 'medium' }}
                </div>
              </div>
              <strong>{{ item.score }}</strong>
            </li>
          } @empty {
            <li class="list-group-item px-0 text-secondary">Nothing here yet.</li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class Dashboard {
  protected readonly auth = inject(AuthStore);
  private readonly history = signal<HistoryEntry[]>([]);
  protected readonly error = signal<string | null>(null);

  /** The account's role; for an account without one, the kind of its latest result. */
  private readonly role = computed(
    () =>
      this.auth.user()?.role ??
      (this.history()[0]?.kind === 'evaluation' ? 'RECRUITER' : 'APPLICANT'),
  );

  protected readonly view = computed(() =>
    this.role() === 'RECRUITER'
      ? {
          title: 'Recruiter dashboard',
          action: 'New evaluation',
          start: '/recruiter',
          open: '/recruiter/evaluations',
          kind: 'evaluation',
          noun: 'evaluations',
        }
      : {
          title: 'Applicant dashboard',
          action: 'Analyse a CV',
          start: '/applicant',
          open: '/applicant/analysis',
          kind: 'analysis',
          noun: 'analyses',
        },
  );
  protected readonly items = computed(() =>
    this.history().filter((i) => i.kind === this.view().kind),
  );
  protected readonly stats = computed(() => {
    const scores = this.items().map((i) => i.score);
    const average = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : '-';
    return [
      { label: `Total ${this.view().noun}`, value: scores.length },
      { label: 'Average score', value: average },
      { label: 'Best score', value: scores.length ? Math.max(...scores) : '-' },
    ];
  });

  constructor() {
    inject(AuthApi)
      .history()
      .subscribe({
        next: (items) => this.history.set(items),
        error: (e: ApiError) => this.error.set(e.message),
      });
  }
}
