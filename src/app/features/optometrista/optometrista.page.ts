import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { 
  IonHeader, IonToolbar, IonTitle, IonContent, IonListHeader, IonLabel, 
  IonCard, IonCardContent, IonSearchbar, IonList, IonItem, IonAvatar, 
  IonIcon, IonSpinner, IonButton, IonGrid, IonRow, IonCol, IonButtons,
  ModalController, AlertController, IonMenuButton
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  personAddOutline, checkmarkCircleOutline, eyeOutline, searchOutline, 
  addCircleOutline, timeOutline, createOutline, logOutOutline 
} from 'ionicons/icons';
import { HistorialOrdenComponent } from '../../shared/components/historial-orden/historial-orden.component'; 
import { ClienteService } from '../../core/services/cliente.service'; 
import { Cliente } from '../../shared/interfaces/cliente.interface';
import { ClienteFormComponent } from '../../shared/components/cliente-form/cliente-form.component';
import { FormularioRecetaComponent } from '../../shared/components/formulario-receta/formulario-receta.component';
import { AuthService } from 'src/app/core/services/auth.service';
import { ImpresionService } from '../../core/services/impresion.service';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

@Component({
  selector: 'app-optometrista',
  templateUrl: './optometrista.page.html',
  styleUrls: ['./optometrista.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    BotonSoporteComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonListHeader, IonLabel, 
    IonCard, IonCardContent, IonSearchbar, IonList, IonItem, IonAvatar, 
    IonIcon, IonSpinner, IonButton, IonGrid, IonRow, IonCol, IonButtons, IonMenuButton
  ]
})
export class OptometristaPage {
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private clienteService = inject(ClienteService); 
  private authService = inject(AuthService);
  private impresionService = inject(ImpresionService);

  public pacienteSeleccionado: any = null;
  public resultadosBusqueda: Cliente[] = []; 
  public cargando: boolean = false;

  constructor() {
    addIcons({
      logOutOutline,
      eyeOutline,
      personAddOutline,
      checkmarkCircleOutline,
      addCircleOutline,
      timeOutline,
      createOutline,
      searchOutline
    });
  }

  /**
   * 1. Abre el modal para registrar un paciente nuevo en SQL
   */
  async abrirModalNuevoPaciente() {
    const modal = await this.modalCtrl.create({
      component: ClienteFormComponent
    });

    await modal.present();
    const { data, role } = await modal.onWillDismiss();

    if (role === 'confirm' && data) {
      this.pacienteSeleccionado = data;
    }
  }

  /**
   * ✏️ 1B. Abre el modal para EDITAR la información personal del cliente (Botón CAMBIAR)
   */
  async editarPaciente(paciente?: any) {
    const clienteAEditar = paciente || this.pacienteSeleccionado;
    if (!clienteAEditar) return;

    const modal = await this.modalCtrl.create({
      component: ClienteFormComponent,
      componentProps: {
        cliente: clienteAEditar // 🎯 Precarga los datos en el formulario
      }
    });

    await modal.present();
    const { data, role } = await modal.onWillDismiss();

    if (role === 'confirm' && data) {
      // Actualiza la información visible en la tarjeta del optometrista
      this.pacienteSeleccionado = { ...this.pacienteSeleccionado, ...data };
    }
  }

  /**
   * 2. Abre el modal de la Receta pasándole el paciente mediante props
   */
  async abrirModalReceta() {
    if (!this.pacienteSeleccionado) return;

    const modal = await this.modalCtrl.create({
      component: FormularioRecetaComponent,
      componentProps: {
        cliente: this.pacienteSeleccionado 
      }
    });

    await modal.present();
    const { data, role } = await modal.onWillDismiss();

    if (role === 'confirm') {
      await this.mostrarAlertaExito(data?.folio);
      this.pacienteSeleccionado = null;
      this.resultadosBusqueda = []; 
    }
  }

