import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Applicant progress: 1 Upload, 2 Gap analysis, 3 Roadmap. Finished steps link back. */
@Component({
  selector: 'app-stepper',
  imports: [RouterLink],
  templateUrl: './stepper.html',
  styleUrl: './stepper.scss',
})
export class Stepper {
  /** Current step, 1 to 3. */
  readonly active = input.required<number>();
  /** Needed to link back to step 2 from step 3. */
  readonly analysisId = input<string | null>(null);

  protected readonly steps = computed(() => {
    const id = this.analysisId();
    const links = ['/applicant', id ? `/applicant/analysis/${id}` : null, null];
    return ['Upload CV + JD', 'Gap analysis', 'Roadmap'].map((label, i) => ({
      label,
      number: i + 1,
      state: i + 1 < this.active() ? 'done' : i + 1 === this.active() ? 'active' : 'todo',
      link: i + 1 < this.active() ? links[i] : null,
    }));
  });
}
