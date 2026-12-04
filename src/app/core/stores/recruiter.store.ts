import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  defer,
  filter,
  map,
  mergeMap,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { validateFile } from '../../shared/file-validation';
import { JdMode } from '../../shared/jd-input/jd-limits';
import { DocumentApi } from '../api/document.api';
import { ApiError } from '../error.interceptor';
import { DocumentOut, ExtractOut } from '../models/api.models';

export const MIN_CANDIDATES = 2;
export const MAX_CANDIDATES = 10;
const PARALLEL_FILES = 2;

export type RowStatus = 'queued' | 'uploading' | 'extracting' | 'ready' | 'failed';

export interface CandidateRow {
  key: number;
  file: File;
  status: RowStatus;
  docId?: string;
  /** True when this upload created the document, so removing the row may delete it. */
  ownsDocument?: boolean;
  candidate?: string;
  error?: string;
}

/**
 * Recruiter inputs and the CV processing queue. Lives outside the screen, so uploads keep running
 * and the list is kept while the user moves around.
 */
@Injectable({ providedIn: 'root' })
export class RecruiterStore {
  private readonly documents = inject(DocumentApi);

  readonly jdMode = signal<JdMode>('paste');
  readonly jdText = signal('');
  readonly jdDoc = signal<DocumentOut | null>(null);
  /** The pasted text that jdDoc was created from. */
  readonly uploadedJdText = signal<string | null>(null);

  readonly rows = signal<CandidateRow[]>([]);
  /** Files that were not added, with the reason. */
  readonly rejected = signal<string[]>([]);

  readonly readyRows = computed(() => this.rows().filter((r) => r.status === 'ready'));
  readonly pending = computed(
    () => this.rows().filter((r) => r.status !== 'ready' && r.status !== 'failed').length,
  );

  private nextKey = 1;
  private readonly queue = new Subject<number>();
  private readonly removed = new Subject<number>();

  constructor() {
    this.queue
      .pipe(
        mergeMap((key) => this.process(key), PARALLEL_FILES),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  addFiles(files: File[]): void {
    const rejected: string[] = [];
    for (const file of files) {
      const problem = validateFile(file);
      if (problem) {
        rejected.push(problem);
      } else if (this.rows().some((r) => r.file.name === file.name)) {
        rejected.push(`${file.name} is already in the list.`);
      } else if (this.rows().length >= MAX_CANDIDATES) {
        rejected.push(`${file.name}: the limit is ${MAX_CANDIDATES} CVs.`);
      } else {
        const row: CandidateRow = { key: this.nextKey++, file, status: 'queued' };
        this.rows.update((rows) => [...rows, row]);
        this.queue.next(row.key);
      }
    }
    this.rejected.set(rejected);
  }

  retry(key: number): void {
    if (this.find(key)?.status !== 'failed') return;
    this.patch(key, { status: 'queued', error: undefined });
    this.queue.next(key);
  }

  remove(key: number): void {
    const row = this.find(key);
    if (!row) return;
    this.removed.next(key);
    this.rows.update((rows) => rows.filter((r) => r.key !== key));
    this.rejected.set([]);
    if (row.docId && row.ownsDocument) {
      // Best effort: the backend refuses (409) if the document is already used in a result.
      this.documents.remove(row.docId).subscribe({ error: () => undefined });
    }
  }

  reset(): void {
    const keys = this.rows().map((r) => r.key);
    // Empty the list first, so a waiting file cannot start while the running ones are cancelled.
    this.rows.set([]);
    keys.forEach((key) => this.removed.next(key));
    this.rejected.set([]);
    this.jdMode.set('paste');
    this.jdText.set('');
    this.jdDoc.set(null);
    this.uploadedJdText.set(null);
  }

  /** Upload (if needed) then extract one CV. Errors stay on its row and never stop the queue. */
  private process(key: number): Observable<unknown> {
    return defer(() => {
      const row = this.find(key);
      if (!row) return EMPTY; // removed while waiting

      return this.documentFor(row).pipe(
        tap(() => this.patch(key, { status: 'extracting' })),
        switchMap(({ id, retrying }) => this.documents.extract(id, retrying)),
        tap((result) => this.markReady(key, result)),
        catchError((e: ApiError) => {
          this.patch(key, { status: 'failed', error: e.message });
          return EMPTY;
        }),
        takeUntil(this.removed.pipe(filter((k) => k === key))),
      );
    });
  }

  private documentFor(row: CandidateRow): Observable<{ id: string; retrying: boolean }> {
    // Already uploaded: this is a retry of the extraction only.
    if (row.docId) {
      return defer(() => [{ id: row.docId!, retrying: true }]);
    }
    this.patch(row.key, { status: 'uploading' });
    return this.documents.upload('CV', row.file).pipe(
      map((doc) => {
        // Identical content gets the same id from the backend; a CV must not be ranked twice.
        const twin = this.rows().find((r) => r.key !== row.key && r.docId === doc.id);
        if (twin) {
          const error: ApiError = {
            code: 'DUPLICATE',
            status: 0,
            message: `Same content as ${twin.file.name}`,
          };
          throw error;
        }
        this.patch(row.key, { docId: doc.id, ownsDocument: !doc.deduplicated });
        return { id: doc.id, retrying: false };
      }),
    );
  }

  private markReady(key: number, result: ExtractOut): void {
    const row = this.find(key);
    if (!row) return;
    const fileName = row.file.name.replace(/\.[^.]+$/, '');
    this.patch(key, { status: 'ready', candidate: result.profile?.name || fileName });
  }

  private find(key: number): CandidateRow | undefined {
    return this.rows().find((r) => r.key === key);
  }

  private patch(key: number, changes: Partial<CandidateRow>): void {
    this.rows.update((rows) => rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  }
}
