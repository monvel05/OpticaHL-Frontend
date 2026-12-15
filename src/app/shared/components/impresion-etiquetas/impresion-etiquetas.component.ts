import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent,
  IonButton, IonIcon, IonItem, IonInput, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { printOutline, barcodeOutline } from 'ionicons/icons';
import { ImpresoraZebraService } from '../../../core/services/impresora-zebra.service';

@Component({
  selector: 'app-impresion-etiquetas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonButton,
    IonIcon,
    IonItem,
    IonInput
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './impresion-etiquetas.component.html',
})
export class ImpresionEtiquetasComponent {
  @Input() productoSeleccionado: any = null;
  cantidad = 1;
  imprimiendo = false;

  constructor(
    private zebraService: ImpresoraZebraService,
    private toastController: ToastController
  ) {
    addIcons({ printOutline, barcodeOutline });
  }

  async imprimir() {
    if (!this.productoSeleccionado) return;

    const copias = Math.max(1, Math.min(500, Math.floor(Number(this.cantidad) || 1)));
    this.imprimiendo = true;

    this.zebraService.imprimirEtiqueta(this.productoSeleccionado, copias).subscribe({
      next: async (res: any) => {
        this.imprimiendo = false;
        const toast = await this.toastController.create({
          message: res?.message || `${copias} etiqueta(s) enviada(s) a la impresora Zebra.`,
          duration: 2500,
          color: 'success',
          position: 'bottom'
        });
        toast.present();
      },
      error: async (err) => {
        this.imprimiendo = false;
        const toast = await this.toastController.create({
          message: err?.message || 'Error al imprimir etiqueta Zebra.',
          duration: 4000,
          color: 'danger',
          position: 'bottom',
          buttons: ['OK']
        });
        toast.present();
      }
    });
  }
}
