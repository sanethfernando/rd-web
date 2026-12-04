import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AuthResponse, AuthUser, ForgotPasswordResponse, HistoryEntry, UserRole } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private http = inject(HttpClient);

  register(name: string, email: string, password: string, role: UserRole) {
    return this.http.post<AuthResponse>('/api/auth/register', { name, email, password, role });
  }
  login(email: string, password: string) {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password });
  }
  logout(token: string) {
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    return this.http.post<void>('/api/auth/logout', null, { headers });
  }
  me() {
    return this.http.get<AuthUser>('/api/auth/me');
  }
  forgotPassword(email: string) {
    return this.http.post<ForgotPasswordResponse>('/api/auth/forgot-password', { email });
  }
  resetPassword(token: string, password: string) {
    return this.http.post<void>('/api/auth/reset-password', { token, password });
  }
  history() {
    return this.http.get<HistoryEntry[]>('/api/me/history');
  }
}
