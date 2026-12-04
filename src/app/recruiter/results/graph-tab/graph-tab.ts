import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, map, merge, of, switchMap, tap, throwError } from 'rxjs';
import { RecruiterApi } from '../../../core/api/recruiter.api';
import { ApiError } from '../../../core/error.interceptor';
import { GraphNode, SkillGraph } from '../../../core/models/api.models';
import { FallbackBanner } from '../../../shared/fallback-banner';
import { NODE_STYLES, cleanGraph, describeNode, highlightedIds } from './graph-model';
import { SkillGraphView } from './skill-graph-view';

@Component({
  selector: 'app-graph-tab',
  imports: [FallbackBanner, SkillGraphView],
  templateUrl: './graph-tab.html',
  styleUrl: './graph-tab.scss',
})
export class GraphTab {
  private readonly recruiter = inject(RecruiterApi);

  readonly evaluationId = input.required<string>();

  protected readonly view = viewChild(SkillGraphView);

  readonly graph = signal<SkillGraph | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Candidate node id to highlight; '' means all. */
  readonly highlighted = signal('');
  readonly selected = signal<GraphNode | null>(null);

  private readonly rebuild = new Subject<void>();

  protected readonly legend = [
    { label: 'Job role', style: NODE_STYLES.job },
    { label: 'Candidate', style: NODE_STYLES.candidate },
    { label: 'Skill — covered by a candidate', style: NODE_STYLES.covered },
    { label: 'Required skill — nobody has it', style: NODE_STYLES.requiredGap },
    { label: 'Preferred skill — nobody has it', style: NODE_STYLES.preferredGap },
    { label: 'Extra skill — not asked for', style: NODE_STYLES.extra },
    { label: 'Domain competency', style: NODE_STYLES.domain },
  ];

  private readonly clean = computed(() => {
    const graph = this.graph();
    return graph ? cleanGraph(graph) : { nodes: [], links: [] };
  });
  protected readonly candidates = computed(() =>
    this.clean().nodes.filter((n) => n.type === 'candidate'),
  );
  protected readonly highlightSet = computed(() =>
    this.highlighted()
      ? highlightedIds(this.clean().nodes, this.clean().links, this.highlighted())
      : null,
  );
  protected readonly facts = computed(() => {
    const node = this.selected();
    return node ? describeNode(node, this.clean().nodes, this.clean().links) : [];
  });

  constructor() {
    // Fetch the saved graph, building it only if there is none yet. Retry always builds.
    merge(
      toObservable(this.evaluationId).pipe(map((id) => ({ id, force: false }))),
      this.rebuild.pipe(map(() => ({ id: this.evaluationId(), force: true }))),
    )
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ id, force }) =>
          this.load(id, force).pipe(
            catchError((e: ApiError) => {
              this.error.set(e.message);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((graph) => {
        this.loading.set(false);
        if (graph) this.show(graph);
      });
  }

  retry(): void {
    if (!this.loading()) this.rebuild.next();
  }

  private load(id: string, force: boolean): Observable<SkillGraph> {
    if (force) return this.recruiter.buildGraph(id);
    return this.recruiter
      .graph(id)
      .pipe(
        catchError((e: ApiError) =>
          e.status === 404 ? this.recruiter.buildGraph(id) : throwError(() => e),
        ),
      );
  }

  private show(graph: SkillGraph): void {
    this.graph.set(graph);
    this.highlighted.set('');
    // Start with the most important finding: a required skill nobody has.
    this.selected.set(
      graph.nodes.find((n) => n.status === 'gap' && n.importance === 'required') ?? null,
    );
  }
}
