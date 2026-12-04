# Frontend Document: Angular + TypeScript

Screens follow the Figma wireframes: https://www.figma.com/design/gEwVxpHaSkRmqL6TTEKG8b
API contract: `docs/BACKEND.md` §5 in the `RD-Innovation-Challenge` repo. If the two differ, the backend document wins.

## 1. Stack

| Part | Choice |
|---|---|
| Framework | Angular 22, standalone components, signals |
| Language | TypeScript (strict) |
| Styling | Bootstrap 5.3 (CSS only, no Bootstrap JS) + custom CSS in `src/styles.scss` |
| HTTP | `HttpClient` + RxJS |
| Graph | `force-graph` (plain JS canvas library, wrapped in one component) |

## 2. Setup

From the `rd-web` folder (the app lives at the repo root; move `docs/` aside first if the CLI refuses a non-empty folder):

```bash
npx @angular/cli@22 new rd-web --directory . --routing --style=scss --ssr=false
npm install bootstrap force-graph
```

Add `node_modules/bootstrap/dist/css/bootstrap.min.css` before `src/styles.scss` in the `styles` array of
`angular.json`. Shared colours, cards, badges, the drop zone and the fallback banner are custom classes in
`src/styles.scss`; per-screen styles go in each component's own `.scss`.

## 3. Structure

```
src/app/
├── app.config.ts, app.routes.ts, app.ts        header: title, role switch, AI status
├── core/
│   ├── api/        document.api.ts, applicant.api.ts, recruiter.api.ts, health.api.ts
│   ├── models/     api.models.ts
│   ├── error.interceptor.ts
│   └── stores/     applicant.store.ts, recruiter.store.ts
├── shared/         file-drop, jd-input, fallback-banner, error-alert, loading-stage
├── landing/
├── applicant/      upload, gap-analysis, roadmap
└── recruiter/      setup, results (tabs: ranking, comparison, knowledge-graph)
```

| Route | Wireframe screen |
|---|---|
| `/` | 1 Landing |
| `/applicant` | 2 Upload CV + JD |
| `/applicant/analysis/:id` | 3 Gap analysis |
| `/applicant/analysis/:id/roadmap` | 4 Roadmap |
| `/recruiter` | 5 Setup |
| `/recruiter/evaluations/:id` | 6 Ranking, 7 Comparison, 8 Graph (tabs) |

Ids in the URL mean a page refresh can reload its data with a `GET`.

## 4. Connecting to the backend

### Step 1: Dev proxy (no CORS setup needed)

`proxy.conf.json` in the project root:

```json
{ "/api": { "target": "http://localhost:8080", "secure": false } }
```

In `angular.json`, under `projects.rd-web.architect.serve`, add:

```json
"options": { "proxyConfig": "proxy.conf.json" }
```

Run `npx ng serve` and open http://localhost:4200. All code calls relative `/api/...` URLs.

### Step 2: Types

`core/models/api.models.ts`:

```ts
export type Source = 'llm' | 'cache' | 'fallback';
export interface Meta { source: Source; attempts: number | null; durationMs: number | null; warnings: string[]; }

export interface DocumentOut {
  id: string; kind: 'CV' | 'JD'; filename: string | null; charCount: number;
  preview: string; deduplicated?: boolean; warnings: string[];
}
export interface ExtractOut { documentId: string; kind: 'CV' | 'JD'; profile: { name?: string; title?: string }; meta: Meta; }

export interface HaveItem { requirement: string; type: string; evidence: string; strength: 'strong' | 'partial'; }
export interface MissingItem {
  requirement: string; type: string; importance: 'required' | 'preferred';
  priority: 'high' | 'medium' | 'low'; gapDetail: string;
}
export interface Analysis {
  analysisId: string; cvDocumentId: string; jdDocumentId: string; jdTitle: string; matchScore: number; summary: string;
  have: HaveItem[]; missing: MissingItem[];
  experienceGap: { requiredYears: number | null; candidateYears: number | null }; meta: Meta;
}

export interface RoadmapRequest { timeframeValue: number; timeframeUnit: 'weeks' | 'months'; hoursPerWeek: number; }
export interface Phase {
  slot: number; startWeek: number; endWeek: number; title: string; focusSkills: string[];
  objectives: string[]; activities: string[]; resources: { name: string; type: string }[]; milestone: string;
}
export interface Roadmap {
  roadmapId: string; analysisId: string; timeframeWeeks: number; timeframeLabel: string;
  hoursPerWeek: number; phases: Phase[]; finalOutcome: string; meta: Meta;
}

export interface RankedCandidate {
  rank: number; candidateId: string; name: string; finalScore: number;
  deterministicScore: number; llmScore: number | null;
  requiredMatched: number; requiredTotal: number; years: number | null;
  matchedRequired: string[]; missingRequired: string[];
  strengths: string[]; weaknesses: string[]; summary: string;
}
export interface MatrixRow {
  requirement: string; importance: 'required' | 'preferred'; teamGap: boolean; has: Record<string, boolean>;
}
export interface Evaluation {
  evaluationId: string; jdTitle: string; ranking: RankedCandidate[]; matrix: MatrixRow[];
  recommendation: {
    candidateId: string; name: string; finalScore: number; reasoning: string;
    runnerUpId: string | null; whyNotRunnerUp: string[]; risks: string[];
  };
  meta: Meta;
}

export interface GraphNode {
  id: string; type: 'job' | 'candidate' | 'skill' | 'domain'; label: string;
  importance?: 'required' | 'preferred' | null; status?: 'covered' | 'gap' | 'extra';
  heldBy?: string[]; domain?: string;
}
export interface GraphLink { source: string; target: string; type: string; }
export interface SkillGraph {
  nodes: GraphNode[]; links: GraphLink[];
  stats: { skills: number; required: number; gaps: number; domains: number; relations: number }; meta: Meta;
}
export interface LlmHealth { status: 'ok' | 'unavailable' | 'misconfigured'; model: string; latencyMs: number | null; }
```

