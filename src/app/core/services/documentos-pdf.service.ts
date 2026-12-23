import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

@Injectable({
  providedIn: 'root'
})
export class DocumentosPdfService {
  private readonly COLOR_PRIMARIO: [number, number, number] = [147, 5, 0];

  private crearDocumentoBase(
    subtitulo: string,
    orientation: 'portrait' | 'landscape' = 'portrait',
    metaLineas: string[] = []
  ): { doc: jsPDF; startY: number } {
    const doc = new jsPDF({ orientation, unit: 'mm', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(...this.COLOR_PRIMARIO);
    doc.rect(0, 0, pageWidth, 25, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('HOSPITAL DE LENTES', 14, 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(subtitulo, 14, 17.5);

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.5);
    const fecha = new Date().toLocaleString('es-MX');
    let y = 32;
    doc.text(`Generado: ${fecha}`, 14, y);
    for (const linea of metaLineas) {
      y += 4.8;
      doc.text(linea, 14, y);
    }

    return { doc, startY: y + 5 };
  }

  private agregarPiePaginas(doc: jsPDF, etiquetaExtra: string = 'Hospital de Lentes'): void {
    const total = (doc as any).internal.getNumberOfPages();
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.text(`${etiquetaExtra} • Página ${i} de ${total}`, 14, pageHeight - 9);
    }
  }

  /**
   * 1. Comprobante / Talón de Garantía y Devolución (descarga directa sin retención en memoria)
   */
  descargarTalonGarantia(g: any): void {
    const folio = g.folio_garantia || `GAR-${g.id_garantia || ''}`;
    const { doc, startY } = this.crearDocumentoBase(
      `Comprobante de Garantía / Devolución (${folio})`,
      'portrait',
      [
        `Folio Garantía: ${folio}   |   Orden Origen: ${g.folio_orden || 'N/A'}   |   Sucursal: ${g.sucursal_nombre || g.id_sucursal || 'Matriz'}`,
        `Fecha Registro: ${g.fecha_creacion ? new Date(g.fecha_creacion).toLocaleString('es-MX') : new Date().toLocaleString('es-MX')}`
      ]
    );

    autoTable(doc, {
      startY,
      head: [['Campo', 'Detalle']],
      body: [
        ['Paciente / Cliente', `${g.cliente_nombre || 'Público General'}${g.cliente_telefono ? ' (' + g.cliente_telefono + ')' : ''}`],
        ['Tipo de Movimiento', g.tipo_garantia || 'CAMBIO_SIN_COSTO'],
        ['Producto / Armazón / Mica', g.descripcion_producto || 'N/A'],
        ['Motivo / Falla Reportada', g.motivo || 'Sin especificar'],
        ['Costo al Cliente', `$${Number(g.costo_cliente || 0).toFixed(2)} MXN`],
        ['Estado Actual', g.estado || 'ABIERTA'],
        ['Resolución / Notas', g.resolucion || 'Pendiente de revisión / dictamen']
      ],
      theme: 'grid',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
      columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold', fillColor: [248, 250, 252] } }
    });

    const finalY = ((doc as any).lastAutoTable?.finalY || startY + 60) + 12;
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Nota: Conserve este comprobante para recoger su artículo o dar seguimiento a su garantía.',
      14,
      finalY
    );

    const firmaY = finalY + 24;
    doc.setDrawColor(148, 163, 184);
    doc.line(20, firmaY, 90, firmaY);
    doc.line(120, firmaY, 190, firmaY);
    doc.text('Firma de Conformidad del Paciente', 27, firmaY + 5);
    doc.text('Sello y Firma Hospital de Lentes', 130, firmaY + 5);

    this.agregarPiePaginas(doc, `Comprobante ${folio}`);
    doc.save(`Garantia_${folio}.pdf`);
  }

  /**
   * 2. Directorio Oficial de Proveedores
   */
  descargarDirectorioProveedores(proveedores: any[], filtroTexto: string = ''): void {
    const { doc, startY } = this.crearDocumentoBase(
      'Directorio Oficial de Proveedores',
      'landscape',
      [`Total de proveedores: ${proveedores.length}${filtroTexto ? ' (Filtro: "' + filtroTexto + '")' : ''}`]
    );

    const filas = proveedores.map((p, idx) => [
      String(p.id_proveedor || idx + 1),
      p.razon_social || p.nombre || '',
      p.tipo_cliente || 'Negocio',
      p.tel_negocio || p.celular || p.telefono || 'N/A',
      p.email || 'N/A',
      [p.domicilio, p.colonia, p.localidad, p.estado].filter(Boolean).join(', ') || 'N/A'
    ]);

    autoTable(doc, {
      startY,
      head: [['CVEP', 'Razón Social / Nombre', 'Tipo', 'Teléfono', 'Correo Electrónico', 'Domicilio / Ciudad']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 62 },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 32 },
        4: { cellWidth: 52 }
      }
    });

