import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { environment } from '@env';
import { generarCode128SVG } from '../utils/code128-svg.util';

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
 *
 * Cadena de respaldo automática:
 *  1. Spooler local en el backend (`/api/proveedores/...`)
 *  2. Agente local Zebra Browser Print (`environment.zebraUrl`)
 *  3. Servicio de impresión del navegador (`Ctrl + P` / `window.print()`) en formato exacto 6.3 × 2.2 cm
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

  private escaparHtml(valor: unknown): string {
    return String(valor || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
   * Fallback universal: abre el diálogo de impresión del sistema (`Ctrl + P`) con un iframe oculto
   * configurado exactamente a 6.3 cm × 2.2 cm (tirita izquierda 3.1 cm, área imprimible 3.2 × 1.1 cm por cara,
   * Lado A con código de barras Code 128 + SKU y Lado B invertido 180° con Nombre, Marca/Color y Precio).
   */
  abrirDialogoImpresionNavegador(etiquetas: ProductoEtiquetaZebra[]): boolean {
    if (typeof document === 'undefined' || !Array.isArray(etiquetas) || etiquetas.length === 0) {
      return false;
    }

    const bloquesHtml: string[] = [];

    for (const item of etiquetas) {
      const copias = Math.max(1, Math.min(500, Math.floor(Number(item?.cantidad) || 1)));
      const codigoFuente =
        item?.codigo ??
        item?.sku ??
        (item?.id_articulo !== undefined && item?.id_articulo !== null ? String(item.id_articulo) : '');
      const codigoSeguro = this.sanitizarCodigoZpl(codigoFuente);
      const svgBarcode = generarCode128SVG(codigoSeguro);

      const nombre = this.escaparHtml(String(item?.nombre || 'Hospital de Lentes').trim().slice(0, 26));
      const marca = String(item?.marca || '').trim();
      const color = String(item?.color || '').trim();
      const detalleSecundario = this.escaparHtml([marca, color].filter(Boolean).join(' · ').slice(0, 28));

      const precioNum = Number(item?.precio_venta ?? item?.precio);
      const precioTexto = Number.isFinite(precioNum) && precioNum > 0
        ? `$${precioNum.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : '';

      const htmlEtiqueta = `
        <section class="etiqueta">
          <div class="tirita"></div>
          <div class="imprimible">
            <div class="lado-a">
              <div class="barcode-wrap">${svgBarcode}</div>
              <div class="sku">${this.escaparHtml(codigoSeguro)}</div>
            </div>
            <div class="lado-b">
              <div class="nombre">${nombre}</div>
              ${detalleSecundario ? `<div class="detalle">${detalleSecundario}</div>` : ''}
              ${precioTexto ? `<div class="precio">${this.escaparHtml(precioTexto)}</div>` : ''}
            </div>
          </div>
        </section>
      `;

      for (let i = 0; i < copias; i++) {
        bloquesHtml.push(htmlEtiqueta);
      }
    }

    const documentoHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiquetas Zebra - Hospital de Lentes</title>
  <style>
    @page {
      size: 63mm 22mm;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      width: 63mm;
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
    }
    .etiqueta {
      width: 63mm;
      height: 22mm;
      display: flex;
      flex-direction: row;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .etiqueta:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .tirita {
      width: 31mm;
      height: 22mm;
      flex: 0 0 31mm;
    }
    .imprimible {
      width: 32mm;
      height: 22mm;
      flex: 0 0 32mm;
      display: flex;
      flex-direction: column;
    }
    .lado-a {
      width: 32mm;
      height: 11mm;
      padding: 0.7mm 1mm 0.4mm 1mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .barcode-wrap {
      width: 28mm;
      height: 6.2mm;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .barcode-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .sku {
      margin-top: 0.4mm;
      font-size: 6.8pt;
      font-weight: 700;
      letter-spacing: 0.3px;
      line-height: 1;
      text-align: center;
      max-width: 30mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lado-b {
      width: 32mm;
      height: 11mm;
      padding: 0.5mm 1mm;
      transform: rotate(180deg);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      overflow: hidden;
    }
    .nombre {
      font-size: 7.2pt;
      font-weight: 700;
      line-height: 1.05;
      max-width: 30mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .detalle {
      font-size: 5.2pt;
      font-weight: 500;
      line-height: 1.05;
      margin-top: 0.3mm;
      max-width: 30mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .precio {
      font-size: 8.8pt;
      font-weight: 800;
      line-height: 1.05;
      margin-top: 0.4mm;
    }
  </style>
</head>
<body>${bloquesHtml.join('')}</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const limpiarIframe = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      limpiarIframe();
      return false;
    }

    doc.open();
    doc.write(documentoHtml);
    doc.close();

    const win = iframe.contentWindow;
    win.addEventListener('afterprint', () => setTimeout(limpiarIframe, 300), { once: true });

    setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch (err) {
        console.warn('[ImpresoraZebra] No se pudo abrir el diálogo de impresión del navegador:', err);
      }
      setTimeout(limpiarIframe, 60_000);
    }, 120);

    return true;
  }

  /**
   * Envía código ZPL directamente al agente local Zebra Browser Print.
   */
  enviarZPLBrowserPrint(zplCode: string): Observable<string> {
    return this.http.post(this.zebraUrl, zplCode, { responseType: 'text' }).pipe(
      catchError((error) => {
        console.warn('[ImpresoraZebra] Zebra Browser Print no disponible; se usará diálogo de impresión del navegador.', error?.status || '');
        return throwError(
          () => new Error('Zebra Browser Print no detectado.')
        );
      })
    );
  }

  /**
   * Imprime una o más copias de una etiqueta individual.
   * Flujo: Backend spooler -> Zebra Browser Print -> Diálogo de impresión del navegador (Ctrl + P).
   */
  imprimirEtiqueta(
    producto: ProductoEtiquetaZebra,
    cantidad = 1,
    nombreImpresora = 'ZebraDesigner'
  ): Observable<any> {
    const copias = Math.max(1, Math.min(500, Math.floor(Number(cantidad) || 1)));
    const clave =
      producto?.codigo ||
      producto?.sku ||
      (producto?.id_articulo !== undefined ? String(producto.id_articulo) : '');

    if (clave) {
      return this.reimprimirPorCodigo(clave, copias, nombreImpresora, producto).pipe(
        catchError(() => {
          const zplLocal = Array.from({ length: copias }, () => this.generarZPL(producto)).join('\n');
          return this.enviarZPLBrowserPrint(zplLocal).pipe(
            switchMap(() => of({ success: true, message: 'Etiqueta enviada a Zebra Browser Print.' })),
            catchError(() => {
              this.abrirDialogoImpresionNavegador([{ ...producto, cantidad: copias }]);
              return of({
                success: true,
                fallbackNavegador: true,
                message: 'Impresora Zebra no detectada. Abriendo diálogo de impresión del sistema...'
              });
            })
          );
        })
      );
    }

    const zplLocal = Array.from({ length: copias }, () => this.generarZPL(producto)).join('\n');
    return this.enviarZPLBrowserPrint(zplLocal).pipe(
      switchMap(() => of({ success: true, message: 'Etiqueta enviada a Zebra Browser Print.' })),
      catchError(() => {
        this.abrirDialogoImpresionNavegador([{ ...producto, cantidad: copias }]);
        return of({
          success: true,
          fallbackNavegador: true,
          message: 'Impresora Zebra no detectada. Abriendo diálogo de impresión del sistema...'
        });
      })
    );
  }

  /**
   * Reimprime etiqueta por código/SKU o ID consultando datos completos en BD desde el backend.
   * Si ni el spooler ni Zebra Browser Print responden, abre el diálogo de impresión (`Ctrl + P`).
   */
  reimprimirPorCodigo(
    codigo: string,
    cantidad = 1,
    nombreImpresora = 'ZebraDesigner',
    productoRespaldo?: ProductoEtiquetaZebra
  ): Observable<any> {
    return this.http
      .post<any>(`${this.apiUrl}/reimprimir-etiqueta`, {
        codigo,
        cantidad,
        nombreImpresora
      })
      .pipe(
        switchMap((res) => {
          if (res?.spoolerWarning && res?.zpl) {
            const articuloParaFallback: ProductoEtiquetaZebra = {
              ...(productoRespaldo || {}),
              ...(res.articulo || {}),
              codigo: res.articulo?.codigo || productoRespaldo?.codigo || codigo,
              cantidad
            };

            if (!this.zebraUrl) {
              this.abrirDialogoImpresionNavegador([articuloParaFallback]);
              return of({
                ...res,
                fallbackNavegador: true,
                message: 'Abriendo diálogo de impresión del sistema (Ctrl + P)...'
              });
            }

            return this.enviarZPLBrowserPrint(res.zpl).pipe(
              switchMap(() => of({ ...res, enviadoPorBrowserPrint: true })),
              catchError(() => {
                this.abrirDialogoImpresionNavegador([articuloParaFallback]);
                return of({
                  ...res,
                  fallbackNavegador: true,
                  message: 'Impresora Zebra directa no detectada. Abriendo diálogo de impresión...'
                });
              })
            );
          }
          return of(res);
        })
      );
  }

  /**
   * Imprime un lote de etiquetas (ej. recepción de compra de proveedor).
   * Si ni el spooler ni Zebra Browser Print responden, abre el diálogo de impresión (`Ctrl + P`) con todo el lote.
   */
  imprimirLote(items: ProductoEtiquetaZebra[], nombreImpresora = 'ZebraDesigner'): Observable<any> {
    return this.http
      .post<any>(`${this.apiUrl}/imprimir-etiquetas`, {
        items,
        nombreImpresora
      })
      .pipe(
        switchMap((res) => {
          if (res?.spoolerWarning && res?.zpl) {
            const itemsParaFallback: ProductoEtiquetaZebra[] =
              Array.isArray(res.items) && res.items.length > 0 ? res.items : items;

            if (!this.zebraUrl) {
              this.abrirDialogoImpresionNavegador(itemsParaFallback);
              return of({
                ...res,
                fallbackNavegador: true,
                message: 'Abriendo diálogo de impresión del sistema para el lote...'
              });
            }

            return this.enviarZPLBrowserPrint(res.zpl).pipe(
              switchMap(() => of({ ...res, enviadoPorBrowserPrint: true })),
              catchError(() => {
                this.abrirDialogoImpresionNavegador(itemsParaFallback);
                return of({
                  ...res,
                  fallbackNavegador: true,
                  message: 'Impresora Zebra directa no detectada. Abriendo diálogo de impresión...'
                });
              })
            );
          }
          return of(res);
        })
      );
  }
}
