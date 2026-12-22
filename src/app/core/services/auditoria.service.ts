import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuditoriaService {
  private readonly URL = `${environment.apiUrl}/auditoria`;

  constructor(private http: HttpClient) {}

  obtenerAuditoria(filtros?: {
    modulo?: string;
    id_usuario?: string | number;
    q?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    limit?: number;
  }): Observable<any> {
    let params = new HttpParams();
    if (filtros?.modulo && filtros.modulo !== 'TODOS') params = params.set('modulo', filtros.modulo);
    if (filtros?.id_usuario && filtros.id_usuario !== 'TODOS') params = params.set('id_usuario', String(filtros.id_usuario));
    if (filtros?.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros?.fecha_inicio) params = params.set('fecha_inicio', filtros.fecha_inicio);
    if (filtros?.fecha_fin) params = params.set('fecha_fin', filtros.fecha_fin);
    if (filtros?.limit) params = params.set('limit', String(filtros.limit));
    return this.http.get<any>(this.URL, { params });
  }
}
