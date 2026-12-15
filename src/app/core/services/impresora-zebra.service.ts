import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { environment } from '@env';

export interface ProductoEtiquetaZebra {
  id_articulo?: number | string;
  codigo?: string;
  sku?: string;
  nombre?: string;
  marca?: string;
  color?: string;
  precio_venta?: number | string;
  precio?: number | string;
  cantidad?: number;
}

/**
 * Servicio unificado de impresión para etiquetas doblables Zebra GK420t (203 DPI):
 *  - Largo total: 6.3 cm (504 dots) | Tirita izquierda: 3.1 cm (248 dots)
 *  - Área imprimible: 3.2 cm × 2.2 cm (256 × 176 dots) | 1.1 cm (88 dots) por cara
 *  - Lado A (superior, normal): Código de barras Code 128 + SKU
 *  - Lado B (inferior, rotado 180°): Nombre + Marca/Color + Precio
 */
@Injectable({
  providedIn: 'root'
})
export class ImpresoraZebraService {
  private readonly zebraUrl = environment.zebraUrl;
  private readonly apiUrl = `${environment.apiUrl}/proveedores`;

  private readonly anchoTotalDots = 504;
  private readonly xContenido = 256;
  private readonly anchoContenido = 240;
  private readonly altoTotalDots = 176;

  constructor(private http: HttpClient) {}