### Step 3: Register HttpClient

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([errorInterceptor])),
  ],
};
```

### Step 4: One error interceptor

```ts
// core/error.interceptor.ts
export interface ApiError { code: string; message: string; status: number; }

export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    timeout(180_000),
    catchError((e: unknown) => {
      let err: ApiError = { code: 'TIMEOUT', message: 'The server took too long to respond.', status: 0 };
      if (e instanceof HttpErrorResponse) {
        err = {
          status: e.status,
          code: e.error?.error?.code ?? 'NETWORK',
          message: e.error?.error?.message ?? 'Cannot reach the server.',
        };
      }
      return throwError(() => err);
    }),
  );
```

### Step 5: API services (all 14 endpoints)

```ts
@Injectable({ providedIn: 'root' })
export class HealthApi {
  private http = inject(HttpClient);
  app() { return this.http.get<{ status: string }>('/api/health'); }
  llm() { return this.http.get<LlmHealth>('/api/health/llm'); }
}

@Injectable({ providedIn: 'root' })
export class DocumentApi {
  private http = inject(HttpClient);

  upload(kind: 'CV' | 'JD', input: File | string) {
    const form = new FormData();                 // do not set Content-Type yourself
    form.append('kind', kind);
    form.append(typeof input === 'string' ? 'text' : 'file', input);
    return this.http.post<DocumentOut>('/api/documents', form);
  }
  get(id: string)    { return this.http.get<DocumentOut>(`/api/documents/${id}`); }
  extract(id: string, force = false) {
    return this.http.post<ExtractOut>(`/api/documents/${id}/extract`, null, { params: { force } });
  }
  remove(id: string) { return this.http.delete<void>(`/api/documents/${id}`); }
}

@Injectable({ providedIn: 'root' })
export class ApplicantApi {
  private http = inject(HttpClient);
  private base = '/api/applicant/analyses';

  analyze(cvDocumentId: string, jdDocumentId: string, force = false) {
    return this.http.post<Analysis>(this.base, { cvDocumentId, jdDocumentId, force });
  }
  get(id: string)      { return this.http.get<Analysis>(`${this.base}/${id}`); }
  createRoadmap(id: string, body: RoadmapRequest) {
    return this.http.post<Roadmap>(`${this.base}/${id}/roadmaps`, body);
  }
  roadmaps(id: string) { return this.http.get<Roadmap[]>(`${this.base}/${id}/roadmaps`); }
}

@Injectable({ providedIn: 'root' })
export class RecruiterApi {
  private http = inject(HttpClient);
  private base = '/api/recruiter/evaluations';

