import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonIcon,
  IonContent,
  IonCard,
  IonCardContent,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonModal,
  IonMenuButton,
  IonSpinner,
  IonBadge,
  IonCheckbox,
  IonTextarea,
  IonSearchbar,
  AlertController,
  ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  businessOutline,
  createOutline,
  pauseOutline,
  playOutline,
  closeCircleOutline,
  closeOutline,
  checkmarkCircleOutline,
  documentTextOutline,
  cashOutline,
  trashOutline,
  shieldCheckmarkOutline,
  calendarOutline,
  peopleOutline,
  refreshOutline
} from 'ionicons/icons';
import {
  ConvenioService,
  Convenio,
  ReglaConvenio,
  ModalidadFinanciera,
  TipoBeneficioConvenio,
  FrecuenciaPagoConvenio
} from '../../core/services/convenio.service';
import { CajaService } from '../../core/services/caja.service';
import { AuthService } from '../../core/services/auth.service';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

@Component({
  selector: 'app-convenios',
  templateUrl: './convenios.page.html',
  styleUrls: ['./convenios.page.scss'],
  standalone: true,
  imports: [
    BotonSoporteComponent,
    CommonModule,
    DatePipe,
    CurrencyPipe,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonCard,
    IonCardContent,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonModal,
    IonMenuButton,
    IonSpinner,
    IonBadge,
    IonCheckbox,
    IonTextarea,
    IonSearchbar
  ]
})
export class ConveniosPage implements OnInit {
  private convenioService = inject(ConvenioService);
  private cajaService = inject(CajaService);
  private authService = inject(AuthService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);

  listaConvenios: Convenio[] = [];
  cargando = true;
  filtroTexto = '';
  filtroEstado = 'TODOS';

  // Modal Crear / Editar
  mostrarModalForm = false;
  editandoId: number | null = null;
  guardando = false;
  formConvenio: Partial<Convenio> = this.crearFormularioVacio();

  // Reglas específicas dentro del modal
  reglaNueva: ReglaConvenio = {
    tipo_aplicacion: 'CATEGORIA',
    categoria: 'MICA',
    id_articulo: null,
    tipo_beneficio: 'CORTESIA_100',
    valor_beneficio: 100
  };
  busquedaProductoRegla = '';
  productosSugeridosRegla: any[] = [];

  // Modal Historial / Estado de Cuenta / Pagos Empresa
  mostrarModalDetalle = false;
  cargandoDetalle = false;
  detalleConvenio: Convenio | null = null;
  detalleResumen: any = null;
  detalleOrdenes: any[] = [];
  detallePagosEmpresa: any[] = [];
  foliosSeleccionados: Set<string> = new Set<string>();

  // Pago de empresa
  mostrarModalPagoEmpresa = false;
  pagoEmpresaForm = {
    metodo_pago: 'TRANSFERENCIA',
    referencia: '',
    observaciones: ''
  };
  procesandoPagoEmpresa = false;

  readonly frecuenciasDisponibles: Array<{ value: FrecuenciaPagoConvenio; label: string; dias: number }> = [
    { value: 'SEMANAL', label: 'Semanal (7 días)', dias: 7 },
    { value: 'QUINCENAL', label: 'Quincenal (15 días)', dias: 15 },
    { value: 'MENSUAL', label: 'Mensual (30 días)', dias: 30 },
    { value: 'BIMESTRAL', label: 'Bimestral (60 días)', dias: 60 },
    { value: 'TRIMESTRAL', label: 'Trimestral (90 días)', dias: 90 },
    { value: 'SEMESTRAL', label: 'Semestral (180 días)', dias: 180 },
    { value: 'ANUAL', label: 'Anual (365 días)', dias: 365 },
    { value: 'PERSONALIZADO', label: 'Personalizado (definir días)', dias: 30 }
  ];

  constructor() {
    addIcons({
      addCircleOutline,
      businessOutline,
      createOutline,
      pauseOutline,
      playOutline,
      closeCircleOutline,
      closeOutline,
      checkmarkCircleOutline,
      documentTextOutline,
      cashOutline,
      trashOutline,
      shieldCheckmarkOutline,
      calendarOutline,
      peopleOutline,
      refreshOutline
    });
  }

