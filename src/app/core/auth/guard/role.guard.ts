import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth.service';
import { ToastController } from '@ionic/angular/standalone';

export const roleGuard: CanActivateFn = async (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toastCtrl = inject(ToastController);

  // Esperar a que termine la restauración asíncrona de sesión (evita expulsión en recargas F5)
  await authService.ensureInitialized();

  if (!authService.estaAutenticado()) {
    router.navigate(['/auth/login']);
    return false;
  }

  // Extraemos el array de roles permitidos desde la configuración de la ruta
  const expectedRoles: string[] = route.data['expectedRoles'] || [];

  // Validamos si el rol del usuario está incluido en los permitidos
  if (expectedRoles.length === 0 || authService.tieneRolesPermitidos(expectedRoles)) {
    return true;
  }

  // UX: Notificación nativa de Ionic informando el bloqueo
  const toast = await toastCtrl.create({
    message: 'Acceso denegado: No tienes los permisos necesarios para esta sección.',
    duration: 3000,
    color: 'danger',
    position: 'bottom',
    icon: 'lock-closed-outline'
  });
  await toast.present();

  // Redirección segura según rol para evitar bucles infinitos
  const roles = authService.obtenerRolesActuales().map(r => r.toUpperCase());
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