import { Component, OnInit, ElementRef, HostListener, ViewChild, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ModalController, AlertController, ToastController } from '@ionic/angular/standalone';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonText,
  IonButtons,
  IonButton,
  IonIcon,
  IonSearchbar,
  IonContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonGrid,
  IonRow,
  IonCol,
  IonThumbnail,
  IonItem,
  IonBadge,
  IonFab,
  IonFabButton,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSpinner,
  IonMenuButton,
  IonCard,
  IonRefresher,
  IonRefresherContent,
  IonSelect,
  IonSelectOption,
  IonToggle,
  IonModal,
  IonList,
  IonInput
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  InventarioService,
  Articulo,
  InventarioResumen,
} from '../../core/services/inventario.service';
import { AuthService } from '../../core/services/auth.service';
import { ProveedoresService } from '../../core/services/proveedores.service';
import { DocumentosPdfService } from '../../core/services/documentos-pdf.service';
import { FormularioArticuloComponent } from '../../shared/components/formulario-articulo/formulario-articulo.component';
import { ModalMarcasComponent } from '../../shared/components/modal-marcas/modal-marcas.component';
import { ModalProveedoresComponent } from '../../shared/components/modal-proveedores/modal-proveedores.component';
import { ModalTrasladosComponent } from '../../shared/components/modal-traslados/modal-traslados.component';
import { ModalCorteInventarioComponent } from '../../shared/components/modal-corte-inventario/modal-corte-inventario.component';
import { ModalAtajosInventarioComponent } from '../../shared/components/modal-atajos-inventario/modal-atajos-inventario.component';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

import {
  add,
  addOutline,
  searchOutline,
  alertCircleOutline,
  pricetagOutline,
  businessOutline,
  glassesOutline,
  eyeOutline,
  watchOutline,
  refreshOutline,
  checkmarkCircleOutline,
  cubeOutline,
  notifications,
  notificationsOutline,
  shieldCheckmarkOutline,
  buildOutline,
  constructOutline,
  createOutline,
  removeOutline,
  cashOutline,
  statsChartOutline,
  funnelOutline,
  barcodeOutline,
  printOutline,
  swapHorizontalOutline,
  trashOutline,
  timeOutline,
  cloudUploadOutline,
  downloadOutline,
  hourglassOutline,
  calendarOutline,
  mailOutline,
  closeOutline,
  appsOutline,
  chevronDownOutline,
  chevronUpOutline,
  keypadOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-inventario',
  templateUrl: './inventario.page.html',
  styleUrls: ['./inventario.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    BotonSoporteComponent,
    CommonModule,
    FormsModule,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonSearchbar,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonGrid,
    IonRow,
    IonCol,
    IonItem,
    IonBadge,
    IonFab,
    IonFabButton,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSpinner,
    IonMenuButton,
    IonCard,
    IonRefresher,
    IonRefresherContent,
    IonSelect,
    IonSelectOption,
    IonModal,
    IonList,
    IonInput
  ],
})
export class InventarioPage implements OnInit {
  private inventarioService = inject(InventarioService);
  private authService = inject(AuthService);
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private provService = inject(ProveedoresService);
  private router = inject(Router);
  private docsPdf = inject(DocumentosPdfService);
  private cdr = inject(ChangeDetectorRef);
  private elementRef = inject(ElementRef);
  private yaCargoInicial = false;

  @ViewChild('buscadorInventario') buscadorInventario?: IonSearchbar;

  // Modales de Kardex, Lotes/Caducidad, Importación Masiva y Recompra LC
  modalKardexAbierto = false;
  productoKardex: any = null;
  movimientosKardex: any[] = [];
  cargandoKardex = false;

  modalCaducidadAbierto = false;
  alertasCaducidad: any[] = [];
  cargandoCaducidad = false;

  modalLotesAbierto = false;
  productoLotes: any = null;
  lotesProducto: any[] = [];
  nuevoLote = { numero_lote: '', fecha_caducidad: '', cantidad: 1, notas: '' };

  modalImportarAbierto = false;
  filasImportar: any[] = [];
  importandoMasivo = false;

  modalRecompraAbierto = false;
  recordatoriosRecompra: any[] = [];
  whatsappHabilitado = false;
  cargandoRecompra = false;

  mostrarHerramientas = false;

  segmentoActual: string = 'ARMAZON';
  searchTerm: string = '';
  soloAlertas: boolean = false;
  isLoading: boolean = true;

