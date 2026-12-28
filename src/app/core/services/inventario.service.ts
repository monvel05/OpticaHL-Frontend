import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { tap, map, catchError, timeout } from 'rxjs/operators';
import { environment } from '@env';

// Interfaz mapeada al 100% con la base de datos
export interface Articulo {
  id_articulo?: number;
  codigo: string;
  nombre: string;
  categoria: 'ARMAZON' | 'LENTE_CONTACTO' | 'ACCESORIO' | 'SERVICIO'; // Formato unificado
  id_proveedor?: number;
  nombre_proveedor?: string;
  costo: number;
  precio_venta: number;
  activo?: number;
  // Propiedades detalladas
  marca?: string;
  color?: string;
  material?: string;
  estilo?: string;
  puente?: string;
  diagonal?: string;
  base?: string;
  // Propiedades de inventario por sucursal
  stock_actual: number;
  stock_minimo: number;
  ubicacion_estante?: string;
}

export interface InventarioResumen {
  total_articulos: number;
  total_piezas?: number;
  valor_total: number;
  stock_critico_total: number;
}

@Injectable({
  providedIn: 'root',
})
export class InventarioService {
  private http = inject(HttpClient);
  private URL_ARTICULOS = `${environment.apiUrl}/articulos`;
  private URL_INVENTARIO = `${environment.apiUrl}/inventario`;

  // Estado compartido para la sincronización multi-sucursal en tiempo real
  private articulos$ = new BehaviorSubject<Articulo[]>([]);
  private resumen$ = new BehaviorSubject<InventarioResumen | null>(null);

  constructor() {}

  // ==========================================
  // SINCRO EN TIEMPO REAL CON PAGINACIÓN Y CATEGORÍA
  // ==========================================

  /** * Carga los artículos paginados desde el Backend. */
  cargarArticulos(
    idSucursal: string = 'HL01',
    categoria: string = 'Z',
    page: number = 1,
    limit: number = 50,
    reset: boolean = true,
    q: string = '',
    soloAlertas: boolean = false,
  ): Promise<boolean> {
    return new Promise((resolve) => {
      const params: Record<string, string> = {
        id_sucursal: idSucursal,
        categoria,
        page: String(page),
        limit: String(limit),
      };
      if (q && q.trim()) params['q'] = q.trim();
      if (soloAlertas) params['solo_alertas'] = '1';

      this.http.get<{ success: boolean; data: Articulo[]; resumen?: InventarioResumen; has_more?: boolean }>(
        `${this.URL_INVENTARIO}/general`,
        { params }
      ).pipe(
        timeout(15000)
      ).subscribe({
        next: (res) => {
          if (res.success) {
            if (reset && res.resumen) {
              this.resumen$.next(res.resumen);
            }
            const datosActuales = reset ? [] : this.articulos$.getValue();
            this.articulos$.next([...datosActuales, ...res.data]);
            resolve(typeof res.has_more === 'boolean' ? res.has_more : res.data.length === limit);
          } else {
            resolve(false);
          }
        },
        error: (err) => {
          console.error('Error cargando artículos de la API:', err);
          resolve(false);
        },
      });
    });
  }

  /** Expone el stream para actualización automática de las pantallas */
  getArticulosStream(): Observable<Articulo[]> {
    return this.articulos$.asObservable();
  }

  /** Expone el resumen global (no limitado a la página de 50) */
  getResumenStream(): Observable<InventarioResumen | null> {
    return this.resumen$.asObservable();
  }

  // ==========================================
  // FILTROS Y REGLAS (Juan y Mariana)
  // ==========================================

  /** MARIANA: Consulta rápida de inventario (Excluye servicios) */
  getProductosFisicos(): Observable<Articulo[]> {
    return this.getArticulosStream().pipe(
      map((lista) => lista.filter((a) => a.categoria !== 'SERVICIO')),
    );
  }

  /** JUAN: Flujo de Servicios (Exámenes de la vista, reparaciones) */
  getServicios(): Observable<Articulo[]> {
    return this.getArticulosStream().pipe(
      map((lista) => lista.filter((a) => a.categoria === 'SERVICIO')),
    );
  }

  /** MARIANA: Alertas de stock crítico (Usa el endpoint de tu compañera) */
  obtenerAlertasStock(): Observable<Articulo[]> {
    return this.http
      .get<{
        success: boolean;
        data: Articulo[];
      }>(`${this.URL_INVENTARIO}/alertas`)
      .pipe(map((res) => res.data));
  }

  // ==========================================
  // OPERACIONES (POST, PUT, DELETE)
  // ==========================================

  crearArticulo(articulo: any): Observable<any> {
    return this.http.post<any>(this.URL_ARTICULOS, articulo);
  }

  obtenerSiguienteCodigo(params: { id_marca?: number | null; marca?: string; prefijo?: string; categoria?: string }): Observable<{ success: boolean; prefijo: string; siguiente_numero: number; codigo: string }> {
    const query: any = {};
    if (params.id_marca) query.id_marca = String(params.id_marca);
    if (params.marca) query.marca = params.marca;
    if (params.prefijo) query.prefijo = params.prefijo;
    if (params.categoria) query.categoria = params.categoria;
    return this.http.get<{ success: boolean; prefijo: string; siguiente_numero: number; codigo: string }>(
      `${this.URL_ARTICULOS}/siguiente-codigo`,
      { params: query }
    );
  }

