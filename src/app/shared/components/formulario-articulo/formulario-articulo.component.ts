import {
  Component,
  Input,
  OnInit,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import {
  IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonTitle,
  IonContent, IonCard, IonCardHeader, IonCardSubtitle, IonCardContent,
  IonItem, IonInput, IonGrid, IonRow, IonCol, IonTextarea,
  IonSegment, IonSegmentButton, IonBadge, IonLabel, IonSelect, IonSelectOption,
  IonSpinner, ModalController, AlertController
} from '@ionic/angular/standalone';
import { SelectorEntidadComponent } from '../selector-entidad/selector-entidad.component';
import { ModalMarcasComponent } from '../modal-marcas/modal-marcas.component';
import { ProveedorModalComponent } from '../proveedor-modal/proveedor-modal.component';
import { ModalAtajosInventarioComponent } from '../modal-atajos-inventario/modal-atajos-inventario.component';

import { InventarioService } from 'src/app/core/services/inventario.service';
import { MarcaService } from 'src/app/core/services/marca.service';
import { ProveedoresService } from 'src/app/core/services/proveedores.service';
import { AuthService } from 'src/app/core/services/auth.service';
import { addIcons } from 'ionicons';
import {
  barcodeOutline,
  glassesOutline,
  cashOutline,
  documentTextOutline,
  closeOutline,
  layersOutline,
  colorPaletteOutline,
  shapesOutline,
  trashOutline,
  pricetagOutline,
  businessOutline,
  cubeOutline,
  addOutline,
  removeOutline,
  buildOutline,
  eyeOutline,
  expandOutline,
  contractOutline,
  keypadOutline,
  alertCircleOutline,
  openOutline,
  flashOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-formulario-articulo',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SelectorEntidadComponent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonIcon,
    IonTitle,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardSubtitle,
    IonCardContent,
    IonItem,
    IonInput,
    IonGrid,
    IonRow,
    IonCol,
    IonTextarea,
    IonSegment,
    IonSegmentButton,
    IonBadge,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonSpinner
  ],
  templateUrl: './formulario-articulo.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./formulario-articulo.component.scss'],
})
export class FormularioArticuloComponent implements OnInit {
  @Input() tipoArticulo: string = 'ARMAZON';
  @Input() articuloExistente: any = null;

  @ViewChild('nombreInput') nombreInput?: IonInput;
  @ViewChild('precioInput') precioInput?: IonInput;

  private modalCtrl = inject(ModalController);
  private inventarioService = inject(InventarioService);
  private marcaService = inject(MarcaService);
  private proveedoresService = inject(ProveedoresService);
  private authService = inject(AuthService);
  private alertController = inject(AlertController);
  private cdr = inject(ChangeDetectorRef);
  private elementRef = inject(ElementRef);
  private destroyRef = inject(DestroyRef);

  tituloVista: string = '';
  puedeEditarClaveSat: boolean = false;
  guardando: boolean = false;
  pantallaCompleta: boolean = false;

  // Verificación de duplicados por modelo y marca
  verificandoDuplicado: boolean = false;
  coincidenciasDuplicadas: any[] = [];
  duplicadoIgnorado: boolean = false;
  private verificacionSubject = new Subject<{ nombre: string; marca: string; categoria: string }>();

  clavesSatOpciones = [
    { codigo: '42142901', descripcion: '42142901 - Anteojos / Armazón' },
    { codigo: '42142902', descripcion: '42142902 - Micas / Material óptico' },
    { codigo: '42142904', descripcion: '42142904 - Accesorios / Tornillos / Refacciones' },
    { codigo: '42142900', descripcion: '42142900 - Servicios / Capas / Tratamientos' },
    { codigo: '42142913', descripcion: '42142913 - Lentes de Contacto' }
  ];

  articulo: any = {
    codigo: '',
    nombre: '',
    claveProdServ: '42142901',
    marcaId: null,
    marcaNombre: '',
    proveedorId: 1,
    proveedorNombre: '',
    precio: 0,
    costo: 0,
    stockMinimo: 1,
    material: '',
    color: '',
    forma: '',
    puente: '',
    diagonal: '',
    base: '',
    descripcion: '',
  };