  // Filtro de Sucursal: 'TODAS' o 'POR_SUCURSAL'
  sucursalModo: 'TODAS' | 'POR_SUCURSAL' = 'TODAS';
  idSucursalActual: string = 'HL01';

  page: number = 1;
  limit: number = 50;
  hayMasDatos: boolean = true;

  // KPIs Calculados (globales desde backend cuando están disponibles)
  kpiTotalArticulos: number = 0;
  kpiTotalPiezas: number = 0;
  kpiValorTotal: number = 0;
  kpiStockCritico: number = 0;
  private resumenGlobal: InventarioResumen | null = null;
  private huboBusquedaBackend = false;

  productos: Articulo[] = [];
  productosFiltrados: Articulo[] = [];

  sucursales: { id: string; nombre: string }[] = [];

  constructor() {
    addIcons({
      add,
      addOutline,
      searchOutline,
      alertCircleOutline,
      pricetagOutline,
      businessOutline,
      glassesOutline,
      eyeOutline,
      watchOutline,
      refreshOutline,
      checkmarkCircleOutline,
      cubeOutline,
      notifications,
      notificationsOutline,
      shieldCheckmarkOutline,
      buildOutline,
      constructOutline,
      createOutline,
      removeOutline,
      cashOutline,
      statsChartOutline,
      funnelOutline,
      barcodeOutline,
      printOutline,
      swapHorizontalOutline,
      trashOutline,
      timeOutline,
      cloudUploadOutline,
      downloadOutline,
      hourglassOutline,
      calendarOutline,
      mailOutline,
      closeOutline,
      appsOutline,
      chevronDownOutline,
      chevronUpOutline,
      keypadOutline
    });
  }

  private esElementoDeTexto(target: EventTarget | null): boolean {
    const revisar = (el: Element | null): boolean => {
      if (!el) return false;
      const tag = el.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if ((el as HTMLElement).isContentEditable) return true;
      if (tag === 'ION-INPUT' || tag === 'ION-TEXTAREA' || tag === 'ION-SEARCHBAR') return true;
      return false;
    };
    const active = document.activeElement;
    const shadowActive = (active as any)?.shadowRoot?.activeElement || null;
    return revisar(target as Element | null) || revisar(active) || revisar(shadowActive);
  }

  private hayOverlayAbierto(): boolean {
    return (
      this.modalKardexAbierto ||
      this.modalCaducidadAbierto ||
      this.modalLotesAbierto ||
      this.modalImportarAbierto ||
      this.modalRecompraAbierto ||
      Boolean(document.querySelector('ion-modal.show-modal, ion-alert, ion-popover'))
    );
  }

  @HostListener('window:keydown', ['$event'])
  onInventoryKeydown(event: KeyboardEvent) {
    if (!this.router.url.includes('/inventario')) return;
    if (this.elementRef.nativeElement.closest('.ion-page-hidden')) return;

    if (event.key === 'Escape') {
      if (this.modalKardexAbierto) { this.modalKardexAbierto = false; event.preventDefault(); return; }
      if (this.modalCaducidadAbierto) { this.modalCaducidadAbierto = false; event.preventDefault(); return; }
      if (this.modalLotesAbierto) { this.modalLotesAbierto = false; event.preventDefault(); return; }
      if (this.modalImportarAbierto) { this.modalImportarAbierto = false; event.preventDefault(); return; }
      if (this.modalRecompraAbierto) { this.modalRecompraAbierto = false; event.preventDefault(); return; }
      return;
    }

    if (this.hayOverlayAbierto()) return;

    const key = event.key.toLowerCase();
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    const enTexto = this.esElementoDeTexto(event.target);

    if (ctrlOrMeta && key === 'k') {
      event.preventDefault();
      this.buscadorInventario?.setFocus();
      return;
    }

    if (event.key === 'F1') {
      event.preventDefault();
      this.abrirModalAtajos();
      return;
    }

    if (event.altKey && !ctrlOrMeta) {
      if (key === 'k') { event.preventDefault(); this.abrirModalAtajos(); return; }
      if (key === 'n') { event.preventDefault(); this.agregarProducto(); return; }
      if (key === 'r') { event.preventDefault(); this.cargarDatos(); return; }
      if (key === 'a') { event.preventDefault(); this.toggleFiltroAlertas(); return; }
      if (key === 'h') { event.preventDefault(); this.mostrarHerramientas = !this.mostrarHerramientas; return; }
      if (key === 's') {
        event.preventDefault();
        this.onSucursalModoChange(this.sucursalModo === 'TODAS' ? 'POR_SUCURSAL' : 'TODAS');
        return;
      }
      if (key === 't') { event.preventDefault(); this.abrirModalTraslados(); return; }
      if (key === 'm') { event.preventDefault(); this.abrirModalMarcas(); return; }
      if (key === 'p') { event.preventDefault(); this.abrirModalProveedores(); return; }
      if (key === 'c') { event.preventDefault(); this.abrirModalCorteInventario(); return; }

      const segMap: Record<string, string> = {
        '1': 'ARMAZON',
        '2': 'MICA',
        '3': 'LENTE_CONTACTO',
        '4': 'ACCESORIO',
        '5': 'SERVICIO',
        '6': 'sucursales'
      };
      if (segMap[key]) {
        event.preventDefault();
        this.cambiarSegmento({ detail: { value: segMap[key] } });
        return;
      }
    }

    if (!ctrlOrMeta && !event.altKey && !enTexto) {
      if (event.key === '/') {
        event.preventDefault();
        this.buscadorInventario?.setFocus();
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        this.abrirModalAtajos();
        return;
      }
      if (key === 'n') { event.preventDefault(); this.agregarProducto(); return; }
      if (key === 'r') { event.preventDefault(); this.cargarDatos(); return; }
      if (key === 'a') { event.preventDefault(); this.toggleFiltroAlertas(); return; }
      if (key === 'h') { event.preventDefault(); this.mostrarHerramientas = !this.mostrarHerramientas; return; }
      const segMap: Record<string, string> = {
        '1': 'ARMAZON',
        '2': 'MICA',
        '3': 'LENTE_CONTACTO',
        '4': 'ACCESORIO',
        '5': 'SERVICIO',
        '6': 'sucursales'
      };
      if (segMap[key]) {
        event.preventDefault();
        this.cambiarSegmento({ detail: { value: segMap[key] } });
      }
    }
  }

