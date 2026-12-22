import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
  IonButton, IonIcon, IonCard, IonCardContent, IonSearchbar, IonSelect,
  IonSelectOption, IonInput, IonBadge, IonChip, IonSpinner, IonItem,
  ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  shieldCheckmarkOutline, refreshOutline, pricetagOutline, personOutline,
  cubeOutline, codeSlashOutline, calendarOutline, timeOutline, alertCircleOutline
} from 'ionicons/icons';
import { AuditoriaService } from '../../core/services/auditoria.service';

@Component({
  selector: 'app-auditoria',
  templateUrl: './auditoria.page.html',
  standalone: true,
  imports: [
    CommonModule, FormsModule, DatePipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonMenuButton,
    IonButton, IonIcon, IonCard, IonCardContent, IonSearchbar, IonSelect,
    IonSelectOption, IonInput, IonBadge, IonChip, IonSpinner, IonItem
  ]
})
export class AuditoriaPage implements OnInit {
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

  constructor(
    private auditoriaService: AuditoriaService,
    private toastCtrl: ToastController
  ) {
    addIcons({
      shieldCheckmarkOutline, refreshOutline, pricetagOutline, personOutline,
      cubeOutline, codeSlashOutline, calendarOutline, timeOutline, alertCircleOutline
    });
  }

  ngOnInit() {
    this.cargarAuditoria();
  }

  cargarAuditoria() {
    this.cargando = true;
    this.auditoriaService.obtenerAuditoria({
      modulo: this.filtroModulo,
      id_usuario: this.filtroUsuario,
      q: this.busqueda,
      fecha_inicio: this.fechaInicio,
      fecha_fin: this.fechaFin,
      limit: 300
    }).subscribe({
      next: (res) => {
        this.registros = res?.data || [];
        if (Array.isArray(res?.operadores) && res.operadores.length > 0) {
          this.operadores = res.operadores;
        }
        this.totalEventos = this.registros.length;
        this.totalCambiosPrecio = this.registros.filter(r => r.es_cambio_precio).length;
        this.totalArticulos = this.registros.filter(r => r.modulo === 'ARTICULOS' || r.modulo === 'INVENTARIO').length;
        this.totalUsuarios = this.registros.filter(r => r.modulo === 'USUARIOS').length;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.mostrarToast(err?.error?.message || 'Error al cargar auditoría del sistema', 'danger');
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
      default: return 'primary';
    }
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({ message, duration: 2500, color, position: 'bottom' });
    await toast.present();
  }
}
