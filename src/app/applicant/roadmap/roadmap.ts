import { TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { ApplicantApi } from '../../core/api/applicant.api';
import { ApiError } from '../../core/error.interceptor';
import { Roadmap as RoadmapPlan, RoadmapRequest } from '../../core/models/api.models';
import { FallbackBanner } from '../../shared/fallback-banner';
import { Stepper } from '../../shared/stepper/stepper';
import {
  MAX_HOURS,
  TimeframeUnit,
  parseTimeframe,
  phasePlan,
  toWeeks,
  validateTimeframe,
} from './timeframe';

interface Preset {
  label: string;
  value: number;
  unit: TimeframeUnit;
}

const PRESETS: Preset[] = [
  { label: '4 weeks', value: 4, unit: 'weeks' },
  { label: '3 months', value: 3, unit: 'months' },
  { label: '6 months', value: 6, unit: 'months' },
];

import { roadmapReport } from '../../shared/report';
import { ReportActions } from '../../shared/report-actions';

@Component({
  selector: 'app-roadmap',
  imports: [ReportActions, FallbackBanner, FormsModule, RouterLink, Stepper, TitleCasePipe],
  templateUrl: './roadmap.html',
  styleUrl: './roadmap.scss',
})
export class Roadmap {
  protected readonly toReport = roadmapReport;
  private readonly applicant = inject(ApplicantApi);

  /** Analysis id from the route. */
  readonly id = input.required<string>();

  protected readonly presets = PRESETS;
  protected readonly maxHours = MAX_HOURS;

  /** Selected preset label, or 'Custom'. */
  readonly selected = signal('3 months');
  readonly customValue = signal(8);
  readonly customUnit = signal<TimeframeUnit>('weeks');
  readonly hours = signal(10);

  readonly plan = signal<RoadmapPlan | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly generating = signal(false);
  readonly generateError = signal<string | null>(null);
  /** Slot numbers of the phases that are open. */
  readonly open = signal<ReadonlySet<number>>(new Set());

  readonly request = computed<RoadmapRequest>(() => {
    const preset = PRESETS.find((p) => p.label === this.selected());
    return {
      timeframeValue: preset?.value ?? this.customValue(),
      timeframeUnit: preset?.unit ?? this.customUnit(),
      hoursPerWeek: this.hours(),
    };
  });
  readonly formError = computed(() => validateTimeframe(this.request()));
  readonly preview = computed(() => {
    if (this.formError()) return null;
    const { timeframeValue, timeframeUnit } = this.request();
    const weeks = toWeeks(timeframeValue, timeframeUnit);
    const { size, count } = phasePlan(weeks);
    return `${weeks} week${weeks === 1 ? '' : 's'}, split into ${count} ${size}-week phase${count === 1 ? '' : 's'}. Highest-priority gaps come first.`;
  });

  constructor() {
    // Shows the newest saved roadmap, so a page refresh does not lose it.
    toObservable(this.id)
      .pipe(
        tap(() => {
          this.plan.set(null);
          this.loading.set(true);
          this.loadError.set(null);
          this.generateError.set(null);
        }),
        switchMap((id) =>
          this.applicant.roadmaps(id).pipe(
            catchError((e: ApiError) => {
              this.loadError.set(e.message);
              return of<RoadmapPlan[]>([]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((saved) => {
        if (saved.length) this.show(saved[0], true);
        this.loading.set(false);
      });
  }

  generate(): void {
    if (this.formError()) return;
    this.create(this.request());
  }

  /** Repeats the shown plan's request. The backend caches only AI answers, so this calls the model again. */
  retryWithAi(): void {
    const plan = this.plan();
    if (!plan) return;
    const [timeframeValue, timeframeUnit] = parseTimeframe(
      plan.timeframeLabel,
      plan.timeframeWeeks,
    );
    this.create({ timeframeValue, timeframeUnit, hoursPerWeek: plan.hoursPerWeek });
  }

  readonly allOpen = computed(() => {
    const phases = this.plan()?.phases ?? [];
    return phases.length > 0 && phases.every((p) => this.open().has(p.slot));
  });

  toggleAll(): void {
    const phases = this.plan()?.phases ?? [];
    this.open.set(new Set(this.allOpen() ? [] : phases.map((p) => p.slot)));
  }

  toggle(slot: number): void {
    this.open.update((current) => {
      const next = new Set(current);
      if (!next.delete(slot)) next.add(slot);
      return next;
    });
  }

  private create(request: RoadmapRequest): void {
    if (this.generating() || this.loading()) return;
    this.generating.set(true);
    this.generateError.set(null);
    this.applicant
      .createRoadmap(this.id(), request)
      .pipe(finalize(() => this.generating.set(false)))
      .subscribe({
        next: (plan) => this.show(plan, false),
        error: (e: ApiError) => this.generateError.set(e.message),
      });
  }

  /** Displays a plan with its first phase open. A saved plan also restores the controls. */
  private show(plan: RoadmapPlan, restoreControls: boolean): void {
    this.plan.set(plan);
    this.open.set(new Set(plan.phases.slice(0, 1).map((p) => p.slot)));
    if (!restoreControls) return;
    const [value, unit] = parseTimeframe(plan.timeframeLabel, plan.timeframeWeeks);
    const preset = PRESETS.find((p) => p.value === value && p.unit === unit);
    this.selected.set(preset?.label ?? 'Custom');
    if (!preset) {
      this.customValue.set(value);
      this.customUnit.set(unit);
    }
    this.hours.set(plan.hoursPerWeek);
  }
}
