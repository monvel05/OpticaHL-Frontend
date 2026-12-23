import { Component, OnInit, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
  IonContent, IonSearchbar, IonBadge, IonSpinner,
  ModalController, AlertController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline, addOutline, refreshOutline, businessOutline,
  createOutline, trashOutline, callOutline, mailOutline, locationOutline, downloadOutline
} from 'ionicons/icons';
import { ProveedoresService, Proveedor } from 'src/app/core/services/proveedores.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { DocumentosPdfService } from 'src/app/core/services/documentos-pdf.service';
import { ProveedorModalComponent } from '../proveedor-modal/proveedor-modal.component';

@Component({
  selector: 'app-modal-proveedores',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon,
    IonContent, IonSearchbar, IonBadge, IonSpinner
  ],
  templateUrl: './modal-proveedores.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ModalProveedoresComponent implements OnInit {
  private modalCtrl = inject(ModalController);
  private proveedoresService = inject(ProveedoresService);
  private authService = inject(AuthService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  private docsPdf = inject(DocumentosPdfService);

  public puedeGestionar: boolean = false;
  public proveedores: Proveedor[] = [];
  public cargando: boolean = false;
  public busqueda: string = '';

  constructor() {
    addIcons({
      closeOutline, addOutline, refreshOutline, businessOutline,
      createOutline, trashOutline, callOutline, mailOutline, locationOutline, downloadOutline
    });
  }

  descargarPdfProveedores() {
    if (!this.proveedores.length) return;
    this.docsPdf.descargarDirectorioProveedores(this.proveedores, this.busqueda);
    this.mostrarToast('Directorio de proveedores descargado en PDF.', 'success');
  }

  ngOnInit() {
    this.puedeGestionar = this.authService.tieneRolesPermitidos(['ADMINISTRADOR', 'INVENTARIO']);
    this.cargarProveedores();
  }

  cargarProveedores() {
    this.cargando = true;
    this.cdr.markForCheck();

    this.proveedoresService.getProveedores(this.busqueda.trim(), 'NOMBRE').subscribe({
      next: (provs) => {
        this.proveedores = provs || [];
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargando = false;
        this.mostrarToast('Error al consultar proveedores.', 'danger');
        this.cdr.markForCheck();
      }
    });
  }

  async abrirCrear() {
    if (!this.puedeGestionar) return;
    const modal = await this.modalCtrl.create({
      component: ProveedorModalComponent
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role === 'confirm' || data) {
      this.cargarProveedores();
    }
  }

  async abrirEditar(p: Proveedor) {
    if (!this.puedeGestionar) return;
    const modal = await this.modalCtrl.create({
      component: ProveedorModalComponent,
      componentProps: { proveedorEditar: p }
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role === 'confirm' || data) {
      this.cargarProveedores();
    }
  }

  async confirmarEliminar(p: Proveedor) {
    if (!this.puedeGestionar || !p.id_proveedor) return;
    const alert = await this.alertCtrl.create({
      header: 'Desactivar Proveedor',
      message: `¿Estás seguro de desactivar al proveedor "${p.razon_social || p.nombre}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Desactivar',
          role: 'destructive',
          handler: () => {
            this.proveedoresService.desactivarProveedor(p.id_proveedor!).subscribe({
              next: () => {
                this.mostrarToast('Proveedor desactivado correctamente.', 'success');
                this.cargarProveedores();
              },
              error: () => this.mostrarToast('Error al desactivar proveedor.', 'danger')
            });
          }
        }
      ]
    });
    await alert.present();
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  async mostrarToast(message: string, color: string) {
    const t = await this.toastCtrl.create({ message, duration: 2800, color, position: 'bottom' });
    await t.present();
  }
}
