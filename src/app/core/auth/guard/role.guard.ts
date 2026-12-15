import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ToastController } from '@ionic/angular/standalone';
import { AuthService } from 'src/app/core/services/auth.service';

/**
 * Guardia de autorización basada en roles (RBAC).
 * Espera a que concluya la restauración asíncrona de credenciales (evitando expulsiones en F5),
 * valida los roles declarados en `route.data['expectedRoles']` y redirige a la vista principal
 * correspondiente al rol activo cuando el usuario no cuenta con permisos.
 *
 * @param route - Ruta objetivo con la lista de roles esperados en `data.expectedRoles`.
 * @returns Promesa booleana que determina si la navegación continúa.
 */
export const roleGuard: CanActivateFn = async (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toastCtrl = inject(ToastController);

  await authService.ensureInitialized();

  if (!authService.estaAutenticado()) {
    router.navigate(['/auth/login']);
    return false;
  }

  const expectedRoles: string[] = route.data['expectedRoles'] || [];
  if (expectedRoles.length === 0 || authService.tieneRolesPermitidos(expectedRoles)) {
    return true;
  }

  const toast = await toastCtrl.create({
    message: 'Acceso denegado: No tienes los permisos necesarios para esta sección.',
    duration: 3000,
    color: 'danger',
    position: 'bottom',
    icon: 'lock-closed-outline'
  });
  await toast.present();

  const roles = authService.obtenerRolesActuales().map((r) => r.toUpperCase());
  if (roles.includes('ADMINISTRADOR') || roles.includes('MOSTRADOR')) {
    router.navigate(['/mostrador']);
  } else if (roles.includes('CAJA') || roles.includes('CAJER@')) {
    router.navigate(['/caja']);
  } else if (roles.includes('OPTOMETRISTA')) {
    router.navigate(['/optometrista']);
  } else if (roles.includes('INVENTARIO')) {
    router.navigate(['/inventario']);
  } else {
    router.navigate(['/sucursales']);
  }

  return false;
};