  public stocksSucursales: { [key: string]: number } = {};
  public sucursalesLista: { id: string; nombre: string }[] = [];

  marcasDisponibles: any[] = [];
  proveedoresDisponibles: any[] = [];

  constructor() {
    addIcons({
      barcodeOutline,
      glassesOutline,
      cashOutline,
      documentTextOutline,
      closeOutline,
      layersOutline,
      colorPaletteOutline,
      shapesOutline,
      trashOutline,
      pricetagOutline,
      businessOutline,
      cubeOutline,
      addOutline,
      removeOutline,
      buildOutline,
      eyeOutline,
      expandOutline,
      contractOutline,
      keypadOutline,
      alertCircleOutline,
      openOutline,
      flashOutline
    });
  }

  ngOnInit() {
    this.puedeEditarClaveSat = this.authService.tieneRolesPermitidos(['ADMINISTRADOR', 'CONTADOR']);
    this.definirTituloYValores();
    this.configurarVerificacionDuplicados();
    this.cargarMarcas();
    this.cargarProveedores();

    this.inventarioService.obtenerSucursales().subscribe((sucs) => {
      if (sucs && sucs.length > 0) {
        this.sucursalesLista = sucs.map(s => ({
          id: String(s.id_sucursal),
          nombre: s.nombre || `Sucursal ${s.id_sucursal}`
        }));
      } else {
        this.sucursalesLista = [
          { id: 'HL01', nombre: 'Matriz Hospital de Lentes' },
          { id: 'MAT', nombre: 'Sucursal Matriz Centro' }
        ];
      }

      const existingStocks = this.articuloExistente?.stocks_sucursales || {};
      this.sucursalesLista.forEach(suc => {
        if (existingStocks[suc.id] !== undefined) {
          this.stocksSucursales[suc.id] = Number(existingStocks[suc.id]);
        } else if (this.articuloExistente && suc.id === 'HL01') {
          this.stocksSucursales[suc.id] = Number(this.articuloExistente.stock_actual || 0);
        } else {
          this.stocksSucursales[suc.id] = 0;
        }
      });
      this.cdr.markForCheck();
    });

    if (this.articuloExistente) {
      this.tituloVista = 'Editar ' + this.tituloVista;
      this.articulo = {
        ...this.articulo,
        codigo: this.articuloExistente.codigo || '',
        nombre: this.articuloExistente.nombre || '',
        claveProdServ: this.articuloExistente.clave_prod_serv || this.obtenerClaveSatDefault(this.tipoArticulo),
        precio: this.articuloExistente.precio_venta || 0,
        costo: this.articuloExistente.costo || 0,
        stockMinimo: this.articuloExistente.stock_minimo || 1,
        marcaNombre: this.articuloExistente.marca || '',
        proveedorId: this.articuloExistente.id_proveedor || 1,
        color: this.articuloExistente.color || '',
        material: this.articuloExistente.material || '',
        forma: this.articuloExistente.estilo || '',
        puente: this.articuloExistente.puente || '',
        diagonal: this.articuloExistente.diagonal || '',
        base: this.articuloExistente.base || '',
        descripcion: this.articuloExistente.descripcion || '',
      };
    } else if (this.tipoArticulo === 'SERVICIO') {
      this.actualizarCodigoAutomatico({ categoria: 'SERVICIO' });
    }
  }

