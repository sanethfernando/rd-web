import { TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { ApplicantApi } from '../../core/api/applicant.api';
import { ApiError } from '../../core/error.interceptor';
import { Analysis } from '../../core/models/api.models';
import { FallbackBanner } from '../../shared/fallback-banner';
import { MatchRing } from '../../shared/match-ring';
import { Stepper } from '../../shared/stepper/stepper';

import { analysisReport } from '../../shared/report';
import { ReportActions } from '../../shared/report-actions';

@Component({
  selector: 'app-gap-analysis',
  imports: [ReportActions, FallbackBanner, MatchRing, RouterLink, Stepper, TitleCasePipe],
  templateUrl: './gap-analysis.html',
  styleUrl: './gap-analysis.scss',
})
export class GapAnalysis {
  protected readonly toReport = analysisReport;
  private readonly applicant = inject(ApplicantApi);
  private readonly router = inject(Router);

  /** Analysis id from the route. */
  readonly id = input.required<string>();

  readonly analysis = signal<Analysis | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly retrying = signal(false);
  readonly retryError = signal<string | null>(null);

  readonly experience = computed(() => {
    const gap = this.analysis()?.experienceGap;
    if (!gap || gap.requiredYears == null) return null;
    return gap.candidateYears == null
      ? `Experience: ${gap.requiredYears} yrs required, not stated in CV`
      : `Experience: ${gap.candidateYears} yrs of ${gap.requiredYears} required`;
  });

  constructor() {
    // Reloads whenever the id changes, including after "Retry with AI" opens a new analysis.
    toObservable(this.id)
      .pipe(
        tap(() => {
          this.analysis.set(null);
          this.loading.set(true);
          this.loadError.set(null);
          this.retryError.set(null);
        }),
        switchMap((id) =>
          this.applicant.get(id).pipe(
            catchError((e: ApiError) => {
              this.loadError.set(e.message);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((analysis) => {
        this.analysis.set(analysis);
        this.loading.set(false);
      });
  }

  retryWithAi(): void {
    const current = this.analysis();
    if (!current || this.retrying()) return;
    this.retrying.set(true);
    this.retryError.set(null);
    this.applicant
      .analyze(current.cvDocumentId, current.jdDocumentId, true)
      .pipe(finalize(() => this.retrying.set(false)))
      .subscribe({
        next: (next) => {
          this.analysis.set(next);
          if (next.analysisId !== this.id()) {
            this.router.navigate(['/applicant/analysis', next.analysisId], { replaceUrl: true });
          }
        },
        error: (e: ApiError) => this.retryError.set(e.message),
      });
  }
}
