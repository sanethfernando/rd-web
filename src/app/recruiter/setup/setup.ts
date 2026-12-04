import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, of, switchMap, tap } from 'rxjs';
import { DocumentApi } from '../../core/api/document.api';
import { RecruiterApi } from '../../core/api/recruiter.api';
import { ApiError } from '../../core/error.interceptor';
import { DocumentOut } from '../../core/models/api.models';
import {
  MAX_CANDIDATES,
  MIN_CANDIDATES,
  RecruiterStore,
  RowStatus,
} from '../../core/stores/recruiter.store';
import { FileDrop } from '../../shared/file-drop/file-drop';
import { validateFile } from '../../shared/file-validation';
import { JdInput } from '../../shared/jd-input/jd-input';
import { JD_MAX_CHARS, JD_MIN_CHARS, JdMode } from '../../shared/jd-input/jd-limits';

const STATUS: Record<RowStatus, { label: string; css: string }> = {
  queued: { label: 'Waiting…', css: 'badge-soft-gray' },
  uploading: { label: 'Uploading…', css: 'badge-soft-gray' },
  extracting: { label: 'Extracting skills…', css: 'badge-soft-gray' },
  ready: { label: 'Ready', css: 'badge-soft-blue' },
  failed: { label: 'Failed', css: 'badge-soft-orange' },
};

@Component({
  selector: 'app-setup',
  imports: [FileDrop, JdInput],
  templateUrl: './setup.html',
  styleUrl: './setup.scss',
})
export class Setup {
  private readonly documents = inject(DocumentApi);
  private readonly recruiter = inject(RecruiterApi);
  private readonly router = inject(Router);
  protected readonly store = inject(RecruiterStore);

  protected readonly status = STATUS;
  protected readonly maxCandidates = MAX_CANDIDATES;

  readonly jdBusy = signal(false);
  readonly jdError = signal<string | null>(null);
  /** Progress text while evaluating; null when idle. */
  readonly stage = signal<string | null>(null);
  readonly evaluateError = signal<string | null>(null);

  readonly jdReady = computed(() => {
    if (this.store.jdMode() === 'file') return this.store.jdDoc() !== null;
    const length = this.store.jdText().trim().length;
    return length >= JD_MIN_CHARS && length <= JD_MAX_CHARS;
  });
  readonly canEvaluate = computed(
    () =>
      this.jdReady() &&
      !this.jdBusy() &&
      this.stage() === null &&
      this.store.pending() === 0 &&
      this.store.readyRows().length >= MIN_CANDIDATES,
  );
  /** Says what is still needed, or what will be evaluated. */
  readonly hint = computed(() => {
    const total = this.store.rows().length;
    const ready = this.store.readyRows().length;
    const count = total ? `${ready} of ${total} CVs ready` : 'No CVs added yet';
    if (this.store.pending() > 0) return `${count} · waiting for the rest to finish`;
    if (ready < MIN_CANDIDATES) return `${count} · at least ${MIN_CANDIDATES} ready CVs are needed`;
    if (!this.jdReady()) return `${count} · add the job description`;
    return ready < total ? `${count} · failed files will be left out` : count;
  });

  setJdMode(mode: JdMode): void {
    if (mode === this.store.jdMode()) return;
    this.store.jdMode.set(mode);
    this.store.jdDoc.set(null);
    this.store.uploadedJdText.set(null);
    this.jdError.set(null);
  }

  onJdFileSelected(files: File[]): void {
    const file = files[0];
    if (!file) return;
    const problem = validateFile(file);
    this.jdError.set(problem);
    if (problem) return;

    this.jdBusy.set(true);
    this.store.jdDoc.set(null);
    this.documents
      .upload('JD', file)
      .pipe(finalize(() => this.jdBusy.set(false)))
      .subscribe({
        next: (doc) => this.store.jdDoc.set(doc),
        error: (e: ApiError) => this.jdError.set(e.message),
      });
  }

  evaluate(): void {
    if (!this.canEvaluate()) return;
    const cvIds = this.store.readyRows().map((r) => r.docId!);
    this.evaluateError.set(null);
    this.stage.set('Preparing the job description…');

    this.jobDescription()
      .pipe(
        tap(() => this.stage.set('Reading the job requirements…')),
        switchMap((jd) =>
          this.documents.extract(jd.id).pipe(
            tap(() => this.stage.set(`Comparing ${cvIds.length} candidates…`)),
            switchMap(() => this.recruiter.evaluate(jd.id, cvIds)),
          ),
        ),
        finalize(() => this.stage.set(null)),
      )
      .subscribe({
        next: (result) => this.router.navigate(['/recruiter/evaluations', result.evaluationId]),
        error: (e: ApiError) => this.evaluateError.set(e.message),
      });
  }

  /** The JD document to use; pasted text is uploaded first if it is new or was edited. */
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
}