  get esAdmin(): boolean {
    return this.authService.obtenerRolesActuales().some((r) => r.toUpperCase() === 'ADMINISTRADOR');
  }

  ngOnInit() {
    this.cargarConvenios();
  }

  ionViewWillEnter() {
    this.cargarConvenios();
  }

  private crearFormularioVacio(): Partial<Convenio> {
    const hoy = new Date().toISOString().split('T')[0];
    const finAnio = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return {
      nombre_empresa: '',
      rfc: '',
      contacto_nombre: '',
      contacto_telefono: '',
      contacto_email: '',
      modalidad_financiera: 'ABSORBIDO_OPTICA',
      tipo_beneficio: 'DESCUENTO_PORCENTAJE',
      valor_beneficio: 15,
      frecuencia_pago: 'MENSUAL',
      dias_credito: 30,
      limite_usos_cliente: 1,
      requiere_num_empleado: true,
      acumulable_promociones: false,
      fecha_inicio: hoy,
      fecha_fin: finAnio,
      observaciones: '',
      reglas: []
    };
  }

  get conveniosFiltrados(): Convenio[] {
    const q = this.filtroTexto.trim().toLowerCase();
    return this.listaConvenios.filter((c) => {
      const coincideEstado = this.filtroEstado === 'TODOS' || c.estado_actual === this.filtroEstado;
      if (!coincideEstado) return false;
      if (!q) return true;
      return (
        String(c.nombre_empresa || '').toLowerCase().includes(q) ||
        String(c.rfc || '').toLowerCase().includes(q) ||
        String(c.contacto_nombre || '').toLowerCase().includes(q)
      );
    });
  }

  get kpiVigentes(): number {
    return this.listaConvenios.filter((c) => c.estado_actual === 'VIGENTE').length;
  }

  get kpiSaldoPorCobrar(): number {
    return this.listaConvenios.reduce((acc, c) => acc + Number(c.saldo_pendiente_empresa || 0), 0);
  }

  get kpiOrdenesTotales(): number {
    return this.listaConvenios.reduce((acc, c) => acc + Number(c.total_ordenes || 0), 0);
  }

  get kpiTerminados(): number {
    return this.listaConvenios.filter((c) => c.estado_actual === 'TERMINADO').length;
  }

  cargarConvenios() {
    this.cargando = true;
    this.convenioService.obtenerConvenios().subscribe({
      next: (res: any) => {
        this.listaConvenios = res?.datos || res || [];
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('[Convenios] Error al cargar:', err);
        this.cargando = false;
        this.mostrarToast('Error al cargar los convenios.', 'danger');
        this.cdr.detectChanges();
      }
    });
  }

  getColorBadge(estado?: string): string {
    switch (estado) {
      case 'VIGENTE': return '#10b981';
      case 'PROGRAMADO': return '#3b82f6';
      case 'PAUSADO': return '#f59e0b';
      case 'VENCIDO': return '#64748b';
      case 'TERMINADO': return '#dc2626';
      default: return '#64748b';
    }
  }

  formatearBeneficio(c: Convenio): string {
    if (c.tipo_beneficio === 'CORTESIA_100') return '100% Cubierto / Regalo';
    if (c.tipo_beneficio === 'SUBSIDIO_TOPE') return `Tope hasta $${Number(c.valor_beneficio || 0).toFixed(2)}`;
    return `${Number(c.valor_beneficio || 0)}% de Descuento`;
  }

  formatearModalidad(c: Convenio): string {
    if (c.modalidad_financiera === 'CREDITO_EMPRESA') {
      const freq = c.frecuencia_pago === 'PERSONALIZADO'
        ? `Cada ${c.dias_credito} días`
        : c.frecuencia_pago;
      return `Crédito Empresa · Pago ${freq}`;
    }
    return 'Absorbido por Óptica';
  }

