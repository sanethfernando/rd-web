import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { errorInterceptor } from '../../core/error.interceptor';
import { ApplicantStore } from '../../core/stores/applicant.store';
import { Upload } from './upload';

const doc = (id: string, kind: 'CV' | 'JD') => ({
  id,
  kind,
  filename: kind === 'CV' ? 'cv.pdf' : null,
  charCount: 1200,
  preview: 'Preview…',
  warnings: [],
});

describe('Upload (applicant screen 2)', () => {
  let http: HttpTestingController;
  let component: Upload;
  let store: ApplicantStore;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Upload],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ApplicantStore);
    store.reset();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Upload);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('rejects an unsupported file without calling the backend', () => {
    component.onCvSelected([new File(['x'], 'photo.png')]);
    expect(component.cvError()).toContain('only PDF, DOCX or TXT');
    http.expectNone('/api/documents');
  });

  it('shows the backend error message when the upload fails', () => {
    component.onCvSelected([new File(['x'], 'scan.pdf')]);
    http
      .expectOne('/api/documents')
      .flush(
        { error: { code: 'EMPTY_TEXT', message: 'No readable text. Is this a scanned PDF?' } },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    expect(component.cvError()).toBe('No readable text. Is this a scanned PDF?');
    expect(store.cvDoc()).toBeNull();
  });

  it('keeps Analyze disabled until the job description is long enough', () => {
    store.cvDoc.set(doc('doc_cv', 'CV'));
    store.jdText.set('too short');
    expect(component.canAnalyze()).toBe(false);
    store.jdText.set('x'.repeat(100));
    expect(component.canAnalyze()).toBe(true);
  });

  it('uploads the pasted JD, extracts both documents, analyses, then opens the result', () => {
    const navigate = vi.mocked(router.navigate);
    component.onCvSelected([new File(['cv text'], 'cv.pdf')]);
    const cvUpload = http.expectOne('/api/documents');
    expect((cvUpload.request.body as FormData).get('kind')).toBe('CV');
    cvUpload.flush(doc('doc_cv', 'CV'));

    store.jdText.set('Senior Backend Engineer. '.repeat(5));
    component.analyze();

    const jdUpload = http.expectOne('/api/documents');
    expect((jdUpload.request.body as FormData).get('text')).toBe(store.jdText().trim());
    jdUpload.flush(doc('doc_jd', 'JD'));

    http.expectOne((r) => r.url === '/api/documents/doc_cv/extract').flush({});
    http.expectOne((r) => r.url === '/api/documents/doc_jd/extract').flush({});

    const analyze = http.expectOne('/api/applicant/analyses');
    expect(analyze.request.body).toEqual({
      cvDocumentId: 'doc_cv',
      jdDocumentId: 'doc_jd',
      force: false,
    });
    analyze.flush({ analysisId: 'ana_1' });

    expect(navigate).toHaveBeenCalledWith(['/applicant/analysis', 'ana_1']);
    expect(component.stage()).toBeNull();
  });

  it('does not upload the same pasted JD twice', () => {
    store.cvDoc.set(doc('doc_cv', 'CV'));
    store.jdText.set('y'.repeat(150));
    store.jdDoc.set(doc('doc_jd', 'JD'));
    store.uploadedJdText.set('y'.repeat(150));
    component.analyze();
    http.expectNone('/api/documents');
    http.match((r) => r.url.endsWith('/extract')).forEach((r) => r.flush({}));
    http.expectOne('/api/applicant/analyses').flush({ analysisId: 'ana_2' });
  });
});
