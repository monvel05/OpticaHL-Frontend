import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env';

@Injectable({
  providedIn: 'root'
})
export class OrdenService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/ordenes`;

  /**
   * Consulta el listado de órdenes aplicando filtros opcionales de rango de fechas,
   * estatus comercial o identificador de paciente.
   *
   * @param filtros - Criterios de búsqueda opcionales.
   * @returns Observable con las órdenes coincidentes.
   */
  obtenerOrdenes(filtros?: any): Observable<any[]> {
    let params = new HttpParams();
    if (filtros) {
      if (filtros.fecha_inicio) params = params.set('fecha_inicio', filtros.fecha_inicio);
      if (filtros.fecha_fin) params = params.set('fecha_fin', filtros.fecha_fin);
      if (filtros.estatus) params = params.set('estatus', filtros.estatus);
      if (filtros.paciente_id) params = params.set('paciente_id', filtros.paciente_id);
    }
    return this.http.get<any[]>(this.apiUrl, { params });
  }

  /**
   * Obtiene el detalle completo de una orden por su identificador o folio.
   *
   * @param idOrFolio - ID numérico o folio de la orden.
   * @returns Observable con la cabecera y detalle de la orden.
   */
  getDetalle(idOrFolio: string | number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${idOrFolio}`);
  }

  /**
   * Obtiene una orden específica desde el endpoint de caja por su folio.
   *
   * @param folio - Folio de la orden de óptica.
   * @returns Observable con la información de cobro de la orden.
   */
  obtenerOrdenPorFolio(folio: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/caja/orden/${folio}`);
  }

  /**
   * Abre en una nueva pestaña la Nota de Venta / Orden de Trabajo en formato PDF,
   * resolviendo el nombre del operador en sesión para reflejarlo en el comprobante.
   *
   * @param folio - Folio de la orden a imprimir.
   */
  descargarTicketPDF(folio: string): void {
    const userStorage = localStorage.getItem('usuario') || localStorage.getItem('user') || '{}';
    let usuarioData: any = {};

    try {
      usuarioData = JSON.parse(userStorage);
    } catch {
      usuarioData = {};
    }

    const nombreOperador =
      usuarioData.nombre ||
      usuarioData.nombre_completo ||
      usuarioData.username ||
      usuarioData.nombreUsuario ||
      usuarioData.email ||
      localStorage.getItem('nombre') ||
      '';

    const operadorParam = encodeURIComponent(nombreOperador);
    const folioParam = encodeURIComponent(folio);
    const urlPdf = `${this.apiUrl}/pdf/${folioParam}?operador=${operadorParam}`;

    window.open(urlPdf, '_blank');
  }

  /**
   * Crea una nueva orden de venta desde el módulo de mostrador.
   *
   * @param ordenData - Payload con cliente, sucursal, total y artículos.
   * @returns Observable con el folio generado.
   */
  crearOrden(ordenData: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, ordenData);
  }

  /**
   * Actualiza los datos o estatus de una orden existente.
   *
   * @param orderId - Identificador o folio de la orden.
   * @param updateData - Campos a modificar.
   * @returns Observable con la confirmación del servidor.
   */
  modificarOrden(orderId: number | string, updateData: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${orderId}`, updateData);
  }

  /**
   * Registra un abono o liquidación contra la orden indicada.
   *
   * @param orderId - Identificador o folio de la orden.
   * @param pagoData - Monto, método de pago y sucursal.
   * @returns Observable con la respuesta del registro de pago.
   */
  registrarPago(orderId: number | string, pagoData: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${orderId}/pay`, pagoData);
  }

  /**
   * Cancela una orden existente y solicita el reintegro de inventario y devolución en caja.
   *
   * @param orderId - Identificador o folio de la orden a cancelar.
   * @returns Observable con el resultado de la cancelación.
   */
  cancelarOrden(orderId: number | string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${orderId}/cancel`, {});
  }
}
