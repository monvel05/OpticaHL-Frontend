import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap, throwError } from 'rxjs';
import jsPDF from 'jspdf';
import { environment } from '@env';
import { AuthService } from './auth.service';
import { ImpresoraZebraService, ProductoEtiquetaZebra } from './impresora-zebra.service';

export interface OpcionesImpresionOrden {
  folioRx?: string | null;
  notas?: string | null;
  entrega?: string | null;
  sinRx?: boolean;
}

export interface ItemCotizacionPDF {
  descripcion: string;
  cantidad: number;
  precioOriginal?: number;
  precio: number;
  porcentajeDescuento?: number;
}

export interface MetadatosCotizacionPDF {
  clienteNombre?: string;
  sucursalNombre?: string;
  sucursalDireccion?: string;
  sucursalTelefono?: string;
  rfcEmpresa?: string;
}

/**
 * Servicio centralizado de impresión de Hospital de Lentes por tipo de papel:
 *  1. Rollo térmico 80 mm (Caja: tickets de venta/pago y venta exprés)
 *  2. Papel pre-cortado de 3 talones 21.6 × 11.2 cm (Mostrador: órdenes de trabajo y reparación)
 *  3. Media Carta Horizontal 21.6 × 14.0 cm (Optometrista: receta médica — solo rol OPTOMETRISTA)
 *  4. Hoja Carta (Corte de caja y cotizaciones)
 *  5. Etiqueta Zebra doblable 6.3 × 2.2 cm (Inventario)
 */
