import { Component, computed, inject } from '@angular/core';
import { AuthStore } from '../core/auth/auth.store';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div class="eyebrow">Talent intelligence</div>
      <h1>Hire on evidence.<br /><span>Grow with a plan.</span></h1>
      <p class="lead">
        Compare CVs with real job requirements, see exactly where the gaps are, and turn them into a
        time-bound plan.
      </p>
      @if (auth.user(); as user) {
        <p class="account">
          Logged in as {{ user.name }}. Open your <a routerLink="/dashboard">dashboard</a>.
        </p>
      } @else {
        <p class="account">
          No account needed: continue as a guest, or <a routerLink="/login">log in</a> to keep a
          history of your results.
        </p>
      }
    </section>

    <div class="row g-4">
      @for (space of visible(); track space.link) {
        <div class="col-lg-6">
          <article class="app-card choice h-100">
            <div class="eyebrow">{{ space.audience }}</div>
            <h2>{{ space.title }}</h2>
            <p class="text-secondary">{{ space.text }}</p>
            <ol>
              @for (step of space.steps; track step) {
                <li>{{ step }}</li>
              }
            </ol>
            <a class="btn btn-primary align-self-start mt-auto" [routerLink]="space.link">
              {{ space.action }}
            </a>
          </article>
        </div>
      }
    </div>
  `,
  styles: `
    .hero {
      max-width: 720px;
      padding: 32px 0 40px;
    }
    .eyebrow {
      color: var(--app-primary);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    h1 {
      margin: 12px 0 16px;
      font-size: clamp(2rem, 4.5vw, 3.1rem);
      font-weight: 750;
      line-height: 1.1;
    }
    h1 span {
      color: var(--app-primary);
    }
    .lead {
      color: var(--app-muted);
      font-size: 1.15rem;
    }
    .account {
      margin: 0;
      color: var(--app-muted);
      font-size: 14px;
    }
    .choice {
      display: flex;
      flex-direction: column;
      padding: 32px;
      transition:
        border-color 0.2s ease,
        box-shadow 0.2s ease;
    }
    .choice:hover {
      border-color: #9fc2f5;
      box-shadow: 0 18px 36px -22px rgb(26 95 208 / 40%);
    }
    h2 {
      margin: 8px 0 10px;
      font-size: 1.5rem;
      font-weight: 700;
    }
    ol {
      list-style: none;
      counter-reset: step;
      padding: 0;
      margin: 8px 0 28px;
    }
    li {
      counter-increment: step;
      display: flex;
      gap: 14px;
      padding: 12px 0;
      border-top: 1px solid var(--app-border);
    }
    li::before {
      content: counter(step, decimal-leading-zero);
      color: var(--app-primary);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    @media (prefers-reduced-motion: reduce) {
      .choice {
        transition: none;
      }
    }
  `,
})
export class Landing {
  protected readonly auth = inject(AuthStore);

  private readonly spaces = [
    {
      role: 'APPLICANT',
      audience: 'For job applicants',
      title: 'Applicant workspace',
      text: 'See how your CV measures up against the role you want.',
      steps: [
        'Upload your CV and a job description',
        'Review what you have and what is missing',
        'Get a time-bound upskilling roadmap',
      ],
      action: 'Analyse my CV',
      link: '/applicant',
    },
    {
      role: 'RECRUITER',
      audience: 'For recruiters',
      title: 'Recruiter workspace',
      text: 'Compare several candidates against one role, with clear reasoning.',
      steps: [
        'Add a job description and candidate CVs',
        'Review the ranking and recommendation',
        'Explore the skill knowledge graph',
      ],
      action: 'Evaluate candidates',
      link: '/recruiter',
    },
  ];

  /** Guests see both workspaces; a logged-in user only their own. */
  protected readonly visible = computed(() => {
    const role = this.auth.user()?.role;
    return this.spaces.filter((s) => !role || s.role === role);
  });
}
