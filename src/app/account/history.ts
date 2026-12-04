import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthApi } from '../core/api/auth.api';
import { AuthStore } from '../core/auth/auth.store';
import { ApiError } from '../core/error.interceptor';
import { HistoryEntry } from '../core/models/api.models';

type Filter = 'all' | HistoryEntry['kind'];

@Component({
  selector: 'app-history',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="d-flex flex-column gap-4">
      <div class="d-flex flex-wrap justify-content-between align-items-end gap-3">
        <div>
          <h1 class="h3 fw-bold mb-1">My history</h1>
          <p class="text-secondary mb-0">
            Analyses and evaluations you ran while logged in as {{ auth.user()?.name }}.
          </p>
        </div>
        @if (items().length) {
          <span class="count">{{ items().length }} saved</span>
        }
      </div>

      @if (loading()) {
        <div class="app-card p-0" aria-busy="true">
          @for (row of [1, 2, 3]; track row) {
            <div class="skeleton-row"><span></span><span></span></div>
          }
        </div>
      } @else if (error(); as message) {
        <div class="alert alert-gap mb-0" role="alert">{{ message }}</div>
      } @else if (!items().length) {
        <div class="app-card empty">
          <h2 class="h5 fw-semibold">Nothing saved yet</h2>
          <p class="text-secondary">Results you create while logged in will appear here.</p>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            @if (auth.user()?.role !== 'RECRUITER') {
              <a class="btn btn-primary" routerLink="/applicant">Analyse a CV</a>
            }
            @if (auth.user()?.role !== 'APPLICANT') {
              <a class="btn btn-outline-primary" routerLink="/recruiter">Evaluate candidates</a>
            }
          </div>
        </div>
      } @else {
        <div class="row g-3">
          @for (stat of stats(); track stat.label) {
            <div class="col-sm-4">
              <div class="app-card stat">
                <div class="label">{{ stat.label }}</div>
                <div class="value">{{ stat.value }}</div>
              </div>
            </div>
          }
        </div>

        <section class="app-card p-0">
          <div class="toolbar">
            @if (hasBothKinds()) {
              <div class="segmented" role="group" aria-label="Show">
                @for (option of filters; track option.key) {
                  <button
                    type="button"
                    [class.active]="filter() === option.key"
                    [attr.aria-pressed]="filter() === option.key"
                    (click)="filter.set(option.key)"
                  >
                    {{ option.label }}
                  </button>
                }
              </div>
            }
            <input
              class="form-control search"
              type="search"
              placeholder="Search by role or detail"
              aria-label="Search history"
              [value]="query()"
              (input)="query.set($any($event.target).value)"
            />
          </div>

          <ul class="list-unstyled mb-0">
            @for (item of shown(); track item.id) {
              <li>
                <a class="entry" [routerLink]="link(item)">
                  <span class="kind" [class.is-recruiter]="item.kind === 'evaluation'">
                    {{ item.kind === 'analysis' ? 'Applicant' : 'Recruiter' }}
                  </span>
                  <span class="text">
                    <span class="title">{{ item.title }}</span>
                    <span class="detail">
                      {{ item.detail }} · {{ item.createdAt | date: 'd MMM y, h:mm a' }}
                    </span>
                  </span>
                  <span class="score" [class]="band(item.score)">
                    {{ item.score }}<small>/100</small>
                  </span>
                  <span class="chevron" aria-hidden="true">›</span>
                </a>
              </li>
            } @empty {
              <li class="none">No results match your search.</li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    .count {
      padding: 4px 12px;
      border-radius: 999px;
      background: var(--app-primary-soft);
      color: var(--app-primary-dark);
      font-size: 13px;
      font-weight: 600;
    }
    .stat {
      padding: 18px 20px;
    }
    .label {
      color: var(--app-muted);
      font-size: 13px;
      font-weight: 500;
    }
    .value {
      margin-top: 4px;
      color: #0f172a;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--app-border);
    }
    .segmented {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      border-radius: 10px;
      background: #f1f5f9;
    }
    .segmented button {
      padding: 6px 14px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: #334155;
      font-size: 14px;
      font-weight: 500;
    }
    .segmented button.active {
      background: #fff;
      color: var(--app-primary);
      font-weight: 600;
      box-shadow: 0 1px 2px rgb(15 23 42 / 10%);
    }
    .search {
      max-width: 280px;
      margin-left: auto;
    }
    .entry {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--app-border);
      color: inherit;
      text-decoration: none;
      transition: background-color 0.15s ease;
    }
    li:last-child .entry {
      border-bottom: 0;
    }
    .entry:hover {
      background: #f8fafc;
    }
    .entry:hover .chevron {
      color: var(--app-primary);
      transform: translateX(2px);
    }
    .kind {
      flex: none;
      width: 88px;
      padding: 4px 0;
      border-radius: 6px;
      background: var(--app-primary-soft);
      color: var(--app-primary-dark);
      font-size: 12px;
      font-weight: 600;
      text-align: center;
    }
    .kind.is-recruiter {
      background: #f1f5f9;
      color: #334155;
    }
    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .title {
      color: #0f172a;
      font-weight: 600;
    }
    .detail {
      overflow: hidden;
      color: var(--app-muted);
      font-size: 13px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .score {
      flex: none;
      min-width: 72px;
      padding: 4px 10px;
      border-radius: 8px;
      font-weight: 700;
      text-align: center;
    }
    .score small {
      margin-left: 1px;
      font-size: 11px;
      font-weight: 500;
      opacity: 0.75;
    }
    .score.high {
      background: #dcfce7;
      color: #166534;
    }
    .score.mid {
      background: #fef3c7;
      color: #92400e;
    }
    .score.low {
      background: var(--app-gap-soft);
      color: #9a3412;
    }
    .chevron {
      color: #94a3b8;
      font-size: 22px;
      line-height: 1;
      transition: transform 0.15s ease;
    }
    .none {
      padding: 32px 20px;
      color: var(--app-muted);
      text-align: center;
    }
    .empty {
      padding: 48px 24px;
      text-align: center;
    }
    .skeleton-row {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 18px 20px;
      border-bottom: 1px solid var(--app-border);
    }
    .skeleton-row span {
      height: 12px;
      border-radius: 6px;
      background: linear-gradient(90deg, #eef2f7, #e2e8f0, #eef2f7);
      background-size: 200% 100%;
      animation: shimmer 1.2s infinite;
    }
    .skeleton-row span:first-child {
      width: 40%;
    }
    .skeleton-row span:last-child {
      width: 65%;
    }
    @keyframes shimmer {
      to {
        background-position: -200% 0;
      }
    }
    @media (max-width: 575.98px) {
      .kind,
      .chevron {
        display: none;
      }
      .search {
        max-width: none;
        margin-left: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .skeleton-row span {
        animation: none;
      }
      .entry,
      .chevron {
        transition: none;
      }
    }
  `,
})
export class History {
  private readonly api = inject(AuthApi);
  protected readonly auth = inject(AuthStore);

  protected readonly items = signal<HistoryEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');

  protected readonly filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'analysis', label: 'Applicant' },
    { key: 'evaluation', label: 'Recruiter' },
  ];

  protected readonly hasBothKinds = computed(
    () => new Set(this.items().map((i) => i.kind)).size > 1,
  );

  protected readonly shown = computed(() => {
    const words = this.query().trim().toLowerCase();
    return this.items().filter(
      (i) =>
        (this.filter() === 'all' || i.kind === this.filter()) &&
        (!words || `${i.title} ${i.detail}`.toLowerCase().includes(words)),
    );
  });

  protected readonly stats = computed(() => {
    const scores = this.items().map((i) => i.score);
    return [
      { label: 'Saved results', value: scores.length },
      {
        label: 'Average score',
        value: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      },
      { label: 'Best score', value: Math.max(...scores) },
    ];
  });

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

  protected band(score: number): string {
    return score >= 75 ? 'high' : score >= 50 ? 'mid' : 'low';
  }

  protected link(item: HistoryEntry): string[] {
    return item.kind === 'analysis'
      ? ['/applicant/analysis', item.id]
      : ['/recruiter/evaluations', item.id];
  }
}
