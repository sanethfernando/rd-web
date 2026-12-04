import { Component, computed, input } from '@angular/core';

const RADIUS = 50;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Circular match score, 0 to 100. */
@Component({
  selector: 'app-match-ring',
  template: `
    <svg
      width="120"
      height="120"
      viewBox="0 0 120 120"
      role="img"
      [attr.aria-label]="value() + ' percent match'"
    >
      <circle cx="60" cy="60" [attr.r]="radius" fill="none" stroke="#e4e4e7" stroke-width="12" />
      @if (value() > 0) {
        <circle
          cx="60"
          cy="60"
          [attr.r]="radius"
          fill="none"
          stroke="var(--app-primary)"
          stroke-width="12"
          [attr.stroke-dasharray]="dash()"
          transform="rotate(-90 60 60)"
        />
      }
      <text x="60" y="62" text-anchor="middle" font-size="26" font-weight="700" fill="#18181b">
        {{ value() }}%
      </text>
      <text x="60" y="80" text-anchor="middle" font-size="12" fill="#52525b">match</text>
    </svg>
  `,
  styles: ':host { display: inline-block; line-height: 0; }',
})
export class MatchRing {
  readonly score = input.required<number>();

  protected readonly radius = RADIUS;
  /** Rounded and kept within 0–100 so a bad value cannot break the drawing. */
  protected readonly value = computed(() =>
    Math.round(Math.min(100, Math.max(0, this.score() || 0))),
  );
  protected readonly dash = computed(
    () => `${(CIRCUMFERENCE * this.value()) / 100} ${CIRCUMFERENCE}`,
  );
}
