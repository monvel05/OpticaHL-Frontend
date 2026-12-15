import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { environment } from '@env';

export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  const token = authService.getTokenSync();
  // Solo adjuntar el JWT en peticiones dirigidas a nuestra API (previene fuga de token a terceros - OWASP A01)
  const esUrlApi = req.url.startsWith(environment.apiUrl) || req.url.startsWith('/api');
  const requestToSend = token && esUrlApi
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(requestToSend).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && esUrlApi && !req.url.includes('/auth/login')) {
        authService.logout();
      }
      return throwError(() => error);
    })
  );
};