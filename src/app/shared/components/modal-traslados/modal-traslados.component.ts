import { Component, OnInit, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
  IonContent, IonSegment, IonSegmentButton, IonLabel, IonCard,
  IonCardHeader, IonCardTitle, IonCardContent, IonSelect, IonSelectOption,
  IonSearchbar, IonInput, IonTextarea, IonBadge, IonSpinner,
  ModalController, AlertController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline, swapHorizontalOutline, addCircleOutline, trashOutline,
  refreshOutline, checkmarkDoneOutline, checkmarkOutline, downloadOutline,
  cubeOutline, sendOutline
} from 'ionicons/icons';
import { jsPDF } from 'jspdf';
import { TrasladoService, ArticuloUniversal, SolicitudTraslado, FichaSalidaData } from 'src/app/core/services/traslado.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { InventarioService } from 'src/app/core/services/inventario.service';

@Component({
  selector: 'app-modal-traslados',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
    IonContent, IonSegment, IonSegmentButton, IonLabel, IonCard,
    IonCardHeader, IonCardTitle, IonCardContent, IonSelect, IonSelectOption,
    IonSearchbar, IonInput, IonTextarea, IonBadge, IonSpinner
  ],
  templateUrl: './modal-traslados.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ModalTrasladosComponent implements OnInit {
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private trasladoService = inject(TrasladoService);
  private inventarioService = inject(InventarioService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  public vista: 'solicitudes' | 'nueva' = 'solicitudes';
  public sucursalActualId: string = 'HL01';
  public esAdmin: boolean = false;

  // Bandeja de solicitudes
  public filtroEstatus: string = 'TODOS';
  public solicitudes: SolicitudTraslado[] = [];
  public cargandoSolicitudes: boolean = false;

  // Nueva solicitud multi-artículo
  public sucursales: { id_sucursal: string; nombre: string }[] = [];
  public origenId: string = '';
  public destinoId: string = '';
  public motivo: string = '';
  public busquedaArticulo: string = '';
  public resultadosBusqueda: ArticuloUniversal[] = [];
  public buscandoArticulos: boolean = false;
  public carritoTraslado: { articulo: ArticuloUniversal; cantidad: number; stockDisponible: number }[] = [];
  public enviandoSolicitud: boolean = false;

  constructor() {
    addIcons({
      closeOutline, swapHorizontalOutline, addCircleOutline, trashOutline,
      refreshOutline, checkmarkDoneOutline, checkmarkOutline, downloadOutline,
      cubeOutline, sendOutline
    });
  }

  ngOnInit() {
    this.sucursalActualId = String(this.authService.obtenerSucursalActual() || 'HL01').trim();
    this.esAdmin = this.authService.tieneRolesPermitidos(['ADMINISTRADOR']);
    this.destinoId = this.sucursalActualId;

    this.inventarioService.obtenerSucursales().subscribe((sucs) => {
      this.sucursales = sucs || [];
      const otra = this.sucursales.find(s => String(s.id_sucursal) !== this.sucursalActualId);
      if (otra) this.origenId = String(otra.id_sucursal);
      this.cdr.markForCheck();
    });

    this.cargarSolicitudes();
  }

  cargarSolicitudes() {
    this.cargandoSolicitudes = true;
    this.cdr.markForCheck();
    const sucFiltro = this.esAdmin ? 'TODAS' : this.sucursalActualId;
    this.trasladoService.obtenerSolicitudes(sucFiltro, this.filtroEstatus).subscribe({
      next: (res) => {
        this.solicitudes = res.data || [];
        this.cargandoSolicitudes = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargandoSolicitudes = false;
        this.mostrarToast('Error al cargar solicitudes de traslado.', 'danger');
        this.cdr.markForCheck();
      }
    });
  }

  buscarArticulos() {
    this.buscandoArticulos = true;
    this.cdr.markForCheck();
    this.trasladoService.buscarUniversal(this.busquedaArticulo.trim()).subscribe({
      next: (res) => {
        this.resultadosBusqueda = res.data || [];
        this.buscandoArticulos = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.buscandoArticulos = false;
        this.cdr.markForCheck();
      }
    });
  }

  getStockEnOrigen(art: ArticuloUniversal): number {
    if (!this.origenId || !art.sucursales_stock) return 0;
    return Number(art.sucursales_stock[this.origenId]?.stock || 0);
  }

  agregarAlCarrito(art: ArticuloUniversal) {
    if (!this.origenId) {
      this.mostrarToast('Selecciona primero la sucursal origen.', 'warning');
      return;
    }
    const disp = this.getStockEnOrigen(art);
    if (disp <= 0) {
      this.mostrarToast(`Sin stock disponible en ${this.origenId} para "${art.nombre}".`, 'warning');
      return;
    }
    const existente = this.carritoTraslado.find(c => c.articulo.id_articulo === art.id_articulo);
    if (existente) {
      if (existente.cantidad < disp) {
        existente.cantidad += 1;
      } else {
        this.mostrarToast(`Solo hay ${disp} unidades disponibles en origen.`, 'warning');
      }
    } else {
      this.carritoTraslado.push({ articulo: art, cantidad: 1, stockDisponible: disp });
    }
    this.cdr.markForCheck();
  }

  quitarDelCarrito(index: number) {
    this.carritoTraslado.splice(index, 1);
    this.cdr.markForCheck();
  }

  enviarSolicitudMultiple() {
    if (!this.origenId || !this.destinoId) {
      this.mostrarToast('Selecciona sucursal origen y sucursal destino.', 'warning');
      return;
    }
    if (this.origenId === this.destinoId) {
      this.mostrarToast('La sucursal origen y destino deben ser distintas.', 'warning');
      return;
    }
    if (this.carritoTraslado.length === 0) {
      this.mostrarToast('Agrega al menos un artículo a la solicitud.', 'warning');
      return;
    }

    this.enviandoSolicitud = true;
    this.cdr.markForCheck();

    this.trasladoService.crearSolicitud({
      id_sucursal_origen: this.origenId,
      id_sucursal_destino: this.destinoId,
      motivo: this.motivo.trim() || undefined,
      items: this.carritoTraslado.map(c => ({
        id_articulo: c.articulo.id_articulo,
        cantidad: Number(c.cantidad) || 1
      }))
    }).subscribe({
      next: (res) => {
        this.enviandoSolicitud = false;
        this.mostrarToast(res.message || 'Solicitud enviada.', 'success');
        this.carritoTraslado = [];
        this.motivo = '';
        this.vista = 'solicitudes';
        this.cargarSolicitudes();
      },
      error: (err) => {
        this.enviandoSolicitud = false;
        this.mostrarToast(err.error?.message || 'Error al enviar solicitud.', 'danger');
        this.cdr.markForCheck();
      }
    });
  }

  async responder(sol: SolicitudTraslado, accion: 'ACEPTAR' | 'RECHAZAR') {
    const alert = await this.alertCtrl.create({
      header: `${accion === 'ACEPTAR' ? 'Aceptar' : 'Rechazar'} Traspaso`,
      message: `¿Confirmas ${accion === 'ACEPTAR' ? 'aceptar y descontar del inventario origen' : 'rechazar'} el folio ${sol.folio}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: accion === 'ACEPTAR' ? 'Aceptar y Ficha Salida' : 'Rechazar',
          handler: () => {
            this.trasladoService.responderSolicitud(sol.id_solicitud, accion).subscribe({
              next: (res) => {
                this.mostrarToast(res.message || 'Solicitud actualizada.', 'success');
                if (accion === 'ACEPTAR') {
                  this.descargarFichaPDF(sol.id_solicitud, 'SALIDA');
                }
                this.cargarSolicitudes();
              },
              error: (err) => this.mostrarToast(err.error?.message || 'Error al procesar.', 'danger')
            });
          }
        }
      ]
    });
    await alert.present();
  }

  marcarEnCamino(sol: SolicitudTraslado) {
    this.trasladoService.marcarEnCamino(sol.id_solicitud).subscribe({
      next: (res) => {
        this.mostrarToast(res.message || 'Marcado En Camino.', 'success');
        this.cargarSolicitudes();
      },
      error: (err) => this.mostrarToast(err.error?.message || 'Error al actualizar estatus.', 'danger')
    });
  }

  async confirmarRecepcion(sol: SolicitudTraslado) {
    const alert = await this.alertCtrl.create({
      header: 'Confirmar Recepción Física',
      message: `¿Confirmas la llegada de la mercancía del folio ${sol.folio} a ${sol.sucursal_destino}? Se sumará al inventario destino.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Confirmar Recepción',
          handler: () => {
            this.trasladoService.recibirSolicitud(sol.id_solicitud).subscribe({
              next: (res) => {
                this.mostrarToast(res.message || 'Mercancía recibida.', 'success');
                this.descargarFichaPDF(sol.id_solicitud, 'ENTRADA');
                this.cargarSolicitudes();
              },
              error: (err) => this.mostrarToast(err.error?.message || 'Error al confirmar recepción.', 'danger')
            });
          }
        }
      ]
    });
    await alert.present();
  }

  descargarFichaPDF(idSolicitud: number, tipo: 'SALIDA' | 'ENTRADA') {
    const obs = tipo === 'ENTRADA'
      ? this.trasladoService.obtenerFichaEntrada(idSolicitud)
      : this.trasladoService.obtenerFichaSalida(idSolicitud);

    obs.subscribe({
      next: (res) => {
        if (!res.success || !res.data) {
          this.mostrarToast('No se encontraron datos de la ficha.', 'warning');
          return;
        }
        this.generarPDFFicha(res.data, tipo);
      },
      error: () => this.mostrarToast('Error al generar ficha PDF.', 'danger')
    });
  }

  private generarPDFFicha(f: FichaSalidaData, tipo: 'SALIDA' | 'ENTRADA') {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const esEntrada = tipo === 'ENTRADA';

    // Encabezado Hospital de Lentes
    if (esEntrada) {
      doc.setFillColor(22, 163, 74);
    } else {
      doc.setFillColor(30, 58, 138);
    }
    doc.rect(0, 0, 216, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('HOSPITAL DE LENTES', 108, 13, { align: 'center' });
    doc.setFontSize(11);
    doc.text(
      esEntrada ? 'FICHA DE ENTRADA Y RECEPCIÓN DE MERCANCÍA' : 'FICHA DE SALIDA Y TRASPASO INTER-SUCURSAL',
      108, 22, { align: 'center' }
    );

    // Datos generales
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.setFont('Helvetica', 'bold');
    doc.text(`Folio: ${f.folio}`, 14, 40);
    doc.text(`Estatus: ${f.estatus}`, 150, 40);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Fecha Solicitud: ${f.fecha_solicitud ? new Date(f.fecha_solicitud).toLocaleString('es-MX') : '-'}`, 14, 46);
    if (esEntrada) {
      doc.text(`Fecha Recepción: ${f.fecha_recepcion ? new Date(f.fecha_recepcion).toLocaleString('es-MX') : new Date().toLocaleString('es-MX')}`, 14, 52);
    } else {
      doc.text(`Fecha Autorización: ${f.fecha_autorizacion ? new Date(f.fecha_autorizacion).toLocaleString('es-MX') : '-'}`, 14, 52);
    }

    // Cajas Origen y Destino
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 58, 90, 24, 2, 2, 'FD');
    doc.roundedRect(112, 58, 90, 24, 2, 2, 'FD');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('SUCURSAL ORIGEN (ENVÍA)', 18, 64);
    doc.text('SUCURSAL DESTINO (RECIBE)', 116, 64);
    doc.setFont('Helvetica', 'normal');
    doc.text(`${f.sucursal_origen_nombre} (${f.sucursal_origen_id})`, 18, 70, { maxWidth: 82 });
    doc.text(`Autorizó: ${f.operador_autoriza || '-'}`, 18, 78, { maxWidth: 82 });
    doc.text(`${f.sucursal_destino_nombre} (${f.sucursal_destino_id})`, 116, 70, { maxWidth: 82 });
    doc.text(`${esEntrada ? 'Recibió' : 'Solicitó'}: ${esEntrada ? (f.operador_recibe || 'Operador') : (f.operador_solicita || 'Operador')}`, 116, 78, { maxWidth: 82 });

    // Tabla de artículos
    const items = (f.items && f.items.length > 0)
      ? f.items
      : [{ codigo: f.codigo, nombre: f.nombre, marca: f.marca, cantidad: f.cantidad, precio_venta: f.precio_venta }];

    let y = 90;
    doc.setFillColor(30, 58, 138);
    doc.rect(14, y, 188, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Código', 16, y + 5.5);
    doc.text('Descripción', 48, y + 5.5);
    doc.text('Marca', 132, y + 5.5);
    doc.text('Cant.', 172, y + 5.5, { align: 'right' });
    doc.text('P. Venta', 199, y + 5.5, { align: 'right' });

    y += 12;
    doc.setTextColor(30, 41, 59);
    doc.setFont('Helvetica', 'normal');
    let totalPiezas = 0;
    items.forEach((it, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(241, 245, 249);
        doc.rect(14, y - 4, 188, 7, 'F');
      }
      const cant = Number(it.cantidad) || 1;
      totalPiezas += cant;
      doc.text(String(it.codigo || '-'), 16, y);
      doc.text(String(it.nombre || '').slice(0, 42), 48, y);
      doc.text(String(it.marca || '-').slice(0, 18), 132, y);
      doc.text(String(cant), 172, y, { align: 'right' });
      doc.text(`$${Number(it.precio_venta || 0).toFixed(2)}`, 199, y, { align: 'right' });
      y += 7;
    });

    y += 4;
    doc.setFont('Helvetica', 'bold');
    doc.text(`Total de artículos: ${items.length}  |  Total piezas: ${totalPiezas}`, 14, y);
    if (f.motivo) {
      y += 6;
      doc.setFont('Helvetica', 'normal');
      doc.text(`Motivo / Notas: ${f.motivo}`, 14, y, { maxWidth: 188 });
    }

    const firmaY = Math.max(y + 28, 220);
    doc.line(24, firmaY, 92, firmaY);
    doc.text('Firma Entrega (Origen)', 58, firmaY + 6, { align: 'center' });
    doc.line(124, firmaY, 192, firmaY);
    doc.text('Firma Recibe (Destino)', 158, firmaY + 6, { align: 'center' });

    doc.save(`${esEntrada ? 'Ficha_Entrada' : 'Ficha_Salida'}_${f.folio}.pdf`);
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  async mostrarToast(message: string, color: string) {
    const t = await this.toastCtrl.create({ message, duration: 2800, color, position: 'bottom' });
    await t.present();
  }
}