@Injectable({
  providedIn: 'root'
})
export class ImpresionService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly zebraService = inject(ImpresoraZebraService);

  private readonly apiBase = environment.apiUrl;
  private readonly rfcDefault = 'OHL900101XYZ';

  /**
   * Verifica si el operador en sesión cuenta con el rol exclusivo OPTOMETRISTA
   * requerido para imprimir o reimprimir recetas médicas.
   */
  puedeImprimirRecetaMedica(): boolean {
    const roles = this.authService.obtenerRolesActuales().map((r) => r.toUpperCase().trim());
    if (roles.includes('OPTOMETRISTA')) return true;

    try {
      const usuarioStorage = JSON.parse(localStorage.getItem('usuario') || '{}');
      const rolesStorage: string[] = Array.isArray(usuarioStorage.roles)
        ? usuarioStorage.roles
        : typeof usuarioStorage.roles === 'string'
          ? usuarioStorage.roles.split(',')
          : [];
      return rolesStorage.some((r) => String(r).toUpperCase().trim() === 'OPTOMETRISTA');
    } catch {
      return false;
    }
  }

  private resolverNombreOperador(): string {
    const desdeAuth = this.authService.obtenerNombreUsuarioActual();
    if (desdeAuth && desdeAuth !== 'Operador') return desdeAuth;

    try {
      const usuarioData = JSON.parse(localStorage.getItem('usuario') || localStorage.getItem('user') || '{}');
      return (
        usuarioData.nombre_completo ||
        usuarioData.nombre ||
        usuarioData.usuario_login ||
        usuarioData.username ||
        localStorage.getItem('nombre') ||
        'Operador'
      );
    } catch {
      return 'Operador';
    }
  }

  /**
   * Abre un PDF (Blob) en una nueva pestaña del navegador o dispara su descarga si los popups están bloqueados.
   */
  abrirBlobPDF(blob: Blob, nombreArchivo: string, ventanaPrevia?: Window | null): void {
    const blobUrl = URL.createObjectURL(blob);

    if (ventanaPrevia && !ventanaPrevia.closed) {
      ventanaPrevia.location.href = blobUrl;
    } else {
      const nuevaVentana = window.open(blobUrl, '_blank');
      if (!nuevaVentana) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = nombreArchivo.endsWith('.pdf') ? nombreArchivo : `${nombreArchivo}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  }

  // =========================================================================
  // 1. ROLLO TÉRMICO 80 MM (CAJA)
  // =========================================================================

  descargarTicketCaja(folio: string, operador?: string): Observable<Blob> {
    const op = operador || this.resolverNombreOperador();
    const params = new HttpParams().set('operador', op);
    return this.http.get(`${this.apiBase}/caja/ticket-pdf/${encodeURIComponent(folio)}`, {
      params,
      responseType: 'blob'
    });
  }

  imprimirTicketCaja(folio: string, operador?: string): Observable<Blob> {
    const ventana = window.open('', '_blank');
    if (ventana) ventana.document.write('Cargando ticket térmico (80 mm)...');
    return this.descargarTicketCaja(folio, operador).pipe(
      tap({
        next: (blob) => this.abrirBlobPDF(blob, `Ticket_${folio}.pdf`, ventana),
        error: () => {
          if (ventana && !ventana.closed) ventana.close();
        }
      })
    );
  }

  descargarTicketVentaExpres(
    concepto: string,
    monto: number,
    metodoPago: string,
    operador?: string
  ): Observable<Blob> {
    const op = operador || this.resolverNombreOperador();
    const params = new HttpParams()
      .set('concepto', concepto)
      .set('monto', String(monto))
      .set('metodo_pago', metodoPago)
      .set('operador', op);

    return this.http.get(`${this.apiBase}/caja/ticket-expres/pdf`, {
      params,
      responseType: 'blob'
    });
  }

  // =========================================================================
  // 2. PAPEL 3 TALONES 21.6 × 11.2 CM (MOSTRADOR: ÓRDENES Y REPARACIONES)
  // =========================================================================

  descargarOrdenTrabajoPDF(folio: string, opciones?: OpcionesImpresionOrden): Observable<Blob> {
    let params = new HttpParams().set('operador', this.resolverNombreOperador());
    if (opciones?.folioRx) params = params.set('folio_rx', opciones.folioRx);
    if (opciones?.notas) params = params.set('notas', opciones.notas);
    if (opciones?.entrega) params = params.set('entrega', opciones.entrega);
    if (opciones?.sinRx) params = params.set('sin_rx', 'true');

    return this.http.get(`${this.apiBase}/ordenes/pdf/${encodeURIComponent(folio)}`, {
      params,
      responseType: 'blob'
    });
  }

  imprimirOrdenTrabajo(folio: string, opciones?: OpcionesImpresionOrden): Observable<Blob> {
    const ventana = window.open('', '_blank');
    if (ventana) ventana.document.write('Generando orden de 3 talones...');
    return this.descargarOrdenTrabajoPDF(folio, opciones).pipe(
      tap({
        next: (blob) => this.abrirBlobPDF(blob, `Orden_${folio}.pdf`, ventana),
        error: () => {
          if (ventana && !ventana.closed) ventana.close();
        }
      })
    );
  }

  descargarOrdenReparacionPDF(idReparacion: number | string, entrega?: string): Observable<Blob> {
    let params = new HttpParams().set('operador', this.resolverNombreOperador());
    if (entrega) params = params.set('entrega', entrega);

    return this.http.get(`${this.apiBase}/ordenes/reparacion/${encodeURIComponent(String(idReparacion))}/pdf`, {
      params,
      responseType: 'blob'
    });
  }

  imprimirOrdenReparacion(idReparacion: number | string, entrega?: string): Observable<Blob> {
    const ventana = window.open('', '_blank');
    if (ventana) ventana.document.write('Generando orden de reparación (3 talones)...');
    return this.descargarOrdenReparacionPDF(idReparacion, entrega).pipe(
      tap({
        next: (blob) => this.abrirBlobPDF(blob, `Orden_Reparacion_${idReparacion}.pdf`, ventana),
        error: () => {
          if (ventana && !ventana.closed) ventana.close();
        }
      })
    );
  }

  // =========================================================================
  // 3. RECETA MÉDICA — MEDIA CARTA HORIZONTAL (EXCLUSIVO OPTOMETRISTA)
  // =========================================================================

  descargarRecetaMedicaPDF(folioRx: string): Observable<Blob> {
    if (!this.puedeImprimirRecetaMedica()) {
      return throwError(() => new Error('Solo el personal con rol Optometrista puede imprimir o reimprimir recetas médicas.'));
    }

    return this.http.get(`${this.apiBase}/clientes/rx/${encodeURIComponent(folioRx)}/pdf`, {
      responseType: 'blob'
    });
  }

  imprimirRecetaMedica(folioRx: string): Observable<Blob> {
    if (!this.puedeImprimirRecetaMedica()) {
      return throwError(() => new Error('Solo el personal con rol Optometrista puede imprimir o reimprimir recetas médicas.'));
    }

    const ventana = window.open('', '_blank');
    if (ventana) ventana.document.write('Generando receta optométrica...');
    return this.descargarRecetaMedicaPDF(folioRx).pipe(
      tap({
        next: (blob) => this.abrirBlobPDF(blob, `Receta_${folioRx}.pdf`, ventana),
        error: () => {
          if (ventana && !ventana.closed) ventana.close();
        }
      })
    );
  }

  // =========================================================================
  // 4. HOJA CARTA (CORTE DE CAJA Y COTIZACIONES)
  // =========================================================================

  descargarCorteCajaPDF(operador?: string): Observable<Blob> {
    const op = operador || this.resolverNombreOperador();
    const params = new HttpParams().set('operador', op);
    return this.http.get(`${this.apiBase}/caja/corte/pdf`, {
      params,
      responseType: 'blob'
    });
  }

  /**
   * Genera una Cotización formal en tamaño Carta (LETTER) con encabezado "Hospital de Lentes".
   */
  imprimirCotizacionCarta(
    items: ItemCotizacionPDF[],
    total: number,
    meta?: MetadatosCotizacionPDF
  ): void {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const pageW = 215.9;
    const marginX = 16;
    const contentW = pageW - marginX * 2;
    const fechaHora = new Date().toLocaleString('es-MX');
    const atendio = this.resolverNombreOperador();
    const rfc = meta?.rfcEmpresa || this.rfcDefault;

    // Encabezado institucional
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, pageW, 30, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('Hospital de Lentes', pageW / 2, 13, { align: 'center' });

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`RFC: ${rfc}`, pageW / 2, 19.5, { align: 'center' });

    const infoSucursal = [
      meta?.sucursalNombre,
      meta?.sucursalDireccion,
      meta?.sucursalTelefono ? `Tel: ${meta.sucursalTelefono}` : ''
    ].filter(Boolean).join('  |  ');
    if (infoSucursal) {
      doc.setFontSize(8.5);
      doc.text(infoSucursal, pageW / 2, 25, { align: 'center' });
    }

    // Título y metadatos
    doc.setTextColor(15, 23, 42);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('COTIZACIÓN DE PRODUCTOS Y SERVICIOS', marginX, 42);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Fecha de emisión: ${fechaHora}`, marginX, 49);
    doc.text(`Atendió: ${atendio}`, marginX, 55);
    if (meta?.clienteNombre) {
      doc.text(`Cliente: ${meta.clienteNombre}`, marginX, 61);
    }

    // Cabecera de tabla
    let y = meta?.clienteNombre ? 69 : 63;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y, contentW, 9, 'FD');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('Cant.', marginX + 3, y + 6);
    doc.text('Descripción', marginX + 20, y + 6);
    doc.text('Desc.', marginX + 128, y + 6, { align: 'right' });
    doc.text('P. Unitario', marginX + 156, y + 6, { align: 'right' });
    doc.text('Importe', marginX + contentW - 3, y + 6, { align: 'right' });

    y += 10;
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);

    items.forEach((item, index) => {
      if (y > 245) {
        doc.addPage();
        y = 20;
      }

      if (index % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y - 1, contentW, 8, 'F');
      }

      const subtotal = Number(item.precio || 0) * Number(item.cantidad || 1);
      const descTxt = item.porcentajeDescuento && item.porcentajeDescuento > 0
        ? `-${item.porcentajeDescuento}%`
        : '-';
      const descRecortada = item.descripcion.length > 52
        ? `${item.descripcion.substring(0, 50)}...`
        : item.descripcion;

      doc.setTextColor(30, 41, 59);
      doc.text(String(item.cantidad || 1), marginX + 3, y + 4.5);
      doc.text(descRecortada, marginX + 20, y + 4.5);
      doc.text(descTxt, marginX + 128, y + 4.5, { align: 'right' });
      doc.text(`$${Number(item.precio || 0).toFixed(2)}`, marginX + 156, y + 4.5, { align: 'right' });
      doc.text(`$${subtotal.toFixed(2)}`, marginX + contentW - 3, y + 4.5, { align: 'right' });

      y += 8.5;
    });

    // Línea de total
    y += 4;
    doc.setDrawColor(30, 58, 138);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, marginX + contentW, y);
    y += 8;

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(30, 58, 138);
    doc.text('TOTAL ESTIMADO:', marginX + 115, y);
    doc.text(`$${Number(total || 0).toFixed(2)}`, marginX + contentW - 3, y, { align: 'right' });

    // Pie informativo
    doc.setFont('Helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Cotización informativa con descuentos vigentes aplicados. Precios sujetos a disponibilidad y vigencia de promociones.',
      pageW / 2,
      260,
      { align: 'center' }
    );
    doc.text('¡Gracias por su preferencia! · Hospital de Lentes', pageW / 2, 266, { align: 'center' });

    doc.autoPrint();
    window.open(doc.output('bloburl'), '_blank');
  }

  // =========================================================================
  // 5. ETIQUETAS ZEBRA (6.3 × 2.2 CM DOBLABLE)
  // =========================================================================

  imprimirEtiquetaZebra(producto: ProductoEtiquetaZebra, cantidad = 1): Observable<any> {
    return this.zebraService.imprimirEtiqueta(producto, cantidad);
  }

  imprimirLoteZebra(items: ProductoEtiquetaZebra[]): Observable<any> {
    return this.zebraService.imprimirLote(items);
  }
}
