import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from './core/auth/auth.store';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: { '(document:click)': 'closeOnOutsideClick($event)' },
})
export class App {
  private router = inject(Router);
  private element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly auth = inject(AuthStore);
  protected readonly menuOpen = signal(false);

  protected logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
    this.router.navigateByUrl('/');
  }

  protected closeOnOutsideClick(event: Event): void {
    const menu = this.element.nativeElement.querySelector('.account-menu');
    if (!menu?.contains(event.target as Node)) this.menuOpen.set(false);
  }
}
