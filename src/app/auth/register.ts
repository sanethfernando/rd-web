import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../core/auth/auth.store';
import { ApiError } from '../core/error.interceptor';
import { UserRole } from '../core/models/api.models';
import { safeReturnUrl } from './login';

export const MIN_PASSWORD = 8;

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="app-card auth-card mx-auto p-4 d-flex flex-column gap-3">
      <div>
        <h1 class="h4 fw-bold mb-1">Create an account</h1>
        <p class="text-secondary small mb-0">
          Optional: you can use everything as a guest. An account adds history.
        </p>
      </div>
      <form class="d-flex flex-column gap-3" (ngSubmit)="submit()">
        <div>
          <label class="form-label small fw-semibold" for="role">I am a</label>
          <select
            id="role"
            name="role"
            class="form-select"
            [ngModel]="role()"
            (ngModelChange)="role.set($event)"
          >
            <option value="APPLICANT">Job applicant</option>
            <option value="RECRUITER">Recruiter</option>
          </select>
        </div>
        <div>
          <label class="form-label small fw-semibold" for="name">Name</label>
          <input
            id="name"
            name="name"
            class="form-control"
            autocomplete="name"
            maxlength="80"
            required
            [ngModel]="name()"
            (ngModelChange)="name.set($event)"
          />
        </div>
        <div>
          <label class="form-label small fw-semibold" for="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            class="form-control"
            autocomplete="email"
            required
            [ngModel]="email()"
            (ngModelChange)="email.set($event)"
          />
        </div>
        <div>
          <label class="form-label small fw-semibold" for="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            class="form-control"
            autocomplete="new-password"
            required
            [ngModel]="password()"
            (ngModelChange)="password.set($event)"
          />
          <div class="form-text">At least {{ min }} characters.</div>
        </div>
        <div>
          <label class="form-label small fw-semibold" for="confirm">Confirm password</label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            class="form-control"
            autocomplete="new-password"
            required
            [ngModel]="confirm()"
            (ngModelChange)="confirm.set($event)"
          />
        </div>
        @if (problem() || error(); as message) {
          <div class="alert alert-gap small mb-0" role="alert">{{ message }}</div>
        }
        <button class="btn btn-primary" type="submit" [disabled]="busy() || !ready()">
          @if (busy()) {
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
          }
          Create account
        </button>
      </form>
      <p class="small text-secondary mb-0 text-center">
        Already registered?
        <a routerLink="/login" [queryParams]="{ returnUrl: returnUrl() }">Log in</a> ·
        <a routerLink="/">Continue as guest</a>
      </p>
    </div>
  `,
})
export class Register {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly min = MIN_PASSWORD;
  protected readonly role = signal<UserRole>('APPLICANT');
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Shown only once the user has typed in the field concerned. */
  protected readonly problem = computed(() => {
    if (this.password() && this.password().length < MIN_PASSWORD) {
      return `The password needs at least ${MIN_PASSWORD} characters.`;
    }
    if (this.confirm() && this.confirm() !== this.password()) return 'The passwords do not match.';
    return null;
  });
  protected readonly ready = computed(
    () => !!this.name().trim() && !!this.email().trim() && !!this.confirm() && !this.problem(),
  );

  protected submit(): void {
    if (this.busy() || !this.ready()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .register(this.name().trim(), this.email().trim(), this.password(), this.role())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl(safeReturnUrl(this.returnUrl() ?? '/dashboard')),
        error: (e: ApiError) =>
          this.error.set(
            e.code === 'VALIDATION_ERROR' ? 'Please enter a valid email address.' : e.message,
          ),
      });
  }
}