  get puedeGestionar(): boolean {
    return this.authService.tieneRolesPermitidos(['ADMINISTRADOR', 'INVENTARIO']);
  }

  ngOnInit() {
    this.inventarioService.obtenerSucursales().subscribe((sucs) => {
      if (sucs && sucs.length > 0) {
        this.sucursales = sucs.map(s => ({
          id: String(s.id_sucursal),
          nombre: s.nombre || `Sucursal ${s.id_sucursal}`
        }));
      } else {
        this.sucursales = [
          { id: 'HL01', nombre: 'Matriz Hospital de Lentes' },
          { id: 'MAT', nombre: 'Sucursal Matriz Centro' }
        ];
      }

      // Si el usuario tiene una sucursal en sesión, tomarla si coincide
      const userSuc = this.authService.obtenerSucursalActual();
      if (userSuc) {
        const sucStr = typeof userSuc === 'number' ? `HL0${userSuc}` : String(userSuc);
        if (this.sucursales.some(s => s.id === sucStr)) {
          this.idSucursalActual = sucStr;
        } else if (this.sucursales.length > 0) {
          this.idSucursalActual = this.sucursales[0].id;
        }
      } else if (this.sucursales.length > 0) {
        this.idSucursalActual = this.sucursales[0].id;
      }
    });

    this.inventarioService
      .getResumenStream()
      .subscribe((resumen: InventarioResumen | null) => {
        this.resumenGlobal = resumen;
        this.recalcularKPIs();
        this.cdr.detectChanges();
      });

    this.inventarioService
      .getArticulosStream()
      .subscribe((data: Articulo[]) => {
        this.productos = data;
        this.recalcularKPIs();
        this.filtrar();
        this.isLoading = false;
        this.cdr.detectChanges();
      });

    this.cargarDatos();
    this.cargarAlertasCaducidad();
    this.yaCargoInicial = true;
  }

  /**
   * ⚡ Ciclo de vida de Ionic: Se ejecuta automáticamente cada vez
   * que el usuario entra o regresa a la pestaña de Inventario.
   */
  ionViewWillEnter() {
    if (this.yaCargoInicial) {
      this.yaCargoInicial = false;
      return;
    }
    this.cargarDatos();
    this.cargarAlertasCaducidad();
  }

