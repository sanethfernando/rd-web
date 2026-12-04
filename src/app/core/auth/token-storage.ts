import { AuthResponse } from '../models/api.models';

const KEY = 'rd-auth';

/** The saved login, kept apart from AuthStore so the HTTP interceptor can read it without a DI cycle. */
export const tokenStorage = {
  read(): AuthResponse | null {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      return value?.token && value?.user ? (value as AuthResponse) : null;
    } catch {
      return null;
    }
  },
  write(session: AuthResponse): void {
    localStorage.setItem(KEY, JSON.stringify(session));
  },
  clear(): void {
    localStorage.removeItem(KEY);
  },
};