  abrirModalCrear() {
    this.editandoId = null;
    this.formConvenio = this.crearFormularioVacio();
    this.busquedaProductoRegla = '';
    this.productosSugeridosRegla = [];
    this.mostrarModalForm = true;
    this.cdr.detectChanges();
  }

  abrirModalEditar(c: Convenio) {
    if (c.estatus === 'TERMINADO' || c.estado_actual === 'TERMINADO') {
      this.mostrarToast('Un convenio terminado ya no se puede editar.', 'warning');
      return;
    }
    this.editandoId = c.id_convenio || null;
    this.formConvenio = {
      ...c,
      fecha_inicio: String(c.fecha_inicio || '').slice(0, 10),
      fecha_fin: String(c.fecha_fin || '').slice(0, 10),
      requiere_num_empleado: Boolean(Number(c.requiere_num_empleado ?? 1)),
      acumulable_promociones: Boolean(Number(c.acumulable_promociones ?? 0)),
      reglas: Array.isArray(c.reglas) ? c.reglas.map((r) => ({ ...r })) : []
    };
    this.busquedaProductoRegla = '';
    this.productosSugeridosRegla = [];
    this.mostrarModalForm = true;
    this.cdr.detectChanges();
  }

  onModalidadChange(modalidad: ModalidadFinanciera) {
    this.formConvenio.modalidad_financiera = modalidad;
    if (modalidad === 'CREDITO_EMPRESA') {
      if (!this.formConvenio.frecuencia_pago || this.formConvenio.frecuencia_pago === 'NO_APLICA') {
        this.formConvenio.frecuencia_pago = 'MENSUAL';
        this.formConvenio.dias_credito = 30;
      }
    } else {
      this.formConvenio.frecuencia_pago = 'NO_APLICA';
      this.formConvenio.dias_credito = 0;
    }
  }

  onFrecuenciaChange(freq: FrecuenciaPagoConvenio) {
    this.formConvenio.frecuencia_pago = freq;
    const encontrada = this.frecuenciasDisponibles.find((f) => f.value === freq);
    if (encontrada && freq !== 'PERSONALIZADO') {
      this.formConvenio.dias_credito = encontrada.dias;
    }
  }

  onTipoBeneficioChange(tipo: TipoBeneficioConvenio) {
    this.formConvenio.tipo_beneficio = tipo;
    if (tipo === 'CORTESIA_100') {
      this.formConvenio.valor_beneficio = 100;
    } else if (tipo === 'SUBSIDIO_TOPE' && Number(this.formConvenio.valor_beneficio || 0) <= 100) {
      this.formConvenio.valor_beneficio = 1000;
    } else if (tipo === 'DESCUENTO_PORCENTAJE' && Number(this.formConvenio.valor_beneficio || 0) > 100) {
      this.formConvenio.valor_beneficio = 15;
    }
  }

  buscarProductoParaRegla(event: any) {
    const val = (event?.detail?.value || event?.target?.value || '').trim();
    if (!val) {
      this.productosSugeridosRegla = [];
      return;
    }
    this.cajaService.buscarProductosInventario(val).subscribe({
      next: (prods: any[]) => {
        this.productosSugeridosRegla = (prods || []).slice(0, 10).map((p) => ({
          id_articulo: p.id_articulo ?? p.id,
          nombre: p.nombre || p.descripcion || 'Producto',
          precio: Number(p.precio_venta ?? p.precio ?? 0)
        }));
        this.cdr.detectChanges();
      },
      error: () => {
        this.productosSugeridosRegla = [];
      }
    });
  }

  seleccionarProductoRegla(p: any) {
    this.reglaNueva.id_articulo = p.id_articulo;
    this.reglaNueva.articulo_nombre = p.nombre;
    this.busquedaProductoRegla = p.nombre;
    this.productosSugeridosRegla = [];
  }

