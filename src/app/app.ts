import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import { HealthApi } from './core/api/health.api';
import { AuthStore } from './core/auth/auth.store';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private health = inject(HealthApi);
  private router = inject(Router);
  protected readonly auth = inject(AuthStore);

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }

  /** Polled every 60 s. A failed call means the backend itself cannot be reached. */
  protected readonly aiStatus = toSignal(
    timer(0, 60_000).pipe(
      switchMap(() =>
        this.health.llm().pipe(
          map((h) => (h.status === 'ok' ? 'AI online · ' + h.model : 'AI ' + h.status)),
          catchError(() => of('Backend not reachable')),
        ),
      ),
    ),
    { initialValue: 'Checking AI…' },
  );

  protected readonly aiOk = computed(() => this.aiStatus().startsWith('AI online'));
}