  /**
   * Ejecuta una búsqueda de pacientes en tiempo real contra `ClienteService`.
   *
   * @param event - Evento emitido por el componente `ion-searchbar`.
   */
  buscarPacienteExistente(event: any) {
    const query = event.detail?.value || event.target?.value || '';

    if (!query || query.trim() === '') {
      this.resultadosBusqueda = [];
      return;
    }

    this.cargando = true;

    this.clienteService.buscarClientes(query).subscribe({
      next: (response: any) => {
        this.resultadosBusqueda = response && response.data ? response.data : (Array.isArray(response) ? response : []);
        this.cargando = false;
      },
      error: (err: any) => {
        console.error('[Optometrista] Error al realizar búsqueda en gabinete:', err);
        this.resultadosBusqueda = [];
        this.cargando = false;
      }
    });
  }

  /**
   * Asigna el paciente seleccionado para iniciar o continuar su consulta refractiva.
   *
   * @param paciente - Registro del paciente elegido en los resultados de búsqueda.
   */
  seleccionarPaciente(paciente: Cliente) {
    this.pacienteSeleccionado = paciente;
    this.resultadosBusqueda = [];
  }

  async mostrarAlertaExito(folioRx?: string) {
    const puedeImprimir = Boolean(folioRx) && this.impresionService.puedeImprimirRecetaMedica();
    const buttons: any[] = [];

    if (puedeImprimir && folioRx) {
      buttons.push({
        text: 'Imprimir Receta (PDF)',
        handler: () => {
          this.impresionService.imprimirRecetaMedica(folioRx).subscribe({
            error: (err) => console.error('[Optometrista] Error al imprimir receta médica:', err)
          });
        }
      });
    }
    buttons.push({ text: 'Cerrar', role: 'cancel' });

    const alert = await this.alertCtrl.create({
      header: '¡Consulta Guardada!',
      message: folioRx
        ? `La receta clínica (${folioRx}) fue guardada correctamente y está lista en mostrador.`
        : 'La receta clínica (Rx) fue guardada en MySQL de manera exitosa y está lista en mostrador.',
      buttons,
    });
    await alert.present();
  }

  /**
   * Recupera la última receta clínica (RX) del paciente para precargarla como plantilla
   * de evolución en una nueva consulta sin sobrescribir registros históricos.
   */
  async editarUltimaReceta() {
    if (!this.pacienteSeleccionado || !this.pacienteSeleccionado.id_cliente) return;

    this.cargando = true;

    this.clienteService.obtenerUltimaRX(this.pacienteSeleccionado.id_cliente).subscribe({
      next: async (response: any) => {
        this.cargando = false;

        if (response.success && response.data) {
          const modal = await this.modalCtrl.create({
            component: FormularioRecetaComponent,
            componentProps: {
              cliente: this.pacienteSeleccionado,
              datosPreexistentes: response.data 
            }
          });

          await modal.present();
          const { data, role } = await modal.onWillDismiss();

          if (role === 'confirm') {
            await this.mostrarAlertaExito(data?.folio);
            this.pacienteSeleccionado = null;
            this.resultadosBusqueda = [];
          }
        }
      },
      error: async (err: any) => {
        this.cargando = false;
        console.error('Error al recuperar última Rx:', err);
        
        const alert = await this.alertCtrl.create({
          header: 'Sin registros',
          message: 'Este paciente no cuenta con un historial de recetas previo para usar como plantilla.',
          buttons: ['Entendido']
        });
        await alert.present();
      }
    });
  }

  /**
   * Consulta y presenta en modal el historial clínico (graduaciones) y comercial
   * (materiales adquiridos) del paciente seleccionado.
   */
  verHistorialClinico() {
    if (!this.pacienteSeleccionado || !this.pacienteSeleccionado.id_cliente) return;

    this.cargando = true;

    this.clienteService.obtenerHistorial(this.pacienteSeleccionado.id_cliente).subscribe({
      next: async (res: any) => {
        this.cargando = false;

        const clinico = res?.data?.clinico || (Array.isArray(res) ? res : []);
        const materiales = res?.data?.materiales || [];

        const modal = await this.modalCtrl.create({
          component: HistorialOrdenComponent,
          componentProps: {
            nombreCliente: this.pacienteSeleccionado.nombre_completo,
            historialClinico: clinico,
            historialMateriales: materiales
          }
        });

        await modal.present();
      },
      error: (err) => {
        console.error('Error al recuperar el historial clínico:', err);
        this.cargando = false;
      }
    });
  }

  /**
   * 🚪 Cierra la sesión activa del usuario
   */
  async logout() {
    await this.authService.logout();
  }
}