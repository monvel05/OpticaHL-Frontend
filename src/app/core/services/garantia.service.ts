import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class GarantiaService {
  private readonly URL = `${environment.apiUrl}/garantias`;

  constructor(private http: HttpClient) {}

  obtenerGarantias(filtros?: { estado?: string; q?: string; id_sucursal?: string }): Observable<any> {
    let params = new HttpParams();
    if (filtros?.estado && filtros.estado !== 'TODAS') params = params.set('estado', filtros.estado);
    if (filtros?.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros?.id_sucursal && filtros.id_sucursal !== 'TODAS') params = params.set('id_sucursal', filtros.id_sucursal);
    return this.http.get<any>(this.URL, { params });
  }

  buscarOrden(folio: string): Observable<any> {
    return this.http.get<any>(`${this.URL}/buscar-orden/${encodeURIComponent(folio.trim())}`);
  }

  crearGarantia(payload: any): Observable<any> {
    return this.http.post<any>(this.URL, payload);
  }

  actualizarEstado(idGarantia: number, estado: string, resolucion?: string): Observable<any> {
    return this.http.put<any>(`${this.URL}/${idGarantia}/estado`, { estado, resolucion });
  }
}
