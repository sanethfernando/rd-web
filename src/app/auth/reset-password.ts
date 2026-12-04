import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthApi } from '../core/api/auth.api';
import { ApiError } from '../core/error.interceptor';
import { MIN_PASSWORD } from './register';

@Component({
  selector: 'app-reset-password',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="app-card auth-card mx-auto p-4 d-flex flex-column gap-3">
      <h1 class="h4 fw-bold mb-0">Set a new password</h1>
      @if (!token()) {
        <div class="alert alert-gap small mb-0" role="alert">
          This link is incomplete. <a routerLink="/forgot-password">Request a new one</a>.
        </div>
      } @else {
        <form class="d-flex flex-column gap-3" (ngSubmit)="submit()">
          <div>
            <label class="form-label small fw-semibold" for="password">New password</label>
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
            <div class="form-text">
              At least {{ min }} characters. You'll be signed out on other devices.
            </div>
          </div>
          <div>
            <label class="form-label small fw-semibold" for="confirm">Confirm new password</label>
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
            <div class="alert alert-gap small mb-0" role="alert">
              {{ message }}
              @if (expired()) {
                <a routerLink="/forgot-password">Request a new link</a>.
              }
            </div>
          }
          <button class="btn btn-primary" type="submit" [disabled]="busy() || !ready()">
            @if (busy()) {
              <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            }
            Change password
          </button>
        </form>
      }
    </div>
  `,
})
export class ResetPassword {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);

  readonly token = input<string>();

  protected readonly min = MIN_PASSWORD;
  protected readonly password = signal('');
  protected readonly confirm = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly expired = signal(false);

  protected readonly problem = computed(() => {
    if (this.password() && this.password().length < MIN_PASSWORD) {
      return `The password needs at least ${MIN_PASSWORD} characters.`;
    }
    if (this.confirm() && this.confirm() !== this.password()) return 'The passwords do not match.';
    return null;
  });
  protected readonly ready = computed(() => !!this.confirm() && !this.problem());

  protected submit(): void {
    const token = this.token();
    if (this.busy() || !this.ready() || !token) return;
    this.busy.set(true);
    this.error.set(null);
    this.api
      .resetPassword(token, this.password())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/login'], { queryParams: { reset: '1' } }),
        error: (e: ApiError) => {
          this.expired.set(e.status === 400);
          this.error.set(e.message);
        },
      });
  }
}