  private configurarVerificacionDuplicados() {
    this.verificacionSubject
      .pipe(
        debounceTime(380),
        distinctUntilChanged((a, b) => a.nombre === b.nombre && a.marca === b.marca && a.categoria === b.categoria),
        switchMap(({ nombre, marca, categoria }) => {
          if (categoria !== 'ARMAZON' && categoria !== 'Z') {
            this.verificandoDuplicado = false;
            return of({ success: true, existe: false, coincidencias: [] });
          }
          const parsed = this.extraerModeloYMarca(nombre);
          const modelo = parsed.modelo || nombre.trim();
          const marcaEfectiva = marca || parsed.marca;
          const compact = modelo.replace(/[^a-zA-Z0-9]/g, '');

          if (compact.length < 2) {
            this.verificandoDuplicado = false;
            return of({ success: true, existe: false, coincidencias: [] });
          }

          this.verificandoDuplicado = true;
          this.cdr.markForCheck();
          return this.inventarioService
            .verificarDuplicado({
              modelo,
              marca: marcaEfectiva,
              nombre,
              excluir_id: this.articuloExistente?.id_articulo || null
            })
            .pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        this.verificandoDuplicado = false;
        if (res && res.success) {
          this.coincidenciasDuplicadas = res.coincidencias || [];
        } else {
          this.coincidenciasDuplicadas = [];
        }
        this.cdr.markForCheck();
      });
  }

  extraerModeloYMarca(nombre: string): { modelo: string; marca: string } {
    const texto = String(nombre || '').trim();
    if (!texto) return { modelo: '', marca: '' };

    const matchMod = texto.match(/^\s*mod(?:elo)?\.?\s+(.+?)(?:\s+aro\s+(.+))?$/i);
    if (matchMod) {
      return {
        modelo: String(matchMod[1] || '').trim(),
        marca: String(matchMod[2] || '').trim()
      };
    }

    const matchAro = texto.match(/^(.+?)\s+aro\s+(.+)$/i);
    if (matchAro) {
      return {
        modelo: String(matchAro[1] || '').trim(),
        marca: String(matchAro[2] || '').trim()
      };
    }

    return { modelo: '', marca: '' };
  }

  get esArmazon(): boolean {
    return this.tipoArticulo === 'ARMAZON' || this.tipoArticulo === 'Z';
  }

  get labelNombreArticulo(): string {
    return this.esArmazon ? 'Nombre * (Ej. Mod. RB2140 Aro Ray-Ban)' : 'Nombre *';
  }

  get placeholderNombreArticulo(): string {
    switch (this.tipoArticulo) {
      case 'ARMAZON':
      case 'Z':
        return 'Mod. [Modelo*] Aro [Marca]';
      case 'MICA':
      case 'S':
        return 'Ej. Mica Monofocal Antirreflejante';
      case 'LENTE_CONTACTO':
      case 'LC':
        return 'Ej. Acuvue Oasys Caja x6';
      case 'ACCESORIO':
      case 'A':
        return 'Ej. Cadena 100 / Estuche rígido';
      case 'SERVICIO':
        return 'Ej. Examen de la vista completo';
      default:
        return 'Nombre del artículo';
    }
  }

  get deteccionNombreActual(): { modelo: string; marca: string } {
    return this.extraerModeloYMarca(this.articulo.nombre);
  }

  get puedeSugerirFormatoNombre(): boolean {
    if (!this.esArmazon) return false;
    const nombre = String(this.articulo.nombre || '').trim();
    const marca = String(this.articulo.marcaNombre || '').trim();
    if (!nombre || !marca || marca.toLowerCase() === 'varias marcas') return false;
    const lower = nombre.toLowerCase();
    return !(lower.startsWith('mod.') && lower.includes(`aro ${marca.toLowerCase()}`));
  }

  aplicarFormatoModeloAro() {
    const nombre = String(this.articulo.nombre || '').trim();
    const marca = String(this.articulo.marcaNombre || '').trim();
    if (!marca) {
      if (!nombre) {
        this.articulo.nombre = 'Mod. ';
      }
      setTimeout(() => this.nombreInput?.setFocus(), 30);
      return;
    }

    const parsed = this.extraerModeloYMarca(nombre);
    const modeloBase = (parsed.modelo || nombre)
      .replace(/^\s*mod(?:elo)?\.?\s+/i, '')
      .replace(/\s+aro\s+.*$/i, '')
      .trim();

    if (modeloBase) {
      this.articulo.nombre = `Mod. ${modeloBase} Aro ${marca}`;
      this.onNombreOrMarcaChanged();
    } else {
      this.articulo.nombre = `Mod.  Aro ${marca}`;
      setTimeout(() => this.nombreInput?.setFocus(), 30);
    }
  }

  onNombreOrMarcaChanged() {
    this.duplicadoIgnorado = false;
    this.verificacionSubject.next({
      nombre: String(this.articulo.nombre || ''),
      marca: String(this.articulo.marcaNombre || ''),
      categoria: this.tipoArticulo
    });
  }

  ignorarDuplicado() {
    this.duplicadoIgnorado = true;
  }

  abrirArticuloExistente(coincidencia: any) {
    this.modalCtrl.dismiss({ abrirExistente: coincidencia }, 'abrirExistente');
  }

  togglePantallaCompleta() {
    this.pantallaCompleta = !this.pantallaCompleta;
    const modalEl = this.elementRef.nativeElement.closest('ion-modal');
    if (modalEl) {
      modalEl.classList.toggle('modal-articulo-expandido', this.pantallaCompleta);
    }
    this.cdr.markForCheck();
  }

  async abrirAtajos() {
    const modal = await this.modalCtrl.create({
      component: ModalAtajosInventarioComponent,
      cssClass: 'modal-atajos-compacto',
      componentProps: {
        contextoInicial: 'formulario'
      }
    });
    await modal.present();
  }

  get margenUtilidad(): { monto: number; porcentaje: number } | null {
    const costo = Number(this.articulo.costo || 0);
    const precio = Number(this.articulo.precio || 0);
    if (precio <= 0 || costo <= 0) return null;
    const monto = precio - costo;
    const porcentaje = (monto / precio) * 100;
    return { monto, porcentaje };
  }

  private esModalSuperiorActivo(): boolean {
    if (document.querySelector('ion-alert, ion-popover')) return false;
    const modalesAbiertos = Array.from(document.querySelectorAll('ion-modal.show-modal'));
    const miModal = this.elementRef.nativeElement.closest('ion-modal');
    if (modalesAbiertos.length === 0 || !miModal) return true;
    return modalesAbiertos[modalesAbiertos.length - 1] === miModal;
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

  @HostListener('window:keydown', ['$event'])
  onFormKeydown(event: KeyboardEvent) {
    if (!this.esModalSuperiorActivo()) return;

    const key = event.key.toLowerCase();
    const ctrlOrMeta = event.ctrlKey || event.metaKey;

    if (ctrlOrMeta && (key === 's' || key === 'enter')) {
      event.preventDefault();
      event.stopPropagation();
      if (!this.guardando && this.articulo.nombre && Number(this.articulo.precio) > 0) {
        this.guardar();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (document.querySelector('app-selector-entidad .dropdown-panel')) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      this.cerrar();
      return;
    }

    if (event.altKey && !ctrlOrMeta) {
      if (key === 'x') {
        event.preventDefault();
        this.togglePantallaCompleta();
        return;
      }
      if (key === 'k') {
        event.preventDefault();
        this.abrirAtajos();
        return;
      }
      if (key === 'b') {
        event.preventDefault();
        this.nombreInput?.setFocus();
        return;
      }
      if (key === 'v') {
        event.preventDefault();
        this.precioInput?.setFocus();
        return;
      }
      if (key === 'm' && this.tipoArticulo !== 'SERVICIO') {
        event.preventDefault();
        this.abrirModalGestionMarcas();
        return;
      }
      if (key === 'p' && this.tipoArticulo !== 'SERVICIO') {
        event.preventDefault();
        this.abrirModalNuevoProveedor();
        return;
      }
      const categoriasMap: Record<string, string> = {
        '1': 'ARMAZON',
        '2': 'MICA',
        '3': 'LENTE_CONTACTO',
        '4': 'ACCESORIO',
        '5': 'SERVICIO'
      };
      if (categoriasMap[key]) {
        event.preventDefault();
        this.onCategoriaChange({ detail: { value: categoriasMap[key] } });
        return;
      }
    }

    if (event.key === 'F1') {
      event.preventDefault();
      this.abrirAtajos();
      return;
    }

    if (event.key === '?' && !this.esElementoDeTexto(event.target)) {
      event.preventDefault();
      this.abrirAtajos();
    }
  }

  cargarProveedores() {
    this.proveedoresService.getProveedores().subscribe({
      next: (provs) => {
        this.proveedoresDisponibles = (provs || []).map(p => ({
          id: p.id_proveedor,
          nombre: p.razon_social || p.nombre || `Proveedor #${p.id_proveedor}`
        }));
        if (!this.articulo.proveedorId && this.proveedoresDisponibles.length > 0) {
          this.articulo.proveedorId = this.proveedoresDisponibles[0].id;
          this.articulo.proveedorNombre = this.proveedoresDisponibles[0].nombre;
        }
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  async abrirModalNuevoProveedor() {
    const modal = await this.modalCtrl.create({
      component: ProveedorModalComponent
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role === 'confirm' || data) {
      this.cargarProveedores();
    }
  }

  onProveedorSelected(prov: any) {
    this.articulo.proveedorId = prov.id;
    this.articulo.proveedorNombre = prov.nombre;
  }

  actualizarCodigoAutomatico(opts: { id_marca?: number | null; marca?: string; prefijo?: string; categoria?: string }) {
    if (
      this.articuloExistente &&
      opts.marca &&
      this.articuloExistente.marca &&
      opts.marca.toLowerCase().trim() === String(this.articuloExistente.marca).toLowerCase().trim() &&
      this.articuloExistente.codigo
    ) {
      this.articulo.codigo = this.articuloExistente.codigo;
      this.cdr.markForCheck();
      return;
    }
    this.inventarioService.obtenerSiguienteCodigo(opts).subscribe({
      next: (res) => {
        if (res && res.codigo) {
          this.articulo.codigo = res.codigo;
          this.cdr.markForCheck();
        }
      },
      error: () => {}
    });
  }

  cargarMarcas() {
    this.marcaService.obtenerMarcas({ activo: 'true' }).subscribe({
      next: (marcas) => {
        if (marcas && marcas.length > 0) {
          this.marcasDisponibles = marcas.map(m => ({
            id: m.id_marca,
            nombre: m.nombre,
            prefijo_codigo: m.prefijo_codigo,
            id_proveedor: m.id_proveedor
          }));
        } else {
          this.marcasDisponibles = [
            { id: 1, nombre: 'Ray-Ban', prefijo_codigo: 'RAY' },
            { id: 2, nombre: 'Oakley', prefijo_codigo: 'OAK' },
            { id: 3, nombre: 'Vogue', prefijo_codigo: 'VOG' },
            { id: 4, nombre: 'Prada', prefijo_codigo: 'PRA' },
            { id: 5, nombre: 'Carrera', prefijo_codigo: 'CAR' },
            { id: 6, nombre: 'Varias Marcas', prefijo_codigo: 'VAR' }
          ];
        }

        // Si tenemos un nombre de marca existente, asociar su ID
        if (this.articulo.marcaNombre) {
          const mEncontrada = this.marcasDisponibles.find(
            m => m.nombre.toLowerCase().trim() === this.articulo.marcaNombre.toLowerCase().trim()
          );
          if (mEncontrada) {
            this.articulo.marcaId = mEncontrada.id;
          }
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error al cargar marcas desde API:', err);
        this.marcasDisponibles = [
          { id: 1, nombre: 'Ray-Ban', prefijo_codigo: 'RAY' },
          { id: 2, nombre: 'Oakley', prefijo_codigo: 'OAK' },
          { id: 3, nombre: 'Vogue', prefijo_codigo: 'VOG' },
          { id: 4, nombre: 'Prada', prefijo_codigo: 'PRA' },
          { id: 5, nombre: 'Carrera', prefijo_codigo: 'CAR' },
          { id: 6, nombre: 'Varias Marcas', prefijo_codigo: 'VAR' }
        ];
        this.cdr.markForCheck();
      }
    });
  }

  async abrirModalGestionMarcas() {
    const modal = await this.modalCtrl.create({
      component: ModalMarcasComponent,
      componentProps: {
        modoSeleccion: true
      }
    });

    await modal.present();
    const { data, role } = await modal.onWillDismiss();

    if (role === 'confirm' && data?.marca) {
      const nueva = data.marca;
      this.marcaService.obtenerMarcas({ activo: 'true' }).subscribe({
        next: (marcas) => {
          if (marcas && marcas.length > 0) {
            this.marcasDisponibles = marcas.map(m => ({
              id: m.id_marca,
              nombre: m.nombre,
              prefijo_codigo: m.prefijo_codigo,
              id_proveedor: m.id_proveedor
            }));
          }
          this.articulo.marcaId = nueva.id_marca;
          this.articulo.marcaNombre = nueva.nombre;
          if (nueva.id_proveedor) {
            this.articulo.proveedorId = nueva.id_proveedor;
          }
          this.actualizarCodigoAutomatico({ id_marca: nueva.id_marca, marca: nueva.nombre, prefijo: nueva.prefijo_codigo });
          this.onNombreOrMarcaChanged();
          this.cdr.markForCheck();
        }
      });
    } else {
      this.cargarMarcas();
    }
  }

  obtenerClaveSatDefault(cat: string): string {
    switch (String(cat || '').toUpperCase()) {
      case 'MICA':
      case 'S':
        return '42142902';
      case 'ACCESORIO':
      case 'A':
        return '42142904';
      case 'SERVICIO':
        return '42142900';
      case 'LENTE_CONTACTO':
      case 'LC':
        return '42142913';
      default:
        return '42142901';
    }
  }

  getDescripcionClaveSatActual(): string {
    const found = this.clavesSatOpciones.find(c => c.codigo === this.articulo.claveProdServ);
    return found ? found.descripcion : (this.articulo.claveProdServ || '42142901');
  }

  definirTituloYValores() {
    switch (this.tipoArticulo) {
      case 'ARMAZON':
      case 'Z':
        this.tituloVista = 'Armazón';
        this.tipoArticulo = 'ARMAZON';
        break;
      case 'MICA':
      case 'S':
        this.tituloVista = 'Mica / Cristal';
        this.tipoArticulo = 'MICA';
        break;
      case 'LENTE_CONTACTO':
      case 'LC':
        this.tituloVista = 'Lente de Contacto';
        this.tipoArticulo = 'LENTE_CONTACTO';
        break;
      case 'ACCESORIO':
      case 'A':
        this.tituloVista = 'Accesorio';
        this.tipoArticulo = 'ACCESORIO';
        break;
      case 'SERVICIO':
        this.tituloVista = 'Servicio';
        this.tipoArticulo = 'SERVICIO';
        break;
      default:
        this.tituloVista = 'Artículo';
    }
    if (!this.articuloExistente) {
      this.articulo.claveProdServ = this.obtenerClaveSatDefault(this.tipoArticulo);
    }
  }

  onCategoriaChange(event: any) {
    this.tipoArticulo = event.detail.value;
    this.definirTituloYValores();
    if (!this.esArmazon) {
      this.coincidenciasDuplicadas = [];
      this.verificandoDuplicado = false;
    }
    if (!this.articuloExistente) {
      if (this.tipoArticulo === 'SERVICIO') {
        this.actualizarCodigoAutomatico({ categoria: 'SERVICIO' });
      } else if (this.articulo.marcaId || this.articulo.marcaNombre) {
        this.actualizarCodigoAutomatico({ id_marca: this.articulo.marcaId, marca: this.articulo.marcaNombre });
        this.onNombreOrMarcaChanged();
      } else {
        this.articulo.codigo = '';
        this.onNombreOrMarcaChanged();
      }
    }
  }

  onMarcaSelected(marca: any) {
    const marcaFull = this.marcasDisponibles.find(m => m.id === marca.id || m.nombre === marca.nombre) || marca;
    this.articulo.marcaId = marcaFull.id;
    this.articulo.marcaNombre = marcaFull.nombre;
    if (marcaFull.id_proveedor) {
      const idProv = Number(marcaFull.id_proveedor);
      this.articulo.proveedorId = idProv;
      const provObj = this.proveedoresDisponibles.find(p => Number(p.id) === idProv);
      if (provObj) {
        this.articulo.proveedorNombre = provObj.nombre;
      }
    }
    this.actualizarCodigoAutomatico({ id_marca: marcaFull.id, marca: marcaFull.nombre, prefijo: marcaFull.prefijo_codigo });
    this.onNombreOrMarcaChanged();
    this.cdr.markForCheck();
  }

  stockTotalCalculado(): number {
    if (this.tipoArticulo === 'SERVICIO') return 0;
    return Object.values(this.stocksSucursales).reduce((a, b) => Number(a || 0) + Number(b || 0), 0);
  }

  ajustarStockSucursal(sucId: string, delta: number) {
    const actual = Number(this.stocksSucursales[sucId] || 0);
    const nuevo = Math.max(0, actual + delta);
    this.stocksSucursales[sucId] = nuevo;
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  guardar() {
    if (this.guardando) return;
    if (!this.articulo.nombre || !String(this.articulo.nombre).trim()) {
      this.mostrarAlertaError('El nombre del artículo es obligatorio.');
      return;
    }

    this.guardando = true;
    const esServicio = this.tipoArticulo === 'SERVICIO';

    const articuloParaEnviar = {
      codigo: this.articulo.codigo || 'AUTO',
      nombre: String(this.articulo.nombre).trim(),
      categoria: this.tipoArticulo,
      clave_prod_serv: this.articulo.claveProdServ || this.obtenerClaveSatDefault(this.tipoArticulo),
      id_proveedor: this.articulo.proveedorId || 1,
      id_marca: this.articulo.marcaId || null,
      costo: esServicio ? 0 : (Number(this.articulo.costo) || 0),
      precio_venta: Number(this.articulo.precio) || 0,
      creado_por: 1,
      marca: esServicio ? 'Mano de Obra' : this.articulo.marcaNombre || 'Varias Marcas',
      color: esServicio ? '' : this.articulo.color || 'N/A',
      material: esServicio ? '' : this.articulo.material || 'N/A',
      estilo: esServicio ? '' : this.articulo.forma || 'N/A',
      puente: esServicio ? 0 : (Number(this.articulo.puente) || 0),
      diagonal: esServicio ? 0 : (Number(this.articulo.diagonal) || 0),
      base: esServicio ? 'N/A' : (this.articulo.base || 'N/A'),
      numero_lote: this.articulo.numeroLote || null,
      fecha_caducidad: this.articulo.fechaCaducidad || null,
      id_sucursal: 'HL01',
      stock_inicial: esServicio ? 0 : this.stockTotalCalculado(),
      stock_minimo: esServicio ? 0 : ((this.articulo.stockMinimo !== undefined && this.articulo.stockMinimo !== null && this.articulo.stockMinimo !== '') ? Number(this.articulo.stockMinimo) : 1),
      stocks_sucursales: esServicio ? {} : this.stocksSucursales
    };

    if (this.articuloExistente && this.articuloExistente.id_articulo) {
      this.inventarioService
        .actualizarArticulo(
          this.articuloExistente.id_articulo,
          articuloParaEnviar,
        )
        .subscribe({
          next: () => {
            this.guardando = false;
            this.modalCtrl.dismiss({ ...articuloParaEnviar, id_articulo: this.articuloExistente.id_articulo }, 'confirm');
          },
          error: (err: any) => {
            this.guardando = false;
            console.error('Error al actualizar artículo:', err);
            this.mostrarAlertaError(err?.error?.message || err?.error?.mensaje || 'No se pudo actualizar el artículo.');
            this.cdr.markForCheck();
          },
        });
    } else {
      this.inventarioService.crearArticulo(articuloParaEnviar).subscribe({
        next: (response: any) => {
          this.guardando = false;
          this.modalCtrl.dismiss({ ...articuloParaEnviar, id_articulo: response?.id_articulo }, 'confirm');
        },
        error: (err: any) => {
          this.guardando = false;
          console.error('Error al registrar artículo:', err);
          this.mostrarAlertaError(err?.error?.message || err?.error?.mensaje || 'No se pudo registrar el artículo.');
          this.cdr.markForCheck();
        },
      });
    }
  }

  private async mostrarAlertaError(mensaje: string) {
    const alert = await this.alertController.create({
      header: 'No se pudo guardar',
      message: mensaje,
      buttons: ['Entendido']
    });
    await alert.present();
  }

  async confirmarEliminacion() {
    const alert = await this.alertController.create({
      header: 'Eliminar Artículo',
      message: '¿Estás seguro de que deseas desactivar este artículo del catálogo?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Sí, Eliminar',
          role: 'destructive',
          handler: () => {
            if (this.articuloExistente && this.articuloExistente.id_articulo) {
              this.inventarioService
                .desactivarArticulo(this.articuloExistente.id_articulo)
                .subscribe({
                  next: () => {
                    this.modalCtrl.dismiss({ eliminado: true }, 'confirm');
                  },
                  error: (err) => console.error('Error al eliminar el artículo', err),
                });
            }
          },
        },
      ],
    });
    await alert.present();
  }
}
