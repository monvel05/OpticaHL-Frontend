import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '@env';

@Injectable({
  providedIn: 'root'
})
export class ImpresoraZebraService {
  private zebraUrl = environment.zebraUrl;

  constructor(private http: HttpClient) {}

  /**
   * Genera el bloque ZPL para una etiqueta estándar de óptica (50 mm x 25 mm)
   * con nombre comercial, descripción recortada, color, código de barras y precio.
   *
   * @param producto - Artículo del catálogo a etiquetar.
   * @returns Secuencia de comandos ZPL normalizada sin sangría sobrante.
   */
  generarZPL(producto: any): string {
    return `
      ^XA
      ^CI28
      ^FO30,30^A0N,25,25^FDHospital de Lentes^FS
      ^FO30,65^A0N,20,20^FD${producto.nombre.substring(0, 30)}^FS
      ^FO30,95^A0N,20,20^FDColor: ${producto.color || 'N/A'}^FS
      ^FO30,120^BCN,40,Y,N,N^FD${producto.codigo}^FS
      ^FO30,190^A0N,30,30^FD$${producto.precio_venta}^FS
      ^XZ
    `.replace(/^\s+/gm, '');
  }

  /**
   * Envía el código ZPL en texto plano al agente local Zebra Browser Print.
   *
   * @param producto - Datos del producto cuya etiqueta se imprimirá.
   * @returns Observable con la respuesta en texto del servicio local de impresión.
   */
  imprimirEtiqueta(producto: any): Observable<any> {
    const zplCode = this.generarZPL(producto);

    return this.http.post(this.zebraUrl, zplCode, { responseType: 'text' }).pipe(
      catchError((error) => {
        console.error('[ImpresoraZebra] Error al contactar con Zebra Browser Print:', error);
        return throwError(
          () => new Error('No se pudo conectar con la impresora. Verifica que Zebra Browser Print esté en ejecución.')
        );
      })
    );
  }
}
