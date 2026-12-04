import { Injectable, signal } from '@angular/core';
import { DocumentOut } from '../models/api.models';

/** Keeps the applicant's inputs while they move between screens, so "Back" does not lose them. */
@Injectable({ providedIn: 'root' })
export class ApplicantStore {
  readonly cvDoc = signal<DocumentOut | null>(null);
  readonly jdDoc = signal<DocumentOut | null>(null);
  readonly jdMode = signal<'paste' | 'file'>('paste');
  readonly jdText = signal('');
  /** The pasted text that jdDoc was created from; a different value means it must be uploaded again. */
  readonly uploadedJdText = signal<string | null>(null);

  reset(): void {
    this.cvDoc.set(null);
    this.jdDoc.set(null);
    this.jdMode.set('paste');
    this.jdText.set('');
    this.uploadedJdText.set(null);
  }
}
