import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '@env';
import { AuthService } from '../../services/auth.service';

/**
 * Interceptor HTTP que adjunta el encabezado `Authorization: Bearer <token>` exclusivamente
 * a peticiones dirigidas a la API interna (evitando fuga de credenciales a terceros - OWASP A01).
 * Ante una respuesta `401 Unauthorized`, fuerza el cierre de sesión local.
 *
 * @param req - Solicitud HTTP saliente.
 * @param next - Siguiente manejador en la cadena de interceptores.
 * @returns Flujo Observable de eventos HTTP.
 */
export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  const token = authService.getTokenSync();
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