  agregarRegla() {
    if (this.reglaNueva.tipo_aplicacion === 'CATEGORIA' && !this.reglaNueva.categoria) {
      this.mostrarToast('Selecciona una categoría para la regla.', 'warning');
      return;
    }
    if (this.reglaNueva.tipo_aplicacion === 'PRODUCTO' && !this.reglaNueva.id_articulo) {
      this.mostrarToast('Selecciona un producto para la regla.', 'warning');
      return;
    }
    const valor = this.reglaNueva.tipo_beneficio === 'CORTESIA_100'
      ? 100
      : Number(this.reglaNueva.valor_beneficio || 0);
    if (this.reglaNueva.tipo_beneficio !== 'CORTESIA_100' && valor <= 0) {
      this.mostrarToast('Ingresa un valor válido mayor a 0 para la regla.', 'warning');
      return;
    }

    const reglasActuales = [...(this.formConvenio.reglas || [])];
    reglasActuales.push({
      tipo_aplicacion: this.reglaNueva.tipo_aplicacion,
      categoria: this.reglaNueva.tipo_aplicacion === 'CATEGORIA' ? this.reglaNueva.categoria : null,
      id_articulo: this.reglaNueva.tipo_aplicacion === 'PRODUCTO' ? this.reglaNueva.id_articulo : null,
      articulo_nombre: this.reglaNueva.tipo_aplicacion === 'PRODUCTO' ? this.reglaNueva.articulo_nombre : undefined,
      tipo_beneficio: this.reglaNueva.tipo_beneficio,
      valor_beneficio: valor
    });
    this.formConvenio.reglas = reglasActuales;
    this.reglaNueva = {
      tipo_aplicacion: 'CATEGORIA',
      categoria: 'MICA',
      id_articulo: null,
      tipo_beneficio: 'CORTESIA_100',
      valor_beneficio: 100
    };
    this.busquedaProductoRegla = '';
  }

  eliminarRegla(index: number) {
    const reglas = [...(this.formConvenio.reglas || [])];
    reglas.splice(index, 1);
    this.formConvenio.reglas = reglas;
  }

  guardarConvenio() {
    if (!this.formConvenio.nombre_empresa || !String(this.formConvenio.nombre_empresa).trim()) {
      this.mostrarToast('El nombre de la empresa es obligatorio.', 'warning');
      return;
    }
    if (!this.formConvenio.fecha_inicio || !this.formConvenio.fecha_fin) {
      this.mostrarToast('Indica la fecha de inicio y fin de vigencia.', 'warning');
      return;
    }

    this.guardando = true;
    const obs$ = this.editandoId
      ? this.convenioService.actualizarConvenio(this.editandoId, this.formConvenio)
      : this.convenioService.crearConvenio(this.formConvenio);

    obs$.subscribe({
      next: (res: any) => {
        this.guardando = false;
        this.mostrarModalForm = false;
        this.mostrarToast(res?.mensaje || 'Convenio guardado correctamente.', 'success');
        this.cargarConvenios();
      },
      error: (err: any) => {
        this.guardando = false;
        this.mostrarToast(err?.error?.mensaje || 'No se pudo guardar el convenio.', 'danger');
      }
    });
  }

  toggleEstado(c: Convenio) {
    if (!c.id_convenio) return;
    this.convenioService.cambiarEstado(c.id_convenio).subscribe({
      next: (res: any) => {
        this.mostrarToast(res?.mensaje || 'Estado actualizado.', 'success');
        this.cargarConvenios();
      },
      error: (err: any) => {
        this.mostrarToast(err?.error?.mensaje || 'Error al actualizar estado.', 'danger');
      }
    });
  }

