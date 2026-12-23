import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton,
  IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonItem, IonLabel, IonInput, IonSelect, IonSelectOption, IonTextarea,
  IonBadge, IonSearchbar, IonSpinner, IonChip, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  shieldCheckmarkOutline, searchOutline, addCircleOutline, checkmarkCircleOutline,
  closeCircleOutline, timeOutline, refreshOutline, downloadOutline
} from 'ionicons/icons';
import { GarantiaService } from '../../core/services/garantia.service';
import { AuthService } from '../../core/services/auth.service';
import { DocumentosPdfService } from '../../core/services/documentos-pdf.service';

@Component({
  selector: 'app-garantias',
  templateUrl: './garantias.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton,
    IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonItem, IonLabel, IonInput, IonSelect, IonSelectOption, IonTextarea,
    IonBadge, IonSearchbar, IonSpinner, IonChip
  ]
})
export class GarantiasPage implements OnInit, OnDestroy {
  garantias: any[] = [];
  cargando = false;
  filtroEstado = 'TODAS';
  busqueda = '';

  // Formulario nueva garantía
  folioBusqueda = '';
  buscandoOrden = false;
  ordenEncontrada: any = null;
  itemsOrden: any[] = [];
  nuevaGarantia: any = {
    folio_orden: '',
    id_cliente: null,
    tipo_garantia: 'CAMBIO_SIN_COSTO',
    id_articulo: null,
    descripcion_producto: '',
    motivo: '',
    costo_cliente: 0
  };
  guardando = false;

  private garantiasSub: Subscription | null = null;

  constructor(
    private garantiaService: GarantiaService,
    private authService: AuthService,
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef,
    private docsPdf: DocumentosPdfService
  ) {
    addIcons({
      shieldCheckmarkOutline, searchOutline, addCircleOutline,
      checkmarkCircleOutline, closeCircleOutline, timeOutline, refreshOutline, downloadOutline
    });
  }

  descargarTalonPdf(g: any) {
    this.docsPdf.descargarTalonGarantia(g);
    this.mostrarToast('Comprobante de garantía descargado en PDF.', 'success');
  }

  ngOnInit() {
    this.cargarGarantias();
  }

  ngOnDestroy() {
    this.garantiasSub?.unsubscribe();
  }

  cargarGarantias() {
    this.garantiasSub?.unsubscribe();
    this.cargando = true;
    this.cdr.detectChanges();

    this.garantiasSub = this.garantiaService.obtenerGarantias({
      estado: this.filtroEstado,
      q: this.busqueda
    }).pipe(
      timeout(15000),
      finalize(() => {
        this.cargando = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (res) => {
        this.garantias = res?.data || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        const msg = err?.name === 'TimeoutError'
          ? 'La consulta de garantías tardó demasiado. Intenta nuevamente.'
          : 'Error al cargar garantías';
        this.mostrarToast(msg, 'danger');
      }
    });
  }

  buscarOrden() {
    if (!this.folioBusqueda.trim()) return;
    this.buscandoOrden = true;
    this.ordenEncontrada = null;
    this.itemsOrden = [];
    this.cdr.detectChanges();

    this.garantiaService.buscarOrden(this.folioBusqueda).pipe(
      timeout(15000),
      finalize(() => {
        this.buscandoOrden = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (res) => {
        this.ordenEncontrada = res?.data?.orden || null;
        this.itemsOrden = res?.data?.items || [];
        if (this.ordenEncontrada) {
          this.nuevaGarantia.folio_orden = this.ordenEncontrada.folio_orden;
          this.nuevaGarantia.id_cliente = this.ordenEncontrada.id_cliente;
          if (this.itemsOrden.length > 0) {
            this.seleccionarItemOrden(this.itemsOrden[0]);
          }
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.mostrarToast(err?.error?.message || 'No se encontró la orden', 'warning');
      }
    });
  }

  seleccionarItemOrden(item: any) {
    this.nuevaGarantia.id_articulo = item.id_articulo || null;
    this.nuevaGarantia.descripcion_producto = item.nombre_articulo
      ? `${item.codigo ? item.codigo + ' - ' : ''}${item.nombre_articulo}`
      : '';
  }

  registrarGarantia() {
    if (!this.nuevaGarantia.folio_orden?.trim() || !this.nuevaGarantia.motivo?.trim()) {
      this.mostrarToast('Indica el folio de orden y el motivo de la garantía', 'warning');
      return;
    }

    this.guardando = true;
    this.cdr.detectChanges();
    const payload = {
      ...this.nuevaGarantia,
      id_sucursal: this.authService.obtenerSucursalActual() || 'HL01'
    };

    this.garantiaService.crearGarantia(payload).pipe(
      timeout(15000),
      finalize(() => {
        this.guardando = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (res) => {
        this.mostrarToast(`Garantía ${res?.data?.folio_garantia || ''} registrada`, 'success');
        this.ordenEncontrada = null;
        this.itemsOrden = [];
        this.folioBusqueda = '';
        this.nuevaGarantia = {
          folio_orden: '',
          id_cliente: null,
          tipo_garantia: 'CAMBIO_SIN_COSTO',
          id_articulo: null,
          descripcion_producto: '',
          motivo: '',
          costo_cliente: 0
        };
        this.cargarGarantias();
      },
      error: (err) => {
        this.mostrarToast(err?.error?.message || 'Error al registrar garantía', 'danger');
      }
    });
  }

  cambiarEstado(g: any, estado: string) {
    const resolucion = estado === 'RESUELTA'
      ? 'Resuelta en sucursal'
      : (estado === 'EN_PROCESO_PROVEEDOR' ? 'Enviada a proveedor para dictamen' : 'Rechazada');

    this.garantiaService.actualizarEstado(g.id_garantia, estado, resolucion).subscribe({
      next: () => {
        this.mostrarToast('Estado actualizado', 'success');
        this.cargarGarantias();
      },
      error: () => this.mostrarToast('No se pudo actualizar el estado', 'danger')
    });
  }

  colorEstado(estado: string): string {
    switch (estado) {
      case 'RESUELTA': return 'success';
      case 'EN_PROCESO_PROVEEDOR': return 'warning';
      case 'RECHAZADA': return 'danger';
      default: return 'primary';
    }
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({ message, duration: 2500, color, position: 'bottom' });
    await toast.present();
  }
}