  verificarDuplicado(params: { modelo?: string; marca?: string; nombre?: string; excluir_id?: number | null }): Observable<{
    success: boolean;
    existe: boolean;
    modelo_detectado?: string;
    marca_detectada?: string;
    coincidencias: Array<{
      id_articulo: number;
      codigo: string;
      nombre: string;
      categoria: string;
      clave_prod_serv?: string | null;
      id_proveedor?: number | null;
      marca: string;
      color: string;
      material: string;
      estilo: string;
      puente?: number;
      diagonal?: number;
      base?: string;
      stock_minimo?: number;
      precio_venta: number;
      costo: number;
      stock_total: number;
      stock_actual?: number;
      stocks_sucursales?: Record<string, number>;
      tipo_coincidencia: 'EXACTA' | 'SIMILAR';
    }>;
  }> {
    const query: Record<string, string> = {};
    if (params.modelo) query['modelo'] = params.modelo;
    if (params.marca) query['marca'] = params.marca;
    if (params.nombre) query['nombre'] = params.nombre;
    if (params.excluir_id) query['excluir_id'] = String(params.excluir_id);
    return this.http.get<any>(`${this.URL_ARTICULOS}/verificar-duplicado`, { params: query });
  }

  actualizarArticulo(id: number, articulo: any): Observable<any> {
    return this.http.put<any>(`${this.URL_ARTICULOS}/${id}`, articulo);
  }

  desactivarArticulo(id: number): Observable<any> {
    return this.http.put<any>(`${this.URL_ARTICULOS}/${id}/desactivar`, {});
  }

  // Este llama a la funcion de que esta en el controlador de inventario y actualiza el stock 
  // del articulo en la sucursal correspondiente
  actualizarStock(
    idArticulo: number,
    idSucursal: string,
    nuevoStock: number,
  ): Observable<any> {
    return this.http.put<any>(
      `${this.URL_INVENTARIO}/stock/${idArticulo}/${idSucursal}`,
      { nuevo_stock: nuevoStock },
    );
  }

  // Esta es la funcion que esta en el controlador de articulo y es para el spinner
  ajustarStockRapido(
    idArticulo: number,
    idSucursal: string,
    cantidadAjuste: number,
  ): Observable<any> {
    return this.http.put<any>(`${this.URL_ARTICULOS}/${idArticulo}/stock`, {
      id_sucursal: idSucursal,
      cantidad_ajuste: cantidadAjuste,
    });
  }

  obtenerSucursales(): Observable<{ id_sucursal: string; nombre: string }[]> {
    return this.http.get<{ success: boolean; data: { id_sucursal: string; nombre: string }[] }>(`${this.URL_INVENTARIO}/sucursales`).pipe(
      map(res => res && res.data && res.data.length > 0 ? res.data : [
        { id_sucursal: 'HL01', nombre: 'Matriz Hospital de Lentes' },
        { id_sucursal: 'MAT', nombre: 'Sucursal Matriz Centro' }
      ]),
      catchError(() => of([
        { id_sucursal: 'HL01', nombre: 'Matriz Hospital de Lentes' },
        { id_sucursal: 'MAT', nombre: 'Sucursal Matriz Centro' }
      ]))
    );
  }

  importarArticulosMasivo(articulos: any[], idSucursal: string): Observable<any> {
    return this.http.post<any>(`${this.URL_ARTICULOS}/importar-masivo`, {
      articulos,
      id_sucursal: idSucursal
    });
  }

  obtenerKardex(idArticulo: number, idSucursal?: string): Observable<any> {
    const params: any = {};
    if (idSucursal && idSucursal !== 'TODAS') params.id_sucursal = idSucursal;
    return this.http.get<any>(`${this.URL_INVENTARIO}/kardex/${idArticulo}`, { params });
  }

  obtenerAlertasCaducidad(idSucursal?: string, meses: number = 3): Observable<any> {
    const params: any = { meses: String(meses) };
    if (idSucursal && idSucursal !== 'TODAS') params.id_sucursal = idSucursal;
    return this.http.get<any>(`${this.URL_INVENTARIO}/lotes/alertas`, { params });
  }

  obtenerLotesArticulo(idArticulo: number, idSucursal?: string): Observable<any> {
    const params: any = {};
    if (idSucursal && idSucursal !== 'TODAS') params.id_sucursal = idSucursal;
    return this.http.get<any>(`${this.URL_INVENTARIO}/lotes/${idArticulo}`, { params });
  }

  registrarLote(payload: { id_articulo: number; id_sucursal: string; numero_lote: string; fecha_caducidad: string; cantidad: number; notas?: string }): Observable<any> {
    return this.http.post<any>(`${this.URL_INVENTARIO}/lotes`, payload);
  }

  eliminarLote(idLote: number): Observable<any> {
    return this.http.delete<any>(`${this.URL_INVENTARIO}/lotes/${idLote}`);
  }

  obtenerRecordatoriosRecompra(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/reporte/recordatorios-recompra`);
  }

  enviarRecordatorioRecompra(idRecordatorio: number): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/reporte/recordatorios-recompra/${idRecordatorio}/enviar`, {});
  }
}
