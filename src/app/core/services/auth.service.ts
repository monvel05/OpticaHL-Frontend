import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Preferences } from '@capacitor/preferences';
import { environment } from '@env';

// 1. INTERFACES ACTUALIZADAS
export interface Usuario {
  id_operador: number;
  nombre_completo?: string;
  nombre?: string;
  usuario_login?: string; 
  usuario?: string;
  roles: string[];
  id_sucursal: number; // Vital para la separación de datos por sucursal en el backend
}

export interface AuthResponse {
  token: string;
  usuario: Usuario;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  
  private apiUrl = `${environment.apiUrl}/auth`;

  // 2. ESTADOS REACTIVOS
  private authState = new BehaviorSubject<boolean>(false);
  public isAuthenticated$ = this.authState.asObservable();

  private currentUserSubject = new BehaviorSubject<Usuario | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  // 3. CACHÉ EN MEMORIA (Para acceso síncrono ultra-rápido en Interceptors)
  private currentToken: string | null = null;
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = this.checkToken();
  }

  public ensureInitialized(): Promise<void> {
    return this.initPromise;
  }

  /**
   * Autentica al operador contra `/api/auth/login`, normaliza roles y nombres,
   * almacena el JWT exclusivamente en Capacitor Preferences (OWASP A02) y actualiza
   * los estados reactivos de sesión.
   *
   * @param credenciales - Credenciales de acceso (`usuario`, `password`, `sucursal_actual`).
   * @returns Observable con la respuesta de autenticación del servidor.
   */
  login(credenciales: any): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credenciales).pipe(
      tap(async (response: any) => {
        if (response && response.token) {
          
          let usuarioLogueado = response.operador || response.usuario || response.user || response.datos || {};
          
          // Formatear a array si viene como string
          if (typeof usuarioLogueado.roles === 'string') {
            usuarioLogueado.roles = usuarioLogueado.roles.split(',').map((r: string) => r.trim()).filter(Boolean);
          }
          if (!Array.isArray(usuarioLogueado.roles)) {
            usuarioLogueado.roles = [];
          }

          // Normalizar propiedades de nombre y usuario
          usuarioLogueado.nombre_completo = usuarioLogueado.nombre_completo || usuarioLogueado.nombre || usuarioLogueado.usuario_login || usuarioLogueado.usuario;
          usuarioLogueado.nombre = usuarioLogueado.nombre || usuarioLogueado.nombre_completo;
          usuarioLogueado.usuario_login = usuarioLogueado.usuario_login || usuarioLogueado.usuario;
          usuarioLogueado.usuario = usuarioLogueado.usuario || usuarioLogueado.usuario_login;

          // Guardar caché en memoria
          this.currentToken = response.token;
          
          // Persistencia segura del JWT solo en Capacitor Preferences (nunca en localStorage - OWASP A02)
          await Preferences.set({ key: 'auth_token', value: response.token });
          await Preferences.set({ key: 'usuario', value: JSON.stringify(usuarioLogueado) });
          try {
            localStorage.removeItem('auth_token');
            localStorage.setItem('usuario', JSON.stringify(usuarioLogueado));
          } catch (_) {}
          
          // Actualizar estados reactivos
          this.currentUserSubject.next(usuarioLogueado);
          this.authState.next(true);
        }
      })
    );
  }

  async logout(redirect: boolean = true): Promise<void> {
    this.currentToken = null; // Limpiar memoria
    await Preferences.remove({ key: 'auth_token' });
    await Preferences.remove({ key: 'usuario' });
    try { localStorage.removeItem('auth_token'); localStorage.removeItem('usuario'); } catch (_) {}
    
    this.currentUserSubject.next(null);
    this.authState.next(false);
    
    if (redirect) {
      this.router.navigate(['/auth/login']);
    }
  }

  /**
   * Restaura una sesión persistida en Capacitor Preferences verificando que el token
   * exista y no esté expirado; en caso contrario limpia el estado local silenciosamente.
   */
  private async checkToken() {
    try {
      const token = await this.getTokenAsync();
      const { value: usuarioJson } = await Preferences.get({ key: 'usuario' });

      if (token && !this.isTokenExpired(token) && usuarioJson && usuarioJson !== 'undefined' && usuarioJson !== 'null') {
        this.currentToken = token; // Cargar a memoria
        const parsedUsuario = JSON.parse(usuarioJson);
        parsedUsuario.nombre_completo = parsedUsuario.nombre_completo || parsedUsuario.nombre || parsedUsuario.usuario_login || parsedUsuario.usuario;
        parsedUsuario.nombre = parsedUsuario.nombre || parsedUsuario.nombre_completo;
        parsedUsuario.usuario_login = parsedUsuario.usuario_login || parsedUsuario.usuario;
        parsedUsuario.usuario = parsedUsuario.usuario || parsedUsuario.usuario_login;

        try {
          localStorage.removeItem('auth_token');
          localStorage.setItem('usuario', JSON.stringify(parsedUsuario));
        } catch (_) {}
        this.currentUserSubject.next(parsedUsuario);
        this.authState.next(true);
      } else {
        await this.logout(false);
      }
    } catch (e) {
      console.warn('Error al restaurar sesión. Limpiando credenciales...', e);
      await this.logout(false);
    }
  }

  /** Método asíncrono para Capacitor */
  private async getTokenAsync(): Promise<string | null> {
    const { value } = await Preferences.get({ key: 'auth_token' });
    return value;
  }

  /**
   * Evalúa si un JWT ya superó su marca de expiración (`exp`) comparando en segundos UNIX.
   *
   * @param token - Cadena JWT codificada en Base64URL.
   * @returns `true` si el token está expirado o malformado.
   */
  private isTokenExpired(token: string): boolean {
    const payload = this.decodePayload(token);
    if (!payload || !payload.exp) return true;
    const now = Math.floor(Date.now() / 1000);
    return payload.exp < now;
  }

  /**
   * Decodifica el segmento payload (parte central) de un token JWT sin validar firma.
   *
   * @param token - Token JWT completo (`header.payload.signature`).
   * @returns Objeto JSON decodificado o `null` si ocurre un error de formato.
   */
  private decodePayload(token: string): any {
    try {
      const payload = token.split('.')[1];
      return JSON.parse(atob(payload));
    } catch {
      return null;
    }
  }

  // =====================
  // ⚡ NUEVOS MÉTODOS SÍNCRONOS (Para Guards e Interceptors)
  // =====================

  /** 
   * Devuelve si el usuario está autenticado instantáneamente.
   * Ideal para el auth.guard.ts
   */
  estaAutenticado(): boolean {
    return this.authState.value;
  }

  /** 
   * Extrae los roles actuales del usuario en memoria.
   * Usado por el role.guard.ts
   */
  obtenerRolesActuales(): string[] {
    const user = this.currentUserSubject.value;
    return user?.roles || [];
  }

  /**
   * Verifica instantáneamente si el usuario tiene al menos un rol permitido.
   */
  tieneRolesPermitidos(rolesPermitidos: string[]): boolean {
    if (!rolesPermitidos || rolesPermitidos.length === 0) return true;
    const misRoles = this.obtenerRolesActuales().map(r => r.toUpperCase());
    return rolesPermitidos.some(rol => misRoles.includes(rol.toUpperCase()));
  }

  /**
   * Obtiene la sucursal activa del operador.
   * Crítico para inyectar en las peticiones de ventas, inventario y caja.
   */
  obtenerSucursalActual(): number | null {
    return this.currentUserSubject.value?.id_sucursal || null;
  }

  obtenerNombreUsuarioActual(): string {
    const u = this.currentUserSubject.value;
    return u?.nombre_completo || u?.nombre || u?.usuario_login || u?.usuario || 'Operador';
  }

  /**
   * Obtiene el token de manera síncrona. 
   */
  getTokenSync(): string | null {
    return this.currentToken;
  }
}