  async confirmarTerminarConvenio(c: Convenio) {
    if (!c.id_convenio) return;
    const alert = await this.alertCtrl.create({
      header: 'Terminar Convenio',
      subHeader: c.nombre_empresa,
      message: 'Al terminar el convenio dejará de aplicarse en mostrador de forma definitiva, pero se conservará todo su historial de órdenes y saldos pendientes.',
      inputs: [
        {
          name: 'motivo',
          type: 'text',
          placeholder: 'Motivo de terminación (ej. Fin de contrato)'
        }
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Terminar Convenio',
          role: 'destructive',
          handler: (data) => {
            this.convenioService.terminarConvenio(c.id_convenio!, data?.motivo || 'Terminado por administrador').subscribe({
              next: (res: any) => {
                this.mostrarToast(res?.mensaje || 'Convenio terminado.', 'success');
                this.cargarConvenios();
              },
              error: (err: any) => {
                this.mostrarToast(err?.error?.mensaje || 'Error al terminar el convenio.', 'danger');
              }
            });
          }
        }
      ]
    });
    await alert.present();
  }

  verDetalle(c: Convenio) {
    if (!c.id_convenio) return;
    this.mostrarModalDetalle = true;
    this.cargandoDetalle = true;
    this.detalleConvenio = c;
    this.foliosSeleccionados.clear();

    this.convenioService.obtenerDetalleConvenio(c.id_convenio).subscribe({
      next: (res: any) => {
        const d = res?.datos || {};
        this.detalleConvenio = d.convenio || c;
        this.detalleResumen = d.resumen || null;
        this.detalleOrdenes = d.ordenes || [];
        this.detallePagosEmpresa = d.pagos_empresa || [];
        this.cargandoDetalle = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.cargandoDetalle = false;
        this.mostrarToast(err?.error?.mensaje || 'Error al cargar historial del convenio.', 'danger');
        this.cdr.detectChanges();
      }
    });
  }

  toggleFolioSeleccion(folio: string, checked: boolean) {
    if (checked) {
      this.foliosSeleccionados.add(folio);
    } else {
      this.foliosSeleccionados.delete(folio);
    }
  }

  get ordenesPendientesEmpresa(): any[] {
    return this.detalleOrdenes.filter(
      (o) =>
        o.modalidad_financiera === 'CREDITO_EMPRESA' &&
        (o.estatus_cobro_empresa === 'PENDIENTE' || o.estatus_cobro_empresa === 'FACTURADO') &&
        Number(o.monto_credito_empresa || 0) > 0
    );
  }

  get montoALiquidarSeleccionado(): number {
    const pendientes = this.ordenesPendientesEmpresa;
    if (this.foliosSeleccionados.size === 0) {
      return pendientes.reduce((acc, o) => acc + Number(o.monto_credito_empresa || 0), 0);
    }
    return pendientes
      .filter((o) => this.foliosSeleccionados.has(o.folio_orden))
      .reduce((acc, o) => acc + Number(o.monto_credito_empresa || 0), 0);
  }

  abrirModalPagoEmpresa() {
    if (this.ordenesPendientesEmpresa.length === 0) {
      this.mostrarToast('No hay órdenes pendientes de cobro a esta empresa.', 'warning');
      return;
    }
    this.pagoEmpresaForm = {
      metodo_pago: 'TRANSFERENCIA',
      referencia: '',
      observaciones: ''
    };
    this.mostrarModalPagoEmpresa = true;
  }

  confirmarPagoEmpresa() {
    if (!this.detalleConvenio?.id_convenio) return;
    this.procesandoPagoEmpresa = true;

    const folios = this.foliosSeleccionados.size > 0
      ? Array.from(this.foliosSeleccionados)
      : undefined;

    this.convenioService.registrarPagoEmpresa(this.detalleConvenio.id_convenio, {
      folios,
      metodo_pago: this.pagoEmpresaForm.metodo_pago,
      referencia: this.pagoEmpresaForm.referencia,
      observaciones: this.pagoEmpresaForm.observaciones
    }).subscribe({
      next: (res: any) => {
        this.procesandoPagoEmpresa = false;
        this.mostrarModalPagoEmpresa = false;
        this.mostrarToast(res?.mensaje || 'Liquidación registrada correctamente.', 'success');
        this.verDetalle(this.detalleConvenio!);
        this.cargarConvenios();
      },
      error: (err: any) => {
        this.procesandoPagoEmpresa = false;
        this.mostrarToast(err?.error?.mensaje || 'Error al registrar pago de empresa.', 'danger');
      }
    });
  }

  private async mostrarToast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }
}
