import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ImpresoraZebraService } from './impresora-zebra.service';

export interface Proveedor {
  id_proveedor?: number;
  tipo_cliente: 'Persona' | 'Negocio';
  razon_social: string;
  nombre?: string;
  telefono?: string;
  domicilio?: string;
  colonia?: string;
  localidad?: string;
  estado?: string;
  cp?: string;
  lada?: string;
  tel_negocio?: string;
  ext?: string;
  fax?: string;
  email?: string;
  responsable?: string;
  telefono_responsable?: string;
  celular?: string;
  observaciones?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProveedoresService {
  private API = environment.apiUrl;

  constructor(
    private http: HttpClient,
    private zebraService: ImpresoraZebraService
  ) { }

  // ==================== PROVEEDORES ====================

  getProveedores(query: string = '', buscarPor: string = 'NOMBRE'): Observable<Proveedor[]> {
    return this.http.get<Proveedor[]>(`${this.API}/proveedores?q=${query}&buscarPor=${buscarPor}`);
  }

  guardarProveedor(proveedor: Proveedor): Observable<any> {
    if (proveedor.id_proveedor) {
      return this.http.put(`${this.API}/proveedores/${proveedor.id_proveedor}`, proveedor);
    }
    return this.http.post(`${this.API}/proveedores`, proveedor);
  }

  desactivarProveedor(id: number): Observable<any> {
    return this.http.put(`${this.API}/proveedores/${id}/desactivar`, {});
  }

  // ==================== COMPRAS Y VALES ====================

  guardarCompra(compra: any, items: any[]): Observable<any> {
    return this.http.post(`${this.API}/proveedores/compras`, { compra, items });
  }

  guardarVale(vale: any, detalles: any[]): Observable<any> {
    return this.http.post(`${this.API}/proveedores/vales`, { vale, detalles });
  }

  // ==================== IMPRESIÓN ZEBRA UNIFICADA ====================

  // Imprimir lote completo de etiquetas al registrar una compra (6.3 × 2.2 cm doblable)
  imprimirEtiquetasZebra(items: any[], nombreImpresora: string = 'ZebraDesigner'): Observable<any> {
    return this.zebraService.imprimirLote(items, nombreImpresora);
  }

  // Reimprimir etiquetas de un artículo individual por su código o ID
  reimprimirEtiqueta(codigo: string, cantidad: number = 1, nombreImpresora: string = 'ZebraDesigner'): Observable<any> {
    return this.zebraService.reimprimirPorCodigo(codigo, cantidad, nombreImpresora);
  }
}