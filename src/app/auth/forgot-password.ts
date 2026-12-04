import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthApi } from '../core/api/auth.api';
import { ApiError } from '../core/error.interceptor';
import { ForgotPasswordResponse } from '../core/models/api.models';

@Component({
  selector: 'app-forgot-password',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="app-card auth-card mx-auto p-4 d-flex flex-column gap-3">
      <div>
        <h1 class="h4 fw-bold mb-1">Forgot password</h1>
        <p class="text-secondary small mb-0">
          Enter your email and we'll create a link to set a new password.
        </p>
      </div>
      @if (result(); as r) {
        <div class="alert alert-success small mb-0" role="status">{{ r.message }}</div>
        @if (r.resetToken) {
          <div class="alert alert-warning small mb-0">
            <strong>Demo mode:</strong> there is no email server, so the link is shown here instead
            of being sent.
            <a
              class="d-block mt-2 fw-semibold"
              routerLink="/reset-password"
              [queryParams]="{ token: r.resetToken }"
            >
              Set a new password
            </a>
          </div>
        }
      } @else {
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
          @if (error(); as message) {
            <div class="alert alert-gap small mb-0" role="alert">{{ message }}</div>
          }
          <button class="btn btn-primary" type="submit" [disabled]="busy() || !email().trim()">
            @if (busy()) {
              <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            }
            Create reset link
          </button>
        </form>
      }
      <p class="small text-secondary mb-0 text-center"><a routerLink="/login">Back to log in</a></p>
    </div>
  `,
})
export class ForgotPassword {
  private readonly api = inject(AuthApi);

  protected readonly email = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<ForgotPasswordResponse | null>(null);

  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api
      .forgotPassword(this.email().trim())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (r) => this.result.set(r),
        error: (e: ApiError) =>
          this.error.set(
            e.code === 'VALIDATION_ERROR' ? 'Please enter a valid email address.' : e.message,
          ),
      });
  }
}
