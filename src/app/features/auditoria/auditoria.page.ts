import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonButton, IonIcon, IonCard, IonCardContent, IonSearchbar, IonSelect,
  IonSelectOption, IonInput, IonBadge, IonChip, IonSpinner, IonItem,
  ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  shieldCheckmarkOutline, refreshOutline, pricetagOutline, personOutline,
  cubeOutline, codeSlashOutline, calendarOutline, timeOutline, alertCircleOutline, downloadOutline
} from 'ionicons/icons';
import { AuditoriaService } from '../../core/services/auditoria.service';
import { DocumentosPdfService } from '../../core/services/documentos-pdf.service';

@Component({
  selector: 'app-auditoria',
  templateUrl: './auditoria.page.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule, FormsModule, DatePipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonButton, IonIcon, IonCard, IonCardContent, IonSearchbar, IonSelect,
    IonSelectOption, IonInput, IonBadge, IonChip, IonSpinner, IonItem
  ]
})
export class AuditoriaPage implements OnInit, OnDestroy {
  registros: any[] = [];
  operadores: any[] = [];
  cargando = false;

  filtroModulo = 'TODOS';
  filtroUsuario = 'TODOS';
  busqueda = '';
  fechaInicio = '';
  fechaFin = '';
  expandidoId: number | null = null;

  // KPIs
  totalEventos = 0;
  totalCambiosPrecio = 0;
  totalArticulos = 0;
  totalUsuarios = 0;

  private auditoriaSub: Subscription | null = null;

  constructor(
    private auditoriaService: AuditoriaService,
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef,
    private docsPdf: DocumentosPdfService
  ) {
    addIcons({
      shieldCheckmarkOutline, refreshOutline, pricetagOutline, personOutline,
      cubeOutline, codeSlashOutline, calendarOutline, timeOutline, alertCircleOutline, downloadOutline
    });
  }

  descargarAuditoriaPdf() {
    if (!this.registros || this.registros.length === 0) {
      this.mostrarToast('No hay registros para exportar.', 'warning');
      return;
    }
    const resumen = `Módulo: ${this.filtroModulo}${this.fechaInicio ? ' Desde ' + this.fechaInicio : ''}${this.fechaFin ? ' Hasta ' + this.fechaFin : ''}`;
    this.docsPdf.descargarAuditoria(this.registros, resumen);
    this.mostrarToast('Reporte de auditoría descargado en PDF.', 'success');
  }

  ngOnInit() {
    this.cargarAuditoria();
  }

  ngOnDestroy() {
    this.auditoriaSub?.unsubscribe();
  }

  cargarAuditoria() {
    this.auditoriaSub?.unsubscribe();
    this.cargando = true;
    this.cdr.detectChanges();

    this.auditoriaSub = this.auditoriaService.obtenerAuditoria({
      modulo: this.filtroModulo,
      id_usuario: this.filtroUsuario,
      q: this.busqueda,
      fecha_inicio: this.fechaInicio,
      fecha_fin: this.fechaFin,
      limit: 120
    }).pipe(
      timeout(15000),
      finalize(() => {
        this.cargando = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (res) => {
        this.registros = res?.data || [];
        if (Array.isArray(res?.operadores) && res.operadores.length > 0) {
          this.operadores = res.operadores;
        }
        this.totalEventos = this.registros.length;
        this.totalCambiosPrecio = this.registros.filter(r => r.es_cambio_precio).length;
        this.totalArticulos = this.registros.filter(r => r.modulo === 'ARTICULOS' || r.modulo === 'INVENTARIO').length;
        this.totalUsuarios = this.registros.filter(r => r.modulo === 'USUARIOS').length;
        this.cdr.detectChanges();
      },
      error: (err) => {
        const msg = err?.name === 'TimeoutError'
          ? 'La consulta de auditoría tardó demasiado. Intenta con un rango o módulo específico.'
          : (err?.error?.message || 'Error al cargar auditoría del sistema');
        this.mostrarToast(msg, 'danger');
      }
    });
  }

  toggleDetalle(idAudit: number) {
    this.expandidoId = this.expandidoId === idAudit ? null : idAudit;
  }

  colorTipo(tipo: string): string {
    switch (tipo) {
      case 'CREACION': return 'success';
      case 'MODIFICACION': return 'warning';
      case 'ELIMINACION': return 'danger';
      case 'LOGIN':
      case 'ACCESO': return 'tertiary';
      default: return 'primary';
    }
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({ message, duration: 2500, color, position: 'bottom' });
    await toast.present();
  }
}
