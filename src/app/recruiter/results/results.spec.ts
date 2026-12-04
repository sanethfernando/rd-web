import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { errorInterceptor } from '../../core/error.interceptor';
import { Evaluation, RankedCandidate, SkillGraph, Source } from '../../core/models/api.models';
import { GraphTab } from './graph-tab/graph-tab';
import { SkillGraphView } from './graph-tab/skill-graph-view';
import { Results } from './results';

/** The real view draws on a canvas, which the test environment does not have. */
@Component({ selector: 'app-skill-graph-view', template: 'graph canvas' })
class FakeGraphView {
  readonly data = input.required<SkillGraph>();
  readonly highlight = input<Set<string> | null>(null);
  readonly nodeSelected = output<unknown>();
  zoomToFit() {}
}

const candidate = (rank: number, name: string): RankedCandidate => ({
  rank,
  candidateId: 'doc_' + name,
  name: 'Candidate ' + name,
  finalScore: 90 - rank * 10,
  deterministicScore: 80,
  llmScore: null,
  requiredMatched: 3,
  requiredTotal: 4,
  years: null,
  matchedRequired: ['Python'],
  missingRequired: ['AWS'],
  strengths: ['Strength of ' + name],
  weaknesses: [],
  summary: 'Summary ' + name,
});

const evaluation = (source: Source = 'llm', jdDocumentId?: string): Evaluation => ({
  evaluationId: 'eva_1',
  jdDocumentId,
  jdTitle: 'Senior Backend Engineer',
  ranking: [candidate(2, 'B'), candidate(1, 'A'), candidate(3, 'C'), candidate(4, 'D')],
  matrix: [{ requirement: 'AWS', importance: 'required', teamGap: true, has: {} }],
  recommendation: {
    candidateId: 'doc_A',
    name: 'Candidate A',
    finalScore: 80,
    reasoning: 'Best match.',
    runnerUpId: 'doc_B',
    whyNotRunnerUp: ['Missing Docker'],
    risks: [],
  },
  meta: { source, attempts: 1, durationMs: 1, warnings: [] },
});

const graph: SkillGraph = {
  nodes: [
    { id: 'c1', type: 'candidate', label: 'Candidate A' },
    { id: 'aws', type: 'skill', label: 'AWS', importance: 'required', status: 'gap' },
  ],
  links: [],
  stats: { skills: 1, required: 1, gaps: 1, domains: 0, relations: 0 },
  meta: { source: 'llm', attempts: 1, durationMs: 1, warnings: [] },
};

describe('Results (recruiter screens 6 to 8)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Results>;
  const GET = '/api/recruiter/evaluations/eva_1';

  const root = () => fixture.nativeElement as HTMLElement;
  const text = (selector?: string) =>
    (selector ? root().querySelector(selector)! : root()).textContent!.replace(/\s+/g, ' ');
  const find = (label: string, css = 'button') =>
    Array.from(root().querySelectorAll<HTMLButtonElement>(css)).find(
      (b) => b.textContent!.trim() === label,
    );
  const click = async (label: string, css = 'button') => {
    find(label, css)!.click();
    await fixture.whenStable();
  };
  const load = async (body: Evaluation) => {
    http.expectOne(GET).flush(body);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Results],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    TestBed.overrideComponent(GraphTab, {
      remove: { imports: [SkillGraphView] },
      add: { imports: [FakeGraphView] },
    });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(Results);
    fixture.componentRef.setInput('id', 'eva_1');
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('shows the recommendation and the ranking in rank order', async () => {
    await load(evaluation());
    expect(text('app-ranking-tab')).toContain('Why not Candidate B (runner-up, 70)');
    expect(text('app-ranking-tab')).toContain('No specific risks were identified.');
    const names = Array.from(root().querySelectorAll('.name')).map((e) => e.textContent!.trim());
    expect(names).toEqual(['Candidate A', 'Candidate B', 'Candidate C', 'Candidate D']);
    expect(text('app-ranking-tab')).toContain('Strength of A');
    expect(text('app-ranking-tab')).toContain('AI score unavailable');
    await click('Candidate C', '.name');
    expect(text('app-ranking-tab')).toContain('Strength of C');
  });

  it('marks team-wide gaps and keeps the comparison between 2 and 3 candidates', async () => {
    await load(evaluation());
    await click('Comparison');
    expect(root().querySelector('tr.team-gap')).not.toBeNull();
    const compared = () => root().querySelectorAll('.compare').length;
    expect(compared()).toBe(2);
    await click('Candidate A', '.chip'); // would leave one
    expect(compared()).toBe(2);
    await click('Candidate C', '.chip');
    expect(compared()).toBe(3);
    await click('Candidate D', '.chip'); // would be four
    expect(compared()).toBe(3);
  });

  it('requests the graph only when its tab opens, and builds it when none is saved', async () => {
    await load(evaluation());
    http.expectNone(GET + '/graph');
    await click('Knowledge graph');
    http
      .expectOne({ method: 'GET', url: GET + '/graph' })
      .flush(
        { error: { code: 'NOT_FOUND', message: 'No graph yet' } },
        { status: 404, statusText: 'x' },
      );
    http.expectOne({ method: 'POST', url: GET + '/graph' }).flush(graph);
    await fixture.whenStable();
    expect(text('app-graph-tab')).toContain('Selected: AWS');
    expect(text('app-graph-tab')).toContain('Held by: none of the candidates');

    await click('Comparison');
    await click('Knowledge graph'); // kept, not requested again
  });

  it('does not build a graph after a server error, and lets the user try again', async () => {
    await load(evaluation());
    await click('Knowledge graph');
    http.expectOne(GET + '/graph').flush(null, { status: 500, statusText: 'x' });
    await fixture.whenStable();
    expect(text('app-graph-tab')).toContain('Could not load the graph.');
    await click('Try again');
    http.expectOne({ method: 'POST', url: GET + '/graph' }).flush(graph);
  });

  it('offers Retry with AI only when the job document id is known', async () => {
    await load(evaluation('fallback'));
    expect(text()).toContain('rule-based results');
    expect(find('Retry with AI')).toBeUndefined();
  });

  it('retries the evaluation with the same documents', async () => {
    await load(evaluation('fallback', 'doc_jd'));
    await click('Retry with AI');
    const post = http.expectOne('/api/recruiter/evaluations');
    expect(post.request.body).toEqual({
      jdDocumentId: 'doc_jd',
      cvDocumentIds: ['doc_B', 'doc_A', 'doc_C', 'doc_D'],
    });
    post.flush({ ...evaluation(), evaluationId: 'eva_2' });
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([
      '/recruiter/evaluations',
      'eva_2',
    ]);
  });

  it('shows the backend message when the evaluation cannot be loaded', async () => {
    http
      .expectOne(GET)
      .flush(
        { error: { code: 'NOT_FOUND', message: 'Evaluation not found.' } },
        { status: 404, statusText: 'x' },
      );
    await fixture.whenStable();
    expect(text()).toContain('Evaluation not found.');
  });
});
