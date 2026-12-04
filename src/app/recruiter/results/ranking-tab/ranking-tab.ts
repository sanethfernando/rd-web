import { Component, computed, input, linkedSignal } from '@angular/core';
import { Evaluation } from '../../../core/models/api.models';

/** Recommended candidate and the ranking table. Click a row for its details. */
@Component({
  selector: 'app-ranking-tab',
  templateUrl: './ranking-tab.html',
  styleUrl: './ranking-tab.scss',
})
export class RankingTab {
  readonly evaluation = input.required<Evaluation>();

  protected readonly ranking = computed(() =>
    [...this.evaluation().ranking].sort((a, b) => a.rank - b.rank),
  );
  protected readonly runnerUp = computed(() => {
    const id = this.evaluation().recommendation.runnerUpId;
    return this.ranking().find((c) => c.candidateId === id) ?? null;
  });
  /** The open row; the top candidate to begin with. */
  protected readonly openId = linkedSignal<string | null>(
    () => this.ranking()[0]?.candidateId ?? null,
  );

  protected toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }

  protected score(value: number): number {
    return Math.round(Math.min(100, Math.max(0, value || 0)));
  }
}
