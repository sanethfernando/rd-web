import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { errorInterceptor } from '../../core/error.interceptor';
import { Analysis } from '../../core/models/api.models';
import { GapAnalysis } from './gap-analysis';

const analysis = (changes: Partial<Analysis> = {}): Analysis => ({
  analysisId: 'ana_1',
  cvDocumentId: 'doc_cv',
  jdDocumentId: 'doc_jd',
  jdTitle: 'Senior Backend Engineer',
  matchScore: 64,
  summary: 'Strong Python base.',
  have: [{ requirement: 'Python', type: 'skill', evidence: 'Django APIs', strength: 'strong' }],
  missing: [
    {
      requirement: 'AWS',
      type: 'skill',
      importance: 'required',
      priority: 'high',
      gapDetail: 'No cloud work.',
    },
  ],
  experienceGap: { requiredYears: 5, candidateYears: 4 },
  meta: { source: 'llm', attempts: 1, durationMs: 10, warnings: [] },
  ...changes,
});

describe('GapAnalysis (applicant screen 3)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GapAnalysis>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
  const button = (label: string) =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
      b.textContent!.includes(label),
    );

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [GapAnalysis],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(GapAnalysis);
    fixture.componentRef.setInput('id', 'ana_1');
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  async function respond(body: Analysis) {
    http.expectOne('/api/applicant/analyses/ana_1').flush(body);
    await fixture.whenStable();
  }

  it('shows the score and both columns, with no fallback banner for AI results', async () => {
    await respond(analysis());
    expect(text()).toContain('64%');
    expect(text()).toContain('What You Have (1)');
    expect(text()).toContain("What You Haven't (1)");
    expect(text()).toContain('Required · High');
    expect(text()).toContain('Experience: 4 yrs of 5 required');
    expect(text()).not.toContain('rule-based results');
  });

  it('handles empty lists and unknown experience', async () => {
    await respond(
      analysis({ missing: [], experienceGap: { requiredYears: null, candidateYears: null } }),
    );
    expect(text()).toContain('No gaps found for this job.');
    expect(text()).not.toContain('Experience:');
  });

  it('shows the backend message when the analysis cannot be loaded', async () => {
    http
      .expectOne('/api/applicant/analyses/ana_1')
      .flush(
        { error: { code: 'NOT_FOUND', message: 'Analysis not found.' } },
        { status: 404, statusText: 'Not Found' },
      );
    await fixture.whenStable();
    expect(text()).toContain('Analysis not found.');
  });

  it('retries with force=true and opens the new analysis', async () => {
    await respond(
      analysis({ meta: { source: 'fallback', attempts: null, durationMs: null, warnings: [] } }),
    );
    expect(text()).toContain('rule-based results');

    button('Retry with AI')!.click();
    const retry = http.expectOne('/api/applicant/analyses');
    expect(retry.request.body).toEqual({
      cvDocumentId: 'doc_cv',
      jdDocumentId: 'doc_jd',
      force: true,
    });
    retry.flush(analysis({ analysisId: 'ana_2' }));
    await fixture.whenStable();

    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/applicant/analysis', 'ana_2'], {
      replaceUrl: true,
    });
    expect(text()).not.toContain('rule-based results');
  });
});
