import {
  Component,
  Input,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { 
  IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonTitle, 
  IonContent, IonCard, IonCardHeader, IonCardSubtitle, IonCardContent, 
  IonItem, IonInput, IonGrid, IonRow, IonCol, IonTextarea,
  IonSegment, IonSegmentButton, IonBadge, IonLabel,
  ModalController, AlertController 
} from '@ionic/angular/standalone';
import { SelectorEntidadComponent } from '../selector-entidad/selector-entidad.component';
import { ModalMarcasComponent } from '../modal-marcas/modal-marcas.component';
import { ProveedorModalComponent } from '../proveedor-modal/proveedor-modal.component';

import { InventarioService } from 'src/app/core/services/inventario.service';
import { MarcaService } from 'src/app/core/services/marca.service';
import { ProveedoresService } from 'src/app/core/services/proveedores.service';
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
  eyeOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-formulario-articulo',
  standalone: true,
  imports: [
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
    IonLabel
  ],
  templateUrl: './formulario-articulo.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./formulario-articulo.component.scss'],
})
export class FormularioArticuloComponent implements OnInit {
  @Input() tipoArticulo: string = 'ARMAZON';
  @Input() articuloExistente: any = null;

  private modalCtrl = inject(ModalController);
  private inventarioService = inject(InventarioService);
  private marcaService = inject(MarcaService);
  private proveedoresService = inject(ProveedoresService);
  private alertController = inject(AlertController);
  private cdr = inject(ChangeDetectorRef);

  tituloVista: string = '';

  articulo: any = {
    codigo: '',
    nombre: '',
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
      eyeOutline
    });
  }

  ngOnInit() {
    this.definirTituloYValores();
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
              nombre: m.nombre
            }));
          }
          this.articulo.marcaId = nueva.id_marca;
          this.articulo.marcaNombre = nueva.nombre;
          if (nueva.id_proveedor) {
            this.articulo.proveedorId = nueva.id_proveedor;
          }
          this.actualizarCodigoAutomatico({ id_marca: nueva.id_marca, marca: nueva.nombre, prefijo: nueva.prefijo_codigo });
          this.cdr.markForCheck();
        }
      });
    } else {
      this.cargarMarcas();
    }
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
  }

  onCategoriaChange(event: any) {
    this.tipoArticulo = event.detail.value;
    this.definirTituloYValores();
    if (!this.articuloExistente) {
      if (this.tipoArticulo === 'SERVICIO') {
        this.actualizarCodigoAutomatico({ categoria: 'SERVICIO' });
      } else if (this.articulo.marcaId || this.articulo.marcaNombre) {
        this.actualizarCodigoAutomatico({ id_marca: this.articulo.marcaId, marca: this.articulo.marcaNombre });
      } else {
        this.articulo.codigo = '';
      }
    }
  }

  onMarcaSelected(marca: any) {
    this.articulo.marcaId = marca.id;
    this.articulo.marcaNombre = marca.nombre;
    if (marca.id_proveedor) {
      this.articulo.proveedorId = marca.id_proveedor;
    }
    this.actualizarCodigoAutomatico({ id_marca: marca.id, marca: marca.nombre, prefijo: marca.prefijo_codigo });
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
    const esServicio = this.tipoArticulo === 'SERVICIO';

    const articuloParaEnviar = {
      codigo: this.articulo.codigo || 'AUTO',
      nombre: this.articulo.nombre,
      categoria: this.tipoArticulo,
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
          next: (response: any) => {
            this.modalCtrl.dismiss(articuloParaEnviar, 'confirm');
          },
          error: (err: any) => console.error('Error al actualizar artículo:', err),
        });
    } else {
      this.inventarioService.crearArticulo(articuloParaEnviar).subscribe({
        next: (response: any) => {
          this.modalCtrl.dismiss(articuloParaEnviar, 'confirm');
        },
        error: (err: any) => console.error('Error al registrar artículo:', err),
      });
    }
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
