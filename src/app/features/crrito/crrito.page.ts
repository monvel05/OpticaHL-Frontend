import { Component, Input, OnInit, DestroyRef, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonTitle, 
  IonNote, IonContent, IonItem, IonLabel, IonCard, IonCardHeader, 
  IonCardTitle, IonCardContent, IonSearchbar, IonGrid, IonRow, IonCol, 
  IonBadge, IonList, ModalController, IonInfiniteScroll, IonInfiniteScrollContent,
  IonInput, IonTextarea, IonSelect, IonSelectOption
} from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import { 
  closeOutline, 
  trashOutline, 
  addCircleOutline, 
  removeCircleOutline, 
  cartOutline, 
  personOutline, 
  checkmarkCircleOutline,
  eyeOutline,
  searchOutline,
  pricetagOutline,
  businessOutline
} from 'ionicons/icons';

import { ArticulosService } from '../../core/services/articulos.service';
import { OrdenService } from '../../core/services/orden.service';
import { DescuentoService, Promocion } from '../../core/services/descuento.service';
import { ConvenioService, Convenio, CalculoConvenioResumen } from '../../core/services/convenio.service';
import { AuthService } from '../../core/services/auth.service';
import { Cliente } from '../../shared/interfaces/cliente.interface';
import { BotonSoporteComponent } from '../../shared/components/boton-soporte/boton-soporte.component';

@Component({
  selector: 'app-crrito',
  templateUrl: './crrito.page.html',
  styleUrls: ['./crrito.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    BotonSoporteComponent,
    CommonModule, 
    FormsModule,
    IonHeader, 
    IonToolbar, 
    IonButtons, 
    IonButton, 
    IonIcon, 
    IonTitle, 
    IonNote, 
    IonContent, 
    IonItem, 
    IonLabel, 
    IonCard, 
    IonCardHeader, 
    IonCardTitle, 
    IonCardContent, 
    IonSearchbar, 
    IonGrid, 
    IonRow, 
    IonCol, 
    IonBadge, 
    IonList,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption
  ]
})
export class CrritoPage implements OnInit {
  
  @Input() cliente!: Cliente;
  @Input() folioRx!: string;
  @Input() graduacionLectura!: any;