  async cargarDatos() {
    this.page = 1;
    this.hayMasDatos = true;
    this.isLoading = true;
    this.cdr.detectChanges();

    const sucursalTarget = this.sucursalModo === 'TODAS' ? 'TODAS' : this.idSucursalActual;

    try {
      const trajoMas = await this.inventarioService.cargarArticulos(
        sucursalTarget,
        this.segmentoActual,
        this.page,
        this.limit,
        true,
        this.searchTerm,
        this.soloAlertas,
      );

      if (!trajoMas) {
        this.hayMasDatos = false;
      }
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  async doRefresh(event: any) {
    await this.cargarDatos();
    event.target.complete();
  }

  async cargarMas(event: any) {
    if (!this.hayMasDatos) {
      event.target.complete();
      return;
    }

    this.page++;

    const sucursalTarget = this.sucursalModo === 'TODAS' ? 'TODAS' : this.idSucursalActual;

    const trajoMas = await this.inventarioService.cargarArticulos(
      sucursalTarget,
      this.segmentoActual,
      this.page,
      this.limit,
      false,
      this.searchTerm,
      this.soloAlertas,
    );

    if (!trajoMas) {
      this.hayMasDatos = false;
    }

    event.target.complete();
  }

  cambiarSegmento(event: any) {
    this.segmentoActual = event.detail.value;
    if (this.segmentoActual !== 'sucursales') {
      this.cargarDatos();
    }
  }

  onSucursalModoChange(modo: 'TODAS' | 'POR_SUCURSAL') {
    this.sucursalModo = modo;
    this.cargarDatos();
    this.cargarAlertasCaducidad();
  }

  onSucursalSelectChange(event: any) {
    this.idSucursalActual = event.detail.value;
    if (this.sucursalModo === 'POR_SUCURSAL') {
      this.cargarDatos();
      this.cargarAlertasCaducidad();
    }
  }

  esStockCritico(p: any): boolean {
    const catSafe = String(p?.categoria || '').toUpperCase();
    if (catSafe.includes('SERVICIO')) return false;
    const actual = Number(p?.stock_actual || 0);
    const minimo = Number(p?.stock_minimo ?? 1);
    return actual === 0 || actual < minimo;
  }

  getDesgloseSucursales(producto: any): string {
    const map = producto?.stocks_sucursales;
    if (!map || typeof map !== 'object') return '';
    const entries = Object.entries(map)
      .filter(([, cant]) => Number(cant) > 0)
      .map(([suc, cant]) => `${suc}: ${cant}`);
    return entries.join(' · ');
  }

  recalcularKPIs() {
    if (this.resumenGlobal && !this.searchTerm) {
      this.kpiTotalArticulos = this.resumenGlobal.total_articulos;
      this.kpiTotalPiezas = this.resumenGlobal.total_piezas !== undefined
        ? this.resumenGlobal.total_piezas
        : this.productos.filter(p => (p as any).categoria !== 'SERVICIO').reduce((sum, p) => sum + Number(p.stock_actual || 0), 0);
      this.kpiValorTotal = this.resumenGlobal.valor_total;
      this.kpiStockCritico = this.resumenGlobal.stock_critico_total;
      return;
    }
    this.kpiTotalArticulos = this.productos.length;
    this.kpiTotalPiezas = this.productos.filter(p => (p as any).categoria !== 'SERVICIO').reduce((sum, p) => sum + Number(p.stock_actual || 0), 0);
    this.kpiValorTotal = this.productos.reduce((sum, p) => sum + (Number(p.precio_venta || 0) * Number(p.stock_actual || 0)), 0);
    this.kpiStockCritico = this.productos.filter(p => this.esStockCritico(p)).length;
  }

  filtrar() {
    if (this.segmentoActual === 'sucursales') return;

    this.productosFiltrados = this.productos.filter(p => {
      const nombreSafe = (p.nombre || '').toLowerCase();
      const marcaSafe = (p.marca || '').toLowerCase();
      const codigoSafe = (p.codigo || '').toLowerCase();

      const coincideBusqueda = 
        nombreSafe.includes(this.searchTerm) ||
        marcaSafe.includes(this.searchTerm) ||
        codigoSafe.includes(this.searchTerm);

      let pasaAlertaStock = true;
      if (this.soloAlertas) {
        pasaAlertaStock = this.esStockCritico(p);
      }
      
      return coincideBusqueda && pasaAlertaStock;
    });
  }

  onSearchChange(event: any) {
    this.searchTerm = event.detail.value?.toLowerCase() || '';
    const tieneTexto = this.searchTerm.trim() !== '';
    if (this.hayMasDatos || tieneTexto || this.huboBusquedaBackend) {
      this.huboBusquedaBackend = tieneTexto;
      this.cargarDatos();
    } else {
      this.filtrar();
    }
  }

  toggleFiltroAlertas() {
    this.soloAlertas = !this.soloAlertas;
    if (this.segmentoActual === 'sucursales') {
      this.segmentoActual = 'ARMAZON';
    }
    this.cargarDatos().then(() => {
      if (this.soloAlertas) {
        const count = this.kpiStockCritico || this.productosFiltrados.length;
        this.mostrarToast(
          count > 0
            ? `Stock crítico: ${count} artículo(s) por debajo o igual al mínimo`
            : 'No hay artículos con stock crítico en esta categoría',
          count > 0 ? 'warning' : 'success'
        );
      } else {
        this.mostrarToast('Mostrando todos los artículos', 'success');
      }
    });
  }

  async abrirModalMarcas() {
    const modal = await this.modalCtrl.create({
      component: ModalMarcasComponent,
    });
    await modal.present();
    await modal.onWillDismiss();
  }

  async abrirModalProveedores() {
    const modal = await this.modalCtrl.create({
      component: ModalProveedoresComponent,
    });
    await modal.present();
    await modal.onWillDismiss();
  }

  async abrirModalTraslados() {
    const modal = await this.modalCtrl.create({
      component: ModalTrasladosComponent,
    });
    await modal.present();
    await modal.onWillDismiss();
    this.cargarDatos();
    this.cargarAlertasCaducidad();
  }

  async abrirModalAtajos() {
    const modal = await this.modalCtrl.create({
      component: ModalAtajosInventarioComponent,
      cssClass: 'modal-atajos-compacto',
      componentProps: {
        contextoInicial: 'inventario'
      }
    });
    await modal.present();
  }

  async abrirModalCorteInventario() {
    const modal = await this.modalCtrl.create({
      component: ModalCorteInventarioComponent,
    });
    await modal.present();
    await modal.onWillDismiss();
  }

  async agregarProducto() {
    const modal = await this.modalCtrl.create({
      component: FormularioArticuloComponent,
      cssClass: 'modal-articulo-grande',
      componentProps: {
        tipoArticulo: this.segmentoActual === 'sucursales' ? 'ARMAZON' : this.segmentoActual,
      },
    });

    await modal.present();

    const { data, role } = await modal.onWillDismiss();
    if (role === 'abrirExistente' && data?.abrirExistente) {
      await this.editarProducto(data.abrirExistente);
      return;
    }
    if (data) {
      if (data.categoria && data.categoria !== this.segmentoActual) {
        this.segmentoActual = data.categoria;
      }
      this.soloAlertas = false;
      this.searchTerm = '';
      await this.cargarDatos();
      this.cargarAlertasCaducidad();
      this.mostrarToast(
        `Artículo "${data.nombre || ''}" registrado (${data.stock_inicial ?? 0} pzs)`,
        'success'
      );
    }
  }

  async confirmarEliminarProducto(producto: Articulo) {
    if (!producto.id_articulo) return;
    const alert = await this.alertCtrl.create({
      header: 'Eliminar Artículo',
      message: `¿Estás seguro de desactivar "${producto.nombre}" (${producto.codigo}) del inventario?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Sí, Eliminar',
          role: 'destructive',
          handler: () => {
            this.inventarioService.desactivarArticulo(producto.id_articulo!).subscribe({
              next: async () => {
                const t = await this.toastCtrl.create({ message: 'Artículo eliminado del catálogo.', duration: 2500, color: 'success' });
                await t.present();
                this.cargarDatos();
              },
              error: async () => {
                const t = await this.toastCtrl.create({ message: 'No se pudo eliminar el artículo.', duration: 2500, color: 'danger' });
                await t.present();
              }
            });
          }
        }
      ]
    });
    await alert.present();
  }

  verDetalleSucursal(sucursal: any) {
    this.sucursalModo = 'POR_SUCURSAL';
    this.idSucursalActual = sucursal.id;
    this.cargarDatos();
    this.cargarAlertasCaducidad();
  }

  async editarProducto(producto: Articulo) {
    const modal = await this.modalCtrl.create({
      component: FormularioArticuloComponent,
      cssClass: 'modal-articulo-grande',
      componentProps: {
        tipoArticulo: producto.categoria,
        articuloExistente: producto,
      },
    });

    await modal.present();
    const { data } = await modal.onWillDismiss();

    if (data) {
      this.cargarDatos();
    }
  }

  // AJUSTE DE STOCK RÁPIDO CON EL SPINNER (+ / -)
  // Se aplica directamente a la sucursal de la sesión del usuario o la sucursal activa
  async ajustarStock(producto: Articulo, cantidadAjuste: number) {
    if (producto.stock_actual + cantidadAjuste < 0) return;

    let sucursalAfectar = this.idSucursalActual;
    if (this.sucursalModo !== 'POR_SUCURSAL') {
      const userSuc = this.authService.obtenerSucursalActual();
      if (userSuc) {
        sucursalAfectar = typeof userSuc === 'number' ? `HL${String(userSuc).padStart(2, '0')}` : String(userSuc);
      }
    }

    const eraCritico = this.esStockCritico(producto);
    producto.stock_actual += cantidadAjuste;
    const ahoraCritico = this.esStockCritico(producto);

    if ((producto as any).stocks_sucursales && typeof (producto as any).stocks_sucursales === 'object') {
      const prevSuc = Number((producto as any).stocks_sucursales[sucursalAfectar] || 0);
      (producto as any).stocks_sucursales[sucursalAfectar] = Math.max(0, prevSuc + cantidadAjuste);
    }

    if (this.resumenGlobal) {
      this.resumenGlobal.total_piezas = Math.max(0, Number(this.resumenGlobal.total_piezas || 0) + cantidadAjuste);
      this.resumenGlobal.valor_total = Math.max(0, Number(this.resumenGlobal.valor_total || 0) + (cantidadAjuste * Number(producto.precio_venta || 0)));
      if (!eraCritico && ahoraCritico) this.resumenGlobal.stock_critico_total += 1;
      if (eraCritico && !ahoraCritico) this.resumenGlobal.stock_critico_total = Math.max(0, this.resumenGlobal.stock_critico_total - 1);
    }
    this.recalcularKPIs();

    this.inventarioService
      .ajustarStockRapido(
        producto.id_articulo!,
        sucursalAfectar,
        cantidadAjuste,
      )
      .subscribe({
        next: () => {},
        error: (err) => {
          console.error('Error al ajustar stock', err);
          producto.stock_actual -= cantidadAjuste;
          if (this.resumenGlobal) {
            this.resumenGlobal.total_piezas = Math.max(0, Number(this.resumenGlobal.total_piezas || 0) - cantidadAjuste);
            this.resumenGlobal.valor_total = Math.max(0, Number(this.resumenGlobal.valor_total || 0) - (cantidadAjuste * Number(producto.precio_venta || 0)));
          }
          this.recalcularKPIs();
          this.mostrarToast('No se pudo actualizar el stock en el servidor', 'danger');
        },
      });
  }
  async reimprimirEtiquetaRapida(producto?: Articulo, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    const alert = await this.alertCtrl.create({
      header: 'Reimprimir Etiqueta Zebra',
      subHeader: producto ? `Artículo: ${producto.nombre}` : 'Ingresa el código o SKU del producto',
      inputs: [
        {
          name: 'codigo',
          type: 'text',
          placeholder: 'Código / SKU',
          value: producto ? (producto.codigo || String(producto.id_articulo)) : ''
        },
        {
          name: 'cantidad',
          type: 'number',
          placeholder: 'Cantidad de etiquetas',
          value: '1',
          min: 1
        }
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Imprimir',
          handler: (data) => {
            if (!data.codigo) {
              this.mostrarToast('Ingresa un código válido', 'warning');
              return false;
            }
            const cant = parseInt(data.cantidad) || 1;
            this.provService.reimprimirEtiqueta(data.codigo, cant).subscribe({
              next: (res: any) => this.mostrarToast(res.message || 'Etiqueta enviada a la impresora Zebra', 'success'),
              error: (err: any) => this.mostrarToast(err.error?.message || 'Error al conectar con la impresora', 'danger')
            });
            return true;
          }
        }
      ]
    });
    await alert.present();
  }

  private async mostrarToast(message: string, color: 'success' | 'warning' | 'danger') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  irAGarantias() {
    this.router.navigate(['/garantias']);
  }

  // ==========================================
  // KARDEX POR ARTÍCULO
  // ==========================================
  abrirKardex(producto: any) {
    this.productoKardex = producto;
    this.movimientosKardex = [];
    this.cargandoKardex = true;
    this.modalKardexAbierto = true;
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'TODAS';
    this.inventarioService.obtenerKardex(producto.id_articulo, suc).subscribe({
      next: (res) => {
        this.movimientosKardex = res?.data || [];
        this.cargandoKardex = false;
      },
      error: () => {
        this.cargandoKardex = false;
        this.mostrarToast('Error al cargar historial Kardex', 'danger');
      }
    });
  }

  // ==========================================
  // ALERTAS DE CADUCIDAD Y LOTES (LENTES DE CONTACTO)
  // ==========================================
  cargarAlertasCaducidad() {
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'TODAS';
    this.inventarioService.obtenerAlertasCaducidad(suc, 3).subscribe({
      next: (res) => {
        this.alertasCaducidad = res?.data || [];
      },
      error: () => {}
    });
  }

  abrirModalCaducidades() {
    this.modalCaducidadAbierto = true;
    this.cargandoCaducidad = true;
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'TODAS';
    this.inventarioService.obtenerAlertasCaducidad(suc, 3).subscribe({
      next: (res) => {
        this.alertasCaducidad = res?.data || [];
        this.cargandoCaducidad = false;
      },
      error: () => {
        this.cargandoCaducidad = false;
      }
    });
  }

  abrirLotesProducto(producto: any) {
    this.productoLotes = producto;
    this.lotesProducto = [];
    this.nuevoLote = { numero_lote: '', fecha_caducidad: '', cantidad: 1, notas: '' };
    this.modalLotesAbierto = true;
    this.cargarLotesProducto();
  }

  cargarLotesProducto() {
    if (!this.productoLotes) return;
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'TODAS';
    this.inventarioService.obtenerLotesArticulo(this.productoLotes.id_articulo, suc).subscribe({
      next: (res) => {
        this.lotesProducto = res?.data || [];
      },
      error: () => this.mostrarToast('Error al cargar lotes', 'danger')
    });
  }

  guardarNuevoLote() {
    if (!this.productoLotes || !this.nuevoLote.numero_lote.trim() || !this.nuevoLote.fecha_caducidad) {
      this.mostrarToast('Captura el número de lote y la fecha de caducidad', 'warning');
      return;
    }
    this.inventarioService.registrarLote({
      id_articulo: this.productoLotes.id_articulo,
      id_sucursal: this.idSucursalActual || 'HL01',
      numero_lote: this.nuevoLote.numero_lote.trim(),
      fecha_caducidad: this.nuevoLote.fecha_caducidad,
      cantidad: Number(this.nuevoLote.cantidad) || 1,
      notas: this.nuevoLote.notas
    }).subscribe({
      next: () => {
        this.mostrarToast('Lote registrado correctamente', 'success');
        this.nuevoLote = { numero_lote: '', fecha_caducidad: '', cantidad: 1, notas: '' };
        this.cargarLotesProducto();
        this.cargarAlertasCaducidad();
      },
      error: (err) => this.mostrarToast(err?.error?.message || 'Error al guardar lote', 'danger')
    });
  }

  eliminarLote(idLote: number) {
    this.inventarioService.eliminarLote(idLote).subscribe({
      next: () => {
        this.mostrarToast('Lote eliminado', 'success');
        this.cargarLotesProducto();
        this.cargarAlertasCaducidad();
      },
      error: () => this.mostrarToast('Error al eliminar lote', 'danger')
    });
  }

  // ==========================================
  // IMPORTACIÓN MASIVA CSV / EXCEL
  // ==========================================
  abrirModalImportar() {
    this.filasImportar = [];
    this.modalImportarAbierto = true;
  }

  descargarPlantillaCsv() {
    const encabezados = 'codigo,nombre,categoria,marca,proveedor,costo,precio_venta,stock,stock_minimo,color,material,estilo,base,clave_prod_serv';
    const ejemplos = [
      'AUTO,Ray-Ban Wayfarer Negro,ARMAZON,Ray-Ban,Proveedor General,950,2450,3,1,Negro,Acetato,Cuadrado,,42142901',
      'AUTO,Mica Monofocal Antirreflejante,MICA,Varias Marcas,Proveedor General,300,890,5,1,Transparente,Policarbonato,,,42142902',
      'AUTO,Acuvue Oasys Caja x6 -2.50,LENTE_CONTACTO,Varias Marcas,Proveedor General,420,850,4,1,-2.50 D,Blando Quincenal,Caja x6,BC 8.4 / DIA 14.0,42142913',
      'AUTO,Estuche Rígido Premium,ACCESORIO,Accesorios,Proveedor General,45,150,10,2,Negro,Polipiel,,,42142904'
    ];
    const contenido = '\uFEFF' + [encabezados, ...ejemplos].join('\r\n');
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_inventario_opticahl.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  onArchivoCsvSeleccionado(event: any) {
    const file: File = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const texto = String(reader.result || '');
      const lineas = texto.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lineas.length < 2) {
        this.mostrarToast('El archivo CSV está vacío o solo contiene encabezados', 'warning');
        return;
      }
      const sep = lineas[0].includes(';') && !lineas[0].includes(',') ? ';' : ',';
      const parseLinea = (line: string): string[] => {
        const res: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            inQuotes = !inQuotes;
          } else if (ch === sep && !inQuotes) {
            res.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        res.push(cur.trim());
        return res;
      };

      const headers = parseLinea(lineas[0]).map((h) => h.replace(/^\uFEFF/, '').toLowerCase().trim());
      const rows: any[] = [];
      for (let i = 1; i < lineas.length; i++) {
        const vals = parseLinea(lineas[i]);
        const obj: any = {};
        headers.forEach((h, idx) => {
          obj[h] = vals[idx] ?? '';
        });
        if (obj.nombre) rows.push(obj);
      }
      this.filasImportar = rows;
    };
    reader.readAsText(file, 'UTF-8');
  }

  confirmarImportacionMasiva() {
    if (this.filasImportar.length === 0) return;
    this.importandoMasivo = true;
    this.inventarioService.importarArticulosMasivo(this.filasImportar, this.idSucursalActual || 'HL01').subscribe({
      next: (res) => {
        this.importandoMasivo = false;
        const info = res?.data || {};
        this.mostrarToast(
          `Importación lista: ${info.insertados || 0} nuevos, ${info.actualizados || 0} actualizados`,
          'success'
        );
        this.modalImportarAbierto = false;
        this.filasImportar = [];
        this.cargarDatos();
      },
      error: (err) => {
        this.importandoMasivo = false;
        this.mostrarToast(err?.error?.message || 'Error en importación masiva', 'danger');
      }
    });
  }

  // ==========================================
  // RECORDATORIOS DE RECOMPRA DE LENTES DE CONTACTO
  // ==========================================
  abrirModalRecompra() {
    this.modalRecompraAbierto = true;
    this.cargandoRecompra = true;
    this.inventarioService.obtenerRecordatoriosRecompra().subscribe({
      next: (res) => {
        this.recordatoriosRecompra = res?.data || [];
        this.whatsappHabilitado = Boolean(res?.whatsapp_habilitado);
        this.cargandoRecompra = false;
      },
      error: () => {
        this.cargandoRecompra = false;
        this.mostrarToast('Error al cargar recordatorios de recompra', 'danger');
      }
    });
  }

  enviarRecompraManual(rec: any) {
    this.inventarioService.enviarRecordatorioRecompra(rec.id_recordatorio).subscribe({
      next: (res) => {
        const d = res?.data || {};
        const msg = d.correoEnviado
          ? (d.whatsappPendiente ? 'Correo enviado (WhatsApp pendiente de vinculación)' : 'Correo y WhatsApp enviados')
          : 'Recordatorio procesado';
        this.mostrarToast(msg, 'success');
        this.abrirModalRecompra();
      },
      error: () => this.mostrarToast('Error al enviar recordatorio', 'danger')
    });
  }

  descargarKardexPdf() {
    if (!this.productoKardex || this.movimientosKardex.length === 0) {
      this.mostrarToast('No hay movimientos para exportar.', 'warning');
      return;
    }
    this.docsPdf.descargarKardexArticulo(this.productoKardex, this.movimientosKardex);
    this.mostrarToast('Kardex descargado en PDF.', 'success');
  }

  descargarCaducidadesPdf() {
    if (!this.alertasCaducidad || this.alertasCaducidad.length === 0) {
      this.mostrarToast('No hay alertas de caducidad para exportar.', 'warning');
      return;
    }
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'Todas';
    this.docsPdf.descargarReporteCaducidades(this.alertasCaducidad, suc);
    this.mostrarToast('Reporte de caducidades descargado en PDF.', 'success');
  }

  descargarReposicionStockPdf() {
    const suc = this.sucursalModo === 'POR_SUCURSAL' ? this.idSucursalActual : 'Todas';
    const criticos = this.productos.filter(
      (p) => String(p.categoria || '').toUpperCase() !== 'SERVICIO' && Number(p.stock_actual || 0) <= Number(p.stock_minimo || 1)
    );
    if (criticos.length === 0) {
      this.mostrarToast('No hay artículos en stock crítico en esta vista.', 'warning');
      return;
    }
    this.docsPdf.descargarOrdenReposicionCritica(this.productos, suc);
    this.mostrarToast('Orden de reposición descargada en PDF.', 'success');
  }
}