  evaluate(jdDocumentId: string, cvDocumentIds: string[]) {
    return this.http.post<Evaluation>(this.base, { jdDocumentId, cvDocumentIds });
  }
  get(id: string)        { return this.http.get<Evaluation>(`${this.base}/${id}`); }
  buildGraph(id: string) { return this.http.post<SkillGraph>(`${this.base}/${id}/graph`, null); }
  graph(id: string)      { return this.http.get<SkillGraph>(`${this.base}/${id}/graph`); }
}
```

### Step 6: Screen to API map

| Screen | Action | Call |
|---|---|---|
| Header | On load, then every 60 s | `health.llm()` |
| 2 | File dropped / JD ready | `documents.upload()` |
| 2 | "Analyze my fit" | `extract(cv)` + `extract(jd)` in parallel, then `analyze()` |
| 3 | Open page | `applicant.get(id)` |
| 3 | "Retry with AI" | `analyze(a.cvDocumentId, a.jdDocumentId, true)` |
| 4 | "Generate roadmap" | `createRoadmap()` |
| 4 | Open page | `roadmaps(id)`, show the newest |
| 5 | Files dropped | `upload()` then `extract()`, 2 at a time |
| 5 | "Remove" / "Retry" | `remove(id)` / `extract(id, true)` |
| 5 | "Evaluate candidates" | `evaluate()` |
| 6, 7 | Open page | `recruiter.get(id)` |
| 8 | Open tab | `graph(id)`; on 404 call `buildGraph(id)` |

### Step 7: Chaining calls

Applicant analysis:

```ts
analyzeFit(cvId: string, jdId: string) {
  this.stage.set('Extracting skills…');
  forkJoin([this.documents.extract(cvId), this.documents.extract(jdId)]).pipe(
    tap(() => this.stage.set('Comparing…')),
    switchMap(() => this.applicant.analyze(cvId, jdId)),
    finalize(() => this.stage.set(null)),
  ).subscribe({
    next: a => this.router.navigate(['/applicant/analysis', a.analysisId]),
    error: (e: ApiError) => this.error.set(e.message),
  });
}
```

Multi-CV upload (one failed file must not stop the rest):

```ts
uploadCvs(files: File[]) {
  from(files).pipe(
    mergeMap(file => {
      this.setRow(file.name, { status: 'Uploading' });
      return this.documents.upload('CV', file).pipe(
        tap(d => this.setRow(file.name, { status: 'Extracting skills…', id: d.id })),
        switchMap(d => this.documents.extract(d.id)),
        tap(x => this.setRow(file.name, { status: 'Ready', candidate: x.profile.name })),
        catchError((e: ApiError) => { this.setRow(file.name, { status: `Failed · ${e.message}` }); return EMPTY; }),
      );
    }, 2),
  ).subscribe();
}
```

`setRow` updates a `signal<UploadRow[]>`, matching on file name; reject a second file with the same name.
For "Retry": if the row has an `id`, call `extract(id, true)`; otherwise upload the file again.

### Step 8: Knowledge graph component

```ts
@Component({ selector: 'app-skill-graph', template: '<div #host class="graph"></div>',
  styles: '.graph { height: 540px; overflow: hidden; }' })
export class SkillGraphView implements OnDestroy {
  data = input.required<SkillGraph>();
  nodeSelected = output<GraphNode>();
  private host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private graph?: ForceGraph;

  constructor() {
    afterNextRender(() => {
      const el = this.host().nativeElement;
      this.graph = new ForceGraph(el)
        .width(el.clientWidth).height(el.clientHeight)
        .graphData(structuredClone({ nodes: this.data().nodes, links: this.data().links }))  // library mutates input
        .nodeLabel('label')
        .nodeColor((n: any) => this.color(n))
        .onNodeClick((n: any) => this.nodeSelected.emit(n));
    });
  }
  private color(n: GraphNode) {
    if (n.type === 'job') return '#18181b';
    if (n.type === 'candidate') return '#1d4ed8';
    if (n.type === 'domain') return '#7c3aed';
    if (n.status === 'gap') return n.importance === 'preferred' ? '#fdba74' : '#c2410c';
    return '#93c5fd';
  }
  zoomToFit() { this.graph?.zoomToFit(400, 40); }   // "Zoom to fit" button
  ngOnDestroy() { this.graph?._destructor(); }
}
```
Import with `import ForceGraph from 'force-graph';`. Render it only once data has arrived. To show labels on
the nodes themselves, add `nodeCanvasObject`. Dash the skill-to-skill links with `linkLineDash`.
The side panel (legend, stats, selected node) is plain Angular: read `stats`, the clicked node, and its links. "Highlight candidate": dim nodes whose `heldBy` lacks the chosen id.

## 5. State and UI rules

- One store service per role holds the document ids and upload rows in signals, so "Back" keeps the inputs.
- Every action has loading, error and fallback states. Disable the button while a request is running.
- `meta.source === 'fallback'` shows the yellow banner on screens 3, 4, 6 and 8.
- Validate before upload: PDF/DOCX/TXT, 5 MB, 2–10 CVs, JD at least 100 characters.
- Bind model text with `{{ }}`; never use `innerHTML`.
- Side-by-side compare reads `ranking` from the evaluation; no extra call.

## 6. Working before the backend is ready

Ask the backend side for stub controllers returning the sample JSON from `BACKEND.md` §5. This tests the real
proxy and types from the first hour. Check each endpoint in Postman before wiring its screen.

## 7. Build order and checks

1. Project, proxy, models, services, interceptor, AI status in the header (proves the connection).
2. Applicant: upload → analysis → roadmap.
3. Recruiter: upload → results tabs → graph.

Checks: backend stopped shows "Cannot reach the server"; oversized file is blocked; one bad CV does not block
others; fallback banner appears when the LLM is unreachable; refresh on a results page reloads it.
