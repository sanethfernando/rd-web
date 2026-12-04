import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { errorInterceptor } from '../../core/error.interceptor';
import { Roadmap as RoadmapPlan, Source } from '../../core/models/api.models';
import { Roadmap } from './roadmap';

const URL = '/api/applicant/analyses/ana_1/roadmaps';

const plan = (source: Source = 'llm', label = '3 months', weeks = 12): RoadmapPlan => ({
  roadmapId: 'rdm_1',
  analysisId: 'ana_1',
  timeframeWeeks: weeks,
  timeframeLabel: label,
  hoursPerWeek: 10,
  phases: [1, 2].map((slot) => ({
    slot,
    startWeek: slot * 2 - 1,
    endWeek: slot * 2,
    title: `Phase title ${slot}`,
    focusSkills: ['AWS'],
    objectives: [`Objective ${slot}`],
    activities: ['Build something'],
    resources: [{ name: 'Docs', type: 'documentation' }],
    milestone: `Milestone ${slot}`,
  })),
  finalOutcome: 'Ready to apply.',
  meta: { source, attempts: 1, durationMs: 1, warnings: [] },
});

describe('Roadmap (applicant screen 4)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Roadmap>;

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');
  const click = async (label: string) => {
    Array.from(root().querySelectorAll('button'))
      .find((b) => b.textContent!.includes(label))!
      .click();
    await fixture.whenStable();
  };
  const list = async (body: RoadmapPlan[]) => {
    http.expectOne(URL).flush(body);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Roadmap],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Roadmap);
    fixture.componentRef.setInput('id', 'ana_1');
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('generates a roadmap for the chosen timeframe', async () => {
    await list([]);
    expect(text()).toContain('generate your first roadmap');
    await click('4 weeks');
    expect(text()).toContain('4 weeks, split into 4 1-week phases');

    await click('Generate roadmap');
    const post = http.expectOne(URL);
    expect(post.request.body).toEqual({
      timeframeValue: 4,
      timeframeUnit: 'weeks',
      hoursPerWeek: 10,
    });
    post.flush(plan('llm', '4 weeks', 4));
    await fixture.whenStable();
    expect(text()).toContain('Plan for 4 weeks');
    expect(text()).toContain('Ready to apply.');
  });

  it('shows the newest saved plan with only the first phase open, and toggles others', async () => {
    await list([plan('llm', '6 months', 24), plan()]);
    expect(text()).toContain('Plan for 6 months');
    expect(fixture.componentInstance.selected()).toBe('6 months');
    expect(text()).toContain('Objective 1');
    expect(text()).not.toContain('Objective 2');

    await click('Phase title 2');
    expect(text()).toContain('Objective 2');
  });

  it('blocks an invalid custom timeframe', async () => {
    await list([]);
    await click('Custom');
    fixture.componentInstance.customValue.set(60);
    await fixture.whenStable();
    expect(text()).toContain('1–52 weeks');
    fixture.componentInstance.generate();
    http.expectNone(URL);
  });

  it('retries a fallback plan with its own timeframe', async () => {
    await list([plan('fallback')]);
    expect(text()).toContain('rule-based results');
    await click('4 weeks'); // changing the controls must not change what is retried
    await click('Retry with AI');
    const post = http.expectOne(URL);
    expect(post.request.body).toEqual({
      timeframeValue: 3,
      timeframeUnit: 'months',
      hoursPerWeek: 10,
    });
    post.flush(plan());
    await fixture.whenStable();
    expect(text()).not.toContain('rule-based results');
  });

  it('keeps the shown plan and reports the error when generating fails', async () => {
    await list([plan()]);
    await click('Generate roadmap');
    http
      .expectOne(URL)
      .flush(
        { error: { code: 'INTERNAL', message: 'Unexpected error' } },
        { status: 500, statusText: 'Error' },
      );
    await fixture.whenStable();
    expect(text()).toContain('Unexpected error');
    expect(text()).toContain('Phase title 1');
  });
});
