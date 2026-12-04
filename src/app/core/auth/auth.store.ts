import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthApi } from '../api/auth.api';
import { ApiError } from '../error.interceptor';
import { AuthResponse, UserRole } from '../models/api.models';
import { tokenStorage } from './token-storage';

/** The optional login. Guests never need it; logged-in users also get a history of their results. */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly session = signal<AuthResponse | null>(tokenStorage.read());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly loggedIn = computed(() => this.session() !== null);

  constructor() {
    // A saved token may have expired or been revoked by a password reset.
    if (this.session()) {
      this.api.me().subscribe({
        next: (user) => this.save({ token: this.session()!.token, user }),
        error: (e: ApiError) => {
          if (e.status === 401) this.forget();
        },
      });
    }
  }

  login(email: string, password: string) {
    return this.api.login(email, password).pipe(tap((r) => this.save(r)));
  }

  register(name: string, email: string, password: string, role: UserRole) {
    return this.api.register(name, email, password, role).pipe(tap((r) => this.save(r)));
  }

  logout(): void {
    const token = this.session()?.token;
    this.forget();
    if (token) this.api.logout(token).subscribe({ error: () => undefined });
  }

  private save(session: AuthResponse): void {
    tokenStorage.write(session);
    this.session.set(session);
  }

  private forget(): void {
    tokenStorage.clear();
    this.session.set(null);
  }
}

/** For pages that only make sense with an account, such as history. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(AuthStore).loggedIn() ||
  inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

/** Guests may open either workspace; a logged-in user only their own. */
export const roleGuard =
  (role: UserRole): CanActivateFn =>
  () => {
    const own = inject(AuthStore).user()?.role;
    return !own || own === role || inject(Router).createUrlTree(['/dashboard']);
  };