  private sanitizarTextoZpl(valor: unknown, maxLen = 40): string {
    return String(valor || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\^~\\\r\n\t]/g, ' ')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen);
  }

  private sanitizarCodigoZpl(codigo: unknown): string {
    return String(codigo || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\-_./ ]/g, '')
      .trim()
      .slice(0, 32);
  }

  /**
   * Genera el bloque ZPL unificado (idéntico al backend) para etiqueta doblable 6.3 × 2.2 cm.
   */
  generarZPL(producto: ProductoEtiquetaZebra): string {
    const codigoFuente =
      producto?.codigo ??
      producto?.sku ??
      (producto?.id_articulo !== undefined && producto?.id_articulo !== null ? String(producto.id_articulo) : '');
    const codigoSeguro = this.sanitizarCodigoZpl(codigoFuente);

    const byWidth = codigoSeguro.length > 0 && codigoSeguro.length <= 6 ? 2 : 1;
    const anchoEstimado = (Math.max(1, codigoSeguro.length) * 11 + 35) * byWidth;
    const barcodeX = Math.max(
      this.xContenido + 4,
      Math.round(this.xContenido + (this.anchoContenido - Math.min(this.anchoContenido - 8, anchoEstimado)) / 2)
    );

    const nombreSeguro = this.sanitizarTextoZpl(producto?.nombre || 'Hospital de Lentes', 22);
    const marcaSegura = this.sanitizarTextoZpl(producto?.marca || '', 14);
    const colorSeguro = this.sanitizarTextoZpl(producto?.color || '', 12);
    const detalleSecundario = [marcaSegura, colorSeguro].filter(Boolean).join(' - ').slice(0, 26);

    const precioNum = Number(producto?.precio_venta ?? producto?.precio);
    const precioTexto = Number.isFinite(precioNum) && precioNum > 0 ? `$${precioNum.toFixed(2)}` : '';

    const lineas = [
      '^XA',
      '^CI28',
      `^PW${this.anchoTotalDots}`,
      `^LL${this.altoTotalDots}`,
      '^LH0,0',
      `^FO${barcodeX},10^BY${byWidth},2,44^BCN,44,N,N,N^FD${codigoSeguro}^FS`,
      `^FO${this.xContenido},58^FB${this.anchoContenido},1,0,C^A0N,22,20^FD${codigoSeguro}^FS`
    ];

    if (detalleSecundario) {
      lineas.push(`^FO${this.xContenido},144^FB${this.anchoContenido},1,0,C^A0I,24,20^FD${nombreSeguro}^FS`);
      lineas.push(`^FO${this.xContenido},124^FB${this.anchoContenido},1,0,C^A0I,15,14^FD${detalleSecundario}^FS`);
      if (precioTexto) {
        lineas.push(`^FO${this.xContenido},93^FB${this.anchoContenido},1,0,C^A0I,28,26^FD${precioTexto}^FS`);
      }
    } else {
      lineas.push(`^FO${this.xContenido},138^FB${this.anchoContenido},1,0,C^A0I,26,22^FD${nombreSeguro}^FS`);
      if (precioTexto) {
        lineas.push(`^FO${this.xContenido},98^FB${this.anchoContenido},1,0,C^A0I,30,28^FD${precioTexto}^FS`);
      }
    }

    lineas.push('^XZ');
    return lineas.join('\n');
  }

  /**
   * Envía código ZPL directamente al agente local Zebra Browser Print.
   */
  enviarZPLBrowserPrint(zplCode: string): Observable<string> {
    return this.http.post(this.zebraUrl, zplCode, { responseType: 'text' }).pipe(
      catchError((error) => {
        console.error('[ImpresoraZebra] Error al contactar con Zebra Browser Print:', error);
        return throwError(
          () => new Error('No se pudo conectar con la impresora Zebra. Verifica que Zebra Browser Print esté en ejecución.')
        );
      })
    );
  }

  /**
   * Imprime una o más copias de una etiqueta individual.
   * Prioriza el endpoint unificado del backend (spooler) con respaldo automático a Zebra Browser Print.
   */
  imprimirEtiqueta(
    producto: ProductoEtiquetaZebra,
    cantidad = 1,
    nombreImpresora = 'ZebraDesigner'
  ): Observable<any> {
    const copias = Math.max(1, Math.min(500, Math.floor(Number(cantidad) || 1)));
    const clave = producto?.codigo || producto?.sku || (producto?.id_articulo !== undefined ? String(producto.id_articulo) : '');

    if (clave) {
      return this.reimprimirPorCodigo(clave, copias, nombreImpresora).pipe(
        catchError(() => {
          const zplLocal = Array.from({ length: copias }, () => this.generarZPL(producto)).join('\n');
          return this.enviarZPLBrowserPrint(zplLocal);
        })
      );
    }

    const zplLocal = Array.from({ length: copias }, () => this.generarZPL(producto)).join('\n');
    return this.enviarZPLBrowserPrint(zplLocal);
  }

  /**
   * Reimprime etiqueta por código/SKU o ID consultando datos completos en BD desde el backend.
   * Si el spooler local no está disponible, intenta reenviar el ZPL generado a Zebra Browser Print.
   */
  reimprimirPorCodigo(
    codigo: string,
    cantidad = 1,
    nombreImpresora = 'ZebraDesigner'
  ): Observable<any> {
    return this.http
      .post<any>(`${this.apiUrl}/reimprimir-etiqueta`, {
        codigo,
        cantidad,
        nombreImpresora
      })
      .pipe(
        switchMap((res) => {
          if (res?.spoolerWarning && res?.zpl && this.zebraUrl) {
            return this.enviarZPLBrowserPrint(res.zpl).pipe(
              switchMap(() => of({ ...res, enviadoPorBrowserPrint: true })),
              catchError(() => of(res))
            );
          }
          return of(res);
        })
      );
  }

  /**
   * Imprime un lote de etiquetas (ej. recepción de compra de proveedor).
   */
  imprimirLote(items: ProductoEtiquetaZebra[], nombreImpresora = 'ZebraDesigner'): Observable<any> {
    return this.http
      .post<any>(`${this.apiUrl}/imprimir-etiquetas`, {
        items,
        nombreImpresora
      })
      .pipe(
        switchMap((res) => {
          if (res?.spoolerWarning && res?.zpl && this.zebraUrl) {
            return this.enviarZPLBrowserPrint(res.zpl).pipe(
              switchMap(() => of({ ...res, enviadoPorBrowserPrint: true })),
              catchError(() => of(res))
            );
          }
          return of(res);
        })
      );
  }
}
