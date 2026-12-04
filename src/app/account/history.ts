import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthApi } from '../core/api/auth.api';
import { AuthStore } from '../core/auth/auth.store';
import { ApiError } from '../core/error.interceptor';
import { HistoryEntry } from '../core/models/api.models';

@Component({
  selector: 'app-history',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="d-flex flex-column gap-4">
      <div>
        <h1 class="h3 fw-bold mb-1">My history</h1>
        <p class="text-secondary mb-0">
          Analyses and evaluations you ran while logged in as {{ auth.user()?.name }}.
        </p>
      </div>

      @if (loading()) {
        <p class="text-secondary" role="status">
          <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Loading…
        </p>
      } @else if (error(); as message) {
        <div class="alert alert-gap" role="alert">{{ message }}</div>
      } @else if (!items().length) {
        <div class="app-card p-4 text-center d-flex flex-column gap-3 align-items-center">
          <p class="text-secondary mb-0">
            Nothing yet. Results you create while logged in will appear here.
          </p>
          <div class="d-flex gap-2">
            <a class="btn btn-primary btn-sm" routerLink="/applicant">Analyse a CV</a>
            <a class="btn btn-outline-primary btn-sm" routerLink="/recruiter"
              >Evaluate candidates</a
            >
          </div>
        </div>
      } @else {
        <div class="app-card p-0">
          <ul class="list-group list-group-flush">
            @for (item of items(); track item.id) {
              <li
                class="list-group-item d-flex align-items-center justify-content-between gap-3 py-3"
              >
                <div class="min-w-0">
                  <span
                    class="badge me-2"
                    [class]="item.kind === 'analysis' ? 'badge-soft-blue' : 'badge-soft-gray'"
                  >
                    {{ item.kind === 'analysis' ? 'Applicant' : 'Recruiter' }}
                  </span>
                  <span class="fw-semibold">{{ item.title }}</span>
                  <div class="small text-secondary text-truncate">
                    {{ item.detail }} · {{ item.createdAt | date: 'medium' }}
                  </div>
                </div>
                <div class="d-flex align-items-center gap-3 flex-shrink-0">
                  <span class="fw-bold" [attr.aria-label]="'Score ' + item.score">{{
                    item.score
                  }}</span>
                  <a class="btn btn-outline-primary btn-sm" [routerLink]="link(item)">Open</a>
                </div>
              </li>
            }
          </ul>
        </div>
      }
    </div>
  `,
})
export class History {
  private readonly api = inject(AuthApi);
  protected readonly auth = inject(AuthStore);

  protected readonly items = signal<HistoryEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.api.history().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (e: ApiError) => {
        this.error.set(e.message);
        this.loading.set(false);
      },
    });
  }

  protected link(item: HistoryEntry): string[] {
    return item.kind === 'analysis'
      ? ['/applicant/analysis', item.id]
      : ['/recruiter/evaluations', item.id];
  }
}
