import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { 
  IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, 
  IonIcon, IonContent, IonCard, IonCardHeader, IonCardTitle, 
  IonCardContent, IonRow, IonCol, IonList, IonItem, IonLabel, IonBackButton, IonMenuButton,
  AlertController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  refreshOutline, documentTextOutline, closeOutline, 
  removeCircleOutline, checkmarkCircleOutline, arrowBackOutline 
} from 'ionicons/icons';
import { CajaService } from '../../core/services/caja.service';
import { AuthService } from '../../core/services/auth.service';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

@Component({
  selector: 'app-cortecaja',
  templateUrl: './cortecaja.page.html',
  styleUrls: ['./cortecaja.page.scss'],
  standalone: true,
  imports: [
    BotonSoporteComponent,
    CommonModule,
    FormsModule,

    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonRow,
    IonCol,
    IonList,
    IonItem,
    IonLabel,
    IonBackButton,
    IonMenuButton,
  ]
})
export class CortecajaPage implements OnInit {
  private cajaService = inject(CajaService);
  private authService = inject(AuthService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  datosCorte: any = null;

  constructor() {
    addIcons({
      refreshOutline,
      documentTextOutline,
      closeOutline,
      removeCircleOutline,
      checkmarkCircleOutline,
      arrowBackOutline
    });
  }

  ngOnInit() {
    this.cargarCorteCaja();
  }

  ionViewWillEnter() {
    this.cargarCorteCaja();
  }

  cargarCorteCaja() {
    this.cajaService.getCorteCaja().subscribe({
      next: (res: any) => {
        this.datosCorte = res;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Error al obtener el corte de caja:', err);
      }
    });
  }

  async registrarGasto() {
    const alertGasto = await this.alertCtrl.create({
      header: 'Registrar Gasto / Salida',
      inputs: [
        {
          name: 'concepto',
          type: 'text',
          placeholder: 'Concepto (Ej. Comida, Limpieza)'
        },
        {
          name: 'monto',
          type: 'number',
          placeholder: 'Monto ($)',
          attributes: { min: 1 }
        }
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Registrar',
          handler: (data) => {
            if (!data.concepto || !data.monto || Number(data.monto) <= 0) {
              this.mostrarToast('Por favor ingrese un concepto y un monto válido.', 'warning');
              return false;
            }

            const gastoPayload = {
              folio_orden: null,
              id_gasto: 1,
              id_sucursal: this.authService.obtenerSucursalActual() || 'HL01',
              tipo_movimiento: 'EGRESO',
              metodo_pago: 'EFECTIVO',
              monto: Number(data.monto),
              concepto: `GASTO: ${data.concepto.toUpperCase()}`
            };

            this.cajaService.registrarMovimiento(gastoPayload).subscribe({
              next: () => {
                this.cargarCorteCaja();
              },
              error: (err: any) => {
                console.error('Error al registrar gasto:', err);
                this.mostrarToast(`Error: ${err.error?.mensaje || 'No se pudo registrar la salida.'}`, 'danger');
              }
            });
            return true;
          }
        }
      ]
    });

    await alertGasto.present();
  }

  async confirmarYProcesarCorte() {
    const alertConfirmacion = await this.alertCtrl.create({
      header: '¿Confirmar Corte de Caja?',
      message: '¿Está seguro de cerrar el turno y realizar el corte? Una vez generado el ticket se limpiará la caja.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Sí, Realizar Corte',
          handler: () => {
            this.ejecutarImpresionCorte();
          }
        }
      ]
    });

    await alertConfirmacion.present();
  }

  private async mostrarToast(message: string, color: 'success' | 'warning' | 'danger' = 'danger') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  private ejecutarImpresionCorte() {
    // 🔍 1. DETECTAR EL NOMBRE DEL OPERADOR DESDE EL LOCALSTORAGE
    let usuarioSesion: any = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        try {
          const val = JSON.parse(localStorage.getItem(key) || '');
          if (val && (val.nombre || val.nombre_completo || val.name || val.token || val.id_operador || val.id)) {
            usuarioSesion = val;
            break;
          }
        } catch (e) {
          // Ignorar cadenas no JSON
        }
      }
    }

    const nombreOperador = 
      usuarioSesion.nombre || 
      usuarioSesion.nombre_completo || 
      usuarioSesion.name || 
      usuarioSesion.usuario || 
      usuarioSesion.username || 
      'Cajero';

    const ventanaPDF = window.open('', '_blank');
    if (ventanaPDF) {
      ventanaPDF.document.write('Generando Ticket de Corte de Caja...');
    }

    // 🖨️ 2. ENVIAR EL NOMBRE DEL OPERADOR AL SERVICIO
    this.cajaService.descargarTicketCortePDF(nombreOperador).subscribe({
      next: (blob: Blob) => {
        const blobUrl = URL.createObjectURL(blob);
        if (ventanaPDF) {
          ventanaPDF.location.href = blobUrl;
        } else {
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = `Corte_Caja_${new Date().toISOString().slice(0, 10)}.pdf`;
          link.click();
        }

        this.limpiarPantallaCorte();
      },
      error: (err: any) => {
        if (ventanaPDF) ventanaPDF.close();
        console.error('Error generando PDF de corte:', err);
        this.mostrarToast('Error al descargar el PDF del corte de caja.', 'danger');
      }
    });
  }

  private limpiarPantallaCorte() {
    this.datosCorte = {
      resumen: {
        desglose: { efectivo: 0, tarjeta: 0, transferencia: 0 },
        totalIngresos: 0,
        totalEgresos: 0,
        saldoNeto: 0
      },
      movimientos: []
    };
    this.cdr.detectChanges();
  }
}