  private modalCtrl = inject(ModalController);
  private articulosService = inject(ArticulosService);
  private ordenService = inject(OrdenService);
  private descuentoService = inject(DescuentoService);
  private convenioService = inject(ConvenioService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  articulos: any[] = [];
  carrito: any[] = [];
  total: number = 0;
  notasOrden: string = '';
  fechaEntregaEstimada: string = '';
  promocionesVigentes: Promocion[] = [];
  conveniosVigentes: Convenio[] = [];
  idConvenioSeleccionado: number | null = null;
  convenioSeleccionado: Convenio | null = null;
  numeroEmpleadoConvenio: string = '';
  errorConvenio: string = '';
  resumenConvenio: CalculoConvenioResumen | null = null;
  
  // Parámetros para la paginación y búsqueda real en BD
  paginaActual: number = 1;
  limitePorPagina: number = 20;
  filtroBusqueda: string = '';
  hayMasDatos: boolean = true;

  constructor() {
    addIcons({
      closeOutline,
      trashOutline,
      addCircleOutline,
      removeCircleOutline,
      cartOutline,
      personOutline,
      checkmarkCircleOutline,
      eyeOutline,
      searchOutline,
      pricetagOutline,
      businessOutline
    });
  }

  ngOnInit() {
    this.cargarPromocionesVigentes();
    this.cargarConveniosVigentes();

    // Escuchamos el stream reactivo del servicio de artículos
    this.articulosService.getArticulosStream()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (res: any[]) => {
        this.articulos = res.map((item: any) => {
          const precioOriginal = Number(item.precio_venta || item.precio || 0);
          const calculo = this.calcularDescuentoProducto({ ...item, precio_venta: precioOriginal });

          return {
            ...item,
            precio_original: precioOriginal,
            precio_venta: calculo.precioFinal,
            porcentaje_descuento: calculo.porcentaje
          };
        });

        if (res.length > 0 && res.length < (this.paginaActual * this.limitePorPagina)) {
          this.hayMasDatos = false;
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => console.error('Error al mapear artículos en carrito:', err)
    });

    this.cargarDatosServidor();
  }

  cargarPromocionesVigentes() {
    this.descuentoService.obtenerDescuentosVigentes().subscribe({
      next: (res: any) => {
        this.promocionesVigentes = res?.datos || res || [];
        if (this.articulos.length > 0) {
          this.articulos = this.articulos.map(item => {
            const precioOrig = item.precio_original || Number(item.precio_venta || 0);
            const calculo = this.calcularDescuentoProducto({ ...item, precio_venta: precioOrig });
            return {
              ...item,
              precio_original: precioOrig,
              precio_venta: calculo.precioFinal,
              porcentaje_descuento: calculo.porcentaje
            };
          });
          this.calcularTotal();
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => console.warn('Aviso: no se pudieron cargar descuentos en carrito:', err)
    });
  }

  /**
   * Evalúa la jerarquía de promociones vigentes sobre un producto aplicando
   * prioridad descendente: 1) Producto específico, 2) Categoría, 3) Promoción global.
   *
   * @param prod - Artículo sobre el cual se calcula el precio final.
   * @returns Objeto con `precioFinal` ya descontado y `porcentaje` aplicado.
   */
  calcularDescuentoProducto(prod: any): { precioFinal: number; porcentaje: number } {
    const precioBase = Number(prod.precio_venta || prod.precio || 0);
    if (!this.promocionesVigentes || this.promocionesVigentes.length === 0) {
      return { precioFinal: precioBase, porcentaje: 0 };
    }

    const idArt = String(prod.id_articulo || prod.id || '');
    const catArt = String(prod.categoria || '').toUpperCase();

    // 1. Por producto específico rezagado
    const promoProducto = this.promocionesVigentes.find(
      p => p.tipo_aplicacion === 'PRODUCTO' && String(p.id_articulo) === idArt
    );
    if (promoProducto) {
      const desc = Number(promoProducto.porcentaje_descuento);
      return {
        precioFinal: Math.max(0, precioBase * (1 - desc / 100)),
        porcentaje: desc
      };
    }

    // 2. Por categoría
    const promoCat = this.promocionesVigentes.find(
      p => p.tipo_aplicacion === 'CATEGORIA' && String(p.categoria).toUpperCase() === catArt
    );
    if (promoCat) {
      const desc = Number(promoCat.porcentaje_descuento);
      return {
        precioFinal: Math.max(0, precioBase * (1 - desc / 100)),
        porcentaje: desc
      };
    }

    // 3. Global (Buen Fin)
    const promoGlobal = this.promocionesVigentes.find(p => p.tipo_aplicacion === 'TODOS');
    if (promoGlobal) {
      const desc = Number(promoGlobal.porcentaje_descuento);
      return {
        precioFinal: Math.max(0, precioBase * (1 - desc / 100)),
        porcentaje: desc
      };
    }

    return { precioFinal: precioBase, porcentaje: 0 };
  }

  cargarDatosServidor() {
    this.articulosService.cargarArticulos(
      this.paginaActual, 
      this.limitePorPagina, 
      this.filtroBusqueda
    );
  }

  buscarMaterial(event?: any) {
    const valor = event?.target?.value !== undefined ? event.target.value : this.filtroBusqueda;
    this.filtroBusqueda = valor || '';

    this.paginaActual = 1;
    this.hayMasDatos = true;
    this.cargarDatosServidor();
  }

  cargarMasArticulos(event: any) {
    if (!this.hayMasDatos) {
      event.target.complete();
      return;
    }

    this.paginaActual++;
    this.cargarDatosServidor();

    setTimeout(() => {
      event.target.complete();
    }, 600);
  }

  agregar(item: any) {
    const existe = this.carrito.find(i => i.id_articulo === item.id_articulo);

    if (existe) {
      if (existe.cantidad >= item.stock_actual) {
        alert('No hay más stock disponible en inventario.');
        return;
      }
      existe.cantidad++;
    } else {
      if (item.stock_actual <= 0) {
        alert('Producto sin existencias en stock.');
        return;
      }

      const calculo = this.calcularDescuentoProducto(item);

      this.carrito.push({
        ...item,
        precio_original: item.precio_original || item.precio_venta,
        precio_venta: calculo.precioFinal,
        porcentaje_descuento: calculo.porcentaje,
        cantidad: 1
      });
    }

    this.calcularTotal();
  }

  disminuir(item: any) {
    if (item.cantidad > 1) {
      item.cantidad--;
    } else {
      this.quitar(item);
    }
    this.calcularTotal();
  }

  quitar(item: any) {
    this.carrito = this.carrito.filter(i => i.id_articulo !== item.id_articulo);
    this.calcularTotal();
  }

  cargarConveniosVigentes() {
    this.convenioService.obtenerConveniosVigentes().subscribe({
      next: (res: any) => {
        this.conveniosVigentes = res?.datos || res || [];
        this.cdr.detectChanges();
      },
      error: (err: any) => console.warn('Aviso: no se pudieron cargar convenios en carrito:', err)
    });
  }

  seleccionarConvenio(idConv: number | null) {
    this.idConvenioSeleccionado = idConv;
    this.errorConvenio = '';
    this.convenioSeleccionado = idConv
      ? this.conveniosVigentes.find((c) => Number(c.id_convenio) === Number(idConv)) || null
      : null;

    if (this.convenioSeleccionado && this.cliente?.id_cliente) {
      this.convenioService.validarUsoCliente(Number(idConv), this.cliente.id_cliente).subscribe({
        next: () => {
          this.errorConvenio = '';
          this.calcularTotal();
          this.cdr.detectChanges();
        },
        error: (err: any) => {
          this.errorConvenio = err?.error?.mensaje || 'El paciente no es elegible para este convenio.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.calcularTotal();
    }
  }

  calcularTotal() {
    if (this.convenioSeleccionado && this.carrito.length > 0) {
      const usarPrecioPromo = Boolean(Number(this.convenioSeleccionado.acumulable_promociones || 0));
      const itemsBase = this.carrito.map((i) => ({
        id_articulo: i.id_articulo,
        categoria: i.categoria,
        cantidad: i.cantidad,
        precio_base: usarPrecioPromo
          ? Number(i.precio_venta || 0)
          : Number(i.precio_original ?? i.precio_venta ?? 0)
      }));
      this.resumenConvenio = this.convenioService.calcularAplicacionLocal(this.convenioSeleccionado, itemsBase);
      this.total = this.resumenConvenio.monto_copago_paciente;
    } else {
      this.resumenConvenio = null;
      this.total = this.carrito.reduce((sum, i) => sum + (i.precio_venta * i.cantidad), 0);
    }
  }

  validarStock(): boolean {
    for (let item of this.carrito) {
      const producto = this.articulos.find(a => a.id_articulo === item.id_articulo);
      if (!producto) continue;

      if (item.cantidad > producto.stock_actual) {
        alert(`Stock insuficiente para el artículo: ${producto.nombre}`);
        return false;
      }
    }
    return true;
  }

  /**
   * Valida existencias, persiste la orden de venta en el backend vinculando el operador
   * y una receta (`folioRx`) opcional, abre el comprobante PDF y devuelve el resumen al modal padre.
   */
  guardarOrden() {
    if (this.carrito.length === 0) {
      alert('El carrito está vacío. Agrega productos antes de continuar.');
      return;
    }
    
    if (!this.validarStock()) return;

    if (this.convenioSeleccionado) {
      if (this.errorConvenio) {
        alert(this.errorConvenio);
        return;
      }
      if (Number(this.convenioSeleccionado.requiere_num_empleado) === 1 && !this.numeroEmpleadoConvenio.trim()) {
        alert(`El convenio "${this.convenioSeleccionado.nombre_empresa}" requiere número de empleado o folio de vale.`);
        return;
      }
    }

    // Obtener los datos del operador y sucursal logueados
    const usuarioLogueado = JSON.parse(localStorage.getItem('usuario') || '{}');
    const idOperador = usuarioLogueado.id_operador || usuarioLogueado.id || usuarioLogueado.id_usuario || 1;
    const idSucursal = this.authService.obtenerSucursalActual() || usuarioLogueado.id_sucursal || 'HL01';

    const usarPrecioPromo = Boolean(Number(this.convenioSeleccionado?.acumulable_promociones || 0));

    const orden: any = {
      id_sucursal: idSucursal,
      id_cliente: this.cliente?.id_cliente || 1,
      id_operador: idOperador,
      folio_rx: this.folioRx || null,
      notas: this.notasOrden?.trim() || null,
      fecha_entrega_estimada: this.fechaEntregaEstimada?.trim() || null,
      total: this.total,
      convenio: this.convenioSeleccionado
        ? {
            id_convenio: this.convenioSeleccionado.id_convenio,
            numero_empleado: this.numeroEmpleadoConvenio.trim() || null
          }
        : null,
      detalle: this.carrito.map(i => ({
        id_articulo: i.id_articulo,
        categoria: i.categoria,
        cantidad: i.cantidad,
        precio_original: usarPrecioPromo ? i.precio_venta : (i.precio_original ?? i.precio_venta),
        precio_unitario: i.precio_venta
      }))
    };

    this.ordenService.crearOrden(orden).subscribe({
      next: (res: any) => {
        const folioGenerado = res?.folio || res?.data?.folio || `ORD-${idSucursal}-${Date.now()}`;
        
        // Abrir PDF oficial en formato pre-cortado de 3 talones (21.6 × 11.2 cm)
        this.ordenService.descargarTicketPDF(folioGenerado, {
          folioRx: this.folioRx || null,
          notas: this.notasOrden?.trim() || null,
          entrega: this.fechaEntregaEstimada?.trim() || null
        });

        // 2. Limpiamos carrito y cerramos el modal
        const respuestaSalida = {
          ...res,
          folio: folioGenerado,
          carrito: this.carrito,
          total: res?.total ?? this.total
        };

        this.carrito = [];
        this.total = 0;
        this.modalCtrl.dismiss(respuestaSalida, 'confirm');
      },
      error: (err: any) => {
        console.error('Error al guardar la orden desde el mostrador:', err);
        alert(err?.error?.mensaje || 'Ocurrió un error al registrar la orden de trabajo en el servidor.');
      }
    });
  }

  cerrar() {
    this.modalCtrl.dismiss(null, 'cancel');
  }
}