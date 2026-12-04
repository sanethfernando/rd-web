import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError, timeout } from 'rxjs';

export interface ApiError {
  code: string;
  message: string;
  status: number;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    timeout(180_000),
    catchError((e: unknown) => {
      let err: ApiError = {
        code: 'TIMEOUT',
        message: 'The server took too long to respond.',
        status: 0,
      };
      if (e instanceof HttpErrorResponse) {
        err = {
          status: e.status,
          code: e.error?.error?.code ?? 'NETWORK',
          message: e.error?.error?.message ?? 'Cannot reach the server.',
        };
      }
      return throwError(() => err);
    }),
  );
