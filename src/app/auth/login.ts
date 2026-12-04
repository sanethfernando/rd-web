import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../core/auth/auth.store';
import { ApiError } from '../core/error.interceptor';

/** Only same-site paths, so a crafted link cannot send the user elsewhere after login. */
export function safeReturnUrl(url: string | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="app-card auth-card mx-auto p-4 d-flex flex-column gap-3">
      <div>
        <h1 class="h4 fw-bold mb-1">Log in</h1>
        <p class="text-secondary small mb-0">
          Log in to keep a history of your analyses and evaluations.
        </p>
      </div>
      @if (reset()) {
        <div class="alert alert-success small mb-0" role="status">
          Password changed. Log in with your new password.
        </div>
      }
      <form class="d-flex flex-column gap-3" (ngSubmit)="submit()">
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
          <div class="d-flex justify-content-between">
            <label class="form-label small fw-semibold" for="password">Password</label>
            <a class="small" routerLink="/forgot-password">Forgot password?</a>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            class="form-control"
            autocomplete="current-password"
            required
            [ngModel]="password()"
            (ngModelChange)="password.set($event)"
          />
        </div>
        @if (error(); as message) {
          <div class="alert alert-gap small mb-0" role="alert">{{ message }}</div>
        }
        <button
          class="btn btn-primary"
          type="submit"
          [disabled]="busy() || !email() || !password()"
        >
          @if (busy()) {
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
          }
          Log in
        </button>
      </form>
      <p class="small text-secondary mb-0 text-center">
        No account?
        <a routerLink="/register" [queryParams]="{ returnUrl: returnUrl() }">Create one</a> ·
        <a routerLink="/">Continue as guest</a>
      </p>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();
  readonly reset = input<string>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .login(this.email().trim(), this.password())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl(safeReturnUrl(this.returnUrl() ?? '/dashboard')),
        error: (e: ApiError) => this.error.set(e.message),
      });
  }
}
