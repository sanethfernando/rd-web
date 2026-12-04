import { HttpInterceptorFn } from '@angular/common/http';
import { tokenStorage } from './token-storage';

/** Adds the login token to API calls. Guests send no header, and every endpoint still works for them. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = tokenStorage.read()?.token;
  if (!token || !req.url.startsWith('/api/') || req.headers.has('Authorization')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
