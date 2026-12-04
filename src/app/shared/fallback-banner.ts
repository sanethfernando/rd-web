import { Component, input, output } from '@angular/core';

/** Shown when a result came from the rule-based fallback instead of the AI model. */
@Component({
  selector: 'app-fallback-banner',
  template: `
    <div
      class="fallback-banner rounded-3 px-3 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2"
      role="status"
    >
      <div class="small">
        <strong>AI analysis unavailable — showing rule-based results.</strong>
        @for (warning of warnings(); track $index) {
          <div>{{ warning }}</div>
        }
      </div>
      @if (canRetry()) {
        <button
          type="button"
          class="btn btn-sm btn-light border"
          [disabled]="busy()"
          (click)="retry.emit()"
        >
          {{ busy() ? 'Retrying…' : 'Retry with AI' }}
        </button>
      }
    </div>
  `,
})
export class FallbackBanner {
  readonly warnings = input<string[]>([]);
  readonly busy = input(false);
  readonly canRetry = input(true);
  readonly retry = output<void>();
}
