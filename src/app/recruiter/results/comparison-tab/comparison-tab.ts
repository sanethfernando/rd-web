import { Component, computed, input, linkedSignal } from '@angular/core';
import { Evaluation } from '../../../core/models/api.models';

const MIN_COMPARED = 2;
const MAX_COMPARED = 3;

/** Requirement-by-candidate matrix and a side-by-side view of 2 or 3 candidates. */
@Component({
  selector: 'app-comparison-tab',
  templateUrl: './comparison-tab.html',
  styleUrl: './comparison-tab.scss',
})
export class ComparisonTab {
  readonly evaluation = input.required<Evaluation>();

  protected readonly candidates = computed(() =>
    [...this.evaluation().ranking].sort((a, b) => a.rank - b.rank),
  );
  /** Ids being compared; the top two to begin with. */
  protected readonly selected = linkedSignal<string[]>(() =>
    this.candidates()
      .slice(0, MIN_COMPARED)
      .map((c) => c.candidateId),
  );
  protected readonly compared = computed(() =>
    this.candidates().filter((c) => this.selected().includes(c.candidateId)),
  );

  /** A chip is locked when using it would leave fewer than 2 or more than 3 candidates. */
  protected locked(id: string): boolean {
    return this.selected().includes(id)
      ? this.selected().length <= MIN_COMPARED
      : this.selected().length >= MAX_COMPARED;
  }

  protected toggle(id: string): void {
    if (this.locked(id)) return;
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
}
