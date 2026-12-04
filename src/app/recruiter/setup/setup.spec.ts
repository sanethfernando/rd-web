import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { errorInterceptor } from '../../core/error.interceptor';
import { RecruiterStore } from '../../core/stores/recruiter.store';
import { Setup } from './setup';

describe('Setup (recruiter screen 5)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Setup>;
  let store: RecruiterStore;

  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Setup],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(RecruiterStore);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(Setup);
    await fixture.whenStable();
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  function readyCandidate(name: string) {
    store.addFiles([new File([name], `${name}.pdf`)]);
    http.expectOne('/api/documents').flush({ id: `doc_${name}` });
    http.expectOne((r) => r.url === `/api/documents/doc_${name}/extract`).flush({ profile: {} });
  }

  it('needs two ready CVs and a job description', async () => {
    store.jdText.set('x'.repeat(120));
    readyCandidate('a');
    await fixture.whenStable();
    expect(fixture.componentInstance.canEvaluate()).toBe(false);
    expect(text()).toContain('at least 2 ready CVs are needed');

    readyCandidate('b');
    await fixture.whenStable();
    expect(fixture.componentInstance.canEvaluate()).toBe(true);

    store.jdText.set('short');
    expect(fixture.componentInstance.canEvaluate()).toBe(false);
  });

  it('waits while a file is still processing, and shows a failed file with Retry', async () => {
    store.jdText.set('x'.repeat(120));
    readyCandidate('a');
    readyCandidate('b');
    store.addFiles([new File(['c'], 'c.pdf')]);
    expect(fixture.componentInstance.canEvaluate()).toBe(false);

    http
      .expectOne('/api/documents')
      .flush(
        { error: { code: 'EMPTY_TEXT', message: 'No readable text.' } },
        { status: 422, statusText: 'x' },
      );
    await fixture.whenStable();
    expect(text()).toContain('No readable text.');
    expect(text()).toContain('failed files will be left out');
    expect(text()).toContain('Retry');
    expect(fixture.componentInstance.canEvaluate()).toBe(true);
  });

  it('evaluates only the ready CVs and opens the result', () => {
    store.jdText.set('Senior Backend Engineer. '.repeat(5));
    readyCandidate('a');
    readyCandidate('b');
    store.addFiles([new File(['bad'], 'bad.pdf')]);
    http.expectOne('/api/documents').flush(null, { status: 500, statusText: 'x' });

    fixture.componentInstance.evaluate();
    http.expectOne('/api/documents').flush({ id: 'doc_jd' });
    http.expectOne((r) => r.url === '/api/documents/doc_jd/extract').flush({});
    const evaluation = http.expectOne('/api/recruiter/evaluations');
    expect(evaluation.request.body).toEqual({
      jdDocumentId: 'doc_jd',
      cvDocumentIds: ['doc_a', 'doc_b'],
    });
    evaluation.flush({ evaluationId: 'eva_1' });

    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([
      '/recruiter/evaluations',
      'eva_1',
    ]);
  });
});