    this.agregarPiePaginas(doc, 'Directorio de Proveedores');
    doc.save('Directorio_Proveedores_HospitalDeLentes.pdf');
  }

  /**
   * 3A. Orden / Comprobante de Compra a Proveedor (desde ComprasPage)
   */
  descargarOrdenCompraProveedor(datos: {
    claveProveedor: string;
    nombreProveedor: string;
    numFactura: string;
    fechaFactura: string;
    tipoCompra: string;
    items: any[];
    subtotal: number;
    descuento: number;
    otrosCargos: number;
    iva: number;
    total: number;
  }): void {
    const folio = datos.numFactura || `OC-${Date.now().toString().slice(-6)}`;
    const { doc, startY } = this.crearDocumentoBase(
      'Orden / Registro de Compra a Proveedor',
      'portrait',
      [
        `Proveedor: ${datos.nombreProveedor || 'Proveedor General'} (CVEP: ${datos.claveProveedor || 'N/A'})   |   Tipo: ${datos.tipoCompra}`,
        `Referencia / Factura: ${folio}   |   Fecha Documento: ${datos.fechaFactura}`
      ]
    );

    const filas = (datos.items || []).map((it, i) => {
      const cant = Number(it.cantidad || 1);
      const costo = Number(it.costo || 0);
      return [
        String(i + 1),
        it.codigo || 'N/A',
        it.descripcion || it.nombre || '',
        String(cant),
        `$${costo.toFixed(2)}`,
        `$${(cant * costo).toFixed(2)}`
      ];
    });

    autoTable(doc, {
      startY,
      head: [['#', 'Código', 'Descripción', 'Cant.', 'Costo Unit.', 'Importe']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 28 },
        3: { cellWidth: 16, halign: 'center' },
        4: { cellWidth: 28, halign: 'right' },
        5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' }
      }
    });

    const yTot = ((doc as any).lastAutoTable?.finalY || startY + 30) + 8;
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Subtotal: $${Number(datos.subtotal || 0).toFixed(2)}`, 145, yTot);
    doc.text(`Descuento: $${Number(datos.descuento || 0).toFixed(2)}`, 145, yTot + 5.5);
    doc.text(`Otros Cargos: $${Number(datos.otrosCargos || 0).toFixed(2)}`, 145, yTot + 11);
    doc.text(`IVA (16%): $${Number(datos.iva || 0).toFixed(2)}`, 145, yTot + 16.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`TOTAL: $${Number(datos.total || 0).toFixed(2)}`, 145, yTot + 23);

    this.agregarPiePaginas(doc, `Orden Compra ${folio}`);
    doc.save(`Orden_Compra_${folio}.pdf`);
  }

  /**
   * 3B. Orden de Reposición de Stock Crítico para Proveedores (desde Inventario)
   */
  descargarOrdenReposicionCritica(productos: any[], sucursalLabel: string): void {
    const criticos = (productos || []).filter(
      (p) => String(p.categoria || '').toUpperCase() !== 'SERVICIO' && Number(p.stock_actual || 0) <= Number(p.stock_minimo || 1)
    );
    const { doc, startY } = this.crearDocumentoBase(
      'Solicitud de Reposición de Inventario (Stock Crítico)',
      'landscape',
      [`Sucursal: ${sucursalLabel}   |   Artículos por resurtir: ${criticos.length}`]
    );

    const filas = criticos.map((p, idx) => {
      const actual = Number(p.stock_actual || 0);
      const minimo = Number(p.stock_minimo || 1);
      const sugerido = Math.max(1, minimo * 2 - actual);
      return [
        String(idx + 1),
        p.codigo || 'N/A',
        p.nombre || '',
        p.marca || 'Varias Marcas',
        p.categoria || '',
        String(actual),
        String(minimo),
        String(sugerido),
        `$${Number(p.costo || 0).toFixed(2)}`
      ];
    });

    autoTable(doc, {
      startY,
      head: [['#', 'Código', 'Artículo', 'Marca', 'Categoría', 'Stock Actual', 'Mínimo', 'Sug. Pedir', 'Costo Ref.']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'center' },
        7: { halign: 'center', fontStyle: 'bold' },
        8: { halign: 'right' }
      }
    });

    this.agregarPiePaginas(doc, 'Orden de Reposición');
    doc.save(`Reposicion_Stock_Critico_${sucursalLabel}.pdf`);
  }

  /**
   * 4. Historial de Movimientos Kardex por Artículo
   */
  descargarKardexArticulo(producto: any, movimientos: any[]): void {
    const codigo = producto?.codigo || `ART-${producto?.id_articulo || ''}`;
    const { doc, startY } = this.crearDocumentoBase(
      `Kardex de Movimientos: ${producto?.nombre || codigo}`,
      'landscape',
      [
        `Código: ${codigo}   |   Categoría: ${producto?.categoria || 'N/A'}   |   Stock Actual: ${producto?.stock_actual ?? 0} pzs`,
        `Total de movimientos listados: ${movimientos.length}`
      ]
    );

    const filas = movimientos.map((m) => [
      m.fecha_movimiento ? new Date(m.fecha_movimiento).toLocaleString('es-MX') : '',
      m.sucursal_nombre || m.id_sucursal || '',
      m.tipo_movimiento || '',
      m.cantidad >= 0 ? `+${m.cantidad}` : String(m.cantidad),
      m.operador_nombre || 'Sistema',
      m.referencia || 'N/A',
      m.observaciones || ''
    ]);

    autoTable(doc, {
      startY,
      head: [['Fecha / Hora', 'Sucursal', 'Tipo Movimiento', 'Cant.', 'Operador', 'Referencia', 'Observaciones']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        3: { cellWidth: 16, halign: 'center', fontStyle: 'bold' }
      }
    });

    this.agregarPiePaginas(doc, `Kardex ${codigo}`);
    doc.save(`Kardex_${codigo}.pdf`);
  }

  /**
   * 5. Reporte de Bitácora de Auditoría del Sistema
   */
  descargarAuditoria(registros: any[], resumenFiltros: string = ''): void {
    const { doc, startY } = this.crearDocumentoBase(
      'Reporte Administrativo de Auditoría del Sistema',
      'landscape',
      [`Eventos exportados: ${registros.length}${resumenFiltros ? '   |   ' + resumenFiltros : ''}`]
    );

    const filas = registros.map((r) => [
      r.fecha_evento ? new Date(r.fecha_evento).toLocaleString('es-MX') : 'N/A',
      r.usuario_nombre || 'Sistema',
      r.modulo || '',
      r.tipo_operacion || '',
      r.titulo || '',
      Array.isArray(r.cambios) && r.cambios.length > 0 ? r.cambios.join(' | ') : (r.ruta_afectada || '')
    ]);

    autoTable(doc, {
      startY,
      head: [['Fecha / Hora', 'Usuario', 'Módulo', 'Acción', 'Descripción', 'Cambios Detectados / Ruta']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 7.8 }
    });

    this.agregarPiePaginas(doc, 'Auditoría del Sistema');
    doc.save('Auditoria_Sistema_HospitalDeLentes.pdf');
  }

  /**
   * 6A. Relación de Facturación CFDI en PDF para Contabilidad
   */
  descargarReporteFacturacionPDF(
    facturas: any[],
    kpis: { totalMonto: number; vigentes: number; canceladas: number },
    filtrosInfo: string = ''
  ): void {
    const { doc, startY } = this.crearDocumentoBase(
      'Relación de Facturas Emitidas CFDI 4.0 (Contabilidad)',
      'landscape',
      [
        `Total Facturado Vigente: $${Number(kpis.totalMonto || 0).toFixed(2)}   |   Vigentes: ${kpis.vigentes}   |   Canceladas: ${kpis.canceladas}`,
        filtrosInfo || 'Mostrando registros actuales de la consulta'
      ]
    );

    const filas = facturas.map((f) => [
      f.num_factura || '',
      f.folio_orden || '',
      f.fecha ? new Date(f.fecha).toLocaleDateString('es-MX') : '',
      f.cliente || '',
      f.rfc || '',
      f.uuid || 'N/A',
      `$${Number(f.subtotal || 0).toFixed(2)}`,
      `$${Number(f.iva_trasladado || 0).toFixed(2)}`,
      `$${Number(f.total || 0).toFixed(2)}`,
      f.estatus_sat === 'EN_PROCESO_CANCELACION' ? 'EN PROCESO' : (f.estatus || 'VIGENTE')
    ]);

    autoTable(doc, {
      startY,
      head: [['Factura', 'Orden', 'Fecha', 'Receptor', 'RFC', 'UUID Fiscal', 'Subtotal', 'IVA', 'Total', 'Estatus']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 7.5 },
      columnStyles: {
        5: { cellWidth: 50 },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right', fontStyle: 'bold' },
        9: { halign: 'center' }
      }
    });

    this.agregarPiePaginas(doc, 'Relación de Facturación CFDI');
    doc.save('Relacion_Facturacion_HospitalDeLentes.pdf');
  }

  /**
   * 6B. Exportar Relación de Facturación en CSV compatible con Excel (descarga directa)
   */
  descargarReporteFacturacionCSV(facturas: any[]): void {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Factura', 'Folio Orden', 'Fecha', 'Cliente', 'RFC', 'UUID', 'Uso CFDI', 'Metodo Pago', 'Forma Pago', 'Subtotal', 'Descuento', 'IVA', 'Total', 'Estatus'];
    const lines = facturas.map((f) =>
      [
        f.num_factura,
        f.folio_orden,
        f.fecha ? new Date(f.fecha).toLocaleString('es-MX') : '',
        f.cliente,
        f.rfc,
        f.uuid || '',
        f.uso_cfdi || '',
        f.metodo_pago || '',
        f.forma_pago || '',
        Number(f.subtotal || 0).toFixed(2),
        Number(f.descuento || 0).toFixed(2),
        Number(f.iva_trasladado || 0).toFixed(2),
        Number(f.total || 0).toFixed(2),
        f.estatus_sat === 'EN_PROCESO_CANCELACION' ? 'EN_PROCESO_CANCELACION' : (f.estatus || 'VIGENTE')
      ].map(esc).join(',')
    );

    const csv = '\uFEFF' + [headers.join(','), ...lines].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Relacion_Facturacion_HospitalDeLentes.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * 7. Reporte de Caducidades de Lentes de Contacto
   */
  descargarReporteCaducidades(alertas: any[], sucursalLabel: string = 'Todas'): void {
    const { doc, startY } = this.crearDocumentoBase(
      'Reporte de Lotes y Caducidades (Lentes de Contacto)',
      'landscape',
      [`Sucursal: ${sucursalLabel}   |   Lotes en alerta (caducados o próximos 3 meses): ${alertas.length}`]
    );

    const filas = alertas.map((a, idx) => [
      String(idx + 1),
      a.codigo || '',
      a.nombre_articulo || '',
      a.numero_lote || '',
      a.sucursal_nombre || a.id_sucursal || '',
      a.fecha_caducidad ? new Date(a.fecha_caducidad).toLocaleDateString('es-MX') : '',
      String(a.dias_restantes ?? ''),
      String(a.cantidad ?? 0),
      a.estado_caducidad || ''
    ]);

    autoTable(doc, {
      startY,
      head: [['#', 'Código', 'Artículo', 'Lote', 'Sucursal', 'Caducidad', 'Días Rest.', 'Cajas', 'Estado']],
      body: filas,
      theme: 'striped',
      headStyles: { fillColor: this.COLOR_PRIMARIO, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        6: { halign: 'center' },
        7: { halign: 'center' },
        8: { halign: 'center', fontStyle: 'bold' }
      }
    });

    this.agregarPiePaginas(doc, 'Control de Caducidades');
    doc.save('Caducidades_Lentes_Contacto_HospitalDeLentes.pdf');
  }
}
