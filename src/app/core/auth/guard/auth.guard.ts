import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';

/**
 * Guardia de rutas que verifica si el operador mantiene una sesión autenticada activa.
 * En caso contrario redirige al inicio de sesión conservando la URL de retorno.
 *
 * @param route - Instantánea de la ruta solicitada.
 * @param state - Estado del enrutador con la URL destino.
 * @returns Observable booleano que autoriza o bloquea la activación de la ruta.
 */
export const authGuard: CanActivateFn = (route, state) => {
  const authService: AuthService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticated$.pipe(
    take(1),
    map((isAuth) => {
      if (isAuth) {
        return true;
      }
      router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
      return false;
    })
  );
};
