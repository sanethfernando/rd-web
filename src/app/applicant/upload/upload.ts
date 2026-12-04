import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, finalize, forkJoin, of, switchMap, tap } from 'rxjs';
import { ApplicantApi } from '../../core/api/applicant.api';
import { DocumentApi } from '../../core/api/document.api';
import { ApiError } from '../../core/error.interceptor';
import { DocumentOut } from '../../core/models/api.models';
import { ApplicantStore } from '../../core/stores/applicant.store';
import { FileDrop } from '../../shared/file-drop/file-drop';
import { validateFile } from '../../shared/file-validation';
import { Stepper } from '../../shared/stepper/stepper';

export const JD_MIN_CHARS = 100;
export const JD_MAX_CHARS = 20_000;

@Component({
  selector: 'app-upload',
  imports: [FileDrop, FormsModule, Stepper],
  templateUrl: './upload.html',
  styleUrl: './upload.scss',
})
export class Upload {
  private readonly documents = inject(DocumentApi);
  private readonly applicant = inject(ApplicantApi);
  private readonly router = inject(Router);
  protected readonly store = inject(ApplicantStore);

  protected readonly jdMin = JD_MIN_CHARS;
  protected readonly jdMax = JD_MAX_CHARS;

  readonly cvBusy = signal(false);
  readonly jdBusy = signal(false);
  readonly cvError = signal<string | null>(null);
  readonly jdError = signal<string | null>(null);
  /** Progress text while analysing; null when idle. */
  readonly stage = signal<string | null>(null);
  readonly analyzeError = signal<string | null>(null);

  readonly jdLength = computed(() => this.store.jdText().trim().length);
  readonly jdReady = computed(() =>
    this.store.jdMode() === 'file'
      ? this.store.jdDoc() !== null
      : this.jdLength() >= JD_MIN_CHARS && this.jdLength() <= JD_MAX_CHARS,
  );
  readonly canAnalyze = computed(
    () =>
      this.store.cvDoc() !== null &&
      this.jdReady() &&
      !this.cvBusy() &&
      !this.jdBusy() &&
      this.stage() === null,
  );

  onCvSelected(files: File[]): void {
    this.uploadFile('CV', files[0]);
  }

  onJdFileSelected(files: File[]): void {
    this.uploadFile('JD', files[0]);
  }

  setJdMode(mode: 'paste' | 'file'): void {
    if (mode === this.store.jdMode()) return;
    this.store.jdMode.set(mode);
    this.store.jdDoc.set(null);
    this.store.uploadedJdText.set(null);
    this.jdError.set(null);
  }

  analyze(): void {
    const cv = this.store.cvDoc();
    if (!cv || !this.canAnalyze()) return;
    this.analyzeError.set(null);
    this.stage.set('Preparing the job description…');

    this.jobDescription()
      .pipe(
        tap(() => this.stage.set('Extracting skills from your CV and the job description…')),
        switchMap((jd) =>
          forkJoin([this.documents.extract(cv.id), this.documents.extract(jd.id)]).pipe(
            tap(() => this.stage.set('Comparing your CV with the job…')),
            switchMap(() => this.applicant.analyze(cv.id, jd.id)),
          ),
        ),
        finalize(() => this.stage.set(null)),
      )
      .subscribe({
        next: (analysis) => this.router.navigate(['/applicant/analysis', analysis.analysisId]),
        error: (e: ApiError) => this.analyzeError.set(e.message),
      });
  }

  /** The JD document to analyse; pasted text is uploaded first if it is new or was edited. */
  private jobDescription(): Observable<DocumentOut> {
    const existing = this.store.jdDoc();
    if (this.store.jdMode() === 'file') return of(existing!);
    const text = this.store.jdText().trim();
    if (existing && this.store.uploadedJdText() === text) return of(existing);
    return this.documents.upload('JD', text).pipe(
      tap((doc) => {
        this.store.jdDoc.set(doc);
        this.store.uploadedJdText.set(text);
      }),
    );
  }

  private uploadFile(kind: 'CV' | 'JD', file: File | undefined): void {
    if (!file) return;
    const [busy, error, target] =
      kind === 'CV'
        ? [this.cvBusy, this.cvError, this.store.cvDoc]
        : [this.jdBusy, this.jdError, this.store.jdDoc];
    const problem = validateFile(file);
    error.set(problem);
    if (problem) return;

    busy.set(true);
    target.set(null);
    this.documents
      .upload(kind, file)
      .pipe(finalize(() => busy.set(false)))
      .subscribe({
        next: (doc) => target.set(doc),
        error: (e: ApiError) => error.set(e.message),
      });
  }
}
