import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { RecruiterApi } from '../../core/api/recruiter.api';
import { ApiError } from '../../core/error.interceptor';
import { Evaluation } from '../../core/models/api.models';
import { RecruiterStore } from '../../core/stores/recruiter.store';
import { FallbackBanner } from '../../shared/fallback-banner';
import { ComparisonTab } from './comparison-tab/comparison-tab';
import { GraphTab } from './graph-tab/graph-tab';
import { RankingTab } from './ranking-tab/ranking-tab';

type Tab = 'ranking' | 'comparison' | 'graph';

import { evaluationReport } from '../../shared/report';
import { ReportActions } from '../../shared/report-actions';

@Component({
  selector: 'app-results',
  imports: [ReportActions, ComparisonTab, FallbackBanner, GraphTab, RankingTab],
  templateUrl: './results.html',
  styleUrl: './results.scss',
})
export class Results {
  protected readonly toReport = evaluationReport;
  private readonly recruiter = inject(RecruiterApi);
  private readonly router = inject(Router);
  private readonly store = inject(RecruiterStore);

  /** Evaluation id from the route. */
  readonly id = input.required<string>();

  protected readonly tabs: { key: Tab; label: string }[] = [
    { key: 'ranking', label: 'Ranking & recommendation' },
    { key: 'comparison', label: 'Comparison' },
    { key: 'graph', label: 'Knowledge graph' },
  ];
  readonly tab = signal<Tab>('ranking');
  /** The graph is only requested once its tab is first opened, then kept. */
  readonly graphOpened = signal(false);

  readonly evaluation = signal<Evaluation | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly retrying = signal(false);
  readonly retryError = signal<string | null>(null);

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => {
          this.evaluation.set(null);
          this.loading.set(true);
          this.loadError.set(null);
          this.retryError.set(null);
          this.tab.set('ranking');
          this.graphOpened.set(false);
        }),
        switchMap((id) =>
          this.recruiter.get(id).pipe(
            catchError((e: ApiError) => {
              this.loadError.set(e.message);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((evaluation) => {
        this.evaluation.set(evaluation);
        this.loading.set(false);
      });
  }

  select(tab: Tab): void {
    this.tab.set(tab);
    if (tab === 'graph') this.graphOpened.set(true);
  }

  retryWithAi(): void {
    const current = this.evaluation();
    if (!current?.jdDocumentId || this.retrying()) return;
    this.retrying.set(true);
    this.retryError.set(null);
    this.recruiter
      .evaluate(
        current.jdDocumentId,
        current.ranking.map((c) => c.candidateId),
      )
      .pipe(finalize(() => this.retrying.set(false)))
      .subscribe({
        next: (next) => this.router.navigate(['/recruiter/evaluations', next.evaluationId]),
        error: (e: ApiError) => this.retryError.set(e.message),
      });
  }

  newEvaluation(): void {
    this.store.reset();
    this.router.navigate(['/recruiter']);
  }
}
