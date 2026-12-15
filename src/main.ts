import { ErrorHandler, Injectable, provideZoneChangeDetection } from '@angular/core';
import 'zone.js';  // Included with Angular CLI.
import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { tokenInterceptor } from './app/core/auth/interceptors/token.interceptor';

/**
 * Manejador global que detecta errores de chunks dinámicos desactualizados tras un deploy
 * en CloudFront/S3 y recarga la aplicación una sola vez para obtener los módulos nuevos.
 */
@Injectable()
class ChunkReloadErrorHandler implements ErrorHandler {
  private static readonly RELOAD_KEY = 'opticahl_chunk_reload_ts';

  handleError(error: any): void {
    const mensaje = String(error?.message || error?.rejection?.message || error || '');
    const esErrorDeChunk =
      /Failed to fetch dynamically imported module/i.test(mensaje) ||
      /Importing a module script failed/i.test(mensaje) ||
      /Loading chunk [\d\w-]+ failed/i.test(mensaje) ||
      /ChunkLoadError/i.test(mensaje);

    if (esErrorDeChunk && typeof window !== 'undefined') {
      try {
        const ultimoIntento = Number(sessionStorage.getItem(ChunkReloadErrorHandler.RELOAD_KEY) || 0);
        const ahora = Date.now();
        // Seguro anti-bucle: recargar solo si no se recargó en los últimos 15 segundos
        if (!ultimoIntento || ahora - ultimoIntento > 15_000) {
          sessionStorage.setItem(ChunkReloadErrorHandler.RELOAD_KEY, String(ahora));
          window.location.reload();
          return;
        }
      } catch {
        window.location.reload();
        return;
      }
    }

    console.error(error);
  }
}

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection(),
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: ErrorHandler, useClass: ChunkReloadErrorHandler },
    provideIonicAngular(),
    provideRouter(routes),

    // Registro global del interceptor de tokens
    provideHttpClient(
      withXhr(),
      withInterceptors([tokenInterceptor])
    ),

    provideCharts(withDefaultRegisterables()),
  ],
});
