import { Component, inject } from '@angular/core';
import { AuthStore } from '../core/auth/auth.store';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  template: `
    <section class="text-center py-4">
      <h1 class="fw-bold">AI Recruitment &amp; Career Gap Analysis</h1>
      <p class="text-secondary fs-5">
        Choose your workspace. Every analysis runs on the company-provided gemma4:26b model.
      </p>
      @if (auth.user(); as user) {
        <p class="small text-secondary mb-0">
          Logged in as {{ user.name }}. Your results are saved to <a routerLink="/history">My history</a>.
        </p>
      } @else {
        <p class="small text-secondary mb-0">
          No account needed: continue as a guest, or
          <a routerLink="/login">log in</a> to keep a history of your results.
        </p>
      }
    </section>
    <div class="row g-4">
      @if (auth.user()?.role !== 'RECRUITER') {
      <div class="col-md-6">
        <div class="app-card h-100 p-4 d-flex flex-column gap-3">
          <h2 class="h4 fw-bold mb-0">Job Applicant</h2>
          <p class="text-secondary mb-0">
            Upload your CV and a target job description. See what you have, what you're missing, and
            get a time-bound upskilling roadmap.
          </p>
          <a class="btn btn-primary align-self-start mt-auto" routerLink="/applicant">
            Open applicant workspace
          </a>
        </div>
      </div>
      }
      @if (auth.user()?.role !== 'APPLICANT') {
      <div class="col-md-6">
        <div class="app-card h-100 p-4 d-flex flex-column gap-3">
          <h2 class="h4 fw-bold mb-0">Recruiter</h2>
          <p class="text-secondary mb-0">
            Evaluate several CVs against one role, get a recommendation with clear reasoning, and
            explore the skill knowledge graph.
          </p>
          <a class="btn btn-primary align-self-start mt-auto" routerLink="/recruiter">
            Open recruiter workspace
          </a>
        </div>
      </div>
      }
    </div>
  `,
})
export class Landing {
  protected readonly auth = inject(AuthStore);
}
